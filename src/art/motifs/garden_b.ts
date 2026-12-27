import type { Recipe } from '../../gfx/atlas.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { clamp01, lerp, pointInPolygon, smoothstep } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { letter, measure } from '../lettering.ts';
import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { C, LIT, band, felt, fingers, foliage, hand, hatch, ink, metal, needle, paper, pin, put, rounded, seat, tube, turn, twine, wood } from './kit.ts';

/** One thread, with a tremble in it. */
const tr = (c: Rgb, k = 0.05) => (_x: number, _y: number, r: number): Rgb => shade(c, (r - 0.5) * k);
/** One printed rule across a form. */
const rule = (e: Emb, x0: number, x1: number, y: number, w: number): void => void e.back(S.pts(x0, y, x1, y + 0.4), 0x9b93a8, { w: w * 1.6, len: 8, shadow: 0, gloss: 0.2 });
/** A few blades, standing up for themselves on green cloth: each has a darker one behind it. */
const grassy = (e: Emb, x0: number, x1: number, y: number, c: Rgb): void => {
  for (let x = x0; x <= x1; x += 4.4 + e.rnd() * 3) {
    const l = 9 + e.rnd() * 9, a = -1.571 + (e.rnd() - 0.5) * 0.9;
    e.line(x + 1.4, y + 0.6, x + 1.6 + Math.cos(a) * l * 0.9, y + 0.6 + Math.sin(a) * l * 0.9, 0x41563a, { w: 2, shadow: 0 });
    e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, shade(c, (e.rnd() - 0.3) * 0.16), { w: 2, shadow: 0.3 });
  }
};

/** There was one, and she has never cared for them. */
const strawberry: Recipe = (e) => {
  const X = -16, Y = 50, red = ramp([[0, 0xeaa98c], [0.2, 0xd3755c], [0.5, 0xb8554a], [0.8, 0x913f46], [1, 0x6e3042]]);
  seat(e, X + 2, Y + 19, 146, 0x565843, { h: 9, n: 3 });
  put(e, { x: X, y: Y, rot: -0.02 }, () => {
    const china: Rgb = 0xefe8d8, rx = 73, ry = 27;
    e.fabric(S.ellipse(0, 5, rx * 0.99, ry, 0, 40), { color: 0xb3a596, weave: Weave.Felt, puff: 4, shadow: 1 });
    e.satin(S.ellipse(0, 0, rx, ry, 0, 40), (x, y, r) => { const d = Math.hypot(x / rx, y / ry), k = smoothstep(1.15, 0.5, Math.hypot((x - 7) / 44, (y - 4) / 12)); return shade(mix(china, 0xbfb1aa, k * 0.75), 0.02 - (d < 0.66 ? 0.03 - (y / ry) * 0.05 : (y / ry) * 0.05) - x * 0.0004 + (r - 0.5) * 0.03); }, 0, { w: 2.5, len: 34, gloss: 0.9, shadow: 0.2 });
    ink(e, S.ellipse(0, 0, rx * 0.95, ry * 0.93, 0, 40), C.delft, { closed: true, w: 2.3, len: 10, even: 0.8, shadow: 0 });
  });
  put(e, { x: X + 1, y: Y - 48, rot: 0.24 }, () => {
    const b = S.blob(S.pts(0, -41, 21, -46, 41, -35, 47, -11, 37, 18, 19, 43, 3, 53, -13, 44, -34, 19, -46, -9, -42, -34, -22, -46), 6);
    felt(e, b, 0xb8554a, { puff: 24, lift: 1, shadow: 1 });
    e.satin(b, (x, y, r) => red(clamp01(0.06 + Math.hypot(x + 17, (y + 20) * 0.86) / 74 + (r - 0.5) * 0.09)), 1.571, { w: 2.7, len: 34, gloss: 0.85, shadow: 0.12 });
    turn(e, b, 0x672a39, { depth: 13, w: 2.4 });
    // where the leaves have kept the sun off
    turn(e, b, 0xeec0a0, { depth: 15, w: 2.2, toward: -1.45, wrap: 0.62 });
    for (const [x, y, l] of [[-29, -20, 15], [-25.6, -22, 11], [-31.6, -12, 8]] as const) e.line(x, y, x + 2, y + l, 0xf3cdb4, { w: 2.2, gloss: 1, shadow: 0 });
    // every pip
    for (let j = 0, y = -26; y < 46; y += 10.4, j++) {
      let h = 0;
      while (h < 60 && pointInPolygon(h, y, b)) h++;
      for (let k = -4; k <= 4; k++) {
        const u = (k + (j % 2) * 0.5) * 13.4, x = h * Math.sin(Math.min(1.5, Math.abs(u) / h)) * Math.sign(u);
        if (Math.abs(u) > h * 1.34 || h < 6) continue;
        const a = 1.571 + (x / h) * -0.34, c = Math.cos(a), n = Math.sin(a), q = 1 - Math.abs(x / h) ** 3 * 0.5;
        e.line(x - c * 2.6 + 1.1, y - n * 2.6 + 1.1, x + c * 3 + 1.1, y + n * 3 + 1.1, 0x5f2434, { w: 3.6 * q, shadow: 0 });
        e.line(x - c * 2.2, y - n * 2.2, x + c * 2.2, y + n * 2.2, tr(0xeccb74, 0.08), { w: 2.5 * q, shadow: 0.4, gloss: 0.8 });
      }
    }
    // the hat
    e.satinPath(S.curve(S.pts(0, -42, 0, -53, 8, -64)), (t) => 6.4 - t * 1.6, tr(0x6b8a4a, 0.08), { w: 2, slant: 0.1, shadow: 0.7 });
    for (const [l, w, a, k, c] of [[25, 13, -0.42, 0.9, C.moss], [24, 12, -2.75, -0.9, C.moss], [34, 15, 0.12, 0.75, 0x6f9350], [34, 15, 3.0, -0.75, 0x6f9350], [27, 15, 0.86, 0.35, C.leaf], [25, 15, 2.2, -0.35, C.leaf], [20, 14, 1.5, 0.1, 0x7c9f55]] as const) foliage(e, 0, -43, l, w, a, { c, curl: k });
    e.knot(0, -44, 4, 0x4f6d3c, { shadow: 0.8 });
  });
  // over to you
  put(e, { x: 58, y: Y - 1, rot: 0.03 }, () => fingers(e, { thimble: 1, cuff: 0x5d7a55, reach: 19 }));
};

/** His Grace receives. */
const scarecrow: Recipe = (e) => put(e, { y: 4, s: 0.905 }, () => {
  const plum: Rgb = 0x6d3f66, gold: Rgb = 0xdfa63f, straws = [0xe8c878, 0xd3a552, 0xf1dca0, 0xb98a44] as const, sack: Rgb = 0xdcc49a;
  const straw = (x: number, y: number, a: number, spread: number, l: number, n: number): void => { for (let i = 0; i < n; i++) { const g = a + (e.rnd() - 0.5) * spread, q = l * (0.6 + 0.55 * e.rnd()), ox = (e.rnd() - 0.5) * 9 * Math.abs(Math.sin(a)), oy = (e.rnd() - 0.5) * 9 * Math.abs(Math.cos(a)); e.line(x + ox, y + oy, x + ox + Math.cos(g) * q, y + oy + Math.sin(g) * q, straws[Math.floor(e.rnd() * 4)]!, { w: 2, shadow: 0.4 }); } };
  // one leg, and that is a bean pole
  e.satinPath(S.pts(0, -30, 1, 90), 7, (x, _y, r) => shade(0x8d5f40, 0.05 - (x > 0 ? 0.02 : 0) + (r - 0.5) * 0.1), { w: 2.3, slant: 0.4, shadow: 0.9 });
  grassy(e, -20, 20, 90, C.moss);
  for (const s of [-1, 1]) straw(s * 60, -26, s < 0 ? Math.PI : 0, 0.8, 28, 10);
  straw(-10, 44, 1.75, 0.6, 26, 9);
  straw(11, 44, 1.4, 0.6, 26, 9);
  // the coat: velvet, only a little of it moth
  const arm = (s: number): void => {
    const p = S.curve(S.pts(s * 14, -26, s * 38, -27, s * 63, -25)), b = band(p, (t) => 19 - t * 2);
    e.fabric(b, { color: plum, weave: Weave.Velvet, puff: 9, lift: 1, shadow: 1 });
    turn(e, b, shade(plum, -0.13), { depth: 8, w: 2.7 });
    turn(e, b, shade(plum, 0.11), { depth: 5, w: 2.4, toward: LIT, wrap: 0.35 });
    for (let i = 0; i < 9; i++) e.line(s * 64, -33 + i * 2, s * (70 + e.rnd() * 3), -35 + i * 2.5, i % 2 ? C.milk : 0xe2d6c8, { w: 2.5, shadow: 0.5 });
    e.satinPath(S.pts(s * 56, -26, s * 64, -25.6), 20, (_x, y, r) => shade(gold, 0.06 - (y + 26) * 0.01 + (r - 0.5) * 0.1), { w: 2, slant: 0, gloss: 1, shadow: 0.7 });
  };
  arm(-1);
  arm(1);
  const coat2 = S.pts(-23, -36, -19, 0, -24, 26, -36, 58, -16, 62, -5, 18, 0, 10, 5, 18, 17, 62, 37, 57, 24, 26, 19, 0, 23, -36, 0, -38);
  e.fabric(coat2, { color: plum, weave: Weave.Velvet, puff: 10, lift: 1, shadow: 1 });
  turn(e, coat2, shade(plum, -0.13), { depth: 10, w: 2.9 });
  turn(e, coat2, shade(plum, 0.11), { depth: 6, w: 2.5, toward: LIT, wrap: 0.35 });
  const front = S.pts(-9, -36, 9, -36, 6, 6, 0, 13, -6, 6);
  e.satin(front, (x, _y, r) => shade(C.cream, -0.02 - clamp01((x + 4) / 14) * 0.1 + (r - 0.5) * 0.04), 0, { w: 2.1, shadow: 0.4 });
  for (const s of [-1, 1]) {
    ink(e, S.pts(s * 9.6, -36, s * 6.6, 6, s * 5, 18, s * 16.6, 61, s * 36, 57), gold, { w: 2.8, len: 11, even: 1, gloss: 1, shadow: 0.6 });
    for (const y of [-14, -4, 6]) e.bead(s * 13, y, 2, gold);
  }
  // a sash, and something for gallantry
  const sash = S.curve(S.pts(-18, -35, -2, -16, 19, 3));
  e.satinPath(sash, 9.6, (_x, _y, r) => shade(C.duck, (r - 0.5) * 0.08), { w: 2.1, slant: 0.1, gloss: 0.9, shadow: 0.8 });
  for (let i = 0; i < 8; i++) { const a = i * 0.785; e.satin(S.leaf(14, -22, i % 2 ? 6 : 8.6, 4, a, 0.3), shade(0xe9bf5c, i > 3 ? 0.03 : -0.05), a, { w: 1.6, gloss: 1, shadow: 0.5 }); }
  e.bead(14, -22, 2.4, C.madder);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) e.line(s * (16 + i * 1.6), -35, s * (16.6 + i * 1.9), -26 + (i % 2), shade(gold, (e.rnd() - 0.4) * 0.12), { w: 2, gloss: 1, shadow: 0.5 });
    e.satin(S.ellipse(s * 22, -37, 9.4, 4.4, s * 0.1, 18), tr(0xeabf5e, 0.1), 1.571, { w: 1.9, gloss: 1, shadow: 0.6 });
  }
  // the head of the family
  straw(-13, -46, 2.2, 0.8, 13, 8);
  straw(13, -46, 0.9, 0.8, 13, 8);
  const head = S.blob(S.pts(-17, -47, -16.6, -62, 0, -70, 16.6, -62, 17, -47, 9, -34, -9, -34), 5);
  e.fabric(head, { color: sack, weave: Weave.Linen, puff: 12, lift: 0.8, shadow: 1, pitch: 2.2 });
  turn(e, head, shade(sack, -0.14), { depth: 5, w: 2 });
  for (let i = 0; i < 15; i++) { const u = i / 14 - 0.5; e.line(u * 9, -36, u * 30, -29 + Math.cos(u * 3) * 5, i % 2 ? C.milk : 0xdccfc4, { w: 2.5, shadow: 0.5 }); }
  // the hat
  const hat = [...S.curve(S.pts(-38, -63, -27, -73, -12, -86, 2, -89, 14, -85, 26, -73, 36, -63)), ...S.curve(S.pts(20, -65, 0, -61, -20, -64))];
  felt(e, hat, 0x3a2f47, { puff: 8, lift: 1, shadow: 1 });
  e.satin(hat, (x, y, r) => shade(0x40334f, 0.05 - clamp01((x + y + 90) / 60) * 0.1 + (r - 0.5) * 0.04), 1.571, { w: 2.7, len: 34, gloss: 0.5, shadow: 0.1 });
  ink(e, S.curve(S.pts(-38, -63, -27, -73, -12, -86, 2, -89, 14, -85, 26, -73, 36, -63)), gold, { w: 3, even: 0.9, gloss: 1, shadow: 0.5 });
  const plume = S.curve(S.pts(4, -72, 14, -86, 28, -88, 40, -80, 44, -68));
  S.resample(plume, 2.7).forEach((p, i, l) => { const u = i / l.length, q = 9 * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.7)), a = Math.atan2(p.ty, p.tx); for (const s of [-1, 1]) e.line(p.x, p.y, p.x + Math.cos(a + s * 0.95) * q, p.y + Math.sin(a + s * 0.95) * q, shade(C.milk, (s > 0 ? -0.09 : 0) + (e.rnd() - 0.5) * 0.05), { w: 2.5, shadow: 0.4, gloss: 0.7 }); });
  e.stem(plume, 0xcbbca6, { w: 1.6 });
  e.button(4, -72, 4, gold, 2, 0.4, null, { shadow: 0.8 });
  // the public
  const caller = (x: number, y: number, s: number, m: number, c: Rgb, bib: Rgb, bill: Rgb, tilt = -0.16): void => put(e, { x, y, s, flip: m < 0, rot: tilt * m }, () => {
    e.satinPath(S.pts(-7, -8, -19, -3), (t) => 5 - t * 1.4, shade(c, -0.1), { w: 1.9, slant: 1, shadow: 0.7 });
    for (const lx of [-1, 3.4]) e.line(lx, -4, lx + 0.4, 1, 0x5e4036, { w: 1.8, shadow: 0.2 });
    const b = S.blob(S.pts(-11, -7, -5, -13, 2, -20, 9, -22, 14, -17, 12.6, -10, 7, -4, -2, -2.6), 4);
    felt(e, b, c, { puff: 7, lift: 1, shadow: 1 });
    e.satin(b, (_px, py, r) => shade(c, 0.05 + (py + 12) * -0.008 + (r - 0.5) * 0.07), -0.6, { w: 2.5, len: 12, shadow: 0.1 });
    e.satin(S.blob(S.pts(13, -15, 13, -9, 7, -4, 1, -4, 6, -10), 4), tr(bib, 0.08), 1, { w: 2, shadow: 0.2 });
    e.satin(S.leaf(4, -12, 15, 8, 2.75, 0.4), tr(shade(c, -0.13), 0.08), 2.6, { w: 2, shadow: 0.5 });
    e.satin(S.pts(13, -19, 20, -17.4, 13, -15.4), bill, 0, { w: 1.6, shadow: 0.4 });
    e.bead(9.4, -17.6, 1.9, 0x1c1417);
  });
  caller(-52, -35, 1, 1, 0x8a6a4c, 0xe7d3b0, 0x6b5a50);
  caller(-79, -33, 0.96, 1, 0x7d5a44, 0xc06a4a, 0x55453f);
  caller(53, -35, 0.94, -1, 0x5b83a6, 0xecd07c, 0x4d4a55);
  caller(78, -33, 1.02, -1, 0x3f3842, 0x4d4450, 0xe0a03c);
  caller(-56, 88, 1.2, 1, 0x86706a, 0xd99a92, 0x6b5a50, -0.42);
  caller(56, 88, 1.16, -1, 0x6f8a55, 0xe6d58c, 0xb9ab8a, -0.42);
  // eyes half shut, brows as high as they go: he has been looked at before
  for (const [x, y] of [[-7, -50.6], [7, -51]] as const) {
    e.satin(S.arc(x, y - 0.8, 3.9, 3.6, 0, Math.PI, 8), 0x2b2026, 0, { w: 1.7, shadow: 0 });
    e.line(x - 4.6, y - 1, x + 4.6, y - 1.4, 0x6b4a3a, { w: 1.9, shadow: 0 });
    ink(e, S.curve(S.pts(x - 4, y - 7, x, y - 9.4, x + 4, y - 7.4)), 0x6b4a3a, { w: 2, even: 0.9, shadow: 0, len: 5.4 });
  }
  e.satin(S.pts(0.4, -51, 3.4, -43.4, -2.8, -43.8), 0xc56f4f, 0, { w: 1.8, shadow: 0.5 });
  ink(e, S.curve(S.pts(-3.6, -38.4, 0.4, -39.8, 4.2, -38.2)), 0x7d353a, { w: 2, even: 0.9, shadow: 0, len: 4 });
});

