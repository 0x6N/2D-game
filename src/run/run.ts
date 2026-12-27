// The rules of a night: starting one, mending a square, crossing a seam, running out of dark.
import { Rng, hashString } from '../core/rng.ts';
import type { PatchDef, RunState, Square } from './types.ts';
import { BANDS, NIGHT, QUICK_COST, SEAM_COST, SQUARE_COST, idx, makeSquares, spreadFray, type QuiltSource } from './quilt.ts';

export interface NewRun {
  seed: number;
  night: number;
  needle?: string;
  thread?: string;
  pins?: string[];
  looseThreads?: number;
  mode?: RunState['mode'];
  gentle?: number;
  hp?: number;
}

export const newRun = (o: NewRun, src: QuiltSource): RunState => ({
  v: 1, seed: o.seed, night: o.night, mode: o.mode ?? 'night', clock: 0, hp: o.hp ?? 6, hpMax: o.hp ?? 6, buttons: 0, bindings: [],
  squares: makeSquares(o.seed, src), at: -1, seams: 0, bosses: [], biomes: [],
  needle: o.needle ?? 'sharp', thread: o.thread ?? 'cotton', notions: [], slips: {}, mem: {}, sewn: [], pins: o.pins ?? [],
  looseThreads: o.looseThreads ?? 0, gentle: o.gentle ?? 0,
  stats: { mended: 0, pulls: 0, best: 0, bestHand: '', beads: 0, kills: 0, sewn: 0, hurt: 0, buttons: 0, time: 0, patterns: {} },
  seen: [], over: '',
});

/** Difficulty: how much of the night's work is behind you. */
export const difficulty = (run: RunState): number => run.squares.filter((q) => q.state === 'mended').length + run.seams;

export const turnRng = (run: RunState, label: string): Rng => new Rng((run.seed ^ hashString(`${label}:${difficulty(run)}`)) >>> 0);

export const mendSquare = (run: RunState, q: Square, quick: boolean): { lost: Square[]; loosened: Square[] } => {
  const saved = q.state === 'loose';
  q.state = 'mended';
  run.at = idx(q.c, q.r);
  run.stats.mended++;
  if (saved) run.buttons += 4;
  run.clock += quick ? QUICK_COST : SQUARE_COST;
  const fray = spreadFray(run, turnRng(run, 'fray'), run.looseThreads >= 6 ? 2 : 1);
  if (run.clock >= NIGHT && run.seams < BANDS) run.over = 'dawn';
  return fray;
};

export const crossSeam = (run: RunState): void => {
  run.seams++;
  run.clock += SEAM_COST;
  for (const q of run.squares) if (q.state === 'loose') q.state = 'faded';
  if (run.seams >= BANDS) run.over = 'finished';
  else if (run.clock >= NIGHT) run.over = 'dawn';
};

/** Simple weighted patch source: plain squares mostly offer plain patches, snarls fine ones. */
export const patchSource = (patches: Map<string, PatchDef>, unlocked?: Set<string>): QuiltSource['patch'] => (rng, fabric, band, fine) => {
  const pool = [...patches.values()].filter((p) => (!unlocked || unlocked.has(p.id)) && (p.rarity === 'heirloom' || p.fabric === fabric));
  const w = (p: PatchDef): number => (p.rarity === 'plain' ? (fine ? 0.25 : 1) : p.rarity === 'fine' ? (fine ? 1.4 : 0.32 + band * 0.08) : fine ? 0.12 : 0.02 + band * 0.012);
  return pool.length ? rng.weighted(pool, w).id : null;
};
