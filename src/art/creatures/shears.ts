// A pair of great dressmaking shears: nickel blades, black japanned bows with the enamel worn off where a thumb has been for
// thirty-one years. One of them wears a luggage label (NOT FOR PAPER) and the other a scrap of gingham, so you can tell them apart.
import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { TAU, clamp01, dampAngle, damp, lerp, segIntersect, smoothstep } from '../../core/math.ts';
import type { ArtPack } from './types.ts';
import type { Rig } from '../../view/rigs.ts';
import type { Enemy } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import { FRAY } from '../fray.ts';
import { FRONTING, HALF, SEAMS, SEWING } from '../../content/bosses/shears.ts';
import { hash1 } from '../../core/rng.ts';

type Draw = (g: Rig, e: Enemy, t: number, w: World) => void;

const ENAMEL: Rgb = 0x2e2740, BRASS: Rgb = 0x94845c;
/** Polished steel: long soft reflections running down it, colder toward the edge. */
const steel = ramp([[0, 0x59647a], [0.35, 0x8e99ac], [0.6, 0xb9c3d1], [0.82, 0xdde5ee], [1, 0xf4f8fc]]);

/** Blade down, bow up, pivot at the screw. Half `a` is the thumb's, `b` the fingers'. */
const BLADE = 118;
const SOCKET = { a: [27, -60], b: [-31, -73] } as const;
const half = (e: Emb, b: boolean): void => {
  const m = b ? -1 : 1, X = (...p: number[]): S.Shape => p.map((v, i) => (i % 2 ? v : v * m));
  const sx = SOCKET[b ? 'b' : 'a'][0], sy = SOCKET[b ? 'b' : 'a'][1], rx = b ? 17.5 : 16.5, ry = b ? 30 : 18;
  // The dark inside the bow.
  e.fabric(S.ellipse(sx, sy, rx - 2, ry - 2), { color: 0x191322, weave: Weave.Velvet, puff: 9, lift: -0.7, shadow: 0 });
  // Shank.
  e.satinPath(S.curve(X(-4, 4, 4, -14, 12, -27, (b ? 31 : 27) - 7, b ? -44 : -44)), (t) => 20 - t * 7.5, (x, y, r) => mix(ENAMEL, 0x57506a, clamp01(0.55 - (x * m) / 26 + (r - 0.5) * 0.25)), { w: 1.7, gloss: 1, slant: 0.12 });
  // Blade: two columns of satin leaning on one another, with the grind line between them.
  const tip = b ? 114 : BLADE, back = S.curve(X(-9, -12, -15.4, 5, -15.6, 32, -11.8, 70, -5.6, 101, b ? -3 : 1, tip), 7);
  const edge = S.curve(X(b ? 3 : 1.6, tip, 5.6, 84, 7.8, 40, 7.8, 6, 6, -12), 7);
  e.fabric([...back, ...edge], { color: 0x8e99ac, weave: Weave.Silk, puff: 5, lift: 1, gloss: 1, shadow: 0.85, pitch: 0.8 });
  const groove = [0.4, 112, -1, 60, -1.2, 10, -1, -11];
  const shine = (y: number): number => 0.5 + 0.5 * Math.sin(y * 0.083 + (b ? 2.1 : 0.4)) * Math.sin(y * 0.031 + 1);
  e.satin([...back, ...X(...groove)], (_x, y, r) => steel(0.16 + shine(y) * 0.38 + (r - 0.5) * 0.08), b ? -0.42 : 0.42, { w: 1.7, gloss: 1, shadow: 0.25, len: 90, jitter: 0.1 });
  e.satin([...edge, ...X(-1, -11, -1.2, 10, -1, 60, 0.4, 112)], (_x, y, r) => steel(0.66 + shine(y + 26) * 0.24 + (r - 0.5) * 0.08), b ? 0.5 : -0.5, { w: 1.5, gloss: 1, shadow: 0.2, len: 60, jitter: 0.1 });
  e.back(S.curve(X(0.2, 108, -1, 60, -1.2, 12)), 0x4d576b, { w: 0.9, len: 3.4, shadow: 0 });
  e.back(S.curve(X(b ? 2.8 : 1.5, tip - 1, 5.4, 84, 7.5, 40, 7.5, 8)), 0xf6fafd, { w: 1, len: 3.2, gloss: 1, shadow: 0 });
  // Maker's stamp, rubbed nearly flat.
  for (const y of [22, 30, 38]) {
    e.line(-10.4 * m, y - 2, -6 * m, y + 2, 0x59647a, { w: 1, shadow: 0 });
    e.line(-10.4 * m, y + 2, -6 * m, y - 2, 0x59647a, { w: 1, shadow: 0 });
  }
  // Bow.
  const ring = S.ellipse(sx, sy, rx + 3.4, ry + 3.4, b ? 0.12 : -0.1, 40);
  e.satinPath(ring, 11.5, (x, y, r) => {
    const k = clamp01(0.5 - ((x - sx) * 0.55 + (y - sy) * 0.8) / 44 + (r - 0.5) * 0.18), worn = !b && y < sy - 10 && x < sx + 6;
    return worn && r > 0.35 ? mix(0x8e99ac, 0x57506a, r * 0.8) : mix(shade(ENAMEL, -0.04), 0x6a6282, k * k);
  }, { w: 1.7, gloss: 1, closed: true, slant: 0.2 });
  e.back(S.ellipse(sx, sy, rx + 3.4, ry + 3.4, b ? 0.12 : -0.1, 40), BRASS, { w: 0.95, len: 3.6, closed: true, gloss: 1, shadow: 0 });
  // Where the screw goes.
  e.satin(S.ellipse(0, 0, 4.6, 4.6), 0x1d1728, 0.4, { w: 1.3, shadow: 0 });
};

/** Just the outline, in chalk. */
const ghost = (e: Emb, b: boolean): void => {
  const m = b ? -1 : 1, X = (...p: number[]): S.Shape => p.map((v, i) => (i % 2 ? v : v * m)), q = SOCKET[b ? 'b' : 'a'], o = { w: 2.1, len: 6.4, gap: 4.4, gloss: 0, shadow: 0, twist: 0.2 };
  const tip = b ? 114 : BLADE, c: Rgb = 0xe4f4ff;
  e.run(S.curve(X(-9, -12, -15.4, 5, -15.6, 32, -11.8, 70, -5.6, 101, 0, tip), 6), c, o);
  e.run(S.curve(X(0, tip, 5.6, 84, 7.8, 40, 7.8, 6, 6, -12), 6), c, o);
  e.run(S.ellipse(q[0], q[1], (b ? 17.5 : 16.5) + 8, (b ? 30 : 18) + 8, b ? 0.12 : -0.1, 40), c, { ...o, closed: true });
  e.run(S.ellipse(q[0], q[1], (b ? 17.5 : 16.5) - 2, (b ? 30 : 18) - 2, b ? 0.12 : -0.1, 30), c, { ...o, closed: true });
  e.run(X(-6, -14, 9, -36), c, o);
  e.run(X(8, -12, 20, -36), c, o);
};