/** One went in. Somebody has been at it in the night. */
const potato: Recipe = (e) => {
  const hx = -22, hy = -12, skin: Rgb = 0xcfa871, earth: Rgb = 0x6a4835;
  // the haulm, rather pleased with itself
  const twig = (p: S.Shape, ls: readonly (readonly [number, number, number, number])[], c: Rgb): void => {
    const q = S.resample(S.curve(p, 10), 1), at = (u: number): (typeof q)[number] => q[Math.min(q.length - 1, Math.round(u * (q.length - 1)))]!;
    e.satinPath(S.curve(p, 10), (t) => 5.4 - t * 2.4, tr(0x6f8d49, 0.08), { w: 2.2, slant: 0.2, shadow: 0.7 });
    for (const [u, sd, l, w] of ls) { const v = at(u), a = Math.atan2(v.ty, v.tx); foliage(e, v.x, v.y, l, w, a + sd * 1, { c: shade(c, (e.rnd() - 0.5) * 0.06), curl: sd * -0.3, w: 2.6, belly: 0.46 }); }
  };
  twig(S.pts(hx - 3, hy, -44, -32, -66, -42), [[0.5, -1, 25, 18], [0.56, 1, 22, 17], [1, 0, 24, 19]], 0x4f7340);
  twig(S.pts(hx + 4, hy, -4, -30, 6, -48), [[0.5, 1, 21, 17], [0.7, -1, 21, 16], [1, 0.1, 24, 19]], 0x4f7340);
  twig(S.pts(hx, hy, -28, -38, -34, -58), [[0.36, -1, 26, 19], [0.46, 1, 25, 19], [0.86, -0.9, 21, 16], [1, 0.3, 26, 20]], 0x769a50);
  e.flower(-6, -79, 9, 0xe9dcea, C.honey, 5, { w: 2.2, shadow: 0.6 });
  type Eyes = readonly (readonly [number, number, number])[];
  const wide: Eyes = [[-0.52, 0.22, 0.9], [-0.1, -0.44, -0.3], [0.62, -0.2, 1.1], [0.2, 0.42, 0.2]], few: readonly Eyes[] = [[[0.5, -0.2, 1], [-0.3, 0.42, 0.3]], [[-0.55, 0, -0.9], [0.24, -0.5, 0.2]], [[0.1, 0.2, 0.5]]];
  // what is on the other end
  const spuds = [[-54, 16, 22, 14, 0.42], [18, 13, 21, 14, -0.34], [56, 28, 20, 15, 0.6], [-18, 21, 21, 15, 0.1], [-65, 48, 21, 15, -0.5], [0, 57, 34, 24, -0.14], [48, 63, 25, 17, -0.2], [-41, 76, 22, 13, 0.12]] as const;
  for (const [x, y] of spuds) ink(e, S.curve(S.pts(hx, hy + 2, lerp(hx, x, 0.4) + (y - 40) * 0.1, lerp(hy, y, 0.5), x, y)), 0xe6d2a4, { w: 2.6, even: 0.8, len: 11 });
  for (const [x, y, rx, ry, a] of spuds) put(e, { x, y, rot: a }, () => {
    const big = rx > 30, c = shade(skin, ((x * 7 + y * 3) % 10) * 0.004 - 0.02), p: S.Shape = [];
    for (let i = 0; i < 14; i++) { const g = (i / 14) * Math.PI * 2, q = 1 + 0.07 * Math.sin(g * 2 + x) + 0.05 * Math.sin(g * 3 + y); p.push(Math.cos(g) * rx * q, Math.sin(g) * ry * q * (Math.cos(g) > 0 ? 1.08 : 0.94)); }
    const b = S.blob(p, 4);
    felt(e, b, c, { puff: ry * 1.1, lift: 1, shadow: 1 });
    e.satin(b, (px, py, r) => { const d = Math.hypot((px / rx) * 0.8 + 0.3, py / ry + 0.42); return mix(shade(c, 0.11 - d * 0.19 + (r - 0.5) * 0.07), 0x7a563c, smoothstep(1.16, 1.62, d + (r - 0.5) * 0.3) * 0.75); }, -0.06, { w: 2.6, len: 17, gloss: 0.3, shadow: 0.1 });
    // eyes, no two alike and never in pairs
    for (const [u, v, q] of big ? wide : few[Math.abs(x) % 3]!) {
      const X = u * rx, Y = v * ry, h = big ? 3.6 : 2.8, cx = Math.cos(q) * h, sy = Math.sin(q) * h;
      ink(e, S.curve(S.pts(X - cx, Y - sy, X - sy * 0.35, Y + cx * 0.35, X + cx, Y + sy)), 0x7d5239, { w: 2.4, len: 4, even: 0.6, shadow: 0, gloss: 0.1 });
      e.line(X - cx * 0.6 - sy * 0.8, Y - sy * 0.6 + cx * 0.8, X + cx * 0.7 - sy * 0.8, Y + sy * 0.7 + cx * 0.8, shade(c, 0.13), { w: 1.6, shadow: 0 });
    }
    // freckles, and some of the garden
    for (let i = 0; i < rx * 0.42; i++) { const g = e.rnd() * 6.28, q = Math.sqrt(e.rnd()) * 0.8; e.knot(Math.cos(g) * rx * q, Math.sin(g) * ry * q, 0.7 + e.rnd() * 0.5, shade(earth, (e.rnd() - 0.4) * 0.1), { shadow: 0, gloss: 0.1 }); }
  });
  // the evidence
  put(e, { x: 53, y: -38, rot: 0.07 }, () => {
    wood(e, S.pts(-4, 14, 4, 14, 3.4, 44, 0, 51, -3.4, 44), 0xd8b283, { grain: 1.571, gap: 3 });
    paper(e, 74, 50, { c: C.cream, shadow: 1 });
    ink(e, S.pts(-32, -21, 32, -21.4), 0xd0a873, { w: 3, even: 1 });
    hand(e, 'POTATO', 0, 18, 13, C.ink, { align: 'center', w: 2.3, shake: 2.6 });
    hand(e, '1', -1, -1.6, 15, C.ink, { align: 'center', w: 2.8, shake: 1.6 });
  });
};

