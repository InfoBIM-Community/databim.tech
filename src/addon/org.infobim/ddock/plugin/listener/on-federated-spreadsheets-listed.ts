import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { readFederatedSpreadsheets } from '@/addon/org.infobim/ddock/adapter/federated-spreadsheets';
import '@/addon/org.infobim/ddock/domain/model/event';

const LOCAL_OPENED = 'presentation.container.local.opened';
const REMOTE_OPENED = 'presentation.container.remote.opened';
const CODE_SUCCESS = 'presentation.main.code.success';
const REFRESH_COMPLETED = 'presentation.container.refresh.completed';
const SOURCE = 'org_infobim_on_federated_spreadsheets_listed';
/** The commands that change which workbooks are federated, or how many entries their dictionaries have. */
const CHANGING_COMMAND = /^infobim project --(federate-spreadsheet|unfederate-spreadsheet|spreadsheet-entry|refresh-spreadsheet)\s/;

export class OnFederatedSpreadsheetsListed {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Tells the federated Excel workbooks of the project, for the Data Environment to show: when a container is opened or refreshed, and when a workbook was federated or taken out of the federation, or an entry was added to its dictionary.',
    arguments: [
      {
        listen: [LOCAL_OPENED, REMOTE_OPENED, REFRESH_COMPLETED, CODE_SUCCESS],
        valued: false,
        description: 'A container was opened or refreshed, or a command ran and worked (the federation of a workbook, and the addition of an entry, are the ones that count).',
        type: 'str',
      },
    ],
  };

  constructor(private readonly event: AppEvent) {}

  /** Runs `infobim project --federated-spreadsheets` and publishes `presentation.data_environment.spreadsheets.found` with the workbooks it lists. */
  run(): void {
    if (this.event.type === CODE_SUCCESS) {
      const result = (this.event.payload as AppEventMap[typeof CODE_SUCCESS] | undefined)?.result;
      if (!result || !CHANGING_COMMAND.test(result.stdin)) return;
    }
    void this.list();
  }

  private async list(): Promise<void> {
    try {
      eventBus.publish('presentation.data_environment.spreadsheets.found', SOURCE, { spreadsheets: await readFederatedSpreadsheets(SOURCE) });
    } catch (error) {
      notify(translate('spreadsheets.listFailed', { message: failureMessage(error) }), 'error');
    }
  }
}
