/** The name of the layout of the model space in a DXF drawing, whatever the language of the person. */
export const MODEL_LAYOUT = 'Model';

/** A sheet with nothing on its paper and no viewport: there is nothing to show of it, which is not a failure of the drawing. */
export class EmptySheetError extends Error {
  constructor(readonly sheet: string) {
    super(`The sheet ${sheet} has nothing to draw.`);
  }
}

/** A viewport of a sheet that looks straight down at the model: the rectangle it takes of the paper and the point of the model at its middle. */
export type SheetViewport = { paper: { x: number; y: number; width: number; height: number }; model: { x: number; y: number }; paperPerModel: number };

/** One sheet (a paper space layout) of a DXF drawing, in the order of its tab. */
export type Sheet = { name: string; viewports: SheetViewport[]; /** Why each viewport that is not drawn is not. */ skipped: string[] };

/**
 * What a sheet frames of the model: the window of the model that each of its viewports shows, in the units and the coordinates of the
 * drawing. A viewport shows the model around its `model` point, at `paperPerModel` paper units to a drawing unit, over its rectangle of
 * the paper. Each region says its `paperPerModel` too: with the units the drawing and its paper are in, it is the scale the viewport is at.
 */
export function sheetRegions(sheet: Sheet): { minX: number; minY: number; maxX: number; maxY: number; paperPerModel: number }[] {
  return sheet.viewports.map((port) => {
    const halfWidth = port.paper.width / (2 * port.paperPerModel);
    const halfHeight = port.paper.height / (2 * port.paperPerModel);
    return { minX: port.model.x - halfWidth, minY: port.model.y - halfHeight, maxX: port.model.x + halfWidth, maxY: port.model.y + halfHeight, paperPerModel: port.paperPerModel };
  });
}

type Group = { code: number; value: string };

function* groups(text: string): Generator<Group> {
  const lines = text.split(/\r?\n/);
  for (let index = 0; index + 1 < lines.length; index += 2) yield { code: Number(lines[index].trim()), value: lines[index + 1].trim() };
}

type Layout = { handle: string; name: string; order: number; record: string };
type Viewport = { status: number; look: string; owner: string; paperX: number; paperY: number; paperWidth: number; paperHeight: number; centerX: number; centerY: number; targetX: number; targetY: number; height: number; plan: boolean };

const SPACE_ONE_TO_ONE = 1e-6;

/** How far from straight down a viewport may look and still be a plan: the tangent of 2°; drawings come with directions off by a degree or less. */
const LEVEL_TOLERANCE = Math.tan((2 * Math.PI) / 180);

/**
 * The sheets of a DXF drawing: its layouts of paper space and, for each, the viewports that show the model on it. The viewport that
 * frames the whole paper, the one that shows it at scale 1:1, is left out, and only the plan viewports, which look straight down with
 * no twist, are drawn. The views of a sheet are not read from the viewports: the person draws them.
 *
 * Raises:
 *   Error: a layout without a name or without the paper space it owns, or a viewport that shows nothing.
 */
export function parseSheets(text: string): Sheet[] {
  const layouts: Layout[] = [];
  const viewports: Viewport[] = [];
  let kind = '';
  let layout: Partial<Layout> & { owners: string[]; subclass?: string } = { owners: [] };
  let viewport: Partial<Viewport> & { directionX: number; directionY: number; directionZ: number; twist: number; status: number } = { directionX: 0, directionY: 0, directionZ: 1, twist: 0, status: 1 };
  const close = () => {
    if (kind === 'LAYOUT') {
      const record = layout.owners.at(-1);
      if (layout.name === undefined || layout.handle === undefined || record === undefined) throw new Error('A layout of the drawing has no name or no paper space.');
      layouts.push({ handle: layout.handle, name: layout.name, order: layout.order ?? 0, record });
    } else if (kind === 'VIEWPORT') {
      const { owner, paperX, paperY, paperWidth, paperHeight, centerX, centerY, height } = viewport;
      if (owner === undefined || paperX === undefined || paperY === undefined || paperWidth === undefined || paperHeight === undefined || centerX === undefined || centerY === undefined || height === undefined || !(height > 0))
        throw new Error('A viewport of the drawing shows nothing.');
      const plan = viewport.directionZ > 0 && Math.hypot(viewport.directionX, viewport.directionY) / viewport.directionZ < LEVEL_TOLERANCE && viewport.twist === 0;
      viewports.push({ status: viewport.status, look: `direction ${viewport.directionX} ${viewport.directionY} ${viewport.directionZ}, twist ${viewport.twist}`, owner, paperX, paperY, paperWidth, paperHeight, centerX, centerY, targetX: viewport.targetX ?? 0, targetY: viewport.targetY ?? 0, height, plan });
    }
    layout = { owners: [] };
    viewport = { directionX: 0, directionY: 0, directionZ: 1, twist: 0, status: 1 };
  };
  for (const { code, value } of groups(text)) {
    if (code === 0) {
      close();
      kind = value;
      continue;
    }
    if (kind === 'LAYOUT') {
      if (code === 5) layout.handle = value;
      else if (code === 100) layout.subclass = value;
      else if (code === 1 && layout.subclass === 'AcDbLayout') layout.name = value;
      else if (code === 71) layout.order = Number(value);
      else if (code === 330) layout.owners.push(value);
    } else if (kind === 'VIEWPORT') {
      if (code === 330) viewport.owner = value;
      else if (code === 10) viewport.paperX = Number(value);
      else if (code === 20) viewport.paperY = Number(value);
      else if (code === 68) viewport.status = Number(value);
      else if (code === 40) viewport.paperWidth = Number(value);
      else if (code === 41) viewport.paperHeight = Number(value);
      else if (code === 12) viewport.centerX = Number(value);
      else if (code === 22) viewport.centerY = Number(value);
      else if (code === 45) viewport.height = Number(value);
      else if (code === 17) viewport.targetX = Number(value);
      else if (code === 27) viewport.targetY = Number(value);
      else if (code === 16) viewport.directionX = Number(value);
      else if (code === 26) viewport.directionY = Number(value);
      else if (code === 36) viewport.directionZ = Number(value);
      else if (code === 51) viewport.twist = Number(value);
    }
  }
  close();
  return layouts
    .filter((each) => each.name !== MODEL_LAYOUT)
    .sort((first, second) => first.order - second.order)
    .map((each) => {
      const own = viewports.filter((port) => port.owner === each.record && Math.abs(port.paperHeight / port.height - 1) > SPACE_ONE_TO_ONE);
      // A viewport that is off (status 0) or out of the paper (negative) shows nothing; one that looks from another side or is twisted is not drawn.
      const ports = own.filter((port) => port.plan && port.status > 0);
      const skipped = own.filter((port) => !ports.includes(port)).map((port) => (port.status > 0 ? `a viewport that looks ${port.look}` : `a viewport that is off (status ${port.status})`));
      return {
      name: each.name,
      skipped,
      viewports: ports.map((port) => ({
        paper: { x: port.paperX, y: port.paperY, width: port.paperWidth, height: port.paperHeight },
        model: { x: port.targetX + port.centerX, y: port.targetY + port.centerY },
        paperPerModel: port.paperHeight / port.height,
      })),
      };
    });
}

