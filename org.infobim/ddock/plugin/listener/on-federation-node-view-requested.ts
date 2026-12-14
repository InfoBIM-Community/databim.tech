import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { isMobile } from '@/ontobdc/shared/adapter/viewport';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { MergedNodes } from '@/addon/org.infobim/ddock/adapter/merged-nodes';

const NODE_VIEW_REQUESTED = 'presentation.federation.node.view.requested';
const SOURCE = 'org_infobim_on_federation_node_view_requested';

/** The command that joins what the view stands for: the place with `--guid`, the class with `--ifc-class`, and `--direct` for the elements the place is the last of (with no place, the ones in no place). */
const mergeCommand = ({ guid, ifcClass, direct }: AppEventMap[typeof NODE_VIEW_REQUESTED]): string =>
  [
    'infobim project --merge-federated',
    guid === null ? null : `--guid ${quoted(guid)}`,
    ifcClass === null ? null : `--ifc-class ${quoted(ifcClass)}`,
    direct ? '--direct' : null,
  ]
    .filter((part) => part !== null)
    .join(' ');

export class OnFederationNodeViewRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Joins the federated elements of a part of the federation (the ones under a place, the ones of a storey in no space, the ones in no place, and, of any of them, only the ones of a class) in one IFC file, with `infobim project --merge-federated`, and opens it in a 3D tab.',
    arguments: [
      {
        listen: [NODE_VIEW_REQUESTED],
        valued: true,
        parameter: 'name',
        description: 'Name of the part of the federation that was opened, which is what its tab is called; the place (`guid`), the class (`ifcClass`) and whether only the elements the place is the last of are wanted (`direct`) come with it.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof NODE_VIEW_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof NODE_VIEW_REQUESTED] | undefined;
  }

  /**
   * Runs `infobim project --merge-federated` for the part of the federation the request stands for (`--guid`, `--ifc-class`, `--direct`), which writes the file that
   * joins what is federated in it, and opens the file it answers with, which is in the cache of the project and is not made again while the files it is made of are the same,
   * in the tab `ifc:<file>`, which the IFC panel draws; when it cannot be joined, a notice says why. On a phone the application is darkened, with a spinner, from the click
   * until the command is over.
   */
  run(): void {
    if (!this.request) throw new Error('The request of the view carries nothing.');
    if (!this.request.name.trim()) throw new Error('The request of the view carries no name for it.');
    if (this.request.guid === null && !this.request.direct) throw new Error('The request of the view is of no place and is not of the elements in no place.');
    void this.view(this.request);
  }

  private async view(request: AppEventMap[typeof NODE_VIEW_REQUESTED]): Promise<void> {
    const name = request.name.trim();
    const done = isMobile() ? showBusy(translate('federated.node.joining', { name })) : () => undefined;
    try {
      const result = await requestCommand(mergeCommand(request), SOURCE);
      const answer = result.stdout;
      const content = typeof answer === 'object' && answer !== null && !Array.isArray(answer) ? answer.content : undefined;
      const file = typeof content === 'object' && content !== null && !Array.isArray(content) ? content.file : undefined;
      if (typeof file !== 'string' || !file) throw new Error('The joining answered without the file it made.');
      MergedNodes.remember(file, request);
      eventBus.publish('presentation.main.panel.open.requested', SOURCE, {
        container: 'surface',
        id: `ifc:${file}`,
        component: 'ifc',
        title: name,
      });
    } catch (error) {
      notify(translate('federated.node.failed', { message: failureMessage(error) }), 'error');
    } finally {
      done();
    }
  }
}
