import type { Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { TAU, clamp, clamp01, lerp, pointInPolygon, smoothstep } from '../../core/math.ts';
import { hash1 } from '../../core/rng.ts';
import { FONT } from '../../view/numbers.ts';
import { type Emb, type Paint, Print, type StitchOpts, Weave } from '../emb.ts';
import { layout, letter, measure } from '../lettering.ts';
import * as S from '../shape.ts';
import { C, LIT, bowl, felt, fingers, foliage, hand, hatch, hoop, ink, metal, mitten, needle, paper, plate, pocket, put, rounded, ruled, seat, tag, tube, turn, twine, wood } from './kit.ts';

// Upstairs somebody is packing. This is everything in the kitchen that heard.

/** One dye, as it comes off the reel: never twice quite the same. */
const dyed = (c: Rgb, k = 0.06): Paint => (_x, _y, r) => shade(c, (r - 0.5) * k);

/** Threads laid across a line, coloured by how far along it they are, and joined off-centre so that the far side falls into shadow. */
const rungs = (e: Emb, path: S.Shape, wide: number | ((t: number) => number), c: (d: number, r: number, t: number) => Rgb, o: StitchOpts & { round?: number } = {}): void => {
  const w = o.w ?? 2.2, q = S.resample(path, w * 0.84), k = o.round ?? 0.07;
  q.forEach((p, i) => {
    const t = i / Math.max(1, q.length - 1), h = (typeof wide === 'number' ? wide : wide(t)) / 2;
    if (h < 0.5) return;
    const g = -p.ty * 0.6 + p.tx * 0.8 > 0 ? 1 : -1, nx = -p.ty * g, ny = p.tx * g, m = h * (0.05 + 0.45 * e.rnd()), a = c(p.d, e.rnd(), t);
    e.line(p.x - nx * h, p.y - ny * h, p.x + nx * m, p.y + ny * m, shade(a, k * 0.45), { shadow: 0.35, ...o, w });
    e.line(p.x + nx * m, p.y + ny * m, p.x + nx * h, p.y + ny * h, shade(a, -k), { shadow: 0.35, ...o, w });
  });
};

/** A pipe that goes round corners: threads laid along it, each the colour of its own place round the metal. */
const pipe = (e: Emb, path: S.Shape, r: number, tone: (t: number) => Rgb, o: StitchOpts = {}): void => {
  const w = o.w ?? 2.2, n = Math.max(3, Math.round((r * 2) / (w * 0.84))), q = S.resample(path, 2), last = q.length - 1, L = Math.max(2, Math.round((o.len ?? 28) / 2));
  for (let i = 0; i < n; i++) {
    const v = ((i + 0.5) / n) * 2 - 1;
    for (let a = -Math.floor(e.rnd() * L); a < last; a += L) {
      const p = q[Math.max(0, a)]!, z = q[Math.min(last, a + L)]!, m = q[clamp(Math.round(a + L / 2), 0, last)]!, g = clamp((-m.ty * 0.6 + m.tx * 0.8) / 0.5, -1, 1);
      e.line(p.x - p.ty * v * r, p.y + p.tx * v * r, z.x - z.ty * v * r, z.y + z.tx * v * r, shade(tone(clamp01(0.5 + 0.5 * v * g + (e.rnd() - 0.5) * 0.06)), (e.rnd() - 0.5) * 0.02), { gloss: 0.8, shadow: 0.3, ...o, w });
    }
  }
};

/** Steam off something that has been kept hot: a slow double bend, fattest in the middle, worked small so that it runs smooth. */
const wisp = (e: Emb, x: number, y: number, h: number, sway: number, w = 3.6): void => {
  const p: S.Shape = [];
  for (let i = 0; i <= 26; i++) { const u = i / 26; p.push(x + Math.sin(u * 2.2 * Math.PI) * sway * (0.6 + 0.55 * u), y - u * h); }
  ink(e, p.map((v, i) => v + (i & 1 ? 1 : 1.7)), 0x9a93a6, { w: w * 0.8, even: 0.2, shadow: 0, len: 9 });
  ink(e, p, C.milk, { w, even: 0.2, shadow: 0.1, gloss: 0.7, len: 6.4 });
};

/** What a tap does in January. Hangs from (x,y). */
const icicle = (e: Emb, x: number, y: number, wd: number, l: number): void => {
  const a = wd / 2, p = [...S.curve(S.pts(x - a, y, x - a * 0.7, y + l * 0.35, x - a * 0.2, y + l * 0.72, x + 0.4, y + l)), ...S.curve(S.pts(x + 1, y + l, x + a * 0.55, y + l * 0.6, x + a * 0.6, y + l * 0.3, x + a, y))];
  e.satin(p, (px, _y, r) => mix(0xf1efe4, 0x7893a5, clamp01(0.4 + (px - x) / wd + (r - 0.5) * 0.3)), 1.571, { w: 1.9, len: 22, gloss: 1, shadow: 1 });
  ink(e, S.curve(S.pts(x - a * 0.98, y + 1, x - a * 0.7, y + l * 0.35, x - a * 0.2, y + l * 0.72, x + 0.2, y + l)), 0x86a0b0, { w: 1.3, even: 0.6, shadow: 0 });
  ink(e, S.curve(S.pts(x + 0.8, y + l, x + a * 0.55, y + l * 0.6, x + a * 0.6, y + l * 0.3, x + a, y)), 0x4d6177, { w: 2.1, even: 0.6, shadow: 0 });
};

/** Dressed for Act Two, and much good may it do them. Something else that went missing is behind there too. */
const pipes: Recipe = (e) => {
  const X = -32, Y = 32, R = 9, cu = metal('copper'), brass = metal('brass'), crease: Rgb = 0xc9b38e, plum: Rgb = 0x7a4366;
  // brick-red wool, for the plumber to find
  for (const p of [S.pts(26, Y - 2, 17, Y - 12, 13, Y - 22, 17, Y - 26, 22, Y - 21, 30, Y - 10), S.pts(24, Y, 23, Y - 18, 24, Y - 29, 31, Y - 34, 38, Y - 29, 40, Y - 17, 39, Y)]) {
    const b = S.blob(p, 5);
    e.fabric(b, { color: 0x9c4a40, weave: Weave.Knit, pitch: 1.4, puff: 7, shadow: 0.9 });
    turn(e, b, 0x74342f, { depth: 5, w: 1.8 });
  }
  // the pipe, bare
  pipe(e, [...S.pts(X, -89, X, Y - 15), ...S.arc(X + 15, Y - 15, 15, 15, Math.PI, Math.PI / 2, 8), 46, Y], R, cu, { w: 2.3, len: 22, shadow: 0.5 });
  tube(e, S.rect(X - 12.5, -84, 25, 10), cu, { shadow: 0.7 });
  // the tap
  tube(e, S.rect(42, Y - 12.5, 9, 25), brass, { axis: 0, w: 2, shadow: 0.7 });
  pipe(e, S.curve(S.pts(51, Y, 66, Y, 75, Y + 2, 79, Y + 10, 79, Y + 23), 8), 8, brass, { w: 2, len: 9 });
  tube(e, S.rect(69.6, Y + 21, 19, 6), brass, { w: 2, shadow: 0.7 });
  tube(e, S.pts(54, Y - 7, 55, Y - 25, 66, Y - 25, 67, Y - 7), brass, { w: 2 });
  tube(e, S.rect(51, Y - 16, 19, 6.6), brass, { w: 2, shadow: 0.7 });
  pipe(e, S.pts(43, Y - 29, 78, Y - 31), 3.8, brass, { w: 2, shadow: 0.7 });
  for (const [x, y, r] of [[42, Y - 29, 5.4], [79, Y - 31, 5.4], [60.4, Y - 30.4, 5.8]] as const) e.bead(x, y, r, 0xd2a04c);
  icicle(e, 79, Y + 26, 17, 32);
  icicle(e, 33.6, Y + 7, 11, 36);
  icicle(e, 23, Y + 7, 8.4, 19);
  // a chorus blouse
  const linen = (p: S.Shape, puff = 13): void => {
    e.fabric(p, { color: C.cream, weave: Weave.Linen, pitch: 1.5, puff, lift: 0.9, shadow: 0.95 });
    turn(e, p, crease, { depth: 13, w: 2.2, spacing: 2.9 });
  };
  linen(S.blob(S.pts(X - 16, -68, X - 26, -56, X - 26, -36, X + 26, -36, X + 26, -56, X + 16, -68, X, -63), 4));
  for (const [p, cuff, gather] of [
    [S.pts(X - 19, -66, X - 36, -68, X - 50, -55, X - 55, -36, X - 50, -20, X - 36, -19, X - 27, -34, X - 20, -47), S.pts(X - 54, -19, X - 44, -16.6, X - 33, -18), [[X - 48, -23, X - 47, -44], [X - 42, -22, X - 38, -50], [X - 37, -23, X - 32, -42]]],
    [S.pts(X + 19, -66, X + 34, -64, X + 45, -48, X + 47, -28, X + 42, -13, X + 30, -13, X + 23, -30, X + 20, -47), S.pts(X + 28, -12, X + 37, -10.6, X + 46, -13), [[X + 40, -17, X + 40, -38], [X + 34, -16, X + 31, -42]]],
  ] as const) {
    linen(S.blob([...p], 5));
    for (const [x0, y0, x1, y1] of gather) ink(e, S.pts(x0, y0, (x0 + x1) / 2 + 1, (y0 + y1) / 2, x1, y1), crease, { w: 1.9, even: 0.2, shadow: 0 });
    // the frill, and the ribbon that draws it in
    for (const q of S.resample([...cuff], 2.2)) e.line(q.x, q.y, q.x + (q.x - cuff[2]!) * 0.22, q.y + 7.6 + e.rnd(), shade(C.milk, -e.rnd() * 0.07), { w: 2.1, shadow: 0.5 });
    ink(e, S.curve([...cuff]), plum, { w: 2.6, even: 0.9, shadow: 0.4 });
  }
  // a bodice, laced as tight as a pipe will go
  const half = (s: number): S.Shape => S.curve(S.pts(X + s * 15, -69, X + s * 12, -56, X, -48));
  const right = [...S.curve(S.pts(X + 23, -68, X + 27, -52, X + 23, -34, X + 17, -18)), ...S.curve(S.pts(X + 24, -10, X + 29, 1, X + 15, 5, X, 6))], flip = (p: S.Shape): S.Shape => S.mirrorX(p, X);
  const bodice = [...half(1).reduce<S.Shape>((a, _v, i, h) => (i & 1 ? a : [h[i]!, h[i + 1]!, ...a]), []), ...right, ...flip(right), ...half(-1)];
  e.fabric(bodice, { color: plum, weave: Weave.Velvet, puff: 12, lift: 0.9, shadow: 1, pitch: 1.3 });
  turn(e, bodice, shade(plum, -0.1), { depth: 13, w: 2.2 });
  turn(e, bodice, shade(plum, 0.1), { depth: 8, w: 2, toward: LIT, wrap: 0.3 });
  e.satin(S.pts(X - 5, -47, X + 5, -47, X + 4, -17, X - 4, -17), (_x, _y, r) => shade(C.cream, -0.03 - r * 0.06), 0, { w: 2.1, shadow: 0.1 });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) e.line(X - s * 7.6, -45 + i * 6, X + s * 7.6, -39.6 + i * 6, C.butter, { w: 2, shadow: 0.7 });
  for (const s of [-1, 1]) {
    ink(e, S.curve(S.pts(X, -15, X + s * 8, -22, X + s * 14, -16, X + s * 7, -12, X, -15)), C.butter, { w: 2, even: 0.9 });
    ink(e, S.curve(S.pts(X, -15, X + s * 4, -8, X + s * 6, 0)), C.butter, { w: 2, even: 0.8 });
  }
  e.run(S.curve(S.pts(X - 28, -1, X - 15, 2.4, X, 3.4, X + 15, 2.4, X + 28, -1)), C.butter, { w: 1.9, len: 4.4, gap: 3 });
  // one striped stocking: an elbow is only a heel
  const leg = [...S.pts(X, 9, X, Y - 13), ...S.arc(X + 14, Y - 14, 14, 14, Math.PI, Math.PI / 2, 10), 12, Y], stripe = (d: number, r: number): Rgb => shade(Math.floor(d / 6.4) % 2 ? C.cream : 0x38496f, (r - 0.5) * 0.05);
  rungs(e, leg, (t) => 25.6 - 2 * t, stripe, { w: 2.3, round: 0.06, shadow: 0.7 });
  const heel = S.blob(S.pts(X - 12.6, Y - 12, X - 16, Y + 2, X - 10, Y + 14, X + 6, Y + 15.4, X + 13, Y + 12, X + 1, Y + 7, X - 6, Y - 1), 5);
  felt(e, heel, C.honey, { puff: 6, shadow: 0.6 });
  hatch(e, heel, 0x9c6a2a, 0.75, 4, { w: 1.4, len: 9, jitter: 0.2 });
  hatch(e, heel, C.butter, -0.8, 4, { w: 1.4, len: 6, jitter: 0.2 });
  icicle(e, 1, Y + 11, 8.4, 20);
  icicle(e, -9, Y + 11.6, 10.4, 34);
  // Nell's writing
  put(e, { x: 50, y: -60, rot: 0.15 }, () => {
    tag(e, 74, 36);
    hand(e, 'PEASANT', 7, -2.4, 10, C.ink, { align: 'center', w: 1.8 });
    hand(e, 'ACT 2', 7, 12, 10, C.ink, { align: 'center', w: 1.8 });
  });
};

