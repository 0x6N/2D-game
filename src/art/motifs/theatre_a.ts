import type { Recipe } from '../../gfx/atlas.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { Weave } from '../emb.ts';
import { letter, measure } from '../lettering.ts';
import * as S from '../shape.ts';
import { C, felt, ink, metal, put, rounded, seat, tube, turn, warp } from './kit.ts';

/** Property of the property department, and of the kitchen. */
const syrup: Recipe = (e) => {
  const X = -20, rx = 47, ry = 12, T = -14, B = 74, brass = metal('brass'), amber: Rgb = 0xdb8f26, gore: Rgb = 0x8c2342;
  seat(e, X + 6, B + 6, 118, 0x3c2b44);
  // mouth of the tin
  e.satin(S.ellipse(X, T, rx - 1, ry - 0.5, 0, 34), (x, _y, r) => shade(0x6b4a24, 0.05 - (x - X) / 500 + (r - 0.5) * 0.05), 0, { w: 2.2 });
  e.fabric(S.ellipse(X + 1, T + 2.4, rx - 7, ry - 3.4, 0, 30), { color: amber, weave: Weave.Silk, puff: 5, lift: 0.9, gloss: 1, shadow: 0 });
  e.satinPath(S.arc(X, T, rx, ry, Math.PI, Math.PI * 2, 26), 4, (x) => brass(clamp01((x - X + rx) / (rx * 2))), { w: 1.9, gloss: 1 });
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
  for (const [y, w] of [[T, 5.6], [T + 11, 2.6], [B - 9, 2.6], [B - 1, 5.6]] as const) e.satinPath(S.arc(X, y, rx + (w > 5 ? 1 : 0), ry, Math.PI, 0, 30), w, (x) => brass(clamp01((x - X + rx) / (rx * 2))), { w: 1.9, gloss: 1, shadow: 0.5 });
  const bow = (x: number, y: number): readonly [number, number] => [X + rx * Math.sin((x / rx) * 0.95), y + ry * Math.cos((x / rx) * 0.95)];
  warp(e, bow, () => {
    const fit = (t: string, w: number): number => (w / measure(FONT, t, 100)) * 100, gold = (_x: number, y: number, r: number): Rgb => mix(0xf6d684, 0xcf9335, clamp01((y - 30) / 30 + (r - 0.5) * 0.3));
    letter(e, FONT, 'GOLDEN', 0, 23, { size: fit('GOLDEN', 58), color: gold, align: 'center', angle: 0, w: 1.6, gloss: 1 });
    letter(e, FONT, 'SYRUP', 0, 44, { size: fit('SYRUP', 66), color: gold, align: 'center', angle: 0, w: 1.8, gloss: 1 });
  });
  void [felt, ink, turn, lerp, C];
};

export const THEATRE_A: Record<string, Recipe> = { 'theatre.syrup': syrup };
