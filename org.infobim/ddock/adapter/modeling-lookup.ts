import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { getLocale, translate } from '@/ontobdc/shared/plugin/i18n';

const SOURCE = 'org_infobim_modeling_lookup';

type Labels = Record<string, string>;
type Facade = { name?: string; entity_iri?: string; labels?: unknown; fields?: Array<{ identifier?: string; labels?: unknown }> };
type Definition = {
  name: string;
  entity_iri: string;
  superclasses: string[];
  subclasses: string[];
  attributes: Array<{ name: string; type: string; many: boolean }>;
  predefined_types: string[];
};
type FoundKind = { identifier: string; names: Labels; definitions: Labels; ifc: Array<{ class: string; predefined: string | null }> };
type Found = { term: string; kinds: FoundKind[]; ifc_classes: string[] };
/**
 * What `infobim context --entity <term> --describe` answers: the facade published for the entity, the definition of its IFC class,
 * or, for a term that names neither, what the ontologies call it (the kinds and the IFC classes it names).
 */
type Description = { kind?: 'facade' | 'definition' | 'search'; facade?: Facade; definition?: Definition } & Partial<Found>;

/** The label in the language of the application, else in English, else the identifier. */
function labelOf(labels: unknown, fallback: string): string {
  const known = typeof labels === 'object' && labels !== null ? (labels as Labels) : {};
  return known[getLocale().toLowerCase()] ?? known.en ?? fallback;
}

const facadeText = (facade: Facade, term: string): string =>
  translate('modeling.facade', {
    name: labelOf(facade.labels, String(facade.name ?? term)),
    iri: String(facade.entity_iri ?? ''),
    fields: (facade.fields ?? []).map((field) => labelOf(field.labels, field.identifier ?? '')).join(', '),
  });

/** The definition of an IFC class, in lines: what it is a kind of, what is a kind of it, what it has, and the values of its type. A line is left out when there is nothing to say in it. */
function definitionText(definition: Definition): string {
  const none = translate('modeling.none');
  return [
    translate('modeling.definition', { name: definition.name, iri: definition.entity_iri }),
    translate('modeling.superclasses', { list: definition.superclasses.length ? definition.superclasses.join(' › ') : none }),
    translate('modeling.subclasses', { list: definition.subclasses.length ? definition.subclasses.join(', ') : none }),
    translate('modeling.attributes', {
      list: definition.attributes.length ? definition.attributes.map((attribute) => `${attribute.name}: ${attribute.type}${attribute.many ? '[]' : ''}`).join(', ') : none,
    }),
    ...(definition.predefined_types.length ? [translate('modeling.types', { list: definition.predefined_types.join(', ') })] : []),
  ].join('\n');
}

/** The kinds a term names, each with its definition and the IFC classes it is bound to, and then the IFC classes whose name has the term in it. */
function searchText(found: Found): string {
  const lines = [translate('modeling.search', { term: found.term })];
  for (const kind of found.kinds) {
    const classes = [...new Set(kind.ifc.map((bound) => (bound.predefined ? `${bound.class} (${bound.predefined})` : bound.class)))];
    const definition = labelOf(kind.definitions, '');
    lines.push(
      translate('modeling.search_kind', {
        name: labelOf(kind.names, kind.identifier),
        classes: classes.length ? classes.join(', ') : translate('modeling.none'),
      }) + (definition ? ` ${definition}` : ''),
    );
  }
  if (found.ifc_classes.length) lines.push(translate('modeling.search_classes', { list: found.ifc_classes.join(', ') }));
  return lines.join('\n');
}

/**
 * What the ontologies say about a modelling term, in the words of the screen: the facade or the definition of its IFC class, or the kinds and
 * IFC classes it names. `found` is false when it says why it could not be had.
 */
export async function describeModelingTerm(term: string): Promise<{ text: string; found: boolean }> {
  try {
    const result = await requestCommand(`infobim context --entity ${quoted(term)} --describe`, SOURCE);
    const content = (result.stdout as { content?: Description } | null)?.content;
    if (content?.kind === 'facade') return { text: facadeText(content.facade ?? {}, term), found: true };
    if (content?.kind === 'definition' && content.definition) return { text: definitionText(content.definition), found: true };
    if (content?.kind === 'search' && content.term !== undefined && content.kinds && content.ifc_classes) {
      return { text: searchText({ term: content.term, kinds: content.kinds, ifc_classes: content.ifc_classes }), found: true };
    }
    throw new Error('The answer describes nothing.');
  } catch (error) {
    return { text: translate('modeling.failed', { term, message: failureMessage(error) }), found: false };
  }
}
