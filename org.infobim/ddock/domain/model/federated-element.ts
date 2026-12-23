/** Where the federation keeps an element: the IFC file named by its GlobalId, in the federation directory of the reserved dataset of the project. */
export const federatedElementPath = (globalId: string): string => `.__infobim__/payload/federated/${globalId}.ifc`;

/** A place of the spatial hierarchy an element is in: the GlobalId and the name of the original. */
export type FederatedPlace = { guid: string; name: string | null };

/** What a layout of a drawing is: the drawing, by its path in the container, and the layout of it (`Model`, or the name of a sheet of a DXF; the number of the page of a PDF, 1 for an image). */
export type FederatedLayout = { drawing: string; name: string };

/**
 * An element of the federation, as `infobim project --federated` lists it: `labels` are the names the IFC dictionary gives its class,
 * by language, and `layout` is what the element is when it is a layout of a drawing (the other elements are none).
 */
export type FederatedElement = {
  guid: string;
  name: string | null;
  ifc_class: string;
  labels: Record<string, string>;
  file: string;
  site: FederatedPlace | null;
  building: FederatedPlace | null;
  storey: FederatedPlace | null;
  space: FederatedPlace | null;
  layout: FederatedLayout | null;
  /** The phase of the element: the Status of its common property set (`NEW`, `EXISTING`, `DEMOLISH`…), or none when it has none. */
  phase: string | null;
};

/**
 * A part of the federation that the person can ask to see in one 3D view: what a row of the tree of the federation stands for. `guid` is the place (a site, a
 * building, a storey or a space) it is the elements of, those under it, or, with `direct`, those it is the last place of (of a storey, the ones in none of its
 * spaces); with no `guid` and `direct` it is the elements that are in no place. With an `ifcClass`, only the elements of that class are of it. `name` is what the view is called,
 * which says where it is in the tree. With a `phase`, only the elements of that phase are of it.
 */
export type FederatedView = { guid: string | null; name: string; ifcClass: string | null; direct: boolean; phase: FederatedPhase | null };

/**
 * A phase a view is limited to: only the elements of that phase (`name`, as the index says it), or, when `name` is none, only the elements that have no phase. A view with no
 * place and a phase is every element of the phase.
 */
export type FederatedPhase = { name: string | null };

/**
 * A class a new element of the federation can be made of, as `infobim project --federate-new --list` lists it, whether or not the federation has
 * an element of it already: `labels` are the names the IFC dictionary gives it, by language.
 */
export type FederatedClass = { ifc_class: string; labels: Record<string, string> };

/** The prefix of the id of the group of the federated elements of an IFC class, in the repository of entities (`federated:<IfcClass>`). */
export const FEDERATED_GROUP_PREFIX = 'federated:';

/** The IFC class of the elements of a group of the federation, or none when the group is not of the federation. */
export const federatedClassOf = (groupId: string): string | null =>
  groupId.startsWith(FEDERATED_GROUP_PREFIX) ? groupId.slice(FEDERATED_GROUP_PREFIX.length) : null;
