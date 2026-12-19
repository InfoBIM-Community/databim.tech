import { confirmDialog } from '@/ontobdc/shared/adapter/confirm-dialog';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage, quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { FileView } from '@/ontobdc/shared/adapter/file-views';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { renderTable } from '@/ontobdc/shared/adapter/table';
import { getLocale, translate } from '@/ontobdc/shared/plugin/i18n';
import { readDictionary, readFederatedSpreadsheets } from '@/addon/org.infobim/ddock/adapter/federated-spreadsheets';
import { readFederatedElements } from '@/addon/org.infobim/ddock/adapter/federated-listing';
import { classLabel } from '@/addon/org.infobim/ddock/adapter/federated-tree';
import type { DictionaryEntry } from '@/addon/org.infobim/ddock/domain/model/federated-spreadsheet';
import type { FederatedElement } from '@/addon/org.infobim/ddock/domain/model/federated-element';
import '@/addon/org.infobim/ddock/domain/model/event';
import '@/addon/org.infobim/ddock/plugin/asset/dictionary.css';

const SOURCE = 'org_infobim_spreadsheet_dictionary_view';

/** The attributes of an element a dictionary can have, by the field of the table of its class and the name the IFC gives them. */
const ATTRIBUTES: Record<string, string> = { global_id: 'GlobalId', name: 'Name', tag: 'Tag' };

/** A property an entry can be of: an attribute (no property set) or a property of a property set, with the name the person sees. */
type PropertyChoice = { label: string; property: string; propertySet: string | null; unit: string | null };

type EntityField = { name: string; labels?: Record<string, string>; group?: string; values: string[]; unit?: string | null };
type EntityItem = { id: string; name: string; fields: EntityField[] };

const text = (tag: 'p' | 'label' | 'h3', content: string, className?: string): HTMLElement => {
  const node = document.createElement(tag);
  node.textContent = content;
  if (className) node.className = className;
  return node;
};

const labelOf = (field: EntityField, locale: string): string => {
  const tag = locale.toLowerCase();
  return field.labels?.[tag] ?? field.labels?.[tag.split('-')[0]] ?? field.labels?.en ?? field.name;
};

/** The properties the element has a value for: its attributes, and the properties of its property sets. */
const propertiesOf = (item: EntityItem, locale: string): PropertyChoice[] => {
  const choices: PropertyChoice[] = [];
  for (const field of item.fields) {
    if (field.group === undefined) {
      const property = ATTRIBUTES[field.name];
      if (property !== undefined) choices.push({ label: `${translate('dictionary.add.attributes')} › ${labelOf(field, locale)}`, property, propertySet: null, unit: null });
    } else if (field.values.length > 0) {
      choices.push({ label: `${field.group} › ${labelOf(field, locale)}`, property: field.name, propertySet: field.group, unit: field.unit ?? null });
    }
  }
  return choices;
};

const select = (label: string): { wrapper: HTMLElement; control: HTMLSelectElement } => {
  const wrapper = document.createElement('label');
  wrapper.className = 'dictionary-field';
  const control = document.createElement('select');
  wrapper.append(text('label', label), control);
  return { wrapper, control };
};

const fill = (control: HTMLSelectElement, options: Array<{ value: string; label: string }>): void => {
  control.replaceChildren(new Option(translate('dictionary.add.choose'), ''), ...options.map((option) => new Option(option.label, option.value)));
};

/** The units a person can choose for a value whose model gives none. */
const UNITS = ['m', 'm²', 'm³', 'mm', 'mm²', 'mm³', 'cm', 'cm²', 'cm³', 'kg', 't', 'L', 'un'];

/**
 * The field of the unit of a value: when the model has the unit it is shown and cannot be changed, else the person chooses it from the list (or none). An attribute has no unit,
 * so the field is hidden for it. `chosen()` is the unit to send: only one the person chose, as the model keeps its own.
 */
const unitField = (): { wrapper: HTMLElement; show(choice: PropertyChoice | undefined): void; chosen(): string | null } => {
  const { wrapper, control } = select(translate('dictionary.column.unit'));
  wrapper.hidden = true;
  const show = (choice: PropertyChoice | undefined): void => {
    wrapper.hidden = choice === undefined || choice.propertySet === null;
    if (choice === undefined) return;
    if (choice.unit !== null) {
      control.replaceChildren(new Option(choice.unit, choice.unit));
      control.disabled = true;
    } else {
      control.replaceChildren(new Option(translate('dictionary.unit.none'), ''), ...UNITS.map((unit) => new Option(unit, unit)));
      control.disabled = false;
    }
  };
  return { wrapper, show, chosen: () => (wrapper.hidden || control.disabled || control.value === '' ? null : control.value) };
};

