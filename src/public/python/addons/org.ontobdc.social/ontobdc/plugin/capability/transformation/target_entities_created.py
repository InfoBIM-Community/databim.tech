from pathlib import Path
from typing import Any, ClassVar, Dict, List

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.container.adapter.container_triple import ContainerTriple
from ontobdc.container.adapter.entity_creation import EntityCreation
from ontobdc.container.adapter.entity_facade import EntityFacadeLocator
from ontobdc.container.adapter.entity_repository import ContainerEntityRepository
from ontobdc.container.domain.model.entity_facade import EntityFacade
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.entity_write import EntityWrite
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset
from ontobdc.social.adapter.whatsapp_hardcoded_definitions import WhatsappHardcodedDefinitions
from ontobdc.social.adapter.whatsapp_related_entities import WhatsappRelatedEntities
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.etl import SuggestWhatsAppConversationEtlEvent
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.request import SuggestWhatsAppConversationRequest
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.state import SuggestWhatsAppConversationProcessState


class TargetEntitiesCreatedCapability(TransactionCapability):
    """
    Creates the entities the last message determines that do not exist yet. Each target is the type of an entity: it exists
    when the conversation is already related to an entity of that type (``obdc:relatedEntity``, in the ``payload/triple`` of
    its dataset). A new one is made of the values the hard-coded definition of its type gives (WhatsappHardcodedDefinitions) and of every field the facade requires, with the value the facade gives it, and the
    conversation is then related to it. When the facade requires a field it gives no value for, nothing is created and the
    result lists the fields that are missing. With no targets, nothing is done.

    Each target leaves its entry in the ETL file: the type, what the entity was made of, its IRI when it exists or was
    created and, when it could not be created, the fields that are missing.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "target_entities_created"
        ),
        version="1.0.0",
        name="Target Entities Created",
        description="Create the entities the last message determines that the conversation is not related to yet.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "conversation", "suggestion", "entity"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The entities the last message determines were created."},
            "debug_entry": {"en": "Creating the entities the last message determines."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"

    def label(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.TARGET_ENTITIES_CREATED.label(lang)

    def description(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.TARGET_ENTITIES_CREATED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        conversation: str = SuggestWhatsAppConversationRequest.conversation(context)
        found: Dict[str, Any] = SuggestWhatsAppConversationEtlEvent.read(
            container_path,
            str(CommentThread.entity_iri(conversation)),
            SuggestWhatsAppConversationProcessState.LAST_MESSAGE_TARGETS_FOUND,
        )
        entities: List[Dict[str, Any]] = []
        result: Dict[str, Any] = {
            "resulting_state": SuggestWhatsAppConversationProcessState.TARGET_ENTITIES_CREATED,
            "entities": entities,
        }
        if not found["targets"]:
            return result

        thread: CommentThread = WhatsappDataset.thread(container_path, conversation)
        related: List[str] = WhatsappRelatedEntities.of(thread)
        comments: List[Dict[str, Any]] = thread.comments()
        target: str
        for target in found["targets"]:
            entity_type: str = ContainerTriple.resolve(thread.path, str(target))
            existing: List[str] = WhatsappRelatedEntities.of_type(container_path, related, entity_type)
            if existing:
                entities.append({"type": entity_type, "iri": existing[0], "created": False})
                continue

            entities.append(self._create(context, container_path, thread, entity_type, comments))

        return result

    @staticmethod
    def _create(
        context: CliContextPort,
        container_path: Path,
        thread: CommentThread,
        entity_type: str,
        comments: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        facade: EntityFacade = EntityFacadeLocator.of(entity_type)
        record: Dict[str, Any] = EntityCreation.record(
            facade, WhatsappHardcodedDefinitions.given(container_path, entity_type, comments)
        )
        missing: List[str] = EntityCreation.missing(facade, record)
        if missing:
            return {"type": entity_type, "record": record, "created": False, "missing_fields": missing}

        ContainerEntityRepository.provide(context)
        EntityWrite.write(context, entity_type, [record])
        iri: str = str(CommentThread.entity_iri(str(record[EntityCreation.IDENTIFIER_FIELD])))
        WhatsappRelatedEntities.add(thread, iri)

        return {"type": entity_type, "record": record, "created": True, "iri": iri}
