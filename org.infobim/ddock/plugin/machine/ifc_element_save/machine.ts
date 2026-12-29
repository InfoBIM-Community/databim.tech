import source from './standard_ifc_element_save.yaml?raw';
import { StateEvaluatorAdapter } from '@/ontobdc/shared/adapter/state-evaluator';
import { StateTransitionHandlerAdapter } from '@/ontobdc/shared/adapter/state-transition-handler';
import { convertStatechart } from '@/ontobdc/shared/adapter/statechart-converter';
import type { IfcElementSaveRequest, IfcElementSaveStateEvaluatorPort, IfcElementSaveStateTransitionHandlerPort } from './port';
import { IfcElementSaveProcessState } from './state';

/** Discover the capabilities of the module without executing them yet. */
const capabilityImports = import.meta.glob<Record<string, unknown>>('../../capability/transformation/*.ts');

class IfcElementSaveStateEvaluatorAdapter extends StateEvaluatorAdapter<IfcElementSaveProcessState> implements IfcElementSaveStateEvaluatorPort {}

/** Drives ifc_element_save. */
export class IfcElementSaveStateTransitionHandler extends StateTransitionHandlerAdapter<IfcElementSaveProcessState> implements IfcElementSaveStateTransitionHandlerPort {
  static readonly NAME = 'ifc_element_save';
  static readonly CAPABILITY_ID_PREFIX = 'org.infobim.plugin.capability.transformation.target.';
  static readonly STATE_CONTEXT_NAME = 'IfcElementSaveProcessStatePort';
  static readonly FINAL_STATE = IfcElementSaveProcessState.IFC_ELEMENT_PROPERTY_SETS_SAVED;

  constructor(request: IfcElementSaveRequest) {
    super({
      name: IfcElementSaveStateTransitionHandler.NAME,
      capabilityIdPrefix: IfcElementSaveStateTransitionHandler.CAPABILITY_ID_PREFIX,
      stateContextName: IfcElementSaveStateTransitionHandler.STATE_CONTEXT_NAME,
      statechart: convertStatechart(source),
      states: IfcElementSaveProcessState,
      capabilities: capabilityImports,
      evaluator: IfcElementSaveStateEvaluatorAdapter,
    }, { id: request.id, changes: JSON.stringify(request.changes) });
  }

  execute(): Promise<IfcElementSaveProcessState> {
    return this.run(() => this.currentState);
  }
}
