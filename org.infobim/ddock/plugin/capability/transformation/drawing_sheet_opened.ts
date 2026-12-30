import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { openDrawingSheet } from '@/addon/org.infobim/ddock/adapter/drawing-sheet-entity';

/** Opens the entity tab of the sheet that was just created, so its title-block fields can be filled. */
export class DrawingSheetOpenedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.drawing_sheet_opened',
    description: 'Open the drawing sheet as an entity tab.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const created = context.etl.read('drawing_sheet_add', context.requestId, 'drawing_sheet_created');
    const guid = (created?.result as { guid?: string } | undefined)?.guid;
    if (!guid) throw new Error('The drawing sheet was not created before it is opened.');
    await openDrawingSheet(guid, 'drawing_sheet_add');
    context.etl.write('drawing_sheet_add', context.requestId, context.state, {
      phase: 'done',
      entity: { guid },
      result: { guid },
    });
  }
}