/**
 * The DXF text that draws only what a sheet has on its paper: the drawing with its model space replaced by the entities of the
 * layout (its frame, legend, title block...). The viewports are not part of it: they are drawn from the model, by the view.
 *
 * Raises:
 *   Error: the layout is not in the drawing or the paper space it owns has no block.
 */
export function sheetDxf(text: string, name: string): string {
  const lines = text.split(/\r?\n/);
  // Where each entity starts: the line of its `0` group, with the section and the block it is in.
  type Part = { start: number; end: number; kind: string; section: string; block: string };
  const parts: Part[] = [];
  let section = '';
  let block = '';
  for (let at = 0; at + 1 < lines.length; at += 2) {
    if (lines[at].trim() !== '0') continue;
    const kind = lines[at + 1].trim();
    if (parts.length > 0) parts[parts.length - 1].end = at;
    if (kind === 'SECTION') section = lines[at + 3].trim();
    else if (kind === 'ENDSEC') section = '';
    else if (kind === 'BLOCK') block = '';
    parts.push({ start: at, end: lines.length, kind, section, block });
    if (kind === 'BLOCK') {
      for (let inner = at + 2; inner + 1 < lines.length && lines[inner].trim() !== '0'; inner += 2) if (lines[inner].trim() === '2') block = lines[inner + 1].trim();
      parts[parts.length - 1].block = block;
    }
    if (kind === 'ENDBLK') block = '';
  }
  const group = (part: Part, code: string): string | undefined => {
    for (let at = part.start + 2; at + 1 < part.end; at += 2) if (lines[at].trim() === code) return lines[at + 1].trim();
    return undefined;
  };
  const groupsOf = (part: Part, code: string): string[] => {
    const values: string[] = [];
    for (let at = part.start + 2; at + 1 < part.end; at += 2) if (lines[at].trim() === code) values.push(lines[at + 1].trim());
    return values;
  };
  const records = new Map<string, string>();
  for (const part of parts) if (part.kind === 'BLOCK_RECORD') records.set(group(part, '5') ?? '', group(part, '2') ?? '');
  const layout = parts.find((part) => part.kind === 'LAYOUT' && groupsOf(part, '1').includes(name));
  if (!layout) throw new Error(`The drawing has no layout ${name}.`);
  const handle = groupsOf(layout, '330').at(-1);
  const recordName = handle === undefined ? undefined : records.get(handle);
  if (recordName === undefined) throw new Error(`The layout ${name} has no paper space.`);
  const entities = parts.filter((part) => part.section === 'ENTITIES' && part.kind !== 'SECTION' && part.kind !== 'ENDSEC');
  const drawn = /^\*paper_space$/i.test(recordName)
    ? entities.filter((part) => group(part, '67') === '1')
    : parts.filter((part) => part.section === 'BLOCKS' && part.block === recordName && part.kind !== 'BLOCK' && part.kind !== 'ENDBLK');
  const opening = parts.find((part) => part.kind === 'SECTION' && lines[part.start + 3]?.trim() === 'ENTITIES');
  if (!opening) throw new Error('The drawing has no entities section.');
  const closing = parts.find((part) => part.kind === 'ENDSEC' && part.start > opening.start);
  if (!closing) throw new Error('The entities section of the drawing is not closed.');
  // Joined piece by piece: a drawing has more lines than a call can take as arguments.
  const pieces = [lines.slice(0, opening.end).join('\n')];
  for (const part of drawn) if (part.kind !== 'VIEWPORT') pieces.push(lines.slice(part.start, part.end).join('\n'));
  pieces.push(lines.slice(closing.start).join('\n'));
  return pieces.join('\n');
}

/**
 * The origin dxf-viewer moved the drawing by, in the coordinates of the drawing. A drawing whose model space has nothing, such as a
 * sheet template that draws only its paper, has no origin: its coordinates are the scene's, from 0, 0.
 */
export function originOf(origin: { x: number; y: number } | null | undefined): { x: number; y: number } {
  return origin ?? { x: 0, y: 0 };
}
