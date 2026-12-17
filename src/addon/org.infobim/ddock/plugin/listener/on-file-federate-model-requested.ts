import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { Config } from '@/ontobdc/shared/adapter/config';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';

const ACTION_REQUESTED = 'presentation.explorer.file.action.requested';
const ACTION = 'federate_model';
const SOURCE = 'org_infobim_on_file_federate_model_requested';
/** The models whose job is being asked for, by path: asking again for one of them meanwhile would create the job twice. */
const federating = new Set<string>();

export class OnFileFederateModelRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Asks the server for a job that federates every element of the IFC model whose Federate whole model entry was chosen in the menu of the file, and tells that it was created.',
    arguments: [
      {
        listen: [ACTION_REQUESTED],
        valued: true,
        parameter: 'item',
        description: 'Path, in the container, of the IFC model to federate.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof ACTION_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof ACTION_REQUESTED] | undefined;
  }

  /**
   * Asks the server for a job that federates every element of the model (`ontobdc job --create <graph> --procedure FederateIfcModel
   * --ifc-model-path <model>`), and tells the person that it was created: the job runs apart from the application, and what it federates
   * shows in the Data Environment when it is refreshed. Other actions of the menu are not this listener's.
   */
  run(): void {
    if (!this.request) throw new Error('The request of the action carries nothing.');
    if (this.request.action !== ACTION) return;
    void this.federate(this.request.item);
  }

  private async federate(path: string): Promise<void> {
    if (federating.has(path)) {
      notify(translate('federate_model.busy', { name: path }), 'warning');
      return;
    }
    federating.add(path);
    try {
      await requestCommand(`ontobdc job --create ${quoted(Config.text('job.federateModelGraph'))} --procedure FederateIfcModel --ifc-model-path ${quoted(path)}`, SOURCE);
      notify(translate('federate_model.started', { name: path }), 'info');
    } catch (error) {
      notify(translate('federate_model.failed', { message: failureMessage(error) }), 'error');
    } finally {
      federating.delete(path);
    }
  }
}
