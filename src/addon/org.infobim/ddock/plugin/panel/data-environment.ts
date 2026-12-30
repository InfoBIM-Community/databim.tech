import { renderFileTree, type FileTreeHooks } from '@/addon/org.infobim/ddock/adapter/file-tree';
import { classLabel, elementsUnder, federatedTree, renderFederatedTree, type FederatedNode, type FederatedTreeHooks } from '@/addon/org.infobim/ddock/adapter/federated-tree';
import { ADD_TO_VIEW_ICON, CENTER_ICON, DETAILS_ICON, HIDE_PIN_ICON, REMOVE_FROM_VIEW_ICON } from '@/addon/org.infobim/ddock/adapter/menu-icons';
import { DATA_ENVIRONMENT_PANEL } from '@/addon/org.infobim/ddock/adapter/data-environment-panel';
import { elementsByDiscipline, renderDisciplineTree } from '@/addon/org.infobim/ddock/adapter/discipline-tree';
import { phaseTree } from '@/addon/org.infobim/ddock/adapter/phase-tree';
import { readFederatedClasses } from '@/addon/org.infobim/ddock/adapter/federated-classes';
import { federatedElementPath, type FederatedElement, type FederatedView } from '@/addon/org.infobim/ddock/domain/model/federated-element';
import type { FederatedSpreadsheet } from '@/addon/org.infobim/ddock/domain/model/federated-spreadsheet';
import type { DrawingSheetSummary, SheetTemplate } from '@/addon/org.infobim/ddock/domain/model/drawing-sheet';
import type { SpecificationFile } from '@/addon/org.infobim/ddock/domain/model/specification';
import { readSheetTemplates } from '@/addon/org.infobim/ddock/adapter/drawing-sheets';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { entityGroupsOf } from '@/ontobdc/shared/adapter/container-format';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { fileActions } from '@/ontobdc/shared/adapter/file-actions';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { DELETE_ICON, DOWNLOAD_ICON, LOCATION_ICON, OPEN_ICON } from '@/ontobdc/shared/adapter/menu-icons';
import { createMoreMenu, type MenuAction } from '@/ontobdc/shared/adapter/more-menu';
import type { Mountable } from '@/ontobdc/shared/adapter/view';
import { CONTAINER_ENTITY_COMMAND } from '@/ontobdc/shared/domain/model/container-command';
import type { ExplorerNode } from '@/ontobdc/shared/domain/model/explorer-node';
import { applyTranslations, getLocale, onLocaleChange, translate, type MessageKey } from '@/ontobdc/shared/plugin/i18n';
import { refreshAction } from '@/ontobdc/shared/adapter/refresh-action';
import '@/addon/org.infobim/ddock/domain/model/event';

const SOURCE = 'org_infobim_data_environment';

/** The class of the entity the Information row opens. */
const IFC_PROJECT = 'IfcProject';

type GroupId = 'models' | 'styles' | 'drawings' | 'disciplines' | 'phasing' | 'federated' | 'drawingSheets' | 'sheets';

const GROUPS: Array<{ id: GroupId; label: MessageKey; empty: MessageKey }> = [
  { id: 'models', label: 'data_environment.group.models', empty: 'data_environment.models.empty' },
  { id: 'styles', label: 'data_environment.group.styles', empty: 'data_environment.styles.empty' },
  { id: 'drawings', label: 'data_environment.group.drawings', empty: 'data_environment.drawings.empty' },
  { id: 'disciplines', label: 'data_environment.group.disciplines', empty: 'data_environment.federated.empty' },
  { id: 'phasing', label: 'data_environment.group.phasing', empty: 'data_environment.federated.empty' },
  { id: 'federated', label: 'data_environment.group.federated', empty: 'data_environment.federated.empty' },
  { id: 'drawingSheets', label: 'data_environment.group.drawing_sheets', empty: 'data_environment.drawing_sheets.empty' },
  { id: 'sheets', label: 'data_environment.group.sheets', empty: 'data_environment.sheets.empty' },
];

