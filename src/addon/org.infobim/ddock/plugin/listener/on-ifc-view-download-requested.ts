import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import '@/addon/org.infobim/ddock/domain/model/event';
import { IfcViewRepository } from '@/addon/org.infobim/ddock/adapter/ifc-view-repository';
import { mergeElements } from '@/addon/org.infobim/ddock/adapter/merged-file';

const VIEW_DOWNLOAD_REQUESTED = 'presentation.ifc.view.download.requested';
type ViewDownloadRequested = AppEventMap[typeof VIEW_DOWNLOAD_REQUESTED];
const SOURCE = 'org_infobim_on_ifc_view_download_requested';

export class OnIfcViewDownloadRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Joins the federated elements a 3D view has, the ones of its file and the ones that were added to it, in one IFC file, with `infobim project --merge-federated --elements`, and asks for a copy of that file.',
    arguments: [
      {
        listen: [VIEW_DOWNLOAD_REQUESTED],
        valued: true,
        parameter: 'item',
        description: 'Path, in the container, of the IFC file the 3D view was opened with.',
        type: 'str',
      },
    ],
  };

  private readonly request: ViewDownloadRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as ViewDownloadRequested | undefined;
  }

  /** Joins what the view has, with the application darkened until the command is over, and asks for the copy of the file it answers with; when it cannot be joined, a notice says why. */
  run(): void {
    if (!this.request?.item) throw new Error('The request to download the view carries no file.');
    void this.download(this.request.item);
  }

  private async download(item: string): Promise<void> {
    const view = IfcViewRepository.getInstance().get(item);
    if (!view) throw new Error(`There is no open 3D view of ${item}.`);
    const container = ContainerRepository.getInstance().get();
    const done = showBusy(translate('ifc.download.joining'));
    try {
      const file = await mergeElements(view.globalIds(), SOURCE);
      const date = new Date().toISOString().slice(0, 10);
      eventBus.publish('presentation.explorer.file.download.requested', SOURCE, { item: file, name: `${container?.name || 'container'}_${date}`.replace(/[\\/:*?"<>|\s]+/g, '_') });
    } catch (error) {
      notify(translate('ifc.download.failed', { message: failureMessage(error) }), 'error');
    } finally {
      done();
    }
  }
}
