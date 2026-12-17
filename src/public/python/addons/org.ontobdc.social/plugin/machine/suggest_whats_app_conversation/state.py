from typing import Any, Dict

from ontobdc.social.plugin.machine.suggest_whats_app_conversation.port import SuggestWhatsAppConversationProcessStatePort


class SuggestWhatsAppConversationProcessState(SuggestWhatsAppConversationProcessStatePort):
    """
    The states the suggestion for a conversation imported from WhatsApp passes through: the conversation the
    suggestion is for is found in the container, then the owner of its account, then the person that is the owner in the container, then the messages the owner wrote, then what the last message determines, and then the entities it determines that did not exist. The states that make the suggestion come after them.
    """

    UNDEFINED = "__undefined__"
    CONVERSATION_FOUND = "__conversation_found__"
    ACCOUNT_OWNER_FOUND = "__account_owner_found__"
    ACCOUNT_OWNER_LOCATED = "__account_owner_located__"
    ACCOUNT_OWNER_ASSIGNED = "__account_owner_assigned__"
    LAST_MESSAGE_TARGETS_FOUND = "__last_message_targets_found__"
    TARGET_ENTITIES_CREATED = "__target_entities_created__"

    def __init__(self, _: str) -> None:
        self._labels: Dict[str, str] = {}
        self._descriptions: Dict[str, str] = {}

    def bind_presentation_metadata(
        self,
        label: Any = None,
        description: Any = None,
    ) -> None:
        self._labels = self._normalize_presentation_metadata(label)
        self._descriptions = self._normalize_presentation_metadata(description)

    def label(self, lang: str = "en") -> str:
        return self._localized_presentation_metadata(
            values=self._labels,
            lang=lang,
            default=self.value,
        )

    def description(self, lang: str = "en") -> str:
        return self._localized_presentation_metadata(
            values=self._descriptions,
            lang=lang,
            default="",
        )

    @staticmethod
    def get_state(state: str) -> "SuggestWhatsAppConversationProcessState":
        return getattr(SuggestWhatsAppConversationProcessState, state.upper())

    @staticmethod
    def _normalize_presentation_metadata(value: Any) -> Dict[str, str]:
        if isinstance(value, str):
            return {"en": value}
        if not isinstance(value, dict):
            return {}

        return {
            str(language).strip().lower().replace("_", "-"): str(text)
            for language, text in value.items()
            if str(language).strip() and text is not None
        }

    @staticmethod
    def _localized_presentation_metadata(
        values: Dict[str, str],
        lang: str,
        default: str,
    ) -> str:
        normalized_lang: str = lang.strip().lower().replace("_", "-")
        return values.get(normalized_lang, values.get("en", default))
