// "After all I've done for you": two empty gloves, a company of marionettes, and a great deal of string.
// Everything over the stage (bars, lines, hands that are up) is drawn by one prop, `pup-flies`, on top of the rest;
// a hand that is within reach, or a puppet with its feet on the boards, is drawn in its proper place among the actors.
import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { TAU, clamp, clamp01, lerp, segIntersect, smoothstep } from '../../core/math.ts';
import { hash1 } from '../../core/rng.ts';
import type { ArtPack } from './types.ts';
import type { Rig } from '../../view/rigs.ts';
import type { Enemy } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { DrawOpts } from '../../gfx/batch.ts';
import { FRAY, eye } from '../fray.ts';
import { type Batten, FLY, type Line, PINCH, Pup, Rope, type Stage, heightOf, promise, sideOf, stageOf } from '../../content/bosses/puppeteer.ts';

const INK: Rgb = 0x2b2438, NIGHT: Rgb = 0x1b1626, KID: Rgb = 0xe2dad2, KID_DARK: Rgb = 0xa59bb0, CORD: Rgb = 0xe0d6c4, WOOD: Rgb = 0x7a6248, BRASS: Rgb = 0xa48a52;

// ------------------------------------------------------------------ recipes: the gloves

const kid = { color: KID, weave: Weave.Silk, lift: 0.95, pitch: 2.6, gloss: 0.55, angle: 1.2 } as const;
const SEAM = shade(KID_DARK, 0.03);

/** The back of the hand: narrow at the wrist, three darts, four knuckles. */
const glovePalm = (e: Emb): void => {
  const p = S.blob(S.pts(-18, -36, 0, -39, 18, -36, 26, -16, 34, 5, 35, 21, 24, 31, 8, 34, -8, 34, -24, 31, -35, 20, -33, 2, -26, -16), 6);
  e.fabric(p, { ...kid, puff: 22, shadow: 0.55 });
  for (const [k, l] of [[-1, 0], [0, 3], [1, 0]] as const) {
    e.stem(S.curve(S.pts(k * 9.5, -17 - l, k * 12, 0, k * 16, 20 + l)), SEAM, { w: 2.2, shadow: 0.6 });
    e.knot(k * 9.4, -19 - l, 1.9, SEAM, { shadow: 0.5 });
  }
  for (const x of [-24.5, -8.4, 8.4, 24.5]) e.back(S.arc(x, 27 - Math.abs(x) * 0.14, 5.6, 3.4, Math.PI + 0.6, TAU - 0.6, 5), SEAM, { w: 1.1 });
};
/** Three lengths of finger. Pivot at the joint, pointing down. */
const joint = (len: number, w0: number, w1: number, tip: boolean) => (e: Emb): void => {
  const a = w0 / 2, b = w1 / 2;
  e.fabric(S.blob(tip ? S.pts(-a, -6, a, -6, a, len * 0.35, b, len * 0.72, b * 0.45, len * 0.98, -b * 0.45, len * 0.98, -b, len * 0.72, -a, len * 0.35) : S.pts(-a, -6, a, -6, (a + b) / 2, len * 0.5, b, len, 0, len + b * 0.7, -b, len, -(a + b) / 2, len * 0.5), 6), { ...kid, puff: a * 1.05, shadow: 0.3 });
  // the seam down the side of a glove finger, and over the end of it
  if (tip) e.back(S.curve(S.pts(a * 0.66, -2, a * 0.7, len * 0.4, b * 0.55, len * 0.74, 0, len * 0.84)), SEAM, { w: 1 });
  else e.back(S.pts(a * 0.7, 0, b * 0.72, len), SEAM, { w: 1 });
};

/** Pivot at the wrist. A frill, a black sleeve, and then only threads, going up. */
const cuff = (e: Emb): void => {
  const top = 46;
  for (let i = 0; i < 110; i++) {
    // Thick at the wrist, a few long wisps at the end of it.
    const u = e.rnd() * 2 - 1, k = Math.pow(e.rnd(), 2.6), x = u * 31, h = (1 - u * u * 0.55) * (10 + k * 104), lean = (e.rnd() - 0.5) * (6 + k * 26) + u * 5;
    const y0 = -top + 8 - e.rnd() * 8, c = e.rnd() < 0.18 ? 0x6d5a86 : mix(0x3a3050, NIGHT, e.rnd());
    e.back(S.curve(S.pts(x, y0, x + lean * 0.2, y0 - h * 0.45, x + lean, y0 - h)), c, { w: 2 - k * 0.7, len: 15, gloss: 0.3, shadow: 0.3 });
  }
  const sl = S.blob(S.pts(-23, 2, -25, -14, -30, -34, -33, -top, 0, -top - 4, 33, -top, 30, -34, 25, -14, 23, 2, 0, 5), 5);
  e.fabric(sl, { color: 0x352b4c, weave: Weave.Velvet, puff: 18, lift: 1, shadow: 0.8 });
  // it comes apart from the top
  for (let i = 0; i < 46; i++) {
    const u = (i / 45) * 2 - 1, x = u * 32 + (e.rnd() - 0.5) * 2;
    e.line(x, -top + 7 + e.rnd() * 9, x + u * 3, -top - 4 - e.rnd() * 9, mix(0x453a60, NIGHT, e.rnd()), { w: 2.1, gloss: 0.3 });
  }
  for (const y of [-9.5, -4.5]) e.satinPath(S.curve(S.pts(-25, y - 3, 0, y + 2, 25, y - 3)), 2.6, BRASS, { w: 1.4, gloss: 0.9 });
  // frill
  const frill = (y: number, r: number, drop: number, c: Rgb, n: number): void => {
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1, x = u * r, sag = 5 * (1 - u * u), w = (r / n) * 2.6;
      const q = S.xf(S.blob(S.pts(-w * 0.32, -4, w * 0.32, -4, w * 0.56, drop * 0.7, w * 0.3, drop, 0, drop + 2, -w * 0.3, drop, -w * 0.56, drop * 0.7), 4), { x: x * 0.86, y: y + sag, rot: -u * 0.36 });
      e.fabric(q, { color: c, weave: Weave.Linen, puff: 4, lift: 1.1, shadow: 0.7, pitch: 1.3 });
      e.back(S.xf(S.arc(0, drop * 0.72, w * 0.42, drop * 0.24, 0.2, Math.PI - 0.2, 6), { x: x * 0.86, y: y + sag, rot: -u * 0.36 }), shade(c, -0.16), { w: 1 });
    }
  };
  frill(1, 34, 16, 0xbfb5cc, 9);
  frill(-3, 31, 13, 0xece6e6, 8);
};
/** The cufflink. It is looking at you. */
const link = (e: Emb): void => {
  e.button(0, 0, 14.5, 0x756e90, 2, 0.3, null, { gloss: 1, twist: 2 });
  e.satin(S.ellipse(0, 0, 10.8, 10.8), 0x120d1a, 0.4, { w: 1.5, shadow: 0.2 });
};
const lid = (e: Emb): void => {
  // hangs from the top edge of the socket; stretched down to shut
  e.fabric([...S.arc(0, 0, 12, 12, Math.PI, TAU, 14), 11.4, 2, 0, 3.6, -11.4, 2], { color: 0x5a4d78, weave: Weave.Velvet, puff: 5, lift: 1, shadow: 0.5 });
  e.back(S.curve(S.pts(-11.4, 1.8, 0, 3.4, 11.4, 1.8)), 0xa294bd, { w: 1.4 });
};

// ------------------------------------------------------------------ poses for the hands

/** One finger: angle from hanging straight (positive toward the thumb), bend of the outer half, how far it is curled out of sight. */
type Finger = readonly [a: number, b: number, c: number];
interface Hold {
  /** thumb, index, middle, ring, little */
  f: readonly [Finger, Finger, Finger, Finger, Finger];
  rot?: number;
  sx?: number;
  sy?: number;
  dx?: number;
  dy?: number;
  /** Eyelid: 0 wide, 1 shut. Negative is alarm. */
  lid?: number;
}
const open: Hold['f'] = [[0.95, -0.35, 0.1], [0.2, -0.05, 0.12], [0.05, 0, 0.08], [-0.08, 0.04, 0.12], [-0.26, 0.1, 0.2]];
const pinch: Hold['f'] = [[0.3, -0.42, 0.12], [0.02, 0.34, 0.2], [-0.2, 0.12, 0.3], [-0.42, 0.05, 0.26], [-0.72, -0.05, 0.2]];
const claw: Hold['f'] = [[1.0, -0.8, 0.2], [0.3, -0.3, 0.45], [0.1, -0.1, 0.45], [-0.14, 0.12, 0.45], [-0.4, 0.36, 0.45]];
const flat: Hold['f'] = [[1.3, -0.3, 0], [0.42, 0, 0], [0.14, 0, 0], [-0.14, 0, 0], [-0.44, 0, 0]];
const together: Hold['f'] = [[0.8, -0.2, 0], [0.1, 0, 0], [0.035, 0, 0], [-0.035, 0, 0], [-0.11, 0, 0]];
const fist: Hold['f'] = [[0.5, -0.9, 0.35], [0.06, 0, 0.8], [0.02, 0, 0.8], [-0.03, 0, 0.8], [-0.08, 0, 0.8]];
const loose: Hold['f'] = [[0.7, -0.5, 0.25], [0.12, -0.12, 0.38], [-0.02, -0.06, 0.46], [-0.14, 0.02, 0.5], [-0.3, 0.1, 0.5]];

const HOLDS: Record<string, Hold> = {
  idle: { f: open, lid: 0.22 },
  reach: { f: [[1.05, -0.4, 0.1], [0.28, 0.05, 0.05], [0.1, 0.02, 0], [-0.1, 0, 0], [-0.34, 0, 0.05]], sy: 1.04, lid: 0.1 },
  grip: { f: fist, lid: 0.3 },
  dip: { f: fist, lid: 0.5, dy: 22, rot: 0.1 },
  jolt: { f: flat, dy: -26, lid: -0.4, rot: -0.12 },
  lift: { f: loose, lid: 0.3, sy: 1.05 },
  raise: { f: [[0.8, -0.2, 0], [0.12, 0, 0], [0.04, 0, 0], [-0.04, 0, 0], [-0.13, 0, 0]], rot: -0.16, sy: 0.96, lid: 0.42 },
  fall: { f: flat, rot: 0.05, sx: 0.92, sy: 1.12, lid: 0.55 },
  slam: { f: flat, sx: 1.12, sy: 0.8, dy: 10, lid: 0.6 },
  drum: { f: open, sy: 0.9, dy: 6, lid: 0.45 },
  held: { f: claw, lid: -0.5, sy: 1.06 },
  rush: { f: claw, lid: -0.2, rot: 0.1 },
  pick: { f: pinch, rot: 0.32, lid: 0.35 },
  tie: { f: pinch, rot: 0.06, lid: 0.45 },
  offer: { f: pinch, lid: 0, rot: 0.2 },
  grab: { f: claw, lid: -0.35, rot: -0.1 },
  /** On its first two fingers, like a man with nowhere particular to be. */
  walk: { f: [[0.5, -1, 0.5], [0.1, 0, 0], [-0.02, 0, 0], [-0.1, 0, 0.94], [-0.2, 0, 0.94]], lid: 0.12, dy: -10 },
  cock: { f: [[0.12, -0.1, 0.1], [0.34, 0.1, 0.25], [0.16, 0.9, 0.78], [-0.24, 0.04, 0.2], [-0.5, 0.1, 0.24]], lid: 0.6 },
  flick: { f: [[1.25, -0.3, 0], [0.42, 0, 0.1], [0.02, 0, -0.25], [-0.36, 0, 0.12], [-0.7, 0, 0.1]], lid: 0.2, sy: 1.08 },
  twirl: { f: pinch, lid: 0.3 },
  lead: { f: pinch, lid: 0.32, rot: -0.08 },
  heave: { f: pinch, lid: 0.5, rot: -0.3, dy: -8, sy: 1.05 },
  tug: { f: pinch, lid: 0.6, rot: 0.34, dy: -26 },
  part: { f: together, rot: 0.5, lid: 0.2 },
  wide: { f: flat, rot: -0.62, dx: 16, dy: -12, lid: 0.55, sy: 1.04 },
  smack: { f: together, rot: 1.08, sy: 1.06, lid: 0.7 },
  pressed: { f: together, rot: 0.92, lid: 0.55 },
  dragged: { f: flat, rot: -0.3, lid: -0.6, sy: 1.1 },
  swing: { f: flat, rot: 1.0, lid: -0.8, sy: 1.08 },
  clapped: { f: together, rot: 0.95, sx: 0.94, sy: 1.04, lid: -0.9 },
  ouch: { f: flat, lid: 0.9 },
  swoon: { f: loose, rot: 1.25, sy: 0.94, dy: 14, lid: 0.95 },
  limp: { f: [[1.2, -0.2, 0.1], [0.4, -0.2, 0.1], [0.1, 0.1, 0.15], [-0.2, 0.14, 0.1], [-0.6, 0.2, 0.1]], rot: 0.5, sy: 0.74, dy: 20, lid: 1 },
  hung: { f: loose, rot: 0.7, lid: -0.7 },
  pat: { f: open, rot: 0.24, dy: 4, lid: 0.7 },
  count: { f: fist, lid: 0.4, rot: -0.05, dy: -6 },
  wring: { f: [[0.5, -0.8, 0.2], [0.14, 0.3, 0.4], [0.04, 0.3, 0.45], [-0.06, 0.3, 0.5], [-0.16, 0.3, 0.5]], rot: 0.42, lid: 0.8 },
};

