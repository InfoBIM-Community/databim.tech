// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import makeProductivity from '@/addon/org.ontobdc.productivity/ddock/plugin/panel/productivity';
import { OnContainerTreeSucceeded } from '@/addon/org.ontobdc.productivity/ddock/plugin/listener/on-container-tree-succeeded';
import { GOAL_ENTITY_TYPE, GOAL_TREE_COMMAND, TASK_ENTITY_TYPE } from '@/addon/org.ontobdc.productivity/ddock/adapter/productivity-format';
import { eventBus } from '@/ontobdc/shared/adapter/event-bus';
import type { EntityTreeNode } from '@/ontobdc/shared/domain/model/entity';

const node = (name: string, dataset: string, children: EntityTreeNode[] = []): EntityTreeNode => ({
  iri: `urn:ex:${name}`, id: name.toLowerCase(), name, type: '', dataset, children,
});

/** Goal A -> Plan A -> Step A.1, Step A.2; Plan B (no steps); Goal B -> Plan C -> Step C.1; Goal C (no plans). Each level in its own dataset. */
const goals = (): EntityTreeNode[] => [
  node('Goal A', 'goals', [
    node('Plan A', 'plans', [node('Step A.1', 'steps'), node('Step A.2', 'steps')]),
    node('Plan B', 'plans'),
  ]),
  node('Goal B', 'goals', [node('Plan C', 'plans', [node('Step C.1', 'steps')])]),
  node('Goal C', 'goals'),
];

const item = (list: ParentNode, name: string): HTMLLIElement => {
  const found = [...list.querySelectorAll<HTMLLIElement>('li')].find((li) => li.querySelector(':scope > .tree-row > button')?.textContent === name);
  if (!found) throw new Error(`no node ${name}`);
  return found;
};
const button = (list: ParentNode, name: string): HTMLButtonElement => item(list, name).querySelector(':scope > .tree-row > button')!;

// The browser of the tests has no `matchMedia`, which says whether the screen is a phone's: here it is a desktop, where a double click opens.
beforeEach(() => { vi.stubGlobal('matchMedia', () => ({ matches: false })); });
afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('the tree answered by the command', () => {
  const answer = { content: { nodes: [{ iri: 'urn:g', global_id: 'g', name: 'Goal', type: 'Goal', dataset: 'goals', children: [] }] } };

  it('is published by the listener when the tree command worked, and only then', () => {
    const found = vi.fn();
    const failed = vi.fn();
    const off = [eventBus.subscribe('presentation.productivity.tree.found', found), eventBus.subscribe('presentation.productivity.tree.failed', failed)];
    const run = (stdin: string, stdout: unknown): void => new OnContainerTreeSucceeded({ payload: { requestId: 'r', result: { stdin, stdout } } } as never).run();

    run('ontobdc container --entity task --list', answer);
    expect(found).not.toHaveBeenCalled();
    run(GOAL_TREE_COMMAND, answer);
    expect(found).toHaveBeenCalledTimes(1);
    expect(found.mock.calls[0][0].payload).toMatchObject({ entity: GOAL_ENTITY_TYPE });
    run(GOAL_TREE_COMMAND, { content: {} });
    expect(failed).toHaveBeenCalledTimes(1);
    off.forEach((unsubscribe) => unsubscribe());
  });
});

