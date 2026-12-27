import type { Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { TAU, clamp01, lerp } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { type Emb, type Paint, Print, Weave } from '../emb.ts';
import { type LetterOpts, letter } from '../lettering.ts';
import * as S from '../shape.ts';
import { C, LIT, NUMBER, TABBY, along, band, bowl, drape, edge, felt, fingers, hand, hoop, ink, metal, paper, pelt, pencil, plate, put, rounded, seat, tabby, tag, turn, twine, warp } from './kit.ts';

/** Printed type: small, clean, no fringe to it. */
const type = (e: Emb, t: string, x: number, y: number, size: number, color: Paint, o: Partial<LetterOpts> = {}): void =>
  letter(e, FONT, t, x, y, { size, color, angle: 1.571, w: 1.3, spacing: 0.95, gloss: 0.4, shadow: 0.08, jitter: 0.05, align: 'center', ...o });

/** Steam off something that has been kept hot: one slow double bend, fattest in the middle. */
const wisp = (e: Emb, x: number, y: number, h: number, sway: number, w = 3.6): void => {
  const p: S.Shape = [];
  for (let i = 0; i <= 26; i++) { const u = i / 26; p.push(x + Math.sin(u * 2.2 * Math.PI) * sway * (0.6 + 0.55 * u), y - u * h); }
  ink(e, p.map((v, i) => v + (i & 1 ? 1 : 1.7)), 0x9a93a6, { w: w * 0.8, even: 0.2, shadow: 0, len: 9 });
  ink(e, p, C.milk, { w, even: 0.2, shadow: 0.1, gloss: 0.7, len: 6.4 });
};

/** The big mixing bowl, turned over. Cane outside, with the diamonds on it: there is one in every kitchen, and it is always this one. */
const lid = (e: Emb, w: number, h: number): void => {
  const a = w / 2, cane: Rgb = 0xcb975a, tone = rounded(cane, 1.1), half = (v: number): number => a * (v < 0.4 ? lerp(1, 0.94, v / 0.4) : v < 0.8 ? lerp(0.94, 0.68, (v - 0.4) / 0.4) : lerp(0.68, 0.36, (v - 0.8) / 0.2));
  /** Round the side: u is -1 to 1 across the front, v is 0 at the rim and 1 at the foot. */
  const at = (u: number, v: number): [number, number] => [Math.sin(u * 1.5) * half(v), -v * h + Math.cos(u * 1.5) * a * 0.15 * (1 - v * 0.45)];
  const d = [...S.curve(S.pts(-a, 0, -a * 0.95, -h * 0.4, -a * 0.7, -h * 0.8, -a * 0.37, -h)), ...S.curve(S.pts(a * 0.37, -h, a * 0.7, -h * 0.8, a * 0.95, -h * 0.4, a, 0)), ...S.arc(0, 0, a, a * 0.16, 0, Math.PI, 18)];
  felt(e, d, cane, { puff: 20, shadow: 1 });
  e.satin(d, (x, y, r) => shade(tone(clamp01(0.5 + x / (2 * half(clamp01(-y / h))) + (r - 0.5) * 0.05)), -0.02 + y * -0.0007), 1.571, { w: 2.7, len: 60, gloss: 0.9, shadow: 0.1 });
  for (const [v, k] of [[0.33, 4], [0.61, 4]] as const) for (let i = -k; i <= k; i++) {
    const u = (i + (v > 0.5 ? 0.5 : 0)) * 0.225, q = 0.105, z = 0.125;
    if (Math.abs(u) > 0.96) continue;
    const p = [...at(u - q, v), ...at(u, v + z), ...at(u + q, v), ...at(u, v - z)], lit = 0.13 - Math.max(0, u) * 0.16;
    e.satin(p, (_x, _y, r) => shade(cane, lit + (r - 0.5) * 0.05), 1.571, { w: 2.2, gloss: 1, shadow: 0.7 });
    ink(e, S.pts(p[0]!, p[1]!, p[6]!, p[7]!, p[4]!, p[5]!), shade(cane, -0.2), { w: 1.8, even: 0.8, shadow: 0 });
  }
  const ring = (v: number, c: Rgb, t: number): void => { const p: S.Shape = []; for (let i = -10; i <= 10; i++) p.push(...at(i / 10, v)); ink(e, p, c, { w: t, even: 0.9, shadow: 0 }); };
  ring(0.13, shade(cane, -0.22), 2);
  ring(0.8, shade(cane, -0.2), 1.8);
  hoop(e, 0, -1, a, a * 0.16, 6.4, rounded(0xddb078, 1.1), 'front', { w: 2.3 });
  hoop(e, 0, -h - 1, a * 0.36, a * 0.09, 6, tone, 'front');
  e.satin(S.ellipse(0, -h - 4, a * 0.35, a * 0.08, 0, 18), 0xe9cfa0, 0, { w: 2 });
};
/** In the sort of capitals people do standing up. */
const supper: Recipe = (e) => {
  seat(e, 2, 80, 168, 0x5b5468, { h: 7, n: 3 });
  // a clean tea towel, folded in four
  put(e, { x: 0, y: 73, rot: -0.02 }, () => {
    const cloth = S.pts(-84, -7, 82, -9, 88, 12, -90, 14);
    e.fabric(cloth, { color: 0xf3ead6, print: Print.Gingham, color2: C.delft, scale: 15, puff: 5, lift: 0.8, shadow: 1 });
    ink(e, S.curve(S.pts(-89, 10, -30, 8.6, 30, 8, 87, 8.4)), 0x3f638c, { w: 2, even: 0.8 });
    e.back(S.pts(-90, 13.6, 88, 11.8), 0xf8f1e0, { w: 2.2, len: 6 });
  });
  put(e, { x: -4, y: 60, rot: 0.008 }, () => {
    plate(e, 80, 17);
    hoop(e, 0, 1.6, 80, 17, 3.8, rounded(0xefe8d8, 0.9), 'front', { w: 2.8 });
  });
  // there are carrots in it. They were supposed to stay hidden
  for (const [x, y, c] of [[-52, 66, 0xcf7a3e], [-41, 70, 0xd98a48]] as const) { felt(e, S.ellipse(x, y, 7.4, 5.4, 0.2, 18), shade(c, -0.08), { puff: 3, shadow: 0.9 }); e.satin(S.ellipse(x, y - 0.8, 7, 4.8, 0.2, 18), (_x, _y, r) => shade(c, 0.03 + (r - 0.5) * 0.08), 0.3, { w: 2, shadow: 0.1, gloss: 0.7 }); }
  put(e, { x: -8, y: 57, rot: 0.03 }, () => {
    lid(e, 122, 74);
  });
  // still warm
  wisp(e, -77, 44, 78, 6.4, 4.4);
  wisp(e, -62, 16, 74, -6.6, 4.6);
  wisp(e, 57, 6, 80, 7, 4.6);
  wisp(e, 75, 38, 66, -6, 4.2);
  // and an explanation
  put(e, { x: 37, y: 48, rot: -0.085 }, () => {
    paper(e, 90, 57, { c: C.milk, puff: 3, shadow: 1 });
    hand(e, 'NOT FOR', -0.6, -4.6, 14.8, C.ink, { align: 'center', w: 2.8 });
    hand(e, 'YOU', -1, 18.6, 16.6, C.ink, { align: 'center', w: 3.1 });
    e.stem(S.curve(S.pts(-21, 24, 0, 22.8, 22, 23.6)), C.ink, { w: 2.2, len: 6, shadow: 0.1 });
  });
};

/** Ten past ten. It is not ten past ten, but it suits him. */
const clock: Recipe = (e) => {
  const X = -3, Y = -4, R = 74, brass = metal('brass'), paint: Rgb = C.duck, at = (a: number, r: number): [number, number] => [X + Math.sin(a) * r, Y - Math.cos(a) * r];
  // enamel, with a rim to it
  felt(e, S.ellipse(X, Y, R + 9, R + 9, 0, 60), shade(paint, -0.12), { puff: 9, shadow: 1 });
  e.satinPath(S.ellipse(X, Y, R + 2, R + 2, 0, 80), 14, (x, y, r) => shade(paint, 0.12 - 0.3 * clamp01(0.5 + ((x - X) * 0.6 + (y - Y) * 0.8) / 168) + (r - 0.5) * 0.04), { w: 3.1, closed: true, slant: 0.05, gloss: 0.9, shadow: 0.2 });
  e.fabric(S.ellipse(X, Y, R - 5, R - 5, 0, 56), { color: 0xf8f0dc, weave: Weave.Felt, puff: 5, lift: -0.6, shadow: 0, pitch: 1.3, gloss: 0.2 });
  e.satinPath(S.ellipse(X, Y, R - 5, R - 5, 0, 70), 3.4, (x, y) => brass(clamp01(0.45 + ((x - X) * 0.5 + (y - Y) * 0.7) / 130)), { w: 1.9, closed: true, gloss: 1, shadow: 0.6 });
  for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU, h = i % 5 === 0; e.line(...at(a, R - 9.4), ...at(a, R - (h ? 14 : 12)), C.ink, { w: h ? 2.4 : 1.4, shadow: 0 }); }
  for (let i = 1; i <= 12; i++) { const [x, y] = at((i / 12) * TAU, R - 24); type(e, String(i), x, y + 7, 20, C.ink, { w: 1.7, spacing: 1.2 }); }
  // roses, painted on, just where the cheeks would be; two winding holes; and the maker's name
  for (const s of [-1, 1]) { for (const g of [2.4, 0.7]) e.satin(S.leaf(X + s * 28, Y + 7, 8, 4, g), 0x9aab78, g, { w: 1.4, shadow: 0 }); e.flower(X + s * 28, Y + 6, 6.2, (_x, _y, r) => shade(0xe3a595, (r - 0.5) * 0.08), 0xc2766a, 6, { w: 1.9, shadow: 0.1 }); }
  for (const s of [-1, 1]) {
    e.satin(S.ellipse(X + s * 15.5, Y - 21, 5.4, 6.4, 0, 18), 0x2a2230, 0, { w: 1.9, shadow: 0 });
    e.satinPath(S.ellipse(X + s * 15.5, Y - 21, 6.6, 7.6, 0, 26), 3, (x, y) => brass(clamp01(0.4 + (x - X - s * 15.5 + y - Y + 21) / 18)), { w: 1.7, closed: true, gloss: 1, shadow: 0.4 });
    e.line(X + s * 15.5 - 2.4, Y - 24, X + s * 15.5 - 1.2, Y - 25, C.milk, { w: 2, shadow: 0, gloss: 1 });
  }
  warp(e, (x, y) => { const a = x / 36; return [X + Math.sin(a) * (41 + y), Y - 1 + Math.cos(a) * (41 + y)]; }, () => type(e, 'EIGHT DAY', 0, 0, 13, C.madder, { w: 1.5, spacing: 1.05, tracking: 5 }));
  // the hands, waxed
  const arm = (a: number, l: number, w: number): void => {
    const c = Math.sin(a), n = -Math.cos(a), k = a > Math.PI ? 1 : -1, p = S.curve(S.pts(X - c * 8, Y - n * 8, X + c * l * 0.35 + n * 5 * k, Y + n * l * 0.35 - c * 5 * k, X + c * l * 0.75 + n * 3 * k, Y + n * l * 0.75 - c * 3 * k, X + c * l, Y + n * l));
    e.satinPath(p, (t) => w * (0.35 + 0.65 * Math.sin(Math.PI * clamp01(0.12 + t * 0.86)) ** 0.8), (_x, _y, r) => shade(C.ink, 0.03 + (r - 0.5) * 0.07), { w: 1.9, slant: 0.6, gloss: 0.8, shadow: 0.8 });
  };
  arm((10 + 10 / 60) / 12 * TAU, 38, 11);
  arm(10 / 60 * TAU, 55, 9.4);
  e.bead(X, Y, 6, 0xdcaa50, { shadow: 0.9 });
  // so that nobody is late for school
  put(e, { x: 55, y: 71, rot: -0.13 }, () => {
    paper(e, 70, 30, { c: 0xf6dfae, puff: 3, shadow: 1 });
    hand(e, '10 FAST', 0, 6.2, 12.6, C.ink, { align: 'center', w: 2.3 });
  });
};