/** Every number of a pose on its own spring, so hands overshoot, settle and never snap. */
class Springs {
  readonly x = new Float64Array(22);
  readonly v = new Float64Array(22);
  t = -1;
}
const SPRINGS = new WeakMap<Enemy, Springs>();
const goal = new Float64Array(22);

const poseOf = (e: Enemy, t: number): Float64Array => {
  let s = SPRINGS.get(e);
  const h = HOLDS[e.anim] ?? HOLDS['idle']!, k = e.animT;
  h.f.forEach((f, i) => {
    goal[i * 3] = f[0];
    goal[i * 3 + 1] = f[1];
    goal[i * 3 + 2] = f[2];
  });
  goal[15] = h.rot ?? 0;
  goal[16] = h.sx ?? 1;
  goal[17] = h.sy ?? 1;
  goal[18] = h.dx ?? 0;
  goal[19] = h.dy ?? 0;
  goal[20] = h.lid ?? 0.2;
  goal[21] = 0;
  // Things hands do over and over.
  const ph = t + (sideOf(e) > 0 ? 0 : 1.7);
  if (e.anim === 'idle' || e.anim === 'lead' || e.anim === 'reach') for (let i = 1; i < 5; i++) goal[i * 3 + 2]! += 0.1 * Math.sin(ph * 2.2 - i * 0.7) + 0.06;
  else if (e.anim === 'drum') for (let i = 1; i < 5; i++) {
    const u = (((ph * 2.1 + i * 0.13) % 1) + 1) % 1;
    goal[i * 3 + 2] = u < 0.34 ? 0.62 * Math.sin((u / 0.34) * Math.PI) : 0;
    goal[i * 3 + 1]! += u < 0.34 ? 0.16 : 0;
  } else if (e.anim === 'walk') {
    // Left, right: in step with the sound of it, leaning into where it is going.
    for (const [i, u] of [[1, k * 13], [2, k * 13 + Math.PI]] as const) {
      goal[i * 3]! += 0.42 * Math.sin(u);
      goal[i * 3 + 1] = 0.6 * Math.max(0, Math.cos(u));
      goal[i * 3 + 2] = 0.3 * Math.max(0, Math.cos(u));
    }
    goal[15] = (e.n['toward'] ?? 1) * sideOf(e) * 0.16;
    goal[19]! -= 7 * Math.abs(Math.sin(k * 13));
  } else if (e.anim === 'cock' || e.anim === 'flick') {
    // Round to face what it is about to flick, and drawn back a little first.
    const w = e.n['aim'] ?? 0, a = sideOf(e) > 0 ? w : Math.PI - w, d = e.anim === 'cock' ? -8 - 12 * Math.min(1, k * 3) : 20;
    goal[15] = clamp(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)), -1.15, 1.15) + (e.anim === 'cock' ? Math.sin(ph * 40) * 0.03 : 0);
    goal[18] = Math.cos(a) * d;
    goal[19] = Math.sin(a) * d;
  } else if (e.anim === 'grab') {
    const u = 0.5 + 0.5 * Math.sin(ph * 12);
    for (let i = 0; i < 5; i++) goal[i * 3 + 2]! += 0.4 * u;
  } else if (e.anim === 'held') {
    // It strains harder the nearer it is to working loose.
    const q = 0.55 + 0.75 * clamp01(e.n['held'] ?? 0);
    goal[15] = (Math.sin(ph * 31) * 0.1 + Math.sin(ph * 7) * 0.12) * q;
    goal[19] = -5 - 14 * q * Math.abs(Math.sin(ph * 9));
  } else if (e.anim === 'ouch') {
    goal[15] = Math.sin(ph * 30) * 0.42 * Math.exp(-k * 1.1);
    goal[19] = Math.cos(ph * 30) * 8 * Math.exp(-k * 1.1);
  } else if (e.anim === 'swing' || e.anim === 'clapped' || e.anim === 'pressed') {
    if (e.anim !== 'pressed') goal[15]! *= e.n['way'] ?? 1;
    goal[18] = Math.sin(t * 60) * sideOf(e) * 4 * Math.exp(-k * 5);
  } else if (e.anim === 'pick' || e.anim === 'tie') {
    goal[15]! += Math.sin(ph * 13) * 0.07;
    goal[19] = -5 * Math.abs(Math.sin(ph * 6.5));
  } else if (e.anim === 'twirl') goal[15] = Math.sin(ph * 13) * 0.24;
  else if (e.anim === 'swoon') {
    // Back of the hand to a brow that is not there.
    goal[15]! += Math.sin(ph * 2.3) * 0.08;
    goal[19]! += -9 * Math.exp(-k * 2) * Math.sin(k * 9);
  } else if (e.anim === 'pat') goal[19]! += 7 * Math.sin(ph * 7);
  else if (e.anim === 'wring') goal[15]! += Math.sin(ph * 5) * 0.2;
  else if (e.anim === 'count') {
    const n = Math.min(4, Math.floor(k / 0.24));
    for (let i = 1; i <= n; i++) goal[i * 3 + 2] = 0;
    goal[19]! += Math.sin(Math.min(1, (k % 0.24) / 0.12) * Math.PI) * 6;
  }
  if (!s) {
    SPRINGS.set(e, (s = new Springs()));
    s.x.set(goal);
  }
  let dt = s.t < 0 ? 0 : clamp(t - s.t, 0, 0.05);
  s.t = t;
  const fast = e.anim === 'fall' || e.anim === 'slam' || e.anim === 'smack' || e.anim === 'clapped' || e.anim === 'swing' || e.anim === 'flick' ? 3 : e.anim === 'drum' || e.anim === 'walk' || e.anim === 'ouch' || e.anim === 'held' ? 2.4 : 1;
  const K = 260 * fast, C = 2 * Math.sqrt(K) * 0.56;
  while (dt > 1e-5) {
    const h2 = Math.min(dt, 1 / 180);
    dt -= h2;
    for (let i = 0; i < 22; i++) {
      s.v[i]! += ((goal[i]! - s.x[i]!) * K - s.v[i]! * C) * h2;
      s.x[i]! += s.v[i]! * h2;
    }
  }
  return s.x;
};

/** Knuckle positions on the palm; length and thickness of each finger. */
const BASE: readonly (readonly [x: number, y: number, len: number, w: number])[] = [[-24, -10, 1, 1], [-24.5, 25, 0.96, 1], [-8.4, 30, 1.08, 1.02], [8.4, 30, 1, 0.98], [24.5, 24, 0.79, 0.86]];
const SCALE = 0.94;

/** Draws one glove with the rig's origin at its middle. */
const drawGlove = (g: Rig, e: Enemy, t: number, w: World, o: DrawOpts = {}): void => {
  const p = poseOf(e, t), side = sideOf(e);
  g.flip = side;
  g.rot = 0;
  g.s *= SCALE;
  const rot = p[15]!, sx = p[16]!, sy = p[17]!, dx = p[18]!, dy = p[19]!, c = Math.cos(rot), s = Math.sin(rot);
  const L = (x: number, y: number): [number, number] => {
    const X = x * sx, Y = y * sy;
    return [dx + X * c - Y * s, dy + X * s + Y * c];
  };
  const put = (n: string, x: number, y: number, r = 0, kx = 1, ky = 1): void => {
    const q = L(x, y);
    g.part(n, q[0], q[1], rot + r, sx * kx, sy * ky, o);
  };
  const worn = e.n['worn'] ?? 0, next = stageOf(w)?.next ?? 0;
  // Fingertips first: they curl away from us, so each joint lies over the one beyond it.
  const digit = (i: number): void => {
    const [bx, by, len, wd] = BASE[i]!, a = p[i * 3]!, b = p[i * 3 + 1]!, cu = clamp(p[i * 3 + 2]!, -0.25, 1);
    const K = i ? [len * (1 - cu * 0.22), len * (1 - cu * 0.62), len * (1 - cu * 0.86)] : [1 - cu * 0.2, 1 - cu * 0.6];
    const N = i ? ['puppeteer/fa', 'puppeteer/fb', 'puppeteer/fc'] : ['puppeteer/ta', 'puppeteer/tb'], D = i ? [29, 22] : [28];
    const P: [number, number, number][] = [[bx, by, a]];
    for (let j = 0; j < D.length; j++) {
      const [x, y, q] = P[j]!, l = D[j]! * K[j]!;
      P.push([x - Math.sin(q) * l, y + Math.cos(q) * l, q + b / D.length]);
    }
    for (let j = P.length - 1; j >= 0; j--) put(N[j]!, P[j]![0], P[j]![1], P[j]![2], wd, K[j]!);
    // Whoever is on the end of it, upside down, until he hits something.
    if (i && i <= worn) {
      const [x, y, q] = P[2]!, l = 15 * K[2]!;
      put(`pup-finger/${(next + i - 1) % 5}`, x - Math.sin(q) * l, y + Math.cos(q) * l, q + Math.PI, 0.94, 0.94 * (0.5 + 0.5 * K[2]!));
    }
  };
  for (let i = 4; i >= 0; i--) digit(i);
  put('puppeteer/palm', 0, 0);
  // the sleeve lags a little behind the hand
  const lag = clamp((e.px - e.x) * side * 0.03, -0.3, 0.3), cr = lag - rot * 0.32, q = L(0, -30), ea = rot + cr;
  g.part('puppeteer/cuff', q[0], q[1], ea, 1, 1, o);
  const ex = q[0] + Math.sin(ea) * 29, ey = q[1] - Math.cos(ea) * 29;
  const look = Math.atan2(w.player.y - 16 - (g.y + ey), w.player.x - (g.x + ex * side)), shut = clamp(p[20]!, -1, 1);
  g.part('puppeteer/link', ex, ey, ea, 1, 1, o);
  if (shut < 0.96) {
    const z = 1 + Math.max(0, -shut) * 0.24;
    g.part('puppeteer/eye', ex + Math.cos(look) * 3.8 * side, ey + Math.sin(look) * 3.2, 0, z, z, { ...o, glow: 0.7 });
  }
  if (shut > 0.02) g.part('puppeteer/lid', ex, ey, ea - (e.anim === 'swoon' || e.anim === 'limp' ? 0 : 0.2), 1, 0.12 + shut * 1.12, o);
};

// ------------------------------------------------------------------ the company

const wood = (e: Emb, s: S.Shape, puff: number, c: Rgb = WOOD): void => void e.fabric(s, { color: c, weave: Weave.Corduroy, puff, lift: 1, shadow: 0.7, pitch: 0.9, angle: Math.PI / 2 });

