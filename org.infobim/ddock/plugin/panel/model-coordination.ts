import { renderFileTree } from '@/addon/org.infobim/ddock/adapter/file-tree';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { createMoreMenu, type MenuAction } from '@/ontobdc/shared/adapter/more-menu';
import type { Mountable } from '@/ontobdc/shared/adapter/view';
import type { ExplorerNode } from '@/ontobdc/shared/domain/model/explorer-node';
import { applyTranslations, onLocaleChange, translate, type MessageKey } from '@/ontobdc/shared/plugin/i18n';
import { refreshAction } from '@/ontobdc/shared/adapter/refresh-action';
import '@/addon/org.infobim/ddock/domain/model/event';

const SOURCE = 'org_infobim_model_coordination';

/** A list of files of the container in which the person picks as many as they want, in the order they picked them. */
type Picker = {
  element: HTMLElement;
  /** Draws the files again; what was picked and is still there stays picked. */
  render: (nodes: ExplorerNode[]) => void;
  /** The paths picked, in the order they were picked. */
  picked: () => string[];
};

/** A section of a group that opens and closes, with how many files are picked in it at the right of its title. */
function section(title: MessageKey, picker: Picker): { element: HTMLElement; count: () => void } {
  const element = document.createElement('div');
  element.className = 'coordination-sub';
  element.dataset.open = 'true';

  const header = document.createElement('button');
  header.type = 'button';
  header.className = 'coordination-sub-header';
  header.setAttribute('aria-expanded', 'true');
  const label = document.createElement('span');
  label.dataset.i18n = title;
  const badge = document.createElement('span');
  badge.className = 'coordination-sub-count';
  header.append(label, badge);

  const body = document.createElement('div');
  body.className = 'coordination-sub-body';
  body.append(picker.element);

  header.addEventListener('click', () => {
    const open = element.dataset.open !== 'true';
    element.dataset.open = String(open);
    header.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
  });
  element.append(header, body);
  const count = (): void => {
    const picked = picker.picked().length;
    badge.textContent = picked > 0 ? String(picked) : '';
  };
  return { element, count };
}

/**
 * The Coordination panel, for the work that takes several models at once. It has two groups, one open at a time. Merge
 * has the models of the container, as the Data Environment draws them, and the person picks as many as they want; the ⋯ of
 * the group says how many and publishes `presentation.coordination.merge.requested` with their paths. Verify has the
 * models and the IDS files of the container, each in a section that opens and closes; the ⋯ publishes
 * `presentation.coordination.verify.requested` with the paths of the models and of the IDS picked. The panel starts
 * disabled and is enabled when a container opens. It only shows and reports; what the events mean is up to the listeners.
 */
