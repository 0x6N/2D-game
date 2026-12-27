// Where he has put up tonight. The stall is always the same one; the dark round it is not.
// Each ground is a landscape quilt: strips of cloth for the distance, and needlework where there is light to see it by.
import { type Emb, type FabricOpts, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { type Rgb, b8, g8, mix, r8, ramp, rgb, shade } from '../../core/color.ts';
import { clamp01, lerp, pointInPolygon, smoothstep } from '../../core/math.ts';
import { hash1 } from '../../core/rng.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import { DEFAULT_MOOD, Glow, type Mood, type Renderer } from '../../gfx/renderer.ts';
import type { Batch } from '../../gfx/batch.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import { LIT, drape, felt, foliage, metal, put, rounded, tube, turn, twine } from '../motifs/kit.ts';

/** All of it: far enough out for the widest screen and the tallest telephone. */
const X0 = -560, X1 = 980, TOP = -530, Y1 = 1070, WIDE = X1 - X0;
export const GROUND_RECT = [X0, TOP, WIDE, Y1 - TOP] as const;

export interface Ground {
  mood: Mood;
  floor: Recipe;
  /** Of the sprites below, the ones that belong here. */
  uses: readonly string[];
  /** What is alive behind the stall, and what only hangs there and turns. `settled`: 1 once everybody has stopped arriving. `jolt`: up to 1 when Mr. Pomfret has just been paid. */
  live: (b: Batch, t: number, settled: number, jolt: number) => void;
  /** Nearer than anybody, and out of focus: sprite, place, size, how much of the breeze it gets, and whether it keeps to the bottom of the picture however tall that is. */
  near: readonly (readonly [name: string, x: number, y: number, s: number, sway: number, low: boolean])[];
  /** The colour of the dark, where it catches the far side of her. */
  rim: Rgb;
  lights?: (r: Renderer, t: number) => void;
}

/** A strip of cloth from side to side whose upper edge wanders about y; everything below it is the next strip's business. */
const strip = (e: Emb, y: number, down: number, o: FabricOpts, amp = 9, wave = 260, seed = 1): S.Shape => {
  const p: S.Shape = [], n = 46;
  for (let i = 0; i <= n; i++) {
    const x = lerp(X0, X1, i / n);
    p.push(x, y + Math.sin(x / wave * 6.28 + seed * 2.1) * amp + Math.sin(x / wave * 2.7 + seed) * amp * 0.7);
  }
  const top = p.slice();
  p.push(X1, y + down, X0, y + down);
  e.fabric(p, { weave: Weave.Linen, puff: 22, lift: 0.42, shadow: 0.7, pitch: 2, gloss: 0.15, ...o });
  return top;
};
const lower = (p: S.Shape, d: number): S.Shape => p.map((v, i) => (i & 1 ? v + d : v));

// ------------------------------------------------------------------ the light, where it falls

/** 1 on the ground under the lamp, 0 where it has given up. The suitcase is in the way of it, so there is less of it to the right. */
const pool = (x: number, y: number): number => {
  const dx = x + 122, dy = y - 238;
  return 1 - smoothstep(0.12, 1, Math.hypot(dx / (dx > 0 ? 360 : 270), dy / (dy > 0 ? 130 : 150)));
};
/** A colour of the ground, as it is at (x, y): warm in the light, and out of it the colour things go when nobody is looking. */
const lay = (c: Rgb, x: number, y: number, dim = 0.5): Rgb => {
  const under = 1 - smoothstep(0.3, 1, Math.hypot((x - 96) / 190, (y - 214) / 34)), k = pool(x, y) * (1 - under * 0.6), l = lerp(dim, 1.1, k);
  return rgb(r8(c) * l * lerp(0.9, 1.1, k), g8(c) * l, b8(c) * l * lerp(1.12, 0.84, k));
};
/** The middle of it. */
const mid = (p: S.Shape): readonly [number, number] => { const b = S.bounds(p); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; };

// ------------------------------------------------------------------ the garden, about eleven

const garden: Recipe = (e) => {
  e.fabric(S.rect(X0, TOP, WIDE, 800), { color: 0x181d3b, weave: Weave.Linen, puff: 0, shadow: 0, pitch: 2.2 });
  const sky: [number, Rgb, Weave][] = [[-318, 0x1e264c, Weave.Linen], [-226, 0x263059, Weave.Felt], [-142, 0x303b68, Weave.Linen], [-66, 0x3f4974, Weave.Felt]];
  sky.forEach(([y, c, w], i) => {
    const top = strip(e, y, 260, { color: c, weave: w }, 10, 420, i + 3);
    e.run(lower(top, 13), shade(c, 0.09), { w: 1.7, len: 6.4, gap: 5, shadow: 0.2, gloss: 0.3 });
  });
  // the moon is a button off something good
  const mx = -262, my = -214;
  for (const [r, a] of [[48, 0.2], [62, 0.14], [79, 0.08]] as const) e.run(S.ellipse(mx, my, r, r, 0, 60), shade(0x3a4778, a), { w: 2, len: 7, gap: 7, closed: true, shadow: 0, gloss: 0.4 });
  e.button(mx, my, 35, 0xe6dcc2, 4, 0.5, 0xb8a98c, { shadow: 0.7, gloss: 0.5 });
  for (let i = 0; i < 44; i++) {
    const x = lerp(X0, X1, e.rnd()), y = TOP + 10 + e.rnd() * 430;
    if (Math.hypot(x - mx, y - my) > 96) e.knot(x, y, 1.3 + e.rnd() * 1.5, 0xd9cda8, { shadow: 0, gloss: 0.3 });
  }
  // hedges, one behind the other
  const hedge = (y: number, c: Rgb, bump: number, seed: number): void => {
    const p: S.Shape = [], n = 58;
    for (let i = 0; i <= n; i++) { const x = lerp(X0, X1, i / n); p.push(x, y - Math.abs(Math.sin(i * 1.13 + seed)) * bump - hash1(i * 7 + seed) * bump * 0.5); }
    const top = S.curve(p, 2);
    e.fabric([...top, X1, 160, X0, 160], { color: c, weave: Weave.Felt, puff: 20, lift: 0.6, shadow: 0.8, pitch: 2 });
    // leaves, where there is any light to see leaves by: the moon along the top, the lamp for a little way round itself
    for (const q of S.resample(top, 5.4)) if (q.x < 420) for (let k = 0; k < 2; k++) {
      const d = 2 + (k + e.rnd()) * 9, a = 2.2 + (e.rnd() - 0.5) * 1.7, l = 5 + e.rnd() * 4;
      e.line(q.x + (e.rnd() - 0.5) * 6, q.y + d, q.x + Math.cos(a) * l, q.y + d + Math.sin(a) * l, mix(shade(c, 0.12 - k * 0.05 - e.rnd() * 0.05), 0xb79a5c, clamp01(1 - Math.hypot(q.x + 118, q.y + 20) / 170) * 0.55), { w: 2.2, shadow: 0.3, gloss: 0.4 });
    }
  };
  hedge(4, 0x24384a, 26, 3);
  hedge(36, 0x25443f, 24, 11);
  // the lawn, mown this morning, in stripes that all go to the same place
  const HY = 66, vx = 120, G1: Rgb = 0x35523f, G2: Rgb = 0x2c483a;
  e.fabric(S.rect(X0, HY, WIDE, 1010), { color: G1, weave: Weave.Linen, puff: 10, lift: 0.4, shadow: 0.8, pitch: 2.4 });
  for (let k = -9; k < 9; k++) {
    const a = k * 168, b = a + 84, at = (u: number, y: number): number => vx + (u * (y - (HY - 90))) / 300;
    e.fabric(S.pts(at(a, HY + 4), HY + 4, at(b, HY + 4), HY + 4, at(b, Y1), Y1, at(a, Y1), Y1), { color: G2, weave: Weave.Linen, puff: 5, lift: 0.3, shadow: 0, pitch: 2.4 });
  }
  const blade = ramp([[0, 0x2f4d42], [0.4, 0x4f7447], [0.75, 0x9aac58], [1, 0xc6c873]]);
  // grass: a stitch or two at a time, finer the further off
  for (let y = HY + 4; y < 420; ) {
    const near = (y - HY) / 200, h = 6 + near * 13, gap = 5 + near * 8.5;
    for (let x = X0 - 6; x < X1; x += gap * (0.6 + e.rnd() * 0.9)) {
      if (x > 330 && e.rnd() < 0.45) continue;
      const c = shade(blade(clamp01(pool(x, y) * (1 - 0.7 * (1 - smoothstep(0.3, 1, Math.hypot((x - 96) / 190, (y - 214) / 34)))) + (e.rnd() - 0.5) * 0.26)), (e.rnd() - 0.5) * 0.05), l = h * (0.6 + e.rnd() * 0.8), a = -Math.PI / 2 + (e.rnd() - 0.5) * 1.1;
      e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, c, { w: 1.7 + near * 0.9, shadow: 0.35, gloss: 0.5 });
    }
    y += 5.5 + near * 9;
  }
  // and in the light itself, all of it
  for (let i = 0; i < 1500; i++) {
    const x = -400 + e.rnd() * 660, y = 150 + e.rnd() * 200, k = pool(x, y), u = (y - HY) / 200;
    if (e.rnd() * 0.9 > k || k < 0.24) continue;
    const a = -Math.PI / 2 + (e.rnd() - 0.5) * 1.3, l = (5 + u * 11) * (0.7 + e.rnd() * 0.6);
    e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, shade(blade(clamp01(k * 0.95 - e.rnd() * 0.3)), (e.rnd() - 0.5) * 0.06), { w: 1.8 + u * 0.7, shadow: 0.4, gloss: 0.6 });
  }
  for (let i = 0; i < 160; i++) {
    const x = lerp(X0, X1, e.rnd()), y = 430 + e.rnd() * 620, a = -1.57 + (e.rnd() - 0.5) * 1.2, l = 18 + e.rnd() * 14;
    e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, shade(0x3a5743, (e.rnd() - 0.5) * 0.1), { w: 2.6, shadow: 0.3 });
  }
  // a border, seen from underneath: this is what a foxglove looks like to a snail
  const leafy = (x: number, y: number, n: number, l: number, c: Rgb, sp = 2.3): void => {
    for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) - 0.5 : 0; foliage(e, x + u * 14, y, l * (1 - Math.abs(u) * 0.45) * (0.9 + e.rnd() * 0.2), l * 0.34, -Math.PI / 2 + u * sp, { c: shade(c, (e.rnd() - 0.5) * 0.05), curl: u * 0.9, w: 2.7 }); }
  };
  const glove = (x: number, y0: number, h: number, s: number, lean: number, c: Rgb): void => {
    const path = S.curve(S.pts(x, y0, x + lean * 0.35, y0 - h * 0.55, x + lean, y0 - h)), q = S.resample(path, 13 * s);
    e.stem(path, 0x4d6b45, { w: 3.6 * s, shadow: 0.6 });
    q.forEach((p, i) => {
      const u = i / q.length;
      if (u < 0.42) return;
      const k = s * (1.25 - (u - 0.42) * 1.35), side = i % 2 ? 1 : -1, bx = p.x + side * 4 * k, by = p.y;
      if (k < 0.62) return void e.knot(p.x + side * 3 * s, p.y, 3.2 * s, mix(c, 0x6f8b55, 0.5));
      const bell = S.xf(S.blob(S.pts(-4, -2, 4, -2, 6, 8, 9, 17, 0, 20, -9, 17, -6, 8), 4), { x: bx, y: by, s: k, rot: -side * 0.75 });
      e.fabric(bell, { color: c, weave: Weave.Felt, puff: 5 * k, lift: 0.9, shadow: 0.7, pitch: 1.5 });
      const m = S.xf(S.ellipse(0, 17, 6.6, 3, 0, 14), { x: bx, y: by, s: k, rot: -side * 0.75 });
      e.satin(m, shade(c, -0.16), 0.3, { w: 1.6, shadow: 0 });
    });
  };
  glove(-404, 112, 330, 1.35, 26, 0x9a6f96);
  leafy(-404, 122, 7, 86, 0x3f6149);
  glove(356, 104, 300, 1.2, -16, 0x8a6a93);
  leafy(330, 112, 6, 78, 0x3a5b48);
  glove(520, 118, 420, 1.5, 30, 0x8f6c95);
  leafy(520, 126, 7, 96, 0x35543f);
  leafy(720, 116, 6, 80, 0x35543f);
  glove(860, 122, 360, 1.4, -22, 0x86668e);
  leafy(-356, 166, 5, 62, 0x456847);
  // small daisies, shut for the night
  for (const [x, y] of [[-150, 232], [-292, 286], [236, 262], [296, 236], [180, 292], [-86, 300], [40, 330], [-210, 352], [410, 300]] as const) {
    e.stem(S.curve(S.pts(x, y, x + 2, y - 9, x + 1, y - 17)), 0x6f8b4c, { w: 2.2, shadow: 0.4 });
    for (const k of [-0.5, 0, 0.5]) e.satin(S.leaf(x + 1, y - 15, 13, 5.4, -Math.PI / 2 + k, 0.6), k ? 0xe7cfc4 : 0xf6ecd4, 1.5, { w: 1.7, shadow: 0.4 });
  }
};

