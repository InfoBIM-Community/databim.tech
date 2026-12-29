import { ProcessStateAdapter } from '@/ontobdc/shared/adapter/process-state';
import type { IfcElementSelectionProcessStatePort } from './port';

/** The states of selecting an element in the 3D view of an IFC tab. Only states worth going on from. */
export class IfcElementSelectionProcessState extends ProcessStateAdapter implements IfcElementSelectionProcessStatePort {
  static readonly UNDEFINED = new IfcElementSelectionProcessState('__undefined__');
  static readonly IFC_VIEW_FOUND = new IfcElementSelectionProcessState('__ifc_view_found__');
  static readonly IFC_MESH_PICKED = new IfcElementSelectionProcessState('__ifc_mesh_picked__');
  static readonly IFC_ELEMENT_IDENTIFIED = new IfcElementSelectionProcessState('__ifc_element_identified__');
  static readonly IFC_ELEMENT_HIGHLIGHTED = new IfcElementSelectionProcessState('__ifc_element_highlighted__');
  static readonly IFC_ELEMENT_SELECTED = new IfcElementSelectionProcessState('__ifc_element_selected__');

  static getState(state: string): IfcElementSelectionProcessState {
    return ProcessStateAdapter.named([
      IfcElementSelectionProcessState.UNDEFINED,
      IfcElementSelectionProcessState.IFC_VIEW_FOUND,
      IfcElementSelectionProcessState.IFC_MESH_PICKED,
      IfcElementSelectionProcessState.IFC_ELEMENT_IDENTIFIED,
      IfcElementSelectionProcessState.IFC_ELEMENT_HIGHLIGHTED,
      IfcElementSelectionProcessState.IFC_ELEMENT_SELECTED,
    ], state);
  }
}
