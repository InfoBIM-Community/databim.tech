import type { ProcessStatePort, StateEvaluatorPort, StateTransitionHandlerPort } from '@/ontobdc/shared/domain/model/worker';

/** Base contract of the states of drawing_sheet_add. */
export type DrawingSheetAddProcessStatePort = ProcessStatePort;

/** Says which state a run of drawing_sheet_add is already in. */
export type DrawingSheetAddStateEvaluatorPort = StateEvaluatorPort<DrawingSheetAddProcessStatePort>;

export interface DrawingSheetAddStateTransitionHandlerPort extends StateTransitionHandlerPort<DrawingSheetAddProcessStatePort> {
  /** Walks the statechart to a final state. */
  execute(): Promise<DrawingSheetAddProcessStatePort>;
}

/** The person gave up creating the sheet, by closing the form without confirming: nothing was changed. */
export class DrawingSheetAddCancelledError extends Error {
  constructor() {
    super('The person gave up creating the drawing sheet.');
    this.name = 'DrawingSheetAddCancelledError';
  }
}
