import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { promptDialog } from '@/ontobdc/shared/adapter/prompt-dialog';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { FederationPlaceAddCancelledError } from '@/addon/org.infobim/ddock/plugin/machine/federation_place_add/port';

const ELEVATION_PATTERN = /^-?[0-9]+([.,][0-9]+)?$/;

/** Asks the person for the name of the place and, for a storey, its elevation in metres. Closing a question gives the creation up. */
export class FederationPlaceNamedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.federation_place_named',
    description: 'Ask the person for the name, and the elevation of a storey, of the new place.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const ifcClass = String(context.parameters.ifcClass);
    const parent = context.parameters.parent === undefined ? null : String(context.parameters.parent);
    const ask = async (label: string): Promise<string> => {
      const answer = await promptDialog({ title: label, label, confirmLabel: translate('federated.new.create'), cancelLabel: translate('confirm.cancel') });
      if (answer === null) throw new FederationPlaceAddCancelledError();
      return answer;
    };
    const name = await ask(translate('federated.new.name'));
    let elevation: string | null = null;
    if (ifcClass === 'IfcBuildingStorey') {
      const answer = await ask(translate('federated.new.elevation'));
      if (!ELEVATION_PATTERN.test(answer)) throw new Error(translate('federated.new.invalidElevation', { value: answer }));
      elevation = answer.replace(',', '.');
    }
    context.etl.write('federation_place_add', context.requestId, context.state, { phase: 'done', entity: { ifcClass, parent }, result: { name, elevation } });
  }
}
