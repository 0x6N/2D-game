// The four places a keepsake may be left in, each at an hour of its own: by the garden gate as the sun goes; the end of the pier at moonrise; behind the
// flats, with somebody else's light coming in from the stage; the kitchen floor at first light, from under the table, with the back door left on the latch.
// (It is one night, from one end to the other.) They are kept quiet: the thing that is standing there is the picture. In all of them the light is low and
// behind, on the left, and the shadows come towards you; and in all of them it moves, because that is what an hour going by looks like.
import { type Mood, type Renderer, DEFAULT_MOOD, Glow } from '../../gfx/renderer.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import type { Batch, DrawOpts } from '../../gfx/batch.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { clamp01, lerp, smoothstep } from '../../core/math.ts';
import { Rng } from '../../core/rng.ts';
import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { pelt, rounded, tube } from '../motifs/kit.ts';
import type { LitBy } from './keepsake_light.ts';

/** Where the ground meets whatever is behind it. */
export const HZ = 48;

/** What a place is told each frame. */
export interface GroundView {
  b: Batch;
  r: Renderer;
  t: number;
  /** 0 is now, 1 is an hour later, -1 is an hour ago. */
  hour: number;
  /** 1, or less for somebody who has asked for less moving about. */
  sway: number;
  /** How much further down than usual the bottom of the picture is, and how much further up the top: some screens are nearly square, and some are held upright. */
  drop: number;
  rise: number;
}

export interface GroundArt {
  sew: Recipe;
  /** x, y, width, height of the cloth, and how finely it is baked. */
  rect: readonly [x: number, y: number, w: number, h: number];
  ppu: number;
  mood: Mood;
  /** What the light is like an hour later, and an hour before. */
  late: Partial<Mood>;
  early: Partial<Mood>;
  recipes: Record<string, Recipe>;
  /** Whatever is to be sewn more coarsely than life, because it is far off, or only a shadow. */
  coarse?: Record<string, number>;
  /** The point on the ground that every shadow points away from, and how long a shadow is for each unit of height. */
  sun: (hour: number) => readonly [x: number, y: number];
  long: number;
  /** The light on whatever is standing there. (The same object every time: look at it, and do not keep it.) */
  by: (hour: number) => LitBy;
  /** Things that move: behind everybody, and then in front of everybody. */
  under: (v: GroundView) => void;
  over: (v: GroundView) => void;
  lamps: (v: GroundView) => void;
}

const DARK: DrawOpts = { r: 0.05, g: 0.04, b: 0.1, a: 1 };

type Tint = LitBy['near'];
const BY: { -readonly [K in keyof LitBy]: LitBy[K] extends Tint ? [number, number, number] : LitBy[K] } = { x: 0, y: 0, near: [1, 1, 1], far: [1, 1, 1], rim: [0, 0, 0], sky: [0, 0, 0] };
/** `now` and an hour away in either direction. The first is what the side towards the lamp is multiplied by, and then the side away from it, the edge that catches it, and the edge that does not. */
type Hours = readonly [near: Tint, far: Tint, rim: Tint, sky: Tint];
const lighting = (x: number, y: number, hour: number, now: Hours, late: Hours, early: Hours): LitBy => {
  const to = hour < 0 ? early : late, k = clamp01(Math.abs(hour));
  BY.x = x;
  BY.y = y;
  for (let i = 0; i < 3; i++) {
    BY.near[i] = lerp(now[0][i]!, to[0][i]!, k);
    BY.far[i] = lerp(now[1][i]!, to[1][i]!, k);
    BY.rim[i] = lerp(now[2][i]!, to[2][i]!, k);
    BY.sky[i] = lerp(now[3][i]!, to[3][i]!, k);
  }
  return BY;
};
/** Darkness lying on the ground from (x,y) downwards, w wide (to the left if that is less than nothing), its near edge leaning over by `k` for every unit down. */
const veil = (v: GroundView, x: number, y: number, w: number, h: number, k: number, a: number): void => {
  DARK.a = a;
  v.b.put(v.b.atlas.get('keep.ground/veil'), x, y, w / 1000, 0, k * (h / 1000), h / 1000, DARK, 1, 0);
};

/** An edge of light has three hems to it, because it has come a long way: how far apart they are, and how dark each of them is. */
const HEMS = [[-7, 0.17], [0, 0.17], [7, 0.17]] as const;
/** ...and where the light gives out: to the right of x, and nearer than y. Several hems to each, so that nobody could say where it stops. */
const gloom = (v: GroundView, x: number, k: number, y: number, a: number): void => {
  for (let i = 0; i < 6; i++) veil(v, x + i * 44, HZ + 6, 1800, 1000, k, a / 6);
  for (let i = 0; i < 5; i++) veil(v, W0 - 20, y + i * 17, W1 - W0 + 40, 1100, 0, (a * 0.8) / 5);
};

/** A long edge that nobody cut with a ruler. */
const wavy = (x0: number, x1: number, y: number, amp: number, step: number, seed: number): S.Shape => {
  const r = new Rng(seed), p: S.Shape = [];
  for (let x = x0; x <= x1 + step; x += step) p.push(x, y + r.spread(amp));
  // (A piece of cloth has at most 120 corners.)
  return S.curve(p, Math.max(1, Math.min(5, Math.floor(110 / (p.length / 2)))));
};

// ------------------------------------------------------------------------------------------------ the garden, by the gate, as the sun goes

const W0 = -640, W1 = 1360, TOP = -520, FOOT = 1040;
/** What the light in the gateway is made of. */
const SUN: readonly [number, number] = [-208, 4];
const DUSK = ramp([[0, 0x272a45], [0.3, 0x3f3b5f], [0.52, 0x6a5273], [0.68, 0x9c6b78], [0.82, 0xcb8d78], [0.93, 0xe9b383], [1, 0xf4cf97]]);
const GATE = { l: -262, r: -128 } as const;

/** The top of the hedge at x. */
const hedge = (x: number): number => -34 + Math.sin(x * 0.021 + 1) * 5 + Math.sin(x * 0.057) * 3.4 + Math.sin(x * 0.13 + 2) * 1.6;
const hedgeShape = (x0: number, x1: number): S.Shape => {
  const p: S.Shape = [];
  for (let x = x0; x <= x1; x += 9) p.push(x, hedge(x));
  return [...p, x1, HZ + 6, x0, HZ + 6];
};
/** Leaves catch what is left of the sun, and then there is only green, and then only dark. */
const leafy = (e: Emb, x0: number, x1: number, w = 5.4, len = 15): void => {
  const s = hedgeShape(x0, x1);
  e.fabric(s, { color: 0x1f2f30, weave: Weave.Felt, puff: 16, lift: 0.7, shadow: 0.5, pitch: 3 });
  pelt(e, S.offset(s, 2), (x, y, r) => {
    const top = clamp01((hedge(x) + 24 - y) / 24), sun = Math.exp(-(((x - SUN[0]) / 150) ** 2)), up = top * (0.35 + 0.65 * r);
    return mix(mix(0x1d2c30, 0x35503f, clamp01(0.25 + up * 0.75 + (r - 0.5) * 0.4)), 0xd79a5e, clamp01(sun * up * 0.85 - 0.05));
  }, (x, y) => -1.57 + Math.sin(x * 0.09) * 0.7 + Math.sin(y * 0.2 + x) * 0.5, { w, len, lie: -1.57, jitter: 0.7, shadow: 0.35, gloss: 0.2 });
};

const post = (e: Emb, x: number, top: number, w: number): void => {
  const c: Rgb = 0xa9959c, t = rounded(c, 1), s = S.pts(x - w / 2, top, x + w / 2, top, x + w / 2 + 0.8, HZ + 5, x - w / 2 - 0.8, HZ + 5);
  e.fabric(s, { color: shade(c, -0.12), weave: Weave.Felt, puff: 4, shadow: 1 });
  tube(e, s, (u) => mix(t(u), 0xf2c493, clamp01(0.75 - u * 1.9)), { w: 2.4, len: 28, shadow: 0.1, across: (px) => (px - x) / w + 0.5 });
  e.fabric(S.rect(x - w / 2 - 3, top - 4, w + 6, 6, 2), { color: 0xb8a3a4, weave: Weave.Felt, puff: 3, lift: 1, shadow: 0.9 });
  e.satin(S.ellipse(x, top - 10, 6.6, 6.6, 0, 20), (px, py, r) => mix(0xf4cb9a, 0x857588, clamp01(0.42 + (px - x) / 15 + (py - top + 10) / 30 + (r - 0.5) * 0.12)), 0.3, { w: 2, gloss: 0.6, shadow: 0.8 });
};

const INDOORS: DrawOpts = { r: 1, g: 0.74, b: 0.4, a: 0.24, glow: 1.9 }, SUNLIT: DrawOpts = { glow: 0.3 }, NEAR: DrawOpts = { r: 0.34, g: 0.36, b: 0.5 };

