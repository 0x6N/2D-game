// Where he has put up tonight. The stall is always the same one; the dark round it is not.
// Each ground is a landscape quilt: strips of cloth for the distance, and needlework where there is light to see it by.
import { type Emb, type FabricOpts, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { clamp01, lerp } from '../../core/math.ts';
import { hash1 } from '../../core/rng.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import { DEFAULT_MOOD, type Mood } from '../../gfx/renderer.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import { foliage } from '../motifs/kit.ts';

/** All of it: far enough out for the widest screen and the tallest telephone. */
export const GROUND_RECT = [-520, -430, 1500, 1500] as const;
const X0 = -520, X1 = 980, Y1 = 1070;

export interface Ground {
  mood: Mood;
  floor: Recipe;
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

// ------------------------------------------------------------------ the garden, about eleven

/** How far a place on the ground is from the pool of light under the lamp, 0 in the middle of it. */
const dark = (x: number, y: number, cx = -90, cy = 250, rx = 420, ry = 190): number => Math.hypot((x - cx) / rx, (y - cy) / ry);

const garden: Recipe = (e) => {
  e.fabric(S.rect(X0, -430, 1500, 700), { color: 0x181d3b, weave: Weave.Linen, puff: 0, shadow: 0, pitch: 2.2 });
  const sky: [number, Rgb, Weave][] = [[-318, 0x1e264c, Weave.Linen], [-226, 0x263059, Weave.Felt], [-142, 0x303b68, Weave.Linen], [-66, 0x3f4974, Weave.Felt]];
  sky.forEach(([y, c, w], i) => {
    const top = strip(e, y, 260, { color: c, weave: w }, 10, 420, i + 3);
    e.run(lower(top, 13), shade(c, 0.09), { w: 1.7, len: 6.4, gap: 5, shadow: 0.2, gloss: 0.3 });
  });
  // the moon is a button off something good
  const mx = -262, my = -214;
  for (const [r, a] of [[48, 0.2], [62, 0.14], [79, 0.08]] as const) e.run(S.ellipse(mx, my, r, r, 0, 60), shade(0x3a4778, a), { w: 2, len: 7, gap: 7, closed: true, shadow: 0, gloss: 0.4 });
  e.button(mx, my, 35, 0xe6dcc2, 4, 0.5, 0xb8a98c, { shadow: 0.7, gloss: 0.5 });
  for (let i = 0; i < 34; i++) {
    const x = lerp(X0, X1, e.rnd()), y = -420 + e.rnd() * 330;
    if (Math.hypot(x - mx, y - my) > 96) e.knot(x, y, 1.3 + e.rnd() * 1.5, 0xd9cda8, { shadow: 0, gloss: 0.3 });
  }
  // hedges, one behind the other
  const hedge = (y: number, c: Rgb, bump: number, seed: number): void => {
    const p: S.Shape = [], n = 58;
    for (let i = 0; i <= n; i++) { const x = lerp(X0, X1, i / n); p.push(x, y - Math.abs(Math.sin(i * 1.13 + seed)) * bump - hash1(i * 7 + seed) * bump * 0.5); }
    e.fabric([...S.curve(p, 2), X1, 160, X0, 160], { color: c, weave: Weave.Felt, puff: 20, lift: 0.6, shadow: 0.8, pitch: 2 });
  };
  hedge(4, 0x24384a, 26, 3);
  hedge(36, 0x25443f, 24, 11);
  // the lawn, mown this morning, in stripes that all go to the same place
  const HY = 66, vx = 120, G1: Rgb = 0x506b42, G2: Rgb = 0x445f3d;
  e.fabric(S.rect(X0, HY, 1500, 1010), { color: G1, weave: Weave.Linen, puff: 10, lift: 0.4, shadow: 0.8, pitch: 2.4 });
  for (let k = -9; k < 9; k++) {
    const a = k * 168, b = a + 84, at = (u: number, y: number): number => vx + (u * (y - (HY - 90))) / 300;
    e.fabric(S.pts(at(a, HY + 4), HY + 4, at(b, HY + 4), HY + 4, at(b, Y1), Y1, at(a, Y1), Y1), { color: G2, weave: Weave.Linen, puff: 5, lift: 0.3, shadow: 0, pitch: 2.4 });
  }
  const blade = ramp([[0, 0x9fae5e], [0.45, 0x6f8b4c], [1, 0x3d5a3c]]);
  // grass: a stitch or two at a time, finer the further off
  for (let y = HY + 4; y < 420; ) {
    const near = (y - HY) / 200, h = 6 + near * 13, gap = 5 + near * 8.5;
    for (let x = X0 - 6; x < X1; x += gap * (0.6 + e.rnd() * 0.9)) {
      if (x > 330 && e.rnd() < 0.45) continue;
      const d = dark(x, y), c = shade(blade(clamp01(d * 0.8 + (e.rnd() - 0.5) * 0.3)), (e.rnd() - 0.5) * 0.05), l = h * (0.6 + e.rnd() * 0.8), a = -Math.PI / 2 + (e.rnd() - 0.5) * 1.1;
      e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, c, { w: 1.7 + near * 0.9, shadow: 0.35, gloss: 0.5 });
    }
    y += 5.5 + near * 9;
  }
  for (let i = 0; i < 160; i++) {
    const x = lerp(X0, X1, e.rnd()), y = 430 + e.rnd() * 620, a = -1.57 + (e.rnd() - 0.5) * 1.2, l = 18 + e.rnd() * 14;
    e.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, shade(0x4d6a44, (e.rnd() - 0.5) * 0.1), { w: 2.6, shadow: 0.3 });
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
  glove(302, 104, 300, 1.2, -16, 0x8a6a93);
  leafy(300, 112, 6, 74, 0x3a5b48);
  glove(520, 118, 420, 1.5, 30, 0x8f6c95);
  leafy(520, 126, 7, 96, 0x35543f);
  leafy(720, 116, 6, 80, 0x35543f);
  glove(860, 122, 360, 1.4, -22, 0x86668e);
  // and one ox-eye daisy that has come to see what the light is
  const px = -314, py = -34, stalk = S.curve(S.pts(-352, 160, -362, 66, -350, 0, px - 6, py), 10);
  e.stem(stalk, (_x, y) => mix(0x6f8a55, 0x3f5b48, clamp01((y + 20) / 190)), { w: 5, shadow: 0.7 });
  for (const ring of [1, 0]) for (let i = 0; i < 15; i++) {
    const a = (i + ring * 0.5) * (6.283 / 15) + 0.2, l = (ring ? 45 : 41) * (0.93 + hash1(i * 5 + ring) * 0.14), q = S.xf(S.leaf(7, 0, l, 12.6, 0, 0.66), { rot: a }).map((v, k) => (k & 1 ? py + v * 0.84 : px + v)), lit = clamp01(0.5 + 0.6 * Math.cos(a - 0.1));
    e.satin(q, (_x, _y, r) => shade(mix(ring ? 0x595a74 : 0x74728a, ring ? 0xc9b48e : 0xf0dcae, lit), (r - 0.5) * 0.05), Math.atan2(Math.sin(a) * 0.84, Math.cos(a)), { w: 2.3, len: 30, shadow: 0.35, gloss: 0.5 });
  }
  e.fabric(S.ellipse(px, py, 12.6, 11), { color: 0xa8752f, weave: Weave.Felt, puff: 9, lift: 1, shadow: 0.9 });
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 10.6; e.knot(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.87, 1.8, shade(mix(0x8a6a3a, 0xe2ab4a, clamp01(0.5 + Math.cos(a) * r / 14)), (e.rnd() - 0.6) * 0.1), { shadow: 0.2 }); }
  leafy(-356, 166, 5, 62, 0x456847);
  // small daisies, shut for the night
  for (const [x, y] of [[-150, 232], [-292, 286], [236, 262], [296, 236], [180, 292], [-86, 300], [40, 330], [-210, 352], [410, 300]] as const) {
    e.stem(S.curve(S.pts(x, y, x + 2, y - 9, x + 1, y - 17)), 0x6f8b4c, { w: 2.2, shadow: 0.4 });
    for (const k of [-0.5, 0, 0.5]) e.satin(S.leaf(x + 1, y - 15, 13, 5.4, -Math.PI / 2 + k, 0.6), k ? 0xe7cfc4 : 0xf6ecd4, 1.5, { w: 1.7, shadow: 0.4 });
  }
};

const NIGHT: Mood = { ...DEFAULT_MOOD, ambient: 0x8490c4, ambientK: 0.4, key: 0xa9b4dc, keyK: 0.34, keyDir: [-0.62, -0.55, 0.45], void0: 0x0b0e1c, void1: 0x171d36, vignette: 0.5, bloom: 0.42, sat: 1.08, contrast: 1.06 };

export const GROUNDS: Record<BiomeId, Ground> = {
  garden: { mood: NIGHT, floor: garden },
  harbour: { mood: NIGHT, floor: garden },
  theatre: { mood: NIGHT, floor: garden },
  kitchen: { mood: NIGHT, floor: garden },
};
