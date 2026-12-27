// The coats, and what they are round. Three layers, one pair of wellingtons.
import { type Emb, Kind, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';
import { TAU, clamp, clamp01, dist2, lerp, pointInPolygon, segDist2, segIntersect, smoothstep } from '../../core/math.ts';
import { hash1 } from '../../core/rng.ts';
import type { ArtPack } from './types.ts';
import type { Rig } from '../../view/rigs.ts';
import type { DrawOpts } from '../../gfx/batch.ts';
import type { Enemy, Prop } from '../../sim/ents.ts';
import type { Stroke } from '../../sim/patterns.ts';
import type { World } from '../../sim/world.ts';
import { HAT, LOB, type Smother, ballR, carried, iced, smotherIn } from '../../content/bosses/smother.ts';
import { FRAY } from '../fray.ts';
import { KITCHEN_ART } from './kitchen.ts';

const BONE = 0xd9d0c0 as Rgb, INK = 0x2b2438 as Rgb, DARK = 0x17111f as Rgb;
const WOOL = { bone: 0xcdc4b6 as Rgb, plum: 0x5f4a70 as Rgb, slate: 0x5c6f86 as Rgb, oat: 0xa9a1a8 as Rgb, oatDark: 0x716a7c as Rgb };
const TWEED = { base: 0x434259 as Rgb, hi: 0x6f7089 as Rgb, lo: 0x2f2c43 as Rgb };
const HALF = Math.PI / 2;

// ---------------------------------------------------------------------------------------------- stitches of its own

/** Stocking stitch: rows of little Vs along a path. `c(row, u)` colours it; u runs -1..1 across. */
const knit = (e: Emb, path: S.Shape, width: number | ((t: number) => number), c: (row: number, u: number, x: number, y: number) => Rgb, o: { cw?: number; rh?: number; w?: number; gloss?: number; round?: number } = {}): void => {
  const cw0 = o.cw ?? 4.6, rh = o.rh ?? 4.4, rows = S.resample(path, rh), m = rows.length;
  rows.forEach((p, i) => {
    const wd = typeof width === 'number' ? width : width(m > 1 ? i / (m - 1) : 0), cols = Math.max(1, Math.round(wd / cw0)), cw = wd / cols;
    const nx = -p.ty, ny = p.tx;
    for (let j = 0; j < cols; j++) {
      const v = (j + 0.5) / cols - 0.5, x = p.x + nx * v * wd, y = p.y + ny * v * wd, k = c(i, v * 2, x, y), dark = (o.round ?? 0.16) * (v * 2) ** 2;
      const col = shade(k, -dark + (e.rnd() - 0.5) * 0.05);
      for (const sd of [-1, 1]) {
        const ax = x + nx * cw * 0.45 * sd - p.tx * rh * 0.55, ay = y + ny * cw * 0.45 * sd - p.ty * rh * 0.55;
        e.push(ax, ay, x + nx * cw * 0.06 * sd + p.tx * rh * 0.55, y + ny * cw * 0.06 * sd + p.ty * rh * 0.55, o.w ?? cw * 0.56, Kind.Thread, sd < 0 ? col : shade(col, 0.025), { gloss: o.gloss ?? 0.15, shadow: 0.5, twist: 0.8 });
      }
    }
  });
};

/** Herringbone tweed laid over a piece: columns of slanted stitches that change their minds. */
const herring = (e: Emb, shape: S.Shape, ang: number, hi: Rgb, lo: Rgb, o: { cw?: number; sp?: number; w?: number } = {}): void => {
  const cw = o.cw ?? 7, sp = o.sp ?? 4.1, b = S.bounds(shape), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, R = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2, c = Math.cos(ang), s = Math.sin(ang);
  const inner = S.offset(shape, -2);
  for (let i = -Math.ceil(R / cw); i <= R / cw; i++) for (let v = -R; v <= R; v += sp) {
    const u = i * cw, sd = i & 1 ? 1 : -1, h = cw * 0.46;
    const at = (p: number, q: number): [number, number] => [cx + p * c - q * s, cy + p * s + q * c];
    const p0 = at(u - h, v - h * 0.8 * sd), p1 = at(u + h, v + h * 0.8 * sd);
    if (!pointInPolygon(p0[0], p0[1], inner) || !pointInPolygon(p1[0], p1[1], inner)) continue;
    e.line(p0[0], p0[1], p1[0], p1[1], shade(Math.round(v / sp) & 1 ? hi : lo, (e.rnd() - 0.5) * 0.05), { w: o.w ?? 1.9, gloss: 0.12, shadow: 0.3 });
  }
};

/** Ribbing: a cuff, a welt. */
const rib = (e: Emb, path: S.Shape, width: number, c: Rgb, w = 2): void => {
  let i = 0;
  e.satinPath(path, width, () => shade(c, i++ % 3 === 0 ? -0.13 : 0.01), { w, slant: 0, gloss: 0.12, spacing: w * 0.95 });
};

const toggle = (e: Emb, x: number, y: number, s = 1): void => {
  e.stem(S.curve(S.pts(x - 13 * s, y - 1, x - 6 * s, y - 2.4 * s, x + 6 * s, y - 2.4 * s, x + 13 * s, y - 1)), 0x8f8798, { w: 1.7 * s });
  e.satin(S.xf(S.ellipse(0, 0, 7.4 * s, 2.7 * s, 0, 16), { x, y, rot: -0.12 }), (px) => mix(0xb9ab93, 0x7d705f, Math.abs(px - x) / (9 * s)), 1.45, { w: 1.4 * s, gloss: 0.7 });
  e.satinPath(S.pts(x - 1, y - 3.2 * s, x + 1, y + 3 * s), 3.4 * s, 0x5b5166, { w: 1.2 * s });
};

const tuft = (e: Emb, x: number, y: number, r: number, c: Rgb, n = 26): void => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + e.rnd() * 0.4, k = 0.3 + e.rnd() * 0.75;
    e.line(x + Math.cos(a) * r * 0.12, y + Math.sin(a) * r * 0.12, x + Math.cos(a) * r * k * 1.05, y + Math.sin(a) * r * k, shade(c, (0.5 - k) * 0.22 + (e.rnd() - 0.5) * 0.08 - Math.sin(a) * 0.05), { w: 2.1, gloss: 0.1, shadow: 0.35 });
  }
};

// ---------------------------------------------------------------------------------------------- shapes shared by several recipes

const PANEL = S.blob(S.pts(-60, -2, -47, -21, -24, -27, 3, -17, 19, 12, 28, 52, 33, 95, 12, 107, -24, 108, -57, 101, -61, 50), 5);
const SLEEVE = S.blob(S.pts(-10, -14, 14, -20, 48, -20, 84, -21, 87, 0, 84, 20, 46, 19, 12, 20, -9, 13), 5);

// ---------------------------------------------------------------------------------------------- recipes

const heap: Record<string, (e: Emb) => void> = {
  /** One small wellington. There is only ever the one pair. */
  'smother/boot': (e) => {
    e.fabric(S.blob(S.pts(-7, -17, 6.5, -17, 7, -4, 15, 0, 16.5, 6, 11, 9, -7, 9, -8.5, 0), 5), { color: 0x8c8468, weave: Weave.Silk, puff: 6, lift: 1.1, gloss: 1, shadow: 0.8, pitch: 1.4 });
    e.satinPath(S.curve(S.pts(-8, 8.4, 4, 9.6, 16, 7.6)), 3.4, 0xb9b1a6, { w: 1.4 });
    e.satinPath(S.pts(-7, -15.4, 6.6, -15.4), 3.4, 0x6a634e, { w: 1.4, gloss: 0.8 });
    e.back(S.curve(S.pts(-4, -9, 0, -4, 6, -2)), 0xb5ad92, { w: 1.2, gloss: 0.9 });
  },

  /** Skirts of at least five coats. */
  'smother/hems': (e) => {
    e.fabric(S.blob(S.pts(-80, -8, -70, -50, 0, -66, 70, -50, 80, -8, 44, 2, 0, 3, -44, 2)), { color: 0x6f6b80, weave: Weave.Silk, puff: 14, lift: 1, gloss: 0.8, shadow: 0.8, pitch: 1.6 });
    const l = S.blob(S.pts(-72, -58, -90, -4, -66, 7, -30, 5, -24, -56), 5), r = S.blob(S.pts(24, -56, 32, 6, 62, 8, 90, -6, 72, -58), 5);
    e.fabric(l, { color: 0x6e5b62, weave: Weave.Corduroy, angle: 0.18, puff: 13, lift: 1, shadow: 0.8, pitch: 2.1 });
    e.run(S.curve(S.pts(-83, -5, -64, 1, -32, -1)), BONE, { w: 1.6 });
    e.fabric(r, { color: 0x6b6478, print: Print.Plaid, color2: 0x433a55, color3: 0xa89a86, scale: 15, angle: -0.16, weave: Weave.Burlap, pitch: 1.8, puff: 13, lift: 1, shadow: 0.8 });
    e.run(S.curve(S.pts(34, 0, 62, 2, 84, -7)), BONE, { w: 1.6 });
    // Somebody has let this one down, and then let it down again.
    e.back(S.curve(S.pts(33, -9, 62, -7, 86, -15)), 0x433a55, { w: 1.3 });
    const c = S.blob(S.pts(-38, -58, -44, 4, -20, 10, 0, 8, 20, 11, 43, 4, 38, -58), 5);
    e.fabric(c, { color: 0x485665, weave: Weave.Felt, puff: 16, lift: 1, shadow: 0.85, pitch: 1.8 });
    e.blanket(S.pts(-22, -34, -4, -35, -3, -17, -21, -16), 0xa89a86, { w: 1.4, depth: 4 });
    e.back(S.pts(3, -56, 4, 9), 0x2a3a44, { w: 1.7 });
    e.run(S.curve(S.pts(-40, -2, 0, 3, 40, -2)), 0x8fa3ab, { w: 1.5 });
  },

  /** The bulk of it: shoulders on shoulders on shoulders. */
  'smother/mound': (e) => {
    e.fabric(S.blob(S.pts(-76, -26, -86, -66, -70, -104, -36, -126, 0, -131, 38, -126, 72, -102, 86, -64, 76, -26, 0, -14)), { color: 0x37304a, weave: Weave.Felt, puff: 34, lift: 1, shadow: 0.9, pitch: 1.9 });
    // left: a brown cord collar and shoulder
    e.fabric(S.blob(S.pts(-80, -40, -88, -72, -72, -102, -50, -112, -34, -84, -44, -34), 5), { color: 0x6e5b62, weave: Weave.Corduroy, angle: -0.35, puff: 15, lift: 1, shadow: 0.8, pitch: 2.1 });
    e.back(S.curve(S.pts(-46, -106, -44, -76, -52, -38)), 0x453a45, { w: 1.6 });
    // right: a tweed one, buttoned to nothing
    e.fabric(S.blob(S.pts(44, -34, 34, -84, 50, -112, 74, -100, 88, -70, 80, -38), 5), { color: 0x6b6478, print: Print.Plaid, color2: 0x433a55, color3: 0xa89a86, scale: 15, angle: 0.3, weave: Weave.Burlap, pitch: 1.8, puff: 15, lift: 1, shadow: 0.8 });
    for (const y of [-88, -70, -52]) e.button(45 - (y + 70) * 0.12, y, 4, 0x9f97ad, 2, y, 0x2b2438);
    // a mackintosh lapel, and a scrap of somebody's anorak
    e.fabric(S.blob(S.pts(-34, -120, -10, -108, -12, -70, -38, -88), 5), { color: 0x817c90, weave: Weave.Silk, gloss: 1, puff: 8, lift: 1, shadow: 0.8 });
    e.fabric(S.blob(S.pts(34, -120, 10, -108, 14, -66, 38, -88), 5), { color: 0x57637a, weave: Weave.Denim, puff: 8, lift: 1, shadow: 0.8 });
    e.run(S.curve(S.pts(-32, -116, -14, -106, -15, -76)), BONE, { w: 1.4 });
    e.run(S.curve(S.pts(32, -116, 14, -106, 17, -74)), BONE, { w: 1.4 });
  },

  /** What is underneath the good coat: a duffel, done up wrong. */
  'smother/belly': (e) => {
    const b = S.blob(S.pts(-37, -14, -42, -58, -30, -104, 0, -112, 30, -104, 42, -58, 37, -14, 0, -6), 6);
    e.fabric(b, { color: 0x4b5a68, weave: Weave.Felt, puff: 24, lift: 1, shadow: 0.7, pitch: 1.7 });
    e.back(S.curve(S.pts(4, -106, 6, -60, 5, -10)), 0x2a3a44, { w: 2 });
    e.run(S.curve(S.pts(-4, -104, -3, -60, -4, -12)), 0x8fa3ab, { w: 1.3 });
    toggle(e, 3, -84);
    toggle(e, 5, -61);
    toggle(e, 3, -36);
    e.fabric(S.blob(S.pts(-33, -46, -15, -44, -16, -22, -32, -23), 4), { color: 0x414f5c, weave: Weave.Felt, puff: 4, lift: 0.9 });
    e.run(S.pts(-32, -40, -16, -38), 0x8fa3ab, { w: 1.3 });
  },

  /** Half of the good coat. Hinged at the shoulder so it can be held open. */
  'smother/panel': (e) => {
    e.fabric(PANEL, { color: TWEED.base, weave: Weave.Felt, puff: 15, lift: 1, shadow: 0.95, pitch: 1.8 });
    herring(e, PANEL, 0.1, TWEED.hi, TWEED.lo);
    // Lapel: velvet, once.
    const lap = S.pts(-59, -3, -44, -22, -23, -28, -20, -4, -41, 37);
    e.fabric(lap, { color: 0x3a3049, weave: Weave.Velvet, puff: 6, lift: 1.05, shadow: 0.9 });
    e.run(S.pts(-25, -23, -24, -5, -41, 30), BONE, { w: 1.4 });
    // Edge, pocket, buttons the size of saucers.
    e.run(S.curve(S.pts(-52, 44, -53, 70, -50, 97, -22, 102, 12, 101, 29, 92)), BONE, { w: 1.7 });
    e.fabric(S.blob(S.pts(-22, 52, 15, 47, 18, 61, -20, 66), 4), { color: 0x463d5a, weave: Weave.Felt, puff: 4, lift: 1, shadow: 0.9 });
    e.back(S.pts(-21, 65, 18, 60), 0x231d33, { w: 1.6 });
    e.button(-2, 58, 4, 0x9f97ad, 4, 0.4, INK);
    for (const y of [54, 82]) e.button(-43, y, 6.6, 0x8d859c, 4, y, INK);
  },

  /** Pivot at the shoulder, cuff toward +x. Nobody's hand in it. */
  'smother/sleeve': (e) => {
    e.satin(S.ellipse(85, 0, 6.5, 17), DARK, 1.5, { w: 2, gloss: 0.1 });
    e.fabric(SLEEVE, { color: TWEED.base, weave: Weave.Felt, puff: 15, lift: 1.05, shadow: 0.9, pitch: 1.8 });
    herring(e, SLEEVE, 1.57, TWEED.hi, TWEED.lo);
    e.fabric(S.blob(S.pts(68, -22, 86, -22.5, 89, 0, 86, 21.5, 68, 21, 71, 0), 5), { color: 0x3a3049, weave: Weave.Velvet, puff: 7, lift: 1.05, shadow: 0.8 });
    for (const x of [71, 78]) e.button(x, 13, 3, 0x9f97ad, 2, x, INK);
    e.run(S.curve(S.pts(6, 16, 34, 16.5, 64, 17)), BONE, { w: 1.4 });
    // Elbow patch.
    const p = S.ellipse(34, 0, 10, 12.5, 0, 20);
    e.fabric(p, { color: 0x6e5b62, weave: Weave.Leather, puff: 4, lift: 1, shadow: 0.7 });
    e.blanket(p, 0xa89a86, { w: 1.3, depth: 3.6 });
  },

  /** A spare sleeve, belonging to something further in. */
  'smother/flapA': (e) => {
    e.fabric(S.blob(S.pts(-5, -9, 18, -11, 38, -11, 40, 0, 38, 11, 18, 10, -5, 9), 5), { color: 0x817c90, weave: Weave.Silk, gloss: 0.9, puff: 9, lift: 1.05, shadow: 0.8 });
    e.satin(S.ellipse(39, 0, 3.6, 9), DARK, 1.5, { w: 1.6, gloss: 0.1 });
    e.run(S.pts(32, -10, 33, 10), BONE, { w: 1.4 });
  },
  'smother/flapB': (e) => {
    e.fabric(S.blob(S.pts(-5, -9, 16, -10, 34, -11, 36, 0, 34, 11, 16, 11, -5, 9), 5), { color: 0x6b6478, print: Print.Plaid, color2: 0x433a55, color3: 0xa89a86, scale: 13, angle: 0.2, weave: Weave.Burlap, puff: 9, lift: 1.05, shadow: 0.8 });
    e.satin(S.ellipse(35, 0, 3.4, 9), DARK, 1.5, { w: 1.6, gloss: 0.1 });
    e.button(27, 6, 2.6, 0x9f97ad, 2, 0.4, INK);
  },

  /** Collars, turned up against the weather. */
  'smother/collars': (e) => {
    const leafy = (x: number, a: number, w: number, h: number): S.Shape => S.xf(S.blob(S.pts(-w * 0.5, 6, -w * 0.56, -h * 0.55, -w * 0.16, -h, w * 0.3, -h * 0.8, w * 0.52, -h * 0.3, w * 0.42, 6), 5), { x, rot: a });
    const mac = leafy(-46, -0.62, 40, 46), cord = leafy(45, 0.66, 42, 46), plaid = leafy(-25, -0.24, 40, 52), slate = leafy(25, 0.27, 40, 50);
    e.fabric(mac, { color: 0x817c90, weave: Weave.Silk, gloss: 1, puff: 9, lift: 1, shadow: 0.8 });
    e.fabric(cord, { color: 0x7a666c, weave: Weave.Corduroy, angle: 0.5, puff: 9, lift: 1, shadow: 0.8, pitch: 2 });
    e.fabric(plaid, { color: 0x6b6478, print: Print.Plaid, color2: 0x433a55, color3: 0xa89a86, scale: 14, angle: -0.2, weave: Weave.Burlap, puff: 9, lift: 1, shadow: 0.85 });
    e.fabric(slate, { color: 0x57637a, weave: Weave.Denim, puff: 9, lift: 1, shadow: 0.85 });
    e.run(S.offset(slate, -4), BONE, { w: 1.4, closed: true });
    e.run(S.offset(mac, -4), 0xb3aebf, { w: 1.3, closed: true });
  },
  /** A cardigan slung over the lot, by the sleeves. */
  'smother/cardi': (e) => {
    const band = (pts: S.Shape, w: number | ((t: number) => number)): void => {
      e.satinPath(pts, w, shade(WOOL.oatDark, -0.1), { w: 2.6, gloss: 0.05, shadow: 0.9 });
      knit(e, pts, w, (row) => (row % 9 < 2 ? 0x8b8494 : 0xa39ba6), { cw: 5.2, rh: 5, round: 0.2 });
    };
    band(S.curve(S.pts(-88, 18, -72, -6, -38, -16, 0, -8, 38, -16, 72, -6, 88, 18)), (t) => 20 + Math.sin(t * Math.PI) * 6);
    band(S.curve(S.pts(-3, -6, -13, 18, -10, 44)), 13);
    band(S.curve(S.pts(4, -6, 12, 14, 17, 36)), 13);
    rib(e, S.pts(-16.5, 44, -3.5, 45), 9, WOOL.oat);
    rib(e, S.pts(11, 37.5, 23.5, 34), 9, WOOL.oat);
  },

  /** The dark between the scarf and the hats. */
  'smother/gap': (e) => void e.satin(S.blob(S.pts(-35, 2, -30, -17, 0, -24, 30, -17, 35, 2, 25, 17, 0, 21, -25, 17)), (x, y) => mix(0x0f0a17, 0x221a2e, clamp01((y + 22) / 50 + Math.abs(x) / 90)), 0.06, { w: 2.4, gloss: 0.1, shadow: 0.4 }),
  'smother/eye': (e) => {
    e.satinPath(S.ellipse(0, 0, 7, 7.6, 0, 20), 2.6, 0x3c3350, { w: 1.3, closed: true, gloss: 0.1 });
    e.bead(0, 0, 5.4, FRAY.eye, { shadow: 0.1 });
    e.bead(0.6, 0.4, 2, 0x2a2140, { shadow: 0 });
  },
  /** Shut, and happy about it. */
  'smother/lid': (e) => void e.back(S.arc(0, -4, 7.6, 7, 0.25, Math.PI - 0.25, 12), FRAY.eye, { w: 2.7, len: 2.8, gloss: 0.4, twist: 0.2 }),
  'smother/cross': (e) => {
    e.line(-5, -5, 5, 5, FRAY.eye, { w: 2.5, gloss: 0.4 });
    e.line(5, -5, -5, 5, FRAY.eye, { w: 2.5, gloss: 0.4 });
  },

  /** Round, and round again. */
  'smother/muffler': (e) => {
    const stripe = (row: number): Rgb => [WOOL.bone, WOOL.bone, WOOL.plum, WOOL.plum, WOOL.plum][Math.floor(row / 2) % 5]!;
    const bands: [S.Shape, number][] = [
      [S.curve(S.pts(-39, 6, -20, 17, 0, 20, 21, 16, 40, 4)), 17],
      [S.curve(S.pts(38, -7, 20, 4, 0, 8, -20, 5, -38, -5)), 16],
      [S.curve(S.pts(-33, -13, -14, -5, 6, -4, 34, -14)), 14],
    ];
    for (const [p, w] of bands) {
      e.satinPath(p, w, shade(WOOL.plum, -0.16), { w: 2.6, gloss: 0.05, shadow: 0.9 });
      knit(e, p, w, stripe);
    }
  },

  // ---- hats
  'smother/bobble': (e) => {
    const d = S.blob(S.pts(-31, 3, -29, -16, -15, -31, 0, -35, 15, -31, 29, -16, 31, 3, 0, 8), 5);
    e.fabric(d, { color: 0x43365a, weave: Weave.Felt, puff: 18, lift: 1, shadow: 0.9 });
    for (let i = 0; i < 7; i++) {
      const y = -2 - i * 4.7, w = 60 * Math.sqrt(Math.max(0, 1 - ((y + 0) / 37) ** 2)) + 2;
      if (w > 8) knit(e, S.curve(S.pts(-w / 2, y - 1, 0, y + 3.4, w / 2, y - 1)), 5, () => (i % 3 === 2 ? WOOL.bone : WOOL.plum), { cw: 5, rh: 4.8, w: 2.4, round: 0 });
    }
    rib(e, S.curve(S.pts(-32, 2, -16, 7, 0, 8.4, 16, 7, 32, 2)), 11, WOOL.oat, 2.3);
    tuft(e, 1, -41, 14, WOOL.bone, 44);
  },
  'smother/trilby': (e) => {
    e.fabric(S.blob(S.pts(-43, 1, -30, -8, 0, -11, 30, -8, 44, 0, 28, 9, 0, 12, -28, 9), 5), { color: 0x3a3548, weave: Weave.Felt, puff: 7, lift: 1, shadow: 0.95 });
    e.fabric(S.blob(S.pts(-25, 1, -23, -20, -13, -29, -2, -23, 9, -30, 22, -21, 25, 1, 0, 6), 5), { color: 0x4b4560, weave: Weave.Felt, puff: 13, lift: 1, shadow: 0.7 });
    e.satinPath(S.curve(S.pts(-25, -5, 0, 1.4, 25, -5)), 7, 0x7d879a, { w: 1.7, gloss: 0.8 });
    // a feather in it
    e.satin(S.leaf(17, -5, 27, 8, -1.05, 0.4), (x, y, r) => mix(0xc9c0b2, 0x8d859c, clamp01((-y - 5) / 26 + r * 0.2)), -0.4, { w: 1.3 });
    e.stem(S.curve(S.pts(17, -4, 24, -16, 30, -29)), 0x5b5166, { w: 1.1 });
    e.run(S.curve(S.pts(-39, 2, -20, 7.6, 0, 9.4, 20, 7.6, 39, 1)), 0x6f678a, { w: 1.3 });
  },
  'smother/bonnet': (e) => {
    // A very small sun hat. It was June when it was put on.
    e.fabric(S.blob(S.pts(-23, 1, -14, -5, 0, -7, 14, -5, 23, 1, 13, 7, 0, 8, -13, 7), 5), { color: 0x9aa0ab, print: Print.Gingham, color2: 0xc4c3c6, scale: 6, puff: 5, lift: 1, shadow: 0.9 });
    e.fabric(S.blob(S.pts(-14, 0, -12, -12, 0, -18, 12, -12, 14, 0, 0, 4), 5), { color: 0x9aa0ab, print: Print.Gingham, color2: 0xc4c3c6, scale: 6, puff: 9, lift: 1, shadow: 0.7 });
    e.satinPath(S.curve(S.pts(-14, -2, 0, 2, 14, -2)), 4, 0x6f86a0, { w: 1.4, gloss: 0.7 });
    e.flower(10, -1, 5, 0xb9b3c6, 0x8a7f95, 5);
  },
};

