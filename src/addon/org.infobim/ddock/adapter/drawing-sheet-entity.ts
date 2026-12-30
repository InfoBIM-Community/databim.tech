import { entityGroupsOf } from '@/ontobdc/shared/adapter/container-format';
import { quoted, requestCommand } from '@/ontobdc/shared/adapter/command-request';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import type { EntityField, EntityGroup } from '@/ontobdc/shared/domain/model/entity';
import { CONTAINER_ENTITY_COMMAND } from '@/ontobdc/shared/domain/model/container-command';
import { inspectDrawingSheet, readSheetTemplates } from '@/addon/org.infobim/ddock/adapter/drawing-sheets';
import { DRAWING_SHEET_GROUP, DRAWING_SHEET_TYPE, type DrawingSheet } from '@/addon/org.infobim/ddock/domain/model/drawing-sheet';

/**
 * The name of a sheet template, from the templates the project lists. A sheet and a template are known by the GlobalId of the
 * template, and the entity of a template is named by it too: the person knows the template by its name.
 */
async function templateNameOf(globalId: string, source: string): Promise<string | undefined> {
  try {
    return (await readSheetTemplates(source)).find((template) => template.global_id === globalId)?.name || undefined;
  } catch {
    return undefined;
  }
}

const labels = (en: string, pt: string, es: string): Record<string, string> => ({ en, 'pt-br': pt, es });

const field = (name: string, value: string, editable: boolean, names: Record<string, string>, group?: string, groupLabels?: Record<string, string>): EntityField => ({
  name,
  labels: names,
  editable,
  values: [value],
  ...(group ? { group, groupLabels } : {}),
});

/** The entity tab of a drawing sheet: number, title, discipline, revision, scale, and the title-block fields. */
export function drawingSheetGroup(sheet: DrawingSheet, templateName: string = sheet.template): EntityGroup {
  const sheetGroup = labels('Sheet', 'Prancha', 'Lámina');
  const titleBlock = labels('Title block', 'Carimbo', 'Cajetín');
  const fields: EntityField[] = [
    field('number', sheet.number, true, labels('Number', 'Número', 'Número')),
    field('title', sheet.name, true, labels('Title', 'Título', 'Título')),
    field('discipline', sheet.discipline, true, labels('Discipline', 'Disciplina', 'Disciplina')),
    field('revision', sheet.revision, true, labels('Revision', 'Revisão', 'Revisión')),
    field('scale', sheet.scale, true, labels('Scale', 'Escala', 'Escala')),
    field('paper_size', sheet.paper_size, false, labels('Paper size', 'Formato do papel', 'Tamaño del papel')),
    field('template', templateName, false, labels('Template', 'Modelo', 'Plantilla')),
    ...Object.entries(sheet.title_block).map(([tag, value]) =>
      field(tag, value, true, { en: tag, 'pt-br': tag, es: tag }, 'EPset_TitleBlock', titleBlock)),
  ];
  return {
    id: DRAWING_SHEET_GROUP,
    title: 'Drawing sheets',
    entityTypes: [DRAWING_SHEET_TYPE],
    items: [{ id: sheet.guid, name: sheet.number ? `${sheet.number} ${sheet.name}`.trim() : sheet.name, type: DRAWING_SHEET_TYPE, fields }],
    labels: sheetGroup,
  };
}

/** Inspects the sheet, puts it in the entity repository and opens its tab. */
export async function openDrawingSheet(guid: string, source: string): Promise<void> {
  const sheet = await inspectDrawingSheet(guid, source);
  const groups = [drawingSheetGroup(sheet, (await templateNameOf(sheet.template, source)) ?? sheet.template)];
  EntityRepository.getInstance().attach(groups);
  eventBus.publish('presentation.container.entity.found', source, { groups });
  eventBus.publish('presentation.main.panel.open.requested', source, {
    container: 'surface',
    id: `entity:${sheet.guid}`,
    component: 'entity',
    title: sheet.number ? `${sheet.number} ${sheet.name}`.trim() : sheet.name || sheet.guid,
  });
}

/** Inspects a sheet template as a project entity and opens its tab. There is no Federate action for it. */
export async function openSheetTemplate(globalId: string, source: string): Promise<void> {
  const result = await requestCommand(`${CONTAINER_ENTITY_COMMAND} ${quoted(globalId)} --inspect`, source);
  const groups = entityGroupsOf(result.stdout);
  if (!groups?.some((group) => group.items.some((item) => item.id === globalId))) {
    throw new Error(`The inspection did not answer with the sheet template ${globalId}.`);
  }
  const item = groups.flatMap((group) => group.items).find((candidate) => candidate.id === globalId);
  if (!item) throw new Error(`The inspection did not answer with the sheet template ${globalId}.`);
  const listed = await templateNameOf(globalId, source);
  const name = listed ?? (item.name && item.name !== globalId ? item.name : undefined);
  if (name) {
    item.name = name;
    for (const candidate of item.fields ?? []) {
      if (candidate.values.length === 1 && candidate.values[0] === globalId && /name/i.test(candidate.name)) candidate.values = [name];
    }
  }
  EntityRepository.getInstance().attach(groups);
  eventBus.publish('presentation.container.entity.found', source, { groups });
  eventBus.publish('presentation.main.panel.open.requested', source, {
    container: 'surface',
    id: `entity:${globalId}`,
    component: 'entity',
    title: name || globalId,
  });
}
