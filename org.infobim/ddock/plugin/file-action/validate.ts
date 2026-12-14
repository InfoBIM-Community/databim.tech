import { DATA_ENVIRONMENT_PANEL } from '@/addon/org.infobim/ddock/adapter/data-environment-panel';
import { VALIDATE_ICON } from '@/addon/org.infobim/ddock/adapter/menu-icons';
import { EXPLORER_PANEL } from '@/ontobdc/shared/adapter/file-action-panel';
import type { FileAction } from '@/ontobdc/shared/adapter/file-actions';

/**
 * Validate an IFC model: an entry of the ⋯ menu of the files of the explorer and of the Data Environment that are IFC models. It asks for the
 * model to be checked against its schema and the EXPRESS rules of it.
 */
const validate: FileAction = {
  id: 'validate_ifc',
  icon: VALIDATE_ICON,
  label: 'file.action.validate_ifc',
  panels: [EXPLORER_PANEL, DATA_ENVIRONMENT_PANEL],
  applies: (path) => path.toLowerCase().endsWith('.ifc'),
};

export default validate;
