import type { Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp, smoothstep } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { type Emb, type FabricOpts, type Paint, Print, Weave } from '../emb.ts';
import { letter } from '../lettering.ts';
import * as S from '../shape.ts';
import { C, LIT, band, coat, drape, edge, felt, foliage, fuzz, grass, hand, hatch, hoop, ink, linnet, metal, paper, pelt, pencil, pin, pot, put, quaver, rounded, seat, tube, turn, twine, water, wicker, wood } from './kit.ts';

/** Monday's are shirt buttons. By Friday there is a sleeve, and it is feeling about for the rest of itself. */
const coats: Recipe = (e) => {
  const wool: Rgb = 0x3d4b66, lining: Rgb = 0xd9b26a, horn: Rgb = 0x6b4433;
  seat(e, 0, 80, 176, 0x4f5a48, { h: 8, n: 2 });
  put(e, { x: -61, y: 80, rot: -0.03 }, () => pot(e, 50, 42));
  put(e, { x: -9, y: 84, rot: 0.02 }, () => pot(e, 56, 51, 0xb5633f));
  // the lolly stick
  put(e, { x: -71, y: 39, rot: -0.1 }, () => {
    const s = S.pts(-9.4, 0, -9.8, -66, -8, -74, -3, -78.6, 3, -78.8, 8, -74.6, 9.6, -66, 9, 0);
    wood(e, s, 0xecd3a2, { grain: 1.57, gap: 3.6, puff: 4 });
    [...'COATS'].forEach((ch, i) => hand(e, ch, 0, -57.5 + i * 12.9, 10.4, C.ink, { align: 'center', w: 2.2, shake: 1.6 }));
  });
  /** A button on a stalk, with two leaves to be getting on with. */
  const sprout = (x: number, y: number, h: number, r: number, c: Rgb, thread: Rgb, lean: number): void => {
    const tx = x + lean, ty = y - h, st = S.curve(S.pts(x, y, x - lean * 0.4, y - h * 0.4, tx, ty));
    e.stem(st, C.moss, { w: r * 0.32, len: 7 });
    foliage(e, x - lean * 0.25, y - h * 0.3, r * 1.9, r * 1.1, -2.6, { c: C.leaf, curl: 0.4, w: 1.8 });
    foliage(e, x - lean * 0.2, y - h * 0.42, r * 2.1, r * 1.15, -0.55, { c: C.leaf, curl: -0.4, w: 1.8 });
    e.button(tx, ty, r, c, 4, 0.5 + lean, thread, { shadow: 1 });
  };
  sprout(-45, 38, 25, 7.4, C.milk, C.slate, 2);
  sprout(-9, 34, 41, 13.4, horn, C.butter, -4);
  // and this one's nearly ready
  put(e, { x: 50, y: 85, rot: 0.015 }, () => pot(e, 78, 62));
  const arm = S.curve(S.pts(50, 23, 55, 0, 58, -20, 52, -42, 40, -58)), sleeve = band(arm, (t) => 45 - 8 * t);
  e.fabric(sleeve, { color: wool, weave: Weave.Felt, puff: 16, lift: 0.95, shadow: 0.9, pitch: 2 });
  turn(e, sleeve, shade(wool, -0.09), { depth: 17, w: 2.4, wrap: 0 });
  turn(e, sleeve, shade(wool, 0.09), { depth: 8, w: 2.2, toward: LIT, wrap: 0.3 });
  for (const [a, b, c, d, f, g] of [[76, -20, 62, -14, 50, -17], [77, -10, 64, -5, 54, -7], [31, -34, 42, -26, 52, -27]] as const) ink(e, S.curve(S.pts(a, b, c, d, f, g)), shade(wool, -0.12), { w: 2.8, even: 0.3 });
  // the earth coming up with it
  for (let i = 0; i < 46; i++) { const u = (i % 23) / 11 - 1 + (e.rnd() - 0.5) * 0.1, x = 50 + u * 34, y = 24 + Math.sqrt(Math.max(0, 1 - u * u)) * 5 - (i < 23 ? 5 * e.rnd() : 0); e.knot(x, y, 2 + e.rnd() * 1.7, shade(0x4d382f, e.rnd() * 0.12), { shadow: 0.7 }); }
  // the cuff: turned back, lined, nobody in it
  put(e, { x: 38, y: -61, rot: -0.86 }, () => {
    const mouth = S.ellipse(0, -10, 25, 9.4, 0, 30), cuff = [...S.arc(0, -10, 25.4, 9.4, Math.PI, 0, 16), ...S.arc(0, 15, 24, 7, 0, Math.PI, 14)];
    felt(e, mouth, 0x5a4632, { puff: 3, shadow: 1 });
    e.satin(mouth, (x, y, r) => shade(lining, -0.3 - (y + 10) * 0.02 + x * 0.002 + (r - 0.5) * 0.05), 0.08, { w: 2.1, gloss: 0.9, shadow: 0.2 });
    hoop(e, 0, -10, 25, 9.4, 3, () => shade(wool, 0.07), 'back', { w: 2 });
    e.fabric(cuff, { color: shade(wool, 0.03), weave: Weave.Felt, puff: 8, lift: 0.9, shadow: 1, pitch: 2 });
    turn(e, cuff, shade(wool, -0.09), { depth: 10, w: 2.2 });
    hoop(e, 0, -9.4, 25.2, 9.4, 4, () => shade(wool, 0.12), 'front', { w: 2 });
    e.run(S.arc(0, 3.4, 23.6, 7.2, Math.PI * 0.96, Math.PI * 0.04, 18), 0x93a0b8, { w: 1.5, len: 4, gap: 3, shadow: 0 });
    for (const x of [-13, 0, 13]) e.button(x, 5 + Math.sqrt(1 - (x / 25) ** 2) * 4, 4.9, horn, 4, 0.4 + x, C.butter, { shadow: 1 });
  });
};

/** Two tyre marks, weaving about each other all the way back to the gate. Nobody has got it. */
const bicycle: Recipe = (e) => {
  const paint: Rgb = 0x4f8f8a, dark = shade(paint, -0.13), lit = shade(paint, 0.1), tyre: Rgb = 0x40343c, steel = metal('steel'), brass = metal('brass');
  // where it has been
  const way = S.curve(S.pts(-54, -50, -46, -36, -58, -20, -76, -4, -72, 12, -56, 26, -62, 42, -80, 56, -74, 72, -46, 80, -16, 79), 12), q = S.resample(way, 3.2), n = q.length - 1;
  for (const s of [-1, 1]) {
    const p: S.Shape = [];
    q.forEach((v, i) => { const u = i / n, a = Math.sin(u * 11 + 0.9) * lerp(1.2, 7, u) * s; p.push(v.x - v.ty * a, v.y + v.tx * a); });
    e.run(p, s < 0 ? 0x5a4538 : 0xe3d2ac, { w: 2.6, len: 7.6, gap: 4, shadow: s < 0 ? 0.35 : 0.9 });
  }
  // the gate, left open
  put(e, { x: -53, y: -52, rot: -0.02 }, () => {
    for (const x of [-15, 13]) { e.satinPath(S.pts(x, 2, x, -28), 5, (_x, _y, r) => shade(C.oat, -0.04 + (r - 0.5) * 0.07), { w: 1.9, slant: 0.05, shadow: 0.8 }); e.knot(x, -30, 2.9, C.oat); }
    for (const [y0, y1] of [[-20, -23], [-7, -5]] as const) e.satinPath(S.pts(-13, y0, -31, y1), 3, 0xcfc3ab, { w: 1.6, slant: 0, shadow: 0.7 });
    for (let i = 0; i < 4; i++) { const x = -16.4 - i * 4.4; e.satinPath(S.pts(x, -2 + i * 0.7, x, -24 - i * 1.2), 3.2, C.milk, { w: 1.6, slant: 0.05, shadow: 0.8 }); }
    grass(e, -30, 20, 2, { h: 7, every: 6 });
  });
  put(e, { x: 24, y: 78, rot: -0.1, s: 0.94 }, () => {
    const R = 30, A: [number, number] = [-41, -31], F: [number, number] = [45, -31], B: [number, number] = [-3, -25], T: [number, number] = [-17, -66], H: [number, number] = [28, -78], G: [number, number] = [31, -64];
    const wheel = (x: number, y: number, k: number): void => {
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI + 0.2, c = Math.cos(a) * k, s = Math.sin(a); e.line(x - c * (R - 3), y - s * (R - 3), x + c * (R - 3), y + s * (R - 3), (_x, _y, r) => shade(C.pewter, (r - 0.5) * 0.15), { w: 1.2, shadow: 0.2, gloss: 0.9 }); }
      e.satinPath(S.ellipse(x, y, R * k, R, 0, 40), 6.6, (_x, yy, r) => shade(tyre, 0.05 - (yy - y) * 0.001 + (r - 0.5) * 0.06), { w: 2.6, closed: true, slant: 0.15, shadow: 0.8 });
      ink(e, S.ellipse(x, y, (R - 4.6) * k, R - 4.6, 0, 34), (_x, yy) => steel(clamp01(0.3 + (yy - y + R) / 120)), { closed: true, w: 2, len: 11, even: 0.9, gloss: 1 });
      e.knot(x, y, 3.6, C.slate, { shadow: 0.6 });
    };
    const bar = (p: S.Shape, w: number, c: Paint = (_x, _y, r) => shade(paint, (r - 0.5) * 0.06)): void => {
      e.stem(p.map((v, i) => v + (i & 1 ? w * 0.42 : w * 0.3)), dark, { w: 2.6, len: 11, shadow: 0.7 });
      e.satinPath(p, w, c, { w: 2.2, slant: 0.1, gloss: 0.8, shadow: 0.4 });
    };
    wheel(A[0], A[1], 1);
    wheel(F[0], F[1], 0.72);
    // frame
    bar(S.pts(A[0], A[1], B[0], B[1]), 3.4);
    bar(S.pts(A[0], A[1], T[0], T[1]), 3.4);
    bar(S.pts(B[0] + 1, B[1], T[0] - 1.6, T[1] - 5), 5.2);
    bar(S.curve(S.pts(B[0], B[1], 8, -34, 21, -52, H[0] + 1, H[1] + 7)), 6);
    bar(S.curve(S.pts(-8, -40, 4, -48, 18, -62, H[0], H[1] + 2)), 5);
    bar(S.curve(S.pts(H[0] - 1, H[1] - 4, G[0], G[1], 37, -50, F[0], F[1])), 5.4);
    // mudguards
    for (const [x, y, k, a, b] of [[A[0], A[1], 1, Math.PI * 1.02, Math.PI * 1.74], [F[0], F[1], 0.72, Math.PI * 1.14, Math.PI * 1.9]] as const) e.satinPath(S.arc(x, y, (R + 5) * k, R + 5, a, b, 16), 4, (_x, yy, r) => shade(C.cream, -0.02 - (yy - y + R) * 0.004 + (r - 0.5) * 0.04), { w: 1.8, slant: 0.05, shadow: 0.8, gloss: 0.8 });
    e.bead(A[0] - 33.6, A[1] - 10, 3, C.madder);
    // chain, crank, pedals: going round by themselves
    ink(e, S.pts(A[0], A[1] - 4, B[0], B[1] - 7), C.slate, { w: 1.6, even: 0.8 });
    ink(e, S.pts(A[0], A[1] + 4, B[0], B[1] + 7), C.slate, { w: 1.6, even: 0.8 });
    e.satinPath(S.ellipse(B[0], B[1], 6.6, 6.6, 0, 20), 3.4, (x, y) => steel(clamp01(0.4 + (x + y + 25) / 30)), { w: 1.6, closed: true, gloss: 1, shadow: 0.7 });
    e.line(B[0], B[1], B[0] + 9, B[1] + 13, C.pewter, { w: 2.8, gloss: 1, shadow: 0.7 });
    e.line(B[0], B[1], B[0] - 9, B[1] - 12, C.pewter, { w: 2.4, gloss: 1, shadow: 0.4 });
    for (const [x, y] of [[B[0] + 11, B[1] + 14], [B[0] - 11, B[1] - 13]] as const) e.satinPath(S.pts(x - 5.6, y + 0.6, x + 5.6, y - 0.6), 4, tyre, { w: 1.7, slant: 0, shadow: 0.7 });
    // saddle
    e.satinPath(S.pts(T[0] - 1, T[1] - 2, T[0] - 3, T[1] - 11), 3.6, C.pewter, { w: 1.7, gloss: 1 });
    const sad = S.blob(S.pts(-35, -83, -26, -85, -12, -81, -1, -80, 1, -77, -9, -75.4, -22, -73, -33, -74), 5);
    felt(e, sad, C.conker, { weave: Weave.Leather, puff: 6, shadow: 1 });
    turn(e, sad, shade(C.conker, -0.13), { depth: 5, w: 1.8 });
    ink(e, S.curve(S.pts(-32, -82, -22, -83, -10, -79.6)), shade(C.conker, 0.16), { w: 1.8, even: 0.4, shadow: 0 });
    // the basket, with what's left in it
    const bk = S.pts(39, -86, 68, -89, 64, -65, 42, -63);
    wicker(e, bk, C.biscuit, { every: 6.6, row: 4.2 });
    twine(e, S.curve(S.pts(37, -86, 53, -88.4, 70, -89)), 3.2, C.biscuit);
    // handlebars, turned further than they should be
    e.satinPath(S.pts(27, -80, 25, -95), 4, C.pewter, { w: 1.8, gloss: 1, shadow: 0.6 });
    const hb = S.curve(S.pts(3, -98, 12, -103, 25, -96, 38, -99, 47, -108));
    e.satinPath(hb, 3.8, (x, _y, r) => steel(clamp01(0.32 + (x - 3) / 160 + (r - 0.5) * 0.2)), { w: 1.8, gloss: 1, shadow: 0.8 });
    // ribbons: the only part that's enjoying it
    for (const [x, y, l, c, k] of [[3, -97, 40, C.rose, 1], [3, -96, 33, C.butter, -1], [48, -109, 46, C.butter, 1], [48, -109, 37, C.rose, -1]] as const) ink(e, S.curve(S.pts(x, y, x - l * 0.34, y - 5 * k, x - l * 0.66, y + 4 * k + 2, x - l, y + (k > 0 ? -6 : 9))), c, { w: 3.8, even: 0.6, gloss: 0.9, shadow: 0.7, len: 8 });
    for (const [x0, y0, x1, y1] of [[1, -96.6, 10, -102.4], [49.6, -110, 41, -102]] as const) e.satinPath(S.pts(x0, y0, x1, y1), 6.4, (_x, _y, r) => shade(C.madder, (r - 0.5) * 0.06), { w: 1.8, slant: 0.05, shadow: 0.8 });
    e.bead(18, -103.6, 4.2, (_x, _y) => brass(0.36));
  });
  grass(e, -34, 88, 80, { h: 10, every: 6.6 });
};

