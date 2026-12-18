import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';

const SOURCE = 'org_infobim_drawing_federated';

/** The title the federated drawing takes: the name of the file, and the page when the PDF has more than one. */
function titleOf(file: string, page: number, pages: number): string {
  const name = file.slice(file.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '');
  return pages > 1 ? `${name} - ${page}` : name;
}

/**
 * Puts the page of the PDF, or the image, in the federation as a layout of a DXF is put, in the storey, at the scale, with
 * `infobim drawing --view <file> --federate-paper <title> --storey <GlobalId> --page <page> --scale 1:<denominator> --paper-width <mm> --paper-height <mm>`:
 * an annotation that refers to the file and the page, and that the 3D view draws.
 */
export class DrawingFederatedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.drawing_federated',
    description: 'Put the page of the PDF, or the image, in the federation as a drawing, in the storey, at the scale.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    const chosen = context.etl.read('drawing_add', context.requestId, 'drawing_placement_chosen');
    const file = (chosen?.entity as { file?: string } | undefined)?.file;
    const placement = (chosen?.result ?? {}) as { storey?: string; page?: number; pages?: number; denominator?: number; widthMm?: number; heightMm?: number };
    const { storey, page, pages, denominator, widthMm, heightMm } = placement;
    if (!file || !storey || page === undefined || pages === undefined || denominator === undefined || widthMm === undefined || heightMm === undefined) {
      throw new Error('The file, the storey, the page, the scale and the paper were not chosen before the drawing is federated.');
    }

    await requestCommand(
      `infobim drawing --view ${quoted(file)} --federate-paper ${quoted(titleOf(file, page, pages))} --storey ${quoted(storey)} --page ${page} --scale 1:${denominator} --paper-width ${widthMm} --paper-height ${heightMm}`,
      SOURCE,
    );

    context.etl.write('drawing_add', context.requestId, context.state, { phase: 'done', entity: { file }, result: { page, denominator } });
  }
}
