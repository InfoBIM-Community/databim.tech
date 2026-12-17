from pathlib import Path
from typing import Any, ClassVar, Dict, List

from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.container.adapter.container_triple import ContainerTriple
from ontobdc.container.adapter.entity_listing import ContainerEntities


class WhatsappRelatedEntities:
    """
    The entities a conversation of WhatsApp is related to, as the triples beside its thread of comments say, in the
    ``payload/triple`` of its dataset: ``<conversation> obdc:relatedEntity <entity>``.
    """

    RELATED: ClassVar[str] = "http://datacenter.app.br/ontology/tool/ontobdc/core/ns.ttl#relatedEntity"
    ENTITY_IRI_PREFIX: ClassVar[str] = "urn:ontobdc:entity:"

    @classmethod
    def of(cls, thread: CommentThread) -> List[str]:
        """
        The IRIs of the entities the conversation is related to; none when it is related to none.

        Raises:
            FileNotFoundError: the conversation has no thread of comments.
        """
        _, predicates = ContainerTriple.find(thread.path, f"<{thread.entity}>;<{cls.RELATED}>")
        return [ContainerTriple.resolve(thread.path, related) for objects in predicates.values() for related in objects]

    @classmethod
    def of_type(cls, container_path: Path, related: List[str], entity_type: str) -> List[str]:
        """The entities, among the ones given by their IRIs, that are of the type, in whichever dataset of the container."""
        types: Dict[str, List[str]] = {}
        dataset: Dict[str, Any]
        for dataset in ContainerEntities.of(container_path):
            entity: Dict[str, Any]
            for entity in dataset["entities"]:
                types[str(entity["global_id"])] = [str(kind) for kind in dataset["entity_types"]]

        return [
            iri for iri in related if entity_type in types.get(iri.removeprefix(cls.ENTITY_IRI_PREFIX), [])
        ]

    @classmethod
    def add(cls, thread: CommentThread, entity: str) -> None:
        """Say in the ``payload/triple`` of the conversation that it is related to the entity, given by its IRI."""
        thread.relate(entity)