// ------------------------------------------------------------------ things that lie flat

/** Ground in perspective, the eye at height HOR over a point at EYE. `z` runs away from us, in the same units as `x` across. */
const HOR = -20, EYE = 110, FAR = 420;
const onto = (x: number, z: number): [number, number] => [EYE + (x * FAR) / z, HOR + (FAR * 100) / z];
/** One flat piece of it, drawn in a little so that the joint shows. */
const slab = (x0: number, x1: number, z0: number, z1: number, gap = 0.6): S.Shape => {
  const a = onto(x0, z1), b = onto(x1, z1), c = onto(x1, z0), d = onto(x0, z0), g = gap * (c[1] - HOR) * 0.009;
  return [a[0] + g, a[1] + g, b[0] - g, b[1] + g, c[0] - g, c[1] - g, d[0] + g, d[1] - g];
};

// ------------------------------------------------------------------ the harbour, after everybody has gone home

const harbour: Recipe = (e) => {
  e.fabric(S.rect(X0, TOP, WIDE, 700), { color: 0x142331, weave: Weave.Linen, puff: 0, shadow: 0 });
  ([[-300, 0x1a2d3c, Weave.Felt], [-206, 0x213848, Weave.Linen], [-128, 0x2a4555, Weave.Felt], [-60, 0x375462, Weave.Linen]] as [number, Rgb, Weave][]).forEach(([y, c, w], i) => {
    const top = strip(e, y, 260, { color: c, weave: w }, 7, 520, i + 5);
    e.run(lower(top, 12), shade(c, 0.08), { w: 1.7, len: 6.4, gap: 5, shadow: 0.2, gloss: 0.3 });
  });
  for (let i = 0; i < 30; i++) e.knot(lerp(X0, X1, e.rnd()), TOP + 10 + e.rnd() * 350, 1.2 + e.rnd() * 1.3, 0xd2c8a6, { shadow: 0, gloss: 0.3 });
  // the other side: a hill, a chapel, and who is still up
  const hill: S.Shape = [], n = 60;
  for (let i = 0; i <= n; i++) { const x = lerp(X0, X1, i / n); hill.push(x, 8 - 20 * Math.sin(i * 0.21 + 0.6) ** 2 - hash1(i * 3 + 5) * 5 - (i % 4 === 1 ? 5 : 0)); }
  e.fabric([...hill, X1, 60, X0, 60], { color: 0x182b38, weave: Weave.Felt, puff: 9, lift: 0.5, shadow: 0.7, pitch: 1.8 });
  e.fabric(S.pts(-268, 0, -268, -24, -263, -38, -258, -24, -258, 0), { color: 0x182b38, weave: Weave.Felt, puff: 3, shadow: 0.6 });
  const WY = 16;
  e.fabric(S.rect(X0, WY, WIDE, 110), { color: 0x1d404c, weave: Weave.Silk, puff: 6, lift: 0.4, shadow: 0.6, pitch: 3, gloss: 0.7 });
  for (let j = 0; j < 9; j++) {
    const y = WY + 5 + j * 8.4 + j * j * 0.25;
    for (let x = X0 + e.rnd() * 30; x < X1; ) {
      const l = 16 + e.rnd() * 34 + j * 3, c = e.rnd();
      if (!(x > 330 && e.rnd() < 0.4)) e.line(x, y, x + l, y + (e.rnd() - 0.5) * 1.4, c < 0.5 ? 0x2c5866 : c < 0.8 ? 0x16323e : 0x3c6d78, { w: 1.8 + j * 0.1, shadow: 0.1, gloss: 0.8, twist: 0.3 });
      x += l + 8 + e.rnd() * 26;
    }
  }
  for (const x of [-478, -430, -396, -372, -312, -296, -246, -232, -204, -186, -174, 236, 262, 284, 300, 330, 380, 412, 470, 530, 560, 640, 700, 760, 822, 900]) {
    const y = 2 + hash1(x) * 9, warm: Rgb = hash1(x * 3) < 0.7 ? 0xe9ad52 : 0xd98b4a, big = hash1(x * 7);
    e.knot(x, y, 1.5 + big, warm, { shadow: 0, gloss: 0.2 });
    // and again in the water, less sure of itself
    for (let k = 0; k < 3 + big * 5; k++) e.line(x - 5 + k * 0.4 + (e.rnd() - 0.5) * 5, WY + 5 + k * 7.6, x + 3 + (e.rnd() - 0.2) * 5, WY + 5 + k * 7.6, mix(warm, 0x2c5866, 0.12 + k * 0.11), { w: 2, shadow: 0, gloss: 0.6 });
  }
  // somebody's boat, tied up: mast, boom, and a sail put away by someone who meant it
  const ox = 760, bx = -300 + ox, mastTop = -262;
  for (const [x0, x1] of [[bx + 7, bx + 112], [bx + 6, bx - 210], [bx + 7, bx + 60]] as const) e.back(S.curve(S.pts(x0, mastTop + 14, (x0 + x1) / 2 + 2, (mastTop + 78) / 2 + 8, x1, 62)), 0x5d6a6a, { w: 1.5, len: 11, shadow: 0.2, gloss: 0.3 });
  e.satinPath(S.pts(bx, 74, bx + 7, mastTop), (t) => 9 - t * 3.6, (x, _y, r) => shade(0x6d5140, (x - bx - 3) * 0.016 + (r - 0.5) * 0.05), { w: 2.4, slant: 0.05, shadow: 0.7 });
  const off = (p: S.Shape): S.Shape => p.map((v, i) => (i & 1 ? v : v + ox)), hull = off([...S.curve(S.pts(-470, 58, -400, 66, -300, 66, -214, 50)), ...S.curve(S.pts(-222, 84, -240, 112, -440, 112, -470, 58))]);
  felt(e, hull, 0x2b4f4b, { puff: 12 });
  e.satinPath(off(S.curve(S.pts(-470, 57, -400, 65, -300, 65, -213, 49))), 5.4, (_x, _y, r) => shade(0xb7a47e, (r - 0.5) * 0.06), { w: 2, slant: 0.2, shadow: 0.6 });
  e.stem(off(S.curve(S.pts(-462, 74, -396, 80, -300, 80, -222, 66))), 0x8fa08f, { w: 2, len: 8, shadow: 0.1 });
  e.satinPath(S.pts(bx + 2, 34, bx - 190, 40), 5, 0x5a4435, { w: 2, shadow: 0.6 });
  const roll = S.curve(S.pts(bx - 6, 27, bx - 60, 22, bx - 120, 29, bx - 180, 30));
  e.satinPath(roll, (t) => 17 - t * 6 + Math.sin(t * 30) * 1.6, (_x, y, r) => shade(0xa09478, (24 - y) * 0.012 + (r - 0.5) * 0.06), { w: 2.8, slant: 0.7, shadow: 0.6, gloss: 0.4 });
  for (let k = 0; k < 5; k++) e.line(bx - 26 - k * 36, 14, bx - 22 - k * 36, 42, 0x4c3f36, { w: 2.2, shadow: 0.5 });
  e.knot(bx + 7.4, mastTop - 4, 3.6, 0xe9b35a, { shadow: 0 });
  for (const r of [9, 15]) e.run(S.ellipse(bx + 7.4, mastTop - 4, r, r, 0, 24), 0xb58f56, { w: 1.4, len: 3.4, gap: 4, closed: true, shadow: 0, gloss: 0.3 });
  // the quay: big square stones, laid by people who did not expect to be asked about it
  e.fabric(S.rect(X0, 92, WIDE, 990), { color: 0x2a323b, weave: Weave.Felt, puff: 6, lift: 0.5, shadow: 0.9, pitch: 2 });
  const stone = [0x7b8088, 0x888784, 0x757d88, 0x918a80, 0x808488];
  let z = FAR * 100 / 112, row = 0;
  while (z > 38) {
    const dz = 44, z1 = z, z0 = Math.max(37, z - dz), lo = ((X0 - EYE) * z1) / FAR, hi = ((X1 - EYE) * z1) / FAR;
    for (let x = Math.floor(lo / 92) * 92 + (row % 2) * 46, i = 0; x < hi; i++) {
      const w = 78 + hash1(row * 31 + i * 7) * 30, p = slab(x, x + w, z0, z1), b = S.bounds(p), c = lay(stone[Math.floor(hash1(row * 17 + i * 13) * 5)]!, ...mid(p), 0.62);
      x += w;
      if (b.x1 < X0 || b.x0 > X1) continue;
      e.fabric(p, { color: c, weave: Weave.Linen, puff: Math.min(9, (b.y1 - b.y0) * 0.24), lift: 0.75, shadow: 0.3, pitch: 2.6, gloss: 0.8 });
      const m = b.x0 > 340 ? 2 : Math.min(12, Math.round((b.x1 - b.x0) * (b.y1 - b.y0) / 420));
      for (let k = 0; k < m; k++) { const px = lerp(b.x0 + 8, b.x1 - 8, e.rnd()), py = lerp(b.y0 + 4, b.y1 - 4, e.rnd()), l = 4 + e.rnd() * 11; e.line(px, py, px + l, py + (e.rnd() - 0.5) * 2, shade(c, e.rnd() < 0.55 ? 0.05 : -0.07), { w: 1.5, shadow: 0, gloss: 0.4 }); }
      // moss, where the sun does not get
      if (hash1(row * 5 + i * 3) < 0.5) for (let k = 0; k < 7; k++) e.knot(lerp(p[6]!, p[4]!, e.rnd() * 0.6), p[7]! + 1 + e.rnd() * 1.5, 1.6 + e.rnd() * 1.2, shade(0x55734f, (e.rnd() - 0.5) * 0.1), { shadow: 0.2 });
    }
    z = z0;
    row++;
  }
  // it rained at tea time
  const wet = S.blob(S.pts(-136, 266, -92, 253, -20, 252, 36, 262, 20, 277, -50, 283, -118, 279), 6);
  e.fabric(wet, { color: 0x2c4a5c, weave: Weave.Silk, puff: 4, lift: 0.7, shadow: 0.5, gloss: 1, pitch: 3 });
  for (let k = 0; k < 7; k++) e.line(-102 + (e.rnd() - 0.5) * 10, 255.5 + k * 3.7, -70 + (e.rnd() - 0.5) * 16, 255.5 + k * 3.7, mix(0xffd68a, 0x9a8258, k / 8), { w: 2.2, shadow: 0, gloss: 1 });
  for (let k = 0; k < 9; k++) { const x = -60 + e.rnd() * 66, y = 256 + e.rnd() * 20; e.line(x, y, x + 10 + e.rnd() * 16, y, 0x5f8192, { w: 1.6, shadow: 0, gloss: 1 }); }
  put(e, { x: PERCH.x, y: PERCH.y, s: 0.84 }, (q) => bollard(q, 0, 0));
};
/** Where the bollard stands, and so where whoever is asleep on it sleeps. */
const PERCH = { x: -272, y: 118 } as const;
/** Cast iron, tarred, and somebody asleep on it. */
const bollard = (e: Emb, x: number, y: number): void => {
  const iron = metal('iron'), body = [...S.curve(S.pts(x - 24, y - 6, x - 19, y - 30, x - 18, y - 52, x - 22, y - 66)), ...S.curve(S.pts(x + 22, y - 66, x + 18, y - 52, x + 19, y - 30, x + 24, y - 6))];
  e.satin(S.ellipse(x + 6, y + 2, 44, 10, 0, 28), 0x20262e, 0, { w: 2.4, shadow: 0.6, gloss: 0.1 });
  felt(e, S.ellipse(x, y - 4, 34, 9, 0, 28), 0x3a3943, { puff: 5 });
  tube(e, S.ellipse(x, y - 6, 33, 8, 0, 28), iron, { w: 2.2, len: 24, shadow: 0.1 });
  felt(e, body, 0x3b3a45, { puff: 14 });
  tube(e, body, (t) => mix(iron(t), 0xb07a45, 0.26 * clamp01((t - 0.55) * 3)), { w: 2.4, len: 30, shadow: 0.1 });
  const top = S.ellipse(x, y - 72, 32, 11, 0, 28);
  felt(e, [...S.arc(x, y - 72, 32, 11, Math.PI, 0, 16), ...S.arc(x, y - 64, 31, 10, 0, Math.PI, 16)], 0x34333d, { puff: 8 });
  tube(e, top, (t) => mix(iron(t), 0xc08a55, 0.3 * clamp01((t - 0.5) * 2.6)), { w: 2.2, len: 24, shadow: 0.2 });
  for (let k = 0; k < 3; k++) twine(e, S.arc(x, y - 26 - k * 7.6, 23 - k * 0.8, 7, Math.PI, 0, 16), 6.2, shade(0xb39a6c, -k * 0.02), { shadow: 0.7 });
  twine(e, S.curve(S.pts(x - 22, y - 28, x - 60, y - 10, x - 110, y - 34, x - 220, y - 52)), 6, 0xa48c62);
};
// ------------------------------------------------------------------ the theatre, stage left, during the moon

