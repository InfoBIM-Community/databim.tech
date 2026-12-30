import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { EntitySaver } from '@/ontobdc/shared/domain/model/entity-saver';
import { drawingSheetChangesOf } from '@/addon/org.infobim/ddock/adapter/drawing-sheet-format';
import { openDrawingSheet } from '@/addon/org.infobim/ddock/adapter/drawing-sheet-entity';
import { updateDrawingSheet } from '@/addon/org.infobim/ddock/adapter/drawing-sheets';
import { DRAWING_SHEET_GROUP } from '@/addon/org.infobim/ddock/domain/model/drawing-sheet';

/**
 * Saves a drawing sheet through `infobim drawing --drawing-sheet --guid --update`, which writes the sheet fields
 * and the title-block values, then reads the sheet again so the tab shows what was saved.
 */
export const saver: EntitySaver = {
  handles: (group) => group.id === DRAWING_SHEET_GROUP,

  async save(id, changes): Promise<void> {
    const payload = drawingSheetChangesOf(changes);
    if (Object.keys(payload).length === 0) throw new Error('The sheet update names no field.');
    await updateDrawingSheet(id, payload, 'org_infobim_drawing_sheet_save');
  },

  async refresh(id, source): Promise<void> {
    const found = EntityRepository.getInstance().find(id);
    if (!found || found.group.id !== DRAWING_SHEET_GROUP) throw new Error(`The drawing sheet ${id} is not in the repository of entities.`);
    await openDrawingSheet(id, source);
  },
};