/** You could ask her to move. */
const cat: Recipe = (e) => put(e, { x: -2, y: -1, s: 0.98 }, () => {
  const ear = 0x74563f;
  // the square. This is all of it
  const sq = S.pts(-24, 52, 45, 50, 53, 89, -32, 91);
  e.fabric(sq, { color: 0xf1e2cd, print: Print.Gingham, color2: C.rose, scale: 13, puff: 6, lift: 0.7, shadow: 0.9 });
  e.blanket(sq, C.delft, { w: 2, spacing: 7, depth: 6 });
  // the rest of the picture
  const body = S.blob(S.pts(-58, -12, -40, -44, -8, -63, 34, -62, 65, -40, 82, -4, 85, 30, 77, 56, 50, 64, 6, 61, -36, 65, -64, 66, -80, 46, -78, 14), 6), coat = tabby(8, -126, { stripe: 19, fade: 190, tone: (x, y) => 0.035 - 0.0011 * Math.max(0, x - 20) - 0.0014 * Math.max(0, y - 10) - 0.05 * clamp01((-x - 10) / 60) * clamp01((y + 10) / 30) });
  const HX = -44, HY = 17, tilt = -0.12, head = S.blob(S.pts(0, -30, -17, -32, -33, -20, -40, 0, -34, 18, -18, 29, 0, 31, 18, 29, 34, 18, 40, 0, 33, -20, 17, -32), 6);
  felt(e, body, 0x8a6b4d, { puff: 40, lift: 1, shadow: 1 });
  pelt(e, S.offset(body, -2), coat.c, coat.dir, { w: 3.5, len: 15, lie: 1.57, but: S.xf(S.offset(head, -5), { x: HX, y: HY }) });
  // haunch
  ink(e, S.curve(S.pts(22, 56, 17, 30, 31, 6, 56, 0)), TABBY.dark, { w: 3, even: 0.3, shadow: 0.1 });
  const paw = (x: number, y: number, w: number, a: number): void => put(e, { x, y, rot: a }, () => {
    const p = S.blob(S.pts(-w, 0, -w * 0.8, -7, 0, -9, w * 0.9, -7, w, 1, w * 0.7, 7, 0, 8, -w * 0.8, 7), 5);
    felt(e, p, 0xdccbae, { puff: 7, shadow: 1 });
    pelt(e, S.offset(p, -1), (px, _y, r) => shade(TABBY.cream, -0.04 - 0.05 * clamp01(px / w) - r * 0.06), () => Math.PI, { w: 2.6, len: 9, lie: Math.PI });
    for (const k of [-0.3, 0.22]) e.line(-w * 0.95, k * 9, -w * 0.45, k * 7, 0x8a6b4d, { w: 1.8, shadow: 0 });
  });
  // tail, brought round to keep the draught out
  const tail = S.curve(S.pts(78, 26, 84, 46, 76, 63, 56, 71, 38, 70), 10);
  e.satinPath(tail, (t) => 15.5 - t * 3, (x, y, r) => { const d = Math.atan2(y - 34, x - 48) * 3.4 + (r - 0.5) * 0.3; return d > 5.7 || Math.abs((d % 2) + 2) % 2 < 0.8 ? shade(TABBY.dark, r * 0.06) : mix(TABBY.mid, TABBY.light, r); }, { w: 2.8, slant: 0.9, jitter: 0.8, shadow: 0.6 });
  // the front end
  paw(-68, 59, 15, 0.12);
  paw(-37, 64, 15, 0);
  put(e, { x: HX, y: HY, rot: tilt }, () => {
    for (const s of [-1, 1]) {
      const o = S.blob(S.pts(s * 37, -12, s * 38, -30, s * 33, -47, s * 21, -37, s * 10, -27, s * 22, -14), 5), i = S.blob(S.pts(s * 33, -18, s * 33.6, -31, s * 31, -40, s * 24, -33, s * 18, -25), 5);
      felt(e, o, ear, { puff: 6, shadow: 1 });
      pelt(e, o, (_x, _y, r) => mix(TABBY.dark, TABBY.mid, 0.2 + r * 0.8), () => -1.4 - s * 0.35, { w: 2.6, len: 9, lie: -1.5, but: i });
      e.satin(i, (_x, y, r) => shade(TABBY.ear, (y + 30) * 0.004 + (r - 0.5) * 0.06), -1.3 - s * 0.4, { w: 2, shadow: 0.1 });
    }
    felt(e, head, 0x8a6b4d, { puff: 22, lift: 1, shadow: 1 });
    pelt(e, S.offset(head, -1.5), (x, y, r) => {
      const n = r - 0.5, ax = Math.abs(x), pale = Math.min(Math.hypot(x / 18, (y - 15) / 11), Math.hypot(x / (3 + clamp01((y + 16) / 22) * 7), Math.max(0, -(y + 16)) / 3 + 0.01));
      if (pale + n * 0.25 < 1) return shade(TABBY.cream, -0.05 * r - 0.02 * clamp01((y - 14) / 12));
      const brow = y < -7 && (Math.abs(ax - 8 - (y + 8) * -0.12) < 2.6 || Math.abs(ax - 20 - (y + 8) * -0.1) < 2.4), cheek = ax > 21 && y > -4 && Math.abs(((y - ax * 0.22 + 60) % 9) - 4.5) < 1.9;
      return shade(brow || cheek ? mix(TABBY.dark, TABBY.mid, r * 0.35) : mix(TABBY.mid, TABBY.light, 0.3 + r * 0.7), 0.02 - 0.0016 * Math.max(0, x) - 0.0014 * Math.max(0, y));
    }, (x, y) => Math.atan2(y - 7, x * 1.2), { w: 3, len: 10, lie: -1.57 });
    // asleep
    for (const s of [-1, 1]) {
      ink(e, S.curve(S.pts(s * 9.6, 0, s * 15, 5.6, s * 22, 6, s * 29, 0.6)), 0x2b2126, { w: 3, even: 0.7 });
      e.line(s * 27, 3, s * 31.4, 6.4, 0x2b2126, { w: 2, shadow: 0 });
    }
    e.stem(S.pts(0, 14, 0, 19), 0x2b2126, { w: 2, len: 4 });
    for (const s of [-1, 1]) ink(e, S.curve(S.pts(0, 19, s * 4, 23, s * 10, 21.6)), 0x2b2126, { w: 2.1, even: 0.6 });
    e.satin(S.blob(S.pts(-5, 9.6, 0, 8.6, 5, 9.6, 3.4, 13.4, 0, 15.6, -3.4, 13.4), 4), (_x, y, r) => shade(TABBY.nose, (11 - y) * 0.02 + (r - 0.5) * 0.04), 0, { w: 1.7, gloss: 1, shadow: 0.4 });
    for (const s of [-1, 1]) for (const [y0, y1, l] of [[14, 9, 31], [16.6, 17, 33], [19, 25, 29]] as const) ink(e, S.curve(S.pts(s * 13, y0, s * (13 + l * 0.5), (y0 + y1) / 2 - 1.4, s * (13 + l), y1)), C.milk, { w: 1.7, even: 0.4, gloss: 0.9, len: 9 });
  });
});

/** One and nine. */
const bingo: Recipe = (e) => {
  const K = 30, x0 = -75, y0 = -31, cx = (i: number): number => x0 + (i + 0.5) * K, cy = (j: number): number => y0 + (j + 0.5) * K;
  put(e, { x: -2, y: -3, rot: -0.035 }, () => {
    paper(e, 168, 150, { c: 0xf8ecd0, puff: 3, shadow: 1 });
    const head = S.rect(-79, -70, 158, 35, 2);
    felt(e, head, C.plum, { puff: 3, shadow: 0.3 });
    e.satin(head, (_x, y, r) => shade(C.plum, 0.05 - (y + 52) * 0.004 + (r - 0.5) * 0.05), 1.571, { w: 2.7, len: 38, gloss: 0.6, shadow: 0.1 });
    type(e, 'BINGO', 0, -40.4, 38, C.butter, { w: 1.9, spacing: 1.4, tracking: 12, shadow: 0.6, gloss: 0.8 });
    for (let i = 0; i <= 5; i++) e.back(S.pts(x0 + i * K, y0, x0 + i * K, y0 + 3 * K), C.plum, { w: 1.7, len: 7.5, shadow: 0.05 });
    for (let j = 0; j <= 3; j++) e.back(S.pts(x0, y0 + j * K, x0 + 5 * K, y0 + j * K), C.plum, { w: 1.7, len: 7.5, shadow: 0.05 });
    const no = [['4', '11', '35', '52', '88'], ['7', '27', '40', '19', '71'], ['2', '16', '33', '64', '90']];
    no.forEach((row, j) => row.forEach((t, i) => type(e, t, cx(i), cy(j) + (t === '19' ? 8 : 6.2), t === '19' ? 25 : 17.4, C.ink, { w: 1.6, spacing: t === '19' ? 1.1 : 1.35 })));
    // whatever was in the tin
    const lot: [number, number, number, number, Rgb, number, Rgb][] = [
      [0, 0, 11.4, 4, C.madder, 0.3, C.cream], [1, 0, 12.6, 2, 0xe6cf9e, 0.8, C.conker], [2, 0, 10.4, 4, C.duck, 0.1, C.cream], [3, 0, 12.4, 4, C.conker, 0.7, C.butter], [4, 0, 11, 2, C.milk, -0.4, C.delft],
      [0, 1, 12.4, 2, C.delft, 0.2, C.cream], [1, 1, 10.6, 4, C.honey, 0.5, C.bark], [2, 1, 12, 4, 0x4a4152, 0.9, C.oat], [4, 1, 12.6, 4, C.rose, 0.3, C.cream],
      [0, 2, 10.8, 4, C.milk, 0.6, C.madder], [1, 2, 12.4, 2, C.bottle, -0.5, C.butter], [2, 2, 11.6, 2, C.coral, 0.4, C.cream], [3, 2, 12.6, 4, C.lilac, 0.2, C.plum], [4, 2, 11, 2, C.biscuit, 1, C.bark],
    ];
    for (const [i, j, r, n, c, a, th] of lot) e.button(cx(i) + (e.rnd() - 0.5) * 4.6, cy(j) + (e.rnd() - 0.5) * 4, r, c, n, a, th, { shadow: 1 });
  });
  // ready
  e.button(74, 73, 13.6, C.moss, 4, 0.5, C.cream, { shadow: 1 });
};

