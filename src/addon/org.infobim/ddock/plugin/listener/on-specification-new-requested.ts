import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { createSpecification } from '@/addon/org.infobim/ddock/adapter/specification';
import type { SpecificationDocument } from '@/addon/org.infobim/ddock/domain/model/specification';
import '@/addon/org.infobim/ddock/domain/model/event';

const NEW_REQUESTED = 'presentation.specification.new.requested';
const SOURCE = 'org_infobim_on_specification_new_requested';

const starter = (format: 'ics' | 'ids', title: string): SpecificationDocument => {
  if (format === 'ics') {
    return {
      format: 'ics',
      version: '1.0',
      info: { title },
      title,
      rules: [{
        name: 'Rule 1',
        ifcVersion: ['IFC2X3', 'IFC4', 'IFC4X3_ADD2'],
        applicability: { entity: { name: 'IFCWALL' } },
        style: { color: '#5B8DEF', transparency: 0 },
      }],
    };
  }
  return {
    format: 'ids',
    info: { title },
    title,
    specifications: [{
      name: 'Specification 1',
      ifcVersion: ['IFC2X3', 'IFC4', 'IFC4X3_ADD2'],
      applicability: { entity: { name: 'IFCWALL' } },
      requirements: { attribute: [{ name: 'Name' }] },
    }],
  };
};

export class OnSpecificationNewRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Creates a new ICS or IDS file with one starter rule and opens it in the rule editor.',
    arguments: [
      {
        listen: [NEW_REQUESTED],
        valued: true,
        parameter: 'path',
        description: 'Path of the new file; `format` is ics or ids.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof NEW_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof NEW_REQUESTED] | undefined;
  }

  run(): void {
    if (!this.request?.path) throw new Error('The request of the new specification carries no path.');
    if (this.request.format !== 'ics' && this.request.format !== 'ids') throw new Error('The request of the new specification has no format.');
    void this.create(this.request.format, this.request.path);
  }

  private async create(format: 'ics' | 'ids', path: string): Promise<void> {
    try {
      const title = path.slice(path.lastIndexOf('/') + 1).replace(/\.(icsx|ids)$/i, '');
      await createSpecification(format, path, starter(format, title), SOURCE);
      eventBus.publish('presentation.explorer.file.activated', SOURCE, { item: path });
    } catch (error) {
      notify(translate('styles.new.failed', { message: failureMessage(error) }), 'error');
    }
  }
}
