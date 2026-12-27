// The four places a keepsake may be left in, each at an hour of its own: by the garden gate as the sun goes; the end of the pier at moonrise; behind the
// flats, with somebody else's light coming in from the stage; the kitchen floor, with the window lying across it. They are kept quiet: the thing that
// is standing there is the picture. In all of them the light is low and behind, on the left, and the shadows come towards you; and in all of them it moves,
// because that is what an hour going by looks like.
import { type Mood, type Renderer, DEFAULT_MOOD, Glow } from '../../gfx/renderer.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import type { Batch, DrawOpts } from '../../gfx/batch.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { clamp01, lerp, smoothstep } from '../../core/math.ts';
import { Rng } from '../../core/rng.ts';
import { type Emb, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { band, edge, ink, pelt, rounded, tube } from '../motifs/kit.ts';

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
  /** Things that move: behind everybody, and then in front of everybody. */
  under: (v: GroundView) => void;
  over: (v: GroundView) => void;
  lamps: (v: GroundView) => void;
}

const DARK: DrawOpts = { r: 0.05, g: 0.04, b: 0.1, a: 1 };
/** Darkness lying on the ground from (x,y) downwards, w wide (to the left if that is less than nothing), its near edge leaning over by `k` for every unit down. */
const veil = (v: GroundView, x: number, y: number, w: number, h: number, k: number, a: number): void => {
  DARK.a = a;
  v.b.put(v.b.atlas.get('ground/veil'), x, y, w / 1000, 0, k * (h / 1000), h / 1000, DARK, 1, 0);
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

const SUNLIT: DrawOpts = { glow: 0.3 }, NEAR: DrawOpts = { r: 0.34, g: 0.36, b: 0.5 };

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
  under: (v) => {
    const { b, hour } = v, sx = SUN[0] + hour * 62, sy = SUN[1] + hour * 27, vy = 11 + hour * 4, y = HZ + 2;
    // The light comes through the gateway, and nowhere else: three hems to it, because it has come a long way.
    for (const [o, a] of [[-7, 0.17], [0, 0.17], [7, 0.17]] as const) {
      veil(v, GATE.r + o * 0.2, y, 1700, 1000, (GATE.r + o - sx) / (y - vy), a);
      veil(v, GATE.l + o * 0.2, y, -1700, 1000, (GATE.l + o - sx) / (y - vy), a);
    }
    b.draw('ground/sun', sx, sy, SUNLIT);
    b.draw('ground/gate', 0, 0);
  },
  over: (v) => {
    const s = v.b.atlas.get('ground/near'), k = Math.sin(v.t * 0.7) * 0.03 * v.sway, k2 = Math.sin(v.t * 0.6 + 2) * 0.03 * v.sway;
    v.b.put(s, -322, 292, 1.05, 0, k, 1.05, NEAR, 0, 2.6);
    v.b.put(s, 330, 306, -0.9, 0, k2 - 0.1, 0.9, NEAR, 0, 2.6);
  },
  lamps: (v) => {
    const { r, hour, t } = v, sx = SUN[0] + hour * 62, sy = SUN[1] + hour * 27, k = clamp01(1 - hour * 0.75);
    r.light(sx, 30, 66, 640, 0xffb268, 1.5 * k);
    r.light(30, -70, 210, 430, 0xffdcae, 0.62 * (0.6 + 0.4 * k));
    r.light(360, -90, 70, 460, 0x8f8ad8, 0.42);
    r.glow(Glow.Disc, sx, sy, 140, 110, 0, 0xffab5e, 0.26 * k, 0, 1, 1);
    r.glow(Glow.Disc, 176, -56, 30, 27, 0, 0xffc270, 0.4 + Math.sin(t * 1.3) * 0.02, 0, 1, 1);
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
    const vx = SUN[0], vy = -26, far = 2600;
    e.fabric(S.rect(W0, HZ - 2, W1 - W0, FOOT - HZ + 2), { color: 0x465c44, weave: Weave.Felt, puff: 0, shadow: 0, pitch: 2.4 });
    for (let i = -11; i <= 13; i++) {
      const a = (x: number): number => vx + (x - vx) * ((HZ - vy) / 200), x0 = vx + i * 92 + 20, x1 = x0 + 46, k = far / (200 - 0), at = (x: number, y: number): [number, number] => [vx + (x - vx) * ((y - vy) / 200), y];
      void a; void k;
      e.fabric([...at(x0, HZ), ...at(x1, HZ), ...at(x1, FOOT), ...at(x0, FOOT)], { color: 0x536a4b, weave: Weave.Felt, puff: 0, shadow: 0, pitch: 2.4 });
    }
    // the hem of the hedge in deep shade, and the hedge
    e.fabric([...wavy(W0, W1, HZ + 12, 3, 40, 8), W1 + 40, HZ - 8, W0, HZ - 8], { color: 0x2b3d38, weave: Weave.Felt, puff: 5, lift: 0.3, shadow: 0, pitch: 2.4 });
    e.fabric(hedgeShape(W0, -350), { color: 0x22322f, weave: Weave.Felt, puff: 16, lift: 0.7, shadow: 0.5, pitch: 3 });
    e.fabric(hedgeShape(700, W1), { color: 0x22322f, weave: Weave.Felt, puff: 16, lift: 0.7, shadow: 0.5, pitch: 3 });
    leafy(e, GATE.r + 4, 712);
    // grass: longer and fewer the nearer it comes
    for (let i = 0; i < 2100; i++) {
      const v = r.next() ** 0.72, y = lerp(HZ + 6, 330, v), x = r.range(-350, 730), d = (y - vy) / 200, l = lerp(3, 13, v) * r.range(0.6, 1.3), a = -1.57 + r.spread(0.5), lit = clamp01(1 - Math.abs(x - (vx + (y - vy) * 0.75)) / (60 + 210 * d));
      e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, shade(mix(0x4f6849, 0x8c8d55, lit * 0.55), r.spread(0.045)), { w: lerp(1.3, 2.7, v), shadow: 0.25, gloss: 0.25 });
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
  coarse: { 'ground/near': 0.6 },
  recipes: {
    // Everything the sun has to go down behind.
    'ground/gate': (e) => {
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
    'ground/sun': (e) => {
      const R = 34, s = S.ellipse(0, 0, R, R, 0, 48), c = ramp([[0, 0xfff0c4], [0.5, 0xffd593], [1, 0xf7a668]]);
      e.fabric(s, { color: 0xffd593, weave: Weave.Silk, puff: 6, lift: 0.4, shadow: 0 });
      e.satin(s, (_x, y, r) => c(clamp01((y + R) / (2 * R) + (r - 0.5) * 0.12)), 0, { w: 2.7, len: 34, gloss: 0.9, shadow: 0 });
      e.stem(S.ellipse(0, 0, R, R, 0, 40), 0xffc27c, { w: 2.2, closed: true, shadow: 0 });
    },
    // Long grass and a foxglove, much too near to be looked at.
    'ground/near': (e) => {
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
  for (let h = 8.4; p[p.length - 1]! < FOOT; h *= 1.145) p.push(p[p.length - 1]! + h);
  return p;
})();
const GLINT: DrawOpts = { glow: 0.7, a: 1 }, GULL: DrawOpts = {};

const HARBOUR: GroundArt = {
  rect: [W0, TOP, W1 - W0, FOOT - TOP], ppu: 1.45,
  mood: {
    ...DEFAULT_MOOD, ambient: 0x7f94c4, ambientK: 0.46, key: 0xffd9a4, keyK: 0.52, keyDir: [-0.74, -0.34, 0.56], void0: 0x0a1220, void1: 0x14263a,
    lift: [0.002, 0.002, 0.012], gain: [1.03, 1.01, 0.97], sat: 1.06, contrast: 1.05, vignette: 0.5, bloom: 0.42,
  },
  late: { ambient: 0x7286c0, ambientK: 0.42, key: 0xe6e0d0, keyK: 0.46, gain: [0.98, 1, 1.03] },
  early: { ambient: 0x8f94b8, ambientK: 0.5, key: 0xffc27e, keyK: 0.62, gain: [1.08, 1, 0.92] },
  coarse: { 'ground/near': 0.6, 'ground/moon': 1 },
  sun: (h) => [MOON[0] + h * 96, SEA + 10],
  long: 0.46,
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
      // Three to a row, butted anyhow.
      let x = W0 - r.next() * 300;
      while (x < W1) {
        const l = lerp(300, 620, near) * r.range(0.8, 1.25), k = shade(c, r.spread(0.03));
        e.fabric(S.rect(x + 1, y0 + h * 0.05, l - 2, h * 0.9, Math.min(3, h * 0.2)), { color: k, weave: Weave.Corduroy, angle: 0, puff: h * 0.2, lift: 0.7, shadow: 0.5, pitch: lerp(1.6, 4.2, near) });
        for (const q of [x + h * 0.6, x + l - h * 0.6]) if (q > -340 && q < 730) for (const o of [0.3, 0.7]) e.knot(q, y0 + h * o, Math.max(0.8, h * 0.062), 0x3a3a44, { shadow: 0.3, gloss: 0.6 });
        x += l;
      }
      if (y0 < 330) for (let j = 0; j < 26; j++) { const gx = r.range(-345, 735), l = lerp(12, 50, near) * r.range(0.5, 1.4), gy = y0 + h * r.range(0.18, 0.84); e.line(gx, gy, gx + l, gy + r.spread(0.6), shade(c, r.next() < 0.6 ? -0.07 : 0.06), { w: lerp(1, 1.9, near), shadow: 0, gloss: 0.3 }); }
    }
    // the last timber of all, and what is bolted to it
    const k = S.rect(W0, HZ - 3, W1 - W0, 15, 3);
    e.fabric(k, { color: 0x5b534f, weave: Weave.Corduroy, angle: 0, puff: 6, lift: 0.9, shadow: 1, pitch: 2.4 });
    e.fill(S.rect(-360, HZ - 2, 1100, 12), (_x, y, q) => mix(0x96836b, 0x4b454a, clamp01((y - HZ + 2) / 12 + (q - 0.5) * 0.4)), 0, { w: 2.4, len: 46, shadow: 0.1, gloss: 0.4 });
    for (let x = -330; x < 720; x += 88) { e.knot(x, HZ + 4, 3.1, 0x2f3340, { gloss: 0.9 }); }
  },
  under: (v) => {
    const { b, hour, t } = v, [mx, my] = moonAt(hour);
    b.draw('ground/moon', mx, my, SUNLIT);
    b.draw('ground/cloud', -150 + Math.sin(t * 0.05) * 14, -86);
    // The moon comes over the water to you, wherever you are standing.
    for (let i = 0; i < 34; i++) {
      const u = (i + 0.5) / 34, y = lerp(SEA + 3, HZ - 5, u ** 1.2), w = lerp(10, 42, u), q = Math.sin(i * 12.9) * 43758.5, f = q - Math.floor(q), x = mx + (f - 0.5) * 2 * w + Math.sin(t * 0.9 + i) * 3;
      GLINT.a = clamp01(0.55 + 0.6 * Math.sin(t * (1.3 + f) + i * 2.1));
      const k = lerp(0.4, 1.15, u) * (0.7 + f * 0.6);
      if (GLINT.a > 0.04) b.put(b.atlas.get('ground/glint'), x, y, k, 0, 0, lerp(0.7, 1.1, u), GLINT, 0, 0);
    }
    for (let j = 0; j < 3; j++) b.draw('ground/wave', 190 + Math.sin(t * (0.42 + j * 0.1) + j * 2) * 9 - 8 * j, SEA + 20 + j * 21 + Math.sin(t * 0.8 + j * 1.7) * 1.3, { sx: 0.8 + j * 0.16 });
    b.draw('ground/pile', -268, HZ + 6);
    b.draw('ground/bollard', 298, HZ + 9);
    // A gull, asleep. It has one eye on you.
    GULL.sy = 1 + Math.sin(t * 1.4) * 0.012;
    b.draw('ground/gull', 299, HZ - 22, GULL);
  },
  over: (v) => {
    const s = v.b.atlas.get('ground/near');
    v.b.put(s, -330, 300, 1, 0, 0, 1, NEAR, 0, 2.4);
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
    'ground/moon': (e) => {
      const R = 37, s = S.ellipse(0, 0, R, R, 0, 52), c = ramp([[0, 0xfff1cb], [0.5, 0xfbdc9d], [1, 0xecb877]]);
      e.fabric(s, { color: 0xf6d598, weave: Weave.Silk, puff: 7, lift: 0.5, shadow: 0 });
      e.satin(s, (x, y, r) => shade(c(clamp01((y + R * 0.7) / (1.9 * R) + (r - 0.5) * 0.1)), -0.045 * Math.max(0, 1 - Math.hypot(x - 10, y + 6) / 15) - 0.04 * Math.max(0, 1 - Math.hypot(x + 14, y - 12) / 11) - 0.035 * Math.max(0, 1 - Math.hypot(x - 12, y - 18) / 9)), -0.12, { w: 2.5, len: 30, gloss: 0.8, shadow: 0 });
      e.stem(S.ellipse(0, 0, R, R, 0, 44), 0xf6d7a0, { w: 2, closed: true, shadow: 0 });
    },
    'ground/cloud': (e) => {
      for (const [x, y, l, h] of [[0, 0, 190, 13], [64, 13, 120, 8], [-86, 8, 90, 7]] as const) {
        const s = S.blob(S.pts(x - l / 2, y, x - l * 0.2, y - h * 0.7, x + l * 0.16, y - h * 0.5, x + l / 2, y + 1, x + l * 0.12, y + h * 0.4, x - l * 0.26, y + h * 0.36), 6);
        e.satin(s, (px, py, r) => mix(0x33465a, 0xe2bd8c, clamp01(0.5 - (py - y) / h - Math.abs(px + 60) / 150 + (r - 0.5) * 0.3)), 0.02, { w: 2.5, len: 32, gloss: 0.6, shadow: 0.2 });
      }
    },
    'ground/glint': (e) => void e.line(-9, 0, 9, 0, 0xffe2a4, { w: 2.5, shadow: 0, gloss: 1 }),
    'ground/wave': (e) => {
      for (const [x0, x1, o] of [[-560, -300, 0], [-282, -20, 1], [6, 250, 2], [280, 560, 3]] as const) {
        const p: S.Shape = [];
        for (let x = x0; x <= x1; x += 4) p.push(x, -Math.abs(Math.sin(x * 0.075 + o)) * 3.4);
        e.stem(p, (_x, _y, r) => shade(0x6d97a0, (r - 0.5) * 0.08), { w: 1.9, len: 8, shadow: 0.2, gloss: 0.8 });
      }
    },
    // two piles roped together, older than the pier
    'ground/pile': (e) => {
      for (const [x, w, h] of [[-9, 21, 78], [13, 19, 62]] as const) {
        const s = S.pts(x - w / 2, 4, x - w / 2 + 1, -h, x + w / 2 - 1, -h + 2, x + w / 2, 4), c: Rgb = 0x6c5a52;
        e.fabric(s, { color: shade(c, -0.1), weave: Weave.Corduroy, angle: Math.PI / 2, puff: 8, lift: 1, shadow: 1, pitch: 2 });
        tube(e, s, (u) => mix(rounded(c, 1.1)(u), 0xf1c890, clamp01(0.55 - u * 2.2)), { w: 2.7, len: 32, shadow: 0.1, across: (px) => (px - x) / w + 0.5 });
        e.satin(S.ellipse(x, -h, w / 2 - 0.6, 4, 0, 20), (px, _y, r) => shade(0xa08a72, -(px - x) * 0.012 + (r - 0.5) * 0.06), 0, { w: 1.9, shadow: 0.2 });
      }
      for (let i = 0; i < 4; i++) { const y = -34 + i * 6.2, p = S.curve(S.pts(-21, y - 1, -8, y + 3.4, 6, y + 4, 23, y)); e.back(p.map((q, k) => q + (k & 1 ? 1.8 : 0)), 0x3a302e, { w: 4, len: 9, shadow: 0 }); e.stem(p, (_x, _y, r) => shade(0xbfa27a, (r - 0.5) * 0.09), { w: 4.4, len: 10, shadow: 0.5 }); }
      e.stem(S.curve(S.pts(21, -16, 30, -4, 26, 4, 42, 7, 52, 3)), 0xb0946d, { w: 4, len: 9, shadow: 0.8 });
    },
    'ground/bollard': (e) => {
      const iron = (u: number): Rgb => mix(rounded(0x4a4c5c, 1.1)(u), 0xe0bb88, clamp01(0.5 - u * 2));
      tube(e, S.pts(-15, 2, -11, -4, -8, -20, 8, -20, 11, -4, 15, 2), iron, { w: 2.2, shadow: 1, across: (x) => x / 28 + 0.5 });
      e.fabric(S.ellipse(0, -24, 15, 7.5, 0, 26), { color: 0x4a4c5c, weave: Weave.Leather, puff: 7, lift: 1.1, gloss: 0.8, shadow: 1 });
      e.satin(S.ellipse(0, -25, 14, 6.6, 0, 24), (x, y, r) => iron(clamp01(0.5 + x / 30 + (y + 25) / 30 + (r - 0.5) * 0.1)), 0.05, { w: 2, len: 20, gloss: 0.9, shadow: 0 });
    },
    'ground/gull': (e) => {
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
    'ground/near': (e) => {
      for (let i = 0; i < 5; i++) e.satinPath(S.ellipse(-20 + i * 2, 20 - i * 15, 130 - i * 10, 42 - i * 3, 0, 60), 19, (_x, _y, r) => shade(0x8a7a62, (r - 0.5) * 0.1), { w: 6, closed: true, slant: 0.9, shadow: 0.6 });
    },
  },
};

/** What all four share. */
export const GROUND_RECIPES: Record<string, Recipe> = {
  'ground/veil': (e) => void e.fabric(S.rect(0, 0, 1000, 1000), { color: 0xffffff, weave: Weave.Felt, puff: 0, shadow: 0 }),
};
export const GROUND_SCALE: Record<string, number> = { 'ground/veil': 0.05 };

export const GROUNDS: Record<string, GroundArt> = { garden: GARDEN, harbour: HARBOUR, theatre: GARDEN, kitchen: GARDEN };
void band; void edge; void ink;