/** A shape with a bite out of it, taken from (cx,cy): what is left, and the edge the teeth made. */
const bitten = (p: S.Shape, cx: number, cy: number, r: number, teeth: number): { rest: S.Shape; bite: S.Shape } => {
  const q = S.resample(p, 2, true), n = q.length, out = q.map((v) => Math.hypot(v.x - cx, v.y - cy) > r), rest: S.Shape = [], bite: S.Shape = [];
  let s = 0;
  while (s < n && !(out[s] && !out[(s - 1 + n) % n])) s++;
  for (let k = 0; k < n && out[(s + k) % n]; k++) rest.push(q[(s + k) % n]!.x, q[(s + k) % n]!.y);
  const a0 = Math.atan2(rest[rest.length - 1]! - cy, rest[rest.length - 2]! - cx);
  let a1 = Math.atan2(rest[1]! - cy, rest[0]! - cx);
  while (a1 < a0) a1 += TAU;
  // round by way of the apple, not the air
  if (!pointInPolygon(cx + Math.cos((a0 + a1) / 2) * r, cy + Math.sin((a0 + a1) / 2) * r, p)) a1 -= TAU;
  for (let i = 0; i <= 40; i++) {
    const u = i / 40, a = lerp(a0, a1, u), d = r + 2.6 * Math.abs(Math.sin(u * teeth * Math.PI));
    bite.push(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  }
  return { rest: [...rest, ...bite], bite };
};

/** Something soft, for the invalid. The invalid has been at the apples. */
const soup: Recipe = (e) => {
  const carrot: Rgb = 0xd98a3a, X = -15, st = metal('steel');
  seat(e, 0, 78, 164, 0x5b5468, { h: 8 });
  put(e, { x: X, y: 69 }, () => plate(e, 74, 16));
  put(e, { x: X, y: 67 }, () => bowl(e, 126, 60, { full: carrot }));
  hoop(e, X, 70.6, 74, 16, 3.6, rounded(0xefe8d8, 0.9), 'front', { w: 2.3 });
  // cream, stirred in by somebody with something on her mind
  ink(e, S.curve(S.pts(X - 38, 6, X - 16, 0.6, X + 9, 4, X + 2, 11.4, X - 22, 11, X - 25, 5.6, X - 6, 4.6, X - 4, 8)), 0xf9e8c2, { w: 2.8, even: 0.4, shadow: 0 });
  const shank = S.curve(S.pts(X + 28, 10, X + 38, -16, X + 51, -46, X + 61, -70));
  ink(e, S.pts(X + 27, 12, X + 34, 9), 0xa9632a, { w: 3, even: 0.9, shadow: 0 });
  rungs(e, shank, (t) => 4.6 + 7.6 * smoothstep(0.5, 0.95, t) * (t > 0.97 ? 0.7 : 1), (d, r) => st(0.36 + (r - 0.5) * 0.12 + 0.1 * Math.sin(d / 9)), { w: 2, round: 0.12, gloss: 1, shadow: 0.7 });
  wisp(e, X - 41, -11, 58, 5.4);
  wisp(e, X - 20, -13, 74, -6.4, 4);
  wisp(e, X + 2, -11, 52, 5.2);
  // an apple, got at
  put(e, { x: 60, y: 49, rot: 0.14, s: 1.08 }, () => {
    const skin = S.blob(S.pts(0, -20, 11, -26, 25, -19, 29, 0, 21, 20, 8, 27, 0, 24, -8, 27, -21, 20, -29, 0, -25, -19, -11, -26), 6), { rest, bite } = bitten(skin, 34, -9, 19, 4);
    ink(e, S.curve(S.pts(0, -17, 1, -26, 5, -34)), C.bark, { w: 3.2, even: 0.9 });
    foliage(e, 3, -28, 20, 11, -0.5, { c: C.leaf });
    felt(e, rest, 0x9aa94b, { puff: 16, lift: 1, shadow: 1 });
    e.satin(rest, (x, y, r) => shade(mix(0xa9b552, 0xc9713f, clamp01(0.62 - Math.hypot(x + 20, y - 4) / 34 + (r - 0.5) * 0.35)), 0.09 - 0.2 * clamp01(Math.hypot(x + 9, y + 11) / 44) + (r - 0.5) * 0.04), 1.571, { w: 2.2, len: 26, gloss: 0.9, shadow: 0.1 });
    ink(e, S.curve(S.pts(-9, -21, 0, -17, 9, -21)), 0x5f6b2c, { w: 2, shadow: 0 });
    // every tooth accounted for
    for (const p of S.resample(bite, 1.5)) {
      const a = Math.atan2(p.y + 9, p.x - 34), l = 8 + e.rnd() * 1.4;
      e.line(p.x, p.y, p.x + Math.cos(a) * l, p.y + Math.sin(a) * l, shade(0xfbf0d2, -e.rnd() * 0.07), { w: 1.8, shadow: 0.1, gloss: 0.3 });
    }
    ink(e, bite, 0xc9b27a, { w: 1.7, even: 0.9, shadow: 0.2 });
  });
};

/** It was standing perfectly still, and then somebody brought a hand down on the table. */
const salt: Recipe = (e) => {
  const tilt = 0.4, st = metal('steel'), white: Rgb = 0xf6f1e4;
  seat(e, 16, 84, 76, 0x5b5468, { h: 6, n: 3 });
  // her hand, thimble and all
  put(e, { x: -51, y: 63, s: 1.22, flip: true, rot: 0.05 }, () => fingers(e, { thimble: 1, reach: 21, cuff: 0x5d7a55 }));
  // and the thumb, flung up by the bang
  const skin: Rgb = 0xdba888, thumb = S.curve(S.pts(-65, 53, -61, 44, -54, 36.4, -47, 31));
  e.satinPath(thumb, (t) => 12.6 - t * 3, (x, _y, r) => shade(skin, 0.02 - (x + 58) * 0.004 + (r - 0.5) * 0.05), { w: 2, slant: 0.3, shadow: 0.5 });
  e.satin(S.ellipse(-46.6, 30.6, 5, 4.4, -0.8, 14), dyed(shade(skin, 0.03), 0.05), 0.8, { w: 1.9, shadow: 0.3 });
  e.satin(S.ellipse(-46.4, 29.4, 3.3, 2.5, -0.8, 12), 0xf3d6c2, -0.7, { w: 1.6, gloss: 1, shadow: 0 });
  put(e, { x: 4, y: 62, rot: tilt, s: 1.1 }, () => {
    const body = [...S.curve(S.pts(-30, -3, -29, -20, -23, -68)), 23, -68, ...S.curve(S.pts(29, -20, 30, -3, 24, 1, 0, 2.6, -24, 1))];
    e.fabric(body, { color: 0x9fb6b3, weave: Weave.Silk, puff: 12, lift: 0.9, gloss: 1, shadow: 1, pitch: 2.4 });
    // what is left in it has gone to one side
    const heap = S.pts(-26, -3, -27, -18, -25.6, -26, 25, -50, 28, -20, 26, -3, 0, -0.6);
    e.satin(heap, (x, y, r) => shade(white, -0.05 * clamp01((x + 10) / 40) - 0.04 * clamp01((y + 26) / 26) - r * 0.05), -tilt, { w: 2.3, len: 13, gloss: 0.15, shadow: 0.2, jitter: 0.5 });
    ink(e, S.pts(-25.6, -26, 0, -38.4, 25, -50), 0xa9a59c, { w: 2.4, even: 0.8, shadow: 0 });
    // the glass in front of it: a dark side, a couple of facets, a rim
    for (const [k, c] of [[2.4, 0x5f8186], [4.8, 0x86a5a6], [7.2, 0xa9c1be]] as const) ink(e, S.curve(S.pts(23 - k, -66, 29 - k, -20, 29.4 - k, -4)), c, { w: 2.5, even: 0.9, shadow: 0, gloss: 1, len: 12 });
    ink(e, S.curve(S.pts(-25, -1.6, 0, 0.2, 24, -1.6)), 0x86a5a6, { w: 2.4, even: 0.9, shadow: 0, gloss: 1 });
    for (const x of [-12, 9]) ink(e, S.curve(S.pts(x * 0.8, -66, x, -30, x * 1.14, 0)), 0x8fabaa, { w: 1.9, even: 0.6, shadow: 0, gloss: 1 });
    ink(e, body, 0x44606a, { closed: true, w: 2.2, even: 0.6 });
    // the cap
    tube(e, S.rect(-26, -80, 52, 14, 3), st, { w: 2.1, shadow: 0.8 });
    tube(e, S.arc(0, -79, 24.6, 25, Math.PI, TAU, 18), st, { w: 2.2, len: 40, shadow: 0.6 });
    ink(e, S.arc(0, -79, 24.6, 3, Math.PI, 0, 12), 0x5a6475, { w: 1.8, even: 0.9, shadow: 0 });
    for (const [x, y] of [[0, -98], [-9, -92], [9, -92], [-4, -86], [6, -86]] as const) e.knot(x, y, 2.3, 0x33303c, { shadow: 0, gloss: 0 });
    letter(e, FONT, 'S', -1, -13, { size: 46, color: dyed(C.delft), align: 'center', angle: 0, w: 2, outline: 0x2f4f7c, outlineW: 1.6 });
    e.satinPath(S.pts(-19.4, -62, -24.6, -14), 3.6, 0xffffff, { w: 1.6, slant: 2, shadow: 0, gloss: 1 });
  });
  // the table jumping
  for (const [x0, y0, x1, y1] of [[-32, 25, -26.5, 12], [-44, 19.4, -44.4, 4.6], [-56.4, 24, -63.4, 12.4]] as const) ink(e, S.pts(x0, y0, x1, y1), C.ink, { w: 3, even: 0.5 });
  // and the salt, everywhere, one grain at a time
  const grains: [number, number][] = [];
  for (let i = 0; i < 900 && grains.length < 92; i++) {
    const a = -1.17 + (e.rnd() + e.rnd() - 1) * 1.75, u = e.rnd() ** 0.75, v = 3 + u * 60, x = 46 + Math.cos(a) * v, y = -45 + Math.sin(a) * v + u * u * 30 * smoothstep(-1.2, -0.1, a);
    // not one on top of another, and none back in through the glass
    if (x > 88 || y < -88 || (x < 70 && y > -47 + (x - 46) * 0.5) || grains.some(([p, q]) => Math.hypot(p - x, q - y) < 3.6 + u * 3)) continue;
    grains.push([x, y]);
    e.bead(x, y, 1.6 + e.rnd() * 1.1, white, { shadow: 0.9 });
  }
};

/** Next door's set, with its ears to the wall. A tune, then nothing at all, and then as loud as it would go. */
const television: Recipe = (e) => {
  put(e, { x: -19.7, y: -5.5, s: 0.93 }, () => {
    const teak: Rgb = 0x9a5c38, X0 = -58, X1 = 62, Y0 = -34, Y1 = 50, chrome = metal('steel'), brass = metal('brass');
    for (const [a, b] of [[-44, -52], [48, 57]] as const) e.satinPath(S.pts(a, Y1 - 2, b, 82), (t) => 8.4 - t * 3, dyed(0x6d4129, 0.08), { w: 2.2, shadow: 0.7, slant: 0.1 });
    for (const p of [S.pts(4, -38, -24, -88), S.pts(7, -38, -62, -74)]) {
      ink(e, p, (_x, y) => chrome(0.35 + (y + 90) / 160), { w: 3.2, even: 1, gloss: 1, shadow: 0.8 });
      e.bead(p[2]!, p[3]!, 4, 0xc3c9cf);
    }
    tube(e, S.arc(6, -33, 15, 10, Math.PI, TAU, 14), rounded(0x4b4552), { w: 2.1, shadow: 0.7 });
    // the cabinet
    const box = S.rect(X0, Y0, X1 - X0, Y1 - Y0, 8), mask = S.rect(-51, -27, 80, 70, 12), pane = S.rect(-46, -22, 70, 60, 15), cloth = S.rect(35, -27, 21, 70, 4);
    felt(e, box, teak, { puff: 9, shadow: 1 });
    e.satin([box, S.offset(mask, -2), S.offset(cloth, -1)], (x, y, r) => shade(teak, 0.07 - (y - Y0) * 0.0014 + 0.035 * Math.sin(y * 0.9 + Math.sin(x * 0.05) * 2.4) + (r - 0.5) * 0.05), 0, { w: 2.6, len: 38, gloss: 0.8, shadow: 0.1 });
    ink(e, box, 0x4d2c1d, { closed: true, w: 2.2, even: 0.5 });
    e.fabric(mask, { color: 0x35303c, weave: Weave.Felt, puff: 6, lift: -0.6, shadow: 0.2 });
    // knobs and cloth
    e.fabric(cloth, { color: 0xd8c49a, weave: Weave.Burlap, pitch: 1.6, puff: 3, shadow: 0.5 });
    for (const [y, k] of [[-15, -2], [4, 5]] as const) {
      felt(e, S.ellipse(45.5, y, 7.6, 7.6, 0, 18), 0x47333a, { puff: 5, shadow: 1 });
      e.satin(S.ellipse(45.5, y, 4.7, 4.7, 0, 14), (x, _y, q) => brass(clamp01((x - 40) / 11 + (q - 0.5) * 0.1)), 0.4, { w: 1.6, gloss: 1 });
      e.line(45.5, y, 45.5 + k, y - 5, 0x2a2026, { w: 2, shadow: 0 });
    }
    for (let y = 18; y < 40; y += 4.8) e.line(39, y, 52, y, 0x7d5a40, { w: 2.2, shadow: 0 });
    // a lady in sequins, giving it everything
    e.satin(pane, (x, _y, r) => shade(0x7b4a72, 0.07 * Math.cos(x * 0.62) - 0.05 + (r - 0.5) * 0.05), 1.571, { w: 2.5, len: 34, gloss: 0.7, shadow: 0.1 });
    put(e, { x: -12, y: 9 }, () => {
      const flesh: Rgb = 0xecc0a0;
      e.satin(S.blob(S.pts(-15, -8, -14, -22, 0, -30, 14, -22, 15, -8, 9, 1, -9, 1), 5), (_x, y, r) => shade(0xd7a04c, (y + 30) * -0.005 + (r - 0.5) * 0.1), 1.2, { w: 2, len: 12, shadow: 0.5 });
      for (const [s, hx, hy] of [[-1, -26, -6], [1, 26, -11]] as const) {
        e.satinPath(S.curve(S.pts(s * 9, 11, s * 19, 8, hx, hy + 2)), 5.4, dyed(flesh), { w: 1.8, shadow: 0.5 });
        e.satin(S.ellipse(hx, hy, 4, 4.6, 0, 12), dyed(flesh), 0.5, { w: 1.7, shadow: 0.4 });
      }
      const gown = S.blob(S.pts(-13, 6, -6, 8, 0, 11, 6, 8, 13, 6, 12, 18, 17, 28, 0, 29, -17, 28, -12, 18), 4);
      e.satin(S.pts(-3.6, -1, 3.6, -1, 5, 10, -5, 10), shade(flesh, -0.07), 1.571, { w: 1.8 });
      e.satin(gown, dyed(0x3f7f86, 0.1), 0.2, { w: 2, shadow: 0.5 });
      for (let i = 0; i < 11; i++) e.sequin(-10 + (i % 4) * 6.6 + (Math.floor(i / 4) % 2) * 2, 14 + Math.floor(i / 4) * 5.6, 2.3, 0xbfe0d8);
      e.satin(S.ellipse(0, -9, 9, 10.6, 0, 20), (x, _y, r) => shade(flesh, -x * 0.004 + (r - 0.5) * 0.04), 1.571, { w: 1.9, shadow: 0.4 });
      for (const s of [-1, 1]) ink(e, S.curve(S.pts(s * 2.2, -11.4, s * 4.6, -13, s * 7, -11)), 0x3b2a30, { w: 1.6, even: 0.9, shadow: 0 });
      e.satin(S.ellipse(0, -3.4, 3.6, 4.6, 0, 14), 0x6d2f38, 0, { w: 1.6, shadow: 0 });
    });
    ink(e, S.curve(S.pts(-42, 10, -41, -12, -30, -18, -8, -19)), 0xe9dfe6, { w: 2.6, even: 0.2, shadow: 0, gloss: 1 });
    ink(e, pane, 0x1f1b26, { closed: true, w: 2, even: 0.9 });
  });
  // what could be heard of it, from here
  const heard = (p: S.Shape, w0: number, w1: number, step = 4.6): void => {
    const q = S.resample(p, step), k = Math.ceil(q.length / 6);
    for (let j = 0; j < k; j++) {
      const part = q.slice(j * 6, j * 6 + 7);
      if (part.length > 1) e.back(part.flatMap((v) => [v.x + 1.5, v.y + 1.6]), 0x6a3a2c, { w: w0 + 0.3, len: step < 3 ? 5.4 : 13, shadow: 0, gloss: 0.1 });
      for (let i = 0; i < 6 && j * 6 + i < q.length - 1; i++) { const c = q[j * 6 + i]!, d = q[Math.min(q.length - 1, j * 6 + i + 2)]!; e.line(c.x, c.y, d.x, d.y, shade(C.coral, (e.rnd() - 0.5) * 0.06), { w: lerp(w0, w1, clamp01((j * 6 + i) / 24)), shadow: 0.5, gloss: 0.5 }); }
    }
  };
  const low: S.Shape = [];
  for (let x = -90; x < 42; x += 0.8) low.push(x, 81 - 6.6 * smoothstep(-91, -86, x) * smoothstep(-26, -50, x) * Math.sin((x + 90) * 0.42));
  heard(low, 2.6, 2.6, 2.7);
  heard(S.pts(41, 81, 47, 88, 53, 34, 59, 89, 66, -34, 73, 89, 80, -72, 84.8, 88, 87.8, 20), 2.8, 3.9);
};

/** Nobody is speaking to anybody. It has been over a low light since seven. */
const supper: Recipe = (e) => {
  const X = -22, iron = metal('iron'), navy = rounded(0x3a5480, 0.9);
  seat(e, -10, 82, 150, 0x5b5468, { h: 6, n: 3 });
  // the gas, turned right down
  e.satinPath(S.pts(X - 40, 83, X + 40, 83), 5, (_x, _y, r) => shade(0x3b3843, (r - 0.5) * 0.08), { w: 2.2, slant: 0 });
  for (const s of [-1, 1]) e.satinPath(S.pts(X + s * 36, 83, X + s * 39, 71), 5, dyed(0x3b3843, 0.08), { w: 2 });
  for (let i = 0; i < 7; i++) e.satin(S.leaf(X - 24 + i * 8, 81.4, 9 + (i % 2) * 2.4, 6, -1.571, 0.36), (_x, y, r) => mix(0xd9792a, 0xf1c25c, clamp01((81 - y) / 9 + (r - 0.5) * 0.3)), 1.5, { w: 1.7, gloss: 0.8 });
  // the pan
  const T = 27, body = [...S.arc(X, T, 47, 9, Math.PI, 0, 22), ...S.curve(S.pts(X + 47, T, X + 47, 60, X + 41, 69)), ...S.arc(X, 69, 41, 5, 0, Math.PI, 14), ...S.curve(S.pts(X - 41, 69, X - 47, 60, X - 47, T))];
  rungs(e, S.curve(S.pts(X + 45, 37, X + 66, 31, X + 107, 22)), (t) => 8 + 3.6 * Math.sin(t * 3), (_d, r) => iron(0.42 + (r - 0.5) * 0.14), { w: 2.3, round: 0.1, gloss: 0.9, shadow: 0.8 });
  felt(e, body, 0x3a5480, { puff: 14, shadow: 1 });
  tube(e, body, navy, { w: 2.6, len: 34 });
  for (let i = 0; i < 25; i++) { const x = X + (hash1(i * 7 + 3) - 0.5) * 84, y = 41 + hash1(i * 13 + 5) * 29; e.line(x, y, x + 1 + e.rnd() * 1.8, y + (e.rnd() - 0.5) * 1.8, 0xdfe5e4, { w: 1.7, shadow: 0 }); }
  hoop(e, X, T, 48.6, 9.4, 5, rounded(0x2c4166, 1), 'front', { w: 2.5 });
  // the supper: two sausages and some peas, and she can come down and get it herself
  put(e, { x: X, y: 18, rot: 0.012 }, () => {
    plate(e, 67, 14);
    hoop(e, 0, 1.4, 67, 14, 3.4, rounded(0xefe8d8, 0.9), 'front', { w: 2.8 });
  });
  for (const [dx, dy, a, c] of [[-47, 3, 0.34, 0xa05a35], [-45, 14, -0.04, 0xb46c42]] as const) put(e, { x: X + dx, y: dy, rot: a }, () => {
    const h = 8.6, link = [...S.arc(-8, 0, 9.6, h, Math.PI * 0.5, Math.PI * 1.5, 12), 20, -h, 20, h];
    e.satin(S.pts(-17, -2.6, -22, -4.4, -21, 0, -22.6, 3.4, -17, 2.4), dyed(shade(c, -0.06)), 1.4, { w: 1.7, shadow: 0.6 });
    felt(e, link, c, { puff: 9, lift: 1.1, shadow: 1 });
    e.satin(link, (_x, y, r) => shade(c, 0.1 - 0.24 * clamp01((y + h * 0.7) / (h * 1.7)) ** 1.3 + (r - 0.5) * 0.03), 0, { w: 2, len: 36, gloss: 1, shadow: 0.1, jitter: 0.1 });
    ink(e, S.curve(S.pts(-13, -3.6, -4, -5, 12, -5)), 0xf0c8a0, { w: 2.2, even: 0.3, gloss: 1, shadow: 0 });
    ink(e, S.curve(S.pts(-7, 0, -2, 1.4, 4, 1)), 0xe0a478, { w: 2.6, even: 0.4, shadow: 0 });
  });
  put(e, { x: X + 7, y: 14, rot: 0.1 }, () => bowl(e, 98, 48, { over: true }));
  for (const [x, y] of [[-30, 23], [-22, 25.6], [-37, 25], [-14, 24], [-29, 28.6], [-6, 26]] as const) e.knot(x - 10, y, 3.5, dyed(0x86a24a, 0.1));
  wisp(e, X - 53, -13, 44, 4.6, 3.4);
  wisp(e, X - 39, -10, 62, -5.4);
  wisp(e, X + 13, -44, 42, 4.8, 3.4);
  // both hands straight up
  put(e, { x: 63, y: 60, rot: 0.05, s: 1.06 }, () => {
    for (const s of [-1, 1]) {
      const bell = S.xf(S.arc(0, 0, 9, 8, Math.PI, TAU, 12), { x: s * 11.4, y: -17, rot: s * 0.56 });
      e.satinPath(S.pts(s * 11, 15, s * 16, 24), 4.6, dyed(0x8a6a3a), { w: 1.9 });
      felt(e, bell, 0xd2a34c, { puff: 6, shadow: 0.9 });
      turn(e, bell, 0x8f6630, { depth: 6, w: 1.6 });
    }
    e.satinPath(S.ellipse(0, 0, 20, 20, 0, 40), 5.4, (x, y) => metal('brass')(clamp01(0.42 + (x * 0.6 + y * 0.8) / 44)), { w: 1.9, closed: true, gloss: 1, shadow: 1 });
    felt(e, S.ellipse(0, 0, 18, 18, 0, 30), C.milk, { puff: 2, shadow: 0 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, k = i % 3 ? 14.6 : 12.6; e.line(Math.cos(a) * k, Math.sin(a) * k, Math.cos(a) * 16.4, Math.sin(a) * 16.4, C.ink, { w: i % 3 ? 1.3 : 2, shadow: 0 }); }
    e.line(0.2, 3, 0, -13.4, C.ink, { w: 2.2, shadow: 0.4 });
    e.line(-0.4, 2, -0.6, -9, C.ink, { w: 3.2, shadow: 0.4 });
    e.knot(0, 0, 2.4, C.ink);
  });
};
/** It belonged to whichever character was leaving. Real leaving is heavier. */
const suitcase: Recipe = (e) => put(e, { rot: -0.035, x: 0.5, y: 6 }, () => {
  const hide: Rgb = 0x9a6038, dark: Rgb = 0x5f3a26, brass = metal('brass');
  seat(e, 2, 76, 164, 0x5b5468, { h: 8 });
  // the side with the catches on it, and something that did not want to be packed
  const frock = S.blob(S.pts(-46, -30, -47, -46, -40, -60, -48, -66, -58, -61, -68, -68, -77, -59, -88, -58, -80, -44, -66, -30), 5);
  e.fabric(frock, { color: 0xe7c3b4, print: Print.Dots, color2: 0xfaf0e0, scale: 9, puff: 6, lift: 0.9, shadow: 1, pitch: 1.3 });
  for (const p of [S.pts(-55, -32, -56, -46, -50, -58), S.pts(-59, -32, -66, -46, -67, -61), S.pts(-63, -32, -74, -44, -80, -52)]) ink(e, S.curve(p), 0xb77f70, { w: 2.4, even: 0.3, shadow: 0 });
  e.satinPath(S.curve(S.pts(-40, -60, -48, -66, -58, -61, -68, -68, -77, -59, -88, -58)), 5, dyed(C.milk, 0.05), { w: 1.9, shadow: 0.6 });
  const top = S.pts(-79, -22, -66, -42, 66, -42, 79, -22);
  felt(e, top, shade(hide, 0.05), { puff: 5, shadow: 1 });
  e.satin(top, (x, y, r) => shade(hide, 0.1 + (y + 32) * -0.003 - x * 0.0004 + (r - 0.5) * 0.05), 0, { w: 2.5, len: 40, gloss: 0.7, shadow: 0.1 });
  ink(e, S.pts(-72, -32, 72, -32), 0x4a2c1e, { w: 2.2, even: 0.9, shadow: 0 });
  // the front
  const face = S.rect(-80, -23, 160, 98, 7);
  e.fabric(face, { color: hide, weave: Weave.Leather, pitch: 1.5, puff: 9, lift: 0.8, shadow: 1, gloss: 0.4 });
  turn(e, face, shade(hide, -0.07), { depth: 15, w: 2.6, spacing: 2.4 });
  turn(e, face, shade(hide, 0.07), { depth: 9, w: 2.5, spacing: 2.6, toward: LIT, wrap: 0.1 });
  // corners, rubbed
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const cx = sx * 80, cy = 26 + sy * 49, cap = S.pts(cx, cy, cx - sx * 23, cy, cx - sx * 19, cy - sy * 10, cx - sx * 9, cy - sy * 20, cx, cy - sy * 23);
    felt(e, cap, dark, { puff: 4, shadow: 0.8 });
    e.satin(cap, (x, y, r) => shade(dark, 0.09 - Math.hypot(x + 80, y + 23) * 0.0008 + (r - 0.5) * 0.07), sx * sy * 0.78, { w: 2.1, gloss: 0.8, shadow: 0.2 });
    e.bead(cx - sx * 7, cy - sy * 7, 2.6, 0xd8ab58);
  }
  e.run(S.rect(-75, -18, 150, 88, 6), C.oat, { w: 1.7, len: 5, gap: 3.6, closed: true, shadow: 0.2 });
  // stencilled, by somebody with nine of these to do
  const size = (118 / measure(FONT, 'PROPS', 100)) * 100, base = 26 + size * 0.36;
  letter(e, FONT, 'PROPS', 0, base, { size, color: (x, y, r) => shade(mix(C.cream, hide, clamp01((Math.sin(x * 0.31 + y * 0.2) + Math.sin(y * 0.37 - x * 0.12) - 1.35) * 0.9)), (r - 0.5) * 0.07), align: 'center', angle: 0, w: 2.3, gloss: 0.3, shadow: 0.2 });
  for (const g of layout(FONT, 'PROPS', 0, base, size, 'center')) {
    const b = S.bounds(g.shapes.flat()), h = b.y1 - b.y0, bowl2 = g.ch === 'P' || g.ch === 'R', x = lerp(b.x0, b.x1, bowl2 ? 0.52 : 0.5);
    for (const [y, d] of bowl2 ? [[b.y0 + h * 0.12, 3.6], [b.y0 + h * 0.57, 4]] : [[b.y0 + h * 0.12, 3.6], [b.y1 - h * 0.12, 3.6]]) e.line(x, y! - d!, x, y! + d!, shade(hide, 0.01), { w: 2.7, shadow: 0, gloss: 0.1 });
  }
  // catches
  for (const x of [-45, 50]) {
    tube(e, S.rect(x - 8, -41, 16, 12, 2), brass, { w: 2, shadow: 0.9 });
    tube(e, S.rect(x - 5, -31, 10, 15, 3), brass, { w: 1.9, shadow: 0.9 });
    e.line(x, -27, x, -22, 0x4a3018, { w: 1.8, shadow: 0 });
  }
  // the handle: still on at one end
  for (const x of [-20, 25]) {
    tube(e, S.rect(x - 6, -39, 12, 8, 2), brass, { w: 1.9, shadow: 0.9 });
    e.satinPath(S.ellipse(x, -42, 5.2, 5.6, 0, 18), 2.8, (_x, y) => brass(clamp01((y + 50) / 14)), { w: 1.5, closed: true, gloss: 1, shadow: 0.6 });
  }
  const grip = S.curve(S.pts(25, -44, 29, -60, 18, -77, -2, -84, -22, -80), 8);
  rungs(e, grip, (t) => 7 + 6 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62), (_d, r) => mix(0x5a3524, 0x744630, r), { w: 2.3, round: 0.1, gloss: 0.8, shadow: 0.9 });
  e.run(grip, C.oat, { w: 1.6, len: 4, gap: 3, shadow: 0 });
  for (const [dx, dy, k] of [[-12, -5, 2], [-15, 1, -2], [-12, 7, 3], [-6, 10, 2]] as const) ink(e, S.curve(S.pts(-22, -80, -22 + dx * 0.5, -80 + dy * 0.5 + k, -22 + dx, -80 + dy)), C.oat, { w: 1.8, even: 0.6 });
});

