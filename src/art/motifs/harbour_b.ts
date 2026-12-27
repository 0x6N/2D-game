import type { Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp, smoothstep } from '../../core/math.ts';
import { type Emb, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { C, LIT, along, felt, glass, hand, ink, metal, paper, pelt, put, quaver, seat, turn, twine, water } from './kit.ts';

/** A colour with a tremble in it. Flat thread looks printed. */
const tr = (c: Rgb, k = 0.05) => (_x: number, _y: number, r: number): Rgb => shade(c, (r - 0.5) * k);
const SKIN: Rgb = 0xdba888, KNIT: Rgb = 0x5d7a55;

/**
 * Rope thick enough to see the lay of: slanting stitches along a line, three strands to a turn. `T` is how thick; `lit` darkens or lightens it by
 * place. The stitches keep one slant all the way round, so the ends of a coil stay clean.
 */
const rope = (e: Emb, path: S.Shape, T: number, c: Rgb, o: { w?: number; lit?: (x: number, y: number) => number; level?: boolean; shadow?: number } = {}): void => {
  const w = o.w ?? 2.5, turnL = T * 0.86;
  for (const p of S.resample(path, w * 0.8)) {
    const f = (((p.d / turnL) % 1) + 1) % 1, nx = o.level ? 0 : -p.ty, ny = o.level ? 1 : p.tx, tx = o.level ? 1 : p.tx, ty = o.level ? 0 : p.ty, h = T * (0.5 - 0.07 * Math.exp(-(((f - 0.5) / 0.32) ** 2) * -1) * 0), k = T * 0.4;
    const col = shade(c, 0.09 * Math.sin(f * Math.PI) - 0.2 * Math.exp(-((Math.min(f, 1 - f) / 0.1) ** 2)) + (o.lit?.(p.x, p.y) ?? 0) + (e.rnd() - 0.5) * 0.05);
    e.line(p.x - tx * k - nx * h, p.y - ty * k - ny * h, p.x + tx * k + nx * h, p.y + ty * k + ny * h, col, { w, gloss: 0.35, shadow: o.shadow ?? 0.35, twist: 0.4 });
  }
};

/** Sold by the armspan; and here is the armspan. */
const coil: Recipe = (e) => {
  const hemp: Rgb = 0xd0ab72, dark: Rgb = 0x5a3f2a, drab: Rgb = 0x8b6a52, hair: Rgb = 0x8a5434, RX = 60, RY = 14.5, T = 12.4;
  seat(e, 2, 82, 128);
  // the Saturday girl, from the parting down: she is watching what she is doing
  const sleeve = (s: number): void => {
    const p = S.curve(S.pts(s * 15, -29, s * 34, -38, s * 53, -45));
    e.satinPath(S.pts(s * 50, -44, s * 74, -50.4), 8.6, (_x, y, r) => shade(SKIN, 0.03 - (y + 48) * 0.012 + (r - 0.5) * 0.05), { w: 2, slant: 0.1, shadow: 0.4 });
    e.satinPath(p, (t) => 21 - t * 3, (x, y, r) => shade(drab, 0.05 - (y + 38 + Math.abs(x) * 0.12) * 0.008 + (r - 0.5) * 0.05), { w: 2.4, slant: 0.15, shadow: 0.5 });
    // turned back three times, and still too long
    e.satinPath(S.pts(s * 49, -43.6, s * 58, -46.2), 20.4, (_x, _y, r) => shade(drab, 0.12 + (r - 0.5) * 0.05), { w: 2.2, slant: 0, shadow: 0.7 });
  };
  sleeve(-1);
  sleeve(1);
  const sh = S.blob(S.pts(-27, -20, -24, -36, -10, -42, 10, -42, 24, -36, 27, -20), 4);
  felt(e, sh, drab, { puff: 8 });
  turn(e, sh, shade(drab, -0.12), { depth: 12, w: 2.2 });
  for (const s of [-1, 1]) {
    // bunches
    const b = S.blob(S.pts(s * 17, -62, s * 27, -69, s * 36, -60, s * 36, -46, s * 30, -37, s * 23, -46), 4);
    felt(e, b, hair, { puff: 6, shadow: 0.8 });
    pelt(e, b, (x, _y, r) => shade(hair, 0.06 - x * 0.0018 + (r - 0.5) * 0.12), (x, y) => 1.57 - s * 0.5 * clamp01((-50 - y) / 20) + (x - s * 28) * 0.02, { w: 2.5, len: 10, lie: 1.57, gloss: 0.7 });
  }
  const head = S.blob(S.pts(0, -86, 14, -82, 21, -70, 20, -54, 10, -44, 0, -42, -10, -44, -20, -54, -21, -70, -14, -82), 5);
  felt(e, head, hair, { puff: 16, lift: 1 });
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) {
    const u = i / 14, y0 = lerp(-85, -45, u), a = s * lerp(3, 21, Math.sin(Math.PI * clamp01(0.16 + u * 0.72)));
    e.line(s * 0.8, y0, a * 0.55, y0 + 1.6 + u * 2, shade(hair, 0.1 - u * 0.05 - (s > 0 ? 0.05 : 0) + (e.rnd() - 0.5) * 0.07), { w: 2.9, gloss: 0.8, shadow: 0.2 });
    e.line(a * 0.5, y0 + 1.4 + u * 2, a, y0 + 4.4 + u * 1.4, shade(hair, 0.02 - u * 0.05 - (s > 0 ? 0.07 : 0) + (e.rnd() - 0.5) * 0.07), { w: 2.9, gloss: 0.8, shadow: 0.2 });
  }
  e.back(S.pts(0.4, -86, -0.4, -66, 0.4, -46), 0xe8c3a2, { w: 1.7, len: 5, shadow: 0 });
  for (const s of [-1, 1]) e.satinPath(S.pts(s * 19, -66, s * 24, -56), 5, tr(C.duck, 0.08), { w: 1.8, slant: 0, shadow: 0.6 });
  // the coil: far side, dark middle, near side
  const lit = (x: number, y: number): number => 0.06 - ((x + RX) / (2 * RX)) * 0.17 - (y > 40 ? (y - 40) * 0.0012 : 0);
  const ring = (y: number, half: 'back' | 'front', rx = RX, ry = RY): void => rope(e, S.arc(0, y, rx, ry, Math.PI, half === 'back' ? Math.PI * 2 : 0, 26), T, hemp, { lit: (x, yy) => lit(x, yy) - (rx < RX ? 0.13 : 0), level: true });
  e.satin(S.ellipse(0, -17, RX - 3, RY, 0, 30), (x, _y, r) => shade(dark, x * 0.0006 + (r - 0.5) * 0.06), 0, { w: 2.4, shadow: 0.8 });
  ring(-17, 'back');
  rope(e, S.arc(0, -9, RX - 14, RY - 5.4, Math.PI * 1.06, Math.PI * 1.94, 20), 9, shade(hemp, -0.16), { lit, level: true, w: 2.3 });
  for (let k = 0; k < 8; k++) ring(70 - k * 11.9, 'front');
  // up out of the middle, across, and down the other side
  rope(e, S.curve(S.pts(-22, -12, -46, -22, -72, -34, -79, -46)), 7, hemp, { w: 2, lit: () => -0.04 });
  rope(e, S.pts(-80, -51, 80, -51), 7.6, shade(hemp, 0.03), { w: 2.1, shadow: 0.8 });
  rope(e, S.curve(S.pts(80, -48, 84, -30, 80, -12, 84, 6)), 7, hemp, { w: 2, lit: () => -0.05 });
  e.satinPath(S.pts(83.4, 4, 84.6, 11), 8.4, tr(C.delft, 0.08), { w: 1.8, slant: 0 });
  for (const a of [1.2, 1.5, 1.8, 2.1]) e.line(84.6, 11, 84.6 + Math.cos(a) * 9, 11 + Math.sin(a) * 9, shade(hemp, (e.rnd() - 0.5) * 0.12), { w: 1.8, shadow: 0.3 });
  // two fists, as far apart as they go
  for (const s of [-1, 1]) {
    const f = S.blob(S.pts(s * 70, -56, s * 76, -60, s * 85, -58, s * 87, -50, s * 83, -43, s * 74, -43, s * 69, -48), 4);
    felt(e, f, shade(SKIN, -0.04), { puff: 7, shadow: 1 });
    for (let i = 0; i < 4; i++) e.satinPath(S.curve(S.pts(s * (71.4 + i * 4.1), -58 + i * 0.5, s * (72.4 + i * 4.1), -51, s * (71.6 + i * 4), -44 - i * 0.3)), 4.4, (_x, y, r) => shade(SKIN, 0.05 - (y + 51) * 0.009 + (r - 0.5) * 0.05), { w: 1.7, slant: 0.1, shadow: 0.45 });
  }
  // and the price of one of those
  put(e, { x: 7, y: 40, rot: 0.07 }, () => {
    paper(e, 66, 42, { puff: 2, shadow: 1, c: 0xf6ecd4 });
    e.bead(0, -16, 2, 0xb98a45, { shadow: 0.8 });
    hand(e, '9p', 0, 1.6, 14, C.ink, { align: 'center', w: 2.3 });
    hand(e, 'AN ARM', 0, 15.4, 9, C.ink, { align: 'center', w: 1.6 });
  });
};

