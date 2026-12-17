import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { isLabels } from '@/addon/org.infobim/ddock/adapter/ifc-labels';
import type { EntityField, EntityGroup, EntityItem } from '@/ontobdc/shared/domain/model/entity';

type DescribedProperty = { name: string; labels: Record<string, string>; datatype: string; editable: boolean; values: string[] };
type DescribedSet = { name: string; labels: Record<string, string>; properties: DescribedProperty[] };

const isDescribedSets = (value: unknown): value is DescribedSet[] =>
  Array.isArray(value) && value.every((set) =>
    typeof set?.name === 'string' && isLabels(set.labels) && Array.isArray(set.properties) &&
    set.properties.every((property: { name?: unknown; labels?: unknown; datatype?: unknown; editable?: unknown; values?: unknown }) =>
      typeof property?.name === 'string' && isLabels(property.labels) && typeof property.datatype === 'string' && typeof property.editable === 'boolean' &&
      Array.isArray(property.values) && property.values.every((item) => typeof item === 'string')));

const SOURCE = 'org_infobim_ifc_element_property_sets_completed';

/**
 * Asks InfoBIM to describe the class of the element, `infobim ifc --ifc-class <class> --describe --schema <schema>`, and
 * completes the property sets of the entity with it: every property of every property set and quantity set that applies to
 * the class is a field of the entity, the ones the element has a value for with it and the others with none, so the tab
 * shows everything the element could have, and can edit it. The sets come in the order of the description, each with its properties in the
 * order of the description; what the element has and the description does not know (a set of its own) goes after them.
 */
export class IfcElementPropertySetsCompletedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_element_property_sets_completed',
    description: 'Run the description of the class of the element and add the properties it has no value for to the entity.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const listed = context.etl.read('ifc_element_inspection', context.requestId, 'ifc_element_property_sets_listed');
    const { globalId, name, schema, groups } = (listed?.result ?? {}) as { globalId?: string; name?: string; schema?: string; groups?: EntityGroup[] };
    if (!globalId || !schema || !groups) throw new Error('The listing of the property sets has no answer.');

    const element = groups.flatMap((group) => group.items).find((item) => item.id === globalId);
    const ifcClass = element?.fields.find((field) => field.name === 'ifc_class')?.values[0];
    if (!element || !ifcClass) throw new Error('The entity of the element has no IFC class.');

    const result = await requestCommand(`infobim ifc --ifc-class ${quoted(ifcClass)} --describe --schema ${quoted(schema)}`, SOURCE);
    const answer = result.stdout as { content?: { property_sets?: unknown } } | null;
    const described = answer?.content?.property_sets;
    if (!isDescribedSets(described)) throw new Error('The description of the class did not answer with property sets.');

    const completed: EntityGroup[] = groups.map((group) => ({
      ...group,
      items: group.items.map((item) => (item.id === globalId ? { ...item, fields: this.completed(item, described) } : item)),
    }));

    context.etl.write('ifc_element_inspection', context.requestId, context.state, {
      phase: 'done',
      entity: { globalId },
      result: { globalId, name, groups: completed },
    });
  }

  /**
   * The fields of the item with no group, then the property sets of the description with what the item has in them, then the
   * rest. Every property of the description says the datatype it is edited as, the values an enumeration takes and whether
   * it can be edited at all (a structure cannot); the ones the item has keep their values.
   */
  private completed(item: EntityItem, described: DescribedSet[]): EntityField[] {
    const own = item.fields.filter((field) => !field.group);
    const has = (group: string, name: string): EntityField | undefined => item.fields.find((field) => field.group === group && field.name === name);
    const shaped = (set: DescribedSet, property: DescribedProperty): EntityField => ({
      name: property.name,
      labels: property.labels,
      values: has(set.name, property.name)?.values ?? [],
      group: set.name,
      groupLabels: set.labels,
      editable: property.editable,
      datatype: property.datatype,
      ...(property.values.length > 0 ? { options: property.values } : {}),
    });

    const known = new Set(described.map((set) => set.name));
    const fromDescription = described.flatMap((set) => {
      const templates = new Set(set.properties.map((property) => property.name));
      return [
        ...set.properties.map((property) => shaped(set, property)),
        ...item.fields.filter((field) => field.group === set.name && !templates.has(field.name)),
      ];
    });
    const ofItsOwn = item.fields.filter((field) => field.group && !known.has(field.group));
    return [...own, ...fromDescription, ...ofItsOwn];
  }
}
