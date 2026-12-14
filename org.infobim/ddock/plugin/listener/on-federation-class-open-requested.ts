import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { readFederatedGroup } from '@/addon/org.infobim/ddock/adapter/federated-group';
import '@/addon/org.infobim/ddock/domain/model/event';

const OPEN_REQUESTED = 'presentation.federation.class.open.requested';
const SOURCE = 'org_infobim_on_federation_class_open_requested';

export class OnFederationClassOpenRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Opens the table of the federated elements of an IFC class: reads them as a group of entities and asks for the table of the group.',
    arguments: [
      {
        listen: [OPEN_REQUESTED],
        valued: true,
        parameter: 'ifcClass',
        description: 'The IFC class of the elements.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof OPEN_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof OPEN_REQUESTED] | undefined;
  }

  run(): void {
    if (!this.request?.ifcClass) throw new Error('The request for the table carries no IFC class.');
    void this.open(this.request.ifcClass);
  }

  private async open(ifcClass: string): Promise<void> {
    try {
      const group = await readFederatedGroup(ifcClass, SOURCE);
      eventBus.publish('presentation.database.group.open.requested', SOURCE, { group: group.id });
    } catch (error) {
      notify(translate('federated_class.listFailed', { ifcClass, message: failureMessage(error) }), 'error');
    }
  }
}