/** Two inches. It was two inches yesterday. */
const carrot: Recipe = (e) => {
  const X = -28, top = -12, inch = 34, soil: Rgb = 0x5d4031;
  // the hole, kept open
  const bed = S.blob(S.pts(X - 56, 84, X - 44, 75, X - 20, 70, X + 14, 71, X + 40, 75, X + 53, 84, X + 30, 90, X - 30, 90), 5);
  felt(e, bed, soil, { puff: 8, shadow: 0.9 });
  hatch(e, bed, (_x, _y, r) => shade(soil, r < 0.6 ? -0.07 : 0.1), 0.05, 4.4, { w: 1.7, len: 8 });
  e.satin(S.ellipse(X, 78, 21, 6.4, 0, 24), 0x2f2226, 0, { w: 2, shadow: 0 });
  ink(e, S.arc(X, 78, 22, 7, 0.1, 3.05, 14), 0x8d6a4e, { w: 2.6, even: 0.6 });
  // the carrot
  const root = S.xf(S.blob(S.pts(-17, -7, -9, -13, 0, -11, 9, -13, 18, -7, 20, 4, 15, 21, 11, 36, 8, 51, 3, 64, 0, 69, -3, 62, -5, 48, -10, 34, -15, 18, -20, 4), 6), { x: X, y: top + 1 }), tone = ramp([[0, 0xe08e45], [0.26, 0xefb06a], [0.5, 0xdb7f3c], [0.78, 0xbd5f34], [1, 0x9a4a30]]);
  felt(e, root, 0xd97a3b, { puff: 15, lift: 1, shadow: 1 });
  e.satin(root, (x, y, r) => tone(clamp01(0.48 + (x - X - 1) / (42 * (1.02 - (y - top) / 86)) + (r - 0.5) * 0.12)), 0.1, { w: 2.3, len: 13, gloss: 0.6, shadow: 0.12 });
  for (const [y, a, b] of [[-1, 5, 19], [10, -17, -1], [18, 6, 15], [27, -12, -3], [33, 1, 10], [43, -7, 2], [51, 0, 5]] as const) ink(e, S.curve(S.pts(X + a, top + y, X + (a + b) / 2, top + y + 2.2, X + b, top + y + 0.6)), 0xa2502f, { w: 2, even: 0.4, shadow: 0 });
  for (const p of [S.pts(X + 1, top + 67, X + 4, top + 73, X + 1, top + 80), S.pts(X + 13, top + 28, X + 19, top + 31, X + 22, top + 36), S.pts(X - 12, top + 26, X - 18, top + 31, X - 20, top + 37)]) ink(e, S.curve(p), 0xd98a4e, { w: 1.7, even: 0.5 });
  for (const [x, y, r] of [[-11, 74, 2.4], [16, 72, 2], [-22, 66, 1.8], [9, 82, 1.6], [24, 63, 1.5]] as const) e.knot(X + x, y - 4, r, shade(soil, 0.05));
  // leaves enough for a dozen
  const frond = (x0: number, x1: number, y1: number, x2: number, y2: number, c: Rgb, w: number): void => {
    const p = S.curve(S.pts(X + x0, top - 9, lerp(X + x0, x1, 0.45), lerp(top, y1, 0.55), x1, y1, x2, y2), 10), q = S.resample(p, 5.2), n = q.length;
    e.stem(p, shade(c, -0.07), { w: w * 1.25, len: 6 });
    q.forEach((v, i) => {
      if (i < n * 0.3) return;
      const u = (i / n - 0.3) / 0.7, l = 14 * Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.86)) + 3, a = Math.atan2(v.ty, v.tx);
      for (const s of [-1, 1]) {
        const g = a + s * (0.95 - u * 0.4) + (e.rnd() - 0.5) * 0.3, mx = v.x + Math.cos(g) * l * 0.6, my = v.y + Math.sin(g) * l * 0.6, k = shade(c, (e.rnd() - 0.35) * 0.12);
        e.line(v.x, v.y, v.x + Math.cos(g) * l, v.y + Math.sin(g) * l, k, { w, shadow: 0.35 });
        if (l > 8) for (const m of [-0.6, 0.6]) e.line(mx, my, mx + Math.cos(g + m) * l * 0.42, my + Math.sin(g + m) * l * 0.42, k, { w: w * 0.85, shadow: 0.2 });
      }
    });
  };
  frond(-3, X - 32, -46, X - 53, -30, 0x4f7040, 1.9);
  frond(4, X + 40, -58, X + 66, -34, 0x4f7040, 1.9);
  frond(-2, X - 22, -62, X - 42, -72, C.moss, 1.9);
  frond(3, X + 26, -68, X + 50, -75, C.moss, 1.9);
  frond(0, X + 4, -62, X - 4, -83, C.leaf, 2);
  ink(e, S.curve(S.pts(X - 9, top - 9, X, top - 6.4, X + 9, top - 9.4)), 0x8a4a2c, { w: 2.2, even: 0.6, shadow: 0 });
  // Nell's tape
  const tx = 41, w = 25, tape: Rgb = 0xf0d27c, body = S.pts(tx - w / 2, top, tx + w / 2, top, tx + w / 2 - 0.6, top + 40, tx + w / 2, top + 88, tx - w / 2, top + 88, tx - w / 2 - 0.6, top + 40);
  e.fabric(body, { color: tape, weave: Weave.Felt, puff: 3, lift: 0.7, shadow: 1, pitch: 1.1 });
  turn(e, S.pts(tx - w / 2, top, tx + w / 2, top, tx + w / 2, top + 76, tx - w / 2, top + 76), 0xcfa04c, { depth: 5, w: 1.8, wrap: 0.3 });
  ink(e, body, 0x9a7434, { closed: true, w: 1.7, even: 0.7, shadow: 0 });
  e.satin(S.rect(tx - w / 2 - 0.6, top - 5, w + 1.2, 8), (x, _y, r) => metal('brass')(clamp01(0.5 + (x - tx) / w + (r - 0.5) * 0.1)), 1.571, { w: 2, gloss: 1, shadow: 0.8 });
  for (let i = 1; i <= 4; i++) {
    const y = top + (inch * i) / 2;
    e.line(tx - w / 2 + 0.6, y, tx - w / 2 + (i % 2 ? 7 : 24), y, C.ink, { w: i % 2 ? 1.6 : 2, shadow: 0, gloss: 0.2 });
  }
  for (let i = 1; i <= 8; i++) if (i % 2) e.line(tx - w / 2 + 0.6, top + (inch * i) / 4, tx - w / 2 + 4, top + (inch * i) / 4, C.ink, { w: 1.3, shadow: 0 });
  hand(e, '1', tx + 3.4, top + inch - 3.4, 19, C.ink, { align: 'center', w: 3 });
  hand(e, '2', tx + 3.4, top + inch * 2 - 3.4, 19, C.ink, { align: 'center', w: 3 });
  // the end of it, rolled up
  const ry = top + 90, roll = S.rect(tx - w / 2 - 0.4, ry - 11, w + 0.8, 21, 3);
  e.fabric(roll, { color: tape, weave: Weave.Felt, puff: 8, lift: 1, shadow: 1, pitch: 1.1 });
  tube(e, roll, rounded(0xeccb72, 1.1), { axis: 0, w: 2.1, shadow: 0.1, gloss: 0.3 });
  e.fabric(S.ellipse(tx + w / 2 + 1, ry - 0.6, 5.4, 10.6, 0, 22), { color: 0xd9b45c, weave: Weave.Felt, puff: 3, shadow: 0.8, pitch: 1.1 });
  ink(e, S.curve(S.pts(tx + w / 2 + 1, ry - 10.6, tx + w / 2 + 6, ry - 1, tx + w / 2 + 1, ry + 8, tx + w / 2 - 2.4, ry - 1, tx + w / 2 + 1, ry - 6.6, tx + w / 2 + 3.4, ry - 1, tx + w / 2 + 1, ry + 3, tx + w / 2 - 0.4, ry - 1), 8), 0x8a6228, { w: 1.7, even: 0.9, len: 4, shadow: 0 });
  // no
  e.run(S.pts(X + 6, top + inch * 2, tx - w / 2 - 2, top + inch * 2), C.milk, { w: 2.4, len: 5.4, gap: 3.6 });
};

/** It has come down specially to say sorry. She is looking at something else. */
const sunflower: Recipe = (e) => {
  const X = -20, Y = -32, gold = ramp([[0, 0xf4d277], [0.5, 0xe9b344], [1, 0xc98328]]);
  grassy(e, -72, 78, 86, 0x5d7c44);
  // a stalk like a drainpipe
  const stalk = S.curve(S.pts(-46, 87, -50, 46, -52, 6, -46, -26, -26, -34), 12);
  e.satinPath(stalk, (t) => 10.4 - t * 2.4, (x, y, r) => shade(0x6b8c47, 0.05 + (r - 0.5) * 0.09 - (y < 0 ? 0.05 : 0) - (x > -46 ? 0.03 : 0)), { w: 2.4, slant: 0.35, shadow: 0.9 });
  foliage(e, -50, 34, 40, 27, -2.75, { c: 0x5f8145, curl: -0.6, w: 2.3 });
  foliage(e, -50, 50, 46, 30, -0.42, { c: 0x6f944d, curl: 0.75, w: 2.3 });
  // a face the size of a dinner plate, coming down to hers
  for (const [n, r0, l, w, d, k] of [[19, 20, 37, 15, 0.1, 0.34], [19, 18, 32, 14.4, 0.265, 0]] as const) for (let i = 0; i < n; i++) {
    const a = d + (i / n) * Math.PI * 2 + (e.rnd() - 0.5) * 0.09, L = l * (0.92 + 0.14 * e.rnd()), x = X + Math.cos(a) * r0, y = Y + Math.sin(a) * r0 * 0.97, p = S.leaf(x, y, L, w, a, 0.5);
    e.satin(p, (px, py, r) => gold(clamp01(0.95 - Math.hypot(px - X, py - Y) / 58 * 0.75 + k + (r - 0.5) * 0.25)), a, { w: 2.3, len: 20, gloss: 0.8, shadow: 0.45 });
    e.line(x + Math.cos(a) * 5, y + Math.sin(a) * 5, x + Math.cos(a) * L * 0.66, y + Math.sin(a) * L * 0.66, 0xb8742a, { w: 1.6, shadow: 0 });
  }
  const disc = S.ellipse(X, Y, 25.4, 24.6, 0, 32);
  felt(e, disc, 0x5b3526, { puff: 16, lift: 1, shadow: 1 });
  for (let i = 0; i < 74; i++) {
    const g = i * 2.39996, r = 2.7 * Math.sqrt(i + 0.4), u = r / 24, x = X + Math.cos(g) * r, y = Y + Math.sin(g) * r * 0.97;
    e.knot(x, y, 1.7 + u * 0.5, u > 0.8 ? mix(0xcf8f3a, 0x8a5230, e.rnd() * 0.7) : u > 0.42 ? mix(0x7d4a2e, 0x4a2b24, e.rnd()) : mix(0x8f7a44, 0x5f5a34, e.rnd()), { shadow: 0.5 });
  }
  // not speaking
  put(e, { x: 56, y: 85.6, s: 1.12 }, () => {
    const frock: Rgb = 0xd98d86, bon: Rgb = 0xf5ead2, skin: Rgb = 0xeeb79b;
    for (const [x, a] of [[-5, 0.05], [5.4, -0.06]] as const) put(e, { x, y: 0, rot: a }, () => {
      e.satinPath(S.pts(0, -17, 0.4, -3), 5.6, (_px, y, r) => shade(y < -10 ? skin : C.cream, (r - 0.5) * 0.06), { w: 1.9, slant: 0.05, shadow: 0.6 });
      const b = S.blob(S.pts(-4.4, 1, -5, -4, 0, -5.4, 6, -4, 10, -0.6, 8, 1.4), 4);
      felt(e, b, C.conker, { puff: 4, shadow: 1 });
      turn(e, b, shade(C.conker, -0.14), { depth: 4, w: 1.6 });
    });
    const d = [...S.curve(S.pts(-8, -42, -11, -32, -18, -14)), ...S.curve(S.pts(-10, -11.6, 0, -11, 10, -11.6)), ...S.curve(S.pts(18, -14, 10, -32, 7, -42))];
    e.fabric(d, { color: 0xf3e2cf, print: Print.Gingham, color2: frock, scale: 5.2, puff: 8, lift: 0.95, shadow: 1, pitch: 1.2 });
    turn(e, d, shade(frock, -0.1), { depth: 5, w: 1.8 });
    e.back(S.curve(S.pts(-17, -15, 0, -13, 17, -15)), C.cream, { w: 1.8, len: 5, shadow: 0.2 });
    // both arms, folded, and the elbow out
    const arm = S.curve(S.pts(-2, -38, -9, -31, -5, -26, 5, -26.6, 13, -29.6));
    e.satinPath(arm, (t) => 7.4 - t * 1.6, (px, _y, r) => shade(px > 6 ? skin : shade(frock, 0.04), (r - 0.5) * 0.05), { w: 1.9, slant: 0.1, shadow: 0.9 });
    e.satinPath(S.curve(S.pts(12, -36, 14, -31, 8, -24.6)), 5.4, tr(skin, 0.05), { w: 1.8, slant: 0.1, shadow: 0.8 });
    // a sunbonnet, chin up
    put(e, { x: -1, y: -45, rot: -0.3 }, () => {
      const frill = S.blob(S.pts(-11, -4, 3, -3, 5, 4, -4, 8, -14, 5), 4);
      felt(e, frill, shade(bon, -0.05), { puff: 4, shadow: 1 });
      const crown = S.blob(S.pts(-13, -10, -12, -21, -3, -27, 7, -24, 9, -10, 4, 0, -8, 0), 5);
      felt(e, crown, bon, { puff: 11, lift: 1, shadow: 1 });
      turn(e, crown, 0xd2bfa8, { depth: 7, w: 1.9 });
      const brim = [...S.curve(S.pts(3, -28, 14, -32, 25, -29)), ...S.curve(S.pts(29, -17, 27, -5, 21, 4)), ...S.curve(S.pts(13, 3, 5, 0, 5, -12, 3, -28))];
      felt(e, brim, bon, { puff: 6, shadow: 1 });
      e.satin(brim, (x, y, r) => shade(bon, 0.01 - clamp01((x - 4) / 24) * 0.09 - (y + 14) * 0.002 + (r - 0.5) * 0.03), 0.1, { w: 2, len: 30, shadow: 0.15 });
      e.stem(S.curve(S.pts(4, -27, 8, -13, 5, 0)), frock, { w: 2.4 });
      for (const [x, y] of [[7, 6], [11, 9]] as const) e.line(5, 1, x, y + 3, frock, { w: 2.2, shadow: 0.6 });
    });
  });
};

