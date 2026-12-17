import type { IfcPinnedThing, IfcPinsPort } from '@/addon/org.infobim/ddock/domain/model/ifc-view';
import type { ModelView } from '@/addon/org.infobim/ddock/adapter/viewer/model-view';
import { translate } from '@/ontobdc/shared/plugin/i18n';

/** The width and the height of a pin, in CSS pixels: its tip is at the middle of its bottom, and that is where the thing it is over is. */
const PIN_WIDTH_PX = 24;
const PIN_HEIGHT_PX = 32;
/** What the view needs over a pin, and at each side of it, for the name of the pin to be read whole; where there is less, the name goes under the pin, or toward the middle of the view. */
const NAME_HEIGHT_PX = 44;
const NAME_HALF_WIDTH_PX = 130;

/** A map pin: filled with the color of the brand, with a white edge and a white dot, which the stylesheet colors. */
const PIN_ICON = `<svg viewBox="0 0 ${PIN_WIDTH_PX} ${PIN_HEIGHT_PX}" width="${PIN_WIDTH_PX}" height="${PIN_HEIGHT_PX}" aria-hidden="true"><path d="M12 30.5S22 20 22 12.5a10 10 0 1 0-20 0C2 20 12 30.5 12 30.5z" fill="currentColor" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="12.5" r="3.6" fill="#fff"/></svg>`;

export type ObjectPins = IfcPinsPort & {
  dispose(): void;
};

/**
 * Puts pins over the things of the view: each one is at the top of its thing, follows it as the view turns, moves and zooms, and is
 * not shown while the thing is behind the camera or so near the border of the view that the border would cut the pin. The name
 * of the thing shows when the pointer is over its pin, and two clicks take the pin off. The pins of things that are on the
 * same place of the view, such as the layouts of one drawing, are put side by side, so that every pin can be reached.
 * There are no pins until `reveal` puts them.
 */
export function createObjectPins(container: HTMLElement, view: ModelView): ObjectPins {
  const root = document.createElement('div');
  root.className = 'ifc-pins';
  container.append(root);

  const pins = new Map<string, HTMLButtonElement>();

  const refresh = (): void => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    // Where the pins already put in this pass are, by the cell of a grid the size of a pin they are in: a pin that would cover another goes to the right of it.
    const placed = new Map<string, Array<{ x: number; y: number }>>();
    const covers = (x: number, y: number): boolean => {
      const column = Math.floor(x / PIN_WIDTH_PX);
      const row = Math.floor(y / PIN_HEIGHT_PX);
      for (let c = column - 1; c <= column + 1; c += 1) {
        for (let r = row - 1; r <= row + 1; r += 1) {
          if (placed.get(`${c}:${r}`)?.some((other) => Math.abs(other.x - x) < PIN_WIDTH_PX && Math.abs(other.y - y) < PIN_HEIGHT_PX)) return true;
        }
      }
      return false;
    };
    for (const [globalId, pin] of pins) {
      const point = view.screenPointOf(globalId);
      let shown = false;
      if (point) {
        let x = Math.round(point.x);
        const y = Math.round(point.y);
        while (covers(x, y)) x += PIN_WIDTH_PX;
        // Only whole pins are shown: the pins the border of the view would cut are not.
        shown = x - PIN_WIDTH_PX / 2 >= 0 && x + PIN_WIDTH_PX / 2 <= width && y - PIN_HEIGHT_PX >= 0 && y <= height;
        if (shown) {
          const cell = `${Math.floor(x / PIN_WIDTH_PX)}:${Math.floor(y / PIN_HEIGHT_PX)}`;
          placed.set(cell, [...(placed.get(cell) ?? []), { x, y }]);
          pin.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
          pin.classList.toggle('name-below', y - PIN_HEIGHT_PX < NAME_HEIGHT_PX);
          pin.classList.toggle('name-start', x < NAME_HALF_WIDTH_PX);
          pin.classList.toggle('name-end', x > width - NAME_HALF_WIDTH_PX);
        }
      }
      pin.style.display = shown ? '' : 'none';
    }
  };

  const drop = (globalId: string): void => {
    pins.get(globalId)?.remove();
    pins.delete(globalId);
  };

  const make = (thing: IfcPinnedThing): HTMLButtonElement => {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'ifc-pin';
    pin.dataset.globalId = thing.globalId;
    pin.dataset.name = thing.name;
    pin.setAttribute('aria-label', translate('ifc.pin.label', { name: thing.name }));
    pin.innerHTML = PIN_ICON;
    // Two clicks take the pin off, and so does the Delete key on a pin that has the focus.
    const takeOff = (): void => {
      drop(thing.globalId);
      refresh();
    };
    pin.addEventListener('dblclick', takeOff);
    pin.addEventListener('keydown', (event) => {
      if (event.key === 'Delete' || event.key === 'Backspace') takeOff();
    });
    root.append(pin);
    return pin;
  };

  const stop = view.onRender(refresh);

  return {
    reveal: (things) => {
      const shown = things.filter((thing) => view.shows(thing.globalId));
      for (const thing of shown) if (!pins.has(thing.globalId)) pins.set(thing.globalId, make(thing));
      refresh();
      return shown.length;
    },
    hide: (globalIds) => {
      globalIds.forEach(drop);
      refresh();
    },
    dispose: () => {
      stop();
      pins.clear();
      root.remove();
    },
  };
}