const theatre: Recipe = (e) => {
  e.fabric(S.rect(X0, TOP, WIDE, 740), { color: 0x140f1c, weave: Weave.Felt, puff: 0, shadow: 0 });
  // what there is to see through the gap: somebody's idea of a night
  const gx0 = -410, gx1 = -156;
  ([[TOP, 0x35407c], [-250, 0x46528f], [-120, 0x5a66a0], [-10, 0x7a7fae]] as [number, Rgb][]).forEach(([y, c], i) => {
    const p: S.Shape = [];
    for (let k = 0; k <= 10; k++) p.push(lerp(gx0, gx1 + 30, k / 10), y + (i ? Math.sin(k * 0.9 + i) * 8 : 0));
    e.fabric([...p, gx1 + 30, 100, gx0, 100], { color: c, weave: Weave.Silk, puff: 14, lift: 0.4, shadow: 0.6, pitch: 3, gloss: 0.4 });
  });
  // the stars are off a different production. (The moon hangs in front of them, and turns: see below.)
  for (const [x, y, k, l] of STARS) if (!l) {
    e.back(S.pts(x, TOP, x + 0.6, y - 9), 0x3b4070, { w: 1.2, len: 14, shadow: 0.1 });
    put(e, { x, y, rot: (hash1(x) - 0.5) * 0.7, s: k }, star);
  }
  // canvas hills on a batten, seen a little from behind
  e.fabric(S.blob(S.pts(gx0, 60, -372, 30, -330, 44, -286, 22, -236, 40, -190, 26, gx1 + 20, 48, gx1 + 20, 110, gx0, 110), 5), { color: 0x4d5684, weave: Weave.Linen, puff: 8, lift: 0.6, shadow: 0.9 });
  // boards. They all go to the back wall, which is where the cat sleeps
  const BY = 76, z1 = (FAR * 100) / (BY - HOR), z0 = 37, wood0 = [0x6d5142, 0x7a5b48, 0x624a40, 0x745746];
  e.fabric(S.rect(X0, BY, WIDE, 1000), { color: 0x2b1f22, weave: Weave.Felt, puff: 0, shadow: 0.8 });
  for (let i = -58, k = 0; i < 90; i += 1, k++) {
    const w = 34, p = slab(i * w, (i + 1) * w, z0, z1, 0.28), b = S.bounds(p);
    if (b.x1 < X0 || b.x0 > X1) continue;
    const c = wood0[Math.floor(hash1(k * 7) * 4)]!;
    e.fabric(p, { color: shade(c, -0.05), weave: Weave.Felt, puff: 3, lift: 0.8, shadow: 0.2, pitch: 1.6, gloss: 0.3 });
    if (b.x0 > 420 || b.x1 < -430) continue;
    // grain, and a nail or two
    for (let j = 0; j < 7; j++) {
      const u = 0.14 + 0.72 * e.rnd(), za = lerp(z1, 110, e.rnd()), zb = za - 26 - e.rnd() * 60, a = onto((i + u) * w, za), q = onto((i + u) * w, Math.max(70, zb));
      e.line(a[0], a[1], q[0], q[1], lay(shade(c, e.rnd() < 0.5 ? -0.05 : 0.09), (a[0] + q[0]) / 2, (a[1] + q[1]) / 2, 0.6), { w: 1.3 + (a[1] - BY) * 0.006, shadow: 0, gloss: 0.4 });
    }
    if (hash1(k * 3) < 0.4) { const n = onto((i + 0.5) * w, 150 + hash1(k) * 160); e.knot(n[0], n[1], 1.7, 0x2b2024, { shadow: 0 }); }
  }
  // the tabs, and beyond them the blacks
  const cloth = (x0: number, x1: number, y1: number, c: Rgb, n: number, seed: number, k = 1): void => void drape(e, x0, x1, TOP - 2, y1, c, { n, k, seed, w: 3.6, flare: 1.03, dip: 5 });
  cloth(X0 - 6, -372, 104, 0x4a2c49, 6, 3);
  cloth(-196, -24, 82, 0x3b2640, 6, 9, 0.8);
  cloth(-40, 236, 80, 0x2c2038, 7, 17, 0.6);
  cloth(224, 420, 86, 0x3b2640, 6, 23, 0.8);
  cloth(404, 700, 84, 0x2c2038, 7, 5, 0.6);
  cloth(690, X1 + 10, 90, 0x3b2640, 8, 13, 0.7);
  // an edge of stage light down the one that hangs in it
  for (let y = TOP + 6; y < 74; y += 6.6) e.line(-195 + Math.sin(y * 0.02) * 1.6, y, -190 + e.rnd() * 3, y + 6.4, 0xb8a9d6, { w: 2.4, shadow: 0, gloss: 0.8 });
  // ropes, for whatever has to come down in the second half; and what they come down with
  for (const x of [282, 292, 303]) twine(e, S.pts(x, TOP, x + 0.8, -16), 3.6, 0xa58a62, { shadow: 0.7 });
  const bag = S.blob(S.pts(280, -18, 294, -23, 308, -17, 322, 16, 321, 44, 296, 51, 271, 45, 268, 16), 6);
  e.fabric(bag, { color: 0x8a7556, weave: Weave.Burlap, puff: 17, lift: 1, shadow: 1, pitch: 2 });
  turn(e, bag, 0x5c4b3a, { depth: 15, w: 2.4 });
  turn(e, bag, 0xb79b6e, { depth: 9, w: 2.2, toward: LIT });
  e.satinPath(S.pts(280, -17, 309, -16), 6.4, 0x9c8460, { w: 2, shadow: 0.8 });
};
const STARS: readonly (readonly [x: number, y: number, s: number, loose: number])[] = [[-318, -106, 1.1, 1], [-208, -84, 0.9, 0], [-292, -30, 0.8, 1], [-226, 4, 1, 1], [-352, -196, 0.9, 0], [-370, -60, 1, 0], [-184, -226, 0.8, 0]];
const star: Recipe = (e) => {
  const p = S.star(0, 0, 10, 4.6, 5);
  e.fabric(p, { color: 0xdcc288, weave: Weave.Felt, puff: 4, lift: 0.9, shadow: 0.9, pitch: 1.2 });
  e.stem([...p, p[0]!, p[1]!], 0xa3854e, { w: 1.2, len: 4, shadow: 0 });
};
/** Ply, and somebody has had a go at the horns. */
const moon: Recipe = (e) => {
  const r = 41, p = [...S.arc(0, 0, r, r, -1.75, 2.05, 30), ...S.arc(-17, -2, r * 0.78, r * 0.8, 1.78, -1.5, 24)];
  e.fabric(p, { color: 0xe3c684, weave: Weave.Felt, puff: 10, lift: 0.95, shadow: 1, pitch: 1.6 });
  for (let i = 0; i < 40; i++) {
    const a = lerp(-1.5, 1.85, e.rnd()), q = r * (0.86 + 0.1 * e.rnd()), l = 5 + e.rnd() * 7;
    e.line(Math.cos(a) * q, Math.sin(a) * q, Math.cos(a) * q - Math.sin(a) * l, Math.sin(a) * q + Math.cos(a) * l, shade(0xedd598, (e.rnd() - 0.5) * 0.08), { w: 2, shadow: 0.1, gloss: 0.4 });
  }
  e.run(S.arc(-1, 0, r - 4, r - 4, -1.6, 1.9, 26), 0xa8854c, { w: 1.4, len: 3.6, gap: 2.8, shadow: 0 });
  e.bead(3, -r + 4, 1.9, 0x8a7a66);
};
const string: Recipe = (e) => void e.back(S.pts(0, 0, 0, 100), 0x2c2b45, { w: 1.6, len: 12, shadow: 0.2 });

