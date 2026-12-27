// Lace's icons: things with holes in them. Warm ivory on a dark plum backing, so that each keeps its outline on the violet disc and very small.
import type { Icon } from '../../view/mapview.ts';
import { type Emb, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';

const INK: Rgb = 0x2a1f3b, IVORY: Rgb = 0xf9f0dc, CREAM: Rgb = 0xd9c8ac, GOLD: Rgb = 0xe9b44c, STEEL: Rgb = 0xdbe3ea, WOOD: Rgb = 0xc58c56, SAGE: Rgb = 0x8fae86, TEAL: Rgb = 0x5f9c98, ROSE: Rgb = 0xe0a193, DUSK: Rgb = 0x5b78a6, RED: Rgb = 0xd2332e;
const PI = Math.PI;

/** Draws in the icon's own units, with the middle at nought and the edge at about 23. */
class Pen {
  constructor(private readonly e: Emb, private readonly x: number, private readonly y: number, private readonly s: number) {}
  private at(p: S.Shape): S.Shape {
    return S.xf(p, { x: this.x, y: this.y, s: this.s });
  }
  /** Dark felt behind a shape, a little larger than it is. */
  behind(p: S.Shape, by = 2): this {
    this.e.fabric(this.at(S.offset(p, by)), { color: INK, weave: Weave.Felt, puff: 2 * this.s, lift: 0.4, shadow: 0.5 });
    return this;
  }
  /** A cut piece of cloth, slightly stuffed. */
  piece(p: S.Shape, color: Rgb, puff = 5, weave: Weave = Weave.Felt, gloss = 0): this {
    this.e.fabric(this.at(p), { color, weave, puff: puff * this.s, lift: 0.85, shadow: 0.2, gloss, pitch: 1.3 * this.s });
    return this;
  }
  satin(p: S.Shape, c: Rgb | ((x: number, y: number, r: number) => Rgb), ang = 0, w = 1.7): this {
    this.e.satin(this.at(p), c, ang, { w: w * this.s, shadow: 0.25, len: 60 });
    return this;
  }
  line(p: S.Shape, c: Rgb, w: number, closed = false, shadow = 0.25): this {
    this.e.stem(this.at(p), c, { w: w * this.s, shadow, len: w * 2.6 * this.s, closed });
    return this;
  }
  /** The same, with a dark edge, so that it can cross over things. */
  edged(p: S.Shape, c: Rgb, w: number, closed = false, edge = 2.6): this {
    return this.line(p, INK, w + edge, closed, 0.35).line(p, c, w, closed, 0.1);
  }
  /** A flat band laid along a path, sewn across. */
  band(p: S.Shape, w: number, c: Rgb, closed = false, edge = 3): this {
    if (edge > 0) this.e.satinPath(this.at(p), (w + edge) * this.s, INK, { w: 1.8 * this.s, slant: 0, shadow: 0.35, jitter: 0, closed });
    this.e.satinPath(this.at(p), w * this.s, (_x, _y, r) => shade(c, (r - 0.5) * 0.06), { w: 1.7 * this.s, slant: 0.4, shadow: 0.1, jitter: 0.04, closed });
    return this;
  }
  /** A ring cut out of cloth: smooth, however small. */
  ring(x: number, y: number, r: number, c: Rgb, gloss = 0): this {
    const o = S.ellipse(x, y, r, r, 0, 22);
    return this.behind(o, 1.5).piece(o, c, r * 0.55, gloss ? Weave.Silk : Weave.Felt, gloss).hole(x, y, r * 0.44);
  }
  hole(x: number, y: number, r: number): this {
    this.e.fabric(this.at(S.ellipse(x, y, r, r, 0, 12)), { color: INK, weave: Weave.Felt, puff: 0, shadow: 0 });
    return this;
  }
  bead(x: number, y: number, r: number, c: Rgb): this {
    this.e.bead(this.x + x * this.s, this.y + y * this.s, r * this.s, c);
    return this;
  }
  button(x: number, y: number, r: number, c: Rgb, holes = 4): this {
    this.e.button(this.x + x * this.s, this.y + y * this.s, r * this.s, c, holes, 0.5, INK);
    return this;
  }
}
const icon = (f: (p: Pen) => void): Icon => (e, x, y, s) => f(new Pen(e, x, y, s));

/** A straight-topped piece with a scalloped lower edge: n scallops of depth d from x0 to x1. */
const scallops = (x0: number, x1: number, top: number, low: (u: number) => number, n: number, d: number): S.Shape => {
  const out = S.pts(x0, top, x1, top), w = (x1 - x0) / n;
  for (let i = n - 1; i >= 0; i--) for (let k = 0; k <= 5; k++) {
    const a = (k / 5) * PI, x = x0 + (i + 0.5) * w + Math.cos(a) * w * 0.5;
    out.push(x, low((x - x0) / (x1 - x0)) + Math.sin(a) * d);
  }
  return out;
};

/** The outline of a path as wide as `w`. */
const tube = (path: S.Shape, w: number): S.Shape => {
  const a: S.Shape = [], b: S.Shape = [];
  for (const q of S.resample(path, 2.2)) {
    a.push(q.x - (q.ty * w) / 2, q.y + (q.tx * w) / 2);
    b.unshift(q.x + (q.ty * w) / 2, q.y - (q.tx * w) / 2);
  }
  return [...a, ...b];
};

export const LACE_ICONS: Record<string, Icon> = {
  // A net, and what flew into it.
  openwork: icon((p) => {
    const bag = S.blob(S.pts(-7, -17, 6, -20, 19, -15, 21, -2, 18, 12, 10, 21, 4, 12, -3, 0), 5), rim = S.ellipse(6, -15.5, 14.4, 5, 0.1, 24);
    p.edged(S.pts(-9, -12, -20, 21), WOOD, 4.6);
    p.behind(bag, 2).piece(bag, 0x54427a, 3);
    for (const [a, b, c] of [[-6, -3, 9], [2, 4, 10], [10, 12.6, 11], [18, 19.4, 11.6]] as const) p.line(S.curve(S.pts(a, -13, b, 2, c, 18)), IVORY, 1.9);
    for (const [y, l, r] of [[-5.5, -5.6, 20.4], [3, -1.4, 20], [10.8, 3.4, 18]] as const) p.line(S.curve(S.pts(l, y, (l + r) / 2, y + 3, r, y)), IVORY, 1.9);
    p.bead(9.6, 3.6, 7, INK).bead(9.6, 3.6, 5.6, 0xbfe0f2);
    p.edged(rim, GOLD, 3.2, true, 2.4);
  }),
  // Mostly holes, and warmer than it looks.
  'string-vest': icon((p) => {
    const vest = S.blob(S.pts(-12.5, -21, -7.6, -21, -6, -13, 0, -10, 6, -13, 7.6, -21, 12.5, -21, 13, -10, 17, -4, 16.4, 8, 17, 21, 0, 22, -17, 21, -16.4, 8, -17, -4, -13, -10), 4);
    p.behind(vest, 2.2).piece(vest, IVORY, 4, Weave.Linen);
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5 - (j % 2); i++) {
      const x = (i - (4 - (j % 2)) / 2) * 6.4, y = -5.4 + j * 5.6;
      if (Math.abs(x) < 14 && (j > 0 || Math.abs(x) > 3)) p.hole(x, y, 2);
    }
    p.line(S.curve(S.pts(-7, -20, -5.6, -12.6, 0, -9.4, 5.6, -12.6, 7, -20)), GOLD, 2.2);
    p.line(S.pts(-15.4, 20, 15.4, 20), GOLD, 2.2);
  }),
  // Loops, all along the edge.
  picot: icon((p) => {
    // A corner of a good handkerchief: loops down both sides, and a larger one at the point.
    for (let i = 0; i < 4; i++) for (const k of [-1, 1]) p.ring(k * (19.8 - i * 5.1), -9 + i * 6.4, 4.3, IVORY);
    p.ring(0, 17, 5.4, IVORY);
    const cloth = S.pts(-20.5, -15, 20.5, -15, 0, 12.6);
    p.behind(cloth, 1.4).piece(cloth, IVORY, 4, Weave.Linen);
    p.line(S.pts(-15.6, -11.6, 15.6, -11.6), GOLD, 2.4);
    for (const [x, y] of [[-8, -5.4], [0, -5.4], [8, -5.4], [-4, 0.6], [4, 0.6], [0, 6.4]] as const) p.hole(x, y, 1.8);
  }),
  // Does up at the back, where you cannot reach.
  'hook-and-eye': icon((p) => {
    // One of each, a good deal larger than they come, and just this moment done up.
    const eye = tube(S.arc(9.4, -5.6, 10.4, 10.4, -PI / 2, PI * 1.5 - 0.02, 30), 5.4), hook = tube(S.curve(S.pts(-12.6, -14, -13, 0, -10.6, 11, -2.6, 17, 6, 14.6, 9.4, 6.6, 9.4, -3), 8), 6.6);
    p.behind(eye, 1.9).piece(eye, STEEL, 3, Weave.Silk, 1).behind(S.ellipse(9.4, -5.6, 7.4, 7.4), 0);
    p.ring(-17, -17, 5.6, GOLD, 1).ring(-8.2, -17, 5.6, GOLD, 1);
    p.behind(hook, 1.9).piece(hook, GOLD, 3.8, Weave.Silk, 1).piece(S.ellipse(9.4, -3.4, 3.3, 3.3), GOLD, 3, Weave.Silk, 1);
    p.line(S.curve(S.pts(-14, -10, -14.2, 1, -11.6, 10)), 0xffe6ad, 1.8, false, 0);
  }),
  // Done up in a double bow, by somebody else.
  'school-shoes': icon((p) => {
    const shoe = S.blob(S.pts(-21, 9, -21.5, -3, -19, -12, -8, -12.5, -1, -9, 7, -2, 17, 1, 22.5, 7, 22, 11, 0, 12), 5), sole = S.pts(-22, 9.5, 23, 9.5, 22, 15, -5, 15, -6, 19.5, -21, 19.5);
    p.behind(shoe).behind(sole);
    p.piece(shoe, 0x8c5a42, 7, Weave.Leather, 0.6).piece(sole, CREAM, 2);
    p.line(S.curve(S.pts(10, 0, 9, 4, 11, 9)), 0xc98d63, 1.6).line(S.curve(S.pts(-12, 9, -11.5, -1, -6, -10)), 0xc98d63, 1.6);
    p.edged(S.pts(-1, -2, 8.6, -4.4), IVORY, 2.2, false, 1.8).edged(S.pts(-5.4, -5.6, 3.6, -9.4), IVORY, 2.2, false, 1.8);
    p.edged(S.curve(S.pts(-4, -13, -13, -12, -15, -5)), IVORY, 2, false, 2).edged(S.curve(S.pts(-3, -13, 7, -13, 10, -7)), IVORY, 2, false, 2);
    for (const [a, l] of [[-2.75, 15], [-0.45, 15]] as const) p.behind(S.leaf(-3.5, -13.5, l, 9.4, a, 0.62), 1.6).satin(S.leaf(-3.5, -13.5, l, 9.4, a, 0.62), IVORY, a, 1.7);
    p.bead(-3.5, -13.5, 3.2, IVORY);
  }),
  // Marbles, or buttons, or Fray.
  drawstring: icon((p) => {
    const frill = S.blob(S.pts(-11, -20, -4, -16, 0, -21, 4.5, -16, 11, -20, 6.5, -8, -6.5, -8), 5), bag = S.blob(S.pts(-5.5, -9, 5.5, -9, 16, 3, 19, 13, 12, 21, 0, 22, -12, 21, -19, 13, -16, 3), 5);
    p.behind(frill).behind(bag).piece(frill, IVORY, 4, Weave.Linen).piece(bag, IVORY, 9, Weave.Linen);
    for (const k of [-1, 0, 1]) p.line(S.curve(S.pts(k * 2.6, -6, k * 5.4, 0, k * 6.8, 6)), CREAM, 1.7);
    p.edged(S.pts(-7.5, -9.6, 7.5, -9.6), GOLD, 3.2).edged(S.curve(S.pts(6, -9.6, 15, -13, 20.5, -6)), GOLD, 2.2).edged(S.curve(S.pts(6, -9.6, 14, -8, 16, -1)), GOLD, 2.2);
    p.bead(20.8, -4.6, 2.7, GOLD).bead(16.2, 0.6, 2.7, GOLD);
    p.button(-2, 12.5, 6, 0x8f7cb8, 4);
  }),
  // To keep the hair oil off.
  antimacassar: icon((p) => {
    const back = S.blob(S.pts(-15, 8, -16, -10, -11, -20, 0, -22, 11, -20, 16, -10, 15, 8), 5), seat = S.rect(-13, 4, 26, 10, 4), base = S.rect(-18, 11, 36, 7.5, 2);
    p.behind(S.rect(-16, 17, 5, 5, 1), 1.4).behind(S.rect(11, 17, 5, 5, 1), 1.4).piece(S.rect(-16, 17, 5, 5, 1), WOOD, 1).piece(S.rect(11, 17, 5, 5, 1), WOOD, 1);
    p.behind(back).behind(base).piece(back, TEAL, 6).piece(base, TEAL, 3).behind(seat, 1).piece(seat, shade(TEAL, 0.08), 5);
    for (const k of [-1, 1]) {
      const arm = S.rect(k * 17.5 - 5.2, -4, 10.4, 21, 5);
      p.behind(arm, 1.4).piece(arm, shade(TEAL, 0.04), 5);
    }
    const doily = scallops(-12, 12, -22.5, (u) => -9.6 + 4 * Math.sin(u * PI), 4, 5);
    p.behind(doily, 1.3).piece(doily, IVORY, 2, Weave.Linen);
    for (const [x, y] of [[-7, -10], [0, -7.6], [7, -10], [-3.6, -14], [3.6, -14]] as const) p.hole(x, y, 1.6);
    p.line(S.pts(-10, -19, 10, -19), CREAM, 1.4);
  }),
  // A pair, or no use to anybody.
  'lace-cuffs': icon((p) => {
    for (const k of [-1, 1]) {
      const X = (q: S.Shape): S.Shape => S.xf(q, { x: k * 11.4, y: 0, rot: -k * 0.16 }), dots = (n: number, w: number, y: number, r: number): void => {
        for (let i = 0; i < n; i++) p.hole(...(X(S.pts((i / (n - 1) - 0.5) * w, y)) as [number, number]), r);
      };
      const frill = X(scallops(-11.4, 11.4, 1.5, () => 15.4, 6, 3.4).map((v, i, a) => (i % 2 === 0 && a[i + 1]! < 6 ? v * 0.7 : v))), sleeve = X(S.pts(-7.6, -21, 7.6, -21, 8.4, 0, -8.4, 0)), band = X(S.rect(-9, -3.4, 18, 6.6, 1.6));
      p.behind(frill).behind(sleeve).piece(sleeve, TEAL, 6).piece(frill, IVORY, 3, Weave.Linen).behind(band, 1).piece(band, IVORY, 2.6);
      dots(5, 15.4, 13.4, 1.5);
      dots(4, 11, 8, 1.3);
      const b = X(S.pts(0, 0)) as [number, number];
      p.bead(b[0], b[1], 3.6, INK).bead(b[0], b[1], 2.7, GOLD);
    }
  }),
  // It started as a snag.
  'laddered-tights': icon((p) => {
    const blue = 0x9fbbdc, leg = (k: number): S.Shape => S.blob(S.pts(k * 0.6, -14, k * 13, -15, k * 13.4, -4, k * 11.6, 8, k * 12, 14, k * 20, 18, k * 20, 22, k * 6, 22, k * 5.4, 12, k * 3, 0), 5);
    const top = S.rect(-13, -22.5, 26, 10, 2);
    p.behind(leg(-1)).behind(leg(1)).behind(top);
    p.piece(leg(-1), shade(blue, -0.05), 6, Weave.Silk).piece(leg(1), blue, 6, Weave.Silk).piece(top, blue, 3, Weave.Silk);
    p.line(S.pts(-12, -20, 12, -20), shade(blue, -0.16), 3);
    const run = S.leaf(7.6, -13, 27, 7.4, PI / 2 - 0.02, 0.45);
    p.satin(run, INK, PI / 2, 1.6);
    for (let i = 0; i < 6; i++) {
      const y = -9.6 + i * 3.9, h = 3.4 - Math.abs(i - 2) * 0.55;
      p.line(S.pts(7.6 - h, y, 7.6 + h, y), IVORY, 1.7, false, 0);
    }
  }),
  // Fanned out on a rivet. Try not to choose.
  'swatch-book': icon((p) => {
    const cols: Rgb[] = [DUSK, SAGE, ROSE, GOLD, IVORY], ang = [-0.8, -0.4, 0.8, 0.4, 0];
    cols.forEach((c, i) => {
      const card = S.pts(-7, 5, 7, 5);
      for (let k = 0; k <= 7; k++) card.push(7 - k * 2, -33 - (k % 2 ? 0 : 2.4));
      const q = S.xf(card, { x: 0, y: 14, rot: ang[i]! });
      p.behind(q, 1.6).piece(q, c, 2, Weave.Linen);
    });
    p.line(S.pts(-4.2, -14.2, 4.2, -5.8), RED, 2.6).line(S.pts(4.2, -14.2, -4.2, -5.8), RED, 2.6);
    p.bead(0, 14, 4.6, INK).bead(0, 14, 3.3, GOLD);
  }),
  // Somebody in the kitchen will hear it.
  'bell-pull': icon((p) => {
    const bell = S.blob(S.pts(-10, -11, -5, -16, 0, -11, 2.6, -1, 5, 6, 9, 10.5, -5, 13, -19, 10.5, -15, 6, -12.6, -1), 5), lip = S.rect(-20, 8.6, 30, 5, 2.5);
    p.edged(S.curve(S.pts(-5, -15, -4, -21, 5, -22, 15, -21, 18, -14, 17.4, 2)), IVORY, 2.8);
    p.behind(S.ellipse(-5, 16, 4.2, 4.2), 1.4).bead(-5, 16.4, 4, 0xa87a34);
    p.behind(bell).behind(lip, 1.8).piece(bell, GOLD, 8, Weave.Silk, 1).piece(lip, 0xf0c56a, 2.4, Weave.Silk, 1);
    p.line(S.curve(S.pts(-11.4, -7, -14, 1, -15.4, 6)), 0xfff0c8, 2.4, false, 0);
    const tassel = S.pts(14.4, 5, 20.4, 5, 22, 20, 12.8, 20);
    p.behind(tassel, 1.7).satin(tassel, (_x, _y, r) => mix(IVORY, CREAM, r * 0.8), PI / 2, 1.8);
    p.bead(17.4, 3.4, 4.4, INK).bead(17.4, 3.4, 3.4, ROSE);
  }),
  // Two lumps.
  'tea-strainer': icon((p) => {
    const bowl = S.arc(-4, 0, 16, 18, 0, PI, 20), lump = (x: number, y: number, r: number): void => {
      const n = 9, f: S.Shape = [];
      for (let i = 0; i < n * 2; i++) f.push(x + Math.cos((i / n) * PI) * r * (i % 2 ? 0.86 : 1.06), y + Math.sin((i / n) * PI) * r * (i % 2 ? 0.86 : 1.06));
      p.behind(S.blob(f, 3), 1.6).piece(S.blob(f, 3), 0xd6cbe8, r * 0.8);
      p.bead(x - r * 0.36, y - r * 0.12, r * 0.24, INK).bead(x + r * 0.36, y - r * 0.12, r * 0.24, INK);
    };
    lump(-11, -7.5, 8);
    lump(4.4, -9.5, 9.4);
    p.behind(bowl).piece(bowl, STEEL, 8, Weave.Silk, 0.8);
    for (const [y, xs] of [[4.6, [-13, -7, -1, 5]], [9.4, [-10, -4, 2]], [13.6, [-6.8, -1.2]]] as const) for (const x of xs) p.hole(x, y, 1.75);
    p.edged(S.pts(-20, 0, 12, 0), STEEL, 4).edged(S.curve(S.pts(12, 0, 17, -1, 22.5, -6)), WOOD, 4.6);
  }),
  // In. Out. In.
  'cat-flap': icon((p) => {
    const door = S.rect(-20, -20, 40, 42, 4), gap = S.rect(-14.5, -13, 29, 31, 4), LIGHT = 0xcfc0a8, DARK = 0x7a6b60;
    p.behind(door).piece(door, SAGE, 4).piece(gap, INK, 0);
    const flap = S.pts(-14.5, -12, 14.5, -12, 17.5, -22, -17.5, -22);
    p.behind(flap, 1.4).piece(flap, IVORY, 2).line(S.pts(-14, -12.4, 14, -12.4), CREAM, 1.8);
    for (const k of [-1, 1]) {
      const ear = S.pts(k * 11.4, 2, k * 10.6, -9.5, k * 2.6, -3.4);
      p.piece(ear, LIGHT, 2).piece(S.pts(k * 9.7, -0.6, k * 9.4, -6.2, k * 5.4, -2.8), ROSE, 0);
    }
    const face = S.blob(S.pts(-12.6, 5, -9, -3, 0, -4.4, 9, -3, 12.6, 5, 8.6, 12.4, 0, 14.6, -8.6, 12.4), 5);
    p.piece(face, LIGHT, 7);
    for (const x of [-3.4, 0, 3.4]) p.line(S.pts(x, -3.6, x * 0.8, 0.4), DARK, 1.9);
    for (const k of [-1, 1]) p.bead(k * 5.3, 3.8, 2.9, INK).bead(k * 5.3, 3.8, 2.3, GOLD).line(S.pts(k * 6, 9.2, k * 12.6, 8.2), 0xfffaf0, 1.1);
    p.piece(S.ellipse(0, 9.6, 5, 3.6), 0xf6ecd8, 2).satin(S.pts(-1.8, 7, 1.8, 7, 0, 9.2), 0x8a4a52, 0, 1.2);
    for (const k of [-1, 1]) p.behind(S.ellipse(k * 6.4, 18.6, 4.6, 3.4), 1.4).piece(S.ellipse(k * 6.4, 18.6, 4.6, 3.4), 0xf6ecd8, 3);
  }),
  // For when. Not if.
  'bottom-drawer': icon((p) => {
    const chest = S.rect(-17, -20, 34, 40, 2), top = S.rect(-20, -23, 40, 5.4, 2), front = S.rect(-22.5, 8.4, 45, 13, 2);
    p.behind(chest).behind(top, 1.6).piece(chest, shade(WOOD, -0.12), 3).piece(top, WOOD, 2);
    for (const y of [-15.8, -6]) p.piece(S.rect(-14.6, y, 29.2, 8, 1.4), INK, 0).piece(S.rect(-13.8, y + 0.8, 27.6, 6.4, 1.2), shade(WOOD, 0.06), 2).line(S.pts(-4.4, y + 4, 4.4, y + 4), GOLD, 2.4);
    // Pulled out as far as it will go, and full.
    p.behind(S.pts(-17, 2.8, 17, 2.8, 22, 10, -22, 10), 0.8);
    p.behind(S.rect(-16, 1.4, 17, 11, 3), 1).piece(S.rect(-16, 1.4, 17, 11, 3), ROSE, 3);
    p.behind(front).piece(front, shade(WOOD, 0.1), 4).line(S.pts(-15, 15, -4, 15), GOLD, 2.8);
    // Something good, hanging out of one end of it.
    const spill = scallops(2, 18.8, 0.6, (u) => 13 + 3.4 * Math.sin(u * PI), 4, 3.4);
    p.behind(spill, 1.4).piece(spill, IVORY, 3, Weave.Linen);
    for (const [x, y] of [[4.6, 11.6], [8.4, 13.8], [12.4, 13.8], [16.2, 11.6], [10.4, 8.4]] as const) p.hole(x, y, 1.5);
  }),
};
