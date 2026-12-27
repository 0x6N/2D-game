import type { Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { TAU, clamp, clamp01, lerp, pointInPolygon, smoothstep } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { type Emb, type Paint, Print, type StitchOpts, Weave } from '../emb.ts';
import { letter, measure } from '../lettering.ts';
import * as S from '../shape.ts';
import { C, LIT, along, bowl, edge, felt, fingers, foliage, fuzz, glass, hand, hatch, hoop, ink, metal, mitten, needle, paper, plate, pocket, put, rounded, ruled, scrawl, seat, steam, tag, tube, turn, twine, wood } from './kit.ts';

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

/** What a tap does in January. Hangs from (x,y). */
const icicle = (e: Emb, x: number, y: number, wd: number, l: number): void => {
  const a = wd / 2, p = [...S.curve(S.pts(x - a, y, x - a * 0.7, y + l * 0.35, x - a * 0.2, y + l * 0.72, x + 0.4, y + l)), ...S.curve(S.pts(x + 1, y + l, x + a * 0.55, y + l * 0.6, x + a * 0.6, y + l * 0.3, x + a, y))];
  e.satin(p, (px, _y, r) => mix(0xe9ebe2, 0x7f9bab, clamp01(0.42 + (px - x) / wd + (r - 0.5) * 0.3)), 1.571, { w: 1.9, len: 22, gloss: 1, shadow: 0.8 });
  ink(e, S.curve(S.pts(x + 0.8, y + l, x + a * 0.55, y + l * 0.6, x + a * 0.6, y + l * 0.3, x + a, y)), 0x5f7488, { w: 1.6, even: 0.7, shadow: 0 });
};

/** Dressed for Act Two, and much good may it do them. Something else that went missing is behind there too. */
const pipes: Recipe = (e) => {
  const X = -32, Y = 24, R = 9, cu = metal('copper'), brass = metal('brass'), crease: Rgb = 0xc9b38e, plum: Rgb = 0x7a4366;
  // brick-red wool, for the plumber to find
  for (const p of [S.pts(15, Y - 2, 19, Y - 17, 25, Y - 16, 24, Y), S.pts(1, Y, 0, Y - 17, 5, Y - 27, 13, Y - 26, 17, Y - 14, 17, Y)]) {
    const b = S.blob(p, 5);
    e.fabric(b, { color: 0x9c4a40, weave: Weave.Knit, pitch: 1.9, puff: 7, shadow: 0.9 });
    fuzz(e, b, 0xa9584c, { len: 2.4, every: 5, w: 0.9 });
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
  icicle(e, 79, Y + 26, 14, 39);
  icicle(e, 30, Y + 7, 9, 25);
  icicle(e, 21, Y + 7, 7, 13);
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
  icicle(e, -8, Y + 11, 8, 23);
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
  const carrot: Rgb = 0xd98a3a;
  seat(e, 2, 78, 168, 0x5b5468, { h: 8 });
  put(e, { x: -10, y: 68 }, () => plate(e, 78, 17));
  put(e, { x: -10, y: 66 }, () => bowl(e, 134, 62, { full: carrot }));
};

export const KITCHEN_A: Record<string, Recipe> = { 'kitchen.pipes': pipes, 'kitchen.soup': soup };
void [ramp, smoothstep, FONT, Print, letter, measure, along, edge, fingers, foliage, glass, mitten, needle, paper, pocket, rounded, ruled, scrawl, steam, twine, wood, bitten, dyed];