// ---------------------------------------------------------------------------------------------- the second layer: a jumper

const JUMPER = S.blob(S.pts(-34, -94, 0, -99, 34, -94, 46, -58, 49, -14, 0, -7, -49, -14, -46, -58), 6);
const OAT = (x: number, y: number, half: number): Rgb => mix(0xb9b1b4, 0x7f788a, clamp01((Math.abs(x) / half) ** 2 * 0.75 + (y + 95) / 330));

const layers: Record<string, (e: Emb) => void> = {
  /** Cable knit, heavy as a wet dog. Somebody's father's; nobody discusses whose. */
  'smother/jumper': (e) => {
    e.fabric(JUMPER, { color: 0x756e80, weave: Weave.Felt, puff: 26, lift: 1, shadow: 0.9, pitch: 1.8 });
    knit(e, S.pts(0, -94, 0, -19), (t) => 66 + Math.sin(t * 1.5) * 26, (_r, _u, x, y) => OAT(x, y, 46), { cw: 6.4, rh: 6, w: 3.3, round: 0.06 });
    // Two cables, up the front.
    for (const cx of [-17, 17]) {
      e.satinPath(S.pts(cx, -92, cx * 1.12, -20), 15, 0x6d6679, { w: 2.4, gloss: 0.05 });
      for (const ph of [0, Math.PI]) {
        const pts: S.Shape = [];
        for (let i = 0; i <= 30; i++) pts.push(cx * (1 + (i / 30) * 0.12) + Math.sin(i * 0.62 + ph) * 4.6, -92 + i * 2.4);
        e.satinPath(pts, 6, (x, y) => shade(OAT(x, y, 60), 0.05), { w: 1.8, slant: 0.7, gloss: 0.2 });
      }
    }
    rib(e, S.curve(S.pts(-49, -17, -24, -12, 0, -11, 24, -12, 49, -17)), 13, 0x9b939f, 2.5);
    // Darned, in the wrong wool, by somebody in a hurry.
    for (let i = 0; i < 6; i++) e.line(29 + i * 2.6, -48, 28 + i * 2.6, -33, 0x5c6f86, { w: 2 });
    for (let i = 0; i < 5; i++) e.line(27, -46 + i * 3, 44, -47 + i * 3, i % 2 ? 0x5c6f86 : 0x748aa0, { w: 2 });
  },
  /** Pivot at the shoulder. Much too long. */
  'smother/wsleeve': (e) => {
    e.satin(S.ellipse(76, 0, 4.4, 11), DARK, 1.5, { w: 1.8, gloss: 0.1 });
    e.fabric(S.blob(S.pts(-10, -11, 10, -16, 44, -15, 74, -12, 75, 0, 74, 12, 44, 15, 10, 16, -9, 11), 5), { color: 0x756e80, weave: Weave.Felt, puff: 13, lift: 1.05, shadow: 0.9 });
    knit(e, S.pts(-6, 0, 64, 0), (t) => 24 + Math.sin(0.4 + t * 2.2) * 7, (_r, u, x) => mix(0xb9b1b4, 0x857e90, u * u * 0.8 + x / 300), { cw: 6, rh: 6, w: 3.2 });
    e.satinPath(S.pts(24, -1, 24, 1), 0.1, 0x5c6f86);
    rib(e, S.pts(62, 0, 76, 0), 25, 0x9b939f, 2.3);
  },
  'smother/rollneck': (e) => {
    rib(e, S.curve(S.pts(-35, 5, -18, 13, 0, 15, 18, 13, 35, 5)), 17, 0xa79faa, 2.6);
    rib(e, S.curve(S.pts(-33, -6, -16, 1, 0, 3, 16, 1, 33, -6)), 13, 0xb3abb2, 2.6);
  },
  /** Whatever is under the jumper, showing. */
  'smother/petticoat': (e) => {
    e.fabric(S.blob(S.pts(-36, -16, -41, 1, 0, 8, 41, 1, 36, -16)), { color: 0x434d6b, weave: Weave.Felt, puff: 9, lift: 1, shadow: 0.8 });
    e.back(S.pts(0, -12, 0, 7), 0x2a3150, { w: 1.6 });
    e.run(S.curve(S.pts(-38, -1, 0, 4.6, 38, -1)), 0x8f97ae, { w: 1.4 });
    e.button(-6, -2, 4, 0x5f83a8, 4, 0.3, 0xcdc4b6);
  },

  // ------------------------------------------------------------------------------------------ the last layer

  /** Age four to six. Four buttonholes, three buttons. */
  'smother/little': (e) => {
    const b = S.blob(S.pts(-15, -52, 0, -54, 15, -52, 21, -30, 28, -5, 0, 1, -28, -5, -21, -30), 6);
    e.fabric(b, { color: 0x46506e, weave: Weave.Felt, puff: 15, lift: 1, shadow: 0.9, pitch: 1.6, worn: 0.18 });
    e.back(S.curve(S.pts(0, -50, 1, -26, 0, 0)), 0x2a3150, { w: 1.6 });
    e.run(S.curve(S.pts(-25, -8, 0, -3, 25, -8)), 0x9aa1b6, { w: 1.4 });
    // Pocket: about the size for a doll. It has gone baggy with being used for that.
    e.satin(S.blob(S.pts(8, -23, 19, -24, 20, -20, 8, -19), 4), DARK, 0, { w: 1.4, gloss: 0.1 });
    e.fabric(S.blob(S.pts(7, -20.5, 13, -18.5, 21, -21, 22, -8, 15, -6, 8, -8), 4), { color: 0x515c7c, weave: Weave.Felt, puff: 4.5, lift: 1, shadow: 0.9 });
    e.run(S.pts(9.6, -9.6, 20, -10.4), 0x9aa1b6, { w: 1.1 });
    // The same buttons as somebody's left eye.
    for (const y of [-38, -16.5, -6]) e.button(-5.4, y, 3.7, 0x5f86b0, 4, 0.3, 0xcdc4b6, { shadow: 0.9 });
    // And where one was: the nap is darker there, and the thread was bitten through.
    e.satin(S.ellipse(-5.4, -27, 3.5, 3.5), 0x353e5a, 0.3, { w: 1.2, shadow: 0.1 });
    e.line(-6.6, -28, -4, -26, 0xcdc4b6, { w: 1.1 });
    e.back(S.curve(S.pts(-5, -27, -8.4, -24.4, -8, -20.6)), 0xcdc4b6, { w: 1 });
    // Peter Pan collar.
    for (const sd of [-1, 1]) {
      const c = S.blob(S.pts(0, -50.5, sd * 8, -54.5, sd * 16.5, -52.5, sd * 20, -46.5, sd * 13, -41.5, sd * 4, -43.5), 5);
      e.fabric(c, { color: 0x9b95a6, weave: Weave.Velvet, puff: 4, lift: 1, shadow: 0.9 });
      e.run(S.offset(c, -2), 0x5d5870, { w: 1, closed: true });
    }
  },
  'smother/lsleeve': (e) => {
    e.fabric(S.blob(S.pts(-5, -5.5, 8, -7.5, 24, -7.5, 26, 0, 24, 7.5, 8, 7.5, -5, 5.5), 5), { color: 0x46506e, weave: Weave.Felt, puff: 7, lift: 1.05, shadow: 0.9, worn: 0.18 });
    e.satin(S.ellipse(25.4, 0, 2.6, 6), DARK, 1.5, { w: 1.3, gloss: 0.1 });
    e.satinPath(S.pts(21.4, -7, 21.8, 7), 3.4, 0x9b95a6, { w: 1.3 });
  },
  /** What was holding it up all this time. */
  'smother/hook': (e) => {
    const wire = (p: S.Shape): void => {
      e.stem(p, 0xaab4c4, { w: 2.3, gloss: 1 });
    };
    wire(S.curve(S.pts(-19, 5, -8, -3, 0, -6, 8, -3, 19, 5)));
    wire(S.curve(S.pts(0, -6, 0.4, -12, 5.6, -17, 7.4, -23, 3, -29, -4, -29.4, -7.4, -25), 6));
    e.bead(-7.4, -24.6, 1.7, 0xc6ced9);
  },
  'smother/nape': (e) => void e.satin(S.blob(S.pts(-15, 6, -15, -6, -8, -14, 0, -15.5, 8, -14, 15, -6, 15, 6, 0, 11), 5), (x, y) => mix(0x0f0a17, 0x241c31, clamp01((y + 15) / 34 + Math.abs(x) / 50)), 0.05, { w: 1.8, gloss: 0.1, shadow: 0.4 }),

  // ------------------------------------------------------------------------------------------ string

  'smother/knitA': (e) => {
    e.satinPath(S.pts(-7, 0, 7, 0), 13, shade(WOOL.bone, -0.2), { w: 2.6, gloss: 0.05, shadow: 0.8 });
    knit(e, S.pts(-6.6, 0, 6.6, 0), 15.5, () => WOOL.bone, { cw: 5.2, rh: 4.4, w: 2.9 });
  },
  'smother/knitB': (e) => {
    e.satinPath(S.pts(-7, 0, 7, 0), 13, shade(WOOL.plum, -0.14), { w: 2.6, gloss: 0.05, shadow: 0.8 });
    knit(e, S.pts(-6.6, 0, 6.6, 0), 15.5, () => WOOL.plum, { cw: 5.2, rh: 4.4, w: 2.9 });
  },
  /** End of the scarf: pivot where it joins, tassels toward +x. */
  'smother/tassel': (e) => {
    for (let i = 0; i < 9; i++) {
      const y = -7 + i * 1.75, c = i % 3 === 1 ? WOOL.plum : WOOL.bone;
      e.back(S.curve(S.pts(3, y, 11, y * 1.15 + (e.rnd() - 0.5) * 3, 19 + e.rnd() * 5, y * 1.35 + (e.rnd() - 0.5) * 6)), shade(c, (e.rnd() - 0.5) * 0.08), { w: 2.5, len: 6, gloss: 0.1 });
    }
    for (const y of [-6, 0, 6]) e.knot(3.6, y, 3.4, WOOL.oat);
  },
  /** Wool with the shape of the jumper still in it. Pale, because it is about to be pulled. */
  'smother/yarn': (e) => {
    for (const y of [-2.6, 0, 2.6]) e.line(-9, y, 9, y, 0xb9c0d2, { w: 4.4, gloss: 0.05, shadow: y > 2 ? 0.5 : 0.1 });
    for (let i = 0; i < 5; i++) e.line(-10 + i * 4, 3.3, -5.4 + i * 4, -3.3, i & 1 ? 0xe9edf6 : 0xd3d9e8, { w: 4.2, gloss: 0.1, shadow: 0.12, twist: 0.9 });
    for (let i = 0; i < 6; i++) {
      const x = -8 + e.rnd() * 16, sd = e.rnd() < 0.5 ? -1 : 1;
      e.line(x, sd * 3.4, x + (e.rnd() - 0.5) * 5, sd * (5.4 + e.rnd() * 1.8), 0xdfe4ef, { w: 0.9, gloss: 0, shadow: 0 });
    }
  },
  /** Where your thread has gone over its wool. */
  'smother/sewn': (e) => {
    e.line(-7, -7, 7, 7, 0xf6c04a, { w: 3.4, gloss: 0.8, shadow: 0.9 });
    e.line(7, -7, -7, 7, 0xffd978, { w: 3.4, gloss: 0.8, shadow: 0.9 });
  },
  /** One turn round the doll, from the front. */
  'smother/coil': (e) => {
    const p = S.curve(S.pts(-17.5, -4.6, -9, 1.6, 0, 3.4, 9, 1.6, 17.5, -4.6));
    e.satinPath(p, 10, shade(WOOL.plum, -0.18), { w: 2.2, gloss: 0.05, shadow: 0.9 });
    knit(e, p, 10.5, (r) => (r % 6 < 2 ? WOOL.bone : WOOL.plum), { cw: 5.2, rh: 4.2, w: 2.8 });
  },
  'smother/coilwool': (e) => {
    const p = S.curve(S.pts(-17, -4.6, -9, 1.4, 0, 3.2, 9, 1.4, 17, -4.6));
    e.satinPath(p, 8, 0xaeb6c9, { w: 2.4, gloss: 0.05, shadow: 0.9 });
    e.satinPath(p, 7.6, (x) => (Math.floor((x + 40) / 3.4) & 1 ? 0xe9edf6 : 0xd3d9e8), { w: 3, slant: 1.1, spacing: 3, gloss: 0.1, shadow: 0.15 });
  },
  'smother/peg': (e) => {
    e.fabric(S.rect(-2.6, -9, 5.2, 16, 2), { color: 0xa2957d, weave: Weave.Corduroy, puff: 2.4, lift: 1, shadow: 0.9, pitch: 0.7 });
    e.satinPath(S.pts(-3, -1, 3, -1), 2, 0x7d879a, { w: 1.1, gloss: 1 });
  },
};

