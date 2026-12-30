import { facetText } from './specification-format';
import type { FederatedElement } from '../domain/model/federated-element';
import type {
  Applicability,
  FilterCatalog,
  FromElementChoice,
  SpecificationEvaluation,
} from '../domain/model/specification';

const unique = (values: string[]): string[] => [...new Set(values.filter((value) => value.trim() !== ''))].sort((a, b) => a.localeCompare(b));

const add = (map: Map<string, Set<string>>, key: string, value: string | null | undefined): void => {
  if (!value) return;
  const known = map.get(key) ?? new Set<string>();
  known.add(value);
  map.set(key, known);
};

/** Collect the filter values the federated model, an evaluation and a from-element proposal offer. */
export function filterCatalogOf(
  federated: FederatedElement[],
  evaluation: SpecificationEvaluation | null,
  choices: FromElementChoice[] = [],
): FilterCatalog {
  const classes = unique(federated.filter((element) => element.layout === null).map((element) => element.ifc_class));
  const properties = new Map<string, Set<string>>();
  const classifications = new Map<string, Set<string>>();
  const materials = new Set<string>();
  const attributes = new Map<string, Set<string>>();

  const takeApplicability = (applicability: Applicability): void => {
    if (applicability.entity) classes.push(facetText(applicability.entity.name).replace(/^IFC/, 'Ifc'));
    for (const property of applicability.property ?? []) {
      add(properties, `${facetText(property.propertySet)}\t${facetText(property.baseName)}`, facetText(property.value) || null);
    }
    for (const classification of applicability.classification ?? []) {
      add(classifications, facetText(classification.system), facetText(classification.value) || null);
    }
    for (const material of applicability.material ?? []) {
      const value = facetText(material.value);
      if (value) materials.add(value);
    }
    for (const attribute of applicability.attribute ?? []) {
      add(attributes, facetText(attribute.name), facetText(attribute.value) || null);
    }
  };

  if (evaluation?.format === 'ics') {
    for (const rule of evaluation.rules) {
      takeApplicability(rule.applicability);
      for (const element of rule.elements) takeMatched(element.matched_values, properties, classifications, materials, attributes, classes);
    }
  }
  if (evaluation?.format === 'ids') {
    for (const specification of evaluation.specifications) {
      takeApplicability(specification.applicability);
      takeApplicability(specification.requirements);
      for (const element of specification.elements) takeMatched(element.matched_values, properties, classifications, materials, attributes, classes);
    }
  }
  for (const choice of choices) {
    if (choice.facet === 'entity' && choice.name) classes.push(choice.name.replace(/^IFC/, 'Ifc'));
    if (choice.facet === 'property' && choice.propertySet && choice.baseName) {
      add(properties, `${choice.propertySet}\t${choice.baseName}`, choice.value);
    }
    if (choice.facet === 'classification' && choice.system) add(classifications, choice.system, choice.value);
    if (choice.facet === 'material' && choice.value) materials.add(choice.value);
    if (choice.facet === 'attribute' && choice.name) add(attributes, choice.name, choice.value);
  }
  for (const element of federated) {
    if (element.phase) add(properties, 'Pset_InfoBIM_Fase\tFase', element.phase);
  }

  return {
    classes: unique(classes),
    properties: [...properties.entries()].map(([key, values]) => {
      const [propertySet, baseName] = key.split('\t');
      return { propertySet, baseName, values: unique([...values]) };
    }).sort((a, b) => `${a.propertySet}.${a.baseName}`.localeCompare(`${b.propertySet}.${b.baseName}`)),
    classifications: [...classifications.entries()].map(([system, values]) => ({ system, values: unique([...values]) }))
      .sort((a, b) => a.system.localeCompare(b.system)),
    materials: unique([...materials]),
    attributes: [...attributes.entries()].map(([name, values]) => ({ name, values: unique([...values]) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

function takeMatched(
  values: SpecificationEvaluation['elements'][number]['matched_values'],
  properties: Map<string, Set<string>>,
  classifications: Map<string, Set<string>>,
  materials: Set<string>,
  attributes: Map<string, Set<string>>,
  classes: string[],
): void {
  for (const value of values) {
    if (value.facet === 'entity' && value.name) classes.push(value.name);
    if (value.facet === 'property' && value.property_set && value.base_name) {
      add(properties, `${value.property_set}\t${value.base_name}`, value.value);
    }
    if (value.facet === 'classification' && value.system) add(classifications, value.system, value.value);
    if (value.facet === 'material' && value.value) materials.add(value.value);
    if (value.facet === 'attribute' && value.name) add(attributes, value.name, value.value);
  }
}

/** The text the table shows in the matched-value column. */
export function matchedValueText(values: SpecificationEvaluation['elements'][number]['matched_values']): string {
  const parts: string[] = [];
  for (const value of values) {
    if (value.facet === 'entity') continue;
    if (value.value) parts.push(value.value);
    else if (value.name) parts.push(value.name);
  }
  return parts.join(', ');
}
