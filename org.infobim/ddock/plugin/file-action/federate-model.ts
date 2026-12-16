import { DATA_ENVIRONMENT_PANEL } from '@/addon/org.infobim/ddock/adapter/data-environment-panel';
import { FEDERATE_MODEL_ICON } from '@/addon/org.infobim/ddock/adapter/menu-icons';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import { EXPLORER_PANEL } from '@/ontobdc/shared/adapter/file-action-panel';
import type { FileAction } from '@/ontobdc/shared/adapter/file-actions';

/**
 * Federate the whole model: an entry of the ⋯ menu of the files of the explorer and of the Data Environment that are IFC models. It
 * asks the server for a job that federates every element of the model, so it is disabled while the project is a folder of this computer, which has no server to run the job.
 */
const federateModel: FileAction = {
  id: 'federate_model',
  icon: FEDERATE_MODEL_ICON,
  label: 'file.action.federate_model',
  panels: [EXPLORER_PANEL, DATA_ENVIRONMENT_PANEL],
  applies: (path) => path.toLowerCase().endsWith('.ifc'),
  unavailable: () => (ContainerRepository.getInstance().get()?.origin === 'local' ? 'federate_model.local_only' : undefined),
};

export default federateModel;