const GARDEN: GroundArt = {
  rect: [W0, TOP, W1 - W0, FOOT - TOP], ppu: 1.45,
  mood: {
    ...DEFAULT_MOOD, ambient: 0x8886bc, ambientK: 0.5, key: 0xffc48c, keyK: 0.62, keyDir: [-0.78, -0.26, 0.56], void0: 0x10121c, void1: 0x1d2030,
    lift: [0.006, 0, 0.012], gain: [1.05, 1, 0.95], sat: 1.08, contrast: 1.05, vignette: 0.5, bloom: 0.42,
  },
  late: { ambient: 0x6f78b8, ambientK: 0.4, key: 0xc98f9a, keyK: 0.3, gain: [0.97, 0.98, 1.04], vignette: 0.6 },
  early: { ambient: 0xa39ac0, ambientK: 0.58, key: 0xffd6a0, keyK: 0.86, gain: [1.08, 1.02, 0.93], vignette: 0.42 },
  sun: (h) => [SUN[0] + h * 62, 11 + h * 4],
  long: 0.62,
  by: (h) => lighting(SUN[0] + h * 62, SUN[1] + h * 27, h, [[1.22, 1.1, 0.92], [0.6, 0.6, 0.72], [1, 0.64, 0.36], [0.2, 0.17, 0.34]],
    [[0.98, 0.9, 0.92], [0.58, 0.58, 0.82], [0.4, 0.24, 0.24], [0.2, 0.2, 0.42]], [[1.24, 1.12, 0.94], [0.7, 0.62, 0.74], [1, 0.72, 0.42], [0.18, 0.15, 0.26]]),
  under: (v) => {
    const { b, hour } = v, sx = SUN[0] + hour * 62, sy = SUN[1] + hour * 27, vy = 11 + hour * 4, y = HZ + 2;
    // The light comes through the gateway, and nowhere else.
    for (const [o, a] of HEMS) {
      veil(v, GATE.r + o * 0.2, y, 1700, 1000, (GATE.r + o - sx) / (y - vy), a);
      veil(v, GATE.l + o * 0.2, y, -1700, 1000, (GATE.l + o - sx) / (y - vy), a);
    }
    // (It goes flat along the bottom before it goes, as they do.)
    const low = Math.min(sy + 34, HZ + 1), top = sy - 34;
    SUNLIT.sx = 1;
    SUNLIT.sy = (low - top) / 68;
    b.draw('keep.garden/sun', sx, (low + top) / 2, SUNLIT);
    b.draw('keep.garden/gate', 0, 0);
    // (Somebody is in. It goes behind whatever is standing in front of it.)
    INDOORS.a = 0.22 + Math.sin(v.t * 1.3) * 0.012;
    b.put(b.atlas.get('keep.ground/haze'), 176, -56, 1.5, 0, 0, 1.4, INDOORS, 0, 4.4);
  },
  over: (v) => {
    const s = v.b.atlas.get('keep.garden/near'), k = Math.sin(v.t * 0.7) * 0.03 * v.sway, k2 = Math.sin(v.t * 0.6 + 2) * 0.03 * v.sway;
    v.b.put(s, -322, 292 + v.drop, 1.05, 0, k, 1.05, NEAR, 0, 2.6);
    v.b.put(s, 330, 306 + v.drop, -0.9, 0, k2 - 0.1, 0.9, NEAR, 0, 2.6);
  },
  lamps: (v) => {
    const { r, hour, t } = v, sx = SUN[0] + hour * 62, sy = SUN[1] + hour * 27, k = clamp01(1 - hour * 0.75);
    r.light(sx, 30, 66, 640, 0xffb268, 1.5 * k);
    r.light(30, -70, 210, 430, 0xffdcae, 0.62 * (0.6 + 0.4 * k));
    r.light(360, -90, 70, 460, 0x8f8ad8, 0.42);
    r.glow(Glow.Disc, sx, sy, 140, 110, 0, 0xffab5e, 0.26 * k, 0, 1, 1);
    // gnats, dancing where it is warm
    for (let i = 0; i < 9; i++) {
      const q = t * (0.7 + i * 0.09) + i * 2.4, x = -150 + i * 9 + Math.sin(q * 1.7) * 26 + Math.sin(q * 4.3) * 7, y = 34 + Math.cos(q * 1.3) * 24 + Math.sin(q * 5.1) * 5;
      r.glow(Glow.Disc, x, y, 2.6, 2.6, 0, 0xffd9a0, 0.7 * k, 0, 1, 1.6);
    }
  },
  sew: (e) => {
    // the sky: strips of felt, every one laid over the hem of the last
    const n = 11;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), y = lerp(-250, 14, u ** 0.74), p = i ? wavy(W0, W1, y, 5 + 4 * (1 - u), 74, 31 + i) : S.pts(W0, TOP, W1, TOP);
      e.fabric([...p, W1 + 80, HZ + 10, W0, HZ + 10], { color: DUSK(i ? 0.12 + 0.88 * u : 0), weave: Weave.Felt, puff: 3, lift: 0.5, shadow: 0.25, pitch: 2.6 });
      if (i) e.run(wavy(-380, 800, y + 5, 5 + 4 * (1 - u), 74, 31 + i).map((v, k) => (k & 1 ? v : v)), shade(DUSK(0.12 + 0.88 * u), 0.07), { w: 1.7, len: 7, gap: 6, shadow: 0, gloss: 0.5 });
    }
    // two flat clouds, lit from underneath
    for (const [x, y, l, h] of [[-60, -122, 210, 15], [214, -86, 170, 11], [-286, -176, 130, 10]] as const) {
      const s = S.blob(S.pts(x - l / 2, y, x - l * 0.2, y - h * 0.7, x + l * 0.16, y - h * 0.5, x + l / 2, y + 1, x + l * 0.12, y + h * 0.4, x - l * 0.26, y + h * 0.36), 6);
      e.satin(s, (_x, py, r) => mix(0x5d4a70, 0xe7a184, clamp01(0.45 + (py - y) / h + (r - 0.5) * 0.3)), 0.02, { w: 2.6, len: 34, gloss: 0.7, shadow: 0.25 });
    }
    // the first few stars, right up at the top
    const r = new Rng(5);
    for (let i = 0; i < 15; i++) {
      const x = r.range(-330, 700), y = r.range(-292, -180), k = r.range(1.1, 2);
      e.knot(x, y, k, 0xf1dfc4, { shadow: 0, gloss: 1 });
      if (i % 5 === 0) for (const a of [0, 1.57]) e.line(x - Math.cos(a) * k * 3, y - Math.sin(a) * k * 3, x + Math.cos(a) * k * 3, y + Math.sin(a) * k * 3, 0xf1dfc4, { w: 1.1, shadow: 0, gloss: 1 });
    }
    // Tern Street, over the hedge: roofs, and one window
    const roofs: readonly (readonly [number, number, number, number])[] = [[96, 50, -66, 21], [148, 56, -92, 25], [206, 54, -76, 22], [262, 62, -98, 28], [326, 50, -74, 20], [378, 66, -90, 26], [446, 54, -70, 21], [502, 74, -84, 26], [578, 64, -68, 21], [644, 64, -80, 24]];
    for (const [x, w, y, g] of roofs) {
      const c = mix(0x3b344f, 0x57435c, r.next());
      e.fabric(S.pts(x, HZ, x, y + g, x + w * 0.5, y, x + w, y + g, x + w, HZ), { color: c, weave: Weave.Felt, puff: 3, lift: 0.7, shadow: 0.35, pitch: 2 });
      e.fabric(S.rect(x + w * 0.68, y - 5, 7, 18), { color: shade(c, -0.04), weave: Weave.Felt, puff: 2, shadow: 0.3 });
      e.run(S.pts(x + 2, y + g + 2, x + w * 0.5, y + 3, x + w - 2, y + g + 2), 0xb98a86, { w: 1.4, len: 5, gap: 3.4, shadow: 0 });
    }
    e.satin(S.rect(170, -64, 12, 15), (_x, y, q) => mix(0xffe0a0, 0xe9a854, clamp01((y + 64) / 15 + (q - 0.5) * 0.3)), 1.57, { w: 2, gloss: 1, shadow: 0 });
    e.line(176, -64, 176, -49, 0x6b4a3a, { w: 1.3, shadow: 0 });
    e.line(170, -57, 182, -57, 0x6b4a3a, { w: 1.3, shadow: 0 });
    // the lawn, mown up and down towards the gate; it is further off than it looks
    const vx = SUN[0], vy = -26, at = (x: number, y: number): [number, number] => [vx + (x - vx) * ((y - vy) / 200), y];
    e.fabric(S.rect(W0, HZ - 2, W1 - W0, FOOT - HZ + 2), { color: 0x465c44, weave: Weave.Felt, puff: 0, shadow: 0, pitch: 2.4 });
    for (let i = -11; i <= 13; i++) {
      const x0 = vx + i * 92 + 20, x1 = x0 + 46;
      e.fabric([...at(x0, HZ), ...at(x1, HZ), ...at(x1, FOOT), ...at(x0, FOOT)], { color: 0x536a4b, weave: Weave.Felt, puff: 0, shadow: 0, pitch: 2.4 });
    }
    // the hem of the hedge in deep shade, and the hedge
    e.fabric([...wavy(W0, W1, HZ + 12, 3, 40, 8), W1 + 40, HZ - 8, W0, HZ - 8], { color: 0x2b3d38, weave: Weave.Felt, puff: 5, lift: 0.3, shadow: 0, pitch: 2.4 });
    e.fabric(hedgeShape(W0, -410), { color: 0x22322f, weave: Weave.Felt, puff: 16, lift: 0.7, shadow: 0.5, pitch: 3 });
    e.fabric(hedgeShape(900, W1), { color: 0x22322f, weave: Weave.Felt, puff: 16, lift: 0.7, shadow: 0.5, pitch: 3 });
    leafy(e, GATE.r + 4, 914);
    leafy(e, -424, -336);
    // grass: longer and fewer the nearer it comes
    for (let i = 0; i < 2100; i++) {
      const v = r.next() ** 0.72, y = lerp(HZ + 6, 330, v), x = r.range(-350, 730), d = (y - vy) / 200, l = lerp(3, 13, v) * r.range(0.6, 1.3), a = -1.57 + r.spread(0.5), lit = clamp01(1 - Math.abs(x - (vx + (y - vy) * 0.75)) / (60 + 210 * d));
      e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, shade(mix(0x4f6849, 0x8c8d55, lit * 0.55), r.spread(0.045)), { w: lerp(1.3, 2.7, v), shadow: 0.25, gloss: 0.25 });
    }
    // (and a little more of it, down where only somebody holding the screen upright will ever look)
    for (let i = 0; i < 620; i++) {
      const v = r.next() ** 0.8, y = lerp(318, 850, v), x = r.range(-345, 345), l = lerp(12, 26, v) * r.range(0.6, 1.3), a = -1.57 + r.spread(0.5);
      e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, shade(0x5b7450, r.spread(0.05)), { w: lerp(2.7, 5, v), shadow: 0.25, gloss: 0.25 });
    }
    // daisies, shut for the night
    for (let i = 0; i < 26; i++) {
      const v = r.next(), y = lerp(HZ + 26, 286, v), x = r.range(-330, 330), k = lerp(1.2, 3.1, v);
      if (Math.abs(x - 50) < 120 && y > 120) continue;
      e.line(x, y + k * 2.6, x + 0.4, y, 0x7f9358, { w: k * 0.5, shadow: 0.2 });
      e.satin(S.leaf(x, y + k * 0.7, k * 2.8, k * 1.8, -1.5 + r.spread(0.2), 0.4), 0xe9d6cd, -1.5, { w: k * 0.62, shadow: 0.4 });
      e.knot(x, y + k * 0.5, k * 0.62, 0x8f9f62, { shadow: 0.2 });
    }
  },
  coarse: { 'keep.garden/near': 0.6 },
  recipes: {
    // Everything the sun has to go down behind.
    'keep.garden/gate': (e) => {
      const lane = S.pts(GATE.l - 4, HZ - 14, GATE.r + 4, HZ - 14, GATE.r + 6, HZ + 5, GATE.l - 6, HZ + 5);
      e.fabric(lane, { color: 0xb08362, weave: Weave.Felt, puff: 2, shadow: 0, pitch: 2 });
      e.satin(lane, (x, y, r) => mix(0xf2bd84, 0x7b5f58, clamp01(Math.abs(x - SUN[0]) / 66 + (y - HZ + 14) / 60 + (r - 0.5) * 0.25)), 0, { w: 2.3, len: 26, shadow: 0, gloss: 0.7 });
      leafy(e, -352, GATE.l + 6);
      leafy(e, GATE.r - 6, -40);
      // the gate itself, left open, and seen nearly edge on
      for (const [y0, y1] of [[-14, -19], [22, 24]] as const) e.satinPath(S.pts(GATE.l + 4, y0, GATE.l + 46, y1), 4.6, (_x, _y, r) => shade(0x8d7c88, (r - 0.5) * 0.08), { w: 2, slant: 0, shadow: 0.7 });
      for (let i = 0; i < 6; i++) {
        const x = GATE.l + 9 + i * 7.4, t = -36 - i * 0.9, b = 36 + i * 1.6, w = 4.4;
        e.satin(S.pts(x - w / 2, b, x - w / 2, t, x, t - 5, x + w / 2, t, x + w / 2, b), (px, _y, r) => shade(mix(0xefbf93, 0x8f7e8a, clamp01((px - x) / w + 0.95)), (r - 0.5) * 0.06), 1.57, { w: 1.9, len: 30, shadow: 0.8, gloss: 0.5 });
      }
      post(e, GATE.l, -48, 13);
      post(e, GATE.r, -48, 13);
      for (let i = 0; i < 60; i++) { const x = lerp(-345, -48, e.rnd()), a = -1.57 + (e.rnd() - 0.5) * 0.7, l = 5 + e.rnd() * 8; if (x > GATE.l + 8 && x < GATE.r - 8) continue; e.line(x, HZ + 7, x + Math.cos(a) * l, HZ + 7 + Math.sin(a) * l, shade(0x3f5943, (e.rnd() - 0.5) * 0.08), { w: 2, shadow: 0.3 }); }
    },
    'keep.garden/sun': (e) => {
      const R = 34, s = S.ellipse(0, 0, R, R, 0, 48), c = ramp([[0, 0xfff0c4], [0.5, 0xffd593], [1, 0xf7a668]]);
      e.fabric(s, { color: 0xffd593, weave: Weave.Silk, puff: 6, lift: 0.4, shadow: 0 });
      e.satin(s, (_x, y, r) => c(clamp01((y + R) / (2 * R) + (r - 0.5) * 0.12)), 0, { w: 2.7, len: 34, gloss: 0.9, shadow: 0 });
      e.stem(S.ellipse(0, 0, R, R, 0, 40), 0xffc27c, { w: 2.2, closed: true, shadow: 0 });
    },
    // Long grass and a foxglove, much too near to be looked at.
    'keep.garden/near': (e) => {
      const r = new Rng(9);
      for (let i = 0; i < 46; i++) {
        const x = r.range(-150, 150), l = r.range(46, 150) * (1 - Math.abs(x) / 260), b = r.spread(0.5), p = S.curve(S.pts(x, 40, x + b * l * 0.2, -l * 0.5, x + b * l * 0.75, -l));
        e.satinPath(p, (t) => 7 * (1 - t) + 0.8, (_x, _y, q) => shade(0x3d5745, (q - 0.5) * 0.08), { w: 3, slant: 1.4, shadow: 0.2 });
      }
    },
  },
};


