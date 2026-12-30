import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { openDrawingSheet } from '@/addon/org.infobim/ddock/adapter/drawing-sheet-entity';
import '@/addon/org.infobim/ddock/domain/model/event';

const OPEN_REQUESTED = 'presentation.drawing_sheet.open.requested';
const SOURCE = 'org_infobim_on_drawing_sheet_open_requested';

export class OnDrawingSheetOpenRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Opens a drawing sheet as an entity, so its number, title, discipline, revision, scale and title-block fields can be filled.',
    arguments: [
      {
        listen: [OPEN_REQUESTED],
        valued: true,
        parameter: 'guid',
        description: 'GlobalId of the drawing sheet.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof OPEN_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof OPEN_REQUESTED] | undefined;
  }

  run(): void {
    if (!this.request?.guid) throw new Error('The request to open a drawing sheet carries no GlobalId.');
    void this.open(this.request.guid);
  }

  private async open(guid: string): Promise<void> {
    try {
      await openDrawingSheet(guid, SOURCE);
    } catch (error) {
      notify(translate('drawing_sheet.openFailed', { message: failureMessage(error) }), 'error');
    }
  }
}
