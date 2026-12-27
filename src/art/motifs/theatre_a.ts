import type { Recipe } from '../../gfx/atlas.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { clamp01, lerp, pointInPolygon, smoothstep } from '../../core/math.ts';
import { FONT } from '../../view/numbers.ts';
import { type Emb, type Paint, Print, Weave } from '../emb.ts';
import { type LetterOpts, letter, measure } from '../lettering.ts';
import * as S from '../shape.ts';
import { band, C, drape, edge, felt, foliage, fuzz, hand, hoop, ink, LIT, metal, needle, paper, pelt, pencil, put, rounded, scrawl, seat, steam, tube, turn, twine, warp, wicker } from './kit.ts';

/** Property of the property department, and of the kitchen. */
const syrup: Recipe = (e) => {
  const X = -34, rx = 47, ry = 12, T = -14, B = 74, brass = metal('brass'), amber: Rgb = 0xdb8f26, gore: Rgb = 0x8c2342;
  seat(e, 0, B + 6, 160, 0x3c2b44);
  // mouth of the tin
  e.satin(S.ellipse(X, T, rx - 1, ry - 0.5, 0, 34), (x, _y, r) => shade(0x6b4a24, 0.05 - (x - X) / 500 + (r - 0.5) * 0.05), 0, { w: 2.2 });
  e.fabric(S.ellipse(X + 1, T + 2.4, rx - 7, ry - 3.4, 0, 30), { color: amber, weave: Weave.Silk, puff: 5, lift: 0.9, gloss: 1, shadow: 0 });
  hoop(e, X, T, rx + 1.4, ry, 4.4, brass, 'back');
  // the dagger, doing duty as a spoon
  put(e, { x: X + 6, y: T + 3, rot: 0.55 }, () => {
    const steel = metal('steel');
    e.satin(S.pts(-7, 0, -6.4, -48, 6.4, -48, 7, 0), (x, _y, r) => steel(clamp01(x < 0 ? 0.3 + (r - 0.5) * 0.1 : 0.72 + (r - 0.5) * 0.1)), 1.571, { w: 2, len: 26, gloss: 1, shadow: 0.5 });
    e.fabric(S.blob(S.pts(-7.6, 1, -7.4, -18, -4.6, -26, -2.4, -17, 0.4, -20, 2.4, -34, 5, -30, 7.6, -14, 7.4, 1), 5), { color: gore, weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 1, shadow: 0.3 });
    e.satinPath(S.curve(S.pts(-19, -46, -10, -50, 0, -51, 10, -50, 19, -46)), (t) => 5 + 3 * Math.abs(t - 0.5), (x) => brass(clamp01(0.2 + (x - X) / 60)), { w: 1.9, gloss: 1, shadow: 0.6 });
    for (const s of [-1, 1]) e.bead(s * 19.6, -45, 4, 0xe0ad50);
    e.satinPath(S.pts(0, -53, 0, -74), (t) => 8 + Math.sin(t * Math.PI) * 2.4, (_x, _y, r) => (r < 0.25 ? 0xd8a24a : shade(0x5b2d52, (r - 0.5) * 0.08)), { w: 2, shadow: 0.5, slant: 0.5 });
    e.bead(0, -78, 6, 0xd7a045);
    e.bead(0, -78, 2.6, gore);
  });
  // the tin
  const body = [...S.arc(X, T, rx, ry, Math.PI, 0, 24), ...S.arc(X, B, rx, ry, 0, Math.PI, 24)], green = rounded(0x2f6650, 1.05);
  e.fabric(body, { color: 0x2f6650, puff: 16, lift: 0.7, shadow: 0.95 });
  tube(e, body, green, { w: 2.6, len: 44 });
  const ring = (y: number, w: number): void => hoop(e, X, y, rx + (w > 5 ? 1.4 : 0), ry, w, brass, 'front', { w: 2.1 });
  ring(T, 5.6);
  ring(T + 10, 2.6);
  const bow = (x: number, y: number): readonly [number, number] => [X + rx * Math.sin((x / rx) * 0.95), y + ry * Math.cos((x / rx) * 0.95)];
  warp(e, bow, () => {
    const fit = (t: string, w: number): number => (w / measure(FONT, t, 100)) * 100, gold = (_x: number, y: number, r: number): Rgb => mix(0xf6d684, 0xcf9335, clamp01((y - 30) / 30 + (r - 0.5) * 0.3));
    letter(e, FONT, 'GOLDEN', 0, 23, { size: fit('GOLDEN', 58), color: gold, align: 'center', angle: 0, w: 1.6, gloss: 1 });
    letter(e, FONT, 'SYRUP', 0, 44, { size: fit('SYRUP', 66), color: gold, align: 'center', angle: 0, w: 1.8, gloss: 1 });
  });
  ring(B - 9, 2.6);
  ring(B - 1, 5.6);
  // and what becomes of the rest of it, on the Sunday
  const px = 44, lay = (y: number, w: number, k: number, top: boolean): void => {
    const h = 9.4, sh = [...S.arc(px + k, y + 1, w * 0.99, 8.4, Math.PI, Math.PI * 2, 18), ...S.arc(px + k, y + h, w, 9.6, 0, Math.PI, 18)];
    felt(e, sh, 0xf0d6a0, { puff: 4, shadow: 1 });
    e.satin(sh, (x, yy, r) => mix(0xf3dca8, 0xc98d48, clamp01((yy - y - 9.6 * Math.sqrt(Math.max(0, 1 - ((x - px - k) / w) ** 2))) / h + (r - 0.5) * 0.3 + Math.abs(x - px) / 130)), 0.02, { w: 2.2, len: 30, shadow: 0.2 });
    if (!top) return;
    e.satin(S.ellipse(px + k, y, w, 9.6, 0, 30), (x, yy, r) => mix(0xcf8d42, 0xf0cf8e, smoothstep(0.62, 0.98, Math.hypot((x - px - k) / w, (yy - y) / 9.6) + (r - 0.5) * 0.16)), 0.02, { w: 2.2, len: 34, shadow: 0.3 });
  };
  e.satin(S.ellipse(px + 1, 77, 45, 10, 0, 34), (_x, y, r) => shade(0xe9e2d2, (77 - y) * 0.006 + (r - 0.5) * 0.04), 0, { w: 2.3, gloss: 0.9, shadow: 0.9 });
  ink(e, S.ellipse(px + 1, 77, 44, 9.6, 0, 34), C.delft, { closed: true, w: 2, even: 0.8 });
  for (const [y, w, k, t] of [[66, 36, 0, false], [57, 34.5, 2, false], [48, 35.5, -1.4, false], [39, 34, 1, true]] as const) lay(y, w, k, t);
  // red
  const run = S.blob(S.pts(px - 21, 37, px - 6, 32.6, 14 + px, 34, px + 24, 39, px + 20, 45, px + 17, 58, px + 13.4, 70, px + 10.6, 58, px + 8, 48.6, px - 2, 48, px - 5, 55, px - 8, 48, px - 17, 44), 6);
  e.fabric(run, { color: gore, weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 1, shadow: 0.6 });
  ink(e, S.curve(S.pts(px - 14, 38, px - 2, 35.6, px + 11, 37.4)), 0xe08a96, { w: 1.9, even: 0.3, gloss: 1, shadow: 0 });
};

/** There is somebody behind it, in lace-ups, with her eye to the hole. Everything about the hole is beautifully finished. */
const moths: Recipe = (e) => {
  const velvet: Rgb = 0x2d6a5c, gilt: Rgb = 0xd2a04a, H = 14, V = -12;
  // the stage, and who is standing on it
  e.satin(S.pts(-78, 45, 79, 45, 87, 84, -86, 84), (x, y, r) => mix(0xf0cd8a, 0xa36a3d, clamp01((y - 52) / 36 + (r - 0.5) * 0.4 + (Math.abs(((x + 200) % 40) - 20) < 1.4 ? 0.3 : 0))), 0, { w: 2.5, len: 40, shadow: 0.2 });
  for (const s of [-1, 1]) {
    seat(e, H + s * 14 + 4, 77, 30, 0x5d3b30, { h: 5, n: 2 });
    put(e, { x: H + s * 13.5, y: 79, rot: s * -0.13, flip: s < 0 }, () => {
      e.satinPath(S.pts(0, -44, 0, -18), 13, (x, _y, r) => shade(0xc9a084, 0.05 - Math.abs(x + 1.5) * 0.01 + (r - 0.5) * 0.05), { w: 2, slant: 0.05, shadow: 0.5 });
      const toe = S.blob(S.pts(-10, 0, -12.6, -8, -9.6, -18, -7.6, -26, 7.6, -26, 9.6, -18, 12.6, -8, 10, 0), 5);
      felt(e, toe, 0x6d3f2c, { puff: 9, shadow: 1 });
      e.satin(toe, (x, y, r) => shade(0x84492f, 0.12 - clamp01(Math.hypot(x + 3, y + 10) / 17 + (r - 0.5) * 0.15) * 0.26), 1.4, { w: 2, len: 16, gloss: 0.9 });
      e.satinPath(S.curve(S.pts(-10.6, 0.4, 0, 2.6, 10.6, 0.4)), 3.6, 0x33211d, { w: 1.7 });
      ink(e, S.curve(S.pts(-11, -9.6, 0, -13.4, 11, -9.6)), 0x4b2a1f, { w: 1.7, shadow: 0 });
      for (const y of [-16.4, -20.4, -24.4]) e.line(-4.4, y, 4.4, y - 0.6, C.oat, { w: 1.9 });
    });
  }
  const cloth = drape(e, -76, 76, -72, 42, velvet, { n: 7, flare: 1.06, dip: 3, w: 3 }), hem = cloth.slice(4);
  // gold fringe
  for (const p of S.resample(hem, 3)) e.line(p.x, p.y - 2, p.x + (e.rnd() - 0.5) * 2, p.y + 8 + e.rnd() * 3, shade(gilt, (e.rnd() - 0.5) * 0.14), { w: 2.3, shadow: 0.4 });
  e.chain(hem.map((v, i) => v - (i & 1 ? 3.4 : 0)), 0xe3b75f, 7, { w: 2.2, shadow: 0.4 });
  // pelmet
  const pel: S.Shape = [-84, -88, 84, -88];
  for (let i = 5; i >= 0; i--) for (let j = 6; j >= (i ? 1 : 0); j--) pel.push(-84 + (i + j / 6) * 28, -68 + Math.sin((j / 6) * Math.PI) * 10);
  felt(e, pel, 0x24584c, { puff: 6, shadow: 1 });
  turn(e, pel, 0x3f8372, { depth: 14, toward: -1.57, lay: 1.57, wrap: 0.5, w: 2.6 });
  e.satinPath(pel.slice(4), 4.6, (_x, _y, r) => shade(gilt, (r - 0.5) * 0.14), { w: 2.2, shadow: 0.5 });
  // the hole: buttonhole stitch, close and even
  e.satin(S.ellipse(H, V, 8.4, 9.4), (_x, y, r) => shade(0x231c2b, clamp01((y - V) / 12) * 0.08 + (r - 0.5) * 0.03), 0, { w: 2, gloss: 0.1, shadow: 0 });
  for (const p of edge(S.ellipse(H, V, 9, 10), 1.75)) e.line(p.x - p.nx * 0.6, p.y - p.ny * 0.6, p.x + p.nx * 4.4, p.y + p.ny * 4.4, shade(0xe7c983, (e.rnd() - 0.5) * 0.1 - (p.nx * 0.6 + p.ny * 0.8) * 0.07), { w: 1.9, shadow: 0.6 });
  // the accused
  put(e, { x: -32, y: -30, rot: 0.42 }, () => {
    const wing = ramp([[0, 0xa58e70], [0.35, 0xe9dcc0], [0.6, 0xc7ae88], [0.72, 0xf3ead4], [0.9, 0xb39a78], [1, 0x8a7458]]);
    for (const s of [-1, 1]) for (const p of [S.pts(0, 2, s * 13, 5, s * 19, 13, s * 11, 20, s * 2, 12), S.pts(0, -5, s * 14, -15, s * 28, -14, s * 26, -2, s * 14, 5, 0, 5)]) {
      const w = S.blob(p, 5);
      felt(e, w, 0xd8c7a6, { puff: 3, shadow: 1 });
      e.satin(w, (x, y, r) => wing(clamp01(Math.hypot(x, y) / 30 + (r - 0.5) * 0.1)), s * 0.55, { w: 1.9, len: 9, gloss: 0.3, shadow: 0.2 });
    }
    for (const s of [-1, 1]) {
      e.knot(s * 17, -7.4, 3, 0x5a4636);
      ink(e, S.curve(S.pts(s * 1.6, -10, s * 5, -17, s * 11, -20)), 0xefe3c8, { w: 1.7, even: 0.4 });
    }
    e.satinPath(S.pts(0, -10, 0, 14), (t) => 8.6 * Math.sin(0.5 + t * 2.3), (_x, y, r) => shade((Math.floor((y + 40) / 3.4) & 1) ? 0xf2e6cc : 0xb79c76, (r - 0.5) * 0.06), { w: 1.8, slant: 0, shadow: 0.6 });
    for (const s of [-1, 1]) e.bead(s * 2.6, -9.4, 2.1, 0x1d1720);
  });
};

