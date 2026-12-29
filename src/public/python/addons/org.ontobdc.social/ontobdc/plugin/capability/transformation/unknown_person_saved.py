from pathlib import Path
from typing import Any, ClassVar, Dict, List

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.container.adapter.entity_creation import EntityCreation
from ontobdc.container.adapter.entity_facade import EntityFacadeLocator
from ontobdc.container.adapter.entity_repository import ContainerEntityRepository
from ontobdc.container.domain.model.entity_facade import EntityFacade
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_chat import WhatsappChat
from ontobdc.social.adapter.whatsapp_export import WhatsappExport
from ontobdc.social.adapter.entity_write import EntityWrite
from ontobdc.social.adapter.whatsapp_people import WhatsappPeople
from ontobdc.social.plugin.machine.whatsapp_import.etl import WhatsappImportEtlEvent
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class UnknownPersonSavedCapability(TransactionCapability):
    """
    Makes the unknown user, the person the messages that have no author are tied to. It is one person for every
    container, with the global id (and so the URI) that ``WhatsappPeople.UNKNOWN_ID`` fixes, made when the conversation
    has a message with no author and the container does not have it yet.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "unknown_person_saved"
        ),
        version="1.0.0",
        name="Unknown Person Saved",
        description="Make the unknown user, with a fixed id, that the messages with no author are tied to.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "person", "entity", "write"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The unknown user was saved."},
            "debug_entry": {"en": "Saving the unknown user."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"
    ENCODING: ClassVar[str] = "utf-8"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.UNKNOWN_PERSON_SAVED.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.UNKNOWN_PERSON_SAVED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        WhatsappImportRequest.zip_file(context)
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        extracted: Dict[str, Any] = WhatsappImportEtlEvent.read(
            container_path,
            str(RequiredParameter.of(context, "procedure_iri")),
            WhatsappImportProcessState.ZIP_FILE_EXTRACTED,
        )
        chat_file: Path = WhatsappExport.chat_file(container_path / str(extracted["directory"]))
        messages: List[Dict[str, Any]] = WhatsappChat.messages(chat_file.read_text(encoding=self.ENCODING))
        empty_author: int = sum(1 for message in messages if message["author"] == WhatsappChat.EMPTY_AUTHOR)

        created: bool = False
        if empty_author > 0 and not WhatsappPeople.exists(container_path, WhatsappPeople.UNKNOWN_ID):
            person_iri: str = WhatsappPeople.person_iri()
            facade: EntityFacade = EntityFacadeLocator.of(person_iri)
            record: Dict[str, Any] = WhatsappPeople.record(facade, WhatsappPeople.UNKNOWN_NAME, None, [])
            record[EntityCreation.IDENTIFIER_FIELD] = WhatsappPeople.UNKNOWN_ID
            ContainerEntityRepository.provide(context)
            EntityWrite.write(context, person_iri, [record])
            created = True

        return {
            "resulting_state": WhatsappImportProcessState.UNKNOWN_PERSON_SAVED,
            "global_id": WhatsappPeople.UNKNOWN_ID,
            "uri": WhatsappPeople.uri(WhatsappPeople.UNKNOWN_ID),
            "empty_author": empty_author,
            "created": created,
        }
