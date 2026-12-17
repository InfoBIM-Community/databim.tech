import { federatedTree, renderFederatedTree, type FederatedTreeHooks } from '@/addon/org.infobim/ddock/adapter/federated-tree';
import { translate, type MessageKey } from '@/ontobdc/shared/plugin/i18n';
import type { Discipline } from '@/addon/org.infobim/ddock/domain/model/discipline';
import type { FederatedElement } from '@/addon/org.infobim/ddock/domain/model/federated-element';

/** The label of each discipline. */
const LABELS: Record<Discipline, MessageKey> = {
  Architectural: 'drawing.discipline.architectural',
  Facade: 'drawing.discipline.facade',
  Structural: 'drawing.discipline.structural',
  MEP: 'drawing.discipline.mep',
  Mechanical: 'drawing.discipline.mechanical',
  Electrical: 'drawing.discipline.electrical',
  Plumbing: 'drawing.discipline.plumbing',
  Lighting: 'drawing.discipline.lighting',
  FireLifeSafety: 'drawing.discipline.fire',
  Masterplan: 'drawing.discipline.masterplan',
  Civil: 'drawing.discipline.civil',
};

/**
 * The federated elements of each discipline, and the ones no discipline was said for last. Nothing tells the discipline of an element
 * yet, so all of them are in the last; a discipline with no federated element is not listed.
 */
export function elementsByDiscipline(elements: FederatedElement[]): Map<Discipline | null, FederatedElement[]> {
  const grouped = new Map<Discipline | null, FederatedElement[]>();
  if (elements.length === 0) return grouped;
  grouped.set(null, elements);
  return grouped;
}

/**
 * The tree of the disciplines: each one is a row that opens on the tree of its federated elements, the same tree the Federated group
 * draws (the places, the group of what is in no space, the classes and the elements), with the same rows, double clicks and ⋯ menus; the
 * number of its elements is in parentheses. The path of the row of a discipline, in the `expanded` of the hooks, is `discipline:` and
 * the discipline (`none` for the elements no discipline was said for).
 */
export function renderDisciplineTree(grouped: Map<Discipline | null, FederatedElement[]>, hooks: FederatedTreeHooks): HTMLUListElement {
  const root = document.createElement('ul');
  root.className = 'tree';
  root.setAttribute('role', 'tree');
  for (const [discipline, elements] of grouped) {
    const path = `discipline:${discipline === null ? 'none' : discipline}`;
    const open = hooks.expanded.has(path);
    const item = document.createElement('li');
    item.className = 'tree-node dir';
    item.dataset.path = path;
    item.setAttribute('role', 'treeitem');
    item.setAttribute('aria-expanded', String(open));

    const row = document.createElement('div');
    row.className = 'tree-row';
    row.style.setProperty('--depth', '0');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tree-item dir';
    const name = discipline === null ? translate('data_environment.discipline.none') : translate(LABELS[discipline]);
    button.textContent = `${name} (${elements.length})`;
    row.append(button);

    const inside = renderFederatedTree(federatedTree(elements), hooks, 1, path);
    inside.hidden = !open;
    button.addEventListener('click', () => {
      inside.hidden = !inside.hidden;
      item.setAttribute('aria-expanded', String(!inside.hidden));
      hooks.onClick(item);
    });
    item.append(row, inside);
    root.append(item);
  }
  return root;
}
