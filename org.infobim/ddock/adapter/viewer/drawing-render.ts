import { registerDrawingWindow } from '@/addon/org.infobim/ddock/adapter/viewer/drawing-storeys-request';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import type { DrawingView } from '@/addon/org.infobim/ddock/adapter/viewer/drawing-view';
import { EmptySheetError, MODEL_LAYOUT, parseSheets, sheetRegions, type Sheet } from '@/addon/org.infobim/ddock/adapter/viewer/drawing-sheets';
import { federatedStoreys } from '@/addon/org.infobim/ddock/adapter/federated-storeys';
import { federatedLayouts, type FederatedLayoutPlacement } from '@/addon/org.infobim/ddock/adapter/federated-layouts';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';

function section(titleKey: Parameters<typeof translate>[0], items: HTMLElement[]): HTMLElement {
  const element = document.createElement('div');
  element.className = 'dxf-section';
  const title = document.createElement('div');
  title.className = 'dxf-section-title';
  title.textContent = translate(titleKey);
  const list = document.createElement('ul');
  for (const item of items) list.appendChild(document.createElement('li')).appendChild(item);
  element.append(title, list);
  return element;
}

function layersOf(view: DrawingView): HTMLElement[] {
  return view.layers.map((layer) => {
    const label = document.createElement('label');
    label.className = 'dxf-layer';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = true;
    checkbox.dataset.layer = layer.name;
    checkbox.addEventListener('change', () => view.showLayer(layer.name, checkbox.checked));
    const swatch = document.createElement('span');
    swatch.className = 'dxf-layer-swatch';
    swatch.style.background = layer.color;
    const name = document.createElement('span');
    name.textContent = layer.displayName || layer.name;
    label.append(checkbox, swatch, name);
    return label;
  });
}

const STAR_PATH = 'M8 1.5 9.9 5.8 14.5 6.3 11 9.4 12 14 8 11.7 4 14 5 9.4 1.5 6.3 6.1 5.8z';

/** The star of the federation: filled where there is something federated, an outline where there is not. */
function star(size: number, filled: boolean): string {
  const paint = filled ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"';
  return `<svg viewBox="0 0 16 16" width="${size}" height="${size}" ${paint} aria-hidden="true"><path d="${STAR_PATH}"/></svg>`;
}

function iconButton(className: string, icon: string, labelKey: Parameters<typeof translate>[0]): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `dxf-sheets-button ${className}`;
  button.setAttribute('aria-label', translate(labelKey));
  button.title = translate(labelKey);
  button.innerHTML = icon;
  return button;
}

/** What a drawing is called when it is federated: the name of its file, without the extension. */
function titleOf(item: string): string {
  return item.slice(item.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '');
}

/** What the window lists: the model, or a sheet. */
type Entry = {
  button: HTMLButtonElement;
  detail: HTMLElement;
  /** Whether what it is is on view, or on its way to be. */
  onView: () => boolean;
  show: () => void;
};

/**
 * The floating window of a drawing: its model and its sheets, to switch between them, and the layers to show or hide. The star
 * federates the layout that is on view, the model or a sheet, and only it, in a storey of the federation: it lists the storeys (the
 * ones that have the layout already are starred), and the one the person picks is asked for with
 * `presentation.drawing.federate.requested`, with what the layout frames of the model as the regions to place: the extent of the
 * model, or the window of each viewport of the sheet.
 *
 * The star also tells whether the layout on view is federated: filled when the federation has it, in some storey, and an outline when
 * it has not. What it tells is read from the index of the elements of the federation when the window opens and every time the
 * federation is listed again (`presentation.data_environment.federated.found`), until `dispose` is called.
 */
