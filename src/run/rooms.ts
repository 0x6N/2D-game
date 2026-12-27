// Turns a square of the quilt into a fight: which arena, which tears in what order, and who comes out.
import { Rng } from '../core/rng.ts';
import { clamp } from '../core/math.ts';
import { Arena } from '../sim/arena.ts';
import { World } from '../sim/world.ts';
import type { EnemyDef, PropDef, TearOpts } from '../sim/ents.ts';
import { EYELET_GAP } from '../sim/ents.ts';
import type { Layout } from '../content/layouts.ts';
import type { SquareType } from './types.ts';
import type { ShapeId } from '../sim/patterns.ts';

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
  /** How many small creatures may be winding up at once. */
  nerve: number;
  /** How much faster than they might they get to their first go. */
  eager: number;
  /** Some of them hop out of the needle's way, once. */
  wary: boolean;
  /** How briskly they walk. */
  pace: number;
  /** Reach of a tear's breath, 0 for harmless. */
  breath: number;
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
  /** Figures a tear may ask for: the ones the player has already sewn. */
  figures?: readonly ShapeId[];
  /** The glass is taller than it is wide: long squares are laid out standing up. A quilt has no top, and nothing in it minds. */
  tall?: boolean;
}

/** Strain of an ordinary tear at depth d (see depthAt in run.ts: about 0 at the hem, 18 at the top). */
// (`rooms`: a little more on top for every step up in ordinary squares, which have nobody holding the seam to make them hard.)
export const STRAIN = { base: 170, grow: 1.16, more: 10, rooms: 0.012 };
export const strainAt = (d: number): number => STRAIN.base * Math.pow(STRAIN.grow, d) + d * STRAIN.more;
/** Creature health multiplier at difficulty d. */
export const hpAt = (d: number): number => Math.pow(1.1, d);

/** How hard the Fray presses, by depth. One place, so it can be measured and moved: see tools/pressure.ts. */
export const PRESS = {
  /** Attackers winding up at once: base, and one more every so many steps of depth. */
  nerve: 2, nerveEvery: 4,
  /** Extra walking speed per step of depth. */
  pace: 0.014,
  /** One in this many of what keeps coming has teeth, down to `teethMin` at the top. */
  teeth: 8, teethMin: 3,
  /** From this depth a tear's breath knocks you down, out to this far, and a little farther with every step up. */
  breathFrom: 2.4, breath: 88, breathMore: 3.2,
  /** From this depth they stop dawdling, and get to their first go at her so much faster with every step up. */
  eagerFrom: 7, eager: 0.22,
  /** And from this depth the quicker ones have begun to watch the needle: see World.startle. */
  wary: 8.5,
  /** From here a tear that asks for a figure feels only half of any other. */
  choosy: 8.5,
  /** What an open tear lets out at a breath, how many of its own it will have about at once, and the seconds between: at the hem, and how much is added (or taken off) for a step up. */
  gust: 4, gustMore: 0.125, crowd: 8, crowdMore: 0.167, lull: 4.8, lullLess: 0.09, lullMin: 3,
};
export const eagerAt = (d: number): number => 1 + PRESS.eager * Math.max(0, d - PRESS.eagerFrom);
/** Quick work is a square mended in under so many seconds, and so many more for every tear in it: twenty minutes off the night instead of thirty. */
export const PAR = { base: 5, tear: 4.2 };
export const breathAt = (d: number): number => (d < PRESS.breathFrom ? 0 : PRESS.breath + PRESS.breathMore * d);
export const nerveAt = (d: number): number => PRESS.nerve + Math.floor(d / PRESS.nerveEvery);
export const paceAt = (d: number): number => 1 + PRESS.pace * d;

const CELL = 160;

