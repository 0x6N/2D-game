// The live thread: strokes laid by lunges, whatever is caught on them, the figure they draw and the
// loops they close. The picture on the cloth and the rule in the code are the same thing.
import { clamp, dist, dist2, pointInPolygon, polygonArea, segIntersect, segT } from '../core/math.ts';
import type { Ent } from './types.ts';
import type { Enemy, Tear } from './ents.ts';
import { type Crossing, type Material, type PatternHit, type PatternLevels, type Shape, type ShapeId, type Stroke, newStroke, pieces, readShape } from './patterns.ts';

export type Caught = 'pierced' | 'snagged' | 'ringed';

export interface Bead {
  ent: Ent;
  how: Caught;
  /** Stroke index, and distance along that stroke in world units. */
  k: number;
  u: number;
  /** Where the thread holds it. */
  hx: number;
  hy: number;
  /** When it was caught. */
  t: number;
  /** Caught by the second line of a twin needle. */
  side?: boolean;
}

export interface Lace {
  tear: Tear;
  eyelet: number;
  k: number;
  u: number;
}

export interface Loop {
  poly: number[];
  a: number;
  b: number;
  x: number;
  y: number;
  /** How many it caught when it closed. */
  n: number;
}

export interface Tally {
  chips: number;
  mult: number;
  final: number;
  total: number;
  /** The figure, the set, and the finish: at most three. */
  patterns: PatternHit[];
  shape: Shape | null;
  set: PatternHit | null;
  crossings: readonly Crossing[];
  beads: number;
  /** Beads by material. */
  kinds: Record<Material, number>;
  /** Beads caught by closing a loop round them. */
  ringed: number;
  /** The thread being counted: usually the live one, but shadows of old threads are counted too. */
  thread: Thread;
}

export type AnchorKind = 'ent' | 'tear' | 'tack';
export interface Anchor {
  kind: AnchorKind;
  ent: Ent | null;
  x: number;
  y: number;
  /** Where along the thread it sits. */
  k: number;
  u: number;
}

/** Something the needle went through on the last lunge that went through anything. */
export interface Touch {
  ent: Ent;
  k: number;
  u: number;
  /** Offset from the thing's centre (tears are long). */
  ox: number;
  oy: number;
}

/** How far a caught thing can strain from its stitch: little enough that the line stays the line you drew. */
export const SLACK = 12;
/** Loops smaller than about ninety by ninety hold nothing. */
export const MIN_LOOP = 8000;

/** What a pull prefers to end on when one lunge went through several things. */
const heft = (e: Ent): number => (e.etype === 'tear' ? 1e7 : e.etype === 'enemy' && (e as Enemy).boss ? 1e6 : e.etype === 'prop' && e.fixed ? 1e5 : e.etype === 'shot' ? 0 : e.mass);

export class Thread {
  strokes: Stroke[] = [];
  /** Time each stroke was finished. */
  born: number[] = [];
  drawing = false;
  beads: Bead[] = [];
  laces: Lace[] = [];
  /** Clean crossings of loaded strokes: the ones that count. */
  crossings: Crossing[] = [];
  shape: Shape | null = null;
  /** Every figure on it, not only the best. */
  figures: ReadonlySet<ShapeId> = new Set();
  /** Figures that would have been there but for a lunge through nothing, and that have been mentioned. */
  missed = new Set<string>();
  loops: Loop[] = [];
  ends: Touch[] = [];
  tally: Tally | null = null;
  /** Somebody else's thread has been laid up with it, and since when (content/letters.ts). It goes wherever this one goes, on the floor included. */
  ply = 0;
  /** Bosses and other tough things already gone through on this thread: each gives a pin back only once. */
  touched = new Set<number>();
  private looped = new Set<number>();

  get empty(): boolean {
    return this.strokes.length === 0;
  }

  has(e: Ent): boolean {
    for (const b of this.beads) if (b.ent === e) return true;
    return false;
  }