function sheetsWindow(view: DrawingView, sheets: Sheet[], item: string): { element: HTMLElement; dispose: () => void } {
  const window = document.createElement('div');
  window.className = 'dxf-sheets';
  const header = document.createElement('div');
  header.className = 'dxf-sheets-header';
  const title = document.createElement('span');
  title.textContent = translate('drawing.sheets');
  const buttons = document.createElement('span');
  buttons.className = 'dxf-sheets-buttons';
  const federate = iconButton('dxf-sheets-federate', star(14, false), 'drawing.federate');
  const fold = document.createElement('button');
  fold.type = 'button';
  fold.className = 'dxf-sheets-button dxf-sheets-fold';
  fold.setAttribute('aria-label', translate('drawing.sheets'));
  fold.textContent = '–';
  buttons.append(federate, fold);
  header.append(title, buttons);
  const body = document.createElement('div');
  body.className = 'dxf-sheets-body';
  window.append(header, body);

  const storeys = document.createElement('div');
  storeys.className = 'dxf-storeys';
  // The layers are the drawing's, not a sheet's: they are listed once, under whichever entry is open.
  const layers = section('drawing.layers', layersOf(view));
  // The sheet whose paper is being loaded, which takes a while for a large drawing; none once the model is asked for instead.
  let loading: string | undefined;
  // Where this drawing is federated already, by layout and storey: what the star tells.
  let placements: FederatedLayoutPlacement[] = [];
  // The latest reading of the index: the answer of an earlier one, which arrives late, is not what the star tells.
  let reading = 0;

  /** The layout the star federates: the sheet on view, or the one being opened, and else the model. */
  const layoutOnView = (): { layout: string; sheet: Sheet | undefined } => {
    const onView = loading ?? view.sheetOnView;
    const sheet = onView === undefined ? undefined : sheets.find((each) => each.name === onView);
    if (onView !== undefined && !sheet) throw new Error(`The sheet ${onView} is on view and is not one of the sheets of the drawing.`);
    return { layout: sheet ? sheet.name : MODEL_LAYOUT, sheet };
  };
  /** Shows on the star whether the layout on view is federated: a filled star, with the storeys it is in, or an outline. */
  const paint = (): void => {
    const { layout } = layoutOnView();
    const storeyList = placements.filter((each) => each.name === layout).map((each) => each.storey);
    const federated = storeyList.length > 0;
    const label = federated ? translate('drawing.star_federated', { storeys: storeyList.map((each) => each.name ?? each.guid).join(', ') }) : translate('drawing.federate');
    federate.classList.toggle('federated', federated);
    federate.innerHTML = star(14, federated);
    federate.setAttribute('aria-label', label);
    federate.title = label;
  };
  /** Reads where the drawing is federated, from the index of the elements of the federation, and tells the star. */
  const refresh = (): void => {
    const mine = ++reading;
    federatedLayouts()
      .then((found) => {
        if (mine !== reading) return;
        placements = found.filter((each) => each.drawing === item);
        paint();
      })
      .catch((error: unknown) => notify(translate('drawing.federated_state_failed', { message: error instanceof Error ? error.message : String(error) }), 'error'));
  };
  // The federation changes when a layout is federated, from this window or from anywhere else, and it is listed again after that.
  const unsubscribe = eventBus.subscribe('presentation.data_environment.federated.found', refresh);
  let unregister: (() => void) | undefined;
  const dispose = (): void => {
    reading++;
    unsubscribe();
    unregister?.();
  };

  fold.addEventListener('click', () => {
    const folded = window.classList.toggle('folded');
    fold.textContent = folded ? '□' : '–';
  });
  /** The drawing belongs to a storey of the federation: the person picks it from the list that opens under the star. */
  const showStoreys = (): void => {
    window.classList.remove('folded');
    fold.textContent = '–';
    void Promise.all([federatedStoreys(), federatedLayouts()])
      .then(([found, federated]) => {
        if (found.length === 0) {
          notify(translate('drawing.no_storeys'), 'error');
          return;
        }
        // What is federated is the layout on view, or the sheet being opened, and nothing else of the drawing: it is known here, when the
        // list names it, so that what the list says is what the pick federates.
        const { layout, sheet } = layoutOnView();
        const regions = sheet ? sheetRegions(sheet) : [view.bounds()];
        if (regions.length === 0) {
          notify(translate('drawing.sheet_frames_nothing', { sheet: layout }), 'error');
          return;
        }
        // The storeys that have this layout already: federating it there again replaces it.
        const starred = new Set(federated.filter((each) => each.drawing === item && each.name === layout).map((each) => each.storey.guid));
        const name = `${titleOf(item)} · ${sheet ? sheet.name : translate('drawing.model')}`;
        const heading = document.createElement('div');
        heading.className = 'dxf-storeys-title';
        heading.textContent = translate('drawing.federate_in', { title: name });
        const rows = found.map((storey) => {
          const choose = document.createElement('button');
          choose.type = 'button';
          choose.className = 'dxf-storey';
          const mark = document.createElement('span');
          mark.className = 'dxf-storey-mark';
          const label = document.createElement('span');
          label.textContent = storey.elevation === null ? storey.name : `${storey.name} · ${storey.elevation} m`;
          choose.append(mark, label);
          if (starred.has(storey.guid)) {
            choose.classList.add('federated');
            choose.title = translate('drawing.storeys_starred');
            mark.innerHTML = star(12, true);
          }
          choose.addEventListener('click', () => {
            storeys.remove();
            eventBus.publish('presentation.drawing.federate.requested', 'drawing_sheets', { item, title: name, storey: storey.guid, layout, regions });
          });
          return choose;
        });
        const parts: HTMLElement[] = [heading];
        if (starred.size > 0) {
          const hint = document.createElement('div');
          hint.className = 'dxf-storeys-hint';
          hint.textContent = translate('drawing.storeys_starred');
          parts.push(hint);
        }
        storeys.replaceChildren(...parts, ...rows);
        header.after(storeys);
      })
      .catch((error: unknown) => notify(translate('drawing.federate_failed', { message: error instanceof Error ? error.message : String(error) }), 'error'));
  };
  federate.addEventListener('click', () => {
    if (storeys.parentElement) storeys.remove();
    else showStoreys();
  });
  header.addEventListener('pointerdown', (event) => {
    if ((event.target as HTMLElement).closest('button')) return;
    const parent = window.offsetParent as HTMLElement;
    const box = window.getBoundingClientRect();
    const grabX = event.clientX - box.left;
    const grabY = event.clientY - box.top;
    header.setPointerCapture(event.pointerId);
    const move = (moved: PointerEvent) => {
      const bounds = parent.getBoundingClientRect();
      const left = Math.min(Math.max(0, moved.clientX - bounds.left - grabX), bounds.width - window.offsetWidth);
      const top = Math.min(Math.max(0, moved.clientY - bounds.top - grabY), bounds.height - window.offsetHeight);
      window.style.left = `${left}px`;
      window.style.top = `${top}px`;
      window.style.right = 'auto';
    };
    const stop = () => {
      header.removeEventListener('pointermove', move);
      header.removeEventListener('pointerup', stop);
    };
    header.addEventListener('pointermove', move);
    header.addEventListener('pointerup', stop);
  });

  paint();
  refresh();
  unregister = registerDrawingWindow(item, showStoreys);

  if (sheets.length === 0) {
    body.appendChild(layers);
    return { element: window, dispose };
  }

  const tree = document.createElement('ul');
  tree.className = 'dxf-sheet-tree';
  body.appendChild(tree);
  const entry = (name: string, className: string, onView: () => boolean, show: () => void): Entry => {
    const row = document.createElement('li');
    row.className = `dxf-sheet ${className}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dxf-sheet-name';
    button.textContent = name;
    button.setAttribute('aria-expanded', 'false');
    const detail = document.createElement('div');
    detail.className = 'dxf-sheet-detail';
    detail.hidden = true;
    row.append(button, detail);
    tree.appendChild(row);
    return { button, detail, onView, show };
  };

  const showModel = (): void => {
    loading = undefined;
    view.showModel();
    paint();
  };
  /** Shows the whole paper of a sheet, as its tab does in a CAD program. */
  const showSheet = (sheet: Sheet): void => {
    if (view.sheetOnView === sheet.name) return;
    loading = sheet.name;
    paint();
    view
      .showSheet(sheet)
      .then(() => {
        if (loading === sheet.name) loading = undefined;
        paint();
        // Another sheet asked for, or the model, leaves this one not on view.
        if (view.sheetOnView === sheet.name && sheet.skipped.length > 0) notify(translate('drawing.sheet_skipped', { sheet: sheet.name, what: [...new Set(sheet.skipped)].join('; ') }), 'warning');
      })
      .catch((error: unknown) => {
        // The view went back to the model when the sheet could not be shown.
        if (loading === sheet.name) loading = undefined;
        paint();
        if (error instanceof EmptySheetError) notify(translate('drawing.sheet_empty', { sheet: error.sheet }), 'info');
        else notify(translate('drawing.sheet_failed', { message: error instanceof Error ? error.message : String(error) }), 'error');
      });
  };

  const model = entry(translate('drawing.model'), 'dxf-model', () => view.sheetOnView === undefined && loading === undefined, showModel);
  const sheetEntries = sheets.map((sheet) => entry(sheet.name, 'dxf-layout', () => view.sheetOnView === sheet.name || loading === sheet.name, () => showSheet(sheet)));
  const entries = [model, ...sheetEntries];
  for (const opened of entries) {
    opened.button.addEventListener('click', () => {
      // The entry that is open and is not what is on view (a sheet that could not be shown left the model on view) is shown again, as
      // its tab does in a CAD program; it is folded away only when it is what is on view, or is being loaded.
      const again = !opened.detail.hidden && !opened.onView();
      for (const other of entries) {
        const isOpen = other === opened && (other.detail.hidden || again);
        other.detail.hidden = !isOpen;
        other.button.setAttribute('aria-expanded', String(isOpen));
        other.button.parentElement?.classList.toggle('open', isOpen);
      }
      // Folding the entry away leaves what is on view: it is the list that closes, not the drawing.
      if (opened.detail.hidden) return;
      opened.detail.appendChild(layers);
      opened.show();
    });
  }
  // A drawing with sheets opens on its first one, as a CAD program opens on a layout; the model is a click away.
  sheetEntries[0].button.click();
  return { element: window, dispose };
}

/**
 * Draws a DXF drawing in `element` (dxf-viewer, loaded the first time one
 * opens), with a floating window over it: the model and the sheets of the
 * drawing, to switch between them, the layers to show or hide, and the star that
 * federates the layout on view in a storey, and tells whether it is federated.
 * `item` is the path of the drawing in the container. The result releases it.
 */
export async function renderDrawing(dxf: Blob, element: HTMLElement, item: string): Promise<() => void> {
  const { createDrawingView } = await import('@/addon/org.infobim/ddock/adapter/viewer/drawing-view');
  const sheets = parseSheets(await dxf.text());
  // dxf-viewer sets `position: relative` on its container, so it gets a host of its own inside the sized one.
  const canvas = document.createElement('div');
  canvas.className = 'dxf-canvas';
  const host = document.createElement('div');
  host.className = 'dxf-host';
  canvas.appendChild(host);
  element.appendChild(canvas);
  const view = await createDrawingView(host, dxf);
  const federation = sheetsWindow(view, sheets, item);
  element.appendChild(federation.element);
  return () => {
    federation.dispose();
    view.dispose();
  };
}
