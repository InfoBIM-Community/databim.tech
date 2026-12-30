import { ContainerFileRepository } from '@/ontobdc/shared/adapter/container-file-repository';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { notify } from '@/ontobdc/shared/adapter/notice';
import type { Mountable } from '@/ontobdc/shared/adapter/view';
import { applyTranslations, onLocaleChange, translate } from '@/ontobdc/shared/plugin/i18n';
import { readFederatedElements } from '@/addon/org.infobim/ddock/adapter/federated-listing';
import { mergeElements } from '@/addon/org.infobim/ddock/adapter/merged-file';
import { applyEvaluation } from '@/addon/org.infobim/ddock/adapter/specification-canvas';
import { filterCatalogOf, matchedValueText } from '@/addon/org.infobim/ddock/adapter/specification-catalog';
import { facetText } from '@/addon/org.infobim/ddock/adapter/specification-format';
import {
  createSpecification,
  evaluateSpecification,
  inspectSpecification,
  proposeFromElement,
  updateSpecification,
  writePreviewDocument,
  type EvaluationScope,
} from '@/addon/org.infobim/ddock/adapter/specification';
import type { FederatedElement } from '@/addon/org.infobim/ddock/domain/model/federated-element';
import type { ModelView } from '@/addon/org.infobim/ddock/adapter/viewer/model-view';
import {
  IDS_FAIL_COLOR,
  PREVIEW_DEBOUNCE_MS,
  TABLE_PAGE,
  previewPathOf,
  specificationFormatOf,
  type Applicability,
  type FilterCatalog,
  type IcsDocument,
  type IcsRule,
  type IdsDocument,
  type IdsSpecification,
  type SpecificationDocument,
  type SpecificationElement,
  type SpecificationEvaluation,
  type SpecificationFormat,
} from '@/addon/org.infobim/ddock/domain/model/specification';
import '@/addon/org.infobim/ddock/plugin/asset/rules.css';

const SOURCE = 'org_infobim_rule_editor';

type RuleDraft = {
  name: string;
  applicability: Applicability;
  style: { color: string; transparency: number };
  requirements: Applicability;
};

type EditorState = {
  path: string;
  format: SpecificationFormat;
  exists: boolean;
  title: string;
  rules: RuleDraft[];
  selected: number;
  picking: boolean;
  selectedGuid: string | null;
  evaluation: SpecificationEvaluation | null;
  catalog: FilterCatalog;
  federated: FederatedElement[];
  previewExists: boolean;
  model: string | null;
};

const emptyCatalog = (): FilterCatalog => ({ classes: [], properties: [], classifications: [], materials: [], attributes: [] });

const defaultRule = (format: SpecificationFormat, index: number): RuleDraft => ({
  name: translate(format === 'ics' ? 'rules.rule.default' : 'rules.specification.default', { n: String(index + 1) }),
  applicability: {},
  style: { color: '#5B8DEF', transparency: 0 },
  requirements: {},
});

const documentOfState = (state: EditorState): SpecificationDocument => {
  if (state.format === 'ics') {
    const document: IcsDocument = {
      format: 'ics',
      version: '1.0',
      info: { title: state.title },
      title: state.title,
      rules: state.rules.map((rule) => ({
        name: rule.name,
        ifcVersion: ['IFC2X3', 'IFC4', 'IFC4X3_ADD2'],
        applicability: rule.applicability,
        style: { color: rule.style.color, transparency: rule.style.transparency },
      })),
    };
    return document;
  }
  const document: IdsDocument = {
    format: 'ids',
    info: { title: state.title },
    title: state.title,
    specifications: state.rules.map((rule) => ({
      name: rule.name,
      ifcVersion: ['IFC2X3', 'IFC4', 'IFC4X3_ADD2'],
      applicability: rule.applicability,
      requirements: rule.requirements,
    })),
  };
  return document;
};

