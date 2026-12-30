import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { drawingSheetOf, drawingSheetsOf, sheetTemplatesOf, sheetUpdateJson } from '@/addon/org.infobim/ddock/adapter/drawing-sheet-format';
import type { DrawingSheet, DrawingSheetDraft, DrawingSheetSummary, SheetTemplate } from '@/addon/org.infobim/ddock/domain/model/drawing-sheet';

/** The drawing sheets of the federation, as `infobim drawing --drawing-sheet --list` lists them now. */
export async function readDrawingSheets(source: string): Promise<DrawingSheetSummary[]> {
  const result = await requestCommand('infobim drawing --drawing-sheet --list', source);
  return drawingSheetsOf(result.stdout);
}

/** The sheet templates of the project, as `infobim drawing --sheet-template --list` lists them now. */
export async function readSheetTemplates(source: string): Promise<SheetTemplate[]> {
  const result = await requestCommand('infobim drawing --sheet-template --list', source);
  return sheetTemplatesOf(result.stdout);
}

/** One drawing sheet, as `infobim drawing --drawing-sheet --guid <GlobalId> --inspect` answers it. */
export async function inspectDrawingSheet(guid: string, source: string): Promise<DrawingSheet> {
  const result = await requestCommand(`infobim drawing --drawing-sheet --guid ${quoted(guid)} --inspect`, source);
  return drawingSheetOf(result.stdout);
}

/** Creates a sheet from a template. The create command requires number, title, discipline, revision and scale. */
export async function createDrawingSheet(template: string, draft: DrawingSheetDraft, source: string): Promise<DrawingSheet> {
  const result = await requestCommand(
    `infobim drawing --drawing-sheet --create --template ${quoted(template)} --number ${quoted(draft.number)} --title ${quoted(draft.title)} --discipline ${quoted(draft.discipline)} --revision ${quoted(draft.revision)} --scale ${quoted(draft.scale)}`,
    source,
  );
  return drawingSheetOf(result.stdout);
}

/** Writes the fields of a sheet with `infobim drawing --drawing-sheet --guid <GlobalId> --update`. */
export async function updateDrawingSheet(guid: string, changes: Record<string, string>, source: string): Promise<DrawingSheet> {
  if (Object.keys(changes).length === 0) throw new Error('The sheet update names no field.');
  const result = await requestCommand(
    `infobim drawing --drawing-sheet --guid ${quoted(guid)} --update '${sheetUpdateJson(changes)}'`,
    source,
  );
  return drawingSheetOf(result.stdout);
}

/** Writes the filled DXF of a sheet and returns the sheet with `generated_dxf` set. */
export async function generateDrawingSheet(guid: string, source: string): Promise<DrawingSheet> {
  const result = await requestCommand(`infobim drawing --drawing-sheet --guid ${quoted(guid)} --generate`, source);
  return drawingSheetOf(result.stdout);
}
