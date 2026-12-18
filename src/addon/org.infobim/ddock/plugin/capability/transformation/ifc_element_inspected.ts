import { IfcViewRepository } from '@/addon/org.infobim/ddock/adapter/ifc-view-repository';
import { entityGroupsOf } from '@/ontobdc/shared/adapter/container-format';
import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';

const SOURCE = 'org_infobim_ifc_element_inspected';

/**
 * Asks InfoBIM to inspect the element, `infobim ifc --guid <GlobalId> --ifc-model-path <file> --inspect`: its answer is
 * the element as an entity, with its fields, the attributes of its class and its property sets. It has to hold the element.
 */
export class IfcElementInspectedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_element_inspected',
    description: 'Run the inspection of the element and read the entity it answers.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const identified = context.etl.read('ifc_element_inspection', context.requestId, 'inspected_element_identified');
    const { globalId, name } = (identified?.result ?? {}) as { globalId?: string; name?: string };
    if (!globalId) throw new Error('The element to inspect was not identified.');

    const result = await requestCommand(`infobim ifc --guid ${quoted(globalId)} --ifc-model-path ${quoted(IfcViewRepository.getInstance().modelOf(context.parameters.item ?? '', globalId))} --inspect`, SOURCE);
    const groups = entityGroupsOf(result.stdout);
    if (!groups?.some((group) => group.items.some((item) => item.id === globalId))) {
      throw new Error('The inspection did not answer with the element.');
    }

    context.etl.write('ifc_element_inspection', context.requestId, context.state, {
      phase: 'done',
      entity: { globalId },
      result: { globalId, name, groups },
    });
  }
}