/** Printed over the tune, and what she thinks of it. The tune is one that everybody in this quilt knows; it stops where it always stops. */
const quietly: Recipe = (e) => {
  const G = 5.3, print: Rgb = 0x3a3040, lead: Rgb = 0x625d5e;
  put(e, { x: -7, y: 1, rot: -0.075 }, () => void paper(e, 126, 158, { c: 0xe2d2ae, puff: 3 }));
  put(e, { x: -1, y: 0, rot: 0.04 }, () => {
    paper(e, 132, 164, { c: C.cream, puff: 3, shadow: 1 });
    const L = -57, R = 57;
    /** Five lines, a clef and one flat. Returns where a note goes: 0 is the bottom line. */
    const stave = (top: number): ((x: number, step: number, o?: { hollow?: boolean; dot?: boolean; tail?: boolean; sharp?: boolean }) => void) => {
      for (let i = 0; i < 5; i++) e.back(S.curve(S.pts(L, top + i * G, 0, top + i * G + (e.rnd() - 0.5) * 0.7, R, top + i * G)), print, { w: 1.2, len: 9, shadow: 0, gloss: 0.2, twist: 0.2 });
      for (const x of [L, R]) e.line(x, top - 0.4, x, top + 4 * G + 0.4, print, { w: 1.7, shadow: 0 });
      const cx = L + 9, cy = top + 3 * G;
      ink(e, S.curve(S.pts(0.4, 0.65, -0.5, 0.4, -0.35, -0.45, 0.5, -0.8, 1.2, -0.05, 0.85, 0.85, -0.3, 1, -1.2, 0.3, -1.05, -0.9, 0, -1.95, 0.8, -2.9, 0.75, -3.9, 0.25, -4.2, -0.2, -3.4, 0.1, -1.7, 0.5, 0.8, 0.6, 1.7, 0.05, 2.25, -0.55, 1.8)).map((v, i) => v * G + (i & 1 ? cy : cx)), print, { w: 2.3, even: 0.55, len: 5, shadow: 0.1 });
      ink(e, S.curve(S.pts(L + 19, top + G * 0.2, L + 19, top + G * 2.5)), print, { w: 1.5, even: 0.9, shadow: 0 });
      ink(e, S.curve(S.pts(L + 19, top + G * 1.7, L + 22, top + G * 1.6, L + 21.6, top + G * 2.2, L + 19, top + G * 2.6)), print, { w: 1.5, even: 0.7, len: 3, shadow: 0 });
      return (x, step, o = {}) => {
        const y = top + 4 * G - (step * G) / 2, up = step < 4 ? 1 : -1, h = S.xf(S.ellipse(0, 0, 4, 2.8, 0, 16), { x, y, rot: -0.4 });
        if (o.hollow) e.back(h, print, { w: 1.8, len: 3, closed: true, shadow: 0 });
        else e.satin(h, print, -0.4, { w: 1.7, shadow: 0.15, jitter: 0 });
        e.back(S.pts(x + up * 3.5, y - up, x + up * 3.5, y - up * 18), print, { w: 1.6, len: 6, shadow: 0 });
        if (o.tail) ink(e, S.curve(S.pts(x + up * 3.5, y - up * 18, x + 6.5 * (up > 0 ? 1 : 0.2), y - up * 12, x + (up > 0 ? 9 : 2), y - up * 7)), print, { w: 2, even: 0.6, len: 4, shadow: 0 });
        if (o.dot) e.knot(x + 7, y - 1.6, 1.1, print, { shadow: 0 });
        if (o.sharp) for (const [a, b, c, d] of [[-9.6, -4, -9.6, 5], [-7, -5, -7, 4], [-11.2, -0.6, -5.6, -2], [-11.2, 2.4, -5.6, 1]] as const) e.line(x + a, y + b, x + c, y + d, print, { w: 1.2, shadow: 0 });
        if (step > 9) e.line(x - 6, y, x + 6, y, print, { w: 1.2, shadow: 0 });
      };
    };
    const bar = (x: number, top: number): void => void e.line(x, top, x, top + 4 * G, print, { w: 1.4, shadow: 0 });
    const a = stave(-70), b = stave(16), c = stave(52);
    a(-27, 3); bar(-19, -70);
    a(-11, 8, { dot: true }); a(4, 7, { tail: true }); a(14, 2); bar(22, -70);
    a(30, 7, { dot: true }); a(43, 6, { tail: true }); a(52, 1);
    b(-26, 6, { dot: true }); b(-12, 5, { tail: true }); b(-2, 0); bar(6, 16);
    b(20, 5, { hollow: true, sharp: true }); b(34, 3); bar(42, 16);
    b(50, 10);
    c(-26, 8, { dot: true }); c(-12, 7, { tail: true }); c(-2, 6); bar(6, 52);
    c(14, 7, { dot: true }); c(27, 6, { tail: true }); c(36, 4); bar(43, 52);
    c(51, 5, { hollow: true });
    warp(e, (x, y) => [x - (y - 5) * 0.2, y], () => letter(e, FONT, 'softly', -47, 5, { size: 19, color: print, angle: 1.571, w: 1, spacing: 0.7, gloss: 0.3, shadow: 0, jitter: 0 }));
    put(e, { x: 40, y: -13, rot: -0.62 }, () => pencil(e, 46, C.honey));
    ink(e, S.curve(S.pts(6, -9, -20, -12, -48, -8, -55, 2, -46, 11, -20, 12, 8, 9, 17, 0, 8, -9, -8, -13)), lead, { w: 2, even: 0.6, len: 4.2, shadow: 0, gloss: 0.1 });
    for (const d of [0, 1.7]) hand(e, 'why?', -44 + d, -18 + d * 0.5, 29, (_x, _y, r) => shade(lead, (r - 0.5) * 0.12), { w: 2.4, slope: 0.12, shake: 1.5, gloss: 0.1, shadow: 0 });
  });
};

/** He wrote twice. They have been put away in something warm. */
const letters: Recipe = (e) => {
  const wool: Rgb = 0x4a8580, stripe: Rgb = 0xe0a93f, pen: Rgb = 0x4a3a5c;
  const page = (x: number, y: number, rot: number, c: Rgb, left: number, how: string, sz = 9.4): void => put(e, { x, y, rot }, () => {
    paper(e, 82, 142, { c, puff: 4, shadow: 1 });
    for (const v of [-24, 23]) {
      e.back(S.curve(S.pts(-39, v, 0, v + 0.6, 39, v)), shade(c, -0.15), { w: 1.4, len: 16, shadow: 0, gloss: 0.1 });
      e.back(S.curve(S.pts(-39, v + 1.5, 0, v + 2.1, 39, v + 1.5)), shade(c, 0.05), { w: 1.2, len: 16, shadow: 0, gloss: 0.1 });
    }
    hand(e, 'Dear Nell,', -34, -43, 11.4, pen, { w: 1.9, slope: 0.16 });
    hand(e, 'My throat', left, 18, sz, pen, { w: 1.8, slope: 0.16 });
    hand(e, how, left, 34, sz, pen, { w: 1.8, slope: 0.16 });
    scrawl(e, left, left + 52, 47, 2, 10, pen, { w: 1.3, h: 4.4 });
  });
  page(42, -5, 0.07, 0xead6ab, -15.5, 'is worse.', 8.8);
  page(-42, 2, -0.055, 0xf3e6c8, -37, 'is bad.');
  // one muffler, twice round
  const knit = (p: S.Shape, w: number, from = 0): void => {
    const q = S.curve(p, 10), n = Math.floor(q.length / 2 / 5), b = band(q, w);
    felt(e, b, wool, { weave: Weave.Knit, pitch: 2.2, puff: 8, shadow: 1 });
    for (let i = from; i < n; i += 2) { const g = q.slice(i * 10, i * 10 + 8); if (g.length >= 6) e.fabric(band(g, w - 0.6), { color: stripe, weave: Weave.Knit, pitch: 2.2, puff: 6, lift: 0.6, shadow: 0 }); }
    turn(e, b, shade(wool, -0.13), { depth: 6, w: 2, wrap: 0.2 });
    fuzz(e, b, shade(wool, 0.06), { len: 1.7, every: 4.6, w: 1.1 });
  };
  /** Ends in a fringe. */
  const end = (x: number, y: number, a: number): void => { for (let i = -2; i <= 2; i++) twine(e, S.curve(S.pts(x + i * 4.4, y - 3, x + i * 4.7 + a * 7, y + 7, x + i * 5 + a * 13 + (i % 2) * 1.4, y + 14 + (i & 1) * 2)), 2.7, stripe); };
  knit(S.pts(-86, -27, -46, -13, 0, -9, 44, -16, 85, -31), 25);
  // where it goes round the back
  for (const [x, y, s] of [[-85.4, -26.6, 1], [84.4, -30.6, -1]] as const) for (const [d, k] of [[0, -0.22], [2.6, -0.14], [5.4, -0.07]] as const) e.line(x + s * d + s * 4, y - 12.6 + d * 0.3, x + s * d - s * 4.2, y + 12 + d * 0.3, shade(wool, k), { w: 2.8, shadow: 0 });
  knit(S.pts(2, -8, 11, 10, 11, 28, 8, 44), 19, 1);
  end(8, 45, -0.1);
  knit(S.pts(-2, -8, -5, 14, -3, 40, 1, 66), 23, 1);
  end(1, 67, 0.1);
  // the knot
  const knot = S.blob(S.pts(-15, -22, -2, -27, 12, -24, 18, -12, 13, 1, 2, 7, -10, 4, -18, -8), 5);
  felt(e, knot, wool, { weave: Weave.Knit, pitch: 2.2, puff: 11, shadow: 1, angle: 1.2 });
  e.fabric(S.blob(S.pts(-4, -26, 5, -26, 4, -10, 2, 6, -5, 6, -5, -10), 4), { color: stripe, weave: Weave.Knit, pitch: 2.2, puff: 5, lift: 0.7, shadow: 0, angle: 1.2 });
  turn(e, knot, shade(wool, -0.13), { depth: 7, w: 2 });
  for (const p of [S.pts(-13, -17, -8, -8, -6, 3), S.pts(12, -20, 10, -10, 6, 2)]) ink(e, S.curve(p), shade(wool, -0.16), { w: 2.6, even: 0.2, shadow: 0 });
};

/** Printed type: small, clean, no fringe to it. */
const type = (e: Emb, t: string, x: number, y: number, size: number, color: Paint, o: Partial<LetterOpts> = {}): void =>
  letter(e, FONT, t, x, y, { size, color, angle: 1.571, w: 1.1, spacing: 0.78, gloss: 0.4, shadow: 0.05, jitter: 0, align: 'center', ...o });
/** The size at which a word comes out `w` wide. */
const fit = (t: string, w: number): number => (w / measure(FONT, t, 100)) * 100;

