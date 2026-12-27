import type { Recipe } from '../../gfx/atlas.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp, smoothstep } from '../../core/math.ts';
import { hash1 } from '../../core/rng.ts';
import { type FabricOpts, Kind, type Paint, Print, STITCH_FLOATS, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { C, LIT, NUMBER, TABBY, band, brooch, edge, felt, fingers, foliage, hand, handWidth, hatch, hoop, ink, linnet, metal, net, paper, peg, pelt, pin, plate, pot, put, rounded, ruled, scarfAt, scrawl, seat, tabby, tag, tube, turn, twine, wicker, wood } from './kit.ts';

/** One dye, as it comes off the reel: never twice quite the same. */
const dyed = (c: Rgb, k = 0.05): Paint => (_x, _y, r) => shade(c, (r - 0.5) * k);
const SKIN: Rgb = 0xdba888, WOOL: Rgb = 0x5d7a55;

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

/** Nell's hand with one finger out, pointing left; the tip of the thimble is on (0,0). 72 long, 50 high. */
const pointing: Recipe = (e) => {
  const steel = metal('steel'), cuff = S.pts(51, -14, 63, -16, 64, 31, 52, 30);
  e.fabric(cuff, { color: WOOL, weave: Weave.Knit, pitch: 1.7, puff: 8, shadow: 0.9 });
  for (let y = -11; y < 29; y += 4.4) e.line(50.4, y, 57, y - 0.3, shade(WOOL, 0.09), { w: 2.4, shadow: 0.3 });
  e.back(S.pts(58.6, -13, 59.4, 29), shade(WOOL, -0.1), { w: 1.9, len: 5, shadow: 0 });
  const back = S.blob(S.pts(22, -9, 36, -13, 52, -11, 54, 8, 52, 28, 38, 31, 26, 25, 21, 8), 5);
  felt(e, back, shade(SKIN, -0.03), { puff: 10, shadow: 0.9 });
  turn(e, back, shade(SKIN, -0.12), { depth: 9, w: 2 });
  // three folded out of the way
  for (const [x, y, l, w] of [[27, 26, 14, 9], [22, 18.4, 17, 10], [19.6, 9.6, 19, 10.4]] as const) {
    const tone = (_x: number, yy: number, r: number): Rgb => shade(SKIN, 0.02 - (yy - y) * 0.02 + (r - 0.5) * 0.05);
    e.satin([...S.arc(x + 4, y, 5, w / 2, Math.PI * 1.5, Math.PI / 2, 8), x + l, y + w / 2 - 0.6, x + l + 3, y, x + l, y - w / 2 + 0.4], tone, 1.571, { w: 1.9, shadow: 0.7, len: 30 });
    ink(e, S.curve(S.pts(x + 6, y + w * 0.5, x + l * 0.6, y + w * 0.56, x + l + 2, y + w * 0.4)), shade(SKIN, -0.2), { w: 1.8, even: 0.4, shadow: 0 });
  }
  // and the one that matters
  const line = S.curve(S.pts(48, -3, 34, -4.6, 18, -2, 5, 0));
  ink(e, line.map((v, i) => v + (i & 1 ? 7 : 0.6)), shade(SKIN, -0.24), { w: 2.4, even: 0.6, shadow: 0 });
  e.satinPath(line, (t) => 15 - 2.6 * t, (_x, y, r) => shade(SKIN, 0.05 - (y + 3) * 0.012 + (r - 0.5) * 0.05), { w: 2.1, slant: 0.2, shadow: 0.4 });
  for (const x of [29, 31.6]) e.line(x, -8.4, x - 1, 0.6, shade(SKIN, -0.13), { w: 1.4, shadow: 0 });
  e.satinPath(S.pts(17, -2, 0.6, 0), (t) => 16.4 - 4.4 * t ** 2.4, (_x, y, r) => steel(clamp01(0.5 + (y + 1) / 17 + (r - 0.5) * 0.08)), { w: 1.8, slant: 0.05, gloss: 1, shadow: 0.9 });
  ink(e, S.pts(17.4, -10.4, 17, 6.4), steel(0.9), { w: 2.2, even: 1 });
  for (const [x, y] of [[13, -5.6], [13, -1], [12.6, 3], [9, -3.4], [8.8, 1.2], [5.4, -3], [5.2, 2]] as const) e.knot(x, y, 0.9, 0x66707f, { shadow: 0 });
};

/** Ten of them ticked. */
const dial: Recipe = (e) => {
  const X = 13, Y = -17, bake: Rgb = 0x2f2b38, steel = metal('steel'), W = 61, R = 46.6, H = 10.2, at = (n: number): readonly [number, number] => { const a = -Math.PI / 3 - (n - 1) * (Math.PI / 6); return [X + Math.cos(a) * R, Y + Math.sin(a) * R]; };
  // the bakelite, and the white plate with the numbers on
  const rim = S.ellipse(X, Y, 73, 73, 0, 56);
  felt(e, rim, bake, { puff: 11, lift: 1.1, shadow: 1, weave: Weave.Leather, gloss: 0.5 });
  ink(e, S.arc(X, Y, 68.6, 68.6, Math.PI * 0.96, Math.PI * 1.62, 26), 0x8f8a9c, { w: 3, even: 0.2, gloss: 1, shadow: 0 });
  ink(e, S.arc(X, Y, 68.4, 68.4, 0.05, Math.PI * 0.5, 20), 0x5a5566, { w: 2.6, even: 0.2, shadow: 0 });
  felt(e, S.ellipse(X, Y, W + 2, W + 2, 0, 50), 0xf6edd8, { puff: 2, shadow: 0 });
  for (let n = 1; n <= 10; n++) { const [x, y] = at(n); hand(e, String(n % 10), x, y + 6, 12, C.ink, { align: 'center', w: 2.3, shake: 0.4 }); }
  // the finger wheel, black and shiny, with ten holes in it
  const holes = Array.from({ length: 10 }, (_v, i) => { const [x, y] = at(i + 1); return S.ellipse(x, y, H, H, 0, 20); });
  e.satin([S.ellipse(X, Y, W, W, 0, 50), S.ellipse(X, Y, 23, 23, 0, 30), ...holes], (x, y, r) => { const a = Math.atan2(y - Y, x - X); return shade(bake, 0.03 + 0.24 * Math.abs(Math.cos(a - 3.85)) ** 9 + (r - 0.5) * 0.04); }, 0.72, { w: 2.5, len: 40, gloss: 0.9, shadow: 0.5 });
  for (const h of holes) ink(e, S.offset(h, 0.8), 0x807b8f, { closed: true, w: 2.1, len: 8.4, even: 0.05, shadow: 0.2, gloss: 0.9 });
  ink(e, S.ellipse(X, Y, W, W, 0, 50), 0x1d1a24, { closed: true, w: 2.4, even: 0.3, len: 10 });
  // the card in the middle: the number of this telephone, which nobody has rung
  felt(e, S.ellipse(X, Y, 22, 22, 0, 30), 0xf1e4c6, { puff: 4, shadow: 0.9 });
  e.satinPath(S.ellipse(X, Y, 22.6, 22.6, 0, 40), 4.4, (x, y, r) => steel(clamp01(0.48 + (x - X + y - Y) / 90 + (r - 0.5) * 0.1)), { closed: true, w: 2.3, spacing: 2.5, slant: 0.1, gloss: 1, shadow: 0.7 });
  hand(e, 'TERN', X, Y - 1.6, 8.6, C.ink, { align: 'center', w: 1.7 });
  hand(e, '204', X, Y + 11, 10, C.ink, { align: 'center', w: 1.9 });
  // finger stop
  const stop = S.pts(X + 74, Y - 12, X + 52, Y - 8, X + 34, Y - 4.4, X + 31, Y - 1, X + 34, Y + 1.6, X + 54, Y - 0.4, X + 74, Y - 1);
  e.satin(stop, (_x, y, r) => steel(clamp01(0.2 + (y - Y + 12) / 16 + (r - 0.5) * 0.12)), 1.5, { w: 2, gloss: 1, shadow: 1 });
  // the number, on a bit of paper
  const T = { x: 51.4, y: 66, rot: -0.045 }, w = 13.4, rows = NUMBER.split(' ').map((t, i) => (i ? t : `L ${t}`)), x0 = -33.4, row = (i: number): number => -6.6 + i * 21.4;
  put(e, T, () => {
    paper(e, 78, 49, { c: C.milk, shadow: 1 });
    rows.forEach((t, i) => hand(e, t, x0, row(i), w, C.ink, { w: 2.2 }));
  });
  // checked off, one at a time, as she went
  put(e, T, () => {
    let k = 0;
    rows.forEach((t, j) => [...t].forEach((ch, i, all) => {
      if (ch < '0' || ch > '9' || ++k > 10) return;
      const x = x0 + (handWidth(all.slice(0, i + 1).join(''), w) + handWidth(all.slice(0, i).join(''), w)) / 2 + 0.6, y = row(j) + 4.4 + (e.rnd() - 0.5) * 1.2;
      e.line(x - 3, y - 0.8, x - 1, y + 2, C.delft, { w: 1.9, shadow: 0.1 }).line(x - 1, y + 2, x + 3.2, y - 3.2, C.delft, { w: 1.9, shadow: 0.1 });
    }));
  });
  // and that is as far as it goes
  put(e, { x: X - 32.6, y: Y + 47, rot: -0.58, flip: true }, pointing);
};

/** It began as something else. */
const list: Recipe = (e) => {
  const T = { x: -15, y: 0, rot: -0.04 }, brass = metal('brass');
  put(e, T, () => {
    paper(e, 126, 170, { c: 0xfaf3e2, torn: true, shadow: 1 });
    ruled(e, -57, 58, -49, 6, 24.6, 0x8fb0cc, 1.4);
    e.back(S.pts(-55, -80, -54.6, 83), 0xd9a49c, { w: 1.4, len: 7, shadow: 0 });
    hand(e, 'eggs', -46, -2, 17, C.ink, { w: 2.5 });
    hand(e, 'bleach', -46, 22.6, 17, C.ink, { w: 2.5 });
    hand(e, 'six-inch zip', -46, 47, 16, C.ink, { w: 2.5, track: -0.9 });
  });
  // one egg, to stop it blowing away
  put(e, { x: -64, y: 71.6, rot: -0.36, s: 0.88 }, () => {
    const egg = S.blob(S.pts(0, -25, 11, -18, 18, -3, 18, 9, 11, 19, 0, 22, -11, 19, -18, 9, -18, -3, -11, -18), 5), c: Rgb = 0xd9a47c;
    felt(e, egg, c, { puff: 18, lift: 1.1, shadow: 1 });
    e.satin(egg, (x, y, r) => shade(c, 0.1 - 0.0075 * Math.max(0, Math.hypot(x + 6, y + 7) - 6) + (r - 0.5) * 0.02), 0, { w: 2.1, gloss: 0.7, shadow: 0.1, len: 60 });
    for (const [x, y, l] of [[-8, -11, 9], [-9.6, -8.4, 10], [-10, -5.8, 7]] as const) e.line(x, y, x + l, y, 0xf8e3cc, { w: 2.1, gloss: 1, shadow: 0 });
    for (const [x, y] of [[5, -12], [11, 2], [3, 6], [-6, 12], [8, 13], [-12, 4], [0, -3]] as const) e.knot(x, y, 0.8, 0xa8714a, { shadow: 0 });
  });
  // the old zip, to match
  put(e, { x: 66, y: 20, rot: 0.06, s: 0.88 }, () => {
    const tape: Rgb = 0x38517c, o = (y: number): number => 11 * smoothstep(-6, -66, y) ** 1.3;
    for (const s of [-1, 1]) {
      const l: S.Shape = [], r: S.Shape = [];
      for (let y = -74; y <= 76; y += 10) { l.push(s * (1 + o(y)), y); r.unshift(s * (12 + o(y) * 1.12), y); }
      const p = [...l, ...r];
      e.fabric(p, { color: tape, weave: Weave.Linen, pitch: 1.4, puff: 4, lift: 0.8, shadow: 1 });
      e.run(l.map((v, i) => (i & 1 ? v : v + s * 7.4)), shade(tape, 0.2), { w: 1.4, len: 3.4, gap: 2.6, shadow: 0 });
      e.back(r, shade(tape, 0.07), { w: 1.8, len: 3.8, shadow: 0 });
      e.back(l.map((v, i) => (i & 1 ? v : v + s * 4.6)), shade(tape, -0.1), { w: 1.8, len: 9, shadow: 0 });
      for (let y = -72 + (s > 0 ? 1.7 : 0); y < 70; y += 3.4) e.line(s * (-1.4 + o(y)), y, s * (4.4 + o(y)), y, brass(clamp01(0.3 + e.rnd() * 0.3)), { w: 2.4, gloss: 1, shadow: 0.6 });
    }
    e.satinPath(S.pts(-6, 71, 6, 71), 5, brass(0.45), { w: 2, gloss: 1 });
    // the slider and its tongue
    e.satin(S.pts(-7, -11, 7, -11, 5, 3, -5, 3), (x, _y, r) => brass(clamp01(0.4 + x / 18 + (r - 0.5) * 0.14)), 1.571, { w: 2.2, gloss: 1, shadow: 1 });
    put(e, { x: 0, y: -3, rot: 0.3 }, () => {
      const t = S.pts(-3.4, -2, 3.4, -2, 4.4, 20, 0, 24, -4.4, 20);
      e.satin([t, S.ellipse(0, 16, 1.7, 2.6, 0, 10)], (x, _y, r) => brass(clamp01(0.36 + x / 12 + (r - 0.5) * 0.1)), 1.571, { w: 1.9, gloss: 1, shadow: 1 });
    });
  });
  // what it was going to be
  put(e, T, () => hand(e, 'Dear Linnet,', -52, -50.6, 15.6, C.ink, { w: 2.7, track: -0.5 }));
};

/** Where the stamps would be. */
const parcel: Recipe = (e) => {
  const c: Rgb = 0xc3955c, dark = shade(c, -0.12), lit = shade(c, 0.09);
  // nine feet, less what is still in there: it comes out at the corner and goes on under and round
  const way = S.curve(S.pts(-48, 22, -70, 34, -76, 58, -57, 72, -26, 70, 8, 66, 38, 71, 67, 65), 10), WIDE = 25, q = S.resample(way, 3.13);
  const knit = (from: number, to: number): void => {
    e.fabric(band(way.slice(from * 2, to * 2), WIDE + 1, 6), { color: 0xa9503f, weave: Weave.Knit, pitch: 2, puff: 8, lift: 0.9, shadow: 1 });
  };
  seat(e, 0, 80, 150, 0x5b5468, { h: 7, n: 3 });
  knit(0, way.length / 2);
  q.forEach((p, i) => {
    const h = WIDE / 2, a = scarfAt(p.d + 3, e.rnd()), k = p.ty * 0.6 + p.tx * 0.8 > 0 ? 1 : -1;
    // each row is two leaning halves, so that it looks knitted
    for (const s of [-1, 1]) e.line(p.x, p.y, p.x - p.ty * h * s - p.tx * 3, p.y + p.tx * h * s - p.ty * 3, shade(a, (i % 2) * 0.03 - (s * k > 0 ? 0.05 : -0.02)), { w: 2.9, shadow: 0.25, gloss: 0.3 });
  });
  const end = q[q.length - 1]!;
  for (let i = -3; i <= 3; i++) { const x = end.x - end.ty * i * 3.7, y = end.y + end.tx * i * 3.7; ink(e, S.curve(S.pts(x, y, x + 9, y - 1 + i * 0.7, x + 17 + (i % 2) * 2, y - 3 + i * 1.7)), 0xefe4cb, { w: 3, even: 0.7, len: 6 }); }
  // brown paper: a lid, a side and a front, all of it a bit soft
  put(e, { x: 0, y: -16, rot: -0.03 }, () => {
    const top = [...S.curve(S.pts(-74, -42, -4, -39, 58, -42)), ...S.curve(S.pts(74, -65, 10, -68, -54, -66))], side = [...S.curve(S.pts(58, -42, 74, -65)), ...S.curve(S.pts(80, -20, 78, 22)), ...S.curve(S.pts(61, 48, 64, 4, 58, -42))], front = [...S.curve(S.pts(-74, -42, -4, -39, 58, -42)), ...S.curve(S.pts(63, 4, 61, 48)), ...S.curve(S.pts(-4, 52, -72, 47)), ...S.curve(S.pts(-77, 4, -74, -42))];
    felt(e, side, shade(c, -0.1), { puff: 5, pitch: 1.2, shadow: 1 });
    hatch(e, side, shade(c, -0.16), 1.45, 4.4, { w: 1.8, len: 24 });
    felt(e, top, shade(c, 0.06), { puff: 5, pitch: 1.2, shadow: 0.9 });
    hatch(e, top, shade(c, 0.13), 0, 4.4, { w: 1.8, len: 26 });
    felt(e, front, c, { puff: 9, pitch: 1.2, shadow: 0.9 });
    turn(e, front, dark, { depth: 15, w: 2.4, spacing: 3.2 });
    turn(e, front, lit, { depth: 9, w: 2.2, toward: LIT, spacing: 3.4, wrap: 0.2 });
    // folds at the ends, creases everywhere
    ink(e, S.curve(S.pts(59, -40, 69, 2, 62, 46)), shade(c, -0.26), { w: 2, even: 0.5, shadow: 0 });
    for (const [x0, y0, x1, y1] of [[-70, 30, -52, 20], [44, 40, 34, 28], [-20, 44, -8, 34], [-66, -28, -54, -18]] as const) { ink(e, S.pts(x0, y0, x1, y1), dark, { w: 1.9, even: 0.3, shadow: 0 }); ink(e, S.pts(x0 + 2, y0 + 1.6, x1 + 2, y1 + 1.6), lit, { w: 1.7, even: 0.3, shadow: 0 }); }
    // string
    twine(e, S.curve(S.pts(-18, -67, -34, -41, -35, 4, -33, 50)), 3.2, 0xe9dcbb);
    twine(e, S.curve(S.pts(-76, -10, -34, -13, 30, -14, 62, -13, 78, -34)), 3.2, 0xe9dcbb);
    // who it is for
    put(e, { x: 14, y: 20, rot: 0.03 }, () => {
      paper(e, 80, 44, { c: C.milk, shadow: 1 });
      hand(e, 'L. MARSH', 0, -4, 11, C.ink, { align: 'center', w: 2.1 });
      scrawl(e, -32, 30, 7, 2, 9, C.ink, { w: 1.7, h: 4 });
    });
    for (const s of [-1, 1]) twine(e, S.curve(S.pts(-34, -13, -34 + s * 12, -30, -34 + s * 25, -27, -34 + s * 20, -14, -34, -12)), 3, 0xe9dcbb);
    for (const [x, y] of [[-50, 6], [-24, 8]] as const) twine(e, S.curve(S.pts(-34, -12, (x - 34) / 2 - 2, y - 8, x, y)), 3, 0xe9dcbb);
    e.knot(-34, -12.4, 4.6, 0xe9dcbb);
    // the corner that gave way
    const gap = S.blob(S.pts(-79, 20, -62, 18, -48, 30, -50, 48, -62, 54, -76, 50), 4);
    e.fabric(gap, { color: 0xa9503f, weave: Weave.Knit, pitch: 2, puff: 7, shadow: 0 });
    for (const [x0, y0, x1, y1, a] of [[-78, 26, -52, 31, 0xa9503f], [-78, 33, -50, 38, 0xefe4cb], [-77, 40, -50, 45, 0xa9503f], [-74, 47, -54, 51, 0xd9a03c]] as const) for (let u = 0; u < 1; u += 0.11) e.line(lerp(x0, x1, u), lerp(y0, y1, u) - 3.4, lerp(x0, x1, u + 0.05), lerp(y0, y1, u) + 3.4, shade(a, (e.rnd() - 0.5) * 0.06), { w: 2.9, shadow: 0.25, gloss: 0.3 });
    for (const [f, fold2, a] of [
      [S.pts(-81, 22, -77, 13, -70, 13, -69, 4, -62, 7, -57, 0, -53, 9, -46, 10, -45, 25, -61, 18), S.pts(-80, 22, -61, 17.6, -45, 25), -1.35],
      [S.pts(-47, 26, -36, 24, -36, 31, -27, 33, -32, 39, -28, 45, -38, 46, -41, 53, -51, 51, -46, 38), S.pts(-47, 26, -45.6, 38, -50, 51), 0.12],
    ] as const) {
      felt(e, [...f], shade(c, 0.14), { puff: 5, pitch: 1.2, shadow: 1 });
      e.satin([...f], (_x, _y, r) => shade(c, 0.11 + (r - 0.5) * 0.07), a, { w: 2.4, spacing: 3.4, shadow: 0.1, gloss: 0.2 });
      ink(e, S.curve([...fold2]), shade(c, -0.26), { w: 2.4, even: 0.7, shadow: 0 });
    }
    // nothing doing
    e.run(S.rect(17, -37.4, 40, 20.6), 0x5a5566, { w: 1.9, len: 4.2, gap: 3, closed: true, shadow: 0 });
    hand(e, '£4.10', 37, -21.6, 10.4, 0x4d4858, { align: 'center', w: 2 });
  });
};

/** It isn't stopping. */
const kitten: Recipe = (e) => put(e, { x: -4, y: -1, s: 0.93 }, () => {
  const steel = metal('steel'), pink: Rgb = 0xd98468, label: Rgb = 0x2f6a63, SX = 50, SY = 50, rx = 36, ry = 10.5, black: Rgb = 0x2b2126, H = { x: -13, y: -33, rot: 0.09 };
  seat(e, 2, 80, 160, 0x5b5468, { h: 7, n: 2 });
  // tail, straight up, on principle
  const tail = S.curve(S.pts(-50, 70, -73, 62, -80, 38, -76, 10), 10);
  e.satinPath(tail, (t) => 13 - 3 * t, (x, y, r) => { const d = Math.hypot(x + 50, y - 70) / 8.2 + (r - 0.5) * 0.3; return d > 7 || d % 2 < 0.9 ? shade(TABBY.dark, r * 0.06) : mix(TABBY.mid, TABBY.light, r); }, { w: 3, slant: 0.9, jitter: 0.9, shadow: 0.8 });
  // sitting down, as if asked
  const body = S.blob(S.pts(-14, -10, 6, -2, 14, 22, 17, 52, 14, 78, -14, 83, -46, 82, -60, 64, -56, 38, -40, 10, -30, -6), 6), coat = tabby(-20, -92, { stripe: 15, fade: 190, tone: (x, y) => 0.03 - 0.0012 * Math.max(0, x + 20) - 0.0012 * Math.max(0, y - 20) });
  felt(e, body, 0x8a6b4d, { puff: 26, lift: 1, shadow: 1 });
  const bib = S.blob(S.pts(-22, -2, 2, -2, 8, 18, 0, 38, -12, 42, -22, 24), 5);
  pelt(e, S.offset(body, -2), coat.c, coat.dir, { w: 4.3, len: 17, lie: 1.57, but: S.offset(bib, -3) });
  pelt(e, bib, (_x, y, r) => shade(TABBY.cream, -0.03 - r * 0.07 - y * 0.001), (x) => 1.57 + (x + 8) * -0.012, { w: 3.8, len: 14, lie: 1.57 });
  ink(e, S.curve(S.pts(-22, 79, -30, 58, -46, 48)), TABBY.dark, { w: 2.6, even: 0.3, shadow: 0 });
  const sock = (x: number, y: number, w: number, a: number): void => put(e, { x, y, rot: a }, () => {
    const p = S.blob(S.pts(-w, 0, -w * 0.8, -7, 0, -9, w * 0.9, -7, w, 1, w * 0.7, 7, 0, 8, -w * 0.8, 7), 5);
    felt(e, p, 0xdccbae, { puff: 7, shadow: 1 });
    pelt(e, S.offset(p, -1), (px, _y, r) => shade(TABBY.cream, -0.02 - 0.05 * clamp01(px / w) - r * 0.06), () => 1.57, { w: 3, len: 9, lie: 1.57 });
    for (const k of [-0.32, 0.26]) e.line(k * w, 2.4, k * w * 1.1, 7.6, 0x8a6b4d, { w: 1.8, shadow: 0 });
  });
  const leg = (p: S.Shape): void => void e.satinPath(S.curve(p), (t) => 15 - 3 * t, (x, y, r) => { const d = (Math.hypot(x - p[0]!, y - p[1]!) + (r - 0.5) * 3) % 9; return d < 2.8 ? shade(TABBY.dark, r * 0.08) : mix(TABBY.mid, TABBY.light, 0.3 + r * 0.6); }, { w: 3, slant: 0.7, jitter: 0.7, shadow: 0.6 });
  sock(-44, 80, 12, 0);
  leg(S.pts(-10, 34, -12, 54, -13, 74));
  sock(-13, 78, 10, 0);
  // the head, all but the face
  put(e, H, () => {
    const head = S.blob(S.pts(0, -29, -17, -28, -32, -14, -37, 4, -30, 20, -16, 27, 0, 29, 16, 27, 30, 20, 37, 4, 32, -14, 17, -28), 6);
    for (const s of [-1, 1]) {
      const o = S.blob(S.pts(s * 37, -6, s * 41, -28, s * 37, -52, s * 23, -42, s * 7, -26, s * 22, -10), 5), i = S.blob(S.pts(s * 34, -14, s * 36, -30, s * 33.6, -43, s * 25, -36, s * 16, -24), 5);
      felt(e, o, 0x74563f, { puff: 6, shadow: 1 });
      pelt(e, o, (_x, _y, r) => mix(TABBY.dark, TABBY.mid, 0.2 + r * 0.8), () => -1.4 - s * 0.3, { w: 2.9, len: 9, lie: -1.5, but: i });
      e.satin(i, (_x, y, r) => shade(TABBY.ear, 0.04 + (y + 30) * 0.004 + (r - 0.5) * 0.06), -1.3 - s * 0.4, { w: 2, shadow: 0.1 });
    }
    felt(e, head, 0x8a6b4d, { puff: 22, lift: 1, shadow: 1 });
    pelt(e, S.offset(head, -1.5), (x, y, r) => {
      const n = r - 0.5, ax = Math.abs(x), pale = Math.min(Math.hypot(x / 16, (y - 17) / 10), Math.hypot(x / (3 + clamp01((y + 14) / 22) * 6), Math.max(0, -(y + 15)) / 3 + 0.01), Math.hypot((ax - 15) / 13.6, (y + 1) / 12.6));
      if (pale + n * 0.25 < 1) return shade(TABBY.cream, -0.05 * r - 0.02 * clamp01((y - 14) / 12));
      const brow = y < -9 && (Math.abs(ax - 7 - (y + 8) * -0.12) < 2.4 || Math.abs(ax - 17 - (y + 8) * -0.1) < 2.2), cheek = ax > 24 && y > -2 && Math.abs(((y - ax * 0.22 + 60) % 9) - 4.5) < 1.9;
      return shade(brow || cheek ? mix(TABBY.dark, TABBY.mid, r * 0.35) : mix(TABBY.mid, TABBY.light, 0.3 + r * 0.7), 0.02 - 0.0016 * Math.max(0, x) - 0.0014 * Math.max(0, y));
    }, (x, y) => Math.atan2(y - 7, x * 1.2), { w: 3.6, len: 11.4, lie: -1.57 });
  });
  // the good salmon
  const open = S.ellipse(SX + 19, SY - 28, 27, 21, -0.5, 36), wall = [...S.arc(SX, SY, rx, ry, Math.PI, 0, 20), ...S.arc(SX, SY + 30, rx, ry, 0, Math.PI, 20)];
  felt(e, open, 0xbcc4cc, { puff: 3, shadow: 1 });
  e.satin(open, (x, y, r) => steel(clamp01(0.5 + 0.42 * Math.sin((x - SX) * 0.12 + (y - SY) * 0.16) + (r - 0.5) * 0.1)), -0.5, { w: 2.3, gloss: 1, shadow: 0.1, len: 40 });
  for (const p of edge(open, 8.6)) e.line(p.x - p.nx * 1.4, p.y - p.ny * 1.4, p.x + p.nx * 2.6 + p.tx * 1.4, p.y + p.ny * 2.6 + p.ty * 1.4, 0x79838f, { w: 2.2, shadow: 0.5, gloss: 1 });
  felt(e, wall, label, { puff: 6, shadow: 1 });
  e.satin(S.ellipse(SX, SY, rx - 1, ry - 0.6, 0, 30), (_x, y, r) => shade(pink, -0.12 + (y - SY + ry) * 0.012 + (r - 0.5) * 0.08), 0, { w: 2.4, len: 12, shadow: 0 });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, u = Math.sqrt((i + 0.5) / 9) * 0.74, x = SX + Math.cos(a) * u * rx, y = SY + 1 + Math.sin(a) * u * ry; ink(e, S.curve(S.pts(x - 5, y + 1.6, x, y - 1.8, x + 5, y + 1)), 0xf3c3a4, { w: 1.9, even: 0.4, shadow: 0.1 }); }
  hoop(e, SX, SY, rx, ry, 3.4, steel, 'back', { w: 2.2 });
  tube(e, wall, rounded(label, 1.1), { w: 2.6, len: 40, shadow: 0.1 });
  hoop(e, SX, SY + 30, rx, ry, 3.6, steel, 'front', { w: 2.2 });
  hoop(e, SX, SY, rx + 0.6, ry, 4, steel, 'front', { w: 2.2 });
  ([...'SALMON']).forEach((ch, i) => { const u = (i - 2.5) / 3.35; put(e, { x: SX + u * 30, y: SY + 10 + 10.5 * Math.sqrt(1 - (u * 0.86) ** 2) + 5, rot: -u * 0.24, s: 1 }, () => hand(e, ch, 0, 5, 12.4, C.cream, { align: 'center', w: 2.3, shake: 0.2, gloss: 0.6 })); });
  // one foot in the door
  leg(S.pts(2, 22, 14, 34, 27, 40));
  sock(31, 42, 10, -0.1);
  // and the face it does when it isn't stopping
  put(e, H, () => {
    for (const s of [-1, 1]) for (const [y0, y1, l] of [[15, 8, 29], [17.6, 17, 31], [20, 26, 27]] as const) ink(e, S.curve(S.pts(s * 12, y0, s * (12 + l * 0.5), (y0 + y1) / 2 - 1.4, s * (12 + l), y1)), C.milk, { w: 1.7, even: 0.4, gloss: 0.9, len: 9 });
    e.stem(S.pts(0, 15, 0, 20), black, { w: 2, len: 4 });
    for (const s of [-1, 1]) ink(e, S.curve(S.pts(0, 20, s * 4, 23.6, s * 9, 22)), black, { w: 2, even: 0.6 });
    e.satin(S.blob(S.pts(-4.6, 11, 0, 10, 4.6, 11, 3, 14.6, 0, 16.4, -3, 14.6), 4), dyed(TABBY.nose), 0, { w: 1.7, gloss: 1, shadow: 0.4 });
    // all eyes
    for (const s of [-1, 1]) {
      const o = S.ellipse(s * 15, 0, 9.6, 10.4, 0, 22);
      e.satin(o, (_x, y, r) => mix(0x8d9a4a, 0xd8cf7c, clamp01((y + 9) / 18 + (r - 0.5) * 0.3)), 1.5, { w: 1.9, gloss: 1, shadow: 0.3 });
      ink(e, o, black, { closed: true, w: 2.4, even: 0.75, shadow: 0 });
      e.satin(S.ellipse(s * 15 + 1.8, 1.4, 5.6, 7.4, 0, 18), black, 1.5, { w: 1.9, gloss: 1, shadow: 0 });
      e.knot(s * 15 - 1.2, -2.6, 1.9, C.milk, { gloss: 1, shadow: 0 });
    }
  });
});

