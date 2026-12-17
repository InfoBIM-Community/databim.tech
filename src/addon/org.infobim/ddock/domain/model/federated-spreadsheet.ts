/** An Excel workbook that is federated in the project, as `infobim project --federated-spreadsheets` lists it: its path in the container and how many entries its dictionary has. */
export type FederatedSpreadsheet = { file: string; entries: number };

/**
 * An entry of the dictionary of a federated workbook, as `infobim project --spreadsheet-dictionary` lists it: `row` is its row in the sheet InfoBIM of the workbook, and
 * `value` is what the federation has now (none when the element left it). An entry is the value of a property of an element (`guid` and `uri` say which) or a sum:
 * `name_pattern` is the regular expression of the names of the elements of the class that are added up, and the entry has no element (`guid` and `uri` are none).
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
};
