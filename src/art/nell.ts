// Nell's hand, and the few things kept within its reach.
//
// It is one hand in six poses, so it is modelled once: bones with real proportions, flesh over them, and the marks that
// make it hers pinned to the skin. A pose is a list of joint angles. The recipes look at that model from above, by the
// light of the window, and embroider what they see: linen cut to the silhouette, long-and-short stitch combed along the
// bones, stem stitch for the folds, satin for the nails.
import { Emb, Kind, Print, STITCH_FLOATS, Weave } from './emb.ts';
import * as S from './shape.ts';
import { type Rgb, mix, ramp, shade } from '../core/color.ts';
import { TAU, clamp, clamp01, lerp, pointInPolygon, smoothstep } from '../core/math.ts';
import { Rng, hash1 } from '../core/rng.ts';
import type { Recipe } from '../gfx/atlas.ts';
import type { ArtPack } from './creatures/types.ts';
import type { Rig } from '../view/rigs.ts';

export type NellPose = 'ripper' | 'flat' | 'pinch' | 'needle' | 'point' | 'grip';

// ------------------------------------------------------------------------------------------------ bones

type V = readonly [number, number, number];
const RAD = Math.PI / 180;
/** World units per centimetre of Nell. */
const U = 23.5;

const sum = (a: V, ka: number, b: V, kb: number, c: V = [0, 0, 0], kc = 0): V => [a[0] * ka + b[0] * kb + c[0] * kc, a[1] * ka + b[1] * kb + c[1] * kc, a[2] * ka + b[2] * kb + c[2] * kc];
const step = (a: V, d: V, k: number): V => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V): V => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const gap = (a: V, b: V): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Joint angles in degrees, positions in centimetres. x right, y down, z up toward the eye. */
interface Pose {
  wrist: V;
  /** yaw: where the fingers point; pitch: how far they dip; roll: thumb side up. */
  turn: V;
  /** Forearm bend at the wrist: sideways, up. */
  arm: readonly [number, number];
  /** azimuth, elevation, roll, knuckle, tip */
  thumb: readonly [number, number, number, number, number];
  /** Index to little finger: spread, knuckle, middle joint, end joint, twist. */
  f: readonly (readonly [number, number, number, number, number])[];
}
interface Joint {
  p: V;
  /** Along the bone, out of its back, and toward the thumb. */
  d: V;
  n: V;
  l: V;
}
interface Digit {
  j: readonly [Joint, Joint, Joint];
  tip: V;
  len: V;
}
interface Skeleton {
  o: V;
  F: V;
  R: V;
  D: V;
  A: V;
  Ar: V;
  /** index, middle, ring, little, thumb */
  digit: Digit[];
}

const TILT = 30 * RAD, CT = Math.cos(TILT), ST = Math.sin(TILT);
/** The eye leans toward us the way it does everywhere else in the game. */
const lean = (v: V): V => [v[0], v[1] * CT - v[2] * ST, v[1] * ST + v[2] * CT];

const KNUCKLE: V[] = [[8.0, 2.5, 0.0], [8.25, 0.78, 0.3], [7.75, -0.98, 0.16], [6.95, -2.55, -0.22]];
const CARPUS: V[] = [[2.0, 1.2, -0.3], [2.0, 0.42, -0.12], [1.9, -0.42, -0.16], [1.7, -1.2, -0.38]];
const LENGTH: V[] = [[4.2, 2.45, 1.6], [4.6, 2.8, 1.7], [4.25, 2.65, 1.65], [3.35, 1.95, 1.5], [4.2, 3.05, 1.85]];
const GIRTH = [1, 1.02, 0.95, 0.83, 1];
const THUMB_ROOT: V = [1.9, 2.0, -0.75];

const skeleton = (q: Pose): Skeleton => {
  const [yaw, pitch, roll] = q.turn.map((a) => a * RAD) as [number, number, number];
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const d1: V = [cy * sp, sy * sp, cp], r1: V = [sy, -cy, 0];
  const F = lean([cy * cp, sy * cp, -sp]), R = lean(sum(r1, cr, d1, sr)), D = lean(sum(r1, -sr, d1, cr)), o = lean(q.wrist);
  const ab = q.arm[0] * RAD, ah = q.arm[1] * RAD;
  const A = unit(sum(F, -Math.cos(ab) * Math.cos(ah), R, Math.sin(ab) * Math.cos(ah), D, Math.sin(ah))), Ar = unit(sum(R, 1, A, -dot(R, A)));
  const at = (v: V): V => step(o, sum(F, v[0], R, v[1], D, v[2]), 1);
  const chain = (p: V, d: V, n: V, l: V, len: V, bend: V): Digit => {
    const j: Joint[] = [];
    for (let i = 0; i < 3; i++) {
      const c = Math.cos(bend[i]! * RAD), s = Math.sin(bend[i]! * RAD), nd = sum(d, c, n, -s), nn = sum(d, s, n, c);
      j.push({ p, d: nd, n: nn, l });
      d = nd;
      n = nn;
      p = step(p, d, len[i]!);
    }
    return { j: j as unknown as Digit['j'], tip: p, len };
  };
  const digit = q.f.map(([spread, a, b, c, twist], i) => {
    const ca = Math.cos(spread * RAD), sa = Math.sin(spread * RAD), ct = Math.cos(twist * RAD), st = Math.sin(twist * RAD), l = sum(R, ca, F, -sa);
    return chain(at(KNUCKLE[i]!), sum(F, ca, R, sa), sum(D, ct, l, st), sum(l, ct, D, -st), LENGTH[i]!, [a, b, c]);
  });
  const [az, el, ro, tm, ti] = q.thumb, ca = Math.cos(az * RAD), sa = Math.sin(az * RAD), ce = Math.cos(el * RAD), se = Math.sin(el * RAD), c = Math.cos(ro * RAD), s = Math.sin(ro * RAD);
  const across = sum(F, ca, R, sa), n0 = sum(across, se, D, ce), l0 = sum(R, ca, F, -sa);
  digit.push(chain(at(THUMB_ROOT), sum(across, ce, D, -se), sum(n0, c, l0, s), sum(l0, c, n0, -s), LENGTH[4]!, [0, tm, ti]));
  return { o, F, R, D, A, Ar, digit };
};
/** A place on the back of the hand: centimetres toward the fingers, toward the thumb, off the surface. */
const onHand = (k: Skeleton, f: number, r: number, d: number): V => step(k.o, sum(k.F, f, k.R, r, k.D, d), 1);
const onArm = (k: Skeleton, u: number, r: number, d: number): V => step(step(step(k.o, k.D, -0.4), k.A, u), sum(k.Ar, r, k.D, d), 1);

// ------------------------------------------------------------------------------------------------ flesh

/** A tapering limb with a waist; `k` is how softly it melts into its neighbours. */
interface Limb {
  a: V;
  b: V;
  ra: number;
  rm: number;
  rb: number;
  k: number;
}
interface Flesh {
  id: number;
  limbs: Limb[];
  /** The same limbs, packed: a, b-a, 1/length squared, radius as a quadratic along the limb, softness. */
  pack: Float64Array;
  c: V;
  r: number;
}
const PACK = 11;
/** Things nearer the eye are larger. */
const near = (v: V): number => 1 + v[2] / 80;
const seen = (v: V): V => [v[0] * near(v), v[1] * near(v), v[2]];

const flesh = (id: number, raw: readonly Limb[]): Flesh => {
  const limbs = raw.map((q) => {
    const ka = near(q.a), kb = near(q.b);
    return { a: seen(q.a), b: seen(q.b), ra: q.ra * ka, rm: (q.rm * (ka + kb)) / 2, rb: q.rb * kb, k: q.k * 1.35 };
  });
  let c: V = [0, 0, 0], r = 0;
  for (const q of limbs) c = sum(c, 1, sum(q.a, 0.5, q.b, 0.5), 1 / limbs.length);
  for (const q of limbs) r = Math.max(r, gap(q.a, c) + Math.max(q.ra, q.rm), gap(q.b, c) + Math.max(q.rb, q.rm));
  const pack = new Float64Array(limbs.length * PACK);
  limbs.forEach((q, i) => {
    const d = sum(q.b, 1, q.a, -1), l = dot(d, d);
    pack.set([...q.a, ...d, l > 1e-9 ? 1 / l : 0, q.ra, 4 * q.rm - 3 * q.ra - q.rb, 2 * q.ra - 4 * q.rm + 2 * q.rb, q.k], i * PACK);
  });
  return { id, limbs, pack, c, r: r + 0.4 };
};
const limb = (a: V, b: V, ra: number, rm: number, rb: number, k: number): Limb => ({ a, b, ra, rm, rb, k });
const ball = (a: V, r: number, k: number): Limb => limb(a, a, r, r, r, k);

const fingerFlesh = (g: Digit, w: number): Limb[] => {
  const [a, b, c] = g.j;
  const at = (j: Joint, l: number, u: number, n: number): V => step(step(j.p, j.d, l * u), j.n, n);
  const pk = step(b.p, sum(a.n, 0.5, b.n, 0.5), 0.2 * w), dk = step(c.p, sum(b.n, 0.5, c.n, 0.5), 0.1 * w), [l0, l1, l2] = g.len;
  return [
    limb(a.p, b.p, 0.98 * w, 0.88 * w, 0.9 * w, 0.5), limb(at(a, l0, 0.32, -0.24), at(a, l0, 0.62, -0.22), 0.8 * w, 0.84 * w, 0.78 * w, 0.6),
    limb(b.p, c.p, 0.9 * w, 0.8 * w, 0.8 * w, 0.5), limb(at(b, l1, 0.35, -0.18), at(b, l1, 0.65, -0.16), 0.72 * w, 0.75 * w, 0.7 * w, 0.6),
    limb(c.p, g.tip, 0.8 * w, 0.78 * w, 0.63 * w, 0.5), limb(at(c, l2, 0.5, -0.12), at(c, l2, 0.84, -0.1), 0.72 * w, 0.74 * w, 0.64 * w, 0.6),
    // The heads of the bones: what makes an old knuckle square rather than round.
    ball(step(pk, b.l, 0.3 * w), 0.66 * w, 0.5), ball(step(pk, b.l, -0.3 * w), 0.66 * w, 0.5), ball(step(dk, c.l, 0.26 * w), 0.58 * w, 0.5), ball(step(dk, c.l, -0.26 * w), 0.58 * w, 0.5),
  ];
};
const thumbFlesh = (g: Digit): Limb[] => {
  const [, b, c] = g.j, [, l1, l2] = g.len, k = step(c.p, sum(b.n, 0.5, c.n, 0.5), 0.22);
  const at = (j: Joint, l: number, u: number, n: number): V => step(step(j.p, j.d, l * u), j.n, n);
  return [
    limb(b.p, c.p, 1.06, 0.9, 0.98, 0.4), limb(at(b, l1, 0.3, -0.22), at(b, l1, 0.65, -0.2), 0.85, 0.86, 0.8, 0.4),
    limb(c.p, g.tip, 0.98, 0.93, 0.72, 0.4), limb(at(c, l2, 0.42, -0.2), at(c, l2, 0.8, -0.16), 0.84, 0.86, 0.74, 0.4),
    ball(step(k, c.l, 0.36), 0.68, 0.3), ball(step(k, c.l, -0.36), 0.68, 0.3),
  ];
};
const palmFlesh = (s: Skeleton): Limb[] => {
  const at = (f: number, r: number, d: number): V => onHand(s, f, r, d), out: Limb[] = [];
  KNUCKLE.forEach((m, i) => {
    const w = GIRTH[i]!, h = step(at(...m), sum(s.D, 0.55, s.digit[i]!.j[0].n, 0.45), 0.14);
    out.push(limb(at(...CARPUS[i]!), at(m[0], m[1], m[2] - 0.1), 1.3, 1, [1.02, 1.04, 0.98, 0.88][i]!, 0.9), ball(h, 0.9 * w, 0.7));
  });
  out.push(limb(at(3, 0.7, -1), at(6.6, 1.6, -0.95), 1.15, 1.15, 0.95, 0.9), limb(at(3, -0.5, -1), at(6.4, -1.6, -1), 1.15, 1.15, 0.95, 0.9), limb(at(1.4, -1.7, -1), at(5.2, -2.45, -0.9), 1.1, 1.15, 0.85, 0.9));
  // The root of the thumb, and the web between it and the first finger.
  const [t0, t1] = s.digit[4]!.j, tm = (u: number): V => step(t0.p, t0.d, LENGTH[4]![0] * u), im = (u: number): V => at(2 + 6 * u, 1.2 + 1.3 * u, -0.45);
  out.push(limb(t0.p, t1.p, 1.25, 1.2, 1.02, 0.8), limb(step(tm(0.15), t0.n, -0.4), step(tm(0.7), t0.n, -0.3), 1.1, 1.15, 0.85, 0.8), limb(tm(0.45), im(0.5), 0.85, 0.8, 0.85, 0.9), limb(tm(0.78), im(0.74), 0.55, 0.42, 0.55, 0.9));
  for (let i = 0; i < 3; i++) {
    const a = s.digit[i]!, b = s.digit[i + 1]!;
    out.push(limb(step(a.j[0].p, a.j[0].d, a.len[0] * 0.36), step(b.j[0].p, b.j[0].d, b.len[0] * 0.42), 0.7, 0.62, 0.66, 0.5));
  }
  for (const r of [0.98, -0.98]) out.push(limb(at(2, r, -0.4), onArm(s, 0.6, r, 0), 1.5, 1.58, 1.62, 0.9), limb(onArm(s, 0.6, r, 0), onArm(s, 1.5, r, 0), 1.62, 1.64, 1.66, 0.9));
  out.push(limb(onArm(s, 1.2, -1.5, 1), onArm(s, 1.9, -1.45, 0.9), 0.72, 0.74, 0.7, 0.9)); // the knob of the ulna
  return out;
};
/** Tendons and veins, laid just under the skin of the back of the hand so that the light finds them. */
const relief = (s: Skeleton, palm: readonly Limb[]): Limb[] => {
  const f = flesh(0, palm), out: Limb[] = [];
  const under = (a: number, r: number, deep: number): V => {
    let d = 2.4;
    for (let i = 0; i < 30 && d > -1; i++) {
      const p = seen(onHand(s, a, r, d)), e = fleshDist(f, p[0], p[1], p[2]);
      if (e < 0.02) break;
      d -= Math.max(0.02, e * 0.8);
    }
    return onHand(s, a, r, d - deep);
  };
  const line = (q: readonly (readonly [number, number])[], r: number, deep: number): void => {
    for (let i = 0; i + 1 < q.length; i++) out.push(limb(under(...q[i]!, deep), under(...q[i + 1]!, deep), r, r, r, 0.34));
  };
  KNUCKLE.forEach((m, i) => line([0, 0.5, 1].map((u) => [lerp(3, m[0] - 0.5, u), lerp(CARPUS[i]![1] * 0.6, m[1], u)] as const), 0.17, 0.05));
  for (const v of VEINS) line(v, 0.16, 0.07);
  return out;
};

/** On the back of the hand: [toward the fingers, toward the thumb] in centimetres. */
const VEINS = [[[2.2, -1.5], [3.4, -1.85], [4.4, -1.5], [5.4, -1.85], [6.3, -1.75]], [[2.6, 0.9], [3.5, 0.2], [4.5, 0.42], [5.5, -0.16], [6.6, -0.1]], [[4.5, 0.42], [5.4, 1.2], [6.5, 1.64]]] as const;

const melt = (a: number, b: number, k: number): number => {
  const h = k - Math.abs(a - b);
  return h > 0 ? Math.min(a, b) - (h * h * h) / (6 * k * k) : a < b ? a : b;
};
const fleshDist = (f: Flesh, x: number, y: number, z: number): number => {
  const p = f.pack;
  let d = 1e9;
  for (let i = 0; i < p.length; i += PACK) {
    const px = x - p[i]!, py = y - p[i + 1]!, pz = z - p[i + 2]!, bx = p[i + 3]!, by = p[i + 4]!, bz = p[i + 5]!;
    let t = (px * bx + py * by + pz * bz) * p[i + 6]!;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
    d = melt(d, Math.sqrt(dx * dx + dy * dy + dz * dz) - p[i + 7]! - t * (p[i + 8]! + t * p[i + 9]!), p[i + 10]!);
  }
  return d;
};

class Body {
  readonly parts: Flesh[];
  constructor(readonly k: Skeleton, tool?: readonly Limb[]) {
    const palm = palmFlesh(k);
    this.parts = [flesh(0, [...palm, ...(k.D[2] > 0.7 ? relief(k, palm) : [])]), ...k.digit.map((g, i) => flesh(i + 1, i < 4 ? fingerFlesh(g, GIRTH[i]!) : thumbFlesh(g)))];
    if (tool) this.parts.push(flesh(6, tool));
  }
  private hitId = 0;
  /** Distance to the nearest skin. Fingers melt into the palm but never into each other. */
  dist(x: number, y: number, z: number, skip = -1): number {
    let d = 1e9, palm = 1e9;
    for (const f of this.parts) {
      if (f.id === skip) continue;
      const cx = x - f.c[0], cy = y - f.c[1], cz = z - f.c[2], far = Math.sqrt(cx * cx + cy * cy + cz * cz) - f.r;
      if (far > d + 0.6) continue;
      const e = far > 1.5 ? far : fleshDist(f, x, y, z);
      if (f.id === 0) palm = e;
      const v = f.id > 0 && f.id < 6 && palm < 1e8 ? melt(palm, e, 0.9) : e;
      if (v < d) {
        d = v;
        this.hitId = e <= palm ? f.id : 0;
      }
    }
    return d;
  }
  /** Drops a line from the eye. */
  look(x: number, y: number, skip = -1): { p: V; n: V; id: number } | null {
    let z = 24;
    for (let i = 0; i < 64 && z > -8; i++) {
      const d = this.dist(x, y, z, skip);
      if (d < 0.01) return { p: [x, y, z], id: this.hitId, n: this.normal(x, y, z, skip) };
      z -= Math.max(0.014, d * 0.94);
    }
    return null;
  }
  normal(x: number, y: number, z: number, skip = -1): V {
    const h = 0.035, a = this.dist(x + h, y - h, z - h, skip), b = this.dist(x - h, y - h, z + h, skip), c = this.dist(x - h, y + h, z - h, skip), d = this.dist(x + h, y + h, z + h, skip);
    return unit([a - b - c + d, c + d - a - b, b + d - a - c]);
  }
}

// ------------------------------------------------------------------------------------------------ light

const KEY = unit([-0.5, -0.62, 0.62]);
/** Thread shades, darkest fold to window-lit. */
const SKIN = ramp([[0, 0x5a3533], [0.16, 0x7c4c44], [0.32, 0x9d6a59], [0.46, 0xb9856c], [0.6, 0xcf9f82], [0.72, 0xdcb395], [0.84, 0xe8c6a9], [0.94, 0xf0d5ba], [1, 0xf5dfc7]]);

interface Sight {
  x0: number;
  y0: number;
  s: number;
  w: number;
  h: number;
  id: Int8Array;
  z: Float32Array;
  tone: Float32Array;
  /** Flush of blood near the surface. */
  warm: Float32Array;
  ax: Float32Array;
  ay: Float32Array;
  /** Nearest bone of its finger, 0..2. */
  bone: Int8Array;
}

