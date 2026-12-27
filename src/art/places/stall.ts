// Mr. Pomfret's other premises: a suitcase, a doll's parasol and a thimble, wherever he has got them to tonight.
// "Look for the awning." It is the teal and cream one on the map, seen from a customer's height.
import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { clamp01, lerp, smoothstep } from '../../core/math.ts';
import type { Atlas, Recipe } from '../../gfx/atlas.ts';
import type { PatternId } from '../../sim/patterns.ts';
import type { Fabric } from '../../run/types.ts';
import { C, LIT, felt, hand, hoop, ink, metal, pencil, put, rounded, tube, turn } from '../motifs/kit.ts';
import { HOUSEHOLD } from '../box.ts';
import { FABRIC } from '../fabrics.ts';
import { figure, figureLines } from '../figures.ts';
import { DOLL } from '../doll.ts';
import { GROUND_PARTS } from './stall_grounds.ts';

const HIDE: Rgb = 0x9a6340, BIND: Rgb = 0x6d4129, WAX: Rgb = 0xe2bd85, LINING: Rgb = 0xbd955a, BAIZE: Rgb = 0x4d2c47;
const TEAL: Rgb = 0x3f8c84, CREAM: Rgb = 0xefdfc0, BRASS = metal('brass');

// ------------------------------------------------------------------ the parasol

/** Measured from its crown. The front of the rim is nearer than we are to the ground, so it rides up; the back of it hangs lower, and between the two you can see inside. */
export const BROLLY = { r: 260, drop: 146, rise: 48, back: 32, gores: 7, flaps: 14 } as const;
const { r: R, drop: DROP, rise: RISE, back: BACK, gores: GORES } = BROLLY;
/** Round the rim: 0 is the right hand end, PI the left. */
export const rim = (f: number): [number, number] => [Math.cos(f) * R, DROP - Math.sin(f) * RISE];
const farRim = (f: number): [number, number] => [Math.cos(f) * R, DROP + Math.sin(f) * BACK];
/** Down a rib: 0 at the crown, 1 at the rim. */
const rib = (f: number, u: number): [number, number] => {
  const T = 1.16, a = u * T, q = Math.sin(a) / Math.sin(T), z = (1 - Math.cos(a)) / (1 - Math.cos(T));
  return [Math.cos(f) * R * q, DROP * z - Math.sin(f) * RISE * q];
};
const goreAt = (i: number): number => Math.PI * (1 - i / GORES);
/** Night on the outside of it, lamplight on the inside: how much comes through, from none at all to as near the flame as cloth ought to be. */
const teal = ramp([[0, 0x16303f], [0.3, 0x1d4a55], [0.6, 0x2f7f79], [0.82, 0x5fb79d], [1, 0xb5e2b4]]), cream = ramp([[0, 0x5d5862], [0.3, 0x8b7f74], [0.58, 0xcbab7c], [0.8, 0xf6d28e], [1, 0xfff0bf]]);
/** Where the lamp hangs, as seen from the crown. */
export const HOOK = Math.PI * (1 - 2 / 7);
const FLAME: readonly [number, number] = [Math.cos(HOOK) * R + 8, DROP - Math.sin(HOOK) * RISE + 34];
/** 1 beside the flame, 0 out where it is anybody's umbrella. */
export const lamplit = (x: number, y: number): number => clamp01(1.12 - Math.hypot((x - FLAME[0]) / 1.5, y - FLAME[1]) / 205);

const dome: Recipe = (e) => {
  for (let i = 0; i < GORES; i++) {
    const f0 = goreAt(i), f1 = goreAt(i + 1), p: S.Shape = [], odd = i % 2 === 1, tone = odd ? teal : cream;
    for (let k = 0; k <= 12; k++) p.push(...rib(f0, k / 12));
    for (let k = 1; k <= 7; k++) p.push(...rib(lerp(f0, f1, k / 8), 1));
    for (let k = 12; k >= 1; k--) p.push(...rib(f1, k / 12));
    e.fabric(p, { color: odd ? 0x1f4d56 : 0x8b8078, weave: Weave.Silk, puff: 17, lift: 0.75, shadow: 0.5, pitch: 2.2, gloss: 0.5, angle: Math.PI / 2 - (lerp(f0, f1, 0.5) - Math.PI / 2) * 0.6 });
    // the light is underneath: it comes through the cloth, less and less toward the top
    const wide = Math.abs(rim(f0)[0] - rim(f1)[0]), n = Math.max(3, Math.round(wide / 5.6));
    for (let j = 1; j < n; j++) {
      const f = lerp(f0, f1, j / n), edge = Math.min(j, n - j) / n;
      let u = j % 2 ? 0.52 + e.rnd() * 0.1 : j % 4 ? 0.27 + e.rnd() * 0.08 : 0.08 + e.rnd() * 0.05;
      while (u < 0.94) {
        const l = 0.2 + e.rnd() * 0.17, a = rib(f, u), m = rib(f, Math.min(0.985, u + l * 0.5)), b = rib(f, Math.min(0.985, u + l)), r = e.rnd(), c = shade(tone(clamp01(0.1 + 0.24 * u * u + 0.74 * lamplit(m[0], m[1]))), (r - 0.5) * 0.04 - 0.06 * smoothstep(0.16, 0, edge));
        // (in two halves, because it goes over a curve)
        e.line(a[0], a[1], m[0], m[1], c, { w: 2.7, gloss: 0.7, shadow: 0.06, twist: 0.3 });
        e.line(m[0], m[1], b[0], b[1], c, { w: 2.7, gloss: 0.7, shadow: 0.06, twist: 0.3 });
        u += l - 0.028;
      }
    }
  }
  for (let i = 1; i < GORES; i++) {
    const f = goreAt(i), p: S.Shape = [];
    for (let k = 1; k <= 16; k++) p.push(...rib(f, 0.03 + (k / 16) * 0.96));
    e.back(p, (_x, y) => mix(0x183238, 0x2f5f5e, clamp01(y / DROP)), { w: 2.3, len: 10, shadow: 0.5, gloss: 0.4 });
  }
  // It has been mended. So has everybody.
  put(e, { x: 96, y: 78, rot: 0.34 }, (q) => {
    q.fabric(S.rect(-15, -13, 30, 26, 2), { color: 0xd9c9a4, print: Print.Gingham, color2: 0xa5614f, scale: 7, weave: Weave.Linen, puff: 3, lift: 0.7, shadow: 0.8, pitch: 1.3 });
    for (const [x, y, a] of [[-15, -8, 0], [-15, 0, 0], [-15, 8, 0], [15, -8, 0], [15, 0, 0], [15, 8, 0], [-8, -13, 1.57], [0, -13, 1.57], [8, -13, 1.57], [-8, 13, 1.57], [0, 13, 1.57], [8, 13, 1.57]] as const) q.line(x - Math.cos(a) * 3.4 - 0.6, y - Math.sin(a) * 3.4, x + Math.cos(a) * 3.4 + 0.6, y + Math.sin(a) * 3.4, 0x5b3a30, { w: 1.5, shadow: 0.4 });
  });
  // crown
  e.satin(S.ellipse(0, -2, 13, 5.6, 0, 20), (_x, y, r) => shade(0x356b69, -y * 0.012 + (r - 0.5) * 0.05), 0, { w: 1.9, shadow: 0.7 });
  tube(e, S.pts(-3.6, -4, -3, -15, 3, -15, 3.6, -4), rounded(0x8a5a36), { w: 1.6 });
  e.bead(0, -18, 5.4, 0xc69a52, { shadow: 0.6 });
};

