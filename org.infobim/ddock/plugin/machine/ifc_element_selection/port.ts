import type { ProcessStatePort, StateEvaluatorPort, StateTransitionHandlerPort } from '@/ontobdc/shared/domain/model/worker';

/** Base contract of the states of ifc_element_selection. */
export type IfcElementSelectionProcessStatePort = ProcessStatePort;

/** Says which state a run of ifc_element_selection is already in. */
export type IfcElementSelectionStateEvaluatorPort = StateEvaluatorPort<IfcElementSelectionProcessStatePort>;

export interface IfcElementSelectionStateTransitionHandlerPort extends StateTransitionHandlerPort<IfcElementSelectionProcessStatePort> {
  /** Walks the statechart to a final state. */
  execute(): Promise<IfcElementSelectionProcessStatePort>;
}

/** What selecting an element is asked with. */
export type IfcElementSelectionRequest = {
  /** The path of the IFC file whose tab was clicked. */
  item: string;
  /** Where the click was, in normalized device coordinates (-1 to 1, y up). */
  x: number;
  y: number;
};
