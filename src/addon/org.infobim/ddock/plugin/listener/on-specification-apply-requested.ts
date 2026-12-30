import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { applySpecification } from '@/addon/org.infobim/ddock/adapter/specification-apply';
import '@/addon/org.infobim/ddock/domain/model/event';

const APPLY_REQUESTED = 'presentation.specification.apply.requested';
const SOURCE = 'org_infobim_on_specification_apply_requested';

export class OnSpecificationApplyRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Evaluates an ICS or IDS file and shows the matched elements, painted, in a 3D view: the federation, or one IFC model.',
    arguments: [
      {
        listen: [APPLY_REQUESTED],
        valued: true,
        parameter: 'path',
        description: 'Path of the ICS or IDS file; `model` is the IFC model to evaluate, or none for the federation.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof APPLY_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof APPLY_REQUESTED] | undefined;
  }

  run(): void {
    if (!this.request?.path) throw new Error('The request to apply a specification carries no path.');
    if (this.request.model === undefined) throw new Error('The request to apply a specification does not say the model, or that it is the federation.');
    void applySpecification(this.request.path, this.request.model, SOURCE);
  }
}
