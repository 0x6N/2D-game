import type { Recipe } from '../../gfx/atlas.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { clamp01, lerp, pointInPolygon } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { letter, measure } from '../lettering.ts';
import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { C, LIT, band, felt, fingers, foliage, glass, hand, hatch, ink, metal, needle, paper, peg, plate, put, rounded, seat, tube, turn, wood } from './kit.ts';

/** One thread, with a tremble in it. */
const tr = (c: Rgb, k = 0.05) => (_x: number, _y: number, r: number): Rgb => shade(c, (r - 0.5) * k);
/** One printed rule across a form. */
const ruled2 = (e: Emb, x0: number, x1: number, y: number, w: number): void => void e.back(S.pts(x0, y, x1, y + 0.4), 0x9b93a8, { w: w * 1.6, len: 8, shadow: 0, gloss: 0.2 });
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
  const X = -16, Y = 50, red = ramp([[0, 0xe29a7c], [0.2, 0xcf6650], [0.5, 0xb14a40], [0.8, 0x8a353a], [1, 0x6b2b3a]]);
  seat(e, X + 2, Y + 19, 146, 0x565843, { h: 9, n: 3 });
  put(e, { x: X, y: Y, rot: -0.02 }, () => plate(e, 73, 27));
  e.satin(S.ellipse(X + 9, Y + 3, 43, 12, 0, 28), (_x, _y, r) => shade(0xb7a9a0, (r - 0.5) * 0.05), 0, { w: 2, shadow: 0 });
  put(e, { x: X + 1, y: Y - 48, rot: 0.24 }, () => {
    const b = S.blob(S.pts(0, -41, 21, -46, 41, -35, 47, -11, 37, 18, 19, 43, 3, 53, -13, 44, -34, 19, -46, -9, -42, -34, -22, -46), 6);
    felt(e, b, 0xb14a40, { puff: 24, lift: 1, shadow: 1 });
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

/** One went in. Somebody has been at it in the night. */
const potato: Recipe = (e) => {
  const hx = -22, hy = -12, skin: Rgb = 0xd2a469, earth: Rgb = 0x6a4835;
  // the haulm, rather pleased with itself
  const twig = (p: S.Shape, ls: readonly (readonly [number, number, number, number])[], c: Rgb): void => {
    const q = S.resample(S.curve(p, 10), 1), at = (u: number): (typeof q)[number] => q[Math.min(q.length - 1, Math.round(u * (q.length - 1)))]!;
    e.satinPath(S.curve(p, 10), (t) => 5 - t * 2.4, tr(0x6f8d49, 0.08), { w: 1.9, slant: 0.2, shadow: 0.7 });
    for (const [u, sd, l, w] of ls) { const v = at(u), a = Math.atan2(v.ty, v.tx); foliage(e, v.x, v.y, l, w, a + sd * 1, { c: shade(c, (e.rnd() - 0.5) * 0.06), curl: sd * -0.3, w: 2.1, belly: 0.46 }); }
  };
  twig(S.pts(hx - 3, hy, -44, -34, -72, -46), [[0.55, -1, 24, 17], [0.62, 1, 22, 16], [1, 0, 25, 19]], 0x587a43);
  twig(S.pts(hx + 4, hy, 0, -32, 16, -58), [[0.5, 1, 22, 16], [0.66, -1, 22, 16], [1, 0.2, 25, 18]], 0x587a43);
  twig(S.pts(hx, hy, -26, -40, -30, -62), [[0.4, -1, 24, 17], [0.52, 1, 24, 17], [0.86, -1, 21, 15], [1, 0.4, 24, 17]], 0x769a50);
  for (const [x, y, r] of [[-9, -76, 8], [2, -83, 6.6]] as const) { e.flower(x, y, r, 0xe9dcea, C.honey, 5, { w: 2, shadow: 0.6 }); }
  // what is on the other end
  const spuds = [[-54, 16, 20, 14, 0.4], [18, 14, 19, 14, -0.3], [54, 26, 19, 15, 0.5], [-20, 20, 20, 15, 0], [-66, 46, 19, 15, -0.5], [38, 50, 23, 16, -0.15], [-34, 48, 21, 15, 0.25], [70, 58, 15, 12, 0.7], [-56, 74, 17, 12, 0.1], [54, 78, 17, 11, 0.1], [0, 62, 31, 23, -0.12]] as const;
  for (const [x, y] of spuds) ink(e, S.curve(S.pts(hx, hy + 2, lerp(hx, x, 0.4) + (y - 40) * 0.1, lerp(hy, y, 0.5), x, y)), 0xe6d2a4, { w: 2.4, even: 0.8 });
  for (const [x, y, rx, ry, a] of spuds) put(e, { x, y, rot: a }, () => {
    const p: S.Shape = [];
    for (let i = 0; i < 12; i++) { const g = (i / 12) * Math.PI * 2, k = 0.93 + 0.13 * Math.sin(g * 2 + x) * Math.cos(g + y); p.push(Math.cos(g) * rx * k, Math.sin(g) * ry * k); }
    const b = S.blob(p, 4), c = shade(skin, ((x * 7 + y * 3) % 10) * 0.004 - 0.02);
    felt(e, b, c, { puff: Math.min(rx, ry) * 0.95, lift: 1, shadow: 1 });
    turn(e, b, shade(c, -0.12), { depth: ry * 0.7, w: 2.2 });
    turn(e, b, shade(c, -0.2), { depth: ry * 0.32, w: 2, wrap: 0.35 });
    turn(e, b, shade(c, 0.09), { depth: ry * 0.42, w: 2.1, toward: LIT, wrap: 0.35 });
    // eyes, and earth
    for (const [u, v] of rx > 25 ? [[-0.45, -0.3], [0.2, -0.45], [0.5, 0.2], [-0.12, 0.28], [-0.62, 0.3]] as const : [[-0.35, -0.2], [0.35, 0.1]] as const) { const X = u * rx, Y = v * ry, s = rx > 25 ? 1.2 : 0.9; ink(e, S.curve(S.pts(X - 3.4 * s, Y - 0.4, X, Y + 1.9 * s, X + 3.4 * s, Y - 0.4)), 0x8a5a3c, { w: 2 * s, even: 0.5, len: 4, shadow: 0 }); e.line(X - 1.6 * s, Y - 1.9 * s, X + 1.8 * s, Y - 1.9 * s, shade(c, 0.12), { w: 1.5, shadow: 0 }); }
    for (let i = 0; i < rx * 0.3; i++) { const g = e.rnd() * 6.28, k = 0.3 + e.rnd() * 0.5, X = Math.cos(g) * rx * k, Y = Math.sin(g) * ry * k; e.line(X, Y, X + 1.6 + e.rnd() * 3, Y + e.rnd() - 0.5, earth, { w: 1.7, shadow: 0, gloss: 0.1 }); }
  });
  // the evidence
  put(e, { x: 58, y: -36, rot: 0.08 }, () => {
    wood(e, S.pts(-4, 14, 4, 14, 3.4, 44, 0, 51, -3.4, 44), 0xd8b283, { grain: 1.571, gap: 3 });
    paper(e, 66, 48, { c: C.cream, shadow: 1 });
    e.satinPath(S.pts(-28, -20.4, 28, -20.4), 3.2, tr(0xd8b283, 0.08), { w: 1.8, shadow: 0.3 });
    hand(e, 'POTATO', 0, 17.4, 13, C.ink, { align: 'center', w: 2.3, shake: 2.6 });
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
  // leaves enough for a dozen
  const frond = (x0: number, x1: number, y1: number, x2: number, y2: number, c: Rgb, w: number): void => {
    const p = S.curve(S.pts(X + x0, top + 2, lerp(X + x0, x1, 0.45), lerp(top, y1, 0.55), x1, y1, x2, y2), 10), q = S.resample(p, 5.2), n = q.length;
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
  // the carrot
  const root = S.xf(S.blob(S.pts(-17, -7, -9, -13, 0, -11, 9, -13, 18, -7, 20, 4, 15, 21, 11, 36, 8, 51, 3, 64, 0, 69, -3, 62, -5, 48, -10, 34, -15, 18, -20, 4), 6), { x: X, y: top + 1 }), tone = ramp([[0, 0xe08e45], [0.26, 0xefb06a], [0.5, 0xdb7f3c], [0.78, 0xbd5f34], [1, 0x9a4a30]]);
  felt(e, root, 0xd97a3b, { puff: 15, lift: 1, shadow: 1 });
  e.satin(root, (x, y, r) => tone(clamp01(0.48 + (x - X - 1) / (42 * (1.02 - (y - top) / 86)) + (r - 0.5) * 0.12)), 0.1, { w: 2.3, len: 13, gloss: 0.6, shadow: 0.12 });
  for (const [y, a, b] of [[-1, 5, 19], [10, -17, -1], [18, 6, 15], [27, -12, -3], [33, 1, 10], [43, -7, 2], [51, 0, 5]] as const) ink(e, S.curve(S.pts(X + a, top + y, X + (a + b) / 2, top + y + 2.2, X + b, top + y + 0.6)), 0xa2502f, { w: 2, even: 0.4, shadow: 0 });
  for (const p of [S.pts(X + 1, top + 67, X + 4, top + 73, X + 1, top + 80), S.pts(X + 13, top + 28, X + 19, top + 31, X + 22, top + 36), S.pts(X - 12, top + 26, X - 18, top + 31, X - 20, top + 37)]) ink(e, S.curve(p), 0xd98a4e, { w: 1.7, even: 0.5 });
  for (const [x, y, r] of [[-11, 74, 2.4], [16, 72, 2], [-22, 66, 1.8], [9, 82, 1.6], [24, 63, 1.5]] as const) e.knot(X + x, y - 4, r, shade(soil, 0.05));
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
  const stalk = S.curve(S.pts(-46, 89, -50, 46, -52, 6, -46, -26, -26, -34), 12);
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
  put(e, { x: 56, y: 87, s: 1.12 }, () => {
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
  const X = -20, Y = -30, R = 50, fluff: Rgb = 0xfbf5e6, grey: Rgb = 0x8f8f8a, skin: Rgb = 0xeeb79b;
  // the round of it, what is left
  const half: S.Shape = [...S.arc(X, Y, R + 5, R + 5, Math.PI * 0.42, Math.PI * 1.42, 26), X, Y];
  e.fill(half, (x, y, r) => shade(0xd9d6c6, -0.1 * clamp01(0.5 + (y - Y) / 90) + (r - 0.5) * 0.05), 0.9, { w: 1.5, len: 20, spacing: 2.9, shadow: 0, gloss: 0.3, jitter: 0.6 });
  /** One seed: where the stalk starts, which way it goes, how far, and how big a parachute. */
  const seed = (x: number, y: number, a: number, l: number, q: number, w: number, hero = false): void => {
    const c = Math.cos(a), s = Math.sin(a), tx = x + c * l, ty = y + s * l;
    if (hero) e.line(x + 1, y + 1.2, tx + 1, ty + 1.2, 0x5f6b4c, { w: w * 1.1, shadow: 0 });
    e.line(x, y, tx, ty, hero ? 0xe9dcc0 : shade(fluff, -0.1), { w, shadow: 0.3 });
    const n = hero ? 11 : 8;
    for (let i = 0; i < n; i++) {
      const g = a + ((i + 0.5) / n - 0.5) * (hero ? 3.5 : 4.4), m = q * (0.84 + 0.3 * e.rnd());
      e.line(tx, ty, tx + Math.cos(g) * m, ty + Math.sin(g) * m, shade(fluff, (e.rnd() - 0.7) * 0.07), { w: w * 0.98, shadow: 0.35, gloss: 0.7 });
    }
    e.line(x - c * (hero ? 7 : 1), y - s * (hero ? 7 : 1), x + c * (hero ? 2 : 6), y + s * (hero ? 2 : 6), 0x7a5236, { w: w * 1.9, shadow: 0.4 });
  };
  for (const [r, n, q] of [[44, 14, 12], [31, 10, 11], [18, 6, 10]] as const) for (let i = 0; i < n; i++) {
    const a = lerp(Math.PI * 0.46, Math.PI * 1.4, n > 1 ? i / (n - 1) : 0) + (e.rnd() - 0.5) * 0.1;
    seed(X + Math.cos(a) * 8, Y + Math.sin(a) * 8, a, r - 8, q, 1.7);
  }
  // sleeve
  const sl = S.blob(S.pts(28, 50, 50, 50, 90, 58, 92, 90, 60, 91, 26, 82), 4), stripe = S.pts(26, 50, 60, 51, 91, 57, 91, 91, 58, 91, 25, 83);
  void sl;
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
  seed(26, -52, -0.72, 13, 12.5, 2.1, true);
  seed(58, -34, -0.36, 13, 12.5, 2.1, true);
  seed(44, 4, -0.9, 13, 12.5, 2.1, true);
};

/** A shy animal. It has not touched any of them. */
const hedgehog: Recipe = (e) => {
  const oak: Rgb = 0xb27a4c;
  seat(e, 0, 38, 150, 0x4c5a3c, { h: 8, n: 3 });
  grassy(e, -88, -58, 40, C.moss);
  grassy(e, 50, 88, 42, C.moss);
  // spines
  const cx = 14, hw = 66, prof = (x: number): number => 28 + 34 * Math.sqrt(Math.max(0, 1 - ((x - cx) / hw) ** 2));
  for (const [by, k, d, n] of [[2, 1.06, -0.09, 15], [7, 0.98, -0.03, 16], [12, 0.86, 0.03, 15]] as const) for (let i = 0; i < n; i++) {
    const x = cx + ((i + 0.5) / n - 0.5) * 2 * (hw - 5) + (by === 7 ? 2 : 0), h = prof(x) * k, lean = (x - cx) * 0.28 + 6;
    for (let j = 0; j < 6; j++) {
      const s = (j - 2.5) * 1.1, tx = x + lean + s * 2.6 + (e.rnd() - 0.5) * 3, ty = by - h * (0.9 + e.rnd() * 0.18), mx = lerp(x + s, tx, 0.55), my = lerp(by, ty, 0.55);
      e.line(x + s * 0.7, by + 3, mx, my, shade(mix(0x6e4a30, 0x9a6d42, e.rnd()), d), { w: 2, shadow: 0.35 });
      e.line(mx, my, tx, ty, shade(mix(0xecd3a0, 0xc99a5e, e.rnd() * 0.7), d), { w: 1.8, shadow: 0.35 });
    }
  }
  // the brush part of the hedgehog
  const w = [...S.curve(S.pts(-83, 27, -72, 14, -52, 9, 0, 8, 60, 9, 80, 14)), ...S.curve(S.pts(86, 24, 80, 36, 60, 41, 0, 42, -48, 42, -72, 38, -83, 27))];
  felt(e, w, oak, { puff: 13, lift: 1, shadow: 1 });
  e.satin(w, (x, y, r) => shade(oak, 0.1 - clamp01((y - 8) / 34) * 0.24 + (Math.sin(x * 0.05 + y * 1.4) > 0.72 ? -0.06 : 0) + (r - 0.5) * 0.05), 0.01, { w: 2.4, len: 44, gloss: 0.6, shadow: 0.15 });
  ink(e, S.curve(S.pts(-68, 14, -50, 11, 0, 10.4, 60, 11.4, 76, 15)), 0x6b4128, { w: 2.6, even: 0.7, shadow: 0 });
  ink(e, S.curve(S.pts(-80, 30, -70, 37, -48, 41, 0, 41, 60, 40, 80, 34)), 0x6b4128, { w: 2.2, even: 0.6, shadow: 0 });
  // Monday, Tuesday, Wednesday
  for (const [x, y, a] of [[-61, 66, 0.03], [-9, 73, -0.02], [44, 68, 0.03]] as const) put(e, { x, y, rot: a }, () => {
    e.satin(S.ellipse(0, 2.6, 25, 9, 0, 28), 0xb8ab9c, 0, { w: 2.2, shadow: 1 });
    e.satin(S.ellipse(0, 0, 26, 9, 0, 30), (px, py, r) => shade(0xf1eada, -px * 0.0012 - py * 0.004 + (r - 0.5) * 0.03), 0, { w: 2.2, len: 40, gloss: 0.9, shadow: 0.2 });
    ink(e, S.ellipse(0, 0, 24.4, 8, 0, 28), C.delft, { closed: true, w: 1.9, even: 0.8, shadow: 0 });
    e.fabric(S.ellipse(0, 0, 18, 5.4, 0, 24), { color: 0xfdf6e4, weave: Weave.Silk, puff: 3, lift: 0.7, gloss: 0.8, shadow: 0 });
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
      e.fabric(S.rect(-28, -9.6, 56, 19.2, 1), { color: C.cream, weave: Weave.Felt, puff: 2, shadow: 1, pitch: 1.1 });
      hand(e, 'L. Marsh', 0, 5.4, 12.6, C.navy, { align: 'center', w: 2, shake: 0.6 });
    });
    // two straps, two buckles
    for (const x of [-37, 37]) {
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
    const print = C.ink, fit = (t: string, w: number): number => (w / measure(FONT, t, 100)) * 100;
    // what the school wants to know
    ruled2(e, -70, 70, -53, 1);
    letter(e, FONT, "FATHER'S", -68, -26, { size: fit("FATHER'S", 84), color: tr(print, 0.04), angle: 1.571, w: 1.7, gloss: 0.4 });
    letter(e, FONT, 'OCCUPATION', -68, -2, { size: fit('OCCUPATION', 124), color: tr(print, 0.04), angle: 1.571, w: 1.7, gloss: 0.4 });
    for (let x = -68; x < 70; x += 4.6) e.knot(x, 31, 1.1, 0x6c6480, { shadow: 0 });
    ruled2(e, -70, 70, 49, 1);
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
  });
  put(e, { x: -4, y: -18, rot: -0.045 }, () => {
    // where it waited
    const blue: Rgb = 0x34507f;
    const blot = S.blob(S.pts(-66, 23, -61, 21, -58, 14, -54, 19, -47, 17, -47.6, 24, -41, 28, -48, 31, -50, 38, -56, 34, -63, 37, -62, 30), 4);
    e.satin(blot, (x, y, r) => shade(blue, -0.05 + Math.hypot(x + 56, y - 24) * 0.006 + (r - 0.5) * 0.05), 0.5, { w: 2.2, shadow: 0, gloss: 0.7 });
    for (const [x, y, r] of [[-40, 37, 1.9], [-67, 13, 1.7], [-43, 12, 1.2], [-69, 40, 1.2]] as const) e.knot(x, y, r, blue, { shadow: 0 });
    hand(e, 'touring', -35, 27, 25, blue, { w: 3, slope: 0.24, shake: 0.7, gloss: 0.6 });
  });
};

/** There was nothing to be done. So she did it, seven times, with pockets. */
const fever: Recipe = (e) => {
  const Y = -60, T = 13;
  put(e, { x: 0, y: Y, rot: -0.04 }, () => {
    // glass
    const steel = metal('steel');
    tube(e, S.rect(-90, -7, 34, 14, 7), steel, { axis: 0, w: 2, shadow: 1 });
    const g = S.rect(-64, -T, 153, T * 2, T);
    e.fabric(g, { color: 0xe6e6da, weave: Weave.Silk, puff: 13, lift: 1, gloss: 1, shadow: 1, pitch: 1 });
    e.satin(g, (_x, y, r) => shade(0xe9eadf, y < -7 ? 0.04 : -0.012 - clamp01((y + 3) / 16) * 0.17 + (r - 0.5) * 0.03), 0, { w: 2.2, len: 50, gloss: 1, shadow: 0.1 });
    ink(e, g, 0x75858a, { closed: true, w: 1.9, even: 0.6, shadow: 0 });
    e.back(S.pts(-60, -4.6, 80, -4.6), 0x9aa5a2, { w: 1.8, len: 9, shadow: 0 });
    // from ninety-six to a hundred and five
    for (let i = 0; i <= 18; i++) e.line(-46 + i * 7, -1.4, -46 + i * 7, i % 2 ? 0.4 : 2.4, C.ink, { w: i % 2 ? 1.2 : 1.7, shadow: 0 });
    ['98', '100', '102', '104'].forEach((t, i) => hand(e, t, -18 + i * 28, 11.4, 8.2, C.ink, { align: 'center', w: 1.7, shake: 0.4 }));
  });
  const cloths: readonly (readonly [Rgb, Rgb, Rgb, Print, Weave])[] = [
    [0x5b7f86, 0x5b7f86, 0xe7c98a, Print.None, Weave.Corduroy], [0xefe0c6, 0xc98079, 0x8d4a4c, Print.Gingham, Weave.Linen], [0x6a3d61, 0x6a3d61, 0xe0b04c, Print.None, Weave.Velvet], [0xe6b65c, 0xefe0c6, 0x7a4a34, Print.Stripes, Weave.Linen],
    [0x54733f, 0x54733f, 0xecd9b0, Print.None, Weave.Felt], [0xb9a3c4, 0xf3e8d2, 0x5d4070, Print.Dots, Weave.Linen], [0x4c6d99, 0xe9ddc4, 0xf0dba6, Print.Stripes, Weave.Linen],
  ];
  cloths.forEach(([c, c2, but, print, weave], i) => put(e, { x: -72 + i * 24, y: Y + 13 - (i - 3) * 1 + (i % 2) * 3, rot: [0.04, -0.03, 0.02, 0.05, -0.04, 0.02, -0.05][i]!, s: 1.24 }, () => {
    const lining = shade(c, -0.14);
    for (const s of [-1, 1]) e.line(s * 1.4, -8, s * 6, 3, 0xe9dcc0, { w: 1.7, shadow: 0.6 });
    e.fabric(S.pts(-7, 2, 7, 2, 6, 20, 0, 29, -6, 20), { color: lining, weave: Weave.Silk, puff: 1, shadow: 0.6 });
    const b = [...S.pts(-6, 0, -13, 4), ...S.curve(S.pts(-11, 12, -10.6, 18, -13.6, 23)), ...S.pts(-14.4, 50, -6, 57, 0, 49, 6.6, 57, 14.4, 50), ...S.curve(S.pts(13.6, 23, 10.6, 18, 11, 12)), ...S.pts(13, 4, 6, 0, 0.6, 25)];
    e.fabric(b, { color: c, color2: c2, color3: c, print, weave, scale: print === Print.Dots ? 7 : 6, puff: 7, lift: 0.95, shadow: 1, pitch: 1.4 });
    turn(e, b, shade(c, -0.12), { depth: 5, w: 1.7, wrap: 0.25 });
    ink(e, S.pts(-6, 0, 0.4, 25, 6, 0), shade(c, -0.2), { w: 1.7, even: 0.8, shadow: 0 });
    ink(e, S.pts(0.5, 25, 0.5, 49), shade(c, -0.2), { w: 1.7, even: 0.9, shadow: 0 });
    for (const s of [-1, 1]) e.line(s * 4.6, 38, s * 11, 37, but, { w: 2, shadow: 0.3 });
    for (const y of [29, 36, 43]) e.button(-2.2, y, 2.1, but, 2, 0.4, null, { shadow: 0.7 });
  }));
  // up it goes
  put(e, { x: 0, y: Y, rot: -0.04 }, () => {
    for (let i = 0, x = -62; x < 52; i++, x += 6) e.line(x, -4.6, Math.min(52, x + 7), -4.6, tr(C.madder, 0.05), { w: 4.4, gloss: 1, shadow: 0.3 });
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
  e.back(S.rect(-W + B, -H + B, (W - B) * 2, (H - B) * 2), 0xe0b04c, { w: 2.6, len: 7, closed: true, gloss: 1, shadow: 0.5 });
  const G: Record<string, string[]> = {
    H: ['X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'], O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'], M: ['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    E: ['XXXXX', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'], S: ['.XXXX', 'X....', '.XXX.', '....X', '....X', 'XXXX.'], W: ['X...X', 'X...X', 'X...X', 'X.X.X', 'XX.XX', 'X...X'], T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..'],
  };
  const word = (t: string, x: number, y: number, c: Rgb): void => [...t].forEach((ch, i) => void e.cross(G[ch]!, x + i * 6 * t, y, t, { X: tr(c, 0.07) }, { w: t * 0.46, shadow: 0.35 }));
  // the house, and a tree, which were easy
  const gy = 37;
  e.cross(['.....B.....', '....RRR.B..', '...RRRRRB..', '..RRRRRRR..', '..CWCCCWC..', '..CCCDCCC..', '..CWCDCWC..'], -5.5 * k, gy, k, { R: tr(0xa8543f, 0.07), B: tr(0x7d4030), C: tr(0xd9b679, 0.06), W: tr(blue, 0.06), D: tr(C.duck) }, { w: k * 0.46, shadow: 0.3 });
  for (const s of [-1, 1]) e.cross(['..G..', '.GGG.', 'GGGGG', '.GGG.', '..T..'], s * 43 - 2.5 * k, gy + 2 * k, k, { G: tr(0x5f8048, 0.09), T: tr(0x7d4a2e) }, { w: k * 0.46, shadow: 0.3 });
  e.cross(['g.gg.g.ggg.gg.ggg.g.gg.ggg.g'], -14.5 * k, gy + 7 * k, k, { g: tr(0x86a65a, 0.08) }, { w: k * 0.46, shadow: 0.2 });
  // and then the words
  const x0 = -11.5 * t;
  word('HOME', x0, -62, blue);
  word('SWEET', -14.5 * t, -31, blue);
  word('HO', x0, 0, blue);
  // called away. It is all under the glass, the needle too
  put(e, { x: 8, y: 25, rot: -0.42 }, () => needle(e, 47));
  const eye = [8 + Math.cos(-0.42) * 39.4, 25 + Math.sin(-0.42) * 39.4] as const;
  ink(e, S.curve(S.pts(x0 + 10.7 * t, 5.4 * t, x0 + 12.6 * t, 6.6 * t, x0 + 13.6 * t, 3.6 * t, 14, -1.6, 27, 1, 36, 12, 48, 18, 53, 8, eye[0], eye[1]), 9), blue, { w: 2.1, even: 0.8, len: 5, shadow: 0.7 });
});

export const GARDEN_B: Record<string, Recipe> = {
  'garden.strawberry': strawberry, 'garden.potato': potato, 'garden.carrot': carrot, 'garden.sunflower': sunflower, 'garden.dandelion': dandelion,
  'garden.hedgehog': hedgehog, 'garden.school': school, 'garden.form': form, 'garden.fever': fever, 'garden.sampler': sampler,
};
