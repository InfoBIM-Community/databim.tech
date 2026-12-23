/** The entity types of the groups of the Social panel. */
const TYPE_BASE = 'http://datacenter.app.br/ontology/domain/social/taxonomy/type.ttl#';
export const CONVERSATION_ENTITY_TYPE = `${TYPE_BASE}Conversation`;
export const SOCIAL_GROUP_ENTITY_TYPE = `${TYPE_BASE}SocialGroup`;
export const PERSON_ENTITY_TYPE = `${TYPE_BASE}Person`;
export const URL_ENTITY_TYPE = `${TYPE_BASE}UniformResourceLocator`;

/** The entity type of the conversations imported from WhatsApp, which the Social addon publishes in its own ontology. */
export const WHATSAPP_CONVERSATION_ENTITY_TYPE =
  'https://github.com/OntoBDC/ontobdc-addon/org.ontobdc.social/ontology/individual/whatsapp.ttl#WhatsAppConversation';
