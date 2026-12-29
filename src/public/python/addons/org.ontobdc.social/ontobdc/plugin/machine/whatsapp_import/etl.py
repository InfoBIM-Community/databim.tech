import json
from pathlib import Path
from typing import Any, ClassVar, Dict

from ontobdc.social.plugin.machine.whatsapp_import.port import WhatsappImportProcessStatePort
from ontobdc.shared.adapter.etl_state import EtlStateFile


class WhatsappImportEtlEvent:
    """
    The ETL file every state of the import of a conversation of WhatsApp leaves::

        <container>/.__ontobdc__/etl/social/<md5 of the IRI of the procedure>/<state>.json
    """

    ETL_MODULE_NAME: ClassVar[str] = "social"

    @classmethod
    def write(
        cls,
        container_path: Path,
        procedure_iri: str,
        state: WhatsappImportProcessStatePort,
        result: Dict[str, Any],
    ) -> Path:
        return EtlStateFile.write_by_iri(
            container_path, cls.ETL_MODULE_NAME, procedure_iri, state.value.strip("_"), result
        )

    @classmethod
    def read(
        cls,
        container_path: Path,
        procedure_iri: str,
        state: WhatsappImportProcessStatePort,
    ) -> Dict[str, Any]:
        """
        What a state left, for a state after it: the result in its ETL file.

        Raises:
            FileNotFoundError: the state left no file.
        """
        path: Path = (
            EtlStateFile.directory_by_iri(container_path, cls.ETL_MODULE_NAME, procedure_iri)
            / f"{state.value.strip('_')}.json"
        )
        if not path.is_file():
            raise FileNotFoundError(f"The state {state.value.strip('_')} left no ETL file: {path}")

        return json.loads(path.read_text(encoding="utf-8"))["result"]
