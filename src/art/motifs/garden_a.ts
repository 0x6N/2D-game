import type { Recipe } from '../../gfx/atlas.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { clamp01, lerp } from '../../core/math.ts';
import { type Emb, type Paint, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { C, LIT, band, chair, coat, edge, felt, foliage, hand, hoop, ink, linnet, metal, mitten, pelt, peg, plate, pocket, put, rays, rounded, seat, shoe, tag, tube, turn, twine, wicker, wood } from './kit.ts';

/** One thread, with a tremble in it. */
const tr = (c: Rgb, k = 0.05) => (_x: number, _y: number, r: number): Rgb => shade(c, (r - 0.5) * k);

/** On the washing line, over the smallest washing in the world. The song is one thread and nobody has found the end of it. */
const bird: Recipe = (e) => {
  twine(e, S.curve(S.pts(-90, 4, -40, 12, 14, 16, 54, 10, 90, -4)), 2.6);
  // a vest, for somebody a week old
  const vest = S.blob(S.pts(-74, 14, -62, 13, -56, 19, -48, 14, -36, 15, -26, 26, -34, 34, -39, 31, -38, 62, -56, 65, -73, 61, -71, 31, -77, 35, -85, 26), 4);
  felt(e, vest, 0xf6eedb, { weave: Weave.Knit, pitch: 1.5, puff: 7 });
  turn(e, vest, 0xd9c8a6, { depth: 8, w: 1.8 });
  e.run(S.curve(S.pts(-71, 57, -56, 60, -40, 58)), C.sky, { w: 1.6, len: 3.4, gap: 2.2 });
  for (const [x, y] of [[-70, 12], [-41, 14]] as const) put(e, { x, y, s: 0.9 }, peg);
  put(e, { x: 14, y: 14, s: 0.96 }, (q) => linnet(q));
  // the song: round, and round again, and off over the fence
  ink(e, S.curve(S.pts(-47, -73, -60, -84, -78, -84, -86, -70, -78, -57, -65, -61, -64, -75, -50, -86, -28, -89, -6, -86, 6, -76, 2, -66, -8, -71, -4, -84, 16, -89, 40, -84, 52, -72, 47, -62, 37, -67, 42, -80, 60, -83, 78, -74, 90, -56), 9), C.honey, { w: 2.1, even: 0.6 });
};

/** The place for the other one has been marked. */
const doll: Recipe = (e) => put(e, { y: 51 }, (q) => pocket(q, { eyes: 1 }));

/** One shoe, and how it was got from here to there: chair, table, door, gate. She gets surer of it as she goes, and smaller. */
const steps: Recipe = (e) => {
  const oak: Rgb = 0x7d4a2e, bar = (x0: number, y0: number, x1: number, y1: number, w: number, c: Rgb = oak): void => void e.satinPath(S.pts(x0, y0, x1, y1), w, (_x, _y, r) => shade(c, (r - 0.5) * 0.07), { w: 1.8, shadow: 0.4, slant: 0.1 });
  seat(e, -8, 74, 128, 0x6f7f52, { h: 8, n: 3 });
  put(e, { x: -12, y: 76 }, (q) => shoe(q));
  // strides: short and all over the place to begin with
  const way = S.resample(S.curve(S.pts(58, 70, 72, 74, 82, 64, 74, 54, 86, 42, 72, 26, 80, 12, 50, 14, 20, 10, 2, -8, -34, 2, -72, -6, -80, -30, -56, -44, -16, -46, 14, -48, 34, -45, 60, -44, 90, -58)), 0.5);
  for (let d = 0; d < way.length - 4; ) {
    const u = d / way.length, l = Math.round(lerp(6, 15, u)), p = way[d]!, q = way[Math.min(way.length - 1, d + l)]!;
    e.line(p.x, p.y, q.x, q.y, C.bark, { w: lerp(2.7, 2.1, u), shadow: 0.35 });
    d += l + Math.round(lerp(6, 9, u));
  }
  // chair
  put(e, { x: 52, y: 6, rot: 0.04 }, () => {
    bar(-10, -38, -10, 0, 4);
    bar(9, -17, 10, 1, 3.6);
    bar(-10, -7, 9, -7, 2.2);
    bar(-12, -17, 12, -16, 5, 0xa5683c);
  });
  // table
  put(e, { x: -32, y: -10 }, () => {
    bar(-15, -20, -16, 0, 3.4);
    bar(15, -20, 16, 0, 3.4);
    e.fabric(S.pts(-20, -24, 20, -24, 22, -11, 10, -14, 2, -9, -8, -14, -22, -10), { color: 0xefe4cc, print: Print.Gingham, color2: C.rose, scale: 6.4, puff: 3, shadow: 0.6, pitch: 1.2 });
    bar(-21, -24.6, 21, -24.6, 3, C.cream);
  });
  // door, ajar
  put(e, { x: -58, y: -50 }, () => {
    e.satin(S.rect(-10, -35, 20, 35), 0x4a3a44, 1.57, { w: 2, len: 18 });
    felt(e, S.pts(-4, -35, 13, -37, 13, 3, -4, 0), C.duck, { puff: 3 });
    e.back(S.pts(0, -31, 9, -32, 9, -19, 0, -18.6, 0, -31), shade(C.duck, -0.16), { w: 1.3, len: 4, shadow: 0 });
    e.back(S.pts(0, -14, 9, -14.4, 9, -2, 0, -3, 0, -14), shade(C.duck, -0.16), { w: 1.3, len: 4, shadow: 0 });
    e.bead(-1, -16.6, 1.9, 0xe0b04c);
  });
  // gate, wide open
  put(e, { x: 45, y: -58 }, () => {
    const pale: Rgb = 0xf7eeda, lee: Rgb = 0x6e6a86;
    bar(-20, -25, -20, 4, 5);
    for (let i = 0; i < 5; i++) {
      const x = -13 + i * 6.6, t = -23 - i * 0.7, b = 1 + i * 0.7;
      e.line(x + 2.7, t + 3, x + 2.7, b + 0.6, lee, { w: 1.7, shadow: 0 });
      e.satin([x - 2.2, b, x - 2.2, t + 2, x, t - 2.4, x + 2.2, t + 2, x + 2.2, b], (_x, _y, r) => shade(pale, (r - 0.5) * 0.05), 1.571, { w: 1.9, len: 40, shadow: 0.5 });
    }
    for (const [y0, y1] of [[-17, -18.2], [-5, -4]] as const) {
      e.line(-18, y0 + 2.4, 16, y1 + 2.4, lee, { w: 1.6, shadow: 0 });
      bar(-19, y0, 16, y1, 3.2, pale);
    }
  });
};

/** Turned out of house and hamper. One of them has got as far as the corner of the lid, and is sulking. */
const wigs: Recipe = (e) => {
  const cane: Rgb = 0xc9965c, hide: Rgb = 0x6d4030, brass = metal('brass');
  seat(e, -3, 80, 150, 0x5f6a4c);
  // the lid, thrown back, and what it is lined with
  const lid = S.pts(-74, -58, 61, -62, 59, -4, -70, -2);
  wicker(e, lid, shade(cane, -0.05), { every: 9, row: 4.6 });
  const lin = S.pts(-64, -49, 51, -52.6, 50, -4, -61, -2);
  e.fabric(lin, { color: 0xefe3c8, weave: Weave.Linen, print: Print.Stripes, color2: 0xa9bfc4, color3: 0xc88f86, scale: 17, puff: 5, lift: 0.7, shadow: 0.6, pitch: 1.5 });
  e.run(S.pts(-59, -4, -61, -46, 48, -49.4, 47.4, -8), 0xb87a72, { w: 1.6, len: 4.4, gap: 3, shadow: 0.1 });
  // the dark inside, and a pillow
  e.satin(S.pts(-71, -8, 60, -10, 65, 10, -74, 12), tr(0x4a3230, 0.06), 0, { w: 2.4, len: 36, gloss: 0.2, shadow: 0.2 });
  const pil = S.blob(S.pts(-62, 4, -60, -13, -40, -20, -4, -17, 30, -19, 50, -12, 52, 4, 0, 12), 5);
  felt(e, pil, C.milk, { puff: 13, weave: Weave.Linen, pitch: 1.3 });
  turn(e, pil, 0xd3c5cd, { depth: 12, w: 2.2 });
  // the hamper
  const box = S.pts(-78, 4, 67, 2, 63, 78, -73, 80);
  wicker(e, box, cane, { every: 10, row: 4.9 });
  for (const [x, l] of [[-57, 54], [48, 60]] as const) {
    e.satinPath(S.curve(S.pts(x, 3, x + 1.4, 3 + l * 0.5, x + 0.4, 3 + l)), 9, tr(hide, 0.07), { w: 2, slant: 0.05, shadow: 0.7 });
    e.satinPath(S.rect(x - 6.6, 60, 14, 11, 2), 2.6, (px, _y, r) => brass(clamp01(0.4 + (px - x) / 40 + (r - 0.5) * 0.2)), { w: 1.6, closed: true, gloss: 1, shadow: 0.7 });
    e.line(x + 0.4, 61, x + 0.4, 70, 0xe3bd6a, { w: 1.7, gloss: 1 });
  }
  for (const [y, k] of [[79.4, 4.6], [4, 5.6]] as const) twine(e, S.curve(S.pts(y < 9 ? -79 : -74, y, -4, y - 0.4, y < 9 ? 68 : 64, y - 2)), k, shade(cane, 0.03));
  // a cot blanket, over the side
  const wool: Rgb = 0xd99a92, bl = S.blob(S.pts(-26, -4, 0, -8, 26, -8, 42, -4, 44, 11, 39, 21, 22, 17, 4, 23, -14, 18, -27, 21, -30, 8), 5);
  e.fabric(bl, { color: wool, weave: Weave.Knit, pitch: 1.9, puff: 8, lift: 0.9, shadow: 1 });
  turn(e, bl, shade(wool, -0.1), { depth: 8, w: 2 });
  // evicted: a tie-wig, with its back to the room
  put(e, { x: 56, y: -53, rot: 0.1, s: 0.96, flip: true }, () => {
    const hair: Rgb = 0xf1edf0, dim: Rgb = 0xa297b4, tie: Rgb = 0x443350;
    e.satinPath(S.curve(S.pts(24, 16, 33, 26, 33, 42, 27, 54)), (t) => 11 * (1 - t * 0.75), (x, y, r) => mix(hair, dim, clamp01(0.2 + (x - 24) / 16 + (Math.sin(y * 0.9) > 0.5 ? 0.35 : 0) + (r - 0.5) * 0.2)), { w: 2, slant: 0.7, shadow: 0.8, gloss: 0.8 });
    const cap = S.blob(S.pts(-19, -3, -27, -14, -24, -28, -9, -37, 9, -35, 23, -24, 29, -7, 26, 10, 16, 19, 4, 14, -6, 11, -12, 3), 6);
    felt(e, cap, shade(dim, 0.06), { puff: 13, lift: 1, shadow: 1 });
    // combed back from the forehead to the ribbon
    for (let i = 0; i < 11; i++) {
      const u = i / 10, a = lerp(3.5, 6.75, u), x0 = lerp(-19, -7, u ** 1.6), y0 = lerp(-4, 9, u ** 1.6), k = lerp(1, 0.52, u);
      ink(e, S.curve(S.pts(x0, y0, x0 * 0.4 + 0.6 * (2 + Math.cos(a) * 27 * k), y0 * 0.4 + 0.6 * (-8 + Math.sin(a) * 27 * k), lerp(2, 22, u * 0.5) + (1 - u) * 6, lerp(-35, 2, u), lerp(24, 14, u), lerp(-20, 8, u), 25, 14)), (x, y, r) => mix(hair, dim, clamp01((i % 3 === 1 ? 0.5 : 0) + (x + y + 6) / 90 + (r - 0.5) * 0.15)), { w: 3.4, even: 0.75, gloss: 0.8, shadow: 0.35, len: 11 });
    }
    // three rolls over the ear
    for (const [x, y, w] of [[4, 11, 11], [5, 2, 11.6], [3, -7, 11]] as const) {
      e.satin(S.ellipse(x, y, w, 5.6, -0.08, 20), (_x, yy, r) => mix(hair, dim, clamp01(0.15 + (yy - y) / 7.6 + (r - 0.5) * 0.25)), 1.5, { w: 1.9, shadow: 0.9, gloss: 0.8 });
      e.back(S.curve(S.pts(x - w + 1, y + 0.6, x - w + 5, y - 3, x - w + 7, y + 1.6, x - w + 4, y + 2)), 0x75698c, { w: 1.6, len: 2.6, shadow: 0 });
    }
    for (const a of [-2.5, 0.5]) e.satin(S.leaf(26, 16, 17, 11, a, 0.72), tr(tie, 0.08), a + 1.3, { w: 1.9, shadow: 0.8, gloss: 0.9 });
    for (const [x, y] of [[20, 33], [38, 28]] as const) e.satinPath(S.pts(26, 16, x, y), (t) => 3 + t * 3, tr(tie, 0.08), { w: 1.7, slant: 0.3, shadow: 0.7, gloss: 0.9 });
    e.knot(26, 16, 4, tie);
  });
  // what it says on it
  put(e, { x: -5, y: 50, rot: -0.05 }, () => {
    tag(e, 84, 38, { c: C.cream, string: false });
    hand(e, 'WIGS', 9, 9, 18.5, C.ink, { align: 'center', w: 3 });
  });
  for (const s of [0, 3.4]) twine(e, S.curve(S.pts(-35, 50, -44, 36 - s, -43 + s, 18, -38 - s * 0.6, 3)), 2, C.oat);
  // the tenant
  put(e, { x: 6, y: -7, rot: -0.2, s: 1.14 }, () => {
    const skin: Rgb = 0xeeb79b, dk = shade(skin, -0.14);
    const arm = S.blob(S.pts(-10, 6, -9.4, -6, -7.6, -14, 7.4, -14, 9.6, -6, 10, 6), 4);
    felt(e, arm, C.milk, { puff: 9, weave: Weave.Linen, pitch: 1.2, shadow: 0.9 });
    turn(e, arm, 0xcfc3d0, { depth: 8, w: 1.9 });
    for (let i = 0; i < 10; i++) e.line(-8.4 + i * 1.85, -11.6, -10 + i * 2.2, -17.4, i % 2 ? 0xbdd2d8 : C.milk, { w: 2, shadow: 0.45 });
    const palm = S.blob(S.pts(-8, -17, -11.6, -25, -11, -35, -4, -40, 5, -40, 11.4, -35, 11.6, -25, 8, -17), 5);
    felt(e, palm, skin, { puff: 9, shadow: 0.9 });
    turn(e, palm, dk, { depth: 6, w: 1.7 });
    for (const [x, y, l] of [[-7.8, -37.6, 10], [-2.7, -39.6, 12.4], [2.6, -39.8, 12.2], [7.6, -38, 9.6]] as const)
      e.satinPath(S.curve(S.pts(x, y, x * 0.99, y + l * 0.5, x * 0.93, y + l)), 5, (px, _y, r) => shade(skin, 0.06 - clamp01((px - x + 2.5) / 5) * 0.11 + (r - 0.5) * 0.04), { w: 1.6, slant: 0.1, shadow: 0.6 });
    e.satinPath(S.curve(S.pts(-10.6, -21, -4, -25.6, 5.6, -24.4)), 6, (_x, y, r) => shade(skin, 0.06 - clamp01((y + 27) / 5) * 0.1 + (r - 0.5) * 0.04), { w: 1.6, slant: 0.1, shadow: 0.8 });
  });
  // tucked in
  e.satinPath(S.curve(S.pts(-28, -4, 0, -8.6, 26, -8.6, 44, -3)), 6.6, (_x, y, r) => shade(C.cream, -0.02 - clamp01((y + 9) / 9) * 0.07 + (r - 0.5) * 0.05), { w: 2, slant: 0.15, gloss: 0.9, shadow: 0.5 });
};

/** One performance only. The label is still on. */
const loaf: Recipe = (e) => {
  const crumb: Rgb = 0xf3deae, wrap: Rgb = 0xf6eedd, dim: Rgb = 0xc6b6bf, cloth = { color: wrap, weave: Weave.Knit, pitch: 2, puff: 18, lift: 0.95, shadow: 1 };
  /** A fringe along an edge, hanging the way the edge faces. */
  const fringe = (p: S.Shape, l: number, sd: number): void => S.resample(p, 3.3).forEach((q) => void e.line(q.x, q.y, q.x - q.ty * l * sd * (0.8 + e.rnd() * 0.4) + (e.rnd() - 0.5) * 2.6, q.y + q.tx * l * sd * (0.8 + e.rnd() * 0.4) + (e.rnd() - 0.5) * 2.6, shade(wrap, -0.03 - e.rnd() * 0.07), { w: 1.8, shadow: 0.5 }));
  put(e, { x: 1, y: -5, rot: -0.92 }, () => {
    // as much of the shawl as goes behind
    const back = S.blob(S.pts(-46, -2, -52, -24, -42, -44, -20, -40, 20, -46, 44, -50, 53, -28, 47, 2, 0, 30), 5);
    fringe(S.curve(S.pts(-50, -6, -55, -26, -44, -46)), 6, 1);
    fringe(S.curve(S.pts(46, -51, 55, -30, 50, -6)), 6, 1);
    e.fabric(back, cloth);
    turn(e, back, dim, { depth: 14, w: 2.4, wrap: -0.3 });
    // the understudy
    const crust = S.blob(S.pts(-33, 24, -37, -14, -35, -50, -22, -78, 0, -87, 22, -78, 35, -52, 37, -16, 33, 24), 6);
    felt(e, crust, 0xc78a45, { puff: 30, lift: 1, shadow: 1 });
    e.satin(crust, (x, y, r) => mix(0xe2aa5c, 0x87481f, clamp01(Math.hypot(x + 9, (y + 46) * 0.66) / 40 - 0.2 + (r - 0.5) * 0.2)), 0.04, { w: 2.6, len: 26, gloss: 0.6, shadow: 0.2 });
    for (const [y, l] of [[-62, 42], [-41, 55], [-19, 56]] as const) {
      const a = -0.44, x0 = -Math.cos(a) * l * 0.5, y0 = y - Math.sin(a) * l * 0.5;
      e.satin(S.leaf(x0 + 1, y0 + 2.6, l, 15, a, 0.5), tr(0x7a401d, 0.08), a + 1.57, { w: 2, shadow: 0 });
      e.satin(S.leaf(x0, y0, l, 11, a, 0.5), (_x, _y, r) => shade(crumb, (r - 0.6) * 0.12), a + 1.4, { w: 2, shadow: 0.1, gloss: 0.2 });
      ink(e, S.curve(S.pts(x0, y0, -1.4, y - 7, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l)), 0xecbd70, { w: 2.4, even: 0.3 });
    }
    // flour
    for (let i = 0; i < 9; i++) { const x = -26 + e.rnd() * 26, y = -76 + e.rnd() * 30; e.line(x, y, x + 2 + e.rnd() * 3, y - 1, 0xf2dfbb, { w: 1.4, shadow: 0, gloss: 0.1 }); }
    // one side over, then the other
    const under = S.blob(S.pts(52, -30, 53, 6, 47, 46, 30, 78, 6, 88, -6, 60, -12, 34, 6, 14, 28, -10, 42, -32), 5);
    e.fabric(under, cloth);
    turn(e, under, dim, { depth: 16, w: 2.4 });
    ink(e, S.curve(S.pts(42, -32, 28, -9, 6, 15, -10, 32)), C.milk, { w: 3, even: 0.9, shadow: 0.6 });
    const over = S.blob(S.pts(-52, -24, -40, -22, -24, -2, -4, 16, 20, 34, 47, 46, 42, 64, 28, 81, 4, 91, -22, 84, -42, 60, -53, 20), 5), hem = S.curve(S.pts(-44, -25, -24, -3, -4, 16, 20, 34, 48, 47));
    e.fabric(over, cloth);
    turn(e, over, dim, { depth: 17, w: 2.4 });
    for (const [d, c] of [[7, 0xcdbcc2], [11, 0xcdbcc2]] as const) ink(e, hem.map((v, i) => v + (i & 1 ? d * 0.82 : -d * 0.56)), c, { w: 1.8, even: 0.9, shadow: 0 });
    // folds, all from the pin
    for (const p of [S.pts(-6, 32, -24, 38, -44, 36), S.pts(-4, 36, -20, 54, -36, 66), S.pts(0, 40, -6, 62, -14, 82), S.pts(6, 42, 10, 60, 12, 82)]) ink(e, S.curve(p), 0xaa99a6, { w: 3.2, even: 0.2, shadow: 0 });
    fringe(hem, 7, -1);
    ink(e, hem, C.milk, { w: 3, even: 0.9, shadow: 0.4 });
    // the pin
    put(e, { x: 0, y: 24, rot: 0.75 }, () => {
      const wire = metal('steel');
      ink(e, S.curve(S.pts(20, 4, 0, 5.4, -14, 4.4, -20, 0, -15, -4.6, -11, 0, -14, 2.6, -16, -4.4, 0, -5.8, 20, -4)), (_x, y) => wire(clamp01(0.5 + y / 14)), { w: 2.4, even: 1, gloss: 1, shadow: 0.8, len: 6 });
      const cap = S.blob(S.pts(16, -7, 26, -7, 31, 0, 26, 7, 16, 7), 4);
      felt(e, cap, 0x6f98ad, { puff: 5, shadow: 0.9 });
      e.satin(cap, (_x, y, r) => shade(0x6f98ad, 0.08 - (y + 7) * 0.014 + (r - 0.5) * 0.04), 0, { w: 1.8, gloss: 1, shadow: 0.1 });
    });
  });
  // property of the property department
  const T = { x: -44, y: 62, rot: 0.08 };
  put(e, T, () => {
    put(e, { flip: true }, () => tag(e, 80, 42, { string: false }));
    hand(e, 'BABY', -9, 9.4, 19, C.ink, { align: 'center', w: 3 });
  });
  for (const s of [0, 1]) twine(e, S.curve(S.pts(-14, 65, 0, 58 + s * 4, 11, 38 + s * 4, 10, 14)), 2, C.oat);
};

/** It comes out of the spout already ruled, and there it is on the middle line. */
const kettle: Recipe = (e) => {
  const cu = metal('copper'), iron = metal('iron');
  seat(e, 10, 78, 128, 0x5f6a4c);
  // handle, up over the back
  const arch = S.curve(S.pts(-30, 4, -32, -20, -14, -40, 14, -45, 40, -38, 54, -18, 50, 4), 10);
  e.satinPath(arch, 6, (x, y, r) => cu(clamp01(0.3 + (x + y) / 160 + (r - 0.5) * 0.12)), { w: 1.9, slant: 0.1, gloss: 0.9, shadow: 0.8 });
  // spout
  const neck = S.curve(S.pts(-34, 44, -54, 34, -64, 10, -72, -6, -86, -14)), sp = band(neck, (t) => 30 * (1 - t) ** 1.4 + 11);
  felt(e, sp, 0xb06a45, { puff: 8, shadow: 0.9 });
  e.satinPath(neck, (t) => 30 * (1 - t) ** 1.4 + 11, (x, y, r) => cu(clamp01(0.2 + (x * 0.5 + 58 + y * 0.5) / 60 + (r - 0.5) * 0.12)), { w: 2.2, slant: 0.1, gloss: 0.9, shadow: 0.2 });
  // body
  const half = (y: number): number => 60 * Math.sqrt(Math.max(0.08, 1 - ((y - 34) / 46) ** 2 * 0.62));
  const L: S.Shape = [], R: S.Shape = [];
  for (let y = -4; y <= 76; y += 5) { L.push(10 - half(y), y); R.unshift(10 + half(y), y); }
  const body = [...S.arc(10, -4, 41, 7, 0, -Math.PI, 14), ...L, ...S.arc(10, 76, half(76), 6, Math.PI, 0, 14), ...R];
  felt(e, body, 0xb06a45, { puff: 24, lift: 0.9, shadow: 1 });
  e.satin(body, (x, y, r) => shade(cu(clamp01(0.5 + (x - 10) / (2.06 * half(y)) + (r - 0.5) * 0.06)), y > 60 ? -(y - 60) * 0.007 : 0), 1.571, { w: 2.6, len: 90, gloss: 0.9, shadow: 0.1 });
  hoop(e, 10, 75, half(76), 6, 4, cu, 'front', { w: 2 });
  // lid
  put(e, { x: 10, y: -7, rot: 0.09 }, () => {
    const d = [...S.curve(S.pts(-34, 0, -26, -9, -10, -14, 10, -14, 26, -9, 34, 0)), ...S.arc(0, 0, 34, 6, 0, Math.PI, 14)];
    felt(e, d, 0xb06a45, { puff: 8, shadow: 1 });
    e.satin(d, (x, _y, r) => cu(clamp01(0.5 + x / 70 + (r - 0.5) * 0.06)), 1.571, { w: 2.3, len: 26, gloss: 0.9, shadow: 0.1 });
    hoop(e, 0, 0, 35, 6, 3, cu, 'front', { w: 1.9 });
    e.satinPath(S.pts(0, -13, 0, -19), 7, (x, _y, r) => iron(clamp01(0.4 + x / 10 + (r - 0.5) * 0.1)), { w: 1.8 });
    e.satin(S.ellipse(0, -23, 9, 6, 0, 18), (x, y, r) => iron(clamp01(0.4 + (x + y + 23) / 22 + (r - 0.5) * 0.1)), 0, { w: 1.9, gloss: 0.9, shadow: 0.8 });
  });
  // the grip
  e.satinPath(arch.slice(38, 86), 11, (_x, y, r) => shade(0x6d4030, 0.05 - (y + 40) * 0.012 + (r - 0.5) * 0.07), { w: 2.2, slant: 0.1, shadow: 0.7 });
  // steam, ruled
  for (let i = 0; i < 5; i++) {
    const y = -86 + i * 8.6, p = S.curve(S.pts(-86 + i * 1.6, -18 + i * 0.6, -91 + i * 3, -34 + i * 2, -84 + i * 5, y + 26 - i * 3, -58 + i * 4, y + 3, -26, y - 1, 10, y + 1.6, 50, y - 0.6, 90 - (i % 2) * 5, y + 1), 10);
    ink(e, p.map((v, j) => v + (j & 1 ? 1.4 : 0.6)), 0x8f8a9c, { w: 2, even: 0.5, shadow: 0, len: 9 });
    ink(e, p, C.milk, { w: 2.4, even: 0.5, shadow: 0.1, gloss: 0.7, len: 9 });
  }
  // B flat
  const y = -86 + 2 * 8.6;
  e.back(S.pts(34, y - 21, 34.6, y + 7), C.ink, { w: 2.6, len: 6 });
  ink(e, S.curve(S.pts(34, y - 2, 40, y - 6.6, 45, y - 3, 41, y + 3.6, 34.6, y + 7.6)), C.ink, { w: 3.2, even: 0.6, len: 6 });
  e.satin(S.ellipse(64, y, 8, 5.6, -0.4, 18), C.ink, 0.5, { w: 1.9, gloss: 0.6 });
  e.back(S.pts(57, y + 2, 57.4, y + 30), C.ink, { w: 2.4, len: 7 });
};

/** As high as it goes. Back where it started, two hands are already held out for it. */
const again: Recipe = (e) => {
  const px = -36, py = -74, R = 112, th = 0.9, at = (r: number, a: number): [number, number] => [px + Math.sin(a) * r, py + Math.cos(a) * r];
  // the bough, and its leaves
  const bough = S.curve(S.pts(-92, -58, -70, -70, -40, -77, -10, -76, 14, -82, 34, -81));
  for (const [x, y, l, a] of [[31, -81, 20, 0.35], [22, -82, 17, 1.2], [8, -80, 16, -1], [-56, -73, 17, -1.7], [-74, -66, 18, 1.5]] as const) foliage(e, x, y, l, l * 0.52, a, { c: 0x6d8f4c });
  e.satinPath(bough, (t) => 15 - t * 10, (x, y, r) => mix(0xa3724e, 0x553829, clamp01(0.5 + (y + 75 + x * 0.09) / 13 + (r - 0.5) * 0.5)), { w: 2.2, slant: 0.9, shadow: 0.8 });
  // there and back, there and back
  for (const [r, a0, a1] of [[R + 13, -0.32, 0.62], [R + 4, -0.22, 0.5], [R - 5, -0.1, 0.42]] as const) {
    const p: S.Shape = [];
    for (let i = 0; i <= 24; i++) p.push(...at(r, lerp(a0, a1, i / 24)));
    e.run(p.map((v, i) => v + (i & 1 ? 1.2 : 0.8)), 0x4c5a3c, { w: 2, len: 9, gap: 6.4, shadow: 0 });
    e.run(p, C.cream, { w: 2.6, len: 9, gap: 6.4 });
  }
  const [sx, sy] = at(R, th), skin: Rgb = 0xeeb79b;
  put(e, { x: sx, y: sy, rot: -th, s: 1.28 }, () => {
    const L = R / 1.28, knit: Rgb = 0xcf8a7e, sock: Rgb = C.cream;
    // the far side of everything
    twine(e, S.pts(13, 0, 5, -L), 2, C.oat);
    const leg = (p: S.Shape, x: number, y: number, a: number, dl: number): void => {
      e.satinPath(S.curve(p), (t) => 13 - t * 3.4, (_x, yy, r) => shade(sock, dl - clamp01((yy + 14) / 14) * 0.08 + (r - 0.5) * 0.04), { w: 1.9, slant: 0.1, shadow: 0.7 });
      put(e, { x, y, rot: a }, () => {
        const b = S.blob(S.pts(-5, 7, -7, -3, -3, -8, 5, -7, 14, -4, 17, 3, 13, 7), 5);
        felt(e, b, C.conker, { puff: 7, shadow: 0.9 });
        e.satin(b, (qx, qy, r) => shade(C.conker, 0.1 - clamp01(Math.hypot(qx - 1, qy + 5) / 18 + (r - 0.5) * 0.1) * 0.24), 1.3, { w: 1.8, len: 18, gloss: 0.8, shadow: 0.1 });
        e.satinPath(S.curve(S.pts(-6, 7.6, 4, 8.4, 15, 7)), 3, 0xdcc697, { w: 1.6, shadow: 0.4 });
        e.satinPath(S.pts(-4, -3, 5, -1), 3.4, shade(C.conker, 0.08), { w: 1.5, shadow: 0.5 });
      });
    };
    leg(S.pts(2, -9, 20, -17, 34, -24), 39, -26, 0.95, -0.06);
    // seat
    wood(e, S.pts(-19, 0, 19, -2, 20, 4, -18, 6), 0xb57f4e, { gap: 3, puff: 3 });
    leg(S.pts(2, -6, 22, -10, 37, -13), 42, -15, 1.05, 0);
    // coat
    const body = S.blob(S.pts(-13, 1, -20, -14, -20, -32, -11, -41, 1, -38, 8, -24, 15, -9, 13, 1), 5);
    e.fabric(body, { color: knit, weave: Weave.Knit, pitch: 1.6, puff: 12, lift: 0.95, shadow: 1 });
    turn(e, body, shade(knit, -0.12), { depth: 9, w: 1.9 });
    // a sun-bonnet, seen from where it hides whoever is in it
    const cap = S.blob(S.pts(-26, -46, -30, -58, -23, -70, -9, -73, 2, -66, 3, -52, -5, -42, -17, -39), 6), white: Rgb = 0xf4ead6;
    felt(e, cap, white, { puff: 15, lift: 1, shadow: 1 });
    e.satin(cap, (x, y, r) => shade(white, -0.02 - clamp01(Math.hypot(x + 18, y + 64) / 34 + (r - 0.5) * 0.14) * 0.16), -0.5, { w: 2, len: 20, shadow: 0.1 });
    const brim = S.blob(S.pts(0, -72, 14, -72, 19, -60, 15, -45, 3, -40, -5, -43, -2, -56, -5, -68), 5);
    felt(e, brim, white, { puff: 6, shadow: 1 });
    e.satinPath(S.curve(S.pts(5, -73, 8, -58, 0, -41)), 19, (x, y, r) => shade(white, (Math.floor((y + 80) / 4.6) & 1 ? 0.01 : -0.06) - x * 0.002 + (r - 0.5) * 0.03), { w: 1.9, slant: 0.1, shadow: 0.2 });
    e.satinPath(S.curve(S.pts(-1, -73, -1, -57, -7, -41)), 4, 0x7fa3b4, { w: 1.7, shadow: 0.6, gloss: 0.8 });
    // the near rope, and holding on
    twine(e, S.pts(-13, 3, -5, -L), 2.2, C.oat);
    const sl = S.curve(S.pts(-10, -32, 0, -26, 0, -34, -7, -42));
    void sl;
    e.satinPath(S.curve(S.pts(-15, -33, -5, -24, -7, -38)), (t) => 11 - t * 2, (x, _y, r) => shade(knit, 0.05 - (x + 14) * 0.006 + (r - 0.5) * 0.05), { w: 1.9, slant: 0.1, shadow: 0.8 });
    e.satin(S.ellipse(-8.6, -41, 5, 5.6, 0.2, 14), (x, _y, r) => shade(skin, 0.03 - (x + 9) * 0.014 + (r - 0.5) * 0.04), 0.2, { w: 1.6, shadow: 0.7 });
  });
};

/** It has a last line. Look between the bars. */
const lullaby: Recipe = (e) => {
  const white: Rgb = 0xf5edde, shadeOf: Rgb = 0x9d92ae, X = -36;
  const pole = (x0: number, y0: number, x1: number, y1: number, w: number): void => {
    const up = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    e.satinPath(S.pts(x0, y0, x1, y1), w, (x, y, r) => mix(white, shadeOf, clamp01(0.12 + (up ? (x - x0) / w : (y - (y0 + ((x - x0) / (x1 - x0)) * (y1 - y0))) / w) * 0.9 + (r - 0.5) * 0.12)), { w: 2.1, slant: 0.06, shadow: 0.7, gloss: 0.7 });
  };
  // bedclothes
  const bed = S.blob(S.pts(6, 60, 6, 26, 18, 12, 40, 8, 62, 14, 80, 8, 86, 20, 86, 60), 5), wool: Rgb = 0x86a7b4;
  e.fabric(bed, { color: wool, weave: Weave.Knit, pitch: 2.1, puff: 16, lift: 0.9, shadow: 0.6 });
  turn(e, bed, shade(wool, -0.12), { depth: 13, w: 2.2 });
  // the side of the cot
  for (const x of [22, 38, 55, 71]) pole(x, -58, x + 0.6, 64, 5);
  pole(2, -61, 88, -64, 8.6);
  pole(2, 66, 88, 64, 9);
  for (const x of [5, 87]) {
    pole(x, -66, x, 84, 9.4);
    e.satin(S.ellipse(x, -73, 7, 7.4, 0, 18), (px, py, r) => mix(white, shadeOf, clamp01(0.1 + (px - x + py + 73) / 16 + (r - 0.5) * 0.12)), 0.2, { w: 1.9, gloss: 0.9, shadow: 0.8 });
  }
  // a stool
  for (const [a, b] of [[-66, -72], [-8, -3]] as const) e.satinPath(S.pts(a, 68, b, 86), 6, tr(0x7d4a2e, 0.08), { w: 2, slant: 0.1, shadow: 0.7 });
  const top = S.rect(-80, 60, 88, 10, 4);
  wood(e, top, 0xa86d44, { gap: 3.4 });
  // toadstool: stalk, with somebody in
  const stalk = S.blob(S.pts(X - 17, 4, X + 17, 4, X + 19, 30, X + 28, 58, X, 63, X - 28, 58, X - 19, 30), 6);
  felt(e, stalk, 0xf3e6c8, { puff: 16, shadow: 1 });
  tube(e, stalk, rounded(0xf0dfba, 0.9), { w: 2.4, len: 30, across: (x, y) => 0.5 + (x - X) / (2 * lerp(18, 29, clamp01((y - 4) / 56))), shadow: 0.1 });
  const door = [...S.arc(X - 2, 40, 9, 12, Math.PI, Math.PI * 2, 12), X + 7, 60, X - 11, 60];
  e.satin(door, (_x, y, r) => mix(0xfbe3a0, 0xe59a38, clamp01((y - 32) / 30 + (r - 0.5) * 0.3)), 1.571, { w: 2, len: 30, shadow: 0, gloss: 0.9 });
  ink(e, [X - 11, 60, ...S.arc(X - 2, 40, 9, 12, Math.PI, Math.PI * 2, 12), X + 7, 60], 0x8a5a36, { w: 2.8, even: 1 });
  e.knot(X + 3, 49, 1.8, 0x8a5a36);
  // cap
  const under = S.ellipse(X, 9, 45, 9, 0, 30);
  e.satin(under, (x, y, r) => mix(0xf6d083, 0xc98246, clamp01(Math.abs(x - X) / 60 + (y - 9) / 30 + (r - 0.5) * 0.2)), 1.571, { w: 2, shadow: 0.9 });
  const cap = [...S.curve(S.pts(X - 46, 9, X - 43, -14, X - 26, -36, X, -45, X + 26, -36, X + 43, -14, X + 46, 9)), ...S.arc(X, 7, 46, 6, 0, Math.PI, 16)], hat: Rgb = 0xbd5a43;
  felt(e, cap, hat, { puff: 24, lift: 1, shadow: 1 });
  e.satin(cap, (x, y, r) => shade(mix(0xd9764f, 0x8d3b34, clamp01(Math.hypot(x - X + 14, (y + 22) * 1.1) / 58 + (r - 0.5) * 0.16)), 0), 1.571, { w: 2.5, len: 60, gloss: 0.8, shadow: 0.1 });
  for (const [x, y, a, b, k] of [[-14, -24, 9, 7.4, -0.3], [12, -32, 6.6, 5, 0.3], [23, -10, 8.4, 7.4, 0.4], [-32, -2, 6, 6.6, -0.5], [2, -6, 7, 5.6, 0], [38, 1, 3.6, 5, 0.3]] as const) {
    e.satin(S.ellipse(X + x, y, a + 1.4, b + 1.4, k, 18), 0xe59a48, 0.2, { w: 1.8, shadow: 0 });
    e.satin(S.ellipse(X + x, y, a, b, k, 18), (_x, _y, r) => shade(0xfdeab4, (r - 0.5) * 0.05), 0.2, { w: 1.9, gloss: 0.9, shadow: 0 });
  }
  rays(e, X, -4, 52, 62, { n: 15, from: Math.PI * 1.0, to: Math.PI * 2, c: C.honey });
  // asleep by then
  put(e, { x: 46, y: 12, rot: 0.06 }, () => {
    const skin: Rgb = 0xeeb79b;
    const arm = S.blob(S.pts(-8, -4, 7, -5, 8.4, 10, 7.4, 26, -6.4, 26, -8.6, 10), 5);
    felt(e, arm, 0xe9c4b8, { puff: 8, shadow: 1 });
    e.satin(arm, (x, _y, r) => shade(0xe9c4b8, 0.04 - clamp01((x + 8) / 16) * 0.13 + (r - 0.5) * 0.04), 0.05, { w: 2, shadow: 0.1 });
    for (let i = 0; i < 9; i++) e.line(-6.6 + i * 1.65, 24.6, -8 + i * 1.95, 30, i % 2 ? shade(C.milk, -0.07) : C.milk, { w: 1.9, shadow: 0.5 });
    const palm = S.blob(S.pts(-6.4, 28, -8.6, 37, -8, 46, 0, 49, 8, 46, 8.6, 37, 6, 28), 5);
    felt(e, palm, skin, { puff: 8, shadow: 0.9 });
    turn(e, palm, shade(skin, -0.12), { depth: 6, w: 1.7 });
    for (const [x, l, k] of [[-6, 12, -1.6], [-2, 15, -0.6], [2.4, 15, 0.8], [6.2, 12, 2]] as const)
      e.satinPath(S.curve(S.pts(x, 43, x + k * 0.8, 43 + l * 0.55, x + k * 0.6 - 1, 43 + l)), (t) => 4.8 - t * 0.8, (px, _y, r) => shade(skin, 0.04 - clamp01((px - x + 2.4) / 5) * 0.1 + (r - 0.5) * 0.04), { w: 1.6, slant: 0.1, shadow: 0.6 });
    e.satinPath(S.curve(S.pts(-7, 34, -12, 40, -12, 47)), (t) => 5.4 - t, (px, _y, r) => shade(skin, 0.04 - clamp01((px + 14) / 6) * 0.08 + (r - 0.5) * 0.04), { w: 1.6, slant: 0.1, shadow: 0.7 });
  });
};

/** The bolt used to be a foot lower: the paint is still clean there. The chair is squarely underneath, and has been stood on. */
const bolt: Recipe = (e) => {
  const paint: Rgb = 0xf4ebd8, lee: Rgb = 0x777190, post: Rgb = 0x8a5a3a, iron = metal('iron');
  const slat = (x: number, y0: number, y1: number, w: number): void => {
    e.line(x + w / 2 + 1.4, y0 + 4, x + w / 2 + 1.4, y1 + 1, lee, { w: 2.2, shadow: 0 });
    const p = S.pts(x - w / 2, y1, x - w / 2, y0 + 5, x, y0 - 2, x + w / 2, y0 + 5, x + w / 2, y1);
    e.fabric(p, { color: paint, puff: 3, lift: 0.8, shadow: 0.9 });
    e.satin(p, (px, _y, r) => shade(paint, 0.02 - clamp01((px - x) / w + 0.5) * 0.09 + (r - 0.5) * 0.04), 1.571, { w: 2.2, len: 60, shadow: 0.15 });
  };
  seat(e, 0, 80, 170, 0x4f6240, { h: 7, n: 3 });
  // posts
  for (const [x, t] of [[-76, -70], [66, -74]] as const) {
    const p = S.pts(x - 7.5, 84, x - 7, t, x + 7, t, x + 7.5, 84);
    felt(e, p, post, { puff: 6, shadow: 1 });
    tube(e, p, rounded(post, 0.9), { w: 2.3, len: 40 });
    e.satin(S.pts(x - 10, t + 2, x, t - 11, x + 10, t + 2), tr(shade(post, 0.04), 0.07), 0, { w: 2, shadow: 0.8 });
  }
  // rails, brace, pales
  const rail = (x0: number, y0: number, x1: number, y1: number, w: number): void => void e.satinPath(S.pts(x0, y0, x1, y1), w, (_x, _y, r) => shade(paint, -0.07 + (r - 0.5) * 0.04), { w: 2.1, slant: 0.05, shadow: 0.7 });
  rail(-66, -36, 56, -36, 9);
  rail(-66, 58, 56, 58, 9);
  rail(-62, 52, 50, -30, 8);
  [-57, -37, -17, 3, 23, 44].forEach((x, i) => slat(x, -58 - Math.sin(((i + 0.4) / 6) * Math.PI) * 16, 72 + (i % 2) * 2, 14));
  // hinges
  for (const y of [-36, 58]) {
    e.satinPath(S.pts(-72, y, -30, y), (t) => 7 - t * 4, (_x, yy, r) => iron(clamp01(0.5 + (yy - y) / 9 + (r - 0.5) * 0.1)), { w: 1.8, slant: 0.05, shadow: 0.8 });
    for (const x of [-66, -50]) e.knot(x, y, 1.9, 0x8b8995);
  }
};

export const GARDEN_A: Record<string, Recipe> = {
  'garden.linnet': bird, 'garden.wigs': wigs, 'garden.loaf': loaf, 'garden.kettle': kettle, 'garden.again': again,
  'garden.lullaby': lullaby, 'garden.steps': steps, 'garden.bolt': bolt, 'garden.doll': doll,
};
