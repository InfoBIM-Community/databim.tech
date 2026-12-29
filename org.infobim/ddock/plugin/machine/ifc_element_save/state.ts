import { ProcessStateAdapter } from '@/ontobdc/shared/adapter/process-state';
import type { IfcElementSaveProcessStatePort } from './port';

/** The states of saving the changes made to an IFC element in its entity tab. Only states worth going on from. */
export class IfcElementSaveProcessState extends ProcessStateAdapter implements IfcElementSaveProcessStatePort {
  static readonly UNDEFINED = new IfcElementSaveProcessState('__undefined__');
  static readonly IFC_PROJECT_NAME_CHECKED = new IfcElementSaveProcessState('__ifc_project_name_checked__');
  static readonly IFC_ELEMENT_FIELDS_SAVED = new IfcElementSaveProcessState('__ifc_element_fields_saved__');
  static readonly IFC_PROJECT_TITLE_SAVED = new IfcElementSaveProcessState('__ifc_project_title_saved__');
  static readonly IFC_PROJECT_UNITS_SAVED = new IfcElementSaveProcessState('__ifc_project_units_saved__');
  static readonly IFC_ELEMENT_PROPERTY_SETS_SAVED = new IfcElementSaveProcessState('__ifc_element_property_sets_saved__');

  static getState(state: string): IfcElementSaveProcessState {
    return ProcessStateAdapter.named([
      IfcElementSaveProcessState.UNDEFINED,
      IfcElementSaveProcessState.IFC_PROJECT_NAME_CHECKED,
      IfcElementSaveProcessState.IFC_ELEMENT_FIELDS_SAVED,
      IfcElementSaveProcessState.IFC_PROJECT_TITLE_SAVED,
      IfcElementSaveProcessState.IFC_PROJECT_UNITS_SAVED,
      IfcElementSaveProcessState.IFC_ELEMENT_PROPERTY_SETS_SAVED,
    ], state);
  }
}