const scrapShape = (): S.Shape => {
  // Pinked all round.
  const c = [-12.5, -15, 12, -16.5, 13.5, 11, -11.5, 13] as const, out: number[] = [];
  for (let k = 0; k < 4; k++) {
    const x0 = c[k * 2]!, y0 = c[k * 2 + 1]!, x1 = c[((k + 1) % 4) * 2]!, y1 = c[((k + 1) % 4) * 2 + 1]!, n = 6, l = Math.hypot(x1 - x0, y1 - y0);
    const nx = (y1 - y0) / l, ny = -(x1 - x0) / l;
    for (let i = 0; i < n; i++) {
      out.push(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
      out.push(x0 + ((x1 - x0) * (i + 0.5)) / n + nx * 2.4, y0 + ((y1 - y0) * (i + 0.5)) / n + ny * 2.4);
    }
  }
  return out;
};
const SCRAPS: { color: Rgb; print: Print; color2: Rgb; color3?: Rgb; scale: number }[] = [
  { color: 0xc9ccd0, print: Print.Gingham, color2: 0x7f93b2, scale: 8 },
  { color: 0xa9b39a, print: Print.Dots, color2: 0xe4e2d0, scale: 7.5 },
  { color: 0xd9d0c0, print: Print.Stripes, color2: 0x9a86a8, color3: 0xd9d0c0, scale: 8 },
  { color: 0xd5cbb0, print: Print.Florets, color2: 0x7c94a0, color3: 0x9a86a8, scale: 11 },
];
const scrap = (k: number) => (e: Emb): void => {
  const q = SCRAPS[k]!, s = scrapShape();
  e.fabric(s, { color: q.color, print: q.print, color2: q.color2, color3: q.color3 ?? q.color2, scale: q.scale, weave: Weave.Linen, puff: 5, lift: 0.8, shadow: 0.7, pitch: 1.3, fray: 0.5, worn: 0.25 });
  e.run(S.pts(-9, -11.5, 9, -12.6), 0x57506a, { w: 0.9, len: 2.2, gap: 1.6 });
  // Two knots and a worried brow.
  for (const x of [-4.6, 4.4]) {
    e.knot(x, -3.4, 1.9, 0x231c30, { gloss: 0.9 });
    e.line(x - Math.sign(x) * 2.6, -8.6, x + Math.sign(x) * 1.8, -7, 0x57506a, { w: 1.1, shadow: 0.2 });
  }
  e.stem(S.curve(S.pts(-2, 2.8, 0, 1.8, 2, 2.8)), 0x57506a, { w: 1.1 });
};

const recipes: Record<string, (e: Emb) => void> = {
  'shears/a': (e) => half(e, false),
  'shears/b': (e) => half(e, true),
  'shears/screw': (e) => {
    e.fabric(S.ellipse(0, 0, 10.5, 10.5), { color: BRASS, weave: Weave.Silk, puff: 9, lift: 1.2, gloss: 1, shadow: 0.9, pitch: 0.7 });
    e.satinPath(S.ellipse(0, 0, 8.6, 8.6), 3.4, (x, y, r) => mix(0x6f6243, 0xc9bb90, clamp01(0.5 - (x + y) / 20 + (r - 0.5) * 0.2)), { w: 1.2, gloss: 1, closed: true });
    e.satinPath(S.pts(-7, 0, 7, 0), 3.2, 0x241c2c, { w: 1.1, shadow: 0 });
    e.line(-6.6, 1.9, 6.6, 1.9, 0xd9cda2, { w: 0.7, shadow: 0 });
  },
  // Her thread, where the screw was.
  'shears/loop': (e) => {
    e.stem(S.ellipse(0, 0, 7.4, 7.4), 0xd2332e, { w: 2.4, closed: true, gloss: 0.7, shadow: 0.8 });
    e.line(-6, -5, 6, 5, 0xe8503f, { w: 2.6, gloss: 0.7, shadow: 0.6 });
    e.line(6, -5, -6, 5, 0xd2332e, { w: 2.6, gloss: 0.7, shadow: 0.6 });
  },
  'shears/pupil': (e) => {
    e.bead(0, 0, 5, FRAY.eye, { shadow: 0.2 });
    e.knot(0.4, 0.4, 1.7, 0x1b2436, { shadow: 0 });
  },
  // Drawn down over the bow from its top edge.
  'shears/lid': (e) => {
    const s = S.pts(-15, 1, -8, -2.4, 0, -3.4, 8, -2.4, 15, 1, 15.4, 18, 12, 28, 6, 33.4, 0, 35, -6, 33.4, -12, 28, -15.4, 18);
    e.satin(s, (_x, y, r) => mix(0x57506a, 0x37304a, y / 34 + (r - 0.5) * 0.2), 0.06, { w: 1.7, gloss: 0.8, shadow: 0.4 });
    e.stem(S.curve(S.pts(-15, 19, -11.5, 28, -6, 33.2, 0, 34.8, 6, 33.2, 11.5, 28, 15, 19)), 0x191322, { w: 1.6 });
  },
  // Hangs from its string.
  'shears/tag': (e) => {
    e.stem(S.curve(S.pts(0, 0, 1.4, 6, 0, 12)), 0xd9d0c0, { w: 1.1 });
    const t = S.pts(-4, 11, 4, 11, 8, 16, 8, 37, -8, 37, -8, 16);
    e.fabric(t, { color: 0xd9ccb0, weave: Weave.Linen, puff: 2.4, lift: 0.7, shadow: 0.8, pitch: 1, worn: 0.2 });
    e.satinPath(S.ellipse(0, 15.6, 2.1, 2.1), 1.7, 0x8a7a5a, { w: 0.9, closed: true });
    // NOT FOR PAPER, in a hurry.
    for (const [y, a, b] of [[22, -5.4, 5], [26.6, -5.4, 2.4], [31.2, -5.4, 5.6]] as const) e.back(S.curve(S.pts(a, y, a + (b - a) * 0.2, y - 1.5, a + (b - a) * 0.4, y + 0.6, a + (b - a) * 0.6, y - 1.4, a + (b - a) * 0.8, y + 0.7, b, y - 0.6)), 0x4a4258, { w: 0.9, len: 1.6, shadow: 0 });
    e.run(S.offset(t, -1.6), 0xa08f6c, { w: 0.7, len: 1.8, gap: 1.4, closed: true, shadow: 0 });
  },
  'shears/ribbon': (e) => {
    const r = S.pts(-3.6, 0, 3.6, 0, 5, 14, 3.4, 27, 5.4, 38, 0.4, 34, -4.6, 39, -3.4, 26, -5, 13);
    e.fabric(r, { color: 0xb9adc6, print: Print.Gingham, color2: 0x6d4f7c, scale: 5, weave: Weave.Linen, puff: 2.2, lift: 0.8, shadow: 0.7, pitch: 1, angle: 0.4 });
    e.back(S.curve(S.pts(-4.4, 1, -5, 13, -3.6, 26, -4.6, 37)), 0x4d3a5c, { w: 0.8, len: 2, shadow: 0 });
  },
  'shears/knot': (e) => {
    e.fabric(S.blob(S.pts(-1, 0, -10, -6, -12, 1, -8, 6)), { color: 0xb9adc6, print: Print.Gingham, color2: 0x6d4f7c, scale: 5, puff: 4, lift: 0.9, shadow: 0.6, pitch: 1 });
    e.fabric(S.blob(S.pts(1, 0, 10, -5, 11, 2, 8, 6)), { color: 0xb9adc6, print: Print.Gingham, color2: 0x6d4f7c, scale: 5, puff: 4, lift: 0.9, shadow: 0.6, pitch: 1 });
    e.satin(S.ellipse(0, 0.4, 3.4, 4), 0x6d4f7c, 0.2, { w: 1.3 });
  },
  // The other side of the fold: only chalk.
  'shears/ghostA': (e) => ghost(e, false),
  'shears/ghostB': (e) => ghost(e, true),
  'shears/streak': (e) => void e.satin(S.leaf(0, 0, 128, 9, 0, 0.12), (x, _y, r) => mix(0xf4faff, 0xb7d3e6, clamp01(x / 128 + (r - 0.5) * 0.3)), 0.05, { w: 1.6, len: 60, gloss: 1, shadow: 0 }),
  // Only while the points are any danger.
  'shears/glint': (e) => {
    for (const [x, y] of [[13, 0], [0, 13]] as const) e.line(-x, -y, x, y, 0xf4fbff, { w: 3, gloss: 0, shadow: 0, twist: 0 });
    for (const [x, y] of [[4.6, 4.6], [4.6, -4.6]] as const) e.line(-x, -y, x, y, 0xbfe6ff, { w: 2.4, gloss: 0, shadow: 0, twist: 0 });
  },
  'shears/whip': (e) => void e.line(-3.4, -11.5, 3.4, 11.5, 0xd2332e, { w: 3, gloss: 0.6, shadow: 0.9 }),
  'shears/whipOff': (e) => {
    e.stem(S.curve(S.pts(-3.4, -11.5, -4.4, -7, -1.6, -4)), 0x9a4a48, { w: 2.1, shadow: 0.5 });
    e.stem(S.curve(S.pts(3.4, 11.5, 4.8, 7.4, 1.4, 4.4)), 0x9a4a48, { w: 2.1, shadow: 0.5 });
  },
  'shears/ridge': (e) => void e.satinPath(S.pts(-8, 0, 8, 0), 6.5, (_x, y, r) => mix(0xb9b2bd, 0x5c5866, clamp01(0.5 + y / 7 + (r - 0.5) * 0.3)), { w: 1.7, gloss: 0.2, slant: 0.7, shadow: 0.7 }),
  'shears/sew': (e) => void e.line(-5.6, 0, 5.6, 0, 0xd2332e, { w: 3.2, gloss: 0.7, shadow: 0.9 }),
  // The twin of a certain eye.
  'shears/button': (e) => void e.button(0, 0, 12.5, 0x3d6ea3, 4, 0.3, 0xf3e6cf, { shadow: 0.9 }),
  // Where there used to be another.
  'shears/ends': (e) => {
    e.stem(S.curve(S.pts(-1, 0, -5, -4, -9, -3)), 0xf3e6cf, { w: 1.6, shadow: 0.6 });
    e.stem(S.curve(S.pts(1, 0, 4, 5, 9, 5)), 0xf3e6cf, { w: 1.6, shadow: 0.6 });
    e.knot(0, 0, 1.8, 0xf3e6cf);
  },
  'shears/dash': (e) => void e.line(-5.4, 0, 5.4, 0, 0xe4f4ff, { w: 2.5, gloss: 0, shadow: 0, twist: 0.2 }),
  'shears/x': (e) => {
    e.line(-4.6, -4.6, 4.6, 4.6, 0xe4f4ff, { w: 2.2, gloss: 0, shadow: 0, twist: 0.2 });
    e.line(-4.6, 4.6, 4.6, -4.6, 0xe4f4ff, { w: 2.2, gloss: 0, shadow: 0, twist: 0.2 });
  },
  'offcut/0': scrap(0), 'offcut/1': scrap(1), 'offcut/2': scrap(2), 'offcut/3': scrap(3),
  'offcut/foot': (e) => void e.satinPath(S.curve(S.pts(-1, -3, 0, 1, 3.4, 2.4)), 3, 0x57506a, { w: 1.2 }),
  // Everything it owns.
  'offcut/bundle': (e) => {
    e.satinPath(S.pts(0, 4, 0, -30), 2.2, (_x, y) => mix(0x8a7258, 0x5f4d3c, (y + 30) / 34), { w: 1.1 });
    e.fabric(S.blob(S.pts(-7.4, -30, -5, -36.6, 0, -38, 5, -36.6, 7.4, -30, 4.6, -24.6, -4.6, -24.6)), { color: 0x6b7f9c, print: Print.Dots, color2: 0xe4e2d0, scale: 5, weave: Weave.Linen, puff: 7, lift: 1, shadow: 0.7, pitch: 1 });
    e.satin(S.pts(-1, -37, -7, -42.6, -3.4, -36.6), 0x55677f, 0.6, { w: 1.1 });
    e.satin(S.pts(1, -37, 7, -42, 3.4, -36.6), 0x55677f, -0.6, { w: 1.1 });
  },
};

const pick = (...pre: string[]): Record<string, (e: Emb) => void> => Object.fromEntries(Object.entries(recipes).filter(([k]) => pre.some((q) => k.startsWith(q))));

// ------------------------------------------------------------------ how they hold themselves

/** One half: where its screw hole is, which way the pair is pointing, how far off that this half stands, and how foreshortened it is. */
interface Limb {
  x: number;
  y: number;
  ax: number;
  o: number;
  sx: number;
  sy: number;
}
/** Something on a string. */
interface Hang {
  a: number;
  v: number;
  x: number;
  y: number;
}
interface Mem {
  t: number;
  a: Limb;
  b: Limb;
  tag: Hang;
  rib: Hang;
  lid: number;
  lx: number;
  ly: number;
}
/** Seconds of e-folding per thing, higher is snappier: place, direction, opening, foreshortening. */
type Rates = readonly [number, number, number, number];
const MEM = new WeakMap<Enemy, Mem>();
const HALF_PI = Math.PI / 2, FOOT = 12;
const back = (k: number): number => { const u = clamp01(k) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };

const follow = (m: Limb, q: Limb, r: Rates, dt: number): void => {
  m.x = damp(m.x, q.x, r[0], dt);
  m.y = damp(m.y, q.y, r[0], dt);
  m.ax = dampAngle(m.ax, q.ax, r[1], dt);
  m.o = damp(m.o, q.o, r[2], dt);
  m.sx = damp(m.sx, q.sx, r[3], dt);
  m.sy = damp(m.sy, q.sy, r[3], dt);
};
const turnOf = (m: Limb): number => m.ax + m.o;
/** A point on a half, in the figure's own space. */
const on = (m: Limb, x: number, y: number): [number, number] => {
  const c = Math.cos(turnOf(m)), n = Math.sin(turnOf(m));
  return [m.x + x * m.sx * c - y * m.sy * n, m.y + x * m.sx * n + y * m.sy * c];
};

/** The label is on a loop of string, which slides round the bow to wherever is lowest. */
const loop = (m: Limb): [number, number] => {
  const [x, y] = on(m, SOCKET.a[0], SOCKET.a[1]);
  return [x + 7 * Math.sign(m.sx), y + 23];
};

/** Up on both points like a pair of dividers, `phi` being the way from one to the other across the cloth. */
const standing = (th: number, phi: number, drop: number, lift: number, free: number): [Limb, Limb] => {
  const s = BLADE * Math.sin(th), hy = FOOT - BLADE * Math.cos(th) + drop, c = Math.cos(phi), d = Math.sin(phi) * 0.6;
  const sx = (c < 0 ? -1 : 1) * Math.max(0.3, Math.abs(c));
  const leg = (m: number, up: number): Limb => {
    const x = m * c * s, y = FOOT + m * d * s - up - hy;
    return { x: 0, y: hy, ax: 0, o: Math.atan2(y, x) - HALF_PI, sx, sy: Math.hypot(x, y) / BLADE };
  };
  return [leg(-1, free === 0 ? lift : 0), leg(1, free === 1 ? lift : 0)];
};
/** Down on the cloth, points first along `a`. */
const flat = (a: number, o: number, m: number, behind = 22, up = 10): [Limb, Limb] => {
  const x = -Math.cos(a) * behind, y = -up - Math.sin(a) * behind;
  return [{ x, y, ax: a - HALF_PI, o: o * m, sx: m, sy: 1 }, { x, y, ax: a - HALF_PI, o: -o * m, sx: m, sy: 1 }];
};

/** Hangs by its own weight, is dragged by its own speed, and never quite settles. */
const swing = (h: Hang, x: number, y: number, dt: number, k: number, drag: number): void => {
  const vx = (x - h.x) / Math.max(dt, 0.004), vy = (y - h.y) / Math.max(dt, 0.004);
  h.x = x;
  h.y = y;
  if (dt > 0.2 || Math.hypot(vx, vy) > 9000) return;
  const want = Math.atan2(vx * drag, Math.max(0.12, 1 - vy * drag));
  h.v += (Math.sin(want - h.a) * k - h.v * 6) * dt;
  h.a += h.v * dt;
};

const memory = (e: Enemy, t: number, q: [Limb, Limb]): { m: Mem; dt: number } => {
  let m = MEM.get(e);
  if (!m) MEM.set(e, (m = { t, a: { ...q[0] }, b: { ...q[1] }, tag: { a: 0, v: 0, x: 0, y: 0 }, rib: { a: 0, v: 0, x: 0, y: 0 }, lid: 0.3, lx: 0, ly: 0 }));
  const dt = Math.max(0, t - m.t);
  m.t = t;
  return { m, dt };
};

const DIZZY = new Set(['jam', 'stuck', 'reeled']);
const eye = (g: Rig, e: Enemy, m: Mem, h: Limb, b: boolean, lid: number, frown: number, t: number, w: World): void => {
  const q = SOCKET[b ? 'b' : 'a'], [x, y] = on(h, q[0], q[1]), ry = b ? 27 : 15.6;
  let lx = m.lx * 3.6, ly = m.ly * (b ? 7 : 3.8);
  if (DIZZY.has(e.anim)) {
    const a = t * 8 * (b ? -1 : 1) + e.id;
    lx = Math.cos(a) * 5;
    ly = Math.sin(a) * (b ? 9 : 5);
  }
  g.part('shears/pupil', x + lx, y + ly, 0, b ? 1.12 : 1, b ? 1.12 : 1, { glow: 0.55 });
  if (lid > 0.03) {
    const [ex, ey] = on(h, q[0], q[1] - ry);
    g.part('shears/lid', ex, ey, turnOf(h) + frown * (b ? 1 : -1) * Math.sign(h.sx), h.sx * (b ? 1.02 : 0.95), h.sy * lid * (b ? 1.6 : 0.92));
  }
  void w;
};
const gaze = (m: Mem, g: Rig, tx: number, ty: number, dt: number): void => {
  const dx = tx - g.x, dy = ty - (g.y - 150), l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 60);
  m.lx = damp(m.lx, (dx / l) * k, 13, dt);
  m.ly = damp(m.ly, (dy / l) * k, 13, dt);
};

