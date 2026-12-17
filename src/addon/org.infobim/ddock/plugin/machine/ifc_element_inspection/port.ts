import type { IfcElementInspectionStateValue } from './state';

/** What the statechart's guards and actions ask of the machine. */
export interface IfcElementInspectionHandlerPort {
  /** Whether the machine may go from its current state to this one. */
  canTransitTo(state: IfcElementInspectionStateValue): boolean;
  /** Records that the machine entered the state. */
  performStateTransition(state: IfcElementInspectionStateValue): void;
}

/**
 * What inspecting an element is asked with: the double click on it in the view of its model, or, to read an element again,
 * its GlobalId.
 */
export type IfcElementInspectionRequest =
  | {
      /** The path of the IFC file whose tab was double clicked. */
      item: string;
      /** Where the double click was, in normalized device coordinates (-1 to 1, y up). */
      x: number;
      y: number;
    }
  | {
      /** The path of the IFC file that holds the element, relative to the project. */
      item: string;
      /** The GlobalId of the element. */
      globalId: string;
    };
