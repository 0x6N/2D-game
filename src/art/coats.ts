// Things to wear over the coat, cut from the bag of off-cuts under the table. Purely for looks: nothing here changes a number.
// Whatever it is, it is cut to leave the heart showing. She will not have it any other way (and see docs/STORY.md).
// Drawn about the same pivots as art/doll.ts: the body is about 26 wide and 25 tall, so one bold idea each.
import { type Emb, type FabricOpts, Print, Weave } from './emb.ts';
import * as S from './shape.ts';
import type { Rgb } from '../core/color.ts';
import type { Atlas } from '../gfx/atlas.ts';

export interface Dress {
  /** Drawn over the coat, front or back. */
  over: (e: Emb, back: boolean) => void;
  /** Leaves the coat's own collar off, because this has one. */
  collar?: boolean;
  /** Edge of the opening left for the heart. Leave out when nothing goes near it. */
  open?: Rgb;
  sleeve?: Partial<FabricOpts> & { color: Rgb };
  cuff?: Rgb;
  leg?: Partial<FabricOpts> & { color: Rgb };
  boot?: Rgb;
  ribbon?: Rgb;
}

const { pts, curve, blob, ellipse, rect } = S;
/** The whole coat's shape, a hair bigger, so that nothing of the coat shows round the edge. */
const ALL = blob(pts(-7.9, -11.3, 7.9, -11.3, 11.5, 2, 13.6, 11.4, 0, 14, -13.6, 11.4, -11.5, 2), 5);
const all = (e: Emb, o: FabricOpts): void => void e.fabric(ALL, { puff: 8, lift: 0.85, shadow: 0.6, pitch: 1.25, ...o });
const HEM = (y: number): S.Shape => curve(pts(-12.2, y - 2.3, 0, y, 12.2, y - 2.3));
/** From the shoulders to a waist at y, straight down the front. */
const placket = (e: Emb, c: Rgb, x = 0): void => void e.back(pts(x, -9, x, 11.4), c, { w: 1, shadow: 0.2 });
const belt = (e: Emb, y: number, c: Rgb, buckle?: Rgb): void => {
  e.satinPath(curve(pts(-11.6, y - 0.6, 0, y + 0.9, 11.6, y - 0.6)), 2.7, c, { w: 1.2 });
  if (buckle !== undefined) e.satinPath(rect(-2.1, y - 1.1, 4.2, 3.9, 0.6), 1, buckle, { w: 0.8, closed: true, gloss: 0.9 });
};
const pair = (e: Emb, c: Rgb, ys: readonly number[], x = -2.9, r = 1.9): void => ys.forEach((y, i) => void e.button(x, y, r, c, 2, 0.4 + i, null));