const tenorRecipes: Record<string, (e: Emb) => void> = {
  'pup-tenor/body': (e) => {
    // tails
    for (const s of [-1, 1]) e.fabric(S.blob(S.pts(s * 2, 6, s * 19, 8, s * 22, 26, s * 15, 34, s * 6, 22)), { color: 0x2f2842, weave: Weave.Velvet, puff: 6, lift: 0.9, shadow: 0.6 });
    const c = S.blob(S.pts(-15, -22, 0, -25, 15, -22, 25, -6, 24, 10, 13, 20, 0, 22, -13, 20, -24, 10, -25, -6), 6);
    e.fabric(c, { color: 0x3a3150, weave: Weave.Velvet, puff: 17, lift: 1, shadow: 0.7 });
    // shirt front
    e.fabric(S.blob(S.pts(-8, -23, 8, -23, 11, -4, 6, 12, 0, 16, -6, 12, -11, -4), 5), { color: 0xd9d0c8, weave: Weave.Linen, puff: 9, lift: 0.9, pitch: 1.3, shadow: 0.5 });
    e.back(S.pts(0, -18, 0, 13), 0xa79fb4, { w: 1.1 });
    for (const y of [-10, 0]) e.bead(0, y, 1.9, 0x4a4258);
    // lapels
    for (const s of [-1, 1]) e.fabric(S.pts(s * 7, -24, s * 17, -19, s * 15, -6, s * 6, 8, s * 10, -6), { color: 0x6d3f63, weave: Weave.Silk, puff: 3, lift: 1, gloss: 1, shadow: 0.7 });
    // bow tie
    for (const s of [-1, 1]) e.satin(S.blob(S.pts(0, -21, s * 9, -26, s * 10, -17)), 0x8d879b, 1.2, { w: 1.4 });
    e.knot(0, -21, 2.6, 0x6f687e);
    // a luggage label nobody has taken off
    e.line(15, -8, 20, 1, 0xcfc4b0, { w: 1 });
    e.fabric(S.xf(S.pts(-4, -5, 0, -7.5, 4, -5, 4, 6, -4, 6), { x: 21, y: 6, rot: -0.35 }), { color: 0xc7b28c, weave: Weave.Linen, puff: 1, pitch: 1.2, shadow: 0.8 });
    for (const k of [0, 3]) e.line(18.6, 4 + k, 23, 5.6 + k, 0x5b4a5a, { w: 0.9 });
  },
  'pup-tenor/head': (e) => {
    const f = S.blob(S.pts(-14, -4, -11, -14, 0, -17, 11, -14, 14, -4, 13, 6, 0, 9, -13, 6), 6);
    e.fabric(f, { color: 0xc9bba8, weave: Weave.Linen, puff: 11, lift: 1, shadow: 0.7, pitch: 1.3 });
    // brilliantine
    e.satin(S.blob(S.pts(-15, -4, -13, -15, -1, -20, -1, -13, -11, -8)), (x) => mix(0x2b2438, 0x5b4a73, clamp01((x + 14) / 20) * 0.6), 0.5, { w: 1.5, gloss: 0.9 });
    e.satin(S.blob(S.pts(15, -4, 13, -15, -1, -20, -1, -13, 11, -8)), (x) => mix(0x2b2438, 0x5b4a73, clamp01((14 - x) / 20) * 0.6), -0.5, { w: 1.5, gloss: 0.9 });
    eye(e, -5.4, -4.6, 1.9);
    eye(e, 5.4, -4.6, 1.9);
    for (const s of [-1, 1]) e.satinPath(S.curve(S.pts(s * 2.6, -9, s * 6, -11.4, s * 9.6, -9)), 2, 0x2b2438, { w: 1.1 });
    e.knot(0, -0.6, 2.4, 0xb39a90);
    // a moustache you could hang a coat on
    for (const s of [-1, 1]) e.satinPath(S.curve(S.pts(0, 3.4, s * 5, 5, s * 10.4, 3, s * 13, -1.4, s * 11, -3.4)), (k) => 5 * (1 - k * 0.72), 0x2b2438, { w: 1.3, gloss: 0.8, slant: 0.9 });
  },
  /** Drops open when he sings. */
  'pup-tenor/jaw': (e) => {
    e.satin(S.blob(S.pts(-7, -4, 7, -4, 7, 5, 0, 8, -7, 5)), 0x17111f, 0, { w: 1.5, gloss: 0.2 });
    e.satin(S.ellipse(0, 4.5, 4, 2.2), 0x6d3f63, 0, { w: 1.2 });
    e.fabric(S.blob(S.pts(-9, 6, 0, 8.4, 9, 6, 8, 12, 0, 14.6, -8, 12)), { color: 0xc9bba8, weave: Weave.Linen, puff: 5, lift: 1, pitch: 1.3 });
    for (const s of [-1, 1]) e.line(s * 7.4, 4, s * 8, 11, 0x6b5f5a, { w: 1 });
  },
  /** From the shoulder, pointing along +y, 26 long. */
  'pup-tenor/arm': (e) => {
    e.fabric(S.blob(S.pts(-5.4, -4, 5.4, -4, 6, 10, 4.6, 20, -4.6, 20, -6, 10)), { color: 0x3a3150, weave: Weave.Velvet, puff: 5.4, lift: 1 });
    e.satinPath(S.pts(-4.6, 19.4, 4.6, 19.4), 3, 0xd9d0c8, { w: 1.2 });
    e.fabric(S.blob(S.pts(-4.4, 20, 4.4, 20, 5.4, 27, 0, 31, -5.4, 27)), { color: 0xd9d0c8, weave: Weave.Felt, puff: 4.6, lift: 1 });
    e.bead(0, 9, 1.7, BRASS);
  },
  'pup-tenor/leg': (e) => {
    e.fabric(S.rect(-4.6, -3, 9.2, 13, 3), { color: 0x4a4258, print: Print.Stripes, color2: 0x6f687e, color3: 0x4a4258, scale: 4.4, puff: 4, lift: 0.9 });
    e.bead(0, 10, 1.9, BRASS);
    e.fabric(S.rect(-4, 10, 8, 8, 3), { color: 0x4a4258, print: Print.Stripes, color2: 0x6f687e, color3: 0x4a4258, scale: 4.4, puff: 4, lift: 0.9 });
    e.fabric(S.blob(S.pts(-4.6, 15, 4, 15, 11, 20, 4, 23, -5, 22.6)), { color: NIGHT, weave: Weave.Leather, puff: 4, lift: 1 });
  },
};

const horseRecipes: Record<string, (e: Emb) => void> = {
  'pup-horse/body': (e) => {
    const b = S.blob(S.pts(-40, -6, -36, -18, -18, -21, 4, -16, 22, -21, 36, -14, 38, 4, 26, 16, 4, 14, -20, 18, -37, 12), 6);
    e.fabric(b, { color: 0x9a91a4, weave: Weave.Burlap, puff: 17, lift: 1, shadow: 0.8, pitch: 1.9 });
    // where the two halves were buttoned together
    e.back(S.curve(S.pts(3, -17, 0, -2, 4, 14)), 0x4a4258, { w: 1.8 });
    for (const y of [-10, 0, 9]) e.button(-2.4, y, 3, 0x4a4258, 2, y, 0xcfc4d0);
    e.fabric(S.pts(-33, -6, -20, -10, -16, 3, -30, 7), { color: 0x7d6f92, print: Print.Checks, color2: 0x5b4a73, scale: 5, puff: 2 });
    e.blanket(S.pts(-33, -6, -20, -10, -16, 3, -30, 7), 0xd9d0c0, { w: 1.2, depth: 3.4 });
    e.fabric(S.ellipse(24, -2, 8, 7), { color: 0xb9ae9f, weave: Weave.Felt, puff: 3 });
    e.blanket(S.ellipse(24, -2, 8, 7), 0x5b4a73, { w: 1.1, depth: 3 });
    // saddle cloth
    e.fabric(S.blob(S.pts(-8, -21, 14, -19, 17, -2, 4, 3, -11, 0)), { color: 0x6d3f63, weave: Weave.Velvet, puff: 6, lift: 1, shadow: 0.7 });
    e.run(S.curve(S.pts(-9, -2, 4, 0.6, 15, -3)), BRASS, { w: 1.5, len: 3, gap: 1.6 });
    for (let i = 0; i < 6; i++) e.line(-9 + i * 5, 0.5 + Math.sin(i) * 0.6, -9.6 + i * 5, 6.5, BRASS, { w: 1.7, gloss: 0.7 });
  },
  /** Neck and head; pivot at the withers, reaching up and forward. */
  'pup-horse/head': (e) => {
    const n = S.blob(S.pts(-10, 8, -6, -14, 5, -30, 16, -37, 27, -33, 38, -19, 36, -10, 26, -10, 16, -14, 12, 4, 6, 14), 6);
    // mane first, behind
    for (let i = 0; i < 17; i++) {
      const u = i / 16, x = lerp(-11, 10, u), y = lerp(4, -37, u);
      e.satinPath(S.curve(S.pts(x + 3, y, x - 7, y - 3 + e.rnd() * 4, x - 13 - e.rnd() * 5, y + 6 + e.rnd() * 5)), (k) => 4 * (1 - k * 0.6), mix(0x4a4258, 0x2b2438, e.rnd()), { w: 1.5 });
    }
    e.fabric(S.pts(8, -34, 6, -47, 15, -37), { color: 0x8a8196, weave: Weave.Burlap, puff: 3, pitch: 1.9 });
    e.fabric(n, { color: 0x9a91a4, weave: Weave.Burlap, puff: 13, lift: 1, shadow: 0.8, pitch: 1.9 });
    e.fabric(S.pts(14, -35, 17, -48, 23, -34), { color: 0xa79eb0, weave: Weave.Burlap, puff: 3, pitch: 1.9 });
    // muzzle, and more teeth than is usual
    e.fabric(S.blob(S.pts(27, -29, 38, -20, 38, -10, 29, -8, 24, -14, 23, -23)), { color: 0xc3b8ae, weave: Weave.Felt, puff: 7, lift: 1 });
    e.satin(S.blob(S.pts(27, -14, 38, -13.6, 37, -8.6, 28, -9)), 0x17111f, 0, { w: 1.2 });
    for (let i = 0; i < 4; i++) e.fabric(S.rect(28.2 + i * 2.4, -13.6, 2, 3.4, 0.6), { color: 0xeae2d2, weave: Weave.Felt, puff: 1.2, shadow: 0.3 });
    e.knot(34, -20.5, 1.5, 0x4a4258);
    eye(e, 19, -25, 2.9);
    for (let i = 0; i < 3; i++) e.line(15.6 + i * 2.6, -31, 14 + i * 3.2, -34.6, 0x2b2438, { w: 1.1 });
    // bridle
    e.satinPath(S.curve(S.pts(24, -33, 24, -22, 25, -9)), 2.4, 0x6d3f63, { w: 1.2 });
    e.satinPath(S.curve(S.pts(24, -17, 14, -14, 7, -8)), 2.2, 0x6d3f63, { w: 1.2 });
    e.bead(24.4, -16.6, 2.2, BRASS);
  },
  /** A leg in good trousers: there is a man in each end. Pivot at the hip. */
  'pup-horse/thigh': (e) => void e.fabric(S.blob(S.pts(-6, -5, 6, -5, 5.6, 9, 4.4, 17, -4.4, 17, -5.6, 9)), { color: 0x5a5170, print: Print.Stripes, color2: 0x7d7494, color3: 0x5a5170, scale: 5, puff: 5, lift: 1, shadow: 0.6 }),
  'pup-horse/shin': (e) => {
    e.fabric(S.blob(S.pts(-4.8, -4, 4.8, -4, 4.4, 8, 5, 13, -4.6, 13, -4.2, 8)), { color: 0x5a5170, print: Print.Stripes, color2: 0x7d7494, color3: 0x5a5170, scale: 5, puff: 4.6, lift: 1, shadow: 0.6 });
    e.fabric(S.blob(S.pts(-5, 11, 4, 11, 11.6, 16.4, 4, 19.4, -5.6, 19)), { color: NIGHT, weave: Weave.Leather, puff: 4, lift: 1 });
    e.back(S.pts(-5, 17.6, 10.4, 17.4), 0x6f687e, { w: 1 });
  },
  'pup-horse/tail': (e) => {
    for (let i = 0; i < 9; i++) e.satinPath(S.curve(S.pts(0, 0, -7 - i, 2 + i * 0.8, -12 - e.rnd() * 5, 14 + i, -9 - e.rnd() * 7, 24 + e.rnd() * 8)), (k) => 3.4 * (1 - k * 0.5), mix(0x4a4258, 0x2b2438, e.rnd()), { w: 1.4 });
    e.satinPath(S.pts(-4, -1, -4, 5), 5, 0x6d3f63, { w: 1.3 });
  },
};

