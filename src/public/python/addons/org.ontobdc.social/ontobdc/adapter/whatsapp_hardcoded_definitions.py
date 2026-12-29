from pathlib import Path
from typing import Any, Callable, ClassVar, Dict, List

from ontobdc.comment.adapter.comment_authors import CommentAuthors


class WhatsappHardcodedDefinitions:
    """
    HARD-CODED, on purpose: what a new entity of a type is made of, taken from the conversation of WhatsApp that asks for it.
    It is a placeholder, to be replaced by a definition that is described in an ontology, and it lives only here.

    Now it knows one type, the task: to answer who wrote the last message.
    """

    TASK: ClassVar[str] = "http://datacenter.app.br/ontology/domain/productivity/taxonomy/type.ttl#Task"

    @classmethod
    def given(cls, container_path: Path, entity_type: str, comments: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        The values the new entity of the type is given. A type with no definition here is given none.

        Raises:
            ValueError: the conversation has no message, or the last one has no author.
            LookupError: the author of the last message is no entity of the container.
        """
        definitions: Dict[str, Callable[[Path, List[Dict[str, Any]]], Dict[str, Any]]] = {cls.TASK: cls._task}
        definition: Callable[[Path, List[Dict[str, Any]]], Dict[str, Any]] | None = definitions.get(entity_type)
        return {} if definition is None else definition(container_path, comments)

    @staticmethod
    def _task(container_path: Path, comments: List[Dict[str, Any]]) -> Dict[str, Any]:
        """The task to answer the author of the last message: the title says whom, the description what was said."""
        if not comments:
            raise ValueError("The conversation has no message to answer.")

        last: Dict[str, Any] = comments[-1]
        if not last["author"]:
            raise ValueError(f"The last message {last['global_id']} has no author to answer.")

        author: str = str(last["author"])
        names: Dict[str, str] = CommentAuthors.names(container_path)
        name: str | None = names.get(author.removeprefix(CommentAuthors.ENTITY_IRI_PREFIX))
        if name is None:
            raise LookupError(f"The author {author} of the last message is no entity of the container.")

        return {"title": f"Responder {name}", "description": f"{name} falou: {last['text']}"}
