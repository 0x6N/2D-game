import type { Recipe } from '../../gfx/atlas.ts';
import { shade, type Rgb } from '../../core/color.ts';
import { Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { C, LIT, felt, fingers, hand, ink, net, paper, put, seat, turn, twine } from './kit.ts';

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
const cabbage: Recipe = (e) => put(e, { x: -1, y: -2, s: 0.92 }, () => {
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
    turn(e, sh, shade(c, -0.1), { depth: 21, w: 3.3, spacing: 4.5, wrap: 0 });
    turn(e, sh, shade(c, 0.09), { depth: 13, w: 3.1, spacing: 4.9, toward: LIT, wrap: 0.1 });
    for (const g of [-1, 1]) for (const u of [0.42, 0.68]) vein(at(u, 0, u + 0.13, 0.34 * g, u + 0.19, 0.72 * g), c, 2.7, false);
    e.satinPath(S.curve(at(0.36, 0, 0.6, 0.05, 0.94, 0)), (t) => 8 * (1 - t) + 1.8, (_x, _y, r) => shade(rib, (r - 0.5) * 0.07), { w: 2.8, slant: 1, shadow: 0.35 });
    e.back(sh, (_x, _y, r) => shade(c, 0.15 + (r - 0.5) * 0.06), { closed: true, w: 2.8, len: 9, shadow: 0.25 });
  };
  seat(e, 0, 72, 136, 0x59606a);
  outer(0, 4, -1.62, 90, 56, 0x587f49, 0.4);
  outer(0, 8, -2.72, 88, 48, 0x668f50, 2.6);
  outer(0, 8, -0.42, 88, 48, 0x587f49, 3.3);
  outer(-4, 12, 2.3, 88, 46, 0x7a9f56, 4.1);
  // the heart, wrapped round and round itself
  const c: Rgb = 0xc2cf80, ball = crinkle(S.blob(S.pts(-46, 8, -40, -24, -14, -44, 18, -44, 43, -22, 47, 12, 32, 42, 4, 52, -28, 44), 6), 0.7, 16, 1);
  felt(e, ball, c, { puff: 42, lift: 1, shadow: 1 });
  turn(e, ball, shade(c, -0.1), { depth: 26, w: 3, spacing: 3.4, wrap: -0.1 });
  turn(e, ball, shade(c, 0.07), { depth: 17, w: 2.8, spacing: 3.6, toward: LIT, wrap: 0 });
  for (const p of [S.pts(4, 52, -22, 24, -34, -16), S.pts(6, 50, 2, 6, -14, -38), S.pts(8, 50, 22, 10, 22, -34), S.pts(10, 50, 34, 26, 43, -4), S.pts(-4, 18, -16, 2, -36, -4), S.pts(1, 0, -4, -18, -26, -28), S.pts(3, 2, 10, -16, 6, -40), S.pts(21, 4, 32, -8, 38, -20)]) vein(p, c, 3.2, true);
  const wrap = S.curve(S.pts(-30, -34, -8, -30, 14, -14, 26, 14, 24, 44));
  ink(e, wrap.map((z, i) => z + (i & 1 ? -1.4 : 2.6)), shade(c, -0.17), { w: 4.4, even: 0.4, shadow: 0 });
  ink(e, wrap, 0xeaf0bd, { w: 3.4, even: 0.5 });
  // where the price would be: what she had really been out for
  const T = { x: 49, y: 22, rot: -0.12 };
  put(e, T, () => void paper(e, 70, 40, { c: 0xecd2a2, puff: 2, shadow: 1 }));
  outer(4, 18, 0.92, 82, 42, 0x86a95c, 5);
  put(e, T, () => {
    hand(e, 'PLATFORM', 0, -7.4, 8.8, C.ink, { align: 'center', w: 1.7 });
    hand(e, '10p', 21, 8, 9.6, C.ink, { align: 'center', w: 1.8 });
  });
});

/** A front window in Tern Street. The nets have just moved. */
const sign: Recipe = (e) => {
  const paint: Rgb = 0x35506b, dark: Rgb = 0x38303f;
  // frame, sill, and the room behind
  e.fabric(S.rect(-73, -75, 146, 150), { color: dark, weave: Weave.Felt, puff: 10, lift: -0.8, shadow: 0 });
  for (const [x0, y0, x1, y1, w] of [[-78, -84, -78, 78, 13], [78, -84, 78, 78, 13], [-84, -80, 84, -80, 13]] as const) {
    const up = x0 === x1, sh = up ? S.rect(x0 - w / 2, y0, w, y1 - y0) : S.rect(x0, y0 - w / 2, x1 - x0, w);
    e.fabric(sh, { color: paint, weave: Weave.Felt, puff: 5, lift: 0.9, shadow: 0.9 });
    e.satin(sh, (x, y, r) => shade(paint, (up ? (x0 - x) / w : (y0 - y) / w) * 0.13 + (r - 0.5) * 0.04), up ? 0 : 1.571, { w: 2.8, len: 40, gloss: 0.8, shadow: 0.1 });
  }
  const sill = S.pts(-88, 73, 88, 72, 89, 86, -89, 87);
  felt(e, sill, 0xe6dcc4, { puff: 5, shadow: 1 });
  e.satin(sill, (_x, y, r) => shade(0xefe6d0, (77 - y) * 0.012 + (r - 0.5) * 0.04), 0, { w: 2.6, len: 50, shadow: 0.1 });
  // the nets, not hanging quite as they were
  const side = S.curve(S.pts(66, -66, 51, -48, 53, -24, 65, 20, 70, 66));
  net(e, [-71, -73, 70, -73, ...side, -71, 67]);
  ink(e, side, 0xf1ecf2, { w: 2.6, even: 0.9 });
  for (let x = -70; x < 66; x += 9) e.back(S.arc(x + 4.5, 66, 4.6, 4.6, Math.PI, 0, 6), 0xf1ecf2, { w: 1.6, len: 3.4, shadow: 0.1 });
  // the card, on its string
  const hook: readonly [number, number] = [-16, -62], T = { x: -11, y: 12, rot: -0.035 };
  for (const x of [-56, 30]) twine(e, S.pts(hook[0], hook[1], x, -27 - x * 0.035), 2, C.oat);
  e.knot(hook[0], hook[1], 4.4, C.pewter, { gloss: 1 });
  put(e, T, () => {
    paper(e, 118, 82, { c: C.milk, puff: 3, shadow: 1 });
    hand(e, 'HEMS £5', 0, -14, 18, C.ink, { align: 'center', w: 2.8 });
    hand(e, 'ZIPS £6', 0, 9.6, 18, C.ink, { align: 'center', w: 2.8 });
  });
  // somebody wants to see who it is
  put(e, { x: 55, y: -46, rot: 0.06 }, () => fingers(e, { thimble: 1 }));
  // and the last line, which is the one that matters
  put(e, T, () => {
    hand(e, 'NO ADVICE', 0, 31, 14.2, C.ink, { align: 'center', w: 2.8 });
    ink(e, S.curve(S.pts(-47, 35.6, 0, 37, 48, 35)), C.ink, { w: 2.4, even: 0.6 });
  });
};

export const KITCHEN_B: Record<string, Recipe> = { 'kitchen.cabbage': cabbage, 'kitchen.sign': sign };
