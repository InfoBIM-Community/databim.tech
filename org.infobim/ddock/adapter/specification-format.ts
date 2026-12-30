import type {
  Applicability,
  AttributeFacet,
  CanvasElement,
  ClassificationFacet,
  EntityFacet,
  FacetValue,
  FromElementChoice,
  FromElementProposal,
  IcsDocument,
  IcsEvaluation,
  IcsRule,
  IcsRuleResult,
  IcsStyle,
  IdsDocument,
  IdsEvaluation,
  IdsSpecification,
  IdsSpecificationResult,
  LegendEntry,
  MatchedValue,
  MaterialFacet,
  PartOfFacet,
  PropertyFacet,
  SpecificationDocument,
  SpecificationElement,
  SpecificationFile,
  SpecificationFormat,
  StoreyRef,
} from '../domain/model/specification';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown, what: string): string => {
  if (typeof value !== 'string') throw new Error(`The ${what} is missing.`);
  return value;
};

const optionalText = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new Error('A text field of a specification is not text.');
  return value;
};

const number = (value: unknown, what: string): number => {
  if (typeof value !== 'number' || Number.isNaN(value)) throw new Error(`The ${what} is missing.`);
  return value;
};

/** The `content` of a CLI answer, whether stdout is already parsed or still JSON. */
export function cliContent(stdout: unknown): Record<string, unknown> {
  const parsed = typeof stdout === 'string' ? parseJson(stdout) : stdout;
  if (!isRecord(parsed) || !isRecord(parsed.content)) throw new Error('The command did not answer with content.');
  return parsed.content;
}

function parseJson(stdout: string): unknown {
  try {
    return JSON.parse(stdout) as unknown;
  } catch {
    throw new Error('The command did not answer with JSON.');
  }
}

function facetValue(value: unknown, what: string): FacetValue {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (isRecord(value) && typeof value.simpleValue === 'string') return { simpleValue: value.simpleValue };
  if (isRecord(value) && isRecord(value.restriction)) return { restriction: value.restriction };
  throw new Error(`The ${what} is not an IDS value.`);
}

function optionalFacetValue(value: unknown, what: string): FacetValue | undefined {
  if (value === undefined || value === null) return undefined;
  return facetValue(value, what);
}

/** The simple text of a facet value, or empty when it is a restriction. */
export function facetText(value: FacetValue | undefined): string {
  if (value === undefined) return '';
  if (typeof value === 'string') return value;
  if ('simpleValue' in value) return value.simpleValue;
  return '';
}

function entityOf(value: unknown): EntityFacet {
  if (!isRecord(value)) throw new Error('The entity facet is missing.');
  const entity: EntityFacet = { name: facetValue(value.name, 'entity name') };
  const predefined = optionalFacetValue(value.predefinedType, 'predefinedType');
  if (predefined !== undefined) entity.predefinedType = predefined;
  return entity;
}

function listOf<T>(value: unknown, what: string, read: (item: unknown) => T): T[] | undefined {
  if (value === undefined || value === null) return undefined;
  const items = Array.isArray(value) ? value : [value];
  return items.map((item) => {
    if (!isRecord(item) && what !== 'material') throw new Error(`A ${what} facet is not an object.`);
    return read(item);
  });
}

