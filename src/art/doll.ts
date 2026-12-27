// The heroine: a rag doll with mismatched button eyes and a topknot of red yarn whose loose end is
// the very thread she sews with. Each function records one rig part around its own pivot (0,0).
import { type Emb, Weave, Print } from './emb.ts';
import * as S from './shape.ts';
import { mix, ramp, type Rgb } from '../core/color.ts';
import { wearing } from './coats.ts';

export const DOLL = {
  linen: 0xf3e3c6 as Rgb,
  linenDark: 0xd9bf98 as Rgb,
  yarn: 0xd2332e as Rgb,
  yarnDark: 0x8f1d22 as Rgb,
  coat: 0x2f2c3a as Rgb,
  coatDark: 0x17151f as Rgb,
  boot: 0x3a2a26 as Rgb,
  thread: 0xf3e6cf as Rgb,
  cheek: 0xe58f7e as Rgb,
};

const yarn = ramp([[0, 0xf0584a], [0.5, DOLL.yarn], [1, DOLL.yarnDark]]);

export const dollHead = (e: Emb, back = false, black = 0x231a1c): void => {
  // back hair
  const hairBack = S.blob(S.pts(-19, 2, -17, -13, 0, -21, 17, -13, 19, 2, 15, 13, 0, 11, -15, 13));
  e.paint(hairBack, (x, y, r) => yarn(0.45 + (y + 10) / 40 + (r - 0.5) * 0.3), (x) => Math.PI / 2 + x * 0.03, { w: 3.1, len: 13, spacing: 2.6 });
  if (!back) {
    const face = S.blob(S.pts(-16, 1, -14, -10, 0, -16, 14, -10, 16, 1, 11, 12, 0, 15.5, -11, 12));
    e.fabric(face, { color: DOLL.linen, weave: Weave.Linen, puff: 12, lift: 0.95, shadow: 0.55, pitch: 1.35 });
    for (const s of [-1, 1]) e.satin(S.ellipse(s * 10, 6.4, 3.1, 2.2), DOLL.cheek, 0.35, { w: 1.1, shadow: 0.15 });
    // mismatched buttons
    e.button(-6.1, 0.6, 3.9, black, 2, 0.5, null, { shadow: 0.8, gloss: black === 0x231a1c ? 0.3 : 0.08 });
    e.button(6.3, 0.4, 4.4, 0x3d6ea3, 4, 0.3, 0xf3e6cf, { shadow: 0.8 });
    e.back(S.curve(S.pts(-3, 8.2, 0, 9.6, 3.2, 8.0)), 0x9a3b34, { w: 1.2, len: 2 });
    // fringe
    const lock = (x0: number, y0: number, x1: number, y1: number, w: number, k: number): void =>
      void e.satinPath(S.curve(S.pts(x0, y0, (x0 + x1) / 2 + k, (y0 + y1) / 2, x1, y1)), (t) => w * (1 - t * 0.75), (x, y, r) => yarn(0.1 + (y + 18) / 26 + (r - 0.5) * 0.25), { w: 1.7, slant: 1.4 });
    lock(1, -18, -15, -1, 8, -4);
    lock(1, -18, 15.5, -2, 8, 4);
    lock(0, -18, -7, -6, 7, -1.5);
    lock(1, -18, 6, -7, 7, 1.5);
    lock(0, -18, 0, -8.5, 6, 0);
  } else {
    const cap = S.blob(S.pts(-17, 3, -15, -11, 0, -19, 15, -11, 17, 3, 9, 11, -9, 11));
    e.paint(cap, (x, y, r) => yarn(0.15 + (y + 16) / 34 + (r - 0.5) * 0.3), (x, y) => Math.atan2(y + 18, x), { w: 2.8, len: 13, spacing: 2.4 });
  }
};

/** Pivot at the base of the knot. */
export const dollKnot = (e: Emb): void => {
  const ball = S.ellipse(0, -6, 8.2, 7.4);
  e.paint(ball, (x, y, r) => yarn(0.05 + (y + 13) / 18 + (r - 0.5) * 0.3), (x, y) => Math.atan2(y + 6, x) + 1.5, { w: 2.4, len: 9, spacing: 1.9 });
  e.stem(S.arc(0, -6, 5.4, 4.6, 0.4, 3.6), 0xf87a66, { w: 1.7 });
  e.satinPath(S.pts(-5, 0.4, 5, 0.4), 3.4, wearing()?.ribbon ?? 0x8f1d22, { w: 1.4 });
};

