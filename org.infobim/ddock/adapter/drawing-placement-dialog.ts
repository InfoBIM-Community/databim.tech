import { translate } from '@/ontobdc/shared/plugin/i18n';
import type { FederatedStorey } from '@/addon/org.infobim/ddock/adapter/federated-storeys';
import type { PaperKind } from '@/addon/org.infobim/ddock/adapter/paper-drawing';

/**
 * Where and how a drawing on paper is placed in the federation: the storey (its GlobalId), the page of a PDF (1 for an image), the
 * denominator of the scale it was drawn at (`1:<denominator>`) and, for an image, the resolution (dots per inch) that gives its pixels a size on paper.
 */
export type DrawingPlacement = { storey: string; page: number; denominator: number; dpi: number | null };

export type DrawingPlacementQuestion = {
  file: string;
  kind: PaperKind;
  /** How many pages the PDF has; the pages of an image are one. */
  pages: number;
  storeys: FederatedStorey[];
};

const SCALE_PATTERN = /^1:([1-9][0-9]*)$/;
const NUMBER_PATTERN = /^[1-9][0-9]*$/;

/**
 * Asks the person where the drawing goes, in a modal over the page with the name of the file and the boxes of the form (the storey, the page of a
 * PDF, the scale and, for an image, its resolution) and the buttons Confirm and Cancel. What is not valid is told in the modal and the modal stays. It
 * answers the placement when the person confirms, and null when they cancel, press Escape or close the modal in any other way. The modal is removed once answered.
 */
export function askDrawingPlacement(question: DrawingPlacementQuestion): Promise<DrawingPlacement | null> {
  return new Promise<DrawingPlacement | null>((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'confirm-dialog';
    dialog.setAttribute('aria-label', translate('drawing.add.form.title'));
    const form = document.createElement('form');
    form.method = 'dialog';

    const title = document.createElement('h2');
    title.textContent = translate('drawing.add.form.title');
    const name = document.createElement('p');
    name.textContent = question.file;

    const labelled = (text: string, control: HTMLElement): HTMLLabelElement => {
      const label = document.createElement('label');
      label.style.display = 'grid';
      label.style.gap = '4px';
      label.append(text, control);
      return label;
    };
    const field = (label: string, value: string, placeholder: string): HTMLInputElement => {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'entity-editor';
      input.value = value;
      input.placeholder = placeholder;
      input.setAttribute('aria-label', label);
      return input;
    };

    const storey = document.createElement('select');
    storey.className = 'entity-editor';
    storey.setAttribute('aria-label', translate('drawing.add.form.storey'));
    const none = document.createElement('option');
    none.value = '';
    none.textContent = translate('drawing.add.form.storeyChoose');
    storey.append(none);
    for (const each of question.storeys) {
      const option = document.createElement('option');
      option.value = each.guid;
      option.textContent = each.elevation === null ? each.name : `${each.name} · ${each.elevation} m`;
      storey.append(option);
    }
    const page = field(translate('drawing.add.form.page'), '1', translate('drawing.add.form.page'));
    const scale = field(translate('drawing.add.form.scale'), '', '1:100');
    const dpi = field(translate('drawing.add.form.dpi'), '', '300');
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
    confirm.textContent = translate('drawing.add.form.confirm');
    actions.append(cancel, confirm);
    form.append(
      title,
      name,
      labelled(translate('drawing.add.form.storey'), storey),
      ...(question.kind === 'pdf' ? [labelled(translate('drawing.add.form.pageOf', { pages: String(question.pages) }), page)] : []),
      labelled(translate('drawing.add.form.scale'), scale),
      ...(question.kind === 'image' ? [labelled(translate('drawing.add.form.dpi'), dpi)] : []),
      error,
      actions,
    );
    dialog.append(form);

    let answer: DrawingPlacement | null = null;
    const refuse = (event: Event, message: string, control: HTMLElement): void => {
      event.preventDefault();
      error.textContent = message;
      error.hidden = false;
      control.focus();
    };
    form.addEventListener('submit', (event) => {
      if (storey.value === '') return refuse(event, translate('drawing.add.form.storeyInvalid'), storey);
      const pageText = page.value.trim();
      if (question.kind === 'pdf' && (!NUMBER_PATTERN.test(pageText) || Number(pageText) > question.pages)) {
        return refuse(event, translate('drawing.add.form.pageInvalid', { pages: String(question.pages) }), page);
      }
      const found = SCALE_PATTERN.exec(scale.value.trim());
      if (found === null) return refuse(event, translate('drawing.add.form.scaleInvalid'), scale);
      const dpiText = dpi.value.trim();
      if (question.kind === 'image' && !NUMBER_PATTERN.test(dpiText)) return refuse(event, translate('drawing.add.form.dpiInvalid'), dpi);
      answer = {
        storey: storey.value,
        page: question.kind === 'pdf' ? Number(pageText) : 1,
        denominator: Number(found[1]),
        dpi: question.kind === 'image' ? Number(dpiText) : null,
      };
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(answer);
    });
    cancel.addEventListener('click', () => dialog.close());

    document.body.append(dialog);
    dialog.showModal();
    storey.focus();
  });
}