const STEP = 3.4;
const sight = (b: Body, box: S.Box): Sight => {
  const s = STEP, w = Math.ceil((box.x1 - box.x0) / s) + 1, h = Math.ceil((box.y1 - box.y0) / s) + 1, n = w * h;
  const g: Sight = { x0: box.x0, y0: box.y0, s, w, h, id: new Int8Array(n).fill(-1), z: new Float32Array(n), tone: new Float32Array(n), warm: new Float32Array(n), ax: new Float32Array(n), ay: new Float32Array(n), bone: new Int8Array(n) };
  const k = b.k, wrist = seen(k.o);
  // Every bone pulls the thread along itself.
  const bones: { a: V; b: V; id: number; m: number }[] = [];
  KNUCKLE.forEach((m, i) => bones.push({ a: seen(onHand(k, 0.5, CARPUS[i]![1], 0)), b: seen(onHand(k, ...m)), id: 0, m: 0 }));
  bones.push({ a: seen(onArm(k, 8, 0, 0)), b: seen(onHand(k, 0.5, 0, 0)), id: 0, m: 0 });
  k.digit.forEach((q, i) => q.j.forEach((j, m) => bones.push({ a: seen(j.p), b: seen(m < 2 ? q.j[m + 1]!.p : q.tip), id: i + 1, m })));
  const rosy: [V, number, number][] = k.digit.flatMap((q, i) => [[seen(step(q.j[0].p, q.j[0].n, 0.8)), 1.15, i < 4 ? 0.5 : 0], [seen(step(q.j[1].p, q.j[1].n, 0.7)), 0.95, i < 4 ? 0.62 : 0.2], [seen(step(q.j[2].p, q.j[2].n, 0.6)), 0.75, 0.42], [seen(step(q.tip, q.j[2].d, 0.4)), 1.05, 0.72]] as [V, number, number][]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (box.x0 + i * s) / U, y = (box.y0 + j * s) / U, q = b.look(x, y, 6);
    if (!q) continue;
    const o = j * w + i, [nx, ny, nz] = q.n;
    let ao = 0;
    for (let e = 0.4, m = 1; e < 1.7; e += 0.5, m *= 0.55) ao += (Math.max(0, e - b.dist(x + nx * e, y + ny * e, q.p[2] + nz * e)) / e) * m;
    // Fingers shade each other, softly.
    let lit = 1;
    for (let t = 0.35; t < 4.5; ) {
      const d = b.dist(x + nx * 0.08 + KEY[0] * t, y + ny * 0.08 + KEY[1] * t, q.p[2] + nz * 0.08 + KEY[2] * t);
      lit = Math.min(lit, (5 * d) / t);
      if (lit < 0.02) break;
      t += Math.max(0.3, d * 0.85);
    }
    const kd = Math.max(0, dot(q.n, KEY)) * lerp(0.42, 1, smoothstep(0, 1, lit)), up = dot(sum(q.p, 1, wrist, -1), k.A);
    g.id[o] = q.id;
    g.z[o] = q.p[2];
    g.tone[o] = clamp01((0.2 + 0.17 * nz + 0.58 * kd) * lerp(1, clamp01(1 - ao * 0.6), 0.85) * lerp(1, 0.62, smoothstep(-1.5, 0.1, up)));
    for (const [c, r, a] of rosy) g.warm[o] = Math.max(g.warm[o]!, a * Math.exp(-((gap(c, q.p) / r) ** 2)));
    let ax = 0, ay = 0, az = 0, closest = 1e9;
    for (const m of bones) {
      if (m.id !== q.id && m.id !== 0 && q.id !== 0) continue;
      const bx = m.b[0] - m.a[0], by = m.b[1] - m.a[1], bz = m.b[2] - m.a[2], l = bx * bx + by * by + bz * bz, t = clamp01(((x - m.a[0]) * bx + (y - m.a[1]) * by + (q.p[2] - m.a[2]) * bz) / l);
      const dd = (x - m.a[0] - bx * t) ** 2 + (y - m.a[1] - by * t) ** 2 + (q.p[2] - m.a[2] - bz * t) ** 2 + 0.05, wt = 1 / (dd * dd * Math.sqrt(l));
      if (m.id === q.id && dd < closest) {
        closest = dd;
        g.bone[o] = m.m;
      }
      ax += bx * wt;
      ay += by * wt;
      az += bz * wt;
    }
    // Thread lies on the skin, not inside it: follow the bone along the surface, so a finger seen end-on is combed round its tip.
    const into = ax * nx + ay * ny + az * nz, a3 = Math.hypot(ax, ay, az) || 1, tx = (ax - into * nx) / a3, ty = (ay - into * ny) / a3, al = Math.hypot(tx, ty);
    if (al > 0.08) {
      g.ax[o] = tx / al;
      g.ay[o] = ty / al;
    } else {
      const bl = Math.hypot(ax, ay) || 1;
      g.ax[o] = ax / bl;
      g.ay[o] = ay / bl;
    }
  }
  return g;
};
const cell = (g: Sight, x: number, y: number): number => {
  const i = Math.round((x - g.x0) / g.s), j = Math.round((y - g.y0) / g.s);
  return i < 0 || j < 0 || i >= g.w || j >= g.h ? -1 : j * g.w + i;
};
const idAt = (g: Sight, x: number, y: number): number => {
  const c = cell(g, x, y);
  return c < 0 ? -1 : g.id[c]!;
};
/** Bilinear, but never across the edge between two fingers. */
const read = (g: Sight, f: Float32Array, x: number, y: number, id: number): number => {
  const u = (x - g.x0) / g.s, v = (y - g.y0) / g.s, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  let t = 0, tw = 0;
  for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
    const X = i + a, Y = j + b;
    if (X < 0 || Y < 0 || X >= g.w || Y >= g.h) continue;
    const o = Y * g.w + X, q = g.id[o]!;
    if (q < 0 || (q !== id && q !== 0 && id !== 0)) continue;
    const wt = (a ? fu : 1 - fu) * (b ? fv : 1 - fv) + 1e-4;
    t += f[o]! * wt;
    tw += wt;
  }
  return tw > 0 ? t / tw : 0;
};

// ------------------------------------------------------------------------------------------------ needlework

/** The silhouette of some flesh as the eye sees it, walked round once and cut to at most `max` points. */
const silhouette = (q: Flesh, max = 116): S.Shape => {
  // Nearest the line of sight ever comes to the skin, negative inside, and the depth where it does.
  let zc = 0;
  const f = (x: number, y: number): number => {
    let best = 1e9;
    for (let z = q.c[2] + q.r; z > q.c[2] - q.r; ) {
      const d = fleshDist(q, x, y, z);
      if (d < best) [best, zc] = [d, z];
      z -= Math.max(0.2, Math.abs(d) * 0.85);
    }
    for (let h = 0.18; h > 0.03; h *= 0.35) {
      const m = fleshDist(q, x, y, zc), a = fleshDist(q, x, y, zc - h), b = fleshDist(q, x, y, zc + h), c = a + b - 2 * m;
      zc += clamp(c > 1e-6 ? ((a - b) * h) / (2 * c) : a < b ? -h : h, -h, h);
    }
    return Math.min(best, fleshDist(q, x, y, zc));
  };
  let x = -1e9, y = 0;
  for (const l of q.limbs) for (const p of [l.a, l.b]) if (p[0] > x) [x, y] = [p[0], p[1]];
  while (f(x, y) < 0) x += 0.04;
  const out: S.Shape = [], h = 0.02, ds = 0.1, sx = x, sy = y;
  for (let i = 0; i < 2400; i++) {
    // At the nearest depth the depth itself does not matter to first order, so two more looks give the way out.
    const d = f(x, y), here = fleshDist(q, x, y, zc);
    let gx = fleshDist(q, x + h, y, zc) - here, gy = fleshDist(q, x, y + h, zc) - here;
    const l = Math.hypot(gx, gy) || 1;
    gx /= l;
    gy /= l;
    const back = clamp(d, -0.15, 0.15);
    x += -gy * ds - gx * back;
    y += gx * ds - gy * back;
    out.push(x * U, y * U);
    if (i > 20 && Math.hypot(x - sx, y - sy) < ds * 0.8) break;
  }
  const r: S.Shape = [];
  for (const p of S.resample(out, Math.max(3.4, ((out.length / 2) * ds * U) / max), true)) r.push(p.x, p.y);
  return r;
};

type Take = (id: number, x: number, y: number) => boolean;
/** One laid stitch of skin, kept so that every layer of a hand is sewn with the very same threads. */
interface Laid {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  c: Rgb;
  id: number;
  seed: number;
}
const FLOSS = 2.05;

/** Long-and-short stitch: evenly spaced lines combed along the bones, cut into staggered lengths and shaded. `bare` leaves some lit linen showing. */
const comb = (g: Sight, rnd: () => number, take: Take, bare: (x: number, y: number) => number, len = 27): Laid[] => {
  const sep = FLOSS * 0.86, laid: Laid[] = [], gs = sep, gw = Math.ceil((g.w * g.s) / gs) + 1, gh = Math.ceil((g.h * g.s) / gs) + 1;
  const near2: number[][] = Array.from({ length: gw * gh }, () => []);
  const free = (x: number, y: number, r: number): boolean => {
    const ci = Math.floor((x - g.x0) / gs), cj = Math.floor((y - g.y0) / gs);
    for (let j = Math.max(0, cj - 1); j <= Math.min(gh - 1, cj + 1); j++) for (let i = Math.max(0, ci - 1); i <= Math.min(gw - 1, ci + 1); i++) {
      const c = near2[j * gw + i]!;
      for (let k = 0; k < c.length; k += 2) if ((c[k]! - x) ** 2 + (c[k + 1]! - y) ** 2 < r * r) return false;
    }
    return true;
  };
  const ok = (x: number, y: number, id: number): boolean => {
    const q = idAt(g, x, y);
    return q >= 0 && q < 6 && (q === id || (q === 0) !== (id === 0)) && take(q, x, y);
  };
  const lines: { p: number[]; id: number[] }[] = [];
  const trace = (x: number, y: number): boolean => {
    const id0 = idAt(g, x, y);
    if (id0 < 0 || !ok(x, y, id0) || !free(x, y, sep * 0.95)) return false;
    const ds = 2.4, half = (sg: number): { p: number[]; id: number[] } => {
      const p: number[] = [], ids: number[] = [];
      let px = x, py = y, id = id0, dx = 0, dy = 0;
      for (let i = 0; i < 260; i++) {
        let ax = read(g, g.ax, px, py, id), ay = read(g, g.ay, px, py, id);
        const l = Math.hypot(ax, ay) || 1;
        ax /= l;
        ay /= l;
        if (i ? ax * dx + ay * dy < 0 : sg < 0) {
          ax = -ax;
          ay = -ay;
        }
        dx = ax;
        dy = ay;
        px += dx * ds;
        py += dy * ds;
        if (!ok(px, py, id) || !free(px, py, sep * 0.6)) break;
        const q = idAt(g, px, py);
        id = q;
        p.push(px, py);
        ids.push(q);
      }
      return { p, id: ids };
    };
    const a = half(1), b = half(-1), p: number[] = [], id: number[] = [];
    for (let i = b.p.length - 2; i >= 0; i -= 2) p.push(b.p[i]!, b.p[i + 1]!);
    for (let i = b.id.length - 1; i >= 0; i--) id.push(b.id[i]!);
    p.push(x, y, ...a.p);
    id.push(id0, ...a.id);
    if (p.length < 6) return false;
    for (let i = 0; i < p.length; i += 2) {
      const ci = Math.floor((p[i]! - g.x0) / gs), cj = Math.floor((p[i + 1]! - g.y0) / gs);
      if (ci >= 0 && cj >= 0 && ci < gw && cj < gh) near2[cj * gw + ci]!.push(p[i]!, p[i + 1]!);
    }
    lines.push({ p, id });
    return true;
  };
  // Grow outward from each finished line, then sweep for anything missed.
  const sweep = (): void => {
    for (let y = g.y0; y < g.y0 + g.h * g.s; y += 5) for (let x = g.x0; x < g.x0 + g.w * g.s; x += 5) {
      if (!trace(x, y)) continue;
      for (let q = lines.length - 1; q < lines.length; q++) {
        const l = lines[q]!.p;
        for (let i = 2; i + 2 < l.length; i += 8) {
          const tx = l[i + 2]! - l[i - 2]!, ty = l[i + 3]! - l[i - 1]!, m = Math.hypot(tx, ty) || 1;
          for (const sd of [1, -1]) trace(l[i]! - (ty / m) * sep * sd, l[i + 1]! + (tx / m) * sep * sd);
        }
      }
    }
  };
  sweep();
  for (const l of lines) {
    // Sew each row from the end nearer the window, so that the starts left showing are the lit ones.
    const last = l.p.length - 2;
    if ((l.p[last]! - l.p[0]!) * KEY[0] + (l.p[last + 1]! - l.p[1]!) * KEY[1] > 0) {
      const q: number[] = [];
      for (let i = last; i >= 0; i -= 2) q.push(l.p[i]!, l.p[i + 1]!);
      l.p = q;
      l.id.reverse();
    }
    const n = l.p.length / 2, per = len / 2.4, tn = Array.from({ length: n }, (_, i) => read(g, g.tone, l.p[i * 2]!, l.p[i * 2 + 1]!, l.id[i]!));
    let i = -Math.floor(rnd() * per);
    while (i < n - 1) {
      // Shorter stitches where the light turns quickly, long ones where it lies flat.
      const j = clamp(i, 0, n - 1), turn = Math.abs(tn[Math.min(n - 1, j + Math.round(per))]! - tn[j]!);
      const m = Math.max(3, Math.round(per * (0.8 + rnd() * 0.4) * lerp(1.1, 0.42, smoothstep(0.04, 0.24, turn)))), a = Math.max(0, i), b = Math.min(n - 1, i + m), c = (a + b) >> 1;
      i += m;
      if (b - a < 1) continue;
      const id = l.id[c]!, t = (tn[a]! + tn[c]! * 2 + tn[b]!) / 4, wm = read(g, g.warm, l.p[c * 2]!, l.p[c * 2 + 1]!, id);
      if (rnd() < bare(l.p[c * 2]!, l.p[c * 2 + 1]!) * smoothstep(0.5, 0.62, t) * smoothstep(0.92, 0.8, t)) continue;
      const x0 = l.p[a * 2]!, y0 = l.p[a * 2 + 1]!, x1 = l.p[b * 2]!, y1 = l.p[b * 2 + 1]!, d = Math.hypot(x1 - x0, y1 - y0) || 1, ov = b < n - 1 ? 1.9 : 0;
      laid.push({ x0, y0, x1: x1 + ((x1 - x0) / d) * ov, y1: y1 + ((y1 - y0) / d) * ov, c: skin(t + (rnd() - 0.5) * 0.045, wm), id, seed: rnd() });
    }
  }
  return laid;
};
const skin = (t: number, warm: number): Rgb => mix(SKIN(t), mix(0xa8584c, 0xefb29c, clamp01(t)), warm * 0.42);

// ------------------------------------------------------------------------------------------------ what makes it hers

type Q = readonly [x: number, y: number, z: number];
const flat = (q: readonly Q[]): S.Shape => q.flatMap((p) => [p[0], p[1]]);

