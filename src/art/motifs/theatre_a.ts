import type { Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { clamp01, smoothstep } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { Weave } from '../emb.ts';
import { letter, measure } from '../lettering.ts';
import * as S from '../shape.ts';
import { C, drape, edge, felt, hoop, ink, metal, put, rounded, seat, tube, turn, warp } from './kit.ts';

/** Property of the property department, and of the kitchen. */
const syrup: Recipe = (e) => {
  const X = -34, rx = 47, ry = 12, T = -14, B = 74, brass = metal('brass'), amber: Rgb = 0xdb8f26, gore: Rgb = 0x8c2342;
  seat(e, 0, B + 6, 160, 0x3c2b44);
  // mouth of the tin
  e.satin(S.ellipse(X, T, rx - 1, ry - 0.5, 0, 34), (x, _y, r) => shade(0x6b4a24, 0.05 - (x - X) / 500 + (r - 0.5) * 0.05), 0, { w: 2.2 });
  e.fabric(S.ellipse(X + 1, T + 2.4, rx - 7, ry - 3.4, 0, 30), { color: amber, weave: Weave.Silk, puff: 5, lift: 0.9, gloss: 1, shadow: 0 });
  hoop(e, X, T, rx + 1.4, ry, 4.4, brass, 'back');
  // the dagger, doing duty as a spoon
  put(e, { x: X + 6, y: T + 3, rot: 0.55 }, () => {
    const steel = metal('steel');
    e.satin(S.pts(-7, 0, -6.4, -48, 6.4, -48, 7, 0), (x, _y, r) => steel(clamp01(x < 0 ? 0.3 + (r - 0.5) * 0.1 : 0.72 + (r - 0.5) * 0.1)), 1.571, { w: 2, len: 26, gloss: 1, shadow: 0.5 });
    e.fabric(S.blob(S.pts(-7.6, 1, -7.4, -18, -4.6, -26, -2.4, -17, 0.4, -20, 2.4, -34, 5, -30, 7.6, -14, 7.4, 1), 5), { color: gore, weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 1, shadow: 0.3 });
    e.satinPath(S.curve(S.pts(-19, -46, -10, -50, 0, -51, 10, -50, 19, -46)), (t) => 5 + 3 * Math.abs(t - 0.5), (x) => brass(clamp01(0.2 + (x - X) / 60)), { w: 1.9, gloss: 1, shadow: 0.6 });
    for (const s of [-1, 1]) e.bead(s * 19.6, -45, 4, 0xe0ad50);
    e.satinPath(S.pts(0, -53, 0, -74), (t) => 8 + Math.sin(t * Math.PI) * 2.4, (_x, _y, r) => (r < 0.25 ? 0xd8a24a : shade(0x5b2d52, (r - 0.5) * 0.08)), { w: 2, shadow: 0.5, slant: 0.5 });
    e.bead(0, -78, 6, 0xd7a045);
    e.bead(0, -78, 2.6, gore);
  });
  // the tin
  const body = [...S.arc(X, T, rx, ry, Math.PI, 0, 24), ...S.arc(X, B, rx, ry, 0, Math.PI, 24)], green = rounded(0x2f6650, 1.05);
  e.fabric(body, { color: 0x2f6650, puff: 16, lift: 0.7, shadow: 0.95 });
  tube(e, body, green, { w: 2.6, len: 44 });
  const ring = (y: number, w: number): void => hoop(e, X, y, rx + (w > 5 ? 1.4 : 0), ry, w, brass, 'front', { w: 2.1 });
  ring(T, 5.6);
  ring(T + 10, 2.6);
  const bow = (x: number, y: number): readonly [number, number] => [X + rx * Math.sin((x / rx) * 0.95), y + ry * Math.cos((x / rx) * 0.95)];
  warp(e, bow, () => {
    const fit = (t: string, w: number): number => (w / measure(FONT, t, 100)) * 100, gold = (_x: number, y: number, r: number): Rgb => mix(0xf6d684, 0xcf9335, clamp01((y - 30) / 30 + (r - 0.5) * 0.3));
    letter(e, FONT, 'GOLDEN', 0, 23, { size: fit('GOLDEN', 58), color: gold, align: 'center', angle: 0, w: 1.6, gloss: 1 });
    letter(e, FONT, 'SYRUP', 0, 44, { size: fit('SYRUP', 66), color: gold, align: 'center', angle: 0, w: 1.8, gloss: 1 });
  });
  ring(B - 9, 2.6);
  ring(B - 1, 5.6);
  // and what becomes of the rest of it, on the Sunday
  const px = 44, lay = (y: number, w: number, k: number, top: boolean): void => {
    const h = 9.4, sh = [...S.arc(px + k, y + 1, w * 0.99, 8.4, Math.PI, Math.PI * 2, 18), ...S.arc(px + k, y + h, w, 9.6, 0, Math.PI, 18)];
    felt(e, sh, 0xf0d6a0, { puff: 4, shadow: 1 });
    e.satin(sh, (x, yy, r) => mix(0xf3dca8, 0xc98d48, clamp01((yy - y - 9.6 * Math.sqrt(Math.max(0, 1 - ((x - px - k) / w) ** 2))) / h + (r - 0.5) * 0.3 + Math.abs(x - px) / 130)), 0.02, { w: 2.2, len: 30, shadow: 0.2 });
    if (!top) return;
    e.satin(S.ellipse(px + k, y, w, 9.6, 0, 30), (x, yy, r) => mix(0xcf8d42, 0xf0cf8e, smoothstep(0.62, 0.98, Math.hypot((x - px - k) / w, (yy - y) / 9.6) + (r - 0.5) * 0.16)), 0.02, { w: 2.2, len: 34, shadow: 0.3 });
  };
  e.satin(S.ellipse(px + 1, 77, 45, 10, 0, 34), (_x, y, r) => shade(0xe9e2d2, (77 - y) * 0.006 + (r - 0.5) * 0.04), 0, { w: 2.3, gloss: 0.9, shadow: 0.9 });
  ink(e, S.ellipse(px + 1, 77, 44, 9.6, 0, 34), C.delft, { closed: true, w: 2, even: 0.8 });
  for (const [y, w, k, t] of [[66, 36, 0, false], [57, 34.5, 2, false], [48, 35.5, -1.4, false], [39, 34, 1, true]] as const) lay(y, w, k, t);
  // red
  const run = S.blob(S.pts(px - 21, 37, px - 6, 32.6, 14 + px, 34, px + 24, 39, px + 20, 45, px + 17, 58, px + 13.4, 70, px + 10.6, 58, px + 8, 48.6, px - 2, 48, px - 5, 55, px - 8, 48, px - 17, 44), 6);
  e.fabric(run, { color: gore, weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 1, shadow: 0.6 });
  ink(e, S.curve(S.pts(px - 14, 38, px - 2, 35.6, px + 11, 37.4)), 0xe08a96, { w: 1.9, even: 0.3, gloss: 1, shadow: 0 });
};

/** There is somebody behind it, in lace-ups, with her eye to the hole. Everything about the hole is beautifully finished. */
const moths: Recipe = (e) => {
  const velvet: Rgb = 0x2d6a5c, gilt: Rgb = 0xd2a04a, H = 14, V = -12;
  // the stage, and who is standing on it
  e.satin(S.pts(-78, 45, 79, 45, 87, 84, -86, 84), (x, y, r) => mix(0xf0cd8a, 0xa36a3d, clamp01((y - 52) / 36 + (r - 0.5) * 0.4 + (Math.abs(((x + 200) % 40) - 20) < 1.4 ? 0.3 : 0))), 0, { w: 2.5, len: 40, shadow: 0.2 });
  for (const s of [-1, 1]) {
    seat(e, H + s * 14 + 4, 77, 30, 0x5d3b30, { h: 5, n: 2 });
    put(e, { x: H + s * 13.5, y: 79, rot: s * -0.13, flip: s < 0 }, () => {
      e.satinPath(S.pts(0, -44, 0, -18), 13, (x, _y, r) => shade(0xc9a084, 0.05 - Math.abs(x + 1.5) * 0.01 + (r - 0.5) * 0.05), { w: 2, slant: 0.05, shadow: 0.5 });
      const toe = S.blob(S.pts(-10, 0, -12.6, -8, -9.6, -18, -7.6, -26, 7.6, -26, 9.6, -18, 12.6, -8, 10, 0), 5);
      felt(e, toe, 0x6d3f2c, { puff: 9, shadow: 1 });
      e.satin(toe, (x, y, r) => shade(0x84492f, 0.12 - clamp01(Math.hypot(x + 3, y + 10) / 17 + (r - 0.5) * 0.15) * 0.26), 1.4, { w: 2, len: 16, gloss: 0.9 });
      e.satinPath(S.curve(S.pts(-10.6, 0.4, 0, 2.6, 10.6, 0.4)), 3.6, 0x33211d, { w: 1.7 });
      ink(e, S.curve(S.pts(-11, -9.6, 0, -13.4, 11, -9.6)), 0x4b2a1f, { w: 1.7, shadow: 0 });
      for (const y of [-16.4, -20.4, -24.4]) e.line(-4.4, y, 4.4, y - 0.6, C.oat, { w: 1.9 });
    });
  }
  const cloth = drape(e, -76, 76, -72, 42, velvet, { n: 7, flare: 1.06, dip: 3, w: 3 }), hem = cloth.slice(4);
  // gold fringe
  for (const p of S.resample(hem, 3)) e.line(p.x, p.y - 2, p.x + (e.rnd() - 0.5) * 2, p.y + 8 + e.rnd() * 3, shade(gilt, (e.rnd() - 0.5) * 0.14), { w: 2.3, shadow: 0.4 });
  e.chain(hem.map((v, i) => v - (i & 1 ? 3.4 : 0)), 0xe3b75f, 7, { w: 2.2, shadow: 0.4 });
  // pelmet
  const pel: S.Shape = [-84, -88, 84, -88];
  for (let i = 5; i >= 0; i--) for (let j = 6; j >= (i ? 1 : 0); j--) pel.push(-84 + (i + j / 6) * 28, -68 + Math.sin((j / 6) * Math.PI) * 10);
  felt(e, pel, 0x24584c, { puff: 6, shadow: 1 });
  turn(e, pel, 0x3f8372, { depth: 14, toward: -1.57, lay: 1.57, wrap: 0.5, w: 2.6 });
  e.satinPath(pel.slice(4), 4.6, (_x, _y, r) => shade(gilt, (r - 0.5) * 0.14), { w: 2.2, shadow: 0.5 });
  // the hole: buttonhole stitch, close and even
  e.satin(S.ellipse(H, V, 8.4, 9.4), (_x, y, r) => shade(0x231c2b, clamp01((y - V) / 12) * 0.08 + (r - 0.5) * 0.03), 0, { w: 2, gloss: 0.1, shadow: 0 });
  for (const p of edge(S.ellipse(H, V, 9, 10), 1.75)) e.line(p.x - p.nx * 0.6, p.y - p.ny * 0.6, p.x + p.nx * 4.4, p.y + p.ny * 4.4, shade(0xe7c983, (e.rnd() - 0.5) * 0.1 - (p.nx * 0.6 + p.ny * 0.8) * 0.07), { w: 1.9, shadow: 0.6 });
  // the accused
  put(e, { x: -32, y: -30, rot: 0.42 }, () => {
    const wing = ramp([[0, 0xa58e70], [0.35, 0xe9dcc0], [0.6, 0xc7ae88], [0.72, 0xf3ead4], [0.9, 0xb39a78], [1, 0x8a7458]]);
    for (const s of [-1, 1]) for (const p of [S.pts(0, 2, s * 13, 5, s * 19, 13, s * 11, 20, s * 2, 12), S.pts(0, -5, s * 14, -15, s * 28, -14, s * 26, -2, s * 14, 5, 0, 5)]) {
      const w = S.blob(p, 5);
      felt(e, w, 0xd8c7a6, { puff: 3, shadow: 1 });
      e.satin(w, (x, y, r) => wing(clamp01(Math.hypot(x, y) / 30 + (r - 0.5) * 0.1)), s * 0.55, { w: 1.9, len: 9, gloss: 0.3, shadow: 0.2 });
    }
    for (const s of [-1, 1]) {
      e.knot(s * 17, -7.4, 3, 0x5a4636);
      ink(e, S.curve(S.pts(s * 1.6, -10, s * 5, -17, s * 11, -20)), 0xefe3c8, { w: 1.7, even: 0.4 });
    }
    e.satinPath(S.pts(0, -10, 0, 14), (t) => 8.6 * Math.sin(0.5 + t * 2.3), (_x, y, r) => shade((Math.floor((y + 40) / 3.4) & 1) ? 0xf2e6cc : 0xb79c76, (r - 0.5) * 0.06), { w: 1.8, slant: 0, shadow: 0.6 });
    for (const s of [-1, 1]) e.bead(s * 2.6, -9.4, 2.1, 0x1d1720);
  });
};

export const THEATRE_A: Record<string, Recipe> = { 'theatre.syrup': syrup, 'theatre.moths': moths };
