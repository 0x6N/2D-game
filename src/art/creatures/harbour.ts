// The Harbour, sewn: wool felt, oilskin, crochet, eelskin satin and a good deal of rope. The creatures are the grey of a wet
// November; the furniture is painted, because somebody down here still paints things.
import { type Emb, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade, type Rgb } from '../../core/color.ts';
import { TAU, clamp, clamp01, lerp, segDist2, smoothstep } from '../../core/math.ts';
import { hash1, hash2 } from '../../core/rng.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import type { Rig } from '../../view/rigs.ts';
import type { Enemy } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { ArtPack } from './types.ts';
import { FRAY, eye } from '../fray.ts';
import { HAULS, TIDE } from '../../content/biomes/harbour.ts';
import { glimpse, lined } from '../../content/enemies/harbour.ts';

const C = {
  ink: FRAY.ink, night: 0x17111f as Rgb, bone: FRAY.bone, slate: 0x5a5370 as Rgb, deep: 0x353048 as Rgb, pewter: 0xa7b0c2 as Rgb,
  mauve: 0x8b7391 as Rgb, violet: 0x6f6785 as Rgb, chalk: 0xe4dccf as Rgb, hemp: 0xb1a288 as Rgb, hempDark: 0x7d6f5c as Rgb, brass: 0xa98e54 as Rgb,
  iron: 0x46415a as Rgb, lace: 0xf0e8d6 as Rgb,
};

// ------------------------------------------------------------------ small tools

/** Overshoots, then settles. */
const spring = (k: number, over = 1.6): number => {
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  const q = k - 1;
  return 1 + (over + 1) * q * q * q + over * q * q;
};
const wag = (t: number, f: number, a: number): number => Math.sin(t * f) * a;

/** An ellipse with a frilled edge. */
const frill = (cx: number, cy: number, rx: number, ry: number, lobes: number, amp: number, n = lobes * 8): S.Shape => {
  const out: S.Shape = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, k = 1 + (amp * Math.abs(Math.sin((a * lobes) / 2)) - amp * 0.5) / Math.max(rx, ry);
    out.push(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k);
  }
  return out;
};

/** A length of cord along +x, CORD units long, made to be laid end to end. */
const CORD = 22;
const cord = (light: Rgb, dark: Rgb, w: number): Recipe => (e) => {
  const step = w * 1.15;
  for (let x = -step; x < CORD + step; x += step) e.line(x - w * 0.55, w * 0.42, x + w * 1.15, -w * 0.42, mix(light, dark, ((Math.round(x / step) + 99) % 3) * 0.34), { w: w * 0.86, shadow: 0.5, gloss: 0.3 });
};

/** Runs something in world units, whatever the figure's own scale, spin or facing. */
const inWorld = (g: Rig, f: (x: (wx: number) => number, y: (wy: number) => number) => void): void => {
  const { s, rot, flip } = g;
  g.s = 1;
  g.rot = 0;
  g.flip = 1;
  f((wx) => wx - g.x, (wy) => wy - g.y);
  g.s = s;
  g.rot = rot;
  g.flip = flip;
};

/** Lays cord from A to B (local units), hanging `sag` in the middle. */
const lay = (g: Rig, part: string, x0: number, y0: number, x1: number, y1: number, sag = 0, wob = 0, t = 0): void => {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.min(26, Math.ceil(L / CORD)));
  const nx = L > 0 ? -(y1 - y0) / L : 0, ny = L > 0 ? (x1 - x0) / L : 0;
  let px = x0, py = y0;
  for (let i = 1; i <= n; i++) {
    const u = i / n, b = 4 * u * (1 - u), o = Math.sin(u * 9 + t * 21) * wob * b;
    const x = lerp(x0, x1, u) + nx * o, y = lerp(y0, y1, u) + ny * o + sag * b, d = Math.hypot(x - px, y - py);
    g.part(part, px, py, Math.atan2(y - py, x - px), d / CORD, 1);
    px = x;
    py = y;
  }
};

/** Facing as a tilt for a figure that is drawn in profile. */
const pitch = (e: Enemy): number => Math.atan2(Math.sin(e.face), Math.abs(Math.cos(e.face)));
const wet = (e: Enemy, w: World): boolean => (e.n['wet'] ?? -9) > w.t - 0.12;

// ------------------------------------------------------------------ limpet

const limpetArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'limpet', colors: [0xcfc7be, 0x8d86a0, C.mauve, 0x4a4362],
  recipes: {
    'limpet/foot': (e) => {
      e.fabric(frill(0, 0, 12.6, 5.4, 11, 1.8), { color: C.mauve, weave: Weave.Felt, puff: 4, lift: 0.95, shadow: 0.7 });
      e.run(S.ellipse(0, 0.2, 10, 3.6), 0xb79fba, { w: 1, len: 2.2, gap: 1.6, closed: true, shadow: 0.2 });
    },
    'limpet/eyes': (e) => {
      eye(e, -2.9, 0.2, 1.7);
      eye(e, 2.9, -0.2, 2.2);
    },
    // Pleated ribbon, gathered to a point and held with a button.
    'limpet/shell': (e) => {
      e.fabric(S.blob(S.pts(-13.6, 3.5, -10.4, -4, -5, -12, 0, -14.6, 5, -12, 10.4, -4, 13.6, 3.5, 8, 8.2, 0, 9.8, -8, 8.2), 5), { color: 0x5b5372, weave: Weave.Felt, puff: 9, lift: 1, shadow: 0.8 });
      const n = 13;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (1.07 - (1.14 * i) / (n - 1)), rx = Math.cos(a) * 13.2, ry = 2.4 + Math.sin(a) * 7;
        const c = i % 2 ? 0x8b84a0 : 0xd6cec4;
        e.satinPath(S.curve(S.pts(rx * 0.06, -12.4, rx * 0.66, lerp(-12.4, ry, 0.52), rx, ry)), (t) => 1 + t * 3, (_x, y, r) => shade(c, -0.13 * clamp01((y + 3) / 13) + (r - 0.5) * 0.04), { w: 1.25, slant: 0, jitter: 0.1, shadow: 0.35 });
      }
      e.run(S.curve(S.pts(-7.4, -5.6, -3.6, -2.4, 0, -1.6, 3.6, -2.4, 7.4, -5.6)), 0x5b5372, { w: 0.9, len: 1.6, gap: 1.5, shadow: 0.2 });
      e.run(S.curve(S.pts(-11, 0.4, -5.6, 5, 0, 6.2, 5.6, 5, 11, 0.4)), 0x5b5372, { w: 0.9, len: 1.6, gap: 1.5, shadow: 0.2 });
      e.button(0.3, -12, 3.5, 0xb4aec4, 2, 0.5, C.ink);
    },
    'limpet/under': (e) => {
      e.fabric(S.ellipse(0, 0, 12.6, 10.6), { color: 0x5b5372, weave: Weave.Felt, puff: 4, lift: 1, shadow: 0.8 });
      e.fabric(frill(0, 0.4, 10.2, 8.4, 10, 1.6), { color: 0x9d83a2, weave: Weave.Velvet, puff: 5, lift: 1, shadow: 0.5 });
      e.satin(S.ellipse(0, 2, 5.6, 4.6), C.night, 0.2, { w: 1.3, shadow: 0.3 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + 0.2;
        e.line(Math.cos(a) * 5.8, 2 + Math.sin(a) * 4.8, Math.cos(a) * 3, 2 + Math.sin(a) * 2.4, C.chalk, { w: 1.5 });
      }
      eye(e, -4.6, -5.2, 1.7);
      eye(e, 4.4, -5.4, 2.2);
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, c = (e.n['clock'] ?? 0) * 7.5 + e.id, ph = t * 11 + e.id * 2;
    if (a === 'leap') {
      // In the air, and all of it teeth.
      const u = clamp01(k / 0.12), z = Math.sin(u * Math.PI) * 26;
      g.part('limpet/shell', -7, -9 - z, -0.95, 0.96, 1.06);
      g.part('limpet/under', 3, -5 - z, 0.12, 1.12, 1.02);
      return;
    }
    if (a === 'rear' || a === 'nip') {
      // Tips back on its hem, holds it, then it is all mouth.
      const up = a === 'rear' ? spring(k * 3.4) : 1, bite = a === 'nip' ? Math.exp(-k * 13) : 0, shiver = a === 'rear' ? wag(t, 46, 0.03) * clamp01(k * 2) : 0;
      const x = -3 * up + bite * 11, y = -4 * up + bite * 4;
      g.part('limpet/foot', -2, 5, 0, 1, 1);
      g.part('limpet/shell', x - 4 * up, y - 1, -1.05 * up + bite * 0.9 + shiver, 1, 1);
      g.part('limpet/under', x + 3.5 * up, y - 0.5, -0.12 * up + shiver, Math.max(0.05, up) * (0.94 + bite * 0.34), Math.max(0.05, up) * (0.94 + bite * 0.2));
      return;
    }
    if (a === 'shut' || (wet(e, w) && !e.strung)) {
      const s = a === 'shut' ? Math.exp(-k * 10) : 0;
      g.part('limpet/shell', wag(t + e.id, 30, wet(e, w) ? 0.7 : 0), 2.4, 0, 1.06 + s * 0.12, 0.88 - s * 0.14);
      return;
    }
    const climb = a === 'climb', h = climb ? Math.max(0, Math.sin(ph)) : a === 'creep' ? Math.max(0, Math.sin(c)) : 0;
    const hop = a === 'queue' ? Math.abs(Math.sin(t * 8 + e.id * 1.7)) * 2.4 : 0, tilt = climb ? clamp(pitch(e), -0.7, 0.7) * 0.7 : 0;
    g.part('limpet/foot', 3 + h * 3.4, 5.4 - hop * 0.3, tilt * 0.5, 1 + h * 0.24, 1 - h * 0.16);
    if (a !== 'stuck' || Math.sin(t * 9 + e.id) > -0.2) g.part('limpet/eyes', 9.6 + h * 3.4, 4.6 - hop - h * 0.6, 0, 1, e.stun > 0 ? 0.5 : 1);
    g.part('limpet/shell', -h * 1.2, -0.6 - hop - h * 1.4, tilt + h * 0.09 + wag(t + e.id, 2.3, 0.03), 1 - h * 0.05, 1 + h * 0.07);
  },
};

// ------------------------------------------------------------------ sprat

/** Seen from above, nose to +x, so that a shoal can be watched making up its mind. */
const SPRAT = S.blob(S.pts(-14.6, -0.9, -8, -2.6, -1, -4.7, 6, -4.8, 12, -2.8, 15.6, 0, 12, 2.8, 6, 4.8, -1, 4.7, -8, 2.6, -14.6, 0.9), 5);
const sprat = (light: Rgb, mid: Rgb): Recipe => (e) => {
  e.fabric(SPRAT, { color: 0x4a4766, weave: Weave.Felt, puff: 6, lift: 1.05, shadow: 0.85 });
  // Sequins, tail first, each row lapped over the last like slates.
  const rows = [[-11.4, 0.7, 1], [-8.8, 1.5, 2], [-6.2, 2.4, 2], [-3.6, 3.1, 3], [-1, 3.6, 3], [1.6, 3.8, 3], [4.2, 3.7, 3]] as const;
  rows.forEach(([x, half, n], i) => {
    for (let j = 0; j < n; j++) {
      const v = n === 1 ? 0 : (j / (n - 1)) * 2 - 1;
      e.sequin(x - Math.abs(v) * 0.8, v * half, n === 1 ? 1.5 : 1.8, mix(light, mid, Math.abs(v) * 0.75 + (hash2(i, j + 3) - 0.5) * 0.3));
    }
  });
  e.fabric(S.blob(S.pts(6.2, -4.4, 11.6, -3, 15.8, 0, 11.6, 3, 6.2, 4.4, 7.8, 0), 4), { color: 0x8c8aa8, weave: Weave.Silk, puff: 3.4, lift: 1.1, gloss: 0.9, shadow: 0.4 });
  eye(e, 10.2, -3, 1.4);
  eye(e, 10.2, 3, 1.4);
};

const spratArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'sprat', colors: [0xdfe6ee, 0x9a98b8, 0x4a4766, 0xb9b2cc], shadow: 0.9,
  recipes: {
    'sprat/body': sprat(0xe9eef4, 0x9b9abc),
    // Turned over: not its best side.
    'sprat/belly': (e) => {
      e.fabric(SPRAT, { color: 0xcfc7c4, weave: Weave.Silk, puff: 7, lift: 1.05, gloss: 0.7, shadow: 0.85 });
      e.run(S.curve(S.pts(-10, 0, 0, 0.6, 6, 0)), 0x9a90a4, { w: 1, len: 1.8, gap: 1.4 });
      for (const y of [-2.5, 2.5]) {
        e.line(8.6, y - 1.2, 10.8, y + 1, C.ink, { w: 1 });
        e.line(10.8, y - 1.2, 8.6, y + 1, C.ink, { w: 1 });
      }
    },
    // One piece, forked, the way anyone would draw it.
    'sprat/tail': (e) => {
      const fork = S.blob(S.pts(1.6, 0, -2, -1.6, -6, -5.4, -10.4, -7.6, -8.2, -2.6, -6.8, 0, -8.2, 2.6, -10.4, 7.6, -6, 5.4, -2, 1.6), 3);
      e.fabric(fork, { color: 0x7d7796, weave: Weave.Silk, puff: 2, lift: 0.9, gloss: 0.6, shadow: 0.7 });
      for (let i = -3; i <= 3; i++) e.line(-0.4, i * 0.2, -6.6 - Math.abs(i) * 0.95, i * 1.95, i % 2 ? 0xd6d3e2 : 0xa9a4bf, { w: 1.05, shadow: 0.25 });
    },
    'sprat/fin': (e) => {
      e.satin(S.blob(S.pts(1.6, 0, -1, -4.2, -6, -7.6, -6.8, -4, -3.4, 0), 3), (_x, y) => mix(0xb9b2cc, 0x7d7796, clamp01(-y / 8)), 0.95, { w: 1.1, shadow: 0.5 });
    },
    'sprat/dash': (e) => {
      for (const [y, l] of [[-4.6, 13], [0, 19], [4.6, 13]] as const) e.run(S.pts(-l, y, 0, y), 0xdfe6ee, { w: 1.5, len: 5, gap: 3 });
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, id = e.id, pace = Math.hypot(e.vx, e.vy), limp = e.stun > 0 && !e.strung;
    g.flip = 1;
    // Lies on the cloth pointing where it is going, wherever that is.
    let ang = e.face, y = -4, sx = 1, sy = 1, glow = 0;
    const c0 = Math.cos(e.face), f = a === 'dart' ? 38 : a === 'held' ? 27 : 10 + pace * 0.09, beat = Math.sin(t * f + id * 1.9);
    let flick = beat * (a === 'dart' ? 0.5 : 0.62), yaw = -beat * 0.1;
    if (a === 'flash') {
      // Draws itself up, and all the sequins catch the light at once. It would be pretty if it were not about you.
      const u = spring(k * 3.6, 1.2);
      sx = 1 - 0.16 * u;
      sy = 1 + 0.22 * u;
      glow = 0.25 + 0.45 * Math.max(0, Math.sin(k * 26));
      flick = Math.sin(t * 44 + id) * 0.42;
    } else if (a === 'dart') {
      sx = 1.2;
      sy = 0.86;
      glow = 0.25;
    } else if (a === 'held') {
      // A fish on a line.
      const flop = Math.sin(t * 13 + id * 2.3);
      ang += flop * 0.5;
      y -= Math.abs(flop) * 5;
      yaw = 0;
      flick = -flop * 0.95;
    } else if (a === 'surf') {
      // In and out of the front of the wave, each a beat behind the next.
      const q = t * 10 + id * 1.3;
      y -= 8 + Math.max(0, Math.sin(q)) * 17;
      sx = sy = 1.24;
      glow = 0.16;
      ang += -Math.cos(q) * 0.55 * (Math.abs(c0) > 0.5 ? Math.sign(c0) : 0);
      flick = Math.sin(t * 34 + id) * 0.5;
    } else if (wet(e, w)) ang += wag(t + id, 15, 0.3);
    const c = Math.cos(ang), s = Math.sin(ang), at = (u: number, v: number): [number, number] => [c * u - s * v, y + s * u + c * v];
    if (a === 'dart' && k < 0.8) g.part('sprat/dash', ...at(-20, 0), ang, 1 + Math.min(0.5, k * 2), 1, { a: 0.6 });
    // Fins out to steer, flat to go.
    const splay = a === 'dart' ? 0.5 : a === 'flash' ? -0.45 : 0, row = beat * 0.22;
    g.part('sprat/tail', ...at(-13.4 * sx, 0), ang + yaw + flick, 1, limp ? 0.8 : 1, { glow });
    g.part('sprat/fin', ...at(5, -3.4 * sy), ang + splay + row, 1, 1, { glow });
    g.part('sprat/fin', ...at(5, 3.4 * sy), ang - splay + row, 1, -1, { glow });
    // No two quite the same silver.
    const dull = id % 2 ? 1 : 0.9;
    g.part(limp ? 'sprat/belly' : 'sprat/body', 0, y, ang + yaw, sx, sy, { glow, r: dull, g: dull, b: dull + (1 - dull) * 0.5 });
  },
};