/** It puts a great deal into it. */
const telephone: Recipe = (e) => {
  const bake: Rgb = 0x2e2527, lead: Rgb = 0x5f5c64, X = 2, D = 38, black = ramp([[0, 0x4a3f43], [0.1, 0x3a3033], [0.2, 0x9a8d92], [0.3, 0x45393d], [0.55, 0x2b2225], [0.82, 0x211a1d], [0.92, 0x594c51], [1, 0x2a2124]]), chrome = metal('steel');
  // the last of the old wallpaper. Somebody has gone very carefully round it
  const wall = S.pts(-86, -89, -30, -91, 40, -90, 88, -91, 86, -70, 89, -48, 85, -24, 60, -20, -60, -18, -88, -22, -85, -46, -89, -66);
  e.fabric(wall, { color: 0xe6dfc6, weave: Weave.Linen, print: Print.Stripes, color2: 0xdcd5b8, color3: 0xc6caa6, scale: 34.6, puff: 3, lift: 0.5, shadow: 0.9, pitch: 1.3 });
  for (const [x, y, f] of [[-73, -79, 1], [73, -79, -1], [-76, -38, -1], [77, -36, 1]] as const) {
    e.stem(S.curve(S.pts(x - 8 * f, y + 9, x - 3 * f, y + 4, x, y)), 0x8d9c6c, { w: 1.7, len: 5, shadow: 0.1 });
    e.satin(S.leaf(x - 4 * f, y + 5, 9, 4.4, f > 0 ? -0.1 : 3.2), 0x9aab78, 0.3, { w: 1.5, shadow: 0.1 });
    e.satin(S.ellipse(x, y - 1, 5, 4.6), (_x, _y, r) => mix(0xdcae9c, 0xc2897a, r), f * 0.6, { w: 1.5, shadow: 0.2 });
    e.knot(x, y - 1, 1.6, 0xa9685f, { shadow: 0 });
  }
  seat(e, X + 3, 84, 164, 0x5b5468, { h: 6, n: 2 });
  // the flex
  for (const [o, c, w] of [[1.6, 0x2a2124, 5], [0, 0x6b4a3a, 4.2]] as const) e.stem(S.curve(S.pts(X - 66, 82 + o, X - 84, 78 + o, X - 86, 52 + o, X - 78, 24 + o, X - 79, 0 + o)), c, { w, len: o ? 14 : 9, shadow: o ? 0.5 : 0.2 });
  // body: shoulders up
  const wide = (y: number): number => y > 60 ? lerp(58, 68, (y - 60) / 24) : y > 14 ? lerp(43, 58, ((y - 14) / 46) ** 1.25) : lerp(37, 43, clamp01((y + 14) / 28));
  const side: S.Shape = [];
  for (let y = -14; y <= 82; y += 6) side.push(wide(y), y);
  const body = [...S.mirrorX(side), ...side].map((v, i) => (i & 1 ? v : v + X));
  e.fabric(body, { color: bake, weave: Weave.Silk, puff: 20, lift: 1.1, gloss: 0.9, shadow: 1, pitch: 2.4 });
  e.satin(body, (x, y, r) => shade(black(clamp01(0.5 + (x - X) / (2 * wide(y)) + (r - 0.5) * 0.03)), (r - 0.5) * 0.03 - 0.02 * clamp01((y - 40) / 40)), 1.571, { w: 2.9, len: 48, gloss: 0.9, shadow: 0.1 });
  const foot = S.rect(X - 74, 76, 148, 11, 4);
  felt(e, foot, 0x251d20, { weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 0.9, shadow: 0.9 });
  e.back(S.pts(X - 69, 78.6, X + 69, 78.6), 0x9a8d92, { w: 1.8, len: 10, shadow: 0, gloss: 1 });
  // the dial
  felt(e, S.ellipse(X, D, 37, 37, 0, 40), 0x1b1518, { puff: 3, shadow: 0 });
  e.satinPath(S.ellipse(X, D, 34.6, 34.6, 0, 50), 4.6, (x, y) => chrome(clamp01(0.42 + ((x - X) * 0.5 + (y - D) * 0.7) / 66)), { w: 1.8, closed: true, gloss: 1, shadow: 0.5 });
  felt(e, S.ellipse(X, D, 32.6, 32.6, 0, 40), 0xf3ead6, { puff: 2, lift: -0.5, shadow: 0 });
  const hole = (d: number): number => -0.72 - ((d + 9) % 10) * 0.485, holes = Array.from({ length: 10 }, (_, d) => S.ellipse(X + Math.cos(hole(d)) * 23.4, D + Math.sin(hole(d)) * 23.4, 5.3, 5.3, 0, 16));
  for (let d = 0; d < 10; d++) hand(e, String(d), X + Math.cos(hole(d)) * 23.4, D + Math.sin(hole(d)) * 23.4 + 3.3, 6.6, C.ink, { align: 'center', w: 1.25, shake: 0.4 });
  e.satin([S.ellipse(X, D, 31, 31, 0, 46), ...holes], (x, y, r) => chrome(clamp01(0.5 + 0.24 * Math.sin(Math.atan2(y - D, x - X) * 2 + 0.7) + ((x - X) * 0.4 + (y - D) * 0.6) / 110 + (r - 0.5) * 0.08)), -0.5, { w: 2.1, len: 70, gloss: 0.8, shadow: 0.4, twist: 0.1 });
  for (const h of holes) e.back(h, 0x59626f, { w: 1.3, len: 3.4, closed: true, shadow: 0.2, gloss: 1 });
  felt(e, S.ellipse(X, D, 11.4, 11.4, 0, 24), 0xf3ead6, { puff: 2, shadow: 0.6 });
  type(e, 'TERN', X, D - 0.6, 7.6, C.ink, { w: 1, spacing: 0.7 });
  type(e, '204', X, D + 6.8, 7.6, C.ink, { w: 1, spacing: 0.7 });
  e.satinPath(S.pts(X + 35, D + 21, X + 24, D + 13), (t) => 6 - t * 1.8, (_x, y) => chrome(clamp01(0.2 + (y - D - 10) / 24)), { w: 1.6, gloss: 1, shadow: 0.9 });
  // and the receiver, exactly where it was left
  for (const s of [-1, 1]) e.fabric(S.blob(S.pts(X + s * 18, -10, X + s * 20, -25, X + s * 27, -29, X + s * 33, -25, X + s * 35, -10), 5), { color: bake, weave: Weave.Silk, puff: 6, lift: 1.1, gloss: 0.9, shadow: 0.9 });
  const cap = (s: number): void => {
    const c = S.blob(S.pts(X + s * 47, -31, X + s * 66, -31, X + s * 78, -20, X + s * 82, -7, X + s * 46, -4, X + s * 44, -16), 6);
    e.fabric(c, { color: bake, weave: Weave.Silk, puff: 12, lift: 1.1, gloss: 0.9, shadow: 1 });
    e.satin(c, (x, y, r) => shade(black(clamp01(0.5 + (x - X - s * 63) / 42 + (y + 16) / 90)), (r - 0.5) * 0.03), 1.45 * s, { w: 2.2, len: 30, gloss: 0.9, shadow: 0.1 });
    e.satinPath(S.curve(S.pts(X + s * 43, -4.6, X + s * 63, -1.6, X + s * 84, -6.4)), 6.6, (_x, y, r) => shade(0x4b3f43, -(y + 4) * 0.025 + (r - 0.5) * 0.05), { w: 1.8, slant: 0.05, gloss: 1, shadow: 0.7 });
  };
  cap(-1);
  cap(1);
  const grip = S.curve(S.pts(X - 74, -24, X - 52, -33, X, -39, X + 52, -33, X + 74, -24));
  e.satinPath(grip, (t) => 13 + 4 * Math.abs(t - 0.5), (_x, _y, r) => shade(0x352b2e, (r - 0.5) * 0.06), { w: 2.7, slant: 0.05, gloss: 0.8, shadow: 0.9 });
  ink(e, grip.map((v, i) => (i & 1 ? v - 3.4 : v)), 0xa99ca1, { w: 3, even: 0.2, gloss: 1, shadow: 0 });
  // an L, and eleven figures
  put(e, { x: 0, y: -57, rot: -0.02 }, () => {
    hand(e, `L ${NUMBER}`, 0, 0, 14.4, lead, { align: 'center', w: 2.2, slope: 0.08, gloss: 0.4 });
    e.stem(S.curve(S.pts(-46, 6, 6, 4.6, 63, 5.6)), lead, { w: 1.7, len: 7, shadow: 0 });
  });
};

/** The oven light has been left on. It is not on for the plate up here. */
const again: Recipe = (e) => {
  const enamel: Rgb = 0x9dbfb0, trim: Rgb = 0xf1e8d2, steel = metal('steel'), T = 4, B = 80;
  seat(e, -6, 86, 160, 0x5b5468, { h: 5, n: 2 });
  for (const x of [-72, 58]) felt(e, S.rect(x - 8, B - 3, 16, 10, 3), 0x35313c, { puff: 4, shadow: 0.9 });
  // a very small cooker
  const box = S.blob(S.pts(-86, T + 3, -82, T, -8, T - 1, 70, T, 74, T + 4, 75, 42, 73, B - 2, 70, B + 1, -8, B + 2, -82, B + 1, -86, B - 3, -87, 42), 4);
  felt(e, box, enamel, { puff: 10, lift: 1, shadow: 1 });
  turn(e, box, shade(enamel, -0.12), { depth: 10, w: 2.4, wrap: 0 });
  e.satin(S.pts(-87, T - 1, 75, T - 2, 78, T + 7, -90, T + 8), (_x, y, r) => shade(trim, 0.03 - (y - T) * 0.018 + (r - 0.5) * 0.03), 0, { w: 2.2, len: 50, gloss: 0.8, shadow: 0.6 });
  // the door, and what can be seen through it
  const door = S.rect(-79, T + 14, 114, B - T - 20, 5), glassy = S.rect(-68, T + 29, 92, 35, 4);
  felt(e, door, trim, { puff: 5, lift: 0.9, shadow: 0.9 });
  e.satin(glassy, (x, y, r) => mix(0xfbe7a4, 0xd9822c, clamp01(Math.hypot((x + 22) / 60, (y - 38) / 34) ** 1.4 * 0.95 + (r - 0.5) * 0.14)), 0, { w: 2.4, len: 40, gloss: 0.9, shadow: 0 });
  for (const y of [T + 40, T + 59]) e.back(S.pts(-67, y, 23, y), 0x7c4a26, { w: 1.9, len: 9, shadow: 0 });
  for (let x = -60; x < 22; x += 11) e.line(x, T + 58, x, T + 62, 0x7c4a26, { w: 1.6, shadow: 0 });
  // something in there. It is not very big
  e.satin(S.ellipse(-22, T + 57, 15, 2.6, 0, 20), 0x5a3420, 0, { w: 1.7, shadow: 0 });
  e.satin(S.blob(S.pts(-29.6, T + 56, -28.4, T + 47, -25, T + 42.6, -19, T + 42.6, -15.6, T + 47, -14.4, T + 56), 5), (x, _y, r) => shade(0x5a3420, x < -24 ? 0.13 : (r - 0.5) * 0.05), 1.571, { w: 1.8, shadow: 0 });
  ink(e, glassy, 0x8a6440, { closed: true, w: 2.6, even: 0.8, shadow: 0.2 });
  e.satinPath(S.pts(-66, T + 21.4, 22, T + 21), 5, (x, y, r) => steel(clamp01(0.35 + (y - T - 21) / 8 + (r - 0.5) * 0.2 + x * 0.001)), { w: 2, slant: 0, gloss: 1, shadow: 1 });
  for (const y of [T + 24, T + 51]) {
    e.satinPath(S.ellipse(54, y, 9.4, 9.4, 0, 28), 4, (x, q) => steel(clamp01(0.4 + (x - 54 + q - y) / 34)), { w: 1.8, closed: true, gloss: 1, shadow: 0.8 });
    felt(e, S.ellipse(54, y, 8, 8, 0, 20), 0x35313c, { puff: 5, shadow: 0 });
    e.line(54, y, y < 40 ? 60 : 54, y < 40 ? y + 1 : y - 7, C.cream, { w: 2.4, shadow: 0.1 });
  }
  // the other one, where it was
  put(e, { x: -26, y: -4 }, () => {
    plate(e, 58, 9);
    hoop(e, 0, 1.2, 58, 9, 3, rounded(0xefe8d8, 0.9), 'front', { w: 2.8 });
  });
  put(e, { x: -29, y: -6, rot: -0.025 }, () => lid(e, 88, 50));
  wisp(e, -83, -18, 54, 5.4, 4);
  wisp(e, -30, -62, 29, 4.6, 4);
  // the same capitals, and a line underneath
  put(e, { x: 42, y: -41, rot: 0.055 }, () => {
    paper(e, 82, 82, { c: C.milk, puff: 3, shadow: 1 });
    hand(e, 'NOT FOR', 0, -21, 13, C.ink, { align: 'center', w: 2.5 });
    hand(e, 'YOU.', 0, -2.6, 13.4, C.ink, { align: 'center', w: 2.6 });
    hand(e, 'YOURS IS', 0, 16, 10, C.delft, { align: 'center', w: 2 });
    hand(e, 'IN THE OVEN', 0, 32, 9.2, C.delft, { align: 'center', w: 1.9 });
  });
};

