import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { DrawingAddStateTransitionHandler } from '@/addon/org.infobim/ddock/plugin/machine/drawing_add/machine';
import { DrawingAddCancelledError } from '@/addon/org.infobim/ddock/plugin/machine/drawing_add/port';
import '@/addon/org.infobim/ddock/domain/model/event';

const ADD_REQUESTED = 'presentation.data_environment.drawing.add.requested';
const SOURCE = 'org_infobim_on_drawing_add_requested';

export class OnDrawingAddRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Adds a PDF or an image of the container as a drawing, when the person chose Add as drawing in the menu of the Drawings of the Data Environment: they choose the file, then the storey, the page and the scale, and the page is put in the federation as a layout of a DXF is.',
    arguments: [
      {
        listen: [ADD_REQUESTED],
        valued: false,
        description: 'The person asked to add a PDF as a drawing.',
        type: 'str',
      },
    ],
  };

  /** Walks the statechart of adding a drawing. A person who gives up is not a failure; anything else that fails is told. */
  run(): void {
    void this.add();
  }

  private async add(): Promise<void> {
    try {
      await new DrawingAddStateTransitionHandler().execute();
      notify(translate('drawing.add.done'), 'info');
    } catch (error) {
      if (error instanceof DrawingAddCancelledError) return;
      notify(translate('drawing.add.failed', { message: failureMessage(error) }), 'error');
    }
  }
}
