import type { ProcessStatePort, StateEvaluatorPort, StateTransitionHandlerPort } from '@/ontobdc/shared/domain/model/worker';

/** Base contract of the states of ifc_element_save. */
export type IfcElementSaveProcessStatePort = ProcessStatePort;

/** Says which state a run of ifc_element_save is already in. */
export type IfcElementSaveStateEvaluatorPort = StateEvaluatorPort<IfcElementSaveProcessStatePort>;

export interface IfcElementSaveStateTransitionHandlerPort extends StateTransitionHandlerPort<IfcElementSaveProcessStatePort> {
  /** Walks the statechart to a final state. */
  execute(): Promise<IfcElementSaveProcessStatePort>;
}

/** What saving an element is asked with. */
export type IfcElementSaveRequest = {
  /** The GlobalId of the element. */
  id: string;
  /** The changes, by the key of the field (`fieldKey`): the property of a property set is `<set>.<property>`. */
  changes: Record<string, string>;
};
