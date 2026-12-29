import type { ProcessStatePort, StateEvaluatorPort, StateTransitionHandlerPort } from '@/ontobdc/shared/domain/model/worker';

/** Base contract of the states of drawing_add. */
export type DrawingAddProcessStatePort = ProcessStatePort;

/** Says which state a run of drawing_add is already in. */
export type DrawingAddStateEvaluatorPort = StateEvaluatorPort<DrawingAddProcessStatePort>;

export interface DrawingAddStateTransitionHandlerPort extends StateTransitionHandlerPort<DrawingAddProcessStatePort> {
  /** Walks the statechart to a final state. */
  execute(): Promise<DrawingAddProcessStatePort>;
}

/** The person gave up adding the drawing, by closing the file chooser or the page and scale form without confirming: nothing was changed. */
export class DrawingAddCancelledError extends Error {
  constructor() {
    super('The person gave up adding the drawing.');
    this.name = 'DrawingAddCancelledError';
  }
}
