// The Fray: what forgetting looks like. Everything here is cold, faded and coming apart (greys,
// violets, bone, pale glowing eyes) so that the heroine's red thread is always the warmest thing on
// screen and danger always reads as cold.
import { type Emb, Weave } from './emb.ts';
import * as S from './shape.ts';
import { mix, ramp, shade, type Rgb } from '../core/color.ts';
import type { Recipe } from '../gfx/atlas.ts';
import type { ArtPack } from './creatures/types.ts';
import { enemyRigs } from '../view/rigs.ts';

export const FRAY = {
  ink: 0x2b2438 as Rgb,
  violet: 0x5b4a73 as Rgb,
  plum: 0x6d3f63 as Rgb,
  grey: 0x8d879b as Rgb,
  bone: 0xd9d0c0 as Rgb,
  eye: 0xd6f4ff as Rgb,
  steel: 0xaab4c4 as Rgb,
};

/** The cold pale eye every Fray has. */
export const eye = (e: Emb, x: number, y: number, r: number): void => {
  e.satin(S.ellipse(x, y, r * 1.45, r * 1.6), 0x17111f, 0.3, { w: 1.3, shadow: 0.2 });
  e.bead(x, y, r, FRAY.eye, { shadow: 0.1 });
};

export const frayRecipes: Record<string, Recipe> = {
  blob: (e) => void e.fabric(S.ellipse(0, 0, 16, 8), { color: 0x000000, weave: Weave.Felt, shadow: 0 }),

  // ---- lint
  'lint/body': (e) => {
    const c = ramp([[0, 0xb7b1c4], [0.55, 0x8d879b], [1, 0x57506a]]);
    const stray = [0xb0626a, 0x6a86a8, 0xb99a5f, 0x7b9a7c];
    for (let ring = 0; ring < 4; ring++) {
      const rr = 15.5 - ring * 4;
      const n = Math.round(26 - ring * 5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + ring * 0.4 + (e.rnd() - 0.5) * 0.25;
        const r0 = rr * (0.45 + e.rnd() * 0.15), r1 = rr * (0.88 + e.rnd() * 0.26);
        const b = a + (e.rnd() - 0.5) * 1.1;
        const x = Math.cos(a) * r0, y = Math.sin(a) * r0;
        e.line(x, y, Math.cos(b) * r1, Math.sin(b) * r1, e.rnd() < 0.08 ? stray[(e.rnd() * 4) | 0]! : c((y + 12) / 26 + (e.rnd() - 0.5) * 0.35), { w: 2.1, gloss: 0.1, shadow: 0.4 });
      }
    }
    eye(e, -4.3, 0.5, 2.1);
    eye(e, 4.5, 0.3, 2.5);
  },

  // ---- snippet: embroidery scissors, one half per part, pivot on the screw
  'snippet/half': (e) => {
    e.fabric(S.blob(S.pts(-2.2, 1, -1.2, -10, 1.4, -31, 3.6, -14, 3.4, 1), 6), { color: 0xc6ced9, weave: Weave.Silk, puff: 3, lift: 1.15, gloss: 1, pitch: 0.7, shadow: 0.7 });
    e.back(S.curve(S.pts(1.2, -28, 0.2, -12, 0, -2)), 0x7d8798, { w: 0.9 });
    e.satinPath(S.curve(S.pts(1, 0, -2.6, 6, -6.4, 10)), 4, 0x8a7a52, { w: 1.4, gloss: 0.9 });
    e.satinPath(S.ellipse(-9.4, 15.4, 6.2, 5.2, 0.7), 3.6, (_x, y) => mix(0xb79a55, 0x6b5730, (y - 9) / 14), { w: 1.4, gloss: 0.9, closed: true });
  },
  'snippet/screw': (e) => {
    e.button(0, 0, 4.6, 0x3a3148, 2, 0.3, null, { gloss: 1 });
    e.bead(0, 0, 2.6, FRAY.eye);
  },

  // ---- pincushion
  'pincushion/body': (e) => {
    const shp = S.blob(S.pts(-21, 2, -17, -11, -6, -15, 6, -15, 17, -11, 21, 2, 14, 13, 0, 16, -14, 13));
    e.fabric(shp, { color: FRAY.plum, weave: Weave.Velvet, puff: 18, lift: 1, shadow: 0.7 });
    for (const k of [-0.9, -0.42, 0, 0.42, 0.9])
      e.stem(S.curve(S.pts(k * 3, -14, k * 21, 0, k * 11, 14.4)), 0x3d2540, { w: 1.5, shadow: 0.5 });
    e.satin(S.star(0, -13, 10, 3.6, 5, 0.3), 0x7f8f7c, 0.8, { w: 1.6 });
    e.knot(0, -14, 2.6, 0x5d6d5c);
    eye(e, -6.5, 0.5, 2.5);
    eye(e, 6.5, 0.5, 2.5);
    e.stem(S.curve(S.pts(-4, 7.6, 0, 6, 4, 7.6)), 0x17111f, { w: 1.4 });
  },
  'pincushion/pin': (e) => {
    e.fabric(S.pts(0, -0.9, 15, -0.5, 15, 0.5, 0, 0.9), { color: 0xd8dfe8, weave: Weave.Silk, puff: 0.8, lift: 1.2, gloss: 1, shadow: 0.5, pitch: 0.6 });
    e.bead(16.4, 0, 2.9, 0xe9e2d2);
  },

  // ---- thimble
  'thimble/dome': (e) => {
    const shp = S.blob(S.pts(-17, 12, -16, -8, -9, -19, 0, -21, 9, -19, 16, -8, 17, 12, 0, 15), 6);
    e.fabric(shp, { color: 0x9aa3b5, weave: Weave.Silk, puff: 13, lift: 1.15, gloss: 1, shadow: 0.7, pitch: 1 });
    for (let j = 0; j < 5; j++)
      for (let i = -3; i <= 3; i++) {
        const y = -14 + j * 4.6, w = 4.4 * Math.sqrt(1 - ((y + 3) / 24) ** 2);
        const x = (i + (j % 2) * 0.5) * w;
        if (Math.abs(x) < 13) e.knot(x, y, 1.15, 0x596274, { shadow: 0, gloss: 0.6 });
      }
    e.satinPath(S.curve(S.pts(-17, 11, 0, 14.4, 17, 11)), 4.6, (x) => mix(0xc7cedb, 0x7d879a, Math.abs(x) / 17), { w: 1.6, gloss: 1 });
  },
  'thimble/face': (e) => {
    e.satin(S.blob(S.pts(-11, 0, 0, -2, 11, 0, 9, 7, 0, 9, -9, 7)), 0x17111f, 0, { w: 1.8, gloss: 0.2 });
    e.bead(-4.6, 3, 2.3, FRAY.eye);
    e.bead(4.6, 3, 2.3, FRAY.eye);
  },
  'thimble/foot': (e) => void e.fabric(S.blob(S.pts(-5, -3, 5, -3, 6, 3, 0, 5, -6, 3)), { color: FRAY.ink, weave: Weave.Leather, puff: 4, lift: 0.9 }),
  'thimble/shield': (e) => {
    e.button(0, 0, 17, 0x4a4258, 4, 0.75, 0x9f97ad, { gloss: 1 });
  },

  // ---- moth
  'moth/wing': (e) => {
    const c = ramp([[0, 0x6b6072], [0.35, 0xb9ae9f], [0.65, 0xe2d8c6], [0.85, 0x9b8c80], [1, 0x5f5461]]);
    const w1 = S.blob(S.pts(1, -3, 11, -15, 25, -17, 26, -5, 14, 3));
    const w2 = S.blob(S.pts(1, 0, 13, 1, 20, 9, 13, 17, 4, 10));
    const d = (x: number, y: number): number => Math.hypot(x, y) / 31;
    e.paint(w2, (x, y, r) => c(d(x, y) * 1.3 + (r - 0.5) * 0.14), (x, y) => Math.atan2(y, x), { w: 1.7, len: 7, gloss: 0.4 });
    e.paint(w1, (x, y, r) => c(d(x, y) + (r - 0.5) * 0.14), (x, y) => Math.atan2(y, x), { w: 1.7, len: 7, gloss: 0.4 });
    e.satin(S.ellipse(18, -10, 3.7, 3.7), 0x2b2438, 0.5, { w: 1.3 });
    e.bead(18, -10, 1.9, FRAY.eye);
  },
  'moth/body': (e) => {
    e.satinPath(S.pts(0, -9, 0, 13), (t) => 8.5 * Math.sin(0.55 + t * 2.3), (_x, y, r) => shade(mix(0xcfc4b4, 0x7a6d74, (((y + 9) / 4) | 0) % 2 ? 0.8 : 0.1), (r - 0.5) * 0.06), { w: 1.9 });
    e.paint(S.ellipse(0, -8, 5.6, 4.6), (_x, _y, r) => mix(0xe8dfd0, 0xa99c98, r), (x) => 1.57 + x * 0.12, { w: 1.6, len: 5 });
    eye(e, -2.8, -9, 1.5);
    eye(e, 2.8, -9, 1.5);
    e.stem(S.curve(S.pts(-1.6, -12, -5, -18, -10, -20)), 0x6b6072, { w: 1.1 });
    e.stem(S.curve(S.pts(1.6, -12, 5, -18, 10, -20)), 0x6b6072, { w: 1.1 });
  },

  // ---- shots
  'shot/pin': (e) => {
    e.fabric(S.pts(-11, -1, 9, -0.6, 13, 0, 9, 0.6, -11, 1), { color: 0xf2f6fa, weave: Weave.Silk, puff: 0.9, lift: 1.2, gloss: 1, shadow: 0.9, pitch: 0.6 });
    e.bead(-11, 0, 4.2, 0xbfe4f5);
  },
  'shot/dust': (e) => {
    e.paint(S.ellipse(0, 0, 8.5, 8.5), (_x, _y, r) => mix(0xf0fbff, 0x9fb7cf, r), (x, y) => Math.atan2(y, x) + 1, { w: 1.8, len: 6 });
  },

  // ---- bits and pieces used by effects
  'fx/bit': (e) => void e.line(-4.5, 0, 4.5, 0, 0xffffff, { w: 2.3, shadow: 0.3 }),
  'fx/curl': (e) => void e.back(S.curve(S.pts(-7, 1, -3, -3, 1, 1, 5, -2, 8, 1)), 0xffffff, { w: 1.9, len: 2.4, shadow: 0.3 }),
  'fx/fluff': (e) => void e.paint(S.ellipse(0, 0, 7, 6), 0xffffff, (x, y) => Math.atan2(y, x) + 1.2, { w: 2, len: 6, gloss: 0, shadow: 0.25 }),
  'fx/leaf': (e) => void e.satin(S.leaf(-6, 0, 12, 6, 0), 0xffffff, 0.6, { w: 1.5 }),
  'fx/petal': (e) => void e.satin(S.leaf(-5, 0, 10, 6.4, 0, 0.62), 0xffffff, 0, { w: 1.5 }),

  // ---- pickups
  'pick/button1': (e) => void e.button(0, 0, 7, 0xe9b44c, 2, 0.4, 0xfff3d6),
  'pick/button5': (e) => void e.button(0, 0, 9.5, 0xd2332e, 4, 0.7, 0xfff3d6),
  'pick/stuffing': (e) => {
    e.paint(S.blob(S.pts(-10, 2, -8, -6, 0, -9, 8, -6, 10, 2, 4, 8, -5, 8)), (_x, y, r) => mix(0xffffff, 0xe9d9c0, (y + 8) / 18 + r * 0.3), (x, y) => Math.atan2(y, x) + 1.4, { w: 2.6, len: 8 });
    e.fabric(S.heart(0, 0, 4.4), { color: 0xd2332e, weave: Weave.Felt, puff: 3, lift: 0.9 });
  },

  // ---- props
  'prop/reel': (e) => {
    // seen from above at a tilt: wooden caps, a drum of thread between
    e.fabric(S.ellipse(0, 15, 24, 12), { color: 0x9a6b3c, weave: Weave.Corduroy, angle: 0.3, puff: 6, lift: 0.8, shadow: 0.8, pitch: 0.9 });
    const drum = S.blob(S.pts(-20, 12, -19, -12, 19, -12, 20, 12, 0, 19), 5);
    e.satin(drum, (x, _y, r) => shade(mix(0x4f7f86, 0x23474f, Math.abs(x) / 21), (r - 0.5) * 0.05), 0.05, { w: 2.2, len: 60 });
    e.fabric(S.ellipse(0, -15, 24, 12.5), { color: 0xc08a52, weave: Weave.Corduroy, angle: 0.3, puff: 6, lift: 0.8, shadow: 0.8, pitch: 0.9 });
    e.satin(S.ellipse(0, -15, 7, 3.8), 0x2f1f16, 0, { w: 1.4 });
    e.back(S.ellipse(0, -15, 16, 8), 0x8a5a2f, { w: 1.1, closed: true });
  },
  'prop/bigbutton': (e) => void e.button(0, 0, 20, 0x3f7f7a, 4, 0.4, 0xf3e6cf),
};