/** One posed hand, looked at once, and the ways of drawing on its skin. */
class Hand {
  readonly k: Skeleton;
  readonly b: Body;
  readonly g: Sight;
  /** Linen for the palm and each finger, and the same a hair smaller: the line no stitch may cross. */
  readonly cut: S.Shape[];
  private readonly inner: S.Shape[];
  constructor(p: Pose, tool?: readonly Limb[]) {
    this.k = skeleton(p);
    this.b = new Body(this.k, tool);
    const box = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    for (const f of this.b.parts) if (f.id < 6) for (const l of f.limbs) for (const q of [l.a, l.b]) {
      box.x0 = Math.min(box.x0, (q[0] - 2.2) * U);
      box.x1 = Math.max(box.x1, (q[0] + 2.2) * U);
      box.y0 = Math.min(box.y0, (q[1] - 2.2) * U);
      box.y1 = Math.max(box.y1, (q[1] + 2.2) * U);
    }
    this.g = sight(this.b, box);
    this.cut = this.b.parts.filter((f) => f.id < 6).map((f) => silhouette(f));
    this.inner = this.cut.map((c) => S.offset(c, -1.1));
  }
  private laid: Laid[] | null = null;
  get stitches(): Laid[] {
    const r = new Rng(1978);
    if (!this.laid) {
      const o = seen(this.k.o), A = this.k.A, g = this.g;
      // Nobody will look up her sleeve.
      const bare = (x: number, y: number): boolean => { const c = cell(g, x, y); return c < 0 || (x / U - o[0]) * A[0] + (y / U - o[1]) * A[1] + (g.z[c]! - o[2]) * A[2] < 0.1; };
      this.laid = comb(this.g, () => r.next(), (id, x, y) => bare(x, y) && this.owner(id, x, y) >= 0, (x, y) => (this.seams.some((f) => Math.abs(f(x, y)) < 26) ? 0 : 0.22));
      for (const q of this.laid) q.id = this.owner(q.id, (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2);
    }
    return this.laid;
  }
  /** Which piece of linen a stitch at (x, y) belongs to, or -1. Skin that has melted out of the palm goes with the finger it melts into. */
  private owner(id: number, x: number, y: number): number {
    if (pointInPolygon(x, y, this.inner[id]!)) return id;
    for (let i = 0; i < 6; i++) if (pointInPolygon(x, y, this.inner[i]!)) return i;
    // in the crook between two fingers
    let close = 0;
    for (const c of this.cut) for (let i = 0; i < c.length; i += 2) if ((c[i]! - x) ** 2 + (c[i + 1]! - y) ** 2 < 70) {
      if (++close > 1) return id;
      break;
    }
    return -1;
  }
  /** Linen for part of a digit: only its last bone, or a finger's first two. */
  part(id: number, last: boolean): S.Shape {
    if (id === 5) return silhouette(flesh(5, thumbFlesh(this.k.digit[4]!).slice(2, 4)));
    const l = fingerFlesh(this.k.digit[id - 1]!, GIRTH[id - 1]!);
    return silhouette(flesh(id, last ? [l[4]!, l[5]!, l[8]!, l[9]!] : l.filter((_, i) => i !== 4 && i !== 5)));
  }
  bone(x: number, y: number): number {
    const c = cell(this.g, x, y);
    return c < 0 ? 0 : this.g.bone[c]!;
  }
  /** Lines along which layers change over; no linen is left bare near them. */
  seams: ((x: number, y: number) => number)[] = [];
  /** Is this bit of skin the nearest thing to the eye? */
  shows(q: Q, slack = 0.4): boolean {
    const c = cell(this.g, q[0], q[1]);
    return c >= 0 && this.g.id[c]! >= 0 && this.g.z[c]! < q[2] + slack;
  }
  tone(x: number, y: number): number {
    return read(this.g, this.g.tone, x, y, idAt(this.g, x, y));
  }
  /** Goes out from inside the flesh along `r` until it meets the surface. */
  private skinAt(id: number, p: V, r: V): Q {
    const c = seen(p), f = this.b.parts[id]!;
    let t = 2.4;
    for (let i = 0; i < 40; i++) {
      const d = fleshDist(f, c[0] + r[0] * t, c[1] + r[1] * t, c[2] + r[2] * t);
      if (d < 0.01 || t < 0) break;
      t -= Math.max(0.01, d * 0.9);
    }
    return [(c[0] + r[0] * t) * U, (c[1] + r[1] * t) * U, c[2] + r[2] * t];
  }
  /** On a finger: past joint `j` by `u` cm, `th` degrees round from its back toward the thumb. The skin bends with the joint. */
  finger(id: number, j: number, u: number, th: number): Q {
    const d = this.k.digit[id - 1]!, J = d.j[j]!, c = Math.cos(th * RAD), s = Math.sin(th * RAD);
    if (j > 0) {
      const I = d.j[j - 1]!, m = smoothstep(-0.7, 0.7, u), n = unit(sum(I.n, 1 - m, J.n, m));
      return this.skinAt(id, step(J.p, u < 0 ? I.d : J.d, u), unit(sum(n, c, J.l, s)));
    }
    return this.skinAt(id, step(J.p, J.d, u), unit(sum(J.n, c, J.l, s)));
  }
  /** On the back of the hand. */
  back(f: number, r: number): Q {
    return this.skinAt(0, onHand(this.k, f, r, -0.4), this.k.D);
  }
  /** Keeps the stretches of a line that can be seen. */
  runs(q: readonly Q[], slack = 0.4): S.Shape[] {
    const out: S.Shape[] = [];
    let cur: Q[] = [];
    for (const p of q) {
      if (this.shows(p, slack)) cur.push(p);
      else {
        if (cur.length > 2) out.push(flat(cur));
        cur = [];
      }
    }
    if (cur.length > 2) out.push(flat(cur));
    return out;
  }
}

const many = <T>(n: number, f: (u: number) => T): T[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** The drawn edge: heavier on the side away from the window, missing where a finger simply becomes the hand. */
const contour = (e: Emb, h: Hand, id: number, o: S.Shape, take: Take): void => {
  const s = S.resample(o, 3, true), n = s.length, g = h.g;
  let area = 0;
  for (let i = 0; i < n; i++) area += s[i]!.x * s[(i + 1) % n]!.y - s[(i + 1) % n]!.x * s[i]!.y;
  const sg = area > 0 ? 1 : -1, on = s.map((p) => {
    const nx = p.ty * sg, ny = -p.tx * sg;
    const ix = p.x - nx * 3.2, iy = p.y - ny * 3.2, a = cell(g, ix, iy), b = cell(g, p.x + nx * 3.4, p.y + ny * 3.4);
    if (a < 0 || g.id[a] !== id || !take(id, ix, iy)) return -1;
    if (b >= 0 && g.id[b]! >= 0 && Math.abs(g.z[b]! - g.z[a]!) < 0.42) return -1;
    return clamp01(0.35 + 0.65 * (nx * 0.62 + ny * 0.78)) + (b >= 0 && g.id[b]! >= 0 ? 0.25 : 0);
  });
  for (let i = 0; i < n; i++) {
    const a = on[i]!, j = (i + 2) % n;
    if (a < 0 || on[(i + 1) % n]! < 0) continue;
    const p = s[i]!, q = s[j]!, w = 1 + a * 1.15;
    e.line(p.x, p.y, q.x, q.y, mix(0xa8705c, 0x5f3836, clamp01(a * 0.9)), { w, gloss: 0.2, shadow: 0.12, twist: 0.4 });
  }
};

/** A drawn line that swells and thins, the way ink does. */
const swell = (e: Emb, r: S.Shape, c: (x: number, y: number) => Rgb, w: number, o: { shadow?: number; gloss?: number; thin?: number } = {}): void => {
  const s = S.resample(r, Math.max(1.6, w * 1.3)), n = s.length, thin = o.thin ?? 0.4;
  for (let i = 0; i < n - 1; i++) {
    const a = s[i]!, b = s[Math.min(n - 1, i + 2)]!;
    e.line(a.x, a.y, b.x, b.y, c(a.x, a.y), { w: w * (thin + (1 - thin) * Math.sin(((i + 0.7) / n) * Math.PI) ** 0.8), gloss: o.gloss ?? 0.2, shadow: o.shadow ?? 0.05, twist: 0.3 });
  }
};
/** Folds of skin over a joint: they part in the middle and gather at the sides, like the grain round a knot in wood. Bending irons them out. */
const folds = (e: Emb, h: Hand, id: number, j: number, at: readonly number[], half: number, w: number, dark: number, least = 0): void => {
  const J = h.k.digit[id - 1]!.j, bend = Math.acos(clamp(dot(J[j]!.d, J[j - 1]!.d), -1, 1)) / RAD, k = Math.max(least, clamp01(1.12 - bend / 62));
  at.forEach((s0, i) => {
    if (k < 0.3 && s0 < 0) return;
    const r0 = hash1(id * 31 + j * 7 + i * 3), r1 = hash1(id * 17 + j * 5 + i * 11), reach = half * lerp(0.5, 1, k) * (0.6 + 0.4 * r0) * (1 - Math.abs(s0) * 0.5), off = (r1 - 0.5) * 20;
    const q = many(14, (u) => {
      const v = u * 2 - 1, c = Math.cos(v * 1.35) ** 2;
      return h.finger(id, j, s0 * (0.84 + 0.16 * c * k) + 0.07 * (r0 - 0.4) * (c - 0.5) + (1 - k) * (0.2 + 0.2 * c), v * reach + off);
    });
    for (const r of h.runs(q)) {
      swell(e, r, (x, y) => skin(h.tone(x, y) - dark * lerp(0.6, 1, k), 0.5), w * lerp(0.85, 1, k));
      if (k > 0.35) swell(e, r.map((v, n) => v + (n % 2 ? -1.35 : -1.1) * w), (x, y) => skin(h.tone(x, y) + 0.09 * k, 0.2), w * 0.8, { shadow: 0, gloss: 0.4 });
    }
  });
};
/** Where a finger bends, the inside creases. */
const crease = (e: Emb, h: Hand, id: number, j: number, side: number): void => {
  for (const [s0, a0, a1, w] of [[0.04, 84, 150, 1.9], [-0.16, 100, 142, 1.3]] as const) {
    for (const r of h.runs(many(8, (u) => h.finger(id, j, s0 * (1 - u), side * lerp(a0, a1, u))))) swell(e, r, (x, y) => skin(h.tone(x, y) - 0.17, 0.6), w);
  }
};

/** Short, clean, a little ridged. */
const nail = (e: Emb, h: Hand, id: number): void => {
  const d = h.k.digit[id - 1]!, J = d.j[2], w = id === 5 ? 1.12 : GIRTH[id - 1]!, L = d.len[2];
  const from = (id === 5 ? 0.62 : 0.66) * (L / 1.7), to = L + (id === 5 ? 0.3 : 0.26) * w, W = 50;
  const at = (u: number, th: number): Q => {
    const q = h.finger(id, 2, lerp(from, to, u), th), c = Math.cos(th * RAD), s = Math.sin(th * RAD), k = 0.035 * U;
    return [q[0] + (J.n[0] * c + J.l[0] * s) * k, q[1] + (J.n[1] * c + J.l[1] * s) * k, q[2] + 0.04];
  };
  const face = (th: number): number => J.n[2] * Math.cos(th * RAD) + J.l[2] * Math.sin(th * RAD);
  let a0 = -W, a1 = W;
  while (a0 < a1 && face(a0) < 0.1) a0 += 2;
  while (a1 > a0 && face(a1) < 0.1) a1 -= 2;
  if (a1 - a0 < 14) return;
  // Where each lengthwise line begins and ends: a round cuticle, a nearly square tip.
  const lo = (th: number): number => 0.44 * (1 - Math.sqrt(Math.max(0, 1 - (th / 56) ** 2))), hi = (th: number): number => 1 - 0.15 * (th / W) ** 2;
  const rim: Q[] = [...many(14, (u) => at(lo(lerp(a0, a1, u)), lerp(a0, a1, u))), ...many(10, (u) => at(hi(lerp(a1, a0, u)), lerp(a1, a0, u)))];
  if (!h.shows(at(0.5, (a0 + a1) / 2), 0.5)) return;
  const mid = at(0.5, (a0 + a1) / 2), lit = h.tone(mid[0], mid[1]);
  e.fabric(flat(rim), { color: mix(0xd3a08c, 0xecc4b0, lit), weave: Weave.Silk, puff: 5, lift: 0.85, gloss: 0.6, shadow: 0.35, pitch: 1.6 });
  const l0 = at(0.6, a0), l1 = at(0.6, a1), n = Math.max(3, Math.round(Math.hypot(l1[0] - l0[0], l1[1] - l0[1]) / 1.5));
  for (let i = 0; i <= n; i++) {
    const th = lerp(a0 + 2, a1 - 2, i / n), l = lo(th), m = hi(th), cut = [l + 0.02, l + 0.21 + e.rnd() * 0.05, 0.6 + e.rnd() * 0.12, m - 0.15, m];
    const shine = Math.exp(-(((th - lerp(a0, a1, 0.3)) / 12) ** 2)), k = 0.42 + 0.52 * lit + 0.16 * shine - 0.2 * (Math.abs(th) / W) ** 3;
    for (let c = 0; c < 4; c++) {
      const a = at(cut[c]!, th), b = at(cut[c + 1]!, th), base = c === 3 ? 0xf2e6d2 : c === 0 ? 0xf0cfbd : 0xe4ac9a;
      e.line(a[0], a[1], b[0], b[1], mix(mix(0x9d6558, base, clamp01(k * 1.25)), 0xfff3e6, shine * (c === 3 ? 0.2 : 0.42) * lit), { w: 1.7, gloss: 0.75, shadow: 0.06, twist: 0.15 });
    }
  }
  const dim = (x: number, y: number): Rgb => skin(h.tone(x, y) - 0.2, 0.6);
  swell(e, flat([...many(5, (u) => at(lerp(hi(a0) - 0.1, lo(a0), u), a0)), ...many(14, (u) => at(lo(lerp(a0, a1, u)) - 0.02, lerp(a0, a1, u))), ...many(5, (u) => at(lerp(lo(a1), hi(a1) - 0.1, u), a1))]), dim, 1.7, { thin: 0.6, shadow: 0.1 });
  swell(e, flat(many(10, (u) => at(hi(lerp(a0, a1, u)) + 0.02, lerp(a0, a1, u)))), dim, 1.3, { thin: 0.5, shadow: 0.08 });
};

/** Sixty-nine years of sun through the front window: [toward the fingers, toward the thumb, size]. */
const SPOTS = [[5.9, 1.6, 2.6], [5.3, 1.05, 1.5], [6.3, 0.1, 1.6], [4.4, 1.7, 1.9], [3.6, -0.5, 2.8], [3.2, -0.05, 1.4], [4.9, -1.3, 1.9], [5.7, -2, 2.3], [5.3, -2.35, 1.3], [2.3, -1, 1.9], [2.2, 1.6, 2.2]] as const;

const marks = (e: Emb, h: Hand): void => {
  // little gathers of loose skin over the big knuckles
  if (h.k.D[2] > 0.7) KNUCKLE.forEach(([f, r], i) => {
    if (dot(h.k.digit[i]!.j[0].d, h.k.F) < 0.94) return; // a bent knuckle is smooth
    for (const [a, wd, sd] of [[-0.5, 0.5, -1], [-0.24, 0.72, -1], [0.16, 0.66, 1], [0.42, 0.42, 1]] as const) {
      const w = wd * GIRTH[i]! * (0.8 + 0.4 * hash1(i * 13 + a * 40)), o = (hash1(i * 7 + a * 90) - 0.5) * 0.2;
      for (const q of h.runs(many(10, (u) => h.back(f + a + 0.09 * sd * Math.cos((u - 0.5) * 2.6), r + o + (u - 0.5) * 2 * w)))) swell(e, q, (x, y) => skin(h.tone(x, y) - 0.085, 0.4), 1.6, { shadow: 0.02, thin: 0.2 });
    }
  });
  for (const [f, r, s] of SPOTS) {
    const q = h.back(f, r);
    if (!h.shows(q)) continue;
    const c = mix(skin(h.tone(q[0], q[1]) - 0.07, 0), 0xb07d52, 0.4);
    e.satin(S.ellipse(q[0], q[1], s * 1.25, s * 0.95, f * 3, 10), c, h.g.ax[cell(h.g, q[0], q[1])]! < 0 ? 2.2 : 0.9, { w: 1.3, shadow: 0, gloss: 0.15 });
    e.knot(q[0] + 0.3, q[1] + 0.2, s * 0.56, mix(c, 0xa5744a, 0.25), { shadow: 0, gloss: 0.1 });
  }
};
/** The scar is from pinking shears, 1978. She says it was the cat. */
const scar = (e: Emb, h: Hand): void => {
  const at = (u: number, w = 0): Q => h.finger(1, 0, lerp(1.35, 2.75, u) + w * 0.12, lerp(-22, 30, u) + w * 12);
  for (const r of h.runs(many(10, (u) => at(u)))) {
    e.stem(r.map((v, i) => v + (i % 2 ? 1.3 : 1.1)), (x, y) => skin(h.tone(x, y) - 0.12, 0.5), { w: 1.3, shadow: 0.05, gloss: 0.2, len: 5 });
    e.stem(r, 0xf8dfc9, { w: 1.9, shadow: 0.1, gloss: 0.5, len: 5 });
  }
  for (const u of [0.2, 0.5, 0.8]) {
    const a = at(u, -1), b = at(u, 1);
    if (h.shows(a) && h.shows(b)) e.line(a[0], a[1], b[0], b[1], 0xf1d2bc, { w: 1.2, shadow: 0.06, gloss: 0.4 });
  }
};

// ------------------------------------------------------------------------------------------------ Mr. Unwin

const PIN = { color: 0xd3dbe4, weave: Weave.Silk, puff: 2.6, lift: 1.25, gloss: 1, shadow: 0.8, pitch: 0.7 };
/** Draws in a tool's own space: `s` up the handle from the working point, `c` across it. */
const along = (a: number) => {
  const x = Math.cos(a), y = Math.sin(a);
  return (...p: number[]): S.Shape => {
    const o: S.Shape = [];
    for (let i = 0; i < p.length; i += 2) o.push(p[i]! * x - p[i + 1]! * y, p[i]! * y + p[i + 1]! * x);
    return o;
  };
};
/** Lathe work: [distance along, half width]. */
const turned = (T: ReturnType<typeof along>, prof: readonly (readonly [number, number])[]): S.Shape => {
  const c = S.curve(prof.flat(), 5), o: number[] = [];
  for (let i = 0; i < c.length; i += 2) o.push(c[i]!, -c[i + 1]!);
  for (let i = c.length - 2; i >= 0; i -= 2) o.push(c[i]!, c[i + 1]!);
  return T(...o);
};
const TOOL: V = unit([0.4545, -0.823, 0.341]);
const TOOL_ANGLE = Math.atan2(TOOL[1], TOOL[0]);
/** In a human hand he is only a tool: no face. The ribbon and the clean collar are how you know him. */
const unwin = (e: Emb): void => {
  const T = along(TOOL_ANGLE), wood = { weave: Weave.Silk, lift: 1.12, gloss: 0.9, pitch: 2.4 };
  const shine = (p: S.Shape, w: number, c: Rgb, gloss = 1): void => void e.satinPath(S.curve(p), (q) => w * Math.sin(0.15 + q * 2.85), c, { w: 1.2, slant: 2.6, shadow: 0, gloss, twist: 0.1 });
  // One long point, one short arm with a red bead on the end so it cannot bite, and the sharp part between them.
  e.fabric([...T(88, -4.4, 62, -4.6, 40, -5), ...T(0, 0), ...S.curve(T(26, 0.2, 38, 1.2, 45.4, 4.8, 39, 8, 27, 9.4), 5), ...S.curve(T(23, 12.6, 27, 16, 44, 14.6, 57, 9.4, 68, 4.8), 5), ...T(88, 4.4)], { color: 0xcbd4de, weave: Weave.Silk, puff: 3.6, lift: 1.25, gloss: 1, shadow: 0.85, pitch: 0.8, angle: TOOL_ANGLE });
  e.back(T(84, -2.2, 60, -2.6, 40, -3.4, 14, -1.4), 0xfafcff, { w: 1.5, gloss: 1, shadow: 0, len: 8 });
  e.back(S.curve(T(82, 2.6, 66, 2.8, 52, 8.6, 34, 12.8)), 0x77849a, { w: 1.1, gloss: 1, shadow: 0, len: 6 });
  e.stem(S.curve(T(31, 1.2, 40, 2.4, 45.6, 5, 40, 7.6, 31, 8.8)), 0xf6faff, { w: 1.2, gloss: 1, shadow: 0 });
  const ball = T(20.5, 12.6);
  e.bead(ball[0]!, ball[1]!, 6.8, 0xb9352f, { shadow: 0.8 });
  // brass
  e.fabric(turned(T, [[83, 6], [85, 7.4], [93, 7.8], [98, 9.4], [101, 9]]), { color: 0xc99a48, weave: Weave.Silk, puff: 4, lift: 1.25, gloss: 1, shadow: 0.7, pitch: 1.2 });
  for (const q of [88, 92]) e.back(T(q, -7.4, q, 7.4), 0x7a5722, { w: 1, shadow: 0.05 });
  e.back(T(85, -4, 99, -5.4), 0xf9e6b0, { w: 1.7, gloss: 1, shadow: 0, len: 5 });
  // handle: ring, throat, long belly, ring, finial
  const prof: readonly (readonly [number, number])[] = [[136, 7], [142, 9.6], [148, 11.6], [152, 9.6], [158, 8.4], [176, 10.4], [206, 13.2], [240, 14.4], [276, 13.2], [304, 10], [314, 8.4], [320, 10.8], [328, 13.8], [337, 12.8], [343, 8.4], [346, 3]];
  e.fabric(turned(T, prof), { ...wood, color: 0x583429, puff: 9, shadow: 0.9 });
  // polish, laid lengthwise: a long highlight on the window side, a breath of light along the other edge
  const hw = (q: number): number => {
    for (let i = 1; i < prof.length; i++) if (q <= prof[i]![0]) return lerp(prof[i - 1]![1], prof[i]![1], smoothstep(prof[i - 1]![0], prof[i]![0], q));
    return 3;
  };
  const gleam = ramp([[0, 0x35201b], [0.14, 0x55352b], [0.26, 0x8b5b47], [0.33, 0xbd8a6d], [0.41, 0x7d4f3d], [0.58, 0x563428], [0.8, 0x3a231d], [0.93, 0x50322a], [1, 0x311d19]]);
  for (let i = 0; i < 13; i++) {
    const v = ((i + 0.5) / 13) * 2 - 1, side = Math.sin(v * 1.36);
    for (let q = 160 + (i % 3) * 7, n = q; n < 310; q = n - 1.5) {
      n = Math.min(310, q + 54 + e.rnd() * 30);
      const l = T(q, side * hw(q), n, side * hw(n)), end = Math.min(smoothstep(156, 196, q), smoothstep(318, 268, n));
      e.line(l[0]!, l[1]!, l[2]!, l[3]!, mix(0x432820, gleam((v + 1) / 2), 0.4 + 0.6 * end), { w: 2.7, gloss: 0.55, shadow: 0, twist: 0.08 });
    }
  }
  shine(T(322, -5.6, 329, -7.6, 337, -6.4), 3, 0xc99478);
  for (const [q, w] of [[151.5, 10.4], [156.6, 9.2], [313, 9.4]] as const) e.satinPath(T(q, -w, q, w), 2.6, (x, y) => mix(0xf0cd84, 0x7a5320, clamp01(0.5 + (y * Math.cos(TOOL_ANGLE) - x * Math.sin(TOOL_ANGLE)) / (w * 1.7))), { w: 1.2, gloss: 1, shadow: 0.35 });
  // the polished knob, paler where a thumb has rested for forty years
  e.fabric(turned(T, [[99, 8.2], [103, 11], [110, 13.6], [118, 14], [127, 11.6], [136, 7.6]]), { ...wood, color: 0x7c4a38, puff: 6.5, shadow: 0.9 });
  shine(T(104, -7.4, 111, -10.2, 122, -9.8), 4, 0xa9755a, 0.6);
  shine(T(107, -8.8, 112, -10.6, 118, -10.4), 1.7, 0xe6c0a4, 0.8);
  e.back(T(125.5, -11, 125.5, 11), 0x4a2a22, { w: 1.2, shadow: 0 });
  // a clean collar and a black ribbon, tied properly
  for (const sd of [-1, 1]) e.fabric(T(143, sd * 0.4, 144, sd * 9.6, 136, sd * 14.4, 132.6, sd * 4.4), { color: 0xf2eadb, weave: Weave.Linen, puff: 2.2, lift: 0.9, shadow: 0.7, pitch: 0.9 });
  const silk = { color: 0x28222f, weave: Weave.Silk, puff: 3.2, lift: 1.15, gloss: 1, shadow: 0.9, pitch: 1.4 };
  // The tails hang the way everything hangs: down the page.
  const K = T(139, 0), kx = K[0]!, ky = K[1]!;
  for (const [x, y, w] of [[-3, 34, 7.4], [10, 39, 8]] as const) {
    const c = S.curve(S.pts(kx + x * 0.2, ky, kx + x * 0.7 + 1.5, ky + y * 0.45, kx + x, ky + y), 6), r = S.resample(c, 3), o: S.Shape = [], half = (i: number): number => lerp(w * 0.28, w * 0.52, i / r.length);
    r.forEach((q, i) => o.push(q.x - q.ty * half(i), q.y + q.tx * half(i)));
    const z = r[r.length - 1]!;
    o.push(z.x - z.tx * 4, z.y - z.ty * 4);
    for (let i = r.length - 1; i >= 0; i--) o.push(r[i]!.x + r[i]!.ty * half(i), r[i]!.y - r[i]!.tx * half(i));
    e.fabric(o, { ...silk, puff: 2.6 });
    e.stem(S.curve(S.pts(kx + x * 0.2 - 1, ky + 5, kx + x * 0.7, ky + y * 0.45, kx + x - 1.4, ky + y - 7)), 0x625a76, { w: 1.1, gloss: 1, shadow: 0, len: 6 });
  }
  for (const sd of [-1, 1]) {
    e.fabric(S.blob(T(139, sd * 1, 145.6, sd * 8, 147, sd * 16, 140, sd * 22, 132.6, sd * 19, 133, sd * 9), 5), silk);
    e.stem(S.curve(T(139.6, sd * 4.6, 142.6, sd * 11, 140.6, sd * 17)), 0x7b7190, { w: 1.3, gloss: 1, shadow: 0, len: 5 });
  }
  e.fabric(S.blob(T(144, -4.2, 144, 4.2, 134.6, 4.4, 134.6, -4.4), 4), { ...silk, color: 0x352e40 });
  e.back(T(142, -2, 137, -2.2), 0x8d83a4, { w: 1.2, gloss: 1, shadow: 0, len: 4 });
};

// ------------------------------------------------------------------------------------------------ the other things she holds

const NEEDLE: V = unit([0.3406, -0.8551, 0.3908]);
const NEEDLE_ANGLE = Math.atan2(NEEDLE[1], NEEDLE[0]), NEEDLE_LEN = 238;
const needleAt = along(NEEDLE_ANGLE);
/** Where the thread goes through, relative to the working point. */
export const NEEDLE_EYE = needleAt(NEEDLE_LEN - 18, 0) as unknown as readonly [number, number];
const RED: Rgb = 0xd2332e;
const needle = (e: Emb): void => {
  const T = needleAt, L = NEEDLE_LEN;
  e.fabric(T(0, 0, 34, -2.4, 90, -3.8, L - 34, -4.3, L - 12, -4.9, L - 2, -3.2, L, 0, L - 2, 3.2, L - 12, 4.9, L - 34, 4.3, 90, 3.8, 34, 2.4), { color: 0xd3dbe4, weave: Weave.Silk, puff: 4, lift: 1.3, gloss: 1, shadow: 0.9, pitch: 0.8, angle: NEEDLE_ANGLE });
  e.back(T(6, -0.6, 60, -1.8, 120, -2.4, L - 40, -2.6), 0xfcfdff, { w: 1.6, gloss: 1, shadow: 0, len: 12 });
  e.back(T(30, 1.6, 90, 2.4, L - 40, 2.8), 0x74819a, { w: 1.1, gloss: 1, shadow: 0, len: 10 });
  e.fabric(S.ellipse(NEEDLE_EYE[0], NEEDLE_EYE[1], 11.5, 2, NEEDLE_ANGLE, 16), { color: 0x2a2430, weave: Weave.Felt, puff: 0, shadow: 0 });
};
/** What is in the needle: red, or the blue-grey that happened to be on the machine. */
export type Cotton = 'red' | 'slate';
const COTTON: Record<Cotton, readonly [dark: Rgb, thread: Rgb, light: Rgb]> = { red: [0x8f1d22, RED, 0xef6a55], slate: [0x323d55, 0x5d6c88, 0x93a1ba] };
/** Cotton through the eye, a short end and a long one. Hangs from the eye so it can swing. */
const cotton = (which: Cotton): Recipe => (e) => {
  const [dark, thread, light] = COTTON[which], d = Math.cos(NEEDLE_ANGLE), n = Math.sin(NEEDLE_ANGLE), dye = (k: number) => (x: number, y: number): Rgb => mix(thread, k > 0 ? light : dark, Math.abs(k) + 0.12 * Math.sin(x * 0.12 + y * 0.09));
  e.stem(S.curve(S.pts(-d * 6, -n * 6, -9, 2, -13, 16, -8, 34, -14, 52), 8), dye(-0.2), { w: 3.1, shadow: 0.5, len: 9 });
  e.stem(S.curve(S.pts(0, 0, 12, -6, 30, 2, 48, 26, 62, 60, 84, 92, 112, 108, 126, 132, 112, 152, 92, 144, 96, 128), 8), dye(0.12), { w: 3.1, shadow: 0.5, len: 9 });
  e.line(-d * 7, -n * 7, d * 7, n * 7, mix(thread, dark, 0.45), { w: 3.2, shadow: 0.3 });
};

/** Dame Agnes, at work. The dent is from two years down a sofa. */
const thimble = (e: Emb, h: Hand): void => {
  const J = h.k.digit[1]!.j[2], d = J.d, u0 = 0.36, u1 = 1.66, R0 = 1.12, R1 = 0.94;
  // N leans out of the thimble toward the eye, W runs across it.
  const N = unit(sum([0, 0, 1], 1, d, -d[2])), W: V = [d[1] * N[2] - d[2] * N[1], d[2] * N[0] - d[0] * N[2], d[0] * N[1] - d[1] * N[0]];
  const dent = (u: number, ph: number): number => 0.17 * Math.exp(-(((u - 1.5) / 0.24) ** 2) - ((ph + 0.95) / 0.42) ** 2);
  /** A place on the metal: centimetres along it, and round it from the side nearest the eye. Past `u1` it is a dome. */
  const at = (u: number, ph: number): { x: number; y: number; nz: number } => {
    const t = Math.max(0, (u - u1) / R1), a = Math.min(1.571, t), r = (u < u1 ? lerp(R0, R1, (u - u0) / (u1 - u0)) : R1 * Math.cos(a)) - dent(u, ph), l = u < u1 ? u : u1 + R1 * Math.sin(a);
    const c = Math.cos(ph), s = Math.sin(ph), q = seen(step(step(step(J.p, d, l), N, r * c), W, r * s)), ca = Math.cos(a), sa = Math.sin(a);
    return { x: q[0] * U, y: q[1] * U, nz: (N[2] * c + W[2] * s) * ca + d[2] * sa };
  };
  const P = (u: number, ph: number): [number, number] => { const q = at(u, ph); return [q.x, q.y]; };
  const an = Math.atan2(d[1], d[0]), steel: Rgb = 0xa3adba, c = seen(step(J.p, d, u1)), rr = R1 * near(c) * U, wx = W[0], wy = W[1], fx = Math.cos(an), fy = Math.sin(an), wl = Math.hypot(wx, wy) || 1;
  // Outline: the near lip of the opening, up one side, round the dome, down the other with the dent in it.
  const o: S.Shape = many(14, (v) => P(u0, lerp(-1.571, 1.571, v))).flat();
  for (const u of [0.7, 1.05, 1.4]) o.push(...P(u, 1.571));
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI, k = rr * (1 - 0.1 * Math.exp(-(((a - 2.75) / 0.3) ** 2))); o.push(c[0] * U + ((wx / wl) * Math.cos(a) + fx * Math.sin(a)) * k, c[1] * U + ((wy / wl) * Math.cos(a) + fy * Math.sin(a)) * k); }
  for (const u of [1.5, 1.3, 1, 0.7]) o.push(...P(u, -1.571));
  e.fabric(o, { color: steel, weave: Weave.Silk, puff: 15, lift: 1.15, gloss: 1, shadow: 1, pitch: 1.6, angle: an });
  // rows of dimples, closing up over the crown
  for (let j = 0; j < 11; j++) {
    const u = 0.98 + j * 0.2, t = u < u1 ? 1 : Math.cos(Math.min(1.5, (u - u1) / R1)), n = Math.max(1, Math.round(22 * t));
    for (let i = 0; i < n; i++) {
      const ph = ((i + (j & 1) * 0.5) / n) * Math.PI * 2 - Math.PI, q = at(u, ph);
      if (q.nz < 0.2 || dent(u, ph) > 0.05) continue;
      e.fabric(S.ellipse(q.x, q.y, 2.1, Math.max(0.8, 2.1 * q.nz), Math.atan2(q.y - c[1] * U, q.x - c[0] * U) + 1.571, 12), { color: 0x8c97a6, weave: Weave.Silk, puff: 2, lift: -1.2, gloss: 1, shadow: 0, pitch: 1.4 });
    }
  }
  const sofa = many(12, (v) => { const a = v * 6.283; return P(1.5 + Math.sin(a) * 0.3, -0.95 + Math.cos(a) * 0.4); }).slice(0, 12).flat(), sb = S.bounds(sofa);
  e.satin(sofa, (x, y) => mix(0x5b6473, 0xdbe3ec, clamp01((x - sb.x0) / (sb.x1 - sb.x0) * 0.6 + (y - sb.y0) / (sb.y1 - sb.y0) * 0.55 - 0.12)), an + 1.3, { w: 1.2, gloss: 1, shadow: 0 });
  // engraved border and the rolled rim
  const ring = (u: number, r = 1.5): S.Shape => many(18, (v) => P(u, lerp(-r, r, v))).flat();
  e.back(ring(0.84), 0x566170, { w: 1.3, shadow: 0.05 });
  for (let i = -5; i <= 5; i++) { const p = P(0.76, i * 0.27 - 0.1), q = P(0.63, i * 0.27 + 0.12); e.line(p[0], p[1], q[0], q[1], 0x566170, { w: 1, shadow: 0 }); }
  e.satinPath(ring(0.42, 1.6), 6, (_x, _y, r) => mix(0xb9c3cf, 0x98a3b2, r * 0.6), { w: 1.3, gloss: 1, shadow: 0.7 });
  e.back(ring(0.38, 1.3), 0xf6fafd, { w: 1.4, gloss: 1, shadow: 0, len: 5 });
  // window light, wherever the metal faces the window
  let bu = 1, bp = 0, bb = -1;
  for (let u = 0.95; u < 2.4; u += 0.05) for (let ph = -1.4; ph < 1.4; ph += 0.1) {
    const t = Math.min(1.5, Math.max(0, (u - u1) / R1)), n = sum(sum(N, Math.cos(ph), W, Math.sin(ph)), Math.cos(t), d, Math.sin(t)), k = dot(n, unit([KEY[0], KEY[1], KEY[2] + 1]));
    if (k > bb && dent(u, ph) < 0.04) [bu, bp, bb] = [u, ph, k];
  }
  e.satinPath([P(bu - 0.32, bp - 0.05), P(bu, bp), P(bu + 0.34, bp + 0.08)].flat(), (q) => 5 * Math.sin(0.2 + q * 2.7), 0xffffff, { w: 1, slant: 1.6, shadow: 0, gloss: 1 });
  e.satinPath([P(0.96, 0.95), P(1.3, 0.98), P(1.7, 1.02)].flat(), (q) => 2 * Math.sin(0.2 + q * 2.7), 0xd5dde6, { w: 0.9, slant: 1.6, shadow: 0, gloss: 1 });
};

// ------------------------------------------------------------------------------------------------ the cardigan

const MOSS = ramp([[0, 0x2f3522], [0.25, 0x4a5232], [0.5, 0x6a7345], [0.75, 0x8b925e], [1, 0xabae7e]]);
/** Pivot at the wrist, running along +x so it packs flat; the poses turn it. Knitted a size too big, in a wool that has outlived two pairs of elbows. */
const sleeve = (e: Emb): void => {
  const T = along(0), LEN = 600;
  /** Half width and lift of the middle at distance `a` from the wrist. */
  const R = (a: number): number => (a < 92 ? 76 + Math.sin((a / 92) * 3.14) * 4 : lerp(80, 104, smoothstep(92, 190, a))) + Math.max(0, a - 190) * 0.075;
  const at = (a: number, ph: number): S.Shape => {
    const r = R(a), sag = a > 92 ? Math.sin(a * 0.031 + 1) * 3 * smoothstep(92, 160, a) : 0;
    return T(a - Math.cos(ph) * r * 0.3, Math.sin(ph) * r + sag);
  };
  // Lit from the window side; `ph` runs from the lit edge (-) to the shaded one (+).
  const tone = (a: number, ph: number): number => {
    const l = 0.62 + 0.36 * Math.cos(ph + 0.75) - 0.3 * smoothstep(0.5, 1.5, ph);
    // slack knitting folds where the arm bends
    const f = a > 92 ? 0.13 * Math.sin(a * 0.052 + ph * 1.5 + Math.sin(a * 0.021) * 2) * smoothstep(92, 170, a) : 0;
    return clamp01(l + f - 0.34 * Math.exp(-(((a - 97) / 9) ** 2)));
  };
  const edge = (a0: number, a1: number, ph = 1.5): S.Shape => {
    const o: S.Shape = [];
    for (let i = 0; i <= 14; i++) o.push(...at(a0, lerp(-ph, ph, i / 14)));
    for (let i = 0; i <= 16; i++) o.push(...at(lerp(a0, a1, i / 16), ph));
    for (let i = 14; i >= 0; i--) o.push(...at(a1, lerp(-ph, ph, i / 14)));
    for (let i = 16; i >= 0; i--) o.push(...at(lerp(a0, a1, i / 16), -ph));
    return o;
  };
  // a cotton blouse cuff, just showing
  const frill = (a: number): S.Shape => many(14, (u) => T(a - Math.cos(lerp(-1.4, 1.4, u)) * 21, Math.sin(lerp(-1.4, 1.4, u)) * 69)).flat();
  const f0 = frill(-14), f1 = frill(34), blouse = [...f0];
  for (let i = f1.length - 2; i >= 0; i -= 2) blouse.push(f1[i]!, f1[i + 1]!);
  e.fabric(blouse, { color: 0xeee6d6, weave: Weave.Linen, print: Print.Florets, color2: 0x7f97ad, color3: 0xc9a0a0, scale: 17, puff: 13, lift: 0.95, shadow: 0.9, pitch: 1.5 });
  e.run(frill(-8), 0xcfc3ae, { w: 1.4, len: 5, gap: 3 });
  // sleeve first, then the ribbing over its gathers
  e.fabric(edge(84, LEN), { color: 0x4f5836, weave: Weave.Felt, puff: 46, lift: 0.95, shadow: 0.9, pitch: 3 });
  const vee = (a: number, ph0: number, ph1: number, h: number, w: number, k: number): void => {
    const m = (ph0 + ph1) / 2, p = at(a, m), l = at(a + h * 1.15, ph0 + (m - ph0) * 0.16), r = at(a + h * 1.15, ph1 - (ph1 - m) * 0.16), t = tone(a, m) + k;
    e.line(l[0]!, l[1]!, p[0]!, p[1]!, MOSS(t + (e.rnd() - 0.5) * 0.09), { w, gloss: 0.12, shadow: 0.5, twist: 0.7 });
    e.line(r[0]!, r[1]!, p[0]!, p[1]!, MOSS(t - 0.06 + (e.rnd() - 0.5) * 0.09), { w, gloss: 0.12, shadow: 0.5, twist: 0.7 });
  };
  const COLS = 17, dp = 2.92 / COLS;
  for (let a = LEN - 10; a > 90; a -= 12.4) for (let c = 0; c < COLS; c++) {
    const ph = -1.46 + c * dp, mid = Math.cos(ph + dp / 2), wd = Math.sin(dp) * R(a) * mid;
    if (wd > 2.2) vee(a, ph, ph + dp, 12.4, clamp(wd * 0.47, 2, 7), 0);
  }
  e.fabric(edge(0, 98), { color: 0x3f472b, weave: Weave.Felt, puff: 24, lift: 1, shadow: 1, pitch: 3 });
  const RIBS = 7, rp = 2.96 / RIBS;
  for (let a = 86; a >= 2; a -= 11) for (let i = 0; i < RIBS; i++) {
    const p0 = -1.48 + i * rp, g = rp * 0.1, h = (rp - g * 2) / 2;
    for (const c of [0, 1]) {
      const x = p0 + g + c * h, wd = Math.sin(h) * R(a) * Math.cos(x + h / 2);
      if (wd > 2) vee(a, x, x + h, 11.4, clamp(wd * 0.5, 2, 7.4), 0.04);
    }
  }
  // cast-on edge
  e.chain(many(30, (u) => at(-1.5, lerp(-1.46, 1.46, u))).flat(), (_x, y) => MOSS(tone(0, Math.asin(clamp(y / 78, -1, 1))) + 0.05), 9, { w: 3.6, gloss: 0.12, shadow: 0.6 });
  // Three buttons. The blue one came off a child's coat.
  const put = (a: number, r: number, c: Rgb, th: Rgb, rot: number): void => {
    const p = at(a, 0.34);
    e.button(p[0]!, p[1]!, r, c, 4, rot, th, { shadow: 1 });
  };
  put(17, 12, 0x6d4a35, 0x9aa06c, 0.5);
  put(47, 12.6, 0x3d6ea3, 0xf3e6cf, 0.3);
  put(77, 12, 0x6d4a35, 0x9aa06c, 0.9);
};

// ------------------------------------------------------------------------------------------------ poses

/** A finger with a layer of its own: [digit, joint it turns on, centimetres past that joint where the layers change over, goes under the tool]. */
type Free = readonly [id: number, joint: number, past: number, under?: boolean];
interface Hold {
  pose: Pose;
  /** Linen, farthest first. */
  order: readonly number[];
  /** Nearest last. */
  free: readonly Free[];
  /** What it holds: as a shadow on the skin, and as drawn. */
  tool?: readonly Limb[];
  draw?: Recipe;
  /** The free fingers hook round what it holds, so their last bones are behind it. */
  hooked?: boolean;
  /** Digits wearing something over the nail. */
  wears?: Record<number, (e: Emb, h: Hand) => void>;
}
const rod = (d: V, from: number, to: number, r: number): Limb[] => [limb(step([0, 0, 0], d, from), step([0, 0, 0], d, to), r, r, r, 0.2)];
const HOLDS: Record<NellPose, Hold> = {
  ripper: {
    pose: { wrist: [8.54, -14.56, 6.88], turn: [138.2, -21.2, 18.3], arm: [5, 32], thumb: [23.7, 36.9, 97.3, 11.9, -0.2], f: [[6, 34.9, 73.1, -6.7, -0.5], [-10, 59.9, 48.3, 27.5, -5.2], [-6, 47, 48, 24, 0], [-13, 33, 41, 20, 0]] },
    order: [0, 4, 3, 2, 5, 1], free: [[5, 1, 1.5], [1, 1, 0.6]], tool: rod(TOOL, 3.5, 15, 0.58), draw: unwin,
  },
  flat: {
    pose: { wrist: [9.17, -12.78, 4.84], turn: [129.5, 10.1, 5.2], arm: [14, 27], thumb: [34.7, 11.8, 48.9, 9.6, 11.4], f: [[5.9, 6.7, 13.1, 6.1, 0], [0.7, 4.8, 12.7, 6.3, 0.1], [-4, 3.9, 12.9, 7, 0], [-12, 4.5, 14.2, 8, 0]] },
    order: [0, 5, 4, 3, 2, 1], free: [[4, 0, 2], [3, 0, 2.7], [2, 0, 3], [1, 0, 2.7]],
  },
  pinch: {
    pose: { wrist: [6.36, -9.93, 3.16], turn: [146.8, -24.1, 7.8], arm: [-7, 37], thumb: [20.1, 44.1, 113.1, 5.1, -24.8], f: [[-7.1, 61.7, 45.7, -6.9, -9.2], [-3, 40, 46, 22, 0], [-8, 33, 45, 24, 0], [-15, 24, 42, 22, 0]] },
    order: [0, 4, 3, 2, 5, 1], free: [[5, 1, 1.2], [1, 1, 0.6]],
  },
  needle: {
    pose: { wrist: [7.62, -11.95, 6], turn: [146.8, -24.1, 7.8], arm: [-7, 37], thumb: [20.1, 44.1, 113.1, 5.1, -24.8], f: [[-7.1, 61.7, 45.7, -6.9, -9.2], [-6, 40, 30, 12, 1.6], [-9, 28, 38, 20, 0], [-17, 18, 36, 18, 0]] },
    order: [0, 4, 3, 2, 5, 1], free: [[2, 1, 0.6, true], [5, 1, 1.2], [1, 1, 0.6]], tool: rod(NEEDLE, 0, 10.6, 0.17), draw: needle, wears: { 2: thimble },
  },
  point: {
    pose: { wrist: [8.87, -12.96, 5.62], turn: [135.7, 13.9, 11.8], arm: [14, 27], thumb: [17, 36, 84, 14, 10], f: [[1.3, 4.2, 13.2, 9, 0.2], [-3, 65.2, 79.7, 35.1, -1], [-5, 58, 74, 36, 0], [-9, 56, 70, 34, 0]] },
    order: [0, 4, 3, 2, 5, 1], free: [[1, 0, 2.6]],
  },
  // Four fingers hooked over the near side of a level bar about a thumb thick, thumb and palm behind it. The middle of the bar is the working point.
  grip: {
    pose: { wrist: [0.71, -8.82, 1.31], turn: [101.5, -13.3, 19.8], arm: [26, 25], thumb: [26.5, 44.4, 100.7, 24.5, 30.3], f: [[-3.3, 67.7, 62.7, 49.1, 0.8], [-9.5, 65.4, 81.6, 53.7, 0.1], [-8.7, 51.1, 88.7, 50.5, -4.3], [-0.5, 28.1, 68.4, 45.3, -8.6]] },
    order: [0, 5, 4, 3, 2, 1], free: [[4, 0, 0.7], [3, 0, 1.1], [2, 0, 1.2], [1, 0, 1.1]], tool: rod([1, 0, 0], -6, 6, 0.55), hooked: true,
  },
};
const DIGIT = ['', 'finger', 'middle', 'ring', 'little', 'thumb'];
/** Signed distance past the line where a free finger changes layers. */
const cutLine = (h: Hand, [id, j, u]: Free): ((x: number, y: number) => number) => {
  const J = h.k.digit[id - 1]!.j[j]!, a = seen(step(J.p, J.d, u)), b = seen(step(J.p, J.d, u + 1)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l;
  return (x, y) => (x - a[0] * U) * dx + (y - a[1] * U) * dy;
};
const hands = new Map<NellPose, Hand>();
const hand = (name: NellPose): Hand => {
  let q = hands.get(name);
  if (!q) {
    hands.set(name, (q = new Hand(HOLDS[name].pose, HOLDS[name].tool)));
    q.seams = HOLDS[name].free.map((f) => cutLine(q!, f));
    // hooked fingers turn under, into their own shade
    if (HOLDS[name].hooked) q.g.tone.forEach((v, i, all) => (all[i] = v * lerp(1, 0.6, smoothstep(6, 38, q!.g.y0 + Math.floor(i / q!.g.w) * q!.g.s))));
  }
  return q;
};

/** Works out the next way of holding that hand, if there is one still to do. A quarter of a second each: for doing beforehand, while nobody is looking. */
export const thinkOfNell = (): boolean => {
  const next = (Object.keys(HOLDS) as NellPose[]).find((n) => !hands.has(n));
  if (next) hand(next);
  return !!next;
};

const LINEN = { color: 0xd9ae90, weave: Weave.Linen, lift: 0.7, shadow: 0.6, pitch: 1.9 };
const details = (e: Emb, h: Hand, id: number, over?: (e: Emb, h: Hand) => void): void => {
  if (id < 5) {
    folds(e, h, id, 1, [-0.44, -0.16, 0.12, 0.38], 58, 1.7, 0.14);
    folds(e, h, id, 2, [-0.14, 0.12], 52, 1.4, 0.13);
    crease(e, h, id, 1, 1);
    crease(e, h, id, 2, 1);
  } else {
    folds(e, h, 5, 2, [-0.32, -0.04, 0.25], 56, 1.7, 0.13);
    crease(e, h, 5, 2, -1);
  }
  if (over) over(e, h);
  else nail(e, h, id);
};
const lay = (e: Emb, h: Hand, take: Take): void => {
  for (const q of h.stitches) if (take(q.id, (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2)) {
    e.line(q.x0, q.y0, q.x1, q.y1, q.c, { w: FLOSS, gloss: 0.3, shadow: 0.05, twist: 0.14 });
    e.data[(e.n - 1) * STITCH_FLOATS + 6] = q.seed;
  }
};
/** Keeps the part of a closed shape where `f` is positive. */
const slice = (c: S.Shape, f: (x: number, y: number) => number): S.Shape => {
  const n = c.length / 2, out: S.Shape = [];
  for (let i = 0; i < n; i++) {
    const x = c[i * 2]!, y = c[i * 2 + 1]!, X = c[((i + 1) % n) * 2]!, Y = c[((i + 1) % n) * 2 + 1]!, a = f(x, y), b = f(X, Y);
    if (a >= 0) out.push(x, y);
    if (a * b < 0) out.push(lerp(x, X, a / (a - b)), lerp(y, Y, a / (a - b)));
  }
  return out;
};
// A free finger is sewn twice where the layers meet, thread for thread, and its linen stops short of its stitches. It can
// bend a few degrees and nobody will find the join.
const LAP = 13;
/** Linen with a cut end that does not show: the cut is covered by a flat patch with no edge to catch the light. */
const lapped = (e: Emb, sh: S.Shape, f: (x: number, y: number) => number): void => {
  e.fabric(slice(sh, f), { ...LINEN, puff: 20 });
  e.fabric(slice(slice(sh, (x, y) => f(x, y) + 5), (x, y) => 24 - f(x, y)), { ...LINEN, puff: 0, shadow: 0 });
};
/** Plain sewing for the last joint of a digit, where it shows only while the hand is open: along the bone, in its own shade. */
const shaded = (e: Emb, h: Hand, id: number, sh: S.Shape): void => {
  const d = h.k.digit[id - 1]!.j[2].d, b = S.bounds(sh);
  e.satin(S.offset(sh, -1.1), (x, y, r) => skin(lerp(0.3, 0.5, (y - b.y0) / (b.y1 - b.y0)) - 0.1 * ((x - b.x0) / (b.x1 - b.x0)) + (r - 0.5) * 0.06, 0.5), Math.atan2(d[1], d[0]), { w: FLOSS, len: 20, gloss: 0.3, shadow: 0.05, twist: 0.14 });
};
const back = (name: NellPose): Recipe => (e) => {
  const h = hand(name), { order, free, wears, hooked } = HOLDS[name], cuts = new Map(free.map((q) => [q[0], cutLine(h, q)] as const));
  const take: Take = (id, x, y) => (cuts.get(id)?.(x, y) ?? 0) < LAP || (!!hooked && cuts.has(id) && h.bone(x, y) === 2);
  // scraps of darker linen in the crooks of the fingers, so that no daylight shows between
  if (h.k.D[2] > 0.7) for (let i = 0; i < 3; i++) {
    const a = h.k.digit[i]!, b = h.k.digit[i + 1]!, p = seen(step(a.j[0].p, a.j[0].d, a.len[0] * 0.5)), q = seen(step(b.j[0].p, b.j[0].d, b.len[0] * 0.58)), an = Math.atan2(a.j[0].d[1] + b.j[0].d[1], a.j[0].d[0] + b.j[0].d[0]);
    e.fabric(S.ellipse(((p[0] + q[0]) / 2) * U, ((p[1] + q[1]) / 2) * U, 17, 9, an, 18), { ...LINEN, color: 0xa06c57, puff: 0, shadow: 0 });
  }
  const far = hooked ? free.map(([id]) => [id, h.part(id, true)] as const) : [];
  for (const [id, sh] of far) {
    e.fabric(sh, { ...LINEN, color: 0xb98468, puff: 18 });
    shaded(e, h, id, sh);
  }
  for (const i of order) {
    const f = cuts.get(i);
    if (f) lapped(e, h.cut[i]!, (x, y) => LAP + 3 - f(x, y));
    else e.fabric(h.cut[i]!, { ...LINEN, puff: i ? 20 : 44 });
  }
  if (hooked) shaded(e, h, 5, h.part(5, true));
  lay(e, h, take);
  for (const [id, sh] of far) contour(e, h, id, sh, take);
  for (const i of order) contour(e, h, i, h.cut[i]!, take);
  marks(e, h);
  for (const i of order) if (i && !cuts.has(i)) details(e, h, i, wears?.[i]);
  if ((cuts.get(1) ? free.find((q) => q[0] === 1)![1] : 1) > 0) scar(e, h);
};
const digit = (name: NellPose, q: Free): Recipe => (e) => {
  const h = hand(name), f = cutLine(h, q), id = q[0], { hooked, wears } = HOLDS[name], sh = hooked ? h.part(id, false) : h.cut[id]!;
  const take: Take = (i, x, y) => i === id && f(x, y) > -9 && !(hooked && h.bone(x, y) === 2);
  lapped(e, sh, (x, y) => f(x, y) - LAP * 0.55);
  lay(e, h, take);
  contour(e, h, id, sh, take);
  if (hooked) folds(e, h, id, 1, [-0.62, -0.34, -0.08, 0.18], 52, 1.6, 0.13, 0.62);
  else details(e, h, id, wears?.[id]);
  if (id === 1 && q[1] === 0) scar(e, h);
};

export const NELL_RECIPES: Record<string, Recipe> = { 'nell/arm': sleeve, 'nell/needle.thread': cotton('red'), 'nell/needle.slate': cotton('slate') };
for (const [name, q] of Object.entries(HOLDS) as [NellPose, Hold][]) {
  NELL_RECIPES[`nell/${name}.back`] = back(name);
  if (q.draw) NELL_RECIPES[`nell/${name}.tool`] = q.draw;
  for (const f of q.free) NELL_RECIPES[`nell/${name}.${DIGIT[f[0]]}`] = digit(name, f);
}
// ------------------------------------------------------------------------------------------------ the last square: a linnet

/** Direction of thread anywhere near a few guide lines, each drawn the way the feathers lie. */
const flow = (...guides: S.Shape[]): ((x: number, y: number) => number) => {
  const pt = guides.flatMap((g) => S.resample(S.curve(g), 7));
  return (x, y) => {
    let a = 0, b = 0;
    for (const q of pt) {
      const w = 1 / ((q.x - x) ** 2 + (q.y - y) ** 2 + 6) ** 1.6;
      a += q.tx * w;
      b += q.ty * w;
    }
    return Math.atan2(b, a);
  };
};
interface Feather {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  c: Rgb;
  /** Which part of the bird it belongs to. */
  g: number;
  /** How far down the bird it starts. */
  k: number;
}
/** Plans plumage: short stitches that follow `dir`, coloured and sorted into regions by `col`. Nothing is sewn under `hidden`. */
const plumage = (e: Emb, shape: S.Shape, dir: (x: number, y: number) => number, col: (x: number, y: number, r: number) => readonly [Rgb, number], o: { w: number; len: number; dense?: number; jitter?: number; hidden?: S.Shape }): Feather[] => {
  const b = S.bounds(shape), out: Feather[] = [], run = o.len * 0.42, sp = (o.w * 0.92) / (o.dense ?? 1);
  let row = 0;
  for (let y = b.y0; y <= b.y1; y += sp, row++) for (let x = b.x0 + (row & 1) * run * 0.5; x <= b.x1; x += run) {
    const X = x + (e.rnd() - 0.5) * run, Y = y + (e.rnd() - 0.5) * sp;
    if (!pointInPolygon(X, Y, shape) || (o.hidden && pointInPolygon(X, Y, o.hidden))) continue;
    const a = dir(X, Y) + (e.rnd() - 0.5) * (o.jitter ?? 0.2), c = Math.cos(a), n = Math.sin(a), l = o.len * (0.78 + e.rnd() * 0.44), [colour, g] = col(X, Y, e.rnd());
    let t = l * 0.62;
    while (t > 1.5 && !pointInPolygon(X + c * t, Y + n * t, shape)) t *= 0.7;
    out.push({ x0: X - c * l * 0.38, y0: Y - n * l * 0.38, x1: X + c * t, y1: Y + n * t, c: colour, g, k: X * TAILWARD[0] + Y * TAILWARD[1] + (e.rnd() - 0.5) * 5 });
  }
  // From the bill backward, so that the ends left showing are the ones that face the window.
  return out.sort((m, n) => m.k - n.k);
};
const sewFeathers = (e: Emb, f: readonly Feather[], w: number, g = 0): void => {
  for (const q of f) if (q.g === g) e.line(q.x0, q.y0, q.x1, q.y1, q.c, { w, gloss: 0.34, shadow: 0.04, twist: 0.12 });
};
const TAILWARD = [0.72, 0.69] as const;
/** One long feather: barbs raked back from the shaft, a pale edge, the shaft itself. */
const quill = (e: Emb, x0: number, y0: number, x1: number, y1: number, wd: number, dark: Rgb, light: Rgb, rim: Rgb | null, bow = 0, w = 1.6, from = 0): void => {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, n = Math.max(5, Math.round(L / (w * 0.98)));
  const mid = (u: number): [number, number] => { const k = Math.sin(u * Math.PI) * bow; return [x0 + (x1 - x0) * u - uy * k, y0 + (y1 - y0) * u + ux * k]; };
  const half = (u: number): number => wd * 0.5 * Math.min(1, 0.42 + u * 1.6) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.62) / 0.4) ** 2.4));
  for (let i = 0; i <= n; i++) {
    const u = i / n, m = mid(u);
    if (u < from) continue;
    for (const sd of [-1, 1]) {
      const h = half(u);
      if (h < 0.5) continue;
      const bx = m[0] - uy * h * sd + ux * h * 1.1, by = m[1] + ux * h * sd + uy * h * 1.1, k = clamp01(0.5 - sd * 0.3 + (e.rnd() - 0.5) * 0.3);
      e.line(m[0], m[1], bx, by, mix(dark, light, k), { w, gloss: 0.5, shadow: 0.1, twist: 0.2 });
    }
  }
  if (rim !== null) for (const sd of [-1, 1]) {
    const q = many(9, (u) => { const v = Math.max(from, 0.12) + u * (0.98 - Math.max(from, 0.12)), m = mid(v), h = half(v) * 1.02; return [m[0] - uy * h * sd + ux * h * 1.1, m[1] + ux * h * sd + uy * h * 1.1] as const; });
    e.back(q.flatMap((p) => [p[0], p[1]]), sd < 0 ? rim : mix(rim, dark, 0.35), { w: w * 0.72, gloss: 0.5, shadow: 0.12, len: 6 });
  }
  e.stem(many(6, (u) => mid(lerp(from, 0.94, u))).flatMap((p) => [p[0], p[1]]), mix(dark, 0x120d10, 0.4), { w: w * 0.6, shadow: 0.05, len: 8 });
};