function applicabilityOf(value: unknown): Applicability {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) throw new Error('The applicability is not an object.');
  const applicability: Applicability = {};
  if (value.entity !== undefined && value.entity !== null) applicability.entity = entityOf(value.entity);
  const partOf = listOf(value.partOf, 'partOf', (item) => {
    if (!isRecord(item)) throw new Error('A partOf facet is not an object.');
    const facet: PartOfFacet = { entity: entityOf(item.entity) };
    if (typeof item.relation === 'string') facet.relation = item.relation;
    return facet;
  });
  if (partOf) applicability.partOf = partOf;
  const classification = listOf(value.classification, 'classification', (item) => {
    if (!isRecord(item)) throw new Error('A classification facet is not an object.');
    const facet: ClassificationFacet = { system: facetValue(item.system, 'classification system') };
    const facetValueText = optionalFacetValue(item.value, 'classification value');
    if (facetValueText !== undefined) facet.value = facetValueText;
    return facet;
  });
  if (classification) applicability.classification = classification;
  const attribute = listOf(value.attribute, 'attribute', (item) => {
    if (!isRecord(item)) throw new Error('An attribute facet is not an object.');
    const facet: AttributeFacet = { name: facetValue(item.name, 'attribute name') };
    const facetValueText = optionalFacetValue(item.value, 'attribute value');
    if (facetValueText !== undefined) facet.value = facetValueText;
    return facet;
  });
  if (attribute) applicability.attribute = attribute;
  const property = listOf(value.property, 'property', (item) => {
    if (!isRecord(item)) throw new Error('A property facet is not an object.');
    const facet: PropertyFacet = {
      propertySet: facetValue(item.propertySet, 'propertySet'),
      baseName: facetValue(item.baseName, 'baseName'),
    };
    const facetValueText = optionalFacetValue(item.value, 'property value');
    if (facetValueText !== undefined) facet.value = facetValueText;
    if (typeof item.dataType === 'string') facet.dataType = item.dataType;
    if (typeof item.cardinality === 'string') facet.cardinality = item.cardinality;
    return facet;
  });
  if (property) applicability.property = property;
  const material = listOf(value.material, 'material', (item) => {
    if (!isRecord(item)) throw new Error('A material facet is not an object.');
    const facet: MaterialFacet = {};
    const facetValueText = optionalFacetValue(item.value, 'material value');
    if (facetValueText !== undefined) facet.value = facetValueText;
    if (typeof item.cardinality === 'string') facet.cardinality = item.cardinality;
    return facet;
  });
  if (material) applicability.material = material;
  return applicability;
}

function versionsOf(value: unknown, what: string): string[] {
  if (typeof value === 'string') return value.split(/\s+/).filter(Boolean);
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) throw new Error(`The ${what} has no ifcVersion.`);
  return value;
}

function styleOf(value: unknown): IcsStyle | undefined {
  if (value === undefined || value === null) return undefined;
  if (!isRecord(value)) throw new Error('The style of a rule is not an object.');
  const style: IcsStyle = {};
  if (typeof value.color === 'string') style.color = value.color;
  if (typeof value.transparency === 'number') style.transparency = value.transparency;
  return style;
}

function ruleOf(value: unknown, index: number): IcsRule {
  if (!isRecord(value)) throw new Error(`Rule ${index + 1} is not an object.`);
  const rule: IcsRule = {
    name: text(value.name, `name of rule ${index + 1}`),
    ifcVersion: versionsOf(value.ifcVersion, `rule ${index + 1}`),
    applicability: applicabilityOf(value.applicability),
  };
  if (typeof value.identifier === 'string') rule.identifier = value.identifier;
  if (typeof value.description === 'string') rule.description = value.description;
  if (typeof value.instructions === 'string') rule.instructions = value.instructions;
  const style = styleOf(value.style);
  if (style) rule.style = style;
  return rule;
}

function specificationOf(value: unknown, index: number): IdsSpecification {
  if (!isRecord(value)) throw new Error(`Specification ${index + 1} is not an object.`);
  const specification: IdsSpecification = {
    name: text(value.name, `name of specification ${index + 1}`),
    ifcVersion: versionsOf(value.ifcVersion, `specification ${index + 1}`),
    applicability: applicabilityOf(value.applicability),
    requirements: applicabilityOf(value.requirements),
  };
  if (typeof value.identifier === 'string') specification.identifier = value.identifier;
  if (typeof value.description === 'string') specification.description = value.description;
  if (typeof value.instructions === 'string') specification.instructions = value.instructions;
  return specification;
}

function infoOf(value: unknown): Record<string, string> {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) throw new Error('The info of a specification is not an object.');
  const info: Record<string, string> = {};
  for (const [key, field] of Object.entries(value)) {
    if (typeof field !== 'string') throw new Error(`The info field ${key} is not text.`);
    info[key] = field;
  }
  return info;
}

/** The document `infobim ics --inspect` answers. */
export function icsDocumentOf(value: unknown): IcsDocument {
  if (!isRecord(value)) throw new Error('The ICS document is missing.');
  if (!Array.isArray(value.rules)) throw new Error('The ICS document has no rules.');
  return {
    format: 'ics',
    version: typeof value.version === 'string' ? value.version : '1.0',
    info: infoOf(value.info),
    title: text(value.title, 'title of the ICS document'),
    rules: value.rules.map(ruleOf),
  };
}

