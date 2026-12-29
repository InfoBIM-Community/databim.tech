import json
import os
import uuid
from pathlib import Path
from typing import Any, ClassVar, Dict, List, Set

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.container.adapter.entity_facade import EntityFacadeLocator
from ontobdc.container.domain.model.entity_facade import EntityFacade
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_chat import WhatsappChat
from ontobdc.social.adapter.whatsapp_export import WhatsappExport
from ontobdc.social.plugin.machine.whatsapp_import.etl import WhatsappImportEtlEvent
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class MessagesJsonWrittenCapability(TransactionCapability):
    """
    Reads the messages of the text file of the conversation and writes them as JSON, beside the folder the ZIP was
    extracted to: ``<dataset>/<moment>_<name of the ZIP file>.json``, a list with an object for each
    message, in order.

    A message is a comment of the social ontology: its fields are the ones the facade of the comment publishes
    (``global_id``, ``text``, ``author``, ``created_at``), and a message that has none of a field does not have it. A
    field the facade does not publish, or one it requires that the message has not, is an error. The export does not
    say who a message answers, so ``reply_of`` is not given. The global id is made of the folder of the extraction
    and the place of the message in the text, so that reading the same text again gives the same ids.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "messages_json_written"
        ),
        version="1.0.0",
        name="Messages JSON Written",
        description="Read the messages of the text file of the conversation and write them as JSON, with the fields of a comment.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "conversation", "comment", "import"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The messages of the conversation were written as JSON."},
            "debug_entry": {"en": "Reading the messages of the conversation."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"
    COMMENT_TYPE: ClassVar[str] = "http://datacenter.app.br/ontology/domain/social/taxonomy/type.ttl#Comment"
    ENCODING: ClassVar[str] = "utf-8"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.MESSAGES_JSON_WRITTEN.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.MESSAGES_JSON_WRITTEN.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        WhatsappImportRequest.zip_file(context)
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        extracted: Dict[str, Any] = WhatsappImportEtlEvent.read(
            container_path,
            str(RequiredParameter.of(context, "procedure_iri")),
            WhatsappImportProcessState.ZIP_FILE_EXTRACTED,
        )
        directory: Path = container_path / str(extracted["directory"])
        chat_file: Path = WhatsappExport.chat_file(directory)

        facade: EntityFacade = EntityFacadeLocator.of(self.COMMENT_TYPE)
        records: List[Dict[str, str]] = [
            self._record(facade, directory.name, index, message)
            for index, message in enumerate(WhatsappChat.messages(chat_file.read_text(encoding=self.ENCODING)))
        ]

        target: Path = directory.with_name(f"{directory.name}.json")
        temporary: Path = target.with_name(f"{target.name}.tmp")
        temporary.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding=self.ENCODING)
        os.replace(temporary, target)

        return {
            "resulting_state": WhatsappImportProcessState.MESSAGES_JSON_WRITTEN,
            "json": target.relative_to(container_path).as_posix(),
            "messages": len(records),
            "without_author": sum(1 for record in records if "author" not in record),
        }

    @classmethod
    def _record(cls, facade: EntityFacade, folder: str, index: int, message: Dict[str, Any]) -> Dict[str, str]:
        record: Dict[str, str] = {
            "global_id": str(uuid.uuid5(uuid.NAMESPACE_URL, f"urn:ontobdc:whatsapp:{folder}:{index}")),
            "text": message["text"],
            "created_at": message["created_at"],
        }
        if message["author"]:
            record["author"] = message["author"]

        published: Set[str] = {field.identifier for field in facade.fields}
        unknown: Set[str] = set(record) - published
        if unknown:
            raise ValueError(f"The facade of {facade.name} publishes no field {', '.join(sorted(unknown))}.")

        absent: Set[str] = {field.identifier for field in facade.fields if field.required} - set(record)
        if absent:
            raise ValueError(f"A message of the conversation has no {', '.join(sorted(absent))}, which the facade requires.")

        return record
