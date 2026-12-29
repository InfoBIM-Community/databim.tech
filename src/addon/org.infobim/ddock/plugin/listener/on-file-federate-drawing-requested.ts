import { askStoreys } from '@/addon/org.infobim/ddock/adapter/viewer/drawing-storeys-request';
import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';

const ACTION_REQUESTED = 'presentation.explorer.file.action.requested';
const ACTION = 'federate_drawing';
const SOURCE = 'org_infobim_on_file_federate_drawing_requested';

export class OnFileFederateDrawingRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Opens the drawing whose Federate entry was chosen in the menu of the file and lists the storeys of the federation in its window.',
    arguments: [
      {
        listen: [ACTION_REQUESTED],
        valued: true,
        parameter: 'item',
        description: 'Path, in the container, of the DXF or DWG drawing to federate.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof ACTION_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof ACTION_REQUESTED] | undefined;
  }

  /** Opens the drawing, or shows its tab, and asks its window for the storeys. Other actions of the menu are not this listener's. */
  run(): void {
    if (!this.request) throw new Error('The request of the action carries nothing.');
    if (this.request.action !== ACTION) return;
    eventBus.publish('presentation.explorer.file.activated', SOURCE, { item: this.request.item });
    askStoreys(this.request.item);
  }
}
