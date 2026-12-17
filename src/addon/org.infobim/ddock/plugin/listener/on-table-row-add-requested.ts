import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { readFederatedGroup } from '@/addon/org.infobim/ddock/adapter/federated-group';
import { federatedClassOf } from '@/addon/org.infobim/ddock/domain/model/federated-element';
import '@/addon/org.infobim/ddock/domain/model/event';

const ADD_REQUESTED = 'presentation.table.row.add.requested';
const SOURCE = 'org_infobim_on_table_row_add_requested';

export class OnTableRowAddRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Creates a new element in the table of the federated elements of an IFC class, when the table is one of them.',
    arguments: [
      {
        listen: [ADD_REQUESTED],
        valued: true,
        parameter: 'group',
        description: 'The group of the table the person added a row to.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof ADD_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof ADD_REQUESTED] | undefined;
  }

  /** For a group of the federation, runs `infobim project --federate-new --ifc-class <class>` and reads the group again; the other groups are not of this addon. */
  run(): void {
    if (!this.request?.group) throw new Error('The request for the new row carries no group.');
    const ifcClass = federatedClassOf(this.request.group);
    if (ifcClass === null) return;
    void this.create(ifcClass);
  }

  private async create(ifcClass: string): Promise<void> {
    try {
      await requestCommand(`infobim project --federate-new --ifc-class ${quoted(ifcClass)}`, SOURCE);
      await readFederatedGroup(ifcClass, SOURCE);
    } catch (error) {
      notify(translate('federated_class.createFailed', { ifcClass, message: failureMessage(error) }), 'error');
    }
  }
}
