import type { en } from './en';

export default {
  'nav.social': 'Social',
  'pane.social.header': 'SOCIAL',
  'social.empty': 'Nenhuma conversa, grupo social, pessoa ou URL ainda',
  'social.group.conversations': 'Conversas',
  'social.group.socialGroups': 'Grupos sociais',
  'social.group.people': 'Pessoas',
  'social.group.urls': 'URLs',
  'social.group.actions': 'Ações de {group}',
  'social.branch.conversations': 'Conversas',
  'social.branch.people': 'Pessoas',
  'social.branch.groups': 'Grupos',
  'nav.importedConversations': 'Conversas importadas',
  'pane.importedConversations.header': 'CONVERSAS IMPORTADAS',
  'importedConversations.empty': 'Nenhuma conversa importada ainda',
  'importedConversations.group.whatsapp': 'WhatsApp',
  'importedConversations.group.actions': 'Ações de {group}',
  'importedConversations.import': 'Importar ZIP…',
  'importedConversations.notZip': '{name} não é um arquivo ZIP.',
} satisfies Record<keyof typeof en, string>;
