import uuid
from pathlib import Path
from typing import Any, Dict, List

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.container.adapter.entity_facade import EntityFacadeLocator
from ontobdc.container.domain.model.entity_facade import EntityFacade
from ontobdc.container.domain.port.entity import EntityRepositoryPort
from ontobdc.container.plugin.machine.entity_write.machine import EntityWriteRequest
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset


class WhatsappRecord:
    """
    The record of a conversation exported from WhatsApp: the entity the conversation is, in the dataset of the records
    of WhatsApp, and the thread of comments that its messages are.

    The facade of the record is the one in the ontology the Social addon copies to the dataset.
    """

    @classmethod
    def facade(cls, dataset_path: Path) -> EntityFacade:
        """The facade of the record, from the ontology the state before copied to the dataset."""
        return EntityFacadeLocator.in_dataset(dataset_path, WhatsappDataset.record_type())

    @staticmethod
    def global_id(folder: str) -> str:
        """The global id of the record of the folder a ZIP was extracted to: the same one every time it is asked for."""
        return str(uuid.uuid5(uuid.NAMESPACE_URL, f"urn:ontobdc:whatsapp:conversation:{folder}"))

    @classmethod
    def write(cls, context: CliContextPort, dataset_path: Path, row: Dict[str, Any]) -> None:
        """
        Writes the row of the record in the data source of the dataset, which is made when it has none, with a column
        for each field of the facade. A record that is written again is replaced.
        """
        repository: EntityRepositoryPort = EntityWriteRequest.repository(context)
        if not repository.data_source_exists(dataset_path):
            repository.create_data_source(dataset_path)

        columns: List[str] = [field.identifier for field in cls.facade(dataset_path).fields]
        repository.add_columns(dataset_path, columns)
        repository.upsert_rows(dataset_path, [row])
