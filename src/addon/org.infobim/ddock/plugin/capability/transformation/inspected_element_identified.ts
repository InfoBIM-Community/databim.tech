import { IfcElementWithoutGlobalIdError } from '@/addon/org.infobim/ddock/domain/exception/ifc-element-without-global-id';
import { NoIfcElementAtClickError } from '@/addon/org.infobim/ddock/domain/exception/no-ifc-element-at-click';
import { IfcViewRepository } from '@/addon/org.infobim/ddock/adapter/ifc-view-repository';
import { EntityRepository } from '@/ontobdc/shared/adapter/entity-repository';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';

/**
 * Identifies the element drawn at the double click: its GlobalId, which names it to the inspection, and its name. An element
 * that is read again has its GlobalId in the request.
 */
export class InspectedElementIdentifiedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.target.inspected_element_identified',
    description: 'Identify the element drawn at the double click by its GlobalId and name.',
  };

  async execute(context: CapabilityContext): Promise<void> {
    // An element read again is already known: it has no click to pick it by.
    const known = context.parameters.globalId;
    if (known) {
      context.etl.write('ifc_element_inspection', context.requestId, context.state, {
        phase: 'done',
        entity: { globalId: known },
        result: { globalId: known, name: EntityRepository.getInstance().find(known)?.item.name ?? '' },
      });
      return;
    }

    const view = IfcViewRepository.getInstance().get(context.parameters.item ?? '');
    if (!view) throw new Error('The 3D view is no longer open.');
    const x = Number(context.parameters.x);
    const y = Number(context.parameters.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('The double click has no position.');

    const expressID = view.pick({ x, y });
    const element = expressID === null ? undefined : view.describe(expressID);
    if (!element) throw new NoIfcElementAtClickError();
    if (!element.globalId) throw new IfcElementWithoutGlobalIdError();

    context.etl.write('ifc_element_inspection', context.requestId, context.state, {
      phase: 'done',
      entity: { globalId: element.globalId },
      result: { globalId: element.globalId, name: element.name },
    });
  }
}
