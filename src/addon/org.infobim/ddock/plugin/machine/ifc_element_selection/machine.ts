import source from './standard_ifc_element_selection.yaml?raw';
import { StateEvaluatorAdapter } from '@/ontobdc/shared/adapter/state-evaluator';
import { StateTransitionHandlerAdapter } from '@/ontobdc/shared/adapter/state-transition-handler';
import { convertStatechart } from '@/ontobdc/shared/adapter/statechart-converter';
import type { IfcElementSelectionRequest, IfcElementSelectionStateEvaluatorPort, IfcElementSelectionStateTransitionHandlerPort } from './port';
import { IfcElementSelectionProcessState } from './state';

/** Discover the capabilities of the module without executing them yet. */
const capabilityImports = import.meta.glob<Record<string, unknown>>('../../capability/transformation/*.ts');

class IfcElementSelectionStateEvaluatorAdapter extends StateEvaluatorAdapter<IfcElementSelectionProcessState> implements IfcElementSelectionStateEvaluatorPort {}

/** Drives ifc_element_selection. */
export class IfcElementSelectionStateTransitionHandler extends StateTransitionHandlerAdapter<IfcElementSelectionProcessState> implements IfcElementSelectionStateTransitionHandlerPort {
  static readonly NAME = 'ifc_element_selection';
  static readonly CAPABILITY_ID_PREFIX = 'org.infobim.plugin.capability.transformation.target.';
  static readonly STATE_CONTEXT_NAME = 'IfcElementSelectionProcessStatePort';
  static readonly FINAL_STATE = IfcElementSelectionProcessState.IFC_ELEMENT_SELECTED;

  constructor(request: IfcElementSelectionRequest) {
    super({
      name: IfcElementSelectionStateTransitionHandler.NAME,
      capabilityIdPrefix: IfcElementSelectionStateTransitionHandler.CAPABILITY_ID_PREFIX,
      stateContextName: IfcElementSelectionStateTransitionHandler.STATE_CONTEXT_NAME,
      statechart: convertStatechart(source),
      states: IfcElementSelectionProcessState,
      capabilities: capabilityImports,
      evaluator: IfcElementSelectionStateEvaluatorAdapter,
    }, { item: request.item, x: String(request.x), y: String(request.y) });
  }

  execute(): Promise<IfcElementSelectionProcessState> {
    return this.run(() => this.currentState);
  }
}
