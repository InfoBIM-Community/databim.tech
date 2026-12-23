import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { FederatedView } from '@/addon/org.infobim/ddock/domain/model/federated-element';
import { MergedNodes } from '@/addon/org.infobim/ddock/adapter/merged-nodes';

/**
 * The command that joins what the view stands for: the place with `--guid`, the class with `--ifc-class`, `--direct` for the elements the place is the last of (with no place,
 * the ones in no place) and, for a view limited to a phase, `--phase` with it or `--no-phase` for the elements that have none.
 */
const mergeCommand = ({ guid, ifcClass, direct, phase }: FederatedView): string =>
  [
    'infobim project --merge-federated',
    guid === null ? null : `--guid ${quoted(guid)}`,
    ifcClass === null ? null : `--ifc-class ${quoted(ifcClass)}`,
    direct ? '--direct' : null,
    phase === null ? null : phase.name === null ? '--no-phase' : `--phase ${quoted(phase.name)}`,
  ]
    .filter((part) => part !== null)
    .join(' ');

/**
 * Runs `infobim project --merge-federated` for the part of the federation the view stands for, which writes the file that joins what is federated in it, and answers with
 * the path of that file, which is in the cache of the project and is not made again while the files it is made of are the same.
 */
export async function mergeFederated(view: FederatedView, source: string): Promise<string> {
  if (view.guid === null && !view.direct && view.phase === null) throw new Error('The view is of no place, of no phase and is not of the elements in no place.');
  const result = await requestCommand(mergeCommand(view), source);
  const answer = result.stdout;
  const content = typeof answer === 'object' && answer !== null && !Array.isArray(answer) ? answer.content : undefined;
  const file = typeof content === 'object' && content !== null && !Array.isArray(content) ? content.file : undefined;
  if (typeof file !== 'string' || !file) throw new Error('The joining answered without the file it made.');
  MergedNodes.remember(file, view);
  return file;
}

/**
 * Runs `infobim project --merge-federated --elements <ids>`, which writes the file that joins the federated elements with those GlobalIds, and only them, and answers with the
 * path of that file in the cache of the project. The elements the federation does not have are not in it; when it has none of them the command fails.
 */
export async function mergeElements(globalIds: string[], source: string): Promise<string> {
  if (globalIds.length === 0) throw new Error('There are no elements to join.');
  const result = await requestCommand(`infobim project --merge-federated --elements ${quoted(globalIds.join('|'))}`, source);
  const answer = result.stdout;
  const content = typeof answer === 'object' && answer !== null && !Array.isArray(answer) ? answer.content : undefined;
  const file = typeof content === 'object' && content !== null && !Array.isArray(content) ? content.file : undefined;
  if (typeof file !== 'string' || !file) throw new Error('The joining answered without the file it made.');
  return file;
}
