import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { createDrawingSheet } from '@/addon/org.infobim/ddock/adapter/drawing-sheets';
import type { DrawingSheetDraft } from '@/addon/org.infobim/ddock/domain/model/drawing-sheet';

/** Creates the sheet with `infobim drawing --drawing-sheet --create`. */
export class DrawingSheetCreatedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.drawing_sheet_created',
    description: 'Create the drawing sheet from the chosen template.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const named = context.etl.read('drawing_sheet_add', context.requestId, 'drawing_sheet_fields_named');
    const template = (named?.entity as { template?: string } | undefined)?.template;
    const draft = named?.result as DrawingSheetDraft | undefined;
    if (!template || !draft?.number || !draft.title || !draft.discipline || !draft.revision || !draft.scale) {
      throw new Error('The drawing sheet was not named before it is created.');
    }
    const sheet = await createDrawingSheet(template, draft, 'drawing_sheet_add');
    context.etl.write('drawing_sheet_add', context.requestId, context.state, {
      phase: 'done',
      entity: { template },
      result: { guid: sheet.guid },
    });
  }
}
