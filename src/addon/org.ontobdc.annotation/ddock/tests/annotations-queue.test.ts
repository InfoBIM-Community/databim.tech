// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { OnCommandQueued } from '@/ontobdc/web/plugin/listener/on-command-queued';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';

const item = (requestId: string) => ({ requestId, label: 'x', status: 'queued' as const });
const ask = (requestId: string, command: string): void => {
  new OnCommandQueued({ type: 'presentation.main.command.requested', source: 'test', payload: { requestId, command }, timestamp: 0 }).run();
};

afterEach(() => document.querySelector('.notices')?.remove());

describe('notice of the export of annotations in the queue', () => {
  it('tells the person when the export of annotations waits behind another command', () => {
    ask('c1', 'ontobdc annotate --export excel --type "issue"');
    eventBus.publish('presentation.python.queue.changed', 'test', { running: item('other'), waiting: [item('c1')], finished: [] });
    expect(document.querySelector('.notice.info')?.textContent).toMatch(/queue/i);
  });

  it('says nothing when the export starts at once', () => {
    ask('c2', 'ontobdc annotate --export excel --type "issue"');
    eventBus.publish('presentation.python.queue.changed', 'test', { running: item('c2'), waiting: [], finished: [] });
    expect(document.querySelector('.notice')).toBeNull();
  });

  it('tells the person when the export of only some annotations waits', () => {
    ask('c4', 'ontobdc annotate --export excel --type "issue" --language "pt-br" --only "a|b"');
    eventBus.publish('presentation.python.queue.changed', 'test', { running: item('other'), waiting: [item('c4')], finished: [] });
    expect(document.querySelector('.notice.info')).not.toBeNull();
  });
});