/** Judged on size, shape and finish. The judge was very taken with the finish. */
const marrow: Recipe = (e) => put(e, { x: 5.5, y: -3, s: 0.93 }, () => {
  const cloth: Rgb = 0xf1e6cf;
  // the trestle, and a paper cloth on it
  for (const [x, s] of [[-56, 1], [54, -1]] as const) for (const k of [-1, 1]) e.satinPath(S.pts(x - k * 11, 56, x + k * 13 + s, 91), 5.4, (_x, y, r) => shade(C.conker, (y - 70) * -0.004 + (r - 0.5) * 0.07), { w: 2.2, slant: 0.05, shadow: 0.9 });
  const top = S.pts(-76, -12, 75, -14, 88, 46, -89, 48);
  e.fabric(top, { color: cloth, print: Print.Gingham, color2: 0xbcd0c0, scale: 15, puff: 3, lift: 0.5, shadow: 0.8 });
  const drop = [...S.pts(-89, 47, 88, 45), ...Array.from({ length: 13 }, (_, i) => { const x = 88 - i * 14.75; return i % 2 ? [x + 3, 63, x, 66, x - 3, 63] : [x, 60]; }).flat()];
  e.fabric(drop, { color: shade(cloth, -0.05), print: Print.Gingham, color2: 0xa9c0ae, scale: 15, puff: 4, lift: 0.7, shadow: 1 });
  e.back(S.curve(S.pts(-89, 47.4, 0, 46.8, 88, 45.4)), 0x9db3a0, { w: 1.7, len: 6, shadow: 0 });
  const outline = (L: number, H: number): S.Shape => S.blob(S.pts(-L, 1, -L * 0.86, -H * 0.66, -L * 0.44, -H * 0.96, 0, -H, L * 0.5, -H * 1.04, L * 0.88, -H * 0.74, L, -H * 0.05, L * 0.9, H * 0.62, L * 0.5, H * 0.92, 0, H * 0.96, -L * 0.5, H * 0.86, -L * 0.88, H * 0.58), 6);
  /** How far down the side: 0 the top, 1 the underneath. */
  const lat = (x: number, y: number, L: number, H: number): number => clamp01(0.5 + y / (2 * H * Math.sqrt(Math.max(0.12, 1 - (x / L) ** 2 * 0.92))));
  const card = (w: number, t: string, x: number, y: number, a: number): void => put(e, { x, y, rot: a }, () => { e.line(-w * 0.3, 11, -w * 0.3 - 5, 14, 0x8a7a66, { w: 3, shadow: 0 }); paper(e, w, 23, { puff: 2 }); hand(e, t, 0, 5.6, 11.4, C.ink, { align: 'center', w: 2.2 }); });
  // second: a marrow
  put(e, { x: -23, y: -29, rot: -0.07 }, () => {
    const L = 61, H = 28, p = outline(L, H), bands = ramp([[0, 0x5f8145], [1, 0x3f5f3a]]);
    e.satinPath(S.curve(S.pts(-60, 0, -70, -5, -79, -4)), (t) => 9 - t * 1.6, (_x, _y, r) => shade(0x93a05c, (r - 0.5) * 0.1), { w: 2, shadow: 0.9 });
    felt(e, p, 0x6e8f4e, { puff: 24, lift: 1, shadow: 1 });
    e.satin(p, (x, y, r) => {
      const v = lat(x, y, L, H), s = Math.sin(v * 22 + Math.sin(x * 0.22) * 0.8 + Math.sin(x * 0.61) * 0.35), pale = s > 0.25 + (r - 0.5) * 0.5;
      return shade(pale ? mix(0xd9d796, 0xb4bd6e, v) : bands(v), 0.05 - Math.abs(v - 0.3) * 0.14 + (r - 0.5) * 0.05);
    }, 0, { w: 2.4, len: 26, gloss: 0.7, shadow: 0.15 });
    turn(e, p, 0x334f35, { depth: 10, w: 2 });
  });
  card(58, 'SECOND', 56, -40, 0.06);
  // first: green velvet, and very nicely made
  put(e, { x: 14, y: 13, rot: 0.045 }, () => {
    const L = 73, H = 34, p = outline(L, H), vel: Rgb = 0x3f7f57;
    e.satinPath(S.curve(S.pts(-70, -2, -82, -8, -93, -5)), (t) => 11 - t * 2, (_x, _y, r) => shade(0x9aa45f, (r - 0.5) * 0.08), { w: 2, shadow: 0.9 });
    e.fabric(p, { color: vel, weave: Weave.Velvet, puff: 34, lift: 1.1, shadow: 1 });
    // its stripes are sewn on
    for (const [k, w] of [[-0.86, 2.6], [-0.56, 4.4], [0.5, 4.6], [0.82, 3.2]] as const) {
      const q = S.curve(S.pts(-L * 0.95, k * H * 0.2, -L * 0.6, k * H * 0.8, 0, k * H * 0.99, L * 0.6, k * H * 0.84, L * 0.96, k * H * 0.12)), s = band(q, (t) => 1 + w * Math.sin(t * Math.PI) ** 0.7);
      e.fabric(s, { color: 0x9dbb6d, weave: Weave.Silk, puff: 2, lift: 0.8, gloss: 0.8, shadow: 0.7 });
      e.satin(s, (_x, y, r) => shade(0x9dbb6d, 0.03 - (y + 10) * 0.0022 + (r - 0.5) * 0.05), 0, { w: 2.1, len: 22, gloss: 0.8, shadow: 0.1 });
    }
    turn(e, p, shade(vel, -0.1), { depth: 14, w: 2.2 });
  });
  card(50, 'FIRST', -60, 38, -0.05);
  put(e, { x: 14, y: 13, rot: 0.045 }, () => {
    const cream: Rgb = 0xf6ecd4;
    // the zip. Undone a little at one end, for comfort
    const z = S.curve(S.pts(-66, 3, -40, 0.5, 0, -0.6, 38, 0.8, 65, 4)), tape = band(z, 13);
    e.fabric(tape, { color: 0x2f5b4c, weave: Weave.Linen, puff: 1, shadow: 0.8, pitch: 1.4 });
    const gape = S.blob(S.pts(4, -0.6, 22, -6, 44, -5, 62, 4, 46, 8, 24, 6), 6);
    felt(e, gape, shade(cream, -0.08), { puff: 6, shadow: 0.2 });
    const brass = metal('brass');
    S.resample(z, 3.6).forEach((v, i) => {
      if (v.x < 5) return void e.line(v.x - v.ty * 3.6, v.y + v.tx * 3.6, v.x + v.ty * 3.6, v.y - v.tx * 3.6, brass(i % 2 ? 0.32 : 0.6), { w: 2.5, gloss: 1, shadow: 0.5 });
      const u = (v.x - 5) / 58, o = Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.8) * 7.4;
      for (const s of [-1, 1]) e.line(v.x, v.y + s * o, v.x, v.y + s * (o + 4.4), brass(i % 2 ? 0.32 : 0.6), { w: 2.4, gloss: 1, shadow: 0.5 });
    });
    put(e, { x: 4, y: -0.6, rot: 1.9 }, () => {
      felt(e, S.pts(-5, -5, 5, -4, 4, 6, -4, 6), 0xc9973f, { weave: Weave.Silk, puff: 3, gloss: 1, shadow: 1 });
      e.satinPath(S.ellipse(12, 1, 8, 4.4, 0, 18), 2.8, (x) => brass(clamp01(0.2 + x / 40)), { w: 1.6, closed: true, gloss: 1, shadow: 0.8 });
    });
    // the wadding, having a look out
    const cloud = S.blob(S.pts(10, 2, 11, -9, 19, -13, 24, -23, 35, -25, 42, -18, 52, -17, 57, -7, 63, 3, 48, 7, 30, 6), 6);
    felt(e, cloud, shade(cream, -0.03), { puff: 12, lift: 1, shadow: 1 });
    pelt(e, S.offset(cloud, 1), (x, y, r) => shade(cream, -(y + 12) * 0.005 - (x - 34) * 0.0012 + (r - 0.6) * 0.13), () => e.rnd() * 6.283, { w: 2.1, len: 8.4, lie: 1.2, jitter: 1.4, shadow: 0.35, gloss: 0.12 });
  });
});

