import { requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { FederatedClass } from '@/addon/org.infobim/ddock/domain/model/federated-element';

/**
 * The classes a new element of the federation can be made of, in the IFC schema of the project (`infobim project --federate-new --list`):
 * every concrete kind of element of the schema, with the names its dictionary gives it, not only the classes the federation has elements of.
 */
export async function readFederatedClasses(source: string): Promise<FederatedClass[]> {
  const result = await requestCommand('infobim project --federate-new --list', source);
  const answer = result.stdout;
  const content = typeof answer === 'object' && answer !== null && !Array.isArray(answer) ? answer.content : undefined;
  const classes = typeof content === 'object' && content !== null && !Array.isArray(content) ? content.classes : undefined;
  if (!Array.isArray(classes) || classes.length === 0) throw new Error('The listing of the classes of the project answered without its classes.');
  return classes.map((entry) => {
    const named = typeof entry === 'object' && entry !== null && !Array.isArray(entry) ? entry : undefined;
    const ifcClass = named?.ifc_class;
    if (typeof ifcClass !== 'string' || !ifcClass) throw new Error('A class of the project was listed without its name.');
    const labels = named?.labels;
    if (typeof labels !== 'object' || labels === null || Array.isArray(labels)) throw new Error(`The class ${ifcClass} was listed without its labels.`);
    return { ifc_class: ifcClass, labels: labels as Record<string, string> };
  });
}