// ------------------------------------------------------------------------------------------------ the end of the pier, with the moon just up

const SEA = -36, MOON: readonly [number, number] = [-212, -112];
const NIGHT = ramp([[0, 0x131a30], [0.34, 0x1c2c48], [0.6, 0x2b4660], [0.8, 0x4b6673], [0.93, 0x8b8a7a], [1, 0xc2a37c]]);
const moonAt = (h: number): [number, number] => [MOON[0] + h * 96, MOON[1] - h * 34];
/** Boards laid across, each a little nearer than the last. */
const PLANKS = ((): number[] => {
  const p = [HZ + 9];
  for (let h = 7.6; p[p.length - 1]! < FOOT; h *= 1.17) p.push(p[p.length - 1]! + h);
  return p;
})();
const GLINT: DrawOpts = { glow: 0.7, a: 1 }, GULL: DrawOpts = {}, MOONLIT: DrawOpts = { glow: 0.3 };

const HARBOUR: GroundArt = {
  rect: [W0, TOP, W1 - W0, FOOT - TOP], ppu: 1.45,
  mood: {
    ...DEFAULT_MOOD, ambient: 0x7f94c4, ambientK: 0.46, key: 0xffd9a4, keyK: 0.52, keyDir: [-0.74, -0.34, 0.56], void0: 0x0a1220, void1: 0x14263a,
    lift: [0.002, 0.002, 0.012], gain: [1.03, 1.01, 0.97], sat: 1.06, contrast: 1.05, vignette: 0.5, bloom: 0.42,
  },
  late: { ambient: 0x7286c0, ambientK: 0.42, key: 0xe6e0d0, keyK: 0.46, gain: [0.98, 1, 1.03] },
  early: { ambient: 0x8f94b8, ambientK: 0.5, key: 0xffc27e, keyK: 0.62, gain: [1.08, 1, 0.92] },
  coarse: { 'keep.harbour/near': 0.6, 'keep.harbour/moon': 1 },
  sun: (h) => [MOON[0] + h * 96, SEA + 10],
  long: 0.46,
  by: (h) => lighting(MOON[0] + h * 96, MOON[1] - h * 34, h, [[1.24, 1.12, 0.94], [0.6, 0.6, 0.7], [0.9, 0.76, 0.5], [0.14, 0.2, 0.36]],
    [[1.14, 1.1, 1.02], [0.56, 0.6, 0.76], [0.8, 0.76, 0.64], [0.14, 0.2, 0.38]], [[1.26, 1.08, 0.88], [0.62, 0.58, 0.66], [0.98, 0.7, 0.42], [0.14, 0.18, 0.32]]),
  sew: (e) => {
    const r = new Rng(12);
    const n = 10;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), y = lerp(-262, SEA - 12, u ** 0.8), p = i ? wavy(W0, W1, y, 4 + 3 * (1 - u), 96, 51 + i) : S.pts(W0, TOP, W1, TOP);
      e.fabric([...p, W1 + 100, HZ, W0, HZ], { color: NIGHT(i ? 0.1 + 0.86 * u : 0), weave: Weave.Felt, puff: 3, lift: 0.5, shadow: 0.25, pitch: 2.6 });
      if (i) e.run(wavy(W0, W1, y + 5, 4 + 3 * (1 - u), 96, 51 + i), shade(NIGHT(0.1 + 0.86 * u), 0.06), { w: 1.7, len: 7, gap: 7, shadow: 0, gloss: 0.5 });
    }
    for (let i = 0; i < 26; i++) {
      const x = r.range(-330, 720), y = r.range(-292, -150), k = r.range(1, 2);
      if (Math.hypot(x - MOON[0], y - MOON[1]) < 90) continue;
      e.knot(x, y, k, 0xf1e6c8, { shadow: 0, gloss: 1 });
      if (i % 6 === 0) for (const a of [0, 1.57]) e.line(x - Math.cos(a) * k * 3, y - Math.sin(a) * k * 3, x + Math.cos(a) * k * 3, y + Math.sin(a) * k * 3, 0xf1e6c8, { w: 1.1, shadow: 0, gloss: 1 });
    }
    // the other side of the bay, with people in it
    for (const [x0, x1, h, c, q] of [[205, W1, 21, 0x22344a, 3], [150, 760, 12, 0x1b2a3e, 7]] as const) {
      const p: S.Shape = [];
      for (let x = x0; x <= x1; x += 24) p.push(x, SEA - h * smoothstep(x0 - 6, x0 + 110, x) * (0.8 + 0.3 * Math.sin(x * 0.019 + q)) - 1);
      e.fabric([...p, x1 + 30, SEA + 4, x0, SEA + 4], { color: c, weave: Weave.Felt, puff: 4, lift: 0.6, shadow: 0.3, pitch: 2 });
    }
    for (let i = 0; i < 34; i++) { const x = 226 + i * 14 + r.spread(6), y = SEA - 4 - r.next() * 9; e.line(x, y, x, y + 2.6, r.chance(0.7) ? 0xffcf86 : 0xf3e3bd, { w: 2, shadow: 0, gloss: 1 }); }
    // the light on the end of it
    const L = 262, by = SEA - 9;
    e.satin(S.pts(L - 5.4, by + 6, L - 3.4, by - 27, L + 3.4, by - 27, L + 5.4, by + 6), (x, y, q) => shade(Math.floor((by - y + 60) / 8) % 2 ? 0x8a5a55 : 0xcfc6b4, 0.02 - (x - L) * 0.014 + (q - 0.5) * 0.04), 0, { w: 1.9, shadow: 0.5 });
    e.satin(S.rect(L - 3, by - 33, 6, 6), 0xffe3a0, 1.57, { w: 1.7, gloss: 1, shadow: 0 });
    e.satin(S.pts(L - 5, by - 33, L, by - 39, L + 5, by - 33), 0x2b3a50, 0, { w: 1.7, shadow: 0.4 });
    // the sea, darker as it comes in under the pier
    for (let j = 0; j < 7; j++) {
      const u = j / 6, y = lerp(SEA, HZ - 6, u ** 1.25), p = j ? wavy(W0, W1, y, 1.6, 96, 80 + j) : S.pts(W0, y, W1, y);
      e.fabric([...p, W1 + 100, HZ + 12, W0, HZ + 12], { color: mix(0x4b6f78, 0x163042, 0.12 + 0.88 * u), weave: Weave.Silk, puff: 2, lift: 0.5, shadow: 0.2, gloss: 0.7, pitch: 2 });
    }
    for (let i = 0; i < 260; i++) {
      const v = r.next(), y = lerp(SEA + 4, HZ - 2, v), x = r.range(-360, 740), l = lerp(5, 22, v) * r.range(0.6, 1.3);
      e.line(x, y, x + l, y + r.spread(0.6), shade(mix(0x6f939a, 0x2f5a6c, v), r.spread(0.06)), { w: lerp(1.2, 2.3, v), shadow: 0.1, gloss: 0.8 });
    }
    // the pier
    e.fabric(S.rect(W0, HZ + 4, W1 - W0, FOOT), { color: 0x1c1d26, weave: Weave.Felt, puff: 0, shadow: 0 });
    for (let i = 0; i + 1 < PLANKS.length; i++) {
      const y0 = PLANKS[i]!, y1 = PLANKS[i + 1]!, h = y1 - y0, c = shade(mix(0x6f6a66, 0x857663, r.next()), r.spread(0.035)), near = clamp01((y0 - HZ) / 240);
      e.fabric(S.rect(W0, y0 + h * 0.05, W1 - W0, h * 0.9, Math.min(3, h * 0.2)), { color: c, weave: Weave.Corduroy, angle: Math.PI / 2, puff: h * 0.22, lift: 0.75, shadow: 0.5, pitch: lerp(1.5, 4, near) });
      if (y0 > 330) continue;
      // Nailed down in rows, and the rows go out to sea.
      const far = (y0 + h * 0.5 - SEA) / 200;
      for (let j = -9; j <= 9; j++) for (const o of [-1, 1]) { const q = 55 + (j * 88 + o * 5) * far; if (q > -350 && q < 740) e.knot(q, y0 + h * 0.5, Math.max(0.8, h * 0.075), 0x34353f, { shadow: 0.3, gloss: 0.6 }); }
      for (let j = 0; j < 30; j++) { const gx = r.range(-345, 735), l = lerp(12, 56, near) * r.range(0.5, 1.4), gy = y0 + h * r.range(0.18, 0.84); e.line(gx, gy, gx + l, gy + r.spread(0.6), shade(c, r.next() < 0.6 ? -0.07 : 0.06), { w: lerp(1, 1.9, near), shadow: 0, gloss: 0.3 }); }
    }
    // the last timber of all, and what is bolted to it
    const k = S.rect(W0, HZ - 3, W1 - W0, 15, 3);
    e.fabric(k, { color: 0x5b534f, weave: Weave.Corduroy, angle: 0, puff: 6, lift: 0.9, shadow: 1, pitch: 2.4 });
    e.fill(S.rect(-360, HZ - 2, 1100, 12), (_x, y, q) => mix(0x96836b, 0x4b454a, clamp01((y - HZ + 2) / 12 + (q - 0.5) * 0.4)), 0, { w: 2.4, len: 46, shadow: 0.1, gloss: 0.4 });
    for (let x = -330; x < 720; x += 88) { e.knot(x, HZ + 4, 3.1, 0x2f3340, { gloss: 0.9 }); }
  },
  under: (v) => {
    const { b, hour, t } = v, [mx, my] = moonAt(hour);
    gloom(v, 150 + hour * 70, 0.9 + hour * 0.3, 232, 0.6);
    b.draw('keep.harbour/moon', mx, my, MOONLIT);
    b.draw('keep.harbour/cloud', -150 + Math.sin(t * 0.05) * 14, -86);
    // The moon comes over the water to you, wherever you are standing.
    for (let i = 0; i < 34; i++) {
      const u = (i + 0.5) / 34, y = lerp(SEA + 3, HZ - 5, u ** 1.2), w = lerp(10, 42, u), q = Math.sin(i * 12.9) * 43758.5, f = q - Math.floor(q), x = mx + (f - 0.5) * 2 * w + Math.sin(t * 0.9 + i) * 3;
      GLINT.a = clamp01(0.55 + 0.6 * Math.sin(t * (1.3 + f) + i * 2.1));
      const k = lerp(0.4, 1.15, u) * (0.7 + f * 0.6);
      if (GLINT.a > 0.04) b.put(b.atlas.get('keep.harbour/glint'), x, y, k, 0, 0, lerp(0.7, 1.1, u), GLINT, 0, 0);
    }
    for (let j = 0; j < 3; j++) b.draw('keep.harbour/wave', 190 + Math.sin(t * (0.42 + j * 0.1) + j * 2) * 9 - 8 * j, SEA + 20 + j * 21 + Math.sin(t * 0.8 + j * 1.7) * 1.3, { sx: 0.8 + j * 0.16 });
    b.draw('keep.harbour/pile', -268, HZ + 6);
    b.draw('keep.harbour/bollard', 298, HZ + 9);
    // A gull, asleep. It has one eye on you.
    GULL.sy = 1 + Math.sin(t * 1.4) * 0.012;
    b.draw('keep.harbour/gull', 299, HZ - 22, GULL);
  },
  over: (v) => {
    const s = v.b.atlas.get('keep.harbour/near');
    v.b.put(s, -330, 300 + v.drop, 1, 0, 0, 1, NEAR, 0, 2.4);
  },
  lamps: (v) => {
    const { r, hour, t } = v, [mx, my] = moonAt(hour);
    r.light(mx, 10, 90, 620, 0xffcf92, 0.95 - Math.abs(hour) * 0.1);
    r.light(40, 40, 190, 420, 0xffdba6, 0.72);
    r.light(380, -80, 70, 460, 0x7f9ad8, 0.36);
    r.glow(Glow.Disc, mx, my, 150, 150, 0, 0xffd9a0, 0.2, 0, 1, 1);
    // the light goes round
    const a = t * 0.8, c = Math.cos(a), L = 262, by = SEA - 39;
    r.glow(Glow.Disc, L, by + 9, 15 + 12 * Math.max(0, c) ** 6, 13 + 9 * Math.max(0, c) ** 6, 0, 0xffe0a0, 0.45 + 0.55 * Math.max(0, c) ** 6, 0, 1, 1.4);
    if (Math.abs(Math.sin(a)) > 0.04) r.glow(Glow.Streak, L + Math.sin(a) * 70, by + 9, Math.abs(Math.sin(a)) * 74, 6, 0, 0xffe0a0, 0.13, 0, 1, 1);
  },
  recipes: {
    'keep.harbour/moon': (e) => {
      const R = 37, s = S.ellipse(0, 0, R, R, 0, 52), c = ramp([[0, 0xfff1cb], [0.5, 0xfbdc9d], [1, 0xecb877]]);
      e.fabric(s, { color: 0xf6d598, weave: Weave.Silk, puff: 7, lift: 0.5, shadow: 0 });
      e.satin(s, (x, y, r) => shade(c(clamp01((y + R * 0.7) / (1.9 * R) + (r - 0.5) * 0.1)), -0.045 * Math.max(0, 1 - Math.hypot(x - 10, y + 6) / 15) - 0.04 * Math.max(0, 1 - Math.hypot(x + 14, y - 12) / 11) - 0.035 * Math.max(0, 1 - Math.hypot(x - 12, y - 18) / 9)), -0.12, { w: 2.5, len: 30, gloss: 0.8, shadow: 0 });
      e.stem(S.ellipse(0, 0, R, R, 0, 44), 0xf6d7a0, { w: 2, closed: true, shadow: 0 });
    },
    'keep.harbour/cloud': (e) => {
      for (const [x, y, l, h] of [[0, 0, 190, 13], [64, 13, 120, 8], [-86, 8, 90, 7]] as const) {
        const s = S.blob(S.pts(x - l / 2, y, x - l * 0.2, y - h * 0.7, x + l * 0.16, y - h * 0.5, x + l / 2, y + 1, x + l * 0.12, y + h * 0.4, x - l * 0.26, y + h * 0.36), 6);
        e.satin(s, (px, py, r) => mix(0x33465a, 0xe2bd8c, clamp01(0.5 - (py - y) / h - Math.abs(px + 60) / 150 + (r - 0.5) * 0.3)), 0.02, { w: 2.5, len: 32, gloss: 0.6, shadow: 0.2 });
      }
    },
    'keep.harbour/glint': (e) => void e.line(-9, 0, 9, 0, 0xffe2a4, { w: 2.5, shadow: 0, gloss: 1 }),
    'keep.harbour/wave': (e) => {
      for (const [x0, x1, o] of [[-560, -300, 0], [-282, -20, 1], [6, 250, 2], [280, 560, 3]] as const) {
        const p: S.Shape = [];
        for (let x = x0; x <= x1; x += 4) p.push(x, -Math.abs(Math.sin(x * 0.075 + o)) * 3.4);
        e.stem(p, (_x, _y, r) => shade(0x537f8d, (r - 0.5) * 0.08), { w: 1.8, len: 8, shadow: 0.2, gloss: 0.8 });
      }
    },
    // two piles roped together, older than the pier
    'keep.harbour/pile': (e) => {
      for (const [x, w, h] of [[-9, 21, 78], [13, 19, 62]] as const) {
        const s = S.pts(x - w / 2, 4, x - w / 2 + 1, -h, x + w / 2 - 1, -h + 2, x + w / 2, 4), c: Rgb = 0x6c5a52;
        e.fabric(s, { color: shade(c, -0.1), weave: Weave.Corduroy, angle: Math.PI / 2, puff: 8, lift: 1, shadow: 1, pitch: 2 });
        tube(e, s, (u) => mix(rounded(c, 1.1)(u), 0xf1c890, clamp01(0.55 - u * 2.2)), { w: 2.7, len: 32, shadow: 0.1, across: (px) => (px - x) / w + 0.5 });
        e.satin(S.ellipse(x, -h, w / 2 - 0.6, 4, 0, 20), (px, _y, r) => shade(0xa08a72, -(px - x) * 0.012 + (r - 0.5) * 0.06), 0, { w: 1.9, shadow: 0.2 });
      }
      for (let i = 0; i < 4; i++) { const y = -34 + i * 6.2, p = S.curve(S.pts(-21, y - 1, -8, y + 3.4, 6, y + 4, 23, y)); e.back(p.map((q, k) => q + (k & 1 ? 1.8 : 0)), 0x3a302e, { w: 4, len: 9, shadow: 0 }); e.stem(p, (_x, _y, r) => shade(0xbfa27a, (r - 0.5) * 0.09), { w: 4.4, len: 10, shadow: 0.5 }); }
      e.stem(S.curve(S.pts(21, -16, 30, -4, 26, 4, 42, 7, 52, 3)), 0xb0946d, { w: 4, len: 9, shadow: 0.8 });
    },
    'keep.harbour/bollard': (e) => {
      const iron = (u: number): Rgb => mix(rounded(0x4a4c5c, 1.1)(u), 0xe0bb88, clamp01(0.5 - u * 2));
      tube(e, S.pts(-15, 2, -11, -4, -8, -20, 8, -20, 11, -4, 15, 2), iron, { w: 2.2, shadow: 1, across: (x) => x / 28 + 0.5 });
      e.fabric(S.ellipse(0, -24, 15, 7.5, 0, 26), { color: 0x4a4c5c, weave: Weave.Leather, puff: 7, lift: 1.1, gloss: 0.8, shadow: 1 });
      e.satin(S.ellipse(0, -25, 14, 6.6, 0, 24), (x, y, r) => iron(clamp01(0.5 + x / 30 + (y + 25) / 30 + (r - 0.5) * 0.1)), 0.05, { w: 2, len: 20, gloss: 0.9, shadow: 0 });
    },
    'keep.harbour/gull': (e) => {
      const b = S.blob(S.pts(-17, -7, -12, -17, -3, -20, 9, -16, 22, -9, 31, -8, 20, -3, 8, 0, -9, 0), 6);
      e.fabric(b, { color: 0xcfcabf, weave: Weave.Felt, puff: 9, lift: 1, shadow: 0.9 });
      pelt(e, b, (x, y, r) => shade(mix(0xefe6d2, 0x8b93a2, clamp01((x + 4) / 22 + (y + 14) / 30)), (r - 0.5) * 0.08), () => 0.16, { w: 2.2, len: 8, lie: 0.16 });
      e.satin(S.leaf(-2, -13, 32, 10, 0.2, 0.35), (x, _y, r) => shade(x > 20 ? 0x39404f : 0x8f98a6, (r - 0.5) * 0.06), 0.25, { w: 2, len: 16, shadow: 0.5 });
      // head round the other way, and tucked in
      e.fabric(S.ellipse(-8, -17, 7.4, 6.4, 0.2, 20), { color: 0xe6dfd0, weave: Weave.Felt, puff: 6, lift: 1, shadow: 0.8 });
      e.satin(S.ellipse(-8, -17, 7, 6, 0.2, 20), (x, y, r) => shade(0xf0e8d6, -0.03 - (x + 8 + y + 17) * 0.008 + (r - 0.5) * 0.05), 0.4, { w: 1.8, shadow: 0.1 });
      e.line(-3, -16, 4, -13.4, 0xc99a52, { w: 2, shadow: 0.4 });
      e.line(-9.6, -18, -6.6, -17.4, 0x33323c, { w: 1.4, shadow: 0 });
    },
    // rope, coiled by somebody with standards, and much too near
    'keep.harbour/near': (e) => {
      for (let i = 0; i < 5; i++) e.satinPath(S.ellipse(-20 + i * 2, 20 - i * 15, 130 - i * 10, 42 - i * 3, 0, 60), 19, (_x, _y, r) => shade(0x8a7a62, (r - 0.5) * 0.1), { w: 6, closed: true, slant: 0.9, shadow: 0.6 });
    },
  },
};

