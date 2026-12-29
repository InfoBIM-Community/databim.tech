import { getLocale, translate } from '@/ontobdc/shared/plugin/i18n';
import type { FederatedElement, FederatedPhase, FederatedPlace, FederatedView } from '@/addon/org.infobim/ddock/domain/model/federated-element';

/**
 * A node of the tree of the federation: a place, a group (of the class of the elements, of the ones of a storey in no space, or of the ones with no place), or an
 * element. The rows that group elements have the `view` they stand for, which is what opening the row shows in one 3D view.
 */
export type FederatedNode = { key: string; label: string; children?: FederatedNode[]; element?: FederatedElement; view?: FederatedView;
  /** The site, the building or the storey the row is, when it was created in the federation. */
  self?: FederatedElement };

const LEVELS = ['site', 'building', 'storey', 'space'] as const;
type Level = (typeof LEVELS)[number];

/** The name of the class in the language of the application, as the entity tab names a field: its language, the language without the region, English, and then the code of the class. */
export function classLabel(element: Pick<FederatedElement, 'ifc_class' | 'labels'>, locale: string): string {
  const tag = locale.toLowerCase();
  return element.labels[tag] ?? element.labels[tag.split('-')[0]] ?? element.labels.en ?? element.ifc_class;
}

const placeLabel = (place: FederatedPlace): string => place.name?.trim() || place.guid;

/** What is between the name of a group and the name of its place, in the name of the view of the group. */
const WHERE_SEPARATOR = ' · ';

/** Sorts by what the person reads, the groups that say "no …" last. */
const byLabel = (a: FederatedNode, b: FederatedNode): number => {
  const rank = (node: FederatedNode): number => (node.key.startsWith('none:') ? 1 : 0);
  return rank(a) - rank(b) || a.label.localeCompare(b.label, undefined, { sensitivity: 'base', numeric: true });
};

/** The classes that are places, with the level each one is. */
const PLACE_CLASSES: Record<string, 'site' | 'building' | 'storey' | undefined> = { IfcSite: 'site', IfcBuilding: 'building', IfcBuildingStorey: 'storey' };

/**
 * The elements of the federation as the classic tree: the sites, in each the buildings, in each the storeys, in each the
 * spaces and, with them, a group for what is in the storey and in no space; and under the last place of an element, the
 * elements by the name of their class. A level an element has no place at is not in its path, except that a storey has the
 * group of what is in no space; an element with no place at all is in a group of its own.
 *
 * Every row but the elements has the view it stands for. A place is the elements under it, whatever the depth; the group of a
 * storey's elements in no space, the group of the elements in no place and a class are the elements that the place above them is
 * the last place of (the group of the elements in no place has no place above it), of that class when the row is one. The name of
 * the view of a group says where it is, from the group up to its place, so that the views of the same class of two storeys are
 * told apart.
 *
 * With a `phase` (the elements are all of that phase, and `label` is what the person reads for it), every view is limited to the phase, and its name ends with the label,
 * so that the views of the same class of two phases are told apart.
 */
export function federatedTree(elements: FederatedElement[], locale: string = getLocale(), phase: { phase: FederatedPhase; label: string } | null = null): FederatedNode[] {
  const limit: FederatedPhase | null = phase === null ? null : phase.phase;
  const root: FederatedNode = { key: 'root', label: '', children: [] };
  const child = (parent: FederatedNode, key: string, label: string, view: FederatedView): FederatedNode => {
    const found = parent.children?.find((node) => node.key === key);
    if (found) return found;
    const node: FederatedNode = { key, label, children: [], view };
    parent.children?.push(node);
    return node;
  };

  for (const element of elements) {
    let node = root;
    // Where the element is, for the views of the groups under it: the GlobalId of its last place (none when it has no place), and what says where a row is, from the row up to the place.
    let last: string | null = null;
    let where: string[] = [];
    const placed = LEVELS.filter((level) => element[level] !== null);
    const own = element.layout === null ? PLACE_CLASSES[element.ifc_class] : undefined;
    if (placed.length === 0 && own === undefined) {
      const label = translate('federated.no_location');
      node = child(node, 'none:place', label, { guid: null, name: label, ifcClass: null, direct: true, phase: limit });
      where = [label];
    }
    for (const level of placed) {
      const place = element[level] as FederatedPlace;
      const label = placeLabel(place);
      node = child(node, `${level}:${place.guid}`, label, { guid: place.guid, name: label, ifcClass: null, direct: false, phase: limit });
      last = place.guid;
      where = [label];
    }
    if (own !== undefined) {
      // A site, a building or a storey created in the federation is the row of its place, under the places it is in, and what is in it goes under the same row.
      const label = placeLabel({ guid: element.guid, name: element.name });
      const view = { guid: element.guid, name: label, ifcClass: null, direct: false, phase: limit };
      const row = child(node, `${own}:${element.guid}`, label, view);
      // The row may be there already, made by what is in the place: it says what the place is called now.
      row.label = label;
      row.view = view;
      row.self = element;
      continue;
    }
    if (element.storey !== null && element.space === null) {
      const label = translate('federated.no_space');
      where = [label, ...where];
      node = child(node, 'none:space', label, { guid: last, name: where.join(WHERE_SEPARATOR), ifcClass: null, direct: true, phase: limit });
    }
    const label = classLabel(element, locale);
    node = child(node, `class:${element.ifc_class}`, label, { guid: last, name: [label, ...where].join(WHERE_SEPARATOR), ifcClass: element.ifc_class, direct: true, phase: limit });
    node.children?.push({ key: `element:${element.guid}`, label: element.name?.trim() || translate('federated.unnamed'), element });
  }

  const sort = (nodes: FederatedNode[]): FederatedNode[] => {
    nodes.sort(byLabel);
    nodes.forEach((node) => node.children && sort(node.children));
    return nodes;
  };
  const named = (nodes: FederatedNode[]): void =>
    nodes.forEach((node) => {
      if (node.view && phase !== null) node.view.name = `${node.view.name}${WHERE_SEPARATOR}${phase.label}`;
      named(node.children ?? []);
    });
  named(root.children ?? []);
  return sort(root.children ?? []);
}

