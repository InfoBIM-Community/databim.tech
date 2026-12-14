import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import '@/addon/org.infobim/ddock/domain/model/event';
import { bringToFront, isInFront, viewsShowing } from '@/addon/org.infobim/ddock/adapter/open-ifc-views';

const CENTER_REQUESTED = 'presentation.federation.element.center.requested';
type FederationElementCenterRequested = AppEventMap[typeof CENTER_REQUESTED];
const SOURCE = 'org_infobim_on_federation_element_center_requested';

export class OnFederationElementCenterRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Takes the camera of an open 3D view that has the federated element, the one in front when it has it, to the element.',
    arguments: [
      {
        listen: [CENTER_REQUESTED],
        valued: true,
        parameter: 'guid',
        description: 'Global id of the federated element to take the camera to.',
        type: 'str',
      },
    ],
  };

  private readonly request: FederationElementCenterRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as FederationElementCenterRequested | undefined;
  }

  /**
   * The camera flies to the element, keeping the side it looks from, and stops where the element fills the view. The view is the one in front
   * when it has the element, else the first one that was opened and has it, which is brought to the front. No open view has the element: the person is told.
   */
  async run(): Promise<void> {
    if (!this.request?.guid) throw new Error('The request to center the view on an element carries no GlobalId.');

    const views = viewsShowing([this.request.guid]);
    if (views.length === 0) {
      notify(translate('federation.view.none', { name: this.request.name }), 'warning');
      return;
    }

    const target = views.find(isInFront) ?? views[0];
    await bringToFront(target, SOURCE);
    target.view.centerOn(this.request.guid);
  }
}
