import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import type { EntityGroup } from '@/ontobdc/shared/domain/model/entity';

/**
 * Reads the federated elements of an IFC class as a group of entities (`infobim project --federated-entities --ifc-class <class>`),
 * puts the group in the repository of entities and tells the tables to draw it again. Returns the group.
 */
export async function readFederatedGroup(ifcClass: string, source: string): Promise<EntityGroup> {
  const result = await requestCommand(`infobim project --federated-entities --ifc-class ${quoted(ifcClass)}`, source);
  const group = (result.stdout as unknown as { content?: { group?: EntityGroup } }).content?.group;
  if (!group || !Array.isArray(group.items)) throw new Error(`The listing of the federated ${ifcClass} elements carries no group.`);
  EntityRepository.getInstance().attach([group]);
  eventBus.publish('presentation.container.entity.found', source, { groups: [group] });
  return group;
}