/** October to March. He has straw on his head and he would like to be brought up to date. */
const tortoise: Recipe = (e) => put(e, { x: -0.4, y: 1, s: 0.915 }, () => {
  const card: Rgb = 0xc99b66, shell: Rgb = 0x8a6236, hide: Rgb = 0x9c9a68, dark: Rgb = 0x57563a, pale: Rgb = 0xcfcb95, hay: readonly Rgb[] = [0xe6c778, 0xd3a94f, 0xf2dea0, 0xbb8f3f];
  const straw = (x: number, y: number, l: number, a: number, bend = 0): void => {
    const c = hay[Math.floor(e.rnd() * 4)]!, mx = x + Math.cos(a) * l * 0.55, my = y + Math.sin(a) * l * 0.55;
    e.line(x, y, mx, my, c, { w: 2.5, shadow: 0.6 });
    e.line(mx, my, mx + Math.cos(a + bend) * l * 0.45, my + Math.sin(a + bend) * l * 0.45, c, { w: 2.2, shadow: 0.6 });
  };
  seat(e, 2, 82, 160, 0x5b5468, { h: 7, n: 2 });
  // the flap at the back, and the straw behind him
  const flap = S.pts(-60, 6, 62, 4, 74, -12, -50, -12);
  felt(e, flap, shade(card, -0.12), { puff: 3, shadow: 0.9 });
  for (let i = 0; i < 12; i++) straw(i < 5 ? -64 + i * 5 : 44 + (i - 5) * 4.4, 8 - e.rnd() * 10, 16 + e.rnd() * 14, -1.57 + (e.rnd() - 0.5) * 2.2, (e.rnd() - 0.5) * 0.8);
  // the shell
  const dome = S.blob(S.pts(-36, 22, -40, -6, -24, -36, 6, -54, 38, -46, 62, -20, 68, 20), 7);
  felt(e, dome, shell, { puff: 34, lift: 1, shadow: 1 });
  e.satin(dome, (x, y, r) => shade(shell, 0.07 - Math.hypot(x + 4, y + 30) * 0.0025 + (r - 0.5) * 0.06), 0.1, { w: 2.6, len: 26, gloss: 0.6, shadow: 0.15 });
  /** One plate: rings, getting smaller, as a tortoise has. */
  const scute = (p: S.Shape, k: number, ring = true): void => {
    let cx = 0, cy = 0;
    for (let i = 0; i < p.length; i += 2) { cx += p[i]! / (p.length / 2); cy += p[i + 1]! / (p.length / 2); }
    const at = (s: number): S.Shape => p.map((v, i) => (i & 1 ? cy + (v - cy) * s : cx + (v - cx) * s));
    e.satin(at(0.82), (x, y, r) => shade(0xc79a4d, k - Math.hypot(x - cx + 4, y - cy + 4) * 0.006 + (r - 0.5) * 0.06), 0.5, { w: 2.8, gloss: 0.8, shadow: 0.4 });
    e.satin(at(0.36), shade(0x6d4a2b, k), 0.5, { w: 2.3, shadow: 0.1 });
    if (ring) ink(e, at(0.62), shade(0x8a6236, k), { closed: true, w: 1.6, len: 6.4, even: 0.9, shadow: 0 });
  };
  scute(S.pts(-10, -26, 8, -34, 25, -28, 26, -8, 8, 0, -9, -7), 0.03);
  scute(S.pts(29, -29, 45, -28, 55, -11, 47, 3, 30, -6), -0.03);
  scute(S.pts(-14, -25, -13, -6, -26, 2, -36, -8, -27, -28), 0.05);
  scute(S.pts(-8, -31, 8, -39, 5, -51, -8, -46, -18, -36), 0.08);
  scute(S.pts(13, -39, 27, -34, 41, -36, 32, -46, 17, -51), 0.03);
  scute(S.pts(50, 6, 58, -7, 66, 8, 64, 20, 52, 18), -0.07, false);
  scute(S.pts(8, 4, 26, -4, 45, 6, 44, 20, 10, 20), -0.03);
  scute(S.pts(-12, -2, 4, 5, 6, 20, -26, 20, -27, 6), 0);
  // more straw, up round his middle
  for (let i = 0; i < 34; i++) { const u = i / 33, x = -70 + u * 138; straw(x, 20 - e.rnd() * 5, 13 + e.rnd() * 13 + (u > 0.86 || u < 0.1 ? 8 : 0), -1.57 + (u - 0.5) * 1.3 + (e.rnd() - 0.5) * 1.5, (e.rnd() - 0.5) * 0.9); }
  // neck, a good deal of it
  const neck = S.curve(S.pts(-26, 16, -42, 4, -52, -16, -55, -36)), nk = band(neck, (t) => 27 - 5 * Math.sin(t * Math.PI * 0.8));
  felt(e, nk, hide, { puff: 14, shadow: 1 });
  e.satinPath(neck, (t) => 25 - 5 * Math.sin(t * Math.PI * 0.8), (x, y, r) => shade(hide, 0.03 - (x + 62 + (y + 10) * 0.35) * 0.0035 + (r - 0.5) * 0.07), { w: 2.4, slant: 0.12, shadow: 0.2, gloss: 0.4 });
  for (const t of [0.2, 0.34, 0.48, 0.62, 0.75]) { const i = Math.floor(t * (neck.length / 2)) * 2, x = neck[i]!, y = neck[i + 1]!; ink(e, S.curve(S.pts(x - 10, y + 3, x, y + 7, x + 11, y + 1)), dark, { w: 1.9, even: 0.3, shadow: 0 }); }
  const front = S.pts(-74, 22, 70, 20, 64, 84, -67, 85);
  // the box
  felt(e, front, card, { puff: 6, shadow: 1 });
  turn(e, front, shade(card, -0.13), { depth: 9, w: 2 });
  const lid = S.pts(-74, 22, 70, 20, 80, 38, -86, 41);
  felt(e, lid, shade(card, 0.045), { puff: 3, shadow: 1 });
  hatch(e, lid, (_x, _y, r) => shade(card, r < 0.4 ? -0.02 : 0.1), 0, 7, { w: 1.4, len: 40 });
  ink(e, S.pts(-74, 22, 70, 20), shade(card, -0.22), { w: 2.2, even: 0.9 });
  hand(e, 'OCTOBER', 0, 60, 13, 0x5a4030, { align: 'center', w: 2.5, shake: 1.3 });
  hand(e, 'TO MARCH', 1, 78, 13, 0x5a4030, { align: 'center', w: 2.5, shake: 1.3 });
  // head
  const head = S.blob(S.pts(-84, -48, -82, -62, -68, -72, -50, -72, -38, -60, -38, -44, -50, -34, -68, -33, -81, -38), 6);
  felt(e, head, hide, { puff: 20, lift: 1, shadow: 1 });
  e.satin(head, (x, y, r) => shade(mix(hide, pale, clamp01((-42 - y) / 60)), 0.05 - Math.hypot(x + 68, y + 62) * 0.0034 + (r - 0.5) * 0.06), -0.12, { w: 2.6, len: 18, gloss: 0.45, shadow: 0.1 });
  turn(e, head, dark, { depth: 7, w: 1.9, wrap: 0.35 });
  for (const [x, y] of [[-48, -64], [-44, -55], [-46, -46], [-53, -68]] as const) e.knot(x, y, 2.1, shade(hide, 0.05), { shadow: 0.3, gloss: 0.2 });
  // the beak, set in its usual expression
  ink(e, S.curve(S.pts(-85, -46, -77, -43.4, -66, -44.6, -56, -40, -52, -42)), 0x3c3a2a, { w: 2.5, even: 0.7 });
  e.knot(-82, -54, 1.2, 0x3c3a2a, { shadow: 0 });
  for (const [x, y, a] of [[-46, 20, 0.05], [-4, 21, -0.12]] as const) put(e, { x, y, rot: a }, () => {
    const f = S.blob(S.pts(-13, -9, 0, -12, 13, -9, 13, 6, 8, 12, -8, 12, -13, 5), 5);
    felt(e, f, hide, { puff: 9, shadow: 1 });
    e.satin(f, (x1, y1, r) => shade(hide, 0.05 - (x1 + y1) * 0.005 + (r - 0.5) * 0.07), 1.45, { w: 2.2, len: 12, shadow: 0.1 });
    for (const k of [-7.4, -2.4, 2.8, 7.6]) e.satin(S.leaf(k, 8, 8.4, 5, 1.6, 0.3), 0xe6d9b0, 1.57, { w: 1.7, shadow: 0.6 });
  });
  for (let i = 0; i < 15; i++) { const u = e.rnd(); straw(-66 + u * 132, 20 + e.rnd() * 5, 11 + e.rnd() * 15, 1.57 + (e.rnd() - 0.5) * 2.4, (e.rnd() - 0.5) * 0.9); }
  // half awake
  e.satin(S.ellipse(-67, -55, 7.4, 6.6, 0, 20), 0xf1e6c4, 0.1, { w: 1.7, shadow: 0.5 });
  e.bead(-68.4, -53, 4, 0x1e1a18);
  e.satin([...S.arc(-67, -55, 8.4, 7.6, Math.PI * 0.96, Math.PI * 2.04, 12), -59, -54.4, -75, -53.4], (_x, _y, r) => shade(hide, 0.03 + (r - 0.5) * 0.05), 0.05, { w: 1.9, shadow: 0.5 });
  ink(e, S.pts(-75.4, -53.4, -67, -54.4, -58.6, -54), 0x3c3a2a, { w: 1.9, even: 0.8 });
  ink(e, S.curve(S.pts(-74, -49, -67, -46.6, -60, -48.6)), shade(hide, -0.17), { w: 1.7, even: 0.4, shadow: 0 });
  // and nobody has liked to mention the straw
  for (const [x, y, l, a, b] of [[-76, -66, 26, -0.4, 0.5], [-60, -70, 24, -2.4, -0.5], [-48, -70, 17, -0.9, 0.4]] as const) straw(x, y, l, a, b);
});

/** Every stitch the size of a gatepost, and one small card in a grown-up's writing. */
const tidy: Recipe = (e) => put(e, { x: 0, y: -1, rot: 0.035, s: 0.95 }, () => {
  const patch = S.pts(-68, -62, -20, -67, 34, -61, 71, -66, 67, -10, 72, 40, 66, 69, 10, 64, -40, 70, -73, 63, -67, 20, -72, -24);
  e.fabric(patch, { color: 0xf0d995, print: Print.Dots, color2: 0xfdf5df, scale: 15, puff: 9, lift: 0.8, shadow: 1, pitch: 1.8 });
  // it has frayed a bit where she cut it, with the good scissors, she shouldn't wonder
  for (const p of edge(patch, 5.6)) if (e.rnd() < 0.7) e.line(p.x - p.nx * 2, p.y - p.ny * 2, p.x + p.nx * (2 + e.rnd() * 5) + e.rnd() * 3, p.y + p.ny * (2 + e.rnd() * 5) + e.rnd() * 3, shade(0xe6c878, (e.rnd() - 0.5) * 0.1), { w: 1.4, shadow: 0.3 });
  /** One stitch: a whole length of rug wool, in at one end and out at the other. */
  const navy: Rgb = 0x3d5c90, post = (x0: number, y0: number, x1: number, y1: number): void => {
    const k = (e.rnd() - 0.5) * 5, l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l, p = S.curve(S.pts(x0, y0, (x0 + x1) / 2 + nx * k, (y0 + y1) / 2 + ny * k, x1, y1));
    for (const [x, y, d] of [[x0, y0, 1], [x1, y1, -1]] as const) e.fabric(S.ellipse(x + ny * d * 1.6, y - nx * d * 1.6, 5.6, 5.6, 0, 16), { color: 0x4e3a33, weave: Weave.Felt, puff: 3, lift: -1, shadow: 0 });
    e.back(p.map((v, i) => v + (i & 1 ? 3.6 : 2.4)), 0x5f4d52, { w: 4.4, len: 14, shadow: 0, gloss: 0 });
    e.satinPath(p, (t) => 10.4 * Math.min(1, 0.55 + 3.2 * Math.min(t, 1 - t)), (x, y, r) => shade(navy, 0.05 - (x * 0.0002 + y * 0.0003) + (r - 0.5) * 0.09), { w: 3.1, slant: 1.05, shadow: 0.7, gloss: 0.25, twist: 0.9 });
  };
  // round and round the edge: every one a fresh idea
  for (const s of [
    [-84, -44, -53, -50], [-86, -20, -52, -31], [-83, -5, -57, -7], [-88, 25, -51, 9], [-80, 36, -53, 32], [-86, 64, -50, 50],
    [-59, 85, -48, 52], [-36, 80, -33, 56], [-19, 88, -10, 50], [4, 79, 5, 54], [17, 87, 31, 51], [42, 80, 41, 55], [57, 86, 55, 53],
    [55, 41, 88, 55], [58, 31, 82, 30], [52, 9, 89, 17], [57, -3, 82, -5], [50, -24, 88, -17], [56, -37, 80, -43],
    [62, -80, 50, -51], [39, -77, 37, -50], [12, -82, 23, -48], [1, -77, 2, -54],
  ] as const) post(s[0], s[1], s[2], s[3]);
  // this one had somewhere else to be
  for (const s of [[-24, -84, -17, -51], [-38, -46, -8, -41], [-1, -34, 25, -35], [31, -27, 35, -4]] as const) post(s[0], s[1], s[2], s[3]);
  // finished off properly
  twine(e, S.curve(S.pts(34, 3, 31, 15, 41, 26, 49, 20, 43, 11)), 3.6, navy);
  pelt(e, S.ellipse(33, 6, 10, 8.6), (_x, y, r) => shade(navy, (6 - y) * 0.012 + (r - 0.5) * 0.12), (x, y) => Math.atan2(y - 6, x - 33) + 1.4, { w: 3.2, len: 10, lie: 1.2, shadow: 0.5 });
  // DO NOT TIDY
  put(e, { x: -13, y: 24, rot: -0.075 }, () => {
    paper(e, 76, 43, { puff: 2, shadow: 1, c: 0xfaf3e2 });
    hand(e, 'DO NOT', 0, -2, 13.4, C.ink, { align: 'center', w: 2.2, shake: 0.5 });
    hand(e, 'TIDY', 0, 16.4, 13.4, C.ink, { align: 'center', w: 2.2, shake: 0.5 });
    put(e, { x: -27, y: -16, rot: -2.5, s: 1.25 }, () => pin(e, 22, C.delft));
  });
});

/** The gate, the drainpipe and a lady two doors down have asked it nicely. The fence is doing what it can. */
const bird: Recipe = (e) => put(e, { x: -1, y: -1, s: 0.982 }, () => {
  const paint: Rgb = 0xe9ddc2, dark = shade(paint, -0.2);
  const picket = (x: number, foot: number, top: number, lean: number, w = 17): void => {
    const p = S.curve(S.pts(x, foot, x + lean * 0.22, lerp(foot, top, 0.45), x + lean, top), 10), b = band(p, w), n = b.length / 2, k = n / 2;
    const ax = p[p.length - 2]! - p[p.length - 4]!, ay = p[p.length - 1]! - p[p.length - 3]!, l = Math.hypot(ax, ay), tip = [x + lean + (ax / l) * 11, top + (ay / l) * 11];
    const q = [...b.slice(0, k * 2), ...tip, ...b.slice(k * 2)];
    felt(e, q, paint, { puff: 5, shadow: 1 });
    hatch(e, q, (_x, _y, r) => shade(paint, r < 0.6 ? -0.07 : 0.04), 1.571 - lean * 0.012, 6.2, { w: 1.6, len: 28 });
    turn(e, q, dark, { depth: 6, w: 2.5, wrap: 0.3 });
  };
  // rails, giving a little
  for (const [y, d] of [[44, 3], [73, 1]] as const) for (const s of [-1, 1]) {
    const r = band(S.curve(S.pts(12, y, 12 + s * 38, y + d, 12 + s * (s < 0 ? 98 : 74), y - d * 2)), 7.6);
    felt(e, r, shade(paint, -0.1), { puff: 4, shadow: 1 });
    turn(e, r, shade(paint, -0.26), { depth: 4, w: 2, wrap: 0.5, spacing: 3.4 });
  }
  picket(-68, 90, 26, -13);
  picket(-43, 89, 21, -13);
  picket(-18, 90, 19, -9);
  picket(74, 90, 29, 9, 16);
  picket(51, 89, 32, 11);
  picket(33, 90, 33, 6, 15);
  // the post it has decided on
  const post = S.pts(-2, 90, -2, 18, 26, 18, 26, 90);
  felt(e, post, paint, { puff: 6, shadow: 1 });
  e.satin(post, (x, _y, r) => shade(paint, 0.04 - (x + 2) * 0.0035 + (r - 0.5) * 0.05), 1.571, { w: 3, len: 34, shadow: 0.1, gloss: 0.5 });
  const cap = S.pts(-8, 19, -4, 9, 28, 9, 32, 19);
  felt(e, cap, shade(paint, 0.02), { puff: 4, shadow: 1 });
  e.satin(cap, (x, y, r) => shade(paint, 0.06 - (y - 9) * 0.008 - x * 0.001 + (r - 0.5) * 0.04), 0, { w: 2.3, len: 26, shadow: 0.1 });
  ink(e, cap, shade(paint, -0.36), { closed: true, w: 1.8, even: 0.3 });
  grass(e, -78, 84, 91, { h: 12, every: 12 });
  put(e, { x: 13, y: 10, s: 0.98 }, () => linnet(e, { sing: 1.55 }));
  // it has only the one
  for (const [x, y, s] of [[-66, -54, 0.78], [-74, -14, 1]] as const) { quaver(e, x - 1.4, y - 1.2, s, C.milk); quaver(e, x, y, s, C.ink); }
});

