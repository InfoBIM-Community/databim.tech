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
import { MergedNodes } from '@/addon/org.infobim/ddock/adapter/merged-nodes';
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
    description: 'Deletes an element from the federation once the person confirms: runs `infobim project --delete-federated --guid <GlobalId>`, which takes the element out of the index of the federation and deletes its file, then closes the tab of that file and the joined 3D views that showed the element, and makes the joined views again for the parts of the federation (a place, a class of a place, ...) that still have elements. The model the element was federated from is not changed.',
    arguments: [
      {
        listen: [DELETE_REQUESTED],
        valued: true,
        parameter: 'guid',
        description: 'Global id of the federated element to delete from the federation.',
        type: 'str',
      },
    ],
  };

  private readonly request: DeleteRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as DeleteRequested | undefined;
  }

  run(): void {
    if (!this.request?.guid) throw new Error('The request to delete an element from the federation carries no GlobalId.');
    void this.delete(this.request);
  }

  /**
   * Asks for confirmation first: nothing is deleted if the person cancels. The federation lists the elements again by itself once the command worked
   * (`OnFederatedListed`), which is what takes the element out of the tree. On a phone the application is darkened, with a spinner, until the command is over.
   */
  private async delete(request: DeleteRequested): Promise<void> {
    const { guid } = request;
    const name = request.name.trim() || translate('federated.unnamed');
    const confirmed = await confirmDialog({
      title: translate('federated.delete.title'),
      message: translate('federated.delete.message', { name }),
      confirmLabel: translate('federated.delete.confirm'),
      cancelLabel: translate('confirm.cancel'),
    });
    if (!confirmed) return;

    const done = isMobile() ? showBusy(translate('federated.delete.running', { name })) : () => undefined;
    try {
      await requestCommand(`infobim project --delete-federated --guid ${quoted(guid)}`, SOURCE);
    } catch (error) {
      notify(translate('federated.delete.failed', { name, message: failureMessage(error) }), 'error');
      return;
    } finally {
      done();
    }
    await FederatedElements.check(guid);
    await this.refreshViews(guid);
    notify(translate('federated.delete.done', { name }), 'info');
    eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: translate('federated.delete.done', { name }) });
  }

  /**
   * What is open and was made of the element is not what the federation is now. The tab of its own file is closed, and so is a joined view that showed it, which is
   * made again when what it was made for (a place, a class of the elements of a place, ...) still has elements, as the tree of the federation now says (a part the element
   * was the last of has nothing to join). The views of the model the element was federated from are left alone: the GlobalId is the same there, and what is there did not change.
   */
  private async refreshViews(guid: string): Promise<void> {
    const file = federatedElementPath(guid);
    const stale = viewsShowing([guid]).filter((view) => view.item === file || MergedNodes.of(view.item) !== null);
    if (stale.length === 0) return;
    const views = viewsOf(federatedTree(await readFederatedElements(SOURCE)));
    for (const { item } of stale) {
      eventBus.publish('presentation.main.panel.close.requested', SOURCE, { container: 'surface', id: `ifc:${item}` });
      const node = MergedNodes.of(item);
      if (node && views.some((view) => sameView(view, node))) eventBus.publish('presentation.federation.node.view.requested', SOURCE, node);
    }
  }
}