/** Wire, bent: one long stitch of steel with a light along it. */
const wire = (e: Emb, p: S.Shape, w: number, k = 0): void => {
  const steel = metal('steel'), q = S.curve(p, 7);
  e.satinPath(q, w, (x, y, r) => shade(steel(clamp01(0.5 + 0.2 * Math.sin((x + y) * 0.09) + (r - 0.5) * 0.12)), k), { w: 2.4, slant: 0.1, gloss: 1, shadow: 1 });
  ink(e, q.map((v, i) => v - w * (i & 1 ? 0.2 : 0.14)), 0xf4f4ee, { w: w * 0.3, even: 0.4, gloss: 1, shadow: 0 });
};
/** They are perfectly all right as they are. */
const hook: Recipe = (e) => {
  const rose: Rgb = 0xb3686b, plum: Rgb = 0x643245, lace: Rgb = 0xf6ecd8, waist = (u: number): number => lerp(-65, 69, u), drop = (u: number): number => lerp(-32, -20, u);
  const hem = S.curve(S.pts(-91, 70, -66, 80, -36, 76, -6, 83, 26, 78, 58, 84, 91, 72)), hy = (x: number): number => { for (let i = 2; i < hem.length; i += 2) if (hem[i]! >= x) return lerp(hem[i - 1]!, hem[i + 1]!, (x - hem[i - 2]!) / (hem[i]! - hem[i - 2]! || 1)); return 72; };
  // a frill of petticoat all along the bottom
  for (let i = 0; i < 17; i++) { const x = lerp(-82, 82, i / 16); e.satinPath(S.arc(x, hy(x) - 1, 5.6, 9, 0, Math.PI, 7), 5, (_x, _y, r) => shade(lace, (r - 0.5) * 0.09), { w: 2.6, shadow: 0.6 }); }
  // the skirt: all one piece, and gathered on to its band
  const skirt = [...S.curve(S.pts(-65, -36, -76, 4, -85, 40, -91, 70)), ...hem, ...S.curve(S.pts(91, 72, 87, 42, 80, 8, 69, -26))];
  e.fabric(skirt, { color: rose, weave: Weave.Felt, puff: 15, lift: 0.95, shadow: 1 });
  // where it does not meet: down as far as the last stitch that held
  const top = 30, gape = (y: number): number => 12.5 * clamp01((top - y) / 60) ** 0.8, mid = (y: number): number => 2 + (y + 30) * -0.03;
  const N = 66;
  for (let i = 0; i <= N; i++) {
    const u = i / N, x0 = waist(u), y0 = drop(u), x1 = lerp(-90, 90, u), y1 = hy(x1) - 0.6, at = (s: number): [number, number] => [lerp(x0, x1, s ** 0.86), lerp(y0, y1, s)];
    let s0 = 0;
    for (; s0 < 0.6; s0 += 0.02) { const [x, y] = at(s0); if (Math.abs(x - mid(y)) > gape(y)) break; }
    const t = ((u * 9.2 + 0.1) % 1), fold = 0.13 * Math.exp(-(((t - 0.28) / 0.18) ** 2)) - 0.17 * Math.exp(-(((t - 0.8) / 0.16) ** 2)) + (u - 0.45) * -0.05, cut = [s0, lerp(s0, 1, 0.2 + e.rnd() * 0.3), lerp(s0, 1, 0.56 + e.rnd() * 0.3), 1];
    for (let k = 0; k < 3; k++) { const a = at(cut[k]!), b = at(cut[k + 1]!); e.line(a[0], a[1], b[0], b[1], shade(rose, fold * (0.55 + 0.45 * cut[k + 1]!) - (k === 0 ? 0.05 : 0) + (e.rnd() - 0.5) * 0.03), { w: 3.3, gloss: 0.5, shadow: 0.2 }); }
  }
  // two rows of braid, to match the band
  for (const [d, c, w] of [[17, plum, 3], [9.5, 0xe6b9a8, 1.9]] as const) { const p: S.Shape = []; for (let x = -87 + d * 0.16; x <= 87 - d * 0.1; x += 5) p.push(x, hy(x) - d); w > 2.4 ? e.chain(p, c, 9, { w: 2.5, shadow: 0.5 }) : e.stem(p, c, { w, shadow: 0.3 }); }
  // what has been showing since act one
  const bare: S.Shape = []; for (let y = -34; y <= top; y += 6) bare.push(mid(y) - gape(y), y); for (let y = top; y >= -28; y -= 6) bare.push(mid(y) + gape(y), y);
  felt(e, bare, 0xf3e8d0, { puff: 3, lift: -0.5, shadow: 0 });
  for (const [x, y] of [[-3, -22], [8, -14], [0, -6], [6, 4], [2, 14]] as const) e.knot(x, y, 2, 0x8fb0bd, { shadow: 0.3 });
  for (const s of [-1, 1]) { const p: S.Shape = []; for (let y = -34; y <= top + 1; y += 5) p.push(mid(y) + s * (gape(y) + 0.8), y); e.satinPath(p, 5, (_x, _y, r) => shade(plum, 0.05 + (r - 0.5) * 0.06), { w: 2.4, slant: 0.1, shadow: 0.8 }); }
  for (const d of [-2.4, 0, 2.4]) e.line(-5, top + 3 + d, 8, top + 2.4 + d, C.cream, { w: 2, shadow: 0.5 });
  // the waistband: both ends of it
  const end = (s: number, y: number, a: number): void => put(e, { x: 2 + s * 42.6, y, rot: a }, () => {
    const p = S.rect(-39, -29, 78, 58, 5);
    felt(e, p, plum, { puff: 8, lift: 0.9, shadow: 1 });
    turn(e, p, shade(plum, -0.09), { depth: 7, w: 2.4 });
    for (const q of [-24.4, 24.4]) e.run(S.pts(-35, q, 35, q), 0xe6b9a8, { w: 1.9, len: 5.6, gap: 3.8, shadow: 0.2 });
  });
  end(-1, -58, -0.05);
  end(1, -46, 0.085);
  const sewn = (x: number, y: number, out: number, n = 3): void => { for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.75; e.line(x, y, x + Math.cos(a) * 11.4 * out, y + Math.sin(a) * 11.4, C.cream, { w: 2.6, shadow: 0.6 }); } };
  // the hook, with his back to her
  put(e, { x: -41.6, y: -60.6, rot: -0.05, s: 0.93 }, () => {
    for (const [y, k] of [[21, 1], [5, -1]] as const) wire(e, S.pts(-6, 13 + k * 3, 8, 13 + k * 4, 17, y + k * 5, 27, y + k * 5, 32, y, 27, y - k * 6, 18, y - k * 5, 15, y - k), 5.4, 0);
    for (const k of [3.4, -3.4]) wire(e, S.pts(-2, 13 + k, -16, 13 + k, -27 - k * 0.3, 11 + k * 0.9, -35 - k, 3, -34 - k, -8, -25 - k * 0.4, -16 - k * 0.8, -12, -17 - k, 0, -14 - k, 7, -13.4 - k * 0.6, 11, -17), 5.8, k > 0 ? 0 : 0.06);
    for (const y of [21, 5]) sewn(25, y, 1);
  });
  // the eye, with hers to him
  put(e, { x: 47, y: -46, rot: 0.085, s: 0.95 }, () => {
    wire(e, S.pts(-17, 9, -26, 5, -34, 10, -32, 19, -23, 19.6, -16, 12, -5, 14, 12, 21, 28, 14, 33, 0, 28, -14, 12, -21, -5, -14, -16, -12, -23, -19.6, -32, -19, -34, -10, -26, -5, -17, -9), 7, 0.04);
    for (const s of [-1, 1]) sewn(-26, s * 12.4, -1);
  });
};

/** Nobody has ever let them near an envelope. */
const scissors: Recipe = (e) => {
  const steel = metal('steel'), brass = metal('brass');
  // one half of them, blade up, pivot at (0,0). `m` is which side the bow goes
  const half = (m: number, big: boolean): void => {
    const X = (...p: number[]): S.Shape => p.map((v, i) => (i & 1 ? v : v * m)), back = S.curve(X(-9.4, 8, -13.4, -14, -12.4, -48, -7, -84, 1.4, -106)), cut = S.curve(X(1.4, -106, 4, -70, 5.6, -34, 6.6, 8)), blade = [...back, ...cut];
    e.fabric(blade, { color: 0x98a3b1, weave: Weave.Silk, puff: 4, lift: 1.1, gloss: 1, shadow: 1, pitch: 0.8 });
    // laid from point to pivot in one go, so the light runs straight down it
    const n = 9;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, p: S.Shape = [];
      for (let k = 0; k <= 5; k++) { const v = k / 5, y = lerp(-100 + Math.abs(u - 0.72) * 26, 6, v), w = (y + 106) / 114, lo = -13.2 * Math.sin(Math.min(1.5, w * 2.4)) ** 0.8, hi = lerp(2, 6.4, w); p.push(lerp(lo + 0.8, hi - 0.8, u) * m, y); }
      e.back(S.curve(p, 4), (_x, y, r) => shade(u > 0.72 ? 0xeff1ed : steel(clamp01(0.16 + u * 0.95)), 0.05 * Math.sin(y * 0.06 + 1) + (r - 0.5) * 0.03), { w: 2.3, len: 27, gloss: 1, shadow: 0.1 });
    }
    ink(e, S.curve(X(1.6, -98, 1.8, -60, 1, -14)), 0x5f6a7a, { w: 1.7, even: 0.5, shadow: 0 });
    // shank and bow, gilded, and worn bright where a thumb goes
    const rx = big ? 21 : 18, ry = big ? 31 : 22, cx = big ? 27 : 25, cy = big ? 74 : 66, rot = -0.2 * m;
    e.satinPath(S.curve(X(-2, 2, 1, 18, 7, 32, cx - 13, cy - ry * 0.72)), (t) => 18 - 7.5 * t, (x, y, r) => brass(clamp01(0.42 + (x * m) * 0.018 - (y - 20) * 0.004 + (r - 0.5) * 0.16)), { w: 2.2, slant: 0.15, gloss: 1, shadow: 0.9 });
    const ring = S.ellipse(cx * m, cy, rx, ry, rot, 44);
    e.satinPath(ring, 10.4, (x, y, r) => brass(clamp01(0.4 + ((x - cx * m) * 0.5 + (y - cy) * 0.66) / 52 + (r - 0.5) * 0.12)), { w: 2.2, closed: true, slant: 0.12, gloss: 1, shadow: 1 });
    ink(e, S.ellipse(cx * m, cy, rx + 1.4, ry + 1.4, rot, 44).map((v, i) => v - (i & 1 ? 1.6 : 1.2)), 0xfdf0bf, { w: 1.9, even: 0.05, gloss: 1, shadow: 0, len: 6 });
  };
  put(e, { x: -2, y: -11, rot: -0.72, s: 0.9 }, () => {
    put(e, { rot: 0.17 }, () => half(-1, true));
    put(e, { rot: -0.17 }, () => half(1, false));
    // the screw, with a daisy round it
    felt(e, S.ellipse(0, 0, 8.4, 8.4, 0, 22), 0xc7a052, { puff: 5, lift: 1.2, shadow: 1, gloss: 0.8 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; e.line(Math.cos(a) * 4, Math.sin(a) * 4, Math.cos(a) * 7.6, Math.sin(a) * 7.6, 0x8a6430, { w: 1.7, shadow: 0 }); }
    e.bead(0, 0, 3.6, 0xe9d08a);
  });
  // so there can be no misunderstanding
  put(e, { x: 59, y: 60, rot: 0.13 }, () => {
    for (const s of [-1, 1]) twine(e, S.curve(S.pts(-20 + s, -13, -13 + s * 4, -27, 0 + s * 3, -42)), 2.2, C.oat);
    tag(e, 60, 38, { string: false });
    hand(e, 'CLOTH', 7.6, -2, 9.4, C.ink, { align: 'center', w: 1.9 });
    hand(e, 'ONLY', 7.6, 12.4, 9.8, C.ink, { align: 'center', w: 1.9 });
  });
  // who did that?
  put(e, { x: -53, y: 41, rot: 0.42 }, () => {
    // one strip, wound tighter as it goes: where it is, how far round, how wide, at a place along it
    const at = (h: number): { x: number; R: number; w: number } => ({ x: -36 + 33 * h - 2.6 * h * h, R: 23 - 3.4 * h, w: 18 - 2.2 * h });
    const lay = (h0: number, back: boolean): void => {
      const l: S.Shape = [], r: S.Shape = [], mid = (q: number): S.Shape => l.map((v, j) => lerp(v, r[r.length - 2 - (j & ~1) + (j & 1)]!, q));
      for (let k = 0; k <= 14; k++) { const u = k / 14, t = u * Math.PI, o = at(h0 + u * 0.5), x = o.x + (back ? -8 : 8) * Math.sin(t) * (o.R / 23), y = (back ? o.R : -o.R) * Math.cos(t); l.push(x, y); r.unshift(x + o.w, y); }
      e.fabric([...l, ...r], { color: back ? 0xc4b189 : 0xfcf5e4, weave: Weave.Felt, pitch: 1.1, gloss: 0.12, puff: 0, shadow: 1 });
      if (!back) for (const [q, d] of [[0.1, 0.02], [0.9, -0.1]] as const) ink(e, mid(q), shade(0xefe2c4, d), { w: 3, even: 0.9, shadow: 0, gloss: 0.1 });
      for (const q of [0.36, 0.66]) e.back(mid(q), back ? 0x8e958c : 0x86a5c6, { w: 1.7, len: 5, shadow: 0 });
      for (const q of [0, 1]) ink(e, mid(q), back ? 0x8c7a58 : 0xa8946c, { w: 1.6, even: 0.9, shadow: 0 });
    };
    for (const h of [0.5, 1.5]) lay(h, true);
    for (const h of [0, 1, 2]) lay(h, false);
  });
};

