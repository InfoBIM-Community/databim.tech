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
from ontobdc.social.adapter.whatsapp_participants import WhatsappParticipants
from ontobdc.social.adapter.entity_write import EntityWrite
from ontobdc.social.adapter.whatsapp_people import WhatsappPeople
from ontobdc.social.plugin.machine.whatsapp_import.etl import WhatsappImportEtlEvent
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class NameOnlyAuthorsSavedCapability(TransactionCapability):
    """
    Takes the authors of the messages that are only a name, with no telephone, and ties each to a person of the container
    by the name: the person whose name is exactly the author's, in whichever dataset, or else a person made with that
    name and nothing else. The name has to be exactly the same: nothing is told to be the same by being alike.

    An author is a name written once however many times it wrote. When more than one person has the name, it is an error,
    not a choice. The result gives the global id and the URI of the person of each author.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "name_only_authors_saved"
        ),
        version="1.0.0",
        name="Name Only Authors Saved",
        description="Tie each author that is only a name to the person of the container that has exactly that name, or make a person with only the name.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "person", "entity", "write"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The authors that are only a name were tied to people."},
            "debug_entry": {"en": "Tying the authors that are only a name to people."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"
    ENCODING: ClassVar[str] = "utf-8"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.NAME_ONLY_AUTHORS_SAVED.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.NAME_ONLY_AUTHORS_SAVED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        WhatsappImportRequest.zip_file(context)
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        extracted: Dict[str, Any] = WhatsappImportEtlEvent.read(
            container_path,
            str(RequiredParameter.of(context, "procedure_iri")),
            WhatsappImportProcessState.ZIP_FILE_EXTRACTED,
        )
        chat_file: Path = WhatsappExport.chat_file(container_path / str(extracted["directory"]))
        names: List[str] = self._names(WhatsappChat.messages(chat_file.read_text(encoding=self.ENCODING)))

        person_iri: str = WhatsappPeople.person_iri()
        facade: EntityFacade = EntityFacadeLocator.of(person_iri)
        authors: List[Dict[str, Any]] = []
        records: List[Dict[str, Any]] = []
        name: str
        for name in names:
            matches: List[str] = WhatsappPeople.with_name(container_path, name)
            if len(matches) > 1:
                raise ValueError(f"The name {name} is the one of more than one person of the container: {', '.join(matches)}.")

            if matches:
                authors.append({"author": name, "person": matches[0], "uri": WhatsappPeople.uri(matches[0]), "created": False})
                continue

            record: Dict[str, Any] = WhatsappPeople.record(facade, name, None, [])
            records.append(record)
            global_id: str = str(record[EntityCreation.IDENTIFIER_FIELD])
            authors.append({"author": name, "person": global_id, "uri": WhatsappPeople.uri(global_id), "created": True})

        if records:
            ContainerEntityRepository.provide(context)
            EntityWrite.write(context, person_iri, records)

        return {
            "resulting_state": WhatsappImportProcessState.NAME_ONLY_AUTHORS_SAVED,
            "authors": authors,
            "tied": sum(1 for author in authors if not author["created"]),
            "created": sum(1 for author in authors if author["created"]),
        }

    @staticmethod
    def _names(messages: List[Dict[str, Any]]) -> List[str]:
        """The authors that are only a name, once each, in the order they first wrote."""
        names: List[str] = []
        message: Dict[str, Any]
        for message in messages:
            author: Any = message["author"]
            if not author or WhatsappParticipants.phone_of(author) is not None:
                continue

            if author.strip() not in names:
                names.append(author.strip())

        return names
