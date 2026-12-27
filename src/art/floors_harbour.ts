// The Harbour underfoot: denim that has been in the sun, sailcloth that has been in the sea, and rope round the edge of all of it.
import { type Emb, Print, Weave } from './emb.ts';
import * as S from './shape.ts';
import type { FloorPalette } from './floors.ts';
import type { Rng } from '../core/rng.ts';
import { DEFAULT_MOOD, type Mood } from '../gfx/renderer.ts';
import { mix, type Rgb } from '../core/color.ts';

/** Two in the afternoon, the second week of August. Out past the hem it gets deep quickly. */
export const HARBOUR_MOOD: Mood = {
  ...DEFAULT_MOOD, ambient: 0xa3b6d6, ambientK: 0.64, key: 0xfff0cf, keyK: 1.02, keyDir: [-0.46, -0.66, 0.62],
  void0: 0x08131f, void1: 0x133146, lift: [0, 0.002, 0.012], gain: [1.03, 1.01, 0.98], sat: 1.05, contrast: 1.05, vignette: 0.33, bloom: 0.34,
};

const FOAM = 0xf3ead2, INK = 0x3b5673, SAND = 0xdcbf8d, CORAL = 0xd59a86, WEED = 0x6f9c90, SHELL = 0xecd3bd;

type Motif = (e: Emb, x: number, y: number, r: Rng) => void;
const at = (p: S.Shape, x: number, y: number, rot = 0, s = 1): S.Shape => S.xf(p, { x, y, rot, s });

