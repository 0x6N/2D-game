// The six cloths. Each has one unmistakable look, used on the map, on patch cards and in the build.
import { Print, Weave, type Emb, type FabricOpts } from './emb.ts';
import * as S from './shape.ts';
import type { Fabric, SquareType } from '../run/types.ts';
import { mix, shade, type Rgb } from '../core/color.ts';

export interface FabricLook {
  name: string;
  about: string;
  cloth: FabricOpts;
  /** Contrast thread for borders and icons on this cloth. */
  thread: Rgb;
  /** Darker companion for icon fills. */
  dark: Rgb;
  /** CSS accent. */
  css: string;
  /** Dark enough of it to put pale words on. */
  label: string;
}

export const FABRIC: Record<Fabric, FabricLook> = {
  cotton: { name: 'Cotton', about: 'catching more', thread: 0xfff4e2, dark: 0x9c4a4e, css: '#d98d88', label: '#a4494f', cloth: { color: 0xe6d3bd, weave: Weave.Linen, print: Print.Gingham, color2: 0xcf7f7b, scale: 17 } },
  denim: { name: 'Denim', about: 'anchors and weight', thread: 0xe9b44c, dark: 0x1f3050, css: '#4a6a9c', label: '#45659a', cloth: { color: 0x41608f, weave: Weave.Denim, pitch: 1.6 } },
  silk: { name: 'Silk', about: 'lunges and speed', thread: 0xf6eed6, dark: 0x1d5a57, css: '#3f9a92', label: '#256f69', cloth: { color: 0x3f9a92, weave: Weave.Silk, gloss: 1 } },
  velvet: { name: 'Velvet', about: 'patterns and drama', thread: 0xf0c987, dark: 0x3b1538, css: '#7d3c73', label: '#7d3c73', cloth: { color: 0x7d3c73, weave: Weave.Velvet } },
  wool: { name: 'Wool', about: 'warmth and keeping hold', thread: 0xf6eed6, dark: 0x4b5637, css: '#9a9a62', label: '#666a38', cloth: { color: 0x9d9c66, weave: Weave.Knit, pitch: 2.6 } },
  lace: { name: 'Lace', about: 'tears, loops and holes', thread: 0x6b5f8c, dark: 0x6b5f8c, css: '#d9cfc0', label: '#6b5f8c', cloth: { color: 0xd9cfc2, weave: Weave.Linen, print: Print.Diamonds, color2: 0xc3b6cf, color3: 0xf6efe2, scale: 15 } },
};

/** Small embroidered emblems for the kinds of square that are not patches. */
export const typeEmblem = (e: Emb, t: SquareType, x: number, y: number, s: number): void => {
  const X = (p: S.Shape): S.Shape => S.xf(p, { x, y, s });
  if (t === 'tea') {
    e.fabric(X(S.blob(S.pts(-13, -7, 11, -7, 9, 7, 3, 12, -5, 12, -11, 7))), { color: 0xf6ead2, weave: Weave.Silk, puff: 9 * s, lift: 1, shadow: 0.6 });
    e.satinPath(X(S.curve(S.pts(11, -4, 18, -3, 17, 4, 9, 5))), 3 * s, 0xf6ead2, { w: 1.4 });
    e.satin(X(S.ellipse(-1, -7, 11.5, 3)), 0x9a5b33, 0, { w: 1.4 });
    e.flower(x - 1 * s, y + 3 * s, 5 * s, 0xd98d88, 0xe9b44c, 5);
    for (const k of [-5, 2]) e.stem(X(S.curve(S.pts(k, -12, k + 3, -16, k - 1, -20, k + 2, -24))), 0xffffff, { w: 1.4 });
  } else if (t === 'stall') {
    e.fabric(X(S.pts(-17, -12, 17, -12, 20, 0, -20, 0)), { color: 0xf6ead2, print: Print.Stripes, color2: 0x4f8f86, color3: 0xf6ead2, scale: 9 * s, puff: 5 * s });
    for (let i = 0; i < 5; i++) e.satin(X(S.ellipse(-16 + i * 8, 1, 4, 4)), i % 2 ? 0xf6ead2 : 0x4f8f86, 1.57, { w: 1.4 });
    e.satinPath(X(S.pts(-15, 3, -15, 17)), 3 * s, 0x8a5a2f, { w: 1.4 });
    e.satinPath(X(S.pts(15, 3, 15, 17)), 3 * s, 0x8a5a2f, { w: 1.4 });
    e.button(x - 5 * s, y + 11 * s, 5 * s, 0xe9b44c, 4, 0.4, 0xfff4e2);
    e.button(x + 6 * s, y + 12 * s, 4 * s, 0xc7637a, 2, 0.4, 0xfff4e2);
  } else if (t === 'keepsake') {
    e.fabric(X(S.rect(-17, -11, 34, 23, 2)), { color: 0xf6ead2, weave: Weave.Felt, puff: 5 * s, shadow: 0.6 });
    e.back(X(S.pts(-17, -10, 0, 4, 17, -10)), 0x8a6a4a, { w: 1.5 });
    e.fabric(X(S.heart(0, 3, 5.5)), { color: 0xb8506a, weave: Weave.Felt, puff: 4 * s });
  } else if (t === 'snarl') {
    const c = [0x57506a, 0x8d879b, 0x3a3148];
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7, r = 6 + (i % 4) * 3.4;
      e.stem(S.ellipse(x + Math.cos(a) * 3 * s, y + Math.sin(a) * 3 * s, r * s, r * 0.62 * s, a), c[i % 3]!, { w: 2.2 * s, closed: true });
    }
    e.bead(x - 4 * s, y - 1 * s, 2.4 * s, 0xd6f4ff);
    e.bead(x + 4 * s, y - 1 * s, 2.4 * s, 0xd6f4ff);
  } else if (t === 'onepull') {
    e.fabric(X(S.rect(-9, -14, 18, 5, 2)), { color: 0xc08a52, weave: Weave.Corduroy, puff: 2 });
    e.fabric(X(S.rect(-9, 10, 18, 5, 2)), { color: 0xc08a52, weave: Weave.Corduroy, puff: 2 });
    e.satin(X(S.rect(-7, -10, 14, 21)), (px) => shade(0xd2332e, -Math.abs(px - x) * 0.012), 0.08, { w: 1.8, len: 60 });
    e.stem(X(S.curve(S.pts(7, 6, 15, 9, 18, 1, 24, 4))), 0xd2332e, { w: 1.8 });
  }
};

export const faded = (c: Rgb): Rgb => mix(shade(c, 0, 0.12), 0x6f6b78, 0.35);