/** The text of a sum: its number, as the person reads numbers, with no more than four decimals. */
const sumText = (value: number): string => value.toLocaleString(getLocale(), { maximumFractionDigits: 4 });

/** The quantities a sum can add up for the elements of a class: the properties of their sets, by set and name, that have a number for each element that has them. */
const quantitiesOf = (items: EntityItem[], locale: string): PropertyChoice[] => {
  const found = new Map<string, PropertyChoice & { numeric: boolean }>();
  for (const item of items) {
    for (const field of item.fields) {
      if (field.group === undefined || field.values.length === 0) continue;
      const key = `${field.group}\u0000${field.name}`;
      const numeric = field.values.every((value) => value.trim() !== '' && Number.isFinite(Number(value)));
      const known = found.get(key);
      found.set(key, { label: `${field.group} › ${labelOf(field, locale)}`, property: field.name, propertySet: field.group, unit: known?.unit ?? field.unit ?? null, numeric: numeric && (known?.numeric ?? true) });
    }
  }
  return [...found.values()].filter((choice) => choice.numeric).map(({ label, property, propertySet, unit }) => ({ label, property, propertySet, unit })).sort((a, b) => a.label.localeCompare(b.label));
};

/** The label of an entry for the person: the element or the expression it is about, and the property. */
const entryLabel = (entry: DictionaryEntry, names: Map<string, string>): string => {
  const subject = entry.name_pattern !== null ? `“${entry.name_pattern}”` : (names.get(entry.guid as string) ?? (entry.guid as string));
  return `${subject} · ${entry.property_set === null ? entry.property : `${entry.property_set}.${entry.property}`}`;
};

/**
 * The table of the dictionary: the row of the sheet InfoBIM, the element, its class, the property and the value, and a button on each row that removes the entry,
 * after the person confirms. The other entries keep their rows, so what Excel points to stays; the row removed is left empty in the sheet.
 */
const renderEntries = (item: string, entries: DictionaryEntry[], elements: FederatedElement[]): Node => {
  if (entries.length === 0) return text('p', translate('dictionary.empty'), 'dictionary-empty');
  const names = new Map(elements.map((element) => [element.guid, element.name?.trim() || element.guid]));
  const header = ['row', 'element', 'class', 'property', 'value', 'unit'].map((column) => translate(`dictionary.column.${column}` as 'dictionary.column.row'));
  const fragment = renderTable([
    header,
    ...entries.map((entry) => [
      String(entry.row),
      entry.name_pattern !== null ? `“${entry.name_pattern}”` : (names.get(entry.guid as string) ?? (entry.guid as string)),
      entry.ifc_class,
      entry.property_set === null ? entry.property : `${entry.property_set}.${entry.property}`,
      entry.value === null ? '' : entry.name_pattern !== null ? sumText(entry.value as number) : String(entry.value),
      entry.unit ?? '',
    ]),
  ]);
  const table = fragment.querySelector('table');
  if (!table) throw new Error('The table of the dictionary was not drawn.');
  table.querySelector('thead tr')?.append(document.createElement('th'));
  entries.forEach((entry, position) => {
    const cell = table.tBodies[0].rows[position].insertCell();
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'dictionary-remove';
    remove.textContent = '🗑';
    remove.title = translate('dictionary.remove.button');
    remove.setAttribute('aria-label', translate('dictionary.remove.button'));
    remove.addEventListener('click', () => void removeEntry(item, entry, entryLabel(entry, names), remove));
    cell.append(remove);
  });
  // A sum has the calculation that arrives at its value: a button in its first cell opens the row under it, which lists the elements it adds up.
  const columns = table.tHead?.rows[0].cells.length ?? 0;
  [...entries].reverse().forEach((entry, reversed) => {
    const row = table.tBodies[0].rows[entries.length - 1 - reversed];
    // An entry that cannot be calculated (the filter matches no element any more, an element lost the property) says why under its row, always open, and can be removed.
    if (entry.error !== null) {
      row.classList.add('dictionary-broken');
      const failure = table.tBodies[0].insertRow(row.sectionRowIndex + 1);
      failure.className = 'dictionary-failure';
      failure.insertCell().colSpan = columns;
      failure.cells[0].append(text('p', entry.error, 'dictionary-error'));
      return;
    }
    if (entry.terms === null) return;
    const detail = table.tBodies[0].insertRow(row.sectionRowIndex + 1);
    detail.className = 'dictionary-calc';
    detail.hidden = true;
    detail.insertCell().colSpan = columns;
    detail.cells[0].append(renderCalculation(entry, entry.terms));
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'dictionary-toggle';
    toggle.textContent = '▸';
    toggle.title = translate('dictionary.calc.show');
    toggle.setAttribute('aria-label', translate('dictionary.calc.show'));
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      const open = detail.hidden;
      detail.hidden = !open;
      toggle.textContent = open ? '▾' : '▸';
      toggle.title = translate(open ? 'dictionary.calc.hide' : 'dictionary.calc.show');
      toggle.setAttribute('aria-label', toggle.title);
      toggle.setAttribute('aria-expanded', String(open));
    });
    row.cells[0].prepend(toggle);
  });
  return fragment;
};

