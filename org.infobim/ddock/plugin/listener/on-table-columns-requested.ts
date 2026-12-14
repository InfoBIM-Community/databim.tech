import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { federatedClassOf } from '@/addon/org.infobim/ddock/domain/model/federated-element';
import '@/addon/org.infobim/ddock/domain/model/event';

const COLUMNS_REQUESTED = 'presentation.table.columns.requested';
const SOURCE = 'org_infobim_on_table_columns_requested';

export class OnTableColumnsRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Lists the properties of the property sets an IFC class has, as the columns the table of its federated elements can add, when the table is one of them.',
    arguments: [
      {
        listen: [COLUMNS_REQUESTED],
        valued: true,
        parameter: 'group',
        description: 'The group of the table the person asked to add a column to.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof COLUMNS_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof COLUMNS_REQUESTED] | undefined;
  }

  /** For a group of the federation, runs `infobim project --federated-columns --ifc-class <class>` and answers with the sets; the other groups are not of this addon. */
  run(): void {
    if (!this.request?.group) throw new Error('The request for the columns carries no group.');
    const ifcClass = federatedClassOf(this.request.group);
    if (ifcClass === null) return;
    void this.list(this.request.group, ifcClass);
  }

  private async list(group: string, ifcClass: string): Promise<void> {
    try {
      const result = await requestCommand(`infobim project --federated-columns --ifc-class ${quoted(ifcClass)}`, SOURCE);
      const sets = (result.stdout as unknown as { content?: { sets?: AppEventMap['presentation.table.columns.found']['sets'] } }).content?.sets;
      if (!Array.isArray(sets)) throw new Error(`The listing of the properties of ${ifcClass} carries no sets.`);
      eventBus.publish('presentation.table.columns.found', SOURCE, { group, sets });
    } catch (error) {
      notify(translate('federated_class.columnsFailed', { ifcClass, message: failureMessage(error) }), 'error');
    }
  }
}