// ------------------------------------------------------------------ the kitchen floor, with the light off

/** Where the holes are, for whoever lives in it. */
export const HOLE = { x: -262, y: 66, w: 27, h: 46 } as const;
const kitchen: Recipe = (e) => {
  const SY = -38, FY = 66, paint = 0xa89d8b;
  // paper: small flowers, hung the week they moved in
  e.fabric(S.rect(X0, TOP, WIDE, 520), { color: 0x4c5a70, weave: Weave.Linen, puff: 0, shadow: 0, pitch: 2.2 });
  // the window, on the wall, at an angle: it is out there somewhere
  const pane = (u: number, v: number): number[] => [-352 + u * 150 - v * 26, -276 + v * 236 - u * 40];
  for (const [u0, u1] of [[0, 0.47], [0.54, 1]] as const) for (const [v0, v1] of [[0, 0.3], [0.345, 0.645], [0.69, 1]] as const) {
    e.fabric([...pane(u0, v0), ...pane(u1, v0), ...pane(u1, v1), ...pane(u0, v1)], { color: 0x7483a0, weave: Weave.Linen, puff: 7, lift: 0.12, shadow: 0, pitch: 2.2 });
  }
  for (let i = -6; i < 11; i++) for (const d of [-7, -3.6, 25.6, 29]) if (!(i > 4 && d > -5 && d < 26)) e.back(S.pts(i * 92 + d, TOP, i * 92 + d, SY), d < 0 === d < -5 || d > 27 ? 0x5f7088 : 0x6d7c90, { w: 1.4, len: 12, shadow: 0, gloss: 0.3 });
  for (let i = -6; i < 11; i++) for (let j = -2; j < 7; j++) {
    const x = i * 92 + 11 + (j & 1 ? 46 : 0), y = -400 + j * 62;
    if (x > 460 && (i + j) % 2) continue;
    e.stem(S.curve(S.pts(x - 7, y + 17, x + 2, y + 6, x - 1, y - 5)), 0x6d8577, { w: 1.7, shadow: 0.1 });
    e.satin(S.leaf(x - 1, y + 8, 12, 5.4, -0.4), 0x76907e, 0.4, { w: 1.5, shadow: 0.1 });
    e.satin(S.leaf(x - 4, y + 12, 11, 5, 3.4), 0x65806f, 0.4, { w: 1.5, shadow: 0.1 });
    e.flower(x - 1, y - 7, 7.4, 0xb8a0a4, 0xc9ab6c, 5, { w: 1.5, shadow: 0.2 });
  }
  // the skirting: a good deep one, painted every five years whether it wanted it or not
  e.fabric(S.rect(X0, SY, WIDE, FY - SY + 4), { color: paint, weave: Weave.Silk, puff: 5, lift: 0.7, shadow: 1, pitch: 3, gloss: 0.7 });
  tube(e, S.rect(X0, SY - 3, WIDE, 15), rounded(0xc6bba6, 0.8), { axis: 0, w: 2.2, len: 60, shadow: 0.6, gloss: 0.8 });
  for (const [y, d] of [[SY + 28, -0.16], [SY + 31, 0.06], [SY + 37, -0.1]] as const) e.back(S.pts(X0, y, X1, y), shade(paint, d), { w: 2, len: 26, shadow: 0, gloss: 0.6 });
  for (let i = 0; i < 90; i++) { const x = lerp(X0, 460, e.rnd()), y = SY + 44 + e.rnd() * 54; e.line(x, y, x + 12 + e.rnd() * 30, y + (e.rnd() - 0.5) * 1.4, shade(paint, (e.rnd() - 0.55) * 0.07), { w: 1.5, shadow: 0, gloss: 0.7 }); }
  for (let i = 0; i < 26; i++) { const x = lerp(X0, 460, e.rnd()); e.line(x, FY - 5 + e.rnd() * 4, x + 8 + e.rnd() * 22, FY - 4 + e.rnd() * 4, 0x7b7266, { w: 1.7, shadow: 0 }); }
  // Number One, The Skirting Board
  const { x: hx, y: hy, w: hw, h: hh } = HOLE, arch = (g: number): S.Shape => [hx - hw - g, hy + 2, ...S.arc(hx, hy - hh + hw, hw + g, hw + g, Math.PI, 2 * Math.PI, 16), hx + hw + g, hy + 2];
  e.fabric(arch(4.6), { color: 0x8d7252, weave: Weave.Felt, puff: 5, lift: 1, shadow: 0.6, pitch: 1.4 });
  e.fabric(arch(0), { color: 0x120e14, weave: Weave.Felt, puff: 0, shadow: 0.4 });
  for (let k = 0; k < 16; k++) { const a = Math.PI + (k / 15) * Math.PI, x = hx + Math.cos(a) * (hw + 3), y = hy - hh + hw + Math.sin(a) * (hw + 3); e.line(x, y, x + Math.cos(a + 0.5) * 4.6, y + Math.sin(a + 0.5) * 4.6, 0xa88a62, { w: 1.6, shadow: 0.2 }); }
  // lino. The pattern has gone where she stands
  const pale = 0x8f979a, blue = 0x55687a, z1 = (FAR * 100) / (FY - HOR);
  e.fabric(S.rect(X0, FY, WIDE, 980), { color: 0x3c4854, weave: Weave.Felt, puff: 7, lift: 0.5, shadow: 1, pitch: 2 });
  for (let j = 0, z = z1; z > 38; j++) {
    const zn = Math.max(37, z - 40), lo = Math.floor((((X0 - EYE) * z) / FAR) / 92) - 1, hi = Math.ceil((((X1 - EYE) * z) / FAR) / 92) + 1;
    for (let i = lo; i <= hi; i++) {
      const p = slab(i * 92 - 20, (i + 1) * 92 - 20, zn, z, 0.12), b = S.bounds(p);
      if (b.x1 < X0 || b.x0 > X1) continue;
      const on = (i + j) & 1, c = lay(shade(on ? pale : blue, (hash1(i * 7 + j * 31) - 0.5) * 0.05), ...mid(p), 0.56);
      e.fabric(p, { color: c, weave: Weave.Silk, puff: 4, lift: 0.5, shadow: 0.1, pitch: 3.4, gloss: 0.8, worn: 0.2 });
      const n = b.x0 > 340 ? 1 : Math.min(9, Math.round(((b.x1 - b.x0) * (b.y1 - b.y0)) / 500));
      for (let k = 0; k < n; k++) { const x = lerp(b.x0 + 8, b.x1 - 20, e.rnd()), y = lerp(b.y0 + 2, b.y1 - 2, e.rnd()); if (pointInPolygon(x, y, p)) e.line(x, y, x + 6 + e.rnd() * 14, y, shade(c, e.rnd() < 0.5 ? 0.06 : -0.06), { w: 1.4, shadow: 0, gloss: 0.8 }); }
    }
    z = zn;
  }
  // what was dropped, and when: pea (Tuesday), crumbs (always), a hook of somebody's
  for (const [x, y, s] of [[206, 262, 1], [-54, 280, 0.8], [292, 224, 0.8]] as const) { e.fabric(S.ellipse(x, y, 7 * s, 6.4 * s), { color: 0x6f8f4c, weave: Weave.Felt, puff: 6, lift: 1, shadow: 1, pitch: 1.2 }); e.knot(x - 2, y - 2, 1.4 * s, 0xb6cc85, { shadow: 0 }); }
  // and a line of them that goes somewhere
  for (let i = 0; i < 17; i++) {
    const u = i / 9, on = i < 10, x = on ? lerp(HOLE.x + 10, -300, u) + (e.rnd() - 0.5) * 7 : 236 + e.rnd() * 84, y = on ? lerp(FY + 8, 206, u * u) + (e.rnd() - 0.5) * 5 : 204 + e.rnd() * 80, k = 1.5 + e.rnd() * 1.5 + (y - FY) * 0.007;
    e.knot(x, y, k, shade(0xe2c088, (e.rnd() - 0.5) * 0.12), { shadow: 0.35, gloss: 0.1 });
    if (e.rnd() < 0.6) e.knot(x + k * 1.3, y + 0.8, k * 0.6, shade(0xc99c60, (e.rnd() - 0.5) * 0.1), { shadow: 0.3, gloss: 0.1 });
  }
};

