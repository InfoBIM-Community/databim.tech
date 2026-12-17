import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import '@/addon/org.infobim/ddock/domain/model/event';
import { openIfcElement } from '@/addon/org.infobim/ddock/adapter/ifc-element-link';

const VIEW_DOUBLE_CLICKED = 'presentation.ifc.view.double_clicked';
type IfcViewDoubleClicked = AppEventMap[typeof VIEW_DOUBLE_CLICKED];
const SOURCE = 'org_infobim_on_ifc_view_double_clicked';

export class OnIfcViewDoubleClicked {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Opens the element under a double click in the 3D view of an IFC tab as an entity, through the inspection machine.',
    arguments: [
      {
        listen: [VIEW_DOUBLE_CLICKED],
        valued: true,
        parameter: 'item',
        description: 'Path of the IFC file whose tab was double clicked.',
        type: 'str',
      },
    ],
  };

  private readonly request: IfcViewDoubleClicked | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as IfcViewDoubleClicked | undefined;
  }

  /**
   * Hands the double click to the inspection machine, which identifies the element under it, asks InfoBIM to inspect it
   * (`infobim ifc --guid <GlobalId> --ifc-model-path <file> --inspect`) and opens what it answers as the entity tab of
   * the element. A double click on nothing does nothing: the click it begins with has already cleared the selection.
   */
  async run(): Promise<void> {
    if (!this.request?.item) throw new Error('The double click carries no IFC file.');

    await openIfcElement(this.request);
  }
}