// ---------------------------------------------------------------------------------------------- leaning on "catch"

/** Radius the ball was wound at. */
const BALL = 24;
const games: Record<string, (e: Emb) => void> = {
  /** Wound by somebody who had been told to sit still: a few times one way, and then a few times another. */
  'smother/ball': (e) => {
    e.fabric(S.ellipse(0, 0, BALL, BALL - 0.5), { color: shade(WOOL.plum, -0.12), weave: Weave.Felt, puff: 21, lift: 1.15, shadow: 0.95 });
    const wind = (rot: number, from: number, n: number, bow: number, c: Rgb, c2 = c): void => {
      for (let i = 0; i < n; i++) {
        const d = from + i * 4.1, h = Math.sqrt(Math.max(0, (BALL - 1.6) ** 2 - d * d));
        if (h < 6) continue;
        const p = S.xf(S.curve(S.pts(-h, d * 0.86, -h * 0.5, d + bow * 0.76, 0, d + bow, h * 0.5, d + bow * 0.76, h, d * 0.86), 5), { rot });
        e.satinPath(p, 4.7, shade(i % 3 === 1 ? c2 : c, -0.2), { w: 2.2, gloss: 0.05, shadow: 0.5 });
        e.stem(p, (x, y) => shade(i % 3 === 1 ? c2 : c, -((x * x + y * y) / (BALL * BALL)) * 0.13 - y * 0.0016), { w: 3.1, len: 7, gloss: 0.18, twist: 0.9, shadow: 0.3 });
      }
    };
    wind(0.5, -19, 10, 4, WOOL.plum, 0x6f5880 as Rgb);
    wind(-0.95, -20, 5, -4.5, WOOL.bone);
    wind(1.9, -21, 4, -5, WOOL.slate, 0x6d8198 as Rgb);
    wind(0.12, 6.5, 4, 4, WOOL.bone, WOOL.oat);
    wind(-0.5, -4, 3, 3, 0x6f5880 as Rgb, WOOL.plum);
    // The end of it, tucked in. It will not stay.
    e.stem(S.curve(S.pts(7, 11, 14, 15, 21, 13, 27, 17, 31, 14)), WOOL.bone, { w: 2.6, len: 6, gloss: 0.1, shadow: 0.7 });
  },
  /** Both of them, and right through it. Steel, for socks. */
  'smother/needles': (e) => {
    for (const [a, l] of [[-0.62, 46], [0.44, 43]] as const) {
      const c = Math.cos(a), n = Math.sin(a), at = (u: number, v = 0): [number, number] => [c * u - n * v, n * u + c * v];
      const shaft = S.pts(...at(-l, -1.7), ...at(l - 9, -1.7), ...at(l, 0), ...at(l - 9, 1.7), ...at(-l, 1.7));
      e.fabric(S.offset(shaft, 0.7), { color: 0x4a5468, weave: Weave.Silk, puff: 1, lift: 0.7, shadow: 0.95 });
      e.stem([...at(-l, 0), ...at(l - 7, 0)], 0xaab4c4, { w: 2.7, len: 12, gloss: 1, twist: 0 });
      e.line(...at(l - 9), ...at(l + 1), 0xdfe6f0, { w: 1.7, gloss: 1, shadow: 0.2 });
      // The knob at the other end, that stops it all from coming off.
      const k = at(-l - 2);
      e.fabric(S.ellipse(k[0], k[1], 4.6, 4.6), { color: WOOL.bone, weave: Weave.Leather, puff: 4, lift: 1, shadow: 0.9, gloss: 0.8 });
      e.bead(k[0] - 1, k[1] - 1.3, 1.1, 0xffffff, { shadow: 0 });
    }
  },
  /** Knitted for somebody with much bigger hands, or for this. Wrist at the pivot, open, palm to us. */
  'smother/mitt': (e) => {
    const palm = S.blob(S.pts(-14, 2, -19, -14, -20, -32, -15, -47, 0, -54, 15, -47, 20, -32, 18, -14, 14, 2), 6), thumb = S.blob(S.pts(11, -8, 21, -16, 29, -30, 37, -31, 39, -23, 32, -10, 19, 1), 5);
    e.fabric(thumb, { color: shade(WOOL.plum, -0.12), weave: Weave.Felt, puff: 9, lift: 1, shadow: 0.9 });
    knit(e, S.curve(S.pts(14, -3, 25, -12, 34, -27)), 12.5, () => WOOL.plum, { cw: 4.9, rh: 4.4, w: 2.7, round: 0.22 });
    e.fabric(palm, { color: shade(WOOL.plum, -0.12), weave: Weave.Felt, puff: 17, lift: 1.05, shadow: 0.9 });
    knit(e, S.pts(0, -52, 0, 0), (t) => (t < 0.45 ? 13 + 25 * Math.sin((t / 0.45) * HALF) : 38 - (t - 0.45) * 17), (r) => (r % 6 < 2 ? WOOL.bone : WOOL.plum), { cw: 5, rh: 4.6, w: 2.8, round: 0.2 });
    // Leather, where it is going to be hit. It has been hit there before.
    const p = S.blob(S.pts(-9, -11, -13, -22, -12, -36, -2, -40, 10, -37, 13, -26, 11, -14, 2, -9), 5);
    e.fabric(p, { color: 0x6e5b62, weave: Weave.Leather, puff: 7, lift: 1, shadow: 0.8 });
    e.back(S.curve(S.pts(11, -31, 3, -29, -2, -21, -2, -12)), 0x453a45, { w: 1.5 });
    e.run(S.offset(p, -2.4), 0xa89a86, { w: 1.3, closed: true });
    rib(e, S.curve(S.pts(-15, 5, 0, 8, 15, 5)), 13, WOOL.oat, 2.2);
  },
};

// ---------------------------------------------------------------------------------------------- leaning on "death"

/** Silver, as in the Kitchen. White is chalk. */
const RIME = (u: number): Rgb => (u < 0.5 ? mix(0xe2e9f1, 0xb4c4d8, u * 2) : mix(0xb4c4d8, 0x8395b4, u * 2 - 1));
const icicle = (e: Emb, x: number, y: number, l: number, wd: number, a = HALF): void => {
  const q = S.leaf(x, y, l, wd, a, 0.14);
  e.fabric(S.offset(q, 0.6), { color: 0x5b6d92, weave: Weave.Silk, puff: 1, lift: 0.5, shadow: 0.7 });
  e.satin(q, (px, py, r) => mix(0xe6eef7, 0x86a6cc, clamp01((Math.hypot(px - x, py - y) / l) * 0.95 + (r - 0.5) * 0.4)), a + 0.25, { w: 1.2, gloss: 1, shadow: 0.1 });
};
const colds: Record<string, (e: Emb) => void> = {
  /** What grows on a washing line overnight: needles, on both sides, and the line still to be seen between them. */
  'smother/hoar': (e) => {
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const x = -14 + i * 2.5 + (e.rnd() - 0.5) * 1.6, l = 3.6 + e.rnd() * 5.4, a = sd * (HALF - 0.5 - e.rnd() * 0.5), qx = x + Math.cos(a) * l, qy = sd * 1.7 + Math.sin(a) * l;
        e.line(x, sd * 1.7, qx, qy, RIME(e.rnd() * 0.75), { w: 1.3, gloss: 1, shadow: 0.35 });
        if (l > 6) for (const d of [-0.8, 0.8]) e.line(lerp(x, qx, 0.55), lerp(sd * 1.7, qy, 0.55), lerp(x, qx, 0.55) + Math.cos(a + d) * 2.6, lerp(sd * 1.7, qy, 0.55) + Math.sin(a + d) * 2.6, RIME(0.3 + e.rnd() * 0.5), { w: 0.95, gloss: 1, shadow: 0.15 });
      }
      e.back(S.pts(-15, sd * 2, 15, sd * 2), RIME(0.15), { w: 1.5, len: 5, gloss: 1, shadow: 0.4 });
    }
  },
  /** Hanging off the edge of something: a few together, and no two of them the same age. */
  'smother/icicles': (e) => {
    for (const [x, l, wd, a] of [[-15, 9, 3.6, 0.03], [-9.5, 21, 4.8, -0.02], [-4, 6, 3.2, 0], [1, 30, 5.4, 0.01], [6.5, 13, 4.2, -0.03], [12, 5, 3, 0], [15.5, 17, 4.4, 0.02]] as const) icicle(e, x, -1, l, wd, HALF + a);
    for (let i = 0; i < 9; i++) e.knot(-17 + i * 4.2 + e.rnd() * 1.4, -1 + e.rnd() * 1.6, 1.3 + e.rnd() * 0.7, RIME(e.rnd() * 0.4), { shadow: 0.3, gloss: 0.9 });
  },
  /** Snow, where it has been let lie. */
  'smother/snow': (e) => {
    const b = S.blob(S.pts(-31, 3, -27, -5, -17, -10, -4, -9, 8, -13, 20, -9, 29, -4, 32, 3, 20, 5, 9, 8, -2, 5, -14, 8, -24, 5), 6);
    e.fabric(b, { color: 0xdfe7f1, weave: Weave.Felt, puff: 9, lift: 1.15, shadow: 0.5, pitch: 1.5 });
    e.paint(S.offset(b, -0.8), (x, y, r) => mix(0xf6f8fc, 0xbccade, clamp01((y + 11) / 20 + Math.abs(x) / 90 + (r - 0.5) * 0.3)), (x) => 0.1 + x * 0.008, { w: 2.1, len: 6.4, gloss: 0.5, shadow: 0.2 });
    for (let i = 0; i < 7; i++) e.knot(-24 + i * 8 + e.rnd() * 3, -3 - e.rnd() * 5, 1 + e.rnd() * 0.6, 0xffffff, { shadow: 0.1, gloss: 1 });
  },
  'smother/flake': (e) => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI + 0.26, c = Math.cos(a), n = Math.sin(a);
      e.line(-c * 9, -n * 9, c * 9, n * 9, RIME(0.05), { w: 1.8, gloss: 1, shadow: 0.35 });
      for (const sd of [-1, 1]) for (const d of [-0.9, 0.9]) e.line(c * 5 * sd, n * 5 * sd, c * 5 * sd + Math.cos(a + d) * 3.6 * sd, n * 5 * sd + Math.sin(a + d) * 3.6 * sd, RIME(0.3), { w: 1.4, gloss: 1, shadow: 0.2 });
    }
    e.knot(0, 0, 1.5, 0xf4f8fd, { shadow: 0.2 });
  },
  /** One row of what she is stuck in: it has come up round her out of the floor. */
  'smother/rind': (e) => {
    for (const [x, a, l, wd] of [[-12, -2.35, 21, 8], [12, -0.8, 19, 7.6], [-6.4, -1.86, 30, 9.6], [6.6, -1.2, 26, 9], [0.4, -1.52, 18, 9]] as const) {
      const q = S.leaf(x, 7, l, wd, a, 0.3), c = Math.cos(a), n = Math.sin(a);
      e.fabric(S.offset(q, 0.9), { color: 0x4d6290, weave: Weave.Silk, puff: 1.5, lift: 0.7, shadow: 0.85, gloss: 1 });
      // One face to the light, and one not.
      e.satin(q, (px, py, r) => mix((px - x) * -n + (py - 7) * c > 0 ? 0x6f97c9 : 0xcfe0f2, 0xa9c6e4, clamp01(((px - x) * c + (py - 7) * n) / l) * 0.5 + r * 0.12), a, { w: 1.5, len: 9, gloss: 1, shadow: 0.1 });
      e.line(x + c * 2, 7 + n * 2, x + c * l * 0.92, 7 + n * l * 0.92, 0xffffff, { w: 1.1, gloss: 1, shadow: 0 });
    }
  },
};

// ---------------------------------------------------------------------------------------------- loose clothes

interface Cut { cloth: import('../emb.ts').FabricOpts; seam: Rgb; trim: (e: Emb) => void; colors: Rgb[] }
const CUTS: Cut[] = [
  { // a duffel
    cloth: { color: 0x4f6170, weave: Weave.Felt }, seam: 0x93a5af, colors: [0x4f6170, 0x93a5af, 0xb9ab93],
    trim: (e) => {
      e.fabric(S.blob(S.pts(-15, -22, 0, -33, 15, -22, 10, -13, 0, -11, -10, -13), 5), { color: 0x445463, weave: Weave.Felt, puff: 7, lift: 1, shadow: 0.8 });
      e.satin(S.ellipse(0, -20.5, 7.6, 4.6), DARK, 0, { w: 1.5, gloss: 0.1 });
      for (const y of [-6, 5]) toggle(e, 1, y, 0.72);
    },
  },
  { // a mackintosh
    cloth: { color: 0x8a8598, weave: Weave.Silk, gloss: 1 }, seam: 0xc9c4cf, colors: [0x8a8598, 0xc9c4cf, 0x5d5870],
    trim: (e) => {
      for (const sd of [-1, 1]) e.fabric(S.pts(0, -22, sd * 14, -23, sd * 12, -9, sd * 3, -6), { color: 0x9b96a8, weave: Weave.Silk, gloss: 1, puff: 3, lift: 1, shadow: 0.9 });
      e.satin(S.ellipse(0, -21.5, 7, 3.4), DARK, 0, { w: 1.5, gloss: 0.1 });
      e.satinPath(S.pts(-20, 4, 20, 4), 5, 0x6f6b80, { w: 1.6, gloss: 0.6 });
      e.button(1, 4, 3.4, 0x9f97ad, 2, 0, INK);
      e.button(4, -3, 2.2, 0x5d5870, 2, 0.4, null);
    },
  },
  { // a tweed jacket
    cloth: { color: 0x6f687c, print: Print.Plaid, color2: 0x453c58, color3: 0xa89a86, scale: 12, weave: Weave.Burlap, pitch: 1.7 }, seam: 0xcdc4b6, colors: [0x6f687c, 0x453c58, 0xa89a86],
    trim: (e) => {
      for (const sd of [-1, 1]) e.fabric(S.pts(0, -2, sd * 5, -23, sd * 14, -22, sd * 9, -10), { color: 0x5b5268, weave: Weave.Felt, puff: 3, lift: 1, shadow: 0.9 });
      e.satin(S.ellipse(0, -21.5, 6.6, 3.4), DARK, 0, { w: 1.5, gloss: 0.1 });
      for (const y of [3, 11]) e.button(2, y, 2.6, 0x2b2438, 2, y, 0x9f97ad);
      e.back(S.pts(8, -6, 15, -7), 0x2b2438, { w: 1.4 });
    },
  },
  { // cord, with a collar like a spaniel
    cloth: { color: 0x77626a, weave: Weave.Corduroy, pitch: 1.7 }, seam: 0xcdc4b6, colors: [0x77626a, 0x9d8a90, 0x453a45],
    trim: (e) => {
      for (const sd of [-1, 1]) {
        const c = S.blob(S.pts(0, -21, sd * 12, -25, sd * 18, -14, sd * 9, -7, sd * 3, -10), 5);
        e.fabric(c, { color: 0xb3abb2, weave: Weave.Velvet, puff: 5, lift: 1, shadow: 0.9 });
      }
      e.satin(S.ellipse(0, -21.5, 6.4, 3.2), DARK, 0, { w: 1.5, gloss: 0.1 });
      for (const y of [-2, 8]) e.button(0, y, 2.8, 0x9f97ad, 4, y, INK);
    },
  },
];
/** The jumper, once it is off. Goes on having opinions. */
const WOOLLY = 4;

