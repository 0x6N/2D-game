// What is sewn in the middle of each merit badge. One bold thing apiece, few colours, and big enough to be known across a room:
// a badge is read at about forty pixels, by somebody small, on somebody else's blanket.
import type { Icon } from '../view/mapview.ts';
import { FONT } from '../view/numbers.ts';
import { type Emb, type FabricOpts, type Paint, Print, type StitchOpts, Weave } from './emb.ts';
import { layout } from './lettering.ts';
import * as S from './shape.ts';
import { mix, shade, type Rgb } from '../core/color.ts';

const TAU = Math.PI * 2;
/** A shape let out by a little, without the long points that a sharp corner would grow. */
const grow = (p: S.Shape, by: number): S.Shape => S.offset(p, by).map((v, i, q) => {
  const k = i & ~1, d = Math.hypot(q[k]! - p[k]!, q[k + 1]! - p[k + 1]!), lim = by * 1.35;
  return d > lim ? p[i]! + ((v - p[i]!) * lim) / d : v;
});
// Threads.
const INK: Rgb = 0x2b2230, IVORY: Rgb = 0xfaf0db, OAT: Rgb = 0xe3cfa6, GOLD: Rgb = 0xe9b44c, STEEL: Rgb = 0xd5dde6, IRON: Rgb = 0x3a3d4a, WOOD: Rgb = 0xb9804a, ROSE: Rgb = 0xdb8f8a, DUCK: Rgb = 0x9bc9c0, SEA: Rgb = 0x3f827e, LEAF: Rgb = 0x9bb06c;
/** The workroom's own thread, and the doll's own hair. A stitch or two where it is true, and one badge is hemmed with it. */
const RED: Rgb = 0xd2332e;
// Felts.
const NAVY: Rgb = 0x3a5688, PLUM: Rgb = 0x713f66, DUSK: Rgb = 0x5f7d9f, NIGHT: Rgb = 0x31355f, TEAL: Rgb = 0x3f7f7d, BOTTLE: Rgb = 0x44694f, MUSTARD: Rgb = 0xd9a640, BRICK: Rgb = 0xb7704b, SAGE: Rgb = 0x93a470, SKY: Rgb = 0x5f98ab, DAWN: Rgb = 0xc98a8c;

/** Draws in the badge's own units: the felt is 27 from middle to edge, and its hem comes in to 21. */
class Pen {
  constructor(readonly e: Emb, private readonly x: number, private readonly y: number, private readonly s: number, readonly dark: Rgb) {}
  T(p: S.Shape): S.Shape {
    return S.xf(p, { x: this.x, y: this.y, s: this.s });
  }
  private o(w: number, o: StitchOpts = {}): StitchOpts {
    return { shadow: 0.3, ...o, w: w * this.s, len: o.len === undefined ? undefined : o.len * this.s, spacing: o.spacing === undefined ? undefined : o.spacing * this.s };
  }
  /** Colours are told where they are in the badge's own units as well. */
  private c(c: Paint): Paint {
    return typeof c === 'number' ? c : (x, y, r) => c((x - this.x) / this.s, (y - this.y) / this.s, r);
  }
  /** Darker felt behind a shape, showing all the way round it. */
  under(p: S.Shape, by = 1.5, c: Rgb = this.dark): this {
    this.e.fabric(this.T(grow(p, by)), { color: c, weave: Weave.Felt, puff: 2 * this.s, lift: 0.4, shadow: 0.45 });
    return this;
  }
  cloth(p: S.Shape, color: Rgb, puff = 4, o: Partial<FabricOpts> = {}): this {
    this.e.fabric(this.T(p), { color, weave: Weave.Felt, lift: 0.85, shadow: 0.25, pitch: 1.5, ...o, puff: puff * this.s, scale: (o.scale ?? 8) * this.s });
    return this;
  }
  satin(p: S.Shape | S.Shape[], c: Paint, ang = 0, w = 1.4, o: StitchOpts = {}): this {
    const q = (Array.isArray(p[0]) ? (p as S.Shape[]).map((r) => this.T(r)) : this.T(p as S.Shape)) as S.Shape;
    this.e.satin(q, this.c(c), ang, this.o(w, { len: 60, ...o }));
    return this;
  }
  stem(p: S.Shape, c: Paint, w: number, o: StitchOpts & { closed?: boolean } = {}): this {
    this.e.stem(this.T(p), this.c(c), { ...this.o(w, o), closed: o.closed });
    return this;
  }
  back(p: S.Shape, c: Paint, w: number, o: StitchOpts & { closed?: boolean } = {}): this {
    this.e.back(this.T(p), this.c(c), { ...this.o(w, o), closed: o.closed });
    return this;
  }
  run(p: S.Shape, c: Paint, w: number, len: number, gap: number, closed = false): this {
    this.e.run(this.T(p), this.c(c), { w: w * this.s, len: len * this.s, gap: gap * this.s, closed, shadow: 0.25 });
    return this;
  }
  /** A flat ribbon laid along a path. */
  band(p: S.Shape, width: number | ((t: number) => number), c: Paint, w = 1.35, o: StitchOpts & { closed?: boolean; slant?: number } = {}): this {
    this.e.satinPath(this.T(p), typeof width === 'number' ? width * this.s : (t) => width(t) * this.s, this.c(c), { slant: 0, jitter: 0.06, ...this.o(w, o), closed: o.closed });
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Paint, w: number, shadow = 0.25): this {
    const { x, y, s } = this;
    this.e.line(x + x0 * s, y + y0 * s, x + x1 * s, y + y1 * s, this.c(c), { w: w * s, shadow });
    return this;
  }
  bead(x: number, y: number, r: number, c: Rgb): this {
    this.e.bead(this.x + x * this.s, this.y + y * this.s, r * this.s, c, { shadow: 0.35 });
    return this;
  }
  knot(x: number, y: number, r: number, c: Rgb): this {
    this.e.knot(this.x + x * this.s, this.y + y * this.s, r * this.s, c, { shadow: 0.35 });
    return this;
  }
  button(x: number, y: number, r: number, c: Rgb, thread: Rgb | null = IVORY, holes = 4, rot = 0.5): this {
    this.e.button(this.x + x * this.s, this.y + y * this.s, r * this.s, c, holes, rot, thread);
    return this;
  }
}
/** A path as a strip of cloth. */
const strip = (path: S.Shape, width: number | ((t: number) => number)): S.Shape => {
  const c = S.resample(path, 2.2), a: S.Shape = [], b: S.Shape = [];
  c.forEach((q, i) => {
    const h = (typeof width === 'number' ? width : width(i / (c.length - 1))) / 2;
    a.push(q.x - q.ty * h, q.y + q.tx * h);
    b.unshift(q.x + q.ty * h, q.y - q.tx * h);
  });
  return [...a, ...b];
};
const both = (p: S.Shape): S.Shape[] => [p, S.mirrorX(p)];
/** A letter's outlines, in the middle, and bent through `f`. */
const glyph = (ch: string, size: number, f: (x: number, y: number) => [number, number]): S.Shape[] => {
  const sh = layout(FONT, ch, 0, 0, size)[0]!.shapes, b = S.bounds(sh.flat()), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  return sh.map((p) => {
    const out: S.Shape = [];
    for (let i = 0; i < p.length; i += 2) out.push(...f(p[i]! - cx, p[i + 1]! - cy));
    return out;
  });
};

interface Badge { felt: Rgb; edge: Rgb; draw: (p: Pen) => void }
const on = (felt: Rgb, edge: Rgb, draw: (p: Pen) => void): Badge => ({ felt, edge, draw });

