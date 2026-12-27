// Loose threads: what Mr. Unwin will leave hanging, if asked. Ten of them, one more each time a quilt is finished with all you have,
// and each comes with all the ones before it. Every one changes how a night is planned or fought, and none of them only makes a number bigger.
import type { Hooks } from '../sim/hooks.ts';
import type { World } from '../sim/world.ts';
import type { Enemy } from '../sim/ents.ts';
import type { RunState } from './types.ts';
import { PRESS, type RoomSpec } from './rooms.ts';

export interface LooseThread {
  name: string;
  text: string;
  /** It is about the morning. There are nights that do not have one. */
  dawn?: true;
}
export const LOOSE: readonly LooseThread[] = [
  { name: 'A Draught', text: 'Tears draw breath from the very first square, and reach further.' },
  { name: 'Raised Voices', text: 'What holds the seams is a quarter harder to sew shut.' },
  { name: 'Eyes in Their Heads', text: 'In the squares they see you at once. And whatever has teeth and nothing to hide behind watches the needle, and hops out of its way once.' },
  { name: 'Dry Rot', text: 'Two squares come loose for every one you mend.' },
  { name: 'Teeth', text: 'In the squares, whatever hurts you hurts twice. And nothing with teeth will hang on your thread for longer than three seconds: what was strung before it goes too.' },
  { name: 'Thin Stuffing', text: 'You set out with 1 less.' },
  { name: 'No Manners', text: 'They walk a little faster, and nobody waits their turn: one more of them may have a go at a time, and one more tear is open at a time.' },
  { name: 'Cold Tea', text: 'Seams, tea and darning mushrooms each give back 1 stuffing less.' },
  { name: 'Early Light', text: 'It gets light at half past four.', dawn: true },
  { name: 'Threadbare', text: 'From the theatre up, what holds the seams hurts twice as well.' },
];
/** What is hanging tonight that has anything to say tonight; `from`: only what has come loose since. */
export const dangling = (run: RunState, from = 0): readonly LooseThread[] => LOOSE.slice(from, run.looseThreads).filter((t) => !t.dawn || run.mode !== 'sleepless');
/** Buttons are worth this much more for every thread left hanging. */
export const LOOSE_PAY = 0.08;

/** With eyes in their heads they get to their first go at her so much faster: see World.eager. */
const KEEN = 1.8;

/** Applied to a room once it is built. Seams are built deeper instead: see `raised`. */
export const loosen = (w: World, n: number, seam: boolean): void => {
  if (n >= 1 && !seam) w.breath = Math.max(w.breath, PRESS.breath) * 1.18;
  if (n >= 3) {
    w.wary = 'all';
    if (!seam) w.eager = Math.max(w.eager, KEEN);
  }
  if (n >= 7) {
    w.pace *= 1.1;
    w.nerve += 1;
  }
};
/** Applied to the plan of a square before anything is built from it. (Where a rule has its own idea of how many there should be, the rule has it.) */
export const unmannerly = (spec: RoomSpec, n: number): void => {
  if (n >= 7) spec.concurrency += 1;
};
/** Steps deeper to build a seam: strain grows by 16% a step, so this is about a quarter. */
export const raised = (n: number): number => (n >= 2 ? 1.6 : 0);

/** How long something with teeth will put up with being strung, and what counts as teeth. */
const PATIENCE = 3, BITES = 3;
const toothy = (e: Enemy): boolean => e.def.cost >= BITES && !e.def.harmless;

export const looseHooks = (run: RunState): Hooks => {
  const n = run.looseThreads;
  if (!n) return {};
  return {
    stats: (s) => {
      s.buttonGain *= 1 + LOOSE_PAY * n;
    },
    ...(n >= 5 ? { tick: (w: World): void => {
      for (const b of w.thread.beads) {
        const e = b.ent.etype === 'enemy' ? (b.ent as Enemy) : null;
        if (!e || e.boss || e.dead || !toothy(e)) continue;
        // It can be seen working at it.
        e.n['fuse'] = Math.max(0, (w.t - b.t) / PATIENCE - 0.4) / 0.6;
        if (w.t - b.t < PATIENCE) continue;
        e.n['fuse'] = 0;
        w.cutDown(e);
        break;
      }
    } } : {}),
    hurt: (w, h) => { if (w.boss ? n >= 10 && run.seams >= 2 : n >= 5) h.amount *= 2; },
  };
};