/** Asleep, on one leg, with his face put away. */
const gull: Recipe = (e) => {
  const x = 0, y = 0, P = (...p: number[]): S.Shape => p;
  e.satinPath(P(3, 0, 3, -13), 3, 0xc98a6a, { w: 1.5, shadow: 0.5 });
  for (const a of [2.7, 3.5, 0.3]) e.line(x + 3, y - 1, x + 3 + Math.cos(a) * 8, y + Math.sin(a) * 1.6 + 1, 0xc98a6a, { w: 2.2, shadow: 0.3 });
  const body = S.blob(P(-37, -20, -30, -34, -12, -44, 8, -44, 22, -36, 28, -24, 20, -13, 0, -9, -22, -12), 6);
  // tail
  for (const [a, b, c] of [[-27, -20, 0x3f4650], [-24, -17, 0x6f7a84]] as const) e.satin(P(a, b - 5, a - 24, b + 1, a - 22, b + 6, a, b + 5), c, 0.15, { w: 2.2, shadow: 0.5 });
  felt(e, body, 0xd9d1c0, { puff: 18, lift: 1 });
  turn(e, body, 0xa8a6ab, { depth: 14, w: 2.3, toward: 2.4 });
  turn(e, body, 0xf5e6c8, { depth: 12, w: 2.3, toward: -0.2 });
  // the wing over it all like an eiderdown
  const wing = S.blob(P(-34, -21, -20, -37, 0, -42, 14, -36, 10, -24, -6, -17, -24, -15), 6);
  felt(e, wing, 0x7d8892, { puff: 9 });
  for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) {
    const u = i / 8, px = lerp(-28, 9, u) + j * 2, py = lerp(-24, -36, Math.sin(u * 2.1)) + j * 5.4;
    if (py < -16) e.line(x + px + 5, y + py - 1, x + px - 7, y + py + 2.6, shade(mix(0x77828d, 0xa7a59b, u), (e.rnd() - 0.5) * 0.06), { w: 2.8, shadow: 0.4, gloss: 0.4 });
  }
  // the head goes in under here
  const head = S.blob(P(2, -40, 10, -50, 21, -49, 27, -40, 22, -31, 9, -30), 6);
  felt(e, head, 0xe9dfca, { puff: 11, lift: 1, shadow: 0.9 });
  turn(e, head, 0xfaecd0, { depth: 8, w: 2, toward: -0.3 });
  turn(e, head, 0xb3aeae, { depth: 7, w: 2, toward: 2.6 });
  e.stem(S.curve(P(11, -40, 14.5, -38, 18, -40)), 0x3a3540, { w: 1.8, shadow: 0 });
  e.satin(P(2, -39, 9, -36.4, 1, -33), 0xd9a24c, 0.3, { w: 1.8, shadow: 0.5 });
  for (const [a, b] of [[-3, -37], [-1, -31], [3, -28]] as const) e.line(x + a + 6, y + b, x + a - 6, y + b + 3, 0x93999d, { w: 2.8, shadow: 0.5 });
};