export default function makeModelCoordination(): Mountable {
  const root = document.createElement('div');
  root.className = 'panel-content tree-panel coordination-panel';

  const setInactive = (inactive: boolean): void => {
    root.classList.toggle('inactive', inactive);
    root.setAttribute('aria-disabled', inactive ? 'true' : 'false');
    root.inert = inactive;
  };
  setInactive(true);
  const activate = (): void => setInactive(false);

  const moreMenu = createMoreMenu();
  const refreshers: Array<() => void> = [];

  /** The picker of the files of one kind: a click picks a file or lets it go, and a directory opens and closes. */
  const makePicker = (empty: MessageKey, onChange: () => void): Picker => {
    const picked = new Set<string>();
    const element = document.createElement('div');
    element.className = 'coordination-picker';
    element.setAttribute('aria-multiselectable', 'true');

    const render = (nodes: ExplorerNode[]): void => {
      if (nodes.length === 0) {
        const none = document.createElement('p');
        none.className = 'tree-empty';
        none.dataset.i18n = empty;
        none.textContent = translate(empty);
        element.replaceChildren(none);
        picked.clear();
        onChange();
        return;
      }
      // The tree is one level in, as what is under a title is: its section is the title.
      const tree = renderFileTree(nodes, {
        onClick: (item, path, isDirectory) => {
          if (isDirectory) return;
          if (picked.has(path)) picked.delete(path);
          else picked.add(path);
          item.classList.toggle('selected', picked.has(path));
          item.setAttribute('aria-selected', String(picked.has(path)));
          onChange();
        },
      }, '', 1);
      element.replaceChildren(tree);
      // What was picked and is still in the container stays picked.
      const present = new Set<string>();
      tree.querySelectorAll<HTMLLIElement>('.tree-node.file').forEach((item) => {
        const path = item.dataset.path ?? '';
        present.add(path);
        const on = picked.has(path);
        item.classList.toggle('selected', on);
        item.setAttribute('aria-selected', String(on));
      });
      for (const path of [...picked]) if (!present.has(path)) picked.delete(path);
      onChange();
    };
    return { element, render, picked: () => [...picked] };
  };

  const changed = (): void => refreshers.forEach((refresh) => refresh());

  const mergeModels = makePicker('data_environment.models.empty', changed);
  const verifyModels = makePicker('data_environment.models.empty', changed);
  const verifyIds = makePicker('coordination.ids.empty', changed);
  const mergeModelsSection = section('coordination.sub.models', mergeModels);
  const verifyModelsSection = section('coordination.sub.models', verifyModels);
  const verifyIdsSection = section('coordination.sub.ids', verifyIds);
  refreshers.push(mergeModelsSection.count, verifyModelsSection.count, verifyIdsSection.count);

  const mergeActions = (): MenuAction[] => {
    const models = mergeModels.picked();
    return [{
      id: 'merge',
      label: translate('coordination.merge.action', { count: models.length }),
      ...(models.length < 2 ? { disabledReason: translate('coordination.merge.need') } : {}),
      run: () => eventBus.publish('presentation.coordination.merge.requested', SOURCE, { models }),
    }, refreshAction(SOURCE)];
  };
  const verifyActions = (): MenuAction[] => {
    const models = verifyModels.picked();
    const ids = verifyIds.picked();
    return [{
      id: 'verify',
      label: translate('coordination.verify.action', { models: models.length, ids: ids.length }),
      ...(models.length === 0 || ids.length === 0 ? { disabledReason: translate('coordination.verify.need') } : {}),
      run: () => eventBus.publish('presentation.coordination.verify.requested', SOURCE, { models, ids }),
    }, refreshAction(SOURCE)];
  };

  const sections: HTMLDetailsElement[] = [];
  const group = (title: MessageKey, parts: HTMLElement[], actions: () => MenuAction[], open: boolean): void => {
    const details = document.createElement('details');
    details.open = open;
    const summary = document.createElement('summary');
    const label = document.createElement('span');
    label.className = 'tree-group-label';
    label.dataset.i18n = title;
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'tree-group-more';
    more.setAttribute('aria-label', translate('coordination.actions', { group: translate(title) }));
    more.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (moreMenu.isOpen()) { moreMenu.close(); return; }
      moreMenu.show(more, actions());
    });
    summary.append(label, more);
    summary.addEventListener('click', (event) => {
      event.preventDefault();
      if (details.open) return;
      moreMenu.close();
      for (const other of sections) other.open = false;
      details.open = true;
    });
    const body = document.createElement('div');
    body.className = 'tree-group-body';
    body.append(...parts);
    details.append(summary, body);
    sections.push(details);
    root.append(details);
  };
  group('coordination.group.merge', [mergeModelsSection.element], mergeActions, true);
  group('coordination.group.verify', [verifyModelsSection.element, verifyIdsSection.element], verifyActions, false);

  mergeModels.render([]);
  verifyModels.render([]);
  verifyIds.render([]);
  applyTranslations(root);

  const nodesOf = (payload: { nodes?: ExplorerNode[] } | undefined): ExplorerNode[] =>
    Array.isArray(payload?.nodes) ? payload.nodes : [];

  const unsubscribers = [
    eventBus.subscribe('presentation.container.local.opened', activate),
    eventBus.subscribe('presentation.container.remote.opened', activate),
    eventBus.subscribe('presentation.container.state.reported', ({ payload }) => {
      if (payload?.container) activate();
    }),
    eventBus.subscribe('presentation.data_environment.models.found', ({ payload }) => {
      mergeModels.render(nodesOf(payload));
      verifyModels.render(nodesOf(payload));
    }),
    eventBus.subscribe('presentation.data_environment.ids.found', ({ payload }) => verifyIds.render(nodesOf(payload))),
    onLocaleChange(() => {
      applyTranslations(root);
      root.querySelectorAll<HTMLButtonElement>('.tree-group-more').forEach((button, index) => {
        const title: MessageKey = index === 0 ? 'coordination.group.merge' : 'coordination.group.verify';
        button.setAttribute('aria-label', translate('coordination.actions', { group: translate(title) }));
      });
    }),
  ];

  // A container may already be open by the time the panel mounts; ask for its state so the panel does not stay locked.
  eventBus.publish('presentation.container.state.requested', SOURCE);

  return {
    element: root,
    dispose: () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      moreMenu.close();
      root.remove();
    },
  };
}
