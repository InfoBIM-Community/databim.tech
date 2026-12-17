import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { mergeFederated } from '@/addon/org.infobim/ddock/adapter/merged-file';

const NODE_DOWNLOAD_REQUESTED = 'presentation.federation.node.download.requested';
const SOURCE = 'org_infobim_on_federation_node_download_requested';

export class OnFederationNodeDownloadRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Joins the federated elements of a part of the federation in one IFC file, with `infobim project --merge-federated`, and asks for a copy of that file, named after the part.',
    arguments: [
      {
        listen: [NODE_DOWNLOAD_REQUESTED],
        valued: true,
        parameter: 'name',
        description: 'Name of the part of the federation to download, which is what the copy is called; the place (`guid`), the class (`ifcClass`) and whether only the elements the place is the last of are wanted (`direct`) come with it.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof NODE_DOWNLOAD_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof NODE_DOWNLOAD_REQUESTED] | undefined;
  }

  /** Joins what the part of the federation holds, with the application darkened until the command is over, and asks for the copy of the file it answers with; when it cannot be joined, a notice says why. */
  run(): void {
    if (!this.request) throw new Error('The request to download carries nothing.');
    if (!this.request.name.trim()) throw new Error('The request to download carries no name for it.');
    void this.download(this.request);
  }

  private async download(request: AppEventMap[typeof NODE_DOWNLOAD_REQUESTED]): Promise<void> {
    const name = request.name.trim();
    const done = showBusy(translate('federated.node.joining', { name }));
    try {
      const file = await mergeFederated(request, SOURCE);
      eventBus.publish('presentation.explorer.file.download.requested', SOURCE, { item: file, name });
    } catch (error) {
      notify(translate('federated.node.failed', { message: failureMessage(error) }), 'error');
    } finally {
      done();
    }
  }
}