/** It has come to see what the light is. Rooted at (0,0). */
const daisy: Recipe = (e) => {
  const px = 38, py = -194, stalk = S.curve(S.pts(0, 0, -10, -94, 2, -160, px - 6, py), 10);
  e.stem(stalk, (_x, y) => mix(0x3f5b48, 0x6f8a55, clamp01(-y / 190)), { w: 5, shadow: 0.7 });
  for (const ring of [1, 0]) for (let i = 0; i < 15; i++) {
    const a = (i + ring * 0.5) * (6.283 / 15) + 0.2, l = (ring ? 45 : 41) * (0.93 + hash1(i * 5 + ring) * 0.14), q = S.xf(S.leaf(7, 0, l, 12.6, 0, 0.66), { rot: a }).map((v, k) => (k & 1 ? py + v * 0.84 : px + v)), lit = clamp01(0.5 + 0.6 * Math.cos(a - 0.1));
    e.satin(q, (_x, _y, r) => shade(mix(ring ? 0x55566e : 0x6c6b84, ring ? 0xb8a585 : 0xdcc89c, lit), (r - 0.5) * 0.05), Math.atan2(Math.sin(a) * 0.84, Math.cos(a)), { w: 2.3, len: 30, shadow: 0.35, gloss: 0.5 });
  }
  e.fabric(S.ellipse(px, py, 12.6, 11), { color: 0x9a6b2d, weave: Weave.Felt, puff: 9, lift: 1, shadow: 0.9 });
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 10.6; e.knot(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.87, 1.8, shade(mix(0x7d613a, 0xd09c44, clamp01(0.5 + Math.cos(a) * r / 14)), (e.rnd() - 0.6) * 0.1), { shadow: 0.2 }); }
};
/** Somebody at Number One. */
const eye: Recipe = (e) => void e.bead(0, 0, 2.4, 0xe9d9a8, { shadow: 0 });

