import type { Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp, smoothstep } from '../../core/math.ts';
import { type Emb, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { C, LIT, along, band, brooch, felt, hand, ink, metal, paper, pelt, plate, put, quaver, seat, turn, twine, water } from './kit.ts';

/** A colour with a tremble in it. Flat thread looks printed. */
const tr = (c: Rgb, k = 0.05) => (_x: number, _y: number, r: number): Rgb => shade(c, (r - 0.5) * k);
const SKIN: Rgb = 0xdba888, KNIT: Rgb = 0x5d7a55;

/**
 * Rope thick enough to see the lay of: slanting stitches along a line, three strands to a turn. `T` is how thick; `lit` darkens or lightens it by
 * place. */
const rope = (e: Emb, path: S.Shape, T: number, c: Rgb, o: { w?: number; lit?: (x: number, y: number) => number; shadow?: number } = {}): void => {
  const w = o.w ?? 2.5, turnL = T * 0.86;
  for (const p of S.resample(path, w * 0.8)) {
    const f = (((p.d / turnL) % 1) + 1) % 1, nx = -p.ty, ny = p.tx, h = T * 0.5, k = T * 0.4;
    const col = shade(c, 0.09 * Math.sin(f * Math.PI) - 0.2 * Math.exp(-((Math.min(f, 1 - f) / 0.1) ** 2)) + (o.lit?.(p.x, p.y) ?? 0) + (e.rnd() - 0.5) * 0.05);
    e.line(p.x - p.tx * k - nx * h, p.y - p.ty * k - ny * h, p.x + p.tx * k + nx * h, p.y + p.ty * k + ny * h, col, { w, gloss: 0.35, shadow: o.shadow ?? 0.35, twist: 0.4 });
  }
};

/** A head of hair from the back or the top: parted down the middle, combed out to either side, and long enough to cover everything. */
const parted = (e: Emb, x: number, y: number, rx: number, ry: number, c: Rgb): void => {
  const n = Math.round(ry * 0.92), h = S.ellipse(x, y, rx, ry, 0, 32);
  felt(e, h, c, { puff: 15, lift: 1, shadow: 1 });
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const u = i / (n - 1), a = lerp(-1.42, 1.38, u), y0 = y + lerp(-ry * 0.97, ry * 0.9, u), x1 = x + s * Math.cos(a) * rx * 1.02, y1 = y + Math.sin(a) * ry * 1.02, k = 0.4 + e.rnd() * 0.34, mx = lerp(x, x1, k), my = lerp(y0, y1, k * 0.7) - 1, d = (s > 0 ? -0.05 : 0.02) + (e.rnd() - 0.5) * 0.07;
    e.line(x + s * 0.5, y0, mx, my, shade(c, d + 0.04), { w: 2.6, gloss: 0.8, shadow: 0.2 });
    e.line(lerp(x, x1, k - 0.07), lerp(y0, y1, (k - 0.07) * 0.7) - 0.9, x1, y1, shade(c, d - 0.03 - Math.max(0, u - 0.5) * 0.06), { w: 2.8, gloss: 0.8, shadow: 0.2 });
  }
  e.back(S.pts(x, y - ry * 0.97, x + 0.5, y, x, y + ry * 0.92), 0xe8c3a2, { w: 1.7, len: 5, shadow: 0 });
};
/** One of a pair of bunches, tied at (x,y) and hanging to side `s`. */
const bunch = (e: Emb, x: number, y: number, s: number, c: Rgb, tie: Rgb, k = 1): void => put(e, { x, y, s: k }, () => {
  const b = S.blob(S.pts(0, 1, s * 8, -2, s * 15, 8, s * 14, 22, s * 8, 32, s * 4, 20), 4);
  felt(e, b, c, { puff: 6, shadow: 0.9 });
  pelt(e, b, (px, _y, r) => shade(c, 0.05 - (s > 0 ? px * 0.004 : -0.02) + (r - 0.5) * 0.13), (px) => 1.57 - s * 0.3 + (px - s * 9) * 0.03, { w: 2.5, len: 10, lie: 1.57, gloss: 0.7 });
  e.satinPath(S.pts(-s * 1, -4, s * 5, 3), 8, tr(tie, 0.06), { w: 1.8, slant: 0, shadow: 0.8 });
});

/** Sold by the armspan; and here is the armspan. */
const coil: Recipe = (e) => put(e, { x: 0, y: -3.4, s: 0.97 }, () => {
  const hemp: Rgb = 0xd2ad74, dark: Rgb = 0x4f3827, drab: Rgb = 0x7d6a5c, hair: Rgb = 0x8a5434, RX = 60, RY = 14, T = 12.8, ROW = 12.1, TOP = 0;
  seat(e, 2, 82, 126);
  // the Saturday girl, from the parting down, in the last boy's overall
  const sh = S.blob(S.pts(-26, 0, -26, -26, -14, -40, 14, -40, 26, -26, 26, 0), 4);
  felt(e, sh, drab, { puff: 9, shadow: 1 });
  e.satin(sh, (x, y, r) => shade(drab, 0.05 - Math.max(0, x) * 0.004 - (y + 40) * 0.002 + (r - 0.5) * 0.05), 1.571, { w: 2.8, len: 34, shadow: 0.1 });
  for (const s of [-1, 1]) {
    e.satinPath(S.pts(s * 54, -38, s * 77, -47), 9, (_x, y, r) => shade(SKIN, 0.03 - (y + 43) * 0.01 + (r - 0.5) * 0.05), { w: 2, slant: 0.1, shadow: 0.5 });
    e.satinPath(S.curve(S.pts(s * 15, -26, s * 36, -30, s * 54, -37)), (t) => 21 - t * 2, (_x, y, r) => shade(drab, 0.07 - (y + 32) * 0.004 - (s > 0 ? 0.03 : 0) + (r - 0.5) * 0.05), { w: 2.8, slant: 0.15, shadow: 0.7 });
    // turned back three times, and still too long
    e.satinPath(S.pts(s * 50, -35.6, s * 60, -39.6), 23, (_x, _y, r) => shade(drab, 0.15 + (r - 0.5) * 0.05), { w: 2.2, slant: 0, shadow: 0.9 });
  }
  parted(e, 0, -66, 19, 20, hair);
  for (const s of [-1, 1]) bunch(e, s * 18, -62, s, hair, C.duck, 1.02);
  // the coil: far side, dark middle, near side
  const ring = (y: number, half: 1 | -1, rx = RX, ry = RY, t = T, k0 = 0, ox = 0): void => {
    const n = Math.round((rx * 2) / 2.95);
    for (let i = 0; i <= n; i++) {
      const u = lerp(-0.985, 0.985, i / n), q = Math.sqrt(Math.max(0, 1 - u * u)), a = Math.asin(u), f = ((((a * rx * half) / 10.4 + y * 0.37) % 1) + 1) % 1, k = t * 0.42 * q * half, over = Math.max(0, Math.abs(u) * rx - rx + t * 0.5) / (t * 0.5), h = t * 0.5 * Math.sqrt(1 - Math.min(0.9, over * over)), yy = y + half * q * ry;
      e.line(ox + u * rx - k, yy - h, ox + u * rx + k, yy + h, shade(hemp, k0 + 0.07 - (u + 1) * 0.085 + 0.08 * Math.sin(f * Math.PI) - 0.2 * Math.exp(-((Math.min(f, 1 - f) / 0.12) ** 2)) + (e.rnd() - 0.5) * 0.05), { w: 3.45, gloss: 0.35, shadow: 0.4, twist: 0.4 });
    }
  };
  e.satin(S.ellipse(0, TOP, RX - 3, RY, 0, 30), (x, _y, r) => shade(dark, x * 0.0006 + (r - 0.5) * 0.06), 0, { w: 2.5, shadow: 0.8 });
  ring(TOP + 1, -1, RX, RY, T);
  ring(TOP + 9, -1, RX - 13, RY - 5, 9, -0.12);
  // the other end of it has got out at the bottom
  rope(e, S.curve(S.pts(30, 78, 52, 87, 72, 86, 87, 77)), 10, hemp, { w: 2.6, lit: (x) => -0.05 - Math.max(0, x - 40) * 0.0008, shadow: 0.9 });
  e.satinPath(S.pts(83, 80, 88.6, 75.6), 11.6, tr(C.delft, 0.08), { w: 1.8, slant: 0, shadow: 0.7 });
  // coiled by eye
  felt(e, [...S.arc(0, TOP, RX - 3, RY, Math.PI, 0, 20), ...S.arc(0, TOP + 6 * ROW + 1, RX - 3, RY + 3, 0, Math.PI, 20)], shade(hemp, -0.24), { puff: 10, shadow: 1 });
  for (const [k, ox, dr] of [[0, 1.4, 1], [1, -1.8, -1.6], [2, 2, 0.6], [3, -0.6, -1.8], [4, -2.4, 1], [5, 1.6, -0.8], [6, 0, 0]] as const) {
    const y = TOP + (6 - k) * ROW + 1;
    ring(y, 1, RX + dr, RY, T, 0, ox);
    if (k < 6) e.back(S.arc(ox * 0.5, y - T * 0.5 + 0.8, RX - 4, RY, Math.PI * 0.97, Math.PI * 0.03, 24), 0x7a5a38, { w: 1.7, len: 11, shadow: 0, gloss: 0.1 });
  }
  // up out of the middle, across, and down the other side
  rope(e, S.curve(S.pts(-26, 4, -50, -4, -72, -18, -80, -42)), 7, hemp, { w: 2.1, lit: () => -0.03, shadow: 0.7 });
  rope(e, S.pts(-80, -49, 80, -49), 7.8, shade(hemp, 0.03), { w: 2.6, shadow: 0.9 });
  rope(e, S.curve(S.pts(81, -46, 86, -30, 81, -12, 85, 4)), 7, hemp, { w: 2.1, lit: () => -0.05, shadow: 0.7 });
  e.satinPath(S.pts(84.4, 2, 85.6, 9), 8.4, tr(C.delft, 0.08), { w: 1.8, slant: 0 });
  for (const a of [1.2, 1.5, 1.8, 2.1]) e.line(85, 9, 85 + Math.cos(a) * 9, 9 + Math.sin(a) * 9, shade(hemp, (e.rnd() - 0.5) * 0.12), { w: 1.8, shadow: 0.3 });
  // two fists, as far apart as they go
  for (const s of [-1, 1]) {
    const f = S.blob(S.pts(s * 71, -54, s * 77, -58, s * 86, -56, s * 88, -48, s * 84, -41, s * 75, -41, s * 70, -46), 4);
    felt(e, f, shade(SKIN, -0.04), { puff: 7, shadow: 1 });
    for (let i = 0; i < 4; i++) e.satinPath(S.curve(S.pts(s * (72.4 + i * 4.1), -56 + i * 0.5, s * (73.4 + i * 4.1), -49, s * (72.6 + i * 4), -42 - i * 0.3)), 4.4, (_x, y, r) => shade(SKIN, 0.05 - (y + 49) * 0.009 + (r - 0.5) * 0.05), { w: 1.7, slant: 0.1, shadow: 0.45 });
  }
  // and the price of one of those
  put(e, { x: 6, y: 47, rot: 0.07 }, () => {
    paper(e, 70, 44, { puff: 2, shadow: 1, c: 0xf6ecd4 });
    e.bead(0, -17, 2, 0xb98a45, { shadow: 0.8 });
    hand(e, '9p', 0, 0, 15, C.ink, { align: 'center', w: 2.4 });
    hand(e, 'AN ARM', 0, 17, 9.6, C.ink, { align: 'center', w: 1.7 });
  });
});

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
  // the light along his back
  ink(e, S.curve(S.pts(-46, -46, -24, -47, 0, -43, 24, -36, 44, -28)), 0xd5e4e2, { w: 1.9, even: 0.3, gloss: 1, shadow: 0 });
  // for the song
  quaver(e, -72, -52, 1.15, C.ink);
  quaver(e, -33, -64, 0.92, C.ink, true);
  quaver(e, 22, -58, 0.86, C.ink);
  // the harbour-master's, and very large
  const cloth: Rgb = 0xa9503f;
  put(e, { x: -4, y: 38, rot: -0.09, flip: true }, () => fish(e, 3));
  put(e, { x: 57, y: 46, rot: 0.2 }, () => {
    const sq = [...S.curve(S.pts(-32, -33, -10, -29.6, 12, -32, 32, -30)), ...S.curve(S.pts(32, -30, 30, -8, 32.6, 10, 30.6, 32)), ...S.curve(S.pts(30.6, 32, 10, 34, -6, 31, -18, 33)), ...S.curve(S.pts(-33, 18, -30.6, 4, -34, -12, -32, -33))];
    e.fabric(sq, { color: cloth, weave: Weave.Linen, puff: 3, lift: 0.8, shadow: 1, pitch: 1.4 });
    turn(e, sq, shade(cloth, -0.08), { depth: 8, w: 2 });
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { const x = -26.5 + i * 10.7 + (k % 2) * 4.4, y = -25.6 + k * 10.6; if (x < 28 && y - x < 38) e.satin(S.ellipse(x, y, 2.7, 2.5, 0, 10), C.cream, 0.4 + i, { w: 1.7, shadow: 0.1 }); }
    // ironed in four, before all this
    for (const p of [S.pts(-1, -31, 0.4, 0, -1, 32), S.pts(-32, 1, 0, 0, 31, 1)]) ink(e, S.curve(p), shade(cloth, -0.085), { w: 1.7, even: 0.7, shadow: 0, gloss: 0.1 });
    e.run(S.offset(sq, -3.2), C.cream, { w: 1.6, len: 4.4, gap: 2.6, closed: true, shadow: 0.2 });
    // the corner that did the work
    const fl = S.pts(-33.4, 17, -18, 33.4, -13.6, 14);
    felt(e, fl, shade(cloth, 0.13), { puff: 3, shadow: 1 });
    e.satin(fl, (_x, _y, r) => shade(cloth, 0.12 + (r - 0.5) * 0.06), 0.82, { w: 2, len: 20, shadow: 0.1 });
  });
};

