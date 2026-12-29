from pathlib import Path
from typing import Any, ClassVar, Dict, List, Optional

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.container.plugin.machine.entity_write.machine import EntityWriteRequest
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset
from ontobdc.social.plugin.capability.transformation.whatsapp_dataset_created import WhatsappDatasetCreatedCapability
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class WhatsappDatasetFoundCapability(TransactionCapability):
    """
    Finds the dataset of the container that holds the conversations of WhatsApp: the first of the datasets the
    container registers that holds entities of the type WhatsApp conversation. The type is all it takes:
    a dataset that holds entities of it is the dataset of WhatsApp. When the container has none, one is created,
    named after the facade of the type, by the capability of the addon that creates it.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "whatsapp_dataset_found"
        ),
        version="1.0.0",
        name="WhatsApp Dataset Found",
        description="Find the first dataset of the container that holds conversations of WhatsApp, or create it.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "dataset", "import"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The dataset of the conversations of WhatsApp was found."},
            "debug_entry": {"en": "Looking for the dataset of the conversations of WhatsApp."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"
    DATASET_TITLE_KEY: ClassVar[str] = "dataset_title"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.WHATSAPP_DATASET_FOUND.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.WHATSAPP_DATASET_FOUND.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()

        record_type: str = WhatsappDataset.record_type()
        dataset_path: Optional[Path] = WhatsappDataset.find(container_path)
        created: bool = dataset_path is None
        if dataset_path is None:
            dataset_path = self._create(context, container_path, record_type)

        return {
            "resulting_state": WhatsappImportProcessState.WHATSAPP_DATASET_FOUND,
            "dataset": dataset_path.relative_to(container_path).as_posix(),
            "created": created,
        }

    def _create(self, context: CliContextPort, container_path: Path, record_type: str) -> Path:
        """
        Creates the dataset of the records of WhatsApp, with the parameters the creation reads, and takes back the
        ones it added. The path of the container is the one the context already has, and stays: the machine reads
        it after this.
        """
        keys: List[str] = [
            EntityWriteRequest.ENTITY_IRI_KEY,
            EntityWriteRequest.DATASET_PATH_KEY,
            self.DATASET_TITLE_KEY,
        ]
        context.set_parameter_value(EntityWriteRequest.ENTITY_IRI_KEY, record_type)
        try:
            made: Dict[str, Any] = WhatsappDatasetCreatedCapability().execute(context)
            return Path(made["dataset_path"]).resolve()
        finally:
            key: str
            for key in keys:
                context.delete_parameter(key)
