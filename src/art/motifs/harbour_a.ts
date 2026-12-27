import { type Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp, pointInPolygon, smoothstep } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { type FabricOpts, Weave, Print } from '../emb.ts';
import { letter } from '../lettering.ts';
import * as S from '../shape.ts';
import { C, LIT, along, band, drape, felt, fingers, hand, hoop, ink, metal, needle, paper, peg, pelt, pin, pocket, put, quaver, rounded, scrawl, seat, tag, tube, turn, twine, water } from './kit.ts';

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
  for (const [x, y, l] of [[56, 9, 14], [18, 13, 9], [-62, 41, 17], [-42, 34, 8]] as const) e.line(x, y, x + l, y - 0.6, C.cream, { w: 1.7, shadow: 0 });
  hand(e, 'Wish you', 16, 27, 15, C.cream, { w: 2.5, align: 'center', slope: 0.16, shadow: 0.4 });
  hand(e, 'were here', 26, 45.6, 15, C.cream, { w: 2.5, align: 'center', slope: 0.16, shadow: 0.4 });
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
  const shell: Rgb = C.coral, dark: Rgb = 0x94452c, lit: Rgb = 0xf0b184, wire = metal('iron'), enamel = rounded(0x35507f, 0.9);
  const Y = -6, half = (y: number): number => lerp(61, 43, clamp01((y - Y) / 80));
  seat(e, 4, 78, 122);
  // the handle, standing up behind him
  ink(e, S.curve(S.pts(-58, Y - 2, -63, -38, -44, -70, -8, -85, 30, -78, 54, -50, 59, Y - 2)), (_x, y) => wire(0.3 + (y + 85) / 200), { w: 4, even: 1, gloss: 0.9 });
  // inside of the bucket
  e.satin(S.ellipse(0, Y, 59, 14, 0, 36), (x, _y, r) => mix(0x55607c, 0x23283f, clamp01(0.65 - x / 120 + (r - 0.5) * 0.2)), 0, { w: 2.3, gloss: 0.4 });
  hoop(e, 0, Y, 61, 14.6, 5, enamel, 'back', { w: 2.2 });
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
    turn(q, palm, lit, { depth: 7, toward: LIT, wrap: 0.3, w: 1.9 });
    q.knot(-2, 1, 2, 0xe9a071);
  };
  const limb = (p: S.Shape, a: number, b: number): void => void e.satinPath(S.curve(p), (t) => lerp(a, b, t), (_x, _y, r) => mix(shell, dark, 0.25 + r * 0.35), { w: 1.9, gloss: 0.4 });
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
  twine(e, S.curve(S.pts(56, -66, 60, -75, 75, -89)), 2.6);
  // the bucket
  const body = [...S.arc(0, Y, 61, 14.6, Math.PI, 0, 24), ...S.arc(0, 74, 43, 9, 0, Math.PI, 16)];
  e.fabric(body, { color: C.cream, puff: 20, lift: 0.7, shadow: 0.9 });
  tube(e, body, rounded(0xf1e5cb, 0.75), { w: 2.9, len: 42, across: (x, y) => (x / half(y) + 1) / 2, shadow: 0.1 });
  hoop(e, 0, Y, 62, 14.8, 6.6, enamel, 'front', { w: 2.2 });
  hoop(e, 0, 74.5, 43.6, 9, 5, enamel, 'front', { w: 2.2 });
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
  for (const [x, y, n] of [[4, 30, 5], [32, 27, 5], [-29, 54, 5], [-4, 55.4, 5], [20, 54, 5], [45, 50, 1]] as const) five(x, y, n);
};

/** Any part of a line, u from 0 to 1. */
const bow = (x0: number, x1: number, y: number, dip: number) => (u: number): [number, number] => [lerp(x0, x1, u), y + Math.sin(u * Math.PI) * dip];
const run = (f: (u: number) => [number, number], a = 0, b = 1, n = 18, dy = 0): S.Shape => Array.from({ length: n + 1 }, (_, i) => f(lerp(a, b, i / n))).flatMap(([x, y]) => [x, y + dy]);
const back = (p: S.Shape): S.Shape => { const o: S.Shape = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); return o; };

/** Turned up an inch all round, pinned, and three parts sewn. The rest has got into the moat. */
const sandcastle: Recipe = (e) => {
  const sand: Rgb = 0xdcb273, dark: Rgb = 0xb17e45, deep: Rgb = 0x8a5e36, lit: Rgb = 0xefd29a, thread: Rgb = 0xc23a30;
  // the beach, and the moat dug in it
  const beach = S.blob(S.pts(-88, 60, -74, 44, 0, 34, 74, 45, 90, 62, 76, 79, 36, 87, -14, 89, -66, 81), 5), moat = S.ellipse(0, 62, 80, 19.6, 0, 40);
  felt(e, beach, 0xd2a86c, { puff: 8, shadow: 1 });
  turn(e, beach, dark, { depth: 8, w: 2.1, spacing: 2.6 });
  e.satin(moat, (_x, y, r) => mix(0x2f527c, 0x7fa9bd, clamp01((y - 58) / 26 + (r - 0.5) * 0.4)), 0, { w: 2.5, len: 46, gloss: 0.9, shadow: 0.1 });
  ink(e, S.arc(0, 62, 80, 19.6, -0.1, Math.PI + 0.1, 30), deep, { w: 2.2, even: 0.8 });
  /** A row of battlements standing on a line, lamp at the left. `gone` came away with the bucket. */
  const teeth = (at: (u: number) => [number, number], n: number, h: number, gone = -1): void => {
    for (let i = 0; i < n; i++) {
      const a = (i * 2) / (n * 2 - 1), z = (i * 2 + 1) / (n * 2 - 1), [x0, y0] = at(a), [x1, y1] = at(z), k = i === gone ? 0.24 : 1, t = lerp(0.07, -0.13, (a + z) / 2);
      felt(e, S.pts(x0, y0 + 1.4, x0 + 0.5, y0 - h * k, x1 - 0.5, y1 - h * k, x1, y1 + 1.4), sand, { puff: 2, shadow: 0.7 });
      e.satin(S.pts(x0, y0 + 1.4, x0 + 0.5, y0 - h * k, x1 - 0.5, y1 - h * k, x1, y1 + 1.4), (x, _y, r) => shade(sand, t + 0.04 - ((x - x0) / (x1 - x0)) * 0.08 + (r - 0.5) * 0.05), Math.PI / 2, { w: 2, len: 20, shadow: 0.1, gloss: 0.3 });
    }
  };
  /** Turned out of a bucket: `x` middle, `b` foot, `t` rim. */
  const tower = (x: number, b: number, t: number, wt: number, wb: number, gone = -1, down = 42): void => {
    const rim = bow(x - wt / 2, x + wt / 2, t, wt * 0.11), side = (y: number): number => lerp(wt, wb, (y - t) / (b - t)) / 2;
    for (const u of [0.24, 0.5, 0.76]) felt(e, S.rect(lerp(x - wt / 2, x + wt / 2, u) - 3.6, t - wt * 0.1 - 7, 7.2, 9, 1), dark, { puff: 3, shadow: 0.6 });
    e.satin(S.ellipse(x, t - 0.6, wt / 2 - 0.8, wt * 0.11, 0, 20), (_x, _y, r) => shade(deep, (r - 0.5) * 0.06), 0, { w: 2 });
    const p = [...run(rim), x + wb / 2, b, x - wb / 2, b];
    felt(e, [...run(rim), x + wb * 0.56, b + down, ...S.arc(x, b + down, wb * 0.56, 4, 0, Math.PI, 8), x - wb * 0.56, b + down], sand, { puff: 9, shadow: 0.9 });
    turn(e, p, (px, _y, r) => shade(mix(dark, deep, clamp01((px - x) / side(t) - 0.35)), (r - 0.5) * 0.06), { depth: wt * 0.5, w: 2.2, toward: 0, wrap: 0.4, spacing: 2.3 });
    turn(e, p, lit, { depth: wt * 0.22, w: 2.1, toward: Math.PI, wrap: 0.4, spacing: 2.5 });
    for (const [dy, c, w] of [[10, deep, 2], [12.4, lit, 1.6]] as const) ink(e, run(bow(x - side(t + dy) + 0.6, x + side(t + dy) - 0.6, t + dy, wt * 0.11)), c, { w, even: 0.5, shadow: 0 });
    teeth(rim, 4, 8.4, gone);
  };
  put(e, { x: -17, y: 12 }, () => tower(0, 0, -66, 28, 32));
  put(e, { x: 20, y: 12, rot: 0.02 }, () => tower(0, 0, -59, 28, 33));
  put(e, { x: -49, y: 14, rot: -0.03 }, () => tower(0, 0, -41, 35, 39, -1, 28));
  put(e, { x: 50, y: 14, rot: 0.05 }, () => tower(0, 0, -38, 35, 39, 2, 28));
  // the wall; and at the right-hand end, the bit nobody has got to yet
  const W = 73, top = bow(-W, W, 6, 7), foot = bow(-W, W, 49, 15), wall = [...run(top), W + 1, 62];
  for (let i = 1; i <= 8; i++) { const [x, y] = foot(lerp(1, 0.86, i / 8)); wall.push(x + 1, y + (i % 2 ? 12.4 : 8.4) + e.rnd() * 1.6); }
  wall.push(...back(run(foot, 0, 0.85)));
  felt(e, wall, sand, { puff: 10, shadow: 1 });
  const plain = [...run(top), ...back(run(foot))];
  turn(e, plain, (px, _y, r) => shade(mix(dark, deep, clamp01((px - 58) / 20)), (r - 0.5) * 0.06), { depth: 19, w: 2.3, toward: 0, wrap: 0.4, spacing: 2.4 });
  turn(e, plain, lit, { depth: 9, w: 2.1, toward: Math.PI, wrap: 0.4, spacing: 2.5 });
  teeth(top, 8, 7.6);
  // door
  const door = [...S.arc(-7, 28, 11, 13, Math.PI, Math.PI * 2, 12), 4.4, 50, -18.4, 49.6];
  e.satin(door, (_x, y, r) => shade(0x5b3b2b, (y - 40) * 0.003 + (r - 0.5) * 0.05), 0, { w: 2.1, shadow: 0 });
  ink(e, S.curve(S.pts(-19, 48, -18.6, 26, -7, 14.4, 4.6, 26, 5, 48)), lit, { w: 2.6, even: 0.7 });
  // a cockle either side
  for (const [x, y, a] of [[-43, 26, -0.2], [31, 27, 0.25]] as const) for (let i = 0; i < 5; i++) {
    const g = -Math.PI / 2 + a + (i - 2) * 0.42;
    e.satin(S.leaf(x, y + 5, 12 - Math.abs(i - 2), 5, g, 0.8), (_x, _y, r) => shade(i % 2 ? C.blush : C.milk, (r - 0.5) * 0.05), g + 1.57, { w: 1.8, shadow: 0.4 });
  }
  // flag
  e.line(-17, -55, -15.6, -89, C.bark, { w: 2.6 });
  const flag = S.pts(-14.6, -88, 11, -80, -14.2, -72);
  felt(e, flag, C.duck, { puff: 3, shadow: 0.7 });
  turn(e, flag, shade(C.duck, 0.1), { depth: 6, toward: LIT, w: 1.8 });
  // the hem
  const deepth = 12, hem = [...run(foot, 0.0, 0.87, 18, -deepth), ...back(run(foot, 0.0, 0.88, 18, 0.6))];
  felt(e, hem, 0xf0d8a4, { puff: 4, lift: 1, shadow: 1 });
  e.satin(hem, (_x, _y, r) => shade(0xe6c78c, (r - 0.5) * 0.06), 1.5708, { w: 1.9, spacing: 6.6, shadow: 0.05, gloss: 0.2 });
  ink(e, run(foot, 0.0, 0.88, 18, 0.4), dark, { w: 2.4, even: 0.8 });
  const last = 0.6;
  for (let u = 0.03; u <= last; u += 0.038) {
    const [x, y] = foot(u);
    e.line(x - 2, y - deepth - 3.8, x + 2.6, y - deepth + 3.6, thread, { w: 2.3, shadow: 0.5 });
  }
  for (const u of [0.67, 0.76, 0.845]) {
    const [x, y] = foot(u);
    put(e, { x: x - 2, y: y - 1, rot: -1.25 + (u - 0.7) }, () => pin(e, 18, u > 0.7 && u < 0.8 ? C.honey : C.milk));
  }
  // and where she has got to
  const [lx, ly] = foot(last);
  put(e, { x: 80, y: 89.6, rot: Math.PI + 0.2 }, () => needle(e, 54));
  e.stem(S.curve(S.pts(lx + 2, ly - deepth + 3, lx + 8, ly + 5, lx + 1, ly + 15, 21, 84, 35, 80.4)), thread, { w: 2.1 });
};