// The girl is not one of them. Brown wool, plaits, a coat with a button gone. No cold eyes.
const COAT: Rgb = 0x8a6b4e;
const girlRecipes: Record<string, (e: Emb) => void> = {
  'pup-girl/body': (e) => {
    const c = S.blob(S.pts(-7, -13, 7, -13, 12, 1, 15, 12, 0, 15, -15, 12, -12, 1), 6);
    e.fabric(c, { color: COAT, weave: Weave.Knit, puff: 9, lift: 0.95, shadow: 0.65, pitch: 1.3 });
    e.back(S.pts(1, -11, 1, 13), 0x5d4632, { w: 1.1 });
    e.satinPath(S.curve(S.pts(-13, 11, 0, 13.6, 13, 11)), 3, 0xb99a78, { w: 1.2 });
    // one blue button, and a thread where the other was
    e.button(-3.4, -3, 2.7, 0x3d6ea3, 4, 0.3, 0xf3e6cf);
    e.line(-4.6, 4, -2.6, 5.2, 0xf3e6cf, { w: 0.9 });
    e.line(-3.4, 4.6, -5.4, 7.6, 0xf3e6cf, { w: 0.8 });
    // scarf
    e.satinPath(S.curve(S.pts(-8, -12, 0, -9.4, 8, -12)), 5, 0xb08a86, { w: 1.4 });
    e.satinPath(S.curve(S.pts(6, -11, 8.6, -4, 7.4, 3)), 4, 0xb08a86, { w: 1.4 });
  },
  'pup-girl/head': (e) => {
    const hair = ramp([[0, 0x9a744c], [0.5, 0x7a5838], [1, 0x543a26]]);
    e.paint(S.blob(S.pts(-13, 2, -12, -10, 0, -15, 12, -10, 13, 2, 9, 9, -9, 9)), (x, y, r) => hair(0.5 + y / 26 + (r - 0.5) * 0.3), (x) => 1.57 + x * 0.04, { w: 2.2, len: 9 });
    e.fabric(S.blob(S.pts(-10.4, 1, -9, -7, 0, -10, 9, -7, 10.4, 1, 7, 9, 0, 11, -7, 9), 6), { color: 0xeed9bd, weave: Weave.Linen, puff: 8, lift: 0.95, shadow: 0.5, pitch: 1.2 });
    for (const s of [-1, 1]) {
      e.satin(S.ellipse(s * 6.4, 4.4, 2.1, 1.5), 0xd9a08c, 0.3, { w: 1, shadow: 0.1 });
      e.knot(s * 3.8, 0.4, 1.5, 0x3a2a26, { shadow: 0.3 });
      // fringe
      e.satinPath(S.curve(S.pts(0, -12.5, s * 6, -10.6, s * 10.4, -2.6)), (k) => 5 * (1 - k * 0.6), (_x, y, r) => hair(0.2 + (y + 12) / 20 + (r - 0.5) * 0.2), { w: 1.4, slant: 1.2 });
    }
  },
  /** Hangs from behind the ear. */
  'pup-girl/plait': (e) => {
    for (let i = 0; i < 5; i++) {
      const y = i * 4.4, r = 3.4 - i * 0.24;
      e.satin(S.leaf(-r, y, r * 2.5, r * 1.5, 0.6), 0x86633f, 0.9, { w: 1.2 });
      e.satin(S.leaf(r, y + 2, r * 2.5, r * 1.5, Math.PI - 0.6), 0x6b4c30, 2.2, { w: 1.2 });
    }
    e.satinPath(S.pts(-3, 23, 3, 23), 3, 0xb08a86, { w: 1.2 });
    for (let i = -2; i <= 2; i++) e.line(i * 0.8, 24, i * 1.8, 29, 0x7a5838, { w: 1.2 });
  },
  'pup-girl/arm': (e) => {
    e.fabric(S.blob(S.pts(-3.2, -3, 3.2, -3, 3.8, 9, 0, 12, -3.8, 9)), { color: COAT, weave: Weave.Knit, puff: 3.6, lift: 0.95, pitch: 1.3 });
    e.fabric(S.ellipse(0, 13.4, 3.2, 3.4), { color: 0xeed9bd, weave: Weave.Linen, puff: 3, lift: 1, pitch: 1.2 });
  },
  'pup-girl/leg': (e) => {
    e.fabric(S.rect(-2.7, -1, 5.4, 9, 2), { color: 0xd9ccb4, weave: Weave.Knit, puff: 2.6, lift: 0.9, pitch: 1 });
    e.fabric(S.blob(S.pts(-3.2, 7, 3, 7, 6.4, 11.4, 0, 12.8, -3.6, 12)), { color: 0x54392c, weave: Weave.Leather, puff: 3, lift: 0.95 });
  },
  'pup-girl/oh': (e) => void e.satin(S.ellipse(0, 0, 2.2, 2.9), 0x6b2f33, 0, { w: 1.1, shadow: 0.2 }),
  'pup-girl/hm': (e) => void e.back(S.curve(S.pts(-2.4, 0, 0, 0.9, 2.4, 0)), 0x8a4a42, { w: 1.1, len: 1.6 }),
};

/** Five finger puppets: soldier, wolf, grandmother, bishop, moon. */
const FELT: Rgb[] = [0x6c7690, 0x7a7488, 0x8a6f8a, 0x8b8168, 0x5f7d80];
const fingerPuppet = (v: number) => (e: Emb): void => {
  const c = FELT[v]!, body = S.blob(S.pts(-11, 10, -11, -8, -7, -20, 0, -23, 7, -20, 11, -8, 11, 10, 0, 13), 6);
  if (v === 1) for (const s of [-1, 1]) e.fabric(S.pts(s * 2, -20, s * 10, -30, s * 11, -14), { color: shade(c, -0.05), weave: Weave.Felt, puff: 3, lift: 1 });
  e.fabric(body, { color: c, weave: Weave.Felt, puff: 10, lift: 1, shadow: 0.7 });
  e.blanket(S.pts(-10.6, 9, 0, 12, 10.6, 9, 10.6, 6, 0, 9, -10.6, 6), 0xd9d0c0, { w: 1, depth: 2 });
  if (v !== 1) e.fabric(S.ellipse(0, -10, 7.4, 7), { color: v === 4 ? 0xd9d6c8 : 0xc9bba8, weave: Weave.Linen, puff: 6, lift: 1, pitch: 1.2 });
  eye(e, -3, -11, 1.5);
  eye(e, 3, -11, 1.5);
  if (v === 0) {
    e.fabric(S.blob(S.pts(-7, -15, -7, -29, 0, -32, 7, -29, 7, -15, 0, -13)), { color: NIGHT, weave: Weave.Velvet, puff: 6, lift: 1 });
    e.satinPath(S.curve(S.pts(-7, -16, 0, -13.6, 7, -16)), 2, BRASS, { w: 1.1 });
    for (const y of [-1, 4]) e.bead(0, y, 1.5, BRASS);
    e.satinPath(S.curve(S.pts(-4, -6.4, 0, -7.4, 4, -6.4)), 2, INK, { w: 1 });
  } else if (v === 1) {
    e.fabric(S.blob(S.pts(-5, -8, 5, -8, 3, 0, 0, 2, -3, 0)), { color: 0xb9b0bf, weave: Weave.Felt, puff: 4, lift: 1 });
    e.knot(0, -5.4, 2, NIGHT);
    for (const s of [-1, 1]) e.line(s * 1.6, -1.4, s * 1.1, 1.6, 0xf0ead8, { w: 1.3 });
  } else if (v === 2) {
    e.paint(S.blob(S.pts(-8, -13, -5, -20, 0, -22, 5, -20, 8, -13, 0, -17)), (_x, _y, r) => mix(0xd9d3da, 0x9a93a4, r), (x, y) => Math.atan2(y + 12, x) + 1.5, { w: 1.4, len: 5 });
    e.fabric(S.ellipse(0, -23, 4.4, 4), { color: 0xc6bfca, weave: Weave.Felt, puff: 4, lift: 1 });
    for (const s of [-1, 1]) e.back(S.ellipse(s * 3, -11, 3, 3), 0xaab4c4, { w: 0.9, closed: true });
    e.satinPath(S.curve(S.pts(-10, 0, 0, 5, 10, 0)), 5, 0xb9ae9f, { w: 1.3 });
  } else if (v === 3) {
    e.fabric(S.blob(S.pts(-7, -16, -8, -26, 0, -36, 8, -26, 7, -16, 0, -14)), { color: 0xcfc6b4, weave: Weave.Silk, puff: 6, lift: 1, gloss: 0.6 });
    e.satinPath(S.pts(0, -32, 0, -19), 1.8, 0x6d3f63, { w: 1 });
    e.satinPath(S.pts(-3.6, -26, 3.6, -26), 1.8, 0x6d3f63, { w: 1 });
    e.back(S.curve(S.pts(-2.4, -5.4, 0, -6, 2.4, -5.4)), INK, { w: 1 });
  } else {
    e.back(S.curve(S.pts(-3.6, -7, 0, -4.4, 3.6, -7)), INK, { w: 1.1 });
    e.satin(S.blob(S.pts(-10, -17, 0, -25, 10, -17, 13, -26, 4, -33, -4, -30)), 0x3d5560, 0.4, { w: 1.4 });
    e.bead(13, -26, 2.2, 0xd9d6c8);
  }
};

// ------------------------------------------------------------------ string and timber