const under: Recipe = (e) => {
  const top = (x: number): number => DROP - RISE * Math.sqrt(Math.max(0, 1 - (x / R) ** 2));
  /** Where the line from the crown to a point on the far rim comes out from behind the front. */
  const out = (f: number): [number, number] => {
    const [x, y] = farRim(f);
    let lo = 0, hi = 1;
    for (let k = 0; k < 14; k++) {
      const m = (lo + hi) / 2;
      if (y * m > top(x * m)) hi = m;
      else lo = m;
    }
    return [x * hi, y * hi];
  };
  for (let i = 0; i < GORES; i++) {
    const f0 = goreAt(i), f1 = goreAt(i + 1), p: S.Shape = [], odd = i % 2 === 0;
    for (let k = 0; k <= 6; k++) p.push(...farRim(lerp(f0, f1, k / 6)));
    for (let k = 6; k >= 0; k--) { const q = out(lerp(f0, f1, k / 6)); p.push(q[0], q[1] - 3); }
    e.fabric(p, { color: odd ? 0x2c6c69 : 0xc9a973, weave: Weave.Silk, puff: 9, lift: 0.5, shadow: 0, pitch: 2.2, gloss: 0.4, angle: 1.57 });
    const n = Math.max(3, Math.round(Math.abs(farRim(f0)[0] - farRim(f1)[0]) / 9.6));
    for (let j = 1; j < n; j++) {
      const f = lerp(f0, f1, j / n), a = out(f), b = farRim(f);
      for (const [u, v] of [[0.02, 0.46], [0.5, 0.97]] as const) if (e.rnd() < 0.86) e.line(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[0], b[0], v), lerp(a[1], b[1], v), shade(odd ? 0x3a827b : 0xe6cb95, (e.rnd() - 0.5) * 0.06 - (u ? 0 : 0.07)), { w: 2.9, gloss: 0.6, shadow: 0.1, twist: 0.3 });
    }
  }
  for (let i = 1; i < GORES; i++) {
    const a = out(goreAt(i)), b = farRim(goreAt(i));
    e.satinPath([...a, ...b], 3.4, (_x, _y, r) => shade(0x9b713a, (r - 0.5) * 0.08), { w: 1.5, slant: 0.1, gloss: 0.9, shadow: 0.7 });
  }
  const hem: S.Shape = [];
  for (let k = 0; k <= 40; k++) hem.push(...farRim(Math.PI * (1 - k / 40)));
  e.stem(hem, 0x7d5b34, { w: 2.6, len: 9, shadow: 0.6 });
  // where the spokes are gathered
  for (const s of [-1, 1]) for (const [x, y] of [[92, 126], [52, 128]] as const) e.back(S.pts(s * 4, 168, s * x, y), 0xb68a4c, { w: 1.7, len: 9, gloss: 1, shadow: 0.6 });
};

/** One of the scallops along the front. Hangs from its middle. */
const flap = (c: Rgb, trim: Rgb): Recipe => (e) => {
  const bow = S.arc(0, 1, 30.5, 33, 0, Math.PI, 18), p = [-30.5, -2, 30.5, -2, ...bow];
  e.fabric(p, { color: c, weave: Weave.Linen, puff: 8, lift: 0.8, shadow: 0.9, pitch: 1.6 });
  for (const x of [-20, -10, 0, 10, 20]) e.line(x, 0, x * 0.94, 10 + e.rnd() * 9, shade(c, -0.09), { w: 2.1, shadow: 0, gloss: 0.4 });
  e.stem(bow, trim, { w: 3, len: 7.4, shadow: 0.5, gloss: 0.8 });
  e.run(S.arc(0, 0, 23, 25.5, 0.16, Math.PI - 0.16, 16), mix(c, trim, 0.62), { w: 1.6, len: 4.2, gap: 3, shadow: 0.15 });
};

// ------------------------------------------------------------------ the suitcase

/** The inside of it, about the middle of the front edge: how far back the counter goes, and how wide it is there. */
export const CASE = { w: 404, back: 376, deep: 46, high: 46, lid: 176 } as const;

const leather = (e: Emb, p: S.Shape, c: Rgb, puff = 8): void => void e.fabric(p, { color: c, weave: Weave.Leather, puff, lift: 0.95, shadow: 0.9, pitch: 1.9, gloss: 0.5 });
/** A corner cap: three rivets and a lot of railway platforms. */
const cap = (e: Emb, x: number, y: number, sx: number, sy: number): void => {
  const p = S.xf(S.blob(S.pts(0, 0, 21, 0, 25, 4, 17, 15, 4, 24, 0, 20), 5), { sx, sy, x, y });
  leather(e, p, BIND, 4);
  e.run(S.xf(S.curve(S.pts(24, 6, 16, 14, 5, 22)), { sx, sy, x, y }), WAX, { w: 1.3, len: 3.2, gap: 2.4 });
  for (const [a, b] of [[5.5, 5.5], [15, 5], [5, 15]] as const) e.bead(x + a * sx, y + b * sy, 1.7, 0xcaa15a);
};

