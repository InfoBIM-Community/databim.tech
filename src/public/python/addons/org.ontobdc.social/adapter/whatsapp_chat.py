import re
from datetime import datetime
from typing import Any, ClassVar, Dict, List, Optional, Pattern, Tuple


class WhatsappChat:
    """
    The messages of the text file that WhatsApp exports a conversation as.

    A message starts with the moment it was sent, in one of the two forms the exports have, and goes on over the lines
    that do not start another: ``[01/02/2026, 10:00:01] Ana: Bom dia`` (iOS) and ``01/02/2026 10:00 - Ana: Bom dia``
    (Android). What follows the moment is the author, a colon and the text; a line with no author (the notice that the
    conversation is encrypted, someone who joined) is a message with no author (``None``); one whose author the export
    left empty has an author that is not known (``EMPTY_AUTHOR``).

    The export does not say which comes first in a date, the day or the month, and has no time zone. The order is
    worked out from the dates of the whole text: when they do not tell, it is an error, not a guess. The moments are
    given as they are in the export, with no time zone.
    """

    DATE: ClassVar[str] = r"(?P<a>\d{1,2})[/.\-](?P<b>\d{1,2})[/.\-](?P<y>\d{2,4})"
    TIME: ClassVar[str] = r"(?P<h>\d{1,2}):(?P<m>\d{2})(?::(?P<s>\d{2}))?(?:\s?(?P<ampm>[AaPp])\.?[Mm]\.?)?"
    IOS: ClassVar[Pattern[str]] = re.compile(rf"^\[{DATE},?\s+{TIME}\]\s(?P<rest>.*)$")
    ANDROID: ClassVar[Pattern[str]] = re.compile(rf"^{DATE},?\s+{TIME}\s+-\s(?P<rest>.*)$")
    # What the exports put in the text beside the characters.
    MARKS: ClassVar[Dict[str, str]] = {
        "\ufeff": "",
        "\u200e": "",
        "\u200f": "",
        # The marks of direction that wrap a number written by the iOS: the embeddings and the isolates.
        **{chr(code): "" for code in (*range(0x202A, 0x202F), *range(0x2066, 0x206A))},
        # The spaces that are not the usual one: before AM/PM, and the one that does not break the line.
        "\u202f": " ",
        "\u00a0": " ",
    }
    AUTHOR_SEPARATOR: ClassVar[str] = ": "
    # The author of a message that has one the export left empty.
    EMPTY_AUTHOR: ClassVar[str] = ""

    @classmethod
    def messages(cls, text: str) -> List[Dict[str, Optional[str]]]:
        """
        The messages of the text, in order, each with ``created_at`` (ISO 8601, with no time zone), ``author`` (none
        for a line with no author) and ``text``.

        Raises:
            ValueError: the text does not start with a message, has none, or does not tell the order of the day and
                the month in its dates.
        """
        raw: List[Dict[str, Any]] = cls._split(text)
        if not raw:
            raise ValueError("The text of the conversation has no message.")

        day_first: bool = cls._day_first(raw)
        messages: List[Dict[str, Optional[str]]] = []
        entry: Dict[str, Any]
        for entry in raw:
            first, second = int(entry["a"]), int(entry["b"])
            day, month = (first, second) if day_first else (second, first)
            year: int = int(entry["y"])
            hour: int = int(entry["h"])
            if entry["ampm"] is not None:
                hour = hour % 12 + (12 if entry["ampm"].lower() == "p" else 0)
            moment: datetime = datetime(
                year + 2000 if year < 100 else year, month, day, hour, int(entry["m"]), int(entry["s"] or 0)
            )
            author: Optional[str]
            body: str
            author, body = cls._author_and_text("\n".join(entry["lines"]).rstrip())
            messages.append({"created_at": moment.isoformat(), "author": author, "text": body})

        return messages

    @classmethod
    def _split(cls, text: str) -> List[Dict[str, Any]]:
        raw: List[Dict[str, Any]] = []
        normalized: str = text
        mark: str
        for mark, replacement in cls.MARKS.items():
            normalized = normalized.replace(mark, replacement)

        number: int
        line: str
        for number, line in enumerate(normalized.replace("\r\n", "\n").replace("\r", "\n").split("\n"), start=1):
            header = cls.IOS.match(line) or cls.ANDROID.match(line)
            if header is not None:
                raw.append({**header.groupdict(), "lines": [header.group("rest")]})
            elif raw:
                raw[-1]["lines"].append(line)
            elif line.strip():
                raise ValueError(f"The text of the conversation does not start with a message: line {number} is {line!r}.")

        return raw

    @classmethod
    def _day_first(cls, raw: List[Dict[str, Any]]) -> bool:
        """Whether the dates have the day first, worked out from the dates that only one order allows."""
        first_above_twelve: bool = any(int(entry["a"]) > 12 for entry in raw)
        second_above_twelve: bool = any(int(entry["b"]) > 12 for entry in raw)
        if first_above_twelve and second_above_twelve:
            raise ValueError("The dates of the conversation have a day first in some and a month first in others.")
        if not first_above_twelve and not second_above_twelve:
            raise ValueError(
                "The dates of the conversation do not tell whether the day or the month comes first: none has a "
                "number above 12 in either place."
            )

        return first_above_twelve

    @classmethod
    def _author_and_text(cls, rest: str) -> Tuple[Optional[str], str]:
        author, separator, body = rest.partition(cls.AUTHOR_SEPARATOR)
        if not separator:
            return None, rest

        # The export leaves the author empty (``02:47 - : Blz``) for a contact whose name it cannot write: the message
        # has an author, which is not known (``EMPTY_AUTHOR``), unlike a line that has none.
        return (author if author.strip() else cls.EMPTY_AUTHOR), body
