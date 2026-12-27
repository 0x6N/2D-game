import type { Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp, smoothstep } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { type Emb, type Paint, Weave } from '../emb.ts';
import { type LetterOpts, letter, measure } from '../lettering.ts';
import * as S from '../shape.ts';
import { band, C, coat, felt, fingers, hand, handWidth, hanger, ink, LIT, metal, needle, paper, pelt, pin, put, rays, rounded, scarfAt, scrawl, seat, tube, turn, twine } from './kit.ts';

/** One dye, as it comes off the reel: never twice quite the same. */
const dyed = (c: Rgb, k = 0.05): Paint => (_x, _y, r) => shade(c, (r - 0.5) * k);
/** What a stage does to the bottom of things. */
const DUSK: Rgb = 0x3c2b44;
/** Printed type: small, clean, no fringe to it. */
const type = (e: Emb, t: string, x: number, y: number, size: number, color: Paint, o: Partial<LetterOpts> = {}): void =>
  letter(e, FONT, t, x, y, { size, color, angle: 1.571, w: 1.1, spacing: 0.78, gloss: 0.4, shadow: 0.05, jitter: 0, align: 'center', ...o });
/** The size at which a word comes out `w` wide. */
const fit = (t: string, w: number): number => (w / measure(FONT, t, 100)) * 100;

/** Linnet, as far as the lighting box is concerned. Stands on (0,0), facing left, and is about the size of a real one. */
const songbird = (e: Emb): void => {
  const brown: Rgb = 0x9a6238, dark: Rgb = 0x4a332c;
  for (const [x0, y0, x1, y1] of [[13, -13, 33, 0], [12, -11, 30, 4]] as const) e.satinPath(S.pts(x0, y0, x1, y1), 4.6, dyed(dark, 0.08), { w: 1.7, slant: 1.2, shadow: 0.5 });
  for (const x of [-3, 4]) e.back(S.pts(x + 1.4, -5, x, 0, x - 4, 0.6), 0x6d4436, { w: 1.6, len: 4 });
  const body = S.blob(S.pts(-15, -29, -8, -32, -1, -28, 5, -20, 16, -12, 14, -5, 4, -2, -8, -4, -16, -12, -17, -22), 5);
  felt(e, body, 0xe9d3b0, { puff: 9, lift: 1, shadow: 1 });
  pelt(e, S.offset(body, -0.6), (x, y, r) => {
    const back = x * 0.62 - y * 0.78 + (r - 0.5) * 5;
    if (back > 17.6 || y < -26.5) return mix(brown, y < -23 ? 0x9c8876 : dark, clamp01(0.2 + (r - 0.5) * 0.9));
    return mix(mix(0xf6ead0, 0xd9b98c, clamp01((x + y + 24) / 22 + (r - 0.5) * 0.6)), 0xcf7f74, clamp01(1.25 - Math.hypot((x + 13) / 7, (y + 15) / 7) + (r - 0.5) * 0.4));
  }, () => 0.8, { w: 2, len: 6, lie: 0.8 });
  const wing = S.leaf(-3, -23, 25, 11.4, 0.66, 0.36);
  felt(e, wing, 0x6f452e, { puff: 3, shadow: 0.9 });
  e.satin(wing, (_x, _y, r) => (r > 0.82 ? 0xdcae7c : mix(brown, dark, r)), 0.7, { w: 1.8, len: 9, shadow: 0.2 });
  e.satin(S.pts(-15, -25, -25, -30, -24, -26.6, -16, -22), 0x8d8078, 0.4, { w: 1.5, gloss: 0.8 });
  e.satin(S.pts(-16, -21.4, -23.6, -20, -22.4, -17.6, -15.6, -18), 0xa3968a, -0.1, { w: 1.5, gloss: 0.8 });
  e.back(S.arc(-10.4, -24.6, 3, 3, -2.8, 2.4, 8), 0xf3e8d2, { w: 1.2, len: 2.4, shadow: 0 });
  e.bead(-10.4, -24.6, 2.3, 0x1c1417);
};

/** Follow the baritone, Colin. It is written on the running sheet, and it is written on the lamp. */
const spotlight: Recipe = (e) => put(e, { s: 0.985 }, () => {
  const grey: Rgb = 0x5f667c, X = -44, Y = -45, A = 0.74, steel = metal('steel'), brass = metal('brass');
  const co = Math.cos(A), si = Math.sin(A), at = (u: number, v: number): [number, number] => [X + u * co - v * si, Y + u * si + v * co];
  seat(e, -44, 84, 84, DUSK, { h: 6, n: 3 });
  // the bar, and what holds the lamp to it
  tube(e, S.pts(-91, -86.4, 34, -88.6, 34, -80.6, -91, -78.4), steel, { axis: -0.018, w: 2, len: 40, shadow: 0.9 });
  put(e, { x: X, y: Y, rot: A }, () => {
    // shutters, far and near
    for (const s of [-1, 1]) {
      const f = S.pts(37, s * 25, 60, s * 40, 65, s * 33, 42, s * 20);
      felt(e, f, 0x4a5066, { puff: 3, shadow: 1 });
      e.satin(f, dyed(s < 0 ? 0x7c8499 : 0x4a5066, 0.07), s * 0.58, { w: 2, len: 22, gloss: 0.8, shadow: 0.2 });
    }
    const drum = [...S.arc(-37, 0, 11, 22, -Math.PI / 2, -Math.PI * 1.5, 12), 25, 22, 25, -22];
    felt(e, drum, grey, { puff: 13, shadow: 1 });
    tube(e, drum, rounded(grey, 1.35), { axis: 0, w: 2.5, len: 36, across: (_x, y) => (y + 22) / 44 });
    // fins, to let the heat out
    for (const x of [-35, -29.5, -24]) {
      e.back(S.curve(S.pts(x + 1.4, -21, x - 0.6, 0, x + 1.4, 21)), 0x353a4c, { w: 2, len: 6, shadow: 0 });
      e.back(S.curve(S.pts(x + 3.4, -20, x + 1.4, 0, x + 3.4, 6)), 0x9aa2b4, { w: 1.4, len: 6, shadow: 0 });
    }
    const hood = S.pts(24, -23, 39, -27, 39, 27, 24, 23);
    felt(e, hood, grey, { puff: 6, shadow: 1 });
    tube(e, hood, rounded(0x545b70, 1.35), { axis: 0, w: 2.3, across: (_x, y) => (y + 27) / 54 });
    // the glass, with the lamp on behind it
    e.satin(S.ellipse(39.4, 0, 8.4, 26.6, 0, 30), (x, y, r) => mix(0xfdf3cf, 0xeebb55, clamp01(Math.hypot((x - 40) / 8, y / 26) * 1.1 - 0.25 + (r - 0.5) * 0.2)), 1.571, { w: 2.2, gloss: 1, shadow: 0.2 });
    e.satinPath(S.ellipse(39.4, 0, 9, 27.2, 0, 40), 3, (_x, y) => brass(clamp01((y + 28) / 56)), { w: 1.8, closed: true, gloss: 1, shadow: 0.6 });
    // whose it is
    felt(e, S.pts(-19, -8.4, 21, -9.4, 21.4, 7.4, -18.4, 8), C.cream, { puff: 2, shadow: 1, pitch: 1.1 });
    hand(e, 'COLIN', 1.2, 5.2, 11, C.ink, { align: 'center', w: 2, shake: 1.6 });
  });
  // strap, bolt, handle
  e.satinPath(S.pts(X + 6, -80, X + 9, Y - 25), 9, (x, _y, r) => steel(clamp01((x - X - 3) / 10 + (r - 0.5) * 0.1)), { w: 2, slant: 0, gloss: 1, shadow: 0.9 });
  tube(e, S.rect(X - 4, -91, 18, 14, 2), brass, { w: 2, shadow: 1 });
  e.bead(X + 5, -84, 2.6, 0x7a5528);
  const back = at(-48, 0);
  e.satinPath(S.pts(back[0], back[1], ...at(-56, 0)), 5, dyed(0x3f3541), { w: 1.8, shadow: 0.7 });

  // the baritone: in the dark, and mid-phrase
  const bx = -50, coatc: Rgb = 0x3b3550, rim: Rgb = 0x8d85a8, skin: Rgb = 0xc6a094, shirt: Rgb = 0xc8c0d2;
  for (const s of [-1, 1]) {
    e.satinPath(S.pts(bx + s * 9, 66, bx + s * 10, 83), 12.4, dyed(shade(coatc, -0.03), 0.06), { w: 2.2, slant: 0.05, shadow: 0.6 });
    e.satin(S.ellipse(bx + s * 12 + 1, 85, 9.6, 4.4, 0, 16), dyed(0x2a2534, 0.05), 0, { w: 1.9, gloss: 1 });
  }
  const arm = (p: S.Shape, hx: number, hy: number): void => {
    e.satinPath(S.curve(p), (t) => 12 - t * 3.4, (_x, _y, r) => shade(coatc, 0.05 + (r - 0.5) * 0.06), { w: 2.1, slant: 0.1, shadow: 0.7 });
    e.satin(S.ellipse(hx, hy, 6, 5, 0.6, 14), dyed(skin, 0.05), 0.6, { w: 1.8, shadow: 0.5 });
  };
  const body = S.blob(S.pts(bx - 14, 30, bx + 12, 30, bx + 24, 46, bx + 23, 63, bx + 11, 73, bx - 12, 73, bx - 25, 63, bx - 25, 46), 6);
  felt(e, body, coatc, { puff: 16, shadow: 1 });
  tube(e, body, rounded(coatc, 0.9), { w: 2.6, len: 26, gloss: 0.5 });
  arm(S.pts(bx - 17, 41, bx - 30, 34, bx - 35, 20), bx - 36, 14);
  const front = S.blob(S.pts(bx - 5, 31, bx + 7, 31, bx + 13, 48, bx + 8, 64, bx + 1, 70, bx - 6, 64, bx - 10, 48), 5);
  e.satin(front, (x, y, r) => shade(shirt, 0.03 - Math.abs(x - bx - 1) * 0.004 - (y - 48) * 0.002 + (r - 0.5) * 0.04), 0, { w: 2.1, shadow: 0.4 });
  ink(e, body, rim, { closed: true, w: 1.7, even: 0.8, shadow: 0 });
  for (const y of [44, 53]) e.bead(bx + 1.6, y, 1.6, 0x4c4460);
  for (const p of [S.pts(bx + 17, 37, bx + 25, 56), S.pts(bx + 26, 55, bx + 12, 52)]) e.satinPath(p, 10.4, (_x, _y, r) => shade(coatc, 0.07 + (r - 0.5) * 0.06), { w: 2.1, slant: 0, shadow: 0.7 });
  e.satin(S.ellipse(bx + 8, 51, 6, 5, 0.3, 14), dyed(skin, 0.05), 0.4, { w: 1.8, shadow: 0.6 });
  const head = S.blob(S.pts(bx - 11, 14, bx - 4, 3, bx + 8, 3, bx + 15, 13, bx + 13, 25, bx + 3, 31, bx - 7, 26), 5);
  felt(e, head, skin, { puff: 9, shadow: 1 });
  e.satin(head, (x, y, r) => shade(skin, 0.07 - Math.hypot(x - bx + 1, y - 10) * 0.008 + (r - 0.5) * 0.04), 0.1, { w: 2.1, shadow: 0.1 });
  for (const d of [0, 2.6, 5.2]) e.line(bx - 10.6 + d * 0.3, 11 + d, bx - 14.4 + d * 0.2, 15 + d * 1.4, 0x5b4650, { w: 2.2 });
  e.satin(S.blob(S.pts(bx + 1, 21, bx + 6, 20, bx + 11, 21, bx + 10, 27, bx + 6, 30, bx + 2, 27), 4), dyed(0x4a2431, 0.04), 0, { w: 1.5, shadow: 0 });
  e.satin(S.ellipse(bx + 6, 28.2, 3, 1.5, 0, 10), 0xa8605c, 0, { w: 1.3, shadow: 0 });
  for (const s of [-1, 1]) e.satinPath(S.curve(S.pts(bx + 6, 17.4, bx + 6 + s * 5, 17, bx + 6 + s * 10, 20)), (t) => 4 * (1 - t * 0.75), 0x4a3644, { w: 1.6, slant: 0.6, shadow: 0.3 });
  for (const s of [-1, 1]) e.satin(S.pts(bx + 2, 33.4, bx + 2 + s * 9, 29.6, bx + 2 + s * 9, 37), dyed(0xe2d8e2), 1.2, { w: 1.7, shadow: 0.6 });
  for (const x of [1.6, 10]) {
    e.satin(S.ellipse(bx + x, 11.6, 3, 3, 0, 12), 0xe9e0e4, 0, { w: 1.4, shadow: 0 });
    e.bead(bx + x + 1.7, 11.6, 1.6, 0x231c2b);
    ink(e, S.curve(S.pts(bx + x - 3.4, 7.4, bx + x, 5.6, bx + x + 3.6, 7)), 0x4a3644, { w: 1.6, even: 0.7, shadow: 0, len: 4 });
  }
  // the light, which has somewhere else to be
  const a = at(42, 23), b = at(42, -23), cone = S.pts(a[0], a[1], b[0], b[1], 90.5, 63, 58, 80, 25, 67), N = 30;
  e.fabric(cone, { color: 0xd3a55c, weave: Weave.Silk, puff: 0, shadow: 0, gloss: 0.6 });
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), rag = Math.min(i, N - 1 - i) < 3, x0 = lerp(a[0], b[0], t) + 1, y0 = lerp(a[1], b[1], t), x1 = lerp(24.6, 91, t), y1 = 67 + 9 * Math.sin(t * Math.PI) - 4 * t;
    for (let u = rag ? 0.04 * (i % 3) : 0; u < 0.98; ) {
      const v = Math.min(1, u + 0.22 + e.rnd() * 0.12);
      e.line(lerp(x0, x1, u), lerp(y0, y1, u), lerp(x0, x1, v), lerp(y0, y1, v), mix(mix(0xfdf3cf, C.butter, clamp01(u * 2.2)), 0xdba452, clamp01((u - 0.35) * 0.9 + Math.abs(t - 0.5) * 0.7 + (e.rnd() - 0.5) * 0.3)), { w: 2.5, shadow: 0, gloss: 0.8, twist: 0.2 });
      u = v + (rag ? 0.05 : 0);
    }
  }
  const pool = S.ellipse(57.4, 69, 33.6, 12.6, -0.03, 40);
  e.fabric(pool, { color: C.butter, weave: Weave.Felt, puff: 2, shadow: 0 });
  e.satin(pool, (x, y, r) => mix(0xfdf3cf, 0xecb65a, clamp01(Math.hypot((x - 57) / 33, (y - 69) / 12) ** 2 * 0.9 + (r - 0.5) * 0.25)), 0, { w: 2.3, len: 36, gloss: 0.8, shadow: 0 });
  e.satin(S.ellipse(59, 71.6, 15, 2.6, 0, 16), 0xc79343, 0, { w: 1.7, shadow: 0 });
  put(e, { x: 58, y: 71, s: 1.02 }, songbird);
});

