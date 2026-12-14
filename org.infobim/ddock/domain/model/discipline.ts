/** The disciplines of the AECO taxonomy (`taxonomy/discipline.ttl` of the data center). */
export const DISCIPLINES = ['Architectural', 'Facade', 'Structural', 'MEP', 'Mechanical', 'Electrical', 'Plumbing', 'Lighting', 'FireLifeSafety', 'Masterplan', 'Civil'] as const;
export type Discipline = (typeof DISCIPLINES)[number];
