import { ContainerFileRepository } from '@/ontobdc/shared/adapter/container-file-repository';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { askDrawingPlacement } from '@/addon/org.infobim/ddock/adapter/drawing-placement-dialog';
import { federatedStoreys } from '@/addon/org.infobim/ddock/adapter/federated-storeys';
import { imageSizeMm, imageSizePx, pdfPageCount, pdfPageSizeMm, type PaperKind } from '@/addon/org.infobim/ddock/adapter/paper-drawing';
import { DrawingAddCancelledError } from '@/addon/org.infobim/ddock/plugin/machine/drawing_add/port';

/**
 * Asks the person where the drawing goes and how it was drawn, in a form with Confirm and Cancel: the storey of the federation, the page of a PDF, the
 * scale and, for an image, its resolution. It reads the size of the paper from the file (a page of a PDF in points, an image in pixels at its resolution),
 * for the federation to place it. A federation with no storey has nowhere to put the drawing, and fails. Cancelling the form gives the adding up.
 */
export class DrawingPlacementChosenCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.drawing_placement_chosen',
    description: 'Ask the person for the storey, the page and the scale of the drawing.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const chosen = context.etl.read('drawing_add', context.requestId, 'drawing_file_chosen');
    const { file, kind } = (chosen?.entity ?? {}) as { file?: string; kind?: PaperKind };
    if (!file || !kind) throw new Error('No file was chosen before the placement of the drawing is asked.');
    const folder = ContainerRepository.getInstance().get()?.folder;
    if (!folder) throw new Error('There is no open container to read the drawing from.');

    const bytes = await ContainerFileRepository.of(folder).file(file);
    const storeys = await federatedStoreys();
    if (storeys.length === 0) throw new Error(translate('drawing.add.noStoreys'));
    const pages = kind === 'pdf' ? await pdfPageCount(bytes) : 1;

    const answer = await askDrawingPlacement({ file, kind, pages, storeys });
    if (answer === null) throw new DrawingAddCancelledError();

    if (kind === 'image' && answer.dpi === null) throw new Error('The form of the placement of an image answered with no resolution.');
    const paper = kind === 'pdf' ? await pdfPageSizeMm(bytes, answer.page) : imageSizeMm(await imageSizePx(bytes), answer.dpi as number);
    context.etl.write('drawing_add', context.requestId, context.state, {
      phase: 'done',
      entity: { file, kind },
      result: { storey: answer.storey, page: answer.page, pages, denominator: answer.denominator, widthMm: paper.width, heightMm: paper.height },
    });
  }
}