/** One of each. The contralto took her hand away with her when she went. */
const earring: Recipe = (e) => {
  const brass = metal('brass'), steel = metal('steel'), X = -10, Y = 14, R = 51, fat = (t: number): number => 7 + 17 * Math.sin(t * Math.PI) ** 1.4;
  /** The hoop, from one angle to another: twisted gold, heaviest where it hangs. */
  const hoopFrom = (u0: number, u1: number, shadow: number): void => {
    const p = S.arc(X, Y, R, R * 1.04, -Math.PI / 2 + u0 * Math.PI * 2, -Math.PI / 2 + u1 * Math.PI * 2, Math.round(90 * (u1 - u0))), w = (t: number): number => fat(lerp(u0, u1, t)), o = band(p, w, 4);
    if (shadow) felt(e, o, 0xb98238, { puff: 10, lift: 1, shadow });
    e.satinPath(p, w, (x, y, r) => {
      const g = Math.atan2(y - Y, x - X), k = (((g + Math.PI) / (Math.PI * 2)) * 17 + 0.2) % 1;
      return shade(brass(clamp01(k + (r - 0.5) * 0.1)), 0.05 - 0.05 * Math.sin(g + 0.4) + (r - 0.5) * 0.03);
    }, { w: 2.1, slant: 0.62, gloss: 1, shadow: 0.35 });
    const h = Math.floor(o.length / 4) * 2;
    for (const q of [o.slice(0, h), o.slice(h)]) e.back(q, 0x6f4a26, { w: 1.5, len: 6, shadow: 0 });
  };
  hoopFrom(0, 1, 1);
  // the wire that goes through the lobe, when there is a lobe with a hole in it
  const wire = S.curve(S.pts(X, Y - R - 3, X - 1, Y - R - 14, X - 6, Y - R - 26, X + 3, Y - R - 38, X + 17, Y - R - 38, X + 27, Y - R - 27, X + 29, Y - R - 11));
  e.back(wire.map((v, i) => v + (i & 1 ? 2 : 1.4)), 0x4f3a2c, { w: 2.6, len: 6, shadow: 0 });
  e.stem(wire, (x) => brass(clamp01(0.22 + (x - X + 8) / 90)), { w: 3.6, len: 9, gloss: 1, shadow: 0.7 });
  e.bead(X, Y - R - 4, 5.4, 0xe0ad50, { shadow: 1 });
  // the darning needle, most of the way through
  const N = { x: -89, y: 49, a: -0.5 };
  put(e, { x: N.x, y: N.y, rot: N.a, s: 1.42 }, () => {
    const l = 136, h = (u: number): number => (u > l - 5 ? 2.9 * Math.sqrt(Math.max(0, (l - u) / 5)) : u > l - 26 ? 2.3 + (u - l + 26) / 35 : Math.min(2.3, 0.2 + u / 15)), p: S.Shape = [], q: S.Shape = [];
    for (const u of [0, 4, 9, 16, 24, 34, 70, l - 26, l - 16, l - 5, l - 3, l - 1, l]) { p.push(u, -h(u)); q.unshift(u, h(u)); }
    const o: S.Shape = [...p];
    for (let i = 0; i < q.length; i += 2) o.push(q[i]!, q[i + 1]!);
    e.fabric(o, { color: 0xd9dee2, weave: Weave.Silk, puff: 2.2, lift: 1.3, gloss: 1, shadow: 1, pitch: 0.7 });
    for (const [y, t] of [[-0.9, 0.3], [1.2, 0.8]] as const) e.back(S.pts(20, y, l - 18, y * 1.2), steel(t), { w: 1.3, len: 24, gloss: 1, shadow: 0 });
    e.satin(S.ellipse(l - 9, 0, 5.4, 1.35, 0, 14), 0x352f3d, 0, { w: 1.1, shadow: 0 });
  });
  hoopFrom(0.61, 0.79, 0);
  const eye = [N.x + Math.cos(N.a) * 127 * 1.42, N.y + Math.sin(N.a) * 127 * 1.42] as const;
  twine(e, S.curve(S.pts(eye[0], eye[1], 80, -30, 88, -16, 80, -6, 70, 2, 76, 12, 89, 13)), 2.2, C.cream);
  // the ice, on its way to being water
  const wet: Rgb = 0xb9ccc2;
  for (const [x0, x1, y] of [[8, 86, 86.6], [2, 90, 83], [14, 84, 79.4]] as const) for (let x = x0; x < x1 - 4; ) { const l = 9 + e.rnd() * 13; e.line(x, y, Math.min(x1, x + l), y + 0.3, mix(wet, C.milk, e.rnd() * 0.6), { w: 2.2, gloss: 1, shadow: 0.25 }); x += l + 2.4; }
  const cube = S.blob(S.pts(22, 45, 31, 37, 46, 33, 65, 35, 75, 42, 75, 59, 71, 74, 58, 83, 42, 84, 27, 78, 22, 62), 5);
  e.fabric(cube, { color: 0xa9bfb8, weave: Weave.Silk, puff: 10, lift: 1.1, gloss: 1, shadow: 1 });
  const top = S.pts(25, 44, 45, 34.5, 72, 40.6, 52, 51), left = S.pts(24, 47, 50, 54, 48, 82, 28, 76), right = S.pts(54, 53.4, 73, 43, 70, 73, 52, 82);
  e.satin(left, (x, y, r) => mix(0xbccdc3, 0x86a29e, clamp01((y - 46) / 46 + (x - 30) / 70 + (r - 0.5) * 0.3)), 1.4, { w: 2, len: 22, gloss: 1, shadow: 0.1 });
  e.satin(right, (_x, y, r) => mix(0x93aeaa, 0x637f80, clamp01((y - 42) / 46 + (r - 0.5) * 0.3)), 1.75, { w: 2, len: 22, gloss: 1, shadow: 0.1 });
  e.satin(top, (x, y, r) => mix(0xf4f3e6, 0xc9d8cd, clamp01((x - 30) / 50 + (y - 38) / 40 + (r - 0.5) * 0.3)), 0.12, { w: 2, len: 28, gloss: 1, shadow: 0.1 });
  for (const p of [S.pts(25, 45, 38, 48.6, 51, 52.4), S.pts(73, 41.6, 62, 47, 52, 52.4), S.pts(51.6, 53, 51, 66, 50, 82)]) ink(e, S.curve(p), C.milk, { w: 2.3, even: 0.4, gloss: 1, shadow: 0 });
  // a crack, two bubbles, and the window
  ink(e, S.curve(S.pts(58, 60, 63, 66, 61, 73)), 0xd7e4da, { w: 1.6, even: 0.3, shadow: 0 });
  for (const [x, y, r] of [[43, 72, 1.7], [38, 77, 1.2], [66, 56, 1.3]] as const) e.knot(x, y, r, 0xeef2e6, { shadow: 0.2, gloss: 1 });
  e.satin(S.pts(29, 52, 36, 54, 35.4, 66, 29.4, 63.8), dyed(C.milk, 0.03), 1.5, { w: 1.9, gloss: 1, shadow: 0 });
  // the only blood spilt
  e.bead(N.x + 1, N.y - 0.4, 3, 0xa8302c, { shadow: 0.7 });
};

/** Four goodnights to the lamp-post, in what was left on. */
const lipstick: Recipe = (e) => {
  const X = -24, green = rounded(0x2f6650, 1.15), gilt: Rgb = 0xd2a04a, brass = metal('brass');
  seat(e, 2, 83, 168, DUSK, { h: 5, n: 2 });
  for (const [f, t] of [[0.86, 1.2], [1.8, 2.14]] as const) rays(e, X, -55, 38, 62, { n: 6, from: Math.PI * f, to: Math.PI * t, c: C.butter, w: 2.3 });
  // the post, from the pavement up
  const part = (p: S.Shape, c = green): void => { felt(e, p, 0x2f6650, { puff: 6, shadow: 0.9 }); tube(e, p, c, { w: 2.5, len: 40 }); };
  part(S.pts(X - 31, 76, X + 31, 76, X + 33, 87, X - 33, 87));
  part([...S.curve(S.pts(X - 25, 77, X - 25, 66, X - 17, 58, X - 13, 46)), ...S.curve(S.pts(X + 13, 46, X + 17, 58, X + 25, 66, X + 25, 77))]);
  part(S.pts(X - 11.4, -30, X + 11.4, -30, X + 13, 47, X - 13, 47));
  const bar = (y: number, w: number, h: number, c = green): void => tube(e, S.rect(X - w / 2, y - h / 2, w, h, 2), c, { w: 2, shadow: 0.9 });
  bar(46, 32, 6);
  bar(46, 30, 2, brass);
  bar(76, 54, 3, brass);
  // where the ladder went
  tube(e, S.rect(X - 32, -26, 64, 6, 2), rounded(0x2f6650, 1.1), { axis: 0, w: 2, shadow: 0.9 });
  for (const s of [-1, 1]) e.bead(X + s * 33, -23, 4.8, gilt, { shadow: 0.9 });
  // the lantern
  const glassy = S.pts(X - 15, -37, X - 27, -70, X + 27, -70, X + 15, -37);
  felt(e, glassy, C.butter, { puff: 5, shadow: 0.9 });
  e.satin(glassy, (x, y, r) => mix(0xfdf3cf, 0xe5a13e, clamp01(Math.hypot((x - X) / 22, (y + 54) / 18) * 0.9 - 0.2 + (r - 0.5) * 0.2)), 1.571, { w: 2.4, len: 24, gloss: 0.9, shadow: 0.1 });
  e.satin(S.leaf(X, -40, 22, 11, -1.571, 0.38), dyed(C.milk, 0.03), 1.571, { w: 2, gloss: 0.9, shadow: 0 });
  for (const s of [-1, -0.36, 0.36, 1]) e.satinPath(S.pts(X + s * 15, -37, X + s * 27, -70), 3.4, dyed(0x28543f, 0.06), { w: 1.8, slant: 0.1, shadow: 0.5 });
  part(S.pts(X - 13, -30, X - 17, -38, X + 17, -38, X + 13, -30));
  part([...S.curve(S.pts(X - 32, -69, X - 20, -77, X - 8, -84)), ...S.curve(S.pts(X + 8, -84, X + 20, -77, X + 32, -69))]);
  bar(-69, 65, 4);
  e.bead(X, -87, 4.8, gilt, { shadow: 0.9 });

  // somebody else has noticed
  put(e, { x: 52, y: 85 }, () => {
    const cream: Rgb = 0xefdfc0, patch: Rgb = 0x9c623b;
    e.satinPath(S.curve(S.pts(17, -10, 27, -17, 29, -29)), (t) => 7 * (1 - t * 0.6), dyed(cream, 0.08), { w: 2, slant: 0.9, shadow: 0.7 });
    const body = S.blob(S.pts(-14, -46, -2, -44, 11, -31, 20, -14, 20, -2, 6, 1, -14, 1, -19, -14, -20, -32), 5);
    felt(e, body, cream, { puff: 12, shadow: 1 });
    pelt(e, body, (x, y, r) => (x * 0.7 + (y + 34) * -0.5 + (r - 0.5) * 6 > 11 && y < -8 ? shade(patch, (r - 0.5) * 0.12) : shade(cream, 0.03 - (x + y + 40) * 0.0022 + (r - 0.5) * 0.09)), (x, y) => 1.25 - x * 0.014 + y * 0.002, { w: 2.7, len: 9, lie: 1.35 });
    for (const x of [-15, -7]) { e.satinPath(S.pts(x + 1, -20, x, -1), 7, dyed(cream, 0.07), { w: 2, slant: 0.6, shadow: 0.6 }); e.satin(S.ellipse(x - 1.6, -0.6, 5.6, 3.6, 0, 14), dyed(C.milk, 0.05), 0, { w: 1.8, shadow: 0.5 }); }
    // looking up
    const head = S.blob(S.pts(-33, -70, -27, -73, -18, -67, -8, -67, 1, -58, 0, -46, -9, -40, -18, -43, -24, -54, -33, -62), 5);
    felt(e, head, cream, { puff: 9, shadow: 1 });
    pelt(e, head, (x, y, r) => shade(cream, 0.05 - (x + 20) * 0.002 - (y + 60) * 0.004 + (r - 0.5) * 0.08), (x, y) => Math.atan2(y + 72, x + 38), { w: 2.4, len: 7.4, lie: 0.7 });
    const ear = S.blob(S.pts(-9, -65, -1, -68, 8, -60, 12, -47, 7, -42, 0, -49, -6, -57), 5);
    felt(e, ear, patch, { puff: 5, shadow: 1 });
    e.satin(ear, dyed(patch, 0.1), 1, { w: 2, len: 14, shadow: 0.2 });
    e.satin(S.ellipse(-33.4, -68, 4.6, 3.8, 0.7, 14), dyed(0x33262c, 0.04), 0.7, { w: 1.7, gloss: 1, shadow: 0.6 });
    ink(e, S.curve(S.pts(-31, -62, -25, -56, -20, -55)), 0x6d4a3b, { w: 1.7, even: 0.5, shadow: 0 });
    e.back(S.arc(-17.4, -61.4, 3.6, 3.6, -3, 1.6, 8), C.milk, { w: 1.4, len: 3, shadow: 0 });
    e.bead(-17.4, -61.4, 2.7, 0x241a1e);
  });

  // and every one of them meant for nobody
  const kiss = (x: number, y: number, rot: number, s: number, c: Rgb): void => put(e, { x, y, rot, s }, () => {
    const up = [...S.curve(S.pts(-11, 0.4, -6, -4.8, -2.2, -6, 0, -4.2)), ...S.curve(S.pts(0, -4.2, 2.2, -6, 6, -4.8, 11, 0.4)), 5, -0.9, 0, 0.4, -5, -0.9];
    const lo = [...S.curve(S.pts(-9.6, 1.8, -4, 1.4, 0, 2.6, 4, 1.4, 9.6, 1.8)), ...S.curve(S.pts(9.6, 1.8, 5.4, 6.6, 0, 8, -5.4, 6.6, -9.6, 1.8))];
    for (const p of [up, lo]) e.satin(p, (_x, _y, r) => shade(c, (r - 0.5) * 0.16), 1.571, { w: 1.9, spacing: 1.75, jitter: 0.4, gloss: 0.8, shadow: 0.15 });
  });
  kiss(X + 5, 62, 0.12, 0.94, 0xc4574f);
  kiss(X - 3, 35, -0.2, 1, 0xd98078);
  kiss(X + 3, 18.6, 0.26, 1, 0xb5443f);
  kiss(X - 3.4, 2.6, -0.24, 0.98, 0xe3906f);
  // the last bus: that one was in a hurry
  for (const [y, l] of [[-18.4, 9], [-15.6, 14], [-12.6, 11]] as const) e.line(X + 4, y, X + 4 + l, y - 3.4, 0xc4574f, { w: 2, shadow: 0, gloss: 0.8 });
  kiss(X - 0.4, -13.4, 0.1, 0.96, 0xc4574f);
};