/** A little felt boat, going about its business. */
const boat: Motif = (e, x, y, r) => {
  const rot = r.spread(0.16), f = r.chance(0.5) ? 1 : -1, hull = r.pick([INK, WEED, 0xb98f5c] as Rgb[]), T = (p: S.Shape): S.Shape => at(S.xf(p, { sx: f }), x, y, rot);
  e.stem(T(S.pts(0, 3, 0, -21)), 0x8d6f4b, { w: 1.7 });
  e.fabric(T(S.pts(1.6, -20, 1.6, -1, 14, -1)), { color: 0xf1e8d2, weave: Weave.Linen, puff: 4, lift: 0.8, shadow: 0.5, pitch: 1.2 });
  e.fabric(T(S.pts(-1.6, -17, -1.6, -1, -10, -1)), { color: r.pick([0xe3c48f, 0x9fbccb, 0xd9b3a2] as Rgb[]), weave: Weave.Linen, puff: 3, lift: 0.8, shadow: 0.5, pitch: 1.2 });
  e.fabric(T(S.blob(S.pts(-15, 1.6, 0, 2.4, 16, 1, 11, 9, 0, 10.4, -10, 9), 4)), { color: hull, weave: Weave.Felt, puff: 5, lift: 0.95, shadow: 0.6 });
  e.run(T(S.curve(S.pts(-12.4, 4.4, 0, 5.4, 13, 4))), FOAM, { w: 1.1, len: 2.4, gap: 1.7 });
  for (const o of [-9, 1, 11]) e.stem(T(S.curve(S.pts(o - 6, 14, o - 2, 12, o + 2, 14, o + 6, 12.6))), FOAM, { w: 1.4 });
};
const anchor: Motif = (e, x, y, r) => {
  const c = r.chance(0.5) ? INK : FOAM, rot = r.spread(0.5), T = (p: S.Shape): S.Shape => at(p, x, y, rot, 0.95);
  e.satinPath(T(S.ellipse(0, -13, 3, 3)), 1.9, c, { w: 1.1, closed: true });
  e.satinPath(T(S.pts(0, -10, 0, 9)), 2.6, c, { w: 1.3 });
  e.satinPath(T(S.pts(-6, -6, 6, -6)), 2.2, c, { w: 1.2 });
  e.satinPath(T(S.curve(S.pts(-10, 2, -7, 8, 0, 10, 7, 8, 10, 2))), 2.8, c, { w: 1.3 });
  for (const s of [-1, 1]) e.satin(T(S.pts(s * 7.4, 3.4, s * 11.6, -1.4, s * 12.6, 4.6)), c, 0.5, { w: 1.1 });
  e.stem(T(S.curve(S.pts(2.4, -13, 9, -16, 8, -9, 14, -7, 12, 0, 17, 3))), SAND, { w: 1.7 });
};
const gulls: Motif = (e, x, y, r) => {
  for (let i = 0, n = r.int(2, 3); i < n; i++) {
    const a = x + r.spread(30), b = y + r.spread(24), s = r.range(5, 8.5), o = r.spread(0.25);
    e.satinPath(at(S.curve(S.pts(-s, 1, -s * 0.55, -s * 0.42, 0, 0.6, s * 0.55, -s * 0.42, s, 1)), a, b, o), (t) => 0.9 + 1.5 * Math.sin(t * Math.PI), i ? FOAM : INK, { w: 1.1 });
  }
};
const waves: Motif = (e, x, y, r) => {
  const n = r.int(2, 3);
  for (let j = 0; j < n; j++) {
    const w = 13 + r.range(0, 9), ox = r.spread(7), p: number[] = [];
    for (let i = 0; i <= 12; i++) p.push(x + ox + (i / 6 - 1) * w, y + j * 7 - Math.abs(Math.sin((i / 12) * Math.PI * 3)) * 3.6);
    e.stem(p, mix(FOAM, 0x9fbccb, j * 0.3), { w: 1.6, gloss: 0.5 });
  }
};
const starfish: Motif = (e, x, y, r) => {
  const s = r.range(6.5, 10), rot = r.angle(), c = r.pick([SAND, CORAL, 0xe3c48f] as Rgb[]);
  e.fabric(S.blob(S.star(x, y, s, s * 0.42, 5, rot), 3), { color: c, weave: Weave.Felt, puff: s * 0.36, lift: 0.95, shadow: 0.55 });
  for (let i = 0; i < 5; i++) for (const q of [0.26, 0.5, 0.74]) e.knot(x + Math.cos(rot + (i / 5) * Math.PI * 2) * s * q, y + Math.sin(rot + (i / 5) * Math.PI * 2) * s * q, 0.8, FOAM, { shadow: 0.2 });
};
const shell: Motif = (e, x, y, r) => {
  const rot = r.spread(0.9), n = 7, s = r.range(0.7, 1), c = r.pick([SHELL, 0xe6d9c0, 0xcfc3cf] as Rgb[]);
  for (let i = 0; i < n; i++) {
    const a = rot - Math.PI * (0.12 + (0.76 * i) / (n - 1));
    e.satin(S.leaf(x, y, (13 - Math.abs(i - 3)) * s, 4 * s, a, 0.82), i % 2 ? c : mix(c, 0xb98f7a, 0.35), a + 1.57, { w: 1.2 });
  }
};
const fish: Motif = (e, x, y, r) => {
  const dir = r.chance(0.5) ? 0 : Math.PI, c = r.pick([0x8fb3bd, WEED, 0xc9d3d3] as Rgb[]);
  for (let i = 0, n = r.int(1, 3); i < n; i++) {
    const a = x + i * 15 * (dir ? 1 : -1) + r.spread(4), b = y + r.spread(13), rot = dir + r.spread(0.2);
    e.satin(at(S.leaf(-8, 0, 16, 7, 0, 0.42), a, b, rot), (_x, _y, q) => mix(c, INK, q * 0.35), rot + 1.3, { w: 1.2, gloss: 0.9 });
    e.satin(at(S.pts(6.4, 0, 12.4, -4.2, 10.8, 0, 12.4, 4.2), a, b, rot), mix(c, INK, 0.3), rot + 1.57, { w: 1.1 });
    e.knot(a - Math.cos(rot) * 4.4, b - Math.sin(rot) * 4.4 - 0.8, 0.8, 0x2f3e55);
  }
};
/** An end of rope, tidied up by someone with standards. */
const coil: Motif = (e, x, y, r) => {
  const p: number[] = [], rot = r.angle(), n = 34;
  for (let i = 0; i <= n; i++) {
    const a = rot + (i / n) * Math.PI * 5, q = 3 + (i / n) * 9;
    p.push(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.9);
  }
  const l = p.length;
  p.push(p[l - 2]! + 8, p[l - 1]! + 3, p[l - 2]! + 15, p[l - 1]! - 1);
  let k = 0;
  e.stem(p, () => (k++ % 2 ? 0xd9c18f : 0xb99b66), { w: 2.1, len: 4 });
};
const bubbles: Motif = (e, x, y, r) => {
  for (let i = 0, n = r.int(4, 7); i < n; i++) {
    const a = x + r.spread(20), b = y + r.spread(18), s = r.range(1.3, 3);
    if (s > 2.2) e.satinPath(S.ellipse(a, b, s, s), 1.2, FOAM, { w: 0.9, closed: true });
    else e.knot(a, b, s, r.pick([FOAM, 0xb9d0dd, SAND] as Rgb[]));
  }
};
const light: Motif = (e, x, y) => {
  e.fabric(S.pts(x - 5, y - 13, x + 5, y - 13, x + 7.6, y + 13, x - 7.6, y + 13), { color: 0xf1e8d2, weave: Weave.Felt, puff: 6, lift: 0.95, shadow: 0.6 });
  for (const [a, b, w] of [[-6, -0.5, 6.1], [5.5, 10.5, 7]] as const) e.satin(S.pts(x - w + 0.4, y + a, x + w - 0.4, y + a, x + w, y + b, x - w, y + b), 0x4f7396, 0, { w: 1.3 });
  e.satin(S.rect(x - 3.6, y - 20, 7.2, 7), 0xf0dca8, 1.57, { w: 1.2, gloss: 1 });
  e.fabric(S.pts(x - 6, y - 19, x, y - 26, x + 6, y - 19), { color: 0x3b5673, weave: Weave.Felt, puff: 3, lift: 1 });
  for (const s of [-1, 1]) for (const q of [-0.3, 0, 0.3]) e.run(S.pts(x + s * 9, y - 17 + q * 6, x + s * 24, y - 17 + q * 26), 0xe9d6a4, { w: 1.2, len: 3, gap: 2.4 });
  for (const o of [-10, 0, 10]) e.stem(S.curve(S.pts(x + o - 6, y + 17, x + o - 2, y + 15, x + o + 2, y + 17, x + o + 6, y + 15.6)), FOAM, { w: 1.4 });
};
const rose: Motif = (e, x, y, r) => {
  const rot = r.spread(0.3);
  e.run(S.ellipse(x, y, 13, 13), FOAM, { w: 1.2, len: 2.6, gap: 2, closed: true });
  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2, L = i % 2 ? 9 : 18;
    e.satin(S.leaf(x, y, L, i % 2 ? 3.2 : 4.6, a, 0.24), i % 2 ? SAND : INK, a + 1.2, { w: 1.1 });
  }
  e.knot(x, y, 2, FOAM);
};