/** They were put in to hold it until somebody had a minute. */
const tacking: Recipe = (e) => put(e, { s: 0.965 }, () => {
  const plaid: Rgb = 0x3f6153, linen: Rgb = 0xcf9d92, cotton: Rgb = 0xfaf2de, hide: Rgb = 0x85502f;
  const raw = (p: S.Shape, c: Rgb, sx: number): void => { for (const q of S.resample(p, 2.9)) e.line(q.x - sx * 3, q.y, q.x + sx * (2 + e.rnd() * 5), q.y + (e.rnd() - 0.5) * 3, shade(c, (e.rnd() - 0.4) * 0.16), { w: 1.5, shadow: 0.3, gloss: 0.2 }); };
  // two edges
  const right = S.pts(-30, -76, 30, -80, 85, -77, 87, 0, 84, 78, 20, 81, -22, 79);
  e.fabric(right, { color: linen, weave: Weave.Linen, puff: 5, lift: 0.8, shadow: 1, pitch: 2.4 });
  for (let i = 0; i < 22; i++) { const x = 14 + e.rnd() * 58, y = -72 + e.rnd() * 128; e.line(x, y, x + 0.6, y + 8 + e.rnd() * 10, shade(linen, e.rnd() < 0.5 ? -0.06 : 0.05), { w: 1.5, shadow: 0, gloss: 0.1 }); }
  raw(S.pts(85, -77, 87, 0, 84, 78), linen, 1);
  const seam = S.pts(-1, -84, 3, -30, -3, 20, 4, 86), left = S.pts(-86, -80, -40, -83, ...seam, -44, 84, -84, 82, -88, 10);
  e.fabric(left, { color: plaid, weave: Weave.Felt, print: Print.Plaid, color2: 0x86a08a, color3: 0x2f4c42, scale: 34, puff: 5, lift: 0.8, shadow: 1, pitch: 2 });
  raw(seam, plaid, 1);
  raw(S.pts(-86, -80, -88, 10, -84, 82), plaid, -1);
  // the stitches: long, short, long, whatever came to hand
  const row = [[-15, -68, -9, -37], [-15, -26, -12, -11], [-9, 0, -15, 34], [-12, 44, -17, 62]] as const;
  for (const [x0, y0, x1, y1] of row) {
    const p = S.curve(S.pts(x0, y0, (x0 + x1) / 2 - 2, (y0 + y1) / 2, x1, y1)), a = Math.atan2(y1 - y0, x1 - x0);
    for (const [x, y] of [[x0, y0], [x1, y1]] as const) e.satin(S.ellipse(x, y, 5.4, 4, a, 14), 0x1f322c, a, { w: 1.8, shadow: 0 });
    e.line(x0 + 3, y0 + 2, x1 + 3, y1 + 2, 0x263d35, { w: 6, shadow: 0, gloss: 0.1 });
    e.stem(p, (_x, _y, r) => shade(cotton, (r - 0.5) * 0.07), { w: 7.2, len: 14, shadow: 1, gloss: 0.4, twist: 0.8 });
  }
  for (const k of [0.1, 0.9]) ink(e, S.curve(S.pts(-15, -70, -24, -76 + k * 5, -33, -68 + k * 9, -42 + k * 5, -72 + k * 14)), cotton, { w: 3.8, even: 0.8, shadow: 0.8 });
  for (const [g, l] of [[0.3, 9], [1.4, 8], [2.3, 8.6], [0.9, 7], [2.9, 8], [1.9, 6]] as const) e.line(-15 - Math.cos(g) * l, -69 - Math.sin(g) * l, -15 + Math.cos(g) * l, -69 + Math.sin(g) * l, shade(cotton, (e.rnd() - 0.6) * 0.08), { w: 5.4, shadow: 0.7, twist: 0.8 });
  // and their case, which has never been unpacked
  put(e, { x: 45, y: 70, rot: -0.04, s: 1.22 }, () => {
    const box = S.rect(-28, -36, 56, 38, 4);
    e.satinPath(S.curve(S.pts(-10, -35, -9, -46, 9, -46, 10, -35)), 4.8, 0x53301f, { w: 1.9, shadow: 0.8 });
    felt(e, box, hide, { puff: 7, lift: 1, shadow: 1 });
    turn(e, box, shade(hide, -0.1), { depth: 8, w: 2 });
    turn(e, box, shade(hide, 0.09), { depth: 5, w: 1.8, toward: LIT });
    ink(e, S.pts(-27, -26, 27, -26.6), 0x4a2a1c, { w: 2, even: 1, shadow: 0 });
    for (const x of [-16, 16]) { e.satinPath(S.pts(x, -35, x, 1), 5, (_x, _y, r) => shade(0xd0a468, (r - 0.5) * 0.08), { w: 1.8, slant: 0, shadow: 0.7 }); felt(e, S.rect(x - 4, -28.4, 8, 6, 1), 0xe2bf6a, { puff: 2, lift: 1.2, shadow: 0.8 }); }
    put(e, { x: 0, y: -10.6, rot: 0.1 }, () => { paper(e, 19, 13, { c: C.cream, shadow: 0.8 }); e.line(-6, -2, 6, -2, C.ink, { w: 1.4, shadow: 0 }); e.line(-6, 2, 2, 2, C.ink, { w: 1.4, shadow: 0 }); });
  });
  // tied on, so as not to lose it
  e.stem(S.curve(S.pts(-17, 60, -9, 74, 7, 68, 14, 42, 26, 17, 41, 15)), (_x, _y, r) => shade(cotton, (r - 0.5) * 0.07), { w: 5, len: 11, shadow: 0.8, twist: 0.8 });
  for (const q of [S.pts(41, 14, 50, 4, 58, 10, 44, 16), S.pts(41, 14, 33, 2, 27, 8, 40, 16), S.pts(41, 14, 47, 24, 45, 33)]) e.stem(S.curve(q), cotton, { w: 3.8, len: 8, shadow: 0.8, twist: 0.8 });
});

/** It is there. It is exactly the colour of the cloth, and so is everything else. */
const mending: Recipe = (e) => put(e, { x: 0, y: -1, rot: -0.028 }, () => {
  const flannel: Rgb = 0x9fb0b6, wrong: Rgb = 0xc3cdca;
  const cloth = S.pts(-82, -77, -20, -79, 81, -76, 83, 0, 82, 50, 54, 78, 0, 80, -81, 78, -84, 10);
  e.fabric(cloth, { color: flannel, weave: Weave.Linen, puff: 6, lift: 0.8, shadow: 1, pitch: 2.3 });
  // the ground, thread by thread
  e.fill(S.offset(cloth, -11), (_x, _y, r) => shade(flannel, r < 0.5 ? -0.028 : 0.03), 0, { w: 1.5, len: 21, jitter: 0.8, spacing: 6.6, shadow: 0, gloss: 0.15 });
  // a hem, turned twice
  const inner = S.pts(-73, -68, 72, -67, 73, 44, 48, 69, -72, 69);
  ink(e, inner, shade(flannel, -0.13), { w: 1.8, closed: true, even: 0.8, shadow: 0 });
  e.run(S.offset(inner, 2.6), 0xe2e6df, { w: 1.9, len: 4, gap: 5, closed: true, shadow: 0.4 });
  for (const p of edge(S.offset(cloth, -0.6), 4.2)) if (p.x + p.y < 96) e.line(p.x, p.y, p.x - p.nx * 4.4, p.y - p.ny * 4.4, shade(flannel, (e.rnd() - 0.5) * 0.05 + 0.02 - (p.nx * 0.6 + p.ny * 0.8) * 0.05), { w: 2, shadow: 0.1, gloss: 0.2 });
  // the corner, for anybody who would like to see the back
  const flap = S.pts(83, 48, 52, 78, 50, 52, 58, 44);
  felt(e, flap, wrong, { puff: 4, shadow: 1 });
  e.satin(flap, (x, y, r) => shade(wrong, 0.04 - (x - y + 10) * 0.002 + (r - 0.5) * 0.04), -0.78, { w: 2.1, shadow: 0.1, gloss: 0.3 });
  // and here, all night, somebody was very careful
  e.fill(S.blob(S.pts(20, -38, 54, -40, 57, -20, 40, -12, 18, -17), 4), (_x, _y, r) => shade(flannel, r < 0.5 ? -0.02 : 0.022), 0, { w: 1.5, len: 13, jitter: 0.8, shadow: 0, gloss: 0.15, spacing: 3.3 });
  // pointed out
  put(e, { x: -30, y: 18, rot: -0.62 }, () => {
    const c: Rgb = 0xb0574a, p = S.pts(-49, -14, 9, -15, 8, -31, 47, 0, 9, 31, 9, 15, -49, 14, -40, 0);
    felt(e, p, c, { puff: 5, lift: 0.9, shadow: 1 });
    e.satin(p, (_x, y, r) => shade(c, 0.05 - y * 0.0032 + (r - 0.5) * 0.05), 0, { w: 2.5, len: 38, gloss: 0.5, shadow: 0.1 });
    ink(e, p, 0x7d3830, { closed: true, w: 2, even: 0.5 });
    hand(e, 'HERE', -11, 8.4, 17, C.milk, { align: 'center', w: 3.2, gloss: 0.7, shadow: 0.5 });
  });
});