const pick = (pre: string): Record<string, Recipe> => Object.fromEntries(Object.entries(frayRecipes).filter(([k]) => k.startsWith(pre)));

export const GARDEN_ART: ArtPack = {
  creatures: [
    { id: 'lint', colors: [0xb7b1c4, 0x8d879b, 0x57506a, 0xb99a5f], recipes: pick('lint/'), rig: enemyRigs['lint']! },
    { id: 'snippet', colors: [0xc6ced9, 0x8a7a52, 0x7d8798], recipes: pick('snippet/'), rig: enemyRigs['snippet']! },
    { id: 'pincushion', colors: [0x6d3f63, 0x8a5280, 0x3d2540, 0xe9e2d2], recipes: pick('pincushion/'), rig: enemyRigs['pincushion']! },
    { id: 'thimble', colors: [0x9aa3b5, 0x4a4258, 0x596274], recipes: pick('thimble/'), rig: enemyRigs['thimble']! },
    { id: 'moth', colors: [0xe2d8c6, 0xb9ae9f, 0x6b6072], recipes: pick('moth/'), rig: enemyRigs['moth']! },
  ],
  props: [
    {
      id: 'pearl', recipes: {}, shadow: 0.7,
      draw: (g, p, t, w) => {
        const spent = (p.n['cool'] ?? 0) > w.t, wb = Math.sin(p.wobble * 20) * p.wobble * 0.5;
        g.part(spent ? 'pin/spent' : 'pin/pearl', 0, -8, wb, spent ? 0.9 : 1 + 0.04 * Math.sin(t * 3 + p.id), undefined, { glow: spent ? 0 : 0.12 });
      },
    },
    { id: 'reel', recipes: pick('prop/reel'), draw: (g, p) => g.part('prop/reel', 0, -10, Math.sin(p.wobble * 16) * p.wobble * 0.16) },
    { id: 'bigbutton', recipes: pick('prop/bigbutton'), draw: (g, p, t) => g.part('prop/bigbutton', 0, -2, Math.sin(p.wobble * 16) * p.wobble * 0.16 + (p.yank ? t * 9 : 0)) },
  ],
  shots: [
    { kind: 'pin', recipe: frayRecipes['shot/pin']!, turn: 'aim', r: 7.5 },
    { kind: 'dust', recipe: frayRecipes['shot/dust']!, turn: 'spin', r: 8 },
  ],
  extra: { ...pick('blob'), ...pick('fx/'), ...pick('pick/') },
};
