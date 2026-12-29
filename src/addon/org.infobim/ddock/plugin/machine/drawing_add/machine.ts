import source from './standard_drawing_add.yaml?raw';
import { StateEvaluatorAdapter } from '@/ontobdc/shared/adapter/state-evaluator';
import { StateTransitionHandlerAdapter } from '@/ontobdc/shared/adapter/state-transition-handler';
import { convertStatechart } from '@/ontobdc/shared/adapter/statechart-converter';
import type { DrawingAddStateEvaluatorPort, DrawingAddStateTransitionHandlerPort } from './port';
import { DrawingAddProcessState } from './state';

/** Discover the capabilities of the module without executing them yet. */
const capabilityImports = import.meta.glob<Record<string, unknown>>('../../capability/transformation/*.ts');

class DrawingAddStateEvaluatorAdapter extends StateEvaluatorAdapter<DrawingAddProcessState> implements DrawingAddStateEvaluatorPort {}

/** Drives drawing_add. */
export class DrawingAddStateTransitionHandler extends StateTransitionHandlerAdapter<DrawingAddProcessState> implements DrawingAddStateTransitionHandlerPort {
  static readonly NAME = 'drawing_add';
  static readonly CAPABILITY_ID_PREFIX = 'org.infobim.plugin.capability.transformation.target.';
  static readonly STATE_CONTEXT_NAME = 'DrawingAddProcessStatePort';
  static readonly FINAL_STATE = DrawingAddProcessState.DRAWINGS_LISTED;

  constructor() {
    super({
      name: DrawingAddStateTransitionHandler.NAME,
      capabilityIdPrefix: DrawingAddStateTransitionHandler.CAPABILITY_ID_PREFIX,
      stateContextName: DrawingAddStateTransitionHandler.STATE_CONTEXT_NAME,
      statechart: convertStatechart(source),
      states: DrawingAddProcessState,
      capabilities: capabilityImports,
      evaluator: DrawingAddStateEvaluatorAdapter,
    }, {});
  }

  execute(): Promise<DrawingAddProcessState> {
    return this.run(() => this.currentState);
  }
}
