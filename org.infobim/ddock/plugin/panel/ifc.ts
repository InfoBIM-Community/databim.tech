import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { REFRESH_ICON } from '@/ontobdc/shared/adapter/menu-icons';
import { makeFilePanel } from '@/ontobdc/shared/adapter/file-panel';
import '@/addon/org.infobim/ddock/domain/model/event';
import '@/addon/org.infobim/ddock/plugin/asset/ifc.css';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import { ContainerFileRepository } from '@/ontobdc/shared/adapter/container-file-repository';
import { IfcViewRepository } from '@/addon/org.infobim/ddock/adapter/ifc-view-repository';
import { HIDE_ICON } from '@/addon/org.infobim/ddock/adapter/menu-icons';
import type { IfcElementInfo } from '@/addon/org.infobim/ddock/domain/model/ifc-mesh';
import { createObjectPins } from '@/addon/org.infobim/ddock/adapter/viewer/object-pins';
import type { OriginCube } from '@/addon/org.infobim/ddock/adapter/viewer/origin-cube';

/** Where the IFC files of the federation are, and the files that join them under a place: only in them is something changed, so only they have the cube. */
const FEDERATION_DIRECTORIES = ['.__infobim__/payload/federated/', '.__infobim__/cache/'];

export default makeFilePanel({
  prefix: 'ifc',
  className: 'ifc-panel',
  closedEvent: 'presentation.main.ifc.closed',
  render: async (file, element, item) => {
    const [{ createModelView }, bytes] = await Promise.all([
      import('@/addon/org.infobim/ddock/adapter/viewer/model-view'),
      file.arrayBuffer(),
    ]);

    let cube: OriginCube | null = null;
    const view = createModelView(element, {
      onClick: ({ x, y }) => {
        cube?.choose({ x, y });
        eventBus.publish('presentation.ifc.view.clicked', 'ifc', { item, x, y });
      },
      onAxisClick: (axis) => eventBus.publish('presentation.ifc.view.axis_clicked', 'ifc', { item, axis }),
      onProjectionChange: (projection) => eventBus.publish('presentation.ifc.view.projection.changed', 'ifc', { item, projection }),
      onOpen: ({ x, y }) => eventBus.publish('presentation.ifc.view.double_clicked', 'ifc', { item, x, y }),
    });

    let handle;
    try {
      handle = await view.add(new Uint8Array(bytes));
    } catch (error) {
      view.dispose();
      throw error;
    }

    // The layouts of drawings of the federation in the model, as its annotations say them: each lies flat at its storey, drawn from the
    // drawing of the project it refers to, by its path from the root of the project, only inside the windows its layout frames, each
    // with its line. A DWG is converted into the DXF it is drawn from.
    const releases: Array<() => void> = [];
    const drawings = document.createElement('div');
    drawings.className = 'ifc-drawings-host';
    element.append(drawings);
    try {
      const folder = ContainerRepository.getInstance().get()?.folder;
      if (!folder) throw new Error('There is no open container to read the drawing views from.');
      const repository = ContainerFileRepository.of(folder);
      const { createDrawingView } = await import('@/addon/org.infobim/ddock/adapter/viewer/drawing-view');
      for (const info of handle.drawingViews) {
        const file = await repository.file(info.drawing);
        const dxf = /\.dwg$/i.test(info.drawing) ? await (await import('@/addon/org.infobim/ddock/adapter/viewer/dwg-convert')).convertDwgToDxf(file) : file;
        const drawing = await createDrawingView(drawings, dxf);
        releases.push(view.addDrawingView(info, drawing.solid(), drawing.metresPerUnit), () => drawing.dispose());
      }
    } catch (error) {
      releases.forEach((release) => release());
      view.dispose();
      throw error;
    }

    // Takes the selected element out of the view, which the button next to it, that reads the file again, undoes. The button has something to do only while an
    // element is selected: the selection comes in `presentation.ifc.element.selected`, which carries no element when the selection is cleared, as hiding the element does.
    const hide = document.createElement('button');
    hide.type = 'button';
    hide.className = 'ifc-hide';
    hide.innerHTML = HIDE_ICON;
    let selected: IfcElementInfo | null = null;
    const showSelection = (element: IfcElementInfo | null): void => {
      selected = element;
      hide.disabled = element === null;
      hide.title = translate(element === null ? 'ifc.hide.none' : 'ifc.hide');
      hide.setAttribute('aria-label', hide.title);
    };
    showSelection(null);
    hide.addEventListener('click', () => {
      if (!selected) throw new Error('There is no selected element to hide.');
      view.hide(selected.expressID);
      cube?.choose(null);
      eventBus.publish('presentation.ifc.element.selected', 'ifc', { item, element: null });
    });
    const stopSelection = eventBus.subscribe('presentation.ifc.element.selected', ({ payload }) => {
      if (payload?.item === item) showSelection(payload.element);
    });

    // Reads the file again, to see what a command changed in it, such as the name of an element.
    const reload = document.createElement('button');
    reload.type = 'button';
    reload.className = 'ifc-reload';
    reload.title = translate('file.reload');
    reload.setAttribute('aria-label', reload.title);
    reload.innerHTML = REFRESH_ICON;
    reload.addEventListener('click', () => eventBus.publish('presentation.explorer.file.reload.requested', 'ifc', { item }));
    const toolbar = document.createElement('div');
    toolbar.className = 'ifc-toolbar';
    toolbar.append(hide, reload);
    element.append(toolbar);

    if (FEDERATION_DIRECTORIES.some((directory) => item.startsWith(directory))) {
      const { createOriginCube } = await import('@/addon/org.infobim/ddock/adapter/viewer/origin-cube');
      cube = createOriginCube(element, view, handle.unit, (changes) => eventBus.publish('presentation.ifc.changes.save.requested', 'ifc', { item, changes }));
      // Save and undo go before reload, at the top right, where the buttons of the panels are.
      toolbar.prepend(cube.actions);
    }

    // The pins are what the Data Environment puts over the things of the view to tell where they are; there are none until it asks for them.
    const pins = createObjectPins(element, view);

    const forget = IfcViewRepository.getInstance().register(item, view, pins);
    return () => {
      stopSelection();
      pins.dispose();
      cube?.dispose();
      releases.forEach((release) => release());
      forget();
      view.dispose();
    };
  },
});
