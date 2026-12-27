// The poker hands of embroidery. The thread is a line you draw with your own body, and when you pull,
// its shape is read like a hand of cards: the single best SHAPE counts, plus the single best SET.
//
// The rules of reading, which the player can check by eye:
//  - A stroke is one lunge, start to end, however it bends. The thread between lunges runs under the
//    cloth: it does not cross, cannot be cut and never scores.
//  - Only a LOADED stroke draws: one that went through something, whatever it is and however often it has been gone through.
//  - Two loaded strokes cross cleanly when they meet well inside both of them, at a decent angle.
//  - A shape is a figure made of clean crossings, read when a lunge ends, and it stays yours until one
//    of its strokes slips off the spool.
import { segIntersect, wrapAngle } from '../core/math.ts';

export type ShapeId = 'running' | 'cross' | 'zigzag' | 'snowflake' | 'basket' | 'star';
export type SetId = 'matched' | 'sampler';
export type PatternId = ShapeId | SetId | 'whipstitch';

/** What a caught thing is made of. Told apart by silhouette; used for sets. */
export type Material = 'fluff' | 'steel' | 'wing' | 'button';
export const MATERIALS: readonly Material[] = ['fluff', 'steel', 'wing', 'button'];

export interface PatternHit {
  id: PatternId;
  /** How strongly the pattern is expressed. Always >= 1. */
  rank: number;
  /** What it adds to the multiplier. */
  mult: number;
}

export interface PatternInfo {
  id: PatternId;
  kind: 'shape' | 'set' | 'finish';
  name: string;
  how: string;
  does: string;
  base: number;
  per: number;
  max: number;
}

export const PATTERNS: Record<PatternId, PatternInfo> = {
  running: { id: 'running', kind: 'shape', name: 'Running Stitch', how: 'Three or more in a single lunge.', does: 'Goes straight through armour, and carries on past the end.', base: 0.9, per: 0.3, max: 5 },
  cross: { id: 'cross', kind: 'shape', name: 'Cross-Stitch', how: 'Two lunges that cross.', does: 'The crossing bursts, and nails whatever is there.', base: 1, per: 0.2, max: 6 },
  zigzag: { id: 'zigzag', kind: 'shape', name: 'Zigzag', how: 'Four lunges in a row, turning left, right, left.', does: 'Everything on the thread is jerked off its feet.', base: 2.3, per: 0.4, max: 4 },
  snowflake: { id: 'snowflake', kind: 'shape', name: 'Snowflake', how: 'Three lunges that all cross each other.', does: 'Wipes the air clean of shots, and chills the room.', base: 3.5, per: 0.5, max: 3 },
  basket: { id: 'basket', kind: 'shape', name: 'Basketweave', how: 'Four lunges, two across two.', does: 'Leaves a woven mat behind. Nothing gets through it.', base: 4.5, per: 0.5, max: 3 },
  star: { id: 'star', kind: 'shape', name: 'Star', how: 'A five-pointed star in five lunges.', does: 'Drags in the whole room.', base: 9, per: 1, max: 2 },
  matched: { id: 'matched', kind: 'set', name: 'Matched', how: 'Four or more of one material, and at most one odd one out.', does: 'Pays in buttons.', base: 1, per: 0.5, max: 8 },
  sampler: { id: 'sampler', kind: 'set', name: 'Sampler', how: 'Fluff, steel, wing and button, all on one thread.', does: 'Every pin comes back.', base: 1.5, per: 0.25, max: 5 },
  whipstitch: { id: 'whipstitch', kind: 'finish', name: 'WHIPSTITCH', how: 'Lace every eyelet of a tear in one thread, with five or more strung, and finish on it.', does: 'A third as much again to the tear, and it cannot spring back.', base: 0, per: 0, max: 9 },
};
export const PATTERN_IDS = Object.keys(PATTERNS) as PatternId[];
export const SHAPE_IDS: readonly ShapeId[] = ['running', 'cross', 'zigzag', 'snowflake', 'basket', 'star'];

