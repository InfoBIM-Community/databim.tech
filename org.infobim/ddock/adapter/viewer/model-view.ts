import {
  AlwaysStencilFunc,
  Box3,
  Box3Helper,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  EqualStencilFunc,
  Float32BufferAttribute,
  GridHelper,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  ReplaceStencilOp,
  Scene,
  Sphere,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { IfcDrawingViewInfo, IfcDrawingWindow, IfcElementInfo, IfcLengthUnit } from '@/addon/org.infobim/ddock/domain/model/ifc-mesh';
import type { IfcAxis, IfcChange, IfcProjection, IfcTurn, IfcViewPoint, IfcViewPort } from '@/addon/org.infobim/ddock/domain/model/ifc-view';
import { getTheme, onThemeChange } from '@/ontobdc/shared/adapter/theme';
import { AXES, createAxesGizmo, type ViewCamera } from '@/addon/org.infobim/ddock/adapter/viewer/axes-gizmo';
import { loadIfcModel } from '@/addon/org.infobim/ddock/adapter/viewer/ifc-geometry';
import { meshGeometry } from '@/addon/org.infobim/ddock/adapter/viewer/space-mesh';
import type { EntityGeometry } from '@/ontobdc/shared/domain/model/entity';
import type { SpacePoint, SpacePreview, SpaceView } from '@/ontobdc/shared/domain/model/document-space';

export type ModelHandle = { meshes: number; elements: number; drawingViews: IfcDrawingViewInfo[]; unit: IfcLengthUnit; setVisible(show: boolean): void };

export type ModelViewOptions = {
  onClick?: (point: IfcViewPoint) => void;
  /** The user asked to open what is at the point: a double click with a mouse, or a press and hold with a finger, which a phone has no double click for. */
  onOpen?: (point: IfcViewPoint) => void;
  /** The user clicked the label of an axis of the corner of the view. */
  onAxisClick?: (axis: IfcAxis) => void;
  /** The view passed from perspective to parallel lines, or back. */
  onProjectionChange?: (projection: IfcProjection) => void;
};

/** The model as a view in space for the geometries of an annotation, besides what it is for the elements of an IFC. */
/** The view of a model. What is added to it is `add`; `include` and `modelOf` are of the panel, which knows which file each thing came from. */
export type ModelView = Omit<IfcViewPort, 'include' | 'modelOf'> & SpaceView & {
  add(bytes: Uint8Array): Promise<ModelHandle>;
  /**
   * Puts a layout of a drawing of the federation in the scene: its drawing, lying flat from the origin of its storey, in units of
   * `metresPerDrawingUnit` metres, and only what the drawing has inside the windows of the layout, each with its line. The result
   * takes it out.
   */
  addDrawingView(info: IfcDrawingViewInfo, drawing: Object3D, metresPerDrawingUnit: number): () => void;
  /** Draws the view again: for what changed in an object that was added to it, such as the transparency of the paper of a drawing. */
  redraw(): void;
  /**
   * What is at the point of the view, an element or a drawing view, becomes what the cube turns; null when nothing is there, or
   * with no point, which lets go of what was chosen. The result is its GlobalId.
   */
  select(point: IfcViewPoint | null): string | null;
  /** Turns what was chosen a quarter of a turn about its own origin, toward where the arrow points as the person sees the view. */
  turn(direction: IfcTurn): void;
  /** Moves what was chosen one step, in metres, along the axis of the model that is closest to where the arrow points as the person sees the view. */
  move(direction: IfcTurn, step: number): void;
  /** How what was chosen is turned from where it was, as a rotation of the scene the camera can be compared with (x, y, z, w); the identity when nothing is. */
  turnedOrientation(): [number, number, number, number];
  /** What was changed and not saved yet. */
  changes(): IfcChange[];
  /** Puts back everything that was changed and not saved. */
  undo(): void;
  /** The grid, in the three planes, with a line at each step, in metres, from the origin; or none. */
  setGrid(step: number | null): void;
  /** How the camera is turned (x, y, z, w). */
  cameraOrientation(): [number, number, number, number];
  /** Moves the camera, without turning it or changing its distance, so that the origin of the model is at the middle of the view. */
  centerOnOrigin(): void;
  /** Calls the function each time the view is drawn; the result stops it. */
  onRender(listener: () => void): () => void;
  /**
   * Where the top of a thing, an element that is drawn or a drawing view, is on the view, in CSS pixels from its top left corner; null while it is behind the camera or
   * beyond what the camera sees.
   */
  screenPointOf(globalId: string): { x: number; y: number } | null;
};

const CLICK_TOLERANCE_PX = 4;
/** How long a finger has to stay where it touched, without moving, for a press and hold. */
const LONG_PRESS_MS = 500;
const HIGHLIGHT_COLOR = 0xffb000;
/** The line of each window of a drawing view. */
const BOUNDARY_COLOR = 0xff3b30;
/** The line of the windows of the drawing view that was chosen. */
const CHOSEN_BOUNDARY_COLOR = HIGHLIGHT_COLOR;
/** What the stencil holds where the windows of the drawing view being drawn are. */
const STENCIL_WINDOWS = 1;
/** How many lines of the grid there are on each side of where it is centered. */
const GRID_LINES = 20;
/** The angle, in radians, the model has to be turned by from the way it was put along an axis for the perspective to come back. */
const TURNED_RAD = 1e-4;
/** How long the camera takes to fly to a thing, in milliseconds. */
const FLIGHT_MS = 600;
/** How much more than a thing the view shows when the camera is taken to it: the thing fills the view up to the inverse of this. */
const FRAME_MARGIN = 1.3;
/** How many radii of the sphere around a thing the camera is kept from the middle of it, so that it is never inside the thing it is taken to. */
const MIN_RADII = 1.1;
/** How many times nearer than what is under the cursor the near plane is put when the camera comes up to it, so that it does not cut it off. */
const NEAR_DEPTHS = 10;
/** How many times smaller than the near plane of the framed scene the near plane can get, as the camera comes up to a thing. */
const NEAR_RANGE = 1000;
/** The size of the vector part of the quaternion of a turn under which there is no turn: it is the dust of the floating point. */
const NO_TURN = 1e-12;

/** The windows as the quads of one geometry, in the plane of the placement of the drawing view, counterclockwise as seen from above. */
function windowsGeometry(windows: IfcDrawingWindow[]): BufferGeometry {
  const positions: number[] = [];
  for (const { minX, minY, maxX, maxY } of windows) positions.push(minX, minY, 0, maxX, minY, 0, maxX, maxY, 0, minX, minY, 0, maxX, maxY, 0, minX, maxY, 0);
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
}

/** Makes what the objects draw show only where the stencil holds the reference of the windows, which the mask of the drawing view writes there. */
function showOnlyInWindows(drawing: Object3D): void {
  drawing.traverse((child: any) => {
    const material = child.material as Material | Material[] | undefined;
    if (material === undefined) return;
    for (const each of Array.isArray(material) ? material : [material]) {
      each.stencilWrite = true;
      each.stencilWriteMask = 0;
      each.stencilFunc = EqualStencilFunc;
      each.stencilRef = STENCIL_WINDOWS;
    }
  });
}

/** A copy of the material of a mesh, painted with `color` when one is given, and with opacity `1 - transparency`. */
function paintMaterial(source: Material | Material[], color: string | null, transparency: number): Material | Material[] {
  const paintOne = (material: Material): Material => {
    const painted = material.clone();
    if (color && 'color' in painted && painted.color instanceof Color) painted.color.set(color);
    painted.transparent = transparency > 0 || painted.transparent;
    painted.opacity = 1 - transparency;
    painted.depthWrite = transparency === 0;
    painted.needsUpdate = true;
    return painted;
  };
  return Array.isArray(source) ? source.map(paintOne) : paintOne(source);
}

/** What the model has of an object of the scene that is drawn: its geometry and its materials, freed. */
function disposeObject(object: Object3D): void {
  object.traverse((child: any) => {
    child.geometry?.dispose();
    const material = child.material as Material | Material[] | undefined;
    if (Array.isArray(material)) material.forEach((item) => item.dispose());
    else material?.dispose();
  });
}

function disposeGroup(group: Group): void {
  const materials = new Set<Material>();
  group.traverse((object: any) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    materials.add(mesh.material as Material);
  });
  materials.forEach((material) => material.dispose());
}

