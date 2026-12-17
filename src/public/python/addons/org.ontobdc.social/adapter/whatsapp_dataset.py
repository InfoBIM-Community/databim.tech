from pathlib import Path
from typing import ClassVar, Optional

from brasidatacenter.tool.adapter.ontobdc_entity_mapping import entity_iri
from ontobdc.comment.adapter.thread import CommentThread
from ontobdc.container.adapter.entity_dataset import EntityDatasets


class WhatsappDataset:
    """
    The dataset of the container that holds the conversations of WhatsApp, and where it keeps what is
    extracted from the ZIP files of the exports: ``<dataset>/<moment>_<name of the ZIP file, with no .zip>/``,
    where the moment is the Unix time in seconds, so that exports of the same chat do not meet in a folder.

    The type of the records is the one the mapping of entities of the ``ontobdc`` folder this file is in names. Only
    what asks for it looks there: nothing else resolves the entities of an addon.
    """

    RECORD_ENTITY: ClassVar[str] = "whats_app_conversation"
    # The prefix the thread of a conversation declares for the namespace of the ontology of the addon.
    PREFIX: ClassVar[str] = "whatsapp"
    # Where the dataset keeps the ontology that describes its entities, and where their facade is found.
    ONTOLOGY: ClassVar[Path] = Path("ontology") / "resource"

    @classmethod
    def record_type(cls) -> str:
        """
        Raises:
            LookupError: the mapping has no entity of the records of WhatsApp.
        """
        record_type: Optional[str] = entity_iri(Path(__file__), cls.RECORD_ENTITY)
        if record_type is None:
            raise LookupError(f"The mapping of entities of the Social addon has no entity named {cls.RECORD_ENTITY}.")

        return record_type

    @classmethod
    def find(cls, container_path: Path) -> Optional[Path]:
        """The first dataset of the container that holds the records of WhatsApp, none when it has none."""
        return EntityDatasets.first(container_path, cls.record_type())

    @classmethod
    def located(cls, container_path: Path) -> Path:
        """
        The dataset of the records of WhatsApp.

        Raises:
            LookupError: the container has none: the state that finds or creates it did not run.
        """
        dataset: Optional[Path] = cls.find(container_path)
        if dataset is None:
            raise LookupError(f"The container {container_path} has no dataset of the records of WhatsApp.")

        return dataset

    @classmethod
    def thread(cls, container_path: Path, record: str) -> CommentThread:
        """
        The thread of comments of the conversation with the global id, in the dataset of the records of WhatsApp. Its file
        declares ``whatsapp:`` as the namespace of the ontology of the addon.
        """
        return CommentThread(cls.located(container_path), record, {cls.PREFIX: cls.record_type().rsplit("#", 1)[0] + "#"})

    @classmethod
    def extraction_directory(cls, container_path: Path, zip_file: Path, moment: int) -> Path:
        """Where the ZIP file is extracted, at the moment, in the dataset, which has to exist."""
        return cls.located(container_path) / f"{moment}_{zip_file.stem}"
