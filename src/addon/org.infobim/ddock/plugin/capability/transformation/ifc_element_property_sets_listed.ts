import { IfcViewRepository } from '@/addon/org.infobim/ddock/adapter/ifc-view-repository';
import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { isLabels } from '@/addon/org.infobim/ddock/adapter/ifc-labels';
import type { EntityField, EntityGroup } from '@/ontobdc/shared/domain/model/entity';

const SOURCE = 'org_infobim_ifc_element_property_sets_listed';

type PropertySet = { name: string; labels: Record<string, string>; properties: Array<{ name: string; labels: Record<string, string>; values: string[] }> };

const isPropertySets = (value: unknown): value is PropertySet[] =>
  Array.isArray(value) && value.every((set) =>
    typeof set?.name === 'string' && isLabels(set.labels) && Array.isArray(set.properties) &&
    set.properties.every((property: { name?: unknown; labels?: unknown; values?: unknown }) =>
      typeof property?.name === 'string' && isLabels(property.labels) && Array.isArray(property.values) && property.values.every((item) => typeof item === 'string')));

/**
 * Asks InfoBIM for the property sets of the element, `infobim ifc --guid <GlobalId> --ifc-model-path <file> --pset`, and
 * puts them in the entity the inspection answered: each property is a field of the entity the person can change, and the name of its
 * set is the `group` of the field, so the tab draws every set as a block under its name.
 */
export class IfcElementPropertySetsListedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_element_property_sets_listed',
    description: 'Run the listing of the property sets of the element and put them in the entity the inspection answered.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const inspected = context.etl.read('ifc_element_inspection', context.requestId, 'ifc_element_inspected');
    const { globalId, name, groups } = (inspected?.result ?? {}) as { globalId?: string; name?: string; groups?: EntityGroup[] };
    if (!globalId || !groups) throw new Error('The inspection of the element has no answer.');

    const result = await requestCommand(`infobim ifc --guid ${quoted(globalId)} --ifc-model-path ${quoted(IfcViewRepository.getInstance().modelOf(context.parameters.item ?? '', globalId))} --pset`, SOURCE);
    const answer = result.stdout as { content?: { property_sets?: unknown; schema?: unknown } } | null;
    const sets = answer?.content?.property_sets;
    const schema = answer?.content?.schema;
    if (!isPropertySets(sets) || typeof schema !== 'string' || !schema) throw new Error('The listing of the property sets did not answer with property sets and the schema of the model.');

    const fields: EntityField[] = sets.flatMap((set) =>
      set.properties.map((property) => ({ name: property.name, labels: property.labels, editable: true, values: property.values, group: set.name, groupLabels: set.labels })));
    const enriched: EntityGroup[] = groups.map((group) => ({
      ...group,
      items: group.items.map((item) => (item.id === globalId ? { ...item, fields: [...item.fields, ...fields] } : item)),
    }));

    context.etl.write('ifc_element_inspection', context.requestId, context.state, {
      phase: 'done',
      entity: { globalId },
      result: { globalId, name, schema, groups: enriched },
    });
  }
}