const clothes: Record<string, (e: Emb) => void> = {};
CUTS.forEach((c, i) => {
  clothes[`coat/b${i}`] = (e) => {
    const b = S.blob(S.pts(-15, -23, 0, -25, 15, -23, 19, -4, 24, 19, 0, 23, -24, 19, -19, -4), 5);
    e.fabric(b, { ...c.cloth, puff: 12, lift: 1, shadow: 0.85 });
    e.back(S.curve(S.pts(1, -18, 2, 2, 1, 22)), shade(c.cloth.color, -0.16), { w: 1.4 });
    e.run(S.curve(S.pts(-21, 16, 0, 19.4, 21, 16)), c.seam, { w: 1.3 });
    c.trim(e);
  };
  clothes[`coat/s${i}`] = (e) => {
    e.fabric(S.blob(S.pts(-5, -6, 8, -8, 25, -8, 27, 0, 25, 8, 8, 8, -5, 6), 5), { ...c.cloth, angle: 1.57, puff: 7.5, lift: 1.05, shadow: 0.85 });
    e.satin(S.ellipse(26, 0, 2.6, 6.4), DARK, 1.5, { w: 1.4, gloss: 0.1 });
    e.run(S.pts(20.6, -7, 21, 7), c.seam, { w: 1.2 });
  };
  /** Cut down to fit a piece of lint. Arms straight out, the way they go when there are too many layers. */
  clothes[`tot/c${i}`] = (e) => {
    for (const sd of [-1, 1]) e.fabric(S.xf(S.blob(S.pts(-3, -4.6, 6, -5.6, 12, -5, 13, 0, 12, 5, 6, 5.6, -3, 4.6), 4), { x: sd * 10, y: -7, rot: sd > 0 ? 0.32 : Math.PI - 0.32 }), { ...c.cloth, scale: 8, puff: 5, lift: 1.05, shadow: 0.8 });
    e.fabric(S.blob(S.pts(-10, -13, 10, -13, 14, 2, 17, 11, 0, 14, -17, 11, -14, 2), 5), { ...c.cloth, scale: 8, puff: 9, lift: 1.05, shadow: 0.85 });
    e.back(S.pts(0, -11, 0, 13), shade(c.cloth.color, -0.16), { w: 1.2 });
    e.run(S.curve(S.pts(-14, 9, 0, 11.4, 14, 9)), c.seam, { w: 1.1 });
    if (i === 0) for (const y of [-5, 3]) toggle(e, 0, y, 0.5);
    else for (const y of [-6, 0.5, 7]) e.button(0, y, 2, i === 2 ? 0x2b2438 : 0xb7b1c4, 2, y, null);
  };
});
clothes[`coat/b${WOOLLY}`] = (e) => {
  e.fabric(S.blob(S.pts(-20, -24, 0, -27, 20, -24, 25, 0, 26, 21, 0, 25, -26, 21, -25, 0), 5), { color: 0x756e80, weave: Weave.Felt, puff: 13, lift: 1, shadow: 0.85 });
  knit(e, S.pts(0, -22, 0, 15), (t) => 40 + t * 9, (_r, _u, x, y) => OAT(x * 1.8, y - 40, 46), { cw: 5.6, rh: 5.2, w: 2.9, round: 0.06 });
  rib(e, S.curve(S.pts(-26, 18, 0, 22, 26, 18)), 8, 0x9b939f, 2.2);
  rib(e, S.curve(S.pts(-12, -24, 0, -19, 12, -24)), 8, 0xb3abb2, 2.2);
  e.satin(S.ellipse(0, -25, 9, 3), DARK, 0, { w: 1.4, gloss: 0.1 });
};
clothes[`coat/s${WOOLLY}`] = (e) => {
  e.fabric(S.blob(S.pts(-5, -7, 10, -9, 30, -8, 32, 0, 30, 8, 10, 9, -5, 7), 5), { color: 0x756e80, weave: Weave.Felt, puff: 8, lift: 1.05, shadow: 0.85 });
  knit(e, S.pts(-3, 0, 24, 0), 15.5, (_r, u, x) => mix(0xb9b1b4, 0x857e90, u * u * 0.8 + x / 160), { cw: 5.2, rh: 5, w: 2.8 });
  rib(e, S.pts(24, 0, 32, 0), 15, 0x9b939f, 2);
};
/** Inside of the good coat, for when it is lying on its back. */
clothes['great/back'] = (e) => {
  e.fabric(S.blob(S.pts(-60, -52, 0, -60, 60, -52, 76, 0, 84, 48, 0, 56, -84, 48, -76, 0), 5), { color: 0x4c4663, weave: Weave.Silk, puff: 14, lift: 0.9, shadow: 0.9, gloss: 0.8 });
  for (const x of [-34, 0, 34]) e.run(S.curve(S.pts(x, -50, x * 1.2, 0, x * 1.36, 48)), 0x7c7596, { w: 1.3 });
  // A name tape. It has been unpicked.
  e.fabric(S.rect(-11, -46, 22, 8, 1), { color: 0xcdc4b6, weave: Weave.Linen, puff: 2, lift: 0.8, shadow: 0.7 });
};
clothes['tot/hat'] = (e) => {
  knit(e, S.curve(S.pts(-13, -3, 0, 0, 13, -3)), 6, () => WOOL.plum, { cw: 6, rh: 4.4, w: 2.8 });
  knit(e, S.curve(S.pts(-11, -8, 0, -5, 11, -8)), 6, () => WOOL.bone, { cw: 6, rh: 4.4, w: 2.8 });
  knit(e, S.curve(S.pts(-7, -12.6, 0, -10.6, 7, -12.6)), 6, () => WOOL.plum, { cw: 6, rh: 4.4, w: 2.8 });
  rib(e, S.curve(S.pts(-14, 1, 0, 4, 14, 1)), 5, WOOL.oat, 2);
  tuft(e, 0, -18, 6.4, WOOL.bone, 20);
};
clothes['hanger/wire'] = (e) => {
  const wire = (q: S.Shape): void => void e.stem(q, 0xaab4c4, { w: 2.1, gloss: 1 });
  wire(S.curve(S.pts(-18, 6, -9, 0, 0, -4, 9, 0, 18, 6)));
  wire(S.curve(S.pts(-18, 6, -19.4, 8.6, -16, 9.4, 0, 9, 16, 9.4, 19.4, 8.6, 18, 6)));
  wire(S.curve(S.pts(0, -4, 0.3, -9, 4.4, -13, 5.6, -18, 2, -22, -3.4, -22, -6, -18.4), 6));
  // Padded, in scraps, for a good dress.
  e.satinPath(S.curve(S.pts(-15, 4.4, -8, -0.4, -1.6, -3)), 5.4, (x) => (Math.floor((x + 40) / 4) & 1 ? 0x8f8798 : 0x647b94), { w: 1.6 });
};
clothes['coat/eye'] = (e) => void e.bead(0, 0, 2.3, FRAY.eye, { shadow: 0.1 });

// ---------------------------------------------------------------------------------------------- mittens

/** Wrist at the pivot, fingers toward -y, thumb on the right. */
const MITT = S.blob(S.pts(-9, 0, -11.5, -11, -10.5, -24, -4, -32, 5, -31, 10.5, -23, 11, -11, 9, 0), 5);
const THUMB = S.blob(S.pts(7, -5, 12, -13, 18, -17, 22, -12, 18, -5, 10, 1), 5);
const mitt = (e: Emb, c: Rgb, cuffC: Rgb, motif: (e: Emb) => void, stripes?: Rgb): void => {
  e.fabric(THUMB, { color: shade(c, -0.12), weave: Weave.Felt, puff: 6, lift: 1, shadow: 0.85 });
  knit(e, S.pts(9, -3, 17, -13), 8.4, () => shade(c, -0.03), { cw: 4.2, rh: 3.8, w: 2.4 });
  e.fabric(MITT, { color: shade(c, -0.12), weave: Weave.Felt, puff: 11, lift: 1, shadow: 0.85 });
  knit(e, S.pts(0, -33, 0, -1), (t) => (t < 0.28 ? 8 + 13.4 * Math.sqrt(1 - (1 - t / 0.28) ** 2) : 21.4 - (t - 0.28) * 3), (r) => (stripes !== undefined && r % 4 < 2 ? stripes : c), { cw: 4.3, rh: 3.9, w: 2.5 });
  motif(e);
  rib(e, S.pts(-10.5, 3, 10.5, 3), 9, cuffC, 2);
};
const snow = (c: Rgb) => (e: Emb): void => {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.26;
    e.line(-Math.cos(a) * 6.4, -15 - Math.sin(a) * 6.4, Math.cos(a) * 6.4, -15 + Math.sin(a) * 6.4, c, { w: 2, gloss: 0.3 });
  }
  e.knot(0, -15, 1.9, c);
};
const mittens: Record<string, (e: Emb) => void> = {
  'mitten/m0': (e) => mitt(e, WOOL.bone, WOOL.plum, snow(0x5f4a70)),
  'mitten/m1': (e) => mitt(e, 0x647b94, WOOL.bone, () => undefined, 0x8ea2b4),
  'mitten/m2': (e) => mitt(e, 0x7a666c, WOOL.oat, snow(WOOL.bone)),
  // By now she is using socks.
  'mitten/m3': (e) => {
    const k = S.blob(S.pts(-8, 2, -9, -14, -12, -27, -3, -36, 14, -34, 22, -26, 16, -18, 8, -13, 8, 2), 5);
    e.fabric(k, { color: 0x7a7588, weave: Weave.Felt, puff: 10, lift: 1, shadow: 0.85 });
    knit(e, S.curve(S.pts(0, 0, -1, -14, 0, -24, 12, -28)), 15, (r) => (r % 5 === 0 ? 0xb3abb2 : 0x8b8698), { cw: 4.3, rh: 3.9, w: 2.5 });
    e.satin(S.ellipse(17, -26, 5, 6), 0x647b94, 0.4, { w: 1.8 });
    rib(e, S.pts(-9, 3, 9, 3), 9, 0xb3abb2, 2);
  },
  // And this, which is off the back of the kitchen door.
  'mitten/m4': (e) => {
    const c = S.blob(S.pts(-11, 6, -13, -10, -12, -26, -4, -35, 7, -34, 12, -25, 13, -10, 12, 6), 5);
    e.fabric(S.blob(S.pts(9, -4, 15, -14, 22, -18, 25, -12, 20, -4, 12, 3), 5), { color: 0x9b95a6, print: Print.Gingham, color2: 0x647b94, scale: 6, puff: 6, lift: 1, shadow: 0.85 });
    e.fabric(c, { color: 0x9b95a6, print: Print.Gingham, color2: 0x647b94, scale: 7, puff: 12, lift: 1, shadow: 0.85 });
    for (const k of [-1, 1]) for (let i = -1; i <= 1; i++) e.run(S.pts(-10 * k, -26 + i * 11, 10 * k, -8 + i * 11), 0xd9d0c0, { w: 1.1 });
    e.satinPath(S.pts(-12.5, 5, 12.5, 5), 5.4, 0x4c5f78, { w: 1.7 });
  },
  'mitten/cord': (e) => {
    for (const [ph, c] of [[0, WOOL.bone], [Math.PI, WOOL.plum]] as const) {
      const p: S.Shape = [];
      for (let i = 0; i <= 6; i++) p.push(-6 + i * 2, Math.sin(i * 1.047 + ph) * 1.15);
      e.back(p, c, { w: 2, len: 3.4, gloss: 0.2, shadow: 0.7 });
    }
  },
};
const mittOf = (e: Enemy): string => {
  const v = e.n['v'] ?? 1;
  return `mitten/m${v <= 2 ? 0 : 1 + ((v - 3) % 4)}`;
};

// ---------------------------------------------------------------------------------------------- posing

/** Everything she does with her body is a handful of numbers, and every one of them is on a spring. */
interface Pose {
  y: number;
  lean: number;
  sx: number;
  sy: number;
  /** Arms: 0 hanging, 1.57 straight out, 2.6 up, below 0 folded across the front. */
  l: number;
  r: number;
  /** Foreshortening. */
  kl: number;
  kr: number;
  /** How far the good coat is held open. */
  open: number;
  hat: number;
  /** Where the face is pointing. */
  fx: number;
  fy: number;
  /** Mittens: 0 hanging off the end of the arm, 1 held up with the palms to us. */
  m: number;
  x: number;
}
const REST: Pose = { y: 0, lean: 0, sx: 1, sy: 1, l: 0.2, r: 0.2, kl: 1, kr: 1, open: 0.14, hat: 0, fx: 0, fy: 0, m: 0, x: 0 };
type Eyes = 'open' | 'shut' | 'wide' | 'cross' | 'none' | 'narrow';

interface View {
  t: number;
  hit: boolean;
  p: Pose;
  v: Pose;
  /** Slower things, dragged along behind: hats and spare sleeves. */
  lag: number;
  lagV: number;
  blink: number;
}
const VIEWS = new WeakMap<object, View>();
const zero = (): Pose => ({ y: 0, lean: 0, sx: 0, sy: 0, l: 0, r: 0, kl: 0, kr: 0, open: 0, hat: 0, fx: 0, fy: 0, m: 0, x: 0 });

const settle = (key: Enemy, want: Pose, t: number, k = 190, c = 17): View => {
  let q = VIEWS.get(key);
  if (!q) VIEWS.set(key, (q = { t, hit: false, p: { ...want }, v: zero(), lag: 0, lagV: 0, blink: 2 }));
  let dt = Math.min(0.05, Math.max(0, t - q.t));
  q.t = t;
  const e = key as Enemy, hit = e.flash > 0.09;
  if (hit && !q.hit) {
    const sd = Math.sin(t * 37) < 0 ? -1 : 1;
    q.v.sy -= 1.5;
    q.v.sx += 1.1;
    q.v.lean += sd * 1.1;
    q.v.hat += 150;
    q.v.open += 2.4;
  }
  q.hit = hit;
  q.blink -= dt;
  if (q.blink < -0.13) q.blink = 1.6 + ((t * 7.13) % 1) * 2.6;
  while (dt > 1e-5) {
    const h = Math.min(dt, 1 / 120);
    dt -= h;
    for (const n of Object.keys(want) as (keyof Pose)[]) {
      q.v[n] += ((want[n] - q.p[n]) * k - q.v[n] * c) * h;
      q.p[n] += q.v[n] * h;
    }
    q.lagV += ((q.p.lean - q.lag) * 70 - q.lagV * 6) * h;
    q.lag += q.lagV * h;
  }
  return q;
};

const wob = (t: number, f: number, a: number): number => Math.sin(t * f) * a;

