import { type Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp } from '../../core/math.ts';
import { type Emb } from '../emb.ts';
import * as S from '../shape.ts';
import { C, LIT, along, band, felt, hand, hoop, ink, metal, needle, paper, peg, pelt, pin, pocket, put, rounded, scrawl, seat, tag, tube, turn, twine } from './kit.ts';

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
  const tower = (x: number, b: number, t: number, wt: number, wb: number, gone = -1): void => {
    const rim = bow(x - wt / 2, x + wt / 2, t, wt * 0.11), side = (y: number): number => lerp(wt, wb, (y - t) / (b - t)) / 2;
    for (const u of [0.24, 0.5, 0.76]) felt(e, S.rect(lerp(x - wt / 2, x + wt / 2, u) - 3.6, t - wt * 0.1 - 7, 7.2, 9, 1), dark, { puff: 3, shadow: 0.6 });
    e.satin(S.ellipse(x, t - 0.6, wt / 2 - 0.8, wt * 0.11, 0, 20), (_x, _y, r) => shade(deep, (r - 0.5) * 0.06), 0, { w: 2 });
    const p = [...run(rim), x + wb / 2, b, x - wb / 2, b];
    felt(e, p, sand, { puff: 9, shadow: 0.9 });
    turn(e, p, (px, _y, r) => shade(mix(dark, deep, clamp01((px - x) / side(t) - 0.35)), (r - 0.5) * 0.06), { depth: wt * 0.5, w: 2.2, toward: 0, wrap: 0.4, spacing: 2.3 });
    turn(e, p, lit, { depth: wt * 0.22, w: 2.1, toward: Math.PI, wrap: 0.4, spacing: 2.5 });
    for (const [dy, c, w] of [[10, deep, 2], [12.4, lit, 1.6]] as const) ink(e, run(bow(x - side(t + dy) + 0.6, x + side(t + dy) - 0.6, t + dy, wt * 0.11)), c, { w, even: 0.5, shadow: 0 });
    teeth(rim, 4, 8.4, gone);
  };
  put(e, { x: -17, y: 12 }, () => tower(0, 0, -66, 28, 32));
  put(e, { x: 20, y: 12, rot: 0.02 }, () => tower(0, 0, -59, 28, 33));
  put(e, { x: -49, y: 22, rot: -0.03 }, () => tower(0, 0, -49, 35, 40));
  put(e, { x: 50, y: 22, rot: 0.05 }, () => tower(0, 0, -46, 35, 40, 2));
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
  const limb = (p: S.Shape, a: number, b: number, c: Rgb = shell): void => void e.satinPath(S.curve(p), (t) => lerp(a, b, t), (_x, _y, r) => mix(c, dark, 0.1 + r * 0.4), { w: 1.9, gloss: 0.6, shadow: 0.5 });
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
    const h = l / 2, k = w / 2, side = 0xcf9440;
    felt(e, S.pts(-h, -k, h - 1, -k + 0.6, h + 0.8, k + 1.6, -h + 1.4, k + 1), 0xf3d488, { puff: 2, lift: 0.9, shadow: 1 });
    e.satinPath(S.pts(-h + 0.6, k - 0.4, h + 0.4, k + 0.2), w * 0.42, (_x, _y, r) => shade(side, (r - 0.5) * 0.09), { w: 2, slant: 0.05, shadow: 0.1 });
    for (const [u, v] of [[-0.8, -0.3], [-0.35, 0.02], [0.3, -0.34], [0.62, 0]] as const) e.line(u * h, v * w, u * h + 5, v * w + 0.5, 0xe6b458, { w: 1.8, shadow: 0 });
    for (const s of [-1, 1]) e.line(s * (h - 0.8), -k + 1, s * h, k, 0xb67631, { w: 2.4, shadow: 0 });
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
    felt(e, p, 0xe2a03c, { puff: 3, shadow: 0.8 });
    e.satin(p, (_x, y, r) => shade(0xe8a83e, k + (r - 0.5) * 0.05 - (y + 60) * 0.004), 1.35, { w: 1.9, len: 24, gloss: 0.9, shadow: 0.2, jitter: 0.1 });
  };
  bk(S.blob(S.pts(-56, -58, -72, -56, -84, -52, -74, -49.6, -56, -49), 4), -0.06);
  chip(-74, -55, 1.2, 46, 9);
  bk(S.blob(S.pts(-55, -68, -70, -67, -84, -63, -90, -53, -85, -55.6, -72, -58, -56, -58), 4), 0.02);
  e.knot(-79, -52.4, 1.9, C.madder, { shadow: 0 });
  // the eye, not at all sorry
  e.satin(S.ellipse(-46, -64, 6, 5.6), 0xf1cf6d, 0.3, { w: 1.7, shadow: 0.2 });
  e.bead(-47.4, -63.8, 3.2, 0x17131c);
  e.back(S.arc(-46, -64, 6.6, 6.2, 0.2, 2.9, 10), C.coral, { w: 1.5, len: 3, shadow: 0 });
  e.satin(S.pts(-54, -70, -38, -69, -38.4, -65, -53, -66), shade(white, -0.06), 0.05, { w: 1.8, shadow: 0.5 });
  // feathers down over the root of the beak
  for (let i = 0; i < 8; i++) e.line(-49 + e.rnd() * 2, -70 + i * 2.9, -59 - e.rnd() * 3, -68.6 + i * 2.7, shade(white, -0.02 - i * 0.008), { w: 2.8, shadow: 0.3 });
  // one shoe
  put(e, { x: 55, y: -60, rot: -0.62, flip: true }, () => {
    const c = C.conker, sole = S.curve(S.pts(-33, 13, -32, 4, -10, 5, 12, 6, 38, 3, 38, 9, 12, 12, -10, 10, -12, 15, -33, 15));
    const upper = [...S.curve(S.pts(-32, 6, -34, -9, -30, -21, -17, -19, -5, -23, 6, -12, 22, -9, 33, -4, 38, 5)), 12, 8, -10, 7];
    felt(e, upper, c, { puff: 10, shadow: 1 });
    e.satin(upper, (x, y, r) => shade(c, 0.1 - clamp01(Math.hypot(x + 4, y + 8) / 40 + (r - 0.5) * 0.14) * 0.26), 1.5, { w: 2.1, len: 22, gloss: 0.8, shadow: 0.2 });
    e.satin(sole, (_x, _y, r) => shade(0x4b352c, (r - 0.5) * 0.06), 0, { w: 2.1, len: 24, shadow: 0.6 });
    e.satin(S.ellipse(-17.6, -20, 12.4, 3, -0.06, 18), (_x, _y, r) => shade(0x3c2720, (r - 0.5) * 0.06), 0, { w: 1.8, shadow: 0.2 });
    ink(e, S.curve(S.pts(-16, -18, -12, -6, 2, 1, 12, 0, 13, -10)), shade(c, -0.19), { w: 2, even: 0.6, shadow: 0 });
    for (const [x, y] of [[-6, -15], [0, -11], [6, -7]] as const) e.line(x - 3.4, y + 5, x + 3.6, y - 2, C.oat, { w: 2 });
    // laces, left behind
    for (const p of [S.pts(-7, -18, -14, -30, -26, -30, -34, -38), S.pts(-5, -18, -6, -31, -18, -37, -22, -46)]) e.stem(S.curve(p), C.oat, { w: 2.1, len: 6 });
  });
  for (const [x0, y0, x1, y1] of [[70, -86, 78, -91], [86, -66, 91, -69], [80, -36, 90, -42]] as const) e.line(x0, y0, x1, y1, C.bark, { w: 2.2, shadow: 0.2 });
};

