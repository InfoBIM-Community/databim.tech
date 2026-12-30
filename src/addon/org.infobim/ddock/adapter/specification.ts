import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import {
  cliArgument,
  documentJson,
  documentOf,
  evaluationOf,
  fromElementOf,
  specificationFilesOf,
} from '@/addon/org.infobim/ddock/adapter/specification-format';
import type {
  FromElementProposal,
  SpecificationDocument,
  SpecificationEvaluation,
  SpecificationFile,
  SpecificationFormat,
} from '@/addon/org.infobim/ddock/domain/model/specification';

const commandOf = (format: SpecificationFormat): string => (format === 'ics' ? 'infobim ics' : 'infobim ids');

/** The ICS or IDS files of the project, as `--list` answers them now. */
export async function listSpecifications(format: SpecificationFormat, source: string): Promise<SpecificationFile[]> {
  const result = await requestCommand(`${commandOf(format)} --list`, source);
  return specificationFilesOf(result.stdout, format);
}

/** The document of one ICS or IDS file. */
export async function inspectSpecification(format: SpecificationFormat, path: string, source: string): Promise<SpecificationDocument> {
  const result = await requestCommand(`${commandOf(format)} --inspect ${quoted(path)}`, source);
  return documentOf(format, result.stdout);
}

export type EvaluationScope = { federated: true } | { federated: false; model: string };

/** Evaluate an ICS or IDS file against the federation or one IFC model. */
export async function evaluateSpecification(
  format: SpecificationFormat,
  path: string,
  scope: EvaluationScope,
  source: string,
): Promise<SpecificationEvaluation> {
  const where = scope.federated ? '--federated' : `--ifc-model-path ${quoted(scope.model)}`;
  const result = await requestCommand(`${commandOf(format)} --evaluate ${quoted(path)} ${where} --json`, source);
  return evaluationOf(format, result.stdout);
}

/** Write a new ICS or IDS file from a document. */
export async function createSpecification(
  format: SpecificationFormat,
  path: string,
  document: SpecificationDocument,
  source: string,
): Promise<SpecificationDocument> {
  const result = await requestCommand(
    `${commandOf(format)} --create ${quoted(path)} --document ${cliArgument(documentJson(document))}`,
    source,
  );
  return documentOf(format, result.stdout);
}

/** Replace an ICS or IDS file with a document. */
export async function updateSpecification(
  format: SpecificationFormat,
  path: string,
  document: SpecificationDocument,
  source: string,
): Promise<SpecificationDocument> {
  const result = await requestCommand(
    `${commandOf(format)} --update ${quoted(path)} --document ${cliArgument(documentJson(document))}`,
    source,
  );
  return documentOf(format, result.stdout);
}

/** Propose applicability (and IDS requirements) from one element. */
export async function proposeFromElement(
  format: SpecificationFormat,
  guid: string,
  source: string,
  model?: string,
): Promise<FromElementProposal> {
  const where = model ? ` --ifc-model-path ${quoted(model)}` : '';
  const result = await requestCommand(`${commandOf(format)} --from-element --guid ${quoted(guid)}${where}`, source);
  return fromElementOf(result.stdout);
}

/**
 * Write `document` to `path` for a live preview: update when the file is already there, create it otherwise.
 * The preview path is under the project cache, which `--list` skips.
 */
export async function writePreviewDocument(
  format: SpecificationFormat,
  path: string,
  document: SpecificationDocument,
  source: string,
  exists: boolean,
): Promise<void> {
  if (exists) await updateSpecification(format, path, document, source);
  else await createSpecification(format, path, document, source);
}
