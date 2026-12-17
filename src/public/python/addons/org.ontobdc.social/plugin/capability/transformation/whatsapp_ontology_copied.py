import shutil
from pathlib import Path
from typing import Any, ClassVar, Dict

from brasidatacenter.tool.adapter.ontobdc_entity_mapping import ontobdc_directory

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class WhatsappOntologyCopiedCapability(TransactionCapability):
    """
    Copies the ontology of the addon, ``whatsapp.ttl``, to the ``ontology/resource`` of the dataset of the conversations
    of WhatsApp, where the facade of the conversation is found: the ontology that describes the entities of a dataset
    is kept with them. The file is copied every time, so the dataset has the ontology of the addon that imports into it.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "whatsapp_ontology_copied"
        ),
        version="1.0.0",
        name="WhatsApp Ontology Copied",
        description="Copy the ontology of the addon to the ontology/resource of the dataset of the conversations of WhatsApp.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "ontology", "dataset", "write"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The ontology of WhatsApp was copied to the dataset."},
            "debug_entry": {"en": "Copying the ontology of WhatsApp to the dataset."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"
    # The ontology of the addon is beside the ``ontobdc`` folder that holds this capability.
    ONTOLOGY_FILE: ClassVar[Path] = Path("ontology") / "individual" / "whatsapp.ttl"

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.WHATSAPP_ONTOLOGY_COPIED.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.WHATSAPP_ONTOLOGY_COPIED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        dataset_path: Path = WhatsappDataset.located(container_path)
        source: Path = ontobdc_directory(Path(__file__)).parent / self.ONTOLOGY_FILE
        if not source.is_file():
            raise FileNotFoundError(f"The ontology of the addon is not at {source}.")

        target: Path = dataset_path / WhatsappDataset.ONTOLOGY / source.name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)

        return {
            "resulting_state": WhatsappImportProcessState.WHATSAPP_ONTOLOGY_COPIED,
            "ontology": target.relative_to(container_path).as_posix(),
        }