/** The rest of the pile has been done as well. The needle is still in this one. */
const programme: Recipe = (e) => {
  const W = 116, H = 138, velvet: Rgb = 0x2d6a5c, gilt: Rgb = 0xd2a04a, print: Rgb = 0x3a3040, red: Rgb = 0xc4332e, at = { x: -14, y: -14, rot: -0.045 };
  for (let i = 10; i > 1; i--) put(e, { x: at.x + i * 1.5 + 2.4 * Math.sin(i * 2.3), y: at.y + i * 2.9, rot: at.rot + 0.02 * Math.sin(i * 1.7 + 1) }, () => {
    const c = i % 2 ? 0xdcc79c : 0xefdfb9;
    paper(e, W, H, { c, puff: 1.6, shadow: 0.8 });
    e.back(S.pts(W / 2 - 1.4, -H / 2 + 6, W / 2 - 1.4, H / 2 - 1.4, -W / 2 + 4, H / 2 - 1.4), shade(c, 0.05), { w: 1.6, len: 15, shadow: 0 });
  });
  put(e, { x: at.x + 20, y: at.y + 5, rot: 0.06 }, () => {
    paper(e, W, H, { c: 0xf0e1bf, puff: 2, shadow: 1 });
    e.back(S.pts(W / 2 - 5, -H / 2 + 5, W / 2 - 5, H / 2 - 5), gilt, { w: 1.7, len: 7, shadow: 0 });
    type(e, 'E', 37.6, 37, fit('LYNETTE', 88), print);
    for (const y of [28.4, 31.6]) e.back(S.pts(33, y + 0.6, 50, y - 0.6), red, { w: 2.2, len: 8, shadow: 0.35 });
  });
  put(e, at, () => {
    paper(e, W, H, { c: 0xf6ead0, puff: 3, shadow: 1 });
    const bx = W / 2 - 4.6, by = H / 2 - 4.6;
    e.back(S.pts(-bx, -by, bx, -by), gilt, { w: 1.7, len: 7, shadow: 0 });
    type(e, 'PROGRAMME', 0, -14, fit('PROGRAMME', 92), print);
    e.back(S.pts(bx, -by, bx, by, -bx, by, -bx, -by), gilt, { w: 1.7, len: 7, shadow: 0 });
    type(e, 'LYNETTE', 0, 37, fit('LYNETTE', 88), print);
    type(e, 'MARSH', 0, 57, fit('MARSH', 70), print);
    // the house curtain, in little
    for (const s of [-1, 1]) {
      const t = S.pts(s * 49, -58, s * 27, -58, s * 31, -48, s * 41, -39, s * 40, -34, s * 50, -32);
      felt(e, t, velvet, { puff: 4, shadow: 0.5 });
      e.satin(t, (x, _y, r) => shade(velvet, 0.09 * Math.sin(x * 0.75) + (r - 0.5) * 0.04), 1.571, { w: 2.6, len: 40, shadow: 0.1 });
      e.satinPath(S.pts(s * 38, -41, s * 49, -39), 4, gilt, { w: 1.8, shadow: 0.4 });
    }
    const pel: S.Shape = [-51, -63, 51, -63];
    for (let i = 4; i >= 0; i--) for (let j = 5; j >= (i ? 1 : 0); j--) pel.push(-51 + (i + j / 5) * 20.4, -54 + Math.sin((j / 5) * Math.PI) * 7);
    felt(e, pel, 0x24584c, { puff: 4, shadow: 0.8 });
    turn(e, pel, 0x3f8372, { depth: 9, toward: -1.57, lay: 1.57, wrap: 0.5, w: 2.6 });
    e.satinPath(pel.slice(4), 3, (_x, _y, r) => shade(gilt, (r - 0.5) * 0.14), { w: 2.15, shadow: 0.4 });
    // put right
    for (const [y0, y1] of [[33, 29], [36.4, 32]] as const) e.back(S.curve(S.pts(-48, y0, -10, y0 - 3, 20, y1 + 1, 49, y1 - 1)), red, { w: 2.2, len: 8, shadow: 0.35 });
    hand(e, 'Linnet', -40, 15, 22, red, { w: 2.7, slope: 0.14, shadow: 0.4, gloss: 0.6 });
    ink(e, S.curve(S.pts(36, 13, 45, 15, 60, 0, 78, 2, 94, 22, 95, 44, 84, 57)), red, { w: 2.2, even: 1, len: 6, shadow: 0.5 });
  });
  put(e, { x: 28, y: 76, rot: -0.74 }, () => needle(e, 60));
};

/** Vanilla. She writes it inside the lid, so that it can be a surprise. */
const ices: Recipe = (e) => {
  const X = -32, T = -6, B = 77, RX = 50, RY = 12, rx = 37, ry = 9, cream: Rgb = 0xf7ecd2, pink: Rgb = 0xe2908a, van: Rgb = 0xf5dfa8;
  seat(e, 2, B + 3, 164, 0x3c2b44);
  // vanilla
  const dome = S.blob(S.pts(X - 46, T + 6, X - 49, -18, X - 40, -34, X - 27, -38, X - 18, -50, X + 2, -56, X + 19, -48, X + 33, -41, X + 47, -24, X + 46, T + 6, X, T + 14), 6);
  felt(e, dome, van, { puff: 28, lift: 1, shadow: 0.9 });
  e.satin(dome, (x, y, r) => { const l = 0.64 - ((x - X) * 0.5 + (y + 24) * 0.9) / 84 + 0.2 * Math.sin((y + x * 0.34) * 0.26) + (r - 0.5) * 0.12; return l > 0.6 ? mix(van, C.milk, clamp01((l - 0.6) * 2.4)) : mix(0xd3a55e, van, clamp01(l * 1.7)); }, -0.3, { w: 2.7, len: 34, gloss: 0.8, shadow: 0.1 });
  for (const p of [S.pts(X - 41, -14, X - 24, -25, X - 4, -27, X + 12, -33, X + 20, -42), S.pts(X - 24, -36, X - 12, -42, X + 2, -43)]) { ink(e, S.curve(p), 0xcfa05a, { w: 3.2, even: 0.1, shadow: 0 }); ink(e, S.curve(p.map((v, i) => v - (i & 1 ? 2.8 : 0))), C.milk, { w: 2.6, even: 0.1, shadow: 0, gloss: 0.8 }); }
  // the spoon that is not a spoon
  put(e, { x: X + 16, y: -34, rot: 0.42 }, () => {
    const sp = S.blob(S.pts(-7, 4, -6.4, -10, -4.6, -22, -6, -36, -8, -46, -5, -56, 2, -57, 7, -50, 7, -38, 4.6, -24, 6, -8, 7, 4), 5);
    felt(e, sp, 0xdcb27a, { puff: 3, shadow: 0.9 });
    e.satin(sp, (_x, _y, r) => shade(0xe0b880, (r - 0.5) * 0.1), 1.5, { w: 2, len: 26, gloss: 0.4, shadow: 0.1 });
  });
  // the tub, in stripes
  const at = (t: number, k: number): readonly [number, number] => [X - Math.cos(t) * (k ? rx : RX), (k ? B - ry : T) + Math.sin(t) * (k ? ry : RY)];
  const body = [...S.arc(X, T, RX, RY, Math.PI, 0, 24), ...S.arc(X, B - ry, rx, ry, 0, Math.PI, 20)];
  e.fabric(body, { color: cream, puff: 14, lift: 0.7, shadow: 1 });
  const N = 11;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI, b = ((i + 1) / N) * Math.PI, q = [...at(a, 0), ...at((a + b) / 2, 0), ...at(b, 0), ...at(b, 1), ...at((a + b) / 2, 1), ...at(a, 1)], u = (i + 0.5) / N, c = rounded(i % 2 ? pink : cream, i % 2 ? 0.8 : 0.6);
    e.satin(q, (_x, _y, r) => shade(c(u), (r - 0.5) * 0.04), Math.atan2(at((a + b) / 2, 1)[1] - at((a + b) / 2, 0)[1], at((a + b) / 2, 1)[0] - at((a + b) / 2, 0)[0]), { w: 2.4, len: 50, gloss: 0.7, shadow: 0.1 });
  }
  hoop(e, X, T, RX + 1.6, RY, 6, rounded(cream, 0.7), 'front', { w: 2 });
  hoop(e, X, B - ry, rx + 0.6, ry, 4.4, rounded(C.delft, 0.8), 'front', { w: 2 });
  // it has been a long first act
  const drip = S.blob(S.pts(X + 16, T + 5, X + 38, T + 1, X + 37, T + 14, X + 34, T + 27, X + 30, T + 28, X + 28, T + 18, X + 23, T + 17, X + 20, T + 21, X + 17, T + 17), 5);
  felt(e, drip, van, { puff: 6, lift: 1.1, shadow: 0.9 });
  e.satin(drip, (x, y, r) => mix(C.milk, 0xe3bd74, clamp01(0.3 + (x - X - 26) / 26 + (y - T - 14) / 40 + (r - 0.5) * 0.2)), 1.5, { w: 2.2, len: 26, gloss: 0.9, shadow: 0.1 });
  // the price
  const lab: S.Shape = [];
  for (let i = 0; i < 80; i++) { const a = (i / 80) * Math.PI * 2, k = 1 + 0.045 * Math.cos(a * 16); lab.push(X - 1 + Math.cos(a) * 29 * k, 38 + Math.sin(a) * 24 * k); }
  felt(e, lab, cream, { puff: 3, shadow: 0.9 });
  e.back(S.ellipse(X - 1, 38, 25, 20, 0, 40), C.delft, { w: 1.8, len: 5, closed: true, shadow: 0 });
  hand(e, '40p', X - 2, 46.4, 21, C.navy, { align: 'center', w: 3.6, shake: 0.6 });
  // the lid
  put(e, { x: 50, y: 43, rot: 0.1 }, () => {
    const tab = S.blob(S.pts(-8, -34, -9, -44, 0, -48, 9, -44, 8, -34), 4), o = S.ellipse(0, 0, 38, 39, 0, 44);
    felt(e, tab, cream, { puff: 2, shadow: 0.9 });
    felt(e, o, 0xf3e4c4, { puff: 3, shadow: 1, weave: Weave.Felt, pitch: 1.1 });
    e.satinPath(S.ellipse(0, 0, 35.4, 36.4, 0, 54), 4.4, (x, y, r) => shade(pink, -0.02 - (x + y) * 0.0012 + (r - 0.5) * 0.05), { w: 2, closed: true, slant: 0, shadow: 0.3 });
    const pen: Rgb = C.navy;
    hand(e, 'THE', 0, -10, 11, pen, { align: 'center', w: 2, shake: 1.6 });
    hand(e, 'BUTLER', 0, 6, 12, pen, { align: 'center', w: 2.1, shake: 1.6 });
    hand(e, 'DID IT', 0, 21, 12, pen, { align: 'center', w: 2.1, shake: 1.6 });
  });
};

/** Greenfly, life size to the rose. `s` is how much of it there is. */
const greenfly = (e: Emb, x: number, y: number, rot: number, s = 1): void => put(e, { x, y, rot, s }, () => {
  const g: Rgb = 0xa9cf5e, dk: Rgb = 0x4f6f2c;
  for (const sd of [-1, 1]) {
    for (const [a, b] of [[-3, -5.4], [0, -0.6], [3.4, 5]] as const) e.line(a, sd * 2.4, b, sd * 7.6, dk, { w: 1.3, shadow: 0.2 });
    e.back(S.curve(S.pts(-5.4, sd * 1, -9, sd * 3.4, -13.4, sd * 3.2)), dk, { w: 1.1, len: 4, shadow: 0.2 });
  }
  const b = S.blob(S.pts(-7, 0, -4, -3, 1, -4.4, 6, -3.2, 8.4, 0, 6, 3.2, 1, 4.4, -4, 3), 5);
  felt(e, b, g, { puff: 4, shadow: 1 });
  e.satin(b, (px, py, r) => shade(g, 0.05 - px * 0.012 - py * 0.016 + (r - 0.5) * 0.05), 1.571, { w: 1.6, gloss: 0.8, shadow: 0.1 });
  for (const sd of [-1, 1]) e.bead(-5, sd * 1.7, 0.95, 0x26301c, { shadow: 0 });
});

