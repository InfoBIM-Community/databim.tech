import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { EntityItem } from '@/ontobdc/shared/domain/model/entity';
import type { EntitySaver } from '@/ontobdc/shared/domain/model/entity-saver';
import { federatedClassOf } from '@/addon/org.infobim/ddock/domain/model/federated-element';
import { IfcElementInspectionStateTransitionHandler } from '@/addon/org.infobim/ddock/plugin/machine/ifc_element_inspection/machine';
import { IfcElementSaveStateTransitionHandler } from '@/addon/org.infobim/ddock/plugin/machine/ifc_element_save/machine';

const IFC_ELEMENT = 'IfcElement';
const IFC_PROJECT = 'IfcProject';

/**
 * Whether the item is the IfcProject as its information shows it, with its IFC class, attributes and property sets, and not as the Database lists it:
 * the Database saves its own entity, and what it shows of the IfcProject is the container's to save.
 */
const isInformation = (item: EntityItem): boolean => item.type === IFC_PROJECT && item.fields.some((field) => field.name === 'ifc_class');

/**
 * Saves an IfcElement through the save machine (its fields, then its property sets and quantity sets), and reads it again
 * through the inspection machine, which gives it back with its property sets, as the tab shows it. The information of the project, the IfcProject with its
 * attributes and property sets, is saved the same way: InfoBIM keeps them in the project, not in an IFC model.
 */
export const saver: EntitySaver = {
  handles: (group, item) => (item.type === IFC_ELEMENT && federatedClassOf(group.id) === null) || isInformation(item),

  async save(id, changes): Promise<void> {
    await new IfcElementSaveStateTransitionHandler({ id, changes }).execute();
  },

  async refresh(id): Promise<void> {
    const found = EntityRepository.getInstance().find(id);
    if (!found) throw new Error(`The element ${id} is not in the repository of entities.`);
    await new IfcElementInspectionStateTransitionHandler({ item: found.group.id, globalId: id }).execute();
  },
};
