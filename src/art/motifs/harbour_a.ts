import { type Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp } from '../../core/math.ts';
import * as S from '../shape.ts';
import { C, LIT, felt, hand, ink, metal, paper, put, rounded, seat, tube, turn, twine } from './kit.ts';

/** A view of the bottom of their own road, with their own house marked on it in ink. */
const postcard: Recipe = (e) => put(e, { rot: -0.05 }, () => {
  paper(e, 172, 116, { deckle: 1, puff: 3, c: 0xf6ecd6 });
  const L = -78, R = 78, T = -50, B = 50, SEA = -2;
  const sky = ramp([[0, 0x8fb4c4], [0.55, 0xc6d3cb], [1, 0xf0ddb4]]), sea = ramp([[0, 0x86aebb], [0.25, C.delft], [1, 0x35587f]]);
  e.satin(S.rect(L, T, R - L, SEA - T), (_x, y, r) => sky((y - T) / (SEA - T) + (r - 0.5) * 0.12), 0, { w: 2.5, len: 46, gloss: 0.5, shadow: 0.1 });
  e.satin(S.rect(L, SEA, R - L, B - SEA), (_x, y, r) => sea((y - SEA) / (B - SEA) + (r - 0.5) * 0.14), 0, { w: 2.5, len: 46, gloss: 0.8, shadow: 0.1 });
  // the hill, the road, the harbour wall
  const hill = [...S.curve(S.pts(L, -26, -62, -30, -40, -23, -18, -8, 4, 2)), ...S.curve(S.pts(8, 10, -20, 13, -50, 22, L, 27))];
  felt(e, hill, 0x8fa566, { puff: 5, shadow: 0.4 });
  e.satinPath(S.curve(S.pts(4, 6, -20, 8, -48, 14, L, 22)), 9, (_x, _y, r) => shade(C.oat, (r - 0.5) * 0.09), { w: 2, shadow: 0.3, slant: 0.1 });
  e.back(S.curve(S.pts(6, 11, -20, 13.6, -50, 20, L, 28)), 0x9c8660, { w: 1.6, len: 5, shadow: 0 });
  // Tern Street, all of it
  const house = (x: number, y: number, w: number, h: number, wall: Rgb, roof: Rgb): void => {
    e.satin(S.rect(x, y - h, w, h), (_x, _y, r) => shade(wall, (r - 0.5) * 0.05), 1.571, { w: 2.1, len: 40, shadow: 0.4 });
    e.satin(S.pts(x - 1.6, y - h + 1, x + 2, y - h - 7, x + w - 1, y - h - 7.4, x + w + 1.6, y - h + 1), (_x, _y, r) => shade(roof, (r - 0.5) * 0.08), 0.1, { w: 2, shadow: 0.4 });
    e.line(x + w * 0.76, y - h - 6, x + w * 0.76, y - h - 11, shade(roof, -0.08), { w: 2.8 });
    e.line(x + w * 0.3, y - h + 4, x + w * 0.3, y - h + 7.4, 0x3f4d63, { w: 2.6, shadow: 0 });
    e.line(x + w * 0.72, y - h + 4, x + w * 0.72, y - h + 7.4, 0x3f4d63, { w: 2.6, shadow: 0 });
    e.line(x + w * 0.5, y - 6, x + w * 0.5, y - 0.6, shade(roof, -0.05), { w: 3, shadow: 0 });
  };
  house(-74, 12, 14, 22, C.blush, C.slate);
  house(-60, 9, 14, 24, C.cream, 0x9d6250);
  house(-46, 7, 13, 21, 0xd9b26a, C.slate);
  house(-33, 5.4, 13, 20, 0xb9c8c4, 0x9d6250);
  house(-20, 4.4, 12, 16, C.coral, C.slate);
  // somebody out in a boat
  e.satin(S.pts(37, -21, 37, 1, 51, 1), C.cream, 1.2, { w: 1.9 });
  e.satin(S.pts(35, -17, 35, 1, 26, 1), 0xe9c37a, 1.9, { w: 1.9 });
  e.satin(S.blob(S.pts(23, 3, 38, 4, 54, 2, 49, 9, 38, 10.4, 28, 9), 4), C.madder, 0, { w: 1.9 });
  for (const [x, y, l] of [[56, 9, 14], [18, 13, 9], [60, 40, 12], [-60, 40, 16], [-40, 34, 8]] as const) e.line(x, y, x + l, y - 0.6, C.cream, { w: 1.7, shadow: 0 });
  hand(e, 'Wish you', 8, 28, 15, C.cream, { w: 2.5, align: 'center', slope: 0.16, shadow: 0.4 });
  hand(e, 'were here', 24, 46, 15, C.cream, { w: 2.5, align: 'center', slope: 0.16, shadow: 0.4 });
  // stamp and postmark
  put(e, { x: 60, y: -31, rot: 0.06 }, () => {
    paper(e, 26, 30, { deckle: 0.9, puff: 1.4 });
    e.satin(S.rect(-9.6, -11.6, 19.2, 23), 0xb7665c, 0.6, { w: 1.9, shadow: 0 });
    e.satinPath(S.curve(S.pts(-7, -1, -2.5, -4, 0, 0, 3, -5, 7.4, -3)), (t) => 1.6 + 2.6 * Math.sin(t * Math.PI), C.cream, { w: 1.4, shadow: 0 });
  });
  for (const r of [13, 9.4]) e.back(S.ellipse(35, -34, r, r, 0, 26), C.ink, { w: 1.4, len: 4.4, closed: true, shadow: 0 });
  for (let i = 0; i < 4; i++) e.back(S.curve(S.pts(48, -41 + i * 5, 54, -43 + i * 5, 60, -40 + i * 5, 67, -43 + i * 5, 74, -41 + i * 5)), C.ink, { w: 1.4, len: 4.6, shadow: 0 });
  // and in ink, by hand
  const pen: Rgb = 0x2c2a4e;
  e.line(-59, -32, -49, -21, pen, { w: 2.4 });
  e.line(-49, -32, -59.6, -21, pen, { w: 2.4 });
});

