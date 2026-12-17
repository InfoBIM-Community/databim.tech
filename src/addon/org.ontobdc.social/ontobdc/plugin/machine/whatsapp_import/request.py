from pathlib import Path
from typing import ClassVar, Optional

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.shared.adapter.parameter import RequiredParameter


class WhatsappImportRequest:
    """
    What the import of a conversation of WhatsApp is asked with: the ZIP file of the export, in the parameter
    ``--zip-file``. The import works on nothing else, so without it nothing is done.
    """

    ZIP_FILE_KEY: ClassVar[str] = "zip_file"
    ZIP_FILE_FLAG: ClassVar[str] = "--zip-file"

    @classmethod
    def zip_file(cls, context: CliContextPort) -> Path:
        """
        The path of the ZIP file of the export.

        Raises:
            ValueError: the parameter ``--zip-file`` was not given.
        """
        value: Optional[str] = RequiredParameter.optional(context, cls.ZIP_FILE_KEY)
        if value is None:
            raise ValueError(
                f"The parameter {cls.ZIP_FILE_FLAG} is missing: give the path of the ZIP file that WhatsApp exported."
            )

        return Path(value).expanduser().resolve()