/** The 6.14. The clock says 5.34, and it is nine minutes' walk. */
const train: Recipe = (e) => put(e, { x: -0.4, y: -0.6, s: 0.99 }, () => {
  const X = -30, green: Rgb = 0x2f5b4c, slab: Rgb = 0xcdbd9b, iron = metal('iron'), steel = metal('steel');
  // the track
  for (const [y, h, w] of [[66, 36, 4.4], [74, 43, 5.4], [84.6, 51, 6.6]] as const) e.satinPath(S.pts(X - h, y, X + h, y), w, dyed(0x6d5242, 0.1), { w: 2.4, slant: 0.1, shadow: 0.7 });
  for (const s of [-1, 1]) e.satinPath(S.pts(X + s * 23, 58, X + s * 39, 89), (t) => 3.4 + t * 2.6, (_x, _y, r) => steel(0.34 + r * 0.16), { w: 2, slant: 0.1, gloss: 1, shadow: 0.7 });
  // the platform
  const wall = S.pts(15, 41, 44, 88, 31, 88, 12, 60), top = S.pts(15, 41, 89, 41, 90, 88, 44, 88);
  e.satin(wall, (_x, y, r) => shade(0x7f7062, (y - 60) * 0.001 + (r - 0.5) * 0.08), 1.0, { w: 2.5, shadow: 0.8 });
  felt(e, top, slab, { puff: 4, shadow: 1 });
  e.satin(top, (_x, y, r) => shade(slab, (Math.abs(y - 63) < 1.2 ? -0.13 : 0.02) + (y - 60) * 0.001 + (r - 0.5) * 0.06), 0, { w: 2.7, len: 42, shadow: 0.1, gloss: 0.3 });
  for (const [x0, y0, x1, y1] of [[56, 42, 62, 62], [74, 42, 78, 62], [68, 65, 76, 88]] as const) e.line(x0, y0, x1, y1, shade(slab, -0.13), { w: 1.7, shadow: 0 });
  e.satinPath(S.pts(24, 42, 54, 88), (t) => 3.4 + t * 3.4, dyed(C.milk, 0.05), { w: 2.2, slant: 0.4, shadow: 0.3 });
  // the train
  e.fabric(S.pts(X - 34, 46, X + 34, 46, X + 30, 64, X - 30, 64), { color: 0x2b2832, weave: Weave.Felt, puff: 5, shadow: 0.9 });
  for (const s of [-1, 1]) e.satin(S.rect(X + s * 22 - 5, 48, 10, 15, 3), dyed(0x46434f, 0.1), 0, { w: 2.2 });
  const body = [...S.curve(S.pts(X - 41, 45, X - 43, 0, X - 42, -54, X - 34, -76, X, -87, X + 34, -76, X + 42, -54, X + 43, 0, X + 41, 45), 6)];
  felt(e, body, green, { puff: 16, shadow: 1 });
  tube(e, body, rounded(green, 0.75), { w: 2.8, len: 46, shadow: 0.1, gloss: 0.8 });
  const roof = [...S.curve(S.pts(X - 41.4, -58, X - 34, -76, X, -87, X + 34, -76, X + 41.4, -58), 6), ...S.curve(S.pts(X + 30, -64, X, -69, X - 30, -64), 5)];
  e.satin(roof, (x, _y, r) => shade(0xb7b3a8, 0.06 - (x - X + 20) * 0.0022 + (r - 0.5) * 0.05), 0, { w: 2.4, len: 34, shadow: 0.5 });
  // somebody up early, with a cap on and the heater going
  const shape: Rgb = 0x352f3f;
  for (const s of [-1, 1]) {
    const pane = s < 0 ? S.pts(X - 36, -41, X - 4, -43, X - 4, -11, X - 36, -9) : S.pts(X + 4, -43, X + 36, -41, X + 36, -9, X + 4, -11);
    e.satin(pane, (_x, y, r) => mix(0xf7dc92, 0xd9973f, clamp01((y + 40) / 40 + (r - 0.5) * 0.3)), 0, { w: 2.4, len: 30, gloss: 0.9, shadow: 0.1 });
    if (s > 0) {
      e.satin(S.blob(S.pts(X + 9, -10, X + 10, -17, X + 17, -21, X + 25, -21, X + 32, -17, X + 33, -10), 4), dyed(shape, 0.05), 1.571, { w: 2, shadow: 0.2 });
      e.satin(S.ellipse(X + 21, -25.4, 5.6, 6.2, 0, 16), dyed(shape, 0.05), 0, { w: 1.9, shadow: 0 });
      e.satin(S.pts(X + 14, -30, X + 16, -35, X + 26, -35, X + 28, -30, X + 28, -28, X + 11, -28), dyed(shape, 0.05), 0, { w: 1.9, shadow: 0 });
    }
    e.back(pane, C.cream, { w: 3, len: 8, closed: true, shadow: 0.5 });
  }
  // whiskers, headcode, lamps, buffers
  for (const [y, w] of [[2, 5.6], [11.6, 3.2]] as const) e.satinPath(S.curve(S.pts(X - 42, y - 6, X - 22, y, X, y + 15, X + 22, y, X + 42, y - 6)), w, dyed(C.butter), { w: 2.2, slant: 0.2, shadow: 0.3 });
  e.satin(S.rect(X - 22, -65, 44, 18, 2), dyed(0x2b2832, 0.04), 0, { w: 2.2, shadow: 0.5 });
  hand(e, '6.14', X, -50, 12.4, C.butter, { align: 'center', w: 2.3 });
  e.satin(S.rect(X - 45, 34, 90, 13, 2), (_x, y, r) => shade(C.madder, 0.05 - (y - 40) * 0.01 + (r - 0.5) * 0.05), 0, { w: 2.4, len: 34, shadow: 0.6 });
  for (const s of [-1, 1]) {
    const lx = X + s * 28, bx = X + s * 26;
    e.satin(S.ellipse(lx, 23, 5.8, 5.8, 0, 18), dyed(0xfbeec2, 0.04), 0.4, { w: 1.9, gloss: 1, shadow: 0.7 });
    e.satinPath(S.ellipse(lx, 23, 7.2, 7.2, 0, 24), 2.4, (x, y) => steel(clamp01(0.4 + (x - lx + y - 23) / 24)), { w: 1.7, closed: true, gloss: 1 });
    e.satin(S.ellipse(bx, 41, 8.6, 8.6, 0, 22), (x, y, r) => steel(clamp01(0.42 + (x - bx + y - 41) / 30 + (r - 0.5) * 0.08)), 0.5, { w: 2, gloss: 1, shadow: 1 });
    e.back(S.ellipse(bx, 41, 9, 9, 0, 22), 0x3a3743, { w: 1.7, len: 5, closed: true, shadow: 0 });
  }
  e.chain(S.pts(X, 41, X + 0.6, 60), (_x, y) => iron(clamp01(0.3 + (y - 40) / 60)), 7.6, { w: 2.2, shadow: 0.7 });
  // one passenger's worth of luggage
  seat(e, 73, 79, 36, 0x6b5a48, { h: 5, n: 2 });
  put(e, { x: 72, y: 68, rot: 0.03 }, () => {
    e.satin(S.rect(-16, -12, 32, 24, 2), (x, _y, r) => shade(0x9a6038, 0.02 - x * 0.004 + (r - 0.5) * 0.06), 0, { w: 2.2, shadow: 1 });
    e.back(S.rect(-16, -12, 32, 24, 2), 0x4f2f1e, { w: 2.1, len: 6, closed: true, shadow: 0.2 });
    for (const x of [-8, 8]) e.line(x, -12, x, -6, 0xd8ab58, { w: 3, gloss: 1 });
    e.satinPath(S.curve(S.pts(4, -13, 5, -20, -2, -22, -7, -19)), 3.2, dyed(0x4f2f1e), { w: 1.7 });
    for (const [x, l] of [[-10.6, 3.4], [-5.2, 3.4], [0.2, 3.8], [5.6, 3.2], [10.4, 2.8]] as const) e.line(x, 3, x + l * 0.5, 2.8, C.cream, { w: 4, shadow: 0 });
  });
  // the platform clock
  e.satinPath(S.pts(81, 42, 81, -30), 4.8, (x, _y, r) => shade(0x35506b, (r - 0.5) * 0.06 - (x - 81) * 0.01), { w: 2.3, slant: 0.1, shadow: 0.8 });
  put(e, { x: 67, y: -56, s: 1.04 }, () => {
    ink(e, S.curve(S.pts(13, 30, 13.6, 22, 8, 18)), 0x35506b, { w: 3.4, even: 1 });
    e.satinPath(S.ellipse(0, 0, 19.6, 19.6, 0, 40), 5.6, (x, y) => shade(0x35506b, 0.06 - (x + y) * 0.003), { w: 2, closed: true, gloss: 0.8, shadow: 1 });
    felt(e, S.ellipse(0, 0, 17.4, 17.4, 0, 30), C.milk, { puff: 2, shadow: 0 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, k = i % 3 ? 13.6 : 11.8; e.line(Math.cos(a) * k, Math.sin(a) * k, Math.cos(a) * 15.6, Math.sin(a) * 15.6, C.ink, { w: i % 3 ? 1.4 : 2.1, shadow: 0 }); }
    for (const [m, l, w] of [[(5 + 34 / 60) / 12, 8.8, 3.2], [34 / 60, 13.2, 2.2]] as const) e.line(0, 0, Math.sin(m * TAU) * l, -Math.cos(m * TAU) * l, C.ink, { w, shadow: 0.4 });
    e.knot(0, 0, 2.3, C.ink);
  });
});

/** There used to be two. Somebody has kept the place. */
const hook: Recipe = (e) => {
  const brass = metal('brass'), oak: Rgb = 0xa3714a, bottle: Rgb = 0x2a5648, H = -61;
  const rail = S.pts(-90, H - 13, 90, H - 17, 90.4, H + 11, -89.6, H + 15);
  wood(e, rail, oak, { grain: -0.022, gap: 3.2, puff: 6 });
  ink(e, S.pts(-88, H - 11, 88, H - 15), shade(oak, 0.13), { w: 2.6, even: 0.8, shadow: 0, len: 14 });
  for (const x of [-84, -6, 84]) e.knot(x, H - 1 - x * 0.022, 2.8, 0x5d3b26, { shadow: 0.2 });
  const one: Recipe = (q) => {
    const prong = (p: S.Shape, w0: number, w1: number): void => rungs(q, S.curve(p, 10), (t) => lerp(w0, w1, t), (d, r) => brass(0.42 + 0.05 * Math.sin(d * 0.2) + (r - 0.5) * 0.08), { w: 2, round: 0.13, gloss: 1, shadow: 1 });
    tube(q, S.blob(S.pts(-9, -21, 0, -25, 9, -21, 7.4, 0, 9, 21, 0, 25, -9, 21, -7.4, 0), 4), brass, { w: 2.1, shadow: 1 });
    for (const y of [-17, 18]) q.knot(0, y, 2.6, 0x5d4322, { shadow: 0.2 });
    prong(S.pts(0, 4, 2, 17, 13, 24, 25, 18, 27, 6), 8, 6);
    q.bead(27.4, 3, 6.4, 0xefe6d2, { shadow: 1 });
    prong(S.pts(0, 5, 9, 2, 13, -9, 17, -20), 8, 6);
    q.bead(18, -23, 7, 0xefe6d2, { shadow: 1 });
  };
  put(e, { x: -65, y: H + 1, s: 0.84 }, one);
  // hers: older than it looks, and it looks old
  const tweed: Rgb = 0x86705f, N = -42, old = { color: tweed, weave: Weave.Burlap, pitch: 1.5, puff: 13, lift: 0.9, shadow: 1 };
  const body = [...S.curve(S.pts(N - 8, -41, N - 20, -34, N - 31, -18, N - 38, 18, N - 39, 60, N - 37, 78)), ...S.curve(S.pts(N - 20, 83, N, 80, N + 16, 83, N + 27, 77)), ...S.curve(S.pts(N + 27, 40, N + 25, 6, N + 21, -22, N + 14, -36, N + 6, -41)), N, -36];
  e.fabric(body, old);
  turn(e, body, shade(tweed, -0.07), { depth: 17, w: 2.4, spacing: 2.4 });
  turn(e, body, shade(tweed, -0.14), { depth: 8, w: 2.2, spacing: 2.4 });
  const arm = S.blob(S.pts(N - 21, -30, N - 31, -18, N - 40, 14, N - 47, 46, N - 35, 53, N - 26, 22, N - 16, -8), 5);
  e.fabric(arm, old);
  turn(e, arm, shade(tweed, -0.1), { depth: 9, w: 2.2, spacing: 2.4 });
  turn(e, arm, shade(tweed, 0.1), { depth: 5, w: 1.9, spacing: 2.6, toward: LIT, wrap: 0.3 });
  ink(e, S.curve(S.pts(N + 3, -4, N + 4, 30, N + 2, 79)), shade(tweed, -0.2), { w: 2.4, even: 0.8, shadow: 0 });
  for (const p of [S.pts(N - 13, 30, N - 16, 56, N - 15, 78), S.pts(N + 14, 34, N + 16, 56, N + 14, 78)]) ink(e, S.curve(p), shade(tweed, -0.17), { w: 3, even: 0.2, shadow: 0 });
  // collar and revers, and a bit of darning at the pocket
  for (const s of [-1, 1]) {
    const lap = S.pts(N + s * 5, -42, N + s * 17, -33, N + s * 13, -22, N + s * 18, -18, N + s * 3, 3, N, -14);
    e.fabric(lap, { ...old, color: shade(tweed, s < 0 ? 0.05 : 0.01), puff: 4 });
    e.back(lap, shade(tweed, -0.2), { w: 1.8, len: 5.4, closed: true, shadow: 0 });
    ink(e, S.pts(N + s * 13, -22, N + s * 6, -20), shade(tweed, -0.2), { w: 1.8, even: 0.9, shadow: 0 });
  }
  hatch(e, S.rect(N + 9, 14, 11, 11), 0xb79a7a, 0.1, 3, { w: 1.5, len: 12, jitter: 0.1 });
  hatch(e, S.rect(N + 9, 14, 11, 11), 0x5d4a3f, 1.65, 3, { w: 1.5, len: 5, jitter: 0.1 });
  for (const y of [12, 34, 56]) e.button(N - 3, y, 5.2, 0x4e3a34, 4, y, 0xb59a7c, { shadow: 0.9 });
  // the other
  put(e, { x: 16, y: H + 1, s: 1 }, one);
  const X = 42, run = (p: S.Shape): void => void e.run(S.curve(p), dyed(bottle, 0.05), { w: 3, len: 7.8, gap: 5, shadow: 0.35 });
  run(S.pts(X - 13, -34, X - 29, -26, X - 40, -4, X - 45, 28, X - 45, 50, X - 32, 52, X - 27, 24, X - 26, 8));
  run(S.pts(X + 13, -34, X + 28, -26, X + 39, -4, X + 44, 28, X + 44, 50, X + 31, 52, X + 26, 24, X + 25, 8));
  run(S.pts(X - 29, 58, X - 35, 84, X - 16, 88.6, X + 2, 87, X + 20, 88.6, X + 34, 84, X + 28, 58));
  run(S.pts(X, -8, X - 15, -20, X - 12, -35, X, -28, X + 12, -35, X + 15, -20, X, -8));
  run(S.pts(X + 3, -3, X + 4, 36, X + 3, 84));
  for (const y of [12, 36, 60]) e.run(S.ellipse(X - 5, y, 4.6, 4.6, 0, 14), dyed(bottle, 0.05), { w: 2, len: 3.6, gap: 2.4, closed: true, shadow: 0.2 });
};

/** Somebody has been sewing in here. The needle is still in the pillow. */
const doll: Recipe = (e) => {
  const tick: Rgb = 0xf1e8d6, pillow = S.blob(S.pts(-86, 14, -52, 15, 0, 9, 50, 14, 85, 12, 79, 48, 87, 84, 50, 81, 0, 86, -52, 82, -87, 85, -80, 50), 6);
  e.fabric(pillow, { color: tick, weave: Weave.Linen, print: Print.Stripes, color2: 0xe9ddc6, color3: 0x7f97b4, scale: 21, puff: 30, lift: 1, shadow: 1, pitch: 1.3 });
  e.chain(pillow, dyed(0x6f8bac, 0.08), 9, { w: 2.5, closed: true, shadow: 0.5 });
  // where she has been put down, and the corners pulling
  for (const p of [S.pts(-24, 54, -44, 48, -64, 50), S.pts(-22, 38, -42, 30, -62, 28), S.pts(28, 54, 46, 47, 64, 47), S.pts(26, 38, 46, 30, 64, 28), S.pts(-79, 22, -68, 28, -61, 37), S.pts(79, 20, 70, 27, 64, 36), S.pts(80, 76, 70, 70, 63, 62)]) {
    ink(e, S.curve(p.map((v, i) => v - (i & 1 ? 2 : 0))), C.milk, { w: 2.4, even: 0.2, shadow: 0 });
    ink(e, S.curve(p), 0xb8a481, { w: 2.8, even: 0.2, shadow: 0 });
  }
  // whose it is
  const mono = S.curve(S.pts(-55, 52.4, -58, 46.4, -63.6, 46, -66.6, 51.6, -66, 59, -68.6, 67, -74, 71.6, -78, 69.6, -75, 66, -68, 68.6, -60.6, 72.4, -54, 68), 10);
  ink(e, mono.map((v, i) => v + (i & 1 ? 1.1 : 0.9)), 0xa9a08c, { w: 2, even: 0.8, shadow: 0 });
  e.satinPath(mono, (t) => 1.8 + 3.4 * Math.exp(-(((t - 0.42) / 0.13) ** 2)) + 1.4 * Math.exp(-(((t - 0.86) / 0.08) ** 2)), dyed(C.delft, 0.08), { w: 1.6, slant: 0.7, shadow: 0.3, gloss: 0.7 });
  put(e, { x: -1, y: 42, s: 0.9, rot: -0.02 }, () => pocket(e, { heart: true }));
  // a stitch or two to keep the bun up
  for (const [x0, y0, x1, y1] of [[-7, -77, 2, -72], [-5, -72, 5, -75], [-1, -78, 1, -69], [-7, -71, 3, -69.4]] as const) e.line(x0, y0, x1, y1, 0xcf3a33, { w: 2.6, shadow: 0.35 });
  // the end of the red
  put(e, { x: 56, y: 69, rot: -0.76 }, () => needle(e, 36));
  ink(e, S.curve(S.pts(76.6, 49.4, 83, 42, 79, 33, 70, 35, 71, 44, 81, 52, 84, 64)), 0xd2332e, { w: 2.2, even: 0.9 });
};

/** There was a sheet before this one, and somebody leaned on it. */
const milkman: Recipe = (e) => {
  const blue: Rgb = 0xa9bfd2, line: Rgb = 0x6e90b6, pen: Rgb = 0x2b3052, dent: Rgb = 0x88a2bb;
  put(e, { x: -25, y: 2, rot: -0.05 }, () => {
    // the pad, and its cardboard
    e.fabric(S.pts(-58, -78, 62, -80, 63, 84, -56, 85), { color: 0x9c8461, weave: Weave.Felt, puff: 2, shadow: 1 });
    e.fabric(S.pts(-58, -78, 60, -80, 61, 81, -57, 82), { color: 0x7f9ab4, weave: Weave.Felt, puff: 1.6, shadow: 0.8 });
    paper(e, 116, 158, { c: blue, puff: 2, shadow: 0.7 });
    ruled(e, -54, 54, -45, 9, 14.4, line, 1.4);
    // what is left of the sheet before
    const stub: S.Shape = [-58, -80, 58, -81];
    for (let i = 0; i <= 26; i++) stub.push(58 - (i / 26) * 116, -68 + (i % 2 ? 2.4 : -1.6) + 2.8 * Math.sin(i * 0.8) - i * 0.16);
    e.fabric(stub, { color: 0xbccfdc, weave: Weave.Felt, puff: 2, shadow: 1 });
    e.satinPath(S.pts(-58, -81, 58, -82), 8, dyed(0x4a5f86, 0.07), { w: 2.3, slant: 0.1, shadow: 0.7 });
  });
  // one pint
  const X = 61, B = 87, glassy = (k: number, top: number): S.Shape => [...S.curve(S.pts(X - 23 + k, B - 3 - k * 0.6, X - 24 + k, 30, X - 21 + k, 10, X - 11.6 + k * 0.7, -10, X - 10.4 + k * 0.7, top)), ...S.curve(S.pts(X + 10.4 - k * 0.7, top, X + 11.6 - k * 0.7, -10, X + 21 - k, 10, X + 24 - k, 30, X + 23 - k, B - 3 - k * 0.6)), X + 15, B + 1 - k, X - 15, B + 1 - k], jar = glassy(0, -28);
  seat(e, X + 2, B - 2, 54, 0x5b5468, { h: 5, n: 2 });
  e.fabric(jar, { color: 0xa9c2c0, weave: Weave.Silk, puff: 7, lift: 0.9, gloss: 1, shadow: 1 });
  const full = glassy(3.4, -15);
  e.fabric(full, { color: 0xf6f0e0, weave: Weave.Silk, puff: 9, lift: 0.9, gloss: 0.6, shadow: 0.2 });
  tube(e, full, ramp([[0, 0xd8d6c8], [0.16, 0xf4efdf], [0.34, 0xffffff], [0.62, 0xf5efdf], [0.84, 0xd6d2c2], [1, 0xb9bbb2]]), { w: 2.5, len: 34, gloss: 0.8, shadow: 0.1 });
  ink(e, S.arc(X, -15, 8, 2, Math.PI, 0, 10), 0xffffff, { w: 2, even: 0.9, shadow: 0 });
  ink(e, jar, 0x4f6e74, { closed: true, w: 2.4, even: 0.6, shadow: 0 });
  // silver top
  const foil = metal('steel'), cap = [...S.arc(X, -31, 12.8, 7, Math.PI, TAU, 12), X + 13.8, -22, X + 10, -18.4, X + 5.4, -21.6, X, -18.6, X - 5.4, -21.6, X - 10, -18.4, X - 13.8, -22];
  tube(e, cap, foil, { w: 2, shadow: 1, gloss: 1 });
  put(e, { x: -25, y: 2, rot: -0.05 }, () => {
    hand(e, 'One pint', -46, -46.4, 16.4, pen, { w: 2.6 });
    hand(e, 'only from', -46, -17.6, 16.4, pen, { w: 2.6 });
    hand(e, 'Monday,', -46, 11.2, 16.4, pen, { w: 2.6 });
    hand(e, 'N. Marsh', -31, 31, 14, pen, { w: 2.3 });
  });
  // a pressed top, and the light on the glass
  for (let i = -3; i <= 3; i++) for (const [d, c] of [[0, 0x6b7686], [1.4, 0xf0f1ee]] as const) e.line(X + i * 3.8 + d, -29.4, X + i * 4.3 + d, -21.8, c, { w: 1.4, shadow: 0, gloss: 1 });
  ink(e, S.arc(X, -31, 12.6, 3, Math.PI, 0, 10), 0x6b7686, { w: 1.6, even: 0.9, shadow: 0 });
  ink(e, S.curve(S.pts(X - 13.6, 66, X - 15.6, 40, X - 13.6, 18, X - 8, 2)), 0xffffff, { w: 4, even: 0.3, gloss: 1, shadow: 0, len: 14 });
  ink(e, S.curve(S.pts(X + 17.6, 70, X + 18.6, 46, X + 17, 24)), 0xffffff, { w: 1.9, even: 0.4, gloss: 1, shadow: 0 });
  put(e, { x: -25, y: 2, rot: -0.05 }, () => {
    // the one before went very deep in places. Four lines of it, and always the same four
    for (const [j, long] of [[0, 48], [1, 46], [2, 47], [3, 26]] as const) {
      const p: S.Shape = [];
      let x = -47;
      for (let i = 0, word = 4 + Math.floor(hash1(j * 13 + 1) * 5); i < long; i++) {
        const y = 41 + j * 10.6, up = 5.4 * (0.45 + hash1(j * 97 + i) * 0.5 + (hash1(j * 61 + i * 7) < 0.14 ? 0.8 : 0));
        if (word-- === 0) { x += 2.6; word = 4 + Math.floor(hash1(j * 31 + i) * 8); p.length = 0; }
        p.push(x, i % 2 ? y - up : y);
        x += 1.42;
        const n = p.length;
        if (n >= 4) e.line(p[n - 4]!, p[n - 3]!, p[n - 2]!, p[n - 1]!, dent, { w: 1.8, shadow: 0, gloss: 0.2 });
        else e.line(x - 1.9, y, x - 1.1, y - 1.6, dent, { w: 1.5, shadow: 0, gloss: 0.2 });
      }
    }
  });
};
/** Not a thank-you. A draw. */
const casserole: Recipe = (e) => {
  const clay: Rgb = 0xc96a35, X = -14, T = 14, rx = 63, ry = 14, B = 77, glaze = rounded(clay, 0.95);
  seat(e, 0, 80, 160, 0x5b5468, { h: 7 });
  // lugs
  for (const s of [-1, 1]) rungs(e, S.curve(S.pts(X + s * 58, T + 8, X + s * 70, T + 9, X + s * 71, T + 22, X + s * 58, T + 24)), 8.4, (_d, r) => shade(clay, -0.04 + (r - 0.5) * 0.06), { w: 2.2, gloss: 0.9, shadow: 0.9 });
  // inside
  e.satin(S.ellipse(X, T, rx - 1, ry, 0, 36), (x, _y, r) => shade(C.cream, -0.16 + (x - X) * 0.0012 + (r - 0.5) * 0.04), 0, { w: 2.3, shadow: 0.3 });
  hoop(e, X, T, rx, ry, 4, glaze, 'back', { w: 2.2 });
  // where there was a hotpot
  const cx = 51, cy = 11.6, C0 = -37, cake = [...S.arc(X, C0, cx, cy, Math.PI, 0, 22), ...S.arc(X, T + 5, cx, cy, 0, Math.PI, 22)];
  felt(e, cake, 0xd9a558, { puff: 9, shadow: 0.9 });
  tube(e, cake, rounded(0xd6a052, 0.8), { w: 2.5, len: 16, gloss: 0.15, shadow: 0.25 });
  for (const [y, h, c, g] of [[-6, 5.4, C.milk, 0.4], [-0.6, 5.4, 0xa8434a, 1]] as const) hoop(e, X, y, cx + 1.4, cy, h, (t) => shade(c, 0.03 - t * 0.12), 'front', { w: 2.2, gloss: g });
  // icing, put on in a temper, and very well
  const run: S.Shape = [];
  for (let i = 0; i <= 44; i++) { const a = (i / 44) * Math.PI, d = 9 + 4.6 * Math.sin(i * 0.92) + 3 * Math.sin(i * 0.41 + 2); run.push(X + Math.cos(a) * (cx + 2), C0 + Math.sin(a) * (cy + 1) + d * smoothstep(0, 0.12, Math.sin(a))); }
  const ice = [...S.arc(X, C0, cx + 2, cy + 0.8, Math.PI, TAU, 24), ...run];
  e.fabric(ice, { color: 0xf5ebd8, weave: Weave.Silk, puff: 9, lift: 1, gloss: 0.9, shadow: 1 });
  for (let i = 1; i < 43; i++) { const x = run[i * 2]!, y = run[i * 2 + 1]!, u = (x - X) / cx, y0 = C0 + Math.sqrt(Math.max(0, 1 - u * u)) * cy; e.line(x, y0 - 1, x, y - 1.6, shade(0xfaf2e2, -0.02 - 0.09 * clamp01(u) + (e.rnd() - 0.5) * 0.03), { w: 2.5, gloss: 0.9, shadow: 0.05 }); }
  e.satin(S.ellipse(X, C0, cx - 0.5, cy - 0.6, 0, 34), (x, y, r) => shade(0xfdf7ea, -0.05 * smoothstep(0.7, 1, Math.hypot((x - X) / cx, (y - C0) / cy)) - r * 0.025), 0, { w: 2.3, len: 34, shadow: 0, gloss: 0.7 });
  // the front of the dish
  const body = [...S.arc(X, T, rx, ry, Math.PI, 0, 24), ...S.curve(S.pts(X + rx, T, X + rx - 1, T + 30, X + 55, B - 8, X + 45, B)), ...S.curve(S.pts(X - 45, B, X - 55, B - 8, X - rx + 1, T + 30, X - rx, T))];
  felt(e, body, clay, { puff: 18, shadow: 1 });
  tube(e, body, glaze, { w: 2.8, len: 38, gloss: 1, shadow: 0.1 });
  hoop(e, X, T, rx + 1, ry, 6, rounded(shade(clay, 0.05), 0.95), 'front', { w: 2.2 });
  // very 1974
  for (const [x, y, r] of [[-57, 47, 12], [24, 49, 11.4], [-37, 68, 7], [5, 69, 7]] as const) {
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + x; e.satin(S.leaf(x + Math.cos(a) * r * 0.24, y + Math.sin(a) * r * 0.22, r * 0.84, r * 0.52, a, 0.66), dyed(0xf2d79a, 0.08), a, { w: 1.9, shadow: 0.3 }); }
    e.knot(x, y, r * 0.27, 0x6d3a24);
  }
  // its lid, rinsed
  put(e, { x: 62, y: 49, rot: 0.2 }, () => {
    const lid = S.ellipse(0, 0, 25, 35, 0, 36);
    felt(e, S.ellipse(3.4, 2.2, 25, 35, 0, 36), shade(clay, -0.2), { puff: 4, shadow: 1 });
    felt(e, lid, clay, { puff: 12, shadow: 0.6 });
    e.satin(lid, (x, y, r) => shade(clay, 0.1 - clamp01(Math.hypot(x + 9, y + 14) / 46) * 0.24 + (r - 0.5) * 0.04), 1.25, { w: 2.5, len: 32, gloss: 1, shadow: 0.1 });
    e.back(S.ellipse(0, 0, 19.4, 28, 0, 32), 0xf2d79a, { w: 2, len: 6, closed: true, shadow: 0.1 });
    felt(e, S.ellipse(1.4, 1.4, 8.6, 10.6, 0, 20), 0x4e2c20, { puff: 6, shadow: 1 });
    e.satin(S.ellipse(0, 0, 8, 10, 0, 20), (x, y, r) => shade(0x744330, 0.1 - Math.hypot(x + 3, y + 4) * 0.018 + (r - 0.5) * 0.05), 0.5, { w: 2, gloss: 1, shadow: 0.3 });
  });
  // so that it would find its way home
  put(e, { x: X - 3, y: 47, rot: -0.05 }, () => {
    e.fabric(S.rect(-22, -10, 44, 20, 3), { color: 0xf0dcc0, weave: Weave.Linen, pitch: 1.3, puff: 2.4, shadow: 1 });
    hand(e, 'No. 6', 0.6, 5.8, 12, 0x33406a, { align: 'center', w: 2.1 });
  });
  // and that
  ink(e, S.curve(S.pts(X + 2, C0 - 6, X + 4, C0 - 20, X + 13, C0 - 29)), 0x6b7a3e, { w: 2.3, even: 0.8 });
  e.bead(X + 1, C0 - 4.6, 7, 0x96323a, { shadow: 1 });
};

