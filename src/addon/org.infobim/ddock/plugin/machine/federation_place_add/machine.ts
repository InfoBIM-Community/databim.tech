import source from './standard_federation_place_add.yaml?raw';
import { StateEvaluatorAdapter } from '@/ontobdc/shared/adapter/state-evaluator';
import { StateTransitionHandlerAdapter } from '@/ontobdc/shared/adapter/state-transition-handler';
import { convertStatechart } from '@/ontobdc/shared/adapter/statechart-converter';
import type { FederationPlaceAddStateEvaluatorPort, FederationPlaceAddStateTransitionHandlerPort } from './port';
import { FederationPlaceAddProcessState } from './state';

/** Discover the capabilities of the module without executing them yet. */
const capabilityImports = import.meta.glob<Record<string, unknown>>('../../capability/transformation/*.ts');

class FederationPlaceAddStateEvaluatorAdapter extends StateEvaluatorAdapter<FederationPlaceAddProcessState> implements FederationPlaceAddStateEvaluatorPort {}

/** Drives federation_place_add. */
export class FederationPlaceAddStateTransitionHandler extends StateTransitionHandlerAdapter<FederationPlaceAddProcessState> implements FederationPlaceAddStateTransitionHandlerPort {
  static readonly NAME = 'federation_place_add';
  static readonly CAPABILITY_ID_PREFIX = 'org.infobim.plugin.capability.transformation.target.';
  static readonly STATE_CONTEXT_NAME = 'FederationPlaceAddProcessStatePort';
  static readonly FINAL_STATE = FederationPlaceAddProcessState.FEDERATION_PLACE_CREATED;

  constructor(ifcClass: string, parent: string | null) {
    super({
      name: FederationPlaceAddStateTransitionHandler.NAME,
      capabilityIdPrefix: FederationPlaceAddStateTransitionHandler.CAPABILITY_ID_PREFIX,
      stateContextName: FederationPlaceAddStateTransitionHandler.STATE_CONTEXT_NAME,
      statechart: convertStatechart(source),
      states: FederationPlaceAddProcessState,
      capabilities: capabilityImports,
      evaluator: FederationPlaceAddStateEvaluatorAdapter,
    }, parent === null ? { ifcClass } : { ifcClass, parent });
  }

  execute(): Promise<FederationPlaceAddProcessState> {
    return this.run(() => this.currentState);
  }
}
