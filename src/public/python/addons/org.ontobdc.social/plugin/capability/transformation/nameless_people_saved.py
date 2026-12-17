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
from ontobdc.social.adapter.entity_write import EntityWrite
from ontobdc.social.adapter.whatsapp_people import WhatsappPeople
from ontobdc.social.plugin.machine.whatsapp_import.etl import WhatsappImportEtlEvent
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class NamelessPeopleSavedCapability(TransactionCapability):
    """
    Makes a person of each participant that was written only as a number, which the state before did not make one
    because a person has to have a name: the person is named by the number, as it was written, which is also its
    telephone. It is the number that says who the participant is, so the person can be told by it the next time.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "nameless_people_saved"
        ),
        version="1.0.0",
        name="Nameless People Saved",
        description="Make a person, named by its number, of each participant that was written only as a number.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "person", "entity", "write"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The people with no name were saved, named by their numbers."},
            "debug_entry": {"en": "Saving the people with no name."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.NAMELESS_PEOPLE_SAVED.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.NAMELESS_PEOPLE_SAVED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        WhatsappImportRequest.zip_file(context)
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        saved: Dict[str, Any] = WhatsappImportEtlEvent.read(
            container_path,
            str(RequiredParameter.of(context, "procedure_iri")),
            WhatsappImportProcessState.PEOPLE_SAVED,
        )

        person_iri: str = WhatsappPeople.person_iri()
        facade: EntityFacade = EntityFacadeLocator.of(person_iri)
        records: List[Dict[str, Any]] = [
            WhatsappPeople.record(facade, nameless["telephone"], nameless["telephone"], [])
            for nameless in saved["without_name"]
        ]
        if records:
            ContainerEntityRepository.provide(context)
            EntityWrite.write(context, person_iri, records)

        return {
            "resulting_state": WhatsappImportProcessState.NAMELESS_PEOPLE_SAVED,
            "created": [
                {
                    "global_id": str(record[EntityCreation.IDENTIFIER_FIELD]),
                    "uri": WhatsappPeople.uri(str(record[EntityCreation.IDENTIFIER_FIELD])),
                    "name": record[WhatsappPeople.NAME_FIELD],
                    "telephone": record[WhatsappPeople.TELEPHONE_FIELD],
                }
                for record in records
            ],
        }
