import { isLabels } from '@/addon/org.infobim/ddock/adapter/ifc-labels';

/**
 * The group of the fields of the IfcProject that are its units, in the tab of the entity: the name of the entity of IFC that holds them,
 * which is also what titles the block, beside the name InfoBIM gives it. The property sets are groups too, and a set has no such name.
 */
export const IFC_UNITS_GROUP = 'IfcUnitAssignment';

/** A type of unit of the IfcProject, as `infobim ifc --units` lists it: the unit it has (none when it has none) and the units it can be given. */
export type IfcUnitField = { name: string; labels: Record<string, string>; editable: boolean; datatype: string; values: string[]; options: string[] };

/** The units of the IfcProject: the group that holds them, what titles it in each language, and a field for each type of unit. */
export type IfcUnits = { group: string; labels: Record<string, string>; units: IfcUnitField[] };

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');

/** Whether the value is the answer of `infobim ifc --units` listing the units of the IfcProject. */
export const isIfcUnits = (value: unknown): value is IfcUnits => {
  const answer = value as { group?: unknown; labels?: unknown; units?: unknown } | null;
  return answer !== null && typeof answer === 'object' && answer.group === IFC_UNITS_GROUP && isLabels(answer.labels) && Array.isArray(answer.units) &&
    answer.units.every((unit: { name?: unknown; labels?: unknown; editable?: unknown; datatype?: unknown; values?: unknown; options?: unknown }) =>
      typeof unit?.name === 'string' && isLabels(unit.labels) && typeof unit.editable === 'boolean' && typeof unit.datatype === 'string' &&
      isStrings(unit.values) && isStrings(unit.options));
};
