from pathlib import Path
from typing import Any, ClassVar, Dict, List

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset
from ontobdc.social.adapter.whatsapp_owner import WhatsappOwner
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.etl import SuggestWhatsAppConversationEtlEvent
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.request import SuggestWhatsAppConversationRequest
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.state import SuggestWhatsAppConversationProcessState


class AccountOwnerAssignedCapability(TransactionCapability):
    """
    Goes through the messages of the conversation and makes the owner of the account the author of those written by a person
    that has the telephone of the owner or exactly its name.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "account_owner_assigned"
        ),
        version="1.0.0",
        name="Account Owner Assigned",
        description="Make the owner of the account the author of the messages of the conversation that have its telephone or exactly its name.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "conversation", "suggestion", "owner", "comment"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The owner of the account was assigned to its messages."},
            "debug_entry": {"en": "Assigning the owner of the account to its messages."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"

    def label(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_ASSIGNED.label(lang)

    def description(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_ASSIGNED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        conversation: str = SuggestWhatsAppConversationRequest.conversation(context)
        entity: str = str(CommentThread.entity_iri(conversation))
        found: Dict[str, Any] = SuggestWhatsAppConversationEtlEvent.read(
            container_path, entity, SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_FOUND
        )
        located: Dict[str, Any] = SuggestWhatsAppConversationEtlEvent.read(
            container_path, entity, SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_LOCATED
        )

        thread: CommentThread = WhatsappDataset.thread(container_path, conversation)
        comments: List[Dict[str, Any]] = thread.comments()
        assigned: Dict[str, str] = WhatsappOwner.assigned(
            container_path,
            str(located["owner"]),
            [str(name) for name in found["names"]],
            [str(telephone) for telephone in found["telephones"]],
            {str(comment["global_id"]): str(comment["author"]) for comment in comments if comment["author"]},
        )
        if assigned:
            thread.set_authors(assigned)

        return {
            "resulting_state": SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_ASSIGNED,
            "owner": str(located["owner"]),
            "uri": str(located["uri"]),
            "comments": len(comments),
            "assigned": len(assigned),
        }
