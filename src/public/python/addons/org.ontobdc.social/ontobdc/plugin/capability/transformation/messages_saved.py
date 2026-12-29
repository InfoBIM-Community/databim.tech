import uuid
from pathlib import Path
from typing import Any, ClassVar, Dict, List

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset
from ontobdc.social.adapter.whatsapp_hashes import WhatsappHashes
from ontobdc.social.adapter.whatsapp_people import WhatsappPeople
from ontobdc.social.plugin.machine.whatsapp_import.etl import WhatsappImportEtlEvent
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class MessagesSavedCapability(TransactionCapability):
    """
    Writes the new messages of the conversation, the ones the state before it found, as the comments of the record of
    it, in the order of the text, each with the moment it was sent and, as its author, the URI of the person that wrote
    it, and the hash of the message as a property of the comment, which is what tells that the message is saved. A message with no author has none; one whose author the export left empty is the unknown user's.

    The thread is written whole, with the ids of the comments made of the id of the record and the place of the message,
    so that writing it again gives the same thread.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "messages_saved"
        ),
        version="1.0.0",
        name="Messages Saved",
        description="Write the messages of the conversation as the comments of its record, each pointing to the person that wrote it.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "conversation", "comment", "write"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The messages of the conversation were saved as comments."},
            "debug_entry": {"en": "Saving the messages of the conversation."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.MESSAGES_SAVED.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.MESSAGES_SAVED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        WhatsappImportRequest.zip_file(context)
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        procedure_iri: str = str(RequiredParameter.of(context, "procedure_iri"))
        conversation: Dict[str, Any] = WhatsappImportEtlEvent.read(
            container_path, procedure_iri, WhatsappImportProcessState.CONVERSATION_SAVED
        )
        found: Dict[str, Any] = WhatsappImportEtlEvent.read(
            container_path, procedure_iri, WhatsappImportProcessState.NEW_MESSAGES_FOUND
        )

        record: str = str(conversation["global_id"])
        comments: List[Dict[str, Any]] = []
        index: int
        message: Dict[str, Any]
        for index, message in enumerate(found["new_messages"]):
            comment: Dict[str, Any] = {
                "global_id": str(uuid.uuid5(uuid.NAMESPACE_URL, f"urn:ontobdc:whatsapp:comment:{record}:{index}")),
                "text": message["text"],
                "created_at": message["created_at"],
                "properties": {WhatsappHashes.predicate(): message["hash"]},
            }
            if message["person"] is not None:
                comment["author"] = WhatsappPeople.uri(str(message["person"]))
            comments.append(comment)

        thread: CommentThread = WhatsappDataset.thread(container_path, record)
        thread.write_all(comments)

        return {
            "resulting_state": WhatsappImportProcessState.MESSAGES_SAVED,
            "thread": thread.path.relative_to(container_path).as_posix(),
            "comments": len(comments),
            "with_author": sum(
                1
                for comment in comments
                if "author" in comment and comment["author"] != WhatsappPeople.uri(WhatsappPeople.UNKNOWN_ID)
            ),
            "unknown_author": sum(
                1 for comment in comments if comment.get("author") == WhatsappPeople.uri(WhatsappPeople.UNKNOWN_ID)
            ),
            "already_saved": found["already_saved"],
        }
