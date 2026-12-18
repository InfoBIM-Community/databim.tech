import { CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import type { IfcDrawingWindow } from '@/addon/org.infobim/ddock/domain/model/ifc-mesh';
import { paperKindOf, renderPaper } from '@/addon/org.infobim/ddock/adapter/paper-drawing';

/** A drawing on paper, a page of a PDF or an image, as an object of a 3D scene. */
export type PaperView = {
  /** How many metres one unit of the drawing is: the drawing is in millimetres of the building. */
  metresPerUnit: number;
  /** The paper as a plane lying flat in the XY plane, in the units and the coordinates of the drawing; it lives as long as the view does. */
  solid(): Group;
  /**
   * Makes the white of the paper transparent, or opaque again: the ink keeps its color and its weight (the less white a point is, the more opaque), and what is behind
   * the paper, the model and the background of the view, shows through where the paper is white.
   */
  setTransparent(on: boolean): void;
  /** Lifts the dark ink toward white while the white is transparent, for a dark background: black lines would not be seen on it; saturated colors stay as they are. */
  setDark(on: boolean): void;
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
export async function createPaperView(file: Blob, drawing: string, layout: string, windows: IfcDrawingWindow[], transparent: boolean, dark: boolean): Promise<PaperView> {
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
  // The white of the paper becomes transparent by taking it out of every color: the whitest part of a color is the part that is paper, and what is left is ink, with its
  // own color and an opacity that says how much of it there is (black is all ink, white is none). Over a white background the picture is the same as the opaque paper.
  const whiteOut = { value: 1 };
  const darkBackground = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWhiteOut = whiteOut;
    shader.uniforms.uDark = darkBackground;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWhiteOut;\nuniform float uDark;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uWhiteOut > 0.5) {
          float paper = min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b);
          float ink = 1.0 - paper;
          diffuseColor.rgb = ink > 0.0 ? (diffuseColor.rgb - paper) / ink : vec3(0.0);
          if (uDark > 0.5) {
            float lift = 1.0 - max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
            diffuseColor.rgb = diffuseColor.rgb * (1.0 - lift) + lift;
          }
          diffuseColor.a = ink;
        }`,
      );
  };
  const setTransparent = (on: boolean): void => {
    whiteOut.value = on ? 1 : 0;
    material.transparent = on;
    material.depthWrite = !on;
  };
  setTransparent(transparent);
  const setDark = (on: boolean): void => {
    darkBackground.value = on ? 1 : 0;
  };
  setDark(dark);
  const plane = new Mesh(geometry, material);
  plane.position.set(width / 2, height / 2, 0);
  const group = new Group();
  group.add(plane);

  return {
    metresPerUnit: METRES_PER_UNIT,
    solid: () => group,
    setTransparent,
    setDark,
    dispose: () => {
      texture.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
