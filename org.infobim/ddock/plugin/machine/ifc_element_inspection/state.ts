import { ProcessStateAdapter } from '@/ontobdc/shared/adapter/process-state';
import type { IfcElementInspectionProcessStatePort } from './port';

/** The states of inspecting the element double clicked in the 3D view of an IFC tab. Only states worth going on from. */
export class IfcElementInspectionProcessState extends ProcessStateAdapter implements IfcElementInspectionProcessStatePort {
  static readonly UNDEFINED = new IfcElementInspectionProcessState('__undefined__');
  static readonly INSPECTED_ELEMENT_IDENTIFIED = new IfcElementInspectionProcessState('__inspected_element_identified__');
  static readonly IFC_ELEMENT_INSPECTED = new IfcElementInspectionProcessState('__ifc_element_inspected__');
  static readonly IFC_ELEMENT_PROPERTY_SETS_LISTED = new IfcElementInspectionProcessState('__ifc_element_property_sets_listed__');
  static readonly IFC_ELEMENT_PROPERTY_SETS_COMPLETED = new IfcElementInspectionProcessState('__ifc_element_property_sets_completed__');
  static readonly IFC_PROJECT_UNITS_LISTED = new IfcElementInspectionProcessState('__ifc_project_units_listed__');
  static readonly IFC_ELEMENT_ENTITY_ATTACHED = new IfcElementInspectionProcessState('__ifc_element_entity_attached__');
  static readonly IFC_ELEMENT_ENTITY_TAB_OPENED = new IfcElementInspectionProcessState('__ifc_element_entity_tab_opened__');

  static getState(state: string): IfcElementInspectionProcessState {
    return ProcessStateAdapter.named([
      IfcElementInspectionProcessState.UNDEFINED,
      IfcElementInspectionProcessState.INSPECTED_ELEMENT_IDENTIFIED,
      IfcElementInspectionProcessState.IFC_ELEMENT_INSPECTED,
      IfcElementInspectionProcessState.IFC_ELEMENT_PROPERTY_SETS_LISTED,
      IfcElementInspectionProcessState.IFC_ELEMENT_PROPERTY_SETS_COMPLETED,
      IfcElementInspectionProcessState.IFC_PROJECT_UNITS_LISTED,
      IfcElementInspectionProcessState.IFC_ELEMENT_ENTITY_ATTACHED,
      IfcElementInspectionProcessState.IFC_ELEMENT_ENTITY_TAB_OPENED,
    ], state);
  }
}
