import type { DrawingSheet, DrawingSheetSummary, SheetTemplate } from '../domain/model/drawing-sheet';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown, what: string): string => {
  if (typeof value !== 'string') throw new Error(`The ${what} is missing.`);
  return value;
};

const optionalText = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new Error('A drawing sheet listed a generated DXF that is not a path.');
  return value;
};

/** The `content` of a CLI answer, whether stdout is already parsed or still JSON. */
export function cliContent(stdout: unknown): Record<string, unknown> {
  const parsed = typeof stdout === 'string' ? parseJson(stdout) : stdout;
  if (!isRecord(parsed) || !isRecord(parsed.content)) throw new Error('The command did not answer with content.');
  return parsed.content;
}

function parseJson(stdout: string): unknown {
  try {
    return JSON.parse(stdout) as unknown;
  } catch {
    throw new Error('The command did not answer with JSON.');
  }
}

function summaryOf(value: unknown): DrawingSheetSummary {
  if (!isRecord(value)) throw new Error('A drawing sheet was listed without its fields.');
  return {
    guid: text(value.guid, 'GlobalId of a drawing sheet'),
    name: text(value.name, 'name of a drawing sheet'),
    number: text(value.number, 'number of a drawing sheet'),
    template: text(value.template, 'template of a drawing sheet'),
    file: text(value.file, 'file of a drawing sheet'),
    generated_dxf: optionalText(value.generated_dxf),
  };
}

function titleBlockOf(value: unknown): Record<string, string> {
  if (!isRecord(value)) throw new Error('The drawing sheet has no title block.');
  const fields: Record<string, string> = {};
  for (const [tag, field] of Object.entries(value)) {
    if (typeof field !== 'string') throw new Error(`The title block field ${tag} is not text.`);
    fields[tag] = field;
  }
  return fields;
}

/** The sheets `infobim drawing --drawing-sheet --list` answers. */
export function drawingSheetsOf(stdout: unknown): DrawingSheetSummary[] {
  const sheets = cliContent(stdout).sheets;
  if (!Array.isArray(sheets)) throw new Error('The listing of the drawing sheets carries no sheets.');
  return sheets.map(summaryOf);
}

/** The sheet `infobim drawing --drawing-sheet --guid --inspect|--update|--generate|--create` answers. */
export function drawingSheetOf(stdout: unknown): DrawingSheet {
  const sheet = cliContent(stdout).sheet;
  if (!isRecord(sheet)) throw new Error('The drawing sheet command answered without the sheet.');
  return {
    ...summaryOf(sheet),
    discipline: text(sheet.discipline, 'discipline of the drawing sheet'),
    revision: text(sheet.revision, 'revision of the drawing sheet'),
    scale: text(sheet.scale, 'scale of the drawing sheet'),
    paper_size: text(sheet.paper_size, 'paper size of the drawing sheet'),
    title_block: titleBlockOf(sheet.title_block),
    ifc_class: text(sheet.ifc_class, 'IFC class of the drawing sheet'),
  };
}

function templateOf(value: unknown): SheetTemplate {
  if (!isRecord(value)) throw new Error('A sheet template was listed without its fields.');
  const fields = value.title_block_fields;
  if (!Array.isArray(fields) || fields.some((field) => typeof field !== 'string')) {
    throw new Error('A sheet template was listed without its title block fields.');
  }
  return {
    global_id: text(value.global_id, 'GlobalId of a sheet template'),
    name: text(value.name, 'name of a sheet template'),
    drawing: text(value.drawing, 'drawing of a sheet template'),
    paper_size: text(value.paper_size, 'paper size of a sheet template'),
    title_block_fields: fields as string[],
  };
}

/** The templates `infobim drawing --sheet-template --list` answers. */
export function sheetTemplatesOf(stdout: unknown): SheetTemplate[] {
  const templates = cliContent(stdout).templates;
  if (!Array.isArray(templates)) throw new Error('The listing of the sheet templates carries no templates.');
  return templates.map(templateOf);
}

/** The JSON of a sheet update, with apostrophes escaped for the command parser. */
export function sheetUpdateJson(changes: Record<string, string>): string {
  return JSON.stringify(changes).replaceAll("'", '\\u0027');
}

/**
 * Whether a finished command can have changed the sheets or templates the Data Environment lists.
 * The listings themselves (`--drawing-sheet --list`, `--sheet-template --list`) and reads (`--inspect`) do not.
 */
export function drawingSheetsChangedBy(command: string): boolean {
  const line = command.trim();
  if (/^infobim drawing --drawing-sheet --list(?:\s|$)/.test(line)) return false;
  if (/^infobim drawing --sheet-template --list(?:\s|$)/.test(line)) return false;
  if (/^infobim drawing --drawing-sheet\b/.test(line) && /(?:^|\s)--inspect(?:\s|$)/.test(line)) return false;
  if (/^infobim drawing --drawing-sheet\b/.test(line)) return true;
  if (/^infobim drawing --sheet-template\b/.test(line)) return true;
  return /^infobim project --entity\b/.test(line) && /(?:^|\s)--(?:create|update|delete)(?:\s|$)/.test(line);
}

/**
 * The `--drawing-sheet --update` payload of the changes of an entity tab.
 * Sheet fields keep their names; title-block fields arrive as `EPset_TitleBlock.<tag>`.
 */
export function drawingSheetChangesOf(changes: Record<string, string>): Record<string, string> {
  const payload: Record<string, string> = {};
  const titleBlock: Record<string, string> = {};
  for (const [key, value] of Object.entries(changes)) {
    if (key.startsWith('EPset_TitleBlock.')) {
      titleBlock[key.slice('EPset_TitleBlock.'.length)] = value;
      continue;
    }
    if (key.startsWith('EPset_Sheet.')) continue;
    payload[key] = value;
  }
  if (Object.keys(titleBlock).length > 0) {
    return { ...payload, ...titleBlock };
  }
  return payload;
}