/** Yes, and back. */
const tern: Recipe = (e) => {
  const white: Rgb = 0xf5efe2, grey: Rgb = 0x96a0b3, tip: Rgb = 0x4c4b60, bill: Rgb = 0xbe4f3b, A = -0.62;
  // the way it came
  e.run(S.curve(S.pts(-62, 62, -46, 80, -16, 88, 12, 80, 14, 64, -2, 58, -12, 70, 2, 86, 34, 90, 70, 80)), 0x3a4a70, { w: 2.4, len: 6.4, gap: 4.2, shadow: 0.2 });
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
      const root = [[30, 56], [28, 48], [24, 40], [20, 33], [16, 26], [12, 19], [8, 12]] as const, end = [[-37, 91], [-34, 79], [-31, 68], [-29, 58], [-28, 48], [-28, 38], [-27, 28]] as const;
      for (let i = 6; i >= 0; i--) {
        const p = W(S.pts(root[i]![0], root[i]![1], end[i]![0], end[i]![1])), a = Math.atan2(p[3]! - p[1]!, p[2]! - p[0]!), l = Math.hypot(p[3]! - p[1]!, p[2]! - p[0]!), f = S.leaf(p[0]!, p[1]!, l, 13, a, 0.5);
        felt(e, f, white, { puff: 2, shadow: 0.7 });
        e.satin(f, (x, y, r) => shade(mix(mix(white, grey, 0.45), tip, i < 4 ? clamp01((Math.hypot(x - p[0]!, y - p[1]!) / l - 0.55) * 2.6) * (1 - i * 0.18) : 0), (r - 0.5) * 0.07), a, { w: 2, len: 20, shadow: 0.12 });
        ink(e, S.pts(lerp(p[0]!, p[2]!, 0.3), lerp(p[1]!, p[3]!, 0.3), p[2]!, p[3]!), 0x858ca3, { w: 1.3, even: 0.4, shadow: 0 });
      }
      // the arm of the wing, over the roots of them
      const arm = S.blob(W(S.pts(27, 6, 33, 20, 37, 36, 35, 50, 25, 66, 6, 82, -14, 91, 4, 72, 12, 56, 12, 40, 4, 26, -10, 15, -12, 6)), 5);
      felt(e, arm, grey, { puff: 6, shadow: 0.7 });
      pelt(e, S.offset(arm, -0.6), (x, y, r) => shade(grey, 0.09 - clamp01((30 - x) / 50) * 0.08 + (s < 0 ? 0.04 : -0.03) + (r - 0.5) * 0.08), along(S.curve(W(S.pts(34, 10, 30, 40, 10, 66, -14, 90))), 0), { w: 3, len: 11.4, lie: s * 1.9 });
      ink(e, S.curve(W(S.pts(27, 8, 34, 22, 37, 38, 34, 52, 24, 67, 6, 82, -14, 91))), s < 0 ? white : 0x6d748c, { w: 2.2, even: 0.6 });
    }
    // body, from the shoulders to the rump
    const body = S.blob(S.pts(56, -4, 47, -12, 35, -12, 18, -13, -8, -10, -32, -4, -40, 1, -30, 6, -6, 12, 18, 15, 38, 12, 50, 7), 5);
    felt(e, body, white, { puff: 14, lift: 1, shadow: 1 });
    pelt(e, S.offset(body, -1.2), (x, y, r) => shade(mix(white, grey, clamp01((y > -2 ? (y - 2) / 26 : 0) + (r - 0.5) * 0.24 + clamp01((-y - 3) / 16) * 0.35)), -0.01 - clamp01(-x / 60) * 0.03), (_x, y) => Math.PI + y * 0.012, { w: 3.1, len: 11.6, lie: Math.PI });
    // a black cap, pulled well down
    const cap = S.blob(S.pts(58, -3, 52, -11, 42, -13.6, 30, -12, 22, -7, 32, -4.6, 44, -2.6, 52, -1), 5);
    felt(e, cap, 0x2a2736, { puff: 4, shadow: 0.5 });
    pelt(e, cap, (_x, _y, r) => mix(0x201d2b, 0x4f4b60, r * 0.7), () => Math.PI + 0.1, { w: 2.3, len: 7, lie: Math.PI });
    // bill
    const bk = [...S.curve(S.pts(54, -4.6, 66, -4, 82, 3.6)), ...S.curve(S.pts(82, 3.6, 66, 3.4, 54, 4))];
    felt(e, bk, shade(bill, -0.08), { puff: 2, shadow: 1 });
    e.satin(bk, (_x, y, r) => shade(bill, 0.04 - y * 0.014 + (r - 0.5) * 0.05), 0.12, { w: 1.7, len: 40, spacing: 1.15, gloss: 0.9, shadow: 0.1, jitter: 0 });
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
  ink(e, S.arc(-53, -57, 20.6, 20.6, 0.5, 0.2 + Math.PI * 1.06, 24), 0xa97f3c, { w: 1.8, even: 0.2, shadow: 0 });
  for (const [x, y, r] of [[-22, -80, 2.2], [10, -72, 1.7], [-84, -22, 1.8], [-34, -34, 1.6]] as const) e.knot(x, y, r, C.butter, { shadow: 0.4 });
  water(e, -6, 92, 60, 4, { gap: 7.6, c: [C.butter, C.sky, C.delft, C.navy], amp: 2.6, w: 2.3 });
  // out of a green cuff
  for (const [x, y, l] of [[-62, 4, 20], [-60, 17, 15], [-24, 58, 15]] as const) ink(e, S.pts(x, y, x - Math.cos(A) * l, y - Math.sin(A) * l), C.cream, { w: 2.5, even: 0.3, shadow: 0.4, len: 7 });
  put(e, { x: -67, y: 66, rot: 0.42 }, () => {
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

/** Found, confiscated, sharpened; and a plaster sent back with it, to be going on with. */
const penknife: Recipe = (e) => {
  const steel = metal('steel'), brass = metal('brass'), horn: Rgb = 0x7a4a30;
  put(e, { x: 1, y: -20, rot: -0.46, s: 1.06 }, () => {
    // the small blade, half out, and the ring
    put(e, { x: -58, y: -6, rot: 0.92 + Math.PI }, () => {
      const b = [...S.curve(S.pts(-8, -5, -30, -7, -44, -3, -50, 5)), ...S.curve(S.pts(-50, 5, -34, 6, -8, 6))];
      e.fabric(b, { color: 0xb8c1ca, weave: Weave.Silk, puff: 2, lift: 1, gloss: 1, shadow: 1, pitch: 0.8 });
      e.satin(b, (_x, y, r) => steel(clamp01(0.16 + (y + 7) / 26 + (r - 0.5) * 0.08)), 0, { w: 1.9, len: 22, gloss: 1, shadow: 0.1 });
    });
    e.satinPath(S.ellipse(-76, 3, 8, 8, 0, 24), 3.2, (_x, y, r) => brass(clamp01(0.3 + (y + 5) / 26 + (r - 0.5) * 0.12)), { w: 1.6, closed: true, gloss: 1, shadow: 0.9 });
    // the big one, all the way out
    const blade = [...S.curve(S.pts(6, -11, 34, -12.6, 58, -11, 76, -4, 86, 7)), ...S.curve(S.pts(86, 7, 62, 10.6, 34, 11.4, 6, 11))];
    e.fabric(blade, { color: 0xc2cad1, weave: Weave.Silk, puff: 3, lift: 1.1, gloss: 1, shadow: 1, pitch: 0.8 });
    e.satin(blade, (_x, y, r) => (y > 5.4 ? shade(0xfaf6ea, (r - 0.5) * 0.04) : steel(clamp01(0.86 - (y + 12) / 24 + (r - 0.5) * 0.1))), 0, { w: 2, len: 34, gloss: 1, shadow: 0.1 });
    ink(e, S.curve(S.pts(7, 5.4, 34, 5.8, 60, 5.2, 80, 4)), 0x6d7888, { w: 1.6, even: 0.6, shadow: 0 });
    ink(e, blade, 0x4d5868, { closed: true, w: 1.9, even: 0.45, shadow: 0 });
    ink(e, S.curve(S.pts(22, -7.4, 31, -8.2, 40, -7.2)), 0x3f4858, { w: 2.6, even: 0.4, shadow: 0 });
    // the handle: a bit of antler between two brass ends
    const grip = [...S.curve(S.pts(-68, -11, -46, -15.4, -18, -14.4, 12, -13)), ...S.curve(S.pts(12, 13, -18, 17.4, -46, 16, -68, 12)), ...S.curve(S.pts(-68, 12, -72.6, 0, -68, -11))];
    felt(e, grip, horn, { puff: 13, lift: 1, shadow: 1 });
    e.satin(grip, (x, y, r) => shade(mix(horn, 0xc29468, clamp01(Math.sin(x * 0.21 + Math.sin(y * 0.3) * 1.4) * 0.8 + (r - 0.5) * 0.5)), 0.12 - clamp01((y + 14) / 30) * 0.25 + (r - 0.5) * 0.04), 0, { w: 2.3, len: 15, gloss: 0.8, shadow: 0.15 });
    for (const [x0, y0, x1, y1] of [[-50, -8, -36, -9.6], [-30, -2, -12, -4], [-48, 3, -32, 5], [-20, 8, -8, 7], [-22, -10, -12, -9]] as const) ink(e, S.curve(S.pts(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2 + 1.6, x1, y1)), 0x3c2419, { w: 2.2, even: 0.3, shadow: 0 });
    for (const [x0, x1] of [[-71, -56], [-2, 13]] as const) e.satinPath(S.pts(x0, 0.4, x1, 0.2), (t) => (x0 < -50 ? lerp(20, 28.4, Math.sin(t * 1.571)) : lerp(30, 26.4, t)), (_x, y, r) => brass(clamp01((y + 15) / 31 + (r - 0.5) * 0.1)), { w: 1.9, slant: 0, gloss: 1, shadow: 0.5 });
    for (const x of [-62, 5]) e.bead(x, 0.4, 2.5, 0xf0d28a, { shadow: 0.7 });
    e.bead(-30, 0.6, 2.2, 0xe3bd6b, { shadow: 0.7 });
  });
  // a very small star, on the edge
  for (const [a, l] of [[0, 9], [1.571, 12], [3.142, 9], [4.712, 12], [0.785, 5], [2.356, 5], [3.927, 5], [5.498, 5]] as const) e.line(68 + Math.cos(a) * 2.4, -44 + Math.sin(a) * 2.4, 68 + Math.cos(a) * l, -44 + Math.sin(a) * l, C.butter, { w: 1.9, shadow: 0.3, gloss: 1 });
  // what came back with it
  twine(e, S.curve(S.pts(-68, 18, -74, 34, -62, 48, -40, 50, -26, 55)), 2.2, C.oat);
  put(e, { x: 32, y: 53, rot: -0.07 }, () => {
    const t = S.pts(-56, -10, -45, -22, 54, -21, 53, 23, -45, 22, -56, 11);
    e.fabric(t, { color: 0xecd6a8, weave: Weave.Felt, pitch: 1.1, gloss: 0.12, puff: 3, lift: 0.7, shadow: 1 });
    e.satinPath(S.ellipse(-46, 0, 4.6, 4.6, 0, 16), 3, C.madder, { w: 1.5, closed: true });
    e.satin(S.ellipse(-46, 0, 2.8, 2.8, 0, 10), C.bark, 0.4, { w: 1.4, shadow: 0 });
    hand(e, 'SHARP', 6, -0.6, 15, C.navy, { align: 'center', w: 2.5 });
    hand(e, 'NOW', 6, 17, 11.4, C.navy, { align: 'center', w: 2 });
  });
  put(e, { x: -46, y: 67, rot: 0.34 }, () => {
    const p = S.rect(-32, -11, 64, 22, 10), k: Rgb = 0xd9a07c;
    e.fabric(p, { color: k, weave: Weave.Linen, pitch: 1.2, puff: 5, lift: 0.8, shadow: 1 });
    turn(e, p, shade(k, -0.09), { depth: 5, w: 1.7 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) e.knot(s * (15 + i * 5), j * 5, 1.1, 0x9c6547, { shadow: 0 });
    felt(e, S.rect(-9.6, -9.4, 19, 18.8, 1.6), 0xf0cfae, { puff: 3, shadow: 0.8 });
    e.run(S.rect(-8, -7.8, 16, 15.6), 0xc58e69, { w: 1.2, len: 2.6, gap: 2, closed: true, shadow: 0 });
  });
  twine(e, S.curve(S.pts(-26, 55, -20, 55, -14, 56)), 2.2, C.oat);
};

/** The portrait of Nell is the pink part. It is a very good likeness. */
const thumb: Recipe = (e) => put(e, { rot: 0.045 }, () => {
  paper(e, 166, 172, { puff: 3, c: 0xf5ecd9, deckle: 1 });
  const L = -71, R = 71, T = -74, B = 46, SEA = 4;
  const sky = ramp([[0, 0x9fbfc4], [0.6, 0xcbd8cd], [1, 0xefdfbc]]), sea = ramp([[0, 0x8fb2b6], [0.4, 0x6690a3], [1, 0x476f8c]]);
  e.satin(S.rect(L, T, R - L, SEA - T), (_x, y, r) => sky((y - T) / (SEA - T) + (r - 0.5) * 0.14), 0, { w: 2.7, len: 48, gloss: 0.4, shadow: 0.1 });
  e.satin(S.rect(L, SEA, R - L, B - SEA), (_x, y, r) => sea((y - SEA) / (B - SEA) + (r - 0.5) * 0.16), 0, { w: 2.7, len: 48, gloss: 0.6, shadow: 0.1 });
  // the end of the point
  const land = [...S.curve(S.pts(L, 14, -58, 9, -34, 8, -8, 14, 20, 24, 52, 27, R, 32)), R, B, L, B];
  felt(e, land, 0x93a670, { puff: 4, shadow: 0.5 });
  turn(e, land, shade(0x93a670, 0.08), { depth: 9, w: 2.1, toward: -Math.PI / 2, wrap: 0.3 });
  for (const [x, y] of [[-62, 24], [-50, 36], [-16, 30], [-4, 40], [30, 38], [-32, 42], [50, 40]] as const) for (const k of [-1, 0, 1]) e.line(x + k * 2, y, x + k * 3.6, y - 6 + Math.abs(k) * 1.6, 0x66804d, { w: 1.7, shadow: 0.2 });
  // the lighthouse
  const LX = -38, half = (y: number): number => lerp(9, 15, clamp01((y + 46) / 64)), tower = S.pts(LX - 9, -46, LX + 9, -46, LX + 15, 18, LX - 15, 18);
  felt(e, tower, C.milk, { puff: 6, shadow: 0.9 });
  e.satin(tower, (x, y, r) => { const u = (x - LX) / half(y), b = (y > -32 && y < -17) || (y > -2 && y < 11) ? 0xb5614a : 0xf4ead6; return shade(b, 0.03 - clamp01((u + 0.4) / 1.4) * 0.17 + (r - 0.5) * 0.04); }, 0, { w: 2.1, len: 34, shadow: 0.15, gloss: 0.5 });
  e.satin(S.rect(LX - 6, -60, 12, 11), (x, _y, r) => (Math.abs(x - LX) < 3 ? 0xf7dc8c : shade(0xe5b758, (r - 0.5) * 0.08)), 1.571, { w: 1.9, shadow: 0.4, gloss: 1 });
  e.satinPath(S.pts(LX - 13, -47.6, LX + 13, -47.6), 4.4, C.navy, { w: 1.8, slant: 0, shadow: 0.6 });
  e.satin(S.pts(LX - 8, -60, LX, -69, LX + 8, -60), 0xa4523f, 0, { w: 1.9, shadow: 0.5 });
  e.line(LX - 2, 17, LX - 2, 11, 0x5b4335, { w: 5, shadow: 0 });
  e.line(LX, -8, LX, -12, 0x4a5568, { w: 3.4, shadow: 0 });
  // the singer. She is waving
  const frock: Rgb = 0xe0a94a;
  for (const s of [-1, 1]) {
    e.satinPath(S.pts(14 + s * 3.4, 22, 14 + s * 4.4, 37), 4, tr(SKIN), { w: 1.7, slant: 0, shadow: 0.4 });
    e.satin(S.ellipse(14 + s * 5.6, 38.6, 4, 2.4, 0, 10), 0x6b4330, 0, { w: 1.6, shadow: 0.4 });
  }
  e.satinPath(S.curve(S.pts(8, -2, -2, -8, -8, -19)), 4, tr(SKIN), { w: 1.7, slant: 0.1, shadow: 0.4 });
  e.line(-8, -19, -10.4, -24, SKIN, { w: 3 });
  e.line(-8, -19, -6, -24.6, SKIN, { w: 2.4 });
  const fr = S.pts(8, -7, 21, -7, 22, 4, 27, 25, 2, 25, 7, 4);
  felt(e, fr, frock, { puff: 5, shadow: 0.9 });
  e.satin(fr, (x, y, r) => shade(frock, 0.04 - Math.max(0, x - 14) * 0.007 + (y > 20 ? -0.08 : 0) + (r - 0.5) * 0.06), 1.571, { w: 2, len: 20, shadow: 0.1 });
  // and there it is
  const th = [...S.curve(S.pts(20, T, 4, -56, -5, -38, -4, -20, 6, -8, 22, -4, 40, -8, 57, -18, R, -28)), R, T], pink: Rgb = 0xe0a288, ax = 2.43;
  felt(e, th, pink, { puff: 26, lift: 1, shadow: 1 });
  e.satin(th, (x, y, r) => { const d = Math.hypot((x - 42) / 58, (y + 50) / 50); return shade(mix(0xecb79c, 0xc67a69, clamp01(d * 1.05 - 0.28 + (r - 0.5) * 0.12)), (r - 0.5) * 0.03); }, ax, { w: 2.9, len: 40, gloss: 0.5, shadow: 0.1 });
  // line by line
  const cx = 24, cy = -34, co = Math.cos(ax), si = Math.sin(ax), pr: Rgb = 0x9d5348;
  for (let i = 0; i < 6; i++) {
    const a = 4 + i * 5.6, b = 3 + i * 4.5, open = i < 2 ? 0 : 0.35 + i * 0.1, p: S.Shape = [];
    for (let k = 0; k <= 26; k++) { const t = lerp(open - Math.PI, Math.PI - open, k / 26), u = Math.cos(t) * a * (Math.cos(t) > 0 ? 1 : 1.7), v = Math.sin(t) * b + Math.sin(t * 3 + i) * 0.5; const x = cx + u * co - v * si, y = cy + u * si + v * co; if (y > T + 2 && x < R - 2) p.push(x, y); }
    ink(e, p, pr, { w: 1.9, even: 0.6, shadow: 0, len: 6 });
  }
  // captioned at the time
  hand(e, 'Me and Mum', -6, 72, 15, C.ink, { align: 'center', w: 2.1, shake: 2, slope: 0.08 });
  ink(e, S.curve(S.pts(59, 68, 68, 52, 62, 26, 50, 4)), C.ink, { w: 2.3, even: 0.8, shadow: 0.1 });
  for (const a of [0.5, 1.5]) e.line(49.6, 3, 49.6 + Math.cos(a) * 9, 3 + Math.sin(a) * 9, C.ink, { w: 2.2, shadow: 0.1 });
});

/** F on the top line, B flat in the middle. The space was there for anybody. */
const foghorn: Recipe = (e) => {
  const iron = metal('iron'), copper = metal('copper'), white: Rgb = 0xefe5cf, coral: Rgb = 0xb5614a;
  // rock and sea
  water(e, -90, 30, 74, 3, { gap: 6.4, c: [C.milk, C.sky, C.delft], amp: 2.4, w: 2.2 });
  put(e, { x: -8, y: 6.4, s: 0.92 }, () => {
    const rock = S.blob(S.pts(-88, 74, -82, 58, -60, 50, -30, 54, -8, 62, 4, 76, -30, 82, -66, 82), 4);
    felt(e, rock, 0x7d756f, { puff: 10, shadow: 1 });
    turn(e, rock, 0x57525a, { depth: 12, w: 2.3 });
    turn(e, rock, 0xaaa094, { depth: 9, w: 2.1, toward: LIT, wrap: 0.2 });
    // the tower
    const TX = -54, half = (y: number): number => lerp(19, 26, clamp01((y + 30) / 96)), tw = S.pts(TX - 19, -30, TX + 19, -30, TX + 26, 66, TX - 26, 66);
    felt(e, tw, white, { puff: 12, shadow: 1 });
    e.satin(tw, (x, y, r) => shade(y > 22 && y < 40 ? coral : white, 0.04 - clamp01(((x - TX) / half(y) + 0.5) / 1.5) * 0.2 + (r - 0.5) * 0.04), 0, { w: 2.4, len: 48, shadow: 0.1, gloss: 0.4 });
    e.satin([...S.arc(TX, -32, 21, 17, Math.PI, Math.PI * 2, 14), TX + 21, -29, TX - 21, -29], (x, _y, r) => iron(clamp01(0.5 + (x - TX) / 44 + (r - 0.5) * 0.1)), 1.571, { w: 2.2, gloss: 0.9, shadow: 0.6 });
    e.satinPath(S.pts(TX - 24, -28.6, TX + 24, -28.6), 5.4, (x, _y, r) => iron(clamp01(0.5 + (x - TX) / 50 + (r - 0.5) * 0.1)), { w: 1.9, slant: 0, shadow: 0.8, gloss: 0.9 });
    e.satin([...S.arc(TX - 4, 54, 7.4, 8, Math.PI, Math.PI * 2, 8), TX + 3.4, 66, TX - 11.4, 66], tr(0x4a3a3a, 0.08), 0, { w: 1.9, shadow: 0 });
    e.satin(S.rect(TX - 9, 1, 9, 11, 1), tr(0x4a5568, 0.1), 0, { w: 1.8, shadow: 0 });
    // the horn, coming out of the side of it like a remark
    const mx = 18, my = -30, th = -0.24, rx = 13, ry = 43, at = (u: number, v: number): [number, number] => [mx + u * Math.cos(th) - v * Math.sin(th), my + u * Math.sin(th) + v * Math.cos(th)];
    const prof = (u: number): number => 6.4 + 2 * u + 33 * u ** 3.2, L = 74, up: S.Shape = [], dn: S.Shape = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16; up.push(...at(lerp(-L, 0, u), -prof(u))); dn.unshift(...at(lerp(-L, 0, u), prof(u))); }
    felt(e, [...up, ...dn], 0x4a4855, { puff: 14, lift: 1, shadow: 1 });
    for (const p of S.resample(S.pts(...at(-L, 0), ...at(0, 0)), 1.85)) {
      const u = clamp01(p.d / L), h = prof(u), bow = 11 * u ** 3;
      // round the bell in short stitches, round the throat in one or two
      const n = h < 12 ? 2 : 6, ring = (v: number): [number, number] => at(u * L - L - (1 - v * v) * bow, v * h);
      for (let k = 0; k < n; k++) { const v0 = lerp(-1, 1, k / n), v1 = lerp(-1, 1, (k + 1) / n); e.line(...ring(v0), ...ring(v1), iron(clamp01(0.5 + ((v0 + v1) / 2 - 0.02) * 0.5 + (e.rnd() - 0.5) * 0.05)), { w: 2.3, gloss: 0.9, shadow: 0.1 }); }
    }
    const boss = S.ellipse(...at(-L + 1.5, 0), 4.6, 13.4, th, 20);
    felt(e, boss, 0x4a4855, { puff: 3, shadow: 1 });
    e.satin(boss, (x, y, r) => iron(clamp01(0.4 + (y - at(-L, 0)[1]) / 34 + (r - 0.5) * 0.1)), 1.571 + th, { w: 1.9, len: 30, gloss: 1, shadow: 0.1 });
    const mouth = S.ellipse(mx, my, rx, ry, th, 34);
    e.satin(mouth, (x, y, r) => { const d = Math.hypot(x - mx + 6, (y - my) * 0.4); return mix(0x3a2024, 0xa9523f, clamp01(d / 19 - 0.1 + (r - 0.5) * 0.2)); }, 1.571 + th, { w: 2.3, len: 30, gloss: 0.5, shadow: 0.2 });
    e.satinPath(mouth, 5, (x, y, r) => iron(clamp01(0.34 + ((x - mx) * 0.6 + (y - my) * 0.8) / 90 + (r - 0.5) * 0.14)), { w: 2, closed: true, gloss: 1, shadow: 0.7 });
  });
  // five wires for it to sit on
  const line = (k: number): number => -77 + k * 12.6;
  for (let k = 0; k < 5; k++) e.back(S.curve(S.pts(14 + k * 3.4, line(k) + 1.2, 54, line(k) - 0.6, 91, line(k) + 0.4)), 0x4f4c63, { w: 1.9, len: 8, shadow: 0.25 });
  // the kettle, on the same subject
  put(e, { x: 42, y: 81, s: 0.94 }, () => {
    seat(e, 0, 1, 62, 0x5b5468, { n: 2, h: 5 });
    ink(e, S.curve(S.pts(-17, -44, -14, -62, 8, -64, 15, -44)), 0x3b3042, { w: 4.4, even: 0.9 });
    e.satinPath(S.curve(S.pts(24, -16, 34, -22, 36, -36, 43, -41)), (t) => 11 - t * 4.6, (x, _y, r) => copper(clamp01(0.3 + (x - 26) / 30 + (r - 0.5) * 0.14)), { w: 2, slant: 0.1, gloss: 1, shadow: 0.7 });
    const pot1 = S.blob(S.pts(-28, -2, -32, -14, -27, -30, -14, -40, 0, -42, 14, -40, 26, -30, 31, -14, 27, -2, 0, 1), 5);
    felt(e, pot1, 0xa75a38, { puff: 16, lift: 1, shadow: 1 });
    e.satin(pot1, (x, y, r) => copper(clamp01(0.5 + x / (66 - Math.max(0, -y - 16) * 0.7) + (r - 0.5) * 0.07)), 1.571, { w: 2.4, len: 28, gloss: 1, shadow: 0.1 });
    e.satinPath(S.curve(S.pts(-13, -40, 0, -42.4, 13, -40)), 4.4, (x, _y, r) => copper(clamp01(0.5 + x / 30 + (r - 0.5) * 0.1)), { w: 1.8, slant: 0, gloss: 1, shadow: 0.6 });
    e.bead(0, -46.4, 3.6, 0x3b3042, { shadow: 0.8 });
    ink(e, S.curve(S.pts(44, -44, 51, -54, 43, -62, 47, -74)), 0x9a93a6, { w: 2.6, even: 0.4, shadow: 0 });
    ink(e, S.curve(S.pts(43, -45, 50, -55, 42, -63, 46, -75)), C.milk, { w: 3, even: 0.4, shadow: 0.1, gloss: 0.7 });
  });
  // who had what
  const note = (x: number, k: number, c: Rgb, z = 1): void => {
    const y = line(k), h = S.xf(S.ellipse(0, 0, 8, 5.7, 0, 20), { x, y, rot: -0.38, s: z });
    e.satinPath(S.pts(x - 6.4 * z, y + 2, x - 6.6 * z, y + 30 * z), 2.8, tr(c), { w: 1.6, slant: 0, shadow: 0.5 });
    felt(e, h, shade(c, -0.1), { puff: 3, shadow: 1 });
    e.satin(h, (_x, _y, r) => shade(c, (r - 0.5) * 0.08), 0.5, { w: 1.9, gloss: 0.8, shadow: 0.1 });
  };
  note(37, 0, 0x35303f, 1.1);
  hand(e, 'b', 44, line(2) + 5, 17, 0xa85a37, { w: 2.5 });
  note(61, 2, 0xa85a37, 1.1);
  note(81, 1, 0xe3a53c, 1.24);
};

/** It had always been there. Ask anybody in a bathing cap. */
const buoy: Recipe = (e) => put(e, { x: 4, y: 1, s: 0.95 }, () => {
  const coral: Rgb = 0xc06a4c, cream: Rgb = 0xf1e5cb, wet: Rgb = 0x3f6484, cap: Rgb = 0xe2b14c;
  // the swimmer: feet first, being furthest off
  for (const [x, y, a, l] of [[-84, 34, -2.2, 11], [-78, 28, -1.7, 15], [-88, 44, -2.9, 8], [-70, 32, -1.3, 10]] as const) e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, C.milk, { w: 2.5, shadow: 0.5 });
  for (const [x, y, a] of [[-80, 42, -0.9], [-69, 45, -0.5]] as const) put(e, { x, y, rot: a }, () => {
    const f = S.blob(S.pts(-4, 6, -5, -4, -4, -13, 1, -17, 5, -13, 5, -2, 4, 6), 4);
    felt(e, f, SKIN, { puff: 5, shadow: 0.9 });
    turn(e, f, shade(SKIN, -0.12), { depth: 4, w: 1.6 });
    for (let i = 0; i < 4; i++) e.knot(-3.4 + i * 2.6, -16.4 + Math.abs(i - 1) * 1.1, 1.7, shade(SKIN, 0.04), { shadow: 0.3 });
  });
  // what is left of where it used to be
  put(e, { x: 25, y: -4, rot: 0.17 }, () => {
    const tone = (c: Rgb): ((t: number) => Rgb) => ramp([[0, shade(c, -0.05)], [0.26, shade(c, 0.1)], [0.46, c], [0.8, shade(c, -0.17)], [1, shade(c, -0.11)]]), tc = tone(coral), tw = tone(cream);
    // lamp and cage
    e.satin(S.ellipse(0, -71, 7.6, 8.6, 0, 18), (x, y, r) => shade(0xf0c75f, 0.08 - (x + y + 71) * 0.012 + (r - 0.5) * 0.06), 0, { w: 1.9, gloss: 1, shadow: 0.7 });
    for (const x of [-1, 0, 1]) ink(e, S.curve(S.pts(x * 9.6, -60, x * 10.6, -71, x * 3, -82)), 0x3b3a4c, { w: 2.2, even: 0.9 });
    ink(e, S.pts(-10.4, -71, 10.4, -71), 0x3b3a4c, { w: 1.9, even: 0.9 });
    e.bead(0, -83, 3, 0x3b3a4c);
    // the cone, in stripes
    const hw = (y: number): number => lerp(11, 33, clamp01((y + 60) / 66)), cone = [-11, -60, 11, -60, ...S.curve(S.pts(16, -38, 24, -14, 34, 8)), ...S.curve(S.pts(-34, 8, -24, -14, -16, -38))];
    felt(e, cone, cream, { puff: 14, shadow: 1 });
    e.satin(cone, (x, y, r) => { const u = clamp01(0.5 + x / (2 * hw(y)) + (r - 0.5) * 0.06), yy = y + 3.4 * (1 - (x / hw(y)) ** 2); return ((yy + 62) / 15.6) % 2 < 1 ? tc(u) : tw(u); }, 0, { w: 2.2, len: 26, gloss: 0.7, shadow: 0.1 });
    // the drum it stands on
    const drum = [...S.arc(0, 10, 47, 9, Math.PI, 0, 18), ...S.curve(S.pts(49, 22, 47, 40, 40, 58)), ...S.curve(S.pts(-40, 58, -47, 40, -49, 22))];
    e.satin(S.ellipse(0, 10, 47, 9, 0, 30), (x, _y, r) => shade(coral, -0.06 - x * 0.001 + (r - 0.5) * 0.05), 0, { w: 2.2, shadow: 0.7 });
    felt(e, drum, coral, { puff: 14, shadow: 1 });
    e.satin(drum, (x, _y, r) => tc(clamp01(0.5 + x / 98 + (r - 0.5) * 0.05)), 1.571, { w: 2.5, len: 30, gloss: 0.7, shadow: 0.1 });
    ink(e, S.arc(0, 11, 47, 9, Math.PI, 0, 22), shade(coral, 0.14), { w: 2, even: 0.5, shadow: 0 });
    for (const x of [-1, 1]) e.bead(x * 40, 18, 2.4, 0x7d3d2b, { shadow: 0.4 });
  });
  put(e, { x: 25, y: -4, rot: 0.17 }, () => {
    hand(e, 'NO', 9, 30.6, 11.6, cream, { align: 'center', w: 2.3 });
    hand(e, 'FARTHER', 9.6, 44, 9.6, cream, { align: 'center', w: 2 });
  });
  // shoulders, a cap with a flower on it, and two hands flat against the paint
  const back = S.blob(S.pts(-58, 54, -56, 40, -44, 32, -30, 34, -24, 44, -24, 56), 4);
  felt(e, back, SKIN, { puff: 8, shadow: 0.9 });
  turn(e, back, shade(SKIN, -0.12), { depth: 8, w: 1.9 });
  for (const s of [0, 1]) ink(e, S.curve(S.pts(-50 + s * 16, 37 - s * 2, -48 + s * 12, 46, -44 + s * 6, 54)), C.navy, { w: 3.4, even: 0.9 });
  e.satinPath(S.curve(S.pts(-34, 40, -26, 30, -14, 25)), (t) => 8.6 - t * 2, (_x, y, r) => shade(SKIN, 0.05 - (y - 32) * 0.008 + (r - 0.5) * 0.05), { w: 1.9, slant: 0.1, shadow: 0.6 });
  e.satinPath(S.curve(S.pts(-30, 48, -20, 44, -9, 43)), (t) => 8.6 - t * 2, (_x, y, r) => shade(SKIN, 0.03 - (y - 46) * 0.008 + (r - 0.5) * 0.05), { w: 1.9, slant: 0.1, shadow: 0.6 });
  for (const [x, y] of [[-13, 24], [-8, 42]] as const) for (let i = 0; i < 4; i++) { const a = -1.15 + i * 0.36; e.line(x, y, x + Math.cos(a) * 9.6, y + Math.sin(a) * 9.6, shade(SKIN, 0.04 - i * 0.02), { w: 3.2, shadow: 0.6 }); }
  const hd = S.blob(S.pts(-44, 34, -58, 30, -63, 16, -57, 3, -44, -2, -31, 3, -26, 16, -31, 30), 5);
  felt(e, hd, cap, { puff: 14, lift: 1, shadow: 1 });
  e.satin(hd, (x, y, r) => shade(cap, 0.08 - clamp01(Math.hypot(x + 50, y - 8) / 34) * 0.24 + (r - 0.5) * 0.05), 0.4, { w: 2.2, len: 22, gloss: 0.8, shadow: 0.1 });
  for (const k of [-1, 0, 1]) ink(e, S.curve(S.pts(-44 + k * 6, -1 + Math.abs(k) * 2, -44 + k * 13, 14, -44 + k * 9, 32 - Math.abs(k))), shade(cap, -0.17), { w: 1.9, even: 0.4, shadow: 0 });
  e.flower(-37, 4, 9.4, C.milk, C.coral, 6, { w: 1.9, shadow: 0.7 });
  // the sea: out of the way at one end, all over the place at the other
  const sea = [...S.curve(S.pts(-90, 52, -74, 47, -60, 52, -44, 48, -28, 53, -10, 49, 10, 56, 32, 60, 52, 58, 70, 50, 82, 47, 91, 53)), ...S.curve(S.pts(88, 74, 50, 82, 0, 84, -50, 80, -88, 70))];
  e.satin(sea, (_x, y, r) => mix(0x8db4bf, wet, clamp01((y - 50) / 28 + (r - 0.5) * 0.5)), 0, { w: 2.5, spacing: 2.4, len: 38, gloss: 0.9, shadow: 0.3 });
  ink(e, S.curve(S.pts(-90, 52, -74, 47, -60, 52, -44, 48, -28, 53, -10, 49, 10, 56, 32, 60, 52, 58, 70, 50, 82, 47, 91, 53)), C.milk, { w: 3, even: 0.8, shadow: 0.3 });
  water(e, -80, 80, 66, 2, { gap: 8, c: [C.milk, C.sky], amp: 2.2, w: 2.1 });
  for (const [x, y, a, l] of [[74, 47, -0.5, 13], [70, 45, -1, 15], [79, 50, -0.1, 11]] as const) e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, C.milk, { w: 2.6, shadow: 0.4 });
});