// ------------------------------------------------------------------ starfish

const FIFTH = TAU / 5;
const starfishArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'starfish', colors: [0xb79f84, 0x7a6a72, C.bone, 0x574a5e],
  recipes: {
    // Two thicknesses of felt with a rib down each arm, and a French knot for every sucker it wishes it had.
    'starfish/body': (e) => {
      e.fabric(S.blob(S.star(0, 0, 18.6, 7.8, 5), 4), { color: 0x65566a, weave: Weave.Felt, puff: 6, lift: 0.9, shadow: 0.9 });
      const top = S.blob(S.star(0, -0.8, 16.8, 6.6, 5), 4);
      e.fabric(top, { color: 0xa9927c, weave: Weave.Felt, puff: 7, lift: 1.1, shadow: 0.3 });
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * FIFTH, c = Math.cos(a), n = Math.sin(a);
        e.satinPath(S.pts(c * 4, n * 4 - 0.8, c * 14, n * 14 - 0.8), (t) => 4.2 - t * 2.6, (_x, _y, r) => shade(0xc9b69a, (r - 0.5) * 0.08), { w: 1.2, shadow: 0.35 });
        for (const [r, o] of [[6.2, 3], [9.4, 2.5], [12.4, 1.9]] as const) for (const sd of [-1, 1]) e.knot(c * r - n * o * sd, n * r + c * o * sd - 0.8, 0.95, C.chalk, { shadow: 0.3 });
        e.line(c * 14.6 - n * 1.5, n * 14.6 + c * 1.5 - 0.8, c * 16.4, n * 16.4 - 0.8, 0x7d6a6c, { w: 1.1 });
      }
    },
    'starfish/eye': (e) => {
      e.fabric(S.ellipse(0, 0, 5.4, 5), { color: 0x8a7672, weave: Weave.Felt, puff: 3, lift: 1.1, shadow: 0.5 });
      eye(e, 0, 0.3, 2.5);
      e.satinPath(S.curve(S.pts(-4.4, -1.4, 0, -3.8, 4.4, -1.4)), 2.2, 0x7a676a, { w: 1.1, shadow: 0.4 });
    },
    // What a cross on top of it does for it.
    'starfish/gilt': (e) => {
      for (const [x0, y0, x1, y1] of [[-9, -9, 9, 9], [9, -9, -9, 9]] as const) e.satinPath(S.pts(x0, y0, x1, y1), 3.6, (_x, _y, r) => mix(0xe9b44c, 0xffe0a0, r * 0.7), { w: 1.4, gloss: 1, shadow: 0.7 });
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * FIFTH;
        e.knot(Math.cos(a) * 14, Math.sin(a) * 14 - 0.8, 1.7, 0xf3c766);
      }
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, id = e.id, held = e.strung > 0, on = held && (e.n['crossed'] ?? 0) > 0, flat = e.stun > 0 && !held;
    g.flip = 1;
    // One arm, and then the next arm: a wheel with five spokes and no rim.
    const r = (e.n['roll'] ?? 0) / FIFTH + id * 0.37, i = Math.floor(r), f = r - i, step = smoothstep(0.1, 0.95, f);
    let rot = (i + step) * FIFTH, y = -5, sx = 1, sy = 1;
    if (a === 'wheel') {
      y -= Math.sin(step * Math.PI) * 6.5;
      sy = 1 - 0.14 * Math.exp(-f * 9);
      sx = 1 + 0.12 * Math.exp(-f * 9);
    } else if (a === 'surf') {
      rot += t * 9;
      y -= 9 + Math.max(0, Math.sin(t * 8 + id)) * 13;
      sx = sy = 1.2;
    } else if (on) {
      // Never been so pleased with itself in its life.
      const k = spring(clamp01((w.t - (e.n['crossT'] ?? 0)) * 4), 2.6);
      sx = sy = 1 + 0.2 * k;
      // Stands up straight for it, all five corners squared off.
      rot = Math.round(rot / FIFTH) * FIFTH + Math.sin(t * 3) * 0.16;
      y -= 2 + Math.abs(Math.sin(t * 4.4)) * 2.4;
    } else if (held) rot += Math.sin(t * 15 + id) * 0.24;
    else sx = sy = 1 + wag(t + id, 2.1, 0.025);
    if (wet(e, w) && a !== 'surf') rot += t * 5;
    g.part('starfish/body', 0, y, rot, sx, sy, { glow: on ? 0.14 : 0 });
    if (on) g.part('starfish/gilt', 0, y, Math.sin(t * 3) * 0.16, sx, sy, { glow: 0.3 + 0.12 * Math.sin(t * 7) });
    // It keeps its head, whatever the rest of it is up to.
    else g.part('starfish/eye', 0, y - 0.8, a === 'surf' ? 0 : Math.sin(rot * 2.5) * 0.12, 1, flat ? 0.4 : Math.sin(t * 0.9 + id * 2) > 0.965 ? 0.2 : 1);
  },
};

// ------------------------------------------------------------------ oyster

/** One edge of a very old shell: it goes in and out as it pleases. */
const ragged = (rx: number, ry: number, a0: number, a1: number, n: number, seed: number, amp = 1.7): number[] => {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n), k = 1 + ((hash1(seed + i * 3) - 0.5) * amp + (i % 2 ? 0.7 : -0.7)) / rx;
    out.push(Math.cos(a) * rx * k, Math.sin(a) * ry * k);
  }
  return out;
};
const nacre = (x: number, y: number, r: number): Rgb => mix(mix(0xe6e2ea, 0xaebfd0, clamp01(0.5 + Math.sin(x * 0.32 + y * 0.5) * 0.5)), 0xc9b4cc, r * 0.45);

const oysterArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'oyster', colors: [0x7d7a90, 0xc9c6d2, 0x4d4964, 0xe6e2ea],
  recipes: {
    // The half it sits in: three ruffles, each a size smaller, and a rim of something much better than it deserves.
    'oyster/lower': (e) => {
      e.fabric(S.blob([...ragged(23, 13, Math.PI, 0, 14, 5)], 2), { color: 0x4d4964, weave: Weave.Felt, puff: 6, lift: 1, shadow: 0.9 });
      e.fabric(S.blob([...ragged(21, 10.4, Math.PI, 0, 14, 31)], 2), { color: 0x726e86, weave: Weave.Felt, puff: 5, lift: 1, shadow: 0.5 });
      e.fabric(S.blob([...ragged(18.6, 7, Math.PI, 0, 12, 77)], 2), { color: 0x9a96a8, weave: Weave.Felt, puff: 4, lift: 1, shadow: 0.45 });
      e.satin(S.ellipse(0, 0, 20, 6.4), nacre, 0.06, { w: 1.5, gloss: 1, shadow: 0.5 });
    },
    'oyster/flesh': (e) => {
      e.fabric(S.blob(S.pts(-13, 0, -9, -4.6, 0, -6, 10, -4.4, 15, 0, 9, 3.4, -2, 4.2, -10, 3), 5), { color: 0x9d83a2, weave: Weave.Velvet, puff: 6, lift: 1.05, shadow: 0.5 });
      e.run(S.curve(S.pts(-9, 1.4, 0, 2.6, 9, 1.4)), 0xc9b4cc, { w: 1, len: 2, gap: 1.6, shadow: 0.2 });
      eye(e, 1.4, -3.4, 2);
      eye(e, 8.2, -3.2, 2.5);
    },
    // The lid, hinged at the pivot and lying along +x.
    'oyster/upper': (e) => {
      const up = (p: number[]): number[] => p.map((v, i) => (i % 2 ? v : v + 21));
      e.fabric(S.blob(up([...ragged(23.6, 17, Math.PI, TAU, 15, 11), 20, 3, 0, 4.6, -20, 3]), 2), { color: 0x4d4964, weave: Weave.Felt, puff: 8, lift: 1.05, shadow: 0.9 });
      e.fabric(S.blob(up([...ragged(20.6, 14, Math.PI, TAU, 14, 47), 16, 1, 0, 2, -16, 1]), 2), { color: 0x7d7a90, weave: Weave.Felt, puff: 7, lift: 1.05, shadow: 0.5 });
      e.fabric(S.blob(up([...ragged(15.4, 10.4, Math.PI, TAU, 12, 83, 1.4), 12, -0.6, 0, 0, -12, -0.6]), 2), { color: 0xa8a4b6, weave: Weave.Felt, puff: 6, lift: 1.05, shadow: 0.45 });
      e.fabric(S.ellipse(19, -5, 7, 3.6), { color: 0xc9c6d2, weave: Weave.Felt, puff: 3, lift: 1.05, shadow: 0.4 });
      for (const [x, y] of [[8, -4], [31, -5.4], [25, -11.4], [13, -10.6]] as const) e.knot(x, y, 1.3, 0xd9d4de, { shadow: 0.5 });
    },
    'oyster/lining': (e) => void e.satin(S.blob(S.pts(1, 0, 6, -8.6, 19, -13, 32, -9, 39, 0, 20, 3.4), 5), nacre, 0.3, { w: 1.5, gloss: 1, shadow: 0.2 }),
  },
  rig: (g, e, t) => {
    const a = e.anim, k = e.animT, id = e.id, held = a === 'held';
    // How far the lid is up: 0 shut, 1 as far as it goes.
    let open = 0, y = 0, sq = 0, back = 0;
    if (a === 'open') open = spring(k * 2.3, 1.1) * 0.82 + wag(t, 44, 0.025) * clamp01(k * 2);
    else if (a === 'spit') {
      const kick = Math.exp(-k * 16);
      open = 0.8 + kick * 0.24;
      back = kick * 4.5;
      sq = kick * 0.09;
    } else if (a === 'gape') open = 0.7 + 0.13 * Math.sin(k * 7.5);
    else if (held) open = 0.42 + 0.34 * Math.sin(t * 16 + id);
    else if (a === 'crouch') sq = 0.17 * clamp01(k * 9);
    else if (a === 'hop') {
      const u = clamp01(k / 0.24);
      y = -Math.sin(u * Math.PI) * 13;
      open = Math.max(0, Math.sin(u * Math.PI * 2)) * 0.26;
      sq = -0.1;
    } else {
      // Shut, and holding its breath.
      sq = 0.14 * Math.exp(-k * 9) + wag(t + id, 2.4, 0.012);
    }
    if (e.stun > 0 && !held) open = Math.max(open, 0.16);
    const by = 1 + y, sx = 1 + sq, sy = 1 - sq, rock = held ? wag(t + id, 14, 0.12) : -back * 0.012;
    g.part('oyster/lower', -back, by, rock, sx, sy);
    const lid = -open * 1.12, hx = -21 * sx - back, hy = by - 0.5;
    if (open > 0.05) {
      g.part('oyster/lining', hx, hy, lid + rock, sx, sy * clamp01(open * 1.6));
      g.part('oyster/flesh', -back * 1.5 + 1, by - 1 - open * 2.4 + (a === 'gape' ? Math.sin(k * 7.5) * 0.9 : 0), rock, 1, clamp01(open * 2.4) * (e.stun > 0 && !held ? 0.6 : 1));
    }
    // Shut is shut: rim over rim, and not a glimmer of what is inside.
    g.part('oyster/upper', hx, hy - 1.4 + (1 - clamp01(open * 5)) * 5.4, lid + rock, sx, sy * (1 - open * 0.12));
  },
};

// ------------------------------------------------------------------ gull

const gullArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'gull', colors: [0xded9d4, 0x878fa6, 0x2f2a42, C.brass], shadow: 1.1,
  recipes: {
    'gull/body': (e) => {
      for (const [y, l, r] of [[-3, 13, 0.16], [1.6, 12, -0.12], [-0.6, 15, 0.02]] as const) e.satin(S.leaf(-11, y, l, 6, Math.PI + r, 0.6), 0xc9c4c6, 0.4, { w: 1.5 });
      e.fabric(S.blob(S.pts(-16, -1.5, -8, -8.8, 3, -10, 12, -6.6, 15, 1, 10, 8.8, -1, 10.6, -11, 6.4), 6), { color: 0xded9d4, weave: Weave.Felt, puff: 9, lift: 1, shadow: 0.75 });
      for (const [x, y] of [[7, 4], [2, 7], [11, 0], [-3, 6.5], [6, -0.5]] as const) {
        e.line(x - 1.7, y - 1.5, x, y, 0xa8a3b0, { w: 1, shadow: 0.2 });
        e.line(x, y, x + 1.7, y - 1.5, 0xa8a3b0, { w: 1, shadow: 0.2 });
      }
    },
    'gull/fold': (e) => {
      e.satin(S.pts(-12, 1.4, -23, 1.6, -29, 5.2, -14, 5.8), 0x2f2a42, 0.12, { w: 1.4 });
      e.fabric(S.blob(S.pts(-20, 3, -12, -4.6, 0, -8, 9, -4.6, 8, 2.4, -2, 6, -12, 5.6), 5), { color: 0x6b7189, weave: Weave.Felt, puff: 5, lift: 1, shadow: 0.75 });
      e.satinPath(S.curve(S.pts(-17, 4.6, -8, 5.4, 2, 4.4, 8, 1.2)), 2, C.chalk, { w: 1.2 });
      for (const [x, y] of [[-8, -3], [-1, -4.4], [-4, 1.2]] as const) e.stem(S.curve(S.pts(x + 5, y, x, y + 1.6, x - 6, y + 2.2)), 0x4a4f68, { w: 1 });
      e.knot(-24, 3.6, 1, C.chalk);
    },
    // Spread wing, root at the pivot, reaching up the page.
    'gull/span': (e) => {
      e.satin(S.pts(-8, -26, -14.5, -40, -20, -47, -9.5, -40, -1.5, -28), 0x2f2a42, -1, { w: 1.6 });
      e.fabric(S.blob(S.pts(-6, 2, -8, -13, -12, -28, -13.5, -35, -5, -33, 4, -21, 7, -8, 6, 2), 5), { color: 0x6b7189, weave: Weave.Felt, puff: 5, lift: 0.95, shadow: 0.6 });
      e.satinPath(S.curve(S.pts(-7, 0, -9, -14, -13.4, -30)), 2.6, C.chalk, { w: 1.4 });
      for (let i = 0; i < 4; i++) e.stem(S.curve(S.pts(1 + i * 0.6, -3 - i * 6, -2.6, -6 - i * 6.6, -7.4 - i * 1.4, -7 - i * 7)), 0x4a4f68, { w: 1.1 });
      e.knot(-14.6, -39, 1.3, C.chalk);
      e.knot(-11, -34.5, 1.1, C.chalk);
    },
    'gull/head': (e) => {
      e.fabric(S.blob(S.pts(6, -3.2, 13, -3.8, 18.8, -1.4, 19.8, 3.6, 17, 2, 12, 1.8, 6, 1.6), 4), { color: C.brass, weave: Weave.Silk, puff: 2.6, lift: 1.1, gloss: 0.9, shadow: 0.6 });
      e.knot(15, 0.2, 1.1, 0x6d3f63, { shadow: 0.1 });
      e.fabric(S.blob(S.pts(-7.4, 1, -6, -6.4, 1, -8.4, 7, -5.4, 8.6, 0.4, 5, 5.8, -2, 6.8), 6), { color: 0xe6e1dc, weave: Weave.Felt, puff: 7, lift: 1, shadow: 0.6 });
      e.satin(S.ellipse(3, -1.8, 3.5, 3.4), C.night, 0.3, { w: 1.1, shadow: 0.2 });
      e.bead(3.1, -1.7, 2.5, FRAY.eye, { shadow: 0.1 });
      e.knot(3.9, -1.5, 0.95, C.night, { shadow: 0 });
      // The brow does all the work.
      e.line(-1.6, -6.4, 6.8, -3, 0x3a3550, { w: 2.1 });
    },
    'gull/lid': (e) => void e.satin(S.pts(-0.8, -5.8, 6.8, -4.2, 6.8, -1.6, -0.6, -1.8), 0xc9c4c6, 0.1, { w: 1.2, shadow: 0.3 }),
    'gull/jaw': (e) => void e.fabric(S.blob(S.pts(-1, -0.6, 7, 0, 11.4, 1.4, 8, 3, 0, 2.6), 4), { color: 0x8c7544, weave: Weave.Silk, puff: 2, lift: 1.1, gloss: 0.8, shadow: 0.5 }),
    'gull/neck': (e) => void e.fabric(S.blob(S.pts(-3, -5.4, 5, -4.8, 13, -4.6, 15, 0, 13, 4.6, 5, 5, -3, 5.6), 5), { color: 0xded9d4, weave: Weave.Felt, puff: 5, lift: 1, shadow: 0.6 }),
    'gull/leg': (e) => {
      e.satinPath(S.pts(0, -2, 0.4, 11), 2.3, 0x9c8294, { w: 1.1 });
      e.satin(S.pts(-1.6, 10, 7.4, 12.2, 3.4, 13.8, -1.8, 13.4), 0x9c8294, 0.2, { w: 1.1 });
    },
  },
  rig: (g, e, t) => {
    const a = e.anim, k = e.animT, alt = clamp01(e.n['alt'] ?? 1), H = alt * 34 - (1 - alt) * 10, id = e.id * 1.7, lean = pitch(e);
    const spans = (x: number, y: number, r: number, up: number, down: number, sx = 1): void => {
      g.part('gull/span', x, y, r, sx, up);
      g.part('gull/span', x, y, -r, sx, -down);
    };
    const legs = (x: number, y: number, r1: number, r2: number): void => {
      g.part('gull/leg', x - 2, y, r1);
      g.part('gull/leg', x + 3, y, r2);
    };
    if (a === 'run') {
      // Neck out, legs a blur, both wings for balance. The whole of the seaside in one posture.
      const s = t * 34, b = Math.abs(Math.sin(s)) * 3, y = -18 - H - b;
      legs(-1, y + 8.6, Math.sin(s) * 1.2, -Math.sin(s) * 1.2);
      g.part('gull/span', -5, y - 4, -1.25 + Math.sin(t * 24) * 0.32, 0.7, 0.62);
      g.part('gull/body', 0, y, 0.1 + Math.sin(s) * 0.05, 1.06, 0.95);
      g.part('gull/neck', 9, y - 4, -0.12, 1.15, 0.86);
      g.part('gull/span', -7, y - 1, -1.75 - Math.sin(t * 24) * 0.32, 0.78, 0.68);
      g.part('gull/jaw', 29, y - 2.4 + Math.sin(s) * 0.8, 0.5);
      g.part('gull/head', 24, y - 5 + Math.sin(s) * 0.8, -0.06);
      return;
    }
    if (a === 'gulp' || a === 'smug') {
      const u = a === 'gulp' ? spring(k * 4) : 0, sm = a === 'smug' ? 1 : 0, lump = a === 'gulp' ? (k * 2.4) % 1 : 0;
      const y = -18 - H + wag(t, 5, sm * 0.6);
      legs(0, y + 8.6, 0, 0);
      g.part('gull/body', 0, y, -0.18 * u - 0.1 * sm, 1 + sm * 0.1 + wag(t, 5, sm * 0.015), 1 + sm * 0.08);
      g.part('gull/fold', -2, y - 1, -0.18 * u - 0.08 * sm);
      g.part('gull/neck', 9, y - 6, -1.35 * u - 0.55 * sm, 0.9 + 0.35 * u, 1 + 0.35 * Math.sin(lump * Math.PI) * u);
      const hx = 13 + 1 * u, hy = y - 13 - 9 * u;
      if (u > 0) g.part('gull/jaw', hx + 1, hy - 2, -1.35 * u + 0.45 * (1 - lump));
      g.part('gull/head', hx, hy, -1.3 * u - 0.16 * sm);
      if (sm) g.part('gull/lid', hx, hy, -0.16);
      return;
    }
    if (a === 'strut' || a === 'peck' || a === 'miss') {
      const st = (e.n['clock'] ?? 0) * 5.5, pk = a === 'peck' ? 0.5 + 0.5 * Math.sin(k * 30) : 0, ms = a === 'miss' ? spring(k * 3) : 0;
      const y = -18 - H + ms * 9, nod = a === 'strut' ? ((st * 0.64) % 2 < 1 ? (st * 0.64) % 1 : 1 - ((st * 0.64) % 1)) * 4 : 0;
      legs(0, y + 8.6, a === 'miss' ? -1.35 * ms : Math.sin(st) * 0.55, a === 'miss' ? -1.1 * ms : -Math.sin(st) * 0.55);
      if (H > 6) spans(-1, y - 3, 0.05, 0.6 + Math.sin(t * 20) * 0.3, 0.55 + Math.sin(t * 20) * 0.3);
      g.part('gull/body', 0, y, pk * 0.5 - ms * 0.75);
      if (H <= 6) g.part('gull/fold', -2, y - 1, pk * 0.5 - ms * 0.75);
      const hx = 13 + nod + pk * 4 - ms * 5, hy = y - 12 + pk * 14 - ms * 3;
      g.part('gull/neck', 9, y - 6, -0.9 + pk * 1.5 - ms * 0.4, 0.62, 0.95);
      g.part('gull/head', hx, hy, pk * 1.1 + ms * (0.3 + Math.sin(t * 7) * 0.25));
      return;
    }
    // In the air.
    const hover = a === 'eye' || (a === 'drop' && k < 0.28), dive = a === 'swoop', flap = a === 'flap';
    const y = -15 - H + wag(t + id, 2.4, dive ? 0 : 3);
    if (dive) {
      g.rot += lean * g.flip;
      spans(-3, y, -0.95, 0.72, 0.66, 0.9);
      g.part('gull/body', 0, y, 0, 1.12, 0.88);
      g.part('gull/neck', 9, y - 1, 0, 0.9, 0.86);
      g.part('gull/jaw', 25, y - 0.4, 0.4);
      g.part('gull/head', 20, y - 3, 0);
      return;
    }
    const f = hover ? Math.sin(t * 21 + id) : flap ? Math.sin(t * 30 + id) : 0.35 + 0.25 * Math.sin(t * 5 + id) * smoothstep(-0.2, 0.6, Math.sin(t * 0.9 + id));
    const tilt = hover ? -0.42 : flap ? Math.sin(t * 17) * 0.4 : lean * 0.35 + 0.02;
    if (hover || flap) legs(-1, y + 7, 0.5 + Math.sin(t * 9) * 0.25, 0.25 + Math.sin(t * 9 + 1) * 0.25);
    spans(-1, y - 2, hover ? 0.12 : -0.12, hover || flap ? 0.62 + f * 0.36 : 0.72 + f * 0.22, hover || flap ? 0.56 + f * 0.34 : 0.62 + f * 0.24);
    g.part('gull/body', 0, y, tilt);
    if (hover) {
      // Neck down, one eye on it.
      g.part('gull/neck', 9, y - 7, 0.15, 0.72, 0.9);
      if (Math.sin(t * 14) > 0) g.part('gull/jaw', 24, y - 2, 1.05);
      g.part('gull/head', 18, y - 5, 0.62);
    } else {
      g.part('gull/neck', 9, y - 4 + tilt * 8, tilt - 0.2, 0.62, 0.9);
      if (flap) g.part('gull/jaw', 20 + tilt * 3, y - 5 + tilt * 14, tilt + 0.5);
      g.part('gull/head', 16, y - 7 + tilt * 14, tilt * 0.8);
    }
  },
};

// ------------------------------------------------------------------ angler

const anglerArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'angler', colors: [C.slate, C.deep, C.bone, C.pewter],
  recipes: {
    'angler/line': (e) => {
      for (let x = 0; x < CORD; x += 2.4) e.line(x - 0.6, 0.25, x + 2.8, -0.25, x % 4.8 < 2.4 ? 0xe2e6ea : 0xaeb6c4, { w: 1.5, shadow: 0.7, gloss: 0.6 });
    },
    'angler/hook': (e) => {
      e.satinPath(S.curve(S.pts(-9, -1, 0, -1, 6, 0.5, 7.6, 5, 4, 8.4, -0.6, 7)), (t) => 2.4 - t * 0.9, (_x, y) => mix(0xe3e9f0, 0x8790a4, clamp01(y / 9)), { w: 1.1, gloss: 1, shadow: 0.8 });
      e.line(-0.6, 7, 1.6, 4, 0xc7cfdb, { w: 1.3 });
      e.bead(-9.4, -1, 2, 0xc7cfdb);
      e.satin(S.leaf(-3, -1, 9, 4, 2.5), C.mauve, 1.1, { w: 1 });
      e.satin(S.leaf(-3, -1, 8, 3.4, 3.3), C.bone, 1.1, { w: 1 });
    },
    'angler/float': (e) => {
      e.satin(S.ellipse(0, 0, 5, 5), (_x, y) => (y < -0.4 ? C.bone : C.violet), 0, { w: 1.4, gloss: 0.8, shadow: 0.8 });
      e.line(0, -5, 0, -9, C.bone, { w: 1.3 });
    },
    'angler/boot': (e) => {
      e.fabric(S.blob(S.pts(-4.4, -9, 3.6, -9, 3.8, -1, 8.4, 1.2, 8, 4.8, -4.6, 4.8), 4), { color: C.ink, weave: Weave.Leather, puff: 4, lift: 1, gloss: 0.6 });
      e.satinPath(S.pts(-4.6, -8, 3.8, -8), 2.8, 0x6a6480, { w: 1.2 });
    },
    'angler/coat': (e) => {
      const c = S.blob(S.pts(-8, -21, 8, -21, 14, -8, 17.6, 11, 9, 14.4, 0, 12.6, -9, 14.4, -17.6, 11, -14, -8), 6);
      e.fabric(c, { color: C.slate, weave: Weave.Silk, puff: 11, lift: 1.05, gloss: 0.75, shadow: 0.8, pitch: 2.4 });
      e.run(S.curve(S.pts(-15.6, 7.6, -8, 10.8, 0, 9.2, 8, 10.8, 15.6, 7.6)), 0xbdb5c8, { w: 1.2, len: 2.8, gap: 1.9 });
      e.back(S.curve(S.pts(2.4, -19, 3.4, -4, 2, 11)), C.deep, { w: 1.6 });
      for (const y of [-11, -3, 5]) {
        e.satinPath(S.pts(-2.4, y, 7, y + 0.6), 1.5, C.bone, { w: 0.9 });
        e.knot(-1.8, y, 1.7, C.bone);
      }
      e.fabric(S.pts(-13.4, 0, -5.6, -0.6, -5.2, 6.4, -14, 7), { color: shade(C.slate, 0.05), weave: Weave.Silk, puff: 2.4, gloss: 0.6 });
      e.back(S.pts(-13.6, 0.4, -5.6, -0.2), 0xbdb5c8, { w: 1 });
    },
    'angler/face': (e) => {
      e.satin(S.blob(S.pts(-12, -4, 0, -9, 12, -4, 10.6, 6, 0, 9, -10.6, 6)), C.night, 0, { w: 1.8, gloss: 0.1 });
      e.bead(-4, -1.6, 2.6, FRAY.eye);
      e.bead(5.8, -1.8, 3, FRAY.eye);
      // A moustache you could lose a hook in.
      const m = (sd: number, x: number, r: number): S.Shape => S.xf(S.blob(S.pts(0, -2.6, 7, -3.4, 13, 1.4, 15, 8.4, 9, 7, 3, 4.4), 4), { x, y: 5, sx: sd, rot: r });
      for (const [sd, x, r] of [[-1, 1.4, 0.06], [1, 1.4, -0.06]] as const) e.paint(m(sd, x, r), (_x, y, q) => mix(0xe4dccf, 0x9b93a4, clamp01((y - 3) / 12) + (q - 0.5) * 0.4), (px, y) => Math.atan2(y + 4, px - 1.4) * 0.75 + (sd < 0 ? 0.75 : 0.1), { w: 1.7, len: 7, spacing: 1.4 });
      e.fabric(S.ellipse(1.6, 3.4, 3.4, 2.9), { color: C.mauve, weave: Weave.Felt, puff: 3, lift: 1.1, shadow: 0.6 });
    },
    'angler/hat': (e) => {
      // Sou'wester: long at the back, and it has opinions.
      e.fabric(S.blob(S.pts(-22, 6.6, -14, -2.4, 0, -5, 12, -2.6, 17.6, 2.6, 8, 4.4, -2, 3, -12, 6), 5), { color: 0x453f59, weave: Weave.Silk, puff: 5, lift: 1.05, gloss: 0.75, shadow: 0.9, pitch: 2.4 });
      const crown = S.blob(S.pts(-12, -1, -10.6, -11, -3, -16.4, 5, -15, 10.6, -8, 11, -1, 0, 2.4), 5);
      e.fabric(crown, { color: C.slate, weave: Weave.Silk, puff: 10, lift: 1.05, gloss: 0.75, shadow: 0.6, pitch: 2.4 });
      for (const x of [-5.6, 0.4, 6]) e.back(S.curve(S.pts(-1, -16, x * 0.75, -9, x, 0.4)), 0x37324a, { w: 1.1 });
      e.run(S.curve(S.pts(-19, 4.4, -10, 1, 0, 0, 10, 0, 15.4, 2)), 0xbdb5c8, { w: 1.1, len: 2.4, gap: 1.8 });
      e.satin(S.leaf(6, -5, 10, 4, -0.7), C.mauve, 0.6, { w: 1.1 });
      e.satin(S.leaf(6, -5, 8.4, 3.2, -1.3), C.bone, 0.2, { w: 1.1 });
      e.bead(6, -4.6, 1.7, C.pewter);
    },
    // Points along +x from the shoulder; a mitten at the end.
    'angler/arm': (e) => {
      e.fabric(S.blob(S.pts(-3, -4.6, 8, -4.4, 15, -4, 15.4, 4, 8, 4.4, -3, 4.6), 5), { color: 0x504a66, weave: Weave.Silk, puff: 4.6, lift: 1, gloss: 0.75, pitch: 2.4 });
      e.fabric(S.blob(S.pts(14, -4.4, 20, -4.6, 22.6, 0, 20, 4.4, 14, 4), 5), { color: C.bone, weave: Weave.Knit, puff: 4, lift: 1, pitch: 1.1 });
    },
    'angler/rod': (e) => {
      e.satinPath(S.pts(-10, 0, 8, 0), 4.6, (x) => (((x + 20) / 3) | 0) % 2 ? 0xa39378 : 0x86775f, { w: 1.4 });
      e.satinPath(S.pts(7, 0, 32, 0), (t) => 3.1 - t * 0.6, (x, _y, r) => mix(0xc3cad6, 0x7e879b, 0.5 + 0.5 * Math.sin(x * 1.1) + (r - 0.5) * 0.2), { w: 1.2, gloss: 1 });
      e.button(3, 4.6, 4.2, 0x3a3550, 2, 0.4, 0x9f97ad);
    },
    'angler/tip': (e) => {
      e.satinPath(S.pts(-1, 0, 26, 0), (t) => 2.5 - t * 1.1, (x, _y, r) => mix(0xc3cad6, 0x7e879b, 0.5 + 0.5 * Math.sin(x * 1.1) + (r - 0.5) * 0.2), { w: 1.1, gloss: 1 });
      e.bead(26.4, 0, 1.9, 0xc7cfdb);
    },
    // Every fisherman has something short and heavy for afterwards. This one was a darning mushroom.
    'angler/priest': (e) => {
      e.satinPath(S.pts(0, 0, 14, 0), (t) => 4.4 - t * 0.6, (_x, y, r) => shade(mix(0x9a8468, 0x6b5a48, clamp01((y + 2) / 4)), (r - 0.5) * 0.06), { w: 1.3 });
      e.fabric(S.blob(S.pts(12, -9.6, 19, -8, 22.6, 0, 19, 8, 12, 9.6, 13.4, 0), 5), { color: 0x97826a, weave: Weave.Corduroy, puff: 6, lift: 1.05, pitch: 0.9, angle: 0.1 });
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, n = e.n, id = e.id;
    const walk = a === 'walk' ? 1 : 0, st = Math.sin(t * 7.5 + id), lean0 = Math.sin(e.face);
    // What he is doing with the rod: angle of the butt, extra bend at the tip.
    let rod = -0.95 + wag(t + id, 1.7, 0.03), bend = 0.1, body = 0, y = 0, armB = 0.9, club = 0;
    const reel = a === 'reel' || a === 'gaff';
    if (a === 'cast') {
      const u = spring(k * 2.6, 1);
      rod = lerp(-0.95, -2.75, u) + wag(t, 40, 0.012) * clamp01(k * 2);
      bend = -0.45 * u;
      body = -0.2 * u;
    } else if (a === 'throw') {
      const u = clamp01(k * 9);
      rod = lerp(-2.75, 0.12, u);
      bend = 0.7 * Math.exp(-k * 7) + 0.05;
      body = 0.24 * u;
    } else if (a === 'wait') {
      rod = -0.12 + wag(t, 2.2, 0.03) - 0.14 * Math.max(0, Math.sin(t * 13)) * smoothstep(0.7, 1, Math.sin(t * 2.3 + id));
      bend = 0.16;
      body = 0.05;
    } else if (reel) {
      // Leans right back on it. The more there is on the end, the further.
      const heavy = n['got'] ? 1 : 0.35, u = spring(k * 5, 1);
      rod = -0.95 * u + wag(t, 21, 0.05 * heavy);
      bend = 0.95 * heavy;
      body = -0.3 * heavy * u;
      y = wag(t, 21, 0.8 * heavy);
      club = n['got'] === -1 ? spring((n['pull'] ?? 0) * 2.4, 1) : 0;
    } else if (a === 'bonk') {
      club = 1 - clamp01(k * 14) * 0.98 + smoothstep(0.3, 0.6, k) * 0.2;
      body = 0.3 * Math.exp(-k * 4);
      rod = -1.3;
    } else if (a === 'huh') {
      rod = -0.5;
      body = 0.16 * spring(k * 4);
    } else if (a === 'held') {
      rod = -0.6 + Math.sin(t * 19 + id) * 0.4;
      bend = 0.5 * Math.sin(t * 23);
      body = Math.sin(t * 13 + id) * 0.16;
      y = -Math.abs(Math.sin(t * 13)) * 3;
    }
    if (wet(e, w)) body += wag(t, 18, 0.05);
    const by = -9 + y - Math.abs(st) * 2 * walk;
    g.part('angler/boot', -6, 9 - Math.max(0, st) * 4 * walk, body * 0.3);
    g.part('angler/boot', 6, 9 - Math.max(0, -st) * 4 * walk, body * 0.3);
    // Hands low on the grip; the far arm behind the coat.
    const hx = 13 + body * 12, hy = by - 9;
    if (club > 0.01 || a === 'bonk') {
      const ca = lerp(0.5, -2.2, club), sx = -6 + body * 14;
      g.part('angler/priest', sx + Math.cos(ca) * 19, by - 14 + Math.sin(ca) * 19, ca + 0.25);
      g.part('angler/arm', sx, by - 14, ca);
    } else g.part('angler/arm', -4 + body * 8, by - 12, armB - body);
    g.part('angler/coat', 0, by, body + st * 0.04 * walk, 1 + wag(t + id, 2.4, 0.012), 1 - wag(t + id, 2.4, 0.012));
    const c = Math.cos(rod), s = Math.sin(rod), tx = hx + c * 31, ty = hy + s * 31, ex = tx + Math.cos(rod + bend) * 26, ey = ty + Math.sin(rod + bend) * 26;
    const behind = rod < -1.6;
    const drawRod = (): void => {
      g.part('angler/tip', tx, ty, rod + bend);
      g.part('angler/rod', hx, hy, rod);
    };
    if (behind) drawRod();
    const fx = 2 + Math.cos(e.face) * 0 + body * 26, fy = by - 25 + Math.abs(body) * 3;
    g.part('angler/face', fx, fy, body * 0.6 + lean0 * 0.05);
    g.part('angler/hat', fx - 0.6, fy - 10, body * 0.7 + lean0 * 0.08 + (wet(e, w) ? wag(t, 26, 0.05) : 0) + (a === 'huh' ? 0.12 : 0));
    if (!behind) drawRod();
    g.part('angler/arm', 6 + body * 14, by - 13, Math.atan2(hy - (by - 13), hx - 6 - body * 14) + 0.1, 0.62, 0.9);
    // The line itself: from the tip of the rod to wherever the hook is.
    const out = n['out'] ?? 0;
    if (out > 0 && !e.yank && e.stun <= 0) {
      const wx = g.x + ex * g.flip * g.s, wy = g.y + ey * g.s, on = n['got'] !== 0;
      const hookX = n['tow'] ? n['tx']! : n['hx']!, hookY = (n['tow'] ? n['ty']! : n['hy']!) - (on ? 8 : 2);
      inWorld(g, (X, Y) => {
        lay(g, 'angler/line', X(wx), Y(wy), X(hookX), Y(hookY), out === 2 ? 16 : out === 1 ? -6 : 2, out === 3 && on ? 2.2 : 0.6, t);
        const ang = Math.atan2(hookY - wy, hookX - wx);
        if (!n['tow']) {
          if (!on) g.part('angler/float', X(hookX) - Math.cos(ang) * 34, Y(hookY) - Math.sin(ang) * 34 + (out === 2 ? wag(t, 3, 1.2) : 0), 0);
          g.part('angler/hook', X(hookX), Y(hookY), ang);
        }
      });
    } else if (!e.yank) {
      // At rest it dangles.
      const sw = wag(t + id, 2.6, 0.16) - st * 0.12 * walk;
      for (let i = 0; i < 1; i++) g.part('angler/line', ex, ey, Math.PI / 2 + sw, 0.9, 1);
      g.part('angler/float', ex - Math.sin(sw) * 10, ey + 11, sw);
      g.part('angler/hook', ex - Math.sin(sw) * 20, ey + 20, Math.PI / 2 + sw, 0.85);
    }
  },
};

