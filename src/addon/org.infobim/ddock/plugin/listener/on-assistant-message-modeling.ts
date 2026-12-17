import { splitCommandLine } from '@/ontobdc/shared/adapter/command-line';
import { eventBus, type AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import { suggestCommands } from '@/ontobdc/shared/adapter/intent-suggestions';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { describeModelingTerm } from '@/addon/org.infobim/ddock/adapter/modeling-lookup';

const MESSAGE_SENT = 'presentation.assistant.message.sent';
type MessageSent = AppEventMap[typeof MESSAGE_SENT];
const SOURCE = 'org_infobim_on_assistant_message_modeling';

/** The term a message asks the modelling of, read once: by the one that decides whether it takes the message, and then by the one that answers it. */
const terms = new WeakMap<AppEvent, Promise<string | null>>();

/**
 * The term the message asks the modelling of: the kind the message names, when the way of asking for a command it comes closest to is
 * the one that describes a kind (`ontobdc context --entity <kind> --describe`), as "modelagem de parede" or just "parede". None when
 * the message means any other command.
 */
function termOf(event: AppEvent): Promise<string | null> {
  const known = terms.get(event);
  if (known) return known;
  const message = event.payload as MessageSent | undefined;
  if (!message) throw new Error('The message to the assistant carries no text.');
  const read = (async (): Promise<string | null> => {
    if (message.text.trim() === '') return null;
    const answer = await suggestCommands(message.text);
    if (!answer.understood || answer.greeting) return null;
    const words = splitCommandLine(answer.suggestions[0]?.commandLine ?? '');
    return words[1] === 'context' && words[2] === '--entity' && words[4] === '--describe' && words.length === 5 ? words[3] : null;
  })();
  terms.set(event, read);
  return read;
}

export class OnAssistantMessageModeling {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Answers, with what the ontologies say about the kind a message names, the message that asks for its modelling, such as "modelagem de parede", "o que é uma porta" or the name of the kind alone; any other message is left to the other listeners.',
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

  /** Whether the message asks for the modelling of a term. */
  static async accepts(event: AppEvent): Promise<boolean> {
    return (await termOf(event)) !== null;
  }

  /**
   * The assistant is writing from the moment the message is read, which is what takes the time (what it means is worked out first), until
   * what it knows of the term is in the conversation.
   */
  async run(): Promise<void> {
    const id = crypto.randomUUID();
    eventBus.publish('presentation.assistant.thinking.started', SOURCE, { id });
    try {
      const term = await termOf(this.event);
      if (term === null) return;
      const { text } = await describeModelingTerm(term);
      eventBus.publish('presentation.assistant.reply.requested', SOURCE, { text });
    } finally {
      eventBus.publish('presentation.assistant.thinking.finished', SOURCE, { id });
    }
  }
}