/** What each mood looks like. `T` is seconds into it. */
const mood = (e: Enemy, s: Smother | undefined, t: number): { p: Pose; eyes: Eyes; shake: number } => {
  const T = e.animT, p: Pose = { ...REST }, ph = s?.ph ?? 0, heavy = ph === 0, small = ph === 2, look = e.face;
  let eyes: Eyes = 'open', shake = small ? 0.22 : 0;
  p.fx = Math.cos(look) * (heavy ? 6 : small ? 2.4 : 4.6);
  p.fy = Math.sin(look) * (heavy ? 3.4 : small ? 1.4 : 2.6);
  const side = Math.cos(look) < 0 ? -1 : 1;
  const arms = (l: number, r = l): void => {
    p.l = l;
    p.r = r;
  };
  /** Arm on the side she is facing, then the other. */
  const lead = (a: number, b: number): void => (side > 0 ? arms(b, a) : arms(a, b));
  const f = small ? 4.4 : 2.1;
  p.sy = 1 + wob(t, f, 0.014);
  p.sx = 1 - wob(t, f, 0.01);
  switch (e.anim) {
    case 'pile': p.m = 0.5; p.sy = 0.4; p.sx = 1.24; arms(0.9); p.kl = p.kr = 0.7; p.hat = -16; eyes = T > 0.72 ? 'narrow' : 'none'; p.open = 0.3; break;
    case 'rise': p.sy = 1.06; p.sx = 0.96; arms(s?.game ? 3.15 : 0.7); p.m = 1; eyes = 'wide'; p.hat = 6; break;
    case 'walk': {
      const w = heavy ? 4.4 : 7, g = Math.sin(t * w);
      p.lean = g * (heavy ? 0.055 : 0.075);
      p.y = -Math.abs(Math.cos(t * w)) * 4;
      arms(0.22 + g * 0.16, 0.22 - g * 0.16);
      break;
    }
    case 'rest': p.sy *= 0.985; arms(0.14); p.hat = -2; break;
    case 'pockets': shake = 0.7; arms(0.62); p.kl = p.kr = 0.72; p.open = 0.16 + clamp01(T * 2) * 0.4; p.sy = 0.95 + clamp01(T * 1.6) * 0.1; p.sx = 1 + clamp01(T * 1.6) * 0.07; eyes = 'narrow'; break;
    case 'emptied': p.sy = 0.93; p.sx = 1.05; arms(0.95); p.open = 0.5; eyes = 'wide'; break;
    case 'rummage': shake = 1; lead(-0.75, 0.35); p.kr = p.kl = 0.86; p.open = 0.3; p.lean = side * 0.05; eyes = 'narrow'; break;
    case 'offer': arms(2.5); p.sy = 1.05; p.y = -4; p.hat = 3; break;
    case 'throw': arms(1.05); p.sy = 0.94; p.lean = side * 0.1; break;
    case 'wind': { const d = e.n['dir'] ?? 1, w = clamp01(T * 2.6); p.lean = -d * 0.13 * w * (Math.sin(look) > 0 ? -1 : 1); if (Math.cos(look - d) > 0) arms(0.5, 0.5 + 1.8 * w); else arms(0.5 + 1.8 * w, 0.5); p.sy = 1.03; p.hat = 2; break; }
    case 'swing': {
      // Goes round after it, eyes and all.
      const n = (s?.rx.length ?? 1) - 1, tx = s ? s.rx[n]! - e.x : 1, ty = s ? s.ry[n]! - e.y : 0, d = Math.hypot(tx, ty) || 1;
      p.lean = (tx / d) * 0.15; p.fx = (tx / d) * (heavy ? 7 : 5); p.fy = (ty / d) * (heavy ? 4 : 3); arms(1.1 - (tx / d) * 0.5, 1.1 + (tx / d) * 0.5); p.sy = 0.97 - (ty / d) * 0.02; eyes = 'narrow'; break;
    }
    case 'spent': p.lean = side * 0.07; lead(1.15, 0.5); p.sy = 0.95; p.sx = 1.02; break;
    case 'tug': { const j = e.n['jerk'] ?? 0; p.lean = -side * (0.09 + j * 0.16); lead(1.25, -0.7); p.y = j * 5; eyes = 'wide'; shake = 0.25; break; }
    case 'open': { const w = clamp01(T * 3.4); arms(0.3 + 1.75 * w); p.sy = 1 + 0.06 * w; p.y = -4 * w; p.open = 0.14 + 0.5 * w; p.hat = 5 * w; eyes = 'shut'; break; }
    case 'close': arms(-0.95); p.kl = p.kr = 0.94; p.sy = 0.93; p.sx = 1.05; eyes = 'shut'; break;
    case 'cuddle': arms(-0.95); p.kl = p.kr = 0.94; p.lean = wob(t, 7, 0.05); p.sy = 0.96; eyes = 'shut'; break;
    case 'hug': {
      const h = s?.hug ?? 0, pat = Math.max(0, 1 - Math.abs(h - 0.27) / 0.09, 1 - Math.abs(h - 0.49) / 0.09), sq = h > 0.7 ? 1 : 0;
      // Round the doll, not across her: one sleeve each side, and the odd pat.
      const a = small ? -0.95 : heavy ? -0.5 : -0.3;
      arms(a - sq * 0.14, a + pat * 0.42 - sq * 0.14); p.kl = p.kr = 0.94; p.sy = 0.96 - sq * 0.09; p.sx = 1.03 + sq * 0.07; p.lean = wob(t, 5, 0.03); eyes = 'shut'; break;
    }
    case 'content': arms(-0.8); p.lean = wob(t, 4.6, 0.075); p.sy = 0.98; p.hat = 2; eyes = 'shut'; break;
    case 'reel': { const g = Math.sin(t * 10); arms(0.9 + g * 0.5, 0.9 - g * 0.5); p.kl = 0.85 - g * 0.12; p.kr = 0.85 + g * 0.12; p.lean = -side * 0.08; p.sy = 0.98 + Math.abs(g) * 0.03; break; }
    case 'stagger': p.lean = Math.sin(T * 15) * 0.13 * Math.exp(-T * 3); arms(0.95 + wob(t, 13, 0.2), 0.95 - wob(t, 13, 0.2)); p.sy = 0.95; eyes = 'wide'; break;
    case 'dizzy': p.lean = Math.sin(T * 5.2) * 0.15; p.y = -Math.abs(Math.cos(T * 5.2)) * 3; arms(1.2 + wob(t, 9, 0.4), 1.2 - wob(t, 9, 0.4)); p.fx = Math.cos(t * 7) * (small ? 2.4 : 5); p.fy = Math.sin(t * 7) * (small ? 1.4 : 3); eyes = 'cross'; break;
    case 'unbutton': { const w = clamp01(T / 0.95); shake = 0.4 + w * 0.8; p.open = 0.14 + w * w * 1.25; arms(0.4 + w * 1.5); p.sy = 1 + wob(t, 24, 0.02) + w * 0.05; p.lean = wob(t, 17, 0.05); eyes = 'narrow'; break; }
    case 'bundled': { const j = Math.sin(t * 19) * 0.5 + Math.sin(t * 31) * 0.5; arms(-0.5); p.kl = p.kr = 0.7; p.lean = j * 0.07; p.sx = 1 + Math.sin(t * 23) * 0.03; p.sy = 0.95 - Math.sin(t * 23) * 0.03; eyes = 'none'; break; }
    case 'strain': shake = 1.2 * clamp01(T * 2); p.sx = 1 + clamp01(T * 1.7) * 0.16; p.sy = 0.96 + clamp01(T * 1.7) * 0.06; arms(-0.2); eyes = 'none'; break;
    case 'burst': arms(2.1); p.sy = 1.09; p.sx = 0.95; p.y = -6; p.hat = 14; eyes = 'wide'; break;
    // ---- the jumper
    case 'bared': p.sy = T < 0.25 ? 1.1 : 0.99; arms(0.5); p.fx = 0; p.fy = 2.4; eyes = T < 0.5 ? 'wide' : 'open'; p.lean = wob(t, 9, 0.03) * Math.exp(-T); break;
    case 'overhead': { const j = Math.sin(t * 15) + Math.sin(t * 23) * 0.6; arms(2.7 + j * 0.12); p.sy = 1.1 + j * 0.02; p.lean = j * 0.09; p.y = -Math.abs(Math.sin(t * 8)) * 4; p.open = clamp01(T / 1.2); eyes = 'none'; break; }
    case 'tied': { const j = Math.sin(t * 17); arms(1.35 + j * 0.12, 1.35 - j * 0.12); p.lean = j * 0.05; p.sy = 0.97; p.y = Math.abs(j) * 2; eyes = 'wide'; shake = 0.3; break; }
    case 'cuffed': arms(-0.62); p.kl = p.kr = 0.72; p.lean = Math.sin(T * 9) * 0.1 * Math.exp(-T * 1.3); p.sx = 0.92; p.sy = 1.04; eyes = T < 0.35 ? 'cross' : 'wide'; shake = 0.4; break;
    // ---- the little coat
    case 'cold': arms(-0.7); shake = 0.9; p.sy = 0.96; eyes = 'wide'; p.fy = 1; break;
    case 'shiver': arms(-0.72); shake = 1.1; p.sy = 0.95; p.sx = 0.97; eyes = Math.sin(t * 2.4) > 0.5 ? 'narrow' : 'open'; break;
    case 'scurry': { const g = Math.sin(t * 19); p.lean = side * 0.12 + g * 0.05; p.y = -Math.abs(g) * 5; arms(0.7 + g * 0.35, 0.7 - g * 0.35); eyes = 'wide'; break; }
    case 'crouch': p.sy = 0.78; p.sx = 1.12; p.lean = -side * 0.12; arms(0.95); shake = 0.6; eyes = 'narrow'; break;
    case 'dash': p.sy = 1.1; p.sx = 0.9; arms(1.9); p.lean = side * 0.3; eyes = 'narrow'; break;
    case 'land': p.sy = 0.84; p.sx = 1.12; arms(1.1); eyes = 'wide'; break;
    case 'haul': { const w = clamp01(T / 0.5); p.lean = -side * (0.1 + 0.24 * w); arms(1.2 + wob(t, 21, 0.1)); p.sy = 0.95; shake = 0.5; eyes = 'narrow'; break; }
    case 'trip': p.lean = side * 1.2; arms(2.2); p.y = -8; eyes = 'wide'; break;
    case 'down': p.lean = side * (1.45 + Math.sin(T * 8) * 0.06 * Math.exp(-T)); p.y = 6; arms(1.5 + wob(t, 5, 0.12), 1.7 - wob(t, 5, 0.12)); shake = 0; eyes = 'cross'; break;
    // ---- leaning on "catch"
    case 'keep': {
      // From one foot to the other. Hands up.
      const g = Math.sin(t * (heavy ? 6.2 : 8)), v = clamp01(T * 5);
      p.lean = g * 0.07; p.y = -Math.abs(g) * 5; p.sy = 0.955; p.sx = 1.02; arms(0.2 + (1.45 + g * 0.14) * v, 0.2 + (1.45 - g * 0.14) * v); p.open = 0.3; p.m = v; eyes = 'wide'; break;
    }
    case 'snatch': arms(2.75); p.m = 1; p.sy = 1.07; p.sx = 0.96; p.y = -6; p.hat = 5; p.open = 0.34; eyes = 'wide'; break;
    case 'got': arms(3.2); p.m = 1; p.sy = 0.93 + clamp01(T * 5) * 0.12; p.lean = -side * 0.15 * Math.exp(-T * 6); p.hat = 6; p.open = 0.3; eyes = T < 0.12 ? 'shut' : 'wide'; break;
    case 'aim': { const v = smoothstep(0, 0.3, T); lead(lerp(3.1, -0.7, v), lerp(3.1, 1.9, v)); p.m = 1 - v; p.lean = -side * 0.17 * v; p.sy = 1.02 - 0.05 * v; p.y = -3 * v; eyes = 'narrow'; break; }
    case 'bowl': { const v = Math.exp(-T * 2.2); lead(1.25 * v + 0.25, -0.75 * v + 0.2); p.lean = side * 0.24 * v; p.sy = 1 - 0.12 * v; p.sx = 1 + 0.06 * v; p.hat = -4; eyes = 'narrow'; break; }
    case 'windup': arms(0.95 + wob(t, 21, 0.4), 0.95 + Math.cos(t * 21) * 0.4); p.kl = p.kr = 0.7; p.m = 0.6; p.lean = wob(t, 10.5, 0.03); p.fy += 2; eyes = 'narrow'; break;
    case 'watch': {
      // It goes from one of them to the other, and so do her eyes.
      const b = s?.game?.ball, dx = b ? b.x - e.x : 0, dy = b ? b.y - e.y : 1, d = Math.hypot(dx, dy) || 1;
      arms(0.55 + wob(t, 9, 0.12), 0.55 - wob(t, 9, 0.12)); p.y = -Math.abs(Math.sin(t * 9)) * 4; if (b) (p.fx = (dx / d) * 5), (p.fy = (dy / d) * 3), (p.lean = (dx / d) * 0.08); eyes = 'wide'; break;
    }
    // Down on her heels, and only looking at one thing.
    case 'poise': { const v = clamp01(T * 5); p.sy = 1 - 0.2 * v; p.sx = 1 + 0.11 * v; p.lean = -side * 0.14 * v; arms(0.2 + 0.85 * v + wob(t, 26, 0.05)); p.m = v; p.hat = -4 * v; shake = 0.45; eyes = 'narrow'; break; }
    // Full length, whichever way that is.
    case 'dive':
    case 'flop': {
      const v = e.anim === 'dive' ? 1 - Math.exp(-T * 18) : 1, l = look + HALF, u = Math.exp(-T * 7);
      p.lean = clamp(Math.atan2(Math.sin(l), Math.cos(l)), -2.4, 2.4) * v; p.x = -Math.cos(look) * 92 * v; p.y = -Math.sin(look) * 70 * v - (e.anim === 'dive' ? 16 * v : 0); arms(2.95 + wob(t, 7, 0.05)); p.m = 1; p.open = 0.4; p.hat = 9; p.sy = e.anim === 'dive' ? 1.07 : 1 - 0.1 * u; eyes = e.anim === 'flop' && T < 0.22 ? 'shut' : 'wide'; break;
    }
    // On her back, with her boots in the air.
    case 'over': { const u = 1 - Math.exp(-T * 9); p.lean = -side * (small ? 1.4 : 1.22) * u + Math.sin(T * 11) * 0.09 * Math.exp(-T * 2.2); arms(1.7 + wob(t, 6, 0.2), 1.5 - wob(t, 5, 0.2)); p.y = -Math.sin(clamp01(T / 0.22) * Math.PI) * 16; p.open = 0.5; p.hat = 5; p.sy = 0.97; eyes = 'cross'; shake = 0; break; }
    case 'beg': { const g = Math.sin(t * 15); arms(2.3 + g * 0.3, 2.3 - g * 0.3); p.y = -Math.abs(g) * 6; p.lean = g * 0.06; eyes = 'wide'; break; }
    // ---- leaning on "death"
    case 'ahh': {
      // Up, and up, and for a moment nothing at all.
      const v = smoothstep(0, 0.6, T), hush = T > 0.62 ? 0 : 1;
      arms(-0.6 + v * 1.3, -0.6 + v * 1.3); p.kl = p.kr = 0.8; p.lean = -side * 0.15 * v; p.sy = 1 + 0.11 * v; p.sx = 1 - 0.04 * v; p.y = -6 * v; p.hat = 7 * v; p.fy = -4 * v; p.open = 0.14 + 0.3 * v; shake = (0.3 + v * 0.7) * hush; eyes = T < 0.12 ? 'narrow' : 'shut'; break;
    }
    case 'choo': { const v = Math.exp(-T * 4.5); p.lean = side * 0.34 * v; p.sy = 1 - 0.24 * v; p.sx = 1 + 0.13 * v; p.y = 5 * v; arms(0.3 + 1.1 * v, 0.3 + 1.1 * v); p.hat = 34 * v; p.open = 0.2 + 0.6 * v; eyes = T < 0.3 ? 'shut' : 'wide'; break; }
    case 'stamp': { const v = clamp01(T * 3), g = Math.sin(T * 15); arms(-0.62); p.kl = p.kr = 0.9; p.lean = g * 0.09 * v; p.y = -Math.abs(g) * 9 * v; p.sy = 1 - 0.03 * v; shake = 0.35; eyes = 'narrow'; break; }
    case 'stamped': { const v = Math.exp(-T * 9); arms(-0.4); p.sy = 1 - 0.15 * v; p.sx = 1 + 0.09 * v; p.y = 4 * v; p.hat = 12 * v; eyes = 'narrow'; break; }
    // Not a muscle.
    case 'stiff': arms(0.95, 0.7); p.sy = 1.04; p.sx = 0.96; p.lean = -side * 0.05; p.hat = 3; eyes = 'wide'; shake = 0; break;
    // Somebody has put a coat round it. It stops.
    case 'warm': arms(-0.6); shake = T < 0.35 ? 0.5 : 0; p.sy = 1 + wob(t, 1.9, 0.012); p.lean = wob(t, 1.3, 0.025); eyes = T < 0.3 ? 'wide' : 'shut'; break;
    default: break;
  }
  // Arms round herself, and going at it like a sewing machine.
  if (s?.cold && (e.anim === 'walk' || e.anim === 'rest' || e.anim === 'scurry')) arms(-0.62 + wob(t, 23, 0.05), -0.62 - wob(t, 23, 0.05)), (p.kl = p.kr = 0.9), (p.sy *= 0.97), (shake = 0.5);
  return { p, eyes, shake };
};

/** Draws the eyes in their dark. Blinks, widens, screws them up. */
const face = (g: Rig, q: View, x: number, y: number, rot: number, eyes: Eyes, gap: number, size: number, laid = false): void => {
  if (eyes === 'none') return;
  const blink = q.blink < 0 ? Math.max(0.08, Math.abs(q.blink + 0.065) / 0.065) : 1, c = laid ? Math.cos(rot) : 1, n = laid ? Math.sin(rot) : rot;
  for (const sd of [-1, 1]) {
    const ex = x + sd * gap * c + q.p.fx, ey = y + q.p.fy + sd * gap * n;
    if (eyes === 'shut') g.part('smother/lid', ex, ey, rot, size, size, { glow: 0.5 });
    else if (eyes === 'cross') g.part('smother/cross', ex, ey, rot, size * 0.9, size * 0.9, { glow: 0.4 });
    else g.part('smother/eye', ex, ey, rot, size * (eyes === 'wide' ? 1.16 : 1), size * (eyes === 'wide' ? 1.2 : eyes === 'narrow' ? 0.52 : 1) * blink, { glow: 0.45 });
  }
};

/** Has she somebody in her arms? Then the arms are drawn in front of whoever it is, by `drawEmbrace`. */
const hugging = (e: Enemy, s: Smother | undefined): boolean => !!s && s.hug >= 0 && s.ph < 2 && e.anim === 'hug';

/** Both sleeves round the doll. She keeps her head out of it, and her feet off the floor. */
const drawEmbrace = (g: Rig, e: Enemy, s: Smother, dy: number): void => {
  const p = VIEWS.get(e)?.p;
  if (!p) return;
  const big = s.ph === 0, K = big ? 0.88 : 0.9, F = e.r * (big ? 0.56 : 0.62), sx = p.sx * K, sy = p.sy * K, c = Math.cos(p.lean), n = Math.sin(p.lean);
  for (const sd of [-1, 1]) {
    const u = sd * (big ? 72 : 35), v = big ? -101 : -77, a = sd < 0 ? p.l : p.r;
    g.part(big ? 'smother/sleeve' : 'smother/wsleeve', (u * c - v * n) * sx, (u * n + v * c) * sy + p.y + F + dy, HALF - sd * a + p.lean, (sd < 0 ? p.kl : p.kr) * sx, sd * sy);
  }
};

/** The ball, with whatever it has gone over looking out of it. (Or `only` that, if the ball is somewhere else.) */
const drawBall = (g: Rig, x: number, y: number, rot: number, k: number, n: number, needles = true, only = false): void => {
  if (needles && !only) g.part('smother/needles', x, y, rot, 0.5 + k * 0.52);
  const r = BALL * (only ? 0.55 : 0.86) * k;
  for (let i = 0; i < Math.min(7, n); i++) {
    const a = rot + i * 2.4;
    g.part('lint/body', x + Math.cos(a) * r, y + Math.sin(a) * r, a + HALF, 0.6 * Math.max(0.8, k));
  }
  if (!only) g.part('smother/ball', x, y, rot, k);
};
const inHand = (s: Smother): number => ballR(s.game!) / BALL;
const ALOFT = new Set(['pile', 'rise', 'got', 'aim', 'flop']);
/** Where she has it, in body units: over her head, or against her chest; or in the one hand, on its way round behind. */
const held = (e: Enemy, p: Pose, k: number): [number, number] => {
  const T = e.animT, sd = Math.cos(e.face) < 0 ? -1 : 1;
  if (e.anim === 'pile') return [0, -176];
  if (e.anim === 'aim') {
    const v = smoothstep(0, 0.3, T), a = HALF + sd * (sd > 0 ? p.l : p.r);
    return [lerp(0, -sd * 60 * k + Math.cos(a) * 112 * k, v), lerp(-246 * k, -104 * k + Math.sin(a) * 112 * k, v)];
  }
  if (e.anim === 'flop') return [0, -232 * k];
  if (e.anim === 'rise' || e.anim === 'got') return [0, (-246 + 16 * Math.exp(-T * 7)) * k];
  return [0, -64 * k];
};

/** Off her feet, and they have come along. */
const LAID = new Set(['over', 'dive', 'flop']);

