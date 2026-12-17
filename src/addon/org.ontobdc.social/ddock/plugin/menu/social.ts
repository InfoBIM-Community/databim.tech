import type { MenuEntry } from '@/ontobdc/shared/adapter/menu';
import makeSocial from '@/addon/org.ontobdc.social/ddock/plugin/panel/social';

const socialMenu: MenuEntry = {
  id: 'social',
  icon: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3"/>
      <path d="M3 19c0-3.3 2.7-6 6-6s6 2.7 6 6"/>
      <circle cx="17.5" cy="9" r="2.3"/>
      <path d="M16.5 13.2c2.7.3 4.5 2.3 4.5 4.8"/>
    </svg>
  `,
  label: 'nav.social',
  header: 'pane.social.header',
  panel: makeSocial,
};

export default socialMenu;
