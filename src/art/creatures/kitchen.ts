// The Kitchen's Fray, its furniture, and the frost.
import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { TAU, clamp, clamp01, lerp, smoothstep } from '../../core/math.ts';
import { hash1 } from '../../core/rng.ts';
import type { ArtPack, CreatureArt, HazardArt, PropArt, ShotArt } from './types.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import type { Rig } from '../../view/rigs.ts';
import type { DrawOpts } from '../../gfx/batch.ts';
import type { Enemy } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Hazard } from '../../sim/types.ts';

import { eye } from '../fray.ts';
import { snowdrop } from '../floors_kitchen.ts';
import { BITE, holeOf, hushRadius, maw } from '../../content/enemies/kitchen.ts';
import { pieces } from '../../sim/patterns.ts';

const n = (e: { n: Record<string, number> }, k: string): number => e.n[k] ?? 0;
const wave = (t: number, f: number, p = 0): number => Math.sin(t * f + p);
/** Eyes shut for a tenth of a second, now and then. */
const blink = (t: number, id: number): number => {
  const u = t / 3.3 + id * 0.37, k = Math.floor(u), f = (u - k) * 3.3 - hash1(k * 13 + id) * 2.6;
  return f > 0 && f < 0.12 ? 0.12 : 1;
};

const INK: Rgb = 0x2b2438, BONE: Rgb = 0xd9d0c0, WOOL: Rgb = 0x917d98, ENAMEL: Rgb = 0x625b78, CHINA: Rgb = 0xe6e0d2, BLUE: Rgb = 0x5779a8;

// ------------------------------------------------------------------ Cross Words

interface Glyph {
  w: number;
  s: { p: S.Shape; closed?: boolean }[];
}
/** A plain sampler alphabet, as much of it as is needed. Baseline at 0, eighteen high. */
const GLYPH: Record<string, Glyph> = {
  W: { w: 21, s: [{ p: S.pts(-8.4, -17.4, -4.6, -1.4, 0, -12.4, 4.6, -1.4, 8.4, -17.4) }] },
  E: { w: 12.4, s: [{ p: S.pts(4.4, -15.8, -3.2, -15.8, -3.2, -2.2, 4.6, -2.2) }, { p: S.pts(-3.2, -9, 3, -9) }] },
  L: { w: 11.6, s: [{ p: S.pts(-2.8, -17.4, -2.8, -2.2, 4.8, -2.2) }] },
  N: { w: 15, s: [{ p: S.pts(-4.6, 0, -4.6, -15, 4.6, -2.6, 4.6, -17.4) }] },
  O: { w: 15.6, s: [{ p: S.ellipse(0, -9, 5.4, 7, 0, 30), closed: true }] },
  S: { w: 13, s: [{ p: S.curve(S.pts(4.4, -14, 0.6, -16.4, -3.8, -13.6, -0.4, -9.4, 4, -5.6, 0.4, -1.8, -4.6, -4)) }] },
  F: { w: 12.4, s: [{ p: S.pts(5, -15.8, -2.8, -15.8, -2.8, 0) }, { p: S.pts(-2.8, -8.6, 3.2, -8.6) }] },
  I: { w: 7.4, s: [{ p: S.pts(0, -11, 0, 0) }] },
};
const SPELL: Record<string, string> = { 'word-well': 'WELL', 'word-no': 'NO', 'word-so': 'SO', 'word-fine': 'FINE' };
/** One alphabet between the four of them, and each its own dye. */
const DYE: Record<string, [number, number, number]> = { 'word-well': [1.02, 0.94, 1.16], 'word-no': [0.8, 0.78, 0.86], 'word-so': [0.88, 1.06, 1.16], 'word-fine': [1.16, 0.9, 1] };
/** Heard out: gilt, like anything else worth having. */
const GILT: [number, number, number] = [1.42, 1.12, 0.5];

const INKS: [Rgb, Rgb] = [0x695e80, 0x322942];
const sewn = (g: Glyph): Recipe => (e) => {
  // A pale raw edge first, so that it can be read on anything.
  for (const q of g.s) e.satinPath(q.p, 9.4, (_x, _y, r) => mix(0xfbf6ff, 0xd8cfe4, r), { w: 1.9, spacing: 1.35, closed: q.closed ?? false, shadow: 0.85, gloss: 0.15, jitter: 0.45 });
  for (const q of g.s) e.satinPath(q.p, 4.9, (_x, y, r) => shade(mix(INKS[0], INKS[1], clamp01((y + 17) / 17)), (r - 0.5) * 0.05), { w: 1.45, closed: q.closed ?? false, shadow: 0.45, gloss: 0.7 });
};

const wordArt = (id: string): CreatureArt => {
  const s = SPELL[id]!, dye = DYE[id]!, recipes: Record<string, Recipe> = {
    'word/eye': (e) => eye(e, 0, 0, 2.5),
    'word/brow': (e) => void e.satinPath(S.pts(-4.6, 0, 4.6, 0), 2, 0x17111f, { w: 1.4, shadow: 0.4 }),
    // Ruled under a word that has been strung where it belongs.
    'word/line': (e) => void e.stem(S.curve(S.pts(-20, 0.4, -7, -0.6, 7, 0.5, 20, -0.3)), 0xe9b44c, { w: 2.2, gloss: 0.9, shadow: 0.7 }),
    'word/stop': (e) => void e.knot(0, 0, 3.1, 0xe9b44c, { gloss: 0.9, shadow: 0.8 }),
  };
  for (const ch of new Set(s)) recipes[`word/${ch}`] = sewn(GLYPH[ch]!);
  const total = [...s].reduce((a, c) => a + GLYPH[c]!.w, 0);
  return {
    id, colors: [INKS[0], INKS[1], 0xd6cede], recipes,
    rig: (g, e, t, w0) => {
      g.flip = 1;
      const a = e.anim, k = e.animT, lx = n(e, 'lx'), ly = n(e, 'ly'), look = Math.cos(e.face) * 0.7, of = n(e, 'of') || s.length;
      // In its right place in the sentence: stands up straight and stops fidgeting.
      const said = e.strung && n(e, 'reads') > 1 ? clamp01((w0.t - n(e, 'since')) * 5) : 0;
      let x = -total / 2;
      const pose = [...s].map((ch, i) => {
        const w = GLYPH[ch]!.w, cx = x + w / 2, ph = t * 10.5 + i * 1.25 + e.id * 1.7, h = hash1(e.id * 7 + i * 3) - 0.5;
        x += w;
        const p = { ch, x: cx, y: 9, rot: 0, sx: 1, sy: 1 };
        if (a === 'breath') {
          // Spelt out, a letter at a time from the first word to the last; then all of them lean back, and shake.
          const q = Math.max(0, k - ((n(e, 'at') + i) / of) * (of > 4 ? 0.56 : 0.28)), u = 1 - Math.exp(-q * 13), pop = Math.sin(clamp01(q * 7) * Math.PI);
          p.x += -lx * 6 * u;
          p.y += -ly * 5 * u + u * 1.5 - pop * 7;
          p.sy = 1 + 0.26 * u + pop * 0.2;
          p.sx = 1 - 0.05 * u;
          p.rot = -lx * 0.2 * u + wave(t, 47, i * 2.1) * 0.04 * u;
        } else if (a === 'said') {
          p.rot = lx * 0.3;
          p.sx = 1 + Math.abs(lx) * 0.12;
          p.sy = 1 + Math.abs(ly) * 0.16;
          p.y += wave(t, 60, i) * 0.8;
        } else if (a === 'after') {
          // All its letters in the wrong places. Picks itself up one at a time.
          const u = Math.exp(-Math.max(0, k - 0.12 - i * 0.09) * 5.5);
          p.rot = h * 2.1 * u;
          p.x += h * 9 * u;
          p.y += (1 + Math.abs(h) * 5) * u - Math.max(0, Math.sin(clamp01((k - 0.1 - i * 0.09) * 4) * Math.PI)) * 5;
        } else if (a === 'held') {
          p.rot = wave(t, 19, i * 1.6) * 0.1 * (1 - said);
          p.y += wave(t, 23, i) * 0.9 * (1 - said) - said * (1.5 + Math.sin(clamp01((w0.t - n(e, 'since')) * 4 - i * 0.25) * Math.PI) * 6);
          p.sy = 1 + said * 0.08;
        } else {
          p.y -= Math.max(0, Math.sin(ph)) * 3.8;
          p.rot = Math.cos(ph) * 0.1;
        }
        return p;
      });
      // Has had its say. Lies there, gilded, for as long as it takes to pick itself up; and stays that way if you get to it in time.
      const heard = n(e, 'heard') ? clamp01((w0.t - n(e, 'at0')) * 5) : 0, tw = heard * (0.5 + 0.5 * wave(t, 9, e.id)), col: DrawOpts = { r: lerp(dye[0], GILT[0], heard), g: lerp(dye[1], GILT[1], heard), b: lerp(dye[2], GILT[2], heard), glow: heard * 0.16 + tw * 0.12 };
      if (said > 0) g.part('word/line', -(total / 2) * (1 - said), 12.5, 0, (said * (total + 4)) / 40, 1, { glow: 0.3 + 0.5 * (1 - said) });
      for (const p of pose) g.part(`word/${p.ch}`, p.x, p.y, p.rot, p.sx, p.sy, col);
      // The end of the sentence.
      if (said > 0 && n(e, 'stop')) g.part('word/stop', total / 2 + 4, 6 - said * 1.5, 0, said * (1 + 0.6 * Math.sin(clamp01((w0.t - n(e, 'since')) * 3.4) * Math.PI)), undefined, { glow: 0.4 });
      const on = (i: number, ex: number, ey: number): [number, number] => {
        const p = pose[i]!, c = Math.cos(p.rot), q = Math.sin(p.rot);
        return [p.x + ex * p.sx * c - ey * p.sy * q + look, p.y + ex * p.sx * q + ey * p.sy * c];
      };
      const b = a === 'after' ? 0.45 : blink(t, e.id), wide = a === 'breath' ? 1.2 : 1;
      const look2 = (i: number, ex: number, ey: number, slant: number, sc = 1): void => {
        const [px, py] = on(i, ex, ey);
        g.part('word/eye', px, py, 0, wide * sc, wide * b * sc);
        g.part('word/brow', px, py - 4.6 * sc, slant * (a === 'after' ? -0.6 : 1), 0.85 * sc, 1);
      };
      if (id === 'word-well') {
        look2(0, -4.7, -15.4, 0.38);
        look2(0, 4.7, -15.4, -0.38);
      } else if (id === 'word-fine') look2(1, 0, -16.4, -0.3, 1.12);
      else look2(1, 0, -9, id === 'word-so' ? 0.32 : -0.3, 1.18);
    },
  };
};

// ------------------------------------------------------------------ Drip

const DROP = S.blob(S.pts(0, -17, 3.6, -9, 10.2, 1, 10.4, 9, 0, 15, -10.4, 9, -10.2, 1, -3.6, -9), 7);
const dripArt: CreatureArt = {
  id: 'drip', colors: [0x9db7d4, 0x5f7ba6, 0xdbe8f5],
  recipes: {
    'drip/body': (e) => {
      e.fabric(DROP, { color: 0x8facce, weave: Weave.Silk, puff: 11, lift: 1.15, gloss: 1, shadow: 0.75, pitch: 1.3, angle: 1.2 });
      const c = ramp([[0, 0xc3d6ea], [0.5, 0x86a3c8], [1, 0x4f6a96]]);
      // Water, in long and short.
      e.paint(S.offset(DROP, -1.6), (x, y, r) => c(clamp01((y + 14) / 30 + (Math.abs(x) / 11) ** 2 * 0.3 + (r - 0.5) * 0.18)), (x, y) => Math.atan2(y + 24, x * 1.6), { w: 1.5, len: 7, gloss: 0.9, shadow: 0.25 });
      e.stem(DROP, 0x465e88, { w: 1.3, closed: true, shadow: 0.4 });
      e.satinPath(S.curve(S.pts(-6.2, 5, -7, 0, -3.4, -7.4)), (t) => 2.6 * Math.sin(0.4 + t * 2.4), 0xf1f8ff, { w: 1.1, gloss: 1, shadow: 0.1 });
      e.knot(-5.4, 8.6, 1.1, 0xf1f8ff);
    },
    'drip/face': (e) => {
      eye(e, -3.7, 0, 1.9);
      eye(e, 3.7, 0, 1.9);
      e.stem(S.curve(S.pts(-2.2, 6, 0, 4.9, 2.2, 6)), 0x1d2438, { w: 1.2, shadow: 0.1 });
    },
    'drip/flat': (e) => {
      const p = S.blob(S.pts(-21, 2, -15, -6, -4, -7, 7, -8, 18, -4, 22, 3, 12, 8, 2, 7, -11, 9), 6);
      e.fabric(p, { color: 0x86a3c8, weave: Weave.Silk, puff: 7, lift: 0.95, gloss: 1, shadow: 0.4, pitch: 1.3 });
      e.stem(p, 0x465e88, { w: 1.2, closed: true, shadow: 0.3 });
      e.back(S.curve(S.pts(-14, -1, -4, -3.4, 8, -3.6)), 0xdbe8f5, { w: 1.2, shadow: 0.1 });
      e.knot(-24.5, -4, 2, 0x86a3c8);
      e.knot(25, 0, 2.4, 0x86a3c8);
    },
    'drip/bead': (e) => void e.bead(0, 0, 2.6, 0x9db7d4),
  },
  rig: (g, e, t) => {
    const a = e.anim, k = e.animT, z = n(e, 'z'), big = 1 + Math.min(0.5, n(e, 'ran') / 850) * (e.strung ? 1 : 0), b = blink(t, e.id);
    if (a === 'flat') {
      // Gathers itself up at the end of the rest.
      const u = smoothstep(0.85, 1.25, k), q = Math.exp(-k * 9);
      if (u < 1) g.part('drip/flat', 0, 4, 0, (1 + q * 0.25) * (1 - u * 0.65), (1 - q * 0.3) * (1 + u * 0.5));
      if (u > 0.05) g.part('drip/body', 0, 2 - u * 4, 0, 1.35 - u * 0.35, u * (1 + Math.sin(u * Math.PI) * 0.2));
      g.part('drip/face', 0, 2 - u * 1, 0, 1, b * (0.5 + 0.5 * u));
      return;
    }
    if (e.strung) {
      // Hangs from the line by its point.
      const h = clamp01(n(e, 'hang') / 0.8), run = h > 0 ? 0 : 1, sw = wave(t, 5.2, e.id) * 0.16 - Math.cos(n(e, 'ang')) * 0.34 * run;
      const sy = big * (1 + h * 0.42 + wave(t, 13, e.id) * 0.03), sx = big * (1 - h * 0.12 + (h > 0.6 ? wave(t, 60) * 0.03 : 0)), l = 17 * sy;
      g.part('drip/body', -Math.sin(sw) * l * g.flip * g.flip, -7 + Math.cos(sw) * l, sw, sx, sy);
      g.part('drip/face', -Math.sin(sw) * (l + 3), -7 + Math.cos(sw) * (l + 3 * sy), sw * 0.6, big, big * b);
      if (run) for (const [i, o] of [[0, 11], [1, 20]] as const) g.part('drip/bead', -Math.cos(n(e, 'ang')) * o * g.flip, -7 - Math.sin(n(e, 'ang')) * o + 2, 0, 0.9 - i * 0.35);
      return;
    }
    let sx = 1 + wave(t, 6, e.id) * 0.03, sy = 1 - wave(t, 6, e.id) * 0.03;
    if (a === 'squat') {
      const u = 1 - Math.exp(-k * 11);
      sx = 1 + 0.26 * u;
      sy = 1 - 0.3 * u;
    } else if (a === 'air') {
      sx = 0.86;
      sy = 1.22;
    } else if (a === 'plip') {
      const u = Math.exp(-k * 9) * Math.cos(k * 26);
      sx = 1 + 0.3 * u;
      sy = 1 - 0.32 * u;
    }
    g.part('drip/body', 0, -2 + (1 - sy) * 14 - z, 0, sx, sy);
    g.part('drip/face', 1.4, 0 + (1 - sy) * 14 - z, 0, sx, sy * b);
  },
};