/** Flax in flower: five thin petals that last one morning. */
const flax = (e: Emb, x: number, y: number, r: number, rot: number, squash = 1, turn = 0): void => {
  const c = Math.cos(turn), n = Math.sin(turn), X = (a: number, b: number): [number, number] => [x + a * c - b * squash * n, y + a * n + b * squash * c];
  const blue = ramp([[0, 0xf4efd8], [0.16, 0xc9d3e6], [0.34, 0x6f8fc6], [0.62, 0x83a6d8], [0.86, 0xa9c6e8], [1, 0xc8dcf0]]);
  for (const k of [0, 2, 4, 1, 3]) {
    const a0 = rot + (k * TAU) / 5, m = 11;
    for (const layer of [1, 0]) for (let i = 0; i <= m; i++) {
      const v = (i / m) * 2 - 1, a = a0 + v * 0.6, tip = r * (0.99 - 0.16 * v * v + 0.03 * Math.sin(i * 2.3 + k)) * (layer ? 1 : 0.6 + 0.1 * e.rnd()), from = layer ? r * (0.44 + 0.14 * e.rnd()) : r * 0.1;
      const p = X(Math.cos(a) * from, Math.sin(a) * from), q = X(Math.cos(a) * tip, Math.sin(a) * tip), t = (from + tip) / 2 / r;
      e.line(p[0], p[1], q[0], q[1], shade(blue(t + (e.rnd() - 0.5) * 0.1), -0.05 * v * (k % 2 ? 1 : -1) - 0.05 * Math.max(0, Math.sin(a0) * 0.8)), { w: r * 0.122, gloss: 0.6, shadow: 0.1, twist: 0.12 });
    }
    for (const v of [-0.36, -0.12, 0.12, 0.36]) {
      const a = a0 + v, p = X(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2), q = X(Math.cos(a) * r * (0.8 - Math.abs(v) * 0.3), Math.sin(a) * r * (0.8 - Math.abs(v) * 0.3));
      e.line(p[0], p[1], q[0], q[1], 0x4c69a8, { w: 0.85, gloss: 0.4, shadow: 0 });
    }
  }
  for (let i = 0; i < 5; i++) { const a = rot + 0.6 + (i * TAU) / 5, p = X(Math.cos(a) * r * 0.17, Math.sin(a) * r * 0.17); e.line(x, y, p[0], p[1], 0xf3ecd0, { w: 0.9, shadow: 0 }); e.knot(p[0], p[1], r * 0.075, 0xe8c66a, { shadow: 0.2 }); }
  e.knot(x, y, r * 0.085, 0x9fb27a, { shadow: 0.2 });
};
/** A narrow leaf that curls a little as it goes. */
const blade = (e: Emb, x: number, y: number, l: number, a: number, curl = 0.35, wd = 0.13): void => {
  const m = Math.round(l / 1.5), lightSide = Math.sin(a) * -0.62 - Math.cos(a) * -0.5 > 0 ? 1 : -1;
  let px = x, py = y;
  for (let i = 0; i < m; i++) {
    const u = (i + 0.5) / m, g = a + curl * u, c = Math.cos(g), n = Math.sin(g), h = l * wd * 0.5 * Math.sin(Math.PI * u ** 0.72);
    px += c * (l / m);
    py += n * (l / m);
    if (h > 0.4) for (const sd of [-1, 1]) e.line(px, py, px - n * h * sd + c * h * 1.9, py + c * h * sd + n * h * 1.9, mix(sd === lightSide ? 0x9cb479 : 0x69874f, 0x55713f, u * 0.3 + e.rnd() * 0.12), { w: 1.6, gloss: 0.4, shadow: 0.06, twist: 0.12 });
  }
};
const capsule = (e: Emb, x: number, y: number, r: number, a: number): void => {
  for (let i = -3; i <= 3; i++) {
    const v = i / 3.4, h = Math.sqrt(1 - v * v) * r, c = Math.cos(a), n = Math.sin(a);
    e.line(x - n * v * r - c * h, y + c * v * r - n * h, x - n * v * r + c * h * 1.05, y + c * v * r + n * h * 1.05, mix(0xd9bd7c, 0x9a7c46, clamp01(0.5 + v * 0.5 + (e.rnd() - 0.5) * 0.2)), { w: r * 0.36, gloss: 0.5, shadow: 0.2 });
  }
  e.line(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6, 0x8a6f43, { w: 1.1 });
};