/** Behind the pipes since she was three, and still waving. */
const found: Recipe = (e) => {
  const cu = metal('copper'), steel = metal('steel');
  // the other pipe, further back
  pipe(e, S.pts(-90, 22, 90, 18), 6.5, metal('tin'), { w: 2.3, len: 34, shadow: 0.8 });
  const n0 = e.n;
  put(e, { x: -16, y: 52, s: 1.42, flip: true, rot: -0.07 }, mitten);
  // worn nearly smooth: draw in the loose fibres
  for (let i = n0; i < e.n; i++) {
    const o = i * 12, d = e.data;
    if (d[o + 5] === 0 && d[o + 4]! < 1.4) { d[o + 2] = lerp(d[o]!, d[o + 2]!, 0.3); d[o + 3] = lerp(d[o + 1]!, d[o + 3]!, 0.3); }
  }
  // the pipe in front of it, and a joint
  pipe(e, S.pts(-90, 49, 90, 45), 11.5, cu, { w: 2.5, len: 34, shadow: 1 });
  tube(e, S.pts(-70, 33, -55, 32.6, -54.4, 63.4, -69.4, 64), cu, { axis: 0, w: 2.3, shadow: 0.9 });
  // it used to be on a string
  twine(e, S.curve(S.pts(-18, 60, -26, 74, -8, 82, -22, 89, -44, 82)), 2.6, C.oat);
  for (const [x, y] of [[-52, 79], [-52, 84], [-49, 88]] as const) e.line(-44, 82, x, y, C.oat, { w: 1.7, shadow: 0.3 });
  // a spanner, twice the size of anything it has found
  put(e, { x: 62, y: -44, rot: 0.13 }, () => {
    const shaft = [...S.curve(S.pts(-7, 22, -6, 50, -9, 122)), ...S.curve(S.pts(-6, 131, 4, 133, 12, 127, 10, 118)), ...S.curve(S.pts(8, 60, 8, 22))];
    tube(e, shaft, steel, { w: 2.3, len: 36, shadow: 1 });
    tube(e, S.pts(-2.6, 40, 3.8, 40, 5, 112, -3.6, 112), (t) => steel(1 - t * 0.8), { w: 1.9, len: 30, shadow: 0 });
    const head = S.blob(S.pts(-10, 26, -22, 14, -26, -6, -22, -28, -15, -34, -10, -30, -11, -10, 0, -3, 4, 0, 18, -2, 22, 10, 12, 24), 4);
    felt(e, head, 0x97a1ad, { puff: 6, shadow: 1 });
    e.satin(head, (x, y, r) => steel(clamp01(0.34 + (x + 10) / 64 + (y + 6) / 120 + (r - 0.5) * 0.1)), 0.9, { w: 2.2, len: 26, gloss: 1, shadow: 0.1 });
    // the jaw that moves, and the wheel that moves it
    const jaw = S.pts(4, -3, 5, -22, 11, -29, 17, -25, 20, -3);
    felt(e, jaw, 0xb4bcc4, { puff: 3, shadow: 1 });
    e.satin(jaw, (x, _y, r) => steel(clamp01(0.26 + (x - 4) / 28 + (r - 0.5) * 0.1)), 1.5, { w: 2, len: 26, gloss: 1, shadow: 0.2 });
    e.satinPath(S.pts(2, 11, 15, 10), 9, (_x, _y, r) => (r < 0.4 ? 0x59606e : 0xc5ccd2), { w: 2, slant: 0.2, shadow: 0.8 });
  });
  // the tenant: a corner nobody has dusted, and the person who lives in it
  const cx = 17, cy = 15, spoke = [[-1.6, 53], [-1.17, 46], [-0.8, 40], [-0.42, 34], [-0.05, 29]] as const, silk = (p: S.Shape): void => {
    ink(e, p.map((v, i) => v + (i & 1 ? 1 : 0.8)), 0x877f92, { w: 1.3, even: 0.8, shadow: 0 });
    ink(e, p, 0xf6f1e8, { w: 1.6, even: 0.9, shadow: 0, gloss: 0.7 });
  }, on = (k: number, u: number): [number, number] => [cx + Math.cos(spoke[k]![0]) * spoke[k]![1] * u, cy + Math.sin(spoke[k]![0]) * spoke[k]![1] * u];
  for (let k = 1; k < 4; k++) silk([cx, cy, ...on(k, 1)]);
  for (const u of [0.36, 0.62, 0.88]) for (let k = 0; k < 4; k++) {
    const p = on(k, u), q = on(k + 1, u), m = 0.8;
    silk(S.curve([...p, cx + ((p[0] + q[0]) / 2 - cx) * m, cy + ((p[1] + q[1]) / 2 - cy) * m, ...q], 6));
  }
  const [sx, sy] = on(2, 0.62);
  for (const s1 of [-1, 1]) for (const [dx, dy, ex, ey] of [[4, -3.4, 7, -7.6], [5.4, -1.4, 10, -2.4], [5, 1.4, 9, 4], [3.6, 3.4, 5.6, 8.4]] as const) ink(e, S.curve(S.pts(sx, sy, sx + s1 * dx, sy + dy, sx + s1 * ex, sy + ey)), C.ink, { w: 1.6, even: 0.8, shadow: 0 });
  e.bead(sx, sy + 1.6, 4, C.ink, { shadow: 0.8 });
  e.bead(sx, sy - 3, 2.4, C.ink, { shadow: 0.6 });
};

