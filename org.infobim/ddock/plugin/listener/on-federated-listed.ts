import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { readFederatedElements } from '@/addon/org.infobim/ddock/adapter/federated-listing';
import '@/addon/org.infobim/ddock/domain/model/event';

const LOCAL_OPENED = 'presentation.container.local.opened';
const REMOTE_OPENED = 'presentation.container.remote.opened';
const CODE_SUCCESS = 'presentation.main.code.success';
const REFRESH_COMPLETED = 'presentation.container.refresh.completed';
const SOURCE = 'org_infobim_on_federated_listed';
const FEDERATE_COMMAND = 'infobim project --federate ';
/** The creation of a new element of a class, which puts an element in the federation too (the listing of the classes, `--federate-new --list`, puts none). */
const FEDERATE_NEW_COMMAND = 'infobim project --federate-new --ifc-class ';
/** The creation of a site, a building or a storey. */
const FEDERATE_NEW_PLACE_COMMAND = 'infobim project --federate-new-place ';
/** The deletion of an element from the federation, which takes an element out of it. */
const DELETE_FEDERATED_COMMAND = 'infobim project --delete-federated ';
/** The change of the fields of an element, which can change the name the index of the federation lists. */
const UPDATE_COMMAND = /^infobim ifc --guid\s.*\s--update\s/;
/** The federation of a layout of a drawing, which puts an element in the federation as the federation of an element does. */
const FEDERATE_LAYOUT_COMMAND = /^infobim drawing\s.*\s--federate-(view|paper)\s/;

export class OnFederatedListed {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Tells the federated elements of the project, for the Data Environment to show: when a container is opened or refreshed, and when an element or a layout of a drawing was federated, or an element was deleted from the federation.',
    arguments: [
      {
        listen: [LOCAL_OPENED, REMOTE_OPENED, REFRESH_COMPLETED, CODE_SUCCESS],
        valued: false,
        description: 'A container was opened or refreshed, or a command ran and worked (the federation of an element or of a layout of a drawing, and the deletion of an element, are the ones that count).',
        type: 'str',
      },
    ],
  };

  constructor(private readonly event: AppEvent) {}

  /** Runs `infobim project --federated` and publishes `presentation.data_environment.federated.found` with the elements it lists. */
  run(): void {
    if (this.event.type === CODE_SUCCESS) {
      const result = (this.event.payload as AppEventMap[typeof CODE_SUCCESS] | undefined)?.result;
      if (!result || !(result.stdin.startsWith(FEDERATE_COMMAND) || result.stdin.startsWith(FEDERATE_NEW_COMMAND) || result.stdin.startsWith(FEDERATE_NEW_PLACE_COMMAND) || result.stdin.startsWith(DELETE_FEDERATED_COMMAND) || FEDERATE_LAYOUT_COMMAND.test(result.stdin) || UPDATE_COMMAND.test(result.stdin))) return;
    }
    void this.list();
  }

  private async list(): Promise<void> {
    try {
      eventBus.publish('presentation.data_environment.federated.found', SOURCE, { elements: await readFederatedElements(SOURCE) });
    } catch (error) {
      notify(translate('federated.listFailed', { message: failureMessage(error) }), 'error');
    }
  }
}