/** Signed distance to an open line: positive on its left hand as you walk it. */
const beside = (line: S.Shape): ((x: number, y: number) => number) => {
  const q = S.resample(S.curve(line), 4);
  return (x, y) => {
    let b = 1e9, sd = 1;
    for (const p of q) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < b) {
        b = d;
        sd = (x - p.x) * p.ty - (y - p.y) * p.tx;
      }
    }
    return sd > 0 ? b : -b;
  };
};
/** The last square. A cock linnet in his spring colours, singing, on a stem of flax: the plant linen is made of, and the one he is named for. */
const sprig = (e: Emb): void => {
  const stem = (p: S.Shape, w = 2): void => void e.stem(S.curve(p), (x, y) => mix(0x86a162, 0x566f3f, clamp01(0.5 + Math.sin(x * 0.2 + y * 0.13) * 0.5)), { w, len: 7, shadow: 0.3 });
  stem(S.pts(66, 72, 84, 38, 86, 4, 78, -30), 1.8);
  stem(S.pts(-66, 90, -90, 72, -101, 46, -98, 22), 1.7);
  stem(S.pts(22, 87, 16, 102, 2, 111), 1.5);
  stem(S.pts(-46, 93, -62, 104, -78, 107), 1.4);
  for (const [x, y, l, a, k] of [[85, 34, 30, -0.75, -0.5], [87, 18, 27, 4.35, 0.5], [86, 2, 25, -0.8, -0.5], [83, -14, 20, 4.2, 0.4], [79, 48, 30, 4.05, 0.5], [73, 62, 28, -0.35, -0.5], [-101, 44, 26, 4.3, 0.45], [-101, 34, 24, -0.95, -0.4], [-97, 58, 28, -0.7, -0.5], [-90, 71, 26, 3.9, 0.45], [19, 96, 24, 0.5, 0.5], [9, 107, 20, 2.75, -0.4], [-57, 101, 20, 1.2, 0.6], [40, 82, 26, 0.95, -0.5], [92, 54, 24, 0.15, -0.6], [-30, 92, 20, 1.5, 0.5], [-78, 85, 22, 2.3, 0.4], [109, 36, 17, -0.3, -0.5]] as const) blade(e, x, y, l, a, k);
  stem(S.pts(-108, 74, -70, 90, -22, 92, 26, 85, 68, 71, 106, 42), 2.8);
  stem(S.pts(106, 42, 115, 30, 113, 16), 1.5);
  capsule(e, -1, 116, 5.6, 2.2);
  capsule(e, -83.5, 108, 5, 3);
  // a bud, still nodding
  e.satin(S.leaf(113, 15, 16, 8.6, -2.1, 0.45), (_x, y, r) => mix(0x9dbbe2, 0x5f80bb, clamp01((y - 2) / 14 + r * 0.3)), -2.1, { w: 1.2, gloss: 0.6 });
  for (const a of [-2.5, -2.1, -1.7]) e.satin(S.leaf(113.4, 16, 9.5, 3.4, a, 0.5), 0x7c9a5a, a, { w: 1.2 });
  flax(e, 77, -42, 24, 0.3, 0.86, -0.35);
  flax(e, -97, 8, 18, 1.1, 0.72, 0.5);
};
const bird = (e: Emb): void => {
  const snow: Rgb = 0xf6f0e4, ink: Rgb = 0x2c2425;
  // ---- tail: long, dark, cut to a fork, white along the edges
  for (const [x, y, wd, b, rim] of [[92, 112, 8.5, 2, null], [88, 114, 8.5, 0, null], [98, 110, 8.5, 3, 0x9a8f86], [83, 118, 8.5, -2, 0x9a8f86], [105, 112, 8.5, 5, snow], [79, 124, 8.5, -4, snow]] as const) quill(e, 46, 54, x, y, wd, ink, 0x5b4d4d, rim, b, 2, rim === null ? 0.5 : 0.24);
  // ---- legs
  const leg = (p: S.Shape, fx: number, fy: number): void => {
    for (const a of [2.8, 3.35, 0.3]) e.stem(S.curve(S.pts(fx, fy - 2, fx + Math.cos(a) * 5, fy + Math.sin(a) * 3 - 2.6, fx + Math.cos(a) * 9.5, fy + Math.sin(a) * 5 + 2.2)), 0x6b483b, { w: 1.7, len: 3.6, shadow: 0.4 });
    e.satinPath(S.curve(p), (u) => 3 - u * 0.6, (_x, y) => mix(0x8f6450, 0x5f4036, clamp01((y - 58) / 28)), { w: 1.1, shadow: 0.35 });
  };
  leg(S.pts(-6, 56, -13, 68, -15, 76, -20, 89), -20, 91);
  leg(S.pts(12, 60, 6, 71, 8, 78, 5, 88), 5, 90);

  // ---- felt padding for the whole bird, then the plan of its feathers
  const body = S.blob(S.pts(-58, -80, -53, -87.5, -43, -91, -32, -88, -23, -79, -16, -65, -5, -48, 11, -27, 27, -3, 42, 25, 55, 50, 58, 62, 45, 68, 26, 68, 3, 65, -19, 57, -39, 43, -55, 23, -64, 0, -66.5, -21, -64, -38, -65, -52, -61, -64), 5);
  const wing = S.blob(S.pts(-26, -12, -20, -30, -8, -37, 6, -32, 20, -14, 36, 6, 45, 26, 48, 44, 56, 62, 40, 56, 22, 40, 0, 32, -14, 18, -22, 4), 4);
  e.fabric(body, { color: 0xe3cbb3, weave: Weave.Felt, puff: 26, lift: 0.6, shadow: 0.75 });
  const lie = flow(S.pts(-56, -83, -43, -88, -28, -82, -16, -62, 8, -28, 34, 14, 56, 58), S.pts(-56, -72, -42, -72, -28, -58, -8, -26, 16, 14, 48, 56), S.pts(-60, -62, -52, -52, -42, -30, -30, 4, -6, 36, 40, 62), S.pts(-63, -56, -64, -30, -62, 0, -46, 30, -14, 56, 30, 66));
  const nut = ramp([[0, 0xbf9874], [0.25, 0x9e7351], [0.5, 0x7e553d], [0.75, 0x5d3d2e], [1, 0x3f2a22]]), ash = ramp([[0, 0xe4d8c6], [0.3, 0xbfb1a0], [0.55, 0x988a7b], [0.8, 0x74675d], [1, 0x524741]]);
  const rose = ramp([[0, 0xf4d3c4], [0.3, 0xe5a596], [0.55, 0xd38479], [0.8, 0xba625e], [1, 0x97494b]]), cream = ramp([[0, 0xfff9ec], [0.4, 0xf6ead4], [0.7, 0xe0c8a6], [1, 0xbd9a72]]);
  const line = beside(S.pts(-60, -71, -47, -63, -33, -52, -22, -32, -8, 2, 18, 38, 58, 66)), BACK = 0, BREAST = 1, HEAD = 2, SILK = 2.05;
  const coat = plumage(e, body, lie, (x, y, r) => {
    const n = r - 0.5, up = smoothstep(-4, 4, line(x, y) + n * 9), k = (x + 42) * 0.62 + (y + 66) * 0.78;
    // above: ash crown running into a chestnut back, with a blush over the bill
    const crown = ash(0.54 + (y + 72) * 0.006 + n * 0.3 - 0.2 * Math.exp(-(((x + 36) / 9) ** 2) - ((y + 58) / 7) ** 2)), backs = nut(0.36 + clamp01((x - y * 0.3) / 60) * 0.3 + n * 0.36);
    let top = mix(crown, backs, smoothstep(16, 34, k + n * 16));
    top = mix(top, rose(0.6 + n * 0.5), smoothstep(10.5, 5, Math.hypot((x + 51) * 0.9, (y + 85) * 1.3) + n * 5));
    // below: pale throat, a broad wash of rose across the breast, cream belly, buff flank
    const wash = smoothstep(1.24, 0.5, Math.hypot((x + 47) / 27, (y + 5) / 26) + n * 0.55), flank = smoothstep(-26, 4, x - y * 0.55 + n * 20) * smoothstep(-24, 0, y);
    let low = mix(cream(0.1 + clamp01((x + 62) / 90) * 0.26 + clamp01((y - 20) / 60) * 0.14 + n * 0.16), cream(0.68 + n * 0.3), flank);
    low = mix(low, r > 0.9 ? 0xf0cdbb : rose(0.42 + clamp01((x + 66) / 60) * 0.36 + n * 0.32), wash);
    return [mix(low, top, up), k + n * 7 < 12 ? HEAD : up > 0.5 ? BACK : BREAST];
  }, { w: SILK, len: 12, dense: 1.02, jitter: 0.13, hidden: S.offset(wing, -5) });

  // ---- back
  sewFeathers(e, coat, SILK, BACK);
  // ---- the folded wing, feather by feather, from the tip up, on its own scrap of felt
  e.fabric(wing, { color: 0x6b4835, weave: Weave.Felt, puff: 9, lift: 0.6, shadow: 0.5 });
  for (const [x0, y0, x1, y1, rim] of [[30, 34, 75, 80, 0x7d706c], [27, 33, 71, 77, 0xa89c94], [24, 32, 67, 73.5, snow], [20, 30, 62, 69.5, snow], [16, 28, 56, 65, snow], [11, 25, 49, 60, snow]] as const) quill(e, x0, y0, x1, y1, 8, ink, 0x584a49, rim, 3, 1.9, 0.4);
  for (const [x0, y0, x1, y1, wd] of [[6, 10, 41, 49, 11], [12, 5, 45, 43, 12], [17, -1, 46, 34, 12.5], [20, -8, 44, 23, 12]] as const) quill(e, x0, y0, x1, y1, wd, 0x432d29, 0x7d583f, 0xe0bb8d, 2, 1.8, 0.3);
  const cov = (n: number, a: readonly [number, number], b: readonly [number, number], l: number, wd: number, ang: number, d: Rgb, lt: Rgb, rim: Rgb): void => {
    for (let i = 0; i < n; i++) { const u = i / (n - 1), x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u), g = ang + (u - 0.5) * 0.3; quill(e, x, y, x + Math.cos(g) * l, y + Math.sin(g) * l, wd, d, lt, rim, 0.8, 1.65, 0.3); }
  };
  cov(7, [-15, 14], [18, -15], 21, 9.2, 0.84, 0x523228, 0x94643f, 0xe6c39a);
  cov(7, [-19, 3], [10, -24], 15, 8.4, 0.88, 0x66402d, 0xa8744a, 0xddb07e);
  sewFeathers(e, plumage(e, S.blob(S.pts(-23, 3, -27, -13, -22, -30, -10, -37, 4, -34, 12, -22, 2, -9, -11, 5), 6), () => 0.88, (x, y, r) => [nut(0.2 + clamp01((x + y * 0.3 + 34) / 60) * 0.34 + (r - 0.5) * 0.44), 0], { w: 1.8, len: 8.5, dense: 1.05 }), 1.8);

  // ---- throat, breast and belly, and the streaks on them
  sewFeathers(e, coat, SILK, BREAST);
  const streak = (x: number, y: number, l: number, c: Rgb, w: number): void => {
    const a = lie(x, y);
    e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, c, { w, shadow: 0.03, gloss: 0.3 });
  };
  for (const [x, y] of [[-61, -48], [-54, -46], [-58, -42], [-51, -40], [-62, -39], [-55, -35], [-48, -45], [-49, -33]] as const) streak(x, y, 4.6, 0xa08d7a, 1.05);
  for (const [x, y] of [[-22, 14], [-16, 22], [-8, 26], [-12, 34], [0, 36], [-2, 44], [10, 46], [8, 53], [20, 54], [-20, 30], [-10, 45], [18, 60]] as const) streak(x, y, 8, mix(0x9a7450, 0x7a573b, e.rnd()), 1.25);

  // ---- the open bill: small, sharp, made for seeds
  e.satin(S.blob(S.pts(-57, -75.5, -66, -80.5, -71, -78.5, -67, -72, -58, -67.5), 5), (x) => mix(0xb56f69, 0x7a4040, clamp01((x + 70) / 12)), 0.4, { w: 1.1, shadow: 0.25 });
  const horn = (top: S.Shape, low: S.Shape, a: number, c0: Rgb, c1: Rgb): void => void e.satin([...S.curve(top), ...S.curve(low)], (_x, y, r) => mix(c0, c1, clamp01((y - top[1]! + 3) / 9 + (r - 0.5) * 0.25)), a, { w: 1.1, gloss: 0.8, shadow: 0.35 });
  horn(S.pts(-51, -84, -63, -88, -76, -92.5), S.pts(-76, -92.5, -67, -83.4, -51, -75), 0.42, 0x9d9084, 0x574c48);
  horn(S.pts(-52, -68, -65, -73.6, -75.5, -76.5), S.pts(-75.5, -76.5, -66, -68.6, -53, -61), 0.5, 0xc3b5a4, 0x857870);
  e.back(S.curve(S.pts(-75.4, -91.8, -66.6, -83, -55, -75.6)), 0x3a302f, { w: 0.9, shadow: 0, len: 3 });
  e.line(-61.5, -84.6, -60, -83.8, 0x2b2426, { w: 1.1, shadow: 0 });
  // ---- head
  sewFeathers(e, coat, SILK, HEAD);
  for (const [x, y] of [[-47, -87], [-41, -86], [-36, -82], [-43, -81], [-31, -78], [-37, -76], [-27, -72], [-33, -70]] as const) streak(x, y, 5.5, 0x6d6158, 1);
  for (const [x, y] of [[-61, -55], [-56, -52]] as const) streak(x, y, 4.6, 0xa08d7a, 1.05);
  // short feathers over the root of the bill: a blush above, ash between bill and eye, cream below
  for (let i = 0; i < 24; i++) {
    const u = i / 23, y = lerp(-85, -63.5, u), x = -57 + Math.abs(u - 0.5) * 2.4 + e.rnd() * 2, r = e.rnd();
    e.line(x - 1.6 - r * 1.8, y - 1 + (u - 0.5) * 3, x + 4, y + 0.8, u < 0.26 ? rose(0.5 + r * 0.35) : u < 0.6 ? ash(0.5 + r * 0.4) : cream(0.12 + r * 0.3), { w: 1.25, shadow: 0.04, gloss: 0.3, twist: 0.1 });
  }
  // ---- and the eye, last: bright, with a pale ring broken fore and aft
  for (const [a0, a1] of [[-2.7, -0.5], [0.45, 2.7]] as const) e.back(S.arc(-46.5, -74, 5.4, 5.2, a0, a1, 8), 0xf1e8da, { w: 1.25, len: 2.6, shadow: 0.05 });
  e.back(S.curve(S.pts(-56.5, -76.6, -53, -76.4, -50.4, -75)), 0x5a4e48, { w: 1.1, shadow: 0, len: 2.6 });
  e.bead(-46.5, -74, 4, 0x181113, { shadow: 0.2 });
};