/** One lunge's worth of thread. */
export interface Stroke {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** New things pierced during this lunge. */
  hits: number;
  /** Went through something: a body, a boss, a tear, so it draws. Stays true if that something is gone. */
  loaded?: boolean;
  /** Corner points between start and end, for needles that bend: [x,y,...]. Usually empty. */
  mid: number[];
}

export const newStroke = (x: number, y: number): Stroke => ({ x0: x, y0: y, x1: x, y1: y, hits: 0, loaded: false, mid: [] });

/** Calls back with every straight piece of a stroke and the distance along it where the piece begins. */
export const pieces = (s: Stroke, f: (ax: number, ay: number, bx: number, by: number, at: number) => void): void => {
  let x = s.x0, y = s.y0, d = 0;
  for (let i = 0; i < s.mid.length; i += 2) {
    const nx = s.mid[i]!, ny = s.mid[i + 1]!;
    f(x, y, nx, ny, d);
    d += Math.hypot(nx - x, ny - y);
    x = nx;
    y = ny;
  }
  f(x, y, s.x1, s.y1, d);
};
export const strokeLength = (s: Stroke): number => {
  let l = 0;
  pieces(s, (ax, ay, bx, by, at) => void (l = at + Math.hypot(bx - ax, by - ay)));
  return l;
};

export interface Crossing {
  x: number;
  y: number;
  /** Indices of the two strokes, a < b. */
  a: number;
  b: number;
}

export type PatternLevels = Partial<Record<PatternId, number>>;

/** The figure a thread currently makes. */
export interface Shape {
  id: ShapeId;
  rank: number;
  mult: number;
  /** Which strokes draw it. */
  strokes: number[];
  /** Its middle and size, for effects. */
  x: number;
  y: number;
  r: number;
}

/** Crossings must fall this far inside both strokes (as a fraction of each). */
const MARGIN = 0.12;
const MIN_LEN = 60;
/** Sine of the shallowest angle at which two strokes count as crossing: thirty degrees. */
const MIN_SIN = 0.5;
const TURN_MIN = (50 * Math.PI) / 180, TURN_MAX = (158 * Math.PI) / 180;

/** Where two strokes cross cleanly, or null. */
export const cleanCrossing = (p: Stroke, q: Stroke): { x: number; y: number } | null => {
  const lp = strokeLength(p), lq = strokeLength(q);
  if (lp < MIN_LEN || lq < MIN_LEN) return null;
  let out: { x: number; y: number } | null = null;
  pieces(p, (ax, ay, bx, by, pa) => {
    if (out) return;
    pieces(q, (cx, cy, dx, dy, qa) => {
      if (out) return;
      const h = segIntersect(ax, ay, bx, by, cx, cy, dx, dy);
      if (!h) return;
      const l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(dx - cx, dy - cy);
      const u = (pa + h.t * l1) / lp, v = (qa + h.u * l2) / lq;
      if (u < MARGIN || u > 1 - MARGIN || v < MARGIN || v > 1 - MARGIN) return;
      if (Math.abs((bx - ax) * (dy - cy) - (by - ay) * (dx - cx)) < MIN_SIN * l1 * l2) return;
      out = { x: ax + (bx - ax) * h.t, y: ay + (by - ay) * h.t };
    });
  });
  return out;
};

export interface Reading {
  /** The best figure there is. */
  shape: Shape | null;
  /** Every figure there is. */
  all: ReadonlySet<ShapeId>;
  crossings: Crossing[];
}

const levelled = (id: PatternId, rank: number, levels: PatternLevels): number => {
  const p = PATTERNS[id];
  return (p.base + p.per * (Math.min(rank, p.max) - 1)) * (1 + (levels[id] ?? 0) * 0.5);
};