/** He was six pounds. He would like you to know that he is Keith. */
const lobster: Recipe = (e) => {
  const shell: Rgb = 0x35486e, dark: Rgb = 0x1c2542, lit: Rgb = 0x93a5b4, warm: Rgb = 0xc4673f, tone = rounded(shell, 1.05);
  const limb = (p: S.Shape, a: number, b: number, c: Rgb = shell): void => void e.satinPath(S.curve(p), (t) => lerp(a, b, t), (_x, _y, r) => mix(c, dark, 0.1 + r * 0.4), { w: 2.2, gloss: 0.6, shadow: 0.5 });
  put(e, { x: -4, y: -2, rot: -0.1 }, () => {
    // feelers
    ink(e, S.curve(S.pts(-6, -34, -12, -58, -30, -76, -58, -80, -82, -66)), warm, { w: 2.6, even: 0.35 });
    ink(e, S.curve(S.pts(7, -34, 13, -56, 32, -74, 60, -78, 86, -56)), warm, { w: 2.6, even: 0.35 });
    // legs, four a side
    for (const s of [-1, 1]) for (const [y, x1, y1, x2, y2] of [[-14, 38, -16, 50, 0], [-4, 38, 0, 52, 17], [6, 36, 14, 47, 33], [15, 31, 28, 38, 46]] as const) limb(S.pts(s * 14, y, s * x1, y1, s * x2, y2), 6, 2.2);
    // tail: the fan, then the plates, each tucked under the one in front
    for (const [a, l, w] of [[0.98, 27, 15], [2.16, 27, 15], [1.27, 30, 15], [1.87, 30, 15], [1.571, 28, 14]] as const) {
      const f = S.leaf(0, 60, l, w, a, 0.72);
      felt(e, f, shell, { puff: 3, shadow: 0.8 });
      e.satin(f, (x, y, r) => mix(shell, warm, clamp01((Math.hypot(x, y - 60) - 15) / 16 + (r - 0.5) * 0.5) * 0.85), a, { w: 2, len: 14, gloss: 0.7, shadow: 0.2 });
    }
    for (let i = 5; i >= 0; i--) {
      const y = 20 + i * 8, w = 17.5 - i * 1.5, p = [...S.arc(0, y, w, 4, Math.PI, Math.PI * 2, 10), ...S.arc(0, y + 9.6, w * 0.98, 5, 0, Math.PI, 10)];
      felt(e, p, shell, { puff: 3, shadow: 1 });
      tube(e, p, tone, { w: 2.1, len: 30 });
      ink(e, S.arc(0, y + 9.4, w * 0.98, 5, Math.PI, 0, 14), lit, { w: 1.7, even: 0.4, shadow: 0 });
    }
    // claws
    const claw: Recipe = (q) => {
      const palm = S.blob(S.pts(-9, 16, -17, 2, -17, -16, -8, -28, 6, -27, 15, -12, 13, 6, 6, 17), 5), big = S.blob(S.pts(-15, -14, -21, -34, -14, -54, -5, -64, -3, -52, -7, -38, 1, -26), 5), thumb = S.blob(S.pts(0, -18, 6, -32, 6, -50, 11, -59, 19, -44, 19, -26, 12, -10), 5);
      for (const f of [thumb, big, palm]) {
        felt(q, f, shell, { puff: 10, lift: 1, shadow: 0.9 });
        turn(q, f, dark, { depth: f === palm ? 13 : 7, w: 2.1 });
        turn(q, f, lit, { depth: f === palm ? 9 : 5, toward: LIT, wrap: 0.25, w: 2 });
      }
      for (const [x, y, r] of [[-7, -6, 1.9], [2, -13, 1.6], [-2, 5, 1.5], [6, -2, 1.4]] as const) q.knot(x, y, r, 0xe3b98c);
      for (let i = 0; i < 4; i++) { q.knot(-6 + i * 0.4, -52 + i * 6, 1.6, C.cream); q.knot(5.6 - i * 0.4, -48 + i * 6, 1.4, C.cream); }
    };
    limb(S.pts(-12, -22, -32, -26, -42, -36), 10, 9);
    limb(S.pts(12, -22, 32, -28, 40, -40), 10, 9);
    put(e, { x: -50, y: -40, rot: -0.12, s: 0.8 }, claw);
    put(e, { x: 46, y: -42, rot: 0.3, s: 0.68, flip: true }, claw);
    // body
    const back2 = S.blob(S.pts(0, -44, 6, -35, 15, -28, 20, -10, 19, 12, 11, 24, 0, 26, -11, 24, -19, 12, -20, -10, -15, -28, -6, -35), 5);
    felt(e, back2, shell, { puff: 14, lift: 1, shadow: 1 });
    tube(e, back2, tone, { w: 2.3, len: 34, across: (x, y) => 0.5 + x / (2 * (20.5 - Math.max(0, -y - 14) * 0.42 - Math.max(0, y - 12) * 0.5)) });
    for (const s of [-1, 1]) ink(e, S.curve(S.pts(s * 3, -26, s * 9, -14, s * 8, 4, s * 3.4, 22)), dark, { w: 2, even: 0.4, shadow: 0 });
    for (const [x, y, r] of [[-9, -16, 1.8], [-3, -24, 1.5], [6, -19, 1.7], [10, -9, 1.3], [-11, 8, 1.6], [-6, 17, 1.3], [8, 9, 1.7], [12, 1, 1.2]] as const) e.knot(x, y, r, 0xd9b68c);
    for (const s of [-1, 1]) {
      e.line(s * 5, -33, s * 10, -40, warm, { w: 4.4 });
      e.bead(s * 11, -41.6, 4, 0x17121c, { shadow: 0.8 });
    }
  });
  // the ticket
  const T = { x: 47, y: 45, rot: 0.1 };
  for (let i = 0; i < 4; i++) e.line(19 + i * 2.6, -38 - i * 1.4, 25 + i * 2.6, -24 - i * 1.8, shade(C.oat, (i % 2) * -0.06), { w: 2.6, shadow: 0.6 });
  twine(e, S.curve(S.pts(27, -24, 40, -12, 42, 6, 30, 22, 20, 36, 18, 42)), 2.3, C.oat);
  put(e, T, () => tag(e, 80, 46, { c: 0xf2e2bd, string: false }));
  twine(e, S.curve(S.pts(27, 25, 23, 31, 19.6, 41)), 2.3, C.oat);
  put(e, T, () => {
    hand(e, '£6', 5, -3, 15, C.ink, { align: 'center', w: 2.2 });
    e.line(-13, -7, 23, -14, C.madder, { w: 2.1 });
    hand(e, 'KEITH', 6, 18, 15, C.navy, { align: 'center', w: 2.6, shake: 2.4 });
  });
};

/** One foot in the paper, one chip in the beak, one lace-up on its way. */
const gull: Recipe = (e) => {
  const white: Rgb = 0xf3ede0, lee1: Rgb = 0xc6bfc6, grey: Rgb = 0x8b93a6, tip: Rgb = 0x37334a, leg: Rgb = 0xdd9a86;
  // what is left of the chips
  seat(e, 2, 82, 128);
  const sheet = S.pts(-66, 70, -30, 62, 12, 66, 47, 60, 63, 74, 36, 86, -8, 84, -48, 88);
  felt(e, sheet, 0xe9e2d0, { puff: 3, shadow: 1, pitch: 1.1 });
  scrawl(e, -50, -14, 72, 3, 5, 0x8b8794, { w: 1.2, h: 2.4 });
  scrawl(e, 10, 44, 70, 3, 5, 0x8b8794, { w: 1.2, h: 2.4 });
  /** Cut thick, fried twice: a pale face, a browner side, and the ends caught. */
  const chip = (x: number, y: number, a: number, l: number, w = 8): void => put(e, { x, y, rot: a }, () => {
    const h = l / 2, k = w / 2;
    felt(e, S.pts(-h, -k, h - 1, -k + 0.6, h + 0.8, k + 1.6, -h + 1.4, k + 1), 0xf4d78e, { puff: 2, lift: 0.9, shadow: 1 });
    e.line(-h + 1.6, k + 0.2, h * 0.2, k + 0.6, 0xc98d3a, { w: 3, shadow: 0, twist: 0.2 });
    e.line(h * 0.1, k + 0.5, h + 0.2, k + 0.8, 0xc4863a, { w: 3, shadow: 0, twist: 0.2 });
    e.line(-h + 1, -k + 1.6, h * 0.5, -k + 1.8, 0xfbe9b4, { w: 1.9, shadow: 0, twist: 0.2 });
    for (const s of [-1, 1]) e.line(s * (h - 1.2), -k + 1.4, s * (h - 0.4), k - 0.6, 0xb8782f, { w: 2.6, shadow: 0 });
  });
  for (const [x, y, a, l] of [[36, 73, 0.42, 30], [-34, 77, -0.3, 32], [20, 79, -0.16, 28], [-8, 80, 0.2, 26]] as const) chip(x, y, a, l);
  // legs
  const shin = (x: number, y0: number, y1: number, k: number): void => {
    e.satinPath(S.curve(S.pts(x + k, y0, x + k * 0.4, (y0 + y1) / 2, x, y1)), 4.4, (_x, _y, r) => shade(leg, (r - 0.5) * 0.08), { w: 1.8, shadow: 0.5 });
    const web = S.pts(x + 3, y1 - 2, x + 5, y1 + 3, x - 2, y1 + 5.6, x - 9, y1 + 5, x - 17, y1 + 5.4, x - 13, y1 + 1);
    felt(e, web, leg, { puff: 2, shadow: 1 });
    for (const [a, b] of [[-16, 5], [-8, 5], [2, 4.6]] as const) e.line(x, y1, x + a, y1 + b, shade(leg, -0.06), { w: 2.4, shadow: 0.2 });
  };
  shin(14, 34, 69, -2);
  shin(-12, 34, 71, 3);
  // tail and the far wing's tip
  for (const [y0, x1, y1] of [[8, 76, 24], [4, 80, 17]] as const) e.satin(S.leaf(36, y0, Math.hypot(x1 - 36, y1 - y0), 11, Math.atan2(y1 - y0, x1 - 36), 0.7), (_x, _y, r) => shade(white, -0.05 + (r - 0.5) * 0.05), 0.3, { w: 2.1, shadow: 0.5 });
  const body = S.blob(S.pts(-58, -72, -40, -80, -22, -72, -16, -54, -4, -38, 22, -28, 44, -12, 54, 6, 38, 22, 12, 36, -18, 36, -42, 22, -53, -4, -54, -30, -60, -52), 5);
  felt(e, body, white, { puff: 22, lift: 0.95, shadow: 1 });
  const wing = S.blob(S.pts(-26, -26, -6, -32, 20, -24, 44, -6, 60, 10, 40, 12, 14, 14, -10, 10, -26, -6), 5);
  pelt(e, S.offset(body, -2), (x, y, r) => mix(shade(white, 0.02), lee1, clamp01((y * 0.8 + x * 0.25 + 4) / 44 + (r - 0.5) * 0.5)), along(S.curve(S.pts(-50, -74, -40, -40, -24, -8, 20, 12, 60, 14)), 0.004), { w: 3, len: 13, lie: 1.1, but: S.offset(wing, -4) });
  // wingtips, crossed over the tail
  for (const [x0, y0, x1, y1, w] of [[30, 6, 88, 24, 8], [30, 0, 90, 14, 9], [26, -6, 84, 7, 9]] as const) {
    const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0);
    e.satin(S.leaf(x0, y0, l, w, a, 0.6), (_x, _y, r) => shade(tip, (r - 0.5) * 0.07), a, { w: 2.1, len: 30, shadow: 0.6, gloss: 0.6 });
    e.knot(x1 - 6, y1 - 2, 1.7, white, { shadow: 0.1 });
  }
  felt(e, wing, grey, { puff: 9, shadow: 0.9 });
  pelt(e, S.offset(wing, -1), (x, y, r) => shade(grey, 0.07 - clamp01((x + 26) / 90) * 0.1 - clamp01((y + 30) / 60) * 0.06 + (r - 0.5) * 0.08), () => 0.42, { w: 3, len: 12, lie: 0.42 });
  ink(e, S.curve(S.pts(-20, 4, -4, 12, 16, 15, 40, 13, 58, 11)), white, { w: 3, even: 0.6 });
  // beak, with the chip across it
  const bk = (p: S.Shape, k: number): void => {
    felt(e, p, 0xc9762c, { puff: 3, shadow: 0.8 });
    e.satin(p, (_x, y, r) => shade(0xd27f2b, k + (r - 0.5) * 0.05 - (y + 60) * 0.004), 1.35, { w: 1.9, len: 24, gloss: 0.9, shadow: 0.2, jitter: 0.1 });
  };
  bk(S.blob(S.pts(-56, -58, -72, -56, -84, -52, -74, -49.6, -56, -49), 4), -0.07);
  chip(-73.6, -44, 1.23, 54, 10.4);
  bk(S.blob(S.pts(-55, -68, -70, -67, -84, -63, -90, -53, -85, -55.6, -72, -58, -56, -58), 4), 0.02);
  e.knot(-62.6, -51.6, 2.1, C.madder, { shadow: 0 });
  // the eye, not at all sorry
  e.satin(S.ellipse(-46, -64, 6, 5.6), 0xf1cf6d, 0.3, { w: 1.7, shadow: 0.2 });
  e.bead(-47.4, -63.8, 3.2, 0x17131c);
  e.back(S.arc(-46, -64, 6.6, 6.2, 0.2, 2.9, 10), C.coral, { w: 1.5, len: 3, shadow: 0 });
  e.satin(S.pts(-54, -70, -38, -69, -38.4, -65, -53, -66), shade(white, -0.06), 0.05, { w: 1.8, shadow: 0.5 });
  // feathers down over the root of the beak
  for (let i = 0; i < 7; i++) e.line(-53 + e.rnd() * 1.4, -70 + i * 3.3, -57.4 - e.rnd() * 3, -67.4 + i * 3, shade(white, -0.01 - i * 0.01), { w: 2.9, shadow: 0.2 });
  // one shoe
  put(e, { x: 50, y: -55, rot: -0.55, s: 0.88, flip: true }, () => {
    const c = C.conker, sole = S.curve(S.pts(-35, 12, -34, 4, -12, 5, 10, 6, 42, 3, 43, 9, 14, 12, -11, 10, -13, 15, -35, 15));
    const upper = [...S.curve(S.pts(-34, 6, -36, -7, -32, -18, -24, -16, -14, -19, -6, -17, 5, -10, 19, -7, 32, -4, 41, 1, 43, 6)), 12, 8, -10, 7];
    felt(e, upper, c, { puff: 10, shadow: 1 });
    e.satin(upper, (x, y, r) => shade(c, 0.1 - clamp01(Math.hypot((x + 4) * 0.9, y + 8) / 40 + (r - 0.5) * 0.14) * 0.26), 1.5, { w: 2.1, len: 22, gloss: 0.8, shadow: 0.2 });
    e.satin(sole, (_x, _y, r) => shade(0x4b352c, (r - 0.5) * 0.06), 0, { w: 2.1, len: 24, shadow: 0.6 });
    e.satin(S.ellipse(-22, -17, 10.6, 2.6, -0.04, 18), (_x, _y, r) => shade(0x3c2720, (r - 0.5) * 0.06), 0, { w: 1.8, shadow: 0.2 });
    ink(e, S.curve(S.pts(-19, -16, -15, -4, -1, 2, 11, 1, 12, -8)), shade(c, -0.19), { w: 2, even: 0.6, shadow: 0 });
    ink(e, S.curve(S.pts(27, -5, 31, 0, 30, 6)), shade(c, -0.19), { w: 1.8, even: 0.6, shadow: 0 });
    for (const [x, y] of [[-8, -12], [-2, -9], [4, -5.6]] as const) e.line(x - 3.4, y + 5, x + 3.6, y - 2, C.oat, { w: 2 });
    // laces, left behind
    for (const p of [S.pts(-9, -15, -16, -24, -25, -22, -33, -28), S.pts(-7, -15, -7, -25, -15, -29, -21, -27)]) e.stem(S.curve(p), C.oat, { w: 2.1, len: 6 });
  });
  for (const [x0, y0, x1, y1] of [[62, -86, 69, -90], [84, -62, 90, -65], [78, -36, 86, -40]] as const) e.line(x0, y0, x1, y1, C.bark, { w: 2.2, shadow: 0.2 });
};

