import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { fieldKey } from '@/ontobdc/shared/adapter/entity-field-key';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { IFC_UNITS_GROUP } from '@/addon/org.infobim/ddock/adapter/ifc-units';

const SOURCE = 'org_infobim_ifc_element_property_sets_saved';

/**
 * Saves the changes to the property sets and quantity sets, ONE set for each run of
 * `infobim ifc --guid <GlobalId> --ifc-model-path <file> --pset <set> --update '<properties as JSON>'`, in the order the
 * sets are in the tab. The first set that cannot be saved stops the rest, and the failure is the one of its command. With no
 * such change nothing is run.
 */
export class IfcElementPropertySetsSavedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_element_property_sets_saved',
    description: 'Save the changes to the property sets and quantity sets of the element, one set at a time.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const id = context.parameters.id;
    if (!id) throw new Error('The save carries no element.');
    const changes = JSON.parse(context.parameters.changes ?? '{}') as Record<string, string>;
    const found = EntityRepository.getInstance().find(id);
    if (!found) throw new Error(`The element ${id} is not in the repository of entities.`);

    // The sets, in the order of the tab, each with the properties that changed (the name of the property, not its key).
    const sets = new Map<string, Record<string, string>>();
    for (const field of found.item.fields) {
      const key = fieldKey(field);
      // The units of the IfcProject are a group of the tab, saved by their own step: they are not a property set.
      if (!field.group || field.group === IFC_UNITS_GROUP || !(key in changes)) continue;
      sets.set(field.group, { ...(sets.get(field.group) ?? {}), [field.name]: changes[key] });
    }

    for (const [set, properties] of sets) {
      const source = JSON.stringify(properties).replaceAll("'", '\\u0027');
      await requestCommand(`infobim ifc --guid ${quoted(id)} --ifc-model-path ${quoted(found.group.id)} --pset ${quoted(set)} --update '${source}'`, SOURCE);
    }

    context.etl.write('ifc_element_save', context.requestId, context.state, {
      phase: 'done',
      entity: { id },
      result: { saved: [...sets.keys()] },
    });
  }
}
