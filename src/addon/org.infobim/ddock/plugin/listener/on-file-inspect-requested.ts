import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { isMobile } from '@/ontobdc/shared/adapter/viewport';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';

const ACTION_REQUESTED = 'presentation.explorer.file.action.requested';
const ACTION = 'inspect_drawing';
const SOURCE = 'org_infobim_on_file_inspect_requested';

export class OnFileInspectRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Inspects the drawing sheet whose Inspect entry was chosen in the menu of the file: runs `infobim drawing --view` for it and tells the Drawing Views it found.',
    arguments: [
      {
        listen: [ACTION_REQUESTED],
        valued: true,
        parameter: 'item',
        description: 'Path, in the container, of the DXF or DWG sheet to inspect.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof ACTION_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof ACTION_REQUESTED] | undefined;
  }

  /**
   * Runs `infobim drawing --view <file>` and tells in the assistant the views found on the sheet, or, with a notice, why it could not
   * be inspected. Other actions of the menu are not this listener's. On a phone the application is darkened, with a spinner, from the
   * choice until the command is over.
   */
  run(): void {
    if (!this.request) throw new Error('The request of the action carries nothing.');
    if (this.request.action !== ACTION) return;
    void this.inspect(this.request.item);
  }

  private async inspect(path: string): Promise<void> {
    const done = isMobile() ? showBusy(translate('inspect.running', { name: path })) : () => undefined;
    try {
      const result = await requestCommand(`infobim drawing --view ${quoted(path)}`, SOURCE);
      const answer = result.stdout;
      const content = typeof answer === 'object' && answer !== null && !Array.isArray(answer) ? answer.content : undefined;
      const views = typeof content === 'object' && content !== null && !Array.isArray(content) && Array.isArray(content.views) ? (content.views as { title?: unknown; kind?: unknown; scale?: unknown }[]) : undefined;
      if (!views) throw new Error('The inspection answered without its views.');
      if (views.length === 0) {
        eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: translate('inspect.none', { name: path }) });
        return;
      }
      const told = views.map((view) => `- ${String(view.title)} (${String(view.kind)}${view.scale ? `, ${String(view.scale)}` : ''})`);
      eventBus.publish('presentation.assistant.reply.requested', SOURCE, {
        text: [translate('inspect.found', { name: path, count: String(views.length) }), ...told].join('\n'),
      });
    } catch (error) {
      notify(translate('inspect.failed', { message: failureMessage(error) }), 'error');
    } finally {
      done();
    }
  }
}