// ------------------------------------------------------------------ nearer than anybody

const nearGrass: Recipe = (e) => {
  for (const [x, h, lean, w] of [[-70, 62, -22, 7], [-54, 104, -30, 9], [-40, 78, 6, 8], [-26, 128, -12, 10], [-10, 92, 26, 9], [4, 140, 14, 10], [18, 84, -14, 8], [30, 112, 34, 9], [46, 70, 18, 8], [62, 88, 40, 8]] as const)
    e.satinPath(S.curve(S.pts(x * 1.1, 84, x, 8, x + lean * 0.3, -h * 0.55, x + lean, -h)), (t) => w * (1 - t * 0.92), (_x, y, r) => mix(0x1d3428, 0x4d6e43, clamp01(-y / 150 + (r - 0.5) * 0.2)), { w: 7.4, slant: 1.1, shadow: 0.4 });
};
const nearRope: Recipe = (e) => {
  for (let k = 0; k < 4; k++) twine(e, S.ellipse(k % 2 ? 3 : -2, -10 - k * 13, 84 - k * 5, 24 - k * 1.4, 0, 40), 15, shade(0x6f6048, -0.05 + k * 0.035), { shadow: 0.8 });
  twine(e, S.curve(S.pts(74, -6, 110, 10, 170, 4, 230, 26)), 15, 0x5f523e);
};
const nearTabs: Recipe = (e) => {
  for (const [x, w, y, d] of [[-60, 22, 14, -0.05], [-42, 24, 24, 0.03], [-22, 18, 16, -0.02], [-8, 22, 26, 0.06], [10, 15, 18, 0.01]] as const) e.fabric([x, -860, x + w, -860, x + w, y - 6, ...S.arc(x + w / 2, y - 6, w / 2, 8, 0.2, Math.PI - 0.2, 8), x, y - 6], { color: shade(0x33203b, d), weave: Weave.Velvet, puff: 11, lift: 1, shadow: 1 });
};
const nearLeg: Recipe = (e) => {
  const p: S.Shape = [], q: S.Shape = [];
  for (const [y, w] of [[-860, 25], [-150, 25], [-140, 33], [-122, 33], [-114, 22], [-96, 28], [-40, 25], [-18, 18], [-12, 22], [0, 18]] as const) { p.push(w, y); q.unshift(y, -w); }
  const out = [...p]; for (let i = 0; i < q.length; i += 2) out.push(q[i + 1]!, q[i]!);
  felt(e, out, 0x4b3428, { puff: 20 });
  tube(e, out, rounded(0x553a2c), { w: 5, len: 70, shadow: 0.1, gloss: 0.7 });
};