/** The outside is his. */
const jacket: Recipe = (e) => {
  const hide: Rgb = 0x3d3747, dark: Rgb = 0x25202d, lit: Rgb = 0x7d768f, steel = metal('steel'), flannel: Rgb = 0xf3d9c6;
  const leather = (p: S.Shape, k = 1): void => {
    e.fabric(p, { color: hide, weave: Weave.Leather, puff: 11, lift: 1, shadow: 1, pitch: 2.2, gloss: 0.8 });
    turn(e, p, dyed(dark, 0.03), { depth: 14 * k, w: 2.6, spacing: 3.1 });
    turn(e, p, dyed(lit, 0.06), { depth: 7 * k, w: 2.3, toward: LIT, wrap: 0.3, gloss: 1, spacing: 2.9 });
  };
  const zip = (p: S.Shape, w = 4, every = 3.6): void => { for (const q of S.resample(S.curve(p), every)) e.line(q.x - q.ty * w * 0.5, q.y + q.tx * w * 0.5, q.x + q.ty * w * 0.5, q.y - q.tx * w * 0.5, steel(0.28 + e.rnd() * 0.24), { w: 2, gloss: 1, shadow: 0.4 }); };
  // the hook of the hanger
  ink(e, S.curve(S.pts(-7, -80, -6.4, -87, 0, -90, 6, -86, 4, -80, 0, -76, 0, -66)), (_x, y) => steel(0.3 + (y + 90) / 60), { w: 3, even: 1, gloss: 1, shadow: 0.7 });
  // sleeves
  for (const s of [-1, 1]) {
    leather([...S.curve(S.pts(s * 31, -60, s * 50, -51, s * 66, -28, s * 79, 2, s * 86, 40)), ...S.curve(S.pts(s * 64, 46, s * 58, 14, s * 47, -8, s * 36, -20))]);
    for (const [a, b] of [[8, 0], [15, 3]] as const) ink(e, S.curve(S.pts(s * (51 + b), -6 + a, s * (61 + b), -7 + a * 1.4, s * (72 + b * 0.6), -16 + a)), lit, { w: 2.2, even: 0.2, shadow: 0, gloss: 1 });
    zip(S.pts(s * 80, 18, s * 84, 40), 3.6);
  }
  // what is inside it now
  const inside = S.pts(-16, -62, 18, -62, 40, -48, 44, 63, -14, 66), flap = S.pts(34, -54, 54, -44, 66, 62, 42, 65);
  const roses = (p: S.Shape, at: readonly (readonly [number, number, number])[], c: Rgb): void => {
    e.fabric(p, { color: c, weave: Weave.Felt, puff: 5, lift: 0.7, shadow: 0.7, pitch: 1.5 });
    for (const [x, y, r] of at) {
      for (const s of [-1, 1]) e.satin(S.leaf(x, y, r * 1.75, r * 0.74, 0.7 + s * 1.25 + x * 0.1, 0.6), dyed(0x86a65a, 0.1), s, { w: 2, shadow: 0.2 });
      e.satin(S.ellipse(x, y, r, r * 0.94, 0, 16), dyed(C.rose, 0.08), x + y, { w: 2.3, shadow: 0.4 });
      e.stem(S.pts(...Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * 1.05 + x) * r * (0.74 - i * 0.085), y + Math.sin(i * 1.05 + x) * r * (0.74 - i * 0.085)]).flat()), 0x9c4a4a, { w: 1.5, len: 4, shadow: 0 });
    }
  };
  roses(inside, [[18, -42, 6.2], [6, -22, 6.4], [27, -17, 5.8], [-3, 3, 5.6], [16, 9, 6.6], [31, 31, 6], [3, 33, 6.4], [18, 52, 6]], flannel);
  turn(e, inside, dyed(0xd3a692, 0.05), { depth: 15, w: 2.6, toward: Math.PI * 0.98, wrap: 0.5, lay: 0, spacing: 3.6 });
  // his half
  leather([...S.curve(S.pts(-40, -56, -26, -64, -12, -68)), -7, -42, -9, 66, -30, 68, -47, 66, ...S.curve(S.pts(-47, 30, -43, 0, -45, -30))]);
  zip(S.pts(-7.4, -36, -8.4, 10, -9, 64), 5);
  // the other half, folded back
  roses(flap, [[46, -8, 5.4], [54, 17, 5.8], [50, 45, 5.6]], shade(flannel, -0.03));
  leather(S.pts(47, -47, 55, -44, 67, 62, 58, 64), 0.8);
  zip(S.pts(56, -42, 62, 10, 68, 60), 4.4);
  // collar and lapels
  for (const p of [S.pts(-14, -69, -30, -58, -36, -36, -26, -36, -28, -27, -8, -6, -4, -36), S.pts(16, -69, 33, -60, 52, -44, 47, -34, 40, -40, 32, -30, 20, -50)]) { leather(p, 0.9); ink(e, p, 0x8f88a4, { closed: true, w: 1.7, even: 0.55, shadow: 0, len: 7 }); }
  leather(S.blob(S.pts(-15, -70, 0, -74, 17, -70, 17, -60, 0, -64, -14, -60), 4), 0.8);
  for (const [x, y] of [[-31, -42], [-13, -14], [45, -41]] as const) e.bead(x, y, 2.6, 0xc9d0d6, { shadow: 0.9 });
  // a pocket, zipped, and the belt nobody has ever done up
  zip(S.pts(-39, -4, -20, 8), 4.6);
  e.line(-20, 8, -17, 16, 0xc9d0d6, { w: 2.4, gloss: 1, shadow: 0.8 });
  const belt = S.pts(-48, 47, -9, 47, -9, 57, -48, 57);
  felt(e, belt, 0x4a4355, { puff: 3, shadow: 1, weave: Weave.Leather });
  ink(e, belt, 0x8f88a4, { closed: true, w: 1.6, even: 0.6, shadow: 0, len: 7 });
  e.back(S.rect(-21, 44, 13, 16, 2), 0xc9d0d6, { w: 2.6, len: 5, closed: true, gloss: 1, shadow: 0.9 });
  // stitched in, bar the last four inches
  const red: Rgb = 0xc4332e;
  e.run(S.curve(S.pts(44, -34, 50, 6, 56, 60, 54, 60.4)), red, { w: 2, len: 4.6, gap: 3, shadow: 0.3 });
  e.run(S.curve(S.pts(51, 60.6, 30, 61.6, 14, 62.4)), red, { w: 2, len: 4.6, gap: 3, shadow: 0.3 });
  ink(e, S.curve(S.pts(13, 62, 4, 63, 2, 72, 14, 78, 26, 76)), red, { w: 2, even: 1, len: 5, shadow: 0.5 });
  put(e, { x: 62, y: 86, rot: Math.PI + 0.2 }, () => needle(e, 42));
};

/** Two bars early, every time. Neither of them ever mentioned it. */
const clarinet: Recipe = (e) => {
  const print: Rgb = 0x3a3040, sheet: Rgb = C.cream, G = 4.8;
  const stave = (x0: number, x1: number, top: number): void => {
    for (let i = 0; i < 5; i++) e.back(S.pts(x0, top + i * G, x1, top + i * G + (e.rnd() - 0.5) * 0.5), print, { w: 1.15, len: 11, shadow: 0, gloss: 0.2 });
    e.line(x0, top, x0, top + 4 * G, print, { w: 1.6, shadow: 0 });
  };
  const note = (x: number, top: number, step: number, tail = false): void => {
    const y = top + 4 * G - (step * G) / 2, up = step < 4 ? 1 : -1;
    e.satin(S.xf(S.ellipse(0, 0, 4, 2.8, 0, 14), { x, y, rot: -0.4 }), print, -0.4, { w: 1.7, shadow: 0.1, jitter: 0 });
    e.back(S.pts(x + up * 3.4, y - up, x + up * 3.4, y - up * 16), print, { w: 1.6, len: 7, shadow: 0 });
    if (tail) e.line(x + up * 3.4, y - up * 16, x + up * 3.4 + 5, y - up * 8.6, print, { w: 1.8, shadow: 0 });
  };
  put(e, { x: -2, y: 0, rot: -0.05 }, () => {
    // the next page, which she has been looking at for some time
    put(e, { x: 3, y: 1.6, rot: 0.012 }, () => void paper(e, 158, 138, { c: shade(sheet, -0.07), puff: 2, shadow: 1 }));
    for (const [x0, y] of [[52, -50], [59, -43.4], [65, -36.8]] as const) e.line(x0, y, 77, y + 0.4, print, { w: 1.15, shadow: 0 });
    e.fabric(S.pts(-77, -67, 26, -68, 77, -18, 77, 67, -77, 68), { color: sheet, weave: Weave.Felt, pitch: 1.1, gloss: 0.12, puff: 3, lift: 0.65, shadow: 0.7 });
    e.back(S.pts(-1, -66, -1.6, 67), shade(sheet, -0.16), { w: 2.6, len: 14, shadow: 0, gloss: 0.1 });
    for (const [x0, x1, y] of [[-70, -26, -56], [10, 71, -8], [-70, -11, 9], [-70, -11, 40]] as const) stave(x0, x1, y);
    for (const [x, s, t] of [[-58, 3, true], [-47, 5, false], [-35, 4, true]] as const) note(x, 9, s, t);
    for (const [x, s, t] of [[-59, 1, false], [-45, 3, true], [-31, 5, false], [-19, 2, true]] as const) note(x, 40, s, t);
    for (const [x, s, t] of [[21, 2, true], [33, 4, false], [45, 5, true]] as const) note(x, -8, s, t);
    // and this one, on its way over
    const flap = [...S.curve(S.pts(26, -68, 44, -46, 77, -18)), ...S.curve(S.pts(77, -18, 58, -14, 34, -20, 24, -34, 26, -68))];
    felt(e, flap, shade(sheet, -0.08), { puff: 9, lift: 1, shadow: 1 });
    e.satin(flap, (x, y, r) => mix(0xb99c72, C.milk, clamp01((-(x - 26) * 0.7 + (y + 68) * 0.72) / 24 + (r - 0.5) * 0.16)), -0.8, { w: 2.4, len: 30, shadow: 0.1, gloss: 0.4 });
  });
  put(e, { x: 55, y: -46, rot: -0.42, s: 0.92 }, () => fingers(e, { cuff: 0xd29a3f, reach: 16 }));
  // the clarinet
  put(e, { x: -4, y: 7, rot: 0.76, s: 0.93 }, () => {
    const ebony = rounded(0x3a3140, 1.5), steel = metal('steel'), st = (p: S.Shape, w = 1.9): void => tube(e, p, steel, { axis: 0, w, gloss: 1, shadow: 0.6 });
    const stick = (p: S.Shape): void => { felt(e, p, 0x3a3140, { puff: 5, shadow: 1 }); tube(e, p, ebony, { axis: 0, w: 2.2, len: 34, gloss: 1, shadow: 0.2 }); };
    stick(S.pts(-115, 1, -110, -2.6, -92, -7, -84, -7.4, -84, 7.4, -92, 7, -110, 5));
    e.satin(S.pts(-114, 2.6, -94, 5.2, -94, 8, -110, 6), dyed(0xe4c58c, 0.05), 0.1, { w: 1.7, shadow: 0.4 });
    stick(S.pts(-84, -8.4, -77, -9.6, -66, -9.6, -60, -8.4, -60, 8.4, -66, 9.6, -77, 9.6, -84, 8.4));
    stick(S.rect(-60, -7.6, 66, 15.2));
    stick(S.rect(6, -8.4, 54, 16.8));
    stick([...S.curve(S.pts(60, -9, 74, -11, 86, -16, 97, -26)), ...S.curve(S.pts(97, 26, 86, 16, 74, 11, 60, 9))]);
    // rings where the joints are, and round the bell
    for (const [x, h, w] of [[-86, 8.6, 4], [-60, 9.6, 5], [6, 9.6, 5], [60, 10.4, 5]] as const) st(S.rect(x - w / 2, -h, w, h * 2, 1.4));
    for (const x of [-101, -95]) st(S.rect(x, x < -98 ? -5.6 : -7, 3, x < -98 ? 11.6 : 14));
    e.satinPath(S.curve(S.pts(97, -26.4, 99.6, 0, 97, 26.4)), 4.4, (_x, y) => steel(clamp01((y + 26) / 52)), { w: 1.9, gloss: 1, shadow: 0.6 });
    // rods, then holes with rings, then the keys
    for (const [x0, x1, y] of [[-54, -6, -8.4], [12, 54, -9.4]] as const) st(S.pts(x0, y - 1.7, x1, y - 1.7, x1, y + 1.7, x0, y + 1.7), 1.6);
    for (const x of [-44, -31, -18, 17, 29, 41]) {
      e.satin(S.ellipse(x, 1, 3.4, 3.4, 0, 14), 0x17121b, 0, { w: 1.5, shadow: 0 });
      e.satinPath(S.ellipse(x, 1, 4.7, 4.7, 0, 18), 2.5, (px, py) => steel(clamp01(0.42 + (px - x + py - 1) / 16)), { w: 1.6, closed: true, gloss: 1, shadow: 0.6 });
    }
    const pad = (x: number, y: number, rx: number, ry: number, a: number): void => void e.satin(S.ellipse(x, y, rx, ry, a, 16), (px, py, r) => steel(clamp01(0.42 + (px - x + py - y) / 18 + (r - 0.5) * 0.1)), a + 0.6, { w: 1.8, gloss: 1, shadow: 1 });
    for (const [x, y, rx, ry, a] of [[-52, -11, 6, 3.4, 0.3], [-37, -11.6, 5, 3.2, -0.2], [-10, 9.4, 6.4, 3.4, 0.4], [50, -10.4, 5.6, 5, 0], [48, 8.6, 7.4, 3.2, 0.2], [57, 2, 5.4, 5.4, 0]] as const) pad(x, y, rx, ry, a);
  });
  // the last one is not a note
  put(e, { x: 60, y: -8, rot: 0.1 }, () => {
    e.back(S.pts(-8.4, 1, -8.8, 23), print, { w: 1.8, len: 7, shadow: 0 });
    e.satin(S.heart(0, 0, 9.6), (x, y, r) => shade(C.madder, 0.07 - (x + y) * 0.006 + (r - 0.5) * 0.06), 0.5, { w: 1.9, gloss: 0.9, shadow: 0.6 });
  });
};