/** A very small piece of lint, standing on a pin, with its thumbs inside. */
const lint: Recipe = (e) => {
  const grey = ramp([[0, 0xc4bfcd], [0.5, 0x958fa3], [1, 0x5d566f]]), stray: readonly Rgb[] = [0xb0626a, 0x6a86a8, 0xb99a5f, 0x7b9a7c];
  /** A tangle: felt underneath, and hair in every direction. */
  const tangle = (x: number, y: number, rx: number, ry: number, n: number, len: number, w: number, d = 0): void => {
    felt(e, S.ellipse(x, y, rx, ry, 0, 26), shade(0x958fa3, d), { puff: rx * 0.6, lift: 1, shadow: 1 });
    for (let i = 0; i < n; i++) {
      const u = 1 - i / n, a = e.rnd() * 6.283, r = Math.sqrt(u * (0.7 + 0.3 * e.rnd())), px = x + Math.cos(a) * rx * r, py = y + Math.sin(a) * ry * r, b = a + (e.rnd() < 0.5 ? 1 : -1) * (0.9 + e.rnd() * 0.8), l = len * (0.6 + e.rnd() * 0.7), c = e.rnd() < 0.05 ? stray[(e.rnd() * 4) | 0]! : shade(grey(clamp01(0.42 + (py - y) / (ry * 2.5) + (px - x) / (rx * 5) + (e.rnd() - 0.5) * 0.42)), d);
      const mx = px + Math.cos(b) * l * 0.5, my = py + Math.sin(b) * l * 0.5, g = b + (e.rnd() - 0.5) * 1.6;
      e.line(px, py, mx, my, c, { w, gloss: 0.12, shadow: 0.4 });
      e.line(mx, my, mx + Math.cos(g) * l * 0.5, my + Math.sin(g) * l * 0.5, c, { w: w * 0.85, gloss: 0.12, shadow: 0.35 });
    }
  };
  // the ground: one dressmaker's pin
  put(e, { x: -84, y: 80, s: 1.75, rot: -0.015 }, () => pin(e, 92, C.rose));
  // feet well apart
  for (const [x0, x1, x2, y] of [[-22, -34, -46, 73], [20, 31, 44, 74]] as const) {
    ink(e, S.curve(S.pts(x0, 32, x1 + (x0 < 0 ? -6 : 6), 48, x1, 68)), shade(0x6d667d, 0), { w: 7, even: 0.9, len: 9, gloss: 0.15, shadow: 0.6 });
    tangle((x1 + x2) / 2, y - 3, 15, 7.6, 20, 8, 2.4, -0.03);
  }
  // all of it
  tangle(-2, -4, 49, 45, 190, 17, 3.1);
  // brows, and what's under them
  for (const [s, x, y, r] of [[-1, -17, -8, 10.4], [1, 15, -9, 11.4]] as const) {
    e.satin(S.ellipse(x, y, r + 2.6, r + 2.6, 0, 22), 0x2f283b, 0.3, { w: 2.2, shadow: 0.3 });
    e.satin(S.ellipse(x, y + 0.6, r, r, 0, 22), 0xf4ead2, 0.2, { w: 1.9, gloss: 0.6, shadow: 0 });
    e.bead(x + 2 - s * 2.4, y + 2.6, r * 0.46, 0x1d1720);
    e.satinPath(S.curve(S.pts(x - s * 13, y + 0.4, x, y - 8, x + s * 15, y - 13.4)), (t) => 9 - t * 3, (_x, _y, k) => shade(0x4a4159, (k - 0.5) * 0.12), { w: 2.4, slant: 0.7, shadow: 0.8, gloss: 0.15, jitter: 0.7 });
  }
  ink(e, S.curve(S.pts(-12, 17, -5, 13, 2, 14.6, 10, 11.6)), 0x2f283b, { w: 3.2, even: 0.8 });
  // fists, with the thumbs inside. Nobody has ever told it
  const fist = (x: number, y: number, a: number, k: number): void => put(e, { x, y, rot: a, s: k }, () => {
    const f = S.blob(S.pts(-9, -16, 6, -17, 16, -8, 16, 8, 7, 17, -9, 16, -14, 0), 6);
    felt(e, f, 0x7c7590, { puff: 12, lift: 1, shadow: 1 });
    fuzz(e, f, 0x8d86a0, { len: 3.4, every: 5, w: 1.4 });
    // the thumb first; then four fingers shut on top of it
    felt(e, S.ellipse(-14, -4, 6, 4.4, 0.3, 16), 0xd9d2de, { puff: 4, shadow: 1 });
    for (const [i, y1, l] of [[0, -11.6, 10.4], [1, -4, 11.6], [2, 3.8, 11.4], [3, 11.2, 9.4]] as const) {
      const q = S.xf(S.ellipse(0, 0, l, 4.7, 0, 20), { x: -3.4 + i * 0.3, y: y1 + (i === 0 ? -0.6 : i === 1 ? 0.8 : 0), rot: 0.05 });
      felt(e, q, 0xb5aec1, { puff: 4.6, lift: 1, shadow: 1 });
      e.satin(q, (x1, yy, r) => shade(0xb9b3c5, 0.05 - (yy - y1) * 0.022 - (x1 + 3) * 0.004 + (r - 0.5) * 0.09), 1.5, { w: 2.2, shadow: 0.1, gloss: 0.2 });
    }
  });
  for (const p of [S.pts(-42, 8, -62, 6, -68, -14), S.pts(40, 2, 60, -8, 57, -32)]) ink(e, S.curve(p), 0x6d667d, { w: 7, even: 0.9, len: 9, gloss: 0.15, shadow: 0.6 });
  fist(-66, -26, 0.12, 1.05);
  fist(55, -47, -0.18, 1.14);
  // it is shaking slightly. It would call that being ready
  for (const [x, y, a] of [[-87, -39, 1.9], [-89, -24, 1.5], [82, -60, 1.1], [84, -44, 1.6]] as const) e.line(x, y, x + Math.cos(a) * 9, y + Math.sin(a) * 9, 0x7d7590, { w: 2.2, shadow: 0.1 });
};

/** About the size of a soap dish. The captain is a cork; everything on board has been scaled to him, except the sign. */
const smallFerry = (e: Emb, sign: Recipe, o: { arm: S.Shape; look: number }, extras?: Recipe): void => {
  const hull: Rgb = 0x3f7f86, cream: Rgb = 0xf1e5cb, corky: Rgb = 0xcf9f68, navy: Rgb = 0x2e4066, brass = metal('brass');
  // smoke, such as it is
  for (const [x, y, r] of [[27, -58, 4.6], [33, -68, 6.4], [44, -75, 5.4], [54, -83, 3.6]] as const) e.knot(x, y, r, shade(0xcfc9c4, (e.rnd() - 0.5) * 0.08), { shadow: 0.7, gloss: 0.1 });
  // the funnel, just the one
  const fun = S.pts(10, 38, 13, -46, 34, -48, 37, 38), tone = rounded(C.honey);
  felt(e, fun, C.honey, { puff: 10, shadow: 1 });
  tube(e, fun, tone, { w: 2.5, len: 32, axis: 1.571, shadow: 0.1 });
  for (const [y, h, c] of [[-30, 9, navy], [-41, 5, C.madder]] as const) tube(e, S.pts(12.2, y, 34.6, y - 1.2, 35, y + h - 1.2, 11.8, y + h), rounded(c), { axis: 1.571, w: 2.2, shadow: 0.5 });
  hoop(e, 23.4, -47, 11.4, 3, 4, tone, 'all', { w: 2 });
  e.satin(S.ellipse(23.4, -47.4, 9, 2, 0, 16), 0x3b3042, 0, { w: 1.7, shadow: 0 });
  // the hull: both ends are the front
  const side = [...S.curve(S.pts(-83, 34, -80, 48, -68, 63, -44, 71, 0, 73, 44, 71, 68, 62, 80, 47, 84, 33))], deck = S.ellipse(0, 34, 83, 8.4, 0, 40);
  e.satin(deck, (_x, y, r) => shade(0xc9a878, -0.08 + (y - 34) * 0.01 + (r - 0.5) * 0.08), 0, { w: 2.4, len: 30, shadow: 1 });
  // the side of her
  felt(e, [...side], hull, { puff: 10, lift: 1, shadow: 1 });
  e.satin(side, (x, y, r) => shade(y > 62 ? C.madder : hull, 0.05 - (y - 40) * 0.0035 - Math.abs(x + 20) * 0.0008 + (r - 0.5) * 0.05), 0, { w: 2.5, len: 34, gloss: 0.8, shadow: 0.1 });
  ink(e, S.curve(S.pts(-84, 34.4, -50, 39.6, 0, 41.6, 50, 39.4, 84, 33.4)), cream, { w: 4.6, even: 0.9, gloss: 0.7 });
  // a cork needs something to throw people
  for (const x of [-54, -18, 18, 54]) {
    const y = 53.4 - Math.abs(x) * 0.02;
    e.satinPath(S.ellipse(x, y, 5.4, 5.4, 0, 18), 3, (_x, yy) => brass(clamp01(0.45 + (yy - y) / 22)), { w: 1.6, closed: true, gloss: 1, shadow: 0.6 });
    e.satin(S.ellipse(x, y, 4, 4, 0, 14), 0x2b3550, 0.4, { w: 1.7, shadow: 0 });
  }
  // the harbour, all four steps of it
  water(e, -89, 90, 73, 3, { gap: 7, c: [C.milk, C.sky, C.delft], amp: 2.6, w: 2.6, wave: 15 });
  put(e, { x: -36, y: -9, rot: -0.045 }, sign);
  // the captain
  put(e, { x: 62, y: 38, rot: 0.03 }, () => {
    const b = S.blob(S.pts(-13, -1, -14, -24, -12, -47, 0, -49.6, 12, -47, 13.6, -24, 12.6, -1, 0, 2.4), 6);
    felt(e, b, corky, { puff: 12, lift: 1, shadow: 1 });
    e.satin(b, (x, _y, r) => shade(corky, 0.08 - Math.abs(x + 5) * 0.011 + (r > 0.9 ? -0.17 : (r - 0.5) * 0.09)), 1.571, { w: 2.5, len: 13, gloss: 0.15, shadow: 0.1 });
    for (const [x, y] of [[-6, -7], [5, -12], [-9, -17], [8, -5], [1, -4], [7, -20], [-3, -13]] as const) e.line(x, y, x + 3.4, y + 1.2, 0x8a5c34, { w: 2, shadow: 0 });
    // he has a face for this
    for (const s of [-1, 1]) {
      e.satin(S.ellipse(o.look + s * 5, -31, 3.7, 4.2, 0, 14), C.milk, 0.2, { w: 1.6, shadow: 0.2 });
      e.bead(o.look * 1.7 + s * 5, -30.4, 1.9, 0x1d1720);
      e.line(o.look + s * 2, -36, o.look + s * 9, -37.4 - (s > 0 ? 1 : -0.6), 0x5b3a24, { w: 2.4, shadow: 0.1 });
    }
    e.satinPath(S.curve(S.pts(o.look - 9, -21, o.look - 4, -24.6, o.look, -23.4, o.look + 4, -24.6, o.look + 9, -21)), (t) => 3 + 3.4 * Math.sin(t * Math.PI), (_x, _y, r) => shade(0xe9e2d2, (r - 0.5) * 0.09), { w: 1.7, slant: 0.7, shadow: 0.5 });
    // the cap
    const cap = S.blob(S.pts(-15, -47, -19, -58, -8, -64, 8, -64, 19, -57, 14.6, -46, 0, -44), 5);
    felt(e, cap, navy, { puff: 8, shadow: 1 });
    turn(e, cap, shade(navy, -0.09), { depth: 6, w: 1.9 });
    turn(e, cap, shade(navy, 0.12), { depth: 5, w: 1.8, toward: LIT, wrap: 0.3 });
    e.satinPath(S.curve(S.pts(-14.6, -47.4, 0, -44.6, 14.4, -47)), 5, (x) => brass(clamp01(0.4 + x / 40)), { w: 1.7, slant: 0.1, gloss: 1, shadow: 0.6 });
    e.satinPath(S.curve(S.pts(-19, -42.6, -9, -41, 4, -41.4)), (t) => 5.6 - t * 1.6, 0x23263c, { w: 1.8, slant: 0.1, gloss: 1, shadow: 0.8 });
    e.sequin(0, -54, 3.4, 0xe0ad50);
  });
  extras?.(e);
  // arms: two pins, which he manages very well
  ink(e, S.curve(o.arm), 0x4a4a58, { w: 3, even: 1, gloss: 0.9, shadow: 0.7 });
  // he is behind the rail, not on it
  ink(e, S.curve(S.pts(42, 40, 62, 38.4, 82, 33.8)), cream, { w: 4.6, even: 1, gloss: 0.7, shadow: 0.2 });
};
/** A board on two legs. */
const board = (e: Emb, w: number, h: number, c: Rgb): void => {
  for (const x of [-w * 0.33, w * 0.33]) e.satinPath(S.pts(x, h / 2 - 4, x + 1, 46), 5.4, (_x, _y, r) => shade(C.conker, (r - 0.5) * 0.08), { w: 2.1, slant: 0.05, shadow: 0.8 });
  const p = S.pts(-w / 2, -h / 2 + 1, w / 2, -h / 2 - 1, w / 2 + 1, h / 2, -w / 2 - 1, h / 2 + 1);
  felt(e, p, c, { puff: 5, shadow: 1 });
  ink(e, S.pts(-w / 2 + 3.6, -h / 2 + 4.6, w / 2 - 3.6, -h / 2 + 2.8, w / 2 - 2.8, h / 2 - 3.4, -w / 2 + 2.8, h / 2 - 2.8), C.navy, { closed: true, w: 1.9, even: 0.8, shadow: 0 });
};
const ferry1: Recipe = (e) => smallFerry(e, () => {
  board(e, 88, 76, 0xf6ecd4);
  hand(e, 'EXACT', 0, -12.4, 15.6, C.navy, { align: 'center', w: 3, shake: 0.6 });
  hand(e, 'CHANGE', 0, 8.6, 15.6, C.navy, { align: 'center', w: 3, shake: 0.6 });
  hand(e, 'ONLY', 0, 29.6, 15.6, C.navy, { align: 'center', w: 3, shake: 0.6 });
}, { look: -2.4, arm: S.pts(50, 16, 38, 12, 29, 1) });
/** It says CHANGE GIVEN, and it is still wet. */
const ferry2: Recipe = (e) => smallFerry(e, () => {
  const paint: Rgb = 0xb5563f;
  board(e, 88, 76, 0xfdf6e4);
  // three of them had run before he got to the end
  for (const [x, y, l, k] of [[-28, -7, 8, 0], [13, -8, 8, 0], [-22, 20, 24, 1], [9, 21, 12, 1], [27, 20, 32, 1]] as const) {
    e.line(x, y - 1, x + 0.5, y + l, paint, { w: 2.5, gloss: 1, shadow: 0.35 });
    if (k) e.knot(x + 0.5, y + l + 1, 2.3, shade(paint, 0.05), { gloss: 1, shadow: 0.7 });
  }
  hand(e, 'CHANGE', 0, -7, 16.4, paint, { align: 'center', w: 3.2, shake: 0.8, track: -0.4, gloss: 1, shadow: 0.35 });
  hand(e, 'GIVEN', 0, 21, 16.4, paint, { align: 'center', w: 3.2, shake: 0.8, gloss: 1, shadow: 0.35 });
}, { look: -2, arm: S.pts(50, 17, 45, 21, 37, 18) }, () => {
  const paint: Rgb = 0xb5563f;
  // the brush, still wet
  put(e, { x: 36, y: 8, rot: -0.16, s: 1.25 }, () => {
    e.satinPath(S.pts(0, 20, 0, -8), (t) => 4 + t * 2.4, (_x, _y, r) => shade(C.honey, 0.05 + (r - 0.5) * 0.08), { w: 1.9, slant: 0.05, gloss: 0.8, shadow: 0.9 });
    e.satinPath(S.pts(0, -8, 0, -17), 10, (x) => metal('steel')(clamp01(0.5 + x / 14)), { w: 1.9, slant: 0, gloss: 1, shadow: 0.7 });
    for (let i = 0; i < 9; i++) { const x = -4.6 + i * 1.15; e.line(x, -16, x * 1.35 + 1, -31 - (i % 3) * 1.6, shade(0x5b3f2f, (e.rnd() - 0.5) * 0.1), { w: 2.1, shadow: 0.4 }); }
    e.satin(S.blob(S.pts(-7, -24, -7.4, -33, 0, -37, 8, -33, 7, -23, 0, -26), 4), (_x, _y, r) => shade(paint, (r - 0.5) * 0.07), 1.4, { w: 2, gloss: 1, shadow: 0.5 });
  });
  ink(e, S.curve(S.pts(28, -26, 27, -12, 28, 0)), paint, { w: 3, even: 0.9, gloss: 1, shadow: 0.4 });
  e.knot(28, 2, 3, paint, { gloss: 1, shadow: 0.7 });
});

