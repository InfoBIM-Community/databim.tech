import { failureMessage } from '@/ontobdc/shared/adapter/command-request';
import { actionMention, registerMessageAction } from '@/ontobdc/shared/adapter/message-text';
import { showBusy } from '@/ontobdc/shared/adapter/busy';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import { IfcElementWithoutGlobalIdError } from '@/addon/org.infobim/ddock/domain/exception/ifc-element-without-global-id';
import { NoIfcElementAtClickError } from '@/addon/org.infobim/ddock/domain/exception/no-ifc-element-at-click';
import { IfcElementInspectionMachine } from '@/addon/org.infobim/ddock/plugin/machine/ifc_element_inspection/machine';
import type { IfcElementInspectionRequest } from '@/addon/org.infobim/ddock/plugin/machine/ifc_element_inspection/port';

const ACTION = 'ifc_element';

/**
 * Hands the request to the inspection machine, which inspects the element (`infobim ifc --guid <GlobalId> --ifc-model-path <file>
 * --inspect`) and opens what it answers as the entity tab of the element. What fails is told to the person; an element
 * the request finds nothing at is not a failure, for a double click on nothing does nothing. The application is busy, with a
 * spinner, from the request until the tab is open or the failure is told, whatever came of it.
 */
export async function openIfcElement(request: IfcElementInspectionRequest): Promise<void> {
  const done = showBusy(translate('ifc.element.opening'));
  try {
    await new IfcElementInspectionMachine(request).execute();
  } catch (error) {
    if (error instanceof NoIfcElementAtClickError) return;
    if (error instanceof IfcElementWithoutGlobalIdError) {
      notify(translate('ifc.element.noGlobalId'), 'warning');
      return;
    }
    notify(translate('ifc.element.inspectFailed', { message: failureMessage(error) }), 'error');
  } finally {
    done();
  }
}

/** How a message names an element of an IFC model: a link that opens it as an entity, as a double click on it in the 3D view does, and a tap works on a phone. */
export function ifcElementMention(item: string, globalId: string, name: string): string {
  return actionMention(ACTION, encodeURIComponent(JSON.stringify({ item, globalId })), name);
}

registerMessageAction(ACTION, (argument) => {
  const { item, globalId } = JSON.parse(decodeURIComponent(argument)) as { item: string; globalId: string };
  void openIfcElement({ item, globalId });
});