/** One, two, three, five. */
const stair: Recipe = (e) => put(e, { x: 0.4, y: 0.6, s: 0.975 }, () => {
  const W = 18.6, H = 15.4, X0 = -91, Y0 = 85, D = [12, -8] as const, paint: Rgb = 0xe0d0a9, carpet: Rgb = 0x9c4a4a, N = 9;
  const tx = (i: number): number => X0 + (i - 1) * W, ty = (i: number): number => Y0 - i * H;
  seat(e, 0, 85, 172, DUSK, { h: 5, n: 2 });
  // the wall rail, going up behind everything
  const rail = S.pts(-24, -26, 46, -83), run = Math.atan2(-57, 70);
  for (const u of [0.42, 0.9]) { const x = lerp(-24, 46, u), y = lerp(-26, -83, u); e.satinPath(S.pts(x + 6, y + 13, x + 1, y + 2), 4, dyed(0xb98d48), { w: 1.8, gloss: 1, shadow: 0.6 }); }
  const rl = band(rail, 7);
  felt(e, rl, C.conker, { puff: 4, shadow: 1 });
  tube(e, rl, rounded(0xa0643c, 1.1), { axis: run, w: 2, len: 40, gloss: 0.9, shadow: 0.2 });
  e.bead(47, -84, 5.4, 0xb07243, { shadow: 0.9 });
  // risers and treads, from the bottom up: carpet, with a rod to each. The fourth has been looked at by a man, who sucked his teeth
  for (let i = 1; i <= N; i++) {
    const x = tx(i), y = ty(i), y1 = y + H, four = i === 4;
    e.satin(S.pts(x, y1, x, y, x + D[0], y + D[1], x + D[0], y1 + D[1]), dyed(shade(carpet, -0.12), 0.06), 1.571, { w: 2.2, shadow: 0.3 });
    e.satin(S.pts(x, y, x + W, y, x + W + D[0], y + D[1], x + D[0], y + D[1]), (_x, _y, r) => shade(four ? 0xc99a5e : carpet, 0.05 + (r - 0.5) * 0.06), 0, { w: 2.1, len: 40, shadow: 0.2 });
    e.line(x + 1.4, y1 - 2.4, x + D[0] + 0.6, y1 + D[1] - 2.4, 0xe2b45e, { w: 2, gloss: 1, shadow: 0.7 });
  }
  // the side of it, panelled, with the cupboard where the hoover lives
  const side: S.Shape = [X0, Y0];
  for (let i = 1; i <= N; i++) side.push(tx(i), ty(i), tx(i) + W, ty(i));
  side.push(tx(N) + W, Y0);
  e.fabric(side, { color: paint, weave: Weave.Felt, puff: 5, lift: 0.8, shadow: 1, pitch: 1.6 });
  const g = Math.atan2(-H, W), right = tx(N) + W, str = S.pts(X0 + 24, Y0 - 1, right, Y0 - 1 - (right - X0 - 24) * (H / W));
  e.satin(S.pts(X0 + 1, Y0, X0 + 24, Y0 - 1, right - 1, str[3]!, right - 1, str[3]! - 14, X0 + 1, Y0 - 2), (_x, _y, r) => shade(paint, 0.05 + (r - 0.5) * 0.05), g, { w: 2.9, len: 46, shadow: 0.15, gloss: 0.4 });
  ink(e, str.map((v, i) => v + (i & 1 ? 1 : 0)), 0x9c8660, { w: 2.4, even: 0.9, shadow: 0 });
  for (const [x0, x1] of [[-42, -12], [-4, 26]] as const) { const top = (x: number): number => Y0 - (x - X0 - 24) * (H / W) + 13, p = S.pts(x0, 78, x0, Math.min(77, top(x0)), x1, top(x1), x1, 78); e.back(p, 0x9c8660, { w: 1.9, len: 8, closed: true, shadow: 0 }); e.back(p.map((v) => v + 1.8), C.milk, { w: 1.5, len: 8, closed: true, shadow: 0 }); }
  const door = S.pts(35, 80, 35, 7, 68, -18, 68, 80);
  e.back(door, 0x7d6844, { w: 2.4, len: 8, closed: true, shadow: 0.3 });
  e.back(S.pts(41, 74, 41, 14, 62, -3, 62, 74), 0x9c8660, { w: 1.7, len: 8, closed: true, shadow: 0 });
  e.bead(40, 42, 3.4, 0xc28f40, { shadow: 1 });
  for (let i = 1; i <= N; i++) put(e, { x: tx(i) - 2, y: ty(i) + 1.2, rot: i === 4 ? -0.1 : 0 }, () => void e.satinPath(S.pts(0, i === 4 ? 0.6 : 0, W + 1, i === 4 ? 0.6 : 0), 4.6, (_x, _y, r) => shade(i === 4 ? 0xd9ab6c : 0xb06f40, (r - 0.5) * 0.06), { w: 2, slant: 0, shadow: 0.8 }));

  // herself, from the back, with everything she has in the way of quiet
  const cloth: Rgb = 0xd29a3f, dark = shade(cloth, -0.14), hair: Rgb = 0x8a5434, stock: Rgb = 0xf0e2c8;
  const foot = (i: number): [number, number] => [tx(i) + W * 0.5 + 6, ty(i) - 4.6], lo = foot(3), hi = foot(5);
  // striped, like somebody else's we know
  const leg = (p: S.Shape, w0: number, w1: number): void => void e.satinPath(S.curve(p), (t) => lerp(w0, w1, t), (x, y, r) => shade(Math.floor(Math.hypot(x - p[0]!, y - p[1]!) / 5.2) % 2 ? stock : 0x4c827f, (r - 0.5) * 0.05), { w: 2, slant: 0.06, shadow: 0.8 });
  const sock = (x: number, y: number, a: number): void => put(e, { x, y, rot: a }, () => {
    const f = S.blob(S.pts(-5, -6, 4, -6, 9, -2, 17, 0.4, 17, 4, 4, 4.4, -5, 4, -7, -1), 4);
    felt(e, f, stock, { puff: 4, shadow: 1 });
    e.satin(f, (px, _y, r) => shade(px > 11 || px < -2 ? 0x4c827f : stock, -0.02 + (r - 0.5) * 0.05), 1.4, { w: 1.9, shadow: 0.1 });
  });
  leg(S.pts(-28, -20, -10, -26, -3, -22), 13, 11);
  leg(S.pts(-4, -26, -2, -14, hi[0] - 1, hi[1] - 5), 10.6, 7);
  sock(hi[0], hi[1], 0.02);
  leg(S.pts(-34, -18, lo[0] + 2, lo[1] - 28, lo[0], lo[1] - 4), 12, 7);
  sock(lo[0], lo[1], 0.3);
  // the far arm, to the rail
  e.satinPath(S.curve(S.pts(-22, -50, -10, -42, 0, -46)), (t) => 9.6 - t * 2, dyed(shade(cloth, -0.08), 0.06), { w: 2, slant: 0.1, shadow: 0.7 });
  e.satin(S.ellipse(4, -48, 5.4, 4.6, -0.6, 12), dyed(0xdba888), 0.6, { w: 1.7, shadow: 0.6 });
  const cut = [...S.curve(S.pts(-39, -57, -29, -61, -19, -58, -13, -44, -8, -28, -4, -12)), ...S.curve(S.pts(-4, -12, -16, -7, -34, -6, -51, -10)), ...S.curve(S.pts(-51, -10, -46, -30, -44, -46, -39, -57))];
  e.fabric(cut, { color: cloth, weave: Weave.Felt, puff: 11, lift: 0.95, shadow: 1, pitch: 1.8 });
  turn(e, cut, dyed(dark, 0.04), { depth: 12, w: 2.2 });
  turn(e, cut, dyed(shade(cloth, 0.09), 0.04), { depth: 8, w: 2, toward: LIT, wrap: 0.3 });
  for (const p of [S.pts(-28, -28, -27, -18, -28, -7), S.pts(-18, -27, -15, -18, -14, -9), S.pts(-38, -28, -40, -19, -41, -9)]) ink(e, S.curve(p), dark, { w: 2.4, even: 0.3, shadow: 0 });
  e.satinPath(S.curve(S.pts(-46, -31, -28, -28, -10, -32)), 5, dyed(shade(cloth, -0.1)), { w: 1.9, slant: 0, shadow: 0.8 });
  for (const x of [-37, -18]) e.button(x, -30, 2.7, 0x8d5133, 2, 0.4 + x, 0x4a2c1e);
  e.run(S.curve(S.pts(-48, -13, -34, -9.6, -17, -10.4, -7, -14)), 0xf0d48a, { w: 1.6, len: 3.4, gap: 2.4, shadow: 0 });
  e.run(S.curve(S.pts(-54, -36, -59, -30)), 0xf0d48a, { w: 1.6, len: 3, gap: 2, shadow: 0 });
  // a plait, and a beret over it
  const mop = S.blob(S.pts(-43, -76, -36, -84, -25, -85, -15, -78, -13, -67, -18, -57, -28, -53, -39, -57, -44, -66), 5);
  felt(e, mop, hair, { puff: 10, shadow: 1 });
  for (let i = 0; i <= 14; i++) { const a = lerp(Math.PI * 1.02, -0.02, i / 14), x = -28 + Math.cos(a) * 15.4, y = -66 - Math.abs(Math.cos(a)) * 7 + Math.sin(a) * 6; ink(e, S.curve(S.pts(-28 + Math.cos(a) * 13, -78, x, y - 2, -28 + Math.cos(a) * 5, -56)), shade(hair, 0.06 - i * 0.008 + (e.rnd() - 0.5) * 0.08), { w: 2.8, even: 0.7, shadow: 0.25, gloss: 0.8 }); }
  for (let i = 0; i < 6; i++) { const y = -56 + i * 5, w = 5.6 - i * 0.35; for (const s of [-1, 1]) e.line(-28 + s * w, y - 2.6, -28 - s * 1.4, y + 3, shade(hair, (s < 0 ? 0.07 : -0.03) + (e.rnd() - 0.5) * 0.05), { w: 3.6, shadow: 0.5, gloss: 0.8 }); }
  for (const s of [-1, 1]) e.satin(S.pts(-28, -26, -28 + s * 8, -30, -28 + s * 7, -22), dyed(C.duck, 0.06), 1.4, { w: 1.7, shadow: 0.7 });
  e.satin(S.pts(-30, -24, -26, -24, -25, -16, -31, -16), dyed(hair, 0.08), 1.571, { w: 1.8, shadow: 0.5 });
  const cap = S.blob(S.pts(-48, -73, -45, -84, -32, -90, -17, -87, -11, -77, -17, -71, -30, -70, -41, -69), 5);
  felt(e, cap, C.duck, { puff: 8, shadow: 1 });
  e.satin(cap, (x, y, r) => shade(C.duck, 0.08 - Math.hypot(x + 36, y + 84) * 0.0062 + (r - 0.5) * 0.05), -0.1, { w: 2.1, len: 20, shadow: 0.1 });
  e.line(-30, -88.6, -29, -91.6, shade(C.duck, -0.1), { w: 2.4, shadow: 0.4 });
  // the near arm, and what is hanging off the end of it
  e.satinPath(S.curve(S.pts(-40, -51, -52, -42, -62, -31)), (t) => 11 - t * 2.4, (_x, _y, r) => shade(cloth, 0.04 + (r - 0.5) * 0.06), { w: 2.1, slant: 0.1, shadow: 0.8 });
  const kick = (x: number, y: number, a: number): void => put(e, { x, y, rot: a }, () => {
    e.back(S.curve(S.pts(0, -14, -4, -7, -6, 0)), 0x5a3a3f, { w: 1.9, len: 4 });
    const s = S.blob(S.pts(-10, -4, -4, 0, 4, 3, 15, 5, 19, 10, 13, 12.6, -2, 10, -11, 8), 4);
    felt(e, s, 0x5b3a4f, { puff: 4, shadow: 1 });
    e.satin(s, (px, py, r) => shade(0x7a4c68, 0.1 - (px + py) * 0.008 + (r - 0.5) * 0.06), 1.3, { w: 1.8, gloss: 1, shadow: 0.1 });
    e.satinPath(S.pts(-9, 6, -9.2, 15), 4, dyed(0x3f2a3a), { w: 1.7, slant: 0, shadow: 0.7 });
  });
  kick(-74, -14, 0.55);
  kick(-62, -10, 0.95);
  e.satin(S.ellipse(-65, -28, 5.8, 5.2, 0.6, 14), dyed(0xdba888), 0.6, { w: 1.8, shadow: 0.7 });
});

