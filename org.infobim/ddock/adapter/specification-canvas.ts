import type { IfcViewPort } from '@/addon/org.infobim/ddock/domain/model/ifc-view';
import type { CanvasElement, SpecificationEvaluation } from '@/addon/org.infobim/ddock/domain/model/specification';
import { IDS_FAIL_COLOR } from '@/addon/org.infobim/ddock/domain/model/specification';

/** What a specification needs of a view: to show only some of its elements, and to paint them. */
type PaintedView = Pick<IfcViewPort, 'globalIds' | 'showOnly' | 'restoreAppearance' | 'expressIdOf' | 'paint'>;

/** What a view looked like before a specification was applied, so Remove can put it back. */
export type CanvasSnapshot = {
  item: string;
  shown: string[];
};

const snapshots = new Map<string, CanvasSnapshot>();

/** Remember the GlobalIds the view has now, once, before the first apply. */
export function rememberCanvas(item: string, view: PaintedView): void {
  if (snapshots.has(item)) return;
  snapshots.set(item, { item, shown: view.globalIds() });
}

/** Apply an evaluation: only matched (or applicable) elements stay visible, painted as the canvas says. */
export function applyEvaluation(item: string, view: PaintedView, evaluation: SpecificationEvaluation): void {
  rememberCanvas(item, view);
  const visible = evaluation.canvas.elements.filter((element) => element.visible !== false);
  const shown = visible.map((element) => element.global_id);
  view.showOnly(shown);
  view.restoreAppearance();
  for (const element of visible) {
    if (view.expressIdOf(element.global_id) === null) continue;
    paintOne(view, element, evaluation.format === 'ids' ? IDS_FAIL_COLOR : null);
  }
}

function paintOne(view: PaintedView, element: CanvasElement, idsFail: string | null): void {
  const color = element.failed ? (element.color ?? idsFail) : element.color;
  const transparency = element.transparency ?? 0;
  if (!color && transparency === 0) return;
  view.paint(element.global_id, color, transparency);
}

/** Put the view back as it was before the specification was applied. */
export function restoreCanvas(item: string, view: PaintedView): void {
  const snapshot = snapshots.get(item);
  view.restoreAppearance();
  view.showOnly(null);
  if (snapshot) snapshots.delete(item);
}

export function appliedCanvasOf(item: string): CanvasSnapshot | undefined {
  return snapshots.get(item);
}
