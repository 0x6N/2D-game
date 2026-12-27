import type { Recipe } from '../../gfx/atlas.ts';
import { shade, type Rgb } from '../../core/color.ts';
import * as S from '../shape.ts';
import { C, LIT, felt, hand, ink, paper, put, seat, turn } from './kit.ts';

/** An edge that has been out in the weather: waves of about `every`, `amp` deep. */
const crinkle = (p: S.Shape, amp: number, every: number, k: number): S.Shape => {
  const s = S.resample(p, every / 4, true), o: S.Shape = [];
  let a = 0;
  for (let i = 0, j = s.length - 1; i < s.length; j = i++) a += s[j]!.x * s[i]!.y - s[i]!.x * s[j]!.y;
  s.forEach((q, i) => {
    const d = amp * (Math.sin((i / 4) * Math.PI * 2 + k) * 0.7 + Math.sin(i * 0.53 + k * 3) * 0.5) * (a > 0 ? 1 : -1);
    o.push(q.x + q.ty * d, q.y - q.tx * d);
  });
  return o;
};
/** Bought on the way home from the station. There is something caught in the leaves. */
const cabbage: Recipe = (e) => {
  const rib: Rgb = 0xeeefc2;
  const vein = (p: S.Shape, c: Rgb, w: number, ghost: boolean): void => {
    const q = S.curve(p);
    if (ghost) ink(e, q.map((z, i) => z + (i & 1 ? 1.7 : 1.2)), shade(c, -0.12), { w, even: 0.3, shadow: 0, len: 12 });
    ink(e, q, rib, { w, even: 0.3, shadow: 0.15, len: 12 });
  };
  /** An outside leaf, opened flat: from the heart at (x,y), `l` long, `h` to each side. */
  const outer = (x: number, y: number, a: number, l: number, h: number, c: Rgb, k: number): void => {
    const ca = Math.cos(a), sa = Math.sin(a), at = (...v: number[]): S.Shape => v.map((_, i) => (i & 1 ? y + v[i - 1]! * l * sa + v[i]! * h * ca : x + v[i]! * l * ca - v[i + 1]! * h * sa));
    const sh = crinkle(S.blob(at(0.15, -0.35, 0.5, -0.86, 0.8, -0.94, 0.99, -0.52, 1.04, 0.02, 0.97, 0.55, 0.78, 0.98, 0.48, 0.84, 0.15, 0.35), 5), 2.6, 17, k);
    felt(e, sh, c, { puff: 15, lift: 1.05, shadow: 1 });
    turn(e, sh, shade(c, -0.1), { depth: 21, w: 3.2, spacing: 4, wrap: 0 });
    turn(e, sh, shade(c, 0.09), { depth: 13, w: 3, spacing: 4.6, toward: LIT, wrap: 0.1 });
    for (const g of [-1, 1]) for (const u of [0.42, 0.68]) vein(at(u, 0, u + 0.13, 0.34 * g, u + 0.19, 0.72 * g), c, 2.7, false);
    e.satinPath(S.curve(at(0.36, 0, 0.6, 0.05, 0.94, 0)), (t) => 8 * (1 - t) + 1.8, (_x, _y, r) => shade(rib, (r - 0.5) * 0.07), { w: 2.8, slant: 1, shadow: 0.35 });
    e.back(sh, (_x, _y, r) => shade(c, 0.15 + (r - 0.5) * 0.06), { closed: true, w: 2.8, len: 9, shadow: 0.25 });
  };
  seat(e, 0, 72, 136, 0x59606a);
  outer(0, 4, -1.62, 90, 56, 0x587f49, 0.4);
  outer(0, 8, -2.72, 88, 48, 0x668f50, 2.6);
  outer(0, 8, -0.42, 88, 48, 0x587f49, 3.3);
  outer(-4, 12, 2.3, 88, 46, 0x7a9f56, 4.1);
  const T = { x: 60, y: 26, rot: -0.16 };
  put(e, T, () => void paper(e, 62, 33, { c: 0xe9cfa0, puff: 2 }));
  outer(4, 16, 0.92, 80, 42, 0x86a95c, 5);
  // the heart, wrapped round and round itself
  const c: Rgb = 0xc2cf80, ball = crinkle(S.blob(S.pts(-46, 8, -40, -24, -14, -44, 18, -44, 43, -22, 47, 12, 32, 42, 4, 52, -28, 44), 6), 0.7, 16, 1);
  felt(e, ball, c, { puff: 42, lift: 1, shadow: 1 });
  turn(e, ball, shade(c, -0.1), { depth: 26, w: 3, spacing: 3.4, wrap: -0.1 });
  turn(e, ball, shade(c, 0.07), { depth: 17, w: 2.8, spacing: 3.6, toward: LIT, wrap: 0 });
  for (const p of [S.pts(4, 52, -22, 24, -34, -16), S.pts(6, 50, 2, 6, -14, -38), S.pts(8, 50, 22, 10, 22, -34), S.pts(10, 50, 34, 26, 43, -4), S.pts(-4, 18, -16, 2, -36, -4), S.pts(1, 0, -4, -18, -26, -28), S.pts(3, 2, 10, -16, 6, -40), S.pts(21, 4, 32, -8, 38, -20)]) vein(p, c, 3.2, true);
  const wrap = S.curve(S.pts(-30, -34, -8, -30, 14, -14, 26, 14, 24, 44));
  ink(e, wrap.map((z, i) => z + (i & 1 ? -1.4 : 2.6)), shade(c, -0.17), { w: 4.4, even: 0.4, shadow: 0 });
  ink(e, wrap, 0xeaf0bd, { w: 3.4, even: 0.5 });
  // what she had really been out for
  put(e, T, () => {
    hand(e, 'PLATFORM', 5, -2, 6.6, C.ink, { align: 'center', w: 1.5 });
    hand(e, '10p', 7, 11, 8, C.ink, { align: 'center', w: 1.6 });
  });
};

export const KITCHEN_B: Record<string, Recipe> = { 'kitchen.cabbage': cabbage };
