import { IFC_ELEMENT_TYPES } from '@/addon/org.infobim/ddock/domain/model/ifc-element-type';
import type { EntityAction } from '@/ontobdc/shared/adapter/entity-actions';

/** Federate: a button of the bar of the tab of an IFC element, to the left of the ones of the core; it asks, and the listeners answer. */
const federate: EntityAction = {
  id: 'federate',
  // A star, as the buttons of favorites draw it: whoever does not know what federating is reads it as marking the element.
  icon: '<path d="M8 1.5 9.9 5.8 14.5 6.3 11 9.4 12 14 8 11.7 4 14 5 9.4 1.5 6.3 6.1 5.8z"/>',
  label: 'entity.action.federate',
  applies: ({ group }) => group.entityTypes.some((type) => IFC_ELEMENT_TYPES.includes(type)),
};

export default federate;