/** Fell in or swam: the medal is Linnet's evidence. It is the top off a milk bottle. */
const drying: Recipe = (e) => {
  // the line, with a weight on it
  const line = S.curve(S.pts(-90, -78, -46, -72, -14, -66, 12, -66, 48, -73, 90, -83));
  twine(e, line, 2.8);
  // what has come off her so far
  const wet = S.ellipse(4, 84, 46, 6.4, 0, 30);
  e.satin(wet, (x, y, r) => mix(0x5d8296, 0xb9d0d2, clamp01(0.45 - (y - 84) / 16 - Math.abs(x - 4) / 160 + (r - 0.5) * 0.5)), 0, { w: 2.2, len: 26, gloss: 1, shadow: 0.4 });
  put(e, { x: 0, y: -33, rot: Math.PI + 0.05, s: 0.82 }, () => pocket(e, { pose: 'hang' }));
  // weed
  const weed = (p: S.Shape): void => {
    const q = S.resample(S.curve(p), 5.4);
    ink(e, S.curve(p), 0x45633f, { w: 3, even: 0.6 });
    q.forEach((v, i) => { if (i) e.satin(S.leaf(v.x, v.y, 9, 4.6, Math.atan2(v.ty, v.tx) + (i % 2 ? 0.8 : -0.8), 0.6), (_x, _y, r) => shade(0x6b8750, (r - 0.5) * 0.09), 1.2, { w: 1.8, shadow: 0.4 }); });
  };
  weed(S.pts(18, 12, 26, 26, 22, 44, 29, 62));
  for (const x of [-13, 13]) put(e, { x, y: -69 + x * 0.05, rot: x * 0.008, s: 1.05 }, peg);
  // drips
  for (const [x, y, l] of [[-24, 52, 9], [-6, 66, 8], [8, 74, 6], [-34, 40, 8], [36, 46, 9], [-15, 78, 5]] as const) {
    const d = S.leaf(x, y - l, l * 1.6, l * 0.75, Math.PI / 2, 0.72);
    e.satin(d, (_x, _y, r) => shade(0x8fb1bd, (r - 0.5) * 0.08), Math.PI / 2, { w: 1.9, gloss: 1, shadow: 0.7 });
    e.line(x - l * 0.14, y, x - l * 0.14, y + 2, C.milk, { w: 1.5, shadow: 0 });
  }
};

export const HARBOUR_A: Record<string, Recipe> = {
  'harbour.postcard': postcard, 'harbour.sandcastle': sandcastle, 'harbour.crab': crab, 'harbour.lobster': lobster, 'harbour.gull': gull, 'harbour.doll': drying,
};
