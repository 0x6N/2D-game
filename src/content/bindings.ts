// Bindings: what you take from a seam once you have crossed it. One of three. Big, simple, and yours till morning.
import type { Hooks } from '../sim/hooks.ts';
import type { RunState } from '../run/types.ts';

export interface BindingDef {
  id: string;
  name: string;
  text: string;
  take?: (r: RunState) => void;
  hooks?: () => Hooks;
}

export const BINDINGS: BindingDef[] = [
  { id: 'bias', name: 'Bias Binding', text: 'Corners count as touching: patches match across the diagonal too.', hooks: () => ({}) },
  { id: 'interfacing', name: 'Interfacing', text: '+2 stuffing, and two back now.', take: (r) => { r.hpMax += 2; r.hp = Math.min(r.hpMax, r.hp + 2); } },
  { id: 'long-reel', name: 'The Long Reel', text: 'Your thread holds 3 more strokes.', hooks: () => ({ stats: (s) => void (s.spool += 3) }) },
  { id: 'hem-weights', name: 'Hem Weights', text: 'Everything you string is worth 3 more. You walk a little slower.', hooks: () => ({ tally: (w, t) => void (t.chips += w.thread.beads.length * 3), stats: (s) => void (s.speed *= 0.88) }) },
  { id: 'pin-tuck', name: 'Pin Tucks', text: 'One more pin, and they all come back twice as fast.', hooks: () => ({ stats: (s) => { s.pins += 1; s.pinRegen *= 0.5; } }) },
  { id: 'french-seam', name: 'French Seam', text: 'The first hit in every square costs nothing and does not break your thread.', hooks: () => { let used = false; return { roomStart: () => void (used = false), hurt: (_w, h) => { if (!used) { used = true; h.cancel = true; } } }; } },
  { id: 'overlock', name: 'Overlocker', text: 'A pull with any figure in it is never worth less than 40. (It grows as the night does.)', hooks: () => ({ tally: (w, t) => { const floor = 40 * w.hpScale, v = t.chips * t.mult * t.final; if (t.shape && v < floor && v > 0) t.final *= floor / v; } }) },
  { id: 'fringe', name: 'Gold Fringe', text: 'Half as many buttons again from everything.', hooks: () => ({ stats: (s) => void (s.buttonGain *= 1.5) }) },
  { id: 'raw-edge', name: 'Raw Edge', text: '+1.2 multiplier on every pull. You have 2 less stuffing.', take: (r) => { r.hpMax = Math.max(2, r.hpMax - 2); r.hp = Math.min(r.hp, r.hpMax); }, hooks: () => ({ stats: (s) => void (s.mult += 1.2) }) },
  { id: 'gathers', name: 'Gathers', text: 'When you pull, everything in the room stumbles toward the knot.', hooks: () => ({ stats: (s) => void (s.gather = 900) }) },
  { id: 'smocking', name: 'Smocking', text: 'Figures are worth half as much again.', hooks: () => ({ tally: (_w, t) => void (t.shape && (t.mult += t.shape.mult * 0.5)) }) },
  { id: 'lockstitch', name: 'Lockstitch', text: 'Tears do not spring back. Nothing you take off them is lost.', hooks: () => ({ stats: (s) => void (s.bite = 0) }) },
  { id: 'selvedge', name: 'Selvedge', text: 'Tears start with a quarter less strain.', hooks: () => ({ tick: (w) => { for (const t of w.tears) if (t.open && !t.dead && !w.n[`sel${t.id}`]) { w.n[`sel${t.id}`] = 1; t.strain = Math.ceil(t.strain * 0.75); t.maxStrain = t.strain; } } }) },
];
export const bindingById = (id: string): BindingDef | undefined => BINDINGS.find((b) => b.id === id);