/** Pocket as Nell would have her: sitting on a reel of red cotton, listening. Centred. */
const dollMotif = (e: Emb): void => {
  const yarn = ramp([[0, 0xf0675a], [0.45, RED], [1, 0x8f1d22]]), navy = ramp([[0, 0x6c83b4], [0.5, 0x42588a], [1, 0x2a3657]]), face: Rgb = 0xf5e6cc, oy = 14;
  // the reel
  const wood = (y: number, k: number): void => {
    e.satin(S.blob(S.pts(-24, y, -12, y - 3.6, 12, y - 3.6, 24, y, 12, y + 3.6, -12, y + 3.6), 5), (_x, yy, r) => mix(0xeac393, 0xc58f58, clamp01(0.5 + (yy - y) / 9 + (r - 0.5) * 0.2)), 0, { w: 1.5, len: 60, shadow: 0.2 });
    e.satin([...S.curve(S.pts(-24, y + 0.6, -12, y + 4.2, 12, y + 4.2, 24, y + 0.6), 5), ...S.curve(S.pts(24, y + 4 * k, 12, y + 7.6 * k, -12, y + 7.6 * k, -24, y + 4 * k), 5)], (x, _y, r) => mix(0xd09a5f, 0x8a5b33, clamp01(0.45 + x / 60 + (r - 0.5) * 0.2)), 1.571, { w: 1.5, shadow: 0.25 });
  };
  wood(oy + 27, 1.1);
  for (let i = 0; i < 12; i++) {
    const y = oy + 5.4 + i * 1.95;
    e.back(S.curve(S.pts(-19, y, -9, y + 2.8, 9, y + 2.8, 19, y)), (x, _y, r) => mix(0xee6253, 0x98222a, clamp01(0.4 + x / 44 + (r - 0.5) * 0.24)), { w: 2.3, len: 8, shadow: 0.25, gloss: 0.6 });
  }
  wood(oy, 1);
  // legs over the edge, striped, booted
  for (const [x, k] of [[-5.5, -0.1], [6, 0.16]] as const) {
    e.satinPath(S.curve(S.pts(x, oy - 2, x + k * 12, oy + 5, x + k * 20, oy + 12)), 6.2, (_x, y) => (Math.floor((y + 40) / 3.4) & 1 ? 0xe2a43c : 0xf7ecd6), { w: 1.5, slant: 0.05, shadow: 0.3 });
    e.satin(S.blob(S.pts(x + k * 20 - 3.6, oy + 11, x + k * 20 + 3.4, oy + 11, x + k * 20 + 8.4, oy + 18, x + k * 20 + 2, oy + 20.6, x + k * 20 - 4.4, oy + 19)), (_x, y, r) => mix(0x7a5240, 0x3f2a24, clamp01((y - oy - 11) / 9 + (r - 0.5) * 0.3)), 0.1, { w: 1.4, shadow: 0.35 });
  }
  // coat
  const coat = S.blob(S.pts(-8, oy - 30, 8, oy - 30, 12, oy - 16, 16, oy + 1, 0, oy + 5, -16, oy + 1, -12, oy - 16), 6);
  e.satin(coat, (x, _y, r) => navy(0.45 + x * 0.022 + (r - 0.5) * 0.2), 1.571, { w: 1.6, len: 15, shadow: 0.3 });
  e.run(S.curve(S.pts(-14, oy - 1.6, 0, oy + 2, 14, oy - 1.6)), 0xf6ead2, { w: 1.1, len: 2.8, gap: 1.9 });
  e.knot(-1.4, oy - 19, 1.7, 0xeec25f);
  e.knot(-1.4, oy - 10, 1.7, 0xeec25f);
  e.satin(S.heart(6.4, oy - 17.6, 3.7), RED, 0.5, { w: 1.1, shadow: 0.3 });
  // one hand in her lap, one propping her up
  for (const p of [S.pts(-9, oy - 27, -15, oy - 16, -14.6, oy - 4), S.pts(9, oy - 27, 13.6, oy - 17, 7, oy - 7)]) {
    e.satinPath(S.curve(p), 6, (x, _y, r) => navy(0.36 + x * 0.018 + (r - 0.5) * 0.2), { w: 1.5, shadow: 0.35 });
    e.satin(S.ellipse(p[4]!, p[5]! + 1.6, 2.9, 2.9), face, 0.3, { w: 1.2, shadow: 0.25 });
  }
  e.satinPath(S.curve(S.pts(-7, oy - 30, 0, oy - 28, 7, oy - 30)), 3.4, 0xf6ead2, { w: 1.2, shadow: 0.25 });
  // head tipped to hear, toward the bird
  const cx = -2, cy = oy - 45, hair = S.blob(S.pts(cx - 19, cy + 4, cx - 17, cy - 12, cx, cy - 20, cx + 17, cy - 12, cx + 19, cy + 3, cx + 14, cy + 13, cx, cy + 10, cx - 14, cy + 13), 6);
  e.paint(hair, (x, y, r) => yarn(0.42 + (y - cy + 6) / 46 + (x - cx) * 0.006 + (r - 0.5) * 0.3), (x, y) => Math.atan2(y - cy + 20, x - cx) * 0.7 + 0.47, { w: 1.9, len: 9, spacing: 1.6, shadow: 0.25 });
  e.satin(S.blob(S.pts(cx - 14, cy + 1, cx - 12, cy - 8, cx, cy - 12, cx + 12, cy - 8, cx + 14, cy + 1, cx + 9.6, cy + 11, cx, cy + 14.4, cx - 9.6, cy + 11), 6), (x, y, r) => shade(face, -0.0032 * (x - cx + y - cy) + (r - 0.5) * 0.02), 0, { w: 1.5, len: 40, shadow: 0.3, gloss: 0.4 });
  for (const sd of [-1, 1]) e.satin(S.ellipse(cx + sd * 8.8, cy + 5.6, 2.9, 1.9), 0xe79c8a, 0.2, { w: 1, shadow: 0 });
  e.knot(cx - 5.6, cy + 0.6, 3, 0x2a2024, { shadow: 0.3 });
  e.knot(cx + 5.2, cy + 0.6, 3.2, 0x4f7fb4, { shadow: 0.3 });
  e.back(S.curve(S.pts(cx - 3.2, cy + 7.2, cx - 0.2, cy + 8.8, cx + 2.8, cy + 7.4)), 0x9a3b34, { w: 1.1, len: 1.8 });
  for (const [x, y, k] of [[-15, -0.6, -4], [-7.6, -4.8, -2], [0, -6.4, 0], [7.5, -4.6, 2], [15, 0, 4]] as const) e.satinPath(S.curve(S.pts(cx, cy - 18, cx + x * 0.55 + k * 0.4, cy - 13, cx + x, cy + y)), (u) => 7.4 * (1 - u * 0.72), (_x, y2, r) => yarn(0.14 + (y2 - cy + 18) / 34 + (r - 0.5) * 0.2), { w: 1.4, slant: 1.3, shadow: 0.25 });
  e.paint(S.ellipse(cx - 2.4, cy - 23.6, 7.4, 6.4), (_x, y, r) => yarn(0.16 + (y - cy + 30) / 18 + (r - 0.5) * 0.3), (x, y) => Math.atan2(y - cy + 23.6, x - cx + 2.4) + 1.5, { w: 1.7, len: 7, spacing: 1.4, shadow: 0.3 });
};

// ------------------------------------------------------------------------------------------------ paper

const PAPER = { weave: Weave.Felt, pitch: 1.1, gloss: 0.1 };
const RULE: Rgb = 0x8fb0cf;
const ruled = (e: Emb, x0: number, x1: number, y: number, w = 1.1): void => {
  // one strand, never perfectly level
  const q = many(6, (u) => [lerp(x0, x1, u), y + 0.4 * Math.sin(u * 5 + y)] as const).flatMap((p) => [p[0], p[1]]);
  e.back(q, (_x, _y, r) => shade(RULE, (r - 0.5) * 0.05), { w, len: 6.4, shadow: 0.05, gloss: 0.3, twist: 0.2 });
};
/** Where paper has been folded for twenty years: a grey hairline, worn away in places, beside a rubbed one. */
const creased = (e: Emb, p: S.Shape, w = 1.2): void => {
  const nx = p[p.length - 1]! - p[1]!, ny = p[0]! - p[p.length - 2]!, l = Math.hypot(nx, ny) || 1, side = nx + ny > 0 ? 1 : -1, s = S.resample(p, 6);
  for (let i = 0; i + 1 < s.length; i++) {
    const a = s[i]!, b = s[i + 1]!, ox = ((nx * side) / l) * w * 0.7, oy = ((ny * side) / l) * w * 0.7;
    if (e.rnd() < 0.82) e.line(a.x + ox, a.y + oy, b.x + ox, b.y + oy, mix(0xe3d9c6, 0xcfc3ab, e.rnd()), { w: w * (0.6 + e.rnd() * 0.4), shadow: 0, gloss: 0, twist: 0 });
    if (e.rnd() < 0.7) e.line(a.x - ox * 0.6, a.y - oy * 0.6, b.x - ox * 0.6, b.y - oy * 0.6, 0xfaf5e8, { w: w * 0.6, shadow: 0, gloss: 0, twist: 0 });
  }
};
const noteFolded = (e: Emb): void => {
  e.fabric(S.pts(-28, -17, 31, -20, 32, 20.5, -27, 22.5), { ...PAPER, color: 0xe2d6bf, puff: 2.4, lift: 0.7, shadow: 0.9 });
  e.fabric(S.pts(-30, -21, 17, -21, 29, -9.6, 29.6, 18.6, -29.4, 20), { ...PAPER, color: 0xf5eedd, puff: 3.4, lift: 0.6, shadow: 0.6 });
  for (let i = 0; i < 4; i++) ruled(e, -26.4, i === 0 ? 14 : 26.4, -12.6 + i * 8.6, 1);
  creased(e, S.curve(S.pts(-1.6, -20, -0.8, 0, -1.8, 19.4)), 1);
  e.back(S.curve(S.pts(-28.6, -19, -28, 0, -28.2, 18.4)), 0xfffcf2, { w: 1.3, shadow: 0, len: 6 });
  // one ear turned down
  e.fabric(S.pts(16.6, -21.4, 29.4, -9.2, 17.6, -8.8), { ...PAPER, color: 0xe6dbc4, puff: 2.4, lift: 0.7, shadow: 0.9 });
};
/** Lines are 25.56 apart with one 2.4 above the middle, to fit the handwriting that goes on them (.notepage in ui/style.css). */
const noteOpen = (e: Emb): void => {
  const edge: S.Shape = [], fold = 10;
  // torn along the top, where it left the pad
  for (let i = 0; i <= 40; i++) edge.push(lerp(-100, 100, i / 40), -75 + (i & 1 ? 1.7 : -0.6) * (0.5 + e.rnd()) + 0.9 * Math.sin(i * 0.5));
  edge.push(100.8, -30, 99.6, 20, 100.4, 73.4, 40, 74.6, -20, 73.6, -99.6, 75, -100.6, 22, -99.4, -28);
  e.fabric(edge, { ...PAPER, color: 0xf3ebd9, puff: 4, lift: 0.6, shadow: 0.9 });
  // four leaves, each lying at its own angle to the light
  const leaf4 = (x0: number, y0: number, x1: number, y1: number, c: Rgb): void => void e.fabric(S.pts(x0, y0, x1, y0, x1, y1, x0, y1), { ...PAPER, color: c, puff: 20, lift: 0.32, shadow: 0 });
  leaf4(-97.5, -71.5, -1, fold - 1, 0xf8f1e1);
  leaf4(1, -71.5, 97.5, fold - 1, 0xf3ebd8);
  leaf4(-97.5, fold + 1, -1, 71.5, 0xf2e9d6);
  leaf4(1, fold + 1, 97.5, 71.5, 0xf6efde);
  for (let i = 0; i < 5; i++) ruled(e, -95, 95, -53.6 + i * 25.56, 1.2);
  creased(e, S.curve(S.pts(0.4, -73, -0.4, -30, 0.6, 20, 0, 72.6)));
  creased(e, S.curve(S.pts(-98, fold + 0.4, -30, fold - 0.6, 40, fold + 0.6, 98.4, fold - 0.4)));
  // worn through where the folds cross
  e.satin(S.ellipse(0.4, fold + 0.2, 2.2, 1.5), 0xb9a98d, 0.4, { w: 1, shadow: 0 });
};

// ------------------------------------------------------------------------------------------------ the heart on the coat

