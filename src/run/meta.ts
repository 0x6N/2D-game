// What the sewing box remembers between nights.
import type { RunState } from './types.ts';
import type { Cond, Convo, NpcId, Range } from '../content/text/types.ts';
import { Rng } from '../core/rng.ts';
import { type Sum, share } from '../sim/sum.ts';
import { nightOf } from './quilt.ts';

export interface Meta {
  v: 1;
  nights: number;
  /** Nights that reached the last square. */
  full: number;
  words: string[];
  /** Furthest seam ever crossed (0-4). */
  best: number;
  done: boolean;
  /** Which night that was. */
  doneOn: number;
  buttons: number;
  heard: Record<string, number>;
  /** Night on which each neighbour last had something ordinary to say. */
  talked: Record<string, number>;
  /** The last night each of them said anything new at all, and how many things. */
  said: Record<string, [night: number, n: number]>;
  tin: string[];
  memories: string[];
  patterns: Record<string, number>;
  /** Pattern book: 'star', 'matched.star', 'sampler.star'... */
  book: Record<string, number>;
  patches: string[];
  /** Patches that have turned up in the ragbag since the first evening. */
  rag: string[];
  foes: Record<string, number>;
  needles: string[];
  threads: string[];
  pins: string[];
  worn: string[];
  /** Over the coat: what is owned, and what is on. */
  coats: string[];
  coat: string;
  needle: string;
  thread: string;
  /** The cloth packed last time. */
  pack: string | null;
  looseThreads: number;
  maxLoose: number;
  trials: Record<string, number>;
  medals: string[];
  learned: string[];
  /** Creatures and furniture that have already been introduced. */
  met: string[];
  /** Pins being held on for her until tonight is over, on top of what her coat will take. */
  held: number;
  /** How each boss said it the last time they met. */
  leant: Record<string, number>;
  /** What came home from the last night of all, and what that quilt was called. Told the next time she is in the box. */
  owed?: { name: string; found: string[]; scraps?: string[] };
  /** Keepsakes that have been gone through, and the last night that was. */
  kept: Record<string, number>;
  petted: number;
  last: LastNight | null;
  bestPull: number;
  bestHand: string;
  totals: { kills: number; pulls: number; beads: number; hurt: number; mended: number; time: number; sewn: number; buttons: number };
  /** Finished quilts, newest first: enough to redraw them. */
  gallery: QuiltRecord[];
  /** Inch's chart. 'needle/thread' for every pair that has taken a quilt all the way up: how many threads were left hanging the hardest time, and one more. */
  chart: Record<string, number>;
  /** Where she fell, and the thread still hanging there. */
  hanging: { band: number; path: number[]; beads: number } | null;
  daily: Record<string, number>;
  /** How often the post of a day has been begun. */
  goes: Record<string, number>;
  sleepless: number;
  seed: number;
}

export interface LastNight {
  end: 'fell' | 'dawn' | 'finished';
  seams: number;
  mended: number;
  by: string;
  pull: number;
  hurt: number;
  needle: string;
  thread: string;
  /** What was holding the seams she crossed. */
  beat?: string[];
}

export interface QuiltRecord {
  night: number;
  name: string;
  squares: { c: number; r: number; f: string; p: string | null; m: string; s: number[] | null }[];
  seams: number;
  end: string;
  best: number;
  /** Tonight's Post: the same quilt for everybody, and not the one on the chair. */
  post?: true;
  /** Threads left hanging that night. */
  loose?: number;
  /** What it was made with. */
  needle?: string;
  thread?: string;
  strips?: string[];
  /** Seconds of fighting, and stuffing lost. */
  time?: number;
  hurt?: number;
  /** How many things were on the thread for the best pull, and what counted for most in it. */
  hand?: { n: number; by: string[] };
}

export const newMeta = (): Meta => ({
  v: 1, nights: 0, full: 0, words: [], best: 0, done: false, doneOn: 0, buttons: 0, heard: {}, talked: {}, said: {}, tin: [], memories: [], patterns: {}, book: {}, patches: [], rag: [], foes: {},
  needles: ['sharp'], threads: ['cotton'], pins: [], worn: [], held: 0, coats: [], coat: '', needle: 'sharp', thread: 'cotton', pack: null, looseThreads: 0, maxLoose: 0, trials: {}, medals: [], learned: [], met: [], leant: {}, petted: 0, last: null,
  bestPull: 0, bestHand: '', totals: { kills: 0, pulls: 0, beads: 0, hurt: 0, mended: 0, time: 0, sewn: 0, buttons: 0 }, gallery: [], chart: {}, kept: {}, hanging: null, daily: {}, goes: {}, sleepless: 0, seed: 1 + Math.floor(Math.random() * 2e9),
});

