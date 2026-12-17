import { onOpenGesture } from '@/ontobdc/shared/adapter/viewport';
import type { ExplorerNode } from '@/ontobdc/shared/domain/model/explorer-node';
import { translate } from '@/ontobdc/shared/plugin/i18n';

/** What the panels that draw a tree of files do with what the person does on it. */
export type FileTreeHooks = {
  /** A row was clicked; a directory is also opened or closed by it. */
  onClick: (item: HTMLLIElement, path: string, isDirectory: boolean) => void;
  /** A file was opened: a double click with a mouse, a tap on a phone, or Enter. A tree that has none leaves Enter to the click. */
  onOpen?: (item: HTMLLIElement, path: string) => void;
  /** The ⋯ button of a file was clicked: the person wants the menu of the actions of the file, under the button. A tree that has none draws no ⋯ button. */
  onMore?: (anchor: HTMLElement, path: string) => void;
};

/**
 * The tree of the files of the container, as the Data Environment draws it: directories that open and close, and
 * files, each row `li.tree-node` with the path in the container as its `data-path`. A file has a ⋯ button, shown on the
 * selected row, when the panel has a menu for it. What a click, an open or the ⋯ means is up to the panel.
 */
export function renderFileTree(nodes: ExplorerNode[], hooks: FileTreeHooks, parentPath = '', depth = 0): HTMLUListElement {
  const list = document.createElement('ul');
  list.className = depth === 0 ? 'tree' : 'tree tree-children';
  list.setAttribute('role', depth === 0 ? 'tree' : 'group');

  for (const node of nodes) {
    const path = parentPath ? `${parentPath}/${node.name}` : node.name;
    const isDirectory = node.children !== undefined;

    const item = document.createElement('li');
    item.className = isDirectory ? 'tree-node dir' : 'tree-node file';
    item.dataset.path = path;
    item.setAttribute('role', 'treeitem');
    if (isDirectory) item.setAttribute('aria-expanded', 'false');

    const row = document.createElement('div');
    row.className = 'tree-row';
    row.style.setProperty('--depth', String(depth));

    const button = document.createElement('button');
    button.type = 'button';
    button.className = isDirectory ? 'tree-item dir' : 'tree-item';
    button.textContent = node.name;
    row.append(button);
    const showMore = hooks.onMore;
    if (!isDirectory && showMore) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'tree-more';
      more.setAttribute('aria-label', translate('explorer.moreActions', { item: node.name }));
      more.textContent = '⋯';
      more.addEventListener('click', (event) => {
        event.stopPropagation();
        showMore(more, path);
      });
      row.append(more);
    }
    item.append(row);

    const children = isDirectory ? renderFileTree(node.children ?? [], hooks, path, depth + 1) : null;
    if (children) {
      children.hidden = true;
      item.append(children);
    }

    button.addEventListener('click', () => {
      if (children) {
        children.hidden = !children.hidden;
        item.setAttribute('aria-expanded', String(!children.hidden));
      }
      hooks.onClick(item, path, isDirectory);
    });
    const open = hooks.onOpen;
    if (!isDirectory && open) {
      onOpenGesture(button, () => open(item, path));
      button.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        open(item, path);
      });
    }
    list.append(item);
  }
  return list;
}