/** Two bodies of evidence, drying: a coat and boots on, and a certificate for ten yards. */
const drying: Recipe = (e) => {
  const X = -25;
  // the line, with a weight on it
  twine(e, S.curve(S.pts(-90, -80, -56, -72, X - 10, -67, X + 14, -67, 34, -76, 90, -86)), 2.8);
  // what has come off her so far
  e.satin(S.ellipse(X + 5, 84, 45, 6.6, 0, 30), (x, y, r) => mix(0x4f7488, 0xb9d0d2, clamp01(0.5 - (y - 84) / 14 - Math.abs(x - X) / 150 + (r - 0.5) * 0.5)), 0, { w: 2.3, len: 26, gloss: 1, shadow: 0.6 });
  put(e, { x: X, y: -33, rot: Math.PI + 0.05, s: 0.82 }, () => pocket(e, { pose: 'hang' }));
  // a ribbon of weed, from the boot down
  const kelp = (p: S.Shape, w: number, k: number): void => {
    const q = S.curve(p);
    e.satinPath(q, (t) => w * (0.62 + 0.38 * Math.sin(t * 17 + k)) * (1 - t ** 6 * 0.7), (_x, _y, r) => shade(0x66713a, (r - 0.5) * 0.12), { w: 2, slant: 0.3, gloss: 0.9, shadow: 0.7 });
    e.back(q, 0x3f4b2b, { w: 1.5, len: 5, shadow: 0 });
  };
  kelp(S.pts(X + 16, -38, X + 24, -20, X + 18, 0, X + 31, 22, X + 27, 44, X + 38, 66), 9, 0);
  for (const x of [-13, 13]) put(e, { x: X + x, y: -69 + x * 0.05, rot: x * 0.008, s: 1.05 }, peg);
  // the other side of the argument
  put(e, { x: 55, y: -38, rot: 0.13 }, () => {
    paper(e, 66, 60, { c: C.milk, puff: 2, shadow: 1 });
    hand(e, '10', -16, -3, 18, C.navy, { align: 'center', w: 2.9, shake: 2.6 });
    hand(e, 'YDS', 12, -3, 13, C.navy, { align: 'center', w: 2.3, shake: 2.6 });
    for (const [y, l] of [[10, 5], [18, 4]] as const) { const p: S.Shape = []; for (let i = 0; i < l * 2; i++) p.push(-26 + i * 4, y + (i % 2 ? 2 : -2)); ink(e, S.curve(p, 5), C.delft, { w: 2.4, even: 0.8, shadow: 0 }); }
    // sealed with the top off a milk bottle
    e.satinPath(S.ellipse(19, 14, 7.6, 7.6, 0, 20), 4, (_x, _y, r) => shade(0xd8a548, (r - 0.5) * 0.16), { w: 1.7, closed: true, gloss: 1, shadow: 0.8 });
    e.satin(S.ellipse(19, 14, 6.4, 6.4, 0, 16), (x, y, r) => shade(0xe6bd62, -(x - 19 + y - 14) * 0.012 + (r - 0.5) * 0.08), 0.4, { w: 1.8, gloss: 1, shadow: 0 });
  });
  put(e, { x: 42, y: -77, rot: -0.1 }, peg);
  // drips
  for (const [x, y, k] of [[X - 26, 50, 3.6], [X - 9, 70, 3.2], [X + 9, 77, 2.6], [X - 40, 36, 3], [X + 39, 75, 3.4], [X + 40, 34, 3]] as const) {
    e.satin(S.pts(x - k * 0.7, y - k * 0.5, x, y - k * 2.7, x + k * 0.7, y - k * 0.5), 0x7fa9bb, Math.PI / 2, { w: 1.7, gloss: 1, shadow: 0.6 });
    e.bead(x, y, k, 0x7fa9bb, { shadow: 0.9 });
  }
};

