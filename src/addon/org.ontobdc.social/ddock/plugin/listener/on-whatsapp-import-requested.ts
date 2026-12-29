import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { uploadFiles } from '@/ontobdc/shared/adapter/container-upload';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { pickFiles } from '@/ontobdc/shared/adapter/file-picker';
import { CONTAINER_ENTITY_COMMAND, CONTAINER_REFRESH_COMMAND } from '@/ontobdc/shared/domain/model/container-command';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';

const IMPORT_REQUESTED = 'presentation.social.whatsapp.import.requested';
const SOURCE = 'social_on_whatsapp_import_requested';
/** The folder of the container that keeps the ZIP files that were picked. */
const FOLDER = 'whatsapp-exports';
const IMPORT_CAPABILITY = 'org.ontobdc.social.plugin.capability.transformation.target.whatsapp_conversation_imported';

export class OnWhatsAppImportRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'social',
    description: 'Picks the ZIP files that WhatsApp exported, sends them to the container and imports their conversations.',
    arguments: [
      {
        listen: [IMPORT_REQUESTED],
        valued: false,
        description: 'The person asked to import conversations of WhatsApp.',
        type: 'str',
      },
    ],
  };

  /** A file that is not a ZIP, an upload or an import that fails is raised as an exception; a cancelled dialog does nothing. */
  async run(): Promise<void> {
    const picked = await pickFiles();
    if (picked.length === 0) return;

    const done = showBusy(translate('busy.files'));
    try {
      const other = picked.find((file) => !file.name.toLowerCase().endsWith('.zip'));
      if (other) throw new Error(translate('importedConversations.notZip', { name: other.name }));

      const { files } = await uploadFiles(FOLDER, picked);
      for (const name of files) {
        await requestCommand(`ontobdc run --capability ${IMPORT_CAPABILITY} --zip-file ${quoted(`./${FOLDER}/${name}`)}`, SOURCE);
      }
      if (files.length === 0) return;
      await requestCommand(CONTAINER_REFRESH_COMMAND, SOURCE);
      await requestCommand(CONTAINER_ENTITY_COMMAND, SOURCE);
    } catch (error) {
      eventBus.publish('presentation.exception.listener.raised', SOURCE, { message: failureMessage(error) });
    } finally {
      done();
    }
  }
}
