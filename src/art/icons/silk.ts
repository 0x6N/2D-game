// Silk's icons: things that are quick, or slippery, or up in the air. Ivory, honey, rose and plum with a dark edge to each, so
// that nothing sinks into the teal, on its felt disc or very small on the bare cloth.
import type { Icon } from '../../view/mapview.ts';
import { type Emb, type FabricOpts, type Paint, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';
import { pointInPolygon } from '../../core/math.ts';

const INK: Rgb = 0x0f2a2c, IVORY: Rgb = 0xf9efd8, SHADE: Rgb = 0xd6c19c, HONEY: Rgb = 0xecb84e, ROSE: Rgb = 0xe88f86, BLUSH: Rgb = 0xf6cdb8, PLUM: Rgb = 0x9b5590, LILAC: Rgb = 0xcdb0da, WOOD: Rgb = 0xcf9458;
const STEEL: Rgb = 0xe1e9f0, HOT: Rgb = 0xf2923c, RED: Rgb = 0xd2332e;

/** A stuffed tube along a path, as wide as you say at each point of it, and round at the ends. */
const tube = (path: S.Shape, width: number | ((t: number) => number)): S.Shape => {
  const c = S.resample(path, 2.2), n = c.length, a: S.Shape = [], b: S.Shape = [], wide = (t: number): number => (typeof width === 'number' ? width : width(t)) / 2;
  const cap = (q: { x: number; y: number; tx: number; ty: number }, h: number, k: number): S.Shape => {
    const out: S.Shape = [], from = Math.atan2(k * q.tx, -k * q.ty);
    for (let i = 1; i < 6; i++) out.push(q.x + Math.cos(from - (i / 6) * Math.PI) * h, q.y + Math.sin(from - (i / 6) * Math.PI) * h);
    return out;
  };
  c.forEach((q, i) => {
    const h = wide(i / (n - 1));
    a.push(q.x - q.ty * h, q.y + q.tx * h);
    b.unshift(q.x + q.ty * h, q.y - q.tx * h);
  });
  return [...a, ...cap(c[n - 1]!, wide(1), 1), ...b, ...cap(c[0]!, wide(0), -1)];
};

/** A pen that draws in the icon's own units: 23 is the edge. */
class Pen {
  constructor(readonly e: Emb, private readonly x: number, private readonly y: number, private readonly s: number) {}
  at(p: S.Shape): S.Shape {
    return S.xf(p, { x: this.x, y: this.y, s: this.s });
  }
  /** Dark felt under a shape, a little larger than it: the edge everything here has. */
  under(p: S.Shape, by = 1.9): this {
    this.e.fabric(this.at(S.offset(p, by)), { color: INK, weave: Weave.Felt, puff: 2 * this.s, lift: 0.3, shadow: 0.5 });
    return this;
  }
  /** A piece of stuffed cloth. */
  cloth(p: S.Shape, color: Rgb, puff = 6, o: Partial<FabricOpts> = {}): this {
    this.e.fabric(this.at(p), { color, weave: Weave.Silk, lift: 0.9, shadow: 0.25, gloss: 1, ...o, puff: puff * this.s });
    return this;
  }
  satin(p: S.Shape, c: Paint, ang = 0, w = 1.8): this {
    this.e.satin(this.at(p), c, ang, { w: w * this.s, shadow: 0.3, len: 60 });
    return this;
  }
  /** Short stitches that all point where they are told: the function gets the icon's own units. */
  paint(p: S.Shape, c: (x: number, y: number, r: number) => Rgb, dir: (x: number, y: number) => number, w = 1.8, len = 8): this {
    const X = (a: number): number => (a - this.x) / this.s, Y = (a: number): number => (a - this.y) / this.s;
    this.e.paint(this.at(p), (a, b, r) => c(X(a), Y(b), r), (a, b) => dir(X(a), Y(b)), { w: w * this.s, len: len * this.s, shadow: 0.2 });
    return this;
  }
  line(p: S.Shape, c: Paint, w: number, shadow = 0.3): this {
    this.e.stem(this.at(p), c, { w: w * this.s, shadow, len: w * 2.6 * this.s });
    return this;
  }
  /** A line with a dark edge of its own. */
  wire(p: S.Shape, c: Paint, w: number, edge = 2.6): this {
    return this.line(p, INK, w + edge, 0.5).line(p, c, w, 0.1);
  }
  /** A smooth stuffed tube, dark all round. */
  pipe(p: S.Shape, w: number | ((t: number) => number), color: Rgb, o: Partial<FabricOpts> = {}, edge = 1.7): this {
    const q = tube(p, w), t = typeof w === 'number' ? w : Math.max(w(0), w(1));
    if (edge > 0) this.under(q, edge);
    return this.cloth(q, color, t * 0.5, { weave: Weave.Felt, gloss: 0, ...o });
  }
  /** A thick cord, dark all round. */
  cord(p: S.Shape, w: number | ((t: number) => number), c: Paint, edge = 3.2): this {
    const wide = (k: number) => (typeof w === 'number' ? (w + k) * this.s : (t: number) => (w(t) + k) * this.s);
    if (edge > 0) this.e.satinPath(this.at(p), wide(edge), INK, { w: 2 * this.s, slant: 0.5, shadow: 0.6 });
    this.e.satinPath(this.at(p), wide(0), c, { w: 1.7 * this.s, slant: 0.55, shadow: 0.1, jitter: 0.05 });
    return this;
  }
  bead(x: number, y: number, r: number, c: Rgb): this {
    this.e.bead(this.x + x * this.s, this.y + y * this.s, r * this.s, c);
    return this;
  }
  button(x: number, y: number, r: number, c: Rgb, holes: number, rot: number, thread: Rgb | null): this {
    this.e.button(this.x + x * this.s, this.y + y * this.s, r * this.s, c, holes, rot, thread);
    return this;
  }
  /** A bobble. */
  pompom(x: number, y: number, r: number, c: Rgb): this {
    this.under(S.ellipse(x, y, r * 1.05, r * 1.05), 1.8);
    for (let k = 0; k < 2; k++) for (let i = 0, n = 20 - k * 6; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.e.rnd() * 0.3, l = r * (k ? 0.72 : 1.08 + this.e.rnd() * 0.14);
      this.line(S.pts(x + Math.cos(a) * r * 0.1, y + Math.sin(a) * r * 0.1, x + Math.cos(a) * l, y + Math.sin(a) * l), shade(c, k ? 0.02 : -0.05), 2, 0.2);
    }
    return this;
  }
}
const icon = (f: (p: Pen) => void): Icon => (e, x, y, s) => f(new Pen(e, x, y, s));

/** The part of a straight line that lies inside a shape. */
const within = (sh: S.Shape, x0: number, y0: number, x1: number, y1: number): S.Shape => {
  const N = 70;
  let a = -1, z = -1;
  for (let i = 0; i <= N; i++) if (pointInPolygon(x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * i) / N, sh)) {
    if (a < 0) a = i;
    z = i;
  }
  const at = (i: number): [number, number] => [x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * i) / N];
  return z - a < 3 ? [] : [...at(a), ...at(z)];
};

