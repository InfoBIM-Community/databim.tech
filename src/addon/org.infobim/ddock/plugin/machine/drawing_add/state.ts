/** The states of adding a PDF to the project as a drawing. Only states worth going on from. */
export const DrawingAddState = {
  UNDEFINED: 'undefined',
  DRAWING_FILE_CHOSEN: 'drawing_file_chosen',
  DRAWING_PLACEMENT_CHOSEN: 'drawing_placement_chosen',
  DRAWING_FEDERATED: 'drawing_federated',
  DRAWINGS_LISTED: 'drawings_listed',
} as const;

export type DrawingAddStateValue = (typeof DrawingAddState)[keyof typeof DrawingAddState];