/** One each, and what each was paid for. Fish are the shiniest thing there is to sew. */
const fish = (e: Emb, seed: number): void => {
  const top = [-81, 3, -74, -5, -60, -12.6, -38, -18.6, -8, -20, 22, -14.6, 48, -6.4, 62, -2.6], bot = [62, 2.8, 48, 6.8, 20, 14.8, -10, 19.6, -38, 18, -60, 12.6, -76, 7];
  const body = [...S.curve(top, 6), ...S.curve(bot, 6)], half = (x: number): number => (x < -30 ? lerp(3, 20, clamp01((x + 81) / 51) ** 0.6) : lerp(20, 2.6, smoothstep(-22, 66, x) ** 1.1));
  const flank = ramp([[0, 0x1f4557], [0.16, 0x2f6b78], [0.36, 0x57959a], [0.44, 0xa9c4c0], [0.52, 0xe3e6dd], [0.7, 0xf6ead9], [0.86, 0xe4cfc0], [1, 0xb7adab]]);
  // tail and fins
  for (const s of [-1, 1]) {
    const f = S.pts(57, 0, 70, s * 9, 86, s * 22, 79, s * 9, 71, 0);
    felt(e, f, 0x3f6a76, { puff: 2, shadow: 1 });
    e.satin(f, (_x, _y, r) => mix(0x2c5564, 0x7ea5a6, r * 0.7), s * 0.66, { w: 1.9, len: 14, gloss: 0.9, shadow: 0.2 });
  }
  e.satin(S.pts(-30, -17, -22, -29, -14, -26, -5, -19), tr(0x35606e, 0.14), 1.05, { w: 1.9, shadow: 0.5, gloss: 0.8 });
  e.satin(S.pts(14, -15, 20, -23, 26, -13), tr(0x35606e, 0.14), 0.9, { w: 1.9, shadow: 0.5, gloss: 0.8 });
  e.satin(S.pts(12, 15.6, 18, 23, 25, 12.6), tr(0xb9b6ae, 0.12), -0.9, { w: 1.9, shadow: 0.5, gloss: 0.8 });
  for (const [x, d] of [[33, 0], [41, 1], [49, 2], [56, 3]] as const) for (const s of [-1, 1]) e.satin(S.pts(x - 3, s * (10 - d * 2.2), x + 4, s * (14.4 - d * 2.2), x + 3, s * (8 - d * 2.2)), tr(0x47717a, 0.12), s * 0.4, { w: 1.6, shadow: 0.4 });
  felt(e, body, 0xd9dcd4, { puff: 16, lift: 1, shadow: 1 });
  e.satin(body, (x, y, r) => flank(clamp01(0.5 + y / (2 * half(x)) + (r - 0.5) * 0.09)), 0, { w: 2.1, len: 19, gloss: 1, shadow: 0.12 });
  // the tiger
  for (let i = 0; i < 14; i++) {
    const x = -48 + i * 7.9, h = half(x), k = (i * 7 + seed) % 5;
    ink(e, S.curve(S.pts(x + 1, -h * 0.98, x - 2.6, -h * 0.74, x + 2.4, -h * 0.42, x - 1.4 + (k % 2) * 2, h * (-0.16 + k * 0.045))), 0x142a3c, { w: 3.5 - i * 0.08, len: 7, even: 0.45, shadow: 0.05, gloss: 0.8 });
  }
  // the head: cap, cheek, gill, a mouth that shuts, an eye that does not
  e.satin([...S.curve(S.pts(-81, 3, -74, -5, -60, -12.6, -50, -16)), ...S.curve(S.pts(-51, -8, -58, -3, -68, 0, -80, 3))], (_x, _y, r) => shade(0x254f5f, (r - 0.5) * 0.08), -0.35, { w: 2, gloss: 1, shadow: 0.1 });
  ink(e, S.curve(S.pts(-51, -14, -46, -4, -47, 7, -54, 14)), 0x3f5a66, { w: 2.5, even: 0.5, shadow: 0.1 });
  ink(e, S.curve(S.pts(-80, 4.4, -72, 5, -64, 8)), 0x3a4654, { w: 2, even: 0.5, shadow: 0 });
  e.satin(S.leaf(-45, 3, 19, 8, 0.24, 0.55), tr(0x7d9ba0, 0.14), 0.24, { w: 1.8, gloss: 0.9, shadow: 0.6 });
  e.satin(S.ellipse(-64, -3.4, 5.6, 5.4), 0xf0d99a, 0.3, { w: 1.6, shadow: 0.3, gloss: 1 });
  e.bead(-64.4, -3.4, 3.4, 0x16131c);
};
const mackerel: Recipe = (e) => {
  put(e, { x: 4, y: -28, rot: 0.1 }, () => fish(e, 1));
  // the harbour-master's, and very large
  const cloth: Rgb = 0xb06a50, hk = S.blob(S.pts(10, 20, 34, 27, 60, 14, 79, 22, 76, 44, 90, 62, 70, 74, 52, 88, 36, 76, 12, 84, 14, 62, 2, 44), 4);
  const under = S.blob(S.pts(20, 16, 44, 10, 74, 16, 86, 36, 82, 60, 50, 74, 22, 66), 4);
  felt(e, under, shade(cloth, -0.13), { puff: 8, shadow: 1 });
  put(e, { x: -4, y: 38, rot: -0.09, flip: true }, () => fish(e, 3));
  void hk;
  const over = S.blob(S.pts(36, 14, 47, 26, 58, 22, 72, 30, 84, 26, 82, 46, 91, 60, 76, 66, 71, 82, 57, 74, 42, 86, 38, 68, 26, 62, 38, 50, 30, 38), 4);
  e.fabric(over, { color: cloth, weave: Weave.Linen, puff: 10, lift: 0.95, shadow: 1, pitch: 1.4 });
  turn(e, over, shade(cloth, -0.11), { depth: 13, w: 2.2 });
  turn(e, over, shade(cloth, 0.08), { depth: 7, w: 2, toward: LIT, wrap: 0.3 });
  for (const [x0, y0, x1, y1, x2, y2] of [[47, 27, 53, 42, 46, 56], [60, 24, 62, 44, 70, 62], [80, 32, 68, 40, 63, 52], [42, 68, 52, 62, 57, 50]] as const) { ink(e, S.curve(S.pts(x0, y0, x1, y1, x2, y2)), shade(cloth, -0.17), { w: 3.2, even: 0.25, shadow: 0.1 }); ink(e, S.curve(S.pts(x0 - 2.6, y0 + 1, x1 - 2.6, y1, x2 - 2, y2)), shade(cloth, 0.1), { w: 2, even: 0.2, shadow: 0 }); }
  for (const [x, y] of [[41, 36], [40, 49], [50, 34], [56, 30], [48, 66], [57, 60], [47, 77], [66, 33], [73, 39], [79, 52], [65, 71], [73, 57], [55, 46], [82, 32], [66, 49], [35, 60]] as const) e.satin(S.ellipse(x, y, 2.9, 2.6, 0, 10), C.cream, 0.4 + x, { w: 1.7, shadow: 0.1 });
  // for the song
  quaver(e, -72, -52, 1.15, C.ink);
};