export const SILK_ICONS: Record<string, Icon> = {
  // The other kind of slip, going somewhere.
  slip: icon((p) => {
    const go = (q: S.Shape): S.Shape => q.map((v, i) => (i % 2 ? v : v + Math.max(0, (q[i + 1]! + 8) / 28) ** 1.5 * 4));
    const body = go(S.blob(S.pts(-10.5, -13.4, -5.6, -10.6, 0, -6.4, 5.6, -10.6, 10.5, -13.4, 9.6, -4, 8.2, 2, 11.4, 9.6, 17, 17.6, 9, 19.6, 0, 18.4, -9, 19.8, -17, 17.8, -11.4, 9.6, -8.2, 2, -9.6, -4), 5));
    for (const k of [-1, 1]) p.wire(S.pts(k * 9.6, -12, k * 7, -22), IVORY, 2.2);
    p.under(body).cloth(body, IVORY, 6);
    p.line(go(S.curve(S.pts(-4, 5, -6.4, 11, -8.6, 17.6))), SHADE, 1.5, 0).line(go(S.curve(S.pts(3, 5, 4, 11, 4.4, 17))), SHADE, 1.5, 0);
    p.line(go(S.curve(S.pts(-10, -11.6, -5.4, -8.8, 0, -4.8, 5.4, -8.8, 10, -11.6))), ROSE, 2.4, 0.2);
    for (let i = 0; i < 8; i++) {
      const x = -15.4 + i * 4.4, [a, b] = go(S.pts(x, 19.6 - Math.abs(x) * 0.02)) as [number, number];
      p.satin(S.ellipse(a, b, 2.9, 2.9, 0, 14), i % 2 ? shade(ROSE, -0.04) : ROSE, 1.57, 1.5);
    }
    p.line(S.pts(-8, 1.8, 8.4, 1.8), ROSE, 2.2, 0.2);
    for (const k of [-1, 1]) p.satin(S.leaf(0.2, 1.8, 6.4, 4.8, k > 0 ? -0.35 : Math.PI + 0.35, 0.65), ROSE, 1.2, 1.4);
    p.bead(0.2, 1.8, 1.7, IVORY);
  }),
  // Four hundred and six buttons, and she can tell you where she got every one of them.
  nimble: icon((p) => {
    const half = S.pts(-0.6, -4.6, -7.4, -20.6, -15.4, -17.4, -11.6, -7, -15.4, 1.4, -15, 14.6, -7.4, 20.4, -0.6, 12.4), other = S.mirrorX(half);
    p.under(half, 2).under(other, 2);
    for (const q of [half, other]) p.cloth(q, PLUM, 5, { weave: Weave.Velvet, gloss: 0.3 });
    p.line(S.pts(0, -4, 0, 12.6), INK, 1.8, 0);
    // All round the edge first.
    for (const k of [-1, 1]) {
      for (const c of S.resample(S.pts(k * 1.9, -5.4, k * 7.8, -18.4), 4.3)) p.bead(c.x, c.y, 1.75, IVORY);
      for (const c of S.resample(S.pts(k * 13.3, 2.8, k * 13.1, 13.4, k * 7.2, 17.8, k * 2.3, 12.4), 4.4)) p.bead(c.x, c.y, 1.75, IVORY);
      p.bead(k * 11.6, -16.6, 1.75, IVORY).bead(k * 10.4, -12.4, 1.75, IVORY);
      // Then a daisy, for show.
      for (let i = 0; i < 6; i++) p.bead(k * 7.4 + Math.cos(i * 1.047) * 3.7, 4.4 + Math.sin(i * 1.047) * 3.7, 1.55, IVORY);
      p.bead(k * 7.4, 4.4, 1.5, HONEY);
    }
    for (const y of [-1.6, 3.8, 9.2]) p.button(0, y, 2.2, HONEY, 2, 0.4, null);
  }),
  // It is knitting. It is also this.
  'casting-on': icon((p) => {
    p.pipe(S.curve(S.pts(-15, 14, -7, 5, 3, -8, 9.4, -20.4)), (t) => 5.2 - t * 2.4, WOOD, { weave: Weave.Corduroy });
    p.pipe(S.pts(-20.4, 20.4, -13, 12), 5.6, IVORY);
    // The reel is a reel.
    const R = (q: S.Shape): S.Shape => S.xf(q, { rot: -0.88, x: 0.4, y: 5.6 });
    p.under(R(S.rect(-7, -4.8, 14, 10.4, 1)));
    p.satin(R(S.rect(-4.6, -3.4, 9.2, 7.8, 0.5)), (_x, _y, r) => shade(RED, r * 0.1 - 0.06), 0.69, 1.8);
    for (const k of [-7, 4.2]) p.cloth(R(S.rect(k, -4.8, 2.8, 10.4, 1)), IVORY, 1.4, { weave: Weave.Felt, gloss: 0 });
    // Out, over, and down.
    p.wire(S.curve(S.pts(9.2, -20.8, 14, -18.6, 16.6, -12, 16.6, 0)), RED, 2, 2);
    p.pipe(S.curve(S.pts(16.6, 1.6, 16.8, 11, 15, 16.6, 10.6, 17.6, 8, 14.4, 8.8, 10.4)), (t) => 3.2 - t * 1.6, STEEL);
    p.under(S.ellipse(16.6, -5.6, 5, 5.6), 1.7).cloth(S.ellipse(16.6, -5.6, 5, 5.6), IVORY, 4);
    p.satin(S.blob(S.pts(11.7, -5.8, 16.6, -4.8, 21.5, -5.8, 20, -1.2, 16.6, -0.1, 13.2, -1.2), 4), HONEY, 0, 1.6);
  }),
  // In at one angle and out at the other.
  'rolled-hem': icon((p) => {
    const roll = S.rect(-22.4, 6.4, 40, 15.6, 4), end = S.ellipse(16.4, 14.2, 6.2, 8.2), ang = -0.83, eye = [3.4, -5.2] as const;
    p.wire(S.pts(-18.4, -19.4, -6, 4.4), RED, 2.8, 2.6).wire(S.pts(-6, 4.4, ...eye), RED, 2.6, 2.6);
    // Out goes the needle, eye last.
    const needle = tube(S.pts(1.8, -3.4, 17.6, -20.6), (t) => 6 * (1 - t) ** 0.5 + 0.5);
    p.under(needle, 1.7).cloth(needle, STEEL, 2.4);
    p.satin(S.xf(S.ellipse(0, 0, 2.6, 1.15), { rot: ang, x: 4.8, y: -6.8 }), INK, ang, 1);
    p.line(S.curve(S.pts(-6, 4.4, 0, -1.6, 4.6, -6.6)), RED, 1.9, 0.2);
    p.under(roll).under(end);
    p.cloth(roll, LILAC, 8).cloth(end, IVORY, 4, { weave: Weave.Felt, gloss: 0 });
    const coil: S.Shape = [];
    for (let i = 0; i <= 26; i++) {
      const a = i * 0.46, r = 1 - i / 30;
      coil.push(16.4 + Math.cos(a) * 4.6 * r, 14.2 + Math.sin(a) * 6.4 * r);
    }
    p.line(coil, PLUM, 1.7, 0);
    p.e.run(p.at(S.pts(-19, 18.2, 9, 18.2)), IVORY, { w: 1.9, len: 4.4, gap: 2.8, shadow: 0.2 });
    // Thump.
    for (const [a, b, c, d] of [[-13.4, 2.6, -18.4, 0], [1.6, 2.8, 6.4, 0.8]] as const) p.wire(S.pts(a, b, c, d), IVORY, 1.9, 2);
  }),
  // Easier than you would think, if it is a big enough needle and you take a run at it.
  'eye-of-the-needle': icon((p) => {
    const cx = 1.6, cy = -7, rx = 7.8, ry = 13.4, felt = { weave: Weave.Felt, gloss: 0 };
    const ring = (a: number, b: number, c: Rgb): Pen => p.pipe(S.arc(cx, cy, rx, ry, a, b, 18), 4.2, c, { weave: Weave.Silk, gloss: 1 });
    ring(-Math.PI / 2, Math.PI / 2, shade(STEEL, -0.08));
    // The far legs, then the near, then the rest of it.
    for (const [q, c] of [[S.pts(-9, -2, -14, 3, -21.6, 5), -0.1], [S.pts(9, -3, 14.6, 0.4, 22, -1.6), -0.1], [S.pts(-7, -1, -11.4, 6.4, -18.4, 11), 0], [S.pts(7, -1, 12.6, 6, 20, 6.6), 0]] as const) p.pipe(S.curve(q), (t) => 4.4 - t * 1.4, shade(HONEY, c));
    const body = S.blob(S.pts(-15.4, -6, -13, -11, -9.6, -17, -5.4, -17.2, -2, -11.4, 5, -10.6, 11.4, -9.4, 13, -5, 9.4, -0.4, 0, 0.6, -9, 0.6, -14.4, -1.6), 5);
    const neck = tube(S.curve(S.pts(8.4, -6, 13.4, -7, 16, -12, 16.8, -17.4)), (t) => 7.6 - t * 3), head = S.blob(S.pts(13.8, -20, 17.2, -22, 21, -19.4, 23.6, -16.2, 21, -14, 15.8, -14.8), 4);
    p.pipe(S.curve(S.pts(-14.6, -7, -19.4, -9.4, -22, -6)), 2, HONEY);
    p.under(neck).under(head).under(body);
    p.cloth(neck, HONEY, 3, felt).cloth(body, HONEY, 6, felt).cloth(head, HONEY, 3, felt);
    p.bead(18.2, -18.4, 1.3, INK).line(S.pts(20, -15.4, 22.6, -15.8), INK, 1.1, 0);
    // The near side of the eye goes over the lot, and the rest of the needle hangs from it.
    const shaft = tube(S.pts(1.6, 4, 1.6, 23.4), (t) => 5.6 * (1 - t) ** 0.4 + 0.4);
    p.under(shaft, 1.7);
    ring(Math.PI / 2, Math.PI * 1.5, STEEL);
    p.cloth(shaft, STEEL, 2.6);
  }),
  // Do not put your hand on it to see.
  'hot-iron': icon((p) => {
    const body = S.blob(S.pts(-21, 10.6, -21, 3.6, -16, 0, -3, -1.6, 7, 0.4, 15.4, 5, 21, 11, 8, 12.4, -8, 12.4), 5), sole = S.blob(S.pts(-22, 11.4, 0, 11, 20.4, 11.4, 23.6, 15.4, 19, 17.6, 0, 18, -21.4, 17.6), 3);
    p.pipe(S.curve(S.pts(-13.6, 2, -14.4, -6, -11.4, -10.8, 0, -11.4, 6.6, -10.4, 7.4, -5, 5.6, 3)), 4.4, shade(STEEL, -0.16), { weave: Weave.Silk, gloss: 1 });
    p.pipe(S.pts(-10.4, -11.6, 4, -11.4), 7.4, PLUM, { weave: Weave.Corduroy });
    p.under(sole).under(body).cloth(body, STEEL, 7);
    p.satin(sole, (_x, _y, r) => mix(HOT, 0xffd27a, r * 0.6), 0, 1.8);
    p.line(S.curve(S.pts(-15, 4, -4, 2.4, 6, 4.8)), 0xffffff, 1.7, 0);
    for (const [x, y] of [[13.6, -2.4], [20, 1.4]] as const) p.pipe(S.curve(S.pts(x, y, x + 2.4, y - 5, x - 1.4, y - 10, x + 1.4, y - 16)), (t) => 3 - t * 1.4, IVORY, {}, 1.4);
  }),
  // Somebody wore these. On purpose, and to a wedding.
  'tartan-trews': icon((p) => {
    const all = S.pts(-12.6, -19, 12.6, -19, 13.4, -10, 19, 20.6, 5.4, 20.6, 0, 0.6, -5.4, 20.6, -19, 20.6, -13.4, -10), leg = S.pts(-12.4, -18, 0, -18, 0, 0, -5.8, 20, -18.4, 20, -13, -10);
    p.under(all).cloth(all, PLUM, 4, { weave: Weave.Felt, gloss: 0 });
    for (const k of [-1, 1]) {
      const m = (q: S.Shape): S.Shape => (k < 0 ? q : S.mirrorX(q)), sh = m(leg);
      const lay = (q: S.Shape, c: Rgb, w: number): void => {
        const f = m(q), l = within(S.offset(sh, -0.9), f[0]!, f[1]!, f[2]!, f[3]!);
        if (l.length) p.cord(l, w, c, 0);
      };
      for (const y of [-9, 1, 11]) lay(S.pts(-24, y + 2.4, 4, y - 0.6), HONEY, 2.6);
      lay(S.pts(-7.4, -19, -13.4, 21), HONEY, 2.6);
      for (const y of [-4, 6, 16]) lay(S.pts(-24, y + 2.4, 4, y - 0.6), IVORY, 1.1);
      lay(S.pts(-3.4, -19, -8.6, 21), IVORY, 1.1);
    }
    p.line(S.pts(0, -14, 0, 0), INK, 1.7, 0);
    const band = S.rect(-13.4, -21.6, 26.8, 6, 1.6);
    p.under(band, 1.6).cloth(band, IVORY, 2.4, { weave: Weave.Linen, gloss: 0 }).button(0, -18.6, 2.6, HONEY, 2, 0.4, null);
  }),
  // Goodnight, then.
  pucker: icon((p) => {
    const D = (q: S.Shape): S.Shape => S.xf(q, { x: -2.6, y: 2.4 });
    const top = S.blob(S.pts(-17.6, 2.4, -12.4, -6, -6.4, -10.6, 0, -7, 6.4, -10.6, 12.4, -6, 17.6, 2.4, 8, 2.2, 0, 3.4, -8, 2.2), 5), low = S.blob(S.pts(-17.6, 2.4, -8, 4, 0, 5, 8, 4, 17.6, 2.4, 13, 12, 6, 17.4, 0, 18.4, -6, 17.4, -13, 12), 5);
    const out = (x: number, y: number): number => Math.atan2(y - 6, (x + 2.6) * 0.62);
    p.under(D(top)).under(D(low));
    p.cloth(D(top), shade(ROSE, -0.06), 5).cloth(D(low), ROSE, 6);
    p.paint(D(top), (x, y, r) => mix(shade(ROSE, -0.05), 0xffd9cc, r * 0.2 + (y < -2 && Math.abs(x + 2.6) > 3 ? 0.25 : 0)), out, 1.8, 9);
    p.paint(D(low), (x, y, r) => mix(ROSE, 0xffe3d6, r * 0.15 + Math.max(0, 1 - Math.hypot(x + 5.6, (y - 13) * 1.3) / 7) * 0.9), out, 1.8, 9);
    p.satin(D(S.blob(S.pts(-8, 3, 0, 1, 8, 3, 0, 7), 5)), 0x5a2338, 0, 1.6);
    // One cross-stitch, meant kindly.
    const bar = (k: number): S.Shape => tube(S.pts(11.4, -15.4 - 4.6 * k, 20.6, -15.4 + 4.6 * k), 3.8);
    for (const k of [-1, 1]) p.under(bar(k), 1.7);
    for (const k of [-1, 1]) p.satin(bar(k), IVORY, k * 0.785, 1.6);
  }),
  // Light, and it only takes one slip.
  featherstitch: icon((p) => {
    const spine = S.curve(S.pts(-10.4, 11.4, -2, 1.6, 6, -9, 13.6, -21.4)), up = spine.length / 2;
    const left = [...spine], right = [...spine];
    left.push(...S.curve(S.pts(13.6, -21.4, 3, -21.4, -7, -14.6, -13.4, -4.4, -14, 5, -10.4, 11.4), 6));
    right.push(...S.curve(S.pts(13.6, -21.4, 17.8, -12, 16, -1.6, 8.6, 7.4, -1, 12, -10.4, 11.4), 6));
    const whole = S.blob(S.pts(13.6, -22, 3, -21.6, -7, -14.8, -13.6, -4.4, -14.2, 5, -10.4, 11.8, -1, 12.2, 8.8, 7.6, 16.4, -1.6, 18, -12), 5);
    void up;
    p.wire(S.curve(S.pts(-21.4, 22.4, -16, 17.4, -10.4, 11.4)), HONEY, 2.8, 3);
    p.under(whole);
    const tint = (_x: number, y: number, r: number): Rgb => mix(mix(IVORY, LILAC, Math.min(1, Math.max(0, (-4 - y) / 14))), 0xffffff, r * 0.4);
    p.paint(left, tint, () => -2.0, 2.1, 9).paint(right, tint, () => -0.1, 2.1, 9);
    // Where the wind has been at it.
    p.line(S.pts(-15.4, -4, -5.4, 0), INK, 2, 0).line(S.pts(-9, -15.4, -1.4, -8.4), INK, 1.7, 0).line(S.pts(16.6, 1, 6.4, -2), INK, 1.8, 0);
    p.line(spine, HONEY, 2.4, 0.3);
  }),
  // She can do it with her eyes shut.
  'blind-stitch': icon((p) => {
    const mask = S.blob(S.pts(-22, -2.6, -14, -8.4, 0, -6.6, 14, -8.4, 22, -2.6, 21.6, 7, 14, 14, 6, 12, 0, 6.6, -6, 12, -14, 14, -21.6, 7), 5);
    p.pipe(S.curve(S.pts(-19, -2, -17, -13, 0, -19.6, 17, -13, 19, -2)), 4, HONEY, { weave: Weave.Corduroy });
    p.under(mask).cloth(mask, PLUM, 8);
    p.line(S.offset(mask, -1.6).concat(S.offset(mask, -1.6).slice(0, 2)), IVORY, 1.7, 0.1);
    for (const k of [-1, 1]) {
      const c = k * 11.2;
      p.line(S.arc(c, 0.4, 6, 5, 0.12, Math.PI - 0.12, 12), IVORY, 2.4, 0.2);
      for (const a of [0.55, 1.2, 1.94, 2.6]) p.line(S.pts(c + Math.cos(a) * 6, 0.4 + Math.sin(a) * 5, c + Math.cos(a) * 9.4, 0.4 + Math.sin(a) * 8.2), IVORY, 1.8, 0.1);
    }
  }),
  // Off the wall, for once.
  'flying-geese': icon((p) => {
    const body = tube(S.curve(S.pts(-21, 10.4, -12, 9, -2, 7, 6, 2, 11, -5, 16, -10.4)), (t) => (t < 0.38 ? 3 + 11.4 * Math.sin((t / 0.38) * 1.57) : 14.4 - 9.6 * Math.min(1, (t - 0.38) / 0.34)));
    const far = S.leaf(1, 3, 25, 12, -1.2, 0.5), near = S.leaf(-3, 6, 29, 15, -2.0, 0.52), head = S.ellipse(17, -11.6, 4.4, 3.8, -0.3), beak = S.pts(20.4, -14, 24.6, -10.6, 20.4, -8.8);
    p.under(far).satin(far, (_x, _y, r) => mix(SHADE, IVORY, r * 0.4), -1.2, 2);
    p.under(beak, 1.7).under(head).under(body);
    p.cloth(body, IVORY, 6, { weave: Weave.Felt, gloss: 0 }).satin(beak, HONEY, 0.2, 1.6).cloth(head, IVORY, 4, { weave: Weave.Felt, gloss: 0 });
    p.under(near).satin(near, (_x, y, r) => mix(IVORY, LILAC, r * 0.2 + (y < -9 ? 0.6 : 0)), -2.0, 2.1);
    for (const [a, b, c, d] of [[-8.4, -7, -12, -17], [-3.6, -5, -5.4, -17.4], [-12, -4, -16, -11]] as const) p.line(S.pts(a, b, c, d), mix(SHADE, PLUM, 0.35), 1.4, 0);
    p.bead(17.8, -12.6, 1.4, INK).line(S.pts(-14, 13.4, -20, 16), HONEY, 2.4, 0.4);
  }),
  // One stitch left.
  'by-a-thread': icon((p) => {
    const cloth = S.pts(-23, -23, 23, -23, 22.4, -13.6, 14, -11.8, 5, -13.4, -5, -11.6, -14, -13.4, -22.4, -12);
    p.under(cloth).cloth(cloth, LILAC, 4, { weave: Weave.Linen, gloss: 0 });
    p.e.run(p.at(S.pts(-20, -17.8, 20, -17.8)), IVORY, { w: 1.9, len: 4.6, gap: 3, shadow: 0.2 });
    p.under(S.ellipse(4, 10, 12.8, 12.8), 1.8).button(4, 10, 12.8, HONEY, 4, 0.36, null);
    p.wire(S.curve(S.pts(-4.6, -15, -3.4, -7, -0.4, 0, 1.6, 6.4)), RED, 2.2, 2.4).line(S.pts(1.4, 6, 6.8, 14), RED, 2.6, 0.4);
    // The other three have already gone.
    p.line(S.curve(S.pts(7, -14.4, 8.6, -10.6, 12.4, -10.4, 12.8, -7)), RED, 1.7, 0.4);
    for (const [a, b] of [[0.34, 0.86], [2.28, 2.8]] as const) p.wire(S.arc(4, 8, 19.4, 17.4, a, b, 7), IVORY, 1.8, 2);
  }),
  // It does not go far.
  'pin-money': icon((p) => {
    for (const [a, b, c, d, col] of [[-7, -4, -14, -17.4, IVORY], [-1.6, -4, -4.6, -20, HONEY], [4, -4, 5.6, -18, IVORY], [8.6, -4, 15.4, -15.6, LILAC]] as const) {
      p.wire(S.pts(a, b, c, d), STEEL, 1.7, 2.4);
      p.under(S.ellipse(c, d, 3.2, 3.2, 0, 16), 1.5).bead(c, d, 3.2, col);
    }
    const bag = S.blob(S.pts(-15, -3, -20.4, 6, -19.6, 15, -11, 21.4, 11, 21.4, 19.6, 15, 20.4, 6, 15, -3), 6);
    p.under(bag).cloth(bag, ROSE, 9, { weave: Weave.Velvet, gloss: 0.4 });
    for (const x of [-9.6, -4, 4, 9.6]) p.line(S.curve(S.pts(x, 0, x * 1.24, 6, x * 1.3, 12)), shade(ROSE, -0.14), 1.7, 0);
    p.pipe(S.curve(S.pts(-16.4, -2, 0, -5, 16.4, -2)), 5, HONEY, { weave: Weave.Silk, gloss: 1 });
    p.under(S.ellipse(-2.8, -7, 3.4, 3.4, 0, 16), 1.4).under(S.ellipse(2.8, -7, 3.4, 3.4, 0, 16), 1.4).bead(-2.8, -7, 3.4, HONEY).bead(2.8, -7, 3.4, HONEY);
  }),
  // Seven leagues: twenty-one miles, or as far as the kitchen.
  'seven-league': icon((p) => {
    const sole = S.rect(-20, 15.6, 42, 5.4, 2.6), shoe = S.blob(S.pts(-19, 16.4, -19.6, 9, -18, 2.4, -10, 3.4, -2, 1.6, 6, -1.6, 14, 1.6, 20.6, 8.6, 21.6, 16, 0, 17), 5);
    p.under(shoe).under(sole);
    p.cloth(sole, WOOD, 2, { weave: Weave.Corduroy, gloss: 0 }).cloth(shoe, PLUM, 7, { weave: Weave.Velvet, gloss: 0.3 });
    p.pipe(S.curve(S.pts(-17, 2.4, -10, 4.4, -1.4, 1.8)), 4.6, IVORY);
    p.pompom(10, -3.4, 6.6, HONEY);
    // They came with these on.
    for (const [a, l, w, y] of [[-1.92, 28, 10.4, 11], [-2.3, 24, 9.4, 12], [-2.72, 17.6, 8, 13]] as const) {
      const f = S.leaf(-6.6, y, l, w, a, 0.62);
      p.under(f, 1.6).satin(f, (_x, _y, r) => mix(IVORY, 0xffffff, r * 0.6), a, 2);
    }
    p.under(S.ellipse(-6.4, 12, 2.6, 2.6, 0, 14), 1.3).bead(-6.4, 12, 2.6, HONEY);
  }),
};
