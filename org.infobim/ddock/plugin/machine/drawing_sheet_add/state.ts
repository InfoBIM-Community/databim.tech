import { ProcessStateAdapter } from '@/ontobdc/shared/adapter/process-state';
import type { DrawingSheetAddProcessStatePort } from './port';

/** The states of creating a drawing sheet from a template. */
export class DrawingSheetAddProcessState extends ProcessStateAdapter implements DrawingSheetAddProcessStatePort {
  static readonly UNDEFINED = new DrawingSheetAddProcessState('__undefined__');
  static readonly DRAWING_SHEET_FIELDS_NAMED = new DrawingSheetAddProcessState('__drawing_sheet_fields_named__');
  static readonly DRAWING_SHEET_CREATED = new DrawingSheetAddProcessState('__drawing_sheet_created__');
  static readonly DRAWING_SHEET_OPENED = new DrawingSheetAddProcessState('__drawing_sheet_opened__');

  static getState(state: string): DrawingSheetAddProcessState {
    return ProcessStateAdapter.named([
      DrawingSheetAddProcessState.UNDEFINED,
      DrawingSheetAddProcessState.DRAWING_SHEET_FIELDS_NAMED,
      DrawingSheetAddProcessState.DRAWING_SHEET_CREATED,
      DrawingSheetAddProcessState.DRAWING_SHEET_OPENED,
    ], state);
  }
}