/** Lay the water last: it was dry when she started. */
const towel: Recipe = (e) => {
  const c1: Rgb = 0xefe3cb, c2: Rgb = 0xbe694f, c3: Rgb = C.navy;
  // the slipway, down to where the weed starts
  const slip = S.pts(-81, 45, 82, 44, 88, 70, -88, 71);
  felt(e, slip, 0x857f78, { puff: 4, shadow: 0.9 });
  for (let j = 0; j < 4; j++) for (let x = -80 + (j % 2) * 9 - j * 2; x < 74; ) { const l = Math.min(83 - x, 15 + e.rnd() * 5), y = 48.4 + j * 5.8; e.line(x, y, x + l, y + 0.3, shade(j === 3 ? 0x7f8a66 : 0xa29b91, (e.rnd() - 0.5) * 0.1), { w: 4.9, shadow: 0.5, gloss: 0.25, twist: 0.2 }); x += l + 3; }
  // legs, and good shoes
  for (const s of [-1, 1]) put(e, { x: 2 + s * 15, y: 81, rot: s * -0.12, flip: s < 0 }, () => {
    e.satinPath(S.pts(0, -51, 0, -18), 13.4, (x, _y, r) => shade(0xc9a084, 0.05 - Math.abs(x + 1.5) * 0.01 + (r - 0.5) * 0.05), { w: 2, slant: 0.05, shadow: 0.5 });
    const toe = S.blob(S.pts(-10, 0, -12.6, -8, -9.6, -18, -7.6, -27, 7.6, -27, 9.6, -18, 12.6, -8, 10, 0), 5);
    felt(e, toe, 0x6d3f2c, { puff: 9, shadow: 0.8 });
    e.satin(toe, (x, y, r) => shade(0x84492f, 0.11 - clamp01(Math.hypot(x + 3, y + 12) / 19 + (r - 0.5) * 0.15) * 0.24), 1.4, { w: 2.1, len: 16, gloss: 0.9 });
    ink(e, S.curve(S.pts(-11, -9.6, 0, -13.4, 11, -9.6)), 0x4b2a1f, { w: 1.7, shadow: 0 });
    for (const y of [-16.6, -21, -25.2]) e.line(-4.6, y, 4.6, y - 0.6, C.oat, { w: 2 });
  });
  // the towel
  const top = (x: number): number => -61 + 17 * (1 - (x / 72) ** 2) * (Math.abs(x) < 72 ? 1 : 0) + Math.max(0, Math.abs(x) - 70) * 1.3;
  const at = (u: number, v: number): [number, number] => {
    // v runs down the cloth, u across it: hung from two hands, so the bands sag less and less towards the hem
    const x0 = lerp(-85, 85, u), t = top(x0), h = lerp(t, 40 + Math.sin(u * 9) * 1.8, v);
    return [x0 * (1 - 0.06 * Math.sin(v * Math.PI)) + Math.sin(v * 5 + u * 2) * 1.2, h];
  };
  const outline: S.Shape = [];
  for (let i = 0; i <= 30; i++) outline.push(...at(i / 30, 0));
  for (let i = 1; i <= 6; i++) outline.push(...at(1, i / 6));
  for (let i = 29; i >= 0; i--) outline.push(...at(i / 30, 1));
  for (let i = 5; i > 0; i--) outline.push(...at(0, i / 6));
  felt(e, outline, c1, { puff: 8, shadow: 1, pitch: 2.2 });
  /** Creases, fanning out from under the fingers and dying away; and a slack belly between. */
  const crease = (x: number, y: number): number => {
    const s = x < 0 ? -1 : 1, dx = s * 66 - x, dy = y + 54, a = Math.atan2(dy, dx * s), d = Math.hypot(dx, dy);
    return 0.085 * Math.sin(a * 11 + 0.8) * clamp01(1.25 - d / 88) + 0.03 * Math.sin(x * 0.12 + 1);
  };
  const stripe = (v0: number, v1: number, c: Rgb, w = 2.8): void => {
    const n = Math.round(163 / (w * 0.9)), parts = 1;
    for (let i = 0; i <= n; i++) {
      const u = lerp(0.004, 0.996, i / n), cut = parts > 1 ? 0.35 + 0.3 * e.rnd() : 1;
      for (let q = 0; q < parts; q++) {
        const a = at(u, lerp(v0, v1, q ? cut : 0)), b = at(u, lerp(v0, v1, q || parts === 1 ? 1 : cut));
        e.line(a[0], a[1], b[0], b[1], shade(c, crease((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) + (e.rnd() - 0.5) * 0.04), { w, shadow: 0.2, gloss: 0.35 });
      }
    }
  };
  stripe(0.07, 0.24, c2);
  stripe(0.34, 0.39, c3);
  stripe(0.47, 0.64, c2);
  stripe(0.74, 0.79, c3);
  stripe(0.86, 0.97, c2);
  // fringe
  for (let i = 0; i <= 38; i++) { const [x, y] = at(i / 38, 1); e.line(x, y - 1, x + (e.rnd() - 0.5) * 2.4, y + 6 + e.rnd() * 2, shade(c1, -0.03 + (e.rnd() - 0.5) * 0.08), { w: 2.4, shadow: 0.4 }); }
  // hands
  put(e, { x: 64, y: -57, rot: -1.571 + 0.1, s: 0.88 }, () => fingers(e, { reach: 19 }));
  put(e, { x: -64, y: -57, rot: 1.571 - 0.1, s: 0.88, flip: true }, () => fingers(e, { reach: 19, thimble: 1 }));
  // forty minutes of tide
  const tide = S.blob(S.pts(-88, 69, -60, 65, -22, 66, 10, 64, 52, 66, 87, 68, 82, 80, 50, 88, 10, 85, -30, 89, -74, 85), 5);
  e.satin(tide, (_x, y, r) => mix(0x8db4bf, 0x33587f, clamp01((y - 64) / 24 + (r - 0.5) * 0.5)), 0, { w: 2.3, spacing: 2.7, len: 38, gloss: 0.9, shadow: 0.25 });
  ink(e, S.curve(S.pts(-87, 68, -60, 64.4, -24, 65.6, 8, 63, 50, 65.4, 86, 67)), C.milk, { w: 2.8, even: 0.8, shadow: 0.3 });
  water(e, -66, 74, 74, 2, { gap: 7, c: [C.milk, C.sky], amp: 2, w: 2.1 });
  for (const s of [-1, 1]) for (const [x0, y0, l] of [[12.6, 66.4, 8], [14.6, 71, 11]] as const) for (const k of [-1, 1]) ink(e, S.curve(S.pts(1.6 + s * 15.4 + k * (x0 - 2.4), y0 + 2.4, 1.6 + s * 15.4 + k * x0, y0, 1.6 + s * 15.4 + k * (x0 + (k === s ? l : 1.6)), y0 + 0.6)), C.milk, { w: 2.1, even: 0.5, shadow: 0.2 });
};

/** Straight off the table, crumbs and all. The ferry is not going far. */
const ferry: Recipe = (e) => {
  const K = 7.4, ph = 0.5;
  /** The cloth in the wind: u along it from the hand, v down it. */
  const at = (u: number, v: number): [number, number] => {
    const h = lerp(20, 98, smoothstep(-0.02, 0.44, u)), amp = 15 * Math.min(1, u * 1.5), w = Math.sin(u * K + ph + v * 0.5);
    return [lerp(-60, 84, u) + (v - 0.5) * 7 * Math.cos(u * K + ph) + u ** 6 * 5 * Math.sin(v * 5.6 + 0.4), lerp(-17, -34, u) + (v - 0.5) * h + amp * w];
  };
  const lit = (u: number, v: number): number => 0.075 * Math.cos(u * K + ph + v * 0.5 + 0.5) - 0.02;
  // the harbour, all eight minutes of it
  water(e, -88, 90, 66, 4, { gap: 6.6, c: [C.sky, C.milk, C.delft, C.navy], amp: 2.2, w: 2.3 });
  put(e, { x: 50, y: 68, s: 0.92 }, () => {
    const hull = S.curve(S.pts(-35, -9, -29, 2, -22, 6, 20, 6, 29, 1, 36, -10));
    for (let i = 0; i < 9; i++) { const u = i / 8; e.knot(lerp(-2, -42, u), -37 + 3 * Math.sin(u * 5) - u * 2, lerp(2.4, 4.4, u), shade(0xd6d0cc, (e.rnd() - 0.5) * 0.08), { shadow: 0.6 }); }
    tube(e, S.pts(-3, -21, -2, -35, 7, -35, 8, -21), rounded(C.honey), { w: 2, shadow: 0.6 });
    e.satinPath(S.pts(-2.6, -33.6, 7.6, -33.6), 4.4, C.navy, { w: 1.9, slant: 0 });
    felt(e, S.pts(-21, -10, -20, -22, 21, -22, 23, -10), C.cream, { puff: 3, shadow: 0.9 });
    e.satin(S.pts(-21, -10, -20, -22, 21, -22, 23, -10), (_x, y, r) => shade(C.cream, -0.03 - (y + 16) * 0.006 + (r - 0.5) * 0.04), 0, { w: 2, len: 30, shadow: 0.1 });
    for (const x of [-14, -4.6, 5, 14.6]) e.satin(S.rect(x - 2.4, -18.6, 5, 5), C.navy, 0, { w: 1.8, shadow: 0 });
    felt(e, [...hull], C.bottle, { puff: 5, shadow: 1 });
    e.satin(hull, (_x, y, r) => shade(C.bottle, 0.03 - (y + 2) * 0.008 + (r - 0.5) * 0.06), 0, { w: 2.1, len: 28, shadow: 0.1, gloss: 0.7 });
    ink(e, S.curve(S.pts(-34, -8.6, -18, -6.4, 18, -6.6, 35, -9.4)), C.cream, { w: 2, even: 0.8 });
    // the sea comes up over the bottom of her, and gets out of the way in front
    ink(e, S.curve(S.pts(-32, 5, -22, 3, -10, 5.4, 4, 3, 16, 5, 27, 1, 37, 3)), C.milk, { w: 2.6, even: 0.7, shadow: 0.3 });
    ink(e, S.curve(S.pts(-34, 8.6, -20, 6.4, -6, 8.6, 8, 6.4, 22, 8.4, 38, 6.4)), C.delft, { w: 2.6, even: 0.7, shadow: 0.3 });
  });
  // the cloth
  const NU = 11, NV = 7, edge1: S.Shape = [];
  for (let i = 0; i <= 26; i++) edge1.push(...at(i / 26, 0));
  for (let i = 1; i <= 6; i++) edge1.push(...at(1, i / 6));
  for (let i = 25; i >= 0; i--) edge1.push(...at(i / 26, 1));
  felt(e, edge1, C.milk, { puff: 6, shadow: 1, pitch: 1.4 });
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const k = (i % 2 ? 0 : 1) + (j % 2 ? 0 : 1);
    if (!k) continue;
    const u0 = lerp(0.03, 0.985, i / NU), u1 = lerp(0.03, 0.985, (i + 1) / NU), v0 = lerp(0.03, 0.97, j / NV), v1 = lerp(0.03, 0.97, (j + 1) / NV), n = 6;
    for (let q = 0; q < n; q++) {
      const u = lerp(u0, u1, (q + 0.5) / n), a = at(u, v0), b = at(u, v1);
      e.line(a[0], a[1], b[0], b[1], shade(k > 1 ? 0xbd6a63 : 0xe3b3aa, lit(u, (v0 + v1) / 2) + (e.rnd() - 0.5) * 0.05), { w: 2.4, shadow: 0.12, gloss: 0.4 });
    }
  }
  e.back(edge1, 0xb0605a, { w: 1.9, len: 5, closed: true, shadow: 0.2 });
  // where the pot stood
  const tea = at(0.6, 0.62);
  ink(e, S.ellipse(tea[0], tea[1], 11, 10, 0, 26), 0x94683f, { closed: true, w: 2.6, even: 0.5, shadow: 0 });
  e.back(S.arc(tea[0] - 15, tea[1] + 7, 11, 10, -0.6, 1.9, 12), 0xb08a5c, { w: 1.6, len: 4, shadow: 0 });
  // the hand
  put(e, { x: -60, y: -18, rot: -0.25, flip: true, s: 0.95 }, () => fingers(e, { cuff: 0x5d7a55, thimble: 1, reach: 16 }));
  // and what else was on the table
  put(e, { x: -26, y: 54, rot: 0.75, s: 1.15 }, () => {
    e.satinPath(S.pts(4, 0, 24, 0), (t) => 2.6 + t * 1.4, (_x, _y, r) => shade(C.pewter, (r - 0.5) * 0.12), { w: 1.6, gloss: 1, shadow: 0.8 });
    felt(e, S.ellipse(-2, 0, 8, 5.4, 0, 18), 0xc9cfd3, { puff: 5, lift: -0.9, gloss: 1, shadow: 0.9 });
  });
  for (const [x, y, r] of [[-42, 36, 1.9], [-48, 50, 1.5], [-31, 38, 1.4], [-58, 42, 1.4], [-10, 44, 1.6], [-54, 60, 1.3]] as const) e.knot(x, y, r, 0xc48f5b, { shadow: 0.5 });
  // and somebody at the stern, waving back with what she has got
  put(e, { x: 50, y: 68, s: 0.92 }, () => {
    felt(e, S.pts(-31.4, -8.4, -30, -17.6, -25, -17.6, -23.4, -8), 0xc49a68, { puff: 3, shadow: 1 });
    for (const x of [-29.4, -27.2, -25]) e.line(x, -16.6, x + (x + 27.2) * 0.3, -8.8, shade(0xc49a68, (x + 27.2) * -0.03), { w: 2.1, shadow: 0.1 });
    e.line(-29.6, -16, -35.4, -22.4, 0xc49a68, { w: 2.6, shadow: 0.6 });
    e.knot(-27.2, -20.8, 3.2, 0x8a5434, { shadow: 0.9 });
    e.knot(-24.6, -19, 1.5, 0x8a5434, { shadow: 0.6 });
    e.satin(S.pts(-35, -23, -44, -27.4, -41.6, -20.4), C.milk, 0.5, { w: 1.8, shadow: 0.8 });
  });
};

