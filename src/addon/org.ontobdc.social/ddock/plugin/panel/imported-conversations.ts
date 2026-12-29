import { WHATSAPP_CONVERSATION_ENTITY_TYPE } from '@/addon/org.ontobdc.social/ddock/adapter/social-format';
import { withEntitiesRead } from '@/ontobdc/shared/adapter/entity-groups';
import { createMoreMenu } from '@/ontobdc/shared/adapter/more-menu';
import { renderTreeView } from '@/ontobdc/shared/adapter/tree-view';
import { listSkeleton, watchCommand } from '@/ontobdc/shared/adapter/command-pending';
import { CONTAINER_ENTITY_COMMAND } from '@/ontobdc/shared/domain/model/container-command';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import type { Mountable } from '@/ontobdc/shared/adapter/view';
import type { EntityGroup, EntityItem, EntityTreeNode } from '@/ontobdc/shared/domain/model/entity';
import { applyTranslations, getLocale, onLocaleChange, translate, type MessageKey } from '@/ontobdc/shared/plugin/i18n';
import { refreshAction } from '@/ontobdc/shared/adapter/refresh-action';

const SOURCE = 'imported-conversations';

type Group = {
  id: string;
  label: MessageKey;
  /** The entity type the dataset that holds the conversations of the source declares. */
  entityType: string;
};

/** The sources conversations are imported from, each an accordion section, in the order they are shown. */
const groups: readonly Group[] = [
  { id: 'whatsapp', label: 'importedConversations.group.whatsapp', entityType: WHATSAPP_CONVERSATION_ENTITY_TYPE },
];

const titleOf = (item: EntityItem): string => item.name || item.id;

/**
 * The panel of the imported conversations. Each source they are imported from is an accordion section (only one is
 * open at a time), and lists the conversations of the dataset of the container that holds its entity type, as
 * `presentation.container.entities.found` gives the datasets. The sort orders by title; a double click on an item
 * publishes `presentation.database.item.opened`. A conversation is made by the import: the ⋯ of a group asks for the import
 * (`presentation.social.whatsapp.import.requested`). The panel starts disabled and is enabled when a container opens.
 */
