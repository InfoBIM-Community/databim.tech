import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';

const ACTION_REQUESTED = 'presentation.explorer.file.action.requested';
const ACTION = 'federate_spreadsheet';
const SOURCE = 'org_infobim_on_file_federate_spreadsheet_requested';

export class OnFileFederateSpreadsheetRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Federates the Excel workbook whose Federate spreadsheet entry was chosen in the menu of the file, which gives it the sheet InfoBIM, and tells the tab of the workbook to be read again.',
    arguments: [
      {
        listen: [ACTION_REQUESTED],
        valued: true,
        parameter: 'item',
        description: 'Path, in the container, of the Excel workbook to federate.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof ACTION_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof ACTION_REQUESTED] | undefined;
  }

  /** Runs `infobim project --federate-spreadsheet --spreadsheet-path <workbook>`. Other actions of the menu are not this listener's. */
  run(): void {
    if (!this.request) throw new Error('The request of the action carries nothing.');
    if (this.request.action !== ACTION) return;
    void this.federate(this.request.item);
  }

  private async federate(path: string): Promise<void> {
    notify(translate('federate_spreadsheet.running', { name: path }), 'info');
    try {
      await requestCommand(`infobim project --federate-spreadsheet --spreadsheet-path ${quoted(path)}`, SOURCE);
      notify(translate('federate_spreadsheet.done', { name: path }), 'info');
      // The workbook has the sheet now: the tab of it, if open, is read again.
      eventBus.publish('presentation.explorer.file.reload.requested', SOURCE, { item: path });
    } catch (error) {
      notify(translate('federate_spreadsheet.failed', { message: failureMessage(error) }), 'error');
    }
  }
}