/** Monday; Tuesday; and on the Wednesday, somebody with a pencil in her hair who was only passing. */
const seal: Recipe = (e) => put(e, { x: -2, y: 5, s: 0.95 }, () => {
  const coat1: Rgb = 0x858691, dark: Rgb = 0x4c4c5e, pale: Rgb = 0xd8cfc0;
  const spots = (x: number, y: number): number => Math.sin(x * 0.31 + Math.sin(y * 0.23) * 2) + Math.sin(y * 0.37 - x * 0.12 + 1.3);
  // the quay, and the slip
  const stone: Rgb = 0xaa9f90;
  const quay = S.pts(47, -30, 95, -32, 95, 62, 62, 60);
  felt(e, quay, shade(stone, -0.16), { puff: 3, shadow: 1 });
  for (let j = 0; j < 8; j++) for (const [x0, x1] of (j % 2 ? [[51, 74], [76, 94]] : [[48, 64], [66, 94]]) as [number, number][]) {
    if (j > 4 && x1 < 76) continue;
    const y = -29 + j * 11.4, l = x0 + (x0 < 60 ? j * 1.7 : 0);
    e.satin(S.pts(l, y, x1, y - 0.6, x1, y + 9.4, l + 1.4, y + 9.8), (_x, yy, r) => shade(stone, 0.05 - (yy - y) * 0.012 + (r - 0.5) * 0.06), 0, { w: 2.5, len: 30, shadow: 0.2, gloss: 0.2 });
  }
  const slip = S.blob(S.pts(-88, 60, -40, 55, 30, 56, 86, 62, 84, 80, 30, 86, -40, 86, -86, 78), 4);
  felt(e, slip, 0x8f8a84, { puff: 5, shadow: 1 });
  for (let j = 0; j < 4; j++) for (let x = -82 + (j % 2) * 9; x < 76; x += 18.5) { const y = 62 + j * 6.4; e.line(x, y, x + 14, y + 0.4, shade(0xa59d92, (e.rnd() - 0.5) * 0.12 - j * 0.02), { w: 5.4, shadow: 0.4, gloss: 0.3 }); }
  // hind flippers, held up out of the wet
  for (const [a, l] of [[-1.15, 32], [-0.5, 30]] as const) {
    const f = S.leaf(72, 24, l, 17, a, 0.72);
    felt(e, f, dark, { puff: 5, shadow: 0.9 });
    e.satin(f, (_x, _y, r) => shade(0x63616f, (r - 0.5) * 0.1), a, { w: 2.3, len: 16, shadow: 0.2 });
  }
  const body = S.blob(S.pts(-70, -44, -62, -58, -46, -68, -28, -64, -18, -48, -8, -28, 14, -12, 40, 0, 62, 12, 78, 18, 80, 32, 64, 50, 34, 66, -4, 70, -30, 66, -42, 44, -46, 14, -48, -14, -56, -26, -68, -34), 5);
  felt(e, body, coat1, { puff: 30, lift: 1, shadow: 1 });
  const flow = along(S.curve(S.pts(-70, -48, -44, -50, -30, -20, -16, 14, 20, 34, 80, 28)), 0.004);
  pelt(e, S.offset(body, -2), (x, y, r) => {
    const n = r - 0.5, under = clamp01((y * 0.9 - x * 0.45 - 34 + n * 22) / 24), sp = spots(x, y) + n * 0.9 > 0.95 ? 1 : 0;
    return shade(mix(sp ? dark : coat1, pale, under * 0.85), 0.05 - 0.0009 * Math.max(0, x + 30) + n * 0.05);
  }, flow, { w: 3.4, len: 14.6, lie: 1.0, jitter: 0.14, gloss: 0.7 });
  // the face: nose, whiskers, and two large wet eyes, of which this is one
  e.satin(S.blob(S.pts(-71, -46, -66, -50, -62, -46, -66, -41), 4), 0x2a2631, 0.3, { w: 1.9, shadow: 0.3 });
  ink(e, S.curve(S.pts(-67, -40, -61, -34, -52, -35, -47, -40)), 0x3a3542, { w: 2.2, even: 0.4, shadow: 0 });
  for (const [y0, x1, y1] of [[-43, -88, -34], [-41, -86, -24], [-39.4, -76, -17], [-38.4, -64, -15]] as const) ink(e, S.curve(S.pts(-60, y0, (x1 - 60) / 2, (y0 + y1) / 2 - 2, x1, y1)), C.milk, { w: 1.9, len: 9.5, even: 0.5, gloss: 0.9, shadow: 0.4 });
  for (const [x, y] of [[-60, -44], [-57, -41], [-60, -39.6]] as const) e.knot(x, y, 1.2, 0x2a2631, { shadow: 0 });
  e.satin(S.ellipse(-46, -52, 7.6, 7.8), 0x2b2632, 0.3, { w: 1.9, shadow: 0.2 });
  e.bead(-46.4, -52, 6, 0x17131c, { shadow: 0.3 });
  e.back(S.arc(-46, -53, 8.6, 9, -2.7, -0.4, 10), shade(coat1, 0.14), { w: 1.9, len: 4, shadow: 0 });
  // the near flipper
  const fl = S.blob(S.pts(-20, 32, -8, 42, -18, 62, -36, 76, -50, 78, -44, 66, -34, 50), 5);
  felt(e, fl, dark, { puff: 7, shadow: 1 });
  pelt(e, S.offset(fl, -1), (_x, _y, r) => shade(0x676574, (r - 0.5) * 0.12), () => 2.2, { w: 2.8, len: 12, lie: 2.2 });
  for (const k of [0, 1, 2, 3]) e.line(-49 + k * 4, 77 - k * 1.6, -52 + k * 4.4, 81 - k * 1, C.cream, { w: 1.8, shadow: 0.4 });
  // three more
  const small = (x: number, y: number, s: number, c: Rgb): void => put(e, { x, y, s }, () => {
    const h = S.blob(S.pts(-20, 0, -18, -6, -10, -11, -3, -16, 7, -14, 12, -4, 14, 9, 17, 22, -9, 22, -8, 10, -16, 6), 5);
    felt(e, h, c, { puff: 9, lift: 1, shadow: 0.9 });
    pelt(e, S.offset(h, -2), (px, py, r) => shade(spots(px * 1.7 + x, py * 1.7) + r * 0.6 > 1 ? dark : c, 0.06 - 0.006 * Math.max(0, px) + (r - 0.5) * 0.06), (px, py) => 0.55 + clamp01((py + 4) / 14) * 0.8 + px * 0.01, { w: 2.9, len: 9, lie: 1.1, gloss: 0.7, dense: 0.84 });
    e.satin(S.ellipse(-18.6, 0, 2.2, 2.6), 0x2a2631, 0.4, { w: 1.7, shadow: 0.2 });
    e.bead(-7.4, -5, 3.1, 0x17131c, { shadow: 0.6 });
    for (const [a, l] of [[2.5, 9], [2.8, 11], [3.1, 10]] as const) e.line(-14.6, 2.6 + (3.1 - a) * 4, -14.6 + Math.cos(a) * l, 3 + (3.1 - a) * 4 + Math.sin(a) * l, C.milk, { w: 1.6, shadow: 0.3 });
  });
  for (const [x, y, s, c] of [[-3, -45, 0.66, 0x8f8f9b], [18, -53, 0.7, 0x74747f], [37, -44, 0.64, 0x8f8f9b]] as const) small(x, y, s, c);
  water(e, -20, 48, -32, 2, { gap: 5, c: [C.milk, C.delft], amp: 1.8, w: 2.3 });
  // what it is all about
  quaver(e, -86, -72, 0.72, C.honey);
  quaver(e, -34, -79, 0.6, C.honey, true);
  quaver(e, 14, -76, 0.52, C.honey);
  // she is only having a sit-down
  put(e, { x: 75, y: -29 }, () => {
    const wool: Rgb = 0x5d7a55, hair: Rgb = 0x7a5039, skin: Rgb = 0xdba888, knit: Partial<FabricOpts> = { weave: Weave.Knit, pitch: 1.6, puff: 7, shadow: 1 };
    // skirt, spread on the coping
    const sk = S.blob(S.pts(-19, 3.4, -18, -4, -8, -8, 8, -8, 18, -4, 19, 3.4), 4);
    felt(e, sk, C.navy, { puff: 5, shadow: 1 });
    turn(e, sk, shade(C.navy, 0.08), { depth: 6, w: 1.9, toward: LIT });
    // back, and an elbow either side
    for (const s of [-1, 1]) felt(e, band(S.curve(S.pts(s * 12, -25, s * 18, -16, s * 15.4, -5)), 9), shade(wool, s * -0.05), knit);
    const back = S.blob(S.pts(-12.6, -2, -14, -13, -13, -24, -5, -30, 5, -30, 13, -24, 14, -13, 12.6, -2), 4);
    felt(e, back, wool, knit);
    turn(e, back, shade(wool, -0.12), { depth: 6, w: 2, wrap: 0.3 });
    // the head, turned a very little towards the music, and not so that anybody would notice
    put(e, { x: 0, y: -31, rot: -0.12 }, () => {
      e.satinPath(S.pts(0, 3, 0, -6), 9, (_x, _y, r) => shade(skin, -0.09 + (r - 0.5) * 0.05), { w: 1.9, slant: 0, shadow: 0.3 });
      for (const s of [-1, 1]) e.satin(S.ellipse(s * 11.4, -12, 2.8, 4, s * 0.2, 12), shade(skin, s < 0 ? 0.02 : -0.07), 0.2, { w: 1.7, shadow: 0.6 });
      const h = S.blob(S.pts(0, -28, -8.6, -25.6, -12, -17, -10.6, -8, -5, -3, 5, -3, 10.6, -8, 12, -17, 8.6, -25.6), 4);
      felt(e, h, hair, { puff: 9, shadow: 1 });
      for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); e.line(c * 11.4, -15.4 + q * 12, 0.6 + c * 4, -19 + q * 4, shade(hair, 0.06 - 0.1 * (c * 0.6 + q * 0.8) + (e.rnd() - 0.5) * 0.08), { w: 2.1, shadow: 0.2, gloss: 0.8 }); }
      const bun = S.ellipse(0.6, -20, 7, 6.6, 0, 18);
      felt(e, bun, shade(hair, -0.06), { puff: 6, shadow: 1 });
      e.stem(S.pts(...Array.from({ length: 30 }, (_, i) => { const a = i * 0.46, r = 6.2 - i * 0.18; return [0.6 + Math.cos(a) * r, -20 + Math.sin(a) * r]; }).flat()), (x, y, r) => shade(hair, 0.07 - (x + y + 20) * 0.012 + (r - 0.5) * 0.06), { w: 2.2, len: 5, gloss: 0.8, shadow: 0.35 });
      e.line(-8, -25.6, 11, -14, C.honey, { w: 2.3, shadow: 0.8 });
    });
    // what she was measuring with, when she happened to be passing
    ink(e, S.curve(S.pts(-10.4, -22, -7, -28.6, 0, -30.4, 7, -28.6, 10.4, -22)), C.cream, { w: 3, even: 0.8, shadow: 0.6 });
  });
  // her bag
  put(e, { x: 50, y: -31, rot: 0.03 }, () => {
    ink(e, S.curve(S.pts(-5, -9, -3, -18, 4, -18, 6, -9)), 0x4b3440, { w: 2.2, even: 0.9 });
    felt(e, S.pts(-8, 1, -7, -10, 8, -10, 9, 1), C.plum, { puff: 4, shadow: 1 });
    e.bead(0.6, -9.4, 1.8, 0xe0ad50);
  });
});

/** It is a whelk. It is late afternoon in there, with a bit of a breeze, and one boat out. */
const whelk: Recipe = (e) => put(e, { x: 13, y: 1 }, () => {
  const c1: Rgb = 0xc29a72, c2: Rgb = 0x7c543d, c3: Rgb = 0xefdab6, tone = rounded(c1, 1.1), at: S.Xform = { x: 6, y: 1, rot: 0.16 };
  const ribbed = (p: S.Shape, half: (y: number) => number, n: number, puff: number): void => {
    felt(e, p, c1, { puff, shadow: 1 });
    e.satin(p, (x, y, r) => { const t = clamp01(0.5 + x / (2 * half(y))), g = Math.sin(Math.asin(t * 2 - 1) * n); return shade(mix(tone(t), g > 0 ? c3 : c2, Math.abs(g) * 0.45), (r - 0.5) * 0.05); }, 1.571 - 0.11, { w: 2.4, len: 30, gloss: 0.5, shadow: 0.15 });
  };
  const mouth = S.blob(S.pts(6, -10, 25, -17, 42, -6, 48, 18, 42, 44, 26, 66, 12, 74, 6, 60, 3, 36, 0, 12), 5);
  put(e, at, () => {
    // the turns, from the point down
    for (const [y0, a0, y1, a1, n] of [[-89, 1.5, -79, 8, 4], [-79, 8, -66, 16, 6], [-66, 16, -49, 26, 7], [-49, 26, -27, 37, 9]] as const) {
      const k = 0.15, mid = lerp(y0, y1, 0.45), b = a0 + (a1 - a0) * 0.8 + 1.5;
      ribbed([...S.curve(S.pts(-a0, y0 - k * a0, 0, y0 + a0 * 0.2, a0, y0 + k * a0)), ...S.curve(S.pts(b, mid + k * a1, a1, y1 + k * a1)), ...S.curve(S.pts(0, y1 + a1 * 0.24, -a1, y1 - k * a1)), -b, mid - k * a1], (y) => lerp(a0, a1, clamp01((y - y0) / (y1 - y0)) ** 0.6) + 2, n, 7);
    }
    // the last of them, and the way in
    ribbed(S.blob(S.pts(-38, -32, -14, -21, 14, -18, 38, -18, 50, 4, 49, 32, 36, 60, 18, 78, 7, 80, -4, 70, -24, 54, -42, 30, -49, -2), 5), (y) => 51 - Math.max(0, y - 20) * 0.55, 11, 15);
  });
  // she has not put it down
  put(e, { x: -42, y: 26, rot: -0.42, s: 1.3, flip: true }, () => fingers(e, { cuff: 0x5d7a55, thimble: 1, reach: 20 }));
  put(e, at, () => {
    e.satin(mouth, (x, y, r) => mix(0x8a5140, 0xf3c7a2, clamp01((x - 2 + y * 0.06) / 26 + (r - 0.5) * 0.24)), 0.08, { w: 2.4, len: 24, gloss: 0.9, shadow: 0 });
  });
  // what she can hear
  const inside = S.xf(mouth, at), LEVEL = 26, sea: S.Shape = [];
  for (let i = 0, n = inside.length / 2; i < n; i++) {
    const j = (i + 1) % n, y0 = inside[i * 2 + 1]! - LEVEL, y1 = inside[j * 2 + 1]! - LEVEL;
    if (y0 >= 0) sea.push(inside[i * 2]!, inside[i * 2 + 1]!);
    if (y0 * y1 < 0) sea.push(lerp(inside[i * 2]!, inside[j * 2]!, y0 / (y0 - y1)), LEVEL);
  }
  e.satin(sea, (_x, y, r) => mix(0x86aebb, 0x2b4a76, clamp01((y - LEVEL) / 44 + (r - 0.5) * 0.4)), 0, { w: 2.5, len: 30, gloss: 1, shadow: 0.2 });
  put(e, { x: 30, y: 27, rot: 0.09, s: 0.92 }, () => {
    e.line(0, 2, 0.6, -33, C.bark, { w: 2.4 });
    e.satin(S.pts(2.6, -31, 2.6, -3, 16, -3), C.milk, 1.2, { w: 2.2, shadow: 0.7 });
    e.satin(S.pts(-1.6, -26, -1.6, -3, -11, -3), C.cream, 1.9, { w: 2.2, shadow: 0.7 });
    e.satin(S.blob(S.pts(-15, 0, 0, 1, 18, -1, 13, 7, 1, 8.6, -10, 7), 4), 0x7a3f38, 0, { w: 2.2, shadow: 0.8 });
  });
  for (const [y, x0, x1, c] of [[35, 11, 48, C.milk], [44, 9, 42, C.sky], [53, 6, 34, C.sky]] as const) { const p: S.Shape = []; for (let x = x0; x <= x1; x += 2.4) p.push(x, y - Math.abs(Math.sin(x * 0.2 + y)) * 2.4); e.stem(p, c, { w: 2, gloss: 0.6, shadow: 0.3 }); }
  put(e, at, () => {
    ink(e, S.curve(S.pts(4, -9, 25, -19, 44, -7, 50.5, 18, 44, 45, 28, 68, 11, 77)), c3, { w: 6, even: 0.75, shadow: 0.7 });
    ink(e, S.curve(S.pts(4, -9, -1.4, 12, 1.6, 36, 5, 60, 11, 77)), c3, { w: 4, even: 0.6, shadow: 0.5 });
  });
  for (const [x, y] of [[16, 1], [24, -5]] as const) for (const s of [-1, 1]) e.line(x, y, x + s * 4, y - 2.4, 0x5a3b34, { w: 1.7, shadow: 0 });
});