// ------------------------------------------------------------------ The Kettle

const POT = S.blob(S.pts(-22, 1, -19.5, -11, -10, -18.5, 10, -18.5, 19.5, -11, 22, 1, 16, 10, 0, 13, -16, 10), 7);
const kettleArt: CreatureArt = {
  id: 'kettle', colors: [ENAMEL, 0x3f3a52, 0xcfc6d4, 0x6a5446], shadow: 1.05,
  recipes: {
    'kettle/body': (e) => {
      e.fabric(POT, { color: ENAMEL, weave: Weave.Silk, puff: 17, lift: 1.15, gloss: 1, shadow: 0.85, pitch: 1.3 });
      // Speckled enamel, knocked about a bit.
      for (let i = 0; i < 52; i++) {
        const a = e.rnd() * TAU, r = Math.sqrt(e.rnd()), x = Math.cos(a) * r * 19, y = -3 + Math.sin(a) * r * 13;
        e.knot(x, y, 0.5 + e.rnd() * 0.45, e.rnd() < 0.75 ? 0xa79fba : 0x3f3a52, { shadow: 0, gloss: 0.3 });
      }
      for (const [x, y, a, b] of [[14.5, 5, 3.4, 2.1], [-17.4, -5, 1.8, 2.7], [-8, 9.6, 2.6, 1.3]] as const) {
        e.satin(S.ellipse(x, y, a + 0.9, b + 0.9), 0xd5cdd8, 0.4, { w: 1.2, shadow: 0 });
        e.satin(S.ellipse(x, y, a, b), 0x211b2c, 0.4, { w: 1.2, shadow: 0 });
      }
      // White rims, top and bottom.
      e.satinPath(S.curve(S.pts(-20.2, 4.4, -10, 8.8, 0, 10, 10, 8.8, 20.2, 4.4)), 2.6, (_x, _y, r) => shade(BONE, (r - 0.5) * 0.06), { w: 1.2, shadow: 0.4, gloss: 0.8 });
      e.satinPath(S.curve(S.pts(-10.8, -17.2, 0, -15, 10.8, -17.2)), 3, 0xcdc4cc, { w: 1.2, gloss: 0.9 });
    },
    'kettle/spout': (e) => {
      const p = S.curve(S.pts(-4, 5, 6, 3, 10, -6, 17, -13));
      e.satinPath(p, (t) => 14.4 - t * 6.4, 0x2f2a3e, { w: 1.7, shadow: 0.7 });
      e.satinPath(p, (t) => 11.6 - t * 6, (x, y, r) => shade(mix(0x9890ae, 0x4b455f, clamp01((x + y * 1.2 + 14) / 26)), (r - 0.5) * 0.05), { w: 1.4, gloss: 1 });
      e.satinPath(S.pts(13.6, -15.6, 20, -10.2), 5.4, 0x7d6c46, { w: 1.3, gloss: 1 });
      e.satinPath(S.pts(14.4, -14.9, 19.2, -10.9), 2.4, 0xcdbb8a, { w: 1, gloss: 1, shadow: 0 });
    },
    'kettle/handle': (e) => {
      const p = S.arc(0, 0, 15, 15, Math.PI, TAU, 22);
      e.satinPath(p, 4.4, 0x2f2a3e, { w: 1.4, shadow: 0.8 });
      e.satinPath(p, 2.2, 0xb4adc4, { w: 1.1, gloss: 1, shadow: 0 });
      const g = S.arc(0, 0, 15, 15, Math.PI * 1.27, Math.PI * 1.73, 14);
      e.satinPath(g, 7.8, 0x33262a, { w: 1.6, shadow: 0.8 });
      e.satinPath(g, 5.6, (_x, y, r) => shade(mix(0x9a7c60, 0x634c3c, clamp01((y + 17) / 8)), (r - 0.5) * 0.07), { w: 1.4, gloss: 0.5, shadow: 0.1 });
    },
    'kettle/lid': (e) => {
      const d = S.blob(S.pts(-11.4, 0, -8.6, -4.8, 0, -7.2, 8.6, -4.8, 11.4, 0, 0, 2.8), 6);
      e.fabric(d, { color: 0x726a8c, weave: Weave.Silk, puff: 6, lift: 1.1, gloss: 1, shadow: 0.8, pitch: 1.2 });
      e.satinPath(S.curve(S.pts(-11.2, 0.2, 0, 3, 11.2, 0.2)), 2, BONE, { w: 1.1, gloss: 0.8, shadow: 0.4 });
      e.button(0, -8, 3.6, 0x2f2a3e, 2, 0.4, null, { gloss: 1, shadow: 0.8 });
    },
    'kettle/face': (e) => {
      eye(e, -6.4, 0, 2.6);
      eye(e, 6.4, 0, 2.6);
      e.stem(S.curve(S.pts(-3, 6.8, 0, 5.8, 3, 6.8)), 0x17111f, { w: 1.6, shadow: 0.1 });
      e.satinPath(S.pts(-10.6, -6, -3.4, -4.2), 2.2, 0x1d1728, { w: 1.3 });
      e.satinPath(S.pts(10.6, -6, 3.4, -4.2), 2.2, 0x1d1728, { w: 1.3 });
    },
    'kettle/shout': (e) => {
      for (const s of [-1, 1]) {
        // Screwed up tight.
        e.satinPath(S.pts(s * 10, -4, s * 4.2, -0.4, s * 10, 3), 2.4, 0x17111f, { w: 1.3, shadow: 0.2 });
        for (let i = 0; i < 3; i++) e.line(s * (11 + i * 1.7), 5.4 + (i % 2), s * (12.4 + i * 1.7), 2.8 + (i % 2), 0xe6edf6, { w: 1.1, shadow: 0.1 });
      }
      e.satin(S.blob(S.pts(-4.6, 6, 0, 3.6, 4.6, 6, 3.6, 10.6, 0, 11.8, -3.6, 10.6)), 0x17111f, 0, { w: 1.3 });
      e.satin(S.ellipse(0, 9.6, 2.4, 1.5), 0x6d5a78, 0, { w: 1, shadow: 0 });
    },
    // Cheeks full.
    'kettle/puffed': (e) => {
      for (const s of [-1, 1]) {
        e.satinPath(S.curve(S.pts(s * 9.6, -1.4, s * 6.6, 0.8, s * 3.4, -1.2)), 2, 0x17111f, { w: 1.2, shadow: 0.2 });
        e.satin(S.ellipse(s * 8.4, 5.4, 4.4, 3.6), 0x857c9e, 0.4, { w: 1.3, shadow: 0.35, gloss: 0.8 });
        e.satinPath(S.pts(s * 10.6, -6.4, s * 3.6, -4.8), 2.2, 0x1d1728, { w: 1.3 });
      }
      e.satin(S.ellipse(0, 6.6, 1.6, 1.5), 0x17111f, 0, { w: 1 });
    },
    'kettle/foot': (e) => void e.fabric(S.blob(S.pts(-5, -3, 5, -3, 6.6, 2.6, 0, 5.4, -6.6, 2.6)), { color: 0x2c2638, weave: Weave.Leather, puff: 4, lift: 0.95 }),
    'kettle/puff': (e) => {
      e.paint(S.blob(S.pts(-10, 1, -7, -7, 1, -9, 8, -6, 10, 1, 6, 8, -4, 8)), (_x, y, r) => mix(0xffffff, 0xb4c9de, clamp01((y + 9) / 18 + (r - 0.5) * 0.5)), (x, y) => Math.atan2(y, x) + 1.35, { w: 2, len: 8, gloss: 0.1, shadow: 0.2 });
    },
  },
  rig: (g, e, t) => {
    const h = n(e, 'h'), a = e.anim, k = e.animT, walk = a === 'walk' ? 1 : 0, sing = a === 'sing' ? 1 : 0, dry = a === 'dry' ? 1 : 0, spit = a === 'spit';
    const boil = smoothstep(0.45, 0.85, h), st = t * (7 + h * 8) + e.id, sh = sing ? wave(t, 71) * 1.3 : 0;
    // Leans back, holds it, and lets go three times.
    const full = spit ? smoothstep(0, 0.42, k) * (k < 0.5 ? 1 : Math.max(0, 1 - (k - 0.5) * 3)) : 0, kick = spit && k > 0.5 && k < 0.86 ? Math.exp(-((k - 0.5) % 0.11) * 26) : 0;
    const swell = sing * (0.05 + 0.13 * smoothstep(0, 1.1, k)) - dry * 0.1 * Math.exp(-k * 1.4) + full * 0.09 + (1 - sing) * (1 - dry) * smoothstep(0.3, 0.8, h) * 0.05, sx = 1 + swell + wave(t, 3, e.id) * 0.012, sy = 1 + swell * 0.7 - wave(t, 3, e.id) * 0.014 + dry * 0.02;
    const bob = Math.abs(Math.sin(st)) * 3 * walk, tilt = Math.cos(st) * 0.07 * walk + (dry ? Math.exp(-k * 2) * 0.16 * Math.cos(k * 9) : 0) + sh * 0.012 - full * 0.3 + kick * 0.2, y = -bob - sing * 2 - 1;
    // Paler for every degree, and white before she goes.
    const warm = (1 - dry) * smoothstep(0.12, 0.82, h) * (1 - sing), hot: DrawOpts = { r: 1 + warm * 0.36 + sing * 0.5, g: 1 + warm * 0.46 + sing * 0.62, b: 1 + warm * 0.5 + sing * 0.7, glow: warm * 0.12 + sing * 0.22 * (0.6 + 0.4 * wave(t, 24)) };
    g.part('kettle/foot', -9, 13 - Math.max(0, Math.sin(st)) * 5 * walk);
    g.part('kettle/foot', 9, 13 - Math.max(0, -Math.sin(st)) * 5 * walk);
    const R = (x: number, yy: number): [number, number] => [x * sx * Math.cos(tilt) - yy * sy * Math.sin(tilt) + sh, x * sx * Math.sin(tilt) + yy * sy * Math.cos(tilt) + y];
    const hd = R(0, -16);
    g.part('kettle/handle', hd[0], hd[1], tilt + (dry ? 0.5 * (1 - Math.exp(-k * 6)) : 0), 1, 1 - dry * 0.25);
    const sp = R(18, -2);
    g.part('kettle/spout', sp[0], sp[1], tilt - full * 0.15 + kick * 0.3, 1 + kick * 0.14, 1, hot);
    g.part('kettle/body', sh, y, tilt, sx, sy, hot);
    // The lid keeps time.
    const rattle = Math.abs(wave(t, 24 + h * 16, e.id)) * (boil * 4.6 + sing * 4) + kick * 4, ld = R(wave(t, 31, e.id) * boil * 1.4, -18.5);
    g.part('kettle/lid', ld[0], ld[1] - rattle, tilt + wave(t, 27, e.id) * 0.13 * (boil + sing * 0.6), 1, 1, hot);
    const f = R(2, -5);
    g.part(sing ? 'kettle/shout' : full > 0.25 ? 'kettle/puffed' : 'kettle/face', f[0], f[1], tilt, 1, sing || full > 0.25 ? 1 : dry ? 0.35 : blink(t, e.id));
    // Steam: a wisp when she is warm, a column when she is not to be spoken to.
    const m = Math.round(h * 4.4) + (sing ? 5 : 0) + (dry ? 2 : 0), tip = R(37, -16);
    for (let i = 0; i < m; i++) {
      const u = (t * (0.7 + h * 0.9 + sing) + i / Math.max(1, m) + e.id * 0.31) % 1, far = sing ? 62 : 26, sc = (0.35 + u * (0.7 + sing * 0.7)) * (0.7 + h * 0.4);
      g.part('kettle/puff', tip[0] + u * far * (sing ? 0.75 : 0.35) + wave(t, 4, i * 2) * 4 * u, tip[1] - u * far * (sing ? 0.7 : 1), t * 0.8 + i, sc, sc, { a: Math.min(1, (1 - u) * 1.6) * 0.85, glow: sing * 0.3 });
    }
  },
};

