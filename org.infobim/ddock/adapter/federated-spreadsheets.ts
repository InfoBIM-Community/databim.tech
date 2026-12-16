import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import type { DictionaryEntry, FederatedSpreadsheet } from '@/addon/org.infobim/ddock/domain/model/federated-spreadsheet';

/**
 * The Excel workbooks that are federated in the project, as `infobim project --federated-spreadsheets` lists them now, for `source` to be the one that asked.
 *
 * Raises:
 *   Error: the command failed, or its answer carries no list of workbooks.
 */
export async function readFederatedSpreadsheets(source: string): Promise<FederatedSpreadsheet[]> {
  const result = await requestCommand('infobim project --federated-spreadsheets', source);
  const spreadsheets = (result.stdout as unknown as { content?: { spreadsheets?: FederatedSpreadsheet[] } }).content?.spreadsheets;
  if (!Array.isArray(spreadsheets)) throw new Error('The listing of the federated spreadsheets carries no spreadsheets.');
  return spreadsheets;
}

/**
 * The dictionary of the federated workbook with this path in the container, as `infobim project --spreadsheet-dictionary` lists it now.
 *
 * Raises:
 *   Error: the command failed (the workbook is not federated, for one), or its answer carries no entries.
 */
export async function readDictionary(file: string, source: string): Promise<DictionaryEntry[]> {
  const result = await requestCommand(`infobim project --spreadsheet-dictionary --spreadsheet-path ${quoted(file)}`, source);
  const entries = (result.stdout as unknown as { content?: { entries?: DictionaryEntry[] } }).content?.entries;
  if (!Array.isArray(entries)) throw new Error('The dictionary of the spreadsheet carries no entries.');
  return entries;
}