/** There is a bite out of it, and somebody has come up to see who that was. */
const sandwich: Recipe = (e) => put(e, { x: 1, y: 2, s: 0.96 }, () => {
  const crumb: Rgb = 0xf3e6c8, crust: Rgb = 0xa9672f, paste: Rgb = 0xd58570, stone: Rgb = 0x9c958c;
  // the sea
  const sea = S.blob(S.pts(-86, 18, 0, 18, 84, 18, 90, 34, 88, 60, 74, 76, 44, 80, 12, 78, -24, 83, -60, 80, -84, 66, -90, 40), 5);
  e.satin(sea, (_x, y, r) => mix(0x86aebb, 0x2f4f79, clamp01((y - 28) / 48 + (r - 0.5) * 0.45)), 0, { w: 2.7, len: 42, gloss: 0.9, shadow: 0.6 });
  water(e, -80, 24, 44, 4, { gap: 9, c: [C.milk, C.sky, C.sky, C.sky], amp: 2.2, w: 2 });
  // the harbour wall, from the wet side
  const ledge = S.pts(-90, 8, 88, 5, 89, 24, -89, 27);
  felt(e, ledge, stone, { puff: 4, shadow: 1 });
  e.satin(ledge, (_x, y, r) => shade(stone, y < 13 ? 0.09 + (r - 0.5) * 0.05 : -0.05 - (y - 13) * 0.006 + (r - 0.5) * 0.06), -0.017, { w: 2.6, len: 34, shadow: 0.1, gloss: 0.2 });
  for (const x of [-52, -6, 70]) ink(e, S.pts(x, 13, x + 1, 26), 0x5f5a5c, { w: 2.2, even: 0.8, shadow: 0 });
  put(e, { x: -16, y: 6, rot: -0.03 }, () => {
    seat(e, 0, -2, 118, 0x6b6468, { h: 5, n: 2 });
    /** One slice, cut corner to corner. The far crusts, then the cut side; `R` is as far as it goes now. */
    const cut = (y: number, h: number, R: number): void => {
      const f = S.curve(S.pts(-70, y - h + 1, -71, y - h * 0.4, -69, y - 0.6, -30, y + 0.6, R - 4, y, R, y - h * 0.35, R - 3, y - h + 0.6));
      felt(e, [...f, -20, y - h - 0.4], crumb, { puff: 4, lift: 0.9, shadow: 1 });
      for (let i = 0; i < 15; i++) { const x = lerp(-62, R - 8, e.rnd()), yy = y - h * (0.2 + 0.6 * e.rnd()); e.line(x, yy, x + 2.6 + e.rnd() * 2, yy + (e.rnd() - 0.5), 0xd2b98e, { w: 1.5, shadow: 0, gloss: 0.1 }); }
      e.satinPath(S.pts(-69.4, y - h + 1.4, -70, y - 1), 5, (_x, _y, r) => shade(crust, (r - 0.5) * 0.08), { w: 1.9, slant: 0, shadow: 0.3 });
    };
    cut(-1, 13, 42);
    // the paste: more of it than there should be
    const p = S.blob(S.pts(-67, -20, -40, -21, -10, -20, 20, -21, 35, -19, 34, -13, 22, -10, 14, -12.6, 2, -10, -14, -13, -30, -10.4, -48, -13, -60, -9.6, -68, -13), 4);
    felt(e, p, paste, { puff: 4, shadow: 1 });
    e.satin(p, (x, y, r) => shade(paste, 0.06 - (y + 20) * 0.014 + 0.03 * Math.sin(x * 0.4) + (r - 0.5) * 0.06), 1.571, { w: 2.3, shadow: 0.1, gloss: 0.8 });
    // the top slice, seen from above as well
    const T = -32, face = [...S.pts(-70, T, -6, T - 48, 14, T - 35), ...S.curve(S.pts(17, T - 32, 10, T - 25, 16, T - 17, 23, T - 17, 21, T - 9, 28, T - 4, 34, T - 6, 37, T)), 0, T + 0.8];
    felt(e, face, shade(crumb, 0.01), { puff: 3, shadow: 1 });
    for (let i = 0; i < 34; i++) { const v = e.rnd(), y = lerp(T - 4, T - 38, v), l = lerp(-60, -14, v) + 6, r = lerp(26, 6, v) - 6, x = lerp(l, r, e.rnd()); e.line(x, y, x + 3 + e.rnd() * 2, y - 0.5 + e.rnd(), e.rnd() < 0.7 ? 0xdcc59b : C.milk, { w: 1.6, shadow: 0, gloss: 0.1 }); }
    e.satinPath(S.curve(S.pts(-71, T + 1, -40, T - 24, -8, T - 48, -3, T - 49, 5, T - 43, 14, T - 36)), 6, (_x, _y, r) => shade(crust, 0.03 + (r - 0.5) * 0.1), { w: 2.1, slant: 0.1, shadow: 0.6 });
    cut(-19.4, 13, 37);
  });
  for (const [x, y, r] of [[34, 4, 1.8], [41, 7, 1.3], [27, 8, 1.2]] as const) e.knot(x, y, r, crumb, { shadow: 0.8 });
  // the fish
  const fish = S.blob(S.pts(29, -4, 31, -16, 42, -27, 58, -25, 70, -10, 76, 14, 77, 40, 75, 60, 36, 60, 31, 44, 31, 18, 27, 5), 6);
  const fin = S.blob(S.pts(70, -8, 82, -4, 89, 12, 88, 34, 78, 40), 4);
  felt(e, fin, 0x4d7a72, { puff: 3, shadow: 0.9 });
  for (let i = 0; i < 6; i++) e.line(73 + i * 0.8, -2 + i * 7, 84 + i * 0.6, 1 + i * 6.4, shade(0x7ea79a, (i % 2) * -0.08), { w: 2.3, shadow: 0.3 });
  felt(e, fish, 0x8fb0a6, { puff: 17, lift: 1, shadow: 1 });
  pelt(e, S.offset(fish, -3.4), (x, y, r) => {
    const k = clamp01((x - 32 - Math.max(0, -y) * 0.4) / 42 + (r - 0.5) * 0.35);
    return shade(k < 0.45 ? mix(0xf4ead2, 0xb9cdc2, k / 0.45) : mix(0xb9cdc2, 0x3d6b66, (k - 0.45) / 0.55), (r - 0.5) * 0.05);
  }, (x, y) => 1.5 + clamp01((-y - 6) / 20) * (x - 50) * -0.05, { w: 3.1, len: 9, lie: 1.5, gloss: 0.8 });
  ink(e, S.curve(S.pts(62, -20, 66, -4, 60, 14, 50, 22)), 0x35605c, { w: 2.6, even: 0.5 });
  // elbow on the counter
  const arm = S.blob(S.pts(44, 24, 36, 18, 18, 10, 8, 13, 10, 20, 24, 28, 40, 34), 5);
  felt(e, arm, 0x7ea79a, { puff: 4, shadow: 1 });
  for (let i = 0; i < 6; i++) e.line(42, 24 + i * 1.6, 12 + i * 3, 12 + i * 2.8, shade(0x9bbcae, (i % 2) * -0.09), { w: 2.3, shadow: 0.3 });
  // waterline
  e.satin([...S.arc(55, 58, 26, 7, Math.PI, Math.PI * 2, 14), ...S.arc(55, 58, 29, 12, 0, Math.PI, 16)], (_x, y, r) => shade(0x40668b, -(y - 58) * 0.004 + (r - 0.5) * 0.08), 0, { w: 2.5, len: 30, gloss: 0.9, shadow: 0 });
  for (const [r, c] of [[1, C.milk], [1.28, C.sky]] as const) ink(e, S.arc(55, 58, 27 * r, 9 * r, -0.12, Math.PI + 0.12, 24), c, { w: 2.5, even: 0.6, shadow: 0.3 });
  // mouth, and what it thinks
  e.satin(S.ellipse(29.6, -1, 4.6, 5.4, 0.2, 16), 0x5a3a3c, 0.3, { w: 1.9, shadow: 0.2 });
  ink(e, S.ellipse(29.6, -1, 5.6, 6.6, 0.2, 18), 0xe0a792, { closed: true, w: 2.8, even: 0.8 });
  e.satin(S.ellipse(46, -8, 10, 10.4), C.milk, 0.2, { w: 2, shadow: 0.5 });
  ink(e, S.ellipse(46, -8, 10.6, 11, 0, 26), 0x35605c, { closed: true, w: 2, even: 0.8 });
  e.bead(42, -9.4, 5.4, 0x17131c);
});

/** One toe. The outside ring is marked off in seconds. */
const brave: Recipe = (e) => put(e, { x: 3, y: 9.8, s: 0.92 }, () => {
  const skin: Rgb = 0xdba888, X = -14, Y = 57, RX = 76, RY = 27;
  // the sea, which is freezing
  const pool: S.Shape = [];
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, k = 1.09 + 0.02 * Math.sin(a * 5 + 1) + 0.02 * Math.sin(a * 3 + 1); pool.push(X + 3 + Math.cos(a) * RX * k * 0.96, Y + 1 + Math.sin(a) * RY * k); }
  felt(e, pool, 0x5f8dab, { puff: 5, shadow: 0.7 });
  const far = (x: number, y: number): number => Math.hypot((x - X) / RX, (y - Y) / RY);
  e.fill(pool, (x, y, r) => { const d = far(x, y); return shade(mix(0x35608a, 0x8fb8c4, clamp01(0.3 + 0.38 * Math.sin(d * 13 - 1.2) + (y - Y) / 90 + (r - 0.5) * 0.3)), 0); }, 0, { w: 2.8, len: 14.5, gloss: 0.9, shadow: 0.1 });
  // the others, keeping out of it
  for (const [x, y, a, l, w] of [[-3, 16, 3.72, 25, 9], [-5, 24, 3.6, 28, 10], [-7, 33, 3.46, 29, 11.4]] as const) {
    const t = S.xf(S.blob(S.pts(0, -w / 2, l * 0.55, -w * 0.46, l * 0.8, -w * 0.56, l, -w * 0.2, l, w * 0.26, l * 0.8, w * 0.56, l * 0.5, w * 0.46, 0, w / 2), 4), { x, y, rot: a });
    felt(e, t, skin, { puff: 5, shadow: 1 });
    e.satin(t, (_x, yy, r) => shade(skin, 0.03 - (yy - y - Math.sin(a) * l * 0.6) * 0.012 + (r - 0.5) * 0.05), a + 1.57, { w: 2.1, shadow: 0.2 });
    e.satin(S.xf(S.ellipse(l * 0.84, w * 0.12, 3.2, 2.6, 0, 12), { x, y, rot: a }), 0xf3d2c0, a, { w: 1.6, gloss: 1, shadow: 0 });
  }
  const leg = S.blob(S.pts(8, -86, 9, -62, 8, -38, 4, -16, -1, 0, -8, 14, -14, 27, -19, 37, -24, 46, -24, 55, -18, 60, -10, 58, -6, 50, 0, 41, 10, 32, 18, 23, 28, 16, 36, 8, 38, -3, 34, -14, 34, -26, 41, -44, 50, -66, 52, -86), 5);
  felt(e, leg, skin, { puff: 20, lift: 0.95, shadow: 1 });
  turn(e, leg, shade(skin, -0.1), { depth: 19, w: 2.4 });
  turn(e, leg, shade(skin, -0.19), { depth: 8, w: 2.1, wrap: 0.3 });
  turn(e, leg, shade(skin, 0.07), { depth: 11, w: 2.2, toward: LIT });
  // ankle, knuckle, nail
  ink(e, S.arc(19, -10, 6, 6, 0.1, 2.2, 10), shade(skin, -0.13), { w: 1.8, even: 0.3, shadow: 0 });
  ink(e, S.curve(S.pts(-18, 37, -11, 38, -4, 45)), shade(skin, -0.2), { w: 2, even: 0.4, shadow: 0 });
  e.satin(S.xf(S.ellipse(0, 0, 3, 4.6), { x: -20.6, y: 52, rot: 0.24 }), 0xf3d2c0, 0.24, { w: 1.7, gloss: 1, shadow: 0.2 });
  // last week's knee
  put(e, { x: 27, y: -46, rot: -0.42 }, () => {
    const p = S.rect(-13, -4.6, 26, 9.2, 4);
    felt(e, p, 0xf1ddb6, { puff: 2, shadow: 0.9 });
    e.satin(S.rect(-5, -4.4, 10, 8.8), 0xe2c08f, 1.57, { w: 1.9, shadow: 0 });
    for (const x of [-9.6, 9.6]) for (const y of [-1.6, 1.6]) e.knot(x, y, 0.8, 0xb48a5a, { shadow: 0 });
  });
  // goose pimples
  for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) {
    const y = -64 + j * 8.4, x = lerp(14, 38, (i + (j % 2) * 0.5) / 3.6) - Math.max(0, y + 20) * 0.55 - Math.max(0, -y - 30) * -0.06;
    if (Math.abs(x - 27) < 15 && Math.abs(y + 46 + (x - 27) * 0.4) < 8) continue;
    if (!pointInPolygon(x - 2, y, leg) || !pointInPolygon(x + 5, y, leg)) continue;
    e.knot(x, y, 1.25, shade(skin, 0.08), { shadow: 0.7 });
  }
  // the frock she is about to get wet, a good fistful of it held up out of the way
  const hem = (u: number): [number, number] => [lerp(-27, 54, u), lerp(-61, -84, u ** 1.4) + 3.4 * Math.abs(Math.sin(u * 15.7 + 0.5))], up = (u: number): [number, number] => [lerp(-14, 57, u), -104 + 3 * Math.sin(u * 8 + 2)];
  const cloth: S.Shape = [];
  for (let k = 0; k <= 34; k++) cloth.push(...hem(k / 34));
  for (let k = 0; k <= 12; k++) cloth.push(...up(1 - k / 12));
  felt(e, cloth, C.honey, { puff: 6, shadow: 1 });
  /** Creases run from the fist, so the light does too. */
  const crease = (x: number, y: number): number => { const a = Math.atan2(y + 92, 56 - x), d = Math.hypot(56 - x, y + 92); return 0.1 * Math.sin(a * 15 + 1.1) * clamp01(1.3 - d / 90) * clamp01(d / 10); };
  for (let k = 0; k <= 42; k++) {
    const u = k / 42, a = hem(u), z = up(u), m = k % 2 ? 0.42 : 0.62, mx = lerp(a[0], z[0], m), my = lerp(a[1], z[1], m), n = (e.rnd() - 0.5) * 0.03;
    e.line(a[0], a[1] + 0.6, mx, my, shade(C.honey, crease((a[0] + mx) / 2, (a[1] + my) / 2) + n), { w: 2.6, gloss: 0.5, shadow: 0.12 });
    e.line(mx, my, z[0], z[1] - e.rnd() * 3, shade(C.honey, crease((z[0] + mx) / 2, (z[1] + my) / 2) + n), { w: 2.6, gloss: 0.5, shadow: 0.12 });
  }
  for (const [x, y] of [[-15, -75], [-6, -84], [3, -74], [-9, -95], [4, -96], [12, -86], [18, -77], [17, -98], [27, -91], [31, -82], [31, -101], [42, -88]] as const) e.knot(x, y, 2.1, C.milk, { shadow: 0.35 });
  ink(e, S.curve(S.pts(50, -90, 28, -86, 6, -79, -13, -68)), shade(C.honey, -0.17), { w: 2.6, len: 11, even: 0.1, shadow: 0 });
  ink(e, S.curve(S.pts(50, -93, 26, -93, 4, -91)), shade(C.honey, -0.17), { w: 2.4, len: 11, even: 0.1, shadow: 0 });
  e.run(Array.from({ length: 25 }, (_, k) => { const q = hem(k / 25.6); return [q[0] + 1, q[1] - 4.6]; }).flat(), C.milk, { w: 2, len: 5, gap: 3 });
  for (const [x, y] of [[61, -65], [67, -63], [73, -66]] as const) { const lf = S.leaf(60, -86, Math.hypot(x - 60, y + 86), 9, Math.atan2(y + 86, x - 60), 0.8); felt(e, lf, C.honey, { puff: 3, shadow: 0.9 }); e.satin(lf, (px, _y, r) => shade(C.honey, 0.05 - (px - x + 4) * 0.02 + (r - 0.5) * 0.03), Math.atan2(y + 86, x - 60), { w: 2.1, shadow: 0.1 }); }
  put(e, { x: 58, y: -90, rot: 0.14, s: 0.66 }, () => fingers(e, { reach: 15, cuff: 0xd9e0d6 }));
  // the toe again, upside down
  for (let i = 0; i < 6; i++) { const l = 9 - i * 1.1, o = (i % 2 ? 2 : -1.4); e.line(X - l * 0.6 + o, Y + 5 + i * 2.8, X + l * 0.7 + o, Y + 5 + i * 2.8, shade(0xd9ab90, -0.02 * i), { w: 2.2, shadow: 0 }); }
  // out go the rings
  const clear = (x: number, y: number): boolean => !pointInPolygon(x, y, leg) && !pointInPolygon(x - 3, y - 2, leg);
  for (const [k, w] of [[0.24, 2.7], [0.53, 2.4]] as const) {
    const q = S.ellipse(X, Y, RX * k, RY * k, 0, Math.round(120 * k));
    for (let i = 0, n = q.length / 2; i < n; i++) { const j = (i + 2) % n, x0 = q[i * 2]!, y0 = q[i * 2 + 1]!, x1 = q[j * 2]!, y1 = q[j * 2 + 1]!; if (clear(x0, y0) && clear(x1, y1)) e.line(x0, y0, x1, y1, C.milk, { w: w * (y0 > Y ? 1 : 0.8), shadow: 0.2, gloss: 0.5 }); }
  }
  // and that is a minute
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2, five = i % 5 === 0, r0 = five ? 0.8 : 0.88, c = Math.cos(a), s = Math.sin(a);
    if (clear(X + c * RX * 0.9, Y + s * RY * 0.9)) e.line(X + c * RX * r0, Y + s * RY * r0, X + c * RX * 0.97, Y + s * RY * 0.97, C.milk, { w: five ? 2.8 : 1.8, shadow: 0.2 });
  }
});

