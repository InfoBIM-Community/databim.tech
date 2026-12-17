from typing import Any, Dict

from ontobdc.social.plugin.machine.whatsapp_import.port import WhatsappImportProcessStatePort


class WhatsappImportProcessState(WhatsappImportProcessStatePort):
    """
    The states the import of a conversation exported from WhatsApp passes through: the dataset of the container
    that holds the conversations of WhatsApp is found or created, the ontology of the addon is copied into it, the ZIP file of the export is extracted into it, the
    participants of the conversation are identified, they are saved as people of the container, the ones written
    only as a number are saved too, named by the number, the authors that are only a name are tied to people by the
    name, its messages are written as JSON, the unknown user is saved for the messages that have no author, the ones not saved yet in any container are found,
    the conversation is saved as a record, and its messages are saved as the comments of the record, each pointing to its author.

    A state is only valid while it makes sense to keep going. A file that is not a ZIP, or an export that has no
    conversation, is not a state of the import: it is an exception, and ends the command.
    """

    UNDEFINED = "__undefined__"
    WHATSAPP_DATASET_FOUND = "__whatsapp_dataset_found__"
    WHATSAPP_ONTOLOGY_COPIED = "__whatsapp_ontology_copied__"
    ZIP_FILE_EXTRACTED = "__zip_file_extracted__"
    PARTICIPANTS_IDENTIFIED = "__participants_identified__"
    PEOPLE_SAVED = "__people_saved__"
    NAMELESS_PEOPLE_SAVED = "__nameless_people_saved__"
    NAME_ONLY_AUTHORS_SAVED = "__name_only_authors_saved__"
    UNKNOWN_PERSON_SAVED = "__unknown_person_saved__"
    MESSAGES_JSON_WRITTEN = "__messages_json_written__"
    NEW_MESSAGES_FOUND = "__new_messages_found__"
    CONVERSATION_SAVED = "__conversation_saved__"
    MESSAGES_SAVED = "__messages_saved__"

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
    def get_state(state: str) -> "WhatsappImportProcessState":
        return getattr(WhatsappImportProcessState, state.upper())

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
