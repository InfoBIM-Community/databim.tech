import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted } from '@/ontobdc/shared/adapter/command-request';
import { requestDrawingCommand } from '@/addon/org.infobim/ddock/adapter/converted-dxf-command';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import '@/addon/org.infobim/ddock/domain/model/event';

const FEDERATE_REQUESTED = 'presentation.drawing.federate.requested';
const SOURCE = 'org_infobim_on_drawing_federate_requested';

export class OnDrawingFederateRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Federates one layout of a drawing: runs `infobim drawing --view <drawing> --federate-view <title> --storey <storey> --layout <layout> --regions <regions as JSON>`, which puts next to the IFC files of the federation an IFC file that places what the layout frames of the model in the storey, as an element of the federation (a sheet says its scale, the one most of its paper is drawn at, in the `EPset_Drawing` of the file, from the `paperPerModel` of its regions), and tells how it went.',
    arguments: [
      {
        listen: [FEDERATE_REQUESTED],
        valued: true,
        parameter: 'item',
        description: 'Path of the drawing, in the container, that is federated.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof FEDERATE_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof FEDERATE_REQUESTED] | undefined;
  }

  run(): void {
    if (!this.request) throw new Error('The request to federate the drawing carries nothing.');
    void this.federate(this.request);
  }

  private async federate(request: AppEventMap[typeof FEDERATE_REQUESTED]): Promise<void> {
    // The command parser has no escape syntax: the regions go inside single quotes, as JSON, whose numbers have no apostrophe.
    const regions = JSON.stringify(request.regions);
    try {
      await requestDrawingCommand(request.item, `infobim drawing --view ${quoted(request.item)} --federate-view ${quoted(request.title)} --storey ${quoted(request.storey)} --layout ${quoted(request.layout)} --regions '${regions}'`, SOURCE);
    } catch (error) {
      notify(translate('drawing.federate_failed', { message: failureMessage(error) }), 'error');
      return;
    }
    notify(translate('drawing.federated', { title: request.title }), 'info');
    eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: translate('drawing.federated', { title: request.title }) });
  }
}