export const DRESS: Record<string, Dress> = {
  // ---- kitchen
  pinny: {
    over: (e, back) => {
      const cloth: FabricOpts = { color: 0xfbf3ea, print: Print.Gingham, color2: 0xe7909a, color3: 0xf4c0c4, scale: 3.6, puff: 6, lift: 0.8, shadow: 0.7, pitch: 1.1 };
      if (back) {
        e.satinPath(pts(-6, -10, 6, 3), 2.2, 0xf0b2b6, { w: 1 });
        e.satinPath(pts(6, -10, -6, 3), 2.2, 0xf0b2b6, { w: 1 });
        e.fabric(blob(pts(-10.8, 3.4, 10.8, 3.4, 13.7, 11.4, 0, 14, -13.7, 11.4), 5), cloth);
        e.satin(S.leaf(0, 3.6, 8.4, 5.4, 2.7), 0xfbf3ea, 0.5, { w: 1.2 });
        e.satin(S.leaf(0, 3.6, 8.4, 5.4, 0.44), 0xfbf3ea, -0.5, { w: 1.2 });
        e.knot(0, 3.8, 1.8, 0xe7909a);
      } else {
        e.fabric(blob(pts(-6.4, -9.4, 1.6, -9.4, 1.8, 2.6, 11, 3.2, 13.7, 11.4, 0, 14, -13.7, 11.4, -11, 3.2, -7.4, 2.6), 6), cloth);
        e.satinPath(curve(pts(-11.4, 3, 0, 4.4, 11.4, 3)), 2, 0xfbf3ea, { w: 1 });
      }
      e.chain(HEM(12.6), 0xffffff, 2.6, { w: 0.9 });
    },
    leg: { color: 0xfaf3e8, print: Print.None }, boot: 0xb5424a, ribbon: 0xe7909a,
  },
  // ---- the allotment
  apron: {
    over: (e, back) => {
      const drill: FabricOpts = { color: 0x6e9a55, weave: Weave.Burlap, puff: 5, lift: 0.8, shadow: 0.7, pitch: 1.2 };
      if (back) {
        e.satinPath(pts(-6, -10.4, 0, 2.6, 6, -10.4), 1.9, 0x54793f, { w: 1 });
        belt(e, 3, 0x54793f);
        e.stem(curve(pts(0, 3.4, -4, 7, -2.6, 10.6)), 0xd9bf8a, { w: 1.2 });
        e.stem(curve(pts(0, 3.4, 3.6, 7.4, 3, 11)), 0xd9bf8a, { w: 1.2 });
        return;
      }
      e.fabric(blob(pts(-6.6, -9.2, 1.6, -9.2, 2, 2.4, 10, 3, 11.4, 11, 0, 13, -11.4, 11, -10, 3, -7.6, 2.4), 6), drill);
      // One deep pocket, and what lives in it.
      e.satin(S.leaf(-2.6, 3.2, 8, 3.4, -1.95), 0xa8cf6a, 1.2, { w: 1.1 });
      e.satin(S.leaf(-1.2, 3.2, 7.2, 3.2, -1.1), 0x8dbb57, 0.4, { w: 1.1 });
      e.satin(ellipse(3.4, 3, 2.9, 2.5), 0xe0c48e, 0.7, { w: 1.1 });
      e.fabric(rect(-6.6, 3.8, 13.2, 6.8, 1.4), { ...drill, color: 0x5c8446, puff: 2.6 });
      e.run(rect(-5.8, 4.6, 11.6, 5.2, 1), 0xe6d9ac, { w: 0.9, len: 1.8, gap: 1.2, closed: true });
    },
    boot: 0x3f6b45, ribbon: 0xd9bf8a,
  },
  // ---- the harbour
  oilskin: {
    collar: true, open: 0x2c4a78,
    over: (e, back) => {
      all(e, { color: 0xf2bf32, weave: Weave.Silk, gloss: 0.8, pitch: 0.9 });
      e.run(HEM(12.2), 0xfff0b8, { w: 1, len: 2.4, gap: 1.6 });
      if (back) return void e.back(curve(pts(-9, -4.6, 0, -2.4, 9, -4.6)), 0xc98f1c, { w: 1.1 });
      placket(e, 0xc98f1c, -1);
      for (const y of [-5.2, 0, 5.2]) {
        e.line(-4.6, y, 1.2, y, 0xf6f0de, { w: 1 });
        e.satin(ellipse(-3.8, y, 1.9, 1.1), 0x2c4a78, 0, { w: 0.9 });
      }
      e.satinPath(curve(pts(-7.6, -10.4, 0, -8, 7.6, -10.4)), 4.2, 0xffd45a, { w: 1.3, gloss: 0.8 });
    },
    sleeve: { color: 0xf2bf32, weave: Weave.Silk, gloss: 0.8, pitch: 0.9 }, cuff: 0xffd45a, leg: { color: 0x2c4a78, print: Print.None }, boot: 0xf2bf32, ribbon: 0x2c4a78,
  },
  // ---- bedtime
  winceyette: {
    collar: true, open: 0x8fb0d8,
    over: (e, back) => {
      all(e, { color: 0xeaf0f7, print: Print.Florets, color2: 0x7fa3d4, color3: 0xe6a5b4, scale: 5.2, weave: Weave.Felt });
      if (!back) {
        placket(e, 0xa9bfda);
        pair(e, 0xffffff, [-5, -1, 3], 0, 1.3);
      }
      e.chain(HEM(12.4), 0xffffff, 2.8, { w: 1 });
      e.satinPath(curve(pts(-7.2, -10.4, 0, -8.6, 7.2, -10.4)), 3, 0xffffff, { w: 1.1 });
      e.run(curve(pts(-7, -9.4, 0, -7.4, 7, -9.4)), 0x7fa3d4, { w: 0.8, len: 1.4, gap: 1 });
    },
    sleeve: { color: 0xeaf0f7, print: Print.Florets, color2: 0x7fa3d4, color3: 0xe6a5b4, scale: 5.2, weave: Weave.Felt }, cuff: 0xffffff,
    leg: { color: 0xf3e3c6, print: Print.None }, boot: 0x86a9d6, ribbon: 0x8fb0d8,
  },
  // ---- a page boy
  sailor: {
    collar: true, open: 0x27406f,
    over: (e, back) => {
      all(e, { color: 0xf6f1e6, weave: Weave.Denim });
      e.run(HEM(12), 0x27406f, { w: 1.3, len: 9, gap: 0.1 });
      e.run(HEM(10), 0x27406f, { w: 0.9, len: 9, gap: 0.1 });
      if (back) {
        e.fabric(rect(-8.6, -11, 17.2, 9.4, 1.2), { color: 0x27406f, weave: Weave.Felt, puff: 2, lift: 0.8, shadow: 0.8 });
        e.run(pts(-7, -10, -7, -3.2, 7, -3.2, 7, -10), 0xffffff, { w: 0.9, len: 8, gap: 0.1 });
      } else {
        for (const s of [-1, 1]) e.fabric(pts(s * 8, -11, s * 1, -10.6, 0, -1.4, s * 5.6, -5.4), { color: 0x27406f, weave: Weave.Felt, puff: 1.6, lift: 0.8, shadow: 0.8 });
        e.back(pts(-6.4, -8.6, -4.4, -5.6, -0.2, -2.4, 4.4, -5.6, 6.4, -8.6), 0xffffff, { w: 0.8, len: 3 });
        e.satin(S.leaf(0, -1.6, 7.6, 3.2, 1.9), 0x27406f, 0.3, { w: 1.1 });
        e.satin(S.leaf(0, -1.6, 7, 3, 1.25), 0x35568f, -0.3, { w: 1.1 });
        e.knot(0, -1.6, 1.7, 0x35568f);
      }
    },
    sleeve: { color: 0xf6f1e6 }, cuff: 0x27406f, leg: { color: 0xf0e2ca, color2: 0x27406f, color3: 0xf0e2ca }, boot: 0x1d2740, ribbon: 0x27406f,
  },
  // ---- school
  school: {
    collar: true, open: 0xd8b24a,
    over: (e, back) => {
      e.fabric(blob(pts(-11, 4, 11, 4, 14, 11.6, 0, 14.2, -14, 11.6), 5), { color: 0x8d8797, weave: Weave.Felt, puff: 5, lift: 0.8, shadow: 0.6 });
      for (const x of [-9, -4.6, 0, 4.6, 9]) e.back(pts(x * 0.86, 6, x * 1.06, 12.6 - Math.abs(x) * 0.12), 0x6a6476, { w: 0.9, len: 2.6 });
      e.fabric(blob(pts(-7.9, -11.3, 7.9, -11.3, 11.2, 0, 11.4, 6.6, 0, 8.4, -11.4, 6.6, -11.2, 0), 5), { color: 0x2f6a4c, weave: Weave.Knit, puff: 7, lift: 0.9, shadow: 0.7, pitch: 1.6 });
      e.satinPath(curve(pts(-11.2, 6.2, 0, 8, 11.2, 6.2)), 1.9, 0x24543c, { w: 1.2 });
      if (back) return;
      e.fabric(pts(-4.6, -11.2, 4.6, -11.2, 0, -2.6), { color: 0xf8f4ea, weave: Weave.Linen, puff: 1, shadow: 0.2 });
      e.satin(pts(-1.4, -9.6, 1.4, -9.6, 1.9, -4.4, 0, -2.8, -1.9, -4.4), (_x, y) => (Math.floor((y + 12) / 1.7) % 2 ? 0xd8b24a : 0x24543c), 0.6, { w: 1 });
      e.back(pts(0, -2.4, 0, 7), 0x1c4430, { w: 1 });
      pair(e, 0x6b432c, [1, 4.8], -2.2, 1.4);
    },
    sleeve: { color: 0x2f6a4c, weave: Weave.Knit, pitch: 1.6 }, cuff: 0x24543c, leg: { color: 0x9d98a8, print: Print.None, weave: Weave.Knit }, boot: 0x241f28, ribbon: 0x2f6a4c,
  },
  // ---- the theatre
  pirate: {
    open: 0xd8a63a,
    over: (e, back) => {
      all(e, { color: 0xf4ecda, print: Print.Stripes, color2: 0x2d4a80, color3: 0xf4ecda, angle: 0, scale: 5, weave: Weave.Knit });
      if (back) e.fabric(blob(pts(-7.9, -11.3, 7.9, -11.3, 10.8, 1, 8.6, 8.4, 0, 9.4, -8.6, 8.4, -10.8, 1), 5), { color: 0x2a2430, weave: Weave.Leather, puff: 6, lift: 0.9, shadow: 0.8 });
      else for (const s of [-1, 1]) e.fabric(blob(pts(s * 7.9, -11.3, s * 4.4, -10.4, s * 5.4, 0, s * 4.6, 8, s * 10, 8.4, s * 11.4, 1), 4), { color: 0x2a2430, weave: Weave.Leather, puff: 3.4, lift: 0.9, shadow: 0.8 });
      belt(e, 7.6, 0x7a4a26, back ? undefined : 0xe8b83c);
      // Hem cut with whatever was nearest.
      e.satin(pts(-13.6, 11, -10, 14.6, -7, 11.8, -3, 15, 0.6, 12.4, 4.4, 15, 7.6, 11.8, 10.6, 14.4, 13.6, 11, 0, 11.4), 0x2d4a80, 1.57, { w: 1.2 });
    },
    sleeve: { color: 0xf4ecda, print: Print.Stripes, color2: 0x2d4a80, color3: 0xf4ecda, angle: 0, scale: 4, weave: Weave.Knit }, cuff: 0x2a2430,
    leg: { color: 0x4a4258, print: Print.None }, boot: 0x1e1820, ribbon: 0x2d4a80,
  },
  velvet: {
    collar: true, open: 0xf0c45a,
    over: (e, back) => {
      all(e, { color: 0x1f7a68, weave: Weave.Velvet, puff: 9, lift: 1 });
      // The fringe came with it.
      for (let i = -6; i <= 6; i++) e.line(i * 2, 11.6 - Math.abs(i) * 0.32, i * 2.08, 15 - Math.abs(i) * 0.34, i % 2 ? 0xe2ab38 : 0xf5cf6e, { w: 1.2, gloss: 0.9 });
      e.chain(HEM(12), 0xf0c45a, 2.2, { w: 0.9, gloss: 0.9 });
      if (back) return void e.chain(pts(0, -9, 0, 10), 0xf0c45a, 2.2, { w: 0.8, gloss: 0.9 });
      for (const x of [-1.8, 1.4]) e.chain(pts(x, -8, x, 10.6), 0xf0c45a, 2, { w: 0.8, gloss: 0.9 });
      for (const y of [-4.6, 0.6, 5.8]) e.line(-6.6, y, -2.4, y, 0xf5cf6e, { w: 1.3, gloss: 0.9 });
      for (const y of [-4.6, 0.6, 5.8]) e.bead(-6.8, y, 1.2, 0xf5cf6e);
      e.satinPath(curve(pts(-7, -10.6, 0, -8, 7, -10.6)), 4.4, 0xfffaf0, { w: 1.1 });
      e.satin(S.leaf(0, -9, 6.4, 5, 1.57), 0xfffaf0, 0.2, { w: 1.1 });
    },
    sleeve: { color: 0x1f7a68, weave: Weave.Velvet }, cuff: 0xf0c45a, leg: { color: 0xfaf5ea, print: Print.None }, boot: 0x201a22, ribbon: 0xf0c45a,
  },
  harlequin: {
    collar: true, open: 0xfaf4e6,
    over: (e, back) => {
      all(e, { color: 0xf6e7c4, print: Print.Diamonds, color2: 0x2f7f92, color3: 0xe6a63a, scale: 6.2, weave: Weave.Silk, pitch: 1 });
      if (!back) for (const y of [-3.4, 2.2, 7.8]) e.satin(ellipse(-1, y, 2.1, 2.1), 0x231d2b, y, { w: 1 });
      e.chain(HEM(12.4), 0xfaf4e6, 2.4, { w: 1 });
      // A ruff, for keeping the acting out of the soup.
      for (let i = -4; i <= 4; i++) e.satin(S.leaf(i * 1.9, -10.4 + (4 - Math.abs(i)) * 0.36, 5.2, 3, 1.57 - i * 0.2), i % 2 ? 0xffffff : 0xe9e4d8, i, { w: 0.9 });
    },
    sleeve: { color: 0xf6e7c4, print: Print.Diamonds, color2: 0x2f7f92, color3: 0xe6a63a, scale: 5, weave: Weave.Silk }, cuff: 0xffffff,
    leg: { color: 0xe6a63a, print: Print.None }, boot: 0x2f7f92, ribbon: 0x2f7f92,
  },
  // ---- customers
  tweed: {
    collar: true, open: 0xdcc79a,
    over: (e, back) => {
      const tweed: FabricOpts = { color: 0xa98a62, print: Print.Plaid, color2: 0x6d5238, color3: 0x7d8f62, scale: 6, weave: Weave.Felt };
      all(e, tweed);
      belt(e, 4.6, 0x6b4427, back ? undefined : 0xe0b04a);
      // Shoulder cape, for standing on platforms.
      e.fabric(blob(back ? pts(-8, -11.6, 8, -11.6, 12.6, -1.6, 0, 1.6, -12.6, -1.6) : pts(-8, -11.6, -0.4, -10.6, -0.6, -1.2, -7, -0.2, -12.6, -2), 5), { ...tweed, color: 0xb89870, puff: 4, lift: 0.9, shadow: 0.9 });
      if (!back) {
        e.fabric(blob(pts(8, -11.6, 0.4, -10.6, 1.8, -7.4, 8, -6.8, 12.6, -2), 5), { ...tweed, color: 0xb89870, puff: 3, lift: 0.9, shadow: 0.9 });
        e.button(0, -8.4, 1.8, 0x5a3a24, 4, 0.5, null);
      }
      e.satinPath(curve(pts(-7, -10.8, 0, -9, 7, -10.8)), 3.2, 0x6d5238, { w: 1.2 });
    },
    sleeve: { color: 0xa98a62, print: Print.Plaid, color2: 0x6d5238, color3: 0x7d8f62, scale: 5, weave: Weave.Felt }, cuff: 0x6b4427,
    leg: { color: 0x7d8f62, print: Print.None, weave: Weave.Knit }, boot: 0x5a3a24, ribbon: 0x7d8f62,
  },
  fairisle: {
    collar: true, open: 0x3d6f86,
    over: (e, back) => {
      all(e, { color: 0xf0e4c8, weave: Weave.Knit, pitch: 1.7, puff: 9, lift: 1 });
      // Eleven colours, if you know where to look.
      const row = (y: number, half: number, cs: readonly Rgb[], step: number, k: number): void => {
        for (let i = 0, x = -half; x <= half + 0.01; x += step, i++) {
          const c = cs[i % cs.length]!, yy = y + (1 - (x / 13) ** 2) * 1.5;
          if (k === 0) e.satin(pts(x - 1.2, yy, x, yy - 1.6, x + 1.2, yy, x, yy + 1.6), c, 0.8, { w: 0.9, shadow: 0.2 });
          else {
            e.line(x - 0.9, yy - 0.9, x + 0.9, yy + 0.9, c, { w: 0.9, shadow: 0.2 });
            e.line(x + 0.9, yy - 0.9, x - 0.9, yy + 0.9, c, { w: 0.9, shadow: 0.2 });
          }
        }
      };
      const band = (y: number, half: number, c: Rgb): void => void e.satinPath(curve(pts(-half, y - 0.2, 0, y + 1.5, half, y - 0.2)), 1.2, c, { w: 1, shadow: 0.2 });
      band(-6.8, 9, 0x3d6f86);
      row(-4.4, 8.6, [0x8a3f5c, 0xd8a03a], 2.86, 0);
      band(-2.4, 10.4, 0x4f7a4c);
      row(0.2, 10, [0x3d6f86, 0x6d5a94, 0xb0763f], 2.5, 1);
      band(2.4, 11.2, 0x8a3f5c);
      row(5, 11, [0x4f7a4c, 0x7fa3d4, 0xd8a03a], 2.75, 0);
      band(7.6, 12, 0x3d6f86);
      e.satinPath(HEM(11.8), 2.6, 0xd8c79e, { w: 1.4 });
      e.satinPath(curve(pts(-6.4, -10.8, 0, -8.8, 6.4, -10.8)), 3, back ? 0xd8c79e : 0xe6d7b2, { w: 1.3 });
    },
    sleeve: { color: 0xf0e4c8, weave: Weave.Knit, pitch: 1.7 }, cuff: 0x3d6f86, leg: { color: 0x3d6f86, print: Print.None, weave: Weave.Knit }, boot: 0x6b4427, ribbon: 0x8a3f5c,
  },
  gown: {
    collar: true, open: 0xe0b25a,
    over: (e, back) => {
      all(e, { color: 0x7a3f78, weave: Weave.Silk, puff: 9, lift: 1, gloss: 0.6, pitch: 1 });
      if (!back) {
        // Shawl collar, quilted, in a paler plum.
        for (const s of [-1, 1]) {
          e.fabric(blob(pts(s * 6.8, -11.4, s * 1.8, -10.6, 0, 0, s * 0.8, 3.4, s * 3.4, 2.6, s * 6, -5), 4), { color: 0xb478ac, weave: Weave.Velvet, puff: 2.4, lift: 0.9, shadow: 0.7 });
          e.run(curve(pts(s * 5.4, -9.4, s * 3.4, -3, s * 1.4, 2)), 0xe6c2de, { w: 0.8, len: 1.4, gap: 1.2 });
        }
      } else e.run(curve(pts(-8, -6, 0, -3.4, 8, -6)), 0xb478ac, { w: 1, len: 2, gap: 1.4 });
      e.stem(curve(pts(-11.4, 4, 0, 6, 11.4, 4)), 0xe0b25a, { w: 1.9, gloss: 0.8 });
      if (!back) {
        for (const [x, y] of [[-3.6, 11.4], [-0.8, 12.6]] as const) {
          e.stem(curve(pts(-1.4, 5.6, x * 0.8, 8, x, y - 1.6)), 0xe0b25a, { w: 1.3, gloss: 0.8 });
          e.satin(S.leaf(x, y - 1.8, 4, 2.4, 1.57), 0xf2cf80, 0, { w: 0.9 });
        }
        e.knot(-1.4, 5.6, 1.6, 0xe0b25a);
      }
      e.satinPath(HEM(12.2), 2, 0xb478ac, { w: 1.2 });
    },
    sleeve: { color: 0x7a3f78, weave: Weave.Silk, gloss: 0.6, pitch: 1 }, cuff: 0xb478ac, leg: { color: 0x9fb0c8, print: Print.Stripes, color2: 0xf0ece4, color3: 0x9fb0c8, scale: 3.4, angle: 0 }, boot: 0x4a2a48, ribbon: 0xe0b25a,
  },
  airy: {
    open: 0x8f8069,
    over: (e, back) => {
      all(e, { color: 0xcdbb96, weave: Weave.Knit, pitch: 1.7, fray: 1.2 });
      const hole = (x: number, y: number, r: number, k: number): void => {
        const h = blob(pts(x - r, y - r * 0.2, x - r * 0.3, y - r, x + r * 0.9, y - r * 0.5, x + r * 0.7, y + r * 0.8, x - r * 0.5, y + r * 0.7), 4);
        e.fabric(h, { color: 0x2b2836, weave: Weave.Denim, puff: 0, shadow: 0, pitch: 1.25 });
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + k, c = Math.cos(a), n = Math.sin(a);
          e.line(x + c * r * 1.05, y + n * r * 0.95, x + c * r * 0.45, y + n * r * 0.4, 0xe2d3b0, { w: 0.7, shadow: 0.2 });
        }
      };
      const holes: readonly (readonly [number, number, number])[] = back ? [[-5, -3, 2.6], [4.4, 5, 3.2], [-3, 8.4, 1.8], [5, -6, 1.6]] : [[-5.8, -4, 2.3], [-5.2, 5.4, 3], [5.6, 7.4, 2.2], [0.6, 1.6, 1.4]];
      holes.forEach(([x, y, r], i) => hole(x, y, r, i));
      // Somebody did try.
      const dx = back ? -7 : 1.4, dy = back ? 3 : 8.4;
      for (let i = -2; i <= 2; i++) {
        e.line(dx + i * 1.1, dy - 2.4, dx + i * 1.1, dy + 2.4, 0x7fa3d4, { w: 0.8, shadow: 0.2 });
        e.line(dx - 2.4, dy + i * 1.1, dx + 2.4, dy + i * 1.1, 0xa9c2e4, { w: 0.8, shadow: 0.2 });
      }
    },
    sleeve: { color: 0xcdbb96, weave: Weave.Knit, pitch: 1.7, fray: 1 }, cuff: 0xe2d3b0, ribbon: 0xcdbb96,
  },
  goingaway: {
    collar: true, open: 0xffffff,
    over: (e, back) => {
      all(e, { color: 0x9fcfc6, weave: Weave.Silk, gloss: 1, puff: 9, lift: 1.05, pitch: 0.9 });
      for (const x of [-7.4, -3.8, 3.8, 7.4]) e.stem(curve(pts(x * 0.62, 4, x * 0.9, 8, x * 1.14, 12.2)), 0x7fb3ab, { w: 0.8 });
      belt(e, 3.4, 0xe9f6f2);
      if (back) {
        e.satin(S.leaf(0, 4, 8, 5.6, 2.5), 0xe9f6f2, 0.5, { w: 1.1, gloss: 0.9 });
        e.satin(S.leaf(0, 4, 8, 5.6, 0.64), 0xe9f6f2, -0.5, { w: 1.1, gloss: 0.9 });
        e.satin(S.leaf(0, 4, 8, 3.4, 1.9), 0xd3ebe5, 0.2, { w: 1.1, gloss: 0.9 });
      } else {
        // A spray of something, pinned on in the taxi.
        e.sprig(curve(pts(-7.4, -1, -5.8, -4, -5.4, -7.6)), 0x6f9a62, 0x8dbb7c, { leafLen: 3.4, every: 2.6, w: 0.9 });
        e.flower(-5.6, -5.4, 2.7, 0xfffaf2, 0xf0c45a, 5, { w: 0.9 });
      }
      e.satinPath(curve(pts(-7.4, -10.8, 0, -8.4, 7.4, -10.8)), 3.4, 0xffffff, { w: 1, gloss: 0.7 });
      e.chain(HEM(12.4), 0xffffff, 2, { w: 0.8 });
    },
    sleeve: { color: 0x9fcfc6, weave: Weave.Silk, gloss: 1, pitch: 0.9 }, cuff: 0xffffff, leg: { color: 0xfaf5ea, print: Print.None, weave: Weave.Silk }, boot: 0xf2ede2, ribbon: 0xffffff,
  },
  stars: {
    collar: true, open: 0xf6dc8a,
    over: (e, back) => {
      all(e, { color: 0x27306e, weave: Weave.Silk, gloss: 0.8, puff: 9, lift: 1, pitch: 1 });
      const star = (x: number, y: number, r: number): void => {
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3 + x;
          e.line(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r, 0xfff0b4, { w: 0.9, gloss: 1, shadow: 0.2 });
        }
      };
      for (const [x, y, r] of back
        ? ([[-5, -6, 1.9], [4, -4, 1.4], [0, 1, 2.2], [-7, 4, 1.3], [7, 6, 2], [-3, 8.6, 1.6], [3, 11, 1.2]] as const)
        : ([[-6, -6.4, 1.5], [-3.4, -1.6, 2.1], [-8, 3.4, 1.3], [1.8, 4.4, 1.6], [-3.6, 8.4, 1.5], [7.6, 6.6, 2], [3, 10.6, 1.2]] as const)) star(x, y, r);
      if (back) e.satinPath(S.arc(3, 5.4, 3.2, 3.2, 1.9, 5.4), (t) => 2.6 * Math.sin(t * Math.PI) + 0.4, 0xf6dc8a, { w: 0.9, gloss: 0.9 });
      e.sequin(-9.4, 9, 1, 0xdfe6f4);
      e.sequin(9.8, 9.6, 1, 0xdfe6f4);
      e.chain(HEM(12.4), 0xdfe6f4, 2, { w: 0.8, gloss: 0.9 });
      e.satinPath(curve(pts(-7, -10.6, 0, -8.6, 7, -10.6)), 3, 0xdfe6f4, { w: 1, gloss: 0.9 });
    },
    sleeve: { color: 0x27306e, weave: Weave.Silk, gloss: 0.8, print: Print.Stars, color2: 0xf6dc8a, color3: 0xdfe6f4, scale: 5 }, cuff: 0xdfe6f4,
    leg: { color: 0xdfe6f4, print: Print.None, weave: Weave.Silk }, boot: 0x27306e, ribbon: 0xf6dc8a,
  },
  // ---- the last square
  linen: {
    collar: true, open: 0x9db4d6,
    over: (e, back) => {
      all(e, { color: 0xfbf8f0, weave: Weave.Linen, puff: 9, lift: 0.95, pitch: 1.4 });
      // White on white, and a line of somebody's chalk that was never brushed off.
      e.stem(curve(pts(-9, 8, -4, 5, -6.4, 0.8, -3, -3.4)), 0xe3ddce, { w: 1.1 });
      e.satin(S.leaf(-6.4, 1, 4.4, 2.6, -2.6), 0xe9e4d6, 0.5, { w: 0.9 });
      e.satin(S.leaf(-4.6, 5, 4.4, 2.6, -0.5), 0xe9e4d6, -0.5, { w: 0.9 });
      e.run(curve(pts(-12, 5.6, 0, 8, 12, 5.6)), 0x9db4d6, { w: 0.9, len: 2.4, gap: 2 });
      if (!back) placket(e, 0xded7c6);
      for (let i = -5; i <= 5; i++) e.satinPath(ellipse(i * 2.2, 13.2 - Math.abs(i) * 0.34, 0.9, 0.9), 0.8, 0xffffff, { w: 0.7, closed: true });
      e.satinPath(curve(pts(-7, -10.6, 0, -8.6, 7, -10.6)), 3.2, 0xffffff, { w: 1.1 });
    },
    sleeve: { color: 0xfbf8f0, weave: Weave.Linen }, cuff: 0xffffff, leg: { color: 0xfbf8f0, print: Print.None }, boot: 0xe9e2d2, ribbon: 0x9db4d6,
  },
  // ---- from everybody
  offcuts: {
    open: 0xf3e6cf,
    over: (e, back) => {
      const bits: [S.Shape, FabricOpts][] = [
        [pts(-7.9, -11.3, 0.4, -11, -0.8, -1.6, -11, -0.4), { color: 0x4f86b8, weave: Weave.Denim }],
        [pts(0.4, -11, 7.9, -11.3, 11, 0, -0.8, -1.6), { color: 0xf5ecd9, print: Print.Florets, color2: 0x7fa3d4, color3: 0x86ac66, scale: 5 }],
        [pts(-11, -0.4, -0.8, -1.6, -2.4, 6.4, -12.4, 6.6), { color: 0x2fa394, weave: Weave.Silk, gloss: 0.8 }],
        [pts(-0.8, -1.6, 11, 0, 12.4, 6.6, 5, 5.6, -2.4, 6.4), { color: 0x8a4f92, weave: Weave.Velvet }],
        [pts(-12.4, 6.6, -2.4, 6.4, -1.6, 14, -8, 13, -13.6, 11.4), { color: 0xa9a050, weave: Weave.Knit, pitch: 1.6 }],
        [pts(-2.4, 6.4, 5, 5.6, 12.4, 6.6, 13.6, 11.4, 8, 13, -1.6, 14), { color: 0xd9cfe8, weave: Weave.Lace }],
      ];
      for (const [s, o] of bits) e.fabric(s, { puff: 3, lift: 0.8, shadow: 0.4, pitch: 1.2, ...o });
      // Mr. Unwin did the seams. They are very good seams.
      const seam = (p: S.Shape): void => {
        for (let i = 0; i + 3 < p.length; i += 2) {
          const x0 = p[i]!, y0 = p[i + 1]!, x1 = p[i + 2]!, y1 = p[i + 3]!, L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / 1.9)), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
          for (let k = 0; k < n; k++) {
            const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
            e.line(x - nx * 1.2, y - ny * 1.2, x + nx * 1.2, y + ny * 1.2, 0xfff6e2, { w: 0.9, shadow: 0.3 });
          }
        }
      };
      seam(pts(0.4, -10, -0.8, -1.6, -2.4, 6.4, -1.6, 13));
      seam(pts(-10.6, -0.4, -0.8, -1.6, 10.6, 0));
      seam(pts(-12, 6.6, -2.4, 6.4, 5, 5.6, 12, 6.6));
      if (!back) pair(e, 0xf0c969, [-6, 2.4], -4.4, 1.7);
    },
    sleeve: { color: 0xc9b06a, weave: Weave.Knit, print: Print.Stripes, color2: 0x4f86b8, color3: 0xc9b06a, scale: 4, angle: 0, pitch: 1.6 }, cuff: 0x8a4f92,
    leg: { color: 0xf0e2ca, color2: 0x2fa394, color3: 0xf0e2ca }, boot: 0x8a4f92, ribbon: 0x2fa394,
  },
};

let worn: Dress | undefined;
/** What she has on over the coat, if anything. */
export const wearing = (): Dress | undefined => worn;

/** Dresses her for everything drawn from now on. '' is just the coat. */
export const dress = (a: Atlas, id: string): void => {
  const d = DRESS[id];
  if (d === worn) return;
  worn = d;
  for (const s of ['doll', 'dollL']) for (const p of ['body', 'bodyB', 'arm', 'leg', 'knot']) a.forget(`${s}/${p}`);
};

/** Draws something as if she were wearing this. */
export const inDress = (id: string, f: () => void): void => {
  const was = worn;
  worn = DRESS[id];
  try {
    f();
  } finally {
    worn = was;
  }
};