/** Whatever of a shape is inside a box. */
const within = (p: S.Shape, x0: number, y0: number, x1: number, y1: number): S.Shape => {
  let q = p;
  for (const [ax, lim, sg] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]] as const) {
    const out: S.Shape = [], n = q.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = (q[i * 2 + ax]! - lim) * sg, c = (q[j * 2 + ax]! - lim) * sg;
      if (a >= 0) out.push(q[i * 2]!, q[i * 2 + 1]!);
      if (a * c < 0) { const u = a / (a - c); out.push(lerp(q[i * 2]!, q[j * 2]!, u), lerp(q[i * 2 + 1]!, q[j * 2 + 1]!, u)); }
    }
    q = out;
  }
  return q;
};
const lid: Recipe = (e) => {
  const H = CASE.lid, w = CASE.back / 2;
  leather(e, S.rect(-w - 3, -H, w * 2 + 6, H + 4, 26), HIDE, 11);
  e.run(S.rect(-w + 2.6, -H + 5.6, w * 2 - 5.2, H + 8, 21), WAX, { w: 1.6, len: 4.8, gap: 3.4, closed: true, shadow: 0.2 });
  const inn = S.rect(-w + 9, -H + 12, w * 2 - 18, H - 8, 15);
  e.fabric(inn, { color: shade(LINING, -0.16), weave: Weave.Velvet, puff: 6, lift: 0.5, shadow: 0.9 });
  // Buttoned down, and every diamond of it stuffed by itself: an old eiderdown, very likely.
  const x0 = -w + 11, x1 = w - 11, y0 = -H + 14, y1 = 4, sx = 23.6, sy = 22.4, at = (i: number, j: number): readonly [number, number] => [i * sx + 4, y0 - 4 + j * sy];
  /** He is in the way of these, whichever way he leans. */
  const his = (x: number, y: number): boolean => Math.hypot((x - 14) / 56, (y + 24) / 46) < 1;
  for (let j = 0; j < 9; j++) for (let i = -8; i <= 8; i++) if ((i + j) & 1) {
    const [x, y] = at(i, j), p = within(S.pts(x - sx + 1, y, x, y - sy + 1, x + sx - 1, y, x, y + sy - 1), x0, y0, x1, y1);
    if (p.length < 6) continue;
    const near = clamp01(1.05 - Math.hypot(x + 196, (y + 150) * 0.8) / 380);
    e.fabric(p, { color: shade(mix(0x9a764a, 0xd2aa66, near), (e.rnd() - 0.5) * 0.03), weave: Weave.Silk, puff: 13, lift: 0.5, shadow: 0.3, gloss: 0.35, pitch: 3.8, angle: 1.2 + (e.rnd() - 0.5) * 0.5 });
    if (his(x, y)) continue;
    // where it is pulled in: a few threads out of each corner that has a button at it
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const cx = x + dx * sx, cy = y + dy * sy;
      if (cx < x0 + 4 || cx > x1 - 4 || cy < y0 + 4 || cy > y1 - 8) continue;
      e.line(cx - dx * 3, cy - dy * 3, cx - dx * (9 + e.rnd() * 3), cy - dy * (9 + e.rnd() * 3), shade(LINING, -0.12), { w: 1.7, shadow: 0, gloss: 0.6 });
    }
  }
  for (let j = 0; j < 9; j++) for (let i = -8; i <= 8; i++) if (!((i + j) & 1)) {
    const [x, y] = at(i, j);
    if (x > x0 + 4 && x < x1 - 4 && y > y0 + 4 && y < y1 - 8 && !his(x, y)) e.button(x, y, 3.8, 0x8a6a3a, 2, i + j, null, { shadow: 1, gloss: 0.5 });
  }
  e.stem(inn, (_x, _y, r) => shade(BIND, 0.07 + (r - 0.5) * 0.07), { w: 4.4, len: 13, closed: true, gloss: 0.6, shadow: 0.7 });
};

const tray: Recipe = (e) => {
  const w = CASE.w / 2, b = CASE.back / 2, d = CASE.deep, h = CASE.high;
  // the front of it
  leather(e, S.pts(-w, -4, w, -4, w - 1, h - 9, w - 8, h - 1, w - 16, h, -w + 16, h, -w + 8, h - 1, -w + 1, h - 9), HIDE, 12);
  e.run(S.pts(-w + 5, h - 10, -w + 15, h - 5.4, w - 15, h - 5.4, w - 5, h - 10), WAX, { w: 1.6, len: 4.8, gap: 3.4, shadow: 0.2 });
  for (let i = 0; i < 26; i++) { const x = (e.rnd() - 0.5) * (w * 2 - 40), y = 10 + e.rnd() * (h - 20), l = 6 + e.rnd() * 14; e.line(x, y, x + l, y + (e.rnd() - 0.5) * 4, shade(HIDE, e.rnd() < 0.5 ? -0.07 : 0.06), { w: 1.1, shadow: 0, gloss: 0.2 }); }
  cap(e, -w, h, 1, -1);
  cap(e, w, h, -1, -1);
  // what you put things down on
  const velvet = S.pts(-b, -d, b, -d, w - 4, 0, -w + 4, 0);
  e.fabric(velvet, { color: BAIZE, weave: Weave.Velvet, puff: 9, lift: 0.5, shadow: 0, gloss: 0.6, pitch: 2 });
  e.satin(S.pts(-b, -d, b, -d, b + 2, -d + 9, -b - 2, -d + 9), (_x, _y, r) => shade(BAIZE, -0.1 + (r - 0.5) * 0.03), 0, { w: 2.4, len: 40, shadow: 0, gloss: 0.2 });
  for (let i = 0; i < 60; i++) { const x = (e.rnd() - 0.5) * b * 2, y = -d + 12 + e.rnd() * (d - 16), l = 7 + e.rnd() * 15; e.line(x, y, x + l, y + (e.rnd() - 0.5), shade(BAIZE, 0.05 + e.rnd() * 0.05), { w: 1.4, shadow: 0, gloss: 0.7, twist: 0.2 }); }
  // piping, all the way round, and brass along the front where the elbows go
  for (const s of [-1, 1]) e.satinPath(S.pts(s * b, -d - 2, s * (w - 1), -1), 7.4, (_x, _y, r) => shade(BIND, 0.06 + (r - 0.5) * 0.06), { w: 2, slant: 0.1, gloss: 0.6, shadow: 0.7 });
  tube(e, S.rect(-w, -4.4, w * 2, 8), ramp([[0, 0x8a5a36], [0.3, 0xd3a06c], [0.55, 0xa06a42], [1, 0x5f3a25]]), { axis: 0, w: 1.8, len: 30, shadow: 0.5, gloss: 0.8 });
};

/** Shade with no edge to it, for putting under things: a small dark piece in the middle of a good deal of nothing. */
const soft: Recipe = (e) => {
  for (const s of [-1, 1]) e.line(s * 17, s * 17, s * 17, s * 17 + 0.01, 0x000000, { w: 0.02, shadow: 0 });
  e.fabric(S.ellipse(0, 0, 6, 6, 0, 24), { color: 0x000000, weave: Weave.Felt, puff: 0, shadow: 1 });
};

/** What it is carried by, when it is being a suitcase. */
const handle: Recipe = (e) => {
  for (const s of [-1, 1]) {
    e.satinPath(S.ellipse(s * 25, 0, 4.4, 4.4, 0, 16), 2.3, (x, y) => BRASS(clamp01(0.4 + (y + x * s * 0.2) / 14)), { w: 1.2, closed: true, gloss: 1, shadow: 0.7 });
    e.satin(S.rect(s * 25 - 4.6, -8, 9.2, 6, 1), (x) => BRASS(clamp01((x - s * 25) / 10 + 0.5)), 1.57, { w: 1.4, gloss: 1, shadow: 0.6 });
  }
  const p = S.curve(S.pts(-25, 3, -21, 13, -9, 16.6, 9, 16.6, 21, 13, 25, 3), 6);
  e.satinPath(p, (t) => 6.4 + 3.4 * Math.sin(t * Math.PI), (_x, y, r) => shade(BIND, 0.1 - (y - 8) * 0.012 + (r - 0.5) * 0.05), { w: 1.9, slant: 0.1, gloss: 0.6, shadow: 0.8 });
  e.run(S.curve(S.pts(-18, 13, -8, 15.6, 8, 15.6, 18, 13)), WAX, { w: 1.1, len: 2.8, gap: 2.2, shadow: 0 });
};
const latch: Recipe = (e) => {
  e.satin(S.rect(-9, -7, 18, 15, 2), (x, _y, r) => BRASS(clamp01(x / 22 + 0.46 + (r - 0.5) * 0.08)), 1.57, { w: 1.7, gloss: 1, shadow: 0.9 });
  tube(e, S.rect(-5.4, -12, 10.8, 13, 2), BRASS, { w: 1.5, shadow: 0.9 });
  e.bead(0, 4.6, 1.9, 0x5f4322, { shadow: 0 });
};