  begin(x: number, y: number, t: number): void {
    this.strokes.push(newStroke(x, y));
    this.born.push(t);
    this.drawing = true;
  }

  /** Bends the stroke being drawn at this point. */
  corner(x: number, y: number): void {
    const s = this.strokes[this.strokes.length - 1];
    if (s && this.drawing) s.mid.push(x, y);
  }

  /** Distance along the newest stroke up to its current end. */
  get drawn(): number {
    const s = this.strokes[this.strokes.length - 1];
    let d = 0;
    if (s) pieces(s, (ax, ay, bx, by, at) => void (d = at + dist(ax, ay, bx, by)));
    return d;
  }

  /** Extends the stroke being drawn; returns loops closed by this step. */
  extend(ox: number, oy: number, x: number, y: number): Loop[] {
    const k = this.strokes.length - 1, s = this.strokes[k];
    if (!s) return [];
    s.x1 = x;
    s.y1 = y;
    if (Math.abs(x - ox) + Math.abs(y - oy) < 0.01) return [];
    const out: Loop[] = [];
    for (let i = 0; i < k - 1; i++) {
      if (this.looped.has(i * 64 + k)) continue;
      let hit: { x: number; y: number } | null = null;
      pieces(this.strokes[i]!, (px, py, qx, qy) => {
        if (hit) return;
        const h = segIntersect(px, py, qx, qy, ox, oy, x, y);
        if (h) hit = { x: px + (qx - px) * h.t, y: py + (qy - py) * h.t };
      });
      const c = hit as { x: number; y: number } | null;
      if (!c) continue;
      this.looped.add(i * 64 + k);
      const poly = [c.x, c.y];
      for (let j = i; j < k; j++) {
        const q = this.strokes[j]!, n = this.strokes[j + 1]!;
        if (j > i) poly.push(...q.mid);
        poly.push(q.x1, q.y1);
        if (dist(n.x0, n.y0, q.x1, q.y1) > 12) poly.push(n.x0, n.y0);
      }
      poly.push(...s.mid);
      if (Math.abs(polygonArea(poly)) < MIN_LOOP) continue;
      const l: Loop = { poly, a: i, b: k, x: c.x, y: c.y, n: 0 };
      this.loops.push(l);
      out.push(l);
    }
    return out;
  }

  /** Reads the figure again. Call when a lunge ends or strokes are lost. */
  read(levels: PatternLevels = {}): void {
    const r = readShape(this.strokes, levels);
    this.shape = r.shape;
    this.figures = r.all;
    this.crossings = r.crossings;
  }

  /** The needle went through something: the thread now ends there. */
  touch(ent: Ent, u: number, ox: number, oy: number): void {
    const k = this.strokes.length - 1;
    if (this.ends.length && this.ends[0]!.k !== k) this.ends = [];
    this.ends = this.ends.filter((e) => e.ent !== ent);
    this.ends.push({ ent, k, u, ox, oy });
  }

  /** Forget the oldest `n` strokes and everything on them. Returns what fell off. */
  drop(n: number, levels: PatternLevels = {}): Bead[] {
    if (n <= 0) return [];
    const lost = this.beads.filter((b) => b.k < n);
    this.strokes.splice(0, n);
    this.born.splice(0, n);
    this.beads = this.beads.filter((b) => b.k >= n);
    for (const b of this.beads) b.k -= n;
    this.laces = this.laces.filter((l) => l.k >= n);
    for (const l of this.laces) l.k -= n;
    this.loops = this.loops.filter((c) => c.a >= n).map((c) => ({ ...c, a: c.a - n, b: c.b - n }));
    this.ends = this.ends.filter((e) => e.k >= n);
    for (const e of this.ends) e.k -= n;
    const old = this.looped;
    this.looped = new Set();
    for (const key of old) {
      const a = Math.floor(key / 64) - n, b = (key % 64) - n;
      if (a >= 0) this.looped.add(a * 64 + b);
    }
    if (!this.strokes.length) {
      this.drawing = false;
      this.touched.clear();
      this.ply = 0;
    }
    this.read(levels);
    return lost;
  }