/** Where the end of the thread leaves the patch. */
const LOOSE_END = [31, 28.6] as const;
const cutHeart = (r: number): S.Shape => {
  // cut freehand, with the good scissors, in a hurry
  const h = S.heart(0, 2, r, 44);
  return h.map((v, i) => v + (i & 1 ? 0.9 * Math.sin(i * 0.31 + 1) + 0.5 * Math.sin(i * 0.9) : 1.1 * Math.sin(i * 0.23) + 0.5 * Math.sin(i * 0.71 + 2)));
};
const FELT = { color: 0xc72f2c as Rgb, weave: Weave.Felt, puff: 13, lift: 0.85, shadow: 1, pitch: 1.9 };
/** Whip stitches round the edge by somebody who was lazy about buttons. `keep` says which are still in. */
const clumsy = (e: Emb, h: S.Shape, keep: (x: number, y: number) => boolean): void => {
  const s = S.resample(h, 1, true), n = s.length, r = new Rng(19);
  let area = 0;
  for (let i = 0; i < n; i++) area += s[i]!.x * s[(i + 1) % n]!.y - s[(i + 1) % n]!.x * s[i]!.y;
  const sg = area > 0 ? 1 : -1;
  for (let d = 3; d < n - 4; d += r.range(6.5, 12.5) + (r.chance(0.14) ? 5 : 0)) {
    const p = s[Math.floor(d)]!, ox = p.ty * sg, oy = -p.tx * sg, a = r.spread(0.6), c = Math.cos(a), k = Math.sin(a), nx = ox * c - oy * k, ny = ox * k + oy * c, out = r.range(1.6, 3.8), into = r.range(4.8, 11.5), tint = r.next(), twice = r.chance(0.12);
    if (!keep(p.x, p.y)) continue;
    e.line(p.x + nx * out, p.y + ny * out, p.x - nx * into, p.y - ny * into, mix(0xf0604e, 0xdc3d34, tint), { w: 2.9, shadow: 0.75, gloss: 0.6, twist: 0.6 });
    if (twice) e.line(p.x + nx * out + 1.8, p.y + ny * out + 1.4, p.x - nx * into * 0.8 + 2.2, p.y - ny * into * 0.8 + 1, 0xe4483c, { w: 2.7, shadow: 0.6, gloss: 0.6, twist: 0.6 });
  }
};
const fuzz = (e: Emb, sh: S.Shape, n: number, c0: Rgb, c1: Rgb): void => {
  const b = S.bounds(sh);
  for (let i = 0; i < n; i++) {
    const x = lerp(b.x0, b.x1, e.rnd()), y = lerp(b.y0, b.y1, e.rnd()), a = e.rnd() * TAU;
    if (pointInPolygon(x, y, sh)) e.line(x, y, x + Math.cos(a) * 3, y + Math.sin(a) * 3, mix(c0, c1, e.rnd()), { w: 0.8, shadow: 0, gloss: 0.1 });
  }
};
const heartPatch = (e: Emb): void => {
  const h = cutHeart(43);
  e.fabric(h, FELT);
  fuzz(e, S.offset(h, -4), 60, 0xd94a42, 0xa92526);
  clumsy(e, h, () => true);
  // finished off with a lump of a knot, and the end left on
  e.stem(S.curve(S.pts(17, 21, 23, 27, LOOSE_END[0] + 1, LOOSE_END[1] + 0.6)), 0xe4483c, { w: 3, shadow: 0.6, gloss: 0.6, len: 7 });
  e.knot(18.4, 21.4, 4, 0xe4483c, { shadow: 0.7 });
};
/** Half of it unpicked and rolling back. What was under it is somebody else's business. */
const heartLoose = (e: Emb): void => {
  const h = cutHeart(43), ax = 8, ay = -24, bx = 21, by = 20, l = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / l, dy = (by - ay) / l, side = (x: number, y: number): number => (x - ax) * dy - (y - ay) * dx;
  const left = slice(h, (x, y) => 1.5 - side(x, y));
  e.fabric(left, { ...FELT, puff: 11 });
  fuzz(e, S.offset(left, -4), 44, 0xd94a42, 0xa92526);
  clumsy(e, h, (x, y) => side(x, y) < -5);
  // the loose half, rolled back over itself: paler and flatter on the wrong side
  const flap = slice(h, (x, y) => side(x, y) + 1.5), roll: S.Shape = [];
  for (let i = 0; i < flap.length; i += 2) {
    const d = Math.max(0, side(flap[i]!, flap[i + 1]!)), u = (flap[i]! - ax) * dx + (flap[i + 1]! - ay) * dy, k = 21 * Math.sin(Math.min(1.5, d / 25));
    roll.push(ax + dx * u * (1 - d * 0.004) - dy * k, ay + dy * u * (1 - d * 0.004) + dx * k);
  }
  e.fabric(roll, { ...FELT, color: 0xb2544b, puff: 8, lift: 0.9, shadow: 1 });
  fuzz(e, S.offset(roll, -3), 30, 0xc97066, 0x8f3a36);
  // the turn of the felt catches the light
  for (const [k, wd, c] of [[0.2, 5, 0xc93b35], [-0.4, 2.8, 0xe8675a]] as const) swell(e, many(12, (u) => { const v = lerp(-3, l + 7, u), bow = 2.4 * Math.sin(u * Math.PI); return [ax + dx * v + dy * (k + bow), ay + dy * v - dx * (k + bow)] as const; }).flatMap((q) => [q[0], q[1]]), () => c, wd, { thin: 0.25, shadow: 0.1 });
  // little ends standing up along the loose edge, where stitches were
  const s = S.resample(roll, 9, true);
  for (const p of s) if (side(p.x, p.y) < -12) { const a = e.rnd() * TAU; e.back(S.curve(S.pts(p.x, p.y, p.x + Math.cos(a) * 2.4, p.y + Math.sin(a) * 2.4, p.x + Math.cos(a + 0.8) * 5, p.y + Math.sin(a + 0.8) * 5)), 0xe4483c, { w: 1.7, len: 2.4, shadow: 0.4 }); }
  // the thread, kinked by all those years of being stitches
  e.stem(S.curve(S.pts(1, 43, 9, 50, 13, 41, 19, 45, 21, 35, 27, 37, LOOSE_END[0], LOOSE_END[1]), 8), (x) => mix(0xd2332e, 0xef6a55, clamp01(x / 36)), { w: 2.8, shadow: 0.5, len: 7 });
  e.stem(S.curve(S.pts(-1, -21, 4, -33, 13, -34, 16, -26, 24, -27, 26, -36, 33, -34), 8), 0xe4483c, { w: 2.1, shadow: 0.5, len: 6 });
};

// ------------------------------------------------------------------------------------------------ the telephone in the hall

const BAKE: Rgb = 0x2e2527;
const bakelite = { color: BAKE, weave: Weave.Silk, lift: 1.1, gloss: 0.9, pitch: 3.2 };
/** How the cord lies when nobody is on the telephone. */
const CORD = [-103, 78, -118, 72, -133, 48, -133, 14, -122, -22, -102, -56] as const;
/** The dial. Holes run back round from one o'clock, 1 to 0; a finger carries each one down to the stop. */
export const PHONE = {
  dial: [0, 6] as const, handset: [0, -76] as const,
  /** Distance from the centre of the dial to the middle of a hole, and the angle of the finger stop. */
  ring: 38, stop: 0.72,
  hole: (digit: number): number => -0.62 - ((digit + 9) % 10) * 0.47,
  /**
   * The cord, as a line to draw (x, y, x, y, ...) in the telephone's own units, from behind its base to the end of a receiver that has been
   * moved by (x, y) and turned by `rot` about its pivot. (0, 0, 0) is at rest in the cradle. Slack at first; straighter the farther it is pulled.
   */
  cord: (x: number, y: number, rot: number, t = 0): number[] => {
    const c = Math.cos(rot), n = Math.sin(rot), ex = x - 102 * c - 20 * n, ey = -76 + y - 102 * n + 20 * c, pull = Math.hypot(ex + 102, ey + 56), slack = 1 / (1 + (pull / 170) ** 2), last = CORD.length / 2 - 1;
    const q = CORD.map((v, i) => {
      const u = (i >> 1) / last, lazy = lerp(i & 1 ? CORD[1]! : CORD[0]!, i & 1 ? -56 : -102, u), taut = lerp(i & 1 ? CORD[1]! : CORD[0]!, i & 1 ? ey : ex, u);
      // what is left of its resting curl, a sag of its own weight, and a slow swing
      return taut + (v - lazy) * slack + Math.sin(u * Math.PI) * (i & 1 ? 46 * (1 - slack) * Math.exp(-pull / 420) : -16 * (1 - slack) + Math.sin(t * 1.1 + u * 4) * 2.4 * (1 - slack * 0.7));
    });
    return S.curve(q, 7);
  },
};
/** A strip of polish. */
const gleamOn = (e: Emb, p: S.Shape, w: number, c: Rgb, gloss = 0.7): void => void e.satinPath(S.curve(p), (q) => w * Math.sin(0.12 + q * 2.9), c, { w: 1.4, slant: 2.4, shadow: 0, gloss, twist: 0.1 });
const mat = (e: Emb): void => {
  const thread: Rgb = 0xefe4cf, Y = 88, el = (rx: number, ry: number, n = 60): S.Shape => S.ellipse(0, Y, rx, ry, 0, n);
  e.fabric(el(119, 31), { color: 0xe6d9c0, weave: Weave.Lace, puff: 0, shadow: 0.4, pitch: 1.6 });
  e.fabric(el(94, 22), { color: 0xeadfc9, weave: Weave.Linen, puff: 6, lift: 0.4, shadow: 0.4, pitch: 2.4 });
  e.chain(el(105, 25.6), thread, 8, { closed: true, w: 2.2, shadow: 0.4 });
  e.chain(el(118, 30.6), thread, 8.4, { closed: true, w: 2.4, shadow: 0.45 });
  // shells round the edge
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m = (a + b) / 2, P = (t: number, k: number): [number, number] => [Math.cos(t) * (120 + k), Y + Math.sin(t) * (31.4 + k * 0.5)];
    e.stem(S.curve([...P(a, 0), ...P(a + 0.03, 7), ...P(m, 12), ...P(b - 0.03, 7), ...P(b, 0)]), thread, { w: 2.1, shadow: 0.45, len: 5 });
    for (const k of [-0.05, 0, 0.05]) { const p = P(m + k * 0.6, 0), q = P(m + k, 9); e.line(p[0], p[1], q[0], q[1], thread, { w: 1.9, shadow: 0.35 }); }
  }
};
const DIGITS: Record<string, number[][]> = {
  '0': [[3, 0, 0.4, 3, 0.6, 8, 3, 10.6, 5.8, 8, 5.8, 3, 3, 0]], '1': [[0.8, 2.4, 3, 0, 2.8, 10.6]], '2': [[0.4, 2.4, 3, 0, 5.6, 2.6, 0.4, 10.4, 6, 10.2]], '3': [[0.6, 1, 4.8, 0.6, 5, 3.6, 2.4, 4.8, 5.8, 6.6, 4.8, 10, 0.4, 9.8]],
  '4': [[4.4, 0, 0.2, 7, 6.4, 6.6], [4.8, 3.6, 4.4, 10.8]], '5': [[5.6, 0.2, 1.4, 0.4, 0.9, 4.6, 4.8, 4.8, 5.4, 8.6, 0.6, 10.2]], '6': [[5, 0.2, 1.2, 4, 0.6, 8.6, 3.4, 10.6, 5.8, 8, 3.2, 5.4, 0.9, 7.4]], '7': [[0.2, 0.6, 5.8, 0, 2.4, 10.8]],
  '8': [[3, 4.8, 0.6, 2.6, 3, 0.2, 5.4, 2.6, 0.4, 8, 3, 10.6, 5.8, 8, 3, 4.8]], '9': [[5.6, 3, 3, 5.4, 0.6, 3, 3, 0.2, 5.6, 2.6, 4.6, 10.6]],
};
const chrome = (k: number): Rgb => mix(0xf7fafc, 0x6b7585, clamp01(k));
const phoneBody = (e: Emb): void => {
  mat(e);
  e.fabric(S.rect(-101, 68, 202, 21, 8), { ...bakelite, color: 0x251d20, puff: 9, shadow: 1 });
  const side: number[] = [97, 74, 90, 54, 77, 24, 67, -8, 59, -36, 54, -56];
  const body = [...S.curve(side.map((v, i) => (i & 1 ? v : -v)), 6), ...S.curve(S.pts(54, -56, 59, -36, 67, -8, 77, 24, 90, 54, 97, 74), 6)];
  e.fabric(body, { ...bakelite, puff: 28, shadow: 0.8 });
  // stepped shoulders
  e.back(S.curve(S.pts(-59, -41, 0, -46, 59, -41)), 0x120d10, { w: 1.8, shadow: 0, len: 7 });
  e.back(S.curve(S.pts(-59, -38.6, 0, -43.6, 59, -38.6)), 0x7a6b70, { w: 1.2, shadow: 0, len: 7, gloss: 1 });
  for (const sd of [-1, 1]) {
    gleamOn(e, S.pts(sd * 57, -30, sd * 68, 2, sd * 86, 52), 7, 0x64565b);
    gleamOn(e, S.pts(sd * 60, -22, sd * 69, 4, sd * 82, 42), 2.8, sd < 0 ? 0xd9d0d3 : 0xb7abaf, 1);
  }
  e.back(S.pts(-97, 72.4, 97, 72.4), 0x8d7e83, { w: 1.3, shadow: 0, len: 10, gloss: 1 });
  // the little drawer for numbers
  e.back(S.pts(-24, 78.6, 24, 78.6), 0x120d10, { w: 1.4, shadow: 0, len: 7 });
  e.bead(0, 82.4, 2.8, 0xc7ced7, { shadow: 0.5 });
  // number plate and rim
  const [X, Y] = PHONE.dial;
  e.satinPath(S.ellipse(X, Y, 50.6, 50.6, 0, 54), 6.4, (x, y) => chrome(0.46 + ((x - X) * 0.5 + (y - Y) * 0.7) / 80 + 0.2 * Math.sin(Math.atan2(y - Y, x - X) * 3)), { w: 1.7, closed: true, gloss: 1, shadow: 0.7 });
  e.fabric(S.ellipse(X, Y, 47.6, 47.6, 0, 44), { color: 0xf0e7d4, weave: Weave.Silk, puff: 4, lift: -0.7, gloss: 0.6, shadow: 0, pitch: 2 });
  for (let d = 0; d < 10; d++) {
    const a = PHONE.hole(d), x = X + Math.cos(a) * PHONE.ring, y = Y + Math.sin(a) * PHONE.ring;
    for (const g of DIGITS[String(d)]!) e.back(S.curve(g.map((v, k) => (k & 1 ? y + (v - 5.3) * 0.86 : x + (v - 3) * 0.86))), 0x2a2326, { w: 1.35, len: 2.2, shadow: 0 });
  }
};
/** The part that turns. Pivot at its centre; the holes really are holes. */
const phoneWheel = (e: Emb): void => {
  const holes = Array.from({ length: 10 }, (_, d) => S.ellipse(Math.cos(PHONE.hole(d)) * PHONE.ring, Math.sin(PHONE.hole(d)) * PHONE.ring, 7.2, 7.2, 0, 18)), rim = S.ellipse(0, 0, 47, 47, 0, 50);
  e.satin([rim, ...holes], (x, y, r) => mix(0xd3dae2, 0x7d8898, clamp01(0.4 + (x * 0.5 + y * 0.75) / 84 + 0.16 * Math.sin(Math.atan2(y, x) * 2 + 0.6) + (r - 0.5) * 0.08)), -0.5, { w: 1.9, len: 80, gloss: 0.8, shadow: 0.3, twist: 0.1 });
  for (const h of holes) e.back(h, (x, y) => mix(0x4f5866, 0xf2f6fa, clamp01(0.5 + (x * 0.4 + y * 0.5) / 60)), { w: 1.4, closed: true, len: 3.2, shadow: 0.4, gloss: 1 });
  e.back(rim, 0x5f6978, { w: 1.4, closed: true, len: 5, shadow: 0.35, gloss: 1 });
  e.satinPath(S.ellipse(0, 0, 21, 21, 0, 34), 3.4, (x, y) => chrome(0.5 + (x + y) / 46), { w: 1.4, closed: true, gloss: 1, shadow: 0.4 });
  e.fabric(S.ellipse(0, 0, 19, 19, 0, 30), { color: 0xf1e8d5, weave: Weave.Felt, puff: 3, lift: 0.5, shadow: 0.1, pitch: 1 });
  for (const [y, w] of [[-5.5, 8], [0, 12], [5.5, 7]] as const) e.back(S.pts(-w, y, w, y), 0x6d6668, { w: 1.1, len: 3.2, shadow: 0 });
};
const fingerStop = (e: Emb): void => {
  const [X, Y] = PHONE.dial, c = Math.cos(PHONE.stop + 0.14), n = Math.sin(PHONE.stop + 0.14);
  e.satinPath(S.curve(S.pts(X + c * 53, Y + n * 53, X + c * 44, Y + n * 44, X + c * 33 + 2, Y + n * 33 - 3)), (u) => 6.4 - u * 2.2, (_x, y) => chrome(0.2 + (y - Y - 20) / 24), { w: 1.4, gloss: 1, shadow: 0.9 });
};
/** Pivot at the middle of the grip. */
const phoneHandset = (e: Emb): void => {
  for (const sd of [-1, 1]) {
    e.fabric(S.blob(S.pts(sd * 74, -11, sd * 100, -10, sd * 113, 5, sd * 117, 22, sd * 71, 24, sd * 70, 5), 6), { ...bakelite, puff: 16, shadow: 1 });
    e.fabric([...S.curve(S.pts(sd * 69, 17, sd * 95, 22, sd * 118.4, 15), 6), ...S.curve(S.pts(sd * 119, 22, sd * 95, 30.6, sd * 70, 25), 6)], { ...bakelite, color: 0x3a2f32, puff: 4.4, lift: 1.2, shadow: 0.8 });
    e.back(S.curve(S.pts(sd * 73, 19.4, sd * 95, 23.8, sd * 114, 18.4)), 0xa59a9e, { w: 1.2, shadow: 0, len: 7, gloss: 1 });
  }
  e.fabric([...S.curve(S.pts(-101, 0, -89, -14, -54, -20.5, 0, -22.6, 54, -20.5, 89, -14, 101, 0), 5), ...S.curve(S.pts(86, 5, 54, 0, 0, -2.6, -54, 0, -86, 5), 5)], { ...bakelite, puff: 11, shadow: 1 });
  gleamOn(e, S.pts(-90, -9, -54, -16.4, 0, -18.2, 54, -16.2, 86, -10), 5, 0x6d5f64);
  gleamOn(e, S.pts(-80, -11.6, -42, -17, 4, -18.4), 2.3, 0xe6dee1, 1);
  gleamOn(e, S.pts(40, -16.6, 62, -14.6, 80, -10.6), 1.9, 0xc2b7bb, 1);
  gleamOn(e, S.pts(-108, 3, -110, 10, -111, 17), 2.8, 0xb3a7ab, 1);
  gleamOn(e, S.pts(106, 1, 110, 8, 111.6, 16), 2.6, 0xc6bbbf, 1);
};
const cradle = (e: Emb): void => {
  for (const sd of [-1, 1]) e.fabric(S.blob(S.pts(sd * 30, -52, sd * 33, -72, sd * 41, -78, sd * 50, -72, sd * 55, -52), 5), { ...bakelite, puff: 8, shadow: 0.8 });
  e.fabric(S.rect(-57, -62, 114, 16, 6), { ...bakelite, puff: 7, shadow: 0.9 });
  e.back(S.pts(-51, -58.4, 51, -58.4), 0x8d7e83, { w: 1.4, shadow: 0, len: 10, gloss: 1 });
};
/** Moves a drawing. */
const placed = (e: Emb, f: Recipe, x: number, y: number): void => {
  const n = e.n, k = e.ops.length;
  // Start a fresh run of stitches so nothing already laid is touched.
  f(e);
  for (let i = n * STITCH_FLOATS; i < e.n * STITCH_FLOATS; i += STITCH_FLOATS) {
    e.data[i]! += x;
    e.data[i + 1]! += y;
    if (e.data[i + 5] === Kind.Thread) {
      e.data[i + 2]! += x;
      e.data[i + 3]! += y;
    }
  }
  for (const o of e.ops.slice(k)) if (o.t === 'f') o.shape = o.shape.map((v, i) => v + (i & 1 ? y : x));
};

// ------------------------------------------------------------------------------------------------ small things on the hall table