/** Half of it gone, three in the air, and somebody who ought to be upstairs. */
const dandelion: Recipe = (e) => {
  const X = -20, Y = -30, R = 50, fluff: Rgb = 0xfbf5e6, skin: Rgb = 0xeeb79b;
  // the round of it, what is left
  const half: S.Shape = [...S.arc(X, Y, R + 5, R + 5, Math.PI * 0.42, Math.PI * 1.42, 26), X, Y];
  e.fill(half, (x, y, r) => shade(0xaeb39a, -0.1 * clamp01(0.5 + (y - Y) / 90) + (r - 0.5) * 0.05), 0.9, { w: 1.7, len: 20, spacing: 3.2, shadow: 0, gloss: 0.3, jitter: 0.6 });
  /** One seed: where it hangs, which way is up, how far to the parachute, and how big that is. */
  const seed = (x: number, y: number, a: number, l: number, q: number, w: number): void => {
    const c = Math.cos(a), s = Math.sin(a), tx = x + c * l, ty = y + s * l;
    e.line(x, y, tx, ty, shade(fluff, -0.1), { w, shadow: 0.3 });
    for (let i = 0; i < 8; i++) {
      const g = a + ((i + 0.5) / 8 - 0.5) * 4.4, m = q * (0.84 + 0.3 * e.rnd());
      e.line(tx, ty, tx + Math.cos(g) * m, ty + Math.sin(g) * m, shade(fluff, (e.rnd() - 0.7) * 0.07), { w, shadow: 0.35, gloss: 0.7 });
    }
    e.line(x - c, y - s, x + c * 6, y + s * 6, 0x7a5236, { w: w * 1.9, shadow: 0.4 });
  };
  /** One that has got away: a hair-thin stalk, a seed no bigger than a comma, and an umbrella turned inside out. */
  const away = (x: number, y: number, a: number): void => put(e, { x, y, rot: a }, () => {
    for (const [d, col] of [[1.3, 0x5d6a49], [0, 0xf0e3c4]] as const) e.back(S.curve(S.pts(d, d, 1.4 + d, -9 + d, d, -19 + d)), col, { w: 1.5, len: 6, shadow: 0 });
    e.satin(S.leaf(0, 8, 10, 4.2, -1.571, 0.4), 0x74492f, -1.571, { w: 1.7, shadow: 0.6 });
    for (let i = 0; i < 15; i++) {
      const u = i / 14 - 0.5, g = -1.571 + u * 3.3, m = 16 - Math.abs(u) * 5 + (i % 2) * -2.4, px = Math.cos(g) * m, py = -19 + Math.sin(g) * m * 0.82;
      if (i % 2) e.line(0.9, -17.8, px + 1, py + 1.2, 0x7f8571, { w: 1.4, shadow: 0 });
      e.line(0, -19, px, py, shade(fluff, -0.02 - Math.max(0, u) * 0.1), { w: 1.5, shadow: 0.45, gloss: 0.7 });
      if (i % 2 === 0) for (const v of [-0.5, 0.5]) e.line(px, py, px + Math.cos(g + v) * 3.6, py + Math.sin(g + v) * 3.6, fluff, { w: 1.2, shadow: 0.2 });
    }
    e.knot(0, -19, 1.6, 0xe0cfa4, { shadow: 0.3 });
  });
  for (const [r, n, q] of [[44, 14, 12], [31, 10, 11], [18, 6, 10]] as const) for (let i = 0; i < n; i++) {
    const a = lerp(Math.PI * 0.46, Math.PI * 1.4, n > 1 ? i / (n - 1) : 0) + (e.rnd() - 0.5) * 0.1;
    seed(X + Math.cos(a) * 8, Y + Math.sin(a) * 8, a, r - 8, q, 1.7);
  }
  // sleeve
  const stripe = S.pts(26, 50, 60, 51, 91, 57, 91, 91, 58, 91, 25, 83);
  e.fabric(stripe, { color: 0xf1e6cd, weave: Weave.Linen, print: Print.Stripes, color2: 0x7d9bb5, color3: 0xf1e6cd, scale: 11, angle: 0.2, puff: 13, lift: 1, shadow: 1, pitch: 1.3 });
  turn(e, stripe, 0x8b93a6, { depth: 12, w: 2.2 });
  // the stalk
  const stalk = S.curve(S.pts(X, Y + 6, X + 4, 8, 4, 40, 8, 62, 9, 84), 10);
  e.satinPath(stalk, 5.6, (_x, y, r) => shade(mix(0x9db36c, 0xb98f78, clamp01((y - 30) / 60)), (r - 0.5) * 0.09), { w: 2, slant: 0.4, shadow: 0.8 });
  // the bald side, and the ruff turned down
  for (const a of [0.5, 1.05, 1.57, 2.1, 2.65]) foliage(e, X, Y + 5, 13, 6, a, { c: 0x6f8f4c, curl: 0.2, w: 1.7 });
  const bald = S.ellipse(X, Y, 11, 10, 0, 22);
  felt(e, bald, 0xe6dfbf, { puff: 9, lift: 1, shadow: 0.9 });
  turn(e, bald, 0xb5b083, { depth: 6, w: 1.7 });
  for (const [x, y] of [[4, -5], [7, 0], [3, 1], [6, 5], [1, 6], [-1, -7], [-1, -2], [-5, 3], [-5, -4]] as const) e.knot(X + x, Y + y, 1.1, 0x7d6a48, { shadow: 0 });
  // a fist, up past its bedtime
  put(e, { x: 9, y: 62, rot: 0.1 }, () => {
    const palm = S.blob(S.pts(-10, -16, 6, -18, 20, -13, 23, 4, 19, 17, 4, 20, -10, 16), 5);
    felt(e, palm, shade(skin, -0.03), { puff: 10, shadow: 1 });
    turn(e, palm, shade(skin, -0.12), { depth: 9, w: 2 });
    for (let i = 3; i >= 0; i--) {
      const y = -11.6 + i * 8.3, l = [15.6, 17, 16.4, 14][i]!, f = S.curve(S.pts(9, y - 0.6, -3, y - 0.8, -l + 3.6, y + 0.4));
      ink(e, f.map((v, j) => v + (j & 1 ? 4.4 : 0)), shade(skin, -0.24), { w: 2.2, even: 0.8, shadow: 0 });
      e.satinPath(f, 8.4, (_x, py, r) => shade(skin, 0.05 - clamp01((py - y + 4) / 8) * 0.05 + (r - 0.5) * 0.04), { w: 1.9, slant: 0.12, shadow: 0.7 });
      e.satin(S.ellipse(-l + 3.4, y + 0.5, 4, 4.1, 0, 14), tr(shade(skin, 0.03), 0.04), 1.571, { w: 1.8, shadow: 0.2 });
    }
    // the thumb on top
    const th = S.curve(S.pts(17, -6, 8, -14, -4, -18.6));
    e.satinPath(th, (t) => 9.4 - t * 1.4, tr(shade(skin, 0.04), 0.05), { w: 1.9, slant: 0.12, shadow: 0.9 });
    e.satin(S.xf(S.ellipse(0, 0, 4, 3.8, 0, 14), { x: -4.6, y: -18.8, rot: 0.4 }), tr(shade(skin, 0.05), 0.04), 1.9, { w: 1.8, shadow: 0.3 });
    e.satin(S.xf(S.ellipse(0, 0, 2.8, 2.3, 0, 12), { x: -5.4, y: -19.6, rot: 0.4 }), 0xf8dccb, 0.4, { w: 1.5, gloss: 1, shadow: 0 });
  });
  // piping, and a button
  const cuff = S.pts(27, 48, 42, 49, 40, 88, 25, 86);
  e.fabric(cuff, { color: 0x7d9bb5, weave: Weave.Linen, puff: 6, lift: 0.9, shadow: 1, pitch: 1.3 });
  turn(e, cuff, 0x5f7896, { depth: 7, w: 2 });
  e.stem(S.curve(S.pts(42, 48, 43, 68, 40, 89)), C.cream, { w: 2.6 });
  e.button(34, 60, 4.6, C.cream, 2, 0.6, 0x5f7896, { shadow: 1 });
  // one, two, three
  away(26, -46, 0.5);
  away(61, -28, 0.8);
  away(48, 18, 0.28);
};

/** A shy animal. It has not touched any of them. */
const hedgehog: Recipe = (e) => {
  const oak: Rgb = 0xb27a4c;
  seat(e, 0, 38, 150, 0x4c5a3c, { h: 8, n: 3 });
  grassy(e, -88, -58, 40, C.moss);
  grassy(e, 50, 88, 42, C.moss);
  // the brush part of the hedgehog
  const w = [...S.curve(S.pts(-83, 27, -72, 14, -52, 9, 0, 8, 60, 9, 80, 14)), ...S.curve(S.pts(86, 24, 80, 36, 60, 41, 0, 42, -48, 42, -72, 38, -83, 27))];
  felt(e, w, oak, { puff: 13, lift: 1, shadow: 1 });
  e.satin(w, (x, y, r) => shade(oak, 0.1 - clamp01((y - 8) / 34) * 0.24 + (Math.sin(x * 0.05 + y * 1.4) > 0.72 ? -0.06 : 0) + (r - 0.5) * 0.05), 0.01, { w: 2.4, len: 44, gloss: 0.6, shadow: 0.15 });
  ink(e, S.curve(S.pts(-80, 30, -70, 37, -48, 41, 0, 41, 60, 40, 80, 34)), 0x6b4128, { w: 2.2, even: 0.6, shadow: 0 });
  // spines
  const cx = 7, hw = 63, prof = (x: number): number => 28 + 34 * Math.sqrt(Math.max(0, 1 - ((x - cx) / hw) ** 2));
  for (const [by, k, d, n] of [[4, 1.08, -0.09, 15], [9, 1, -0.03, 16], [14, 0.89, 0.03, 15]] as const) for (let i = 0; i < n; i++) {
    const x = cx + ((i + 0.5) / n - 0.5) * 2 * (hw - 5) + (by === 9 ? 2 : 0), h = prof(x) * k, lean = (x - cx) * 0.24 + 4 + e.rnd() * 5;
    for (let j = 0; j < 6; j++) {
      const s = (j - 2.5) * 1.1, tx = x + lean + s * 2.6 + (e.rnd() - 0.5) * 3, ty = by - h * (0.9 + e.rnd() * 0.18), mx = lerp(x + s, tx, 0.55), my = lerp(by, ty, 0.55);
      e.line(x + s * 0.7, by + 3, mx, my, shade(mix(0x6e4a30, 0x9a6d42, e.rnd()), d), { w: 2, shadow: 0.35 });
      e.line(mx, my, tx, ty, shade(mix(0xecd3a0, 0xc99a5e, e.rnd() * 0.7), d), { w: 1.8, shadow: 0.35 });
    }
  }
  // Monday, Tuesday, Wednesday
  const nights = [[-61, 66, 0.03], [-9, 73, -0.02], [44, 68, 0.03]] as const;
  for (const [x, y, a] of nights) put(e, { x, y, rot: a }, () => {
    e.satin(S.ellipse(0, 2.6, 25, 9, 0, 28), 0xb8ab9c, 0, { w: 2.2, shadow: 1 });
    e.satin(S.ellipse(0, 0, 26, 9, 0, 30), (px, py, r) => shade(0xf1eada, -px * 0.0012 - py * 0.004 + (r - 0.5) * 0.03), 0, { w: 2.2, len: 40, gloss: 0.9, shadow: 0.2 });
  });
  for (const [x, y, a] of nights) put(e, { x, y, rot: a }, () => ink(e, S.ellipse(0, 0, 24.4, 8, 0, 28), C.delft, { closed: true, w: 2, len: 9, even: 0.8, shadow: 0 }));
  // bread, and milk
  for (const [x, y, a] of nights) put(e, { x, y, rot: a }, () => {
    e.fabric(S.ellipse(0, 0, 18, 5.4, 0, 24), { color: 0xfdf8ea, weave: Weave.Silk, puff: 3, lift: 0.7, gloss: 0.8, shadow: 0 });
    ink(e, S.ellipse(0, 0, 18.6, 5.8, 0, 24), 0xa39aa8, { closed: true, w: 1.7, len: 7, even: 0.75, shadow: 0 });
    for (const [u, v, q] of [[-8, -1, 0.2], [7, -1.4, -0.3], [0, 1, 0.5]] as const) put(e, { x: u, y: v, rot: q }, () => {
      e.fabric(S.rect(-4.4, -5, 8.8, 7.4, 1.4), { color: 0xefd29a, weave: Weave.Felt, puff: 3, lift: 0.9, shadow: 1, pitch: 1.1 });
      e.line(-4, -5, 4, -5, 0xb9773c, { w: 2, shadow: 0 });
    });
  });
  // the hole to hang it up by
  e.fabric(S.ellipse(-63, 24, 6.4, 6, 0, 20), { color: 0x33222a, weave: Weave.Felt, puff: 0, shadow: 0 });
  e.satin(S.ellipse(-63, 24, 6, 5.6, 0, 20), 0x33222a, 0.4, { w: 1.9, shadow: 0, gloss: 0.3 });
  ink(e, S.ellipse(-63, 24, 6.8, 6.4, 0, 22), 0xdcab74, { closed: true, w: 2, even: 0.6, shadow: 0 });
  e.knot(-65, 22, 1.3, 0x8f7a76, { shadow: 0 });
};