// ------------------------------------------------------------------ Cold Shoulder

const TORSO = S.blob(S.pts(-15, -27, -6, -30, 6, -30, 15, -27, 20.5, -14, 20, 8, 19, 18, 0, 21, -19, 18, -20, 8, -20.5, -14), 6);
const rib = (e: Emb, shape: S.Shape, c: Rgb, angle = 0): void => void e.fabric(shape, { color: c, weave: Weave.Corduroy, puff: 4.5, lift: 0.9, shadow: 0.5, pitch: 1.05, angle });
const shoulderArt: CreatureArt = {
  id: 'shoulder', colors: [WOOL, 0x65546e, 0xc4b6c8, 0xe6edf6], shadow: 1,
  recipes: {
    'shoulder/torso': (e) => {
      e.fabric(TORSO, { color: WOOL, weave: Weave.Knit, puff: 14, lift: 1, shadow: 0.85, pitch: 1.55 });
      rib(e, S.blob(S.pts(-19.6, 12, 0, 15, 19.6, 12, 18.6, 19.4, 0, 22.6, -18.6, 19.4), 5), 0x715f79);
    },
    'shoulder/front': (e) => {
      // Nobody in it.
      e.satin(S.blob(S.pts(-8.4, -31, 0, -33, 8.4, -31, 4, -20, 0, -10.5, -4, -20), 5), (_x, y) => mix(0x0f0b16, 0x2a2236, clamp01((y + 32) / 26)), 0.1, { w: 1.5, gloss: 0.1, shadow: 0.3 });
      for (const s of [-1, 1]) e.satinPath(S.curve(S.pts(s * 9.6, -30.4, s * 5.6, -20, s * 2.2, -10.4, s * 2.2, 4, s * 2.2, 20)), 4, (_x, _y, r) => shade(0xb5a4ba, (r - 0.5) * 0.08), { w: 1.4, shadow: 0.45 });
      // Done up one out.
      e.button(1.4, -6.6, 2.5, BONE, 2, 0.3, INK);
      e.button(-0.8, 0.4, 2.5, BONE, 2, 1.3, INK);
      e.button(1.6, 7.6, 2.5, BONE, 2, 2.1, INK);
      e.line(-0.4, 14.6, 1.8, 16.4, 0xcfc6d4, { w: 1 });
      e.line(0.4, 14.4, -1.2, 17, 0xcfc6d4, { w: 1 });
      for (const s of [-1, 1]) {
        const x = s * 12;
        if (s < 0) {
          // A clean handkerchief, in case.
          e.fabric(S.pts(x - 4, 4, x - 1, -3, x + 2.6, 0.6, x + 4.6, -1.6, x + 4.4, 5), { color: 0xe6e0ea, weave: Weave.Linen, puff: 2, lift: 0.8, shadow: 0.5, pitch: 1 });
        }
        e.fabric(S.rect(x - 5, 3, 10, 9.4, 2), { color: 0x82708a, weave: Weave.Knit, puff: 3, lift: 0.9, shadow: 0.6, pitch: 1.2 });
        e.satinPath(S.pts(x - 5, 4, x + 5, 4), 2.6, 0xb5a4ba, { w: 1.2 });
      }
    },
    'shoulder/eyes': (e) => {
      eye(e, -3.2, 0, 2);
      eye(e, 3.2, 0, 2);
    },
    'shoulder/back': (e) => {
      e.satinPath(S.curve(S.pts(-10, -29.4, 0, -26.6, 10, -29.4)), 5.4, (_x, _y, r) => shade(0x7b6983, (r - 0.5) * 0.08), { w: 1.4, shadow: 0.4 });
      // A name tape. The name has washed out.
      e.fabric(S.rect(-5, -23.4, 10, 4.4, 0.8), { color: 0xe6e0ea, weave: Weave.Linen, puff: 1, lift: 0.6, shadow: 0.6, pitch: 0.8 });
      e.run(S.pts(-3.4, -21.2, 3.6, -21.2), 0x8d86a0, { w: 0.9, len: 1.6, gap: 0.9, shadow: 0 });
      e.stem(S.curve(S.pts(-15.5, -21, -8, -17, 0, -16, 8, -17, 15.5, -21)), 0x715f79, { w: 1.4, shadow: 0.3 });
      // Somebody darned this, carefully, in the wrong grey.
      for (let i = 0; i < 6; i++) e.line(2.4 + i * 1.9, -7.4 + (i % 2) * 0.5, 2.4 + i * 1.9, 3.8 - (i % 2) * 0.5, 0xc4bccf, { w: 1.2, shadow: 0.3 });
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) e.line(1.6 + j * 4 + (i % 2) * 1.8, -6.4 + i * 1.9, 3.9 + j * 4 + (i % 2) * 1.8, -6.4 + i * 1.9, 0xa197b0, { w: 1.2, shadow: 0.3 });
      e.satin(S.ellipse(-9.5, 5, 3.2, 2.5, 0.4), 0x1d1628, 0.3, { w: 1.2, shadow: 0.1 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        e.line(-9.5 + Math.cos(a) * 4.4, 5 + Math.sin(a) * 3.6, -9.5 + Math.cos(a + 0.3) * 2, 5 + Math.sin(a + 0.3) * 1.5, 0xb9b2c8, { w: 0.9, shadow: 0.2 });
      }
    },
    'shoulder/arm': (e) => {
      const a = S.blob(S.pts(-5, -5, 5, -5, 7.4, 6, 6.6, 20, 5.6, 27, -5.6, 27, -6.6, 20, -7.4, 6), 6);
      e.fabric(a, { color: shade(WOOL, 0.015), weave: Weave.Knit, puff: 7, lift: 1.05, shadow: 0.85, pitch: 1.45 });
      e.satin(S.ellipse(0, 32.6, 4.2, 1.9), 0x17111f, 0, { w: 1.2, shadow: 0.1 });
      rib(e, S.blob(S.pts(-5.6, 24.6, 5.6, 24.6, 5, 32.6, 0, 33.8, -5, 32.6), 5), 0x715f79);
    },
    'shoulder/collar': (e) => {
      e.satinPath(S.curve(S.pts(-10.4, -29, -6, -34, 0, -35.6, 6, -34, 10.4, -29)), 6, (_x, y, r) => shade(mix(0xa593ab, 0x715f79, clamp01((y + 37) / 8)), (r - 0.5) * 0.08), { w: 1.5, shadow: 0.6 });
    },
    // Do not touch.
    'shoulder/icicles': (e) => {
      const ice = (x: number, y: number, l: number, wd: number, a: number): void => {
        const q = S.leaf(x, y, l, wd, a, 0.16);
        e.fabric(S.offset(q, 0.7), { color: 0x4f5f80, weave: Weave.Silk, puff: 1, lift: 0.5, shadow: 0.8 });
        e.satin(q, (px, py, r) => mix(0xffffff, 0x9fc0e0, clamp01(Math.hypot(px - x, py - y) / l * 0.8 + (r - 0.5) * 0.4)), a + 0.25, { w: 1.2, gloss: 1, shadow: 0.1 });
      };
      for (const s of [-1, 1]) {
        ice(s * 13, -27, 13, 5.4, -Math.PI / 2 + s * 0.75);
        ice(s * 18, -20, 13, 5.4, -Math.PI / 2 + s * 1.35);
        ice(s * 7, -29, 10, 4.6, -Math.PI / 2 + s * 0.3);
      }
      for (const [x, y, l] of [[-14.5, -20, 15], [-8.8, -17.4, 19], [-3, -16.4, 14], [3, -16.4, 20], [8.8, -17.4, 15], [14.5, -20, 18]] as const) ice(x, y, l, 5, Math.PI / 2);
    },
    // Weather it brought with it.
    'shoulder/frost': (e) => {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 26; i++) {
          const u = e.rnd(), x = s * (6 + u * 13), y = -30.4 + u * u * 8.4 + (e.rnd() - 0.5) * 3.2;
          e.knot(x, y, 0.8 + e.rnd() * 0.9, mix(0xffffff, 0xc3d2e6, e.rnd()), { shadow: 0.25, gloss: 0.6 });
        }
        for (let i = 0; i < 5; i++) e.line(s * (9 + i * 2.3), -27.5 + i * 1.5, s * (9.6 + i * 2.3), -23 + i * 1.9 + e.rnd() * 3, 0xdfe9f4, { w: 1.1, shadow: 0.2 });
      }
    },
  },
  rig: (g, e, t) => {
    g.flip = 1;
    const yaw = n(e, 'yaw'), c = Math.cos(yaw), s = Math.sin(yaw), a = e.anim, k = e.animT;
    const front = s > -0.12, flat = 0.74 + 0.26 * Math.abs(s), walk = a === 'walk' ? 1 : a === 'creep' ? 0.8 : 0, st = t * (a === 'creep' ? 6 : 8) + e.id;
    const br = wave(t, 2.1, e.id) * 0.018, hunch = a === 'walk' || a === 'sulk' ? 1 : 0;
    let y = -4 - Math.abs(Math.sin(st)) * (a === 'creep' ? 5 : 2.6) * walk, tilt = Math.cos(st) * 0.05 * walk, l = 0.16, r = -0.16, ahead = 0;
    let sx = flat * (1 + br), sy = 1 - br - hunch * 0.05;
    if (a === 'sulk') tilt = wave(t, 30, e.id) * 0.014;
    if (hunch) {
      // Arms folded, wherever you are not.
      l = 0.3;
      r = -0.3;
    } else if (a === 'creep') {
      // On tiptoe, hands up, like something in a pantomime.
      l = 0.95 + wave(t, 6, e.id) * 0.16;
      r = -0.95 + wave(t, 6, e.id + 1) * 0.16;
      ahead = 1 + wave(t, 6, e.id) * 0.18;
    } else if (a === 'caught') {
      // Stock still, on one foot. Nearly.
      const w = Math.exp(-k * 3.4) * wave(t, 34) * 0.08;
      tilt = 0.13 + w;
      l = 2.1 + w;
      r = -0.85 - w;
      ahead = 1.25;
      y -= 4;
    } else if (a === 'reach') {
      const u = smoothstep(0, 0.4, k);
      l = 2.15 * u + wave(t, 40) * 0.03;
      r = -2.15 * u - wave(t, 40) * 0.03;
      ahead = 1.7 * u + wave(t, 40) * 0.03;
      y -= 3 * u;
      sy *= 1 + 0.06 * u;
    } else if (a === 'hug') {
      const u = clamp01(k * 9);
      l = lerp(2.15, -0.95, u);
      r = lerp(-2.15, 0.95, u);
      ahead = lerp(1.7, 1.15, u);
      sx *= 1 + 0.1 * Math.sin(u * Math.PI);
    } else if (a === 'open') {
      // And there it stands.
      const u = Math.exp(-k * 3);
      l = lerp(1.15, -0.95, u) + wave(t, 2.4) * 0.06;
      r = lerp(-1.15, 0.95, u) - wave(t, 2.4) * 0.06;
      ahead = lerp(1.05, 1.15, u) + wave(t, 2.4) * 0.05;
    } else if (a === 'held') {
      l = 0.05 + wave(t, 15, e.id) * 0.14;
      r = -0.05 + wave(t, 13, e.id) * 0.14;
      tilt = wave(t, 11, e.id) * 0.06;
    }
    const R = (x: number, yy: number): [number, number] => [x * sx * Math.cos(tilt) - yy * sy * Math.sin(tilt), x * sx * Math.sin(tilt) + yy * sy * Math.cos(tilt) + y];
    const near = c >= 0 ? 1 : -1;
    // Shoulders swing round the middle as it turns. `sd` 1 is the arm on its own right.
    const arm = (sd: number): void => {
      const left = -s * sd < 0 || (s === 0 && sd > 0), q = R((-s * 18 * sd) / flat * (0.86 + 0.14 * Math.abs(s)), -22 + c * sd * 2.5);
      // Face on they go out to the sides; side on they go out in front.
      const side = 1 - Math.abs(s), out = (left ? l : r) * (ahead ? Math.abs(s) : 0.25 + 0.75 * Math.abs(s)) - Math.sign(c) * ahead * Math.min(1, side * 1.25) * (sd === near ? 1 : 0.82);
      g.part('shoulder/arm', q[0], q[1], tilt + out, 1, hunch && !front ? 0.94 : 1);
    };
    const w = Math.max(0.42, Math.sqrt(1 - c * c * 0.86)), ic = R(-c * 9, 0);
    const spikes = (): void => g.part('shoulder/icicles', ic[0], ic[1], tilt, sx * Math.max(0.6, w), sy * (1 + (a === 'walk' || a === 'sulk' ? 0.06 * wave(t, 9, e.id) : 0)), { glow: front ? 0 : 0.14 });
    if (front) spikes();
    g.part('shoulder/collar', R(c * 2, 0)[0], R(0, 0)[1], tilt, sx, sy);
    // Reaching for you, both sleeves are in front of it.
    const forward = front && s > 0.45 && !hunch && a !== 'held';
    if (!forward) arm(-near);
    if (hunch && !front) arm(near);
    g.part('shoulder/torso', 0, y, tilt, sx, sy);
    if (front) {
      const o = R(c * 10, 0), q = R(c * 11, -24.5);
      g.part('shoulder/front', o[0], o[1], tilt, sx * w, sy);
      g.part('shoulder/eyes', q[0], q[1], tilt, Math.max(0.55, w) * (a === 'caught' ? 1.3 : 1), a === 'caught' ? 1.35 : a === 'open' ? 0.7 : blink(t, e.id));
    } else {
      const o = R(-c * 9, 0);
      g.part('shoulder/back', o[0], o[1], tilt, sx * w, sy);
      spikes();
    }
    if (forward) arm(-near);
    if (!(hunch && !front)) arm(near);
    g.part('shoulder/frost', 0, y, tilt, sx, sy);
  },
};