/** Two pencils, crossed, and what they are lashed together with. Hangs from the middle of the top. */
const trestle: Recipe = (e) => {
  const one = (s: number, c: Rgb): void => {
    const x0 = s * 25, y0 = 54, x1 = -s * 22, y1 = -3;
    put(e, { x: x0, y: y0, rot: Math.atan2(y1 - y0, x1 - x0) }, (q) => pencil(q, Math.hypot(x1 - x0, y1 - y0) + 14, c));
  };
  one(1, 0x4f7f74);
  one(-1, 0xd99c3e);
  for (let k = 0; k < 4; k++) e.line(-6 + k, 24.6 - k * 1.7 + 2, 8 - k * 0.4, 21 + k * 2.2, C.oat, { w: 1.9, shadow: 0.5 });
  for (let k = 0; k < 3; k++) e.line(-6.4 + k, 21 + k * 2.4, 7 - k * 0.6, 28 - k * 1.2, shade(C.oat, -0.05), { w: 1.8, shadow: 0.4 });
};

/** The bottom end of the parasol. */
const crook: Recipe = (e) => {
  // whangee cane: it comes with its own rings
  const p = S.curve(S.pts(0, -30, 1, 0, 2, 20, 8, 35, 20, 39, 31, 32, 33, 17), 8), t = rounded(0xc39a58);
  e.satinPath(p, 10.5, (x, y, r) => t(clamp01(0.45 + (y > 24 ? (y - 31) / 22 : (x - 1) / 13) + (r - 0.5) * 0.1)), { w: 2, slant: 0.05, gloss: 0.8, shadow: 0.8 });
  S.resample(p, 13).forEach((q, i, a) => { if (i > 1 && i < a.length - 1) e.line(q.x - q.ty * 6, q.y + q.tx * 6, q.x + q.ty * 6, q.y - q.tx * 6, 0x7d5a2c, { w: 2, shadow: 0.3 }); });
  e.satinPath(S.pts(32.4, 21, 33, 13), 11.6, (x) => BRASS(clamp01((x - 27) / 12)), { w: 1.6, slant: 0, gloss: 1, shadow: 0.7 });
};
const pole: Recipe = (e) => {
  tube(e, S.rect(-4.4, 0, 8.8, 120), rounded(0x8a5834), { w: 2, len: 28, shadow: 0.7, gloss: 0.8 });
  tube(e, S.rect(-7.4, 30, 14.8, 10, 2), BRASS, { w: 1.7, shadow: 0.8 });
};

// ------------------------------------------------------------------ light, money, manners

/** A thimble, a scent bottle and a wire. Hangs from (0,0); the flame stands at (0,72). */
const lamp: Recipe = (e) => {
  e.back(S.curve(S.pts(-15.6, 80, -23, 62, -21, 36, -12, 14, 0, 6, 12, 14, 21, 36, 23, 62, 15.6, 80), 8), 0x6f6257, { w: 1.7, len: 7, shadow: 0.5, gloss: 0.9 });
  e.satinPath(S.ellipse(0, 1.6, 3.4, 4.2, 0, 14), 1.8, 0x8b7a66, { w: 1.2, closed: true, gloss: 1 });
  const cup = [...S.curve(S.pts(-17.4, 42, -15.8, 26, -12.8, 15.4, -7, 10.6, 0, 9.6, 7, 10.6, 12.8, 15.4, 15.8, 26, 17.4, 42), 6)];
  felt(e, cup, 0xb0803c, { puff: 9, lift: 1 });
  tube(e, cup, BRASS, { w: 2, len: 30, gloss: 1, shadow: 0.1, across: (x, y) => 0.5 + x / (2 * lerp(8, 17.4, clamp01((y - 9) / 30) ** 0.7)) });
  for (let j = 0; j < 4; j++) for (let i = -3; i <= 3; i++) {
    const a = (i + (j % 2) * 0.5) * 0.4, y = 17.4 + j * 5.2, w = lerp(10.4, 15.4, j / 3);
    if (Math.abs(a) < 1.35) e.knot(Math.sin(a) * w, y + Math.cos(a) * 1.2, 1.25 * Math.cos(a * 0.8), 0x6f4a22, { shadow: 0 });
  }
  hoop(e, 0, 42, 18.4, 4.2, 4.6, BRASS, 'front');
};
/** Over the flame. */
const glass: Recipe = (e) => {
  const g = S.blob(S.pts(-12, 45, 12, 45, 18.6, 60, 14, 77, -14, 77, -18.6, 60), 6);
  for (const [x0, y0, x1, y1] of [[-14.6, 53, -16.6, 63], [-12.4, 50, -14, 58], [13.4, 52, 16.4, 62], [15.6, 64, 13.6, 72]] as const) e.line(x0, y0, x1, y1, 0xfff1d2, { w: 1.7, shadow: 0, gloss: 1 });
  ink(e, g, 0x9f8a66, { closed: true, w: 1.6, even: 0.8, shadow: 0.1, gloss: 1 });
  tube(e, S.rect(-14.6, 75, 29.2, 9.6, 2), BRASS, { w: 1.8, shadow: 0.7 });
  hoop(e, 0, 84.4, 15, 2.6, 3.4, BRASS, 'front');
  e.bead(0, 91, 3.6, 0xc99b50, { shadow: 0.4 });
};
/** About the wick. */
const flame: Recipe = (e) => {
  e.satin(S.leaf(0, 2, 27, 14, -Math.PI / 2, 0.36), (_x, y, r) => mix(0xe08a35, 0xffc760, clamp01(-y / 24 + (r - 0.5) * 0.3)), 1.5, { w: 1.7, gloss: 0.3, shadow: 0 });
  e.satin(S.leaf(0, 0, 16, 7.4, -Math.PI / 2, 0.4), 0xfff0b8, 1.5, { w: 1.6, gloss: 0.3, shadow: 0 });
};

/** The till: a tin that had pastilles in it. Its mouth is at (0,-22). */
const tillBack: Recipe = (e) => {
  e.satin(S.ellipse(0, -22, 23, 7.6, 0, 26), (_x, y, r) => shade(0x4a3a34, (y + 22) * 0.012 + (r - 0.5) * 0.05), 0, { w: 1.9, shadow: 0.5 });
  hoop(e, 0, -22, 23.4, 7.8, 2.6, BRASS, 'back');
  for (const [x, y, r, c, n] of [[-13, -22, 6, 0xb98f5c, 2], [12, -23.4, 6.4, 0x7f9fb0, 4], [-3, -24.4, 6.6, 0xe0ad4e, 4], [5, -20.6, 6, 0xefe2c4, 2], [-8, -19.4, 5.4, 0x8fa06a, 4]] as const) e.button(x, y, r, c, n, x, null, { shadow: 0.9 });
};
const tillFront: Recipe = (e) => {
  const p = [...S.arc(0, -22, 23, 7.6, Math.PI, 0, 14), ...S.arc(0, -2, 21.4, 6.8, 0, Math.PI, 14)];
  felt(e, p, 0x3f6d78, { puff: 7, shadow: 1 });
  tube(e, p, rounded(0x437887), { w: 2, len: 30, shadow: 0.1, across: (x) => 0.5 + x / 46 });
  e.stem(S.arc(0, -8.4, 22, 7.2, Math.PI - 0.06, 0.06, 18), C.cream, { w: 2, len: 6, shadow: 0.1 });
  e.stem(S.arc(0, -4.6, 21.8, 7, Math.PI - 0.06, 0.06, 18), C.cream, { w: 1.2, len: 5, shadow: 0 });
  hoop(e, 0, -21, 23.4, 7.8, 3.2, BRASS, 'front');
};

