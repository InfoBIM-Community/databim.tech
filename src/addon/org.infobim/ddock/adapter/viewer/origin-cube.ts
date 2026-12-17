import { Matrix4, Quaternion } from 'three';
import type { IfcChange, IfcTurn, IfcViewPoint } from '@/addon/org.infobim/ddock/domain/model/ifc-view';
import type { IfcLengthUnit } from '@/addon/org.infobim/ddock/domain/model/ifc-mesh';
import type { ModelView } from '@/addon/org.infobim/ddock/adapter/viewer/model-view';
import { translate } from '@/ontobdc/shared/plugin/i18n';

/** The space of the cube between the arrows, and the side of the cube, in CSS pixels: it is smaller, so that its corners do not reach the arrows when it is turned. */
const CUBE_PX = 64;
const SOLID_PX = 44;

/** The steps the slider goes through, in metres: from the finest to the coarsest. */
const STEPS: readonly number[] = [0.01, 0.05, 0.1, 0.5, 1, 5, 10];
const INITIAL_STEP = 4;

const SAVE_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M2 2h9l3 3v9H2zm2 1v3h6V3zm4 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>';
const UNDO_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M6 3 3 6l3 3M3 6h6a4 4 0 0 1 0 8H6"/></svg>';

/** The faces of the cube, by the axis of the scene each one looks along: the scene has y going up, and the IFC z up, x to the right, y away. */
const FACES: ReadonlyArray<{ transform: string; color: string; label: string }> = [
  { transform: `rotateY(90deg) translateZ(${SOLID_PX / 2}px)`, color: '#e53935', label: 'X' },
  { transform: `rotateY(-90deg) translateZ(${SOLID_PX / 2}px)`, color: '#e53935', label: '' },
  { transform: `rotateX(90deg) translateZ(${SOLID_PX / 2}px)`, color: '#1e88e5', label: 'Z' },
  { transform: `rotateX(-90deg) translateZ(${SOLID_PX / 2}px)`, color: '#1e88e5', label: '' },
  { transform: `rotateY(180deg) translateZ(${SOLID_PX / 2}px)`, color: '#43a047', label: 'Y' },
  { transform: `translateZ(${SOLID_PX / 2}px)`, color: '#43a047', label: '' },
];

const POSITIONS: Record<IfcTurn, { column: number; row: number }> = {
  up: { column: 2, row: 1 },
  left: { column: 1, row: 2 },
  right: { column: 3, row: 2 },
  down: { column: 2, row: 3 },
};
const TURN_GLYPHS: Record<IfcTurn, string> = { up: '▲', down: '▼', left: '◀', right: '▶' };
const MOVE_GLYPHS: Record<IfcTurn, string> = { up: '↑', down: '↓', left: '←', right: '→' };

export type OriginCube = {
  /** Save and undo, which the panel puts with its other buttons. */
  actions: HTMLElement;
  /** The person clicked the view at the point: what is there is what the arrows change. With no point, nothing is chosen. */
  choose(point: IfcViewPoint | null): void;
  dispose(): void;
};

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const created = document.createElement(tag);
  created.className = className;
  return created;
}

function button(className: string, content: string, title: string): HTMLButtonElement {
  const created = element('button', className);
  created.type = 'button';
  created.innerHTML = content;
  created.title = title;
  created.setAttribute('aria-label', title);
  return created;
}

/**
 * The controls of the federated view, at its left corner. At the top, the step, in the unit of the project, over a slider that
 * changes it, and the grid it makes; then four arrows that move what was clicked one step each (the dot between them shows and hides
 * the grid); then the cube of the origin, with four arrows that turn it a quarter of a turn each; at the bottom, save and undo.
 * The cube has the colors of the axes and turns with what was chosen; two clicks on it bring the origin of the model to the middle
 * of the view.
 */
