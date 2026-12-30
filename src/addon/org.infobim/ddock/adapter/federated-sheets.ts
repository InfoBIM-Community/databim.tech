import { ContainerFileRepository } from '@/ontobdc/shared/adapter/container-file-repository';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import { viewsShowing } from '@/addon/org.infobim/ddock/adapter/open-ifc-views';
import { federatedElementPath } from '@/addon/org.infobim/ddock/domain/model/federated-element';

/** The property set that says the scale of a drawing of the federation, which is the size a page of a PDF, or an image, takes in the model. */
export const DRAWING_SET = 'EPset_Drawing';

/**
 * Draws the drawing of the federation again, as its file is now, in each open 3D view that shows it. Only the drawing is taken out and put back, so the
 * camera and the rest of the view stay as they are. With no view that shows it nothing is read.
 */
export async function redrawSheet(globalId: string): Promise<void> {
  const open = viewsShowing([globalId]);
  if (open.length === 0) return;
  const folder = ContainerRepository.getInstance().get()?.folder;
  if (!folder) throw new Error('There is no open container to read the drawing from.');
  const path = federatedElementPath(globalId);
  const bytes = await (await ContainerFileRepository.of(folder).file(path)).arrayBuffer();
  for (const { view } of open) {
    view.exclude([globalId]);
    await view.include(new Uint8Array(bytes.slice(0)), path);
  }
}
