import { DATA_ENVIRONMENT_PANEL } from '@/addon/org.infobim/ddock/adapter/data-environment-panel';
import { FEDERATE_MODEL_ICON } from '@/addon/org.infobim/ddock/adapter/menu-icons';
import type { FileAction } from '@/ontobdc/shared/adapter/file-actions';

/**
 * Federate the whole model: an entry of the ⋯ menu of the files of the Data Environment that are IFC models, and not of the explorer. It asks
 * for every element of the model to be federated, as the Federate button of the tab of an element does for that one.
 */
const federateModel: FileAction = {
  id: 'federate_model',
  icon: FEDERATE_MODEL_ICON,
  label: 'file.action.federate_model',
  panels: [DATA_ENVIRONMENT_PANEL],
  applies: (path) => path.toLowerCase().endsWith('.ifc'),
};

export default federateModel;
