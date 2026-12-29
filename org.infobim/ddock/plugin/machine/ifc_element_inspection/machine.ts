import source from './standard_ifc_element_inspection.yaml?raw';
import { StateEvaluatorAdapter } from '@/ontobdc/shared/adapter/state-evaluator';
import { StateTransitionHandlerAdapter } from '@/ontobdc/shared/adapter/state-transition-handler';
import { convertStatechart } from '@/ontobdc/shared/adapter/statechart-converter';
import type { IfcElementInspectionRequest, IfcElementInspectionStateEvaluatorPort, IfcElementInspectionStateTransitionHandlerPort } from './port';
import { IfcElementInspectionProcessState } from './state';

/** Discover the capabilities of the module without executing them yet. */
const capabilityImports = import.meta.glob<Record<string, unknown>>('../../capability/transformation/*.ts');

class IfcElementInspectionStateEvaluatorAdapter extends StateEvaluatorAdapter<IfcElementInspectionProcessState> implements IfcElementInspectionStateEvaluatorPort {}

/** Drives ifc_element_inspection. */
export class IfcElementInspectionStateTransitionHandler extends StateTransitionHandlerAdapter<IfcElementInspectionProcessState> implements IfcElementInspectionStateTransitionHandlerPort {
  static readonly NAME = 'ifc_element_inspection';
  static readonly CAPABILITY_ID_PREFIX = 'org.infobim.plugin.capability.transformation.target.';
  static readonly STATE_CONTEXT_NAME = 'IfcElementInspectionProcessStatePort';
  static readonly FINAL_STATE = IfcElementInspectionProcessState.IFC_ELEMENT_ENTITY_TAB_OPENED;

  constructor(request: IfcElementInspectionRequest) {
    super({
      name: IfcElementInspectionStateTransitionHandler.NAME,
      capabilityIdPrefix: IfcElementInspectionStateTransitionHandler.CAPABILITY_ID_PREFIX,
      stateContextName: IfcElementInspectionStateTransitionHandler.STATE_CONTEXT_NAME,
      statechart: convertStatechart(source),
      states: IfcElementInspectionProcessState,
      capabilities: capabilityImports,
      evaluator: IfcElementInspectionStateEvaluatorAdapter,
    }, 'globalId' in request
      ? { item: request.item, globalId: request.globalId }
      : { item: request.item, x: String(request.x), y: String(request.y) });
  }

  execute(): Promise<IfcElementInspectionProcessState> {
    return this.run(() => this.currentState);
  }
}
