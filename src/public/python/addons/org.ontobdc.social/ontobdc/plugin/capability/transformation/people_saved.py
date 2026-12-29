from pathlib import Path
from typing import Any, ClassVar, Dict, List

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.container.adapter.entity_creation import EntityCreation
from ontobdc.container.adapter.entity_facade import EntityFacadeLocator
from ontobdc.container.adapter.entity_repository import ContainerEntityRepository
from ontobdc.container.adapter.entity_store import ContainerEntityStore
from ontobdc.container.domain.model.entity_facade import EntityFacade
from ontobdc.container.domain.port.entity import EntityRepositoryPort
from ontobdc.container.plugin.machine.entity_write.machine import EntityWriteRequest
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.entity_write import EntityWrite
from ontobdc.social.adapter.whatsapp_people import WhatsappPeople
from ontobdc.social.plugin.machine.whatsapp_import.etl import WhatsappImportEtlEvent
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class PeopleSavedCapability(TransactionCapability):
    """
    Saves the people of the conversation in the container, by the telephone: the participant that is not a person of
    the container becomes one, and the one that already is gets the names it was written with, that the person did not
    have, as alternative names. The name of a person that exists is never changed.

    A participant with no name at all (it was written only as a number) is not made a person here: a person has to
    have a name, and the number is not one. Its telephone is given in the result (``without_name``), for the state that
    follows, which is the one that makes a person named by the number.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "people_saved"
        ),
        version="1.0.0",
        name="People Saved",
        description="Make the participants that are not people of the container people, and give the ones that are the names they were written with as alternative names.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "person", "entity", "write"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The people of the conversation were saved."},
            "debug_entry": {"en": "Saving the people of the conversation."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.PEOPLE_SAVED.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.PEOPLE_SAVED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        WhatsappImportRequest.zip_file(context)
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        identified: Dict[str, Any] = WhatsappImportEtlEvent.read(
            container_path,
            str(RequiredParameter.of(context, "procedure_iri")),
            WhatsappImportProcessState.PARTICIPANTS_IDENTIFIED,
        )
        person_iri: str = WhatsappPeople.person_iri()
        facade: EntityFacade = EntityFacadeLocator.of(person_iri)
        ContainerEntityRepository.provide(context)
        repository: EntityRepositoryPort = EntityWriteRequest.repository(context)
        store: ContainerEntityStore = ContainerEntityStore(repository, container_path)

        records: List[Dict[str, Any]] = []
        created: List[Dict[str, Any]] = []
        updated: List[Dict[str, Any]] = []
        without_name: List[Dict[str, str]] = []
        participant: Dict[str, Any]
        for participant in identified["participants"]:
            if participant["person"] is not None:
                added: List[str] = self._add_alternative_names(store, participant["person"], participant)
                if added:
                    updated.append(
                        {
                            "global_id": participant["person"],
                            "uri": WhatsappPeople.uri(participant["person"]),
                            "alternative_names_added": added,
                        }
                    )
                continue

            if participant["name"] is None:
                without_name.append({"telephone": WhatsappPeople.written(participant)})
                continue

            record: Dict[str, Any] = WhatsappPeople.record(
                facade, participant["name"], WhatsappPeople.written(participant), participant["alternative_names"]
            )
            records.append(record)
            created.append(
                {
                    "global_id": str(record[EntityCreation.IDENTIFIER_FIELD]),
                    "uri": WhatsappPeople.uri(str(record[EntityCreation.IDENTIFIER_FIELD])),
                    "name": participant["name"],
                    "telephone": WhatsappPeople.written(participant),
                    "alternative_names": participant["alternative_names"],
                }
            )

        if records:
            EntityWrite.write(context, person_iri, records)

        return {
            "resulting_state": WhatsappImportProcessState.PEOPLE_SAVED,
            "created": created,
            "updated": updated,
            "without_name": without_name,
        }

    @classmethod
    def _add_alternative_names(
        cls, store: ContainerEntityStore, global_id: str, participant: Dict[str, Any]
    ) -> List[str]:
        """Gives the person the names the participant was written with that it does not have, and tells which."""
        _, row, _ = store.locate(global_id)
        field: str = WhatsappPeople.ALTERNATIVE_NAMES_FIELD
        known: List[str] = [name for name in row.get(field, "").split(WhatsappPeople.SEPARATOR) if name]
        added: List[str] = [
            name
            for name in participant["alternative_names"]
            if name not in known and name != row.get(WhatsappPeople.NAME_FIELD)
        ]
        if added:
            store.update(global_id, {field: WhatsappPeople.SEPARATOR.join([*known, *added])})

        return added
