// What Nell has left in the quilt since last night: blue-headed pins, stitches as long as Pocket, a needle still standing where she
// stopped, and the shadow of somebody leaning over. All of it is hers, so all of it is slate, or steel, or not there when you look up.
import { type Emb, Weave } from './emb.ts';
import * as S from './shape.ts';
import { mix, shade, type Rgb } from '../core/color.ts';
import { clamp01, dist, lerp } from '../core/math.ts';
import type { ArtPack } from './creatures/types.ts';
import type { Recipe } from '../gfx/atlas.ts';
import { BARS, BEGUN, BUN, HEAD, LEAN, SHADE } from '../content/letters.ts';

export const SLATE: Rgb = 0x56657f, SLATE_DARK: Rgb = 0x33405a, SLATE_LIGHT: Rgb = 0x93a1ba;
const STEEL = { light: 0xeaf0f6 as Rgb, base: 0xbac4d2 as Rgb, dark: 0x707d92 as Rgb };

/** Cotton with a bit of life in it. */
const dye = (x: number, y: number): Rgb => mix(SLATE, Math.sin(x * 0.31 + y * 0.23) > 0 ? SLATE_LIGHT : SLATE_DARK, 0.16 + 0.12 * Math.abs(Math.sin(x * 0.17 - y * 0.4)));

const holes = (e: Emb, pts: readonly (readonly [number, number])[]): void => {
  for (const [x, y] of pts) {
    e.knot(x, y, 3.4, 0xf3e6cf, { shadow: 0.2, lift: 0.4 });
    e.knot(x, y, 2.3, 0x1c1526, { shadow: 0, lift: 0.1 });
  }
};

/** Shoulders, neck, head, and what she does with her hair: as they fall on something when she leans over it from the far side, so the wrong way up. */
const head: Recipe = (e) => {
  const c = { color: 0x1a1226 as Rgb, weave: Weave.Felt, puff: 0, lift: 0, shadow: 0 };
  e.fabric(S.blob(S.pts(-92, -138, -90, -92, -76, -70, -44, -57, -18, -49, 18, -49, 44, -57, 76, -70, 90, -92, 92, -138), 5), c);
  e.fabric(S.blob(S.pts(-19, -56, 19, -56, 13.5, -42, 14.5, -20, -14.5, -20, -13.5, -42), 5), c);
  e.fabric(S.ellipse(0, 0, HEAD.rx, HEAD.ry, 0, 30), c);
  e.fabric(S.ellipse(BUN.x, BUN.y, BUN.r, BUN.r * 0.9, 0.3, 20), c);
  // It never all stays up.
  for (const [x, y, u, v] of [[15, 50, 23, 57], [-4, 52, -9, 60], [8, 54, 9, 62], [-25, 14, -33, 21], [26, 8, 33, 16]] as const) e.back(S.curve(S.pts(x, y, (x + u) / 2 + 2, (y + v) / 2, u, v)), 0x1a1226, { w: 1.5, shadow: 0 });
};

const recipes: Record<string, Recipe> = {
  // A dressmaker's pin with a blue glass head, seen from nearly above.
  'letter/pin': (e) => {
    e.line(3, 5, 12, 21, 0xb9c3cf, { w: 2.2, shadow: 1 });
    e.bead(0, 0, 8.4, 0x3f73b4, { shadow: 1 });
    e.bead(1.6, 2.2, 4.6, 0x5f9ad6, { shadow: 0 });
    e.bead(-2.6, -2.8, 2.4, 0xf1f8ff, { shadow: 0 });
  },
  'letter/spent': (e) => {
    e.line(3, 5, 12, 21, 0x7f8894, { w: 2.2, shadow: 1 });
    e.bead(0, 0, 8.2, 0x53627e, { shadow: 1 });
  },
  /** Standing in the cloth where she left it, with her thread still in the eye. Everything is measured from where it goes in. */
  'letter/needle': (e) => {
    const at = (u: number): [number, number] => [2 + u * 21, 4 - u * 74], [tx, ty] = at(1), [ex, ey] = at(0.86);
    // Off the eye, down, and away along the cloth to what she had begun.
    e.stem(S.curve(S.pts(ex, ey, 33, -52, 38, -34, 29, -18, 33, -4, 22, 7, 9, 9), 7), dye, { w: 2.7, shadow: 0.7, len: 8 });
    e.stem(S.curve(S.pts(ex, ey, 12, -50, 9, -38, 13, -30), 6), mix(SLATE, SLATE_LIGHT, 0.3), { w: 2.3, shadow: 0.5, len: 7 });
    e.satinPath(S.pts(2, 4, tx, ty), (u) => (u < 0.12 ? 1.6 + u * 14 : u < 0.8 ? 3.3 + u * 1.7 : 4.8 + Math.sin(((u - 0.8) / 0.2) * Math.PI) * 1.8), (x) => mix(STEEL.base, STEEL.light, clamp01((x - 4) / 20)), { w: 1.2, gloss: 1, slant: 0.2, shadow: 0.8 });
    e.back(S.pts(4.4, -3, tx - 1.6, ty + 3), 0xffffff, { w: 1.1, gloss: 1, shadow: 0, len: 9 });
    e.back(S.pts(5.6, 1, tx + 1.4, ty + 8), STEEL.dark, { w: 0.9, gloss: 0.8, shadow: 0, len: 9 });
    e.fabric(S.ellipse(ex, ey, 4.7, 1.25, -1.294, 14), { color: 0x241d30, weave: Weave.Felt, puff: 0, shadow: 0 });
    e.line(ex - 2.6, ey + 0.6, ex + 3, ey - 0.4, SLATE, { w: 2.6, shadow: 0.3 });
    // Where it goes in.
    e.stem(S.arc(1.6, 4.6, 5.2, 2.7, 0.2, 5.9), shade(SLATE_DARK, -0.03), { w: 1.7, shadow: 0.2 });
  },
  /** One whipped stitch across the end of a tear. 20 long, upright. */
  'letter/tack': (e) => {
    e.satinPath(S.curve(S.pts(-2.4, -10, -0.4, 0, 2.4, 10)), (u) => 3.2 + Math.sin(u * Math.PI) * 1.9, dye, { w: 1.3, gloss: 0.5, slant: 0.3, shadow: 0.9 });
  },
  /** One stitch of a crossing-out: as long as Pocket is tall, lying on the cloth, with a hole at either end. Points along +x, 58 from hole to hole. */
  'letter/bar': (e) => {
    holes(e, [[-28, 0], [28, 0]]);
    e.satinPath(S.curve(S.pts(-29, 0.6, -10, -1, 10, 1, 29, -0.6)), (u) => 5.4 + Math.sin(u * Math.PI) * 4.4, dye, { w: 1.5, gloss: 0.55, slant: 0.42, shadow: 1, lift: 1.4 });
    e.back(S.curve(S.pts(-24, -2.4, 0, -3.8, 24, -2.6)), SLATE_LIGHT, { w: 1, shadow: 0, gloss: 0.8, len: 6 });
  },
  'letter/undone': (e) => holes(e, [[-28, 0], [28, 0]]),
  'letter/head': head,
};