export const makeRoom = (seed: number, type: SquareType, d: number, src: RoomSource, rule = ''): RoomSpec => {
  const rng = new Rng(seed).fork('room');
  const small = d < 2;
  const pool = src.layouts.filter((l) => (small ? l.size <= 2 : true) && (type === 'snarl' ? l.size >= 2 : true));
  const lay = rng.pick(pool);
  // Mirror for variety.
  const mx = rng.chance(0.5);
  let rows = lay.rows.map((r) => (mx ? [...r].reverse().join('') : r));
  // (Except the washing, which has to hang.)
  const wide = Math.max(...rows.map((r) => r.length));
  if (src.tall && wide > 5 && wide > rows.length && lay.id !== 'washday') rows = Array.from({ length: wide }, (_, i) => rows.map((r) => r[i] ?? '.').join(''));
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

  const count = clamp(Math.round(2.6 + d * 0.09 + (type === 'snarl' ? 0.6 : 0)), 2, Math.min(5, slots.length + 1));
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
    const budget = 9 + d * 0.8;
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
    // A few of what keeps coming are something with teeth; the rest is there to be strung.
    const teeth = Math.max(PRESS.teethMin, Math.round(PRESS.teeth - ((PRESS.teeth - PRESS.teethMin) * d) / 16));
    for (let i = 0; i < 16; i++) brood.push(pick(i % teeth === Math.min(5, teeth - 1) ? 6 : 2));
    tears.push({
      x: cx, y: cy, ang, eyelets, burst, brood,
      strain: Math.round(strainAt(d) * (1 + STRAIN.rooms * d) * (0.78 + eyelets * 0.07) * rng.range(0.92, 1.1) * (k === 0 ? 0.85 : 1)),
      every: Math.max(PRESS.lullMin, PRESS.lull - d * PRESS.lullLess), cap: Math.floor(PRESS.crowd + d * PRESS.crowdMore), gust: Math.floor(PRESS.gust + d * PRESS.gustMore), first: 3.4, opensAt: k === 0 ? 0.55 : 0.25,
    });
  }
  // One tear a room is choosy about how it is closed.
  if (d >= 1.5 && count >= 3) {
    const want = (src.figures ?? ['running', 'cross']) as readonly ShapeId[], ease: Record<ShapeId, number> = { running: 3, cross: 3, zigzag: 2, snowflake: 1.6, basket: 1.2, star: 0.7 };
    const t = tears[rng.int(1, count - 1)]!;
    if (want.length) t.swatch = rng.weighted([...want], (q) => ease[q]);
    // From the middle of the quilt up it means it.
    if (d >= PRESS.choosy) t.stubborn = 0.5;
  }
  // Now and then somebody has left pins in: set out like the corners of a figure, for whoever can see it.
  if (d >= 1 && rng.chance(0.42)) {
    const sets: [number, number][][] = [
      Array.from({ length: 5 }, (_, i): [number, number] => [Math.cos(-Math.PI / 2 + (i * Math.PI * 2) / 5) * 122, Math.sin(-Math.PI / 2 + (i * Math.PI * 2) / 5) * 122]),
      Array.from({ length: 6 }, (_, i): [number, number] => [Math.cos((i * Math.PI) / 3) * 116, Math.sin((i * Math.PI) / 3) * 116]),
      [[-46, -112], [46, -112], [-46, 112], [46, 112], [-112, -46], [-112, 46], [112, -46], [112, 46]],
    ];
    const set = rng.pick(sets), busy = [...slots.map((s) => ({ x: s.x, y: s.y, r: 90 })), ...props.map((q) => ({ ...q, r: 60 })), ...furniture.map((q) => ({ ...q, r: 60 })), { ...start, r: 40 }];
    let best: { x: number; y: number } | null = null, bs = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (floor(i, j)) for (const [ox, oy] of [[0, 0], [CELL / 2, 0], [0, CELL / 2]] as const) {
      const c = { x: pos(i, j).x + ox, y: pos(i, j).y + oy }, pts = set.map(([x, y]) => ({ x: c.x + x, y: c.y + y }));
      const ok = pts.every((q) => floor(Math.round(q.x / CELL + (w - 1) / 2), Math.round(q.y / CELL + (h - 1) / 2)));
      if (!ok) continue;
      let v = 1 + rng.next() * 0.4;
      for (const q of pts) for (const b of busy) if (Math.hypot(q.x - b.x, q.y - b.y) < b.r) v -= 0.3;
      if (v > bs) {
        bs = v;
        best = c;
      }
    }
    if (best) for (const [x, y] of set) props.push({ def: 'pearl', x: best.x + x, y: best.y + y });
  }
  // A Snarl: something knotted lives there. It comes out of the first tear and holds it open, and that tear wants one figure and hardly feels the rest.
  if (type === 'snarl') {
    const t = tears[0]!, want = (src.figures ?? ['running', 'cross']) as readonly ShapeId[], ask: Record<ShapeId, number> = { running: 1.4, cross: 3, zigzag: 3, snowflake: 2.4, basket: 1.8, star: d > 12 ? 1.2 : 0.5 };
    if (src.elites.length) t.burst.unshift(`*${rng.pick(src.elites)}`);
    for (const q of tears) q.swatch = q.stubborn = undefined;
    t.swatch = want.length ? rng.weighted([...want], (q) => ask[q]) : 'cross';
    t.stubborn = 0.35;
  }
  void EYELET_GAP;
  return {
    id: lay.id, biome: src.biome, type, seed, mask, start, props, furniture, tears, concurrency: d < 1 ? 1 : d < 9 ? 2 : 3,
    hpScale: hpAt(d), nerve: nerveAt(d), eager: eagerAt(d), wary: d >= PRESS.wary || type === 'snarl', pace: paceAt(d), breath: breathAt(d), rule, par: PAR.base + count * PAR.tear,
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
    } else if (next >= spec.tears.length && open === 0) break;
    yield;
  }
  w.clear();
}

export const buildWorld = (spec: RoomSpec, defs: Map<string, EnemyDef>, props: Record<string, PropDef>, furnish?: (w: World, spec: RoomSpec, rng: Rng) => void): World => {
  const w = new World(new Arena(spec.mask, CELL), spec.seed, defs);
  w.hpScale = spec.hpScale;
  w.nerve = spec.nerve;
  w.pace = spec.pace;
  w.breath = spec.breath;
  w.eager = spec.eager;
  w.wary = spec.wary;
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

export const buildBoss = (b: import('../content/biomes/types.ts').BossDef, d: number, seed: number, defs: Map<string, EnemyDef>, lean = 0): World => {
  const w = new World(new Arena(b.mask, CELL), seed, defs);
  w.n['lean'] = Math.min(lean, b.leans?.length ?? 0);
  w.hpScale = hpAt(d);
  w.nerve = nerveAt(d);
  w.pace = paceAt(d);
  w.autoClear = false;
  w.player.x = w.player.px = b.start.x;
  w.player.y = w.player.py = b.start.y;
  b.setup(w, d);
  w.script = b.script(w, d);
  return w;
};
