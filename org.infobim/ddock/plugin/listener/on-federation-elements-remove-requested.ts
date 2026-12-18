import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { activePanelId } from '@/ontobdc/shared/adapter/active-panel';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import '@/addon/org.infobim/ddock/domain/model/event';
import { IfcViewRepository } from '@/addon/org.infobim/ddock/adapter/ifc-view-repository';

const REMOVE_REQUESTED = 'presentation.federation.elements.remove.requested';
type FederationElementsRemoveRequested = AppEventMap[typeof REMOVE_REQUESTED];
const SOURCE = 'org_infobim_on_federation_elements_remove_requested';
const TAB_PREFIX = 'ifc:';

export class OnFederationElementsRemoveRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Removes a federated element, or the federated elements of a part of the federation, from the 3D view that is open and in front, the opposite of adding them.',
    arguments: [
      {
        listen: [REMOVE_REQUESTED],
        valued: true,
        parameter: 'name',
        description: 'Name of the element, or of the group of elements, that is removed; the GlobalIds of the elements (`globalIds`) come with it.',
        type: 'str',
      },
    ],
  };

  private readonly request: FederationElementsRemoveRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as FederationElementsRemoveRequested | undefined;
  }

  /**
   * The 3D view of the tab that is in front takes the elements out, and the pins it had over them. When the tab in front is not a 3D view, the person is told, and when the
   * view has none of the elements, too.
   */
  run(): void {
    if (!this.request) throw new Error('The request to remove from the view carries nothing.');
    const name = this.request.name.trim();
    if (!name) throw new Error('The request to remove from the view carries no name.');
    if (!this.request.globalIds?.length) throw new Error('The request to remove from the view carries no element.');

    const tab = activePanelId();
    const open = tab?.startsWith(TAB_PREFIX) ? IfcViewRepository.getInstance().all().find((each) => each.item === tab.slice(TAB_PREFIX.length)) : undefined;
    if (!open) {
      notify(translate('federation.remove.noView', { name }), 'warning');
      return;
    }
    open.pins.hide(this.request.globalIds);
    if (open.view.exclude(this.request.globalIds) === 0) notify(translate('federation.remove.nothing', { name }), 'info');
  }
}