/** The document `infobim ids --inspect` answers. */
export function idsDocumentOf(value: unknown): IdsDocument {
  if (!isRecord(value)) throw new Error('The IDS document is missing.');
  if (!Array.isArray(value.specifications)) throw new Error('The IDS document has no specifications.');
  return {
    format: 'ids',
    info: infoOf(value.info),
    title: text(value.title, 'title of the IDS document'),
    specifications: value.specifications.map(specificationOf),
  };
}

export function documentOf(format: SpecificationFormat, stdout: unknown): SpecificationDocument {
  const document = cliContent(stdout).document;
  return format === 'ics' ? icsDocumentOf(document) : idsDocumentOf(document);
}

function fileOf(value: unknown, format: SpecificationFormat): SpecificationFile {
  if (!isRecord(value)) throw new Error('A specification file was listed without its fields.');
  const count = format === 'ics' ? value.rule_count : (value.specification_count ?? value.rule_count);
  if (typeof count !== 'number') throw new Error(`The file ${String(value.path)} was listed without its rule count.`);
  if (typeof value.valid !== 'boolean') throw new Error(`The file ${String(value.path)} was listed without whether it is valid.`);
  return {
    path: text(value.path, 'path of a specification file'),
    name: text(value.name, 'name of a specification file'),
    title: typeof value.title === 'string' ? value.title : '',
    rule_count: count,
    valid: value.valid,
    format,
    error: optionalText(value.error),
  };
}

/** The files `infobim ics --list` or `infobim ids --list` answers. */
export function specificationFilesOf(stdout: unknown, format: SpecificationFormat): SpecificationFile[] {
  const files = cliContent(stdout).files;
  if (!Array.isArray(files)) throw new Error('The listing of the specification files carries no files.');
  return files.map((file) => fileOf(file, format));
}

function storeyOf(value: unknown): StoreyRef | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) throw new Error('The storey of an element is not an object.');
  return { global_id: optionalText(value.global_id), name: optionalText(value.name) };
}

function matchedValueOf(value: unknown): MatchedValue {
  if (!isRecord(value)) throw new Error('A matched value is not an object.');
  return {
    facet: text(value.facet, 'facet of a matched value'),
    name: optionalText(value.name),
    predefined_type: optionalText(value.predefined_type),
    property_set: optionalText(value.property_set),
    base_name: optionalText(value.base_name),
    value: optionalText(value.value),
    system: optionalText(value.system),
    ifc_class: optionalText(value.ifc_class),
    global_id: optionalText(value.global_id),
  };
}

function elementOf(value: unknown): SpecificationElement {
  if (!isRecord(value)) throw new Error('An evaluated element is not an object.');
  const matched = value.matched_values;
  if (!Array.isArray(matched)) throw new Error(`The element ${String(value.global_id)} has no matched values.`);
  const element: SpecificationElement = {
    global_id: text(value.global_id, 'GlobalId of an evaluated element'),
    name: typeof value.name === 'string' ? value.name : '',
    ifc_class: text(value.ifc_class, 'IFC class of an evaluated element'),
    storey: storeyOf(value.storey),
    model: typeof value.model === 'string' ? value.model : '',
    matched_values: matched.map(matchedValueOf),
  };
  if (typeof value.passed === 'boolean') element.passed = value.passed;
  if (Array.isArray(value.missing)) {
    if (value.missing.some((item) => typeof item !== 'string')) throw new Error('A missing reason is not text.');
    element.missing = value.missing as string[];
  }
  return element;
}

function canvasElementOf(value: unknown): CanvasElement {
  const element = elementOf(value) as CanvasElement;
  if (!isRecord(value)) throw new Error('A canvas element is not an object.');
  element.visible = value.visible !== false;
  element.color = optionalText(value.color);
  if (typeof value.transparency === 'number') element.transparency = value.transparency;
  if (typeof value.failed === 'boolean') element.failed = value.failed;
  if (typeof value.rule_index === 'number') element.rule_index = value.rule_index;
  if (typeof value.rule_name === 'string') element.rule_name = value.rule_name;
  if (typeof value.specification_index === 'number') element.specification_index = value.specification_index;
  if (typeof value.specification_name === 'string') element.specification_name = value.specification_name;
  return element;
}

