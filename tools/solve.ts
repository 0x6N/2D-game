// Proves the One Pull puzzles, and does their sums. node tools/run.mjs tools/solve.ts <command> [ids|t0..t4|all] [effort=1]
//   write    work out what every pull must be worth and one way of getting there; rewrites the table in src/content/trials.ts
//   check    solve again from scratch, replay the answer in the real World, count the ways, measure how hard it is to stumble on
//   explore  what a pull can be worth here, figure by figure
//   audit    the fast lunge used for searching against the real one, a few hundred hands each
//   show     play the answers in the table, as they stand, in the real World: what somebody who asks to be shown will see
// Everything is scored by the game's own Thread and World.tally, so when the rules move the puzzles can follow: run `write`.
import { readFileSync, writeFileSync } from 'node:fs';
import { type PullPuzzle, DUMMIES, LAYOUTS_1P, PUZZLES, TRIAL_PROPS, puzzleWorld } from '../src/content/trials.ts';
import { Arena } from '../src/sim/arena.ts';
import type { World } from '../src/sim/world.ts';
import { Thread, type Tally } from '../src/sim/thread.ts';
import type { Ent } from '../src/sim/types.ts';
import { EYELET_GAP, type Tear } from '../src/sim/ents.ts';
import { DT, noInput, type PlayerInput } from '../src/sim/types.ts';
import { PATTERNS } from '../src/sim/patterns.ts';
import { baseStats } from '../src/sim/stats.ts';
import { TAU, angleDiff, clamp, pointInPolygon, segCircle, segIntersect, segT } from '../src/core/math.ts';
import { Rng, hashString } from '../src/core/rng.ts';

// Names that only exist once the figures have been read into the core (shape, set, touch, reach).
interface Shape { id: string; rank: number; mult: number }
type NewThread = Thread & { read(l: object): void; touch(e: Ent, u: number, ox: number, oy: number): void; shape: Shape | null; ends: unknown[] };
type NewTally = Tally & { shape: Shape | null; set: { id: string } | null };
type NewStroke = { hits: number; loaded: boolean };
if (!('read' in Thread.prototype)) throw new Error('tools/solve.ts needs the core with figures in it (Thread.read)');

// Every lunge is at full stretch: a stick or a thumb cannot stop one short, so no answer may depend on it.
const ST = baseStats(), LUNGE = ST.lungeDist, TIP = 24, BODY = 14, HOP = 96, PR = ST.pierceRadius, GRID = 16;

// ------------------------------------------------------------------ the still life as the solver sees it

interface Obj { i: number; bit: number; kind: string; x: number; y: number; r: number; pad: number; k: number; foe: boolean; hard: 0 | 1 | 2; face: number; ent: Ent }
interface Rip { i: number; x: number; y: number; dx: number; dy: number; len: number; n: number; k: number; ent: Tear }
interface Scene { p: PullPuzzle; w: World; objs: Obj[]; rips: Rip[]; arena: Arena; need: number; prick: number; solids: Obj[]; walk: Int16Array; gw: number; gh: number; cx: number; cy: number }

const FOES = new Map(DUMMIES.map((d) => [d.id, d]));