/** The card has been signed after all, by somebody who came with it. */
const rose: Recipe = (e) => {
  const X = -16, Y = -33, stem: Rgb = 0x5f7f45, leafc: Rgb = 0x6b9152;
  // leaves first, then the stalk, cut on the slant with the kitchen scissors
  const st = S.curve(S.pts(X + 3, Y + 28, 1, 26, 3, 52, -7, 88), 10);
  for (const [p0, p1, p2, p3, p4, p5] of [[1, 46, -16, 47, -34, 58], [1, 62, 14, 66, 26, 76]] as const) e.back(S.curve(S.pts(p0, p1, p2, p3, p4, p5)), stem, { w: 2.4, len: 9 });
  for (const [x, y, l, w, a] of [[-15, 47, 27, 18, 4.35], [-18, 50, 27, 17, 1.95], [-33, 57, 39, 23, 2.85], [25, 75, 36, 21, 0.12]] as const) foliage(e, x, y, l, w, a, { c: leafc, rib: 0xb7cf8c, w: 2.9, curl: 0.2 });
  e.satinPath(st, (t) => 6.6 - t * 0.6, (_x, _y, r) => shade(stem, (r - 0.5) * 0.1), { w: 2.2, slant: 0.5, shadow: 0.7 });
  for (const [x, y, d] of [[5, 36, 1], [-1.4, 60, -1], [0.6, 74, 1]] as const) e.satin(S.pts(x, y - 4, x + d * 7.4, y - 3.6, x, y + 3.4), 0xa8704c, 0.4, { w: 1.7, shadow: 0.5 });
  // sepals, then the rose: three rounds of petals and a tight middle
  for (const a of [0.1, 0.72, 2.45, 3.02]) e.satin(S.leaf(X + 3, Y + 27, 47, 13, a, 0.38), (_x, _y, r) => shade(leafc, (r - 0.5) * 0.08), a + 0.5, { w: 2.4, shadow: 0.6 });
  const petal = (a: number, r: number, wd: number, dp: number, c: Rgb, w: number): void => {
    const cx = X + Math.cos(a) * r, cy = Y + Math.sin(a) * r * 0.95, co = Math.cos(a), si = Math.sin(a), h = wd / 2;
    const at = (...v: number[]): S.Shape => v.map((_, i) => (i & 1 ? cy + si * v[i - 1]! * dp + co * v[i]! * h : cx + co * v[i]! * dp - si * v[i + 1]! * h));
    const sh = S.blob(at(-0.5, -0.5, -0.14, -1, 0.3, -0.86, 0.52, -0.36, 0.48, 0.06, 0.55, 0.42, 0.3, 0.9, -0.14, 1, -0.5, 0.5), 5);
    felt(e, sh, c, { puff: 10, lift: 1, shadow: 1 });
    turn(e, sh, (_x, _y, q) => shade(c, -0.11 + (q - 0.5) * 0.04), { depth: dp * 0.66, w, spacing: w * 1.72, toward: a + Math.PI, wrap: 0.05 });
    turn(e, sh, (_x, _y, q) => shade(c, 0.07 + (q - 0.5) * 0.04), { depth: dp * 0.42, w, spacing: w * 1.72, toward: a, wrap: 0.3 });
    // the lip, rolled back
    e.satinPath(S.curve(at(0.02, -0.98, 0.32, -0.82, 0.53, -0.34, 0.49, 0.06, 0.56, 0.42, 0.32, 0.88, 0, 0.99)), (t) => 5.8 * Math.sin(0.22 + t * 2.7) ** 0.7, (_x, _y, q) => shade(c, 0.14 + (q - 0.5) * 0.05), { w: 2.6, slant: 0.9, shadow: 0.4 });
  };
  for (const a of [0.15, 1.4, 2.65, 3.95, 5.2]) petal(a, 31, 58, 36, 0xe0918f, 2.8);
  for (const a of [0.8, 2.35, 3.9, 5.5]) petal(a, 17, 42, 28, 0xd57a7f, 2.7);
  for (const a of [0.1, 2.2, 4.3]) petal(a, 7.4, 28, 19, 0xc3616b, 2.45);
  ink(e, S.curve(S.pts(X + 7, Y - 1, X + 1, Y - 8, X - 6, Y - 2, X - 2, Y + 5, X + 4, Y + 2, X + 1, Y - 2)), 0x8d3b4c, { w: 2.8, even: 0.6, len: 6 });
  // the florist's card, if there had been a florist
  put(e, { x: 51.6, y: 30, rot: 0.12 }, () => {
    paper(e, 74, 48, { c: 0xf6ecd4, puff: 3, shadow: 1 });
    e.back(S.rect(-32.6, -19.6, 65.2, 39.2, 2), 0xd2a04a, { w: 1.5, len: 5.4, closed: true, shadow: 0 });
    e.knot(-27, -13, 2.4, C.bark, { shadow: 0 });
  });
  twine(e, S.curve(S.pts(3, 40, 10, 30, 17, 28, 25, 14)), 2.2, C.oat);
  greenfly(e, 2, 50, 1.62, 0.95);
  greenfly(e, 16, -56, -0.5, 0.95);
  greenfly(e, -50, -20, 2.4, 0.95);
  greenfly(e, 56, 33, -0.25, 1.7);
};

/** Held out for the house to see, by somebody in black velvet who used to know him well. */
const coconut: Recipe = (e) => {
  const X = 13, Y = -37, husk = [0x4a2d24, 0x6d4530, 0x92633e, 0xc09159] as const, skin: Rgb = 0xdba888, black: Rgb = 0x3a344c, px = X - 7, py = Y - 6;
  // sleeve, out of the wings
  const arm = S.pts(-45, 45, -9, 70, -18, 87.4, -81, 87.4, -66, 70);
  e.fabric(arm, { color: black, weave: Weave.Velvet, puff: 15, lift: 1, shadow: 1 });
  tube(e, arm, (t) => shade(black, 0.17 * Math.exp(-(((t - 0.2) / 0.13) ** 2)) + 0.05 * Math.exp(-(((t - 0.62) / 0.1) ** 2)) - 0.05 * t), { axis: -0.75, w: 2.4, len: 60, gloss: 0.5, shadow: 0.1 });
  for (const k of [0, 7]) e.satinPath(S.curve(S.pts(-58 - k, 60 + k, -42 - k, 72 + k, -19 - k * 2.6, 82 + k * 0.45)), 3.6, (_x, _y, r) => shade(0xd2a04a, (r - 0.5) * 0.12), { w: 1.9, shadow: 0.5 });
  // four fingers underneath him, one behind another
  const at = (r: number, a: number): [number, number] => [X + Math.cos(a) * r, Y + Math.sin(a) * r];
  const finger = (r: number, a0: number, a1: number, w: number): void => {
    const f = S.curve([...at(r, a0), ...at(r + 2.4, lerp(a0, a1, 0.36)), ...at(r + 2, lerp(a0, a1, 0.68)), ...at(r - 2, a1)], 9), n = f.length, g = Math.atan2(f[n - 1]! - f[n - 5]!, f[n - 2]! - f[n - 6]!);
    ink(e, [...S.curve([...at(r + w * 0.5, a0), ...at(r + 2.6 + w * 0.5, lerp(a0, a1, 0.36)), ...at(r + 2.2 + w * 0.5, lerp(a0, a1, 0.68)), ...at(r - 2 + w * 0.5, a1)], 9)], 0x6b3f35, { w: 3.2, even: 0.9, shadow: 0.6 });
    e.satinPath(f, (t) => w * (t > 0.965 ? 0.62 : t > 0.92 ? 0.88 : 1.02 - 0.12 * t), (x, y, q) => shade(skin, 0.05 - (Math.hypot(x - X, y - Y) - r) * 0.012 - 0.09 * clamp01((x - X) / 70) * clamp01((y - Y) / 60) + (q - 0.5) * 0.05), { w: 2.3, slant: 0.2, shadow: 0.4 });
    for (const u of [0.4, 0.7]) { const [kx, ky] = at(r + 2, lerp(a0, a1, u)), a = lerp(a0, a1, u); e.line(kx - Math.cos(a) * 2.6, ky - Math.sin(a) * 2.6, kx + Math.cos(a) * 3.4, ky + Math.sin(a) * 3.4, shade(skin, -0.14), { w: 1.8, shadow: 0 }); }
    const [nx, ny] = at(r + w * 0.2, a1 + 0.055);
    e.satin(S.xf(S.ellipse(0, 0, 4.4, 2.6, 0, 14), { x: nx, y: ny, rot: g }), 0xf0ccb4, g, { w: 1.7, gloss: 0.9, shadow: 0 });
  };
  const palm = S.blob(S.pts(-46, 47, -36, 26, -26, 2, -8, -4, 12, 12, 10, 40, 2, 52, -8, 62, -14, 72, -30, 62), 6);
  felt(e, palm, skin, { puff: 13, shadow: 1 });
  finger(73.6, 1.75, 0.74, 11.4);
  finger(67.4, 1.8, 0.33, 12.8);
  finger(60, 1.85, -0.03, 13.6);
  finger(51.2, 1.9, -0.3, 13.8);
  e.satin(palm, (x, y, r) => shade(skin, 0.03 - clamp01((y - x * 0.4 - 6) / 74) * 0.06 - 0.09 * Math.exp(-(((x + 21) / 7) ** 2)) + (r - 0.5) * 0.035), -0.75, { w: 2.5, len: 90, shadow: 0.1 });
  // the understudy
  const nut = S.blob(S.pts(X, Y - 46, X + 32, Y - 35, X + 46, Y + 1, X + 33, Y + 34, X, Y + 46, X - 33, Y + 34, X - 47, Y, X - 33, Y - 35), 6);
  felt(e, nut, 0x5a3829, { puff: 40, lift: 1, shadow: 1 });
  const coir = (x: number, y: number, r: number): Rgb => {
    const l = clamp01(0.6 - ((x - X) * 0.6 + (y - Y) * 0.75) / 68 + (r - 0.5) * 0.46) * 3;
    return l < 1 ? mix(husk[0], husk[1], l) : l < 2 ? mix(husk[1], husk[2], l - 1) : mix(husk[2], husk[3], l - 2);
  };
  // the fibres run from pole to pole, as they do: along the shell at the sides, and out in a tuft at either end
  const tilt = -0.2, ct = Math.cos(tilt), sn = Math.sin(tilt);
  const comb = (x: number, y: number): number => {
    const u = (x - X) * ct + (y - Y) * sn, v = (y - Y) * ct - (x - X) * sn, h = Math.sqrt(Math.max(140, 49 * 49 - v * v));
    return Math.atan2(1, (-Math.max(-1, Math.min(1, u / h)) * v) / h) + tilt;
  };
  pelt(e, S.offset(nut, -1.6), coir, comb, { w: 2.9, len: 15, lie: 1.571 + tilt, jitter: 0.2 });
  // the ones that have come adrift
  for (const [a, k, l] of [[-2.55, 0.5, 9], [-2.1, 0.35, 12], [-1.75, 0.5, 14], [-1.5, 0.7, 11], [-1.2, 0.6, 14], [-0.85, 0.8, 9], [2.8, -0.6, 8], [-0.3, 0.7, 7]] as const) { const x = X + Math.cos(a) * 43, y = Y + Math.sin(a) * 43; ink(e, S.curve(S.pts(x - Math.cos(a) * 9, y - Math.sin(a) * 9, x, y, x + Math.cos(a + k) * l * 0.7, y + Math.sin(a + k) * l * 0.7, x + Math.cos(a + k * 2) * l, y + Math.sin(a + k * 2) * l)), 0xc49a66, { w: 2.1, even: 0.5, len: 7, shadow: 0.4 }); }
  // the thumb comes round to the front
  const th = S.curve(S.pts(-30, 42, -36, 22, -31, 4, -18, -10), 9), tn = th.length, tg = Math.atan2(th[tn - 1]! - th[tn - 5]!, th[tn - 2]! - th[tn - 6]!);
  ink(e, th.map((v, i) => v + (i & 1 ? 4 : 7.4)), 0x4a2a24, { w: 3.4, even: 0.8, shadow: 0 });
  e.satinPath(th, (t) => (t > 0.965 ? 9 : t > 0.92 ? 12.4 : 19 - 4.4 * t), (x, y, q) => shade(skin, 0.06 - (x + 34) * 0.005 - (y - 0) * 0.0012 + (q - 0.5) * 0.05), { w: 2.3, slant: 0.2, shadow: 0.7 });
  e.satin(S.xf(S.ellipse(0, 0, 5.6, 3.8, 0, 16), { x: th[tn - 2]! - 2.4, y: th[tn - 1]! + 1, rot: tg }), 0xf3d2bb, tg, { w: 1.8, gloss: 0.9, shadow: 0 });
  for (const [x, y] of [[-34, 15], [-33.6, 18.6]] as const) e.line(x - 4, y + 0.6, x + 4.4, y - 0.8, shade(skin, -0.13), { w: 1.7, shadow: 0 });
  // lace, and a good deal of it
  for (let i = 0; i < 9; i++) {
    const u = (i + 0.5) / 9 - 0.5, a = -0.96 + u * 1.7, x = -29 + u * 36, y = 60 + u * 25, l = 25 - Math.abs(u) * 5;
    e.satin(S.leaf(x - 6, y + 8, l, 13.4, a, 0.8), (sx, sy, r) => shade(C.milk, -0.02 - 0.02 * Math.max(0, (sx - x) * -Math.sin(a) + (sy - y) * Math.cos(a)) + (r - 0.5) * 0.03), a, { w: 2.1, shadow: 0.9 });
    e.back(S.arc(x - 6 + Math.cos(a) * (l - 4), y + 8 + Math.sin(a) * (l - 4), 6, 6, a - 1.5, a + 1.5, 8), 0xfffaf0, { w: 1.7, len: 3, shadow: 0.5 });
  }
  e.satinPath(S.curve(S.pts(-55, 53, -36, 66, -13, 78)), 6.4, (_x, _y, r) => shade(C.cream, (r - 0.5) * 0.06), { w: 2, shadow: 0.7, slant: 0 });
  // and the look on his face
  for (const [x, y, rx, ry] of [[px - 14, py - 8, 7, 8.4], [px + 13, py - 10, 7, 7.8], [px, py + 14.6, 7.4, 8.6]] as const) {
    e.back(S.ellipse(x, y, rx + 1.7, ry + 1.7, 0, 22), 0xb98a57, { w: 2.2, len: 4.4, closed: true, shadow: 0.2 });
    e.satin(S.ellipse(x, y, rx, ry, 0, 20), (_x, sy, r) => shade(0x24181c, clamp01((sy - y) / 10) * 0.12 + (r - 0.5) * 0.03), 0.2, { w: 2, gloss: 0.2, shadow: 0 });
  }
};

