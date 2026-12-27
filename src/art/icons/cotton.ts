// Cotton's icons: things from the linen cupboard and the bottom of a pocket. Warm ivory, duck-egg and honey, on a dark
// backing so that each one keeps its outline on felt, on gingham, and very small.
import type { Icon } from '../../view/mapview.ts';
import { type Emb, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';
import { lerp } from '../../core/math.ts';

const INK: Rgb = 0x3f2029, IVORY: Rgb = 0xf8edd6, SHADE: Rgb = 0xd8c3a0, DUCK: Rgb = 0x93c4bd, DEEP: Rgb = 0x4f8a8c, HONEY: Rgb = 0xe9b44c, WOOD: Rgb = 0xd7a063, ROSE: Rgb = 0xeaa8a0;
const FLUFF: Rgb = 0xd9d0e2, STEEL: Rgb = 0xdfe7ee, RED: Rgb = 0xd2332e, LEAF: Rgb = 0x9dbb6a;

/** A pen that draws in the icon's own units: 23 is the edge. */
class Pen {
  constructor(readonly e: Emb, private readonly x: number, private readonly y: number, private readonly s: number) {}
  at(p: S.Shape, rot = 0, dx = 0, dy = 0): S.Shape {
    const q = rot ? S.xf(p, { rot }) : p;
    return S.xf(q, { x: this.x + dx * this.s, y: this.y + dy * this.s, s: this.s });
  }
  /** Dark felt under a shape, a little larger than it. */
  under(p: S.Shape, by = 1.9): this {
    this.e.fabric(this.at(S.offset(p, by)), { color: INK, weave: Weave.Felt, puff: 2 * this.s, lift: 0.4, shadow: 0.5 });
    return this;
  }
  /** A stuffed piece of cloth. */
  body(p: S.Shape, color: Rgb, puff = 6, weave: Weave = Weave.Felt, gloss = 0): this {
    this.e.fabric(this.at(p), { color, weave, puff: puff * this.s, lift: 0.85, shadow: 0.25, gloss });
    return this;
  }
  satin(p: S.Shape, c: Rgb | ((x: number, y: number, r: number) => Rgb), ang = 0, w = 1.7): this {
    this.e.satin(this.at(p), c, ang, { w: w * this.s, shadow: 0.3, len: 60 });
    return this;
  }
  line(p: S.Shape, c: Rgb, w: number, shadow = 0.3): this {
    this.e.stem(this.at(p), c, { w: w * this.s, shadow, len: w * 2.6 * this.s });
    return this;
  }
  /** A cord as wide as you like, with its own dark edge so that it can cross over itself. */
  cord(p: S.Shape, w: number, c: Rgb, edge = 2.6): this {
    if (edge > 0) this.e.satinPath(this.at(p), (w + edge) * this.s, INK, { w: 1.8 * this.s, slant: 0, shadow: 0.35, jitter: 0 });
    this.e.satinPath(this.at(p), w * this.s, (_x, _y, r) => shade(c, (r - 0.5) * 0.05), { w: 1.7 * this.s, slant: 0.55, shadow: 0.1, jitter: 0.05 });
    return this;
  }
  bead(x: number, y: number, r: number, c: Rgb): this {
    this.e.bead(this.x + x * this.s, this.y + y * this.s, r * this.s, c);
    return this;
  }
  button(x: number, y: number, r: number, c: Rgb, holes = 4, thread: Rgb | null = INK): this {
    this.e.button(this.x + x * this.s, this.y + y * this.s, r * this.s, c, holes, 0.5, thread);
    return this;
  }
  /** A ball of fluff with somebody in it. */
  fluff(x: number, y: number, r: number, look = 0): this {
    const e = this.e, n = Math.round(14 + r * 1.6);
    this.under(S.ellipse(x, y, r * 1.02, r * 0.98), 1.8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + e.rnd() * 0.2, k = 1.1 + e.rnd() * 0.16, c = Math.cos(a), q = Math.sin(a);
      e.line(this.x + (x + c * r * 0.6) * this.s, this.y + (y + q * r * 0.6) * this.s, this.x + (x + c * r * k + q * 1.4) * this.s, this.y + (y + q * r * k - c * 1.4) * this.s, mix(FLUFF, 0xffffff, e.rnd() * 0.5), { w: 1.9 * this.s, shadow: 0.2 });
    }
    e.paint(this.at(S.ellipse(x, y, r * 0.86, r * 0.84)), (_x, _y, v) => mix(FLUFF, 0xffffff, v * 0.75), (px, py) => Math.atan2(py - this.y - y * this.s, px - this.x - x * this.s) + 1.2, { w: 2 * this.s, len: r * 0.8 * this.s, shadow: 0.15 });
    const g = Math.max(1.5, r * 0.19), d = r * 0.36;
    this.bead(x - d + look, y - r * 0.05, g, 0x2b1a24).bead(x + d + look, y - r * 0.05, g, 0x2b1a24);
    return this;
  }
}
const icon = (f: (p: Pen) => void): Icon => (e, x, y, s) => f(new Pen(e, x, y, s));

export const COTTON_ICONS: Record<string, Icon> = {
  // A reel, wound to the brim, with the end hanging out.
  'extra-thread': icon((p) => {
    const body = S.rect(-12, -14, 24, 28, 1), top = S.rect(-17, -21, 34, 8, 3), foot = S.rect(-17, 13, 34, 8, 3);
    p.under(body).under(top).under(foot);
    p.satin(body, (x, _y, r) => mix(DUCK, r > 0.72 ? IVORY : DEEP, r > 0.72 ? 0.4 : r * 0.35 + (x > 0 ? 0.05 : 0)), 0.05, 2.3);
    p.body(top, WOOD, 3).body(foot, WOOD, 3);
    p.line(S.pts(-13, -18.6, 9, -18.6), 0xf0cd97, 1.6, 0);
    p.line(S.pts(-13, 15.4, 9, 15.4), 0xf0cd97, 1.6, 0);
    p.cord(S.curve(S.pts(11, 5, 19, 7, 22, 0, 17, -6, 23, -10)), 1.8, DUCK, 2);
  }),
  // A hand that has been in the honey.
  tacky: icon((p) => {
    const fingers: [number, number, number, number][] = [[-9.5, -1, -13.5, -15], [-3, -3, -4.4, -20.5], [4, -3, 5.6, -19.5], [10, 0, 14.4, -13]];
    const palm = S.blob(S.pts(-13, -3, 0, -6, 13, -3, 13, 9, 7, 20, -7, 20, -13, 9));
    p.under(palm, 1.8);
    for (const [a, b, c, d] of fingers) p.cord(S.pts(a, b, c, d), 6.6, IVORY, 3.6);
    p.cord(S.pts(-9, 11, -20, 1.5), 6.6, IVORY, 3.6);
    p.body(palm, IVORY, 7).cord(S.pts(-9, 11, -15, 5.6), 6.6, IVORY, 0);
    for (const [a, b, c, d] of fingers) p.cord(S.pts(a, b, (a + c) / 2, (b + d) / 2), 6.6, IVORY, 0);
    // Runs down, and strings from one finger to the next.
    const goo = (_x: number, _y: number, r: number): Rgb => mix(HONEY, 0xffdf98, r * 0.55);
    p.line(S.curve(S.pts(-13, -11, -9, -5.5, -4.6, -13)), HONEY, 2.4).line(S.curve(S.pts(6, -12, 10, -5, 14, -10)), HONEY, 2.4);
    for (const [a, b, c, d] of fingers) p.satin(S.blob(S.pts(c, d - 4.4, c + 4.2, d, lerp(c, a, 0.5) + 3.5, lerp(d, b, 0.5), lerp(c, a, 0.5) - 3.5, lerp(d, b, 0.5), c - 4.2, d)), goo, 0.5, 1.8);
    p.satin(S.blob(S.pts(-5.4, -14, -1, -14, -1.4, -2, -0.8, 6, -3.2, 9.4, -5.8, 6, -5, -2)), goo, 1.2, 1.8).satin(S.blob(S.pts(3.6, -14, 7.6, -14, 7, -4, 7.8, 0, 5.4, 3.6, 3, 0, 3.8, -6)), goo, 1.2, 1.8);
    p.bead(-3.3, 6.2, 1.3, 0xfff3cf).bead(5.3, 0.4, 1.1, 0xfff3cf);
  }),
  // Two pockets: one for the first thing, one for the last.
  apron: icon((p) => {
    const skirt = S.blob(S.pts(-9, -4, 9, -4, 17, 0, 19, 12, 16, 20, 0, 22, -16, 20, -19, 12, -17, 0), 4), bib = S.rect(-9.5, -17, 19, 18, 2);
    p.line(S.arc(0, -16, 8, 7, Math.PI, Math.PI * 2), INK, 5).line(S.arc(0, -16, 8, 7, Math.PI, Math.PI * 2), IVORY, 2.6);
    p.cord(S.curve(S.pts(-16, 1, -20, -3, -23, -1)), 2.2, IVORY, 2.4).cord(S.curve(S.pts(16, 1, 20, -3, 23, -1)), 2.2, IVORY, 2.4);
    p.under(skirt).under(bib);
    p.body(bib, IVORY, 4, Weave.Linen).body(skirt, IVORY, 6, Weave.Linen);
    p.line(S.pts(-14, -1, 14, -1), ROSE, 2.2);
    for (const k of [-1, 1]) {
      const q = S.pts(k * 8.4 - 6, 5, k * 8.4 + 6, 5, k * 8.4 + 6, 13, k * 8.4 + 3, 17, k * 8.4 - 3, 17, k * 8.4 - 6, 13);
      p.under(q, 1).body(q, DEEP, 2.5).line(S.pts(k * 8.4 - 5, 6.6, k * 8.4 + 5, 6.6), IVORY, 1.6);
    }
  }),
  // It is that sort of bee as well.
  'quilting-bee': icon((p) => {
    const bee = S.ellipse(0, 6, 17, 12), head = S.ellipse(-14.5, 4, 7, 7), w1 = S.leaf(-3, -2, 24, 15, -2.1, 0.62), w2 = S.leaf(4, -2, 24, 15, -1.15, 0.62);
    p.cord(S.curve(S.pts(23, 7, 21, 15, 13, 17, 17, 22)), 1.4, RED, 0);
    p.line(S.pts(14, 6, 25, 6.4), INK, 4.6).line(S.pts(14, 6, 24.4, 6.4), STEEL, 2.2);
    p.under(w1, 1.7).under(w2, 1.7).under(bee).under(head, 1.7);
    p.satin(w1, (_x, _y, r) => mix(0xdff0f2, 0xffffff, r), -2.1, 1.9).satin(w2, (_x, _y, r) => mix(0xdff0f2, 0xffffff, r), -1.15, 1.9);
    p.body(bee, HONEY, 9);
    const band = (cx: number, h: number): S.Shape => S.blob(S.pts(cx - 2.6, 6 - h, cx + 2.6, 6 - h, cx + 3.4, 6, cx + 2.6, 6 + h, cx - 2.6, 6 + h, cx - 1.8, 6));
    p.satin(band(-2.6, 11), INK, 1.57, 1.8).satin(band(7, 9.6), INK, 1.57, 1.8);
    p.body(head, 0x5a3038, 5);
    p.bead(-17, 2.6, 2.1, 0xffffff).bead(-11.6, 2.6, 2.1, 0xffffff);
    p.line(S.curve(S.pts(-17, -2, -20, -7, -23, -8)), INK, 1.7).line(S.curve(S.pts(-12.5, -2.5, -13, -8, -15.5, -11)), INK, 1.7);
  }),
  // Round and round. This is where it comes from.
  'tumble-dryer': icon((p) => {
    const box = S.rect(-19, -22, 38, 44, 5), door = S.ellipse(0, 5, 14, 14), glass = S.ellipse(0, 5, 10.6, 10.6);
    p.under(box).body(box, IVORY, 6);
    p.line(S.pts(-17, -12.6, 17, -12.6), SHADE, 1.6);
    p.button(-12, -17, 3, HONEY, 2, null).line(S.pts(-4, -17.2, 13, -17.2), DEEP, 2.6);
    p.satin(door, (_x, y, r) => shade(DUCK, r * 0.08 - y * 0.001), 0.5, 1.8);
    p.satin(glass, 0x2f3d52, 0.2, 1.8);
    p.fluff(-2.6, 8, 5.4, 0.4).fluff(5, 1, 3.4);
    p.line(S.arc(0, 5, 9, 9, 3.5, 4.5), 0xffffff, 1.5, 0);
  }),
  // The long hand is a needle, and threaded.
  'stitch-in-time': icon((p) => {
    const rim = S.ellipse(0, 4, 18.6, 18.6, 0, 36), face = S.ellipse(0, 4, 14.2, 14.2, 0, 32), bow = S.arc(0, -18.6, 4.6, 4, 0, Math.PI * 2);
    p.line(bow, INK, 4.8).line(bow, HONEY, 2.4);
    p.under(rim).body(rim, HONEY, 4, Weave.Silk, 1).body(face, IVORY, 2, Weave.Linen);
    for (let i = 0; i < 4; i++) p.line(S.pts(Math.cos(i * 1.571) * 9.8, 4 + Math.sin(i * 1.571) * 9.8, Math.cos(i * 1.571) * 13, 4 + Math.sin(i * 1.571) * 13), INK, 2.3, 0);
    p.line(S.pts(0, 4, -7, -0.6), INK, 3.4);
    // It would not fit in the case.
    p.line(S.curve(S.pts(-9.4, 19.6, -15, 23.5, -21, 21, -22, 14)), RED, 2);
    p.line(S.pts(-10.4, 21.4, 13.6, -19), INK, 5.4).line(S.pts(-10, 20.8, 13, -18), STEEL, 3).line(S.pts(-8.8, 18.8, -7, 15.8), INK, 1.2, 0);
    p.bead(0, 4, 2.6, HONEY);
  }),
  // It was somebody else's first, and it has been mended.
  'hand-me-down': icon((p) => {
    const top = S.pts(-7, -12, -2.5, -9, 2.5, -9, 7, -12, 15, -8, 23, 3, 15.5, 9, 11.5, 4.5, 12, 21, -12, 21, -11.5, 4.5, -15.5, 9, -23, 3, -15, -8);
    p.line(S.curve(S.pts(0, -13, 0.4, -17, 4.4, -18, 3.6, -22, -1, -21.6)), INK, 4.4).line(S.curve(S.pts(0, -13, 0.4, -17, 4.4, -18, 3.6, -22, -1, -21.6)), HONEY, 2.1);
    p.under(top).body(top, DUCK, 6, Weave.Knit);
    for (const y of [2, 9, 16]) p.line(S.pts(-10.6, y, 10.6, y), IVORY, 2.4, 0.1);
    p.line(S.pts(-6, -10.6, -2, -7.6, 2, -7.6, 6, -10.6), IVORY, 2.6);
    const patch = S.xf(S.rect(-5.4, -5, 10.8, 10, 1.5), { rot: -0.18, x: 4, y: 11 });
    p.under(patch, 1).body(patch, ROSE, 2.5);
    for (const [a, b] of [[-1.6, 8], [4, 5], [9.6, 14], [4, 17]] as const) p.line(S.pts(a - 1.6, b - 0.8, a + 1.6, b + 0.8), INK, 1.5, 0.1);
  }),
  // Small, bigger, biggest.
  'one-size-up': icon((p) => {
    const doll = (x: number, h: number, c: Rgb): void => {
      const w = h * 0.31, y = 21, out = S.blob(S.pts(x, y - h, x + w * 0.62, y - h * 0.86, x + w * 0.62, y - h * 0.66, x + w, y - h * 0.34, x + w * 0.8, y, x - w * 0.8, y, x - w, y - h * 0.34, x - w * 0.62, y - h * 0.66, x - w * 0.62, y - h * 0.86), 5);
      p.under(out, 1.7).body(out, c, h * 0.13);
      p.satin(S.ellipse(x, y - h * 0.73, w * 0.44, h * 0.115), IVORY, 0.1, 1.5);
      const g = Math.max(0.8, h * 0.026);
      p.bead(x - w * 0.18, y - h * 0.74, g, INK).bead(x + w * 0.18, y - h * 0.74, g, INK);
      p.satin(S.ellipse(x, y - h * 0.27, w * 0.5, h * 0.15), IVORY, 0.6, 1.5);
      p.bead(x, y - h * 0.27, h * 0.06, HONEY);
    };
    doll(12, 42, DEEP);
    doll(-4.5, 29, HONEY);
    doll(-17, 18, ROSE);
  }),
  // You only forget to do this once.
  'knot-in-the-end': icon((p) => {
    const W = 6.4;
    // Over, under, over: an ordinary overhand knot, with its end coming apart.
    for (let i = 0; i < 7; i++) p.line(S.curve(S.pts(12, 14, 15 + (i % 3) * 1.4, 18 + (i % 2) * 2, 11 + i * 2, 22 + (i % 2))), i % 2 ? DUCK : 0xc4e2dc, 1.5);
    p.cord(S.curve(S.pts(-22, -14, -12, -12, -2, -4, 6, 6, 12, 15)), W, DUCK, 3);
    p.cord(S.curve(S.pts(-6, 14, -13, 8, -11, -1, -2, -6, 9, -10, 16, -4, 13, 5, 3, 9, -6, 14)), W, DUCK, 3);
    p.cord(S.pts(-5, -6.6, 1, -1), W, DUCK, 3);
    p.line(S.pts(9, 9.6, 14, 12.6), RED, 1.8, 0.2);
  }),
  // Somebody lives in there.
  'pocket-fluff': icon((p) => {
    const pocket = S.pts(-17, -4, 17, -4, 17, 12, 0, 23, -17, 12), hem = S.rect(-19, -7, 38, 8, 2);
    p.fluff(0, -10, 11.5);
    p.under(pocket).body(pocket, DEEP, 5, Weave.Denim);
    p.under(hem, 1.5).body(hem, DUCK, 3);
    p.e.run(p.at(S.pts(-13.5, 3.5, -13.5, 10.5, 0, 19, 13.5, 10.5, 13.5, 3.5)), IVORY, { w: 1.7, len: 4.4, gap: 2.8, shadow: 0.2 });
    p.line(S.pts(-15, -3, 15, -3), IVORY, 1.5, 0);
  }),
  // Goes everywhere with you, and catches on every door handle.
  'dressing-gown-cord': icon((p) => {
    const gown = S.pts(-6, -22, 6, -22, 11, -18.6, 13.6, -4, 16, 22, -16, 22, -13.6, -4, -11, -18.6), arm = S.blob(S.pts(9, -19.6, 14.4, -17.4, 21, -2, 21.6, 6, 15.4, 7.4, 11, -3), 3), cuff = S.pts(14.2, 2.6, 22, 1, 23, 7, 15, 9);
    p.under(arm).under(S.mirrorX(arm)).under(gown).under(cuff, 1.6).under(S.mirrorX(cuff), 1.6);
    p.body(arm, DEEP, 4).body(S.mirrorX(arm), DEEP, 4).body(gown, DEEP, 6);
    p.body(cuff, IVORY, 2).body(S.mirrorX(cuff), IVORY, 2);
    // A shawl collar, one side over the other.
    p.under(S.pts(6, -22.4, 1.6, -22.4, -4, 2, 1, 2), 0.9).body(S.blob(S.pts(7.4, -22, 2, -22.6, -1.4, -10, -4, 2, 1.6, 2, 5.4, -8), 4), IVORY, 2.5);
    p.under(S.blob(S.pts(-7.4, -22, -2, -22.6, 1.4, -10, 4.4, 2, -1.2, 2, -5, -8), 4), 0.9).body(S.blob(S.pts(-7.4, -22, -2, -22.6, 1.4, -10, 4.4, 2, -1.2, 2, -5, -8), 4), IVORY, 2.5);
    p.line(S.pts(1.8, 6, 2.2, 21), INK, 1.5, 0);
    p.cord(S.pts(-13, 3.6, 13, 3.6), 5, HONEY, 2.8);
    const end = (pts: S.Shape, x: number, y: number): void => {
      p.cord(pts, 3.8, HONEY, 2.8);
      for (let i = -2; i <= 2; i++) p.line(S.pts(x, y, x + i * 1.8, y + 6.6), INK, 3.4, 0.2);
      for (let i = -2; i <= 2; i++) p.line(S.pts(x, y, x + i * 1.7, y + 6.2), i % 2 ? HONEY : 0xf9dc9c, 2, 0);
      p.bead(x, y, 2.8, 0xf6cf78);
    };
    end(S.curve(S.pts(-1, 4, -5, 8, -6.4, 13.4)), -6.4, 14);
    end(S.curve(S.pts(0, 4, 4.4, 7.4, 6.4, 11)), 6.6, 11.6);
    p.bead(-0.4, 4, 4.4, HONEY);
  }),
  // For their own safety.
  playpen: icon((p) => {
    p.fluff(-13, -11.4, 5.6, 0.5).fluff(13.4, -11, 5, -0.5).fluff(0.4, -13, 8);
    const rail = S.rect(-23, -8.4, 46, 6, 3), foot = S.rect(-23, 16, 46, 6, 3);
    p.e.fabric(p.at(S.rect(-21, -4, 42, 22)), { color: INK, weave: Weave.Felt, puff: 1, lift: 0.3, shadow: 0.2 });
    for (const x of [-19, -9.5, 0, 9.5, 19]) p.cord(S.pts(x, -4, x, 18), 3.8, IVORY, 0);
    for (const [x, c] of [[-9.5, HONEY], [0, DUCK], [9.5, ROSE]] as const) p.bead(x, 6.5, 3.6, c);
    p.under(rail, 1.6).under(foot, 1.6).body(rail, IVORY, 3).body(foot, IVORY, 3);
  }),
  // Cheese is traditional.
  'lint-trap': icon((p) => {
    const tilt = 0.2, T = (q: S.Shape): S.Shape => S.xf(q, { rot: tilt }), board = T(S.rect(-14.5, -22, 29, 44, 2.5)), wire = T(S.pts(-10.4, 0, -10.4, -17.4, 10.4, -17.4, 10.4, 0));
    p.under(board).body(board, WOOD, 3, Weave.Corduroy);
    p.line(wire, INK, 5.2).line(wire, STEEL, 2.8);
    for (let i = 0; i < 7; i++) {
      const x = -11.4 + i * 3.8;
      p.line(T(S.pts(x - 0.9, 4, x + 0.9, -3.6)), INK, 4.4, 0);
    }
    for (let i = 0; i < 7; i++) {
      const x = -11.4 + i * 3.8;
      p.line(T(S.pts(x - 0.9, 3.4, x + 0.9, -3)), STEEL, 2.4, 0);
    }
    p.fluff(-1.6, 8.6, 9.6);
  }),
  // Bought with a thumb's width at the toe, and something has got on with it.
  'room-to-grow': icon((p) => {
    const shoe = S.blob(S.pts(-19, -5, -14, -6.6, -10, 2, 0, 3.4, 5, -1.6, 13, 0.6, 21, 6, 22, 14, 0, 15, -20, 14, -21.4, 5), 5), sole = S.rect(-22, 13, 45, 6.6, 3), in_ = S.ellipse(-6.4, -0.6, 9.6, 4.4, 0.12);
    p.under(in_, 2.4).under(shoe).under(sole);
    p.satin(in_, 0x24141c, 0.1);
    p.cord(S.curve(S.pts(-6, 1, -7.4, -6, -4, -13)), 2.4, LEAF, 2.4);
    for (const [x, y, a, l] of [[-4.6, -11, -0.42, 17], [-5, -10.4, -2.62, 15]] as const) {
      const q = S.leaf(x, y, l, 10.4, a, 0.55);
      p.under(q, 1.6).satin(q, (_x, _y, r) => mix(LEAF, 0xd4e3a0, r * 0.7), a + 0.6, 1.8);
    }
    p.body(shoe, DEEP, 7).body(sole, IVORY, 2);
    p.cord(S.curve(S.pts(-16.6, 4, -6, 1.4, 4.4, 5)), 4, DUCK, 2);
    p.button(5.4, 5.2, 3.8, HONEY, 2, null);
    p.line(S.curve(S.pts(12, 4.4, 17.4, 6.6, 19.4, 10.6)), 0x9fd0ca, 1.8, 0);
  }),
};
