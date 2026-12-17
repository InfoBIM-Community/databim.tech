from pathlib import Path
from typing import Any, ClassVar, Dict

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.container.adapter.entity_listing import ContainerEntities
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.request import SuggestWhatsAppConversationRequest
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.state import SuggestWhatsAppConversationProcessState


class ConversationFoundCapability(TransactionCapability):
    """
    Finds the conversation the suggestion is for: the entity of the dataset of the conversations of WhatsApp of the
    container that has the global id the request gives.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "conversation_found"
        ),
        version="1.0.0",
        name="Conversation Found",
        description="Find the conversation of WhatsApp the suggestion is for, by its global id, in the container.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "conversation", "suggestion"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The conversation was found."},
            "debug_entry": {"en": "Finding the conversation."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"

    def label(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.CONVERSATION_FOUND.label(lang)

    def description(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.CONVERSATION_FOUND.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        global_id: str = SuggestWhatsAppConversationRequest.conversation(context)

        conversation_type: str = WhatsappDataset.record_type()
        dataset: Dict[str, Any]
        for dataset in ContainerEntities.of(container_path):
            if conversation_type not in dataset["entity_types"]:
                continue

            entity: Dict[str, Any]
            for entity in dataset["entities"]:
                if str(entity["global_id"]) == global_id:
                    return {
                        "resulting_state": SuggestWhatsAppConversationProcessState.CONVERSATION_FOUND,
                        "global_id": global_id,
                        "title": str(entity["name"]),
                        "dataset": dataset["path"],
                    }

        raise LookupError(f"The container {container_path} has no WhatsApp conversation with the global id {global_id}.")