const CORDLEN = 48;
const stringRecipes: Record<string, (e: Emb) => void> = {
  'pup/cord': (e) => void e.line(0, 0, CORDLEN, 0, CORD, { w: 2.3, twist: 1, gloss: 0.5, shadow: 0.75 }),
  'pup/rope': (e) => {
    e.line(0, -0.9, CORDLEN, -0.9, 0xd2c7d2, { w: 2.6, twist: 1, gloss: 0.4, shadow: 0.8 });
    e.line(0, 1.1, CORDLEN, 1.1, 0xb9adc0, { w: 2.6, twist: 1, gloss: 0.4, shadow: 0.4 });
  },
  'pup/fray': (e) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + e.rnd();
      e.line(0, 0, Math.cos(a) * (6 + e.rnd() * 6), Math.sin(a) * (6 + e.rnd() * 6), mix(CORD, 0xa59bb0, e.rnd()), { w: 1.2 });
    }
    e.knot(0, 0, 2.4, CORD);
  },
  'pup/loop': (e) => {
    e.satinPath(S.ellipse(0, 0, 30, 13), 3.4, (x) => mix(0xd2c7d2, 0x9d92aa, Math.abs(x) / 34), { w: 1.6, closed: true, slant: 0.8 });
    e.satinPath(S.pts(-4, -15, 4, -10), 7, 0xb9adc0, { w: 1.6 });
  },
  'pup/knot': (e) => {
    e.knot(0, 0, 3, CORD, { shadow: 0.7 });
    e.line(0, 1, -3, 6, CORD, { w: 1.1 });
    e.line(0, 1, 2.6, 6.4, CORD, { w: 1.1 });
  },
  /** The control: two crossed sticks and a hook. */
  'pup/bar': (e) => {
    wood(e, S.blob(S.pts(-7, -10, 7, -10, 9, 12, -9, 12), 5), 4, 0x7a5a3a);
    wood(e, S.rect(-63, -5.5, 126, 11, 5), 5, 0x957049);
    for (const x of [-54, 0, 54]) {
      e.satinPath(S.pts(x - 1, -6, x + 1, 6), 7, CORD, { w: 1.6 });
      e.knot(x, 6.4, 2.6, CORD);
    }
    for (const x of [-30, 30]) e.bead(x, 0, 2.6, BRASS);
    e.satinPath(S.curve(S.pts(0, -10, 0, -18, 6, -23, 11, -18)), 3.2, BRASS, { w: 1.3, gloss: 0.9 });
  },
  /** The one for special occasions. Seven of them are tied to it, and he has had it regilded. */
  'pup/batten': (e) => {
    wood(e, S.blob(S.pts(-10, -13, 10, -13, 12, 13, -12, 13), 5), 5, 0x6d4a30);
    wood(e, S.rect(-112, -7.5, 224, 15, 7), 8, 0x8a6440);
    for (const s of [-1, 1]) {
      e.fabric(S.ellipse(s * 112, 0, 8.4, 9.4), { color: BRASS, weave: Weave.Silk, puff: 7, lift: 1, gloss: 1, shadow: 0.7 });
      e.satinPath(S.pts(s * 101, -8, s * 101, 8), 3.4, BRASS, { w: 1.4, gloss: 0.9 });
    }
    e.run(S.pts(-96, -3.4, 96, -3.4), 0xd8b878, { w: 1.4, len: 4, gap: 2.6 });
    for (let i = -3; i <= 3; i++) {
      e.satinPath(S.pts(i * 18 - 1, -8, i * 18 + 1, 8), 5.6, CORD, { w: 1.5 });
      e.knot(i * 18, 9, 2.8, CORD);
    }
    e.satinPath(S.curve(S.pts(0, -12, 0, -22, 8, -28, 14, -21)), 3.8, BRASS, { w: 1.4, gloss: 0.9 });
  },
  /** Half of a cross: where somebody is to stand. Torn off with the teeth. */
  'pup/tape': (e) => {
    const n = 9, top: number[] = [], bot: number[] = [];
    for (let i = 0; i <= n; i++) {
      const y = -7 + (14 * i) / n;
      top.unshift(-31 + (i % 2) * 3.4, y);
      bot.push(31 - (i % 2) * 3.4, y);
    }
    const q: number[] = [];
    for (let i = 0; i < top.length; i += 2) q.push(top[i]!, top[i + 1]!);
    e.fabric([...q, ...bot], { color: 0xe9e2cf, weave: Weave.Linen, puff: 2, lift: 1, shadow: 0.7, pitch: 1.5 });
    for (const y of [-4.6, 4.6]) e.back(S.pts(-26, y, 26, y), 0xc4b9a2, { w: 1 });
  },
  /** The sole and heel of somebody small, in chalk. */
  'pup/step': (e) => {
    e.satin(S.blob(S.pts(-3, -8.4, 3, -8.4, 4.4, -3, 3, 2.4, -3, 2.4, -4.4, -3), 5), 0xf0ead8, 0.4, { w: 1.5, gloss: 0.3, shadow: 0.2 });
    e.satin(S.ellipse(0, 7, 2.9, 2.6), 0xf0ead8, 0.4, { w: 1.4, gloss: 0.3, shadow: 0.2 });
  },
  /** What his own hands hang from. */
  'pup/gallows': (e) => {
    wood(e, S.rect(-24, -46, 48, 98, 12), 10, 0x5b4836);
    wood(e, S.rect(-290, -17, 580, 34, 14), 15, 0x6b543e);
    for (const x of [-250, -210, 210, 250]) {
      e.satinPath(S.pts(x - 2, -18, x + 2, 18), 15, CORD, { w: 2 });
      e.knot(x, 19, 5, CORD);
    }
    for (const x of [-150, -70, 70, 150]) e.bead(x, 0, 6, BRASS);
    for (const [x, y] of [[-180, -4], [-110, 5], [112, -3], [184, 4]] as const) e.back(S.curve(S.pts(x - 20, y, x, y + 3, x + 20, y - 1)), 0x3f3024, { w: 1.6 });
    e.button(0, 2, 15, 0x4a3a2c, 4, 0.7, CORD);
  },
};

const quaver = (e: Emb): void => {
  const c = (_x: number, y: number): Rgb => mix(0xf4fbff, 0xa9cfe6, clamp01((y + 14) / 26));
  e.satinPath(S.pts(5, 5, 5, -14), 2.6, c, { w: 1.4 });
  e.satinPath(S.curve(S.pts(5, -14, 11, -10, 12, -3, 9, 1)), (k) => 5 * (1 - k * 0.75), c, { w: 1.4 });
  e.satin(S.ellipse(0, 6, 6.6, 5, -0.4), (x) => mix(0xffffff, 0x9cc6de, clamp01((x + 6) / 12)), 0.5, { w: 1.5, gloss: 0.9 });
};

// ------------------------------------------------------------------ scenery

const PLUSH: Rgb = 0x5a2f55;
const sceneRecipes: Record<string, (e: Emb) => void> = {
  /** 160 wide, hem at y 0, going up out of sight. */
  'pup-set/drape': (e) => {
    const s: number[] = [-84, -130, 84, -130];
    for (let i = 8; i >= -8; i--) s.push(i * 10.5, Math.abs((((i % 2) + 2) % 2) * 5) - 2);
    e.fabric(s, { color: PLUSH, weave: Weave.Velvet, puff: 0, shadow: 0.9 });
    for (let i = -7; i <= 7; i += 2) {
      e.satinPath(S.curve(S.pts(i * 10.2, -128, i * 10.6, -60, i * 10.2, -4)), (k) => 5 + k * 5, 0x33182f, { w: 3, gloss: 0.1, shadow: 0 });
      e.satinPath(S.curve(S.pts(i * 10.2 + 9, -128, i * 10.6 + 9, -60, i * 10.2 + 10, -6)), 3.4, 0x7d4a74, { w: 2.6, gloss: 0.5, shadow: 0 });
    }
    e.satinPath(S.pts(-80, -12, 80, -12), 5, 0x8a7446, { w: 2 });
    for (let i = 0; i < 40; i++) e.line(-79 + i * 4.05, -9, -79 + i * 4.05 + (e.rnd() - 0.5) * 2, 4 + e.rnd() * 3, mix(0x8a7446, 0x6b5936, e.rnd()), { w: 2.2, gloss: 0.6 });
  },
  'pup-set/leg': (e) => {
    const s = S.rect(-40, -82, 80, 164, 2);
    e.fabric(s, { color: 0x4d2849, weave: Weave.Velvet, puff: 6, lift: 0.8, shadow: 0.6 });
    for (const x of [-26, -6, 14, 32]) {
      e.satinPath(S.pts(x, -82, x + 1, 82), 7, 0x2c1529, { w: 3, gloss: 0.1, shadow: 0 });
      e.satinPath(S.pts(x + 8, -82, x + 9, 82), 3.4, 0x6b3f64, { w: 2.6, gloss: 0.5, shadow: 0 });
    }
  },
  /** One of the house. All that can be seen of anybody is the buttons. */
  'pup-house/head': (e) => {
    e.fabric(S.blob(S.pts(-30, 34, -26, 10, -13, 4, -14, -12, 0, -21, 14, -12, 13, 4, 26, 10, 30, 34), 6), { color: 0x1d1728, weave: Weave.Felt, puff: 9, lift: 0.7, shadow: 0.3 });
  },
  'pup-house/eyes': (e) => {
    e.button(-5, -5, 3, 0x7d7494, 2, 0.4, null, { shadow: 0.2 });
    e.button(5.4, -5.4, 3.4, 0x8a7a6a, 4, 0.2, null, { shadow: 0.2 });
  },
  'pup-foot/shell': (e) => {
    const s = S.blob(S.pts(-15, 6, -13, -6, 0, -13, 13, -6, 15, 6, 0, 9), 6);
    e.fabric(s, { color: 0x8a7446, weave: Weave.Silk, puff: 9, lift: 1.1, gloss: 1, shadow: 0.8 });
    for (let i = -2; i <= 2; i++) e.stem(S.curve(S.pts(0, 7, i * 4, -3, i * 5.6, -10 + Math.abs(i) * 1.6)), 0x5e4d2c, { w: 1.3 });
  },
  /** What is left. */
  'pup-empty/gloves': (e) => {
    const one = (x: number, y: number, r: number, f: number, k: Rgb): void => {
      const P = (p: S.Shape): S.Shape => S.xf(p, { x, y, rot: r, sx: f });
      e.fabric(P(S.blob(S.pts(-26, -46, 26, -44, 29, -14, 34, 6, 30, 22, -30, 24, -34, 2, -28, -16), 5)), { color: k, weave: Weave.Felt, puff: 4, lift: 0.6, shadow: 0.7, pitch: 2.2 });
      for (const [fx, fy, a, l] of [[-24, 20, 0.5, 44], [-8, 23, 0.16, 50], [9, 23, -0.2, 46], [25, 19, -0.62, 36], [-31, -4, 1.35, 38]] as const) {
        const q = S.xf(S.blob(S.pts(-9, -4, 9, -4, 9.6, l * 0.5, 6, l - 4, 0, l, -6, l - 4, -9.6, l * 0.5), 5), { x: fx, y: fy, rot: a });
        e.fabric(P(q), { color: k, weave: Weave.Felt, puff: 3.4, lift: 0.6, shadow: 0.55, pitch: 2.2 });
        e.back(P(S.xf(S.curve(S.pts(-2, 4, 1, l * 0.4, -1, l * 0.8)), { x: fx, y: fy, rot: a })), KID_DARK, { w: 1.2 });
      }
      for (const q of [-1, 0, 1]) e.stem(P(S.curve(S.pts(q * 12, -24, q * 15, -4, q * 18, 12))), KID_DARK, { w: 2 });
      // nothing up the sleeve
      e.satin(P(S.ellipse(0, -46, 24, 6)), NIGHT, r, { w: 2, gloss: 0.1 });
      e.satinPath(P(S.ellipse(0, -46, 25, 7)), 5, 0xc9c0cf, { w: 1.6, closed: true });
    };
    one(-22, 4, 0.42, 1, shade(KID, -0.05));
    one(24, -6, -0.3, -1, KID);
  },
};

// ------------------------------------------------------------------ posing the company

/** Leans with the swing of the strings: everything is positioned by how high it is. */
/** For their portraits: nobody has them by the strings, and they are standing up straight. */
const SITTING: Partial<Record<Pup['kind'], Pup>> = {};
const sitting = (k: Pup['kind']): Pup => (SITTING[k] ??= new Pup(k));
const puppet = (g: Rig, q: Pup): ((x: number, y: number) => [number, number]) => {
  const k = q.sway * 0.9 * q.dir;
  g.flip = q.dir;
  g.rot = 0;
  return (x, y) => [x + k * y, -y - q.z];
};
const limb = (g: Rig, name: string, a: [number, number], b: [number, number], len: number, w = 1, o?: DrawOpts): void => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  g.part(name, a[0], a[1], Math.atan2(dy, dx) - Math.PI / 2, w, clamp(Math.hypot(dx, dy) / len, 0.72, 1.3), o);
};

