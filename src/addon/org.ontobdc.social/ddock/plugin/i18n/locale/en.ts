/**
 * The words of the Social addon, in English. The core reads every
 * plugin/i18n/locale file of the addons, by the name of the file, and the keys
 * below are added to the message keys of the application.
 */
export const en = {
  'nav.social': 'Social',
  'pane.social.header': 'SOCIAL',
  'social.empty': 'No conversations, social groups, people or URLs yet',
  'social.group.conversations': 'Conversations',
  'social.group.socialGroups': 'Social Groups',
  'social.group.people': 'People',
  'social.group.urls': 'URLs',
  'social.group.actions': 'Actions of {group}',
  'social.branch.conversations': 'Conversations',
  'social.branch.people': 'People',
  'social.branch.groups': 'Social Groups',
  'nav.importedConversations': 'Imported conversations',
  'pane.importedConversations.header': 'IMPORTED CONVERSATIONS',
  'importedConversations.empty': 'No imported conversations yet',
  'importedConversations.group.whatsapp': 'WhatsApp',
  'importedConversations.group.actions': 'Actions of {group}',
  'importedConversations.import': 'Import ZIP…',
  'importedConversations.notZip': '{name} is not a ZIP file.',
};

declare module '@/ontobdc/shared/plugin/i18n' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface AddonMessages extends Record<keyof typeof en, string> {}
}

export default en;
