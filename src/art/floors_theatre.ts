// The theatre floor: boards, velvet, and what was swept under them. Plum and midnight, with a dull gold thread, and a warm row of lamps along the front.
import { type Emb, Print, Weave } from './emb.ts';
import * as S from './shape.ts';
import type { FloorPalette } from './floors.ts';
import { DEFAULT_MOOD, type Mood } from '../gfx/renderer.ts';
import { mix, type Rgb } from '../core/color.ts';

const GILT = 0xb9a06a, CREAM = 0xd8caa8, PLUM = 0x6f4763, NIGHT = 0x454d79;

/** Admit one. */
const ticket = (e: Emb, x: number, y: number, a: number, c: Rgb): void => {
  const X = (p: S.Shape): S.Shape => S.xf(p, { x, y, rot: a });
  e.fabric(X(S.rect(-13, -6.5, 26, 13, 1.5)), { color: c, weave: Weave.Felt, puff: 2, lift: 0.5, shadow: 0.3 });
  e.run(X(S.rect(-10.6, -4.4, 21.2, 8.8, 1)), mix(c, 0x3b2a44, 0.55), { w: 0.9, len: 2, gap: 1.2, closed: true, shadow: 0, gloss: 0.1 });
  e.run(X(S.pts(5.4, -6, 5.4, 6)), mix(c, 0x3b2a44, 0.7), { w: 1, len: 1.2, gap: 1.2, shadow: 0, gloss: 0.1 });
  e.run(X(S.pts(-7.5, 0, 2.6, 0)), mix(c, 0x3b2a44, 0.6), { w: 1.7, len: 1.6, gap: 0.9, shadow: 0, gloss: 0.1 });
};

/** Comedy or tragedy, depending which way up the mouth is. */
const mask = (e: Emb, x: number, y: number, a: number, glad: boolean, c: Rgb): void => {
  const X = (p: S.Shape): S.Shape => S.xf(p, { x, y, rot: a }), k = mix(c, 0x3b2a44, 0.75);
  e.satin(X(S.blob(S.pts(-10, -9, 0, -11, 10, -9, 9, 3, 0, 12, -9, 3), 5)), c, a + 0.2, { w: 1.7, gloss: 0.3, shadow: 0.35 });
  for (const s of [-1, 1]) e.stem(X(S.curve(S.pts(s * 6.4, glad ? -2 : -4, s * 4, glad ? -4.4 : -3.4, s * 1.8, glad ? -2.4 : -1.4))), k, { w: 1.3, shadow: 0, gloss: 0.1 });
  e.stem(X(S.curve(glad ? S.pts(-4.6, 2, 0, 6.4, 4.6, 2) : S.pts(-4, 6.4, 0, 3, 4, 6.4))), k, { w: 1.4, shadow: 0, gloss: 0.1 });
};

export const THEATRE_FLOOR: FloorPalette = {
  ground: [
    // boards
    { color: 0x8a6c56, weave: Weave.Corduroy },
    { color: 0x7c5f4e, weave: Weave.Corduroy },
    // house tabs, laid flat
    { color: PLUM, weave: Weave.Felt },
    { color: NIGHT, print: Print.Stars, color2: 0x8d86a0, scale: 46 },
    { color: 0x654062, print: Print.Diamonds, color2: 0x6f486c, color3: 0x9a8258, scale: 38 },
    { color: 0x5d3a58, weave: Weave.Velvet },
  ],
  accent: [
    { color: 0xa78f62, weave: Weave.Felt },
    { color: 0x3c4470, print: Print.Stars, color2: 0xb3a27a, scale: 26 },
    { color: 0x7d5068, print: Print.Stripes, color2: 0x916680, color3: 0xb39c6c, scale: 20 },
    { color: 0x587480, weave: Weave.Felt },
  ],
  binding: { color: 0x5b2f4a, weave: Weave.Silk, print: Print.Stripes, color2: 0x8c7446, scale: 22 },
  quilting: 0xb89d68,
  scatterCount: 34,
  scatter: (e, x, y, r) => {
    const k = r.next(), a = r.spread(0.9);
    if (k < 0.26) ticket(e, x, y, a, r.pick([0xb8a583, 0xa5868f, 0x8a93a8]));
    else if (k < 0.42) mask(e, x, y, a * 0.6, r.chance(0.5), r.pick([0xb7aa92, 0x9a8aa0]));
    else if (k < 0.66) {
      const n = r.int(2, 4);
      for (let i = 0; i < n; i++) {
        const q = r.range(3.4, 6.4);
        e.satin(S.star(x + r.spread(24), y + r.spread(18), q, q * 0.42, 5, r.angle()), r.pick([GILT, CREAM, 0x9a8258]), r.angle(), { w: 1.4, gloss: 0.5, shadow: 0.35 });
      }
    } else if (k < 0.84) {
      // somebody's hem has been shedding
      const n = r.int(3, 7), c = r.pick([0x7f9aa3, 0x9a7f9c, 0xa8925f]);
      for (let i = 0; i < n; i++) e.sequin(x + r.spread(20), y + r.spread(15), r.range(1.5, 2.5), c, { shadow: 0.4 });
    } else {
      // a bar of something, dropped by the second violins
      const w = r.pick([GILT, 0x9a8258]);
      for (let i = 0; i < 2; i++) {
        const qx = x + i * 11 - 5, qy = y + (i ? -3 : 0);
        e.satin(S.ellipse(qx, qy, 3.3, 2.4, -0.4, 14), w, 0.4, { w: 1.2, gloss: 0.4, shadow: 0.3 });
        e.stem(S.pts(qx + 2.8, qy - 1, qx + 2.8, qy - 14), w, { w: 1.2, shadow: 0.3 });
      }
      e.satinPath(S.pts(x - 2.2, y - 14, x + 8.8, y - 17), 2.8, w, { w: 1.2, shadow: 0.3 });
    }
  },
};

export const THEATRE_MOOD: Mood = {
  ...DEFAULT_MOOD,
  ambient: 0x8f8cc8, ambientK: 0.6, key: 0xffdcb0, keyK: 0.9,
  void0: 0x100a1a, void1: 0x2c1732, lift: [0.004, 0, 0.012], gain: [1.03, 0.99, 0.98], sat: 1.08, contrast: 1.05, vignette: 0.38, bloom: 0.36,
};
