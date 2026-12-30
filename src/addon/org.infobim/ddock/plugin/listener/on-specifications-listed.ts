import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { listSpecifications } from '@/addon/org.infobim/ddock/adapter/specification';
import '@/addon/org.infobim/ddock/domain/model/event';

const LOCAL_OPENED = 'presentation.container.local.opened';
const REMOTE_OPENED = 'presentation.container.remote.opened';
const CODE_SUCCESS = 'presentation.main.code.success';
const REFRESH_COMPLETED = 'presentation.container.refresh.completed';
const SOURCE = 'org_infobim_on_specifications_listed';
const CHANGING_COMMAND = /^infobim (ics|ids) --(create|update)\s/;

export class OnSpecificationsListed {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Tells the ICS and IDS files of the project, for the Styles group of the Data Environment: when a container is opened or refreshed, and when a specification file was written.',
    arguments: [
      {
        listen: [LOCAL_OPENED, REMOTE_OPENED, REFRESH_COMPLETED, CODE_SUCCESS],
        valued: false,
        description: 'A container was opened or refreshed, or a command ran and worked (an ICS or IDS write is the one that counts).',
        type: 'str',
      },
    ],
  };

  constructor(private readonly event: AppEvent) {}

  run(): void {
    if (this.event.type === CODE_SUCCESS) {
      const result = (this.event.payload as AppEventMap[typeof CODE_SUCCESS] | undefined)?.result;
      if (!result || !CHANGING_COMMAND.test(result.stdin)) return;
    }
    void this.list();
  }

  private async list(): Promise<void> {
    try {
      const [ics, ids] = await Promise.all([listSpecifications('ics', SOURCE), listSpecifications('ids', SOURCE)]);
      eventBus.publish('presentation.data_environment.styles.found', SOURCE, { files: [...ics, ...ids] });
    } catch (error) {
      notify(translate('styles.listFailed', { message: failureMessage(error) }), 'error');
    }
  }
}
