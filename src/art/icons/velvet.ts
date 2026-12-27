// Velvet's icons: the costume rail and the props table. Ivory, stage gold and two shades of greasepaint on very dark plum,
// each with a dark edge of its own so that it holds together at the size of a thumbnail. No red: that is hers.
import type { Icon } from '../../view/mapview.ts';
import { type Emb, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';

const INK: Rgb = 0x220a20, IVORY: Rgb = 0xfaf1dc, CREAM: Rgb = 0xe3d0b4, GOLD: Rgb = 0xf0c06a, ROSE: Rgb = 0xe08fa9, WINE: Rgb = 0xb0587f, MAUVE: Rgb = 0xb98bd0, TEAL: Rgb = 0x79c2ba, DEEP: Rgb = 0x3f8586;
type Tint = Rgb | ((x: number, y: number, r: number) => Rgb);

/** A pencil that works in the icon's own units: 23 is the edge of the felt. */
class Hand {
  constructor(readonly e: Emb, private readonly x: number, private readonly y: number, readonly s: number) {}
  to(p: S.Shape): S.Shape {
    return S.xf(p, { x: this.x, y: this.y, s: this.s });
  }
  private tint(c: Tint): Tint {
    return typeof c === 'number' ? c : (px, py, r) => c((px - this.x) / this.s, (py - this.y) / this.s, r);
  }
  /** Dark felt behind a shape. */
  edge(p: S.Shape, by = 1.8): this {
    this.e.fabric(this.to(S.offset(p, by)), { color: INK, weave: Weave.Felt, puff: 2 * this.s, lift: 0.4, shadow: 0.5 });
    return this;
  }
  /** A stuffed piece of cloth. */
  cloth(p: S.Shape, color: Rgb, puff = 6, weave: Weave = Weave.Felt, gloss = 0): this {
    this.e.fabric(this.to(p), { color, weave, puff: puff * this.s, lift: 0.85, shadow: 0.2, gloss });
    return this;
  }
  piece(p: S.Shape, color: Rgb, puff = 6, weave: Weave = Weave.Felt, by = 1.8): this {
    return this.edge(p, by).cloth(p, color, puff, weave);
  }
  satin(p: S.Shape, c: Tint, ang = 0, w = 1.7): this {
    this.e.satin(this.to(p), this.tint(c), ang, { w: w * this.s, shadow: 0.25, len: 60 });
    return this;
  }
  line(p: S.Shape, c: Rgb, w: number, shadow = 0.25): this {
    this.e.stem(this.to(p), c, { w: w * this.s, shadow, len: w * 2.6 * this.s });
    return this;
  }
  /** A cord of any width with its own dark edge. */
  cord(p: S.Shape, w: number | ((t: number) => number), c: Tint, edge = 3.2, slant = 0.5): this {
    const k = (t: number): number => (typeof w === 'number' ? w : w(t));
    if (edge > 0) this.e.satinPath(this.to(p), (t) => (k(t) + edge) * this.s, INK, { w: 1.8 * this.s, slant: 0, shadow: 0.35, jitter: 0 });
    this.e.satinPath(this.to(p), (t) => k(t) * this.s, this.tint(c), { w: 1.7 * this.s, slant, shadow: 0.1, jitter: 0.05 });
    return this;
  }
  bead(x: number, y: number, r: number, c: Rgb, edge = 1.3): this {
    if (edge > 0) this.e.satin(this.to(S.ellipse(x, y, r + edge, r + edge)), INK, 0.4, { w: 1.6 * this.s, shadow: 0.3 });
    this.e.bead(this.x + x * this.s, this.y + y * this.s, r * this.s, c);
    return this;
  }
  button(x: number, y: number, r: number, c: Rgb = GOLD, holes = 4, edge = 1.3): this {
    if (edge > 0) this.e.satin(this.to(S.ellipse(x, y, r + edge, r + edge)), INK, 0.4, { w: 1.6 * this.s, shadow: 0.3 });
    this.e.button(this.x + x * this.s, this.y + y * this.s, r * this.s, c, holes, 0.5, INK);
    return this;
  }
  flower(x: number, y: number, r: number, c: Rgb, mid: Rgb): this {
    this.e.flower(this.x + x * this.s, this.y + y * this.s, r * this.s, c, mid, 5, { w: 1.6 * this.s, shadow: 0.3 });
    return this;
  }
  /** Four points of light. */
  glint(x: number, y: number, r: number, c: Rgb = IVORY): this {
    return this.satin(S.star(x, y, r, r * 0.26, 4), c, 0.785, 1.3);
  }
}
const icon = (f: (h: Hand) => void): Icon => (e, x, y, s) => f(new Hand(e, x, y, s));
const flip = (p: S.Shape, about = 0): S.Shape => S.mirrorX(p, about);
/** A sleeve: a stuffed tube along a path. */
const tube = (path: S.Shape, w: number): S.Shape => {
  const a: S.Shape = [], b: S.Shape = [];
  for (const p of S.resample(path, 2.2)) {
    a.push(p.x - (p.ty * w) / 2, p.y + (p.tx * w) / 2);
    b.unshift(p.x + (p.ty * w) / 2, p.y - (p.tx * w) / 2);
  }
  return [...a, ...b];
};

export const VELVET_ICONS: Record<string, Icon> = {
  // Knees. They have met.
  'stage-fright': icon((h) => {
    // Shins first, so that the thighs come down in front and the knees are the point of it.
    const thigh = S.blob(S.pts(-14, -17, -3.4, -17, 0, -4, -0.4, 2.6, -6, 4.4, -9.4, 0, -13, -9), 5), shin = S.curve(S.pts(-5, 1, -9, 8, -12.4, 17)), hoop = (_x: number, y: number): Rgb => (Math.floor((y + 40.6) / 4.4) % 2 ? IVORY : WINE);
    for (const p of [shin, flip(shin)]) h.cord(p, (t) => 7.4 - t * 1.6, hoop, 3.4, 0);
    for (const p of [thigh, flip(thigh)]) h.edge(p, 1.5);
    for (const p of [thigh, flip(thigh)]) h.satin(p, hoop, 0, 1.7);
    h.line(S.pts(0, -5, 0, 2.4), INK, 1.7, 0);
    for (const d of [-1, 1]) h.piece(S.blob(S.pts(d * 17, 17, d * 10, 15.4, d * 3.6, 19, d * 4, 22.6, d * 16, 22.8, d * 18.6, 20.6)), GOLD, 3, Weave.Silk);
    const hems = [-11.4, -4, 4, 11.4];
    for (const x of hems) h.edge(S.ellipse(x, -13.6, 4.6, 3.6), 1.5);
    h.piece(S.blob(S.pts(-12, -23, 12, -23, 16, -15, 0, -13.4, -16, -15)), MAUVE, 4, Weave.Velvet, 1.5);
    for (const x of hems) h.cloth(S.ellipse(x, -13.6, 4.6, 3.6), MAUVE, 2.4, Weave.Velvet);
    for (const d of [-1, 1]) for (const [r, a] of [[15, 0.44], [20.4, 0.4]] as const) h.line(S.arc(0, 1, r, r, d > 0 ? -a : Math.PI - a, d > 0 ? a : Math.PI + a, 8), GOLD, 2.4);
  }),
  // It was on sale. There were others.
  'loud-shirt': icon((h) => {
    const body = S.pts(-4.6, -18.5, -11, -17, -22, -9, -17.6, 0.6, -12, -2.6, -12, 20, 12, 20, 12, -2.6, 17.6, 0.6, 22, -9, 11, -17, 4.6, -18.5, 0, -11);
    h.piece(body, TEAL, 5);
    h.flower(-6, 1, 6.6, GOLD, WINE).flower(7, 12, 6.6, ROSE, IVORY).flower(6.6, -5.6, 5, IVORY, WINE).flower(-5.8, 14.8, 5, IVORY, WINE).flower(-15.6, -7, 4.2, ROSE, IVORY).flower(16, -7, 4.2, GOLD, WINE);
    h.line(S.pts(0.4, -9, 0.4, 19), DEEP, 1.5);
    for (const d of [-1, 1]) h.piece(S.pts(d * 0.4, -10.4, d * 4.6, -20, d * 9.6, -16.6, d * 6.6, -7.6), GOLD, 2.4, Weave.Felt, 1.2);
  }),
  // The good shoes, going first.
  'best-foot': icon((h) => {
    const shoe = S.blob(S.pts(-17.6, -8.6, -14.4, -7.6, -7, -1.6, 1, -3.4, 5, -7.6, 9, -3, 15.6, 2.6, 21.6, 6.4, 22.6, 10.6, 17, 12.6, 7, 11.6, -1, 8.4, -8, 7.6, -14.6, 8.6, -18.4, 4), 5);
    const heel = S.pts(-18.4, 5, -8.6, 7, -11.4, 13, -11.6, 20.6, -17, 20.6);
    h.edge(heel).edge(shoe).cloth(heel, GOLD, 3).cloth(shoe, ROSE, 7, Weave.Velvet);
    h.line(S.curve(S.pts(-15, 9, -7.4, 8.6, 0, 9.6, 8, 13, 17, 14, 22, 12)), GOLD, 2.6);
    for (const a of [-2.3, 0.05]) h.piece(S.leaf(6.4, -1.4, 11.4, 9, a, 0.7), IVORY, 3, Weave.Silk, 1.2);
    h.button(6.4, -1.4, 3.7, GOLD, 2, 1);
    h.glint(17.6, -10.6, 7).glint(-6.6, -15, 5, GOLD);
  }),
  // It arrives slightly after she does.
  'swagger-coat': icon((h) => {
    const coat = S.blob(S.pts(-7, -15.6, 0, -17.4, 7, -15.6, 8, -8, 8, -1, 12.6, 7, 19, 16.4, 0, 19.6, -19, 16.4, -12.6, 7, -8, -1, -8, -8), 5), arm = tube(S.curve(S.pts(-6, -12.6, -13.6, -9.4, -16.6, -4, -13, 0.6, -7.6, 2)), 7);
    for (const p of [arm, flip(arm)]) h.piece(p, TEAL, 3.4, Weave.Velvet, 1.6);
    h.piece(coat, TEAL, 8, Weave.Velvet);
    for (const d of [-1, 1]) h.line(S.curve(S.pts(d * 4.6, 3, d * 6.6, 9, d * 10.4, 16)), DEEP, 1.8, 0.1).piece(S.ellipse(d * 8, 2.2, 3, 4.4, d * 0.3), IVORY, 2.6, Weave.Felt, 1);
    // Fur at the neck and all along the bottom, or somebody's idea of fur.
    const hem = Array.from({ length: 7 }, (_, i) => S.ellipse((i - 3) * 6, 19 - Math.abs(i - 3) ** 1.6 * 0.42, 4, 3.4)), neck = [S.ellipse(-5.4, -14.4, 6.6, 4.2, 0.75), S.ellipse(5.4, -14.4, 6.6, 4.2, -0.75)];
    for (const q of [...hem, ...neck]) h.edge(q, 1.3);
    for (const q of [...hem, ...neck]) h.cloth(q, IVORY, 3);
    h.button(0, -4, 3, GOLD, 2, 1).button(0, 5.4, 3, GOLD, 2, 1);
  }),
  // The same person. It is all in the eyebrows.
  'quick-change': icon((h) => {
    const mask = (cx: number, cy: number, rot: number, c: Rgb, glad: boolean): void => {
      const at = (p: S.Shape): S.Shape => S.xf(p, { x: cx, y: cy, rot });
      h.piece(at(S.blob(S.pts(-11, -11, 0, -9.6, 11, -11, 11.4, 0, 7, 10, 0, 14.4, -7, 10, -11.4, 0))), c, 6);
      for (const d of [-1, 1]) h.satin(at(glad ? S.blob(S.pts(d * 8, -2, d * 5, -5.4, d * 2, -2, d * 5, -3)) : S.blob(S.pts(d * 8.2, -1, d * 6, 0.4, d * 2.2, -4, d * 4.4, -4.6))), INK, 0, 1.5);
      h.satin(at(glad ? S.blob(S.pts(-6.6, 2.4, 0, 4.4, 6.6, 2.4, 4, 9, 0, 10.6, -4, 9)) : S.blob(S.pts(-5.6, 9.6, -3.6, 4.6, 0, 3, 3.6, 4.6, 5.6, 9.6, 0, 6.6))), INK, 0, 1.5);
    };
    mask(8.4, -6.4, 0.24, GOLD, false);
    mask(-7.6, 5, -0.2, IVORY, true);
  }),
  // Worn on one side, for sword arms and doorways.
  'third-musketeer': icon((h) => {
    const brim = S.blob(S.pts(-22.6, 10, -14, 4.6, 0, 7, 14, 5.6, 22.6, 1.6, 20, 11, 8, 17, -8, 18.4, -19, 16)), crown = S.blob(S.pts(-12.6, 9, -12, -3, -8, -9.6, 0, -8, 8, -10, 12, -3, 12.4, 8, 0, 11));
    h.edge(brim).edge(crown).cloth(brim, MAUVE, 5, Weave.Velvet).cloth(crown, MAUVE, 7, Weave.Velvet);
    h.satin(S.blob(S.pts(-12.8, 9.4, -12.6, 3.6, 0, 6, 12.4, 3.4, 12.8, 8.6, 0, 11.6)), GOLD, 1.57, 1.8);
    const quill = S.curve(S.pts(11, 7, 17.6, -5, 14, -17, 2, -20.6, -11, -15.6)), wide = (t: number): number => 3 + 10.4 * Math.sin(Math.min(1, t * 1.12) * Math.PI) ** 0.7;
    h.cord(quill, wide, (_x, _y, r) => mix(CREAM, 0xffffff, 0.35 + r * 0.65), 3.2, 1.1);
    h.line(quill, CREAM, 1.3, 0);
    h.button(10.6, 7, 3.4, GOLD, 2, 1);
  }),
  // As instructed.
  'take-a-bow': icon((h) => {
    const loop = S.blob(S.pts(1, -4, 9, -14, 19, -16.4, 22.4, -7, 18.6, 2, 9, 0)), tail = S.pts(1, -2, 7, -1.6, 15.4, 14, 10.4, 13.4, 7.6, 18.4);
    for (const p of [tail, flip(tail)]) h.piece(p, WINE, 3, Weave.Velvet);
    for (const p of [loop, flip(loop)]) h.piece(p, ROSE, 7, Weave.Velvet);
    for (const d of [-1, 1]) h.satin(S.blob(S.pts(d * 8, -6, d * 15, -10.4, d * 17.4, -7, d * 14, -3.4)), WINE, 0.3 * d, 1.6);
    h.piece(S.blob(S.pts(-5, -10, 5, -10, 6, -3.6, 5, 2.6, -5, 2.6, -6, -3.6)), ROSE, 4, Weave.Velvet, 1.4);
    h.button(0, 10.6, 4, GOLD).button(-17, 11, 3.4, GOLD, 2).button(17.6, 9.4, 3.4, GOLD, 2);
  }),
  // One went in blue.
  'odd-sock': icon((h) => {
    const sock = S.blob(S.pts(-5.6, -20, 5.4, -20, 5.4, -4, 6.6, 3, 13, 8.6, 14, 14.6, 9.6, 18.4, 0, 17.6, -6.2, 12.6, -6, 2), 5), put = (p: S.Shape, d: number, dx: number): S.Shape => S.xf(p, { x: dx, rot: d * 0.09, sx: d });
    h.edge(put(sock, -1, -7)).edge(put(sock, 1, 7.6));
    h.satin(put(sock, -1, -7), (_x, y) => (Math.floor((y + 41) / 5) % 2 ? IVORY : GOLD), 0.09, 1.8);
    h.cloth(put(sock, 1, 7.6), TEAL, 4, Weave.Knit);
    for (const [a, b] of [[4.4, -10.6], [10, -5], [5, 0.6], [10.4, 6], [16.2, 12.4]] as const) h.satin(S.ellipse(a, b, 2.1, 2.1), IVORY, 0, 1.4);
    h.piece(put(S.rect(-6.6, -22, 13, 5.4, 2), -1, -7), IVORY, 2, Weave.Knit, 1).piece(put(S.rect(-6.6, -22, 13, 5.4, 2), 1, 7.6), IVORY, 2, Weave.Knit, 1);
  }),
  // Tabs. And what they are for.
  'curtain-call': icon((h) => {
    const tab = S.blob(S.pts(-22, -17, -1.4, -17, -3.4, -8, -11, 1.6, -15, 5.4, -11.6, 12, -10.6, 20.6, -22, 20.6), 5);
    h.edge(tab).edge(flip(tab));
    for (const d of [-1, 1]) {
      const at = (p: S.Shape): S.Shape => (d < 0 ? p : flip(p));
      h.cloth(at(tab), ROSE, 5, Weave.Velvet);
      h.line(at(S.curve(S.pts(-8, -15, -11, -6, -17, 4))), WINE, 2).line(at(S.curve(S.pts(-14.6, -15, -16.4, -6, -19, 4))), WINE, 2).line(at(S.pts(-17.6, 8, -16.6, 19)), WINE, 2);
      h.cord(at(S.pts(-21.6, 6.6, -13, 4.6)), 3.4, GOLD, 2, 0);
    }
    for (let i = 0; i < 5; i++) h.piece(S.ellipse(-17.6 + i * 8.8, -16.4, 5, 4.6), GOLD, 3, Weave.Silk, 1.2);
    h.piece(S.rect(-22.6, -22, 45.2, 5.6, 1.6), GOLD, 2.6, Weave.Silk, 1.4);
    h.piece(S.star(0, 7, 11, 4.8, 5), IVORY, 4);
  }),
  // Nothing in this box is worth what it looks like.
  'costume-jewellery': icon((h) => {
    const n = 13;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = Math.PI * (1.12 - u * 1.24), big = 2.5 + 1.7 * Math.sin(u * Math.PI);
      if (i !== 6) h.bead(Math.cos(a) * 18, -14 + Math.sin(a) * 21, big, IVORY, 1.2);
    }
    const gem = S.pts(-7.4, 5.4, 7.4, 5.4, 11.4, 11, 0, 23, -11.4, 11);
    h.piece(S.offset(gem, 1.6), GOLD, 2, Weave.Silk, 1.4).cloth(gem, TEAL, 5, Weave.Silk, 1);
    h.satin(S.pts(-7, 6, 0, 6, -4.4, 11, -10.4, 11), 0xbfe6dd, 0.8, 1.5).satin(S.pts(4.4, 11, 10.8, 11, 0.6, 22), DEEP, 1.1, 1.5);
    h.bead(0, 1.4, 3, GOLD, 1.2);
    h.glint(-12.6, 15.4, 5.4).glint(15, 3, 4.4, GOLD);
  }),
  // For going down on. It has a good view of the door.
  'fainting-couch': icon((h) => {
    const back = S.blob(S.pts(-21.4, 4, -22.6, -7, -20.4, -16.4, -14.4, -18.4, -10.4, -13, -6, -7.4, 2, -4.6, 12, -2.6, 20.6, 0.6, 21.6, 6, 0, 7.6), 6), seat = S.rect(-21.6, 1.6, 43.6, 9.4, 4.4);
    for (const x of [-17, 17.4]) h.cord(S.curve(S.pts(x, 10, x + Math.sign(x) * 1.6, 15, x + Math.sign(x) * 0.6, 20.6)), (t) => 4.6 - t * 1.6, GOLD, 3, 0);
    h.edge(back).edge(seat).cloth(back, ROSE, 7, Weave.Velvet);
    // Buttoned down, which is more than can be said for whoever is on it.
    for (const [x, y] of [[-16, -9.6], [-9.6, -4], [-1.6, -0.6], [7, 0]] as const) h.line(S.pts(x - 3, y - 3, x, y, x + 3.4, y - 2.4), WINE, 1.4, 0).bead(x, y, 1.6, GOLD, 0);
    h.line(S.curve(S.pts(-21.6, -4, -21.4, -13, -17, -17.6, -12.6, -15, -8.4, -8.6, 0, -4.6, 12, -2, 20.6, 1.2)), GOLD, 2);
    h.cloth(seat, shade(ROSE, 0.06), 4.6, Weave.Velvet);
    h.cord(S.pts(-20.4, 11.4, 20.8, 11.4), 2.8, GOLD, 2.4, 0);
    // One arm, over the side.
    h.piece(tube(S.curve(S.pts(-4, 3, 3, 0.8, 8.6, 3, 10.4, 9.6, 9.8, 16)), 5), IVORY, 3, Weave.Linen, 1.4);
    h.piece(S.blob(S.pts(7.2, 15.4, 12.4, 15.6, 12.6, 20, 9.6, 23, 6.8, 20)), IVORY, 2.6, Weave.Linen, 1.3).line(S.pts(7, 15.4, 12.4, 15.8), WINE, 1.4, 0);
  }),
  // There is always one more underneath.
  petticoats: icon((h) => {
    const tier = (y0: number, y1: number, a: number, b: number, c: Rgb, n: number): void => {
      const hem: S.Shape[] = Array.from({ length: n }, (_, i) => S.ellipse(-b + ((i + 0.5) / n) * b * 2, y1 - 0.6, b / n + 0.7, 3.4));
      const skirt = S.pts(-a, y0, a, y0, b, y1, -b, y1);
      for (const q of hem) h.edge(q, 1.6);
      h.edge(skirt, 1.6);
      for (const q of hem) h.cloth(q, c, 2.6);
      h.cloth(skirt, c, 4);
      for (let i = 1; i < n; i++) h.line(S.pts(-a + (i / n) * a * 2, y0 + 3, -b + (i / n) * b * 2, y1), shade(c, -0.13), 1.5, 0.1);
    };
    for (const d of [-1, 1]) h.piece(S.blob(S.pts(d * 3, 14, d * 7.4, 14, d * 8, 19, d * 13, 20.4, d * 13, 23, d * 3, 23)), MAUVE, 2.4);
    tier(3, 14, 15, 21.4, GOLD, 7);
    tier(-9, 4, 10, 16.4, IVORY, 6);
    tier(-19, -7, 5.4, 11, ROSE, 4);
    h.piece(S.rect(-7, -22.6, 14, 4.6, 1.6), WINE, 2, Weave.Velvet, 1.2);
  }),
  // Again? Oh, go on then.
  'party-piece': icon((h) => {
    const ear = S.leaf(-4, 0, 24.6, 9.6, -1.86, 0.6), other = S.blob(S.pts(3, 1, 3.6, -11, 8.6, -20, 15.6, -17.6, 20, -9.6, 15.4, -9, 11.6, -12.4, 9.6, -2));
    h.piece(ear, IVORY, 4).satin(S.leaf(-5, -3, 17, 4.4, -1.86, 0.6), ROSE, -1.86, 1.5);
    h.piece(other, IVORY, 4).satin(S.blob(S.pts(6, -6, 7, -12, 10, -16.4, 13, -15, 10, -12, 8.6, -6)), ROSE, 1.2, 1.5);
    h.piece(S.blob(S.pts(-10, 5, -9, -4, -4.6, -8.4, 4.6, -8.4, 9, -4, 10, 5)), IVORY, 5);
    for (const d of [-1, 1]) h.satin(S.ellipse(d * 4, -3.6, 1.7, 2.1), INK, 0, 1.3);
    const hat = S.pts(-13, 4, 13, 4, 11, 21, -11, 21), brim = S.ellipse(0, 4.4, 20.6, 4.8);
    h.edge(hat).edge(brim).cloth(hat, MAUVE, 5, Weave.Velvet);
    h.satin(S.pts(-12.4, 9, 12.4, 9, 11.8, 14, -11.8, 14), GOLD, 1.57, 1.8);
    h.cloth(brim, shade(MAUVE, 0.05), 3.4, Weave.Velvet);
  }),
  // He came like this.
  overdressed: icon((h) => {
    const fan = Array.from({ length: 9 }, (_, i) => -Math.PI / 2 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.36)).reverse();
    for (const a of fan) {
      const x = Math.cos(a), y = Math.sin(a), L = 27;
      h.edge(S.leaf(0, 12, L, 11.6, a, 0.8), 1.3).satin(S.leaf(0, 12, L, 11, a, 0.8), (_x, _y, r) => shade(TEAL, r * 0.05), a, 1.8);
      h.satin(S.ellipse(x * L * 0.79, 12 + y * L * 0.79, 3.9, 3.9), GOLD, a, 1.5).satin(S.ellipse(x * L * 0.8, 12 + y * L * 0.8, 1.9, 1.9), INK, a, 1.3);
    }
    for (const d of [-1, 1]) h.line(S.pts(d * 3, 17, d * 3.6, 22.6), GOLD, 2);
    h.piece(S.blob(S.pts(-4, -2.4, 0, -5.4, 4, -2.4, 3.8, 3, 7.4, 11, 5, 17.6, 0, 19.4, -5, 17.6, -7.4, 11, -3.8, 3)), MAUVE, 6, Weave.Velvet);
    for (const [x, y] of [[-3.4, -11.4], [0, -13], [3.4, -11.4]] as const) h.line(S.pts(x * 0.3, -4.4, x, y), IVORY, 1.5).bead(x, y, 1.4, IVORY, 0);
    h.satin(S.pts(-1.9, 1, 1.9, 1, 0, 5), GOLD, 1.57, 1.3);
    for (const d of [-1, 1]) h.bead(d * 1.9, -1, 1, INK, 0);
  }),
};
