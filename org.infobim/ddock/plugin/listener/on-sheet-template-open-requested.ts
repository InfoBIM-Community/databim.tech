import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { openSheetTemplate } from '@/addon/org.infobim/ddock/adapter/drawing-sheet-entity';
import '@/addon/org.infobim/ddock/domain/model/event';

const OPEN_REQUESTED = 'presentation.sheet_template.open.requested';
const SOURCE = 'org_infobim_on_sheet_template_open_requested';

export class OnSheetTemplateOpenRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Opens a sheet template as an entity, so it can be edited. There is no Federate action for a template.',
    arguments: [
      {
        listen: [OPEN_REQUESTED],
        valued: true,
        parameter: 'globalId',
        description: 'GlobalId of the sheet template.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof OPEN_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof OPEN_REQUESTED] | undefined;
  }

  run(): void {
    if (!this.request?.globalId) throw new Error('The request to open a sheet template carries no GlobalId.');
    void this.open(this.request.globalId);
  }

  private async open(globalId: string): Promise<void> {
    try {
      await openSheetTemplate(globalId, SOURCE);
    } catch (error) {
      notify(translate('sheet_template.openFailed', { message: failureMessage(error) }), 'error');
    }
  }
}
