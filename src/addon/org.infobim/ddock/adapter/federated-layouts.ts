import { Parser } from 'n3';
import { ContainerFileRepository } from '@/ontobdc/shared/adapter/container-file-repository';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import type { FederatedLayout, FederatedPlace } from '@/addon/org.infobim/ddock/domain/model/federated-element';

const INDEX = '.__infobim__/payload/triple/federated_elements.ttl';
const NS = 'https://infobim.org/ontology/ns#';
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';

/** A layout of a drawing that is federated, and the storey of the federation it is placed in. */
export type FederatedLayoutPlacement = FederatedLayout & { storey: FederatedPlace };

/**
 * The layouts of drawings that are federated, as the index of the elements of the federation says them: each is in one storey, and a
 * layout federated in two storeys is two of them. A project whose federation has no element yet has no index, and none.
 *
 * Raises:
 *   Error: there is no open container, an element of the index has a drawing and no layout (or a layout and no drawing), or a layout
 *     of the index is in no storey.
 */
export async function federatedLayouts(): Promise<FederatedLayoutPlacement[]> {
  const folder = ContainerRepository.getInstance().get()?.folder;
  if (!folder) throw new Error('There is no open container to read the layouts of the federation from.');
  const repository = ContainerFileRepository.of(folder);
  if (!(await repository.exists(INDEX))) return [];
  const quads = new Parser().parse(await repository.text(INDEX));
  const subjects = quads.filter((quad) => quad.predicate.value === RDF_TYPE && quad.object.value === `${NS}FederatedElement`).map((quad) => quad.subject.value);
  const one = (subject: string, name: string): string | undefined => quads.find((quad) => quad.subject.value === subject && quad.predicate.value === `${NS}${name}`)?.object.value;
  const placements: FederatedLayoutPlacement[] = [];
  for (const subject of subjects) {
    const drawing = one(subject, 'drawing');
    const name = one(subject, 'layout');
    if ((drawing === undefined) !== (name === undefined)) throw new Error(`The element ${subject} of the federation has a drawing and no layout, or a layout and no drawing, and it has both or neither.`);
    if (drawing === undefined || name === undefined) continue;
    const storey = one(subject, 'storeyGuid');
    if (storey === undefined) throw new Error(`The layout ${name} of the drawing ${drawing} is in the federation, in no storey.`);
    placements.push({ drawing, name, storey: { guid: storey, name: one(subject, 'storeyName') ?? null } });
  }
  return placements;
}
