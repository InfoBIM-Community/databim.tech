import { requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { FederatedElement } from '@/addon/org.infobim/ddock/domain/model/federated-element';

const LIST_COMMAND = 'infobim project --federated';

/**
 * The elements of the federation, as `infobim project --federated` lists them now, for `source` to be the one that asked.
 *
 * Raises:
 *   Error: the command failed, or its answer carries no list of elements.
 */
export async function readFederatedElements(source: string): Promise<FederatedElement[]> {
  const result = await requestCommand(LIST_COMMAND, source);
  const elements = (result.stdout as unknown as { content?: { elements?: FederatedElement[] } }).content?.elements;
  if (!Array.isArray(elements)) throw new Error('The listing of the federated elements carries no elements.');
  return elements;
}
