import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import { fileMetadataOf, openFileTabRequest } from '@/ontobdc/shared/adapter/file-metadata';
import type { CapabilityContext, CapabilityMetadata } from '@/ontobdc/shared/domain/model/capability';

const EXTENSIONS = new Set(['ids']);

/**
 * A responsibility of `file_opening_strategy_found`. `canHandle` claims an IDS file
 * by its extension. `execute` asks the surface to open a tab with id `ids:<path>`;
 * the `ids` panel renders the rule editor.
 */
export class IdsTabOpenedCapability {
  static readonly METADATA: CapabilityMetadata = {
    id: 'org.infobim.plugin.capability.transformation.strategy.ids_tab_opened',
    description: 'Open a tab showing the activated IDS file in the rule editor.',
  };

  canHandle(context: CapabilityContext): boolean {
    const metadata = fileMetadataOf(context);
    if (!metadata) return false;
    return EXTENSIONS.has(metadata.extension ?? '');
  }

  async execute(context: CapabilityContext): Promise<void> {
    eventBus.publish('presentation.main.panel.open.requested', 'ids_tab_opened', openFileTabRequest(context, 'ids', 'ids'));
  }
}
