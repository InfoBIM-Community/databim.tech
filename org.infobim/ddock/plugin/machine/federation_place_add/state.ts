import { ProcessStateAdapter } from '@/ontobdc/shared/adapter/process-state';
import type { FederationPlaceAddProcessStatePort } from './port';

/** The states of creating a site, a building or a storey in the federation. */
export class FederationPlaceAddProcessState extends ProcessStateAdapter implements FederationPlaceAddProcessStatePort {
  static readonly UNDEFINED = new FederationPlaceAddProcessState('__undefined__');
  static readonly FEDERATION_PLACE_NAMED = new FederationPlaceAddProcessState('__federation_place_named__');
  static readonly FEDERATION_PLACE_CREATED = new FederationPlaceAddProcessState('__federation_place_created__');

  static getState(state: string): FederationPlaceAddProcessState {
    return ProcessStateAdapter.named([
      FederationPlaceAddProcessState.UNDEFINED,
      FederationPlaceAddProcessState.FEDERATION_PLACE_NAMED,
      FederationPlaceAddProcessState.FEDERATION_PLACE_CREATED,
    ], state);
  }
}
