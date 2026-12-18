import { createActor, createMachine } from 'xstate';
import { Etl } from '@/ontobdc/shared/adapter/etl';
import type { NamedCall } from '@/ontobdc/shared/adapter/statechart-converter';
import type { CapabilityClass } from '@/ontobdc/shared/domain/model/capability';
import type { DrawingAddHandlerPort } from './port';
import { DrawingAddState, type DrawingAddStateValue } from './state';
import { DrawingAddStatechart } from './statechart';

type CapabilityModule = Record<string, unknown>;

/** Discover the capabilities of the module without executing them yet. */
const capabilityImports = import.meta.glob<CapabilityModule>('../../capability/transformation/*.ts');

const PORT_NAME = 'DrawingAddStatePort';

/** `DrawingAddStatePort.DRAWING_FILE_CHOSEN` into the state it names. */
const stateOf = (constant: string): DrawingAddStateValue => {
  const [port, name] = constant.split('.');
  const value = (DrawingAddState as Record<string, DrawingAddStateValue>)[name];
  if (port !== PORT_NAME || value === undefined) throw new Error(`Unknown state constant: ${constant}`);
  return value;
};

/**
 * Drives the statechart that adds a PDF or an image of the project as a drawing: the person chooses the file, then the storey, the page and the scale, the page is
 * put in the federation, and the container is inspected again. The machine has no request: what each state needs, the person gives it.
 * When the person gives up (a state whose capability throws `DrawingAddCancelledError`), the machine stops where it was and nothing after that state ran.
 *
 * The statechart decides which state comes next, and its guard asks whether
 * the state is the one that follows the current one. The capability of a state
 * is not listed anywhere: its id is the prefix plus the name of the state, and
 * the driver runs it before it lets the machine enter that state. A capability that
 * fails throws, and so does the machine: a state is only reached when it makes
 * sense to go on.
 */
export class DrawingAddMachine implements DrawingAddHandlerPort {
  static readonly NAME = 'drawing_add';
  static readonly CAPABILITY_ID_PREFIX = 'org.infobim.plugin.capability.transformation.target.';
  static readonly FINAL_STATE = DrawingAddState.DRAWINGS_LISTED;

  private active: DrawingAddStateValue = DrawingAddState.UNDEFINED;

  constructor(private readonly etl: Etl = new Etl()) {}

  canTransitTo(state: DrawingAddStateValue): boolean {
    const sequence = DrawingAddStatechart.sequence();
    return sequence[sequence.indexOf(this.active) + 1] === state;
  }

  performStateTransition(state: DrawingAddStateValue): void {
    this.active = state;
  }

  /** Walks the statechart to its final state and returns it. */
  async execute(): Promise<DrawingAddStateValue> {
    const requestId = crypto.randomUUID();
    const config = DrawingAddStatechart.config();
    const sequence = DrawingAddStatechart.sequence();

    const implement = (call: NamedCall): (() => boolean) | (() => void) => {
      const state = stateOf(call.params.to_state);
      if (call.type === 'handler.can_transit_to') return () => this.canTransitTo(state) !== call.negated;
      if (call.type === 'handler.perform_state_transition') return () => this.performStateTransition(state);
      throw new Error(`Unknown statechart call: ${call.type}`);
    };

    const machine = createMachine({
      id: config.id,
      initial: config.initial,
      states: Object.fromEntries(Object.entries(config.states).map(([name, node]) => [name, {
        ...(node.type ? { type: node.type } : {}),
        meta: node.meta,
        ...(node.on ? { on: { STEP: node.on.STEP.map((transition) => ({
          target: transition.target,
          ...(transition.guard ? { guard: implement(transition.guard) as () => boolean } : {}),
          ...(transition.actions ? { actions: transition.actions.map((action) => implement(action) as () => void) } : {}),
        })) } } : {}),
      }])),
    });

    const actor = createActor(machine);
    actor.start();
    try {
      while (actor.getSnapshot().status !== 'done') {
        const current = String(actor.getSnapshot().value);
        const next = sequence[sequence.indexOf(current) + 1];
        if (next === undefined) throw new Error(`The statechart has no state after ${current}.`);

        await this.runCapability(requestId, next as DrawingAddStateValue);
        actor.send({ type: 'STEP' });
        if (String(actor.getSnapshot().value) === current) {
          throw new Error(`The statechart stayed in ${current} after the capability of ${next} ran.`);
        }
      }
    } finally {
      actor.stop();
      this.etl.clear(DrawingAddMachine.NAME, requestId);
    }

    return this.active;
  }

  private async runCapability(requestId: string, state: DrawingAddStateValue): Promise<void> {
    const id = `${DrawingAddMachine.CAPABILITY_ID_PREFIX}${state}`;
    const capability = await this.capabilityFor(id);
    await new capability().execute({
      requestId,
      state,
      etl: this.etl,
      parameters: {},
    });
  }

  private async capabilityFor(id: string): Promise<CapabilityClass> {
    for (const load of Object.values(capabilityImports)) {
      for (const exported of Object.values(await load())) {
        const metadata = (exported as { METADATA?: { id?: unknown } } | undefined)?.METADATA;
        if (typeof exported === 'function' && metadata?.id === id) return exported as CapabilityClass;
      }
    }
    throw new Error(`Drawing add capability not found: ${id}`);
  }
}