/** He would like it known that he never told anybody about the seven. */
const doorframe: Recipe = (e) => {
  const gloss: Rgb = 0xf3ead6, door: Rgb = 0x4f8784, dark: Rgb = 0x3a2f3d, lead: Rgb = 0x4c4a55, wall: Rgb = 0xa9b98d, B = 85, L = -44, W = 78, R = L + W;
  seat(e, 0, 84, 172, 0x5b5468, { h: 5, n: 2 });
  // the hall: the same paper as by the telephone
  const paperd = S.pts(-90, -89, L + 6, -90, L + 6, 60, -90, 60);
  e.fabric(paperd, { color: wall, weave: Weave.Linen, print: Print.Stripes, color2: 0xb9c79f, scale: 15, puff: 3, lift: 0.6, shadow: 0.9, pitch: 1.7 });
  for (const [x, y, s] of [[-77, -72, 1], [-57, -44, 0.92], [-78, -14, 1.04], [-58, 15, 0.95], [-77, 42, 0.9]] as const) {
    for (const a of [2.5, 0.5, 1.6]) e.satin(S.leaf(x, y, 12 * s, 5.6, a), 0x5f7a4e, a + 0.5, { w: 1.7, shadow: 0.2 });
    e.flower(x, y, 8.4 * s, (_x, _y, r) => shade(0xd98f86, (r - 0.5) * 0.12), 0xf0d48a, 6, { w: 2, shadow: 0.4 });
  }
  // the door, ajar
  e.fabric(S.pts(R - 6, -90, 91, -90, 91, B, R - 6, B), { color: dark, weave: Weave.Felt, puff: 5, lift: -0.6, shadow: 0.9 });
  const leaf = S.pts(R - 4, -89, 80, -80, 81, 77, R - 4, B - 1);
  e.fabric(leaf, { color: door, weave: Weave.Felt, puff: 4, lift: 0.8, shadow: 1 });
  e.satin(leaf, (x, _y, r) => shade(door, 0.06 - (x - R) * 0.0026 + (r - 0.5) * 0.03), 1.571, { w: 3, len: 200, gloss: 0.7, shadow: 0.1 });
  for (const [y0, y1] of [[-72, -14], [12, 68]] as const) { const p = S.pts(R + 8, y0, 69, y0 + 5, 70, y1 - 4, R + 8, y1); ink(e, p, shade(door, -0.17), { w: 2.6, closed: true, even: 0.5, shadow: 0 }); ink(e, p.map((v, i) => v + (i & 1 ? 1.9 : 1.7)), shade(door, 0.14), { w: 1.7, closed: true, even: 0.5, shadow: 0 }); }
  e.bead(73, 0, 6.8, 0xd2a34c, { shadow: 1 });
  // skirting board
  const skirt = S.pts(-91, 56, L + 4, 55, L + 4, B, -91, B);
  felt(e, skirt, gloss, { puff: 4, lift: 0.9, shadow: 1 });
  e.satin(skirt, (_x, y, r) => shade(gloss, y < 62 ? 0.03 : y < 65 ? -0.15 : -0.03 - (y - 65) * 0.0014 + (r - 0.5) * 0.03), 0, { w: 2.6, len: 70, gloss: 0.8, shadow: 0.1 });
  // the post, painted every time somebody was coming, and never over the pencil
  const post = S.pts(L, -92, R, -92, R + 1, B, L - 1, B);
  felt(e, post, gloss, { puff: 6, lift: 0.9, shadow: 1.1 });
  for (const [x, w, k] of [[L + 4, 8, 0.02], [R - 4, 8, -0.09]] as const) e.satinPath(S.pts(x, -91, x, B), w, (_x, _y, r) => shade(gloss, k + (r - 0.5) * 0.035), { w: 2.5, slant: 0, gloss: 0.8, shadow: 0.2 });
  for (const x of [L + 9.6, R - 9.6]) e.back(S.pts(x, -91, x, B), 0xa8987a, { w: 1.9, len: 11, shadow: 0 });
  for (let i = 0; i < 12; i++) { const x = L + 14 + e.rnd() * 48, y = -84 + e.rnd() * 156; e.line(x, y, x + 0.6, y + 7 + e.rnd() * 10, 0xe0d3b8, { w: 1.4, shadow: 0, gloss: 0.4 }); }
  // one every birthday. She was on tiptoe, at seven
  const cm = [73, 84, 93.4, 101.5, 108.5, 114.5, 128.5, 128.6, 134, 139.8, 145.8, 151.6, 156.8, 160.8, 163.8, 166.4, 168.8, 171, 173.2], up = (h: number): number => B - 6 - h * 0.885;
  cm.forEach((h, i) => {
    const y = up(h) - (i === 7 ? 0.4 : 0), l = i === 7 ? 15 : 21 + e.rnd() * 6, n = i + 1, x = L + 12.5;
    e.back(S.pts(x, y + (e.rnd() - 0.5) * (n > 13 ? 0.5 : 1.6), x + l, y), lead, { w: n > 13 ? 1.7 : 2.4, len: 7, shadow: 0, gloss: 0.4 });
    if (n <= 6 || n === 10) hand(e, String(n), x + l + (n === 10 ? 5 : 5 + (n % 2) * 11), y + (n === 10 ? 2.4 : 4), 9, lead, { w: 1.9, shake: 1.4 });
    if (n === 7) hand(e, '7', x + l + 18, y + 5.4, 11, lead, { w: 2.2 });
    if (n === 13) hand(e, '13', x + l + 12, y + 3, 9, lead, { w: 1.9 });
    if (n === 19) hand(e, '19', x + l + 6, y + 6, 12, lead, { w: 2.3 });
  });
  // and one for somebody who came to be measured as well
  const y = 50;
  for (let i = 0; i < 6; i++) e.back(S.pts(L + 11 + e.rnd() * 3, y + (e.rnd() - 0.5) * 3.4, L + 30, y + (e.rnd() - 0.5) * 2, L + 63 + e.rnd() * 5, y + (e.rnd() - 0.5) * 3.4), 0x26202c, { w: 2.5, len: 9, shadow: 0, gloss: 0.6 });
  hand(e, 'POCKET', L + W / 2 - 0.4, y + 19, 12, 0x26202c, { align: 'center', w: 2.7, shake: 1.4 });
};
/** There is room at the bottom. */
const list: Recipe = (e) => {
  const door: Rgb = 0x66825c, X = 41, thread: Rgb = 0xd2332e;
  // the door, to give you the scale of it
  const slab = S.pts(-10, -91, 88, -89, 89, 89, -10, 90);
  felt(e, slab, door, { puff: 5, lift: 0.9, shadow: 1 });
  e.satin(slab, (x, _y, r) => shade(door, 0.03 - (x - 20) * 0.0011 + (r - 0.5) * 0.045), 1.571, { w: 3, len: 58, gloss: 0.7, shadow: 0.1 });
  for (const [x0, x1, y0, y1] of [[20, 76, -78, -14], [20, 76, 20, 78]] as const) { const p = S.pts(x0, y0, x1, y0, x1, y1, x0, y1); ink(e, p, shade(door, -0.17), { w: 2.6, closed: true, even: 0.5, shadow: 0 }); ink(e, p.map((v, i) => v + (i & 1 ? 1.8 : 1.6)), shade(door, 0.12), { w: 1.7, closed: true, even: 0.5, shadow: 0 }); }
  e.satin(S.ellipse(78, 3, 6, 9, 0, 20), 0x8a6430, 0, { w: 1.9, shadow: 0.7 });
  e.bead(77.6, 2.4, 6.4, 0xd9ab54, { shadow: 1 });
  // the list
  const say = (t: string, y: number, size: number, o: { track?: number; w?: number } = {}): void => hand(e, t, -44, y, size, C.ink, { w: size * 0.17, shake: 1.2, ...o });
  const place = { x: -37, y: 0, rot: 0.012 };
  put(e, place, () => {
    paper(e, 104, 177, { c: C.milk, torn: true, puff: 3, shadow: 1 });
    for (let i = 0; i < 8; i++) e.back(S.pts(-49, -58 + i * 19.6, 49, -58.6 + i * 19.6 + (e.rnd() - 0.5)), 0xa9bccb, { w: 1.2, len: 8, shadow: 0, gloss: 0.2 });
    say('BREAD', -59.6, 16.4);
    say('MILK', -40, 16.4);
    for (const y of [-68, -48.4]) ink(e, S.curve(S.pts(28, y, 32, y + 7, 35, y + 3, 43, y - 9)), C.delft, { w: 2.8, even: 0.6, shadow: 0.1 });
    say('RED', -20.6, 15.6);
    say('COTTON', -1, 15.6);
  });
  // the pencil
  const swing = S.curve(S.pts(7, -84, 26, -80, 38, -62, X + 2, -26));
  twine(e, swing, 2.6, C.oat);
  e.bead(7, -83.6, 3.6, C.pewter, { shadow: 1 });
  put(e, { x: X - 3, y: 72, rot: -1.51 }, () => pencil(e, 78, C.honey));
  for (let i = 0; i < 4; i++) e.line(X - 4, -20 + i * 2.2, X + 7, -19 + i * 2.2, C.oat, { w: 2.2, shadow: 0.7 });
  put(e, place, () => {
    // so that they will match it
    for (const q of [S.pts(-5, -26, 4, -33, 16, -31, 28, -33, 43, -25), S.pts(-3, -21, 8, -26, 18, -25, 30, -21, 42, -29), S.pts(4, -19, 14, -21, 26, -27, 37, -22, 45, -21)]) e.stem(S.curve(q), (_x, _y, r) => shade(thread, (r - 0.5) * 0.08), { w: 2.2, len: 7, gloss: 0.8, shadow: 0.9 });
    e.satinPath(S.pts(10, -36, 14, -16), 12, (_x, _y, r) => shade(0xe4d3a0, (r - 0.5) * 0.04), { w: 2, slant: 0, gloss: 0.8, shadow: 0.4 });
    say('SOMETHING', 19, 13.4, { track: -0.9 });
    say('NICE,', 38.4, 14.4);
    say('IN CASE.', 58, 14.4);
  });
};

/** One of them has had company. */
const chairs: Recipe = (e) => put(e, { x: 0, y: 1, s: 0.93 }, () => {
  const B = 90, wood: Rgb = C.conker, wool: Rgb = 0x5d7a55;
  const bar = (p: S.Shape, w: number, c: Rgb, d = 0): void => void e.satinPath(S.curve(p), w, (_x, _y, r) => shade(c, d + (r - 0.5) * 0.07), { w: 2.8, slant: 0.08, shadow: 0.7, gloss: 0.6 });
  /** Side on, back to the left, its near back leg on (0,0). */
  const side = (worn: boolean): void => {
    const c = worn ? shade(wood, 0.03) : shade(wood, -0.03), dx = 11, dy = -8;
    bar(S.pts(dx + 2, dy, dx, -66 + dy, dx - 9, -136 + dy), 5.6, c, -0.12);
    bar(S.pts(dx + 44, dy, dx + 42, -64 + dy), 5.6, c, -0.12);
    bar(S.pts(8, -26 + dy * 0.6, 50, -27 + dy * 0.6), 3.4, c, -0.12);
    for (const u of [0.3, 0.52, 0.74]) bar(S.pts(lerp(0, -8, u), lerp(-66, -134, u), lerp(0, -8, u) + dx, lerp(-66, -134, u) + dy), 4.4, c, -0.02);
    bar(S.pts(-9, -132, -9 + dx, -132 + dy), 8.4, c, 0.04);
    bar(S.pts(2, 0, 0, -66, -9, -137), 6.4, c, 0.02);
    bar(S.pts(45, 0, 43, -62), 6.4, c, 0.02);
    bar(S.pts(2, -20, 44, -21), 4, c, 0.02);
    e.satin(S.pts(-2, -68, 47, -68, 47, -60, -2, -60), (_x, y, r) => shade(c, 0.03 + (y + 64) * -0.014 + (r - 0.5) * 0.05), 0, { w: 2.2, len: 30, shadow: 0.7, gloss: 0.6 });
  };
  for (const x of [-60, 62]) seat(e, x, B - 1, 64, 0x5b5468, { h: 5, n: 2 });
  seat(e, 2, B - 2, 60, 0x5b5468, { h: 5, n: 2 });
  // the table is only small
  for (const x of [-25, 26]) bar(S.pts(x, B - 9, x * 0.96, -12), 5.4, C.biscuit, -0.12);
  for (const x of [-31, 33]) bar(S.pts(x, B, x * 0.96, -12), 6.6, C.biscuit, 0);
  put(e, { x: -84, y: B }, () => side(true));
  put(e, { x: 85, y: B - 1, flip: true }, () => side(false));
  // hers. It has gone where she goes
  const old = S.blob(S.pts(-88, 8, -78, 9, -66, 17, -50, 16, -34, 10, -33, 17, -36, 22, -60, 24, -84, 22, -89, 16), 5);
  felt(e, old, 0xb98f7f, { puff: 7, lift: 0.9, shadow: 0.9 });
  e.satin(old, (x, y, r) => shade(0xbd9585, 0.05 - 0.13 * clamp01(1 - Math.hypot((x + 58) / 24, (y - 14) / 9)) + (r - 0.5) * 0.07), 0.05, { w: 2.2, len: 26, shadow: 0.1, gloss: 0.2 });
  for (const [x, y] of [[-80, 21], [-72, 23], [-41, 21], [-46, 23]] as const) ink(e, S.curve(S.pts(x, y, x - 1, y + 5, x + 3, y + 9)), 0xe2cdb6, { w: 1.7, even: 0.5, shadow: 0.2 });
  // and her cardigan
  const card = S.blob(S.pts(-96, -50, -90, -57, -78, -58, -74, -48, -73, -22, -71, -4, -82, -1, -90, -3, -92, -26), 5);
  e.fabric(card, { color: wool, weave: Weave.Knit, pitch: 2.2, puff: 10, lift: 1, shadow: 1 });
  turn(e, card, shade(wool, -0.1), { depth: 8, w: 2 });
  for (let x = -89; x < -72; x += 3.6) e.line(x, -9, x + 0.3, -1, shade(wool, 0.08), { w: 2.2, shadow: 0.2 });
  // the other one
  const plump = S.blob(S.pts(34, 14, 38, 4, 60, 0, 82, 4, 87, 13, 84, 21, 60, 23, 38, 21), 6);
  e.fabric(plump, { color: 0xf4e7cc, print: Print.Florets, color2: C.rose, color3: C.moss, scale: 15, puff: 13, lift: 1.1, shadow: 1, pitch: 1.6 });
  e.back(S.curve(S.pts(35, 17, 60, 20, 86, 16)), C.madder, { w: 2.4, len: 5, shadow: 0.4 });
  // cloth, and one cup
  const top = S.pts(-44, -26, 44, -27, 47, -20, 46, 4, 36, 9, 24, 3, 12, 9, 0, 3, -12, 9, -24, 3, -36, 9, -47, 4, -47, -20);
  e.fabric(top, { color: 0xf6edd8, print: Print.Gingham, color2: C.sky, scale: 12, puff: 5, lift: 0.8, shadow: 1 });
  ink(e, S.pts(-47, -18, 47, -19), 0xb9cbd2, { w: 1.9, even: 0.8, shadow: 0 });
  e.run(top.slice(6), C.delft, { w: 1.9, len: 4, gap: 3, shadow: 0.2 });
  put(e, { x: -21, y: -24 }, () => {
    plate(e, 17, 3.6);
    e.satinPath(S.arc(11, -9, 6, 5.4, -1.4, 1.5, 12), 3.2, 0xefe8d8, { w: 1.6, shadow: 0.7 });
    bowl(e, 25, 17);
  });
  wisp(e, -25, -45, 30, 3.6, 3.4);
  wisp(e, -15, -44, 38, -3.8, 3.4);
  // it has never had the heart to take this off
  put(e, { x: 63, y: 41, rot: 0.2 }, () => {
    for (const s of [-1, 1]) twine(e, S.curve(S.pts(-10 + s, -2, -13 + s * 2, -12, -9, -21)), 1.9, C.oat);
    put(e, { x: 2, s: 0.95 }, () => tag(e, 42, 22, { string: false, c: C.milk }));
    hand(e, 'NEW', 5.6, 4, 8.6, C.ink, { align: 'center', w: 1.8 });
  });
});

