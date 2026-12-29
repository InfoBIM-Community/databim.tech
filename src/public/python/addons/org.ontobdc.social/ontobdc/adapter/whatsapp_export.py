from pathlib import Path
from typing import List


class WhatsappExport:
    """What a ZIP file of WhatsApp was extracted to: the text file of the conversation, and what is beside it."""

    TEXT_SUFFIX: str = ".txt"

    @classmethod
    def chat_file(cls, directory: Path) -> Path:
        """
        The text file of the conversation. An export has exactly one: with none, or with several, it is an error that
        names what was found.

        Raises:
            FileNotFoundError: the folder does not exist.
            ValueError: it holds no text file, or more than one.
        """
        if not directory.is_dir():
            raise FileNotFoundError(f"What the ZIP file of the export was extracted to does not exist: {directory}")

        chats: List[Path] = sorted(
            path for path in directory.rglob("*") if path.is_file() and path.suffix.lower() == cls.TEXT_SUFFIX
        )
        if len(chats) != 1:
            found: str = f": {', '.join(path.relative_to(directory).as_posix() for path in chats)}" if chats else ""
            raise ValueError(
                f"The export of WhatsApp has one text file of the conversation; {directory.name} has {len(chats)}{found}."
            )

        return chats[0]
