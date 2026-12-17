from pathlib import Path
from typing import Any, ClassVar, Dict, List

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.container.adapter.document_iri import ContainerDocumentIri
from ontobdc.container.adapter.entity_repository import ContainerEntityRepository
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset
from ontobdc.social.adapter.whatsapp_export import WhatsappExport
from ontobdc.social.adapter.whatsapp_record import WhatsappRecord
from ontobdc.social.plugin.machine.whatsapp_import.etl import WhatsappImportEtlEvent
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class ConversationSavedCapability(TransactionCapability):
    """
    Makes the conversation: the record of it, in the dataset of the records of WhatsApp, titled with the name of the ZIP
    file and with the attachments of the export (every file of it but the text of the conversation) as its related documents. The global
    id is made of the folder of the extraction, so that the same extraction is the same record.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "conversation_saved"
        ),
        version="1.0.0",
        name="Conversation Saved",
        description="Make the record of the conversation, in the dataset of the records of WhatsApp, with its attachments.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "conversation", "entity", "write"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The conversation was saved."},
            "debug_entry": {"en": "Saving the conversation."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"
    SEPARATOR: ClassVar[str] = "|"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.CONVERSATION_SAVED.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.CONVERSATION_SAVED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        zip_file: Path = WhatsappImportRequest.zip_file(context)
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        procedure_iri: str = str(RequiredParameter.of(context, "procedure_iri"))
        extracted: Dict[str, Any] = WhatsappImportEtlEvent.read(
            container_path, procedure_iri, WhatsappImportProcessState.ZIP_FILE_EXTRACTED
        )
        directory: Path = container_path / str(extracted["directory"])
        chat_file: Path = WhatsappExport.chat_file(directory)
        # The related documents are the attachments of the export: every file of it that is not the text of the conversation.
        documents: List[str] = [
            str(ContainerDocumentIri.of(container_path, file))
            for file in sorted(directory.rglob("*"))
            if file.is_file() and file != chat_file
        ]

        global_id: str = WhatsappRecord.global_id(directory.name)
        dataset_path: Path = WhatsappDataset.located(container_path)
        ContainerEntityRepository.provide(context)
        WhatsappRecord.write(
            context,
            dataset_path,
            {
                "global_id": global_id,
                "title": zip_file.stem,
                "related_documents": self.SEPARATOR.join(documents),
            },
        )

        return {
            "resulting_state": WhatsappImportProcessState.CONVERSATION_SAVED,
            "global_id": global_id,
            "uri": str(CommentThread.entity_iri(global_id)),
            "title": zip_file.stem,
            "dataset": dataset_path.relative_to(container_path).as_posix(),
            "related_documents": documents,
        }
