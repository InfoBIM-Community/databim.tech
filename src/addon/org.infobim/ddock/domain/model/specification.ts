/** ICS paints matched elements; IDS checks that applicable elements carry required data. */
export type SpecificationFormat = 'ics' | 'ids';

/** A file listed by `infobim ics --list` or `infobim ids --list`. */
export type SpecificationFile = {
  path: string;
  name: string;
  title: string;
  rule_count: number;
  valid: boolean;
  format: SpecificationFormat;
  error: string | null;
};

/** An IDS value: a simple string, or a restriction the editor keeps as it was read. */
export type FacetValue = string | { simpleValue: string } | { restriction: Record<string, unknown> };

export type EntityFacet = { name: FacetValue; predefinedType?: FacetValue };
export type PartOfFacet = { entity: EntityFacet; relation?: string };
export type ClassificationFacet = { system: FacetValue; value?: FacetValue };
export type AttributeFacet = { name: FacetValue; value?: FacetValue };
export type PropertyFacet = {
  propertySet: FacetValue;
  baseName: FacetValue;
  value?: FacetValue;
  dataType?: string;
  cardinality?: string;
};
export type MaterialFacet = { value?: FacetValue; cardinality?: string };

/** Applicability (and IDS requirements) as the CLI document uses them. */
export type Applicability = {
  entity?: EntityFacet;
  partOf?: PartOfFacet[];
  classification?: ClassificationFacet[];
  attribute?: AttributeFacet[];
  property?: PropertyFacet[];
  material?: MaterialFacet[];
};

export type IcsStyle = { color?: string; transparency?: number };

export type IcsRule = {
  name: string;
  ifcVersion: string[];
  identifier?: string;
  description?: string;
  instructions?: string;
  applicability: Applicability;
  style?: IcsStyle;
};

export type IdsSpecification = {
  name: string;
  ifcVersion: string[];
  identifier?: string;
  description?: string;
  instructions?: string;
  applicability: Applicability;
  requirements: Applicability;
};

export type IcsDocument = {
  format: 'ics';
  version: string;
  info: Record<string, string>;
  title: string;
  rules: IcsRule[];
};

export type IdsDocument = {
  format: 'ids';
  info: Record<string, string>;
  title: string;
  specifications: IdsSpecification[];
};

export type SpecificationDocument = IcsDocument | IdsDocument;

export type StoreyRef = { global_id: string | null; name: string | null };

export type MatchedValue = {
  facet: string;
  name?: string | null;
  predefined_type?: string | null;
  property_set?: string | null;
  base_name?: string | null;
  value?: string | null;
  system?: string | null;
  ifc_class?: string | null;
  global_id?: string | null;
};

/** One element a rule or a specification caught, as the table shows it. */
export type SpecificationElement = {
  global_id: string;
  name: string;
  ifc_class: string;
  storey: StoreyRef | null;
  model: string;
  matched_values: MatchedValue[];
  passed?: boolean;
  missing?: string[];
};

export type CanvasElement = SpecificationElement & {
  visible: boolean;
  color: string | null;
  transparency?: number | null;
  failed?: boolean;
  rule_index?: number;
  rule_name?: string;
  specification_index?: number;
  specification_name?: string;
};

export type IcsRuleResult = {
  index: number;
  identifier: string | null;
  name: string;
  style: IcsStyle | null;
  applicability: Applicability;
  matched_count: number;
  elements: SpecificationElement[];
};

export type IdsSpecificationResult = {
  index: number;
  identifier: string | null;
  name: string;
  applicability: Applicability;
  requirements: Applicability;
  matched_count: number;
  passed_count: number;
  failed_count: number;
  elements: SpecificationElement[];
};

export type LegendEntry = {
  rule_index: number;
  identifier: string | null;
  name: string;
  color: string | null;
  transparency: number | null;
  count: number;
};

export type IcsEvaluation = {
  format: 'ics';
  path: string;
  title: string;
  scope: string;
  canvas: { start: string; show: string; elements: CanvasElement[] };
  rules: IcsRuleResult[];
  elements: CanvasElement[];
  hidden_global_ids: string[];
  legend: LegendEntry[];
};

export type IdsEvaluation = {
  format: 'ids';
  path: string;
  title: string;
  scope: string;
  canvas: { start: string; show: string; fail_color: string; elements: CanvasElement[] };
  specifications: IdsSpecificationResult[];
  elements: CanvasElement[];
  hidden_global_ids: string[];
};

export type SpecificationEvaluation = IcsEvaluation | IdsEvaluation;

export type FromElementChoice = {
  facet: string;
  label: string;
  name?: string;
  predefinedType?: string | null;
  propertySet?: string;
  baseName?: string;
  value?: string | null;
  system?: string;
  global_id?: string;
};

export type FromElementProposal = {
  global_id: string;
  name: string;
  ifc_class: string;
  storey: StoreyRef | null;
  model: string;
  applicability: Applicability;
  requirements: Applicability;
  choices: FromElementChoice[];
};

/** Values the federated model offers for the filter dropdowns. */
export type FilterCatalog = {
  classes: string[];
  properties: Array<{ propertySet: string; baseName: string; values: string[] }>;
  classifications: Array<{ system: string; values: string[] }>;
  materials: string[];
  attributes: Array<{ name: string; values: string[] }>;
};

export const IFC_VERSIONS = ['IFC2X3', 'IFC4', 'IFC4X3_ADD2'] as const;
export const IDS_FAIL_COLOR = '#D32F2F';
export const PREVIEW_DEBOUNCE_MS = 400;
export const TABLE_PAGE = 50;

export const specificationFormatOf = (path: string): SpecificationFormat => {
  const lower = path.toLowerCase();
  if (lower.endsWith('.icsx')) return 'ics';
  if (lower.endsWith('.ids')) return 'ids';
  throw new Error(`${path} is neither an ICS nor an IDS file.`);
};

export const previewPathOf = (format: SpecificationFormat): string =>
  format === 'ics' ? '.__infobim__/cache/rule-editor-preview.icsx' : '.__infobim__/cache/rule-editor-preview.ids';
