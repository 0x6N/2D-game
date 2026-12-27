// Turns a square of the quilt into a fight: which arena, which tears in what order, and who comes out.
import { Rng } from '../core/rng.ts';
import { clamp } from '../core/math.ts';
import { Arena } from '../sim/arena.ts';
import { World } from '../sim/world.ts';
import type { EnemyDef, PropDef, TearOpts } from '../sim/ents.ts';
import { EYELET_GAP } from '../sim/ents.ts';
import type { Layout } from '../content/layouts.ts';
import type { SquareType } from './types.ts';

export interface TearSpec extends TearOpts {
  burst: string[];
}

export interface RoomSpec {
  id: string;
  biome: string;
  type: SquareType | 'boss' | 'lesson';
  seed: number;
  mask: string[];
  start: { x: number; y: number };
  props: { def: string; x: number; y: number }[];
  furniture: { x: number; y: number }[];
  tears: TearSpec[];
  /** How many may be open at once. */
  concurrency: number;
  hpScale: number;
  rule: string;
  /** Seconds for a quick mend. */
  par: number;
}

export interface Roster {
  id: string;
  weight: number;
  /** Difficulty (0..20) at which it starts to appear. */
  from: number;
  /** Alive cap within one tear's brood. */
  max?: number;
}

export interface RoomSource {
  biome: string;
  layouts: Layout[];
  roster: Roster[];
  elites: string[];
  defs: Map<string, EnemyDef>;
}

/** Strain of an ordinary tear at difficulty d (squares + seams finished). */
export const strainAt = (d: number): number => 44 * Math.pow(1.165, d) + d * 3;
/** Creature health multiplier at difficulty d. */
export const hpAt = (d: number): number => Math.pow(1.105, d);

const CELL = 160;

export const makeRoom = (seed: number, type: SquareType, d: number, src: RoomSource, rule = '', hard = 0): RoomSpec => {
  const rng = new Rng(seed).fork('room');
  const small = d < 2;
  const pool = src.layouts.filter((l) => (small ? l.size <= 2 : true) && (type === 'snarl' ? l.size >= 2 : true));
  const lay = rng.pick(pool);
  // Mirror for variety.
  const mx = rng.chance(0.5);
  const rows = lay.rows.map((r) => (mx ? [...r].reverse().join('') : r));
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  const mask = rows.map((r) => r.replace(/[^.]/g, '#').padEnd(w, '.'));
  const pos = (i: number, j: number): { x: number; y: number } => ({ x: (i - (w - 1) / 2) * CELL, y: (j - (h - 1) / 2) * CELL });
  const slots: { x: number; y: number; i: number; j: number }[] = [], props: RoomSpec['props'] = [], furniture: { x: number; y: number }[] = [];
  let start = { x: 0, y: 0 };
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const p = pos(i, j);
    if (ch === 'T') slots.push({ ...p, i, j });
    else if (ch === 'R') props.push({ def: 'reel', ...p });
    else if (ch === 'B') props.push({ def: 'bigbutton', ...p });
    else if (ch === 'X') furniture.push(p);
    else if (ch === 'P') start = p;
  }));
  const floor = (i: number, j: number): boolean => j >= 0 && j < h && mask[j]?.[i] === '#';
  rng.shuffle(slots);
  // First tears open away from the doll.
  slots.sort((a, b) => Math.hypot(b.x - start.x, b.y - start.y) - Math.hypot(a.x - start.x, a.y - start.y) + rng.spread(160));

  const count = clamp(Math.round(2.7 + d * 0.13 + (type === 'snarl' ? 0.8 : 0)), 2, Math.min(6, slots.length + 2));
  const roster = src.roster.filter((q) => q.from <= d);
  const tears: TearSpec[] = [];
  for (let k = 0; k < count; k++) {
    const s = slots[k % slots.length]!;
    // Lie along whichever axis has more room to lunge across.
    const across = (ang: number): number => {
      let n = 0;
      for (const sd of [-1, 1]) {
        const i = s.i + Math.round(-Math.sin(ang) * sd), j = s.j + Math.round(Math.cos(ang) * sd);
        if (floor(i, j)) n++;
      }
      return n;
    };
    const opts = [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].map((a) => ({ a, n: across(a) + rng.next() * 0.9 })).sort((a, b) => b.n - a.n);
    const ang = opts[0]!.a + rng.spread(0.32);
    // Pull in from the void a little.
    let cx = s.x, cy = s.y;
    if (!floor(s.i, s.j - 1)) cy += 34;
    if (!floor(s.i, s.j + 1)) cy -= 34;
    if (!floor(s.i - 1, s.j)) cx += 34;
    if (!floor(s.i + 1, s.j)) cx -= 34;
    const eyelets = clamp(3 + (rng.chance(0.55 + d * 0.02) ? 1 : 0) + (d > 9 && rng.chance(0.4) ? 1 : 0), 3, 5);
    const budget = 6 + d * 0.85 + (type === 'snarl' ? 2.5 : 0) + hard;
    const pick = (max: number): string => rng.weighted(roster.filter((q) => (src.defs.get(q.id)?.cost ?? 1) <= max), (q) => q.weight).id;
    const burst: string[] = [];
    let left = budget;
    while (left >= 1 && burst.length < 9) {
      const id = pick(left);
      const cap = roster.find((q) => q.id === id)?.max ?? 9;
      if (burst.filter((b) => b === id).length >= cap) {
        left -= 0.5;
        continue;
      }
      burst.push(id);
      left -= src.defs.get(id)?.cost ?? 1;
    }
    const brood: string[] = [];
    for (let i = 0; i < 5; i++) brood.push(pick(i === 2 ? 6 : 3));
    tears.push({
      x: cx, y: cy, ang, eyelets, burst, brood,
      strain: Math.round(strainAt(d) * (0.78 + eyelets * 0.07) * rng.range(0.92, 1.1) * (k === 0 ? 0.85 : 1)),
      every: Math.max(1.3, 2.9 - d * 0.08), cap: 4 + Math.floor(d / 5), first: 2.2, opensAt: k === 0 ? 0.55 : 0.25,
    });
  }
  if (type === 'snarl' && src.elites.length) tears[Math.min(1, tears.length - 1)]!.burst.unshift(`*${rng.pick(src.elites)}`);
  void EYELET_GAP;
  return {
    id: lay.id, biome: src.biome, type, seed, mask, start, props, furniture, tears, concurrency: d < 1 ? 1 : d < 9 ? 2 : 3,
    hpScale: hpAt(d) * (1 + hard * 0.08), rule, par: 16 + count * 9,
  };
};

