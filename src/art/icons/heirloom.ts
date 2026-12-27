// The heirlooms' icons. Twelve real things, each with its own story in it somewhere, and each in a ring of gold stitches that no
// other patch has: that is how you spot one from across the quilt.
// A square lends its icon whatever cloth it is made of, and menus lay it straight on the cloth, so nothing here may lean on the
// colour behind it. Everything stands on a dark edge of its own.
import type { Icon } from '../../view/mapview.ts';
import { type Emb, type FabricOpts, type Paint, type StitchOpts, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';

const INK: Rgb = 0x2a1b28, IVORY: Rgb = 0xf9f0dc, LINEN: Rgb = 0xf3e3c6, GOLD: Rgb = 0xe9b44c, RED: Rgb = 0xd2332e, STEEL: Rgb = 0xdde5ee, WOOD: Rgb = 0xc48a50;

/** Draws in the icon's own units: 23 is about the edge of the object, 30 is where the ring goes. */
class Pen {
  constructor(readonly e: Emb, private readonly x: number, private readonly y: number, readonly s: number) {}
  T(p: S.Shape): S.Shape {
    return S.xf(p, { x: this.x, y: this.y, s: this.s });
  }
  private o(w: number, o: StitchOpts = {}): StitchOpts {
    return { shadow: 0.35, ...o, w: w * this.s, len: o.len === undefined ? undefined : o.len * this.s, spacing: o.spacing === undefined ? undefined : o.spacing * this.s };
  }
  /** Dark felt under a shape, a little larger than it. */
  edge(p: S.Shape, by = 1.8): this {
    this.e.fabric(this.T(S.offset(p, by)), { color: INK, weave: Weave.Felt, puff: 2.4 * this.s, lift: 0.5, shadow: 0.6 });
    return this;
  }
  cloth(p: S.Shape, color: Rgb, puff = 5, o: Partial<FabricOpts> = {}): this {
    this.e.fabric(this.T(p), { color, weave: Weave.Felt, lift: 0.95, shadow: 0.3, ...o, puff: puff * this.s, pitch: (o.pitch ?? 2) * this.s });
    return this;
  }
  satin(p: S.Shape, c: Paint, ang = 0, w = 1.8, o: StitchOpts = {}): this {
    this.e.satin(this.T(p), c, ang, this.o(w, { len: 60, ...o }));
    return this;
  }
  /** Rope: seams, cords, outlines. */
  stem(p: S.Shape, c: Paint, w: number, o: StitchOpts & { closed?: boolean } = {}): this {
    this.e.stem(this.T(p), c, { ...this.o(w, o), closed: o.closed });
    return this;
  }
  /** A flat ribbon laid along a path. */
  band(p: S.Shape, width: number, c: Paint, w = 1.8, o: StitchOpts & { closed?: boolean; slant?: number } = {}): this {
    this.e.satinPath(this.T(p), width * this.s, c, { slant: 0, jitter: 0.06, ...this.o(w, o), closed: o.closed });
    return this;
  }
  run(p: S.Shape, c: Paint, w: number, len: number, gap: number, closed = false): this {
    this.e.run(this.T(p), c, { w: w * this.s, len: len * this.s, gap: gap * this.s, closed, shadow: 0.35 });
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Paint, w: number, shadow = 0.35): this {
    const { x, y, s } = this;
    this.e.line(x + x0 * s, y + y0 * s, x + x1 * s, y + y1 * s, c, { w: w * s, shadow });
    return this;
  }
  bead(x: number, y: number, r: number, c: Rgb): this {
    this.e.bead(this.x + x * this.s, this.y + y * this.s, r * this.s, c);
    return this;
  }
  button(x: number, y: number, r: number, c: Rgb, thread: Rgb | null = IVORY, holes = 2, rot = 0.5): this {
    this.e.button(this.x + x * this.s, this.y + y * this.s, r * this.s, c, holes, rot, thread);
    return this;
  }
  knot(x: number, y: number, r: number, c: Rgb): this {
    this.e.knot(this.x + x * this.s, this.y + y * this.s, r * this.s, c);
    return this;
  }
}

/** A stuffed limb along a path, as wide as you say at each point. */
const limb = (path: S.Shape, width: (t: number) => number): S.Shape => {
  const c = S.resample(path, 2.2), n = c.length, a: S.Shape = [], b: S.Shape = [];
  c.forEach((p, i) => {
    const h = width(i / (n - 1)) / 2;
    a.push(p.x - p.ty * h, p.y + p.tx * h);
    b.unshift(p.x + p.ty * h, p.y - p.tx * h);
  });
  return [...a, ...b];
};
const both = (p: S.Shape): S.Shape[] => [p, S.mirrorX(p)];

const icon = (f: (p: Pen) => void): Icon => (e, x, y, s) => {
  const p = new Pen(e, x, y, s);
  p.run(S.ellipse(0, 0, 30.4, 30.4, 0, 48), GOLD, 1.9, 4.6, 3.4, true);
  f(p);
};

export const HEIRLOOM_ICONS: Record<string, Icon> = {
  // Standing still, more or less, while somebody sees to his knee.
  'prince-tights': icon((p) => {
    const HOSE = 0xaed6e4, legs = [
      limb(S.curve(S.pts(-6.4, -5, -7.6, 6, -7, 17, -9.4, 20.6, -16, 21.8)), (t) => (t < 0.72 ? 9.8 - t * 6.4 : 4.6 - (t - 0.72) * 5)),
      limb(S.curve(S.pts(6.4, -5, 12.4, 5, 8.6, 15, 9.8, 20, 13.6, 24)), (t) => (t < 0.72 ? 9.8 - t * 6.4 : 4.6 - (t - 0.72) * 6)),
    ];
    const puffs = both(S.xf(S.ellipse(0, 0, 10.6, 9), { x: -8.4, y: -9, rot: -0.25 })), waist = S.rect(-10, -21.5, 20, 6, 2);
    for (const q of [...legs, ...puffs, waist]) p.edge(q);
    for (const q of legs) p.cloth(q, HOSE, 4, { weave: Weave.Silk, gloss: 0.4 });
    for (const q of puffs) p.cloth(q, 0xd99a3f, 8, { weave: Weave.Velvet });
    for (const k of [-1, 1]) for (const [x, r] of [[3.4, 0.2], [8.6, 0], [13.8, -0.3]] as const) p.satin(S.xf(S.leaf(0, -7, 14, 4.4, Math.PI / 2), { x: k * x, y: -9, rot: k * r }), IVORY, 0, 1.7);
    p.cloth(waist, IVORY, 3, { weave: Weave.Silk }).bead(0, -18.5, 2.3, GOLD);
    // the darn, and the needle still in it
    p.satin(S.rect(-10.6, 4.4, 7, 7, 1), 0xd99a3f, 0, 1.6).line(-9.4, 4.8, -9.4, 11, IVORY, 1.3).line(-7.1, 4.8, -7.1, 11, IVORY, 1.3).line(-4.8, 4.8, -4.8, 11, IVORY, 1.3);
    p.line(-21.5, 1.5, -9.6, 7.6, INK, 3.6).line(-21, 1.8, -9.8, 7.4, STEEL, 1.8).stem(S.curve(S.pts(-21, 1.8, -25, 5, -21, 9.6, -24, 13)), RED, 1.4);
  }),

  // The only thing Linnet ever brought back from a regatta.
  'second-prize': icon((p) => {
    const BLUE = 0x5f95c8, tails = [S.pts(-11, 6, -1.4, 9, -6.4, 25.4, -9.8, 20.6, -15.6, 23.4), S.pts(11, 6, 1.4, 9, 6.4, 25.4, 9.8, 20.6, 15.6, 23.4)], round = S.ellipse(0, -4.6, 18.4, 18.4, 0, 36);
    for (const q of tails) p.edge(q, 1.6).satin(q, (_x, _y, r) => shade(BLUE, r * 0.06 - 0.07), 0.12, 2);
    p.edge(round);
    let i = 0;
    p.band(S.ellipse(0, -4.6, 14.4, 14.4, 0, 48), 9.2, () => (i++ % 3 === 0 ? 0x3f6fa3 : i % 3 === 1 ? 0x9cc4e4 : BLUE), 2.7, { closed: true, slant: 0.5 });
    p.edge(S.ellipse(0, -4.6, 10.4, 10.4), 0.9).cloth(S.ellipse(0, -4.6, 10.4, 10.4), IVORY, 4, { weave: Weave.Silk });
    p.stem(S.ellipse(0, -4.6, 10.2, 10.2, 0, 40), GOLD, 2, { closed: true });
    p.band(S.curve(S.pts(-4.4, -7.2, -3, -10.6, 0.6, -11.6, 4, -9.6, 3.4, -6, -4.8, 1.4)), 2.7, INK, 1.5).band(S.pts(-5, 1.4, 5.2, 1.4), 2.7, INK, 1.5);
  }),

  // Ices, programmes, and mind the step.
  'torch-pocket': icon((p) => {
    const CLOTH = 0xa95a76, pocket = S.pts(-20, -1, 12, -1, 12, 13, 6, 20, -4, 23.4, -14, 20, -20, 13), a = 0.68, turn = (q: S.Shape): S.Shape => S.xf(q, { rot: a, x: 1.6, y: -4 });
    const barrel = turn(S.rect(-4.4, -8, 8.8, 22, 1.6)), head = turn(S.pts(-4.6, -7, 4.6, -7, 8, -13.6, 8, -17, -8, -17, -8, -13.6)), lens = turn(S.ellipse(0, -17.4, 7.4, 2.8));
    // the beam goes first, and everything else stands in front of it
    const ray = (k: number, l0: number, l1: number): void => {
      const d = a - Math.PI / 2 + k, q = turn(S.pts(0, -17.4));
      p.line(q[0]! + Math.cos(d) * l0, q[1]! + Math.sin(d) * l0, q[0]! + Math.cos(d) * l1, q[1]! + Math.sin(d) * l1, 0xffeeb4, 2.9, 0.5);
    };
    for (const [k, l] of [[-0.86, 11.5], [-0.43, 13], [0, 13.6], [0.43, 13], [0.86, 11.5]] as const) ray(k, 6 - Math.abs(k) * 0.6, l);
    p.edge(barrel).edge(head).edge(lens, 1.4);
    p.satin(barrel, (x) => shade(0x9aa6b8, x * 0 - 0.02), a + Math.PI / 2, 2).satin(head, 0xc3ccd9, a, 2).cloth(lens, 0xffefb0, 3, { weave: Weave.Silk, gloss: 1 });
    p.line(...(turn(S.pts(-2.4, -5.6, -2.4, 2)) as [number, number, number, number]), 0xe9f0f7, 1.5, 0);
    p.edge(pocket).cloth(pocket, CLOTH, 6, { weave: Weave.Velvet });
    p.run(S.pts(-17.4, 5, -17.4, 12, -12.6, 17.8, -4, 20.6, 4.6, 17.8, 9.4, 12, 9.4, 5), shade(CLOTH, 0.18), 1.5, 3, 2);
    p.edge(S.rect(-21, -3.6, 34, 6.8, 1.6), 1.2).band(S.pts(-20.6, -0.2, 12.6, -0.2), 6.4, (_x, _y, r) => mix(GOLD, 0xfbd98a, r * 0.6), 2, { slant: 0.45 });
    p.button(-4, 9.6, 4.4, GOLD, INK, 4);
  }),

  // Fits like a glove. He will be back on Thursday.
  'fifth-fitting': icon((p) => {
    const PLUM = 0x93538c, LAPEL = 0xecc3b4, gown = S.blob(S.pts(-8.6, -20, 0, -18, 8.6, -20, 11.4, -8, 12, 4, 16.4, 23, 0, 24.4, -16.4, 23, -12, 4, -11.4, -8), 5);
    const arms = both(limb(S.curve(S.pts(-8, -16, -15.6, -9, -19.4, 3)), (t) => 9 + t * 3.4));
    for (const q of [...arms, gown]) p.edge(q);
    for (const q of arms) p.cloth(q, PLUM, 5, { weave: Weave.Velvet });
    for (const k of [-1, 1]) p.band(S.pts(k * 13.2, 2, k * 25, 5), 4.4, LAPEL, 1.8);
    p.cloth(gown, PLUM, 8, { weave: Weave.Velvet });
    p.band(S.curve(S.pts(6, -20.6, 6.6, -12, -1.4, -0.6)), 5.6, shade(LAPEL, -0.08), 1.9).band(S.curve(S.pts(-6, -20.6, -6.6, -12, 1.6, 0.2)), 5.6, LAPEL, 1.9);
    p.band(S.pts(-12.6, 1.8, 12.6, 1.8), 4.4, INK, 2, { shadow: 0 }).band(S.pts(-12.2, 1.6, 12.2, 1.6), 3.2, GOLD, 1.7, { slant: 0.8 }).knot(1, 1.8, 2.9, GOLD);
    // in tailor's chalk: four, and one across
    for (const x of [-7.6, -3, 1.6, 6.2]) p.line(x, 8.4, x - 0.6, 19.4, 0xffffff, 2.1, 0.5);
    p.line(-11, 18.4, 10.2, 9.4, 0xffffff, 2.1, 0.7);
  }),

  // Allow forty minutes, and somebody with small fingers.
  'fifty-four-loops': icon((p) => {
    const skirt = S.blob(S.pts(-5.6, -3, 5.6, -3, 12, 7, 21, 21, 11, 24, 0, 24.6, -11, 24, -21, 21, -12, 7), 5), bodice = S.pts(-9.6, -18.4, -5, -19.6, 0, -13, 5, -19.6, 9.6, -18.4, 7.4, -9, 5.6, -1, -5.6, -1, -7.4, -9), puffs = both(S.xf(S.ellipse(0, 0, 5.4, 6), { x: -11.6, y: -14.6, rot: 0.4 }));
    for (const q of [skirt, ...puffs, bodice]) p.edge(q);
    p.cloth(skirt, IVORY, 9, { weave: Weave.Silk, gloss: 0.4 });
    for (const [x0, x1] of [[-4.6, -14.4], [-3.8, -8.6], [3.8, 8.6], [4.6, 14.4]] as const) p.stem(S.curve(S.pts(x0, 1, (x0 + x1) / 2, 11, x1, 21.6)), 0xd3bfa4, 1.6, { shadow: 0.1 });
    for (const q of puffs) p.cloth(q, IVORY, 4, { weave: Weave.Silk });
    p.cloth(bodice, IVORY, 4, { weave: Weave.Silk });
    // down the back
    const strip = S.pts(-3.3, -13.6, 0, -11.4, 3.3, -13.6, 3.6, 23, -3.6, 23);
    p.satin(strip, 0x8f7aa6, 0, 2);
    for (let i = 0; i < 8; i++) {
      const y = -8.8 + i * 4.2;
      p.stem(S.arc(0.6, y, 4.6, 1.7, -1.5, 1.5, 4), IVORY, 1.2, { shadow: 0.3 }).bead(-0.8, y, 1.95, 0xfffaf0);
    }
  }),

  // Do not hug her suddenly.
  'nells-pinny': icon((p) => {
    const SAGE = 0x7fae9f, bib = S.pts(-12.4, -17, 12.4, -17, 13.4, 2, -13.4, 2), skirt = S.blob(S.pts(-13, 3, 13, 3, 19.6, 10, 21.4, 21, 10, 23.4, 0, 24, -10, 23.4, -21.4, 21, -19.6, 10), 4);
    p.stem(S.curve(S.pts(-11, -16, -10, -24.4, 0, -26.6, 10, -24.4, 11, -16)), INK, 5.4, { shadow: 0.4 }).stem(S.curve(S.pts(-11, -16, -10, -24.4, 0, -26.6, 10, -24.4, 11, -16)), IVORY, 2.6);
    // frills
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) p.edge(S.ellipse(k * (13.6 + i * 0.3), -14 + i * 4.8, 3.8, 3.2), 1.4).satin(S.ellipse(k * (13.6 + i * 0.3), -14 + i * 4.8, 3.8, 3.2), IVORY, 0, 1.8);
    p.edge(skirt).edge(bib, 1.2).cloth(skirt, SAGE, 7, { weave: Weave.Linen }).cloth(bib, SAGE, 4, { weave: Weave.Linen });
    p.run(S.curve(S.pts(-17.6, 19.4, 0, 21.4, 17.6, 19.4)), IVORY, 1.7, 3.6, 2.2);
    p.band(S.pts(-14.6, 2.4, 14.6, 2.4), 4.6, IVORY, 1.9);
    const pin = (x: number, y: number, r: number, c: Rgb): void => {
      const dx = Math.sin(r) * 5.6, dy = -Math.cos(r) * 5.6;
      p.line(x - dx, y - dy, x + dx, y + dy, INK, 3, 0.5).line(x - dx, y - dy, x + dx, y + dy, 0xffffff, 1.6, 0).bead(x + dx, y + dy, 2.7, c);
    };
    pin(-8.4, -8.4, -0.16, GOLD);
    pin(-2.8, -7.6, 0.06, 0xf2a9a0);
    pin(2.8, -8.4, -0.08, IVORY);
    pin(8.4, -7.6, 0.18, GOLD);
    pin(-11.4, 13.4, 0.5, IVORY);
    pin(-0.6, 13.4, -0.35, GOLD);
    pin(10.6, 13, 0.4, 0xf2a9a0);
  }),

  // Act Three, Scene Three. She caught him, too.
  'exit-pursued': icon((p) => {
    const FUR = 0xa06a3c, LIGHT = 0xe4bd86, head = S.blob(S.pts(0, -19.6, 10.4, -17.4, 17.4, -8, 17.4, 2, 12, 10.6, 0, 14, -12, 10.6, -17.4, 2, -17.4, -8, -10.4, -17.4), 5), ears = both(S.ellipse(-13.6, -16.6, 6.4, 6.4));
    // an actor's ruff, which he would not take off
    p.edge(limb(S.arc(0, 6, 17.6, 12.4, -0.1, Math.PI + 0.1, 24), () => 11));
    let i = 0;
    p.band(S.arc(0, 6, 17.6, 12.4, -0.1, Math.PI + 0.1, 24), 11, () => (i++ % 2 ? IVORY : 0xcbbba4), 2.6, { slant: 0.35 });
    for (const q of ears) p.edge(q).cloth(q, FUR, 5);
    for (const k of [-1, 1]) p.satin(S.ellipse(k * 13.4, -16, 3.4, 3.4), LIGHT, 0, 1.8);
    p.edge(head).cloth(head, FUR, 12);
    const rim = S.resample(head, 6.4, true);
    for (const q of rim) p.line(q.x * 0.93, q.y * 0.93 - 0.2, q.x * 1.06, q.y * 1.06 - 0.2, shade(FUR, 0.07), 2, 0.2);
    p.cloth(S.ellipse(0, 3.4, 10, 8.4), LIGHT, 6, { shadow: 0.5 });
    // all the teeth he was issued with
    p.satin(S.blob(S.pts(-6.4, 4.4, 0, 5.6, 6.4, 4.4, 4.6, 9.4, 0, 11, -4.6, 9.4)), INK, 0, 1.7);
    for (const k of [-1, 1]) p.satin(S.pts(k * 5.4, 4.6, k * 1.8, 5.4, k * 3.4, 9.2), 0xffffff, 0, 1.5);
    p.satin(S.ellipse(0, -1.6, 4.6, 3), INK, 0, 1.7).line(-1.8, -2.6, 0.4, -2.8, 0xffffff, 1.2, 0);
    for (const k of [-1, 1]) p.button(k * 7.4, -7.4, 3.7, INK, IVORY).line(k * 3.6, -13, k * 10.6, -12 - 1.4, INK, 2.2);
  }),

  // It was dry by the evening. It was never quite the same shape.
  'left-on-the-line': icon((p) => {
    const BLUE = 0x6fa6d2, ICE = 0xeaf8ff, body = S.rect(-10.6, -14.4, 21.2, 30, 2), arms = [S.rect(-25, -14.4, 17, 10, 2), S.rect(8, -14.4, 17, 10, 2)];
    p.stem(S.pts(-29, -15.6, 29, -15.6), INK, 4.4).stem(S.pts(-29, -15.6, 29, -15.6), IVORY, 2);
    const spike = (x: number, y: number, l: number, w: number): void => void p.edge(S.pts(x - w, y, x + w, y, x + 0.4, y + l), 1.3).satin(S.pts(x - w, y, x + w, y, x + 0.4, y + l), (_x, _y, r) => mix(ICE, 0xb9e0f5, r * 0.5), 0, 1.6);
    for (const [x, y, l, w] of [[-21.6, -5.4, 11, 2], [-16, -5.4, 7, 1.8], [16.4, -5.4, 8, 1.8], [21.8, -5.4, 12, 2], [-6.8, 14.4, 8, 2], [0.2, 14.4, 10.6, 2.2], [6.8, 14.4, 7, 2]] as const) spike(x, y, l, w);
    for (const q of [...arms, body]) p.edge(q);
    for (const q of arms) p.cloth(q, BLUE, 4, { weave: Weave.Knit });
    for (const k of [-1, 1]) p.band(S.pts(k * 23.2, -14, k * 23.2, -4.8), 4, shade(BLUE, 0.16), 1.8);
    p.cloth(body, BLUE, 6, { weave: Weave.Knit }).band(S.pts(-10.2, 13.6, 10.2, 13.6), 4.4, shade(BLUE, 0.16), 1.9);
    p.satin(S.pts(-5, -14.8, 5, -14.8, 0, -6), INK, 0, 1.7).stem(S.pts(0, -6, 0, 15), shade(BLUE, -0.22), 1.8, { shadow: 0 });
    for (const y of [-3, 3.4, 9.8]) p.button(0, y, 2.4, IVORY, null);
    // frost on the shoulders
    for (const [x0, x1] of [[-23, -7], [7, 23]] as const) p.run(S.pts(x0, -12.6, x1, -12.6), 0xffffff, 1.9, 3.2, 1.4);
    for (const x of [-17.4, 17.4]) p.edge(S.rect(x - 1.8, -22, 3.6, 11, 1), 1.3).satin(S.rect(x - 1.8, -22, 3.6, 11, 1), WOOD, 0, 1.7);
  }),

  // Four inches short, for thirty-five years. Somebody is standing behind it.
  'landing-curtain': icon((p) => {
    const cloth = S.pts(-19.6, -17, 19.6, -17, 20.4, 10, 15, 12.6, 10, 9.8, 5, 12.6, 0, 9.8, -5, 12.6, -10, 9.8, -15, 12.6, -20.4, 10);
    // stockings and boots
    for (const k of [-1, 1]) {
      const leg = S.rect(k * 5.6 - 2.5, 8, 5, 11, 1), boot = S.blob(S.pts(k * 2.6, 17, k * 8.2, 17, k * 9, 20, k * 13.2, 21, k * 13, 24, k * 2.6, 24));
      p.edge(leg, 1.5).edge(boot, 1.5);
      let i = 0;
      p.satin(leg, () => ([IVORY, 0xd9a032] as const)[(i++ >> 1) % 2]!, 0, 1.6).cloth(boot, 0x7a5140, 3, { weave: Weave.Leather, gloss: 0.6 });
    }
    p.edge(cloth).cloth(cloth, LINEN, 4, { weave: Weave.Linen });
    for (const x of [-14.8, -9.9, -5, 0, 5, 9.9, 14.8]) p.stem(S.pts(x, -14, x * 1.02, x % 9.9 === 0 ? 8.6 : 11), x % 9.9 === 0 ? 0xb99e76 : 0xfffaf0, x % 9.9 === 0 ? 2.2 : 1.5, { shadow: 0.1, len: 7 });
    // where the rest of it was cut off, and one thread nobody has seen to
    p.run(S.pts(-18.6, 6.4, 18.6, 6.4), 0x9b7d55, 1.6, 3.2, 2.2).stem(S.curve(S.pts(19.6, 9.6, 23.4, 12, 20.4, 15.6, 23, 19)), RED, 1.6);
    p.stem(S.pts(-23.4, -20, 23.4, -20), INK, 6.6).band(S.pts(-23.4, -20, 23.4, -20), 3.8, (_x, _y, r) => mix(GOLD, 0xb87f2c, r * 0.5), 2, { slant: 0.3 }).bead(-24.4, -20, 3.3, GOLD).bead(24.4, -20, 3.3, GOLD);
    for (const x of [-17.4, -8.7, 0, 8.7, 17.4]) p.stem(S.pts(x, -22.6, x, -15.8), IVORY, 2.2, { len: 9 });
  }),

  // She ran out of room.
  'home-sweet-ho': icon((p) => {
    const frame = S.rect(-23.4, -21.4, 46.8, 42.8, 1.6), mount = S.rect(-18.8, -16.8, 37.6, 33.6), BLUE = 0x2f6276;
    p.edge(frame).cloth(frame, WOOD, 4, { weave: Weave.Corduroy, pitch: 1.4 }).edge(mount, 0.9).cloth(mount, IVORY, 1.6, { weave: Weave.Linen });
    p.run(S.rect(-21.2, -19.2, 42.4, 38.4, 1), 0xf0c98c, 1.3, 3.4, 2.4, true);
    // Letters on a grid three wide and four high, one long stitch to a stroke.
    const L: Record<string, number[]> = {
      H: [0, 0, 0, 4, 3, 0, 3, 4, 0, 2, 3, 2], O: [0, 0, 3, 0, 3, 0, 3, 4, 3, 4, 0, 4, 0, 4, 0, 0], M: [0, 4, 0, 0, 0, 0, 1.5, 2.2, 1.5, 2.2, 3, 0, 3, 0, 3, 4], E: [3, 0, 0, 0, 0, 0, 0, 4, 0, 4, 3, 4, 0, 2, 2.4, 2],
      S: [3, 0, 0, 0, 0, 0, 0, 2, 0, 2, 3, 2, 3, 2, 3, 4, 3, 4, 0, 4], W: [0, 0, 0.6, 4, 0.6, 4, 1.5, 1.6, 1.5, 1.6, 2.4, 4, 2.4, 4, 3, 0], T: [0, 0, 3, 0, 1.5, 0, 1.5, 4],
    };
    const write = (t: string, x: number, y: number, w: number, h: number, step: number): void => [...t].forEach((ch, n) => {
      const g = L[ch]!;
      for (let i = 0; i < g.length; i += 4) p.line(x + n * step + g[i]! * w, y + g[i + 1]! * h, x + n * step + g[i + 2]! * w, y + g[i + 3]! * h, BLUE, 1.75, 0.2);
    });
    write('HOME', -15.6, -13.4, 2.1, 1.9, 8.3);
    write('SWEET', -16, -2.8, 1.62, 1.9, 6.7);
    write('HO', -15.6, 7.6, 2.1, 1.9, 8.3);
    // and there it stops, with the needle still in
    p.stem(S.curve(S.pts(-1, 11, 4, 14, 8, 9.4, 12.4, 12.4)), RED, 1.7).line(10.6, 13.4, 16.4, 6.8, INK, 3, 0.2).line(10.8, 13.2, 16.2, 7, 0x8d9bb0, 1.7, 0);
  }),

  // Weighed at the post office: four pounds ten.
  'nine-feet': icon((p) => {
    const way = S.curve(S.pts(-21.6, -17, -8, -19.6, 9, -20, 19, -13.4, 14.6, -4.4, 0, -1, -14, 3, -18.4, 11, -9, 17.4, 8, 17.6, 21, 14.6), 6), WIDE = 9.6, wool = 0xc4685a;
    p.edge(limb(way, () => WIDE), 1.9);
    const c = S.resample(way, 1.9), L = c[c.length - 1]!.d;
    // stripes: whatever was left over from something else
    c.forEach((q) => {
      const k = Math.floor((q.d / L) * 17), col = k % 4 === 1 ? IVORY : k % 8 === 3 ? GOLD : k % 8 === 7 ? 0x7fae9f : wool, h = WIDE / 2, sl = 0.3;
      p.line(q.x - q.ty * h - q.tx * sl, q.y + q.tx * h - q.ty * sl, q.x + q.ty * h + q.tx * sl, q.y - q.tx * h + q.ty * sl, shade(col, (Math.round(q.d / 1.9) % 2) * 0.05 - 0.02), 2.4, 0.3);
    });
    // fringe, both ends
    for (const [q, d] of [[c[0]!, -1], [c[c.length - 1]!, 1]] as const) for (let i = -2; i <= 2; i++) {
      const x = q.x - q.ty * i * 2.2, y = q.y + q.tx * i * 2.2;
      p.line(x, y, x + q.tx * d * 6.6 + i * 0.5, y + q.ty * d * 6.6 + 1.6 + Math.abs(i) * 0.3, INK, 3.2, 0.2).line(x, y, x + q.tx * d * 6 + i * 0.5, y + q.ty * d * 6 + 1.5 + Math.abs(i) * 0.3, IVORY, 1.7, 0);
    }
  }),

  // 'Not known at this address.'
  'coat-came-back': icon((p) => {
    const CAMEL = 0xc99a62, DARK = 0x7c5836, body = S.blob(S.pts(-9.6, -18.6, 0, -17, 9.6, -18.6, 11.6, -6, 11, 4, 14.4, 23, 0, 24, -14.4, 23, -11, 4, -11.6, -6), 5), arms = both(limb(S.curve(S.pts(-9, -15, -15, -7, -17.4, 8)), (t) => 9.4 - t * 1.4));
    p.stem(S.curve(S.pts(0, -18, 0, -22.4, 3.4, -24.4, 1.6, -27)), INK, 4.2).stem(S.curve(S.pts(0, -18, 0, -22.4, 3.4, -24.4, 1.6, -27)), STEEL, 1.8);
    for (const q of [...arms, body]) p.edge(q);
    for (const q of arms) p.cloth(q, CAMEL, 5);
    for (const k of [-1, 1]) p.band(S.pts(k * 13.4, 5.6, k * 21, 6.6), 3, DARK, 1.7);
    p.cloth(body, CAMEL, 8);
    p.stem(S.pts(2, -4, 2.6, 23), shade(CAMEL, -0.16), 1.8, { shadow: 0 });
    for (const k of [-1, 1]) p.edge(S.pts(k * 1, -6.4, k * 9.6, -11.4, k * 7.6, -19, k * 2.6, -18.6), 0.7).satin(S.pts(k * 1, -6.4, k * 9.6, -11.4, k * 7.6, -19, k * 2.6, -18.6), DARK, k * 0.5, 1.8);
    // seven of them, for a six-button coat
    for (const [x, y] of [[-5.4, -2.6], [6.4, -2.6], [-5.4, 4]] as const) p.button(x, y, 2.4, DARK, IVORY);
    // the label it came home with
    const lab = (q: S.Shape): S.Shape => S.xf(q, { rot: -0.2, x: 4.4, y: 12.4 }), label = lab(S.pts(-13, 0, -8, -6.6, 15, -6.6, 15, 6.6, -8, 6.6));
    p.edge(label, 1.5).cloth(label, IVORY, 1.6, { weave: Weave.Linen, shadow: 0.7 });
    p.stem(S.curve(S.pts(-7.6, 14.8, -13, 10, -12, 3, -5.4, 4)), IVORY, 1.6);
    for (const [y, x1] of [[-2.6, 5.6], [0.8, 9], [4, 3]] as const) p.line(...(lab(S.pts(-5, y, x1, y)) as [number, number, number, number]), 0x5b5468, 1.5, 0);
    p.stem(lab(S.ellipse(9, -1, 4.4, 4.4, 0, 16)), 0x8f5fa0, 1.5, { closed: true, shadow: 0 }).line(...(lab(S.pts(-6.6, 4.4, 13, -4.4)) as [number, number, number, number]), RED, 1.9, 0);
  }),
};
