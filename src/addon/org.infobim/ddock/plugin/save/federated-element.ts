import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { EntitySaver } from '@/ontobdc/shared/domain/model/entity-saver';
import { readFederatedGroup } from '@/addon/org.infobim/ddock/adapter/federated-group';
import { federatedClassOf, federatedElementPath } from '@/addon/org.infobim/ddock/domain/model/federated-element';

/**
 * Saves an element of a table of the federated elements of a class in the file of the federation that holds it
 * (`infobim ifc --guid <GlobalId> --ifc-model-path <file> --update '<changes>'`), which is where the federation keeps it, and reads the
 * group again so the table shows what was saved.
 */
export const saver: EntitySaver = {
  handles: (group) => federatedClassOf(group.id) !== null,

  async save(id, changes): Promise<void> {
    // A key with a dot is a property of a set (`Set.Property`, the key of the column); the others are attributes of the element.
    const attributes: Record<string, string> = {};
    const sets = new Map<string, Record<string, string>>();
    for (const [key, value] of Object.entries(changes)) {
      const dot = key.indexOf('.');
      if (dot < 0) {
        attributes[key] = value;
        continue;
      }
      const setName = key.slice(0, dot);
      sets.set(setName, { ...sets.get(setName), [key.slice(dot + 1)]: value });
    }
    const path = quoted(federatedElementPath(id));
    // The command parser has no escape syntax: the JSON goes inside single quotes, so an apostrophe is written as its JSON escape.
    const json = (source: Record<string, string>): string => JSON.stringify(source).replaceAll("'", '\\u0027');
    if (Object.keys(attributes).length > 0) {
      await requestCommand(`infobim ifc --guid ${quoted(id)} --ifc-model-path ${path} --update '${json(attributes)}'`, 'org_infobim_federated_element_save');
    }
    // One set is changed by each call of the command.
    for (const [setName, properties] of sets) {
      await requestCommand(`infobim ifc --guid ${quoted(id)} --ifc-model-path ${path} --pset ${quoted(setName)} --update '${json(properties)}'`, 'org_infobim_federated_element_save');
    }
  },

  async refresh(id, source): Promise<void> {
    const found = EntityRepository.getInstance().find(id);
    const ifcClass = found ? federatedClassOf(found.group.id) : null;
    if (ifcClass === null) throw new Error(`The element ${id} is not in a table of the federation.`);
    await readFederatedGroup(ifcClass, source);
  },
};
