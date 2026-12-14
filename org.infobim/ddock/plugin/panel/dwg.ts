import { makeFilePanel } from '@/ontobdc/shared/adapter/file-panel';
import '@/addon/org.infobim/ddock/domain/model/event';
import '@/addon/org.infobim/ddock/plugin/asset/drawing.css';

/**
 * Content of a DWG tab, read-only; the Dockview panel id is `dwg:<path>`. The
 * browser cannot read DWG, so the file is converted to DXF (acadrust compiled
 * to WebAssembly, in a Web Worker, loaded the first time one opens) and drawn
 * like a DXF. The file in the container is not changed. Closing the tab
 * publishes `presentation.main.dwg.closed` with the path.
 */
export default makeFilePanel({
  prefix: 'dwg',
  className: 'dxf-panel',
  closedEvent: 'presentation.main.dwg.closed',
  render: async (file, element, item) => {
    const [{ convertDwgToDxf }, { renderDrawing }] = await Promise.all([
      import('@/addon/org.infobim/ddock/adapter/viewer/dwg-convert'),
      import('@/addon/org.infobim/ddock/adapter/viewer/drawing-render'),
    ]);
    return renderDrawing(await convertDwgToDxf(file), element, item);
  },
});
