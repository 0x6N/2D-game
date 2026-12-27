// The company, the scenery and the lights. Creatures are plum, pewter and bone; anything you have won over goes into colour.
import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { TAU, clamp, clamp01, damp, dist, lerp, smoothstep } from '../../core/math.ts';
import { hash1, noise1 } from '../../core/rng.ts';
import type { ArtPack, CreatureArt, HazardArt, PropArt } from './types.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import type { Rig } from '../../view/rigs.ts';
import type { Hazard } from '../../sim/types.ts';
import type { World } from '../../sim/world.ts';
import type { Enemy } from '../../sim/ents.ts';
import { FRAY, eye } from '../fray.ts';
import { HEART, LENS, LIFT, REACH, SPREAD, THUD, ribbonAt, watched } from '../../content/enemies/theatre.ts';
import { FALL, PANE, SPOT, TALL, WIDE } from '../../content/biomes/theatre.ts';

const P = {
  ink: 0x2b2438, black: 0x221c2c, dusk: 0x4b4562, violet: 0x5b4a73, plum: 0x6d3f63, lilac: 0xa79bc0, grey: 0x8d879b, stone: 0xb4acb8,
  bone: 0xd9d0c0, linen: 0xc3b8b0, pewter: 0x9aa3b5, brass: 0x94814f, wood: 0xa48f76, rope: 0xa8956c, ice: 0xd3ecfb, chalk: 0xe4f4ff,
} as const;

const jig = (t: number, f: number, a: number): number => Math.sin(t * f) * a;
/** 0..1 quickly, then stays. */
const up = (t: number, rate: number): number => 1 - Math.exp(-t * rate);
/** Overshoots once on the way to 1. */
const pop = (t: number, d: number): number => {
  const k = clamp01(t / d) - 1;
  return 1 + 2.7 * k * k * k + 1.7 * k * k;
};
/** Draws `name` along a line every `step` units. */
const along = (g: Rig, name: string, ax: number, ay: number, bx: number, by: number, step: number, f?: (u: number, i: number) => [dx: number, dy: number, rot: number, a: number], glow = 0): void => {
  const L = dist(ax, ay, bx, by), n = Math.max(1, Math.round(L / step)), a = Math.atan2(by - ay, bx - ax);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, o = f?.(u, i);
    g.part(name, lerp(ax, bx, u) + (o?.[0] ?? 0), lerp(ay, by, u) + (o?.[1] ?? 0), a + (o?.[2] ?? 0), L / n / step, 1, glow || (o && o[3] < 1) ? { a: o ? o[3] : 1, glow } : undefined);
  }
};

// ------------------------------------------------------------------ Sequin

const sequin: CreatureArt = {
  id: 'sequin', colors: [0x7d8fb8, 0x8f7ab0, 0xb9c3dc, 0x5b4a73], shadow: 0.8,
  recipes: {
    'sequin/disc': (e) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        e.sequin(Math.cos(a) * 11, Math.sin(a) * 11, 3.5, i % 2 ? 0xb49ad6 : 0x84c0c8, { shadow: 0.5 });
      }
      e.fabric(S.ellipse(0, 0, 10, 10), { color: 0xb9c4e6, weave: Weave.Silk, puff: 6, lift: 1.25, gloss: 1, shadow: 0.6, pitch: 0.7 });
      e.back(S.arc(0, 0, 7.8, 7.8, -2.8, -0.5), 0xf3f6fd, { w: 1.4, gloss: 1 });
      e.back(S.arc(0, 0, 7.8, 7.8, 0.6, 2.3), 0x8791b8, { w: 1.2, gloss: 1 });
      eye(e, -3.6, -0.4, 1.9);
      eye(e, 3.6, -0.4, 1.9);
      e.stem(S.curve(S.pts(-2.6, 4.2, 0, 5.8, 2.6, 4.2)), P.ink, { w: 1.3 });
    },
    // Five feathers in a fan, each with somewhere better to be.
    'sequin/plume': (e) => {
      for (const [i, a] of [[0, -1.05], [4, 1.05], [1, -0.55], [3, 0.55], [2, 0]] as const) {
        const L = 15 - Math.abs(a) * 3, x1 = Math.sin(a) * L, y1 = -Math.cos(a) * L, c = i % 2 ? 0xd9cfe8 : 0xf3eef6;
        e.paint(S.blob(S.pts(0, 0, x1 * 0.5 - Math.cos(a) * 2.6, y1 * 0.5 - Math.sin(a) * 2.6, x1 - Math.cos(a) * 3.2, y1 - Math.sin(a) * 3.2, x1 * 1.16, y1 * 1.16, x1 + Math.cos(a) * 3.2, y1 + Math.sin(a) * 3.2, x1 * 0.5 + Math.cos(a) * 2.6, y1 * 0.5 + Math.sin(a) * 2.6), 5),
          (x, y, r) => mix(c, 0x8f82ac, clamp01(1 - Math.hypot(x, y) / 13) * 0.9 + (r - 0.5) * 0.3), (x) => a - 1.57 + x * 0.05, { w: 1.5, len: 5, gloss: 0.3, shadow: 0.45 });
        e.knot(x1 * 1.1 + Math.cos(a) * 1.6, y1 * 1.1 + Math.sin(a) * 1.6, 1.7, c);
      }
      e.knot(0, -0.6, 2.4, 0x7d6aa6);
      e.bead(0, -0.8, 1.2, 0xc7ccd8);
    },
    'sequin/leg': (e) => {
      e.satinPath(S.pts(0, 0, 0, 8.6), 3, 0xe3dbe6, { w: 1.2 });
      e.satinPath(S.curve(S.pts(-0.4, 8, 1, 10, 5, 10.4)), 3.2, 0x463a5c, { w: 1.2 });
    },
  },
  rig: (g, e, t) => {
    const on = e.anim === 'skip', ready = e.anim === 'ready' ? up(e.animT, 8) : 0, kick = e.anim === 'kick', rest = e.anim === 'rest';
    // One glint goes down the whole line, and the kicks are in time with it.
    const s = (e.n['s'] ?? 0) / 150, beat = t * 2.6 - s * 2.2, ph = beat - Math.floor(beat);
    const spin = ready > 0 ? e.animT * 26 : kick ? 0 : e.strung ? 0 : on && ph < 0.24 ? (ph / 0.24) * TAU : 0;
    const c = Math.cos(spin), sx = Math.abs(c) < 0.16 ? 0.16 : c, step = Math.sin(beat * Math.PI), hop = on ? Math.abs(step) * 4 : 0;
    const y = -11 - hop - ready * 5 - (kick ? 7 : 0) + (rest ? 4 : 0), tilt = kick ? 0.5 : jig(t + e.id, 5, 0.05);
    const l = kick ? -1.5 : on ? Math.max(0, step) * -1.5 : 0.12, r = kick ? -1.15 : on ? Math.max(0, -step) * -1.5 : -0.12;
    g.part('sequin/leg', -3.4, y + 9, l, 1, 1);
    g.part('sequin/leg', 3.4, y + 9, r, 1, 1);
    g.part('sequin/plume', -1, y - 9.5, -0.25 + tilt + step * (on ? 0.22 : 0.05) - (kick ? 0.6 : 0), 1, 1 + hop * 0.02);
    g.part('sequin/disc', 0, y, tilt, sx * (1 + ready * 0.12), 1 + ready * 0.12, { ...g.base, glow: 0.07 + ready * 0.35 + (Math.abs(sx) < 0.6 ? 0.35 : 0) });
  },
};

// ------------------------------------------------------------------ Wig

/** Rolls of hair, laid like sausages. */
const roll = (e: Emb, x: number, y: number, len: number, r: number, a: number, c: (k: number) => Rgb): void => {
  const dx = Math.cos(a) * len * 0.5, dy = Math.sin(a) * len * 0.5;
  e.satinPath(S.pts(x - dx, y - dy, x + dx, y + dy), (t) => r * 2 * (0.72 + 0.28 * Math.sin(t * Math.PI)), (px, py, q) => c(0.5 + ((px - x) * -Math.sin(a) + (py - y) * Math.cos(a)) / (r * 2) + (q - 0.5) * 0.3), { w: 1.7, slant: 0.5, gloss: 0.4 });
};
const POWDER = ramp([[0, 0xf4f0f4], [0.5, 0xcfc8d6], [1, 0x978da6]]), RAVEN = ramp([[0, 0x7a6c94], [0.5, 0x4a3f62], [1, 0x2b2438]]), ASH = ramp([[0, 0xe6dcc8], [0.5, 0xb8aa9a], [1, 0x85786f]]);

const WIGS: Recipe[] = [
  // For the bench, or Mozart.
  (e) => {
    e.paint(S.blob(S.pts(-17, 5, -16, -9, -8, -18, 8, -18, 16, -9, 17, 5, 11, 1, 7, -4, 0, -5, -7, -4, -11, 1), 6), (_x, y, r) => POWDER((y + 19) / 26 + (r - 0.5) * 0.35), (x, y) => Math.atan2(y - 6, x) + 1.57, { w: 2.4, len: 9, spacing: 1.7 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) roll(e, s * (15.6 - i * 0.5), 2 + i * 6.2, 11, 3.7, s * -0.12, POWDER);
    roll(e, 0, -7.6, 22, 3.4, 0, POWDER);
    roll(e, 0, -13.2, 18, 3.4, 0, POWDER);
    for (const s of [-1, 1]) e.satin(S.blob(S.pts(0, -18, s * 6.4, -21.4, s * 6.4, -14.8), 4), P.ink, s * 0.3, { w: 1.4, gloss: 0.8 });
    e.knot(0, -18, 1.9, P.violet);
  },
  // The second Mrs Somebody.
  (e) => {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = s * (15.4 - i * 3.4), y0 = 1 + i * 1.5;
      for (let j = 0; j < 4; j++) e.satinPath(S.pts(x - 3.1, y0 + j * 5.4 - 1.2, x + 3.1, y0 + j * 5.4 + 1.6), 4.6, (_x, _y, r) => RAVEN(0.25 + (i % 2) * 0.2 + r * 0.5), { w: 1.6, gloss: 0.8 });
    }
    e.paint(S.blob(S.pts(-18, 6, -17, -8, -8, -18.5, 8, -18.5, 17, -8, 18, 6, 11, 2, 7, -3, 0, -6, -7, -3, -11, 2), 6), (_x, y, r) => RAVEN((y + 18) / 30 + (r - 0.5) * 0.4), (x, y) => (x < 0 ? 2.25 : 0.9) - x * 0.012 + y * 0.005, { w: 2.6, len: 12, spacing: 1.8, gloss: 0.8 });
    e.stem(S.pts(0, -16, 0, -7), 0x2b2438, { w: 1.1 });
    e.flower(10, -9, 5, 0xd9cfe4, 0x9aa3b5, 6);
  },
  // Plaits. Third peasant from the left.
  (e) => {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) for (const k of [-1, 1]) e.satin(S.leaf(s * 14.6 - k * 3.2, 3 + j * 5.2, 8, 5, k > 0 ? 0.55 : Math.PI - 0.55), (_x, _y, r) => ASH(0.2 + r * 0.6), k > 0 ? 1.1 : 2.1, { w: 1.5 });
      e.satinPath(S.pts(s * 14.6 - 3.4, 24.4, s * 14.6 + 3.4, 24.4), 3.4, 0x7d6aa6, { w: 1.3 });
      e.paint(S.ellipse(s * 14.6, 28.4, 3, 3.6), (_x, _y, r) => ASH(r), () => 1.57, { w: 1.5, len: 5 });
    }
    e.paint(S.blob(S.pts(-17.6, 6, -17, -8, -8, -18, 8, -18, 17, -8, 17.6, 6, 11.4, 1, 7, -3.6, 0, -4.4, -7, -3.6, -11.4, 1), 6), (_x, y, r) => ASH((y + 18) / 28 + (r - 0.5) * 0.4), (x) => 1.57 + x * 0.075, { w: 2.5, len: 11, spacing: 1.8 });
    e.satinPath(S.curve(S.pts(-16.4, -4, 0, -12.6, 16.4, -4)), 3.4, 0x7d6aa6, { w: 1.4 });
    e.flower(-9, -9, 4, 0xe0d6ea, 0x9aa3b5, 5);
  },
];

/** The wig somebody is wearing: `x, y` is the crown of the head. */
const crown = (g: Rig, e: Enemy, w: World, x: number, y: number, rot = 0, s = 1): void => {
  if (!e.n['wig']) return;
  const on = pop(w.t - (e.n['wigT'] ?? 0), 0.25);
  g.part(`wig/${e.n['style'] ?? 0}`, x, y - (1 - on) * 14, rot, s * (1.2 - on * 0.2), s * on);
};

const wig: CreatureArt = {
  id: 'wig', colors: [0xcfc8d6, 0x4a3f62, 0xb8aa9a, 0x978da6], shadow: 1,
  recipes: {
    'wig/0': WIGS[0]!, 'wig/1': WIGS[1]!, 'wig/2': WIGS[2]!,
    'wig/dark': (e) => {
      e.satin(S.blob(S.pts(-13, 6, -11, -4, 0, -7, 11, -4, 13, 6, 0, 10), 6), 0x1b1427, 0, { w: 2, gloss: 0.05 });
      e.bead(-4, 1.4, 2.1, FRAY.eye, { shadow: 0 });
      e.bead(4, 1.4, 2.1, FRAY.eye, { shadow: 0 });
    },
  },
  rig: (g, e, t) => {
    const a = e.anim, k = e.animT, air = (e.n['air'] ?? 0) + (a === 'pounce' ? 0.5 : 0), run = a === 'scuttle' ? 1 : 0, ph = t * 17 + e.id;
    const sq = a === 'ready' ? up(k, 9) * 0.24 : a === 'rest' ? Math.exp(-k * 5) * 0.25 : 0, wag = Math.sin(ph) * 0.13 * run + jig(t + e.id, 2.2, 0.03), y = -7 - Math.abs(Math.sin(ph)) * 3 * run - air * 26 + sq * 9;
    g.part('wig/dark', 0, y + 3, wag * 0.6, 1 + sq, 1 - sq);
    g.part(`wig/${e.n['style'] ?? 0}`, 0, y, wag, 1 + sq + Math.sin(ph * 0.5) * 0.05 * run, 1 - sq * 0.9 + air * 0.12);
  },
};

// ------------------------------------------------------------------ Paper Dove

const page = (e: Emb, p: S.Shape, dark = 0): void => void e.fabric(p, { color: mix(0xefe9dd, 0xb3abb8, dark), weave: Weave.Felt, pitch: 1.4, puff: 3.4, lift: 0.75, shadow: 0.6 });

