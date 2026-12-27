import type { Recipe } from '../../gfx/atlas.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';
import { clamp01 } from '../../core/math.ts';
import { Print } from '../emb.ts';
import * as S from '../shape.ts';
import { C, TABBY, felt, ink, pelt, put, tabby } from './kit.ts';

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

export const KEEPSAKES_B: Record<string, Recipe> = { cat };
