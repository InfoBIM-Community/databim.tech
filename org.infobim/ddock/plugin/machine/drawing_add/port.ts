import type { DrawingAddStateValue } from './state';

/** What the statechart's guards and actions ask of the machine. */
export interface DrawingAddHandlerPort {
  /** Whether the machine may go from its current state to this one. */
  canTransitTo(state: DrawingAddStateValue): boolean;
  /** Records that the machine entered the state. */
  performStateTransition(state: DrawingAddStateValue): void;
}

/** The person gave up adding the drawing, by closing the file chooser or the page and scale form without confirming: nothing was changed. */
export class DrawingAddCancelledError extends Error {
  constructor() {
    super('The person gave up adding the drawing.');
    this.name = 'DrawingAddCancelledError';
  }
}