// ------------------------------------------------------------------ doily

/** Half a lace ribbon, 17 long, hanging from the pivot. */
const ribbon = (w0: number, w1: number, end: number): Recipe => (e) => {
  const l: number[] = [], r: number[] = [], n = 16;
  for (let i = 0; i <= n; i++) {
    const u = i / n, w = lerp(w0, w1, u) * (0.86 + 0.24 * Math.abs(Math.sin(u * Math.PI * 3)));
    l.push(-w, u * 17.4);
    r.push(w, u * 17.4);
  }
  for (let i = n; i >= 0; i--) l.push(r[i * 2]!, r[i * 2 + 1]!);
  e.fabric(l, { color: end ? 0xc4b9cd : 0xd8cfd6, weave: Weave.Lace, pitch: 0.8, puff: 3, lift: 0.95, shadow: 0.55 });
  e.chain(S.pts(0, -0.6, 0, 17), 0xf1eadd, 3.2, { w: 1.05 });
  if (end) e.bead(0, 18.8, 2, 0xcfe9f5);
};

/** A point of the crochet pulled over a dome: `r` 0 at the crown to 1 at the hem, `a` round it. `ok` is false round the back. */
const dome = (r: number, a: number, R = 21): { x: number; y: number; ok: boolean } => {
  const f = r * 1.7, X = Math.sin(f) * Math.cos(a), Y = Math.sin(f) * Math.sin(a), Z = Math.cos(f);
  return { x: X * R, y: (Y * 0.62 - Z * 0.785) * R, ok: Y * 0.785 + Z * 0.62 > 0.02 };
};

const doilyArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'doily', colors: [0xe9e1d4, 0xb6adc4, 0x7d7296], shadow: 1.05,
  recipes: {
    // Underneath: where the light does not get to.
    'doily/skirt': (e) => {
      e.fabric(frill(0, 0, 19.4, 11.4, 14, 4), { color: 0x5d5278, weave: Weave.Lace, pitch: 1.1, puff: 6, lift: 0.9, shadow: 0.5 });
      e.fabric(S.ellipse(0, -1, 16.6, 8.4), { color: 0x3a3154, weave: Weave.Felt, puff: 6, lift: 0.7, shadow: 0 });
    },
    // Crochet from the crown out: a flower, a ring, fans, a ring, shells, picots.
    'doily/bell': (e) => {
      const R = 21, hem: number[] = [];
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI, q = dome(1, a), k = 1 + 0.07 * Math.abs(Math.sin(a * 6));
        hem.push(q.x * k, q.y * k + 0.6);
      }
      for (let i = 1; i < 26; i++) {
        const a = Math.PI + (i / 26) * Math.PI;
        hem.push(Math.cos(a) * R, Math.sin(a) * R);
      }
      e.fabric(hem, { color: 0x9d92b4, weave: Weave.Lace, pitch: 1.2, puff: 13, lift: 1.1, shadow: 0.6 });
      const tint = (r: number): Rgb => mix(0xfdf8ee, 0xc9bdd4, clamp01(r * r * 1.1));
      const seg = (r0: number, a0: number, r1: number, a1: number, w: number): void => {
        const p = dome(r0, a0), m = dome((r0 + r1) / 2, (a0 + a1) / 2), q = dome(r1, a1);
        if (p.ok && m.ok) e.line(p.x, p.y, m.x, m.y, tint(r0), { w, shadow: 0.4 });
        if (m.ok && q.ok) e.line(m.x, m.y, q.x, q.y, tint(r1), { w, shadow: 0.4 });
      };
      const ring = (r: number, n: number, w: number): void => {
        // two strands that cross, like chain worked round
        for (let i = 0; i < n; i++) for (const o of [-0.028, 0.028]) seg(r + o, (i / n) * TAU, r - o, ((i + 1.15) / n) * TAU, w);
      };
      for (let i = 0; i < 12; i++) {
        const b = ((i + 0.5) / 12) * TAU, a = (i / 12) * TAU;
        for (const o of [-0.15, 0, 0.15]) seg(0.28, a, 0.52, a + o, 1.15);
        for (let j = -2; j <= 2; j++) seg(0.6, b, 0.97 - Math.abs(j) * 0.035, b + j * 0.108, 1.3);
        const k = dome(1.01, b);
        if (k.ok || Math.sin(b) > -0.1) e.knot(k.x * 1.02, k.y * 1.03 + 0.4, 1.35, 0xf7f1e6);
      }
      ring(0.56, 30, 1.25);
      ring(0.24, 16, 1.2);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU, c = dome(0, 0), q = dome(0.2, a);
        e.satin(S.leaf(c.x, c.y, Math.hypot(q.x - c.x, q.y - c.y), 3, Math.atan2(q.y - c.y, q.x - c.x), 0.62), 0xfffaf0, a, { w: 1.1 });
      }
    },
    'doily/eyes': (e) => {
      for (const [a, r] of [[Math.PI / 2 + 0.42, 2.5], [Math.PI / 2 - 0.42, 2.9]] as const) {
        const q = dome(0.7, a);
        eye(e, q.x, q.y, r);
      }
    },
    'doily/ribbonA': ribbon(5.4, 4, 0),
    'doily/ribbonB': ribbon(4, 1.6, 1),
    'doily/thread': (e) => {
      e.back(S.curve(S.pts(0, 0, -1.8, 6, 1.6, 12, 0, 17)), 0xd3c8d6, { w: 1.3, len: 2.6 });
      e.bead(0, 18.6, 2, 0xcfe9f5);
      e.bead(-1, 7, 1.2, 0xcfe9f5);
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, id = e.id * 2.1, boing = w.t - (e.n['boing'] ?? -9), puls = w.t - (e.n['puls'] ?? -9);
    g.flip = 1;
    const gather = a === 'gather' ? spring(k * 2.2, 1) : 0, sting = a === 'sting' ? 1 + 0.16 * Math.exp(-k * 22) : a === 'limp' && k < 0.4 ? (1 - k / 0.4) ** 2 : 0, limp = a === 'limp' ? smoothstep(0, 0.3, k) * smoothstep(1.6, 1.25, k) : 0;
    // One squeeze, then open and glide.
    const sq = Math.exp(-puls * 5) * Math.min(1, puls * 14), wob = Math.exp(-boing * 5.5) * Math.cos(boing * 30) * Math.min(1, boing * 40);
    const y = -26 + wag(t + id, 1.9, 3.4) + limp * 14 - gather * 5 - sting * 4, sway = clamp(e.vx * 0.0018, -0.34, 0.34) + wag(t + id, 0.8, 0.05);
    const ba = e.n['boingA'] ?? 0, hit = wob * 0.42 * (Math.abs(Math.sin(ba)) - 0.5) * 2;
    const sx = (1 - sq * 0.2 + gather * 0.14 - sting * 0.2 + limp * 0.12) * (1 + hit), sy = (1 + sq * 0.16 - gather * 0.14 + sting * 0.2 - limp * 0.26) * (1 - hit);
    const cs = Math.cos(sway), sn = Math.sin(sway), under = 3.4 * sy;
    const drag = clamp(e.vx * 0.006, -1, 1), up = clamp(-e.vy * 0.0016, -0.22, 0.3) + sq * 0.22 - limp * 0.4;
    const ten = (kind: string, x: number, i: number, depth: number): void => {
      const hx = x * sx * cs - under * sn, hy = y + under * cs + x * sx * sn + depth;
      let r1 = drag * 0.6 + Math.sin(t * 2.1 + i * 1.15 + id) * 0.16 - x * 0.013, r2 = drag * 1.15 + Math.sin(t * 2.1 + i * 1.15 + id - 1) * 0.36 - x * 0.004, s = 0.96 + up;
      if (gather || sting) {
        // Up and round her, like an umbrella about to go off; and then it goes off, and hangs there.
        const f = ((i + 0.5) / 7) * TAU + 0.3, out = f - Math.PI / 2, on = gather || Math.min(1, sting * 1.4);
        r1 = lerp(r1, out + 0.9 * gather + wag(t, 47, 0.05), on);
        r2 = lerp(r2, out + 2.5 * gather + wag(t, 41, 0.07), on);
        s = lerp(s, sting ? 1 + sting * 1.5 : 0.72, on);
      }
      const o = { glow: (gather + sting) * 0.4 };
      g.part(kind === 'thread' ? 'doily/thread' : 'doily/ribbonA', hx, hy, r1, 1, s, o);
      g.part(kind === 'thread' ? 'doily/thread' : 'doily/ribbonB', hx - Math.sin(r1) * 16.4 * s, hy + Math.cos(r1) * 16.4 * s, r2, 1, s, o);
    };
    // Aim at her and she will tell you where you are going. She has nothing to hide; she is all holes.
    const out = glimpse(e, w);
    if (out) inWorld(g, (X, Y) => {
      const c = Math.cos(out.a), n = Math.sin(out.a), m = Math.floor(out.far / 17);
      for (let i = 1; i <= m; i++) g.part('fx/dash', X(out.x + c * i * 17), Y(out.y + n * i * 17) - 6, out.a, i === m ? 1.4 : 1.1, i === m ? 1.5 : 1.1, { a: 0.66 - (i / m) * 0.2, glow: 0.2 });
    });
    ten('thread', -12, 0, 0);
    ten('thread', 12, 1, 0);
    ten('ribbon', -1, 2, -2);
    g.part('doily/skirt', -under * sn, y + under * 1.15, sway, sx, sy);
    ten('ribbon', -8.4, 3, 5);
    ten('ribbon', 8.4, 4, 5);
    ten('thread', -3.6, 5, 7.4);
    ten('thread', 4.6, 6, 7.4);
    g.part('doily/bell', 0, y, sway, sx, sy, { glow: sting * 0.4 });
    const shut = e.stun > 0 || limp > 0.5;
    g.part('doily/eyes', 0, y + (shut ? 2.6 : 0), sway, sx, shut ? 0.5 : sy);
  },
};

// ------------------------------------------------------------------ conger

const eelBand = (i: number): Rgb => ((i / 5) | 0) % 2 ? 0x575472 : 0x8f8ea8;

