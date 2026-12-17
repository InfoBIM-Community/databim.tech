import type { MenuEntry } from '@/ontobdc/shared/adapter/menu';
import '@/addon/org.infobim/ddock/plugin/asset/coordination.css';
import makeModelCoordination from '@/addon/org.infobim/ddock/plugin/panel/model-coordination';

const modelCoordinationMenu: MenuEntry = {
  id: 'model_coordination',
  icon: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="12" height="12" rx="1.5"/>
      <rect x="9" y="9" width="12" height="12" rx="1.5"/>
    </svg>
  `,
  label: 'nav.coordination',
  header: 'pane.coordination.header',
  panel: makeModelCoordination,
};

export default modelCoordinationMenu;
