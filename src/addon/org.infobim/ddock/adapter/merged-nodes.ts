import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';

/** The part of the federation a joined IFC file of the cache was made for, by the file: what was asked, so that the file can be made again once what it joins is changed. */
export type MergedNode = AppEventMap['presentation.federation.node.view.requested'];

const nodes = new Map<string, MergedNode>();

export const MergedNodes = {
  remember: (file: string, node: MergedNode): void => {
    nodes.set(file, node);
  },
  /** The part of the federation the file was made for; null for a file that is not a joined one. */
  of: (file: string): MergedNode | null => nodes.get(file) ?? null,
};

/**
 * Reads the file of a 3D tab again. A file that joins what is under a place is made from the files of the elements, which may have changed: it is made again,
 * for the same place, and the tab of the old one is closed.
 */
export function readIfcAgain(item: string, source: string): void {
  const node = MergedNodes.of(item);
  if (node) {
    eventBus.publish('presentation.main.panel.close.requested', source, { container: 'surface', id: `ifc:${item}` });
    eventBus.publish('presentation.federation.node.view.requested', source, node);
    return;
  }
  eventBus.publish('presentation.explorer.file.reload.requested', source, { item });
}
