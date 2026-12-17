from pathlib import Path
from typing import Any, ClassVar, Dict, List, Set

from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.container.adapter.container_triple import ContainerTriple


class WhatsappLastMessage:
    """
    What the last message of a conversation of WhatsApp calls for: whether the owner of the account did not write it, whether
    the conversation is between two people, and the entities the last message determines.
    """

    # The property that says which entities the last message of a conversation determines.
    DETERMINES: ClassVar[str] = (
        "https://github.com/OntoBDC/ontobdc-addon/org.ontobdc.social/ontology/individual/whatsapp.ttl#lastMessageDetermines"
    )
    INDIVIDUAL_AUTHORS: ClassVar[int] = 2

    @staticmethod
    def written_by(comments: List[Dict[str, Any]], author: str) -> bool:
        """
        Whether the last comment, the newest, has the author.

        Raises:
            ValueError: there are no comments.
        """
        if not comments:
            raise ValueError("The conversation has no message.")

        return str(comments[-1]["author"]) == author

    @classmethod
    def individual(cls, comments: List[Dict[str, Any]], owner: str) -> bool:
        """Whether the conversation is between two people: exactly two authors wrote in it, and the owner is one of them."""
        authors: Set[str] = {str(comment["author"]) for comment in comments if comment["author"]}
        return len(authors) == cls.INDIVIDUAL_AUTHORS and owner in authors

    @classmethod
    def determined(cls, thread: CommentThread) -> List[str]:
        """
        The entities the last message of the conversation determines, as the triples beside its thread of comments say: the
        objects of the property of the entity of the conversation, written as in Turtle. None when it says nothing.

        Raises:
            FileNotFoundError: the conversation has no thread of comments.
        """
        file: Path = thread.path
        _, predicates = ContainerTriple.find(file, f"<{thread.entity}>;<{cls.DETERMINES}>")
        return [target for targets in predicates.values() for target in targets]
