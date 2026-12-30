import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { askDrawingSheetDraft } from '@/addon/org.infobim/ddock/adapter/drawing-sheet-dialog';
import { DrawingSheetAddCancelledError } from '@/addon/org.infobim/ddock/plugin/machine/drawing_sheet_add/port';

/** Asks the person for the number, title, discipline, revision and scale of the new sheet. Closing the form gives the creation up. */
export class DrawingSheetFieldsNamedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.drawing_sheet_fields_named',
    description: 'Ask the person for the number, title, discipline, revision and scale of the new drawing sheet.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const template = String(context.parameters.template ?? '');
    const templateName = String(context.parameters.templateName ?? '');
    if (!template) throw new Error('The new drawing sheet has no template.');
    const draft = await askDrawingSheetDraft(templateName || template);
    if (draft === null) throw new DrawingSheetAddCancelledError();
    context.etl.write('drawing_sheet_add', context.requestId, context.state, {
      phase: 'done',
      entity: { template },
      result: draft,
    });
  }
}
