import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import '@/addon/org.infobim/ddock/domain/model/event';
import { openIfcElement } from '@/addon/org.infobim/ddock/adapter/ifc-element-link';

const DETAILS_REQUESTED = 'presentation.ifc.element.details.requested';
type IfcElementDetailsRequested = AppEventMap[typeof DETAILS_REQUESTED];
const SOURCE = 'org_infobim_on_ifc_element_details_requested';

export class OnIfcElementDetailsRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Opens an element or a drawing view of the 3D view of an IFC tab, by its GlobalId, as an entity, through the inspection machine.',
    arguments: [
      {
        listen: [DETAILS_REQUESTED],
        valued: true,
        parameter: 'item',
        description: 'Path of the IFC file that holds the thing whose details were asked.',
        type: 'str',
      },
    ],
  };

  private readonly request: IfcElementDetailsRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as IfcElementDetailsRequested | undefined;
  }

  /**
   * Hands the GlobalId to the inspection machine, as the double click on the thing does with the one it finds under the
   * click: it asks InfoBIM to inspect it (`infobim ifc --guid <GlobalId> --ifc-model-path <file> --inspect`) and opens what it answers as its entity tab.
   */
  async run(): Promise<void> {
    if (!this.request?.item) throw new Error('The request for the details carries no IFC file.');
    if (!this.request.globalId) throw new Error(`The request for the details in ${this.request.item} carries no GlobalId.`);

    await openIfcElement({ item: this.request.item, globalId: this.request.globalId });
  }
}