/** Yes, and back. */
const tern: Recipe = (e) => {
  const white: Rgb = 0xf5efe2, grey: Rgb = 0xaab2c0, tip: Rgb = 0x4c4b60, bill: Rgb = 0xbe4f3b, A = -0.62;
  // the way it came
  e.run(S.curve(S.pts(-62, 62, -46, 80, -16, 88, 12, 80, 14, 64, -2, 58, -12, 70, 2, 86, 34, 90, 70, 80)), 0x5b6480, { w: 2.2, len: 6.4, gap: 4.4, shadow: 0.1 });
  put(e, { x: -4, y: -1, rot: A }, () => {
    // the fork: two long feathers and a short white fan between
    for (const s of [-1, 1]) {
      const f = S.curve(S.pts(-26, s * 3, -52, s * 9, -92, s * (s < 0 ? 17 : 21))), q = S.resample(f, 4), l: S.Shape = [], r: S.Shape = [];
      q.forEach((p, i) => { const h = 4.6 * (1 - (i / q.length) ** 1.4) + 0.5; l.push(p.x + p.ty * h, p.y - p.tx * h); r.unshift(p.x - p.ty * h, p.y + p.tx * h); });
      felt(e, [...l, ...r], white, { puff: 2, shadow: 0.9 });
      e.satin([...l, ...r], (x, _y, k) => shade(mix(white, grey, clamp01((-x - 40) / 60) * 0.7), (k - 0.5) * 0.05), Math.PI + s * -0.2, { w: 1.9, len: 18, shadow: 0.1 });
      ink(e, s < 0 ? l : r, 0x737a92, { w: 1.7, even: 0.6, shadow: 0 });
    }
    for (const s of [-1, 1]) {
      const g = s < 0 ? 1 : 0.95, W = (p: S.Shape): S.Shape => p.map((v, i) => (i & 1 ? v * s * g : v));
      // flight feathers, longest at the tip
      const root = [[21, 60], [15, 53], [9, 46], [4, 39], [0, 32], [-3, 25], [-5, 18]] as const, end = [[-24, 90], [-25, 78], [-24, 67], [-24, 57], [-25, 47], [-26, 37], [-26, 27]] as const;
      for (let i = 6; i >= 0; i--) {
        const p = W(S.pts(root[i]![0], root[i]![1], end[i]![0], end[i]![1])), a = Math.atan2(p[3]! - p[1]!, p[2]! - p[0]!), l = Math.hypot(p[3]! - p[1]!, p[2]! - p[0]!), f = S.leaf(p[0]!, p[1]!, l, 11, a, 0.42);
        felt(e, f, white, { puff: 2, shadow: 0.7 });
        e.satin(f, (x, y, r) => shade(mix(mix(white, grey, 0.45), tip, i < 4 ? clamp01((Math.hypot(x - p[0]!, y - p[1]!) / l - 0.55) * 2.6) * (1 - i * 0.18) : 0), (r - 0.5) * 0.07), a, { w: 2, len: 20, shadow: 0.12 });
        ink(e, S.pts(p[0]!, p[1]!, p[2]!, p[3]!), 0x858ca3, { w: 1.3, even: 0.4, shadow: 0 });
      }
      // the arm of the wing, over the roots of them
      const arm = S.blob(W(S.pts(27, 6, 33, 20, 37, 36, 35, 50, 25, 66, 6, 82, -14, 91, 4, 72, 12, 56, 12, 40, 4, 26, -10, 15, -12, 6)), 5);
      felt(e, arm, grey, { puff: 6, shadow: 0.7 });
      pelt(e, S.offset(arm, -0.6), (x, y, r) => shade(grey, 0.09 - clamp01((30 - x) / 50) * 0.08 + (s < 0 ? 0.04 : -0.03) + (r - 0.5) * 0.08), along(S.curve(W(S.pts(34, 10, 30, 40, 10, 66, -14, 90))), 0), { w: 2.8, len: 10, lie: s * 1.9 });
      ink(e, S.curve(W(S.pts(27, 8, 34, 22, 37, 38, 34, 52, 24, 67, 6, 82, -14, 91))), s < 0 ? white : 0x6d748c, { w: 2.2, even: 0.6 });
    }
    // body, from the shoulders to the rump
    const body = S.blob(S.pts(56, -4, 47, -12, 35, -12, 18, -13, -8, -10, -32, -4, -40, 1, -30, 6, -6, 12, 18, 15, 38, 12, 50, 7), 5);
    felt(e, body, white, { puff: 14, lift: 1, shadow: 1 });
    pelt(e, S.offset(body, -1.2), (x, y, r) => shade(mix(white, grey, clamp01((y > -2 ? (y - 2) / 26 : 0) + (r - 0.5) * 0.24 + clamp01((-y - 3) / 16) * 0.35)), -0.01 - clamp01(-x / 60) * 0.03), (_x, y) => Math.PI + y * 0.012, { w: 2.9, len: 10, lie: Math.PI });
    // a black cap, pulled well down
    const cap = S.blob(S.pts(58, -3, 52, -11, 42, -13.6, 30, -12, 22, -7, 32, -4.6, 44, -2.6, 52, -1), 5);
    felt(e, cap, 0x2a2736, { puff: 4, shadow: 0.5 });
    pelt(e, cap, (_x, _y, r) => mix(0x201d2b, 0x4f4b60, r * 0.7), () => Math.PI + 0.1, { w: 2.3, len: 7, lie: Math.PI });
    // bill
    e.satin(S.pts(55, -4, 66, -3.4, 81, 3.4, 66, 2.6, 55, 3.4), (_x, y, r) => shade(bill, 0.04 - y * 0.012 + (r - 0.5) * 0.06), 0.1, { w: 1.8, gloss: 0.9, shadow: 0.6 });
    e.back(S.curve(S.pts(56, 0.2, 66, 0, 80, 3.4)), 0x7a2d25, { w: 1.2, len: 5, shadow: 0 });
    e.satin(S.ellipse(48, -3.6, 3, 2.6, 0, 10), white, 0, { w: 1.4, shadow: 0 });
    e.bead(48.2, -4, 2.3, 0x15121b);
  });
  // return, second class
  put(e, { x: 64, y: -20, rot: 0.1 }, () => {
    const t = S.pts(-25, -15, 25, -15.6, 25.4, -4, 22.6, 0, 25.2, 4, 25, 15, -25, 15.4, -25.2, 4, -22.4, 0, -25.4, -4);
    e.fabric(t, { color: 0xe9d59a, weave: Weave.Felt, pitch: 1.1, gloss: 0.12, puff: 2, lift: 0.7, shadow: 1 });
    hand(e, 'S.POLE', 0, -3, 8.4, C.bottle, { align: 'center', w: 1.7 });
    e.run(S.pts(-20, 0.6, 20, 0.2), 0x8d8053, { w: 1.1, len: 2.8, gap: 2.4, shadow: 0 });
    hand(e, '& BACK', 0, 11.8, 8.4, C.bottle, { align: 'center', w: 1.7 });
  });
};