/** Three crowns, one sheet with its eyeholes, one helmet in a child's size. The lid gave up years ago. */
const labels: Recipe = (e) => {
  const cane: Rgb = 0xb9834f, navy: Rgb = 0x2f3a5e, gold = metal('brass');
  seat(e, 2, 86, 160, 0x3c2b44, { h: 5, n: 2 });
  e.satin(S.ellipse(0, 2, 78, 12, 0, 36), (_x, _y, r) => shade(0x4a3226, (r - 0.5) * 0.05), 0, { w: 2.4, shadow: 0.3 });
  // the ghost, who has been looking out
  const gh = S.blob(S.pts(-34, 12, -30, -18, -27, -48, -16, -68, 3, -76, 22, -68, 32, -46, 35, -16, 40, 12), 6);
  felt(e, gh, 0xf1e7d3, { weave: Weave.Linen, puff: 18, shadow: 1, pitch: 1.3 });
  turn(e, gh, 0xc7b7bd, { depth: 15, w: 2.2, wrap: 0 });
  for (const [x0, y0, x1, y1, w] of [[-20, -30, -27, 4, 4], [-8, -34, -11, 6, 5], [4, -30, 5, 6, 4], [16, -36, 20, 5, 5], [26, -32, 33, 3, 4]] as const) { const p = S.curve(S.pts(x0, y0, (x0 + x1) / 2 + 1.4, (y0 + y1) / 2, x1, y1)); ink(e, p, 0xcdbcb6, { w, even: 0.1, shadow: 0 }); ink(e, p.map((v, i) => v - (i & 1 ? 0 : 3)), C.milk, { w: 2.6, even: 0.1, shadow: 0 }); }
  for (const [x, y] of [[-9, -46], [13, -48]] as const) {
    e.satin(S.ellipse(x, y, 5.6, 7.4, 0.08, 20), 0x2b2230, 0.2, { w: 1.9, gloss: 0.1, shadow: 0 });
    e.back(S.ellipse(x, y, 7, 8.8, 0.08, 20), 0xb9a88f, { w: 1.6, len: 4, closed: true, shadow: 0 });
  }
  // three kings
  const crown = (x: number, y: number, rot: number, jewel: Rgb): void => put(e, { x, y, rot }, () => {
    const c = S.pts(-25, 0, -29, -20, -17, -10, -11, -25, 0, -11, 11, -25, 17, -10, 29, -20, 25, 0);
    felt(e, c, 0xc58f3c, { puff: 4, shadow: 1 });
    e.satin([...c, ...S.arc(0, 0, 25, 4.6, 0, Math.PI, 10)], (px, _y, r) => shade(gold(clamp01(0.5 + px / 56)), (r - 0.5) * 0.06), 1.571, { w: 2, len: 40, gloss: 1, shadow: 0.2 });
    hoop(e, 0, -1, 25.4, 4.8, 5, gold, 'front', { w: 1.9 });
    for (const [bx, by] of [[-29, -21], [-11, -27], [11, -27], [29, -21]] as const) e.bead(bx, by, 2.9, 0xf0cf7c);
    e.bead(0, -5, 3.4, jewel, { shadow: 0.7 });
    for (const sd of [-1, 1]) e.bead(sd * 13, -6.6, 2.2, C.cream);
  });
  crown(-50, -2, -0.16, C.duck);
  crown(-52, -24, 0.06, 0x8c4a78);
  crown(-47, -45, 0.2, C.duck);
  // the helmet
  put(e, { x: 51, y: 2, rot: 0.14 }, () => {
    const h = S.blob(S.pts(-22, 2, -21, -16, -15, -32, -5, -41, 5, -41, 15, -32, 21, -16, 22, 2), 6);
    felt(e, h, navy, { puff: 22, lift: 1, shadow: 1 });
    e.satin(h, (x, y, r) => shade(navy, 0.13 * Math.exp(-(((x + 9) / 7) ** 2)) - 0.0016 * x + 0.0006 * y + (r - 0.5) * 0.04), 1.571, { w: 2.2, len: 46, gloss: 0.6, shadow: 0.1 });
    e.bead(0, -43, 4, 0xcfd6de);
    e.satinPath(S.curve(S.pts(-29, 1, -14, 6, 0, 7.6, 14, 6, 29, 1)), (t) => 3 + 5 * Math.sin(t * Math.PI), (_x, y, r) => shade(navy, 0.08 - (y - 3) * 0.02 + (r - 0.5) * 0.04), { w: 1.9, shadow: 0.6 });
    e.satin(S.star(0, -13, 10.5, 5.6, 8), (x, y, r) => shade(0xc7ced7, -(x + y + 13) * 0.012 + (r - 0.5) * 0.06), 0.5, { w: 1.7, gloss: 1, shadow: 0.7 });
    e.bead(0, -13, 2.8, C.delft);
  });
  // the hamper
  const front = S.pts(-79, 2, -40, 11, 0, 14, 40, 11, 79, 2, 70, 84, 0, 90, -70, 84);
  wicker(e, front, cane, { every: 11.4, row: 5 });
  hoop(e, 0, 2, 80, 12.6, 8, (t) => shade(0xc99763, 0.08 - t * 0.2), 'front', { w: 3 });
  // and what it says on them
  const lab = (x: number, y: number, rot: number, w: number, h: number, a: string, sa: number, b: string, sb: number): void => {
    twine(e, S.curve(S.pts(x - 3, y - h / 2 - 11, x + 3, y - h / 2 - 4, x, y - h / 2 + 5)), 2);
    put(e, { x, y, rot }, () => {
      const p = S.pts(-w / 2 + 8, -h / 2, w / 2 - 8, -h / 2, w / 2, -h / 2 + 8, w / 2 - 0.6, h / 2, -w / 2, h / 2 - 0.6, -w / 2, -h / 2 + 8);
      e.fabric(p, { color: 0xecd6a8, weave: Weave.Felt, pitch: 1.1, gloss: 0.12, puff: 3, lift: 0.7, shadow: 1 });
      e.knot(0, -h / 2 + 5, 2.3, C.bark);
      hand(e, a, 0, -h / 2 + 8 + sa * 1.12, sa, C.ink, { align: 'center', w: sa * 0.19 });
      hand(e, b, 0, h / 2 - 4.6, sb, C.ink, { align: 'center', w: sb * 0.19 });
    });
  };
  lab(-51, 37, -0.09, 46, 39, 'KINGS', 10.4, '(3)', 10.4);
  lab(50, 36, 0.08, 66, 35, 'POLICEMEN', 8.5, '(SMALL)', 7.8);
  lab(-6, 63, 0.03, 62, 38, 'GHOSTS', 10, '(VARIOUS)', 9);
};

/** The shoe was as much of the leading man as she could get hold of. */
const bear: Recipe = (e) => put(e, { x: 0, y: 1, rot: -0.05 }, () => {
  const fur: Rgb = 0x94603a, dark: Rgb = 0x5f3b2a, pale: Rgb = 0xdcb98a, lin: Rgb = 0xc98f80, satin: Rgb = 0x3f8a92;
  const c = (x: number, y: number, r: number): Rgb => { const l = clamp01(0.62 - (x * 0.5 + (y + 10) * 0.75) / 125 + (r - 0.5) * 0.55); return l < 0.5 ? mix(dark, fur, l * 2) : mix(fur, 0xc79260, (l - 0.5) * 2); };
  // the neck is canvas, and laces on
  const neck = S.pts(-54, 46, 52, 46, 62, 84, 30, 89, 0, 90, -30, 89, -62, 84);
  felt(e, neck, 0xd8c39a, { weave: Weave.Burlap, puff: 6, shadow: 1, pitch: 2 });
  for (const x of [-52, -39, -26, -12, 2, 16, 30, 43, 55]) { e.knot(x, 83.6 - Math.abs(x) * 0.05, 2.6, 0x3a2a2c, { shadow: 0 }); e.back(S.ellipse(x, 83.6 - Math.abs(x) * 0.05, 3, 3, 0, 12), 0xd6a549, { w: 1.9, len: 3, closed: true, gloss: 1, shadow: 0.7 }); }
  const head = S.blob(S.pts(0, -68, 32, -65, 56, -48, 68, -16, 67, 16, 54, 46, 24, 62, -24, 62, -54, 46, -67, 16, -68, -16, -56, -48, -32, -65), 6);
  const muz = S.blob(S.pts(0, -14, 23, -12, 40, 4, 43, 24, 28, 38, 6, 37, 0, 33, -6, 37, -28, 38, -43, 24, -40, 4, -23, -12), 6);
  felt(e, head, dark, { puff: 40, lift: 1, shadow: 1 });
  pelt(e, S.offset(head, -1), c, (x, y) => Math.atan2(y - 4, x * 1.15), { w: 3.7, len: 14, lie: 1.57, jitter: 0.3, but: S.offset(muz, -5) });
  // ears, sewn on afterwards, not quite level
  for (const [s, ex, ey] of [[-1, -52, -61], [1, 54, -58]] as const) {
    const ear = S.ellipse(ex, ey, 23, 22, 0, 26), inner = S.ellipse(ex - s * 2, ey + 3, 12, 12, 0, 22);
    felt(e, ear, dark, { puff: 10, shadow: 1 });
    pelt(e, S.offset(ear, -1), c, (x, y) => Math.atan2(y - ey - 6, x - ex + s * 4), { w: 3.2, len: 11, lie: -1.57 - s * 0.6, jitter: 0.3, but: S.offset(inner, -2) });
    e.satin(inner, (_x, y, r) => shade(lin, -0.05 - (y - ey) * -0.006 + (r - 0.5) * 0.05), 1.3, { w: 2.2, shadow: 0.2 });
    for (let i = 0; i < 7; i++) { const x = ex - s * (22 - i * 4.4), y = ey + 15 + i * 1.6 - Math.abs(i - 3) * 1.2; e.line(x, y + 5, x + s * 1.6, y - 6, c(x, y, e.rnd()), { w: 3.2, shadow: 0.3 }); }
  }
  // one good strong seam up the middle
  for (let i = 0; i < 6; i++) e.line(-5 + (i % 2), -63 + i * 7.2, 5 - (i % 2), -61.6 + i * 7.2, C.cream, { w: 2.3, shadow: 0.5 });
  // eyes, off two different coats
  e.button(-28, -25, 9.4, 0x2a1f20, 4, 0.3, C.honey, { shadow: 1 });
  e.button(28, -27, 11, 0x4b2f22, 2, 0.35, C.honey, { shadow: 1 });
  // the mouth, and what is in it: heel one side, toe the other, as a dog brings a slipper
  const jaw = S.blob(S.pts(-32, 40, 0, 46, 32, 40, 32, 58, 17, 74, 0, 77, -17, 74, -32, 58), 6);
  felt(e, jaw, shade(pale, -0.06), { puff: 14, shadow: 0.9 });
  turn(e, jaw, shade(pale, -0.2), { depth: 11, w: 2.5, wrap: 0 });
  felt(e, S.blob(S.pts(-30, 30, 0, 32, 30, 30, 32, 48, 18, 62, 0, 65, -18, 62, -32, 48), 6), 0x4a222b, { puff: 6, lift: -0.6, shadow: 0.2 });
  put(e, { x: 3, y: 53, rot: 0.09 }, () => {
    const up = [...S.curve(S.pts(-51, -13, -57, -2, -55, 13)), ...S.curve(S.pts(-30, 12.4, 0, 13, 42, 14.4, 64, 12.6)), ...S.curve(S.pts(70, 6, 62, -4, 44, -9.4, 26, -14, 12, -22, 2, -31, -12, -33, -20, -22, -30, -14, -42, -11.6))];
    e.satin(S.pts(-55, 12, -35, 12, -38, 27, -55, 27), (x, _y, r) => shade(C.madder, 0.05 - (x + 55) * 0.007 + (r - 0.5) * 0.06), 1.571, { w: 2.1, shadow: 1 });
    e.line(-56, 27.4, -37, 27.4, 0x43302c, { w: 2.6, shadow: 0.7 });
    felt(e, up, satin, { puff: 12, shadow: 1 });
    e.satin(up, (x, y, r) => shade(satin, 0.13 - clamp01((y + 16) / 30) * 0.2 + 0.1 * Math.exp(-(((x - 47) / 9) ** 2)) + 0.06 * Math.exp(-(((x + 50) / 6) ** 2)) + (r - 0.5) * 0.04), 0.2, { w: 2.3, len: 26, gloss: 1, shadow: 0.1 });
    ink(e, S.curve(S.pts(-34, 14, 0, 15.4, 42, 16.4, 67, 13)), 0x4b3329, { w: 3.6, even: 0.9, shadow: 0.7 });
    ink(e, S.curve(S.pts(-32, -13, -27, -2, -26, 11)), shade(satin, -0.2), { w: 1.9, even: 0.5, shadow: 0 });
    e.satinPath(S.curve(S.pts(-27, -3, -8, -9, 6, -10, 22, -7)), 8, C.cream, { w: 1.9, slant: 0.05, shadow: 0.7 });
    e.satinPath(S.pts(-9, -18, 9, -19, 10, -1, -8, 0), 4.6, (x, y, r) => shade(0xe3b04a, 0.08 - (x + y + 12) * 0.008 + (r - 0.5) * 0.1), { w: 1.9, closed: true, gloss: 1, shadow: 1 });
    e.line(0.4, -18, 1, -1, 0xf2d183, { w: 2.4, gloss: 1, shadow: 0.7 });
  });
  // the top half of the smile goes over it
  felt(e, muz, pale, { puff: 22, lift: 1, shadow: 1 });
  turn(e, muz, shade(pale, -0.12), { depth: 14, w: 2.6, wrap: 0 });
  turn(e, muz, shade(pale, 0.07), { depth: 11, w: 2.4, toward: LIT });
  ink(e, S.curve(S.pts(0, 6, 1, 20, 0, 32)), dark, { w: 2.8, even: 0.6 });
  for (const s of [-1, 1]) for (const [x, y] of [[15, 15], [24, 21], [27, 11]] as const) e.knot(s * x, y, 1.5, 0x7d5638, { shadow: 0 });
  e.satin(S.blob(S.pts(-18, -10, 0, -15, 18, -10, 14, 3, 0, 10, -14, 3), 6), (x, y, r) => shade(0x2f2329, 0.24 * Math.exp(-(((x + 5) / 6) ** 2) - ((y + 8) / 2.6) ** 2) + (r - 0.5) * 0.03), 0, { w: 2.2, gloss: 1, shadow: 0.8 });
  for (const [x, l] of [[-29, 15], [-18, 9], [15, 9], [27, 15]] as const) e.satin(S.pts(x - 4.4, 33, x + 4.4, 33, x + 0.6, 34 + l), (_x, _y, r) => shade(C.milk, (r - 0.5) * 0.05), 1.571, { w: 2, shadow: 1 });
});