/** The shadow they throw across the cloth: long when they are up, close when they are down. */
const shade2 = (g: Rig, name: string, h: Limb, up: number): void => {
  const c = Math.cos(turnOf(h)), n = Math.sin(turnOf(h));
  if (up > 0.02) {
    const tx = h.x - n * h.sy * BLADE, ty = h.y + c * h.sy * BLADE;
    // Same point on the ground, laid over to the right.
    const r = 1.96 + h.o * 0.35, L = 0.56;
    g.b.shadow(name, g.x + tx + Math.sin(r) * BLADE * L, g.y + ty - Math.cos(r) * BLADE * L, { rot: r, sx: h.sx * 0.8, sy: L }, 0.24 * up, 2.2);
  }
  if (up < 0.98) g.b.shadow(name, g.x + h.x + 9, g.y + h.y + 17, { rot: turnOf(h), sx: h.sx, sy: h.sy }, 0.34 * (1 - up), 1.6);
};

/** The points catch the light for exactly as long as it hurts to run on to them. Cold, like everything else that is about to. */
const glint = (g: Rig, e: Enemy, l: Limb, tip: number, t: number): void => {
  if (!e.guarding || e.stun > 0 || e.dead) return;
  // They have been swinging round for three tenths of a second. It starts with a flash.
  const [x, y] = on(l, 0, tip), pop = e.anim === 'cut' || e.anim === 'work' ? 0 : Math.exp(-Math.max(0, e.animT - 0.3) * 15), k = 1.3 + 0.35 * Math.sin(t * 23 + e.id + tip) + pop * 1.5;
  g.part('shears/glint', x, y, t * 1.7, k, k, { glow: 1 });
};

