import { DATA_ENVIRONMENT_PANEL } from '@/addon/org.infobim/ddock/adapter/data-environment-panel';
import { FEDERATE_MODEL_ICON } from '@/addon/org.infobim/ddock/adapter/menu-icons';
import { EXPLORER_PANEL } from '@/ontobdc/shared/adapter/file-action-panel';
import type { FileAction } from '@/ontobdc/shared/adapter/file-actions';

/**
 * Federate a drawing: an entry of the ⋯ menu of the files of the explorer and of the Data Environment that are DXF or DWG drawings. It
 * opens the drawing and lists the storeys of the federation, to place in one of them the layout on view.
 */
const federateDrawing: FileAction = {
  id: 'federate_drawing',
  icon: FEDERATE_MODEL_ICON,
  label: 'file.action.federate_drawing',
  panels: [EXPLORER_PANEL, DATA_ENVIRONMENT_PANEL],
  applies: (path) => /\.(dxf|dwg)$/i.test(path),
};

export default federateDrawing;
