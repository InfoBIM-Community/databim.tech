import { Parser } from 'n3';
import { ContainerFileRepository } from '@/ontobdc/shared/adapter/container-file-repository';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';

const INDEX = '.__infobim__/payload/triple/federated_storeys.ttl';
const NS = 'https://infobim.org/ontology/ns#';
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';

export type FederatedStorey = { guid: string; name: string; elevation: number | null };

/**
 * The storeys of the federation, as its index says them, by height. A project whose federation has no storey yet has no index,
 * and none.
 *
 * Raises:
 *   Error: there is no open container, or a storey of the index has no GlobalId.
 */
export async function federatedStoreys(): Promise<FederatedStorey[]> {
  const folder = ContainerRepository.getInstance().get()?.folder;
  if (!folder) throw new Error('There is no open container to read the storeys of the federation from.');
  const repository = ContainerFileRepository.of(folder);
  if (!(await repository.exists(INDEX))) return [];
  const quads = new Parser().parse(await repository.text(INDEX));
  const subjects = quads.filter((quad) => quad.predicate.value === RDF_TYPE && quad.object.value === `${NS}FederatedStorey`).map((quad) => quad.subject.value);
  const one = (subject: string, name: string): string | undefined => quads.find((quad) => quad.subject.value === subject && quad.predicate.value === `${NS}${name}`)?.object.value;
  return subjects
    .map((subject) => {
      const guid = one(subject, 'globalId');
      if (guid === undefined) throw new Error(`The storey ${subject} of the federation has no GlobalId.`);
      const elevation = one(subject, 'elevation');
      return { guid, name: one(subject, 'name') ?? guid, elevation: elevation === undefined ? null : Number(elevation) };
    })
    .sort((left, right) => (left.elevation ?? -Infinity) - (right.elevation ?? -Infinity));
}
