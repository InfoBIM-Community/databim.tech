import { ProcessStateAdapter } from '@/ontobdc/shared/adapter/process-state';
import type { DrawingAddProcessStatePort } from './port';

/** The states of adding a PDF to the project as a drawing. Only states worth going on from. */
export class DrawingAddProcessState extends ProcessStateAdapter implements DrawingAddProcessStatePort {
  static readonly UNDEFINED = new DrawingAddProcessState('__undefined__');
  static readonly DRAWING_FILE_CHOSEN = new DrawingAddProcessState('__drawing_file_chosen__');
  static readonly DRAWING_PLACEMENT_CHOSEN = new DrawingAddProcessState('__drawing_placement_chosen__');
  static readonly DRAWING_FEDERATED = new DrawingAddProcessState('__drawing_federated__');
  static readonly DRAWINGS_LISTED = new DrawingAddProcessState('__drawings_listed__');

  static getState(state: string): DrawingAddProcessState {
    return ProcessStateAdapter.named([
      DrawingAddProcessState.UNDEFINED,
      DrawingAddProcessState.DRAWING_FILE_CHOSEN,
      DrawingAddProcessState.DRAWING_PLACEMENT_CHOSEN,
      DrawingAddProcessState.DRAWING_FEDERATED,
      DrawingAddProcessState.DRAWINGS_LISTED,
    ], state);
  }
}
