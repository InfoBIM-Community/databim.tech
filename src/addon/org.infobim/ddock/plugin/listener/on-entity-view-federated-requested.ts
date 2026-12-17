import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { federatedElementPath } from '@/addon/org.infobim/ddock/domain/model/federated-element';

const ACTION_REQUESTED = 'presentation.entity.action.requested';
const ACTION = 'view_federated';
const SOURCE = 'org_infobim_on_entity_view_federated_requested';

export class OnEntityViewFederatedRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Opens the federated element, which is an IFC file of the federation directory, in a 3D tab, when its View button was pressed.',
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

  /** Asks the surface for a tab `ifc:<file of the federated element>`, which the IFC panel draws; other actions are not this listener's. */
  run(): void {
    if (!this.request) throw new Error('The request of the action carries nothing.');
    if (this.request.action !== ACTION) return;
    const found = EntityRepository.getInstance().find(this.request.id);
    if (!found) throw new Error(`The element ${this.request.id} is not in the repository of entities.`);

    eventBus.publish('presentation.main.panel.open.requested', SOURCE, {
      container: 'surface',
      id: `ifc:${federatedElementPath(found.item.id)}`,
      component: 'ifc',
      title: found.item.name || found.item.id,
    });
  }
}