const draftsOf = (document: SpecificationDocument): RuleDraft[] => {
  if (document.format === 'ics') {
    return document.rules.map((rule: IcsRule) => ({
      name: rule.name,
      applicability: rule.applicability,
      style: { color: rule.style?.color ?? '#5B8DEF', transparency: rule.style?.transparency ?? 0 },
      requirements: {},
    }));
  }
  return document.specifications.map((specification: IdsSpecification) => ({
    name: specification.name,
    applicability: specification.applicability,
    style: { color: IDS_FAIL_COLOR, transparency: 0 },
    requirements: specification.requirements,
  }));
};

const scopeOf = (state: EditorState): EvaluationScope =>
  state.model ? { federated: false, model: state.model } : { federated: true };

const elementsOfRule = (evaluation: SpecificationEvaluation | null, index: number): SpecificationElement[] => {
  if (!evaluation) return [];
  if (evaluation.format === 'ics') return evaluation.rules[index]?.elements ?? [];
  return evaluation.specifications[index]?.elements ?? [];
};

const option = (value: string, label: string, selected: boolean): HTMLOptionElement => {
  const node = document.createElement('option');
  node.value = value;
  node.textContent = label;
  node.selected = selected;
  return node;
};

const fillSelect = (select: HTMLSelectElement, values: string[], current: string, empty: string): void => {
  select.replaceChildren(option('', empty, current === ''));
  for (const value of values) select.append(option(value, value, value === current));
  if (current && !values.includes(current)) select.append(option(current, current, true));
};

/**
 * The shared rule editor for `.icsx` and `.ids`. Desktop: rules on the left, 3D on the right.
 * Narrow screens stack with the 3D on top. The 3D starts empty and shows only matched elements.
 */