/** The elements under a node: the element itself when the node is one, else those of the nodes under it, whatever the depth, and the place itself when it was created in the federation. */
export function elementsUnder(node: FederatedNode): FederatedElement[] {
  if (node.element) return [node.element];
  return [...(node.self ? [node.self] : []), ...(node.children ?? []).flatMap(elementsUnder)];
}

/** The views of every row of the tree that has one, the ones under a row after it. */
export function viewsOf(nodes: FederatedNode[]): FederatedView[] {
  return nodes.flatMap((node) => [...(node.view ? [node.view] : []), ...viewsOf(node.children ?? [])]);
}

/** Whether two views are of the same part of the federation: the name says what the view is called, which is not what it shows. */
export function sameView(a: FederatedView, b: FederatedView): boolean {
  return a.guid === b.guid && a.ifcClass === b.ifcClass && a.direct === b.direct && (a.phase === null ? b.phase === null : b.phase !== null && a.phase.name === b.phase.name);
}

/** What the tree does with what the person does on it. */
export type FederatedTreeHooks = {
  /** A row was clicked. */
  onClick: (row: HTMLLIElement) => void;
  /** An element was double-clicked: the person wants to open it. */
  onElement: (element: FederatedElement) => void;
  /** A row that groups elements (a place, a class, the ones of a storey in no space, the ones in no place) was double-clicked: the person wants to see them in one 3D view. */
  onView: (view: FederatedView) => void;
  /** The ⋯ button of a row, which every row has, was clicked: the person wants the menu of the actions of the row, under the button. */
  onMore: (anchor: HTMLElement, node: FederatedNode) => void;
  /** The paths (the `data-path` of the rows) of the groups that are open when the tree is drawn: it is drawn again when the federation changes, and what the person had open stays open. */
  expanded: ReadonlySet<string>;
};

/** Draws the tree as the other trees of the Data Environment are drawn: rows that open and close, with a ⋯ button that opens the menu of the row, and the elements as the leaves. */
export function renderFederatedTree(nodes: FederatedNode[], hooks: FederatedTreeHooks, depth = 0, parent = ''): HTMLUListElement {
  const list = document.createElement('ul');
  list.className = depth === 0 ? 'tree' : 'tree tree-children';
  list.setAttribute('role', depth === 0 ? 'tree' : 'group');

  for (const node of nodes) {
    const isGroup = node.children !== undefined;
    const item = document.createElement('li');
    item.className = isGroup ? 'tree-node dir' : 'tree-node file';
    // The key says the node among its siblings, and the path says it in the tree: a class of elements is under every storey that has some.
    const path = `${parent}/${node.key}`;
    const open = isGroup && hooks.expanded.has(path);
    item.dataset.key = node.key;
    item.dataset.path = path;
    item.setAttribute('role', 'treeitem');
    if (isGroup) item.setAttribute('aria-expanded', String(open));

    const row = document.createElement('div');
    row.className = 'tree-row';
    row.style.setProperty('--depth', String(depth));
    const button = document.createElement('button');
    button.type = 'button';
    button.className = isGroup ? 'tree-item dir' : 'tree-item';
    button.textContent = node.label;
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'tree-more';
    more.setAttribute('aria-label', translate('explorer.moreActions', { item: node.label }));
    more.textContent = '⋯';
    more.addEventListener('click', (event) => {
      event.stopPropagation();
      hooks.onMore(more, node);
    });
    row.append(button, more);
    item.append(row);

    const children = isGroup ? renderFederatedTree(node.children ?? [], hooks, depth + 1, path) : null;
    if (children) {
      children.hidden = !open;
      item.append(children);
    }
    button.addEventListener('click', () => {
      if (children) {
        children.hidden = !children.hidden;
        item.setAttribute('aria-expanded', String(!children.hidden));
      }
      hooks.onClick(item);
    });
    // What a row opens, an element or a group of them, opens with two clicks; one only selects it (and unfolds a group).
    const { element, view } = node;
    if (element) button.addEventListener('dblclick', () => hooks.onElement(element));
    if (view) button.addEventListener('dblclick', () => hooks.onView(view));
    list.append(item);
  }
  return list;
}