// ------------------------------------------------------------------ Wishbone

const LEG = 60;
/** Feet that have been seen standing on their own. */
const standing = new WeakSet<Enemy>();
const bone = ramp([[0, 0xf0e9dc], [0.55, 0xd2c8b8], [1, 0x9a8f8c]]);
const wishArt: CreatureArt = {
  id: 'wishbone', colors: [BONE, 0xa89d96, 0x7d6f9c], shadow: 0.8,
  recipes: {
    // Stands on its foot at the origin and leans in to meet the other one.
    'wish/leg': (e) => {
      const p = S.curve(S.pts(0, -1, 6, -14, 8.6, -30, 6, -46, 0, -LEG));
      e.satinPath(p, (t) => 11 - t * 2.6, 0x4a4058, { w: 1.9, shadow: 0.8, spacing: 1.4 });
      e.satinPath(p, (t) => 8 - t * 2.2, (x, _y, r) => bone(clamp01((x + 2) / 14 + (r - 0.5) * 0.2)), { w: 1.5, gloss: 0.75, shadow: 0.2, slant: 0.4 });
      e.fabric(S.blob(S.pts(-7, -1, -4, -6, 3, -7, 7, -2, 5, 4, -4, 4.4), 6), { color: 0xddd4c4, weave: Weave.Felt, puff: 5.5, lift: 1.1, shadow: 0.7 });
      e.stem(S.curve(S.pts(-6.4, 1.6, 0, 4.4, 6, 1.4)), 0x6b5f70, { w: 1.2, shadow: 0.1 });
      e.back(S.curve(S.pts(5, -16, 7, -30, 5.2, -43)), 0xb3a8a2, { w: 1, shadow: 0 });
    },
    'wish/head': (e) => {
      const h = S.blob(S.pts(-8, 5, -9.6, -4, -5.4, -13, 0, -16.6, 5.4, -13, 9.6, -4, 8, 5, 0, 8.4), 6);
      e.fabric(S.offset(h, 1.5), { color: 0x4a4058, weave: Weave.Felt, puff: 2, lift: 0.5, shadow: 0.8 });
      e.fabric(h, { color: 0xddd4c4, weave: Weave.Felt, puff: 9, lift: 1.1, shadow: 0.2 });
      eye(e, -3.6, -4, 2.1);
      eye(e, 3.6, -4, 2.1);
      e.stem(S.curve(S.pts(-1.8, 2, 0, 2.7, 1.8, 2)), 0x3a3148, { w: 1.1, shadow: 0 });
    },
    // Somebody was going to keep it for luck.
    'wish/bow': (e) => {
      for (const s of [-1, 1]) {
        e.satin(S.curve(S.pts(0, 0, s * 4, 6, s * 7, 13, s * 3.4, 13.6, 0, 3)), 0x6a5c8a, 1.2, { w: 1.3, gloss: 0.9 });
        e.satin(S.leaf(0, 0, 11.5, 8, s > 0 ? -0.3 : Math.PI + 0.3, 0.62), (x, _y, r) => shade(0x8a7cab, -Math.abs(x) * 0.006 + (r - 0.5) * 0.06), 1.3, { w: 1.3, gloss: 0.9, shadow: 0.7 });
      }
      e.knot(0, 0, 2.7, 0x75679a);
    },
    'wish/half': (e) => {
      const h = S.blob(S.pts(-1.6, 6, -2.4, 0, 0.6, -4, -1.2, -9, 1.4, -15, 5.4, -12.4, 9.4, -4, 8, 5), 5);
      e.fabric(S.offset(h, 1.4), { color: 0x4a4058, weave: Weave.Felt, puff: 2, lift: 0.5, shadow: 0.8 });
      e.fabric(h, { color: 0xddd4c4, weave: Weave.Felt, puff: 5, lift: 1.1, shadow: 0.2 });
      for (const [x, y] of [[-1.8, 3], [-1.4, -2], [0.2, -6], [-0.2, -11]] as const) e.line(x + 1, y, x - 2.4, y - 1.2, 0x8a7f8c, { w: 1, shadow: 0.2 });
      eye(e, 4.2, -4, 2.1);
    },
  },
  rig: (g, e, t, w) => {
    g.flip = 1;
    const o = n(e, 'twin') ? w.enemies.find((q) => q.id === n(e, 'twin')) : undefined, z = n(e, 'z'), a = e.anim;
    if (!o) {
      // Half of something. Hops.
      const sd = n(e, 'second') ? 1 : -1, wob = wave(t, 8, e.id) * 0.09 + (a === 'crouch' ? 0.12 * sd : 0), sq = a === 'crouch' ? 0.84 : 1;
      g.part('wish/leg', 0, 9 - z, wob - sd * 0.16, -sd * 0.94, 0.86 * sq);
      const hx = Math.sin(wob - sd * 0.16) * LEG * 0.86, hy = 9 - z - Math.cos(wob) * LEG * 0.86 * sq;
      g.part('wish/half', hx, hy + 2, wob, sd, 1);
      return;
    }
    const dx = o.x - e.x, dy = o.y - e.y, d = Math.hypot(dx, dy) || 1, H = Math.sqrt(Math.max(400, LEG * LEG - d * d * 0.25));
    const oz = n(o, 'z'), bob = wave(t, 3, Math.min(e.id, o.id)) * 0.8 - (a === 'whirl' || o.anim === 'whirl' ? 4 : 0);
    // Where the two of them meet, seen from this foot.
    const lean = wave(t, 26, e.id) * (a === 'splay' || o.anim === 'splay' ? 1.8 : 0), jx = dx / 2 + lean, jy = dy / 2 + 8 - H + bob - (z + oz) * 0.3;
    const bow = dx > 0 || (dx === 0 && e.id < o.id) ? -1 : 1, leg = (fx: number, fy: number, b: number): void => g.part('wish/leg', fx, fy, Math.atan2(jx - fx, fy - jy), b, Math.hypot(jx - fx, jy - fy) / LEG);
    // Each foot draws its own leg. If the other half never comes to be drawn (it does not get asked to sit for portraits), do both.
    const both = !standing.has(o);
    standing.add(e);
    if (both) leg(dx, dy + 8 - oz, -bow);
    leg(0, 8 - z, bow);
    // Whichever foot is nearer carries the head.
    if (both || e.y > o.y || (e.y === o.y && e.id > o.id)) {
      const tip = clamp(dx * 0.002, -0.2, 0.2) + (a === 'swing' || o.anim === 'swing' ? wave(t, 6) * 0.05 : 0) + lean * 0.05;
      g.part('wish/head', jx, jy + 1, tip, 1, 1);
      const lucky = e.strung && o.strung;
      g.part('wish/bow', jx, jy + 8.5, tip + wave(t, lucky ? 11 : 4, e.id) * (lucky ? 0.14 : 0.07), lucky ? 1.25 : 1, lucky ? 1.25 : 1, lucky ? { r: 1.72, g: 1.45, b: 0.42, glow: 0.35 } : undefined);
      if (a === 'splay' || o.anim === 'splay') for (let i = 0; i < 3; i++) g.part('fx/bit', jx + Math.cos(t * 6 + i * 2.1) * 15, jy - 17 + Math.sin(t * 6 + i * 2.1) * 4, t * 3 + i, 0.8, 0.8, { r: 0.8, g: 0.85, b: 1 });
    }
  },
};

// ------------------------------------------------------------------ The Plate Kept Warm

const supperArt: CreatureArt = {
  id: 'supper', colors: [CHINA, BLUE, 0xc9b68a, 0x8a9a6a], shadow: 1.1,
  recipes: {
    'supper/plate': (e) => {
      const p = S.ellipse(0, 0, 25, 11, 0, 40);
      e.fabric(p, { color: CHINA, weave: Weave.Silk, puff: 6, lift: 1, gloss: 0.9, shadow: 0.9, pitch: 1.6 });
      e.stem(S.ellipse(0, 0, 23.6, 9.9, 0, 40), BLUE, { w: 1.7, closed: true, shadow: 0.2 });
      e.back(S.ellipse(0, 0.4, 17.6, 6.8, 0, 36), 0xa9b8cc, { w: 1, closed: true, shadow: 0.1 });
    },
    'supper/food': (e) => {
      // Shepherd's pie, peas, two carrots.
      e.paint(S.blob(S.pts(-14, 0, -11, -7, -2, -8.6, 3, -4, 2, 2, -7, 4)), (_x, y, r) => mix(0xf0d99a, 0xb98a4a, clamp01((y + 8) / 14 + (r - 0.5) * 0.6)), (x) => 0.2 + x * 0.05, { w: 1.7, len: 6, gloss: 0.3 });
      for (let i = 0; i < 14; i++) e.knot(6 + (i % 5) * 2.3 + (e.rnd() - 0.5), -4.6 + Math.floor(i / 5) * 2.5 + (e.rnd() - 0.5), 1.4, mix(0x8fae5c, 0x5f8a3e, e.rnd()), { shadow: 0.5 });
      e.satin(S.leaf(4, 3.4, 11, 3.6, -0.12), 0xd9963e, 0.4, { w: 1.2 });
      e.satin(S.leaf(-3, 4.6, 10, 3.4, 0.1), 0xcf8a38, 0.4, { w: 1.2 });
    },
    'supper/cover': (e) => {
      const c = S.blob(S.pts(-19.4, 2, -17, -7, -9.6, -12.6, 9.6, -12.6, 17, -7, 19.4, 2, 11, 6.4, 0, 7.8, -11, 6.4), 6);
      e.fabric(c, { color: CHINA, weave: Weave.Silk, puff: 13, lift: 1.1, gloss: 0.95, shadow: 0.9, pitch: 1.6 });
      e.stem(S.curve(S.pts(-19, 2.2, -10.6, 6, 0, 7.2, 10.6, 6, 19, 2.2)), BLUE, { w: 1.8, shadow: 0.2 });
      // Upside down, so you see its foot.
      e.satinPath(S.ellipse(0, -11.4, 8, 2.7, 0, 26), 1.8, 0xb9b3aa, { w: 1.1, closed: true, gloss: 0.8 });
      e.stem(S.ellipse(0, -11.8, 8.4, 2.9, 0, 26), 0xf6f1e6, { w: 1, closed: true, shadow: 0 });
      // Blue and white: a branch, and a small bird on it.
      const calm = { gloss: 0.4, shadow: 0.1 };
      e.stem(S.curve(S.pts(-14.5, 1.8, -7, -0.4, 1, 3, 12.6, 0.4)), BLUE, { w: 1.1, ...calm });
      for (const [x, y, a] of [[-11.4, 0.6, -2.1], [-8, -0.4, -0.7], [8.4, 1.8, -0.9], [11.4, 0.6, -2.3], [5, 2.8, 0.9]] as const) e.satin(S.leaf(x, y, 5.2, 2.7, a), 0x7f9cc4, a + 0.5, { w: 0.9, ...calm });
      e.satin(S.blob(S.pts(-4.6, -1.4, -2, -5, 2.4, -5.6, 3.8, -3, 1.6, 0, -2.4, 0.8), 5), BLUE, 0.5, { w: 0.95, ...calm });
      e.satin(S.pts(-4, -1.6, -10, -3.4, -9.2, -0.8, -3.6, 0.2), 0x46658f, 0.2, { w: 0.9, ...calm });
      e.line(3.6, -4, 5.8, -4.4, 0x46658f, { w: 0.9, shadow: 0 });
      e.knot(2, -3.8, 0.55, CHINA, { shadow: 0 });
    },
    'supper/glow': (e) => void e.satin(S.blob(S.pts(-18, -1.6, 0, 3.4, 18, -1.6, 12, 4.4, 0, 6.6, -12, 4.4), 5), 0xf3c069, 0, { w: 1.4, gloss: 0.4, shadow: 0 }),
    'supper/knife': (e) => {
      e.fabric(S.pts(-1.6, -2, 1.6, -2, 2.3, 13, 0.6, 17, -1.6, 13), { color: 0xb9c3d0, weave: Weave.Silk, puff: 1.8, lift: 1.2, gloss: 1, shadow: 0.7, pitch: 0.7 });
      e.fabric(S.rect(-2, -11, 4, 10, 1.6), { color: 0x57506a, weave: Weave.Leather, puff: 2, lift: 1 });
    },
    'supper/fork': (e) => {
      e.satinPath(S.pts(0, -10, 0, 6), 2.4, 0xb9c3d0, { w: 1.1, gloss: 1 });
      e.satinPath(S.curve(S.pts(-3.2, 15, -3.2, 8.6, 0, 6.4, 3.2, 8.6, 3.2, 15)), 1.5, 0xb9c3d0, { w: 1, gloss: 1 });
      e.satinPath(S.pts(0, 6, 0, 15.4), 1.4, 0xb9c3d0, { w: 1, gloss: 1 });
    },
    'supper/wisp': (e) => void e.stem(S.curve(S.pts(0, 0, 3.4, -5, -3, -11, 3, -17, -1, -23)), 0xf6efe0, { w: 1.7, gloss: 0.1, shadow: 0.1 }),
  },
  rig: (g, e, t) => {
    g.flip = 1;
    const w = n(e, 'warm'), lid = smoothstep(0, 1, n(e, 'lid')), a = e.anim, walk = a === 'walk' ? 1 : 0, st = t * 6.4 + e.id, cold = a === 'cold';
    const bob = Math.abs(Math.sin(st)) * 2.4 * walk, tilt = Math.cos(st) * 0.08 * walk + (e.strung ? wave(t, 14, e.id) * 0.07 : 0), y = (cold ? 4 : -4) - bob;
    // It has no feet of its own. It is doing its best with the cutlery.
    if (cold) {
      g.part('supper/fork', -29, 4, 1.75);
      g.part('supper/knife', 28, 6, -1.35);
    } else {
      g.part('supper/fork', -11, y + 12, Math.sin(st) * 0.36 * walk + 0.05);
      g.part('supper/knife', 11, y + 12, -Math.sin(st) * 0.36 * walk - 0.05);
    }
    g.part('supper/plate', 0, y + 3, tilt);
    const glow = w * 0.4 + lid * 0.25;
    // It is still warm in there. You can see it round the edge.
    if (w > 0.03) g.part('supper/glow', 0, y + 2.6, tilt, 1.08, 1.2, { a: Math.min(1, w * 1.6), glow: w * (1.15 + 0.25 * wave(t, 3.1, e.id)) });
    if (lid > 0.02) g.part('supper/food', 0, y + 1, tilt, 1, 1, { glow });
    const clink = walk * Math.abs(wave(t, 12.8, e.id)) * 1.2;
    g.part('supper/cover', -lid * 17, y - 1 - lid * 10 - clink, tilt - lid * 0.85, 1, 1, { r: 0.86 + w * 0.2, g: 0.88 + w * 0.13, b: 0.95 + w * 0.02 });
    if (w > 0.04) for (let i = 0; i < 3; i++) {
      const u = (t * 0.42 + i / 3 + e.id * 0.17) % 1;
      g.part('supper/wisp', (i - 1) * 9 + wave(t, 2, i) * 2, y - 12 - u * 17 - lid * 6, wave(t, 1.7, i * 2) * 0.2, 0.7, 0.55 + u * 0.4, { a: Math.sin(u * Math.PI) * w * 0.75, glow: 0.18 });
    }
  },
};