export function makeRuleEditor(path: string, model: string | null = null): Required<Pick<Mountable, 'element' | 'dispose'>> {
  const format = specificationFormatOf(path);
  const root = document.createElement('div');
  root.className = 'panel-content rules-editor';
  root.dataset.format = format;
  root.dataset.path = path;

  const state: EditorState = {
    path,
    format,
    exists: true,
    title: path.slice(path.lastIndexOf('/') + 1).replace(/\.(icsx|ids)$/i, ''),
    rules: [],
    selected: 0,
    picking: false,
    selectedGuid: null,
    evaluation: null,
    catalog: emptyCatalog(),
    federated: [],
    previewExists: false,
    model,
  };

  let view: ModelView | null = null;
  let previewTimer: number | null = null;
  let previewGeneration = 0;
  const previewHost = document.createElement('div');
  previewHost.className = 'rules-preview-canvas';

  const header = document.createElement('header');
  header.className = 'rules-header';
  const heading = document.createElement('h2');
  heading.dataset.i18n = 'rules.editor.title';
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'rules-save';
  save.dataset.i18n = 'rules.editor.save';
  header.append(heading, save);

  const modes = document.createElement('div');
  modes.className = 'rules-modes';
  const icsMode = document.createElement('button');
  icsMode.type = 'button';
  icsMode.dataset.i18n = 'rules.mode.ics';
  const idsMode = document.createElement('button');
  idsMode.type = 'button';
  idsMode.dataset.i18n = 'rules.mode.ids';
  modes.append(icsMode, idsMode);

  const fileLine = document.createElement('p');
  fileLine.className = 'rules-file';

  const layout = document.createElement('div');
  layout.className = 'rules-layout';
  const rulesPane = document.createElement('div');
  rulesPane.className = 'rules-pane';
  const previewPane = document.createElement('div');
  previewPane.className = 'rules-preview-pane';
  layout.append(rulesPane, previewPane);

  const previewTitle = document.createElement('h3');
  previewTitle.dataset.i18n = 'rules.preview.title';
  const previewEmpty = document.createElement('p');
  previewEmpty.className = 'rules-preview-empty';
  previewEmpty.dataset.i18n = 'rules.preview.empty';
  const previewCount = document.createElement('p');
  previewCount.className = 'rules-preview-count';
  const tableWrap = document.createElement('div');
  tableWrap.className = 'rules-table-wrap';
  previewPane.append(previewTitle, previewHost, previewEmpty, previewCount, tableWrap);

  root.append(header, modes, fileLine, layout);

  const markMode = (): void => {
    icsMode.classList.toggle('active', state.format === 'ics');
    idsMode.classList.toggle('active', state.format === 'ids');
    icsMode.setAttribute('aria-pressed', String(state.format === 'ics'));
    idsMode.setAttribute('aria-pressed', String(state.format === 'ids'));
    root.dataset.format = state.format;
  };

  const schedulePreview = (): void => {
    if (previewTimer !== null) window.clearTimeout(previewTimer);
    previewTimer = window.setTimeout(() => {
      previewTimer = null;
      void runPreview();
    }, PREVIEW_DEBOUNCE_MS);
  };

  const runPreview = async (): Promise<void> => {
    const generation = ++previewGeneration;
    if (state.rules.length === 0) {
      state.evaluation = null;
      view?.showOnly([]);
      renderPreview();
      renderTable();
      return;
    }
    try {
      const previewPath = previewPathOf(state.format);
      await writePreviewDocument(state.format, previewPath, documentOfState(state), SOURCE, state.previewExists);
      state.previewExists = true;
      const evaluation = await evaluateSpecification(state.format, previewPath, scopeOf(state), SOURCE);
      if (generation !== previewGeneration) return;
      state.evaluation = evaluation;
      state.catalog = filterCatalogOf(state.federated, evaluation);
      await showMatched(evaluation);
      if (generation !== previewGeneration) return;
      renderRules();
      renderPreview();
      renderTable();
      renderLegend();
    } catch (error) {
      if (generation !== previewGeneration) return;
      notify(translate('rules.preview.failed', { message: failureMessage(error) }), 'error');
    }
  };

  const showMatched = async (evaluation: SpecificationEvaluation): Promise<void> => {
    const ids = evaluation.canvas.elements.map((element) => element.global_id);
    if (ids.length === 0) {
      view?.showOnly([]);
      previewEmpty.hidden = false;
      return;
    }
    previewEmpty.hidden = true;
    const folder = ContainerRepository.getInstance().get()?.folder;
    if (!folder) throw new Error('There is no open container to read the model from.');
    const filePath = state.model ?? (await mergeElements(ids, SOURCE));
    const file = await ContainerFileRepository.of(folder).file(filePath);
    if (!view) {
      const { createModelView } = await import('@/addon/org.infobim/ddock/adapter/viewer/model-view');
      const created = createModelView(previewHost, {
        onClick: ({ x, y }) => {
          if (!view) return;
          const expressID = view.pick({ x, y });
          if (expressID === null) return;
          const info = view.describe(expressID);
          if (!info?.globalId) return;
          if (state.picking) {
            void addFromElement(info.globalId);
            return;
          }
          state.selectedGuid = info.globalId;
          view.highlight(expressID);
          renderTable();
        },
      });
      view = created;
    }
    await view.add(new Uint8Array(await file.arrayBuffer()));
    applyEvaluation(`editor:${state.path}`, view, evaluation);
    if (state.selectedGuid) {
      const expressID = view.expressIdOf(state.selectedGuid);
      if (expressID !== null) view.highlight(expressID);
    }
  };

  const addFromElement = async (guid: string): Promise<void> => {
    try {
      const proposal = await proposeFromElement(state.format, guid, SOURCE, state.model ?? undefined);
      const rule = defaultRule(state.format, state.rules.length);
      rule.name = proposal.name || rule.name;
      rule.applicability = proposal.applicability.entity
        ? { entity: proposal.applicability.entity }
        : { entity: { name: proposal.ifc_class.toUpperCase() } };
      if (state.format === 'ids') rule.requirements = proposal.requirements;
      state.rules.push(rule);
      state.selected = state.rules.length - 1;
      state.picking = false;
      state.catalog = filterCatalogOf(state.federated, state.evaluation, proposal.choices);
      renderRules();
      schedulePreview();
    } catch (error) {
      notify(translate('rules.from_element.failed', { message: failureMessage(error) }), 'error');
    }
  };

  const renderRules = (): void => {
    rulesPane.replaceChildren();
    const title = document.createElement('h3');
    title.dataset.i18n = 'rules.list.title';
    title.textContent = translate('rules.list.title');
    const hint = document.createElement('p');
    hint.className = 'rules-hint';
    hint.textContent = translate('rules.list.hint');
    rulesPane.append(title, hint);
    state.rules.forEach((rule, index) => rulesPane.append(ruleCard(rule, index)));
    const fromElement = document.createElement('button');
    fromElement.type = 'button';
    fromElement.className = 'rules-from-element';
    fromElement.textContent = translate(state.picking ? 'rules.from_element.picking' : 'rules.from_element');
    fromElement.addEventListener('click', () => {
      state.picking = !state.picking;
      renderRules();
    });
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'rules-add';
    add.textContent = translate('rules.rule.add');
    add.addEventListener('click', () => {
      state.rules.push(defaultRule(state.format, state.rules.length));
      state.selected = state.rules.length - 1;
      renderRules();
      schedulePreview();
    });
    rulesPane.append(fromElement, add);
    renderLegend();
  };

  const ruleCard = (rule: RuleDraft, index: number): HTMLElement => {
    const card = document.createElement('article');
    card.className = 'rules-card';
    if (index === state.selected) card.classList.add('editing');
    card.addEventListener('click', () => {
      if (state.selected === index) return;
      state.selected = index;
      renderRules();
      renderTable();
    });
    const head = document.createElement('div');
    head.className = 'rules-card-head';
    const name = document.createElement('input');
    name.className = 'rules-card-name';
    name.value = rule.name;
    name.setAttribute('aria-label', translate('rules.rule.name'));
    name.addEventListener('input', () => {
      rule.name = name.value;
      schedulePreview();
    });
    const count = document.createElement('span');
    count.className = 'rules-card-count';
    const matched = elementsOfRule(state.evaluation, index).length;
    count.textContent = translate('rules.rule.count', { count: String(matched) });
    head.append(name, count);
    if (index === state.selected) {
      const badge = document.createElement('span');
      badge.className = 'rules-card-editing';
      badge.textContent = translate('rules.rule.editing');
      head.append(badge);
    }
    const which = document.createElement('p');
    which.className = 'rules-card-label';
    which.textContent = translate('rules.which');
    card.append(head, which, filtersOf(rule), actionOf(rule));
    return card;
  };

  const filtersOf = (rule: RuleDraft): HTMLElement => {
    const box = document.createElement('div');
    box.className = 'rules-filters';
    const classRow = document.createElement('div');
    classRow.className = 'rules-filter';
    const classLabel = document.createElement('span');
    classLabel.textContent = translate('rules.facet.class');
    const classSelect = document.createElement('select');
    classSelect.setAttribute('aria-label', translate('rules.facet.class'));
    fillSelect(classSelect, state.catalog.classes, facetText(rule.applicability.entity?.name).replace(/^IFC/, 'Ifc'), translate('rules.facet.any'));
    classSelect.addEventListener('change', () => {
      if (!classSelect.value) delete rule.applicability.entity;
      else rule.applicability.entity = { name: classSelect.value.toUpperCase() };
      schedulePreview();
    });
    classRow.append(classLabel, classSelect);
    box.append(classRow);

    const property = rule.applicability.property?.[0];
    const propertyRow = document.createElement('div');
    propertyRow.className = 'rules-filter';
    const propertyLabel = document.createElement('span');
    propertyLabel.textContent = translate('rules.facet.property');
    const propertySelect = document.createElement('select');
    propertySelect.setAttribute('aria-label', translate('rules.facet.property'));
    const propertyKeys = state.catalog.properties.map((item) => `${item.propertySet}.${item.baseName}`);
    const currentProperty = property ? `${facetText(property.propertySet)}.${facetText(property.baseName)}` : '';
    fillSelect(propertySelect, propertyKeys, currentProperty, translate('rules.facet.any'));
    const valueSelect = document.createElement('select');
    valueSelect.setAttribute('aria-label', translate('rules.facet.value'));
    const currentValues = state.catalog.properties.find((item) => `${item.propertySet}.${item.baseName}` === currentProperty)?.values ?? [];
    fillSelect(valueSelect, currentValues, facetText(property?.value), translate('rules.facet.any'));
    propertySelect.addEventListener('change', () => {
      if (!propertySelect.value) {
        delete rule.applicability.property;
      } else {
        const [propertySet, baseName] = propertySelect.value.split('.');
        rule.applicability.property = [{ propertySet, baseName, ...(valueSelect.value ? { value: valueSelect.value } : {}) }];
      }
      schedulePreview();
      renderRules();
    });
    valueSelect.addEventListener('change', () => {
      if (!rule.applicability.property?.[0]) return;
      if (valueSelect.value) rule.applicability.property[0].value = valueSelect.value;
      else delete rule.applicability.property[0].value;
      schedulePreview();
    });
    propertyRow.append(propertyLabel, propertySelect, valueSelect);
    box.append(propertyRow);

    const classification = rule.applicability.classification?.[0];
    const classifRow = document.createElement('div');
    classifRow.className = 'rules-filter';
    const classifLabel = document.createElement('span');
    classifLabel.textContent = translate('rules.facet.classification');
    const systemSelect = document.createElement('select');
    fillSelect(systemSelect, state.catalog.classifications.map((item) => item.system), facetText(classification?.system), translate('rules.facet.any'));
    const classifValue = document.createElement('select');
    const classifValues = state.catalog.classifications.find((item) => item.system === facetText(classification?.system))?.values ?? [];
    fillSelect(classifValue, classifValues, facetText(classification?.value), translate('rules.facet.any'));
    systemSelect.addEventListener('change', () => {
      if (!systemSelect.value) delete rule.applicability.classification;
      else rule.applicability.classification = [{ system: systemSelect.value, ...(classifValue.value ? { value: classifValue.value } : {}) }];
      schedulePreview();
      renderRules();
    });
    classifValue.addEventListener('change', () => {
      if (!rule.applicability.classification?.[0]) return;
      if (classifValue.value) rule.applicability.classification[0].value = classifValue.value;
      else delete rule.applicability.classification[0].value;
      schedulePreview();
    });
    classifRow.append(classifLabel, systemSelect, classifValue);
    box.append(classifRow);

    const material = rule.applicability.material?.[0];
    const materialRow = document.createElement('div');
    materialRow.className = 'rules-filter';
    const materialLabel = document.createElement('span');
    materialLabel.textContent = translate('rules.facet.material');
    const materialSelect = document.createElement('select');
    fillSelect(materialSelect, state.catalog.materials, facetText(material?.value), translate('rules.facet.any'));
    materialSelect.addEventListener('change', () => {
      if (!materialSelect.value) delete rule.applicability.material;
      else rule.applicability.material = [{ value: materialSelect.value }];
      schedulePreview();
    });
    materialRow.append(materialLabel, materialSelect);
    box.append(materialRow);

    const note = document.createElement('p');
    note.className = 'rules-values-note';
    note.textContent = translate('rules.values.from_model');
    box.append(note);
    return box;
  };

  const actionOf = (rule: RuleDraft): HTMLElement => {
    const box = document.createElement('div');
    box.className = 'rules-action';
    const label = document.createElement('p');
    label.className = 'rules-card-label';
    label.textContent = translate('rules.what');
    box.append(label);
    if (state.format === 'ics') {
      const paint = document.createElement('label');
      paint.textContent = translate('rules.paint');
      const color = document.createElement('input');
      color.type = 'color';
      color.value = rule.style.color;
      color.addEventListener('input', () => {
        rule.style.color = color.value.toUpperCase();
        schedulePreview();
      });
      const hex = document.createElement('input');
      hex.value = rule.style.color;
      hex.setAttribute('aria-label', translate('rules.paint.color'));
      hex.addEventListener('change', () => {
        if (!/^#[0-9A-Fa-f]{6}$/.test(hex.value)) {
          notify(translate('rules.paint.invalid'), 'error');
          hex.value = rule.style.color;
          return;
        }
        rule.style.color = hex.value.toUpperCase();
        color.value = rule.style.color;
        schedulePreview();
      });
      const transparency = document.createElement('input');
      transparency.type = 'number';
      transparency.min = '0';
      transparency.max = '100';
      transparency.value = String(Math.round(rule.style.transparency * 100));
      transparency.setAttribute('aria-label', translate('rules.paint.transparency'));
      transparency.addEventListener('change', () => {
        const percent = Number(transparency.value);
        if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
          notify(translate('rules.paint.transparency_invalid'), 'error');
          transparency.value = String(Math.round(rule.style.transparency * 100));
          return;
        }
        rule.style.transparency = percent / 100;
        schedulePreview();
      });
      paint.append(color, hex, transparency);
      box.append(paint);
    } else {
      const require = rule.requirements.property?.[0];
      const row = document.createElement('div');
      row.className = 'rules-filter';
      const propertySelect = document.createElement('select');
      const propertyKeys = state.catalog.properties.map((item) => `${item.propertySet}.${item.baseName}`);
      const current = require ? `${facetText(require.propertySet)}.${facetText(require.baseName)}` : '';
      fillSelect(propertySelect, propertyKeys, current, translate('rules.require.choose'));
      propertySelect.addEventListener('change', () => {
        if (!propertySelect.value) delete rule.requirements.property;
        else {
          const [propertySet, baseName] = propertySelect.value.split('.');
          rule.requirements.property = [{ propertySet, baseName, cardinality: 'required' }];
        }
        schedulePreview();
      });
      row.append(propertySelect);
      box.append(row);
    }
    return box;
  };

  const renderLegend = (): void => {
    rulesPane.querySelector('.rules-legend')?.remove();
    const legend = document.createElement('div');
    legend.className = 'rules-legend';
    const title = document.createElement('h3');
    title.textContent = translate('rules.legend');
    legend.append(title);
    const entries = state.evaluation?.format === 'ics'
      ? state.evaluation.legend
      : state.rules.map((rule, index) => ({
        name: rule.name,
        color: state.format === 'ids' ? IDS_FAIL_COLOR : rule.style.color,
        count: elementsOfRule(state.evaluation, index).length,
      }));
    for (const entry of entries) {
      const item = document.createElement('span');
      item.className = 'rules-legend-item';
      const swatch = document.createElement('span');
      swatch.className = 'rules-swatch';
      swatch.style.background = entry.color ?? 'transparent';
      item.append(swatch, document.createTextNode(`${entry.name} ${entry.count}`));
      legend.append(item);
    }
    rulesPane.append(legend);
  };

  const renderPreview = (): void => {
    const empty = state.rules.length === 0 || (state.evaluation !== null && state.evaluation.canvas.elements.length === 0);
    previewEmpty.hidden = !empty;
    previewHost.hidden = empty;
    const count = elementsOfRule(state.evaluation, state.selected).length;
    previewCount.textContent = empty ? '' : translate('rules.preview.count', { count: String(count) });
    previewCount.hidden = empty;
  };

  const renderTable = (): void => {
    tableWrap.replaceChildren();
    if (state.rules.length === 0) return;
    const rows = elementsOfRule(state.evaluation, state.selected);
    const title = document.createElement('h3');
    title.textContent = translate('rules.table.title', { n: String(state.selected + 1) });
    const hint = document.createElement('p');
    hint.className = 'rules-hint';
    hint.textContent = translate('rules.table.hint');
    const table = document.createElement('table');
    table.className = 'rules-table';
    const head = document.createElement('tr');
    for (const key of state.format === 'ids'
      ? ['rules.table.name', 'rules.table.class', 'rules.table.storey', 'rules.table.missing']
      : ['rules.table.name', 'rules.table.class', 'rules.table.storey', 'rules.table.value']) {
      const cell = document.createElement('th');
      cell.textContent = translate(key as 'rules.table.name');
      head.append(cell);
    }
    table.append(head);
    const shown = rows.slice(0, TABLE_PAGE);
    for (const element of shown) {
      const row = document.createElement('tr');
      row.dataset.guid = element.global_id;
      if (element.global_id === state.selectedGuid) row.classList.add('selected');
      const name = document.createElement('td');
      name.textContent = element.name || element.global_id;
      const klass = document.createElement('td');
      klass.textContent = element.ifc_class;
      const storey = document.createElement('td');
      storey.textContent = element.storey?.name ?? '';
      const last = document.createElement('td');
      last.textContent = state.format === 'ids' ? (element.missing ?? []).join('; ') : matchedValueText(element.matched_values);
      row.append(name, klass, storey, last);
      row.addEventListener('click', () => {
        state.selectedGuid = element.global_id;
        if (view) {
          view.centerOn(element.global_id);
          const expressID = view.expressIdOf(element.global_id);
          if (expressID !== null) view.highlight(expressID);
        }
        renderTable();
      });
      table.append(row);
    }
    const footer = document.createElement('p');
    footer.className = 'rules-table-count';
    footer.textContent = translate('rules.table.showing', { n: String(shown.length), m: String(rows.length) });
    tableWrap.append(title, hint, table, footer);
  };

  const renderFile = (): void => {
    fileLine.textContent = translate('rules.file', { name: state.path.slice(state.path.lastIndexOf('/') + 1) });
  };

  const renderAll = (): void => {
    applyTranslations(root);
    markMode();
    renderFile();
    renderRules();
    renderPreview();
    renderTable();
  };

  save.addEventListener('click', () => {
    void (async () => {
      try {
        if (state.rules.length === 0) throw new Error(translate('rules.save.need_rule'));
        if (!state.title.trim()) throw new Error(translate('rules.save.need_title'));
        const document = documentOfState(state);
        if (state.exists) await updateSpecification(state.format, state.path, document, SOURCE);
        else {
          await createSpecification(state.format, state.path, document, SOURCE);
          state.exists = true;
        }
        notify(translate('rules.save.done', { name: state.path }), 'info');
      } catch (error) {
        notify(translate('rules.save.failed', { message: failureMessage(error) }), 'error');
      }
    })();
  });

  const switchFormat = (format: SpecificationFormat): void => {
    if (state.format === format) return;
    state.format = format;
    state.path = state.path.replace(/\.(icsx|ids)$/i, format === 'ics' ? '.icsx' : '.ids');
    state.exists = false;
    state.previewExists = false;
    state.evaluation = null;
    renderAll();
    schedulePreview();
  };
  icsMode.addEventListener('click', () => switchFormat('ics'));
  idsMode.addEventListener('click', () => switchFormat('ids'));

  const stopLocale = onLocaleChange(() => renderAll());

  void (async () => {
    try {
      state.federated = await readFederatedElements(SOURCE);
      state.catalog = filterCatalogOf(state.federated, null);
    } catch (error) {
      notify(translate('federated.listFailed', { message: failureMessage(error) }), 'error');
    }
    try {
      const document = await inspectSpecification(format, path, SOURCE);
      state.exists = true;
      state.title = document.title;
      state.rules = draftsOf(document);
      state.format = document.format;
    } catch (error) {
      const message = failureMessage(error);
      if (!/not in the project|is not an ICS|is not an IDS|no such file|ENOENT/i.test(message)) {
        notify(translate('rules.open.failed', { message }), 'error');
      }
      state.exists = false;
      state.rules = [];
    }
    renderAll();
    if (state.rules.length > 0) schedulePreview();
  })();

  renderAll();

  return {
    element: root,
    dispose: () => {
      stopLocale();
      if (previewTimer !== null) window.clearTimeout(previewTimer);
      view?.dispose();
      root.remove();
    },
  };
}
