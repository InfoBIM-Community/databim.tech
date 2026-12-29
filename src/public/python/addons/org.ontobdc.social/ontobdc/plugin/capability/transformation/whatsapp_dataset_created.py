from pathlib import Path
from typing import Any, ClassVar, Dict, Optional

from brasidatacenter.tool.adapter.ontobdc_entity_mapping import ontobdc_directory
from rdflib import Graph, Literal, URIRef
from rdflib.namespace import RDF

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.container.plugin.check.is_dataset_structure_valid.hotfix import (
    main as make_dataset_structure,
)
from ontobdc.container.plugin.machine.dataset_create.machine import (
    DatasetCreateStateTransitionHandler,
)
from ontobdc.container.plugin.machine.entity_write.machine import EntityWriteRequest
from ontobdc.container.plugin.machine.entity_write.state import EntityWriteProcessState
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.slug import TitleSlug
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class WhatsappDatasetCreatedCapability(TransactionCapability):
    """
    Creates the dataset of the container that holds the conversations of WhatsApp, named after the facade of
    the type. It does what ``DatasetFoundCapability`` of the container does when it creates a dataset, with one
    difference: the name comes from the facade the Social addon publishes, in its own ontology, because the
    ontobdc looks for the facade of a type only among the ontologies of brasidatacenter, and finds none for this one.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "whatsapp_dataset_created"
        ),
        version="1.0.0",
        name="WhatsApp Dataset Created",
        description="Create the dataset of the container that holds the conversations of WhatsApp.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "dataset", "write"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The dataset of the conversations of WhatsApp was created."},
            "debug_entry": {"en": "Creating the dataset of the conversations of WhatsApp."},
        },
    )

    DATASET_TITLE_KEY: ClassVar[str] = "dataset_title"
    # The ontology of the addon is beside the ``ontobdc`` folder that holds this capability.
    ONTOLOGY_FILE: ClassVar[Path] = Path("ontology") / "individual" / "whatsapp.ttl"
    FACADE_TYPE: ClassVar[URIRef] = URIRef("http://datacenter.app.br/ontology/tool/ontobdc/facade/ns.ttl#DataEntityFacade")
    FACADE_OF: ClassVar[URIRef] = URIRef("http://datacenter.app.br/ontology/tool/ontobdc/facade/ns.ttl#isFacadeOf")
    NAME: ClassVar[URIRef] = URIRef("http://schema.org/name")

    def label(self, lang: str = "en") -> str:
        return self.metadata.name

    def description(self, lang: str = "en") -> str:
        return self.metadata.description

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        container_path: Path = EntityWriteRequest.container_path(context)
        entity_iri: str = EntityWriteRequest.entity_iri(context)
        name: str = self._facade_name(entity_iri)

        dataset_path: Path = container_path / TitleSlug.of(name)
        if dataset_path.exists():
            raise FileExistsError(
                f"{dataset_path} exists but is not a dataset that holds <{entity_iri}>."
            )

        context.set_parameter_value(EntityWriteRequest.DATASET_PATH_KEY, str(dataset_path))
        context.set_parameter_value(self.DATASET_TITLE_KEY, name)
        DatasetCreateStateTransitionHandler(context).execute()
        if make_dataset_structure(dataset_path=str(dataset_path)) != 0:
            raise RuntimeError(
                f"Failed to make the structure of the dataset at {dataset_path}."
            )

        return {
            "resulting_state": WhatsappImportProcessState.WHATSAPP_DATASET_FOUND,
            "dataset_path": str(dataset_path),
            "created": True,
        }

    def _facade_name(self, entity_iri: str) -> str:
        """The name, in English, that the facade of the type gives it in the ontology of the addon."""
        ontology: Path = ontobdc_directory(Path(__file__)).parent / self.ONTOLOGY_FILE
        graph: Graph = Graph()
        graph.parse(str(ontology), format="turtle")

        facade: Any
        for facade in graph.subjects(RDF.type, self.FACADE_TYPE):
            if (facade, self.FACADE_OF, URIRef(entity_iri)) not in graph:
                continue

            name: Optional[str] = next(
                (
                    str(label)
                    for label in graph.objects(facade, self.NAME)
                    if isinstance(label, Literal) and label.language == "en"
                ),
                None,
            )
            if name is None:
                raise ValueError(f"The facade of <{entity_iri}> in {ontology} has no name in English.")

            return name

        raise LookupError(f"{ontology} publishes no facade of <{entity_iri}>.")