/** Second Milkmaid and the flautist. */
const milkmaid: Recipe = (e) => {
  const ground: Rgb = 0xf6ead2, check: Rgb = 0xd98a86, rib: Rgb = 0x4f86a0, X = -38, Y = -17;
  const cloth = { color: ground, weave: Weave.Linen, print: Print.Gingham, color2: check, scale: 10, lift: 1, shadow: 1, pitch: 1.2 };
  // the flute
  put(e, { x: 1, y: 68, rot: -0.1 }, () => {
    const st = metal('steel'), ring = (x: number, w: number): void => void e.satinPath(S.pts(x, -7, x, 7), w, (_x, y, r) => st(clamp01(0.5 + y / 15 + (r - 0.5) * 0.1)), { w: 1.7, gloss: 1, shadow: 0.7 });
    tube(e, S.rect(-88, -5.6, 174, 11.2, 3), st, { axis: 0, w: 2.1, len: 44, gloss: 1, shadow: 1 });
    for (const x of [-52, 62, 82]) ring(x, 4);
    e.satin(S.ellipse(-70, -3, 9.4, 5.4, 0, 18), (_x, y, r) => st(clamp01(0.36 + (y + 3) / 14 + (r - 0.5) * 0.1)), 0, { w: 1.7, gloss: 1, shadow: 0.9 });
    e.satin(S.ellipse(-70, -3.4, 4, 2.2, 0, 12), 0x2f2b3b, 0, { w: 1.4, shadow: 0 });
    for (const x of [2, 13, 24, 37, 48, 72]) { e.button(x, -3.6, 5.4, 0xd5dce3, 2, 0, null, { gloss: 1, shadow: 1 }); e.bead(x, -3.8, 2.7, 0xf6f7f6, { shadow: 0.2 }); }
  });
  // the curtain at the back of the neck
  for (const p of S.resample(S.curve(S.pts(4, 31, 38, 29, 68, 12)), 9.4)) { const a = Math.atan2(p.ty, p.tx) + 1.32, sh = S.leaf(p.x - 2, p.y - 6, 27, 15, a, 0.78); e.satin(sh, (x, y, r) => shade(ground, -0.02 - ((x - p.x) * p.tx + (y - p.y) * p.ty) * 0.011 + (r - 0.5) * 0.04), a, { w: 2.2, shadow: 0.8 }); }
  // crown, a good deal of it, gathered into the band
  const crown = S.blob(S.pts(6, -70, 30, -83, 58, -77, 80, -52, 84, -18, 72, 13, 44, 30, 10, 34), 6), brim = S.blob(S.pts(-46, -72, -16, -83, 12, -74, 28, -44, 31, -12, 24, 20, 4, 40, -26, 40), 6);
  e.fabric(crown, { ...cloth, puff: 30, angle: 0.3 });
  ink(e, crown, 0xa8696a, { closed: true, w: 2.3, even: 0, shadow: 0 });
  e.fabric(brim, { ...cloth, puff: 16, angle: -0.2 });
  const seam = S.curve(S.pts(-10, -81, 13, -72, 28, -44, 31, -12, 24, 20, 2, 39));
  e.satinPath(seam, (t) => 8.4 * Math.sin(0.35 + t * 2.44) ** 0.6, (_x, y, r) => shade(rib, 0.06 - (y + 20) * 0.0009 + (r - 0.5) * 0.06), { w: 2.1, shadow: 0.8, gloss: 0.9 });
  S.resample(seam, 8.6).forEach((p, i) => {
    const l = [22, 13, 27, 16, 24][i % 5]!, x = p.x + p.ty * 4.6, y = p.y - p.tx * 4.6, a = Math.atan2(-p.tx, p.ty);
    if (pointInPolygon(x + Math.cos(a) * (l + 7), y + Math.sin(a) * (l + 7), crown)) ink(e, S.curve(S.pts(x, y, x + Math.cos(a - 0.12) * l * 0.5, y + Math.sin(a - 0.12) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l)), 0xb0726f, { w: 2.3, even: 0.1, shadow: 0 });
  });
  // inside, where she was: dark, and then the lining, on the side the lamp gets at
  const o = S.ellipse(X, Y, 31, 50, -0.12, 44);
  felt(e, o, 0x3f2c3c, { puff: 14, lift: -0.7, shadow: 0 });
  for (const [d, c, st] of [[0.56, 0x7a5262, 3.6], [0.36, 0xb8838a, 3.1], [0.2, 0xebc4b4, 2.7]] as const) for (const p of edge(o, st)) {
    const k = clamp01((p.nx * 0.85 + p.ny * 0.62 + 0.62) / 1.5), l = (d * k ** 0.8 + 0.05) * (0.8 + 0.4 * e.rnd()) * 46;
    if (l > 4) e.line(p.x, p.y, p.x - (p.nx + 0.25) * l * 0.95, p.y - p.ny * l, shade(c, (e.rnd() - 0.5) * 0.05), { w: 2.4, shadow: 0.1 });
  }
  // frill
  edge(S.ellipse(X, Y, 33, 52, -0.12, 60), 8.2).forEach((p, i) => { const a = Math.atan2(p.ny, p.nx) + 0.16 * Math.sin(i * 2.4), l = 18 + 2.4 * Math.sin(i * 1.7), sh = S.leaf(p.x - p.nx * 4, p.y - p.ny * 4, l, 14.4, a, 0.76); e.satin(sh, (x, y, r) => shade(C.milk, -0.03 - 0.013 * Math.max(0, (x - p.x) * -p.ny + (y - p.y) * p.nx) * (p.nx + p.ny > 0 ? 1.3 : 0.8) + (r - 0.5) * 0.03), a, { w: 2.4, shadow: 0.8 }); });
  e.chain(S.ellipse(X, Y, 32, 51, -0.12, 60), shade(rib, 0.1), 6, { closed: true, w: 2, shadow: 0.5 });
  // tied
  const K = [-33, 60] as const, ribbon = (p: S.Shape, w: number | ((t: number) => number), d = 0): void => void e.satinPath(S.curve(p), w, (x, y, r) => shade(rib, d + 0.05 * Math.sin(x * 0.24 + y * 0.17) + (r - 0.5) * 0.05), { w: 2, slant: 0.15, shadow: 0.8, gloss: 0.9 });
  ribbon(S.pts(-56, 26, -47, 43, K[0] - 2, K[1]), 8, -0.05);
  ribbon(S.pts(-12, 30, -20, 45, K[0] + 2, K[1]), 8, -0.03);
  for (const d of [-4.6, 4.6]) ribbon(S.pts(K[0] + d, K[1] - 5, K[0] + d * 1.2, K[1] + 4, K[0] + d, K[1] + 13), 8.4, -0.04);
  ribbon(S.pts(K[0] - 2, K[1] + 4, K[0] - 16, K[1] + 14, K[0] - 28, K[1] + 27), (t) => 8 + t * 4);
  ribbon(S.pts(K[0] + 3, K[1] + 4, K[0] + 12, K[1] + 16, K[0] + 14, K[1] + 28), (t) => 8 + t * 4);
  for (const s of [-1, 1]) {
    const l = S.blob([K[0], K[1] - 2, K[0] + s * 13, K[1] - 15, K[0] + s * 29, K[1] - 15 + s * 2, K[0] + s * 32, K[1] - 2, K[0] + s * 24, K[1] + 8, K[0] + s * 11, K[1] + 5], 6);
    felt(e, l, rib, { weave: Weave.Silk, puff: 8, shadow: 1 });
    e.satin(l, (x, y, r) => shade(rib, 0.11 - 0.1 * Math.exp(-(((x - K[0]) / 11) ** 2)) - (y - K[1]) * 0.005 + (r - 0.5) * 0.05), 0.25 * s, { w: 2, len: 34, gloss: 0.9, shadow: 0.1 });
  }
  e.satin(S.blob(S.pts(K[0] - 7, K[1] - 7, K[0] + 6, K[1] - 8, K[0] + 8, K[1] + 5, K[0] - 6, K[1] + 7), 5), (_x, y, r) => shade(rib, 0.06 - (y - K[1]) * 0.014 + (r - 0.5) * 0.05), 0.15, { w: 2, shadow: 1, gloss: 0.9 });
};

/** It is her line for one night only, and she means them to have it. */
const prompter: Recipe = (e) => {
  const print: Rgb = 0x4a4152, gold = (y0: number, y1: number) => (_x: number, y: number, r: number): Rgb => mix(0xf8dc92, 0xd2902f, clamp01((y - y0) / (y1 - y0) + (r - 0.5) * 0.3));
  seat(e, 0, 84, 160, 0x3c2b44, { h: 5, n: 2 });
  // the book, open at the sad part
  const cover = S.pts(-86, 6, -4, 12, 84, 4, 90, 82, 6, 90, -90, 84);
  e.fabric(cover, { color: 0x2f5b4c, weave: Weave.Linen, puff: 4, shadow: 1, pitch: 1.3 });
  for (const [x0, x1, k] of [[-82, -1, 1], [81, -1, -1]] as const) for (let j = 2; j >= 0; j--) {
    const y = -4 + j * 2.6, p = [...S.curve(S.pts(x1, y + 12, lerp(x1, x0, 0.2), y + 3, lerp(x1, x0, 0.5), y + 0.5, x0 - k * j, y + 5)), ...S.curve(S.pts(x0 - k * (3 + j), y + 78, lerp(x1, x0, 0.5), y + 74, lerp(x1, x0, 0.2), y + 77, x1, y + 85))];
    e.fabric(p, { color: j ? 0xdcc9a0 : 0xf6ebd3, weave: Weave.Felt, puff: j ? 1 : 7, lift: 0.6, shadow: 0.7, pitch: 1.1 });
  }
  const row = (x: number, y: number, l: number, side: number): void => void e.back(S.curve(S.pts(x, y + 2.6 * side * -1, x + l * 0.5, y, x + l, y + 2.6 * side)), print, { w: 1.9, len: 9.2, shadow: 0, gloss: 0.2 });
  for (let i = 0; i < 6; i++) { e.line(-74, 15 + i * 10.4, -66, 14.6 + i * 10.4, C.madder, { w: 2.6, shadow: 0 }); row(-60, 13.4 + i * 10.4, [44, 38, 46, 24, 42, 30][i]!, 0.35); }
  for (const [i, l] of [[0, 48], [1, 40]] as const) { e.line(12, 17 + i * 10.4, 20, 16.4 + i * 10.4, C.madder, { w: 2.6, shadow: 0 }); row(26, 15.4 + i * 10.4, l, -0.35); }
  ink(e, S.curve(S.pts(-1, 10, 1, 40, -1, 84)), 0xb59c78, { w: 3, even: 0.6, shadow: 0 });
  // the line itself
  type(e, 'alas', 39, 45.4, 14.6, print);
  // and how it was given
  const st = { angle: 1.571, gloss: 0.9, shadow: 0.7, align: 'center' as const, outline: 0x4a2436, outlineW: 2.1 };
  for (const [t, x, y, size, rot, w] of [['A', -66, 3, 42, -0.22, 2.3], ['L', -37, -10, 51, -0.12, 2.6], ['A', -1, -17, 60, -0.04, 1.49], ['S', 39, -18, 70, 0.07, 1.86], ['!', 71, -12, 80, 0.16, 2.9]] as const) put(e, { x, y, rot }, () => letter(e, FONT, t, 0, 0, { ...st, w, size, color: gold(-size * 0.7, 0), outlineW: t === '!' ? 2.6 : 2.1 }));
  // the management has written something next to it
  const lead: Rgb = 0x625d5e;
  ink(e, S.curve(S.pts(55, 33.4, 39, 31, 23, 35.4, 21, 43.6, 36, 50, 55, 47, 60, 39.6, 53, 32.8, 45, 31.4)), lead, { w: 2, even: 0.6, len: 8.4, shadow: 0, gloss: 0.1 });
  for (const d of [0, 1.1]) hand(e, 'less!', 22 + d, 67.6 + d * 0.5, 16.4, (_x, _y, r) => shade(lead, (r - 0.5) * 0.12), { w: 2.3, slope: 0.16, shake: 1.2, gloss: 0.1, shadow: 0 });
};