/** She was not waiting. She was doing one more row. */
const scarf: Recipe = (e) => put(e, { x: 1.4, y: 1.6, s: 0.955 }, () => {
  const wide = 22, steel = metal('steel'), brass = metal('brass');
  const way = S.curve(S.pts(84, 76, 40, 79, -40, 78, -66, 77, -80, 66, -66, 54, -30, 52, 40, 54, 62, 53, 76, 42, 62, 30, 30, 28, -36, 30, -62, 29, -76, 18, -62, 6, -30, 4, 38, 6, 60, 5, 74, -7, 58, -18, 22, -20, -18, -19, -42, -20, -57, -28, -60, -42), 9);
  const q = S.resample(way, 3.7);
  // cast on in January
  for (let i = -3; i <= 3; i++) { const p = q[0]!; ink(e, S.curve(S.pts(p.x, p.y + i * 3.2, p.x + 4, p.y + i * 3.5 + 0.8, p.x + 7.6, p.y + i * 3.8 + (i % 2))), 0xefe4cb, { w: 2.7, even: 0.8, len: 5 }); }
  const lay = (from: number, to: number): void => {
    const p: S.Shape = [];
    for (let i = from; i <= Math.min(to, q.length - 1); i++) p.push(q[i]!.x, q[i]!.y);
    e.fabric(band(p, wide + 1, 6), { color: 0xa9503f, weave: Weave.Knit, pitch: 2, puff: 7, lift: 0.9, shadow: 1 });
    for (let i = from; i < Math.min(to, q.length); i++) {
      const v = q[i]!, a = scarfAt(v.d + 3, e.rnd()), k = v.ty * 0.6 + v.tx * 0.8 > 0 ? 1 : -1, h = wide / 2;
      for (const s of [-1, 1]) e.line(v.x, v.y, v.x - v.ty * h * s - v.tx * 3, v.y + v.tx * h * s - v.ty * 3, shade(a, (i % 2) * 0.03 - (s * k > 0 ? 0.05 : -0.02)), { w: 3.3, shadow: 0.25, gloss: 0.3 });
    }
  };
  // a row at a time, each lying over the end of the last
  const n = q.length, step = Math.ceil(n / 5);
  for (let i = 0; i < 5; i++) lay(i * step, (i + 1) * step + 1);
  // the ball it is coming off
  const bx = -2, by = -56, br = 17;
  felt(e, S.ellipse(bx, by, br, br, 0, 26), 0xa9503f, { puff: 14, lift: 1, shadow: 1 });
  for (const [a, k] of [[0.5, 1], [-0.9, 1], [2.1, 0.8]] as const) for (let i = -3; i <= 3; i++) {
    const h = i * 3.7, w = Math.sqrt(Math.max(0, br * br - h * h)) * k, c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number): [number, number] => [bx + u * c - v * s, by + u * s + v * c];
    e.back(S.curve(S.pts(...at(-w, h), ...at(0, h - 2.6), ...at(w, h))), shade(0xb35a47, 0.05 - i * 0.02 + (e.rnd() - 0.5) * 0.08), { w: 2.2, len: 9, shadow: 0.35 });
  }
  // two needles, crossed, and the row she is on
  const end = q[n - 1]!, nx = -end.ty, ny = end.tx;
  const stick = (x0: number, y0: number, x1: number, y1: number): void => {
    const p = band(S.pts(x0, y0, x1, y1), (t) => 4.4 * Math.min(1, 0.25 + (1 - t) * 6));
    felt(e, p, 0x9aa4ae, { puff: 2, shadow: 1 });
    tube(e, p, steel, { axis: Math.atan2(y1 - y0, x1 - x0), w: 1.7, len: 50, gloss: 1, shadow: 0.2 });
    e.bead(x0, y0, 4.6, 0x35606e, { shadow: 1 });
  };
  stick(-91, -50, -26, -42);
  // one loop for every stitch she has to get to the end of
  for (let i = -5; i <= 5; i++) { const x = end.x + nx * i * 2.15, y = end.y + ny * i * 2.15 - 1; for (const s of [-1, 1]) e.back(S.curve(S.pts(x - s * 0.4, y - 8, x + s * 1.5, y - 4, x + s * 0.9, y + 3)), scarfAt(i + 5 < 7 ? 0 : 12, e.rnd()), { w: 1.7, len: 5, shadow: 0.5 }); }
  stick(-77, -89, -38, -31);
  twine(e, S.curve(S.pts(-46, -42, -34, -52, -28, -42, -16, -38, bx - 4, by + 15)), 2.6, 0xa9503f);
  // twenty past one
  put(e, { x: 56, y: -58, rot: 0.08 }, () => {
    const enamel: Rgb = 0x3f7568;
    for (const s of [-1, 1]) e.satinPath(S.pts(s * 13, 20, s * 19, 30), 5, (_x, y) => brass(clamp01((y - 18) / 14)), { w: 1.8, gloss: 1, shadow: 0.8 });
    e.satinPath(S.curve(S.pts(-10, -28, 0, -36, 10, -28)), 3.2, (x) => brass(clamp01((x + 12) / 24)), { w: 1.7, gloss: 1, shadow: 0.6 });
    for (const s of [-1, 1]) { const b = S.xf([...S.arc(0, 0, 10, 9, Math.PI, Math.PI * 2, 12)], { x: s * 13.6, y: -20, rot: s * 0.62 }); felt(e, b, 0xc28f40, { puff: 5, shadow: 1 }); e.satin(b, (x, _y, r) => brass(clamp01(0.5 + (x - s * 13.6) / 22 + (r - 0.5) * 0.1)), 1.571 + s * 0.62, { w: 1.9, gloss: 1, shadow: 0.1 }); }
    felt(e, S.ellipse(0, 0, 25, 25, 0, 34), enamel, { puff: 9, shadow: 1 });
    e.satinPath(S.ellipse(0, 0, 21.6, 21.6, 0, 44), 6.6, (x, y, r) => shade(enamel, 0.05 - (x + y) * 0.004 + (r - 0.5) * 0.04), { w: 2, closed: true, slant: 0.1, gloss: 0.9, shadow: 0.2 });
    e.satin(S.ellipse(0, 0, 18.4, 18.4, 0, 30), dyed(0xf7eccf, 0.03), 0, { w: 2.2, len: 40, shadow: 0.1 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, l = i % 3 ? 2.4 : 4.4; e.line(Math.sin(a) * 16.4, -Math.cos(a) * 16.4, Math.sin(a) * (16.4 - l), -Math.cos(a) * (16.4 - l), 0x5a4a50, { w: i % 3 ? 1.4 : 2, shadow: 0 }); }
    const hour = (1 + 20 / 60) / 12 * Math.PI * 2, min = (20 / 60) * Math.PI * 2;
    e.back(S.pts(0, 0, Math.sin(hour) * 9.4, -Math.cos(hour) * 9.4), C.ink, { w: 3.2, len: 5, shadow: 0.4 });
    e.back(S.pts(0, 0, Math.sin(min) * 14.4, -Math.cos(min) * 14.4), C.ink, { w: 2.2, len: 5, shadow: 0.4 });
    e.bead(0, 0, 2.4, 0xd2a04a);
  });
});

/** Both of them have been told that it shows. */
const horse: Recipe = (e) => put(e, { x: 0.6, y: 1, s: 0.975 }, () => {
  const hide: Rgb = 0xefe2c6, dap: Rgb = 0xb7a5a8, dark = shade(hide, -0.13), mane: Rgb = 0xd9a03c, seam: Rgb = 0x4c3650;
  seat(e, -2, 85, 172, DUSK, { h: 6, n: 3 });
  /** Somebody's legs, in somebody else's trousers. `d` is the way he is going. */
  const leg = (x: number, d: number, lean: number, c: Rgb, lace: boolean): void => {
    e.satinPath(S.pts(x + lean * 1.02 + d * 1.4, 74, x + lean * 1.12 + d * 1.6, 82), 8, dyed(lace ? 0x6d6480 : 0xe6d9c4, 0.06), { w: 1.8, slant: 0, shadow: 0.5 });
    const p = S.curve(S.pts(x, 34, x + lean * 0.4 + d * 2.4, 54, x + lean, 74)), t = band(p, (u) => 25 - u * 5);
    felt(e, t, hide, { puff: 8, shadow: 1 });
    e.satin(t, (px, py, r) => shade(hide, -0.03 - ((px - x - lean * ((py - 34) / 40)) * 0.006) + (Math.sin(py * 0.62 + px * 0.1) > 0.72 ? -0.1 : 0) + (r - 0.5) * 0.04), 1.571, { w: 2.5, len: 18, shadow: 0.1 });
    e.satinPath(S.pts(x + lean - 11, 73.4, x + lean + 11, 73.4), 5, dyed(shade(hide, -0.1)), { w: 1.9, slant: 0, shadow: 0.7 });
    put(e, { x: x + lean, y: 88, flip: d < 0 }, () => {
      const s = S.blob(S.pts(-8, -8, 4, -8.6, 12, -5, 20, -4, 21.6, 0, -8.6, 0.4), 4);
      felt(e, s, c, { puff: 4, shadow: 1 });
      e.satin(s, (px, py, r) => shade(c, 0.1 - (px * 0.5 + py) * 0.008 + (r - 0.5) * 0.06), 1.45, { w: 2, gloss: lace ? 1 : 0.3, shadow: 0.1 });
      e.back(S.pts(-8.6, 0.6, 21, 0.4), lace ? 0x33231f : C.milk, { w: 2.2, len: 7, shadow: 0.3 });
      for (const k of [2, 6]) e.line(k, -9, k + 2.6, -5, lace ? C.oat : C.milk, { w: 1.4, shadow: 0 });
    });
  };
  leg(-24, -1, -5, 0x7a4a34, true);
  leg(34, 1, 6, 0xc8604c, false);
  // tail: the best wool
  for (let i = 0; i < 9; i++) { const k = i / 8; ink(e, S.curve(S.pts(70, -4, 82 + k * 3, -10 - k * 4, 88 - k * 5, 12 + k * 8, 84 - k * 10, 34 + (i % 3) * 5)), shade(mane, (e.rnd() - 0.6) * 0.2), { w: 3.2, even: 0.7, shadow: 0.4 }); }
  leg(-50, -1, -9, 0x7a4a34, true);
  leg(58, 1, 9, 0xc8604c, false);
  // what is in the gap
  e.satin(S.pts(-8, -12, 18, -10, 21, 40, -4, 42), dyed(0x3a2a40, 0.05), 0, { w: 2.6, shadow: 0.2 });
  const spots = (p: S.Shape, at: readonly (readonly [number, number, number])[]): void => { for (const [x, y, r] of at) { const s = S.blob(S.pts(x - r, y, x - r * 0.3, y - r * 0.8, x + r * 0.8, y - r * 0.5, x + r, y + r * 0.4, x, y + r * 0.8), 4); e.satin(s, dyed(dap, 0.08), 0.5, { w: 2.2, shadow: 0.1 }); } void p; };
  const cloth = (p: S.Shape): void => {
    e.fabric(p, { color: hide, weave: Weave.Felt, puff: 15, lift: 1, shadow: 1, pitch: 1.8 });
    turn(e, p, dyed(dark, 0.05), { depth: 16, w: 2.5 });
    turn(e, p, dyed(C.milk, 0.03), { depth: 9, w: 2.3, toward: LIT, wrap: 0.3 });
  };
  // the back, which has had enough
  const rear = S.blob(S.pts(17, -14, 36, -21, 58, -19, 74, -6, 78, 16, 72, 36, 50, 43, 30, 42, 21, 38, 22, 24, 15, 12, 20, 0), 5);
  cloth(rear);
  spots(rear, [[42, -4, 8], [62, 10, 7], [44, 22, 6.4], [60, -9, 4.4]]);
  // the front, which can hear every word
  const fore = S.blob(S.pts(-9, -16, -30, -22, -46, -36, -62, -34, -72, -18, -68, 6, -66, 30, -48, 42, -22, 43, -5, 38, -8, 24, 0, 10, -7, -2), 5);
  cloth(fore);
  spots(fore, [[-24, -6, 7.6], [-44, 18, 8], [-18, 26, 6], [-52, -10, 5]]);
  // head
  for (const [x, a] of [[-35, 0.32], [-52, -0.16]] as const) { const p = S.leaf(x, -72, 22, 13, -1.571 + a, 0.45); felt(e, p, hide, { puff: 4, shadow: 1 }); e.satin(p, dyed(shade(hide, -0.04)), -1.571 + a, { w: 2, shadow: 0.1 }); e.satin(S.leaf(x, -74, 15, 6, -1.571 + a, 0.45), dyed(0xd9988c), -1.571 + a, { w: 1.7, shadow: 0 }); }
  const head = S.blob(S.pts(-50, -76, -34, -72, -26, -58, -30, -40, -44, -28, -58, -16, -76, -12, -89, -20, -90, -36, -78, -46, -66, -58, -60, -70), 6);
  cloth(head);
  for (let i = 0; i < 12; i++) { const t = i / 11, x = lerp(-46, -20, t ** 0.8), y = lerp(-79, -26, t); ink(e, S.curve(S.pts(x, y, x + 9, y - 3, x + 15 + (i % 3) * 3, y + 9 + (i % 2) * 5)), shade(mane, (e.rnd() - 0.55) * 0.2), { w: 3.4, even: 0.7, shadow: 0.45 }); }
  for (const [dx, l] of [[-6, 13], [-1, 16], [4, 12]] as const) ink(e, S.curve(S.pts(-48 + dx * 0.5, -80, -54 + dx, -72, -55 + dx * 1.3, -80 + l + 8)), shade(mane, (e.rnd() - 0.5) * 0.16), { w: 3.2, even: 0.6, shadow: 0.4 });
  const muz = S.blob(S.pts(-68, -46, -58, -34, -60, -18, -76, -11, -90, -20, -91, -36, -80, -46), 5);
  felt(e, muz, 0xe5b3a0, { puff: 7, shadow: 0.5 });
  e.satin(muz, (x, y, r) => shade(0xe5b3a0, 0.05 - (x + 76) * 0.004 - (y + 30) * 0.005 + (r - 0.5) * 0.05), 0.7, { w: 2.3, len: 18, shadow: 0 });
  for (const [x, y] of [[-85, -36], [-74, -39]] as const) e.satin(S.ellipse(x, y, 2.3, 3.2, 0.4, 12), 0x6f3f45, 1.2, { w: 1.5, shadow: 0 });
  // teeth, for the back of the gallery
  const grin = [...S.curve(S.pts(-89, -26, -76, -20, -61, -27)), ...S.curve(S.pts(-61, -27, -68, -14, -78, -13, -87, -18))];
  e.satin(grin, dyed(0x6f3f45), 0, { w: 1.9, shadow: 0 });
  for (const [x, y, a] of [[-83, -21.4, 0.24], [-77.6, -19.4, 0.06], [-72, -19.8, -0.16], [-66.6, -22.2, -0.36]] as const) put(e, { x, y, rot: a }, () => void e.satin(S.rect(-2.5, -2, 5, 6, 1), dyed(C.milk, 0.03), 1.571, { w: 1.5, gloss: 1, shadow: 0.3 }));
  // the join, and what is left of it
  for (const [x, p] of [[0, S.curve(S.pts(-9, -14, -6, -2, 0, 10, -8, 24, -5, 37))], [1, S.curve(S.pts(17, -13, 20, 0, 15, 12, 22, 24, 21, 37))]] as const) for (const v of S.resample(p, 6.4)) e.line(v.x, v.y, v.x + (x ? 6 : -6), v.y + (e.rnd() - 0.5) * 2, seam, { w: 1.8, shadow: 0.2 });
  for (const [y0, y1, k] of [[-10, -8, 3], [6, 8, 2], [25, 22, 4]] as const) ink(e, S.curve(S.pts(-12, y0, 4, (y0 + y1) / 2 + k, 24, y1)), C.madder, { w: 2.1, even: 1, shadow: 0.7 });
  for (const s of [S.pts(-12, 34, -2, 38, 3, 47, -2, 52), S.pts(24, 33, 16, 40, 14, 49)]) ink(e, S.curve(s), C.madder, { w: 2.1, even: 0.9, shadow: 0.5 });
  // delighted to be here
  for (const [x, y, k] of [[-61, -56, 1], [-44, -57, 1.12]] as const) {
    e.satin(S.ellipse(x, y, 6.4 * k, 7.6 * k, 0.1, 18), dyed(C.milk, 0.02), 0, { w: 1.8, shadow: 0.6 });
    e.bead(x - 1.8, y + 1.6, 3.6 * k, 0x2a1f2c);
    for (const [a, l] of [[-2.3, 7], [-1.75, 8], [-1.2, 7]] as const) e.line(x + Math.cos(a) * 6.6 * k, y + Math.sin(a) * 7.6 * k, x + Math.cos(a) * (6.6 * k + l), y + Math.sin(a) * (7.6 * k + l), seam, { w: 1.8, shadow: 0.1 });
  }
});