/** Twenty-six of them, or one. Look at the bucket. */
const crab: Recipe = (e) => {
  const shell: Rgb = C.coral, dark: Rgb = 0x94452c, lit: Rgb = 0xf0b184, wire = metal('iron');
  const Y = -6, half = (y: number): number => lerp(61, 43, clamp01((y - Y) / 80));
  seat(e, 4, 78, 122);
  // the handle, standing up behind him
  ink(e, S.curve(S.pts(-58, Y - 2, -63, -38, -44, -70, -8, -85, 30, -78, 54, -50, 59, Y - 2)), (_x, y) => wire(0.3 + (y + 85) / 200), { w: 4, even: 1, gloss: 0.9 });
  // inside of the bucket
  e.satin(S.ellipse(0, Y, 59, 14, 0, 36), (x, _y, r) => mix(0x55607c, 0x23283f, clamp01(0.65 - x / 120 + (r - 0.5) * 0.2)), 0, { w: 2.3, gloss: 0.4 });
  e.satinPath(S.arc(0, Y, 60, 14.4, Math.PI, Math.PI * 2, 24), 4.6, (x, _y, r) => shade(C.navy, -x / 900 + (r - 0.5) * 0.03), { w: 1.9, gloss: 0.9 });
  // the shell
  const back = S.blob(S.pts(-45, -18, -37, -36, -14, -46, 14, -47, 38, -38, 47, -18, 38, 2, 0, 8, -38, 2), 6);
  felt(e, back, shell, { puff: 18, lift: 1 });
  turn(e, back, shade(shell, -0.07), { depth: 26, w: 2.2, wrap: -0.1 });
  turn(e, back, dark, { depth: 12, w: 2 });
  turn(e, back, lit, { depth: 13, toward: LIT, wrap: 0.25, w: 2 });
  for (const [x, y, r] of [[-26, -30, 2.6], [-15, -36, 2.2], [-4, -31, 2.8], [10, -37, 2.4], [22, -30, 2.6], [33, -25, 2], [-34, -20, 2]] as const) e.knot(x, y, r, 0xe9a071);
  const claw: Recipe = (q) => {
    const palm = S.blob(S.pts(-9, 11, -14, -1, -11, -11, 1, -12, 10, -5, 10, 7, 1, 14), 5);
    for (const f of [S.blob(S.pts(1, -7, 4, -19, 1, -31, 7, -31, 12, -18, 10, -3), 5), S.blob(S.pts(-11, -6, -16, -20, -7, -35, -1, -33, -5, -21, 0, -8), 5)]) {
      felt(q, f, shell, { puff: 6 });
      turn(q, f, dark, { depth: 5, w: 1.7 });
      turn(q, f, lit, { depth: 4, toward: LIT, wrap: 0.3, w: 1.6 });
    }
    felt(q, palm, shell, { puff: 10, lift: 1 });
    turn(q, palm, dark, { depth: 9, w: 1.9 });
    turn(q, palm, lit, { depth: 8, toward: LIT, wrap: 0.2, w: 1.9 });
    q.knot(-2, 1, 2, 0xe9a071);
  };
  const limb = (p: S.Shape, a: number, b: number): void => void e.satinPath(S.curve(p), (t) => lerp(a, b, t), (_x, _y, r) => mix(shell, dark, 0.25 + r * 0.35), { w: 1.8, gloss: 0.4 });
  // eyes on stalks
  for (const [x, y, k] of [[-12, -60, -3], [13, -62, 3]] as const) {
    limb(S.pts(x - k, -42, x, y), 6, 5);
    e.satin(S.ellipse(x, y, 7.4, 7.4), C.cream, 0.3, { w: 1.5, gloss: 0.7 });
    e.bead(x + 1.6, y + 1.4, 3.6, 0x1d1720);
    e.satin([...S.arc(x, y, 8, 8, Math.PI * 0.97, Math.PI * 2.03, 12), x, y - 1], (_x, _y, r) => shade(shell, (r - 0.5) * 0.05), 0.2, { w: 1.5 });
  }
  // holding on to the string, from habit
  limb(S.pts(38, -22, 56, -20, 56, -34), 10, 8);
  put(e, { x: 55, y: -44, rot: 0.16 }, claw);
  twine(e, S.curve(S.pts(56, -66, 60, -76, 76, -92)), 2.6);
  // the bucket
  const body = [...S.arc(0, Y, 61, 14.6, Math.PI, 0, 24), ...S.arc(0, 74, 43, 9, 0, Math.PI, 16)];
  e.fabric(body, { color: C.cream, puff: 20, lift: 0.7, shadow: 0.9 });
  tube(e, body, rounded(0xf1e5cb, 0.75), { w: 2.6, len: 40, across: (x, y) => (x / half(y) + 1) / 2, shadow: 0.1 });
  e.satinPath(S.arc(0, Y, 61, 14.6, Math.PI, 0, 28), 6.4, (x, _y, r) => shade(C.navy, 0.05 - x / 700 + (r - 0.5) * 0.04), { w: 1.9, gloss: 1 });
  e.satinPath(S.arc(0, 74.5, 43.4, 9, Math.PI, 0, 24), 4.6, (x, _y, r) => shade(C.navy, -x / 700 + (r - 0.5) * 0.04), { w: 1.9, gloss: 1 });
  limb(S.pts(-34, -20, -58, -26, -70, -10, -73, 4), 7, 2);
  limb(S.pts(-36, -14, -54, -14, -62, 4, -62, 18), 7, 2);
  limb(S.pts(30, -8, 45, 0, 44, 14, 41, 24), 6.4, 2);
  put(e, { x: -29, y: 0, rot: 3.3, s: 0.95 }, claw);
  // and the score
  const tally: Rgb = 0x3d4a68;
  const at = (x: number, y: number): number => y + 8 * Math.sqrt(1 - (x / 62) ** 2) - 6;
  const five = (x: number, y: number, n: number): void => {
    for (let i = 0; i < Math.min(4, n); i++) e.line(x + i * 5 - 7.5 + e.rnd(), at(x, y) - 7 + e.rnd() * 2, x + i * 5 - 7.5 - e.rnd(), at(x, y) + 7 + e.rnd() * 2, tally, { w: 2.2 });
    if (n > 4) e.line(x - 11, at(x, y) + 5, x + 11, at(x, y) - 5, tally, { w: 2.2 });
  };
  for (const [x, y, n] of [[4, 30, 5], [32, 27, 5], [-26, 54, 5], [0, 55, 5], [25, 53, 5], [41, 50, 1]] as const) five(x, y, n);
};

export const HARBOUR_A: Record<string, Recipe> = { 'harbour.postcard': postcard, 'harbour.crab': crab };
