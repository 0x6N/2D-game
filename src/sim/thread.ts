// The live thread: strokes laid by lunges, whatever is caught on them, and the loops they close.
import { clamp, dist, dist2, pointInPolygon, polygonArea, segT } from '../core/math.ts';
import type { Ent } from './types.ts';
import type { Enemy, Tear } from './ents.ts';
import { type Crossing, type Hand, type PatternHit, type Stroke, crossingsWith, pieces } from './patterns.ts';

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
}

export interface Tally {
  hand: Hand;
  chips: number;
  mult: number;
  final: number;
  total: number;
  patterns: PatternHit[];
  /** Beads including anything standing inside a loop right now. */
  beads: number;
}

export type AnchorKind = 'ent' | 'tear' | 'tack';
export interface Anchor {
  kind: AnchorKind;
  ent: Ent | null;
  x: number;
  y: number;
}

/** How far a caught thing can strain from its stitch. */
export const SLACK = 24;
const MIN_LOOP = 2600;

export class Thread {
  strokes: Stroke[] = [];
  /** Time each stroke was finished. */
  born: number[] = [];
  drawing = false;
  beads: Bead[] = [];
  laces: Lace[] = [];
  crossings: Crossing[] = [];
  loops: Loop[] = [];
  tally: Tally | null = null;

  get empty(): boolean {
    return this.strokes.length === 0;
  }

  reset(): void {
    this.strokes = [];
    this.born = [];
    this.drawing = false;
    this.beads = [];
    this.laces = [];
    this.crossings = [];
    this.loops = [];
    this.tally = null;
  }

  has(e: Ent): boolean {
    for (const b of this.beads) if (b.ent === e) return true;
    return false;
  }

  begin(x: number, y: number, t: number): void {
    this.strokes.push({ x0: x, y0: y, x1: x, y1: y, hits: 0, mid: [] });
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

  /** Extends the stroke being drawn; returns crossings newly made by this step. */
  extend(ox: number, oy: number, x: number, y: number): Crossing[] {
    const k = this.strokes.length - 1, s = this.strokes[k];
    if (!s) return [];
    s.x1 = x;
    s.y1 = y;
    if (Math.abs(x - ox) + Math.abs(y - oy) < 0.01) return [];
    const found = crossingsWith(this.strokes, ox, oy, x, y, k).filter((c) => !this.crossings.some((q) => q.a === c.a && q.b === c.b));
    for (const c of found) {
      this.crossings.push(c);
      const poly = [c.x, c.y];
      for (let i = c.a; i < c.b; i++) {
        const q = this.strokes[i]!, n = this.strokes[i + 1]!;
        if (i > c.a) poly.push(...q.mid);
        poly.push(q.x1, q.y1);
        if (dist(n.x0, n.y0, q.x1, q.y1) > 12) poly.push(n.x0, n.y0);
      }
      poly.push(...s.mid);
      if (Math.abs(polygonArea(poly)) > MIN_LOOP) this.loops.push({ poly, a: c.a, b: c.b, x: c.x, y: c.y });
    }
    return found;
  }

  /** Forget the oldest `n` strokes and everything on them. Returns what fell off. */
  drop(n: number): Bead[] {
    if (n <= 0) return [];
    const lost = this.beads.filter((b) => b.k < n);
    this.strokes.splice(0, n);
    this.born.splice(0, n);
    this.beads = this.beads.filter((b) => b.k >= n);
    for (const b of this.beads) b.k -= n;
    this.laces = this.laces.filter((l) => l.k >= n);
    for (const l of this.laces) l.k -= n;
    this.crossings = this.crossings.filter((c) => c.a >= n).map((c) => ({ ...c, a: c.a - n, b: c.b - n }));
    this.loops = this.loops.filter((c) => c.a >= n).map((c) => ({ ...c, a: c.a - n, b: c.b - n }));
    if (!this.strokes.length) this.drawing = false;
    return lost;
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

  /** Everything flies to the end of the thread: the last thing the last lunge went through, else where it stopped. */
  anchor(): Anchor | null {
    const k = this.strokes.length - 1, s = this.strokes[k];
    if (!s) return null;
    let best: Anchor = { kind: 'tack', ent: null, x: s.x1, y: s.y1 }, u = -1;
    for (const b of this.beads)
      if (b.k === k && b.how === 'pierced' && b.u > u) {
        u = b.u;
        best = { kind: 'ent', ent: b.ent, x: b.ent.x, y: b.ent.y };
      }
    for (const l of this.laces)
      if (l.k === k && l.u > u) {
        u = l.u;
        const q = l.tear.eyeletPos(l.eyelet);
        best = { kind: 'tear', ent: l.tear, x: q.x, y: q.y };
      }
    return best;
  }

  /** Path along the thread from a bead to the end. */
  pathFrom(k: number, u: number, x: number, y: number, ax: number, ay: number): number[] {
    const p = [x, y];
    const put = (qx: number, qy: number): void => {
      if (dist(p[p.length - 2]!, p[p.length - 1]!, qx, qy) > 10) p.push(qx, qy);
    };
    const last = this.strokes.length - 1;
    for (let i = k; i <= last; i++) {
      const s = this.strokes[i]!;
      if (i > k) put(s.x0, s.y0);
      let d = 0, px = s.x0, py = s.y0;
      for (let j = 0; j < s.mid.length; j += 2) {
        d += dist(px, py, s.mid[j]!, s.mid[j + 1]!);
        px = s.mid[j]!;
        py = s.mid[j + 1]!;
        if (i > k || d > u) put(px, py);
      }
      if (i < last) put(s.x1, s.y1);
    }
    p.push(ax, ay);
    return p;
  }

  /** Whole polyline for drawing: passes through caught things where they actually are. */
  polyline(): { x: number; y: number; ent: Ent | null; k: number }[] {
    const out: { x: number; y: number; ent: Ent | null; k: number }[] = [];
    let bi = 0;
    const bs = this.beads;
    for (let k = 0; k < this.strokes.length; k++) {
      const s = this.strokes[k]!, p = out[out.length - 1];
      if (!p || dist2(p.x, p.y, s.x0, s.y0) > 36) out.push({ x: s.x0, y: s.y0, ent: null, k });
      let d = 0, px = s.x0, py = s.y0;
      const upto = (lim: number): void => {
        while (bi < bs.length && bs[bi]!.k === k && bs[bi]!.u <= lim) {
          const b = bs[bi++]!;
          // Beads caught by the twin line hang off to the side; the main line does not detour to them.
          if (b.side) continue;
          out.push({ x: b.ent.x, y: b.ent.y, ent: b.ent, k });
        }
      };
      for (let j = 0; j < s.mid.length; j += 2) {
        d += dist(px, py, s.mid[j]!, s.mid[j + 1]!);
        px = s.mid[j]!;
        py = s.mid[j + 1]!;
        upto(d);
        out.push({ x: px, y: py, ent: null, k });
      }
      upto(Infinity);
      out.push({ x: s.x1, y: s.y1, ent: null, k });
    }
    return out;
  }

  /** Keep caught things near their stitch. */
  tether(): void {
    for (const b of this.beads) {
      const e = b.ent;
      if (e.fixed || (e.etype === 'enemy' && (e as Enemy).boss)) continue;
      const dx = e.x - b.hx, dy = e.y - b.hy, d = Math.hypot(dx, dy), m = SLACK + e.r * 0.3;
      if (d > m) {
        const k = clamp((d - m) / d, 0, 1) * 0.5;
        e.x -= dx * k;
        e.y -= dy * k;
      }
    }
  }
}
