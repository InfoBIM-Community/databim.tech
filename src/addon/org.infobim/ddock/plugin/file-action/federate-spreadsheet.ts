import { FEDERATE_MODEL_ICON } from '@/addon/org.infobim/ddock/adapter/menu-icons';
import { EXPLORER_PANEL } from '@/ontobdc/shared/adapter/file-action-panel';
import type { FileAction } from '@/ontobdc/shared/adapter/file-actions';

/**
 * Federate the spreadsheet: an entry of the ⋯ menu of the files of the explorer that are Excel workbooks. The workbook becomes one of the federated
 * workbooks of the project, and gets the sheet InfoBIM, where the dictionary of the values the federation says to it is written.
 */
const federateSpreadsheet: FileAction = {
  id: 'federate_spreadsheet',
  icon: FEDERATE_MODEL_ICON,
  label: 'file.action.federate_spreadsheet',
  panels: [EXPLORER_PANEL],
  applies: (path) => path.toLowerCase().endsWith('.xlsx'),
};

export default federateSpreadsheet;