const SCATTER: [Motif, number][] = [[waves, 5], [bubbles, 3.4], [gulls, 3], [shell, 2.6], [starfish, 2.4], [fish, 2.4], [boat, 1.8], [anchor, 1.5], [coil, 1.4], [rose, 0.45], [light, 0.4]];

export const HARBOUR_FLOOR: FloorPalette = {
  ground: [
    { color: 0x5f7fa3, weave: Weave.Denim },
    { color: 0xc6b892, weave: Weave.Linen },
    { color: 0x84a2b8, print: Print.Stripes, color2: 0xa3bac8, color3: 0xcfcfbe, scale: 32 },
    { color: 0x527799, print: Print.Waves, color2: 0x648aaa, color3: 0xa3bdcb, scale: 38 },
    { color: 0xb9b39b, print: Print.Gingham, color2: 0x9aabb2, scale: 30 },
  ],
  accent: [
    { color: 0xcdb07a, print: Print.None },
    { color: 0x41618a, weave: Weave.Denim },
    { color: 0xd3c8ab, print: Print.Stripes, color2: 0x6585a8, color3: 0xd3c8ab, scale: 18 },
    { color: 0x618f8b, print: Print.Dots, color2: 0x88ada4, scale: 18 },
  ],
  // Rope, near enough: a three-colour lattice reads as plait from any side.
  binding: { color: 0xc9b17e, weave: Weave.Linen, print: Print.Diamonds, color2: 0xa98a55, color3: 0x5f4a2e, scale: 7.5 },
  quilting: 0xf6eed8,
  scatterCount: 44,
  scatter: (e, x, y, r) => r.weighted(SCATTER, (q) => q[1])[0](e, x, y, r),
};