const drawTenor = (g: Rig, q: Pup, t: number): void => {
  const P = puppet(g, q), J = q.joints, sing = q.anim === 'sing', br = q.anim === 'breath' ? clamp01(q.animT * 2.2) : 0;
  const top = J[1]!, up = clamp01(top.y / 92), down = q.state === 'down' || q.anim === 'heap';
  const air = q.z > 4 ? 1 : 0, sw = q.sway * 0.9 * q.dir, kick = Math.sin(t * 2.3 + 1) * 0.16 * air - q.vx * 0.0011 * q.dir;
  const beat = sing ? Math.abs(Math.sin(q.animT * 11)) : 0;
  // legs: feet on the boards, or dangling
  for (const s of [-1, 1]) {
    const hip = P(s * 7 + top.x * 0.4, 21 * up + (down ? 5 : 0));
    g.part('pup-tenor/leg', hip[0], hip[1], down ? s * 1.25 : -kick * (s > 0 ? 1.2 : 0.8) + sw * -0.4 + s * -0.06, 1, down ? 0.9 : 1);
  }
  const cx = top.x * 0.62, cy = 40 * Math.pow(up, 1.15) + (down ? 4 : 0), lean = down ? 0.42 : sw;
  const chest = 1 + br * 0.14 + beat * 0.05, b = P(cx, cy);
  const arm = (i: 0 | 2): void => {
    const s = i ? 1 : -1, sh = P(cx + s * 17, cy + 13 * up);
    limb(g, 'pup-tenor/arm', sh, P(J[i]!.x, J[i]!.y), 26);
  };
  arm(0);
  g.part('pup-tenor/body', b[0], b[1], lean, chest, 1 - br * 0.05 + beat * 0.03);
  const h = P(top.x, top.y - 17), nod = down ? 0.7 : sing ? -0.16 + Math.sin(q.animT * 9) * 0.05 : br ? -0.2 * br : Math.sin(t * 1.4) * 0.04;
  g.part('pup-tenor/jaw', h[0] - Math.sin(nod) * 3, h[1] + (sing ? 4 + beat * 5 : 1.4) + 2, nod, sing ? 1.12 : 0.92, sing ? 1.1 + beat * 0.16 : 0.8);
  g.part('pup-tenor/head', h[0], h[1], nod);
  arm(2);
};

const drawHorse = (g: Rig, q: Pup, t: number): void => {
  const P = puppet(g, q), J = q.joints, run = q.anim === 'gallop', trot = q.anim === 'trot', rear = q.anim === 'rear' ? clamp01(q.animT * 3) : q.kind === 'horse' && q.anim === 'breath' ? clamp01(q.animT * 2) * 0.7 : 0;
  const down = q.state === 'down', rump = J[0]!, back = J[1]!, poll = J[2]!, air = q.z > 4;
  const w0 = run ? 15 : trot ? 11 : 0, ph = q.animT * w0, bob = run ? Math.sin(ph * 2) * 4 : trot ? Math.abs(Math.sin(ph)) * 3 : 0;
  const tilt = Math.atan2(rump.y - back.y, back.x - rump.x) * 0.6 - rear * 0.34 + (run ? Math.sin(ph) * 0.09 : 0) - q.sway * 0.4 * q.dir;
  const cx = (rump.x + back.x) / 2 + 10, cy = (rump.y + back.y) / 2 - 15 + bob + rear * 5;
  const c = P(cx, cy), co = Math.cos(tilt), si = Math.sin(tilt);
  const B = (x: number, y: number): [number, number] => [c[0] + x * co - y * si, c[1] + x * si + y * co];
  const leg = (x: number, i: number, far: boolean): void => {
    const hip = B(x, 11), front = x > 0;
    let a = 0, k = 0;
    if (down) {
      a = (front ? -1.2 : 1.1) + i * 0.24;
      k = front ? 1.4 : -0.6;
    } else if (run) {
      a = Math.sin(ph + (front ? 0 : 2.2) + i * 0.5) * 0.95;
      k = Math.max(0, Math.cos(ph + (front ? 0 : 2.2) + i * 0.5)) * 1.15;
    } else if (trot) {
      a = Math.sin(ph + i * Math.PI + (front ? 0 : 1.2)) * 0.5;
      k = Math.max(0, Math.cos(ph + i * Math.PI)) * 0.8;
    } else if (rear > 0 && front) {
      a = -1.1 * rear - i * 0.3 + Math.sin(q.animT * 16 + i * 2) * 0.22;
      k = 1.3 * rear;
    } else {
      a = (air ? Math.sin(t * 1.9 + i + x) * 0.16 : 0) - q.vx * 0.0008 * q.dir;
      k = air ? 0.24 : 0.04;
    }
    const o = far ? { r: 0.72, g: 0.72, b: 0.8 } : undefined;
    g.part('pup-horse/thigh', hip[0], hip[1], a, 1, 1, o);
    g.part('pup-horse/shin', hip[0] - Math.sin(a) * 16, hip[1] + Math.cos(a) * 16, a + k, 1, 1, o);
  };
  leg(-24, 0, true);
  leg(24, 0, true);
  const tl = B(-37, -8);
  g.part('pup-horse/tail', tl[0], tl[1], (run ? 1.1 + Math.sin(ph) * 0.3 : 0.1 + Math.sin(t * 2) * 0.1) + tilt);
  g.part('pup-horse/body', c[0], c[1], tilt, 1, down ? 0.86 : 1);
  leg(-31, 1, false);
  leg(31, 1, false);
  const nk = B(26, -9), hd = P(poll.x, poll.y), a = Math.atan2(hd[1] - nk[1], hd[0] - nk[0]);
  // the neck sprite's own poll sits up and forward of its pivot, at about (17, -38)
  g.part('pup-horse/head', nk[0], nk[1], down ? 1.1 : a + 1.15 + (run ? Math.sin(ph + 0.6) * 0.1 : Math.sin(t * 1.6) * 0.03));
};

const drawGirl = (g: Rig, q: Pup, t: number): void => {
  const P = puppet(g, q), J = q.joints, a = q.anim, run = a === 'run', walk = a === 'walk';
  const bow = a === 'bow' ? smoothstep(0, 0.22, q.animT) : 0, tum = a === 'tumble' ? 1 : 0, get = a === 'up' ? 1 - clamp01(q.animT * 2.6) : tum;
  const w0 = run ? 15 : 7.4, ph = q.animT * w0, step = run || walk ? Math.sin(ph) : 0, bob = run ? Math.abs(Math.cos(ph)) * 4 : walk ? Math.abs(Math.cos(ph)) * 1.6 : 0;
  const strung = q.state === 'up', sw = q.sway * 0.9 * q.dir, lean = (run ? 0.2 : walk ? 0.05 : 0) + sw;
  const sing = strung && (a === 'hang' || a === 'curtsy') && Math.sin(t * 0.9) > -0.35;
  const low = get * 13, by = 21 - low + bob - (a === 'curtsy' ? 3 : 0);
  for (const s of [-1, 1]) {
    const hip = P(s * 3.6, 13 - low * 0.75 + bob * 0.6);
    g.part('pup-girl/leg', hip[0], hip[1], get * s * 1.3 + step * s * (run ? 0.85 : 0.5) + (q.z > 3 ? Math.sin(t * 3 + s) * 0.2 : 0));
  }
  const b = P(bow * 5, by), sh = (s: number): [number, number] => P(s * 7 + bow * 9 + lean * 8, by + 9 - bow * 3);
  const hand = (s: -1 | 1): [number, number] => {
    if (strung) return P(J[s < 0 ? 0 : 1]!.x, J[s < 0 ? 0 : 1]!.y);
    if (run) return P(s * 9 + step * s * -8 + 5, by + 1 + Math.abs(step) * 3);
    if (a === 'up' && q.animT > 0.12) return P(s * 7 + 4, by + 7); // looking at her hands
    return P(s * 10 + (walk ? step * s * -4 : 0), by - 4);
  };
  limb(g, 'pup-girl/arm', sh(-1), hand(-1), 13);
  g.part('pup-girl/body', b[0], b[1], bow * 0.75 + lean + get * 0.3);
  const hx = bow * 17 + lean * 18 + (a === 'look' ? 0 : 0), hy = by + 22 - bow * 13 - get * 3, h = P(hx, hy);
  const tilt = bow * 1.0 + lean * 0.4 + get * 0.5 + (a === 'up' && q.animT > 0.12 ? 0.22 : 0) + (sing ? Math.sin(t * 2.2) * 0.09 : 0) + (a === 'look' ? -0.12 : 0);
  for (const s of [-1, 1]) g.part('pup-girl/plait', h[0] + s * 11 * Math.cos(tilt), h[1] + 2 + s * 11 * Math.sin(tilt), Math.sin(t * 2.4 + s) * 0.1 - lean * 1.6 + bow * -0.7 - step * 0.2 + s * -0.1);
  g.part('pup-girl/head', h[0], h[1], tilt);
  g.part(sing || a === 'tumble' ? 'pup-girl/oh' : 'pup-girl/hm', h[0] - Math.sin(tilt) * 6.4, h[1] + Math.cos(tilt) * 6.4, tilt, sing ? 0.8 + 0.3 * Math.abs(Math.sin(t * 4.4)) : 0.8);
  limb(g, 'pup-girl/arm', sh(1), hand(1), 13);
};

/** One of the five, on a string for once. All it knows is the kick, and all of them know the same one. */
const drawFinger = (g: Rig, q: Pup, t: number): void => {
  const P = puppet(g, q), j = q.joints[0]!, air = clamp01(q.z / 20), u = t * 1.7, k = q.anim === 'kick' ? Math.max(0, Math.sin(u * TAU)) : 0, foot = Math.floor(u) % 2 ? 1 : -1;
  const br = q.anim === 'breath' ? clamp01(q.animT * 2.2) : q.anim === 'sing' ? -0.6 * Math.exp(-q.animT * 5) : 0;
  const c = P(j.x * 0.6, j.y - 26 + k * 4), a = q.sway * 0.9 * q.dir, sw = Math.sin(t * 2.6 + q.v) * 0.24 * air - q.vx * 0.0014 * q.dir;
  for (const s of [-1, 1]) g.part('pup-finger/leg', c[0] + s * 4, c[1] + 9, (s === foot ? -k * 1.5 : 0) + sw + a * 0.5);
  g.part(`pup-finger/${q.v}`, c[0], c[1], a - k * 0.12, 1 + br * 0.16, 1 + br * 0.12);
};

const drawPup = (g: Rig, q: Pup, t: number): void => (q.kind === 'tenor' ? drawTenor : q.kind === 'horse' ? drawHorse : q.kind === 'finger' ? drawFinger : drawGirl)(g, q, t);

// ------------------------------------------------------------------ over the stage

const strand = (g: Rig, n: string, x0: number, y0: number, x1: number, y1: number, w = 1, o?: DrawOpts): void => {
  const dx = x1 - x0, dy = y1 - y0;
  g.part(n, x0, y0, Math.atan2(dy, dx), Math.hypot(dx, dy) / CORDLEN, w, o);
};
/** A taut line: straight, unless something has just plucked it. */
const taut = (g: Rig, l: { x0: number; y0: number; x1: number; y1: number }, hum: number, t: number, w = 1, o?: DrawOpts): void => {
  if (hum < 0.03) return strand(g, 'pup/cord', l.x0, l.y0, l.x1, l.y1, w, o);
  const n = 7, dx = l.x1 - l.x0, dy = l.y1 - l.y0, d = Math.hypot(dx, dy) || 1, A = hum * 7 * Math.sin(t * 74);
  let px = l.x0, py = l.y0;
  for (let i = 1; i <= n; i++) {
    const u = i / n, k = Math.sin(u * Math.PI) * A + Math.sin(u * TAU) * A * 0.4, x = l.x0 + dx * u - (dy / d) * k, y = l.y0 + dy * u + (dx / d) * k;
    strand(g, 'pup/cord', px, py, x, y, w, { ...o, glow: (o?.glow ?? 0) + hum * 0.4 });
    px = x;
    py = y;
  }
};
/** A line that has been cut: the top springs up and hangs in a curl, the rest whips down and is gone. */
const severed = (g: Rig, l: Line, t: number, w = 1, kept = false): void => {
  const c = l.cut, d = Math.hypot(l.x1 - l.x0, l.y1 - l.y0), ux = (l.x1 - l.x0) / (d || 1), uy = (l.y1 - l.y0) / (d || 1);
  const curl = (x: number, y: number, dir: number, len: number, a: number, wob: number): void => {
    let px = x, py = y, an = Math.atan2(uy * dir, ux * dir);
    const n = 6;
    for (let i = 0; i < n; i++) {
      an += wob * (0.12 + i * 0.09);
      const nx = px + Math.cos(an) * (len / n), ny = py + Math.sin(an) * (len / n);
      strand(g, 'pup/cord', px, py, nx, ny, w * (1 - i * 0.08), { a });
      px = nx;
      py = ny;
    }
    g.part('pup/fray', px, py, an, 0.5 * w, 0.5 * w, { a });
  };
  const k = Math.exp(-c * 6);
  curl(l.x0, l.y0, 1, lerp(30, d * l.at, k), 1, Math.sin(c * 17) * 1.6 * Math.exp(-c * 2.2) + Math.sin(t * 1.6 + l.x0) * 0.14 + 0.3 * (1 - k));
  if (c < 0.5 && !kept) curl(l.x1, l.y1, -1, d * (1 - l.at) * Math.exp(-c * 3), 1 - c * 2, Math.cos(c * 15 + 1) * 2.4 * clamp01(c * 6));
};

