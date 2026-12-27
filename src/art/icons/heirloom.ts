// The heirlooms' icons. Twelve real things, each with its own story in it somewhere, and each in a ring of gold stitches that no
// other patch has: that is how you spot one from across the quilt.
// A square lends its icon whatever cloth it is made of, and menus lay it straight on the cloth, so nothing here may lean on the
// colour behind it. Everything stands on a dark edge of its own.
import type { Icon } from '../../view/mapview.ts';
import { type Emb, type FabricOpts, type Paint, type StitchOpts, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';

const INK: Rgb = 0x2a1b28, IVORY: Rgb = 0xf9f0dc, LINEN: Rgb = 0xf3e3c6, GOLD: Rgb = 0xe9b44c, RED: Rgb = 0xd2332e, WOOD: Rgb = 0xc48a50;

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
    const HOSE = 0xb4dbe8, SHOE = 0x8a4f78, legs = [limb(S.curve(S.pts(-5.8, -8, -7.4, 1, -6.4, 7, -7.4, 13, -6.8, 21)), (t) => 9.2 - t * 4.8 + Math.sin(t * 9.4) * 0.9), limb(S.curve(S.pts(5.8, -8, 11.8, 0, 11.4, 7, 9, 13, 10.4, 21)), (t) => 9.2 - t * 4.8 + Math.sin(t * 9.4) * 0.9)];
    const shoes = [S.blob(S.pts(-3.8, 18.6, -4, 24, -12, 24.2, -18.6, 21.6, -11.4, 20)), S.blob(S.pts(7.4, 18.6, 7.4, 24, 15.6, 24.2, 21.6, 21, 14.4, 19.8))];
    const puffs = both(S.xf(S.ellipse(0, 0, 9.8, 7.6), { x: -7.8, y: -12, rot: -0.22 })), waist = S.rect(-9, -23.4, 18, 5.4, 2);
    for (const q of [...legs, ...shoes, ...puffs, waist]) p.edge(q);
    for (const q of shoes) p.cloth(q, SHOE, 2.6, { weave: Weave.Velvet });
    for (const q of legs) p.cloth(q, HOSE, 4, { weave: Weave.Silk, gloss: 0.5 });
    for (const q of puffs) p.cloth(q, 0xd99a3f, 7, { weave: Weave.Velvet });
    for (const k of [-1, 1]) for (const [x, r] of [[4.4, 0.16], [11.4, -0.24]] as const) p.satin(S.xf(S.leaf(0, -6.4, 12.8, 4.2, Math.PI / 2), { x: k * x, y: -12, rot: k * r }), IVORY, 0, 1.7);
    p.cloth(waist, IVORY, 3, { weave: Weave.Silk }).bead(0, -20.7, 2.4, GOLD);
    // the darn, and the needle still in it
    p.edge(S.rect(-10.8, 0.6, 7.4, 7.4, 1), 0.7).satin(S.rect(-10.8, 0.6, 7.4, 7.4, 1), 0xd99a3f, 0, 1.6);
    for (const x of [-9.4, -7.1, -4.8]) p.line(x, 1.2, x, 7.4, IVORY, 1.4);
    p.line(-22, -1.6, -8.4, 4.4, INK, 3.6).line(-21.6, -1.4, -8.6, 4.3, 0xffffff, 1.9).stem(S.curve(S.pts(-21.6, -1.4, -25, 2, -21, 6.6, -24, 11)), RED, 1.5);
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
    const CLOTH = 0xb0607c, a = 0.78, turn = (q: S.Shape): S.Shape => S.xf(q, { rot: a, x: -7, y: 1.6 }), pocket = S.pts(-23.4, 4, 4.6, 4, 4.6, 14, -0.4, 20.4, -9.4, 23.8, -18.4, 20.4, -23.4, 14);
    const barrel = turn(S.rect(-4.6, -17, 9.2, 28, 2)), head = turn(S.pts(-4.8, -13.6, 4.8, -13.6, 9.4, -20, 9.4, -23.6, -9.4, -23.6, -9.4, -20)), lens = turn(S.ellipse(0, -23.8, 9, 2.9));
    p.edge(barrel).edge(head).edge(lens, 1.3);
    p.cloth(barrel, 0x4d6488, 4.4, { weave: Weave.Leather, gloss: 0.8 }).cloth(head, 0xd6dee8, 6, { weave: Weave.Silk, gloss: 1 });
    for (const y of [-12.8, -8.6]) p.band(turn(S.pts(-4.6, y, 4.6, y)), 2, 0xe9eef4, 1.6, { shadow: 0 });
    p.line(...(turn(S.pts(-2.4, -20.6, -4.6, -16)) as [number, number, number, number]), 0xffffff, 1.5, 0);
    p.cloth(lens, 0xffe56e, 2.6, { weave: Weave.Silk, gloss: 1 });
    // light, in long stitches, standing clear of the glass
    for (const [k, x, l] of [[-0.8, -8.6, 5], [-0.4, -4.6, 6.6], [0, 0, 6.8], [0.4, 4.6, 6.6], [0.8, 8.6, 5]] as const) {
      const y = -28.6 + Math.abs(k) * 2.4;
      p.line(...(turn(S.pts(x, y, x + Math.sin(k) * l, y - Math.cos(k) * l)) as [number, number, number, number]), 0xffe27a, 2.7, 0.7);
    }
    p.edge(pocket).cloth(pocket, CLOTH, 6, { weave: Weave.Velvet });
    p.run(S.pts(-20.8, 9, -20.8, 13, -16.8, 18.2, -9.4, 21, -2, 18.2, 2, 13, 2, 9), shade(CLOTH, 0.18), 1.5, 3, 2);
    p.edge(S.rect(-24.4, 1, 30, 6.6, 1.6), 1.2).band(S.pts(-24, 4.3, 5.2, 4.3), 6.2, (_x, _y, r) => mix(GOLD, 0xfbd98a, r * 0.6), 2, { slant: 0.45 });
    p.button(-9.4, 13.4, 4, GOLD, INK, 4);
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
    const SAGE = 0x86b5a4, bib = S.pts(-9, -13, 9, -13, 10.4, 3, -10.4, 3), skirt = S.blob(S.pts(-11, 2.4, 11, 2.4, 17, 9, 20.4, 20, 10, 22, 0, 22.6, -10, 22, -20.4, 20, -17, 9), 4), strap = S.pts(-7.6, -12, -7.4, -20, -4.8, -24.4, 0, -25.8, 4.8, -24.4, 7.4, -20, 7.6, -12);
    p.edge(limb(strap, () => 2.4), 1.5).band(strap, 2.6, IVORY, 1.7);
    // the strings, which want tying
    for (const k of [-1, 1]) {
      const tie = S.curve(S.pts(k * 10, 2.6, k * 17.4, 0, k * 22.6, 4.4, k * 20.6, 9.6, k * 25, 14.6));
      p.edge(limb(tie, () => 2.6), 1.5).band(tie, 2.8, IVORY, 1.7);
    }
    p.edge(skirt).edge(bib);
    p.cloth(skirt, SAGE, 7, { weave: Weave.Linen }).cloth(bib, SAGE, 4, { weave: Weave.Linen });
    p.band(S.curve(S.pts(-19.4, 19.6, -10, 21.6, 0, 22.2, 10, 21.6, 19.4, 19.6)), 4, IVORY, 2.2).band(S.pts(-8.4, -11.8, 8.4, -11.8), 3, IVORY, 1.8).band(S.pts(-11.2, 3.2, 11.2, 3.2), 3.8, IVORY, 1.8);
    // Everybody keeps a few pins about them. This is where Nell keeps hers.
    const pin = (x: number, y: number, r: number, c: Rgb): void => {
      const dx = Math.sin(r) * 5.4, dy = -Math.cos(r) * 5.4;
      p.line(x - dx, y - dy, x + dx, y + dy, INK, 3, 0.5).line(x - dx, y - dy, x + dx, y + dy, 0xffffff, 1.6, 0).bead(x + dx, y + dy, 2.5, c);
    };
    pin(-5.4, -3.4, -0.12, GOLD);
    pin(0, -3.8, 0, 0xf4b0a4);
    pin(5.4, -3.4, 0.12, IVORY);
    pin(-12, 13.6, 0.3, 0xf4b0a4);
    pin(-4.2, 13.4, 0.1, IVORY);
    pin(4.2, 13.4, -0.1, GOLD);
    pin(12, 13.6, -0.3, 0xf4b0a4);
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
    // Icicles: three long stitches each, so that they run the way the water did.
    const spike = (x: number, y: number, l: number): void => {
      p.edge(S.pts(x - 1.9, y, x + 1.9, y, x + 0.3, y + l), 1.4);
      p.line(x - 1.1, y - 1, x - 0.4, y + l * 0.66, 0xc7e6f7, 1.7, 0).line(x + 1.2, y - 1, x + 0.6, y + l * 0.62, ICE, 1.7, 0).line(x, y - 1, x + 0.3, y + l, 0xffffff, 1.7, 0);
    };
    for (const [x, y, l] of [[-22.4, -4.4, 12], [-16.4, -4.4, 7.6], [16, -4.4, 8.6], [22.2, -4.4, 13], [-7.6, 15.6, 8.4], [-1, 15.6, 11], [5.6, 15.6, 7]] as const) spike(x, y, l);
    for (const q of [...arms, body]) p.edge(q);
    for (const q of arms) p.cloth(q, BLUE, 4, { weave: Weave.Knit });
    for (const k of [-1, 1]) p.band(S.pts(k * 23.2, -14, k * 23.2, -4.8), 4, shade(BLUE, 0.16), 1.8);
    p.cloth(body, BLUE, 6, { weave: Weave.Knit }).band(S.pts(-10.2, 13.6, 10.2, 13.6), 4.4, shade(BLUE, 0.16), 1.9);
    p.satin(S.pts(-5, -14.8, 5, -14.8, 0, -6), INK, 0, 1.7).stem(S.pts(0, -6, 0, 15), shade(BLUE, -0.22), 1.8, { shadow: 0 });
    for (const y of [-3, 3.4, 9.8]) p.button(0, y, 2.4, IVORY, null);
    // frost on the shoulders, the line it was left on, and the pegs
    for (const [x0, x1] of [[-23, -7], [7, 23]] as const) p.run(S.pts(x0, -12.2, x1, -12.2), 0xffffff, 2, 3.4, 1.2);
    p.stem(S.curve(S.pts(-28, -19.6, -14, -17.6, 0, -17, 14, -17.6, 28, -19.6)), INK, 4.6).stem(S.curve(S.pts(-28, -19.6, -14, -17.6, 0, -17, 14, -17.6, 28, -19.6)), IVORY, 2.2, { shadow: 0 });
    for (const x of [-16.4, 16.4]) p.edge(S.rect(x - 2, -24.4, 4, 13, 1), 1.3).satin(S.rect(x - 2, -24.4, 4, 13, 1), 0xe0ab6c, 0, 1.8);
  }),

  // Four inches short, for thirty-five years. Somebody is standing behind it.
  'landing-curtain': icon((p) => {
    const cloth = S.pts(-19.6, -17, 19.6, -17, 20.4, 5, 15, 7.6, 10, 4.8, 5, 7.6, 0, 4.8, -5, 7.6, -10, 4.8, -15, 7.6, -20.4, 5);
    // stockings and boots
    for (const k of [-1, 1]) {
      const leg = S.rect(k * 5.6 - 2.6, 3, 5.2, 16, 1), boot = S.blob(S.pts(k * 2.4, 16.4, k * 8.4, 16.4, k * 9.2, 19.4, k * 13.6, 20.6, k * 13.4, 24, k * 2.4, 24));
      p.edge(leg, 1.5).edge(boot, 1.5);
      let i = 0;
      p.satin(leg, () => ([IVORY, 0xd9a032] as const)[(i++ >> 1) % 2]!, 0, 1.6).cloth(boot, 0x7a5140, 3, { weave: Weave.Leather, gloss: 0.6 });
    }
    p.edge(cloth).cloth(cloth, LINEN, 4, { weave: Weave.Linen });
    for (const x of [-14.8, -9.9, -5, 0, 5, 9.9, 14.8]) p.stem(S.pts(x, -14, x * 1.02, x % 9.9 === 0 ? 3.6 : 6), x % 9.9 === 0 ? 0xb99e76 : 0xfffaf0, x % 9.9 === 0 ? 2.2 : 1.5, { shadow: 0.1, len: 7 });
    // where the rest of it was cut off, and one thread nobody has seen to
    p.run(S.pts(-18.6, 1.4, 18.6, 1.4), 0x9b7d55, 1.6, 3.2, 2.2).stem(S.curve(S.pts(19.4, 4.8, 23.4, 7.4, 20, 11.4, 23, 15.4)), RED, 1.7);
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
    const way = S.curve(S.pts(-21.6, -17, -8, -19.6, 9, -20, 19, -13.4, 14.6, -4.4, 0, -1, -14, 3, -18.4, 11, -9, 17.4, 8, 17.6, 21, 14.6), 6), WIDE = 10, wool = 0xa9503f;
    p.edge(limb(way, () => WIDE), 1.9);
    const c = S.resample(way, 1.9), L = c[c.length - 1]!.d;
    // stripes: whatever was left over from something else
    c.forEach((q) => {
      const k = Math.floor((q.d / L) * 17), col = k % 4 === 1 ? IVORY : k % 8 === 3 ? 0xd9a03c : k % 8 === 7 ? 0x3f7568 : wool, h = WIDE / 2, sl = 0.3;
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
    const CAMEL = 0xd2a56b, DARK = 0x6b4630, body = S.blob(S.pts(-9, -20, 0, -18.4, 9, -20, 9.4, -8, 8, 1, 13.4, 22.6, 0, 23.8, -13.4, 22.6, -8, 1, -9.4, -8), 5), arms = both(limb(S.curve(S.pts(-7, -16.6, -14.4, -9, -20, 6)), (t) => 8.6 - t * 0.8));
    for (const q of [...arms, body]) p.edge(q);
    for (const q of arms) p.cloth(q, CAMEL, 5);
    for (const k of [-1, 1]) p.band(S.pts(k * 15.4, 3.4, k * 23.6, 6.4), 3.6, DARK, 1.7);
    p.edge(body, 1.1).cloth(body, CAMEL, 7);
    p.stem(S.pts(1.6, -5, 2.4, 22.4), shade(CAMEL, -0.24), 1.9, { shadow: 0 });
    for (const k of [-1, 1]) p.edge(S.pts(0, -4.4, k * 9.4, -11, k * 7.4, -20.4, k * 2.2, -19.4), 0.8).satin(S.pts(0, -4.4, k * 9.4, -11, k * 7.4, -20.4, k * 2.2, -19.4), DARK, k * 0.5, 1.8);
    // seven of them, for a six-button coat
    for (const [x, y] of [[-4.6, -1], [6, -1], [-4.6, 5.6], [-5, 12.2]] as const) p.button(x, y, 2.5, DARK, IVORY);
    // the label it came home with
    const lab = (q: S.Shape): S.Shape => S.xf(q, { rot: -0.24, x: 11, y: 13 }), label = lab(S.pts(-14, 0, -9, -6.8, 14, -6.8, 14, 6.8, -9, 6.8));
    p.edge(label, 1.6).cloth(label, IVORY, 1.6, { weave: Weave.Linen, shadow: 0.7 }).bead(...(lab(S.pts(-9.6, 0)) as [number, number]), 1.4, INK);
    p.stem(S.curve(S.pts(1.6, 15.4, -1.4, 10.6, 2.4, 6, 6, -0.6)), 0xfffaf0, 1.7);
    for (const [y, x1] of [[-3, 5], [0.6, 8.6], [4, 2.6]] as const) p.line(...(lab(S.pts(-6, y, x1, y)) as [number, number, number, number]), 0x5b5468, 1.6, 0);
    p.line(...(lab(S.pts(-7, 5, 12.4, -5)) as [number, number, number, number]), RED, 2.2, 0.2);
  }),
};