/** The company: one glad, one sorry. It is on the letter, and on the bills. */
const company = (e: Emb, x: number, y: number, s = 1): void => {
  for (const g of [-1, 1]) put(e, { x: x + g * 8.2 * s, y: y + g * 1.5 * s, rot: g * 0.13, s }, () => {
    const c: Rgb = g < 0 ? 0xd9a03c : 0x9c4038, m = S.blob(S.pts(-9, -9, 0, -10.4, 9, -9, 8.4, 3, 0, 11.6, -8.4, 3), 5);
    felt(e, m, c, { puff: 3, shadow: 0.6 });
    e.satin(m, dyed(c, 0.05), 1.4, { w: 1.9, shadow: 0.1 });
    for (const k of [-1, 1]) e.back(S.curve(g < 0 ? S.pts(k * 6, -2.4, k * 3.8, -4.6, k * 1.8, -2.4) : S.pts(k * 6, -4, k * 3.8, -3, k * 1.8, -1.4)), 0x3b2a36, { w: 1.7, len: 3, shadow: 0 });
    e.back(S.curve(g < 0 ? S.pts(-4.4, 2, 0, 6.6, 4.4, 2) : S.pts(-3.6, 6.4, 0, 2.6, 3.6, 6.4)), 0x3b2a36, { w: 1.9, len: 3, shadow: 0 });
  });
};

/** Every one of them. Goole twice. */
const playbill: Recipe = (e) => {
  const print: Rgb = 0x4a2f4a, brick: Rgb = 0x9c4038, brow: Rgb = 0x33262f, stock: Rgb = 0xebc877;
  put(e, { x: -8, y: 0, rot: -0.035 }, () => {
    paper(e, 142, 174, { c: stock, puff: 3, shadow: 1 });
    company(e, 0, -77.4, 1.06);
    type(e, 'ON TOUR', 0, -45, fit('ON TOUR', 124), (_x, y, r) => mix(brick, 0x7c2f38, clamp01((y + 69) / 24 + (r - 0.5) * 0.3)), { w: 2.1, spacing: 1.6, gloss: 0.5, shadow: 0.15 });
    for (const g of [-1, 1]) for (const [y, w] of [[-79, 2.8], [-75.4, 1.4]] as const) e.back(S.pts(g * 58, y, g * 23, y), brick, { w, len: 9, shadow: 0 });
    for (const [y, w, len] of [[-38.6, 1.4, 7], [-35.4, 2.8, 7.4]] as const) e.back(S.pts(-62, y, 62, y - 0.6), brick, { w, len, shadow: 0 });
    const towns = [['BATH', 'BURY'], ['CREWE', 'DISS'], ['HULL', 'YORK'], ['GOOLE', 'HOVE'], ['LEEK', 'RHYL'], ['OBAN', 'AYR'], ['DEAL', 'WICK'], ['ELY', 'EYE']] as const, sz = 8.8, L = [-59, 8] as const, row = (j: number): number => -20 + j * 14.2;
    // a rule down the middle, a bit at a time, so that the needle never stops on half a town
    const rule = (y0: number, y1: number): void => void e.back(S.pts(-2, y0, -2, y1), brick, { w: 1.4, len: 5.4, shadow: 0 });
    towns.forEach((t, j) => t.forEach((n, i) => {
      hand(e, n, L[i]!, row(j), sz, print, { w: 2.1, shake: 0.35, track: 0.8 });
      if (n === 'HULL') rule(-29, 25);
      if (n === 'AYR') rule(28, 82);
    }));
    towns.forEach((t, j) => t.forEach((n, i) => {
      const w = handWidth(n, sz, 0.8), x = L[i]!, y = row(j) + 2.6 + e.rnd() * 0.4;
      for (const d of n === 'GOOLE' ? [0, 2] : [0]) ink(e, S.curve(S.pts(x - 2, y + d + 0.6, x + w * 0.4, y + d - 0.4 + e.rnd(), x + w + 3 + e.rnd() * 5, y + d - 1 + e.rnd() * 1.6)), brow, { w: 2.6, even: 0.75, len: 7.2, shadow: 0, gloss: 0.1 });
    }));
  });
  for (const [x, y] of [[-72, -79], [55, -84]] as const) { e.back(S.arc(x + 0.6, y + 0.8, 5, 5, 0.2, 2.4, 5), 0x8f7a52, { w: 1.6, len: 4, shadow: 0 }); e.bead(x, y, 4, 0xd9a546, { shadow: 1 }); }
  // the eyebrow pencil, at the end of the line
  put(e, { x: 30, y: 74, rot: -0.62, s: 1.12 }, () => {
    const lac: Rgb = 0x6a3d61, g = metal('brass');
    tube(e, S.pts(12, -5.4, 60, -5.4, 60, 5.4, 12, 5.4), rounded(lac, 1.5), { axis: 0, w: 2, len: 34, gloss: 1, shadow: 1 });
    tube(e, S.rect(38, -6, 6, 12), g, { axis: 0, w: 1.8, gloss: 1, shadow: 0.6 });
    tube(e, S.rect(58, -6, 5, 12, 2), g, { axis: 0, w: 1.8, gloss: 1, shadow: 0.6 });
    e.satin(S.pts(4, -2, 12, -5.4, 14, -1.6, 12.4, 1.4, 14, 5.4, 12, 5.4, 4, 2), dyed(0xe6c394, 0.06), 0, { w: 1.9, shadow: 0.6 });
    e.satin(S.pts(-2, 0, 5, -2.6, 5, 2.6), brow, 0, { w: 1.9, shadow: 0.4 });
  });
  for (const [x, y] of [[34, 80], [38.4, 79], [36, 83], [42, 81.4], [45.6, 78], [40, 85], [48, 82], [44, 84.6]] as const) e.line(x, y, x + 1.5, y + 0.8, brow, { w: 1.4, shadow: 0, gloss: 0.1 });
};

/** It had been to Ostend. So, now, in a way, had she. */
const ostend: Recipe = (e) => {
  const navy: Rgb = 0x2f4468, paperc: Rgb = 0xf2e3bf, buff: Rgb = 0xd99a45, run: Rgb = 0x5f6d92;
  put(e, { x: 0, y: -9, rot: -0.07 }, () => {
    // soaked: one corner stayed behind, another has let go
    const bite = [46, -72, 51, -66, 57, -67, 60, -60, 67, -58, 69, -49, 77, -46, 78, -38, 84, -35], lab = [-78, -71, -60, -72, 10, -71, ...bite, 85, 0, 84, 62, 78, 67, 0, 68, -58, 67, -76, 50, -83, 46, -85, -10, -84, -65];
    e.fabric(S.xf(lab, { x: 1.4, y: 1.8 }), { color: 0xb8a37c, weave: Weave.Felt, puff: 2, shadow: 1, pitch: 1.1 });
    e.fabric(lab, { color: paperc, weave: Weave.Felt, puff: 4, lift: 0.7, shadow: 0.6, pitch: 1.1 });
    ink(e, bite, C.milk, { w: 3.6, even: 1, shadow: 0.2, gloss: 0.1 });
    // sky, sea, and the boat between them
    const T = -64, B = 13, hz = -7, inner = [-77, T, 39, T, 43, -58, 51, -59, 54, -52, 60, -50, 62, -41, 70, -38, 72, -31, 78, -28];
    e.satin([...inner, 78, hz, -77, hz], (_x, y, r) => mix(0xf0c98f, 0xf6e7c6, clamp01((-16 - y) / 36 + (r - 0.5) * 0.24)), 0, { w: 2.9, len: 46, shadow: 0, gloss: 0.4 });
    e.satin(S.rect(-77, hz, 155, B - hz), (_x, y, r) => mix(0x5f94a0, 0x2f5a78, clamp01((y - hz) / 20 + (r - 0.5) * 0.24)), 0, { w: 2.7, len: 40, shadow: 0.1, gloss: 0.8 });
    // smoke, going home without her
    for (const [p, w] of [[S.pts(-6, -50, 6, -57, 20, -53, 34, -57, 46, -53, 50, -52), 5], [S.pts(9, -50, 20, -51, 32, -47, 46, -48), 4]] as const) { ink(e, S.curve(p.map((v, i) => v + (i & 1 ? 1.6 : 1))), 0x8a7a86, { w, even: 0.35, shadow: 0 }); ink(e, S.curve(p), 0xb5a7aa, { w, even: 0.35, shadow: 0.15 }); }
    e.back([...inner, 78, B, -77, B], navy, { w: 2, len: 7, closed: true, shadow: 0 });
    const hull = [...S.pts(-60, -16), ...S.curve(S.pts(50, -20, 47, -9, 42, 2)), ...S.curve(S.pts(-48, 2, -55, -6, -60, -16))];
    e.satin(S.pts(-38, -30, 26, -31, 31, -18, -44, -16), dyed(C.milk, 0.05), 0, { w: 2.2, len: 30, shadow: 0.6 });
    e.satin(S.pts(-24, -37, 12, -37.6, 14, -30, -28, -29), dyed(0xf3e8d2, 0.05), 0, { w: 2, len: 30, shadow: 0.5 });
    for (const x of [-14, 5]) e.satin(S.pts(x - 5.4, -36, x - 3.6, -51, x + 6.4, -51.4, x + 5.4, -36), (px, py, r) => (py < -46.6 ? shade(navy, (r - 0.5) * 0.06) : shade(buff, 0.08 - (px - x) * 0.02 + (r - 0.5) * 0.05)), 0, { w: 1.9, shadow: 0.7 });
    for (let i = 0; i < 6; i++) e.knot(-32 + i * 10.4, -23.6, 1.6, navy, { shadow: 0 });
    felt(e, hull, navy, { puff: 4, shadow: 0.8 });
    e.satin(hull, (_x, y, r) => shade(y > -4 ? 0x9c4038 : navy, (r - 0.5) * 0.06), 0, { w: 2.3, len: 34, shadow: 0.1, gloss: 0.7 });
    e.back(S.pts(-58, -14.4, 49, -18), C.milk, { w: 1.6, len: 8, shadow: 0 });
    for (const [x, h] of [[-46, -50], [36, -45]] as const) { e.back(S.pts(x, -17, x + 1, h), navy, { w: 1.7, len: 9, shadow: 0.1 }); e.back(S.pts(x + 1, h + 4, x < 0 ? -26 : 14, -34), navy, { w: 1.1, len: 9, shadow: 0 }); }
    const wave = (x0: number, x1: number, y: number): void => ink(e, S.curve(S.pts(x0, y, (x0 + x1) / 2, y - 2, x1, y)), C.milk, { w: 2, even: 0.4, shadow: 0 });
    wave(-58, 38, 4.6);
    wave(-73, -54, 1);
    // where
    type(e, 'OSTEND', 1, 46, fit('OSTEND', 142), (_x, y, r) => mix(0xb14c3c, 0x8c3535, clamp01((y - 19) / 28 + (r - 0.5) * 0.3)), { w: 2.2, spacing: 1.7, gloss: 0.7, shadow: 0.25 });
    e.back(S.pts(-54, 52, 78, 51.4), navy, { w: 1.7, len: 8, shadow: 0 });
    for (const [x0, x1, y] of [[46, 73, 1], [-34, 0, 9.4], [20, 62, 9]] as const) wave(x0, x1, y);
    // the corner that has let go: the back of the paper, and glue
    const curl = [...S.curve(S.pts(-84, 43, -71, 49, -57, 67)), ...S.curve(S.pts(-57, 67, -53, 53, -60, 40, -71, 36, -84, 43))];
    felt(e, curl, 0xd9c69c, { puff: 7, lift: 1.1, shadow: 1 });
    e.satin(curl, (x, y, r) => mix(0xfaf0d6, 0xbfa777, clamp01((x + 84) / 30 - (y - 49) / 60 + (r - 0.5) * 0.16)), 0.76, { w: 2.1, shadow: 0.1 });
    // whose it was, as far as anybody can tell
    scrawl(e, -42, 38, 63, 1, 8, run, { w: 1.9, h: 5.4 });
  });
  // still wet, and taking the name with it
  for (const [x, y, l] of [[-33, 58, 12], [-11, 57, 17], [9, 55, 9], [29, 53, 20]] as const) {
    ink(e, S.curve(S.pts(x, y - 3, x + 0.8, y + l * 0.4, x + 0.4, y + l)), run, { w: 2.4, even: 0.7, shadow: 0 });
    const d = S.blob(S.pts(x + 0.4, y + l - 5, x + 3.6, y + l + 3, x + 2.6, y + l + 7, x + 0.4, y + l + 8, x - 1.9, y + l + 7, x - 2.8, y + l + 3), 4);
    e.fabric(d, { color: 0x8b98b0, weave: Weave.Silk, puff: 3, lift: 1.3, gloss: 1, shadow: 0.9 });
    e.line(x - 0.8, y + l + 1.6, x - 0.8, y + l + 4.4, C.milk, { w: 1.5, gloss: 1, shadow: 0 });
  }
};

