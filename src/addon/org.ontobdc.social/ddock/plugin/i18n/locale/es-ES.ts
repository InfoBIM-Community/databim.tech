import type { en } from './en';

export default {
  'nav.social': 'Social',
  'pane.social.header': 'SOCIAL',
  'social.empty': 'Aún no hay conversaciones, grupos sociales, personas ni URL',
  'social.group.conversations': 'Conversaciones',
  'social.group.socialGroups': 'Grupos sociales',
  'social.group.people': 'Personas',
  'social.group.urls': 'URLs',
  'social.group.actions': 'Acciones de {group}',
  'social.branch.conversations': 'Conversaciones',
  'social.branch.people': 'Personas',
  'social.branch.groups': 'Grupos',
  'nav.importedConversations': 'Conversaciones importadas',
  'pane.importedConversations.header': 'CONVERSACIONES IMPORTADAS',
  'importedConversations.empty': 'Aún no hay conversaciones importadas',
  'importedConversations.group.whatsapp': 'WhatsApp',
  'importedConversations.group.actions': 'Acciones de {group}',
  'importedConversations.import': 'Importar ZIP…',
  'importedConversations.notZip': '{name} no es un archivo ZIP.',
} satisfies Record<keyof typeof en, string>;