/** For short customers. The middle of the top is (0,0). */
const step: Recipe = (e) => {
  const x = 57, face = S.pts(-x, 13, x, 13, x - 1, 29, -x + 1, 29), top = S.pts(-x + 7, -13, x - 7, -13, x, 13, -x, 13);
  e.fabric(S.pts(-x, 13, x, 13, x - 1, 35, -x + 1, 35), { color: 0x2e2630, weave: Weave.Felt, puff: 5, lift: 0.9, shadow: 1 });
  e.fabric(face, { color: 0xcdb58a, weave: Weave.Felt, puff: 5, lift: 0.9, shadow: 0.4, pitch: 1.4 });
  e.satin(face, (_x, y, r) => shade(0xcfb88e, -(y - 13) * 0.006 + (r - 0.5) * 0.04), 0.01, { w: 2.2, len: 44, shadow: 0.1, gloss: 0.6 });
  e.fabric(top, { color: 0xeedfbd, weave: Weave.Felt, puff: 8, lift: 0.7, shadow: 0, pitch: 1.4 });
  e.satin(top, (_x, y, r) => shade(0xefe1c0, -0.03 + y * 0.0022 + (r - 0.5) * 0.03), 0.004, { w: 2.5, len: 56, shadow: 0.08, gloss: 0.8 });
  e.stem(S.pts(1, -11, 1.6, 11), 0x4a3b3a, { w: 2.2, len: 6, shadow: 0 });
  e.bead(1.2, 0, 2.6, 0xc99b50, { shadow: 0.4 });
  const pip = (a: number, b: number): void => void e.satin(S.ellipse(a, b, 4.8, 2.4, 0, 14), 0x352a30, 0, { w: 1.4, shadow: 0, gloss: 0.6 });
  for (const [a, b] of [[-43, -7], [-16, -7], [-30, 0], [-46, 7], [-16, 7], [18, -7], [46, 7]] as const) pip(a, b);
};

// ------------------------------------------------------------------ what is on the counter

/** Blue pencil. The red on this counter is all hers. */
const PENCIL: Rgb = 0x4d63a6;
/** The bigger price is what he charges the public. There has not been any public. */
const ticket = (price: number): Recipe => (e) => {
  const big = Math.round((price * 2.4) / 5) * 5 + 4;
  card(e);
  hand(e, String(big), -3, -4.6, 8.4, 0x8a7a72, { align: 'center', w: 1.15 });
  e.line(-14, -8, 8.4, -9.6, PENCIL, { w: 1.8, shadow: 0.1 });
  hand(e, String(price), -3.4, 11.4, 13, C.ink, { align: 'center', w: 2 });
  e.button(14, 5.6, 4, 0x7a5a48, 2, 0.5, null, { shadow: 0.6 });
};
const card = (e: Emb): void => {
  const p = S.pts(-20, -15.4, 20.4, -16, 20, 15.6, -20.4, 16);
  e.fabric(p, { color: 0xf2e2bf, weave: Weave.Felt, puff: 2.6, lift: 0.7, shadow: 1, pitch: 1.1, gloss: 0.1 });
};
const sold: Recipe = (e) => {
  card(e);
  hand(e, 'SOLD', 0, 5.8, 11, PENCIL, { align: 'center', w: 1.9, slope: 0.12, shake: 1.4 });
  e.stem(S.curve(S.pts(-15, 9.4, -4, 8, 6, 10, 15, 8.4)), PENCIL, { w: 1.3, shadow: 0 });
};

/** Darning mushroom, standing on (0,0). Beech, and an example of the work. */
const mushroom: Recipe = (e) => {
  const c: Rgb = 0xc08a55, stem = S.blob(S.pts(-5, -26, 5, -26, 4.4, -13, 7.6, -5, 5, 1, -5, 1, -7.6, -5, -4.4, -13), 5), cap2 = [...S.curve(S.pts(-26, -27, -24, -39, -13, -49, 0, -52, 13, -49, 24, -39, 26, -27), 6), ...S.arc(0, -27, 26, 5, 0, Math.PI, 12)];
  felt(e, stem, c, { puff: 6 });
  tube(e, stem, rounded(c), { w: 1.9, len: 20, shadow: 0.1 });
  felt(e, cap2, c, { puff: 20, lift: 1, shadow: 0.9 });
  e.satin(cap2, (x, y, r) => { const d = Math.hypot((x + 9) / 34, (y + 42) / 26); return shade(c, 0.13 - d * 0.26 + (r - 0.5) * 0.05); }, 0.05, { w: 2.2, len: 26, shadow: 0.08, gloss: 0.8 });
  ink(e, S.arc(0, -27, 25.6, 5, Math.PI, 0, 16), 0x74482b, { w: 1.8, even: 0.8 });
  // a square of darning, over and under
  put(e, { x: 5, y: -38, rot: 0.12 }, (q) => {
    for (let i = 0; i < 6; i++) q.line(-8 + i * 3.2, -7.4, -8 + i * 3.2, 7.4, shade(0x4f7a86, (q.rnd() - 0.5) * 0.06), { w: 1.8, shadow: 0.4 });
    for (let j = 0; j < 5; j++) for (let i = (j % 2); i < 6; i += 2) q.line(-9.6 + i * 3.2, -6 + j * 3, -6.4 + i * 3.2, -6 + j * 3, 0xdcc48c, { w: 1.9, shadow: 0.5 });
  });
};

/** A reel of it, standing on (0,0). */
const reel = (c: Rgb): Recipe => (e) => {
  const wood: Rgb = 0xc79660, t = rounded(wood);
  const flange = (y: number, front: boolean): void => {
    const p = [...S.arc(0, y - 4, 16, 4.4, Math.PI, 0, 12), ...S.arc(0, y, 16, 4.4, 0, Math.PI, 12)];
    felt(e, p, wood, { puff: 3 });
    tube(e, p, t, { w: 1.8, len: 20, shadow: 0.1 });
    if (front) return;
    e.satin(S.ellipse(0, y - 4, 16, 4.4, 0, 24), (_x, yy, r) => shade(0xd8ab74, (yy - y + 4) * 0.008 + (r - 0.5) * 0.05), 0, { w: 1.8, shadow: 0.1 });
    e.satin(S.ellipse(0, y - 4, 4.4, 1.5, 0, 12), 0x4a2f20, 0, { w: 1.2, shadow: 0 });
  };
  flange(0, true);
  const wound = S.pts(-12.6, -33, 12.6, -33, 13.4, -5, 0, -2.4, -13.4, -5);
  felt(e, wound, shade(c, -0.1), { puff: 6 });
  for (let k = 0; k < 15; k++) {
    const y = -33.4 + k * 2.05, v = (e.rnd() - 0.5) * 0.05;
    e.back(S.curve(S.pts(-13.4, y, 0, y + 3.4, 13.4, y - 0.4)), (x) => shade(c, 0.07 - Math.abs(x + 4) * 0.012 + v), { w: 2.2, len: 9.4, shadow: 0.25, gloss: 0.9 });
  }
  flange(-35, false);
  e.stem(S.curve(S.pts(12.6, -14, 19, -9, 15.6, -1, 22, 4)), c, { w: 1.8, shadow: 0.5, gloss: 0.9 });
};