/** The drawer did not let go. */
const cracker: Recipe = (e) => {
  const gold = metal('brass'), c: Rgb = 0x93406a, oak: Rgb = 0xa96b40, A = -0.765, O = { x: -49, y: 50, rot: A };
  // the dresser
  seat(e, -10, 86, 150, 0x5b5468, { h: 4, n: 1 });
  const front = S.pts(-85, 53, 68, 50, 69, 87, -84, 89);
  e.fabric(S.pts(-83, 40, 66, 38, 67, 80, -82, 82), { color: 0x33211f, weave: Weave.Felt, puff: 2, shadow: 0.9 });
  wood(e, S.pts(-90, 32, 73, 29, 74, 43, -90, 46), shade(oak, 0.07), { gap: 5.4 });
  /** Crepe paper: every fold has a light side and a dark side. */
  const crepe = (p: S.Shape, n: number, half: (u: number) => number): void => {
    felt(e, p, shade(c, -0.08), { puff: 5, shadow: 1 });
    e.satin(p, (x, y, r) => shade(c, 0.13 * Math.sin((y / half(x)) * n) - 0.03 - y * 0.002 + (r - 0.5) * 0.05), 0, { w: 3, len: 34, shadow: 0.2, gloss: 0.35 });
  };
  put(e, O, () => {
    // the bang
    const X = 43;
    e.satin(S.star(X, 0, 35, 15, 11, 0.2), (x, y, r) => shade(C.butter, 0.02 - Math.hypot(x - X, y) * 0.004 + (r - 0.5) * 0.06), 0.5, { w: 3, gloss: 0.7, shadow: 0.7 });
    ink(e, S.star(X, 0, 35, 15, 11, 0.2), 0xb9762b, { closed: true, w: 2, even: 0.7, len: 7, shadow: 0 });
    // what the drawer has got
    crepe([...S.curve(S.pts(-8, -17, 5, -9, 13, -4.6, 20, -9, 27, -13.4)), 31, -8, 27, -4, 33, 0, 28, 4, 32, 8, 27, 13.4, ...S.curve(S.pts(27, 13.4, 20, 9, 13, 4.6, 5, 9, -8, 17))], 9, (u) => 5 + Math.abs(u - 13) * 0.6);
    e.satinPath(S.pts(12.6, -6, 13.4, 6), 4, gold(0.35), { w: 1.9, gloss: 1, shadow: 0.8 });
  });
  wood(e, front, oak, { gap: 5.6 });
  e.back(S.pts(-75, 61.4, 59, 58.6, 60, 79.6, -74, 81), shade(oak, -0.2), { w: 2, len: 10, closed: true, shadow: 0 });
  e.bead(10, 70, 8.6, 0xf3ecdc, { shadow: 1 });
  ink(e, S.ellipse(10, 70, 5, 5, 0, 16), C.delft, { closed: true, w: 1.6, even: 0.7, shadow: 0 });
  put(e, O, () => {
    // what she has got
    crepe([...S.curve(S.pts(106, -14, 114, -7, 119, -5, 127, -10, 146, -21)), 142, -10, 148, 0, 142, 11, ...S.curve(S.pts(146, 21, 127, 10, 119, 5, 114, 7, 106, 14))], 11, (u) => 5 + Math.abs(u - 118) * 0.7);
    e.satin(S.ellipse(57, 0, 7, 17.6, 0, 26), (_x, y, r) => shade(0x6a5a50, -0.04 + y * 0.004 + (r - 0.5) * 0.06), 1.571, { w: 2.1, shadow: 0.6 });
    const barrel = [59, -18.6, 107, -18.6, ...S.arc(107, 0, 5, 18.6, -Math.PI / 2, Math.PI / 2, 10), 59, 18.6, 56, 14, 62, 10, 57.6, 5, 64, 0, 57.4, -5, 62, -10, 55.6, -14];
    felt(e, barrel, c, { puff: 14, shadow: 1 });
    tube(e, barrel, rounded(c, 1.15), { axis: 0, w: 2.8, len: 50, shadow: 0.1 });
    for (const x of [70, 101]) {
      e.satinPath(S.arc(x, 0, 4.6, 18.6, -Math.PI / 2, Math.PI / 2, 14), 5.4, (_x, y, r) => gold(clamp01(0.5 + y / 38 + (r - 0.5) * 0.08)), { w: 2.3, slant: 0, gloss: 1, shadow: 0.6 });
      e.back(S.arc(x + (x < 80 ? 6.4 : -6.4), 0, 4.6, 18, -Math.PI / 2, Math.PI / 2, 14), C.cream, { w: 2, len: 5, shadow: 0.2 });
    }
    e.satinPath(S.pts(118.6, -7, 119.4, 7), 4.4, gold(0.35), { w: 1.9, gloss: 1, shadow: 0.8 });
    put(e, { x: 143, y: 0, s: 1.02 }, () => fingers(e, { cuff: WOOL, thimble: 1, reach: 18 }));
  });
  // a sprig on the barrel, right way up
  for (const [a, l] of [[-2.75, 17], [-0.3, 17], [1.1, 13]] as const) { const x = O.x + 86 * Math.cos(A), y = O.y + 86 * Math.sin(A); foliage(e, x, y, l, 11, a, { c: 0x4f8a5e, curl: 0.2, belly: 0.5, w: 2.3 }); }
  for (const [dx, dy] of [[-1, -3], [4, 1.4], [-2.4, 3]] as const) e.knot(O.x + 86 * Math.cos(A) + dx, O.y + 86 * Math.sin(A) + dy, 2.9, 0xc4574a, { gloss: 0.9 });
  // and the hat
  put(e, { x: -52, y: -43, rot: -0.3 }, () => {
    const t: Rgb = 0x4d9088, n = 5, W = 31, back: S.Shape = [], frontP: S.Shape = [];
    for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI, x = -Math.cos(a) * W; back.push(x, 6 - Math.sin(a) * 8 - (i % 2 ? 27 : 12)); frontP.push(x, 6 + Math.sin(a) * 8 - (i % 2 ? 31 : 13)); }
    const b1 = [...back, ...S.arc(0, 8, W, 8, 0, -Math.PI, 12)], f1 = [...frontP, ...S.arc(0, 8, W, 8, 0, Math.PI, 14)];
    felt(e, b1, shade(t, -0.12), { puff: 3, shadow: 1 });
    e.satin(b1, (x, _y, r) => shade(t, -0.15 + 0.03 * Math.sin(x) + (r - 0.5) * 0.04), 1.571, { w: 3.3, len: 40, shadow: 0.1, gloss: 0.3 });
    felt(e, f1, t, { puff: 4, shadow: 1 });
    e.satin(f1, (x, _y, r) => shade(t, 0.09 - Math.abs(x + 9) * 0.0045 + (r - 0.5) * 0.05), 1.571, { w: 2.9, len: 50, shadow: 0.1, gloss: 0.4 });
    e.back(S.arc(0, 1, W, 8, 0.05, Math.PI - 0.05, 14), shade(t, 0.18), { w: 1.8, len: 5, shadow: 0 });
    ink(e, frontP, shade(t, -0.22), { w: 1.9, even: 0.8, shadow: 0 });
  });
};

