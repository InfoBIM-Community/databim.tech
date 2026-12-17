from typing import ClassVar, Optional

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.shared.adapter.parameter import RequiredParameter


class SuggestWhatsAppConversationRequest:
    """
    What the suggestion for a conversation imported from WhatsApp is asked with: the global id of the conversation, in the
    parameter ``--conversation``. The suggestion works on nothing else, so without it nothing is done.
    """

    CONVERSATION_KEY: ClassVar[str] = "conversation"
    CONVERSATION_FLAG: ClassVar[str] = "--conversation"

    @classmethod
    def conversation(cls, context: CliContextPort) -> str:
        """
        The global id of the conversation.

        Raises:
            ValueError: the parameter ``--conversation`` was not given.
        """
        value: Optional[str] = RequiredParameter.optional(context, cls.CONVERSATION_KEY)
        if value is None or not value.strip():
            raise ValueError(
                f"The parameter {cls.CONVERSATION_FLAG} is missing: give the global id of the conversation to suggest."
            )

        return value.strip()
