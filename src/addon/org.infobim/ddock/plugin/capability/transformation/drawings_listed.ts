import { requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { CONTAINER_INSPECT_COMMAND } from '@/ontobdc/shared/domain/model/container-command';

const SOURCE = 'org_infobim_drawings_listed';

/**
 * Inspects the container again. The answer is the one the Data Environment listens to, so its Drawings group lists the PDF that was
 * federated as a drawing, with the DWG and DXF files.
 */
export class DrawingsListedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.drawings_listed',
    description: 'Inspect the container again so that the Drawings of the Data Environment list the new drawing.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    await requestCommand(CONTAINER_INSPECT_COMMAND, SOURCE);

    context.etl.write('drawing_add', context.requestId, context.state, {
      phase: 'done',
      entity: {},
      result: {},
    });
  }
}
