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