const ADJ = ['Patient', 'Lopsided', 'Stubborn', 'Moonlit', 'Unlikely', 'Second-Best', 'Borrowed', 'Rainy', 'Upstairs', 'Quarrelsome', 'Buttoned', 'Mended', 'Sleepless', 'Small Hours', 'Crooked', 'Brave', 'Threadbare', 'Sunday', 'Long-Promised', 'Homemade', 'Left-Handed', 'Draughty', 'Slightly Singed', 'Two-Kettle'];
const NOUN = ['Quilt', 'Blanket', 'Counterpane', 'Coverlet', 'Eiderdown', 'Bedspread', 'Throw', 'Wrap'];
const OF = ['Plums', 'Gulls', 'Cold Toast', 'the Back Stairs', 'Low Tide', 'Odd Socks', 'the Wrong Bus', 'Birdsong', 'Ironed Sheets', 'the Good Lamp', 'Early Trains', 'Marmalade', 'Loose Change', 'the Coal Hole', 'Warm Milk', 'Pencil Marks', 'Harbour Lights', 'the Last Biscuit'];

export const quiltName = (seed: number): string => {
  const r = new Rng(seed ^ 0x77e1);
  return r.chance(0.5) ? `The ${r.pick(ADJ)} ${r.pick(NOUN)}` : `The ${r.pick(NOUN)} of ${r.pick(OF)}`;
};

const inR = (v: number, r: Range | undefined): boolean => r === undefined || (v >= r[0] && (r[1] === undefined || v <= r[1]));
const list = (x: string | readonly string[] | undefined): readonly string[] => (x === undefined ? [] : typeof x === 'string' ? [x] : x);

export const holds = (m: Meta, c: Cond | undefined): boolean => {
  if (!c) return true;
  const l = m.last;
  return inR(m.nights, c.nights) && inR(m.full, c.full) && inR(m.words.length, c.words) && inR(m.best, c.best) &&
    (c.last === undefined || (l !== null && inR(l.seams, c.last))) && (c.end === undefined || l?.end === c.end) &&
    (c.by === undefined || (l !== null && list(c.by).includes(l.by))) && (c.pull === undefined || (l !== null && inR(l.pull, c.pull))) &&
    (c.later === undefined || (m.heard[c.later] ?? m.nights) < m.nights) && list(c.after).every((i) => m.heard[i] !== undefined) && list(c.before).every((i) => m.heard[i] === undefined) &&
    (c.needle === undefined || (l?.needle ?? m.needle) === c.needle) && (c.thread === undefined || (l?.thread ?? m.thread) === c.thread) &&
    (c.hurt === undefined || (l !== null && inR(l.hurt, c.hurt))) && (c.done === undefined || c.done === m.done) && (c.coat === undefined || c.coat === m.coat) &&
    (c.beat === undefined || (l?.beat ?? []).includes(c.beat)) && (c.since === undefined || (m.done && inR(m.nights - m.doneOn, c.since))) &&
    (c.moved === undefined || c.moved === ((l?.beat?.[0] ?? 'scarecrow') !== 'scarecrow')) && (c.leant === undefined || c.leant === Object.values(m.leant).some((n) => n > 0));
};

/** From this weight up it is part of somebody's story, and is heard on top of the evening's ordinary conversation. */
const ARC = 7;
/**
 * What this neighbour could still tell you this evening: two things at the most, and only one of them ordinary, so that no scene treads on another.
 * After the ending there is no hurry at all. One each, and the rest will keep.
 */
const fresh = (m: Meta, all: readonly Convo[], who: NpcId): Convo[] => {
  const s = m.said[who], n = s && s[0] === m.nights ? s[1] : 0;
  if (n >= (m.done ? 1 : 2)) return [];
  const already = m.talked[who] === m.nights;
  return all.filter((c) => c.who === who && !c.again && m.heard[c.id] === undefined && (!already || (c.weight ?? 1) >= ARC) && holds(m, c.when));
};
/** Remembers that this was said tonight. */
export const spoke = (m: Meta, c: Convo): void => {
  const s = m.said[c.who];
  m.said[c.who] = [m.nights, (s && s[0] === m.nights ? s[1] : 0) + 1];
  if ((c.weight ?? 1) < ARC) m.talked[c.who] = m.nights;
};

/** The best thing this neighbour could say now. New conversations first; repeatable barks as a fallback. */
export const nextConvo = (m: Meta, all: readonly Convo[], who: NpcId, rng: Rng): Convo | null => {
  const pool = fresh(m, all, who);
  if (pool.length) {
    const top = Math.max(...pool.map((c) => c.weight ?? 1));
    return rng.pick(pool.filter((c) => (c.weight ?? 1) >= top - 0.01));
  }
  const barks = all.filter((c) => c.who === who && c.again && holds(m, c.when));
  if (!barks.length) return null;
  const least = Math.min(...barks.map((c) => m.heard[c.id] ?? -1));
  return rng.pick(barks.filter((c) => (m.heard[c.id] ?? -1) <= least + 2));
};
export const hasNews = (m: Meta, all: readonly Convo[], who: NpcId): boolean => fresh(m, all, who).length > 0;