/** The other half of the villainy is waiting in the wings, with a cold lip. */
const moustache: Recipe = (e) => {
  const silk: Rgb = 0x3b3648, hair = [0x231c26, 0x3b2f38, 0x5c4a50, 0x8a7476] as const;
  const hat = (x: number, y: number, rot: number, s: number, rib: Rgb): void => put(e, { x, y, rot, s }, () => {
    const crown = [...S.curve(S.pts(-27, 0, -28, -22, -32, -52)), ...S.arc(0, -52, 32, 7, Math.PI, Math.PI * 2, 14), ...S.curve(S.pts(32, -52, 28, -22, 27, 0)), ...S.arc(0, 0, 27, 6, 0, Math.PI, 12)];
    const brim = [...S.curve(S.pts(-46, -8, -34, -5, 0, -8, 34, -5, 46, -8)), ...S.curve(S.pts(47, -2, 30, 8, 0, 11, -30, 8, -47, -2))];
    felt(e, brim, silk, { puff: 4, shadow: 1 });
    felt(e, crown, silk, { puff: 20, shadow: 0.9 });
    e.satin(crown, (px, _y, r) => shade(silk, 0.34 * Math.exp(-(((px + 13) / 5) ** 2)) + 0.12 * Math.exp(-(((px - 19) / 5) ** 2)) - 0.05 + (r - 0.5) * 0.05), 1.571, { w: 2.3, len: 50, gloss: 1, shadow: 0.1 });
    e.satin(S.ellipse(0, -52, 31, 6.4, 0, 26), (px, _y, r) => shade(silk, 0.1 - px * 0.002 + (r - 0.5) * 0.04), 0, { w: 2, gloss: 0.8, shadow: 0.1 });
    hoop(e, 0, -9, 28.4, 6, 9, rounded(rib, 1), 'front', { w: 2 });
    e.satin([...S.curve(S.pts(-47, -7, -34, -1, 0, 3, 34, -1, 47, -7)), ...S.curve(S.pts(48, -2, 30, 9, 0, 12, -30, 9, -48, -2))], (px, py, r) => shade(silk, 0.24 * Math.exp(-(((px + 20) / 14) ** 2)) - (py - 2) * 0.008 + (r - 0.5) * 0.04), 0, { w: 2.1, len: 30, gloss: 1, shadow: 0.5 });
  });
  /** One wing of it, from under the nose to the curl. */
  const upper = S.curve(S.pts(1, -8, 10, -13, 24, -10, 38, -2, 50, -1, 58, -9, 56, -19, 48, -20), 9), lower = S.curve(S.pts(1, 5, 12, 13, 28, 14, 44, 10, 58, 2, 64, -11, 59, -23, 48, -25), 9);
  // round the back, at a run
  const way = S.resample(S.curve(S.pts(-22, 74, 6, 79.4, 36, 79.4, 63, 71, 78.6, 52, 78, 32, 70, 18)), 15.5);
  way.forEach((p, i) => {
    const sd = i % 2 ? 1 : -1;
    put(e, { x: p.x - p.ty * 5.4 * sd, y: p.y + p.tx * 5.4 * sd, rot: Math.atan2(p.ty, p.tx) + sd * 0.14 }, () => {
      const sole = S.blob(S.pts(-1, -2, 3, -4.2, 8.4, -4, 11, -0.6, 9, 2.8, 4, 3.2, -1, 2), 4), heel = S.ellipse(-6, 0, 3.2, 2.7, 0, 12);
      // on felt the colour of the dust, or they would be lost on a pale cloth
      for (const q of [sole, heel]) felt(e, S.offset(q, 1.5), 0x6f5c74, { puff: 1.4, shadow: 0.3 });
      e.satin(sole, C.cream, 0.1, { w: 1.9, shadow: 0.4 });
      e.satin(heel, C.cream, 0, { w: 1.8, shadow: 0.4 });
    });
  });
  hat(54, -31, 0.14, 0.7, 0x7d4a6e);
  put(e, { x: 55, y: -7, rot: 0.08, s: 0.54 }, () => {
    for (const [d, c] of [[1.9, 0x6f5c74], [0, C.cream]] as const) for (const s of [1, -1]) e.run([...upper, ...S.curve(S.pts(48, -25, 59, -23, 64, -11, 58, 2, 44, 10, 28, 14, 12, 13, 1, 5), 9)].map((v, j) => (j & 1 ? v + d : v * s + d * 0.6)), c, { w: 3.6, len: 6.8, gap: 5, shadow: d ? 0 : 0.2 });
  });
  hat(-27, -11, -0.1, 0.95, 0x2d6a5c);
  put(e, { x: -14.5, y: 38, rot: -0.05, s: 1.12 }, () => {
    // hand-knotted on net, which is how you can tell
    for (const s of [1, -1]) e.fabric(S.offset([...upper, ...lower.map((_, j) => lower[lower.length - 2 - (j & ~1) + (j & 1)]!)].map((v, j) => (j & 1 ? v : v * s)), 2.8), { color: 0xe2cfb2, weave: Weave.Linen, puff: 1, pitch: 1.6, shadow: 0.9 });
    for (const s of [1, -1]) {
      const n = 11, m = upper.length / 2;
      for (let j = 0; j < n; j++) {
        const v = j / (n - 1), p: S.Shape = [];
        for (let k = 0; k < m; k++) p.push(s * lerp(upper[k * 2]!, lower[k * 2]!, v), lerp(upper[k * 2 + 1]!, lower[k * 2 + 1]!, v));
        ink(e, p, (_x, _y, r) => { const t = clamp01(0.62 - v * 0.8 + (s < 0 ? 0.08 : 0) + (r - 0.5) * 0.6); return t < 0.5 ? mix(hair[0], hair[1], t * 2) : mix(hair[1], hair[3], (t - 0.5) * 1.5); }, { w: 3, even: 0.5, len: 11, gloss: 0.8, shadow: 0.4 });
      }
    }
  });
};

/** It has been put there with some care, so that the ribbon at the neck will be warm as well. */
const vest: Recipe = (e) => {
  const iron: Rgb = 0x7f9a92, wool: Rgb = 0xf6ecd8, gilt: Rgb = 0xd2a04a, plum: Rgb = 0x7a3f5c;
  seat(e, 0, 86, 160, 0x3c2b44, { h: 5, n: 2 });
  // radiator: thick with paint, and scalding
  for (const y of [34, 73]) e.satin(S.rect(-78, y - 4.5, 154, 9), (_x, sy, r) => shade(iron, -0.1 - (sy - y) * 0.015 + (r - 0.5) * 0.04), 0, { w: 2.4, len: 60 });
  for (const x of [-62, 56]) e.satinPath(S.pts(x, 82, x, 90), 13, shade(iron, -0.14), { w: 2.2 });
  for (let i = 0; i < 6; i++) {
    const c = S.rect(-80 + i * 26.4, 21, 22, 65, 10.4);
    felt(e, c, iron, { puff: 12, lift: 1, shadow: 1 });
    tube(e, c, rounded(iron, 1.15), { w: 2.6, len: 70, shadow: 0.1, gloss: 0.8 });
  }
  e.satinPath(S.pts(76, 73, 85, 73), 7, (_x, _y, r) => shade(gilt, (r - 0.5) * 0.1), { w: 2, gloss: 1 });
  e.button(86, 66, 6.4, 0x8d5133, 2, 1.2, null, { shadow: 1 });
  // the card
  put(e, { x: -32, y: -33, rot: -0.05 }, () => {
    e.fabric(S.pts(42, -54, 57, -47, 56, 57, 42, 56), { color: 0xd3c096, weave: Weave.Felt, puff: 2, shadow: 1, pitch: 1.1 });
    paper(e, 94, 113, { c: C.milk, puff: 3, shadow: 1 });
    e.back(S.rect(-42, -51.4, 84, 102.8, 4), gilt, { w: 1.8, len: 5.3, closed: true, shadow: 0 });
    // the horseshoe, the right way up, or it all runs out
    const hs = S.curve(S.pts(-12, -43, -22, -31, -25, -14, -16, 1, 0, 7, 16, 1, 25, -14, 22, -31, 12, -43), 8), steel = metal('steel'), q = S.resample(hs, 1);
    e.fabric(band(hs, 13), { color: 0x8a95a4, weave: Weave.Silk, puff: 6, lift: 1, shadow: 0.9, gloss: 1 });
    e.satinPath(hs, 12.4, (x, y, r) => steel(clamp01(0.42 + (x + y + 16) / 110 + (r - 0.5) * 0.12)), { w: 2.3, gloss: 1, shadow: 0.2, slant: 0 });
    for (const u of [0.1, 0.22, 0.34, 0.66, 0.78, 0.9]) { const g = q[Math.floor(u * (q.length - 1))]!, a = Math.atan2(g.ty, g.tx); e.satin(S.ellipse(g.x, g.y, 2.7, 2, a, 12), 0x3a3646, a, { w: 1.6, shadow: 0 }); }
    // four leaves
    ink(e, S.curve(S.pts(0, -18, 1, -11, 6, -6)), 0x5d7c44, { w: 2.2, even: 0.8 });
    for (const a of [-0.72, 0.85, 2.42, 3.98]) { const h = S.xf(S.heart(0, -7.8, 6.6, 24), { x: 0.4, y: -19, rot: a }); felt(e, h, 0x6f9354, { puff: 3, shadow: 0.7 }); e.satin(h, (_x, _y, r) => shade(0x6f9354, 0.04 + (r - 0.5) * 0.06), a - 1.1, { w: 1.9, shadow: 0.1 }); e.line(0.4, -19, 0.4 + Math.sin(a) * 9, -19 - Math.cos(a) * 9, 0xb3c494, { w: 1.5, shadow: 0 }); }
    type(e, 'GOOD', 0, 28, fit('GOOD', 60), plum);
    type(e, 'LUCK', 0, 46, fit('LUCK', 60), plum);
  });
  // the vest, by its shoulders, with the neck open to let the heat in
  const v = [...S.curve(S.pts(27, 15, 28, 30, 25, 41, 20, 48)), ...S.curve(S.pts(19, 84, 48, 88, 77, 83)), ...S.curve(S.pts(75, 47, 69, 40, 67, 29, 67, 14)), ...S.curve(S.pts(57, 13, 56, 24, 47, 32, 38, 25, 37, 14))];
  e.fabric(v, { color: wool, weave: Weave.Knit, puff: 10, lift: 0.95, shadow: 1, pitch: 2 });
  turn(e, v, 0xcbb291, { depth: 9, w: 2.5, spacing: 2.7, wrap: 0.1 });
  for (let x = 23; x < 75; x += 5.2) e.line(x, 77, x - 0.2, 84.6 + 1.6 * Math.sin(((x - 19) / 58) * 3.1), 0xd6c1a0, { w: 1.9, shadow: 0 });
  ink(e, S.curve(S.pts(37, 15, 38, 26, 47, 33.4, 56, 25, 57, 14)), C.milk, { w: 3, even: 1, len: 8.6 });
  for (const s of [-1, 1]) { const x0 = s < 0 ? 26.6 : 67.4; ink(e, S.curve(S.pts(x0, 16, x0 + s, 30, x0 + s * 3.6, 41, x0 + s * 7.4, 47)), C.milk, { w: 2.6, even: 0.8, len: 8.6 }); }
  for (const s of [-1, 1]) { e.satin(S.leaf(47, 36, 10, 6.4, s < 0 ? 3.4 : -0.26, 0.66), 0xd4867f, s * 0.2 + 1.2, { w: 1.7, shadow: 0.6 }); ink(e, S.curve(S.pts(47, 36, 47 + s * 3, 41, 47 + s * 5, 47)), 0xd4867f, { w: 2, even: 0.8, len: 4 }); }
  e.knot(47, 36, 2.4, 0xd4867f);
  // heat, which can be seen, if somebody has gone to the trouble
  for (const [x, h, g] of [[33, 50, 1], [53, 62, -1], [73, 47, 1]] as const) {
    const p: S.Shape = [];
    for (let i = 0; i <= 26; i++) { const u = i / 26; p.push(x + Math.sin(u * 6.9) * (4 + 2.6 * u) * g, 7 - u * h); }
    ink(e, p.map((z, i) => z + (i & 1 ? 1.2 : 1.8)), 0x7a4650, { w: 3.6, even: 0.2, shadow: 0, len: 10 });
    ink(e, p, (_x, y) => mix(0xcf7148, 0xf0d48a, clamp01((7 - y) / h)), { w: 4.6, even: 0.2, shadow: 0.2, gloss: 0.7, len: 10 });
  }
};