const FLAT = new Set(['aim', 'cut', 'gape', 'gape2', 'jam', 'work', 'turn', 'look']);
const pairRig: Draw = (g, e, t, w) => {
  // Having its portrait taken, it stands up straight, and leaves its shadow outside.
  const sitting = !w.boss, k = e.animT, a = sitting ? 'stand' : e.anim, n = e.n, dir = n['a'] ?? 0, phi = n['phi'] ?? 0, quiet = (n['last'] ?? 0) > 0;
  const rest = Math.round(phi / Math.PI) * Math.PI, side = Math.cos(phi) < 0 ? -1 : 1, breathe = Math.sin(t * (quiet ? 0.9 : 1.7) + e.id);
  g.flip = 1;
  g.rot = 0;
  if (sitting) g.y += 80;
  // A good pull goes right up the steel.
  if (e.flash > 0) g.x += Math.sin(t * 95) * 34 * e.flash;
  let q: [Limb, Limb], r: Rates = [22, 10, 15, 15], lid = quiet ? 0.5 : 0.26, frown = quiet ? 0 : 0.34, screw = 0, up = 1;
  if (a === 'wake') {
    // Shut, points down, like something left stuck in the table.
    const o = back((k - 0.86) / 0.34);
    q = standing(0.03 + (k > 0.86 ? 0.36 * o : 0), rest, k > 0.86 ? 0 : 5 + Math.sin(k * 60) * (k > 0.7 ? 1.4 : 0), 0, 0);
    r = [30, 10, 34, 15];
    lid = k < 0.42 ? 1 : k < 0.5 ? 0.2 : k < 0.62 ? 1 : 0.3;
  } else if (a === 'spot') {
    // Thread. Two quick ones, for joy.
    const o = k < 0.4 ? Math.abs(Math.sin(k * 15.7)) : 0;
    q = standing(0.375 + 0.3 * o, rest, -5 * o, 0, 0);
    r = [30, 10, 60, 60];
    lid = 0;
    frown = 0;
  } else if (a === 'step') {
    q = standing(0.382, phi, -(n['lift'] ?? 0) * 7, (n['lift'] ?? 0) * 15, n['free'] ?? 0);
    r = [40, 30, 60, 60];
  } else if (a === 'plant' || a === 'round') {
    q = standing(Math.asin(lerp(44, 84, n['wide'] ?? 0) / BLADE), phi, 0, a === 'round' ? 5 : 0, n['free'] ?? 0);
    r = [30, 30, a === 'round' ? 90 : 22, a === 'round' ? 90 : 22];
    lid = 0.4;
  } else if (a === 'aim') {
    q = flat(dir, 0.1 + 0.44 * back(k / 0.3), side, 22, 12);
    r = [18, 15, 17, 15];
    lid = 0.42;
    up = 0;
  } else if (a === 'cut') {
    q = flat(dir, 0.06 + 0.44 * Math.abs(Math.cos(k * 25)), side, 22, 9);
    r = [60, 40, 60, 30];
    lid = 0.34;
    up = 0;
  } else if (a === 'gape' || a === 'gape2') {
    q = flat(dir, 0.5 * back(k / 0.2), side, 0, 9);
    r = [26, 20, 26, 20];
    lid = 0.06;
    frown = 0.2;
    up = 0;
  } else if (a === 'shut' && k < 0.36) {
    q = flat(dir, 0.015 + 0.09 * Math.exp(-k * 14) * Math.abs(Math.sin(k * 44)), side, 6, 9);
    r = [34, 24, 90, 30];
    lid = 0.46;
    up = 0;
  } else if (a === 'jam') {
    q = flat(dir, 0.13 + Math.sin(t * 41) * 0.012, side, 22 + Math.sin(t * 37) * 1.6, 15);
    for (const l of q) l.ax += Math.sin(t * 33 + e.id) * 0.016 + Math.sin(t * 5) * 0.02;
    r = [40, 20, 40, 15];
    lid = 0.3;
    frown = -0.3;
    up = 0;
  } else if (a === 'unscrew') {
    const u = n['turn'] ?? 0, j = Math.sin(t * 46) * 0.02 * smoothstep(0.1, 0.6, u);
    q = standing(0.382 - 0.16 * smoothstep(0, 0.8, u) + j, rest, -10 * smoothstep(0.7, 1, u), 0, 0);
    const apart = smoothstep(0.84, 1, u) * 22;
    q[0].x -= apart * side;
    q[1].x += apart * side;
    screw = u;
    lid = 0.1;
    frown = -0.3;
  } else if (a === 'work' || a === 'turn') {
    // One long close for every line. Shhhk.
    const o = a === 'work' ? 0.03 + 0.42 * (1 - smoothstep(0, 0.8, k)) : 0.03 + 0.42 * smoothstep(0, 0.42, k);
    q = flat(dir, o, side, 22, 11);
    r = [40, 34, 26, 15];
    up = 0;
  } else if (a === 'puff') {
    // Out of breath, and not going to say so.
    const b = Math.sin(k * 6.6);
    q = standing(0.47 + b * 0.05, rest, 5 + b * 3.4, 0, 0);
    r = [14, 6, 14, 14];
    lid = 0.62;
    frown = 0.1;
  } else if (a === 'look') {
    // Shut, over somebody else's stitches.
    q = flat(dir, 0.05 + 0.02 * breathe, side, 22, 11);
    r = [12, 10, 9, 15];
    lid = 0.16;
    up = 0;
  } else if (a === 'done') {
    q = standing(0.3, rest, 0, 0, 0);
    r = [6, 5, 6, 6];
    lid = 0.4;
  } else if (a === 'fall') {
    // One goes over, and a beat after it the other. They end up side by side, like anybody.
    const go = (d: number): number => { const v = clamp01((k - d) / 0.5); return v < 1 ? v * v : 1 - 0.05 * Math.exp(-(k - d - 0.5) * 9) * Math.abs(Math.sin((k - d - 0.5) * 17)); };
    const u = go(0.06), v = go(0.52);
    q = standing(0.3, 0, 0, 0, 0);
    const lie = (l: Limb, z: number, x: number, y: number, o: number, sx: number): Limb => ({ x: lerp(l.x, x, z), y: lerp(l.y, y, z), ax: 0, o: lerp(l.o, o, z), sx: lerp(l.sx, sx, z), sy: 1 });
    q = [lie(q[0], u, 34, -9, 1.5, 1), lie(q[1], v, 40, 25, 1.62, -1)];
    r = [50, 30, 50, 30];
    lid = k > 0.95 ? 1 : 0.45;
    up = 1 - Math.max(u, v);
  } else q = standing(0.375 + breathe * 0.012, rest, breathe * 0.8, 0, 0);

  const { m, dt } = memory(e, t, q);
  follow(m.a, q[0], r, dt);
  follow(m.b, q[1], r, dt);
  const blink = !FLAT.has(a) && ((t + e.id * 1.7) % 4.4) < 0.11 ? 1 : lid;
  m.lid = damp(m.lid, blink, 26, dt);
  // It looks at whatever it means to cut. When it is quiet it only looks at its work.
  if (quiet || a === 'done') gaze(m, g, a === 'stand' || a === 'done' ? 0 : g.x + Math.cos(dir) * 300, a === 'stand' || a === 'done' ? 60 : g.y - 150 + Math.sin(dir) * 300 + 60, dt);
  else gaze(m, g, n['qx'] ?? w.player.x, n['qy'] ?? w.player.y, dt);

  const A = m.a, B = m.b;
  if (!sitting) {
    shade2(g, 'shears/b', B, up);
    shade2(g, 'shears/a', A, up);
  }
  if (a === 'cut' && k > 0.03) for (const l of [A, B]) {
    const [x, y] = on(l, 2, 86);
    g.part('shears/streak', x, y, dir + Math.PI, Math.min(1.5, k * 8), 1, { a: 0.5, glow: 0.5 });
  }
  const rib = on(B, -22, -42), tag = loop(A);
  swing(m.rib, g.x + rib[0], g.y + rib[1], dt, 70, 0.0016);
  swing(m.tag, g.x + tag[0], g.y + tag[1], dt, 95, 0.0018);
  g.part('shears/ribbon', rib[0], rib[1], -m.rib.a * 1.05 - 0.2 + Math.sin(t * 2.3 + 1) * 0.05, 0.94);
  g.part('shears/b', B.x, B.y, turnOf(B), B.sx, B.sy);
  eye(g, e, m, B, true, m.lid, frown, t, w);
  g.part('shears/ribbon', rib[0], rib[1], -m.rib.a * 0.9 + 0.26 + Math.sin(t * 2) * 0.05, -1, 1);
  g.part('shears/knot', rib[0], rib[1], turnOf(B) * 0.5 + 0.2);
  g.part('shears/a', A.x, A.y, turnOf(A), A.sx, A.sy);
  eye(g, e, m, A, false, m.lid, frown, t, w);
  g.part('shears/tag', tag[0], tag[1], -m.tag.a + Math.sin(t * 1.9) * 0.04);
  glint(g, e, A, BLADE - 3, t);
  glint(g, e, B, 111, t);
  const out = smoothstep(0.1, 0.95, screw);
  if (a !== 'fall') g.part('shears/screw', (A.x + B.x) / 2, (A.y + B.y) / 2 - out * 20, (A.o + A.ax) * 0.6 - screw * screw * 22, 1 + out * 0.3);
};