/** The heap. */
const drawHeap = (g: Rig, e: Enemy, s: Smother | undefined, t: number): void => {
  const m = mood(e, s, t), q = settle(e, m.p, t, 150, 15), p = q.p;
  const jx = m.shake * Math.sin(t * 61) * 1.6, jy = m.shake * Math.cos(t * 53) * 1.2;
  const K = 0.88, F = e.r * 0.56, lean = p.lean, sx = p.sx * K, sy = p.sy * K;
  // Everything hangs off a point on the leaning body: (u, v) in body units.
  const at = (u: number, v: number, l = lean): [number, number] => [(u * Math.cos(l) - v * Math.sin(l)) * sx + p.x + jx, (u * Math.sin(l) + v * Math.cos(l)) * sy + p.y + jy + F];
  const put = (n: string, u: number, v: number, rot = 0, kx = 1, ky = 1, extra?: DrawOpts): void => {
    const c = at(u, v);
    g.part(n, c[0], c[1], rot + lean, kx * sx, ky * sy, extra);
  };
  const step = e.anim === 'walk' ? Math.sin(t * 4.4) : e.anim === 'keep' ? Math.sin(t * 6.2) : 0, over = LAID.has(e.anim), game = s?.game;
  if (over) for (const sd of [-1, 1]) put('smother/boot', sd * 17, 6 + wob(t, 8, 4) * sd, wob(t, 8, 0.25), sd, 1);
  else {
    g.part('smother/boot', -16, F + 3 - Math.max(0, step) * 8, step * 0.12, -1, 1);
    g.part('smother/boot', 16, F + 3 - Math.max(0, -step) * 8, step * 0.12, 1, 1);
  }
  // Spare sleeves, waving about behind on their own account.
  const fl = q.lag * 2.4;
  put('smother/flapA', -64, -96, Math.PI + 0.62 + fl + wob(t, 2.3, 0.08), 1, -1);
  put('smother/flapB', 62, -102, -0.72 + fl + wob(t + 2, 2.7, 0.08));
  put('smother/flapA', 70, -56, 0.42 + fl * 0.7 + wob(t + 4, 2.1, 0.07), 0.95, 0.95);
  put('smother/flapB', -72, -50, Math.PI - 0.34 + fl * 0.7 + wob(t + 1, 1.9, 0.07), 0.95, -0.95);
  put('smother/collars', 0, -118, q.lag * 0.5);
  put('smother/hems', 0, -4, -lean * 0.7);
  put('smother/mound', 0, -10);
  put('smother/belly', 0, -9);
  // Arms go behind the lapels when they are up, in front when they are down, and across when there is somebody in them.
  const arm = (left: boolean): void => {
    const a = left ? p.l : p.r, up = smoothstep(0.6, 1.5, a), sd = left ? -1 : 1, u = sd * (72 - up * 10), v = -101 - up * 3, k = left ? p.kl : p.kr, rot = HALF - sd * a;
    put('smother/sleeve', u, v, rot, k, sd);
    if (game) put('smother/mitt', u + Math.cos(rot) * 82 * k, v + Math.sin(rot) * 82, sd * lerp(Math.PI - a, 0.3 + (a - 1.4) * -0.35, p.m), -sd * 1.04, 1.04);
  };
  const ball = (): void => {
    const h = held(e, p, 1), c = at(h[0], h[1]);
    drawBall(g, c[0], c[1], lean + wob(t, 3, 0.08), inHand(s!), game!.n, true, !!game!.ball);
  };
  if (p.l > 0.95) arm(true);
  if (p.r > 0.95) arm(false);
  put('smother/panel', -57, -108, p.open + q.lag * 0.4, -1, 0.9);
  put('smother/panel', 57, -108, -p.open + q.lag * 0.4, 1, 0.9);
  if (p.l > -0.25 && p.l <= 0.95) arm(true);
  if (p.r > -0.25 && p.r <= 0.95) arm(false);
  if (s?.cold) for (const [u, v, k] of [[-62, -4, 0.95], [-24, 1, -0.7], [37, -1, 0.85], [71, -7, -0.6]] as const) put('smother/icicles', u, v, -lean * 0.8, k, Math.abs(k));
  put('smother/cardi', 0, -98, q.lag * 0.3);
  if (s?.cold) for (const sd of [-1, 1]) put('smother/snow', sd * 53, -113, sd * 0.34 + q.lag * 0.3, sd * 0.92, 0.9);
  put('smother/gap', 0, -138);
  const f = at(0, -140);
  face(g, q, f[0], f[1], lean, m.eyes, 13, 1.06, over);
  put('smother/muffler', 0, -116, 0, 1.04, 1.04);
  if (game?.has && !ALOFT.has(e.anim)) ball();
  if (!hugging(e, s)) {
    if (p.l <= -0.25) arm(true);
    if (p.r <= -0.25) arm(false);
  }
  if (e.anim === 'offer') {
    const c = at(0, -214 - Math.min(1, e.animT * 7) * 14);
    drawCoat(g, e.n['coat'] ?? 0, c[0], c[1], lean + Math.sin(t * 17) * 0.06, 1.06, { l: 0.2, r: 0.2 });
  }
  // Hats: each one a little later than the one below.
  const hl = p.hat, r1 = lean + (q.lag - lean) * 1.2, r2 = lean + (q.lag - lean) * 2.4, r3 = lean + (q.lag - lean) * 3.6;
  const h1 = at(0, -156 - hl * 0.4, r1), h2 = at(1, -184 - hl, r2), h3 = at(3, -207 - hl * 1.7, r3);
  g.part('smother/bobble', h1[0], h1[1], r1 * 1.1, sx * 0.96, sy * 0.86);
  g.part('smother/trilby', h2[0], h2[1], r2 * 1.3 - 0.09, sx * 0.84, sy * 0.84);
  g.part('smother/bonnet', h3[0], h3[1], r3 * 1.6 + 0.16, sx * 0.86, sy * 0.86);
  if (s?.cold) for (const [h, r, u, v, k] of [[h2, r2, -13, -7, 0.52], [h3, r3, 1, -15, 0.3]] as const) g.part('smother/snow', h[0] + (u * Math.cos(r) - v * Math.sin(r)) * sx, h[1] + (u * Math.sin(r) + v * Math.cos(r)) * sy, r, k * sx, k * sy);
  if (game?.has && ALOFT.has(e.anim)) ball();
  if (game && e.anim === 'windup') {
    const c = at(0, -62);
    drawBall(g, c[0], c[1], t * 9, 0.25 + clamp01(e.animT / 0.8) * 0.55, 0);
  }
};

// ---------------------------------------------------------------------------------------------- string, drawn

type Line = number[];
/** Lays little lengths of something end to end along a polyline of screen points. */
const along = (g: Rig, pts: Line, step: number, f: (x: number, y: number, rot: number, i: number, left: number) => void, back = false): void => {
  const n = pts.length / 2;
  let total = 0;
  for (let i = 1; i < n; i++) total += Math.hypot(pts[i * 2]! - pts[i * 2 - 2]!, pts[i * 2 + 1]! - pts[i * 2 - 1]!);
  const count = Math.max(1, Math.round(total / step)), at = total / count;
  let seg = 1, acc = 0;
  for (let k = 0; k < count; k++) {
    const d = (k + 0.5) * at;
    let l = 0;
    while (seg < n) {
      l = Math.hypot(pts[seg * 2]! - pts[seg * 2 - 2]!, pts[seg * 2 + 1]! - pts[seg * 2 - 1]!);
      if (acc + l >= d || seg === n - 1) break;
      acc += l;
      seg++;
    }
    const u = l > 0 ? clamp01((d - acc) / l) : 0, ax = pts[seg * 2 - 2]!, ay = pts[seg * 2 - 1]!, bx = pts[seg * 2]!, by = pts[seg * 2 + 1]!;
    f(lerp(ax, bx, u), lerp(ay, by, u), Math.atan2(by - ay, bx - ax), back ? count - 1 - k : k, total - d);
  }
  void g;
};

/** Height of her neck, under each layer. */
const NECK = [72, 61, 27] as const;

/** Height of the scarf off the floor at `u` along it. */
const scarfZ = (s: Smother, u: number): number => {
  const H = NECK[s.ph] * clamp(VIEWS.get(s.e)?.p.sy ?? 1, 0.3, 1.2);
  if (s.scarf === 'held') return lerp(H, 16, u) - Math.sin(u * Math.PI) * 10;
  if (s.scarf === 'caught') return lerp(H, 6, u);
  const k = (1 - u) ** 1.7;
  return H * k + s.lift * 34 * Math.sin(u * Math.PI) * (s.scarf === 'wind' ? 1.5 : 0.5) + (s.scarf === 'wind' ? u * 26 * s.lift : 0);
};

/** The scarf between two heights above the floor, relative to (ox, oy). */
const drawScarf = (g: Rig, s: Smother, ox: number, oy: number, high: boolean): void => {
  const n = s.rx.length, pts: Line = [], split = 13;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), z = scarfZ(s, u);
    if (high ? z >= split || (i > 0 && scarfZ(s, (i - 1) / (n - 1)) >= split) : z < split || (i + 1 < n && scarfZ(s, (i + 1) / (n - 1)) < split)) pts.push(s.rx[i]! - ox, s.ry[i]! - oy - z);
  }
  if (pts.length < 4) return;
  const tip = !high || scarfZ(s, 1) >= split;
  along(g, pts, 11.6, (x, y, r, _i, left) => g.part(Math.floor(left / 27) & 1 ? 'smother/knitB' : 'smother/knitA', x, y, r));
  if (tip && s.scarf !== 'held' && !(s.tail && (s.tail.strung || s.tail.yank))) {
    const m = pts.length, a = Math.atan2(pts[m - 1]! - pts[m - 3]!, pts[m - 2]! - pts[m - 4]!);
    g.part('smother/tassel', pts[m - 2]!, pts[m - 1]!, a);
  }
};

const cord = (g: Rig, x0: number, y0: number, x1: number, y1: number, slack: number): void => {
  const pts: Line = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    pts.push(lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * slack);
  }
  along(g, pts, 11.4, (x, y, r) => g.part('mitten/cord', x, y, r));
};

// ---------------------------------------------------------------------------------------------- the other two of her

const frame = (e: Enemy, m: { shake: number }, q: View, K: number, t: number, foot: number) => {
  const p = q.p, jx = m.shake * Math.sin(t * 61) * 1.6, jy = m.shake * Math.cos(t * 53) * 1.1, sx = p.sx * K, sy = p.sy * K, F = e.r * foot;
  return {
    sx, sy, F,
    at: (u: number, v: number, l = p.lean): [number, number] => [(u * Math.cos(l) - v * Math.sin(l)) * sx + p.x + jx, (u * Math.sin(l) + v * Math.cos(l)) * sy + p.y + jy + F],
  };
};

/** The jumper: thinner than you thought, and the arms are miles too long. */
const drawJumper = (g: Rig, e: Enemy, s: Smother | undefined, t: number): void => {
  const m = mood(e, s, t), q = settle(e, m.p, t, 190, 15), p = q.p, c = frame(e, m, q, 0.9, t, 0.62), lean = p.lean, pull = e.anim === 'overhead' ? p.open : 0, game = s?.game;
  const put = (n: string, u: number, v: number, rot = 0, kx = 1, ky = 1, extra?: DrawOpts): void => {
    const o = c.at(u, v);
    g.part(n, o[0], o[1], rot + lean, kx * c.sx, ky * c.sy, extra);
  };
  const step = e.anim === 'walk' ? Math.sin(t * 7) : e.anim === 'keep' ? Math.sin(t * 8) : 0;
  if (LAID.has(e.anim)) for (const sd of [-1, 1]) put('smother/boot', sd * 14, 6 + wob(t, 8, 4) * sd, wob(t, 8, 0.25), sd, 1);
  else {
    g.part('smother/boot', -14, c.F + 3 - Math.max(0, step) * 9, step * 0.16, -1, 1);
    g.part('smother/boot', 14, c.F + 3 - Math.max(0, -step) * 9, step * 0.16, 1, 1);
  }
  // The jumper goes up over her head and stays there.
  const lift = -44 * pull;
  if (pull > 0.05) put('smother/little', 0, -10, 0, 1.12, 1.1);
  else put('smother/petticoat', 0, -6);
  const cuffs: [number, number][] = [];
  const arm = (left: boolean): void => {
    const a = left ? p.l : p.r, sd = left ? -1 : 1, up = smoothstep(0.6, 1.5, a), k = left ? p.kl : p.kr, rot = HALF - sd * a, u = sd * (35 - up * 4), v = -77 + lift - up * 7;
    if (!hugging(e, s)) put('smother/wsleeve', u, v, rot, k, sd);
    const o = c.at(u, v), L = 73 * k * c.sx;
    cuffs[left ? 0 : 1] = [o[0] + Math.cos(rot + lean) * L, o[1] + Math.sin(rot + lean) * L];
  };
  const back = (a: number): boolean => a > 0.95;
  if (back(p.l)) arm(true);
  if (back(p.r)) arm(false);
  put('smother/jumper', 0, -9 + lift, 0, 1 + pull * 0.1, 1 - pull * 0.12);
  if (!back(p.l) && p.l > -0.25) arm(true);
  if (!back(p.r) && p.r > -0.25) arm(false);
  if (pull < 0.25) {
    put('smother/gap', 0, -121, 0, 0.92, 0.92);
    const f = c.at(0, -124);
    face(g, q, f[0], f[1], lean, m.eyes, 11.5, 0.98, LAID.has(e.anim));
  }
  if (s?.cold) {
    for (const [u, k] of [[-31, 0.72], [26, -0.86]] as const) put('smother/icicles', u, -13 + lift, -lean * 0.8, k, Math.abs(k) * 0.9);
    for (const sd of [-1, 1]) put('smother/snow', sd * 27, -91 + lift, sd * 0.3, sd * 0.56, 0.62);
  }
  put('smother/rollneck', 0, -103 + lift);
  if (pull < 0.25) put('smother/muffler', 0, -99, 0.05, 0.86, 0.72);
  const ball = (k = 1, h = held(e, p, 0.8), rot = lean + wob(t, 3, 0.08)): void => {
    const o = c.at(h[0], h[1]);
    drawBall(g, o[0], o[1], rot, k * (game!.has ? inHand(s!) : 1), game!.n, true, !!game!.ball);
  };
  if (game?.has && !carried(s!) && !ALOFT.has(e.anim)) ball();
  if (p.l <= -0.25) arm(true);
  if (p.r <= -0.25) arm(false);
  const r1 = lean + (q.lag - lean) * 1.3, h = c.at(0, -136 - p.hat * 0.5 + lift * 0.9, r1);
  g.part('smother/bobble', h[0], h[1], r1 * 1.2, c.sx * 0.94, c.sy * 0.9);
  if (s?.cold) g.part('smother/snow', h[0] - 14 * c.sx + Math.sin(r1) * 26, h[1] - 25 * c.sy, r1 * 1.2 - 0.5, 0.42, 0.5);
  if (e.anim === 'offer') {
    const o = c.at(0, -168 - Math.min(1, e.animT * 7) * 12);
    drawCoat(g, e.n['coat'] ?? 0, o[0], o[1], lean + Math.sin(t * 17) * 0.06, 1.04, { l: 0.2, r: 0.2 });
  }
  if (game?.has && !carried(s!) && ALOFT.has(e.anim)) ball();
  if (game && e.anim === 'windup') ball(0.25 + clamp01(e.animT / 0.8) * 0.55, [0, -52], t * 9);
  // Mittens, on a string that goes up one sleeve and down the other.
  if (s) for (const i of [0, 1] as const) {
    const o = s.hands.m[i], w = cuffs[i];
    if (!o || o.dead || !w) continue;
    if (o.hidden && game && p.m > 0.05) {
      const sd = i ? 1 : -1, a = i ? p.r : p.l;
      g.part(mittOf(o), w[0], w[1], lean + sd * lerp(Math.PI - a, 0.3 + (a - 1.4) * -0.35, p.m), -sd * 1.3, 1.3);
      continue;
    }
    if (o.hidden) {
      const sd = i ? 1 : -1, sway = q.lag * 1.4 + Math.sin(t * 2.6 + i * 2) * 0.12, x1 = w[0] + Math.sin(sway) * 13, y1 = w[1] + 13;
      cord(g, w[0], w[1], x1, y1, 0);
      g.part(mittOf(o), x1, y1, Math.PI - sway, sd * 0.94, 0.94);
      continue;
    }
    const mx = o.x - e.x, my = o.y - e.y - 22, d = Math.hypot(mx - w[0], my - w[1]);
    cord(g, w[0], w[1], mx, my, o.strung || o.yank ? 0 : Math.max(0, 30 - d * 0.12));
  }
};

