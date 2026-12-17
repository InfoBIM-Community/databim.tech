import { ContainerFileRepository } from '@/ontobdc/shared/adapter/container-file-repository';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { federatedElementPath } from '@/addon/org.infobim/ddock/domain/model/federated-element';

const SOURCE = 'org_infobim_federated_elements';

/**
 * Which elements of the open container are federated, which is whether the file of the element is in the federation directory.
 * Looking at the file is asynchronous and the button that depends on it has to answer at once, so what was found is kept, by
 * GlobalId; an element not looked at yet is not federated until `check` says so, and every change is told to the tabs of the
 * entities (`presentation.entity.actions.changed`), which ask the button again. A container that opens makes everything unknown again.
 */
export class FederatedElements {
  private static readonly known = new Map<string, boolean>();
  private static readonly looking = new Set<string>();

  /** Whether the element is federated, as far as it was looked at; an element not looked at yet starts being looked at. */
  static isFederated(globalId: string): boolean {
    const found = this.known.get(globalId);
    if (found !== undefined) return found;
    void this.check(globalId);
    return false;
  }

  /** Looks at the file of the element in the open container, and tells the tabs when that changes what they show. */
  static async check(globalId: string): Promise<void> {
    if (this.looking.has(globalId)) return;
    const folder = ContainerRepository.getInstance().get()?.folder;
    if (!folder) return;
    this.looking.add(globalId);
    try {
      const federated = await ContainerFileRepository.of(folder).exists(federatedElementPath(globalId));
      if (this.known.get(globalId) === federated) return;
      this.known.set(globalId, federated);
      eventBus.publish('presentation.entity.actions.changed', SOURCE, {});
    } finally {
      this.looking.delete(globalId);
    }
  }

  static forget(): void {
    this.known.clear();
    eventBus.publish('presentation.entity.actions.changed', SOURCE, {});
  }
}

eventBus.subscribe('presentation.container.local.opened', () => FederatedElements.forget());
eventBus.subscribe('presentation.container.remote.opened', () => FederatedElements.forget());
