import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { entityGroupsOf } from '@/ontobdc/shared/adapter/container-format';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { projectTitleOf } from '@/addon/org.infobim/ddock/domain/model/project-title';

const SOURCE = 'org_infobim_ifc_project_title_saved';
const IFC_PROJECT = 'IfcProject';
const NAME = 'name';

/**
 * The name of the IfcProject is the truth of the project, kept in its descriptor (`payload/triple/ifc_project.ttl`, not in an IFC model); the title
 * of the project is a copy of it in the metadata of the container, and what names the project (the bar, the Home tab, the list of the containers)
 * says that copy. Once the fields are saved, this step reads the name where they saved it, `infobim ifc --guid <GlobalId> --ifc-model-path <dataset> --inspect`,
 * and makes it the title, as `infobim project --update 'title=<name>'` does. With no change to the name of the IfcProject nothing is asked.
 */
export class IfcProjectTitleSavedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.ifc_project_title_saved',
    description: 'Change the title of the project to the name of its IfcProject, as the descriptor of the project holds it.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const id = context.parameters.id;
    if (!id) throw new Error('The save carries no element.');
    if (context.parameters.changes === undefined) throw new Error('The save carries no changes.');
    const changes = JSON.parse(context.parameters.changes) as Record<string, string>;
    const found = EntityRepository.getInstance().find(id);
    if (!found) throw new Error(`The element ${id} is not in the repository of entities.`);

    const renamed = found.item.type === IFC_PROJECT && NAME in changes;
    if (renamed) {
      const stored = await this.storedName(id, found.group.id);
      await requestCommand(`infobim project --update ${quoted(`title=${projectTitleOf(stored)}`)}`, SOURCE);
    }

    context.etl.write('ifc_element_save', context.requestId, context.state, {
      phase: 'done',
      entity: { id },
      result: { saved: renamed ? ['title'] : [] },
    });
  }

  /** The name of the IfcProject as the descriptor of the project holds it now. */
  private async storedName(id: string, dataset: string): Promise<string> {
    const answer = await requestCommand(`infobim ifc --guid ${quoted(id)} --ifc-model-path ${quoted(dataset)} --inspect`, SOURCE);
    const item = entityGroupsOf(answer.stdout)?.flatMap((group) => group.items).find((candidate) => candidate.id === id);
    if (!item) throw new Error(`The inspection of the project did not answer with the IfcProject ${id}.`);
    return item.name;
  }
}
