import { Color, Group, Scene, Vector3 } from 'three';
import { DxfViewer } from 'dxf-viewer';
import robotoLatin from '@fontsource/roboto/files/roboto-latin-400-normal.woff?url';
import robotoLatinExt from '@fontsource/roboto/files/roboto-latin-ext-400-normal.woff?url';
import { EmptySheetError, originOf, sheetDxf, type Sheet } from '@/addon/org.infobim/ddock/adapter/viewer/drawing-sheets';
import { getTheme, onThemeChange } from '@/ontobdc/shared/adapter/theme';

export type DrawingLayer = { name: string; displayName: string; color: string };

/** One DXF drawing in a 2D view. */
export type DrawingView = {
  layers: DrawingLayer[];
  showLayer(name: string, show: boolean): void;
  /** How many metres one unit of the drawing is, from the units it declares. */
  metresPerUnit: number;
  /** The extent of the model, in the units and the coordinates of the drawing: the region that federating the drawing places in a storey. */
  bounds(): { minX: number; minY: number; maxX: number; maxY: number };
  /** The drawing as objects of a 3D scene, lying flat in the XY plane in the coordinates of the drawing; they live as long as the view does. */
  solid(): Group;
  /** The name of the sheet whose paper is on view; none while the model is. */
  readonly sheetOnView: string | undefined;
  /** Shows the whole paper of a sheet: what its layout draws and, in each viewport, the part of the model it frames. */
  showSheet(sheet: Sheet): Promise<void>;
  /** Shows the model again, the whole of it, with the pan and the zoom it had before a sheet. */
  showModel(): void;
  /** The whole drawing as an image whose longest side is `side` pixels, shaped like the drawing, with a thin margin so its outer lines are not cut. */
  image(side: number): Promise<{ blob: Blob; width: number; height: number }>;
  dispose(): void;
};

/** How many metres each drawing unit of the DXF header (`$INSUNITS`) is. */
const METRES_OF_UNIT: Record<number, number> = { 1: 0.0254, 2: 0.3048, 3: 1609.344, 4: 0.001, 5: 0.01, 6: 1, 7: 1000, 10: 0.9144, 14: 0.1, 15: 10, 16: 100 };

/** The metres of a drawing unit, as the header of the DXF text declares it. */
function metresOfDrawingUnit(text: string): number {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const at = lines.indexOf('$INSUNITS');
  const code = at < 0 ? 0 : Number(lines[at + 2]);
  const metres = METRES_OF_UNIT[code];
  if (metres === undefined) throw new Error(`The drawing does not declare drawing units that are known ($INSUNITS ${at < 0 ? 'is missing' : code}).`);
  return metres;
}

/** The share of the drawing left around it in its image. */
const MARGIN = 0.02;

/** Fonts for drawing texts, served by the app (Roboto, OFL); tried in order per glyph. */
const FONTS = [robotoLatin, robotoLatinExt];

/**
 * Draws a DXF drawing in `container` with dxf-viewer, which also pans (drag)
 * and zooms (wheel). Parsing runs in a Web Worker (dxf-worker.ts). This module
 * is loaded on demand, the first time a drawing opens. Each view holds a
 * WebGL context, which browsers limit (about 16 per page).
 */