  /** Ties a newer thread onto the end of this one (picking a dropped thread back up). */
  splice(o: Thread, levels: PatternLevels = {}): void {
    const n = this.strokes.length;
    this.strokes.push(...o.strokes);
    this.born.push(...o.born);
    this.drawing = o.drawing;
    this.ply ||= o.ply;
    for (const b of o.beads) if (!this.has(b.ent)) this.beads.push({ ...b, k: b.k + n });
    for (const l of o.laces) if (!this.laces.some((q) => q.tear === l.tear && q.eyelet === l.eyelet)) this.laces.push({ ...l, k: l.k + n });
    for (const l of o.loops) this.loops.push({ ...l, a: l.a + n, b: l.b + n });
    if (o.ends.length) this.ends = o.ends.map((e) => ({ ...e, k: e.k + n }));
    for (const id of o.touched) this.touched.add(id);
    this.sort();
    this.read(levels);
  }

  sort(): void {
    this.beads.sort((a, b) => a.k - b.k || a.u - b.u);
  }

  /** Closest stroke to a point within `r`, ignoring the one being drawn and any younger than `age`. */
  touching(x: number, y: number, r: number, now: number, age: number): { k: number; u: number; x: number; y: number } | null {
    let best: { k: number; u: number; x: number; y: number } | null = null, bd = r * r;
    const n = this.strokes.length - (this.drawing ? 1 : 0);
    for (let k = 0; k < n; k++) {
      if (now - this.born[k]! < age) continue;
      pieces(this.strokes[k]!, (ax, ay, bx, by, at) => {
        const u = segT(x, y, ax, ay, bx, by), qx = ax + (bx - ax) * u, qy = ay + (by - ay) * u, d = dist2(x, y, qx, qy);
        if (d < bd) {
          bd = d;
          best = { k, u: at + u * dist(ax, ay, bx, by), x: qx, y: qy };
        }
      });
    }
    return best;
  }

  inLoop(x: number, y: number): boolean {
    for (const l of this.loops) if (pointInPolygon(x, y, l.poly)) return true;
    return false;
  }

  /** The tear this thread would seal, if it is fully laced and the thread ends on it. */
  sealing(): Tear | null {
    const a = this.anchor();
    if (a?.kind !== 'tear') return null;
    const t = a.ent as Tear;
    return this.lacedOf(t) >= t.eyelets.length ? t : null;
  }
  lacedOf(t: Tear): number {
    let n = 0;
    for (const l of this.laces) if (l.tear === t) n++;
    return n;
  }

  /**
   * Where everything flies to: whatever the last lunge that went through anything went through. If it
   * went through several, a tear wins, then the heaviest. A dodge into empty cloth never moves it.
   */
  anchor(): Anchor | null {
    const n = this.strokes.length;
    if (!n) return null;
    let best: Touch | null = null, bs = -1;
    for (const e of this.ends) {
      if (e.ent.dead || (e.ent.yank && e.ent.etype !== 'tear')) continue;
      const h = heft(e.ent);
      if (h > bs || (h === bs && best && e.u > best.u)) {
        bs = h;
        best = e;
      }
    }
    if (best) return { kind: best.ent.etype === 'tear' ? 'tear' : 'ent', ent: best.ent, x: best.ent.x + best.ox, y: best.ent.y + best.oy, k: best.k, u: best.u };
    // What it ended on is gone: fall back to the newest thing it still holds.
    let q: Bead | null = null;
    for (const b of this.beads) if (b.how === 'pierced' && !b.ent.dead && !b.ent.yank && (!q || b.k > q.k || (b.k === q.k && b.u > q.u))) q = b;
    if (q) return { kind: 'ent', ent: q.ent, x: q.ent.x, y: q.ent.y, k: q.k, u: q.u };
    const s = this.strokes[n - 1]!;
    return { kind: 'tack', ent: null, x: s.x1, y: s.y1, k: n - 1, u: Infinity };
  }

