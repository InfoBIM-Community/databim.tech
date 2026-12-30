import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { generateDrawingSheet } from '@/addon/org.infobim/ddock/adapter/drawing-sheets';
import '@/addon/org.infobim/ddock/domain/model/event';

const GENERATE_REQUESTED = 'presentation.drawing_sheet.generate.requested';
const SOURCE = 'org_infobim_on_drawing_sheet_generate_requested';

export class OnDrawingSheetGenerateRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Writes the filled DXF of a drawing sheet and opens it in the DXF viewer.',
    arguments: [
      {
        listen: [GENERATE_REQUESTED],
        valued: true,
        parameter: 'guid',
        description: 'GlobalId of the drawing sheet.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof GENERATE_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof GENERATE_REQUESTED] | undefined;
  }

  run(): void {
    if (!this.request?.guid) throw new Error('The request to generate a drawing sheet carries no GlobalId.');
    void this.generate(this.request.guid);
  }

  private async generate(guid: string): Promise<void> {
    try {
      const sheet = await generateDrawingSheet(guid, SOURCE);
      if (!sheet.generated_dxf) throw new Error(`The drawing sheet ${guid} was generated without a DXF path.`);
      eventBus.publish('presentation.explorer.file.activated', SOURCE, { item: sheet.generated_dxf });
    } catch (error) {
      notify(translate('drawing_sheet.generateFailed', { message: failureMessage(error) }), 'error');
    }
  }
}