// ------------------------------------------------------------------------------------------------ behind the flats, with the lights up on the other side

const GAP = { l: -266, r: -140 } as const, LAMP: readonly [number, number] = [-206, -44];
/** Boards run away from you to the back of the stage. */
const away = (x: number, y: number, vx: number, vy: number): number => vx + ((x - vx) * (y - vy)) / (HZ - vy);
/** The back of a piece of scenery: canvas, with the light coming through it from the side it is meant to be looked at. `lit`: which way the gap is. */
const flat = (e: Emb, x0: number, x1: number, o: { lit: number; far?: number; brace?: number; c?: Rgb; dim?: number }): void => {
  const near = o.lit > 0 ? x1 : x0, reach = o.far ?? 190, top = TOP, dim = o.dim ?? 1, canvas = (x: number, y: number): Rgb => mix(o.c ?? 0x3f343c, 0xc58d58, clamp01(1 - Math.abs(x - near) / reach) ** 1.7 * (0.78 - clamp01((-y - 60) / 420) * 0.7) * dim);
  // canvas, a width at a time, paler towards the light
  const n = 7, dir = Math.sign(near === x0 ? 1 : -1);
  for (let i = 0; i < n; i++) {
    const a = near + dir * (x1 - x0) * (i / n), b = near + dir * (x1 - x0) * ((i + 1) / n) + dir * 2;
    for (const [y0, y1] of [[top, -190], [-192, -96], [-98, -22], [-24, HZ + 3]] as const) e.fabric(S.rect(Math.min(a, b), y0, Math.abs(b - a), y1 - y0), { color: canvas((a + b) / 2, (y0 + y1) / 2), weave: Weave.Burlap, puff: 0, shadow: 0, pitch: 2.3 });
  }
  const wood = (x: number, y: number, r: number): Rgb => shade(mix(0x4b3a39, 0xcb9762, clamp01(1 - Math.abs(x - near) / (reach * 0.55)) ** 1.8 * (0.85 - clamp01((-y - 60) / 420) * 0.7) * dim), (r - 0.5) * 0.06);
  const rail = (p: S.Shape, a: number): void => { e.fabric(p, { color: 0x45363a, weave: Weave.Felt, puff: 3, lift: 0.9, shadow: 0.9 }); e.satin(p, wood, a, { w: 2.7, len: 40, shadow: 0.1, gloss: 0.4 }); };
  if (o.brace) rail(S.pts(x0 + 8, -98, x0 + 8 + o.brace * 0.12, -108, x0 + o.brace, -196, x0 + o.brace - 12, -196), -0.8);
  for (const y of [-200, -30]) rail(S.rect(x0 + 6, y, x1 - x0 - 12, 13), 0);
  for (const x of [x0, x1 - 14]) rail(S.pts(x, TOP, x + 14, TOP, x + 14, HZ + 3, x, HZ + 3), 1.571);
  rail(S.rect(x0 + 4, HZ - 11, x1 - x0 - 8, 13), 0);
  // where the timbers meet: a triangle of ply, and five nails
  for (const [x, y, k, q] of [[x0 + 2, HZ - 2, 1, -1], [x1 - 2, HZ - 2, -1, -1], [x0 + 2, -30, 1, 1], [x1 - 2, -30, -1, 1]] as const) {
    const t = S.pts(x, y, x + k * 27, y, x, y + q * 27);
    e.fabric(t, { color: shade(wood(x, y, 0.5), 0.05), weave: Weave.Felt, puff: 1.6, lift: 0.8, shadow: 0.6 });
    for (const [a, b] of [[4, 4], [18, 4], [4, 18], [11, 8]] as const) e.knot(x + k * a, y + q * b, 1.1, 0x2b2530, { shadow: 0, gloss: 0.8 });
  }
};
const THEATRE: GroundArt = {
  rect: [W0, TOP, W1 - W0, FOOT - TOP], ppu: 1.45,
  mood: {
    ...DEFAULT_MOOD, ambient: 0x8478b4, ambientK: 0.44, key: 0xffcf94, keyK: 0.54, keyDir: [-0.78, -0.24, 0.56], void0: 0x0c0912, void1: 0x1d1322,
    lift: [0.006, 0, 0.01], gain: [1.05, 0.99, 0.95], sat: 1.08, contrast: 1.06, vignette: 0.54, bloom: 0.44,
  },
  // (An hour, in here, is something the electrician does.)
  late: { ambient: 0x6c6cc0, ambientK: 0.44, key: 0xa79ad0, keyK: 0.36, gain: [0.97, 0.97, 1.06] },
  early: { ambient: 0x9a80a8, ambientK: 0.5, key: 0xffd59a, keyK: 0.76, gain: [1.1, 1.01, 0.92] },
  coarse: { 'keep.theatre/near': 0.5 },
  sun: (h) => [LAMP[0] + h * 46, 13],
  long: 0.58,
  by: (h) => lighting(LAMP[0] + h * 46, LAMP[1], h, [[1.22, 1.1, 0.92], [0.62, 0.56, 0.6], [1, 0.7, 0.38], [0.16, 0.16, 0.42]],
    [[1, 0.98, 1.12], [0.56, 0.54, 0.72], [0.5, 0.46, 0.86], [0.2, 0.2, 0.5]], [[1.28, 1.14, 0.94], [0.68, 0.6, 0.6], [1, 0.78, 0.46], [0.16, 0.14, 0.36]]),
  sew: (e) => {
    const r = new Rng(23), VX = 40, VY = -230;
    e.fabric(S.rect(W0, TOP, W1 - W0, HZ - TOP + 6), { color: 0x17121c, weave: Weave.Velvet, puff: 0, shadow: 0 });
    // what the audience is looking at: a yard and a half of it
    const c = ramp([[0, 0x5c3f58], [0.35, 0xa56a62], [0.62, 0xe0a068], [0.85, 0xf7cf8c], [1, 0xffe6b0]]);
    for (let i = 0; i < 9; i++) { const y = lerp(-420, HZ - 30, (i / 9) ** 0.8), y1 = lerp(-420, HZ - 30, ((i + 1) / 9) ** 0.8) + 3; e.fabric(S.rect(GAP.l - 60, y, GAP.r - GAP.l + 120, y1 - y), { color: c(i / 8), weave: Weave.Silk, puff: 0, shadow: 0, gloss: 0.5, pitch: 1.8 }); }
    e.fabric(S.rect(GAP.l - 60, TOP, GAP.r - GAP.l + 120, -418 - TOP), { color: 0x523850, weave: Weave.Silk, puff: 0, shadow: 0, gloss: 0.5, pitch: 1.8 });
    e.fabric(S.rect(GAP.l - 60, HZ - 26, GAP.r - GAP.l + 120, 34), { color: 0xe6b377, weave: Weave.Felt, puff: 0, shadow: 0 });
    e.fill(S.rect(GAP.l - 30, HZ - 26, GAP.r - GAP.l + 60, 30), (_x, y, q) => shade(0xe9b87a, -0.004 * (HZ - y) + (q - 0.5) * 0.09), 0, { w: 2.2, len: 30, shadow: 0, gloss: 0.7 });
    // a cloud, for the second act. You are not meant to see the wires from here
    for (const x of [-244, -196]) for (const y of [TOP, -350]) e.line(x, y, x + 1, y + 172, 0x7a5a52, { w: 1.5, shadow: 0.2 });
    const cloud = S.blob(S.pts(-262, -150, -262, -176, -240, -190, -222, -206, -194, -200, -184, -184, -160, -182, -150, -164, -162, -148, -206, -144), 6);
    e.fabric(cloud, { color: 0xf3dcb8, weave: Weave.Felt, puff: 6, lift: 0.8, shadow: 1 });
    e.satin(cloud, (_x, y, q) => mix(0xfff0cf, 0xd8a184, clamp01((y + 200) / 52 + (q - 0.5) * 0.2)), 0.04, { w: 2.6, len: 30, gloss: 0.5, shadow: 0.1 });
    e.back(S.offset(cloud, -5), 0xc98f7c, { w: 1.6, len: 6, closed: true, shadow: 0 });
    // the house's own blacks, and the dark over everything
    for (const [x0, x1] of [[470, W1]] as const) for (let x = x0; x < x1; x += 38) e.fabric(S.rect(x, TOP, 40, HZ - TOP + 10), { color: shade(0x1d1624, (r.next() - 0.5) * 0.02), weave: Weave.Felt, puff: 17, lift: 0.7, shadow: 0.4 });
    flat(e, 212, 476, { lit: -1, c: 0x332a38, brace: 150, dim: 0.16 });
    flat(e, GAP.r + 6, 204, { lit: -1, brace: 118 });
    // lashed together, as they always are: a line, thrown over a cleat, and back
    const lash = S.pts(212, TOP, 201, -400, 214, -300, 201, -236, 200, -178, 215, -128, 200, -82, 214, -44, 203, -12);
    e.stem(lash.map((q, i) => q + (i & 1 ? 2.4 : 2)), 0x1a1420, { w: 2.4, shadow: 0 });
    e.stem(lash, (_x, _y, q) => shade(0x9c8468, (q - 0.5) * 0.08), { w: 2.6, len: 8, shadow: 0.5 });
    for (let i = 2; i < lash.length - 2; i += 2) e.bead(lash[i]!, lash[i + 1]!, 2.6, 0x57505c);
    // the boards
    e.fabric(S.rect(W0, HZ, W1 - W0, FOOT - HZ), { color: 0x2b2126, weave: Weave.Felt, puff: 0, shadow: 0 });
    const f = (x: number, y: number): number => away(x, y, VX, VY);
    for (let x = -430; x < 960; x += 21) {
      const k = shade(mix(0x665247, 0x826b56, r.next()), r.spread(0.025)), cut = r.range(60, 270), x1 = x + 20.2, lo = 400 + ((((x * 7) % 60) + 60) % 60), at = Math.abs(f(x, lo)), far = at < 460 ? 880 : at < 820 ? 560 : lo;
      // (The ones in the middle go on a long way towards you, for anybody holding the screen upright.)
      for (const [y0, y1] of [[HZ, cut], [cut + 0.6, lo], [lo + 0.8, far]] as const) if (y0 < y1) e.fabric(S.pts(f(x, y0), y0, f(x1, y0), y0, f(x1, y1), y1, f(x, y1), y1), { color: shade(k, r.spread(0.02)), weave: Weave.Corduroy, angle: (VX - x) * 0.0024, puff: 3.4, lift: 0.7, shadow: 0.35, pitch: 2.4 });
      for (const o of [0.24, 0.76]) for (const y of [cut - 5, cut + 6]) e.knot(f(x + 20 * o, y), y, 1.3, 0x2a2129, { shadow: 0, gloss: 0.7 });
      for (let j = 0; j < 9; j++) { const y = r.range(HZ + 4, 300), l = lerp(8, 30, (y - HZ) / 240), q = x + r.range(3, 17); e.line(f(q, y), y, f(q, y + l), y + l, shade(k, r.next() < 0.55 ? -0.07 : 0.07), { w: lerp(1.1, 2, (y - HZ) / 240), shadow: 0, gloss: 0.4 }); }
    }
    // a mark, where somebody is meant to stand
    for (const [a, l] of [[0.5, 24], [2.5, 22]] as const) e.satinPath(S.pts(52 - Math.cos(a) * l, 196 - Math.sin(a) * l * 0.5, 52 + Math.cos(a) * l, 196 + Math.sin(a) * l * 0.5), 6, (_x, _y, q) => shade(0xcfc3a2, (q - 0.5) * 0.05), { w: 2, slant: 0, shadow: 0.3 });
  },
  under: (v) => {
    const { b, hour, t } = v, sx = LAMP[0] + hour * 46, vy = 13, y = HZ + 1;
    for (const [o, a] of HEMS) {
      veil(v, GAP.r + o * 0.2, y, 1700, 1000, (GAP.r + o - sx) / (y - vy), a);
      veil(v, GAP.l + o * 0.2, y, -1700, 1000, (GAP.l + o - sx) / (y - vy), a);
    }
    gloom(v, 330, 1.2, 244, 0.4);
    b.draw('keep.theatre/lamp', sx, LAMP[1], LIMES);
    b.draw('keep.theatre/flats', 0, 0);
    // three lines from up in the dark, and what is on the end of one of them
    for (let i = 0; i < 2; i++) {
      ROPE.rot = Math.sin(t * 0.55 + 0.5 + i * 0.8) * 0.012 * v.sway;
      ROPE.sx = 1 - i * 0.14;
      b.draw('keep.theatre/rope', 262 + i * 20, -330, ROPE);
    }
    BAG.rot = Math.sin(t * 0.62) * 0.03 * v.sway;
    b.draw('keep.theatre/bag', 302, -330, BAG);
  },
  over: (v) => {
    // (It hangs from out of sight to out of sight, whatever the shape of the screen.)
    const s = v.b.atlas.get('keep.theatre/near'), k = 1.05 + v.drop / 782;
    v.b.put(s, -338, 395 + v.drop - 262 * k, 1.05, 0, 0, k, NEAR, 0, 2);
  },
  lamps: (v) => {
    const { r, hour, t } = v, sx = LAMP[0] + hour * 46, k = 1 - Math.max(0, hour) * 0.45, c = mix(0xffc27a, 0x8f86e0, clamp01(hour) * 0.8);
    r.light(sx, 34, 70, 640, c, 1.4 * k);
    r.light(40, -60, 200, 430, mix(0xffdcae, 0xb8b0f0, clamp01(hour) * 0.6), 0.6);
    // somebody has left the blue on, in the prompt corner
    r.light(372, -40, 70, 470, 0x7277e0, 0.6);
    r.glow(Glow.Disc, sx, LAMP[1], 130, 130, 0, c, 0.34 * k, 0, 1, 1.2);
    r.glow(Glow.Rays, sx, LAMP[1], 96, 96, t * 0.05, c, 0.12 * k, 5, 1, 1.2);
    // dust. There has been dust in here since 1911
    for (let i = 0; i < 22; i++) {
      const q = i * 7.31, u = (t * (0.018 + (i % 5) * 0.004) + q) % 1, x = lerp(-250, 190, (q * 3.7) % 1) + Math.sin(t * 0.3 + q) * 16 + u * 30, y = lerp(-180, 250, (q * 1.93) % 1) + u * 40 - 20, a = Math.sin(u * Math.PI);
      if (x > -130 + (y + 60) * 1.5) continue;
      r.glow(Glow.Disc, x, y, 1.7 + (i % 3) * 0.6, 1.7 + (i % 3) * 0.6, 0, c, 0.55 * a * k, 0, 1, 1.3);
    }
  },
  recipes: {
    'keep.theatre/flats': (e) => {
      flat(e, -560, GAP.l, { lit: 1 });
      // the edge of the other one, so that the lamp can go behind it
      const wood = (x: number, y: number, r: number): Rgb => shade(mix(0x6d4d42, 0xe7b274, clamp01(1 - (x - GAP.r) / 16) * (0.95 - clamp01((-y - 60) / 420) * 0.8)), (r - 0.5) * 0.06), p = S.pts(GAP.r, TOP, GAP.r + 15, TOP, GAP.r + 15, HZ + 3, GAP.r, HZ + 3);
      e.fabric(p, { color: 0x6d4d42, weave: Weave.Felt, puff: 3, lift: 0.9, shadow: 0.9 });
      e.satin(p, wood, 1.571, { w: 2.6, len: 40, shadow: 0.1, gloss: 0.5 });
      e.fabric(S.rect(GAP.r + 14, TOP, 26, HZ - TOP), { color: 0xa87a54, weave: Weave.Burlap, puff: 0, shadow: 0, pitch: 2.3 });
      for (const y of [-30, HZ - 11]) e.satin(S.rect(GAP.r + 13, y, 28, 13), wood, 0, { w: 2.6, len: 30, shadow: 0.4 });
    },
    // a lamp on a stand, right across the stage, and pointing straight at you
    'keep.theatre/lamp': (e) => {
      for (const [x0, x1] of [[0, -17], [0, 17], [0, 1]] as const) e.satinPath(S.pts(x0, 44, x1, 92), 3.4, 0x4a3a3e, { w: 1.9, shadow: 0.3 });
      e.satinPath(S.pts(0, 20, 0, 54), 4.4, 0x55434a, { w: 2, shadow: 0.3 });
      e.fabric(S.ellipse(0, 0, 25, 25, 0, 36), { color: 0x3c3038, weave: Weave.Leather, puff: 5, lift: 1, shadow: 0.6 });
      for (const a of [-0.79, 0.79, 2.36, 3.93]) e.fabric(S.xf(S.pts(-13, -24, 13, -24, 19, -40, -19, -40), { rot: a + 0.79 }), { color: 0x33282f, weave: Weave.Leather, puff: 2, shadow: 0.3 });
      const c = ramp([[0, 0xfffbe6], [0.5, 0xffe9b4], [1, 0xffc479]]);
      for (let q = 20; q > 1; q -= 3) e.satinPath(S.ellipse(0, 0, q, q, 0, 34), 3.8, (_x, _y, r) => shade(c(q / 20), (r - 0.5) * 0.05), { w: 2, closed: true, slant: 0.3, gloss: 1, shadow: 0 });
    },
    'keep.theatre/rope': (e) => void e.stem(S.curve(S.pts(0, -190, 0, 0, 1, 120, -1, 250, 0, 372)), (_x, y, r) => shade(mix(0x4a3d40, 0x9b7f60, clamp01((y - 60) / 260)), (r - 0.5) * 0.1), { w: 4.2, len: 12, shadow: 0.6 }),
    'keep.theatre/bag': (e) => {
      e.stem(S.pts(0, -190, 0, 296), (_x, y, r) => shade(mix(0x4a3d40, 0x9b7f60, clamp01((y - 60) / 260)), (r - 0.5) * 0.1), { w: 3.6, len: 11, shadow: 0.6 });
      const b = S.blob(S.pts(-7, 298, 7, 298, 13, 316, 17, 348, 10, 366, -10, 366, -17, 348, -13, 316), 5);
      e.fabric(b, { color: 0x7b6a52, weave: Weave.Burlap, puff: 15, lift: 1, shadow: 1, pitch: 1.9 });
      e.satinPath(S.pts(-7, 300, 7, 300), 6, 0x9b7f60, { w: 2, shadow: 0.6 });
      e.run(S.curve(S.pts(-15, 340, 0, 345, 15, 340)), 0xb8a27e, { w: 1.8, len: 5, gap: 3 });
    },
    // the edge of a tab, close enough to smell
    'keep.theatre/near': (e) => {
      for (let i = 0; i < 4; i++) e.fabric(S.pts(-120 + i * 34, -520, -84 + i * 34, -520, -76 + i * 36, 260, -122 + i * 36, 262), { color: shade(0x4a2f48, i * 0.012), weave: Weave.Felt, puff: 19, lift: 1, shadow: 0.6, pitch: 3 });
    },
  },
};
const LIMES: DrawOpts = { glow: 0.7 }, ROPE: DrawOpts = {}, BAG: DrawOpts = {};