/** Slot of the cloth it comes up through. */
const slit: Recipe = (e) => {
  e.satin(S.ellipse(0, 0, 9.4, 4), C.night, 0, { w: 1.5, gloss: 0, shadow: 0.4 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    e.line(Math.cos(a) * 8.6, Math.sin(a) * 3.6, Math.cos(a) * 12, Math.sin(a) * 5.6, 0xb8afc0, { w: 1.2, shadow: 0.3 });
  }
};

const congerArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'conger', colors: [0x575472, 0x8f8ea8, 0xcdc4ba, C.mauve],
  recipes: {
    'conger/slit': slit,
    'conger/neck': (e) => {
      const p = S.curve(S.pts(-9, 7, -9.4, -3, -5, -13, 3, -17));
      let i = 0;
      e.satinPath(p, (t) => 14.5 - t * 1.4, () => eelBand(i++), { w: 1.7, slant: 0.1 });
      for (const [x, y, r] of [[-15.6, 0, 3.4], [-13.4, -8.6, 3.8], [-7.6, -17, 4.3]] as const) e.satin(S.leaf(x + 1.6, y + 1, 7.4, 5, r, 0.5), C.mauve, r + 0.5, { w: 1.2 });
      e.back(S.curve(S.pts(-3.6, 5.6, -3.8, -2.4, 0, -9)), 0xcdc4ba, { w: 2.2, len: 2.6 });
    },
    'conger/skull': (e) => {
      const h = S.blob(S.pts(-9, 4, -9.4, -4.6, -2, -9.6, 8, -8, 18, -3.4, 21.6, 0.6, 15, 2.6, 3, 4.4), 6);
      e.fabric(h, { color: 0x6b6886, weave: Weave.Silk, puff: 8, lift: 1.1, gloss: 0.9, shadow: 0.8 });
      e.satin(S.blob(S.pts(-6, -5.6, 1, -9.6, 9, -7.4, 5, -5, -2, -4.2), 4), 0x4b4866, 0.3, { w: 1.4 });
      eye(e, 6.4, -3.2, 2.7);
      e.line(2.6, -8, 10.4, -5.4, 0x35304a, { w: 2 });
      for (let i = 0; i < 3; i++) e.stem(S.curve(S.pts(-4.6 - i * 2.2, -3.6, -3.6 - i * 2.2, 0, -5 - i * 2.2, 3)), 0x35304a, { w: 1 });
      for (let i = 0; i < 5; i++) e.line(6.4 + i * 2.7, 2.4 - i * 0.2, 7.4 + i * 2.6, 5, C.chalk, { w: 1.4, shadow: 0.3 });
      e.knot(17.6, -2.4, 0.9, C.night);
    },
    'conger/jaw': (e) => {
      e.fabric(S.blob(S.pts(-4, -2.6, 6, -1.2, 17, -2.6, 22, -1.2, 18, 3.6, 6, 5, -3, 3), 5), { color: 0xc4bbb2, weave: Weave.Silk, puff: 4, lift: 1.05, gloss: 0.7, shadow: 0.6 });
      for (let i = 0; i < 4; i++) e.line(8 + i * 3, -1.4, 8.8 + i * 3, -4.6, C.chalk, { w: 1.4, shadow: 0.3 });
    },
    'conger/hump': (e) => {
      const p = S.arc(0, 6, 13.6, 20, Math.PI, TAU, 22);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (1.18 + i * 0.16), x = Math.cos(a) * 19, y = 6 + Math.sin(a) * 25.6;
        e.satin(S.leaf(x, y, 7, 5.6, a + 0.55, 0.5), C.mauve, a + 1, { w: 1.2 });
      }
      let i = 0;
      e.satinPath(p, 13.4, () => eelBand(i++), { w: 1.7, slant: 0.1, gloss: 0.8 });
      e.back(S.arc(0, 6, 9, 14.6, Math.PI, TAU, 18), 0xcdc4ba, { w: 2.2, len: 2.6 });
    },
  },
  rig: (g, e, t) => {
    const a = e.anim, k = e.animT, dir = Math.abs(Math.cos(e.face)), sway = Math.sin(t * 6.5 + e.id);
    const rise = a === 'up' ? spring(k * 4.4) : a === 'under' ? 1 - smoothstep(0, 0.24, k) : 1;
    g.part('conger/slit', -9, 9, 0, 0.9 + rise * 0.15, 1);
    if (rise < 0.05) return;
    let y = 0, neck = 0, head = 0, jaw = 0.06, hx = 0;
    if (a === 'swim') { y = -sway * 1.6; neck = sway * 0.05; head = sway * 0.06; }
    else if (a === 'sight') { const u = spring(k * 3); neck = -0.36 * u + wag(t, 38, 0.012); head = 0.42 * u; jaw = 0.1 + 0.55 * u; y = -5 * u; }
    else if (a === 'surge') { neck = 0.72; head = -0.5; jaw = 0.72 + wag(t, 40, 0.08); y = 5; hx = 5; }
    else if (a === 'spent') { const u = Math.sin(k * 9) * 0.5 + 0.5; neck = 0.34 + u * 0.06; head = 0.1 + u * 0.1; jaw = 0.34 + u * 0.26; y = 3 + u * 1.6; }
    else if (a === 'held') { neck = Math.sin(t * 17 + e.id) * 0.3; head = Math.sin(t * 21) * 0.3; jaw = 0.5; }
    // Turning to go down the page it is seen end on: narrower, but no less pleased with itself.
    const sx = 0.72 + 0.28 * dir, cx = Math.cos(neck), sn = Math.sin(neck), tilt = pitch(e) * 0.25;
    g.part('conger/neck', hx, y, neck, sx * (2 - rise) * 1, rise);
    const px = 3, py = -18, jx = hx + (px * cx - py * sn) * sx, jy = y + (px * sn + py * cx) * rise;
    g.part('conger/jaw', jx + 1, jy + 3, neck * 0.4 + head + tilt + jaw, sx, 1);
    g.part('conger/skull', jx, jy, neck * 0.4 + head + tilt - jaw * 0.25, sx, 1);
  },
};

const humpArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'conger-hump', colors: congerArt.colors, recipes: {},
  rig: (g, e, t) => {
    const a = e.anim, k = e.animT, dir = Math.abs(Math.cos(e.face)), slot = e.n['slot'] ?? 1;
    const rise = a === 'up' ? spring(k * 4.2) : 1, loose = a === 'loose';
    const wave = Math.sin(t * 6.5 - slot * 1.25 + (e.n['of'] ?? 0)), sx = (0.56 + 0.44 * dir) * (1 + (1 - rise) * 0.4);
    const sy = rise * (1 + wave * 0.1) * (loose ? 0.62 + Math.sin(t * 15 + e.id) * 0.24 : 1), r = loose ? Math.sin(t * 11 + e.id) * 0.4 : 0;
    g.part('conger/slit', -13.4 * sx, 8, 0, 0.72, 0.86);
    g.part('conger/slit', 13.4 * sx, 8, 0, 0.72, 0.86);
    g.part('conger/hump', 0, 2, r, sx, sy);
  },
};

// ------------------------------------------------------------------ hermit

/** A cotton reel on its side, axle along x. `thread` is what is wound on it. */
const sideReel = (e: Emb, thread: (y: number, r: number) => Rgb): void => {
  const cap = (x: number, sd: number): void => {
    e.fabric(S.ellipse(x, 0, 5.6, 18), { color: 0x94866f, weave: Weave.Corduroy, pitch: 0.9, angle: Math.PI / 2, puff: 4, lift: 0.95, shadow: 0.85 });
    e.fabric(S.ellipse(x + sd * 2.4, 0, 4.2, 15.6), { color: 0xb3a386, weave: Weave.Corduroy, pitch: 0.9, angle: Math.PI / 2, puff: 3, lift: 0.9, shadow: 0.3 });
    // The way in.
    e.satin(S.ellipse(x + sd * 3.2, 0, 2.5, 6.6), C.night, Math.PI / 2, { w: 1.2, shadow: 0.2, gloss: 0 });
    e.back(S.ellipse(x + sd * 3.2, 0, 3.1, 7.8), 0xe4dccf, { w: 1.1, closed: true });
  };
  cap(-15.4, -1);
  cap(15.4, 1);
  e.satin(S.blob(S.pts(-14, -13, 0, -14, 14, -13, 14.6, 0, 14, 13, 0, 14, -14, 13, -14.6, 0), 4), (_x, y, r) => thread(y, r), Math.PI / 2, { w: 1.9, len: 80, spacing: 1.55 });
};

const hermitArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'hermit', colors: [0xb3a386, 0x6f6785, 0x94866f, C.mauve],
  recipes: {
    'hermit/reel': (e) => sideReel(e, (y, r) => shade(mix(0x8a84a4, 0x474060, clamp01((y + 14) / 28)), (r - 0.5) * 0.06)),
    'hermit/wrap': (e) => void e.satin(S.rect(-3, -14.6, 6, 29.2, 2), (_x, y, r) => shade(mix(0xe0463c, 0x8f1d22, clamp01((y + 14) / 28)), (r - 0.5) * 0.06), Math.PI / 2, { w: 1.8, len: 80, spacing: 1.5, shadow: 0.7 }),
    'hermit/band': (e) => void e.back(S.pts(-12.6, 0, 12.6, 0.3), 0xc2bcd2, { w: 1.3, len: 6, shadow: 0.35 }),
    'hermit/claw': (e) => {
      e.satinPath(S.curve(S.pts(0, 0, 5, -2.4, 9, -1)), 4.4, C.mauve, { w: 1.4 });
      e.fabric(S.blob(S.pts(7, -4, 13, -8, 20, -6.4, 22.6, -1, 17, -2.4, 13.4, 0, 17, 2.4, 20, 4.6, 14, 5.6, 8, 3), 5), { color: 0x9b80a2, weave: Weave.Felt, puff: 4.4, lift: 1.05, shadow: 0.8 });
      e.back(S.curve(S.pts(9, -3.6, 14, -6, 19, -5)), 0xc7b3c9, { w: 1.1 });
    },
    'hermit/body': (e) => {
      e.fabric(S.blob(S.pts(-9, -5, -1, -7.6, 6.4, -4.6, 8.4, 1, 5.6, 6.2, -1, 7.6, -9, 5.4), 5), { color: 0x9b80a2, weave: Weave.Felt, puff: 7, lift: 1.05, shadow: 0.75 });
      for (const x of [-5.4, -2]) e.stem(S.curve(S.pts(x, -6.4, x + 1.6, 0, x, 6.2)), 0x7d6886, { w: 1.1 });
      e.back(S.curve(S.pts(3, 3.6, 5, 4.6, 7, 3.4)), C.night, { w: 1.2, len: 2 });
    },
    'hermit/leg': (e) => void e.satinPath(S.curve(S.pts(0, 0, 5, -5, 10, -1, 12, 6)), (t) => 3.6 - t * 2.1, (x) => (((x + 20) / 3) | 0) % 2 ? 0x7d6886 : 0x9b80a2, { w: 1.2 }),
    'hermit/stalk': (e) => {
      e.satinPath(S.curve(S.pts(0, 0, 0.6, -5, 0, -9)), 2.3, 0x9b80a2, { w: 1 });
      eye(e, 0, -11, 2.5);
    },
    'hermit/soft': (e) => {
      e.satinPath(S.curve(S.pts(3, 2, -4, 4, -10, 1.6, -11.4, -4.4, -7, -7)), (t) => 9.6 - t * 5.6, (x, _y, r) => shade(((x + 20) / 3 | 0) % 2 ? 0xc3a5bb : 0xb193ad, (r - 0.5) * 0.05), { w: 1.6, gloss: 0.8 });
      e.fabric(S.blob(S.pts(-3, -6, 4, -8, 9, -4, 9.6, 2, 5, 6, -2, 5), 5), { color: 0x9b80a2, weave: Weave.Felt, puff: 6, lift: 1, shadow: 0.7 });
      e.back(S.curve(S.pts(4, 2.6, 6, 1.2, 8, 2.4)), C.night, { w: 1.2 });
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, n = e.n, st = Math.sin((n['clock'] ?? 0) * 9), got = lined(e, w);
    let axle = n['axle'] ?? 0;
    g.flip = 1;
    // Keep the drawn axle within a half turn so his face comes out of the end that is nearer the way he looks.
    axle = Math.atan2(Math.sin(axle), Math.cos(axle));
    const roll = a === 'roll', tuck = a === 'tuck', out = roll || tuck ? (tuck ? 1 - spring(k * 7) : 0) : a === 'dizzy' ? spring((k - 0.25) * 3) : 1;
    const y = roll ? -8 : -9 - Math.abs(st) * 1.6 * (a === 'sidle' ? 1 : 0), shake = tuck ? wag(t, 52, 0.7) * clamp01(k * 2) : a === 'held' ? wag(t, 40, 1) : 0;
    const c = Math.cos(axle), s = Math.sin(axle), fx = c * 19, fy = s * 19 * 0.94;
    const wob = a === 'dizzy' ? Math.sin(k * 13) * 0.09 * Math.exp(-k * 2) : a === 'held' ? wag(t + e.id, 23, 0.06) : 0;
    const crab = (): void => {
      if (out <= 0.04) return;
      // Whichever way the hole points, he looks at you out of it.
      const dz = a === 'dizzy' ? Math.sin(t * 9) * 0.35 : 0, lx = fx * (0.62 + out * 0.46), ly = y + fy * (0.62 + out * 0.46);
      const sd = c >= 0 ? 1 : -1;
      for (let i = 0; i < 3; i++) g.part('hermit/leg', lx - c * i * 5 + 1.5 * sd, y + 11 + ly * 0 + fy * 0.4 - i, Math.sin((n['clock'] ?? 0) * 18 + i * 2.1) * 0.3 * (a === 'sidle' ? 1 : 0.2), sd * out, out);
      g.part('hermit/body', lx - sd * 1.5, ly + 0.5, clamp(Math.atan2(s, Math.abs(c)), -0.8, 0.8) * sd * 0.8, sd * out, out);
      g.part('hermit/claw', lx + sd * 2, ly + 5, sd * 0.35 + dz * 0.4 + st * 0.12, sd * out, out);
      g.part('hermit/claw', lx + sd * 1, ly - 2, -sd * 0.35 - dz * 0.4 - st * 0.12, sd * out * 0.72, out * 0.72);
      const look = clamp(Math.cos(e.face) * 0.35, -0.35, 0.35);
      // He can tell when you have the angle on him.
      const up = got ? 1.28 + wag(t, 31, 0.05) : 1;
      g.part('hermit/stalk', lx - sd * 1, ly - 3, look - 0.24 * up + dz, out, out * up);
      g.part('hermit/stalk', lx + sd * 5, ly - 2, look + 0.24 * up - dz, out, out * up);
    };
    if (s < -0.25) crab();
    g.part('hermit/reel', shake, y, axle + wob, 1, 1, { glow: got ? 0.3 + 0.12 * Math.sin(t * 13) : 0 });
    // Whatever he has wound up.
    const wound = Math.round(n['wound'] ?? 0);
    for (let i = 0; i < wound; i++) {
      const o = (i - (wound - 1) / 2) * 5.6;
      g.part('hermit/wrap', shake + c * o, y + s * o, axle + wob);
    }
    if (roll) {
      // Turns of thread going over the top.
      const ph = (n['rolled'] ?? 0) / 14, fwd = Math.sign(Math.cos(e.face) * -s + Math.sin(e.face) * c) || 1;
      for (let i = 0; i < 9; i++) {
        const p = ph + (i / 9) * TAU, cz = Math.cos(p);
        if (cz < 0.05) continue;
        const o = Math.sin(p) * 12.6 * fwd;
        g.part('hermit/band', -s * o, y + c * o, axle, 1, 0.5 + cz * 0.6, { a: 0.35 + cz * 0.5 });
      }
    }
    if (tuck && out < 0.5) {
      // Two lights in the hole.
      g.part('limpet/eyes', fx * 0.98, y + fy * 0.98, axle + Math.PI / 2, 0.8);
    }
    if (s >= -0.25) crab();
  },
};

const bareArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'hermit-bare', colors: [0xc3a5bb, C.mauve, 0x7d6886], recipes: {},
  rig: (g, e, t) => {
    const run = e.anim === 'dash' ? 1 : 0, s = Math.sin(t * 30 + e.id), y = -5 - Math.abs(s) * 2.6 * run, inn = e.anim === 'in' ? clamp01(e.animT * 2) : 0;
    const k = 1 - inn * 0.6;
    for (let i = 0; i < 3; i++) g.part('hermit/leg', 3 - i * 3.6, 6 - i, Math.sin(t * 34 + i * 2) * 0.6 * run, k * 0.8, k * 0.8);
    g.part('hermit/soft', 0, y - inn * 5, -0.1 + s * 0.07 * run - inn * 0.6, k, k);
    // One claw for running with, and one for decency.
    g.part('hermit/claw', -4, y + 4, Math.PI - 0.5 + s * 0.1, 0.62 * k, -0.62 * k);
    g.part('hermit/claw', 6, y + 1, -0.5 - s * 0.25 * run, 0.56 * k, 0.56 * k);
    g.part('hermit/stalk', 3, y - 5, -0.35 + s * 0.12, 0.8 * k, 0.8 * k);
    g.part('hermit/stalk', 7, y - 4, 0.3 + s * 0.12, 0.9 * k, 0.9 * k);
  },
};

// ------------------------------------------------------------------ mooring