/**
 * The Data Environment panel. It has four groups, one open at a time: the models and the drawings of the container,
 * which arrive in `presentation.data_environment.models.found` and `presentation.data_environment.drawings.found`
 * (each replaces the whole group), and the federated elements, which arrive in `presentation.data_environment.federated.found` as the classic tree
 * (sites, buildings, storeys, spaces, and under them the elements by class), after the Information row that opens the IfcProject of the project as an entity (a double click on it, or Details in its ⋯ menu) with its attributes and its property sets, which are kept in the project and not in an IFC model; a double click on an element publishes `presentation.federation.element.clicked`, and a double click on a row that groups elements (a place, a class of elements, the ones of a storey that are in no space, the ones that are in no place) publishes `presentation.federation.node.view.requested`, with what the row stands for. The ⋯ menu of a row of that tree has, for an element, center (the camera goes to it), open, add to canvas (it is drawn in the 3D view that is open and in front, besides what that view shows), remove from canvas (it is taken out of that view), details, reveal (a pin over it, in the open 3D views), hide (the pin off) and delete (it leaves the federation, once the person confirms, and the model it was federated from is not changed); for the rows that group elements, open (the same as the double click: the elements under the row, joined in one 3D tab), add to canvas (the same elements, joined, drawn in the 3D view in front), remove from canvas (the same elements, taken out of it), and reveal and hide, which act on every element under them. The disciplines list only what is federated, each one as the tree of its federated elements, the same as the Federated group draws (every row with its double click and its ⋯ menu), with no Information row, which is of the project and not of a discipline, and with the number of its elements in parentheses; nothing tells the discipline of an element yet, so all of them are under No discipline. The Phasing group has one row for each phase of the elements (the Status of their common property set, with No phase last), each as the tree of its elements with the rows limited to the phase; a double click on the row of a phase, or Open in its ⋯ menu, joins the elements of the phase in one 3D tab.
 * A double click on a file, or Enter on it, publishes `presentation.explorer.file.activated`; the file whose tab is
 * the active one is marked. The ⋯ of a file, shown on the selected row of the models and the drawings, has Open and the entries the addons put in the menu of the
 * files of this panel, each one publishing `presentation.explorer.file.action.requested` (Federate whole model, for an IFC model, which is not in the explorer). The panel starts disabled and is enabled when a container opens. It only shows and
 * reports; what those events mean is up to the listeners.
 * The ⋯ of the Drawings group has Add as drawing (`presentation.data_environment.drawing.add.requested`): the person chooses a PDF of the container, then its page and its scale, and the project states the drawing, which the group then lists.
 * The drawing sheets group lists the sheets of the federation (`infobim drawing --drawing-sheet --list`) and the sheet templates of the project. A double click on a sheet
 * opens it as an entity, with its number, title, discipline, revision, scale and title-block fields. The ⋯ of a sheet has Open and Generate, which writes the filled DXF
 * (`infobim drawing --drawing-sheet --guid <GlobalId> --generate`) and opens it. A double click on a template opens it as an entity; there is no Federate action for a template.
 * The ⋯ of the group has New, with the templates of the project as its choices: the one chosen creates a sheet from it.
 * The Sheets group lists the classes of the federated elements with how many each has, and a double click on one opens its table. The ⋯ of the group has Create table, with
 * every class the ontology can make an element of (`infobim project --federate-new --list`), federated or not: the one chosen opens its table, empty when the federation has
 * none of the class, and the + of the table makes the first element, already federated.
 */
