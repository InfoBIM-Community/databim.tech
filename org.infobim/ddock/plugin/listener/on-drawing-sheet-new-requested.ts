import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { DrawingSheetAddStateTransitionHandler } from '@/addon/org.infobim/ddock/plugin/machine/drawing_sheet_add/machine';
import { DrawingSheetAddCancelledError } from '@/addon/org.infobim/ddock/plugin/machine/drawing_sheet_add/port';
import '@/addon/org.infobim/ddock/domain/model/event';

const NEW_REQUESTED = 'presentation.drawing_sheet.new.requested';
const SOURCE = 'org_infobim_on_drawing_sheet_new_requested';

export class OnDrawingSheetNewRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Creates a drawing sheet from a sheet template, when the person chose New in the menu of the drawing sheets of the Data Environment.',
    arguments: [
      {
        listen: [NEW_REQUESTED],
        valued: true,
        parameter: 'template',
        description: 'GlobalId of the sheet template the sheet is created from.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof NEW_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof NEW_REQUESTED] | undefined;
  }

  /** Walks the statechart of creating a sheet. A person who gives up is not a failure; anything else that fails is told. */
  run(): void {
    if (!this.request?.template) throw new Error('The request of the new drawing sheet carries no template.');
    if (!this.request.templateName) throw new Error('The request of the new drawing sheet carries no template name.');
    void this.create(this.request.template, this.request.templateName);
  }

  private async create(template: string, templateName: string): Promise<void> {
    try {
      await new DrawingSheetAddStateTransitionHandler(template, templateName).execute();
    } catch (error) {
      if (error instanceof DrawingSheetAddCancelledError) return;
      notify(translate('drawing_sheet.new.failed', { message: failureMessage(error) }), 'error');
    }
  }
}