/** Opens tears one after another, keeping `concurrency` going until all are shut. */
export function* director(w: World, spec: RoomSpec): Generator<void, void, void> {
  let next = 0, hold = 0;
  while (true) {
    const open = w.tears.filter((t) => !t.dead).length;
    hold -= w.dt;
    if (next < spec.tears.length && open < spec.concurrency && hold <= 0) {
      w.addTear(spec.tears[next]!);
      next++;
      hold = next < spec.concurrency ? 1.4 : 0.9;
    }
    if (next >= spec.tears.length && open === 0) break;
    yield;
  }
  w.clear();
}

export const buildWorld = (spec: RoomSpec, defs: Map<string, EnemyDef>, props: Record<string, PropDef>, furnish?: (w: World, spec: RoomSpec, rng: Rng) => void): World => {
  const w = new World(new Arena(spec.mask, CELL), spec.seed, defs);
  w.hpScale = spec.hpScale;
  w.autoClear = false;
  w.tearTotal = spec.tears.length;
  const p = w.player;
  p.x = p.px = spec.start.x;
  p.y = p.py = spec.start.y;
  for (const q of spec.props) w.addProp(props[q.def]!, q.x, q.y);
  furnish?.(w, spec, new Rng(spec.seed).fork('furnish'));
  w.script = director(w, spec);
  return w;
};

export const buildBoss = (b: import('../content/biomes/types.ts').BossDef, d: number, seed: number, defs: Map<string, EnemyDef>): World => {
  const w = new World(new Arena(b.mask, CELL), seed, defs);
  w.hpScale = hpAt(d);
  w.autoClear = false;
  w.player.x = w.player.px = b.start.x;
  w.player.y = w.player.py = b.start.y;
  b.setup(w, d);
  w.script = b.script(w, d);
  return w;
};