  /** Path along the thread from a bead to the anchor, whichever way round they are. */
  pathTo(k: number, u: number, x: number, y: number, a: Anchor): number[] {
    const p = [x, y];
    const put = (qx: number, qy: number): void => {
      if (dist(p[p.length - 2]!, p[p.length - 1]!, qx, qy) > 10) p.push(qx, qy);
    };
    const corners = (i: number): { x: number; y: number; d: number }[] => {
      const s = this.strokes[i]!, out: { x: number; y: number; d: number }[] = [];
      let d = 0, px = s.x0, py = s.y0;
      for (let j = 0; j < s.mid.length; j += 2) {
        d += dist(px, py, s.mid[j]!, s.mid[j + 1]!);
        px = s.mid[j]!;
        py = s.mid[j + 1]!;
        out.push({ x: px, y: py, d });
      }
      return out;
    };
    if (k < a.k || (k === a.k && u <= a.u)) {
      for (let i = k; i <= a.k; i++) {
        const s = this.strokes[i]!;
        if (i > k) put(s.x0, s.y0);
        for (const c of corners(i)) if ((i > k || c.d > u) && (i < a.k || c.d < a.u)) put(c.x, c.y);
        if (i < a.k) put(s.x1, s.y1);
      }
    } else
      for (let i = k; i >= a.k; i--) {
        const s = this.strokes[i]!;
        if (i < k) put(s.x1, s.y1);
        for (const c of corners(i).reverse()) if ((i < k || c.d < u) && (i > a.k || c.d > a.u)) put(c.x, c.y);
        if (i > a.k) put(s.x0, s.y0);
      }
    p.push(a.x, a.y);
    return p;
  }

  /**
   * Whole polyline for drawing: passes through caught things where they actually are. `under` marks
   * nodes reached by the part of the thread that runs beneath the cloth, between one lunge and the next.
   */
  polyline(): { x: number; y: number; ent: Ent | null; k: number; under: boolean }[] {
    const out: { x: number; y: number; ent: Ent | null; k: number; under: boolean }[] = [];
    let bi = 0;
    const bs = this.beads;
    for (let k = 0; k < this.strokes.length; k++) {
      const s = this.strokes[k]!, p = out[out.length - 1];
      if (!p || dist2(p.x, p.y, s.x0, s.y0) > 36) out.push({ x: s.x0, y: s.y0, ent: null, k, under: !!p });
      let d = 0, px = s.x0, py = s.y0;
      const upto = (lim: number): void => {
        while (bi < bs.length && bs[bi]!.k === k && bs[bi]!.u <= lim) {
          const b = bs[bi++]!;
          // Beads caught by the twin line or by a loop hang off to the side; the line does not detour to them.
          if (b.side || b.how === 'ringed') continue;
          out.push({ x: b.ent.x, y: b.ent.y, ent: b.ent, k, under: false });
        }
      };
      for (let j = 0; j < s.mid.length; j += 2) {
        d += dist(px, py, s.mid[j]!, s.mid[j + 1]!);
        px = s.mid[j]!;
        py = s.mid[j + 1]!;
        upto(d);
        out.push({ x: px, y: py, ent: null, k, under: false });
      }
      upto(Infinity);
      out.push({ x: s.x1, y: s.y1, ent: null, k, under: false });
    }
    return out;
  }

  /** Keep caught things near their stitch. */
  tether(): void {
    for (const b of this.beads) {
      const e = b.ent;
      if (e.fixed) continue;
      const dx = e.x - b.hx, dy = e.y - b.hy, d = Math.hypot(dx, dy), m = b.how === 'ringed' ? SLACK * 2 : SLACK;
      if (d > m) {
        const k = clamp((d - m) / d, 0, 1) * 0.5;
        e.x -= dx * k;
        e.y -= dy * k;
      }
    }
  }
}
