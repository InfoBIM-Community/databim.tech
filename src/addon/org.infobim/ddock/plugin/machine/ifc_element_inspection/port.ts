import type { ProcessStatePort, StateEvaluatorPort, StateTransitionHandlerPort } from '@/ontobdc/shared/domain/model/worker';

/** Base contract of the states of ifc_element_inspection. */
export type IfcElementInspectionProcessStatePort = ProcessStatePort;

/** Says which state a run of ifc_element_inspection is already in. */
export type IfcElementInspectionStateEvaluatorPort = StateEvaluatorPort<IfcElementInspectionProcessStatePort>;

export interface IfcElementInspectionStateTransitionHandlerPort extends StateTransitionHandlerPort<IfcElementInspectionProcessStatePort> {
  /** Walks the statechart to a final state. */
  execute(): Promise<IfcElementInspectionProcessStatePort>;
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
