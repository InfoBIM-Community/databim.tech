import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { projectTitleOf } from '@/addon/org.infobim/ddock/domain/model/project-title';

const IFC_PROJECT = 'IfcProject';
const NAME = 'name';

/**
 * The title of a project follows the name of its IfcProject (`ifc_project_title_saved` makes it, once the name is saved), so the new name has to
 * be one a title can be. It is checked before anything is saved: a name that is refused leaves everything as it was. With no change to the name of
 * the IfcProject nothing is checked.
 */
export class IfcProjectNameCheckedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_project_name_checked',
    description: 'Check that the new name of the IfcProject can be the title of the project, before anything is saved.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const id = context.parameters.id;
    if (!id) throw new Error('The save carries no element.');
    if (context.parameters.changes === undefined) throw new Error('The save carries no changes.');
    const changes = JSON.parse(context.parameters.changes) as Record<string, string>;
    const found = EntityRepository.getInstance().find(id);
    if (!found) throw new Error(`The element ${id} is not in the repository of entities.`);

    const renamed = found.item.type === IFC_PROJECT && NAME in changes;
    if (renamed) projectTitleOf(changes[NAME]);

    context.etl.write('ifc_element_save', context.requestId, context.state, {
      phase: 'done',
      entity: { id },
      result: { checked: renamed ? [NAME] : [] },
    });
  }
}