/** A hand with a needle in it, coming from the right: the point is at (0,0). Thimble on the middle finger, cardigan, no ring. */
const sewing = (e: Emb): void => {
  const skin: Rgb = 0xdba888, wool: Rgb = 0x5d7a55, tone = (y0: number) => (_x: number, y: number, r: number): Rgb => shade(skin, 0.03 - (y - y0) * 0.012 + (r - 0.5) * 0.05);
  const sleeve = S.pts(68, -26, 89, -30, 90, 17, 70, 14);
  e.fabric(sleeve, { color: wool, weave: Weave.Knit, pitch: 1.8, puff: 9, shadow: 1 });
  for (let y = -23; y < 14; y += 4.6) e.line(66, y, 75, y - 0.8, shade(wool, 0.07), { w: 2.6, shadow: 0.4 });
  const back = S.blob(S.pts(36, -32, 52, -35, 69, -26, 71, 10, 56, 19, 40, 16, 34, -4), 6);
  const finger = (p: S.Shape, w0: number, w1: number, y0: number): void => {
    const q = S.curve(p);
    ink(e, q.map((v, i) => v + (i & 1 ? w1 * 0.55 : 0.4)), shade(skin, -0.27), { w: 2.6, even: 0.7, shadow: 0 });
    e.satinPath(q, (t) => lerp(w0, w1, t) * (t > 0.93 ? 0.8 : 1), tone(y0), { w: 2.25, slant: 0.2, shadow: 0.5 });
  };
  // two that are not needed, folded away
  finger(S.pts(48, -30, 32, -36, 27, -28), 10, 8, -32);
  felt(e, back, shade(skin, -0.04), { puff: 11, shadow: 1 });
  turn(e, back, shade(skin, -0.13), { depth: 13, w: 2.5, wrap: 0 });
  turn(e, back, shade(skin, 0.06), { depth: 8, w: 2.4, toward: LIT });
  finger(S.pts(50, -25, 32, -29, 20, -17), 11, 8.6, -24);
  const st = metal('steel');
  e.satinPath(S.pts(27, -25, 17.4, -13.6), (t) => 12 - t * 2, (_x, y, r) => st(clamp01(0.5 + (y + 20) / 15 + (r - 0.5) * 0.12)), { w: 1.8, slant: 0, gloss: 1, shadow: 0.9 });
  put(e, { x: 0, y: 0, rot: -0.46 }, () => needle(e, 34));
  finger(S.pts(52, 10, 34, 9, 20, -3), 11.4, 9.4, 4);
  finger(S.pts(50, -13, 32, -15, 17, -7), 11, 8.4, -12);
  e.satin(S.xf(S.ellipse(0, 0, 3.6, 2.6, 0, 12), { x: 19.4, y: -8.8, rot: -0.5 }), 0xf3d6c2, 1, { w: 1.5, gloss: 1, shadow: 0 });
};

/** Once more, and he can have his leg back. */
const tights: Recipe = (e) => {
  const silk: Rgb = 0xf3e6d2, pane: Rgb = 0x3f7f86, lin: Rgb = 0xe2b04a, yarn: Rgb = 0xc9a261, gilt = metal('brass');
  seat(e, -24, 83, 122, 0x3c2b44, { h: 5, n: 2 });
  const leg = (p: S.Shape): S.Shape => {
    const c = S.curve(p, 9), b = band(c, (t) => 32 - 13 * smoothstep(0.02, 0.47, t) + 5.4 * Math.exp(-(((t - 0.68) / 0.13) ** 2)) - 8 * smoothstep(0.72, 0.98, t), 4);
    e.fabric(b, { color: silk, weave: Weave.Knit, pitch: 1.5, puff: 15, lift: 1, shadow: 1 });
    turn(e, b, 0xc3aaa6, { depth: 11, w: 2, wrap: 0 });
    turn(e, b, C.milk, { depth: 6, w: 1.9, toward: LIT, wrap: 0.35 });
    return c;
  };
  const pump = (x: number, y: number, rot: number, flip: boolean): void => put(e, { x, y, rot, flip }, () => {
    const u = S.blob(S.pts(-13, -8, -8, -3, 1, -1, 8, -9, 18, -8, 29, -1, 39, 2, 42, 6, 37, 9, 20, 9, -4, 8, -13, 8, -15, -1), 5);
    e.satin(S.pts(-14, 5, -4, 6, -6, 14, -13, 14), 0x8a5236, 1.571, { w: 2, shadow: 0.8 });
    felt(e, u, pane, { puff: 7, shadow: 1 });
    e.satin(u, (px, py, r) => shade(pane, 0.1 - (py + 6) * 0.014 + (r - 0.5) * 0.05 - px * 0.001), 0.16, { w: 2.1, len: 26, gloss: 1, shadow: 0.1 });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; e.satin(S.leaf(12 + Math.cos(a) * 1.4, -6 + Math.sin(a) * 1.4, 7, 6, a, 0.7), i % 2 ? C.milk : 0xe5d6bd, a, { w: 1.8, shadow: 0.6 }); }
    e.bead(12, -6, 2.6, 0xe0ad50);
  });
  leg(S.pts(-1, -42, -4, -14, -9, 12, -2, 38, 7, 69));
  pump(8, 72, 0.3, false);
  leg(S.pts(-48, -42, -42, -14, -32, 12, -38, 38, -43, 74));
  pump(-46, 75, 0.1, true);
  // wrinkles, where he is holding them up
  for (const [x, y, w] of [[-40, 50, 10], [-42, 56, 9], [1, 48, 9], [3, 54, 8.6], [-33, 1, 12], [-8, 0, 11]] as const) ink(e, S.curve(S.pts(x - w / 2, y - 1.4, x, y + 1.6, x + w / 2, y - 0.6)), 0xc3aaa6, { w: 1.9, even: 0.2, shadow: 0 });
  // breeches: a pair of pumpkins
  for (const [cx, k] of [[-1, 1], [-47, -1]] as const) {
    const puff = S.blob(S.pts(cx - k * 21, -84, cx + k * 12, -84, cx + k * 27, -68, cx + k * 28, -50, cx + k * 17, -36, cx, -32, cx - k * 17, -36, cx - k * 27, -52), 6);
    e.fabric(puff, { color: lin, weave: Weave.Silk, puff: 20, lift: 1.1, shadow: 1 });
    for (const u of [-0.86, -0.3, 0.27, 0.84]) {
      const p = band(S.curve(S.pts(cx + u * 15 - k * 4, -84, cx + u * 26, -60, cx + u * 17, -34)), (t) => 7 + 3.4 * Math.sin(t * Math.PI));
      felt(e, p, pane, { puff: 5, shadow: 1 });
      e.satin(p, (x, y, r) => shade(pane, 0.07 - (x - cx) * 0.004 - (y + 60) * 0.0012 + (r - 0.5) * 0.05), 1.571 - u * 0.1, { w: 2.3, len: 50, gloss: 0.9, shadow: 0.1 });
    }
    e.satinPath(S.curve(S.pts(cx - 17, -36, cx, -32, cx + 17, -36)), 6, (x, _y, r) => gilt(clamp01(0.5 + (x - cx) / 38 + (r - 0.5) * 0.15)), { w: 2, gloss: 1, shadow: 0.9 });
  }
  e.satinPath(S.curve(S.pts(-68, -85, -46, -82.4, -24, -81.6, -2, -82.4, 20, -85)), 8.4, (x, _y, r) => shade(0x6d4534, 0.06 - (x + 24) * 0.0008 + (r - 0.5) * 0.05), { w: 2.1, slant: 0, shadow: 0.9 });
  e.satinPath(S.rect(-32, -88, 14, 12, 2), 2.8, (x, _y, r) => gilt(clamp01((x + 34) / 20 + r * 0.1)), { w: 1.7, closed: true, gloss: 1, shadow: 0.8 });
  // a sword, for all the good it is doing him
  e.satinPath(S.pts(24, -66, 78, -20), (t) => 7 - t * 2.4, (x, _y, r) => shade(0xa3adb8, 0.1 - (x - 24) * 0.0024 + (r - 0.5) * 0.1), { w: 2, shadow: 1, slant: 0.1 });
  e.satinPath(S.pts(71, -26, 82, -16.6), 6, (x, _y, r) => gilt(clamp01((x - 70) / 14 + r * 0.2)), { w: 1.8, gloss: 1, shadow: 0.7 });
  e.satinPath(S.pts(20, -69, 8, -79), 5.4, (x, _y, r) => shade(Math.floor(x / 2.6) & 1 ? 0xe9dcc0 : 0xb59a72, (r - 0.5) * 0.06), { w: 1.8, shadow: 0.9 });
  e.satinPath(S.curve(S.pts(31, -80, 25, -71, 21, -65, 11, -59)), 5, (x, _y, r) => gilt(clamp01((x - 9) / 24 + (r - 0.5) * 0.1)), { w: 1.8, gloss: 1, shadow: 1 });
  e.bead(5.6, -81, 4, 0xe0ad50, { shadow: 1 });
  // the place itself, half woven
  const P = [-4, 33] as const;
  e.satin(S.blob(S.pts(P[0] - 9, P[1] - 7, P[0], P[1] - 10, P[0] + 8, P[1] - 6, P[0] + 9, P[1] + 5, P[0], P[1] + 9, P[0] - 8, P[1] + 6), 5), 0xcf947c, 0.2, { w: 2, shadow: 0 });
  for (let i = -3; i <= 3; i++) e.line(P[0] + i * 3.1, P[1] - 11 + Math.abs(i), P[0] + i * 3.1 + 0.8, P[1] + 11.6 - Math.abs(i), yarn, { w: 1.7, shadow: 0.5 });
  for (let j = -3; j <= 0; j++) for (let i = -2; i <= 3; i += 2) { const o = (j & 1) + i; e.line(P[0] + o * 3 - 4, P[1] + j * 3.2, P[0] + o * 3 + 1.8, P[1] + j * 3.2 - 0.4, shade(yarn, 0.06), { w: 2.2, shadow: 0.5 }); }
  const N = [9, 29] as const;
  ink(e, S.curve(S.pts(P[0] + 9, P[1] - 1, 18, 50, 38, 61, 54, 50, 50, 26, N[0] + 28, N[1] - 14)), yarn, { w: 2.2, even: 1, len: 6, shadow: 0.6 });
  put(e, { x: N[0], y: N[1], s: 0.92 }, sewing);
};

export const THEATRE_A: Record<string, Recipe> = { 'theatre.syrup': syrup, 'theatre.moths': moths, 'theatre.quietly': quietly, 'theatre.letters': letters, 'theatre.programme': programme, 'theatre.ices': ices, 'theatre.rose': rose, 'theatre.coconut': coconut, 'theatre.labels': labels, 'theatre.bear': bear, 'theatre.milkmaid': milkmaid, 'theatre.prompter': prompter, 'theatre.moustache': moustache, 'theatre.vest': vest, 'theatre.tights': tights };