const drawRope = (g: Rig, r: Rope, t: number): void => {
  const n = Rope.N, a = r.cut >= 0 ? clamp01(1 - r.cut / 1) : 1, thin = r.cut >= 0 ? 1 : 0.62 + (0.38 * (r.strands - 1)) / (r.of - 1);
  for (let i = 0; i + 1 < n; i++) {
    if (r.cut >= 0 && i === r.at) continue;
    const hum = r.taut * Math.sin(t * 80 + i) * 2.2;
    strand(g, 'pup/rope', r.x[i]!, r.y[i]! + hum, r.x[i + 1]!, r.y[i + 1]! - hum, thin * (1 + r.taut * 0.15), { a, glow: 0.05 + r.taut * 0.75 });
  }
  const at = r.cut >= 0 ? r.at : r.frayed;
  if (at >= 0) g.part('pup/fray', r.x[at]!, r.y[at]!, t * 0.6, 1.1, 1.1, { a });
};

/** The pale ghost of a tie between notes sung in one breath. */
const ties = (g: Rig, w: World): void => {
  const by = new Map<number, { x: number; y: number; i: number; ring: number }[]>();
  for (const s of w.shots) {
    const id = s.n['phrase'];
    if (!id || s.dead || s.strung) continue;
    const l = by.get(id);
    const v = { x: s.x, y: s.y - 6, i: s.n['i'] ?? 0, ring: s.n['ring'] ?? 0 };
    if (l) l.push(v);
    else by.set(id, [v]);
  }
  for (const l of by.values()) {
    l.sort((a, b) => a.i - b.i);
    const m = l.length, closed = l[0]!.ring > 0;
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const a = l[i]!, b = l[(i + 1) % m]!, d = Math.hypot(a.x - b.x, a.y - b.y), step = Math.abs(b.i - a.i);
      if (step !== 1 && !(closed && step === l[0]!.ring - 1)) continue;
      if (d > 220) continue;
      strand(g, 'pup/cord', a.x, a.y, b.x, b.y, 0.62, { a: 0.62 * clamp01(1.5 - d / 190), glow: 0.35, r: 0.86, g: 0.97, b: 1.1 });
    }
  }
};

const world = (g: Rig): void => {
  g.x = g.y = g.rot = 0;
  g.s = g.flip = 1;
  g.base = {};
};

const drawBar = (g: Rig, q: Pup): void => {
  world(g);
  const b = q.bar, k = q.kind === 'girl' ? 0.74 : q.kind === 'horse' ? 1.05 : 0.96;
  g.part('pup/bar', b.x, b.y - b.h, b.tilt, k * q.dir, k);
};

/** Both of them on one thread, and anybody can see what is about to happen: gold all round the pair of them, and running in between. */
const beckon = (g: Rig, st: Stage, t: number): void => {
  if (st.clap || st.over || !st.both()) return;
  const [ax, ay, bx, by] = [st.L, st.R].flatMap((e) => [e.x, e.y - heightOf(e) + 14]) as [number, number, number, number], mx = (ax + bx) / 2, my = (ay + by) / 2;
  const gold: DrawOpts = { r: 1.06, g: 0.84, b: 0.38, glow: 0.75 }, d = Math.hypot(mx - ax, my - ay) || 1;
  for (const [x, y] of [[ax, ay], [bx, by]] as const) {
    const ux = (mx - x) / d, uy = (my - y) / d;
    for (let u = 52 + ((t * 90) % 28); u + 15 < d; u += 28) strand(g, 'pup/cord', x + ux * u, y + uy * u, x + ux * (u + 15), y + uy * (u + 15), 2.4, gold);
  }
  const k = (t * 1.7) % 1, r = 1 - (1 - k) ** 3;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + 0.1, c = Math.cos(a), s = Math.sin(a), rx = Math.abs(mx - ax) + 72 + r * 22, ry = Math.abs(my - ay) + 96 + r * 22, l = i % 2 ? 12 : 22;
    strand(g, 'pup/cord', mx + c * rx, my + s * ry, mx + c * (rx + l), my + s * (ry + l), 2.8 * (1 - k * 0.5), { ...gold, a: 1 - k * k });
  }
};

const GOLD: DrawOpts = { r: 1.08, g: 0.86, b: 0.42 };
/** Her next lunge, as she is standing and looking: which of these would it go through? */
const aimed = (w: World, lines: readonly Line[]): Set<Line> => {
  const p = w.player, on = new Set<Line>();
  if (p.state !== 'free' || !p.charges || !lines.length) return on;
  const c = Math.cos(p.aim), s = Math.sin(p.aim), L = w.leap(p.x, p.y, c, s, w.stats.lungeDist) + 24;
  const cut = (x0: number, y0: number, x1: number, y1: number): boolean => segIntersect(p.x, p.y - 8, p.x + c * L, p.y - 8 + s * L, x0, y0, x1, y1) !== null;
  for (const l of lines) if (l.whole && (l.via ? cut(l.x0, l.y0, l.via.x, l.via.y) || cut(l.via.x, l.via.y, l.x1, l.y1) : cut(l.x0, l.y0, l.x1, l.y1))) on.add(l);
  return on;
};
const drawBatten = (g: Rig, b: Batten, t: number, w: World): void => {
  // Every string that it would has gone quiet, and is waiting for it.
  const up = b.on && !b.bare && !b.out ? b.up : [], lit = aimed(w, up.flatMap((q) => q.lines)), all = up.length > 2 && up.every((q) => q.lines.every((l) => !l.whole || lit.has(l)));
  // (Out of reach they are as faint as his own.)
  const far: DrawOpts | undefined = b.out ? { a: 0.34 } : undefined;
  for (const q of [...b.old, ...b.cast]) {
    if (!q.e) continue;
    for (const l of q.lines) {
      if (!l.whole) {
        if (b.cast.includes(q)) severed(g, l, t, 1, q.tie !== null);
        if (q.tie && q.foe?.strung) strand(g, 'pup/cord', q.tie.x, q.tie.y, l.x1, l.y1);
        continue;
      }
      const o: DrawOpts | undefined = lit.has(l) ? { ...GOLD, glow: all ? 0.6 + 0.25 * Math.sin(t * 13) : 0.34 } : q.state === 'up' ? far : undefined, k = lit.has(l) ? 1.35 : 1;
      if (l.via) {
        strand(g, 'pup/cord', l.x0, l.y0, l.via.x, l.via.y, k, o);
        strand(g, 'pup/cord', l.via.x, l.via.y, l.x1, l.y1, k, o);
      } else taut(g, l, l.hum, t, k, o);
      g.part('pup/knot', l.x1, l.y1, 0, 0.8);
    }
    if (q.tie && q.foe?.strung) g.part('pup/knot', q.tie.x, q.tie.y);
    if (!q.e.dead && q.foe?.hidden) {
      g.at(g.b, q.e.x, q.e.y, 1, q.dir, 0, {});
      drawPup(g, q, t);
      world(g);
    }
  }
  // Wound tight, it is one rope and not seven strings.
  if (b.wound > 0.5 && !b.bare) for (let i = 0; i < 5; i++) strand(g, 'pup/rope', b.x - 9, b.y - b.h * 0.68 - 15 + i * 9, b.x + 9, b.y - b.h * 0.68 - 9 + i * 9, 0.9, { a: smoothstep(0.5, 0.9, b.wound) });
  if (b.z < 540) g.part('pup/batten', b.x, b.y - b.h, b.tilt + Math.atan2(Math.sin(b.twist) * 0.32, Math.cos(b.twist)), Math.hypot(Math.cos(b.twist), Math.sin(b.twist) * 0.32), 1);
};

const drawFlies = (g: Rig, t: number, w: World): void => {
  const st = stageOf(w);
  if (!st) return;
  world(g);
  ties(g, w);
  // his own strings, dim until the third act turns the light on them
  const show = st.act >= 2 ? 1 : 0.16, own = [st.L, st.R].flatMap((e) => (e.dead ? [] : st.ownOf(e))), lit = st.bar && st.act >= 2 && !st.over ? aimed(w, own) : null;
  for (const l of own) {
    if (!l.whole) severed(g, l, t, 1.5);
    else taut(g, l, l.hum, t, st.act >= 2 ? 1.5 : 1, lit?.has(l) ? { ...GOLD, glow: lit.size > 3 ? 0.6 + 0.25 * Math.sin(t * 13) : 0.34 } : { a: show, glow: st.act >= 2 ? 0.16 : 0 });
  }
  if (st.act >= 2) g.part('pup/gallows', st.gallows.x, st.gallows.y, st.gallows.rot);
  // the lines, then whoever is up on them
  for (const q of st.pups) {
    if (!q.e || q.state === 'gone') continue;
    const on = q.state === 'up' || q.state === 'hauled';
    for (const l of q.lines) {
      if (l.whole && on) {
        taut(g, l, l.hum, t);
        g.part('pup/knot', l.x1, l.y1, 0, 0.8);
      } else if (!l.whole && l.cut < 6) severed(g, l, t);
    }
    if (q.aloft) {
      g.at(g.b, q.e.x, q.e.y, 1, q.dir, 0, {});
      drawPup(g, q, t);
      world(g);
    }
    if (!(q.by && q.grip) && !st.lean) drawBar(g, q);
  }
  // Where he drew the line himself, his own cord is laid in with hers.
  for (const s of w.thread.strokes) if (st.his.has(s)) {
    const dx = s.x1 - s.x0, dy = s.y1 - s.y0, d = Math.hypot(dx, dy) || 1, n = Math.max(2, Math.round(d / 24));
    const at = (i: number): [number, number] => [s.x0 + (dx * i) / n - (dy / d) * (i % 2 ? 3.4 : -3.4), s.y0 - 6 + (dy * i) / n + (dx / d) * (i % 2 ? 3.4 : -3.4)];
    for (let i = 0; i < n; i++) strand(g, 'pup/cord', ...at(i), ...at(i + 1), 0.7);
  }
  if (st.bar) drawBatten(g, st.bar, t, w);
  for (const r of st.oldRopes) drawRope(g, r, t);
  for (const r of st.ropes) drawRope(g, r, t);
  for (const e of [st.L, st.R]) {
    if (!e.hidden || e.dead) continue;
    drawHand(g, e, t, w, st);
    world(g);
  }
  // ends of his string, on hers
  for (const q of st.tufts) g.part('pup/fray', q.x, q.y + 2, q.r, 0.72);
  beckon(g, st, t);
};

/** A hand up over the stage: nearer to us, so bigger; and it thins out if she is behind it. */
const drawHand = (g: Rig, e: Enemy, t: number, w: World, st: Stage): void => {
  const h = heightOf(e), p = w.player, near = clamp01(1.5 - Math.hypot((p.x - e.x) / 74, (p.y - 14 - (e.y - h)) / 96));
  const o: DrawOpts = { a: 1 - near * 0.55 };
  g.at(g.b, e.x, e.y - h, 1 + h * 0.0004, 1, 0, {});
  const q = st.pups.find((z) => z.by === e && z.grip);
  if (e.anim === 'twirl') {
    const s = sideOf(e), nx = e.n['nx'] ?? p.x, ny = e.n['ny'] ?? p.y;
    world(g);
    const lx = e.x + s * PINCH.x + Math.sin(t * 11) * 16, ly = ny - 12 - (h - 60) * 0.16;
    strand(g, 'pup/rope', e.x + s * PINCH.x, e.y - h + PINCH.y, lerp(lx, nx, 0.6), ly - 12, 1);
    g.part('pup/loop', lerp(lx, nx, 0.6), ly, Math.sin(t * 11) * 0.16, 1.5 + Math.sin(t * 11) * 0.06, 1.5);
    g.at(g.b, e.x, e.y - h, 1 + h * 0.0004, 1, 0, {});
  }
  if (q) {
    drawBar(g, q);
    g.at(g.b, e.x, e.y - h, 1 + h * 0.0004, 1, 0, {});
  }
  drawGlove(g, e, t, w, o);
};

