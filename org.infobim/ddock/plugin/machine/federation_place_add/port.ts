import type { ProcessStatePort, StateEvaluatorPort, StateTransitionHandlerPort } from '@/ontobdc/shared/domain/model/worker';

/** Base contract of the states of federation_place_add. */
export type FederationPlaceAddProcessStatePort = ProcessStatePort;

/** Says which state a run of federation_place_add is already in. */
export type FederationPlaceAddStateEvaluatorPort = StateEvaluatorPort<FederationPlaceAddProcessStatePort>;

export interface FederationPlaceAddStateTransitionHandlerPort extends StateTransitionHandlerPort<FederationPlaceAddProcessStatePort> {
  /** Walks the statechart to a final state. */
  execute(): Promise<FederationPlaceAddProcessStatePort>;
}

/** The person gave up creating the place, by closing a question without answering: nothing was changed. */
export class FederationPlaceAddCancelledError extends Error {
  constructor() {
    super('The person gave up creating the place.');
    this.name = 'FederationPlaceAddCancelledError';
  }
}
