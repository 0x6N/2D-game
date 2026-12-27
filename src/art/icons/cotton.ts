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
  // Something at each end, and it hardly matters what goes in the middle.
  apron: icon((p) => {
    const end = [...S.curve(S.pts(-12, -7, -13.6, 4, -17.6, 11, -23.4, 14.4)), -23.4, 19, -12, 19];
    // Three of them, and none the same height.
    for (const [x, w, h, c, trim] of [[-11.6, 7.8, 34, DUCK, IVORY], [-3.4, 6.6, 28, HONEY, INK], [3.6, 7.8, 38, IVORY, DEEP]] as const) {
      const q = S.rect(x, 18.6 - h, w, h, 1.2);
      p.under(q, 1.4).body(q, c, 3.4, Weave.Linen);
      for (const y of [18.6 - h + 4.4, 18.6 - h + 8.8, 12]) p.satin(S.rect(x + 0.4, y, w - 0.8, 2.4), trim, 1.57, 1.5);
    }
    for (const q of [end, S.mirrorX(end)]) p.under(q, 1.7).body(q, WOOD, 4.4, Weave.Corduroy);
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
  // Mind your eyes.
  'carpet-beater': icon((p) => {
    const T = (q: S.Shape): S.Shape => S.xf(q, { rot: 0.7, x: 3, y: 2 });
    // One length of cane in a trefoil: six arcs, under and over by turns.
    const arc = (k: number): S.Shape => {
      const out: number[] = [];
      for (let i = -1; i <= 13; i++) {
        const t = ((k + i / 12) * Math.PI) / 3;
        out.push((Math.sin(t) + 2 * Math.sin(2 * t)) * 5, (Math.cos(t) - 2 * Math.cos(2 * t)) * 5 - 9);
      }
      return out;
    };
    p.cord(T(S.pts(0, 0, 0, 28)), 4.6, WOOD, 3);
    for (const k of [0, 2, 4]) p.cord(T(arc(k)), 3.5, HONEY, 2.8);
    for (const k of [1, 3, 5]) p.cord(T(arc(k)), 3.5, HONEY, 2.8);
    for (const y of [2.6, 5.8, 9]) p.line(T(S.pts(-2.8, y + 0.7, 2.8, y - 0.7)), IVORY, 1.8, 0);
    p.fluff(-15.6, -11.4, 6.2, 0.4);
    p.bead(-7.4, -19.6, 1.4, 0xe9e2f0).bead(-19.6, -1.4, 1.3, 0xe9e2f0).bead(-13.4, 2.4, 1, 0xe9e2f0);
  }),
  // Half undone, and off.
  'on-the-fly': icon((p) => {
    for (const k of [-1, 1]) {
      const wing = S.pts(k * 4, -3, k * 10.5, -14, k * 22.4, -18, k * 20.6, -10.4, k * 22, -6.6, k * 17.6, -1.6, k * 17.4, 2.6, k * 11, 5.4, k * 4, 6);
      p.under(wing).body(wing, IVORY, 6);
      p.line(S.pts(k * 8, -3.4, k * 18.4, -12.6), 0xc9bda6, 1.7, 0.1).line(S.pts(k * 8, 0.6, k * 17.4, -5), 0xc9bda6, 1.7, 0.1);
    }
    const side = (k: number): number[] => S.pts(k * 10.6, -22, k * 5.4, -22, k * 0.4, -1, k * 0.4, 22, k * 5.4, 22, k * 5.4, 0.6);
    for (const k of [-1, 1]) p.under(side(k), 1.6);
    for (const k of [-1, 1]) p.body(side(k), DUCK, 3);
    for (let y = 7; y < 21.5; y += 3.1) p.line(S.pts(-2.7, y, 2.7, y), STEEL, 2, 0.1);
    for (let i = 0; i < 6; i++) for (const k of [-1, 1]) p.line(S.pts(k * (5.2 - i * 0.84), -20 + i * 3.5, k * (2.9 - i * 0.84), -20.4 + i * 3.5), STEEL, 1.9, 0.1);
    const slide = S.rect(-4.4, -2.4, 8.8, 7.4, 2), pull = S.rect(-2.2, 5, 4.4, 10.4, 1.6);
    p.under(slide, 1.4).under(pull, 1.4).body(pull, HONEY, 3, Weave.Silk, 1).body(slide, HONEY, 4, Weave.Silk, 1);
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
  // Nobody has been up there since the spring.
  cobwebs: icon((p) => {
    const n = 7, spin = -1.42, at = (i: number, r: number): [number, number] => [Math.cos(spin + (i / n) * Math.PI * 2) * r, Math.sin(spin + (i / n) * Math.PI * 2) * r];
    const ring = (r: number): S.Shape => {
      const out: number[] = [];
      for (let i = 0; i < n; i++) {
        const [x0, y0] = at(i, r), [x1, y1] = at(i + 1, r);
        // Each strand sags in toward the middle.
        for (let j = 0; j < 6; j++) {
          const u = j / 6, k = 1 - Math.sin(u * Math.PI) * 0.15;
          out.push((x0 + (x1 - x0) * u) * k, (y0 + (y1 - y0) * u) * k);
        }
      }
      return [...out, out[0]!, out[1]!];
    };
    for (const pass of [0, 1]) {
      for (let i = 0; i < n; i++) p.line(S.pts(0, 0, ...at(i, 23.4)), pass ? IVORY : INK, pass ? 1.9 : 4.4, pass ? 0.1 : 0.3);
      for (const r of [7.4, 13.6, 20]) p.line(ring(r), pass ? IVORY : INK, pass ? 1.7 : 4, pass ? 0.1 : 0.3);
    }
    p.fluff(7.6, 7.4, 6.6, -0.4);
    p.bead(-9.4, -13, 1.2, 0xffffff).bead(11.6, -9.6, 1, 0xffffff);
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
  // There was only the one when you went to bed.
  'dust-bunnies': icon((p) => {
    const bunny = (x: number, y: number, r: number, lean: number, flop: number): void => {
      for (const k of [-1, 1]) {
        const a = -Math.PI / 2 + lean + k * 0.3, q = S.leaf(x + k * r * 0.42, y - r * 0.55, r * 1.75, r * 0.66, a, 0.6);
        p.under(q, 1.7).satin(q, (_x, _y, v) => mix(FLUFF, 0xffffff, v * 0.7), a + 0.5, 1.8);
        p.satin(S.leaf(x + k * r * 0.46, y - r * 0.85, r * 1.18, r * 0.27, a, 0.6), ROSE, a, 1.5);
      }
      if (flop) {
        const tip = S.leaf(x + r * 0.95, y - r * 1.85, r * 0.95, r * 0.56, 0.9, 0.5);
        p.under(tip, 1.5).satin(tip, (_x, _y, v) => mix(FLUFF, 0xffffff, v * 0.6), 1.4, 1.8);
      }
      p.fluff(x, y, r);
      p.bead(x, y + r * 0.24, Math.max(1, r * 0.11), 0xd98d88);
    };
    bunny(13.4, 13, 7, 0.24, 0);
    bunny(-5.4, 8.6, 12, -0.08, 0);
  }),
};
