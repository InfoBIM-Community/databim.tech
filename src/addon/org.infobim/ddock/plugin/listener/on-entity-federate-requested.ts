import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import { FederatedElements } from '@/addon/org.infobim/ddock/adapter/federated-elements';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { isMobile } from '@/ontobdc/shared/adapter/viewport';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';

const ACTION_REQUESTED = 'presentation.entity.action.requested';
const ACTION = 'federate';
const SOURCE = 'org_infobim_on_entity_federate_requested';

export class OnEntityFederateRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Federates the IFC element whose Federate button was pressed: runs `infobim project --federate` for it and tells how it went.',
    arguments: [
      {
        listen: [ACTION_REQUESTED],
        valued: true,
        parameter: 'id',
        description: 'Global id of the entity whose button was pressed.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof ACTION_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof ACTION_REQUESTED] | undefined;
  }

  /**
   * Runs `infobim project --federate --ifc-model-path <file> --guid <GlobalId>` for the element of the tab, and tells in the
   * assistant that it was federated, or, with a notice, why it was not. Other actions of the buttons are not this listener's.
   * On a phone the application is darkened, with a spinner, from the press until the command is over, so nothing is touched meanwhile.
   */
  run(): void {
    if (!this.request) throw new Error('The request of the action carries nothing.');
    if (this.request.action !== ACTION) return;
    void this.federate(this.request.id);
  }

  private async federate(id: string): Promise<void> {
    const found = EntityRepository.getInstance().find(id);
    if (!found) throw new Error(`The element ${id} is not in the repository of entities.`);

    const done = isMobile() ? showBusy(translate('federate.running')) : () => undefined;
    try {
      await requestCommand(`infobim project --federate --ifc-model-path ${quoted(found.group.id)} --guid ${quoted(found.item.id)}`, SOURCE);
      await FederatedElements.check(found.item.id);
      eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: translate('federate.done', { name: found.item.name || found.item.id }) });
    } catch (error) {
      notify(translate('federate.failed', { message: failureMessage(error) }), 'error');
    } finally {
      done();
    }
  }
}