// ------------------------------------------------------------------ one of them

/** How much the screw is wanted, for drawing. */
const WANT = new WeakMap<object, { t: number; k: number }>();
/** One thread through the hole in each of them. */
const threadedBoth = (w: World): boolean => {
  let n = 0;
  for (const o of w.enemies) if (o.def.id === 'blade') {
    if (o.dead || !w.thread.touched.has(o.id)) return false;
    n++;
  }
  return n > 1;
};

const bladeRig: Draw = (g, e, t, w) => {
  const v = e.n['v'] ?? 0, b = v > 0, key = b ? 'shears/b' : 'shears/a', k = e.animT, a = e.anim, dir = e.n['a'] ?? 0, s = b ? 1 : -1;
  const bar = (e.n['bar'] ?? 0) + v, tock = Math.cos(bar * Math.PI);
  g.flip = 1;
  g.rot = 0;
  if (!w.boss) g.y += 78;
  if (e.flash > 0) g.x += Math.sin(t * 95) * 34 * e.flash;
  const both = threadedBoth(w);
  if (both) g.x += Math.sin(t * 57 + v * 2) * 1.5;
  let r: Rates = [24, 16, 20, 18], lid = both ? 0 : 0.28, frown = both ? -0.3 : 0.34, up = 1;
  // Balanced on its point, leaning by `z`.
  const poise = (z: number, lift = 0, sx = 1): Limb => ({ x: Math.sin(z) * BLADE, y: FOOT - lift - Math.cos(z) * BLADE, ax: 0, o: z, sx, sy: 1 });
  const level = (d: number, behind: number, high: number, sy = 1): Limb => ({ x: -Math.cos(d) * behind, y: -high - Math.sin(d) * behind, ax: d - HALF_PI, o: 0, sx: 1, sy });
  let q: Limb;
  if (a === 'aim') {
    q = level(dir + Math.sin(t * 57) * 0.01 * clamp01(k * 3), 44 + 6 * smoothstep(0.2, 0.6, k), 15);
    r = [18, 17, 20, 18];
    lid = 0.44;
    up = 0;
  } else if (a === 'cut') {
    q = level(dir, 44, 9, 1.07);
    r = [90, 60, 40, 40];
    lid = 0.36;
    up = 0;
  } else if (a === 'rise') {
    q = { x: 0, y: -26 - 10 * smoothstep(0, 0.5, k), ax: 0, o: s * (0.9 + 0.5 * smoothstep(0.1, 0.6, k)), sx: 1, sy: 1 };
    r = [16, 14, 12, 18];
    lid = 0.1;
    up = 0;
  } else if (a === 'spin') {
    q = { x: 0, y: -18, ax: 0, o: s * 1.4 - s * k * 46, sx: 1, sy: 1 };
    r = [40, 40, 200, 40];
    up = 0;
  } else if (a === 'spring') {
    const air = e.n['air'] ?? 0;
    q = { x: 0, y: FOOT - BLADE - air * 76, ax: 0, o: s * TAU * smoothstep(0.02, 0.42, k), sx: 1, sy: 1 };
    r = [60, 40, 90, 18];
    up = 1 - air;
  } else if (a === 'reeled') {
    q = { x: 0, y: -24, ax: 0, o: t * 24, sx: 1, sy: 1 };
    r = [40, 40, 200, 30];
    frown = -0.3;
    up = 0;
  } else if (a === 'stuck') {
    // Shut, and the wrong way round, and neither will say sorry.
    const pull = Math.sin(t * 7) * 0.05 + Math.sin(t * 43 + v) * 0.016;
    q = { x: -s * 13, y: FOOT - Math.cos(0.5) * BLADE + 4, ax: 0, o: -s * (0.5 + pull), sx: 1, sy: 1 };
    r = [44, 30, 44, 20];
    frown = -0.3;
  } else if (a === 'jam') {
    q = level(dir + Math.sin(t * 35 + e.id) * 0.022 + Math.sin(t * 6) * 0.03, 45, 16, 0.95);
    r = [44, 24, 40, 18];
    frown = -0.3;
    up = 0;
  } else if (a === 'glide') {
    const c = Math.cos(e.face);
    q = poise(c * 0.24 + Math.sin(t * 5 + v) * 0.03, 3);
    r = [26, 14, 9, 18];
  } else if (a === 'join') {
    q = { x: -s * 22, y: FOOT - Math.cos(0.375) * BLADE, ax: 0, o: -s * 0.375, sx: 1, sy: 1 };
    r = [9, 10, 9, 10];
  } else if (a === 'puff') {
    // Leaning on nothing, breathing.
    const b = Math.sin(k * 6.6 + v * 2.2);
    q = poise(s * (0.2 + b * 0.025));
    q.sy = 1 - 0.022 + b * 0.022;
    r = [10, 8, 8, 16];
    lid = 0.66;
    frown = 0.08;
  } else if (a === 'bow') {
    const c = Math.cos(e.face) < 0 ? -1 : 1;
    q = poise(c * 0.62 * Math.sin(clamp01(k / 0.44) * Math.PI));
    r = [40, 14, 18, 18];
    lid = 0.8;
    frown = 0;
  } else q = poise(tock * 0.17);
  const { m, dt } = memory(e, t, [q, q]);
  follow(m.a, q, r, dt);
  const quiet = w.boss !== null && w.boss.phase > 1;
  if (quiet) { lid = 0.55; frown = 0; }
  m.lid = damp(m.lid, a !== 'cut' && ((t + e.id * 1.3) % 3.9) < 0.1 ? 1 : lid, 26, dt);
  gaze(m, g, quiet ? 0 : e.n['qx'] ?? w.player.x, quiet ? 0 : e.n['qy'] ?? w.player.y, dt);
  const L = m.a;
  if (w.boss) shade2(g, key, L, up);
  if (a === 'cut' && k > 0.02) {
    const [x, y] = on(L, 0, 92);
    g.part('shears/streak', x, y, dir + Math.PI, Math.min(1.9, k * 12), 1.25, { a: 0.6, glow: 0.6 });
  }
  if (b) {
    const [x, y] = on(L, -22, -42);
    swing(m.rib, g.x + x, g.y + y, dt, 70, 0.0016);
    g.part('shears/ribbon', x, y, -m.rib.a * 1.05 - 0.2 + Math.sin(t * 2.3 + 1) * 0.05, 0.94);
    g.part(key, L.x, L.y, turnOf(L), L.sx, L.sy);
    eye(g, e, m, L, true, m.lid, frown, t, w);
    g.part('shears/ribbon', x, y, -m.rib.a * 0.9 + 0.26 + Math.sin(t * 2) * 0.05, -1, 1);
    g.part('shears/knot', x, y, turnOf(L) * 0.5 + 0.2);
  } else {
    const [x, y] = loop(L);
    swing(m.tag, g.x + x, g.y + y, dt, 95, 0.0018);
    g.part(key, L.x, L.y, turnOf(L), L.sx, L.sy);
    eye(g, e, m, L, false, m.lid, frown, t, w);
    g.part('shears/tag', x, y, -m.tag.a + Math.sin(t * 1.9) * 0.04);
  }
  glint(g, e, L, b ? 111 : BLADE - 3, t);
  // Threaded: the needle has been through the hole. With both of them on it, it only wants pulling.
  if (w.thread.touched.has(e.id)) {
    const z = both ? 1.35 + 0.2 * Math.sin(t * 15) : 1.1;
    g.part('shears/loop', L.x, L.y, turnOf(L) + (both ? t * 0.6 : 0), z, z, { glow: both ? 0.75 : 0.25 });
  }
};