/** 'Nothing,' you say. He writes it down. */
const lost: Recipe = (e) => put(e, { y: -0.6, s: 0.982 }, () => {
  const buff: Rgb = 0xe6c995, navy: Rgb = 0x323f5e, brass = metal('brass'), oak: Rgb = 0x9a6440;
  // the string he hangs by, tucked behind him
  twine(e, S.curve(S.pts(4, -34, 22, -52, 44, -50, 53, -34, 47, -12, 55, 6)), 3, C.oat);
  // the clerk: one luggage label
  const tagp = S.pts(-33, 40, -35, -22, -17, -47, 21, -48, 38, -24, 37, 40);
  e.fabric(tagp, { color: buff, weave: Weave.Felt, pitch: 1.1, gloss: 0.12, puff: 5, lift: 0.8, shadow: 1 });
  turn(e, tagp, shade(buff, -0.13), { depth: 9, w: 2 });
  turn(e, tagp, shade(buff, 0.07), { depth: 6, w: 1.9, toward: LIT, wrap: 0.3 });
  e.run(S.pts(-28, 40, -30, -20, -14, -42, 18, -43, 33, -22, 32, 40), 0xb5894f, { w: 1.5, len: 4.4, gap: 3, shadow: 0 });
  // the hole at the top of him, reinforced
  e.satinPath(S.ellipse(2, -31, 6.6, 6.6, 0, 22), 4.6, (_x, _y, r) => shade(C.madder, (r - 0.5) * 0.07), { w: 1.8, closed: true, shadow: 0.5 });
  e.satin(S.ellipse(2, -31, 4.4, 4.4, 0, 14), 0x4a3328, 0.4, { w: 1.7, shadow: 0 });
  // the counter
  const front = S.pts(-88, 46, 88, 45, 86, 89, -86, 90);
  felt(e, front, oak, { puff: 5, shadow: 1 });
  e.satin(front, (_x, y, r) => shade(oak, 0.015 * Math.sin(y * 1.3) - (y - 45) * 0.0012 + (r - 0.5) * 0.06), 0, { w: 2.8, len: 74, gloss: 0.6, shadow: 0.1 });
  const top = S.pts(-82, 30, 82, 28.6, 91, 45, -91, 46.6);
  felt(e, top, shade(oak, 0.1), { puff: 4, shadow: 1 });
  e.satin(top, (_x, y, r) => shade(0xbf8455, (38 - y) * 0.004 + (r - 0.5) * 0.06), 0, { w: 2.5, len: 60, gloss: 0.8, shadow: 0.1 });
  ink(e, S.pts(-91, 47.4, 91, 45.8), shade(oak, -0.16), { w: 2.6, even: 0.9 });
  // a bell. You have already rung it
  put(e, { x: 66, y: 38 }, () => {
    e.satin(S.ellipse(0, 2, 15, 3.6, 0, 22), 0x4a3328, 0, { w: 2, shadow: 0.9 });
    const d = [...S.arc(0, 0, 13, 13.6, Math.PI, Math.PI * 2, 18)];
    tube(e, d, brass, { w: 2, len: 24, shadow: 0.6 });
    e.bead(0, -15.4, 2.8, 0xe0ad50);
  });
  letter(e, FONT, 'LOST PROPERTY', 0, 74, { size: 18.4, color: C.butter, align: 'center', w: 1.7, tracking: 1 });
  // peaked cap
  const cap = S.blob(S.pts(-26, -50, -36, -66, -20, -80, 6, -84, 32, -79, 42, -64, 31, -50, 2, -45), 6);
  felt(e, cap, navy, { puff: 13, lift: 1, shadow: 1 });
  turn(e, cap, shade(navy, -0.09), { depth: 11, w: 2.2 });
  turn(e, cap, shade(navy, 0.12), { depth: 9, w: 2.1, toward: LIT, wrap: 0.25 });
  e.satinPath(S.curve(S.pts(-27, -53, 2, -47.4, 32, -53)), 8, (x, _y, r) => shade(0xb5533f, 0.05 - (x + 27) * 0.002 + (r - 0.5) * 0.05), { w: 2, slant: 0.05, shadow: 0.7 });
  const peak = S.blob(S.pts(-33, -46, -29, -51, 2, -45.4, 30, -50, 25, -43, 0, -38.6, -24, -40), 5);
  felt(e, peak, 0x262838, { weave: Weave.Leather, puff: 5, gloss: 1, shadow: 1 });
  ink(e, S.curve(S.pts(-28, -44, -4, -41.4, 18, -43.6)), 0x7e88a0, { w: 1.8, even: 0.3, shadow: 0 });
  e.satin(S.ellipse(2, -63, 8.4, 6, 0, 20), (x, _y, r) => brass(clamp01(0.36 + (x + 6) / 30 + (r - 0.5) * 0.1)), 0.3, { w: 1.8, gloss: 1, shadow: 0.8 });
  // the form
  put(e, { x: -45, y: 26, rot: -0.05 }, () => {
    paper(e, 66, 27, { puff: 2, shadow: 1, c: 0xfaf2de });
    hand(e, 'Nothing', 0, 6, 13.6, C.ink, { align: 'center', w: 2.1, slope: 0.12 });
  });
  // hands, of a sort: string, and he is very neat with them
  twine(e, S.curve(S.pts(36, 4, 50, 14, 48, 26, 37, 28)), 4, C.oat);
  twine(e, S.curve(S.pts(-34, 2, -47, -8, -45, -20, -39, -23)), 4, C.oat);
  put(e, { x: -45, y: 6, rot: -1.16 }, () => pencil(e, 62, C.honey));
  for (const [x, y] of [[-41.6, -21], [-38, -17], [-34.6, -21.6]] as const) e.knot(x, y, 3, shade(C.oat, -0.03), { shadow: 0.8 });
  // spectacles, moustache, and no expression whatever
  for (const s of [-1, 1]) {
    const x = 2 + s * 13;
    e.satin(S.ellipse(x, -8, 8, 7.4, 0, 20), 0xfbf4e2, 0.2, { w: 1.8, gloss: 0.8, shadow: 0.2 });
    e.bead(x - 3, -4.6, 2.9, 0x1d1720);
    e.satinPath(S.ellipse(x, -8, 9, 8.4, 0, 24), 2.6, (x1, y1) => brass(clamp01(0.4 + (x1 - x + y1 + 8) / 40)), { w: 1.5, closed: true, gloss: 1, shadow: 0.6 });
    ink(e, S.curve(S.pts(x - 8 * s, -21, x, -23 - s, x + 9 * s, -20)), 0x5b3a24, { w: 3, even: 0.6 });
  }
  e.line(-2.4, -9, 6.4, -9, brass(0.4), { w: 2.2, gloss: 1, shadow: 0.5 });
  for (const s of [-1, 1]) e.satinPath(S.curve(S.pts(2 + s, 10, 2 + s * 8, 8.6, 2 + s * 17, 14, 2 + s * 21, 10.6)), (t) => 8 - t * 7, (_x, _y, r) => shade(0x7a4c30, (r - 0.5) * 0.12), { w: 1.8, slant: 0.9, shadow: 0.6 });
  ink(e, S.pts(-3, 21, 7, 20.6), 0x6b4433, { w: 2, even: 0.8, shadow: 0 });
});