export default function makeImportedConversations(): Mountable {
  const root = document.createElement('div');
  root.className = 'panel-content tree-panel imported-conversations-panel';

  let activated = false;
  const setInactive = (inactive: boolean): void => {
    root.classList.toggle('inactive', inactive);
    root.setAttribute('aria-disabled', inactive ? 'true' : 'false');
    root.inert = inactive;
  };
  const activate = (): void => {
    if (activated) return;
    activated = true;
    setInactive(false);
  };
  setInactive(true);

  /** Whether the container has answered: until then there is nothing to list, and the panel says so. */
  let loaded = false;
  let datasets: EntityGroup[] = [];
  let openGroup = groups[0].id;
  const sortOrder = new Map<string, 'asc' | 'desc'>();
  /** Whether the datasets of the container are being read. */
  let pending = false;
  const selected = { place: null as string | null };
  const menu = createMoreMenu();

  const datasetOf = (group: Group): EntityGroup | undefined => datasets.find((dataset) => dataset.entityTypes.includes(group.entityType));

  /** The items the group shows, sorted when asked. */
  const shownItems = (group: Group): EntityItem[] => {
    const items = datasetOf(group)?.items ?? [];
    const order = sortOrder.get(group.id);
    if (!order) return items;
    const sign = order === 'asc' ? 1 : -1;
    return [...items].sort((a, b) => sign * titleOf(a).localeCompare(titleOf(b), getLocale(), { numeric: true, sensitivity: 'base' }));
  };

  const nodes = (group: Group): EntityTreeNode[] => shownItems(group).map((item) => ({
    iri: null,
    id: item.id,
    name: titleOf(item),
    type: item.type,
    dataset: datasetOf(group)?.id ?? '',
    children: [],
  }));

  const render = (): void => {
    if (!loaded && pending) {
      root.replaceChildren(listSkeleton(6));
      return;
    }
    if (!loaded) {
      const empty = document.createElement('p');
      empty.className = 'tree-empty';
      empty.dataset.i18n = 'importedConversations.empty';
      empty.textContent = translate('importedConversations.empty');
      root.replaceChildren(empty);
      return;
    }
    const sections = groups.map((group) => {
      const shown = shownItems(group);

      const section = document.createElement('details');
      section.open = group.id === openGroup;
      section.dataset.group = group.id;
      section.dataset.loading = String(pending);

      const summary = document.createElement('summary');
      const label = document.createElement('span');
      label.className = 'tree-group-label';
      label.textContent = `${translate(group.label)} (${shown.length})`;
      summary.appendChild(label);

      // Sorts the group's items by title: A to Z, then Z to A, and so on.
      const order = sortOrder.get(group.id);
      const sort = document.createElement('button');
      sort.type = 'button';
      sort.className = 'group-sort';
      sort.dataset.order = order ?? 'none';
      sort.textContent = order === 'asc' ? 'A→Z' : order === 'desc' ? 'Z→A' : 'A↕Z';
      sort.title = translate(order === 'asc' ? 'group.sort.desc' : 'group.sort.asc');
      sort.setAttribute('aria-label', sort.title);
      sort.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        sortOrder.set(group.id, order === 'asc' ? 'desc' : 'asc');
        render();
      });
      summary.appendChild(sort);

      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'tree-group-more';
      more.dataset.group = group.id;
      more.setAttribute('aria-label', translate('importedConversations.group.actions', { group: translate(group.label) }));
      more.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (menu.isOpen()) { menu.close(); return; }
        menu.show(more, [
          {
            id: 'import',
            label: translate('importedConversations.import'),
            run: () => eventBus.publish('presentation.social.whatsapp.import.requested', SOURCE, {}),
          },
          refreshAction(SOURCE),
        ]);
      });
      summary.appendChild(more);
      section.appendChild(summary);

      summary.addEventListener('click', (event) => {
        event.preventDefault();
        if (section.open) return;
        for (const sibling of root.querySelectorAll<HTMLDetailsElement>(':scope > details')) sibling.open = false;
        section.open = true;
        openGroup = group.id;
      });

      const body = document.createElement('div');
      body.className = 'tree-group-body';
      if (shown.length > 0) {
        body.appendChild(renderTreeView(nodes(group), {
          expanded: new Set<string>(),
          selected: selected.place,
          order: sortOrder.get(group.id),
          locale: getLocale(),
          onSelect: (place) => { selected.place = place; },
          onToggle: () => undefined,
          onOpen: (node) => { if (node.dataset) eventBus.publish('presentation.database.item.opened', SOURCE, { group: node.dataset, id: node.id }); },
        }));
      }
      if (pending && body.childElementCount === 0) body.appendChild(listSkeleton(3));
      section.appendChild(body);
      return section;
    });
    root.replaceChildren(...sections);
    applyTranslations(root);
  };
  render();

  const unsubscribers = [
    watchCommand((command) => command === CONTAINER_ENTITY_COMMAND, (value) => { pending = value; render(); }),
    eventBus.subscribe('presentation.container.local.opened', activate),
    eventBus.subscribe('presentation.container.remote.opened', activate),
    eventBus.subscribe('presentation.container.state.reported', ({ payload }) => {
      if (payload?.container) activate();
    }),
    eventBus.subscribe('presentation.container.entities.found', ({ payload }) => {
      datasets = Array.isArray(payload?.groups) ? payload.groups : [];
      loaded = true;
      render();
    }),
    // One entity was read again: it takes the place of the one its dataset had.
    eventBus.subscribe('presentation.container.entity.found', ({ payload }) => {
      datasets = withEntitiesRead(datasets, Array.isArray(payload?.groups) ? payload.groups : []);
      render();
    }),
    onLocaleChange(render),
  ];

  // A container may already be open by the time the panel mounts; ask for the
  // current state so the panel does not stay locked forever.
  eventBus.publish('presentation.container.state.requested', SOURCE);

  return {
    element: root,
    dispose: () => {
      menu.close();
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      root.remove();
    },
  };
}
