from pathlib import Path
from typing import Any, ClassVar, Dict, List

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_chat import WhatsappChat
from ontobdc.social.adapter.whatsapp_export import WhatsappExport
from ontobdc.social.adapter.whatsapp_participants import WhatsappParticipants
from ontobdc.social.adapter.whatsapp_people import WhatsappPeople
from ontobdc.social.plugin.machine.whatsapp_import.etl import WhatsappImportEtlEvent
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class ParticipantsIdentifiedCapability(TransactionCapability):
    """
    Takes the participants of the conversation from its messages, one for each telephone, and says which of them are
    already people of the container, by the telephone, in the people of every dataset of the container that holds them.
    The telephone is the key: an author that is a name is not a participant, and the messages that have one are only
    counted. Nothing is written but what the state leaves in its ETL file.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "participants_identified"
        ),
        version="1.0.0",
        name="Participants Identified",
        description="Take the participants of the conversation, one for each telephone, and find the ones that are already people of the container.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "participant", "person", "import"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The participants of the conversation were identified."},
            "debug_entry": {"en": "Identifying the participants of the conversation."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"
    ENCODING: ClassVar[str] = "utf-8"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.PARTICIPANTS_IDENTIFIED.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.PARTICIPANTS_IDENTIFIED.description(lang)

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
        participants: List[Dict[str, Any]] = [
            {**participant, "person_uri": None if participant["person"] is None else WhatsappPeople.uri(participant["person"])}
            for participant in WhatsappParticipants.identified(container_path, WhatsappParticipants.of(messages))
        ]

        return {
            "resulting_state": WhatsappImportProcessState.PARTICIPANTS_IDENTIFIED,
            "participants": participants,
            "registered": sum(1 for participant in participants if participant["person"] is not None),
            "not_registered": sum(1 for participant in participants if participant["person"] is None),
            "messages_without_telephone": WhatsappParticipants.without_telephone(messages),
        }
