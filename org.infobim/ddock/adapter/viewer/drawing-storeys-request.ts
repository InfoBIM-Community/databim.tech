/**
 * Asks the window of a drawing for its list of storeys, as its star does: the Federate entry of the menu of the file opens the drawing
 * and asks here. The window of a drawing that is still opening (a DWG is converted first) is asked as soon as it is there.
 */
const windows = new Map<string, () => void>();
const waiting = new Set<string>();

export function askStoreys(item: string): void {
  const show = windows.get(item);
  if (show) show();
  else waiting.add(item);
}

/** The window of the drawing at `item` is there, and `show` lists its storeys. The result takes it away. */
export function registerDrawingWindow(item: string, show: () => void): () => void {
  windows.set(item, show);
  if (waiting.delete(item)) show();
  return () => {
    if (windows.get(item) === show) windows.delete(item);
  };
}