/** The tides are still there, underneath. */
const trains: Recipe = (e) => {
  const print: Rgb = C.navy, green: Rgb = 0x2f5b4c, lead: Rgb = 0x4d4452;
  // what it has been pinned on top of
  put(e, { x: -17, y: 0, rot: -0.12 }, () => {
    paper(e, 128, 150, { c: 0xe9dcbc, puff: 3, shadow: 1 });
    e.satin(S.pts(-60, -71, 60, -71, 60, -30, -60, -30), (x, y, r) => (y < -45 + 5 * Math.sin(x * 0.09) ? shade(0xcfdcd4, (r - 0.5) * 0.04) : mix(0x7fa8bb, 0x2f577f, clamp01((y + 50) / 22 + (r - 0.5) * 0.2))), 0, { w: 2.7, len: 9, shadow: 0.1, gloss: 0.7 });
    for (const [y, t] of [[0, 'HI'], [22, 'LO'], [44, 'HI']] as const) hand(e, t, -58, y, 12, 0x38628c, { w: 2 });
  });
  put(e, { x: 5, y: 3, rot: 0.045 }, () => {
    paper(e, 128, 160, { c: 0xdbe3c6, puff: 3, shadow: 1 });
    // the 6.14, going the other way
    e.satin(S.rect(-60, -76, 120, 48), (_x, y, r) => mix(0xf0c98f, 0xf6e6c0, clamp01((-34 - y) / 34 + (r - 0.5) * 0.2)), 0, { w: 2.8, len: 48, shadow: 0, gloss: 0.4 });
    hand(e, 'TRAINS', 0, -57, 13.4, print, { align: 'center', w: 2.6, track: 3 });
    for (let x = -56; x < 58; x += 10.2) e.line(x, -31, x + 1, -28, 0x6d5242, { w: 2.4, shadow: 0 });
    e.back(S.pts(-60, -32.6, 60, -32.6), 0x66708a, { w: 1.9, len: 11, gloss: 1, shadow: 0.2 });
    for (const x of [-38, -26, 18, 30, 52]) e.satin(S.ellipse(x, -35.4, 3.4, 3.2, 0, 12), 0x3b3042, 0, { w: 1.6, shadow: 0 });
    const car = [...S.curve(S.pts(-51, -38, -51.6, -44, -47, -51)), 60, -51.4, 60, -38];
    e.satin(car, (_x, y, r) => (y < -48.6 ? shade(0xb7b3a8, (r - 0.5) * 0.05) : shade(green, 0.03 - (y + 44) * 0.008 + (r - 0.5) * 0.05)), 0, { w: 2, len: 34, shadow: 0.5, gloss: 0.8 });
    for (const [x, w] of [[-46, 7], [-34, 10], [-21, 10], [-8, 10], [5, 10], [20, 10], [33, 10], [46, 10]] as const) e.satin(S.rect(x, -47.4, w, 5, 0.6), dyed(0xf5d98f, 0.06), 0, { w: 1.6, gloss: 0.9, shadow: 0 });
    e.line(15.6, -51, 15.6, -38, 0x1f3f36, { w: 1.6, shadow: 0 });
    for (const d of [0, 2.4]) e.line(-51, -41 + d, -43, -40 + d, C.butter, { w: 1.5, shadow: 0 });
    // columns
    const cols = [-29, 5, 38] as const, rows = [['6.14', '7.52', '9.40'], ['6.31', '8.09', '9.57'], ['7.05', '8.43', '10.31'], ['8.20', '9.58', '11.46'], ['11.06', '12.44', '2.32']] as const;
    for (const x of [-34, 0, 33]) e.back(S.pts(x, -22, x + 0.4, 74), 0xa9a0a6, { w: 1.2, len: 9, shadow: 0 });
    rows.forEach((t, j) => {
      scrawl(e, -59, -38, -9 + j * 19, 2, 0, print, { w: 1.3, h: 4 });
      t.forEach((s, i) => { if (!(i === 2 && j > 1)) hand(e, s, cols[i]!, -8 + j * 19, 10.2, print, { w: 1.75, shake: 0.5, track: -0.6 }); });
    });
  });
  // off the beach, and as good a paperweight as any
  put(e, { x: 54, y: 58, rot: 0.3 }, () => {
    const N = 11, R = 33, hue = (u: number, r: number): Rgb => shade(mix(mix(0xf6e6cb, 0xe0a184, clamp01(u * 1.2 - 0.1)), 0xa9645a, clamp01(Math.sin(u * 21) * 0.55 - 0.1)), (r - 0.5) * 0.06);
    const rim: S.Shape = [0, 21];
    for (let i = 0; i < N; i++) for (let k = 0; k < 5; k++) { const g = lerp(Math.PI * 1.06, Math.PI * 1.94, (i + k / 5) / N), rr = R * (1 + 0.07 * Math.sin((k / 5) * Math.PI)) * (1 - 0.06 * Math.abs(Math.cos(g))); rim.push(Math.cos(g) * rr * 1.06, 2 + Math.sin(g) * rr); }
    const ears = S.pts(-15, 10, 15, 10, 13, 24, -13, 24);
    felt(e, ears, 0xe6c3a4, { puff: 3, shadow: 1 });
    e.satin(ears, (_x, y, r) => shade(0xe6c3a4, -0.02 - (y - 16) * 0.008 + (r - 0.5) * 0.05), 1.571, { w: 1.9, shadow: 0.2 });
    felt(e, rim, 0xe9c4a2, { puff: 14, lift: 1.1, shadow: 1 });
    for (let i = 0; i < N; i++) {
      const g0 = lerp(Math.PI * 1.06, Math.PI * 1.94, i / N), g1 = lerp(Math.PI * 1.06, Math.PI * 1.94, (i + 1) / N), gm = (g0 + g1) / 2, k = R * (1 - 0.06 * Math.abs(Math.cos(gm)));
      for (const f of [0.2, 0.5, 0.8]) { const g = lerp(g0, g1, f), cx = Math.cos(g) * 1.06, sy = Math.sin(g), dk = f > 0.6 ? -0.09 : f < 0.3 ? 0.06 : 0; for (let u = 0.1; u < 1; u += 0.3) { const v = Math.min(1.04, u + 0.31); e.line(cx * k * u, 20 + (2 - 20 + sy * k) * u, cx * k * v, 20 + (2 - 20 + sy * k) * v, shade(hue((u + v) / 2, e.rnd()), dk), { w: 2.1, gloss: 0.7, shadow: 0.2 }); } }
    }
  });
  // that one
  ink(e, S.curve(S.pts(-16, -20, -26, -17, -29, -8, -20, -2.4, -4, -2, 6, -8, 1, -18, -14, -21.4, -28, -15)), lead, { w: 2.9, even: 0.8, len: 6, shadow: 0, gloss: 0.1 });
  ink(e, S.pts(-30.6, -10, -28, -3.4), lead, { w: 2, even: 0.6, len: 6, shadow: 0, gloss: 0.1 });
};

/** She did ask. The left sleeve has been told. */
const goodcoat: Recipe = (e) => {
  put(e, { x: -18, y: -83, rot: -0.03 }, hanger);
  put(e, { x: -18, y: -69, rot: -0.03, s: 1.08 }, () => coat(e, { whose: 'good' }));
  // with love, and sensibly
  put(e, { x: -43, y: -13, rot: 0.14 }, () => {
    for (const s of [-1, 1]) twine(e, S.curve(S.pts(24, -20, 14, -14 + s * 3, 0, -13)), 1.9, 0xd9a03c);
    e.fabric(S.pts(-7, -14, 7, -14, 14, -7, 14, 22, -14, 21, -14, -7), { color: C.cream, weave: Weave.Felt, puff: 3, lift: 0.8, shadow: 1, pitch: 1.1 });
    e.satinPath(S.ellipse(0, -8, 2.6, 2.6, 0, 12), 1.7, 0xd9a03c, { w: 1.4, closed: true, shadow: 0.2 });
    hand(e, '18', 0.2, 16, 16, C.plum, { align: 'center', w: 2.9, shake: 0.6 });
  });
  // it would have been about this big, and the sleeve is the right height for it
  const W = 80, H = 42, chalk: Rgb = 0xf7e3b2, o = { w: 2.6, len: 7.6, gap: 3.8, shadow: 0.7, gloss: 0.6 };
  put(e, { x: 47, y: 66, rot: 0.05 }, () => {
    const dash = (p: S.Shape, closed = false): void => { e.run(p.map((v, i) => v + (i & 1 ? 1.7 : 1.2)), 0x3f3048, { ...o, w: 2.6, closed, shadow: 0 }); e.run(p, dyed(chalk, 0.04), { ...o, closed }); };
    dash(S.rect(-W / 2, -H / 2, W, H, 7), true);
    for (const s of [-1, 1]) dash(S.pts(s * (W / 2 - 14), -H / 2 + 4, s * (W / 2 - 14), H / 2 - 3));
    // the handle, in a hand that is not there either
    dash(S.curve(S.pts(-15, -H / 2 - 1, -14, -H / 2 - 9, -6, -H / 2 - 12, 6, -H / 2 - 12, 14, -H / 2 - 9, 15, -H / 2 - 1)));
  });
};

/** From the top. She has not mentioned the last one to anybody. */
const pocketful: Recipe = (e) => {
  const cloth: Rgb = 0x2f5b4c, brass = metal('brass'), steel = metal('steel'), yarn = ramp([[0, 0xf4695a], [0.45, 0xd2332e], [1, 0x861a20]]), skin: Rgb = 0xf3e2c4, rim = -10;
  // underneath, and a bit squashed
  const hx = 6, hy = -34;
  const face = S.blob(S.pts(hx - 37, hy + 3, hx - 33, hy - 20, hx, hy - 32, hx + 33, hy - 20, hx + 37, hy + 3, hx + 28, hy + 30, hx, hy + 36, hx - 28, hy + 30), 6);
  const mop = S.blob(S.pts(hx - 47, hy + 26, hx - 47, hy - 14, hx - 26, hy - 38, hx, hy - 44, hx + 25, hy - 38, hx + 46, hy - 14, hx + 47, hy + 26, hx, hy + 30), 5);
  pelt(e, mop, (_x, y, r) => yarn(clamp01(0.5 + (y - hy + 10) / 120 + (r - 0.5) * 0.4)), (x, y) => Math.atan2(y - hy + 60, (x - hx) * 1.6), { w: 3.2, len: 13, lie: Math.PI / 2, but: S.pts(hx - 30, hy - 14, hx + 30, hy - 14, hx + 34, hy + 40, hx - 34, hy + 40), shadow: 0.35 });
  e.fabric(face, { color: skin, weave: Weave.Linen, puff: 26, lift: 0.9, shadow: 0.7, pitch: 1.9 });
  for (const s of [-1, 1]) e.satin(S.ellipse(hx + s * 25, hy + 14, 7, 4.8), dyed(0xe39a88, 0.06), 0.35, { w: 1.7, shadow: 0.1 });
  for (const [x0, y0, x1, y1, w, k, d] of [[2, -42, -40, 8, 17, -11, 0.1], [2, -42, 41, 6, 17, 11, 0.1], [0, -42, -27, -10, 15, -7, 0], [2, -42, 26, -12, 15, 7, 0.02], [0, -42, -11, -15, 13, -3, 0.04], [2, -42, 12, -17, 13, 3, 0]] as const)
    e.satinPath(S.curve(S.pts(hx + x0, hy + y0, hx + (x0 + x1) / 2 + k, hy + (y0 + y1) / 2, hx + x1, hy + y1)), (t) => w * (1 - t * 0.8), (_x, y, r) => yarn(clamp01(d + (y - hy + 44) / 74 + (r - 0.5) * 0.3)), { w: 2.4, slant: 1.5, shadow: 0.5 });
  // bus fare: enough to get home
  put(e, { x: 62, y: -30, rot: 0.3 }, () => {
    paper(e, 34, 58, { c: 0xe7d6a8, puff: 2, shadow: 1, deckle: 1 });
    e.back(S.rect(-13, -24, 26, 40, 1), 0x9c4038, { w: 1.5, len: 5, closed: true, shadow: 0 });
    hand(e, '18p', 0, -8, 12, 0x9c4038, { align: 'center', w: 2.2, shake: 0.6 });
  });
  // lipstick, with the lid off, which will be a thing to find out about later
  put(e, { x: -52, y: -24, rot: -0.16 }, () => {
    const st = S.pts(-7, -18, -7, -40, -2, -52, 5, -54, 7, -46, 7, -18);
    felt(e, st, 0xc4574f, { puff: 5, shadow: 1 });
    e.satin(st, (x, y, r) => shade(0xc4574f, 0.09 - (x + 4) * 0.011 + (y < -42 + x ? 0.07 : 0) + (r - 0.5) * 0.04), 1.571, { w: 2, len: 22, gloss: 1, shadow: 0.1 });
    tube(e, S.rect(-9, -22, 18, 16), brass, { w: 2, gloss: 1, shadow: 1 });
    tube(e, S.rect(-11, -8, 22, 40), rounded(0x4b3a52, 1.5), { w: 2.2, gloss: 1, shadow: 1 });
    tube(e, S.rect(-11.6, -9, 23.2, 4), brass, { w: 1.8, gloss: 1, shadow: 0.7 });
  });
  // the pocket
  const bag = [...S.curve(S.pts(-76, rim, -78, 30, -72, 72)), ...S.curve(S.pts(-72, 72, -60, 86, -40, 89)), ...S.curve(S.pts(40, 90, 62, 87, 74, 72)), ...S.curve(S.pts(74, 72, 80, 30, 78, rim - 1))];
  e.fabric(bag, { color: cloth, weave: Weave.Felt, puff: 20, lift: 0.95, shadow: 1, pitch: 1.9 });
  turn(e, bag, dyed(shade(cloth, -0.13), 0.04), { depth: 18, w: 2.5 });
  turn(e, bag, dyed(shade(cloth, 0.08), 0.04), { depth: 9, w: 2.2, toward: LIT, wrap: 0.3 });
  for (const p of [S.pts(-26, 16, -22, 40, -30, 66), S.pts(22, 16, 28, 38, 24, 62), S.pts(48, 14, 50, 30, 46, 44)]) { ink(e, S.curve(p), shade(cloth, -0.13), { w: 3.4, even: 0.2, shadow: 0 }); ink(e, S.curve(p.map((v, i) => v - (i & 1 ? 0 : 3))), shade(cloth, 0.09), { w: 2.2, even: 0.2, shadow: 0 }); }
  e.run(S.curve(S.pts(-70, 10, -71, 36, -66, 68, -56, 79, -38, 82.6, 38, 83.6, 57, 80, 67, 68, 73, 34, 72, 10)), 0x8fae92, { w: 1.9, len: 5, gap: 3.6, shadow: 0.1 });
  const lip = S.pts(-81, rim - 6, 82, rim - 7, 83, rim + 15, -81, rim + 16);
  e.fabric(lip, { color: 0x1f3f38, weave: Weave.Velvet, puff: 8, lift: 1, shadow: 1, pitch: 1.6 });
  turn(e, lip, dyed(0x4d7c6c, 0.05), { depth: 7, w: 2.1, toward: -1.571, lay: 1.571, wrap: 0.5 });
  e.run(S.pts(-77, rim + 11.4, 79, rim + 10.6), 0x8fae92, { w: 1.7, len: 4.6, gap: 3.4, shadow: 0 });
  for (const s of [-1, 1]) for (const d of [-3, 0, 3]) e.line(s * 73 + d, rim + 1, s * 73 + d * 0.6, rim + 9, 0xd9a03c, { w: 1.8, shadow: 0.4 });
  // keys: hooked over the edge, where a hand can find them in the dark
  e.satinPath(S.ellipse(-22, 4, 14, 15, 0, 34), 3.6, (x, y) => steel(clamp01(0.4 + (x + 22 + y - 4) / 50)), { w: 1.9, closed: true, gloss: 1, shadow: 1 });
  const key = (x: number, y: number, a: number, l: number, m: (t: number) => Rgb, teeth: readonly number[]): void => put(e, { x, y, rot: a }, () => {
    e.satinPath(S.ellipse(0, 9, 8.6, 9, 0, 26), 5.4, (px, py, r) => m(clamp01(0.42 + (px + py - 9) / 34 + (r - 0.5) * 0.1)), { w: 1.9, closed: true, gloss: 1, shadow: 0.9 });
    tube(e, S.rect(-2.8, 18, 5.6, l), m, { w: 1.8, gloss: 1, shadow: 0.9 });
    tube(e, S.rect(-4.4, 18, 8.8, 4, 1), m, { w: 1.8, gloss: 1, shadow: 0.6 });
    teeth.forEach((t, i) => e.satin(S.rect(1, 18 + l - 4 - i * 6, t, 4.4), (_x, _y, r) => m(0.4 + r * 0.2), 0, { w: 1.7, gloss: 1, shadow: 0.8 }));
  });
  key(-25, 15, 0.2, 31, brass, [10, 7]);
  key(-15, 16, -0.42, 25, steel, [7, 5, 7]);
  // both of them
  e.button(hx - 15, hy - 2, 9, 0x2a1f20, 2, 0.5, 0x5b4c4c, { shadow: 0.9 });
  e.button(hx + 15, hy - 3, 10, 0x3d6ea3, 4, 0.3, C.cream, { shadow: 0.9 });
};

