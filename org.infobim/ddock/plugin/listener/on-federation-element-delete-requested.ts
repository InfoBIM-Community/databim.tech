import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { confirmDialog } from '@/ontobdc/shared/adapter/confirm-dialog';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { isMobile } from '@/ontobdc/shared/adapter/viewport';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { FederatedElements } from '@/addon/org.infobim/ddock/adapter/federated-elements';
import { readFederatedElements } from '@/addon/org.infobim/ddock/adapter/federated-listing';
import { federatedTree, sameView, viewsOf } from '@/addon/org.infobim/ddock/adapter/federated-tree';
import { phaseTree } from '@/addon/org.infobim/ddock/adapter/phase-tree';
import { MergedNodes } from '@/addon/org.infobim/ddock/adapter/merged-nodes';
import { CONTAINER_INSPECT_COMMAND } from '@/ontobdc/shared/domain/model/container-command';
import { viewsShowing } from '@/addon/org.infobim/ddock/adapter/open-ifc-views';
import { federatedElementPath } from '@/addon/org.infobim/ddock/domain/model/federated-element';
import '@/addon/org.infobim/ddock/domain/model/event';

const DELETE_REQUESTED = 'presentation.federation.element.delete.requested';
type DeleteRequested = AppEventMap[typeof DELETE_REQUESTED];
const SOURCE = 'org_infobim_on_federation_element_delete_requested';

export class OnFederationElementDeleteRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Deletes one or several elements from the federation once the person confirms (a place, or a class of a place, deletes all the elements under it): runs `infobim project --delete-federated --guid <GlobalId>[,<GlobalId>...]`, which takes the elements out of the index of the federation and deletes their files (and, for a layout of a drawing, inspects the container again, for the Drawings to list the drawings that are left), then closes the tab of that file and the joined 3D views that showed the element, and makes the joined views again for the parts of the federation (a place, a class of a place, ...) that still have elements. The model the element was federated from is not changed.',
    arguments: [
      {
        listen: [DELETE_REQUESTED],
        valued: true,
        parameter: 'guids',
        description: 'Global ids of the federated elements to delete from the federation.',
        type: 'str',
      },
    ],
  };

  private readonly request: DeleteRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as DeleteRequested | undefined;
  }

  run(): void {
    if (!this.request?.guids?.length) throw new Error('The request to delete from the federation carries no GlobalId.');
    void this.delete(this.request);
  }

  /**
   * Asks for confirmation first: nothing is deleted if the person cancels. The federation lists the elements again by itself once the command worked
   * (`OnFederatedListed`), which is what takes the element out of the tree. On a phone the application is darkened, with a spinner, until the command is over.
   */
  private async delete(request: DeleteRequested): Promise<void> {
    const { guids } = request;
    const name = request.name.trim() || translate('federated.unnamed');
    const many = guids.length > 1;
    const params = { name, count: guids.length };
    const confirmed = await confirmDialog({
      title: translate('federated.delete.title'),
      message: translate(many ? 'federated.delete.message_many' : 'federated.delete.message', params),
      confirmLabel: translate('federated.delete.confirm'),
      cancelLabel: translate('confirm.cancel'),
    });
    if (!confirmed) return;

    const done = isMobile() ? showBusy(translate(many ? 'federated.delete.running_many' : 'federated.delete.running', params)) : () => undefined;
    try {
      await requestCommand(`infobim project --delete-federated --guid ${quoted(guids.join(','))}`, SOURCE);
    } catch (error) {
      notify(translate(many ? 'federated.delete.failed_many' : 'federated.delete.failed', { ...params, message: failureMessage(error) }), 'error');
      return;
    } finally {
      done();
    }
    await Promise.all(guids.map((guid) => FederatedElements.check(guid)));
    // The Drawings list the files the federation has layouts of, so a layout that was the last of its file takes the file out of them.
    if (request.layout) await requestCommand(CONTAINER_INSPECT_COMMAND, SOURCE);
    await this.refreshViews(guids);
    const doneText = translate(many ? 'federated.delete.done_many' : 'federated.delete.done', params);
    notify(doneText, 'info');
    eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: doneText });
  }

  /**
   * What is open and was made of the element is not what the federation is now. The tab of its own file is closed, and so is a joined view that showed it, which is
   * made again when what it was made for (a place, a class of the elements of a place, ...) still has elements, as the tree of the federation now says (a part the element
   * was the last of has nothing to join). The views of the model the element was federated from are left alone: the GlobalId is the same there, and what is there did not change.
   */
  private async refreshViews(guids: string[]): Promise<void> {
    const files = new Set(guids.map(federatedElementPath));
    const stale = viewsShowing(guids).filter((view) => files.has(view.item) || MergedNodes.of(view.item) !== null);
    if (stale.length === 0) return;
    const federated = await readFederatedElements(SOURCE);
    const views = viewsOf([...federatedTree(federated), ...phaseTree(federated)]);
    for (const { item } of stale) {
      eventBus.publish('presentation.main.panel.close.requested', SOURCE, { container: 'surface', id: `ifc:${item}` });
      const node = MergedNodes.of(item);
      if (node && views.some((view) => sameView(view, node))) eventBus.publish('presentation.federation.node.view.requested', SOURCE, node);
    }
  }
}
