// Loose threads: what Mr. Unwin will leave hanging, if asked. Ten of them, one more each time a quilt is finished with all you have,
// and each comes with all the ones before it. Every one changes how a night is planned or fought, and none of them only makes a number bigger.
import type { Hooks } from '../sim/hooks.ts';
import type { World } from '../sim/world.ts';
import type { RunState } from './types.ts';
import { PRESS } from './rooms.ts';

export interface LooseThread {
  name: string;
  text: string;
}
export const LOOSE: readonly LooseThread[] = [
  { name: 'Tired Elastic', text: 'Every tear has an eighth more strain in it.' },
  { name: 'Dry Rot', text: 'Two squares come loose for every one you mend.' },
  { name: 'A Draught', text: 'Tears draw breath from the very first square, and reach further.' },
  { name: 'Thin Stuffing', text: 'You set out with 1 less.' },
  { name: 'No Manners', text: 'They walk a little faster, and one more of them may have a go at a time.' },
  { name: 'Short Measure', text: 'Your thread holds 1 stroke fewer.' },
  { name: 'Cold Tea', text: 'Seams, tea and darning mushrooms each give back 1 stuffing less.' },
  { name: 'Raised Voices', text: 'What holds the seams is a quarter harder to sew shut.' },
  { name: 'Early Light', text: 'It gets light at half past four.' },
  { name: 'Threadbare', text: 'From the theatre up, anything that hurts you hurts twice.' },
];
/** Buttons are worth this much more for every thread left hanging. */
export const LOOSE_PAY = 0.08;

/** Applied to a room once it is built. Seams are built deeper instead: see `raised`. */
export const loosen = (w: World, n: number, seam: boolean): void => {
  if (n >= 1 && !seam) w.taut = 1.125;
  if (n >= 3 && !seam) w.breath = Math.max(w.breath, PRESS.breath) * 1.18;
  if (n >= 5) {
    w.pace *= 1.1;
    w.nerve += 1;
  }
};
/** Steps deeper to build a seam: strain grows by 15% a step, so this is about a quarter. */
export const raised = (n: number): number => (n >= 8 ? 1.6 : 0);

export const looseHooks = (run: RunState): Hooks => {
  const n = run.looseThreads;
  if (!n) return {};
  return {
    stats: (s) => {
      s.buttonGain *= 1 + LOOSE_PAY * n;
      if (n >= 6) s.spool -= 1;
    },
    hurt: (_w, h) => { if (n >= 10 && run.seams >= 2) h.amount *= 2; },
  };
};