/** Ready for bed. The boat in question is on the floor. */
const lifejacket: Recipe = (e) => put(e, { x: -2, y: 4, s: 0.95 }, () => {
  const cloth: Rgb = 0xf1e6cf, stripe: Rgb = 0x6d8f86, orange: Rgb = 0xcd7440, dark: Rgb = 0x9a4a2b, lit: Rgb = 0xefb283, tape: Rgb = C.cream;
  /** A length of pyjama, bent if need be: threads run along it, and so do the stripes. */
  const leg = (path: S.Shape, w0: number, w1: number, n: number, every = 13): void => {
    const c = S.curve(path), q = S.resample(c, every), m = q.length - 1, wide = (i: number): number => lerp(w0, w1, i / m);
    felt(e, band(c, (t) => lerp(w0, w1, t) + 1), cloth, { puff: 8, shadow: 1 });
    const lanes = Math.round(Math.max(w0, w1) / 1.95);
    for (let k = 0; k <= lanes; k++) {
      const u = k / lanes - 0.5, dark1 = Math.abs(((u + 0.5) * n) % 1 - 0.5) < 0.21;
      for (let i = 0; i < m; ) {
        const step = Math.min(m - i, i === 0 && k % 2 ? 1 : 2), a = q[i]!, z = q[i + step]!, h0 = u * wide(i), h1 = u * wide(i + step);
        e.line(a.x - a.ty * h0, a.y + a.tx * h0, z.x - z.ty * h1, z.y + z.tx * h1, shade(dark1 ? stripe : cloth, 0.02 - 0.15 * Math.max(0, u * (-a.ty * 0.6 + a.tx * 0.8)) + (e.rnd() - 0.5) * 0.04), { w: 2.3, shadow: 0.1, gloss: 0.4 });
        i += step;
      }
    }
  };
  const cuff = (x: number, y: number, a: number, w: number): void => {
    const c = Math.cos(a) * w * 0.55, s = Math.sin(a) * w * 0.55;
    e.satinPath(S.pts(x - c, y - s, x + c, y + s), 7, (_x, _y, r) => shade(stripe, -0.03 + (r - 0.5) * 0.06), { w: 2, slant: 0, shadow: 0.7 });
  };
  seat(e, -2, 82, 118);
  // bottoms, and slippers
  leg(S.pts(-17, 26, -20, 48, -21, 70), 34, 27, 5);
  leg(S.pts(17, 26, 21, 48, 24, 69), 34, 27, 5);
  for (const [x, y, s, a] of [[-26, 78, -1, 0.1], [30, 77, 1, -0.16]] as const) put(e, { x, y, rot: a * s, flip: s < 0 }, () => {
    const sl = S.blob(S.pts(-15, 5, -16, -5, -8, -10, 4, -9, 16, -5, 21, 2, 17, 7, 0, 7.6), 5);
    felt(e, sl, C.plum, { puff: 7, shadow: 1 });
    turn(e, sl, shade(C.plum, -0.1), { depth: 7, w: 2 });
    turn(e, sl, shade(C.plum, 0.13), { depth: 5, w: 1.9, toward: LIT });
    e.knot(9, -7, 4.4, C.honey, { shadow: 0.9 });
  });
  cuff(-21, 68, 0.06, 28);
  cuff(24, 67, -0.1, 28);
  // top, with its hands on its hips
  leg(S.pts(-27, -43, -44, -38, -59, -27, -67, -13, -65, 1, -56, 13, -43, 24), 26, 19, 4, 8);
  leg(S.pts(27, -43, 45, -40, 61, -30, 70, -16, 69, -2, 60, 11, 46, 22), 26, 19, 4, 8);
  cuff(-41.6, 25, -0.86, 21);
  cuff(44.6, 23, 0.8, 21);
  leg(S.pts(0, 20, 0, 29, 0, 37), 73, 72, 11);
  // the collar, then the front, in six cushions
  const neck = band(S.curve(S.pts(-25, -46, -29, -66, -18, -82, 0, -86, 18, -82, 29, -66, 25, -46)), 19);
  e.satin(S.ellipse(0, -60, 17, 16, 0, 20), (_x, _y, r) => shade(0x4f4148, (r - 0.5) * 0.05), 0, { w: 2.4, shadow: 0 });
  for (const s of [-1, 1]) {
    const l = S.pts(s * 1, -46, s * 17, -62, s * 19, -50, s * 8, -40);
    felt(e, l, cloth, { puff: 3, shadow: 0.9 });
    e.run(l, stripe, { w: 1.6, len: 4, gap: 2.4, closed: true, shadow: 0 });
  }
  const pad = (p: S.Shape, d: number): void => {
    felt(e, p, orange, { weave: Weave.Linen, pitch: 1.5, puff: 11, lift: 1.05, shadow: 1 });
    turn(e, p, dark, { depth: d, w: 2.3, spacing: 2.9 });
    turn(e, p, lit, { depth: d * 0.6, w: 2.2, toward: LIT, wrap: 0.25, spacing: 3 });
  };
  pad(neck, 9);
  for (const [y, h, a] of [[-36, 27, 21], [-10, 25, 22], [14, 23, 21]] as const) for (const s of [-1, 1]) pad(S.blob(S.pts(s * 2.6, y - h / 2, s * a, y - h / 2 - 1, s * 42, y - h / 2 + 1, s * 43.4, y, s * 42, y + h / 2 - 1, s * a, y + h / 2 + 0.6, s * 2.6, y + h / 2 - 0.4, s * 2, y), 4), 10);
  // tapes, done up in double bows by somebody who can't swim
  for (const [y, k] of [[-23, 0.16], [2.6, -0.1]] as const) {
    e.satinPath(S.curve(S.pts(-45, y - 1, -20, y + 1, 0, y, 20, y + 1, 45, y - 1)), 6, (_x, _y, r) => shade(tape, (r - 0.5) * 0.07), { w: 2, slant: 0.05, shadow: 0.8 });
    for (const s of [-1, 1]) {
      e.satinPath(S.curve(S.pts(s, y, s * 9, y + 9, s * 12 + k * 8, y + 19)), 5, (_x, _y, r) => shade(tape, -0.03 + (r - 0.5) * 0.07), { w: 1.9, slant: 0.05, shadow: 0.8 });
      const loop = S.xf(S.leaf(0, 0, 20, 12, 0, 0.62), { x: 0, y, rot: s > 0 ? -0.3 + k : Math.PI + 0.3 + k });
      felt(e, loop, tape, { puff: 4, shadow: 1 });
      turn(e, loop, shade(tape, -0.16), { depth: 6, w: 1.8 });
    }
    e.satin(S.ellipse(0, y, 5, 4.6), (_x, _y, r) => shade(tape, (r - 0.5) * 0.06), 1.4, { w: 1.9, shadow: 0.9 });
  }
  // the boat
  put(e, { x: 68, y: 73, rot: -0.06 }, () => {
    const c: Rgb = 0xe9e4d6, ln: Rgb = 0x8f8b96;
    felt(e, S.pts(-6, -4, 1, -23, 9, -4), c, { puff: 2, shadow: 1, pitch: 1.1 });
    e.line(1.4, -21, 1.6, -5, ln, { w: 1.5, shadow: 0 });
    const h = S.pts(-22, -9, -8, -4, 12, -4, 24, -10, 15, 11, -13, 12);
    felt(e, h, 0xf4efe1, { puff: 2, shadow: 1, pitch: 1.1 });
    scrawl(e, -12, 14, 2, 2, 5, ln, { w: 1.3, h: 2.2 });
    ink(e, S.pts(-22, -9, -8, -4, 12, -4, 24, -10), 0xb9b4bd, { w: 2, even: 0.7, shadow: 0 });
  });
});