/** It has been on the landing for thirty-five years, and nobody has ever clapped. */
const curtain: Recipe = (e) => {
  const gilt: Rgb = 0xd6a24a, cloth: Rgb = 0x3b3a56, thread: Rgb = C.cream, brass = metal('brass'), F = 60, H = F - 21;
  // dark, then light on the boards
  e.fabric(S.rect(-80, -74, 160, 156), { color: 0x2e2436, weave: Weave.Velvet, puff: 6, lift: -0.6, shadow: 1 });
  e.satin(S.pts(-76, H - 4, 76, H - 4, 84, 79, -84, 79), (x, y, r) => mix(0xfbe2a0, 0x9a6238, clamp01((y - F) / 34 + Math.abs(x) / 330 + (r - 0.5) * 0.3 + (y > F && Math.abs(((x * (1 - (y - F) * 0.004) + 200) % 26) - 13) < 1.2 ? 0.3 : 0))), 0, { w: 2.7, len: 46, gloss: 0.6, shadow: 0 });
  // the Theatre Royal, all round it
  const out = [...S.curve(S.pts(-91, 82, -90, 0, -90, -54, -84, -73, -66, -82, -30, -84, 0, -85, 30, -84, 66, -82, 84, -73, 90, -54, 90, 0, 91, 82)), ...S.curve(S.pts(76, 82, 75, 0, 75, -45, 68, -58, 52, -66, 0, -68, -52, -66, -68, -58, -75, -45, -75, 0, -76, 82))];
  // the curtain off the landing. It has brought its own rail
  const p = drape(e, -72, 71, -53, H - 1, cloth, { n: 8, flare: 1.03, dip: 2.6, w: 3.4, k: 0.72, weave: Weave.Denim }), hem = p.slice(4);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - (j % 2); i++) e.flower(-59 + i * 23.6 + (j % 2) * 11.8 + (e.rnd() - 0.5) * 2, -31 + j * 20, 5.4, (i + j) % 3 === 1 ? 0xe3b9a2 : 0xe0d6b6, C.honey, 5, { w: 2.2, shadow: 0.2 });
  e.satinPath(S.pts(-78, -58, 78, -58), 4.8, (_x, y, r) => brass(clamp01(0.5 + (y + 58) / 5 + (r - 0.5) * 0.3)), { w: 2.8, slant: 0, gloss: 1, shadow: 0.9 });
  for (let i = 0; i < 9; i++) e.back(S.ellipse(-67 + i * 16.8, -55.6, 3.8, 5, 0, 14), 0xc18a42, { w: 2.1, len: 5.6, closed: true, gloss: 1, shadow: 0.6 });
  e.fabric(out, { color: gilt, weave: Weave.Felt, puff: 8, lift: 1.1, shadow: 1 });
  const mid = S.curve(S.pts(-83.4, 82, -82.6, 0, -82.6, -49, -76, -65, -60, -74, -30, -76, 0, -76.6, 30, -76, 60, -74, 76, -65, 82.6, -49, 82.6, 0, 83.4, 82));
  e.satinPath(mid, 14.4, (x, y, r) => brass(clamp01(0.4 + (x + y) * 0.0012 + 0.16 * Math.sin((x - y) * 0.16) + (r - 0.5) * 0.2)), { w: 3.7, slant: 0.35, gloss: 0.9, shadow: 0.3 });
  // two masks would have been dearer
  const crest = S.blob(S.pts(-34, -68, -24, -80, -10, -91, 10, -91, 24, -80, 34, -68, 14, -62, 0, -58, -14, -62), 5);
  felt(e, crest, gilt, { puff: 8, lift: 1.2, shadow: 1 });
  for (let i = -4; i <= 4; i++) { const g = -1.571 + i * 0.33; e.satin(S.leaf(0, -62, 27 - Math.abs(i) * 0.6, 8.4, g, 0.8), (_x, _y, r) => shade(i % 2 ? 0xc99443 : 0xf1cf85, -0.02 * i * 0.6 + (r - 0.5) * 0.06), g, { w: 2.4, len: 30, gloss: 1, shadow: 0.6 }); }
  e.bead(0, -62, 5, 0xf0cd80, { shadow: 0.9 });
  // the floats, along the front
  for (let i = 0; i < 6; i++) { const x = -60 + i * 24; for (let k = -2; k <= 2; k++) e.satinPath(S.pts(x, 82, x + Math.sin(k * 0.55) * 7, 82 - Math.cos(k * 0.55) * 9.4), (t) => 1.6 + t * 3, shade(k % 2 ? 0xc99443 : 0xf3d58e, -0.02 * k), { w: 2.3, gloss: 1, shadow: 0.6 }); }
  // whoever is on first
  for (const s of [-1, 1]) put(e, { x: -21 + s * 8.6, y: F + 5, rot: s * -0.1, flip: s < 0 }, () => {
    e.satinPath(S.pts(0.6, -27, 0, -10), 7.6, 0xe9d8c4, { w: 2, slant: 0.05, shadow: 0.4 });
    const sh = S.blob(S.pts(-6, -1, -7.4, -8, -5, -13, 5, -13, 7.4, -8, 5.6, 1, 0, 4), 5);
    felt(e, sh, C.plum, { puff: 5, shadow: 1 });
    e.satin(sh, (x, y, r) => shade(0x7a4670, 0.08 - clamp01(Math.hypot(x + 2, y + 8) / 13) * 0.16 + (r - 0.5) * 0.04), 1.5, { w: 1.9, gloss: 0.8, shadow: 0.1 });
    e.satinPath(S.pts(-3.6, -9, 3.6, -9.4), 4.6, 0xe6c06a, { w: 1.6, gloss: 1, shadow: 0.7 });
  });
  // and second
  put(e, { x: 28, y: F + 4, rot: 0.06 }, () => {
    const tail = S.blob(S.pts(-7, -26, 7, -26, 6, -14, 22, 2, 15, 7, 3, 1, 0, -2, -4, 1, -15, 7, -21, 1, -6, -14), 5);
    felt(e, tail, 0xc9764a, { puff: 5, shadow: 1 });
    e.satin(tail, (x, y, r) => shade(0xcc7a4e, 0.04 - (y + 10) * 0.004 + (r - 0.5) * 0.12 - Math.abs(x) * 0.003), 1.571, { w: 2, len: 14, gloss: 0.8, shadow: 0.1 });
  });
  // it does its best, but that is as far as it comes
  const lip = hem.map((v, i) => (i & 1 ? v - 2.4 : v));
  e.satinPath(lip, 6.4, (_x, _y, r) => shade(cloth, -0.03 + (r - 0.5) * 0.06), { w: 2.7, slant: 0.05, shadow: 0.7 });
  e.run(hem.map((v, i) => (i & 1 ? v - 8.4 : v)), thread, { w: 2.3, len: 6, gap: 3.8, shadow: 0.5 });
};

/** Both, with the middle done up so that nobody need ever know. */
const change: Recipe = (e) => {
  const velvet: Rgb = 0x7a3f66, gold: Rgb = 0xdcb05c, scale = ramp([[0, 0xcfe0cf], [0.45, 0x7fb3a4], [1, 0x3f7a7c]]), fin: Rgb = 0xd4875a, blacks: Rgb = 0x2f2a3a;
  // the fish, upright, from the lip to the tail
  const tail = S.blob(S.pts(6, 46, 26, 44, 44, 60, 78, 58, 88, 66, 70, 74, 56, 90, 44, 78, 22, 74, 4, 64), 5);
  felt(e, tail, fin, { puff: 6, shadow: 1 });
  e.satin(tail, (x, y, r) => shade(fin, 0.06 - (x + y - 80) * 0.0016 + (r - 0.5) * 0.1), 0.42, { w: 2.3, len: 30, gloss: 0.8, shadow: 0.1 });
  const back = S.blob(S.pts(44, -26, 62, -34, 74, -16, 78, 6, 66, 22, 48, 26), 5);
  felt(e, back, fin, { puff: 5, shadow: 0.9 });
  e.satin(back, (x, _y, r) => shade(fin, 0.02 + (x - 58) * 0.004 + (r - 0.5) * 0.12), -0.24, { w: 2.3, len: 26, gloss: 0.8, shadow: 0.1 });
  const fish = [...S.curve(S.pts(-1, -52, 12, -58, 26, -62, 40, -56, 52, -36, 57, -8, 52, 22, 36, 48, 22, 58)), ...S.curve(S.pts(10, 60, 0, 60))];
  felt(e, fish, 0x7fb3a4, { puff: 16, lift: 1, shadow: 1 });
  e.satin(fish, (x, y, r) => scale(clamp01(0.1 + x / 62 + (y + 20) * 0.0012 + (r - 0.5) * 0.14)), 1.571, { w: 2.9, len: 44, gloss: 0.9, shadow: 0.1 });
  for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) {
    const x = 7 + i * 10.4 + (j % 2) * 5.2, y = -5 + j * 8.6, w = 57 * Math.sqrt(Math.max(0, 1 - ((y + 8) / 74) ** 2)) - 5;
    if (x + 3 < w) e.stem(S.arc(x, y, 5.2, 6.2, 0.1, Math.PI - 0.1, 7), x < 26 ? 0x3f7d7c : 0x2c5c62, { w: 1.7, len: 5, shadow: 0.2 });
  }
  e.stem(S.curve(S.pts(11, -12, 22, -14, 33, -24, 36, -38)), 0x2c5c62, { w: 2.6, len: 7 });
  // the duchess, six yards of her
  const gown = [...S.curve(S.pts(1, 87, -20, 90, -44, 86, -68, 90, -91, 82)), ...S.curve(S.pts(-91, 82, -80, 46, -58, 14, -27, 0)), ...S.curve(S.pts(-27, 0, -34, -24, -40, -46, -30, -58)), -14, -58, -12, -44, 1, -42];
  e.fabric(gown, { color: velvet, weave: Weave.Velvet, puff: 14, lift: 1, shadow: 1 });
  e.satin(gown, (x, y, r) => { const v = clamp01(y / 84), u = v > 0 ? -x / lerp(27, 90, v ** 0.8) : -x / 36, t = ((u * (v > 0 ? 3.6 : 2)) % 1 + 1) % 1; return shade(velvet, (v > 0 ? 0.6 + 0.4 * v : 0.5) * (0.13 * Math.exp(-(((t - 0.3) / 0.22) ** 2)) - 0.16 * Math.exp(-(((t - 0.86) / 0.17) ** 2))) + (r - 0.5) * 0.045); }, 1.4, { w: 3.1, len: 46, gloss: 0.5, shadow: 0.1 });
  const swag = (y: number, w: number): void => { for (let i = 0; i < 3; i++) { const x0 = -i * w - 2, p = S.arc(x0 - w / 2, y + i * 1.5 - 2 - i * i, w / 2, 9, 0, Math.PI, 12); e.chain(p, gold, 8, { w: 2.6, shadow: 0.7 }); } };
  swag(66, 27);
  // a sleeve you could keep a dog in
  const puffy = S.blob(S.pts(-32, -58, -48, -62, -66, -50, -74, -30, -64, -14, -48, -12, -38, -26), 6);
  e.fabric(puffy, { color: shade(velvet, 0.04), weave: Weave.Velvet, puff: 16, lift: 1.1, shadow: 1 });
  for (const k of [0, 1, 2, 3]) ink(e, S.curve(S.pts(-38 - k * 4, -55 + k, -46 - k * 6, -38 + k * 3, -48 - k * 4, -16 - k)), k % 2 ? 0xe9cf96 : shade(velvet, -0.12), { w: 3, even: 0.4, shadow: 0.2 });
  for (let i = 0; i < 6; i++) e.satinPath(S.arc(-39 - i * 5.4, -10 - i * 1.7, 3.6, 5, 0, Math.PI, 8), 3.4, C.cream, { w: 1.6, shadow: 0.6 });
  // where they meet
  for (let i = 0; i < 12; i++) { const y = -38 + i * 8.6; e.line(-4.6, y + (e.rnd() - 0.5) * 2, 4.6, y + 1.4 + (e.rnd() - 0.5) * 2, C.cream, { w: 2.5, shadow: 0.8 }); }
  // her lace, her pearls; its lip, its eye
  for (let i = 0; i < 7; i++) { const u = i / 6, x = lerp(-33, -3, u), y = -55 + 12 * u ** 0.6; e.satin(S.leaf(x, y, 14, 9, -1.95 + u * 0.7, 0.7), (_x, _y, r) => shade(C.cream, -0.02 + (r - 0.5) * 0.09), -1.95 + u * 0.7, { w: 1.8, shadow: 0.7 }); }
  for (let i = 0; i < 6; i++) e.bead(-27 + i * 5, -36 + Math.sin((i / 5) * 1.6) * 7, 2.9, 0xfbf3e2, { shadow: 0.8 });
  e.satinPath(S.curve(S.pts(0, -48, 12, -55, 26, -60, 34, -58)), 8, (_x, _y, r) => shade(0xd98a76, (r - 0.5) * 0.08), { w: 2, slant: 0.1, gloss: 0.8, shadow: 0.8 });
  felt(e, S.ellipse(19, -36, 10.4, 10.4, 0, 22), 0xf8efd8, { puff: 5, lift: 1, shadow: 0.9 });
  e.satinPath(S.ellipse(19, -36, 10, 10, 0, 26), 2.6, gold, { w: 1.8, closed: true, gloss: 1, shadow: 0.4 });
  e.bead(20.6, -37.4, 5.2, 0x1f1a26, { shadow: 0.3 });
  // somebody, all in black, who has done this before
  const grip = (x: number, y: number, a: number, flip: boolean): void => put(e, { x, y, rot: a, flip }, () => {
    put(e, { rot: -1.571, s: 0.94 }, () => fingers(e, { cuff: blacks, reach: 18 }));
  });
  grip(-40, -58, 0.16, false);
  grip(50, -53, -0.26, true);
  // and where the pins go when there are too many for the mouth
  put(e, { x: -36, y: -81, rot: 0.2 }, () => {
    felt(e, S.ellipse(0, 0, 13, 7.6, 0, 22), C.madder, { puff: 8, lift: 1.1, shadow: 1 });
    for (const [x, y, c] of [[-7, -2, C.milk], [-1, -4, 0x4f78a8], [5, -2, C.milk], [1, 2, C.honey]] as const) e.bead(x, y, 2.6, c, { shadow: 0.9 });
  });
};

