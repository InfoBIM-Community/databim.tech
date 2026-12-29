from pathlib import Path
from typing import Any, Dict, List, Optional

from sismic.exceptions import CodeEvaluationError

from ontobdc.cli.adapter.logger import NullLogRepository
from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.cli.domain.port.logger import LogRepositoryPort
from ontobdc.cli.domain.response.command import CommandResponse
from ontobdc.shared.adapter.capability import CapabilityExecutor
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.adapter.loader import CapabilityLoader
from ontobdc.shared.adapter.worker import StateWorkerAdapter
from ontobdc.shared.domain.port.capability import CapabilityPort

from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.etl import SuggestWhatsAppConversationEtlEvent
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.port import (
    SuggestWhatsAppConversationProcessStatePort,
    SuggestWhatsAppConversationStateTransitionHandlerPort,
)
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.request import SuggestWhatsAppConversationRequest
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.state import SuggestWhatsAppConversationProcessState
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.statechart import SuggestWhatsAppConversationStatechart


def _load_state_capability(
    loader: CapabilityLoader,
    state: SuggestWhatsAppConversationProcessStatePort,
) -> CapabilityPort:
    capability_id: str = SuggestWhatsAppConversationStatechart.capability_id(state)
    capability_type: Any = loader.get(capability_id)
    if capability_type is None:
        raise ValueError(f"WhatsApp conversation suggestion capability not found: {capability_id}")

    return capability_type()


class SuggestWhatsAppConversationStateTransitionHandler(SuggestWhatsAppConversationStateTransitionHandlerPort):
    """
    Drive the statechart that makes the suggestion for a conversation imported from WhatsApp.

    Nothing on disk says a state was reached: the conversation is read again every time. So the machine always
    performs a state, and counts it only if it has just been performed.
    """

    STATE_CONTEXT_NAME: str = "SuggestWhatsAppConversationProcessStatePort"

    def __init__(
        self,
        context: CliContextPort,
        logger: Optional[LogRepositoryPort] = None,
    ) -> None:
        self._context: CliContextPort = context
        self._logger: LogRepositoryPort = logger or NullLogRepository()
        self._capability_loader: CapabilityLoader = CapabilityLoader()
        self._active_state: Optional[SuggestWhatsAppConversationProcessStatePort] = None
        self._last_performed_state: Optional[SuggestWhatsAppConversationProcessStatePort] = None
        self._result: Dict[str, Any] = {}

    @property
    def current_state(self) -> SuggestWhatsAppConversationProcessStatePort:
        if self._active_state is not None:
            return self._active_state

        return self.observed_state

    @property
    def observed_state(self) -> SuggestWhatsAppConversationProcessStatePort:
        """
        The state the machine reached. Nothing on disk tells the import is done, so it starts from
        the initial state, and after that it is the state that was just performed.
        """
        if self._last_performed_state is not None:
            return self._last_performed_state

        return SuggestWhatsAppConversationProcessState.UNDEFINED

    def can_transit_to(self, to_state: SuggestWhatsAppConversationProcessStatePort) -> bool:
        return self.current_state != to_state

    def perform_state_transition(self, to_state: SuggestWhatsAppConversationProcessStatePort) -> None:
        self._logger.log_info(
            f"WhatsApp conversation suggestion transition: {self.current_state.value} -> {to_state.value}",
        )
        capability: CapabilityPort = _load_state_capability(self._capability_loader, to_state)
        self._result = CapabilityExecutor.execute(capability, self._context)
        SuggestWhatsAppConversationEtlEvent.write(
            Path(RequiredParameter.of(self._context, "container_path")).expanduser().resolve(),
            str(CommentThread.entity_iri(SuggestWhatsAppConversationRequest.conversation(self._context))),
            to_state,
            self._result,
        )
        self._last_performed_state = to_state

    def validate_state_transition(
        self,
        from_state: SuggestWhatsAppConversationProcessStatePort,
        to_state: SuggestWhatsAppConversationProcessStatePort,
    ) -> bool:
        if from_state == to_state:
            return False

        return self._last_performed_state == to_state

    def bind_active_state(self, state: SuggestWhatsAppConversationProcessStatePort) -> None:
        self._active_state = state

    def execute(self) -> CommandResponse:
        # The conversation is what the suggestion works on: without it nothing is done.
        SuggestWhatsAppConversationRequest.conversation(self._context)
        worker: StateWorkerAdapter = StateWorkerAdapter(
            state_adapter=SuggestWhatsAppConversationProcessState,
            state_context_name=self.STATE_CONTEXT_NAME,
            handler=self,
            logger=self._logger,
            statechart_file_path=SuggestWhatsAppConversationStatechart.path(),
        )
        try:
            visited_states: List[str] = worker.work()
        except CodeEvaluationError as error:
            cause: Optional[BaseException] = error.__cause__
            if isinstance(cause, Exception):
                raise cause from None
            raise

        content: Dict[str, Any] = {
            "conversation": SuggestWhatsAppConversationRequest.conversation(self._context),
            "entities": self._result["entities"],
            "current_state": self.current_state.value,
            "visited_states": visited_states,
        }
        self._logger.log_notice("The entities the last message of the conversation determines were created.")

        return CommandResponse(
            title="WhatsApp Target Entities",
            description="The entities the last message of the conversation determines were created.",
            content=content,
        )