function ruleResultOf(value: unknown): IcsRuleResult {
  if (!isRecord(value)) throw new Error('A rule result is not an object.');
  if (!Array.isArray(value.elements)) throw new Error(`The rule ${String(value.name)} has no elements.`);
  return {
    index: number(value.index, 'index of a rule'),
    identifier: optionalText(value.identifier),
    name: text(value.name, 'name of a rule result'),
    style: styleOf(value.style) ?? null,
    applicability: applicabilityOf(value.applicability),
    matched_count: number(value.matched_count, 'matched count of a rule'),
    elements: value.elements.map(elementOf),
  };
}

function specificationResultOf(value: unknown): IdsSpecificationResult {
  if (!isRecord(value)) throw new Error('A specification result is not an object.');
  if (!Array.isArray(value.elements)) throw new Error(`The specification ${String(value.name)} has no elements.`);
  return {
    index: number(value.index, 'index of a specification'),
    identifier: optionalText(value.identifier),
    name: text(value.name, 'name of a specification result'),
    applicability: applicabilityOf(value.applicability),
    requirements: applicabilityOf(value.requirements),
    matched_count: number(value.matched_count, 'matched count of a specification'),
    passed_count: number(value.passed_count, 'passed count of a specification'),
    failed_count: number(value.failed_count, 'failed count of a specification'),
    elements: value.elements.map(elementOf),
  };
}

function legendOf(value: unknown): LegendEntry {
  if (!isRecord(value)) throw new Error('A legend entry is not an object.');
  return {
    rule_index: number(value.rule_index, 'index of a legend entry'),
    identifier: optionalText(value.identifier),
    name: text(value.name, 'name of a legend entry'),
    color: optionalText(value.color),
    transparency: typeof value.transparency === 'number' ? value.transparency : null,
    count: number(value.count, 'count of a legend entry'),
  };
}

function canvasOf(value: unknown): { start: string; show: string; fail_color?: string; elements: CanvasElement[] } {
  if (!isRecord(value)) throw new Error('The evaluation has no canvas.');
  if (!Array.isArray(value.elements)) throw new Error('The canvas of the evaluation has no elements.');
  return {
    start: text(value.start, 'start of the canvas'),
    show: text(value.show, 'show of the canvas'),
    ...(typeof value.fail_color === 'string' ? { fail_color: value.fail_color } : {}),
    elements: value.elements.map(canvasElementOf),
  };
}

/** The evaluation `infobim ics --evaluate --json` answers. */
export function icsEvaluationOf(stdout: unknown): IcsEvaluation {
  const content = cliContent(stdout);
  if (content.format !== 'ics') throw new Error('The ICS evaluation is not of format ics.');
  if (!Array.isArray(content.rules)) throw new Error('The ICS evaluation has no rules.');
  if (!Array.isArray(content.elements)) throw new Error('The ICS evaluation has no elements.');
  if (!Array.isArray(content.hidden_global_ids)) throw new Error('The ICS evaluation has no hidden GlobalIds.');
  if (!Array.isArray(content.legend)) throw new Error('The ICS evaluation has no legend.');
  const canvas = canvasOf(content.canvas);
  return {
    format: 'ics',
    path: text(content.path, 'path of the ICS evaluation'),
    title: text(content.title, 'title of the ICS evaluation'),
    scope: text(content.scope, 'scope of the ICS evaluation'),
    canvas: { start: canvas.start, show: canvas.show, elements: canvas.elements },
    rules: content.rules.map(ruleResultOf),
    elements: content.elements.map(canvasElementOf),
    hidden_global_ids: content.hidden_global_ids.map((id) => text(id, 'hidden GlobalId')),
    legend: content.legend.map(legendOf),
  };
}

