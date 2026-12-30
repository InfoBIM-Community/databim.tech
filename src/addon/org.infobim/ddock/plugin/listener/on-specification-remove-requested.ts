import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { removeSpecification } from '@/addon/org.infobim/ddock/adapter/specification-apply';
import '@/addon/org.infobim/ddock/domain/model/event';

const REMOVE_REQUESTED = 'presentation.specification.remove.requested';
const SOURCE = 'org_infobim_on_specification_remove_requested';

export class OnSpecificationRemoveRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Restores the 3D view after an ICS or IDS file was applied to the canvas.',
    arguments: [
      {
        listen: [REMOVE_REQUESTED],
        valued: true,
        parameter: 'model',
        description: 'The IFC model whose view is restored, or none for the view the federation apply opened.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof REMOVE_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof REMOVE_REQUESTED] | undefined;
  }

  run(): void {
    if (!this.request || this.request.model === undefined) throw new Error('The request to remove a specification from the canvas does not say the model.');
    void removeSpecification(this.request.model, SOURCE);
  }
}
