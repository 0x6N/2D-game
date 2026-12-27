// Bindings: what you take from a seam once you have crossed it. One of three. Big, simple, and yours till morning.
import type { Hooks } from '../sim/hooks.ts';
import type { World } from '../sim/world.ts';
import type { RunState } from '../run/types.ts';

export interface BindingDef {
  id: string;
  name: string;
  text: string;
  /** Whether it can be asked of her at all. */
  fits?: (r: RunState) => boolean;
  take?: (r: RunState) => void;
  hooks?: () => Hooks;
}

/** What an ordinary tear takes in this square. (Where there are none, what one would have.) */
const ordinary = (w: World): number => (w.tears.length ? w.tears.reduce((a, t) => a + t.maxStrain, 0) / w.tears.length : 200 * w.hpScale);

export const BINDINGS: BindingDef[] = [
  { id: 'bias', name: 'Bias Binding', text: 'Corners count as touching: patches match across the diagonal too.', hooks: () => ({}) },
  { id: 'interfacing', name: 'Interfacing', text: '+2 stuffing, and two back now.', take: (r) => { r.hpMax += 2; r.hp = Math.min(r.hpMax, r.hp + 2); } },
  { id: 'long-reel', name: 'The Long Reel', text: 'Your thread holds 3 more lunges, and every lunge past the fourth is +0.4 multiplier.', hooks: () => ({ stats: (s) => void (s.spool += 3), tally: (_w, t) => void (t.mult += Math.max(0, t.thread.strokes.length - 4) * 0.4) }) },
  { id: 'hem-weights', name: 'Hem Weights', text: 'Everything you string is worth 2 more. You walk a little slower.', hooks: () => ({ tally: (_w, t) => void (t.chips += t.beads * 2), stats: (s) => void (s.speed *= 0.88) }) },
  { id: 'pin-tuck', name: 'Pin Tucks', text: 'One more pin, and they all come back twice as fast.', hooks: () => ({ stats: (s) => { s.pins += 1; s.pinRegen *= 0.5; } }) },
  { id: 'french-seam', name: 'French Seam', text: 'The first hit in every square costs nothing and does not break your thread.', hooks: () => { let used = false; return { roomStart: () => void (used = false), hurt: (_w, h) => { if (!used) { used = true; h.cancel = true; } } }; } },
  { id: 'overlock', name: 'Overlocker', text: 'A pull with any figure in it is worth a third of a tear at the very least.', hooks: () => ({ turn: 2, tally: (w, t) => { const floor = ordinary(w) / 3, v = t.chips * t.mult * t.final; if (t.shape && v < floor && v > 0) t.final *= floor / v; } }) },
  { id: 'fringe', name: 'Gold Fringe', text: 'Half as many buttons again from everything.', hooks: () => ({ stats: (s) => void (s.buttonGain *= 1.5) }) },
  { id: 'raw-edge', name: 'Raw Edge', text: '+1.2 multiplier on every pull. You have 2 less stuffing.', fits: (r) => r.hpMax > 2, take: (r) => { r.hpMax -= 2; r.hp = Math.min(r.hp, r.hpMax); }, hooks: () => ({ stats: (s) => void (s.mult += 1.2) }) },
  { id: 'gathers', name: 'Gathers', text: 'When you pull, everything in the room stumbles toward the knot.', hooks: () => ({ stats: (s) => void (s.gather = 900) }) },
  { id: 'smocking', name: 'Smocking', text: 'Figures count twice.', hooks: () => ({ tally: (_w, t) => void (t.shape && (t.mult += t.shape.mult)) }) },
  { id: 'lockstitch', name: 'Lockstitch', text: 'Tears do not spring back. Nothing you take off them is lost.', hooks: () => ({ stats: (s) => void (s.bite = 0) }) },
  { id: 'selvedge', name: 'Selvedge', text: 'Tears start with a quarter less strain.', hooks: () => ({ tick: (w) => { for (const t of w.tears) if (t.open && !t.dead && !w.n[`sel${t.id}`]) { w.n[`sel${t.id}`] = 1; t.strain = Math.ceil(t.strain * 0.75); t.maxStrain = t.strain; } } }) },
];
export const bindingById = (id: string): BindingDef | undefined => BINDINGS.find((b) => b.id === id);
