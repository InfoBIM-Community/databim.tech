from typing import Any, ClassVar, Dict, List
from pathlib import Path

import yaml

from ontobdc.shared.adapter.statechart import StatechartLocator
from ontobdc.shared.adapter.worker import StateWorkerAdapter
from ontobdc.social.plugin.machine.whatsapp_import.port import WhatsappImportProcessStatePort


class WhatsappImportStatechart:
    """Provide the statechart definition independently of machine execution."""

    PACKAGE: str = "ontobdc.social.plugin.machine.whatsapp_import"
    FILE: str = "standard_whatsapp_import.yaml"

    CAPABILITY_IDS: ClassVar[Dict[str, str]] = {
        "whatsapp_dataset_found": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "whatsapp_dataset_found"
        ),
        "whatsapp_ontology_copied": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "whatsapp_ontology_copied"
        ),
        "zip_file_extracted": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "zip_file_extracted"
        ),
        "messages_saved": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "messages_saved"
        ),
        "new_messages_found": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "new_messages_found"
        ),
        "conversation_saved": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "conversation_saved"
        ),
        "unknown_person_saved": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "unknown_person_saved"
        ),
        "messages_json_written": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "messages_json_written"
        ),
        "name_only_authors_saved": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "name_only_authors_saved"
        ),
        "nameless_people_saved": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "nameless_people_saved"
        ),
        "people_saved": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "people_saved"
        ),
        "participants_identified": (
            "org.ontobdc.social.plugin.capability.transformation.target."
            "participants_identified"
        ),
    }

    @classmethod
    def path(cls) -> Path:
        return StatechartLocator.locate(cls.PACKAGE, cls.FILE)

    @classmethod
    def sequence(cls) -> List[str]:
        data: Any = yaml.safe_load(cls.path().read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            raise TypeError("WhatsApp import statechart must be a mapping.")

        return StateWorkerAdapter.compute_state_sequence(data)

    @classmethod
    def capability_id(cls, state: WhatsappImportProcessStatePort) -> str:
        state_name: str = state.value.strip("_")
        capability_id: str = cls.CAPABILITY_IDS.get(state_name)
        if capability_id is None:
            raise ValueError(
                f"WhatsApp import capability identifier not declared for state: {state.value}"
            )
        return capability_id

    @classmethod
    def is_terminal(cls, state: WhatsappImportProcessStatePort) -> bool:
        return state.value.strip("_") == cls.sequence()[-1]
