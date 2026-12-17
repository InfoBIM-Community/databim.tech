import type { AppEvent } from '@/ontobdc/shared/adapter/event-bus';
import type { AppEventMap } from '@/ontobdc/shared/domain/model/event';
import type { ListenerMetadata } from '@/ontobdc/shared/domain/model/listener';
import { notify } from '@/ontobdc/shared/adapter/notice';
import { translate } from '@/ontobdc/shared/plugin/i18n';
import '@/addon/org.infobim/ddock/domain/model/event';
import { bringToFront, isInFront, viewsShowing } from '@/addon/org.infobim/ddock/adapter/open-ifc-views';

const REVEAL_REQUESTED = 'presentation.federation.pins.reveal.requested';
type FederationPinsRevealRequested = AppEventMap[typeof REVEAL_REQUESTED];
const SOURCE = 'org_infobim_on_federation_pins_reveal_requested';

export class OnFederationPinsRevealRequested {
  static readonly METADATA: ListenerMetadata = {
    id: SOURCE,
    logical_component: 'org_infobim',
    description: 'Puts a pin over each of the federated elements asked for, in every open 3D view that has them.',
    arguments: [
      {
        listen: [REVEAL_REQUESTED],
        valued: true,
        parameter: 'label',
        description: 'Name of the element, or of the group of elements, the pins are asked for.',
        type: 'str',
      },
    ],
  };

  private readonly request: FederationPinsRevealRequested | undefined;

  constructor(event: AppEvent) {
    this.request = event.payload as FederationPinsRevealRequested | undefined;
  }

  /**
   * Each open 3D view puts the pins of the elements it has. When none of them is in front, the first one that was opened and has any is brought to the
   * front, so that the pins are seen. No open view has any of the elements: the person is told.
   */
  async run(): Promise<void> {
    if (!this.request?.things?.length) throw new Error('The request to reveal carries no element to put a pin over.');

    const views = viewsShowing(this.request.things.map((thing) => thing.globalId));
    if (views.length === 0) {
      notify(translate('federation.view.none', { name: this.request.label }), 'warning');
      return;
    }

    if (!views.some(isInFront)) await bringToFront(views[0], SOURCE);
    for (const { pins } of views) pins.reveal(this.request.things);
  }
}