export const CLOTHS: readonly Fabric[] = ['cotton', 'denim', 'silk', 'velvet', 'wool', 'lace'];
/** A square with pinked edges, about its middle. */
const swatch = (f: Fabric, r = 17): Recipe => (e) => {
  const p: S.Shape = [], n = 7;
  for (const [ax, ay, bx, by] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) for (let i = 0; i < n; i++) {
    const u = i / n, k = i % 2 ? 0.9 : 1.02;
    p.push(lerp(ax, bx, u) * r * (ax === bx ? k : 1), lerp(ay, by, u) * r * (ay === by ? k : 1));
  }
  const q = FABRIC[f];
  e.fabric(p, { ...q.cloth, scale: (q.cloth.scale ?? 12) * 0.62, pitch: (q.cloth.pitch ?? 1.7) * 0.8, puff: 5, lift: 0.7, shadow: 1 });
  e.run(S.rect(-r + 4, -r + 4, r * 2 - 8, r * 2 - 8, 2), q.thread, { w: 1.2, len: 3, gap: 2.2, closed: true, shadow: 0.2 });
};
/** What the six of them hang on. */
const ring: Recipe = (e) => void e.satinPath(S.ellipse(0, 0, 5.4, 5.4, 0, 18), 2.2, (x, y) => BRASS(clamp01(0.4 + (x + y) / 18)), { w: 1.2, closed: true, gloss: 1, shadow: 0.9 });

const TISSUE: Rgb = 0xe7cf9d;
/** What is drawn on a slip: the figure, or what a set is made of. */
const diagram = (e: Emb, id: PatternId, r: number, w: number): void => {
  if (id === 'matched') for (const [x, y] of [[-1, -0.55], [-0.33, 0.4], [0.33, -0.4], [1, 0.55]] as const) e.button(x * r, y * r, r * 0.3, 0x5f8aa8, 4, 0.5, C.cream);
  else if (id === 'sampler') {
    e.knot(-r, -r * 0.4, r * 0.28, 0xb9aecb);
    e.satin(S.xf(S.pts(0, -1, 0.8, 0, 0, 1, -0.8, 0), { s: r * 0.32, x: -r * 0.33, y: r * 0.35 }), 0xaab4c0, 0.4, { w: 1.4, gloss: 1 });
    e.satin(S.xf(S.pts(-1, 0.8, 0, -1, 1, 0.8), { s: r * 0.32, x: r * 0.36, y: -r * 0.35 }), 0xd8b678, 0.2, { w: 1.4 });
    e.button(r, r * 0.4, r * 0.28, 0x5f8aa8, 2, 0.5, C.cream);
  } else if (id === 'whipstitch') {
    e.line(-r * 1.1, 0, r * 1.1, 0, 0x6d5a4a, { w: w * 0.7 });
    for (let k = -3; k <= 3; k++) e.line(k * r * 0.32 - r * 0.14, r * 0.42, k * r * 0.32 + r * 0.14, -r * 0.42, 0xd2332e, { w, shadow: 0.5 });
    return;
  } else return figure(e, id, 0, 0, r, 0xd2332e, w);
  e.back(S.pts(-r, (id === 'matched' ? -0.55 : -0.4) * r, -r * 0.33, r * 0.4, r * 0.33, -r * 0.4, r, r * 0.45), 0xd2332e, { w: w * 0.8, len: 5, shadow: 0.3 });
};
/** Folded in four, as sold. */
const slip = (id: PatternId): Recipe => (e) => {
  for (const [dx, dy, a] of [[2.4, -3, 0.07], [0, 0, -0.03]] as const) e.fabric(S.xf(S.rect(-22, -18, 44, 36, 1), { x: dx, y: dy, rot: a }), { color: dy ? shade(TISSUE, -0.07) : TISSUE, weave: Weave.Linen, puff: 2.4, lift: 0.7, shadow: 1, pitch: 0.9 });
  e.run(S.xf(S.curve(S.pts(-19, 13, -13, 2, -16, -9, -6, -14, 8, -15, 18, -8)), { rot: -0.03 }), 0x7f6a55, { w: 1.1, len: 3.4, gap: 2.2, shadow: 0 });
  put(e, { x: 1.4, y: 1, rot: -0.03 }, (q) => diagram(q, id, 10.6, 2.3));
};
/** How the thread goes on an opened slip, a straight piece at a time, in the order it is sewn. */
export const stitching = (id: PatternId): readonly (readonly number[])[] => {
  const r = OPEN_R;
  if (id === 'whipstitch') return [-3, -2, -1, 0, 1, 2, 3].map((k) => [(k * 0.32 - 0.14) * r, r * 0.42, (k * 0.32 + 0.14) * r, r * -0.42]);
  if (id === 'matched' || id === 'sampler') return FOUR[id].slice(1).map(([x, y], i) => { const [px, py] = FOUR[id][i]!; return [px * r, py * r, x * r, y * r]; });
  return figureLines(id, r);
};
const OPEN_R = 25;
/** Where the four things are, on the two slips that are about four things. */
const FOUR: Record<'matched' | 'sampler', readonly (readonly [number, number])[]> = { matched: [[-1, -0.55], [-0.33, 0.4], [0.33, -0.4], [1, 0.55]], sampler: [[-1, -0.4], [-0.33, 0.35], [0.36, -0.35], [1, 0.4]] };
/** Opened out. The figure is only pencilled in: somebody has still to sew it. */
const slipOpen = (id: PatternId): Recipe => (e) => {
  const p = S.pts(-52, -41, -17, -42.4, 18, -41, 52, -42, 53, -1, 51.6, 41, 17, 42.4, -18, 41, -52.4, 42, -53, 0), r = OPEN_R;
  e.fabric(p, { color: TISSUE, weave: Weave.Linen, puff: 2.4, lift: 0.7, shadow: 1, pitch: 0.9 });
  for (const x of [-17.6, 17.6]) for (const [d, l] of [[0, -0.1], [1.7, 0.06]] as const) e.back(S.pts(x + d, -40, x + d * 0.6, 40), shade(TISSUE, l), { w: 1.3, len: 9, shadow: 0 });
  for (const [d, l] of [[0, -0.1], [1.7, 0.06]] as const) e.back(S.pts(-50, d, 50, d * 0.6), shade(TISSUE, l), { w: 1.3, len: 9, shadow: 0 });
  // cut on the line, not beside it
  e.run(S.curve(S.pts(-46, 34, -40, 6, -45, -20, -32, -34, -12, -32, 0, -36, 14, -32, 34, -34, 45, -18, 40, 8, 46, 34, 0, 37, -46, 34)), 0x7f6a55, { w: 1.4, len: 5, gap: 3.2, shadow: 0 });
  for (const [x, y, s] of [[-42, 6, 1], [42, 8, -1]] as const) e.satin(S.pts(x, y - 4, x + s * 6, y, x, y + 4), 0x7f6a55, 0, { w: 1.4, shadow: 0 });
  if (id === 'whipstitch') e.line(-r * 1.1, 0, r * 1.1, 0, 0x6d5a4a, { w: 2.4 });
  for (const [ax, ay, bx, by] of stitching(id) as [number, number, number, number][]) e.run(S.pts(ax, ay, bx, by), 0x9b8468, { w: 1.8, len: 3.6, gap: 2.8, shadow: 0 });
  if (id === 'matched') for (const [x, y] of FOUR.matched) e.button(x * r, y * r, r * 0.27, 0x5f8aa8, 4, 0.5, C.cream);
  if (id === 'sampler') {
    e.knot(-r, -r * 0.4, r * 0.25, 0xb9aecb);
    e.satin(S.xf(S.pts(0, -1, 0.8, 0, 0, 1, -0.8, 0), { s: r * 0.3, x: -r * 0.33, y: r * 0.35 }), 0xaab4c0, 0.4, { w: 1.6, gloss: 1 });
    e.satin(S.xf(S.pts(-1, 0.8, 0, -1, 1, 0.8), { s: r * 0.3, x: r * 0.36, y: -r * 0.35 }), 0xd8b678, 0.2, { w: 1.6 });
    e.button(r, r * 0.4, r * 0.26, 0x5f8aa8, 2, 0.5, C.cream);
  }
};

