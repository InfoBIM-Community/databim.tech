import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { fieldKey } from '@/ontobdc/shared/adapter/entity-field-key';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { CONTAINER_ENTITY_COMMAND } from '@/ontobdc/shared/domain/model/container-command';

const SOURCE = 'org_infobim_ifc_element_fields_saved';
const IFC_PROJECT = 'IfcProject';

/**
 * Saves the changes to the fields that are not of a property set, the fields of the facade and the attributes of the class,
 * the way the container saves an entity: `ontobdc container --entity <GlobalId> --update '<changes as JSON>'`. The IfcProject is
 * saved by InfoBIM, `infobim ifc --guid <GlobalId> --ifc-model-path <dataset> --update '<changes as JSON>'`, for the container only
 * knows the fields of its facade, and the attributes of the IfcProject the facade does not have (its LongName) are changed in the
 * project all the same. With no such change nothing is run.
 */
export class IfcElementFieldsSavedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_element_fields_saved',
    description: 'Save the changes to the fields of the element that are not of a property set.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const id = context.parameters.id;
    if (!id) throw new Error('The save carries no element.');
    const changes = JSON.parse(context.parameters.changes ?? '{}') as Record<string, string>;
    const found = EntityRepository.getInstance().find(id);
    if (!found) throw new Error(`The element ${id} is not in the repository of entities.`);

    const ofSets = new Set(found.item.fields.filter((field) => field.group).map(fieldKey));
    const own = Object.fromEntries(Object.entries(changes).filter(([key]) => !ofSets.has(key)));
    if (Object.keys(own).length > 0) {
      // The command parser has no escape syntax: the JSON goes inside single quotes, so an apostrophe is written as its JSON escape.
      const source = JSON.stringify(own).replaceAll("'", '\\u0027');
      const command = found.item.type === IFC_PROJECT
        ? `infobim ifc --guid ${quoted(id)} --ifc-model-path ${quoted(found.group.id)} --update '${source}'`
        : `${CONTAINER_ENTITY_COMMAND} ${quoted(id)} --update '${source}'`;
      await requestCommand(command, SOURCE);
    }

    context.etl.write('ifc_element_save', context.requestId, context.state, {
      phase: 'done',
      entity: { id },
      result: { saved: Object.keys(own) },
    });
  }
}