const dove: CreatureArt = {
  id: 'dove', colors: [0xefe9dd, 0xb3abb8, 0x8d879b],
  recipes: {
    'dove/body': (e) => {
      page(e, S.pts(-21, -5, -8, -3, -10, 5), 0.35);
      page(e, S.pts(-12, 1, 3, -7, 13, -9, 9, 2, -2, 8));
      page(e, S.pts(-4, 7, 9, 2, 4, 9), 0.4);
      page(e, S.pts(9, -13, 17, -11, 12, -3, 6, -5));
      e.satin(S.pts(16, -11.6, 23, -8.6, 15.4, -7.6), 0x8f7f86, 0.2, { w: 1.2 });
      e.bead(12.4, -9.4, 1.9, FRAY.eye);
      for (let i = 0; i < 3; i++) e.run(S.pts(-6 + i * 1.5, -0.6 + i * 2.4, 6, -4.6 + i * 2.8), 0x857b98, { w: 0.9, len: 2, gap: 0.9, shadow: 0 });
    },
    // Hinged at the shoulder, up and back.
    'dove/wing': (e) => {
      page(e, S.pts(-7, 2, 7, 1, 5, -13, -7, -29, -13, -22), 0.06);
      page(e, S.pts(-7, 2, -13, -22, -19, -13), 0.34);
      e.back(S.pts(5, -1, -9, -25), 0xb3abb8, { w: 1.1 });
      for (let i = 0; i < 4; i++) e.run(S.pts(-7 + i * 0.7, -4 - i * 4, 3 - i * 2.1, -4 - i * 4.6), 0x857b98, { w: 0.9, len: 2, gap: 0.9, shadow: 0 });
    },
    // Thrown from the gods.
    'dove/dart': (e) => {
      page(e, S.pts(-17, -9, 24, 0, -13, 0), 0.05);
      page(e, S.pts(-17, 9, 24, 0, -13, 0), 0.3);
      page(e, S.pts(-15, -2.4, 24, 0, -15, 2.4), 0.55);
      for (let i = 0; i < 3; i++) e.run(S.pts(-13 + i * 3, -6 + i * 1.2, 4 + i * 3, -3.4 + i * 0.8), 0x857b98, { w: 0.9, len: 2, gap: 0.9, shadow: 0 });
      e.bead(9, -1.4, 1.6, FRAY.eye);
    },
    'dove/foot': (e) => {
      e.line(0, 0, 0, 5, 0x857b98, { w: 1.2 });
      for (const k of [-2.4, 0, 2.4]) e.line(0, 5, k, 7.4, 0x857b98, { w: 1 });
    },
  },
  rig: (g, e, t) => {
    const a = e.anim, k = e.animT;
    if (a === 'dart' || (a === 'fold' && k > 0.34)) {
      const s = a === 'fold' ? pop(k - 0.34, 0.2) : 1;
      g.flip = 1;
      g.part('dove/dart', a === 'fold' ? jig(t, 50, 1.2) : 0, -18, e.face, 1.12 * s, (Math.cos(e.face) < 0 ? -1 : 1) * 1.12 * s);
      return;
    }
    if (a === 'perch') {
      const land = Math.exp(-k * 6), coo = Math.max(0, Math.sin(t * 2.1 + e.id * 1.7)) ** 6, y = -15 + land * -10;
      for (const s of [-3, 2]) g.part('dove/foot', s, y + 7, 0, 1, 1);
      g.part('dove/wing', -1, y - 1, -0.95 + land * 0.7 * Math.sin(t * 40), 0.62, 0.72);
      g.part('dove/body', 0, y, 0.04 + coo * 0.16, 1, 1 + coo * 0.06);
      g.part('dove/wing', 0, y + 1, -1.15 + land * 0.9 * Math.sin(t * 40), 0.66, 0.76);
      return;
    }
    const f = Math.sin(t * (a === 'fold' ? 30 : 15) + e.id), y = -24 - f * 3.4, gather = a === 'fold' ? k / 0.34 : 0;
    g.part('dove/wing', 1, y - 1, 0.35, 0.9, (0.25 + f * 0.75) * (1 - gather * 0.7));
    g.part('dove/body', 0, y, -0.06 + f * 0.05 + gather * 0.3);
    g.part('dove/wing', -2, y + 1, 0.05, 1, (0.2 + f * 0.85) * (1 - gather * 0.7));
  },
};

// ------------------------------------------------------------------ Understudy

const wool = ramp([[0, 0xb9b0c8], [0.5, 0x857b98], [1, 0x4d4462]]);