/** The little coat. It is empty; it always was. */
const drawLittle = (g: Rig, e: Enemy, s: Smother | undefined, t: number): void => {
  const m = mood(e, s, t), hug = !!s?.game?.has && e.anim !== 'crouch';
  if (hug) (m.p.l = -0.66 + wob(t, 19, 0.06)), (m.p.r = -0.66 - wob(t, 19, 0.06));
  const q = settle(e, m.p, t, 260, 15), p = q.p, c = frame(e, m, q, 1.02, t, 0.66), lean = p.lean, a = e.anim, flat = a === 'down' || a === 'trip' || a === 'over';
  const put = (n: string, u: number, v: number, rot = 0, kx = 1, ky = 1, extra?: DrawOpts): void => {
    const o = c.at(u, v);
    g.part(n, o[0], o[1], rot + lean, kx * c.sx, ky * c.sy, extra);
  };
  const run = a === 'scurry' ? Math.sin(t * 19) : a === 'dash' ? 0.9 : 0;
  if (flat) {
    put('smother/boot', -7, 9, 0.2, -0.86, 0.86);
    put('smother/boot', 8, 10, -0.15, 0.86, 0.86);
  } else {
    g.part('smother/boot', -8, c.F + 1 - Math.max(0, run) * 9, run * 0.5, -0.86, 0.86);
    g.part('smother/boot', 8, c.F + 1 - Math.max(0, -run) * 9, run * 0.5, 0.86, 0.86);
  }
  const warm = s?.bundle && s.bundle.kind !== 'scarf' && a === 'warm' ? s.bundle : null;
  if (warm) put(warm.kind === 'greatcoat' ? 'great/back' : `coat/b${warm.v}`, 0, -30, 0, warm.kind === 'greatcoat' ? 0.74 : 1.5, warm.kind === 'greatcoat' ? 0.7 : 1.32);
  const arm = (left: boolean): void => {
    const an = left ? p.l : p.r, sd = left ? -1 : 1;
    put('smother/lsleeve', sd * 13, -42, HALF - sd * an, left ? p.kl : p.kr, sd);
  };
  put('smother/hook', 0, -68, q.lag * 0.7 - lean * 0.5, 0.86, 0.86);
  if (p.l > 0.95) arm(true);
  if (p.r > 0.95) arm(false);
  put('smother/nape', 0, -60);
  const f = c.at(0, -62.5);
  face(g, q, f[0], f[1], lean, m.eyes, 6.6, 0.74);
  put('smother/little', 0, -1);
  if (s?.cold) {
    for (const [u, k] of [[-14, 0.5], [13, -0.58]] as const) put('smother/icicles', u, -5, -lean * 0.8, k, Math.abs(k) * 0.8);
    for (const sd of [-1, 1]) put('smother/snow', sd * 12, -50, sd * 0.3, sd * 0.32, 0.4);
  }
  if (s?.game && (s.game.has || a === 'windup')) {
    // In front of it, mostly, and it can just about see over.
    const sd = Math.cos(e.face) < 0 ? -1 : 1, low = a === 'crouch', o = c.at(low ? -sd * 24 : 0, low ? -14 : -19);
    drawBall(g, o[0], o[1], a === 'windup' ? t * 9 : lean + (low ? -sd * 1.4 : 0), a === 'windup' ? 0.2 + clamp01(e.animT / 0.6) * 0.6 : inHand(s), s.game.n);
  }
  if (a !== 'hug') {
    if (p.l <= 0.95) arm(true);
    if (p.r <= 0.95) arm(false);
  }
  if (warm) for (const sd of [-1, 1]) put(warm.kind === 'greatcoat' ? 'coat/s2' : `coat/s${warm.v}`, sd * 21, -43, HALF + sd * 0.55, 1.12, sd * 1.2);
};

// ---------------------------------------------------------------------------------------------- loose clothes, posed

interface Drape { l: number; r: number; sy?: number; eyes?: number }
/** A small coat laid out about its middle. */
const drawCoat = (g: Rig, v: number, x: number, y: number, rot: number, k: number, o: Drape): void => {
  const c = Math.cos(rot), n = Math.sin(rot), sy = (o.sy ?? 1) * k, wool = v === WOOLLY, sh = wool ? 19 : 14;
  const at = (u: number, w: number): [number, number] => [x + u * k * c - w * sy * n, y + u * k * n + w * sy * c];
  for (const sd of [-1, 1]) {
    const p = at(sd * sh, -15), a = sd > 0 ? -o.r : Math.PI + o.l;
    g.part(`coat/s${v}`, p[0], p[1], rot + a, k, k * sd);
  }
  g.part(`coat/b${v}`, x, y, rot, k, sy);
  if (o.eyes) for (const sd of [-1, 1]) {
    const p = at(sd * 3.4, v === 0 ? -20.5 : v === WOOLLY ? -24.5 : -21.5);
    g.part('coat/eye', p[0], p[1], 0, k, k * o.eyes, { glow: 0.5 });
  }
};
/** The good coat, on its own. `open` 0 buttoned .. 1 spread flat. */
const drawGreat = (g: Rig, x: number, y: number, rot: number, k: number, o: Drape & { open: number }): void => {
  const c = Math.cos(rot), n = Math.sin(rot), sy = (o.sy ?? 1) * k;
  const at = (u: number, w: number): [number, number] => [x + u * k * c - w * sy * n, y + u * k * n + w * sy * c];
  const part = (nm: string, u: number, w: number, r: number, kx = 1, ky = 1): void => {
    const p = at(u, w);
    g.part(nm, p[0], p[1], rot + r, kx * k, ky * sy);
  };
  for (const sd of [-1, 1]) part('smother/sleeve', sd * 56, -36, sd > 0 ? -o.r : Math.PI + o.l, 0.92, sd * 0.92);
  part('great/back', 0, 0, 0);
  if (o.eyes) for (const sd of [-1, 1]) {
    const p = at(sd * 8, -44);
    g.part('smother/eye', p[0], p[1], 0, k * 0.8, k * 0.8 * o.eyes, { glow: 0.45 });
  }
  for (const sd of [-1, 1]) part('smother/panel', sd * 51, -49, -sd * (0.08 + o.open * 0.42), sd, 0.9);
};

/** Her own things, back on her, the wrong way round. */
const drawBundle = (g: Rig, e: Enemy, s: Smother, t: number): void => {
  const b = s.bundle!, q = VIEWS.get(e), lean = q?.p.lean ?? 0, sw = e.anim === 'strain' ? 1 + clamp01(e.animT * 1.7) * 0.14 : 1, j = Math.sin(t * 27) * 0.06;
  const [H, k] = ([[74, 2.5], [56, 2.05], [18, 1.3]] as const)[s.ph], y = -H + e.r * 0.4, x = Math.sin(lean) * H;
  if (b.kind === 'scarf') {
    const w = [1.9, 1.4, 0.72][s.ph]!;
    for (let i = 0; i < 4; i++) g.part('smother/muffler', x * (0.4 + i * 0.25), e.r * 0.3 - i * [30, 25, 11][s.ph]!, lean + (i & 1 ? 0.07 : -0.07) + j, w * (1 - i * 0.05) * sw, w * 0.8);
    return;
  }
  if (b.kind === 'greatcoat') drawGreat(g, x, y, lean + j, [1.12, 0.95, 0.6][s.ph]! * sw, { l: -0.95 + j * 2, r: -0.95 - j * 2, open: 0 });
  else drawCoat(g, b.v, x, y, lean + j, k * sw, { l: -0.95 + j * 3, r: -0.95 - j * 3 });
};

interface Drift { t: number; rot: number }
const DRIFT = new WeakMap<object, Drift>();
/** Coats turn the way they are crawling, but not at once. */
const heading = (e: Enemy, t: number): number => {
  let d = DRIFT.get(e);
  if (!d) DRIFT.set(e, (d = { t, rot: (((e.id * 37) % 100) / 100 - 0.5) * 0.9 }));
  const dt = clamp(t - d.t, 0, 0.05);
  d.t = t;
  if (e.anim === 'crawl' && Math.hypot(e.vx, e.vy) > 6) {
    const want = Math.atan2(e.vy, e.vx) + HALF, da = Math.atan2(Math.sin(want - d.rot), Math.cos(want - d.rot));
    d.rot += da * (1 - Math.exp(-4 * dt));
  }
  return d.rot;
};

const LYING = new Set(['flat', 'stir', 'crawl', 'idle']);
/** Coats on the floor are floor: this is drawn beneath everybody. */
const drawLying = (g: Rig, e: Enemy, t: number, ox: number, oy: number): void => {
  const v = e.n['v'] ?? 0, big = e.def.id === 'greatcoat', T = e.animT, x = e.x - ox, y = e.y - oy, r = heading(e, t);
  const land = e.anim === 'flat' ? 1 + Math.exp(-T * 9) * 0.22 : 1, stir = e.anim === 'stir' ? clamp01(T * 3) : e.anim === 'crawl' ? 1 : 0;
  const u = e.anim === 'crawl' ? Math.sin(T * (big ? 4.4 : 6.2)) : e.anim === 'stir' ? Math.sin(t * 17) * 0.25 : 0;
  const reach = e.anim === 'crawl' ? 0.75 : 0.12 + stir * 0.12;
  if (big) drawGreat(g, x, y, r, 0.78 * land, { l: reach + u * 0.55, r: reach - u * 0.55, sy: 1 + u * 0.05, open: 0.55, eyes: stir });
  else drawCoat(g, v, x, y, r, land * 1.04, { l: reach + u * 0.6, r: reach - u * 0.6, sy: 1 + u * 0.1, eyes: stir });
};

const rigCoat = (g: Rig, e: Enemy, t: number, w: World): void => {
  const v = e.n['v'] ?? 0, big = e.def.id === 'greatcoat', T = e.animT, k = big ? 0.74 : 1.02;
  g.flip = 1;
  if (LYING.has(e.anim) && !e.strung && !e.yank) {
    if (!smotherIn(w)) drawLying(g, e, t, e.x, e.y);
    return;
  }
  const show = (x: number, y: number, rot: number, o: Drape & { open: number }): void => (big ? drawGreat(g, x, y, rot, k, o) : drawCoat(g, v, x, y, rot, k, o));
  if (e.yank) {
    // On its way through the air, being washing.
    g.rot *= 0.4;
    return show(0, big ? -30 : -18, 0, { l: 0.9 + Math.sin(t * 30) * 0.7, r: 0.9 - Math.sin(t * 30) * 0.7, open: 0.5 + Math.sin(t * 22) * 0.4, eyes: 1 });
  }
  if (e.strung) {
    const on = w.thread.beads.find((b) => b.ent === e), pegged = on?.how === 'snagged', sway = Math.sin(t * 2.6 + e.id) * 0.12, h = big ? -26 : -13;
    show(0, h, sway, { l: -1.15 + sway, r: -1.15 - sway, open: 0.1, eyes: 1 });
    if (pegged) for (const sd of [-1, 1]) g.part('smother/peg', sd * (big ? 34 : 11), h - (big ? 46 : 23), sway + sd * 0.1, big ? 1.4 : 1);
    return;
  }
  if (e.anim === 'rear') {
    const u = 1 - Math.exp(-T * 9), j = Math.sin(t * 13) * 0.14;
    return show(0, (big ? -34 : -24) * u + 6, j * 0.35, { l: 1 * u + 0.2 + j, r: 1 * u + 0.2 - j, sy: 0.35 + u * 0.72, open: 0.15 + u * 0.5, eyes: 1 });
  }
  show(0, big ? -26 : -20, 0, { l: 0.5, r: 0.5, sy: 0.72, open: 0.8, eyes: 1 });
};

const rigHanger = (g: Rig, e: Enemy, t: number): void => {
  g.flip = 1;
  const T = e.animT, hop = e.anim === 'hop' ? Math.sin(clamp01(T / 0.3) * Math.PI) : 0, sq = e.anim === 'stand' ? Math.exp(-T * 14) * 0.25 : 0;
  // On a rail it hangs, and is happy.
  if (e.strung) return void (g.part('hanger/wire', 0, 13, Math.sin(t * 3.4 + e.id) * 0.22), eyes2(g, 0, 15, 5, 1));
  const r = Math.sin(t * 9 + e.id) * 0.12 * (1 - hop) + Math.cos(e.face) * hop * 0.4, y = 2 - hop * 17;
  g.part('hanger/wire', 0, y, r, 1 + sq, 1 - sq);
  eyes2(g, 0, y + 3, 5, 1 - sq);
};
const eyes2 = (g: Rig, x: number, y: number, gap: number, k: number): void => {
  for (const sd of [-1, 1]) g.part('coat/eye', x + sd * gap, y, 0, 1, k, { glow: 0.5 });
};

const rigTot = (g: Rig, e: Enemy, t: number): void => {
  const v = (e.n['v'] ?? 0) % 4, T = e.animT, a = e.anim, ph = t * 11 + e.id, walk = a === 'walk' ? 1 : 0;
  const rd = a === 'ready' ? 1 - Math.exp(-T * 9) : 0, hop = a === 'hop' ? 1 : 0, sit = a === 'sit' ? Math.exp(-T * 6) : 0;
  const sq = rd * 0.2 + sit * 0.24 - hop * 0.12, y = 3 - Math.abs(Math.sin(ph * 0.5)) * 3.4 * walk - hop * 10 + rd * 2, r = Math.sin(ph * 0.5) * 0.17 * walk + Math.sin(t * 24) * 0.06 * rd;
  const sx = 1 + sq, sy = 1 - sq, hy = y - 17 * sy;
  // Lint, as far as anyone can tell.
  g.part('lint/body', r * 16, hy - 3, r * 1.6, 0.86 * sx, 0.8 * sy);
  g.part(`tot/c${v}`, 0, y, r, sx * 1.12, sy * 1.12);
  g.part('tot/hat', r * 26, hy - 13 * sy - rd * -1 + sit * 3, r * 2.2, 1, sy);
};

const rigMitten = (g: Rig, e: Enemy, t: number, w: World): void => {
  const side = e.n['side'] ?? 1, s = smotherIn(w), h = s?.hands, T = e.animT, nm = mittOf(e);
  g.flip = 1;
  if (e.yank) return g.part(nm, 0, -20, 0, side, 1);
  let rot = 0, z = 22 + Math.sin(t * 3 + side) * 2, k = 1, sy = 1;
  // They are pivoted at the wrist, so "fingers toward X" is X's bearing plus a quarter turn.
  const toward = (x: number, y: number): number => Math.atan2(y - e.y, x - e.x) + HALF;
  if (e.strung) { rot = Math.sin(t * 9 + side) * 0.3; z = 14; }
  else if (e.anim === 'home' || e.anim === 'idle') { rot = Math.PI + Math.sin(t * 2.6 + side) * 0.16; z = 26; k = 0.94; }
  else if (h && e.anim === 'open') { const u = clamp01(T * 4), c = toward(h.x, h.y); rot = h.mode === 'clap' ? c : Math.atan2(Math.sin(c), Math.cos(c)) * 0.4 + Math.sin(t * 15) * 0.12; z = h.mode === 'clap' ? 14 : 16 + u * 6; k = 1 + u * 0.2; }
  else if (h && e.anim === 'grip') { rot = toward(w.player.x, w.player.y); z = 8; k = 1.02; sy = 0.86; }
  else if (h && e.anim === 'clasp') { rot = -side * 0.55 * Math.sign(h.ax || 1) + Math.sin(t * 5) * 0.05; z = 4; k = 1 + Math.max(0, Math.sin(t * 7)) * 0.05; }
  else if (h && e.anim === 'help') { const o = h.m[side > 0 ? 0 : 1]; rot = o ? toward(o.x, o.y) + Math.sin(t * 22) * 0.16 : 0; z = 18; }
  else if (e.anim === 'limp') { rot = Math.PI * 0.5 * side; z = 0; sy = 0.92; }
  g.part(nm, 0, 9 - z, rot, k * side, k * sy);
  if (s && carried(s) === e) drawBall(g, 0, -z - 14, Math.sin(t * 11) * 0.2, inHand(s), s.game!.n);
};

/** On a white night the little coat's wool had better be another colour: there is quite enough white about that is yours. */
const PLUM = { r: 0.54, g: 0.42, b: 0.6 };
/** Turns of wool on the doll, a coat over her head, a hat she did not ask for. */
const drawWrap = (g: Rig, t: number, w: World): void => {
  const s = smotherIn(w), p = w.player;
  if (!s || p.state === 'dead') return;
  g.flip = 1;
  if (hugging(s.e, s)) return drawEmbrace(g, s.e, s, s.e.y - s.wrap!.y);
  // The prop stands eleven below her so as to be drawn just in front.
  const h = s.hold, base = -15, lun = p.state === 'lunge', a = Math.atan2(p.ldy, p.ldx);
  const spot = (up: number): [number, number, number] => (lun ? [Math.cos(a) * (up - 12), base - 6 + Math.sin(a) * (up - 12), a + HALF] : [0, base + 8 - up, 0]);
  if (h) {
    if (h.coat) {
      const j = Math.sin(t * 21) * 0.09, q = spot(12);
      if (h.big) drawGreat(g, q[0], q[1] + 2, q[2] + j, 0.42, { l: -0.9 + j, r: -0.9 - j, open: 0.1 });
      else drawCoat(g, h.v, q[0], q[1], q[2] + j, 0.98, { l: -0.8 + j * 3, r: -0.8 - j * 3 });
    }
    const n = Math.max(0, h.coils), ice = h.by === 'ice', gap = ice ? 7.5 : Math.min(6.4, 30 / Math.max(1, n)), coil = ice ? 'smother/rind' : h.by === 'wool' ? 'smother/coilwool' : 'smother/coil';
    for (let i = 0; i < n; i++) {
      const q = spot(2 + i * gap), tw = Math.sin(t * 16 + i * 1.7) * (ice ? 0.02 : 0.07) + (i & 1 ? 0.09 : -0.09);
      if (ice) g.part(coil, q[0], q[1] + 2, q[2] + tw, (i & 1 ? -1 : 1) * (1.16 - i * 0.16), 1.1 - i * 0.1, { a: 0.9 });
      else g.part(coil, q[0] + Math.sin(t * 16 + i) * 0.5, q[1], q[2] + tw, 0.98 + (i === n - 1 ? h.pop * 0.12 : 0), undefined, s.cold && h.by === 'wool' ? PLUM : undefined);
    }
    if (h.pop > 0.02) {
      const q = spot(2 + n * gap), u = 1 - h.pop;
      g.part(coil, q[0], q[1] - u * 16, q[2] + u * 0.9, 1 + u * 0.9, 1 + u * 0.9, { a: h.pop });
    }
  }
  if (s.ph === 2 && s.hug >= 0) {
    // A small coat, holding a doll. It has done this before.
    const k = smoothstep(0, 0.22, s.hug), sq = s.hug > 0.7 ? 1 : 0, j = Math.sin(t * 5) * 0.04;
    for (const sd of [-1, 1]) g.part('smother/lsleeve', sd * (17 - sq * 2), base + 2, HALF + sd * lerp(-0.4, 1.02 + sq * 0.12, k) + j, 1.12, sd * 1.12);
  }
  if (s.hat > 0 && !h && s.hug < 0 && !lun && p.sinceLunge > 0.12) {
    // It comes down over her eyes. She pushes it up.
    const k = clamp01(s.hat * 2.5), run = p.moving ? Math.abs(Math.cos(p.walk * 0.092)) * 3.2 : 0, u = clamp01((HAT - 1 - s.hat) / 0.3), up = u * (1 + Math.sin(u * Math.PI) * 0.35);
    g.part('smother/bobble', Math.sin(t * 3) * 0.4, base - 12 - up * 13 - run + (1 - k) * -18, Math.sin(p.walk * 0.092) * 0.08 + (1 - k) * 0.6 + up * 0.07, 0.62 - up * 0.05, 0.62 - up * 0.08, { a: k });
  }
};