/** What a night of Tonight's Post is worth: how far, how well, how fast, how whole. */
export const score = (run: RunState): number => run.stats.mended * 100 + run.seams * 400 + (run.over === 'finished' ? 2000 + Math.max(0, 600 - run.clock) * 4 : 0) + Math.min(3000, Math.round(Math.sqrt(run.stats.best) * 25)) + Math.round(run.hp * 60 * Math.min(1, run.stats.mended / 5));

/** What counted for most in a pull, leaving out the things themselves: three at the outside. */
const telling = (s: Sum): string[] => s.parts.filter((p) => p.by !== 'things' && p.by !== 'many' && share(s, p) > 0.04).sort((a, b) => share(s, b) - share(s, a)).slice(0, 3).map((p) => p.by);

/** With how many threads left hanging this needle, or this thread, has gone all the way up, at the best: -1 if it never has. */
export const upWith = (m: Meta, kind: 'needle' | 'thread', id: string): number =>
  Object.entries(m.chart).reduce((a, [k, n]) => (k.split('/')[kind === 'needle' ? 0 : 1] === id ? Math.max(a, n - 1) : a), -1);

/** Folds a finished night into the box's memory. */
export const bank = (m: Meta, run: RunState, by: string): void => {
  const s = run.stats, t = m.totals;
  m.nights++;
  m.buttons += run.buttons;
  m.best = Math.max(m.best, run.seams);
  t.kills += s.kills;
  t.pulls += s.pulls;
  t.beads += s.beads;
  t.hurt += s.hurt;
  t.mended += s.mended;
  t.time += s.time;
  t.sewn += s.sewn;
  t.buttons += run.buttons;
  for (const [k, v] of Object.entries(s.patterns)) m.patterns[k] = (m.patterns[k] ?? 0) + v;
  if (s.best > m.bestPull) {
    m.bestPull = s.best;
    m.bestHand = s.bestHand;
  }
  m.last = { end: run.over === '' ? 'dawn' : run.over, seams: run.seams, mended: s.mended, by, pull: s.best, hurt: s.hurt, needle: run.needle, thread: run.thread, beat: [...(run.beat ?? [])] };
  if (run.mode === 'daily') {
    // The day it was begun, whenever it was finished.
    const day = run.day ?? new Date().toISOString().slice(0, 10);
    m.daily[day] = Math.max(m.daily[day] ?? 0, score(run));
  }
  if (run.mode === 'sleepless') m.sleepless = Math.max(m.sleepless, s.mended);
  if (run.over === 'finished' && run.mode === 'night') {
    m.full++;
    // One more thread to leave hanging, if it was done with all there were; two if there were two hours to spare, and one again if she came home nearly whole.
    if (run.looseThreads >= m.maxLoose) m.maxLoose = Math.min(10, run.looseThreads + 1 + (nightOf(run) - run.clock >= 120 ? 1 : 0) + (s.hurt <= 3 ? 1 : 0));
    const pair = `${run.needle}/${run.thread}`;
    m.chart[pair] = Math.max(m.chart[pair] ?? 0, run.looseThreads + 1);
  }
  m.gallery.unshift(recordOf(run, m.nights));
  hang(m.gallery);
};
/** As much of a quilt as is needed to hold it up again. */
export const recordOf = (run: RunState, night: number): QuiltRecord => {
  const s = run.stats;
  return {
    // (On a night that does not end there is one after another, and every one of them is somebody.)
    night, name: quiltName((run.seed ^ ((run.quilts ?? 0) * 0x9e37)) >>> 0), seams: run.seams, end: run.over, best: s.best, ...(run.mode === 'daily' ? { post: true as const } : {}), ...(run.looseThreads ? { loose: run.looseThreads } : {}),
    needle: run.needle, thread: run.thread, strips: [...run.bindings], time: Math.round(s.time), hurt: s.hurt,
    ...(s.bestSum ? { hand: { n: s.bestSum.n, by: telling(s.bestSum) } } : {}),
    squares: run.squares.filter((q) => q.state === 'mended').map((q) => ({ c: q.c, r: q.r, f: q.fabric, p: q.patch, m: q.memory, s: q.stitch })),
  };
};

/** There is only so much wall. What comes down first is the oldest that never got to the top; tonight's stays up whatever it is. */
const WALL = 40;
export const hang = (wall: { end: string }[]): void => {
  while (wall.length > WALL) {
    let i = wall.length - 1;
    while (i > 0 && wall[i]!.end === 'finished') i--;
    wall.splice(i > 0 ? i : wall.length - 1, 1);
  }
};