/**
 * The calculation of a sum: what it adds up in words, then each element with its value and, last, the total, which is the value of the row. The unit is the one of the
 * value, as the elements all have the quantity in it.
 */
const renderCalculation = (entry: DictionaryEntry, terms: NonNullable<DictionaryEntry['terms']>): Node => {
  const unit = entry.unit ?? '';
  const quantity = `${entry.property_set}.${entry.property}`;
  const box = document.createElement('div');
  box.append(text('p', translate('dictionary.calc.summary', { count: String(terms.length), ifcClass: entry.ifc_class, filter: entry.name_pattern ?? '', quantity }), 'dictionary-calc-summary'));
  const fragment = renderTable([
    [translate('dictionary.column.element'), translate('dictionary.column.value'), translate('dictionary.column.unit')],
    ...terms.map((term) => (term.value === null ? [term.name?.trim() || term.guid, translate('dictionary.calc.missing'), ''] : [term.name?.trim() || term.guid, sumText(term.value), unit])),
    [translate('dictionary.calc.total'), sumText(entry.value as number), unit],
  ]);
  const table = fragment.querySelector('table');
  if (!table) throw new Error('The table of the calculation was not drawn.');
  table.classList.add('dictionary-calc-table');
  table.tBodies[0].rows[terms.length].classList.add('dictionary-calc-total');
  terms.forEach((term, position) => term.value === null && table.tBodies[0].rows[position].classList.add('dictionary-calc-missing'));
  box.append(fragment);
  return box;
};

/** Removes the entry after the person confirms, and reads the tab again, so both views of the workbook show it. */
const removeEntry = async (item: string, entry: DictionaryEntry, label: string, button: HTMLButtonElement): Promise<void> => {
  const confirmed = await confirmDialog({
    title: translate('dictionary.remove.title'),
    message: translate('dictionary.remove.message', { row: String(entry.row), label }),
    confirmLabel: translate('dictionary.remove.confirm'),
    cancelLabel: translate('confirm.cancel'),
  });
  if (!confirmed) return;
  button.disabled = true;
  try {
    await requestCommand(`infobim project --spreadsheet-remove --spreadsheet-path ${quoted(item)} --row ${entry.row}`, SOURCE);
  } catch (error) {
    button.disabled = false;
    notify(translate('dictionary.remove.failed', { message: failureMessage(error) }), 'error');
    return;
  }
  notify(translate('dictionary.remove.done', { row: String(entry.row), name: item }), 'info');
  eventBus.publish('presentation.explorer.file.reload.requested', SOURCE, { item });
};

/**
 * The dictionary of a federated Excel workbook: what the federation says to the sheet InfoBIM of it, one row for each value, and the form that adds one. An entry
 * can be removed, with the button of its row, and a workbook that is not federated has only the note that says how to federate it. Adding an entry reads the tab again, so both
 * views of the workbook show it.
 */
