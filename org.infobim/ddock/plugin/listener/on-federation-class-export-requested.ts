import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { getLocale, translate } from '@/ontobdc/shared/plugin/i18n';
import '@/addon/org.infobim/ddock/domain/model/event';

const CLASS_EXPORT_REQUESTED = 'presentation.federation.class.export.requested';
type ClassExportRequested = AppEventMap[typeof CLASS_EXPORT_REQUESTED];
const SOURCE = 'org_infobim_on_federation_class_export_requested';

export class OnFederationClassExportRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Exports the federated elements of an IFC class as an Excel workbook, with `infobim project --federated-export`, and asks for a copy of the workbook it leaves in the project.',
    arguments: [
      {
        listen: [CLASS_EXPORT_REQUESTED],
        valued: true,
        parameter: 'ifcClass',
        description: 'The IFC class whose federated elements are exported.',
        type: 'str',
      },
    ],
  };

  private readonly request: ClassExportRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as ClassExportRequested | undefined;
  }

  /** Writes the workbook, with the application darkened until the command is over, and asks for the copy of it; when it cannot be written, a notice says why. */
  run(): void {
    if (!this.request?.ifcClass) throw new Error('The request to export carries no IFC class.');
    void this.export(this.request.ifcClass);
  }

  private async export(ifcClass: string): Promise<void> {
    const done = showBusy(translate('federated.export.exporting', { name: ifcClass }));
    try {
      const result = await requestCommand(`infobim project --federated-export --ifc-class ${quoted(ifcClass)} --language ${quoted(getLocale().toLowerCase())}`, SOURCE);
      const answer = result.stdout;
      const content = typeof answer === 'object' && answer !== null && !Array.isArray(answer) ? answer.content : undefined;
      const file = typeof content === 'object' && content !== null && !Array.isArray(content) ? content.relative_path : undefined;
      if (typeof file !== 'string' || !file) throw new Error('The export left no file.');
      const date = new Date().toISOString().slice(0, 10);
      const project = ContainerRepository.getInstance().get()?.name || 'container';
      eventBus.publish('presentation.explorer.file.download.requested', SOURCE, { item: file, name: `${project}_${ifcClass}_${date}`.replace(/[\\/:*?"<>|\s]+/g, '_') });
    } catch (error) {
      notify(translate('federated.export.failed', { message: failureMessage(error) }), 'error');
    } finally {
      done();
    }
  }
}
