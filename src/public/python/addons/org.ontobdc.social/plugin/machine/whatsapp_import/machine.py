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

from ontobdc.social.plugin.machine.whatsapp_import.etl import WhatsappImportEtlEvent
from ontobdc.social.plugin.machine.whatsapp_import.port import (
    WhatsappImportProcessStatePort,
    WhatsappImportStateTransitionHandlerPort,
)
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState
from ontobdc.social.plugin.machine.whatsapp_import.statechart import WhatsappImportStatechart


def _load_state_capability(
    loader: CapabilityLoader,
    state: WhatsappImportProcessStatePort,
) -> CapabilityPort:
    capability_id: str = WhatsappImportStatechart.capability_id(state)
    capability_type: Any = loader.get(capability_id)
    if capability_type is None:
        raise ValueError(f"WhatsApp import capability not found: {capability_id}")

    return capability_type()


class WhatsappImportStateTransitionHandler(WhatsappImportStateTransitionHandlerPort):
    """
    Drive the statechart that imports a conversation exported from WhatsApp.

    Nothing on disk says a state was reached: the ZIP file of the export is the only thing the import
    has, and it is read again every time. So the machine always performs a state, and counts it only if it
    has just been performed.
    """

    STATE_CONTEXT_NAME: str = "WhatsappImportProcessStatePort"

    def __init__(
        self,
        context: CliContextPort,
        logger: Optional[LogRepositoryPort] = None,
    ) -> None:
        self._context: CliContextPort = context
        self._logger: LogRepositoryPort = logger or NullLogRepository()
        self._capability_loader: CapabilityLoader = CapabilityLoader()
        self._active_state: Optional[WhatsappImportProcessStatePort] = None
        self._last_performed_state: Optional[WhatsappImportProcessStatePort] = None
        self._result: Dict[str, Any] = {}

    @property
    def current_state(self) -> WhatsappImportProcessStatePort:
        if self._active_state is not None:
            return self._active_state

        return self.observed_state

    @property
    def observed_state(self) -> WhatsappImportProcessStatePort:
        """
        The state the machine reached. Nothing on disk tells the import is done, so it starts from
        the initial state, and after that it is the state that was just performed.
        """
        if self._last_performed_state is not None:
            return self._last_performed_state

        return WhatsappImportProcessState.UNDEFINED

    def can_transit_to(self, to_state: WhatsappImportProcessStatePort) -> bool:
        return self.current_state != to_state

    def perform_state_transition(self, to_state: WhatsappImportProcessStatePort) -> None:
        self._logger.log_info(
            f"WhatsApp import transition: {self.current_state.value} -> {to_state.value}",
        )
        capability: CapabilityPort = _load_state_capability(self._capability_loader, to_state)
        self._result = CapabilityExecutor.execute(capability, self._context)
        WhatsappImportEtlEvent.write(
            Path(RequiredParameter.of(self._context, "container_path")).expanduser().resolve(),
            str(RequiredParameter.of(self._context, "procedure_iri")),
            to_state,
            self._result,
        )
        self._last_performed_state = to_state

    def validate_state_transition(
        self,
        from_state: WhatsappImportProcessStatePort,
        to_state: WhatsappImportProcessStatePort,
    ) -> bool:
        if from_state == to_state:
            return False

        return self._last_performed_state == to_state

    def bind_active_state(self, state: WhatsappImportProcessStatePort) -> None:
        self._active_state = state

    def execute(self) -> CommandResponse:
        # The ZIP file is what the import works on: without it nothing is done, not even the dataset.
        WhatsappImportRequest.zip_file(self._context)
        worker: StateWorkerAdapter = StateWorkerAdapter(
            state_adapter=WhatsappImportProcessState,
            state_context_name=self.STATE_CONTEXT_NAME,
            handler=self,
            logger=self._logger,
            statechart_file_path=WhatsappImportStatechart.path(),
        )
        try:
            visited_states: List[str] = worker.work()
        except CodeEvaluationError as error:
            cause: Optional[BaseException] = error.__cause__
            if isinstance(cause, Exception):
                raise cause from None
            raise

        content: Dict[str, Any] = {
            "thread": self._result["thread"],
            "comments": self._result["comments"],
            "with_author": self._result["with_author"],
            "unknown_author": self._result["unknown_author"],
            "already_saved": self._result["already_saved"],
            "current_state": self.current_state.value,
            "visited_states": visited_states,
        }
        self._logger.log_notice("The conversation exported from WhatsApp was saved, with its messages pointing to their authors.")

        return CommandResponse(
            title="WhatsApp Conversation Saved",
            description="The conversation was saved as a record, and its messages as the comments of the record, each pointing to its author.",
            content=content,
        )
