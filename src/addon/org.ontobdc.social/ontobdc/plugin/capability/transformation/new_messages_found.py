from pathlib import Path
from typing import Any, ClassVar, Dict, List, Optional, Set

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_chat import WhatsappChat
from ontobdc.social.adapter.whatsapp_export import WhatsappExport
from ontobdc.social.adapter.whatsapp_hashes import WhatsappHashes
from ontobdc.social.adapter.whatsapp_people import WhatsappPeople
from ontobdc.social.plugin.machine.whatsapp_import.etl import WhatsappImportEtlEvent
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class NewMessagesFoundCapability(TransactionCapability):
    """
    Finds the messages that are not saved yet. Each message of the conversation gets a hash, made of its moment in
    seconds, the person that wrote it (the unknown user, for an author the export left empty; nobody, for a message with no author) and its text, and the ones whose hash is already saved in a conversation of any
    container are taken out of the list. What is left is what the import saves.

    A conversation whose messages are all saved already is an error: there is nothing to import.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "new_messages_found"
        ),
        version="1.0.0",
        name="New Messages Found",
        description="Hash each message and take out of the list the ones already saved in any container.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "conversation", "message", "hash"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The new messages of the conversation were found."},
            "debug_entry": {"en": "Looking for the messages that are not saved yet."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"
    ENCODING: ClassVar[str] = "utf-8"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.NEW_MESSAGES_FOUND.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.NEW_MESSAGES_FOUND.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        WhatsappImportRequest.zip_file(context)
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        procedure_iri: str = str(RequiredParameter.of(context, "procedure_iri"))
        extracted: Dict[str, Any] = WhatsappImportEtlEvent.read(
            container_path, procedure_iri, WhatsappImportProcessState.ZIP_FILE_EXTRACTED
        )
        chat_file: Path = WhatsappExport.chat_file(container_path / str(extracted["directory"]))
        messages: List[Dict[str, Optional[str]]] = WhatsappChat.messages(chat_file.read_text(encoding=self.ENCODING))

        saved: Set[str] = WhatsappHashes.saved()
        people: Dict[str, str] = {}
        new: List[Dict[str, Any]] = []
        message: Dict[str, Optional[str]]
        for message in messages:
            author: Optional[str] = message["author"]
            person: Optional[str] = None
            if author == WhatsappChat.EMPTY_AUTHOR:
                # The messages whose author the export left empty are the unknown user's, made by the state before.
                person = WhatsappPeople.UNKNOWN_ID
            elif author is not None:
                if author not in people:
                    people[author] = WhatsappPeople.of_author(container_path, author)
                person = people[author]

            digest: str = WhatsappHashes.of(str(message["created_at"]), person, str(message["text"]))
            if digest not in saved:
                new.append(
                    {
                        "hash": digest,
                        "created_at": message["created_at"],
                        "person": person,
                        "text": message["text"],
                    }
                )

        if not new:
            raise ValueError(
                f"All the {len(messages)} messages of {chat_file.name} are already saved in a container: "
                "there is nothing to import."
            )

        return {
            "resulting_state": WhatsappImportProcessState.NEW_MESSAGES_FOUND,
            "messages": len(messages),
            "new": len(new),
            "already_saved": len(messages) - len(new),
            "new_messages": new,
        }
