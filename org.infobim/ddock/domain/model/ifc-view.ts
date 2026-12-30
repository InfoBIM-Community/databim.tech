import type { IfcElementInfo } from '@/addon/org.infobim/ddock/domain/model/ifc-mesh';

export type IfcViewPoint = { x: number; y: number };

/** How the camera of the view sees: in perspective, or with parallel lines, as the views along an axis do. */
export type IfcProjection = 'perspective' | 'orthographic';

/** An axis of the IFC model: x and y lie on the ground, z goes up. */
export type IfcAxis = 'x' | 'y' | 'z';

export interface IfcViewPort {
  pick(point: IfcViewPoint): number | null;
  describe(expressID: number): IfcElementInfo | undefined;
  highlight(expressID: number | null): void;
  /** Takes an element out of the view, by its ExpressID: it is not drawn any more, and a click goes through where it was. If it was the highlighted one, the highlight goes off. Reading the file again brings it back. */
  hide(expressID: number): void;
  /** Puts the camera on the positive side of the axis, looking at the model along it, without perspective: the model keeps the size it had. Turning the model brings the perspective back. */
  orient(axis: IfcAxis): void;
  /** Takes the camera to a thing of the view, an element that is drawn or a drawing view, by its GlobalId: it flies there, looking the way it did, and stops where the thing fills the view. */
  centerOn(globalId: string): void;
  /** Whether the view has the thing, an element that is drawn or a drawing view, by its GlobalId. */
  shows(globalId: string): boolean;
  /** The GlobalId of every element the view has, the ones of the file it opened and the ones that were added to it. */
  globalIds(): string[];
  /** Draws the elements of an IFC file, `source` by its path in the container, in the view, besides the ones it has: the ones it has already, by GlobalId, are not drawn again, and neither are the layouts of drawings it has (an annotation of the federation brings its drawing). The result is how many elements and layouts were drawn. */
  include(bytes: Uint8Array, source: string): Promise<number>;
  /** The IFC file that holds the element of the view, by its GlobalId: `source` of the `include` that added it, or the file the view opened for the others. */
  modelOf(globalId: string): string;
  /** Takes the elements out of the view, by GlobalId, for good (the opposite of `include`; a layout of a drawing is one of them): they are not drawn, a click goes through where they were, and including them again draws them again. The ones the view does not have are left out of the count; the result is how many were taken out. */
  exclude(globalIds: string[]): number;
  /** Shows only these GlobalIds; `null` shows every element the view still has. Hidden elements stay in the view and come back with `showOnly(null)`. */
  showOnly(globalIds: string[] | null): void;
  /** Paints one element: `color` is `#RRGGBB` or none to keep the original color; `transparency` is 0 (opaque) to 1 (invisible). */
  paint(globalId: string, color: string | null, transparency: number): void;
  /** Puts every painted element back to the material it had when the file was read. */
  restoreAppearance(): void;
  /** The ExpressID of the element with this GlobalId, or none when the view does not have it. */
  expressIdOf(globalId: string): number | null;
}

/** A thing of a view that a pin is over: the GlobalId of an element or of a drawing view, and the name the pin tells. */
export type IfcPinnedThing = { globalId: string; name: string };

/** The pins of a view: each is over a thing of it, tells where the thing is, and tells the name of it when the pointer is over it. */
export interface IfcPinsPort {
  /** Puts a pin over each of the things that the view shows, and leaves the others out; the result is how many of the things the view shows. */
  reveal(things: IfcPinnedThing[]): number;
  /** Takes off the pin of each of the things, by GlobalId, that has one. */
  hide(globalIds: string[]): void;
}

/** The arrows of the cube: where the front of what is turned goes, as the person sees the view. */
export type IfcTurn = 'right' | 'left' | 'up' | 'down';

/** What a person changed, to save: the element or drawing view, by GlobalId, the rotation about its own origin (a 3x3 matrix in row-major order) and then the move of its origin (x, y, z, in metres), both in the axes of the model (z going up). */
export type IfcChange = { globalId: string; rotation: number[]; move: [number, number, number] };
