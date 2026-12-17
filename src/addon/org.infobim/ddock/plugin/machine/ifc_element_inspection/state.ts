/** The states of inspecting the element double clicked in the 3D view of an IFC tab. Only states worth going on from. */
export const IfcElementInspectionState = {
  UNDEFINED: 'undefined',
  INSPECTED_ELEMENT_IDENTIFIED: 'inspected_element_identified',
  IFC_ELEMENT_INSPECTED: 'ifc_element_inspected',
  IFC_ELEMENT_PROPERTY_SETS_LISTED: 'ifc_element_property_sets_listed',
  IFC_ELEMENT_PROPERTY_SETS_COMPLETED: 'ifc_element_property_sets_completed',
  IFC_PROJECT_UNITS_LISTED: 'ifc_project_units_listed',
  IFC_ELEMENT_ENTITY_ATTACHED: 'ifc_element_entity_attached',
  IFC_ELEMENT_ENTITY_TAB_OPENED: 'ifc_element_entity_tab_opened',
} as const;

export type IfcElementInspectionStateValue =
  (typeof IfcElementInspectionState)[keyof typeof IfcElementInspectionState];
