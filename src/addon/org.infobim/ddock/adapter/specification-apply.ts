import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { IfcViewRepository } from '@/addon/org.infobim/ddock/adapter/ifc-view-repository';
import { mergeElements } from '@/addon/org.infobim/ddock/adapter/merged-file';
import { applyEvaluation, restoreCanvas } from '@/addon/org.infobim/ddock/adapter/specification-canvas';
import { evaluateSpecification } from '@/addon/org.infobim/ddock/adapter/specification';
import { specificationFormatOf } from '@/addon/org.infobim/ddock/domain/model/specification';
import '@/addon/org.infobim/ddock/domain/model/event';

const waitForView = async (item: string): Promise<NonNullable<ReturnType<IfcViewRepository['get']>>> => {
  const started = Date.now();
  while (Date.now() - started < 15000) {
    const view = IfcViewRepository.getInstance().get(item);
    if (view) return view;
    await new Promise((resolve) => window.setTimeout(resolve, 50));
  }
  throw new Error(`The 3D view of ${item} did not open.`);
};

const openIfc = (item: string, title: string, source: string): void => {
  eventBus.publish('presentation.main.panel.open.requested', source, {
    container: 'surface',
    id: `ifc:${item}`,
    component: 'ifc',
    title,
  });
};

/** Evaluate the specification and show only the matched elements, painted, in a 3D view. */
export async function applySpecification(path: string, model: string | null, source: string): Promise<void> {
  const format = specificationFormatOf(path);
  const done = showBusy(translate('styles.apply.running', { name: path }));
  try {
    const evaluation = await evaluateSpecification(
      format,
      path,
      model ? { federated: false, model } : { federated: true },
      source,
    );
    const ids = evaluation.canvas.elements.map((element) => element.global_id);
    if (ids.length === 0) {
      notify(translate('styles.apply.none', { name: path }), 'info');
      return;
    }
    const item = model ?? (await mergeElements(ids, source));
    openIfc(item, path.slice(path.lastIndexOf('/') + 1), source);
    const view = await waitForView(item);
    applyEvaluation(item, view, evaluation);
  } catch (error) {
    notify(translate('styles.apply.failed', { message: failureMessage(error) }), 'error');
  } finally {
    done();
  }
}

/** Restore the 3D view that a specification was applied to. */
export async function removeSpecification(model: string | null, source: string): Promise<void> {
  const views = IfcViewRepository.getInstance().all();
  const target = model
    ? views.find((view) => view.item === model)
    : views.find((view) => view.item.includes('.__infobim__/')) ?? views[0];
  if (!target) {
    notify(translate('styles.remove.noView'), 'warning');
    return;
  }
  restoreCanvas(target.item, target.view);
  eventBus.publish('presentation.main.panel.open.requested', source, {
    container: 'surface',
    id: `ifc:${target.item}`,
    component: 'ifc',
  });
}