const SET: Record<string, Badge> = {
  // Plain Sewing. A needle, some thread, a bit of cloth. There is nothing else to it.
  first: on(NAVY, GOLD, (p) => {
    const patch = S.xf(S.rect(-12.5, -12, 25, 24, 1.5), { rot: -0.14, x: -2, y: 2 }), T = (q: S.Shape): S.Shape => S.xf(q, { s: 0.94 });
    p.under(patch).cloth(patch, ROSE, 3, { weave: Weave.Linen, print: Print.Gingham, color2: 0xf3d9c8, scale: 8 });
    for (const [a, b] of [[8.4, 7.4], [1.2, 8.4], [-6, 9.4]] as const) p.line(a, b, a - 4.2, b + 0.6, RED, 2.2);
    p.stem(S.curve(S.pts(12.6, -13.8, 19, -8, 17, 0, 12, 5, 9.4, 7)), RED, 2);
    const needle = T(S.pts(-17, 14, -13.4, 8.4, 11.4, -17, 14.6, -18.4, 17.2, -16.4, 16, -13, -11, 11.6));
    p.under(needle, 1.4, INK).satin(needle, (x, y) => mix(STEEL, 0xffffff, x + y < -1 ? 0.5 : 0), 0.78, 1.3);
    p.line(10.4, -11, 13.6, -14.4, INK, 1.8, 0);
  }),
  // Because You Said So.
  seam: on(PLUM, ROSE, (p) => {
    const skin: Rgb = 0xf6d0ac, crease: Rgb = 0x8d5145, smooth = { weave: Weave.Leather, gloss: 0.1, pitch: 3 }, T = (q: S.Shape): S.Shape => S.xf(q, { rot: 0.14, x: 0.6, y: 0.6 });
    const index = T(S.rect(-9.8, -19, 7, 28, 3.5)), curled = [[-2.4, -5.8], [2.6, -5], [7.4, -3.2]].map(([x, y]) => T(S.rect(x!, y!, 5, 12 - y! - 4, 2.5))), palm = T(S.blob(S.pts(-9.8, 0, 0, 1, 11.4, 1, 11.8, 7, 8.6, 12, -7.4, 12, -10, 7))), cuff = T(S.rect(-10.4, 10, 20.6, 7.6, 2));
    p.under(index).under(palm).under(cuff);
    for (const q of curled) p.under(q);
    p.cloth(palm, 0xe9b98f, 3, smooth).cloth(index, skin, 3.4, smooth);
    for (const q of curled) p.under(q, 0.8, crease).cloth(q, skin, 2.6, smooth);
    // The thumb, across the rest of them.
    const thumb = T(strip(S.curve(S.pts(-7.4, 8, -1.6, 7.4, 5.6, 4.8)), (t) => 6 - 1.4 * Math.abs(t * 2 - 0.9)));
    p.under(thumb, 0.9, crease).cloth(thumb, skin, 2.6, smooth).cloth(T(S.ellipse(4.2, 4.5, 2.1, 1.3, -0.36, 14)), 0xfff0e4, 0.8, { weave: Weave.Silk, gloss: 1 });
    for (const y of [-9, -2]) p.back(T(S.curve(S.pts(-8.4, y, -6.4, y + 0.5, -4.4, y))), 0xc98a6c, 1, { shadow: 0, len: 2 });
    p.cloth(cuff, SEA, 3, { weave: Weave.Knit, pitch: 1.8 }).button(-6.4, 14.4, 2.6, GOLD, null, 2);
    // It has been wagged.
    p.back(S.curve(S.pts(-8.6, -18.4, -12.4, -13.6, -13.4, -8)), IVORY, 2, { len: 5.6 }).back(S.curve(S.pts(4.4, -18.6, 8, -15, 9.4, -9.6)), IVORY, 2, { len: 5.6 });
  }),
  // Morning Person. One eye at a time.
  top: on(DUSK, GOLD, (p) => {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + ((i + 0.5) / 7) * Math.PI, r = i & 1 ? 6.6 : 8, c = Math.cos(a), q = Math.sin(a);
      p.band(S.pts(c * 12.6, 3 + q * 12.6, c * (12.6 + r), 3 + q * (12.6 + r)), (t) => 4.2 - t * 2.4, i & 1 ? 0xf9dc92 : GOLD, 1.6);
    }
    const sun = S.ellipse(0, 3, 11.4, 11.4);
    p.under(sun, 1.2).satin(sun, (x, y) => mix(0xf0bd55, 0xffe19a, x + y < -5 ? 0.7 : 0), 0.5);
    // One of them is awake.
    p.stem(S.arc(-4.4, -3, 2.9, 2.2, 0.1, Math.PI - 0.1, 8), INK, 1.9, { shadow: 0 });
    p.satin(S.arc(4.6, -3.4, 3.1, 3.2, 0, Math.PI, 10), IVORY, 0, 1.3).bead(4.4, -2.1, 1.6, INK).line(1.2, -3.7, 8, -3.7, 0xa66a24, 1.9);
    // The top of the quilt, going round to either side.
    const X = (u: number, y: number): number => u * Math.sqrt(20.8 * 20.8 - y * y), Y = (u: number, v: number): number => (v === 0 ? 2.4 + 3.4 * u * u : v === 1 ? 10.4 + 1.6 * u * u : 17.6);
    const c = [[SEA, ROSE, IVORY, 0x5d4a78, OAT], [ROSE, IVORY, SEA, OAT, ROSE]] as const;
    for (const r of [1, 0]) for (let i = 0; i < 5; i++) {
      const u0 = -1 + i * 0.4, u1 = u0 + 0.4, q: S.Shape = [];
      for (let k = 0; k <= 4; k++) { const u = u0 + (u1 - u0) * (k / 4), y = Y(u, r); q.push(X(u, y), y); }
      for (let k = 4; k >= 0; k--) { const u = u0 + (u1 - u0) * (k / 4), y = Y(u, r + 1); q.push(X(u, y), y); }
      const k = c[r]![i]!;
      p.under(q, 0.5, INK).cloth(q, k, 2.4, { weave: Weave.Linen, ...(k === IVORY ? { print: Print.Dots, color2: ROSE, scale: 4.6 } : k === OAT ? { print: Print.Gingham, color2: 0xb98f5e, scale: 4.6 } : {}) });
    }
  }),
  // Five Points. Something caught on every one.
  star: on(NIGHT, OAT, (p) => {
    const star = S.star(0, 1.2, 18.4, 7.8, 5);
    p.under(star, 1.6, 0x1c1d3d).satin(star, (x, y) => mix(GOLD, 0xffe6a6, x + y < -2 ? 0.55 : 0), 0.6, 1.3);
    const tip = (i: number, r = 15.6): [number, number] => [Math.cos(-Math.PI / 2 + (i * TAU) / 5) * r, 1.2 + Math.sin(-Math.PI / 2 + (i * TAU) / 5) * r];
    for (let i = 0; i < 5; i++) p.stem([...tip(i * 2, 14), ...tip(i * 2 + 2, 14)], 0xa86a2c, 1.5, { shadow: 0 });
    ([ROSE, DUCK, IVORY, LEAF, 0xc9a0c4] as const).forEach((c, i) => p.knot(...tip(i), 3, c));
  }),
  // The Whole Alphabet: the first of it, and round the side, the last.
  alphabet: on(TEAL, IVORY, (p) => {
    const front = S.pts(-15, -5.6, 5.4, -5.6, 5.4, 14.8, -15, 14.8), lid = S.pts(-15, -5.6, -5, -13.8, 15.4, -13.8, 5.4, -5.6), side = S.pts(5.4, -5.6, 15.4, -13.8, 15.4, 6.6, 5.4, 14.8);
    p.under(S.pts(-15, -5.6, -5, -13.8, 15.4, -13.8, 15.4, 6.6, 5.4, 14.8, -15, 14.8), 1.7, INK);
    p.cloth(lid, GOLD, 1.5, { weave: Weave.Linen }).cloth(side, 0xc2606c, 1.5, { weave: Weave.Linen }).cloth(front, IVORY, 1.5, { weave: Weave.Linen });
    p.back(S.rect(-13.4, -4, 17.2, 17.2), ROSE, 1.5, { closed: true, shadow: 0, len: 4.3 });
    p.satin(glyph('A', 18.6, (x, y) => [x - 4.8, y + 4.8]), 0x33507f, 0.1, 1.2);
    // ...and round the side, the last.
    const Z = (u: number, v: number): [number, number] => [5.4 + u * 10, -5.6 - u * 8.2 + v * 20.4];
    for (const [a, b] of [[Z(0.8, 0.27), Z(0.2, 0.79)], [Z(0.18, 0.25), Z(0.84, 0.25)], [Z(0.16, 0.8), Z(0.84, 0.8)]] as const) p.line(...a, ...b, IVORY, 2.5, 0.1);
  }),
  // Fair Copy. The rough one is on the left.
  book: on(BOTTLE, GOLD, (p) => {
    const page = S.pts(0, -8, 8, -11.6, 17.6, -9.4, 17.6, 9.6, 8, 8, 0, 11.4), cover = S.pts(-19, -8, 0, -7.4, 19, -8, 19, 12, 0, 13.6, -19, 12);
    p.under(cover, 1.3, INK).cloth(cover, 0x8f4a58, 2);
    for (const q of both(page)) p.cloth(q, IVORY, 3, { weave: Weave.Linen, pitch: 1.2 });
    p.stem(S.pts(0, -7, 0, 11), 0xb79a72, 1.6, { shadow: 0 });
    p.stem(S.curve(S.pts(-15, 4.4, -9, -8, -4.6, 5, -14.6, -3, -3.4, -3.4, -13.4, 5.6, -8, 0, -12, -6)), 0x6f7f9c, 1.4, { shadow: 0 });
    p.satin(S.blob(S.pts(-5.8, 4, -3.4, 5.4, -4, 8, -6.6, 7.6, -7.4, 5.4)), 0x3d4f78, 0, 1.3);
    p.satin(S.star(9, -1, 7.6, 3.2, 5), GOLD, 0.5, 1.3).stem(S.star(9, -1, 7.8, 3.4, 5), 0xa8742c, 1, { closed: true, shadow: 0 });
  }),
  // The Name on the Box, and how the lid is kept on it.
  whip: on(SAGE, IVORY, (p) => {
    const box = S.pts(-16.6, -2, 16.6, -2, 15.6, 15, -15.6, 15), lid = S.pts(-14.4, -11.4, 14.4, -11.4, 18, -2.4, -18, -2.4);
    const handle = strip(S.arc(0, -10.6, 6.6, 6.6, Math.PI, TAU), 2.8);
    p.under(handle, 1.3, INK).cloth(handle, GOLD, 1.6, { weave: Weave.Silk, gloss: 1 });
    p.under(box, 1.5, INK).under(lid, 1.5, INK);
    p.satin(box, (_x, _y, r) => shade(WOOD, (r - 0.5) * 0.05), 0, 1.45).satin(lid, (_x, _y, r) => shade(0xd3a062, (r - 0.5) * 0.05), 0, 1.45);
    p.satin(glyph('W', 17, (x, y) => [x, y + 7]), IVORY, 0.5, 1.4);
    for (let i = 0; i < 9; i++) p.line(-15.4 + i * 3.7, 0.4, -13.6 + i * 3.7, -5, RED, 1.9);
  }),
  // Not Another Word.
  long: on(MUSTARD, 0x8a3f52, (p) => {
    const lips = [...S.curve(S.pts(-18.4, 0, -10, -8, -4, -9.6, 0, -7.4, 4, -9.6, 10, -8, 18.4, 0), 6), ...S.curve(S.pts(18.4, 0, 10, 9, 0, 11.4, -10, 9, -18.4, 0), 6)];
    p.under(lips, 1.6, 0x8a3f52).satin(lips, (_x, y) => (y < 0 ? 0xcf6a78 : 0xdd8088), Math.PI / 2, 1.45);
    p.band(S.pts(-15.6, 0.2, 15.6, 0.2), 5.6, INK, 1.8);
    for (let i = 0; i < 11; i++) p.line(-14 + i * 2.7, i & 1 ? -2.4 : -0.8, -14 + i * 2.7, i & 1 ? 1.2 : 2.8, STEEL, 1.6, 0);
    p.under(S.rect(12.6, -2.6, 5.6, 6, 1.6), 1, INK).cloth(S.rect(12.6, -2.6, 5.6, 6, 1.6), GOLD, 1.5, { weave: Weave.Silk, gloss: 1 });
    p.band(S.pts(15.4, 3, 15.8, 12.4), 5, INK).band(S.pts(15.4, 3.4, 15.8, 11.6), 2.8, GOLD);
  }),
  // One of Each. Everything she owns, stuck in the same tomato.
  each: on(0xd9c79f, BOTTLE, (p) => {
    const eye = (x: number, y: number, r: number): void => void p.line(x - Math.sin(r) * 1.7, y + Math.cos(r) * 1.7, x + Math.sin(r) * 1.7, y - Math.cos(r) * 1.7, INK, 1.4, 0);
    // The Sharp, with something in it; the bodkin; the hook; the curved one, for getting round the back of things.
    p.stem(S.curve(S.pts(-15.6, -11.4, -20, -8, -17.4, -3, -20.4, 2.6)), RED, 1.9);
    for (const [q, c] of [
      [S.pts(-4.6, 2, -16.8, -13.4, -16.4, -15.4, -14.4, -15.2, -2.6, 1), STEEL],
      [S.pts(-2.4, 2, -5.4, -17.4, -3, -19.4, -0.4, -17.4, 1.8, 2), 0xe6ecf2],
      [strip(S.curve(S.pts(3.6, 2, 7, -11, 8.6, -16.4, 5.4, -18.4, 3.8, -15.4)), (t) => 2.9 - t * 0.7), 0xc8a2b4],
      [strip(S.curve(S.pts(6.4, 2, 14.4, -3, 17.8, -9.4, 16.8, -15.6)), (t) => 3 - t * 1.7), STEEL],
    ] as const) p.under([...q], 1.1, INK).satin([...q], c, 0.6, 1.2);
    eye(-14.9, -13.2, -0.66);
    p.satin(S.ellipse(-2.9, -16.2, 0.95, 1.9), INK, 0, 1, { shadow: 0 });
    // The tomato.
    const body = S.blob(S.pts(-15.4, 6.6, -11, -1.6, 0, -3.4, 11, -1.6, 15.4, 6.6, 10.8, 15.4, 0, 17.4, -10.8, 15.4));
    p.under(body, 1.5, INK).cloth(body, 0xcf3b34, 8, { weave: Weave.Silk, gloss: 0.7, lift: 1.1 });
    for (const x of [-9.6, -3.4, 3.4, 9.6]) p.stem(S.curve(S.pts(x * 0.24, -2.6, x, 4.4, x * 0.72, 15.6)), 0x8f1f22, 1.3, { shadow: 0.1 });
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + ((i - 2) * TAU) / 7.4;
      p.satin(S.leaf(Math.cos(a) * 5.4, -1.8 + Math.sin(a) * -2.6, 8.4, 3.9, Math.atan2(Math.sin(a) * -2.6, Math.cos(a) * 5.4)), 0x4d7a4b, a, 1.2);
    }
  }),
  // Every Colour. All eight of them, off the one reel.
  colours: on(DUSK, IVORY, (p) => {
    const all: Rgb[] = [0xd2332e, 0xf08a3c, 0xf2c451, 0x9ccf9a, 0xa8d3ea, 0x7a5fa6, 0xe7b9c4];
    p.under(strip(S.arc(0, 9, 11.4, 11.4, Math.PI, TAU, 26), 17.6), 1.4, INK);
    all.forEach((c, i) => void p.stem(S.arc(0, 9, 19 - i * 2.5, 19 - i * 2.5, Math.PI, TAU, 26), c, 2.75, { shadow: 0.15 }));
    for (const x of [-11.4, 11.4]) {
      const top = S.rect(x - 9.6, 7.4, 19.2, 3.8, 1.6), foot = S.rect(x - 9.6, 14.4, 19.2, 3.8, 1.6), core = S.rect(x - 7, 10.4, 14, 5, 0.6);
      p.under(top, 1.1, INK).under(foot, 1.1, INK).under(core, 1.1, INK).satin(core, x < 0 ? 0xd2332e : 0xf2c451, 0, 1.2);
      for (const q of [top, foot]) p.cloth(q, WOOD, 1.8, { weave: Weave.Corduroy });
    }
  }),
  // Heavy Duty.
  big: on(BRICK, OAT, (p) => {
    const w = S.pts(-9.6, -8, 9.6, -8, 16.8, 15.4, -16.8, 15.4), ring = strip(S.arc(0, -11.6, 5, 5, 0.72 * Math.PI, 2.28 * Math.PI, 20), 3.2);
    p.under(ring, 1.3, INK).cloth(ring, 0x848ca0, 1.8, { weave: Weave.Silk, gloss: 1 });
    p.under(w, 1.6, INK).satin(w, (x, y) => mix(IRON, 0x767e92, x < -9 - (y + 8) * 0.22 ? 0.9 : 0), 0, 1.45);
    p.satin(glyph('1', 19, (x, y) => [x - 6, y + 4.6]), IVORY, 0.2, 1.3).satin(glyph('0', 19, (x, y) => [x + 4.6, y + 4.6]), IVORY, 0.2, 1.3);
  }),
  // Industrial. It has gone at it so hard that it wants a chimney.
  huge: on(0xc2cd9b, 0x7a4a34, (p) => {
    const body = S.pts(-15.6, -6.4, -13, -9, 11, -9, 14.4, -7, 15.4, 8, 6.4, 8, 6, 0.8, 3.2, -1.6, -6.4, -1.6, -7.2, 0.6, -7.2, 2.8, -14.8, 2.8, -15.6, 0.4), bed = S.rect(-17.6, 7, 35.2, 4, 1), table = S.rect(-17, 11, 34, 5, 1), stack = S.pts(3.6, -9, 4.4, -15, 9, -15, 9.8, -9);
    // It has gone at it so hard that it wants a chimney.
    const smoke = [[4.6, -17.2, 2.6], [0.4, -16.6, 3.4], [-5.4, -15, 4.6]].map(([x, y, r]) => S.ellipse(x!, y!, r!, r! * 0.88, 0, 18));
    for (const q of smoke) p.under(q, 1.1);
    for (const q of smoke) p.cloth(q, 0xfffdf6, 2.6);
    p.under(stack, 1).cloth(stack, 0xb5573f, 2).line(3.6, -15, 9.8, -15, INK, 2.2);
    p.under(table, 1.2).under(body, 1.2).under(bed, 1.2);
    p.cloth(table, WOOD, 2, { weave: Weave.Corduroy }).line(-11, 2, -11, 8, STEEL, 2);
    p.cloth(body, INK, 5, { weave: Weave.Silk, gloss: 1, lift: 1 }).cloth(bed, INK, 1.6, { weave: Weave.Silk, gloss: 1 });
    p.back(S.curve(S.pts(-11.6, -5.2, -7, -6.4, -3, -4.4, 1.4, -6.2, 6, -5)), GOLD, 1.6, { shadow: 0 }).back(S.pts(10.4, -2.6, 10.8, 4.6), GOLD, 1.6, { shadow: 0 });
    p.button(16, -3, 4.8, GOLD, null, 4);
  }),
  // Going Back for It. Somebody has put it on the railings, where it will be seen.
  back: on(0x9ab0bc, IVORY, (p) => {
    const iron = { weave: Weave.Leather, gloss: 0.5, shadow: 0.4 };
    const post = (x: number, foot: number): S.Shape => S.pts(x - 1.5, foot, x - 1.5, -7, x - 3.4, -9.4, x, -16, x + 3.4, -9.4, x + 1.5, -7, x + 1.5, foot);
    for (const q of [post(-13.6, 16), post(13.6, 16), S.pts(-1.6, 4, 1.6, 4, 1.6, 20, -1.6, 20), S.rect(-19, -1.4, 38, 2.8, 0.6), S.rect(-17, 11.6, 34, 2.8, 0.6)]) p.cloth(q, 0x2f3040, 1.2, iron);
    const T = (q: S.Shape): S.Shape => S.xf(q, { rot: 0.13, s: 0.95, y: -0.6 }), hand = T(S.blob(S.pts(-6.8, 6, -8, -4, -6.4, -14, 0, -18.4, 6, -14, 7.4, -6.6, 11.6, -9.4, 14.2, -5.6, 11.6, 0, 7.4, 3.4, 6.8, 6))), cuff = T(S.rect(-8, 3, 16, 7.4, 2));
    // Air all round it, so that it does not look like part of the ironwork.
    p.under(hand, 2.8, 0x9ab0bc).under(cuff, 2.8, 0x9ab0bc).under(hand, 1.1, 0x6b2f3a).under(cuff, 1.1, 0x6b2f3a);
    p.satin(hand, (_x, y) => (y < -6.4 && y > -10 ? IVORY : 0xd9737c), 0.13, 1.45).cloth(cuff, IVORY, 3, { weave: Weave.Knit, pitch: 1.8 });
  }),
  // Clean Sheets.
  clean: on(SKY, IVORY, (p) => {
    const sheet = [...S.curve(S.pts(-14.6, -10, 0, -8.4, 13, -10.4)), ...S.curve(S.pts(13, -10.4, 12, -3, 13.6, 4, 17, 8.4)).slice(2), ...S.curve(S.pts(17, 8.4, 11, 9.8, 5, 13.8, -2.6, 12, -9.6, 14.6)).slice(2), ...S.curve(S.pts(-9.6, 14.6, -13.4, 7, -12.4, -1, -14.6, -10)).slice(2)];
    p.back(S.curve(S.pts(-20.4, -13.6, 0, -9.8, 20.4, -14)), 0x3b2f2c, 1.7);
    p.under(sheet).cloth(sheet, 0xfffcf3, 4, { weave: Weave.Linen, pitch: 1.1, lift: 0.7 });
    // The wind has got into it.
    for (const q of [S.pts(-4.6, -7.4, -6, 0, -4.4, 10.8), S.pts(4.8, -7.4, 4.4, 0, 8, 9)]) for (const [d, c] of [[0, 0xb9cfdc], [1.1, 0xd9e6ec]] as const) p.back(S.curve(q.map((v, k) => (k & 1 ? v : v + d))), c, 1.5, { shadow: 0, len: 6, gloss: 0.2 });
    for (const [x, y] of [[-10.4, -10.4], [9.4, -10.6]] as const) { const peg = S.rect(x - 1.9, y - 4.8, 3.8, 9, 1); p.under(peg, 1.1, INK).cloth(peg, 0xe0ab6b, 1.6, { weave: Weave.Corduroy }).line(x - 1.4, y - 0.4, x + 1.4, y - 0.4, STEEL, 1.4, 0); }
  }),
  // Selective Hearing.
  deaf: on(BOTTLE, ROSE, (p) => {
    const skin: Rgb = 0xf0c2a0, crease: Rgb = 0xa85f50, ear = S.blob(S.pts(-7, -12.6, 0, -18, 9, -15.4, 13, -7, 11, 2, 6.4, 7.6, 4, 14, -2, 17.8, -7.6, 14.6, -8.6, 5, -9.6, -4));
    p.under(ear).satin(ear, skin, 0.5, 1.45);
    p.back(S.curve(S.pts(-5.4, -8.6, 0.4, -14, 7.4, -11.2, 9, -4.4, 6.4, 1.6, 2.6, 6, 1.4, 11)), crease, 1.9, { shadow: 0 });
    p.satin(S.blob(S.pts(-5.4, -5, 0, -9.4, 5, -5.4, 3, 1.6, -2, 6.4, -6.6, 2)), 0x7c3d40, 0.4, 1.35, { shadow: 0 });
    // A good fit.
    const side = [...S.arc(1, -2.6, 4.2, 4.6, -2.2, 0.9, 10), ...S.arc(-5.4, 1.2, 5.2, 5.6, 0.9, 4.08, 12)], end = S.ellipse(-5.4, 1.2, 5.2, 5.6, 0, 20);
    p.under(side, 1.3, INK).cloth(side, 0xa9713c, 2).cloth(end, 0xe6b878, 2);
    for (const [x, y, a] of [[-7.6, -1.4, 0.4], [-3.6, 0, 1.4], [-6.4, 3.4, 2.2], [-3, 3.8, 0.2]] as const) p.line(x, y, x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5, 0x8a5a2c, 1.3, 0);
  }),
  // Nine-Patch.
  nine: on(PLUM, GOLD, (p) => {
    const T = (q: S.Shape): S.Shape => S.xf(q, { rot: 0.07 });
    p.under(T(S.rect(-14, -14, 28, 28)), 1.4, 0x3a1b38);
    for (let i = 0; i < 9; i++) {
      const cx = ((i % 3) - 1) * 9.3, cy = (Math.floor(i / 3) - 1) * 9.3, q = T(S.rect(cx - 4.55, cy - 4.55, 9.1, 9.1));
      p.cloth(q, i === 4 ? GOLD : i & 1 ? IVORY : SEA, 2.6, { weave: Weave.Linen, pitch: 1.2, ...(i & 1 ? { print: Print.Florets, color2: ROSE, color3: LEAF, scale: 7 } : i !== 4 ? { print: Print.Dots, color2: DUCK, scale: 4.6 } : {}) });
    }
    p.run(T(S.rect(-12.6, -12.6, 25.2, 25.2)), GOLD, 1.1, 2.2, 1.6, true);
    p.stem(T(S.pts(-2.6, -2.6, 2.6, 2.6)), RED, 1.8).stem(T(S.pts(2.6, -2.6, -2.6, 2.6)), RED, 1.8);
  }),
  // Off One Bolt.
  bolt: on(MUSTARD, SEA, (p) => {
    const print = { weave: Weave.Linen, print: Print.Dots, color: 0x3d5f94, color2: IVORY, scale: 6.4 };
    const fall: S.Shape = [-15.6, 0, 11, 1, 11, 13];
    for (let i = 0; i <= 8; i++) fall.push(11 - i * 3.3, (i & 1 ? 16 : 12.8) - i * 0.3);
    const roll = [...S.pts(-14, -14), ...S.pts(11, -11.4), ...S.arc(11, -3.8, 5, 7.6, -Math.PI / 2, Math.PI / 2, 10), ...S.arc(-14, -6.6, 4, 7.4, Math.PI / 2, Math.PI * 1.5, 10)];
    p.under(fall, 1.5, INK).under(roll, 1.5, INK);
    p.cloth(fall, 0x33517f, 2, { ...print, color: 0x33517f }).cloth(roll, print.color, 8, { ...print, lift: 1 });
    p.satin(S.ellipse(11, -3.8, 5, 7.6), IVORY, Math.PI / 2, 1.3).stem(S.ellipse(11, -3.8, 3.4, 5.4), 0x33517f, 1.5, { closed: true, shadow: 0 }).satin(S.ellipse(11, -3.8, 1.5, 2.4), WOOD, 1.57, 1.3);
    p.run(S.pts(-13.6, 10.6, 9.6, 10.4), GOLD, 1.3, 2.4, 1.7);
  }),
  // Travelling Light.
  light: on(TEAL, OAT, (p) => {
    p.band(S.pts(-18.8, 9.4, 15.8, -14.8), 5.4, INK).band(S.pts(-18.2, 9, 15.2, -14.4), 3.2, 0xdca566);
    const bag = S.blob(S.pts(6.4, -8.4, 12.6, -2.6, 15.4, 5, 11.6, 12.6, 3, 13.4, -2.6, 7.4, -0.6, -1.4)), ears = [S.leaf(6.8, -9, 10, 7, -2.7, 0.6), S.leaf(6.8, -9, 10, 7, -0.05, 0.6)];
    for (const q of ears) p.under(q, 1.4, INK);
    p.under(bag, 1.5, INK);
    p.cloth(bag, 0xc8606e, 8, { weave: Weave.Linen, print: Print.Dots, color2: IVORY, scale: 6, lift: 1 });
    for (const q of ears) p.satin(q, 0xe08e94, 0.7, 1.35);
    p.knot(6.6, -8.6, 3.2, 0xb04e5e).stem(S.curve(S.pts(5, -5, 2, 0, 1.6, 5)), 0x8d3a4b, 1.5, { shadow: 0 }).stem(S.curve(S.pts(8.2, -5, 10.6, 0, 10.4, 5)), 0x8d3a4b, 1.5, { shadow: 0 });
  }),
  // Bed by Two.
  early: on(NIGHT, GOLD, (p) => {
    const quilt = S.blob(S.pts(-8, 1, -3, -3.6, 4, -4, 10, -1, 15, 2, 15, 9, 0, 9.6, -13, 9, -13, 4)), mattress = S.rect(-15, 6, 31, 5, 1.5), head = S.rect(-18.6, -8, 4.6, 21.6, 2), foot = S.rect(14.6, -1, 4, 14.6, 2);
    const moon = [...S.arc(8.4, -11.6, 6, 6, -2.1, 2.1, 16), ...S.arc(5.6, -11.6, 5.8, 5.2, 1.46, -1.46, 14)];
    p.under(moon, 1, 0x1c1d3d).cloth(moon, 0xffe39c, 1.6);
    p.under(head, 1.3, INK).under(foot, 1.3, INK).under(quilt, 1.4, INK).under(mattress, 1.3, INK);
    p.satin(S.blob(S.pts(-14, 1, -12, -4, -5, -4, -3, 1, -6, 5, -13, 5)), IVORY, 0.1, 1.35);
    p.cloth(S.ellipse(-8, -2.6, 4, 3.8), 0xf3d9b8, 3).satin(S.blob(S.pts(-12, -4, -9, -9.4, -4.4, -7.4, -4, -3.4, -8, -5)), RED, 0.9, 1.3);
    p.cloth(mattress, OAT, 2);
    p.satin(quilt, (x) => [ROSE, IVORY, DUCK][(((Math.floor((x + 14) / 5) % 3) + 3) % 3)]!, 1.45, 1.45);
    p.cloth(head, WOOD, 2, { weave: Weave.Corduroy }).cloth(foot, WOOD, 2, { weave: Weave.Corduroy });
  }),
  // Ten to Six.
  late: on(DAWN, IVORY, (p) => {
    for (const sd of [-1, 1]) {
      p.line(sd * 7, 13, sd * 10.6, 17.4, INK, 3.4);
      const bell = S.xf(S.arc(0, 0, 6.6, 6.6, Math.PI, TAU, 12), { x: sd * 8.6, y: -9.6, rot: sd * 0.6 });
      p.under(bell, 1.4, INK).satin(bell, GOLD, sd * 0.6, 1.35);
    }
    p.line(0, -14.6, 0, -10, INK, 2).knot(0, -15.6, 2.4, INK);
    const rim = S.ellipse(0, 2.6, 14.4, 14.4, 0, 32), face = S.ellipse(0, 2.6, 10.8, 10.8);
    p.under(rim, 1.3, INK).cloth(rim, SEA, 3, { weave: Weave.Silk, gloss: 1 }).satin(face, IVORY, 0.4, 1.4);
    for (let i = 0; i < 4; i++) { const c = Math.cos(i * 1.571), q = Math.sin(i * 1.571); p.line(c * 7.8, 2.6 + q * 7.8, c * 9.8, 2.6 + q * 9.8, INK, 1.8, 0); }
    p.line(0, 2.6, -7.6, -1.8, INK, 2.1).line(0, 2.6, 0.5, 8, INK, 2.9).bead(0, 2.6, 1.7, GOLD);
  }),
  // Loose Living.
  loose: on(PLUM, DUCK, (p) => {
    const glass = S.pts(-15, -11.6, 15, -11.6, 1.2, 4.4, -1.2, 4.4), drink = S.pts(-11, -7.6, 11, -7.6, 0.6, 3, -0.6, 3);
    p.under(glass, 1.4).under(S.rect(-1.6, 4, 3.2, 12), 1.2).under(S.ellipse(0, 15.4, 8.4, 2.2), 1.2);
    p.cloth(glass, 0xb7c9cf, 1.5, { weave: Weave.Silk, gloss: 1 }).satin(drink, (x) => mix(GOLD, 0xffe3a0, x < -2 ? 0.6 : 0), 0, 1.4);
    p.line(8.6, -18, -4, -0.6, STEEL, 1.8).bead(9.4, -19, 2.2, ROSE);
    p.button(1.4, -7.4, 5.4, LEAF, INK, 2, -0.94);
    p.stem(S.pts(-15, -11.8, 15, -11.8), IVORY, 2).stem(S.pts(-15, -11.8, -0.8, 4.6), IVORY, 1.8).stem(S.pts(15, -11.8, 0.8, 4.6), IVORY, 1.8);
    p.band(S.pts(0, 4, 0, 15), 2.4, IVORY).satin(S.ellipse(0, 15.4, 8.4, 2.2), IVORY, 0, 1.35);
    p.stem(S.curve(S.pts(-12.4, -11.8, -16.8, -8, -13.4, -4, -17, 0, -13.6, 4)), ROSE, 1.8);
  }),
  // Holding On.
  frayed: on(0x86aeb8, GOLD, (p) => {
    const linen: Rgb = 0xffefd2, coat: Rgb = 0x2f2c3a, line: Rgb = 0x1c1a26, T = (q: S.Shape): S.Shape => S.xf(q, { rot: -0.1, s: 0.9, x: -1.4, y: 3.6 });
    const up = T(strip(S.pts(2.4, 5, 9.4, -8), 4.2)), down = T(strip(S.curve(S.pts(-4, 6, -9, 7, -12.4, 10)), 4)), body = T(S.blob(S.pts(-4.4, 3, 3.4, 3, 5.2, 8, 6.2, 11.4, 0, 12.8, -6, 11.4, -5.4, 8))), legs = [[-2.8, -5.4], [2.6, 4.4]].map(([a, b]) => T(strip(S.pts(a!, 10.4, b!, 18.6), 3.6))), head = T(S.ellipse(-3.4, -3.8, 7.8, 7.2)), knot = T(S.ellipse(-9.4, -11.8, 3.8, 3.4)), rim = (x: number): number => -Math.sqrt(424 - x * x);
    // Nine have gone already.
    for (const [x, l, k] of [[-14, 5, 1], [-10, 8, -1], [-5.6, 5, 1], [-1, 8, -1], [3.4, 5, 1], [13, 7, 1], [16.4, 4.4, -1]] as const) p.back(S.curve(S.pts(x, rim(x), x + k, rim(x) + l * 0.5, x - k, rim(x) + l)), IVORY, 1.4, { len: 3 });
    // This is the other one.
    p.back(S.curve(S.pts(7.6, -20.6, 8.2, -14, 7.4, -8, 8.4, -2, 7.4, 4)), RED, 1.7, { len: 3.4 });
    for (const q of [...legs, down, up, body, head, knot]) p.under(q, 1.2, line);
    for (const q of legs) p.cloth(q, 0xb0713f, 1.6);
    p.cloth(down, coat, 1.6).cloth(body, coat, 3).cloth(up, coat, 1.6);
    p.run(T(S.curve(S.pts(-5, 9.8, 0, 11, 5.2, 9.8))), IVORY, 1.1, 1.9, 1.3);
    p.cloth(T(S.ellipse(-12.8, 10.2, 2.5, 2.4)), linen, 1.6).cloth(head, linen, 4);
    p.satin(T(S.blob(S.pts(-11.3, -3, -10.2, -9, -3.6, -11.8, 2.8, -9.4, 4.4, -4, 0.8, -6.6, -3.6, -7.6, -8.2, -6.2))), RED, 1.2, 1.2).satin(knot, 0xe04a3e, 0.5, 1.2);
    p.button(-7.4, 0.9, 2.1, INK, null, 2).button(-1.4, 0.2, 2.4, 0x3d6ea3, IVORY, 4);
    p.back(T(S.curve(S.pts(-4.8, 1.4, -3, 1.8, -1.4, 1.2))), 0x9a3b34, 1, { shadow: 0 });
    const hand = T(S.ellipse(9.6, -8.8, 3.1, 3));
    p.under(hand, 1.1, line).cloth(hand, linen, 2).line(6.4, -4.6, 8, -4.2, 0xc9a77c, 1, 0);
  }),
  // For Dame Agnes.
  trials: on(NAVY, IVORY, (p) => {
    const body = [...S.pts(-12.6, 10, -10, -7), ...S.arc(0, -7, 10, 10.4, Math.PI, TAU, 12), ...S.pts(10, -7, 12.6, 10)], rim = S.rect(-14.6, 9.4, 29.2, 6.2, 3);
    p.under(body, 1.5, INK).under(rim, 1.5, INK);
    p.cloth(body, 0xb4bdca, 8, { weave: Weave.Silk, gloss: 1, lift: 1 }).cloth(rim, 0xd6dde5, 3, { weave: Weave.Silk, gloss: 1 });
    const sash = (x: number): number => 6 - (x + 12) * 0.5;
    for (let j = 0; j < 6; j++) for (let i = -3; i <= 3; i++) {
      const x = (i + (j & 1) * 0.5) * 4, y = -13.6 + j * 3.9;
      if (Math.abs(x) < (j === 0 ? 5 : 8.4 + j * 0.4) && Math.abs(y - sash(x)) > 4.6 && Math.hypot(x - 5.4, y - 3.6) > 5.4) p.bead(x, y, 1.25, 0x667184);
    }
    p.band(S.pts(-11.8, sash(-11.8), 10.4, sash(10.4)), 6.4, INK).band(S.pts(-11.4, sash(-11.4), 10.2, sash(10.2)), 4.4, 0xf0cc68);
    for (let i = 0; i < 6; i++) p.line(-9.6 + i * 3.4, sash(-9.6 + i * 3.4) + 1.6, -10 + i * 3.4, sash(-10 + i * 3.4) - (i & 1 ? 0.4 : 1.4), INK, 1.2, 0);
    p.under(S.ellipse(5.4, 3.6, 4.4, 4.4), 1, INK).button(5.4, 3.6, 4.4, GOLD, null, 4);
  }),
  // Measure Twice.
  onego: on(BOTTLE, OAT, (p) => {
    const tail = S.pts(-3, 7, 16, 7, 16, 15.2, -3, 15.2), coil = S.ellipse(-3.8, 1.4, 14.2, 14.2, 0, 32), tape: Rgb = 0xf2cd6a;
    p.under(tail, 1.4, INK).under(coil, 1.4, INK);
    p.cloth(tail, tape, 1.5, { weave: Weave.Linen, pitch: 1 }).cloth(coil, tape, 3, { weave: Weave.Linen, pitch: 1 });
    p.back(S.curve(S.pts(-0.6, 4.6, -5, 6.4, -9.4, 3, -8.8, -3, -3.6, -6, 2.4, -4, 4.6, 2, 2, 7.6, -3, 9.6)), INK, 1.6, { shadow: 0 }).satin(S.ellipse(-3.8, 1, 2.8, 2.8, 0, 14), p.dark, 0, 1.3);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + 0.16, c = Math.cos(a), q = Math.sin(a), r = i & 1 ? 12 : 10.6; if (a > 0.3 && a < 1.8) continue; p.line(-3.8 + c * r, 1.4 + q * r, -3.8 + c * 13.8, 1.4 + q * 13.8, INK, 1.4, 0); }
    p.back(S.pts(4, 9.6, 5.4, 8.6, 5.4, 13.8), INK, 1.6, { shadow: 0 }).back(S.curve(S.pts(8.8, 9.8, 10.6, 8.4, 12.4, 9.8, 11.4, 11.6, 8.8, 13.8, 13, 13.6)), INK, 1.6, { shadow: 0, len: 2.2 });
    p.cloth(S.rect(15.2, 6.6, 2.6, 9, 0.6), STEEL, 1, { weave: Weave.Silk, gloss: 1 });
  }),
  // A Full Tin.
  tin: on(BRICK, IVORY, (p) => {
    const tin = [...S.pts(-14.6, -1, 14.6, -1, 14.2, 13), ...S.arc(0, 13, 14.2, 3.8, 0, Math.PI, 14)], bow = (y: number, k = 1): S.Shape => S.arc(0, y, 14.4 * k, 3.8, Math.PI, 0, 14);
    const heap = [[-5.4, -12, 5.4, GOLD], [5.8, -11.6, 5.6, IVORY], [-10.6, -4.8, 5, DUCK], [10.8, -4.4, 5, ROSE], [0, -4.4, 6, 0xb4566a]] as const;
    for (const [x, y, r] of heap) p.under(S.ellipse(x, y, r, r, 0, 18), 1.3, INK);
    p.under(tin, 1.5, INK).under(S.ellipse(0, -0.6, 15.4, 3.4), 1.2, INK);
    heap.forEach(([x, y, r, c], i) => p.button(x, y, r, c, INK, i & 1 ? 2 : 4, 0.4 + i));
    p.cloth(tin, SEA, 5, { weave: Weave.Silk, gloss: 1 });
    p.cloth([...bow(3.4), ...S.arc(0, 9, 14.2, 3.8, 0, Math.PI, 14)], IVORY, 1, { weave: Weave.Linen, print: Print.Stripes, color2: ROSE, color3: IVORY, scale: 5.2, angle: Math.PI / 2 });
    p.cloth(strip(bow(-0.6, 1.06), 3), DUCK, 1.4, { weave: Weave.Silk, gloss: 1 });
  }),
  // Things Worth Keeping. Over the back of the chair, where it lives.
  squares: on(SAGE, 0x713f66, (p) => {
    // The chair stands cornerwise: `at` goes along the back of it, and down.
    const at = (u: number, v: number): [number, number] => [-6.4 + u * 19.6, -16.6 + u * 3.6 + v], fwd = (q: [number, number]): [number, number] => [q[0] - 8.6, q[1] + 5.6];
    const r1 = at(0, 18), r2 = at(1, 18), f1 = fwd(r1), f2 = fwd(r2), seat = [...r1, ...r2, ...f2, ...f1], legs = [[f1, 9.6], [f2, 9.6], [r2, 11]] as const, leg = (q: readonly [number, number], l: number): S.Shape => S.pts(q[0] - 1.7, q[1], q[0] + 1.7, q[1], q[0] + 1.3, q[1] + l, q[0] - 1.3, q[1] + l), wood = { weave: Weave.Corduroy, pitch: 1.1 };
    for (const [q, l] of legs) p.under(leg(q, l), 1.2, INK);
    for (const u of [0.02, 0.98]) p.under(S.ellipse(...at(u, -2), 2, 2, 0, 12), 1.1, INK);
    for (const [q, l] of legs) p.cloth(leg(q, l), 0xc98f52, 1.2, wood);
    p.under(seat, 1.5, INK).cloth(seat, 0xdba765, 2, wood);
    for (const u of [0.02, 0.98]) p.bead(...at(u, -2), 2, 0xc98f52);
    // Over the back of it, where it lives.
    const quilt: S.Shape = [...at(-0.06, -0.6), ...at(1.06, -0.6), ...at(1.06, 18.6)];
    for (let i = 5; i >= 0; i--) quilt.push(...at(1.06 - ((6 - i) * 1.12) / 6, 18.6 + (i & 1 ? 1.4 : 0)));
    p.under(quilt, 1.4, INK);
    const c = [ROSE, IVORY, SEA, IVORY, GOLD, 0xb4566a, 0x4f6a9c, IVORY, ROSE];
    for (let i = 0; i < 9; i++) {
      const u = -0.06 + (i % 3) * 0.3733, v = -0.6 + Math.floor(i / 3) * 6.5;
      p.cloth([...at(u + 0.012, v + 0.2), ...at(u + 0.361, v + 0.2), ...at(u + 0.361, v + 6.3), ...at(u + 0.18, v + (i > 5 ? 7.4 : 6.3)), ...at(u + 0.012, v + 6.3)], c[i]!, 2.2, { weave: Weave.Linen });
    }
    for (const v of [5.9, 12.4]) p.run([...at(-0.04, v), ...at(1.04, v)], IVORY, 1, 1.9, 1.5);
    for (const u of [0.313, 0.687]) p.run([...at(u, 0), ...at(u, 18.4)], IVORY, 1, 1.9, 1.5);
  }),
  // Good Neighbour. The kettle has just this minute boiled.
  neighbour: on(TEAL, GOLD, (p) => {
    const pot = S.blob(S.pts(-9, -5, 0, -7.4, 9, -5, 12.6, 3, 10, 11, 0, 13.4, -10, 11, -12.6, 3)), spout = strip(S.curve(S.pts(-9, 7, -14, 4, -15, -2, -17.6, -4.6)), (t) => 5.6 - t * 2.4), handle = strip(S.curve(S.pts(9, -3, 16, -5, 18.4, 1, 15.4, 7, 10, 8.4)), 3), foot = S.ellipse(0, 13.4, 8, 2.8);
    p.under(spout, 1.4, INK).under(handle, 1.4, INK).cloth(spout, IVORY, 2.4).cloth(handle, IVORY, 1.6);
    p.under(foot, 1.4, INK).satin(foot, IVORY, 0, 1.35);
    p.under(pot, 1.5, INK).satin(pot, (_x, y) => (Math.floor((y + 8) / 4.2) % 2 ? IVORY : 0xd9776f), 0.04, 1.45);
    p.knot(0, -9.8, 4.6, INK).knot(0, -10, 3.8, GOLD);
    p.back(S.curve(S.pts(-17, -8, -14, -10.4, -16, -12.8, -12.6, -15.8)), IVORY, 1.7, { len: 2.4 }).back(S.curve(S.pts(-11.4, -9.6, -8.6, -12, -10.4, -14.4, -6.6, -18)), IVORY, 1.7, { len: 2.4 });
  }),
  // She Allows It.
  cat: on(0x55838a, IVORY, (p) => {
    const head = S.blob(S.pts(-14, -2, -8, -7, 0, -7.6, 8, -7, 14, -2, 15, 6, 10, 13, 0, 15.4, -10, 13, -15, 6)), ear = S.pts(-14.6, 0, -13.6, -16, -3.4, -7.4);
    for (const q of both(ear)) p.under(q, 1.4, INK);
    p.under(head, 1.5, INK);
    for (const q of both(ear)) p.satin(q, 0x8d7b69, 1.1, 1.35);
    p.satin(head, (x, y) => (Math.abs(x) > 9.4 && Math.floor((y - Math.abs(x) * 0.5 + 40) / 3) % 2 ? 0x6b5a4e : 0xc4b096), 0.1, 1.8);
    for (const x of [-3.4, 0, 3.4]) p.line(x, -7, x * 0.7, -2.4, 0x6b5a4e, 1.9, 0);
    p.satin(S.ellipse(0, 9.6, 6.6, 4.6), IVORY, 0, 1.35);
    for (const sd of [-1, 1]) p.satin(S.arc(sd * 6.4, 1.8, 3.8, 3.8, 0, Math.PI, 12), 0xe6c04e, 0, 1.4).bead(sd * 6.4 + 0.9, 3.2, 1.5, INK).line(sd * 2.2, 2, sd * 10.6, 1, INK, 2.1);
    p.satin(S.pts(-2.4, 6, 2.4, 6, 0, 8.6), ROSE, 0, 1.3).stem(S.curve(S.pts(-3, 11.4, -1.6, 10.6, 0, 9, 1.6, 10.6, 3, 11.4)), INK, 1.4, { shadow: 0 });
  }),
  // Regular Delivery.
  post: on(0x3a6455, GOLD, (p) => {
    const T = (q: S.Shape): S.Shape => S.xf(q, { rot: -0.1 }), env = T(S.rect(-17, -10.6, 34, 21.6, 1.4)), stamp = T(S.rect(5, -7.6, 8.4, 9.8, 0.6));
    p.under(env, 1.5, INK).cloth(env, IVORY, 2, { weave: Weave.Linen, pitch: 1.2 });
    p.band(T(S.rect(-15.4, -9, 30.8, 18.4)), 2.6, (x, y) => [0xc8606e, IVORY, 0x4f6fa3, IVORY][((Math.floor((x - y + 60) / 2.6) % 4) + 4) % 4]!, 1.35, { closed: true, shadow: 0.1 });
    // It only goes at night.
    p.under(stamp, 0.9, INK).cloth(stamp, 0x3a4a82, 1.2).cloth(T([...S.arc(9.2, -2.8, 3.4, 3.4, -2.1, 2.1, 12), ...S.arc(7.6, -2.8, 3.3, 2.95, 1.46, -1.46, 10)]), 0xffe39c, 0.8);
    // Five days running, so that is the address.
    for (let i = 0; i < 4; i++) p.line(...(T([-11 + i * 3.4, -3.4]) as [number, number]), ...(T([-11.4 + i * 3.4, 6]) as [number, number]), 0x33507f, 1.8, 0);
    p.line(...(T([-13, 4.4]) as [number, number]), ...(T([1.4, -2]) as [number, number]), 0x33507f, 1.8, 0);
  }),
  // Still Up.
  sleepless: on(NIGHT, DUCK, (p) => {
    const owl = S.blob(S.pts(-12, -12.6, -6, -10.4, 0, -10.6, 6, -10.4, 12, -12.6, 12.6, -2, 11, 8, 6, 13.6, -6, 13.6, -11, 8, -12.6, -2));
    p.under(owl, 1.5, 0x191a35).satin(owl, (_x, _y, r) => shade(0xb58a5c, (r - 0.5) * 0.06), 0.1, 1.45);
    p.satin(S.blob(S.pts(-6, 2, 0, 0.6, 6, 2, 5.6, 9, 0, 12.6, -5.6, 9)), OAT, 0, 1.4);
    for (const q of both(S.leaf(-10.6, 0, 13, 7, 1.35, 0.4))) p.satin(q, 0x7d5a3c, 1.1, 1.35);
    p.button(-5.8, -4.4, 6, IVORY, null, 2).button(5.8, -4.4, 6, IVORY, null, 2).bead(-5.4, -4.2, 3, INK).bead(6, -4.2, 3, 0x3d6ea3);
    p.satin(S.pts(-2, -2, 2, -2, 0, 3), GOLD, 0, 1.3);
    // There was nowhere else to sit.
    const needle = S.pts(-17.4, 15, -13, 13.2, 12.4, 12.4, 15.2, 12.8, 16.4, 14.3, 15.2, 15.8, 12.4, 16, -13, 15.6);
    p.under(needle, 1, 0x191a35).cloth(needle, 0xe3e9f0, 1.6, { weave: Weave.Silk, gloss: 1, lift: 1 }).line(10.8, 14.2, 14.2, 14.2, 0x191a35, 1.3, 0);
    for (const x of [-4.4, -1.8, 1.8, 4.4]) p.line(x, 12.2, x, 16.2, GOLD, 1.8);
  }),
  // It's Only Me.
  end: on(0xe0b458, RED, (p) => {
    const black: Rgb = 0x2c2429, shiny = { weave: Weave.Silk, gloss: 1, lift: 1, shadow: 0.4 };
    const base = S.blob(S.pts(-8.4, -5, 8.4, -5, 12, 4, 16.4, 14, 0, 15.6, -16.4, 14, -12, 4)), cradle = S.pts(-8.6, -8, -5.4, -8, -4.6, -5, 4.6, -5, 5.4, -8, 8.6, -8, 8.6, -2, -8.6, -2), grip = strip(S.curve(S.pts(-15, -10.6, -8, -15, 0, -16.4, 8, -15, 15, -10.6)), 5.4);
    // The cord is the workroom thread. It always was.
    p.stem(S.curve(S.pts(14.6, -7, 18.8, -3.4, 16, 0, 19.6, 3.4, 17, 7, 19, 10.4, 14, 12.6)), RED, 2);
    p.cloth(cradle, black, 2, shiny).cloth(base, black, 7, shiny).cloth(grip, black, 3, shiny);
    for (const sd of [-1, 1]) p.cloth(S.xf(S.rect(-5, -3, 10, 6.4, 2.4), { x: sd * 13.6, y: -8.2, rot: sd * 0.5 }), black, 3, shiny);
    p.back(S.curve(S.pts(-10, -14.4, 0, -17.2, 10, -14.4)), 0xa79a9f, 1.1, { shadow: 0 }).back(S.curve(S.pts(-10.4, -1, -12.4, 5, -14.4, 11)), 0xa79a9f, 1.1, { shadow: 0 });
    p.under(S.ellipse(0, 5, 7.4, 7.4), 1, 0x8d8a94).satin(S.ellipse(0, 5, 7.4, 7.4), IVORY, 0.4, 1.35);
    for (let i = 0; i < 9; i++) p.bead(Math.cos(i * 0.62 - 0.9) * 5, 5 + Math.sin(i * 0.62 - 0.9) * 5, 1.15, black);
    p.bead(0, 5, 2.1, GOLD);
  }),
};

/** One picture for every badge, drawn to about 36 across. */
export const BADGE_PICTURES: Record<string, Icon> = Object.fromEntries(Object.entries(SET).map(([id, b]) => [id, ((e, x, y, s) => b.draw(new Pen(e, x, y, s, shade(b.felt, -0.17)))) satisfies Icon]));
/** The felt each is sewn on, and the thread round its edge. */
export const BADGE_CLOTH: Record<string, { felt: Rgb; edge: Rgb }> = Object.fromEntries(Object.entries(SET).map(([id, b]) => [id, { felt: b.felt, edge: b.edge }]));
