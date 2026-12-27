// The rules of a night: starting one, mending a square, crossing a seam, running out of dark.
import { Rng, hashString } from '../core/rng.ts';
import { FABRICS, type Fabric, type PatchDef, type RunState, type Square } from './types.ts';
import { BANDS, BAND_ROWS, nightOf, QUICK_COST, SEAM_COST, SQUARE_COST, bandOf, fourPatch, idx, makeSquares, spreadFray, type QuiltSource } from './quilt.ts';

export interface NewRun {
  seed: number;
  night: number;
  needle?: string;
  thread?: string;
  pins?: string[];
  looseThreads?: number;
  day?: string;
  go?: number;
  mode?: RunState['mode'];
  gentle?: number;
  hp?: number;
  /** The cloth she packed: always in tonight's quilt. */
  pack?: Fabric;
  /** The very first evening. */
  first?: boolean;
  hanging?: RunState['hanging'];
  /** Words sewn at the top so far, on a night of the story. */
  letter?: number;
}

/** Four cloths a night: the one you packed, and three the night picks. */
export const clothsOf = (seed: number, pack?: Fabric): Fabric[] => {
  const r = new Rng(seed).fork('cloth'), rest = r.shuffle(FABRICS.filter((f) => f !== pack));
  return pack ? [pack, ...rest.slice(0, 3)] : rest.slice(0, 4);
};

/** How much stuffing there is in a night: what she sets out with, and what comes back at a seam, over tea and for buttons. */
export const MERCY = { hp: 6, seam: 3, /** At the seams after the first. */ later: 2, tea: 3, mushroom: 2 };

/** What the stall asks. It has to be a choice: whatever is spent here is not in the tin tomorrow. */
export const STALL = { notion: 2.2, slip: 40, mushroom: 45, recover: 30, thread: 60, climb: 0.35 };
export const stallPrice = (base: number, band: number): number => Math.round(base * (1 + STALL.climb * band));

const stuffing = (o: NewRun): number => Math.max(1, (o.hp ?? MERCY.hp) - ((o.looseThreads ?? 0) >= 6 ? 1 : 0));
/** What comes back tonight, with whatever is hanging loose taken into account. */
export const mercy = (run: RunState): { seam: number; tea: number; mushroom: number } => {
  // (And on a night that does not end there is a little less of everything with each quilt that is folded away.)
  const k = (run.looseThreads >= 8 ? 1 : 0) + (run.quilts ?? 0), some = (n: number): number => Math.max(0, n - k);
  return { seam: some(run.seams > 1 ? MERCY.later : MERCY.seam), tea: Math.max(1, some(MERCY.tea)), mushroom: Math.max(1, some(MERCY.mushroom)) };
};

export const newRun = (o: NewRun, src: QuiltSource): RunState => ({
  v: 1, seed: o.seed, night: o.night, mode: o.mode ?? 'night', clock: 0, hp: stuffing(o), hpMax: stuffing(o), buttons: 0, bindings: [],
  cloths: clothsOf(o.seed, o.pack), squares: makeSquares(o.seed, src, clothsOf(o.seed, o.pack), o.pack, o.first), at: -1, seams: 0, bosses: [], biomes: [],
  needle: o.needle ?? 'sharp', thread: o.thread ?? 'cotton', notions: [], slips: {}, mem: {}, sewn: [], pins: o.pins ?? [],
  ...(o.day ? { day: o.day } : {}), ...(o.go ? { go: o.go } : {}), ...(o.letter !== undefined ? { letter: o.letter } : {}), looseThreads: o.looseThreads ?? 0, gentle: o.gentle ?? 0,
  stats: { mended: 0, pulls: 0, best: 0, bestHand: '', beads: 0, kills: 0, sewn: 0, hurt: 0, buttons: 0, time: 0, patterns: {} },
  hanging: o.hanging ?? null, seen: [], over: '',
});

/** How much of the night's work is behind you. */
export const progress = (run: RunState): number => run.squares.filter((q) => q.state === 'mended').length + run.seams;