export function createModelView(container: HTMLElement, options: ModelViewOptions = {}): ModelView {
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0x444444, 2.2));

  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(1, 2, 1.5);
  scene.add(sun);

  const perspective = new PerspectiveCamera(50, 1, 0.1, 1000);
  const orthographic = new OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
  /** How near the near plane of the camera in perspective is when the whole scene is framed: it comes nearer as the camera comes up to a thing, and goes back to this as it goes away. */
  let frameNear = perspective.near;
  /** The camera that sees now: the one in perspective, or, along an axis, the one with parallel lines. */
  let camera: ViewCamera = perspective;
  /** What the camera with parallel lines sees of the model, from its top to its bottom, at zoom 1; and how it was turned when the camera was put along an axis. */
  let parallelHeight = 1;
  let aligned: Quaternion | null = null;
  let viewAspect = 1;
  // The stencil buffer is what cuts a drawing to the windows of its layout.
  const renderer = new WebGLRenderer({ antialias: true, stencil: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setClearColor(getTheme() === 'light' ? 0xf5f5f5 : 0x1e1e1e);
  renderer.domElement.className = 'ifc-viewer-canvas';
  container.appendChild(renderer.domElement);

  const axes = createAxesGizmo();
  const renderListeners = new Set<() => void>();
  /**
   * The drawing views of the scene, by GlobalId: each in a scene of its own, drawn over the model, what takes them out, the point
   * they turn about, the line of their windows, the planes that take a click and the group of them, which is where the windows are.
   */
  const drawingViews = new Map<string, { root: Group; scene: Scene; pivot: Vector3; boundary: LineBasicMaterial; planes: Mesh[]; windows: Group }>();
  const render = (): void => {
    renderer.render(scene, camera);
    // The stencil holds the windows of one drawing view at a time, so each is drawn over what is there, after the stencil is cleared.
    if (drawingViews.size > 0) {
      renderer.autoClear = false;
      try {
        for (const view of drawingViews.values()) {
          renderer.clearStencil();
          renderer.render(view.scene, camera);
        }
      } finally {
        renderer.autoClear = true;
      }
    }
    axes.render(renderer, camera);
    renderListeners.forEach((listener) => listener());
  };
  const controls = new OrbitControls(perspective as ViewCamera, renderer.domElement);
  // What the federation puts together can be far apart (a drawing in the coordinates of its site, a model in its own): the view zooms
  // toward where the pointer is, which is how one gets from the one to the other.
  controls.zoomToCursor = true;

  const fitOrthographic = (): void => {
    orthographic.top = parallelHeight / 2;
    orthographic.bottom = -parallelHeight / 2;
    orthographic.left = (-parallelHeight * viewAspect) / 2;
    orthographic.right = (parallelHeight * viewAspect) / 2;
    orthographic.updateProjectionMatrix();
  };

  /** What the camera in perspective sees of the model at the distance the target is, as the camera with parallel lines sees it. */
  const visibleHeight = (distance: number): number => 2 * distance * Math.tan((perspective.fov * Math.PI) / 360);

  const changeProjection = (next: ViewCamera): void => {
    if (camera === next) return;
    camera = next;
    controls.object = next;
    options.onProjectionChange?.(next === orthographic ? 'orthographic' : 'perspective');
  };

  /** The person turned the model: the perspective comes back, with the model the size it has on the screen. */
  const backToPerspective = (): void => {
    const distance = parallelHeight / orthographic.zoom / visibleHeight(1);
    perspective.position.copy(controls.target).add(orthographic.position.clone().sub(controls.target).normalize().multiplyScalar(distance));
    perspective.quaternion.copy(orthographic.quaternion);
    aligned = null;
    changeProjection(perspective);
  };

  controls.addEventListener('change', () => {
    turnAboutPivot();
    if (camera === orthographic && aligned && camera.quaternion.angleTo(aligned) > TURNED_RAD) backToPerspective();
    render();
  });

  const models = new Set<Group>();
  const elements = new Map<number, IfcElementInfo>();
  /** The same elements, by GlobalId: the first one of the model that has it. */
  const elementsByGlobalId = new Map<string, IfcElementInfo>();
  /** The meshes each element that is drawn is made of, by ExpressID: where the element is in the scene is where they are. */
  const meshesOf = new Map<number, Object3D[]>();
  const highlightMaterial = new MeshLambertMaterial({
    color: HIGHLIGHT_COLOR,
    emissive: HIGHLIGHT_COLOR,
    emissiveIntensity: 0.35,
  });
  const raycaster = new Raycaster();
  /** What the cube changes. */
  let chosen: string | null = null;
  /** What was done to each thing changed, as one transformation of the scene, and the point of the scene its origin was at. */
  const applied = new Map<string, { matrix: Matrix4; origin: Vector3 }>();
  let highlighted: Array<{ mesh: Mesh; material: Material | Material[] }> = [];
  /** The material each mesh had when the file was read, so a specification can paint and then restore. */
  const originalMaterial = new Map<Mesh, Material | Material[]>();
  /** The materials a specification put on a mesh, freed when the paint is replaced or restored. */
  const paintedMaterial = new Map<Mesh, Material | Material[]>();
  /** Whether the person has turned, moved or zoomed the view, or put it along an axis: what is added after that does not take it from them. */
  let moved = false;
  let frameGrid: GridHelper | null = null;
  let disposed = false;
  controls.addEventListener('start', () => {
    moved = true;
  });
  /** The frame of the animation frame the camera is flying on, while it flies to a thing. */
  let flight: number | undefined;
  const stopFlight = (): void => {
    if (flight === undefined) return;
    cancelAnimationFrame(flight);
    flight = undefined;
  };
  // The person takes the camera back: a flight that is going on stops where it is.
  controls.addEventListener('start', stopFlight);

  /**
   * Puts the camera, its clipping planes and the grid where the whole scene is seen: the solids of the models and the windows of the
   * drawing views, which can be far from one another, as a drawing is in the coordinates of its site and a model in its own. Each
   * thing added frames the scene again, until the person moves the view.
   */
  const frame = (): void => {
    if (moved) return;
    const box = new Box3();
    for (const model of models) box.expandByObject(model);
    for (const view of drawingViews.values()) {
      view.root.updateMatrixWorld(true);
      box.expandByObject(view.windows);
    }
    if (box.isEmpty()) return;

    const size = box.getSize(new Vector3()).length() || 1;
    const center = box.getCenter(new Vector3());
    frameNear = size / 1000;
    perspective.near = frameNear;
    perspective.far = size * 100;
    perspective.updateProjectionMatrix();
    perspective.position.copy(center).add(new Vector3(1, 0.8, 1).normalize().multiplyScalar(size * 1.2));
    controls.target.copy(center);
    controls.update();

    if (frameGrid) {
      scene.remove(frameGrid);
      disposeObject(frameGrid);
    }
    const isLight = getTheme() === 'light';
    frameGrid = new GridHelper(size * 2, 20, isLight ? 0xcccccc : 0x3a3a3a, isLight ? 0xdddddd : 0x2a2a2a);
    frameGrid.position.set(center.x, box.min.y, center.z);
    scene.add(frameGrid);
  };

  /** The point of the view the mouse event is at, in normalized device coordinates; null while the view has no size. */
  const pointOf = (event: MouseEvent): IfcViewPoint | null => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((event.clientY - rect.top) / rect.height) * 2 - 1),
    };
  };

  /** The axis of the corner of the view the mouse event is at, if it is at one. */
  const axisOf = (event: MouseEvent): IfcAxis | null => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return axes.axisAt({ x: event.clientX - rect.left, y: event.clientY - rect.top }, { width: rect.width, height: rect.height }, camera);
  };

  let pressed: { x: number; y: number } | null = null;
  let longPress: ReturnType<typeof setTimeout> | undefined;
  /** Whether the press that is going on has already opened what it is at: the lifting of the finger is then not a click. */
  let opened = false;
  let touched = false;

  const cancelLongPress = (): void => {
    clearTimeout(longPress);
    longPress = undefined;
  };

  const onPointerDown = (event: PointerEvent): void => {
    cancelLongPress();
    opened = false;
    touched = event.pointerType === 'touch';
    pressed = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
    if (!pressed || !touched || axisOf(event)) return;

    const point = pointOf(event);
    if (!point) return;
    longPress = setTimeout(() => {
      longPress = undefined;
      opened = true;
      options.onOpen?.(point);
    }, LONG_PRESS_MS);
  };

  const onPointerUp = (event: PointerEvent): void => {
    cancelLongPress();
    const start = pressed;
    pressed = null;
    if (opened) {
      opened = false;
      return;
    }
    if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_TOLERANCE_PX) return;

    const axis = axisOf(event);
    if (axis) {
      options.onAxisClick?.(axis);
      return;
    }

    const point = pointOf(event);
    if (point) options.onClick?.(point);
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (pressed && longPress !== undefined && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > CLICK_TOLERANCE_PX) cancelLongPress();
    renderer.domElement.style.cursor = axisOf(event) ? 'pointer' : '';
  };

  const onDoubleClick = (event: MouseEvent): void => {
    if (axisOf(event)) return;

    const point = pointOf(event);
    if (point) options.onOpen?.(point);
  };

  /** A press and hold with a finger would open the menu of the browser over the view: it is the gesture that opens the element. */
  const onContextMenu = (event: MouseEvent): void => {
    if (touched) event.preventDefault();
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('dblclick', onDoubleClick);
  renderer.domElement.addEventListener('pointercancel', cancelLongPress);
  renderer.domElement.addEventListener('contextmenu', onContextMenu);

  const clearHighlight = (): void => {
    for (const { mesh, material } of highlighted) mesh.material = material;
    highlighted = [];
  };

  const resize = (): void => {
    const { clientWidth: width, clientHeight: height } = container;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height, false);
    viewAspect = width / height;
    perspective.aspect = viewAspect;
    perspective.updateProjectionMatrix();
    fitOrthographic();
    render();
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  const unsubscribeTheme = onThemeChange((theme) => {
    renderer.setClearColor(theme === 'light' ? 0xf5f5f5 : 0x1e1e1e);
    render();
  });

  // The geometries of an annotation are in the coordinates of the model (z going up); the scene has y going up.
  const geometryGroup = new Group();
  scene.add(geometryGroup);
  let previewObject: Object3D | null = null;
  const toScene = (point: SpacePoint): Vector3 => new Vector3(point[0], point[2], -point[1]);
  const toModel = (vector: Vector3): SpacePoint => [vector.x, -vector.z, vector.y];

  /** Sets the ray at a position of the screen, in client pixels; false while the view has no size. */
  const aim = (clientX: number, clientY: number): boolean => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    raycaster.setFromCamera(new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1)), camera);
    return true;
  };
  /** The first thing that is drawn, and not a line that marks it, among these, along the ray: the raycaster does not leave out what is hidden, so this does. */
  const firstHit = (targets: Object3D[]): ReturnType<Raycaster['intersectObjects']>[number] | undefined =>
    raycaster.intersectObjects(targets, true).find((hit) => (hit.object as Mesh).isMesh && hit.object.visible);
  /** The meshes of the models that are shown, less the ones of the elements that were hidden: what the view draws of the models, and so what a click can land on. */
  const drawnMeshes = (): Object3D[] => [...models].filter((model) => model.visible).flatMap((model) => model.children.filter((child) => child.visible));
  /** What the ray meets first among what a click lands on: the elements that are drawn and the windows of the drawing views. */
  const firstSurface = (): ReturnType<Raycaster['intersectObjects']>[number] | undefined =>
    raycaster.intersectObjects([...drawnMeshes(), ...[...drawingViews.values()].flatMap((view) => view.planes)], false)[0];
  const lengthAt = (point: SpacePoint, pixels: number): number => {
    const height = renderer.domElement.clientHeight || 1;
    const seen = camera === orthographic ? parallelHeight / orthographic.zoom : visibleHeight(camera.position.distanceTo(toScene(point)));
    return (pixels * seen) / height;
  };
  const clearGroup = (group: Object3D): void => {
    for (const child of [...group.children]) {
      group.remove(child);
      disposeObject(child);
    }
  };

  const requireChosen = (): string => {
    if (chosen === null) throw new Error('There is nothing chosen to change.');
    return chosen;
  };
  const elementOf = (id: string): IfcElementInfo => {
    const element = elementsByGlobalId.get(id);
    if (!element) throw new Error(`The element ${id} is not in the scene.`);
    return element;
  };
  /** Where the origin of a thing was in the scene before it was changed. */
  const baseOrigin = (id: string): Vector3 => {
    const view = drawingViews.get(id);
    return view ? view.pivot.clone() : toScene(elementOf(id).origin);
  };
  /** Where the origin of a thing is in the scene now. */
  const originNow = (id: string): Vector3 => {
    const done = applied.get(id);
    return done ? baseOrigin(id).applyMatrix4(done.matrix) : baseOrigin(id);
  };
  /** Does a transformation of the scene to a thing: the meshes of an element, or the drawing view as a whole. */
  const apply = (id: string, matrix: Matrix4): void => {
    const view = drawingViews.get(id);
    if (view) {
      view.root.applyMatrix4(matrix);
      return;
    }
    const element = elementOf(id);
    for (const model of models) {
      for (const child of model.children) if (child.userData.expressID === element.expressID) child.applyMatrix4(matrix);
    }
  };
  const change = (id: string, step: Matrix4): void => {
    const done = applied.get(id);
    apply(id, step);
    applied.set(id, { matrix: step.clone().multiply(done?.matrix ?? new Matrix4()), origin: baseOrigin(id) });
    rebuildGrid();
    render();
  };
  /** Where a thing is in the scene now: the box around the meshes of an element, or around the windows of a drawing view; none when the scene has no such thing, or has nothing of it drawn. */
  const boxOf = (id: string): Box3 | null => {
    const box = new Box3();
    const view = drawingViews.get(id);
    if (view) {
      view.root.updateMatrixWorld(true);
      box.expandByObject(view.windows);
    } else {
      const element = elementsByGlobalId.get(id);
      for (const mesh of (element && meshesOf.get(element.expressID)) ?? []) box.expandByObject(mesh);
    }
    return box.isEmpty() ? null : box;
  };
  const boundsOf = (id: string): Box3 => {
    const box = boxOf(id);
    if (!box) throw new Error(`The thing ${id} is not in the scene, or has nothing of it drawn.`);
    return box;
  };
  /** The axis of the scene that is closest to the column of the camera (0 is the way to its right, 1 the way up on its view), with the sign it has. */
  const snapped = (column: 0 | 1): Vector3 => {
    camera.updateMatrixWorld();
    const along = new Vector3().setFromMatrixColumn(camera.matrixWorld, column);
    const largest = (['x', 'y', 'z'] as const).reduce((best, name) => (Math.abs(along[name]) > Math.abs(along[best]) ? name : best), 'x');
    const axis = new Vector3();
    axis[largest] = Math.sign(along[largest]);
    return axis;
  };
  /** The axis a turn is about: the way up on the view for right and left, the way to its right for up and down. */
  const turnAxis = (direction: IfcTurn): Vector3 => snapped(direction === 'right' || direction === 'left' ? 1 : 0);
  /** The way a move goes, as the arrow points on the view. */
  const wayOf = (direction: IfcTurn): Vector3 => snapped(direction === 'right' || direction === 'left' ? 0 : 1).multiplyScalar(direction === 'right' || direction === 'up' ? 1 : -1);

  const gridGroup = new Group();
  scene.add(gridGroup);
  let gridStep: number | null = null;
  /** The lines of the grid, in the three planes, a step apart from the origin, around where the chosen thing is (or the origin). */
  const rebuildGrid = (): void => {
    clearGroup(gridGroup);
    if (gridStep === null) return;
    const step = gridStep;
    const around = chosen === null ? new Vector3() : originNow(chosen);
    const centre = around.clone().divideScalar(step).round().multiplyScalar(step);
    const half = GRID_LINES * step;
    const points: Vector3[] = [];
    // The three planes of the scene through the point of the grid closest to what was chosen: the ground, and the two that stand on it.
    for (const [first, second] of [['x', 'z'], ['x', 'y'], ['z', 'y']] as const) {
      for (let index = -GRID_LINES; index <= GRID_LINES; index += 1) {
        const across = (axis: 'x' | 'y' | 'z', along: 'x' | 'y' | 'z'): void => {
          const start = centre.clone();
          start[axis] += index * step;
          start[along] -= half;
          const end = start.clone();
          end[along] += 2 * half;
          points.push(start, end);
        };
        across(first, second);
        across(second, first);
      }
    }
    const isLight = getTheme() === 'light';
    gridGroup.add(new LineSegments(new BufferGeometry().setFromPoints(points), new LineBasicMaterial({ color: isLight ? 0x9aa5b1 : 0x5a6570, transparent: true, opacity: 0.7 })));
  };

  /**
   * Puts the target of the controls at the depth of what is under the cursor, where a zoom is made. The controls go a part of the way
   * to their target at each step of a zoom (a twentieth for each notch of the wheel) and then put the target that far ahead of the
   * camera: it comes nearer with each step, so the zoom can only get to what is within the distance the target had, and past that the
   * steps get ever shorter and the zoom stops. With the target at what the person looks at, each step is a part of the way to it and
   * the zoom goes on for as long as the wheel turns, without going through it. Where nothing is under the cursor the target stays
   * where it is. The near plane follows the camera to the thing, as it is what cuts a thing off when the camera is nearer than it.
   */
  const anchorTarget = (clientX: number, clientY: number): void => {
    camera.updateMatrixWorld();
    if (!aim(clientX, clientY)) return;
    const hit = firstSurface();
    if (!hit) return;
    const forward = camera.getWorldDirection(new Vector3());
    const depth = hit.point.clone().sub(camera.position).dot(forward);
    controls.target.copy(camera.position).addScaledVector(forward, depth);
    if (camera !== perspective) return;
    perspective.near = Math.max(frameNear / NEAR_RANGE, Math.min(frameNear, depth / NEAR_DEPTHS));
    perspective.updateProjectionMatrix();
  };
  // The controls tell where a zoom is made, whichever gesture makes it (the wheel, two fingers, the middle button), before they take the step.
  const zoomControls = controls as unknown as { _updateZoomParameters?: (clientX: number, clientY: number) => void };
  const tellZoomPoint = zoomControls._updateZoomParameters;
  if (typeof tellZoomPoint !== 'function') throw new Error('The controls of the view do not tell where a zoom is made, so the zoom cannot be taken to what is under the cursor.');
  zoomControls._updateZoomParameters = (clientX, clientY) => {
    tellZoomPoint.call(controls, clientX, clientY);
    anchorTarget(clientX, clientY);
  };

  /** The point the camera turns about while the person turns the view: the middle of what is selected; none while nothing is. */
  let pivot: Vector3 | null = null;
  /** How the camera was turned before the last change the controls made. */
  const turnedBefore = new Quaternion();
  /** What the person has selected, as a box: the element that is highlighted, which is the one shown as selected, or else the thing the cube changes. */
  const selectionBox = (): Box3 | null => {
    const box = new Box3();
    for (const { mesh } of highlighted) box.expandByObject(mesh);
    if (!box.isEmpty()) return box;
    return chosen === null ? null : boxOf(chosen);
  };
  controls.addEventListener('start', () => {
    const selection = selectionBox();
    pivot = selection === null ? null : selection.getCenter(new Vector3());
    turnedBefore.copy(camera.quaternion);
  });
  controls.addEventListener('end', () => {
    pivot = null;
  });
  /**
   * The controls turn the camera about their target, which is not where what is selected is: what they just did is done again about
   * the pivot. The camera and its target turn as one body about it, so that the pivot stays where it is on the screen, at the depth it
   * is, and the view does not jump.
   */
  const turnAboutPivot = (): void => {
    const turn = camera.quaternion.clone().multiply(turnedBefore.clone().invert());
    turnedBefore.copy(camera.quaternion);
    if (pivot === null || Math.hypot(turn.x, turn.y, turn.z) < NO_TURN) return;
    const away = pivot.clone().sub(controls.target);
    const shift = away.clone().sub(away.clone().applyQuaternion(turn));
    camera.position.add(shift);
    controls.target.add(shift);
    camera.updateMatrixWorld();
  };

  const add = async (bytes: Uint8Array): Promise<ModelHandle> => {
    const { group: model, elements: all, drawingViews, unit } = await loadIfcModel(bytes);
    if (disposed) {
      disposeGroup(model);
      throw new Error('The view was closed.');
    }
    // A model added to a view that has others: its elements are numbered from 1 in its own file, so they are renumbered after the ones the view has, and the ones the view
    // already has, by GlobalId, are not drawn a second time.
    let last = 0;
    for (const id of elements.keys()) last = Math.max(last, id);
    const repeated = new Set(all.filter((element) => element.globalId && elementsByGlobalId.has(element.globalId)).map((element) => element.expressID));
    for (const mesh of [...model.children]) {
      if (!repeated.has(mesh.userData.expressID)) continue;
      model.remove(mesh);
      (mesh as Mesh).geometry.dispose();
    }
    const table = all.filter((element) => !repeated.has(element.expressID)).map((element) => ({ ...element, expressID: element.expressID + last }));
    for (const mesh of model.children) mesh.userData.expressID += last;
    for (const element of table) {
      elements.set(element.expressID, element);
      if (element.globalId && !elementsByGlobalId.has(element.globalId)) elementsByGlobalId.set(element.globalId, element);
    }
    models.add(model);
    scene.add(model);
    for (const mesh of model.children) {
      const meshes = meshesOf.get(mesh.userData.expressID);
      if (meshes) meshes.push(mesh);
      else meshesOf.set(mesh.userData.expressID, [mesh]);
      originalMaterial.set(mesh as Mesh, (mesh as Mesh).material);
    }
    frame();
    render();
    return {
      meshes: model.children.length,
      elements: table.length,
      drawingViews,
      unit,
      setVisible: (show: boolean) => {
        model.visible = show;
        render();
      },
    };
  };

  return {
    canvas: renderer.domElement,
    pointAt: (clientX, clientY) => {
      if (!aim(clientX, clientY)) return null;
      const hit = firstHit([...[...models].filter((model) => model.visible), geometryGroup]);
      return hit ? toModel(hit.point) : null;
    },
    lengthAt,
    extent: () => {
      const box = new Box3();
      for (const model of models) box.expandByObject(model);
      return box.isEmpty() ? 1 : box.getSize(new Vector3()).length();
    },
    setGeometries: (geometries: EntityGeometry[], selected: string | null) => {
      clearGroup(geometryGroup);
      for (const geometry of geometries) {
        const shape: BufferGeometry | null = meshGeometry(geometry.wkt);
        if (!shape) continue;
        const solid = geometry.fill !== null;
        const group = new Group();
        group.userData.geometryId = geometry.id;
        // A shape with no fill is only its edges, and still takes a click where it is.
        const body = new Mesh(shape, new MeshLambertMaterial({ color: new Color(geometry.fill ?? '#000000'), side: DoubleSide, transparent: true, opacity: 0.85, colorWrite: solid, depthWrite: solid }));
        body.userData.geometryId = geometry.id;
        group.add(body, new LineSegments(new EdgesGeometry(shape, 25), new LineBasicMaterial({ color: new Color(geometry.stroke ?? '#e53935') })));
        if (geometry.id === selected) group.add(new Box3Helper(new Box3().setFromObject(group), new Color(0x1e88e5)));
        geometryGroup.add(group);
      }
      render();
    },
    setPreview: (preview: SpacePreview | null) => {
      if (previewObject) {
        scene.remove(previewObject);
        disposeObject(previewObject);
        previewObject = null;
      }
      if (preview) {
        const material = new MeshBasicMaterial({ color: new Color(preview.color), transparent: true, opacity: 0.5, depthWrite: false });
        const r = preview.size;
        const placed = new Group();
        const part = (shape: BufferGeometry, up: number): void => {
          const mesh = new Mesh(shape, material);
          mesh.position.y = up;
          placed.add(mesh);
        };
        if (preview.shape === 'box') part(new BoxGeometry(2 * r, 2 * r, 2 * r), 0);
        else if (preview.shape === 'cylinder') part(new CylinderGeometry(r, r, 2 * r, 24), 0);
        else if (preview.shape === 'sphere') part(new SphereGeometry(r, 16, 8), 0);
        else {
          // The tip of the stick is where it was put: the stick goes up from it and the ball is on top.
          part(new CylinderGeometry(r / 5, r / 5, 3 * r, 12), 1.5 * r);
          part(new SphereGeometry(r, 16, 8), 4 * r);
        }
        placed.position.copy(toScene(preview.center));
        previewObject = placed;
        scene.add(placed);
      }
      render();
    },
    geometryAt: (clientX, clientY) => {
      if (!aim(clientX, clientY)) return null;
      const hit = firstHit([geometryGroup]);
      return typeof hit?.object.userData.geometryId === 'string' ? hit.object.userData.geometryId : null;
    },
    nudge: (id, delta) => {
      const group = geometryGroup.children.find((child) => child.userData.geometryId === id);
      if (!group) return;
      group.position.copy(toScene(delta));
      render();
    },
    dragDelta: (point, dxPixels, dyPixels) => {
      camera.updateMatrixWorld();
      const scale = lengthAt(point, 1);
      const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      return toModel(right.multiplyScalar(dxPixels * scale).add(up.multiplyScalar(-dyPixels * scale)));
    },
    setOrbit: (enabled) => {
      controls.enabled = enabled;
    },
    capture: () => {
      render();
      return renderer.domElement.toDataURL('image/png');
    },
    pick: (point) => {
      raycaster.setFromCamera(new Vector2(point.x, point.y), camera);
      const hit = raycaster.intersectObjects(drawnMeshes(), false)[0];
      const expressID = hit?.object.userData.expressID;
      return typeof expressID === 'number' ? expressID : null;
    },
    describe: (expressID) => elements.get(expressID),
    orient: (axis) => {
      const direction = AXES.find((candidate) => candidate.axis === axis)?.direction.clone();
      if (!direction) return;
      moved = true;
      // Looking straight down leaves the orbit no horizontal to keep: the camera stays a hair off the vertical.
      if (axis === 'z') direction.set(0, 1, 0.001).normalize();

      // The model keeps the size it has on the screen at the target.
      const distance = camera.position.distanceTo(controls.target);
      parallelHeight = camera === perspective ? visibleHeight(distance) : parallelHeight / orthographic.zoom;
      orthographic.zoom = 1;
      orthographic.near = perspective.near;
      orthographic.far = perspective.far;
      orthographic.position.copy(controls.target).addScaledVector(direction, distance);
      fitOrthographic();
      aligned = null;
      changeProjection(orthographic);
      controls.update();
      aligned = orthographic.quaternion.clone();
      render();
    },
    highlight: (expressID) => {
      clearHighlight();
      if (expressID !== null) {
        for (const model of models) {
          for (const child of model.children) {
            const mesh = child as Mesh;
            if (mesh.userData.expressID !== expressID) continue;
            highlighted.push({ mesh, material: mesh.material });
            mesh.material = highlightMaterial;
          }
        }
      }
      render();
    },
    hide: (expressID) => {
      const meshes = meshesOf.get(expressID);
      if (!meshes) throw new Error(`The element ${expressID} is not in the scene.`);
      for (const mesh of meshes) mesh.visible = false;
      // What is hidden is not what is highlighted any more; the highlight of another element stays.
      if (highlighted.some(({ mesh }) => mesh.userData.expressID === expressID)) clearHighlight();
      render();
    },
    addDrawingView: (info, drawing, metresPerDrawingUnit) => {
      if (drawingViews.has(info.globalId)) throw new Error(`The drawing view ${info.globalId} is already in the scene.`);
      if (info.windows.length === 0) throw new Error(`The drawing view ${info.globalId} frames no window of the drawing, so there is nothing of it to show.`);
      // Only what the drawing has in the windows is shown, and it is the stencil that cuts it: the view has to have a buffer for it.
      if (!renderer.getContext().getContextAttributes()?.stencil) throw new Error('The view has no stencil buffer, which is what cuts a drawing to what its layout frames.');
      // The frame of the placement of the annotation: the corner of its windows is at its origin. It is in the coordinates of the
      // model (z going up); the scene has y going up.
      const placement = new Group();
      placement.applyMatrix4(new Matrix4().fromArray(info.placement).transpose());
      // The drawing is in its own units, and its own origin is where the annotation says it is, in its own coordinates.
      const placed = new Group();
      placed.position.set(...info.origin);
      placed.scale.setScalar(metresPerDrawingUnit);
      showOnlyInWindows(drawing);
      placed.add(drawing);
      // Where the windows are, the mask writes the reference in the stencil, before the drawing is drawn: nothing is drawn by it.
      const maskMaterial = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: DoubleSide, stencilWrite: true, stencilRef: STENCIL_WINDOWS, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp });
      const mask = new Mesh(windowsGeometry(info.windows), maskMaterial);
      mask.renderOrder = -1;
      // The line of each window, which is not cut: it says what the layout frames.
      const boundaryMaterial = new LineBasicMaterial({ color: BOUNDARY_COLOR });
      const boundaries = info.windows.map(
        ({ minX, minY, maxX, maxY }) =>
          new LineLoop(new BufferGeometry().setFromPoints([new Vector3(minX, minY, 0), new Vector3(maxX, minY, 0), new Vector3(maxX, maxY, 0), new Vector3(minX, maxY, 0)]), boundaryMaterial),
      );
      // What a click on the drawing view lands on: the area of each window, which is not drawn.
      const clickMaterial = new MeshBasicMaterial({ visible: false, side: DoubleSide });
      const planes = info.windows.map(({ minX, minY, maxX, maxY }) => {
        const plane = new Mesh(new PlaneGeometry(maxX - minX, maxY - minY), clickMaterial);
        plane.position.set((minX + maxX) / 2, (minY + maxY) / 2, 0);
        plane.userData.targetId = info.globalId;
        return plane;
      });
      const windows = new Group();
      windows.add(...planes);
      placement.add(mask, placed, ...boundaries, windows);
      const holder = new Group();
      holder.rotation.x = -Math.PI / 2;
      holder.add(placement);
      const root = new Group();
      root.add(holder);
      const own = new Scene();
      own.add(root);
      drawingViews.set(info.globalId, { root, scene: own, pivot: toScene([info.placement[3], info.placement[7], info.placement[11]]), boundary: boundaryMaterial, planes, windows });
      // The windows are part of what the camera has to see, however far they are from the solids of the model.
      frame();
      render();
      return () => {
        own.remove(root);
        drawingViews.delete(info.globalId);
        applied.delete(info.globalId);
        if (chosen === info.globalId) chosen = null;
        mask.geometry.dispose();
        maskMaterial.dispose();
        for (const boundary of boundaries) boundary.geometry.dispose();
        boundaryMaterial.dispose();
        for (const plane of planes) plane.geometry.dispose();
        clickMaterial.dispose();
        render();
      };
    },
    select: (point) => {
      let found: string | null = null;
      if (point) {
        raycaster.setFromCamera(new Vector2(point.x, point.y), camera);
        const hit = firstSurface();
        if (hit) {
          if (typeof hit.object.userData.targetId === 'string') found = hit.object.userData.targetId;
          else {
            const expressID = hit.object.userData.expressID;
            const element = typeof expressID === 'number' ? elements.get(expressID) : undefined;
            if (!element) throw new Error('The element at the point is not one the model describes.');
            found = element.globalId;
          }
        }
      }
      chosen = found;
      rebuildGrid();
      for (const [id, view] of drawingViews) view.boundary.color.set(id === chosen ? CHOSEN_BOUNDARY_COLOR : BOUNDARY_COLOR);
      render();
      return found;
    },
    turn: (direction) => {
      const id = requireChosen();
      const axis = turnAxis(direction);
      // Right turns the front about the way up, counterclockwise as seen from above; up turns it about the way to the right, clockwise.
      const quarter = direction === 'right' || direction === 'down' ? Math.PI / 2 : -Math.PI / 2;
      const rotation = new Matrix4().makeRotationAxis(axis, quarter);
      const pivot = originNow(id);
      change(id, new Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z).multiply(rotation).multiply(new Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z)));
    },
    move: (direction, step) => {
      const id = requireChosen();
      const way = wayOf(direction).multiplyScalar(step);
      change(id, new Matrix4().makeTranslation(way.x, way.y, way.z));
    },
    turnedOrientation: () => {
      const done = chosen === null ? undefined : applied.get(chosen);
      const quaternion = new Quaternion();
      if (done) quaternion.setFromRotationMatrix(done.matrix);
      return [quaternion.x, quaternion.y, quaternion.z, quaternion.w];
    },
    changes: () =>
      [...applied].map(([globalId, { matrix, origin }]) => {
        // The rotation in the axes of the model: the scene is the model with z turned to y, as `toModel` does.
        const e = matrix.elements;
        const scene3 = [0, 1, 2].map((row) => [0, 1, 2].map((column) => e[column * 4 + row] as number));
        const toModelRow = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
        const product = (left: number[][], right: number[][]): number[][] => left.map((row) => [0, 1, 2].map((column) => row.reduce((sum, value, k) => sum + value * (right[k] as number[])[column]!, 0)));
        const transposed = [0, 1, 2].map((row) => [0, 1, 2].map((column) => (toModelRow[column] as number[])[row]!));
        // Turns by quarters have only 0, 1 and -1 in them: the rounding takes away the dust of the floating point.
        const rotation = product(product(toModelRow, scene3), transposed).flat().map((value) => Math.round(value) + 0);
        const moved = toModel(origin.clone().applyMatrix4(matrix).sub(origin));
        return { globalId, rotation, move: moved.map((value) => Math.round(value * 1e9) / 1e9 + 0) as [number, number, number] };
      }),
    undo: () => {
      for (const [id, { matrix }] of applied) apply(id, matrix.clone().invert());
      applied.clear();
      rebuildGrid();
      render();
    },
    setGrid: (step) => {
      if (step !== null && !(step > 0)) throw new Error(`The step of the grid has to be more than zero: ${step}.`);
      gridStep = step;
      rebuildGrid();
      render();
    },
    cameraOrientation: () => [camera.quaternion.x, camera.quaternion.y, camera.quaternion.z, camera.quaternion.w],
    centerOnOrigin: () => {
      moved = true;
      const shift = controls.target.clone().negate();
      controls.target.set(0, 0, 0);
      camera.position.add(shift);
      controls.update();
      render();
    },
    onRender: (listener) => {
      renderListeners.add(listener);
      return () => {
        renderListeners.delete(listener);
      };
    },
    shows: (id) => boxOf(id) !== null,
    globalIds: () => [...elementsByGlobalId.keys()],
    screenPointOf: (id) => {
      const { clientWidth: width, clientHeight: height } = renderer.domElement;
      if (width === 0 || height === 0) return null;
      const box = boundsOf(id);
      camera.updateMatrixWorld();
      // The top of the thing, at the middle of it: where its dots are put, over it.
      const top = new Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2).project(camera);
      if (top.z < -1 || top.z > 1) return null;
      return { x: (top.x * 0.5 + 0.5) * width, y: (-top.y * 0.5 + 0.5) * height };
    },
    centerOn: (id) => {
      const box = boundsOf(id);
      const sphere = box.getBoundingSphere(new Sphere());
      if (!(sphere.radius > 0)) throw new Error(`The thing ${id} has no extent, so there is nothing to take the camera to.`);
      const way = camera.position.clone().sub(controls.target);
      if (way.lengthSq() === 0) throw new Error('The camera is at what it looks at, so it has no side to look at the thing from.');
      way.normalize();
      stopFlight();
      moved = true;

      // How far each corner of the box of the thing is from the middle of it, across the view and up it: the camera looks the way it did, so these are the same where it goes.
      camera.updateMatrixWorld();
      const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const upward = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      const reach: Array<{ across: number; up: number; toward: number }> = [];
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) {
            const corner = new Vector3(x, y, z).sub(sphere.center);
            reach.push({ across: Math.abs(corner.dot(right)), up: Math.abs(corner.dot(upward)), toward: corner.dot(way) });
          }
        }
      }

      let distance: number;
      let zoom = orthographic.zoom;
      if (camera === orthographic) {
        // With parallel lines the distance does not change what is seen: the zoom does.
        const wide = Math.max(...reach.map((corner) => corner.across));
        const high = Math.max(...reach.map((corner) => corner.up));
        if (!(wide > 0 || high > 0)) throw new Error(`The thing ${id} is seen as a point from where the camera is.`);
        distance = Math.max(camera.position.distanceTo(controls.target), sphere.radius * MIN_RADII);
        zoom = Math.min((parallelHeight * viewAspect) / (2 * wide), parallelHeight / (2 * high)) / FRAME_MARGIN;
      } else {
        // The camera is where every corner of the box fits the view, with a margin.
        const vertical = Math.tan((perspective.fov * Math.PI) / 360);
        const horizontal = vertical * viewAspect;
        distance = Math.max(sphere.radius * MIN_RADII, ...reach.map((corner) => corner.toward + FRAME_MARGIN * Math.max(corner.across / horizontal, corner.up / vertical)));
      }
      // What is far from the rest of the scene is seen from near: the near plane is kept short of the thing, which the camera is outside the sphere of.
      perspective.near = Math.min(perspective.near, (distance - sphere.radius) / 2);
      perspective.updateProjectionMatrix();
      orthographic.near = perspective.near;
      orthographic.far = perspective.far;

      const fromTarget = controls.target.clone();
      const fromPosition = camera.position.clone();
      const fromZoom = orthographic.zoom;
      const toTarget = sphere.center.clone();
      const toPosition = toTarget.clone().addScaledVector(way, distance);
      const started = performance.now();
      const fly = (now: number): void => {
        if (disposed) return;
        const progress = Math.min(1, Math.max(0, (now - started) / FLIGHT_MS));
        const eased = 1 - (1 - progress) ** 3;
        controls.target.lerpVectors(fromTarget, toTarget, eased);
        camera.position.lerpVectors(fromPosition, toPosition, eased);
        if (camera === orthographic) {
          orthographic.zoom = fromZoom + (zoom - fromZoom) * eased;
          orthographic.updateProjectionMatrix();
        }
        if (!controls.update()) render();
        flight = progress < 1 ? requestAnimationFrame(fly) : undefined;
      };
      flight = requestAnimationFrame(fly);
    },
    add,
    redraw: render,
    exclude: (globalIds) => {
      let removed = 0;
      for (const id of new Set(globalIds)) {
        const found = [...elements.values()].filter((element) => element.globalId === id);
        if (found.length === 0) continue;
        for (const element of found) {
          for (const mesh of meshesOf.get(element.expressID) ?? []) {
            if (highlighted.some((each) => each.mesh === mesh)) clearHighlight();
            originalMaterial.delete(mesh as Mesh);
            paintedMaterial.delete(mesh as Mesh);
            mesh.parent?.remove(mesh);
            (mesh as Mesh).geometry.dispose();
          }
          meshesOf.delete(element.expressID);
          elements.delete(element.expressID);
        }
        elementsByGlobalId.delete(id);
        applied.delete(id);
        if (chosen === id) chosen = null;
        removed += 1;
      }
      if (removed > 0) {
        rebuildGrid();
        render();
      }
      return removed;
    },
    showOnly: (globalIds) => {
      const allowed = globalIds === null ? null : new Set(globalIds);
      for (const [expressID, meshes] of meshesOf) {
        const element = elements.get(expressID);
        const show = allowed === null || (element?.globalId !== undefined && element.globalId !== '' && allowed.has(element.globalId));
        for (const mesh of meshes) mesh.visible = show;
      }
      if (highlighted.some(({ mesh }) => !mesh.visible)) clearHighlight();
      render();
    },
    paint: (globalId, color, transparency) => {
      const element = elementsByGlobalId.get(globalId);
      if (!element) throw new Error(`The element ${globalId} is not in the scene.`);
      if (transparency < 0 || transparency > 1) throw new Error(`The transparency of ${globalId} is a number from 0 to 1.`);
      const meshes = meshesOf.get(element.expressID) ?? [];
      for (const child of meshes) {
        const mesh = child as Mesh;
        if (highlighted.some((each) => each.mesh === mesh)) clearHighlight();
        const previous = paintedMaterial.get(mesh);
        if (previous) {
          for (const material of Array.isArray(previous) ? previous : [previous]) material.dispose();
        }
        const source = originalMaterial.get(mesh) ?? mesh.material;
        const painted = paintMaterial(source, color, transparency);
        mesh.material = painted;
        paintedMaterial.set(mesh, painted);
      }
      render();
    },
    restoreAppearance: () => {
      clearHighlight();
      for (const [mesh, painted] of paintedMaterial) {
        const original = originalMaterial.get(mesh);
        if (original) mesh.material = original;
        for (const material of Array.isArray(painted) ? painted : [painted]) material.dispose();
      }
      paintedMaterial.clear();
      render();
    },
    expressIdOf: (globalId) => elementsByGlobalId.get(globalId)?.expressID ?? null,
    dispose: () => {
      disposed = true;
      stopFlight();
      clearHighlight();
      renderListeners.clear();
      highlightMaterial.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('pointercancel', cancelLongPress);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      cancelLongPress();
      resizeObserver.disconnect();
      unsubscribeTheme();
      controls.dispose();
      axes.dispose();
      clearGroup(geometryGroup);
      clearGroup(gridGroup);
      if (frameGrid) disposeObject(frameGrid);
      if (previewObject) disposeObject(previewObject);
      models.forEach(disposeGroup);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
