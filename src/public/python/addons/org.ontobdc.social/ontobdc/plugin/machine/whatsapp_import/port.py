from abc import abstractmethod
from enum import Enum

from ontobdc.cli.domain.port.handler import StateTransitionHandlerPort


class WhatsappImportProcessStatePort(str, Enum):
    """
    Base enum contract for the states of the import of a conversation exported from WhatsApp.
    """


class WhatsappImportStateTransitionHandlerPort(StateTransitionHandlerPort):
    @property
    @abstractmethod
    def current_state(self) -> WhatsappImportProcessStatePort:
        ...

    @property
    @abstractmethod
    def observed_state(self) -> WhatsappImportProcessStatePort:
        ...

    @abstractmethod
    def can_transit_to(self, to_state: WhatsappImportProcessStatePort) -> bool:
        ...

    @abstractmethod
    def perform_state_transition(self, to_state: WhatsappImportProcessStatePort) -> None:
        ...

    @abstractmethod
    def validate_state_transition(
        self,
        from_state: WhatsappImportProcessStatePort,
        to_state: WhatsappImportProcessStatePort,
    ) -> bool:
        ...

    @abstractmethod
    def bind_active_state(self, state: WhatsappImportProcessStatePort) -> None:
        ...
