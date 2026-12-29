import re
from pathlib import Path
from typing import Any, ClassVar, Dict, List, Optional, Pattern, Tuple

from brasidatacenter.tool.adapter.entity_mapping import entity_iri
from ontobdc.container.adapter.entity_listing import ContainerEntities


class WhatsappParticipants:
    """
    The people who wrote in a conversation of WhatsApp, and which of them are already registered.

    The telephone is what says who someone is: a participant is a telephone that wrote, once however many times and
    however it is written. An author is a telephone when it has a number in it, alone (``+55 11 91234-5678``) or with a
    name (``+55 11 91234-5678 ~Ana``, ``Ana (+55 11 91234-5678)``). A name says nothing: two authors with the same name
    are not told to be one, and an author that is only a name is not a participant, because it has no telephone.

    The same telephone may be written with different names. A participant has one ``name``: the one of the person of
    the container that has its telephone, or else the first name it was written with; every other name it appeared with
    is kept in ``alternative_names``, in the order they appeared. A participant is looked for among the people of the
    container by its telephone.

    A telephone is its digits. Two are the same when they are equal, or when one is the end of the other (the number
    with and without the code of the country and of the area) and the shorter has at least ``MIN_COMMON_DIGITS``.
    """

    PERSON_ENTITY: ClassVar[str] = "person"
    TELEPHONE_FIELD: ClassVar[str] = "telephone"
    # A number in an author: a plus, digits, and what is put between them, with at least seven digits.
    NUMBER: ClassVar[Pattern[str]] = re.compile(r"\+?\d[\d\s().\-]{5,}\d")
    # What is left around a name when the number is taken out of an author.
    DECORATION: ClassVar[str] = " \t~()[]<>:-\u2013\u2014"
    MIN_DIGITS: ClassVar[int] = 7
    MIN_COMMON_DIGITS: ClassVar[int] = 8

    @classmethod
    def phone_of(cls, author: str) -> Optional[str]:
        """The digits of the telephone in the author; none when it is only a name."""
        found = cls.NUMBER.search(author)
        digits: str = re.sub(r"\D", "", found.group(0)) if found is not None else ""
        return digits if len(digits) >= cls.MIN_DIGITS else None

    @classmethod
    def name_of(cls, author: str) -> Optional[str]:
        """The name the author has beside its telephone; none when it is the telephone alone."""
        name: str = re.sub(r"\s+", " ", cls.NUMBER.sub(" ", author)).strip(cls.DECORATION)
        return name or None

    @classmethod
    def of(cls, messages: List[Dict[str, Optional[str]]]) -> List[Dict[str, Any]]:
        """
        The participants of the messages, one for each telephone, in the order they first wrote, each with the author as
        it was first written, its telephone (the digits), the names it was written with (in the order they appeared, once
        each) and how many messages it wrote. An author that is only a name, and a message with no author, are not
        participants.
        """
        participants: Dict[str, Dict[str, Any]] = {}
        message: Dict[str, Optional[str]]
        for message in messages:
            author: Optional[str] = message["author"]
            phone: Optional[str] = None if author is None else cls.phone_of(author)
            if not author or phone is None:
                continue

            if phone not in participants:
                participants[phone] = {"author": author.strip(), "phone": phone, "names": [], "messages": 0}
            name: Optional[str] = cls.name_of(author)
            if name is not None and name not in participants[phone]["names"]:
                participants[phone]["names"].append(name)
            participants[phone]["messages"] += 1

        return list(participants.values())

    @classmethod
    def without_telephone(cls, messages: List[Dict[str, Optional[str]]]) -> int:
        """How many messages have an author that is a name: they say who wrote them by something that is not a telephone."""
        return sum(
            1 for message in messages if message["author"] and cls.phone_of(message["author"]) is None
        )

    @classmethod
    def identified(cls, container_path: Path, participants: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        The participants, each with ``person`` (the global id of the person of the container that has its telephone, or
        none when no one has it), ``name`` (the name of that person, else the first name the participant was written
        with, none when it was written with none) and ``alternative_names`` (every other name it was written with).

        Raises:
            ValueError: the telephone of a participant is the one of more than one person.
        """
        registered: List[Tuple[str, str, str]] = cls.registered(container_path)
        identified: List[Dict[str, Any]] = []
        participant: Dict[str, Any]
        for participant in participants:
            phone: str = participant["phone"]
            matches: List[Tuple[str, str]] = [
                (person, name) for person, name, digits in registered if cls.same_phone(digits, phone)
            ]
            if len(matches) > 1:
                raise ValueError(
                    f"The telephone of {participant['author']} is the one of more than one person of the container: "
                    f"{', '.join(person for person, _ in matches)}."
                )

            names: List[str] = participant["names"]
            name: Optional[str] = matches[0][1] if matches and matches[0][1] else (names[0] if names else None)
            identified.append(
                {
                    **{key: value for key, value in participant.items() if key != "names"},
                    "person": matches[0][0] if matches else None,
                    "name": name,
                    "alternative_names": [other for other in names if other != name],
                }
            )

        return identified

    @classmethod
    def same_phone(cls, first: str, second: str) -> bool:
        shorter, longer = sorted((first, second), key=len)
        return shorter == longer or (len(shorter) >= cls.MIN_COMMON_DIGITS and longer.endswith(shorter))

    @classmethod
    def people(cls, container_path: Path) -> List[Tuple[str, str, List[str]]]:
        """The global id, the name and the digits of each telephone of every person, in whichever dataset of the container."""
        person_type: Optional[str] = entity_iri(cls.PERSON_ENTITY)
        if person_type is None:
            raise LookupError(f"The mapping of entities has no entity named {cls.PERSON_ENTITY}.")

        people: List[Tuple[str, str, List[str]]] = []
        dataset: Dict[str, Any]
        for dataset in ContainerEntities.of(container_path):
            if person_type not in dataset["entity_types"]:
                continue

            entity: Dict[str, Any]
            for entity in dataset["entities"]:
                values: List[str] = [
                    re.sub(r"\D", "", value)
                    for field in entity["fields"]
                    if field["name"] == cls.TELEPHONE_FIELD
                    for value in field["values"]
                    if value.strip()
                ]
                people.append((str(entity["global_id"]), str(entity["name"]), values))

        return people

    @classmethod
    def registered(cls, container_path: Path) -> List[Tuple[str, str, str]]:
        """The global id, the name and the digits of the telephone of each person, in whichever dataset of the container, that has one."""
        return [
            (person, name, digits)
            for person, name, telephones in cls.people(container_path)
            for digits in telephones
        ]