// ------------------------------------------------------------------ The Silence

const HOLE: S.Shape = (() => {
  const out: S.Shape = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU, r = 52 + Math.sin(a * 3 + 1) * 3.4 + Math.sin(a * 5) * 2.8 + (hash1(i * 7) - 0.5) * 7;
    out.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  return out;
})();
/** Cloth comes apart along its own lines: loose ends lie up and down or side to side, never any old way. */
const frayed = (e: Emb, shape: S.Shape, len: number, step: number, cols: readonly Rgb[]): void => {
  const b = S.bounds(shape), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  for (const p of S.resample(shape, step, true)) {
    const flat = Math.abs(p.x - cx) > Math.abs(p.y - cy) * (0.7 + e.rnd() * 0.6), l = len * (0.35 + e.rnd() * 0.9), o = 3 + e.rnd() * 4;
    const sx = flat ? -Math.sign(p.x - cx) : 0, sy = flat ? 0 : -Math.sign(p.y - cy), j = (e.rnd() - 0.5) * 3;
    e.line(p.x - sx * o, p.y - sy * o, p.x + sx * l + (flat ? 0 : j), p.y + sy * l + (flat ? j : 0), cols[(e.rnd() * cols.length) | 0]!, { w: 1.5, gloss: 0.1, shadow: 0.5 });
  }
};
const silenceArt: HazardArt = {
  kind: 'silence',
  recipes: {
    // Half size: nobody looks at a veil that closely.
    'silence/veil': (e) => void e.fabric(S.ellipse(0, 0, 25, 25, 0, 40), { color: 0x8e8a99, weave: Weave.Felt, puff: 8, lift: 0.2, shadow: 0, pitch: 0.8 }),
    'silence/hole': (e) => {
      e.fabric(HOLE, { color: 0x15111c, weave: Weave.Felt, puff: 0, lift: 0, shadow: 0.6, pitch: 3 });
      // What is left of the weave.
      for (let i = 0; i < 17; i++) {
        const v = -46 + i * 5.8 + (e.rnd() - 0.5) * 2, h = Math.sqrt(Math.max(0, 50 * 50 - v * v)), c = mix(0x3a3546, 0x231e2d, e.rnd());
        if (e.rnd() < 0.62) e.stem(S.curve(S.pts(-h, v, -h * 0.3, v + e.rnd() * 5, h * (e.rnd() < 0.5 ? 0.1 : 0.9), v + (e.rnd() - 0.5) * 5)), c, { w: 1.3, gloss: 0, shadow: 0 });
        if (e.rnd() < 0.62) e.stem(S.curve(S.pts(v, -h, v + e.rnd() * 4, -h * 0.2, v, h * (e.rnd() < 0.5 ? 0.2 : 0.9))), c, { w: 1.3, gloss: 0, shadow: 0 });
      }
      frayed(e, HOLE, 15, 2.6, [0xb7b1c2, 0x8d879b, 0x6d6780, 0xcac4d2]);
    },
    // Where stitches used to be; and one with a bit of thread still in it.
    'silence/prick': (e) => void e.satin(S.ellipse(0, 0, 1.9, 1.9, 0, 10), 0x241d30, 0, { w: 1.1, shadow: 0 }),
    'silence/end': (e) => {
      e.satin(S.ellipse(0, 0, 1.9, 1.9, 0, 10), 0x241d30, 0, { w: 1.1, shadow: 0 });
      e.line(0, 0, 2.6, 6.8, 0xd8d2de, { w: 1.3, shadow: 0.3 });
    },
    'silence/eyes': (e) => {
      for (const s of [-1, 1]) {
        e.satin(S.ellipse(s * 11, 0, 6.4, 4.2), 0x3a3546, 0.1, { w: 1.4, shadow: 0 });
        e.satin(S.ellipse(s * 11, 0, 4.4, 2.8), 0x8f9bb0, 0.1, { w: 1.2, shadow: 0, gloss: 0.8 });
        e.knot(s * 11, 0, 1.5, 0x15111c, { shadow: 0 });
      }
    },
    // Her thread, laid across it and holding.
    'silence/darn': (e) => void e.stem(S.pts(-50, 0, 50, 0), 0xd2332e, { w: 2.9, shadow: 0.9, gloss: 0.6 }),
  },
  draw: (g, h, t, w) => {
    const e = w.enemies.find((q) => q.id === h.owner);
    if (!e) return;
    const o = holeOf(e), k = smoothstep(0, 1, n(e, 'open')), ring = hushRadius(e) * k, R = maw(e) * k, gulp = Math.exp(-Math.max(0, w.t - (e.n['gulp'] ?? -9)) * 5), breathe = 1 + wave(t, 1.1, e.id) * 0.012;
    if (k < 0.02) return;
    // Nothing hangs over the edge of the quilt, not even quiet.
    let room = ring * breathe;
    while (room > R && !w.arena.inside(h.x, h.y, room)) room -= 3;
    g.part('silence/veil', 0, 0, 0, room / 25, room / 25, { a: 0.34 * k });
    for (let i = 0; i < 48; i++) {
      const b = t * 0.05 + (i / 48) * TAU, x = Math.cos(b) * ring * breathe, y = Math.sin(b) * ring * breathe;
      if (i % 12 !== 7 && w.arena.inside(h.x + x, h.y + y)) g.part(i % 3 ? 'silence/prick' : 'silence/end', x, y, b, 1, 1, { a: 0.9 });
    }
    // It starts small. Everything that is only a pinprick now was cloth yesterday.
    for (let i = 0; i < 9; i++) {
      const b = i * 0.73 + 0.4, q = R * (1.27 + hash1(i * 3 + 1) * 0.42), z = (0.06 + hash1(i * 5) * 0.1) * (R / 52), x = Math.cos(b) * q, y = Math.sin(b) * q;
      if (w.arena.inside(h.x + x, h.y + y, 6)) g.part('silence/hole', x, y, i * 1.3, z, z);
    }
    g.part('silence/hole', 0, 0, 0, (R / 52) * (breathe + gulp * 0.12), (R / 52) * (breathe - gulp * 0.05));
    // Something down there takes an interest.
    let near = 0, lx = 0, ly = 0;
    for (const s of w.thread.strokes) for (const [x, y] of [[s.x0, s.y0], [s.x1, s.y1]] as const) {
      const d = Math.hypot(x - e.x, y - e.y), v = clamp01(1.6 - d / ring);
      if (v > near) {
        near = v;
        lx = (x - e.x) / (d || 1);
        ly = (y - e.y) / (d || 1);
      }
    }
    if (near > 0.02) g.part('silence/eyes', lx * 9, ly * 7, 0, 1, clamp01(near * 2) * blink(t, e.id), { a: clamp01(near * 1.6), glow: 0.25 });
    for (const c of o?.chords ?? []) {
      const dx = c.x1 - c.x0, dy = c.y1 - c.y0, L = Math.hypot(dx, dy), sh = c.t < 0.7 ? wave(t, 50) * 1.4 : 0;
      g.part('silence/darn', (c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2 + sh, Math.atan2(dy, dx), (L + 16) / 100, 1, { a: clamp01(c.t * 1.8) });
    }
  },
};
/** What it is doing to your thread, drawn over the thread: whatever lies in the ring comes apart in little pieces, and then is not there. */
const nibble: PropArt['draw'] = (g, p, t, w) => {
  const e = w.enemies.find((q) => q.id === n(p, 'of')), o = e && holeOf(e);
  if (!e || !o) return;
  const R = hushRadius(e);
  for (const [s, sec] of o.chew) {
    const k = clamp01(sec / BITE);
    pieces(s, (ax, ay, bx, by, at) => {
      const l = Math.hypot(bx - ax, by - ay) || 1, m = Math.round(l / 11);
      for (let i = 0; i < m; i++) {
        const q = hash1(i * 7 + Math.round(at) + 3), x = lerp(ax, bx, (i + q) / m) - p.x, y = lerp(ay, by, (i + q) / m) - p.y;
        if (q > k * 1.15 || Math.hypot(x, y) > R) continue;
        const off = (hash1(i * 5 + 1) - 0.5) * (6 + 16 * k);
        g.part('fx/bit', x + off, y - 6 + off * 0.7 + wave(t, 9, i) * 1.5, q * TAU + t * 2.4, 1 + k * 0.5, 1 + k * 0.5, { r: 1.05, g: 1, b: 1.15 });
      }
    });
  }
};
/** It has no body to draw, only a place where one ought to be. This is for the record book, where something has to go in the frame. */
const silenceBody: CreatureArt = {
  id: 'silence', colors: [0x8d879b, 0x57506a, 0xb7b1c2, 0xd2332e], recipes: {}, shadow: 0,
  rig: (g) => {
    g.flip = 1;
    g.part('silence/veil', 0, 0, 0, 3.8, 3.8, { a: 0.5 });
    for (let i = 0; i < 48; i++) if (i % 12 !== 7) g.part(i % 3 ? 'silence/prick' : 'silence/end', Math.cos((i / 48) * TAU) * 95, Math.sin((i / 48) * TAU) * 95, (i / 48) * TAU);
    g.part('silence/hole', 0, 0);
    g.part('silence/eyes', 2, 2, 0, 1, 1, { glow: 0.3 });
    g.part('silence/darn', 3, -24, -0.3, 1.02, 1);
    g.part('silence/darn', -2, 26, -0.18, 1.06, 1);
  },
};

// ------------------------------------------------------------------ frost

/** Silver, not white. White is chalk, and chalk means something. */
const ICE = ramp([[0, 0xdbe3ec], [0.5, 0xaebdd1], [1, 0x7f91ae]]);
const RIB: Rgb = 0xd3deea;
/** Frost and chalk are nearly the same white, so frost gives way: gently, and only as far as it has to. */
const giveWay = (w: World, x: number, y: number): number => {
  let k = 0;
  for (const c of w.chalks) {
    const cx = c.kind === 'line' ? (c.x + c.x2) / 2 : c.x, cy = c.kind === 'line' ? (c.y + c.y2) / 2 : c.y;
    k = Math.max(k, smoothstep(280, 130, Math.hypot(cx - x, cy - y)) * clamp01((c.t / c.dur) * 8) * clamp01((1 - c.t / c.dur) * 8));
  }
  return 1 - 0.5 * k;
};
/**
 * Frost and flowers lie flat on the cloth, and the cloth gets yanked about. How much of a hold each of them has on it: all of it, most
 * of the time; none, while a big pull is bunching the floor up underneath them. `at` is when it last let go with a crack.
 */
interface Hold {
  k: number;
  t: number;
  at: number;
}
const holds = new WeakMap<Hazard, Hold>();
const holding = (h: Hazard, t: number, w: World): Hold => {
  let q = holds.get(h);
  if (!q) holds.set(h, (q = { k: 1, t, at: -9 }));
  const dt = clamp(t - q.t, 0, 0.05);
  q.t = t;
  let yank = 0;
  for (const c of w.cinches) {
    // As far as the floor gathers for a pull of this size, and about as hard.
    const star = c.forms.star !== undefined, r = star ? 620 : 170 + c.n * 24, u = 1 - ((h.x - c.ax) ** 2 + (h.y - c.ay) ** 2) / (r * r);
    if (u > 0) yank = Math.max(yank, u * u * (star ? 1500 : 420 + c.n * 90));
  }
  const lost = smoothstep(110, 400, yank);
  if (lost > 0.5 && q.k > 0.8 && h.data > 40 && t - q.at > 0.7) q.at = t;
  q.k = lost > 1 - q.k ? Math.max(1 - lost, q.k - dt * 18) : Math.min(1 - lost, q.k + dt * 2.6);
  return q;
};
/** A frond as it grows on a window: a spine, and barbs that lean the way it is going. */
const fern = (e: Emb, x0: number, x1: number, w0: number, w1: number, seed: number): void => {
  const L = x1 - x0;
  const spine = S.curve(S.pts(x0, 0, x0 + L * 0.35, hash1(seed) * 5 - 2.5, x0 + L * 0.7, hash1(seed + 1) * 5 - 2.5, x1, 0));
  const m = Math.round(L / 6.6);
  for (let i = 0; i < m; i++) for (const s of [-1, 1]) {
    const u = (i + (s > 0 ? 0.5 : 0)) / m, x = x0 + L * u, l = lerp(w0, w1, u) * (0.72 + hash1(seed * 31 + i * 7 + s) * 0.4), a = s * (0.92 - u * 0.12 + (hash1(seed + i * 3) - 0.5) * 0.14);
    const px = x + Math.cos(a) * l, py = Math.sin(a) * l, mx = x + Math.cos(a * 0.82) * l * 0.55, my = Math.sin(a * 0.82) * l * 0.55;
    e.stem(S.curve(S.pts(x, 0, mx, my, px, py), 5), (qx, qy, r) => ICE(clamp01(Math.hypot(qx - x, qy) / 44 + (r - 0.5) * 0.3)), { w: 1.35, gloss: 0.9, shadow: 0.35 });
    for (let j = 1; j < Math.floor(l / 7); j++) {
      const v = j / Math.floor(l / 7), qx = lerp(x, px, v), qy = lerp(0, py, v), q = (1 - v) * 7.5 + 1.5;
      for (const d of [-0.75, 0.7]) e.line(qx, qy, qx + Math.cos(a + d) * q, qy + Math.sin(a + d) * q, ICE(0.35 + v * 0.4), { w: 0.95, gloss: 0.9, shadow: 0.2 });
    }
  }
  e.stem(spine, RIB, { w: 1.9, gloss: 1, shadow: 0.4 });
};
const frostArt: HazardArt = {
  kind: 'frost',
  recipes: {
    // Satin, where there was cotton: long threads, all lying the same way, giving out before they get to the edge.
    'frost/satin': (e) => {
      for (let y = -45; y <= 45; y += 2.3) {
        const v = Math.abs(y) / 47, reach = 178 * (1 - v ** 2.4) - e.rnd() * 26;
        for (let x = -6 + e.rnd() * 9 + v * 10; x < reach; ) {
          const l = 16 + e.rnd() * 26, u = x / 178;
          if (e.rnd() > u * 0.5 + v * v * 0.55) e.line(x, y + (e.rnd() - 0.5) * 1.6, Math.min(x + l, reach), y + (e.rnd() - 0.5) * 1.6, ICE(clamp01(0.62 + v * 0.3 + (e.rnd() - 0.5) * 0.35)), { w: 2.5, gloss: 1, shadow: 0.08 });
          x += l + 1 + e.rnd() * 5;
        }
      }
    },
    'frost/patch': (e) => {
      for (let y = -44; y <= 44; y += 2.3) {
        const h = Math.sqrt(Math.max(0, 1 - (y / 46) ** 2)) * 46;
        for (let x = -h + e.rnd() * 14; x < h - 4; ) {
          const l = 12 + e.rnd() * 22, v = Math.hypot(x + l / 2, y) / 46;
          if (e.rnd() > v * v * 0.6) e.line(x, y + (e.rnd() - 0.5) * 1.6, Math.min(x + l, h + e.rnd() * 5), y + (e.rnd() - 0.5) * 1.6, ICE(clamp01(0.62 + v * 0.3 + (e.rnd() - 0.5) * 0.35)), { w: 2.5, gloss: 1, shadow: 0.08 });
          x += l + 1 + e.rnd() * 5;
        }
      }
    },
    'frost/a': (e) => fern(e, -6, 66, 44, 40, 1),
    'frost/b': (e) => fern(e, -4, 62, 40, 32, 5),
    'frost/c': (e) => fern(e, -4, 58, 31, 5, 9),
    'frost/flake': (e) => {
      e.stem(S.pts(-7, 0, 7, 0), RIB, { w: 1.7, gloss: 1, shadow: 0.4 });
      for (const [x, d, l] of [[-3.4, 1, 5], [0.4, -1, 5.6], [3.6, 1, 3.6]] as const) e.line(x, 0, x + l * 0.62, d * l * 0.78, ICE(0.3), { w: 1.2, gloss: 0.9, shadow: 0.25 });
    },
  },
  draw: (g, h, t, w) => {
    const len = h.data, dx = h.x2 - h.x, dy = h.y2 - h.y;
    if (len < 6) return;
    const a = Math.atan2(dy, dx), c = Math.cos(a), s = Math.sin(a), hold = holding(h, t, w), dim = giveWay(w, h.x + dx * 0.5, h.y + dy * 0.5) * hold.k;
    // Shaken off: it goes up in bits, and has grown back before you have finished looking.
    const u = (t - hold.at) / 0.6;
    if (u < 1) for (let i = 0; i < 5; i++) {
      const q = hash1(h.id * 11 + i * 5), r = hash1(h.id * 3 + i * 17) - 0.5, d = len * (0.16 + q * 0.7);
      g.part('frost/flake', c * d - s * r * 62, s * d + c * r * 62 - Math.sin(u * Math.PI) * (16 + q * 22), q * TAU + u * r * 9, 0.7 + q * 0.6, undefined, { a: clamp01((1 - u) * 2.2) });
    }
    if (dim < 0.02) return;
    // Grows a length at a time, and each length opens as it comes.
    const at = (d: number): [number, number] => [c * d, s * d], up = h.id % 2 ? 1 : -1;
    g.part('frost/satin', 0, 0, a, Math.max(0.12, len / 170), (0.45 + 0.55 * clamp01(len / 90)) * up, { a: 0.62 * clamp01(len / 40) * dim });
    (['frost/a', 'frost/b', 'frost/c'] as const).forEach((p, i) => {
      const k = clamp01((len - i * 58) / 62);
      if (k <= 0) return;
      const q = at(i * 58);
      g.part(p, q[0], q[1], a, k, (0.4 + 0.6 * k) * ((h.id + i) % 2 ? 1 : -1), { a: (0.55 + 0.4 * k) * dim });
    });
  },
};
const rimeArt: HazardArt = {
  kind: 'rime',
  recipes: {
    'frost/star': (e) => {
      for (let i = 0; i < 6; i++) {
        const t: { x: number; y: number; r: number } = { x: 0, y: 0, r: (i / 6) * TAU + 0.2 };
        const c = Math.cos(t.r), s = Math.sin(t.r), l = 38 + hash1(i * 5) * 7;
        e.stem(S.pts(0, 0, c * l, s * l), RIB, { w: 1.6, gloss: 1, shadow: 0.35 });
        for (let j = 1; j < 6; j++) for (const d of [-0.95, 0.95]) {
          const v = j / 6, q = (1 - v * 0.75) * 14;
          e.line(c * l * v, s * l * v, c * l * v + Math.cos(t.r + d) * q, s * l * v + Math.sin(t.r + d) * q, ICE(0.2 + v * 0.5), { w: 1.1, gloss: 0.9, shadow: 0.25 });
        }
      }
    },
  },
  draw: (g, h, _t, w) => {
    const k = smoothstep(0, 0.35, h.t) * smoothstep(h.dur, h.dur - 1.2, h.t), s = (h.r / 44) * (0.5 + 0.5 * k), dim = giveWay(w, h.x, h.y);
    if (k <= 0) return;
    g.part('frost/patch', 0, 0, h.id, s, s * 0.95, { a: 0.5 * k * dim });
    g.part('frost/star', 0, 0, h.id * 1.7, s, s, { a: 0.85 * k * dim });
  },
};

// ------------------------------------------------------------------ what comes up afterwards

/** January's flowers, for wherever it has stopped being quite so cold. */
const FLOWERS: Record<string, Recipe> = {
  'kitchen/snowdrop': (e) => {
    for (const [x, h, l] of [[-7, 21, -4], [6, 18, 5], [0, 26, 2]] as const) snowdrop(e, x, 11 + (x ? -1 : 1), h, l);
  },
  // Seen from above, wide open: it only opens if there is sun.
  'kitchen/crocus': (e) => {
    for (const [a, l] of [[2.5, 15], [0.5, 14], [1.7, 13], [3.6, 12]] as const) e.satinPath(S.curve(S.pts(0, 3, Math.cos(a) * l * 0.6, 3 + Math.sin(a) * l * 0.5, Math.cos(a) * l, 3 + Math.sin(a) * l * 0.8)), (t) => 2.6 * (1 - t * 0.8), (_x, _y, r) => mix(0x6d8f63, 0x92ae86, r), { w: 1.1, gloss: 0.4, shadow: 0.4 });
    for (const [o, r, w, hi, lo] of [[0.5, 11.5, 7, 0xb9a6dc, 0x7f6bb4], [1.02, 9.5, 6.2, 0xd8caf0, 0x9584c6]] as const) for (let i = 0; i < 3; i++) {
      const a = o + (i / 3) * TAU;
      e.satin(S.leaf(Math.cos(a) * 1.6, Math.sin(a) * 1.6 - 1, r, w, a, 0.6), (x, y, q) => mix(lo, hi, clamp01(Math.hypot(x, y + 1) / 12 + (q - 0.5) * 0.3)), a + 0.2, { w: 1.2, gloss: 0.7, shadow: 0.5 });
    }
    for (const [x, y] of [[0, -3], [-1.4, -0.4], [1.5, -0.6]] as const) e.knot(x, y, 1.5, 0xe9a43c, { gloss: 0.6 });
  },
  // Flowers on bare wood, because it could not wait for the leaves.
  'kitchen/jasmine': (e) => {
    const w = S.curve(S.pts(-15, 9, -6, 4, 3, 0, 14, -10));
    e.stem(w, 0x6f8f5e, { w: 1.7, shadow: 0.5 });
    e.stem(S.curve(S.pts(-3, 3, -2, -4, -5, -11)), 0x6f8f5e, { w: 1.4, shadow: 0.5 });
    for (const [x, y] of [[-14, 8.4], [9, -5]] as const) e.satin(S.leaf(x, y, 3.4, 2, -2.2), 0xb9704a, 0.4, { w: 1 });
    for (const [x, y, r] of [[-5, -12, 6.6], [4, -1.4, 7.2], [14, -11, 6], [-8, 5, 5.4]] as const) e.flower(x, y, r, (px, py, q) => mix(0xf7e6a0, 0xe6b740, clamp01(Math.hypot(px - x, py - y) / r * 0.7 + (q - 0.5) * 0.4)), 0xc98f2c, 6, { w: 1.2, gloss: 0.6, shadow: 0.4 });
  },
  'kitchen/blades': (e) => {
    for (const [x, k, h] of [[-6, -0.42, 17], [-3, -0.16, 22], [1, 0.08, 19], [4, 0.3, 21], [7, 0.56, 14]] as const) e.satinPath(S.curve(S.pts(x * 0.5, 10, x * 0.5 + k * h * 0.3, 10 - h * 0.55, x * 0.5 + k * h, 10 - h)), (t) => 3 * (1 - t * 0.85), (_x, y, r) => shade(mix(0x9ab98c, 0x5f8058, clamp01((y + 12) / 22)), (r - 0.5) * 0.08), { w: 1.2, gloss: 0.5, shadow: 0.45 });
  },
};
/** The frost is gone from here for good, and look. */
const thawArt: HazardArt = {
  kind: 'thaw',
  recipes: FLOWERS,
  draw: (g, h, t, w) => {
    // They duck, when the floor goes.
    const r = hash1(h.id * 3 + 1), m = r < 0.4 ? 3 : 2, hold = holding(h, t, w);
    for (let i = 0; i < m; i++) {
      const q = hash1(h.id * 7 + i * 13), u = clamp01((h.t - 0.15 - i * 0.16 - q * 0.3) / 0.5);
      if (u <= 0) continue;
      const kind = q < 0.62 ? 'kitchen/snowdrop' : q < 0.8 ? 'kitchen/crocus' : 'kitchen/blades', s = (0.72 + hash1(h.id + i * 5) * 0.34) * (u < 1 ? u * (1 + 0.5 * Math.sin(u * Math.PI)) : 1) * (0.3 + 0.7 * hold.k);
      g.part(kind, (i - (m - 1) / 2) * 26 + (r - 0.5) * 14, (hash1(h.id * 5 + i) - 0.5) * 22, wave(t, 1.3, h.x + i * 2) * 0.04, s, s);
    }
  },
};

// ------------------------------------------------------------------ furniture

const IRON: Rgb = 0x333b4e, CREAM: Rgb = 0xe0d6ba, BRASS: Rgb = 0xb99a58, OAK: Rgb = 0xa57d56, LEAD: Rgb = 0x8a92a3;
/** A turned stick of wood along a path. */
const stick = (e: Emb, p: S.Shape, w: number, c: Rgb = OAK, o = { shadow: 0.8 }): void => {
  e.satinPath(p, w + 1.6, shade(c, -0.2), { w: 1.5, ...o });
  e.satinPath(p, w, (_x, _y, r) => shade(c, (r - 0.5) * 0.1), { w: 1.4, gloss: 0.5, shadow: 0.15, slant: 0.5 });
  e.back(p, shade(c, 0.12), { w: 1, len: 7, shadow: 0 });
};
/** Pipe: dark at the edges, light down one side. */
const tube = (e: Emb, p: S.Shape, w: number, c: Rgb): void => {
  e.satinPath(p, w + 1.8, shade(c, -0.26), { w: 1.6, shadow: 0.8 });
  e.satinPath(p, w, (_x, _y, r) => shade(c, (r - 0.5) * 0.05), { w: 1.5, gloss: 1, shadow: 0.1 });
};

const STOVE_LIGHT: [radius: number, color: Rgb, k: number] = [170, 0xffb868, 0.7];
/** Most of the warmth is on the floor in front of it. */
const HEARTH_LIGHT: [radius: number, color: Rgb, k: number] = [420, 0xffb466, 1.3];
/** What a mended place gives off. */
const EMBER_LIGHT: [radius: number, color: Rgb, k: number] = [340, 0xffc987, 0.5];
const stoveArt: PropArt = {
  id: 'stove', shadow: 1.25, light: STOVE_LIGHT,
  recipes: {
    'stove/flue': (e) => {
      tube(e, S.pts(0, -38, 0, -108), 15, IRON);
      e.satinPath(S.pts(-3.4, -42, -3.4, -106), 2, 0x76809a, { w: 1.2, gloss: 1, shadow: 0 });
      for (const y of [-46, -78]) e.satinPath(S.curve(S.pts(-9.4, y - 1, 0, y + 1.6, 9.4, y - 1)), 5, 0x4d566e, { w: 1.3, gloss: 0.9 });
    },
    'stove/body': (e) => {
      for (const x of [-35, 27]) e.fabric(S.blob(S.pts(x, 26, x + 8, 26, x + 9, 35, x - 1, 35), 4), { color: IRON, weave: Weave.Leather, puff: 3, lift: 1, shadow: 0.9 });
      e.fabric(S.rect(-43, -29, 86, 60, 7), { color: CREAM, weave: Weave.Silk, puff: 10, lift: 1.05, gloss: 0.9, shadow: 0.95, pitch: 1.9 });
      // Hotplates.
      e.fabric(S.blob(S.pts(-46, -27, -42, -44, -30, -48, 30, -48, 42, -44, 46, -27, 0, -24), 5), { color: IRON, weave: Weave.Felt, puff: 6, lift: 1, gloss: 1, shadow: 0.7 });
      for (const x of [-20, 20]) {
        e.fabric(S.ellipse(x, -36.6, 14, 6.6), { color: 0x9aa0ab, weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 1, shadow: 0.7, pitch: 1.2 });
        e.stem(S.ellipse(x, -36.6, 10, 4.4), 0x6d727e, { w: 1, closed: true, shadow: 0 });
      }
      // Fire door.
      e.fabric(S.rect(-37, -16, 35, 28, 4), { color: IRON, weave: Weave.Felt, puff: 4, lift: 1.1, gloss: 0.8, shadow: 0.8 });
      e.satin(S.rect(-32.5, -11.6, 26, 18.6, 4), (_x, y, r) => mix(0x2a1c18, 0x8a5426, clamp01((y + 12) / 18 + (r - 0.5) * 0.3)), 0, { w: 1.6, shadow: 0.2, gloss: 0.2 });
      e.satinPath(S.pts(-4.8, -7, -4.8, 3), 3, BRASS, { w: 1.2, gloss: 1 });
      // Ash pit.
      e.fabric(S.rect(-37, 15, 35, 11.6, 3), { color: shade(CREAM, -0.05), weave: Weave.Silk, puff: 3, lift: 1, gloss: 0.8, shadow: 0.7, pitch: 1.6 });
      for (let i = 0; i < 4; i++) e.satinPath(S.pts(-31 + i * 5.4, 18.4, -31 + i * 5.4, 23), 2.2, 0x37313c, { w: 1.1, shadow: 0 });
      e.button(-8, 20.8, 2.8, BRASS, 2, 0.4, null, { gloss: 1 });
      // Oven.
      e.fabric(S.rect(2.4, -16, 35, 42.6, 4), { color: shade(CREAM, 0.02), weave: Weave.Silk, puff: 5, lift: 1.05, gloss: 0.9, shadow: 0.8, pitch: 1.9 });
      e.stem(S.rect(6, -12.4, 27.8, 35.4, 3), shade(CREAM, -0.13), { w: 1.2, closed: true, shadow: 0.1 });
      e.button(12.4, 16, 4.6, 0xf1ead9, 2, 1.2, null, { shadow: 0.7 });
      e.line(12.4, 16, 14.8, 13.2, 0x4a4552, { w: 1 });
      for (const [x, y, r] of [[-41, 8, 1.8], [39.6, 26, 2], [36, -27, 1.6]] as const) e.knot(x, y, r, 0x544a4c, { shadow: 0.1, gloss: 0.2 });
      // The rail, and whatever is drying on it.
      e.satinPath(S.pts(-42, -21.6, 42, -21.6), 3.4, (x, _y, r) => shade(mix(0xd9bd78, 0x8d7440, Math.abs(x) / 50), (r - 0.5) * 0.08), { w: 1.2, gloss: 1, shadow: 0.8 });
      const cloth = S.blob(S.pts(13, -23.4, 23, -24, 33.4, -23.4, 34.4, -8, 33.8, 8.4, 24, 6.4, 13.4, 8.8, 12.2, -8), 5);
      e.fabric(cloth, { color: 0xeee6d2, print: Print.Gingham, color2: 0x7f9fc0, scale: 7, puff: 4, lift: 0.9, shadow: 0.9, pitch: 1.1 });
      for (const x of [18, 28.4]) e.stem(S.curve(S.pts(x, -22, x + 1, -8, x - 0.6, 6)), 0xc9c4ba, { w: 1.1, shadow: 0.35 });
      e.run(S.curve(S.pts(13.6, 5.6, 24, 3.4, 33.4, 5.4)), 0x4f7aa6, { w: 1.1, len: 2.4, gap: 1.5, shadow: 0.1 });
    },
    'stove/flame': (e) => {
      e.satin(S.blob(S.pts(0, -17, 2.6, -9, 5.2, -3, 3.4, 2, -3.4, 2, -5.2, -3, -2, -8), 5), (_x, y, r) => mix(0xf6d27e, 0xdb8a34, clamp01((-y) / 16 + (r - 0.5) * 0.4)), 1.4, { w: 1.4, gloss: 0.3, shadow: 0 });
      e.satin(S.leaf(0, 2, 9, 4.6, -Math.PI / 2, 0.3), 0xfdf0c4, 1.5, { w: 1.2, shadow: 0, gloss: 0.3 });
    },
    'stove/bars': (e) => {
      for (let i = 0; i < 4; i++) e.satinPath(S.pts(-28.4 + i * 6, -11.8, -28.4 + i * 6, 7), 1.9, 0x2b2832, { w: 1.1, shadow: 0.5, gloss: 0.7 });
      e.satinPath(S.pts(-32, -1.6, -7, -1.6), 1.7, 0x2b2832, { w: 1.1, shadow: 0.5, gloss: 0.7 });
    },
    'stove/pan': (e) => {
      stick(e, S.pts(-11, -4, -29, -8.6), 3, 0x57484a);
      e.fabric(S.blob(S.pts(-13, -7, 13, -7, 12, 4, 0, 7.4, -12, 4), 6), { color: 0x6f8fae, weave: Weave.Silk, puff: 7, lift: 1.1, gloss: 1, shadow: 0.9, pitch: 1.2 });
      e.stem(S.curve(S.pts(-12.8, -6.4, 0, -3, 12.8, -6.4)), 0xe6edf4, { w: 1.8 });
    },
    'stove/lid': (e) => {
      e.fabric(S.blob(S.pts(-13, 0, -9, -4.6, 0, -6.4, 9, -4.6, 13, 0, 0, 3), 5), { color: 0x7f9dba, weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 1, shadow: 0.8, pitch: 1.2 });
      e.button(0, -6.4, 2.8, 0x3a3648, 2, 0.4, null);
    },
  },
  draw: (g, p, t) => {
    const fire = n(p, 'fire') || 0.5, roar = n(p, 'roar'), fl = wave(t, 9.1) * 0.5 + wave(t, 14.7, 2) * 0.3 + wave(t, 23, 4) * 0.2, wob = wave(p.wobble, 16) * p.wobble * 0.03;
    const dark = 1 - n(p, 'day') * 0.78;
    STOVE_LIGHT[2] = (0.45 + 0.4 * fire + fl * 0.05) * (0.5 + 0.5 * dark) + roar * 0.7;
    HEARTH_LIGHT[0] = 330 + 190 * fire + 90 * roar + fl * 10;
    HEARTH_LIGHT[2] = (0.8 + 1.5 * fire + fl * 0.09) * dark + roar * 0.9;
    EMBER_LIGHT[2] = 0.22 + 0.34 * dark;
    g.part('stove/flue', 0, 0, wob);
    g.part('stove/body', 0, 0, wob);
    for (let i = 0; i < 5; i++) {
      const s = (0.5 + fire * 0.5 + roar * 0.35) * (0.72 + 0.28 * wave(t, 8 + i * 1.3, i * 1.9));
      g.part('stove/flame', -28 + i * 4.5, 5.4, wave(t, 6, i) * 0.14, 0.85, s, { glow: 1.1 + fl * 0.2 + roar * 0.8 });
    }
    g.part('stove/bars', 0, 0, wob);
    g.part('stove/pan', -20, -42);
    const lift = Math.max(0, wave(t, 13)) * Math.max(0, wave(t, 0.9)) * (1 + fire) * 1.6;
    g.part('stove/lid', -20, -49 - lift, wave(t, 13) * 0.05 * lift);
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.36 + i / 3) % 1;
      g.part('supper/wisp', -20 + (i - 1) * 7 + wave(t, 1.6, i) * 2, -53 - u * 24, wave(t, 1.4, i * 2) * 0.2, 0.8, 0.6 + u * 0.5, { a: Math.sin(u * Math.PI) * 0.6, glow: 0.12 });
    }
  },
};

