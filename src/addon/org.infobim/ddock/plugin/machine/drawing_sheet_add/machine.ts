import source from './standard_drawing_sheet_add.yaml?raw';
import { StateEvaluatorAdapter } from '@/ontobdc/shared/adapter/state-evaluator';
import { StateTransitionHandlerAdapter } from '@/ontobdc/shared/adapter/state-transition-handler';
import { convertStatechart } from '@/ontobdc/shared/adapter/statechart-converter';
import type { DrawingSheetAddStateEvaluatorPort, DrawingSheetAddStateTransitionHandlerPort } from './port';
import { DrawingSheetAddProcessState } from './state';

/** Discover the capabilities of the module without executing them yet. */
const capabilityImports = import.meta.glob<Record<string, unknown>>('../../capability/transformation/*.ts');

class DrawingSheetAddStateEvaluatorAdapter extends StateEvaluatorAdapter<DrawingSheetAddProcessState> implements DrawingSheetAddStateEvaluatorPort {}

/** Drives drawing_sheet_add. */
export class DrawingSheetAddStateTransitionHandler extends StateTransitionHandlerAdapter<DrawingSheetAddProcessState> implements DrawingSheetAddStateTransitionHandlerPort {
  static readonly NAME = 'drawing_sheet_add';
  static readonly CAPABILITY_ID_PREFIX = 'org.infobim.plugin.capability.transformation.target.';
  static readonly STATE_CONTEXT_NAME = 'DrawingSheetAddProcessStatePort';
  static readonly FINAL_STATE = DrawingSheetAddProcessState.DRAWING_SHEET_OPENED;

  constructor(template: string, templateName: string) {
    super({
      name: DrawingSheetAddStateTransitionHandler.NAME,
      capabilityIdPrefix: DrawingSheetAddStateTransitionHandler.CAPABILITY_ID_PREFIX,
      stateContextName: DrawingSheetAddStateTransitionHandler.STATE_CONTEXT_NAME,
      statechart: convertStatechart(source),
      states: DrawingSheetAddProcessState,
      capabilities: capabilityImports,
      evaluator: DrawingSheetAddStateEvaluatorAdapter,
    }, { template, templateName });
  }

  execute(): Promise<DrawingSheetAddProcessState> {
    return this.run(() => this.currentState);
  }
}
