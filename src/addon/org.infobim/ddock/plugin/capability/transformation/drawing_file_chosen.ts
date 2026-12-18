import { documentPath } from '@/ontobdc/shared/adapter/container-documents';
import { pickDocument } from '@/ontobdc/shared/adapter/document-picker';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { PAPER_EXTENSIONS, paperKindOf } from '@/addon/org.infobim/ddock/adapter/paper-drawing';
import { DrawingAddCancelledError } from '@/addon/org.infobim/ddock/plugin/machine/drawing_add/port';

/** Asks the person for the PDF or the image in the file chooser of the container, which lists only those. Closing the chooser gives the adding up. */
export class DrawingFileChosenCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.drawing_file_chosen',
    description: 'Ask the person for the PDF or the image of the container that is the drawing.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const iri = await pickDocument({ extensions: PAPER_EXTENSIONS });
    if (iri === null) throw new DrawingAddCancelledError();
    const file = documentPath(iri);
    const kind = paperKindOf(file);
    if (kind === null) throw new Error(`The file ${file} is not a PDF or an image.`);

    context.etl.write('drawing_add', context.requestId, context.state, {
      phase: 'done',
      entity: { file, kind },
      result: {},
    });
  }
}
