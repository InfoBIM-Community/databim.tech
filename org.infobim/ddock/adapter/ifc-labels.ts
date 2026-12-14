/** Whether the value is the labels InfoBIM gives an attribute or a property of IFC: its names by language (none, when the IFC dictionary has none). */
export const isLabels = (value: unknown): value is Record<string, string> =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every((label) => typeof label === 'string');