/** Reads the best figure drawn by a list of strokes. */
export const readShape = (strokes: readonly Stroke[], levels: PatternLevels = {}): Reading => {
  const on: number[] = [];
  strokes.forEach((s, i) => s.loaded && on.push(i));
  const xs: Crossing[] = [], at = new Map<number, Crossing>(), N = 32;
  for (let i = 0; i < on.length; i++)
    for (let j = i + 1; j < on.length; j++) {
      const a = on[i]!, b = on[j]!, c = cleanCrossing(strokes[a]!, strokes[b]!);
      if (!c) continue;
      const x: Crossing = { ...c, a, b };
      xs.push(x);
      at.set(a * N + b, x);
    }
  const X = (a: number, b: number): Crossing | undefined => (a < b ? at.get(a * N + b) : at.get(b * N + a));
  let best: Shape | null = null;
  const all = new Set<ShapeId>();
  const offer = (id: ShapeId, rank: number, ks: number[], pts: readonly { x: number; y: number }[]): void => {
    all.add(id);
    const mult = levelled(id, rank, levels);
    if (best && best.mult >= mult) return;
    let x = 0, y = 0, r = 0;
    for (const p of pts) {
      x += p.x / pts.length;
      y += p.y / pts.length;
    }
    for (const p of pts) r = Math.max(r, Math.hypot(p.x - x, p.y - y));
    best = { id, rank: Math.min(rank, PATTERNS[id].max), mult, strokes: ks, x, y, r };
  };

  // Running: three or more in one lunge.
  for (const k of on) {
    const s = strokes[k]!;
    if (s.hits >= 3) offer('running', s.hits - 2, [k], [{ x: s.x0, y: s.y0 }, { x: s.x1, y: s.y1 }]);
  }
  // Cross: any clean crossing.
  if (xs.length) offer('cross', xs.length, [xs[0]!.a, xs[0]!.b], xs);
  // Zigzag: consecutive loaded lunges, turning the other way each time.
  let run = 1, side = 0;
  for (let i = 1; i < strokes.length; i++) {
    const p = strokes[i - 1]!, s = strokes[i]!;
    let ok = false;
    if (p.loaded && s.loaded) {
      const t = wrapAngle(Math.atan2(s.y1 - s.y0, s.x1 - s.x0) - Math.atan2(p.y1 - p.y0, p.x1 - p.x0)), sg = t > 0 ? 1 : -1, m = Math.abs(t);
      if (m >= TURN_MIN && m <= TURN_MAX) {
        ok = true;
        run = sg === -side ? run + 1 : 2;
        side = sg;
      }
    }
    if (!ok) {
      run = 1;
      side = 0;
    }
    if (run >= 4) {
      const ks = Array.from({ length: run }, (_, q) => i - run + 1 + q);
      offer('zigzag', run - 3, ks, ks.map((k) => ({ x: strokes[k]!.x1, y: strokes[k]!.y1 })));
    }
  }
  if (xs.length >= 3) {
    const n = on.length;
    // Snowflake: three that all cross each other.
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const ab = X(on[i]!, on[j]!);
      if (!ab) continue;
      for (let k = j + 1; k < n; k++) {
        const bc = X(on[j]!, on[k]!), ac = X(on[i]!, on[k]!);
        if (bc && ac) offer('snowflake', 1, [on[i]!, on[j]!, on[k]!], [ab, bc, ac]);
      }
    }
    // Rings: every member crosses exactly two others. Four make a Basketweave, five a Star.
    if (xs.length >= 4) {
      const ring = (size: number, id: ShapeId): void => {
        const pick: number[] = [];
        const go = (from: number): void => {
          if (pick.length === size) {
            const pts: Crossing[] = [];
            for (const a of pick) {
              let d = 0;
              for (const b of pick) if (a !== b) {
                const c = X(a, b);
                if (!c) continue;
                d++;
                if (a < b) pts.push(c);
              }
              if (d !== 2) return;
            }
            offer(id, 1, [...pick], pts);
            return;
          }
          for (let i = from; i <= n - (size - pick.length); i++) {
            pick.push(on[i]!);
            go(i + 1);
            pick.pop();
          }
        };
        go(0);
      };
      if (n >= 4) ring(4, 'basket');
      if (n >= 5 && xs.length >= 5) ring(5, 'star');
    }
  }
  return { shape: best, all, crossings: xs };
};

/**
 * Three or four lunges of a star are down. Where the rest of them would have to end, from where she stands now, the last one back at the beginning;
 * or null if that is not what it is. The five points are the ones that fit best what has been drawn, so a star begun crooked is finished crooked.
 */