/** One valve, it turned out. */
const wireless: Recipe = (e) => {
  const veneer: Rgb = 0x9d5f3a, X0 = -80, X1 = 66, T = -34, B = 62;
  seat(e, -2, 68, 150, 0x5b5468, { h: 8 });
  for (const x of [-60, 46]) e.satinPath(S.pts(x - 9, 65, x + 9, 65), 7, dyed(0x4a2e22), { w: 2.2, slant: 0 });
  const box = [...S.arc(X0 + 34, T + 32, 34, 32, Math.PI, Math.PI * 1.5, 8), ...S.arc(X1 - 34, T + 32, 34, 32, -Math.PI / 2, 0, 8), X1, B - 4, X1 - 4, B, X0 + 4, B, X0, B - 4];
  felt(e, box, veneer, { puff: 11, shadow: 1 });
  e.satin(box, (x, y, r) => shade(veneer, 0.09 - (y - T) * 0.0017 + 0.04 * Math.sin(y * 0.55 + Math.sin(x * 0.04 + 1) * 3) + (r - 0.5) * 0.05), 0, { w: 2.6, len: 44, gloss: 0.9, shadow: 0.1 });
  ink(e, box, 0x4d2c1d, { closed: true, w: 2.4, even: 0.5 });
  // the cloth the voice comes through
  const mouth = [...S.arc(-46 + 0, -2, 24, 22, Math.PI, Math.PI * 1.5, 6), 0, -24, 0, 48, -70, 48];
  e.fabric(mouth, { color: 0xdcae66, weave: Weave.Burlap, pitch: 1.7, puff: 5, lift: -0.7, shadow: 0.2 });
  ink(e, mouth, 0x4d2c1d, { closed: true, w: 2.2, even: 0.9, shadow: 0 });
  for (const y of [-10, 6, 22, 38]) e.satinPath(S.pts(y < 0 ? -66 : -69, y, 0, y), 4.4, (_x, _y, r) => shade(veneer, 0.02 + (r - 0.5) * 0.07), { w: 2.2, slant: 0.1, shadow: 0.7 });
  // the dial, alight
  const D: readonly [number, number] = [32, 14], glow = [...S.arc(D[0], D[1], 25, 32, Math.PI, TAU, 18)];
  e.satin(glow, (x, y, r) => mix(0xfbeab0, 0xe0a23e, clamp01(Math.hypot((x - D[0]) / 25, (y - D[1]) / 32) * 0.9 - 0.1 + (r - 0.5) * 0.25)), 0, { w: 2.2, len: 26, gloss: 1, shadow: 0.2 });
  for (let i = 1; i < 10; i++) { const a = Math.PI + (i / 10) * Math.PI, k = i % 3 ? 0.84 : 0.72; e.line(D[0] + Math.cos(a) * 25 * k, D[1] + Math.sin(a) * 32 * k, D[0] + Math.cos(a) * 23, D[1] + Math.sin(a) * 29.4, 0x6d3f22, { w: 1.7, shadow: 0 }); }
  e.satinPath([...glow, glow[0]!, glow[1]!], 3.8, (x, y) => metal('brass')(clamp01(0.4 + (x - D[0] + y) / 70)), { w: 1.8, gloss: 1, shadow: 0.6 });
  e.line(D[0], D[1] - 2, D[0] - 11, D[1] - 24, C.madder, { w: 2.2, shadow: 0.5 });
  // knobs, off a coat
  for (const [x, r] of [[17, 9], [47, 9]] as const) e.button(x, 35, r, 0x4a332c, 4, 0.3 + x, 0xd8ab58, { shadow: 1 });
  // what it needed, all that time
  put(e, { x: 51.2, y: 69.4, rot: 0.12 }, () => {
    tag(e, 74, 34, { string: false });
    hand(e, '1 VALVE', 7, -2, 9.4, C.ink, { align: 'center', w: 1.7 });
    hand(e, '85p', 7, 11.8, 9.4, C.ink, { align: 'center', w: 1.7 });
  });
  twine(e, S.curve(S.pts(25, 65, 30, 52, 40, 46, 47, 42)), 2, C.oat);
  // it has been waiting to say this
  const song = S.curve(S.pts(-34, 14, -58, 6, -84, -14, -88, -36, -76, -48, -66, -38, -74, -26, -84, -40, -76, -62, -54, -74, -28, -72, -18, -60, -28, -50, -38, -60, -22, -80, 6, -86, 28, -76, 32, -62, 22, -56, 14, -68, 30, -86, 56, -84, 74, -72, 89.2, -80), 9);
  ink(e, song.map((v, i) => v + (i & 1 ? 1.5 : 1.2)), 0x8a5a22, { w: 2, even: 0.8, shadow: 0, len: 9 });
  ink(e, song, C.honey, { w: 2.4, even: 0.6, len: 6.6 });
};

