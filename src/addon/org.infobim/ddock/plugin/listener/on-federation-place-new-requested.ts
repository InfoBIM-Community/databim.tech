import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { FederationPlaceAddStateTransitionHandler } from '@/addon/org.infobim/ddock/plugin/machine/federation_place_add/machine';
import { FederationPlaceAddCancelledError } from '@/addon/org.infobim/ddock/plugin/machine/federation_place_add/port';
import '@/addon/org.infobim/ddock/domain/model/event';

const NEW_REQUESTED = 'presentation.federation.place.new.requested';
const SOURCE = 'org_infobim_on_federation_place_new_requested';

export class OnFederationPlaceNewRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Creates a site, a building or a storey in the federation, when the person chose Create in the menu of the Federated group of the Data Environment, or of a site or a building in it.',
    arguments: [
      {
        listen: [NEW_REQUESTED],
        valued: true,
        parameter: 'ifcClass',
        description: 'The class of the place to create: IfcSite, IfcBuilding or IfcBuildingStorey.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof NEW_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof NEW_REQUESTED] | undefined;
  }

  /** Walks the statechart of creating a place. A person who gives up is not a failure; anything else that fails is told. */
  run(): void {
    if (!this.request?.ifcClass) throw new Error('The request of the new place carries no class.');
    if (this.request.parent === undefined) throw new Error('The request of the new place does not say the place it is in.');
    void this.create(this.request.ifcClass, this.request.parent);
  }

  private async create(ifcClass: string, parent: string | null): Promise<void> {
    try {
      await new FederationPlaceAddStateTransitionHandler(ifcClass, parent).execute();
    } catch (error) {
      if (error instanceof FederationPlaceAddCancelledError) return;
      notify(translate('federated.new.failed', { message: failureMessage(error) }), 'error');
    }
  }
}