/** Eleven, eleven, and eleven. She is holding them like a good hand of cards, which they were. */
const halffare: Recipe = (e) => put(e, { x: 1, s: 0.97 }, () => {
  const print: Rgb = 0x51344a, skin: Rgb = 0xe0b094, px = -1, py = 84;
  /** A stroke of a number, off a rubber stamp. */
  const stroke = (p: S.Shape, w: number, c: Rgb): void => void e.satinPath(p, w, (_x, _y, r) => shade(c, (r - 0.5) * 0.09), { w: 2.1, slant: 0.1, shadow: 0.5, gloss: 0.8 });
  const ticket = (rot: number, up: number, c: Rgb, age: Rgb, clip: S.Shape, cy: number): void => put(e, { x: px, y: py, rot }, () => {
    const T = -up, a = 32, out: S.Shape = [];
    // torn off a roll at the top; clipped by a different clippie every year
    for (let i = 0; i <= 12; i++) out.push(-a + i * 5.33, T + (i % 2 ? 2.8 : 0));
    out.push(a + 0.6, cy - 8, ...clip.map((v, i) => (i & 1 ? cy + v : a - v)), a + 0.4, cy + 8, a - 2, -14, -a + 3, -14, -a - 0.4, -80);
    e.fabric(out, { color: c, weave: Weave.Felt, pitch: 1.1, gloss: 0.15, puff: 3, lift: 0.75, shadow: 1.2 });
    turn(e, out, shade(c, -0.07), { depth: 6, w: 2, spacing: 3.4, toward: 0.2 });
    e.back(S.pts(-a + 4.4, -30, -a + 4, T + 7.4, a - 6, T + 7.4), print, { w: 1.8, len: 6.6, shadow: 0 });
    letter(e, FONT, 'FERRY', -a + 7, T + 25.6, { size: 15.8, color: (_x, _y, r) => shade(print, (r - 0.5) * 0.08), angle: Math.PI / 2, w: 1.4, shadow: 0.2 });
    hand(e, 'AGE', -a + 8, T + 39, 9, print, { w: 1.7, shake: 0 });
    for (const x of [-16, 1.6]) { stroke(S.curve(S.pts(x - 7.6, T + 55, x - 3, T + 50.6, x + 0.6, T + 43)), 5.4, age); stroke(S.pts(x + 0.4, T + 42, x + 1, T + 90), 6.6, age); }
    hand(e, 'HALF FARE', -a + 8, T + 104, 7, print, { w: 1.5, shake: 0 });
  });
  // the wrist, and most of a hand, behind
  const cuff = S.pts(-20, 78, 26, 76, 29, 92, -23, 92);
  felt(e, S.blob(S.pts(-30, 48, -14, 40, 20, 40, 34, 52, 34, 70, 24, 82, -14, 83, -30, 72), 5), shade(skin, -0.08), { puff: 10, shadow: 1 });
  // three summers running
  ticket(-0.45, 148, 0xd99a80, 0x6d3f52, S.pts(0, -6, 6, -4, 8, 0, 6, 4, 0, 6), -108);
  ticket(-0.02, 170, 0xa9bd93, 0x3d5a4b, S.pts(0, -7, 10, 0, 0, 7), -128);
  ticket(0.42, 152, 0xe8bd66, C.navy, S.pts(0, -6, 9, -6, 9, 6, 0, 6), -112);
  // fingertips round one side, a thumb down the front
  for (const [x, y, a] of [[-24, 46, 0.32], [-26, 57, 0.12], [-24, 68, -0.1]] as const) {
    const p = S.pts(x - 13, y - 1, x + 6, y + a * 8);
    ink(e, p.map((v, i) => v + (i & 1 ? 5.6 : 1)), shade(skin, -0.3), { w: 2.4, even: 0.8, shadow: 0 });
    e.satinPath(p, 11, (_x, yy, r) => shade(skin, 0.03 - (yy - y) * 0.016 + (r - 0.5) * 0.05), { w: 2.1, slant: 0.2, shadow: 0.9 });
    e.satin(S.ellipse(x + 6, y + a * 8, 5, 5.2, 0, 14), (_x, yy, r) => shade(skin, 0.05 - (yy - y) * 0.016 + (r - 0.5) * 0.05), 1.4, { w: 2, shadow: 0.2 });
  }
  const palm = S.blob(S.pts(-16, 72, 2, 66, 20, 60, 36, 62, 36, 76, 28, 88, 0, 90, -16, 86), 5);
  felt(e, palm, skin, { puff: 11, shadow: 1 });
  e.satin(palm, (x, y, r) => shade(skin, 0.05 - (y - 62) * 0.005 + (x < 0 ? -0.03 : 0) + (r - 0.5) * 0.05), 0.35, { w: 2.4, len: 24, shadow: 0.1 });
  const thumb = S.curve(S.pts(28, 68, 18, 54, 4, 40), 8);
  ink(e, thumb.map((v, i) => v + (i & 1 ? 5.4 : 4.4)), shade(skin, -0.3), { w: 2.8, even: 0.8, shadow: 0 });
  e.satinPath(thumb, (t) => 15.4 - t * 1.6, (x, y, r) => shade(skin, 0.06 - (x + y - 80) * 0.0024 + (r - 0.5) * 0.05), { w: 2.2, slant: 0.15, shadow: 0.9 });
  e.satin(S.ellipse(3.4, 39.4, 7, 6.6, 0, 16), (_x, _y, r) => shade(skin, 0.07 + (r - 0.5) * 0.04), 0.8, { w: 2.1, shadow: 0.2 });
  e.satin(S.ellipse(1.6, 38, 4.4, 3.4, 0.8, 14), 0xf6dccb, 0.8, { w: 1.6, gloss: 1, shadow: 0.2 });
  // her own cuff, up to the knuckles: also bought to last three summers
  e.fabric(cuff, { color: 0xf3ead6, print: Print.Stripes, color2: C.delft, scale: 9, angle: 1.571, puff: 6, lift: 0.9, shadow: 1 });
  e.blanket(cuff, C.delft, { w: 1.8, spacing: 6.4, depth: 4, shadow: 0.3 });
});
/** Second. The winner is behind her, in the photograph, and you can see for yourself. */
const regatta: Recipe = (e) => {
  const X = -24, Y = -18, blue: Rgb = 0x3b5078, gold: Rgb = 0xe0b04c;
  // him
  put(e, { x: 46, y: -34, rot: 0.13 }, () => {
    const sepia: Rgb = 0xb79a77, skin: Rgb = 0xe8cfac, deep: Rgb = 0x5a4031;
    paper(e, 76, 98, { deckle: 0.9, puff: 2, c: 0xf3ead6 });
    e.satin(S.rect(-31, -42, 62, 84), (_x, y, r) => mix(0xd9c4a1, sepia, clamp01((y + 42) / 84 + (r - 0.5) * 0.3)), 0, { w: 2.5, len: 30, shadow: 0 });
    // jersey, and the cup
    const jersey = S.blob(S.pts(-22, 42, -21, 22, -8, 14, 10, 14, 24, 22, 27, 42), 4);
    felt(e, jersey, 0xefe2c6, { puff: 6, shadow: 0.8 });
    for (const y of [22, 29, 36]) e.satinPath(S.curve(S.pts(-21, y + 2, 2, y, 26, y + 2)), 3.4, (_x, _y, r) => shade(deep, 0.08 + (r - 0.5) * 0.06), { w: 1.9, slant: 0, shadow: 0 });
    for (const s of [-1, 1]) e.satin(S.ellipse(3 + s * 18, -3, 5, 6.4), (_x, _y, r) => shade(skin, -0.08 + (r - 0.5) * 0.06), 0.3, { w: 1.9, shadow: 0.6 });
    const face = S.ellipse(3, -4, 18, 18.6, 0, 30);
    felt(e, face, skin, { puff: 12, shadow: 0.9 });
    // school cap, on the back of his head, and what sticks out from under it
    for (let i = 0; i < 9; i++) e.line(-12 + i * 3.6, -17 - Math.sin((i / 8) * Math.PI) * 4, -15 + i * 3.6 + e.rnd() * 3, -9.6 - Math.sin((i / 8) * Math.PI) * 5 + e.rnd() * 2.4, shade(0x8a5a38, (e.rnd() - 0.5) * 0.12), { w: 2.6, shadow: 0.4 });
    const cap = [...S.arc(4, -18, 18.6, 17.4, Math.PI + 0.08, Math.PI * 2 - 0.08, 18), 4, -21];
    felt(e, cap, 0x7a5a42, { puff: 7, shadow: 1 });
    e.satin(cap, (x, y, r) => shade(Math.abs(Math.sin(Math.atan2(x - 4, -y - 14) * 3.4)) < 0.24 ? C.cream : 0x7a5140, -0.03 + (r - 0.5) * 0.06), 1.571, { w: 2.1, len: 24, shadow: 0.1 });
    const peak = S.blob(S.pts(-16, -19, -4, -23, 12, -23, 24, -18, 14, -16.6, 2, -18, -8, -16.4), 4);
    felt(e, peak, deep, { puff: 3, shadow: 1 });
    e.knot(4, -35.6, 2.6, C.cream, { shadow: 0.6 });
    for (const s of [-1, 1]) e.bead(3 + s * 7.4, -5.6, 2.4, 0x241a18);
    for (const [x, y] of [[-10, 0], [-7.4, 2], [14, 0.4], [16.6, -1.4]] as const) e.knot(x, y, 0.9, 0xb98a62, { shadow: 0 });
    // pleased with himself, and one tooth short
    e.satin(S.curve(S.pts(-7, 8, 3, 9.4, 13, 7.4, 10, 12.4, 3, 14.6, -3, 12.6)), 0x5a3430, 0, { w: 1.8, shadow: 0 });
    for (const x of [-3.6, -1, 5, 7.6, 10]) e.line(x, 8.8, x + 0.1, 11.4, C.milk, { w: 2.5, shadow: 0 });
  });
  // tails
  for (const [x1, y1, k] of [[-44, 86, 0], [6, 88, 1]] as const) {
    const a = Math.atan2(y1 - Y, x1 - X), nx = -Math.sin(a) * 12.5, ny = Math.cos(a) * 12.5, bx = Math.cos(a), by = Math.sin(a);
    const p = S.pts(X + nx * 0.7, Y + ny * 0.7, x1 + nx, y1 + ny, x1 - bx * 11, y1 - by * 11, x1 - nx, y1 - ny, X - nx * 0.7, Y - ny * 0.7);
    felt(e, p, blue, { puff: 3, shadow: 1 });
    e.satin(p, (x, y, r) => { const u = ((x - X) * nx + (y - Y) * ny) / 156; return shade(blue, (k ? -0.03 : 0.02) - u * 0.05 + 0.03 * Math.sin((y - Y) * 0.14 + k) + (r - 0.5) * 0.04); }, a, { w: 2.4, len: 36, gloss: 0.9, shadow: 0.1 });
    for (const s of [-0.72, 0.72]) e.satinPath(S.pts(X + nx * s * 0.8 + bx * 40, Y + ny * s * 0.8 + by * 40, x1 + nx * s - bx * 2.5, y1 + ny * s - by * 2.5), 4.4, (_x, _y, r) => shade(gold, (r - 0.5) * 0.09), { w: 1.8, slant: 0, gloss: 1, shadow: 0.2 });
  }
  // pleats
  const ruff = (r0: number, r1: number, n: number, c: Rgb, w: number, turnBy: number): void => {
    const p: S.Shape = [];
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + turnBy; p.push(X + Math.cos(a) * (r1 + (i % 2 ? -2.6 : 0.6)), Y + Math.sin(a) * (r1 + (i % 2 ? -2.6 : 0.6))); }
    e.fabric(p, { color: shade(c, -0.12), weave: Weave.Silk, puff: 5, lift: 0.8, shadow: 1, gloss: 0.8 });
    const m = Math.round((Math.PI * 2 * (r0 + r1) * 0.54) / (w * 0.86));
    for (let i = 0; i < m; i++) {
      const u = i / m, a = u * Math.PI * 2 + turnBy, f = ((u * n + 0.25) % 1 + 1) % 1, lamp = -0.045 * (Math.cos(a) * 0.6 + Math.sin(a) * 0.8), R = r1 + (Math.abs(f - 0.5) * 2 - 0.5) * 3 - 0.6;
      e.line(X + Math.cos(a) * r0, Y + Math.sin(a) * r0, X + Math.cos(a) * R, Y + Math.sin(a) * R, shade(c, 0.11 - 0.24 * f + lamp + (e.rnd() - 0.5) * 0.03), { w, gloss: 0.9, shadow: 0.25 });
    }
  };
  ruff(30, 55, 22, blue, 2.7, 0);
  ruff(20, 37, 18, 0xe9dcc0, 2.4, 0.1);
  // and the news
  const mid = S.ellipse(X, Y, 23, 23, 0, 32);
  felt(e, mid, blue, { puff: 8, shadow: 1 });
  turn(e, mid, shade(blue, -0.1), { depth: 9, w: 2 });
  e.stem(S.ellipse(X, Y, 21.6, 21.6, 0, 30), gold, { w: 2.6, closed: true, gloss: 1 });
  letter(e, FONT, '2', X - 16, Y + 9.5, { size: 27, color: (_x, _y, r) => shade(gold, 0.06 + (r - 0.5) * 0.08), angle: 0, w: 1.8, gloss: 1 });
  letter(e, FONT, 'nd', X + 0.4, Y + 1.5, { size: 12.6, color: (_x, _y, r) => shade(gold, 0.06 + (r - 0.5) * 0.08), angle: 0, w: 1.5, gloss: 1 });
  // the winner's moustache
  put(e, { x: 46, y: -34, rot: 0.13 }, () => {
    for (const s of [-1, 1]) {
      const m = S.blob(S.pts(3, 1.6, 3 + s * 5, 0, 3 + s * 11, 2.6, 3 + s * 17, -1, 3 + s * 19.6, -6.4, 3 + s * 21.4, 0.4, 3 + s * 15, 8, 3 + s * 7, 8.6, 3, 6), 5);
      felt(e, m, 0x3a2822, { puff: 4, shadow: 1 });
      pelt(e, m, (_x, _y, r) => shade(0x4d342a, (r - 0.5) * 0.14), (x) => (s > 0 ? 0.4 - (x - 3) * 0.055 : Math.PI - 0.4 - (x - 3) * 0.055), { w: 1.9, len: 6, lie: s > 0 ? 0 : Math.PI });
    }
  });
};

export const HARBOUR_A: Record<string, Recipe> = {
  'harbour.postcard': postcard, 'harbour.sandcastle': sandcastle, 'harbour.crab': crab, 'harbour.lobster': lobster, 'harbour.gull': gull, 'harbour.doll': drying, 'harbour.towel': towel, 'harbour.ferry': ferry, 'harbour.seal': seal, 'harbour.whelk': whelk, 'harbour.sandwich': sandwich, 'harbour.brave': brave, 'harbour.lifejacket': lifejacket, 'harbour.halffare': halffare, 'harbour.regatta': regatta,
};