const understudy: CreatureArt = {
  id: 'understudy', colors: [0x857b98, 0x6a6480, P.bone, 0x4d4462],
  recipes: {
    'under/head': (e) => {
      e.paint(S.blob(S.pts(-19, 2, -17, -13, 0, -21, 17, -13, 19, 2, 15, 13, 0, 11, -15, 13)), (_x, y, r) => wool(0.5 + (y + 10) / 40 + (r - 0.5) * 0.3), (x) => Math.PI / 2 + x * 0.03, { w: 3, len: 13, spacing: 2.6 });
      // Nobody in particular.
      e.fabric(S.blob(S.pts(-15, 1, -13, -10, 0, -15, 13, -10, 15, 1, 10, 11.5, 0, 14.5, -10, 11.5)), { color: 0x3f374f, weave: Weave.Felt, puff: 12, lift: 0.9, shadow: 0.5 });
      e.bead(-5.6, 0.6, 2.7, FRAY.eye, { shadow: 0.1 });
      e.bead(5.6, 0.6, 2.7, FRAY.eye, { shadow: 0.1 });
      const lock = (x0: number, y0: number, x1: number, y1: number, w: number, k: number): void =>
        void e.satinPath(S.curve(S.pts(x0, y0, (x0 + x1) / 2 + k, (y0 + y1) / 2, x1, y1)), (t) => w * (1 - t * 0.75), (_x, y, r) => wool(0.1 + (y + 18) / 26 + (r - 0.5) * 0.25), { w: 1.7, slant: 1.4 });
      lock(1, -18, -15, -1, 8, -4);
      lock(1, -18, 15.5, -2, 8, 4);
      lock(0, -18, -6, -8, 7, -1.5);
      lock(1, -18, 6, -8, 7, 1.5);
    },
    // Paper, painted in a hurry, to look like somebody you know.
    'under/mask': (e) => {
      e.satinPath(S.pts(2, 10, 5, 29), 3, 0x7a6a5c, { w: 1.3 });
      const m = S.blob(S.pts(-15.5, 0, -13.5, -11, 0, -16, 13.5, -11, 15.5, 0, 10.5, 12, 0, 15.5, -10.5, 12), 5);
      e.fabric(m, { color: 0xe6dccb, weave: Weave.Felt, puff: 6, lift: 0.9, shadow: 0.75 });
      e.back(S.offset(m, -1.2), 0xb7a892, { w: 1, closed: true });
      for (const s of [-1, 1]) e.satin(S.ellipse(s * 9.4, 6.2, 3.4, 2.4), 0xc79aa6, 0.35, { w: 1.1, shadow: 0.1, gloss: 0.2 });
      e.satin(S.ellipse(-6, 0.4, 4, 4), P.ink, 0.6, { w: 1.2, gloss: 0.3 });
      e.satin(S.ellipse(6.2, 0.2, 4.4, 4.4), 0x6c86ac, 0.6, { w: 1.2, gloss: 0.3 });
      e.line(4.6, -1.4, 7.8, 1.8, P.bone, { w: 1.1 });
      e.line(7.8, -1.4, 4.6, 1.8, P.bone, { w: 1.1 });
      e.back(S.curve(S.pts(-4, 7.8, 0, 9.8, 4.2, 7.6)), 0x8a5a66, { w: 1.4, len: 2 });
      // hair, in crayon
      for (let i = 0; i < 9; i++) e.line(-11 + i * 2.8, -9.5 - Math.sin((i / 8) * 3.14) * 4.4, -12 + i * 3 + (i - 4) * 0.4, -5 - Math.sin((i / 8) * 3.14) * 3.4, 0x9b7f92, { w: 1.8, gloss: 0.1 });
    },
    'under/knot': (e) => {
      e.paint(S.ellipse(0, -6, 8, 7.2), (_x, y, r) => wool(0.05 + (y + 13) / 18 + (r - 0.5) * 0.3), (x, y) => Math.atan2(y + 6, x) + 1.5, { w: 2.3, len: 9, spacing: 1.9 });
      e.satinPath(S.pts(-5, 0.4, 5, 0.4), 3.2, 0x4d4462, { w: 1.4 });
    },
    'under/body': (e) => {
      const c = S.blob(S.pts(-7.5, -11, 7.5, -11, 11, 2, 13, 11, 0, 13.5, -13, 11, -11, 2), 5);
      e.fabric(c, { color: 0x6f6888, weave: Weave.Denim, puff: 8, lift: 0.85, shadow: 0.6, pitch: 1.25 });
      // Still only tacked together.
      e.run(S.curve(S.pts(-11.6, 8.4, 0, 11, 11.6, 8.4)), P.bone, { w: 1.3, len: 4, gap: 2.6 });
      e.run(S.pts(0, -9, 0.6, 10), P.bone, { w: 1.2, len: 3.6, gap: 2.4 });
      // Where the heart goes, when there is one.
      e.run(S.heart(6, -2.4, 3.9), P.bone, { w: 1, len: 1.7, gap: 1.2, closed: true });
      e.satinPath(S.curve(S.pts(-7, -10.5, 0, -8.6, 7, -10.5)), 3.4, P.linen, { w: 1.3 });
    },
    'under/arm': (e) => {
      e.fabric(S.blob(S.pts(-2.8, -2, 2.8, -2, 3.4, 8, 0, 10, -3.4, 8)), { color: 0x6f6888, weave: Weave.Denim, puff: 3.2, lift: 0.9, pitch: 1.25 });
      e.fabric(S.ellipse(0, 10.6, 3.1, 3.1), { color: 0x4b415c, weave: Weave.Felt, puff: 3, lift: 0.95 });
    },
    'under/leg': (e) => {
      e.fabric(S.rect(-2.7, -1, 5.4, 9, 2), { color: 0xb9b0b8, print: Print.Stripes, angle: Math.PI / 2, color2: 0x7a7290, color3: 0xb9b0b8, scale: 4, puff: 2.6, lift: 0.9 });
      e.fabric(S.blob(S.pts(-3.4, 6.6, 3, 6.6, 6.2, 11.2, 0, 12.4, -3.6, 11.4)), { color: 0x3a3346, weave: Weave.Leather, puff: 3, lift: 0.9 });
    },
    'under/needle': (e) => {
      e.fabric(S.pts(-14, -1.4, 28, -1.1, 38, 0, 28, 1.1, -14, 1.4), { color: 0xdcd6cc, weave: Weave.Silk, puff: 1.5, lift: 1.2, gloss: 0.8, shadow: 0.7, pitch: 0.6 });
      e.bead(-14, 0, 3, 0x7a7290);
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, c = Math.cos(e.face), f = c < 0 ? -1 : 1;
    if (a === 'lunge' || a === 'lungeB') {
      const ang = f > 0 ? e.face : Math.PI - e.face, co = Math.cos(ang), si = Math.sin(ang);
      g.flip = f;
      const L = (n: string, dx: number, dy: number, r: number, sx = 1, sy = 1): void => g.part(n, dx * co - dy * si, dx * si + dy * co - 8, r, sx, sy);
      L('under/leg', -17, 4, ang + 1.47, 1, 1.2);
      L('under/leg', -15, -3, ang + 1.77, 1, 1.2);
      L('under/body', -8, 0, ang + 1.65, 0.88, 1.2);
      L('under/needle', 24, 2, ang, 1.05, 1);
      L('under/knot', -8, -10, ang - 0.7, 1, 1.15);
      L('under/head', 3, -5, ang * 0.55, 1.03, 0.98);
      L('under/mask', 9, -4, ang * 0.55 + 0.1, 0.96, 0.96);
      crown(g, e, w, (3 * co + 9 * si) * 1, 3 * si - 9 * co - 14, ang * 0.55, 1.12);
      L('under/arm', 6, 3, ang - 1.52, 1, 1.1);
      return;
    }
    const run = a === 'mirror' ? clamp01(Math.hypot(e.vx, e.vy) / 90) : 0, st = Math.sin(t * 13 + e.id), bob = Math.abs(Math.cos(t * 13 + e.id)) * 3 * run + jig(t + e.id, 2.4, 0.7) * (1 - run);
    const bow = a === 'bow' ? Math.sin(clamp01(k / 0.85) * Math.PI) : 0, cue = a === 'cue' ? pop(k, 0.28) : 0, out = a === 'caught' || a === 'tangled' || e.stun > 0;
    const flail = a === 'caught' ? 1 : 0, y = -2 - bob + cue * 3, lift = (n: number): number => Math.max(0, n) * 4 * run;
    // En garde: weight on the back foot, needle where it is about to go.
    const aim = f > 0 ? e.face : Math.PI - e.face, back = -Math.cos(aim) * cue, sq = 1 + cue * 0.06;
    g.part('under/leg', -4.6 + back * 5, 10 - lift(st), st * 0.75 * run + flail * jig(t, 31, 0.7) - back * 0.35);
    g.part('under/leg', 4.6 - back * 7, 10 - lift(-st), -st * 0.75 * run - flail * jig(t, 27, 0.7) + back * 0.5);
    if (cue <= 0) g.part('under/needle', -10, y + 2, -2.2 + st * 0.1 * run + flail * jig(t, 19, 0.5));
    g.part('under/arm', -10, y - 7, 0.32 + st * 0.7 * run - flail * 2.4 + bow * 0.8 + cue * (aim - 1.57 - 0.32 + (aim < -1.57 ? TAU : 0)));
    g.part('under/body', bow * 3 + back * 4, y + 2 + bow * 2, st * 0.04 * run + bow * 0.35 + back * 0.16, sq, 1 / sq);
    const hx = bow * 11 + back * 7, hy = y - 21 + bow * 15 + cue * 1.5, hr = bow * 0.75 + st * 0.04 * run + back * 0.12;
    if (cue > 0) g.part('under/needle', back * 4 + Math.cos(aim) * (8 + jig(t, 38, 0.7)), y - 2 + Math.sin(aim) * 8, aim, 1.05, 1);
    g.part('under/knot', hx + bow * 2, hy - 15 + bow * 3, hr + st * 0.15 * run + jig(t + e.id, 2.4, 0.05) + back * 0.25);
    g.part('under/head', hx, hy, hr);
    // The mask is on a stick; she forgets to hold it up when things go wrong.
    const drop = out ? up(e.stun > 0 || a === 'caught' ? 1 : k, 7) : 0;
    g.part('under/mask', hx + 3.5 + drop * 12, hy + 1.5 + drop * 21 + jig(t + e.id, 2.4, 0.6), hr + drop * 0.7 + jig(t + e.id, 1.7, 0.05), 1, 1);
    crown(g, e, w, hx + 1, hy - 7, hr, 1.12);
    g.part('under/arm', 10 + hx * 0.4 + drop * 5, y - 7 + bow * 5, -0.62 - drop * 0.1 + bow * 0.4 + st * 0.12 * run, 1, 0.95 + drop * 0.1);
  },
};

// ------------------------------------------------------------------ Ribbon Dancer

const RIB = 9;

const dancer: CreatureArt = {
  id: 'dancer', colors: [0xcfc4dc, P.wood, 0x8f86a8, P.ink], shadow: 0.9,
  recipes: {
    // A dolly peg. The legs were the easy part.
    'dancer/leg': (e) => {
      e.fabric(S.blob(S.pts(-3, -2, 3, -2, 3.4, 9, 2, 18, 0, 22, -2.2, 18, -3.2, 9), 5), { color: P.wood, weave: Weave.Corduroy, pitch: 0.55, puff: 3, lift: 1, shadow: 0.5 });
      e.satin(S.blob(S.pts(-2.6, 14, 2.6, 14, 1.8, 20, 0, 24, -1.8, 20), 5), 0x9a90b8, 0.15, { w: 1.1, gloss: 0.9 });
      e.line(-3, 13, 3, 9.5, 0x9a90b8, { w: 1.1 });
      e.line(3, 13, -3, 9.5, 0x9a90b8, { w: 1.1 });
    },
    'dancer/body': (e) => {
      e.fabric(S.blob(S.pts(-4.4, 3, -5.4, -6, -3.4, -15, 3.4, -15, 5.4, -6, 4.4, 3), 5), { color: P.wood, weave: Weave.Corduroy, pitch: 0.55, puff: 4, lift: 1, shadow: 0.5 });
      e.satin(S.blob(S.pts(-5, 2, -5.8, -6, -4, -11, 0, -8.6, 4, -11, 5.8, -6, 5, 2), 4), (_x, y) => mix(0x8a7aa6, 0x54466e, (y + 11) / 13), 1.5, { w: 1.4, gloss: 0.8 });
      e.knot(0, -7, 1.5, P.bone);
    },
    'dancer/head': (e) => {
      e.fabric(S.ellipse(0, -14.5, 5, 4.4), { color: P.ink, weave: Weave.Silk, puff: 4, lift: 1.1, gloss: 0.8, shadow: 0.5 });
      e.fabric(S.ellipse(0, -5, 8.4, 8.8), { color: 0xc2ae95, weave: Weave.Silk, pitch: 1.6, puff: 8, lift: 1.05, gloss: 0.5, shadow: 0.55 });
      e.satin(S.blob(S.pts(-8.4, -5, -7, -12, 0, -14.4, 7, -12, 8.4, -5, 4, -9.6, -4, -9.6), 5), 0x352c45, 1.57, { w: 1.4, gloss: 0.8 });
      e.satinPath(S.curve(S.pts(-4.4, -12.6, 0, -11.4, 4.4, -12.6)), 1.6, 0x9a90b8, { w: 1.1 });
      e.bead(-3.2, -4.6, 1.8, FRAY.eye, { shadow: 0.1 });
      e.bead(3.2, -4.6, 1.8, FRAY.eye, { shadow: 0.1 });
      for (const s of [-1, 1]) e.line(s * 4.6, -5.6, s * 6.2, -6.8, P.ink, { w: 0.9 });
      e.line(-1, -0.6, 1, -0.6, 0x6d3f63, { w: 1.4 });
    },
    'dancer/tutu': (e) => {
      e.fabric(S.ellipse(0, 1.4, 21, 8.6), { color: 0xb3a7c8, weave: Weave.Lace, pitch: 1, puff: 5, lift: 0.6, shadow: 0.6 });
      for (let k = 0; k < 2; k++) for (let i = 0; i < 38; i++) {
        const a = (i / 38) * TAU + k * 0.08, r = k ? 0.76 : 1, w = 1 + Math.sin(a * 9 + k) * 0.07;
        e.line(Math.cos(a) * 5, Math.sin(a) * 2 + k * -1, Math.cos(a) * 21.4 * r * w, Math.sin(a) * 8.8 * r * w - k * 1.4, mix(0xe9e2f2, 0x8f82ac, hash1(i * 7 + k) * 0.8), { w: 1.2, gloss: 0.4, shadow: 0.25 });
      }
    },
    'dancer/arm': (e) => {
      e.satinPath(S.curve(S.pts(0, 0, 7, -3, 14, -2)), (t) => 3.2 - t * 1, 0xc2ae95, { w: 1.1 });
      e.line(12, -1.6, 21, -3, 0x6b5f82, { w: 1.5 });
    },
    // A length of satin: threads laid across, so that lengths of it meet without a seam.
    'dancer/ribbon': (e) => void e.satinPath(S.pts(-RIB, 0, RIB, 0), 9.4, (_x, _y, r) => shade(P.ice, (r - 0.5) * 0.05), { w: 1.5, spacing: 1.05, slant: 0.4, gloss: 1, shadow: 0.35, jitter: 0.05 }),
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, air = a === 'leap' ? (e.n['air'] ?? 0) : 0;
    const twirl = a === 'twirl' || a === 'wind', toes = a === 'pointe' ? pop(k, 0.35) : twirl ? 1 : 0, dip = a === 'curtsey' ? Math.sin(clamp01(k / 0.9) * Math.PI) : a === 'land' ? Math.exp(-k * 12) * 0.5 : 0;
    const turn = twirl ? (e.n['a'] ?? 0) * 1 + (a === 'wind' ? k * 22 : 0) : 0, face = twirl ? Math.cos(turn) : 1;
    const y = -20 - air * 34 - toes * 4 + dip * 8 + jig(t + e.id, 2.6, 0.8), lean = a === 'leap' ? 0.18 : a === 'dizzy' ? jig(t, 7, 0.28) : jig(t + e.id, 1.8, 0.03);
    const split = air * 1.42 + dip * 0.35, x = a === 'dizzy' ? jig(t, 7, 3) : 0, reach = 1 + air * 0.42;
    if (twirl) g.flip = face < 0 ? -1 : 1;
    g.part('dancer/leg', x - 2.6, y + 1 + air * 3, 0.05 + split * 1.04 - toes * 0.04, 1, (1 - dip * 0.18) * reach);
    g.part('dancer/leg', x + 2.6, y + 1 + air * 3, -0.05 - split - (a === 'twirl' ? 0.95 : 0), 1, (1 - dip * 0.18) * reach);
    const armUp = toes * 1.25 + air * 0.5 - dip * 0.5;
    g.part('dancer/arm', x - 2, y - 13, Math.PI + armUp * 0.9 + 0.15, 1, -1);
    g.part('dancer/body', x, y, lean);
    g.part('dancer/tutu', x, y + 1, lean + jig(t + e.id, 3, 0.05) * (1 + air * 3), 1 + (twirl ? 0.16 : 0) + air * 0.06, 1 + (twirl ? 0.1 : 0) - air * 0.25 + dip * 0.2);
    g.part('dancer/arm', x + 2, y - 13, -armUp * 0.9 - 0.15);
    g.part('dancer/head', x + lean * 14 + (twirl ? face * 1.4 : 0), y - 15 + dip * 2, lean * 1.4 + dip * 0.2, twirl ? 0.86 + Math.abs(face) * 0.14 : 1, 1);
    // Ribbon ends, whenever they are not out doing harm.
    if (!twirl) for (const s of [-1, 1]) {
      const p: number[] = [], out = a === 'pointe' ? clamp01(k / 0.6) : 0, hx = x + s * (14 + armUp * -2), hy = y - 14 - armUp * 9;
      for (let i = 0; i <= 9; i++) {
        const u = i / 9, q = t * 4.4 + e.id - u * 6;
        p.push(hx + s * u * (6 + out * 20) + Math.sin(q) * 5 * u - air * s * -8 * u, hy + u * (26 - out * 34 - air * 30) + Math.cos(q * 1.3) * 3.4 * u + Math.sin(u * 9 + t * 8) * out * 5);
      }
      satin(g, p, t * 3 + s, 0.7, 1, 0.62, 0.42);
    }
    crown(g, e, w, x + lean * 14 + (twirl ? face * 1.4 : 0), y - 26 + dip * 2, lean * 1.4 + dip * 0.2, 0.72);
  },
};

/** Satin through a list of points [x,y,...], turning over as it goes: one side is ice, the other is shade. */
const satin = (g: Rig, p: readonly number[], turn: number, twist: number, al: number, w0 = 1, w1 = 1, warm = false): void => {
  const n = p.length / 2;
  for (let i = 0; i + 1 < n; i++) {
    const x0 = p[i * 2]!, y0 = p[i * 2 + 1]!, x1 = p[i * 2 + 2]!, y1 = p[i * 2 + 3]!, d = dist(x0, y0, x1, y1);
    if (d < 0.5) continue;
    const c = Math.cos(turn - i * twist), k = lerp(w0, w1, i / (n - 1)) * (0.3 + 0.7 * Math.abs(c)), back = c < 0, q = warm ? (back ? [0.95, 0.66, 0.72] : [1.12, 0.96, 0.9]) : back ? [0.66, 0.7, 0.95] : [1, 1, 1];
    g.part('dancer/ribbon', (x0 + x1) / 2, (y0 + y1) / 2, Math.atan2(y1 - y0, x1 - x0), (d / (RIB * 2)) * 1.12, k, { a: al, glow: back ? 0.1 : 0.26, r: q[0], g: q[1], b: q[2] });
  }
};

/** One ribbon, out from her hand and round. */
const ribbon = (g: Rig, x: number, y: number, a: number, dir: number, t: number, al: number): void => {
  const p: number[] = [], n = 24;
  for (let i = 0; i <= n; i++) {
    // The first few points are the slack between her hand and where it starts to bite.
    const u = (i - 5) / (n - 5);
    if (u < 0) {
      const v = i / 5, q = ribbonAt(x, y, a, dir, 0), h = a + dir * 0.35;
      p.push(lerp(x + Math.cos(h) * 13, q[0], v), lerp(y - 30 + Math.sin(h) * 6, q[1] - 7, v) - Math.sin(v * Math.PI) * 5);
      continue;
    }
    const q = ribbonAt(x, y, a, dir, u * 1.02), w = Math.sin(t * 15 - u * 11) * 6 * (0.15 + u), b = a - dir * u * u * 0.5;
    p.push(q[0] - Math.sin(b) * w, q[1] + Math.cos(b) * w - 7 * (1 - u));
  }
  satin(g, p, t * 7, 0.42, al, 1.05, 0.62);
};

// ------------------------------------------------------------------ Pantomime Horse

interface Coat {
  hide: Rgb;
  spot: Rgb;
  mane: Rgb;
  face: Rgb;
  strap: Rgb;
  stud: Rgb;
  trouser: Rgb;
  hoof: Rgb;
  ink: Rgb;
}
const NAG: Coat = { hide: 0x938ca4, spot: 0xbdb5c4, mane: 0x4d4462, face: 0xb9afb6, strap: 0x5b4a73, stud: 0x9aa3b5, trouser: 0x746c88, hoof: 0x352d42, ink: 0x2b2438 };
/** The same horse, on the night. */
const STAR: Coat = { hide: 0xf0e2c8, spot: 0xe2a65e, mane: 0x3f8f8a, face: 0xf6ead4, strap: 0x3f6fa0, stud: 0xf0c24a, trouser: 0x4f8a86, hoof: 0x7a4a2c, ink: 0x3a2a26 };

const horseParts = (id: string, c: Coat): Record<string, Recipe> => ({
  [`${id}/head`]: (e) => {
    const m = S.blob(S.pts(-15, 6, -14, -14, -5, -30, 4, -31, 0, -14, -4, 8), 6);
    e.paint(m, (_x, y, r) => shade(c.mane, (r - 0.5) * 0.12 - y * 0.001), (x) => 2.1 + x * 0.03, { w: 2.6, len: 12 });
    e.fabric(S.blob(S.pts(-9, 9, -8, -10, -3, -26, 9, -32, 21, -27, 33, -17, 36, -10, 31, -4, 21, -6, 12, -8, 10, 8), 5), { color: c.face, weave: Weave.Felt, puff: 13, lift: 1, shadow: 0.7 });
    // papier mache, in strips
    for (const [x, y, a] of [[4, -21, 0.5], [14, -20, 0.9], [2, -8, -0.2], [23, -15, 0.7]] as const) e.line(x - Math.cos(a) * 6, y - Math.sin(a) * 6, x + Math.cos(a) * 6, y + Math.sin(a) * 6, shade(c.face, -0.07), { w: 1, shadow: 0.1 });
    e.satinPath(S.curve(S.pts(-10, -3, 1, 1, 11, -4)), 4, c.strap, { w: 1.4 });
    e.satinPath(S.curve(S.pts(15, -28, 18, -18, 16, -8)), 3, c.strap, { w: 1.3 });
    e.button(17, -18, 2.6, c.stud, 2, 0.4, null);
    e.satin(S.leaf(-1, -28, 14, 7, -1.9), c.hide, 1.2, { w: 1.5 });
    e.satin(S.leaf(6, -29, 14, 7, -1.35), c.face, 1.6, { w: 1.5 });
    e.fabric(S.ellipse(9.4, -20, 5, 5.4), { color: 0xf0ece4, weave: Weave.Felt, puff: 3, lift: 0.8, shadow: 0.4 });
    e.satin(S.ellipse(10.6, -19.4, 3, 3.4), c.ink, 0.4, { w: 1.2 });
    e.bead(11, -20, 1.6, id === 'horse' ? FRAY.eye : 0xfff4e2, { shadow: 0 });
    // teeth, all of them
    e.satinPath(S.pts(24, -5.4, 34, -7.4), 4.6, 0xf0ece4, { w: 1.9, shadow: 0.6 });
    e.back(S.curve(S.pts(21, -7.6, 28, -8.6, 35, -10.6)), c.ink, { w: 1.2 });
    e.satin(S.ellipse(32, -14.6, 1.5, 2.1), c.ink, 0, { w: 1.1 });
    e.paint(S.blob(S.pts(0, -30, 7, -35, 14, -30, 10, -23, 5, -25), 5), (_x, _y, r) => shade(c.mane, (r - 0.5) * 0.14), () => 1.2, { w: 2.2, len: 8 });
  },
  [`${id}/front`]: (e) => {
    const b = S.blob(S.pts(-20, -13, -4, -16, 13, -14, 20, -3, 15, 10, -2, 13, -20, 11), 6);
    e.fabric(b, { color: c.hide, weave: Weave.Burlap, pitch: 1.5, puff: 15, lift: 1, shadow: 0.7 });
    for (const [x, y, r] of [[-8, -7, 4.4], [4, -8, 3.2], [-2, 3, 3.8], [10, 1, 3]] as const) e.satin(S.ellipse(x, y, r * 1.15, r), c.spot, 0.5, { w: 1.7, gloss: 0.3, shadow: 0.2 });
    e.satinPath(S.curve(S.pts(12, -14, 17, -2, 12, 11)), 3.6, c.strap, { w: 1.4 });
    // the opening: a row of buttons, and stitching that has been let out more than once
    e.satinPath(S.pts(-18.4, -12, -19, 10.6), 3.4, c.strap, { w: 1.4 });
    for (const y of [-9, -2.6, 3.8, 9]) e.button(-15.4, y, 2.7, c.stud, 2, y, null);
  },
  [`${id}/rump`]: (e) => {
    const b = S.blob(S.pts(20, -13, 4, -16, -13, -14, -20, -3, -15, 10, 2, 13, 20, 11), 6);
    e.fabric(b, { color: c.hide, weave: Weave.Burlap, pitch: 1.5, puff: 15, lift: 1, shadow: 0.7 });
    for (const [x, y, r] of [[-9, -6, 4.6], [6, -8, 3.4], [1, 3, 4], [12, 3, 2.8]] as const) e.satin(S.ellipse(x, y, r * 1.15, r), c.spot, 0.5, { w: 1.7, gloss: 0.3, shadow: 0.2 });
    e.fabric(S.xf(S.rect(-4.6, -4, 9.2, 8, 1), { x: -8, y: 5, rot: 0.3 }), { color: mix(c.hide, c.strap, 0.55), print: Print.Gingham, color2: c.spot, scale: 5, puff: 2, shadow: 0.4 });
    e.run(S.xf(S.rect(-3.8, -3.2, 7.6, 6.4, 1), { x: -8, y: 5, rot: 0.3 }), P.bone, { w: 0.9, closed: true, len: 2, gap: 1.3 });
    e.satinPath(S.pts(18.4, -12, 19, 10.6), 3.2, shade(c.strap, -0.06), { w: 1.4 });
  },
  [`${id}/tail`]: (e) => {
    e.paint(S.blob(S.pts(-3, -2, 5, -1, 4, 11, -2, 26, -15, 33, -13, 18, -9, 6), 6), (_x, y, r) => shade(c.mane, (r - 0.5) * 0.14 + y * 0.002), (x, y) => 1.75 + y * 0.012 + x * 0.02, { w: 2.5, len: 13, spacing: 1.7 });
    e.satinPath(S.pts(-4, 0, 4, 1), 4, c.strap, { w: 1.4 });
  },
  // Somebody's trousers.
  [`${id}/leg`]: (e) => {
    e.fabric(S.blob(S.pts(-6.4, -3, 6.4, -3, 7, 8, 4.4, 14, -4.4, 14, -7, 8), 5), { color: c.trouser, weave: Weave.Knit, pitch: 1.5, puff: 6, lift: 1, shadow: 0.55 });
    e.fabric(S.blob(S.pts(-5.4, 12.4, 5, 12.4, 9, 19.4, 7, 22, -6, 22, -6.6, 18), 5), { color: c.hoof, weave: Weave.Leather, puff: 4, lift: 1, shadow: 0.6 });
    e.satinPath(S.pts(-5, 13, 5, 13), 2.6, shade(c.hide, 0.05), { w: 1.2 });
  },
});

/** Four legs, or as many as there are people. `ph` is the stride. */
const legs = (g: Rig, id: string, x: number, y: number, ph: number, k: number, lift = 6): void => {
  for (const s of [-1, 1]) {
    const q = Math.sin(ph + (s > 0 ? Math.PI : 0));
    g.part(`${id}/leg`, x + s * 6.4, y + 7 - Math.max(0, q) * lift * k, q * 0.6 * k);
  }
};

const horseWhole = (g: Rig, id: string, face: number, t: number, o: { stride: number; k: number; bob: number; rear?: number; dip?: number; wag?: number }, hat?: (x: number, y: number, rot: number) => void): void => {
  const c = Math.cos(face), ax = Math.abs(c), ay = Math.sin(face) * 0.55, sx = 0.62 + 0.38 * ax, f = c < 0 ? -1 : 1, tilt = Math.atan2(ay, ax + 0.5) * 0.55;
  g.flip = f;
  const rear = o.rear ?? 0, ph = o.stride, b1 = Math.sin(ph) * o.bob, b2 = Math.sin(ph + 1.7) * o.bob;
  const fx = ax * 20 + 1, fy = ay * 20 - 15 - rear * 15 + b1 + (o.dip ?? 0) * 7, bx = -ax * 20 - 1, by = -ay * 20 - 15 + b2;
  const head = (): void => {
    const nod = Math.sin(ph + 0.8) * 0.09 * o.k + (o.dip ?? 0) * 0.4 - rear * 0.35 + tilt * 0.5, hx = fx + 9 * sx, hy = fy - 7 + (ay > 0.2 ? 3 : 0);
    g.part(`${id}/head`, hx, hy, nod, 0.92 * (0.8 + 0.2 * ax), 0.92);
    hat?.(hx + 6 * Math.cos(nod) + 28 * Math.sin(nod), hy - 27 * Math.cos(nod) + 6 * Math.sin(nod), nod + 0.15);
  };
  const frontHalf = (): void => {
    if (ay < -0.25) head();
    legs(g, id, fx + 3, fy + 2 + rear * 6, ph, o.k, 6 + rear * 10);
    g.part(`${id}/front`, fx, fy, -rear * 0.42 + b1 * 0.012 + tilt, sx, 1);
    if (ay >= -0.25) head();
  };
  const backHalf = (): void => {
    g.part(`${id}/tail`, bx - 17 * sx, by - 9, 0.35 + Math.sin(t * 5) * 0.14 * (o.wag ?? 1) + o.k * 0.5);
    legs(g, id, bx - 3, by + 2, ph + 2.2, o.k);
    g.part(`${id}/rump`, bx, by, b2 * 0.012 + rear * 0.12 + tilt, sx, 1);
  };
  if (ay < 0) {
    frontHalf();
    backHalf();
  } else {
    backHalf();
    frontHalf();
  }
};

const horse: CreatureArt = {
  id: 'horse', colors: [NAG.hide, NAG.mane, NAG.spot, NAG.trouser], shadow: 1.25,
  recipes: horseParts('horse', NAG),
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, hat = (x: number, y: number, r: number): void => crown(g, e, w, x, y, r, 0.86);
    if (a === 'gallop') return horseWhole(g, 'horse', e.face, t, { stride: k * 27, k: 1.35, bob: 5, rear: Math.max(0, Math.sin(k * 27)) * 0.22, wag: 0 }, hat);
    if (a === 'paw') return horseWhole(g, 'horse', e.face, t, { stride: k * 17, k: 0.5, bob: 1, rear: 0.25 + 0.55 * Math.sin(clamp01(k / 0.6) * 2.4) }, hat);
    if (a === 'skid') return horseWhole(g, 'horse', e.face, t, { stride: 0.6, k: Math.exp(-k * 5) * 0.9, bob: 0, dip: 0.75 * (k < 0.75 ? 1 : Math.exp(-(k - 0.75) * 6)) + jig(t, 9, 0.08), wag: 2 }, hat);
    const v = a === 'trot' ? 1 : 0;
    horseWhole(g, 'horse', e.face, t, { stride: t * 10 + e.id, k: 0.75 * v, bob: 2.6 * v, wag: 1 }, hat);
  },
};