export default function makeDataEnvironment(): Mountable {
  const root = document.createElement('div');
  root.className = 'panel-content tree-panel data-environment-panel';

  const setInactive = (inactive: boolean): void => {
    root.classList.toggle('inactive', inactive);
    root.setAttribute('aria-disabled', inactive ? 'true' : 'false');
    root.inert = inactive;
  };
  setInactive(true);
  const activate = (): void => setInactive(false);

  const moreMenu = createMoreMenu();

  let selectedRow: HTMLLIElement | null = null;
  /** The file of the active tab, by its path in the container; none when the active tab is not a file. */
  let activePath: string | null = null;
  /** The ICS and IDS files of the project, as the last listing gave them. */
  let styleFiles: SpecificationFile[] = [];

  const select = (row: HTMLLIElement): void => {
    selectedRow?.classList.remove('selected');
    selectedRow = row;
    row.classList.add('selected');
  };

  const open = (path: string): void => {
    eventBus.publish('presentation.explorer.file.activated', SOURCE, { item: path });
  };

  /**
   * The actions of the ⋯ menu of a file: it opens, as a double click on it does, and the entries the addons put in the menu of the files of this panel for it
   * (Federate whole model, for an IFC model): each one asks for its action on the file with `presentation.explorer.file.action.requested`, as the explorer does.
   */
  /**
   * Remove from federation, for a drawing that has layouts in the federation (a page of a PDF, an image, a layout of a DXF): it deletes the layout, as Delete does in the
   * tree of the federation, once the person confirms. A drawing federated in more than one place (a page, a storey) lists them, and the one chosen is the one deleted.
   */
  const removeFromFederationOf = (path: string): MenuAction[] => {
    const layouts = federated.filter((element) => element.layout?.drawing === path);
    if (layouts.length === 0) return [];
    const remove = (element: FederatedElement): void => {
      eventBus.publish('presentation.federation.element.delete.requested', SOURCE, { guids: [element.guid], name: element.name ?? path, layout: true });
    };
    const label = translate('drawings.menu.remove');
    if (layouts.length === 1) return [{ id: 'remove_federation', label, icon: DELETE_ICON, run: () => remove(layouts[0]) }];
    const children: MenuAction[] = layouts.map((element) => ({
      id: element.guid,
      label: `${element.name ?? element.layout?.name ?? element.guid} · ${element.storey?.name ?? ''}`.replace(/ · $/, ''),
      run: () => remove(element),
    }));
    return [{ id: 'remove_federation', label, icon: DELETE_ICON, run: () => undefined, children }];
  };

  /** Remove from federation, for a federated Excel workbook: the project stops listing it and its dictionary entries, once the person confirms; the workbook file is not changed. */
  const unfederateSpreadsheetOf = (path: string): MenuAction[] =>
    spreadsheets.some((spreadsheet) => spreadsheet.file === path)
      ? [{ id: 'unfederate_spreadsheet', label: translate('drawings.menu.remove'), icon: DELETE_ICON, run: () => eventBus.publish('presentation.federation.spreadsheet.unfederate.requested', SOURCE, { file: path }) }]
      : [];

  /** Apply / remove a specification on one IFC model, from the ⋯ of that model. */
  const modelStyleActions = (path: string): MenuAction[] => {
    if (!path.toLowerCase().endsWith('.ifc')) return [];
    const applyChildren: MenuAction[] = styleFiles.map((file) => ({
      id: `apply_${file.path}`,
      label: file.title || file.name,
      run: () => eventBus.publish('presentation.specification.apply.requested', SOURCE, { path: file.path, model: path }),
    }));
    return [
      {
        id: 'apply_style',
        label: translate('styles.menu.apply'),
        ...(applyChildren.length === 0 ? { disabled: true, disabledReason: translate('data_environment.styles.empty') } : { children: applyChildren }),
        run: () => undefined,
      },
      { id: 'remove_style', label: translate('styles.menu.remove'), run: () => eventBus.publish('presentation.specification.remove.requested', SOURCE, { model: path }) },
    ];
  };

  const fileMenuOf = (path: string): MenuAction[] => [
    { id: 'open', label: translate('explorer.menu.open'), icon: OPEN_ICON, run: () => open(path) },
    { id: 'download', label: translate('explorer.menu.download'), icon: DOWNLOAD_ICON, run: () => eventBus.publish('presentation.explorer.file.download.requested', SOURCE, { item: path }) },
    ...modelStyleActions(path),
    ...removeFromFederationOf(path),
    ...unfederateSpreadsheetOf(path),
    ...fileActions(path, DATA_ENVIRONMENT_PANEL).map((action) => {
      const unavailable = action.unavailable?.(path);
      return {
      id: action.id,
      label: translate(action.label),
      icon: action.icon,
      ...(unavailable ? { disabled: true, disabledReason: translate(unavailable) } : {}),
      run: () => eventBus.publish('presentation.explorer.file.action.requested', SOURCE, { item: path, action: action.id }),
      };
    }),
  ];

  const hooks: FileTreeHooks = {
    onClick: (item) => {
      select(item);
      moreMenu.close();
    },
    onOpen: (item, path) => {
      select(item);
      open(path);
    },
    onMore: (anchor, path) => {
      if (moreMenu.isOpen()) {
        moreMenu.close();
        return;
      }
      moreMenu.show(anchor, fileMenuOf(path));
    },
  };

  /** Marks the file of the active tab, and opens the directories above it so that it is seen. */
  const markActive = (): void => {
    root.querySelectorAll('.tree-node.tab-active').forEach((node) => node.classList.remove('tab-active'));
    if (activePath === null) return;
    root.querySelectorAll<HTMLLIElement>('.tree-node.file').forEach((node) => {
      if (node.dataset.path !== activePath) return;
      node.classList.add('tab-active');
      for (let parent = node.parentElement?.closest<HTMLLIElement>('.tree-node.dir'); parent; parent = parent.parentElement?.closest<HTMLLIElement>('.tree-node.dir')) {
        parent.setAttribute('aria-expanded', 'true');
        parent.querySelector<HTMLUListElement>(':scope > ul')?.removeAttribute('hidden');
      }
    });
  };

  const bodies = new Map<GroupId, HTMLDivElement>();
  const sections = new Map<GroupId, HTMLDetailsElement>();

  const renderGroup = (group: GroupId, nodes: ExplorerNode[]): void => {
    const body = bodies.get(group);
    if (!body) return;
    moreMenu.close();
    if (selectedRow && body.contains(selectedRow)) selectedRow = null;
    const definition = GROUPS.find((candidate) => candidate.id === group);
    if (nodes.length === 0 && definition) {
      const empty = document.createElement('p');
      empty.className = 'tree-empty';
      empty.dataset.i18n = definition.empty;
      empty.textContent = translate(definition.empty);
      body.replaceChildren(empty);
    } else {
      body.replaceChildren(renderFileTree(nodes, hooks));
    }
    markActive();
  };

  /** The elements of the federation as the last listing gave them, to draw them again when the language changes. */
  let federated: FederatedElement[] = [];

  /** What the double click on an element does: opens the IFC file that holds it, in a 3D tab. */
  const openElement = (element: FederatedElement): void => {
    eventBus.publish('presentation.federation.element.clicked', SOURCE, { guid: element.guid, name: element.name, ifcClass: element.ifc_class, file: element.file });
  };

  /** What the double click on a row that groups elements does, and Open in its menu: asks for the elements of the row joined in one IFC file, shown in a 3D tab. */
  const openView = (view: FederatedView): void => {
    eventBus.publish('presentation.federation.node.view.requested', SOURCE, view);
  };

  /** Delete, for a row that stands for these elements (one, a place, a class): it asks to delete them all from the federation, once the person confirms. */
  const deleteAll = (name: string, elements: FederatedElement[]): MenuAction => ({
    id: 'delete',
    label: translate('federated.menu.delete'),
    icon: DELETE_ICON,
    run: () => eventBus.publish('presentation.federation.element.delete.requested', SOURCE, { guids: elements.map((element) => element.guid), name, layout: elements.some((element) => element.layout !== null) }),
  });

  /** Create, for the class of a place: a site, or the building of a site or the storey of a building, whose GlobalId is `parent`. */
  const newPlace = (ifcClass: string, label: MessageKey, parent: string | null): MenuAction => ({
    id: `new_${ifcClass}`,
    label: translate(label),
    run: () => eventBus.publish('presentation.federation.place.new.requested', SOURCE, { ifcClass, parent }),
  });

  /**
   * What the row of a site, a building or a storey has besides what every group has: Create, of what is in it (a building in a site, a storey in a building), and Details,
   * which opens the place as an entity, from its file of the federation, for the person to change it. Any other row has neither.
   */
  const placeActions = (node: FederatedNode): MenuAction[] => {
    const [level, guid] = node.key.split(':');
    if (level !== 'site' && level !== 'building' && level !== 'storey') return [];
    const create =
      level === 'site' ? [newPlace('IfcBuilding', 'federated.new.building', guid)]
      : level === 'building' ? [newPlace('IfcBuildingStorey', 'federated.new.storey', guid)]
      : [];
    return [
      ...create,
      { id: 'details', label: translate('federated.menu.details'), icon: DETAILS_ICON, run: () => eventBus.publish('presentation.ifc.element.details.requested', SOURCE, { item: federatedElementPath(guid), globalId: guid }) },
    ];
  };

  /**
   * The actions of the ⋯ menu of a row of the federation: for an element, the camera of the open 3D view that has it goes to it, it opens in its own tab, it opens
   * as an entity with its attributes and properties (what a double click on it in a 3D view does), a pin goes over it in the open 3D views, the pin goes off, and it is
   * deleted from the federation; for a row that groups elements (a place, a class, the ones of a storey in no space, the ones in no place), a place has its own actions (see `placeActions`), and it opens, with the
   * elements under it joined in one 3D tab (what a double click on it does), the pins go over every element under it, or off them, and they are all deleted.
   */
  const actionsOf = (node: FederatedNode): MenuAction[] => {
    const things = elementsUnder(node).map((element) => ({ globalId: element.guid, name: element.name?.trim() || translate('federated.unnamed') }));
    const pins: MenuAction[] = [
      { id: 'reveal', label: translate('federated.menu.reveal'), icon: LOCATION_ICON, run: () => eventBus.publish('presentation.federation.pins.reveal.requested', SOURCE, { label: node.label, things }) },
      { id: 'hide', label: translate('federated.menu.hide'), icon: HIDE_PIN_ICON, run: () => eventBus.publish('presentation.federation.pins.hide.requested', SOURCE, { globalIds: things.map((thing) => thing.globalId) }) },
    ];
    const { element, view } = node;
    const add = (file: string | null): MenuAction => ({
      id: 'add',
      label: translate('federated.menu.add'),
      icon: ADD_TO_VIEW_ICON,
      run: () => eventBus.publish('presentation.federation.elements.add.requested', SOURCE, { name: node.label, file, view: file === null ? view ?? null : null }),
    });
    const remove: MenuAction = {
      id: 'remove',
      label: translate('federated.menu.remove'),
      icon: REMOVE_FROM_VIEW_ICON,
      run: () => eventBus.publish('presentation.federation.elements.remove.requested', SOURCE, { name: node.label, globalIds: things.map((thing) => thing.globalId) }),
    };
    if (!element) {
      if (!view) throw new Error(`The row ${node.key} of the federation is neither an element nor a group of them.`);
      return [
        ...placeActions(node),
        { id: 'open', label: translate('federated.menu.open'), icon: OPEN_ICON, run: () => openView(view) },
        add(null),
        remove,
        { id: 'download', label: translate('explorer.menu.download'), icon: DOWNLOAD_ICON, run: () => eventBus.publish('presentation.federation.node.download.requested', SOURCE, view) },
        ...pins,
        deleteAll(node.label, elementsUnder(node)),
      ];
    }
    return [
      { id: 'center', label: translate('federated.menu.center'), icon: CENTER_ICON, run: () => eventBus.publish('presentation.federation.element.center.requested', SOURCE, { guid: element.guid, name: node.label }) },
      { id: 'open', label: translate('federated.menu.open'), icon: OPEN_ICON, run: () => openElement(element) },
      add(element.file),
      remove,
      { id: 'download', label: translate('explorer.menu.download'), icon: DOWNLOAD_ICON, run: () => eventBus.publish('presentation.explorer.file.download.requested', SOURCE, { item: element.file, name: node.label }) },
      { id: 'details', label: translate('federated.menu.details'), icon: DETAILS_ICON, run: () => eventBus.publish('presentation.ifc.element.details.requested', SOURCE, { item: element.file, globalId: element.guid }) },
      ...pins,
      { id: 'delete', label: translate('federated.menu.delete'), icon: DELETE_ICON, run: () => eventBus.publish('presentation.federation.element.delete.requested', SOURCE, { guids: [element.guid], name: node.label, layout: element.layout !== null }) },
    ];
  };

  /**
   * What the Information row opens: the IfcProject of the project, as an entity with its attributes and property sets, read by InfoBIM from the reserved dataset that
   * keeps it. The dataset and the GlobalId are asked of the container (`ontobdc container --entity "IfcProject" --list`), not taken from what the database panel
   * last showed, which may not have been read yet; with none, or with more than one, there is nothing to open and the person is told.
   */
  const openInformation = async (): Promise<void> => {
    try {
      const result = await requestCommand(`${CONTAINER_ENTITY_COMMAND} ${quoted(IFC_PROJECT)} --list`, SOURCE);
      const groups = entityGroupsOf(result.stdout);
      if (!groups) throw new Error('The entity command did not answer with datasets.');
      const projects = groups.flatMap((group) =>
        group.items.filter((entity) => entity.type === IFC_PROJECT).map((entity) => ({ item: group.id, globalId: entity.id })));
      if (projects.length !== 1) throw new Error(`The container lists ${projects.length} ${IFC_PROJECT}, and the project has one.`);
      eventBus.publish('presentation.ifc.element.details.requested', SOURCE, projects[0]);
    } catch (error) {
      notify(translate('federated.information.failed', { message: failureMessage(error) }), 'error');
    }
  };

  /** The first row of the federation, Information: a double click on it, or Enter, opens the information of the project, and so does Details in its ⋯ menu. */
  const informationRow = (): HTMLLIElement => {
    const item = document.createElement('li');
    item.className = 'tree-node file';
    item.setAttribute('role', 'treeitem');
    const row = document.createElement('div');
    row.className = 'tree-row';
    row.style.setProperty('--depth', '0');
    const label = translate('federated.information');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tree-item';
    button.textContent = label;
    button.addEventListener('click', () => {
      select(item);
      moreMenu.close();
    });
    button.addEventListener('dblclick', openInformation);
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') openInformation();
    });
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'tree-more';
    more.setAttribute('aria-label', translate('explorer.moreActions', { item: label }));
    more.textContent = '⋯';
    more.addEventListener('click', (event) => {
      event.stopPropagation();
      if (moreMenu.isOpen()) {
        moreMenu.close();
        return;
      }
      moreMenu.show(more, [{ id: 'details', label: translate('federated.menu.details'), icon: DETAILS_ICON, run: openInformation }]);
    });
    row.append(button, more);
    item.append(row);
    return item;
  };

  /**
   * The paths (the `data-path`) of the rows that are open in the body of a group. A tree of the federation is drawn again whenever the federation changes (an element
   * deleted, for one), and the groups the person had open stay open.
   */
  const openRows = (body: HTMLElement): Set<string> =>
    new Set(
      [...body.querySelectorAll<HTMLElement>('li.tree-node[aria-expanded="true"]')].map((row) => {
        if (row.dataset.path === undefined) throw new Error('A row of the tree of the federation has no path.');
        return row.dataset.path;
      }),
    );

  /** What a tree of the federation does with what the person does on it, in the Federated group and in the Disciplines alike. */
  const federatedHooks = (expanded: ReadonlySet<string>): FederatedTreeHooks => ({
    expanded,
    onClick: (row) => {
      select(row);
      moreMenu.close();
    },
    onElement: openElement,
    onView: openView,
    onMore: (anchor, node) => {
      if (moreMenu.isOpen()) {
        moreMenu.close();
        return;
      }
      moreMenu.show(anchor, actionsOf(node));
    },
  });

  const renderFederated = (): void => {
    const body = bodies.get('federated');
    if (!body) return;
    moreMenu.close();
    if (selectedRow && body.contains(selectedRow)) selectedRow = null;
    const information = informationRow();
    if (federated.length === 0) {
      const only = document.createElement('ul');
      only.className = 'tree';
      only.setAttribute('role', 'tree');
      only.append(information);
      const empty = document.createElement('p');
      empty.className = 'tree-empty';
      empty.dataset.i18n = 'data_environment.federated.empty';
      empty.textContent = translate('data_environment.federated.empty');
      body.replaceChildren(only, empty);
      return;
    }
    const tree = renderFederatedTree(federatedTree(federated), federatedHooks(openRows(body)));
    tree.prepend(information);
    body.replaceChildren(tree);
  };

  /** Lists the disciplines, each one with the tree of its federated elements, when the group is open; with nothing federated it says so, as the Federated group does. */
  const renderDisciplines = (): void => {
    const body = bodies.get('disciplines');
    if (!body || !sections.get('disciplines')?.open) return;
    if (federated.length === 0) {
      renderGroup('disciplines', []);
      return;
    }
    moreMenu.close();
    if (selectedRow && body.contains(selectedRow)) selectedRow = null;
    body.replaceChildren(renderDisciplineTree(elementsByDiscipline(federated), federatedHooks(openRows(body))));
  };

  /**
   * Lists the phases (the Status of the common property set of the elements), each one with the tree of its federated elements, when the group is open; with nothing federated
   * it says so, as the Federated group does. A double click on the row of a phase, and Open in its ⋯ menu, joins the elements of the phase in one 3D tab, as the rows of the
   * Federated group do for a place or a class; the rows under it do the same for what they stand for, limited to the phase.
   */
  const renderPhasing = (): void => {
    const body = bodies.get('phasing');
    if (!body || !sections.get('phasing')?.open) return;
    if (federated.every((element) => element.layout !== null)) {
      renderGroup('phasing', []);
      return;
    }
    moreMenu.close();
    if (selectedRow && body.contains(selectedRow)) selectedRow = null;
    body.replaceChildren(renderFederatedTree(phaseTree(federated), federatedHooks(openRows(body))));
  };

  /** The classes of the federated elements, the layouts of drawings left out, with how many elements each has, in the order of their names. */
  const sheetClasses = (): Array<{ ifcClass: string; label: string; count: number }> => {
    const found = new Map<string, { label: string; count: number }>();
    for (const element of federated) {
      if (element.layout !== null) continue;
      const known = found.get(element.ifc_class);
      if (known) known.count += 1;
      else found.set(element.ifc_class, { label: classLabel(element, getLocale()), count: 1 });
    }
    return [...found].map(([ifcClass, value]) => ({ ifcClass, ...value })).sort((a, b) => a.label.localeCompare(b.label));
  };

  /** Asks for the table of the federated elements of a class. */
  const openSheet = (ifcClass: string): void => {
    eventBus.publish('presentation.federation.class.open.requested', SOURCE, { ifcClass });
  };

  /** The Excel workbooks that are federated, as the project lists them: each one a row of the Sheets group, after the classes, that opens it. */
  let spreadsheets: FederatedSpreadsheet[] = [];

  /** True while the classes of the ontology are being asked for, so that another click on the ⋯ of the group does not ask again. */
  let listingClasses = false;

  /** Opens the ⋯ menu of the Sheets group under its button: Create table, with the classes of the ontology as its choices, in the order of their names in this language. */
  const showCreateMenu = async (anchor: HTMLElement): Promise<void> => {
    listingClasses = true;
    try {
      const locale = getLocale();
      const children: MenuAction[] = (await readFederatedClasses(SOURCE))
        .map((entry) => ({ ifcClass: entry.ifc_class, label: classLabel(entry, locale) }))
        .sort((a, b) => a.label.localeCompare(b.label))
        .map(({ ifcClass, label }) => ({ id: ifcClass, label, run: () => openSheet(ifcClass) }));
      moreMenu.show(anchor, [{ id: 'create', label: translate('sheets.menu.create'), run: () => undefined, children }, refreshAction(SOURCE)]);
    } catch (error) {
      notify(translate('sheets.menu.failed', { message: failureMessage(error) }), 'error');
    } finally {
      listingClasses = false;
    }
  };

  /** The ⋯ of a row of the Sheets group, shown on the selected row as in the other panels: it opens the menu under itself, or closes it when it is open. */
  const moreButton = (what: string, show: (anchor: HTMLElement) => void): HTMLButtonElement => {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'tree-more';
    more.setAttribute('aria-label', translate('explorer.moreActions', { item: what }));
    more.textContent = '⋯';
    more.addEventListener('click', (event) => {
      event.stopPropagation();
      if (moreMenu.isOpen()) {
        moreMenu.close();
        return;
      }
      show(more);
    });
    return more;
  };

  /** Lists the classes of the federation, each one a row that opens its table. */
  const renderSheets = (): void => {
    const body = bodies.get('sheets');
    if (!body) return;
    if (selectedRow && body.contains(selectedRow)) selectedRow = null;
    const classes = sheetClasses();
    if (classes.length === 0 && spreadsheets.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'tree-empty';
      empty.dataset.i18n = 'data_environment.sheets.empty';
      empty.textContent = translate('data_environment.sheets.empty');
      body.replaceChildren(empty);
      return;
    }
    const list = document.createElement('ul');
    list.className = 'tree';
    list.setAttribute('role', 'tree');
    for (const { ifcClass, label, count } of classes) {
      const item = document.createElement('li');
      item.className = 'tree-node file';
      item.setAttribute('role', 'treeitem');
      const row = document.createElement('div');
      row.className = 'tree-row';
      row.style.setProperty('--depth', '0');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tree-item file';
      button.textContent = `${label} (${count})`;
      button.title = ifcClass;
      button.addEventListener('click', () => select(item));
      button.addEventListener('dblclick', () => openSheet(ifcClass));
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') openSheet(ifcClass);
      });
      row.append(button, moreButton(label, (anchor) => moreMenu.show(anchor, [
        { id: 'open', label: translate('explorer.menu.open'), icon: OPEN_ICON, run: () => openSheet(ifcClass) },
        { id: 'export', label: translate('federated.menu.export'), icon: DOWNLOAD_ICON, run: () => eventBus.publish('presentation.federation.class.export.requested', SOURCE, { ifcClass }) },
        deleteAll(label, federated.filter((element) => element.ifc_class === ifcClass && element.layout === null)),
      ])));
      item.append(row);
      list.append(item);
    }
    for (const { file } of spreadsheets) {
      const item = document.createElement('li');
      item.className = 'tree-node file';
      item.setAttribute('role', 'treeitem');
      item.dataset.spreadsheet = file;
      const row = document.createElement('div');
      row.className = 'tree-row';
      row.style.setProperty('--depth', '0');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tree-item file';
      button.textContent = file.slice(file.lastIndexOf('/') + 1);
      button.title = file;
      button.addEventListener('click', () => select(item));
      button.addEventListener('dblclick', () => open(file));
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') open(file);
      });
      row.append(button, moreButton(file, (anchor) => moreMenu.show(anchor, fileMenuOf(file))));
      item.append(row);
      list.append(item);
    }
    body.replaceChildren(list);
  };

  const renderStyles = (): void => {
    const body = bodies.get('styles');
    if (!body) return;
    if (selectedRow && body.contains(selectedRow)) selectedRow = null;
    if (styleFiles.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'tree-empty';
      empty.dataset.i18n = 'data_environment.styles.empty';
      empty.textContent = translate('data_environment.styles.empty');
      body.replaceChildren(empty);
      return;
    }
    const list = document.createElement('ul');
    list.className = 'tree';
    list.setAttribute('role', 'tree');
    for (const file of styleFiles) {
      const item = document.createElement('li');
      item.className = 'tree-node file';
      item.setAttribute('role', 'treeitem');
      item.dataset.path = file.path;
      item.dataset.format = file.format;
      const row = document.createElement('div');
      row.className = 'tree-row';
      row.style.setProperty('--depth', '0');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tree-item file';
      button.textContent = file.title || file.name;
      button.title = file.path;
      button.addEventListener('click', () => select(item));
      button.addEventListener('dblclick', () => open(file.path));
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') open(file.path);
      });
      row.append(button, moreButton(file.title || file.name, (anchor) => moreMenu.show(anchor, [
        { id: 'open', label: translate('explorer.menu.open'), icon: OPEN_ICON, run: () => open(file.path) },
        { id: 'apply', label: translate('styles.menu.apply'), run: () => eventBus.publish('presentation.specification.apply.requested', SOURCE, { path: file.path, model: null }) },
        { id: 'remove', label: translate('styles.menu.remove'), run: () => eventBus.publish('presentation.specification.remove.requested', SOURCE, { model: null }) },
      ])));
      item.append(row);
      list.append(item);
    }
    body.replaceChildren(list);
  };

  /** The drawing sheets of the federation, as the last listing gave them. */
  let drawingSheets: DrawingSheetSummary[] = [];
  /** The sheet templates of the project, as the last listing gave them. */
  let sheetTemplates: SheetTemplate[] = [];
  /** True while the templates of New are being asked for. */
  let listingTemplates = false;

  const sheetLabel = (sheet: DrawingSheetSummary): string => `${sheet.number} ${sheet.name}`.trim();

  /** Opens the ⋯ menu of the drawing sheets group: New, with the templates of the project as its choices. */
  const showNewSheetMenu = async (anchor: HTMLElement): Promise<void> => {
    listingTemplates = true;
    try {
      const templates = await readSheetTemplates(SOURCE);
      sheetTemplates = templates;
      if (templates.length === 0) {
        moreMenu.show(anchor, [
          { id: 'new', label: translate('drawing_sheet.menu.new'), disabled: true, disabledReason: translate('drawing_sheet.menu.noTemplate'), run: () => undefined },
          refreshAction(SOURCE),
        ]);
        return;
      }
      const children: MenuAction[] = templates.map((template) => ({
        id: template.global_id,
        label: template.name,
        run: () => eventBus.publish('presentation.drawing_sheet.new.requested', SOURCE, { template: template.global_id, templateName: template.name }),
      }));
      moreMenu.show(anchor, [{ id: 'new', label: translate('drawing_sheet.menu.new'), run: () => undefined, children }, refreshAction(SOURCE)]);
    } catch (error) {
      notify(translate('drawing_sheet.menu.failed', { message: failureMessage(error) }), 'error');
    } finally {
      listingTemplates = false;
    }
  };

  /** Lists the drawing sheets, then the templates, each one a row that opens it as an entity. */
  const renderDrawingSheets = (): void => {
    const body = bodies.get('drawingSheets');
    if (!body) return;
    if (selectedRow && body.contains(selectedRow)) selectedRow = null;
    if (drawingSheets.length === 0 && sheetTemplates.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'tree-empty';
      empty.dataset.i18n = 'data_environment.drawing_sheets.empty';
      empty.textContent = translate('data_environment.drawing_sheets.empty');
      body.replaceChildren(empty);
      return;
    }
    const list = document.createElement('ul');
    list.className = 'tree';
    list.setAttribute('role', 'tree');
    for (const sheet of drawingSheets) {
      const item = document.createElement('li');
      item.className = 'tree-node file';
      item.setAttribute('role', 'treeitem');
      item.dataset.sheet = sheet.guid;
      const row = document.createElement('div');
      row.className = 'tree-row';
      row.style.setProperty('--depth', '0');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tree-item file';
      const label = sheetLabel(sheet);
      button.textContent = label;
      button.title = sheet.guid;
      const open = (): void => {
        eventBus.publish('presentation.drawing_sheet.open.requested', SOURCE, { guid: sheet.guid });
      };
      button.addEventListener('click', () => select(item));
      button.addEventListener('dblclick', open);
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') open();
      });
      const generate: MenuAction = {
        id: 'generate',
        label: translate('drawing_sheet.menu.generate'),
        run: () => eventBus.publish('presentation.drawing_sheet.generate.requested', SOURCE, { guid: sheet.guid }),
      };
      row.append(button, moreButton(label, (anchor) => moreMenu.show(anchor, [
        { id: 'open', label: translate('explorer.menu.open'), icon: OPEN_ICON, run: open },
        generate,
      ])));
      item.append(row);
      list.append(item);
    }
    for (const template of sheetTemplates) {
      const item = document.createElement('li');
      item.className = 'tree-node file';
      item.setAttribute('role', 'treeitem');
      item.dataset.template = template.global_id;
      const row = document.createElement('div');
      row.className = 'tree-row';
      row.style.setProperty('--depth', '0');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tree-item file';
      button.textContent = template.name;
      button.title = template.global_id;
      const open = (): void => {
        eventBus.publish('presentation.sheet_template.open.requested', SOURCE, { globalId: template.global_id });
      };
      button.addEventListener('click', () => select(item));
      button.addEventListener('dblclick', open);
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') open();
      });
      row.append(button, moreButton(template.name, (anchor) => moreMenu.show(anchor, [
        { id: 'open', label: translate('explorer.menu.open'), icon: OPEN_ICON, run: open },
      ])));
      item.append(row);
      list.append(item);
    }
    body.replaceChildren(list);
  };

  GROUPS.forEach((group, index) => {
    const section = document.createElement('details');
    section.dataset.group = group.id;
    section.open = index === 0;
    const summary = document.createElement('summary');
    const label = document.createElement('span');
    label.className = 'tree-group-label';
    label.dataset.i18n = group.label;
    summary.append(label);
    // The ⋯ of a group, as in the other panels: its class draws the dots, and shows them in the summary (`tree-more` is the one of a row, shown on the selected one).
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'tree-group-more';
    more.setAttribute('aria-label', translate('database.group.actions', { group: translate(group.label) }));
    more.addEventListener('click', (event) => {
      // The button is inside the summary, which would open the group.
      event.preventDefault();
      event.stopPropagation();
      if (moreMenu.isOpen()) {
        moreMenu.close();
        return;
      }
      if (group.id === 'sheets') {
        if (!listingClasses) void showCreateMenu(more);
        return;
      }
      if (group.id === 'drawingSheets') {
        if (!listingTemplates) void showNewSheetMenu(more);
        return;
      }
      if (group.id === 'styles') {
        moreMenu.show(more, [
          { id: 'new_ics', label: translate('styles.menu.new_ics'), run: () => eventBus.publish('presentation.specification.new.requested', SOURCE, { format: 'ics', path: 'untitled.icsx' }) },
          { id: 'new_ids', label: translate('styles.menu.new_ids'), run: () => eventBus.publish('presentation.specification.new.requested', SOURCE, { format: 'ids', path: 'untitled.ids' }) },
          refreshAction(SOURCE),
        ]);
        return;
      }
      const add = group.id === 'drawings'
        ? [{ id: 'add_drawing', label: translate('drawings.menu.add'), run: () => eventBus.publish('presentation.data_environment.drawing.add.requested', SOURCE, {}) }]
        : [];
      const places: MenuAction[] = group.id === 'federated' ? [newPlace('IfcSite', 'federated.new.site', null)] : [];
      moreMenu.show(more, [...add, ...places, refreshAction(SOURCE)]);
    });
    summary.append(more);
    section.append(summary);

    // One group open at a time.
    summary.addEventListener('click', (event) => {
      event.preventDefault();
      if (section.open) return;
      for (const other of sections.values()) other.open = false;
      section.open = true;
      if (group.id === 'disciplines') renderDisciplines();
      if (group.id === 'phasing') renderPhasing();
    });

    const body = document.createElement('div');
    body.className = 'tree-group-body';
    section.append(body);
    root.append(section);
    bodies.set(group.id, body);
    sections.set(group.id, section);
    if (group.id === 'federated') renderFederated();
    else if (group.id === 'drawingSheets') renderDrawingSheets();
    else if (group.id === 'styles') renderStyles();
    else renderGroup(group.id, []);
  });


  applyTranslations(root);

  const nodesOf = (payload: { nodes?: ExplorerNode[] } | undefined): ExplorerNode[] =>
    Array.isArray(payload?.nodes) ? payload.nodes : [];

  const unsubscribers = [
    eventBus.subscribe('presentation.container.local.opened', activate),
    eventBus.subscribe('presentation.container.remote.opened', activate),
    eventBus.subscribe('presentation.container.state.reported', ({ payload }) => {
      if (payload?.container) activate();
    }),
    eventBus.subscribe('presentation.data_environment.models.found', ({ payload }) => renderGroup('models', nodesOf(payload))),
    eventBus.subscribe('presentation.data_environment.drawings.found', ({ payload }) => renderGroup('drawings', nodesOf(payload))),
    eventBus.subscribe('presentation.data_environment.federated.found', ({ payload }) => {
      federated = Array.isArray(payload?.elements) ? payload.elements : [];
      renderFederated();
      renderSheets();
      renderDisciplines();
      renderPhasing();
    }),
    eventBus.subscribe('presentation.data_environment.spreadsheets.found', ({ payload }) => {
      spreadsheets = Array.isArray(payload?.spreadsheets) ? payload.spreadsheets : [];
      renderSheets();
    }),
    eventBus.subscribe('presentation.data_environment.drawing_sheets.found', ({ payload }) => {
      drawingSheets = Array.isArray(payload?.sheets) ? payload.sheets : [];
      sheetTemplates = Array.isArray(payload?.templates) ? payload.templates : [];
      renderDrawingSheets();
    }),
    eventBus.subscribe('presentation.data_environment.styles.found', ({ payload }) => {
      styleFiles = Array.isArray(payload?.files) ? payload.files : [];
      renderStyles();
    }),
    eventBus.subscribe('presentation.main.panel.activated', ({ payload }) => {
      activePath = payload?.kind === 'file' && payload.path ? payload.path : null;
      markActive();
    }),
    // Translate in place so the trees and the selection survive a locale switch.
    onLocaleChange(() => {
      applyTranslations(root);
      renderFederated();
      renderSheets();
      renderDrawingSheets();
      renderStyles();
      renderDisciplines();
      renderPhasing();
    }),
  ];

  // A container may already be open by the time the panel mounts; ask for the
  // current state so the panel does not stay locked forever.
  eventBus.publish('presentation.container.state.requested', SOURCE);

  return {
    element: root,
    dispose: () => {
      moreMenu.close();
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      root.remove();
    },
  };
}