const dictionary: FileView = {
  id: 'dictionary',
  extensions: ['xlsx'],
  label: 'spreadsheet.view.dictionary',
  render: async (item, element) => {
    const spreadsheets = await readFederatedSpreadsheets(SOURCE);
    if (!spreadsheets.some((spreadsheet) => spreadsheet.file === item)) {
      element.append(text('p', translate('dictionary.not_federated'), 'dictionary-note'));
      return;
    }
    const [entries, elements] = await Promise.all([readDictionary(item, SOURCE), readFederatedElements(SOURCE)]);
    const locale = getLocale();
    const candidates = elements.filter((candidate) => candidate.layout === null);

    const form = document.createElement('form');
    form.className = 'dictionary-form';
    const classes = select(translate('dictionary.add.class'));
    const members = select(translate('dictionary.add.element'));
    const properties = select(translate('dictionary.add.property'));
    const unit = unitField();
    const button = document.createElement('button');
    button.type = 'submit';
    button.textContent = translate('dictionary.add.button');
    button.disabled = true;
    form.append(text('h3', translate('dictionary.add.title')), classes.wrapper, members.wrapper, properties.wrapper, unit.wrapper, button);

    const byClass = new Map<string, FederatedElement[]>();
    for (const candidate of candidates) byClass.set(candidate.ifc_class, [...(byClass.get(candidate.ifc_class) ?? []), candidate]);
    fill(classes.control, [...byClass].map(([ifcClass, members]) => ({ value: ifcClass, label: classLabel(members[0], locale) })).sort((a, b) => a.label.localeCompare(b.label)));
    fill(members.control, []);
    fill(properties.control, []);

    /** The fields of the elements of each class, asked once: `--federated-entities` lists every element of the class with the properties it has a value for. */
    const fields = new Map<string, Promise<EntityItem[]>>();
    const itemsOf = (ifcClass: string): Promise<EntityItem[]> => {
      let known = fields.get(ifcClass);
      if (!known) {
        known = requestCommand(`infobim project --federated-entities --ifc-class ${quoted(ifcClass)}`, SOURCE).then((result) => {
          const items = (result.stdout as unknown as { content?: { group?: { items?: EntityItem[] } } }).content?.group?.items;
          if (!Array.isArray(items)) throw new Error('The listing of the elements of the class carries no elements.');
          return items;
        });
        fields.set(ifcClass, known);
      }
      return known;
    };
    const choices = new Map<string, PropertyChoice>();
    const update = (): void => {
      button.disabled = classes.control.value === '' || members.control.value === '' || properties.control.value === '';
    };
    const failed = (message: string): void => notify(translate('dictionary.add.failed', { message }), 'error');

    classes.control.addEventListener('change', () => {
      fill(properties.control, []);
      choices.clear();
      unit.show(undefined);
      const ifcClass = classes.control.value;
      fill(members.control, ifcClass === '' ? [] : (byClass.get(ifcClass) ?? []).map((member) => ({ value: member.guid, label: member.name?.trim() || member.guid })).sort((a, b) => a.label.localeCompare(b.label)));
      update();
    });
    members.control.addEventListener('change', () => {
      choices.clear();
      unit.show(undefined);
      fill(properties.control, []);
      update();
      if (members.control.value === '') return;
      const guid = members.control.value;
      void itemsOf(classes.control.value).then((items) => {
        // The person may have chosen another element while the class was being read.
        if (members.control.value !== guid) return;
        const found = items.find((candidate) => candidate.id === guid);
        if (!found) throw new Error(`The element ${guid} is not in the listing of its class.`);
        const options = propertiesOf(found, locale);
        options.forEach((option, index) => choices.set(String(index), option));
        fill(properties.control, options.map((option, index) => ({ value: String(index), label: option.label })));
        update();
      }).catch((error: unknown) => failed(failureMessage(error)));
    });
    properties.control.addEventListener('change', () => {
      unit.show(choices.get(properties.control.value));
      update();
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const choice = choices.get(properties.control.value);
      if (!choice) return;
      button.disabled = true;
      button.textContent = translate('dictionary.add.running');
      const set = choice.propertySet === null ? '' : ` --property-set ${quoted(choice.propertySet)}`;
      const chosen = unit.chosen();
      const given = chosen === null ? '' : ` --unit ${quoted(chosen)}`;
      requestCommand(`infobim project --spreadsheet-entry --spreadsheet-path ${quoted(item)} --guid ${quoted(members.control.value)} --property ${quoted(choice.property)}${set}${given}`, SOURCE)
        .then((result) => {
          const row = (result.stdout as unknown as { content?: { row?: number } }).content?.row;
          notify(translate('dictionary.add.done', { row: String(row ?? ''), name: item }), 'info');
          eventBus.publish('presentation.explorer.file.reload.requested', SOURCE, { item });
        })
        .catch((error: unknown) => {
          failed(failureMessage(error));
          button.textContent = translate('dictionary.add.button');
          update();
        });
    });

    const sumForm = document.createElement('form');
    sumForm.className = 'dictionary-form';
    const sumClasses = select(translate('dictionary.add.class'));
    const sumPatternWrapper = document.createElement('label');
    sumPatternWrapper.className = 'dictionary-field';
    const sumPattern = document.createElement('input');
    sumPattern.type = 'text';
    sumPattern.placeholder = 'PCE*';
    sumPattern.spellcheck = false;
    sumPatternWrapper.append(text('label', translate('dictionary.sum.pattern')), sumPattern);
    const sumQuantities = select(translate('dictionary.sum.quantity'));
    const sumUnit = unitField();
    const sumButton = document.createElement('button');
    sumButton.type = 'submit';
    sumButton.textContent = translate('dictionary.add.button');
    sumButton.disabled = true;
    sumForm.append(text('h3', translate('dictionary.sum.title')), sumClasses.wrapper, sumPatternWrapper, sumQuantities.wrapper, sumUnit.wrapper, sumButton, text('p', translate('dictionary.sum.tip'), 'dictionary-tip'));
    fill(sumClasses.control, [...byClass].map(([ifcClass, members]) => ({ value: ifcClass, label: classLabel(members[0], locale) })).sort((a, b) => a.label.localeCompare(b.label)));
    fill(sumQuantities.control, []);
    const sumChoices = new Map<string, PropertyChoice>();
    const updateSum = (): void => {
      sumButton.disabled = sumClasses.control.value === '' || sumPattern.value.trim() === '' || sumQuantities.control.value === '';
    };
    /** Shows a note in the place of the quantities, which the person cannot choose: the ones of the class are being read, or it has none. */
    const sumQuantitiesNote = (note: string): void => {
      sumQuantities.control.replaceChildren(Object.assign(new Option(note, ''), { selected: true }));
      sumQuantities.control.disabled = true;
    };
    sumClasses.control.addEventListener('change', () => {
      sumChoices.clear();
      sumUnit.show(undefined);
      fill(sumQuantities.control, []);
      sumQuantities.control.disabled = false;
      updateSum();
      const ifcClass = sumClasses.control.value;
      if (ifcClass === '') return;
      sumQuantitiesNote(translate('dictionary.sum.loading'));
      void itemsOf(ifcClass).then((items) => {
        // The person may have chosen another class while this one was being read.
        if (sumClasses.control.value !== ifcClass) return;
        const options = quantitiesOf(items, locale);
        if (options.length === 0) {
          sumQuantitiesNote(translate('dictionary.sum.none'));
          return;
        }
        options.forEach((option, index) => sumChoices.set(String(index), option));
        sumQuantities.control.disabled = false;
        fill(sumQuantities.control, options.map((option, index) => ({ value: String(index), label: option.label })));
        updateSum();
      }).catch((error: unknown) => {
        if (sumClasses.control.value === ifcClass) sumQuantitiesNote(translate('dictionary.sum.none'));
        failed(failureMessage(error));
      });
    });
    sumPattern.addEventListener('input', updateSum);
    sumQuantities.control.addEventListener('change', () => {
      sumUnit.show(sumChoices.get(sumQuantities.control.value));
      updateSum();
    });
    sumForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const choice = sumChoices.get(sumQuantities.control.value);
      if (!choice || choice.propertySet === null) return;
      sumButton.disabled = true;
      sumButton.textContent = translate('dictionary.add.running');
      const chosen = sumUnit.chosen();
      const given = chosen === null ? '' : ` --unit ${quoted(chosen)}`;
      requestCommand(`infobim project --spreadsheet-sum --spreadsheet-path ${quoted(item)} --ifc-class ${quoted(sumClasses.control.value)} --name-pattern ${quoted(sumPattern.value.trim())} --property ${quoted(choice.property)} --property-set ${quoted(choice.propertySet)}${given}`, SOURCE)
        .then((result) => {
          const content = (result.stdout as unknown as { content?: { row?: number; value?: number } }).content;
          notify(translate('dictionary.sum.done', { row: String(content?.row ?? ''), name: item, value: sumText(content?.value ?? 0) }), 'info');
          eventBus.publish('presentation.explorer.file.reload.requested', SOURCE, { item });
        })
        .catch((error: unknown) => {
          failed(failureMessage(error));
          sumButton.textContent = translate('dictionary.add.button');
          updateSum();
        });
    });

    element.append(
      text('p', translate('dictionary.note'), 'dictionary-note'),
      candidates.length === 0 ? text('p', translate('dictionary.add.none'), 'dictionary-empty') : form,
      ...(candidates.length === 0 ? [] : [sumForm]),
      renderEntries(item, entries, elements),
    );
  },
};

export default dictionary;