const horsefront: CreatureArt = {
  id: 'horsefront', colors: [NAG.hide, NAG.mane, NAG.spot, NAG.trouser], shadow: 1.05,
  recipes: {
    // What you see up the wrong end of a horse.
    'horse/open': (e) => {
      e.satin(S.ellipse(0, 0, 5.4, 11.4), 0x1d1627, 1.57, { w: 1.8, gloss: 0.1 });
      e.satinPath(S.ellipse(0, 0, 6, 12), 2.6, NAG.strap, { w: 1.3, closed: true });
    },
    'horse/peek': (e) => {
      e.satin(S.ellipse(0, 0, 9.4, 10.6), 0x1d1627, 1.57, { w: 1.8, gloss: 0.1 });
      e.satinPath(S.ellipse(0, 0, 10, 11.2), 3, NAG.strap, { w: 1.4, closed: true });
      e.bead(-3, -0.6, 2, FRAY.eye, { shadow: 0 });
      e.bead(3.6, 0, 2, FRAY.eye, { shadow: 0 });
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, run = a === 'charge' ? 1.3 : a === 'seek' || a === 'button' ? 0.8 : 0, ph = t * (a === 'charge' ? 26 : 12) + e.id;
    const daze = a === 'dizzy' ? jig(t, 6, 1) : 0, y = -15 + Math.abs(Math.sin(ph)) * -2.4 * run;
    const look = a === 'seek' ? Math.sin(t * 3.1 + e.id) * 0.3 : 0, rear = a === 'paw' ? 0.3 + 0.4 * Math.sin(clamp01(k / 0.5) * 2.2) : 0;
    legs(g, 'horse', 2, y + 2, ph, run);
    g.part('horse/open', -19, y - 1, 0.1 + daze * 0.05);
    g.part('horse/front', 0, y - rear * 8, -rear * 0.4 + daze * 0.06);
    const nod = look + daze * 0.22 - rear * 0.3, hy = y - 7 - rear * 9;
    g.part('horse/head', 9, hy, nod, 0.92, 0.92);
    crown(g, e, w, 15 * Math.cos(nod) + 28 * Math.sin(nod), hy - 27 * Math.cos(nod) + 6 * Math.sin(nod), nod + 0.15, 0.86);
  },
};

const horseback: CreatureArt = {
  id: 'horseback', colors: [NAG.hide, NAG.mane, NAG.spot, NAG.trouser], shadow: 1.05, recipes: {},
  rig: (g, e, t) => {
    const a = e.anim, run = a === 'grope' || a === 'button' ? 0.85 : 0, ph = t * 13 + e.id, sulk = a === 'sulk' ? up(e.animT, 4) : 0;
    const daze = a === 'dizzy' ? jig(t, 6, 1) : 0, y = -15 + Math.abs(Math.sin(ph)) * -2.4 * run + sulk * 9, feel = a === 'grope' ? jig(t, 4.3, 0.1) : 0;
    g.part('horse/tail', -17, y - 9 + sulk * 3, 0.3 + jig(t + e.id, a === 'grope' ? 9 : 3, 0.18) - sulk * 0.25);
    legs(g, 'horse', -3, y + 2 - sulk * 6, ph, run);
    g.part('horse/rump', 0, y, daze * 0.06 + feel - sulk * 0.16);
    g.part('horse/peek', 18.5, y - 1 + sulk * 4, feel * 2 + daze * 0.1 + sulk * 0.2, 1, 1 - (Math.sin(t * 0.9 + e.id) > 0.96 ? 0.6 : 0));
  },
};

// ------------------------------------------------------------------ Prompter

const prompter: CreatureArt = {
  id: 'prompter', colors: [0x7a5a80, P.brass, P.bone, P.ink], shadow: 0,
  recipes: {
    'prompter/well': (e) => {
      e.fabric(S.rect(-28, -9, 56, 29, 8), { color: 0x7d6a5a, weave: Weave.Corduroy, angle: 0, puff: 7, lift: 0.9, shadow: 0.8 });
      e.satin(S.rect(-22, -6, 44, 21, 7), 0x171020, 0, { w: 2.2, gloss: 0.05 });
      for (const s of [-1, 1]) e.bead(s * 24.6, 15.6, 1.5, P.brass);
    },
    // A shell, as fitted in better theatres.
    'prompter/shell': (e) => {
      const n = 7, out: number[] = [];
      for (let i = 0; i <= 60; i++) {
        const a = Math.PI + (i / 60) * Math.PI, r = 1 + Math.abs(Math.sin((i / 60) * Math.PI * n)) * 0.075;
        out.push(Math.cos(a) * 26 * r, Math.sin(a) * 31 * r + 4);
      }
      out.push(18, 9, -18, 9);
      e.fabric(out, { color: 0x7a5a80, weave: Weave.Velvet, puff: 14, lift: 1.05, shadow: 0.8 });
      for (let i = 1; i < n; i++) {
        const a = Math.PI + (i / n) * Math.PI;
        e.stem(S.curve(S.pts(Math.cos(a) * 5, 6, Math.cos(a) * 16, Math.sin(a) * 15 + 5, Math.cos(a) * 25.4, Math.sin(a) * 30 + 4)), 0x4a3454, { w: 1.5 });
      }
      e.back(S.offset(out.slice(0, -4), 0.4), P.brass, { w: 1.7, gloss: 0.9 });
    },
    'prompter/lid': (e) => {
      const b = S.blob(S.pts(-23, -6, 0, -10, 23, -6, 25, 6, 18, 13, 0, 15, -18, 13, -25, 6), 5);
      e.fabric(b, { color: 0x6a4d72, weave: Weave.Velvet, puff: 9, lift: 1, shadow: 0.8 });
      e.satinPath(S.curve(S.pts(-22.6, -5.6, 0, -9.4, 22.6, -5.6)), 3.2, P.brass, { w: 1.4, gloss: 0.8 });
      // a scallop
      for (const k of [-1, 0, 1]) e.stem(S.curve(S.pts(0, 11, k * 6, 2, k * 11, -4)), 0x4a3454, { w: 1.4 });
      e.knot(0, 11.4, 2.2, P.brass);
    },
    'prompter/head': (e) => {
      for (const s of [-1, 1]) e.paint(S.ellipse(s * 11.4, -4, 5, 5.6), (_x, _y, r) => mix(0xe2dbd0, 0x9d95a4, r), () => (s > 0 ? 0.5 : 2.6), { w: 1.7, len: 6 });
      e.fabric(S.blob(S.pts(-11, 6, -11.4, -6, -5, -14, 5, -14, 11.4, -6, 11, 6, 0, 11), 6), { color: 0xa39bab, weave: Weave.Knit, pitch: 1.4, puff: 10, lift: 1, shadow: 0.6 });
      // eyeshade
      e.fabric(S.blob(S.pts(-13, -6, -8, -11.4, 8, -11.4, 13, -6, 8, -3.6, -8, -3.6), 5), { color: 0x6f8f84, weave: Weave.Silk, puff: 4, lift: 1.1, gloss: 0.9, shadow: 0.7 });
      for (const s of [-1, 1]) {
        e.satin(S.ellipse(s * 4.9, 1, 4, 4), 0x241c30, 0.3, { w: 1.2, shadow: 0.1 });
        e.bead(s * 4.9, 1.2, 2.1, FRAY.eye, { shadow: 0 });
        e.back(S.ellipse(s * 4.9, 1, 4.6, 4.6), 0xc7ccd8, { w: 1.1, closed: true, gloss: 1 });
      }
      e.line(-0.8, 0.4, 0.8, 0.4, 0xc7ccd8, { w: 1.1 });
    },
    'prompter/slit': (e) => {
      e.satin(S.blob(S.pts(-20, 3, -13, -6, 0, -9, 13, -6, 20, 3, 0, 6), 6), 0x171020, 0, { w: 2, gloss: 0.05 });
      e.bead(-5, -1.4, 2.3, FRAY.eye, { shadow: 0 });
      e.bead(5, -1.4, 2.3, FRAY.eye, { shadow: 0 });
    },
    'prompter/mouth': (e) => void e.satin(S.ellipse(0, 0, 3.2, 3.8), 0x1d1627, 1.57, { w: 1.4 }),
    'prompter/book': (e) => {
      for (const s of [-1, 1]) {
        e.fabric(S.pts(0, -5, s * 13, -7.5, s * 14, 5, 0, 8), { color: 0xe2dacb, weave: Weave.Felt, puff: 4, lift: 0.8, shadow: 0.6 });
        for (let i = 0; i < 4; i++) e.run(S.pts(s * 2.6, -2.6 + i * 2.6, s * (11 - (i === 3 ? 4 : 0)), -4.4 + i * 2.6), 0x6b6078, { w: 0.9, len: 2, gap: 0.9, shadow: 0 });
      }
      e.back(S.pts(0, -5, 0, 8), 0x8a7f92, { w: 1.2 });
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT;
    g.flip = 1;
    const sink = a === 'sink' ? clamp01(k / 0.35) : a === 'rise' ? 1 - pop(k, 0.38) : 0, s = Math.max(0.02, 1 - sink);
    const open = a === 'open' || a === 'speak' ? pop(a === 'open' ? k : 1, 0.32) : a === 'tangled' ? 0.8 : 0, talk = a === 'speak' ? Math.abs(Math.sin(k * 19)) : 0;
    const lean = Math.cos(e.face) * open, near = jig(t + e.id, 1.9, 0.5);
    g.part('prompter/well', 0, 0, 0, 1, 1);
    g.part('prompter/shell', 0, 2 - open * 3, 0, 1 + open * 0.03, s * (1 + open * 0.06));
    const blink = Math.sin(t * 0.8 + e.id) > 0.97 ? 0.15 : 1;
    if (open > 0.15) g.part('prompter/head', lean * 5, -4 - open * 7 + near - talk * 1.2, lean * 0.12, 1, s);
    else g.part('prompter/slit', Math.cos(e.face) * 1.5, -11 * s, 0, 1, s * blink);
    if (open > 0.15) crown(g, e, w, lean * 5, -13 - open * 7 + near - talk * 1.2, lean * 0.12, 0.8);
    else crown(g, e, w, 0, -27 * s, 0, 0.8 * s);
    if (talk > 0) g.part('prompter/mouth', lean * 5 + lean * 1.5, 3 - open * 7 + near, 0, 0.8 + talk * 0.4, 0.35 + talk * 0.8);
    g.part('prompter/lid', 0, 4 - (1 - open) * 4 * s + open * 3, 0, 1, s);
    if (open > 0.3) g.part('prompter/book', -lean * 3, 4 + open * 1 + talk * -0.6, jig(t, 2.3, 0.04), open, open);
  },
};

// ------------------------------------------------------------------ Stagehand

const stagehand: CreatureArt = {
  id: 'stagehand', colors: [0x5a5472, 0xa89c98, 0xcfc6bb, P.rope], shadow: 1.1,
  recipes: {
    'hand/body': (e) => {
      const b = S.blob(S.pts(-17, -19, 0, -23, 17, -19, 24, -3, 21, 14, 0, 19, -21, 14, -24, -3), 6);
      e.fabric(b, { color: 0x5a5472, weave: Weave.Denim, pitch: 1.7, puff: 17, lift: 1, shadow: 0.8 });
      // braces, belt, and what hangs off it
      for (const s of [-1, 1]) e.satinPath(S.curve(S.pts(s * 10, -20, s * 12, -4, s * 9, 9)), 3.6, 0x3b3450, { w: 1.5 });
      e.satinPath(S.curve(S.pts(-21, 9, 0, 14, 21, 9)), 4.6, 0x3a3044, { w: 1.6 });
      e.button(0, 12.6, 3.2, P.pewter, 4, 0.7, null);
      e.fabric(S.ellipse(-13, 13, 6, 6.4), { color: 0xa9adb9, weave: Weave.Silk, puff: 3, lift: 1, gloss: 0.8, shadow: 0.7 });
      e.satin(S.ellipse(-13, 13, 2.6, 2.9), 0x2b2438, 0, { w: 1.2 });
      e.stem(S.ellipse(13, 13.6, 5.6, 6.4, 0.2), P.rope, { w: 2, closed: true });
      e.stem(S.ellipse(13.6, 14.4, 3.6, 4.6, 0.4), shade(P.rope, -0.08), { w: 1.8, closed: true });
      e.fabric(S.rect(4, -12, 9, 8, 1), { color: 0x6d6786, weave: Weave.Denim, puff: 2, shadow: 0.4 });
      e.line(6, -13.6, 7.4, -8, P.bone, { w: 1.4 });
    },
    'hand/head': (e) => {
      e.fabric(S.blob(S.pts(-13, 1, -11, -10, 0, -14, 11, -10, 13, 1, 8, 9, 0, 11, -8, 9), 6), { color: 0xa89c98, weave: Weave.Burlap, pitch: 1.3, puff: 11, lift: 1, shadow: 0.7 });
      for (const s of [-1, 1]) eye(e, s * 4.6, -1.6, 2);
      e.fabric(S.ellipse(0, 1.8, 3.4, 2.8), { color: 0x8f827f, weave: Weave.Felt, puff: 3, lift: 1.1, shadow: 0.4 });
      // a good deal of moustache
      for (const s of [-1, 1]) e.paint(S.blob(S.pts(0, 3, s * 7, 3.4, s * 13, 9, s * 8, 11, s * 2, 8), 5), (_x, _y, r) => mix(0xe0d8cc, 0xa59ba0, r), (x) => 0.35 * Math.sign(x) + x * 0.03, { w: 1.8, len: 7 });
      // flat cap
      e.fabric(S.blob(S.pts(-15, -7, -13, -16, 0, -20, 13, -16, 15, -7, 0, -9), 6), { color: 0x6b6484, print: Print.Plaid, color2: 0x4b4562, color3: 0x8d879b, scale: 8, puff: 8, lift: 1, shadow: 0.6 });
      e.fabric(S.blob(S.pts(-12, -9, 0, -11, 12, -9, 9, -4.4, 0, -3.4, -9, -4.4), 5), { color: 0x4b4562, weave: Weave.Felt, puff: 4, lift: 1, shadow: 0.7 });
      e.knot(0, -19.4, 2, 0x4b4562);
    },
    // From the shoulder along +x: sleeve rolled to the elbow.
    'hand/arm': (e) => {
      e.fabric(S.blob(S.pts(-4, -7, 9, -8, 11, 6, -4, 7), 5), { color: 0x5a5472, weave: Weave.Denim, pitch: 1.7, puff: 6, lift: 1, shadow: 0.6 });
      e.satinPath(S.pts(10, -7, 11, 6.4), 4, 0x6d6786, { w: 1.5 });
      e.fabric(S.blob(S.pts(11, -5, 22, -5.6, 23, 4.6, 11, 4.6), 5), { color: 0xa89c98, weave: Weave.Burlap, pitch: 1.3, puff: 5, lift: 1, shadow: 0.4 });
      e.fabric(S.blob(S.pts(20, -7, 29, -8, 34, -3, 33, 5, 26, 8, 20, 6), 5), { color: 0x7d6d68, weave: Weave.Leather, puff: 6, lift: 1.05, shadow: 0.6 });
      for (const k of [-3, 1]) e.stem(S.curve(S.pts(27, k - 1, 31, k, 33.4, k + 1)), 0x574a48, { w: 1.2 });
    },
    'hand/boot': (e) => {
      e.fabric(S.blob(S.pts(-6, -4, 6, -4, 7, 6, -7, 6), 4), { color: 0x4b4562, weave: Weave.Denim, puff: 5, lift: 0.95 });
      e.fabric(S.blob(S.pts(-7, 3, 7, 3, 10, 9, 0, 12, -9, 9), 5), { color: 0x352d3c, weave: Weave.Leather, puff: 5, lift: 1, shadow: 0.7 });
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, c = Math.cos(e.face), s = Math.sin(e.face), f = c < 0 ? -1 : 1;
    g.flip = f;
    const rope = w.hazards.find((h) => h.kind === 'th-rope' && h.owner === e.id && !h.dead);
    if (a === 'fall' || a === 'down' || a === 'getup') {
      // Flat on his back, thinking about it.
      const q = a === 'fall' ? smoothstep(0, 0.28, k) : a === 'getup' ? 1 - smoothstep(0.1, 0.45, k) : 1, kick = a === 'down' ? Math.exp(-k * 1.2) : 1;
      const r = -q * 1.35;
      const R = (n: string, x: number, y: number, rot: number, sx = 1, sy = 1): void => g.part(n, x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r) + 6 * q - 6 * (1 - q), rot + r, sx, sy);
      for (const d of [-1, 1]) R('hand/boot', d * 9, 14, q * (-0.4 + d * 0.25 + jig(t + d, 11, 0.35) * kick));
      R('hand/arm', -13, -12, Math.PI + 0.7 * q + jig(t, 8, 0.2) * kick, 1, -1);
      R('hand/body', 0, -4, 0);
      R('hand/arm', 13, -12, -0.7 * q + jig(t, 9, 0.2) * kick);
      R('hand/head', 0, -27, q * 0.25);
      if (e.n['wig']) R(`wig/${e.n['style'] ?? 0}`, 0, -41, q * 0.25, 0.92, 0.92);
      if (a === 'down') for (let i = 0; i < 3; i++) g.part('fx/bit', -34 + Math.cos(t * 4 + i * 2.1) * 13, -8 + Math.sin(t * 4 + i * 2.1) * 5, i, 0.7, 0.7);
      return;
    }
    const walk = a === 'walk' || (a === 'hold' && Math.hypot(e.vx, e.vy) > 10) ? 1 : 0, st = Math.sin(t * 7 + e.id);
    const pull = a === 'haul' ? 0.5 + 0.5 * Math.sin(k * 16) : 0, heave = a === 'heave' ? clamp01(k / 0.55) : 0, slack = a === 'slack' ? 1 - Math.exp(-k * 9) : 0;
    const lean = a === 'hold' || a === 'haul' ? 0.3 + pull * 0.2 + jig(t + e.id, 3.1, 0.03) : a === 'heave' ? 0.3 - heave * 0.42 : a === 'throw' ? 0.16 : a === 'slack' ? -0.16 * Math.exp(-k * 3) : 0;
    const y = -9 - Math.abs(st) * 1.6 * walk + jig(t + e.id, 2.1, 0.6) + slack * 2;
    // Boots out in front, everything else behind them.
    for (const d of [-1, 1]) g.part('hand/boot', d * 10 + lean * 15 + walk * st * d * 3, 11 - Math.max(0, st * d) * 5 * walk, -lean * 0.25);
    // Which way the rope goes, as his shoulders feel it.
    const ra = rope ? Math.atan2(rope.y2 - LIFT * 0.6 - rope.y, (rope.x2 - rope.x) * f) : lerp(-0.2, 1.25, slack), ba = -lean, hx = -lean * 34, wind = a === 'throw' ? k * 19 : 0;
    const near = a === 'throw' ? -1.75 + Math.sin(wind) * 0.3 : (rope ? ra * 0.8 : ra) + pull * 0.35, far = a === 'throw' ? 0.7 : (rope ? ra * 0.8 - 0.35 : lerp(-0.5, 1.75, slack)) - pull * 0.35;
    const body = (): void => g.part('hand/body', hx * 0.42, y, ba, 1 + slack * 0.02 + jig(t + e.id, 2.1, 0.012), 1 - slack * 0.03);
    const head = (): void => {
      const x = hx + 4 * Math.abs(c), yy = y - 24 + slack * 2 + lean * 3, r = ba * 0.6 + jig(t + e.id, 1.4, 0.02) + slack * jig(t, 5, 0.04);
      g.part('hand/head', x, yy, r);
      crown(g, e, w, x - 1, yy - 14, r, 0.92);
    };
    g.part('hand/arm', -8 + hx * 0.6, y - 12, far, 0.95 + pull * 0.08, 0.95);
    if (s < -0.4) head();
    body();
    if (s >= -0.4) head();
    g.part('hand/arm', 12 + hx * 0.6, y - 10, near, 1 + (a === 'haul' ? (1 - pull) * 0.1 : 0), 1);
    // A lasso, more or less.
    if (a === 'throw') for (let i = 0; i < 9; i++) {
      const q = (i / 9) * TAU + wind;
      g.part('rope/seg', 14 + hx + Math.cos(q) * 17, y - 47 + Math.sin(q) * 6, Math.atan2(Math.cos(q) * 6, -Math.sin(q) * 17), 0.8, 0.8);
    }
  },
};

// ------------------------------------------------------------------ Critic

const critic: CreatureArt = {
  id: 'critic', colors: [0x3b3450, P.bone, 0xb9afb6, P.brass],
  recipes: {
    'critic/body': (e) => {
      for (const s of [-1, 1]) e.fabric(S.blob(S.pts(s * 3, 8, s * 15, 6, s * 17, 20, s * 9, 25, s * 4, 18), 5), { color: 0x332c45, weave: Weave.Velvet, puff: 6, lift: 0.9, shadow: 0.6 });
      e.fabric(S.blob(S.pts(-13, -15, 0, -18, 13, -15, 18, 0, 14, 13, 0, 17, -14, 13, -18, 0), 6), { color: 0x453d5a, weave: Weave.Velvet, puff: 14, lift: 1.05, shadow: 0.8 });
      // Stuffed, and starched.
      e.fabric(S.blob(S.pts(-8, -16, 8, -16, 10.6, 0, 6, 12.6, 0, 14.6, -6, 12.6, -10.6, 0), 6), { color: 0xe6dfd2, weave: Weave.Linen, pitch: 1.1, puff: 9, lift: 1.05, shadow: 0.5 });
      for (const x of [-4.4, 4.4]) e.back(S.curve(S.pts(x, -12, x * 1.25, 0, x * 0.8, 11)), 0xb9afb0, { w: 0.9 });
      for (const y of [-6, 0.6, 7]) e.bead(0, y, 1.5, 0x5b4a73);
      for (const s of [-1, 1]) e.satin(S.pts(s * 7.6, -16.5, s * 13.4, -12, s * 9.6, 1.5, s * 7.8, -5), 0x5e5476, s * 0.9, { w: 1.6, gloss: 0.9 });
      for (const s of [-1, 1]) e.satin(S.blob(S.pts(0, -14.6, s * 7.6, -18, s * 7.6, -11), 4), 0x7d5a7c, s * 0.3, { w: 1.4, gloss: 0.8 });
      e.knot(0, -14.6, 2.2, 0x6d3f63);
    },
    'critic/head': (e) => {
      e.satinPath(S.curve(S.pts(-8, 8, 0, 10, 8, 8)), 4.6, 0xe6dfd2, { w: 1.4 });
      e.fabric(S.blob(S.pts(-10, 0, -8, -9, 0, -12, 8, -9, 10, 0, 7, 8, 0, 10.5, -7, 8), 6), { color: 0xc0b2b4, weave: Weave.Felt, puff: 10, lift: 1, shadow: 0.6 });
      for (const s of [-1, 1]) {
        eye(e, s * 4, -1.4, 1.7);
        e.line(s * 1.6, -5.6 - (s > 0 ? 2.4 : 0), s * 7, -5 - (s > 0 ? 2 : 0), P.ink, { w: 1.5 });
        e.stem(S.curve(S.pts(0, 4, s * 4, 5, s * 9, 2.6)), P.ink, { w: 1.6 });
      }
      e.fabric(S.ellipse(0, 1.6, 2.2, 2.6), { color: 0xa89096, weave: Weave.Felt, puff: 2, lift: 1.1, shadow: 0.3 });
      e.line(-2, 7, 2, 6.6, 0x6d5560, { w: 1.1 });
    },
    'critic/hat': (e) => {
      e.fabric(S.ellipse(0, 0, 15, 4.8), { color: 0x2f2840, weave: Weave.Felt, puff: 3, lift: 1, shadow: 0.8 });
      e.fabric(S.blob(S.pts(-9.4, 0, -9, -10, -10.4, -22, 0, -24.4, 10.4, -22, 9, -10, 9.4, 0, 0, 3), 5), { color: 0x3f3753, weave: Weave.Silk, puff: 8, lift: 1.15, gloss: 0.9, shadow: 0.6 });
      e.satinPath(S.curve(S.pts(-9.2, -3, 0, -0.4, 9.2, -3)), 4.2, 0x7d5a7c, { w: 1.5 });
    },
    'critic/glasses': (e) => {
      e.satinPath(S.pts(11, 3, 14, 20), 2.6, P.brass, { w: 1.2, gloss: 0.9 });
      e.satinPath(S.pts(-4, 0, 4, 0), 4, P.brass, { w: 1.3, gloss: 0.9 });
      for (const s of [-1, 1]) {
        e.fabric(S.ellipse(s * 7.4, 0, 7.6, 7.6), { color: 0xc6bccf, weave: Weave.Silk, puff: 4, lift: 1.2, gloss: 1, shadow: 0.8 });
        e.satinPath(S.ellipse(s * 7.4, 0, 6.7, 6.7), 2, P.brass, { w: 1.1, closed: true, gloss: 1 });
        e.satin(S.ellipse(s * 7.4, 0, 5.2, 5.2), 0x1b1430, 0.3, { w: 1.3, shadow: 0 });
      }
    },
    'critic/lens': (e) => void e.bead(0, 0, 4.6, FRAY.eye, { shadow: 0 }),
    'critic/arm': (e) => {
      e.fabric(S.blob(S.pts(-4, -4.6, 13, -4.6, 14, 4, -4, 4.6), 5), { color: 0x453d5a, weave: Weave.Velvet, puff: 4.6, lift: 1, shadow: 0.6 });
      e.satinPath(S.pts(13.6, -4.2, 14.2, 4), 2.8, 0xe6dfd2, { w: 1.2 });
      e.fabric(S.ellipse(18.4, 0, 4.4, 4.2), { color: 0xd9d0cc, weave: Weave.Felt, puff: 4, lift: 1, shadow: 0.5 });
    },
    'critic/pad': (e) => {
      e.fabric(S.rect(-6, -8, 12, 15, 1.4), { color: 0xe6dfd2, weave: Weave.Felt, puff: 3, lift: 0.8, shadow: 0.7 });
      for (let i = 0; i < 4; i++) e.run(S.pts(-4, -4.4 + i * 2.8, 4 - (i % 2) * 2, -4.4 + i * 2.8), 0x6b6078, { w: 0.9, len: 1.8, gap: 0.8, shadow: 0 });
      e.satinPath(S.pts(-6, -8, 6, -8), 2.6, 0x7d5a7c, { w: 1.2 });
    },
  },
  rig: (g, e, t, w) => {
    const a = e.anim, k = e.animT, walk = a === 'stroll' ? 1 : 0, st = Math.sin(t * 6 + e.id), look = a === 'raise' ? pop(k, 0.4) : a === 'stare' ? 1 : 0;
    const moved = a === 'moved' ? up(k, 9) : 0, write = a === 'write' ? 1 : 0, polish = a === 'polish' ? 1 : 0;
    const y = -8 + Math.abs(st) * -1.8 * walk + jig(t + e.id, 2.2, 0.6), lean = st * 0.05 * walk + look * 0.09 - moved * 0.12, s = Math.sin(e.face);
    const hx = lean * 26 + look * 2, hy = y - 25 - moved * 2;
    g.part('critic/arm', -10, y - 9, Math.PI - 0.9 + moved * 1.9 - write * 0.5 + st * 0.1 * walk + moved * jig(t, 11, 0.12), 0.9, -0.9);
    g.part('critic/body', 0, y, lean * 0.6, 1 + moved * 0.05 + jig(t + e.id, 2.2, 0.012), 1 - moved * 0.02);
    g.part('critic/head', hx, hy + s * 1.4, lean, 1, 1 + moved * 0.08);
    crown(g, e, w, hx, hy - 7, lean, 0.82);
    g.part('critic/hat', hx - lean * 8 + moved * jig(t, 30, 1) * Math.exp(-k * 5), hy - 10 - (e.n['wig'] ? 9 : 0) - moved * (17 * Math.exp(-k * 1.6) + 2), lean * 1.5 + moved * 0.3, 1, 1);
    const gx = lerp(12, hx + 1, look), gy = lerp(y + 8, hy + s * 1.4, look) + moved * 9;
    if (write) {
      g.part('critic/pad', 6, y - 3, -0.18 + jig(t, 17, 0.03), 1.15, 1.15);
      g.part('critic/arm', 17, y - 11, 2.35 + Math.sin(t * 34) * 0.12, 0.62, 0.8);
      return;
    }
    if (polish) {
      g.part('critic/glasses', 5, y + 2, 0.4 + jig(t, 12, 0.1), 0.8, 0.8);
      g.part('critic/arm', 13, y - 9, 2.1 + jig(t, 12, 0.2), 0.85, 0.85);
      return;
    }
    const gs = lerp(0.72, 1.12, look);
    g.part('critic/arm', 11, y - 9, lerp(0.95, -1.25, look) + moved * 0.4, 0.9, 0.9);
    g.part('critic/glasses', gx, gy, lerp(0.5, lean, look) + moved * 0.7, gs, gs);
    if (look > 0.6) for (const d of [-1, 1]) g.part('critic/lens', gx + d * 7.4 * gs, gy, 0, gs * (1 + 0.06 * Math.sin(t * 9)), undefined, { ...g.base, glow: 0.6 });
  },
};

// ------------------------------------------------------------------ props

const paper = (e: Emb, s: S.Shape, c: Rgb, puff = 7, o: Partial<Parameters<Emb['fabric']>[1]> = {}): void => void e.fabric(s, { color: c, weave: Weave.Linen, pitch: 1.5, puff, lift: 0.55, shadow: 0.5, ...o });

/** Canvas round a hole. Everything painted on it goes on after. */
const canvas = (e: Emb, c: Rgb): void => {
  const W = WIDE / 2, y0 = -PANE.at - PANE.h, y1 = -PANE.at + PANE.h;
  e.fabric(S.rect(-W, -TALL, W * 2, TALL + y0, 1), { color: c, weave: Weave.Linen, pitch: 1.5, puff: 5, lift: 0.5, shadow: 0.7 });
  e.fabric(S.rect(-W, y1, W * 2, -y1, 1), { color: c, weave: Weave.Linen, pitch: 1.5, puff: 5, lift: 0.5, shadow: 0.7 });
  e.fabric(S.rect(-W, y0 - 1, W - PANE.w, PANE.h * 2 + 2, 1), { color: c, weave: Weave.Linen, pitch: 1.5, puff: 4, lift: 0.4, shadow: 0.5 });
  e.fabric(S.rect(PANE.w, y0 - 1, W - PANE.w, PANE.h * 2 + 2, 1), { color: c, weave: Weave.Linen, pitch: 1.5, puff: 4, lift: 0.4, shadow: 0.5 });
};
const frame = (e: Emb, c: Rgb): void => {
  const w = PANE.w, h = PANE.h, y = -PANE.at;
  for (const [x0, y0, x1, y1] of [[-w - 3, y - h, w + 3, y - h], [-w - 3, y + h, w + 3, y + h], [-w, y - h, -w, y + h], [w, y - h, w, y + h]] as const) e.satinPath(S.pts(x0, y0, x1, y1), 5, c, { w: 1.7, gloss: 0.4 });
};

const PAINT: Recipe[] = [
  // A nice house, by somebody who was paid by the yard.
  (e) => {
    const W = WIDE / 2;
    canvas(e, 0x9fb0ae);
    e.fabric(S.pts(-W - 6, -TALL + 20, -W + 16, -TALL - 12, W - 16, -TALL - 12, W + 6, -TALL + 20), { color: 0x7a5f78, weave: Weave.Corduroy, puff: 8, lift: 0.8, shadow: 0.7 });
    for (let i = 0; i < 6; i++) e.back(S.curve(S.pts(-W + 6 + i * 16, -TALL + 14, -W + 14 + i * 16, -TALL + 19, -W + 22 + i * 16, -TALL + 14)), 0x5a4460, { w: 1.3 });
    frame(e, 0xe6dcc6);
    for (const s of [-1, 1]) e.fabric(S.rect(s * (PANE.w + 10) - 6, -PANE.at - PANE.h - 1, 12, PANE.h * 2 + 2, 1), { color: 0x5f8a86, weave: Weave.Corduroy, angle: 1.57, pitch: 0.9, puff: 3, lift: 0.8, shadow: 0.5 });
    e.fabric(S.rect(-11, -34, 22, 34, 4), { color: 0x6c7fa6, weave: Weave.Felt, puff: 5, lift: 0.8 });
    e.button(6, -16, 1.9, 0xd9c07a, 2, 0.4, null);
    for (const s of [-1, 1]) {
      e.fabric(S.blob(S.pts(s * 34, -22, s * 46, -16, s * 47, -1, s * 24, -1, s * 24, -14), 5), { color: 0x7f9a6e, weave: Weave.Velvet, puff: 9, lift: 0.9 });
      for (let i = 0; i < 4; i++) e.flower(s * (27 + i * 5.4), -8 - (i % 2) * 7, 4, i % 2 ? 0xe6c3d0 : 0xf0e6cf, 0xd9b45c, 5);
    }
    e.sprig(S.curve(S.pts(-W + 5, -4, -W + 3, -34, -W + 8, -62)), 0x6f8a5c, 0x86a272, { leafLen: 8, every: 7, w: 1.5 });
  },
  // An oak, with somewhere for an owl.
  (e) => {
    const W = WIDE / 2;
    canvas(e, 0x6f86a0);
    for (let i = 0; i < 9; i++) e.satin(S.star(-W + 10 + (i * 37) % (WIDE - 20), -TALL + 10 + (i * 23) % 22, 3.6, 1.5, 5, i), 0xe6dcb0, i, { w: 1.2 });
    // The trunk, and a way through it: outline, a slit, and the hollow the other way round.
    const trunk = S.blob(S.pts(-34, -1, -29, -30, -35, -60, -31, -100, 0, -106, 31, -100, 35, -60, 29, -30, 34, -1), 5), hollow = S.ellipse(0, -PANE.at, PANE.w - 1, PANE.h - 1, Math.PI / 2, 24);
    const ring: number[] = [];
    for (let i = hollow.length - 2; i >= 0; i -= 2) ring.push(hollow[i]!, hollow[i + 1]!);
    const holed = [...trunk, trunk[0]!, trunk[1]!, ...ring, ring[0]!, ring[1]!];
    e.paint(holed, (x, y, r) => shade(mix(0x947d6c, 0x64545a, clamp01(Math.abs(x + Math.sin(y * 0.07) * 6) / 40)), (r - 0.5) * 0.1), (x, y) => 1.57 + Math.sin(y * 0.06) * 0.22 + x * 0.004, { w: 3.4, len: 17, spacing: 3 });
    for (const [x, y, r] of [[-36, -104, 19], [40, -101, 18], [-12, -117, 20], [18, -115, 21], [-47, -86, 12], [48, -83, 12], [2, -103, 13]] as const) {
      const lump = S.blob(Array.from({ length: 22 }, (_, i) => { const a = (Math.floor(i / 2) / 11) * TAU, q = r * (Math.floor(i / 2) % 2 ? 0.93 : 1.06); return i % 2 ? y + Math.sin(a) * q * 0.86 : x + Math.cos(a) * q; }), 4);
      e.fabric(lump, { color: (x + y) % 3 ? 0x6f8f6c : 0x84a276, weave: Weave.Velvet, puff: r * 0.8, lift: 0.95, shadow: 0.6 });
      for (let i = 0; i < 4; i++) e.satin(S.leaf(x + (e.rnd() - 0.5) * r * 1.3, y + (e.rnd() - 0.5) * r, 7, 4, e.rnd() * 6), 0xa9bf8a, e.rnd() * 3, { w: 1.3 });
    }
    e.satinPath(S.ellipse(0, -PANE.at, PANE.w + 1, PANE.h + 1, 0, 24), 5.4, 0xa38c78, { w: 1.7, closed: true });
    e.paint(S.pts(-W, 0, -W, -9, W, -9, W, 0), (_x, _y, r) => mix(0x6f8f6c, 0x90a878, r), () => -1.4, { w: 1.9, len: 9 });
  },
  // A tower. Somebody is generally at the window.
  (e) => {
    const W = WIDE / 2;
    canvas(e, 0x8b8296);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) {
      const x = -W + 9 + i * 18 + (j % 2) * 9, y = -TALL + 24 + j * 12;
      if (Math.abs(x) < PANE.w + 12 && Math.abs(y + PANE.at) < PANE.h + 8) continue;
      if (x < W - 8 && hash1(i * 13 + j * 7) > 0.35) e.back(S.pts(x - 7, y + 4, x + 7, y + 4, x + 7, y - 4), 0x6d6480, { w: 1.2 });
    }
    for (let i = 0; i < 5; i++) e.fabric(S.rect(-W - 3 + i * 23, -TALL - 13, 14, 20, 1), { color: 0x9a91a6, weave: Weave.Linen, pitch: 1.5, puff: 4, lift: 0.7, shadow: 0.6 });
    e.satinPath(S.pts(-W - 3, -TALL + 8, W + 3, -TALL + 8), 5, 0xb0a7ba, { w: 1.7 });
    frame(e, 0xc9bfcb);
    e.satinPath(S.arc(0, -PANE.at - PANE.h + 1, PANE.w, 9, Math.PI, TAU), 5, 0xc9bfcb, { w: 1.6 });
    e.fabric(S.pts(-20, -PANE.at + PANE.h + 2, 20, -PANE.at + PANE.h + 2, 16, -PANE.at + PANE.h + 26, 9, -PANE.at + PANE.h + 18, 0, -PANE.at + PANE.h + 28, -9, -PANE.at + PANE.h + 18, -16, -PANE.at + PANE.h + 26), { color: 0x5f8a86, weave: Weave.Silk, puff: 5, lift: 0.8, shadow: 0.6 });
    e.satin(S.star(0, -PANE.at + PANE.h + 12, 6, 2.6, 5), 0xe6dcb0, 0.3, { w: 1.3 });
    e.sprig(S.curve(S.pts(W - 6, -3, W - 3, -36, W - 9, -70)), 0x6f8a5c, 0x86a272, { leafLen: 9, every: 7, w: 1.6 });
  },
];

const behind = (g: Rig, w: World, x: number, y: number): boolean => {
  const at = (q: { x: number; y: number }): boolean => Math.abs(q.x - x) < WIDE / 2 + 12 && q.y < y - 4 && q.y > y - TALL - 26;
  void g;
  return at(w.player) || w.enemies.some((q) => !q.dead && !q.hidden && at(q));
};

/** A flat hinged at its foot, `th` radians over from upright: toward you shows its back, away from you its face. */
const board = (g: Rig, paint: number, dir: number, th: number, y: number, a = 1): void => {
  const sy = dir > 0 ? Math.cos(th) - Math.sin(th) : Math.cos(th) + Math.sin(th);
  g.part(dir > 0 && sy < 0 ? 'flat/back' : `flat/${paint}`, 0, y, 0, 1, Math.abs(sy) < 0.03 ? 0.03 : sy, { a });
};

const props: PropArt[] = [
  {
    id: 'th-flat', shadow: 0,
    recipes: {
      'flat/0': PAINT[0]!, 'flat/1': PAINT[1]!, 'flat/2': PAINT[2]!,
      // What it looks like to everybody who works there.
      'flat/back': (e) => {
        canvas(e, 0xb3a78f);
        const W = WIDE / 2, bar = (x0: number, y0: number, x1: number, y1: number): void => void e.satinPath(S.pts(x0, y0, x1, y1), 7, (_x, _y, r) => shade(0x9a7d5c, (r - 0.5) * 0.06), { w: 2, gloss: 0.2 });
        for (const x of [-W + 4, W - 4]) bar(x, -2, x, -TALL + 2);
        for (const y of [-4, -TALL + 4]) bar(-W + 2, y, W - 2, y);
        bar(-W + 4, -PANE.at + PANE.h + 5, W - 4, -PANE.at + PANE.h + 5);
        bar(-W + 6, -4, W - 6, -PANE.at + PANE.h + 3);
        frame(e, 0x8a6d50);
        e.cross(['xx x  x', 'x  x  x', 'x  x  x', 'xx x  x'].map((r) => r), -W + 14, -TALL + 9, 3, { x: 0x6b6078 });
      },
      'flat/shade': (e) => void e.fabric(S.rect(-WIDE / 2 - 6, -7, WIDE + 12, 17, 7), { color: 0x000000, weave: Weave.Felt, shadow: 0 }),
      'flat/brace': (e) => {
        for (const s of [-1, 1]) {
          e.fabric(S.rect(s * 30 - 5, -9, 10, 15, 2), { color: 0x8a6d50, weave: Weave.Corduroy, pitch: 0.9, puff: 4, lift: 1, shadow: 0.7 });
          e.bead(s * 30, 1.6, 1.7, 0xb9a46a);
        }
      },
    },
    draw: (g, p, t, w) => {
      const seen = behind(g, w, p.x, p.y);
      p.n['a'] = damp(p.n['a'] ?? 1, seen ? 0.42 : 1, 9, 1 / 60);
      const born = p.age < 0.6 ? pop(p.age, 0.55) : 1, wob = Math.sin(p.wobble * 17) * p.wobble * 0.05 + jig(t + p.id, 0.9, 0.004);
      g.b.shadow('flat/shade', g.x + 9, g.y + 3, { sx: 1, sy: 1 }, 0.4, 1.6);
      g.part(`flat/${p.n['paint'] ?? 0}`, 0, 0, wob, 1, Math.max(0.03, born), { a: p.n['a'] });
      g.part('flat/brace', 0, 0);
    },
  },
  {
    id: 'th-flatfalling', shadow: 0, recipes: {},
    draw: (g, p) => {
      const k = clamp01(p.age / FALL), dir = p.n['dir'] ?? 1;
      board(g, p.n['paint'] ?? 0, dir, k * k * (Math.PI / 2), dir > 0 ? -TALL : 0, 1 - k * 0.15);
    },
  },
  {
    id: 'th-trap', shadow: 0,
    recipes: {
      'trap/hole': (e) => {
        e.fabric(S.rect(-33, -24, 66, 48, 3), { color: 0x6b5748, weave: Weave.Corduroy, pitch: 1.2, puff: 4, lift: 0.8, shadow: 0.6 });
        e.satin(S.rect(-28, -19.5, 56, 39, 2), 0x150e1e, 0, { w: 2.6, gloss: 0.05 });
        for (const [x, y] of [[-30.6, -21.6], [30.6, -21.6], [-30.6, 21.6], [30.6, 21.6]] as const) e.bead(x, y, 1.6, 0xb9a46a);
      },
      // One leaf, hinged at x = 0, reaching toward +x.
      'trap/leaf': (e) => {
        for (let i = 0; i < 3; i++) e.fabric(S.rect(0.4, -19 + i * 12.8, 27, 12, 1), { color: [0x9a7f62, 0x8d7359, 0xa3876a][i]!, weave: Weave.Corduroy, angle: 1.57, pitch: 0.9, puff: 3, lift: 0.8, shadow: 0.4 });
        e.satinPath(S.pts(1, -12, 17, -12), 3.4, 0x4c4458, { w: 1.3, gloss: 0.7 });
        e.satinPath(S.pts(1, 12, 17, 12), 3.4, 0x4c4458, { w: 1.3, gloss: 0.7 });
        for (const y of [-12, 12]) for (const x of [4, 14]) e.bead(x, y, 1.1, 0xb9a46a);
        e.back(S.ellipse(22, 0, 3.2, 3.6), 0xc7a95c, { w: 1.6, closed: true, gloss: 1 });
      },
      'trap/bolt': (e) => {
        e.fabric(S.rect(-15, -3.2, 30, 6.4, 2.6), { color: 0xa9adb9, weave: Weave.Silk, puff: 2.8, lift: 1.2, gloss: 1, shadow: 0.8, pitch: 0.7 });
        for (const x of [-11, 11]) e.satinPath(S.pts(x, -6, x, 6), 4, 0x4c4458, { w: 1.4 });
        e.bead(5, 0, 2.2, 0xb9a46a);
      },
    },
    draw: (g, p, t, w) => {
      const q = w.t - (p.n['open'] ?? -9), o = q < 0.62 ? smoothstep(0, 0.08, q) * (1 - smoothstep(0.46, 0.62, q)) : p.wobble * 0.12 * Math.abs(Math.sin(p.wobble * 14)), bolt = (p.n['bolt'] ?? 0) - w.t;
      g.part('trap/hole', 0, 0);
      const s = Math.max(0.06, Math.cos(o * 1.62));
      g.part('trap/leaf', -28, 0, 0, s, 1 - o * 0.05);
      g.part('trap/leaf', 28, 0, 0, -s, 1 - o * 0.05);
      if (bolt > 0) g.part('trap/bolt', (1 - smoothstep(7, 6.7, bolt)) * -16 * 1 + (bolt < 0.25 ? (0.25 - bolt) * 70 : 0), 0, 0, 1, 1, { a: clamp01(bolt * 8) });
      void t;
    },
  },
  {
    id: 'th-moon', shadow: 1.15, light: [210, 0xffefcc, 0.5],
    recipes: {
      'moon/disc': (e) => {
        const c = ramp([[0, 0xf3ead2], [0.6, 0xe0d3b4], [1, 0xb9a888]]);
        e.fabric(S.ellipse(0, 0, 29, 29), { color: 0x4d5c86, weave: Weave.Velvet, puff: 15, lift: 1, shadow: 0.8 });
        for (const [x, y, r] of [[-17, -12, 2.6], [-20, 5, 2.2], [-9, 19, 2.4], [-10, -20, 2]] as const) e.satin(S.star(x, y, r * 1.7, r * 0.7, 5, x), 0xe6dcb0, x, { w: 1.1 });
        // The lit part is newspaper and paste, and has a face.
        const m = S.blob(S.pts(4, -28.4, 17, -23, 27, -9, 28.6, 5, 21, 19, 6, 28, 0, 28.6, 5, 19, 5.6, 12, 1.6, 8.6, 4, 4, -3.4, 0.4, 4.4, -6, 3.4, -14), 5);
        e.fabric(m, { color: 0xe9dfc4, weave: Weave.Felt, puff: 12, lift: 1, shadow: 0.6 });
        for (const [x, y, a] of [[16, -14, 0.8], [20, 0, 1.5], [15, 14, 2.2], [11, -21, 0.3], [23, 8, 1.8], [12, 2, 1.2]] as const) e.line(x - Math.cos(a) * 6, y - Math.sin(a) * 6, x + Math.cos(a) * 6, y + Math.sin(a) * 6, c(0.75), { w: 1.1, shadow: 0.1 });
        e.satin(S.ellipse(18, 15, 3, 2.6), 0xcbbb98, 0.4, { w: 1.3 });
        e.satin(S.ellipse(22, -9, 2.4, 2.1), 0xcbbb98, 0.4, { w: 1.3 });
        e.stem(S.curve(S.pts(7, -5.4, 11, -3.4, 15, -5.4)), 0x5b4a5e, { w: 1.7 });
        e.stem(S.curve(S.pts(5, 11.6, 9, 12.6, 12, 9.6)), 0x5b4a5e, { w: 1.5 });
        e.satin(S.ellipse(15, 5, 4, 2.6), 0xdcae9e, 0.3, { w: 1.2, shadow: 0.1 });
      },
    },
    draw: (g, p, t) => g.part('moon/disc', 0, -12, (p.yank ? t * 8 : p.vx * 0.004 + jig(t + p.id, 0.8, 0.05)) + Math.sin(p.wobble * 15) * p.wobble * 0.2, 1, 1, { glow: 0.13 }),
  },
  {
    id: 'th-bulb', shadow: 0.7, light: [150, 0xffc483, 0.62],
    recipes: {
      'bulb/glass': (e) => {
        e.satinPath(S.pts(-3.4, 5, 3.4, 5), 5, 0x8f7a48, { w: 1.3, gloss: 0.9 });
        e.fabric(S.blob(S.pts(-4, 3, -7, -4, -4, -11, 4, -11, 7, -4, 4, 3), 6), { color: 0xffe9bd, weave: Weave.Silk, puff: 6, lift: 1.2, gloss: 1, shadow: 0.5 });
        e.stem(S.curve(S.pts(-2.4, 1, -2, -5, 0, -2.4, 2, -5, 2.4, 1)), 0xe0a13f, { w: 1.1 });
      },
    },
    draw: (g, p, t) => g.part('bulb/glass', 0, -2, p.yank ? t * 14 : Math.sin(p.wobble * 20) * p.wobble * 0.4, 1, 1, { glow: 0.85 + 0.08 * Math.sin(t * 13 + p.id) }),
  },
  {
    id: 'th-cleat',
    recipes: {
      'cleat/block': (e) => {
        e.fabric(S.rect(-15, 1, 30, 11, 3), { color: 0x7d6552, weave: Weave.Corduroy, pitch: 1, puff: 4, lift: 0.9, shadow: 0.8 });
        e.fabric(S.blob(S.pts(-4, 6, -5, -9, -3.6, -19, 3.6, -19, 5, -9, 4, 6), 5), { color: 0xa58a68, weave: Weave.Corduroy, pitch: 0.7, puff: 4, lift: 1.1, shadow: 0.6 });
        for (let i = 0; i < 4; i++) e.stem(S.curve(S.pts(-7.4, -7 + i * 3.4, 0, -4.6 + i * 3.4, 7.4, -7.4 + i * 3.4)), i % 2 ? P.rope : shade(P.rope, -0.07), { w: 2.4 });
        for (const x of [-11, 11]) e.bead(x, 7, 1.5, 0xb9a46a);
      },
    },
    draw: (g, p) => g.part('cleat/block', 0, -2, Math.sin(p.wobble * 18) * p.wobble * 0.12),
  },
  {
    id: 'th-sandbag', shadow: 1.1,
    recipes: {
      'bag/sack': (e) => {
        const b = S.blob(S.pts(-5, -17, 5, -17, 14, -4, 18, 8, 10, 16, -10, 16, -18, 8, -14, -4), 6);
        e.fabric(b, { color: 0xa8967a, weave: Weave.Burlap, pitch: 1.9, puff: 15, lift: 1.05, shadow: 0.85 });
        e.paint(S.blob(S.pts(-3, -17, -9, -24, 0, -22, 9, -24, 3, -17), 4), (_x, _y, r) => mix(0xb8a689, 0x8a7a62, r), () => 1.5, { w: 1.9, len: 6 });
        e.satinPath(S.pts(-5.4, -16.4, 5.4, -16.4), 5, P.rope, { w: 1.5 });
        // the weight, which is a lie
        e.cross(['x xxx', 'x x x', 'x x x', 'x xxx'], -6.5, -1, 2.6, { x: 0x5e4f46 });
        e.back(S.curve(S.pts(-13, 11, 0, 14, 13, 11)), 0x85755c, { w: 1.3 });
      },
    },
    draw: (g, p, t, w) => {
      const h = p.n['h'] ?? 0, land = w.t - (p.n['fell'] ?? -9), sq = land < 0.5 ? Math.exp(-land * 9) * Math.cos(land * 22) : 0, sw = clamp((p.n['sw'] ?? 0) * -0.0022, -0.35, 0.35) * h;
      const shk = (p.n['shake'] ?? 0) > w.t ? jig(t, 60, 0.06) : 0;
      g.part('bag/sack', 0, -8 - h * LIFT, sw + shk + Math.sin(p.wobble * 16) * p.wobble * 0.14 + (p.yank > 0 ? t * 9 : jig(t + p.id, 1.7, 0.04) * h), 1 + sq * 0.24 + h * 0.06, 1 - sq * 0.24 + h * 0.06);
    },
  },
  { id: 'th-spotlight', recipes: {}, shadow: 0, light: [225, 0xffe2ae, 1.5], draw: () => undefined },
  { id: 'th-limelight', recipes: {}, shadow: 0, draw: () => undefined },
  { id: 'th-gaze', recipes: {}, shadow: 0, light: [165, 0xb4d8ff, 1.15], draw: () => undefined },
  {
    id: 'th-steed', shadow: 1.6, light: [170, 0xffe2ae, 0.7],
    recipes: {
      ...horseParts('steed', STAR),
      'steed/posy': (e) => {
        for (let i = 0; i < 7; i++) {
          const x = -13 + i * 4.4, y = Math.sin((i / 6) * 3.14) * 4;
          e.satin(S.leaf(x, y, 7, 4, i), 0x6f9a5c, i, { w: 1.3 });
          e.flower(x, y, 4.6, [0xf0c24a, 0xf6dfe4, 0x8fb4d9][i % 3]!, 0xfff3cf, 5);
        }
      },
    },
    draw: (g, p, t) => {
      const a = p.n['a'] ?? 0, off = p.n['off'] ?? 0, k = clamp01(1 - off * 2);
      g.s = 1.12 * pop(p.age, 0.22);
      g.y -= Math.sin(clamp01(off * 2) * 1.9) * 46;
      g.base = { a: k, glow: 0.1 };
      horseWhole(g, 'steed', a, t, { stride: t * 29, k: 1.45, bob: 6, rear: Math.max(0, Math.sin(t * 29)) * 0.25, wag: 0.4 });
      const c = Math.abs(Math.cos(a));
      g.part('steed/posy', c * 20 + 4, Math.sin(a) * 12 - 22, -0.5, 0.9, 0.9);
    },
  },
];

// ------------------------------------------------------------------ what is on the floor

const flowerings: Recipe[] = [
  (e) => {
    e.stem(S.curve(S.pts(-15, 9, -5, 4, 3, -1)), 0x5f8a48, { w: 2 });
    e.satin(S.leaf(-9, 6, 9, 4.6, -2.4), 0x86a866, 1, { w: 1.5 });
    e.flower(7, -3, 8.4, 0xe9b7c4, 0xf0d98a, 7);
    e.flower(7, -3, 4.6, 0xd98aa2, 0xf0d98a, 5);
  },
  (e) => {
    e.fabric(S.pts(-15, 10, -3, 6, 3, 13, -8, 17), { color: 0xe9dcc3, print: Print.Dots, color2: 0x8fb4b0, scale: 5, puff: 4, lift: 0.8 });
    for (const a of [-1.2, -0.6, 0]) e.stem(S.curve(S.pts(-7, 11, 0, 5 + a * 3, 7, -2 + a * 7)), 0x5f8a48, { w: 1.6 });
    for (const [x, y, c] of [[2, -8, 0xf3e6cf], [10, -3, 0xe9c25a], [8, 6, 0xb9a3d9], [1, 1, 0xf0c3cf]] as const) e.flower(x, y, 6.4, c, 0xf0d98a, 6);
  },
  (e) => {
    e.stem(S.curve(S.pts(-13, 8, -4, 5, 4, 0)), 0x5f8a48, { w: 1.9 });
    e.satin(S.leaf(-6, 6, 10, 4.4, -0.2), 0x86a866, 1, { w: 1.5 });
    e.paint(S.ellipse(7, -3, 8, 7), (_x, _y, r) => mix(0xfff6e2, 0xe9cf9c, r), (x, y) => Math.atan2(y + 3, x - 7), { w: 1.7, len: 6 });
  },
];

const inLight = (w: World, h: Hazard): boolean => {
  const a = w.thread.anchor();
  return !!a && (w.thread.tally?.beads ?? 0) > 0 && h.data > 0.5 && dist(a.x, a.y, h.x, h.y) < SPOT + 8;
};

const hazards: HazardArt[] = [
  {
    kind: 'th-spot',
    recipes: {
      // Light, as nearly as it can be sewn: three rounds of fine cloth, one inside another.
      'spot/pool': (e) => {
        e.fabric(S.ellipse(0, 0, 48, 48, 0, 60), { color: 0xffe6b8, weave: Weave.Felt, pitch: 5, puff: 0, shadow: 0 });
      },
      // Gold, because it is good for you. White dashes on this floor mean something else.
      'spot/dash': (e) => void e.line(-6, 0, 6, 0, 0xffc765, { w: 3, gloss: 0.5, shadow: 0.5 }),
      'spot/lamp': (e) => void e.bead(0, 0, 3.2, 0xffd98a, { shadow: 0.4 }),
    },
    draw: (g, h, t, w) => {
      const k = h.data;
      if (k < 0.02) return;
      const R = SPOT * k, hot = inLight(w, h), ox = noise1(t * 1.7, 3) * 1.6, oy = noise1(t * 1.7, 4) * 1.6;
      for (let q = 0; q < 5; q++) g.part('spot/pool', ox, oy, 0, (R / 48) * (1 - q * 0.045), undefined, { a: 0.03 * (hot ? 1.7 : 1), glow: hot ? 1.5 : 1.25 });
      const n = 26;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + t * (hot ? 0.9 : 0.12), x = ox + Math.cos(a) * R, y = oy + Math.sin(a) * R;
        if (hot) {
          const on = (i + Math.floor(t * 9)) % 2 === 0;
          g.part('spot/lamp', x, y, 0, on ? 1.15 : 0.8, undefined, { a: k, glow: on ? 1.5 : 0.35 });
        } else g.part('spot/dash', x, y, a + Math.PI / 2, 0.9, 1, { a: 0.85 * k, glow: 0.45 });
      }
    },
  },
  {
    kind: 'th-mimic',
    recipes: { 'mimic/stitch': (e) => void e.line(-6.2, 0, 6.2, 0, P.ice, { w: 3.7, shadow: 0.8, gloss: 0.7 }), 'mimic/pin': (e) => void e.line(-4, 0, 4, 0, 0x8fa4c4, { w: 3.6, shadow: 0.7 }) },
    draw: (g, h, t) => {
      const L = dist(h.x, h.y, h.x2, h.y2);
      if (L < 6) return;
      const gone = h.data ? 1 - clamp01((h.dur - h.t) / 0.45) : 0, late = h.data ? 1 : clamp01((h.dur - h.t) / 0.4), nx = -(h.y2 - h.y) / L, ny = (h.x2 - h.x) / L;
      const vib = Math.exp(-h.t * 7) * 7;
      along(g, 'mimic/stitch', 0, -5, h.x2 - h.x, h.y2 - h.y - 5, 13.4, (u, i) => {
        const s = Math.sin(u * Math.PI), o = s * (Math.sin(t * 52) * vib + Math.sin(t * 1.9 + h.id) * 1.6) + gone * 26 * Math.sin(u * 11 + h.id) * s, q = hash1(i + h.id * 31) - 0.5;
        return [nx * o, ny * o + gone * 10 * hash1(i * 3), gone * q * 3.4, (1 - gone) * late];
      }, 0.32 * (1 - gone));
      for (const [x, y] of [[0, 0], [h.x2 - h.x, h.y2 - h.y]] as const) g.part('mimic/pin', x, y - 5, Math.atan2(h.y2 - h.y, h.x2 - h.x), 1, 1, { a: (1 - gone) * late });
    },
  },
  {
    // Hers over yours: it counts.
    kind: 'th-xstitch',
    recipes: { 'mimic/x': (e) => {
      for (const s of [-1, 1]) e.line(-8.5, -8.5 * s, 8.5, 8.5 * s, 0x7a4a1a, { w: 5.2, shadow: 0.4 });
      e.line(-8, -8, 8, 8, 0xf6c04a, { w: 3.4, gloss: 0.8, shadow: 0 });
      e.line(8, -8, -8, 8, 0xffd978, { w: 3.4, gloss: 0.8, shadow: 0.4 });
    } },
    draw: (g, h) => g.part('mimic/x', 0, -6, 0, pop(h.t, 0.22), undefined, { glow: 0.1 }),
  },
  {
    // Where she can reach, and where she cannot: both edges, in chalk.
    kind: 'th-ring',
    recipes: { 'ring/dash': (e) => void e.line(-6, 0, 6, 0, P.chalk, { w: 2.5, shadow: 0, gloss: 0 }), 'ring/tick': (e) => void e.satin(S.pts(-5, -4, 5, 0, -5, 4), P.chalk, 1.57, { w: 1.6, shadow: 0 }) },
    draw: (g, h, t) => {
      const k = clamp01(h.t / h.dur), a = smoothstep(0, 0.2, k) * 0.8, dir = h.data;
      for (const [R, n] of [[HEART, 22], [REACH, 46]] as const) for (let i = 0; i < n; i++) {
        const b = (i / n) * TAU + dir * t * 0.5;
        g.part('ring/dash', Math.cos(b) * R, Math.sin(b) * R, b + Math.PI / 2, (R / n) * 0.36, 1, { a, glow: 0.5 + 0.5 * k });
      }
      for (let i = 0; i < 8; i++) {
        const b = (i / 8) * TAU + dir * (t * 1.6 + k * k * 1.4), R = (HEART + REACH) / 2;
        g.part('ring/tick', Math.cos(b) * R, Math.sin(b) * R, b + (dir * Math.PI) / 2, 0.8, 0.8, { a: a * 0.7, glow: 0.4 });
      }
    },
  },
  {
    kind: 'th-ribbon', recipes: {},
    draw: (g, h, t, w) => {
      const e = w.enemies.find((q) => q.id === h.owner);
      if (e) ribbon(g, e.x - h.x, e.y - h.y, h.data, e.n['dir'] ?? 1, t, clamp01(h.t * 6));
    },
  },
  {
    // Wound up tight, then all of it at once.
    kind: 'th-unwind', recipes: {},
    draw: (g, h, t) => {
      const k = clamp01(h.t / h.dur), R = h.r * (1 - (1 - k) ** 3), al = 1 - smoothstep(0.6, 1, k);
      for (let j = 0; j < 5; j++) {
        const p: number[] = [];
        for (let i = 0; i <= 14; i++) {
          const u = i / 14, a = (j / 5) * TAU + k * 7 - u * 2.6 * (1 - k * 0.55), r = R * u;
          p.push(Math.cos(a) * r, Math.sin(a) * r - 10 * (1 - u) + Math.sin(t * 20 + i) * 3 * u);
        }
        satin(g, p, t * 9 + j, 0.5, al, 1.1, 0.8, true);
      }
    },
  },
  {
    kind: 'th-wrap', recipes: {},
    draw: (g, h, t, w) => {
      const e = w.enemies.find((q) => q.id === h.owner), k = clamp01(h.t / h.dur);
      if (!e) return;
      const p: number[] = [], a0 = Math.atan2(e.y - h.y, e.x - h.x), r0 = dist(e.x, e.y, h.x, h.y);
      for (let i = 0; i <= 26; i++) {
        const u = i / 26, a = a0 - u * (3 + k * 9), r = lerp(r0, 6, u ** 0.7);
        p.push(Math.cos(a) * r, Math.sin(a) * r * 0.9 - 9 - (1 - u) * 14);
      }
      satin(g, p, t * 9, 0.6, 1, 0.8, 1);
    },
  },
  {
    kind: 'th-cue',
    recipes: {
      'cue/mark': (e) => {
        for (const x of [-4.4, 3]) {
          e.bead(x, 2, 2.6, P.ice, { shadow: 0.3 });
          e.satinPath(S.curve(S.pts(x - 1.6, 1.4, x - 1.6, -3, x + 2, -6)), (u) => 3 * (1 - u * 0.7), P.ice, { w: 1.2, shadow: 0.3 });
        }
      },
    },
    draw: (g, h, t) => {
      const R = h.r + 13, a = clamp01(h.t * 5);
      for (let i = 0; i < 4; i++) {
        const b = t * 3.4 + (i / 4) * TAU;
        g.part('cue/mark', Math.cos(b) * R, Math.sin(b) * R * 0.62 + (h.data ? 14 : 5), Math.sin(b) * 0.3, 0.85, 0.85, h.data ? { a, glow: 0.35, r: 1.15, g: 0.86, b: 0.5 } : { a, glow: 0.7 });
      }
    },
  },
  {
    kind: 'th-rope',
    recipes: { 'rope/seg': (e) => {
      for (let i = 0; i < 6; i++) e.line(-8 + i * 2.9, 1.5, -5.6 + i * 2.9, -1.5, i % 2 ? P.rope : shade(P.rope, 0.06), { w: 2.5, shadow: 0.45, gloss: 0.2 });
    } },
    draw: (g, h, t, w) => {
      const b = w.props.find((q) => q.def.id === 'th-sandbag' && q.x === h.x2 && q.y === h.y2), k = b?.n['h'] ?? 1, x = h.x2 - h.x, y = h.y2 - h.y - 22 - LIFT * k;
      const sag = (1 - k) * 12 + 2;
      along(g, 'rope/seg', 0, -h.data, x, y, 14, (u) => [0, Math.sin(u * Math.PI) * sag, 0, 1]);
      // where it would come down
      const n = 18;
      if (k > 0.5) for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + t * 0.2;
        g.part('stare/dash', x + Math.cos(a) * THUD, h.y2 - h.y + Math.sin(a) * THUD, a + 1.57, 0.7, 0.8, { a: 0.3, glow: 0.05, r: 0.8, g: 0.8, b: 0.95 });
      }
    },
  },
  {
    kind: 'th-ropecut', recipes: {},
    draw: (g, h, t) => {
      const k = clamp01(h.t / h.dur), x = h.x2 - h.x, y = h.y2 - h.y;
      along(g, 'rope/seg', 0, 0, x * (1 - k * 0.6), y * (1 - k * 0.6) + k * 26, 14, (u) => [Math.sin(u * 7 + t * 24) * 9 * k * u, Math.cos(u * 6 + t * 21) * 9 * k * u, Math.sin(u * 5 + t * 20) * 0.7 * k * u, 1 - k * k]);
    },
  },
  {
    // The view from Row C.
    kind: 'th-stare',
    recipes: {
      'stare/lens': (e) => {
        e.fabric(S.ellipse(0, 0, 29, 29, 0, 40), { color: 0xcfe6ff, weave: Weave.Felt, pitch: 4, puff: 0, shadow: 0 });
      },
      'stare/dash': (e) => void e.line(-5, 0, 5, 0, P.ice, { w: 2.2, gloss: 0, shadow: 0.2 }),
      // Brass, so that nobody takes it for chalk. It cannot hurt you. It can only think less of you.
      'stare/rim': (e) => void e.satinPath(S.pts(-7, 0, 7, 0), 4, 0x8d7d58, { w: 1.4, gloss: 0.8, shadow: 0.5 }),
    },
    draw: (g, h, t, w) => {
      const k = pop(h.t, 0.3), a = w.thread.anchor(), n = w.thread.tally, on = !!a && !!n && n.beads > 0 && watched(h, a.x, a.y), like = on && n.patterns.length > 0;
      // Two rounds of cold light with no line between them.
      for (const s of [-1, 1]) for (let q = 0; q < 3; q++) g.part('stare/lens', s * SPREAD, 0, 0, (LENS / 29) * k * (1 - q * 0.07), undefined, { a: 0.045, glow: on && !like ? 1.8 : 1.1 });
      const gap = Math.acos(SPREAD / LENS), m = 17;
      for (const s of [-1, 1]) for (let i = 0; i < m; i++) {
        // The rim, less the part inside the other round.
        const b = (s > 0 ? Math.PI : 0) + gap + ((i + 0.5 + ((t * 0.7) % 1)) / m) * (TAU - gap * 2) - (((i + 0.5 + ((t * 0.7) % 1)) / m) > 1 ? TAU - gap * 2 : 0);
        const x = s * SPREAD + Math.cos(b) * LENS * k, y = Math.sin(b) * LENS * k;
        if (like && i % 2) g.part('spot/lamp', x, y, 0, 0.8, undefined, { glow: 0.9 });
        else g.part('stare/rim', x, y, b + Math.PI / 2, 1, on && !like ? 1.4 : 1, { a: 0.92, glow: on && !like ? 0.6 : 0.08 });
      }
      // Along the eye line, for as far as politeness allows.
      const ex = h.x2 - h.x, ey = h.y2 - h.y - 26, L = Math.hypot(ex, ey) || 1, far = Math.max(0, L - 64);
      for (const s of [-1, 1]) for (let q = 26; q < far; q += 22) {
        const u = 1 - (q + ((t * 40) % 22)) / L;
        if (u < 0.12) continue;
        g.part('stare/dash', lerp(s * SPREAD, ex + s * 7, 1 - u), lerp(0, ey, 1 - u), Math.atan2(ey, ex - s * (SPREAD - 7)), 0.7, 0.7, { a: 0.35 * (1 - u) + 0.12, glow: 0.3 });
      }
    },
  },
  {
    kind: 'th-bouquet',
    recipes: { 'posy/0': flowerings[0]!, 'posy/1': flowerings[1]!, 'posy/2': flowerings[2]! },
    draw: (g, h) => {
      const i = Math.floor(h.data), late = i * 0.05, k = clamp01((h.t - late) / 0.6), x0 = h.x2 - h.x, y0 = h.y2 - h.y, z = Math.sin(k * Math.PI) * 120, a = clamp01((h.dur - h.t) / 0.7);
      if (h.t < late) return;
      const b = k >= 1 ? Math.exp(-(h.t - late - 0.6) * 8) * Math.abs(Math.sin((h.t - late) * 16)) * 8 : 0;
      g.part(`posy/${i % 3}`, lerp(x0, 0, k), lerp(y0, 0, k) - z - b, (h.data % 1) * 6 + (1 - k) * 9, 1.12, 1.12, { a: a * clamp01((h.t - late) * 12) });
    },
  },
  {
    // What comes through a window: the only warm thing under a falling house.
    kind: 'th-pane',
    recipes: {
      'pane/light': (e) => void e.fabric(S.rect(-PANE.w, -PANE.h, PANE.w * 2, PANE.h * 2, 1), { color: 0xffe0a6, weave: Weave.Felt, pitch: 4, puff: 0, shadow: 0 }),
      'pane/bar': (e) => void e.satinPath(S.pts(-PANE.w, 0, PANE.w, 0), 3.4, 0xf0c566, { w: 1.4, gloss: 0.6, shadow: 0.3 }),
    },
    draw: (g, h, t) => {
      const k = pop(h.t, 0.16), a = clamp01((h.dur - h.t) / 0.1), f = 0.5 + 0.5 * Math.sin(t * 22);
      g.part('pane/light', 0, 0, 0, k, k, { a: 0.34 * a, glow: 1.1 + f * 0.4 });
      for (const s of [-1, 1]) {
        g.part('pane/bar', 0, s * PANE.h * k, 0, k, 1, { a, glow: 0.5 + f * 0.4 });
        g.part('pane/bar', s * PANE.w * k, 0, Math.PI / 2, (PANE.h / PANE.w) * k, 1, { a, glow: 0.5 + f * 0.4 });
      }
    },
  },
  {
    kind: 'th-flatfall', recipes: {},
    draw: (g, h) => {
      if (h.t < FALL) return;
      const back = h.dur - h.t, th = back < 0.6 ? (Math.PI / 2) * smoothstep(0, 0.6, back) : Math.PI / 2, dir = h.y2 > h.y ? 1 : -1, bump = Math.exp(-(h.t - FALL) * 10) * Math.sin((h.t - FALL) * 40) * 0.05;
      board(g, h.data, dir, th + bump, 0);
      g.part('flat/brace', 0, 0);
    },
  },
  {
    kind: 'th-socket',
    recipes: { 'bulb/shell': (e) => {
      const n = 5, out: number[] = [];
      for (let i = 0; i <= 40; i++) {
        const a = -0.25 + (i / 40) * (Math.PI + 0.5), r = 1 + Math.abs(Math.sin((i / 40) * Math.PI * n)) * 0.09;
        out.push(Math.cos(a) * 15 * r, Math.sin(a) * 12.4 * r - 1);
      }
      e.fabric(out, { color: 0x8c7748, weave: Weave.Silk, puff: 7, lift: 1.1, gloss: 0.9, shadow: 0.8 });
      for (let i = 1; i < n; i++) {
        const a = -0.1 + (i / n) * (Math.PI + 0.2);
        e.stem(S.pts(Math.cos(a) * 3, Math.sin(a) * 2 - 1, Math.cos(a) * 14, Math.sin(a) * 11.6 - 1), 0x5f5030, { w: 1.2 });
      }
    } },
    draw: (g) => g.part('bulb/shell', 0, 5),
  },
  {
    // Hit your mark.
    kind: 'th-mark',
    recipes: { 'mark/tape': (e) => {
      for (const s of [-1, 1]) e.fabric(S.xf(S.rect(-19, -3.6, 38, 7.2, 0.6), { rot: s * 0.72 }), { color: 0xd6cfc0, weave: Weave.Linen, pitch: 1.1, puff: 1.6, lift: 0.5, shadow: 0.35, fray: 1.2 });
    } },
    draw: (g, h) => g.part('mark/tape', 0, 4, h.data - 0.5, 1, 0.8),
  },
];