// ---------------------------------------------------------------------------------------------- the cold

/** Is one of her marks over it? Then it has until the mark fills. */
const doomed = (w: World, s: Smother, st: Stroke): boolean =>
  w.chalks.some((c) => (c.kind === 'circle' ? segDist2(c.x, c.y, st.x0, st.y0, st.x1, st.y1) < c.r * c.r : c.kind === 'line' && c.owner === s.e.id && segIntersect(c.x, c.y, c.x2, c.y2, st.x0, st.y0, st.x1, st.y1) !== null));

/** What has grown on your thread, drawn on top of it: first a bloom, then needles, then icicles, and then it only wants somebody to cough. */
const drawIce = (g: Rig, p: Prop, t: number, w: World): void => {
  const s = smotherIn(w), c = s?.cold;
  if (!s || !c) return;
  const th = w.thread, line = th.polyline(), last = th.drawing ? th.strokes.length - 1 : -1, thaw = s.over ? clamp01((CREEP.get(w)?.k ?? 0) / 90) : 1;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i]!, b = line[i + 1]!, st = th.strokes[a.k]!, f = s.over ? Math.min(1, iced(s, st)) * thaw * 0.99 : iced(s, st);
    if (b.under || a.k === last || f < 0.15 || Math.hypot(b.x - a.x, b.y - a.y) < 9) continue;
    const hard = f >= 1, j = hard && doomed(w, s, st) ? 1 : 0, now = hard ? Math.exp((1 - f) * 6) : 0;
    along(g, [a.x - p.x, a.y - p.y - 6, b.x - p.x, b.y - p.y - 6], 27, (x, y, r, k) => {
      const X = x + j * Math.sin(t * 83 + k) * 1.7, Y = y + j * Math.cos(t * 71 + k * 2) * 1.5, tw = Math.max(0, Math.sin(t * 2.3 + k * 1.9 + a.k * 2.7)) ** 12;
      if (hard && k % 3 === 1) g.part('smother/icicles', X, Y + 1, 0, k & 1 ? 0.5 : -0.5, 0.46 + ((k * 7) % 5) * 0.05);
      g.part('smother/hoar', X, Y, r, 1.02, (0.25 + 0.75 * Math.min(1, f * f) + now * 0.7) * (k & 1 ? 1 : -1), { a: smoothstep(0.1, 0.8, f), glow: hard ? 0.12 + tw * 0.7 + j * 0.25 + now * 0.9 : 0 });
    });
  }
  // Going everywhere.
  for (const b of c.bits) {
    const u = b.t / 0.7, n = Math.max(2, Math.round(Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 19));
    for (let i = 0; i < n; i++) {
      const h = hash1(i * 5.3 + b.x0), q = hash1(i * 9.1 + b.y0), v = (i + 0.5) / n;
      g.part(i % 3 ? 'smother/hoar' : 'smother/flake', lerp(b.x0, b.x1, v) + Math.cos(h * TAU) * 74 * u * (0.4 + q) - p.x, lerp(b.y0, b.y1, v) + Math.sin(h * TAU) * 50 * u - Math.sin(u * Math.PI) * 34 * q - 6 - p.y, h * 9 + u * (q - 0.5) * 16, 0.75 - u * 0.3, 0.9 - u * 0.3, { a: 1 - u * u, glow: 0.35 * (1 - u) });
    }
  }
};

/** Snow, coming down on everybody; and what comes out of a sneeze. */
const drawSnow = (g: Rig, p: Prop, t: number, w: World): void => {
  const s = smotherIn(w), c = s?.cold;
  if (!s || !c) return;
  const { w: W, h: H } = w.arena, m = clamp01((CREEP.get(w)?.k ?? 46) / 40);
  for (let i = 0; i < [30, 44, 56][s.ph]!; i++) {
    const h = hash1(i * 13 + 1), q = hash1(i * 7 + 3), k = 0.26 + h * 0.38;
    g.part('smother/flake', ((q * W + t * (8 + h * 16) + Math.sin(t * (0.6 + h) + i) * 18) % W) - W / 2 - p.x, ((h * H + t * (24 + q * 34)) % (H + 40)) - H / 2 - 20 - p.y, t * (h - 0.5) * 2 + i, k, k, { a: (0.5 + 0.35 * q) * m });
  }
  const q = c.gust;
  if (q) for (let i = 0; i < 40; i++) {
    const h = hash1(i * 7.1 + 2), v = hash1(i * 3.7 + 9), a = q.a + (v - 0.5) * 1.9 * q.half, d = q.R * clamp01(q.t / 0.24) * Math.sqrt(h) + q.t * 40, k = clamp01((1.05 - q.t) / 0.55);
    g.part(i % 4 ? 'smother/flake' : 'smother/hoar', q.x + Math.cos(a) * d - p.x, q.y + Math.sin(a) * d - 16 + q.t * q.t * 26 - p.y, i % 4 ? h * 9 + q.t * 5 : a, 0.5 + v * 0.55, undefined, { a: k, glow: 0.2 * k });
  }
};

/** How far in it has got, by now, and the places where she has been standing about. */
interface Creep { t: number; k: number; at: { x: number; y: number; k: number }[]; edge: { x: number; y: number; a: number; h: number }[] }
const CREEP = new WeakMap<World, Creep>();
const FERNS = ['frost/a', 'frost/b', 'frost/c'] as const;
/** Ferns on the floor: from the edges in, further for every layer that comes off, and round her feet wherever they stop. They give way to chalk. */
const drawRime = (g: Rig, s: Smother, t: number, w: World): void => {
  const e = s.e, A = w.arena;
  let c = CREEP.get(w);
  if (!c) {
    CREEP.set(w, (c = { t, k: 34, at: [], edge: [] }));
    for (const q of A.floorCells()) for (let i = 0; i < 4; i++) {
      const a = i * HALF, dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a));
      if (!A.isFloor(q.cx + dx, q.cy + dy)) for (const u of [-48, 6, 54]) c.edge.push({ x: q.x + dx * 80 - dy * u, y: q.y + dy * 80 + dx * u, a: a + Math.PI + (hash1(q.cx * 7 + q.cy * 3 + i + u) - 0.5) * 0.5, h: hash1(q.cx * 13 + q.cy * 5 + i * 3 + u) });
    }
  }
  const dt = clamp(t - c.t, 0, 0.1);
  c.t = t;
  // (And out again, once somebody has said why.)
  c.k += ((s.over ? 0 : [46, 88, 128][s.ph]!) - c.k) * (1 - Math.exp(-(s.over ? 1.5 : 0.8) * dt));
  const dim = (x: number, y: number): number => w.chalks.reduce((k, q) => Math.min(k, 0.4 + 0.6 * smoothstep(70, 230, Math.sqrt(q.kind === 'line' ? segDist2(x, y, q.x, q.y, q.x2, q.y2) : dist2(x, y, q.x, q.y)))), 1);
  for (const f of c.edge) {
    const L = c.k * (0.55 + f.h * 0.6), cx = Math.cos(f.a), cy = Math.sin(f.a), m = dim(f.x + cx * L * 0.5, f.y + cy * L * 0.5);
    FERNS.forEach((n, i) => {
      const k = clamp01((L - i * 58) / 62);
      if (k > 0) g.part(n, f.x + cx * i * 58, f.y + cy * i * 58, f.a, k, (0.4 + 0.6 * k) * (f.h * 9 & 1 ? 1 : -1), { a: (0.45 + 0.35 * k) * m });
    });
  }
  // She leaves some behind wherever she stops.
  const last = c.at[c.at.length - 1];
  if (!s.over && (!last || Math.hypot(last.x - e.x, last.y - e.y) > 44)) c.at.push({ x: e.x, y: e.y + e.r * 0.2, k: 0 });
  c.at.forEach((q, i) => (q.k = clamp01(q.k + dt * (i === c!.at.length - 1 && !s.over ? 1.7 : -0.45))));
  if (c.at.some((q, i) => q.k <= 0 && i < c!.at.length - 1)) c.at = c.at.filter((q, i) => q.k > 0 || i === c!.at.length - 1);
  for (const q of c.at) for (let i = 0, m = dim(q.x, q.y); i < 9; i++) {
    const h = hash1(i * 5 + q.x), a = (i / 9) * TAU + h * 0.5, k = q.k * (0.75 + h * 0.4), r = e.r * 0.35;
    g.part(i & 1 ? 'frost/a' : 'frost/b', q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.82, a, ((e.r + 84 - r) / 66) * k, k * 1.05, { a: 0.75 * q.k * m });
  }
};

/** Everything of hers that is lying down. */
const drawFloor = (g: Rig, t: number, w: World): void => {
  const s = smotherIn(w);
  if (!s) return;
  if (s.cold) drawRime(g, s, t, w);
  for (const e of w.enemies) if (!e.dead && !e.yank && !e.strung && (e.def.id === 'coat' || e.def.id === 'greatcoat') && LYING.has(e.anim)) drawLying(g, e, t, 0, 0);
  if (s.over) return;
  // The last act's wool. It shivers when it is about to be pulled.
  for (const q of s.wool) {
    const L = Math.hypot(q.x1 - q.x0, q.y1 - q.y0) || 1, nx = -(q.y1 - q.y0) / L, ny = (q.x1 - q.x0) / L, pts: Line = [], haul = s.e.anim === 'haul' ? 1 : 0;
    for (let i = 0; i <= 18; i++) {
      const u = i / 18, env = Math.sin(u * Math.PI), o = env * (Math.sin(u * 17 + q.x0) * 3.4 * (1 - haul * 0.8) + haul * Math.sin(t * 60 + u * 9) * 2.4);
      pts.push(lerp(q.x0, q.x1, u) + nx * o, lerp(q.y0, q.y1, u) + ny * o);
    }
    along(g, pts, 16, (x, y, r) => g.part('smother/yarn', x, y, r, 1.04, 1, { ...(s.cold ? PLUM : {}), glow: haul * (0.35 + 0.2 * Math.sin(t * 30)) }));
  }
  // It comes undone as it goes.
  const b = s.game?.ball;
  if (b?.anim === 'roll') cord(g, b.n['x0']!, b.n['y0']!, b.x, b.y, 7);
  for (const q of s.sewn) {
    const k = 1 + Math.exp(-q.t * 9) * 0.9;
    g.part('smother/sewn', q.x, q.y, 0, k, k, { glow: 0.12 + Math.exp(-q.t * 5) });
  }
  drawScarf(g, s, 0, 0, false);
};

export const SMOTHER_ART: ArtPack = {
  creatures: [
    {
      id: 'smother', colors: [0x7a7192, 0x4d4562, 0xd6cdbd, 0x6b4a72, 0x6e5b62], shadow: 1,
      recipes: { ...heap, ...layers, ...clothes, ...mittens, ...games, ...colds },
      rig: (g, e, t, w) => {
        const s = smotherIn(w);
        g.flip = 1;
        g.rot = 0;
        // The scarf goes behind her when it goes away from us.
        const away = s ? s.ry[4]! < e.y - 2 : false;
        if (s && away && s.scarf !== 'off') drawScarf(g, s, e.x, e.y, true);
        [drawHeap, drawJumper, drawLittle][s?.ph ?? 0]!(g, e, s, t);
        if (s && !away && s.scarf !== 'off') drawScarf(g, s, e.x, e.y, true);
        if (s?.bundle && e.anim !== 'warm') drawBundle(g, e, s, t);
        // Up round her out of the floor, and not letting go just yet.
        if (e.anim === 'stiff') for (const [u, k] of [[-0.62, -0.8], [0.62, 0.86], [0, 1]] as const) g.part('smother/rind', u * e.r, e.r * 0.62 + (u ? -3 : 2), 0, k * [2, 1.5, 0.95][s!.ph]! * Math.min(1, e.animT * 9 + 0.3), Math.abs(k) * [1.7, 1.4, 0.95][s!.ph]! * Math.min(1, e.animT * 9 + 0.1), { a: 0.95, glow: 0.12 });
      },
    },
    { id: 'coat', colors: [0x4f6170, 0x8a8598, 0x6f687c, 0xcdc4b6], shadow: 0.7, recipes: {}, rig: rigCoat },
    { id: 'greatcoat', colors: [0x6f7089, 0x434259, 0x2f2c43, 0xcdc4b6], shadow: 1, recipes: {}, rig: rigCoat },
    { id: 'tot', colors: [0xb7b1c4, 0x8d879b, 0x5f4a70, 0x6f687c], recipes: {}, rig: rigTot },
    { id: 'hanger', colors: [0xaab4c4, 0x8f8798, 0x647b94], recipes: {}, rig: rigHanger },
    {
      id: 'woolball', colors: [WOOL.plum, WOOL.bone, WOOL.slate], recipes: {},
      rig: (g, e, t) => {
        g.flip = 1;
        g.rot = 0;
        const k = e.r / BALL, gone = Math.hypot(e.x - (e.n['x0'] ?? e.x), e.y - (e.n['y0'] ?? e.y)), sd = Math.cos(e.face) < 0 ? -1 : 1;
        const hop = e.anim !== 'roll' ? 0 : e.n['back'] === 1 && gone < LOB ? 8 + Math.sin(clamp01(gone / LOB) * Math.PI) * 26 - (gone / LOB) * 8 : Math.abs(Math.sin(gone / 34)) * 5;
        drawBall(g, 0, -e.r * 0.5 - hop, (gone / e.r) * sd + e.id + (e.yank ? t * 9 : 0), k * (e.strung ? 1 + Math.sin(t * 9) * 0.015 : 1), e.n['n'] ?? 0);
      },
    },
    { id: 'mitten', colors: [0xcdc4b6, 0x5f4a70, 0x647b94], shadow: 0.9, recipes: {}, rig: rigMitten },
    {
      id: 'scarfend', colors: [0xcdc4b6, 0x5f4a70], shadow: 0, recipes: {},
      rig: (g, e, t) => {
        // Lying loose it is just the end of the scarf, and is drawn with the rest of it.
        if (!e.strung && !e.yank) return;
        g.flip = 1;
        if (!e.yank) g.rot = 0;
        const j = Math.sin(t * 26) * 0.06;
        g.part('smother/tassel', 3, -2, 0.9 + j, 1.05, 1.05);
        g.part('smother/coil', 0, -3, 0.5 + j, 0.78, 1.05);
        g.part('smother/coil', 1, -8, -0.42 - j, 0.8, 1.05);
        g.part('smother/tassel', -2, -8, 2.5 - j, 0.8, 0.8);
      },
    },
  ],
  props: [
    {
      id: 'smother-air', recipes: {}, shadow: 1.6,
      draw: (g, p, t) => {
        const k = p.n['k'] ?? 0, z = Math.sin(k * Math.PI) * 110 + (1 - k) * (p.n['h0'] ?? 60), big = p.n['big'] === 1, flap = Math.sin(t * 26) * 0.8;
        // (Over the edge it goes on getting smaller.)
        const far = p.n['out'] ? 1 - 0.75 * smoothstep(0.6, 1, k) : 1;
        if (big) drawGreat(g, 0, -z, (k - 0.5) * 1.6, (0.78 + Math.sin(k * Math.PI) * 0.12) * far, { l: 0.5 + flap, r: 0.5 - flap, open: 0.6 + flap * 0.3 });
        else drawCoat(g, p.n['v'] ?? 0, 0, -z, (1 - k) * 5, (1 + Math.sin(k * Math.PI) * 0.18) * far, { l: 0.5 + flap, r: 0.5 - flap });
      },
    },
    { id: 'smother-wrap', recipes: {}, shadow: 0, draw: (g, _p, t, w) => drawWrap(g, t, w) },
    { id: 'smother-ice', recipes: {}, shadow: 0, draw: drawIce },
    { id: 'smother-snow', recipes: {}, shadow: 0, draw: drawSnow },
    {
      id: 'little-coat', recipes: {}, shadow: 1.1,
      draw: (g, p, _t, w) => {
        // It comes down slowly, and folds its arms.
        const T = p.age, u = smoothstep(0, 0.9, T), v = smoothstep(0.7, 1.5, T);
        // And its ball comes back to it. They do, if you leave them alone. (Somebody has taken the needles out.)
        if (smotherIn(w)?.game) {
          const k = 1 - (1 - clamp01((T - 0.5) / 1.3)) ** 2;
          drawBall(g, lerp(-190, -46, k), 21, lerp(-6, 0.4, k), 0.8, 0, false);
        }
        g.part('smother/boot', 40 - (1 - u) * 14, 14, 0.04, 0.86, 0.86);
        g.part('smother/boot', 56 - (1 - u) * 26, 15, -0.03, 0.86, 0.86);
        const r = -0.16 * u, y = lerp(-18, 24, u);
        g.part('smother/little', 0, y, r, 1.02, lerp(1.05, 0.92, u));
        for (const sd of [-1, 1]) g.part('smother/lsleeve', sd * 13 + 7 * u, y - 40, HALF + sd * lerp(-0.7, 0.86, v) + r, 1.02, sd * 1.02);
      },
    },
  ],
  shots: [{
    kind: 'mothball', turn: 'spin', r: 8,
    recipe: (e) => {
      e.fabric(S.ellipse(0, 0, 8, 8), { color: 0xe6f1f8, weave: Weave.Felt, puff: 8, lift: 1.05, shadow: 0.8 });
      for (const [x, y] of [[-3, -2], [2.6, 1.6], [-0.6, 4]] as const) e.knot(x, y, 1.2, 0xa9c4d6, { shadow: 0 });
    },
  }],
  hazards: [{ kind: 'smother-floor', recipes: {}, draw: (g, _h, t, w) => drawFloor(g, t, w) }],
  // Lent by the Kitchen. (It is the same cold.)
  extra: Object.fromEntries(FERNS.map((n) => [n, KITCHEN_ART.hazards!.find((h) => n in h.recipes)!.recipes[n]!])),
};
