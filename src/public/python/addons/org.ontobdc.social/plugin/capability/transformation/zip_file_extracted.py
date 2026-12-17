import shutil
import time
import zipfile
from pathlib import Path
from typing import Any, ClassVar, Dict, List

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.adapter.parameter import RequiredParameter
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset
from ontobdc.social.plugin.machine.whatsapp_import.request import WhatsappImportRequest
from ontobdc.social.plugin.machine.whatsapp_import.state import WhatsappImportProcessState


class ZipFileExtractedCapability(TransactionCapability):
    """
    Extracts the ZIP file of the export into the dataset of the conversations of WhatsApp, in a folder of its
    own: ``<dataset>/<moment>_<name of the ZIP file>/``, the moment being the Unix time in seconds, so
    that two exports of the same chat are two folders. A path that is not a file, a file that is not a ZIP and a ZIP with
    no files are errors.

    What an operating system adds to a ZIP beside the files that were put in it is left out. The ZIP is extracted
    to a folder beside the one it is for and then put in its place, so an extraction that fails leaves nothing of itself.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "zip_file_extracted"
        ),
        version="1.0.0",
        name="ZIP File Extracted",
        description="Extract the ZIP file of an export of WhatsApp into the dataset of its conversations.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "zip", "import"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {}},
        output_schema={"properties": {}},
        log_message={
            "info": {"en": "The ZIP file of the export was extracted."},
            "debug_entry": {"en": "Extracting the ZIP file of the export."},
        },
    )

    CONTAINER_KEY: ClassVar[str] = "container_path"
    # What an operating system adds to a ZIP beside the files that were put in it.
    JUNK: ClassVar[tuple] = ("__MACOSX/", ".DS_Store")

    def label(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.ZIP_FILE_EXTRACTED.label(lang)

    def description(self, lang: str = "en") -> str:
        return WhatsappImportProcessState.ZIP_FILE_EXTRACTED.description(lang)

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        zip_file: Path = WhatsappImportRequest.zip_file(context)
        container_path: Path = Path(RequiredParameter.of(context, self.CONTAINER_KEY)).expanduser().resolve()
        if not zip_file.is_file():
            raise FileNotFoundError(f"The ZIP file of the export of WhatsApp does not exist: {zip_file}")

        target: Path = WhatsappDataset.extraction_directory(container_path, zip_file, int(time.time()))
        if target.exists():
            raise FileExistsError(f"The folder of this extraction exists already: {target}")

        staging: Path = target.with_name(f"{target.name}.extracting")
        shutil.rmtree(staging, ignore_errors=True)
        try:
            with zipfile.ZipFile(zip_file) as archive:
                names: List[str] = [
                    name
                    for name in archive.namelist()
                    if not name.endswith("/") and not any(junk in name for junk in self.JUNK)
                ]
                if not names:
                    raise ValueError(f"The ZIP file of the export of WhatsApp has no files: {zip_file}")

                archive.extractall(staging, members=names)

            staging.rename(target)
        finally:
            shutil.rmtree(staging, ignore_errors=True)

        return {
            "resulting_state": WhatsappImportProcessState.ZIP_FILE_EXTRACTED,
            "zip": str(zip_file),
            "directory": target.relative_to(container_path).as_posix(),
            "entries": names,
        }
