import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';

/** Creates the place with `infobim project --federate-new-place`; the federation is listed again when the command works. */
export class FederationPlaceCreatedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.federation_place_created',
    description: 'Create the place in the federation.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const named = context.etl.read('federation_place_add', context.requestId, 'federation_place_named');
    const { ifcClass, parent } = (named?.entity ?? {}) as { ifcClass?: string; parent?: string | null };
    const { name, elevation } = (named?.result ?? {}) as { name?: string; elevation?: string | null };
    if (!ifcClass || parent === undefined || !name || elevation === undefined) throw new Error('The place was not named before it is created.');

    const height = elevation === null ? '' : ` --elevation ${quoted(elevation)}`;
    const inside = parent === null ? '' : ` --parent ${quoted(parent)}`;
    await requestCommand(`infobim project --federate-new-place --ifc-class ${quoted(ifcClass)} --name ${quoted(name)}${inside}${height}`, 'federation_place_add');
  }
}
