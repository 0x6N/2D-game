// Denim's icons: work clothes, and what is kept in them. Washed-out blue, brass, copper, leather and steel, each with a dark edge
// so that it keeps its shape on a navy disc and very small. The only red is one end of thread.
import type { Icon } from '../../view/mapview.ts';
import { type Emb, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';

const INK: Rgb = 0x0c1424, WASH: Rgb = 0x8fb3df, BLUE: Rgb = 0x6890c8, PALE: Rgb = 0xdbe6f0, GOLD: Rgb = 0xe9b44c, BRASS: Rgb = 0xe6b95e, COPPER: Rgb = 0xdd8a52;
const LEATHER: Rgb = 0xc48448, TAN: Rgb = 0xe0ac6e, WOOD: Rgb = 0xd7a063, STEEL: Rgb = 0xd3dce5, IVORY: Rgb = 0xf8edd6, FLUFF: Rgb = 0xe2dae8, RED: Rgb = 0xd2332e;

/** Draws in the icon's own units: 23 is the edge. */
class Pen {
  constructor(readonly e: Emb, private readonly x: number, private readonly y: number, private readonly s: number) {}
  at(p: S.Shape): S.Shape {
    return S.xf(p, { x: this.x, y: this.y, s: this.s });
  }
  /** Dark felt under a shape, a little larger than it: the edge that makes it readable. */
  under(p: S.Shape, by = 1.9): this {
    this.e.fabric(this.at(S.offset(p, by)), { color: INK, weave: Weave.Felt, puff: 2 * this.s, lift: 0.4, shadow: 0.5 });
    return this;
  }
  /** A stuffed piece of something. */
  body(p: S.Shape, color: Rgb, puff = 6, weave: Weave = Weave.Felt, gloss = 0, lift = 0.95): this {
    this.e.fabric(this.at(p), { color, weave, puff: puff * this.s, lift, shadow: 0.3, gloss, pitch: weave === Weave.Denim ? 1.25 * this.s : undefined });
    return this;
  }
  /** Both at once. */
  piece(p: S.Shape, color: Rgb, puff = 6, weave: Weave = Weave.Felt, gloss = 0): this {
    return this.under(p).body(p, color, puff, weave, gloss);
  }
  satin(p: S.Shape, c: Rgb | ((x: number, y: number, r: number) => Rgb), ang = 0, w = 1.7): this {
    this.e.satin(this.at(p), c, ang, { w: w * this.s, shadow: 0.3, len: 60 });
    return this;
  }
  line(p: S.Shape, c: Rgb, w: number, shadow = 0.35): this {
    this.e.stem(this.at(p), c, { w: w * this.s, shadow, len: w * 2.6 * this.s });
    return this;
  }
  /** Topstitching. */
  top(p: S.Shape, c: Rgb = GOLD, w = 1.5, closed = false): this {
    this.e.run(this.at(p), c, { w: w * this.s, len: 3.3 * this.s, gap: 1.5 * this.s, closed, shadow: 0.35 });
    return this;
  }
  /** A round cord with its own dark edge. */
  cord(p: S.Shape, w: number, c: Rgb, edge = 2.8): this {
    if (edge > 0) this.e.satinPath(this.at(p), (w + edge) * this.s, INK, { w: 1.8 * this.s, slant: 0, shadow: 0.35, jitter: 0 });
    this.e.satinPath(this.at(p), w * this.s, (_x, _y, r) => shade(c, (r - 0.5) * 0.06), { w: 1.7 * this.s, slant: 0.5, shadow: 0.1, jitter: 0.05 });
    return this;
  }
  /** A straight bar of something solid, from one point to another. */
  bar(x0: number, y0: number, x1: number, y1: number, w: number, c: Rgb, weave: Weave = Weave.Corduroy, gloss = 0.2): this {
    const l = Math.hypot(x1 - x0, y1 - y0);
    return this.piece(S.xf(S.rect(0, -w / 2, l, w, w * 0.3), { rot: Math.atan2(y1 - y0, x1 - x0), x: x0, y: y0 }), c, w * 0.45, weave, gloss);
  }
  bead(x: number, y: number, r: number, c: Rgb): this {
    this.e.bead(this.x + x * this.s, this.y + y * this.s, r * this.s, c);
    return this;
  }
  button(x: number, y: number, r: number, c: Rgb, holes = 4, thread: Rgb | null = INK, rot = 0.5): this {
    this.e.button(this.x + x * this.s, this.y + y * this.s, r * this.s, c, holes, rot, thread);
    return this;
  }
  /** A copper rivet: washer, dome, and the light on it. */
  rivet(x: number, y: number, r: number): this {
    this.under(S.ellipse(x, y, r, r), 1.5).body(S.ellipse(x, y, r, r), COPPER, r * 0.35, Weave.Silk, 1);
    this.body(S.ellipse(x, y, r * 0.56, r * 0.56), shade(COPPER, 0.1), r * 0.5, Weave.Silk, 1, 1.2);
    return this.bead(x - r * 0.2, y - r * 0.24, r * 0.17, 0xffe9cf);
  }
  /** A ball of fluff with somebody in it. */
  fluff(x: number, y: number, r: number, look = 0, flat = 1): this {
    const e = this.e, n = Math.round(14 + r * 1.6);
    this.under(S.ellipse(x, y, r * 1.02, r * 0.98 * flat), 1.8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + e.rnd() * 0.2, k = 1.1 + e.rnd() * 0.16, c = Math.cos(a), q = Math.sin(a) * flat;
      e.line(this.x + (x + c * r * 0.6) * this.s, this.y + (y + q * r * 0.6) * this.s, this.x + (x + c * r * k + q * 1.4) * this.s, this.y + (y + q * r * k - c * 1.4) * this.s, mix(FLUFF, 0xffffff, e.rnd() * 0.5), { w: 1.9 * this.s, shadow: 0.2 });
    }
    e.paint(this.at(S.ellipse(x, y, r * 0.86, r * 0.84 * flat)), (_x, _y, v) => mix(FLUFF, 0xffffff, v * 0.75), (px, py) => Math.atan2(py - this.y - y * this.s, px - this.x - x * this.s) + 1.2, { w: 2 * this.s, len: r * 0.8 * this.s, shadow: 0.15 });
    const g = Math.max(1.4, r * 0.2), d = r * 0.36;
    return this.bead(x - d + look, y - r * 0.05, g, 0x1b1a2c).bead(x + d + look, y - r * 0.05, g, 0x1b1a2c);
  }
}
const icon = (f: (p: Pen) => void): Icon => (e, x, y, s) => f(new Pen(e, x, y, s));

export const DENIM_ICONS: Record<string, Icon> = {
  // Trousers, and what has been done about the knees.
  'double-knee': icon((p) => {
    const legs = S.pts(-12, -21, 12, -21, 14.5, -4, 16, 21, 3.4, 21, 0.6, -3, -0.6, -3, -3.4, 21, -16, 21, -14.5, -4);
    p.piece(legs, BLUE, 6, Weave.Denim);
    p.top(S.pts(-11.4, -16.6, 11.4, -16.6), GOLD, 1.4).top(S.pts(-14, 18.2, -4.6, 18.2), GOLD, 1.4).top(S.pts(4.6, 18.2, 14, 18.2), GOLD, 1.4);
    for (const k of [-1, 1]) {
      const q = S.xf(S.rect(-5.2, -5.6, 10.4, 11.2, 2), { x: k * 8.9, y: 5, rot: k * -0.06 });
      p.under(q, 1.1).body(q, GOLD, 3.4).top(S.offset(q, -1.7), IVORY, 1.3, true);
    }
  }),
  // One at each corner, and it is not going anywhere.
  rivets: icon((p) => {
    const R = (q: S.Shape): S.Shape => S.xf(q, { rot: -0.1 }), q = R(S.rect(-20, -20, 40, 40, 5));
    p.piece(q, BLUE, 7, Weave.Denim).top(R(S.rect(-17, -17, 34, 34, 3)), GOLD, 1.6, true);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const c = R([i * 9.4, j * 9.4]);
      p.rivet(c[0]!, c[1]!, 5.6);
    }
  }),
  // A glove, made into a fist.
  knuckles: icon((p) => {
    const wrist = S.pts(-8, 8, 10, 8, 11.5, 22, -8.5, 22), back = S.blob(S.pts(-14, -8, 0, -11, 14, -8, 15.5, 3, 11, 12, -9, 12, -15.5, 3));
    p.piece(wrist, WASH, 4, Weave.Denim).top(S.pts(-7, 18.8, 10, 18.8));
    p.piece(back, LEATHER, 8);
    for (let i = 0; i < 4; i++) {
      const f = S.rect(-15.4 + i * 7.7, -16.5, 7.4, 15.5, 3.6);
      p.under(f, 1).body(f, i % 2 ? shade(TAN, 0.02) : TAN, 4.4);
    }
    const thumb = S.xf(S.rect(-10, -4, 20, 8, 4), { x: -4, y: 5.4, rot: -0.12 });
    p.under(thumb, 1.2).body(thumb, TAN, 4.6);
  }),
  // Hanging by a thread.
  'loose-button': icon((p) => {
    p.line(S.curve(S.pts(3, -23, 1, -17, 6, -12, 3, -5, 1, 2)), INK, 4).line(S.curve(S.pts(3, -23, 1, -17, 6, -12, 3, -5, 1, 2)), RED, 2);
    p.under(S.ellipse(0, 5, 17, 17), 1.8).button(0, 5, 17, BRASS, 4, null, 0.35);
    p.line(S.pts(-4, 1, 5, 9), RED, 2.6).line(S.curve(S.pts(5, 9, 11, 16, 7, 21, 12, 24)), RED, 2);
  }),
  // Five of them. Somebody is counting.
  'bar-tack': icon((p) => {
    for (let i = 0; i < 4; i++) p.cord(S.pts(-13.5 + i * 9, -17, -13.5 + i * 9, 17), 5, IVORY, 3);
    p.cord(S.pts(-21, 11, 21, -11), 5, GOLD, 3);
  }),
  // It has been done before, and it has worked before.
  tray: icon((p) => {
    const T = (q: S.Shape): S.Shape => S.xf(q, { rot: 0.12, y: -1 }), tray = T(S.rect(-14.5, -22, 29, 28, 6)), well = T(S.rect(-10.8, -15.4, 21.6, 20, 3.4)), grip = T(S.rect(-5, -20.4, 10, 3, 1.5));
    const seat = S.blob(S.pts(-15, -3, 0, -4.4, 15, -3, 19, 9, 18, 22, 3.4, 22, 0, 17, -3.4, 22, -18, 22, -19, 9), 5);
    p.piece(tray, STEEL, 3.4, Weave.Silk, 1).body(well, 0x9fb1c4, 2.4, Weave.Silk, 1, -0.7).body(grip, INK, 1, Weave.Felt, 0, 0.2);
    p.line(T(S.pts(-7.4, -6, -1.4, -12.6)), 0xf4f8fc, 1.8, 0).line(T(S.pts(-3.4, -5.6, 2, -11.6)), 0xf4f8fc, 1.2, 0);
    p.piece(seat, BLUE, 8, Weave.Denim);
    p.top(S.pts(-15.4, 0.8, 15.4, 0.8));
    p.line(S.pts(0, 1.6, 0, 17), INK, 1.4, 0);
    for (const k of [-1, 1]) {
      const q = S.pts(k * 9 - 5, 5, k * 9 + 5, 5, k * 9 + 5, 13, k * 9, 16, k * 9 - 5, 13);
      p.under(q, 0.9).body(q, WASH, 2, Weave.Denim).top(S.pts(k * 9 - 3.8, 7.4, k * 9 + 3.8, 7.4), GOLD, 1.2);
    }
  }),
  gong: icon((p) => {
    p.bar(-17.4, 22, -17.4, -19, 4, WOOD).bar(17.4, 22, 17.4, -19, 4, WOOD).bar(-22.6, -18.6, 22.6, -18.6, 4.6, WOOD);
    p.line(S.pts(-7, -18, -6, -8), IVORY, 1.6).line(S.pts(7, -18, 6, -8), IVORY, 1.6);
    const g = S.ellipse(0, 3, 14.4, 14.4, 0, 36);
    p.piece(g, BRASS, 5, Weave.Silk, 1).line(S.arc(0, 3, 10, 10, 0, Math.PI * 2, 28), 0xa9762c, 1.3, 0);
    p.body(S.ellipse(0, 3, 5.4, 5.4), 0xf4d488, 4, Weave.Silk, 1, 1.2);
    p.bar(22, 22, 8, 9.4, 3, TAN).under(S.ellipse(6.6, 8, 5.4, 5.4), 1.4).body(S.ellipse(6.6, 8, 5.4, 5.4), IVORY, 5);
  }),
  // A horseshoe, and everything in the drawer that felt like coming along.
  magnet: icon((p) => {
    const u = S.pts(...S.arc(0, -1, 15.5, 15.5, Math.PI, Math.PI * 2, 18), 15.5, 12, 6, 12, 6, -1, ...S.arc(0, -1, 6, 6, Math.PI * 2, Math.PI, 12), -6, 12, -15.5, 12);
    p.piece(u, GOLD, 5);
    for (const k of [-1, 1]) {
      const q = S.rect(k * 10.75 - 4.75, 5.5, 9.5, 8, 1);
      p.under(q, 1).body(q, STEEL, 3, Weave.Silk, 1);
    }
    for (const [x, y, r] of [[-13, 20, 0.3], [-7, 21, -0.2], [9, 20.6, -0.35], [14.4, 20, 0.15]] as const) p.line(S.xf(S.pts(0, -4, 0, 4), { x, y, rot: r }), INK, 3.6).line(S.xf(S.pts(0, -4, 0, 4), { x, y, rot: r }), STEEL, 1.8);
  }),
  // That will come in.
  'back-pocket': icon((p) => {
    const C = (q: S.Shape): S.Shape => S.xf(q, { rot: 0.14, x: 1, y: -10 }), drum = C(S.rect(-7, -8, 14, 18, 1)), lid = C(S.rect(-10.4, -13, 20.8, 6, 2.4));
    p.line(S.curve(S.pts(7, -9, 13, -12, 17, -16, 21, -13, 19, -8)), INK, 4.2).line(S.curve(S.pts(7, -9, 13, -12, 17, -16, 21, -13, 19, -8)), RED, 2);
    p.under(drum).body(drum, IVORY, 3, Weave.Linen);
    for (const y of [-3.4, -0.4]) p.line(C(S.pts(-7, y, 7, y + 0.8)), RED, 2, 0.2);
    p.piece(lid, WOOD, 3, Weave.Corduroy);
    const q = S.pts(-17, -8, 17, -8, 16.4, 13, 0, 22.6, -16.4, 13);
    p.piece(q, BLUE, 6, Weave.Denim);
    p.top(S.pts(-15.6, -4.6, 15.6, -4.6)).top(S.pts(-14.2, -1, -13.8, 11.6, 0, 19.6, 13.8, 11.6, 14.2, -1));
    p.top(S.pts(-12.6, 7.4, 0, 2.4, 12.6, 7.4), GOLD, 1.5);
    p.rivet(-13.4, -5.4, 2.7).rivet(13.4, -5.4, 2.7);
  }),
  bootstraps: icon((p) => {
    for (const k of [-10, 2]) p.piece(S.rect(k - 4.8, -22, 9.6, 14, 4.6), GOLD, 2).body(S.rect(k - 1.7, -19, 3.4, 10, 1.7), INK, 1, Weave.Felt, 0, 0.2);
    const boot = S.blob(S.pts(-15, -13, 7, -13, 7, 1, 14, 5, 21, 9, 21, 16, -14, 16, -15.6, 3), 5), sole = S.rect(-15.5, 14.5, 37.5, 6, 2);
    p.piece(boot, LEATHER, 8);
    p.piece(sole, 0x6b4a35, 2.4);
    p.top(S.pts(-14, -9.8, 6.4, -9.8), IVORY, 1.4);
    for (const y of [-5, -0.4, 4]) p.line(S.pts(1.4 + (y + 5) * 0.3, y, 8 + (y + 5) * 0.62, y - 2), INK, 3).line(S.pts(1.4 + (y + 5) * 0.3, y, 8 + (y + 5) * 0.62, y - 2), IVORY, 1.7);
  }),
  // Everything ends up in there.
  'turn-ups': icon((p) => {
    p.piece(S.pts(-16, -22, 16, -22, 17.6, 9, 3, 9, 0, -10, -3, 9, -17.6, 9), BLUE, 7, Weave.Denim).top(S.pts(-13.4, -21, -14.8, 4)).top(S.pts(13.4, -21, 14.8, 4));
    p.fluff(8.4, 1.6, 6.8, 0).button(-9.4, 2.6, 5.6, BRASS, 2, INK, 0.9);
    for (const k of [-1, 1]) {
      const q = S.pts(k * 10.6 - 9.4, 5.6, k * 10.6 + 9.4, 5.6, k * 10.6 + 9.8, 20, k * 10.6 - 9.8, 20);
      p.piece(S.offset(q, -0.4), 0x93b6e2, 5, Weave.Denim).top(S.pts(k * 10.6 - 8, 16.4, k * 10.6 + 8, 16.4), 0xb9772e, 1.7);
    }
  }),
  // Mind your fingers.
  'button-press': icon((p) => {
    const base = S.rect(-20, 14.6, 40, 7, 2), beam = S.rect(-19, -10, 38, 7, 2);
    for (const k of [-1, 1]) p.bar(k * 16.4, 17, k * 16.4, -7, 4.6, STEEL, Weave.Silk, 1);
    p.piece(base, STEEL, 3, Weave.Silk, 1).piece(beam, STEEL, 3, Weave.Silk, 1);
    p.fluff(0, 8.4, 9.4, 0, 0.6);
    p.bar(0, -5, 0, 1, 5.6, STEEL, Weave.Silk, 1).piece(S.rect(-12, -0.6, 24, 4.4, 1.5), STEEL, 2, Weave.Silk, 1);
    p.under(S.ellipse(0, -11.6, 9.4, 9.4)).button(0, -11.6, 9.4, GOLD, 4, INK, 0.2);
  }),
  // Four so far.
  notches: icon((p) => {
    p.piece(S.rect(-23, -9.4, 46, 18.8, 2.4), LEATHER, 6);
    p.top(S.pts(-21, 6.4, -16, 6.4), 0xf0cf9c, 1.4).top(S.pts(9, 6.4, 22, 6.4), 0xf0cf9c, 1.4);
    for (let i = 0; i < 4; i++) p.satin(S.pts(8.6 + i * 4, -11, 11.8 + i * 4, -11, 10.2 + i * 4, -4.4), INK, 0, 1.2);
    p.piece(S.rect(-15, -14.4, 21, 28.8, 5), BRASS, 4, Weave.Silk, 1).body(S.rect(-9.8, -9, 10.8, 18, 2), INK, 1, Weave.Felt, 0, 0.2);
    p.body(S.rect(-9.8, -8, 10.8, 16, 0.6), shade(LEATHER, -0.1), 2).bar(-12.4, 0, 3.6, 0, 3.4, 0xf4d488, Weave.Silk, 1);
  }),
  'hammer-loop': icon((p) => {
    p.bar(-15.4, 21.6, 7, -9, 5.4, WOOD);
    const head = S.xf(S.pts(-15, -5, 3, -5, 3, -4, 13, -8, 17, -4, 6, 2, 3, 5, -4, 5, -5, 4, -15, 5), { x: 8.6, y: -12, rot: 0.62 });
    p.piece(head, STEEL, 4, Weave.Silk, 1);
    const loop = S.xf(S.rect(-12, -5, 24, 10, 2), { x: -5.6, y: 8.4, rot: 0.6 });
    p.piece(loop, BLUE, 3.4, Weave.Denim).top(S.xf(S.pts(-10.6, -2.6, 10.6, -2.6), { x: -5.6, y: 8.4, rot: 0.6 })).top(S.xf(S.pts(-10.6, 2.6, 10.6, 2.6), { x: -5.6, y: 8.4, rot: 0.6 }));
  }),
};
