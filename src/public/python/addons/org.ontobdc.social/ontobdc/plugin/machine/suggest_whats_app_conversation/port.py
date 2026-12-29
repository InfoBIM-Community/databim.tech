from abc import abstractmethod
from enum import Enum

from ontobdc.cli.domain.port.handler import StateTransitionHandlerPort


class SuggestWhatsAppConversationProcessStatePort(str, Enum):
    """
    Base enum contract for the states of the suggestion for a conversation imported from WhatsApp.
    """


class SuggestWhatsAppConversationStateTransitionHandlerPort(StateTransitionHandlerPort):
    @property
    @abstractmethod
    def current_state(self) -> SuggestWhatsAppConversationProcessStatePort:
        ...

    @property
    @abstractmethod
    def observed_state(self) -> SuggestWhatsAppConversationProcessStatePort:
        ...

    @abstractmethod
    def can_transit_to(self, to_state: SuggestWhatsAppConversationProcessStatePort) -> bool:
        ...

    @abstractmethod
    def perform_state_transition(self, to_state: SuggestWhatsAppConversationProcessStatePort) -> None:
        ...

    @abstractmethod
    def validate_state_transition(
        self,
        from_state: SuggestWhatsAppConversationProcessStatePort,
        to_state: SuggestWhatsAppConversationProcessStatePort,
    ) -> bool:
        ...

    @abstractmethod
    def bind_active_state(self, state: SuggestWhatsAppConversationProcessStatePort) -> None:
        ...
