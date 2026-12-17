from pathlib import Path
from typing import Any, ClassVar, Dict, List

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset
from ontobdc.social.adapter.whatsapp_last_message import WhatsappLastMessage
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.etl import SuggestWhatsAppConversationEtlEvent
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.request import SuggestWhatsAppConversationRequest
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.state import SuggestWhatsAppConversationProcessState


class LastMessageTargetsFoundCapability(TransactionCapability):
    """
    Finds what the last message of the conversation determines, when the owner of the account did not write it and the
    conversation is individual (exactly two authors, the owner one of them): the entities that the triples beside the thread
    of the conversation, in the ``payload/triple`` of its dataset, give as the objects of ``lastMessageDetermines``. For any
    other conversation there is nothing to find.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "last_message_targets_found"
        ),
        version="1.0.0",
        name="Last Message Targets Found",
        description="Find the entities the last message of an individual conversation determines, when the owner did not write it.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "conversation", "suggestion", "message"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The entities the last message determines were looked for."},
            "debug_entry": {"en": "Looking for the entities the last message determines."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"

    def label(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.LAST_MESSAGE_TARGETS_FOUND.label(lang)

    def description(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.LAST_MESSAGE_TARGETS_FOUND.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        conversation: str = SuggestWhatsAppConversationRequest.conversation(context)
        located: Dict[str, Any] = SuggestWhatsAppConversationEtlEvent.read(
            container_path,
            str(CommentThread.entity_iri(conversation)),
            SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_ASSIGNED,
        )
        owner: str = str(located["uri"])

        thread: CommentThread = WhatsappDataset.thread(container_path, conversation)
        comments: List[Dict[str, Any]] = thread.comments()
        from_owner: bool = WhatsappLastMessage.written_by(comments, owner)
        individual: bool = WhatsappLastMessage.individual(comments, owner)
        targets: List[str] = [] if from_owner or not individual else WhatsappLastMessage.determined(thread)

        return {
            "resulting_state": SuggestWhatsAppConversationProcessState.LAST_MESSAGE_TARGETS_FOUND,
            "from_owner": from_owner,
            "individual": individual,
            "targets": targets,
        }