// ------------------------------------------------------------------ the scraps

const scrapRig: Draw = (g, e, t, w) => {
  const k = e.animT, a = w.boss ? e.anim : 'wait', id = e.id, hx = e.n['hx'] ?? 1, step = Math.sin(t * 10 + id * 1.7), held = e.strung > 0;
  let dir = hx < 0 ? -1 : hx > 0 ? 1 : id % 2 ? 1 : -1, x = 0, y = -15, rot = 0, sx = 1, sy = 1, alpha = 1, kick = 0, br = -0.66, bx = 7, by = -3;
  if (a === 'lie') {
    y = -5;
    sy = 0.4;
    rot = (id % 2 ? 1 : -1) * 0.5;
    br = -1.5;
    by = 6;
  } else if (a === 'up') {
    const u = back(k / 0.26);
    y = lerp(-5, -15, u);
    sy = lerp(0.4, 1, u);
    rot = (id % 2 ? 1 : -1) * 0.5 * (1 - clamp01(k / 0.2));
    br = lerp(-1.5, -0.66, u);
  } else if (a === 'walk') {
    y -= Math.abs(step) * 3.6;
    rot = step * 0.1 + 0.05;
    kick = step;
    br -= Math.sin(t * 10 + id * 1.7 - 0.9) * 0.09;
  } else if (a === 'look') {
    // One look back.
    dir = -dir;
    rot = -0.07 * clamp01(k * 6);
    y += 1;
    br = 0.5;
    bx = -7;
  } else if (a === 'sit') {
    y = -10 + Math.sin(t * 1.6 + id) * 0.4;
    sy = 0.9;
    rot = 0.04 * Math.sin(t * 1.1 + id);
    br = -1.36;
    bx = -9;
    by = 6;
    dir = w.player.x < e.x ? -1 : 1;
  } else if (a === 'off') {
    const u = clamp01(k / 0.6), hy = e.n['hy'] ?? 0;
    x = dir * hx * u * 40;
    y = -15 - Math.sin(Math.min(1, u * 1.25) * Math.PI) * 26 + u * u * 44 + hy * u * 34;
    rot = u * 0.9;
    sx = sy = 1 - u * 0.4;
    alpha = 1 - smoothstep(0.62, 1, u);
  } else y += Math.sin(t * 3 + id) * 0.4;
  if (held) {
    rot += Math.sin(t * 27 + id) * 0.15;
    kick = Math.sin(t * 31 + id);
  }
  g.flip = dir;
  const o = { a: alpha };
  g.part('offcut/bundle', x * 1 + bx, y + by + 6, br + rot * 0.6, 0.92 * sx, 0.92 * sy, o);
  if (a !== 'lie') {
    g.part('offcut/foot', x - 5, y + 14 - Math.max(0, kick) * 3.4, kick * 0.3, sx, sy, o);
    g.part('offcut/foot', x + 4, y + 14 - Math.max(0, -kick) * 3.4, -kick * 0.3, sx, sy, o);
  }
  g.part(`offcut/${e.n['cloth'] ?? id % 4}`, x, y, rot, sx * (1 + Math.abs(step) * (a === 'walk' ? 0.03 : 0)), sy, o);
};

