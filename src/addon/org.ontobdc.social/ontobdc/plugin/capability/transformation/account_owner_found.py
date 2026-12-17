from pathlib import Path
from typing import Any, ClassVar, Dict, List

from rdflib import Graph, Literal, Namespace, URIRef
from rdflib.term import Node

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.request import SuggestWhatsAppConversationRequest
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.etl import SuggestWhatsAppConversationEtlEvent
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.state import SuggestWhatsAppConversationProcessState


class AccountOwnerFoundCapability(TransactionCapability):
    """
    Finds the name and the telephone of the owner of the account that exported the conversation: what the ``container.ttl``
    of the container says about the conversation with ``whatsapp.ttl#hasAccountOwnerName`` and
    ``whatsapp.ttl#hasAccountOwnerTelephone``.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "account_owner_found"
        ),
        version="1.0.0",
        name="Account Owner Found",
        description="Find the name and the telephone of the owner of the account of the conversation, in the container.ttl.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "conversation", "suggestion", "owner"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The owner of the account was found."},
            "debug_entry": {"en": "Finding the owner of the account."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"
    CONTAINER_FILE: ClassVar[Path] = Path(".__ontobdc__") / "container.ttl"

    WHATSAPP: ClassVar[Namespace] = Namespace(
        "https://github.com/OntoBDC/ontobdc-addon/org.ontobdc.social/ontology/individual/whatsapp.ttl#"
    )
    VCARD: ClassVar[Namespace] = Namespace("http://www.w3.org/2006/vcard/ns#")

    def label(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_FOUND.label(lang)

    def description(self, lang: str = "en") -> str:
        return SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_FOUND.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        global_id: str = SuggestWhatsAppConversationRequest.conversation(context)
        conversation: URIRef = CommentThread.entity_iri(global_id)
        SuggestWhatsAppConversationEtlEvent.read(
            container_path, str(conversation), SuggestWhatsAppConversationProcessState.CONVERSATION_FOUND
        )

        container_file: Path = container_path / self.CONTAINER_FILE
        if not container_file.is_file():
            raise FileNotFoundError(f"The container has no {self.CONTAINER_FILE}: {container_file}")

        graph: Graph = Graph()
        graph.parse(container_file, format="turtle")

        names: List[str] = self._values(graph, conversation, self.WHATSAPP.hasAccountOwnerName, self.VCARD.fn)
        telephones: List[str] = self._values(
            graph, conversation, self.WHATSAPP.hasAccountOwnerTelephone, self.VCARD.hasValue
        )
        if not names:
            raise LookupError(f"The {self.CONTAINER_FILE} of {container_path} says no account owner name of {conversation}.")
        if not telephones:
            raise LookupError(
                f"The {self.CONTAINER_FILE} of {container_path} says no account owner telephone of {conversation}."
            )

        return {
            "resulting_state": SuggestWhatsAppConversationProcessState.ACCOUNT_OWNER_FOUND,
            "global_id": global_id,
            "names": names,
            "telephones": telephones,
        }

    @staticmethod
    def _values(graph: Graph, subject: URIRef, predicate: URIRef, text_predicate: URIRef) -> List[str]:
        """
        What the subject says with the predicate: the text of the literal, or the text the node says with
        ``text_predicate``.

        Raises:
            ValueError: a node has no text.
        """
        values: List[str] = []
        node: Node
        for node in graph.objects(subject, predicate):
            if isinstance(node, Literal):
                values.append(str(node))
                continue

            texts: List[Node] = list(graph.objects(node, text_predicate))
            if not texts:
                raise ValueError(f"The node {node} of {predicate} has no {text_predicate}.")
            values.extend(str(text) for text in texts)

        return values
