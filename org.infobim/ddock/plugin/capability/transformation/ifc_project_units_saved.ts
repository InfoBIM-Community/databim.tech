import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { fieldKey } from '@/ontobdc/shared/adapter/entity-field-key';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { IFC_UNITS_GROUP } from '@/addon/org.infobim/ddock/adapter/ifc-units';

const SOURCE = 'org_infobim_ifc_project_units_saved';

/**
 * Saves the changes to the units of the IfcProject in one run of
 * `infobim ifc --guid <GlobalId> --ifc-model-path <dataset> --units --update '<units as JSON>'`, which writes the descriptor of the
 * project with the units that changed and no other. A type of unit the person left with no value is sent empty, and InfoBIM saves no
 * unit for it. With no change to the units nothing is run.
 */
export class IfcProjectUnitsSavedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_project_units_saved',
    description: 'Save the changes to the units of the IfcProject in the descriptor of the project.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const id = context.parameters.id;
    if (!id) throw new Error('The save carries no element.');
    if (context.parameters.changes === undefined) throw new Error('The save carries no changes.');
    const changes = JSON.parse(context.parameters.changes) as Record<string, string>;
    const found = EntityRepository.getInstance().find(id);
    if (!found) throw new Error(`The element ${id} is not in the repository of entities.`);

    // The units that changed, by the type of unit (the name of the field, not its key).
    const units: Record<string, string> = {};
    for (const field of found.item.fields) {
      const key = fieldKey(field);
      if (field.group === IFC_UNITS_GROUP && key in changes) units[field.name] = changes[key];
    }

    if (Object.keys(units).length > 0) {
      // The command parser has no escape syntax: the JSON goes inside single quotes, so an apostrophe is written as its JSON escape.
      const source = JSON.stringify(units).replaceAll("'", '\\u0027');
      await requestCommand(`infobim ifc --guid ${quoted(id)} --ifc-model-path ${quoted(found.group.id)} --units --update '${source}'`, SOURCE);
    }

    context.etl.write('ifc_element_save', context.requestId, context.state, {
      phase: 'done',
      entity: { id },
      result: { saved: Object.keys(units) },
    });
  }
}
