import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';

const SOURCE = 'org_infobim_ifc_element_entity_tab_opened';

/** Asks for the tab of the entity of the element to open in the surface. */
export class IfcElementEntityTabOpenedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_element_entity_tab_opened',
    description: 'Open the element as an entity tab.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const identified = context.etl.read('ifc_element_inspection', context.requestId, 'inspected_element_identified');
    const { globalId, name } = (identified?.result ?? {}) as { globalId?: string; name?: string };
    if (!globalId) throw new Error('The element to open was not identified.');

    eventBus.publish('presentation.main.panel.open.requested', SOURCE, {
      container: 'surface',
      id: `entity:${globalId}`,
      component: 'entity',
      title: name || globalId,
    });

    context.etl.write('ifc_element_inspection', context.requestId, context.state, {
      phase: 'done',
      entity: { globalId },
      result: { globalId },
    });
  }
}