/** Recipes, and how closely each is sewn. The near ones hardly at all: that is what is the matter with them. */
export const GROUND_PARTS: Record<string, readonly [Recipe, number?]> = {
  gull: [gull, 1.2], daisy: [daisy], moon: [moon, 1.2], star: [star, 1.2], string: [string], eye: [eye, 2], nearGrass: [nearGrass, 0.36], nearRope: [nearRope, 0.36], nearTabs: [nearTabs, 0.3], nearLeg: [nearLeg, 0.3],
};
/** From the flies to `x`,`y`, by a string tied on at (`ax`,`ay`) from its middle. */
const hung = (b: Batch, name: string, x: number, y: number, s: number, t: number, i: number, ax = 0, ay = -9): void => {
  const sw = Math.sin(t * 0.55 + i * 1.7) * 0.012, l = y - TOP, px = x + Math.sin(sw) * l;
  b.draw('stall/string', x + ax, TOP, { rot: -sw, sx: 1, sy: (l + ay) / 100 });
  b.draw(name, px, y, { rot: Math.sin(t * 0.8 + i * 2.1) * 0.09, sx: s * (0.94 + 0.06 * Math.cos(t * 0.4 + i)), sy: s });
};

const NIGHT: Mood = { ...DEFAULT_MOOD, ambient: 0x8490c4, ambientK: 0.4, key: 0xa9b4dc, keyK: 0.34, keyDir: [-0.62, -0.55, 0.45], void0: 0x0b0e1c, void1: 0x171d36, vignette: 0.5, bloom: 0.42, sat: 1.08, contrast: 1.06 };
const SALT: Mood = { ...NIGHT, ambient: 0x7f9ab6, ambientK: 0.42, key: 0x9fb6c6, keyK: 0.34, void0: 0x08121a, void1: 0x122532 };

const WINGS: Mood = { ...NIGHT, ambient: 0x8f86c0, ambientK: 0.4, key: 0xb3aee0, keyK: 0.34, void0: 0x0d0814, void1: 0x1c1026 };
const LINO: Mood = { ...NIGHT, ambient: 0x8395b4, ambientK: 0.4, key: 0xaab6cc, keyK: 0.36, void0: 0x070c14, void1: 0x131c2a };

export const GROUNDS: Record<BiomeId, Ground> = {
  garden: {
    mood: NIGHT, floor: garden, rim: 0x8b9ade, uses: ['daisy', 'nearGrass'],
    live: (b, t, _s, j) => b.draw('stall/daisy', -352, 160, { rot: Math.sin(t * 0.7) * 0.018 + Math.sin(t * 1.9) * 0.006 - j * 0.02 }),
    near: [['nearGrass', -312, 322, 1.1, 1, true], ['nearGrass', 292, 330, -1.25, 0.8, true]],
  },
  harbour: {
    mood: SALT, floor: harbour, rim: 0x86a9c6, uses: ['gull', 'nearRope'],
    // (one breath to about four of anybody else's)
    live: (b, t, _s, j) => { const k = Math.sin(t * 1.05); b.draw('stall/gull', PERCH.x + 3, PERCH.y - 63 - j * 5, { sx: 0.84 + k * 0.012 + j * 0.05, sy: 0.84 + k * 0.03 + j * 0.07, rot: k * 0.006 - j * 0.05 }); },
    near: [['nearRope', -352, 330, 1, 0, true]],
    lights: (r, t) => { for (let i = 0; i < 9; i++) { const x = [-312, -296, -246, -232, -204, 262, 284, 300, 330][i]!, k = Math.sin(t * (1.1 + (i % 4) * 0.23) + i * 2.1); r.glow(Glow.Streak, x + k * 2, 26 + ((i * 17) % 34) + Math.sin(t * 0.7 + i) * 3, 13 + k * 4, 2.4, 0, 0xf2b25c, 0.34 + 0.24 * k); } },
  },
  theatre: {
    mood: WINGS, floor: theatre, rim: 0xb9aaf0, uses: ['moon', 'star', 'string', 'nearTabs'],
    live: (b, t, _s, j) => {
      STARS.forEach(([x, y, s, loose], i) => { if (loose) hung(b, 'stall/star', x, y - j * 5, s, t, i); });
      hung(b, 'stall/moon', -262, -176 - j * 4, 1, t, 9, 5, -36);
    },
    near: [['nearTabs', -326, 334, 1, 0.2, false]],
    // what spills through the gap, off a night that is lit from the front
    lights: (r, t) => {
      r.light(-316, 30, 70, 330, 0xb9a8f2, 1.1);
      r.light(-300, -190, 160, 260, 0xc6bcf4, 0.5);
      for (let i = 0; i < 9; i++) r.glow(Glow.Disc, -268 + Math.sin(t * 0.11 + i * 2.3) * 52, -210 + ((i * 53 + t * 5.5) % 290), 2.3, 2.3, 0, 0xd9d0ff, 0.26 + 0.22 * Math.sin(t * 0.9 + i * 1.9));
    },
  },
  kitchen: {
    mood: LINO, floor: kitchen, rim: 0x9fb2d6, uses: ['eye', 'nearLeg'],
    live: (b, t, settled, j) => {
      // Somebody looks out when there is business, and not when there is a customer standing next to it.
      const k = Math.floor(t / 5.2), u = t - k * 5.2, shy = settled < 1 ? 0 : u < 0.4 ? u / 0.4 : u > 4.2 ? Math.max(0, 1 - (u - 4.2) * 5) : 1, wink = (u > 1.6 && u < 1.74) || (u > 2.9 && u < 3.02) ? 0.12 : 1, look = Math.sin(t * 0.8) * 1.6;
      if (shy > 0.03) for (const s of [-1, 1]) b.draw('stall/eye', HOLE.x + 5 + s * (5.4 + j) + look, HOLE.y - 17 - shy * 3, { sx: 1.1 + j * 0.5, sy: (1.1 + j * 0.5) * wink, a: shy, glow: 0.55 });
    },
    near: [['nearLeg', -336, 338, 1, 0, false]],
  },
};
