import { IFC_ELEMENT_TYPES } from '@/addon/org.infobim/ddock/domain/model/ifc-element-type';
import { FederatedElements } from '@/addon/org.infobim/ddock/adapter/federated-elements';
import type { EntityAction } from '@/ontobdc/shared/adapter/entity-actions';

/**
 * View the federated element: a button of the bar of the tab of an IFC element that is federated (its file is in the federation
 * directory), to the left of Federate (the actions are in the order of their files, and this one's comes first). It opens the file in a 3D tab.
 */
const viewFederated: EntityAction = {
  id: 'view_federated',
  // An eye.
  icon: '<path d="M1 8s2.5-4.5 7-4.5S15 8 15 8s-2.5 4.5-7 4.5S1 8 1 8z"/><circle cx="8" cy="8" r="2"/>',
  label: 'entity.action.view_federated',
  applies: ({ group, item }) => group.entityTypes.some((type) => IFC_ELEMENT_TYPES.includes(type)) && FederatedElements.isFederated(item.id),
};

export default viewFederated;