// ------------------------------------------------------------------ things said

const say = (...lines: number[][]): Recipe => (e) => {
  for (const c of [0x2a2440, P.ice]) for (const l of lines) e.stem(S.curve(l), c, { w: c === P.ice ? 2 : 4.4, shadow: c === P.ice ? 0 : 0.4, gloss: 0.3 });
};

/** What comes up round a mended tear in here: rosettes, stars, and the flowers people throw. */
const BLOOMS: Record<string, Recipe> = {
  'bloom/rosette': (e) => {
    for (const s of [-1, 1]) e.satin(S.pts(s * 1, 3, s * 7, 4, s * 8.4, 16, s * 5, 13.4, s * 2, 16), 0x5f8a94, 1.4, { w: 1.5, gloss: 0.8 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      e.satin(S.leaf(Math.cos(a) * 3.4, Math.sin(a) * 3.4, 8, 4.6, a, 0.7), i % 2 ? 0x7fa9b4 : 0xe9dcc3, a + 1.57, { w: 1.4, gloss: 0.8 });
    }
    e.button(0, 0, 4.6, 0xf0c969, 2, 0.4, 0xfff4e2);
  },
  'bloom/star': (e) => {
    e.fabric(S.star(0, 0, 11, 5, 5, -1.2), { color: 0xe6cf8c, weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 1, shadow: 0.7 });
    e.back(S.star(0, 0, 9, 4, 5, -1.2), 0xb99a52, { w: 1.1, closed: true });
  },
  'bloom/carnation': (e) => {
    e.stem(S.curve(S.pts(0, 15, -1.6, 8, 0, 1)), 0x5f8a48, { w: 1.9 });
    e.satin(S.leaf(-1, 11, 9, 3.6, -2.6), 0x86a866, 1, { w: 1.5 });
    e.satin(S.leaf(-0.6, 9, 9, 3.6, -0.5), 0x7b9f5c, 1, { w: 1.5 });
    for (const [R, n, c] of [[9.4, 13, 0xd98aa8], [6.6, 10, 0xe9a9bf], [3.8, 7, 0xf6d6e0]] as const) for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R;
      e.satin(S.leaf(0, -2, R, 4.2, a, 0.78), shade(c, (e.rnd() - 0.5) * 0.06), a + 0.4, { w: 1.4 });
    }
  },
  'bloom/spray': (e) => void e.sprig(S.curve(S.pts(-12, 7, -2, 2, 12, -7)), 0x5f8a58, 0x8fb08a, { leafLen: 11, every: 7, w: 1.8 }),
};

