import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { MergedNodes } from '@/addon/org.infobim/ddock/adapter/merged-nodes';
import '@/addon/org.infobim/ddock/domain/model/event';

const SAVE_REQUESTED = 'presentation.ifc.changes.save.requested';
const SOURCE = 'org_infobim_on_ifc_changes_save_requested';

export class OnIfcChangesSaveRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Saves what a person turned or moved in a federated IFC file: runs `infobim project --guid <GlobalId> --rotation <rotation>` and `--by <move>` for each element or drawing view changed, then reads the file again.',
    arguments: [
      {
        listen: [SAVE_REQUESTED],
        valued: true,
        parameter: 'item',
        description: 'Path of the IFC file, in the container, whose elements were changed.',
        type: 'str',
      },
    ],
  };

  private readonly request: AppEventMap[typeof SAVE_REQUESTED] | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as AppEventMap[typeof SAVE_REQUESTED] | undefined;
  }

  run(): void {
    if (!this.request) throw new Error('The request to save what was changed carries nothing.');
    void this.save(this.request);
  }

  /** One command per change, one after the other, as each one writes the file. The first that fails stops the rest, and a notice says why. */
  private async save(request: AppEventMap[typeof SAVE_REQUESTED]): Promise<void> {
    try {
      for (const change of request.changes) {
        const target = `--guid ${quoted(change.globalId)}`;
        if (change.rotation.some((value, index) => value !== (index % 4 === 0 ? 1 : 0))) {
          await requestCommand(`infobim project ${target} --rotation '${JSON.stringify(change.rotation)}'`, SOURCE);
        }
        if (change.move.some((value) => value !== 0)) {
          await requestCommand(`infobim project ${target} --by '${JSON.stringify(change.move)}'`, SOURCE);
        }
      }
    } catch (error) {
      notify(translate('ifc.change.save_failed', { message: failureMessage(error) }), 'error');
      return;
    }
    notify(translate('ifc.change.saved'), 'info');
    // A file that joins what is under a place is made from the files of the elements, which changed: it is made again, for the
    // same place, and the tab of the old one is closed.
    const node = MergedNodes.of(request.item);
    if (node) {
      eventBus.publish('presentation.main.panel.close.requested', SOURCE, { container: 'surface', id: `ifc:${request.item}` });
      eventBus.publish('presentation.federation.node.view.requested', SOURCE, node);
      return;
    }
    eventBus.publish('presentation.explorer.file.reload.requested', SOURCE, { item: request.item });
  }
}
