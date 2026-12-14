import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import '@/addon/org.infobim/ddock/domain/model/event';

const ELEMENT_CLICKED = 'presentation.federation.element.clicked';
const SOURCE = 'org_infobim_on_federation_element_clicked';

export class OnFederationElementClicked {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Opens the federated element that was clicked in the tree of the Data Environment, which is an IFC file of the federation, in a 3D tab.',
    arguments: [
      {
        listen: [ELEMENT_CLICKED],
        valued: true,
        parameter: 'guid',
        description: 'Global id of the federated element that was clicked.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof ELEMENT_CLICKED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof ELEMENT_CLICKED] | undefined;
  }

  /** Asks the surface for a tab `ifc:<file of the element>`, which the IFC panel draws. */
  run(): void {
    if (!this.request) throw new Error('The click on the federated element carries nothing.');
    if (!this.request.file) throw new Error(`The federated element ${this.request.guid} has no file to open.`);
    eventBus.publish('presentation.main.panel.open.requested', SOURCE, {
      container: 'surface',
      id: `ifc:${this.request.file}`,
      component: 'ifc',
      title: this.request.name?.trim() || this.request.guid,
    });
  }
}
