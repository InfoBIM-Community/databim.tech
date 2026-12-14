import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { FederatedElements } from '@/addon/org.infobim/ddock/adapter/federated-elements';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { isMobile } from '@/ontobdc/shared/adapter/viewport';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';

const ACTION_REQUESTED = 'presentation.explorer.file.action.requested';
const ACTION = 'federate_model';
const SOURCE = 'org_infobim_on_file_federate_model_requested';
/** How many of the elements that were not federated are told in the assistant; the rest is counted. */
const TOLD = 5;

type Element = { id: string; name: string };
type Failure = { element: Element; message: string };

/** The models whose federation is going on, by path: asking again for one of them while it goes on would federate every element twice. */
const federating = new Set<string>();

export class OnFileFederateModelRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Federates every element of the IFC model whose Federate whole model entry was chosen in the menu of the file: lists its elements with `infobim project --entity IfcElement --list`, runs `infobim project --federate` for each one, one after the other, and tells how it went.',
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
   * Federates the elements of the model one by one, each with the command of the Federate button, so the commands of the person
   * are not held back for longer than one element, what was federated is kept as it goes, and the federated elements of the Data
   * Environment grow as the command of each element is over. It tells in the assistant how many were federated and which were not,
   * with the reason, and, with a notice, why the elements could not even be listed. Other actions of the menu are not this
   * listener's. On a phone the application is darkened, with a spinner that counts the elements, until all are done.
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
    const mobile = isMobile();
    let done: () => void = mobile ? showBusy(translate('federate_model.reading', { name: path })) : () => undefined;
    try {
      const elements = await this.elementsOf(path);
      notify(translate('federate_model.started', { name: path, count: String(elements.length) }), 'info');
      const failures: Failure[] = [];
      for (const [index, element] of elements.entries()) {
        if (mobile) {
          done();
          done = showBusy(translate('federate_model.running', { name: path, done: String(index + 1), total: String(elements.length) }));
        }
        try {
          await requestCommand(`infobim project --federate --ifc-model-path ${quoted(path)} --guid ${quoted(element.id)}`, SOURCE);
        } catch (error) {
          failures.push({ element, message: failureMessage(error) });
          continue;
        }
        await FederatedElements.check(element.id);
      }
      this.tell(path, elements.length, failures);
    } catch (error) {
      notify(translate('federate_model.failed', { message: failureMessage(error) }), 'error');
    } finally {
      done();
      federating.delete(path);
    }
  }

  /**
   * The elements of the model, as `infobim project --entity IfcElement --list` lists them: the listing has the elements of every
   * model of the project, each model as a dataset with its path, and the one of this model is the one that is wanted.
   */
  private async elementsOf(path: string): Promise<Element[]> {
    const result = await requestCommand('infobim project --entity IfcElement --list', SOURCE);
    const answer = result.stdout;
    const content = typeof answer === 'object' && answer !== null && !Array.isArray(answer) ? answer.content : undefined;
    const datasets = typeof content === 'object' && content !== null && !Array.isArray(content) && Array.isArray(content.datasets) ? (content.datasets as { path?: unknown; entities?: unknown }[]) : undefined;
    if (!datasets) throw new Error('The listing of the IFC elements answered without its datasets.');
    const dataset = datasets.find((candidate) => candidate.path === path);
    if (!dataset) throw new Error(`The model ${path} is not among the IFC models of the project.`);
    if (!Array.isArray(dataset.entities)) throw new Error(`The listing of the IFC elements answered without the elements of ${path}.`);
    if (dataset.entities.length === 0) throw new Error(`The model ${path} has no element to federate.`);
    return (dataset.entities as { global_id?: unknown; name?: unknown }[]).map((entity) => {
      if (typeof entity.global_id !== 'string' || !entity.global_id) throw new Error(`An element of ${path} was listed without its GlobalId.`);
      if (typeof entity.name !== 'string') throw new Error(`The element ${entity.global_id} of ${path} was listed without its name.`);
      return { id: entity.global_id, name: entity.name };
    });
  }

  /** Tells in the assistant that every element was federated, or how many were and which were not, with why. */
  private tell(path: string, total: number, failures: Failure[]): void {
    if (failures.length === 0) {
      eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: translate('federate_model.done', { name: path, count: String(total) }) });
      return;
    }
    const told = failures.slice(0, TOLD).map(({ element, message }) => `- ${element.name || element.id}: ${message}`);
    const more = failures.length > TOLD ? [translate('federate_model.more', { count: String(failures.length - TOLD) })] : [];
    eventBus.publish('presentation.assistant.reply.requested', SOURCE, {
      text: [translate('federate_model.partial', { name: path, done: String(total - failures.length), total: String(total), failed: String(failures.length) }), ...told, ...more].join('\n'),
      failed: true,
    });
  }
}