/** Shadows of hands, and where the light falls: on the boards, under everyone. */
const drawBoards = (g: Rig, t: number, w: World): void => {
  const st = stageOf(w);
  if (!st) return;
  if (st.marks.length) drawMarks(g, t, w, st);
  for (const e of [st.L, st.R]) {
    if (e.dead) continue;
    const h = heightOf(e), k = clamp01(h / FLY);
    if (h > 560) continue;
    g.b.shadow('puppeteer/shade', e.x + h * 0.1, e.y + 26 + h * 0.06, { sx: sideOf(e) * lerp(1.02, 0.8, k), sy: lerp(0.62, 0.5, k) }, lerp(0.62, 0.3, k), lerp(1.4, 4.2, k));
  }
  for (const q of [...st.pups, ...(st.bar?.old ?? []), ...(st.bar?.cast ?? [])]) if (q.e && q.state !== 'gone' && q.z < 300) {
    const r = q.kind === 'horse' ? 2.4 : q.kind === 'tenor' ? 1.6 : 1.05, k = 1 - q.z / 420;
    g.b.shadow('blob', q.e.x + 3 + q.z * 0.05, q.e.y + 4, { sx: r * k, sy: r * 0.8 * k }, 0.42 * k, 1.4 + q.z * 0.01);
  }
};

/** Where he would like her, and the way there from where she is. The steps are hers: move, and they start from somewhere else. */
const drawMarks = (g: Rig, t: number, w: World, st: Stage): void => {
  world(g);
  let from: { x: number; y: number } = w.player, good = 0;
  for (const m of st.marks) {
    const k = m.t / m.T, left = m.got < 0 ? 1 : clamp01(1.4 - (w.t - m.got));
    if (m.got < 0 && !st.led && m.n < 2) good = promise(w, m);
    const lay = (at: number, rot: number): void => {
      const u = smoothstep(at, at + 0.16, k);
      if (u > 0) g.part('pup/tape', m.x, m.y + 4, rot, u, 1, { a: left, glow: good === 2 ? 0.34 : 0.08 });
    };
    lay(0, 0.7);
    lay(0.46, -0.75);
    // Where the dance begins, for anybody who has been moved off it.
    const o = m.n === 1 && m.got < 0 && good < 2 ? m.rest[3] : undefined;
    if (o) for (const q of [-1, 1]) g.part('pup/step', o.x + q * 7, o.y + 6, q * 0.22, 1.5, 1.5, { ...GOLD, a: 0.7 + 0.3 * Math.sin(t * 8), glow: 0.5 });
    // First, second, third.
    for (let i = 0; i < m.n; i++) g.part('pup/knot', m.x + (i - (m.n - 1) / 2) * 11, m.y - 19, 0, 1.25, 1.25, { a: left });
    if (m.got >= 0) continue;
    if (st.led?.m === m) {
      from = m;
      continue;
    }
    // Heel and toe, all the way there.
    const dx = m.x - from.x, dy = m.y - from.y, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), n = Math.floor((d - 46) / 25);
    for (let i = 0; i < n; i++) {
      const u = d - 36 - i * 25, s = i % 2 ? 1 : -1, on = clamp01(k * 1.6 - (n - i) / Math.max(1, n) * 0.5) * (0.62 + 0.2 * Math.sin(t * 9 - i * 0.9));
      g.part('pup/step', from.x + (dx / d) * u - (dy / d) * 10 * s, from.y + (dy / d) * u + (dx / d) * 10 * s + 4, a + Math.PI / 2, 1.3, 1.3, good === 2 ? { ...GOLD, a: Math.min(1, on + 0.4), glow: 0.6 } : { a: Math.min(1, on * 1.3), glow: good ? 0.3 : 0.1 });
    }
    from = m;
  }
};

const drawHouse = (g: Rig, t: number, w: World): void => {
  const st = stageOf(w);
  if (!st) return;
  world(g);
  const joy = Math.max(0, 1 - (w.t - st.clapT) / 2.6);
  for (let i = 0; i < 19; i++) {
    const h = hash1(i * 37 + 5), x = -720 + i * 80 + h * 26, y = 442 + ((i % 2) * 20) + h * 8;
    const up = joy * Math.abs(Math.sin(t * 9 + i * 1.9)) * 13 + Math.sin(t * 0.7 + i * 2) * 1.6;
    const look = clamp((w.player.x - x) / 500, -1, 1) * 2.4;
    g.part('pup-house/head', x, y - up, Math.sin(t * 0.5 + i) * 0.03 + look * 0.02, 1 + h * 0.18);
    const bl = (t * 0.23 + h * 9) % 1;
    if (bl > 0.035) g.part('pup-house/eyes', x + look, y - up - 1, Math.sin(t * 0.5 + i) * 0.03, 1 + h * 0.18, undefined, { glow: 0.25 + joy * 0.8 });
  }
};

const drawSet = (g: Rig, t: number, w: World): void => {
  world(g);
  const st = stageOf(w), stir = st ? Math.max(0, 1 - (w.t - st.clapT) * 1.2) : 0;
  for (let i = -4; i <= 4; i++) g.part('pup-set/drape', i * 160, -394, 0, 1 + Math.sin(t * 0.8 + i * 1.3) * 0.006 + stir * Math.sin(t * 20 + i) * 0.01, 1 + Math.sin(t * 0.9 + i) * 0.01);
  for (const s of [-1, 1]) for (let j = -2; j <= 1; j++) g.part('pup-set/leg', s * (764 + Math.sin(t * 0.7 + j) * 1.4), j * 160 + 80, 0, s, 1.02);
};

export const PUPPETEER_ART: ArtPack = {
  creatures: [
    {
      id: 'puppeteer', colors: [KID, 0xc9c0cf, INK, KID_DARK], shadow: 0,
      recipes: {
        'puppeteer/palm': glovePalm, 'puppeteer/fa': joint(29, 18, 16.4, false), 'puppeteer/fb': joint(22, 16.4, 15, false), 'puppeteer/fc': joint(23, 15, 12.6, true),
        'puppeteer/ta': joint(28, 21, 18, false), 'puppeteer/tb': joint(28, 18, 14.6, true),
        'puppeteer/cuff': cuff, 'puppeteer/link': link, 'puppeteer/lid': lid,
        'puppeteer/eye': (e) => void e.bead(0, 0, 6, FRAY.eye, { shadow: 0.1 }),
        'puppeteer/shade': (e) => {
          e.fabric(S.blob(S.pts(-26, -60, 26, -60, 36, -14, 38, 18, -38, 18, -36, -14)), { color: 0x000000, shadow: 0 });
          for (const [x, a, l] of [[-28, 0.3, 48], [-9, 0.08, 56], [10, -0.1, 52], [28, -0.34, 42], [-34, 1.0, 40]] as const) e.fabric(S.leaf(x, a > 0.9 ? -10 : 12, l, 24, Math.PI / 2 + a, 0.6), { color: 0x000000, shadow: 0 });
        },
      },
      rig: (g, e, t, w) => {
        g.y -= heightOf(e);
        drawGlove(g, e, t, w);
      },
    },
    { id: 'pup-tenor', colors: [0x3a3150, 0x6d3f63, 0xd9d0c8, 0xc9bba8], shadow: 0, recipes: tenorRecipes, rig: (g, e, t, w) => { const q = stageOf(w) ? stageOf(w)!.pupOf(e) : sitting('tenor'); if (q) drawTenor(g, q, t); } },
    { id: 'pup-horse', colors: [0x9a91a4, 0x6d3f63, 0x5a5170, 0x4a4258], shadow: 0, recipes: horseRecipes, rig: (g, e, t, w) => { const q = stageOf(w) ? stageOf(w)!.pupOf(e) : sitting('horse'); if (q) drawHorse(g, q, t); } },
    {
      id: 'pup-finger', colors: [0x6c7690, 0x8a6f8a, 0x8b8168, 0xd9d0c0],
      recipes: {
        ...Object.fromEntries([0, 1, 2, 3, 4].map((v) => [`pup-finger/${v}`, fingerPuppet(v)])),
        'pup-finger/leg': (e) => {
          e.fabric(S.rect(-2.2, -2, 4.4, 11, 2), { color: 0xcfc4b6, weave: Weave.Linen, puff: 2.2, lift: 1, pitch: 1.2 });
          e.fabric(S.blob(S.pts(-2.8, 7.4, 2.4, 7.4, 6.4, 11, 0, 12.6, -3, 12)), { color: NIGHT, weave: Weave.Leather, puff: 2.6 });
        },
      },
      rig: (g, e, t, w) => {
        const on = e.yank ? undefined : stageOf(w)?.pupOf(e);
        if (on) return drawFinger(g, on, t);
        const v = (e.n['v'] ?? 0) % 5, a = e.anim, k = e.animT, b = (e.n['beat'] ?? t) * 4.4;
        // One, two, three, kick: all together, or it is nothing.
        const kick = a === 'kick' ? Math.max(0, Math.sin(b * Math.PI)) : a === 'leap' ? 1 : 0, foot = Math.floor(b) % 2 ? 1 : -1;
        const cr = a === 'ready' ? clamp01(k * 6) : 0, y = a === 'leap' ? -13 - Math.sin(clamp01(k / 0.35) * Math.PI) * 12 : -9 - Math.abs(Math.sin(b * Math.PI)) * 5 + cr * 5;
        const lean = a === 'kick' ? -kick * 0.16 : a === 'leap' ? 0.42 : a === 'dizzy' ? Math.sin(t * 9) * 0.22 : cr * -0.28;
        g.part('pup-finger/leg', -4, y + 9, foot < 0 ? -kick * 1.7 : 0.1, 1, 1);
        g.part('pup-finger/leg', 4, y + 9, foot > 0 || a === 'leap' ? -kick * 1.7 : 0.1, 1, 1);
        g.part(`pup-finger/${v}`, 0, y, lean, 1 + cr * 0.12, 1 - cr * 0.14 + kick * 0.04);
      },
    },
  ],
  props: [
    { id: 'pup-girl', shadow: 0, recipes: girlRecipes, draw: (g, p, t, w) => { const q = stageOf(w)?.pups.find((z) => z.e === p); if (q && !q.aloft) drawGirl(g, q, t); } },
    { id: 'pup-flies', shadow: 0, recipes: stringRecipes, draw: (g, _p, t, w) => drawFlies(g, t, w) },
    { id: 'pup-set', shadow: 0, recipes: { 'pup-set/drape': sceneRecipes['pup-set/drape']!, 'pup-set/leg': sceneRecipes['pup-set/leg']! }, draw: (g, _p, t, w) => drawSet(g, t, w) },
    { id: 'pup-house', shadow: 0, recipes: { 'pup-house/head': sceneRecipes['pup-house/head']!, 'pup-house/eyes': sceneRecipes['pup-house/eyes']! }, draw: (g, _p, t, w) => drawHouse(g, t, w) },
    { id: 'pup-foot', shadow: 0, light: [230, 0xffcf94, 0.62], recipes: { 'pup-foot/shell': sceneRecipes['pup-foot/shell']! }, draw: (g) => g.part('pup-foot/shell', 0, 0) },
    { id: 'pup-spot', shadow: 0, light: [270, 0xfff0d2, 0.85], recipes: {}, draw: () => undefined },
    { id: 'pup-empty', shadow: 0, recipes: { 'pup-empty/gloves': sceneRecipes['pup-empty/gloves']! }, draw: (g) => g.part('pup-empty/gloves', 0, 0) },
  ],
  shots: [{ kind: 'note', turn: 'none', r: 9, recipe: quaver }],
  hazards: [{ kind: 'pup-boards', recipes: {}, draw: (g, _h, t, w) => drawBoards(g, t, w) }],
};