// ------------------------------------------------------------------ and company

const mothWing: Recipe = (e) => {
  e.satin(S.blob(S.pts(0, 0, 7, -9, 15, -9, 14, -1, 6, 3), 5), (x, _y, r) => mix(0xcdb48a, 0xf0e0bd, clamp01(x / 15 + (r - 0.5) * 0.4)), 0.5, { w: 1.5, shadow: 0.3 });
  e.satin(S.blob(S.pts(0, 1, 8, 3, 9, 9, 3, 10), 5), (_x, _y, r) => shade(0xd8c39a, (r - 0.5) * 0.08), 1.2, { w: 1.4, shadow: 0.3 });
  e.knot(9.6, -5, 1.4, 0x8a6c4c, { shadow: 0 });
};
const mothBody: Recipe = (e) => {
  e.satin(S.ellipse(0, 1, 2.6, 7, 0, 14), (_x, y, r) => shade(0xb99c70, -y * 0.01 + (r - 0.5) * 0.08), 0, { w: 1.4, shadow: 0.4 });
  for (const s of [-1, 1]) e.stem(S.curve(S.pts(s, -5, s * 3, -10, s * 6, -11)), 0x8a6c4c, { w: 0.9, shadow: 0 });
};
/** There is nobody there, madam, and he is not to be disturbed. */
const duck: Recipe = (e) => {
  e.back(S.curve(S.pts(-22, 4, -30, 1, -30, -6, -22, -7, 18, -6)), 0xc3cad2, { w: 2, len: 6, gloss: 1, shadow: 0.8 });
  e.back(S.pts(-22, 4, 18, 3), 0xc3cad2, { w: 1.8, len: 7, gloss: 1, shadow: 0.7 });
  const b = S.blob(S.pts(12, 6, 13, -8, 20, -14, 28, -12, 30, -5, 27, 0, 30, 6, 22, 9), 5);
  felt(e, b, 0xe8c45c, { puff: 6, shadow: 0.9 });
  turn(e, b, shade(0xe8c45c, -0.1), { depth: 6, w: 1.4 });
  turn(e, b, 0xf7e09a, { depth: 4, w: 1.3, toward: LIT });
  e.satin(S.pts(29, -8, 37, -6, 29, -3), 0xcf7c3c, 0, { w: 1.4 });
  e.bead(24.6, -7.6, 1.3, 0x2b2126, { shadow: 0 });
};
/** On the flag pin. At home it says FULL. */
const plate = (says: string, size: number): Recipe => (e) => {
  for (const x of [-10, 10]) e.stem(S.pts(0, 0, x, 9), 0x6b5038, { w: 1, shadow: 0.4 });
  e.fabric(S.rect(-18, 8, 36, 16, 1.6), { color: 0xf1e5cb, weave: Weave.Linen, puff: 2.4, lift: 0.8, shadow: 0.9, pitch: 0.9 });
  e.back(S.rect(-16.2, 9.8, 32.4, 12.4, 1), 0xa8875a, { w: 0.8, len: 2.2, closed: true, shadow: 0.1 });
  hand(e, says, 0, 20, size, 0x3a2530, { align: 'center', w: 1.35, shake: 0.4 });
};
/** A square of darning on whoever has just had it done. */
const darn: Recipe = (e) => {
  for (let i = 0; i < 5; i++) e.line(-4 + i * 2, -4.6, -4 + i * 2, 4.6, 0x7f9aa0, { w: 1.1, shadow: 0.3 });
  for (let j = 0; j < 5; j++) for (let i = j % 2; i < 5; i += 2) e.line(-5 + i * 2, -4 + j * 2, -3 + i * 2, -4 + j * 2, 0xe6cf98, { w: 1.2, shadow: 0.4 });
};

/** Some of the thread that was on the reel, round a needle lying along +x. */
const coil = (c: Rgb): Recipe => (e) => {
  for (let i = 0; i < 11; i++) e.line(i * 1.5 - 0.8, -3.7, i * 1.5 + 0.8, 3.7, shade(c, 0.05 - (i % 3) * 0.04), { w: 1.9, gloss: 0.9, shadow: 0.4 });
};
/** What has come off on the way, and what is going back in. */
const lint: Recipe = (e) => { for (const [x, y, r] of [[-4, 1, 3.4], [1, -2, 4], [5, 1.4, 3], [0, 3, 2.8]] as const) e.knot(x, y, r, 0xd9cbb0, { shadow: 0.2, gloss: 0.1 }); };
const stuffing: Recipe = (e) => {
  e.paint(S.blob(S.pts(-9, 2, -7, -6, 0, -8, 7, -5, 9, 2, 4, 7, -5, 7)), (_x, y, r) => mix(0xffffff, 0xe9d9c0, clamp01((y + 8) / 18 + r * 0.3)), (x, y) => Math.atan2(y, x) + 1.4, { w: 2.4, len: 7 });
};
/** A hand, holding on to the edge of something from behind. Fingers to the left. */
const mitt: Recipe = (e) => {
  e.fabric(S.blob(S.pts(-4, -3, 1, -3.8, 4, -1, 3.6, 2.6, 0, 3.8, -4, 2.8), 5), { color: 0xf3e3c6, weave: Weave.Linen, puff: 3, lift: 0.95, shadow: 0.9, pitch: 1.3 });
};
/** One more for the house, so that there is a pin to everything. */
const plumPin: Recipe = (e) => {
  e.fabric(S.pts(-0.95, 2, -0.8, -26, 0.8, -26, 0.95, 2), { color: 0xc9d2dc, weave: Weave.Silk, puff: 0.9, lift: 1.2, gloss: 1, shadow: 0.7, pitch: 0.6, angle: Math.PI / 2 });
  e.bead(0, -29, 4.3, 0xc98a4e, { shadow: 0.7 });
};

