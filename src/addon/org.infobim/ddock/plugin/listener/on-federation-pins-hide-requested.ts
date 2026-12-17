import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import '@/addon/org.infobim/ddock/domain/model/event';
import { IfcViewRepository } from '@/addon/org.infobim/ddock/adapter/ifc-view-repository';

const HIDE_REQUESTED = 'presentation.federation.pins.hide.requested';
type FederationPinsHideRequested = AppEventMap[typeof HIDE_REQUESTED];
const SOURCE = 'org_infobim_on_federation_pins_hide_requested';

export class OnFederationPinsHideRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Takes off the pins of the federated elements asked for, in every open 3D view.',
    arguments: [
      {
        listen: [HIDE_REQUESTED],
        valued: true,
        parameter: 'globalIds',
        description: 'Global ids of the federated elements whose pins are to be taken off.',
        type: 'str',
      },
    ],
  };

  private readonly request: FederationPinsHideRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as FederationPinsHideRequested | undefined;
  }

  /** Each open 3D view takes off the pins it has of the elements; the views that have none of them do nothing. */
  run(): void {
    if (!this.request?.globalIds?.length) throw new Error('The request to hide carries no element to take the pin off.');

    for (const { pins } of IfcViewRepository.getInstance().all()) pins.hide(this.request.globalIds);
  }
}
