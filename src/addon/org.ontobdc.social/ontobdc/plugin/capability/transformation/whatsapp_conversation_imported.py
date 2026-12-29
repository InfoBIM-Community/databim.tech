from typing import Any, ClassVar, Dict

from ontobdc.cli.domain.port.context import CliContextPort
from ontobdc.shared.adapter.capability import TransactionCapability
from ontobdc.shared.domain.model.capability import CapabilityMetadata
from ontobdc.social.plugin.machine.whatsapp_import.machine import WhatsappImportStateTransitionHandler


class WhatsappConversationImportedCapability(TransactionCapability):
    """
    Imports a conversation exported from WhatsApp, running the machine of the import in the process of the command, which
    is what the panel of the imported conversations asks for: ``ontobdc run --capability <id> --zip-file <zip>``. It does
    the work of the procedure ``ImportWhatsAppConversations`` without a job, so it also runs where there is no process to
    start one, as in the browser.
    """

    METADATA = CapabilityMetadata(
        id=(
            "org.ontobdc.social.plugin.capability.transformation.target."
            "whatsapp_conversation_imported"
        ),
        version="1.0.0",
        name="WhatsApp Conversation Imported",
        description="Import a conversation from the ZIP file of an export of WhatsApp.",
        author=["http://kb.elias.eng.br/nid/elias.ttl#Elias"],
        tags=["social", "whatsapp", "zip", "import"],
        supported_languages=["en", "pt-br"],
        input_schema={"properties": {"zip_file": {"type": "string", "required": True}}},
        output_schema={"properties": {"comments": {"type": "integer"}}},
        log_message={
            "info": {"en": "The conversation of WhatsApp was imported."},
            "debug_entry": {"en": "Importing the conversation of WhatsApp."},
        },
    )

    PROCEDURE_IRI: ClassVar[str] = (
        "https://github.com/OntoBDC/ontobdc-addon/org.ontobdc.social/ontology/individual/whatsapp.ttl"
        "#ImportWhatsAppConversations"
    )

    def label(self, lang: str = "en") -> str:
        return "Importar conversa do WhatsApp" if lang == "pt-br" else self.METADATA.name

    def description(self, lang: str = "en") -> str:
        if lang == "pt-br":
            return "Importar uma conversa do arquivo ZIP de uma exportação do WhatsApp."
        return self.METADATA.description

    def execute(self, context: CliContextPort) -> Dict[str, Any]:
        context.set_parameter_value("procedure_iri", self.PROCEDURE_IRI)
        return WhatsappImportStateTransitionHandler(context).execute().content
