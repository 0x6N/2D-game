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
  { id: 'bias', name: 'Bias Binding', text: 'Every patch counts as matched while it touches *any* mended patch.', hooks: () => ({}) },
  { id: 'interfacing', name: 'Interfacing', text: '+2 stuffing, and two back now.', take: (r) => { r.hpMax += 2; r.hp = Math.min(r.hpMax, r.hp + 2); } },
  { id: 'long-reel', name: 'The Long Reel', text: 'Your thread holds 4 more strokes.', hooks: () => ({ stats: (s) => void (s.spool += 4) }) },
  { id: 'hem-weights', name: 'Hem Weights', text: 'Everything you string is worth 3 more. You walk a little slower.', hooks: () => ({ tally: (w, t) => void (t.chips += w.thread.beads.length * 3), stats: (s) => void (s.speed *= 0.88) }) },
  { id: 'pin-tuck', name: 'Pin Tucks', text: 'Two more pins.', hooks: () => ({ stats: (s) => void (s.pins += 2) }) },
  { id: 'french-seam', name: 'French Seam', text: 'The first hit in every square costs nothing and does not break your thread.', hooks: () => { let used = false; return { roomStart: () => void (used = false), hurt: (_w, h) => { if (!used) { used = true; h.cancel = true; } } }; } },
  { id: 'overlock', name: 'Overlocker', text: 'Pulls worth less than 20 are worth 20. (After difficulty: it grows as the night does.)', hooks: () => ({ tally: (w, t) => { const floor = 20 * w.hpScale; const v = t.chips * t.mult * t.final; if (t.beads > 0 && v < floor && v > 0) t.final *= floor / v; } }) },
  { id: 'fringe', name: 'Gold Fringe', text: 'Half as many buttons again from everything.', hooks: () => ({ stats: (s) => void (s.buttonGain *= 1.5) }) },
  { id: 'raw-edge', name: 'Raw Edge', text: '+1.2 multiplier on every pull. You have 2 less stuffing.', take: (r) => { r.hpMax = Math.max(2, r.hpMax - 2); r.hp = Math.min(r.hp, r.hpMax); }, hooks: () => ({ stats: (s) => void (s.mult += 1.2) }) },
  { id: 'gathers', name: 'Gathers', text: 'When you pull, everything in the room stumbles toward the knot.', hooks: () => ({ stats: (s) => void (s.gather = 900) }) },
  { id: 'smocking', name: 'Smocking', text: 'Each different pattern in a pull adds +0.35 multiplier.', hooks: () => ({ tally: (_w, t) => void (t.mult += t.patterns.length * 0.35) }) },
  { id: 'selvedge', name: 'Selvedge', text: 'Tears start with a quarter less strain.', hooks: () => ({ tick: (w) => { for (const t of w.tears) if (t.open && !t.dead && !w.n[`sel${t.id}`]) { w.n[`sel${t.id}`] = 1; t.strain = Math.ceil(t.strain * 0.75); t.maxStrain = t.strain; } } }) },
];
export const bindingById = (id: string): BindingDef | undefined => BINDINGS.find((b) => b.id === id);
