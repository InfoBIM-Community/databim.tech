from typing import Any, ClassVar, Dict, List
from pathlib import Path

import yaml

from ontobdc.shared.adapter.statechart import StatechartLocator
from ontobdc.shared.adapter.worker import StateWorkerAdapter
from ontobdc.social.plugin.machine.suggest_whats_app_conversation.port import SuggestWhatsAppConversationProcessStatePort


class SuggestWhatsAppConversationStatechart:
    """Provide the statechart definition independently of machine execution."""

    PACKAGE: str = "ontobdc.social.plugin.machine.suggest_whats_app_conversation"
    FILE: str = "standard_suggest_whats_app_conversation.yaml"

    CAPABILITY_IDS: ClassVar[Dict[str, str]] = {
        "conversation_found": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "conversation_found"
        ),
        "account_owner_found": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "account_owner_found"
        ),
        "account_owner_located": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "account_owner_located"
        ),
        "account_owner_assigned": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "account_owner_assigned"
        ),
        "last_message_targets_found": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "last_message_targets_found"
        ),
        "target_entities_created": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "target_entities_created"
        ),
    }

    @classmethod
    def path(cls) -> Path:
        return StatechartLocator.locate(cls.PACKAGE, cls.FILE)

    @classmethod
    def sequence(cls) -> List[str]:
        data: Any = yaml.safe_load(cls.path().read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            raise TypeError("WhatsApp conversation suggestion statechart must be a mapping.")

        return StateWorkerAdapter.compute_state_sequence(data)

    @classmethod
    def capability_id(cls, state: SuggestWhatsAppConversationProcessStatePort) -> str:
        state_name: str = state.value.strip("_")
        capability_id: str = cls.CAPABILITY_IDS.get(state_name)
        if capability_id is None:
            raise ValueError(
                f"WhatsApp conversation suggestion capability identifier not declared for state: {state.value}"
            )
        return capability_id

    @classmethod
    def is_terminal(cls, state: SuggestWhatsAppConversationProcessStatePort) -> bool:
        return state.value.strip("_") == cls.sequence()[-1]
