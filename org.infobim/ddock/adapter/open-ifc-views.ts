import { activePanelId } from '@/ontobdc/shared/adapter/active-panel';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { IfcViewRepository, type IfcOpenView } from '@/addon/org.infobim/ddock/adapter/ifc-view-repository';
import '@/addon/org.infobim/ddock/domain/model/event';

/** The id of the tab of the surface that shows an IFC file of the container. */
const tabOf = (view: IfcOpenView): string => `ifc:${view.item}`;

/** The open 3D views that show at least one of the things, by GlobalId, in the order they were opened. */
export function viewsShowing(globalIds: string[]): IfcOpenView[] {
  return IfcViewRepository.getInstance().all().filter(({ view }) => globalIds.some((globalId) => view.shows(globalId)));
}

/** Whether the tab that is in front is the one of the view. */
export function isInFront(view: IfcOpenView): boolean {
  return activePanelId() === tabOf(view);
}

/**
 * Brings the tab of the view to the front, and resolves on the frame after, when the tab has the size the view is drawn at: what
 * the view is asked to do before that is done to a view of no size.
 */
export async function bringToFront(view: IfcOpenView, source: string): Promise<void> {
  if (isInFront(view)) return;
  eventBus.publish('presentation.main.panel.open.requested', source, { container: 'surface', id: tabOf(view), component: 'ifc' });
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}