const pick = (...names: string[]): Record<string, Recipe> => Object.fromEntries(names.map((n) => [n, recipes[n]!]));

export const LETTER_ART: ArtPack = {
  props: [
    {
      id: 'herpin', recipes: pick('letter/pin', 'letter/spent'), shadow: 0.7,
      draw: (g, p, t, w) => {
        const spent = (p.n['cool'] ?? 0) > w.t, wb = Math.sin(p.wobble * 20) * p.wobble * 0.5;
        g.part(spent ? 'letter/spent' : 'letter/pin', 0, -8, wb, spent ? 0.9 : 1 + 0.04 * Math.sin(t * 3 + p.id), undefined, { glow: spent ? 0 : 0.16 });
      },
    },
    {
      id: 'herneedle', recipes: pick('letter/needle'), shadow: 0.8, light: [120, 0xbfd0ee, 0.2],
      draw: (g, p, t) => {
        // It has only just been let go of.
        const k = clamp01(p.age / 0.28), pop = 1 + 0.5 * (1 - k) ** 2, settle = Math.sin(p.age * 24) * Math.exp(-p.age * 4.4) * 0.2;
        g.part('letter/needle', 0, 0, settle + Math.sin(p.wobble * 22) * p.wobble * 0.3 + Math.sin(t * 1.4 + p.id) * 0.012, 1, pop, { a: k, glow: 0.12 + 0.1 * Math.max(0, Math.sin(t * 2.4 + p.id)) ** 6 });
      },
    },
    {
      id: 'hershadow', recipes: pick('letter/head'), shadow: 0,
      draw: (g, _p, t, w) => {
        const s = LEAN.get(w);
        if (!s || s.k <= 0.01) return;
        // A good deal bigger than what it falls on.
        const x = s.x + Math.sin(t * 0.9) * 5, y = s.y + s.off + Math.sin(t * 0.7) * 4, tilt = Math.sin(t * 0.55) * 0.02;
        for (const [m, a, b] of [[1.035, 0.3, 2.6], [1, 0.4, 1.6]] as const) g.b.shadow('letter/head', x, y, { sx: SHADE.x * m, sy: SHADE.y * m, rot: tilt }, a * Math.min(1, s.k * 1.6), b);
      },
    },
  ],
  hazards: [
    {
      kind: 'bars', recipes: pick('letter/bar', 'letter/undone'),
      draw: (g, _h, t, w) => {
        for (const b of BARS.get(w) ?? []) {
          const x = (b.x0 + b.x1) / 2 - g.x, y = (b.y0 + b.y1) / 2 - g.y, a = Math.atan2(b.y1 - b.y0, b.x1 - b.x0), L = dist(b.x0, b.y0, b.x1, b.y1) / 58;
          if (b.gone >= 0) {
            g.part('letter/undone', x, y, a, L, 1, { a: 0.9 });
            continue;
          }
          // Drawn tight, and drawn tighter whenever she comes near it.
          const near = Math.exp(-(dist(w.player.x, w.player.y, x + g.x, y + g.y) ** 2) / 5200);
          g.part('letter/bar', x, y, a, L * (1 - near * 0.03), 1 + near * 0.16 + Math.sin(t * 34 + x) * near * 0.025, { glow: 0.05 + near * 0.16 });
        }
      },
    },
    {
      kind: 'begun', recipes: pick('letter/tack'),
      draw: (g, _h, _t, w) => {
        for (const q of BEGUN.get(w) ?? []) {
          const r = q.tear, open = clamp01((r.gape - 0.12) * 4);
          if (open <= 0) continue;
          // Three or four stitches in from the end, each a little farther apart than the last.
          for (let i = 0; i < 4; i++) {
            const u = (r.len / 2 - 7 - i * (11 + i * 1.6)) * q.end, e = clamp01(1 - Math.abs((u * 2) / r.len) ** 2.2), h = (24 * Math.sqrt(e) + 7) * Math.max(0.35, r.gape), x = r.x + r.dx * u, y = r.y + r.dy * u;
            g.part('letter/tack', x - g.x, y - g.y, r.ang + (i % 2 ? 0.12 : -0.1), 1.12, (h * 2) / 20, { a: open * lerp(1, 0.86, i / 3) });
          }
        }
      },
    },
  ],
};
