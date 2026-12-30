import { ANNOTATION_ENTITY_TYPE } from '@/addon/org.ontobdc.annotation/ddock/adapter/annotation-dataset';
import geometryOverlay from '@/addon/org.ontobdc.annotation/ddock/plugin/visualization/GeometryOverlay';
import { documentLink } from '@/ontobdc/shared/adapter/document-link';
import { nameIn } from '@/ontobdc/shared/adapter/facade-labels';
import type { RelatedEntityPresenter } from '@/ontobdc/shared/domain/model/related-entity';
import { getLocale } from '@/ontobdc/shared/plugin/i18n';

/** What an annotation shows under its title, in this order, by the fields of its facade. */
const FIELDS = ['text', 'source_document', 'geometry'] as const;

/**
 * An annotation related to an entity: its description, the document it was made on and its geometry over that document, as
 * its own tab draws it.
 */
export const presenter: RelatedEntityPresenter = {
  entityType: ANNOTATION_ENTITY_TYPE,

  present(annotation) {
    const disposers: Array<() => void> = [];
    const element = document.createElement('dl');
    element.className = 'entity-fields';
    for (const name of FIELDS) {
      const field = annotation.fields.find((candidate) => candidate.name === name);
      if (!field) throw new Error(`The annotation ${annotation.id} has no field ${name}.`);
      const term = document.createElement('dt');
      term.textContent = nameIn(field.labels, getLocale()) ?? name;
      const detail = document.createElement('dd');
      const value = field.values[0];
      if (value === undefined) {
        detail.className = 'entity-empty';
        detail.textContent = '-';
      } else if (name === 'source_document') {
        detail.append(documentLink(value) ?? value);
      } else if (name === 'geometry') {
        const view = geometryOverlay({ values: field.values, accepts: { mime_types: [], extensions: [] }, entityId: annotation.id });
        disposers.push(view.dispose);
        detail.append(view.element);
      } else {
        detail.textContent = value;
      }
      element.append(term, detail);
    }
    return { element, dispose: () => disposers.forEach((dispose) => dispose()) };
  },
};