export const restOfStar = (strokes: readonly Stroke[], from: { x: number; y: number }, reach: number): [number, number][] | null => {
  for (const m of [4, 3]) {
    const s = strokes.slice(-m);
    if (s.length < m || s.some((q) => !q.loaded || q.mid.length)) continue;
    // Corners: where each lunge ended and the next one began.
    const P = Array.from({ length: m + 1 }, (_, k): [number, number] => {
      const a = s[k - 1], b = s[k];
      return a && b ? [(a.x1 + b.x0) / 2, (a.y1 + b.y0) / 2] : a ? [a.x1, a.y1] : [b!.x0, b!.y0];
    });
    for (const sd of [1, -1]) {
      const w = P.map((_, k): [number, number] => [Math.cos((sd * k * 4 * Math.PI) / 5), Math.sin((sd * k * 4 * Math.PI) / 5)]), n = P.length;
      // Least squares for the middle c and the first point z, corner k being c + z turned k times.
      let sx = 0, sy = 0, px = 0, py = 0, qx = 0, qy = 0;
      P.forEach(([x, y], k) => {
        const [c, i] = w[k]!;
        sx += c; sy += i; px += x; py += y;
        qx += x * c + y * i; qy += y * c - x * i;
      });
      const det = n * n - sx * sx - sy * sy, cx = (n * px - (sx * qx - sy * qy)) / det, cy = (n * py - (sx * qy + sy * qx)) / det;
      const zx = (n * qx - (sx * px + sy * py)) / det, zy = (n * qy - (sx * py - sy * px)) / det, r = Math.hypot(zx, zy);
      const at = (k: number): [number, number] => { const c = Math.cos((sd * k * 4 * Math.PI) / 5), i = Math.sin((sd * k * 4 * Math.PI) / 5); return [cx + zx * c - zy * i, cy + zx * i + zy * c]; };
      const off = Math.sqrt(P.reduce((a, [x, y], k) => { const q = at(k); return a + (q[0] - x) ** 2 + (q[1] - y) ** 2; }, 0) / n) / r;
      if (!(off < (m === 4 ? 0.5 : 0.24)) || r < 44) continue;
      if (m === 4) {
        // One to go, and she may have come out a long way past somebody: the nearest thing to that corner that still makes a star of it.
        const [ex, ey] = at(5), a0 = Math.atan2(ey - from.y, ex - from.x), d0 = Math.hypot(ex - from.x, ey - from.y);
        for (const da of [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36]) for (const k of [1, 1.2, 0.85]) {
          const d = Math.min(reach, d0 * k), x1 = from.x + Math.cos(a0 + da) * d, y1 = from.y + Math.sin(a0 + da) * d;
          if (readShape([...s, { ...newStroke(from.x, from.y), x1, y1, hits: 1, loaded: true }]).shape?.id === 'star') return [[x1, y1]];
        }
        continue;
      }
      const rest = Array.from({ length: 5 - m }, (_, k) => at(m + 1 + k)), all = [...s];
      let x = from.x, y = from.y;
      for (const [x1, y1] of rest) {
        if (Math.hypot(x1 - x, y1 - y) > reach + 12) return null;
        all.push({ ...newStroke(x, y), x1, y1, hits: 1, loaded: true });
        x = x1;
        y = y1;
      }
      if (readShape(all).shape?.id === 'star') return rest;
    }
  }
  return null;
};

/** Reads the best set in a handful of materials. Things with no material (shots) are left out by the caller. */
export const readSet = (count: Readonly<Record<Material, number>>, levels: PatternLevels = {}): PatternHit | null => {
  let n = 0, kinds = 0, top = 0;
  for (const m of MATERIALS) {
    n += count[m];
    if (count[m]) kinds++;
    top = Math.max(top, count[m]);
  }
  let best: PatternHit | null = null;
  if (top >= 4 && n - top <= 1) best = { id: 'matched', rank: Math.min(top - 3, PATTERNS.matched.max), mult: levelled('matched', top - 3, levels) };
  if (kinds === 4) {
    const s: PatternHit = { id: 'sampler', rank: Math.min(n - 3, PATTERNS.sampler.max), mult: levelled('sampler', n - 3, levels) };
    if (!best || s.mult > best.mult) best = s;
  }
  return best;
};
