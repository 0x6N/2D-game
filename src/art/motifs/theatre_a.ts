import type { Recipe } from '../../gfx/atlas.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { Weave } from '../emb.ts';
import { letter, measure } from '../lettering.ts';
import * as S from '../shape.ts';
import { C, drape, edge, felt, hoop, ink, metal, put, rounded, seat, tube, turn, warp } from './kit.ts';

/** Property of the property department, and of the kitchen. */
const syrup: Recipe = (e) => {
  const X = -20, rx = 47, ry = 12, T = -14, B = 74, brass = metal('brass'), amber: Rgb = 0xdb8f26, gore: Rgb = 0x8c2342;
  seat(e, X + 6, B + 6, 118, 0x3c2b44);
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
    e.bead(0, -78, 2.6, 0x8c2342);
  });
  // the tin
  const body = [...S.arc(X, T, rx, ry, Math.PI, 0, 24), ...S.arc(X, B, rx, ry, 0, Math.PI, 24)], green = rounded(0x2f6650, 1.05);
  e.fabric(body, { color: 0x2f6650, puff: 16, lift: 0.7, shadow: 0.95 });
  tube(e, body, green, { w: 2.6, len: 44 });
  for (const [y, w] of [[T, 5.6], [T + 10, 2.6], [B - 9, 2.6], [B - 1, 5.6]] as const) hoop(e, X, y, rx + (w > 5 ? 1.4 : 0), ry, w, brass);
  const bow = (x: number, y: number): readonly [number, number] => [X + rx * Math.sin((x / rx) * 0.95), y + ry * Math.cos((x / rx) * 0.95)];
  warp(e, bow, () => {
    const fit = (t: string, w: number): number => (w / measure(FONT, t, 100)) * 100, gold = (_x: number, y: number, r: number): Rgb => mix(0xf6d684, 0xcf9335, clamp01((y - 30) / 30 + (r - 0.5) * 0.3));
    letter(e, FONT, 'GOLDEN', 0, 23, { size: fit('GOLDEN', 58), color: gold, align: 'center', angle: 0, w: 1.6, gloss: 1 });
    letter(e, FONT, 'SYRUP', 0, 44, { size: fit('SYRUP', 66), color: gold, align: 'center', angle: 0, w: 1.8, gloss: 1 });
  });
  void [felt, ink, turn, lerp, C];
};

/** Moths, she says. It has been buttonholed round the edge. */
const moths: Recipe = (e) => {
  const velvet: Rgb = 0x2d6a5c, gilt: Rgb = 0xd2a04a, H = 12, V = -20;
  // the lit stage, seen under the hem; and who is standing on it
  e.satin(S.pts(-78, 58, 80, 58, 86, 82, -84, 82), (_x, y, r) => mix(0xf3d58c, 0xa8713e, clamp01((y - 58) / 26 + (r - 0.5) * 0.4)), 0, { w: 2.4, len: 40, shadow: 0.2 });
  for (const s of [-1, 1]) put(e, { x: H + s * 10.5, y: 72, rot: s * -0.1, flip: s < 0 }, () => {
    const toe = S.blob(S.pts(-8, -16, 6, -16, 9, -4, 8, 6, 1, 10, -7, 8, -10, -2), 5);
    felt(e, toe, 0x6d4231, { puff: 8, shadow: 1 });
    e.satin(toe, (x, y, r) => shade(0x7c4a35, 0.11 - clamp01(Math.hypot(x + 3, y + 3) / 14 + (r - 0.5) * 0.2) * 0.26), 1.5, { w: 2, len: 14, gloss: 0.8 });
    for (const y of [-7, -11]) e.line(-4, y, 4, y - 1, C.oat, { w: 1.9 });
  });
  const cloth = drape(e, -76, 76, -72, 58, velvet, { n: 7, flare: 1.06, dip: 3 });
  // gold fringe
  const hem = S.resample(cloth.slice(4), 2.6);
  for (const p of hem) e.line(p.x, p.y - 2, p.x + (e.rnd() - 0.5) * 2, p.y + 8 + e.rnd() * 3, shade(gilt, (e.rnd() - 0.5) * 0.14), { w: 2, shadow: 0.4 });
  e.chain(cloth.slice(4).map((v, i) => v - (i & 1 ? 3.4 : 0)), 0xe3b75f, 6, { w: 2, shadow: 0.4 });
  // pelmet
  const pel: S.Shape = [-84, -88, 84, -88];
  for (let i = 5; i >= 0; i--) for (let j = 6; j >= (i ? 1 : 0); j--) pel.push(-84 + (i + j / 6) * 28, -68 + Math.sin((j / 6) * Math.PI) * 10);
  felt(e, pel, 0x24584c, { puff: 6, shadow: 1 });
  turn(e, pel, 0x3f8372, { depth: 14, toward: -1.57, w: 2.2 });
  e.satinPath(pel.slice(4), 4.4, (_x, _y, r) => shade(gilt, (r - 0.5) * 0.14), { w: 1.9, shadow: 0.5 });
  // the hole, neatly finished
  e.satin(S.ellipse(H, V, 9, 9), (x, y, r) => mix(0xfff2c4, 0xf0c061, clamp01(Math.hypot(x - H, y - V) / 9 + (r - 0.5) * 0.3)), 0.3, { w: 2, gloss: 0.2, shadow: 0 });
  for (const p of edge(S.ellipse(H, V, 9.4, 9.4), 2.7)) e.line(p.x - p.nx * 1.6, p.y - p.ny * 1.6, p.x + p.nx * 4.6, p.y + p.ny * 4.6, shade(gilt, (e.rnd() - 0.5) * 0.12), { w: 1.8, shadow: 0.5 });
  e.back(S.ellipse(H, V, 8, 8), 0xe9c26f, { w: 1.8, closed: true, len: 4 });
  void [ink, lerp];
};

export const THEATRE_A: Record<string, Recipe> = { 'theatre.syrup': syrup, 'theatre.moths': moths };