export const THEATRE_ART: ArtPack = {
  extra: BLOOMS,
  creatures: [sequin, wig, dove, understudy, dancer, horse, horsefront, horseback, prompter, stagehand, critic],
  props, hazards,
  shots: [
    { kind: 'word0', turn: 'none', r: 7, recipe: say(S.pts(-11, 0, -8, -5, -6, 3, -3, -4, 0, 3, 3, -4, 5, 2, 10, -1)) },
    { kind: 'word1', turn: 'none', r: 7, recipe: say(S.pts(-10, -6, -9, 1, -5, 3, -4, -2, -8, -1), S.pts(-1, 3, 0, -3, 3, -2, 4, 3), S.pts(8, -6, 8, 3, 11, 2)) },
    { kind: 'word2', turn: 'none', r: 7, recipe: say(S.pts(-10, 2, -7, -5, -4, 2, -8, 0), S.pts(-1, -3, 0, 3, 3, -2, 5, 3, 7, -3, 8, 6, 4, 7)) },
    { kind: 'notice', turn: 'aim', r: 10, recipe: (e) => {
      e.fabric(S.rect(-15, -5.4, 30, 10.8, 4.6), { color: 0xe9e4da, weave: Weave.Felt, puff: 5, lift: 1.1, shadow: 0.8 });
      for (let i = 0; i < 3; i++) e.run(S.pts(-12, -2.6 + i * 2.6, 12, -2.6 + i * 2.6), 0x6b6480, { w: 1, len: 2.2, gap: 1, shadow: 0 });
      e.satinPath(S.pts(0, -5.8, 0, 5.8), 4.4, 0xbfe4f5, { w: 1.4 });
      e.satin(S.ellipse(14.4, 0, 2.6, 4.6), 0xb9b2be, 0, { w: 1.2 });
    } },
  ],
};