const mooringArt: NonNullable<ArtPack['creatures']>[number] = {
  id: 'mooring', colors: [C.iron, C.pewter, C.bone, C.hemp],
  recipes: {
    'mooring/rope': cord(0xc4b698, 0x85765f, 4),
    'mooring/boot': (e) => void e.fabric(S.blob(S.pts(-6, -5, 6, -5, 8, 3, 0, 6, -8, 3), 4), { color: C.ink, weave: Weave.Leather, puff: 5, lift: 1, gloss: 0.5 }),
    'mooring/body': (e) => {
      // Canvas over cork, painted once, with a belt of rope to hold him together.
      const R = 25, b = S.ellipse(0, 0, R, R * 0.94, 0, 36);
      e.fabric(b, { color: 0x5b566f, weave: Weave.Burlap, pitch: 1.8, puff: 20, lift: 1.05, shadow: 0.85 });
      const band = S.pts(-24.6, -5, -12, -2.2, 0, -1.4, 12, -2.2, 24.6, -5, 24.4, 6, 12, 9.4, 0, 10.2, -12, 9.4, -24.4, 6);
      e.fabric(band, { color: 0xb9afa9, weave: Weave.Burlap, pitch: 1.8, puff: 9, lift: 0.7, shadow: 0.2, worn: 0.5 });
      for (const sd of [-1, 1]) {
        e.back(S.curve(S.pts(sd * 3, -23, sd * 9, -12, sd * 10.4, 0, sd * 9, 12, sd * 3, 22.6)), 0x3a3550, { w: 1.4 });
        e.back(S.curve(S.pts(sd * 7, -21.6, sd * 19, -12, sd * 21.4, 0, sd * 19, 12, sd * 7, 21.6)), 0x3a3550, { w: 1.2 });
      }
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.16 + i * 0.113);
        e.bead(Math.cos(a) * 21.4, Math.sin(a) * 19.4, 1.7, 0x98a1b5);
      }
      // barnacles
      for (const [x, y, r] of [[-15.4, 13, 2.7], [-19.2, 9.2, 2], [-11.4, 16.6, 2.1], [-17, 16, 1.6], [16.4, -13, 2.4], [18.8, -9.4, 1.7]] as const) {
        e.knot(x, y, r, 0xa49bab, { shadow: 0.7 });
        e.knot(x - 0.2, y - 0.3, r * 0.45, C.night, { shadow: 0 });
      }
    },
    'mooring/ring': (e) => {
      e.satinPath(S.ellipse(0, -5, 6.4, 6), 3.6, (_x, y) => mix(0xb6bfce, 0x5f5a74, clamp01((y + 11) / 12)), { w: 1.4, closed: true, gloss: 1 });
      e.fabric(S.blob(S.pts(-6, 0, 6, 0, 8, 5, -8, 5), 4), { color: 0x5b566f, weave: Weave.Silk, puff: 3, lift: 1.1, gloss: 1 });
    },
    'mooring/face': (e) => {
      for (const sd of [-1, 1]) {
        e.satin(S.xf(S.ellipse(0, 0, 5.4, 4.4), { x: sd * 7.4, y: -1.4, rot: sd * 0.2 }), C.night, 0.2, { w: 1.5, gloss: 0.1 });
        e.bead(sd * 7.2, -0.8, 2.7, FRAY.eye);
        e.line(sd * 13, -7.4, sd * 2.8, -4, 0x35304a, { w: 2.6 });
      }
      e.back(S.curve(S.pts(-7, 8.6, -2, 7, 3, 7.2, 8, 9)), C.ink, { w: 2.1 });
      for (let i = -2; i <= 2; i++) e.line(i * 3.2, 5.4, i * 3.2 + 0.5, 10.6, C.ink, { w: 1.4 });
    },
    'mooring/fist': (e) => {
      e.satinPath(S.pts(0, 0, 9, 0), 7, 0x46415a, { w: 1.6 });
      e.fabric(S.ellipse(13, 0, 6.4, 6), { color: C.bone, weave: Weave.Knit, puff: 6, lift: 1, pitch: 1.3 });
      for (const y of [-2.4, 0.4, 3]) e.stem(S.pts(13, y, 18.4, y), 0x9b93a4, { w: 1.1 });
    },
    'mooring/anchor': (e) => {
      // Cut out of felt twice and stuffed.
      e.satinPath(S.ellipse(0, -28, 5, 5), 3, 0xa7b0c2, { w: 1.3, closed: true, gloss: 1 });
      e.fabric(S.blob(S.pts(-3.6, -23, 3.6, -23, 4.4, 2, 0, 5, -4.4, 2), 3), { color: C.iron, weave: Weave.Felt, puff: 4, lift: 1.1, shadow: 0.8 });
      e.fabric(S.rect(-12, -20.4, 24, 5.4, 2.6), { color: C.iron, weave: Weave.Felt, puff: 3, lift: 1.1, shadow: 0.8 });
      e.fabric(S.blob(S.pts(-20, -10, -13, -4, -4, 0, 4, 0, 13, -4, 20, -10, 18.6, 2, 9, 10, 0, 12.4, -9, 10, -18.6, 2), 5), { color: C.iron, weave: Weave.Felt, puff: 5, lift: 1.1, shadow: 0.8 });
      e.blanket(S.blob(S.pts(-20, -10, -13, -4, -4, 0, 4, 0, 13, -4, 20, -10, 18.6, 2, 9, 10, 0, 12.4, -9, 10, -18.6, 2), 5), 0x98a1b5, { w: 1.1, depth: 2.6, spacing: 4.4 });
      e.run(S.pts(0, -21, 0, 2), 0x98a1b5, { w: 1.1 });
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, n = e.n, walk = a === 'lumber' || a === 'walk', st = Math.sin((n['clock'] ?? 0) * 6.4);
    const whirl = (n['whirl'] ?? 0) > 0, post = n['post'] ? w.props.find((q) => q.id === n['post'] && !q.dead) : undefined;
    let y = -13, rot = 0, sx = 1, sy = 1, up = 0;
    if (walk) { y -= Math.abs(st) * 3; rot = st * 0.09; }
    else if (a === 'heave') { const u = clamp01(k * 1.7); up = spring(u, 1); sy = 1 - 0.1 * up; sx = 1 + 0.08 * up; y += 3 * up; rot = wag(t, 34, 0.015) * u - Math.sign(Math.cos(e.face)) * 0.1 * up; }
    else if (a === 'hurl') { const u = clamp01(k * 9); up = 1 - u; rot = Math.sign(Math.cos(e.face)) * 0.22 * Math.exp(-k * 3); sy = 1 + 0.12 * Math.exp(-k * 6); }
    else if (a === 'lean') { const u = spring(k * 2.4, 1); rot = -Math.cos(e.face) * 0.26 * u; sy = 1 - 0.07 * u; y += 2 * u + wag(t, 36, 0.4) * u; }
    else if (a === 'swing' || whirl) { rot = Math.cos(e.face) * 0.2; sx = 1.05; sy = 0.96; y -= 3; }
    else if (a === 'dizzy') { rot = Math.sin(k * 5.4) * 0.17 * Math.exp(-k * 0.7); y += Math.abs(Math.sin(k * 5.4)) * 1.4; }
    else if (a === 'held') { rot = wag(t + e.id, 15, 0.1); }
    else if (a === 'weigh') { const u = spring(k * 3); y += 4 * (1 - u); }
    g.flip = 1;
    // Rope first: it lies behind him or comes round the front depending which side the post is.
    const front = post ? post.y > e.y : false;
    const rope = (): void => {
      if (!post || e.yank) return;
      inWorld(g, (X, Y) => {
        const slack = a === 'dizzy' || a === 'held' ? 16 : a === 'swing' || whirl ? 0 : 5;
        lay(g, 'mooring/rope', X(post.x), Y(post.y) - 15, X(g.x), Y(g.y) - 8, slack, whirl || a === 'swing' ? 1.4 : 0, t);
      });
    };
    if (!front) rope();
    const fy = 10;
    g.part('mooring/boot', -9, fy - (walk ? Math.max(0, st) * 5 : 0) - (a === 'swing' || whirl ? 5 : 0), rot * 0.4);
    g.part('mooring/boot', 9, fy - (walk ? Math.max(0, -st) * 5 : 0) - (a === 'swing' || whirl ? 5 : 0), rot * 0.4);
    const c = Math.cos(e.face), s = Math.sin(e.face), backwards = s < -0.45;
    const carrying = !post && a !== 'hurl';
    if (carrying && up < 0.05) {
      // Over the shoulder, like a man who has been sent out for one.
      const sd = c >= 0 ? -1 : 1;
      g.part('mooring/anchor', sd * 22, y - 6 + (walk ? st * 1.4 : 0), sd * 0.5 + rot, 0.86);
    }
    g.part('mooring/ring', rot * 22, y - 22 * sy, rot);
    g.part('mooring/body', 0, y, rot, sx, sy);
    if (!backwards) g.part('mooring/face', c * 7, y - 1 + Math.max(0, s) * 1.5, rot * 0.9 + (a === 'dizzy' ? wag(t, 7, 0.08) : 0), 1, e.stun > 0 || a === 'dizzy' ? 0.72 : 1);
    if (up > 0.05) {
      g.part('mooring/fist', -20, y - 9, lerp(1.2, -1.15, up));
      g.part('mooring/fist', 20, y - 9, lerp(1.9, 4.29, up));
      if (a !== 'hurl') g.part('mooring/anchor', 0, y - 30 * up - 8, Math.PI + wag(t, 34, 0.02), 1);
    } else {
      const grip = post && !whirl && a !== 'dizzy';
      const pa = post ? Math.atan2(post.y - e.y, post.x - e.x) : 0;
      if (grip) {
        g.part('mooring/fist', Math.cos(pa) * 14 - Math.sin(pa) * 8, y + 4 + Math.sin(pa) * 8 + Math.cos(pa) * 5, pa, 0.95);
        g.part('mooring/fist', Math.cos(pa) * 14 + Math.sin(pa) * 8, y + 4 + Math.sin(pa) * 8 - Math.cos(pa) * 5, pa, 0.95);
      } else {
        g.part('mooring/fist', -21, y + 3, Math.PI - 0.9 + st * 0.2 * (walk ? 1 : 0) + (whirl ? -0.9 : 0), 1, -1);
        g.part('mooring/fist', 21, y + 3, 0.9 - st * 0.2 * (walk ? 1 : 0) + (whirl ? -0.9 : 0));
      }
    }
    if (front) rope();
    // Over it goes, with the rope running out behind; and it is down when it hurts, not before and not after.
    if (a === 'hurl' && !e.strung) inWorld(g, (X, Y) => {
      const u = clamp01(k / 0.21), x = lerp(X(g.x), X(n['tx']!), u), ay = lerp(Y(g.y) - 58, Y(n['ty']!) - 5, u) - Math.sin(u * Math.PI) * 40;
      lay(g, 'mooring/rope', X(g.x), Y(g.y) - 12, x, ay - 14, -14 * (1 - u), 1, t);
      g.part('mooring/anchor', x, ay, Math.PI * (1 - u) * (c < 0 ? -1 : 1) + 0.16 * u);
    });
  },
};

// ------------------------------------------------------------------ furniture

const wobble = (p: { wobble: number }, k = 0.13): number => Math.sin(p.wobble * 17) * p.wobble * k;

