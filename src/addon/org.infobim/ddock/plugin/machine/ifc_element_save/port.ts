import type { IfcElementSaveStateValue } from './state';

/** What the statechart's guards and actions ask of the machine. */
export interface IfcElementSaveHandlerPort {
  /** Whether the machine may go from its current state to this one. */
  canTransitTo(state: IfcElementSaveStateValue): boolean;
  /** Records that the machine entered the state. */
  performStateTransition(state: IfcElementSaveStateValue): void;
}

/** What saving an element is asked with. */
export type IfcElementSaveRequest = {
  /** The GlobalId of the element. */
  id: string;
  /** The changes, by the key of the field (`fieldKey`): the property of a property set is `<set>.<property>`. */
  changes: Record<string, string>;
};