// ------------------------------------------------------------------ marks on the cloth

/** One side of the coat from the neck round to the middle of the hem, as distances along it. */
const SIDE = (() => {
  let at = 0;
  const q = HALF.slice(0, -1).map((h, i) => {
    const l = Math.hypot(h[2] - h[0], h[3] - h[1]), o = { x: h[0], y: h[1], dx: (h[2] - h[0]) / l, dy: (h[3] - h[1]) / l, at, l, seam: SEAMS.includes(i) };
    at += l;
    return o;
  });
  // The lines nobody cuts open are sewn last, one after another.
  let late = 0;
  const all = q.reduce((m, o) => m + (o.seam ? 0 : o.l), 0);
  return { l: at, q: q.map((o) => {
    const t0 = late / all;
    if (!o.seam) late += o.l;
    return { ...o, t0, t1: late / all };
  }) };
})();
type Line = (typeof SIDE.q)[number];
const lineAt = (d: number): Line => SIDE.q.find((o) => d <= o.at + o.l) ?? SIDE.q[SIDE.q.length - 1]!;
const FLOWERS = ['deco/flowerA', 'deco/flowerB', 'deco/leafs', 'deco/flowerC', 'deco/leafs'] as const;
const BUTTONS = 5;

/** Stitches and flowers along one side of the coat, from one distance to another. `since` is how long ago the needle went by. */
const embroider = (g: Rig, m: number, from: number, to: number, t: number, since: (d: number, q: Line) => number): void => {
  for (let i = 0, d = 14; d < to; i++, d += 18) {
    if (d < from) continue;
    const q = lineAt(d), n = i + (m > 0 ? 0 : 500), k = clamp01((since(d, q) - 0.1 - hash1(n * 2) * 0.3) / 0.42);
    if (k <= 0) continue;
    const o = (hash1(n * 3 + 1) < 0.5 ? -1 : 1) * (11 + hash1(n) * 17), u = d - q.at;
    g.part(FLOWERS[Math.floor(hash1(n * 7 + 3) * FLOWERS.length)]!, (q.x + q.dx * u - q.dy * o) * m, q.y + q.dy * u + q.dx * o, (hash1(n * 5) - 0.5) * 1.2 + (1 - k) * 1.3 + Math.sin(t * 1.6 + n) * 0.05, back(k) * (0.68 + hash1(n * 11) * 0.42));
  }
  for (let d = 8; d < to; d += 15.4) {
    if (d < from) continue;
    const q = lineAt(d), k = clamp01(since(d, q) * 12), u = d - q.at, a = Math.atan2(q.dy, q.dx);
    if (k > 0) g.part('shears/sew', (q.x + q.dx * u) * m, q.y + q.dy * u, a * m + (m < 0 ? Math.PI : 0), k, 1);
  }
};
/** A needle, and nobody holding it. */
const lone = (g: Rig, m: number, q: Line, k: number, t: number): void => {
  const dip = Math.sin(t * 34), a = Math.atan2(q.dy, q.dx), u = q.l * k + 6;
  g.part('doll/needle', (q.x + q.dx * u) * m, q.y + q.dy * u - 5 - dip * 3, m > 0 ? a + dip * 0.14 : Math.PI - a - dip * 0.14, 0.95);
};

const along = (h: { x: number; y: number; x2: number; y2: number }, gap: number, f: (x: number, y: number, a: number, i: number, k: number) => void): void => {
  const dx = h.x2 - h.x, dy = h.y2 - h.y, l = Math.hypot(dx, dy) || 1, n = Math.max(1, Math.round(l / gap)), a = Math.atan2(dy, dx);
  for (let i = 0; i < n; i++) f((dx * (i + 0.5)) / n, (dy * (i + 0.5)) / n, a, i, (i + 0.5) / n);
};

