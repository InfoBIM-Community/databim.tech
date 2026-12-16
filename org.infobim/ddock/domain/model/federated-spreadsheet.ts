/** An Excel workbook that is federated in the project, as `infobim project --federated-spreadsheets` lists it: its path in the container and how many entries its dictionary has. */
export type FederatedSpreadsheet = { file: string; entries: number };

/** An entry of the dictionary of a federated workbook, as `infobim project --spreadsheet-dictionary` lists it: `row` is its row in the sheet InfoBIM of the workbook, and `value` is what the federation has now (none when the element left it). */
export type DictionaryEntry = {
  row: number;
  guid: string;
  uri: string;
  ifc_class: string;
  property_set: string | null;
  property: string;
  value: string | number | null;
};
