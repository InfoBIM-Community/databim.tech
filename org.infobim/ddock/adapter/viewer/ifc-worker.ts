/// <reference lib="webworker" />
import { IFCANNOTATION, IFCPROJECT, IFCRELASSOCIATESDOCUMENT, IfcAPI } from 'web-ifc';
import wasmUrl from 'web-ifc/web-ifc.wasm?url';
import type {
  IfcConvertRequest,
  IfcConvertResponse,
  IfcDrawingViewInfo,
  IfcDrawingWindow,
  IfcElementInfo,
  IfcLengthUnit,
  IfcMeshData,
} from '@/addon/org.infobim/ddock/domain/model/ifc-mesh';

let api: Promise<IfcAPI> | null = null;

function ifcApi(): Promise<IfcAPI> {
  api ??= (async () => {
    const instance = new IfcAPI();
    await instance.Init(() => wasmUrl, true);
    return instance;
  })().catch((error: unknown) => {
    api = null;
    throw error;
  });
  return api;
}

const PREFIXES: Record<string, number> = { EXA: 1e18, PETA: 1e15, TERA: 1e12, GIGA: 1e9, MEGA: 1e6, KILO: 1e3, HECTO: 1e2, DECA: 1e1, DECI: 1e-1, CENTI: 1e-2, MILLI: 1e-3, MICRO: 1e-6, NANO: 1e-9 };

const SI_SYMBOLS: Record<string, string> = { KILO: 'km', DECI: 'dm', CENTI: 'cm', MILLI: 'mm' };
const CONVERSION_SYMBOLS: Record<string, string> = { INCH: 'in', FOOT: 'ft', YARD: 'yd', MILE: 'mi' };

/** An SI length unit: the metre, with its prefix. */
function siUnit(unit: any): IfcLengthUnit {
  if (unit?.Name?.value !== 'METRE') throw new Error(`The length unit is not a metre: ${unit?.Name?.value}`);
  const prefix = unit.Prefix?.value;
  if (prefix === undefined || prefix === null) return { symbol: 'm', metres: 1 };
  if (!(prefix in PREFIXES)) throw new Error(`The length unit has a prefix that is not known: ${prefix}`);
  const symbol = SI_SYMBOLS[prefix];
  if (symbol === undefined) throw new Error(`The length unit has a prefix that has no symbol: ${prefix}`);
  return { symbol, metres: PREFIXES[prefix] };
}

/** The length unit of the model: how it is written, and how many metres one of it is. */
function lengthUnit(ifc: IfcAPI, modelID: number): IfcLengthUnit {
  const projects = ifc.GetLineIDsWithType(modelID, IFCPROJECT);
  if (projects.size() !== 1) throw new Error(`The model has ${projects.size()} IfcProject, and it has to have exactly one.`);
  const units: any[] = ifc.GetLine(modelID, projects.get(0), true).UnitsInContext?.Units ?? [];
  const lengths = units.filter((unit) => unit?.UnitType?.value === 'LENGTHUNIT');
  if (lengths.length !== 1) throw new Error(`The model has ${lengths.length} length units, and it has to have exactly one.`);
  const unit = lengths[0];
  if (!unit.ConversionFactor) return siUnit(unit);
  const symbol = CONVERSION_SYMBOLS[String(unit.Name?.value)];
  if (symbol === undefined) throw new Error(`The length unit has no symbol: ${unit.Name?.value}`);
  return { symbol, metres: unit.ConversionFactor.ValueComponent.value * siUnit(unit.ConversionFactor.UnitComponent).metres };
}

type Matrix = number[];

const multiply = (left: Matrix, right: Matrix): Matrix => {
  const product: Matrix = new Array(16).fill(0);
  for (let row = 0; row < 4; row += 1) for (let column = 0; column < 4; column += 1) for (let inner = 0; inner < 4; inner += 1) product[row * 4 + column] += left[row * 4 + inner] * right[inner * 4 + column];
  return product;
};

const unit = (vector: number[]): number[] => {
  const length = Math.hypot(...vector);
  if (!(length > 0)) throw new Error('A placement has a direction with no length.');
  return vector.map((component) => component / length);
};