const chairArt: PropArt = {
  id: 'chair', shadow: 1.1,
  recipes: {
    'prop/chair': (e) => {
      for (const s of [-1, 1]) stick(e, S.pts(s * 12, 13, s * 11.4, -12, s * 13.6, -47), 4.4);
      for (const [y, k] of [[-41, 2.4], [-31, 1.8], [-21.4, 1.2]] as const) stick(e, S.curve(S.pts(-12.6, y, 0, y - k, 12.6, y)), 5.4, 0xb08a62);
      for (const s of [-1, 1]) e.knot(s * 13.8, -48.6, 3, 0xb08a62);
      for (const s of [-1, 1]) stick(e, S.pts(s * 15, 4, s * 16.4, 23), 4.8);
      stick(e, S.pts(-15.4, 13.6, 15.4, 13.6), 2.8);
      const c = S.blob(S.pts(-17.6, -4, -14.4, -13, 0, -14.6, 14.4, -13, 17.6, -4, 17.8, 3.6, 0, 7.6, -17.8, 3.6), 6);
      e.fabric(c, { color: 0xeadfbe, print: Print.Gingham, color2: 0xc9a24e, scale: 7.4, puff: 9, lift: 1, shadow: 0.85, pitch: 1.2 });
      e.blanket(c, 0xf6eed6, { w: 1.1, depth: 3, spacing: 4.4 });
      e.button(0, -4, 2.4, 0xb98f45, 2, 0.4, 0xf6eed6);
      for (const s of [-1, 1]) for (const a of [0.4, 2.2]) e.line(s * 12, -14, s * 12 + Math.cos(a) * 6, -14 + Math.sin(a) * 7, 0xeadfbe, { w: 1.5 });
    },
  },
  draw: (g, p, t) => g.part('prop/chair', 0, -2, Math.sin(p.wobble * 16) * p.wobble * 0.2 + (p.yank ? t * 11 : 0)),
};

