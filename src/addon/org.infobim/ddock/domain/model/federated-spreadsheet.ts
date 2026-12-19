/** An Excel workbook that is federated in the project, as `infobim project --federated-spreadsheets` lists it: its path in the container and how many entries its dictionary has. */
export type FederatedSpreadsheet = { file: string; entries: number };

/**
 * An entry of the dictionary of a federated workbook, as `infobim project --spreadsheet-dictionary` lists it: `row` is its row in the sheet InfoBIM of the workbook, and
 * `value` is what the federation has now (none when the element left it). An entry is the value of a property of an element (`guid` and `uri` say which) or a sum:
 * `name_pattern` is the filter of the names (`*` for any text, whatever the case) of the elements of the class that are added up, and the entry has no element (`guid` and `uri` are none).
 */
export type DictionaryEntry = {
  row: number;
  guid: string | null;
  uri: string | null;
  ifc_class: string;
  property_set: string | null;
  property: string;
  name_pattern: string | null;
  value: string | number | null;
  /** The symbol of the unit the value is in (`m²`, `kg`…), or none when it has none. */
  unit: string | null;
  /** What a sum adds up, which is its calculation: each element with its value (none when it does not have the quantity, which adds nothing), in the order of their names; none for the entry of an element. */
  terms: Array<{ guid: string; name: string | null; value: number | null }> | null;
  /** Why the entry cannot be calculated (no element matches its filter, an element lost its property); none when it can. */
  error: string | null;
};