const props: NonNullable<ArtPack['props']> = [
  {
    id: 'bollard',
    recipes: {
      'prop/bollard': (e) => {
        const iron = 0x2f4560, dark = 0x22334a, light = 0x5b7a9c;
        const rope = (x: number, _y: number, r: number): Rgb => shade(mix(0xe6d9b8, 0xb59c6c, clamp01(Math.abs(x) / 15)), ((Math.floor((x + 40) / 3) % 2) - 0.5) * 0.09 + (r - 0.5) * 0.04);
        // Foot, bolted through the quay.
        e.fabric(S.ellipse(0, 13, 22, 9.6), { color: dark, weave: Weave.Felt, puff: 5, lift: 1, shadow: 0.95 });
        for (const x of [-16.4, -6, 6, 16.4]) e.bead(x, 14.6 + (1 - (x / 17) ** 2) * 4.2, 1.7, 0x8fa3ba);
        // Waist.
        e.fabric(S.blob(S.pts(-14, 13, -8.6, 6, -8, -8, 8, -8, 8.6, 6, 14, 13, 0, 17), 5), { color: iron, weave: Weave.Felt, puff: 10, lift: 1.05, shadow: 0.7 });
        // Three turns and a tail of somebody else's rope, made fast round it.
        e.satinPath(S.curve(S.pts(9, 6.4, 17, 9.4, 15.4, 16.6, 24, 20.4, 30, 18)), 4.6, rope, { w: 1.6, slant: 0.7, shadow: 0.8 });
        for (const [y, w] of [[8.4, 12.8], [3.4, 11.8], [-1.4, 11]] as const) e.satinPath(S.curve(S.pts(-w, y - 1.6, 0, y + 3.8, w, y - 1.6)), 5.2, rope, { w: 1.7, slant: 0.7, shadow: 0.8 });
        // The head: broad, domed, and polished by a hundred years of hawsers.
        const cap = S.blob(S.pts(-24, -9, -21, -17, -11, -23, 0, -24.6, 11, -23, 21, -17, 24, -9, 16, -4.4, 0, -2.4, -16, -4.4), 6);
        e.fabric(cap, { color: iron, weave: Weave.Felt, puff: 15, lift: 1.15, shadow: 1 });
        e.satinPath(S.curve(S.pts(-22.4, -8.6, -13, -4.6, 0, -3.2, 13, -4.6, 22.4, -8.6)), 3.6, (x, _y, r) => shade(mix(0xefe6cf, 0xc9b88f, clamp01(Math.abs(x) / 22)), (r - 0.5) * 0.06), { w: 1.5, shadow: 0.4 });
        e.paint(S.blob(S.pts(-14, -17.4, -6, -21.4, 2, -21.6, -1, -18, -9, -14.6), 5), (_x, _y, r) => mix(light, 0x9db6cc, r * 0.8), () => -0.3, { w: 1.3, len: 6, spacing: 1.7 });
        e.back(S.curve(S.pts(-19, -13.6, -9, -9.6, 0, -8.6, 9, -9.6, 19, -13.6)), dark, { w: 1.1, len: 2.4 });
      },
    },
    draw: (g, p) => g.part('prop/bollard', 0, -4, wobble(p, 0.06)),
  },
  {
    id: 'buoy', light: [150, 0xffd9a0, 0.3],
    recipes: {
      // A wide float, a lattice tower with the bell hung in it, and a lamp.
      'prop/float': (e) => {
        e.fabric(S.ellipse(0, 9, 23, 12.4), { color: 0x2f3e55, weave: Weave.Felt, puff: 6, lift: 0.9, shadow: 0.9 });
        e.fabric(S.blob(S.pts(-22, 3, -14, -5.6, 0, -8, 14, -5.6, 22, 3, 21, 9, 12, 15, 0, 17, -12, 15, -21, 9), 5), { color: 0x3f8f8a, weave: Weave.Felt, puff: 9, lift: 1.05, shadow: 0.4 });
        const n = 14;
        for (let i = 0; i < n; i++) {
          // painted in quarters, cream and green
          const a = Math.PI * (1.04 - (1.08 * i) / (n - 1)), b = Math.PI * (1.04 - (1.08 * (i + 1)) / (n - 1));
          if (((i / 2) | 0) % 2) continue;
          e.fabric(S.pts(Math.cos(a) * 21.6, 5 + Math.sin(a) * 11.4, Math.cos(b) * 21.6, 5 + Math.sin(b) * 11.4, Math.cos(b) * 17, -1 + Math.sin(b) * 6.4, Math.cos(a) * 17, -1 + Math.sin(a) * 6.4), { color: 0xeee4cb, weave: Weave.Felt, puff: 2.6, lift: 0.7, shadow: 0.15 });
        }
        e.fabric(S.ellipse(0, -2, 15, 6.2), { color: 0x35807c, weave: Weave.Felt, puff: 4, lift: 0.7, shadow: 0.3 });
        e.run(S.ellipse(0, -2, 12.4, 4.6), 0xeee4cb, { w: 1.2, len: 2.6, gap: 2, closed: true });
      },
      'prop/tower': (e) => {
        const bar = (x0: number, y0: number, x1: number, y1: number, w: number): void => void e.satinPath(S.pts(x0, y0, x1, y1), w, (_x, _y, r) => shade(0x6c7c93, (r - 0.5) * 0.08), { w: 1.2, gloss: 0.8, shadow: 0.7 });
        bar(-7.6, -5.6, -3, -33, 2);
        bar(7.6, -5.6, 3, -33, 2);
        bar(-7, -14, 6, -23, 1.3);
        bar(7, -14, -6, -23, 1.3);
        bar(-13, -1.4, -4.6, -34, 2.8);
        bar(13, -1.4, 4.6, -34, 2.8);
        bar(-10.6, -12, 10.6, -12, 2.2);
        bar(-7.4, -24, 7.4, -24, 2);
        e.fabric(S.ellipse(0, -35.4, 7, 3.4), { color: 0x35506f, weave: Weave.Felt, puff: 3, lift: 1 });
        e.satinPath(S.pts(0, -36, 0, -41), 6, 0xf0dca8, { w: 1.4, gloss: 1 });
        e.fabric(S.blob(S.pts(-5, -41, 0, -46.6, 5, -41, 0, -39.6), 4), { color: 0x35506f, weave: Weave.Felt, puff: 3, lift: 1.05 });
      },
      'prop/bell': (e) => {
        e.fabric(S.blob(S.pts(-2.6, 0, 2.6, 0, 5, 6, 8, 10.6, -8, 10.6, -5, 6), 4), { color: 0xb59c5e, weave: Weave.Silk, puff: 5, lift: 1.15, gloss: 1, shadow: 0.8 });
        e.back(S.curve(S.pts(-6.6, 8.4, 0, 9.4, 6.6, 8.4)), 0x8a7240, { w: 1 });
        e.bead(0, 12.6, 2.1, 0x6f6040);
      },
    },
    draw: (g, p, t, w) => {
      const wash = (p.n['wet'] ?? -9) > w.t - 0.5 ? 1 : 0, r = wobble(p, 0.3) + wag(t + p.id, 1.4, 0.03 + wash * 0.12);
      g.part('prop/float', 0, 0, r * 0.35);
      g.rot = r;
      g.part('prop/bell', 0, -22, -r * 2.4 + Math.sin(t * 19) * p.wobble * 0.7);
      g.part('prop/tower', 0, 0);
    },
  },
  {
    id: 'crate',
    recipes: {
      'prop/crate': (e) => {
        const board = (sh: S.Shape, c: Rgb, ang: number, puff = 2.4): void => void e.fabric(sh, { color: c, weave: Weave.Corduroy, pitch: 0.75, angle: ang, puff, lift: 0.95, shadow: 0.7 });
        const flat = Math.PI / 2;
        e.fabric(S.rect(-20, -25, 40, 42, 1.6), { color: 0x4a3826, weave: Weave.Felt, shadow: 0.9 });
        // lid, in the light, gappy enough to see it is only a fish box
        for (let i = 0; i < 4; i++) board(S.rect(-19.6, -24.8 + i * 4.3, 39.2, 3.6, 1), [0xd6bb8c, 0xc9ab7a, 0xdcc498, 0xccaf80][i]!, flat, 1.8);
        for (let i = 0; i < 3; i++) board(S.rect(-18.6, -6.4 + i * 7.7, 37.2, 7, 1), [0xa68052, 0xb18d5e, 0x9b774a][i]!, flat);
        // frame and brace
        board(S.pts(-15, 11.6, -10.4, 16, 15, -2, 10.4, -6.4), 0x8a6a42, 0.95);
        board(S.rect(-19.6, -7.6, 39.2, 4.6, 1), 0xbd9a68, flat);
        board(S.rect(-19.6, 12.4, 39.2, 4.6, 1), 0x94714a, flat);
        board(S.rect(-19.8, -7.6, 5, 24.6, 1), 0xae8a5a, 0);
        board(S.rect(14.8, -7.6, 5, 24.6, 1), 0xae8a5a, 0);
        for (const [x, y] of [[-17.3, -5.3], [17.3, -5.3], [-17.3, 14.7], [17.3, 14.7]] as const) e.bead(x, y, 1.15, 0x5d6b80);
        // what is meant to be in it
        e.satin(S.blob(S.pts(-7, -16.4, -1, -19.4, 5, -16.8, 5, -15.6, -1, -13), 4), 0x35506f, 0.2, { w: 1.1, shadow: 0.15 });
        e.satin(S.pts(4, -16.2, 9.4, -19.4, 9, -12.8), 0x35506f, 1.4, { w: 1.1, shadow: 0.15 });
      },
    },
    draw: (g, p, t, w) => {
      const afloat = (p.n['wet'] ?? -9) > w.t - 0.3;
      g.part('prop/crate', 0, afloat ? wag(t, 7, 1.6) - 3 : 0, wobble(p) + (p.yank ? t * 8 : afloat ? wag(t, 6, 0.08) : 0));
    },
  },
  {
    id: 'pot',
    recipes: {
      'prop/pot': (e) => {
        // Half a barrel of willow hoops with a net sewn over.
        e.fabric(S.ellipse(0, 9.6, 21, 8), { color: 0x7a5c3c, weave: Weave.Corduroy, pitch: 0.9, puff: 4, lift: 0.9, shadow: 0.9 });
        const d = S.blob(S.pts(-19, 9, -18, -4, -11, -14, 0, -17, 11, -14, 18, -4, 19, 9, 0, 13.4), 6);
        e.fabric(d, { color: 0x3d3446, weave: Weave.Felt, puff: 10, lift: 0.8, shadow: 0.6 });
        for (let i = -4; i <= 4; i++) {
          e.back(S.curve(S.pts(i * 5.4 - 9, 12, i * 5.2 - 1, -3, i * 4 + 6, -15)).filter((_, j, q) => { const k = j - (j % 2); return Math.abs(q[k]!) < 18.4 && q[k + 1]! > -16.4; }), 0x5fa09a, { w: 1.2, len: 3, shadow: 0.3 });
          e.back(S.curve(S.pts(i * 5.4 + 9, 12, i * 5.2 + 1, -3, i * 4 - 6, -15)).filter((_, j, q) => { const k = j - (j % 2); return Math.abs(q[k]!) < 18.4 && q[k + 1]! > -16.4; }), 0x5fa09a, { w: 1.2, len: 3, shadow: 0.3 });
        }
        for (const [w, h] of [[18.6, -17], [9.4, -17.4]] as const) e.satinPath(S.curve(S.pts(-w, 10, -w * 0.96, -4, -w * 0.6, h * 0.84, 0, h, w * 0.6, h * 0.84, w * 0.96, -4, w, 10)), 3, 0xc39a63, { w: 1.4 });
        e.satinPath(S.curve(S.pts(-19, 10, 0, 15, 19, 10)), 3.6, 0xb58b56, { w: 1.4 });
        e.satinPath(S.curve(S.pts(-5, -17, -2, -22, 4, -22, 6, -17)), 2.6, 0xd3c194, { w: 1.2, slant: 0.7 });
      },
    },
    draw: (g, p, t, w) => {
      const wash = (p.n['wet'] ?? -9) > w.t - 0.3;
      const peek = Math.sin(t * 0.7 + p.id * 2) > -0.3;
      const r = wobble(p) + (p.yank ? t * 8 : wash ? wag(t, 6, 0.08) : Math.sin(t * 21) * 0.02 * smoothstep(0.86, 1, Math.sin(t * 1.3 + p.id)));
      g.part('prop/pot', 0, wash ? -2 + wag(t, 7, 1.4) : 0, r);
      // Somebody is in.
      if (peek && !p.yank) g.part('limpet/eyes', Math.sin(t * 0.5 + p.id) * 5, -1, r, 0.95, Math.sin(t * 2.9 + p.id) > 0.96 ? 0.15 : 0.95);
    },
  },
  {
    id: 'net', shadow: 0,
    recipes: {
      'prop/net': (e) => {
        const R = 52, k = 0.86, col = 0xc7b78f;
        e.fabric(S.ellipse(0, 0, R, R * k, 0, 40), { color: 0x2f3e55, weave: Weave.Linen, shadow: 0, puff: 0 , worn: 0 });
      },
      'prop/mesh': (e) => {
        const R = 52, k = 0.86, c = 0xd9c9a0, inside = (x: number, y: number): boolean => (x / R) ** 2 + (y / (R * k)) ** 2 < 0.97;
        // knotted mesh, a little out of true
        const p = (i: number, j: number): [number, number] => {
          const x = (i + (j % 2 ? 0.5 : 0)) * 13, y = j * 9.4;
          return [x + (hash2(i, j) - 0.5) * 3.4, y + (hash2(j + 40, i) - 0.5) * 3];
        };
        for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
          const a = p(i, j);
          for (const di of j % 2 ? [0, 1] : [-1, 0]) {
            const b = p(i + di, j + 1);
            if (inside(...a) && inside(...b)) e.line(a[0], a[1], b[0], b[1], c, { w: 1.5, shadow: 0.6, gloss: 0.3 });
          }
          if (inside(...a)) e.knot(a[0], a[1], 1.4, 0xb59c6c, { shadow: 0.4 });
        }
        e.satinPath(S.ellipse(0, 0, R, R * k, 0, 48), 3.6, (x, y, r) => shade(0xd3c194, ((Math.floor(Math.atan2(y, x) * 20 + 99) % 2) - 0.5) * 0.1 + (r - 0.5) * 0.04), { w: 1.6, slant: 0.7, closed: true, shadow: 0.7 });
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + 0.2;
          e.fabric(S.ellipse(Math.cos(a) * R, Math.sin(a) * R * k, 5.6, 4.6), { color: i % 3 ? 0xc99f68 : 0x5fa09a, weave: Weave.Felt, puff: 4.4, lift: 1.05, shadow: 0.8 });
        }
      },
      'prop/bunch': (e) => {
        // The same net with its strings pulled.
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * TAU, r = 20 + hash1(i * 7) * 8;
          e.stem(S.curve(S.pts(0, -10, Math.cos(a + 0.3) * r * 0.5, -4 + Math.sin(a + 0.3) * r * 0.4, Math.cos(a) * r, 4 + Math.sin(a) * r * 0.72)), i % 2 ? 0xd9c9a0 : 0xb59c6c, { w: 1.5 });
        }
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + 0.2;
          e.fabric(S.ellipse(Math.cos(a) * 25, 4 + Math.sin(a) * 18, 5.2, 4.4), { color: i % 3 ? 0xc99f68 : 0x5fa09a, weave: Weave.Felt, puff: 4.2, lift: 1.05, shadow: 0.8 });
        }
        e.satinPath(S.ellipse(0, -10, 5, 3.4), 3, 0xe9dfc6, { w: 1.3, closed: true });
      },
    },
    draw: (g, p, t) => {
      const shut = p.n['shut'] ?? 0;
      if (shut > 0.45) {
        const k = spring((7 - shut) * 4);
        g.part('prop/bunch', 0, 0, wobble(p, 0.3), lerp(1.9, 1, k), lerp(1.9, 1, k));
        return;
      }
      const k = shut > 0 ? spring(1 - shut / 0.45, 0.8) : 1, s = lerp(0.5, 1, k);
      const jig = p.wobble > 0.2 ? Math.sin(t * 30) * p.wobble * 0.02 : 0;
      g.part('prop/net', 0, 0, 0, s * 0.98, s * 0.98, { a: 0.42 });
      g.part('prop/mesh', 0, 0, jig, s, s);
    },
  },
  {
    id: 'shell',
    recipes: {},
    draw: (g, p, t) => {
      const axle = (p.n['axle'] ?? 0) + wobble(p) + (p.yank ? t * 9 : 0), c = Math.cos(axle), s = Math.sin(axle);
      g.part('hermit/reel', 0, -9, axle);
      const n = Math.round(p.n['wound'] ?? 0);
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * 5.6;
        g.part('hermit/wrap', c * o, -9 + s * o, axle);
      }
    },
  },
  {
    id: 'killick', shadow: 0.9,
    recipes: {
      'prop/gash': (e) => {
        e.satin(S.ellipse(0, 0, 20, 7.4), C.night, 0, { w: 1.7, gloss: 0, shadow: 0.4 });
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * TAU, r = 1 + hash1(i * 5) * 0.4;
          e.line(Math.cos(a) * 18.6, Math.sin(a) * 6.8, Math.cos(a) * 24 * r, Math.sin(a) * 10 * r, 0xb8afc0, { w: 1.3, shadow: 0.3 });
        }
      },
    },
    draw: (g, p) => {
      // Flukes well in, and still humming.
      const thud = Math.max(0, 1 - p.age * 9);
      g.part('prop/gash', 0, 4, 0, 1 + thud * 0.3, 1 + thud * 0.3);
      g.part('mooring/anchor', 0, -5 + thud * 5, 0.16 + wobble(p, 0.12), 1 + thud * 0.12, 0.96 - thud * 0.16);
    },
  },
];

// ------------------------------------------------------------------ the sea

/**
 * One clamshell of the wave, which is how quilters have always drawn the sea. It is going toward +x. Each row is laid over the one
 * in front of it, so that only the leading arc of a shell ever shows.
 */