/** They are quite nice tights. Somebody has darned them. */
const terms: Recipe = (e) => {
  const inkc: Rgb = 0x3a3344, brick: Rgb = 0x9c4038, hose: Rgb = 0x5f918c, wool: Rgb = 0xd9a03c;
  put(e, { x: -26, y: 5, rot: -0.04 }, () => {
    paper(e, 122, 164, { c: 0xf5ead0, puff: 3, shadow: 1 });
    // the letterhead: one glad, one sorry
    company(e, -35, -61);
    for (const [y, x1, w] of [[-67, 26, 2.6], [-60, 14, 1.5], [-54.6, 18, 1.5]] as const) e.back(S.pts(-11, y, x1, y), brick, { w, len: 7, shadow: 0 });
    // typed, on a machine with a low e
    const typed = (t: string, x: number, y: number, sz: number): void => { [...t].forEach((ch, i) => { if (ch !== ' ') hand(e, ch, x + i * sz * 0.72 + (sz * 0.7 - handWidth(ch, sz)) / 2, y + (ch === 'e' ? 1.3 : 0) + (e.rnd() - 0.5) * 0.7, sz, inkc, { w: 1.9, shake: 0.3 }); }); };
    typed('Dear Miss Marsh,', -53, -34, 9.4);
    typed('12 weeks', -44, -9, 11);
    // folded, to go in an envelope
    for (const v of [-26, 28]) { e.back(S.curve(S.pts(-59, v, 0, v + 0.7, 59, v)), 0xdac9a4, { w: 1.6, len: 19.5, shadow: 0, gloss: 0.1 }); e.back(S.curve(S.pts(-59, v + 1.7, 0, v + 2.4, 59, v + 1.7)), C.milk, { w: 1.3, len: 19.5, shadow: 0, gloss: 0.1 }); }
    typed('16 towns', -44, 7, 11);
    typed('£90 a week', -44, 23, 11);
    ink(e, S.curve(S.pts(-40, 72, -32, 64, -28, 72, -20, 64, -14, 73, -4, 66, 8, 71, 24, 68)), 0x38507c, { w: 2.2, even: 0.6, shadow: 0 });
    typed('Bring own tights', -53, 47, 9.6);
    ink(e, S.curve(S.pts(-54, 53, -10, 51.6, 30, 52.6, 58, 51)), inkc, { w: 2.2, even: 0.9, shadow: 0 });
  });
  // over the corner, out of the wash: nobody in them
  const cloth = { color: hose, weave: Weave.Knit, puff: 5, lift: 0.85, shadow: 1, pitch: 1.7 };
  const leg = (p: S.Shape, k: number, foot: S.Shape): void => {
    const q = S.curve(p, 10), w = (t: number): number => 21 - t * 8 + Math.sin(t * 17 + k * 40) * 1, b = band(q, w, 5);
    for (const s of [foot, b]) {
      e.fabric(s, { ...cloth, color: shade(hose, k) });
      turn(e, s, dyed(shade(hose, k - 0.12), 0.03), { depth: 6, w: 1.9, wrap: 0.1, spacing: 2 });
      turn(e, s, dyed(shade(hose, k + 0.09), 0.03), { depth: 4.4, w: 1.8, toward: LIT, wrap: 0.3, spacing: 2 });
    }
    // creases, where knees used to be
    const n = q.length / 2;
    for (const [u, l] of [[0.44, 1], [0.49, -1], [0.88, 1], [0.93, -1], [0.97, 1]] as const) { const i = Math.floor(u * n) * 2, x = q[i]!, y = q[i + 1]!, h = w(u) * 0.42; ink(e, S.curve(S.pts(x - h * l, y - 1.6, x, y + 1.4, x + h * 0.4 * l, y + 0.4)), shade(hose, k - 0.15), { w: 2, even: 0.3, shadow: 0, len: 5 }); }
  };
  leg(S.pts(47, -66, 45, -34, 48, -4, 44, 24, 46, 44), -0.05, S.blob(S.pts(40, 40, 52, 40, 53, 48, 50, 60, 43, 73, 37, 76, 35, 70, 39, 58, 39, 48), 5));
  leg(S.pts(68, -66, 74, -36, 72, -4, 77, 26, 75, 54), 0.02, S.blob(S.pts(69, 50, 81, 50, 83, 58, 84, 70, 90, 82, 87, 88, 80, 87, 73, 76, 69, 62), 5));
  const pants = S.blob(S.pts(35, -84, 57, -87, 79, -84, 82, -70, 80, -56, 66, -50, 58, -58, 50, -49, 36, -54, 34, -70), 5);
  e.fabric(pants, { ...cloth, puff: 7 });
  turn(e, pants, dyed(shade(hose, -0.12), 0.04), { depth: 9, w: 2.1 });
  turn(e, pants, dyed(shade(hose, 0.09), 0.04), { depth: 6, w: 2, toward: LIT, wrap: 0.2 });
  ink(e, S.curve(S.pts(58, -80, 57, -68, 58, -57)), shade(hose, -0.17), { w: 2.4, even: 0.5, shadow: 0 });
  e.satinPath(S.curve(S.pts(34, -83, 57, -87, 80, -83)), 8, (_x, _y, r) => shade(hose, -0.09 + (r - 0.5) * 0.07), { w: 2.2, slant: 0, shadow: 0.7 });
  // the darn
  const dx = 73.6, dy = 4;
  for (let i = -3; i <= 3; i++) e.line(dx - 7.4, dy + i * 2.6, dx + 7.4, dy + i * 2.6 + 0.4, dyed(shade(wool, -0.1), 0.08), { w: 2, shadow: 0.2 });
  for (let i = -3; i <= 3; i++) for (let j = -3; j < 3; j += 2) e.line(dx + i * 2.3, dy + (j + (i & 1)) * 2.6 - 1, dx + i * 2.3, dy + (j + (i & 1)) * 2.6 + 2.8, dyed(shade(wool, 0.05), 0.08), { w: 2, shadow: 0.3 });
  ink(e, S.curve(S.pts(dx + 7, dy + 8, dx + 11, dy + 10, dx + 10, dy + 15)), wool, { w: 1.8, even: 0.8, len: 6, shadow: 0.4 });
};

/** It did not say a word. It is a very good listener, up to a size sixteen. */
const dummy: Recipe = (e) => {
  const X = -26, linen: Rgb = 0xdcc094, turned = rounded(0x8d5133, 1.2), brass = metal('brass'), seamc: Rgb = 0x8a6848;
  seat(e, X + 2, 86, 108, DUSK, { h: 5, n: 3 });
  // the stand
  for (const [x1, y1, c] of [[X + 3, 79, -0.08], [X - 38, 88, 0.02], [X + 39, 87, -0.03]] as const) e.satinPath(S.curve(S.pts(X, 70, lerp(X, x1, 0.5), 74, x1, y1)), (t) => 7.6 - t * 2, (_x, _y, r) => shade(C.conker, c + 0.03 + (r - 0.5) * 0.07), { w: 2, slant: 0.1, shadow: 0.8, gloss: 0.8 });
  tube(e, S.rect(X - 4.4, 48, 8.8, 25), turned, { w: 2, gloss: 0.9, shadow: 0.8 });
  for (const [y, w] of [[61, 15], [71, 13]] as const) e.satinPath(S.pts(X, y - 3, X, y + 3), w, (_x, _y, r) => shade(C.conker, 0.06 + (r - 0.5) * 0.05), { w: 1.9, slant: 0, gloss: 1, shadow: 0.8 });
  // the figure: a thirty-six, let out
  const half = S.curve(S.pts(9, -74, 14, -68, 30, -62, 42, -55, 44, -42, 46, -30, 42, -17, 30, 2, 27, 9, 33, 24, 45, 40, 47, 54), 7), body: S.Shape = [];
  for (let i = 0; i < half.length; i += 2) body.push(X + half[i]!, half[i + 1]!);
  for (let i = half.length - 2; i >= 0; i -= 2) body.push(X - half[i]!, half[i + 1]!);
  const wide = (y: number): number => { let b = 9; for (let i = 0; i + 3 < half.length; i += 2) if (half[i + 1]! <= y && half[i + 3]! >= y) b = lerp(half[i]!, half[i + 2]!, (y - half[i + 1]!) / Math.max(0.01, half[i + 3]! - half[i + 1]!)); return b; };
  // where the arms are not
  for (const s of [-1, 1]) { const a = S.xf(S.ellipse(0, 0, 7, 13, 0, 20), { x: X + s * 43, y: -44, rot: s * -0.12 }); felt(e, a, shade(linen, s < 0 ? -0.04 : -0.2), { puff: 4, shadow: 1 }); e.satin(a, dyed(shade(linen, s < 0 ? -0.06 : -0.2)), 1.5, { w: 2, len: 14, shadow: 0.1 }); e.back(a, seamc, { w: 1.8, len: 4.4, closed: true, shadow: 0.1 }); }
  felt(e, body, linen, { puff: 14, shadow: 1 });
  const round = rounded(linen, 1.15);
  e.satin(body, (x, y, r) => { const u = (x - X) / wide(y), bust = 0.07 * Math.exp(-(((Math.abs(x - X) - 19) / 13) ** 2) - ((y + 36) / 11) ** 2) - 0.09 * Math.exp(-(((x - X) / 40) ** 2) - ((y + 15) / 7) ** 2) - 0.05 * smoothstep(38, 54, y); return shade(round(clamp01(0.5 + u * 0.5 + (r - 0.5) * 0.06)), bust + (r - 0.5) * 0.03); }, 0, { w: 2.5, len: 30, gloss: 0.4, shadow: 0.1 });
  // seams: middle, sides, waist
  for (const k of [-0.55, 0.02, 0.6]) { const p: S.Shape = []; for (let y = k === 0.02 ? -72 : -60; y <= 53; y += 4) p.push(X + wide(y) * (k + (k > 0.1 ? -0.16 : k < 0 ? 0.16 : 0) * Math.max(0, (-y - 30) / 30)), y); ink(e, S.curve(p, 3), seamc, { w: 2, even: 0.8, shadow: 0 }); }
  e.run(S.curve(S.pts(X - 27.4, 6, X, 11, X + 27.4, 6)), 0x2e4066, { w: 2.2, len: 5, gap: 3, shadow: 0.1 });
  e.satinPath(S.curve(S.pts(X - 47, 52, X, 58, X + 47, 52)), 7, (x, _y, r) => shade(0x9c7a52, 0.05 - (x - X) * 0.0016 + (r - 0.5) * 0.05), { w: 2.1, slant: 0, shadow: 0.7 });
  // where the head would be
  tube(e, S.pts(X - 9.4, -79, X + 9.4, -79, X + 10.6, -71, X - 10.6, -71), brass, { w: 1.9, gloss: 1, shadow: 0.8 });
  const knob = S.blob(S.pts(X - 9, -78, X - 7, -83, X, -91, X + 7, -83, X + 9, -78), 5);
  felt(e, knob, C.conker, { puff: 6, shadow: 0.8 });
  tube(e, knob, turned, { w: 2, gloss: 1, shadow: 0.1 });
  // a tape measure, for moral support
  const tape = (p: S.Shape): void => {
    const q = S.curve(p, 9), b = band(q, 7.6, 4), n = q.length;
    felt(e, b, 0xf0cf74, { puff: 2, shadow: 1 });
    e.satinPath(q, 7.4, dyed(0xf0cf74, 0.05), { w: 2.4, slant: 0, shadow: 0.1 });
    S.resample(q, 5.4).forEach((v, i) => { const l = i % 4 ? 3 : 6; e.line(v.x - v.ty * 3.7, v.y + v.tx * 3.7, v.x - v.ty * (3.7 - l), v.y + v.tx * (3.7 - l), 0x5a4a50, { w: 1.4, shadow: 0 }); });
    e.satinPath(S.pts(q[n - 4]!, q[n - 3]!, q[n - 2]!, q[n - 1]!), 9, (x) => brass(clamp01(0.4 + (x - q[n - 2]!) / 14)), { w: 1.7, slant: 0, gloss: 1, shadow: 0.5 });
  };
  tape(S.pts(X + 9, -70, X + 18, -58, X + 21, -38, X + 17, -20));
  tape(S.pts(X - 9, -70, X - 18, -58, X - 21, -36, X - 15, -8, X - 19, 30));
  // the speech, so far
  put(e, { x: 45, y: 18, rot: 0.09 }, () => {
    paper(e, 80, 84, { c: C.cream, puff: 3, shadow: 1, torn: true });
    const line = (y: number): void => void e.back(S.pts(-37, y + 2.6, 37, y + 2.2), 0xb4c3cc, { w: 1.3, len: 9, shadow: 0 });
    for (const y of [-13, 3]) line(y);
    const pen: Rgb = 0x3a4a78, tries = [["I've got", 3], ["It's only", 19], ["You're not", 34]] as const;
    hand(e, 'Mum,', -34, -14, 18, pen, { w: 3, slope: 0.12 });
    for (const y of [19, 34]) line(y);
    tries.forEach(([t, y]) => hand(e, t, -33, y, 10.6, pen, { w: 1.8, slope: 0.12, track: -0.6 }));
    tries.forEach(([t, y], i) => { const w = handWidth(t, 10.6, -0.6); for (const d of i === 1 ? [-4.8, -1.4] : [-3.6]) ink(e, S.curve(S.pts(-36, y + d, -33 + w * 0.5, y + d - 1.6 + e.rnd() * 2, -33 + w + 4, y + d + e.rnd())), pen, { w: 2.4, even: 0.8, shadow: 0 }); });
  });
  for (const x of [64, 68.6, 73.4, 78]) e.line(x, 52, x + 1.4, 52.6, 0x3a4a78, { w: 2.2, shadow: 0 });
  put(e, { x: 24, y: -20, rot: -1.0 }, () => pin(e, 18, 0x35606e));
};

export const THEATRE_B: Record<string, Recipe> = {
  'theatre.spotlight': spotlight, 'theatre.earring': earring, 'theatre.lipstick': lipstick, 'theatre.jacket': jacket, 'theatre.clarinet': clarinet, 'theatre.stair': stair, 'theatre.scarf': scarf, 'theatre.horse': horse, 'theatre.playbill': playbill, 'theatre.ostend': ostend, 'theatre.trains': trains, 'theatre.coat': goodcoat, 'theatre.pocket': pocketful, 'theatre.terms': terms, 'theatre.dummy': dummy,
};