/** Back on its peg. She had been, and there it was, and that was that. */
const school: Recipe = (e) => {
  const hide: Rgb = 0xa65f38, dark = shade(hide, -0.15), lit = shade(hide, 0.1), brass = metal('brass'), thread: Rgb = 0xecd3a4;
  const satin = (p: S.Shape, a: number, lx: number, ly: number, r0: number, k = 0): void => void e.satin(p, (x, y, r) => shade(hide, k + 0.12 - clamp01(Math.hypot((x - lx) * 0.7, y - ly) / r0 + (r - 0.5) * 0.12) * 0.26), a, { w: 2.8, len: 40, gloss: 0.85, shadow: 0.15 });
  // the peg
  e.satin(S.rect(-56, -89, 62, 13, 3), (_x, y, r) => shade(0x7d5a44, 0.06 - (y + 89) * 0.012 + (r - 0.5) * 0.06), 0, { w: 2.2, len: 30, shadow: 0.9 });
  put(e, { x: -15, y: 36, rot: -0.035 }, () => {
    // the long strap, up and over
    const over = S.curve(S.pts(-57, -30, -48, -62, -22, -100, -9, -115, 6, -101, 34, -62, 54, -30), 10);
    felt(e, band(over, 10), dark, { puff: 4, shadow: 1 });
    e.satinPath(over, 10, (x, _y, r) => shade(hide, (x < -9 ? 0.07 : -0.05) + (r - 0.5) * 0.05), { w: 2.2, slant: 0.05, gloss: 0.8, shadow: 0.3 });
    // the bag
    const back = S.rect(-61, -34, 122, 78, 9);
    felt(e, back, shade(hide, -0.04), { puff: 14, shadow: 1 });
    satin(S.pts(-61, 10, 61, 10, 61, 36, 53, 44, -53, 44, -61, 36), 0, -26, 14, 80, -0.05);
    turn(e, back, shade(hide, -0.2), { depth: 11, w: 2.6 });
    e.run(S.curve(S.pts(-56.6, 12, -56, 35, -50, 39.6, 0, 40, 50, 39.6, 56, 35, 56.6, 12)), thread, { w: 1.8, len: 5, gap: 3.4, shadow: 0.1 });
    // a pocket in front, for a hankie
    ink(e, S.curve(S.pts(-44, 40, -45, 22, -44, 8)), dark, { w: 2, even: 0.6, shadow: 0 });
    ink(e, S.curve(S.pts(44, 40, 45, 22, 44, 8)), dark, { w: 2, even: 0.6, shadow: 0 });
    // the flap
    const flap = [...S.curve(S.pts(-64, -36, -40, -41, 0, -43, 40, -41, 64, -36)), ...S.curve(S.pts(65, -10, 62, 8, 50, 14, 20, 17, 0, 18, -20, 17, -50, 14, -62, 8, -65, -10))];
    felt(e, flap, hide, { puff: 13, lift: 0.95, shadow: 1 });
    satin(flap, 1.571, -30, -30, 84);
    turn(e, flap, dark, { depth: 11, w: 2.6 });
    turn(e, flap, lit, { depth: 7, w: 2.4, toward: LIT, wrap: 0.5 });
    e.run(S.offset(flap, -5), thread, { w: 1.8, len: 5, gap: 3.4, closed: true, shadow: 0.1 });
    // whose
    put(e, { x: 0, y: -18, rot: 0.02 }, () => {
      e.fabric(S.rect(-36, -10.4, 72, 21, 1), { color: C.cream, weave: Weave.Felt, puff: 2, shadow: 1, pitch: 1.1 });
      hand(e, 'L. MARSH', 0, 5.4, 11, C.navy, { align: 'center', w: 2.1, shake: 0.6 });
    });
    // two straps, two buckles
    for (const x of [-46, 46]) {
      const s = S.pts(x, -40, x + 0.6, -10, x, 33);
      felt(e, band(s, 11), dark, { puff: 4, shadow: 1 });
      e.satinPath(s, 11, (_x, y, r) => shade(hide, -0.07 - (y > 14 ? 0.02 : 0) + (r - 0.5) * 0.06), { w: 2.2, slant: 0.05, gloss: 0.8, shadow: 0.3 });
      e.satinPath(S.rect(x - 9, 14, 18, 14, 2.4), 3.4, (px, _y, r) => brass(clamp01(0.42 + (px - x) / 34 + (r - 0.5) * 0.2)), { w: 1.8, closed: true, gloss: 1, shadow: 0.9 });
      e.line(x, 15, x, 27, 0xf0cf80, { w: 2.2, gloss: 1, shadow: 0.8 });
    }
  });
  // the knob, in front of the strap
  e.satin(S.ellipse(-28, -80, 8.4, 8, 0, 20), (x, y, r) => shade(0x9a7052, 0.1 - (x + y + 112) * 0.012 + (r - 0.5) * 0.05), 0.3, { w: 2, gloss: 0.9, shadow: 1 });
  // the time
  const cx = 57, cy = -51, R = 32;
  e.fabric(S.ellipse(cx, cy, R, R, 0, 40), { color: 0x6d4a38, weave: Weave.Felt, puff: 6, shadow: 1 });
  e.satinPath(S.ellipse(cx, cy, R - 3.4, R - 3.4, 0, 48), 7.4, (x, y, r) => brass(clamp01(0.42 + ((x - cx) * 0.8 + (y - cy)) / 100 + (r - 0.5) * 0.14)), { w: 2, closed: true, slant: 0, gloss: 1, shadow: 0.4 });
  e.fabric(S.ellipse(cx, cy, R - 6.8, R - 6.8, 0, 36), { color: 0xf8f0dc, weave: Weave.Felt, puff: 4, lift: 0.6, shadow: 0, pitch: 1.1 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, c = Math.sin(a), s = -Math.cos(a), l = i % 3 ? 3 : 5.6; e.line(cx + c * (R - 9), cy + s * (R - 9), cx + c * (R - 9 - l), cy + s * (R - 9 - l), C.ink, { w: i % 3 ? 1.8 : 2.6, shadow: 0 }); }
  // half past ten
  for (const [a, l, w] of [[(10.5 / 12) * Math.PI * 2, 13.4, 4.4], [Math.PI, 19.4, 3.2]] as const) e.satinPath(S.pts(cx - Math.sin(a) * 4, cy + Math.cos(a) * 4, cx + Math.sin(a) * l, cy - Math.cos(a) * l), (t) => w * (1 - t * 0.5), C.ink, { w: 1.7, slant: 1.6, shadow: 0.8 });
  e.bead(cx, cy, 3, 0xd8a24a);
};

/** The pen waited on the line for some time, and then it said the first thing that was true. */
const form: Recipe = (e) => {
  put(e, { x: -4, y: -18, rot: -0.045 }, () => {
    paper(e, 158, 128, { c: 0xf5ecd6, puff: 3, shadow: 1 });
    const fit = (t: string, w: number): number => (w / measure(FONT, t, 100)) * 100;
    // what the school wants to know
    rule(e, -70, 70, -53, 1);
    rule(e, -70, 70, 49, 1);
    letter(e, FONT, "FATHER'S", -68, -26, { size: fit("FATHER'S", 84), color: tr(C.ink, 0.04), angle: 1.571, w: 1.7, gloss: 0.4 });
    letter(e, FONT, 'OCCUPATION', -68, -2, { size: fit('OCCUPATION', 124), color: tr(C.ink, 0.04), angle: 1.571, w: 1.7, gloss: 0.4 });
    for (let x = -68; x < 70; x += 4.6) e.knot(x, 31, 1.1, 0x6c6480, { shadow: 0 });
  });
  // the pen
  put(e, { x: -84, y: 61, rot: 0.07 }, () => {
    const gold = metal('brass'), shell = ramp([[0, 0x4a2a2e], [0.4, 0x8a4630], [0.72, 0xdc9a44], [1, 0x3d2430]]);
    const pearl = (x: number, y: number, r: number): Rgb => shade(shell(clamp01(0.42 + 0.42 * Math.sin(x * 0.19 + Math.sin(y * 0.6 + x * 0.05) * 1.8) + (r - 0.5) * 0.3)), 0.09 - clamp01(0.5 + y / 20) * 0.22);
    // nib
    const nib = S.pts(0, 0.4, 9, -4.4, 24, -7, 30, -6, 30, 6, 24, 7, 9, 5);
    e.satin(nib, (_x, y, r) => gold(clamp01(0.46 + y / 15 + (r - 0.5) * 0.12)), 0, { w: 1.9, len: 22, gloss: 1, shadow: 1 });
    e.line(2, 0.3, 17, 0.2, 0x5a3d22, { w: 1.4, shadow: 0 });
    e.knot(18.6, 0.2, 2, 0x4a3222, { shadow: 0 });
    // grip, barrel, bands, cap put on the back so as not to lose it
    tube(e, S.pts(28, -6.6, 46, -8.4, 46, 8.4, 28, 6.6), rounded(0x3b3042, 1.1), { axis: 0, w: 2.1, shadow: 0.7 });
    const barrel = S.pts(46, -9.4, 116, -10.6, 116, 10.6, 46, 9.4);
    felt(e, barrel, 0x7d4230, { puff: 9, shadow: 1 });
    e.satin(barrel, pearl, 0, { w: 2.2, len: 11, gloss: 1, shadow: 0.1 });
    const cap = [...S.pts(112, -12, 162, -11), ...S.curve(S.pts(168, -8, 170.5, 0, 168, 8)), ...S.pts(162, 11, 112, 12)];
    felt(e, cap, 0x7d4230, { puff: 10, shadow: 1 });
    e.satin(cap, pearl, 0, { w: 2.2, len: 11, gloss: 1, shadow: 0.1 });
    for (const [x, w] of [[46, 3.6], [112, 3], [117.4, 5]] as const) e.satinPath(S.pts(x, -12.4, x, 12.4), w, (_x, y, r) => gold(clamp01(0.5 + y / 25 + (r - 0.5) * 0.1)), { w: 1.7, slant: 0, gloss: 1, shadow: 0.6 });
    e.satinPath(S.pts(164, -4.6, 132, -4.2), (t) => 3.4 + t * 1.6, (_x, _y, r) => gold(0.3 + (r - 0.5) * 0.2), { w: 1.7, gloss: 1, shadow: 1 });
    e.bead(131, -4.2, 3, 0xe8bf62);
    for (const [x, y, l] of [[54, -6.4, 22], [80, -6.8, 12], [98, -7, 9], [122, -7.6, 6]] as const) for (const d of [0, 1.7]) e.line(x + d, y + d, x + l - d, y + d, 0xf6dfae, { w: 1.3, shadow: 0, gloss: 1 });
  });
  put(e, { x: -4, y: -18, rot: -0.045 }, () => {
    // where it waited
    const blue: Rgb = 0x34507f;
    const blot = S.blob(S.pts(-68, 25, -64, 17, -56, 14, -48, 17, -44, 24, -46, 32, -51, 34, -54, 41, -57, 35, -64, 33), 5);
    e.satin(blot, (x, y, r) => shade(blue, -0.05 + Math.hypot(x + 56, y - 24) * 0.006 + (r - 0.5) * 0.05), 0.5, { w: 2.2, shadow: 0, gloss: 0.7 });
    for (const [x, y, r] of [[-40, 37, 1.9], [-67, 13, 1.7], [-43, 12, 1.2], [-69, 40, 1.2], [-37, 33, 1], [-70, 9, 0.9], [-62, 42, 1]] as const) e.knot(x, y, r, blue, { shadow: 0 });
    hand(e, 'touring', -35, 27, 25, blue, { w: 3, slope: 0.24, shake: 0.7, gloss: 0.6 });
  });
};

/** There was nothing to be done. So she did it, seven times, with pockets. */
const fever: Recipe = (e) => put(e, { x: -2, s: 0.965 }, () => {
  const Y = -50, T = 15;
  put(e, { x: 0, y: Y, rot: -0.04 }, () => {
    // glass
    const steel = metal('steel');
    tube(e, S.rect(-91, -7.6, 32, 15.2, 7.6), steel, { axis: 0, w: 2, shadow: 1 });
    const g = S.rect(-71, -T, 159, T * 2, T);
    e.fabric(g, { color: 0xe6e6da, weave: Weave.Silk, puff: 13, lift: 1, gloss: 1, shadow: 1, pitch: 1 });
    e.satin(g, (_x, y, r) => shade(0xeceadd, y < -9 ? 0.03 : -0.005 - clamp01((y - 1) / 16) * 0.16 + (r - 0.5) * 0.03), 0, { w: 2.9, len: 90, gloss: 1, shadow: 0.1 });
    ink(e, g, 0x75858a, { closed: true, w: 2.1, len: 17, even: 0.6, shadow: 0 });
    // ninety-nine, a hundred, and so on up; the bore runs underneath
    ['99', '100', '101', '102', '103', '104'].forEach((t, i) => hand(e, t, -57 + i * 24, 0.4, 10, C.ink, { align: 'center', w: 1.9, shake: 0.4 }));
    for (let i = 0; i < 11; i++) e.line(-57 + i * 12, i % 2 ? 3.4 : 2.4, -57 + i * 12, 5.4, C.ink, { w: i % 2 ? 1.3 : 1.9, shadow: 0 });
    e.back(S.pts(-62, 8.6, 80, 8.6), 0x9aa5a2, { w: 2, len: 16, shadow: 0 });
  });
  const cloths: readonly (readonly [Rgb, Rgb, Rgb, Print, Weave])[] = [
    [0x5b7f86, 0x5b7f86, 0xe7c98a, Print.None, Weave.Corduroy], [0xefe0c6, 0xc98079, 0x8d4a4c, Print.Gingham, Weave.Linen], [0x6a3d61, 0x6a3d61, 0xe0b04c, Print.None, Weave.Velvet], [0xe6b65c, 0xefe0c6, 0x7a4a34, Print.Stripes, Weave.Linen],
    [0x54733f, 0x54733f, 0xecd9b0, Print.None, Weave.Felt], [0xb9a3c4, 0xf3e8d2, 0x5d4070, Print.Dots, Weave.Linen], [0x4c6d99, 0xe9ddc4, 0xf0dba6, Print.Stripes, Weave.Linen],
  ];
  cloths.forEach(([c, c2, but, print, weave], i) => put(e, { x: -69 + i * 23.4, y: Y + 26 - (i - 3) * 1 + (i % 2) * 4, rot: [0.04, -0.03, 0.02, 0.05, -0.04, 0.02, -0.05][i]!, s: 1.4 }, () => {
    const lining = shade(c, -0.14);
    for (const s of [-1, 1]) e.line(s * 0.8, -9, s * 6, 3, 0xe9dcc0, { w: 1.7, shadow: 0.6 });
    e.fabric(S.pts(-7, 2, 7, 2, 6, 20, 0, 29, -6, 20), { color: lining, weave: Weave.Silk, puff: 1, shadow: 0.6 });
    const b = [...S.pts(-6, 0, -13, 4), ...S.curve(S.pts(-11, 12, -10.6, 18, -13.6, 23)), ...S.pts(-14.4, 50, -6, 57, 0, 49, 6.6, 57, 14.4, 50), ...S.curve(S.pts(13.6, 23, 10.6, 18, 11, 12)), ...S.pts(13, 4, 6, 0, 0.6, 25)];
    e.fabric(b, { color: c, color2: c2, color3: c, print, weave, scale: print === Print.Dots ? 7 : 6, puff: 7, lift: 0.95, shadow: 1, pitch: 1.4 });
    turn(e, b, shade(c, -0.12), { depth: 5, w: 1.7, wrap: 0.25 });
    ink(e, S.pts(-6, 0, 0.4, 25, 6, 0), shade(c, -0.2), { w: 1.7, even: 0.8, shadow: 0 });
    ink(e, S.pts(0.5, 25, 0.5, 49), shade(c, -0.2), { w: 1.7, even: 0.9, shadow: 0 });
    for (const s of [-1, 1]) e.line(s * 4.6, 38, s * 11, 37, but, { w: 2, shadow: 0.3 });
    for (const y of [29, 36, 43]) e.button(-2.2, y, 2.1, but, 2, 0.4, null, { shadow: 0.7 });
  }));
  // the seventh is not quite finished
  ink(e, S.curve(S.pts(78, 54, 84, 66, 72, 78, 50, 70, 34, 76, 14, 84, -4, 73), 9), 0xf0dba6, { w: 2.2, even: 0.9, len: 6, shadow: 0.7 });
  put(e, { x: -58, y: 80, rot: -0.13 }, () => needle(e, 62));
  // up it goes
  put(e, { x: 0, y: Y, rot: -0.04 }, () => {
    for (let x = -64; x < 38; x += 6) e.line(x, 8.6, Math.min(39, x + 7), 8.6, tr(C.madder, 0.05), { w: 4.6, gloss: 1, shadow: 0.3 });
  });
});

/** Arms out, please. And stop dripping. */
const snowman: Recipe = (e) => {
  const snow: Rgb = 0xf8f2e6, lee1: Rgb = 0xcdc3d4, lee2: Rgb = 0xa79dbb, tweed: Rgb = 0x7d6272, tack: Rgb = C.milk;
  seat(e, 0, 84, 120, 0x5b6a50, { h: 7, n: 3 });
  const ball = (x: number, y: number, rx: number, ry: number): void => {
    const b = S.ellipse(x, y, rx, ry, 0, 34);
    felt(e, b, snow, { puff: rx * 0.8, lift: 0.95, shadow: 1 });
    turn(e, b, lee1, { depth: rx * 0.62, w: 3 });
    turn(e, b, lee2, { depth: rx * 0.3, w: 2.7, wrap: 0.25 });
    ink(e, b, 0x8c82a4, { closed: true, w: 1.9, len: 9, even: 0.3, shadow: 0 });
  };
  // arms out
  const twig = (s: number, x0: number, y0: number, x1: number, y1: number): void => {
    e.satinPath(S.curve(S.pts(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2 - s * 2 + 1, x1, y1)), (t) => 5.6 - t * 1.6, tr(0x6b4630, 0.1), { w: 2, slant: 0.7, shadow: 0.8 });
    for (const [a, l] of [[-0.7, 13], [-0.05, 15], [0.6, 11]] as const) e.satinPath(S.pts(x1, y1, x1 + s * Math.cos(a) * l, y1 + Math.sin(a) * l), (t) => 3.6 - t * 1.4, tr(0x6b4630, 0.1), { w: 1.8, slant: 0.7, shadow: 0.6 });
  };
  twig(-1, -26, -6, -74, -17);
  twig(1, 58, -14, 74, -17);
  ball(0, 50, 43, 36);
  // the coat, so far
  const body = [...S.curve(S.pts(-12, -26, -26, -20, -31, -6, -31, 10, -38, 40, -42, 56)), ...S.curve(S.pts(-24, 62, -10, 61, -3, 57)), 0, 8, ...S.pts(6, 57), ...S.curve(S.pts(12, 61, 26, 62, 43, 55)), ...S.curve(S.pts(38, 40, 31, 10, 31, -6, 26, -20, 12, -26))];
  ball(0, 0, 31, 28);
  e.fabric(body, { color: tweed, weave: Weave.Felt, puff: 12, lift: 0.95, shadow: 1, pitch: 2 });
  hatch(e, body, (_x, _y, r) => (r < 0.36 ? shade(tweed, 0.13) : r < 0.72 ? shade(tweed, -0.1) : 0xc79a5a), 0.9, 8.6, { w: 1.8, len: 4.6 });
  turn(e, body, shade(tweed, -0.13), { depth: 11, w: 2.8 });
  // one sleeve
  const sl = band(S.curve(S.pts(24, -12, 42, -14, 64, -14)), (t) => 21 - t * 3);
  e.fabric(sl, { color: tweed, weave: Weave.Felt, puff: 10, lift: 0.95, shadow: 1, pitch: 2 });
  hatch(e, sl, (_x, _y, r) => (r < 0.36 ? shade(tweed, 0.13) : r < 0.72 ? shade(tweed, -0.1) : 0xc79a5a), 0.9, 7, { w: 1.6, len: 4.4 });
  turn(e, sl, shade(tweed, -0.13), { depth: 9, w: 2.7 });
  // lapels
  for (const s of [-1, 1]) { const l = S.pts(s * 11, -27, s * 20, -14, s * 15, -9, s * 17, -4, s * 1, 14); felt(e, l, shade(tweed, 0.05), { puff: 4, shadow: 1 }); ink(e, l, shade(tweed, -0.16), { closed: true, w: 1.8, even: 0.6, shadow: 0 }); }
  // tacking: long, white, and coming out again on Thursday
  const t2 = { w: 2.3, len: 6.4, gap: 4.6, shadow: 0.5 };
  e.run(S.curve(S.pts(-6, 54, -5, 34, -4, 16)), tack, t2);
  e.run(S.curve(S.pts(9, 54, 7, 34, 4, 16)), tack, t2);
  e.run(S.curve(S.pts(-38, 52, -24, 57, -10, 56)), tack, t2);
  e.run(S.curve(S.pts(12, 56, 26, 57, 39, 51)), tack, t2);
  e.run(S.curve(S.pts(-27, -17, -23, -6, -27, 6)), tack, t2);
  e.run(S.curve(S.pts(27, -23, 23, -12, 27, 0)), tack, t2);
  e.run(S.pts(59, -21, 59, -7), tack, { ...t2, len: 4, gap: 3 });
  // chalk
  for (const [x, y] of [[-24, 24], [22, 28]] as const) for (const s of [-1, 1]) e.line(x - 4.6, y - 4.6 * s, x + 4.6, y + 4.6 * s, C.milk, { w: 2, shadow: 0, gloss: 0.1 });
  // head
  ball(0, -42, 23, 21);
  // the tape, round his neck, where the scarf should be
  const tp = (p: S.Shape): void => {
    const q = S.curve(p, 9), b = band(q, 11, 4), n = q.length;
    e.fabric(b, { color: 0xf3d780, weave: Weave.Felt, puff: 2, lift: 0.8, shadow: 1, pitch: 1.1 });
    ink(e, b, 0x9a7434, { closed: true, w: 1.6, even: 0.5, shadow: 0 });
    S.resample(q, 4.2).forEach((v, i, l) => { if (i < 1 || i > l.length - 2) return; const h = i % 4 ? 2 : 0.4; e.line(v.x - v.ty * 5, v.y + v.tx * 5, v.x - v.ty * h, v.y + v.tx * h, C.ink, { w: i % 4 ? 1.4 : 1.9, shadow: 0 }); });
    const x = q[n - 2]!, y = q[n - 1]!;
    e.satin(S.rect(x - 6, y - 2, 12, 5), (px, _y, r) => metal('brass')(clamp01(0.5 + (px - x) / 12 + (r - 0.5) * 0.1)), 1.571, { w: 1.8, gloss: 1, shadow: 0.8 });
  };
  tp(S.pts(-19, -27, -22, -10, -18, 10, -20, 33));
  ['7', '8', '9'].forEach((t, i) => hand(e, t, [-18.4, -16, -16.6][i]!, -1 + i * 14, 9, C.ink, { align: 'center', w: 1.8, shake: 0.4 }));
  tp(S.pts(-21, -26, -8, -18, 8, -18, 19, -25, 23, -12, 19, 4, 21, 17));
  // pins, everywhere
  for (const [x, y, a, c] of [[-9, 46, 2.7, 0xd9b04a], [12, 40, 0.5, C.rose], [-33, 40, 2.3, C.duck], [36, -8, -0.9, C.milk], [33, 44, 0.9, C.lilac]] as const) put(e, { x, y, rot: a, s: 1.1 }, () => pin(e, 11, c));
  // the hat he came in
  put(e, { x: 1, y: -56, rot: 0.1 }, () => {
    const crown = S.blob(S.pts(-17, 1, -18, -14, -11, -25, 0, -28, 11, -25, 18, -14, 17, 1), 6), felt1: Rgb = 0x453a4c;
    felt(e, crown, felt1, { puff: 14, lift: 1, shadow: 1 });
    e.satin(crown, (x, y, r) => shade(felt1, 0.13 - clamp01(Math.hypot(x + 7, y + 17) / 28 + (r - 0.5) * 0.12) * 0.19), 1.571, { w: 2.3, len: 34, gloss: 0.5, shadow: 0.1 });
    e.satinPath(S.curve(S.pts(-17.6, -3, 0, 1, 17.6, -3)), 7, tr(C.duck, 0.07), { w: 1.9, slant: 0, shadow: 0.5, gloss: 0.8 });
    e.satinPath(S.curve(S.pts(-29, 1, -16, 5, 0, 6.4, 16, 5, 29, 1)), (t) => 5 + 3 * Math.sin(t * Math.PI), (x, _y, r) => shade(felt1, 0.09 - (x + 26) / 420 + (r - 0.5) * 0.05), { w: 2, slant: 0, shadow: 0.9 });
  });
  // keeping still, with some effort
  for (const [x, y] of [[-10, -45], [6, -46]] as const) e.knot(x, y, 3, 0x2c2530, { shadow: 0.6 });
  for (const [x, y] of [[-12, -31], [-7, -29], [-1.4, -28.4], [4, -29.6], [8.6, -32.4]] as const) e.knot(x, y, 1.7, 0x2c2530, { shadow: 0.5 });
  const nose = S.pts(-2, -43, -10, -40.6, -31, -37, -10, -35.4, -1, -36.4);
  e.satin(nose, (_x, y, r) => shade(0xd98240, 0.07 - (y + 43) * 0.018 + (r - 0.5) * 0.06), 1.45, { w: 2, gloss: 0.7, shadow: 1 });
};

/** Eleven feet is a long way when you are four. The voice that came out was the one for the Gas Board. */
const tins: Recipe = (e) => {
  const cocoa: Rgb = 0x8a4b36, tin = metal('tin'), brass = metal('brass'), skin: Rgb = 0xdba888, A = -0.4;
  const near = { x: -32.4, y: 38.4 }, far = { x: 52, y: -58 };
  /** A tin on its side: mouth or bottom at the left end, `l` long and `r` round. */
  const can = (l: number, r: number, open: boolean): void => {
    const q = r * 0.3, body = [...S.arc(-l / 2, 0, q, r, Math.PI * 1.5, Math.PI * 0.5, 14), ...S.arc(l / 2, 0, q, r, Math.PI * 0.5, -Math.PI * 0.5, 14)], tone = rounded(cocoa, 1.15);
    felt(e, body, cocoa, { puff: r * 0.5, lift: 0.9, shadow: 1 });
    e.satin(body, (_x, y, k) => tone(clamp01(0.5 + y / (2 * r) + (k - 0.5) * 0.06)), 0, { w: 2.5, len: 46, gloss: 0.8, shadow: 0.15 });
    const ring = (x: number, w: number): void => { const n = Math.round((r * 2.2) / 1.75); for (let i = 0; i <= n; i++) { const u = -1 + (2 * i) / n, xx = x + Math.sqrt(1 - u * u) * q; e.line(xx - w / 2, u * r, xx + w / 2, u * r, shade(brass(clamp01(0.5 + u * 0.5)), (e.rnd() - 0.5) * 0.04), { w: 2.1, gloss: 0.9, shadow: 0.4 }); } };
    ring(l / 2 - 1, 4);
    ring(l / 2 - r * 0.28, 2.2);
    if (!open) ring(-l / 2 + r * 0.34, 2.2);
    // the end you can see
    if (open) {
      e.fabric(S.ellipse(-l / 2, 0, q + 1, r + 0.6, 0, 30), { color: 0xb6b6b0, weave: Weave.Silk, puff: 3, shadow: 0.6 });
      e.satin(S.ellipse(-l / 2 - 0.4, 0, q - 1.6, r - 2.4, 0, 30), (x, y, k) => shade(0x4a3a40, 0.02 + (x + l / 2) * 0.018 - y * 0.001 + (k - 0.5) * 0.05), 1.571, { w: 2.5, len: 40, shadow: 0.1 });
      e.satinPath(S.ellipse(-l / 2, 0, q, r, 0, 36), 3.4, (_x, y, k) => tin(clamp01(0.42 + y / (2.6 * r) + (k - 0.5) * 0.15)), { w: 2.2, closed: true, gloss: 1, shadow: 0.5 });
    } else {
      e.satin(S.ellipse(-l / 2, 0, q, r, 0, 28), (_x, y, k) => tin(clamp01(0.4 + y / (2.8 * r) + (k - 0.5) * 0.1)), 1.571, { w: 2, len: 30, gloss: 1, shadow: 0.4 });
      e.satinPath(S.ellipse(-l / 2, 0, q, r, 0, 30), 2.4, (_x, y, k) => tin(clamp01(0.3 + y / (2.6 * r) + (k - 0.5) * 0.15)), { w: 1.7, closed: true, gloss: 1, shadow: 0.4 });
    }
  };
  const c = Math.cos(A), s = Math.sin(A), f0 = [far.x - 21 * c, far.y - 21 * s] as const;
  const line = S.curve(S.pts(near.x + 52.6 * c, near.y + 52.6 * s, near.x + 64 * c, near.y + 61 * s, 38, 28, 58, 46, 64, 70, 46, 83, 29, 70, 33, 44, 38, 14, 27, -18, f0[0], f0[1]), 12);
  // hers, and it says so
  put(e, { x: near.x, y: near.y, rot: A, s: 1.13 }, () => {
    can(74, 32, true);
    const fit = (t: string, w: number): number => (w / measure(FONT, t, 100)) * 100;
    for (const [x, y, l] of [[-14, -25, 16], [6, -25.4, 9], [20, -25, 7], [-10, -22.6, 9], [4, -23, 14], [-20, -22.4, 6], [22, -22.6, 5], [-6, -27.4, 12], [12, -27.6, 10], [-18, -27, 7]] as const) e.line(x, y, x + l, y - 0.2, 0xe9b795, { w: 1.7, shadow: 0, gloss: 1 });
    letter(e, FONT, 'COCOA', 7.6, 7.4, { size: fit('COCOA', 58), color: (_x, y, r) => mix(0xfaf0d8, 0xe3c48a, clamp01((y + 12) / 24 + (r - 0.5) * 0.3)), align: 'center', angle: 0, w: 1.9, gloss: 0.8 });
    ink(e, S.curve(S.pts(-17, 17, 6, 19, 29, 17)), 0xe9c67c, { w: 2.2, len: 5.6, even: 0.6, gloss: 1, shadow: 0.2 });
    ink(e, S.curve(S.pts(-17, -18, 6, -19.4, 29, -18)), 0xe9c67c, { w: 2.2, len: 5.6, even: 0.6, gloss: 1, shadow: 0.2 });
  });
  // the string, all eleven feet of it
  twine(e, line, 3, 0xf0e2c0);
  e.knot(line[0]!, line[1]!, 3.2, 0xf0e2c0, { shadow: 0.8 });
  // Nell's. The sleeve first
  const H = { x: far.x + 2, y: far.y + 1, rot: -0.08 };
  put(e, H, () => {
    const wool: Rgb = 0x5d7a55, sl = S.pts(-3, 41, 25, 38, 29, 86, -5, 90);
    const back = S.blob(S.pts(-8, 14, 16, 12, 24, 22, 24, 38, 12, 44, -2, 42, -10, 28), 5);
    e.fabric(sl, { color: wool, weave: Weave.Knit, pitch: 1.9, puff: 10, lift: 1, shadow: 1, angle: -0.2 });
    turn(e, sl, shade(wool, -0.13), { depth: 9, w: 2 });
    felt(e, back, shade(skin, -0.04), { puff: 9, shadow: 1 });
    turn(e, back, shade(skin, -0.13), { depth: 8, w: 1.9 });
    for (let i = 0; i < 9; i++) { const u = i / 8, x = lerp(-1, 25.6, u), y = lerp(41.4, 36, u); e.line(x, y - 2, x + 2.6, y + 9, shade(wool, i % 2 ? 0.11 : 0.02), { w: 3.2, shadow: 0.6 }); }
  });
  put(e, { x: far.x, y: far.y, rot: A }, () => {
    can(42, 20, false);
    e.knot(-21, 0, 3.6, 0xf0e2c0, { shadow: 0.9 });
  });
  put(e, H, () => {
    // three fingers round it, and one that has been to elocution
    const tone = (x0: number, w: number) => (x: number, _y: number, r: number): Rgb => shade(skin, 0.05 - clamp01(0.5 + (x - x0) / w) * 0.09 + (r - 0.5) * 0.04);
    const finger = (p: S.Shape, w: number, thimble = false): void => {
      const q = S.curve(p, 8), n = q.length, tx = q[n - 2]!, ty = q[n - 1]!, a = Math.atan2(ty - q[n - 3]!, tx - q[n - 4]!);
      ink(e, q.map((v, i) => v + (i & 1 ? 0 : w * 0.56)), shade(skin, -0.27), { w: 2.2, even: 0.7, shadow: 0 });
      e.satinPath(q, (t) => w * (1.02 - t * 0.12), tone((q[0]! + tx) / 2, w), { w: 1.9, slant: 0.12, shadow: 0.8 });
      if (thimble) { e.satinPath(S.pts(tx - Math.cos(a) * 9, ty - Math.sin(a) * 9, tx + Math.cos(a) * 4, ty + Math.sin(a) * 4), (t) => w * (1.22 - 0.3 * t ** 3), (x, _y, r) => metal('steel')(clamp01(0.5 + (x - tx) / 11 + (r - 0.5) * 0.08)), { w: 1.7, slant: 0.05, gloss: 1, shadow: 0.8 }); return; }
      e.satin(S.xf(S.ellipse(0, 0, w * 0.44, w * 0.42, 0, 14), { x: tx, y: ty, rot: a }), tone(tx, w), a, { w: 1.7, shadow: 0.2 });
      e.satin(S.xf(S.ellipse(0, 0, 3, 2.3, 0, 12), { x: tx + Math.cos(a) * 0.6, y: ty + Math.sin(a) * 0.6, rot: a }), 0xf3d6c2, a, { w: 1.5, gloss: 1, shadow: 0 });
    };
    finger(S.pts(-4, 25, -7, 10, -6, -5), 8);
    finger(S.pts(4, 26, 3.6, 8, 3.4, -9), 8.4, true);
    finger(S.pts(13, 26, 13.4, 10, 12.4, -6), 8);
    finger(S.pts(20, 28, 29, 18, 33, 3), 6.8);
  });
};

/** Force nine. They had asked her for a calm evening, but she had got her outdoor shoes on by then. */
const sea: Recipe = (e) => {
  const blue: Rgb = 0x5682ad, foam: Rgb = C.milk, skin: Rgb = 0xeeb79b;
  // the sheet: two fists and a head, and all of them furious
  const top = S.curve(S.pts(-90, 40, -89, 14, -85, -14, -74, -34, -57, -41, -43, -34, -40, -24, -49, -23, -52, -12, -44, 0, -30, 5, -14, 2, -4, -18, 4, -42, 17, -56, 31, -53, 38, -38, 39, -22, 47, -15, 56, -26, 57, -44, 50, -54, 58, -65, 74, -66, 86, -54, 88, -30, 85, -6, 87, 16, 90, 38), 8);
  const hem = S.curve(S.pts(90, 38, 76, 49, 60, 42, 42, 52, 24, 44, 4, 55, -16, 46, -36, 58, -56, 48, -74, 55, -90, 40), 6);
  const sheet = [...top, ...hem.slice(2, -2)];
  e.fabric(sheet, { color: blue, weave: Weave.Linen, puff: 16, lift: 1, shadow: 1, pitch: 1.5 });
  // it hangs from the three high places, and the folds run down from them
  const peaks = [[-62, -38], [20, -54], [72, -64]] as const;
  const fold = (x: number, y: number, r: number): Rgb => {
    let b = 1e9, px = 0, py = 0;
    for (const [qx, qy] of peaks) { const d = Math.abs(x - qx) + Math.max(0, qy - y) * 3; if (d < b) { b = d; px = qx; py = qy; } }
    const t = Math.atan2(x - px, y - py + 26) * 8.4 + px, v = Math.sin(t), k = 0.35 + 0.65 * smoothstep(0, 46, y - py);
    return shade(blue, k * (0.12 * Math.max(0, v) ** 1.4 - 0.14 * Math.max(0, -v) ** 1.2) + 0.05 * (1 - k) - clamp01((x + y - 40) / 190) * 0.08 + (r - 0.5) * 0.035);
  };
  e.satin(sheet, fold, 1.571, { w: 2.8, len: 26, gloss: 0.6, shadow: 0.12 });
  turn(e, sheet, shade(blue, -0.18), { depth: 9, w: 2.4, wrap: 0.3 });
  for (const p of [S.pts(-64, -26, -72, 0, -80, 28), S.pts(-58, -18, -54, 8, -58, 36), S.pts(12, -44, 3, -12, -4, 28), S.pts(26, -42, 30, -8, 26, 32), S.pts(68, -50, 60, -16, 58, 26), S.pts(78, -50, 77, -14, 79, 30), S.pts(-28, 12, -20, 24, -24, 40)]) ink(e, S.curve(p), shade(blue, -0.15), { w: 3, even: 0.2, shadow: 0 });
  // a good deep hem, as sheets have
  e.run(S.curve(S.pts(88, 31, 76, 41, 60, 34, 42, 44, 24, 36, 4, 47, -16, 38, -36, 50, -56, 40, -74, 47, -88, 34), 6), foam, { w: 2, len: 5, gap: 3.4, shadow: 0.2 });
  ink(e, hem, 0x2f4a6b, { w: 2.2, even: 0.8, shadow: 0 });
  // white horses, in knots
  for (const p of [S.pts(-86, -10, -75, -34, -57, -42, -43, -36, -38, -23, -46, -20), S.pts(4, -42, 16, -57, 31, -54, 39, -38), S.pts(48, -50, 57, -66, 74, -68, 86, -53, 86, -41)]) for (const [d, q, step, n] of [[2.4, 2.2, 5, 0.05], [-2.2, 2.8, 5.8, -0.05], [0.4, 3.2, 6.4, 0]] as const) S.resample(S.curve(p, 9), step).forEach((v) => { const o = d + (e.rnd() - 0.5) * 2.6; e.knot(v.x + v.ty * o + (e.rnd() - 0.5) * 2, v.y - v.tx * o, q * (0.8 + e.rnd() * 0.5), shade(foam, n - e.rnd() * 0.03), { shadow: 0.55, gloss: 0.2 }); });
  // HMS Two Pieces of Hardboard
  put(e, { x: -16, y: 1, rot: 0.34 }, () => {
    e.satinPath(S.pts(-1, -16, 0, -66), 3.6, tr(0x8a5a3a, 0.08), { w: 1.9, shadow: 0.7 });
    e.satinPath(S.pts(19, -14, 20, -46), 3, tr(0x8a5a3a, 0.08), { w: 1.8, shadow: 0.7 });
    for (const [x, y, w, h] of [[-1, -61, 30, 19], [-1, -40, 36, 20], [20, -44, 19, 22]] as const) {
      const p = [...S.curve(S.pts(x - w / 2, y, x, y + 2, x + w / 2, y)), ...S.curve(S.pts(x + w / 2 + 1, y + h, x, y + h + 5, x - w / 2 - 1, y + h))];
      felt(e, p, C.cream, { puff: 7, lift: 1, shadow: 1 });
      e.satin(p, (px, _py, r) => shade(C.cream, 0.02 - clamp01((px - x + w / 2) / w) * 0.13 + (r - 0.5) * 0.04), 1.571, { w: 2.3, shadow: 0.1 });
    }
    e.satin(S.pts(0, -67, 17, -72, 12, -67.6, 18, -63, 0, -61.6), C.madder, 0, { w: 1.8, shadow: 0.7 });
    const hull = [...S.pts(-34, -22, -25, -20, -16, -14, 22, -14, 30, -21, 35, -20), ...S.curve(S.pts(30, -4, 20, 3, 0, 4, -20, 2, -30, -8, -34, -22))];
    felt(e, hull, 0x8d5133, { puff: 7, shadow: 1 });
    e.satin(hull, (px, py, r) => shade(0x9a5b38, 0.07 - (py + 20) * 0.008 + (Math.floor((py + 24) / 5) % 2 ? -0.05 : 0) - px * 0.0008 + (r - 0.5) * 0.04), 0.02, { w: 2.1, len: 26, shadow: 0.1 });
    ink(e, S.pts(-34, -22, -25, -20, -16, -14, 22, -14, 30, -21, 35, -20), 0xe0b04c, { w: 2.4, even: 0.9, gloss: 1, shadow: 0.4 });
    for (const x of [-10, 2, 14]) e.knot(x, -6, 2.3, 0x3b2a2c, { shadow: 0 });
  });
  // the weather
  for (const [x0, y0, x1, y1] of [[10, 53, 11, 76], [50, 48.6, 62, 66]] as const) e.satinPath(S.pts(x0, y0, x1, y1), 11, (x, y, r) => (Math.hypot(x - x1, y - y1) < 15 ? shade(C.cream, -0.02 + (r - 0.5) * 0.07) : shade(skin, (r - 0.5) * 0.05 - (y < y0 + 3 ? 0.1 : 0))), { w: 2.1, slant: 0.05, shadow: 0.9 });
  for (const [x, y, a] of [[12, 72.6, 0.04], [61, 63.6, -0.6]] as const) put(e, { x, y, rot: a }, () => {
    const b = S.blob(S.pts(-10, -1, -5, 1.4, 4, 1, 9, 0, 18, 3, 26, 8, 25, 14, 6, 15.4, -10, 14, -12, 6), 5);
    felt(e, b, C.conker, { puff: 8, shadow: 1 });
    e.satin(b, (px, py, r) => shade(C.conker, 0.13 - clamp01(Math.hypot(px - 4, py - 3) / 26 + (r - 0.5) * 0.1) * 0.24), 1.3, { w: 2, len: 22, gloss: 0.85, shadow: 0.1 });
    e.satinPath(S.curve(S.pts(-10, 14.4, 8, 16, 25, 14.4)), 3.8, 0xdcc697, { w: 1.7, shadow: 0.5 });
    e.satinPath(S.curve(S.pts(-8, 2, 0, -2.6, 9, 1)), 4.8, shade(C.conker, 0.09), { w: 1.7, shadow: 0.8 });
    e.button(-5, 5.4, 3.2, C.cream, 2, 0.4, null, { shadow: 0.8 });
  });
  // tucked in under the hem
  for (const p of [S.pts(1, 55, 5, 54.6, 12, 51.6, 19, 47), S.pts(41, 52, 47, 50, 54, 46, 60, 43)]) { ink(e, S.curve(p), shade(blue, -0.1), { w: 3.6, even: 0.9, shadow: 0.9 }); ink(e, S.curve(p.map((v, k) => v + (k & 1 ? 1.6 : 0))), 0x2f4a6b, { w: 2, even: 0.9, shadow: 0.3 }); }
};

/** Not one of them the same length. The pliers have been at it since breakfast. */
const whipstitch: Recipe = (e) => {
  const red: Rgb = 0xd2332e, wool: Rgb = 0x5f8892, calico: Rgb = 0xecdcb8;
  // two bits of cloth that would have come apart by now, in other hands
  const lower = S.blob(S.pts(-82, 6, -50, 9, 0, 5, 44, 9, 78, 4, 82, 30, 79, 60, 40, 64, 0, 60, -44, 65, -80, 60, -84, 34), 4);
  e.fabric(lower, { color: calico, weave: Weave.Linen, print: Print.Florets, color2: 0xc9857a, color3: 0x7f9a5c, scale: 17, puff: 7, lift: 0.8, shadow: 1, pitch: 1.6, fray: 2 });
  turn(e, lower, 0xbfa57c, { depth: 9, w: 2.2 });
  const upper = S.blob(S.pts(-80, -36, -44, -40, 0, -36, 40, -41, 80, -36, 83, -10, 79, 14, 42, 18, 2, 13, -42, 18, -81, 13, -84, -12), 4);
  e.fabric(upper, { color: wool, weave: Weave.Felt, puff: 8, lift: 0.9, shadow: 1, pitch: 2, fray: 1.4 });
  turn(e, upper, shade(wool, -0.13), { depth: 11, w: 2.4 });
  turn(e, upper, shade(wool, 0.09), { depth: 7, w: 2.1, toward: LIT, wrap: 0.35 });
  ink(e, S.curve(S.pts(-81, 13, -42, 17.4, 2, 12.6, 42, 17.4, 79, 13.6)), shade(wool, -0.22), { w: 2.6, even: 0.8, shadow: 0 });
  // over the edge, through, and over again
  const st = [[-80, 24, -68, -1], [-72, 33, -60, 3], [-64, 25, -45, -10], [-57, 37, -47, 4], [-48, 24, -33, -4], [-40, 36, -24, -13], [-29, 27, -22, 3], [-23, 42, -7, -3], [-13, 24, 3, 1], [-3, 36, 9, -12], [6, 25, 14, 2], [9, 40, 29, -6], [22, 26, 34, 4], [31, 38, 41, -13], [42, 25, 52, 1], [48, 41, 66, -4], [61, 27, 73, -1]] as const;
  st.forEach(([x0, y0, x1, y1]) => {
    const l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l, bow = (e.rnd() - 0.5) * 6;
    // where it goes in, and where it comes out
    e.knot(x1 + dx * 1.3, y1 + dy * 1.3, 1.9, shade(wool, -0.26), { shadow: 0, gloss: 0.1 });
    e.knot(x0 - dx * 1.3, y0 - dy * 1.3, 1.9, 0x8f7550, { shadow: 0, gloss: 0.1 });
    e.line(x0 + 2.2, y0 + 1, x1 + 2.5, y1 + 2, 0x5b3a45, { w: 2.8, shadow: 0, gloss: 0.1 });
    ink(e, S.curve(S.pts(x0, y0, (x0 + x1) / 2 - dy * bow, (y0 + y1) / 2 + dx * bow, x1, y1), 6), (_x, _y, r) => shade(red, 0.02 + (r - 0.5) * 0.05), { w: 4.3, even: 0.74, len: 8.4, shadow: 0.36, gloss: 0.65 });
  });
  for (const w of [S.pts(-80, 24, -88, 34, -80, 43, -87, 51), S.pts(-80, 24, -82, 37, -73, 44, -76, 54)]) ink(e, S.curve(w), red, { w: 3, even: 0.8, len: 8, shadow: 0.8 });
  // and she has not finished
  ink(e, S.curve(S.pts(73, -1, 80, -11, 86, -34, 80, -54, 62, -58, 54, -47, 62, -39, 74, -47, 78, -65, 66, -77, 52, -75), 10), shade(red, 0.02), { w: 3.9, even: 1, len: 8, shadow: 0.9 });
  put(e, { x: -62, y: -63, rot: -0.1, s: 1.3 }, () => needle(e, 96));
  // the pliers, which have met their match
  put(e, { x: -23, y: 10, rot: 0.44 }, () => {
    const steel = metal('steel'), grip: Rgb = 0xd99b3d;
    for (const m of [1, -1]) {
      e.satinPath(S.curve(S.pts(m * 4, 24, m * 11, 36, m * 15, 50, m * 14, 66, m * 9, 80), 9), (t) => 9.4 + Math.sin(t * 3.1) * 1.6 - t, (x, y, r) => (y < 38 ? steel(clamp01(0.4 + x / 40 + (r - 0.5) * 0.15)) : shade(grip, 0.07 - clamp01((x + 20) / 40) * 0.15 - (Math.floor(y / 5) % 2 && y > 48 && y < 70 ? 0.06 : 0) + (r - 0.5) * 0.04)), { w: 2.8, slant: 0.05, gloss: 0.9, shadow: 0.9 });
      e.satin(S.ellipse(m * 8.6, 80.4, 5, 3.6, m * 0.3, 14), shade(grip, -0.1), 0.2, { w: 1.9, shadow: 0.5 });
      ink(e, S.curve(S.pts(m * 9 + 4.4, 34, m * 15 + 5, 50, m * 14 + 4.6, 66, m * 9 + 3.6, 80)), shade(grip, -0.27), { w: 1.9, len: 10, even: 0.4, shadow: 0 });
    }
    for (const m of [-1, 1]) {
      const j = S.pts(m * 0.7, -3, m * 6, -2, m * 9.4, 12, m * 12, 20, m * 10, 29, m * 3, 33, 0, 30, m * 0.7, 14);
      e.fabric(j, { color: 0x9aa5b2, weave: Weave.Silk, puff: 4, lift: 1, gloss: 1, shadow: 1 });
      e.satin(j, (x, y, r) => steel(clamp01((m < 0 ? 0.24 : 0.6) + (x * m) / 70 + y / 300 + (r - 0.5) * 0.12)), 1.571, { w: 2.3, len: 34, gloss: 1, shadow: 0.2 });
      ink(e, j, 0x4d5666, { closed: true, w: 1.7, len: 9, even: 0.5, shadow: 0 });
    }
    for (let i = 0; i < 5; i++) for (const m of [-1, 1]) e.line(m * 0.9, -1 + i * 3.1, m * 4.4, -1.6 + i * 3.1, 0x4d5666, { w: 1.4, shadow: 0 });
    e.bead(0, 23, 5.6, 0xc3cad2, { shadow: 1 });
    e.line(-2.8, 21.4, 2.8, 24.6, 0x4d5666, { w: 1.8, shadow: 0 });
  });
};

/** She stopped for her tea. There is a good deal of linen left, and Nell paid to have it all put under glass. */
const sampler: Recipe = (e) => put(e, { x: 0, y: 0, rot: 0.03 }, () => {
  const W = 77, H = 85, B = 14, k = 4.1, t = 3.85, oak: Rgb = 0x8a4f32, blue: Rgb = 0x3a4d78;
  // the frame: four lengths, mitred
  e.fabric(S.rect(-W, -H, W * 2, H * 2, 1.5), { color: oak, weave: Weave.Felt, puff: 5, shadow: 1 });
  const side = (a: readonly [number, number, number, number], u: number, c: number): void => {
    const [x0, y0, x1, y1] = a, dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
    e.satin(S.pts(x0, y0, x1, y1, x1 - dx * B - dy * B, y1 - dy * B + dx * B, x0 + dx * B - dy * B, y0 + dy * B + dx * B), (x, y, r) => {
      const d = Math.min(W - Math.abs(x), H - Math.abs(y)) / B;
      return shade(oak, c + (d < 0.22 ? 0.05 : d < 0.34 ? -0.12 : 0.09 - Math.abs(d - 0.6) * 0.3) + (r - 0.5) * 0.06);
    }, u, { w: 2.3, len: 40, gloss: 0.85, shadow: 0.2 });
  };
  side([-W, -H, W, -H], 0, 0.05);
  side([W, -H, W, H], 1.571, -0.05);
  side([W, H, -W, H], 0, -0.06);
  side([-W, H, -W, -H], 1.571, 0.03);
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) e.line(x * W, y * H, x * (W - B), y * (H - B), shade(oak, -0.2), { w: 1.6, shadow: 0 });
  // linen, and the gilt slip round it
  e.fabric(S.rect(-W + B, -H + B, (W - B) * 2, (H - B) * 2), { color: 0xf3e9d2, weave: Weave.Linen, puff: 3, lift: 0.5, shadow: 0, pitch: 2 });
  e.back(S.rect(-W + B, -H + B, (W - B) * 2, (H - B) * 2), 0xe0b04c, { w: 2.6, len: 10.9, closed: true, gloss: 1, shadow: 0.5 });
  const G: Record<string, string[]> = {
    H: ['X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'], O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'], M: ['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    E: ['XXXXX', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'], S: ['.XXXX', 'X....', '.XXX.', '....X', '....X', 'XXXX.'], W: ['X...X', 'X...X', 'X...X', 'X.X.X', 'XX.XX', 'X...X'], T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..'],
  };
  const word = (w: string, x: number, y: number, c: Rgb): void => [...w].forEach((ch, i) => void e.cross(G[ch]!, x + i * 6 * t, y, t, { X: tr(c, 0.07) }, { w: t * 0.46, shadow: 0.35 }));
  // the house, and a tree, which were easy
  const gy = 37;
  e.cross(['.....B.....', '....RRR.B..', '...RRRRRB..', '..RRRRRRR..', '..CWCCCWC..', '..CCCDCCC..', '..CWCDCWC..'], -5.5 * k, gy, k, { R: tr(0xa8543f, 0.07), B: tr(0x7d4030), C: tr(0xd9b679, 0.06), W: tr(blue, 0.06), D: tr(C.duck) }, { w: k * 0.46, shadow: 0.3 });
  for (const s of [-1, 1]) e.cross(['..G..', '.GGG.', 'GGGGG', '.GGG.', '..T..'], s * 43 - 2.5 * k, gy + 2 * k, k, { G: tr(0x5f8048, 0.09), T: tr(0x7d4a2e) }, { w: k * 0.46, shadow: 0.3 });
  // and then the words
  const x0 = -11.5 * t;
  word('HOME', x0, -62, blue);
  word('SWEET', -14.5 * t, -31, blue);
  word('HO', x0, 0, blue);
  e.cross(['g.gg.g.ggg.gg.ggg.g.gg.ggg.g'], -14.5 * k, gy + 7 * k, k, { g: tr(0x86a65a, 0.08) }, { w: k * 0.46, shadow: 0.2 });
  for (const [i, j, c] of [[-13, 5, C.rose], [-6.6, 6, C.honey], [6.2, 6, C.rose], [13.4, 5, C.honey]] as const) e.cross(['x'], i * k, gy + j * k, k, { x: tr(c, 0.05) }, { w: k * 0.46, shadow: 0.3 });
  // called away. It is all under the glass, the needle too
  put(e, { x: 8, y: 25, rot: -0.42 }, () => needle(e, 47));
  const eye = [8 + Math.cos(-0.42) * 39.4, 25 + Math.sin(-0.42) * 39.4] as const;
  ink(e, S.curve(S.pts(x0 + 10.7 * t, 5.4 * t, x0 + 12.6 * t, 6.6 * t, x0 + 13.6 * t, 3.6 * t, 14, -1.6, 27, 1, 36, 12, 48, 18, 53, 8, eye[0], eye[1]), 9), blue, { w: 2.1, even: 0.8, len: 5, shadow: 0.7 });
});

export const GARDEN_B: Record<string, Recipe> = {
  'garden.strawberry': strawberry, 'garden.scarecrow': scarecrow, 'garden.potato': potato, 'garden.carrot': carrot, 'garden.sunflower': sunflower,
  'garden.dandelion': dandelion, 'garden.hedgehog': hedgehog, 'garden.school': school, 'garden.form': form, 'garden.fever': fever,
  'garden.snowman': snowman, 'garden.tins': tins, 'garden.sea': sea, 'garden.whipstitch': whipstitch, 'garden.sampler': sampler,
};