/**
 * How hard a row is. Depth comes from where you are, not from how much you have done, so going out of
 * your way costs time and stuffing but really does make you stronger.
 */
export const depthAt = (run: RunState, r: number): number => {
  const band = bandOf(r), row = r % BAND_ROWS;
  const extra = run.squares.filter((q) => q.state === 'mended' && bandOf(q.r) === band).length - row;
  // (On a night that does not end some of what is folded underneath goes on working, and what is on top has to keep up with it.)
  return 4.6 * band + 1.2 * row + 0.35 * Math.max(0, extra) + (run.quilts ?? 0) * 5;
};
/** Depth of the seam above a band. */
export const seamDepth = (run: RunState, band: number): number => depthAt(run, band * BAND_ROWS + BAND_ROWS - 1) + 0.8;

export const turnRng = (run: RunState, label: string): Rng => new Rng((run.seed ^ hashString(`${label}:${progress(run)}`)) >>> 0);

export const mendSquare = (run: RunState, q: Square, quick: boolean): { lost: Square[]; loosened: Square[]; four: Square[] | null } => {
  const saved = q.state === 'loose';
  q.state = 'mended';
  run.at = idx(q.c, q.r);
  run.stats.mended++;
  if (saved) run.buttons += 4;
  run.clock += quick ? QUICK_COST : SQUARE_COST;
  run.quick = quick;
  const fray = spreadFray(run, turnRng(run, 'fray'), run.looseThreads >= 4 ? 2 : 1);
  if (!run.over && run.clock >= nightOf(run) && run.seams < BANDS && run.mode !== 'sleepless') run.over = 'dawn';
  return { ...fray, four: fourPatch(run, q) };
};

export const crossSeam = (run: RunState): void => {
  run.seams++;
  run.clock += SEAM_COST;
  run.quick = false;
  // Whatever was left below comes loose the moment her back is turned. One more of it, if she likes; and then it is gone.
  for (const q of run.squares) if (q.state === 'loose' || q.state === 'faded') q.state = bandOf(q.r) < run.seams ? 'loose' : 'faded';
  if (run.seams >= BANDS) run.over = 'finished';
  else if (run.clock >= nightOf(run) && run.mode !== 'sleepless') run.over = 'dawn';
};

/** Sleepless: fold this quilt away and shake out the next. What was reinforced on it goes on working from the bottom of the pile; the rest was only basted. */
export const nextQuilt = (run: RunState, src: QuiltSource): void => {
  run.quilts = (run.quilts ?? 0) + 1;
  (run.folded ??= []).push(...run.squares.filter((q) => q.state === 'mended' && q.patch !== null && q.level > 1).map((q) => ({ patch: q.patch!, level: q.level })));
  const seed = (run.seed ^ (run.quilts * 0x9e37)) >>> 0;
  run.cloths = clothsOf(seed, run.cloths[0]);
  run.squares = makeSquares(seed, src, run.cloths);
  run.seams = 0;
  run.at = -1;
  run.mem = {};
  run.over = '';
  // Nobody can stay up for ever. Two more threads left hanging every time, and a little less of her.
  run.looseThreads = Math.min(10, run.looseThreads + 2);
  run.hpMax = Math.max(1, run.hpMax - 2);
  run.hp = Math.min(run.hp, run.hpMax);
};

/** Simple weighted patch source: plain squares mostly offer plain patches, snarls fine ones. */
export const patchSource = (patches: Map<string, PatchDef>, unlocked?: Set<string>): QuiltSource['patch'] => (rng, fabric, band, fine) => {
  const pool = [...patches.values()].filter((p) => (!unlocked || unlocked.has(p.id)) && (p.rarity === 'heirloom' || p.fabric === fabric));
  const w = (p: PatchDef): number => (p.rarity === 'plain' ? (fine ? 0.25 : 1) : p.rarity === 'fine' ? (fine ? 1.4 : 0.32 + band * 0.08) : fine ? 0.12 : 0.02 + band * 0.012);
  return pool.length ? rng.weighted(pool, w).id : null;
};
