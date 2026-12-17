import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import type { FederatedElement } from '@/addon/org.infobim/ddock/domain/model/federated-element';
import '@/addon/org.infobim/ddock/domain/model/event';

const MESSAGE_SENT = 'presentation.assistant.message.sent';
type MessageSent = AppEventMap[typeof MESSAGE_SENT];
const SOURCE = 'org_infobim_on_assistant_message_element_open';

/** A GlobalId of IFC: 22 characters of the alphabet of its encoding, with letters and digits both (a word of that length is not one). */
const GLOBAL_ID = '(?=[0-9A-Za-z_$]*\\d)(?=[0-9A-Za-z_$]*[A-Za-z])[0-9A-Za-z_$]{22}';

/**
 * The GlobalId an opening message names, as "abrir parede 0Yvh…", "mostrar elemento 0Yvh…", "abrir ifc 0Yvh…" or "abrir 0Yvh… do ifc":
 * a verb of opening (the ones the assistant opens entities with), what it is (one word, or none), the GlobalId and, after it, where
 * it is. The words are the ones of the language of the screen. None when the message is anything else.
 */
function globalIdOf(text: string): string | null {
  const verbs = translate('assistant.open.verbs');
  const articles = translate('element_open.articles');
  const tail = translate('element_open.tail');
  const pattern = new RegExp(`^\\s*(?:${verbs})\\s+(?:(?:${articles})\\s+)?(?:\\p{L}+\\s+)?(${GLOBAL_ID})(?:\\s+${tail})?\\s*[.!?]?\\s*$`, 'iu');
  return pattern.exec(text)?.[1] ?? null;
}

export class OnAssistantMessageElementOpen {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Opens, in its 3D tab, the element of the federation of the project that a message asks to open by its GlobalId, such as "abrir parede 0Yvh0YY_52Kv6otrq05vu8" or "mostrar 0Yvh0YY_52Kv6otrq05vu8 do ifc"; any other message is left to the other listeners.',
    arguments: [
      {
        listen: [MESSAGE_SENT],
        valued: false,
        description: 'The person wrote a message to the assistant.',
        type: 'str',
      },
    ],
  };

  constructor(private readonly event: AppEvent) {}

  /** Whether the message asks to open an element by its GlobalId. */
  static accepts(event: AppEvent): boolean {
    const message = event.payload as MessageSent | undefined;
    return message !== undefined && globalIdOf(message.text) !== null;
  }

  /** Looks the element up in the federation and opens it as a click on it in the Data Environment does; says so when the federation does not have it. */
  async run(): Promise<void> {
    const message = this.event.payload as MessageSent | undefined;
    const guid = message ? globalIdOf(message.text) : null;
    if (guid === null) return;
    const id = crypto.randomUUID();
    eventBus.publish('presentation.assistant.thinking.started', SOURCE, { id });
    try {
      const result = await requestCommand('infobim project --federated', SOURCE);
      const elements = (result.stdout as unknown as { content?: { elements?: FederatedElement[] } } | null)?.content?.elements;
      if (!Array.isArray(elements)) throw new Error('The listing of the federated elements carries no elements.');
      const element = elements.find((candidate) => candidate.guid === guid);
      if (!element) {
        eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: translate('element_open.missing', { guid }), failed: true });
        return;
      }
      eventBus.publish('presentation.federation.element.clicked', SOURCE, { guid: element.guid, name: element.name, ifcClass: element.ifc_class, file: element.file });
      eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: translate('element_open.opened', { name: element.name ?? guid, ifcClass: element.ifc_class }) });
    } catch (error) {
      eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text: translate('element_open.failed', { guid, message: failureMessage(error) }), failed: true });
    } finally {
      eventBus.publish('presentation.assistant.thinking.finished', SOURCE, { id });
    }
  }
}