/** The 4x4 matrix of a placement and of the ones it is relative to, in row-major order, in the units of the model. */
function placementMatrix(placement: any): Matrix {
  const axes = placement.RelativePlacement;
  const location: number[] = axes.Location.Coordinates.map((value: any) => value.value);
  const z = axes.Axis ? unit(axes.Axis.DirectionRatios.map((value: any) => value.value)) : [0, 0, 1];
  const reference = axes.RefDirection ? axes.RefDirection.DirectionRatios.map((value: any) => value.value) : [1, 0, 0];
  const along = reference[0] * z[0] + reference[1] * z[1] + (reference[2] ?? 0) * z[2];
  const x = unit([reference[0] - along * z[0], reference[1] - along * z[1], (reference[2] ?? 0) - along * z[2]]);
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const own = [x[0], y[0], z[0], location[0], x[1], y[1], z[1], location[1], x[2], y[2], z[2], location[2] ?? 0, 0, 0, 0, 1];
  return placement.PlacementRelTo ? multiply(placementMatrix(placement.PlacementRelTo), own) : own;
}

/** A matrix with its translation in metres. */
function inMetres(matrix: Matrix, scale: number): Matrix {
  return matrix.map((value, index) => (index % 4 === 3 && index < 12 ? value * scale : value));
}

/** A closed rectangle with its sides along the axes, as an outline of the annotation of a layout says a window, in metres. */
function windowOf(outline: any, scale: number, name: string): IfcDrawingWindow {
  const points: number[][] = outline.Points.map((point: any) => point.Coordinates.map((value: any) => Number(value.value)));
  const xs = [...new Set(points.map((point) => point[0]))].sort((left, right) => left - right);
  const ys = [...new Set(points.map((point) => point[1]))].sort((left, right) => left - right);
  // Each side moves along one axis only, which a figure of eight, with the same four corners, does not.
  const sides = points.length === 5 && points.slice(1).every((point, index) => (point[0] === points[index][0]) !== (point[1] === points[index][1]));
  if (!sides || points[0][0] !== points[4][0] || points[0][1] !== points[4][1] || xs.length !== 2 || ys.length !== 2) {
    throw new Error(`An outline of the annotation ${name} is not a closed rectangle with its sides along the axes.`);
  }
  return { minX: xs[0] * scale, minY: ys[0] * scale, maxX: xs[1] * scale, maxY: ys[1] * scale };
}

/** The windows of the model that the layout of an annotation frames: its outlines, which are the closed rectangles of the `Annotation` representation. */
function windowsOf(annotation: any, scale: number): IfcDrawingWindow[] {
  const name = String(annotation.Name?.value);
  const outlines = annotation.Representation.Representations.find((each: any) => each.RepresentationIdentifier?.value === 'Annotation')?.Items;
  if (!Array.isArray(outlines) || outlines.length === 0) {
    throw new Error(`The annotation ${name} has no outline of what its layout frames of the drawing: it was federated before layouts were, and has to be federated again.`);
  }
  return outlines.map((outline: any) => windowOf(outline, scale, name));
}

/**
 * Where the origin of the drawing is, in the coordinates of the annotation of a layout, in metres: the point of its `DrawingOrigin`
 * representation. It is not read from the placement of the annotation, which is where the person put it: moving the annotation moves
 * the corner of its windows, and the drawing with it, and does not change where the origin of the drawing is in the annotation.
 */
function originOf(annotation: any, scale: number): [number, number, number] {
  const point = annotation.Representation.Representations.find((each: any) => each.RepresentationIdentifier?.value === 'DrawingOrigin')?.Items?.[0];
  if (!point) {
    throw new Error(`The annotation ${String(annotation.Name?.value)} does not say where the origin of its drawing is: it was federated before that was kept, and has to be federated again.`);
  }
  const coordinates: number[] = point.Coordinates.map((value: any) => Number(value.value) * scale);
  if (coordinates.length !== 3) {
    throw new Error(`The origin of the drawing of the annotation ${String(annotation.Name?.value)} has ${coordinates.length} coordinates, and it has to have 3.`);
  }
  return [coordinates[0], coordinates[1], coordinates[2]];
}

