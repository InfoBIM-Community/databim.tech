import hashlib
from calendar import timegm
from datetime import datetime
from pathlib import Path
from typing import ClassVar, Optional, Set

from rdflib import URIRef

from ontobdc.container.adapter.entity_listing import ContainerEntities
from ontobdc.storage.adapter.file import StorageFileLocator
from ontobdc.storage.adapter.repository import LoadedStorageGraph
from ontobdc.social.adapter.whatsapp_dataset import WhatsappDataset


class WhatsappHashes:
    """
    The hash of a message of a conversation of WhatsApp, and the hashes of the messages that were already saved.

    A message is its moment, its author and its text, so that is what its hash is made of: the moment in seconds (the
    export has no time zone, so it is counted as it is written), the global id of the person that wrote it (nothing, for
    a message with no author) and the text, separated by a line break. The same message in another export of the same
    conversation has the same hash.

    The hash is a property of the comment that is the message (``whatsapp.ttl#hash``), kept with the rest of the thread. A
    message was already saved when its hash is that property of a comment of the datasets of any container the storage
    registers.
    """

    HASH_PROPERTY: ClassVar[str] = "hash"
    SEPARATOR: ClassVar[str] = "\n"

    @classmethod
    def of(cls, created_at: str, person: Optional[str], text: str) -> str:
        seconds: int = timegm(datetime.fromisoformat(created_at).timetuple())
        content: str = cls.SEPARATOR.join((str(seconds), person or "", text))
        return hashlib.sha256(content.encode("utf-8")).hexdigest()

    @classmethod
    def predicate(cls) -> str:
        """The IRI of the property that holds the hash of a message, in the ontology of the addon."""
        return f"{WhatsappDataset.record_type().rsplit('#', 1)[0]}#{cls.HASH_PROPERTY}"

    @classmethod
    def saved(cls) -> Set[str]:
        """The hashes saved in every container the storage registers."""
        predicate: URIRef = URIRef(cls.predicate())
        storage_graph: LoadedStorageGraph = LoadedStorageGraph(StorageFileLocator.resolve())
        saved: Set[str] = set()
        container_config_dir: str
        for _, container_config_dir, _ in storage_graph.containers:
            container_path: Path = Path(container_config_dir).expanduser().parent.resolve()
            saved.update(str(digest) for digest in ContainerEntities.triples(container_path).objects(None, predicate))

        return saved
