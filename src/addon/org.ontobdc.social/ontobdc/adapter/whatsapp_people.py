from pathlib import Path
from typing import Any, ClassVar, Dict, List, Optional

from brasidatacenter.tool.adapter.entity_mapping import entity_iri
from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.container.adapter.entity_creation import EntityCreation
from ontobdc.container.adapter.entity_listing import ContainerEntities
from ontobdc.container.domain.model.entity_facade import EntityFacade
from ontobdc.social.adapter.whatsapp_participants import WhatsappParticipants


class WhatsappPeople:
    """What the states that save the people of a conversation of WhatsApp have in common: the person, and writing it."""

    PERSON_ENTITY: ClassVar[str] = "person"
    NAME_FIELD: ClassVar[str] = "name"
    TELEPHONE_FIELD: ClassVar[str] = "telephone"
    ALTERNATIVE_NAMES_FIELD: ClassVar[str] = "alternative_names"
    SEPARATOR: ClassVar[str] = "|"
    # The unknown user: the person a message that has no author is tied to. Its global id is fixed, and it is its URI
    # too, so it is the same person in every container.
    UNKNOWN_ID: ClassVar[str] = "urn:org.ontobdc:unknown-user"
    UNKNOWN_NAME: ClassVar[str] = "Unknown user"

    @classmethod
    def person_iri(cls) -> str:
        """
        Raises:
            LookupError: the mapping of entities has no person.
        """
        person_iri: Optional[str] = entity_iri(cls.PERSON_ENTITY)
        if person_iri is None:
            raise LookupError(f"The mapping of entities has no entity named {cls.PERSON_ENTITY}.")

        return person_iri

    @classmethod
    def uri(cls, global_id: str) -> str:
        """
        The URI of the person that has the global id. A person is a row of a CSV, which has no resource of its own: it
        is the IRI the thread of comments gives an entity, made of its global id. The unknown user is the exception: its
        global id is already its URI.
        """
        if global_id == cls.UNKNOWN_ID:
            return global_id

        return str(CommentThread.entity_iri(global_id))

    @classmethod
    def with_telephone(cls, container_path: Path, digits: str) -> List[str]:
        """The global ids of the people, in whichever dataset of the container, that have the telephone."""
        return [
            person
            for person, _, registered in WhatsappParticipants.registered(container_path)
            if WhatsappParticipants.same_phone(registered, digits)
        ]

    @classmethod
    def exists(cls, container_path: Path, global_id: str) -> bool:
        """Whether the container has a person, in whichever dataset, with the global id."""
        person_type: str = cls.person_iri()
        dataset: Dict[str, Any]
        for dataset in ContainerEntities.of(container_path):
            if person_type in dataset["entity_types"] and any(
                str(entity["global_id"]) == global_id for entity in dataset["entities"]
            ):
                return True

        return False

    @classmethod
    def with_name(cls, container_path: Path, name: str) -> List[str]:
        """The global ids of the people, in whichever dataset of the container, whose name is exactly the one given."""
        person_type: str = cls.person_iri()
        found: List[str] = []
        dataset: Dict[str, Any]
        for dataset in ContainerEntities.of(container_path):
            if person_type in dataset["entity_types"]:
                found.extend(str(entity["global_id"]) for entity in dataset["entities"] if entity["name"] == name)

        return found

    @classmethod
    def of_author(cls, container_path: Path, author: str) -> str:
        """
        The global id of the person that wrote as the author: the one that has the telephone in it, else the one that has
        exactly its name.

        Raises:
            LookupError: the author is no person of the container.
            ValueError: the author is more than one person of the container.
        """
        phone: Optional[str] = WhatsappParticipants.phone_of(author)
        matches: List[str] = (
            cls.with_name(container_path, author.strip())
            if phone is None
            else cls.with_telephone(container_path, phone)
        )
        if not matches:
            raise LookupError(f"The author {author} is no person of the container.")
        if len(matches) > 1:
            raise ValueError(f"The author {author} is more than one person of the container: {', '.join(matches)}.")

        return matches[0]

    @classmethod
    def written(cls, participant: Dict[str, Any]) -> str:
        """The telephone of the participant as it was written the first time."""
        found = WhatsappParticipants.NUMBER.search(str(participant["author"]))
        if found is None:
            raise ValueError(f"The author {participant['author']} of a participant has no telephone.")

        return found.group(0).strip()

    @classmethod
    def record(
        cls, facade: EntityFacade, name: str, telephone: Optional[str], alternative_names: List[str]
    ) -> Dict[str, Any]:
        """
        The row of a new person: the facade gives it the fields that have a default, such as the global id. A person
        that has no telephone has no field of it.

        Raises:
            ValueError: the name is empty.
        """
        if not name.strip():
            raise ValueError(
                f"A person needs a name, and the one given for the telephone {telephone!r} "
                f"(alternative names {alternative_names}) is empty."
            )

        given: Dict[str, Any] = {cls.NAME_FIELD: name}
        if telephone is not None:
            given[cls.TELEPHONE_FIELD] = telephone
        if alternative_names:
            given[cls.ALTERNATIVE_NAMES_FIELD] = cls.SEPARATOR.join(alternative_names)

        return EntityCreation.record(facade, given)
