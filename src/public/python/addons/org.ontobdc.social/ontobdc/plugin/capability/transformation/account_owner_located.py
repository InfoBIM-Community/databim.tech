from pathlib import Path
from typing import Any, ClassVar, Dict, List, Optional

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.container.adapter.entity_creation import EntityCreation
from ontobdc.container.adapter.entity_facade import EntityFacadeLocator
from ontobdc.container.adapter.entity_repository import ContainerEntityRepository
from ontobdc.container.domain.model.entity_facade import EntityFacade
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_owner import WhatsappOwner
from ontobdc.social.adapter.entity_write import EntityWrite
from ontobdc.social.adapter.whatsapp_people import WhatsappPeople
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.etl import SuggestWhatsAppConversationEtlEvent
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.request import SuggestWhatsAppConversationRequest
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.state import SuggestWhatsAppConversationProcessState


class AccountOwnerLocatedCapability(TransactionCapability):
    """
    Locates the person that owns the account of the conversation: the one that has the telephone of the owner, in
    whichever dataset of people of the container. When nobody has it, the owner is created, with its name and its
    telephone, in the dataset ``whatsapp_owner``.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "account_owner_located"
        ),
        version="1.0.0",
        name="Account Owner Located",
        description="Locate the owner of the account of the conversation among the people of the container, or create it in the dataset whatsapp_owner.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "conversation", "suggestion", "owner", "person"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The owner of the account was located."},
            "debug_entry": {"en": "Locating the owner of the account."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"

    def label(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_LOCATED.label(lang)

    def description(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_LOCATED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        conversation: str = SuggestWhatsAppConversationRequest.conversation(context)
        found: Dict[str, Any] = SuggestWhatsAppConversationEtlEvent.read(
            container_path,
            str(CommentThread.entity_iri(conversation)),
            SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_FOUND,
        )
        names: List[str] = [str(name) for name in found["names"]]
        telephones: List[str] = [str(telephone) for telephone in found["telephones"]]

        owner: Optional[str] = WhatsappOwner.locate(container_path, telephones)
        dataset: Optional[Path] = None
        created: bool = owner is None
        if owner is None:
            person_iri: str = WhatsappPeople.person_iri()
            facade: EntityFacade = EntityFacadeLocator.of(person_iri)
            record: Dict[str, Any] = WhatsappPeople.record(
                facade, names[0], WhatsappOwner.telephone(telephones[0]), names[1:]
            )
            dataset = WhatsappOwner.dataset(context, container_path, person_iri)
            ContainerEntityRepository.provide(context)
            EntityWrite.write(context, person_iri, [record], dataset)
            owner = str(record[EntityCreation.IDENTIFIER_FIELD])

        return {
            "resulting_state": SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_LOCATED,
            "owner": owner,
            "uri": WhatsappPeople.uri(owner),
            "created": created,
            "dataset": str(dataset) if dataset is not None else None,
        }
