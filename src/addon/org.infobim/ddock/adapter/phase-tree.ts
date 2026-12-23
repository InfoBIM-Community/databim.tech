import { federatedTree, type FederatedNode } from '@/addon/org.infobim/ddock/adapter/federated-tree';
import { translate, type MessageKey } from '@/ontobdc/shared/plugin/i18n';
import type { FederatedElement } from '@/addon/org.infobim/ddock/domain/model/federated-element';

/** The label of the phases the IFC names (the values of `PEnum_ElementStatus`); any other value is shown as it is. */
const LABELS: Record<string, MessageKey> = {
  NEW: 'phasing.new',
  EXISTING: 'phasing.existing',
  DEMOLISH: 'phasing.demolish',
  TEMPORARY: 'phasing.temporary',
  OTHER: 'phasing.other',
  NOTKNOWN: 'phasing.notknown',
  UNSET: 'phasing.unset',
};

/** What the person reads for a phase: its name in the language of the application when the IFC names it, the value as it is when not, and a word for no phase. */
export const phaseLabel = (name: string | null): string => (name === null ? translate('phasing.none') : LABELS[name.toUpperCase()] ? translate(LABELS[name.toUpperCase()]) : name);

/** The elements of each phase (the layouts of drawings are not elements), by the phase the index says, and the ones with no phase under `null`. A phase with no federated element is not listed. */
export function elementsByPhase(elements: FederatedElement[]): Map<string | null, FederatedElement[]> {
  const grouped = new Map<string | null, FederatedElement[]>();
  for (const element of elements) {
    if (element.layout !== null) continue;
    grouped.set(element.phase, [...(grouped.get(element.phase) ?? []), element]);
  }
  return grouped;
}

/**
 * The tree of the phases: one row for each phase, with the number of its elements in parentheses, and under it the tree of its federated elements, the same the Federated
 * group draws (the places, the classes and the elements), every row with the view it stands for limited to the phase. The row of the phase is the elements of the phase,
 * whatever the place. The key of a row is `phase:` and the phase (`none` for the elements with no phase); the phases are in the order of their names, the elements with no
 * phase last.
 */
export function phaseTree(elements: FederatedElement[]): FederatedNode[] {
  const nodes: FederatedNode[] = [];
  for (const [name, members] of elementsByPhase(elements)) {
    const label = phaseLabel(name);
    nodes.push({
      key: name === null ? 'none:phase' : `phase:${name}`,
      label: `${label} (${members.length})`,
      children: federatedTree(members, undefined, { phase: { name }, label }),
      view: { guid: null, name: label, ifcClass: null, direct: false, phase: { name } },
    });
  }
  return nodes.sort((a, b) => (a.key.startsWith('none:') ? 1 : 0) - (b.key.startsWith('none:') ? 1 : 0) || a.label.localeCompare(b.label, undefined, { sensitivity: 'base', numeric: true }));
}
