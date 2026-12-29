from pathlib import Path
from typing import Any, ClassVar, Dict, List, Optional, Set

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.comment.adapter.comment_authors import CommentAuthors
from ontobdc.container.adapter.entity_dataset import EntityDatasets
from ontobdc.container.plugin.capability.transformation.dataset_found import DatasetFoundCapability
from ontobdc.container.plugin.machine.entity_write.machine import EntityWriteRequest
from ontobdc.shared.adapter.slug import TitleSlug
from ontobdc.social.adapter.whatsapp_participants import WhatsappParticipants
from ontobdc.social.adapter.whatsapp_people import WhatsappPeople


class WhatsappOwner:
    """
    The person that owns the account a conversation of WhatsApp was exported from: where it is looked for in the people of
    the container, and the dataset that keeps it when it has to be created.
    """

    DATASET_TITLE: ClassVar[str] = "whatsapp_owner"
    TELEPHONE_SCHEME: ClassVar[str] = "tel:"

    @classmethod
    def telephone(cls, value: str) -> str:
        """The telephone as written, without the ``tel:`` of its URI."""
        return value.removeprefix(cls.TELEPHONE_SCHEME).strip()

    @classmethod
    def locate(cls, container_path: Path, telephones: List[str]) -> Optional[str]:
        """
        The global id of the person, in whichever dataset of people of the container, that has one of the telephones;
        none when nobody has.

        Raises:
            ValueError: a telephone has too few digits, or the telephones are of more than one person.
        """
        found: Set[str] = set()
        telephone: str
        for telephone in telephones:
            digits: Optional[str] = WhatsappParticipants.phone_of(cls.telephone(telephone))
            if digits is None:
                raise ValueError(f"The telephone {telephone!r} of the owner of the account has too few digits.")
            found.update(WhatsappPeople.with_telephone(container_path, digits))

        if len(found) > 1:
            raise ValueError(f"The telephones {telephones} of the owner of the account are of {len(found)} people: {sorted(found)}.")

        return next(iter(found)) if found else None

    @classmethod
    def dataset(cls, context: CliContextPort, container_path: Path, person_iri: str) -> Path:
        """
        The dataset of the owners: the one of people of the container that has the title, made when there is none.

        Raises:
            FileExistsError: the folder of the dataset exists and is no dataset of people.
        """
        slug: str = TitleSlug.of(cls.DATASET_TITLE)
        existing: Optional[Path] = next(
            (path for path in EntityDatasets.of(container_path, person_iri) if path.name == slug), None
        )
        if existing is not None:
            return existing

        keys: List[str] = [EntityWriteRequest.ENTITY_IRI_KEY, EntityWriteRequest.DATASET_PATH_KEY, "dataset_title", EntityWriteRequest.DATASET_TITLE_KEY]
        context.set_parameter_value(EntityWriteRequest.ENTITY_IRI_KEY, person_iri)
        context.set_parameter_value(EntityWriteRequest.DATASET_TITLE_KEY, cls.DATASET_TITLE)
        made: Any
        try:
            made = DatasetFoundCapability().execute(context)
        finally:
            key: str
            for key in keys:
                context.delete_parameter(key)

        return Path(made["dataset_path"])

    @classmethod
    def assigned(
        cls, container_path: Path, owner: str, names: List[str], telephones: List[str], authors: Dict[str, str]
    ) -> Dict[str, str]:
        """
        The comments the owner wrote, from the ones given as the id of each and the IRI of its author: those whose author
        is a person that has a telephone of the owner or exactly a name of the owner. A comment of the owner already is
        not among them. It maps the id of the comment to the IRI of the owner.
        """
        digits: List[str] = []
        telephone: str
        for telephone in telephones:
            found: Optional[str] = WhatsappParticipants.phone_of(cls.telephone(telephone))
            if found is None:
                raise ValueError(f"The telephone {telephone!r} of the owner of the account has too few digits.")
            digits.append(found)

        matching: Set[str] = {
            person
            for person, name, phones in WhatsappParticipants.people(container_path)
            if name in names or any(WhatsappParticipants.same_phone(phone, owned) for phone in phones for owned in digits)
        }
        uri: str = WhatsappPeople.uri(owner)
        return {
            comment: uri
            for comment, author in authors.items()
            if author != uri and cls._person_of(author) in matching
        }

    @staticmethod
    def _person_of(author: str) -> str:
        """The global id of the person an author points to: the IRI of an entity is made of it; any other is itself."""
        return author.removeprefix(CommentAuthors.ENTITY_IRI_PREFIX)
