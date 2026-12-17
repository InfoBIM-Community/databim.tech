import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import type { EntityField, EntityGroup } from '@/ontobdc/shared/domain/model/entity';
import { isIfcUnits } from '@/addon/org.infobim/ddock/adapter/ifc-units';

const SOURCE = 'org_infobim_ifc_project_units_listed';
const IFC_PROJECT = 'IfcProject';

/**
 * Asks InfoBIM for the units of the IfcProject, `infobim ifc --guid <GlobalId> --ifc-model-path <dataset> --units`, and puts them in the
 * entity as one more block, after the property sets: a field for each type of unit of IFC, the ones the project has no unit of with no
 * value, each the person can change to one of the units the type takes; the name of the block is the `group` of the fields, so the tab draws
 * them under it. Only the IfcProject has units: any other element goes on as it is, with nothing asked.
 */
export class IfcProjectUnitsListedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_project_units_listed',
    description: 'Run the listing of the units of the IfcProject and put them in the entity as a block.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const completed = context.etl.read('ifc_element_inspection', context.requestId, 'ifc_element_property_sets_completed');
    const { globalId, name, groups } = (completed?.result ?? {}) as { globalId?: string; name?: string; groups?: EntityGroup[] };
    if (!globalId || !groups) throw new Error('The completion of the property sets has no answer.');

    const element = groups.flatMap((group) => group.items).find((item) => item.id === globalId);
    if (!element) throw new Error(`The inspection of the element did not answer with ${globalId}.`);

    const enriched = element.type === IFC_PROJECT ? await this.withUnits(context, globalId, groups) : groups;

    context.etl.write('ifc_element_inspection', context.requestId, context.state, {
      phase: 'done',
      entity: { globalId },
      result: { globalId, name, groups: enriched },
    });
  }

  /** The groups with the units of the IfcProject in its entity, after everything else the entity has. */
  private async withUnits(context: CapabilityContext, globalId: string, groups: EntityGroup[]): Promise<EntityGroup[]> {
    const dataset = context.parameters.item;
    if (!dataset) throw new Error('The inspection carries no model to list the units of the IfcProject from.');

    const result = await requestCommand(`infobim ifc --guid ${quoted(globalId)} --ifc-model-path ${quoted(dataset)} --units`, SOURCE);
    const answer = result.stdout as { content?: unknown } | null;
    const units = answer?.content;
    if (!isIfcUnits(units)) throw new Error('The listing of the units did not answer with the units of the IfcProject.');

    const fields: EntityField[] = units.units.map((unit) => ({
      name: unit.name,
      labels: unit.labels,
      editable: unit.editable,
      datatype: unit.datatype,
      values: unit.values,
      options: unit.options,
      group: units.group,
      groupLabels: units.labels,
    }));

    return groups.map((group) => ({
      ...group,
      items: group.items.map((item) => (item.id === globalId ? { ...item, fields: [...item.fields, ...fields] } : item)),
    }));
  }
}
