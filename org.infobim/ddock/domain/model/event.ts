import '@/ontobdc/shared/domain/model/event';
import type { ExplorerNode } from '@/ontobdc/shared/domain/model/explorer-node';
import type { IfcElementInfo } from '@/addon/org.infobim/ddock/domain/model/ifc-mesh';
import type { FederatedElement, FederatedView } from '@/addon/org.infobim/ddock/domain/model/federated-element';
import type { FederatedSpreadsheet } from '@/addon/org.infobim/ddock/domain/model/federated-spreadsheet';
import type { DrawingSheetSummary, SheetTemplate } from '@/addon/org.infobim/ddock/domain/model/drawing-sheet';
import type { IfcAxis, IfcPinnedThing, IfcProjection } from '@/addon/org.infobim/ddock/domain/model/ifc-view';
import type { SpecificationFile, SpecificationFormat } from '@/addon/org.infobim/ddock/domain/model/specification';

declare module '@/ontobdc/shared/domain/model/event' {
  interface AppEventMap {
    /** The models (IFC) of the container, as the inspection of the project found them, for the Data Environment to show: a tree of folders and files, paths from the root of the container. */
    'presentation.data_environment.models.found': { nodes: ExplorerNode[] };
    /** The drawings (DXF and DWG) of the container, as the inspection of the project found them, for the Data Environment to show. */
    'presentation.data_environment.drawings.found': { nodes: ExplorerNode[] };
    /** The IDS files of the container, as a tree of folders and files, for the Coordination to show; each one replaces the whole list. */
    'presentation.data_environment.ids.found': { nodes: ExplorerNode[] };
    /** The person asked to merge these models, by their paths in the container, in the order they picked them. */
    'presentation.coordination.merge.requested': { models: string[] };
    /** The person asked to verify these models, by their paths in the container, against these IDS files. */
    'presentation.coordination.verify.requested': { models: string[]; ids: string[] };
    /** The tab of a DXF drawing was closed; item is the path of the file in the container. */
    'presentation.main.dxf.closed': { item: string };
    /** The person asked to federate one layout of the drawing `item` into the storey of the federation with the GlobalId `storey`, with the name `title`: `layout` is `Model`, the model space, or the name of a sheet, and `regions` are what that layout frames of the model, in the units and coordinates of the drawing (the extent of the model space, or the window of each viewport of a sheet, which also says its `paperPerModel`: how many paper units a drawing unit takes in it, from which the scale of the sheet is known; the model space is not on paper and has none). An IFC file next to the IFC files of the project places them in the storey; it refers to the drawing and to only that layout of it, and copies nothing of it. */
    'presentation.drawing.federate.requested': { item: string; title: string; storey: string; layout: string; regions: { minX: number; minY: number; maxX: number; maxY: number; paperPerModel?: number }[] };
    /** The person asked, in a menu of the Data Environment, to create a place in the federation: a site, or the building of a site or the storey of a building, whose GlobalId is `parent` (none for a site). */
    'presentation.federation.place.new.requested': { ifcClass: string; parent: string | null };
    /** The person turned or moved elements or drawing views of the federated IFC file `item` and asked to save them: each is named by its GlobalId, with the rotation applied to it about its own origin (a 3x3 matrix in row-major order) and then the move of its origin (x, y, z, in metres), both in the axes of the model. */
    'presentation.ifc.changes.save.requested': { item: string; changes: { globalId: string; rotation: number[]; move: [number, number, number] }[] };
    /** The tab of a DWG drawing was closed; item is the path of the file in the container. */
    'presentation.main.dwg.closed': { item: string };
    'presentation.main.ifc.closed': { item: string };
    /** The user clicked in the 3D view of an IFC tab; x and y are normalized device coordinates (-1 to 1, y up). */
    'presentation.ifc.view.clicked': { item: string; x: number; y: number };
    /** The user double clicked in the 3D view of an IFC tab, at the same kind of point as a click. */
    'presentation.ifc.view.double_clicked': { item: string; x: number; y: number };
    /** The user clicked an axis of the corner of the 3D view of an IFC tab: they want to see the model along it. */
    'presentation.ifc.view.axis_clicked': { item: string; axis: IfcAxis };
    /** The camera of the 3D view of an IFC tab was put on the positive side of an axis, looking at the model along it. */
    'presentation.ifc.view.oriented': { item: string; axis: IfcAxis };
    /** The 3D view of an IFC tab passed from perspective to parallel lines, when the camera was put along an axis, or back when the person turned the model. */
    'presentation.ifc.view.projection.changed': { item: string; projection: IfcProjection };
    /** The person asked for the details of a thing of the 3D view of an IFC tab, an element or a drawing view, by its GlobalId: its attributes and properties, as an entity. */
    'presentation.ifc.element.details.requested': { item: string; globalId: string };
    /** An element of the 3D view of an IFC tab was selected; element is null when the click cleared the selection. */
    'presentation.ifc.element.selected': { item: string; element: IfcElementInfo | null };
    /** The elements of the federation, as the project lists them, for the Data Environment to show; each one replaces the whole list. */
    'presentation.data_environment.federated.found': { elements: FederatedElement[] };
    /** The Excel workbooks that are federated in the project, for the Data Environment to show in the Sheets group; each one replaces the whole list. */
    'presentation.data_environment.spreadsheets.found': { spreadsheets: FederatedSpreadsheet[] };
    /** The drawing sheets of the federation and the sheet templates of the project, for the Data Environment to show; each listing replaces the whole group. */
    'presentation.data_environment.drawing_sheets.found': { sheets: DrawingSheetSummary[]; templates: SheetTemplate[] };
    /** The person asked, in the menu of the drawing sheets of the Data Environment, to create a sheet from this template. */
    'presentation.drawing_sheet.new.requested': { template: string; templateName: string };
    /** The person asked to open a drawing sheet as an entity, by its GlobalId. */
    'presentation.drawing_sheet.open.requested': { guid: string };
    /** The person asked to write the filled DXF of a drawing sheet and open it. */
    'presentation.drawing_sheet.generate.requested': { guid: string };
    /** The person asked to open a sheet template as an entity, by its GlobalId. */
    'presentation.sheet_template.open.requested': { globalId: string };
    /** The person asked, in the menu of the Drawings of the Data Environment, to add a PDF of the container as a drawing. */
    'presentation.data_environment.drawing.add.requested': Record<string, never>;
    /** The person clicked an element of the federation in the Data Environment: `guid` and `name` are the element's, `file` the one of the federation that holds it. */
    'presentation.federation.element.clicked': { guid: string; name: string | null; ifcClass: string; file: string };
    /** The person double-clicked a row of the tree of the federation that groups elements (a place, the ones of a storey in no space, the ones in no place, or a class of them), or chose Open in its menu: they ask to see, in one IFC file, the federated elements of that part of the federation. */
    'presentation.federation.node.view.requested': FederatedView;
    /** The person asked, in the menu of a class of the Sheets group, to export its federated elements as an Excel workbook. */
    'presentation.federation.class.export.requested': { ifcClass: string };
    /** The person asked, in the toolbar of a 3D view, to download an IFC file with the elements the view shows. */
    'presentation.ifc.view.download.requested': { item: string };
    /** The person asked, in the menu of a group of elements of the federation in the Data Environment, to download the IFC file that joins the federated elements of that part of the federation. */
    'presentation.federation.node.download.requested': FederatedView;
    /** The person asked, in the menu of an element or of a group of them in the Data Environment, to add them to the 3D view that is open and active: `name` is what they asked it for, and what is added is the IFC file `file` of the element, or the elements of the part of the federation `view` stands for, joined in one. */
    'presentation.federation.elements.add.requested': { name: string; file: string | null; view: FederatedView | null };
    /** The person asked, in the menu of an element or of a group of them in the Data Environment, to remove them from the 3D view that is open and active, the opposite of adding them: `name` is what they asked it for, and `globalIds` are the elements. */
    'presentation.federation.elements.remove.requested': { name: string; globalIds: string[] };
    /** The person asked, in the menu of the element in the Data Environment, to take the camera to it, in an open 3D view that has it: `guid` and `name` are the element's. */
    'presentation.federation.element.center.requested': { guid: string; name: string };
    /** The person asked, in the menu of an element in the Data Environment, to delete from the federation the elements with these `guids` (one element, or all those under a place or a class): `name` is what the person asked it for, and `layout` says whether any of them is a layout of a drawing (a DXF, a PDF or an image), which is what the Drawings list. */
    'presentation.federation.element.delete.requested': { guids: string[]; name: string; layout: boolean };
    /** The person asked, in the menu of a federated Excel workbook in the Data Environment, to remove it from the federation: `file` is the workbook, by its path in the container, as the project lists it. */
    'presentation.federation.spreadsheet.unfederate.requested': { file: string };
    /** The person asked, in the menu of an element or of a group of them in the Data Environment, to put a pin over each of `things` in the open 3D views that have them: `label` is the name of what the person asked it for, the element or the group. */
    'presentation.federation.pins.reveal.requested': { label: string; things: IfcPinnedThing[] };
    /** The person asked, in the menu of an element or of a group of them in the Data Environment, to take off the pins of the elements with these GlobalIds, in every open 3D view. */
    'presentation.federation.pins.hide.requested': { globalIds: string[] };
    /** The person asked, in the Data Environment, for the table of the federated elements of an IFC class. */
    'presentation.federation.class.open.requested': { ifcClass: string };
    /** The ICS and IDS files of the project, for the Styles group of the Data Environment; each listing replaces the whole group. */
    'presentation.data_environment.styles.found': { files: SpecificationFile[] };
    /** The person asked to apply an ICS or IDS file to the canvas: `path` is the specification, `model` the IFC model or none for the federation. */
    'presentation.specification.apply.requested': { path: string; model: string | null };
    /** The person asked to restore the canvas after a specification was applied: `model` is the IFC model, or none for the federation view. */
    'presentation.specification.remove.requested': { model: string | null };
    /** The person asked to create a new ICS or IDS file and open it in the rule editor. */
    'presentation.specification.new.requested': { format: SpecificationFormat; path: string };
    /** The tab of an ICS file was closed; item is the path of the file in the container. */
    'presentation.main.icsx.closed': { item: string };
    /** The tab of an IDS file was closed; item is the path of the file in the container. */
    'presentation.main.ids.closed': { item: string };
  }
}

export {};
