import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { activePanelId } from '@/ontobdc/shared/adapter/active-panel';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import { ContainerFileRepository } from '@/ontobdc/shared/adapter/container-file-repository';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import '@/addon/org.infobim/ddock/domain/model/event';
import { IfcViewRepository } from '@/addon/org.infobim/ddock/adapter/ifc-view-repository';
import { mergeFederated } from '@/addon/org.infobim/ddock/adapter/merged-file';

const ADD_REQUESTED = 'presentation.federation.elements.add.requested';
type FederationElementsAddRequested = AppEventMap[typeof ADD_REQUESTED];
const SOURCE = 'org_infobim_on_federation_elements_add_requested';
const TAB_PREFIX = 'ifc:';

export class OnFederationElementsAddRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Adds a federated element, or the federated elements of a part of the federation, to the 3D view that is open and in front, besides what it shows.',
    arguments: [
      {
        listen: [ADD_REQUESTED],
        valued: true,
        parameter: 'name',
        description: 'Name of the element, or of the group of elements, that is added; the IFC file of the element (`file`), or the part of the federation whose elements are joined in one file (`view`), comes with it.',
        type: 'str',
      },
    ],
  };

  private readonly request: FederationElementsAddRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as FederationElementsAddRequested | undefined;
  }

  /**
   * The 3D view of the tab that is in front draws what is asked: the IFC file of the element, or the file that joins the elements of the part of the federation (made by
   * `infobim project --merge-federated`), read from the project. What the view already has is not drawn again; when the tab in front is not a 3D view, the person is told.
   */
  run(): void {
    if (!this.request) throw new Error('The request to add to the view carries nothing.');
    if (!this.request.name.trim()) throw new Error('The request to add to the view carries no name.');
    if ((this.request.file === null) === (this.request.view === null)) throw new Error('The request to add to the view carries either the file of an element or a part of the federation, not both or none.');
    void this.add(this.request);
  }

  private async add(request: FederationElementsAddRequested): Promise<void> {
    const name = request.name.trim();
    const tab = activePanelId();
    const view = tab?.startsWith(TAB_PREFIX) ? IfcViewRepository.getInstance().get(tab.slice(TAB_PREFIX.length)) : undefined;
    if (!view) {
      notify(translate('federation.add.noView', { name }), 'warning');
      return;
    }

    const done = showBusy(translate('federation.add.adding', { name }));
    try {
      const folder = ContainerRepository.getInstance().get()?.folder;
      if (!folder) throw new Error('There is no open container to read the elements from.');
      const path = request.file ?? (await mergeFederated(request.view as NonNullable<typeof request.view>, SOURCE));
      const file = await ContainerFileRepository.of(folder).file(path);
      const added = await view.include(new Uint8Array(await file.arrayBuffer()), path);
      if (added === 0) notify(translate('federation.add.nothing', { name }), 'info');
    } catch (error) {
      notify(translate('federation.add.failed', { name, message: failureMessage(error) }), 'error');
    } finally {
      done();
    }
  }
}