/** Any word? */
const beans: Recipe = (e) => put(e, { x: 9, y: 2, s: 0.97 }, () => {
  const pod: Rgb = 0x86a653, dark: Rgb = 0x4a6b33, N = 7, way = S.curve(S.pts(-21, -42, -15, -64, 5, -79, 32, -78, 52, -60, 53, -36, 40, -14, 27, 6, 21, 28, 24, 52), 12), q = S.resample(way, 1.6), n = q.length - 1;
  // the end of the vine, and it has got this far
  twine(e, S.curve(S.pts(-82, -87, -74, -68, -54, -56, -36, -51, -22, -43)), 3.2, 0x6d8a45);
  foliage(e, -56, -57, 68, 56, 1.66, { c: 0x5f8a45, w: 2.5, belly: 0.3 });
  foliage(e, -42, -51, 50, 38, 0.96, { c: 0x739a50, w: 2.4, belly: 0.3 });
  // (x, y) down the rib, and out to the edge on either side
  for (const [x0, y0, x1, y1] of [[-57, -46, -72, -31], [-58.6, -34, -78, -16], [-60, -20, -76, -2], [-57, -46, -45, -28], [-58.6, -34, -42.6, -13], [-60, -20, -47, 1], [-37, -44, -40, -29], [-31, -35, -36, -20], [-37, -44, -22, -40], [-31, -35, -14, -29], [-26, -26, -13, -17]] as const) ink(e, S.curve(S.pts(x0, y0, (x0 + x1) / 2 + (x1 > x0 ? 1.6 : -1.6), (y0 + y1) / 2 - 1.6, x1, y1)), x1 < x0 ? 0xa9c27c : 0x86a860, { w: 1.7, even: 0.4, shadow: 0 });
  /** Fat where there is a bean and thin where there is not. */
  const at = (t: number): number => Math.cos((t * N - 0.5) * TAU), wide = (t: number): number => (21 + 2.6 * at(t)) * (0.42 + 0.58 * smoothstep(0, 0.1, t)) * (0.08 + 0.92 * smoothstep(1, 0.86, t)), l: S.Shape = [], r: S.Shape = [];
  q.forEach((p, i) => { const h = wide(i / n) / 2; l.push(p.x + p.ty * h, p.y - p.tx * h); r.unshift(p.x - p.ty * h, p.y + p.tx * h); });
  const skin = [...l, ...r];
  felt(e, skin, pod, { puff: 10, lift: 1.1, shadow: 1 });
  // laid slantwise from the seam, as the ribs of it go, light above and dark beneath
  for (let i = 0; i < n; i += 1.15) {
    const k = Math.floor(i), p = q[k]!, t = i / n, h = wide(t) / 2, g = -p.ty * 0.6 + p.tx * 0.8, b = at(t);
    for (const s of [-1, 1]) {
      const z = q[clamp(k + 4, 0, n)]!, hz = (wide(clamp01((k + 4) / n)) / 2) * 0.94, in0 = 0.16 + 0.1 * e.rnd();
      e.line(p.x - p.ty * h * in0 * s, p.y + p.tx * h * in0 * s, z.x - z.ty * hz * s, z.y + z.tx * hz * s, shade(pod, -0.1 * s * clamp(g * 1.4, -1, 1) + 0.035 * b + (e.rnd() - 0.5) * 0.04), { w: 2.3, gloss: 0.6, shadow: 0.12 });
    }
  }
  // seven beans, by the look of it
  for (let j = 0; j < N; j++) {
    const p = q[Math.round(((j + 0.5) / N) * n)]!, a = Math.atan2(p.ty, p.tx), k = j === N - 1 ? 0.72 : 1, b = S.ellipse(p.x, p.y, 8.4 * k, 5.6 * k, a, 22);
    ink(e, S.ellipse(p.x + 0.9, p.y + 1.3, 8.6 * k, 5.8 * k, a, 22), 0x5d8038, { closed: true, w: 2.2, even: 0, shadow: 0 });
    e.satin(b, (x, y, u) => shade(pod, 0.075 - ((x - p.x) * 0.6 + (y - p.y) * 0.8) * 0.017 / k + (u - 0.5) * 0.03), a, { w: 1.9, len: 12, gloss: 0.7, shadow: 0.1, jitter: 0.1 });
    e.line(p.x - 3.4 * k - p.tx * 2, p.y - 3 * k - p.ty * 2, p.x - 3.4 * k + p.tx * 2, p.y - 3 * k + p.ty * 2, 0xd9e6b0, { w: 1.7, gloss: 1, shadow: 0 });
  }
  ink(e, skin, dark, { closed: true, w: 2.4, even: 0.6, shadow: 0 });
  // the bit you top and tail
  for (const [g, len] of [[1.0, 13], [0.35, 15], [-0.35, 16], [-1.0, 15], [-1.6, 12]] as const) e.satin(S.leaf(-24, -40, len, 7.4, g - 0.9, 0.42), dyed(g > -0.5 ? 0x4c6c33 : 0x64893f, 0.06), g - 0.9, { w: 1.9, shadow: 0.6 });
  e.knot(-24, -41, 4, 0x4c6c33);
  // still in flower, in September
  for (const [x, y, k, g] of [[-43, -74, 1.15, -0.25], [-26, -82, 0.95, 0.2]] as const) {
    ink(e, S.curve(S.pts(-52, -57, x - 5, y + 14, x, y + 2)), 0x6d8a45, { w: 2, even: 0.8 });
    for (const [a, len, wd, c] of [[-2.55, 12, 10, C.coral], [-0.6, 12, 10, C.coral], [-1.57, 11, 9, 0xdf8a62], [1.5, 7, 7, 0xf2cbb0]] as const) e.satin(S.leaf(x, y, len * k, wd * k, a + g, 0.66), dyed(c, 0.07), a + g, { w: 1.9, shadow: 0.6 });
  }
  // it has dropped one
  put(e, { x: 24, y: 76, rot: -0.2 }, () => {
    const seed = S.blob(S.pts(-17, 1, -13, -9, 0, -11, 13, -9, 17, 1, 10, 9, 0, 6.4, -10, 9), 5);
    felt(e, seed, 0xd9a3ae, { puff: 9, shadow: 1 });
    e.satin(seed, (x, y, k) => (Math.sin(x * 0.9 + y * 0.5) + Math.sin(y * 1.1 - x * 0.35 + 2) + (k - 0.5) * 1.6 > 0.25 ? shade(0x4e2c4f, (k - 0.5) * 0.08) : shade(0xdca9b2, 0.06 - (y + 10) * 0.007)), 0.12, { w: 1.9, len: 6, gloss: 1, shadow: 0.2 });
    e.line(-3.6, 6, 3.6, 6, 0xf6ead2, { w: 2.6, shadow: 0.2 });
  });
});