/** Lent, lit, blown out, put somewhere safe. */
const returned: Recipe = (e) => {
  const X = -30, y0 = 66, H = 132, W = 20, rose = rounded(C.rose), pale = rounded(C.cream);
  seat(e, -2, 82, 156, 0x5b5468, { h: 7, n: 3 });
  put(e, { x: -2, y: 68, s: 1.3 }, () => plate(e, 66.2, 13.1));
  hoop(e, -2, 69.4, 85, 17.2, 4.4, rounded(0xefe8d8, 0.8), 'front', { w: 2.9, shadow: 0.2 });
  // the best doily
  const lace: S.Shape = [], n = 22;
  for (let i = 0; i < n * 5; i++) { const a = (i / (n * 5)) * Math.PI * 2, k = 1 + 0.065 * Math.abs(Math.sin((i / 5) * Math.PI)); lace.push(-6 + Math.cos(a) * 58 * k, 66 + Math.sin(a) * 11.4 * k); }
  e.fabric(lace, { color: 0xfffaf0, weave: Weave.Felt, puff: 2, shadow: 1, pitch: 1.3 });
  ink(e, lace, 0xa9a2b4, { closed: true, w: 1.5, even: 0.6, shadow: 0, len: 5 });
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; e.knot(-6 + Math.cos(a) * 52, 66 + Math.sin(a) * 9.8, 1.5, 0x9b94a8, { shadow: 0 }); }
  e.run(S.ellipse(-6, 66, 42, 7.4, 0, 40), 0xb4adbe, { w: 1.4, len: 3, gap: 2.6, closed: true, shadow: 0 });
  // still with a bit of icing on
  const ice = S.blob(S.pts(X - 17, y0 + 1, X - 12, y0 - 6, X, y0 - 8, X + 12, y0 - 6, X + 18, y0 + 1, X + 8, y0 + 5, X - 8, y0 + 5), 5);
  felt(e, ice, 0xf7e9da, { puff: 7, shadow: 0.9 });
  // the candle: next door's, and no mistaking it
  const shaft = [...S.arc(X, y0 - H + 3, W / 2, 3, Math.PI, Math.PI * 2, 8), ...S.arc(X, y0 - 1, W / 2, 3, 0, Math.PI, 8)];
  felt(e, shaft, C.rose, { puff: 9, shadow: 1 });
  e.satin(shaft, (x, y, r) => { const u = clamp01((x - X) / W + 0.5 + (r - 0.5) * 0.1); return ((y + (x - X) * 0.8 + 400) / 20) % 1 < 0.42 ? pale(u) : rose(u); }, 0.42, { w: 2.4, shadow: 0.15, gloss: 0.7 });
  // it has been lit: one side has run
  const top = y0 - H;
  e.satin(S.ellipse(X, top + 2.6, W / 2, 3.4, 0, 18), shade(C.blush, 0.03), 0, { w: 1.9, shadow: 0.3 });
  for (const [dx, l, w] of [[-7.4, 30, 6.4], [-1, 13, 6], [7.4, 19, 6]] as const) { e.satinPath(S.curve(S.pts(X + dx, top + 1, X + dx * 1.05, top + l * 0.5, X + dx * 1.08, top + l)), (t) => w * (0.7 + 0.5 * t ** 2), (_x, _y, r) => shade(C.blush, 0.045 + (r - 0.5) * 0.04), { w: 1.9, slant: 0.1, gloss: 0.9, shadow: 0.7 }); e.knot(X + dx * 1.08, top + l + 0.6, w * 0.62, shade(C.blush, 0.05), { gloss: 0.9, shadow: 0.5 }); }
  ink(e, S.curve(S.pts(X, top + 3, X + 0.6, top - 5, X + 4, top - 10, X + 8, top - 10.6)), 0x2c2430, { w: 3.2, even: 0.9, len: 5 });
  // ribbon. It is a present, in a way
  const rib: Rgb = 0x4a719f, by = 6;
  e.satinPath(S.curve(S.pts(X - W / 2 - 1, by - 2, X, by + 2, X + W / 2 + 1, by - 1)), 9, dyed(rib, 0.06), { w: 2.1, slant: 0, shadow: 0.8, gloss: 0.8 });
  for (const s of [-1, 1]) {
    const tail = S.curve(S.pts(X + s * 2, by + 2, X + s * 10, by + 16, X + s * 13, by + 33));
    e.satinPath(tail, (t) => 6 + 5 * t, (_x, y, r) => shade(rib, -0.03 - (y - by) * 0.001 + (r - 0.5) * 0.05), { w: 2.1, slant: 0.4, shadow: 0.8, gloss: 0.8 });
    const loop = S.blob(S.pts(X + s * 2, by, X + s * 13, by - 14, X + s * 29, by - 15, X + s * 31, by - 3, X + s * 18, by + 5), 5);
    felt(e, loop, rib, { puff: 6, shadow: 1 });
    e.satin(loop, (x, _y, r) => shade(rib, 0.11 - Math.abs(Math.abs(x - X) - 17) * 0.011 + (r - 0.5) * 0.04), 1.571 - s * 0.3, { w: 2.2, gloss: 0.9, shadow: 0.1 });
    ink(e, S.curve(S.pts(X + s * 4, by - 1, X + s * 13, by - 6, X + s * 22, by - 6)), shade(rib, -0.16), { w: 2, even: 0.3, shadow: 0 });
  }
  e.satin(S.ellipse(X, by - 0.6, 6.4, 6, 0, 16), dyed(shade(rib, 0.03)), 1.571, { w: 2.1, gloss: 0.9, shadow: 1 });
  // the same label
  const T = { x: 45, y: -26, rot: 0.08 };
  twine(e, S.curve(S.pts(X + 4, by - 2, X + 14, by - 24, 0, -36, 10, -29)), 2.4, C.oat);
  put(e, T, () => {
    tag(e, 86, 62, { c: C.cream, string: false });
    hand(e, 'TO GO', 9, -5, 14.4, C.ink, { align: 'center', w: 2.4 });
    hand(e, 'BACK', 9, 19, 17, C.ink, { align: 'center', w: 2.8 });
  });
  put(e, T, () => { for (const [a, b] of [[-3, -5], [2, 0.4]] as const) ink(e, S.curve(S.pts(-22, -12 + a, 8, -14 + (a + b) / 2, 40, -13 + b)), C.madder, { w: 2.5, even: 0.8 }); });
};