/** Thrown properly, this time: from the shoulder. */
const bottle: Recipe = (e) => {
  const A = -0.56, green: Rgb = 0xa9c9a8, rim: Rgb = 0x2f5b4c;
  // the moon, and as much of the sea as it can be bothered with
  e.satinPath(S.arc(-54, -58, 17, 17, 0.35, 0.35 + Math.PI * 1.1, 24), (t) => 11 * Math.sin(Math.PI * t) ** 0.8, (_x, _y, r) => shade(C.butter, 0.02 + (r - 0.5) * 0.06), { w: 2, slant: 0, shadow: 0.6, gloss: 0.8 });
  for (const [x, y, r] of [[-22, -80, 2.2], [10, -72, 1.7], [-84, -22, 1.8], [-34, -34, 1.6]] as const) e.knot(x, y, r, C.butter, { shadow: 0.4 });
  water(e, -6, 92, 60, 4, { gap: 7.6, c: [C.butter, C.sky, C.delft, C.navy], amp: 2.6, w: 2.3 });
  // out of a green cuff
  e.run(S.curve(S.pts(-60, 54, -62, 40, -58, 28, -50, 20)), C.cream, { w: 2.1, len: 5.4, gap: 4, shadow: 0.2 });
  put(e, { x: -72, y: 72, rot: 0.42 }, () => {
    e.fabric(S.pts(-10, 2, 9, 1, 12, 22, -14, 22), { color: KNIT, weave: Weave.Knit, pitch: 1.7, puff: 7, shadow: 1 });
    for (let x = -9; x < 10; x += 4) e.line(x, 1, x - 0.4, 7.6, shade(KNIT, 0.08), { w: 2.2, shadow: 0.3 });
    const palm = S.blob(S.pts(-9, 2, -10, -10, -4, -17, 6, -16, 10, -8, 8, 2), 5);
    felt(e, palm, SKIN, { puff: 7, shadow: 0.9 });
    turn(e, palm, shade(SKIN, -0.12), { depth: 6, w: 1.7 });
    for (const [x, y, a, l, w] of [[-9, -5, -2.75, 15, 6], [-7, -13, -2.05, 17, 5.6], [-2, -16, -1.68, 20, 5.8], [4, -15.6, -1.36, 18, 5.6], [8.4, -11, -0.95, 15, 5]] as const) e.satinPath(S.curve(S.pts(x - Math.cos(a) * 4, y - Math.sin(a) * 4, x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l)), (t) => w * (t > 0.9 ? 0.66 : 1), (_x, _y, r) => shade(SKIN, 0.03 + (r - 0.5) * 0.06), { w: 1.7, slant: 0.2, shadow: 0.4 });
  });
  put(e, { x: 7, y: -7, rot: A, s: 1.12 }, () => {
    const out = [...S.curve(S.pts(-54, -21, -20, -22, 8, -21, 24, -17, 34, -9, 44, -7.4, 56, -7)), ...S.curve(S.pts(56, 7, 44, 7.4, 34, 9, 24, 17, 8, 21, -20, 22, -54, 21)), -58.6, 16, -57, 0, -58.6, -16];
    e.fabric(out, { color: 0x8fb39a, weave: Weave.Silk, puff: 12, lift: 0.9, gloss: 0.9, shadow: 1, pitch: 1.2, worn: 0.3 });
    e.fill(out, (_x, y, r) => mix(0xcfe0c6, 0x4f8570, clamp01((y + 20) / 40 + (r - 0.5) * 0.3)), 0, { w: 1.5, len: 24, spacing: 2.6, shadow: 0, gloss: 1, jitter: 0.5 });
    turn(e, out, 0x3f7560, { depth: 10, w: 1.8 });
    // rolled small, tied, and addressed in capitals
    const roll = S.pts(-48, -10.6, 14, -11.6, 15.6, 0, 14, 10.8, -48, 11.4, -50, 0);
    felt(e, roll, C.cream, { puff: 8, lift: 1, shadow: 0.8 });
    e.satin(S.ellipse(14, -0.4, 3.4, 11, 0, 18), (_x, _y, r) => shade(C.oat, (r - 0.5) * 0.08), 1.57, { w: 1.7, shadow: 0.3 });
    ink(e, S.curve(S.pts(14.6, -5, 16, 0, 14.4, 5, 12.8, 1, 13.8, -2)), 0x9a7f55, { w: 1.4, even: 0.7, shadow: 0 });
    hand(e, 'BRAZIL', -18, 5, 11.4, C.navy, { align: 'center', w: 2, shake: 2 });
    // glass: a lit edge, a dark one, and the light sliding along it
    ink(e, out, rim, { closed: true, w: 2.4, even: 0.7 });
    for (const [x0, x1, y, w] of [[-50, -4, -16.4, 2.6], [2, 14, -16.6, 2.6], [36, 52, -3.6, 1.9]] as const) ink(e, S.pts(x0, y, x1, y), C.milk, { w, even: 0.4, gloss: 1, shadow: 0.1, len: 11 });
    ink(e, S.pts(-46, 16.6, -14, 17.4), 0xd9ead2, { w: 1.7, even: 0.4, shadow: 0, len: 9 });
    // lip and cork
    e.satin(S.rect(63, -6, 11, 12, 1), (_x, y, r) => shade(0xb98a5c, 0.07 - (y + 5) * 0.014 + (r - 0.5) * 0.12), 0, { w: 1.8, len: 9, shadow: 0.6 });
    e.satinPath(S.pts(55, 0, 63.4, 0), 18, (_x, y, r) => shade(0x6a9d86, 0.1 - (y + 8) * 0.014 + (r - 0.5) * 0.05), { w: 2, slant: 0, gloss: 1, shadow: 0.6 });
  });
  // it is raining a very little, along its path
  for (const [x, y, r] of [[-30, 48, 2.6], [-14, 40, 2], [-44, 36, 2.2], [-22, 62, 1.8], [2, 46, 1.7]] as const) e.bead(x, y, r, 0x9fc0c9, { shadow: 0.7 });
};
void metal;
void glass;
void twine;

export const HARBOUR_B: Record<string, Recipe> = {
  'harbour.rope': coil,
  'harbour.mackerel': mackerel,
  'harbour.tern': tern,
  'harbour.bottle': bottle,
};