/** A straight line through each of these numbers, and so on round. */
const ramp1 = (k: readonly (readonly [number, number])[]) => (v: number): number => {
  let i = 1;
  while (i < k.length - 1 && k[i]![0] < v) i++;
  const [a, p] = k[i - 1]!, [b, q] = k[i]!;
  return lerp(p, q, clamp01((v - a) / (b - a)));
};
/** Tuesday. */
const eggcups: Recipe = (e) => {
  const glaze: Rgb = 0xefe8d8, tone = rounded(glaze, 0.9), turned = ramp1([[-68, 33], [-60, 32.4], [-52, 29.6], [-44, 24], [-37, 15], [-31, 9.4], [-25, 7.8], [-18, 9], [-12, 14], [-7, 22], [-3, 26.6], [0, 27]]);
  const cup = (ch: string, egg: boolean): Recipe => (q) => {
    const side: S.Shape = [];
    for (let y = -68; y <= 0; y += 3) side.push(turned(y), y);
    const whole = [...S.arc(0, -68, 33, 8.4, Math.PI, 0, 18), ...side, ...S.arc(0, 0, 27, 6.4, 0, Math.PI, 14), ...S.mirrorX(side)];
    q.satin(S.ellipse(0, -68, 33, 8.4, 0, 28), (x, y, r) => shade(glaze, -0.2 + x * 0.003 + (y + 68) * 0.008 + (r - 0.5) * 0.03), 0, { w: 2.2, shadow: 0.5 });
    hoop(q, 0, -68, 33, 8.4, 3.4, tone, 'back');
    felt(q, whole, glaze, { puff: 13, shadow: 1 });
    q.satin(whole, (x, y, r) => shade(tone(clamp01(0.5 + x / (2 * turned(Math.min(0, y))) + (r - 0.5) * 0.05)), y > -40 && y < -12 ? -0.05 : 0.01), 1.571, { w: 2.4, len: 22, gloss: 1, shadow: 0.1 });
    ink(q, S.arc(0, -13, 14, 3.4, Math.PI * 0.95, Math.PI * 0.05, 10), shade(glaze, -0.2), { w: 1.9, even: 0.7, shadow: 0 });
    if (egg) {
      // brown, four minutes, the top taken off in one go. It goes down behind the lip.
      const top = -109, lip = (x: number): number => -67.4 + 8.4 * Math.sqrt(1 - (x / 33) ** 2), rim: S.Shape = [], shell = [...S.curve(S.pts(-26.6, lip(26.6), -28, -80, -24.6, -96, -17, -109)), ...S.curve(S.pts(17, -109, 24.6, -96, 28, -80, 26.6, lip(26.6)))];
      for (let x = 24; x > -25; x -= 4) shell.push(x, lip(x));
      felt(q, shell, 0xd29a68, { puff: 14, shadow: 0.35 });
      q.satin(shell, (x, y, r) => shade(0xdda878, 0.1 - clamp01(Math.hypot((x + 10) * 1.1, y + 92) / 40) * 0.2 - 0.1 * smoothstep(8, 0, lip(x) - y) + (r - 0.5) * 0.03), 1.571, { w: 2.3, len: 28, gloss: 0.7, shadow: 0.1 });
      for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, k = i % 2 ? 0.94 : 1.14; rim.push(Math.cos(a) * 19 * k, top + Math.sin(a) * 6 * k); }
      q.satin(rim, dyed(0xfdf6e6, 0.03), 0, { w: 2, shadow: 0.6 });
      ink(q, S.curve(S.arc(0, top + 1.4, 20, 7, Math.PI * 0.97, Math.PI * 0.03, 14)), 0xa9764c, { w: 1.7, even: 0.8, shadow: 0 });
      // a soldier, and what soldiers do
      const toast = S.pts(1, top + 2, 9, top - 37, 21, top - 35, 13, top + 3);
      q.fabric(S.ellipse(0, top + 0.4, 13.6, 4, 0, 20), { color: 0xe8a02e, weave: Weave.Silk, puff: 3, lift: 1, gloss: 1, shadow: 0.2 });
      felt(q, toast, 0xdcb277, { puff: 3, shadow: 1 });
      q.satin(toast, (x, y, r) => { const u = (x - 7 + (y - top) * 0.205) / 6; return shade(mix(0xecca92, 0xb9793f, smoothstep(0.55, 0.95, Math.abs(u)) * 0.9 + (r - 0.5) * 0.4), 0.02); }, -1.365, { w: 1.9, len: 9, shadow: 0.1, gloss: 0.2 });
      q.fabric(S.blob(S.pts(-10, top, 14, top - 1, 15, top + 6, 11, top + 14, 9, top + 30, 5, top + 33, 2, top + 28, 0, top + 14, -5, top + 9, -10, top + 6), 5), { color: 0xeba62f, weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 1, shadow: 0.7 });
      ink(q, S.curve(S.pts(4.6, top + 10, 5.6, top + 20, 5.4, top + 28)), 0xfbe0a0, { w: 1.8, even: 0.4, gloss: 1, shadow: 0 });
    }
    hoop(q, 0, -67, 33, 8.4, 4, tone, 'front', { w: 2.1, shadow: 0.5 });
    for (const [y, w] of [[1.4, 2.8], [6.4, 1.7]] as const) ink(q, S.arc(0, -65 + y, turned(-68 + y) - 0.4, 8.4, Math.PI, 0, 20), C.delft, { w, even: 0.9, shadow: 0 });
    ink(q, S.arc(0, -2, 25.6, 5.8, Math.PI, 0, 16), C.delft, { w: 2.2, even: 0.9, shadow: 0 });
    hand(q, ch, 0.4, -32.4, 16, C.delft, { align: 'center', w: 3.1, shadow: 0.2, shake: 0.4 });
  };
  seat(e, 2, 80, 160, 0x5b5468, { h: 7 });
  put(e, { x: 46, y: 79, s: 1.14, rot: 0.02 }, cup('N', false));
  put(e, { x: -45, y: 80, s: 1.14, rot: -0.02 }, cup('L', true));
};

export const KITCHEN_A: Record<string, Recipe> = {
  'kitchen.pipes': pipes, 'kitchen.soup': soup, 'kitchen.salt': salt, 'kitchen.television': television, 'kitchen.plate': supper, 'kitchen.suitcase': suitcase, 'kitchen.train': train, 'kitchen.hook': hook,
  'kitchen.doll': doll, 'kitchen.milk': milkman, 'kitchen.casserole': casserole, 'kitchen.mitten': found, 'kitchen.wireless': wireless, 'kitchen.beans': beans, 'kitchen.eggcups': eggcups,
};