/** It gets moved, to cover the last place. */
const collar: Recipe = (e) => {
  const cloth: Rgb = 0xf7f0e0, dusk: Rgb = 0xc6b7a8, green: Rgb = 0x6fa184;
  // as much of the blouse as you can see: a small print, and room for the shoulders
  const print: Rgb = 0xcf9a8c, deep = shade(print, -0.13), lawn: Partial<FabricOpts> = { weave: Weave.Linen, pitch: 1.4, print: Print.Florets, color2: 0xf6e9d2, color3: 0x9c5f56, scale: 13 };
  const bodice = [...S.curve(S.pts(-52, -64, -76, -54, -89, -34, -92, -4), 5), -91, 40, -89, 88, 89, 88, 91, 40, ...S.curve(S.pts(92, -4, 89, -34, 76, -54, 52, -64), 5)];
  felt(e, bodice, print, { ...lawn, puff: 12, shadow: 1 });
  turn(e, bodice, deep, { depth: 9, w: 2.6, spacing: 5.4, wrap: 0 });
  for (const [x0, x1, y] of [[-46, -58, 86], [46, 58, 86], [-22, -26, 74], [22, 27, 76]] as const) ink(e, S.curve(S.pts(x0, 34, (x0 + x1) / 2 - 1, 58, x1, y)), deep, { w: 2.8, even: 0.2, shadow: 0 });
  for (const x of [-9, 9]) e.back(S.pts(x, 10, x, 88), shade(print, x < 0 ? 0.13 : -0.16), { w: 2.2, len: 7, shadow: 0.2 });
  // and down the inside of the neck, with her name in
  const neck = [...S.curve(S.pts(0, 6, -20, -26, -40, -48, -58, -60)), ...S.curve(S.pts(-34, -73, 0, -78, 34, -73)), ...S.curve(S.pts(58, -60, 40, -48, 20, -26, 0, 6))];
  felt(e, neck, shade(print, -0.12), { puff: 5, shadow: 0.9, weave: Weave.Linen, pitch: 1.5 });
  e.satin(neck, (x, y, r) => shade(print, -0.06 - Math.abs(x) * 0.0012 - (y + 86) * 0.0012 + (r - 0.5) * 0.04), 0, { w: 2.9, len: 60, shadow: 0.1, gloss: 0.3 });
  put(e, { x: 0, y: -57, rot: 0.02 }, () => {
    e.fabric(S.rect(-29, -8, 58, 16), { color: 0xfffaf0, weave: Weave.Linen, pitch: 1.1, puff: 2, shadow: 1 });
    hand(e, 'N. MARSH', 0, 4.4, 9, C.madder, { align: 'center', w: 1.7, shake: 0.3 });
  });
  // the collar: round the back of the neck, and down both sides
  const nape = S.curve(S.pts(-70, -55, -52, -69, -27, -78.6, 0, -81, 27, -78.6, 52, -69, 70, -55)), fold = band(nape, 14);
  felt(e, fold, cloth, { puff: 7, shadow: 1, weave: Weave.Linen, pitch: 1.5 });
  turn(e, fold, dusk, { depth: 6, w: 2.2, spacing: 3.6, toward: Math.PI / 2 });
  e.back(nape.map((v, i) => (i & 1 ? v - 5.4 : v * 1.03)), C.delft, { w: 2, len: 8, shadow: 0.3 });
  const leaf = (s: number): S.Shape => [...S.curve(S.pts(s * 1.5, 8, s * 10, -14, s * 29, -40, s * 48, -58, s * 66, -68)), ...S.curve(S.pts(s * 80, -55, s * 87, -20, s * 90, 14, s * 87, 53)), ...S.curve(S.pts(s * 85, 56, s * 60, 52, s * 34, 41, s * 12, 27, s * 1.5, 9))];
  for (const s of [1, -1]) {
    const l = leaf(s);
    felt(e, l, cloth, { puff: 11, shadow: 1, weave: Weave.Linen, pitch: 1.5 });
    turn(e, l, dusk, { depth: 12, w: 2.4, spacing: 3.8 });
    e.blanket(S.offset(l, -0.6), C.delft, { w: 2, spacing: 10.2, depth: 6, shadow: 0.3 });
  }
  for (const y of [40, 66]) e.button(-1, y, 5.4, 0xe9dcc4, 4, 0.5 + y, C.delft, { shadow: 1 });
  // where it is now: only just beginning
  hatch(e, S.blob(S.pts(-66, 8, -50, 14, -30, 6, -20, 20, -34, 34, -54, 34, -70, 24), 5), (_x, _y, r) => mix(cloth, green, 0.4 + r * 0.4), 0.5, 3, { w: 1.9, len: 9, shadow: 0 });
  put(e, { x: -45, y: -9, rot: 0.13, s: 0.84 }, () => brooch(e, { worn: true }));
  // and where it was the time before
  const old = S.blob(S.pts(25, -26, 40, -45, 62, -44, 77, -22, 79, 6, 68, 32, 50, 38, 31, 28, 21, 8), 5);
  e.fabric(old, { color: mix(cloth, green, 0.24), weave: Weave.Linen, pitch: 1.5, puff: 0, shadow: 0 });
  hatch(e, old, (_x, _y, r) => mix(cloth, green, 0.16 + r * 0.24), 0.5, 7, { w: 2.1, len: 12, shadow: 0 });
  e.run(old, mix(cloth, green, 0.55), { w: 1.7, len: 5, gap: 3.4, closed: true, shadow: 0 });
  const n0 = e.n, F = STITCH_FLOATS;
  put(e, { x: 48, y: -8, rot: -0.12, s: 0.78 }, () => brooch(e));
  for (let i = n0; i < e.n; i++) {
    const k = i * F, r = hash1(i * 7 + 3);
    if (e.data[k + 5] === Kind.Bead) e.data[k + 5] = Kind.Knot;
    e.data[k + 8] = mix(0x4f8a6c, 0x9cc0a2, r * r);
    e.data[k + 9] = 0.1;
    e.data[k + 10] = 0;
  }
};