const plateArt: PropArt = {
  id: 'plate', shadow: 0.95,
  recipes: {
    'prop/plate': (e) => {
      e.fabric(S.ellipse(0, 0, 18, 14, 0, 36), { color: CHINA, weave: Weave.Silk, puff: 5, lift: 1.05, gloss: 0.95, shadow: 0.9, pitch: 1.4 });
      e.stem(S.ellipse(0, 0, 16.6, 12.7, 0, 36), BLUE, { w: 1.6, closed: true, shadow: 0.15 });
      e.back(S.ellipse(0, 0.4, 12, 8.9, 0, 30), 0x9db4d0, { w: 0.9, closed: true, shadow: 0.05 });
      e.stem(S.curve(S.pts(-7, 3.6, -1, 2, 7, 3.4)), BLUE, { w: 1, shadow: 0.05 });
      e.satin(S.blob(S.pts(-3.6, 0.6, -1, -3.2, 3, -3.4, 4, -1, 1, 1.8), 5), 0x6f90bb, 0.4, { w: 0.9, shadow: 0.05 });
      e.satin(S.leaf(-3, 0.4, 5.6, 2.4, 2.8), BLUE, 0.2, { w: 0.8, shadow: 0.05 });
      for (const [x, y, a] of [[-5, 3, -2.4], [5.6, 3, -0.8], [6.6, 3.2, 0.7]] as const) e.satin(S.leaf(x, y, 4, 2, a), 0x7f9cc4, a, { w: 0.8, shadow: 0.05 });
    },
  },
  draw: (g, p, t) => g.part('prop/plate', 0, 0, Math.sin(p.wobble * 22) * p.wobble * 0.3 + (p.yank ? t * 15 : 0), 1, 1 - Math.abs(Math.sin(p.wobble * 22)) * p.wobble * 0.12),
};

const pipeArt: PropArt = {
  id: 'pipe', shadow: 0.9,
  recipes: {
    'pipe/pipe': (e) => {
      e.fabric(S.ellipse(0, 16, 14, 6.4), { color: 0x6c7484, weave: Weave.Silk, puff: 4, lift: 1, gloss: 0.9, shadow: 0.9 });
      const p = S.curve(S.pts(0, 16, 0, -20, 0, -40, 3, -50, 12, -54, 20, -50));
      tube(e, p, 11, LEAD);
      e.satinPath(S.curve(S.pts(-2.8, 14, -2.8, -20, -2.8, -42)), 2, 0xd3d9e2, { w: 1.1, gloss: 1, shadow: 0 });
      // Lagged with whatever there was.
      for (let i = 0; i < 5; i++) {
        const y = 7 - i * 9.4;
        e.fabric(S.pts(-8.4, y - 3, 8.4, y - 6.4, 8.4, y + 2.4, -8.4, y + 5.6), { color: i % 2 ? 0xb49a75 : 0xa38a6a, weave: Weave.Burlap, puff: 3, lift: 1, shadow: 0.7, pitch: 1.4 });
      }
      for (const y of [-26, -7, 5]) e.stem(S.curve(S.pts(-8.6, y + 1, 0, y - 1.4, 8.6, y - 3)), 0xe6dcc4, { w: 1.3 });
      e.satin(S.leaf(8, -6, 9, 3.6, 0.7), 0xe6dcc4, 0.4, { w: 1.1 });
      // The tap.
      tube(e, S.curve(S.pts(17, -51, 23, -47, 24, -39)), 7.6, BRASS);
      e.satinPath(S.pts(19.4, -54, 19.4, -61), 3.4, 0x9a8048, { w: 1.2, gloss: 1 });
      e.satinPath(S.pts(12.6, -62, 26.2, -62), 4, BRASS, { w: 1.2, gloss: 1, shadow: 0.7 });
      for (const x of [12.4, 26.4]) e.knot(x, -62, 2.8, 0xcdb06c, { gloss: 1 });
    },
    'pipe/ice': (e) => {
      const ice = (x: number, l: number, w: number): void => {
        const q = S.leaf(x, 0, l, w, Math.PI / 2, 0.12);
        e.fabric(S.offset(q, 0.8), { color: 0x5b6f93, weave: Weave.Silk, puff: 1, lift: 0.6, shadow: 0.8 });
        e.satin(q, (px, y, r) => mix(0xf4faff, 0x9dbbd8, clamp01(y / l * 0.7 + Math.abs(px - x) / w + (r - 0.5) * 0.4)), 1.3, { w: 1.3, gloss: 1, shadow: 0.1 });
      };
      ice(-4, 15, 5);
      ice(4.4, 12, 4.4);
      ice(0, 30, 8);
    },
  },
  draw: (g, p, t) => {
    const dry = n(p, 'dry'), wob = Math.sin(p.wobble * 20) * p.wobble * 0.06, k = dry > 0 ? smoothstep(9, 1, dry) : 1;
    g.part('pipe/pipe', 0, 0, wob);
    g.part('pipe/ice', 24, -36, wob * 1.5, 0.5 + 0.5 * k, k);
    const u = (n(p, 'drip') / 3.4 - 0.72) / 0.28;
    if (dry <= 0 && u > 0) g.part('drip/bead', 24, -6 + u * u * 34, 0, 0.9, 1.3, { a: clamp01(u * 5) });
    void t;
  },
};