const SHELL = 27;
const clam = (cloth: Rgb, line: Rgb, crest: boolean): Recipe => (e) => {
  const R = SHELL, arc = (r: number, a0: number, n: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = lerp(-a0, a0, i / n);
      out.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    return out;
  };
  if (crest) {
    // Gathered lace, coming out from under the hem of the denim.
    const lace: number[] = [], n = 77;
    for (let i = 0; i <= n; i++) {
      const a = lerp(-1.5, 1.5, i / n), r = R + 8.4 + 3.6 * Math.abs(Math.sin((i / n) * Math.PI * 6));
      lace.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    e.fabric([...lace, 4, R, 4, -R], { color: 0xe9dfc9, weave: Weave.Lace, pitch: 1.2, puff: 4, lift: 0.9, shadow: 0.8 });
    for (let i = 0; i < 6; i++) {
      const a = lerp(-1.25, 1.25, i / 5), x = Math.cos(a) * (R + 7.6), y = Math.sin(a) * (R + 7.6);
      for (let j = -2; j <= 2; j++) {
        const b = a + j * 0.075;
        e.line(Math.cos(a) * (R + 1), Math.sin(a) * (R + 1), Math.cos(b) * (R + 10.6 - Math.abs(j) * 0.8), Math.sin(b) * (R + 10.6 - Math.abs(j) * 0.8), 0xfbf5e8, { w: 1.4, shadow: 0.4 });
      }
      e.knot(x + Math.cos(a) * 4.6, y + Math.sin(a) * 4.6, 1.5, 0xfffaf0);
    }
  }
  e.fabric([...arc(R, 1.9, 30), -R * 0.6, 0], { color: cloth, weave: Weave.Denim, pitch: 1.55, puff: 11, lift: 1.15, shadow: 0.85 });
  e.chain(arc(R * 0.86, 1.3, 14), crest ? 0xf3ecdc : line, 4.6, { w: 1.55, shadow: 0.4 });
  e.run(arc(R * 0.62, 1.25, 12), line, { w: 1.7, len: 4.6, gap: 2.8, shadow: 0.35 });
  e.run(arc(R * 0.38, 1.2, 8), mix(line, cloth, 0.4), { w: 1.6, len: 4, gap: 2.6, shadow: 0.35 });
  if (crest) for (const [r, q] of [[0.74, -0.5], [0.72, 0.42]] as const) e.sequin(Math.cos(q) * R * r, Math.sin(q) * R * r, 1.7, 0xdfeaf0);
};

const hazards: NonNullable<ArtPack['hazards']> = [
  {
    kind: 'tide',
    recipes: {
      'tide/crest': clam(0x35577f, 0xb9d0dd, true),
      'tide/swell': clam(0x2f4d73, 0x9dbbce, false),
      // Thin water, running off: drawn see-through.
      'tide/sheet': (e) => {
        e.fabric(S.rect(-48, -40.5, 48, 81, 0), { color: 0x41668f, weave: Weave.Silk, puff: 0, gloss: 0.9, shadow: 0, pitch: 3 });
        for (const [x, c] of [[-10, 0xcfe0e6], [-28, 0xa9c4d3], [-42, 0x8fb0c5]] as const) {
          const p: number[] = [];
          for (let i = 0; i <= 20; i++) p.push(x + Math.sin((i / 20) * TAU) * 4, -40 + i * 4);
          e.run(p, c, { w: 1.8, len: 6, gap: 4.6, shadow: 0.2 });
        }
      },
      // What it leaves behind on the cloth for a moment.
      'tide/foam': (e) => {
        for (let i = 0; i < 7; i++) {
          const x = (hash1(i * 3 + 1) - 0.5) * 34, y = (hash1(i * 3 + 2) - 0.5) * 44, r = 2.2 + hash1(i * 3 + 3) * 3.2;
          e.satinPath(S.ellipse(x, y, r, r), 1.7, C.lace, { w: 1, closed: true, shadow: 0.5 });
          if (r > 3.6) e.knot(x, y, 1, 0xfffaf0);
        }
        e.back(S.curve(S.pts(-6, -24, 3, -12, -4, 0, 4, 12, -3, 24)), C.lace, { w: 1.3, len: 3 });
      },
      // Running on ahead of it: three ripples, the nearest longest.
      'tide/ripple': (e) => {
        for (const [x, h, c] of [[8, 26, 0xe9f0ec], [0, 18, 0xc3d6df], [-8, 11, 0xa3bfd0]] as const) e.run(S.curve(S.pts(x - h * 0.24, -h, x, -h * 0.5, x + 3, 0, x, h * 0.5, x - h * 0.24, h)), c, { w: 2.2, len: 6, gap: 4 });
      },
    },
    draw: (g, h, t, w) => {
      const A = w.arena, dx = h.x2, dy = h.y2, half = h.r, cell = A.cell, px = -dy, py = dx, ang = Math.atan2(dy, dx);
      const lat = dx ? A.h : A.w, long = half * 2, STEP = cell / 4, n = Math.round(lat / STEP);
      // The last of it, once the square is mended, simply goes.
      const life = h.dur < 99 ? smoothstep(1, 0.1, h.t / h.dur) : 1;
      const X = (u: number, v: number): number => dx * (u - half) + px * v, Y = (u: number, v: number): number => dy * (u - half) + py * v;
      // Every strip of cloth has its own stretch of sea; between two islands of cloth it goes under and comes up again.
      const lanes: [number, number][][] = [];
      for (let q = 0; q < lat / cell; q++) {
        const v = (q + 0.5) * cell - lat / 2, out: [number, number][] = [];
        for (let c = 0; c < long / cell; c++) {
          if (!A.isFloor(...A.cellAt(X((c + 0.5) * cell, v), Y((c + 0.5) * cell, v)))) continue;
          const l = out[out.length - 1];
          if (l && Math.abs(l[1] - c * cell) < 1) l[1] = (c + 1) * cell;
          else out.push([c * cell, (c + 1) * cell]);
        }
        lanes.push(out);
      }
      const lane = (v: number): [number, number][] => lanes[clamp(Math.floor((v + lat / 2) / cell), 0, lanes.length - 1)]!;
      const holes = w.tears.filter((q) => q.open && !q.dead && q.gape > 0.15);
      /** It drains away round a tear, and goes thin over anything chalked: it may not hide what matters. */
      const thin = (x: number, y: number): number => {
        let a = life;
        for (const q of holes) {
          const c = Math.cos(q.ang), n = Math.sin(q.ang), lx = Math.abs((x - q.x) * c + (y - q.y) * n) - q.len / 2, ly = Math.abs((y - q.y) * c - (x - q.x) * n);
          if (lx < 26) a = Math.min(a, smoothstep(24, 46, Math.max(ly, lx + 24)));
        }
        for (const q of w.chalks) {
          const d = q.kind === 'line' ? Math.sqrt(segDist2(x, y, q.x, q.y, q.x2, q.y2)) - q.w / 2 : Math.hypot(x - q.x, y - q.y) - q.r;
          if (d < 16) a = Math.min(a, 0.42 * life);
        }
        return a;
      };
      /** One cloth, washed two different numbers of times. */
      const wash = (k: number, i: number, a: number): { a: number; r?: number; g?: number; b?: number } => (k === 0 || (k + i) % 2 ? { a } : { a, r: 1.24, g: 1.2, b: 1.16 });
      /** The sea with its front at `f`: rows of shells from the crest back, over the hem on both sides. */
      const sea = (f: number, rows: number, amp: number): void => {
        for (let i = 0; i < n; i++) {
          // It has some height: shade under the lip of it.
          const v = (i + 0.5) * STEP - lat / 2;
          for (const [a, b] of lane(v)) if (f > a - 10 && f < b) g.b.shadow('blob', g.x + X(f + 20, v), g.y + Y(f + 20, v), { rot: ang, sx: 1.6, sy: 4.2 }, 0.3 * amp * life, 3);
        }
        for (let k = 0; k < rows; k++) for (let i = 0; i < n + (k % 2 ? 1 : 0); i++) {
          const v = (i + (k % 2 ? 0 : 0.5)) * STEP - lat / 2;
          const swell = (Math.sin(v * 0.021 + t * 2.3 - k * 0.5) * 11 + Math.sin(v * 0.049 - t * 1.6 - k * 0.7) * 6) * amp;
          for (const [a, b] of lane(clamp(v, -lat / 2 + 2, lat / 2 - 2))) {
            const u = f - k * 21 + swell - SHELL * 0.7;
            if (u < a - 78 || u > b + 24) continue;
            // Rises outside the hem on one side, pours over it on the other.
            const over = clamp01((u - b + 26) / 48), out = clamp01((a - u) / 78), at = Math.min(u, b - 16 + over * 12);
            const fade = (1 - over ** 2) * (1 - out) * (k >= rows - 2 && rows > 3 ? (rows - k) * 0.36 : 1) * thin(X(at, v), Y(at, v));
            if (fade < 0.02) continue;
            const s = 1 + 0.07 * Math.sin(t * 3.1 + i * 1.9 + k);
            g.part(k === 0 ? 'tide/crest' : 'tide/swell', X(at, v), Y(at, v), ang, s * (1 - over * 0.6), s, wash(k, i, fade));
          }
        }
      };
      // Tacked in gold on the cloth: who is coming, and just where they will be put down.
      const row = HAULS.get(h), soon = h.data < 0 ? clamp01(1 - h.arm / TIDE.warn) : 1;
      if (row && soon > 0) for (const [i, q] of row.row.entries()) {
        if (q.off) continue;
        const x = X(row.drop, q.v), y = Y(row.drop, q.v) - 4, o = { a: smoothstep(0.1, 0.55, soon) * (0.4 + 0.16 * Math.sin(t * 6 - i * 0.8)), r: 1, g: 0.78, b: 0.42, fade: 1, glow: 0.3 };
        if (row.id === 'starfish') g.part('starfish/body', x, y, 0.2 * i, 0.94, 0.94, o);
        else {
          g.part('sprat/tail', x - dx * 13.4, y - dy * 13.4, ang, 1, 1, o);
          g.part('sprat/body', x, y, ang, 1, 1, o);
        }
      }
      if (h.data < 0) {
        const k = clamp01(1 - h.arm / TIDE.warn);
        if (h.arm > TIDE.warn) return;
        // It fills up against the hem it is going to come over, and laps, further each time; and ripples run the way it will go.
        const lap = Math.max(0, Math.sin(k * Math.PI * 5 - 0.6)), reach = lerp(-34, 4, smoothstep(0, 0.4, k)) + lap * lerp(8, 30, k);
        for (let i = 0; i < n; i += 4) {
          const v = (i + 2) * STEP - lat / 2;
          for (const [a, b] of lane(v)) for (let q = a + 40; q < b; q += cell) {
            const o = (t * 74 + hash1(i * 13 + q) * cell) % cell;
            g.part('tide/ripple', X(q - 40 + o, v), Y(q - 40 + o, v), ang, 1, 1, { a: Math.sin((o / cell) * Math.PI) * smoothstep(0, 0.35, k) * 0.62 * life });
          }
        }
        const starts = new Set(lanes.flatMap((l) => l.map(([a]) => a)));
        // Something is coming in on it, just there. They can hardly wait.
        for (const [i, q] of (row?.row ?? []).entries()) {
          const s = (t * 1.5 + i * 0.29) % 1, z = Math.sin(s * Math.PI), u = q.from - 30 + s * 34, x = X(u, q.v), y = Y(u, q.v) - z * 30, a = smoothstep(0.05, 0.3, k) * smoothstep(0, 0.12, s) * smoothstep(1, 0.86, s);
          if (row!.id === 'starfish') {
            g.part('starfish/body', x, y, t * 7 + i, 0.92, 0.92, { a });
            g.part('starfish/eye', x, y, 0, 0.92, 0.92, { a });
          } else {
            const r = ang + (dx ? Math.sign(dx) * (s - 0.5) * 2 : 0), c = Math.cos(r), m = Math.sin(r);
            g.part('sprat/tail', x - c * 13.4, y - m * 13.4, r + Math.sin(t * 30 + i) * 0.5, 1, 1, { a });
            g.part('sprat/body', x, y, r, 1, 1, { a });
          }
        }
        for (const a of starts) hem(a + reach, a);
        return;
      }
      const f = h.data;
      for (let i = 0; i < n / 2; i++) {
        const v = (i + 0.5) * STEP * 2 - lat / 2;
        for (const [a, b] of lane(v)) {
          // foam, going in as it goes out
          for (let q = a + 26; q < b - 10; q += 52) {
            const age = f - q;
            if (age < 60 || age > 460) continue;
            const j = hash2(i * 7 + 3, Math.round(q));
            g.part('tide/foam', X(q + j * 20, v + (j - 0.5) * 30), Y(q + j * 20, v + (j - 0.5) * 30), ang + (j - 0.5) * 0.8, 0.8 + j * 0.5, 0.8 + j * 0.5, { a: (1 - age / 460) ** 1.4 * 0.95 * life });
          }
          for (let k = 0; k < 5; k++) {
            const hi = Math.min(b, f - 70 - k * 46), lo = Math.max(a, f - 116 - k * 46);
            if (hi - lo > 2) g.part('tide/sheet', X(hi, v), Y(hi, v), ang, (hi - lo) / 48, 1, { a: 0.6 * (1 - k / 5) * life });
          }
        }
      }
      sea(f, 6, 1);
      /** The sea standing at one particular hem. */
      function hem(at: number, a0: number): void {
        for (let k = 0; k < 3; k++) for (let i = 0; i < n + (k % 2 ? 1 : 0); i++) {
          const v = (i + (k % 2 ? 0 : 0.5)) * STEP - lat / 2;
          if (!lane(clamp(v, -lat / 2 + 2, lat / 2 - 2)).some(([a]) => a === a0)) continue;
          const u = at - k * 21 - SHELL * 0.7 + Math.sin(v * 0.05 + t * 3 - k * 0.6) * 4, fade = (1 - clamp01((a0 - u) / 74)) * (1 - k * 0.2) * life;
          if (fade > 0.02) g.part(k === 0 ? 'tide/crest' : 'tide/swell', X(u, v), Y(u, v), ang, 1, 1, wash(k, i, fade));
        }
      }
    },
  },
  {
    // The Mooring going round for you instead of for himself.
    kind: 'whirl',
    recipes: {},
    draw: (g, h, t) => {
      const a = Math.atan2(h.y2 - h.y, h.x2 - h.x);
      for (let i = 1; i < 9; i++) {
        const b = a - h.data * i * 0.27;
        g.part('sprat/dash', Math.cos(b) * h.r, Math.sin(b) * h.r, b + (h.data * Math.PI) / 2, 2.6 - i * 0.12, 2.4 - i * 0.16, { a: (1 - i / 9) * 0.6 });
      }
      void t;
    },
  },
  {
    // Bird's-eye view, as it were.
    kind: 'opinion',
    recipes: {
      'gull/splat': (e) => {
        const p: number[] = [], n = 13;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          p.push(Math.cos(a) * 13, Math.sin(a) * 10.4);
          const b = a + TAU / n / 2, r = 17 + hash1(i * 11) * 13;
          p.push(Math.cos(b) * r, Math.sin(b) * r * 0.8);
        }
        e.fabric(S.blob(p, 3), { color: 0xc9c1b4, weave: Weave.Felt, puff: 4, lift: 0.9, shadow: 0.5 });
        e.paint(S.ellipse(1, -1, 8, 6), (_x, _y, r) => mix(0xb9c3c9, 0x6f7a86, r), (x, y) => Math.atan2(y, x) + 1.3, { w: 1.4, len: 5 });
        for (let i = 0; i < 5; i++) e.knot(Math.cos(i * 2.2) * 30, Math.sin(i * 2.2) * 23, 1.6, 0xc9c1b4);
      },
    },
    draw: (g, h) => {
      const fall = h.data > 0 ? clamp01((h.t - h.data * 0.42) / (h.data * 0.58)) : 1;
      if (fall < 1) {
        if (fall > 0) g.part('shot/seedpearl', 0, -150 * (1 - fall * fall), 0, 0.62, 0.9 + fall * 0.5, { glow: 0.4 });
        return;
      }
      const k = clamp01((h.t - 0.64) * 9), left = h.dur - h.t;
      g.part('gull/splat', 0, 0, h.id * 1.7, spring(k, 2.4) * 0.95, spring(k, 2.4) * 0.9, { a: clamp01(left / 1.8) * 0.88 });
    },
  },
  {
    kind: 'crate-bits',
    recipes: { 'bits/plank': (e) => void e.fabric(S.pts(-11, -3, 9, -3.4, 12, 1, 7, 3.4, -11, 3), { color: 0xc4a476, weave: Weave.Corduroy, pitch: 0.8, angle: Math.PI / 2, puff: 2.4, lift: 1, shadow: 0.7 }) },
    draw: (g, h) => {
      const k = h.t / h.dur, e = 1 - (1 - k) ** 3;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + hash1(h.id + i) * 0.7, r = (34 + hash1(h.id * 3 + i) * 48) * e, z = Math.sin(Math.min(1, k * 1.5) * Math.PI) * (20 + hash1(i + h.id * 7) * 26);
        g.part('bits/plank', Math.cos(a) * r, Math.sin(a) * r * 0.8 - z, a + e * (6 + i), 0.85, 0.85, { a: k > 0.7 ? (1 - k) / 0.3 : 1 });
      }
    },
  },
  {
    kind: 'pot-bits',
    recipes: { 'bits/hoop': (e) => void e.satinPath(S.arc(0, 0, 11, 11, 0.4, 2.7, 10), 2.8, 0xc39a63, { w: 1.3 }) },
    draw: (g, h) => {
      const k = h.t / h.dur, e = 1 - (1 - k) ** 3;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + hash1(h.id + i) * 0.7, r = (26 + hash1(h.id * 3 + i) * 44) * e, z = Math.sin(Math.min(1, k * 1.5) * Math.PI) * (18 + hash1(i + h.id * 7) * 24);
        g.part(i % 2 ? 'bits/hoop' : 'bits/plank', Math.cos(a) * r, Math.sin(a) * r * 0.8 - z, a + e * (5 + i), 0.72, 0.72, { a: k > 0.7 ? (1 - k) / 0.3 : 1 });
      }
    },
  },
];

// ------------------------------------------------------------------ what comes up when it is mended

const extra: Record<string, Recipe> = {
  // Sea pinks.
  'deco/thrift': (e) => {
    for (const [x, y] of [[-6, -9], [1, -13], [7, -8]] as const) {
      e.stem(S.curve(S.pts(x * 0.3, 8, x * 0.7, 0, x, y)), 0x6f9478, { w: 1.5 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        e.knot(x + Math.cos(a) * 2.9, y + Math.sin(a) * 2.5, 1.9, i % 2 ? 0xe5b3bf : 0xd793a6);
      }
      e.knot(x, y, 2, 0xf3d9dc);
    }
    for (const a of [2.5, 2.1, 0.9, 0.5]) e.satin(S.leaf(0, 7, 10, 2.6, a), 0x7fa58a, a, { w: 1.2 });
  },
  'deco/shell': (e) => {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * (0.08 + (0.84 * i) / (n - 1));
      e.satin(S.leaf(0, 7, 16 - Math.abs(i - 4) * 0.7, 4.4, a, 0.82), i % 2 ? 0xf0dcc4 : 0xe3bfa8, a + 1.57, { w: 1.3 });
    }
    e.satin(S.pts(-6, 6, 6, 6, 4, 10, -4, 10), 0xe3bfa8, 0, { w: 1.3 });
  },
  'deco/star': (e) => {
    const s = S.blob(S.star(0, 0, 13, 5.4, 5), 3);
    e.fabric(s, { color: 0xe0b873, weave: Weave.Felt, puff: 5, lift: 1, shadow: 0.7 });
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i / 5) * TAU;
      for (const r of [3, 6, 9]) e.knot(Math.cos(a) * r, Math.sin(a) * r, 0.95, 0xf6e6c0, { shadow: 0.2 });
    }
  },
  'deco/samphire': (e) => {
    e.sprig(S.curve(S.pts(-10, 8, -3, 2, 3, -5, 11, -9)), 0x5f8f80, 0x86b3a0, { leafLen: 9, every: 6, w: 1.7 });
  },
};

export const HARBOUR_ART: ArtPack = {
  creatures: [limpetArt, spratArt, starfishArt, oysterArt, gullArt, anglerArt, doilyArt, congerArt, humpArt, hermitArt, bareArt, mooringArt],
  props, hazards, extra,
  shots: [{
    // Seed pearls: what the good dresses had round the neck.
    kind: 'seedpearl', turn: 'none', r: 7,
    recipe: (e) => {
      e.fabric(S.ellipse(0, 0, 7, 7), { color: 0xb9cde0, weave: Weave.Silk, puff: 7, lift: 1.2, gloss: 1, shadow: 0.7 });
      e.bead(0, 0, 6.2, 0xe6f1fa);
      e.bead(-2, -2.2, 1.7, 0xffffff, { shadow: 0 });
    },
  }],
};
