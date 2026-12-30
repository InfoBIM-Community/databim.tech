import { translate } from '@/ontobdc/shared/plugin/i18n';
import { DISCIPLINES } from '@/addon/org.infobim/ddock/domain/model/discipline';
import type { DrawingSheetDraft } from '@/addon/org.infobim/ddock/domain/model/drawing-sheet';
import type { MessageKey } from '@/ontobdc/shared/plugin/i18n';

const DISCIPLINE_LABEL: Record<(typeof DISCIPLINES)[number], MessageKey> = {
  Architectural: 'drawing.discipline.architectural',
  Facade: 'drawing.discipline.facade',
  Structural: 'drawing.discipline.structural',
  MEP: 'drawing.discipline.mep',
  Mechanical: 'drawing.discipline.mechanical',
  Electrical: 'drawing.discipline.electrical',
  Plumbing: 'drawing.discipline.plumbing',
  Lighting: 'drawing.discipline.lighting',
  FireLifeSafety: 'drawing.discipline.fire',
  Masterplan: 'drawing.discipline.masterplan',
  Civil: 'drawing.discipline.civil',
};

/**
 * Asks for the number, title, discipline, revision and scale of a new sheet.
 * The create command requires every one of them. Answers null when the person cancels.
 */
export function askDrawingSheetDraft(templateName: string): Promise<DrawingSheetDraft | null> {
  return new Promise<DrawingSheetDraft | null>((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'confirm-dialog';
    dialog.setAttribute('aria-label', translate('drawing_sheet.new.title'));
    const form = document.createElement('form');
    form.method = 'dialog';

    const title = document.createElement('h2');
    title.textContent = translate('drawing_sheet.new.title');
    const name = document.createElement('p');
    name.textContent = templateName;

    const labelled = (text: string, control: HTMLElement): HTMLLabelElement => {
      const label = document.createElement('label');
      label.style.display = 'grid';
      label.style.gap = '4px';
      label.append(text, control);
      return label;
    };
    const input = (label: string, value: string): HTMLInputElement => {
      const control = document.createElement('input');
      control.type = 'text';
      control.className = 'entity-editor';
      control.value = value;
      control.setAttribute('aria-label', label);
      control.dataset.field = label;
      return control;
    };

    const number = input(translate('drawing_sheet.field.number'), '');
    const sheetTitle = input(translate('drawing_sheet.field.title'), '');
    const discipline = document.createElement('select');
    discipline.className = 'entity-editor';
    discipline.setAttribute('aria-label', translate('drawing_sheet.field.discipline'));
    const none = document.createElement('option');
    none.value = '';
    none.textContent = translate('drawing_sheet.field.disciplineChoose');
    discipline.append(none);
    for (const each of DISCIPLINES) {
      const option = document.createElement('option');
      option.value = each;
      option.textContent = translate(DISCIPLINE_LABEL[each]);
      discipline.append(option);
    }
    const revision = input(translate('drawing_sheet.field.revision'), '');
    const scale = input(translate('drawing_sheet.field.scale'), '');
    scale.placeholder = '1:100';

    const error = document.createElement('p');
    error.className = 'tree-empty';
    error.setAttribute('role', 'alert');
    error.hidden = true;

    const actions = document.createElement('div');
    actions.className = 'confirm-dialog-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'confirm-dialog-cancel';
    cancel.textContent = translate('confirm.cancel');
    const confirm = document.createElement('button');
    confirm.type = 'submit';
    confirm.className = 'confirm-dialog-confirm';
    confirm.textContent = translate('federated.new.create');
    actions.append(cancel, confirm);

    form.append(
      title,
      name,
      labelled(translate('drawing_sheet.field.number'), number),
      labelled(translate('drawing_sheet.field.title'), sheetTitle),
      labelled(translate('drawing_sheet.field.discipline'), discipline),
      labelled(translate('drawing_sheet.field.revision'), revision),
      labelled(translate('drawing_sheet.field.scale'), scale),
      error,
      actions,
    );
    dialog.append(form);

    let answer: DrawingSheetDraft | null = null;
    const refuse = (event: Event, message: string, control: HTMLElement): void => {
      event.preventDefault();
      error.textContent = message;
      error.hidden = false;
      control.focus();
    };
    form.addEventListener('submit', (event) => {
      const draft: DrawingSheetDraft = {
        number: number.value.trim(),
        title: sheetTitle.value.trim(),
        discipline: discipline.value.trim(),
        revision: revision.value.trim(),
        scale: scale.value.trim(),
      };
      if (!draft.number) return refuse(event, translate('drawing_sheet.field.required', { field: translate('drawing_sheet.field.number') }), number);
      if (!draft.title) return refuse(event, translate('drawing_sheet.field.required', { field: translate('drawing_sheet.field.title') }), sheetTitle);
      if (!draft.discipline) return refuse(event, translate('drawing_sheet.field.disciplineInvalid'), discipline);
      if (!draft.revision) return refuse(event, translate('drawing_sheet.field.required', { field: translate('drawing_sheet.field.revision') }), revision);
      if (!draft.scale) return refuse(event, translate('drawing_sheet.field.required', { field: translate('drawing_sheet.field.scale') }), scale);
      answer = draft;
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(answer);
    });
    cancel.addEventListener('click', () => dialog.close());

    document.body.append(dialog);
    dialog.showModal();
    number.focus();
  });
}
