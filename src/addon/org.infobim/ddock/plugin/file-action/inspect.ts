import { DATA_ENVIRONMENT_PANEL } from '@/addon/org.infobim/ddock/adapter/data-environment-panel';
import { INSPECT_ICON } from '@/addon/org.infobim/ddock/adapter/menu-icons';
import { EXPLORER_PANEL } from '@/ontobdc/shared/adapter/file-action-panel';
import type { FileAction } from '@/ontobdc/shared/adapter/file-actions';

/**
 * Inspect a drawing sheet: an entry of the ⋯ menu of the files of the explorer and of the Data Environment that are DXF or DWG drawings. It
 * asks for the Drawing Views drawn on the sheet to be discovered.
 */
const inspect: FileAction = {
  id: 'inspect_drawing',
  icon: INSPECT_ICON,
  label: 'file.action.inspect_drawing',
  panels: [EXPLORER_PANEL, DATA_ENVIRONMENT_PANEL],
  applies: (path) => /\.(dxf|dwg)$/i.test(path),
};

export default inspect;