/** The evaluation `infobim ids --evaluate --json` answers. */
export function idsEvaluationOf(stdout: unknown): IdsEvaluation {
  const content = cliContent(stdout);
  if (content.format !== 'ids') throw new Error('The IDS evaluation is not of format ids.');
  if (!Array.isArray(content.specifications)) throw new Error('The IDS evaluation has no specifications.');
  if (!Array.isArray(content.elements)) throw new Error('The IDS evaluation has no elements.');
  if (!Array.isArray(content.hidden_global_ids)) throw new Error('The IDS evaluation has no hidden GlobalIds.');
  const canvas = canvasOf(content.canvas);
  if (!canvas.fail_color) throw new Error('The IDS canvas has no fail color.');
  return {
    format: 'ids',
    path: text(content.path, 'path of the IDS evaluation'),
    title: text(content.title, 'title of the IDS evaluation'),
    scope: text(content.scope, 'scope of the IDS evaluation'),
    canvas: { start: canvas.start, show: canvas.show, fail_color: canvas.fail_color, elements: canvas.elements },
    specifications: content.specifications.map(specificationResultOf),
    elements: content.elements.map(canvasElementOf),
    hidden_global_ids: content.hidden_global_ids.map((id) => text(id, 'hidden GlobalId')),
  };
}

export function evaluationOf(format: SpecificationFormat, stdout: unknown): IcsEvaluation | IdsEvaluation {
  return format === 'ics' ? icsEvaluationOf(stdout) : idsEvaluationOf(stdout);
}

function choiceOf(value: unknown): FromElementChoice {
  if (!isRecord(value)) throw new Error('A from-element choice is not an object.');
  return {
    facet: text(value.facet, 'facet of a from-element choice'),
    label: text(value.label, 'label of a from-element choice'),
    ...(typeof value.name === 'string' ? { name: value.name } : {}),
    ...(value.predefinedType === null || typeof value.predefinedType === 'string' ? { predefinedType: value.predefinedType } : {}),
    ...(typeof value.propertySet === 'string' ? { propertySet: value.propertySet } : {}),
    ...(typeof value.baseName === 'string' ? { baseName: value.baseName } : {}),
    ...(value.value === null || typeof value.value === 'string' ? { value: value.value } : {}),
    ...(typeof value.system === 'string' ? { system: value.system } : {}),
    ...(typeof value.global_id === 'string' ? { global_id: value.global_id } : {}),
  };
}

/** The proposal `infobim ics --from-element` or `infobim ids --from-element` answers. */
export function fromElementOf(stdout: unknown): FromElementProposal {
  const content = cliContent(stdout);
  if (!Array.isArray(content.choices)) throw new Error('The from-element proposal has no choices.');
  return {
    global_id: text(content.global_id, 'GlobalId of the from-element proposal'),
    name: typeof content.name === 'string' ? content.name : '',
    ifc_class: text(content.ifc_class, 'IFC class of the from-element proposal'),
    storey: storeyOf(content.storey),
    model: text(content.model, 'model of the from-element proposal'),
    applicability: applicabilityOf(content.applicability),
    requirements: applicabilityOf(content.requirements),
    choices: content.choices.map(choiceOf),
  };
}

/** The JSON `--document` takes: the fields the writer reads, with no evaluation extras. */
export function documentJson(document: SpecificationDocument): string {
  if (document.format === 'ics') {
    return JSON.stringify({
      title: document.title,
      info: document.info,
      version: document.version,
      rules: document.rules.map((rule) => ({
        name: rule.name,
        ifcVersion: rule.ifcVersion,
        ...(rule.identifier ? { identifier: rule.identifier } : {}),
        ...(rule.description ? { description: rule.description } : {}),
        ...(rule.instructions ? { instructions: rule.instructions } : {}),
        applicability: rule.applicability,
        ...(rule.style ? { style: rule.style } : {}),
      })),
    });
  }
  return JSON.stringify({
    title: document.title,
    info: document.info,
    specifications: document.specifications.map((specification) => ({
      name: specification.name,
      ifcVersion: specification.ifcVersion,
      ...(specification.identifier ? { identifier: specification.identifier } : {}),
      ...(specification.description ? { description: specification.description } : {}),
      ...(specification.instructions ? { instructions: specification.instructions } : {}),
      applicability: specification.applicability,
      requirements: specification.requirements,
    })),
  });
}

/** Quote a CLI argument that may contain spaces or quotes. */
export function cliArgument(value: string): string {
  if (value.includes("'") && value.includes('"')) {
    throw new Error('A command argument cannot hold both kinds of quotes.');
  }
  if (value.includes("'")) return `"${value.replace(/"/g, '\\"')}"`;
  return `'${value}'`;
}
