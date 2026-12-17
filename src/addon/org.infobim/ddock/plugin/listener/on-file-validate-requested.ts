import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { isMobile } from '@/ontobdc/shared/adapter/viewport';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';

const ACTION_REQUESTED = 'presentation.explorer.file.action.requested';
const ACTION = 'validate_ifc';
const SOURCE = 'org_infobim_on_file_validate_requested';
/** How many verifications that did not hold are told in the assistant; the rest is counted. */
const TOLD = 5;

type Check = { label?: unknown; passed?: unknown; details?: unknown };

export class OnFileValidateRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Checks the health of the IFC model whose Validate entry was chosen in the menu of the file: runs `infobim ifc --health` for it and tells what it found.',
    arguments: [
      {
        listen: [ACTION_REQUESTED],
        valued: true,
        parameter: 'item',
        description: 'Path, in the container, of the IFC model to validate.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof ACTION_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof ACTION_REQUESTED] | undefined;
  }

  /**
   * Runs `infobim ifc --health --ifc-model-path <file>` and tells in the assistant that the model is valid, or the issues it has, or,
   * with a notice, why it could not be validated. Other actions of the menu are not this listener's. On a phone the application is
   * darkened, with a spinner, from the choice until the command is over.
   */
  run(): void {
    if (!this.request) throw new Error('The request of the action carries nothing.');
    if (this.request.action !== ACTION) return;
    void this.validate(this.request.item);
  }

  private async validate(path: string): Promise<void> {
    const done = isMobile() ? showBusy(translate('validate.running', { name: path })) : () => undefined;
    try {
      const result = await requestCommand(`infobim ifc --health --ifc-model-path ${quoted(path)}`, SOURCE);
      const answer = result.stdout;
      const content = typeof answer === 'object' && answer !== null && !Array.isArray(answer) ? answer.content : undefined;
      const checks = typeof content === 'object' && content !== null && !Array.isArray(content) && Array.isArray(content.checks) ? (content.checks as Check[]) : undefined;
      if (!checks) throw new Error('The health check answered without its verifications.');
      const failed = checks.filter((check) => check.passed !== true);
      if (failed.length === 0) {
        eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: translate('validate.valid', { name: path }) });
        return;
      }
      const told = failed.slice(0, TOLD).map((check) => {
        const first = Array.isArray(check.details) ? String(check.details[0] ?? '') : '';
        return `- ${String(check.label)}: ${first.split('\n').find((line) => line.trim() !== '') ?? ''}`.trimEnd();
      });
      const more = failed.length > TOLD ? [translate('validate.more', { count: String(failed.length - TOLD) })] : [];
      eventBus.publish('presentation.assistant.reply.requested', SOURCE, {
        text: [translate('validate.invalid', { name: path, count: String(failed.length) }), ...told, ...more].join('\n'),
        failed: true,
      });
    } catch (error) {
      notify(translate('validate.failed', { message: failureMessage(error) }), 'error');
    } finally {
      done();
    }
  }
}
