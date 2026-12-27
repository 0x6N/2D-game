// Where a pull's number came from. Nobody does sums in the middle of a lunge, so this is worked out only when she pulls: who put in what.
import { baseStats, type Stats } from './stats.ts';
import type { Tally } from './thread.ts';

/**
 * One line of the sum. `by` is 'things' (what is on the thread) or 'many' (how much of it there is), the name of a figure or a set, or whoever it was:
 * 'patch.fuse-cord', 'needle.bodkin', 'thread.silk', 'strip.fringe', 'pin.hat'.
 */
export interface Part {
  by: string;
  /** Added to what the things are worth; added to the multiplier; and times the lot. */
  chips: number;
  mult: number;
  times: number;
}
export interface Sum {
  /** Things on the thread. */
  n: number;
  chips: number;
  /** Everything it was multiplied by. */
  mult: number;
  total: number;
  parts: Part[];
  /** It ended on a tear: how that went. */
  tear?: { laced: number; of: number; whip: boolean; swatch: boolean; times: number; felt: number; /** The figure it wanted instead, and how much of this one it felt. */ wanted?: { figure: string; felt: number }; /** Somebody was holding it open, and it felt nothing at all. */ held?: true };
}

const KEYS = ['chips', 'mult', 'perBead', 'laceChips', 'snagWeight', 'beadWeight', 'final'] as const;
/** What one of them did to the sheet, as far as sums go. */
export type Credit = { by: string } & Record<(typeof KEYS)[number], number>;

export const jot = (s: Stats): number[] => KEYS.map((k) => s[k]);
export const credit = (by: string, was: readonly number[], s: Stats): Credit | null => {
  const c = { by } as Credit;
  let any = false;
  KEYS.forEach((k, i) => {
    c[k] = k === 'final' ? s[k] / (was[i] || 1) : s[k] - was[i]!;
    if (Math.abs(c[k] - (k === 'final' ? 1 : 0)) > 1e-6) any = true;
  });
  return any ? c : null;
};

const BASE = baseStats();
/** `late` is what came of counting the thread: the figures in it, and then whatever anybody had to say about it, in the order they said it. */
export const sumUp = (t: Tally, sheet: readonly Credit[], late: readonly Part[]): Sum => {
  let strung = 0, caught = 0, shots = 0;
  for (const b of t.thread.beads) {
    if (b.how === 'pierced') strung += b.ent.weight;
    else caught += b.ent.weight;
    if (b.ent.etype === 'shot') shots++;
  }
  const more = Math.max(0, t.thread.beads.length - 1 - shots * 0.6), laces = t.thread.laces.length, parts = new Map<string, Part>();
  const add = (by: string, chips: number, mult: number, times = 1): void => {
    if (Math.abs(chips) < 0.05 && Math.abs(mult) < 0.005 && Math.abs(times - 1) < 0.005) return;
    const p = parts.get(by);
    if (!p) parts.set(by, { by, chips, mult, times });
    else {
      p.chips += chips;
      p.mult += mult;
      p.times *= times;
    }
  };
  add('things', strung * BASE.beadWeight + caught * BASE.snagWeight, 0);
  add('many', 0, more * BASE.perBead);
  for (const c of sheet) add(c.by, c.chips + strung * c.beadWeight + caught * c.snagWeight + laces * c.laceChips, c.mult + more * c.perBead, c.final);
  for (const p of late) add(p.by, p.chips, p.mult, p.times);
  return { n: t.beads, chips: t.chips, mult: t.mult * t.final, total: t.total, parts: [...parts.values()] };
};

/** How much of the whole a part is: what would be missing without it, 0 to 1. For telling what matters from what merely helps. */
export const share = (s: Sum, p: Part): number =>
  1 - (1 - p.chips / Math.max(1, s.chips)) * (1 - (p.mult * mults(s)) / Math.max(0.01, s.mult)) / Math.max(0.01, p.times);
/** All the "times" there are, together. */
const mults = (s: Sum): number => s.parts.reduce((a, p) => a * p.times, 1);

/** A multiplier, as it is written everywhere. */
export const times = (v: number): string => (v >= 100 ? Math.round(v).toLocaleString('en-GB') : v.toFixed(1).replace(/\.0$/, ''));