export const dollBody = (e: Emb, back = false): void => {
  const coat = S.blob(S.pts(-7.5, -11, 7.5, -11, 11, 2, 13, 11, 0, 13.5, -13, 11, -11, 2), 5);
  e.fabric(coat, { color: DOLL.coat, weave: Weave.Denim, puff: 8, lift: 0.85, shadow: 0.6, pitch: 1.25 });
  e.run(S.curve(S.pts(-11.5, 8.6, 0, 11, 11.5, 8.6)), DOLL.thread, { w: 1.1, len: 2.6, gap: 1.7 });
  if (!back) {
    e.back(S.pts(0, -9, 0, 10), DOLL.coatDark, { w: 1.1 });
    e.button(-2.9, -3, 1.9, 0xf0c969, 2, 0.4, null);
    e.button(-2.9, 3.6, 1.9, 0xf0c969, 2, 1.1, null);
  } else {
    e.back(S.pts(0, -8, 0, 10), DOLL.coatDark, { w: 1.1 });
    e.satinPath(S.pts(-5, 2, 5, 2), 3, DOLL.coatDark, { w: 1.2 });
  }
  const top = wearing();
  top?.over(e, back);
  if (!back) {
    if (top?.open !== undefined) {
      // Cut round it, as agreed.
      const gap = S.ellipse(5.6, -2.5, 4.7, 4.5);
      e.fabric(gap, { color: DOLL.coat, weave: Weave.Denim, puff: 0, shadow: 0, pitch: 1.25 });
      e.satinPath(gap, 1.1, top.open, { w: 0.9, closed: true, shadow: 0.4 });
    }
    e.fabric(S.heart(5.6, -2.6, 3.1), { color: 0xd2332e, weave: Weave.Felt, puff: 2.4, lift: 0.8 });
  }
  // collar
  if (!top?.collar) e.satinPath(S.curve(S.pts(-7, -10.5, 0, -8.6, 7, -10.5)), 3.6, 0xf3e6cf, { w: 1.3 });
};

/** Pivot at the shoulder, arm hangs down +y. */
export const dollArm = (e: Emb): void => {
  const top = wearing();
  e.fabric(S.blob(S.pts(-2.8, -2, 2.8, -2, 3.4, 8, 0, 10, -3.4, 8)), { color: DOLL.coat, weave: Weave.Denim, puff: 3.2, lift: 0.9, pitch: 1.25, ...top?.sleeve });
  e.satinPath(S.pts(-3.2, 7.6, 3.2, 7.6), 2.2, top?.cuff ?? 0xf3e6cf, { w: 1.1 });
  e.fabric(S.ellipse(0, 11, 3.2, 3.2), { color: DOLL.linen, weave: Weave.Linen, puff: 3, lift: 0.95, pitch: 1.3 });
};

/** Pivot at the hip, leg hangs down +y. */
export const dollLeg = (e: Emb): void => {
  e.fabric(S.rect(-2.7, -1, 5.4, 9, 2), { color: 0xf0e2ca, print: Print.Stripes, angle: Math.PI / 2, color2: 0xd9a032, color3: 0xf0e2ca, scale: 4, puff: 2.6, lift: 0.9, ...wearing()?.leg });
  e.fabric(S.blob(S.pts(-3.4, 6.6, 3, 6.6, 6.2, 11.2, 0, 12.4, -3.6, 11.4)), { color: wearing()?.boot ?? DOLL.boot, weave: Weave.Leather, puff: 3, lift: 0.9 });
};

/** Pivot at the grip, needle points along +x. */
export const dollNeedle = (e: Emb): void => {
  const steel = (x: number): Rgb => mix(0xb9c3cf, 0xf6f8fb, Math.max(0, Math.sin(x * 0.35)) * 0.6);
  const shaft = S.pts(-16, -1.7, -10, -2.3, 26, -1.5, 40, 0, 26, 1.5, -10, 2.3, -16, 1.7);
  e.fabric(shaft, { color: 0xdfe6ee, weave: Weave.Silk, puff: 1.8, lift: 1.25, gloss: 1, shadow: 0.7, pitch: 0.6 });
  void steel;
  e.fabric(S.ellipse(-10, 0, 3.6, 1.0), { color: 0x2a2430, weave: Weave.Felt, puff: 0, shadow: 0 });
};