/** Three blue buttons, and what the fourth one left behind. */
const childsCoat: Recipe = (e) => {
  const iron = metal('iron');
  // the sea, minding its own business
  water(e, -88, 88, 26, 5, { gap: 8, c: [C.sky, C.delft, C.sky, C.milk, C.delft], amp: 2.4, w: 2.3 });
  // the harbour wall
  const wall = S.pts(-90, 72, 90, 70, 90, 89, -90, 90);
  felt(e, wall, 0xb9ab98, { puff: 5, shadow: 1 });
  e.satin(S.pts(-90, 72, 90, 70, 90, 76, -90, 78), (_x, _y, r) => shade(0xd3c7b1, (r - 0.5) * 0.07), 0, { w: 2.3, len: 34, shadow: 0.2 });
  for (const x of [-52, -8, 41, 76]) ink(e, S.pts(x, 79, x + 1, 89), 0x7e7266, { w: 2, even: 0.8, shadow: 0 });
  // the railings
  const rail = (y: number): void => tube(e, S.pts(-90, y + 1, 90, y - 1, 90, y + 5, -90, y + 7), iron, { axis: -0.011, w: 2, len: 40, shadow: 0.8 });
  rail(-52);
  rail(8);
  for (const x of [-72, 73]) {
    tube(e, S.pts(x - 4.6, -66, x + 4.6, -66, x + 5, 73, x - 5, 73), iron, { w: 2.1, len: 40, shadow: 0.9 });
    e.satin(S.ellipse(x, -73, 8, 8, 0, 22), (x1, y1, r) => iron(clamp01(0.42 + (x1 - x + (y1 + 73) * 0.7) / 22 + (r - 0.5) * 0.08)), 0.4, { w: 1.9, gloss: 1, shadow: 1 });
    tube(e, S.pts(x - 7.4, 66, x + 7.4, 66, x + 8.6, 74, x - 8.6, 74), iron, { w: 2, shadow: 0.8 });
  }
  put(e, { x: 1, y: -45, rot: 0.045, s: 1.06 }, () => {
    coat(e, { whose: 'child', missing: 3 });
    // a loop to hang it by, sewn on by somebody who meant it
    e.stem(S.curve(S.pts(-5, 9, -5.4, -4, 0, -10, 5.4, -4, 5, 9)), C.navy, { w: 3, len: 6, shadow: 0.9 });
    // where the fourth one was, the cloth has never faded
    e.satin(S.ellipse(-4, 85.4, 7, 7, 0, 20), (_x, _y, r) => shade(0xa8733c, (r - 0.5) * 0.05), 0.4, { w: 2, shadow: 0 });
    // and the thread is still looking for it
    for (const [dx, dy] of [[-6, -4], [-5, 5]] as const) ink(e, S.curve(S.pts(-4, 85.4, -4 + dx * 0.5, 85.4 + dy * 0.3, -4 + dx, 85.4 + dy)), C.navy, { w: 2.2, even: 0.7, shadow: 0.6, len: 4 });
    ink(e, S.curve(S.pts(-4, 85.4, 2, 90, 4, 100, 15, 102, 21, 92, 14, 86, 10, 95, 21, 106, 38, 99)), C.navy, { w: 2.6, even: 0.7, shadow: 0.8, len: 6 });
  });
};

/** Sixty empty chairs. They were told they could go when somebody clapped. */
const brassBand: Recipe = (e) => put(e, { y: -0.6, s: 0.975 }, () => {
  const roof: Rgb = 0x3f7566, cream: Rgb = 0xefe4cb, coatC: Rgb = 0x35456a, skin: Rgb = 0xdba888, brass = metal('brass');
  // the back of the bandstand
  const X = 0, floor = 26;
  e.fabric(S.pts(-58, -40, 58, -40, 58, floor, -58, floor), { color: 0x6f8791, weave: Weave.Felt, puff: 4, lift: -0.7, shadow: 0.7 });
  for (let i = 0; i < 5; i++) e.line(-52 + i * 26, -36, -52 + i * 26, 6, 0x8ea4aa, { w: 1.7, shadow: 0 });
  // three of the band
  const man = (x: number, y: number, k: number, tilt: number, f: Recipe): void => put(e, { x, y, s: k, rot: tilt }, () => {
    const b = S.blob(S.pts(-10, -24, 0, -27, 10, -24, 13, -6, 12, 6, -12, 6, -13, -6), 5);
    felt(e, b, coatC, { puff: 8, shadow: 1 });
    turn(e, b, shade(coatC, -0.09), { depth: 7, w: 3, wrap: 0.4 });
    for (const yy of [-17, -10, -3]) e.knot(0, yy, 1.5, 0xe0ad50, { shadow: 0.4 });
    felt(e, S.ellipse(0, -33, 8.6, 8.4, 0, 20), skin, { puff: 8, shadow: 0.9 });
    const h = S.blob(S.pts(-9.6, -36, -10.6, -43, 0, -46, 10.6, -43, 9.6, -36, 0, -34.4), 5);
    felt(e, h, coatC, { puff: 5, shadow: 1 });
    e.satinPath(S.curve(S.pts(-9.4, -37, 0, -35.4, 9.4, -37)), 3, 0xb5533f, { w: 1.6, shadow: 0.3 });
    f(e);
  });
  const eyes = (dx: number): void => { for (const s of [-1, 1]) e.knot(dx + s * 3.4, -32.4, 1.2, 0x2b2126, { shadow: 0 }); };
  // the cornet
  man(-37, 19, 1, -0.04, () => {
    eyes(-1);
    e.satinPath(S.pts(-4, -25, -17, -21), 3, (_x, y) => brass(clamp01(0.4 + (y + 23) / 10)), { w: 1.6, gloss: 1, shadow: 0.7 });
    e.satin(S.pts(-15, -23.6, -26, -27, -23, -12, -15, -18.4), (_x, y, r) => brass(clamp01(0.3 + (y + 22) / 22 + (r - 0.5) * 0.1)), 0.3, { w: 1.8, gloss: 1, shadow: 0.7 });
    ink(e, S.curve(S.pts(10, -18, 4, -14, -8, -21)), coatC, { w: 5, even: 0.9, shadow: 0.6 });
    e.knot(-9, -21.4, 3, skin);
  });
  // the drum
  man(37, 19, 1, 0.03, () => {
    eyes(1);
    e.line(-2, -27.4, 4, -27, 0x8a5434, { w: 1.6, shadow: 0 });
    tube(e, S.pts(-15, -17, 15, -18, 14.4, 6, -14.4, 7), rounded(C.madder), { w: 2.2, shadow: 0.9 });
    for (const y of [-16.6, 6]) e.satinPath(S.curve(S.pts(-15.4, y, 0, y + 1.6, 15.4, y - 0.6)), 4, (x) => brass(clamp01(0.5 + x / 40)), { w: 1.7, slant: 0, gloss: 1, shadow: 0.7 });
    e.back(S.pts(-13, -13, -6, 3, 0, -13, 6, 3, 13, -13), cream, { w: 1.6, len: 5, shadow: 0.3 });
    for (const s of [-1, 1]) { e.line(s * 14, -20, s * 3, -25, 0xe6c394, { w: 2.2, shadow: 0.8 }); e.knot(s * 14, -19.6, 3, skin); }
  });
  // and the tuba, with somebody behind it
  man(2, 27, 1.14, 0, () => {
    eyes(2);
    const loop = S.ellipse(3, -8, 13, 12, 0.2, 26);
    e.satinPath(loop, 7.4, (x, y, r) => brass(clamp01(0.42 + (x + y) / 60 + (r - 0.5) * 0.16)), { w: 2, closed: true, gloss: 1, shadow: 0.9 });
    e.satinPath(S.curve(S.pts(-8, 0, -12, -16, -14, -30, -17, -40)), (t) => 7 + t * 6, (x, _y, r) => brass(clamp01(0.4 + (x + 13) / 24 + (r - 0.5) * 0.16)), { w: 2, gloss: 1, shadow: 0.8 });
    e.satin(S.ellipse(-20, -47, 19, 12, -0.24, 28), (x, y, r) => brass(clamp01(0.36 + (x + 20 + (y + 48) * 1.6) / 70 + (r - 0.5) * 0.12)), 0.2, { w: 2, gloss: 1, shadow: 1 });
    e.satin(S.ellipse(-20.6, -47.6, 11, 6.4, -0.24, 22), (_x, y, r) => shade(0x6f4a26, (-y - 46) * 0.012 + (r - 0.5) * 0.06), 0.2, { w: 1.9, gloss: 0.7, shadow: 0.1 });
    for (const [x, y] of [[-3, -10], [9, -6]] as const) e.knot(x, y, 3.2, skin, { shadow: 0.9 });
  });
  // the platform and its rail
  const plinth = S.pts(-70, floor, 70, floor - 1, 73, floor + 20, -73, floor + 21);
  felt(e, plinth, cream, { puff: 5, shadow: 1 });
  e.satin(plinth, (_x, y, r) => shade(cream, -0.02 - (y - floor) * 0.007 + (r - 0.5) * 0.05), 0, { w: 3, len: 52, shadow: 0.1 });
  for (let i = 0; i < 9; i++) e.line(-60 + i * 15, floor + 5, -60 + i * 15, floor + 17, shade(cream, -0.2), { w: 2, shadow: 0 });
  for (const x of [-63, 63]) e.satinPath(S.pts(x, -42, x, floor), 5.4, (_x, _y, r) => shade(cream, -0.03 + (r - 0.5) * 0.06), { w: 2.9, slant: 0.05, shadow: 0.9 });
  // the roof
  const rf = [...S.curve(S.pts(-78, -40, -52, -52, -22, -66, -3, -82)), ...S.curve(S.pts(4, -82, 24, -66, 53, -52, 78, -41))];
  felt(e, rf, roof, { puff: 8, lift: 1, shadow: 1 });
  const rim = S.resample(S.pts(-78, -40, 78, -41), 156 / 9), side = (u: number, t: number): [number, number] => { const q = rim[Math.round(u * 9)]!, k = t ** 0.72; return [lerp(q.x, 0, t), lerp(q.y, -83, k * 0.4 + t * 0.6 - Math.sin(t * Math.PI) * 0.12)]; };
  for (let i = 0; i < 9; i++) {
    const g: S.Shape = [];
    for (let j = 0; j <= 6; j++) g.push(...side(i / 9, j / 6));
    for (let j = 6; j >= 0; j--) g.push(...side((i + 1) / 9, j / 6));
    const c = i % 2 ? roof : cream, u = i / 8;
    e.satin(g, (_x, _y, r) => shade(c, 0.05 - u * 0.13 + (r - 0.5) * 0.05), Math.atan2(43, 78 * (1 - 2 * (i + 0.5) / 9)), { w: 2.6, len: 60, gloss: 0.8, shadow: 0.1 });
    // and the frill under it
    const x0 = rim[i]!.x, x1 = rim[i + 1]!.x;
    e.satin([x0, -41, x1, -41, x1 - 1, -34, lerp(x0, x1, 0.75), -30.6, (x0 + x1) / 2, -29.6, lerp(x0, x1, 0.25), -30.6, x0 + 1, -34], (_x, _y, r) => shade(c, -0.03 - u * 0.1 + (r - 0.5) * 0.05), 1.571, { w: 3, shadow: 0.8 });
  }
  e.bead(0, -86, 4, 0xe0ad50);
  // the front row. Nobody is keeping these
  const seatC: Rgb = 0x8a5a3a, chairAt = (x: number, y: number, k: number, a: number): void => put(e, { x, y, s: k, rot: a }, () => {
    const bar = (x0: number, y0: number, x1: number, y1: number, w: number, d = 0): void => void e.satinPath(S.pts(x0, y0, x1, y1), w, (_x, _y, r) => shade(seatC, d + (r - 0.5) * 0.08), { w: 3.3, slant: 0.05, shadow: 0.9 });
    bar(-11, -18, 13, 0, 3.4, -0.08);
    bar(11, -18, -13, 0, 3.4, -0.05);
    bar(-15, -18, 15, -18, 5, -0.03);
    bar(-13, -46, -13, -17, 4);
    bar(13, -46, 13, -17, 4);
    bar(-15, -43, 15, -43, 8, 0.07);
    bar(-13, -31, 13, -31, 5, 0.04);
  });
  chairAt(-66, 88, 1.12, -0.03);
  chairAt(-22, 89, 1.12, 0.03);
  chairAt(23, 88, 1.12, -0.02);
  chairAt(67, 88.6, 1.12, 0.05);
  // it has been like this since Tuesday
  for (let i = 0; i < 60; i++) {
    const x = -86 + ((i * 37) % 178), y = -88 + ((i * 61) % 166), l = 12 + e.rnd() * 7;
    if (Math.abs(x) < 78 - Math.max(0, -44 - y) * 1.7 && y > -88 && y < 28) continue;
    if (y < 40 && x > 80) continue;
    e.line(x, y, x - l * 0.3, y + l, e.rnd() < 0.6 ? 0x6c8ea8 : 0x9db9ca, { w: 2.3, shadow: 0.3, gloss: 0.9 });
  }
});