/** Nine winters, and he never once saw the show. */
const horse: Recipe = (e) => put(e, { x: -8, y: 1 }, () => {
  const hide: Rgb = 0xecdcbd, spot: Rgb = 0xa891a6, mane: Rgb = 0xd9a03c, strap: Rgb = 0x3f6fa0, hoof: Rgb = 0xc8604c, dark: Rgb = 0x33293c, brass = metal('brass');
  seat(e, 14, 84, 126, 0x5b5468, { h: 6, n: 3 });
  // tail first
  const swish = S.curve(S.pts(58, -46, 74, -60, 84, -44, 82, -14, 86, 14, 78, 34));
  pelt(e, band(swish, (t) => 13 + 13 * Math.sin(Math.PI * clamp01(0.1 + t * 0.8))), (x, y, r) => shade(mane, 0.02 - (x - 70) * 0.005 + (r - 0.5) * 0.16 - (y + 40) * 0.0007), along(swish, 0.02), { w: 3, len: 15, lie: 1.5 });
  // two legs, both his
  const leg = (x: number, lean: number, d: number): void => {
    const p = S.curve(S.pts(x, 4, x + 6 + lean, 24, x + lean * 0.4, 46, x + 1, 68)), sh = band(p, (t) => 30 - 9 * Math.sin(t * 2.2) + 4 * t);
    felt(e, sh, shade(hide, d), { puff: 11, lift: 1, shadow: 1 });
    e.satinPath(p, (t) => 29 - 9 * Math.sin(t * 2.2) + 4 * t, (qx, _y, r) => shade(hide, d + 0.05 - clamp01((qx - x + 12) / 34) * 0.17 + (r - 0.5) * 0.05), { w: 2.8, slant: 0.12, shadow: 0.1, gloss: 0.4 });
    for (const [y, k] of [[37, 1], [43, 0.8]] as const) ink(e, S.curve(S.pts(x - 9 + lean * 0.5, y, x + lean * 0.6, y + 3 * k, x + 10 + lean * 0.5, y - 1)), shade(hide, d - 0.17), { w: 2.3, even: 0.4, shadow: 0 });
    // a plimsoll, a foot to each
    const toe = S.blob(S.pts(x - 22, 84, x - 21, 76, x - 10, 72, x + 10, 72, x + 13, 84), 5);
    felt(e, toe, 0xe9e2d2, { puff: 5, shadow: 1 });
    e.satinPath(S.pts(x - 22, 84.6, x + 14, 84.6), 4.6, (_x, _y, r) => shade(0x4a4152, (r - 0.5) * 0.06), { w: 1.8, slant: 0, shadow: 0.6 });
    const bell = S.pts(x - 13, 60, x + 14, 60, x + 18, 79, x - 17, 79);
    felt(e, bell, hoof, { puff: 6, lift: 1, shadow: 1 });
    e.satin(bell, (qx, _y, r) => shade(hoof, d + 0.1 - clamp01((qx - x + 15) / 32) * 0.2 + (r - 0.5) * 0.05), 1.571, { w: 2.4, len: 24, gloss: 0.8, shadow: 0.1 });
  };
  leg(42, 9, -0.07);
  leg(5, 6, 0);
  // where the rest of him was
  const rump = [...S.curve(S.pts(-50, -62, -30, -58, -6, -62, 16, -72, 46, -67, 66, -42, 68, -8, 56, 16, 30, 27, 4, 25, -24, 22, -48, 23))];
  felt(e, rump, hide, { puff: 30, lift: 1.05, shadow: 1 });
  e.satin(rump, (x, y, r) => shade(hide, 0.07 - 0.2 * clamp01(Math.hypot((x + 4) / 88, (y + 52) / 86)) ** 1.5 + (r - 0.5) * 0.045), 0.12, { w: 2.9, len: 30, shadow: 0.1, gloss: 0.35 });
  for (const [x, y, rx, ry, a] of [[38, -44, 12, 9, 0.4], [12, -54, 7, 5.4, 0], [48, -8, 9, 11, 0.2], [22, 8, 10, 6.6, -0.2], [-6, -44, 6, 7, 0]] as const) e.satin(S.xf(S.blob(S.pts(-rx, 0, -rx * 0.6, -ry, rx * 0.5, -ry * 0.9, rx, 0.2 * ry, rx * 0.4, ry, -rx * 0.7, ry * 0.8), 5), { x, y, rot: a }), (_x, _y, r) => shade(spot, (r - 0.5) * 0.09), 0.12 + a, { w: 2.5, shadow: 0.2, gloss: 0.4 });
  const mouth = S.blob(S.pts(-50, -63, -40, -52, -35, -30, -35, -6, -40, 14, -50, 23, -60, 13, -65, -8, -66, -34, -60, -54), 6);
  // tapes, where the front half did up
  for (const [x, y, l, k] of [[-60, -48, 24, 0.5], [-66, -20, 27, -0.6], [-60, 10, 22, 0.4]] as const) {
    const t = S.curve(S.pts(x + 4, y, x - 7, y + 3 + k * 4, x - 8 + k * 5, y + l * 0.55, x - 6 - k * 6, y + l));
    e.satinPath(t, 5.6, (_x, _y, r) => shade(0xf0e6cc, (r - 0.5) * 0.08), { w: 2, slant: 0.1, shadow: 0.9 });
    e.bead(x - 6 - k * 6, y + l - 1, 2.6, 0xe4bf68, { shadow: 0.8 });
  }
  e.satin(mouth, (x, y, r) => shade(dark, clamp01((x + 52) / 16) * 0.09 - 0.02 + (r - 0.5) * 0.04 + (y + 20) * 0.0006), 1.571, { w: 2.6, len: 40, shadow: 0.2, gloss: 0.2 });
  for (const [x, y0, y1] of [[-58, -6, 11], [-52, -10, 19], [-46, -8, 15]] as const) e.back(S.curve(S.pts(x, y0, x + 1, (y0 + y1) / 2, x + 0.6, y1)), 0x6a6488, { w: 2.2, len: 6, shadow: 0 });
  e.satinPath(mouth, 6, (x, y, r) => shade(strap, 0.05 - (x + 50 + (y + 20) * 0.5) * 0.003 + (r - 0.5) * 0.06), { w: 2.3, closed: true, slant: 0.05, shadow: 0.8 });
  for (const [x, y] of [[-37, -44], [-34.6, -18], [-38, 8], [-51, -63]] as const) e.button(x, y, 4, 0xe4bf68, 2, y, 0x7a5528, { shadow: 0.9 });
  // the little window
  put(e, { x: 55, y: -26, rot: 0.1 }, () => {
    felt(e, S.rect(-7.4, -6.4, 15, 13, 2), 0x463a50, { puff: 2, lift: -0.5, shadow: 0 });
    e.satinPath(S.rect(-7.4, -6.4, 15, 13, 2), 3.4, (x, y) => brass(clamp01(0.4 + (x + y) / 26)), { w: 1.6, closed: true, gloss: 1, shadow: 0.8 });
  });
  e.satinPath(S.curve(S.pts(50, -52, 58, -48, 64, -40)), 8, (_x, _y, r) => shade(strap, (r - 0.5) * 0.08), { w: 2.2, shadow: 0.7 });
  // he has written twice
  for (const [x, y, a, c] of [[-1, -30, -0.16, 0xf7ecd2], [15, -25, 0.14, 0xe8d9ec]] as const) put(e, { x, y, rot: a }, () => {
    paper(e, 40, 27, { c, puff: 3, shadow: 1 });
    e.satin(S.rect(8, -10.4, 8.6, 9.6), (_x, _y, r) => shade(a < 0 ? C.madder : C.delft, (r - 0.5) * 0.06), 0, { w: 1.6, shadow: 0.2 });
    for (const [q, l] of [[-4, 17], [1, 21], [6, 12]] as const) if (a > 0 || q < 2) e.back(S.pts(-15, q, -15 + l, q + 0.4), C.ink, { w: 1.6, len: 3, shadow: 0 });
  });
  const girth = S.curve(S.pts(-24, -4, 0, -9, 26, -8, 42, -2));
  e.satinPath(girth, 10, (_x, y, r) => shade(strap, 0.04 - (y + 8) * 0.004 + (r - 0.5) * 0.06), { w: 2.4, slant: 0.05, shadow: 1 });
  for (const s of [-24, 42]) e.button(s, s < 0 ? -4 : -2, 5.6, 0xe4bf68, 2, 0.5, 0x7a5528, { shadow: 1 });
});

/** Taken in a little, so that nothing hangs over the edge. */
const snug = (r: Recipe, s = 0.975): Recipe => (e) => put(e, { s }, r);

export const KEEPSAKES_B: Record<string, Recipe> = { change: snug(change), horse: snug(horse), curtain: snug(curtain), bingo, hook: snug(hook), 'supper.1': supper, 'supper.2': again, telephone, doorframe, chair: chairs, list: snug(list), clock: snug(clock), mending, scissors: snug(scissors), tacking, cat };
