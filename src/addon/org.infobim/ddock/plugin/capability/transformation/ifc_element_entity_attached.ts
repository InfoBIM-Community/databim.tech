import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { EntityGroup } from '@/ontobdc/shared/domain/model/entity';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';

const SOURCE = 'org_infobim_ifc_element_entity_attached';

/** Puts the entity, as the inspection answered it and the property sets listed and completed, and the units of the IfcProject, enriched it, in the repository of entities, and publishes that it was found. */
export class IfcElementEntityAttachedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_element_entity_attached',
    description: 'Attach the entity of the inspected element to the repository of entities.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const inspected = context.etl.read('ifc_element_inspection', context.requestId, 'ifc_project_units_listed');
    const { globalId, groups } = (inspected?.result ?? {}) as { globalId?: string; groups?: EntityGroup[] };
    if (!globalId || !groups) throw new Error('The inspection of the element, with its property sets and units, has no answer.');

    EntityRepository.getInstance().attach(groups);
    eventBus.publish('presentation.container.entity.found', SOURCE, { groups });

    context.etl.write('ifc_element_inspection', context.requestId, context.state, {
      phase: 'done',
      entity: { globalId },
      result: { globalId },
    });
  }
}