/** The 6.14, the weather, the sandwiches, and something it said at a wedding. */
const sorry: Recipe = (e) => {
  const grey: Rgb = 0xb9b6a6, green: Rgb = 0x3d6b5a, iron = metal('iron'), PX = 58;
  // the platform
  felt(e, S.pts(-90, 77, 90, 75, 90, 90, -90, 90), 0xbfb3a0, { puff: 4, shadow: 1 });
  e.satin(S.pts(-90, 77, 90, 75, 90, 82, -90, 84), (_x, _y, r) => shade(0xf0e6cf, (r - 0.5) * 0.06), 0, { w: 2.5, len: 38, shadow: 0.2 });
  for (const x of [-60, -14, 30, 76]) ink(e, S.pts(x, 84, x + 0.6, 90), 0x85796b, { w: 2, even: 0.8, shadow: 0 });
  // the post: railway green, a ball on the top
  const post = S.pts(PX - 5, -72, PX + 5, -72, PX + 5.6, 77, PX - 5.6, 77);
  tube(e, post, rounded(green, 1.1), { w: 2.4, len: 36, shadow: 1 });
  for (const [y, w, h] of [[73, 25, 8], [65, 18, 6], [-70, 15, 5]] as const) tube(e, S.rect(PX - w / 2, y - h / 2, w, h, 2), rounded(shade(green, 0.03)), { w: 2.1, shadow: 0.9 });
  e.satin(S.ellipse(PX, -79, 7, 7, 0, 20), (x, y, r) => shade(green, 0.11 - Math.hypot(x - PX + 2.6, y + 82) * 0.022 + (r - 0.5) * 0.04), 0.4, { w: 1.9, gloss: 1, shadow: 0.9 });
  // a wire that has given up being clipped on
  ink(e, S.curve(S.pts(PX + 4, 14, 74, -14, 72, -44, 60, -62, 42, -64, 34, -58)), 0x3a3540, { w: 2.4, even: 0.9 });
  // the bracket. It is meant to be horizontal
  e.satinPath(S.pts(PX - 4, -44, 34, -45), 7, (_x, y) => iron(clamp01(0.5 + (y + 44.5) / 8)), { w: 2.1, slant: 0, gloss: 0.9, shadow: 1 });
  // the horn, looking at its feet
  put(e, { x: 30, y: -48, rot: 0.98 }, () => {
    const L = 74, half = (y: number): number => 9 + 37 * clamp01((y - 8) / (L - 8)) ** 1.75, rim: S.Shape = [], far: S.Shape = [];
    for (let i = 0; i <= 14; i++) { const y = (i / 14) * L; rim.push(-half(y), y); far.unshift(half(y), y); }
    const flip = (p: S.Shape): S.Shape => { const o: S.Shape = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); return o; };
    const bell = [...rim, ...flip(flip(far))];
    // the works, at the back
    e.satin(S.blob(S.pts(-15, -24, 0, -28, 15, -24, 16, -4, 0, 1, -16, -4), 5), (x, _y, r) => iron(clamp01(0.5 + x / 32 + (r - 0.5) * 0.06)), 1.571, { w: 2.4, len: 24, gloss: 0.9, shadow: 1 });
    felt(e, bell, grey, { puff: 14, lift: 1, shadow: 1 });
    tube(e, bell, rounded(0xc9c4b0, 1.15), { w: 2.7, len: 26, gloss: 0.8, shadow: 0.1, across: (x, y) => 0.5 + x / (2 * half(y)) });
    ink(e, S.arc(0, 23, half(23), 4, 0, Math.PI, 14), shade(grey, -0.18), { w: 2.2, even: 0.8, shadow: 0 });
    // right down its throat
    e.satin(S.ellipse(0, L, 46, 21, 0, 40), (x, y, r) => shade(0x4b4653, (y - L) * 0.0045 - Math.max(0, 1 - Math.hypot(x / 30, (y - L) / 13)) * 0.12 + (r - 0.5) * 0.05), 0, { w: 2.5, len: 30, gloss: 0.4, shadow: 0.4 });
    for (const k of [0.72, 0.48]) ink(e, S.ellipse(0, L - 1, 46 * k, 21 * k, 0, 30), 0x837d86, { closed: true, w: 2, even: 0.5, shadow: 0 });
    e.satin(S.ellipse(0, L - 2, 10, 6.4, 0, 18), (x, _y, r) => iron(clamp01(0.34 + x / 30 + (r - 0.5) * 0.1)), 0.2, { w: 2, gloss: 1, shadow: 0.6 });
    hoop(e, 0, L, 46, 21, 5, rounded(0xd6d0bb), 'all', { w: 2.4 });
  });
  // it can't seem to stop
  for (const [t, x, y, s, a] of [['sorry', -87, 38, 21, 0.1], ['so sorry', -87, 63, 16.4, 0.03], ['sorry', 3, 69.6, 11.4, -0.03]] as const) put(e, { x, y, rot: a }, () => {
    // twice over, pale and dark, so that it can be heard on any cloth
    hand(e, t, -1, -1.2, s, C.milk, { w: s * 0.15, slope: 0.18, shake: 0, shadow: 0.6 });
    hand(e, t, 0.3, 0.4, s, 0x8f3f33, { w: s * 0.15, slope: 0.18, shake: 0, shadow: 0.3, gloss: 0.6 });
  });
  // which train it was
  put(e, { x: PX - 3, y: 32, rot: 0.03 }, () => {
    const p = S.rect(-29, -14, 58, 28, 4);
    felt(e, p, green, { puff: 4, shadow: 1 });
    e.back(S.rect(-25.6, -10.6, 51.2, 21.2, 2), C.cream, { w: 1.7, len: 5, closed: true, shadow: 0 });
    hand(e, '6.14', 0, 6.6, 14, C.cream, { align: 'center', w: 2.6, shake: 0.3 });
  });
};

/** Nine hundred and ninety-nine. The other one has been told that it's sky. */
const jigsaw: Recipe = (e) => {
  const W = 140, H = 104, NX = 4, NY = 3, cw = W / NX, ch = H / NY, x0 = -W / 2, y0 = -H / 2, HX = 2, HY = 0;
  const sky = ramp([[0, 0x8fb6c6], [0.6, 0xc4d5cf], [1, 0xefdcb4]]), sea = ramp([[0, 0x7fa9b8], [0.4, 0x4f7fa6], [1, 0x35587f]]);
  /** One side of a piece, from a to b, with its knob to the left (1) or the right (-1). */
  const side = (ax: number, ay: number, bx: number, by: number, k: number): S.Shape => {
    if (!k) return [ax, ay];
    const dx = bx - ax, dy = by - ay, at = (u: number, v: number): [number, number] => [ax + dx * u + dy * v * k, ay + dy * u - dx * v * k];
    return S.curve([...at(0, 0), ...at(0.2, 0.025), ...at(0.4, 0.015), ...at(0.4, 0.1), ...at(0.33, 0.2), ...at(0.42, 0.3), ...at(0.58, 0.3), ...at(0.67, 0.2), ...at(0.6, 0.1), ...at(0.6, 0.015), ...at(0.8, 0.025), ...at(1, 0)], 4).slice(0, -2);
  };
  const kv = (i: number, j: number): number => (i <= 0 || i >= NX ? 0 : (i + j) % 2 ? 1 : -1), kh = (i: number, j: number): number => (j <= 0 || j >= NY ? 0 : (i * 2 + j) % 3 ? 1 : -1);
  const px = (i: number): number => x0 + i * cw, py = (j: number): number => y0 + j * ch;
  const piece = (i: number, j: number): S.Shape => [
    ...side(px(i), py(j), px(i + 1), py(j), kh(i, j)), ...side(px(i + 1), py(j), px(i + 1), py(j + 1), kv(i + 1, j)),
    ...side(px(i + 1), py(j + 1), px(i), py(j + 1), -kh(i, j + 1)), ...side(px(i), py(j + 1), px(i), py(j), -kv(i, j)),
  ];
  const gull = (x: number, y: number, s: number): S.Shape => S.xf(S.curve(S.pts(-22, -3, -13, -10, -4, -5, 0, 1, 4, -5, 13, -11, 23, -5)), { x, y, s });
  const GX = px(HX), GY = py(0) + ch * 0.5;
  put(e, { x: -4, y: -22, rot: -0.05 }, () => {
    // the tray
    const t = S.rect(x0 - 11, y0 - 11, W + 22, H + 22, 7);
    felt(e, t, 0x8a5637, { puff: 6, lift: 1, shadow: 1 });
    e.satinPath(S.rect(x0 - 7.4, y0 - 7.4, W + 14.8, H + 14.8, 5), 7, (x, y, r) => shade(0xa56c45, 0.05 - (x + y) * 0.0006 + (r - 0.5) * 0.07), { w: 2.6, closed: true, slant: 0.05, gloss: 0.7, shadow: 0.3 });
    // the harbour
    const pic = S.rect(x0, y0, W, H), HZ = y0 + H * 0.52, gap = piece(HX, HY);
    e.fabric(pic, { color: 0xb9d0d0, weave: Weave.Felt, puff: 4, lift: 0.8, shadow: 0.9 });
    e.satin(S.rect(x0, y0, W, HZ - y0), (_x, y, r) => sky((y - y0) / (HZ - y0) + (r - 0.5) * 0.14), 0, { w: 2.7, len: 40, gloss: 0.5, shadow: 0.1 });
    e.satin(S.rect(x0, HZ, W, y0 + H - HZ), (_x, y, r) => sea((y - HZ) / (y0 + H - HZ) + (r - 0.5) * 0.18), 0, { w: 2.7, len: 40, gloss: 0.8, shadow: 0.1 });
    // the end of the harbour wall, and the light on it
    const wall = S.pts(x0, HZ - 3, x0 + 48, HZ + 1, x0 + 54, HZ + 14, x0, HZ + 17);
    e.satin(wall, (_x, y, r) => shade(0xc9b48e, (HZ - y) * 0.008 + (r - 0.5) * 0.07), 0, { w: 2.3, len: 18, shadow: 0.6 });
    const lx = x0 + 36;
    e.satin(S.pts(lx - 7.4, HZ + 1, lx - 4.6, HZ - 34, lx + 4.6, HZ - 34, lx + 7.4, HZ + 2), (x, y, r) => shade(Math.floor((HZ - y) / 8.4) % 2 ? 0xb5563f : C.milk, 0.02 - (x - lx + 6) * 0.007 + (r - 0.5) * 0.04), 0, { w: 2.1, shadow: 0.7 });
    e.satin(S.rect(lx - 4, HZ - 41, 8, 7.4), 0xf0cf72, 1.571, { w: 2, gloss: 1, shadow: 0.5 });
    e.satin(S.pts(lx - 7, HZ - 41, lx, HZ - 48, lx + 7, HZ - 41), C.navy, 0, { w: 1.9, shadow: 0.6 });
    // two boats
    for (const [bx, by, k, c] of [[24, HZ + 13, 1, C.madder], [52, HZ + 5, 0.62, C.bottle]] as const) put(e, { x: bx, y: by, s: k }, () => {
      e.satin(S.pts(0, -30, 0, -3, 17, -3), C.milk, 1.2, { w: 2.2, shadow: 0.6 });
      e.satin(S.pts(-2.4, -25, -2.4, -3, -13, -3), 0xe9c37a, 1.9, { w: 2.2, shadow: 0.6 });
      e.satin(S.blob(S.pts(-17, -1, 0, 0, 19, -2, 13, 7, 0, 8.4, -11, 7), 4), c, 0, { w: 2.1, shadow: 0.7 });
    });
    for (const [x, y, l] of [[-10, HZ + 26, 16], [42, HZ + 30, 13], [-52, HZ + 27, 12], [2, HZ + 40, 9], [58, HZ + 19, 8]] as const) e.line(x, y, x + l, y - 0.4, C.milk, { w: 2, shadow: 0 });
    // half a gull
    e.satinPath(gull(GX, GY, 1), (u) => 2 + 3.6 * Math.sin(u * Math.PI), (_x, _y, r) => shade(C.milk, -0.03 * r), { w: 1.8, slant: 0.4, shadow: 0.7 });
    // where it isn't
    e.fabric(gap, { color: 0x5b3a29, weave: Weave.Felt, puff: 6, lift: -1.1, shadow: 0 });
    hatch(e, gap, 0x74503a, 0.02, 6, { w: 1.4, len: 14 });
    // the cuts
    for (let j = 0; j < NY; j++) for (let i = 1; i < NX; i++) e.back([...side(px(i), py(j), px(i), py(j + 1), kv(i, j)), px(i), py(j + 1)], 0x4b5f70, { w: 1.6, len: 4.6, shadow: 0, gloss: 0.2 });
    for (let j = 1; j < NY; j++) for (let i = 0; i < NX; i++) e.back([...side(px(i), py(j), px(i + 1), py(j), kh(i, j)), px(i + 1), py(j)], 0x4b5f70, { w: 1.6, len: 4.6, shadow: 0, gloss: 0.2 });
    ink(e, gap, 0x3a2822, { closed: true, w: 2.2, even: 0.6, shadow: 0 });
  });
  // and where it is. It would like a minute
  put(e, { x: 57, y: 64.6, rot: 0.42 }, () => {
    const ox = px(HX) + cw / 2, oy = py(HY) + ch / 2, p = piece(HX, HY).map((v, i) => v - (i & 1 ? oy : ox));
    e.fabric(p.map((v, i) => v + (i & 1 ? 2.4 : 1.6)), { color: 0xa98a66, weave: Weave.Felt, puff: 2, shadow: 1 });
    e.fabric(p, { color: 0xa9c8cf, weave: Weave.Felt, puff: 5, lift: 1, shadow: 0.7 });
    e.satin(p, (_x, y, r) => sky((y + ch / 2) / (H * 0.52) + (r - 0.5) * 0.14), 0, { w: 2.5, len: 30, gloss: 0.5, shadow: 0.1 });
    ink(e, p, 0x4b5f70, { closed: true, w: 2, even: 0.6, shadow: 0.2 });
    const g = gull(GX - ox, GY - oy, 1), half = g.slice(Math.floor(g.length / 4) * 2);
    e.satinPath(half, (u) => 5.6 - 3.6 * u, (_x, _y, r) => shade(C.milk, -0.03 * r), { w: 1.8, slant: 0.4, shadow: 0.8 });
  });
};

