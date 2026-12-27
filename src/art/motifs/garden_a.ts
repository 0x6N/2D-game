import type { Recipe } from '../../gfx/atlas.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { clamp01, lerp } from '../../core/math.ts';
import { type Emb, type Paint, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { C, LIT, along, band, candle, chair, coat, drape, edge, felt, foliage, hand, hoop, ink, linnet, metal, mitten, needle, pelt, peg, pin, plate, pocket, put, rays, rounded, seat, shoe, tag, tube, turn, twine, wicker, wood } from './kit.ts';

/** One thread, with a tremble in it. */
const tr = (c: Rgb, k = 0.05) => (_x: number, _y: number, r: number): Rgb => shade(c, (r - 0.5) * k);
/** The shoe from garden.steps, further off: toe to the right, 23 long, its sole 8 below (0,0). */
const small = (e: Emb): void => {
  const b = S.blob(S.pts(-5, 7, -7, -3, -3, -8, 5, -7, 14, -4, 17, 3, 13, 7), 5);
  felt(e, b, C.conker, { puff: 7, shadow: 0.9 });
  e.satin(b, (x, y, r) => shade(C.conker, 0.1 - clamp01(Math.hypot(x - 1, y + 5) / 18 + (r - 0.5) * 0.1) * 0.24), 1.3, { w: 1.8, len: 18, gloss: 0.8, shadow: 0.1 });
  e.satinPath(S.curve(S.pts(-6, 7.6, 4, 8.4, 15, 7)), 3, 0xdcc697, { w: 1.6, shadow: 0.4 });
  e.satinPath(S.pts(-4, -3, 5, -1), 3.4, shade(C.conker, 0.08), { w: 1.5, shadow: 0.5 });
};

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
const wigs: Recipe = (e) => put(e, { rot: -0.022 }, () => {
  const cane: Rgb = 0xc9965c, hide: Rgb = 0x6d4030, brass = metal('brass');
  seat(e, -3, 80, 150, 0x5f6a4c, { h: 8, n: 3 });
  // the lid, thrown back, and what it is lined with
  wicker(e, S.pts(-73, -60, 61, -60, 59, -3, -70, -3), shade(cane, -0.05), { every: 10, row: 4.8 });
  const lin = S.pts(-64, -50.6, 52, -50.6, 50, -3, -61, -3);
  e.fabric(lin, { color: 0xefe3c8, weave: Weave.Linen, print: Print.Stripes, color2: 0xa9bfc4, color3: 0xc88f86, scale: 17, puff: 5, lift: 0.7, shadow: 0.6, pitch: 1.5 });
  e.run(S.pts(-58.6, -4, -61, -47.6, 48.6, -47.6, 47.2, -8), 0xb87a72, { w: 1.6, len: 4.4, gap: 3, shadow: 0.1 });
  // evicted: a tie-wig, with its back to the room
  put(e, { x: 54, y: -52, rot: 0.06, s: 1.06 }, () => {
    const hair: Rgb = 0xf6f1f0, dim: Rgb = 0x9c90b0, line: Rgb = 0x6d6186, tie: Rgb = 0x443350;
    // the tail
    e.satinPath(S.curve(S.pts(-22, 14, -30, 22, -31, 34, -26, 44)), (t) => 12 * (1 - t * 0.72), (x, y, r) => mix(hair, dim, clamp01((Math.floor((y * 0.8 + x * 0.5 + 60) / 5) & 1 ? 0.55 : 0.12) + (r - 0.5) * 0.2)), { w: 2, slant: 0.8, shadow: 0.9, gloss: 0.8 });
    // swept up off the forehead, over, and back
    const cap = S.blob(S.pts(21, 5, 29, -4, 30, -19, 20, -31, 3, -35, -13, -31, -25, -19, -28, -3, -24, 11, -14, 17, 0, 15, 8, 8, 11, -1), 6), flow = S.curve(S.pts(17, 4, 22, -12, 8, -25, -10, -21, -20, -6, -21, 14));
    felt(e, cap, shade(dim, 0.17), { puff: 12, lift: 0.9, shadow: 1 });
    pelt(e, S.offset(cap, -1), (x, y, r) => mix(hair, dim, clamp01((Math.sin(Math.hypot(x + 1, (y + 6) * 1.12) * 0.78) > 0.45 ? 0.55 : 0.04) + (x * -0.4 + y + 8) / 70 + (r - 0.5) * 0.16)), along(flow), { w: 2.8, len: 15, lie: -2.2, jitter: 0.08, gloss: 0.8 });
    ink(e, S.curve(S.pts(21, 4, 10, 0, 7, 8)), line, { w: 2, even: 0.6 });
    // two rolls over the ear
    for (const [x, y] of [[-3, 10], [-1, -2]] as const) {
      const c = S.rect(x - 15, y - 6.2, 30, 12.4, 6);
      felt(e, c, dim, { puff: 6, shadow: 1 });
      e.satin(c, (_x, yy, r) => mix(hair, dim, clamp01((Math.abs(yy - y + 2) / 8.4) ** 1.6 + (r - 0.5) * 0.14)), 1.571, { w: 1.9, shadow: 0.2, gloss: 0.9 });
      e.satin(S.ellipse(x + 12, y, 5.6, 6.2, 0, 16), (_x, _y, r) => shade(hair, -0.05 + (r - 0.5) * 0.05), 1.2, { w: 1.7, shadow: 0.7, gloss: 0.8 });
      e.back(S.curve(S.pts(x + 12, y - 5.4, x + 16.6, y - 1, x + 13, y + 4, x + 9, y + 0.6, x + 12, y - 1.8)), line, { w: 1.6, len: 2.8, shadow: 0 });
    }
    for (const a of [2.45, 5.5]) e.satin(S.leaf(-22, 13, 17, 12, a, 0.72), tr(tie, 0.08), a + 1.3, { w: 1.9, shadow: 0.9, gloss: 0.9 });
    for (const [x, y] of [[-34, 24], [-14, 28]] as const) e.satinPath(S.pts(-22, 13, x, y), (t) => 3 + t * 3.4, tr(tie, 0.08), { w: 1.7, slant: 0.3, shadow: 0.8, gloss: 0.9 });
    e.knot(-22, 13, 4.2, tie);
  });
  // the dark inside, and a pillow
  e.fabric(S.pts(-70, -8, 60, -10, 65, 10, -74, 12), { color: 0x4a3230, weave: Weave.Felt, shadow: 0.2 });
  const pil = S.blob(S.pts(-62, 4, -60, -13, -40, -20, -4, -17, 30, -19, 50, -12, 52, 4, 0, 12), 5);
  felt(e, pil, C.milk, { puff: 13, weave: Weave.Linen, pitch: 1.3 });
  turn(e, pil, 0xd3c5cd, { depth: 12, w: 2.3 });
  ink(e, S.curve(S.pts(-58, -11, -40, -17, -4, -14, 30, -16, 47, -10)), 0xc9bcc8, { w: 1.7, even: 0.5, shadow: 0 });
  // the hamper
  wicker(e, S.pts(-78, 3, 67, 3, 63, 79, -73, 79), cane, { every: 11, row: 5.2 });
  for (const [y, k] of [[79.4, 4.6], [4, 5.6]] as const) twine(e, S.curve(S.pts(y < 9 ? -79 : -74, y, -4, y - 0.4, y < 9 ? 68 : 64, y - 2)), k, shade(cane, 0.03));
  // straps, undone
  for (const [x, l] of [[-59, 54], [49, 60]] as const) {
    e.satinPath(S.curve(S.pts(x, 3, x + 1.4, 3 + l * 0.5, x + 0.4, 3 + l)), 9, tr(hide, 0.07), { w: 2.4, slant: 0.05, shadow: 0.7 });
    e.satinPath(S.rect(x - 6.6, 60, 14, 11, 2), 2.6, (px, _y, r) => brass(clamp01(0.4 + (px - x) / 40 + (r - 0.5) * 0.2)), { w: 1.7, closed: true, gloss: 1, shadow: 0.7 });
    e.line(x + 0.4, 61, x + 0.4, 70, 0xe3bd6a, { w: 1.7, gloss: 1 });
  }
  // what it says on it
  put(e, { x: -5, y: 50, rot: -0.05 }, () => {
    tag(e, 84, 38, { c: C.cream, string: false });
    hand(e, 'WIGS', 9, 9, 18.5, C.ink, { align: 'center', w: 3 });
  });
  for (const s of [0, 3.4]) twine(e, S.curve(S.pts(-35, 50, -44, 36 - s, -43 + s, 18, -38 - s * 0.6, 3)), 2, C.oat);
  // a cot blanket, over the side
  const wool: Rgb = 0xd99a92, bl = S.blob(S.pts(-26, -4, 0, -8, 26, -8, 40, -4, 41, 11, 36, 21, 20, 17, 2, 23, -14, 18, -27, 21, -30, 8), 5);
  e.fabric(bl, { color: wool, weave: Weave.Knit, pitch: 1.9, puff: 8, lift: 0.9, shadow: 1 });
  turn(e, bl, shade(wool, -0.1), { depth: 8, w: 2.1 });
  // the tenant, who has seen the ribbon
  put(e, { x: -11, y: -6, rot: 0.2, s: 1.12 }, () => {
    const skin: Rgb = 0xeeb79b, dk = shade(skin, -0.14), arm = S.blob(S.pts(-9.6, 1, -9.2, -7, -7.4, -15, 7.2, -15, 9.4, -7, 9.8, 1), 4);
    felt(e, arm, C.milk, { puff: 9, weave: Weave.Linen, pitch: 1.2, shadow: 0.9 });
    turn(e, arm, 0xcfc3d0, { depth: 8, w: 1.9 });
    for (let i = 0; i < 10; i++) e.line(-8.4 + i * 1.85, -12.6, -10 + i * 2.2, -18, i % 2 ? 0xa9c3cc : C.milk, { w: 2.1, shadow: 0.5 });
    // five fingers, all of them fat
    for (const [x, y, a, l, w] of [[-8.6, -25, -2.62, 9, 6.6], [-7, -34, -2.04, 10.6, 6], [-2.4, -37, -1.7, 12.4, 6.2], [2.8, -37, -1.36, 12, 6.2], [7.4, -33.6, -0.98, 10, 5.8]] as const) {
      const ca = Math.cos(a), sa = Math.sin(a), tone = (px: number, py: number, r: number): Rgb => shade(skin, 0.06 - clamp01(0.5 + ((px - x) * -sa + (py - y) * ca) / w) * 0.1 + (r - 0.5) * 0.04);
      e.satinPath(S.curve(S.pts(x - ca * 3, y - sa * 3, x + ca * l * 0.5, y + sa * l * 0.5, x + ca * l, y + sa * l)), (t) => w * (0.94 + 0.12 * Math.sin(t * 3)), tone, { w: 1.7, slant: 0.1, shadow: 0.8 });
      e.satin(S.ellipse(x + ca * l, y + sa * l, w * 0.5, w * 0.48, 0, 14), tone, a + 1.57, { w: 1.6, shadow: 0.3 });
    }
    const palm = S.blob(S.pts(-7.4, -16.6, -10.6, -24, -10.4, -32, -5, -37.4, 5, -37.6, 10.4, -32.6, 10.4, -24, 7.4, -16.6), 5);
    felt(e, palm, skin, { puff: 9, shadow: 0.7 });
    turn(e, palm, dk, { depth: 7, w: 1.7 });
    turn(e, palm, shade(skin, 0.05), { depth: 5, w: 1.7, toward: LIT, wrap: 0.3 });
    ink(e, S.curve(S.pts(-7, -30, -1, -27, 6, -30.4)), dk, { w: 1.9, even: 0.3, shadow: 0 });
  });
  // tucked in
  e.satinPath(S.curve(S.pts(-28, -4, 0, -8.6, 26, -8.6, 42, -3)), 6.6, (_x, y, r) => shade(C.cream, -0.02 - clamp01((y + 9) / 9) * 0.07 + (r - 0.5) * 0.05), { w: 2.2, slant: 0.15, gloss: 0.9, shadow: 0.5 });
});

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
    const over = S.blob(S.pts(-52, -24, -40, -22, -24, -2, -4, 16, 20, 34, 47, 46, 42, 64, 28, 81, 4, 91, -22, 84, -42, 60, -53, 20), 5), hem = S.curve(S.pts(-47, -24, -25, -2, -4, 16, 20, 34, 47, 47)), down = (d: number): S.Shape => hem.map((v, i) => v + (i & 1 ? d * 0.82 : -d * 0.56));
    e.fabric(over, cloth);
    turn(e, over, dim, { depth: 17, w: 2.4 });
    // folds, all from the pin
    for (const p of [S.pts(-14, 40, -30, 42, -46, 36), S.pts(-12, 44, -26, 58, -39, 66), S.pts(-6, 48, -12, 66, -18, 82), S.pts(4, 52, 7, 66, 9, 83)]) ink(e, S.curve(p), 0xaa99a6, { w: 3.2, even: 0.2, shadow: 0 });
    // the edge of it turned back, and the fringe
    S.resample(down(11), 3).forEach((q) => void e.line(q.x, q.y, q.x - q.ty * (8 + e.rnd() * 3) + (e.rnd() - 0.5) * 2, q.y + q.tx * (8 + e.rnd() * 3), shade(wrap, -0.02 - e.rnd() * 0.09), { w: 2, shadow: 0.55 }));
    e.fabric(band(down(5.6), 11, 4), { ...cloth, puff: 5, shadow: 0.9 });
    ink(e, down(11), 0xbfaeb8, { w: 2, even: 0.9, shadow: 0 });
    ink(e, hem, C.milk, { w: 3, even: 0.9, shadow: 0.4 });
    // the pin
    put(e, { x: -1, y: 27, rot: 0.75 }, () => {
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
    hand(e, 'BABY', -8.4, 8.8, 17.6, C.ink, { align: 'center', w: 2.8 });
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
  e.satin(body, (x, y, r) => shade(cu(clamp01(0.5 + (x - 10) / (2.06 * half(y)) + (r - 0.5) * 0.06)), y > 60 ? -(y - 60) * 0.007 : 0), 1.571, { w: 2.6, len: 120, gloss: 0.9, shadow: 0.1 });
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

/** From where Nell stood. It goes away, it comes back, and her hands are already up. */
const again: Recipe = (e) => {
  const knit: Rgb = 0xc97f74, hat: Rgb = 0xe8c069, skin: Rgb = 0xeeb79b, nell: Rgb = 0xdba888, wool: Rgb = 0x5d7a55;
  // the bough, and its leaves
  const bough = S.curve(S.pts(-80, -66, -67, -74, -42, -80, -8, -78, 28, -82, 56, -79, 82, -84));
  for (const [x, y, l, a, c] of [[68, -81, 21, 0.62, 0x6d8f4c], [58, -78, 20, 1.75, 0x5d7c44], [49, -80, 13, -0.6, 0x7d9c55], [7, -80, 14, 1.9, 0x6d8f4c], [-56, -77, 17, -0.4, 0x7d9c55], [-62, -74, 21, 1.35, 0x5d7c44], [-48, -77, 16, 1.95, 0x6d8f4c]] as const) foliage(e, x, y, l, l * 0.54, a, { c });
  e.satinPath(bough, (t) => 17 - t * 11, (x, y, r) => mix(0xa3724e, 0x553829, clamp01(0.5 + (y + 79) / 13 + (r - 0.5) * 0.5)), { w: 2.5, slant: 0.8, shadow: 0.9 });
  // where it will be when it comes back
  for (const p of [S.pts(-33, 47, 47, 43, 48, 53, -34, 57, -33, 47), S.curve(S.pts(-26, 17, -30, 28, -31, 41)), S.curve(S.pts(49, 13, 51, 24, 49, 36))]) {
    e.run(p.map((v, i) => v + (i & 1 ? 1 : 0.7)), 0x4c5a3c, { w: 1.9, len: 6.4, gap: 4.4, shadow: 0 });
    e.run(p, C.cream, { w: 2.3, len: 6.4, gap: 4.4 });
  }
  // two ropes: further apart up there than down here, because it has gone a long way off
  const ropes = [[-30, -80, -13, 7], [40, -82, 38, -1]] as const;
  for (const [x0, y0, x1, y1] of ropes) {
    twine(e, S.pts(x0, y0, x1, y1), 3, C.oat);
    for (const d of [-3.4, 0, 3.4]) e.line(x0 + d - 1, y0 - 7, x0 + d + 1, y0 + 7.4, tr(C.oat, 0.1), { w: 3, shadow: 0.7 });
  }
  // her heels
  for (const [x, y, a] of [[2, 24, 0.2], [26, 21, -0.34]] as const) put(e, { x, y, rot: a }, () => {
    e.satinPath(S.pts(0, -19, 0, -5), 10, (px, _y, r) => shade(C.cream, -0.02 - clamp01((px + 4) / 9) * 0.12 + (r - 0.5) * 0.04), { w: 1.9, slant: 0.05, shadow: 0.8 });
    const heel = S.blob(S.pts(-6.6, -6, 0, -4.6, 6.6, -6, 8.4, 2, 7.6, 9, 0, 11, -7.6, 9, -8.4, 2), 4);
    felt(e, heel, C.conker, { puff: 6, shadow: 1 });
    e.satin(heel, (px, py, r) => shade(C.conker, 0.11 - clamp01((px + py + 10) / 24) * 0.2 + (r - 0.5) * 0.05), 0.05, { w: 1.9, len: 30, gloss: 0.8, shadow: 0.1 });
    e.line(0, -4, 0, 7, shade(C.conker, -0.15), { w: 1.8, shadow: 0 });
    e.satinPath(S.curve(S.pts(-7.8, 9.4, 0, 11.8, 7.8, 9.4)), 3.8, tr(0xdcc697, 0.06), { w: 1.7, shadow: 0.6 });
  });
  // the plank, from underneath and behind
  put(e, { x: 13, y: 4, rot: -0.09 }, () => {
    const p = S.pts(-33, -5, 33, -5, 34, 5, -34, 5);
    felt(e, p, 0xa86d44, { puff: 4, shadow: 1 });
    e.satin(p, (x, y, r) => shade(0xb57f4e, 0.04 - (y + 5) * 0.012 + (Math.sin(x * 0.21 + y) > 0.86 ? -0.07 : 0) + (r - 0.5) * 0.06), 0, { w: 2.1, len: 46, gloss: 0.6, shadow: 0.1 });
    ink(e, S.pts(-34, 5.4, 34, 5.4), 0x6b4028, { w: 2.2, even: 0.8 });
    for (const x of [-26, 25]) e.knot(x, 7.6, 3.6, C.oat, { shadow: 0.9 });
  });
  put(e, { x: 13, y: 0, rot: -0.12 }, () => {
    // her coat, done up at the back by somebody else
    const body = S.blob(S.pts(-22, 1, -17, -13, -12, -26, -7, -31, 7, -31, 12, -26, 17, -13, 22, 1, 11, 4, 0, 5, -11, 4), 5);
    e.fabric(body, { color: knit, weave: Weave.Knit, pitch: 1.7, puff: 13, lift: 1, shadow: 1 });
    turn(e, body, shade(knit, -0.12), { depth: 10, w: 1.9 });
    for (const [x0, x1] of [[-3, -5], [10, 13]] as const) ink(e, S.curve(S.pts(x0, -11, (x0 + x1) / 2, -5, x1, 2)), shade(knit, -0.13), { w: 2, even: 0.2, shadow: 0 });
    e.satinPath(S.curve(S.pts(-15, -15, 0, -13, 15, -15.4)), 6, (_x, y, r) => shade(knit, 0.05 - (y + 15) * 0.012 + (r - 0.5) * 0.04), { w: 1.8, slant: 0.1, shadow: 0.8 });
    for (const x of [-7, 7]) e.button(x, -14, 2.8, C.cream, 2, 0.5, null, { shadow: 0.7 });
    // holding on
    for (const [s, x, y] of [[-1, -28, -38], [1, 27, -39]] as const) {
      const arm = S.curve(S.pts(s * 8, -25, (s * 8 + x) * 0.62, -20, x, y + 6));
      felt(e, band(arm, (t) => 12 - t * 2.4), knit, { puff: 5, shadow: 0.9 });
      e.satinPath(arm, (t) => 12 - t * 2.4, (_x, py, r) => shade(knit, 0.05 - clamp01((py + 30) / 16) * 0.09 + (s > 0 ? -0.03 : 0) + (r - 0.5) * 0.05), { w: 1.9, slant: 0.1, shadow: 0.2 });
      e.satin(S.ellipse(x, y, 5.4, 6, 0, 16), (px, _y, r) => shade(skin, 0.03 - (px - x + 3) * 0.012 + (r - 0.5) * 0.04), 0.1, { w: 1.7, shadow: 0.8 });
      for (const d of [-2, 1.4]) e.line(x - 4, y + d, x + 4, y + d - 0.4, shade(skin, -0.15), { w: 1.3, shadow: 0 });
    }
    // a hat, whatever the weather
    const crown = S.blob(S.pts(-17, -32, -18, -44, -12, -55, 0, -60, 12, -55, 18, -44, 17, -32, 0, -29), 6);
    e.fabric(crown, { color: hat, weave: Weave.Knit, pitch: 2.1, puff: 16, lift: 1, shadow: 1 });
    turn(e, crown, shade(hat, -0.13), { depth: 11, w: 2 });
    turn(e, crown, shade(hat, 0.09), { depth: 6, w: 1.8, toward: LIT, wrap: 0.3 });
    const turnup = S.curve(S.pts(-18, -33, 0, -28.6, 18, -33));
    felt(e, band(turnup, 10), C.cream, { puff: 5, shadow: 0.9 });
    e.satinPath(turnup, 10, (x, _y, r) => shade(C.cream, 0.02 - clamp01((x + 14) / 34) * 0.11 + (r - 0.5) * 0.07), { w: 2.3, slant: 0, shadow: 0.4 });
    // and its bobble
    for (const [n, r0, r1, dx, dy, d] of [[22, 2.6, 8.8, 0, 0, -0.13], [17, 1.6, 7, -0.7, -0.8, -0.05], [11, 0.4, 4.6, -1.3, -1.6, 0.01], [5, 0, 2.4, -1.6, -2, 0.03]] as const) for (let i = 0; i < n; i++) {
      const a = ((i + (e.rnd() - 0.5) * 0.7) / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), l = r1 * (0.86 + e.rnd() * 0.26);
      e.line(-1 + dx + ca * r0, -63 + dy + sa * r0, -1 + dx + ca * l, -63 + dy + sa * l, shade(C.cream, d - clamp01(ca * 0.6 + sa * 0.8) * 0.09 + (e.rnd() - 0.5) * 0.05), { w: 2.3, shadow: 0.5 });
    }
  });
  // green wool sleeves
  const arms = [[-51, 78, 0.13, 1, 1], [62, 77.6, -0.25, -1, 1.5]] as const;
  for (const [x, y, a, m] of arms) put(e, { x, y, rot: a, flip: m < 0 }, () => {
    const sleeve = S.pts(-13, -3, 13, -3, 15, 11, -15, 11);
    e.fabric(sleeve, { color: wool, weave: Weave.Knit, pitch: 1.9, puff: 9, lift: 0.95, shadow: 1 });
    turn(e, sleeve, shade(wool, -0.12), { depth: 8, w: 1.9 });
    for (let i = 0; i < 9; i++) e.line(-12.4 + i * 3.1, -6, -13 + i * 3.25, 4, shade(wool, i % 2 ? 0.11 : 0.03), { w: 3, shadow: 0.6 });
  });
  // and all the time in the world: both hands first, and then the fingers go up
  const tone = (m: number, x0: number, w: number) => (px: number, _y: number, r: number): Rgb => shade(nell, 0.05 - clamp01(0.5 + ((px - x0) * m) / w) * 0.12 + (r - 0.5) * 0.04);
  for (const [x, y, a, m, sp] of arms) put(e, { x, y, rot: a, flip: m < 0, s: 0.97 }, () => {
    const back = S.blob(S.pts(-10, -4, -13.6, -14, -14.4, -26, -8, -31, 4, -32, 13, -28, 14, -16, 10, -4), 5);
    e.satinPath(S.curve(S.pts(8, -10, 18 + sp, -20, 23 + sp * 2, -33 + sp * 2)), (t) => 9.6 - t * 2, tone(m, 17, 12), { w: 1.9, slant: 0.2, shadow: 0.9 });
    felt(e, back, nell, { puff: 10, shadow: 1 });
    turn(e, back, shade(nell, -0.12), { depth: 8, w: 1.9 });
  });
  for (const [x, y, a, m, sp] of arms) put(e, { x, y, rot: a, flip: m < 0, s: 0.97 }, () => {
    for (const [x0, l, q, w] of [[-11.6, 17, -3.4, 7], [-4.2, 23, -1.4, 7.8], [3.6, 24.6, 0.8, 8], [11, 20, 3.6, 7.6]] as const) {
      const k = q * sp, y0 = -26 - (Math.abs(x0) < 6 ? 2 : 0), f = S.curve(S.pts(x0 * 0.94, y0 + 3, x0 + k * 0.4, y0 - l * 0.5, x0 + k, y0 - l));
      e.satinPath(f, (t) => w * (1.02 - t * 0.14), tone(m, x0, w), { w: 1.9, slant: 0.12, shadow: 0.8 });
      e.satin(S.ellipse(x0 + k, y0 - l - 0.6, w * 0.42, w * 0.4, 0, 14), tone(m, x0 + k, w), 0, { w: 1.7, shadow: 0.2 });
      e.satin(S.ellipse(x0 + k * 1.04, y0 - l + 1.4, w * 0.25, 2.8, 0, 12), 0xebc0a6, 1.571, { w: 1.5, gloss: 0.9, shadow: 0.1 });
      ink(e, S.curve(S.pts(x0 - 2.4 + k * 0.5, y0 - l * 0.46, x0 + k * 0.5, y0 - l * 0.5, x0 + 2.4 + k * 0.5, y0 - l * 0.46)), shade(nell, -0.15), { w: 1.6, even: 0.5, shadow: 0, len: 4 });
    }
  });
};

/** It has a last line. Look between the bars: that is why nobody has heard it. */
const lullaby: Recipe = (e) => {
  const white: Rgb = 0xf5edde, dim: Rgb = 0x9d92ae, X = -38;
  // bedclothes
  const bed = S.blob(S.pts(4, 60, 4, 24, 16, 12, 36, 9, 56, 14, 72, 8, 81, 20, 81, 60), 5), wool: Rgb = 0x86a7b4;
  e.fabric(bed, { color: wool, weave: Weave.Knit, pitch: 2.1, puff: 16, lift: 0.9, shadow: 0.6 });
  turn(e, bed, shade(wool, -0.12), { depth: 13, w: 2.3 });
  // the side of the cot, painted white
  const pole = (x0: number, y0: number, x1: number, y1: number, w: number): void => {
    const p = band(S.pts(x0, y0, x1, y1), w), a = Math.atan2(y1 - y0, x1 - x0), up = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    e.fabric(p, { color: white, weave: Weave.Felt, puff: w * 0.4, lift: 0.9, shadow: 0.9 });
    e.satin(p, (x, y, r) => { const u = clamp01((up ? x - x0 : y - y0 - ((x - x0) / (x1 - x0)) * (y1 - y0)) / w + 0.5); return mix(white, dim, clamp01(u * 0.9 - 0.12 + (r - 0.5) * 0.14)); }, a, { w: 2.1, len: 54, shadow: 0.15, gloss: 0.7 });
  };
  for (const x of [23.5, 43, 62.5]) pole(x, -58, x + 0.6, 64, 5.4);
  pole(2, -61, 83, -64, 9);
  pole(2, 66, 83, 64, 9.4);
  for (const x of [4, 82]) {
    pole(x, -66, x, 84, 10);
    e.satin(S.ellipse(x, -72, 7.4, 7.8, 0, 18), (px, py, r) => mix(white, dim, clamp01(0.1 + (px - x + py + 72) / 16 + (r - 0.5) * 0.12)), 0.2, { w: 1.9, gloss: 0.9, shadow: 0.8 });
  }
  // a stool
  for (const [a, b] of [[-66, -73], [-12, -6]] as const) e.satinPath(S.pts(a, 68, b, 87), 6, tr(0x7d4a2e, 0.08), { w: 2.1, slant: 0.1, shadow: 0.8 });
  wood(e, S.rect(-82, 61, 88, 10, 4), 0xa86d44, { gap: 3.4 });
  // the stalk
  const stalk = S.blob(S.pts(X - 17, 4, X + 17, 4, X + 19, 30, X + 28, 57, X, 63, X - 28, 57, X - 19, 30), 6);
  felt(e, stalk, 0xf3e6c8, { puff: 16, shadow: 1 });
  tube(e, stalk, rounded(0xf3e0b4, 0.8), { w: 2.5, len: 60, across: (x, y) => 0.5 + (x - X) / (2 * lerp(18, 29, clamp01((y - 4) / 56))), shadow: 0.1 });
  turn(e, stalk, 0xc9aa7c, { depth: 10, w: 2.3, spacing: 3.3, wrap: 0.42 });
  // the cap: gills, then the rest of it
  e.satin(S.ellipse(X, 9, 45, 9, 0, 30), (x, y, r) => mix(0xfbdc95, 0xb9773f, clamp01(Math.abs(x - X) / 56 + (y - 9) / 24 + (r - 0.5) * 0.2)), 1.571, { w: 2.1, shadow: 0.9 });
  const cap = [...S.curve(S.pts(X - 46, 9, X - 43, -14, X - 26, -36, X, -45, X + 26, -36, X + 43, -14, X + 46, 9)), ...S.arc(X, 7, 46, 6, 0, Math.PI, 16)];
  felt(e, cap, 0xb4614a, { puff: 24, lift: 1, shadow: 1 });
  e.satin(cap, (x, y, r) => mix(0xd8885c, 0x84433b, clamp01(Math.hypot(x - X + 13, (y + 20) * 1.1) / 56 + (r - 0.5) * 0.14)), 1.571, { w: 2.6, len: 90, gloss: 0.8, shadow: 0.1 });
  // switched on
  for (const [x, y, a, b, k] of [[-14, -24, 9, 7.4, -0.3], [12, -32, 6.6, 5, 0.3], [23, -10, 8.4, 7.4, 0.4], [-32, -2, 6, 6.6, -0.5], [2, -6, 7, 5.6, 0], [38, 1, 3.6, 5, 0.3]] as const) {
    e.satin(S.ellipse(X + x, y, a + 1.6, b + 1.6, k, 18), 0xe8993a, 0.2, { w: 2, shadow: 0 });
    e.satin(S.ellipse(X + x, y, a, b, k, 18), tr(0xfadf8f, 0.05), 0.2, { w: 2, gloss: 0.9, shadow: 0 });
  }
  const arch = [X - 11, 60, ...S.arc(X - 2, 40, 9, 12, Math.PI, Math.PI * 2, 12), X + 7, 60];
  e.satin(arch, (_x, y, r) => mix(0xfbe49a, 0xe8993a, clamp01((y - 36) / 32 + (r - 0.5) * 0.3)), 1.571, { w: 2.1, len: 40, shadow: 0, gloss: 0.9 });
  ink(e, arch, 0x8a5a36, { w: 2.8, even: 1 });
  e.knot(X + 3, 49, 1.8, 0x8a5a36);
  for (let i = 0; i < 7; i++) { const u = i / 6 - 0.5; e.line(X - 2 + u * 15, 62.4, X - 2 + u * 34, 69, 0xf0bb58, { w: 2, shadow: 0, gloss: 0.7 }); }
  rays(e, X, -4, 48, 54, { n: 13, from: Math.PI * 1.02, to: Math.PI * 1.98, c: 0xf0b14a, w: 2.4 });
  // and it has got as far as the cot
  for (const [x, y0, y1, w] of [[0.2, 15, 80, 2.4], [0, -46, -27, 2.2], [21.8, -34, 56, 2], [41.3, -24, 56, 1.8], [60.8, -14, 9, 1.6]] as const) {
    ink(e, S.pts(x + w * 0.8, y0 + 5, x + w * 0.8, y1 - 4), 0xfbeccb, { w, even: 0.5, len: 16, shadow: 0, gloss: 0.6 });
    ink(e, S.pts(x, y0, x, y1), 0xf6d58c, { w, even: 0.4, len: 16, shadow: 0, gloss: 0.8 });
  }
  // the song, as far as it ever got
  ink(e, S.curve(S.pts(-91, -58, -86, -74, -74, -83, -62, -80, -58, -70, -66, -65, -72, -73, -62, -86, -46, -90, -31, -86, -24, -76, -31, -69, -39, -75, -32, -86, -18, -90, -6, -87), 9), C.honey, { w: 2.3, even: 0.6 });
  // asleep by then
  put(e, { x: 53.4, y: 12, rot: 0.03 }, () => {
    const skin: Rgb = 0xeeb79b, gown: Rgb = 0xe9c8bb, arm = S.blob(S.pts(-6.6, -2, 6.6, -2, 7, 10, 6.8, 30, -6.4, 30, -7, 10), 5);
    felt(e, arm, gown, { puff: 8, shadow: 0.8 });
    e.satin(arm, (x, _y, r) => shade(gown, 0.045 - clamp01((x + 7) / 14) * 0.14 + (r - 0.5) * 0.04), 0.05, { w: 2.1, shadow: 0.1 });
    for (let i = 0; i < 9; i++) e.line(-6.6 + i * 1.65, 28.6, -8.4 + i * 2.05, 34.6, i % 2 ? shade(C.milk, -0.07) : C.milk, { w: 2, shadow: 0.5 });
    const palm = S.blob(S.pts(-6.8, 32, -9.4, 42, -8.8, 51, 0, 54, 8.8, 51, 9.4, 42, 6.4, 32), 5);
    felt(e, palm, skin, { puff: 8, shadow: 1 });
    turn(e, palm, shade(skin, -0.12), { depth: 6, w: 1.7 });
    for (const [x, l, k] of [[6.8, 13, 2], [2.6, 16, 0.8], [-2.2, 16.4, -0.6], [-6.6, 13, -1.6]] as const) e.satinPath(S.curve(S.pts(x, 48, x + k * 0.8, 48 + l * 0.55, x + k * 0.6 - 1, 48 + l)), (t) => 5.2 - t * 0.9, (px, _y, r) => shade(skin, 0.05 - clamp01((px - x + 2.6) / 5.2) * 0.11 + (r - 0.5) * 0.04), { w: 1.7, slant: 0.1, shadow: 0.6 });
    e.satinPath(S.curve(S.pts(-7.4, 38, -13, 45, -13, 52)), (t) => 5.8 - t, (px, _y, r) => shade(skin, 0.05 - clamp01((px + 15) / 6) * 0.08 + (r - 0.5) * 0.04), { w: 1.7, slant: 0.1, shadow: 0.7 });
  });
  // and tucked in, what is left of her
  e.satinPath(S.curve(S.pts(45, 12, 53, 14.6, 61, 13)), 8, (_x, y, r) => shade(0x9db9c3, 0.03 - (y - 12) * 0.012 + (r - 0.5) * 0.05), { w: 2.1, slant: 0.1, shadow: 0.6 });
  // and the last line of it: marked, and never sewn
  e.run(S.curve(S.pts(1, -86, 18, -83, 34, -86, 50, -90, 66, -87)), C.honey, { w: 2.3, len: 4.6, gap: 4.4, shadow: 0.3 });
};

/** The painter went round the bolt, so you can see where it used to be. The shoes came off first: she has been properly brought up. */
const bolt: Recipe = (e) => {
  const paint: Rgb = 0xf4ebd8, lee: Rgb = 0x777190, post: Rgb = 0x8a5a3a, bare: Rgb = 0xcf9f66, oak: Rgb = 0xa5683c, iron = metal('iron'), steel = metal('steel');
  seat(e, -4, 80, 168, 0x4f6240, { h: 7, n: 3 });
  // posts
  for (const [x, t] of [[-78, -66], [70, -74]] as const) {
    const p = S.pts(x - 7.5, 85, x - 7, t, x + 7, t, x + 7.5, 85);
    felt(e, p, post, { puff: 6, shadow: 1 });
    tube(e, p, rounded(post, 0.9), { w: 2.4, len: 56 });
    e.satin(S.pts(x - 10, t + 2, x, t - 11, x + 10, t + 2), tr(shade(post, 0.04), 0.07), 0, { w: 2, shadow: 0.8 });
  }
  // pales
  [-59, -38, -17, 4, 25, 47].forEach((x, i) => {
    const y0 = -63 - Math.sin(((i + 0.5) / 6) * Math.PI) * 14, y1 = 73 + (i % 2) * 2, w = 15, p = S.pts(x - w / 2, y1, x - w / 2, y0 + 5, x, y0 - 2, x + w / 2, y0 + 5, x + w / 2, y1);
    e.line(x + w / 2 + 1.4, y0 + 5, x + w / 2 + 1.4, y1 + 1, lee, { w: 2.2, shadow: 0 });
    e.fabric(p, { color: paint, puff: 3, lift: 0.8, shadow: 0.9 });
    e.satin(p, (px, _y, r) => shade(paint, 0.02 - clamp01((px - x) / w + 0.5) * 0.09 + (r - 0.5) * 0.04), 1.571, { w: 2.4, len: 80, shadow: 0.15 });
  });
  // ledges and a brace, because this is the inside of it
  for (const [x0, y0, x1, y1, w] of [[-62, 50, 48, -22, 11], [-68, -30, 56, -31, 11.6], [-68, 58, 56, 57, 12]] as const) {
    e.line(x0, y0 + w / 2 + 1.2, x1, y1 + w / 2 + 1.2, lee, { w: 2, shadow: 0 });
    e.fabric(band(S.pts(x0, y0, x1, y1), w), { color: paint, puff: 3, lift: 0.8, shadow: 0.8 });
    e.satin(band(S.pts(x0, y0, x1, y1), w), (_x, y, r) => shade(paint, 0.02 - clamp01((y - Math.min(y0, y1)) / w) * (y0 === y1 + 1 ? 0.05 : 0.01) + (r - 0.5) * 0.05), Math.atan2(y1 - y0, x1 - x0), { w: 2.4, len: 48, shadow: 0.15 });
  }
  for (const y of [-30, 58]) {
    e.satinPath(S.pts(-76, y, -30, y), (t) => 8 - t * 4.6, (_x, yy, r) => iron(clamp01(0.5 + (yy - y) / 9 + (r - 0.5) * 0.1)), { w: 2, slant: 0.05, shadow: 0.8 });
    for (const x of [-70, -52]) e.knot(x, y, 2, 0x8b8995);
  }
  // where it was: bare wood, holes, and a little rust
  const bx = 37, screws = [[-16, -4], [-16, 4], [17, -4], [17, 4]] as const, plate = (y: number): S.Shape => S.rect(bx - 20, y - 8, 42, 16, 3), Y0 = -10, Y1 = -52;
  for (const [x0, x1, d] of [[17.4, 32.4, 0], [32.8, 39.2, -0.07], [39.6, 57, 0]] as const) e.satin(S.pts(x0, Y0 - 8, x1, Y0 - 8, x1, Y0 + 8, x0, Y0 + 8), (_x, _y, r) => shade(bare, d - 0.02 + (r - 0.5) * 0.14), 1.571, { w: 2, len: 40, shadow: 0, gloss: 0.15 });
  e.back(S.pts(17, Y0 + 8, 17, Y0 - 8.6, 57, Y0 - 8.6), 0x8d6a48, { w: 1.5, len: 5, shadow: 0 });
  e.satin(S.pts(64, Y0 - 7, 76, Y0 - 7, 76, Y0 + 7, 64, Y0 + 7), tr(shade(bare, -0.05), 0.12), 1.571, { w: 2, len: 40, shadow: 0, gloss: 0.15 });
  for (const [x, y] of [[-15, -4], [-15, 4], [14, -4], [14, 4], [33, 0]] as const) {
    e.knot(bx + x, Y0 + y, 2, 0x33283a, { shadow: 0 });
    if (y > 0) e.line(bx + x + 0.3, Y0 + 8, bx + x, Y0 + 17 + e.rnd() * 5, 0xb0693c, { w: 1.9, shadow: 0, gloss: 0.1 });
  }
  // where it is
  felt(e, plate(Y1), 0x3a3843, { puff: 3, shadow: 1 });
  e.satin(plate(Y1), (_x, y, r) => iron(clamp01(0.16 + (y - Y1 + 8) / 22 + (r - 0.5) * 0.1)), 0, { w: 2.1, len: 60, gloss: 0.9, shadow: 0.1 });
  for (const [x, y] of screws) e.knot(bx + x, Y1 + y, 1.9, 0xaeb4bd, { gloss: 1 });
  felt(e, S.rect(63.6, Y1 - 8, 13, 16, 2), 0x3a3843, { puff: 3, shadow: 1 });
  e.satinPath(S.pts(bx - 16, Y1, 74, Y1), 6, (_x, y, r) => steel(clamp01(0.5 + (y - Y1) / 7 + (r - 0.5) * 0.08)), { w: 1.9, slant: 0.05, gloss: 1, shadow: 0.9 });
  for (const x of [bx - 9, bx + 11, 70]) e.satinPath(S.pts(x, Y1 - 7, x, Y1 + 7), 6, (_x, y, r) => iron(clamp01(0.34 + (y - Y1) / 18 + (r - 0.5) * 0.1)), { w: 1.9, slant: 0.05, shadow: 0.9 });
  e.satinPath(S.pts(bx + 1, Y1, bx + 1, Y1 + 11), 4, (x) => steel(clamp01(0.5 + (x - bx - 1) / 5)), { w: 1.7, slant: 0, gloss: 1, shadow: 0.9 });
  e.bead(bx + 1, Y1 + 13, 4, 0xb4bcc6);
  // and how it is reached: a kitchen chair, a little turned
  put(e, { x: 34, y: 84, s: 0.87 }, () => {
    const bar = (x0: number, y0: number, x1: number, y1: number, w: number, d = 0): void => {
      const p = band(S.pts(x0, y0, x1, y1), w), a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a);
      e.fabric(p, { color: shade(oak, d - 0.04), puff: 2.4, lift: 0.9, shadow: 0.9 });
      e.satin(p, (x, y, r) => shade(oak, d + 0.07 - clamp01(0.5 + (((x - x0) * nx + (y - y0) * ny) / w) * (nx + ny > 0 ? 1 : -1)) * 0.16 + (r - 0.5) * 0.05), a, { w: 2.2, len: 34, shadow: 0.1 });
    };
    bar(-16, -34, -16, -7, 5, -0.09);
    bar(17, -42, 18, -12, 5, -0.09);
    bar(-16, -18, 18, -23, 3.4, -0.1);
    bar(-17, -42, -20, -86, 6);
    bar(16, -46, 15, -89, 6);
    for (const u of [0.26, 0.5, 0.74]) bar(lerp(-18, 16, u), lerp(-44, -47, u), lerp(-19, 15, u), lerp(-78, -81, u), 3.8, 0.02);
    bar(-24, -82, 19, -85, 11, 0.02);
    bar(-19, -36, -21, 0, 6, 0.02);
    bar(25, -40, 27, -4, 6, -0.02);
    bar(-20, -15, 26, -18, 3.8);
    const st = S.pts(-26, -40, 15, -49, 31, -42, -12, -31);
    e.fabric(S.pts(-26, -40, -12, -31, 31, -42, 31, -37, -12, -26, -26, -35), { color: shade(oak, -0.16), puff: 2, shadow: 1 });
    felt(e, st, shade(oak, 0.05), { puff: 4 });
    e.satin(st, (x, y, r) => shade(oak, 0.09 - clamp01((x + y + 70) / 90) * 0.05 + (r - 0.5) * 0.05), -0.22, { w: 2.2, len: 60, shadow: 0.1 });
  });
  // and what was taken off before climbing on the furniture
  put(e, { x: -39, y: 79, rot: -0.03, s: 1.06 }, small);
  put(e, { x: -10, y: 80, rot: 0.05, s: 1.06 }, small);
};

/** Up one sleeve and down the other, exactly as planned. */
const mittens: Recipe = (e) => {
  const brass = metal('brass'), string: Rgb = 0xe9dcc0, wool: Rgb = 0x9c4a40, X = 14, Y = -71;
  // one
  twine(e, S.curve(S.pts(-24, -14, -28, -4, -40, 6, -45, 16)), 2.8, string);
  put(e, { x: -46, y: 15, rot: Math.PI + 0.12, s: 0.88 }, () => mitten(e));
  // a peg to hang the coat on
  wood(e, S.rect(X - 74, -91, 142, 18, 5), 0x9a6440, { gap: 3.6, puff: 5, edge: null });
  ink(e, S.rect(X - 74, -91, 142, 18, 5), 0x63402a, { closed: true, w: 1.7, len: 8.6 });
  for (const x of [X - 67, X + 61]) e.knot(x, -82, 2.1, 0x54382a);
  // whose it is
  put(e, { x: X - 40, y: -82, rot: -0.03 }, () => {
    e.fabric(S.rect(-22, -7, 44, 14), { color: 0xfbf3e0, weave: Weave.Linen, pitch: 1.1, puff: 2, shadow: 1 });
    hand(e, 'LINNET', 0, 3.8, 7.8, C.navy, { align: 'center', w: 1.6, shake: 0.4 });
  });
  ink(e, S.curve(S.pts(X, -85, X + 1, -77, X, -69, X + 7, -64, X + 12, -70)), (x) => brass(clamp01(0.3 + (x - X) / 20)), { w: 4.4, even: 1, gloss: 1, shadow: 0.9 });
  // the string comes out at this side too
  twine(e, S.curve(S.pts(52, -14, 57, 4, 53, 24, 58, 44)), 2.8, string);
  // the coat, with all its buttons on
  put(e, { x: X, y: Y, s: 0.86 }, () => coat(e, { whose: 'child' }));
  e.stem(S.curve(S.pts(X - 7, Y + 7, X, Y + 9, X + 7, Y + 7)), string, { w: 2.2, len: 6 });
  // and this is what is on the end of it: a knot, and as much red wool as came away
  for (const [dx, dy] of [[-4, 9], [3, 10]] as const) e.line(58, 45, 58 + dx, 45 + dy, shade(string, -0.04), { w: 2, shadow: 0.4 });
  const crimp: S.Shape = [];
  for (let i = 0; i <= 13; i++) crimp.push(59 + i * 0.5 + (i % 2 ? 3.1 : -3.1) * Math.min(1, i / 3), 44 + i * 2.9);
  e.back(S.curve(crimp, 5), (_x, _y, r) => shade(wool, 0.05 + (r - 0.5) * 0.08), { w: 2.7, len: 3.6, shadow: 0.6 });
  e.knot(58, 43.6, 4.6, string, { shadow: 0.9 });
};

/** There was one. It was more frightened than anybody. */
const bear: Recipe = (e) => {
  const oak: Rgb = 0x9a5f3c, dark: Rgb = 0x3d2a33, fur: Rgb = 0xa77a4c, deep: Rgb = 0x5f3f2a, pale: Rgb = 0xe3c293, red: Rgb = 0xd2332e, steel = metal('steel');
  const plank = (p: S.Shape, c: Rgb, a: number, puff = 4): void => {
    felt(e, p, c, { puff, shadow: 1 });
    e.satin(p, (x, y, r) => shade(c, 0.045 * Math.sin((a ? x : y) * 0.9) + (r - 0.5) * 0.06), a, { w: 2.7, len: 74, gloss: 0.7, shadow: 0.15 });
  };
  const L = -72, R = 24, T = -71, B = 69;
  seat(e, -4, 84, 156, 0x4f6240, { h: 5, n: 2 });
  // inside: a rail, and two frocks keeping to one side
  for (const x of [L + 8, R - 6]) e.satin(S.ellipse(x, 79, 8, 7, 0, 16), tr(shade(oak, -0.08), 0.08), 0, { w: 2.2, shadow: 0.9 });
  e.fabric(S.rect(L, T, R - L, B - T), { color: dark, weave: Weave.Felt, puff: 14, lift: -0.9, shadow: 1 });
  for (const [x0, x1, y, c] of [[L + 5, L + 24, 50, 0x5c7f86], [R - 22, R - 4, 42, 0xb98391]] as const) {
    const m = (x0 + x1) / 2;
    ink(e, S.curve(S.pts(m - 4, T + 10, m - 3, T + 4, m + 2, T + 4, m + 3, T + 10, m, T + 16)), (_x, yy) => steel(clamp01(0.3 + (yy - T) / 40)), { w: 2.2, even: 1, gloss: 1, shadow: 0.6 });
    drape(e, x0, x1, T + 16, y, c, { n: 3, flare: 1.12, dip: 2, w: 2.8 });
  }
  e.satinPath(S.pts(L, T + 9, R, T + 9), 4.4, (_x, y, r) => metal('brass')(clamp01(0.5 + (y - T - 9) / 5 + (r - 0.5) * 0.1)), { w: 2.1, slant: 0, gloss: 1, shadow: 0.8 });
  // the wardrobe
  plank(S.pts(L - 10, T - 6, L + 1, T - 6, L + 1, B + 2, L - 10, B + 2), oak, 1.571);
  plank(S.pts(R - 1, T - 6, R + 9, T - 6, R + 9, B + 2, R - 1, B + 2), oak, 1.571);
  plank(S.pts(L - 10, T - 9, R + 9, T - 9, R + 9, T + 1, L - 10, T + 1), oak, 0);
  plank([...S.curve(S.pts(L - 16, T - 9, L + 10, T - 14, (L + R) / 2, T - 19, R - 10, T - 14, R + 15, T - 9)), R + 13, T - 5, L - 14, T - 5], shade(oak, 0.05), 0, 5);
  plank(S.pts(L - 13, B - 2, R + 12, B - 2, R + 12, B + 11, L - 13, B + 11), shade(oak, 0.02), 0, 5);
  // the door, wide open
  plank(S.pts(R + 9, T + 1, 82, T - 9, 83, B + 13, R + 9, B - 1), shade(oak, -0.03), 1.571);
  const gl = S.pts(R + 17, T + 13, 74, T + 6, 74.6, B - 6, R + 17, B - 15);
  e.satin(gl, (x, y, r) => mix(0xd9d8ca, 0x93a09f, clamp01(0.5 + Math.sin((x * 0.8 + y) * 0.055) * 0.42 + (r - 0.5) * 0.08)), -0.7, { w: 2.8, len: 80, gloss: 1, shadow: 0.3 });
  ink(e, gl, shade(oak, -0.16), { closed: true, w: 2.6, even: 0.8 });
  e.bead(78.6, -4, 3, 0xe0b04c);
  // the bear
  const bx = -24, coat = (x: number, y: number, r: number): Rgb => mix(fur, deep, clamp01(0.12 + Math.abs(x - bx) / 90 + (y + 60) / 420 + (r - 0.5) * 0.55));
  const limb = (p: S.Shape, w: number, a: number): void => {
    const s = band(S.curve(p), w, 4);
    felt(e, s, shade(fur, -0.08), { puff: 10, shadow: 1 });
    pelt(e, S.offset(s, -1.5), coat, () => a, { w: 3, len: 11, lie: a });
  };
  for (const s of [-1, 1]) limb(S.pts(bx + s * 13, 34, bx + s * 15, 48, bx + s * 15, 61), 22, 1.57);
  const body = S.blob(S.pts(bx - 21, -14, bx + 21, -14, bx + 30, 10, bx + 28, 38, bx, 50, bx - 28, 38, bx - 30, 10), 6);
  felt(e, body, shade(fur, -0.08), { puff: 22, shadow: 1 });
  pelt(e, S.offset(body, -1.5), coat, (x) => 1.57 - (x - bx) * 0.012, { w: 3.1, len: 12, lie: 1.57, but: S.ellipse(bx, 18, 15, 19) });
  // what he hangs from
  ink(e, S.curve(S.pts(bx - 6, T + 11, bx - 5, T + 3, bx + 2, T + 3, bx + 5, T + 10, bx, T + 16, bx, T + 26)), (_x, y) => steel(clamp01(0.3 + (y - T) / 60)), { w: 3.2, even: 1, gloss: 1, shadow: 0.8 });
  // his face
  put(e, { x: bx, y: -28, rot: 0.07 }, () => {
    for (const k of [-1, 1]) {
      const ear = S.ellipse(k * 21, -20, 10.4, 10.4, 0, 18);
      felt(e, ear, shade(fur, -0.08), { puff: 7, shadow: 1 });
      pelt(e, S.offset(ear, -1), (_x, _y, r) => mix(fur, deep, r * 0.6), (x, y) => Math.atan2(y + 14, x - k * 16), { w: 2.7, len: 8.6, lie: -1.57 });
      e.satin(S.ellipse(k * 20, -18, 5.4, 5.6, 0, 14), tr(0xb98468, 0.08), 1.2, { w: 1.9, shadow: 0.3 });
    }
    const head = S.blob(S.pts(-27, 4, -26, -13, -13, -23, 0, -25, 13, -23, 26, -13, 27, 4, 19, 17, 0, 22, -19, 17), 6), ruff: Rgb = 0x33232a;
    felt(e, head, shade(fur, -0.06), { puff: 20, lift: 1, shadow: 1 });
    pelt(e, S.offset(head, -1.5), (x, y, r) => mix(shade(fur, 0.05), deep, clamp01(0.02 + Math.max(0, x + 4) / 90 + Math.max(0, y) / 70 + (r - 0.5) * 0.5)), (x, y) => Math.atan2(y - 6, x * 1.1), { w: 2.9, len: 10, lie: -1.57 });
    e.satin(S.ellipse(0, 9, 15, 10.6, 0, 22), (x, y, r) => shade(pale, 0.03 - clamp01((x + y + 4) / 26) * 0.12 + (r - 0.5) * 0.04), 1.571, { w: 2.2, len: 24, shadow: 0.6, gloss: 0.5 });
    e.satin(S.blob(S.pts(-6.4, 1.6, 0, 0, 6.4, 1.6, 4, 7, 0, 8.6, -4, 7), 5), tr(ruff, 0.06), 0, { w: 1.8, gloss: 1, shadow: 0.5 });
    e.line(0, 8, 0, 11.6, ruff, { w: 1.8, shadow: 0 });
    ink(e, S.curve(S.pts(-6, 15.6, -2, 12.6, 2, 13, 6.6, 16)), ruff, { w: 2, even: 0.6, shadow: 0 });
    for (const k of [-1, 1]) {
      e.satin(S.ellipse(k * 11.4, -6, 6, 6.8, 0, 16), C.milk, 0.2, { w: 1.7, shadow: 0.6, gloss: 0.7 });
      e.bead(k * 11.4 + 2.2, -4.8, 3.5, 0x1d1720);
      ink(e, S.curve(S.pts(k * 17.6, -14, k * 12, -17.4, k * 5.4, -18.6)), 0x4a3024, { w: 2.8, even: 0.6, shadow: 0.2 });
    }
  });
  // his front, and what he does with his hands
  e.satin(S.ellipse(bx, 18, 17, 21, 0, 26), (x, y, r) => shade(pale, 0.02 - clamp01(Math.hypot(x - bx + 5, y - 10) / 40) * 0.12 + (r - 0.5) * 0.05), 1.571, { w: 2.2, len: 24, gloss: 0.4, shadow: 0.2 });
  limb(S.pts(bx - 22, -3, bx - 30, 13, bx - 30, 34), 19, 1.57);
  const claw = (x: number, y: number, a: number): void => void e.satinPath(S.curve(S.pts(x, y, x + Math.cos(a) * 5, y + Math.sin(a) * 5 + 0.4, x + Math.cos(a) * 8.6, y + Math.sin(a) * 8.6 + 1.6)), (t) => 4.4 - t * 3, tr(0x3b2a2c, 0.06), { w: 1.6, gloss: 0.9, shadow: 0.7 });
  for (const x of [-36, -30, -24]) claw(bx + x, 40, 1.5);
  for (const x of [-20, -14, -8, 9, 15, 21]) claw(bx + x, 59.6, 1.5);
  put(e, { x: R + 1, y: 6, rot: -0.1 }, () => {
    const paw = S.blob(S.pts(-22, -10, -6, -12, 8, -10, 13, -2, 11, 8, 0, 12, -22, 11), 5);
    felt(e, paw, shade(fur, -0.06), { puff: 8, shadow: 1 });
    pelt(e, S.offset(paw, -1.2), (_x, y, r) => mix(shade(fur, 0.03), deep, clamp01((y + 8) / 30 + (r - 0.5) * 0.5)), () => 0.1, { w: 2.8, len: 9.6, lie: 0.1 });
    for (const y of [-6, 0.6, 7]) claw(8, y, 0.06);
  });
  // the damage, and what is being done about it
  const rip = S.curve(S.pts(bx - 9, 9, bx - 3, 15, bx + 3, 19, bx + 9, 28));
  e.satinPath(rip, (t) => 5.4 * Math.sin(0.4 + t * 2.4), tr(C.milk, 0.05), { w: 1.8, slant: 0.4, shadow: 0.2, gloss: 0.1 });
  for (const q of S.resample(rip, 4.6).slice(0, 5)) e.line(q.x - q.ty * 4.4 - 1, q.y + q.tx * 4.4 - 1, q.x + q.ty * 4.4 + 1, q.y - q.tx * 4.4 + 1, red, { w: 2.3, shadow: 0.6, gloss: 0.8 });
  e.stem(S.curve(S.pts(bx + 9, 22, bx + 17, 34, bx + 9, 48, bx + 14, 60, bx + 23, 68)), red, { w: 2.1, gloss: 0.8, shadow: 0.7 });
  put(e, { x: bx + 41, y: 84, rot: Math.PI + 0.68, s: 0.62 }, () => needle(e, 44));
};

/** Three that have done this before: one year, two, and three. And one that has to go back. */
const candles: Recipe = (e) => {
  const ice: Rgb = 0xf8eedb, jam: Rgb = 0x9c4552, sponge: Rgb = 0xdfae62, own: Rgb = 0xe9cf86, W = 60, X = -8;
  seat(e, X, 84, 150, 0x5f6a4c, { h: 6, n: 2 });
  put(e, { x: X, y: 72 }, () => plate(e, 82, 15.4));
  // sponge, jam, sponge: it has sunk a little at one side
  const sag = (p: S.Shape): S.Shape => p.map((v, i) => (i & 1 ? v + p[i - 1]! * 0.045 : v + X)), front = (y: number, w = W, a = 11): S.Shape => S.arc(0, y, w, a, Math.PI, 0, 22);
  const layer = (y0: number, y1: number): void => {
    const p = sag([...front(y0), ...S.arc(0, y1, W, 11, 0, Math.PI, 22)]);
    felt(e, p, sponge, { puff: 8, shadow: 0.9 });
    e.satin(p, (x, y, r) => shade(sponge, 0.05 - clamp01((x - X + 30) / 90) * 0.12 - clamp01((y - y1 - 2) / 10) * 0.06 + (r - 0.5) * 0.12), 0.05, { w: 2.5, len: 17, gloss: 0.2, shadow: 0.1 });
  };
  layer(56, 67);
  e.satinPath(sag(front(53.6, W + 1)), 6.4, tr(jam, 0.12), { w: 2.1, slant: 0.15, gloss: 1, shadow: 0.6 });
  layer(37, 50);
  // icing, still going down the side
  const lip: S.Shape = [], runs = [3, 6, 4, 10, 5, 7, 3.4, 8, 4];
  for (let i = 0; i <= 108; i++) { const u = i / 108, x = lerp(W + 2, -W - 2, u), k = Math.min(8, Math.floor(u * 9)), v = u * 9 - k; lip.push(x, 34 + 11.6 * Math.sqrt(Math.max(0, 1 - (x / (W + 2.4)) ** 2)) + 1 + (runs[k]! + 2) * Math.sin(v * Math.PI) ** 0.6); }
  const top = sag([...S.arc(0, 30, W + 2, 12, Math.PI, Math.PI * 2, 20), ...lip]);
  felt(e, top, ice, { puff: 6, shadow: 1 });
  turn(e, top, 0xcdbccb, { depth: 6, w: 2, wrap: 0.2 });
  e.satin(sag(S.ellipse(0, 30, W - 1, 10.4, 0, 34)), (x, y, r) => shade(ice, 0.01 - clamp01((x - X + y - 10) / 80) * 0.05 + (r - 0.5) * 0.03), 0, { w: 2.5, len: 60, gloss: 0.8, shadow: 0 });
  // hundreds and thousands, or as many as there was time for
  for (let i = 0; i < 55; i++) {
    const a = i * 2.4, u = Math.sqrt((i + 0.5) / 55) * 0.95, x = Math.cos(a) * u * (W - 5), y = Math.sin(a) * u * 8.6, b = e.rnd() * 3.1;
    e.line(X + x, 30 + y + x * 0.045, X + x + Math.cos(b) * 4.4, 30 + y + x * 0.045 + Math.sin(b) * 2.4, [C.rose, C.duck, C.honey, C.lilac][i % 4]!, { w: 2.2, shadow: 0.5, gloss: 0.8 });
  }
  // the first year's, the second's, the third's
  for (const [dx, y, h] of [[-42, 28, 19], [-15, 34, 32], [13, 32, 45]] as const) {
    const x = X + dx, w = 13, p = [...S.arc(x, y - h, w / 2, 2.4, Math.PI, Math.PI * 2, 8), ...S.arc(x, y, w / 2, 2.6, 0, Math.PI, 8)];
    felt(e, p, own, { puff: 5, shadow: 1 });
    tube(e, p, rounded(own, 1), { w: 2.1, len: 60, shadow: 0.1 });
    for (const [q, l] of [[-4.6, h * 0.45], [-1, h * 0.24], [4.4, h * 0.34]] as const) e.satinPath(S.pts(x + q, y - h, x + q, y - h + l), (t) => 3 + t * 1.8, tr(0xf6e7b4, 0.05), { w: 1.6, slant: 0.1, shadow: 0.6, gloss: 0.9 });
    put(e, { x, y: y - h - 1, s: 0.94, rot: 0.05 }, () => {
      ink(e, S.curve(S.pts(0, 1, 0.4, -4, 1.4, -7)), C.ink, { w: 2.2, even: 1 });
      e.satin(S.leaf(1.4, -2.6, 29, 15, -1.6, 0.36), (_x, yy, r) => mix(0xd9792a, 0xf0b550, clamp01(-yy / 24 + (r - 0.5) * 0.3)), 1.5, { w: 2, gloss: 0.9, shadow: 0.6 });
      e.satin(S.leaf(1.5, -4.6, 15, 7, -1.6, 0.4), 0xfcebb4, 1.5, { w: 1.8, gloss: 0.6, shadow: 0 });
    });
  }
  // and next door's
  put(e, { x: X + 41, y: 30, rot: 0.035 }, () => candle(e, 76, { w: 13 }));
  twine(e, S.curve(S.pts(X + 35, -13, X + 42, -11, X + 47, -10, 46, -3, 51, 6)), 2.1, C.oat);
  put(e, { x: 65.8, y: 7, rot: 0.08 }, () => {
    tag(e, 48, 36, { c: C.cream, string: false });
    hand(e, 'TO GO', 6, -2.4, 8, C.ink, { align: 'center', w: 1.7, track: -0.6 });
    hand(e, 'BACK', 6.6, 11, 9, C.ink, { align: 'center', w: 1.9, track: -0.6 });
  });
};

/** A penny a dozen, and three pence so far. Eleven here; the twelfth is on its way. */
const pins: Recipe = (e) => {
  const body: Rgb = 0x8a4b3c, steel = metal('steel'), cu = metal('copper'), heads = [C.milk, C.honey, C.duck, C.rose, C.milk, C.plum] as const;
  const stuck = (x: number, y: number, a: number, l: number, i: number): void => put(e, { x, y, rot: a }, () => pin(e, l, heads[i % 6]!));
  // a horseshoe magnet, mouth down
  put(e, { x: -31, y: -31, rot: -0.7, s: 0.98 }, () => {
    const U = S.curve(S.pts(-28, 40, -31, 10, -30, -14, -18, -36, 0, -43, 18, -36, 30, -14, 31, 10, 28, 40), 8), t0 = rounded(body, 0.9);
    felt(e, band(U, 25), body, { puff: 11, lift: 1, shadow: 1 });
    e.satinPath(U, 25, (x, y, r) => t0(clamp01(0.5 + (Math.hypot(x, (y > 0 ? 0 : y) * 1.02) - 31) / 26 + (r - 0.5) * 0.08)), { w: 2.4, slant: 0.05, gloss: 0.9, shadow: 0.2 });
    // steel ends, and what is on them
    for (const s of [-1, 1]) {
      const p = S.pts(s * 28.6 - 12.8, 34, s * 28.6 + 12.8, 34, s * 27.4 + 12.8, 56, s * 27.4 - 12.8, 56);
      felt(e, p, 0xbcc4cc, { puff: 7, shadow: 1 });
      e.satin(p, (x, _y, r) => steel(clamp01(0.5 + (x - s * 28) / 27 + (r - 0.5) * 0.08)), 1.571, { w: 2.2, len: 30, gloss: 1, shadow: 0.2 });
    }
    [[-38, 50, 1.95, 26], [-29, 54, 1.6, 32], [-19, 52, 1.2, 26], [19, 54, 2.1, 25], [-41, 40, 2.6, 22], [42, 41, 0.42, 24]].forEach(([x, y, a, l], i) => stuck(x!, y!, a!, l!, i));
    [[-33, 46, 1.8, 33], [-24, 50, 1.4, 30], [-14, 44, 0.42, 25], [25, 47, 1.86, 32], [15, 44, 2.7, 24]].forEach(([x, y, a, l], i) => stuck(x!, y!, a!, l!, i + 2));
  });
  // the going rate
  for (const [x, y] of [[-68, 68], [-46, 74], [-58, 58]] as const) {
    e.satin(S.ellipse(x + 1, y + 2.4, 15, 11.4, 0, 22), tr(0x6e3524, 0.06), 0, { w: 2.1, shadow: 0.9 });
    e.satin(S.ellipse(x, y, 14.8, 11, 0, 24), (px, py, r) => cu(clamp01(0.44 + (px - x + (py - y) * 1.3) / 50 + (r - 0.5) * 0.1)), -0.5, { w: 2.1, len: 40, gloss: 1, shadow: 0.3 });
    ink(e, S.ellipse(x, y, 12, 8.4, 0, 24), 0x7d4129, { closed: true, w: 1.6, even: 0.7, shadow: 0 });
  }
  hand(e, '1', -58, 63.4, 11, 0x6b3422, { align: 'center', w: 2.2 });
  // the pincushion: a tomato, unoccupied
  put(e, { x: 56, y: 58, rot: 0.09, s: 1.02 }, () => {
    const tom: Rgb = 0x9a4f40, b = S.blob(S.pts(-32, 4, -28, -14, -12, -23, 0, -20, 12, -23, 28, -14, 32, 4, 24, 20, 0, 26, -24, 20), 6);
    e.fabric(b, { color: tom, weave: Weave.Velvet, puff: 26, lift: 1, shadow: 1, pitch: 1.7 });
    turn(e, b, shade(tom, -0.11), { depth: 14, w: 2.2 });
    turn(e, b, shade(tom, 0.1), { depth: 7, w: 2, toward: LIT, wrap: 0.3 });
    for (const k of [-1, -0.34, 0.34, 1]) ink(e, S.curve(S.pts(k * 3, -17, k * 21, -8, k * 25, 6, k * 17, 23)), 0x5d2a26, { w: 2.2, even: 0.5 });
    for (const a of [-2.7, -1.9, -0.6, 0.3, 1.2, 2.2]) e.satin(S.leaf(Math.cos(a) * 2, -17 + Math.sin(a), 15, 7.4, a, 0.4), (_x, _y, r) => shade(0x5d7c44, (r - 0.5) * 0.09), a + 0.4, { w: 1.8, shadow: 0.7 });
    e.knot(0, -17.4, 3.2, 0x4c6638);
    for (const [x, y] of [[-19, -4], [-9, 1], [-17, 8], [-3, 11], [8, 2], [17, -4], [12, 12], [22, 6], [-8, 18]] as const) e.knot(x, y, 2, 0x471d1c, { shadow: 0, gloss: 0 });
  });
  // the last of them, half-way over: that makes the dozen
  e.knot(72, 45, 2.2, 0x33171a, { shadow: 0, gloss: 0 });
  for (const [x, y, l] of [[69.6, 38.4, 6], [74.6, 38.6, 4.6], [64.6, 38, 4]] as const) e.line(x, y, x - l * 0.5, y - l * 0.86, C.cream, { w: 2, shadow: 0.3 });
  stuck(65.4, 28.4, -2.08, 31, 1);
};

/** Held out flat, so that there can be no argument. Some of the coat has come too. */
const eye: Recipe = (e) => {
  const skin: Rgb = 0xeeb79b, dk = shade(skin, -0.13), camel: Rgb = 0xc79a62, blue: Rgb = 0x3d6ea3, wax: Rgb = 0xf6ecd4;
  put(e, { x: 1, y: -3, rot: -0.4, s: 1.24 }, () => {
    // the coat, as far as the wrist
    const sl = S.pts(-30, 42, 28, 41, 31, 65, -33, 66);
    e.fabric(sl, { color: camel, weave: Weave.Felt, puff: 13, lift: 0.9, shadow: 1, pitch: 1.9 });
    turn(e, sl, shade(camel, -0.13), { depth: 13, w: 2.4 });
    e.run(S.curve(S.pts(-30, 48, -2, 50, 29, 47)), shade(camel, 0.13), { w: 1.8, len: 4, gap: 3, shadow: 0.1 });
    for (let i = 0; i < 17; i++) e.line(-25 + i * 3.2, 44, -26 + i * 3.3, 36, i % 2 ? 0xe4d6c4 : C.milk, { w: 3, shadow: 0.5 });
    const palm = S.blob(S.pts(-21, 44, -28, 26, -29, 2, -22, -14, 0, -20, 20, -16, 28, 0, 28, 22, 20, 44), 6);
    felt(e, palm, skin, { puff: 16, shadow: 1 });
    // four fingers
    const finger = (p: S.Shape, w: number, folds: readonly number[]): void => {
      const q = S.curve(p, 10), n = q.length, tx = q[n - 2]!, ty = q[n - 1]!, a = Math.atan2(ty - q[n - 3]!, tx - q[n - 4]!), ca = Math.cos(a), sa = Math.sin(a), tone = (x: number, y: number, r: number): Rgb => shade(skin, 0.045 - clamp01(0.5 + ((x - tx) * -sa + (y - ty) * ca) / w) * 0.075 + (r - 0.5) * 0.035);
      e.satinPath(q, (t) => w * (1.04 - 0.13 * t), tone, { w: 2.2, slant: 0.1, shadow: 0.9 });
      // rounded off, ring inside ring, so that it is the soft side of the finger and not the nail
      for (let i = 0; i < 4; i++) { const u = (i + 0.5) / 4, h = w * 0.45 * Math.sqrt(1 - (u * 0.94) ** 2), x = tx + ca * u * w * 0.44, y = ty + sa * u * w * 0.44; e.line(x - sa * h * -1, y + ca * h * -1, x + sa * h * -1, y - ca * h * -1, tone(x, y, 0.7), { w: 2.2, shadow: 0.6 }); }
      for (const u of folds) { const j = Math.floor((n / 2 - 1) * u) * 2, x = q[j]!, y = q[j + 1]!; ink(e, S.curve(S.pts(x - w * 0.38, y - 0.6, x, y + 0.9, x + w * 0.38, y - 0.6)), dk, { w: 1.8, even: 0.4, shadow: 0, len: 4 }); }
    };
    finger(S.pts(-19, -10, -26, -25, -30.5, -37), 14.6, [0.5]);
    finger(S.pts(-6, -14, -10, -32, -11.5, -46.5), 15.4, [0.36, 0.7]);
    finger(S.pts(8.6, -14, 10, -30, 11.4, -44), 15.2, [0.36, 0.7]);
    finger(S.pts(21, -8, 28, -21, 33, -31), 13.2, [0.52]);
    // a palm, and a thumb
    felt(e, palm, skin, { puff: 16, shadow: 1 });
    turn(e, palm, shade(skin, -0.08), { depth: 14, w: 2.2 });
    turn(e, palm, dk, { depth: 7, w: 2 });
    turn(e, palm, shade(skin, 0.05), { depth: 8, w: 2, toward: LIT, wrap: 0.2 });
    ink(e, S.curve(S.pts(-17, 1, -7, 8, -5, 22, -10, 38)), dk, { w: 2.4, even: 0.4, shadow: 0 });
    finger(S.pts(-19, 23, -35, 12, -45, -3), 15.6, [0.66]);
  });
  put(e, { x: 4, y: 5, rot: -0.3 }, () => {
    // a bit of the coat
    const bit = S.blob(S.pts(-6, 12, 10, 8, 26, 10, 37, 17, 35, 30, 20, 30, 8, 37, -8, 30), 4);
    e.fabric(bit, { color: camel, weave: Weave.Felt, puff: 4, shadow: 1, fray: 2.4 });
    for (const q of edge(bit, 3.4)) e.line(q.x - q.nx, q.y - q.ny, q.x + q.nx * (2 + e.rnd() * 3), q.y + q.ny * (2 + e.rnd() * 3), shade(camel, (e.rnd() - 0.4) * 0.14), { w: 1.6, shadow: 0.2 });
    // the button, and the thread it was on
    e.button(0.8, 1.4, 26, shade(blue, -0.16), 4, 0.5, null, { shadow: 1 });
    e.button(0, 0, 25.6, blue, 4, 0.5, null, { shadow: 0.2 });
    const hole = (i: number, j: number): [number, number] => { const c = Math.cos(0.5), n = Math.sin(0.5), u = i * 6.9, v = j * 6.9; return [u * c - v * n, u * n + v * c]; };
    for (const [x, y] of [[1, -1], [-1, -1]] as const) { const a = hole(x, y), b = hole(-x, -y); ink(e, S.curve(S.pts(a[0], a[1], (a[0] + b[0]) / 2 - 1, (a[1] + b[1]) / 2 - 1.4, b[0], b[1])), wax, { w: 3.4, even: 1, len: 7, shadow: 0.8 }); }
    for (const p of [[...hole(1, 1), 20, 16, 34, 6, 44, 14, 53, 5], [...hole(1, -1), 17, -15, 24, -29, 37, -27, 39, -38]]) ink(e, S.curve(p, 9), wax, { w: 2.8, even: 0.7, len: 6, shadow: 0.7 });
  });
};

/** They were sung to every evening. This is what the top of the plant has started doing. */
const beans: Recipe = (e) => put(e, { x: 9, y: -1 }, () => {
  const pod: Rgb = 0x86a446, stem: Rgb = 0x7d9c4e, cane: Rgb = 0xd9a85c, bloom: Rgb = 0xab5340;
  const cx = (y: number): number => -56 - (y / 182) * 14;
  // a leaf like a playing card: broad at the stalk, and a point on it
  const leaf = (x: number, y: number, l: number, a: number, c: Rgb): void => put(e, { x, y, rot: a }, () => {
    const h = l * 0.5, half = (s: number): S.Shape => S.curve(S.pts(0, 0, l * 0.08, s * h * 0.8, l * 0.32, s * h, l * 0.6, s * h * 0.62, l * 0.84, s * h * 0.2, l, 0), 6), up = half(-1), dn = half(1), back = dn.reduce<S.Shape>((q, _v, i) => (i % 2 ? q : [dn[i]!, dn[i + 1]!, ...q]), []);
    felt(e, [...up, ...back], c, { puff: 5, shadow: 1 });
    e.satin([...up, l, 0, 0, 0], tr(shade(c, 0.05), 0.05), -0.62, { w: 2.4, len: 40, shadow: 0.1, gloss: 0.45 });
    e.satin([...dn, l, 0, 0, 0], tr(shade(c, -0.05), 0.05), 0.62, { w: 2.4, len: 40, shadow: 0.1, gloss: 0.45 });
    ink(e, S.pts(-3, 0, l * 0.9, 0), shade(c, 0.17), { w: 2, even: 0.4, shadow: 0.1 });
  });
  const trio = (x: number, y: number, l: number, a: number, c: Rgb): void => {
    for (const [d, k] of [[-1.45, 0.86], [1.45, 0.86], [0, 1]] as const) leaf(x + Math.cos(a) * (d ? 0 : 6), y + Math.sin(a) * (d ? 0 : 6), l * k, a + d * 0.9, c);
  };
  trio(-62, 60, 28, 2.9, 0x557f45);
  trio(-58, -58, 31, 0.5, 0x4d763f);
  // the cane, and round it, and round it, and then off on its own account
  e.satinPath(S.pts(cx(92), 92, cx(-90), -90), 6.8, (_x, y, r) => shade(cane, (Math.abs(((y + 200) % 37) - 18) < 1.6 ? -0.16 : 0.03) + (r - 0.5) * 0.07), { w: 2.2, slant: 0.1, shadow: 0.9 });
  for (let i = 0; i < 5; i++) { const y = 86 - i * 31; ink(e, S.curve(S.pts(cx(y) - 6, y + 4, cx(y) - 5, y - 3, cx(y) + 1, y - 9, cx(y) + 7, y - 17, cx(y) + 5, y - 24)), stem, { w: 4.2, even: 0.8, shadow: 0.7 }); }
  trio(-64, -14, 29, 3.5, 0x5f8b4a);
  // off along nothing in particular, and what it turns into
  const k = 0.78, X = 48, Y = -36, clef = S.curve(S.pts(-138, 44, -112, 50, -84, 70, -52, 78, -22, 72, -2, 60, 8, 48, 9, 34, 4, 4, -2, -30, -4, -48, 2, -60, 8, -58, 12, -46, 6, -32, -8, -18, -20, -2, -21, 16, -8, 27, 8, 26, 18, 14, 15, 1, 3, -4, -6, 4, -3, 14).map((v, i) => (i & 1 ? Y : X) + v * k), 8);
  const vine = (p: S.Shape): void => {
    ink(e, p.map((v, i) => v + (i & 1 ? 0.9 : 0.8)), 0x2f4a2b, { w: 7.6, even: 0.95, len: 12, shadow: 0.5 });
    ink(e, p, (_x, _y, r) => shade(0xd3df86, (r - 0.5) * 0.08), { w: 4.2, even: 0.9, len: 10 });
  };
  vine(clef.slice(0, 88));
  // beans
  const bean = (x: number, y: number, l: number, w: number, lean: number, c: Rgb, open = false): void => {
    const p = S.curve(S.pts(x, y, x + lean * 0.3, y + l * 0.3, x + lean, y + l * 0.68, x + lean * 0.5, y + l)), wd = (t: number): number => w * Math.min(1, 0.42 + t * 6, 0.16 + (1 - t) * 7) * (1 + 0.07 * Math.sin(t * l * 0.42));
    ink(e, S.curve(S.pts(x - 1, y - 9, x + 1, y - 4, x, y + 2)), stem, { w: 3, even: 1 });
    felt(e, band(p, wd, 3), c, { puff: 7, shadow: 1 });
    e.satinPath(p, wd, (_x, qy, r) => shade(c, 0.06 * Math.sin((qy - y) * 0.42) + (r - 0.5) * 0.05), { w: 2.2, slant: 0.12, jitter: 0.05, shadow: 0.1, gloss: 0.6 });
    ink(e, p.map((v, i) => v + (i & 1 ? 0 : w * 0.34)), shade(c, -0.17), { w: 2.4, even: 0.4, shadow: 0 });
    if (!open) return ink(e, p.map((v, i) => v + (i & 1 ? 0 : -w * 0.22)), shade(c, 0.14), { w: 2, even: 0.1, shadow: 0, gloss: 0.8 });
    // one that has been looked into: pink, with ink on
    const q = S.resample(p, 1).slice(Math.round(l * 0.16), Math.round(l * 0.86)), m = q.flatMap((v) => [v.x, v.y]);
    e.satinPath(m, (t) => w * 0.72 * Math.sin(Math.PI * clamp01(t * 0.98 + 0.01)) ** 0.4, tr(0xdfe6b4, 0.05), { w: 2, slant: 0.1, shadow: 0.2, gloss: 0.3 });
    for (let i = 0; i < 5; i++) {
      const v = q[Math.round(((i + 0.5) / 5) * (q.length - 1))]!, g = S.ellipse(v.x, v.y, w * 0.33, l * 0.054, 0.1, 14);
      e.satin(g, tr(0xc98aa0, 0.08), 0.2, { w: 1.7, shadow: 0.9, gloss: 1 });
      for (const [dx, dy] of [[-1.6, -1.4], [1.8, 0.4], [-0.6, 2]] as const) e.line(v.x + dx, v.y + dy, v.x + dx + 1.4, v.y + dy + 0.8, C.plum, { w: 1.5, shadow: 0 });
    }
  };
  bean(-21, 28, 44, 11, 3, shade(pod, -0.09));
  bean(27, 24, 56, 12, 4, shade(pod, -0.09));
  bean(-35, 24, 53, 13, -4, shade(pod, -0.03));
  bean(-10, 30, 61, 15, 3, pod);
  bean(14, 28, 62, 18, -4, shade(pod, 0.01), true);
  bean(43, 12, 78, 15.4, 7, pod);
  // flowers, brick more than scarlet: two petals up, one folded under
  for (const [x, y, a, l] of [[-45, 0, -1.9, 12], [-37, 9, 1.0, 12.5], [2, 27, -0.9, 11.5], [31, 23, 0.7, 12]] as const) {
    for (const d of [-0.62, 0.62]) e.satin(S.leaf(x, y, l, l * 0.82, a + d, 0.66), (_x, _y, r) => shade(bloom, (d < 0 ? 0.05 : -0.02) + (r - 0.5) * 0.09), a + d + 1.3, { w: 1.9, shadow: 0.8 });
    e.satin(S.leaf(x, y, l * 0.74, l * 0.44, a, 0.6), tr(0xe6b3a0, 0.06), a + 1.4, { w: 1.7, shadow: 0.8 });
    e.knot(x, y, 2, stem);
  }
  // the clef
  vine(clef.slice(80));
});

export const GARDEN_A: Record<string, Recipe> = {
  'garden.linnet': bird, 'garden.wigs': wigs, 'garden.loaf': loaf, 'garden.kettle': kettle, 'garden.again': again,
  'garden.lullaby': lullaby, 'garden.steps': steps, 'garden.bolt': bolt, 'garden.mittens': mittens, 'garden.bear': bear,
  'garden.candles': candles, 'garden.pins': pins, 'garden.doll': doll, 'garden.eye': eye, 'garden.beans': beans,
};