/** The annotations that are layouts of drawings: they have a box and a reference to a drawing of the project, by its path from the root of the project. */
function drawingViews(ifc: IfcAPI, modelID: number, scale: number): IfcDrawingViewInfo[] {
  const annotations = ifc.GetLineIDsWithType(modelID, IFCANNOTATION);
  const documents = ifc.GetLineIDsWithType(modelID, IFCRELASSOCIATESDOCUMENT);
  const found: IfcDrawingViewInfo[] = [];
  for (let index = 0; index < annotations.size(); index += 1) {
    const id = annotations.get(index);
    const annotation = ifc.GetLine(modelID, id, true);
    const box = annotation.Representation?.Representations?.find((each: any) => each.RepresentationIdentifier?.value === 'Box')?.Items?.[0];
    if (!box) continue;
    let drawing: string | undefined;
    let layout: string | undefined;
    for (let each = 0; each < documents.size(); each += 1) {
      const relationship = ifc.GetLine(modelID, documents.get(each), true);
      if (relationship.RelatedObjects.some((object: any) => object.expressID === id)) {
        drawing = relationship.RelatingDocument.Location?.value;
        layout = relationship.RelatingDocument.Identification?.value;
      }
    }
    if (drawing === undefined) throw new Error(`The annotation ${annotation.Name?.value} has no reference to a drawing.`);
    if (layout === undefined) throw new Error(`The reference of the annotation ${annotation.Name?.value} to the drawing ${drawing} does not say which layout of it is the annotation.`);
    found.push({
      globalId: String(annotation.GlobalId.value),
      name: String(annotation.Name?.value ?? ''),
      drawing,
      layout,
      placement: inMetres(placementMatrix(annotation.ObjectPlacement), scale),
      origin: originOf(annotation, scale),
      windows: windowsOf(annotation, scale),
    });
  }
  return found;
}

async function convert(bytes: Uint8Array): Promise<{ meshes: IfcMeshData[]; elements: IfcElementInfo[]; drawingViews: IfcDrawingViewInfo[]; unit: IfcLengthUnit }> {
  const ifc = await ifcApi();
  const modelID = ifc.OpenModel(bytes);
  if (modelID < 0) throw new Error('The file is not a readable IFC model.');

  const meshes: IfcMeshData[] = [];
  const elements: IfcElementInfo[] = [];
  let views: IfcDrawingViewInfo[] = [];
  const unit = lengthUnit(ifc, modelID);
  const scale = unit.metres;

  try {
    ifc.StreamAllMeshes(modelID, (flatMesh: any) => {
      const placed = flatMesh.geometries;
      for (let i = 0; i < placed.size(); i += 1) {
        const { geometryExpressID, flatTransformation, color } = placed.get(i);
        const geometry = ifc.GetGeometry(modelID, geometryExpressID);
        const vertices = ifc.GetVertexArray(geometry.GetVertexData(), geometry.GetVertexDataSize()).slice();
        const indices = ifc.GetIndexArray(geometry.GetIndexData(), geometry.GetIndexDataSize()).slice();
        geometry.delete();
        if (indices.length === 0) continue;
        meshes.push({
          expressID: flatMesh.expressID,
          vertices,
          indices,
          matrix: Array.from(flatTransformation),
          color: [color.x, color.y, color.z, color.w],
        });
      }
    });

    for (const expressID of new Set(meshes.map((mesh) => mesh.expressID))) {
      const line = ifc.GetLine(modelID, expressID, false);
      const placement = line?.ObjectPlacement?.value;
      if (placement === undefined || placement === null) throw new Error(`The element ${line?.GlobalId?.value} is drawn but has no placement.`);
      const matrix = inMetres(placementMatrix(ifc.GetLine(modelID, placement, true)), scale);
      elements.push({
        expressID,
        globalId: String(line?.GlobalId?.value ?? ''),
        type: ifc.GetNameFromTypeCode(line?.type ?? 0),
        name: String(line?.Name?.value ?? ''),
        origin: [matrix[3], matrix[7], matrix[11]],
      });
    }
    views = drawingViews(ifc, modelID, scale);
  } finally {
    ifc.CloseModel(modelID);
  }

  return { meshes, elements, drawingViews: views, unit };
}

self.onmessage = async ({ data }: MessageEvent<IfcConvertRequest>) => {
  try {
    const { meshes, elements, drawingViews: views, unit } = await convert(new Uint8Array(data.bytes));
    const transfer: Transferable[] = meshes.flatMap((mesh) => [mesh.vertices.buffer, mesh.indices.buffer]);
    self.postMessage({ id: data.id, meshes, elements, drawingViews: views, unit } satisfies IfcConvertResponse, transfer);
  } catch (error) {
    self.postMessage({
      id: data.id,
      error: error instanceof Error ? error.message : String(error),
    } satisfies IfcConvertResponse);
  }
};