export function createOriginCube(host: HTMLElement, view: ModelView, unit: IfcLengthUnit, onSave: (changes: IfcChange[]) => void): OriginCube {
  const root = element('div', 'ifc-cube');

  // The step: its value, over the slider.
  const field = element('input', 'ifc-step-value');
  field.type = 'text';
  field.inputMode = 'decimal';
  field.setAttribute('aria-label', translate('ifc.step.value'));
  const symbol = element('span', 'ifc-step-unit');
  symbol.textContent = unit.symbol;
  const stepRow = element('div', 'ifc-step');
  stepRow.append(field, symbol);

  const slider = element('input', 'ifc-step-slider');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(STEPS.length - 1);
  slider.step = '1';
  slider.title = translate('ifc.step.slider');
  slider.setAttribute('aria-label', slider.title);

  // The arrows that move, with the dot of the grid between them.
  const pad = element('div', 'ifc-move');
  const moveButtons: HTMLButtonElement[] = [];
  const gridDot = button('ifc-move-grid', '●', translate('ifc.grid.toggle'));
  gridDot.style.gridColumn = '2';
  gridDot.style.gridRow = '2';
  pad.append(gridDot);
  for (const direction of ['up', 'left', 'right', 'down'] as const) {
    const arrow = button('ifc-move-arrow', MOVE_GLYPHS[direction], translate(`ifc.move.${direction}`));
    arrow.style.gridColumn = String(POSITIONS[direction].column);
    arrow.style.gridRow = String(POSITIONS[direction].row);
    arrow.addEventListener('click', () => {
      view.move(direction, step);
      refresh();
    });
    moveButtons.push(arrow);
    pad.append(arrow);
  }

  // The cube, with its arrows.
  const slot = element('div', 'ifc-cube-slot');
  const cell = element('div', 'ifc-cube-cell');
  const body = element('div', 'ifc-cube-body');
  body.title = translate('ifc.cube.center');
  const solid = element('div', 'ifc-cube-solid');
  for (const { transform, color, label } of FACES) {
    const face = element('div', 'ifc-cube-face');
    face.style.transform = transform;
    face.style.background = color;
    face.style.opacity = label ? '0.9' : '0.45';
    face.textContent = label;
    solid.append(face);
  }
  body.append(solid);
  body.style.gridColumn = '2';
  body.style.gridRow = '2';
  body.addEventListener('dblclick', () => view.centerOnOrigin());
  cell.append(body);
  const turnButtons: HTMLButtonElement[] = [];
  for (const direction of ['up', 'left', 'right', 'down'] as const) {
    const arrow = button('ifc-cube-arrow', TURN_GLYPHS[direction], translate(`ifc.cube.${direction}`));
    arrow.style.gridColumn = String(POSITIONS[direction].column);
    arrow.style.gridRow = String(POSITIONS[direction].row);
    arrow.addEventListener('click', () => {
      view.turn(direction);
      refresh();
    });
    turnButtons.push(arrow);
    cell.append(arrow);
  }
  slot.append(cell);

  const save = button('ifc-action', SAVE_ICON, translate('ifc.save'));
  save.addEventListener('click', () => onSave(view.changes()));
  const undo = button('ifc-action', UNDO_ICON, translate('ifc.undo'));
  undo.addEventListener('click', () => {
    view.undo();
    refresh();
  });
  const actions = element('div', 'ifc-actions');
  actions.append(save, undo);

  root.append(stepRow, slider, pad, slot);
  host.append(root);

  /** The step now, in metres, and whether the grid is shown. */
  let step = STEPS[INITIAL_STEP] as number;
  let gridShown = false;
  let chosen: string | null = null;

  const showStep = (): void => {
    field.value = String(Number((step / unit.metres).toPrecision(6)));
    field.classList.remove('invalid');
    const nearest = STEPS.reduce((best, candidate, index) => (Math.abs(candidate - step) < Math.abs((STEPS[best] as number) - step) ? index : best), 0);
    slider.value = String(nearest);
  };
  const showGrid = (shown: boolean): void => {
    gridShown = shown;
    gridDot.classList.toggle('active', shown);
    view.setGrid(shown ? step : null);
  };

  slider.addEventListener('input', () => {
    step = STEPS[Number(slider.value)] as number;
    showStep();
    showGrid(true);
  });
  field.addEventListener('change', () => {
    const typed = Number(field.value.trim().replace(',', '.'));
    if (!(typed > 0) || !Number.isFinite(typed)) {
      field.classList.add('invalid');
      field.title = translate('ifc.step.invalid');
      return;
    }
    field.title = '';
    step = typed * unit.metres;
    showStep();
    showGrid(true);
  });
  gridDot.addEventListener('click', () => showGrid(!gridShown));
  showStep();

  /** Enables the buttons that have something to do, and turns the cube as what was chosen is turned, seen from the camera. */
  const refresh = (): void => {
    for (const control of [...moveButtons, ...turnButtons]) control.disabled = chosen === null;
    const changed = view.changes().length > 0;
    save.disabled = !changed;
    undo.disabled = !changed;

    const [cx, cy, cz, cw] = view.cameraOrientation();
    const [tx, ty, tz, tw] = view.turnedOrientation();
    const seen = new Quaternion(cx, cy, cz, cw).invert().multiply(new Quaternion(tx, ty, tz, tw));
    // The screen has y going down, as the page does: a turn seen from the camera is mirrored on it.
    const matrix = new Matrix4().makeRotationFromQuaternion(new Quaternion(-seen.x, seen.y, -seen.z, seen.w));
    solid.style.transform = `matrix3d(${matrix.elements.join(',')})`;
  };

  const stop = view.onRender(refresh);
  refresh();

  return {
    /** Save and undo, for the panel to put with its other buttons; they live as long as the cube does. */
    actions,
    choose: (point) => {
      chosen = view.select(point);
      refresh();
    },
    dispose: () => {
      stop();
      root.remove();
      actions.remove();
    },
  };
}
