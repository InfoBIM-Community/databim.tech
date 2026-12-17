import type { MenuEntry } from '@/ontobdc/shared/adapter/menu';
import makeImportedConversations from '@/addon/org.ontobdc.social/ddock/plugin/panel/imported-conversations';

const importedConversationsMenu: MenuEntry = {
  id: 'imported-conversations',
  icon: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 5h16v11H9l-5 4z"/>
      <path d="M12 8v5"/>
      <path d="M9.5 11l2.5 2.5 2.5-2.5"/>
    </svg>
  `,
  label: 'nav.importedConversations',
  header: 'pane.importedConversations.header',
  panel: makeImportedConversations,
};

export default importedConversationsMenu;
