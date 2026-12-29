from pathlib import Path
from typing import Any, Dict, List, Optional

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.container.plugin.machine.entity_write.machine import (
    EntityWriteRequest,
    EntityWriteStateTransitionHandler,
)


class EntityWrite:
    """Writing new entities of a container, whatever their type."""

    @staticmethod
    def write(
        context: CliContextPort, entity_iri: str, records: List[Dict[str, Any]], dataset: Optional[Path] = None
    ) -> None:
        """
        Writes the new entities the way the command that creates an entity does, in the first dataset of the entity of the
        container, or in the dataset given. The path of the container is the one the context already has, and stays: the
        machine reads it after this.
        """
        keys: List[str] = [
            EntityWriteRequest.ENTITY_IRI_KEY,
            EntityWriteRequest.RECORDS_KEY,
            EntityWriteRequest.SOURCE_DOCUMENTS_KEY,
            EntityWriteRequest.DATASET_PATH_KEY,
            EntityWriteRequest.TARGET_DATASET_KEY,
        ]
        if dataset is not None:
            context.set_parameter_value(EntityWriteRequest.TARGET_DATASET_KEY, str(dataset))
        context.set_parameter_value(EntityWriteRequest.ENTITY_IRI_KEY, entity_iri)
        context.set_parameter_value(EntityWriteRequest.RECORDS_KEY, records)
        context.set_parameter_value(EntityWriteRequest.SOURCE_DOCUMENTS_KEY, [])
        try:
            EntityWriteStateTransitionHandler(context).execute()
        finally:
            key: str
            for key in keys:
                context.delete_parameter(key)
