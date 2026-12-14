import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { pathsToTree } from '@/ontobdc/shared/adapter/container-format';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ExplorerNode } from '@/ontobdc/shared/domain/model/explorer-node';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import '@/addon/org.infobim/ddock/domain/model/event';

const FILES_FOUND = 'presentation.container.files.found';
const SOURCE = 'org_infobim_on_container_files_found_ids';
const IDS_FILE = /\.ids$/i;

/** The paths of the IDS files in a tree of files, in order. */
function idsPaths(nodes: ExplorerNode[], parent = ''): string[] {
  return nodes.flatMap((node) => {
    const path = parent ? `${parent}/${node.name}` : node.name;
    if (node.children !== undefined) return idsPaths(node.children, path);
    return IDS_FILE.test(node.name) ? [path] : [];
  });
}

export class OnContainerFilesFoundIds {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Tells the IDS files of the container, from its files, for the Coordination to show.',
    arguments: [
      {
        listen: [FILES_FOUND],
        valued: false,
        description: 'The files of the container were read; the IDS ones are the ones that count.',
        type: 'str',
      },
    ],
  };

  constructor(private readonly event: AppEvent) {}

  /** Publishes `presentation.data_environment.ids.found` with the tree of the IDS files, which is empty when there are none. */
  run(): void {
    const nodes = (this.event.payload as AppEventMap[typeof FILES_FOUND] | undefined)?.nodes;
    if (!Array.isArray(nodes)) throw new Error('The files of the container came with no tree.');
    eventBus.publish('presentation.data_environment.ids.found', SOURCE, { nodes: pathsToTree(idsPaths(nodes).sort()) });
  }
}