// ------------------------------------------------------------------ her head, in pieces, so that it can turn

/** The same head as anywhere (art/doll.ts), but every piece of it is sewn by itself. The scene puts them together: see `visage`. */
const yarn = ramp([[0, 0xf0584a], [0.5, DOLL.yarn], [1, DOLL.yarnDark]]);
const hairBack: Recipe = (e) => e.paint(S.blob(S.pts(-19, 2, -17, -13, 0, -21, 17, -13, 19, 2, 15, 13, 0, 11, -15, 13)), (_x, y, r) => yarn(0.45 + (y + 10) / 40 + (r - 0.5) * 0.3), (x) => Math.PI / 2 + x * 0.03, { w: 3.1, len: 13, spacing: 2.6 });
const face: Recipe = (e) => void e.fabric(S.blob(S.pts(-16, 1, -14, -10, 0, -16, 14, -10, 16, 1, 11, 12, 0, 15.5, -11, 12)), { color: DOLL.linen, weave: Weave.Linen, puff: 12, lift: 0.95, shadow: 0.55, pitch: 1.35 });
/** What there is on the front of it: where it goes, and what it is. */
export const FEATURES: readonly (readonly [name: string, x: number, y: number])[] = [['cheek', -10, 6.4], ['cheek', 10, 6.4], ['mouth', 0, 8.6], ['black', -6.1, 0.6], ['blue', 6.3, 0.4]];
/** The fringe, a lock at a time, from the parting (1,-18) to where each ends. */
export const LOCKS: readonly (readonly [x: number, y: number, w: number, bend: number])[] = [[-15, -1, 8, -4], [15.5, -2, 8, 4], [-7, -6, 7, -1.5], [6, -7, 7, 1.5], [0, -8.5, 6, 0]];
const lock = (x: number, y: number, w: number, bend: number): Recipe => (e) =>
  void e.satinPath(S.curve(S.pts(0, 0, (x - 1) / 2 + bend, (y + 18) / 2, x - 1, y + 18)), (t) => w * (1 - t * 0.75), (_x, yy, r) => yarn(0.1 + yy / 26 + (r - 0.5) * 0.25), { w: 1.7, slant: 1.4 });
const HEAD: Record<string, Recipe> = {
  hair: hairBack, face,
  cheek: (e) => e.satin(S.ellipse(0, 0, 3.1, 2.2), DOLL.cheek, 0.35, { w: 1.1, shadow: 0.15 }),
  black: (e) => e.button(0, 0, 3.9, 0x231a1c, 2, 0.5, null, { shadow: 0.8, gloss: 0.3 }),
  blue: (e) => e.button(0, 0, 4.4, 0x3d6ea3, 4, 0.3, 0xf3e6cf, { shadow: 0.8 }),
  /** For when something lands on her head. */
  oh: (e) => e.knot(0, 0.4, 1.9, 0x7c2f2c, { shadow: 0.2 }),
  mouth: (e) => e.back(S.curve(S.pts(-3, -0.4, 0, 1, 3.2, -0.6)), 0x9a3b34, { w: 1.2, len: 2 }),
};

/** Recipes, and how much more closely than usual each has to be sewn. */
const PARTS: Record<string, readonly [Recipe, number?]> = {
  dome: [dome], under: [under], flapC: [flap(CREAM, 0x3f8c84), 1.2], flapT: [flap(TEAL, CREAM), 1.2], pole: [pole], crook: [crook],
  soft: [soft, 1.6], lid: [lid], tray: [tray, 1.1], handle: [handle, 1.4], latch: [latch, 1.4], trestle: [trestle, 1.3], step: [step, 1.3],
  lamp: [lamp, 1.5], glass: [glass, 1.5], flame: [flame, 1.5], tillBack: [tillBack, 1.4], tillFront: [tillFront, 1.4],
  mushroom: [mushroom, 2.2], ring: [ring, 1.6], mitt: [mitt, 3], lint: [lint], stuffing: [stuffing, 1.4], 'him.pin-plum': [plumPin, 1.7], sold: [sold, 1.8], mothWing: [mothWing, 1.6], mothBody: [mothBody, 1.6], duck: [duck, 1.4], open: [plate('OPEN', 8), 2.2], closed: [plate('CLOSED', 6.6), 2.2], darn: [darn, 3],
};
export const defineStall = (a: Atlas): void => {
  for (const [k, [r, s]] of Object.entries({ ...PARTS, ...GROUND_PARTS })) a.define(`stall/${k}`, r, s ?? 1);
  for (const f of CLOTHS) a.define(`stall/cloth.${f}`, swatch(f), 1.6);
  for (const [k, r] of Object.entries(HEAD)) a.define(`stall/her.${k}`, r, 3.2);
  LOCKS.forEach(([x, y, w, bend], i) => a.define(`stall/her.lock${i}`, lock(x, y, w, bend), 3.2));
  // Mr. Pomfret, near enough to count the pile on him.
  for (const [k, r] of Object.entries(HOUSEHOLD)) if (k.startsWith('pomfret/') && k !== 'pomfret/sign') a.define(k.replace('pomfret/', 'stall/him.'), r, 1.7);
};
/** Sews what every stall has, and what is only wanted in this part of the quilt, before the lights go up. */
export const sewStall = (a: Atlas, uses: readonly string[]): void =>
  void a.warm((n) => n.startsWith('stall/') && !/\/(ticket|reel|slip|pattern|notion|coil)\./.test(n) && (GROUND_PARTS[n.slice(6)] === undefined || uses.includes(n.slice(6))));
/** Whatever is particular to tonight's counter. Names say what is on them, so that nothing is ever yesterday's. */
export const priced = (a: Atlas, price: number): string => fresh(a, `stall/ticket.${price}`, ticket(price), 1.8);
export const coilOf = (a: Atlas, id: string, c: Rgb): string => fresh(a, `stall/coil.${id}`, coil(c), 3);
export const wound = (a: Atlas, id: string, c: Rgb): string => fresh(a, `stall/reel.${id}`, reel(c), 1.6);
export const slipOf = (a: Atlas, id: PatternId): readonly [string, string] => [fresh(a, `stall/slip.${id}`, slip(id), 1.6), fresh(a, `stall/pattern.${id}`, slipOpen(id), 1.3)];
export const goodsOf = (a: Atlas, id: string, icon: Recipe): string => fresh(a, `stall/notion.${id}`, icon, 2);
const fresh = (a: Atlas, name: string, r: Recipe, k: number): string => {
  if (!a.has(name)) a.define(name, r, k);
  return name;
};