/** Compare the old one, which was in B flat. */
const electric: Recipe = (e) => put(e, { x: -2, s: 0.985 }, () => {
  const cream: Rgb = 0xe6d6b2, brown: Rgb = 0x6b4032, X = -16, tone = rounded(cream, 1.1), dark = rounded(brown, 1.1), half = (y: number): number => lerp(39, 48, clamp01((y + 26) / 98));
  seat(e, -8, 80, 126, 0x5b5468, { h: 8, n: 4 });
  // the flex, and what is on the end of it
  const flex = S.curve(S.pts(30, 80, 52, 87, 76, 83, 85, 66, 80, 48, 80, 34), 10);
  ink(e, flex.map((v, i) => v + (i & 1 ? 1.4 : 1)), 0x5b5468, { w: 3, even: 1, shadow: 0, len: 12 });
  e.back(flex, dyed(0xcfc7ba), { w: 4.2, len: 8, shadow: 0.4, gloss: 0.6 });
  put(e, { x: 79, y: 24, rot: 0.06 }, () => {
    const p = S.blob(S.pts(-12, 10, -13, -8, 0, -11, 13, -8, 12, 10, 0, 13), 4);
    for (const [x, h] of [[-7.4, 9], [7.4, 9], [0, 12]] as const) tube(e, S.rect(x - 1.8, -8 - h, 3.6, h), metal('brass'), { w: 1.7, shadow: 0.6 });
    felt(e, p, 0xf1e8d6, { puff: 7, shadow: 1 });
    turn(e, p, 0xb6ab9d, { depth: 7, w: 1.9 });
    e.knot(0, 2, 2.6, C.pewter, { gloss: 1 });
  });
  // handle
  const grip = S.curve(S.pts(20, -21, 42, -26, 57, -17, 60, 8, 57, 36, 46, 52, 24, 54), 10);
  felt(e, band(grip, 14, 6), brown, { puff: 6, shadow: 1 });
  e.satinPath(grip, 14, (x, y, r) => shade(brown, 0.07 - (y + 20) * 0.0012 - (x - 40) * 0.001 + (r - 0.5) * 0.05), { w: 2.4, slant: 0.05, gloss: 0.9, shadow: 0.2 });
  ink(e, S.curve(S.pts(24, -24, 42, -29, 56, -21, 60, -4)), shade(brown, 0.24), { w: 2, even: 0.3, gloss: 1, shadow: 0 });
  // body: a jug, in beige, which was the coming thing
  const L: S.Shape = [], R: S.Shape = [];
  for (let y = -26; y <= 72; y += 7) { if (y > 0) L.push(X - half(y), y); R.unshift(X + half(y), y); }
  const body = [X - 60, -36, X - 40, -32, X, -30, X + half(-26), -30, ...R.slice().reverse().reduce<S.Shape>((a, _v, i, h) => (i & 1 ? a : [...a, h[i + 1]!, h[i]!]), []), ...S.arc(X, 72, half(72), 7, 0, Math.PI, 14), ...L.slice().reverse().reduce<S.Shape>((a, _v, i, h) => (i & 1 ? a : [...a, h[i + 1]!, h[i]!]), [])];
  felt(e, body, cream, { puff: 18, lift: 0.95, shadow: 1 });
  e.satin(body, (x, y, r) => shade(tone(clamp01(0.5 + (x - X) / (2.06 * half(y)) + (r - 0.5) * 0.05)), (r - 0.5) * 0.02), 1.571, { w: 2.7, len: 74, gloss: 0.8, shadow: 0.1 });
  ink(e, body, shade(cream, -0.27), { closed: true, w: 2.1, even: 0.3, len: 9 });
  const foot = [...S.arc(X, 72, 50, 7.4, Math.PI, 0, 14), ...S.arc(X, 80, 51, 7.4, 0, Math.PI, 14)];
  tube(e, foot, dark, { w: 2.5, shadow: 0.8 });
  // how much is in it
  const g = S.rect(X - 36, -8, 9, 62, 4);
  e.satin(g, (_x, y, r) => (y > 14 ? mix(0x86aeb8, 0xb8d0d2, r) : shade(0xf6f0df, -r * 0.04)), 0, { w: 2.2, shadow: 0, gloss: 1 });
  ink(e, g, shade(cream, -0.26), { closed: true, w: 2, even: 0.8 });
  for (let i = 0; i < 4; i++) e.line(X - 24, 4 + i * 13, X - 18.6, 4 + i * 13, shade(cream, -0.3), { w: 1.8, shadow: 0 });
  // three ears of wheat. Everything had three ears of wheat
  for (const [x, y, a, k] of [[X + 9, 14, -0.24, 0.86], [X + 24, 18, 0.32, 0.82], [X + 16, 4, 0.03, 1]] as const) {
    const u = (d: number): readonly [number, number] => [x + Math.sin(a) * -d, y + Math.cos(a) * d];
    ink(e, S.curve(S.pts(...u(6), ...u(28), X + 15, 60)), C.biscuit, { w: 2.1, even: 0.9 });
    for (let j = 4; j >= 0; j--) for (const s of [-1, 1]) { const [px, py] = u(12 - j * 6.4 * k + 6), b = a - Math.PI / 2 + s * 0.55; e.satin(S.leaf(px, py, 12 * k, 5.4, b, 0.45), dyed(j % 2 ? C.honey : 0xc9822f, 0.08), b, { w: 2, shadow: 0.3 }); }
    const [tx, ty] = u(-16 * k); for (const s of [-0.3, 0, 0.3]) e.line(tx, ty, tx + Math.sin(a + s) * 11, ty - Math.cos(a + s) * 11, C.biscuit, { w: 1.4, shadow: 0 });
  }
  // lid
  const lid = [...S.curve(S.pts(X - 42, -30, X - 36, -39, X, -41, X + 34, -39, X + 40, -30)), X, -28];
  felt(e, lid, brown, { puff: 5, shadow: 1 });
  tube(e, lid, dark, { w: 2.3, shadow: 0.1 });
  // steam, ruled as it always was, and nothing written on it
  for (let i = 0; i < 5; i++) {
    const y = -88 + i * 8.4, p = S.curve(S.pts(-72 + i * 1.4, -34 + i * 0.4, -82 + i * 3, -44 + i, -80 + i * 5, y + 22 - i * 2.4, -56 + i * 4, y + 3, -26, y - 1, 10, y + 1.6, 50, y - 0.6, 90 - (i % 2) * 5, y + 1), 10);
    ink(e, p.map((v, j) => v + (j & 1 ? 1.4 : 0.6)), 0x8f8a9c, { w: 2, even: 0.5, shadow: 0, len: 21 });
    ink(e, p, C.milk, { w: 2.4, even: 0.5, shadow: 0.1, gloss: 0.7, len: 14.6 });
  }
  // the switch, which has just gone up
  put(e, { x: 42, y: -34, rot: -0.2 }, () => { felt(e, S.rect(-8, -4, 17, 9, 3), C.madder, { puff: 4, shadow: 1 }); e.satin(S.rect(-8, -4, 17, 9, 3), dyed(shade(C.madder, 0.05)), 0, { w: 2, gloss: 1, shadow: 0 }); });
  for (const [a, r0, r1] of [[-0.95, 14, 21], [-0.42, 14, 23], [0.08, 15, 23]] as const) e.line(43 + Math.cos(a) * r0, -34 + Math.sin(a) * r0, 43 + Math.cos(a) * r1, -34 + Math.sin(a) * r1, C.ink, { w: 2.6, shadow: 0.1 });
  // one note. It has no pitch
  const ny = -88 + 2 * 8.4, nx = 12;
  for (const s of [-1, 1]) e.line(nx - 6, ny - 5.4 * s, nx + 6, ny + 5.4 * s, C.ink, { w: 3.1, shadow: 0.2 });
  e.back(S.pts(nx + 6, ny - 4, nx + 6.6, ny + 26), C.ink, { w: 2.4, len: 8 });
});