// ------------------------------------------------------------------------------------------------ the kitchen floor, from under the table, with the back door on the latch

const SKIRT = -44;
/** The same paper as by the telephone, and up the stairs. */
const PAPER = { c: 0x7c9189, stripe: 0x889c92 } as const;
/** What the door has been left open by; and where the morning is, on the other side of it. */
const AJAR = { l: -262, r: -132 } as const, MORN: readonly [number, number] = [-206, 4];
/** It is a long way off, and what it sends in runs all the same way, to wherever that goes on this floor. (The boards and the tiles go to a point at the same height.) */
const RAYS = (h: number): number => -560 + (h > 0 ? h * 250 : h * 330), EYE = -262;
const DAWN = ramp([[0, 0x3d5078], [0.3, 0x64779c], [0.52, 0x9a9bb0], [0.7, 0xcfae9f], [0.85, 0xf0c48f], [1, 0xffe2a6]]);
/** What the kitchen is full of, wherever the morning is not. */
const GREY: DrawOpts = { r: 0.035, g: 0.05, b: 0.12, a: 1 };
const grey = (v: GroundView, x: number, y: number, w: number, h: number, k: number, a: number): void => {
  GREY.a = a;
  v.b.put(v.b.atlas.get('keep.ground/veil'), x, y, w / 1000, 0, k * (h / 1000), h / 1000, GREY, 1, 0);
};
const LEG: readonly [number, number] = [306, HZ + 34], STEP: readonly [number, number] = [-196, HZ + 3];
const FOOTED: DrawOpts = { sx: 1.75, sy: 0.55 }, PINT: DrawOpts = { r: 0.8, g: 0.8, b: 0.86 }, SHY: DrawOpts = { r: 0.74, g: 0.72, b: 0.8 }, BIRD: DrawOpts = { r: 0.66, g: 0.6, b: 0.66 }, CLOTHY: DrawOpts = { r: 0.17, g: 0.18, b: 0.24 };
/** Something standing on the ground throws itself along it: `long` for each unit of its height. */
const thrown = (v: GroundView, n: string, x: number, y: number, sx: number, k: number, long: number, a: number, blur: number, [vx, vy]: readonly [number, number]): void => {
  const dx = x - vx, dy = y - vy, d = long / (Math.hypot(dx, dy) || 1);
  DARK.a = a;
  v.b.put(v.b.atlas.get(n), x, y, sx, 0.02, -dx * d * k, -dy * d * k, DARK, 1, blur);
};
const KITCHEN: GroundArt = {
  rect: [W0, TOP, W1 - W0, FOOT - TOP], ppu: 1.45,
  mood: {
    ...DEFAULT_MOOD, ambient: 0x7f98c6, ambientK: 0.44, key: 0xffdcae, keyK: 0.46, keyDir: [-0.78, -0.24, 0.56], void0: 0x0a0d18, void1: 0x181f33,
    lift: [0.002, 0.003, 0.014], gain: [1.04, 1.01, 0.97], sat: 1.07, contrast: 1.06, vignette: 0.52, bloom: 0.44,
  },
  // (By then it is morning, and there is no more to be said about it. An hour ago it was hardly anything.)
  late: { ambient: 0x93a8cc, ambientK: 0.5, key: 0xffeccb, keyK: 0.54, gain: [1.03, 1.02, 0.99] },
  early: { ambient: 0x6a80ba, ambientK: 0.46, key: 0xf2b79a, keyK: 0.34, gain: [1.02, 0.98, 1.02], vignette: 0.58 },
  coarse: { 'keep.kitchen/hem': 0.5, 'keep.kitchen/bird': 1.4, 'keep.kitchen/beak': 1.4, 'keep.kitchen/pint': 1.2 },
  sun: (h) => [RAYS(h), EYE],
  long: 0.72,
  by: (h) => lighting(MORN[0] - 90, MORN[1] - 26 - h * 16, h, [[1.24, 1.13, 0.94], [0.56, 0.62, 0.74], [1, 0.76, 0.46], [0.13, 0.19, 0.34]],
    [[1.24, 1.17, 1.03], [0.62, 0.68, 0.78], [1, 0.88, 0.64], [0.14, 0.2, 0.32]], [[1.1, 0.96, 0.9], [0.5, 0.56, 0.76], [0.86, 0.5, 0.36], [0.13, 0.17, 0.38]]),
  sew: (e) => {
    const r = new Rng(41), gx = AJAR.l - 16, gw = AJAR.r - AJAR.l + 34;
    // what there is of the morning: sky, the yard wall, the back step
    e.fabric(S.rect(gx, TOP, gw, HZ - TOP), { color: DAWN(0), weave: Weave.Felt, puff: 0, shadow: 0, pitch: 2 });
    for (let i = 1; i < 15; i++) {
      const u = i / 14, y = lerp(-330, -14, u ** 0.86), q = Math.sin(i * 2.7) * 4;
      e.fabric([gx, y + q, gx + gw * 0.34, y - q * 0.7, gx + gw * 0.7, y + q * 0.6, gx + gw, y - q, gx + gw, HZ, gx, HZ], { color: DAWN(u), weave: Weave.Felt, puff: 2, lift: 0.4, shadow: 0.16, pitch: 2 });
      if (i > 4) e.run(S.pts(gx, y + q + 4, gx + gw * 0.34, y - q * 0.7 + 4, gx + gw * 0.7, y + q * 0.6 + 4, gx + gw, y - q + 4), shade(DAWN(u), 0.05), { w: 1.4, len: 6, gap: 5, shadow: 0, gloss: 0.4 });
    }
    const yard = S.pts(gx, -2, -224, -5, -180, -3, gx + gw, -6, gx + gw, HZ - 6, gx, HZ - 6);
    e.fabric(yard, { color: 0x7a6474, weave: Weave.Felt, puff: 2, lift: 0.6, shadow: 0.2, pitch: 2 });
    for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) e.line(gx + 3 + i * 17 + (j % 2) * 8, 3 + j * 6.4, gx + 15 + i * 17 + (j % 2) * 8, 3 + j * 6.4, shade(0x8c7180, r.spread(0.05)), { w: 3.6, shadow: 0.2, gloss: 0.2 });
    e.satin(S.rect(gx, -9, gw, 7), (_x, y, q) => mix(0xfff0c4, 0xd2a48a, clamp01((y + 9) / 7 + (q - 0.5) * 0.4)), 0, { w: 2.2, len: 28, shadow: 0.4 });
    e.satin(S.rect(gx, HZ - 16, gw, 13), (_x, y, q) => mix(0xf6d7a4, 0xb99a8c, clamp01((y - HZ + 16) / 15 + (q - 0.5) * 0.3)), 0, { w: 2.3, len: 34, shadow: 0.2, gloss: 0.6 });
    // the wall
    for (const [x0, x1] of [[W0, gx], [AJAR.r + 20, W1]] as const) e.fabric(S.rect(x0, TOP, x1 - x0, SKIRT - TOP + 10), { color: PAPER.c, weave: Weave.Linen, puff: 0, shadow: 0, pitch: 1.9 });
    for (let x = -116, i = 0; x < W1; x += 58, i++) {
      e.fabric(S.rect(x, TOP, 27, SKIRT - TOP + 10), { color: PAPER.stripe, weave: Weave.Linen, puff: 0, shadow: 0, pitch: 1.9 });
      if (x > 910) continue;
      for (let y = -374 + (i % 2) * 44; y < SKIRT - 24; y += 88) {
        const q = x + 13.5 + r.spread(1.5), a = r.spread(0.3);
        for (const g of [2.5, 0.5, 1.6]) e.satin(S.leaf(q, y, 13, 6, g + a), 0x5c7566, g + a + 0.5, { w: 1.8, shadow: 0.2 });
        e.flower(q, y, 9, (_x, _y, k) => shade(0xa27e80, (k - 0.5) * 0.1), 0xb9a988, 6, { w: 2, shadow: 0.3 });
      }
    }
    // The skirting board. It has been painted every time somebody was coming
    const gloss: Rgb = 0xbcb8b0;
    for (const [x0, x1] of [[W0, gx], [AJAR.r + 20, W1]] as const) {
      e.fabric(S.rect(x0, SKIRT, x1 - x0, HZ - SKIRT + 3), { color: gloss, weave: Weave.Felt, puff: 0, shadow: 0.9, pitch: 2 });
      e.fill(S.rect(Math.max(x0, -412), SKIRT + 20, Math.min(x1, 918) - Math.max(x0, -412), HZ - SKIRT - 17), (_x, y, q) => shade(gloss, -0.03 - (y - SKIRT) * 0.0008 + (q - 0.5) * 0.035), 0, { w: 3.2, len: 80, shadow: 0.08, gloss: 0.8 });
      for (const [y, h, d] of [[SKIRT, 8, 0.03], [SKIRT + 8.6, 4.4, -0.1], [SKIRT + 13.4, 7, 0.02]] as const) e.fabric(S.rect(x0, y, x1 - x0, h), { color: shade(gloss, d), weave: Weave.Felt, puff: h * 0.5, lift: 1, shadow: 0.7, gloss: 0.6 });
    }
    e.back(S.pts(AJAR.r + 22, SKIRT + 21.4, 918, SKIRT + 21.4), 0xa8987a, { w: 1.8, len: 13, shadow: 0 });
    e.fabric(S.rect(W0, HZ - 3, W1 - W0, 8), { color: 0x3d3430, weave: Weave.Felt, puff: 0, shadow: 0 });
    for (const [x, y, l] of [[-60, -4, 17], [-44, 2, 9], [236, 10, 21], [262, 4, 8], [22, -10, 7]] as const) e.line(x, y, x + l, y + 2.6, 0xb7a684, { w: 1.7, shadow: 0, gloss: 0.1 });
    // Lino, laid in the year of the flood, and worn through where people stood
    const VX = 60, VY = -262, f = (x: number, y: number): number => away(x, y, VX, VY), rows = [HZ + 3];
    for (let h = 21; rows[rows.length - 1]! < 860; h *= 1.23) rows.push(rows[rows.length - 1]! + h);
    e.fabric(S.rect(W0, HZ + 2, W1 - W0, FOOT - HZ), { color: 0x7d8a70, weave: Weave.Felt, puff: 0, shadow: 0 });
    for (let j = 0; j + 1 < rows.length; j++) for (let i = -9; i < 13; i++) {
      const x = VX + i * 62, y0 = rows[j]!, y1 = rows[j + 1]!, dark = (i + j) & 1, worn = Math.exp(-(((x - 20) / 190) ** 2) - ((y0 - 170) / 90) ** 2), c = shade(mix(dark ? 0x7c9079 : 0xc6bb98, 0xb3a583, worn * 0.36), r.spread(0.018));
      e.fabric(S.pts(f(x, y0) + 0.6, y0 + 0.6, f(x + 62, y0) - 0.6, y0 + 0.6, f(x + 62, y1) - 0.6, y1 - 0.6, f(x, y1) + 0.6, y1 - 0.6), { color: c, weave: Weave.Felt, puff: 2.4, lift: 0.5, shadow: 0.1, pitch: 2.2 });
      if (y0 < 300 && Math.abs(f(x + 31, y0)) < 420) for (let k = 0; k < 5; k++) { const y = lerp(y0, y1, r.range(0.12, 0.9)), q = f(x + r.range(8, 44), y), l = r.range(5, 15); e.line(q, y, q + l, y + r.spread(1.6), shade(c, r.next() < 0.6 ? -0.045 : 0.05), { w: 1.4, shadow: 0, gloss: 0.4 }); }
    }
    // the threshold: brass, once
    e.satin(S.rect(AJAR.l - 4, HZ - 3, AJAR.r - AJAR.l + 8, 7), (_x, y, q) => mix(0xffe6ae, 0x9a7a4e, clamp01((y - HZ + 3) / 7 + (q - 0.5) * 0.3)), 0, { w: 2, len: 40, shadow: 0.4, gloss: 1 });
    // what has been missed by the broom
    for (let i = 0; i < 24; i++) { const x = r.range(-300, 330), y = HZ + 9 + r.next() ** 2.2 * 190; e.knot(x, y, r.range(1, 2.3), r.pick([0xc99a5e, 0xa87c4c, 0x8b7a5a]), { shadow: 0.6, gloss: 0.1 }); }
    // a pea
    e.fabric(S.ellipse(-116, 82, 6, 5.8, 0, 22), { color: 0x8fae56, weave: Weave.Felt, puff: 7, lift: 1.1, shadow: 1, gloss: 0.4 });
    for (const [y, k] of [[0, 1], [5.4, -1]] as const) e.stem(S.curve(S.pts(196, 79 + y, 214, 76 + y + k * 2, 228, 80 + y - k * 2, 246, 76 + y * 0.6)), 0x4b4550, { w: 2, len: 6, gloss: 0.9, shadow: 0.7 });
    e.stem(S.arc(246, 77.6, 4, 2.4, -1.7, 1.7, 8), 0x4b4550, { w: 2, len: 4, gloss: 0.9, shadow: 0.6 });
  },
  under: (v) => {
    const { b, hour, t } = v, at = KITCHEN.sun(hour), [sx, vy] = at, y = HZ + 3, dim = 1 - Math.max(0, hour) * 0.34;
    // The morning comes in by the back door, and nowhere else.
    for (const [o] of HEMS) {
      grey(v, AJAR.r + o * 0.3, y, 1900, 1000, (AJAR.r + o - sx) / (y - vy), 0.25 * dim);
      grey(v, AJAR.l + o * 0.3, y, -1900, 1000, (AJAR.l + o - sx) / (y - vy), 0.25 * dim);
    }
    // (By the time it gets as far as this it has had enough.)
    for (let i = 0; i < 5; i++) grey(v, W0 - 20, 226 + i * 15, W1 - W0 + 40, 1100, 0, 0.09);
    // ...and it has not got round to the wall at all
    for (let i = 0; i < 6; i++) grey(v, AJAR.r + 20, TOP - 20, W1 - AJAR.r, (i ? -190 + i * 36 : HZ - 4) - TOP + 20, 0, i ? 0.1 * dim : 0.26 * dim);
    thrown(v, 'keep.kitchen/pint', STEP[0], HZ + 6, 1.1, 1, 1.7, 0.42, 1.3, at);
    // It is a long table, and goes with everything else: over to the right, along the floor.
    thrown(v, 'keep.kitchen/leg', LEG[0], LEG[1], 1, 1, KITCHEN.long, 0.5, 1.4, at);
    b.shadow('blob', LEG[0] + 2, LEG[1] + 1, FOOTED, 0.62, 1);
    b.draw('keep.kitchen/pint', STEP[0], STEP[1], PINT);
    // A small brown bird. It has found out about the top of the milk.
    const u = t % 7.3, peck = u < 2.2 ? Math.max(0, Math.sin(u * 8.6)) : 0, up = u > 3 && u < 5.4 ? 1 : 0, hop = u > 6.6 ? Math.sin(((u - 6.6) / 0.7) * Math.PI) : 0, bx = STEP[0] + 8, by = STEP[1] - 62 - hop * 7;
    BIRD.rot = peck * 0.5 - up * 0.1;
    b.draw('keep.kitchen/bird', bx, by, BIRD);
    BIRD.rot = peck * 1.05 - up * 0.42 + Math.sin(t * 0.7) * 0.05;
    b.draw('keep.kitchen/beak', bx - 8 + peck * 0.6, by - 13 + peck * 7, BIRD);
    b.draw('keep.kitchen/door', 0, 0);
    b.draw('keep.kitchen/leg', LEG[0], LEG[1], SHY);
  },
  over: (v) => {
    // We are under the table. So is anybody with any sense.
    const s = v.b.atlas.get('keep.kitchen/hem'), y = -303 - v.rise;
    v.b.put(s, -60, y + Math.sin(v.t * 0.4) * 1.2 * v.sway, 1, 0, Math.sin(v.t * 0.33) * 0.02 * v.sway, 1, CLOTHY, 0, 1.6);
    v.b.put(s, 700, y, 1, 0, 0, 1, CLOTHY, 0, 1.6);
  },
  lamps: (v) => {
    const { r, hour, t } = v, k = 1 + hour * 0.24, c = hour < 0 ? mix(0xffd49a, 0xff9f7c, -hour) : mix(0xffd49a, 0xfff0cf, hour), way = (RAYS(0) - RAYS(hour)) * 0.42;
    r.light(MORN[0], 30, 60, 420, c, 1.5 * k);
    // along the lino as far as it goes, and what comes back up off it
    r.light(-40 + way, 150, 90, 330, c, 0.95 * k);
    r.light(-20 + way * 0.6, 20, 120, 300, 0xffc288, 0.3 * k);
    r.light(40, -40, 210, 430, 0xd9d6e4, 0.3);
    r.light(372, -60, 70, 470, 0x7f9ae0, 0.42);
    r.glow(Glow.Disc, MORN[0], MORN[1], 120, 90, 0, c, 0.15 * k, 0, 1, 1);
    // fluff, going round and round where the draught comes in
    for (let i = 0; i < 14; i++) {
      const q = i * 5.77, u = (t * (0.03 + (i % 3) * 0.006) + q) % 1, x = lerp(-240, 130, (q * 2.31) % 1) + u * 60, y = lerp(-20, 230, (q * 1.37) % 1) + Math.sin(t * 0.5 + q) * 11 - u * 26;
      if (x > AJAR.r + 30 + (y - HZ) * 1.6 || x < AJAR.l + (y - HZ) * 0.9) continue;
      r.glow(Glow.Disc, x, y, 2, 2, 0, c, 0.55 * Math.sin(u * Math.PI), 0, 1, 1.2);
    }
  },
  recipes: {
    // The door, swung in, and what it is hung on. It is never locked: you never know who might be coming
    'keep.kitchen/door': (e) => {
      const y0 = HZ + 4, foot = (x: number): number => y0 + (AJAR.l - x) * 0.78, wood: Rgb = 0x54707a;
      // the edge of the frame on the far side, with the morning on it
      const jamb = S.pts(AJAR.r, TOP, AJAR.r + 7, TOP, AJAR.r + 7, HZ + 2, AJAR.r, HZ - 3);
      e.fabric(jamb, { color: 0xf0d6ac, weave: Weave.Felt, puff: 1.6, lift: 0.8, shadow: 0.4 });
      e.satin(jamb, (_x, y, q) => mix(0xffeec4, 0xc79a86, clamp01((-y - 40) / 330 + (q - 0.5) * 0.12)), 1.571, { w: 2.2, len: 44, shadow: 0, gloss: 0.8 });
      for (const [x, w, d] of [[AJAR.r + 7, 13, 0], [AJAR.r + 20, 5, -0.07], [AJAR.r + 25, 9, 0.03]] as const) { const p = S.rect(x, TOP, w, HZ + 3 - TOP); e.fabric(p, { color: shade(0xb9b6ae, d), weave: Weave.Felt, puff: w * 0.4, lift: 1, shadow: 0.8, gloss: 0.5 }); }
      e.satin(S.rect(AJAR.r + 9, -330, 9, HZ + 328), (_x, _y, q) => shade(0xc6c1b4, (q - 0.5) * 0.05), 1.571, { w: 2.4, len: 60, shadow: 0, gloss: 0.6 });
      // five boards, coming towards you
      const at = [AJAR.l, -276, -294, -316, -343, -376];
      for (let i = 0; i < 5; i++) {
        const x1 = at[i]!, x0 = at[i + 1]!, p = S.pts(x0, TOP, x1, TOP, x1, foot(x1), x0, foot(x0)), c = shade(wood, -0.03 - i * 0.012);
        e.fabric(p, { color: c, weave: Weave.Felt, puff: 3.4, lift: 0.9, shadow: 0.6 });
        e.satin(S.pts(x0 + 1.4, -330, x1 - 1.4, -330, x1 - 1.4, foot(x1) - 1, x0 + 1.4, foot(x0) - 1), (_x, y, q) => mix(shade(c, (q - 0.5) * 0.07), 0xd8a778, clamp01((y + 130) / 380) ** 1.6 * 0.42 * (1 - i * 0.14)), 1.571, { w: 2.5, len: 52, shadow: 0.05, gloss: 0.5 });
      }
      // a ledge across it, and the nails that go through
      const ledge = S.pts(-376, -120, AJAR.l - 2, -108, AJAR.l - 2, -90, -376, -94);
      e.fabric(ledge, { color: shade(wood, -0.02), weave: Weave.Felt, puff: 3, lift: 1, shadow: 1 });
      e.satin(ledge, (_x, _y, q) => shade(wood, -0.02 + (q - 0.5) * 0.06), 0.03, { w: 2.4, len: 40, shadow: 0.05, gloss: 0.5 });
      for (const x of [-269, -285, -305, -330]) for (const y of [-104, -96]) e.knot(x, y - (x + 262) * 0.04, 1.4, 0x33404c, { shadow: 0.2, gloss: 0.9 });
      // the edge that shuts
      e.satinPath(S.pts(AJAR.l + 1, -330, AJAR.l + 1, y0), 3.2, (_x, y, q) => mix(0xffe0a6, 0xb98f78, clamp01((-y - 20) / 300 + (q - 0.5) * 0.2)), { w: 1.9, slant: 1.3, shadow: 0.4, gloss: 0.8 });
    },
    // One pint
    'keep.kitchen/pint': (e) => {
      const h = [[0, 11], [-3, 12.4], [-30, 12.4], [-38, 10], [-45, 6.2], [-52, 5.8], [-54, 7.2], [-58, 7.2]] as const, l: S.Shape = [], q: S.Shape = [];
      for (const [y, w] of h) { l.push(-w, y); q.unshift(w, y); }
      e.fabric([...l, ...q], { color: 0xf3ead6, weave: Weave.Silk, puff: 8, lift: 1, shadow: 1, gloss: 1 });
      // (The light is behind it: it is the edges that burn. The cream comes to there, and the rest is glass.)
      e.satin([...l, ...q], (x, y, k) => { const u = Math.abs(x + 1) / (y < -36 ? 6 : 12); return mix(mix(y > -41 ? (y < -32 ? 0xd9c9a4 : 0x9a9fb6) : 0x7f93a6, 0xb9b8c6, clamp01(0.3 - x / 30 + (k - 0.5) * 0.3)), 0xfff2d2, clamp01((u - 0.52) * 2.4)); }, 1.571, { w: 1.7, len: 22, gloss: 1, shadow: 0.1 });
      e.back(S.curve(S.pts(-9.6, -41, 0, -39.4, 9.4, -41)), 0xf6e8c8, { w: 1.5, len: 5, shadow: 0 });
      e.line(-6.4, -7, -6.8, -28, 0xfffaf0, { w: 1.8, gloss: 1, shadow: 0 });
      // foil, and somebody has been at it
      e.satin(S.ellipse(0, -59, 8, 3.4, 0, 20), (x, _y, k) => mix(0xf0f3f5, 0x9aa6b6, clamp01(0.5 + x / 18 + (k - 0.5) * 0.3)), 0, { w: 1.7, gloss: 1, shadow: 0.6 });
      e.satin(S.ellipse(-1.5, -59.6, 3, 1.3, 0, 12), 0xfff6e2, 0, { w: 1.4, shadow: 0 });
    },
    'keep.kitchen/bird': (e) => {
      const b = S.blob(S.pts(-11, -8, -8, -16, 1, -17, 10, -10, 19, -5, 9, 0, -3, 2, -10, -2), 6);
      for (const x of [-3, 3]) e.line(x, 0, x - 1, 6, 0x5a4338, { w: 1.4, shadow: 0.4 });
      e.fabric(b, { color: 0x8a5f42, weave: Weave.Felt, puff: 7, lift: 1, shadow: 0.7 });
      pelt(e, b, (x, y, q) => shade(mix(0xe9c79c, 0x7d5238, clamp01((x + 8) / 14 + (-y - 4) / 26)), (q - 0.5) * 0.1), () => 0.42, { w: 2, len: 6, lie: 0.42 });
      e.satin(S.leaf(8, -8, 20, 5, 0.34, 0.4), 0x5b3d2c, 0.34, { w: 1.8, len: 9, shadow: 0.5 });
    },
    'keep.kitchen/beak': (e) => {
      const h = S.ellipse(0, 0, 7, 6.4, 0, 20);
      e.satin(S.pts(-6, -1.6, -13, 1, -6, 2.4), 0x6b5a50, 0, { w: 1.5, shadow: 0.4 });
      e.fabric(h, { color: 0x8a5f42, weave: Weave.Felt, puff: 6, lift: 1, shadow: 0.5 });
      pelt(e, h, (x, y, q) => shade(mix(0xc9946a, 0x7a4f36, clamp01((x + 5) / 12 - y / 20)), (q - 0.5) * 0.1), () => 0.3, { w: 1.8, len: 5, lie: 0.3 });
      e.knot(-2.6, -1.2, 1.2, 0x1d1620, { shadow: 0, gloss: 1 });
    },
    // The table goes on up. She has never been up there except by invitation
    'keep.kitchen/leg': (e) => {
      const c: Rgb = 0x6d4532, t = rounded(c, 1.2), turnd: readonly (readonly [number, number])[] = [[0, 15], [-10, 19], [-26, 19], [-34, 12], [-40, 17], [-48, 11], [-120, 17], [-190, 13], [-206, 21], [-216, 15], [-226, 24], [-640, 24]], l: S.Shape = [], r: S.Shape = [];
      for (const [y, w] of turnd) { l.push(-w, y); r.unshift(w, y); }
      const s = [...l, ...r], half = (y: number): number => { for (let i = 1; i < turnd.length; i++) if (y >= turnd[i]![0]) return lerp(turnd[i]![1], turnd[i - 1]![1], (y - turnd[i]![0]) / (turnd[i - 1]![0] - turnd[i]![0])); return 24; };
      e.fabric(s, { color: c, weave: Weave.Felt, puff: 16, lift: 1, shadow: 1 });
      e.satin(s, (x, y, q) => shade(mix(t(clamp01(0.5 + x / (2.1 * half(y)))), 0xffc886, clamp01(-0.42 - x / half(y)) * 1.1 * clamp01((y + 330) / 260)), (q - 0.5) * 0.05), 1.571, { w: 2.9, len: 46, gloss: 0.8, shadow: 0.1 });
    },
    // the edge of the cloth, with a crochet border that took somebody a winter
    'keep.kitchen/hem': (e) => {
      const B = 380;
      for (let i = 0; i < 9; i++) {
        const x = -B + i * 84.5, d = Math.sin(i * 1.9) * 7;
        e.fabric(S.pts(x, -420, x + 86, -420, x + 86, 26 + d, x + 43, 34 + d * 0.4, x, 26 + d), { color: shade(0xcfd6d8, Math.sin(i * 2.4) * 0.03), weave: Weave.Linen, puff: 26, lift: 0.9, shadow: 0.6, print: Print.Gingham, color2: 0x7f9cc4, scale: 30, pitch: 3 });
      }
      for (let i = 0; i < 26; i++) { const x = -B + 15 + i * 29.4, y = 34 + Math.sin(((x + B) / 84.5) * 1.9) * 5; e.satin(S.ellipse(x, y, 13, 11, 0, 18), (_x, _y, q) => shade(0xe9e6da, (q - 0.5) * 0.06), 1.57, { w: 3.4, shadow: 0.7 }); }
    },
  },
};

/** What all four share. */
export const GROUND_RECIPES: Record<string, Recipe> = {
  'keep.ground/veil': (e) => void e.fabric(S.rect(0, 0, 1000, 1000), { color: 0xffffff, weave: Weave.Felt, puff: 0, shadow: 0 }),
  'keep.ground/haze': (e) => void e.fabric(S.ellipse(0, 0, 14, 14, 0, 30), { color: 0xffffff, weave: Weave.Felt, puff: 0, shadow: 0 }),
};
export const GROUND_SCALE: Record<string, number> = { 'keep.ground/veil': 0.05 };

export const GROUNDS: Record<string, GroundArt> = { garden: GARDEN, harbour: HARBOUR, theatre: THEATRE, kitchen: KITCHEN };