/** `p` with hp as "times over": the solver works in multiples and finds the number. */
const readScene = (p: PullPuzzle): Scene => {
  const w = puzzleWorld(p), objs: Obj[] = [], rips: Rip[] = [], arena = w.arena;
  for (let i = 0; i < 4; i++) w.step(noInput());
  let ei = 0, pi = 0, ti = 0;
  for (const t of p.things) {
    if (t.kind === 'tear') {
      const a = ((t.ang ?? 0) * Math.PI) / 180, n = t.n ?? 3;
      rips.push({ i: rips.length, x: t.x, y: t.y, dx: Math.cos(a), dy: Math.sin(a), len: n * EYELET_GAP + 24, n, k: t.hp ?? 1, ent: w.tears[ti++]! });
      continue;
    }
    const f = FOES.has(t.kind), ent: Ent = f ? w.enemies[ei++]! : w.props[pi++]!;
    objs.push({ i: objs.length, bit: 1 << objs.length, kind: t.kind, x: t.x, y: t.y, r: ent.r, pad: f ? PR : PR * 0.7, k: t.hp ?? 0, foe: f, hard: t.kind === 'post' || t.kind === 'jar' ? 1 : t.kind === 'guard' ? 2 : 0, face: ((t.ang ?? 90) * Math.PI) / 180, ent });
  }
  if (objs.length > 30) throw new Error(`${p.id}: too many things`);
  for (const a of objs) {
    if (!arena.inside(a.x, a.y, a.r * 0.8)) console.log(`  ! ${p.id}: ${a.kind} at ${a.x},${a.y} is off the cloth`);
    for (const b of objs) if (a.i < b.i && Math.hypot(a.x - b.x, a.y - b.y) < (a.foe && b.foe ? (a.r + b.r) * 0.86 : a.r + b.r - 4) + 1) console.log(`  ! ${p.id}: ${a.kind} at ${a.x},${a.y} is standing on ${b.kind} at ${b.x},${b.y}`);
  }
  let need = 0, prick = 0, cx = 0, cy = 0;
  for (const o of objs) {
    cx += o.x / objs.length;
    cy += o.y / objs.length;
    if (!o.foe) continue;
    need |= o.bit;
    if (o.hard !== 1) prick |= o.bit;
  }
  const solids = objs.filter((o) => !o.foe && TRIAL_PROPS[o.kind]!.solid);
  const gw = Math.ceil(arena.w / GRID), gh = Math.ceil(arena.h / GRID), walk = new Int16Array(gw * gh);
  const s: Scene = { p, w, objs, rips, arena, need, prick, solids, walk, gw, gh, cx, cy };
  let id = 0;
  for (let k = 0; k < walk.length; k++) walk[k] = free(s, arena.x0 + ((k % gw) + 0.5) * GRID, arena.y0 + (Math.floor(k / gw) + 0.5) * GRID) ? -1 : 0;
  for (let k = 0; k < walk.length; k++) {
    if (walk[k] !== -1) continue;
    id++;
    const open = [k];
    walk[k] = id;
    while (open.length) {
      const q = open.pop()!, x = q % gw, y = Math.floor(q / gw);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy, m = ny * gw + nx;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh || walk[m] !== -1) continue;
        walk[m] = id;
        open.push(m);
      }
    }
  }
  return s;
};
/** Can she stand here? */
const free = (s: Scene, x: number, y: number): boolean => {
  if (!s.arena.inside(x, y, BODY)) return false;
  for (const o of s.solids) if (Math.hypot(o.x - x, o.y - y) < o.r + BODY * 0.75) return false;
  for (const t of s.rips) {
    const hx = t.dx * (t.len / 2 - 8), hy = t.dy * (t.len / 2 - 8), k = segT(x, y, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
    if (Math.hypot(t.x - hx + hx * 2 * k - x, t.y - hy + hy * 2 * k - y) < 25) return false;
  }
  return true;
};
/** Which stretch of walkable cloth this is on (0: none). */
const comp = (s: Scene, x: number, y: number): number => {
  const cx = Math.floor((x - s.arena.x0) / GRID), cy = Math.floor((y - s.arena.y0) / GRID), at = (i: number, j: number): number => (i < 0 || j < 0 || i >= s.gw || j >= s.gh ? 0 : s.walk[j * s.gw + i]!);
  if (at(cx, cy)) return at(cx, cy);
  for (let r = 1; r <= 2; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (at(cx + dx, cy + dy)) return at(cx + dx, cy + dy);
  return 0;
};

// ------------------------------------------------------------------ one lunge, fast

interface Cand {
  x0: number; y0: number; x1: number; y1: number; ang: number; reach: number;
  /** Things gone through, in order, and how far along each hangs. */
  hits: number[]; us: number[]; mask: number;
  /** Tears crossed: which, where, and what is needed to say how far along the stitch is. */
  rips: { t: number; cx: number; cy: number; px: number; py: number; drawn: number }[];
  from: number; to: number;
  /** Where she ends up standing. */
  ex: number; ey: number;
  blocked: boolean;
}

/** Same steps, same order, same numbers as World.startLunge / stepLunge / sweepPierce. `audit` checks that it is so. */
const lunge = (s: Scene, x0: number, y0: number, ang: number, reach = LUNGE): Cand => {
  const c = Math.cos(ang), n = Math.sin(ang), { objs, rips, arena } = s, m = BODY * 0.8;
  let far = 0;
  for (let d = clamp(reach, HOP, LUNGE); d > 0; d -= 6) if (arena.inside(x0 + c * d, y0 + n * d, m)) {
    far = d;
    break;
  }
  const dur = Math.max(0.05, ST.lungeTime * (far / LUNGE));
  let px = x0, py = y0, gone = 0, lt = 0, live = true, mask = 0, blocked = false, seen = 0;
  const hits: number[] = [], us: number[] = [], cross: Cand['rips'] = [];
  const sweep = (ax: number, ay: number, bx: number, by: number): void => {
    let found: { o: Obj | null; q: Rip | null; t: number; cx: number; cy: number }[] | null = null;
    for (const o of objs) {
      if (mask & o.bit) continue;
      const t = segCircle(ax, ay, bx, by, o.x, o.y, o.r + o.pad);
      if (t >= 0) (found ??= []).push({ o, q: null, t, cx: 0, cy: 0 });
    }
    for (const q of rips) {
      if (seen & (1 << q.i)) continue;
      const hx = q.dx * (q.len / 2 + 6), hy = q.dy * (q.len / 2 + 6), h = segIntersect(ax, ay, bx, by, q.x - hx, q.y - hy, q.x + hx, q.y + hy);
      if (h) (found ??= []).push({ o: null, q, t: h.t, cx: ax + (bx - ax) * h.t, cy: ay + (by - ay) * h.t });
    }
    if (!found) return;
    // The game looks at foes first, then props, then tears; ties keep that order.
    if (found.length > 1) found.sort((a, b) => a.t - b.t || Number(b.o?.foe ?? false) - Number(a.o?.foe ?? false));
    for (const f of found) {
      if (!live) return;
      const o = f.o, ex = o ? o.x : f.q!.x, ey = o ? o.y : f.q!.y, drawn = Math.hypot(px - x0, py - y0), ahead = (ex - px) * c + (ey - py) * n;
      if (o) {
        if (o.hard === 1 || (o.hard === 2 && Math.abs(angleDiff(o.face, Math.atan2(-n, -c))) < Math.PI / 2)) {
          blocked = true;
          live = false;
          return;
        }
        mask |= o.bit;
        hits.push(o.i);
        us.push(drawn + ahead);
      } else {
        seen |= 1 << f.q!.i;
        cross.push({ t: f.q!.i, cx: f.cx, cy: f.cy, px, py, drawn });
      }
      const want = ahead + (o ? o.r + BODY + 6 : 34), left = far - gone;
      if (want > left) {
        const go = left + Math.min(want - left, 110);
        if (arena.inside(px + c * go, py + n * go, m)) far = gone + go;
      }
    }
  };
  sweep(px, py, px + c * TIP, py + n * TIP);
  while (live) {
    lt += DT;
    const k = Math.min(1, lt / dur), d = (1 - (1 - k) ** 1.7) * far, step = Math.max(0, d - gone);
    gone = d;
    const ox = px, oy = py;
    px += c * step;
    py += n * step;
    sweep(ox, oy, px + c * TIP, py + n * TIP);
    if (k >= 1) live = false;
  }
  // Where the feet come to rest: out of solids, and knocked back if something was hard.
  let ex = px, ey = py;
  if (blocked) {
    let kx = -c * 330, ky = -n * 330;
    for (let i = 0; i < 70; i++) {
      kx *= Math.exp(-9 * DT);
      ky *= Math.exp(-9 * DT);
      [ex, ey] = settle(s, ex + kx * DT, ey + ky * DT);
    }
  }
  [ex, ey] = settle(s, ex, ey);
  return { x0, y0, x1: px, y1: py, ang, reach, hits, us, mask, rips: cross, from: comp(s, x0, y0), to: comp(s, ex, ey), ex, ey, blocked };
};
const settle = (s: Scene, x: number, y: number): [number, number] => {
  for (const o of s.solids) {
    const rr = o.r + BODY * 0.75, d = Math.hypot(x - o.x, y - o.y);
    if (d < rr) {
      x = o.x + ((x - o.x) / (d || 1)) * rr;
      y = o.y + ((y - o.y) / (d || 1)) * rr;
    }
  }
  for (const t of s.rips) {
    const hx = t.dx * (t.len / 2 - 8), hy = t.dy * (t.len / 2 - 8), k = segT(x, y, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
    const qx = t.x - hx + hx * 2 * k, qy = t.y - hy + hy * 2 * k, d = Math.hypot(x - qx, y - qy);
    if (d < 24) {
      const nx = d > 0.01 ? (x - qx) / d : -t.dy, ny = d > 0.01 ? (y - qy) / d : t.dx;
      x = qx + nx * 24;
      y = qy + ny * 24;
    }
  }
  const q = s.arena.resolve(x, y, BODY);
  return [q.x, q.y];
};

// ------------------------------------------------------------------ what a thread is worth: ask the game

interface Score {
  T: number; on: number; beads: number;
  /** object index, -1 cloth, -2-i tear */
  anchor: number;
  shape: string; set: string; nx: number;
  /** The highest number this hand would satisfy. 0 if anything is left out. */
  mark: number;
  /** New things strung by each lunge, and what the loops caught. */
  fresh: number[]; ring: number;
}

const worth = (s: Scene, seq: readonly Cand[]): Score => {
  const { objs, w } = s, th = new Thread() as NewThread, fresh: number[] = [];
  let on = 0, ring = 0;
  for (const t of w.tears) t.eyelets.fill(0);
  for (let k = 0; k < seq.length; k++) {
    const c = seq[k]!;
    let f = 0;
    th.begin(c.x0, c.y0, 0);
    const st = th.strokes[k] as unknown as NewStroke;
    for (const l of th.extend(c.x0, c.y0, c.x1, c.y1) as unknown as { poly?: number[] }[]) {
      if (!l.poly) continue;
      for (const o of objs) if (o.foe && !((on | ring) & o.bit) && pointInPolygon(o.x, o.y, l.poly)) {
        ring |= o.bit;
        th.beads.push({ ent: o.ent, how: 'ringed', k, u: 1e4, hx: o.x, hy: o.y, t: 0 });
      }
    }
    for (let i = 0; i < c.hits.length; i++) {
      const o = objs[c.hits[i]!]!, u = c.us[i]!;
      th.touch(o.ent, u, 0, 0);
      st.loaded = true;
      if (on & o.bit) continue;
      if (ring & o.bit) {
        ring &= ~o.bit;
        th.beads = th.beads.filter((b) => b.ent !== o.ent);
      }
      on |= o.bit;
      f |= o.bit;
      th.beads.push({ ent: o.ent, how: 'pierced', k, u, hx: o.x, hy: o.y, t: 0 });
      st.hits++;
    }
    for (const q of c.rips) {
      st.loaded = true;
      const r = s.rips[q.t]!, t = r.ent;
      let bi = -1, bd = 1600;
      for (let i = 0; i < r.n; i++) {
        if (t.eyelets[i]) continue;
        const e = t.eyeletPos(i), d = (e.x - q.cx) ** 2 + (e.y - q.cy) ** 2;
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      const at = bi >= 0 ? t.eyeletPos(bi) : { x: q.cx, y: q.cy }, u = q.drawn + (at.x - q.px) * Math.cos(c.ang) + (at.y - q.py) * Math.sin(c.ang);
      th.touch(t, u, at.x - t.x, at.y - t.y);
      if (bi < 0) continue;
      t.eyelets[bi] = 1;
      th.laces.push({ tear: t, eyelet: bi, k, u });
    }
    th.drawing = false;
    fresh.push(f);
  }
  th.sort();
  th.read({});
  const t = w.tally(th) as NewTally, a = th.anchor();
  let anchor = -1;
  if (a?.ent) anchor = a.ent.etype === 'tear' ? -2 - s.rips.findIndex((r) => r.ent === a.ent) : objs.findIndex((o) => o.ent === a.ent);
  let mark = t.beads ? Infinity : 0;
  for (const o of objs) {
    if (!o.foe) continue;
    if (!((on | ring) & o.bit) || (o.kind === 'tin' && t.shape?.id !== 'running')) mark = 0;
    else mark = Math.min(mark, (t.total * (anchor === o.i ? 2 : 1)) / o.k);
  }
  if (s.rips.length) {
    // Laced and finished on, or it does not shut.
    const hit = w.strikes(th, t, a);
    for (const r of s.rips) mark = hit?.tear === r.ent ? Math.min(mark, hit.net / r.k) : 0;
  }
  const nx = (th.crossings as unknown[]).length;
  return { T: t.total, on, beads: t.beads, anchor, shape: t.shape?.id ?? '', set: t.set?.id ?? '', nx, mark: mark === Infinity ? 0 : mark, fresh, ring };
};

// ------------------------------------------------------------------ lunges worth considering

const canStart = (s: Scene, x: number, y: number): boolean => free(s, x, y) && comp(s, x, y) > 0;

const candidates = (s: Scene, rng: Rng, lots: number): Cand[] => {
  const out = new Map<string, Cand>(), { objs, rips } = s;
  if (s.p.still) return [];
  const put = (x: number, y: number, a: number): void => {
    if (!canStart(s, x, y)) return;
    const c = lunge(s, x, y, a), k = `${c.hits.join()}|${Math.round(c.x0 / 12)},${Math.round(c.y0 / 12)},${Math.round(c.x1 / 12)},${Math.round(c.y1 / 12)}`;
    if (!out.has(k)) out.set(k, c);
  };
  // Lines through pairs of things are what a person sees.
  const pts: { x: number; y: number }[] = objs.filter((o) => o.kind !== 'post').map((o) => ({ x: o.x, y: o.y }));
  for (const t of rips) for (let i = 0; i < t.n; i++) {
    const u = (i - (t.n - 1) / 2) * EYELET_GAP;
    pts.push({ x: t.x + t.dx * u, y: t.y + t.dy * u });
  }
  for (const A of pts) for (const B of pts) {
    if (A === B) continue;
    const a = Math.atan2(B.y - A.y, B.x - A.x), c = Math.cos(a), n = Math.sin(a), d = Math.hypot(B.x - A.x, B.y - A.y);
    if (d > 420) continue;
    for (const off of [0, -17, 17]) for (const back of [22, 55, 105, 160, 212]) {
      const j = rng.spread(6), k = rng.spread(12);
      put(A.x - c * (back + k) - n * (off + j), A.y - n * (back + k) + c * (off + j), a + rng.spread(0.02));
    }
  }
  for (const A of pts) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU + rng.spread(0.1), c = Math.cos(a), n = Math.sin(a);
    for (const back of [18, 70, 130, 200]) {
      const off = rng.spread(22), k = rng.spread(18);
      put(A.x - c * (back + k) - n * off, A.y - n * (back + k) + c * off, a);
    }
  }
  // Tangents: for drawing round what cannot be gone through.
  for (const o of objs) if (o.foe) for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + rng.spread(0.12), c = Math.cos(a), n = Math.sin(a);
    for (const off of [-1, 1]) for (const back of [65, 118, 172]) {
      const w = off * rng.range(36, 96), k = rng.spread(25);
      put(o.x - c * (back + k) - n * w, o.y - n * (back + k) + c * w, a);
    }
  }
  for (let i = 0; i < lots; i++) put(s.arena.x0 + rng.next() * s.arena.w, s.arena.y0 + rng.next() * s.arena.h, rng.angle());
  return [...out.values()];
};

const pop = (v: number): number => {
  let n = 0;
  for (; v; v &= v - 1) n++;
  return n;
};

// ------------------------------------------------------------------ search

interface Found { seq: Cand[]; sc: Score }
const classOf = (f: Found): string => `${f.sc.fresh.filter(Boolean).sort((a, b) => a - b).join('|')}>${f.sc.anchor}:${f.sc.shape}`;

type Bag = Map<string, Found>;
const keep = (bag: Bag, f: Found): void => {
  if (f.sc.mark <= 0) return;
  const k = classOf(f), was = bag.get(k);
  if (!was || f.sc.mark > was.sc.mark) bag.set(k, f);
};

/** Beam search over sequences of lunges. Everything that covers the still life goes in the bag. */
const beam = (s: Scene, bag: Bag, K: number, width: number, tries: number, rng: Rng, all: Cand[]): void => {
  const still = s.p.still === true, pools = new Map<number, Cand[]>();
  const poolOf = (id: number): Cand[] => {
    let p = pools.get(id);
    if (!p) pools.set(id, (p = all.filter((c) => c.from === id)));
    return p;
  };
  const fan = (x: number, y: number): Cand[] => {
    const n = 180, off = rng.next(), l: Cand[] = [];
    for (let i = 0; i < n; i++) l.push(lunge(s, x, y, ((i + off) / n) * TAU));
    return l;
  };
  let per = 1;
  for (const c of all) per = Math.max(per, pop(c.mask & s.prick));
  if (still) per = 5;
  let cur: Found[] = [{ seq: [], sc: worth(s, []) }];
  for (let d = 1; d <= K; d++) {
    const next: { f: Found; h: number }[] = [], left = K - d;
    for (const b of cur) {
      const at = b.seq[b.seq.length - 1], pool = still ? fan(at ? at.ex : s.p.start.x, at ? at.ey : s.p.start.y) : poolOf(at ? at.to : comp(s, s.p.start.x, s.p.start.y));
      if (!pool.length) continue;
      const open = s.prick & ~b.sc.on, n = still ? pool.length : Math.min(pool.length, left === 0 ? tries * 2 : tries), step = pool.length / n;
      let j = rng.next() * step;
      for (let i = 0; i < n; i++, j += step) {
        const c = pool[Math.floor(j) % pool.length]!;
        if (pop(open & ~c.mask) > left * per) continue;
        // A lunge through nothing new is only ever good for closing a ring, or for finishing on something.
        if (!(c.mask & ~b.sc.on) && !c.rips.length && d < 3 && s.need === s.prick && left > 0) continue;
        const seq = [...b.seq, c], f: Found = { seq, sc: worth(s, seq) };
        keep(bag, f);
        if (left === 0) continue;
        const got = pop((f.sc.on | f.sc.ring) & s.need), lace = seq.reduce((a, q) => a + q.rips.length, 0);
        next.push({ f, h: f.sc.T * (1 + 0.3 * got) * (1 + 0.12 * f.sc.nx) * (1 + 0.5 * lace) * (0.8 + rng.next() * 0.4) + rng.next() * 4 });
      }
    }
    next.sort((a, b) => b.h - a.h);
    const cap = new Map<string, number>(), most = Math.max(3, width / 24);
    cur = [];
    for (const n of next) {
      const k = `${n.f.sc.on},${n.f.sc.ring}`, m = cap.get(k) ?? 0;
      if (m >= most) continue;
      cap.set(k, m + 1);
      cur.push(n.f);
      if (cur.length >= width) break;
    }
  }
};

/** A line through a point at an angle, long enough to be a lunge. */
const across = (s: Scene, x: number, y: number, a: number, before: number): Cand | null => {
  const sx = x - Math.cos(a) * before, sy = y - Math.sin(a) * before;
  return canStart(s, sx, sy) ? lunge(s, sx, sy, a) : null;
};

/** Starting guesses in the shape of each figure, dropped on the still life at random. */
const sketch = (s: Scene, rng: Rng, K: number, all: Cand[]): Cand[] | null => {
  const o = rng.pick(s.objs), x = o.x * 0.5 + s.cx * 0.5 + rng.spread(70), y = o.y * 0.5 + s.cy * 0.5 + rng.spread(70), a0 = rng.angle(), out: (Cand | null)[] = [];
  const kind = K >= 5 ? rng.int(0, 5) : K === 4 ? rng.int(1, 5) : K === 3 ? rng.int(2, 4) : rng.int(3, 4);
  if (kind === 0) {
    // Star: tips on a circle, joined two apart.
    const r = rng.range(95, 165), sx = rng.range(0.85, 1.15), tip = (i: number): [number, number] => [x + Math.cos(a0 + (i * TAU) / 5) * r * sx, y + (Math.sin(a0 + (i * TAU) / 5) * r) / sx];
    for (let i = 0; i < 5; i++) {
      const p = tip((i * 2) % 5), q = tip((i * 2 + 2) % 5), a = Math.atan2(q[1] - p[1], q[0] - p[0]), on = rng.range(-14, 46), sx = p[0] + Math.cos(a) * on, sy = p[1] + Math.sin(a) * on;
      out.push(canStart(s, sx, sy) ? lunge(s, sx, sy, a) : null);
    }
  } else if (kind === 1) {
    // Basketweave: two one way, two across.
    const g = rng.range(34, 85), h = rng.range(34, 85), b = a0 + Math.PI / 2 + rng.spread(0.4);
    for (const [a, q, sd] of [[a0, b, -1], [b, a0, 1], [a0 + Math.PI, b, 1], [b + Math.PI, a0, -1]] as const) {
      const w = (a === a0 || a === a0 + Math.PI ? g : h) * sd;
      out.push(across(s, x + Math.cos(q) * w, y + Math.sin(q) * w, a, rng.range(90, 145)));
    }
  } else if (kind === 2) {
    // Snowflake.
    for (let i = 0; i < 3; i++) out.push(across(s, x + rng.spread(28), y + rng.spread(28), a0 + (i * Math.PI) / 3 + rng.spread(0.18) + (rng.chance(0.5) ? Math.PI : 0), rng.range(80, 155)));
  } else if (kind === 3) {
    for (let i = 0; i < 2; i++) out.push(across(s, x + rng.spread(30), y + rng.spread(30), a0 + i * (Math.PI / 2 + rng.spread(0.5)), rng.range(70, 160)));
  } else if (kind === 4) {
    for (let i = 0; i < Math.min(K, 3); i++) out.push(rng.pick(all.length ? all : [null as unknown as Cand]));
  } else {
    // Zigzag: left, right, left.
    const t = rng.range(0.55, 1.1), step = rng.range(50, 110), b = a0 + Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const k = i - 1.5;
      out.push(across(s, x + Math.cos(a0) * step * k, y + Math.sin(a0) * step * k, i % 2 ? a0 - t : a0 + t, rng.range(80, 140)));
    }
    void b;
  }
  while (out.length < K && all.length) out.splice(rng.int(0, out.length), 0, rng.pick(all));
  const seq = out.filter((c): c is Cand => c !== null && c !== undefined).slice(0, K);
  return seq.length ? seq : null;
};

/** Hill-climbing from sketches: finds the figures a beam walks past. */
const climb = (s: Scene, bag: Bag, K: number, starts: number, steps: number, rng: Rng, all: Cand[]): void => {
  if (s.p.still) return;
  const MULT = PATTERNS as unknown as Record<string, { base: number }>;
  const value = (sc: Score): number => sc.mark * 3 + (pop((sc.on | sc.ring) & s.need) - pop(s.need)) * 14 + sc.T * 0.35 + sc.nx * 1.5 + (MULT[sc.shape]?.base ?? 0) * 7 - (s.rips.length && sc.anchor > -2 ? 12 : 0);
  for (let z = 0; z < starts; z++) {
    let seq = sketch(s, rng, K, all);
    if (!seq || !seq.every((c, i) => i === 0 ? c.from === comp(s, s.p.start.x, s.p.start.y) : c.from === seq![i - 1]!.to)) continue;
    let sc = worth(s, seq), v = value(sc), dull = 0;
    for (let i = 0; i < steps && dull < steps * 0.45; i++) {
      const k = rng.int(0, seq.length - 1), c = seq[k]!, r = rng.next();
      let next: Cand[] = seq;
      if (r < 0.12 && seq.length > 1) {
        // Same lines, another order.
        next = seq.slice();
        const j = rng.int(0, seq.length - 1);
        [next[k], next[j]] = [next[j]!, next[k]!];
      } else if (r < 0.2 && all.length) {
        next = seq.slice();
        next[k] = rng.pick(all);
      } else if (r < 0.27) {
        // The same line drawn the other way.
        const q = canStart(s, c.x1, c.y1) ? lunge(s, c.x1, c.y1, c.ang + Math.PI) : null;
        if (!q) continue;
        next = seq.slice();
        next[k] = q;
      } else if (r < 0.42) {
        // Swing it to catch something it misses, about its own middle.
        const o = rng.pick(s.objs), mx = (c.x0 + c.x1) / 2, my = (c.y0 + c.y1) / 2;
        let a = Math.atan2(o.y - my, o.x - mx);
        if (Math.abs(angleDiff(a, c.ang)) > Math.PI / 2) a += Math.PI;
        const L = Math.hypot(c.x1 - c.x0, c.y1 - c.y0) / 2, q = across(s, mx, my, a, L);
        if (!q) continue;
        next = seq.slice();
        next[k] = q;
      } else {
        const amp = rng.chance(0.4) ? 30 : 9, x = c.x0 + rng.gauss() * amp, y = c.y0 + rng.gauss() * amp;
        if (!canStart(s, x, y)) continue;
        next = seq.slice();
        next[k] = lunge(s, x, y, c.ang + rng.gauss() * amp * 0.007);
      }
      if (!next.every((q, j) => j === 0 || q.from === next[j - 1]!.to)) continue;
      const q = worth(s, next), u = value(q);
      keep(bag, { seq: next, sc: q });
      if (u >= v) {
        dull = u > v ? 0 : dull + 1;
        seq = next;
        sc = q;
        v = u;
      } else dull++;
    }
  }
};

const solve = (s: Scene, seed: string, effort: number, K = s.p.strokes): Bag => {
  const bag: Bag = new Map(), rng = new Rng(hashString(`${s.p.id}/${seed}`)), all = candidates(s, rng, 300);
  beam(s, bag, K, Math.round((K <= 2 ? 300 : K === 3 ? 170 : 110) * effort), K <= 2 ? 900 : 260, rng, all);
  climb(s, bag, K, Math.round((K <= 2 ? 40 : 90 + K * 34) * effort), 170, rng, all);
  return bag;
};

/** Nudge an answer about until it stops being fussy. */
const polish = (s: Scene, f: Found, n: number, rng: Rng, times: number): { f: Found; k: number } => {
  let best = f, bk = steady(s, f, n, rng, 50);
  if (s.p.still) return { f: best, k: bk };
  for (let i = 0; i < times && bk < 0.995; i++) {
    const seq = best.seq.map((c) => {
      const x = c.x0 + rng.gauss() * 13, y = c.y0 + rng.gauss() * 13;
      return canStart(s, x, y) && comp(s, x, y) === c.from ? lunge(s, x, y, c.ang + rng.gauss() * 0.07) : c;
    });
    const sc = worth(s, seq);
    if (sc.mark < n) continue;
    const g = { seq, sc }, k = steady(s, g, n, rng, 50);
    if (k > bk) {
      bk = k;
      best = g;
    }
  }
  return { f: best, k: bk };
};
/** How often does this answer still work with a hand that shakes? */
const steady = (s: Scene, f: Found, n: number, rng: Rng, times: number, aim = 0.05, feet = 7): number => {
  let ok = 0;
  for (let i = 0; i < times; i++) {
    let x = s.p.start.x, y = s.p.start.y;
    const seq: Cand[] = [];
    for (const c of f.seq) {
      if (!s.p.still) {
        x = c.x0 + rng.gauss() * feet;
        y = c.y0 + rng.gauss() * feet;
      }
      const q = lunge(s, x, y, c.ang + rng.gauss() * aim);
      seq.push(q);
      x = q.ex;
      y = q.ey;
    }
    if (worth(s, seq).mark >= n) ok++;
  }
  return ok / times;
};

// ------------------------------------------------------------------ the real thing

/** Plays an answer out in the game itself. */
const replay = (p: PullPuzzle, seq: readonly { x0: number; y0: number; ang: number; reach: number }[]): { won: boolean; T: number; name: string; log: string } => {
  let log = '';
  const w = puzzleWorld(p), pl = w.player, i: PlayerInput & { reach?: number } = noInput();
  i.assist = 0;
  for (let k = 0; k < 6; k++) w.step(i);
  for (const c of seq) {
    if (!p.still) {
      pl.x = pl.px = c.x0;
      pl.y = pl.py = c.y0;
    }
    pl.kx = pl.ky = pl.vx = pl.vy = 0;
    i.ax = Math.cos(c.ang);
    i.ay = Math.sin(c.ang);
    i.reach = c.reach;
    i.lunge = true;
    w.step(i);
    i.lunge = false;
    for (let k = 0; k < 120 && (pl.state === 'lunge' || w.hitstop > 0); k++) w.step(i);
    for (let k = 0; k < (p.still ? 90 : 30); k++) w.step(i);
    const z = w.thread.strokes[w.thread.strokes.length - 1];
    log += z ? `(${z.x0.toFixed(1)},${z.y0.toFixed(1)} -> ${z.x1.toFixed(1)},${z.y1.toFixed(1)} ${w.thread.beads.length}b ${w.thread.strokes.length}s) ` : '(none) ';
  }
  w.events.length = 0;
  i.pull = true;
  w.step(i);
  i.pull = false;
  let T = 0, name = '';
  for (const e of w.events) if (e.e === 'pull') {
    T = e.total;
    name = e.patterns.map((q) => q.id).join('+');
  }
  for (let k = 0; k < 260 && !w.cleared && (w.n['tries'] ?? 0) === 0; k++) w.step(i);
  return { won: w.cleared, T, name, log };
};

/** The same still life with real numbers on it. */
const withNumber = (p: PullPuzzle, n: number): PullPuzzle => ({ ...p, things: p.things.map((t) => (t.hp === undefined ? t : { ...t, hp: Math.round(t.hp * n) })) });

const audit = (p: PullPuzzle, n: number, rng: Rng): string => {
  const s = readScene(p), all = candidates(s, rng, 200);
  let bad = 0, badT = 0;
  for (let k = 0; k < n; k++) {
    const seq: Cand[] = [];
    let at = comp(s, p.start.x, p.start.y), x = p.start.x, y = p.start.y;
    const sk = k % 3 === 0 && !p.still ? sketch(s, rng, p.strokes, all) : null;
    if (sk && sk.every((c, i) => (i ? c.from === sk[i - 1]!.to : c.from === at))) seq.push(...sk);
    else for (let j = 0; j < p.strokes; j++) {
      const c = p.still ? lunge(s, x, y, rng.angle(), rng.range(80, 260)) : rng.pick(all.filter((q) => q.from === at));
      seq.push(c);
      at = c.to;
      x = c.ex;
      y = c.ey;
    }
    const num = Math.max(1, Math.round(rng.range(5, 80))), mine = worth(s, seq), real = replay(withNumber(p, num), seq), won = mine.mark > 0 && mine.mark >= num * 0.999 && s.objs.every((o) => !o.foe || true);
    if (mine.T !== real.T) {
      badT++;
      if (process.env['TRACE']) console.log(JSON.stringify(seq.map((c) => [c.x0, c.y0, c.ang, c.x1, c.y1, c.hits])), real.log);
      if (badT <= 2) console.log(`  ${p.id}: solver ${mine.T} ${mine.set}+${mine.shape} beads ${mine.beads} | world ${real.T} ${real.name}\n   ${seq.map((c) => `[${c.x0.toFixed(0)},${c.y0.toFixed(0)},${((c.ang * 180) / Math.PI).toFixed(0)},${c.reach.toFixed(0)}]`).join(' ')}`);
    } else if (won !== real.won && Math.abs(mine.mark - num) > 1) bad++;
  }
  return `${p.id.padEnd(28)} ${n} hands: ${badT} differ in worth, ${bad} in outcome`;
};

// ------------------------------------------------------------------ people

/** Somebody who sees lines through things and takes a good one each time, without a plan. Returns the best number they would have beaten. */
const naive = (s: Scene, pool: Cand[], rng: Rng, look: number): number => {
  const seq: Cand[] = [];
  let at = comp(s, s.p.start.x, s.p.start.y), on = 0, top = 0;
  for (let j = 0; j < s.p.strokes; j++) {
    let best: Cand | null = null, bv = 0;
    for (let k = 0; k < look; k++) {
      const c = pool[Math.floor(rng.next() * pool.length)];
      if (!c || c.from !== at) continue;
      const v = pop(c.mask & ~on & s.need) * 1.2 + pop(c.mask & ~on & ~s.need) * 0.8 + c.rips.length * 0.5 + rng.next() * 0.5;
      if (v > bv) {
        bv = v;
        best = c;
      }
    }
    if (!best) break;
    seq.push(best);
    on |= best.mask;
    at = best.to;
    top = Math.max(top, worth(s, seq).mark);
  }
  return top;
};

/** A number somebody would embroider. */
const nice = (v: number): number => {
  const step = v < 20 ? 1 : v < 40 ? 2 : v < 200 ? 5 : v < 500 ? 10 : 25;
  return Math.floor((v + 1e-6) / step) * step;
};

// ------------------------------------------------------------------ commands

const [, , cmd = 'check', which = 'all', effortS = '1'] = process.argv;
const effort = Number(effortS), picks = (l: PullPuzzle[]): PullPuzzle[] => (which === 'all' ? l : l.filter((p) => which.split(',').some((q) => p.id === q || p.id.startsWith(q) || `t${p.tier}` === q)));
const label = (s: Scene, i: number): string => (i === -1 ? 'cloth' : i <= -2 ? 'tear' : `${s.objs[i]!.kind}${i}`);
const hand = (s: Scene, f: Found): string => `${f.sc.set ? `${f.sc.set} ` : ''}${f.sc.shape || 'plain'}, ${f.seq.length} lunges, ${f.sc.beads} beads${f.sc.ring ? ` (${pop(f.sc.ring)} ringed)` : ''}, ends on ${label(s, f.sc.anchor)}: ${f.sc.fresh.map((m) => s.objs.filter((o) => m & o.bit).map((o) => o.i).join('.') || '-').join(' / ')}`;

/** Which hands are worth what: the ladder a number is chosen from. */
const ladder = (bag: Bag): { mark: number; n: number; f: Found }[] => {
  const by = new Map<string, { mark: number; n: number; f: Found }>();
  for (const f of bag.values()) {
    const k = `${Math.floor(f.sc.mark + 1e-6)}${f.sc.set}${f.sc.shape}`, was = by.get(k);
    if (was) was.n++;
    else by.set(k, { mark: f.sc.mark, n: 1, f });
  }
  return [...by.values()].sort((a, b) => b.mark - a.mark);
};

/** `about` may name what the number should insist on: figures, sets, "plain", or a rank ("top2"). Best first. */
const numbersFor = (s: Scene, bag: Bag): number[] => {
  const l = ladder(bag), want = s.p.about.split(/[ ,]+/);
  if (!l.length) return [0];
  const plain = want.includes('plain'), figure = want.find((q) => ['running', 'cross', 'zigzag', 'snowflake', 'basket', 'star'].includes(q)), set = want.find((q) => q === 'matched' || q === 'sampler'), top = want.find((q) => /^top\d+$/.test(q));
  const fits = l.filter((r) => (!figure || r.f.sc.shape === figure) && (!plain || !r.f.sc.shape) && (!set || r.f.sc.set === set)), out: number[] = [];
  for (const goal of top ? l.slice(Number(top.slice(3)) - 1) : fits.length ? fits : l) {
    // Just under the hand it is about, and above the best that can be done without, when there is room between.
    const under = l.find((r) => r.mark < goal.mark - 0.5)?.mark ?? goal.mark * 0.8, n = nice(goal.mark), v = n > under || !(figure || set) ? n : Math.floor(goal.mark + 1e-6);
    if (v > 0 && !out.includes(v)) out.push(v);
  }
  return out;
};

/** The best and least fussy way of beating a number, and how often it survives a hand that shakes. */
const surest = (s: Scene, bag: Bag, n: number, rng: Rng): { f: Found; k: number } | null => {
  let best: { f: Found; k: number } | null = null;
  const wins = [...bag.values()].filter((f) => f.sc.mark >= n - 1e-6).sort((q, r) => q.seq.length - r.seq.length || r.sc.mark - q.sc.mark);
  for (const f of wins.slice(0, 26)) {
    const g = polish(s, f, n, rng, 26);
    if (!best || g.k > best.k) best = g;
  }
  if (!best) return null;
  best = polish(s, best.f, n, rng, 110);
  return { f: best.f, k: steady(s, best.f, n, rng, 300) };
};

if (cmd === 'show') {
  let bad = 0;
  for (const p of picks(PUZZLES)) {
    const r = p.show?.length ? replay(p, p.show.map(([x, y, d]) => ({ x0: x, y0: y, ang: (d * Math.PI) / 180, reach: LUNGE }))) : null;
    if (!r?.won) bad++;
    console.log(`${r?.won ? 'ok ' : 'BAD'} t${p.tier} ${p.id.padEnd(20)} ${p.show?.length ?? 0} of ${p.strokes} lunges, worth ${r?.T ?? 0} by ${r?.name || 'nothing'}`);
  }
  console.log(`${PUZZLES.length} puzzles, ${bad} answers that do not work`);
}

if (cmd === 'audit') for (const p of picks(LAYOUTS_1P)) console.log(audit(p, Math.round(120 * effort), new Rng(hashString(p.id))));

if (cmd === 'explore') for (const p of picks(LAYOUTS_1P)) {
  const s = readScene(p), t0 = Date.now(), bag: Bag = new Map();
  for (const r of ['a', 'b']) for (const f of solve(s, r, effort * 0.7).values()) keep(bag, f);
  const l = ladder(bag);
  console.log(`\n${p.id} "${p.name}" t${p.tier}, ${p.strokes} strokes, about ${p.about}: ${bag.size} ways of covering it (${((Date.now() - t0) / 1000).toFixed(0)}s) -> ${numbersFor(s, bag).slice(0, 4).join(' ')}`);
  const seen = new Set<string>();
  for (const r of l) {
    const k = `${r.f.sc.set} ${r.f.sc.shape}`;
    if (seen.has(k)) continue;
    seen.add(k);
    console.log(`  ${r.mark.toFixed(1).padStart(6)}  (T ${r.f.sc.T})  ${hand(s, r.f)}`);
    if (seen.size > 9) break;
  }
}

if (cmd === 'write' || cmd === 'check') {
  const src = 'src/content/trials.ts', table = new Map<string, string>(), sum: { tier: number; luck: number; eye: number; ways: number; steady: number; ok: boolean; id: string }[] = [];
  const old = readFileSync(src, 'utf8'), block = /\/\/ <solved>[\s\S]*?\/\/ <\/solved>/;
  for (const m of old.matchAll(/^ {2}'([a-z0-9-]+)': (\{ n: .*\}),$/gm)) table.set(m[1]!, m[2]!);
  for (const p of picks(LAYOUTS_1P)) {
    const s = readScene(p), t0 = Date.now(), a = solve(s, 'a', effort), b = solve(s, 'b', effort), bag: Bag = new Map(a);
    for (const f of b.values()) keep(bag, f);
    const made = PUZZLES.find((q) => q.id === p.id)!, given = made.things.findIndex((t) => t.hp !== undefined), had = Math.round((made.things[given]!.hp ?? 0) / (p.things[given]!.hp ?? 1));
    const rng = new Rng(hashString(`${p.id}?`)), good = p.tier >= 4 ? 0.75 : 0.86;
    let n = had, best = cmd === 'check' ? surest(s, bag, had, rng) : null;
    // A number is no good if the only way to it is to be a surgeon: come down the ladder until it can be done by hand.
    if (cmd === 'write') for (const v of numbersFor(s, bag).slice(0, 6)) {
      const g = surest(s, bag, v, rng);
      if (!best || (g && g.k > best.k + 0.02)) {
        best = g;
        n = v;
      }
      if (best && best.k >= good) break;
    }
    const sure = best?.k ?? 0, wins = [...bag.values()].filter((f) => f.sc.mark >= n - 1e-6);
    const wa = new Set([...a.entries()].filter(([, f]) => f.sc.mark >= n - 1e-6).map(([k]) => k)), wb = new Set([...b.entries()].filter(([, f]) => f.sc.mark >= n - 1e-6).map(([k]) => k)), both = [...wa].filter((k) => wb.has(k)).length;
    // Two independent looks at the same crowd: how many are there really?
    const ways = both ? Math.round((wa.size * wb.size) / both) : wins.length;
    const round = best ? best.f.seq.map((c) => ({ x0: Math.round(c.x0), y0: Math.round(c.y0), ang: (Math.round((Math.atan2(Math.sin(c.ang), Math.cos(c.ang)) * 1800) / Math.PI) * Math.PI) / 1800, reach: LUNGE })) : [];
    const real = best ? replay(withNumber(p, n), round) : null;
    const fewer = p.strokes > 1 ? [...solve(s, 'c', effort * 0.8, p.strokes - 1).values()].filter((f) => f.sc.mark >= n - 1e-6).length : 0;
    const musts = (['shape', 'set'] as const).map((k) => { const v = new Set(wins.map((f) => f.sc[k])); return v.size === 1 ? [...v][0]! : ''; }).filter(Boolean), figs = [...new Set(wins.map((f) => f.sc.shape || 'plain'))];
    const pool = p.still ? [] : candidates(s, rng, 0).filter((c) => c.mask || s.need !== s.prick);
    let luck = 0, eye = 0;
    if (!p.still) for (let k = 0; k < 1500; k++) {
      if (naive(s, pool, rng, 3) >= n) luck++;
      if (k % 3 === 0 && naive(s, pool, rng, 50) >= n) eye++;
    }
    sum.push({ tier: p.tier, luck: luck / 1500, eye: eye / 500, ways, steady: sure, ok: real?.won === true, id: p.id });
    if (real?.won) table.set(p.id, `{ n: ${n}, show: [${round.map((c) => `[${c.x0}, ${c.y0}, ${Math.round((c.ang * 1800) / Math.PI) / 10}]`).join(', ')}] }`);
    console.log(`${real?.won ? 'ok ' : wins.length ? 'BAD' : 'NO '} t${p.tier} ${p.id.padEnd(27)} ${String(n).padStart(4)} in ${p.strokes}  ways ~${String(ways).padStart(4)}  ${fewer ? `LOOSE(${fewer} in ${p.strokes - 1})` : 'tight'.padEnd(8)}  luck ${((luck / 1500) * 100).toFixed(1).padStart(5)}%  greedy ${((eye / 500) * 100).toFixed(1).padStart(5)}%  steady ${(sure * 100).toFixed(0).padStart(3)}%  ${musts.length ? `needs ${musts.join(' + ')}` : `by ${figs.slice(0, 5).join('/')}`}  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  if (cmd === 'write') {
    const ids = LAYOUTS_1P.map((p) => p.id).filter((id) => table.has(id));
    writeFileSync(src, old.replace(block, `// <solved>\nconst SOLVED: Record<string, { n: number; show: readonly (readonly [number, number, number])[] }> = {\n${ids.map((id) => `  '${id}': ${table.get(id)!},\n`).join('')}};\n// </solved>`));
    console.log(`wrote ${ids.length} of ${LAYOUTS_1P.length}`);
  }
  if (sum.length > 3) {
    console.log('\ntier   n  solved   luck  greedy   ways  steady   (medians)');
    const med = (l: number[]): number => l.sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0;
    for (let t = 0; t <= 4; t++) {
      const q = sum.filter((x) => x.tier === t);
      if (q.length) console.log(`  ${t}   ${String(q.length).padStart(2)}   ${q.filter((x) => x.ok).length}/${q.length}   ${(med(q.map((x) => x.luck)) * 100).toFixed(1).padStart(5)}%  ${(med(q.map((x) => x.eye)) * 100).toFixed(1).padStart(5)}%  ${String(med(q.map((x) => x.ways))).padStart(5)}  ${(med(q.map((x) => x.steady)) * 100).toFixed(0).padStart(5)}%`);
    }
  }
}
