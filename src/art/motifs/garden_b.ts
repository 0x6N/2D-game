import type { Recipe } from '../../gfx/atlas.ts';
import { type Rgb, ramp, shade } from '../../core/color.ts';
import { clamp01, lerp, pointInPolygon } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { letter, measure } from '../lettering.ts';
import { type Emb, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { C, LIT, band, felt, fingers, foliage, glass, hand, hatch, ink, metal, paper, peg, plate, put, rounded, seat, tube, turn } from './kit.ts';

/** One thread, with a tremble in it. */
const tr = (c: Rgb, k = 0.05) => (_x: number, _y: number, r: number): Rgb => shade(c, (r - 0.5) * k);
/** One printed rule across a form. */
const ruled2 = (e: Emb, x0: number, x1: number, y: number, w: number): void => void e.back(S.pts(x0, y, x1, y + 0.4), 0x9b93a8, { w: w * 1.6, len: 8, shadow: 0, gloss: 0.2 });

/** There was one, and she has never cared for them. */
const strawberry: Recipe = (e) => {
  const X = -17, Y = 50, red = ramp([[0, 0xe29a7c], [0.2, 0xcf6650], [0.5, 0xb14a40], [0.8, 0x8a353a], [1, 0x6b2b3a]]);
  seat(e, X + 2, Y + 19, 146, 0x565843, { h: 9, n: 3 });
  put(e, { x: X, y: Y, rot: -0.02 }, () => plate(e, 75, 27));
  e.satin(S.ellipse(X + 9, Y + 3, 43, 12, 0, 28), (_x, _y, r) => shade(0xb7a9a0, (r - 0.5) * 0.05), 0, { w: 2, shadow: 0 });
  put(e, { x: X + 1, y: Y - 48, rot: 0.24 }, () => {
    const b = S.blob(S.pts(0, -41, 21, -46, 41, -35, 47, -11, 37, 18, 19, 43, 3, 53, -13, 44, -34, 19, -46, -9, -42, -34, -22, -46), 6);
    felt(e, b, 0xb14a40, { puff: 24, lift: 1, shadow: 1 });
    e.satin(b, (x, y, r) => red(clamp01(0.06 + Math.hypot(x + 17, (y + 20) * 0.86) / 74 + (r - 0.5) * 0.09)), 1.571, { w: 2.5, len: 30, gloss: 0.85, shadow: 0.12 });
    turn(e, b, 0x672a39, { depth: 13, w: 2.2 });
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
    for (const [l, w, a, k, c] of [[25, 13, -0.42, 0.9, C.moss], [24, 12, -2.75, -0.9, C.moss], [34, 15, 0.12, 0.75, 0x6f9350], [34, 15, 3.0, -0.75, 0x6f9350], [27, 14, 0.95, 0.35, C.leaf], [25, 14, 2.2, -0.35, C.leaf], [21, 13, 1.56, 0.1, 0x7c9f55]] as const) foliage(e, 0, -43, l, w, a, { c, curl: k });
    e.knot(0, -44, 4, 0x4f6d3c, { shadow: 0.8 });
  });
  // over to you
  put(e, { x: 58, y: Y - 1, rot: 0.03 }, () => fingers(e, { thimble: 1, cuff: 0x5d7a55, reach: 19 }));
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
  frond(-3, X - 34, -46, X - 60, -30, 0x4f7040, 1.9);
  frond(4, X + 40, -58, X + 66, -34, 0x4f7040, 1.9);
  frond(-2, X - 24, -66, X - 44, -78, C.moss, 1.9);
  frond(3, X + 26, -74, X + 50, -82, C.moss, 1.9);
  frond(0, X + 4, -66, X - 6, -89, C.leaf, 2);
  // the carrot
  const root = S.xf(S.blob(S.pts(-17, -7, -9, -13, 0, -11, 9, -13, 18, -7, 20, 4, 15, 21, 11, 36, 8, 51, 3, 64, 0, 69, -3, 62, -5, 48, -10, 34, -15, 18, -20, 4), 6), { x: X, y: top + 1 }), tone = ramp([[0, 0xe08e45], [0.26, 0xefb06a], [0.5, 0xdb7f3c], [0.78, 0xbd5f34], [1, 0x9a4a30]]);
  felt(e, root, 0xd97a3b, { puff: 15, lift: 1, shadow: 1 });
  e.satin(root, (x, y, r) => tone(clamp01(0.48 + (x - X - 1) / (42 * (1.02 - (y - top) / 86)) + (r - 0.5) * 0.12)), 0.1, { w: 2.3, len: 13, gloss: 0.6, shadow: 0.12 });
  for (const [y, a, b] of [[2, -17, -4], [8, 3, 16], [16, -14, -2], [24, 2, 12], [31, -9, 2], [40, 1, 9], [48, -4, 3]] as const) ink(e, S.curve(S.pts(X + a, top + y, X + (a + b) / 2, top + y + 2.2, X + b, top + y + 0.6)), 0xa2502f, { w: 2, even: 0.4, shadow: 0 });
  for (const p of [S.pts(X + 1, top + 67, X + 4, top + 73, X + 1, top + 80), S.pts(X + 13, top + 28, X + 19, top + 31, X + 22, top + 36), S.pts(X - 12, top + 26, X - 18, top + 31, X - 20, top + 37)]) ink(e, S.curve(p), 0xd98a4e, { w: 1.7, even: 0.5 });
  for (const [x, y, r] of [[-11, 74, 2.4], [16, 72, 2], [-22, 66, 1.8], [9, 82, 1.6], [24, 63, 1.5]] as const) e.knot(X + x, y - 4, r, shade(soil, 0.05));
  // Nell's tape
  const tx = 41, w = 25, tape: Rgb = 0xf0d27c, run = S.curve(S.pts(tx, top, tx - 0.6, top + 40, tx + 0.6, top + 74, tx + 4, top + 88, tx + 15, top + 95, tx + 28, top + 88, tx + 31, top + 74, tx + 24, top + 63), 9), body = band(run, w, 4);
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
  // no
  e.run(S.pts(X + 6, top + inch * 2, tx - w / 2 - 2, top + inch * 2), C.milk, { w: 2.4, len: 5.4, gap: 3.6 });
};

/** Back on its peg. She had been, and there it was, and that was that. */
const school: Recipe = (e) => {
  const hide: Rgb = 0xa65f38, dark = shade(hide, -0.15), lit = shade(hide, 0.1), brass = metal('brass'), thread: Rgb = 0xecd3a4;
  const satin = (p: S.Shape, a: number, lx: number, ly: number, r0: number, k = 0): void => void e.satin(p, (x, y, r) => shade(hide, k + 0.12 - clamp01(Math.hypot((x - lx) * 0.7, y - ly) / r0 + (r - 0.5) * 0.12) * 0.26), a, { w: 2.5, len: 30, gloss: 0.85, shadow: 0.15 });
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
    satin(back, 0, -26, 4, 88, -0.05);
    turn(e, back, shade(hide, -0.2), { depth: 11, w: 2.3 });
    e.run(S.offset(back, -4.6), thread, { w: 1.7, len: 4.4, gap: 3, closed: true, shadow: 0.1 });
    // a pocket in front, for a hankie
    ink(e, S.curve(S.pts(-44, 40, -45, 22, -44, 8)), dark, { w: 2, even: 0.6, shadow: 0 });
    ink(e, S.curve(S.pts(44, 40, 45, 22, 44, 8)), dark, { w: 2, even: 0.6, shadow: 0 });
    // the flap
    const flap = [...S.curve(S.pts(-64, -36, -40, -41, 0, -43, 40, -41, 64, -36)), ...S.curve(S.pts(65, -10, 62, 8, 50, 14, 20, 17, 0, 18, -20, 17, -50, 14, -62, 8, -65, -10))];
    felt(e, flap, hide, { puff: 13, lift: 0.95, shadow: 1 });
    satin(flap, 1.571, -30, -30, 84);
    turn(e, flap, dark, { depth: 11, w: 2.2 });
    turn(e, flap, lit, { depth: 7, w: 2, toward: LIT, wrap: 0.4 });
    e.run(S.offset(flap, -5), thread, { w: 1.7, len: 4.4, gap: 3, closed: true, shadow: 0.1 });
    // whose
    put(e, { x: 0, y: -18, rot: 0.02 }, () => {
      e.fabric(S.rect(-31, -9.6, 62, 19.2, 1), { color: C.cream, weave: Weave.Felt, puff: 2, shadow: 1, pitch: 1.1 });
      letter(e, FONT, 'L. MARSH', 0, 5, { size: 14, color: C.navy, align: 'center', angle: 1.571, w: 1.3 });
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
    const gold = metal('brass'), shell = ramp([[0, 0x2f5b4c], [0.45, 0x47826a], [0.75, 0x9fb98a], [1, 0x24463c]]);
    const pearl = (x: number, y: number, r: number): Rgb => shade(shell(clamp01(0.42 + 0.42 * Math.sin(x * 0.19 + Math.sin(y * 0.6 + x * 0.05) * 1.8) + (r - 0.5) * 0.3)), 0.09 - clamp01(0.5 + y / 20) * 0.22);
    // nib
    const nib = S.pts(0, 0.4, 9, -4.4, 24, -7, 30, -6, 30, 6, 24, 7, 9, 5);
    e.satin(nib, (_x, y, r) => gold(clamp01(0.46 + y / 15 + (r - 0.5) * 0.12)), 0, { w: 1.9, len: 22, gloss: 1, shadow: 1 });
    e.line(2, 0.3, 17, 0.2, 0x5a3d22, { w: 1.4, shadow: 0 });
    e.knot(18.6, 0.2, 2, 0x4a3222, { shadow: 0 });
    // grip, barrel, bands, cap put on the back so as not to lose it
    tube(e, S.pts(28, -6.6, 46, -8.4, 46, 8.4, 28, 6.6), rounded(0x3b3042, 1.1), { axis: 0, w: 2.1, shadow: 0.7 });
    const barrel = S.pts(46, -9.4, 116, -10.6, 116, 10.6, 46, 9.4);
    felt(e, barrel, 0x3c6e5a, { puff: 9, shadow: 1 });
    e.satin(barrel, pearl, 0, { w: 2.2, len: 11, gloss: 1, shadow: 0.1 });
    const cap = [...S.pts(112, -12, 162, -11), ...S.curve(S.pts(168, -8, 170.5, 0, 168, 8)), ...S.pts(162, 11, 112, 12)];
    felt(e, cap, 0x3c6e5a, { puff: 10, shadow: 1 });
    e.satin(cap, pearl, 0, { w: 2.2, len: 11, gloss: 1, shadow: 0.1 });
    for (const [x, w] of [[46, 3.6], [112, 3], [117.4, 5]] as const) e.satinPath(S.pts(x, -12.4, x, 12.4), w, (_x, y, r) => gold(clamp01(0.5 + y / 25 + (r - 0.5) * 0.1)), { w: 1.7, slant: 0, gloss: 1, shadow: 0.6 });
    e.satinPath(S.pts(164, -4.6, 132, -4.2), (t) => 3.4 + t * 1.6, (_x, _y, r) => gold(0.3 + (r - 0.5) * 0.2), { w: 1.7, gloss: 1, shadow: 1 });
    e.bead(131, -4.2, 3, 0xe8bf62);
  });
  put(e, { x: -4, y: -18, rot: -0.045 }, () => {
    // where it waited
    const blue: Rgb = 0x34507f;
    e.fabric(S.blob(S.pts(-64, 24, -58, 18, -50, 19, -46, 26, -49, 33, -57, 36, -64, 32), 5), { color: blue, weave: Weave.Silk, puff: 5, lift: 0.9, gloss: 0.9, shadow: 0.3 });
    for (const [x, y, r] of [[-41, 34, 1.8], [-66, 15, 1.4], [-43, 17, 1.2]] as const) e.knot(x, y, r, blue, { shadow: 0.1 });
    hand(e, 'touring', -35, 27, 25, blue, { w: 3, slope: 0.24, shake: 0.7, gloss: 0.6 });
  });
};

/** She stopped for her tea. There is a good deal of linen left, and Nell paid to have it all put under glass. */
const sampler: Recipe = (e) => put(e, { x: 0, y: 0, rot: 0.03 }, () => {
  const W = 77, H = 85, B = 14, k = 4.1, oak: Rgb = 0x8a4f32, blue: Rgb = 0x3a4d78;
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
  const word = (t: string, x: number, y: number, c: Rgb): void => [...t].forEach((ch, i) => void e.cross(G[ch]!, x + i * 6 * k, y, k, { X: tr(c, 0.07) }, { w: k * 0.46, shadow: 0.35 }));
  // the house, and a tree, which were easy
  const gy = 37;
  e.cross(['.....B.....', '....RRR.B..', '...RRRRRB..', '..RRRRRRR..', '..CWCCCWC..', '..CCCDCCC..', '..CWCDCWC..'], -5.5 * k, gy, k, { R: tr(0xa8543f, 0.07), B: tr(0x7d4030), C: tr(0xd9b679, 0.06), W: tr(blue, 0.06), D: tr(C.duck) }, { w: k * 0.46, shadow: 0.3 });
  for (const s of [-1, 1]) e.cross(['..G..', '.GGG.', 'GGGGG', '.GGG.', '..T..'], s * 43 - 2.5 * k, gy + 2 * k, k, { G: tr(0x5f8048, 0.09), T: tr(0x7d4a2e) }, { w: k * 0.46, shadow: 0.3 });
  e.cross(['g.gg.g.ggg.gg.ggg.g.gg.ggg.g'], -14.5 * k, gy + 7 * k, k, { g: tr(0x86a65a, 0.08) }, { w: k * 0.46, shadow: 0.2 });
  // and then the words
  const x0 = -11.5 * k;
  word('HOME', x0, -64, blue);
  word('SWEET', -14.5 * k, -32, blue);
  word('HO', x0, 0, blue);
  // called away
  ink(e, S.curve(S.pts(x0 + 10.6 * k, 5.4 * k, x0 + 13 * k, 7 * k, x0 + 15.4 * k, 4.6 * k, x0 + 13.6 * k, 2.4 * k, x0 + 12.6 * k, 5 * k, x0 + 17 * k, 7.6 * k, x0 + 21 * k, 4.4 * k, x0 + 24 * k, 6.6 * k), 9), blue, { w: 1.9, even: 0.8, len: 5, shadow: 0.6 });
  // glass
  for (const [x, y, l] of [[-56, -44, 26], [-50, -40, 34], [-41, -47, 13]] as const) e.line(x, y, x + l * 0.62, y - l * 0.78, 0xffffff, { w: 1.5, shadow: 0, gloss: 1 });
});

export const GARDEN_B: Record<string, Recipe> = {
  'garden.strawberry': strawberry, 'garden.carrot': carrot, 'garden.school': school, 'garden.form': form, 'garden.sampler': sampler,
};