export const SHEARS_ART: ArtPack = {
  creatures: [
    { id: 'shears', colors: [0xb9c3d1, 0x8e99ac, 0x2e2740, 0x94845c], recipes: pick('shears/'), rig: pairRig, shadow: 0.5 },
    { id: 'blade', colors: [0xb9c3d1, 0x8e99ac, 0x2e2740], recipes: {}, rig: bladeRig, shadow: 0.4 },
    { id: 'offcut', colors: [0xc9ccd0, 0x7f93b2, 0xa9b39a, 0x9a86a8], recipes: pick('offcut/'), rig: scrapRig },
  ],
  props: [{
    id: 'pivot',
    recipes: {
      'prop/pivot': (e) => {
        e.fabric(S.ellipse(0, 4, 16, 14), { color: 0x5c5139, weave: Weave.Silk, puff: 5, lift: 1, gloss: 1, shadow: 0.9, pitch: 0.7 });
        e.fabric(S.ellipse(0, -2, 16, 14.5), { color: BRASS, weave: Weave.Silk, puff: 13, lift: 1.2, gloss: 1, shadow: 0.6, pitch: 0.7 });
        e.satinPath(S.ellipse(0, -2, 13, 11.6), 4.6, (x, y, r) => mix(0x6f6243, 0xd0c398, clamp01(0.5 - (x + y) / 30 + (r - 0.5) * 0.2)), { w: 1.4, gloss: 1, closed: true });
        e.satinPath(S.pts(-10.5, -2, 10.5, -2), 4.4, 0x241c2c, { w: 1.3, shadow: 0 });
        e.line(-10, 0.6, 10, 0.6, 0xe0d5ac, { w: 0.9, shadow: 0 });
      },
      'prop/pivotDash': (e) => void e.line(-4.6, 0, 4.6, 0, 0xe9b44c, { w: 2.6, gloss: 0.8, shadow: 0.4 }),
    },
    draw: (g, p, t, w) => {
      // With one thread through both of them, it knows what it is for: up on its rim, turning, and a ring of gold round it that says here.
      const both = !p.yank && !w.cleared && threadedBoth(w), hop = both ? Math.abs(Math.sin(t * 7)) * 7 : 0, m = WANT.get(p) ?? { t, k: 0 }, k = (m.k = damp(m.k, both ? 1 : 0, 12, clamp01(t - m.t)));
      m.t = t;
      WANT.set(p, m);
      if (k > 0.03) for (let i = 0; i < 12; i++) {
        const r = (i / 12) * TAU + t * 1.3, d = 27 + Math.sin(t * 7) * 2.4 + (1 - k) * 16;
        g.part('prop/pivotDash', Math.cos(r) * d, -4 + Math.sin(r) * d * 0.94, r + HALF_PI, k, 1, { a: k, glow: 0.45 });
      }
      g.part('prop/pivot', 0, -6 - hop, (p.x + p.y) * 0.02 + Math.sin(p.wobble * 16) * p.wobble * 0.3 + (p.yank ? t * 11 : both ? t * 5 : 0), 1 + k * 0.1, 1 + k * 0.1, both ? { glow: 0.22 } : undefined);
    },
  }],
  hazards: [
    {
      // Her stitches. While they are whole, nothing with an edge gets past; and they know when something means to try.
      kind: 'shears.darn', recipes: {},
      draw: (g, h, t, w) => {
        const whole = h.data > 0, fade = clamp01((h.dur - h.t) * 1.2), hit = whole ? 0 : Math.exp(-h.t * 5);
        let near = 0;
        if (whole) for (const c of w.chalks) if (c.kind === 'line' && segIntersect(c.x, c.y, c.x2, c.y2, h.x, h.y, h.x2, h.y2)) near = Math.max(near, 0.45 + 0.55 * clamp01(c.t / c.dur));
        along(h, 15, (x, y, a, i) => g.part('shears/ridge', x, y, a, 1, i % 2 ? 1 : -1, { a: (whole ? 1 : 0.7) * fade }));
        along(h, 12, (x, y, a, _i, k) => {
          const s = smoothstep(k * 0.3, k * 0.3 + 0.16, h.t) * (1 + near * 0.22);
          if (whole) g.part('shears/whip', x, y - 1 - near * Math.abs(Math.sin(t * 23 + k * 30)) * 2.4, a + 0.25, s * 1.02, s, { glow: 0.06 + near * 0.42 + 0.05 * Math.sin(t * 2.4 - k * 9), a: fade });
          else g.part('shears/whipOff', x, y - 1, a + 0.25 + hit * Math.sin(k * 40) * 0.6, 1, 1, { a: 0.75 * fade });
        });
        // Something always comes up where a place has been mended.
        const a = Math.atan2(h.y2 - h.y, h.x2 - h.x), age = h.t + (whole ? 0 : 9);
        along(h, 38, (x, y, _a, i) => {
          const n = h.id * 13 + i, k = back((age - 0.3 - hash1(n) * 0.4) / 0.4), o = (i % 2 ? 1 : -1) * (19 + hash1(n + 5) * 15);
          if (age > 0.3 + hash1(n) * 0.4) g.part(FLOWERS[Math.floor(hash1(n + 9) * FLOWERS.length)]!, x - Math.sin(a) * o, y + Math.cos(a) * o, (hash1(n + 2) - 0.5) * 1.2 + Math.sin(t * 1.6 + n) * 0.05, k * (0.6 + hash1(n + 3) * 0.35), undefined, { a: fade * (whole ? 1 : 0.8) });
        });
      },
    },
    {
      kind: 'shears.score', recipes: {},
      draw: (g, h) => {
        const o = { a: 0.42 * clamp01((h.dur - h.t) * 1.6), glow: 0.1 };
        along(h, 15, (x, y, a, i) => g.part('shears/dash', x, y, a + (i % 2 ? 0.12 : -0.12), 1.1, 0.6, o));
      },
    },
    {
      // The whole pattern, chalked out before anything is cut: a coat, front view, with its buttons marked and one pocket.
      kind: 'shears.pattern', recipes: {},
      draw: (g, h) => {
        const line = (x: number, y: number, x2: number, y2: number, at: number, gap = 17, k = 1.3, a = 0.8): void => along({ x, y, x2, y2 }, gap, (px, py, r, i, u) => {
          const v = clamp01((h.t - at - u * 0.5) * 6);
          if (v > 0) g.part('shears/dash', x + px, y + py, r + (i % 3 - 1) * 0.05, k * v, 1, { a: a * v, glow: 0.35 });
        });
        HALF.forEach((q, i) => {
          if ((h.data >> i) & 1) return;
          if (i < HALF.length - 1) for (const m of [1, -1]) line(q[0] * m, q[1], q[2] * m, q[3], 0.2 + i * 0.24);
          else line(q[0], q[1], q[2], q[3], 1.7, 26, 1.5);
        });
        const late = clamp01((h.t - 2) * 3);
        if (late <= 0) return;
        for (let i = 0; i < 6; i++) g.part('shears/x', 26, -170 + i * 74, 0, late, late, { a: 0.6 * late, glow: 0.3 });
        for (const m of [1, -1]) {
          line(8 * m, -246, 62 * m, -186, 2, 15, 0.8);
          line(62 * m, -186, 18 * m, -150, 2.1, 15, 0.8);
        }
        // Big enough for a doll.
        line(74, -52, 138, -52, 2.2, 13, 0.7);
        line(138, -52, 134, 18, 2.3, 13, 0.7);
        line(134, 18, 78, 18, 2.4, 13, 0.7);
        line(78, 18, 74, -52, 2.5, 13, 0.7);
        // This way up.
        line(-112, 196, -112, 40, 2.2, 22, 1.2);
        line(-112, 40, -122, 60, 2.5, 11, 0.7);
        line(-112, 40, -102, 60, 2.5, 11, 0.7);
      },
    },
    {
      // One line of it, sewn. `data`: which line, and eight more for the far side of the fold.
      kind: 'shears.sewn', recipes: {},
      draw: (g, h, t) => {
        const q = SIDE.q[h.data & 7]!, m = h.data & 8 ? -1 : 1, T = 0.5;
        embroider(g, m, q.at, q.at + q.l, t, (d) => h.t - ((d - q.at) / q.l) * T);
        if (h.t < T) lone(g, m, q, h.t / T, h.t);
      },
    },
    {
      // All of it. Two needles, nobody holding either.
      kind: 'shears.coat', recipes: {},
      draw: (g, h, t) => {
        const done = h.t / SEWING;
        const sew = (x: number, y: number, x2: number, y2: number, at: number, dur: number): void => along({ x, y, x2, y2 }, 15, (px, py, a, i, u) => {
          const k = clamp01((h.t - at - u * dur) * 9);
          if (k > 0) g.part('shears/sew', x + px, y + py, a + (i % 2 ? 0.06 : -0.06), k, 1);
        });
        for (const m of [1, -1]) {
          embroider(g, m, 0, SIDE.l, t, (d, q) => (q.seam ? 9 : h.t - SEWING * lerp(q.t0, q.t1, (d - q.at) / q.l)));
          for (const q of SIDE.q) if (!q.seam && done >= q.t0 && done < q.t1) lone(g, m, q, (done - q.t0) / (q.t1 - q.t0), h.t);
          sew(8 * m, -246, 62 * m, -186, SEWING * 0.5, 0.2);
          sew(62 * m, -186, 14 * m, -148, SEWING * 0.5 + 0.2, 0.2);
        }
        // Up the front, and one pocket.
        sew(0, 250, 0, -148, SEWING, FRONTING);
        if (done >= 1 && h.t < SEWING + FRONTING) {
          const k = (h.t - SEWING) / FRONTING, dip = Math.sin(h.t * 34);
          g.part('doll/needle', 0, 250 - 398 * k - 6 - dip * 3, -HALF_PI + dip * 0.14, 0.95);
        }
        sew(76, -52, 78, 16, SEWING * 0.8, 0.16);
        sew(78, 16, 134, 16, SEWING * 0.8 + 0.16, 0.14);
        sew(134, 16, 138, -52, SEWING * 0.8 + 0.3, 0.16);
        for (let i = 0; i <= BUTTONS; i++) {
          const k = clamp01((h.t - SEWING - FRONTING - 0.1 - i * 0.13) / 0.2), y = -118 + i * 66;
          if (k > 0) g.part(i === 1 ? 'shears/ends' : 'shears/button', 22, y, 0.1 * (i - 2) + (1 - k) * 1.5, back(k) * 1.05);
        }
      },
    },
    {
      // The other half of a pair of shears that is cutting on the fold.
      kind: 'shears.ghost', recipes: {},
      draw: (g, h, t, w) => {
        const e = w.enemies.find((q) => q.def.id === 'shears'), m = e ? MEM.get(e) : undefined, o = m ? Math.abs(m.a.o) : 0.3, fade = { a: 0.62 * clamp01(h.t * 2), glow: 0.35 };
        const x = -Math.cos(h.data) * 22, y = -8 - Math.sin(h.data) * 22 + Math.sin(t * 2) * 0.6;
        g.part('shears/ghostB', x, y, h.data - HALF_PI - o, 1, 1, fade);
        g.part('shears/ghostA', x, y, h.data - HALF_PI + o, 1, 1, fade);
      },
    },
  ],
};
