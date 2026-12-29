// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { OnAnnotationsGroupExportRequested } from '@/addon/org.ontobdc.annotation/ddock/plugin/listener/on-annotations-group-export-requested';
import { ContainerRepository } from '@/ontobdc/shared/adapter/container-repository';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';

describe('export of annotations', () => {
  it('asks the CLI for only the annotations the group showed', async () => {
    const asked: string[] = [];
    const stop = eventBus.subscribe('presentation.main.command.requested', ({ payload }) => { if (payload) asked.push(payload.command); });
    vi.spyOn(ContainerRepository.getInstance(), 'get').mockReturnValue({ name: 'c', access: 'readwrite', folder: {} } as never);

    // The answer of the CLI never comes here: the request is all that matters.
    void new OnAnnotationsGroupExportRequested({
      type: 'presentation.annotations.group.export.requested', source: 'test', timestamp: 0,
      payload: { group: 'issue', format: 'excel', ids: ['a', 'b'] },
    }).run();
    await Promise.resolve();
    stop();

    expect(asked[0]).toContain('--only "a|b"');
    vi.restoreAllMocks();
  });
});
