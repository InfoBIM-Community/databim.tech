import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { readDrawingSheets, readSheetTemplates } from '@/addon/org.infobim/ddock/adapter/drawing-sheets';
import '@/addon/org.infobim/ddock/domain/model/event';

const LOCAL_OPENED = 'presentation.container.local.opened';
const REMOTE_OPENED = 'presentation.container.remote.opened';
const CODE_SUCCESS = 'presentation.main.code.success';
const REFRESH_COMPLETED = 'presentation.container.refresh.completed';
const SOURCE = 'org_infobim_on_drawing_sheets_listed';
/** Commands that change the sheets or the templates the Data Environment lists. */
const CHANGING_COMMAND = /^infobim (drawing --(drawing-sheet|sheet-template)|project --entity)\s/;

export class OnDrawingSheetsListed {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Tells the drawing sheets and the sheet templates of the project, for the Data Environment to show: when a container is opened or refreshed, and when a sheet or a template was created, filled or generated.',
    arguments: [
      {
        listen: [LOCAL_OPENED, REMOTE_OPENED, REFRESH_COMPLETED, CODE_SUCCESS],
        valued: false,
        description: 'A container was opened or refreshed, or a command ran and worked (a drawing sheet or a sheet template is the one that counts).',
        type: 'str',
      },
    ],
  };

  constructor(private readonly event: AppEvent) {}

  /** Runs the sheet and template listings and publishes `presentation.data_environment.drawing_sheets.found`. */
  run(): void {
    if (this.event.type === CODE_SUCCESS) {
      const result = (this.event.payload as AppEventMap[typeof CODE_SUCCESS] | undefined)?.result;
      if (!result || !CHANGING_COMMAND.test(result.stdin)) return;
    }
    void this.list();
  }

  private async list(): Promise<void> {
    try {
      const [sheets, templates] = await Promise.all([readDrawingSheets(SOURCE), readSheetTemplates(SOURCE)]);
      eventBus.publish('presentation.data_environment.drawing_sheets.found', SOURCE, { sheets, templates });
    } catch (error) {
      notify(translate('drawing_sheet.listFailed', { message: failureMessage(error) }), 'error');
    }
  }
}