/** Here, fair. The other place, wet. A railway runs between them. */
const weather: Recipe = (e) => {
  const sea: Rgb = 0x8fb4bf, land: Rgb = 0xc3c78d, track: Rgb = 0x4a4350;
  put(e, { x: -1, y: 8, rot: -0.03 }, () => {
    paper(e, 178, 150, { c: 0xf1e7cf, shadow: 1.1, puff: 3 });
    e.fabric(S.rect(-84, -70, 168, 140), { color: sea, weave: Weave.Felt, puff: 1, shadow: 0, pitch: 1.2 });
    // the coast, with a harbour in it
    const coast = S.curve(S.pts(-34, -70, -42, -52, -26, -40, -34, -20, -54, -8, -46, 8, -66, 18, -72, 32, -56, 40, -48, 31, -41, 44, -54, 56, -48, 70), 6), shore = [...coast, 84, 70, 84, -70];
    e.fabric(shore, { color: land, weave: Weave.Felt, pitch: 1.1, puff: 4, lift: 0.9, shadow: 0.6 });
    // land, laid the way the ground runs; darker towards the hills
    hatch(e, S.offset(shore, -3), (x, y, r) => shade(land, r < 0.5 ? -0.05 - 0.0005 * (x + y) : 0.045), -0.32, 6.4, { w: 1.6, len: 19 });
    ink(e, coast, 0x64784a, { w: 3, even: 0.95, len: 7 });
    for (const [d, c, w] of [[5.4, C.cream, 2.2], [12, 0xb9d3d4, 1.9]] as const) e.run(coast.map((v, i) => (i & 1 ? v : v - d)), c, { w, len: 7.4, gap: 4, shadow: 0 });
    // hills, between
    for (const [x, y, k] of [[-16, -2, 1], [-2, 6, 1.2], [6, 44, 1.15], [-12, 52, 0.95], [-22, -46, 1], [72, 56, 1]] as const) { ink(e, S.curve(S.pts(x - 9 * k, y + 6 * k, x - 3 * k, y - 5 * k, x + 2 * k, y - 5 * k, x + 9 * k, y + 6 * k)), 0x71874e, { w: 2.5, even: 0.6, shadow: 0 }); for (const g of [0, 3]) e.line(x + 2 + g, y - 2 + g, x + 4.4 + g * 1.2, y + 4 + g * 0.5, 0x8c9e60, { w: 1.6, shadow: 0 }); }
    // a map that has been folded and unfolded
    for (const x of [-28, 28]) { e.back(S.pts(x, -73, x + 0.6, 73), 0xeef0dc, { w: 1.5, len: 12, shadow: 0 }); e.back(S.pts(x + 1.8, -73, x + 2.4, 73), 0x7f9282, { w: 1.4, len: 12, shadow: 0 }); }
  });
  // here: one harbour, and the sun has got his hat on
  const sx = -63, sy = -24, disc = S.ellipse(sx, sy, 14, 14, 0, 26);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.2; e.satin(S.leaf(sx + Math.cos(a) * 14, sy + Math.sin(a) * 14, i % 2 ? 11.6 : 14, 8, a, 0.15), dyed(C.honey, 0.08), a, { w: 2.1, shadow: 0.7, gloss: 0.7 }); }
  felt(e, disc, 0xe9b44c, { puff: 8, shadow: 0.9 });
  e.satin(disc, (x, y, r) => shade(0xeebf5c, 0.06 - (x - sx + y - sy) * 0.005 + (r - 0.5) * 0.05), 0.6, { w: 2.3, gloss: 0.8, shadow: 0.1 });
  // there: a town, with its lights on at half past three
  for (const [x, y, w, h, c] of [[36, 47, 14, 15, 0xe6d3ae], [66, 48, 15, 13, 0xe9d9ba], [51, 53, 17, 19, 0xf0e2c4]] as const) {
    const wall = S.rect(x - w / 2, y - h, w, h), roof = S.pts(x - w / 2 - 2.6, y - h + 1, x, y - h - 10, x + w / 2 + 2.6, y - h + 1);
    felt(e, wall, c, { puff: 3, shadow: 1 });
    e.satin(wall, dyed(c, 0.05), 1.571, { w: 2.1, shadow: 0.1 });
    felt(e, roof, 0x7b5a68, { puff: 3, shadow: 0.9 });
    e.satin(roof, (px, _y, r) => shade(0x86606e, (px < x ? 0.05 : -0.05) + (r - 0.5) * 0.05), 0, { w: 2, shadow: 0.1 });
    e.line(x - 0.6, y - h * 0.58, x - 0.6, y - h * 0.18, C.honey, { w: 4.4, gloss: 0.8, shadow: 0.2 });
  }
  // the line: forty minutes to the junction, and then most of a day
  const line = S.curve(S.pts(-50, 41, -32, 60, -4, 64, 14, 52, 26, 46, 40, 50), 9);
  ink(e, line, track, { w: 4.2, even: 1, len: 8, shadow: 0.5 });
  e.run(line, C.cream, { w: 2, len: 5, gap: 4.6, shadow: 0 });
  // and what is over it
  for (const [x, y, k] of [[10, -14, 1], [28, -8, 1.08], [47, -14, 1], [66, -8, 1.05], [82, -13, 0.9], [18, 9, 0.95], [74, 14, 1]] as const) {
    const d = S.blob(S.pts(x + 4, y - 9 * k, x + 4.6 * k, y + 1.4, x + 0.4, y + 7 * k, x - 5 * k, y + 3.6, x - 3.4 * k, y - 3), 5);
    e.satin(d, (px, py, r) => shade(C.delft, 0.09 - (px - x + py - y) * 0.01 + (r - 0.5) * 0.05), 1.3, { w: 2.1, gloss: 1, shadow: 0.9 });
  }
  const lumps = [[3, -44, 17], [22, -58, 22], [48, -65, 24], [72, -52, 19], [36, -42, 20], [58, -40, 17]] as const;
  const cloud = S.blob(S.pts(-14, -36, -14, -52, -2, -62, 4, -76, 22, -82, 34, -90, 56, -90, 70, -78, 72, -72, 87, -66, 91, -50, 83, -34, 62, -26, 30, -24, 4, -26), 6);
  felt(e, cloud, 0x9aa1b1, { puff: 22, lift: 1.1, shadow: 1.2 });
  const near = (x: number, y: number): readonly [number, number, number] => { let b: readonly [number, number, number] = lumps[0], d = 1e9; for (const l of lumps) { const q = Math.hypot(x - l[0], y - l[1]) / l[2]; if (q < d) { d = q; b = l; } } return b; };
  pelt(e, S.offset(cloud, -0.6), (x, y, r) => { const [cx, cy, R] = near(x, y), t = clamp01(0.52 - ((x - cx) * 0.45 + (y - cy) * 0.85) / (R * 2) - (y + 52) * 0.007 + (r - 0.5) * 0.2); return t > 0.62 ? mix(0xaab0be, 0xf0eade, clamp01((t - 0.62) / 0.3)) : mix(0x575d74, 0xaab0be, t / 0.62); }, (x, y) => { const [cx, cy] = near(x, y); return Math.atan2(y - cy, x - cx) + 1.571; }, { w: 3.5, len: 11.5, lie: -0.9, jitter: 0.3 });
  // a pin at each end of it
  put(e, { x: -50, y: 41, rot: -1.75 }, () => pin(e, 24, 0x7a4366));
  put(e, { x: 40, y: 50, rot: -1.2 }, () => pin(e, 0.1, 0x7a4366));
};
/** Four of its predecessors are doing for drainage. */
const key: Recipe = (e) => {
  const stone: Rgb = 0xaea79c, brass = metal('brass'), rust: Rgb = 0x5a3a26;
  // a step that has been stepped on
  const slab = [...S.curve(S.pts(-90, 55, -50, 58, 0, 61, 50, 58, 90, 54)), ...S.curve(S.pts(91, 74, 40, 79, 0, 80, -50, 79, -91, 74))], face = [-91, 70, 91, 70, 88, 90, -88, 91];
  felt(e, face, shade(stone, -0.16), { puff: 3, shadow: 1 });
  hatch(e, face, shade(stone, -0.23), 0, 4.4, { w: 2, len: 16 });
  felt(e, slab, stone, { puff: 4, shadow: 0.3 });
  hatch(e, slab, (_x, _y, r) => shade(stone, r < 0.5 ? -0.07 : 0.07), 0.02, 4.6, { w: 2, len: 19 });
  // the key, going under
  const ky = 60, outline = (p: S.Shape): void => ink(e, p, rust, { closed: true, w: 2.2, even: 0.6 });
  const shaft = S.pts(-40, ky - 4, 34, ky - 5, 34, ky + 3.6, -40, ky + 4), bit = S.pts(-40, ky, -21, ky, -21, ky + 20, -26, ky + 20, -26, ky + 12, -30, ky + 12, -30, ky + 21, -36, ky + 21, -36, ky + 14, -40, ky + 14);
  felt(e, bit, 0xa87432, { puff: 3, shadow: 1 });
  e.satin(bit, (x, y, r) => brass(clamp01(0.3 + (y - ky) / 40 + (r - 0.5) * 0.2)), 0, { w: 2, gloss: 1, shadow: 0.2 });
  outline(bit);
  tube(e, shaft, brass, { axis: 0, w: 2, shadow: 1 });
  for (const x of [28, 35]) e.satinPath(S.pts(x, ky - 8, x, ky + 7), 5, (_x, y, r) => brass(clamp01(0.5 + (y - ky) / 16 + (r - 0.5) * 0.1)), { w: 1.9, slant: 0, gloss: 1, shadow: 0.8 });
  const bow = S.ellipse(55, ky - 1, 15.6, 13, 0, 36);
  e.satinPath(bow, 9, (x, y, r) => brass(clamp01(0.46 + (x - 55 + (y - ky) * 1.2) / 60 + (r - 0.5) * 0.16)), { closed: true, w: 2.1, gloss: 1, shadow: 1, slant: 0.1 });
  ink(e, S.offset(bow, 4.4), rust, { closed: true, w: 1.9, even: 0.4 });
  // a pot, not sitting quite straight
  put(e, { x: -2, y: 53, rot: -0.085 }, () => pot(e, 82, 74));
  // something that does not mind being moved
  const pink: Rgb = C.rose, stalk = (x0: number, y0: number, x1: number, y1: number): void => ink(e, S.curve(S.pts(x0, y0, (x0 + x1) / 2 + (x1 - x0) * 0.2, (y0 + y1) / 2, x1, y1)), 0x7d8f55, { w: 3, even: 0.8 });
  const px = -4;
  for (const [x, y] of [[-46, -42], [-20, -62], [30, -48], [4, -34], [-26, -32]] as const) stalk(px, -18, x, y);
  stalk(px - 2, -20, -10, -78);
  stalk(px + 4, -20, 40, -72);
  /** A geranium leaf: round, crimped, and with a darker ring that no other leaf has. */
  const pad = (x: number, y: number, r: number, a: number, c: Rgb): void => {
    const p: S.Shape = [];
    for (let i = 0; i < 30; i++) { const t = (i / 30) * Math.PI * 2, d = r * (1 + 0.07 * Math.cos(t * 7) - 0.34 * Math.exp(-(((t - Math.PI) / 0.3) ** 2))); p.push(x + Math.cos(t + a) * d, y + Math.sin(t + a) * d * 0.86); }
    felt(e, p, c, { puff: 7, shadow: 1 });
    for (const q of edge(p, 3.3)) { const dx = x - q.x, dy = y - q.y; e.line(q.x, q.y, q.x + dx * 0.5, q.y + dy * 0.5, shade(c, 0.09 - (q.x - x + q.y - y) * 0.003 + (e.rnd() - 0.5) * 0.05), { w: 2.4, shadow: 0.1 }); }
    e.back(S.ellipse(x, y, r * 0.5, r * 0.42, a, 16), shade(c, -0.17), { closed: true, w: 3, len: 4.4, shadow: 0 });
  };
  pad(-46, -42, 17, 0.6, 0x6d8f4c);
  pad(33, -44, 17, 2.6, 0x5d8046);
  pad(-22, -28, 16, 1, 0x7da055);
  pad(12, -34, 18, 1.9, 0x6d8f4c);
  for (const [cx, cy, n] of [[-10, -72, 6], [42, -73, 5]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.4, d = i === 0 && n === 6 ? 0 : 9.4; e.flower(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, 8.4, (_x, _y, r) => shade(pink, 0.05 + (r - 0.5) * 0.1), C.cream, 5, { w: 2.2, shadow: 0.5 }); }
  // and what is left of the other four
  const bits = S.pts(-17, -13, -8, -10.4, 0, -9.6, 8, -10.4, 17, -13.4, 16, -5, 18, 2, 9, 5, 6, 14, -3, 8, -9, 13, -12, 3, -18, -1), lip = S.pts(-18, -14, -8.6, -11, 0, -10, 8.6, -11, 18, -14.4, 16.8, -5.4, 8, -2.4, 0, -1.4, -8, -2.4, -16.8, -5), chip = S.pts(16, -5, 18, 2, 9, 5, 6, 14, -3, 8, -9, 13, -12, 3, -18, -1);
  for (const [x, y, a, c] of [[71, 74, 0.34, 0xb0603e], [-70, 55, -0.5, 0x93492f], [-72, 74, 0.1, 0xc98a5f], [-54, 70, 0.52, 0xb96a47]] as const) put(e, { x, y, rot: a, s: 0.92 }, () => {
    felt(e, bits.map((v, i) => v + (i & 1 ? 2.4 : 1.8)), shade(c, -0.18), { puff: 2, shadow: 1 });
    felt(e, bits, c, { puff: 5, shadow: 0.2 });
    e.satin(bits, (px, _y, r) => shade(c, 0.06 - (px + 6) * 0.007 + (r - 0.5) * 0.05), 1.571, { w: 2.4, shadow: 0.1, gloss: 0.3 });
    felt(e, lip, c, { puff: 4, shadow: 1 });
    e.satin(lip, (px, _y, r) => shade(c, 0.1 - (px + 6) * 0.008 + (r - 0.5) * 0.04), 1.571, { w: 2.3, shadow: 0.1, gloss: 0.3 });
    // where it broke
    e.back(chip, 0xe6b48c, { w: 2.6, len: 5, shadow: 0.2, gloss: 0.1 });
  });
};

/** For the cat. */
const landing: Recipe = (e) => {
  const X = -16, brass = metal('brass'), shadeC: Rgb = 0xe8b96a, trim: Rgb = 0x8c5a72, runner: Rgb = 0x5f6f58, tread: Rgb = 0xb98458, black: Rgb = 0x2b2126;
  // the top stair, with its strip of carpet and its rod
  felt(e, S.pts(-86, 74, 88, 72, 88, 88, -86, 90), 0xe9dfc9, { puff: 3, shadow: 1 });
  wood(e, S.pts(-91, 63, 91, 60, 91, 72, -91, 75), tread, { gap: 4.6 });
  const strip = S.pts(-64, 61.4, 68, 59.4, 68, 73, 66, 87.6, -62, 89.2, -64, 75.6);
  felt(e, strip, runner, { puff: 5, shadow: 1 });
  e.satin(strip, (x, y, r) => shade(Math.abs(Math.abs(x - 2) - 56) < 5 ? 0xc9a76a : runner, (y > 74 ? -0.07 : 0.03) + (r - 0.5) * 0.07), 1.571, { w: 2.8, len: 40, shadow: 0.1, gloss: 0.2 });
  tube(e, S.rect(-72, 77.6, 148, 4.6), brass, { axis: 0, w: 1.9, len: 60, shadow: 1 });
  // light, all the way down
  for (let i = 0; i < 9; i++) {
    const a = lerp(0.5, 2.5, i / 8), c = Math.cos(a), sn = Math.sin(a), far = Math.min(i > 5 ? 74 : 92, 84 / Math.max(0.5, sn));
    for (let r = 17 + (i % 2) * 5; r < far; r += 15) e.line(X + c * r * 1.12, -30 + sn * r, X + c * Math.min(far, r + 9.4) * 1.12, -30 + sn * Math.min(far, r + 9.4), i % 2 ? C.butter : C.honey, { w: 3 - r * 0.008, shadow: 0.35, gloss: 0.6 });
  }
  // the shade, off the good lamp before last
  e.satinPath(S.pts(X, -90, X, -80), 3.4, 0x6a5a50, { w: 1.8, shadow: 0.8 });
  tube(e, S.rect(X - 6, -83, 12, 8), brass, { w: 1.9, shadow: 0.8 });
  e.satin(S.ellipse(X, -30, 13, 10, 0, 20), (_x, y, r) => mix(0xfdf3cf, 0xf6d98e, clamp01((y + 36) / 16 + r * 0.2)), 1.571, { w: 2.2, gloss: 0.6, shadow: 0.2 });
  const cone = [...S.arc(X, -76, 25, 4, Math.PI, Math.PI * 2, 10), ...S.curve(S.pts(X + 25, -76, X + 37, -52, X + 60, -34)), ...S.arc(X, -34, 60, 7.4, 0, Math.PI, 20), ...S.curve(S.pts(X - 60, -34, X - 37, -52, X - 25, -76))], wide = (y: number): number => lerp(25, 60, clamp01((y + 76) / 42) ** 1.25);
  felt(e, cone, shadeC, { puff: 12, shadow: 1 });
  // pleats, brightest in the middle, where the bulb is
  const pl = 15;
  for (let i = 0; i <= 62; i++) {
    const u = (i / 62) * 2 - 1, f = Math.abs((((u + 1) * pl) / 2) % 1 - 0.5) * 2, d = Math.sqrt(Math.max(0, 1 - u * u)), top = -76 + 4 * d * -0.6, bot = -34 + 7.4 * d, glow = Math.exp(-((u / 0.6) ** 2)), col = shade(mix(0xc98a45, 0xf8dd97, 0.2 + 0.75 * glow), -0.09 * f + (e.rnd() - 0.5) * 0.03), my = -55 + d * 1.5 + (e.rnd() - 0.5) * 17;
    e.line(X + u * 25, top, X + u * wide(my), my, col, { w: 2.2, shadow: 0.1, gloss: 0.5 }).line(X + u * wide(my), my, X + u * 60, bot, shade(col, 0.02), { w: 2.7, shadow: 0.1, gloss: 0.5 });
  }
  e.satinPath(S.arc(X, -76, 25, 4, 0.05, Math.PI - 0.05, 12), 4.4, dyed(trim, 0.08), { w: 2, slant: 0, shadow: 0.7 });
  e.satinPath(S.arc(X, -34, 60, 7.4, 0.02, Math.PI - 0.02, 26), 5, dyed(trim, 0.08), { w: 2.1, slant: 0, shadow: 0.8 });
  for (let i = 0; i < 15; i++) { const a = lerp(0.06, Math.PI - 0.06, i / 14), x = X + Math.cos(a) * 60, y = -34 + Math.sin(a) * 7.4 + 2; e.line(x, y, x, y + 5, trim, { w: 1.6, shadow: 0.3 }); e.knot(x, y + 7, 2.8, shade(trim, 0.1), { shadow: 0.7 }); }
  // the cat, trying to get some sleep
  const body = S.blob(S.pts(-22, 26, 0, 10, 28, 3, 54, 10, 71, 30, 74, 50, 64, 63, 30, 66, -10, 66, -30, 60, -34, 42), 6), coat = tabby(18, -74, { stripe: 15, fade: 150, tone: (x, y) => 0.05 - 0.0016 * Math.max(0, x - 10) - 0.0014 * Math.max(0, y - 20) - 0.13 * Math.exp(-(((x + 10) / 20) ** 2)) });
  felt(e, body, 0x8a6b4d, { puff: 30, lift: 1, shadow: 1 });
  const head = S.blob(S.pts(0, -21, -12, -21, -24, -12, -28, 2, -22, 15, -11, 21, 1, 21, 13, 18, 23, 11, 28, 0, 24, -13, 13, -21), 5), HX = -36, HY = 44;
  pelt(e, S.offset(body, -2), coat.c, coat.dir, { w: 3.7, len: 14.6, lie: 1.57, but: S.xf(S.offset(head, -4), { x: HX, y: HY }) });
  ink(e, S.curve(S.pts(28, 60, 24, 42, 34, 26, 52, 22)), TABBY.dark, { w: 2.8, even: 0.3, shadow: 0.1 });
  const tail = S.curve(S.pts(72, 42, 76, 58, 62, 68, 34, 68, 12, 65), 10);
  e.satinPath(tail, (t) => 13 - 3 * t, (x, _y, r) => { const d = (74 - x) / 8 + (r - 0.5) * 0.3; return d > 6.8 || Math.abs(d % 2) < 0.8 ? shade(TABBY.dark, r * 0.06) : mix(TABBY.mid, TABBY.light, r); }, { w: 2.7, slant: 0.9, jitter: 0.8, shadow: 0.7 });
  put(e, { x: HX, y: HY, rot: -0.1 }, () => {
    for (const s of [-1, 1]) {
      const o = S.blob(S.pts(s * 26, -8, s * 28, -24, s * 25, -37, s * 15, -28, s * 6, -18, s * 16, -9), 5), i = S.blob(S.pts(s * 23, -14, s * 24, -24, s * 22.6, -30, s * 17, -25, s * 12, -18), 5);
      felt(e, o, 0x74563f, { puff: 5, shadow: 1 });
      pelt(e, o, (_x, _y, r) => mix(TABBY.dark, TABBY.mid, 0.2 + r * 0.8), () => -1.4 - s * 0.3, { w: 2.5, len: 8, lie: -1.5, but: i });
      e.satin(i, (_x, y, r) => shade(TABBY.ear, 0.03 + (y + 24) * 0.004 + (r - 0.5) * 0.06), -1.3 - s * 0.4, { w: 1.9, shadow: 0.1 });
    }
    felt(e, head, 0x8a6b4d, { puff: 17, lift: 1, shadow: 1 });
    pelt(e, S.offset(head, -1.5), (x, y, r) => {
      const n = r - 0.5, ax = Math.abs(x), pale = Math.min(Math.hypot(x / 13, (y - 11) / 9), Math.hypot(x / (2.6 + clamp01((y + 12) / 16) * 5), Math.max(0, -(y + 12)) / 3 + 0.01));
      if (pale + n * 0.25 < 1) return shade(TABBY.cream, -0.05 * r);
      const brow = y < -5 && (Math.abs(ax - 6) < 2 || Math.abs(ax - 14) < 2);
      return shade(brow ? mix(TABBY.dark, TABBY.mid, r * 0.35) : mix(TABBY.mid, TABBY.light, 0.3 + r * 0.7), 0.03 - 0.0022 * Math.max(0, y));
    }, (x, y) => Math.atan2(y - 5, x * 1.2), { w: 2.9, len: 9, lie: -1.57 });
    e.satin(S.blob(S.pts(-4, 8, 0, 7, 4, 8, 2.8, 11.4, 0, 13, -2.8, 11.4), 4), dyed(TABBY.nose), 0, { w: 1.7, gloss: 1, shadow: 0.4 });
    for (const s of [-1, 1]) ink(e, S.curve(S.pts(0, 13, s * 1, 15.6, s * 4, 18, s * 8, 16.6)), black, { w: 2, even: 0.6 });
    for (const s of [-1, 1]) for (const [y0, y1, l] of [[13, 13, 21], [15.6, 19, 21]] as const) ink(e, S.curve(S.pts(s * 9, y0, s * (9 + l * 0.5), (y0 + y1) / 2 - 1, s * (9 + l), y1)), C.milk, { w: 1.6, even: 0.4, gloss: 0.9, len: 9 });
  });
  // she has asked them about the light. Both arms where they are needed
  for (const g of [-1, 1]) {
    const x = HX + 1, arm = S.curve(S.pts(x + g * 25, 68, x + g * 25.6, 56, x + g * 21, 46, x + g * 14.6, 40), 8);
    felt(e, band(arm, (t) => 16 - 1.6 * t), 0x4a372b, { puff: 6, shadow: 1 });
    e.satinPath(arm, (t) => 12.4 - t, (_x, y, r) => (Math.abs(y - 61) < 2.2 || Math.abs(y - 51.6) < 2 ? shade(TABBY.dark, r * 0.08) : mix(TABBY.light, TABBY.cream, r * 0.35)), { w: 2.6, slant: 0.2, jitter: 0.4, shadow: 0.2 });
    put(e, { x: x + g * 11.6, y: 38, rot: g * -0.82 }, () => {
      // a mitt, longer than it is wide, and the toes only where it ends
      const p = S.blob(S.pts(-7, 9, -7.8, -2, -7, -9, -3.6, -12.4, 0, -10.8, 3.6, -12.4, 7, -9, 7.8, -2, 7, 9, 0, 12), 5);
      felt(e, S.offset(p, 1.7), 0x4a372b, { puff: 5, shadow: 1 });
      felt(e, p, 0xe6d8bd, { puff: 9, lift: 1, shadow: 0.4 });
      pelt(e, S.offset(p, -0.4), (_px, py, r) => mix(shade(TABBY.cream, -0.03 - r * 0.05), TABBY.light, clamp01((py - 2) / 9 + (r - 0.5) * 0.5)), () => -1.571, { w: 2.7, len: 8.4, lie: -1.571 });
      e.line(0, -11.6, 0, -7.4, 0x5d4634, { w: 1.8, shadow: 0 });
    });
  }
};

/** She was there first. */
const waiting: Recipe = (e) => put(e, { x: -0.6, y: -1.4, s: 0.985 }, () => {
  const wool: Rgb = 0xf1ede4, dusk: Rgb = 0xbdb9c9, by = -14;
  seat(e, 16, 82, 120, 0x5b5468, { h: 7, n: 3 });
  // the basket, and the sheets, which can wait
  const heap = S.blob(S.pts(-44, 44, -40, 28, -20, 18, 4, 22, 22, 11, 46, 14, 66, 26, 76, 46, 40, 52, -10, 54), 6);
  felt(e, heap, wool, { puff: 16, lift: 0.95, shadow: 0.9, weave: Weave.Linen, pitch: 1.6 });
  turn(e, heap, dusk, { depth: 13, w: 2.5, spacing: 3 });
  for (const p of [S.pts(-34, 42, -26, 30, -10, 25, 6, 30), S.pts(-6, 46, 6, 32, 24, 24, 44, 26), S.pts(28, 44, 40, 32, 56, 30, 66, 38), S.pts(16, 20, 26, 17, 38, 18)]) { ink(e, S.curve(p).map((v, i) => v + (i & 1 ? 2.4 : 0.8)), dusk, { w: 3.6, even: 0.3, shadow: 0 }); ink(e, S.curve(p), 0xfffdf6, { w: 2.2, even: 0.3, shadow: 0.1 }); }
  for (const k of [0, 5]) e.back(S.curve(S.pts(-38, 34 + k, -24, 24 + k, -8, 21.6 + k, 6, 27 + k)), C.delft, { w: 2, len: 6, shadow: 0 });
  const basket = [...S.arc(16, 46, 66, 8, Math.PI, 0, 18).map((v, i) => (i & 1 ? 46 + (46 - v) * 0.7 : v)), ...S.curve(S.pts(82, 46, 78, 68, 72, 86)), ...S.curve(S.pts(-40, 87, -46, 68, -50, 46))];
  wicker(e, basket, 0xc79559, { every: 11, row: 5 });
  twine(e, S.curve(S.pts(-50, 45.6, -20, 52, 16, 53.6, 50, 52.4, 80, 47)), 5, 0xb98448);
  // a corner of it, hanging out and dripping
  const lap = S.blob(S.pts(38, 42, 62, 40, 74, 47, 71, 62, 63, 76, 54, 66, 42, 62, 36, 52), 5);
  felt(e, lap, wool, { puff: 9, shadow: 1, weave: Weave.Linen, pitch: 1.6 });
  turn(e, lap, dusk, { depth: 11, w: 2.4, spacing: 2.8 });
  for (const p of [S.pts(48, 46, 52, 56, 60, 68), S.pts(62, 44, 64, 54, 64, 66)]) ink(e, S.curve(p), dusk, { w: 2.8, even: 0.3, shadow: 0 });
  for (const k of [0, 4.6]) e.back(S.pts(40 + k * 0.6, 59 - k, 53 + k * 0.3, 63 - k, 62, 72.6 - k * 1.4, 69 - k * 0.5, 61 - k, 72 - k * 0.6, 50), C.delft, { w: 1.9, len: 5, shadow: 0 });
  for (const [x, y] of [[63.6, 81], [64.4, 88]] as const) e.satin(S.leaf(x, y - 4, 8, 5, 1.571, 0.7), dyed(0x6f9dbd, 0.1), 1.571, { w: 1.8, gloss: 1, shadow: 0.7 });
  // the line, and the pegs that were put out ready
  const at = (x: number): number => by + 5 * (1 - (x / 92) ** 2) - x * 0.03, line: S.Shape = [];
  for (let x = -91; x <= 91; x += 7) line.push(x, at(x));
  twine(e, line, 2.8, 0xe4d8bb);
  for (const [x, a] of [[40, 0.08], [57, -0.06], [73, 0.12], [-80, -0.05]] as const) put(e, { x, y: at(x) + 1, rot: a, s: 1.22 }, () => peg(e));
  // and the reason
  put(e, { x: -10, y: at(-10) - 1, s: 0.83, flip: true, rot: -0.02 }, () => linnet(e, { sing: 0 }));
});

/** The new paper has been hung very carefully round both of them. */
const figures: Recipe = (e) => {
  const lead: Rgb = 0x4f4b4c, paint: Rgb = 0xdf9f3c, wd: Rgb = 0xe8c795, old: Rgb = 0xeed9b0;
  // the paper that was there before: it can only be seen where the new one leaves off
  const wall = [...S.curve(S.pts(-91, -88, -52, -91, -10, -88, 34, -91, 90, -88), 4), ...S.curve(S.pts(91, -86, 89, -50, 92, -8, 88, 24, 90, 47), 4), ...S.curve(S.pts(88, 48, 62, 44, 44, 51, 16, 46, -8, 53, -34, 46, -60, 52, -90, 47), 4), ...S.curve(S.pts(-91, 44, -88, 10, -92, -30, -89, -60), 4)];
  // the hole: scissors, and nobody measuring
  const hole = [...S.curve(S.pts(-64, -57, -36, -62, -4, -58, 28, -64, 70, -58), 5), ...S.curve(S.pts(74, -52, 70, -34, 75, -14, 71, 2), 5), ...S.curve(S.pts(66, 7, 40, 5, 26, 8, 22, 22, 25, 38), 5), ...S.curve(S.pts(18, 43, -10, 38, -36, 44, -64, 39), 5), ...S.curve(S.pts(-69, 34, -64, 10, -71, -14, -66, -40), 5)];
  e.fabric(wall, { color: 0x8fa684, weave: Weave.Felt, pitch: 1.1, puff: 4, lift: 0.7, shadow: 1.1, gloss: 0.12, print: Print.Stripes, color2: 0xb3c2a0, scale: 36 });
  for (let i = 0; i < 11; i++) { const x = -90 + i * 18; if (Math.abs(x) < 88) e.back(S.pts(x, -88, x + 0.4, 46), 0xd9dcb8, { w: 1.3, len: 9, shadow: 0 }); }
  // roses up it, for the whole of the hall
  for (const [x, y, s, k] of [[-80, -76, 1, 0], [-46, -77, 1.06, 1], [-10, -75, 1, 2], [26, -78, 1.06, 0], [62, -75, 1, 1], [84, -48, 0.9, 2], [84, -14, 0.9, 0], [82, 20, 1.05, 1], [58, 26, 1.1, 2], [40, 40, 0.8, 0], [-80, 26, 1, 2], [-81, -8, 1.02, 0], [-82, -42, 0.94, 1]] as const) {
    for (const g of [-1, 1]) e.satin(S.leaf(x + g * 3, y + 3, 11 * s, 5.4, 1.57 - g * (1 + k * 0.1), 0.5), 0x55734f, 1.57 - g, { w: 2.1, shadow: 0.2 });
    e.satin(S.ellipse(x, y, 7.6 * s, 7 * s, 0.4, 16), dyed(0xc97f7a, 0.08), 0.5 + k * 0.4, { w: 2.2, shadow: 0.5 });
    e.stem(S.curve(S.pts(x - 3.6, y + 0.6, x - 1, y - 3.6, x + 3, y - 1, x + 1, y + 3, x - 1.6, y + 1.4)), 0xf0c3b4, { w: 1.7, len: 4, shadow: 0.2 });
  }
  e.fabric(S.offset(hole, 1.4), { color: 0x5f6f56, weave: Weave.Felt, puff: 1, shadow: 0 });
  e.fabric(hole, { color: old, weave: Weave.Linen, pitch: 1.9, puff: 0, shadow: 0, gloss: 0.1 });
  for (const y of [-44, -24, -4]) e.run(S.curve(S.pts(-62, y, 0, y - 2, 66, y + 1)), 0xe0c795, { w: 1.6, len: 3, gap: 9, shadow: 0 });
  // its shadow falls inward, along the top and the left; the rest of the edge has caught the light
  for (const p of edge(hole, 3.2)) { const d = p.nx * 0.6 + p.ny * 0.8; if (d < -0.25) e.line(p.x - p.nx * 0.6, p.y - p.ny * 0.6, p.x - p.nx * 5.4 + 1, p.y - p.ny * 5.4 + 1, 0xc0a879, { w: 2.2, shadow: 0, gloss: 0.1 }); else e.line(p.x + p.nx * 0.6, p.y + p.ny * 0.6, p.x - p.nx * 2.6, p.y - p.ny * 2.6, 0xf7f0dc, { w: 2, shadow: 0.7, gloss: 0.3 }); }
  // what was there first: a bird, in blue crayon, by somebody who had been told. It has been scrubbed at, once
  const wax: Rgb = 0x5f86b0, crayon = (c: Rgb, w: number, ...p: number[]): void => ink(e, S.curve(p, 6), (_x, _y, r) => shade(c, (r - 0.4) * 0.12), { w, even: 0.8, len: 5, shadow: 0, gloss: 0.1 });
  put(e, { x: 6, y: 0.5, rot: -0.02 }, () => {
    crayon(wax, 2.8, -48, 18, -56, 10, -52, 3, -42, 5, -38, 12, -28, 12, -12, 14, -8, 24, -22, 31, -40, 28, -48, 18);
    crayon(wax, 2.6, -12, 16, 0, 11, 9, 6);
    crayon(wax, 2.6, -11, 20, 2, 19, 11, 16);
    crayon(wax, 2.4, -34, 17, -25, 26, -17, 18);
    for (const x of [-34, -21]) { crayon(0xc77a4a, 2.4, x, 30, x - 1, 38); crayon(0xc77a4a, 2, x - 6, 38, x + 5, 37.4); }
    crayon(0xc77a4a, 2.6, -55, 8, -65, 5, -56, 13);
    e.knot(-47, 11, 2, 0x3f5a78, { shadow: 0 });
  });
  // a stub, a good deal larger than life
  const L = 66, h = 15.5;
  put(e, { x: 4, y: 68, rot: -0.09 }, () => {
    seat(e, 10, h + 0.4, 130, 0x4f4a5c, { h: 5, n: 2 });
    const shaft = S.pts(-34, -h, L - 3, -h, L + 2, -h * 0.5, L - 2, 0, L + 3, h * 0.5, L - 2, h, -34, h, -27, h * 0.66, -36, h * 0.33, -29, 0, -36, -h * 0.33, -27, -h * 0.66);
    felt(e, shaft, paint, { puff: 8, shadow: 1.2 });
    e.satin(shaft, (_x, y, r) => shade(paint, (y < -h * 0.42 ? 0.11 : y < h * 0.42 ? 0 : -0.13) + (r - 0.5) * 0.04), 0, { w: 2.5, len: 120, gloss: 0.8, shadow: 0.1 });
    for (const y of [-h * 0.42, h * 0.42]) e.back(S.pts(-30, y, L, y), shade(paint, y < 0 ? 0.17 : -0.2), { w: 1.8, len: 11, shadow: 0 });
    // sharpened with the kitchen knife
    const cone = S.pts(-84, -1, -78, -4, -34, -h, -26, -h * 0.62, -36, -h * 0.33, -28, 0, -36, h * 0.33, -26, h * 0.62, -34, h, -78, 3);
    felt(e, cone, wd, { puff: 6, shadow: 0.9 });
    e.satin(cone, (x, y, r) => shade(wd, 0.05 - (y / h) * 0.13 * clamp01((x + 92) / 40) + (r - 0.5) * 0.07), 0, { w: 2.3, len: 21, gloss: 0.4, shadow: 0.1 });
    for (const p of [S.pts(-72, -3.2, -52, -8, -40, -13), S.pts(-68, 0, -50, 0.6, -40, 3), S.pts(-70, 3, -54, 7, -42, 11)]) ink(e, S.curve(p), shade(wd, -0.17), { w: 1.9, even: 0.3, shadow: 0 });
    e.satin(S.pts(-86, -0.6, -82, -3.4, -66, -6.6, -68, 0, -64, 6.2, -82, 2.4), (_x, y, r) => shade(0x45414a, 0.06 - y * 0.014 + (r - 0.5) * 0.05), 0, { w: 2.2, gloss: 1, shadow: 0.3 });
    // chewed, over a long time, by somebody thinking
    const bare = S.pts(L - 1, -h + 1, L - 12, -h + 1, L - 9, -h * 0.6, L - 17, -h * 0.4, L - 11, -2, L - 19, 4, L - 12, h * 0.5, L - 15, h - 1, L - 3, h - 1, L + 1, h * 0.5, L - 3, 0, L + 1, -h * 0.5);
    felt(e, bare, wd, { puff: 5, shadow: 0 });
    e.satin(bare, (_x, y, r) => shade(wd, (y < -h * 0.4 ? 0.04 : y < h * 0.4 ? -0.04 : -0.12) + (r - 0.5) * 0.09), 0.1, { w: 2.2, shadow: 0.1, gloss: 0.3 });
    for (const [cx, k] of [[14, 0.9], [36, 0.95]] as const) for (const g of [-1, 1]) for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) / 1.5, x = cx + u * 6.6 * k, y = g * (11 - 3.2 * u * u) * k;
      e.line(x + 1, y - 2, x + 1.6, y + 3, 0xf3d39a, { w: 2.2, shadow: 0 }).line(x - 0.4, y - 2.4, x + 0.2, y + 2.4, 0x7d4f28, { w: 2.8, shadow: 0 });
    }
    hand(e, 'HB', -16, 5, 10.6, 0x7a4a24, { w: 2, gloss: 0.8 });
  });
  // an L, and eleven figures
  put(e, { x: 2, y: -26, rot: -0.025 }, () => {
    const [code, rest] = NUMBER.split(' ') as [string, string];
    hand(e, `L ${code}`, 0, -6, 18.6, lead, { align: 'center', w: 3 });
    hand(e, rest, 8, 21, 18.6, lead, { align: 'center', w: 3 });
  });
};
export const KITCHEN_B: Record<string, Recipe> = { 'kitchen.cabbage': cabbage, 'kitchen.sign': sign, 'kitchen.dial': dial, 'kitchen.list': list, 'kitchen.parcel': parcel, 'kitchen.kitten': kitten, 'kitchen.cracker': cracker, 'kitchen.candle': returned, 'kitchen.brooch': collar, 'kitchen.kettle': electric, 'kitchen.weather': (e) => put(e, { x: -0.6, y: 2, s: 0.965 }, weather), 'kitchen.key': key, 'kitchen.light': landing, 'kitchen.linnet': waiting, 'kitchen.number': (e) => put(e, { s: 0.95 }, figures) };
