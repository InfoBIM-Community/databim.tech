import { CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import type { IfcDrawingWindow } from '@/addon/org.infobim/ddock/domain/model/ifc-mesh';
import { paperKindOf, renderPaper } from '@/addon/org.infobim/ddock/adapter/paper-drawing';

/** A drawing on paper, a page of a PDF or an image, as an object of a 3D scene. */
export type PaperView = {
  /** How many metres one unit of the drawing is: the drawing is in millimetres of the building. */
  metresPerUnit: number;
  /** The paper as a plane lying flat in the XY plane, in the units and the coordinates of the drawing; it lives as long as the view does. */
  solid(): Group;
  dispose(): void;
};

/** The unit of the drawing: the millimetre of the building. */
const METRES_PER_UNIT = 0.001;

/**
 * The page of a PDF, or the image, drawn on the paper the layout frames: the paper is the window of the layout, in metres, and the
 * drawing is in millimetres, from the corner of the window, which is the origin of the drawing.
 *
 * Raises:
 *   Error: the file is not a PDF or an image, the page is not a number from one, or the layout frames no window.
 */
export async function createPaperView(file: Blob, drawing: string, layout: string, windows: IfcDrawingWindow[]): Promise<PaperView> {
  const kind = paperKindOf(drawing);
  if (kind === null) throw new Error(`The drawing ${drawing} is not a PDF or an image.`);
  if (windows.length !== 1) throw new Error(`The page ${layout} of ${drawing} frames ${windows.length} windows, and the paper is one.`);
  const page = Number(layout);
  if (!Number.isInteger(page) || page < 1) throw new Error(`The page ${layout} of ${drawing} is not a number from 1.`);

  const [{ minX, minY, maxX, maxY }] = windows;
  const width = (maxX - minX) / METRES_PER_UNIT;
  const height = (maxY - minY) / METRES_PER_UNIT;
  const canvas = await renderPaper(file, kind, page);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const geometry = new PlaneGeometry(width, height);
  const material = new MeshBasicMaterial({ map: texture, side: DoubleSide });
  const plane = new Mesh(geometry, material);
  plane.position.set(width / 2, height / 2, 0);
  const group = new Group();
  group.add(plane);

  return {
    metresPerUnit: METRES_PER_UNIT,
    solid: () => group,
    dispose: () => {
      texture.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