export async function createDrawingView(container: HTMLElement, file: Blob): Promise<DrawingView> {
  const clearColor = new Color(getTheme() === 'light' ? '#f5f5f5' : '#1e1e1e');
  // dxf-viewer's own auto-resize would also follow the container down to 0×0 while the tab is hidden,
  // and scaling the camera by 0 ruins the view for good. So the size is followed here, ignoring 0.
  const viewer = new DxfViewer(container, {
    autoResize: false,
    canvasWidth: container.clientWidth || 1,
    canvasHeight: container.clientHeight || 1,
    clearColor,
    colorCorrection: true,
    // The sheets are not drawn: what is drawn is the model, which the sheets frame.
    sceneOptions: { suppressPaperSpace: true },
  });
  const canvas = container.querySelector('canvas');
  if (canvas) canvas.style.display = 'block';
  const resizeObserver = new ResizeObserver(() => {
    const width = Math.floor(container.clientWidth);
    const height = Math.floor(container.clientHeight);
    if (width === 0 || height === 0) return;
    // The canvas content may be lost while the tab was detached, so it is drawn again even at the same size.
    viewer.SetSize(width, height);
  });
  resizeObserver.observe(container);
  const text = await file.text();
  const metresPerUnit = metresOfDrawingUnit(text);
  const url = URL.createObjectURL(file);
  try {
    await viewer.Load({
      url,
      fonts: FONTS,
      workerFactory: () => new Worker(new URL('./dxf-worker.ts', import.meta.url), { type: 'module' }),
    });
  } catch (error) {
    resizeObserver.disconnect();
    viewer.Destroy();
    throw error;
  } finally {
    URL.revokeObjectURL(url);
  }

  const unsubscribeTheme = onThemeChange((theme) => {
    viewer.SetClearColor(new Color(theme === 'light' ? '#f5f5f5' : '#1e1e1e'));
  });

  const loadOptions = (blob: Blob) => ({ url: URL.createObjectURL(blob), fonts: FONTS, workerFactory: () => new Worker(new URL('./dxf-worker.ts', import.meta.url), { type: 'module' }) });

  // The sheet on view: a second viewer parses what the layout draws (it keeps the geometry the copies share), and the main one
  // draws it, then the model once per viewport, cut to the viewport's rectangle of the canvas.
  let paper: { viewer: DxfViewer; scene: Scene; ports: { scene: Scene; sheet: Sheet['viewports'][number] }[]; sheet: Sheet } | undefined;
  const modelOnView = viewer.Render.bind(viewer);
  const copyModel = (sheet: Sheet['viewports'][number]): Scene => {
    const origin = originOf(viewer.GetOrigin());
    const group = new Group();
    const scale = sheet.paperPerModel;
    group.scale.set(scale, scale, 1);
    group.position.set(sheet.paper.x + scale * (origin.x - sheet.model.x), sheet.paper.y + scale * (origin.y - sheet.model.y), 0);
    for (const child of viewer.GetScene().children) group.add(child.clone());
    const scene = new Scene();
    scene.add(group);
    return scene;
  };
  const renderSheet = (): void => {
    if (!paper) throw new Error('No sheet is on view.');
    const renderer = viewer.GetRenderer();
    if (!renderer) throw new Error('The drawing has no renderer.');
    const camera = viewer.GetCamera();
    renderer.setScissorTest(false);
    renderer.autoClear = true;
    renderer.render(paper.scene, camera);
    renderer.autoClear = false;
    renderer.setScissorTest(true);
    const height = container.clientHeight;
    for (const port of paper.ports) {
      const { x, y, width, height: tall } = port.sheet.paper;
      const topLeft = viewer.SceneToCanvasCoord(x - width / 2, y + tall / 2);
      const bottomRight = viewer.SceneToCanvasCoord(x + width / 2, y - tall / 2);
      renderer.setScissor(topLeft.x, height - bottomRight.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y);
      renderer.render(port.scene, camera);
    }
    renderer.setScissorTest(false);
    renderer.autoClear = true;
  };
  // Where the camera was over the model, to put it back when a sheet is left for it: the middle of what it showed and how wide it was.
  // The frustum is not enough, the camera zooms by its own `zoom` and the controls pan it around their target.
  let modelCamera: { x: number; y: number; width: number } | undefined;
  const cameraNow = (): { x: number; y: number; width: number } => {
    const camera = viewer.GetCamera();
    return { x: camera.position.x, y: camera.position.y, width: (camera.right - camera.left) / camera.zoom };
  };
  // Whatever is asked after a call is the one that counts: a sheet that is still loading when another is asked for, or the model, is dropped.
  let asked = 0;
  const leaveSheet = (toModel: boolean): void => {
    if (paper) {
      const left = paper;
      paper = undefined;
      viewer.Render = modelOnView;
      left.viewer.Destroy();
    }
    if (toModel && modelCamera) {
      viewer.SetView(new Vector3(modelCamera.x, modelCamera.y, 0), modelCamera.width);
      modelCamera = undefined;
      viewer.Render();
    }
  };

  return {
    layers: [...viewer.GetLayers(true)].map((info) => ({
      name: info.name,
      displayName: info.displayName,
      color: `#${new Color(info.color).getHexString()}`,
    })),
    showLayer: (name, show) => {
      viewer.ShowLayer(name, show);
      if (paper) {
        for (const port of paper.ports) port.scene = copyModel(port.sheet);
        viewer.Render();
      }
    },
    get sheetOnView() {
      return paper?.sheet.name;
    },
    showSheet: async (sheet) => {
      asked += 1;
      const mine = asked;
      if (!paper && !modelCamera) modelCamera = cameraNow();
      const holder = document.createElement('div');
      const reader = new DxfViewer(holder, { autoResize: false, canvasWidth: 1, canvasHeight: 1, clearColor, sceneOptions: { suppressPaperSpace: false } });
      const options = loadOptions(new Blob([sheetDxf(text, sheet.name)], { type: 'application/dxf' }));
      try {
        await reader.Load(options);
      } catch (error) {
        reader.Destroy();
        if (mine !== asked) return;
        leaveSheet(true);
        throw error;
      } finally {
        URL.revokeObjectURL(options.url);
      }
      // Something else was asked for while the sheet loaded: it is not wanted any more.
      if (mine !== asked) {
        reader.Destroy();
        return;
      }
      // A sheet whose paper has nothing of its own, only viewports, leaves the reader with no drawing: it has no origin or bounds.
      const bounds = reader.GetBounds();
      const group = new Group();
      if (bounds) {
        const origin = reader.GetOrigin();
        group.position.set(origin.x, origin.y, 0);
        for (const child of reader.GetScene().children) group.add(child.clone());
      }
      const scene = new Scene();
      scene.add(group);
      const corners = [
        ...(bounds ? [{ x: bounds.minX, y: bounds.minY }, { x: bounds.maxX, y: bounds.maxY }] : []),
        ...sheet.viewports.flatMap((port) => [
          { x: port.paper.x - port.paper.width / 2, y: port.paper.y - port.paper.height / 2 },
          { x: port.paper.x + port.paper.width / 2, y: port.paper.y + port.paper.height / 2 },
        ]),
      ];
      if (corners.length === 0) {
        reader.Destroy();
        leaveSheet(true);
        throw new EmptySheetError(sheet.name);
      }
      // The sheet that was on view stays until this one is ready.
      leaveSheet(false);
      paper = { viewer: reader, scene, ports: sheet.viewports.map((port) => ({ scene: copyModel(port), sheet: port })), sheet };
      viewer.Render = renderSheet;
      viewer.FitView(
        Math.min(...corners.map((corner) => corner.x)),
        Math.max(...corners.map((corner) => corner.x)),
        Math.min(...corners.map((corner) => corner.y)),
        Math.max(...corners.map((corner) => corner.y)),
        MARGIN,
      );
      // The view may already be where the fit puts it, and then nothing draws the sheet.
      viewer.Render();
    },
    showModel: () => {
      asked += 1;
      leaveSheet(true);
      viewer.Render();
    },
    metresPerUnit,
    bounds: () => {
      const found = viewer.GetBounds();
      if (!found) throw new Error('The drawing has nothing to draw.');
      return { minX: found.minX, minY: found.minY, maxX: found.maxX, maxY: found.maxY };
    },
    solid: () => {
      const origin = originOf(viewer.GetOrigin());
      const group = new Group();
      group.position.set(origin.x, origin.y, 0);
      for (const child of viewer.GetScene().children) group.add(child.clone());
      return group;
    },
    image: async (side) => {
      const bounds = viewer.GetBounds();
      if (!bounds) throw new Error('The drawing has nothing to draw.');
      const origin = originOf(viewer.GetOrigin());
      const wide = bounds.maxX - bounds.minX;
      const high = bounds.maxY - bounds.minY;
      if (!(wide > 0) || !(high > 0)) throw new Error('The drawing has no extent to draw.');
      const width = Math.max(1, Math.round(wide >= high ? side : (side * wide) / high));
      const height = Math.max(1, Math.round(wide >= high ? (side * high) / wide : side));
      viewer.SetSize(width, height);
      viewer.FitView(bounds.minX - origin.x, bounds.maxX - origin.x, bounds.minY - origin.y, bounds.maxY - origin.y, MARGIN);
      viewer.Render();
      // The canvas is read in the same turn it was drawn: after it, the browser may have cleared it.
      const url = viewer.GetCanvas().toDataURL('image/png');
      return { blob: await (await fetch(url)).blob(), width, height };
    },
    dispose: () => {
      leaveSheet(false);
      unsubscribeTheme();
      resizeObserver.disconnect();
      viewer.Destroy();
    },
  };
}
