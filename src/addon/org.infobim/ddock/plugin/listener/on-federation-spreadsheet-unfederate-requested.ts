import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { confirmDialog } from '@/ontobdc/shared/adapter/confirm-dialog';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { isMobile } from '@/ontobdc/shared/adapter/viewport';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import '@/addon/org.infobim/ddock/domain/model/event';

const UNFEDERATE_REQUESTED = 'presentation.federation.spreadsheet.unfederate.requested';
type UnfederateRequested = AppEventMap[typeof UNFEDERATE_REQUESTED];
const SOURCE = 'org_infobim_on_federation_spreadsheet_unfederate_requested';

export class OnFederationSpreadsheetUnfederateRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Takes an Excel workbook out of the federation once the person confirms: runs `infobim project --unfederate-spreadsheet --spreadsheet-path <file>`, which stops the project from listing the workbook and the entries of its dictionary. The workbook file, and the InfoBIM sheet inside it, are not changed. The Sheets group lists the workbooks again by itself (`OnFederatedSpreadsheetsListed`).',
    arguments: [
      {
        listen: [UNFEDERATE_REQUESTED],
        valued: true,
        parameter: 'file',
        description: 'Path, in the container, of the federated workbook to take out of the federation.',
        type: 'str',
      },
    ],
  };

  private readonly request: UnfederateRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as UnfederateRequested | undefined;
  }

  run(): void {
    if (!this.request?.file) throw new Error('The request to take a workbook out of the federation carries no path.');
    void this.unfederate(this.request.file);
  }

  /** Asks for confirmation first: nothing changes if the person cancels. On a phone the application is darkened, with a spinner, until the command is over. */
  private async unfederate(file: string): Promise<void> {
    const name = file.slice(file.lastIndexOf('/') + 1);
    const confirmed = await confirmDialog({
      title: translate('spreadsheet.unfederate.title'),
      message: translate('spreadsheet.unfederate.message', { name }),
      confirmLabel: translate('spreadsheet.unfederate.confirm'),
      cancelLabel: translate('confirm.cancel'),
    });
    if (!confirmed) return;
    const done = isMobile() ? showBusy(translate('spreadsheet.unfederate.running', { name })) : () => undefined;
    try {
      await requestCommand(`infobim project --unfederate-spreadsheet --spreadsheet-path ${quoted(file)}`, SOURCE);
    } catch (error) {
      notify(translate('spreadsheet.unfederate.failed', { name, message: failureMessage(error) }), 'error');
      return;
    } finally {
      done();
    }
    notify(translate('spreadsheet.unfederate.done', { name }), 'info');
    eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: translate('spreadsheet.unfederate.done', { name }) });
  }
}