const HAND: Record<string, [number, number[][]]> = {
  ' ': [6.4, []], '0': [8.4, [[4.6, 0.2, 1, 3.6, 0.4, 9.6, 2.8, 14, 6, 12.6, 7.2, 6, 5.4, 0.8, 3.4, 0.6]]], '1': [5, [[0.4, 3, 3.2, 0, 2.6, 14]]], '2': [8.6, [[0.6, 3.6, 3, 0.2, 6.4, 1.2, 5.8, 5.6, 0.2, 13.8, 4, 12.8, 8, 13.8]]], '3': [8, [[0.6, 1.4, 4.4, 0, 6, 3, 2.6, 6, 6.4, 8.6, 5, 13.4, 0.2, 13.2]]],
  '4': [9, [[4.8, 0, 0.2, 9.2, 8, 8.6], [5.8, 4.8, 5, 14.6]]], '6': [8, [[5.8, 0, 1.8, 4.4, 0.4, 10.8, 3, 14.2, 6.4, 11.6, 4.4, 7.8, 0.9, 9.8]]], '7': [8.4, [[0, 1, 6.8, 0, 2.6, 14.4]]], '9': [8, [[6, 2.4, 3, 0.2, 0.6, 3.6, 2.4, 7, 6, 4.4, 6.2, 2, 5.6, 8, 4, 14.4]]],
  M: [12.6, [[0.6, 13.8, 2, 0.6, 5.6, 9.6, 9.8, 0.2, 10.6, 13.8]]], i: [4, [[1, 6.8, 1.2, 13.8], [1.3, 3, 1.5, 3.8]]], s: [6.4, [[4.8, 7, 1.4, 7.4, 4.6, 11, 3.4, 13.8, 0.4, 12.8]]], L: [9, [[2.2, 0, 1, 7, 0.4, 13.4, 4, 13.2, 7.8, 12]]], '.': [3.6, [[0.8, 13.2, 1.2, 13.8]]], a: [8, [[5.4, 7.4, 1.6, 7.4, 0.8, 12, 3.4, 13.8, 5.6, 10, 5.8, 7.2, 5.6, 13, 7.2, 13]]], r: [6.6, [[0.4, 6.8, 1, 13.8], [0.9, 10, 2.8, 6.8, 5.4, 6.8]]], h: [8, [[1.2, 0, 0.8, 13.8], [0.9, 9.8, 3.6, 6.8, 5.4, 8.4, 5.2, 13.4, 7, 13]]],
};
const written = (t: string, k: number): number => [...t].reduce((w, ch) => w + ((HAND[ch]?.[0] ?? 6) + 1.6) * k, 0);
/** Handwriting, one strand. */
const write = (e: Emb, t: string, x: number, y: number, k: number, c: Rgb, w: number, slope = 0.12): void => {
  for (const ch of t) {
    const [adv, strokes] = HAND[ch] ?? [6, []];
    for (const g of strokes) e.back(S.curve(g.map((v, i) => (i & 1 ? y + (v - 14) * k : x + (v - (g[i + 1]! - 14) * slope) * k))), (_x, _y, r) => shade(c, (r - 0.5) * 0.07), { w, len: 2.6, shadow: 0.06, gloss: 0.15, twist: 0.3 });
    x += (adv + 1.6) * k;
  }
};
/** Beside the telephone, in pencil, on the wallpaper. She has not needed to look at it for twenty years. */
const number = (e: Emb): void => {
  const o: S.Shape = [], W = 104, H = 25;
  for (let i = 0; i <= 14; i++) o.push(lerp(-W, W, i / 14), -H + 0.5 * Math.sin(i * 1.7));
  for (let i = 1; i < 8; i++) o.push(W + (i & 1 ? 2.6 : -1.8) * (0.4 + e.rnd()), lerp(-H, H, i / 8));
  for (let i = 14; i >= 0; i--) o.push(lerp(-W, W, i / 14), H + 0.5 * Math.sin(i * 2.1));
  for (let i = 7; i > 0; i--) o.push(-W + (i & 1 ? 2.2 : -2) * (0.4 + e.rnd()), lerp(-H, H, i / 8));
  e.fabric(o, { color: 0xe6dfc6, weave: Weave.Linen, print: Print.Stripes, color2: 0xdcd5b8, color3: 0xc6caa6, scale: 34.6, puff: 4, lift: 0.5, shadow: 0.7, pitch: 1.2 });
  for (const [x, y, f] of [[-94, -13, 1], [-93, 13, -1], [93, -13, -1], [94, 13, 1]] as const) {
    e.stem(S.curve(S.pts(x - 5 * f, y + 6, x - 1 * f, y + 2, x, y - 3)), 0x97a577, { w: 1.2, shadow: 0.05 });
    e.satin(S.leaf(x - 2 * f, y + 3, 6, 2.6, f > 0 ? -0.2 : 3.3), 0xa8b588, 0.3, { w: 1, shadow: 0.05 });
    e.satin(S.ellipse(x + 0.4 * f, y - 5, 3, 2.7), (_x, _y, r) => mix(0xdcb8a4, 0xc79a83, r), f * 0.6, { w: 1.1, shadow: 0.08 });
    e.knot(x + 0.4 * f, y - 5, 1.1, 0xb27f66, { shadow: 0 });
  }
  const k = 1.06, lead: Rgb = 0x67646a, a = written('L', k), b = written('01632 960417', k), gap = 13, x0 = -(a + gap + b) / 2;
  write(e, 'L', x0, 7, k * 1.12, lead, 1.3);
  write(e, '01632 960417', x0 + a + gap, 7, k, lead, 1.25);
  // underlined, once, firmly
  e.back(S.curve(S.pts(x0 + a + gap - 2, 13.4, x0 + a + gap + b * 0.5, 12, x0 + a + gap + b, 12.8)), 0x757179, { w: 1.1, len: 3.2, shadow: 0.05, gloss: 0.15 });
};
const card = (e: Emb): void => {
  const c = S.pts(-40, -28, 40, -28, 40, -13, 34.5, -9.5, 40, -6, 40, 6, 34.5, 9.5, 40, 13, 40, 28, -40, 28, -40, 13, -34.5, 9.5, -40, 6, -40, -6, -34.5, -9.5, -40, -13);
  e.fabric(c, { ...PAPER, color: 0xe9dcc0, puff: 3.4, lift: 0.6, shadow: 0.9 });
  e.back(S.rect(-36, -24.4, 72, 48.8, 2), 0xa98a63, { w: 1, closed: true, len: 4, shadow: 0 });
  // wound neatly, by someone who had not decided to throw it away
  const red = (k: number): Rgb => mix(mix(0xef6250, RED, clamp01(k * 1.6)), 0x9c2226, clamp01(k * 1.6 - 0.9));
  for (const y0 of [-9.5, 9.5]) for (let i = 0; i < 9; i++) {
    const k = i / 8, j = (e.rnd() - 0.5) * 1.6, y = (k - 0.5) * 10.4, y2 = (((i * 5) % 9) / 8 - 0.5) * 10.4;
    e.line(-35.4, y0 + y * 0.5 + j, 35.4, y0 + y2 * 0.5 - j * 0.4, red(0.2 + k * 0.6 + (e.rnd() - 0.5) * 0.2), { w: 2.3, shadow: 0.35, gloss: 0.6, twist: 0.5 });
  }
  e.line(-34, 6, 34, -6.5, red(0.4), { w: 2.3, shadow: 0.6, gloss: 0.6, twist: 0.5 });
  e.stem(S.curve(S.pts(34, 11, 43, 15, 47, 25, 41, 33, 48, 40, 60, 37)), (x) => red(0.2 + (x - 34) * 0.015), { w: 2.3, shadow: 0.5, len: 7 });
  // the pin goes under, and comes up again
  const pin = { color: 0xd3dbe4, weave: Weave.Silk, puff: 1.2, lift: 1.3, gloss: 1, shadow: 0.9, pitch: 0.7 };
  e.fabric(S.pts(-15.4, -32.6, -13.4, -33.6, -3.2, -20.8, -4.6, -19.6), pin);
  e.fabric(S.pts(8.6, -3.8, 10, -4.8, 30, 20.6, 34, 26.6, 28.4, 21.4), pin);
  e.satin(S.ellipse(-3.6, -19.8, 2, 1.2, 0.9), 0x8c7a5e, 0.9, { w: 0.9, shadow: 0 });
  e.satin(S.ellipse(8.8, -4.6, 2, 1.2, 0.9), 0x8c7a5e, 0.9, { w: 0.9, shadow: 0 });
  e.bead(-16.4, -35.4, 5, 0xf1e9dc, { shadow: 0.9 });
};
/** Morning, through a sash window, as it falls across cloth. Draw it large and faint. It has no edges, only fewer and fewer threads. */
const windowLight = (e: Emb): void => {
  const K = -0.42;
  for (let c = 0; c < 2; c++) for (let r = 0; r < 3; r++) {
    const x0 = -99 + c * 103, x1 = x0 + 93, y0 = -88 + r * 60, y1 = y0 + 50, n = 27, near2 = 1 - Math.hypot((c - 0.4) * 0.5, (r - 0.8) * 0.45);
    for (let i = 0; i <= n; i++) {
      const u = i / n, rim = Math.min(u, 1 - u) * (y1 - y0);
      if (e.rnd() > 0.5 + rim / 7) continue;
      const y = lerp(y0, y1, u), in0 = 13 * e.rnd() ** 1.5 + Math.max(0, 6 - rim) * e.rnd() * 2.4, in1 = 13 * e.rnd() ** 1.5 + Math.max(0, 6 - rim) * e.rnd() * 2.4, a = x0 + in0, b = x1 - in1, m = lerp(a, b, 0.35 + e.rnd() * 0.3);
      for (const [s, t] of [[a, m + 2], [m, b]] as const) e.line(s + y * K, y, t + (y - 0.6) * K, y - 0.6, mix(0xffd595, 0xfff3d6, clamp01(near2 * 0.8 + (e.rnd() - 0.5) * 0.3)), { w: 2.3 - Math.max(0, 8 - rim) * 0.1, shadow: 0, gloss: 0.15, twist: 0.1 });
    }
  }
};
const parcel = (e: Emb): void => {
  const kraft = { weave: Weave.Linen, pitch: 1, gloss: 0.12 };
  // a folded quilt keeps its softness, even in brown paper, but the corners are sharp
  const edge = (n: number, x0: number, y0: number, x1: number, y1: number, bow: number): number[] => many(n, (u) => [lerp(x0, x1, u) + (y0 === y1 ? 0 : bow * Math.sin(u * Math.PI)), lerp(y0, y1, u) + (y0 === y1 ? bow * Math.sin(u * Math.PI) + 0.5 * Math.sin(u * 17) : 0)] as const).slice(0, -1).flatMap((q) => [q[0], q[1]]);
  const top = [...edge(8, -90, -62, 90, -62, -2.6), ...edge(5, 90, -62, 102, 20, 2), ...edge(8, 102, 20, -102, 20, 3), ...edge(5, -102, 20, -90, -62, -2)];
  const front = [...edge(8, -102, 21, 102, 21, 3), ...edge(4, 102, 21, 98, 68, 2.4), ...edge(8, 98, 68, -98, 68, 3.4), ...edge(4, -98, 68, -102, 21, -2.4)];
  e.fabric(front, { ...kraft, color: 0xa1754a, puff: 13, lift: 0.75, shadow: 1 });
  e.fabric(top, { ...kraft, color: 0xc49763, puff: 24, lift: 0.62, shadow: 0.5 });
  const fold = (p: S.Shape, w = 1.7, deep = 1): void => {
    const c = S.curve(p);
    swell(e, c.map((v, i) => v + (i & 1 ? 1.6 : 0.9)), () => mix(0xa1754a, 0x7a5533, deep), w, { thin: 0.3 });
    swell(e, c, () => mix(0xc49763, 0xe3bd8c, deep), w * 0.9, { thin: 0.3 });
  };
  // the long overlap, and the ends tucked in like a bed
  fold(S.pts(-92, -44, -30, -41.6, 40, -42.4, 93, -44), 2);
  fold(S.pts(-101, 22, -84, 40, -66, 46, -66, 47, -84, 54, -98, 67), 1.8);
  fold(S.pts(101, 22, 84, 40, 66, 46, 66, 47, 84, 54, 98, 67), 1.8);
  fold(S.pts(-66, 46, 0, 48, 66, 46), 1.6, 0.7);
  // and where it has been handled
  for (const p of [S.pts(-84, -26, -62, -18, -52, -4), S.pts(76, -30, 62, -20, 70, -4), S.pts(-12, -2, 8, 4, 28, 0), S.pts(-90, 6, -72, 2, -60, 8), S.pts(12, -56, 30, -52, 44, -56)]) fold(p, 1.3, 0.55);
  // string, pulled tight enough to dent
  const twine = (p: S.Shape): void => {
    const c = S.curve(p, 9);
    e.stem(c.map((v, i) => v + (i & 1 ? 2.4 : 1.8)), 0x7d5735, { w: 3.4, shadow: 0, len: 9, gloss: 0.1 });
    e.stem(c, (x, y) => mix(0xf0e2bd, 0xc9b07c, 0.5 + 0.5 * Math.sin((x + y) * 0.9)), { w: 3.2, shadow: 0.6, len: 7.4 });
  };
  const kx = -30, ky = -22;
  twine(S.pts(-97, -20, -64, -22.6, kx, ky, 40, -23, 97, -20));
  twine(S.pts(-27, -64.6, -29, -42, kx, ky, -32, 6, -33, 24, -32, 48, -33, 71));
  // label, tied on
  const A = -0.1, T = (...p: number[]): S.Shape => S.xf(p, { x: 40, y: 8, rot: A });
  twine([kx, ky, -14, -12, ...T(-44, -1)]);
  e.fabric(T(-51, -9, -41, -23, 55, -23, 55, 23, -41, 23, -51, 9), { ...PAPER, color: 0xf0e5cd, puff: 3.4, lift: 0.7, shadow: 1 });
  const eye = T(-43.4, 0);
  e.satinPath(S.ellipse(eye[0]!, eye[1]!, 3.4, 3.4, 0, 16), 2.6, 0xc79a4a, { w: 1.1, closed: true, gloss: 1 });
  e.satin(S.ellipse(eye[0]!, eye[1]!, 1.9, 1.9, 0, 12), 0x6d4c2e, 0.3, { w: 1, shadow: 0 });
  const ink = new Emb(3);
  write(ink, 'Miss L. Marsh', -35, 0, 0.73, 0x3a4058, 1.3);
  for (const [y, w] of [[8.6, 56], [16, 38]] as const) for (let x = -34; x < -34 + w; x += 8) ink.back(S.curve(S.pts(x, y, x + 1.8, y - 2.8, x + 3.4, y, x + 5.6, y - 2)), 0x6b7088, { w: 1.05, len: 2.2, shadow: 0 });
  for (let i = 0; i < ink.n; i++) { const o = i * STITCH_FLOATS, d = ink.data, a = T(d[o]!, d[o + 1]!), b = T(d[o + 2]!, d[o + 3]!); e.line(a[0]!, a[1]!, b[0]!, b[1]!, d[o + 8]!, { w: d[o + 4]!, shadow: 0.02, gloss: 0.15 }); }
  // two stamps, because she was not sure
  for (const [x, y, r, c] of [[37, 13.6, 0.05, 0x5f86ad], [48.4, 13, -0.08, 0x6d9478]] as const) {
    const at = T(x, y), X = { x: at[0]!, y: at[1]!, rot: A + r };
    e.fabric(S.xf(S.rect(-5, -6.4, 10, 12.8), X), { ...PAPER, color: 0xf8f3e6, puff: 1, shadow: 0.5 });
    e.satin(S.xf(S.rect(-3.6, -5, 7.2, 10), X), c, r, { w: 1.2, shadow: 0 });
    e.satin(S.xf(S.pts(-2.6, 0.8, 0, -1.8, 2.8, -2.6, 0.6, 0.2, 1.5, 2.6, -0.4, 1.3), X), 0xf8f3e6, 0.4, { w: 0.9, shadow: 0 });
  }
  // the bow, last
  for (const [sx, sy, r] of [[-1, -0.4, 1], [1, -0.75, 0.9]] as const) twine(S.pts(kx, ky, kx + sx * 12 * r, ky + sy * 20 - 6, kx + sx * 25 * r, ky + sy * 16 - 3, kx + sx * 22 * r, ky + sy * 2 + 2, kx, ky));
  twine(S.pts(kx, ky, kx - 9, ky + 13, kx - 21, ky + 19));
  e.knot(kx, ky, 4.6, 0xe6d3a4, { shadow: 0.8 });
};

export const STORY_RECIPES: Record<string, Recipe> = {
  'story/note': noteFolded,
  'story/note_open': noteOpen,
  'story/heartpatch': heartPatch,
  'story/heartpatch_loose': heartLoose,
  'story/phone': (e) => {
    phoneBody(e);
    e.chain(PHONE.cord(0, 0, 0), (x, y) => mix(0x8a6748, 0x57402f, 0.5 + 0.5 * Math.sin(x * 0.4 + y * 0.5)), 7, { w: 2.9, shadow: 0.6 });
    placed(e, phoneWheel, ...PHONE.dial);
    fingerStop(e);
    cradle(e);
    placed(e, phoneHandset, ...PHONE.handset);
  },
  // ...and in pieces, to be worked: body, wheel (at PHONE.dial, pivot at its centre), stop, handset (at PHONE.handset). The cord is yours to draw: PHONE.cord.
  'story/phone_body': (e) => { phoneBody(e); cradle(e); },
  'story/phone_wheel': phoneWheel,
  'story/phone_stop': fingerStop,
  'story/phone_handset': phoneHandset,
  'story/number': number,
  // Sewn in the order a person would: sprig, tail, back, wing, breast, head, and the eye last.
  'story/linnet': (e) => { sprig(e); bird(e); },
  'story/linnet_sprig': sprig,
  'story/linnet_bird': bird,
  'story/dollmotif': dollMotif,
  'story/card': card,
  'story/window': windowLight,
  'story/parcel': parcel,
};
/** Everything here, as a pack. */
export const NELL_ART: ArtPack = { extra: { ...NELL_RECIPES, ...STORY_RECIPES } };

/** Skin keeps a little warmth of its own, so that she never looks cold, even by moonlight. */
const WARM = { glow: 0.2, r: 1.03, g: 0.985, b: 0.95 };
/**
 * Draws the hand at the rig's origin, which is the working point. She is never quite still: a slow breath comes down the arm, there is a very
 * fine tremor, and finger and thumb roll what they hold. `press` (0..1) leans her weight on it; a pinch and a grip take -1..0 as well, which opens them.
 * `hold` draws whatever is in the hand that is not hers to bring: it is called between the palm and the fingers. `thread` is what is in the needle.
 */
export const nellHand = (g: Rig, name: NellPose, t: number, press: number, hold?: () => void, thread: Cotton = 'red'): void => {
  const h = hand(name), q = HOLDS[name], o = seen(h.k.o), wx = o[0] * U, wy = o[1] * U, arm = Math.atan2(h.k.A[1], h.k.A[0]);
  const p = clamp01(press), breath = Math.sin(t * 1.15), tremor = (Math.sin(t * 9.7) + Math.sin(t * 13.3 + 1)) * 0.5 * (0.55 + 0.45 * Math.sin(t * 0.83));
  const firm = name === 'grip' ? 0.25 : 1, lean = (0.007 * breath + 0.0016 * tremor + p * 0.045) * firm, dip = (p * 5 + breath * 0.8) * firm;
  const C = Math.cos(lean), N = Math.sin(lean), dx = -Math.cos(arm) * dip, dy = -Math.sin(arm) * dip;
  /** Turns a part by `d` about (hx, hy), then leans it with everything else. `held` parts stay on the working point. */
  const put = (part: string, x: number, y: number, d: number, hx: number, hy: number, k: number, held: boolean, cast: number, skinny = false): void => {
    const c = Math.cos(d), n = Math.sin(d), X = hx + (x - hx) * c - (y - hy) * n + (held ? 0 : dx), Y = hy + (x - hx) * n + (y - hy) * c + (held ? 0 : dy);
    const px = X * C - Y * N, py = X * N + Y * C, r = d + lean;
    if (cast <= 0) return g.part(part, px, py, r, k, k, skinny ? WARM : undefined);
    // Her shadow meets her where she touches the cloth and falls away from her everywhere else.
    const a = cast * (1 - p * 0.35), ca = Math.cos(a), sa = Math.sin(a), sx = (px * ca - py * sa + cast * 34) * g.flip * g.s, sy = (px * sa + py * ca + cast * 48) * g.s, cr = Math.cos(g.rot), sr = Math.sin(g.rot);
    g.b.shadow(part, g.x + sx * cr - sy * sr, g.y + sx * sr + sy * cr, { rot: g.rot + (r + a) * g.flip, sx: g.flip * g.s * k, sy: g.s * k, a: g.base.a ?? 1 }, 0.17, 2.8);
  };
  const rub = Math.sin(t * 0.9) * 0.5 + Math.sin(t * 2.3) * 0.3, open = name === 'pinch' || name === 'grip' ? clamp01(-press) : 0;
  /** How far a free finger turns, in radians. */
  const bend = (id: number): number => {
    if (name === 'flat') return [0, -0.034, -0.006, 0.02, 0.05, 0][id]! * p + 0.005 * Math.sin(t * 1.15 + id * 0.7);
    if (name === 'point') return 0.02 * p + 0.004 * rub;
    if (name === 'grip') return (2.5 - id) * 0.03 * open + 0.004 * Math.sin(t * 1.3 + id);
    if (id === 2) return 0.03 * p + 0.006 * Math.sin(t * 1.4);
    return id === 5 ? -0.012 * rub - 0.02 * p - 0.15 * open : 0.012 * rub + 0.03 * p + 0.13 * open;
  };
  const all = (cast: number): void => {
    put(`nell/${name}.back`, 0, 0, 0.004 * breath, wx * 0.5, wy * 0.5, 1, false, cast, true);
    const fingers = (under: boolean): void => {
      for (const [id, j, u, low] of q.free) if (!!low === under) {
        const J = h.k.digit[id - 1]!.j[j]!, c = seen(step(J.p, J.d, u + 0.25));
        // a grip opens by drawing the fingers up off the bar, the first one first
        const up = name === 'grip' ? -14 * smoothstep(0, 1, open * 1.45 - (id - 1) * 0.15) + p * 2.5 : 0;
        put(`nell/${name}.${DIGIT[id]}`, J.d[0] * up, J.d[1] * up + up * 0.4, bend(id), c[0] * U, c[1] * U, 1, false, cast, true);
      }
    };
    fingers(true);
    if (cast <= 0) hold?.();
    if (q.draw) put(`nell/${name}.tool`, 0, 0, 0.006 * rub, 0, 0, 1, true, cast);
    if (name === 'needle') put(thread === 'red' ? 'nell/needle.thread' : 'nell/needle.slate', NEEDLE_EYE[0], NEEDLE_EYE[1], 0.05 * Math.sin(t * 1.3) + 0.02 * Math.sin(t * 2.9), NEEDLE_EYE[0], NEEDLE_EYE[1], 1, true, cast);
    fingers(false);
    put('nell/arm', wx, wy, arm - 0.6 * lean - 0.03 * p, wx, wy, near(h.k.o), false, cast);
  };
  for (const cast of [0.05, 0.085, 0.12]) all(cast);
  all(0);
};
