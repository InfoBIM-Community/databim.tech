/** The states of saving the changes made to an IFC element in its entity tab. Only states worth going on from. */
export const IfcElementSaveState = {
  UNDEFINED: 'undefined',
  IFC_PROJECT_NAME_CHECKED: 'ifc_project_name_checked',
  IFC_ELEMENT_FIELDS_SAVED: 'ifc_element_fields_saved',
  IFC_PROJECT_TITLE_SAVED: 'ifc_project_title_saved',
  IFC_PROJECT_UNITS_SAVED: 'ifc_project_units_saved',
  IFC_ELEMENT_PROPERTY_SETS_SAVED: 'ifc_element_property_sets_saved',
} as const;

export type IfcElementSaveStateValue = (typeof IfcElementSaveState)[keyof typeof IfcElementSaveState];