const doorArt: PropArt = {
  id: 'door', shadow: 0,
  recipes: {
    'door/hall': (e) => {
      e.satin(S.rect(-25, -90, 50, 108), (x, y, r) => mix(mix(0x15161f, 0x2b3142, clamp01((x + 25) / 50)), 0x8795ab, clamp01((y + 4) / 26) * 0.55 + (r - 0.5) * 0.08), 0, { w: 2.4, gloss: 0.2, shadow: 0.2, len: 60 });
    },
    'door/frame': (e) => {
      const paint = { weave: Weave.Felt, puff: 3.4, lift: 1, shadow: 0.85, gloss: 0.5 };
      for (const x of [-34, 25]) e.fabric(S.rect(x, -94, 9.4, 113, 1.5), { color: 0xd8d2c2, ...paint });
      e.fabric(S.rect(-38, -102, 76, 11, 2), { color: 0xe0dacb, ...paint });
      e.back(S.pts(-36, -93.4, 36, -93.4), 0xa39d92, { w: 1, shadow: 0 });
      // How tall she was. It stops at fifteen.
      [12, 5, -1, -7.4, -13, -19, -24, -29.6, -34.6, -38.6, -42, -44.4].forEach((y, i) => {
        e.line(26.4, y, 31.4 - (i % 3), y - 0.3, 0x6d6a78, { w: 0.8, shadow: 0, gloss: 0 });
        if (i % 2 === 0) e.line(32.2, y - 1.4, 32.6, y + 0.8, 0x8a8694, { w: 0.7, shadow: 0, gloss: 0 });
      });
    },
    // Hinged on the left at the origin.
    'door/leaf': (e) => {
      const C: Rgb = 0x7f9a8e;
      e.fabric(S.rect(0, -106, 50, 106, 1.5), { color: C, weave: Weave.Felt, puff: 4, lift: 0.9, shadow: 0.9, gloss: 0.5 });
      for (const [x, y, w, h] of [[6, -99, 16.6, 42], [27.4, -99, 16.6, 42], [6, -47, 16.6, 39], [27.4, -47, 16.6, 39]] as const) {
        e.fabric(S.rect(x, y, w, h, 1), { color: shade(C, -0.045), weave: Weave.Felt, puff: 3, lift: -0.7, shadow: 0, gloss: 0.4 });
        e.stem(S.rect(x, y, w, h, 1), shade(C, 0.1), { w: 1, closed: true, shadow: 0.2 });
      }
      e.fabric(S.rect(42.4, -58, 5, 12, 1.4), { color: BRASS, weave: Weave.Silk, puff: 1.6, lift: 1, gloss: 1, shadow: 0.5 });
      e.button(45, -52, 3.4, 0xcdb06c, 2, 0.5, null, { gloss: 1, shadow: 0.9 });
      // A hook with nothing on it.
      e.satinPath(S.curve(S.pts(25, -92, 25, -86, 28.4, -84.6, 29.4, -88)), 2, BRASS, { w: 1, gloss: 1, shadow: 0.6 });
    },
    'door/draught': (e) => {
      for (const [y, l, k] of [[-8, 30, 0], [0, 42, 1], [8, 26, 2]] as const) e.run(S.curve(S.pts(0, y, l * 0.35, y - 4 + k, l * 0.7, y + 3, l, y - 1)), 0xdfe9f4, { w: 1.4, len: 4, gap: 3, shadow: 0.1 });
    },
  },
  draw: (g, p, t) => {
    const shut = n(p, 'shut'), wob = Math.sin(p.wobble * 20) * p.wobble * 0.03, k = shut > 0 ? shut + (shut >= 1 ? 0 : 0) : 0.36 + wave(t, 0.8, p.id) * 0.04;
    g.part('door/hall', 0, 24, wob);
    if (!shut) for (let i = 0; i < 3; i++) {
      const u = (t * 0.55 + i / 3) % 1;
      g.part('door/draught', 6 + u * 16 - i * 4, 34 + u * 62, 1.35 + (i - 1) * 0.22, 0.8 + u * 0.3, 1, { a: Math.sin(u * Math.PI) * 0.55, glow: 0.1 });
    }
    g.part('door/leaf', -25, 42, wob, k, 1);
    g.part('door/frame', 0, 24, wob);
  },
};

const phoneArt: PropArt = {
  id: 'telephone', shadow: 1,
  recipes: {
    'phone/table': (e) => {
      stick(e, S.pts(0, -4, 0, 18), 6, 0x7d5a44);
      for (const s of [-1, 1]) stick(e, S.curve(S.pts(0, 12, s * 8, 16, s * 15, 23)), 4, 0x7d5a44);
      e.fabric(S.ellipse(0, -8, 28, 12, 0, 36), { color: 0x8d6648, weave: Weave.Felt, puff: 5, lift: 1, shadow: 0.9, gloss: 0.6 });
      e.stem(S.ellipse(0, -8, 26, 10.6, 0, 36), 0x634634, { w: 1.2, closed: true, shadow: 0.1 });
      e.satin(S.ellipse(1, -9, 19, 7.4, 0, 30), 0xeee6d6, 0.2, { w: 1.6, gloss: 0.3, shadow: 0.4 });
      for (let i = 0; i < 18; i++) e.knot(1 + Math.cos((i / 18) * TAU) * 19.4, -9 + Math.sin((i / 18) * TAU) * 7.8, 1.5, 0xeee6d6, { shadow: 0.4 });
      // The number, in pencil, on a card.
      e.fabric(S.pts(-26, -10, -14, -12.4, -12.8, -6.8, -24.8, -4.6), { color: 0xf3ecdc, weave: Weave.Felt, puff: 1, lift: 0.6, shadow: 0.7 });
      e.run(S.pts(-23.4, -7.8, -15, -9.4), 0x6d6a78, { w: 0.8, len: 1.2, gap: 0.8, shadow: 0 });
    },
    'phone/phone': (e) => {
      e.fabric(S.blob(S.pts(-15, 3, -11, -9, -6, -14, 6, -14, 11, -9, 15, 3, 0, 6.4), 6), { color: 0x2b2833, weave: Weave.Silk, puff: 9, lift: 1.15, gloss: 1, shadow: 0.9, pitch: 1.4 });
      e.button(0, -3.4, 7, 0xe6e0d2, 4, 0.78, null, { shadow: 0.5 });
      for (let i = 0; i < 9; i++) e.knot(Math.cos(-0.6 + i * 0.6) * 5.2, -3.4 + Math.sin(-0.6 + i * 0.6) * 5.2, 0.8, 0x4a4552, { shadow: 0 });
    },
    'phone/receiver': (e) => {
      e.satinPath(S.curve(S.pts(-15, -1, -10, -7.4, 0, -9, 10, -7.4, 15, -1)), 6.4, 0x17141d, { w: 1.6, shadow: 0.9 });
      e.satinPath(S.curve(S.pts(-15, -1, -10, -7.4, 0, -9, 10, -7.4, 15, -1)), 4.4, (_x, y, r) => shade(0x3d3947, -y * 0.008 + (r - 0.5) * 0.04), { w: 1.4, gloss: 1, shadow: 0 });
      for (const s of [-1, 1]) e.fabric(S.ellipse(s * 15, 0.6, 5, 4), { color: 0x2b2833, weave: Weave.Silk, puff: 4, lift: 1.1, gloss: 1, shadow: 0.7 });
    },
  },
  // It does not ring.
  draw: (g, p) => {
    const k = p.wobble, b = Math.sin(k * 34) * k;
    g.part('phone/table', 0, 0);
    g.part('phone/phone', 1, -14, b * 0.04);
    g.part('phone/receiver', 1, -26 - Math.abs(b) * 2, b * 0.09);
  },
};

// ------------------------------------------------------------------ weather, inside

/** Decorations live a long way off so that they sort beneath or above everybody. */
const airArt = (id: string, recipes: Record<string, Recipe>, draw: PropArt['draw'], light?: PropArt['light']): PropArt => ({ id, recipes, draw, shadow: 0, ...(light ? { light } : {}) });
const moonlight = airArt('kitchen-moon', {
  // One window, four panes, with ferns in the corners.
  'kitchen/window': (e) => {
    for (const [x, y] of [[-31, -45], [2, -45], [-31, 2], [2, 2]] as const) e.fabric(S.pts(x, y, x + 29, y, x + 29, y + 43, x, y + 43), { color: 0xc4d8f6, weave: Weave.Felt, puff: 0, lift: 0, shadow: 0, fray: 1.6, pitch: 6 });
  },
}, (g, p) => g.part('kitchen/window', -p.x + n(p, 'wx'), -p.y + n(p, 'wy'), n(p, 'wa'), 3.1, 3.5, { a: 0.13, glow: 0.42 }));
const breath = airArt('kitchen-breath', {}, (g, p, t, w) => {
  const q = w.player, u = (t % 2.6) / 1.5;
  if (u >= 1 || q.state === 'dead' || w.cleared || !n(p, 'cold')) return;
  const s = Math.cos(q.aim) < 0 ? -1 : 1;
  g.part('kettle/puff', q.x - p.x + s * (12 + u * 20), q.y - p.y - 20 - u * 9, t * 0.5, 0.18 + u * 0.55, 0.18 + u * 0.55, { a: 0.42 * Math.sin(Math.min(1, u * 1.15) * Math.PI) * n(p, 'cold') });
});
const ember = airArt('kitchen-ember', {}, () => undefined, EMBER_LIGHT);
const hearth = airArt('kitchen-hearth', {}, () => undefined, HEARTH_LIGHT);

const shards: HazardArt = {
  kind: 'shards',
  recipes: {
    'prop/shards': (e) => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + hash1(i) * 0.5, r = 10 + hash1(i * 3) * 18, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8, s = 3.4 + hash1(i * 5) * 4;
        e.fabric(S.ngon(x, y, s, 3 + (i % 2), a), { color: CHINA, weave: Weave.Silk, puff: 1.6, lift: 1, gloss: 0.9, shadow: 0.6, pitch: 1.4 });
        if (i % 2) e.line(x - s * 0.5, y, x + s * 0.4, y + 1, BLUE, { w: 1, shadow: 0 });
      }
    },
  },
  // China; or, for a chair, kindling.
  draw: (g, h) => g.part('prop/shards', 0, 0, h.id, h.data ? 1.15 : 1, h.data ? 0.8 : 1, h.data ? { a: clamp01((h.dur - h.t) * 1.5), r: 0.82, g: 0.6, b: 0.4 } : { a: clamp01((h.dur - h.t) * 1.5) }),
};


export const KITCHEN_ART: ArtPack = {
  creatures: [...Object.keys(SPELL).map(wordArt), dripArt, kettleArt, shoulderArt, wishArt, supperArt, silenceBody],
  props: [stoveArt, chairArt, plateArt, pipeArt, doorArt, phoneArt, moonlight, breath, ember, hearth, airArt('silence', {}, nibble)],
  hazards: [silenceArt, frostArt, rimeArt, thawArt, shards, { kind: 'warmth', recipes: {}, draw: () => undefined }],
  shots: [...([['well', 'W'], ['no', 'N'], ['so', 'S'], ['fine', 'F']] as const).map(([id, ch]): ShotArt => ({
    kind: `said-${id}`, turn: 'none', r: 10,
    recipe: (e) => {
      const g = GLYPH[ch]!, up = g.s.map((q) => ({ ...q, p: S.xf(q.p, { y: 9 }) }));
      for (const q of up) e.satinPath(q.p, 8.2, 0xf2f8ff, { w: 1.8, spacing: 1.3, closed: q.closed ?? false, shadow: 0.8, gloss: 0.4, jitter: 0.4 });
      for (const q of up) e.satinPath(q.p, 4.2, (_x, y, r) => shade(mix(0xa9cdea, 0x6f93bd, clamp01((y + 9) / 18)), (r - 0.5) * 0.05), { w: 1.4, closed: q.closed ?? false, shadow: 0.3, gloss: 0.8 });
    },
  })), {
    kind: 'drop', turn: 'aim', r: 7,
    recipe: (e) => {
      const d = S.blob(S.pts(-11, 0, -3, -4, 4, -6, 8, 0, 4, 6, -3, 4), 5);
      e.fabric(d, { color: 0xc3d9ef, weave: Weave.Silk, puff: 6, lift: 1.2, gloss: 1, shadow: 0.8, pitch: 1 });
      e.stem(d, 0x7f9cc4, { w: 1, closed: true, shadow: 0.2 });
      e.knot(3.6, -2.2, 1.1, 0xffffff);
    },
  }],
};
