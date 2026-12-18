export type IfcMeshData = {
  expressID: number;
  vertices: Float32Array;
  indices: Uint32Array;
  matrix: number[];
  color: [number, number, number, number];
};

export type IfcElementInfo = {
  expressID: number;
  globalId: string;
  type: string;
  name: string;
  /** Where the origin of the element's placement is in the world, in metres, with z going up: what the element turns about. */
  origin: [number, number, number];
};

/** A rectangle of the plane of a drawing view, in metres, from the origin of its placement; its sides are along the axes. */
export type IfcDrawingWindow = { minX: number; minY: number; maxX: number; maxY: number };

/**
 * A layout of a drawing in the federation, as an `IfcAnnotation` says it: the drawing it refers to, a DXF, a DWG, a PDF or an image, by its path from
 * the root of the project, where its placement is in the world (a 4x4 matrix in row-major order, in metres, with z going up), where
 * the drawing's own origin is in the coordinates of the annotation (`origin`, in metres: the annotation says it, and moving or turning
 * the annotation does not change it), and the windows of the model the layout frames: only what the drawing has inside them is part of
 * the layout.
 */
export type IfcDrawingViewInfo = {
  globalId: string;
  name: string;
  drawing: string;
  /** What the reference to the drawing says of the part of it that is the layout: the name of the layout of a DXF, the number of the page of a PDF, 1 for an image. */
  layout: string;
  placement: number[];
  origin: [number, number, number];
  windows: IfcDrawingWindow[];
};

/** The length unit of a model: how it is written, and how many metres it is. */
export type IfcLengthUnit = { symbol: string; metres: number };

export type IfcConvertRequest = { id: number; bytes: ArrayBuffer };

export type IfcConvertResponse =
  | { id: number; meshes: IfcMeshData[]; elements: IfcElementInfo[]; drawingViews: IfcDrawingViewInfo[]; unit: IfcLengthUnit }
  | { id: number; error: string };