/** Hers was four stitches by three. What it held had to be worth it. */
const keeps: Recipe = (e) => put(e, { x: 1, y: 1, rot: -0.03 }, () => {
  const cloth: Rgb = 0x353246, thread: Rgb = C.cream, Y = -6;
  // the inside of it
  const back = S.blob(S.pts(-62, -8, -40, -22, 0, -25, 42, -22, 62, -8, 58, 20, -58, 20), 5);
  e.fabric(back, { color: shade(cloth, -0.07), weave: Weave.Denim, pitch: 3, puff: 5, shadow: 1 });
  e.satin(back, (_x, y, r) => shade(0x1d1a28, (y + 20) * -0.0016 + (r - 0.5) * 0.05), 0.12, { w: 2.6, len: 34, shadow: 0.1, gloss: 0.3 });
  // a limpet: a small hat, ribbed, off a rock at low water
  put(e, { x: 1, y: -8, rot: 0.1 }, () => {
    const l = [...S.curve(S.pts(-32, 8, -25, -14, -9, -47, -1, -52)), ...S.curve(S.pts(-1, -52, 8, -46, 25, -14, 33, 8)), ...S.curve(S.pts(33, 8, 16, 15, -14, 15, -32, 8))];
    felt(e, l, 0xb99a78, { puff: 14, lift: 1, shadow: 1 });
    for (let i = 0; i < 25; i++) {
      const u = i / 24, a = lerp(-32, 33, u), by = 9 + Math.sin(u * Math.PI) * 6, k = i % 3 === 0 ? 0x8a6a4e : i % 3 === 1 ? 0xefdcb6 : 0xcaa57c;
      for (const [f, g] of [[0, 0.36], [0.34, 0.7], [0.68, 1.03]] as const) e.line(lerp(-1, a, f), lerp(-51, by, f), lerp(-1, a, g), lerp(-51, by, g), shade(k, 0.05 - u * 0.12 + (e.rnd() - 0.5) * 0.06 - (f === 0.34 ? 0.05 : 0)), { w: lerp(1.5, 3, g), shadow: 0.2, gloss: 0.6 });
    }
    e.satin(S.ellipse(-1, -50, 4, 3, 0, 10), 0xefdcb6, 0.4, { w: 1.6, shadow: 0.4 });
  });
  // a tooth: hers, front, lower
  put(e, { x: -37, y: -16, rot: -0.2 }, () => {
    const t = S.blob(S.pts(-14, -30, -5, -33, 0, -30.6, 6, -33, 14, -29, 15, -14, 11, 0, 9, 20, 4, 20, 0, 6, -4, 20, -9, 20, -11, 0, -15, -14), 5);
    felt(e, t, 0xf9f3e2, { puff: 12, lift: 1, shadow: 1 });
    e.satin(t, (x, y, r) => shade(mix(0xfcf7ea, 0xe3cfa4, clamp01((y + 6) / 28)), 0.01 - clamp01((x + 4) / 22) * 0.12 + (r - 0.5) * 0.03), 1.571, { w: 2.2, len: 24, gloss: 1, shadow: 0.1 });
    ink(e, S.curve(S.pts(-9, -22, -4, -19, 0, -21, 5, -19, 10, -23)), 0xcdbb95, { w: 1.8, even: 0.5, shadow: 0 });
    ink(e, t, 0x9b8a72, { closed: true, w: 1.5, even: 0.1, shadow: 0 });
  });
  // and a name, folded in half, and in half, and in half
  put(e, { x: 38, y: -30, rot: 0.24 }, () => {
    const p = S.pts(-19, -27, 19, -25, 20, 34, -19, 34);
    felt(e, S.pts(-15, -29.6, 22, -28, 23, 32, -15, 32), shade(C.oat, -0.03), { puff: 2, shadow: 1 });
    felt(e, p, 0xf8efd9, { puff: 2, shadow: 0.9 });
    e.line(-18, -10, 19.4, -9, 0xcdbb95, { w: 1.6, shadow: 0 });
    e.line(0.6, -26, 0, 20, 0xd8c8a6, { w: 1.4, shadow: 0 });
    hand(e, 'Kei', 1, 10, 20, C.navy, { align: 'center', w: 2.7, shake: 1.6, slope: 0.12 });
  });
  // the front of the pocket: the same cloth as the coat, which was the landing curtain
  const front = [...S.curve(S.pts(-64, Y, -30, Y + 5, 0, Y + 7, 34, Y + 5, 64, Y)), ...S.curve(S.pts(64, Y, 62, 40, 60, 66, 48, 82, 20, 87)), ...S.curve(S.pts(0, 88, -28, 87, -52, 82, -61, 64, -63, 36, -64, Y))];
  e.fabric(front, { color: cloth, weave: Weave.Denim, pitch: 4.6, puff: 17, lift: 1, shadow: 1 });
  turn(e, front, shade(cloth, -0.09), { depth: 14, w: 2.3 });
  turn(e, front, shade(cloth, 0.12), { depth: 8, w: 2, toward: LIT, wrap: 0.3 });
  const hem = (y: number): S.Shape => S.curve(S.pts(-62, Y + y, -30, Y + y + 5, 0, Y + y + 7, 34, Y + y + 5, 62, Y + y));
  ink(e, hem(15), shade(cloth, -0.1), { w: 2.6, even: 0.7, shadow: 0 });
  e.run(hem(5), thread, { w: 2.4, len: 7, gap: 4.6, shadow: 0.5 });
  // sewn on by somebody who meant it
  const seam = S.curve(S.pts(-58, Y + 13, -56, 40, -54, 62, -44, 75, -20, 80, 4, 81, 28, 80, 46, 74, 54, 60, 56, 40, 58, Y + 13));
  e.stem(seam, thread, { w: 2.6, len: 8, shadow: 0.6 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) e.line(s * 60.6, Y + 5 + i * 3.4, s * 50.6, Y + 7.4 + i * 3.4, thread, { w: 2.3, shadow: 0.5 });
  // a hair of hers, caught in it
  e.stem(S.curve(S.pts(-30, Y + 3, -36, 18, -22, 26, -14, 14, -24, 8, -36, 30, -28, 48)), 0xc4362f, { w: 2.6, len: 7, shadow: 0.7 });
});

/** Overdue, and running. */
const library: Recipe = (e) => {
  const sand: Rgb = 0xe0bd80, dk: Rgb = 0xb88a50, cover: Rgb = 0x2f5b4c, page: Rgb = 0xf5ead0;
  const heap = S.blob(S.pts(-66, 84, -44, 78, -24, 66, -9, 52, 0, 47, 10, 53, 26, 67, 46, 78, 70, 84, 40, 90, -36, 90), 5);
  seat(e, 2, 84, 138);
  felt(e, heap, sand, { puff: 13, lift: 0.9, shadow: 1 });
  turn(e, heap, dk, { depth: 13, w: 2.2, toward: 0.35 });
  for (let i = 0; i < 90; i++) { const u = e.rnd() * 2 - 1, v = e.rnd(), x = u * lerp(4, 62, v), y = lerp(54, 85, v) + (1 - Math.abs(u)) * 1.5; e.knot(x, y, 1.1 + e.rnd() * 0.8, shade(e.rnd() < 0.2 ? dk : sand, (e.rnd() - 0.4) * 0.14 - Math.max(0, u) * 0.07), { shadow: 0.25 }); }
  put(e, { x: 3, y: -24, rot: 0.2 }, () => {
    // boards, spine, pages
    const bd = [...S.curve(S.pts(-80, -46, -40, -50, -4, -44)), ...S.curve(S.pts(4, -44, 40, -50, 80, -48)), 79, 44, ...S.curve(S.pts(40, 47, 4, 54, 0, 57)), ...S.curve(S.pts(-4, 54, -40, 48, -78, 46))];
    e.fabric(bd, { color: cover, weave: Weave.Linen, puff: 4, shadow: 1, pitch: 1.4 });
    ink(e, bd, shade(cover, -0.1), { closed: true, w: 2, even: 0.6 });
    for (const s of [-1, 1]) {
      for (const [k, c] of [[4, 0xcdbb95], [2, 0xe4d6b4], [0, page]] as const) {
        const p = [...S.curve(S.pts(0, -40 + k * 0.4, s * 16, -49, s * 42, -50, s * (72 + k * 0.6), -44)), ...S.curve(S.pts(s * (72 + k * 0.6), 38 + k, s * 42, 34 + k, s * 16, 37 + k, 0, 48 + k * 0.8))];
        felt(e, p, c, { puff: k ? 1 : 5, lift: 0.7, shadow: k ? 0.4 : 0.6, pitch: 1.1 });
        if (k) continue;
        for (let i = 0; i < 8; i++) e.line(s * (1.4 + i * 1.9), -39 - i * 1, s * (1.4 + i * 1.9), 46 - i * 1.4, shade(0xcbb78d, i * 0.028), { w: 2.2, shadow: 0, gloss: 0.2 });
      }
    }
    // the date label. She has had it out before
    put(e, { x: -42, y: -5, rot: -0.02 }, () => {
      e.fabric(S.rect(-23, -36, 46, 70, 1), { color: 0xeadfc6, weave: Weave.Felt, puff: 1, shadow: 0.5, pitch: 1.1 });
      e.back(S.rect(-23, -36, 46, 70, 1), 0x7d6a8a, { w: 1.4, len: 5, closed: true, shadow: 0 });
      hand(e, 'DUE', 0, -23, 10, C.ink, { align: 'center', w: 1.8 });
      e.line(-19, -18.6, 19, -18.8, 0x7d6a8a, { w: 1.4, shadow: 0 });
      for (const [i, t, a] of [[0, '4 AUG', 0.05], [1, '11 AUG', -0.07], [2, '18 AUG', 0.03], [3, '25 AUG', -0.1]] as const) put(e, { x: (i % 2) * 2 - 1, y: -7 + i * 11.4, rot: a }, () => hand(e, t, 0, 0, 7.6, i % 2 ? 0x8a4a58 : 0x6a4b86, { align: 'center', w: 1.5 }));
    });
    // the other page, as far as she got
    for (let i = 0; i < 9; i++) { const y = -37 + i * 7.6, c = 0x8a8492; e.back(S.curve(S.pts(19, y + 1.4, 42, y - 0.6, i === 4 ? 46 : 65, y + 2)), c, { w: 1.7, len: 6 + (i % 3) * 2, shadow: 0, gloss: 0.2 }); }
  });
  // out of the gutter
  const fall = S.curve(S.pts(-8, 24, -7, 32, -3, 42, 0, 52));
  for (let i = 0; i < 46; i++) {
    const u = (i + e.rnd()) / 46, k = Math.min(fall.length / 2 - 1, Math.floor(u * (fall.length / 2))), x = fall[k * 2]! + (e.rnd() - 0.5) * lerp(4, 9, u), y = lerp(20, 54, u);
    e.line(x, y - 4.4, x + 0.6, y + 4.4, shade(i % 5 === 0 ? dk : sand, (e.rnd() - 0.4) * 0.13), { w: 2.1, shadow: 0.2, gloss: 0.4 });
  }
  for (const [x, y] of [[-16, -2], [-11, 8], [-15, 14], [4, 2], [9, 12], [-22, -14], [20, 21], [-24, 16], [12, 26], [-12, 40], [10, 38], [16, 46], [-16, 50]] as const) e.knot(x, y, 1.6, sand, { shadow: 0.5 });
  // and a cockle, which nobody lent her
  put(e, { x: 33, y: 76, rot: 0.3 }, () => {
    for (let i = 0; i < 7; i++) { const g = -Math.PI / 2 + (i - 3) * 0.36; e.satin(S.leaf(0, 6, 19 - Math.abs(i - 3) * 1.3, 6.4, g, 0.8), tr(i % 2 ? 0xe8b8a2 : C.milk), g + 1.57, { w: 1.9, shadow: 0.5 }); }
    e.satin(S.ellipse(0, 6, 4.6, 2.8, 0, 12), 0xd49a86, 0, { w: 1.7, shadow: 0.6 });
  });
};

/** She took her glasses off first. That is how you can tell. */
const diary: Recipe = (e) => {
  const c: Rgb = 0xa8596a, brass = metal('brass'), strap: Rgb = 0x6f4430;
  put(e, { x: 4, y: -10, rot: 0.06 }, () => {
    const W = 62, H = 74;
    e.fabric(S.pts(-W + 4, -H + 8, W + 8, -H + 8, W + 8, H + 8, -W + 4, H + 8), { color: shade(c, -0.12), weave: Weave.Linen, puff: 3, shadow: 1, pitch: 1.3 });
    felt(e, S.pts(W - 3, -H + 2, W + 6, -H + 8, W + 6, H + 5, -W + 6, H + 5, -W + 2, H - 2), 0xead9b4, { puff: 1, shadow: 0 });
    for (let i = 0; i < 3; i++) e.back(S.pts(W + 0.6 + i * 2, -H + 6 + i, W + 0.6 + i * 2, H + i * 2, -W + 6, H + i * 2), i % 2 ? 0xcab389 : 0xf6ecd2, { w: 1.5, len: 12, shadow: 0 });
    const board = S.rect(-W, -H, W * 2, H * 2, 5);
    e.fabric(board, { color: c, weave: Weave.Linen, puff: 5, lift: 0.8, shadow: 1, pitch: 1.4 });
    turn(e, board, shade(c, -0.09), { depth: 9, w: 2 });
    e.satinPath(S.pts(-W + 5, -H + 1, -W + 5, H - 1), 9, tr(shade(c, -0.1)), { w: 2.7, slant: 0, shadow: 0.2 });
    e.stem(S.rect(-W + 15, -H + 7, W * 2 - 22, H * 2 - 14, 4), 0xe9c98a, { w: 1.9, len: 6.4, closed: true, shadow: 0.2 });
    hand(e, 'PRIVATE', 6, -41, 15, 0xf3dba0, { align: 'center', w: 2.5, shake: 2 });
    e.stem(S.curve(S.pts(-32, -34, 0, -32.6, 42, -35)), 0xf3dba0, { w: 2.2 });
    e.stem(S.curve(S.pts(-26, -29, 6, -27.6, 36, -30)), 0xf3dba0, { w: 2.2 });
    // the strap, all the way round
    const st = S.pts(-W - 3, 0, W + 4, -1, W + 8, 3, W + 8, 23, W + 3, 21, -W - 3, 21);
    e.fabric(st, { color: strap, weave: Weave.Leather, puff: 4, lift: 0.9, shadow: 1, pitch: 2.4 });
    e.run(S.pts(-W, 3.4, W + 3, 2.6), 0xcaa478, { w: 1.6, len: 4, gap: 3, shadow: 0 });
    e.run(S.pts(-W, 17.6, W + 3, 17.4), 0xcaa478, { w: 1.6, len: 4, gap: 3, shadow: 0 });
    // the hasp, whose pin is now a pin
    const plate = S.rect(-10, -3, 40, 27, 4);
    e.satin(plate, (x, y, r) => brass(clamp01(0.24 + (x + 10) / 70 + (y + 3) / 60 + (r - 0.5) * 0.12)), 1.571, { w: 2, len: 30, gloss: 1, shadow: 0.9 });
    for (const [x, y] of [[-6, 1], [26, 1], [-6, 20], [26, 20]] as const) e.bead(x, y, 1.8, 0xf4dc98, { shadow: 0.6 });
  });
  // the lock
  put(e, { x: 13, y: 22, rot: -0.05 }, () => {
    const sh = S.curve(S.pts(-16, 6, -16, -10, -10, -23, 0, -27, 10, -23, 16, -10, 16, 6));
    e.satinPath(sh, 8, (x, y, r) => metal('steel')(clamp01(0.34 + (x + y * 0.4) / 60 + (r - 0.5) * 0.14)), { w: 2, slant: 0, gloss: 1, shadow: 1 });
    const body = S.blob(S.pts(-27, 4, -20, -1, 20, -1, 27, 4, 28, 26, 20, 40, 0, 45, -20, 40, -28, 26), 5);
    felt(e, body, 0xb9853a, { puff: 14, lift: 1, shadow: 1 });
    e.satin(body, (x, y, r) => brass(clamp01(0.42 + x / 82 + (y - 20) / 120 + (r - 0.5) * 0.07)), 1.571, { w: 2.3, len: 34, gloss: 1, shadow: 0.1 });
    ink(e, S.offset(body, -4.6), 0x8b6129, { closed: true, w: 1.8, even: 0.4, shadow: 0 });
    e.satin(S.ellipse(0, 17, 5.4, 5.4, 0, 16), 0x3a2a22, 0, { w: 1.7, shadow: 0 });
    e.satin(S.pts(-2.6, 19, 2.6, 19, 4.6, 32, -4.6, 32), 0x3a2a22, 0, { w: 1.7, shadow: 0 });
    for (const x of [-20, 20]) e.bead(x, 7, 2, 0xf4dc98, { shadow: 0.6 });
  });
  // glasses, folded, face down, well out of the way
  put(e, { x: -36, y: 68, rot: -0.1 }, () => {
    const horn: Rgb = 0x6d412c;
    for (const [x0, y0, x1, y1, x2, y2] of [[-42, -10, 6, -15, 40, -8], [44, -10, -2, -20, -36, -13]] as const) e.satinPath(S.curve(S.pts(x0, y0, x1, y1, x2, y2)), 4, (_x, _y, r) => shade(horn, -0.05 + (r - 0.5) * 0.12), { w: 1.8, slant: 0.2, gloss: 1, shadow: 0.9 });
    for (const s of [-1, 1]) {
      const l = S.blob(S.pts(s * 22 - 17, -9, s * 22 - 8, -14, s * 22 + 8, -14, s * 22 + 17, -9, s * 22 + 15, 7, s * 22 + 4, 14, s * 22 - 6, 14, s * 22 - 15, 6), 5);
      e.fabric(l, { color: 0xdfe5dd, weave: Weave.Silk, puff: 6, lift: 0.8, gloss: 1, shadow: 1, pitch: 1.1 });
      e.fill(l, (x, _y, r) => shade(0xd3ddd6, (r - 0.5) * 0.08 + ((x - s * 22 + 20) % 13 < 5 ? 0.06 : -0.03)), 1.1, { w: 1.9, len: 28, spacing: 2.8, shadow: 0, gloss: 1 });
      e.satinPath(l, 4.6, (x, y, r) => shade(horn, 0.1 - clamp01((x - s * 22 + y + 24) / 48) * 0.16 + (Math.sin(x * 0.5 + y * 0.4) > 0.5 ? 0.08 : 0) + (r - 0.5) * 0.05), { w: 1.8, closed: true, gloss: 1, shadow: 0.7 });
    }
    e.satinPath(S.curve(S.pts(-7, -5, 0, -10, 7, -5)), 4.4, tr(horn, 0.1), { w: 1.7, slant: 0, gloss: 1, shadow: 0.7 });
  });
};

/** High water, low water; and in another hand, tea. It has been there since five. */
const tides: Recipe = (e) => {
  const blue: Rgb = 0x38628c, nell: Rgb = 0x9c4034;
  twine(e, S.curve(S.pts(-44, -60, -26, -78, -9, -88)), 2.4, C.oat);
  twine(e, S.curve(S.pts(25, -62, 9, -78, -8, -88)), 2.4, C.oat);
  e.bead(-9, -88, 3.6, 0x55535f, { shadow: 1 });
  put(e, { x: -11, y: 3, rot: -0.035 }, () => {
    paper(e, 138, 150, { puff: 3, shadow: 1, c: 0xf6ecd6 });
    // a band of sea, printed
    const L = -64, R = 64, T = -70, B = -26, sea = ramp([[0, 0x7fa8bb], [1, 0x2f577f]]), crest = (x: number): number => -43.6 + 7 * Math.sin(x * 0.077 + 0.9);
    const w = [...Array.from({ length: 33 }, (_, i) => [lerp(L, R, i / 32), crest(lerp(L, R, i / 32))]).flat(), R, B, L, B];
    e.satin(S.rect(L, T, R - L, B - T), (_x, y, r) => shade(0xd9e2d8, (y + 70) * 0.001 + (r - 0.5) * 0.04), 0, { w: 2.7, len: 48, shadow: 0.1, gloss: 0.4 });
    e.satin(w, (_x, y, r) => sea(clamp01((y + 53) / 28 + (r - 0.5) * 0.2)), 0, { w: 2.6, len: 42, shadow: 0.1, gloss: 0.8 });
    ink(e, w.slice(0, 66), C.milk, { w: 3, even: 0.8, shadow: 0.3 });
    hand(e, 'TIDES', 0, -54, 13.2, C.navy, { align: 'center', w: 2.5, track: 3 });
    // and what they are going to do about it
    for (const y of [-8, 11, 30]) e.back(S.pts(-60, y + 4.6, 60, y + 4.2), 0xa9b7bd, { w: 1.3, len: 7, shadow: 0 });
    for (const [t, h, y] of [['HIGH', '6.14', -8], ['LOW', '12.31', 11], ['HIGH', '6.40', 30]] as const) {
      hand(e, t, -58, y, 12, blue, { w: 2 });
      hand(e, h, 58, y, 12, blue, { w: 2, align: 'right' });
    }
    hand(e, 'TEA', -58, 55, 16, nell, { w: 2.8, slope: 0.1 });
    hand(e, '5.00', 6, 55, 16, nell, { w: 2.8, slope: 0.1, align: 'center' });
    ink(e, S.curve(S.pts(-16, 62, 6, 61, 24, 62)), nell, { w: 2.4, even: 0.6, shadow: 0 });
  });
  // bladderwrack, on the same nail: damp for rain, crisp for fine, and no help at all about tea
  const olive: Rgb = 0x625a33;
  const frond = (w: number, p: readonly number[]): void => {
    const q = S.curve([...p]), f = band(q, (t) => w * (0.72 + 0.28 * Math.sin(t * 9 + p[0]!)) * (1 - 0.35 * t));
    felt(e, f, shade(olive, -0.1), { puff: 3, shadow: 1 });
    e.satinPath(q, (t) => w * (0.72 + 0.28 * Math.sin(t * 9 + p[0]!)) * (1 - 0.35 * t), (x, y, r) => shade(olive, 0.05 - ((x * 0.6 + y + 200) % 19) * 0.004 + (r - 0.5) * 0.08), { w: 2.5, slant: 0.5, gloss: 1, shadow: 0.2 });
  };
  frond(10, [-8, -89, 18, -86, 44, -80, 64, -64, 74, -40, 75, -14, 77, 10, 82, 32]);
  for (const p of [[48, -78, 66, -85, 84, -80], [68, -56, 84, -54, 89, -38], [88, -40, 88, -28, 82, -18], [74, -22, 60, -12, 61, 4], [76, -6, 88, 2, 87, 20], [76, 8, 68, 20, 70, 36]] as const) frond(7, p);
  for (const [x, y, a, k] of [[22, -85, 0.2, 1], [50, -76, 0.6, 1.1], [68, -55, 1.1, 1.15], [75, -30, 1.5, 1.2], [76, -4, 1.5, 1.1], [80, 20, 1.4, 0.95]] as const) for (const g of [-1, 1]) e.bead(x - Math.sin(a) * g * 3.4 * k, y + Math.cos(a) * g * 3.4 * k, 3 * k, shade(0x8f8745, g * -0.04), { gloss: 0.9, shadow: 0.7 });
  // and here it is, gone cold
  put(e, { x: 43, y: 73.4 }, () => {
    seat(e, 0, 11, 84, 0x5b5468, { n: 2, h: 5 });
    plate(e, 44, 14.5);
    for (const s of [-1, 1]) {
      const f = S.pts(29, -6, 36, -6 + s * 6 - 1, 47, -7 + s * 12, 43, -7 + s * 4, 38, -7);
      felt(e, f, 0x35606e, { puff: 2, shadow: 1 });
      e.satin(f, (_x, _y, r) => mix(0x24485a, 0x6f9a9e, r * 0.8), s * 0.7 - 0.1, { w: 1.8, len: 13, gloss: 0.9, shadow: 0.2 });
    }
    const top = [-40, -5, -33, -12, -20, -17.4, -2, -18.6, 16, -14, 31, -8.4], b = [...S.curve(top), ...S.curve(S.pts(31, -4.4, 16, -0.6, -2, 3, -20, 2.6, -33, -0.6, -40, -5))], flank = ramp([[0, 0x1f4557], [0.3, 0x3f7a86], [0.46, 0xb3cac4], [0.62, 0xf3e9d8], [1, 0xc9b9b2]]);
    felt(e, b, 0xd9dcd4, { puff: 8, lift: 1, shadow: 1 });
    e.satin(b, (x, y, r) => { const h = lerp(11.4, 3, clamp01(Math.abs(x + 10) / 42) ** 1.6), m = -7.4 + (x > 0 ? x * 0.03 : 0); return flank(clamp01(0.5 + (y - m) / (2 * h) + (r - 0.5) * 0.1)); }, 0.03, { w: 1.9, len: 17, gloss: 1, shadow: 0.1 });
    for (let k = 0; k < 8; k++) { const x = -20 + k * 6, y0 = -17.6 + Math.max(0, x) * 0.29 + Math.max(0, -x - 10) * 0.16; ink(e, S.curve(S.pts(x, y0, x - 1.8, y0 + 3.6, x + 0.6, y0 + 7.4)), 0x142a3c, { w: 2.2, len: 5, even: 0.6, shadow: 0 }); }
    ink(e, S.curve(S.pts(-26, -15.4, -22.6, -8, -26, 1)), 0x3f5a66, { w: 1.9, even: 0.6, shadow: 0 });
    e.satin(S.ellipse(-31.6, -8, 3, 2.9, 0, 10), 0xf0d99a, 0.3, { w: 1.4, shadow: 0.2 });
    e.bead(-31.8, -8, 1.8, 0x16131c);
    for (const [x, y] of [[16, 7.4], [20.6, 4.4], [22, 8.6], [27, 5.6], [-12, 9.4], [31, 1.8]] as const) e.knot(x, y, 2.5, shade(0x7f9f4e, (e.rnd() - 0.5) * 0.12), { shadow: 0.7 });
  });
};

/** Music is the top line. It has got into the others. */
const report: Recipe = (e) => {
  put(e, { x: -4, y: 4, rot: 0.045 }, () => {
    // folded once, so that it would go in a pocket and be forgotten
    felt(e, S.pts(-60, -74, 66, -80, 72, 74, -56, 80), shade(C.oat, -0.02), { puff: 2, shadow: 1, pitch: 1.1 });
    paper(e, 132, 158, { puff: 3, shadow: 0.9, c: 0xf7edd6 });
    e.back(S.rect(-60, -73, 120, 146, 2), C.bottle, { w: 1.8, len: 6, closed: true, shadow: 0 });
    // the school: a shield, a book, a wave
    const sh = [...S.curve(S.pts(-51, -66, -39, -67, -27, -66)), ...S.curve(S.pts(-27, -66, -27.4, -52, -39, -41)), ...S.curve(S.pts(-39, -41, -50.6, -52, -51, -66))];
    felt(e, sh, C.bottle, { puff: 3, shadow: 0.6 });
    e.satin(S.pts(-46, -61, -39, -59, -32, -61, -32, -54, -39, -52, -46, -54), tr(C.cream, 0.04), 1.571, { w: 1.7, shadow: 0.3 });
    e.line(-39, -59, -39, -52, C.bottle, { w: 1.4, shadow: 0 });
    ink(e, S.curve(S.pts(-45, -48.4, -42, -50, -39, -48, -36, -50, -33, -48.4)), C.cream, { w: 1.7, even: 0.8, shadow: 0 });
    hand(e, 'REPORT', 18, -47, 15, C.bottle, { align: 'center', w: 2.4, shake: 0.4, track: 0.6 });
    // subjects, printed; opinions, in ink
    const rows = [['MUSIC', -20], ['SEWING', 5], ['GEOG.', 30]] as const;
    for (const [, y] of rows) e.back(S.pts(-54, y + 7, 54, y + 6.6), 0x9db09b, { w: 1.3, len: 7, shadow: 0 });
    e.back(S.pts(15, -33, 15.4, 36.8), 0x9db09b, { w: 1.3, len: 7, shadow: 0 });
    for (const [t, y] of rows) hand(e, t, -53, y, 11.4, 0x4d6a5c, { w: 1.8, shake: 0.4 });
    hand(e, 'A+', 35, -19, 17, C.navy, { align: 'center', w: 2.6, slope: 0.12 });
    hand(e, 'D', 35, 5.6, 14, C.navy, { align: 'center', w: 2.2, slope: 0.12 });
    // Geography presses rather hard
    hand(e, 'Still singing', 0, 55, 14.6, 0x9c4034, { align: 'center', w: 2.4, slope: 0.12, shake: 1.6 });
    ink(e, S.curve(S.pts(-14, 64, 18, 62.4, 51, 64.4)), 0x9c4034, { w: 2.6, even: 0.6, shadow: 0 });
    hand(e, 'E', 35, 30, 14, 0x9c4034, { align: 'center', w: 2.4, slope: 0.12 });
  });
  // it goes on
  quaver(e, 70, -62, 0.8, C.honey);
  quaver(e, 60, -17, 0.92, C.honey, true);
  quaver(e, 71, 27, 1.04, C.honey);
  quaver(e, 54, 78, 1.2, C.honey, true);
};

/** From the wall, with feeling. The gull was up when she started. */
const semaphore: Recipe = (e) => put(e, { x: 2, y: 3, s: 0.885 }, () => {
  const frock: Rgb = 0x4f8a86, hair: Rgb = 0x8a5434, stone: Rgb = 0xa99f90, red: Rgb = 0xb0503c, yel: Rgb = 0xeec76a;
  // the harbour wall
  const wall = S.pts(-99, 54, 96, 52, 98, 88, -97, 89);
  felt(e, wall, shade(stone, -0.18), { puff: 4, shadow: 1 });
  for (let j = 0; j < 3; j++) for (let x = -98 + (j % 2) * -13; x < 95; ) {
    const l = 24 + ((x * 7 + j * 13) % 9), x0 = Math.max(-97, x), x1 = Math.min(96, x + l), y = 54 + j * 11.6;
    if (x1 - x0 > 5) e.satin(S.pts(x0, y, x1, y - 0.6, x1 + 0.4, y + 9.4, x0 + 0.6, y + 9.8), (_x, yy, r) => shade(j === 2 ? 0x8f9a86 : stone, 0.07 - (yy - y) * 0.012 + ((x0 * 3) % 7) * 0.006 + (r - 0.5) * 0.06), 0, { w: 2.5, len: 32, shadow: 0.2, gloss: 0.2 });
    x += l + 2;
  }
  // legs, and no shoes on them
  for (const s of [-1, 1]) {
    e.satinPath(S.pts(s * 6.6, 24, s * 7.4, 49), 7, (x, _y, r) => shade(SKIN, 0.04 - Math.max(0, x - s * 7 + 1) * 0.03 + (r - 0.5) * 0.05), { w: 1.9, slant: 0, shadow: 0.5 });
    e.satin(S.ellipse(s * 8, 51, 5, 3.6, s * 0.2, 12), shade(SKIN, -0.04), 0.1, { w: 1.7, shadow: 0.7 });
  }
  // flag: cut on the diagonal, on a stick, `a` the way the arm goes
  const flag = (hx: number, hy: number, a: number, side: number): void => {
    const c = Math.cos(a), n = Math.sin(a), px = -n * side, py = c * side, at = (u: number, v: number): [number, number] => { const wv = Math.sin(u * 0.13 + v * 0.05) * 1.7; return [hx + c * u + px * (v + wv), hy + n * u + py * (v + wv)]; };
    e.satinPath(S.pts(...at(-9, 0), ...at(61, 0)), 3.8, (_x, _y, r) => shade(C.biscuit, (r - 0.5) * 0.14), { w: 1.7, slant: 0.6, shadow: 0.7 });
    const o: S.Shape = [], N = 8, a0 = 8, a1 = 59, d = 51;
    for (let i = 0; i <= N; i++) o.push(...at(lerp(a0, a1, i / N), 0.6));
    for (let i = 1; i <= N; i++) o.push(...at(a1 + Math.sin(i * 0.8) * 1, (i / N) * d));
    for (let i = N - 1; i >= 0; i--) o.push(...at(lerp(a0, a1, i / N), d));
    for (let i = N - 1; i > 0; i--) o.push(...at(a0, (i / N) * d));
    felt(e, o, yel, { puff: 5, lift: 0.9, shadow: 1 });
    for (const tri of [0, 1]) for (let i = 0; i < 26; i++) {
      const v = ((i + 0.5) / 26) * d, cut = lerp(a1, a0, v / d), [u0, u1] = tri ? [cut, a1] : [a0, cut];
      if (Math.abs(u1 - u0) < 2) continue;
      const parts = Math.ceil(Math.abs(u1 - u0) / 24);
      for (let q = 0; q < parts; q++) { const A = at(lerp(u0, u1, q / parts), v), B = at(lerp(u0, u1, (q + 1) / parts), v), m = lerp(u0, u1, (q + 0.5) / parts); e.line(A[0], A[1], B[0], B[1], shade(tri ? red : yel, 0.07 * Math.sin(m * 0.13 + v * 0.05 + 1.2) + (e.rnd() - 0.5) * 0.04), { w: 2.5, shadow: 0.15, gloss: 0.6 }); }
    }
    ink(e, o, 0x6b3a2c, { closed: true, w: 1.6, even: 0.2, shadow: 0 });
  };
  const RX = 38, RY = -23, LX = -30, LY = 13, ra = -0.06, la = 2.36;
  // frock and back
  const fr = [...S.curve(S.pts(-13, -30, -10, -8, -20, 27)), ...S.curve(S.pts(-20, 27, 0, 31, 21, 27)), ...S.curve(S.pts(21, 27, 11, -8, 13, -30)), ...S.curve(S.pts(13, -30, 0, -34, -13, -30))];
  felt(e, fr, frock, { puff: 9, shadow: 1 });
  e.satin(fr, (x, y, r) => shade(frock, 0.06 - Math.max(0, x) * 0.006 - Math.max(0, -x - 8) * 0.002 - 0.08 * Math.max(0, Math.sin(x * 0.62)) * clamp01((y + 4) / 26) + (r - 0.5) * 0.05), 1.571, { w: 2.3, len: 26, shadow: 0.1, gloss: 0.5 });
  e.satinPath(S.curve(S.pts(-11, -4, 0, -2.4, 11, -4)), 5, tr(C.cream), { w: 1.8, slant: 0, shadow: 0.5 });
  for (const s of [-1, 1]) e.satin(S.leaf(0, -2, 13, 9, s < 0 ? 2.7 : 0.44, 0.6), tr(C.cream, 0.08), s < 0 ? 2.7 : 0.44, { w: 1.8, shadow: 0.6 });
  // the back of a head
  e.satinPath(S.pts(0, -31, 0, -38), 8, shade(SKIN, -0.08), { w: 1.9, slant: 0 });
  parted(e, 0, -57, 18, 20, hair);
  // arms out, both of them, as per the book: one flag, and then the other
  for (const [x0, y0, x1, y1, fa] of [[11, -25, RX, RY, ra], [-11, -25, LX, LY, la]] as const) {
    flag(x1, y1, fa, 1);
    e.satinPath(S.pts(x0, y0, lerp(x0, x1, 0.36), lerp(y0, y1, 0.36)), 12, tr(shade(frock, 0.05)), { w: 2, slant: 0, shadow: 0.7 });
    e.satinPath(S.pts(lerp(x0, x1, 0.34), lerp(y0, y1, 0.34), x1, y1), (t) => 7.4 - t, tr(SKIN), { w: 1.8, slant: 0, shadow: 0.6 });
    felt(e, S.ellipse(x1, y1, 5.6, 5.6, 0, 14), shade(SKIN, -0.02), { puff: 5, shadow: 1 });
    for (let i = -1; i <= 1; i++) { const a = Math.atan2(y1 - y0, x1 - x0); e.line(x1 + Math.cos(a) * i * 3 - Math.sin(a) * 4.4, y1 + Math.sin(a) * i * 3 + Math.cos(a) * 4.4, x1 + Math.cos(a) * i * 3 + Math.sin(a) * 4.4, y1 + Math.sin(a) * i * 3 - Math.cos(a) * 4.4, shade(SKIN, 0.04), { w: 2.6, shadow: 0.4 }); }
  }
  for (const s of [-1, 1]) bunch(e, s * 16.6, -56, s, hair, yel, 1.04);
  // shoes, side by side, with a sock in each
  for (const [x, a] of [[34, 0.1], [48, -0.06]] as const) put(e, { x, y: 50, rot: a }, () => {
    e.satin(S.blob(S.pts(-4, -6, 1, -15, 6, -12, 4, -5), 4), tr(C.cream), 0.3, { w: 1.7, shadow: 0.5 });
    const p = S.blob(S.pts(-7, 2, -8, -6, -3, -8, 4, -5, 9, -3, 11, 2, 0, 3), 4);
    felt(e, p, 0x7a4630, { puff: 4, shadow: 1 });
    e.satin(p, (_x, y, r) => shade(0x8d5133, 0.06 - (y + 6) * 0.014 + (r - 0.5) * 0.05), 0.1, { w: 1.8, gloss: 0.9, shadow: 0.1 });
  });
  // the gull, which has settled down to it
  put(e, { x: 74, y: 40 }, () => {
    const b = S.blob(S.pts(-15, 4, -14, -5, -9, -13, -2, -14, 3, -6, 12, -3, 20, 2, 10, 11, -6, 13), 5);
    felt(e, b, 0xf2ecdf, { puff: 9, lift: 1, shadow: 1 });
    pelt(e, b, (x, y, r) => shade(y > -3 && x > -4 ? 0x98a0b2 : 0xf5efe2, 0.02 - Math.max(0, y) * 0.008 + (r - 0.5) * 0.07), () => 0.5, { w: 2.3, len: 7, lie: 0.5 });
    e.satin(S.pts(-12, -9, -20, -4, -11, -5), 0xdb9a3f, 0.4, { w: 1.6, shadow: 0.6 });
    ink(e, S.curve(S.pts(-10.4, -8.4, -8.4, -7, -6, -8)), 0x2a2631, { w: 1.7, even: 1, shadow: 0 });
  });
});

/** Four pounds, less three pounds eighty. */
const wages: Recipe = (e) => {
  const vel: Rgb = 0x33406b, kraft: Rgb = 0xc9a06a;
  // the packet, torn open at once
  put(e, { x: 37, y: 47, rot: 0.1 }, () => {
    const p = [...S.pts(-52, -26, -38, -31, -30, -25, -18, -32, -8, -26, 6, -33, 16, -27, 30, -32, 40, -26, 52, -29), 53, 38, -52, 39];
    e.fabric(S.pts(-48, -20, 48, -22, 48, 20, -48, 20), { color: shade(kraft, -0.2), weave: Weave.Felt, puff: 1, shadow: 0.8 });
    e.fabric(p, { color: kraft, weave: Weave.Felt, pitch: 1.2, puff: 3, lift: 0.7, shadow: 1 });
    ink(e, p.slice(0, 20), shade(kraft, 0.13), { w: 2.4, even: 0.8, shadow: 0 });
    hand(e, 'WAGES', 49, 0, 12, 0x5c3c28, { align: 'right', w: 2.1, shake: 0.4 });
    e.back(S.pts(-40, 9, 42, 8.6), 0x8d6a42, { w: 1.4, len: 6, shadow: 0 });
    hand(e, '£4.00', 49, 28, 15.4, C.navy, { align: 'right', w: 2.6, slope: 0.08 });
  });
  // the card it came on
  put(e, { x: -29, y: -19, rot: -0.07 }, () => {
    const q = S.rect(-51, -66, 102, 132, 5);
    e.fabric(q, { color: vel, weave: Weave.Velvet, puff: 7, lift: 0.8, shadow: 1, pitch: 1.6 });
    e.stem(S.rect(-46, -61, 92, 122, 4), 0xd9b968, { w: 1.9, len: 5, closed: true, shadow: 0.2 });
    turn(e, q, shade(vel, -0.09), { depth: 8, w: 2.4 });
    put(e, { x: 0, y: 5, s: 1.1 }, () => brooch(e));
  });
  // its price, on a thread
  twine(e, S.curve(S.pts(-32, -54, -10, -72, 14, -72, 27, -62)), 2, C.oat);
  put(e, { x: 54, y: -49, rot: 0.14 }, () => {
    const t = S.pts(-32, -8, -24, -17, 33, -17, 33, 17, -24, 17, -32, 8);
    e.fabric(t, { color: 0xf6ecd2, weave: Weave.Felt, pitch: 1.1, gloss: 0.12, puff: 3, lift: 0.7, shadow: 1 });
    e.satinPath(S.ellipse(-25, 0, 3.4, 3.4, 0, 14), 2.4, C.bottle, { w: 1.4, closed: true });
    hand(e, '£3.80', 6, 7, 15, C.ink, { align: 'center', w: 2.4 });
  });
  // the change
  put(e, { x: -36, y: 68, rot: -0.14 }, () => {
    const o = S.ngon(0, 0, 21.4, 7), steel = metal('steel');
    felt(e, o, 0xb6bec7, { puff: 4, lift: 1, shadow: 1, gloss: 0.9 });
    e.satin(o, (x, y, r) => steel(clamp01(0.36 + (x + y) / 90 + (r - 0.5) * 0.14)), -0.7, { w: 2.1, len: 26, gloss: 1, shadow: 0.1 });
    ink(e, S.ngon(0, 0, 17.4, 7), 0x5f6a7a, { closed: true, w: 1.6, even: 0.5, shadow: 0 });
    hand(e, '20', 0, 7.4, 15, 0x4a5464, { align: 'center', w: 2.6 });
  });
};

export const HARBOUR_B: Record<string, Recipe> = {
  'harbour.rope': coil,
  'harbour.mackerel': (e) => put(e, { x: -1, s: 0.96 }, mackerel),
  'harbour.tern': tern,
  'harbour.bottle': bottle,
  'harbour.penknife': penknife,
  'harbour.thumb': thumb,
  'harbour.foghorn': foghorn,
  'harbour.buoy': buoy,
  'harbour.pocket': keeps,
  'harbour.library': library,
  'harbour.diary': diary,
  'harbour.tides': tides,
  'harbour.report': report,
  'harbour.semaphore': semaphore,
  'harbour.brooch': wages,
};