/**
 * The first go at somebody else's dress. Unbleached, unhemmed, blue pencil down the seams, and all her pins still in. Her waist is on (0,0): 56 above it,
 * 84 of skirt below. `behind` and `front` are where her sleeves go, shoulder to cuff (`only`: those, and stop); `lit` is what the pins do when somebody finally puts a light on them.
 */
const toile = (e: Emb, o: { behind?: readonly S.Shape[]; front?: readonly S.Shape[]; sway?: number; lit?: boolean; only?: boolean } = {}): void => {
  const c: Rgb = o.lit ? 0xf3e4c2 : 0xe8d7b3, dark = shade(c, -0.15), pencil: Rgb = 0x5a7ba6, k = o.sway ?? 0, cloth: FabricOpts = { color: c, weave: Weave.Linen, puff: 11, lift: 0.9, shadow: 1, pitch: 1.7 };
  const sleeve = (p: S.Shape): void => {
    const q = S.curve(p, 10), b = band(q, (t) => 23 - 9 * smoothstep(0, 0.55, t)), n = q.length, x = q[n - 2]!, y = q[n - 1]!, a = Math.atan2(y - q[n - 5]!, x - q[n - 6]!);
    e.fabric(b, cloth);
    turn(e, b, dark, { depth: 9, w: 2 });
    for (const t of [0.42, 0.52]) { const i = Math.floor(t * (n / 2)) * 2, g = Math.atan2(q[i + 3]! - q[i + 1]!, q[i + 2]! - q[i]!) + 1.4; ink(e, S.pts(q[i]! - Math.cos(g) * 6, q[i + 1]! - Math.sin(g) * 6, q[i]! + Math.cos(g) * 5, q[i + 1]! + Math.sin(g) * 5), shade(c, -0.12), { w: 2, even: 0.4, shadow: 0 }); }
    e.satin(S.xf(S.ellipse(0, 0, 3.4, 7.6, 0, 18), { x, y, rot: a }), 0x6f5a48, a + 1.5, { w: 1.8, shadow: 0.4 });
    ink(e, S.xf(S.ellipse(0, 0, 3.8, 8, 0, 18), { x, y, rot: a }), shade(c, 0.05), { closed: true, w: 2, even: 1 });
  };
  for (const a of o.behind ?? []) sleeve(a);
  if (o.only) return;
  // the skirt, cut and not hemmed
  const hem: S.Shape = [];
  for (let i = 0; i <= 12; i++) { const u = i / 12; hem.push(57 - u * 114 + k, 80 + Math.sin(u * Math.PI) * 6 + (i % 2 ? 3.4 : 0)); }
  const skirt = [-15, 0, 15, 0, ...S.curve(S.pts(24, 12, 42 + k * 0.4, 44, 57 + k, 78)), ...hem, ...S.curve(S.pts(-57 + k, 78, -42 + k * 0.4, 44, -24, 12))];
  e.fabric(skirt, { ...cloth, puff: 18 });
  for (let i = 0; i < 26; i++) { const p = S.resample(hem, 4.7)[i]; if (p) e.line(p.x, p.y - 1, p.x + (e.rnd() - 0.5) * 3, p.y + 2 + e.rnd() * 4, shade(c, -0.04 - e.rnd() * 0.08), { w: 1.4, shadow: 0.2 }); }
  turn(e, skirt, dark, { depth: 15, w: 2.4, wrap: 0.05 });
  for (const [a, b, l] of [[-9, -36, 0.96], [-4, -17, 0.8], [1, 6, 1], [6, 27, 0.86], [11, 41, 0.97]] as const) {
    const x1 = a + (b + k - a) * l, y1 = 3 + 78 * l, p = S.curve(S.pts(a, 3, a + (x1 - a) * 0.34, y1 * 0.45, x1, y1));
    e.satinPath(p, (t) => 0.8 + 6.4 * t, (_x, _y, r) => shade(c, -0.085 + (r - 0.5) * 0.04), { w: 2.2, slant: 1.6, shadow: 0, gloss: 0.3 });
    ink(e, p.map((v, i) => v - (i & 1 ? 0 : 3.4)), shade(c, 0.055), { w: 2.4, even: 0.3, shadow: 0 });
  }
  // the bodice
  const bod = [...S.curve(S.pts(-24, -53, -11, -55, -9, -46, 0, -39, 9, -46, 11, -55, 24, -53)), ...S.curve(S.pts(25, -44, 21, -30, 19, -14, 15.6, 2)), ...S.curve(S.pts(0, 5, -15.6, 2, -19, -14, -21, -30, -25, -44))];
  e.satin(S.ellipse(0, -51, 12, 6, 0, 20), 0x7d6650, 0, { w: 2, shadow: 0.6 });
  e.fabric(bod, { ...cloth, puff: 13 });
  turn(e, bod, dark, { depth: 9, w: 2 });
  // where the mistakes are going to be
  e.run(S.curve(S.pts(0, -38, 0.6, -18, 0, 4)), pencil, { w: 1.9, len: 5, gap: 3, shadow: 0 });
  for (const s of [-1, 1]) e.run(S.curve(S.pts(s * 14, -34, s * 9, -18, s * 8, 1)), pencil, { w: 1.7, len: 4.4, gap: 2.8, shadow: 0 });
  e.run(S.curve(S.pts(-15, 1, 0, 5, 15, 1)), pencil, { w: 1.9, len: 5, gap: 3, shadow: 0 });
  e.line(26 + k * 0.4, 40, 33 + k * 0.4, 49, pencil, { w: 2.4, shadow: 0 });
  e.line(34 + k * 0.4, 40, 25 + k * 0.4, 48, pencil, { w: 2.4, shadow: 0 });
  for (const a of o.front ?? []) sleeve(a);
  // the pins
  const heads: readonly Rgb[] = [C.milk, C.rose, C.delft, C.honey, C.milk, C.duck];
  const pins: readonly (readonly [number, number, number])[] = [[-16, -47, -2.4], [15, -49, -0.6], [-9, -26, 2.7], [10, -24, 0.3], [-13, -8, 2.9], [14, -6, 0.1], [-22, 14, 2.5], [23, 17, 0.4], [-8, 25, 1.9], [12, 31, 1], [-34, 40 + k * 0.1, 2.6], [36 + k * 0.4, 30, 0.2], [-21 + k * 0.5, 52, 2.2], [4 + k * 0.6, 56, 1.5], [-45 + k * 0.8, 71, 2.8], [-24 + k * 0.8, 77, 2], [21 + k * 0.8, 74, 1.1], [45 + k * 0.8, 69, 0.5]];
  pins.forEach(([x, y, a], i) => put(e, { x, y, rot: a, s: 1.05 }, () => pin(e, 13, heads[i % 6]!)));
  if (o.lit) pins.forEach(([x, y, a], i) => {
    if (i % 3 === 1) return;
    const X = x + Math.cos(a) * 15.6 - 1, Y = y + Math.sin(a) * 15.6 - 1.2, r = i % 2 ? 7.4 : 10.4;
    for (const g of [0.12, 1.69]) e.line(X - Math.cos(g) * r, Y - Math.sin(g) * r, X + Math.cos(g) * r, Y + Math.sin(g) * r, 0xfff3cf, { w: 1.8, gloss: 1, shadow: 0 });
  });
};
/** In the wings, in case. She knows all the words. */
const calico1: Recipe = (e) => put(e, { x: 0.6, s: 0.984 }, () => {
  const velvet: Rgb = 0x2d6a5c, gilt: Rgb = 0xd2a04a;
  // the boards, with somebody else's light on them
  const boards = S.pts(-90, 71, 90, 71, 88, 91, -88, 91);
  e.satin(boards, (x, y, r) => mix(0xf2d490, 0x7a4c38, clamp01((x + 52 - (y - 80) * 1.1) / 52 + (r - 0.5) * 0.25)), 0, { w: 2.5, len: 34, shadow: 0.7 });
  const at = { x: 24, y: -8, rot: -0.09, s: 0.96 };
  // one hand on the curtain, or where a hand would be
  put(e, at, () => toile(e, { behind: [S.pts(-20, -45, -34, -38, -46, -34, -64, -34)], only: true }));
  const cloth = drape(e, -90, -34, -90, 76, velvet, { n: 3, flare: 1.02, dip: 3, w: 3, seed: 9 }), hem = cloth.slice(4);
  for (const p of S.resample(hem, 3.2)) e.line(p.x, p.y - 2, p.x + (e.rnd() - 0.5) * 2, p.y + 9 + e.rnd() * 3, shade(gilt, (e.rnd() - 0.5) * 0.14), { w: 2.5, shadow: 0.4 });
  e.chain(hem.map((v, i) => v - (i & 1 ? 3.4 : 0)), 0xe3b75f, 7, { w: 2.2, shadow: 0.4 });
  // and the rest of her
  put(e, at, () => toile(e, { front: [S.pts(20, -45, 38, -26, 34, -8, 10, -9)] }));
});
/** On in four minutes, in the wrong play. */
const calico2: Recipe = (e) => {
  const velvet: Rgb = 0x8f566a, R = 82, spot = S.ellipse(0, 0, R, R, 0, 60), Y = 43;
  felt(e, spot, 0xa3697a, { puff: 3, lift: 0.5, shadow: 0.6 });
  const up: S.Shape = [], down: S.Shape = [];
  for (let i = 0; i <= 40; i++) { const a = Math.asin(Y / R); up.push(R * Math.cos(Math.PI - a + ((Math.PI + 2 * a) * i) / 40), R * Math.sin(Math.PI - a + ((Math.PI + 2 * a) * i) / 40)); if (i <= 20) down.push(R * Math.cos(a + ((Math.PI - 2 * a) * i) / 20), R * Math.sin(a + ((Math.PI - 2 * a) * i) / 20)); }
  // the curtain, as it looks to whoever has the light on
  e.satin(up, (x, y, r) => { const t = ((x + 88) / 25.2) % 1; return shade(mix(velvet, 0xf0cda2, clamp01(1.22 - Math.hypot(x, y + 14) / 74)), 0.075 * Math.exp(-(((t - 0.3) / 0.2) ** 2)) - 0.12 * smoothstep(0.55, 0.95, t) - 0.05 * smoothstep(0.1, 0, t) + (r - 0.5) * 0.03); }, 1.571, { w: 3.2, len: 54, gloss: 0.6, shadow: 0.1 });
  e.satin(down, (_x, y, r) => shade(0xefcb8a, 0.05 - (y - Y) * 0.0015 + (r - 0.5) * 0.07), 0, { w: 2.7, len: 44, gloss: 0.7, shadow: 0.15 });
  ink(e, S.pts(-68, Y, 68, Y), 0x9a6450, { w: 2.4, even: 0.9, shadow: 0 });
  // the edge of it, which is never quite where you're standing
  e.stem(S.ellipse(0, 0, R, R, 0, 60), (_x, _y, r) => shade(0xf8e3a6, (r - 0.5) * 0.06), { w: 3, len: 12, closed: true, shadow: 0.5, gloss: 0.8 });
  e.run(S.ellipse(0, 0, R + 4.6, R + 4.6, 0, 60), 0xf0d48a, { w: 2.2, len: 9, gap: 5, closed: true, shadow: 0.3 });
  e.run(S.ellipse(0, 0, R + 8.8, R + 8.8, 0, 60), 0xe3b866, { w: 1.7, len: 5, gap: 9.4, closed: true, shadow: 0.2 });
  // her shadow, which has also turned out for it
  e.satin(S.blob(S.pts(-30, 60, 8, 54, 48, 50, 64, 55, 46, 65, 6, 70, -26, 68), 5), (_x, _y, r) => shade(0x9a6a4e, (r - 0.5) * 0.06), 0, { w: 2.5, len: 30, shadow: 0 });
  put(e, { x: 0, y: -7, rot: 0.03, s: 0.85 }, () => toile(e, { behind: [S.pts(-20, -46, -40, -50, -57, -60, -70, -74), S.pts(20, -46, 42, -48, 60, -54, 77, -61)], sway: -7, lit: true }));
};

export const KEEPSAKES_A: Record<string, Recipe> = {
  coats, bicycle, marrow, tortoise, tidy, bird, lint, 'ferry.1': ferry1, 'ferry.2': ferry2, lost, coat: childsCoat, band: brassBand, sorry, jigsaw, 'calico.1': calico1, 'calico.2': calico2,
};
