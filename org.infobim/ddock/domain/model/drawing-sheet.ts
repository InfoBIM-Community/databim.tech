/** The dataset id of a drawing sheet in the entity repository, so its saver can find it. */
export const DRAWING_SHEET_GROUP = 'drawing-sheets';

/** The entity type of a drawing sheet tab. */
export const DRAWING_SHEET_TYPE = 'DrawingSheet';

/** The entity type of a sheet template, as the project lists it. */
export const SHEET_TEMPLATE_TYPE = 'SheetTemplate';

/** A drawing sheet as `infobim drawing --drawing-sheet --list` lists it. */
export type DrawingSheetSummary = {
  guid: string;
  name: string;
  number: string;
  template: string;
  file: string;
  generated_dxf: string | null;
};

/** A drawing sheet as `infobim drawing --drawing-sheet --guid <GlobalId> --inspect` answers it. */
export type DrawingSheet = DrawingSheetSummary & {
  discipline: string;
  revision: string;
  scale: string;
  paper_size: string;
  title_block: Record<string, string>;
  ifc_class: string;
};

/** A sheet template as `infobim drawing --sheet-template --list` lists it. */
export type SheetTemplate = {
  global_id: string;
  name: string;
  drawing: string;
  paper_size: string;
  title_block_fields: string[];
};

/** The fields the person gives when a sheet is created. */
export type DrawingSheetDraft = {
  number: string;
  title: string;
  discipline: string;
  revision: string;
  scale: string;
};