describe('the Productivity panel', () => {
  const entity = (id: string, name: string, percent?: string) => ({
    id, name, type: '', fields: percent === undefined ? [] : [{ name: 'completion_percent', labels: {}, editable: true, values: [percent] }],
  });
  const dataset = (id: string, type: string, items: ReturnType<typeof entity>[]) => ({ id, title: id, entityTypes: [type], items });

  const mount = () => {
    const panel = makeProductivity();
    document.body.replaceChildren(panel.element);
    eventBus.publish('presentation.container.local.opened', 'test', {} as never);
    return panel;
  };
  const group = (panel: { element: HTMLElement }, id: string): HTMLElement => panel.element.querySelector(`:scope > details[data-group="${id}"]`)!;
  const labels = (el: Element, selector: string): string[] => [...el.querySelectorAll(selector)].map((b) => b.textContent!);

  it('shows no groups until the container has answered, and says so', () => {
    const panel = mount();
    expect(panel.element.querySelectorAll(':scope > details')).toHaveLength(0);
    expect(panel.element.querySelector('.tree-empty')?.getAttribute('data-i18n')).toBe('productivity.empty');

    eventBus.publish('presentation.container.entities.found', 'test', { groups: [] });
    expect([...panel.element.querySelectorAll(':scope > details')].map((el) => (el as HTMLElement).dataset.group)).toEqual(['tasks', 'goals', 'milestones', 'workstreams', 'history']);
    expect(panel.element.querySelector('.tree-empty')).toBeNull();
    panel.dispose?.();
  });

  it('keeps tasks and milestones as flat lists while the goals are a tree', () => {
    const panel = mount();
    eventBus.publish('presentation.container.entities.found', 'test', { groups: [
      dataset('tasks', TASK_ENTITY_TYPE, [entity('t1', 'Zeta', '100'), entity('t2', 'Alpha', '40')]),
      dataset('goals', GOAL_ENTITY_TYPE, [entity('g1', 'Flat goal')]),
    ] });
    expect(labels(group(panel, 'tasks'), '.tree-item')).toEqual(['Zeta', 'Alpha']);
    expect(labels(group(panel, 'goals'), '.tree-item')).toEqual(['Flat goal']);

    eventBus.publish('presentation.productivity.tree.found', 'test', { entity: GOAL_ENTITY_TYPE, nodes: goals() });
    expect(labels(group(panel, 'goals'), '.tree-item')).toContain('Plan A');
    expect(group(panel, 'goals').querySelector('.tree-group-label')!.textContent).toBe('Goals (3)');
    expect(group(panel, 'tasks').querySelector('.tree-group-label')!.textContent).toBe('Tasks (2)');
    panel.dispose?.();
  });

  it('draws the tree again on a new list of datasets, with the branches still open and the other groups as they were', () => {
    const panel = mount();
    eventBus.publish('presentation.container.entities.found', 'test', { groups: [dataset('tasks', TASK_ENTITY_TYPE, [entity('t1', 'Zeta', '100'), entity('t2', 'Alpha', '40')])] });
    eventBus.publish('presentation.productivity.tree.found', 'test', { entity: GOAL_ENTITY_TYPE, nodes: goals() });
    button(group(panel, 'goals'), 'Goal A').click();
    group(panel, 'tasks').querySelector<HTMLButtonElement>('.productivity-filter')!.click();
    expect(labels(group(panel, 'tasks'), '.tree-item')).toEqual(['Alpha']);

    eventBus.publish('presentation.container.entities.found', 'test', { groups: [dataset('tasks', TASK_ENTITY_TYPE, [entity('t1', 'Zeta', '100'), entity('t2', 'Alpha', '40'), entity('t3', 'Beta', '0')])] });
    expect(item(group(panel, 'goals'), 'Goal A').getAttribute('aria-expanded')).toBe('true');
    expect(labels(group(panel, 'tasks'), '.tree-item')).toEqual(['Alpha', 'Beta']);
    expect(group(panel, 'goals').querySelector('.tree-group-label')!.textContent).toBe('Goals (3)');
    panel.dispose?.();
  });

  it('opens the entity of a node of the tree with the dataset that keeps it', () => {
    const panel = mount();
    eventBus.publish('presentation.productivity.tree.found', 'test', { entity: GOAL_ENTITY_TYPE, nodes: goals() });
    const opened = vi.fn();
    const off = eventBus.subscribe('presentation.database.item.opened', opened);
    button(group(panel, 'goals'), 'Goal A').click();
    expect(opened).not.toHaveBeenCalled();
    button(group(panel, 'goals'), 'Plan B').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(opened).toHaveBeenCalledTimes(1);
    expect(opened.mock.calls[0][0].payload).toEqual({ group: 'plans', id: 'plan b' });
    off();
    panel.dispose?.();
  });
});
