// The sewing box and everyone in it.
import type { ArtPack, PropArt } from './creatures/types.ts';
import type { FloorPalette } from './floors.ts';
import { Emb, Print, Weave, type FabricOpts } from './emb.ts';
import * as S from './shape.ts';
import { mix, ramp, shade, type Rgb } from '../core/color.ts';
import { TAU, clamp, clamp01, lerp, smoothstep } from '../core/math.ts';
import { hash1 } from '../core/rng.ts';
import type { Prop } from '../sim/ents.ts';
import type { World } from '../sim/world.ts';
import type { Rig } from '../view/rigs.ts';
import type { Recipe } from '../gfx/atlas.ts';
import { FONT } from '../view/numbers.ts';
import { letter } from './lettering.ts';

// ------------------------------------------------------------------ how a small object stays alive

const wave = (t: number, f: number, p = 0): number => Math.sin(t * f + p);

/** 1 for a moment, now and then: quick to shut, a little slower to open. */
const blink = (t: number, seed: number, every = 4.1): number => {
  const k = Math.floor((t + seed * 1.7) / every), u = (t + seed * 1.7) / every - k;
  const at = 0.15 + hash1(k * 31 + seed * 97) * 0.6, d = (u - at) * every, twice = hash1(k * 7 + seed) < 0.25 ? 0.26 : 0;
  const one = (q: number): number => (q < 0 || q > 0.2 ? 0 : q < 0.06 ? q / 0.06 : q < 0.1 ? 1 : 1 - (q - 0.1) / 0.1);
  return Math.max(one(d), twice ? one(d - twice) : 0);
};

/** Seconds since the last of a series of unevenly spaced moments. */
const since = (t: number, every: number, seed: number): number => {
  const T = t + every * 0.37 + seed * 3.1, k = Math.floor(T / every);
  return T - k * every - hash1(k * 13 + seed * 57) * every * 0.4;
};

interface Mind {
  /** Where it is looking, -1..1 each way, eased. */
  x: number;
  y: number;
  /** 1 when Pocket is close enough to talk. */
  near: number;
  /** Seconds since she came close; negative while she is away. */
  met: number;
}
/** Eased attention. Everyone notices Pocket when she comes near and otherwise minds their own business. */
const mind = (p: Prop, t: number, w: World, reach: number, idle = 0.5): Mind => {
  const n = p.n, dt = clamp(t - (n['t'] ?? t), 0, 0.1), first = n['t'] === undefined;
  n['t'] = t;
  const dx = w.player.x - p.x, dy = w.player.y - p.y - 10, d = Math.hypot(dx, dy) || 1, close = smoothstep(reach * 1.75, reach * 0.95, d);
  // Left alone, the eyes wander to somewhere new every couple of seconds.
  const k = Math.floor((t + p.id * 1.3) / 2.7), a = hash1(k * 17 + p.id * 5) * TAU, m = hash1(k * 23 + p.id) < 0.45 ? 0 : idle;
  const tx = lerp(Math.cos(a) * m, dx / Math.max(d, 60), close), ty = lerp(Math.sin(a) * m * 0.6, dy / Math.max(d, 60), close);
  const e = first ? 1 : 1 - Math.exp(-dt * 7);
  n['x'] = lerp(n['x'] ?? 0, tx, e);
  n['y'] = lerp(n['y'] ?? 0, ty, e);
  n['c'] = lerp(n['c'] ?? 0, close, first ? 1 : 1 - Math.exp(-dt * 5));
  n['m'] = close > 0.5 ? Math.max(0, n['m'] ?? 0) + dt : -1;
  return { x: n['x'], y: n['y'], near: n['c'], met: n['m'] };
};

const INK: Rgb = 0x241b22, STEEL: Rgb = 0xc9d2dc;

/** Glass-headed pin standing at its own entry point, head up. */
const pin = (c: Rgb, len = 27, r = 4.3): Recipe => (e) => {
  e.fabric(S.pts(-0.95, 2, -0.8, -len, 0.8, -len, 0.95, 2), { color: STEEL, weave: Weave.Silk, puff: 0.9, lift: 1.2, gloss: 1, shadow: 0.7, pitch: 0.6, angle: Math.PI / 2 });
  e.bead(0, -len - r * 0.7, r, c, { shadow: 0.7 });
};

/** Copies one recording into another, moved, turned and scaled. */
export const place = (dst: Emb, src: Emb, x: number, y: number, rot = 0, s = 1): void => {
  const c = Math.cos(rot) * s, n = Math.sin(rot) * s, X = (a: number, b: number): number => x + a * c - b * n, Y = (a: number, b: number): number => y + a * n + b * c, d = src.data;
  for (const op of src.ops) {
    if (op.t === 'f') {
      const sh: S.Shape = [];
      for (let i = 0; i < op.shape.length; i += 2) sh.push(X(op.shape[i]!, op.shape[i + 1]!), Y(op.shape[i]!, op.shape[i + 1]!));
      dst.fabric(sh, { ...op.o, puff: (op.o.puff ?? 0) * s, pitch: (op.o.pitch ?? 1.7) * s, scale: (op.o.scale ?? 12) * s, angle: (op.o.angle ?? 0) + rot });
    } else for (let k = op.start; k < op.start + op.count; k++) {
      const i = k * 12, kind = d[i + 5]!, o = { twist: d[i + 7]!, gloss: d[i + 9]!, shadow: d[i + 10]!, lift: d[i + 11]! };
      if (kind === 0) dst.push(X(d[i]!, d[i + 1]!), Y(d[i]!, d[i + 1]!), X(d[i + 2]!, d[i + 3]!), Y(d[i + 2]!, d[i + 3]!), d[i + 4]! * s, 0, d[i + 8]!, o);
      else dst.push(X(d[i]!, d[i + 1]!), Y(d[i]!, d[i + 1]!), d[i + 2]! * s, d[i + 3]! + rot, d[i + 4]! * s, kind, d[i + 8]!, o);
    }
  }
};

// ------------------------------------------------------------------ Mr. Pomfret

const TOM: Rgb = 0x82403a;
/** A point on the tomato: longitude, 0..1 from crown to foot. Tipped forward so the crown shows. */
const tomato = (lon: number, v: number): [number, number] => {
  const th = v * Math.PI, y0 = -Math.cos(th), z0 = Math.sin(th) * Math.cos(lon), ti = 0.5;
  const y = y0 * Math.cos(ti) + z0 * Math.sin(ti);
  // jowly: widest below the middle
  const fat = 1 + 0.1 * Math.max(0, y) - 0.05 * Math.max(0, -y);
  return [Math.sin(th) * Math.sin(lon) * 57 * fat, -17 + y * 46];
};
/** Where a line of longitude goes out of sight underneath him. */
const under = (lon: number): number => 1 - Math.atan(Math.tan(0.5) / Math.max(0.02, Math.cos(lon))) / Math.PI;
const lobe = (a: number, b: number): S.Shape => {
  const out: S.Shape = [], n = 18;
  for (let i = 0; i <= n; i++) out.push(...tomato(a, lerp(0.02, under(a), i / n)));
  for (let i = 1; i < 8; i++) { const q = lerp(a, b, i / 8); out.push(...tomato(q, under(q))); }
  for (let i = n; i >= 0; i--) out.push(...tomato(b, lerp(0.02, under(b), i / n)));
  return out;
};
/** The lodgers: which pin, where it goes in, how it leans. */
const GUESTS: [name: string, x: number, y: number, lean: number][] = [
  ['ivory', -24, -50, -0.42], ['flag', -44, -32, -0.86], ['sky', 4, -56, 0.06], ['jet', 27, -50, 0.4], ['moss', 46, -30, 0.98], ['lilac', 15, -54, 0.24],
];

const pomfret: Record<string, Recipe> = {
  'pomfret/body': (e) => {
    const rim: S.Shape = [];
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU, y = Math.sin(a);
      rim.push(Math.cos(a) * 58.5 * (1 + 0.09 * Math.max(0, y) - 0.05 * Math.max(0, -y)), -16.5 + y * 47.5);
    }
    e.fabric(rim, { color: shade(TOM, -0.13), weave: Weave.Velvet, puff: 22, lift: 1, shadow: 0.9 });
    const seam = 0.63;
    const L = (a: number, b: number, dl: number): void => void e.fabric(lobe(a, b), { color: shade(TOM, dl), weave: Weave.Velvet, puff: 13, lift: 0.95, shadow: 0.5, pitch: 1.7, gloss: 0.6 });
    L(-Math.PI / 2, -seam * 1.75, -0.05);
    L(seam * 1.75, Math.PI / 2, -0.02);
    L(-seam * 1.85, -seam * 0.55, -0.025);
    L(seam * 0.55, seam * 1.85, 0.005);
    L(-seam * 0.57, seam * 0.57, 0.02);
    for (const k of [-1.8, -0.56, 0.56, 1.8]) {
      const c: S.Shape = [];
      for (let i = 0; i <= 16; i++) c.push(...tomato(seam * k, lerp(0.04, under(seam * k), i / 16)));
      e.stem(c, 0x47201f, { w: 1.7, shadow: 0.5 });
    }
    // jowls
    for (const s of [-1, 1]) {
      e.satin(S.ellipse(s * 33, -13, 8.6, 5.8, s * 0.2), (_x, _y, r) => shade(0xb06456, (r - 0.5) * 0.05), s * 0.3, { w: 1.5, shadow: 0.12, gloss: 0.3 });
      e.stem(S.curve(S.pts(s * 38, -5, s * 30, 6, s * 14, 9)), 0x5e211d, { w: 1.6, shadow: 0.35 });
    }
    e.stem(S.curve(S.pts(-6, 3.5, 0, 5.4, 6, 3.5)), 0x3a1413, { w: 1.7 });
  },
  'pomfret/calyx': (e) => {
    const leaf = (a: number, l: number, wd: number, c: Rgb): void => {
      const x = Math.cos(a) * 4, y = Math.sin(a) * 2.4, tx = Math.cos(a) * l, ty = Math.sin(a) * l * 0.62 + Math.abs(Math.cos(a)) * l * 0.2 + 1;
      const an = Math.atan2(ty - y, tx - x), len = Math.hypot(tx - x, ty - y), sh = S.leaf(x, y, len, wd, an, 0.42);
      e.fabric(sh, { color: c, weave: Weave.Felt, puff: 4.5, lift: 0.95, shadow: 0.8, pitch: 1.4 });
      e.back(S.pts(x + (tx - x) * 0.18, y + (ty - y) * 0.18, x + (tx - x) * 0.82, y + (ty - y) * 0.82), shade(c, 0.13), { w: 1.2, len: 3.4, shadow: 0.3 });
    };
    const g = [0x5b7347, 0x6b8452, 0x526a42];
    [-1.57, -2.35, -0.8].forEach((a, i) => leaf(a, 21, 13, shade(g[i % 3]!, -0.05)));
    [3.05, 0.09, 2.45, 0.68, 1.85, 1.2].forEach((a, i) => leaf(a, i < 2 ? 37 : i < 4 ? 30 : 23, 14, g[i % 3]!));
    e.stem(S.curve(S.pts(0, 0, -2, -6, 3, -11, 8, -8, 5, -3, 1, 0)), 0x44593a, { w: 2.6 });
    e.knot(0, 0, 4.2, 0x4d6440);
  },
  'pomfret/eyes': (e) => {
    for (const s of [-1, 1]) e.button(s * 14.5, 0, 6.2, INK, 4, 0.78, 0xb9a68c, { shadow: 0.9 });
    // an eyeglass: somebody's curtain ring
    e.satinPath(S.ellipse(14.5, 0, 9.4, 9.4), 2.5, (x, y) => mix(0xe6c06a, 0x8a642c, clamp01(0.5 + (y - x + 14) / 26)), { w: 1.2, closed: true, gloss: 1, shadow: 0.7 });
    e.stem(S.curve(S.pts(22, 6, 27, 14, 24, 23)), 0xb98e46, { w: 1, shadow: 0.4 });
  },
  'pomfret/lid': (e) => {
    const l = S.arc(0, 0, 7.6, 7.4, Math.PI, TAU, 12);
    e.fabric(l, { color: shade(TOM, -0.045), weave: Weave.Velvet, puff: 4, lift: 0.9, shadow: 0.6, pitch: 1.7 });
    e.stem(S.pts(-7.8, 0.2, 7.8, 0.2), 0x43161a, { w: 1.5 });
  },
  'pomfret/brow': (e) => {
    const c = ramp([[0, 0xb0937a], [1, 0x5a4236]]);
    e.paint(S.blob(S.pts(-9, 1, -5, -3.6, 4, -4, 10, 0, 5, 3, -4, 3.4)), (_x, y, r) => c(0.4 + y / 9 + (r - 0.5) * 0.6), (x) => -0.25 + x * 0.06, { w: 1.6, len: 6.5, gloss: 0.3 });
  },
  /** One half of the moustache, from under the nose to its waxed tip. */
  'pomfret/tache': (e) => {
    const c = ramp([[0, 0xc9ab88], [0.45, 0x8d6c53], [1, 0x4a342a]]);
    const p = S.curve(S.pts(-1, 0, 8, 2.4, 18, 3.4, 27, -0.6, 31, -7.4, 27.5, -11), 9);
    e.satinPath(p, (t) => 2 + 11.5 * Math.sin(Math.min(1, t * 1.5) * 1.72) * (1 - t * 0.86), (x, y, r) => c(0.45 + (y - 2 + x * 0.1) / 12 + (r - 0.5) * 0.35), { w: 1.75, slant: 1.5, gloss: 0.8, shadow: 0.7 });
    for (const k of [-1.8, 1.4]) e.stem(S.curve(S.pts(2, k * 0.4, 11, 2.4 + k, 20, 2.8 + k * 0.7, 26, -1)), 0x2f201b, { w: 0.9, shadow: 0.1 });
  },
  'pomfret/fob': (e) => {
    // the chain over his waistcoat
    e.chain(S.curve(S.pts(-25, 0, -14, 7, 2, 9.6, 17, 6, 27, -2)), 0xb8904c, 3.9, { w: 1.4, gloss: 0.9 });
    e.button(-25.5, 0, 3.8, 0xd0a554, 2, 0.4, null, { shadow: 0.8 });
  },
  'pomfret/emery': (e) => {
    e.stem(S.curve(S.pts(0, 0, 1, 4, 0, 8)), 0x5f7a4a, { w: 1.8 });
    const b = S.blob(S.pts(-8, 10.4, 0, 8, 8, 10.4, 6.6, 18.4, 0, 26, -6.6, 18.4));
    e.fabric(b, { color: 0xc2675a, weave: Weave.Felt, puff: 7, lift: 1.05, shadow: 0.9, pitch: 1.3 });
    for (const [x, y] of [[-4, 13.6], [0.4, 12.6], [4.4, 14], [-2, 17.4], [2.6, 17.8], [0, 21.6]] as const) e.line(x, y, x, y + 1.8, 0xf4e3b0, { w: 1.1, shadow: 0.2 });
    for (const a of [0.35, 1.1, 2.04, 2.8]) e.fabric(S.leaf(0, 7.4, 9, 5, a, 0.45), { color: 0x6b8452, weave: Weave.Felt, puff: 2, lift: 0.9, shadow: 0.5, pitch: 1.2 });
    e.knot(0, 7.8, 2, 0x4d6440);
  },
  'pomfret/pin-ivory': pin(0xf0e4cb, 27, 4.6),
  'pomfret/pin-sky': pin(0x7fb0cf, 25, 4.4),
  'pomfret/pin-jet': pin(0x3a3346, 28, 4.2),
  'pomfret/pin-moss': pin(0x79a06c, 25, 4.4),
  'pomfret/pin-lilac': (e) => {
    pin(0xb49ac4, 33, 1)(e);
    e.flower(0, -35, 7.6, 0xc3aed2, 0xeac66c, 5, { w: 1.7 });
  },
  'pomfret/pin-flag': (e) => {
    pin(0xd8b45c, 36, 3.6)(e);
  },
  /** Hangs from the head of a pin, like any boarding house. */
  'pomfret/sign': (e) => {
    for (const x of [-10, 10]) e.stem(S.pts(0, 0, x, 9), 0x6b5038, { w: 1, shadow: 0.4 });
    e.fabric(S.rect(-17, 8, 34, 15.5, 1.6), { color: 0xf1e5cb, weave: Weave.Linen, puff: 2.4, lift: 0.8, shadow: 0.9, pitch: 0.9 });
    e.back(S.rect(-15.2, 9.8, 30.4, 11.9, 1), 0xa8875a, { w: 0.8, len: 2.2, closed: true, shadow: 0.1 });
    letter(e, FONT, 'FULL', 0, 19.7, { size: 11.4, color: 0x3a2530, align: 'center', angle: -0.35, w: 0.95, shadow: 0.2 });
  },
};

const drawPomfret = (g: Rig, p: Prop, t: number, w: World): void => {
  const m = mind(p, t, w, 105), br = wave(t, 1.6);
  // Every so often he clears his throat, with his whole body.
  const h = since(t, 9.5, 1), up = h > 0 ? smoothstep(0, 0.28, h) * smoothstep(0.62, 0.42, h) : 0, out = h > 0.45 ? Math.exp(-(h - 0.45) * 4.5) : 0;
  const shake = out * Math.sin((h - 0.45) * 42), sx = 1 + br * 0.011 + up * 0.035 + out * 0.05, sy = 1 - br * 0.013 + up * 0.055 - out * 0.05;
  const Y = (y: number): number => 30 + (y - 30) * sy, fx = m.x * 4.6, fy = m.y * 2.2 - up * 3;
  const guest = Math.floor(t / 4.3) % GUESTS.length, gt = (t / 4.3 - Math.floor(t / 4.3)) * 4.3;
  GUESTS.forEach(([n, x, y, lean], i) => {
    // One of the lodgers is always getting up for something.
    const hop = i === guest && gt < 1.1 ? Math.sin(clamp01(gt / 1.1) * Math.PI) * (6 + wave(gt, 23) * 1.2) : 0;
    const a = lean + wave(t, 1.6, i * 1.9) * 0.022 + shake * 0.09 * (i & 1 ? 1 : -1) + (i === guest && gt < 1.1 ? wave(gt, 11.4) * 0.16 : 0);
    const px = x * sx + Math.sin(a) * hop, py = Y(y) - Math.cos(a) * hop;
    g.part(`pomfret/pin-${n}`, px, py, a);
    if (n === 'flag') g.part('pomfret/sign', px + Math.sin(a) * 36, py - Math.cos(a) * 36, wave(t, 1.9) * 0.05 + shake * 0.3);
  });
  g.part('pomfret/body', 0, 30 * (1 - sy), 0, sx, sy);
  // The fob: swings when he moves, and he checks it when nobody is looking.
  const look = since(t, 15, 4), chk = look > 0 && look < 2.6 && m.near < 0.3 ? smoothstep(0, 0.4, look) * smoothstep(2.6, 2.2, look) : 0;
  g.part('pomfret/fob', 1 + fx * 0.2, Y(6) + up * 2 - out * 2, shake * 0.03, 1 + out * 0.03, 1 + up * 0.1);
  g.part('pomfret/emery', 28 + fx * 0.2 - chk * 6, Y(4.5) - chk * 8, wave(t, 2.1) * 0.13 + shake * 0.5 + chk * 0.7, 1, 1);
  const ex = fx + chk * 3, ey = fy + chk * 2.4, b = Math.max(blink(t, 3), chk * 0.25);
  g.part('pomfret/eyes', ex, Y(-26) + ey);
  for (const s of [-1, 1]) {
    g.part('pomfret/lid', ex + s * 14.5, Y(-27.4) + ey, s * -0.08, 1, lerp(0.95 + (s > 0 ? -0.3 : 0), 1, b));
    if (b > 0.02) g.part('pomfret/lid', ex + s * 14.5, Y(-27.4) + ey, 0, 1, -b);
    g.part('pomfret/tache', ex * 1.25 + s * 0.6, Y(-12.5) + ey * 1.1 - out * 1.5, s * (wave(t, 1.6, 0.6) * 0.02 - up * 0.1 + shake * 0.24 - m.near * 0.07), s, 1);
  }
  g.part('pomfret/calyx', fx * -0.25 + 0.5, Y(-55), shake * 0.05 + br * 0.008, sx, 1);
  for (const s of [-1, 1]) g.part('pomfret/brow', ex * 1.1 + s * 15.5, Y(s > 0 ? -39.5 : -36.4) + ey - up * 3 - m.near * (s > 0 ? 2.4 : 0.6) + shake * 1.4, s * -0.1 + (s > 0 ? -0.1 : 0.04), s, 1);
};

// ------------------------------------------------------------------ Dame Agnes

/** Printed measuring tape along a path: numerals, inch lines, short ticks. */
const tape = (e: Emb, path: S.Shape, width: number, from: number, step: number, o: { color?: Rgb; flip?: boolean; size?: number } = {}): void => {
  const s = S.resample(path, 2.2), L: S.Shape = [], c = o.color ?? 0xe9d28e;
  for (const q of s) L.push(q.x - q.ty * width * 0.5, q.y + q.tx * width * 0.5);
  const back: S.Shape = [];
  for (const q of [...s].reverse()) back.push(q.x + q.ty * width * 0.5, q.y - q.tx * width * 0.5);
  e.fabric([...L, ...back], { color: c, weave: Weave.Linen, puff: Math.min(3, width * 0.26), lift: 0.75, shadow: 0.85, pitch: 0.8 });
  const ticks = S.resample(path, step / 4), sd = o.flip ? -1 : 1;
  ticks.forEach((q, i) => {
    if (i === 0 || i === ticks.length - 1) return;
    const h = i % 4 === 0 ? 0.46 : i % 2 === 0 ? 0.3 : 0.2;
    for (const k of [1, -1]) e.line(q.x - q.ty * width * 0.46 * k, q.y + q.tx * width * 0.46 * k, q.x - q.ty * width * (0.46 - h * 0.62) * k, q.y + q.tx * width * (0.46 - h * 0.62) * k, 0x3a2f2a, { w: i % 4 === 0 ? 0.95 : 0.75, shadow: 0.05, gloss: 0.1 });
  });
  const nums = S.resample(path, step), sz = o.size ?? width * 0.74;
  nums.forEach((q, i) => {
    if (i === nums.length - 1) return;
    const t: Emb = new Emb(5 + i), a = Math.atan2(q.ty, q.tx) + (sd < 0 ? Math.PI : 0);
    letter(t, FONT, String(from + i), 0, sz * 0.36, { size: sz, color: 0x2f2622, align: 'center', angle: 0.2, w: 0.85, shadow: 0.05, gloss: 0.1 });
    place(e, t, q.x + q.tx * step * 0.5, q.y + q.ty * step * 0.5, a);
  });
};

const AG: Rgb = 0xa9b2bf;
/** Silhouette of the thimble: x half-width at height y, before the dents. */
const thimbleW = (y: number): number => (y > -40 ? lerp(29, 23.5, (10 - y) / 50) : 23.5 * Math.sqrt(Math.max(0, 1 - ((-40 - y) / 23) ** 2)));
const agnes: Record<string, Recipe> = {
  'agnes/body': (e) => {
    const l: S.Shape = [];
    const dentL = (y: number): number => 4.6 * Math.exp(-(((y + 41) / 6) ** 2)) + 1.6 * Math.exp(-(((y + 10) / 4) ** 2)), dentR = (y: number): number => 2.4 * Math.exp(-(((y + 24) / 5) ** 2));
    for (let i = 0; i <= 26; i++) { const y = lerp(10, -63, 1 - (1 - i / 26) ** 1.4); l.push(-thimbleW(y) + dentL(y), y); }
    for (let i = 26; i >= 0; i--) { const y = lerp(10, -63, 1 - (1 - i / 26) ** 1.4); l.push(thimbleW(y) - dentR(y), y); }
    for (let i = 1; i < 8; i++) { const a = (i / 8) * Math.PI; l.push(Math.cos(a) * 29, 10 + Math.sin(a) * 7); }
    e.fabric(l, { color: AG, weave: Weave.Silk, puff: 21, lift: 1.12, gloss: 1, shadow: 0.9, pitch: 1.6, angle: Math.PI / 2 });
    // rows of dimples, worn away where her face is
    const dent = (x: number, y: number, a: number, b: number, k = -1.15): void => void e.fabric(S.ellipse(x, y, a, b, 0, 14), { color: shade(AG, -0.1), weave: Weave.Silk, puff: b, lift: k, gloss: 1, shadow: 0, pitch: 1.4 });
    for (let j = -1; j < 7; j++) {
      const y = -52.5 + j * 7.1, n = 9;
      for (let i = -n; i <= n; i++) {
        const f = (i + (j & 1) * 0.5) * (j < 0 ? 0.34 : 0.235), yy = y + (1 - Math.cos(f)) * -4 + 1.5, W = thimbleW(yy), x = Math.sin(f) * W;
        if (Math.abs(f) > 1.36 || (j < 0 && Math.abs(f) > 1.1)) continue;
        if (Math.abs(x) < 19.5 && yy > -42 && yy < -7) continue;
        if (x < -3 && Math.abs(yy + 47) < 6.4) continue;
        dent(x, yy, 2.35 * Math.max(0.35, Math.cos(f)), 2.2);
      }
    }
    // two years down a sofa
    const sofa = S.blob(S.pts(-19.6, -47, -14.6, -50.8, -8.6, -50, -6.4, -46.6, -10, -43.4, -16.6, -43));
    e.satin(sofa, (x, y, r) => mix(0x5f6876, 0xc3ccd6, clamp01((y + 51) / 9 + (-x - 13) / 46 + (r - 0.5) * 0.12)), 0.18, { w: 1.3, gloss: 1, shadow: 0 });
    e.stem(S.curve(S.pts(-20.4, -47, -14.8, -51.6, -8.4, -50.6, -5.8, -46.6)), 0x545c6a, { w: 1.1, shadow: 0, gloss: 1 });
    // a hard bright glint on the lamp side
    e.satinPath(S.curve(S.pts(9, -58, 14.6, -53, 17.8, -46)), (q) => 2.6 * Math.sin(0.2 + q * 2.7), 0xf6f9fc, { w: 0.9, slant: 2.4, shadow: 0, gloss: 1 });
    e.satinPath(S.curve(S.pts(24, -8, 25.2, -1, 25.8, 5)), (q) => 1.8 * Math.sin(0.2 + q * 2.7), 0xe9eff5, { w: 0.8, slant: 2.4, shadow: 0, gloss: 1 });
    // engraved border and the rolled rim
    const arcAt = (y: number, k = 1): S.Shape => S.arc(0, y, thimbleW(y) * k, 6.6, Math.PI, 0, 18);
    e.back(arcAt(0.6, 0.99), 0x6d7787, { w: 1, shadow: 0.1 });
    const roll: S.Shape = [];
    for (let i = 0; i <= 20; i++) { const q = Math.PI - (i / 20) * Math.PI; roll.push(Math.cos(q) * 31.4, 7.4 + Math.sin(q) * 6.6); }
    for (let i = 20; i >= 0; i--) { const q = Math.PI - (i / 20) * Math.PI; roll.push(Math.cos(q) * 31.6, 12.6 + Math.sin(q) * 7.4); }
    e.fabric(roll, { color: 0xb6bfcb, weave: Weave.Silk, puff: 3.4, lift: 1.25, gloss: 1, shadow: 0.8, pitch: 1.4 });
    e.back(S.arc(0, 9.3, 30, 6.8, Math.PI - 0.5, 0.35, 16), 0xf1f5f9, { w: 0.9, len: 4, shadow: 0, gloss: 1 });
  },
  'agnes/sash': (e) => {
    tape(e, S.curve(S.pts(26.5, -17, 14, -8.6, 0, -2.2, -14, 3.2, -28, 5.4)), 9.4, 17, 13.4, { flip: true });
  },
  'agnes/medal': (e) => {
    e.fabric(S.pts(-4.4, 0, 4.4, 0, 3.6, 8.6, 0, 10.6, -3.6, 8.6), { color: 0xf0e6d2, print: Print.Stripes, color2: 0x4f6f98, color3: 0x4f6f98, scale: 4.4, puff: 1.4, lift: 0.8, shadow: 0.9, pitch: 0.7 });
    e.line(-5, 0, 5, 0, 0xe0b45a, { w: 1.9, gloss: 1 });
    e.button(0, 14.4, 5.2, 0xd9ab52, 4, 0.78, null, { shadow: 0.9, gloss: 1 });
    e.satin(S.star(0, 14.4, 3.4, 1.4, 5), 0xf6dc95, 0.3, { w: 0.8, gloss: 1, shadow: 0.2 });
  },
  'agnes/eye': (e) => {
    e.satin(S.ellipse(0, 0, 8.2, 8.4), 0x59616f, 0.2, { w: 1.3, shadow: 0.3 });
    e.satin(S.ellipse(0, 0, 6.5, 6.7), (x, y, r) => shade(0xf4ecdc, -Math.hypot(x, y) * 0.008 + (r - 0.5) * 0.02), 0.2, { w: 1.2, shadow: 0.1, gloss: 0.5 });
  },
  'agnes/squint': (e) => {
    e.satin(S.blob(S.pts(-7, 0, 0, -3, 7, -1, 6.4, 2, 0, 3.4, -6, 2.4)), 0x59616f, 0, { w: 1.3, shadow: 0.2 });
    e.satin(S.blob(S.pts(-5.2, 0.2, 0, -1.6, 5, -0.4, 4.6, 1.3, 0, 2, -4.4, 1.6)), 0xf0e6d2, 0, { w: 1, shadow: 0 });
    for (const [a, b] of [[8, -2.6], [8.8, 0.6], [7.8, 3.6]] as const) e.line(a, b, a + 3.4, b * 1.7, 0x59616f, { w: 0.9, shadow: 0 });
  },
  'agnes/pupil': (e) => void e.bead(0, 0, 3.5, 0x1b161c, { shadow: 0.2 }),
  /** Shuts over the good eye like a visor. */
  'agnes/lid': (e) => {
    e.fabric(S.arc(0, 0, 8.4, 8.6, Math.PI, TAU, 12), { color: shade(AG, -0.02), weave: Weave.Silk, puff: 5, lift: 1, gloss: 1, shadow: 0.5, pitch: 1.6 });
    e.stem(S.pts(-8.6, 0.2, 8.6, 0.2), 0x4a5160, { w: 1.4 });
  },
  'agnes/brow': (e) => {
    e.paint(S.blob(S.pts(-9.5, -2.2, -3, -3.8, 6, -1.6, 9.6, 2.6, 4, 2.8, -4, 1.4)), (_x, y, r) => mix(0x4b5260, 0x7d8594, clamp01(0.5 - y / 7 + (r - 0.5) * 0.6)), () => 0.28, { w: 1.7, len: 6.4, gloss: 0.3, shadow: 0.7 });
  },
  'agnes/mouth': (e) => {
    e.back(S.curve(S.pts(-7.4, 1.4, -4, -0.6, 2, -0.8, 7.6, 1.8)), 0x2f333f, { w: 1.9, len: 3.4 });
    e.back(S.curve(S.pts(-3, 4.6, 0.4, 3.8, 3.6, 4.8)), 0x6d7787, { w: 1, shadow: 0.05 });
  },
  'agnes/boot': (e) => {
    e.fabric(S.blob(S.pts(-6, -4, 5.4, -4, 7.4, 3, 6.6, 8, 0, 9.4, -7, 8.2, -7.4, 3), 7), { color: 0x2c2530, weave: Weave.Leather, puff: 6, lift: 1.05, shadow: 0.9, gloss: 0.9, pitch: 0.8 });
    e.satinPath(S.curve(S.pts(-7.4, 7.6, 0, 9.6, 7, 7.6)), 1.9, 0x5a4436, { w: 1 });
    e.line(-2.6, 0, 2.8, 0, 0xe9d9b4, { w: 1 });
    e.line(-2.8, 2.7, 3, 2.7, 0xe9d9b4, { w: 1 });
  },
  'agnes/recruit': pin(0xece4d2, 19, 4),
};

const drawAgnes = (g: Rig, p: Prop, t: number, w: World): void => {
  const m = mind(p, t, w, 90, 0.7);
  // One recruit in four cannot stay awake. She notices. She always notices.
  const T = 8.6, u = ((t + 3) % T), drowse = u < 6 ? smoothstep(1, 6, u) : 0, spot = smoothstep(5.5, 5.8, u) * smoothstep(7.6, 7.2, u);
  const stamp = (at: number): number => (u > at && u < at + 0.34 ? Math.sin(((u - at) / 0.34) * Math.PI) : 0), hit = (at: number): number => (u > at + 0.34 ? Math.exp(-(u - at - 0.34) * 13) : 0);
  const a = stamp(5.95), b = stamp(6.45), j = hit(5.95) * 0.7 + hit(6.45), br = wave(t, 1.5) * 0.008;
  for (let i = 0; i < 4; i++) {
    const sleepy = i === 3, d = u - 6.3 - i * 0.045, hop = d > 0 && d < 0.3 ? Math.sin((d / 0.3) * Math.PI) * 7 : 0, d2 = u - 6.8 - i * 0.045, hop2 = d2 > 0 && d2 < 0.3 ? Math.sin((d2 / 0.3) * Math.PI) * 9 : 0;
    const wob = u > 6 ? Math.exp(-(u - 6) * 3.4) * Math.sin((u - 6) * 26) : 0;
    g.part('agnes/recruit', -44 - i * 12.5, 14 + (i & 1) * 1.2 - hop - hop2, sleepy ? -drowse * (0.62 + wave(t, 1.9) * 0.05) + wob * 0.34 : wave(t, 1.1, i) * 0.012 + wob * 0.05);
  }
  g.part('agnes/boot', -11.5, 15 - a * 9, -a * 0.12, -1, 1);
  g.part('agnes/boot', 11.5, 15 - b * 9, b * 0.12);
  const sy = 1 + br - j * 0.075 + (a + b) * 0.012, sx = 1 - br * 0.6 + j * 0.05, oy = (1 - sy) * 17, lean = (a - b) * 0.035 - spot * 0.045 + m.x * 0.03 * (1 - spot);
  const Y = (y: number): number => 17 + (y - 17) * sy, R = (x: number, y: number): [number, number] => { const yy = Y(y) - 17; return [x * sx - yy * lean, yy + x * lean + 17]; };
  g.part('agnes/body', -17 * -lean, oy, lean, sx, sy);
  const at = (n: string, x: number, y: number, r = 0, kx = 1, ky = 1): void => { const q = R(x, y); g.part(n, q[0], q[1], lean + r, kx, ky); };
  const lx = lerp(m.x, -1, spot), ly = lerp(m.y, 0.75, spot), fx = lx * 2.2, sh = blink(t, 6);
  at('agnes/sash', 0, 0);
  at('agnes/medal', 3, -4, wave(t, 2.3) * 0.04 + (a - b) * 0.2 + j * 0.1);
  at('agnes/eye', -9 + fx, -29);
  at('agnes/pupil', -9 + fx + lx * 2.7, -29 + ly * 2.6);
  // The other eye does its best. It is usually somewhere else.
  at('agnes/squint', 10 + fx, -28.6);
  at('agnes/pupil', 10 + fx + wave(t, 0.53) * 2.2, -28.4 + wave(t, 0.37) * 0.4, 0, 0.6, 0.6 * (1 - sh * 0.8));
    // Heavy with contempt, even at rest.
  const shut = lerp(lerp(0.42, 0.16, Math.max(spot, m.near * 0.5)), 1, sh);
  at('agnes/lid', -9 + fx, -37.6 + 16.6 * shut, 0, 1, Math.max(0.2, shut * 1.96));
  at('agnes/brow', -9.5 + fx, -39 - m.near * 1.5 - spot * 2, spot * 0.1);
  at('agnes/brow', 10.5 + fx, -35.4, 0, -1, 1);
  at('agnes/mouth', 0.6 + fx, -15.6 + j * 1.2, 0, 1 + (a + b) * 0.1, 1 + j * 0.6);
};

// ------------------------------------------------------------------ Reel

/** She has been empty for twenty years. Then, one evening, she is not. */
export const REEL = { wound: false };
/** Whether Mr. Unwin has still got mornings to be ashamed of. Afterwards he ties all the ends together, and it makes a ball. */
export const UNWIN = { heap: true };
const PINE: Rgb = 0xc79660;
/** Bare wood by thread: long stitches laid along the grain, toned by where they are. */
const grain = (e: Emb, sh: S.Shape, c: (x: number, y: number) => Rgb, ang = 0, w = 1.9): void =>
  void e.satin(sh, (x, y, r) => shade(c(x, y), (r - 0.5) * 0.075 + (Math.sin(y * 1.9 + Math.sin(x * 0.11) * 2) > 0.72 ? -0.05 : 0)), ang, { w, len: 26, gloss: 0.32, shadow: 0.35 });

const reel: Record<string, Recipe> = {
  'reel/foot': (e) => {
    e.fabric(S.ellipse(0, 1.5, 33, 14.5, 0, 34), { color: 0x7d5530, weave: Weave.Felt, puff: 7, lift: 1, shadow: 0.95 });
    grain(e, S.ellipse(0, -2.4, 32.4, 13.4, 0, 34), (x, y) => mix(0xd2a36c, 0x8f6238, clamp01(0.36 - x / 90 + (y + 8) / 46)));
    e.stem(S.ellipse(0, -2.4, 32.4, 13.4, 0, 40), (x) => mix(0xc4935c, 0x8f6238, clamp01(0.5 - x / 80)), { w: 1.7, closed: true, shadow: 0.2 });
    e.back(S.ellipse(0, -2.4, 29, 11.4), 0x8a5d33, { w: 1, closed: true, shadow: 0.1 });
  },
  'reel/drum': (e) => {
    const d: S.Shape = [];
    for (let i = 0; i <= 12; i++) { const y = lerp(-54, 0, i / 12), u = i / 12; d.push(-19.5 - 4.5 * (2 * u - 1) ** 4, y); }
    for (let i = 1; i < 8; i++) { const a = Math.PI - (i / 8) * Math.PI; d.push(Math.cos(a) * 24, Math.sin(a) * 7); }
    for (let i = 12; i >= 0; i--) { const y = lerp(-54, 0, i / 12), u = i / 12; d.push(19.5 + 4.5 * (2 * u - 1) ** 4, y); }
    e.fabric(d, { color: 0xc8955e, weave: Weave.Felt, puff: 15, lift: 1, shadow: 0.7, gloss: 0.5 });
    // Grooves worn by forty years of other people's colours, and what is left of a few of them.
    const kept = [0x5f86a8, 0xd9b04e, 0x7a9a68, 0xa88ab8, 0xcf8f7e, 0x3f7f7a, 0xe9dcc0];
    for (let i = 0; i < 15; i++) {
      const y = -47.5 + i * 3.1, sag = 4.6, c = S.curve(S.pts(-20.2, y, -10, y + sag * 0.75, 0, y + sag, 10, y + sag * 0.75, 20.2, y));
      e.back(c, (x) => shade(0x9a6b3e, (x * 0.0025) + (e.rnd() - 0.5) * 0.05), { w: 1.15, len: 6, shadow: 0.12, gloss: 0.2 });
      if (i < 5 || i > 10) {
        const side = i % 2 ? 1 : -1, x0 = side * (12 + e.rnd() * 3), x1 = side * 20.4, f = (x: number): number => y + 1.4 + sag * (1 - (x / 20.2) ** 2);
        e.line(x0, f(x0), x1, f(x1), kept[i % kept.length]!, { w: 1.25, shadow: 0.4, gloss: 0.6 });
      }
    }
  },
  'reel/cap': (e) => {
    e.fabric(S.ellipse(0, 3.6, 33.4, 14.6, 0, 36), { color: 0x855a33, weave: Weave.Felt, puff: 6, lift: 1, shadow: 1 });
    grain(e, S.ellipse(0, -0.6, 32.8, 13.8, 0, 36), (x, y) => mix(0xe2b981, 0xa87845, clamp01(0.34 - x / 95 + (y + 6) / 50)));
    e.stem(S.ellipse(0, -0.6, 32.8, 13.8, 0, 40), (x) => mix(0xe8c18a, 0x9a6c3c, clamp01(0.5 - x / 80)), { w: 1.8, closed: true, shadow: 0.2 });
    e.back(S.ellipse(0, -0.6, 28.8, 11.6), 0x9a6c3c, { w: 1, closed: true, shadow: 0.1 });
    // the maker's paper label, foxed, with the price still on
    e.fabric(S.ellipse(0, -1, 19.5, 8.2, 0, 28), { color: 0xeddcb8, weave: Weave.Felt, puff: 1.6, lift: 0.6, shadow: 0.6, worn: 0.3 });
    e.back(S.ellipse(0, -1, 17.2, 6.9), 0x4d6f78, { w: 0.95, len: 1.9, closed: true, shadow: 0.05 });
    for (const [a, b] of [[-14, -8.6], [8.6, 14]] as const) for (const y of [-2.4, 0.2]) e.line(a, y, b, y, 0x6a5a4a, { w: 0.9, shadow: 0.05 });
    e.satin(S.ellipse(0, -1, 6.4, 3.1), 0x24161a, 0, { w: 1.3, shadow: 0 });
    e.back(S.arc(0, -1, 6.6, 3.2, 0.2, Math.PI - 0.2, 10), 0xc99a62, { w: 1.1, shadow: 0 });
    // the notch
    e.fabric(S.pts(22, 5.4, 25.8, 4, 27.4, 10.6, 24, 12), { color: 0x4a2f1f, weave: Weave.Felt, shadow: 0 });
  },
  'reel/eyes': (e) => {
    for (const s of [-1, 1]) {
      e.bead(s * 8.2, 0, 3.5, 0x2a1a18, { shadow: 0.45 });
      e.stem(S.curve(S.pts(s * 3.6, -3.2, s * 8, -5.6, s * 12.8, -2.8)), 0x7a4f2c, { w: 1.4, shadow: 0.3 });
      // laughter lines
      for (const [a, b] of [[13.4, 0.8], [13, 3.4]] as const) e.line(s * a, b, s * (a + 2.8), b + 0.9, 0x8a5c34, { w: 0.9, shadow: 0.05 });
      e.back(S.curve(S.pts(s * 4.6, 4.2, s * 8.2, 5.4, s * 11.6, 4)), 0x9a6a3e, { w: 0.9, shadow: 0.05 });
    }
  },
  'reel/shut': (e) => {
    for (const s of [-1, 1]) {
      e.stem(S.curve(S.pts(s * 4.4, 0, s * 8.2, 2.4, s * 12.2, -0.2)), 0x3a231c, { w: 1.7, shadow: 0.3 });
      for (const [a, b] of [[13.4, 0.8], [13, 3.4]] as const) e.line(s * a, b, s * (a + 2.8), b + 0.9, 0x8a5c34, { w: 0.9, shadow: 0.05 });
    }
  },
  'reel/mouth': (e) => {
    e.stem(S.curve(S.pts(-6.2, -0.8, -2, 1.7, 2.4, 1.6, 6.4, -1.2)), 0x5a3322, { w: 1.6 });
    for (const s of [-1, 1]) e.satin(S.ellipse(s * 13, -2.4, 3.7, 2.5, s * 0.2), 0xd98f70, 0.3, { w: 1.1, shadow: 0.05, gloss: 0.2 });
  },
  /** What was over, when it was finished. */
  'reel/wound': (e) => {
    for (let i = 0; i < 17; i++) {
      const y = -45.6 + i * 2.5, sag = 4.4, half = 19.6 + 2.6 * ((i - 8) / 8) ** 4;
      e.satinPath(S.curve(S.pts(-half, y, -10, y + sag * 0.75, 0, y + sag, 10, y + sag * 0.75, half, y)), 3, (x, _y, r) => mix(0xe0463c, 0x8f1d22, clamp01(0.32 - x / 60 + (r - 0.5) * 0.3)), { w: 1.6, slant: 1.3, shadow: 0.25, gloss: 0.6 });
    }
  },
  /** A few inches of red, for the end of it. Drawn a joint at a time. */
  'reel/wisp': (e) => void e.stem(S.pts(0, 0, 0, 7.6), 0xd2332e, { w: 1.75, len: 5, shadow: 0.4, gloss: 0.7 }),
};

/** A soft thread hanging or drifting from a point: joints that follow one another round. */
const strand = (g: Rig, part: string, x: number, y: number, a: number, n: number, len: number, bend: (i: number) => number, taper = 0): void => {
  for (let i = 0; i < n; i++) {
    a += bend(i);
    const k = 1 - (taper * i) / n;
    g.part(part, x, y, a, k, 1);
    x -= Math.sin(a) * len;
    y += Math.cos(a) * len;
  }
};

const drawReel = (g: Rig, p: Prop, t: number, w: World): void => {
  const m = mind(p, t, w, 90, 0.8);
  // She rocks a very little, as if someone were still winding.
  const tilt = wave(t, 0.8) * 0.035 + m.x * 0.045, br = wave(t, 1.25) * 0.01, nod = since(t, 7.7, 2), dip = nod > 0 && nod < 1.4 ? Math.sin((nod / 1.4) * Math.PI) * 1.8 : 0;
  const R = (x: number, y: number): [number, number] => [x * Math.cos(tilt) - (y - 12) * Math.sin(tilt), x * Math.sin(tilt) + (y - 12) * Math.cos(tilt) + 12];
  const at = (n: string, x: number, y: number, r = 0, kx = 1, ky = 1): void => { const q = R(x, y); g.part(n, q[0], q[1], tilt + r, kx, ky); };
  at('reel/foot', 0, 12, -tilt * 0.6);
  at('reel/drum', 0, 9.5, 0, 1 - br * 0.4, 1 + br);
  if (REEL.wound) at('reel/wound', 0, 9.5, 0, 1 - br * 0.4, 1 + br);
  const fx = m.x * 4.4, fy = m.y * 1.6 + dip, sh = blink(t, 11, 5.6), long = nod > 0.3 && nod < 1.1 ? 1 : 0;
  at(sh > 0.5 || long ? 'reel/shut' : 'reel/eyes', fx, -17.4 + fy);
  at('reel/mouth', fx * 1.05, -6.6 + fy * 0.8, 0, 1 + m.near * 0.12, 1 + m.near * 0.3);
  const top = -44.5 - br * 44 + dip * 0.4;
  const q = R(25.4, top + 7.6);
  at('reel/cap', 0, top, dip * 0.004);
  if (!REEL.wound) return;
  // The end of the red. It is the same red as somebody else's hair, and when she is near it leans.
  const dx = w.player.x - p.x - q[0], dy = w.player.y - 24 - p.y - q[1], home = -1.15 + wave(t, 0.9) * 0.12, k = m.near * 0.85;
  strand(g, 'reel/wisp', q[0], q[1], lerp(home, Math.atan2(-dx, dy), k), 6, 6.6, (i) => (0.2 + (i > 2 ? 0.16 : -0.05)) * (1 - k) + 0.24 * wave(t, 1.5 + k, -i * 0.9), 0.4);
};

// ------------------------------------------------------------------ Inch

const inch: Record<string, Recipe> = {
  'inch/coil': (e) => {
    // the outside of the roll
    const wall = S.pts();
    for (let i = 0; i <= 24; i++) { const a = Math.PI - (i / 24) * Math.PI; wall.push(Math.cos(a) * 41, -4 + Math.sin(a) * 20); }
    const low: S.Shape = [];
    for (let i = 24; i >= 0; i--) { const a = Math.PI - (i / 24) * Math.PI; low.push(Math.cos(a) * 41, 13 + Math.sin(a) * 20); }
    e.fabric([...wall, ...low], { color: 0xe3c983, weave: Weave.Linen, puff: 11, lift: 0.9, shadow: 0.95, pitch: 0.9 });
    const on = (a: number, v: number): [number, number] => [Math.cos(a) * 41, -4 + v * 17 + Math.sin(a) * 20];
    for (let i = 1; i < 40; i++) {
      const a = Math.PI - (i / 40) * Math.PI, h = i % 4 === 0 ? 0.42 : i % 2 === 0 ? 0.26 : 0.17;
      for (const [v0, v1] of [[0.05, 0.05 + h], [0.95, 0.95 - h]] as const) e.line(...on(a, v0), ...on(a, v1), 0x3f332c, { w: i % 4 === 0 ? 1 : 0.75, shadow: 0.05, gloss: 0.1 });
      if (i % 4 === 2) {
        const f = new Emb(i), c = Math.abs(Math.sin(a)), q = on(a, 0.5);
        if (c < 0.74 || i % 8 !== 2) continue;
        letter(f, FONT, String(63 - Math.floor(i / 4)), 0, 3.6, { size: 11, color: 0x2f2622, align: 'center', angle: 0.2, w: 0.85, shadow: 0.05, gloss: 0.1 });
        place(e, f, q[0], q[1], Math.atan2(-Math.cos(a) * 20, Math.sin(a) * 41));
      }
    }
    // the top: coil upon coil
    e.fabric(S.ellipse(0, -4, 41, 20, 0, 36), { color: 0x9c7f42, weave: Weave.Felt, puff: 6, lift: 0.7, shadow: 0.2 });
    for (let k = 0; k < 7; k++) {
      const r = 39.6 - k * 4.7;
      e.stem(S.ellipse(0, -4, r, r * 0.488, 0, 34), (x, _y, q) => shade(0xe9d192, x * 0.0016 + (q - 0.5) * 0.05), { w: 2.5, closed: true, gloss: 0.35, shadow: 0.7 });
    }
    e.satin(S.ellipse(0, -4, 8, 4), 0x33261c, 0, { w: 1.4, shadow: 0 });
  },
  /** The front lip of the hole he comes up through. */
  'inch/lip': (e) => {
    for (let k = 0; k < 3; k++) { const r = 11.6 + k * 4.7; e.stem(S.arc(0, 0, r, r * 0.488, Math.PI - 0.1, 0.1, 18), (x, _y, q) => shade(0xe9d192, x * 0.0016 + (q - 0.5) * 0.05), { w: 2.5, gloss: 0.35, shadow: 0.7 }); }
  },
  'inch/head': (e) => {
    // upper body of tape broadening a little, like a hood
    const h = S.blob(S.pts(-10.4, 6, -13.4, -6, -13.6, -17, -10.6, -27, 10.6, -27, 13.6, -17, 13.4, -6, 10.4, 6), 6);
    e.fabric(h, { color: 0xf0da98, weave: Weave.Linen, puff: 6, lift: 0.9, shadow: 0.9, pitch: 0.8 });
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
      const y = 3 - i * 2.4, wd = 10.6 + 2.8 * Math.sin(clamp01((4 - y) / 30) * Math.PI);
      e.line(s * wd, y, s * (wd - (i % 4 === 0 ? 4.4 : i % 2 ? 2 : 3)), y, 0x4a3c30, { w: 0.8, shadow: 0.05, gloss: 0.1 });
    }
    // the brass end, which he considers a crown
    e.fabric(S.blob(S.pts(-12, -24, -12.6, -34, -8, -37.4, 8, -37.4, 12.6, -34, 12, -24, 0, -22.4), 5), { color: 0xcf9f49, weave: Weave.Silk, puff: 6.5, lift: 1.2, gloss: 1, shadow: 0.9, pitch: 1.2 });
    e.back(S.curve(S.pts(-11, -25.6, 0, -24.2, 11, -25.6)), 0x7d5a22, { w: 1.1, shadow: 0.2 });
    e.line(-8, -34.6, 4, -35, 0xf8e2a6, { w: 1.5, shadow: 0, gloss: 1 });
    e.bead(0, -30.6, 2.7, 0x8f6826, { shadow: 0.4 });
  },
  'inch/eyes': (e) => {
    for (const s of [-1, 1]) {
      e.satin(S.ellipse(s * 5.7, 0, 4.5, 4.9), 0xfbf3df, 0.2, { w: 1, shadow: 0.25 });
      e.back(S.ellipse(s * 5.7, 0, 4.6, 5), 0x5a4838, { w: 0.9, closed: true, shadow: 0.1 });
    }
  },
  'inch/pupils': (e) => void [-1, 1].forEach((s) => e.bead(s * 5.7, 0, 2.5, 0x231a1c, { shadow: 0.1 })),
  'inch/lids': (e) => {
    for (const s of [-1, 1]) {
      e.fabric(S.arc(s * 5.7, 0, 5.4, 5.6, Math.PI, TAU, 10), { color: 0xe0c684, weave: Weave.Linen, puff: 3, lift: 0.9, shadow: 0.4, pitch: 0.8 });
      e.stem(S.pts(s * 5.7 - 5.4, 0.2, s * 5.7 + 5.4, 0.2), 0x5a4838, { w: 1.1, shadow: 0.2 });
    }
  },
  'inch/brows': (e) => void [-1, 1].forEach((s) => e.stem(S.curve(S.pts(s * 2, 0.8, s * 5.6, -1.6, s * 10.6, -0.2)), 0x4a3628, { w: 1.9 })),
  'inch/mouth': (e) => {
    e.stem(S.curve(S.pts(-4.4, -0.8, 0, 0.8, 5, -1.4)), 0x5a3322, { w: 1.4 });
    e.back(S.curve(S.pts(5, -2.4, 6.4, -1.2, 5.6, 0.2)), 0x8a6a48, { w: 0.8, shadow: 0.05 });
  },
};
/** One inch of neck, numbered. Overlaps its neighbours so he bends without creasing. */
for (let k = 1; k <= 7; k++) inch[`inch/n${k}`] = (e) => {
  e.fabric(S.rect(-10.2, -14.4, 20.4, 17.2, 2.4), { color: 0xecd591, weave: Weave.Linen, puff: 4.4, lift: 0.85, shadow: 0.75, pitch: 0.8 });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) e.line(s * 10, 1 - i * 2.4, s * (i === 0 ? 5.6 : i % 2 ? 8 : 7), 1 - i * 2.4, 0x3f332c, { w: i === 0 ? 1 : 0.8, shadow: 0.05, gloss: 0.1 });
  letter(e, FONT, String(k), 0, -1.6, { size: 13, color: 0x2f2622, align: 'center', angle: 0.2, w: 1, shadow: 0.05, gloss: 0.1 });
};

const drawInch = (g: Rig, p: Prop, t: number, w: World): void => {
  const m = mind(p, t, w, 95, 0.9);
  // In company he stands up straight, then straighter, and cannot keep it up.
  const c = m.met, strain = c > 0 ? smoothstep(0, 0.5, c) * (1 - smoothstep(3.2, 4.4, c % 9)) : 0, tremble = strain * smoothstep(1.4, 3, c % 9) * Math.sin(t * 47) * 0.012, slump = c > 0 ? smoothstep(3.6, 4.4, c % 9) * smoothstep(7.4, 5.4, c % 9) : 0;
  g.part('inch/coil', 0, 8, wave(t, 1.1) * 0.006, 1 + strain * 0.015, 1 - strain * 0.03);
  const n = 6, gap = 11.6 + strain * 1.5 - slump * 1.4;
  let x = 0, y = 7 - strain, a = -0.05 * wave(t, 1.15);
  const pos: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    // The lowest inch stays in the roll until he needs it.
    const out = i === 0 ? strain : 1;
    a += (0.055 * wave(t, 1.15, -i * 0.75) + m.x * 0.03 * (1 - strain * 0.5)) * (1 - strain * 0.75) + tremble * (i & 1 ? 1 : -1) + slump * (i > 3 ? 0.12 : 0.02);
    pos.push([x, y, a, out]);
    x += Math.sin(a) * gap * out;
    y -= Math.cos(a) * gap * out;
  }
  // Counting from the brass end, naturally: that is where he begins.
  pos.forEach(([X, Y, A, out], i) => { if (out > 0.02) g.part(`inch/n${Math.max(1, n - 1 - i)}`, X, Y, A, 1, Math.max(0.05, out)); });
  g.part('inch/lip', 0, 5.4);
  const ha = a * 0.5 + m.x * 0.1 + slump * 0.16, hx = x, hy = y + 3;
  const H = (n2: string, dx: number, dy: number, r = 0, kx = 1, ky = 1): void => g.part(n2, hx + dx * Math.cos(ha) - dy * Math.sin(ha), hy + dx * Math.sin(ha) + dy * Math.cos(ha), ha + r, kx, ky);
  H('inch/head', 0, 0);
  const fx = m.x * 2, fy = m.y * 0.8 - strain * 0.8, sh = Math.max(blink(t, 17, 3.6), slump * 0.7);
  H('inch/eyes', fx, -14.5 + fy, 0, 1, 1 + strain * 0.12);
  H('inch/pupils', fx + m.x * 1.7, -14.3 + fy + m.y * 1.7 - strain * 0.7);
  H('inch/lids', fx, -17.6 + fy + 4.6 * lerp(0.3 - strain * 0.3, 1, sh), 0, 1, Math.max(0.12, lerp(0.34 - strain * 0.25, 1.05, sh)));
  H('inch/brows', fx, -21.4 + fy - strain * 1.6 + slump * 1.4, 0, 1, 1 + strain * 0.4);
  H('inch/mouth', fx, -4.4 + fy * 0.5, 0, 1 - strain * 0.25 + tremble * 6, 1 - strain * 0.4 - slump * 1.9);
};

// ------------------------------------------------------------------ the Button Tin

const TIN: Rgb = 0x2f5592, GILT: Rgb = 0xd3a84f;
const bun = (e: Emb, x: number, y: number, r: number, k: number): void => {
  // the biscuits it says it holds
  const c = (px: number, py: number, q: number): Rgb => shade(mix(0xe2b26a, 0xb87a3a, clamp01(0.5 + (py - y) / (r * 1.4))), (q - 0.5) * 0.06);
  if (k === 0) {
    e.satinPath(S.curve(S.pts(x - r * 0.5, y + r * 0.3, x + r * 0.35, y - r * 0.14, x + r * 1.05, y - r * 0.34, x + r * 0.5, y - r * 0.52, x, y - r * 0.2, x - r * 0.5, y - r * 0.52, x - r * 1.05, y - r * 0.34, x - r * 0.35, y - r * 0.14, x + r * 0.5, y + r * 0.3)), r * 0.32, c, { w: 1.3, shadow: 0.7 });
  } else if (k === 1) e.satinPath(S.ellipse(x, y, r * 0.72, r * 0.3), r * 0.38, c, { w: 1.3, closed: true, shadow: 0.7 });
  else e.fabric(S.ellipse(x, y, r, r * 0.42, 0, 20), { color: 0xd9a35c, weave: Weave.Felt, puff: r * 0.3, lift: 1, shadow: 0.8, pitch: 1.4 });
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, q = k === 1 ? 0.72 : 0.3 + (i % 3) * 0.24; e.knot(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q * 0.42 - (k === 0 ? r * 0.12 : 0), 0.75, 0xfdf6e6, { shadow: 0.1 }); }
};
const TENANTS: [x: number, y: number, r: number, c: Rgb, holes: number, thread: Rgb | null, back: boolean][] = [
  [-37, -31, 8.6, 0xb99ac2, 2, null, true], [-19, -35, 9.6, 0xe7cd86, 2, null, true], [1, -35.4, 9, 0x86b08a, 2, null, true], [20, -33.4, 10.2, 0xd99a86, 2, null, true], [37, -28, 8.4, 0xf0e8d6, 2, null, true],
  [-28, -18.6, 9.4, 0x8db7cf, 2, null, false], [-8.6, -15.4, 11.6, 0x6d4a38, 2, null, false], [12.4, -14.8, 8.4, 0xf4ebd6, 2, null, false], [29.4, -17.4, 9.8, 0x4f8f86, 2, null, false],
];
const MOODS = ['cross', 'smile', 'fret', 'smile', 'cross', 'fret', 'cross', 'smile', 'smile'] as const;
const tin: Record<string, Recipe> = {
  'tin/well': (e) => {
    e.fabric(S.ellipse(0, -24, 49, 18, 0, 36), { color: 0x1c1a2a, weave: Weave.Felt, puff: 8, lift: -0.6, shadow: 0.4 });
    e.stem(S.ellipse(0, -25, 49.6, 18, 0, 40), GILT, { w: 2.6, closed: true, gloss: 1, shadow: 0.5 });
    // the ones at the bottom, who can only listen
    const c = [0x6f7fa8, 0x9a7f5a, 0x7a5a6e, 0x5f7f6a, 0xa8906a];
    for (let i = 0; i < 15; i++) e.button(-40 + (i % 8) * 11.4 + e.rnd() * 5, -29 + Math.floor(i / 8) * 9 + e.rnd() * 4, 6 + e.rnd() * 2.5, shade(c[i % 5]!, -0.12), i % 2 ? 2 : 4, i, null);
  },
  'tin/front': (e) => {
    const wall: S.Shape = [], n = 26;
    for (let i = 0; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI; wall.push(Math.cos(a) * 50, -25 + Math.sin(a) * 18); }
    for (let i = n; i >= 0; i--) { const a = Math.PI - (i / n) * Math.PI; wall.push(Math.cos(a) * 49, 14 + Math.sin(a) * 18); }
    e.fabric(wall, { color: shade(TIN, -0.08), weave: Weave.Silk, puff: 5, lift: 0.9, gloss: 0.9, shadow: 1, pitch: 2.4 });
    const enamel = ramp([[0, 0x14264a], [0.16, 0x1d3a6e], [0.5, 0x264c88], [0.68, 0x3461a0], [0.76, 0x7ba1c8], [0.82, 0x3461a0], [1, 0x1a3260]]);
    e.satin(wall, (x, _y, r) => enamel(clamp01((x + 50) / 100 + (r - 0.5) * 0.05)), Math.PI / 2, { w: 1.9, len: 60, gloss: 0.9, shadow: 0.25 });
    const ring = (y: number, k: number): S.Shape => S.arc(0, y, 49.4 * k, 18 * k, Math.PI, 0, 26);
    e.stem(ring(-24.6, 1.006), (x) => mix(0xf0cf80, 0x8f6a2c, clamp01(0.5 - x / 90)), { w: 3.2, gloss: 1, shadow: 0.8 });
    e.back(ring(-18.6, 0.995), 0xe9d7a8, { w: 1.1, len: 3, shadow: 0.1 });
    // a garland all the way round
    const g = S.resample(ring(7.6, 0.985), 7.4);
    g.forEach((q, i) => { if (Math.abs(q.x) < 46) e.satin(S.leaf(q.x, q.y, 6.4, 3, Math.atan2(q.ty, q.tx) + (i % 2 ? 0.7 : -0.7), 0.5), 0xd9c48e, 0.4, { w: 0.95, gloss: 0.8, shadow: 0.15 }); });
    e.stem(ring(13.6, 1.0), (x) => mix(0xe0bb68, 0x7d5c26, clamp01(0.5 - x / 90)), { w: 2.6, gloss: 1, shadow: 0.6 });
    // rust, where it has stood in the damp
    for (let i = 0; i < 30; i++) { const a = 0.12 + e.rnd() * 0.62, x = -Math.cos(a) * 49, y = 14 + Math.sin(a) * 17.6 - e.rnd() * e.rnd() * 9; e.line(x, y, x + (e.rnd() - 0.5) * 2, y - 1 - e.rnd() * 2.6, mix(0x8a5533, 0x4f3527, e.rnd()), { w: 1 + e.rnd() * 0.5, shadow: 0, gloss: 0 }); }
    const lab = S.ellipse(0, 6, 36, 12.6, 0, 34).map((v, i, l) => (i & 1 ? v - (l[i - 1]! / 36) ** 2 * 4.4 : v));
    e.fabric(lab, { color: 0xf3e7cb, weave: Weave.Linen, puff: 3, lift: 0.8, shadow: 0.6, pitch: 0.9, worn: 0.15 });
    e.stem(lab, GILT, { w: 1.7, closed: true, gloss: 1, shadow: 0.3 });
    'ASSORTED'.split('').forEach((ch, i) => { const f = new Emb(i + 2), x = -24.4 + i * 7; letter(f, FONT, ch, 0, 0, { size: 11.6, color: 0x2c4573, align: 'center', angle: -0.35, w: 0.9, shadow: 0.15 }); place(e, f, x, 9.6 - (x / 36) ** 2 * 4.4, x * -0.0062); });
  },
  'tin/lid': (e) => {
    const sk: S.Shape = [], n = 26;
    for (let i = 0; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI; sk.push(Math.cos(a) * 53, Math.sin(a) * 19); }
    for (let i = n; i >= 0; i--) { const a = Math.PI - (i / n) * Math.PI; sk.push(Math.cos(a) * 53, 9.6 + Math.sin(a) * 19); }
    e.fabric(sk, { color: shade(TIN, -0.03), weave: Weave.Silk, puff: 7, lift: 1.1, gloss: 0.9, shadow: 1, pitch: 2 });
    e.stem(S.arc(0, 9.4, 53, 19, Math.PI, 0, 28), (x) => mix(0xf0cf80, 0x8f6a2c, clamp01(0.5 - x / 90)), { w: 2.6, gloss: 1, shadow: 0.4 });
    e.fabric(S.ellipse(0, 0, 53, 19, 0, 40), { color: shade(TIN, 0.035), weave: Weave.Silk, puff: 7, lift: 0.8, gloss: 0.9, shadow: 0.4, pitch: 3 });
    e.stem(S.ellipse(0, 0, 52.4, 18.7, 0, 44), (x) => mix(0xf0cf80, 0x9a7432, clamp01(0.5 - x / 90)), { w: 2.2, closed: true, gloss: 1, shadow: 0.3 });
    e.fabric(S.ellipse(0, -0.4, 41, 13.6, 0, 34), { color: 0xf0e2c2, weave: Weave.Linen, puff: 3, lift: 0.7, shadow: 0.4, pitch: 0.9, worn: 0.1 });
    e.back(S.ellipse(0, -0.4, 41, 13.6), GILT, { w: 1.3, closed: true, gloss: 1, shadow: 0.2 });
    bun(e, -22, -1, 11.5, 0);
    bun(e, 2, 4.4, 10.5, 1);
    bun(e, 2, -6.6, 8.5, 2);
    bun(e, 24, -0.6, 10.5, 1);
    // dented where it has been opened with a spoon
    e.stem(S.curve(S.pts(38, 10, 42, 7, 47, 8.6)), 0x1d3763, { w: 1.6, shadow: 0.1, gloss: 1 });
  },
  'tin/eyes': (e) => void [-1, 1].forEach((k) => { e.satin(S.ellipse(k * 3.1, 0, 2.7, 2.9, 0, 14), 0xfbf5e6, 0.2, { w: 0.95, shadow: 0.35, gloss: 0.4 }); }),
  'tin/pupils': (e) => void [-1, 1].forEach((k) => e.bead(k * 3.1, 0, 1.6, 0x1f171c, { shadow: 0 })),
  'tin/smile': (e) => void e.stem(S.curve(S.pts(-2.8, -0.6, 0, 1.2, 2.8, -0.6)), 0x2a1d20, { w: 1.1, shadow: 0 }),
  'tin/oh': (e) => { e.satin(S.ellipse(0, 0.4, 2, 2.3, 0, 12), 0x2a1d20, 0, { w: 0.9, shadow: 0 }); },
  'tin/cross': (e) => void [-1, 1].forEach((k) => e.stem(S.pts(k * 0.8, 1.1, k * 5.6, -1.1), 0x2a1d20, { w: 1.3, shadow: 0.1 })),
  'tin/fret': (e) => void [-1, 1].forEach((k) => e.stem(S.pts(k * 1.2, -1.2, k * 5.4, 0.9), 0x2a1d20, { w: 1.1, shadow: 0.1 })),
  'tin/hmph': (e) => void e.stem(S.curve(S.pts(-2.8, 0.8, 0, -0.4, 2.8, 0.8)), 0x2a1d20, { w: 1.1, shadow: 0 }),
};
TENANTS.forEach(([, , r, c, holes, th], i) => {
  tin[`tin/b${i}`] = (e) => void e.button(0, 0, r, c, holes, 0, th, { shadow: 0.95 });
});

const drawTin = (g: Rig, p: Prop, t: number, w: World): void => {
  const m = mind(p, t, w, 105, 0.8);
  // They take turns, badly. Whoever is talking hops; everyone else looks at them.
  const beat = lerp(1.9, 0.85, m.near), n = p.n, dt = clamp(t - (n['q'] ?? t), 0, 0.1);
  n['q'] = t;
  n['clock'] = (n['clock'] ?? 0) + dt / beat;
  const turn = Math.floor(n['clock']), u = n['clock'] - turn, who = Math.floor(hash1(turn * 29 + 5) * TENANTS.length), butt = hash1(turn * 7 + 1) < 0.4 ? (who + 4) % TENANTS.length : -1;
  const pop = (i: number): number => (i === who ? Math.sin(clamp01(u * 2.1) * Math.PI) : i === butt ? Math.sin(clamp01((u - 0.35) * 2.4) * Math.PI) * 0.8 : 0);
  const rattle = Math.max(pop(who), butt >= 0 ? pop(butt) : 0), lift = rattle * 3.4 + m.near * 6 + wave(t, 1.3) * 0.7;
  g.part('tin/well', 0, 0);
  const sp = TENANTS[who]!;
  const one = (i: number): void => {
    const [x, y, r] = TENANTS[i]!, j = hash1(i * 91), k = pop(i);
    const by = y + wave(t, 1.6 + j, i * 2.3) * 1.5 - k * (6 + j * 2.5) - m.near * (2.4 + j * 2), bx = x + wave(t, 0.7 + j * 0.4, i) * 1.4, rot = wave(t, 1.1 + j * 0.6, i * 1.7) * 0.16 + k * 0.2 * (i & 1 ? 1 : -1);
    g.part(`tin/b${i}`, bx, by, rot);
    // Everyone has an opinion about where to look.
    const pl = m.near * (hash1(i * 13 + turn) < 0.6 ? 1 : 0), tx = lerp(i === who ? m.x : Math.sign(sp[0] - x) * 0.9, m.x, pl), ty = lerp(i === who ? 0.2 : (sp[1] - y) / 26, m.y, pl), z = r / 9.4;
    const sh = Math.max(blink(t, 20 + i * 3, 3 + j * 2.4), i === 0 && k < 0.05 && m.near < 0.5 ? 0.72 : 0);
    g.part('tin/eyes', bx, by - 0.8 * z, rot, z, z * (1 - sh * 0.86));
    g.part('tin/pupils', bx + tx * 0.95 * z, by - 0.8 * z + ty * 0.9 * z, rot, z, z * (1 - sh * 0.86));
    const mood = MOODS[i]!;
    if (mood !== 'smile') g.part(mood === 'cross' ? 'tin/cross' : 'tin/fret', bx, by - (4.6 + k) * z, rot, z);
    g.part(k > 0.25 ? 'tin/oh' : mood === 'smile' ? 'tin/smile' : 'tin/hmph', bx, by + 4.6 * z, rot, z, k > 0.25 ? z * (0.6 + 0.5 * Math.abs(wave(t, 17, i))) : z);
  };
  for (let i = 0; i < TENANTS.length; i++) if (TENANTS[i]![6]) one(i);
  g.part('tin/lid', 2.5, -58 - lift, 0.1 + rattle * 0.035 * Math.sin(t * 31) + m.near * 0.05);
  for (let i = 0; i < TENANTS.length; i++) if (!TENANTS[i]![6]) one(i);
  g.part('tin/front', 0, 0);
};

// ------------------------------------------------------------------ Mr. Unwin

/** Lathe work: half-width at each height, smoothed. */
const turned = (prof: readonly (readonly [number, number])[]): S.Shape => {
  const r: S.Shape = [];
  for (const [y, h] of prof) r.push(h, y);
  const c = S.curve(r, 5), out = c.slice();
  for (let i = c.length - 2; i >= 0; i -= 2) out.push(-c[i]!, c[i + 1]!);
  return out;
};
const POLISHED: Rgb = 0x86543f;
const unwin: Record<string, Recipe> = {
  // pivot at the foot
  'unwin/handle': (e) => {
    const h = turned([[1.6, 9], [-2, 11], [-5, 9.6], [-7.4, 5.6], [-12, 4.2], [-20, 6.6], [-28, 7.8], [-36, 6.6], [-42, 4.4], [-45, 4], [-47, 5.6], [-50, 4.8]]);
    e.fabric(h, { color: 0x5a372e, weave: Weave.Silk, puff: 7, lift: 1.2, gloss: 1, shadow: 1, pitch: 2, angle: Math.PI / 2 });
    for (const [y, wd] of [[-7.6, 5.2], [-13.6, 5]] as const) e.satinPath(S.curve(S.pts(-wd, y - 0.8, 0, y + 0.8, wd, y - 0.8)), 1.8, (x) => mix(0xe0b468, 0x8a6430, clamp01(0.5 - x / 14)), { w: 0.9, gloss: 1, shadow: 0.4 });
    e.satinPath(S.curve(S.pts(3.8, -37, 5, -28, 3.6, -19)), (q) => 1.9 * Math.sin(0.2 + q * 2.7), 0xe6b69c, { w: 0.8, slant: 2.4, shadow: 0, gloss: 1 });
    e.satinPath(S.curve(S.pts(-4.4, -31, -5.4, -26, -4.2, -20)), (q) => 1.1 * Math.sin(0.2 + q * 2.7), 0x8d5f50, { w: 0.7, slant: 2.4, shadow: 0, gloss: 1 });
  },
  // the working end; pivot at the ferrule
  'unwin/fork': (e) => {
    const steel = { color: 0xdbe2ea, weave: Weave.Silk, puff: 1.3, lift: 1.25, gloss: 1, shadow: 0.9, pitch: 0.6, angle: Math.PI / 2 };
    e.fabric(S.pts(-1.5, 3, -1.3, -8, 0.4, -13, 3, -18.6, 4.2, -26, 5, -18.4, 3.2, -12, 1.7, -7, 1.5, 3), steel);
    e.fabric(S.blob(S.pts(-1.2, -5.4, -2.4, -9.6, -5.8, -13.2, -7.4, -16.4, -5.2, -15.8, -1.8, -12.6, 1.2, -9, 1, -5.4), 4), steel);
    e.bead(-7.2, -17.6, 3.3, 0xcf4a40, { shadow: 0.7 });
  },
  // pivot at the neck; paler where a thumb has rested for forty years
  'unwin/head': (e) => {
    e.fabric(S.rect(-4.4, -29.4, 8.8, 5.8, 1.4), { color: 0xcf9f49, weave: Weave.Silk, puff: 3, lift: 1.2, gloss: 1, shadow: 0.7, pitch: 1 });
    e.back(S.pts(-4, -26.6, 4, -26.6), 0x7d5a22, { w: 0.9, shadow: 0.1 });
    const b = S.blob(S.pts(-4, 1.4, -10.4, -3, -12.6, -11, -10.2, -20, 0, -24.4, 10.2, -20, 12.6, -11, 10.4, -3, 4, 1.4, 0, 1.8), 7);
    e.fabric(b, { color: POLISHED, weave: Weave.Silk, puff: 9, lift: 1.05, gloss: 0.7, shadow: 0.9, pitch: 3, angle: Math.PI / 2 });
    e.satinPath(S.curve(S.pts(5.6, -21.2, 9, -18, 10.6, -13)), (q) => 2 * Math.sin(0.2 + q * 2.7), 0xf0cdb4, { w: 0.8, slant: 2.4, shadow: 0, gloss: 1 });
  },
  'unwin/eyes': (e) => void [-1, 1].forEach((k) => {
    e.satin(S.ellipse(k * 5.1, 0, 4.7, 4.9, 0, 18), 0x4a2a22, 0.2, { w: 1, shadow: 0.1 });
    e.satin(S.ellipse(k * 5.1, 0, 3.9, 4.1, 0, 18), 0xf8efde, 0.2, { w: 1, shadow: 0 });
    e.stem(S.curve(S.pts(k * 1.8, 4.8, k * 5.4, 6.4, k * 9, 4.4)), 0x5f382b, { w: 0.9, shadow: 0 });
  }),
  'unwin/pupils': (e) => void [-1, 1].forEach((k) => e.bead(k * 5.1, 0, 2.4, 0x1a1216, { shadow: 0 })),
  'unwin/lids': (e) => void [-1, 1].forEach((k) => {
    // sloping away to the outside: the face of someone about to say sorry
    e.fabric(S.blob(S.pts(k * 0.5, -3.6, k * 5, -5.6, k * 9.6, -3.4, k * 10.2, 0.8, k * 5.4, -0.9, k * 0.9, -2.4), 5), { color: shade(POLISHED, -0.02), weave: Weave.Felt, puff: 1.8, lift: 0.7, gloss: 0.4, shadow: 0.25, pitch: 2 });
    e.stem(S.curve(S.pts(k * 0.7, -2.4, k * 5.4, -0.9, k * 10.2, 1)), 0x35191a, { w: 1.2, shadow: 0.1 });
  }),
  'unwin/brows': (e) => void [-1, 1].forEach((k) => e.satinPath(S.curve(S.pts(k * 1.4, -2.8, k * 5.4, -1.2, k * 9.8, 2)), (q) => 2.7 - q * 1.1, 0xe6dccb, { w: 0.95, slant: 1.2, shadow: 0.35 })),
  'unwin/mouth': (e) => void e.stem(S.curve(S.pts(-3.4, 1, -0.8, -0.5, 1.4, -0.1, 3.8, 1.2)), 0x3f1f1c, { w: 1.4, shadow: 0.1 }),
  'unwin/bow': (e) => {
    // a clean collar, always
    for (const k of [-1, 1]) e.fabric(S.pts(k * 0.4, -3.6, k * 7.2, -4.6, k * 9, 1, k * 3.4, 2), { color: 0xf6efe2, weave: Weave.Linen, puff: 1.6, lift: 0.9, shadow: 0.7, pitch: 0.7 });
    for (const k of [-1, 1]) {
      const l = S.blob(S.pts(k * 1, 1.4, k * 6, 0, k * 11.4, 4.4, k * 13, 10.4, k * 8.4, 9.4, k * 2, 4.2), 5);
      e.fabric(l, { color: 0x2a2434, weave: Weave.Silk, puff: 2.8, lift: 1.1, gloss: 1, shadow: 0.9, pitch: 1.6 });
      e.stem(S.curve(S.pts(k * 2.6, 3, k * 7, 4, k * 10.6, 7.6)), 0x716886, { w: 0.9, shadow: 0, gloss: 1 });
    }
    e.fabric(S.rect(-2.4, 0.2, 4.8, 5, 1.6), { color: 0x373046, weave: Weave.Silk, puff: 2.2, lift: 1.1, gloss: 1, shadow: 0.8, pitch: 1 });
  },
  'unwin/tail': (e) => {
    e.fabric(S.pts(-1.5, 0, 1.5, 0, 3, 19.4, 0.3, 16.8, -2.4, 20.6), { color: 0x2a2434, weave: Weave.Silk, puff: 1.6, lift: 1.1, gloss: 1, shadow: 0.8, pitch: 1.6 });
    e.stem(S.curve(S.pts(0.5, 2, 1, 9, 1.4, 15)), 0x716886, { w: 0.8, shadow: 0, gloss: 1 });
  },
  /** Every end there ever was, tied to the next one and wound up. */
  'unwin/ball': (e) => {
    const c = [0xd2332e, 0xd9a24a, 0x6f8fb0, 0xe9dcc0, 0x7f9a68, 0xb08ac0, 0xe0a9a0];
    e.fabric(S.ellipse(0, 0, 11, 10.4), { color: 0xb98d6a, weave: Weave.Felt, puff: 13, lift: 1.4, shadow: 0.9 });
    // Round and round, one way and then another, in whatever colour came next.
    for (let i = 0; i < 26; i++) {
      const a = i * 1.13 + (i % 3) * 0.5, k = -8 + (i % 9) * 2, h = Math.sqrt(Math.max(4, 108 - k * k)) * 0.98, q: number[] = [];
      for (let j = 0; j <= 6; j++) {
        const u = -1 + (j / 6) * 2, x = u * h, y = k + (1 - u * u) * 2.6;
        q.push(x * Math.cos(a) - y * Math.sin(a), (x * Math.sin(a) + y * Math.cos(a)) * 0.95);
      }
      e.stem(S.curve(q), c[i % c.length]!, { w: 1.5, shadow: 0, gloss: 0.3 });
    }
    // And the end of it, which nobody is going to pull.
    e.stem(S.curve(S.pts(9, 5, 14, 9, 19, 7, 22, 10)), 0xd2332e, { w: 1.4, shadow: 0.5 });
  },
  /** This morning's work, swept into a tidy heap. He would rather you did not look. */
  'unwin/snips': (e) => {
    const c = [0xd2332e, 0xb9462f, 0xd9a24a, 0x6f8fb0, 0xe9dcc0, 0x7f9a68, 0xb08ac0, 0xd2332e, 0xe0a9a0];
    for (let i = 0; i < 46; i++) {
      const u = e.rnd(), a = e.rnd() * TAU, r = Math.sqrt(e.rnd()), x = Math.cos(a) * r * 14.5, y = Math.sin(a) * r * 4.6 - (1 - r) * 6.4 * (0.4 + u * 0.6), b = e.rnd() * 3.14, l = 3 + e.rnd() * 3.4;
      e.back(S.curve(S.pts(x - Math.cos(b) * l, y - Math.sin(b) * l * 0.6, x + (e.rnd() - 0.5) * 3, y + (e.rnd() - 0.5) * 3, x + Math.cos(b) * l, y + Math.sin(b) * l * 0.6)), c[i % c.length]!, { w: 1.3, len: 2.6, shadow: 0.5 });
    }
  },
};

const drawUnwin = (g: Rig, p: Prop, t: number, w: World): void => {
  const m = mind(p, t, w, 90, 0.35);
  const sigh = since(t, 8.3, 5), s = sigh > 0 && sigh < 2.4 ? smoothstep(0, 0.7, sigh) * smoothstep(2.4, 1.5, sigh) : 0;
  // He bows as she arrives, a little too low and a little too long, and moves to stand in front of the heap.
  const c = m.met, bow = c > 0 ? smoothstep(0.1, 0.55, c) * smoothstep(1.75, 1.2, c) : 0, side = m.x < 0 ? -1 : 1;
  const br = wave(t, 1.4) * 0.008, lean = side * (0.045 + bow * 0.3) + wave(t, 0.7) * 0.012, x0 = -5 + m.near * 13;
  if (UNWIN.heap) g.part('unwin/snips', 21, 16);
  else g.part('unwin/ball', 23, 13, wave(t, 0.5) * 0.05);
  const sy = 1 + br - s * 0.035;
  g.part('unwin/handle', x0, 18, lean, 1 + s * 0.02, sy);
  const nx = x0 + Math.sin(lean) * 49.5 * sy, ny = 18 - Math.cos(lean) * 49.5 * sy, ha = lean * 0.9 + side * (0.1 + bow * 0.42 + s * 0.1);
  const H = (n: string, dx: number, dy: number, r = 0, kx = 1, ky = 1): void => g.part(n, nx + dx * Math.cos(ha) - dy * Math.sin(ha), ny + dx * Math.sin(ha) + dy * Math.cos(ha), ha + r, kx, ky);
  for (const k of [-1, 1]) g.part('unwin/tail', nx + k * 1.8, ny + 7, lean * 0.4 + k * -0.2 + wave(t, 1.7, k) * 0.05 + (bow - s * 0.3) * side * -0.25);
  H('unwin/fork', 0, -28);
  H('unwin/head', 0, 0);
  // Everyone else looks at Pocket. He looks at the floor beside her.
  const shy = m.near, ex = lerp(m.x, -side * 0.75, shy), ey = lerp(m.y, 0.95, shy), sh = Math.max(blink(t, 23, 3.2), bow * 0.9, s * 0.55);
  const fx = side * 1.2 + ex * 1.2;
  H('unwin/eyes', fx, -11.4);
  H('unwin/pupils', fx + ex * 1.3, -11 + ey * 1.3);
  H('unwin/lids', fx, -12.2 + sh * 3.4, 0, 1, lerp(1, 1.45, sh));
  H('unwin/brows', fx, -18 - s * 0.8 - shy * 0.8, 0, 1, 1 + shy * 0.25);
  H('unwin/mouth', fx, -3.2, 0, 1 + s * 0.12, 1 + shy * 0.4);
  g.part('unwin/bow', nx, ny + 3.4, lean * 0.6 + wave(t, 1.4) * 0.012, 1, 1 + s * 0.06);
};

// ------------------------------------------------------------------ Wick

const wick: Record<string, Recipe> = {
  // pivot at the shoulder; points up and to the right
  'wick/wing': (e) => {
    const c = ramp([[0, 0x9a7a5c], [0.3, 0xe6d6b8], [0.62, 0xf6ecd6], [0.82, 0xc9a77e], [1, 0x8a6a4c]]);
    const lo = S.blob(S.pts(1, 1, 12, 2, 20, 9, 17, 19, 8, 18, 2, 9)), up = S.blob(S.pts(1, -2, 9, -14, 22, -22, 30, -19, 29, -7, 16, 4));
    const d = (x: number, y: number): number => Math.hypot(x, y) / 34, fan = (x: number, y: number): number => Math.atan2(y, x);
    e.paint(lo, (x, y, r) => c(d(x, y) * 1.45 + (r - 0.5) * 0.14), fan, { w: 1.7, len: 6.6, gloss: 0.5 });
    e.paint(up, (x, y, r) => c(d(x, y) + (r - 0.5) * 0.12), fan, { w: 1.7, len: 7, gloss: 0.5 });
    e.stem(S.curve(S.pts(3, -3, 13, -11, 25, -17)), 0xb08c66, { w: 0.9, shadow: 0.1 });
    // one round, hopeful spot, and the place he caught it on the lamp
    e.satin(S.ellipse(19, -12, 3.6, 3.6, 0, 16), 0xb0805a, 0.5, { w: 1.1, shadow: 0.2 });
    e.satin(S.ellipse(19, -12, 1.9, 1.9, 0, 12), 0xf8efdc, 0.5, { w: 0.9, shadow: 0 });
  },
  'wick/body': (e) => {
    e.satinPath(S.curve(S.pts(0, 2, 0.4, 10, 0, 19)), (t) => 11.5 * Math.sin(0.75 + t * 2.1), (_x, y, r) => shade((((y + 1) / 3.4) | 0) % 2 ? 0xb08c66 : 0xe9d8b8, (r - 0.5) * 0.06), { w: 1.6, slant: 0 });
    // ruff
    e.paint(S.blob(S.pts(-8.6, 0, -6, -4.6, 0, -6, 6, -4.6, 8.6, 0, 5, 5.4, 0, 6.8, -5, 5.4)), (_x, y, r) => mix(0xfff8e8, 0xd9c4a0, clamp01((y + 5) / 12 + (r - 0.5) * 0.5)), (x, y) => Math.atan2(y + 3, x), { w: 1.7, len: 5.5, gloss: 0.3 });
  },
  'wick/feelers': (e) => {
    for (const k of [-1, 1]) {
      const p = S.curve(S.pts(k * 1.6, 0, k * 4.4, -6.4, k * 10, -9.6, k * 15.4, -8.4));
      S.resample(p, 1.5).forEach((q, i, l) => { if (i > 2) for (const d of [-1, 1]) { const n = 2.5 * Math.sin(0.35 + (i / l.length) * 2.5); e.line(q.x, q.y, q.x + (q.tx * 0.7 - q.ty * d) * n, q.y + (q.ty * 0.7 + q.tx * d) * n, 0xd9bd94, { w: 0.62, shadow: 0.08 }); } });
      e.stem(p, 0x9a7858, { w: 1 });
    }
  },
  'wick/head': (e) => {
    e.paint(S.blob(S.pts(-9.4, 0, -7.6, -7, 0, -9.8, 7.6, -7, 9.4, 0, 6.4, 6.6, 0, 8.4, -6.4, 6.6)), (_x, y, r) => mix(0xfff6e2, 0xcfb590, clamp01((y + 8) / 20 + (r - 0.5) * 0.45)), (x, y) => Math.atan2(y + 2, x), { w: 1.75, len: 5.4, gloss: 0.3, shadow: 0.7 });
    for (const k of [-1, 1]) e.satin(S.ellipse(k * 6.6, 3.2, 2.1, 1.5, 0, 12), 0xe3a08a, 0.3, { w: 0.9, shadow: 0 });
  },
  'wick/eyes': (e) => void [-1, 1].forEach((k) => { e.bead(k * 4.1, 0, 3.5, 0x2c1b18, { shadow: 0.35 }); e.knot(k * 4.1 - 1.1, -1.3, 0.95, 0xffffff, { shadow: 0, gloss: 0 }); }),
  'wick/shut': (e) => void [-1, 1].forEach((k) => e.stem(S.curve(S.pts(k * 1.4, 0.4, k * 4.1, -1.4, k * 6.8, 0.4)), 0x3a2620, { w: 1.3, shadow: 0.1 })),
  'wick/mouth': (e) => void e.stem(S.curve(S.pts(-1.9, -0.5, 0, 0.9, 1.9, -0.5)), 0x6a3f34, { w: 1, shadow: 0 }),
  // Knitted for him by nobody. He found it. He has only eaten the one corner.
  'wick/scarf': (e) => {
    const k = { color: 0x5f9460, weave: Weave.Knit, puff: 2.4, lift: 0.95, shadow: 0.8, pitch: 0.8 };
    e.fabric(S.blob(S.pts(-8.6, -0.6, 0, -2.4, 8.4, 0.4, 8.8, 4, 0, 3.4, -9, 4.6), 5), { ...k, color: 0x49774c });
    e.fabric(S.blob(S.pts(-9, 1.6, 0, 2.4, 8.6, -1.4, 9.4, 2.6, 1, 6.8, -8, 6.4), 5), k);
    // tied in front, as well as he could manage
    e.fabric(S.blob(S.pts(-6.4, 0.4, -1.6, 0.8, -1.2, 6, -5.6, 7), 5), { ...k, color: 0x74a874, puff: 2.8 });
  },
  'wick/end': (e) => {
    e.fabric(S.pts(-3.2, 0, 3.2, 0, 3.6, 12, 1.4, 11.2, 1.6, 9, -0.6, 9.4, -0.8, 12.4, -3.8, 12), { color: 0x5f9460, weave: Weave.Knit, puff: 2.2, lift: 0.95, shadow: 0.8, pitch: 0.8 });
    e.line(-3.3, 8, 1, 8, 0xe9d9b4, { w: 1.2, shadow: 0.1 });
    e.line(-3, 4.6, 3, 4.6, 0xe9d9b4, { w: 1.2, shadow: 0.1 });
    for (const x of [-2.8, 2.6]) e.line(x, 11.6, x - 0.3, 14.6, 0x5f9460, { w: 0.9, shadow: 0.2 });
  },
};

const drawWick = (g: Rig, p: Prop, t: number, w: World): void => {
  const m = mind(p, t, w, 95, 0);
  // Round and round the lamp's edge, with a hopeful bump every few turns; hovers politely when there is company.
  const a = t * 1.35, k = 1 - m.near * 0.72, bump = since(t, 5.2, 7), hit = bump > 0 && bump < 0.5 ? Math.sin((bump / 0.5) * Math.PI) : 0;
  const x = (4 + Math.cos(a) * 27 * k + hit * 26), y = -23 + Math.sin(a) * 9 * k + wave(t, 3.1) * 2.4 - hit * 20 + m.near * 6;
  const vx = -Math.sin(a) * k, f = 0.42 + 0.58 * Math.abs(Math.sin(t * (13 + hit * 14))), tilt = vx * 0.24 + hit * 0.3 - m.near * m.x * -0.1;
  g.b.shadow('blob', g.x + x * 0.8 - 14, g.y + 26, { sx: 1.05 + f * 0.35, sy: 0.9 }, 0.26, 1.8);
  const R = (n: string, dx: number, dy: number, r = 0, sx = 1, sy = 1): void => g.part(n, x + dx * Math.cos(tilt) - dy * Math.sin(tilt), y + dx * Math.sin(tilt) + dy * Math.cos(tilt), tilt + r, sx, sy);
  R('wick/wing', 2.5, 0, -0.1 + (1 - f) * 0.3, f, 1);
  R('wick/wing', -2.5, 0, 0.1 - (1 - f) * 0.3, -f, 1);
  R('wick/body', 0, 0, vx * 0.14);
  R('wick/end', -3.8, 4, 0.16 + wave(t, 5.3) * 0.16 + vx * 0.4, 1, 1);
  R('wick/scarf', 0, -0.8);
  // Gazing at the lamp, then remembering his manners.
  const lx = lerp(0.8, m.x, m.near), ly = lerp(-0.7, m.y, m.near), sh = blink(t, 31, 2.9);
  R('wick/feelers', lx * 1.4, -18 + ly * 0.4, lx * 0.05 + wave(t, 6.1) * 0.03, 1, 1 + hit * 0.2);
  R('wick/head', lx * 0.9, -10.4 + ly * 0.6, lx * 0.07);
  R(sh > 0.5 ? 'wick/shut' : 'wick/eyes', lx * 2.1, -10.8 + ly * 1.4);
  R('wick/mouth', lx * 2.1, -5.2 + ly * 1.1, 0, 1 + m.near * 0.3, 1 + m.near * 0.5);
};

// ------------------------------------------------------------------ Herringbone

const TWEED = { light: 0xc1b39e as Rgb, dark: 0x6b5f57 as Rgb, cream: 0xf3e7cf as Rgb, ink: 0x2b2126 as Rgb };
const FLECK = [0xb0704a, 0x5f8088, 0xc9a04e, 0x8a5a6a];
/**
 * Herringbone, laid in columns fanning out from a point: `K` columns to the radian, stripes `P` apart. Neighbouring
 * columns slant opposite ways, exactly as the cloth does, and on a cat it turns out to look like tabby.
 */
const tweed = (cx: number, cy: number, K: number, P: number, tone: (x: number, y: number) => number): { col: (x: number, y: number, r: number) => Rgb; dir: (x: number, y: number) => number } => {
  const at = (x: number, y: number): [number, number, number, number] => {
    const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), th = Math.atan2(dx, -dy) * K + 0.5, i = Math.floor(th);
    return [r, th - i - 0.5, i & 1 ? 1 : -1, Math.atan2(dy, dx)];
  };
  return {
    col: (x, y, q) => {
      if (q < 0.028) return shade(FLECK[(q * 143) | 0]!, tone(x, y) * 0.5);
      const [r, f, s] = at(x, y), ph = (r * (1 + (s * f) / K)) / P, v = ph - Math.floor(ph);
      return shade(mix(TWEED.dark, TWEED.light, smoothstep(0.3, 0.5, v) * smoothstep(1.06, 0.9, v)), tone(x, y) + (q - 0.5) * 0.05);
    },
    dir: (x, y) => { const [, , s, a] = at(x, y); return a + (Math.PI / 2 + s * 0.72); },
  };
};
/** Loose ends of fur along an outline, so that nothing woolly has a hard edge. */
const fringe = (e: Emb, sh: S.Shape, len: number, c: (x: number, y: number, r: number) => Rgb, o: { lean?: number; from?: number; w?: number; skip?: (x: number, y: number) => boolean } = {}): void => {
  const b = S.bounds(sh), mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
  for (const q of S.resample(sh, 2.7, true)) {
    if (o.skip?.(q.x, q.y)) continue;
    let nx = q.ty, ny = -q.tx;
    if (nx * (q.x - mx) + ny * (q.y - my) < 0) { nx = -nx; ny = -ny; }
    const a = Math.atan2(ny, nx) + (e.rnd() - 0.5) * 0.7 + (o.lean ?? 0) * Math.sign(q.x - mx), l = len * (0.6 + e.rnd() * 0.7);
    e.line(q.x - nx * len * 0.55, q.y - ny * len * 0.55, q.x + Math.cos(a) * l * 0.55, q.y + Math.sin(a) * l * 0.55, c(q.x, q.y, e.rnd()), { w: o.w ?? 2.1, gloss: 0.25, shadow: 0.5 });
  }
};
const tailJoint = (e: Emb, dark: Rgb, light: Rgb): void => {
  const o = S.blob(S.pts(-18, 16, -19, 0, -18, -16, 0, -19, 18, -16, 19, 0, 18, 16, 0, 19), 7);
  e.fabric(o, { color: shade(dark, -0.08), weave: Weave.Felt, puff: 15, lift: 1, shadow: 0.6 });
  e.paint(o, (x, y, r) => shade(mix(dark, light, smoothstep(0.32, 0.62, Math.abs((((y + Math.abs(x) * 0.8) / 12.7 + 100) % 1) - 0.5) * 2)), (r - 0.5) * 0.06 - 0.05 * (Math.abs(x) / 19) ** 2 + x * 0.0016), (x) => -1.57 + (x > 0 ? 0.42 : -0.42), { w: 2.3, len: 10, spacing: 1.9, gloss: 0.28, jitter: 0.14 });
};
const EYE = { x: 46, y: -9 };
const catEye = (grow = 0): S.Shape => S.blob(S.pts(-26 - grow, -3, -15, -13 - grow, 1, -17 - grow, 17, -14 - grow, 27 + grow, -5, 19, 9 + grow, 2, 16 + grow, -16, 11 + grow), 6);
/** Lower edge of the upper lid when it is `c` shut. */
const lidEdge = (c: number): S.Shape => S.curve(S.pts(-26.8, -3, -16, lerp(-13, 12, c), 2, lerp(-18, 17.4, c), 19, lerp(-14, 10.4, c), 27.8, -5), 7);
const LIDS = [0.08, 0.24, 0.4, 0.56, 0.72, 0.87, 1];

const cat: Record<string, Recipe> = {
  'cat/head': (e) => {
    const sk = S.blob(S.pts(0, -70, -30, -75, -62, -67, -88, -42, -103, -8, -109, 24, -96, 54, -66, 76, -32, 89, 0, 92, 32, 89, 66, 76, 96, 54, 109, 24, 103, -8, 88, -42, 62, -67, 30, -75), 7);
    // Lit from above right; dark at the jowls; the pale rings every tabby has round its eyes.
    const tone = (x: number, y: number): number => {
      const ex = Math.abs(x) - EYE.x, ring = Math.exp(-((Math.hypot(ex / 1.15, (y - EYE.y) * 1.1) - 25) ** 2) / 90);
      return -0.045 - 0.13 * clamp01((Math.hypot(x / 108, (y - 6) / 84) - 0.55) / 0.45) ** 1.6 - y * 0.0007 + x * 0.00035 + ring * 0.075 + 0.05 * Math.exp(-((x / 13) ** 2)) * (y > -20 ? 1 : 0) - 0.07 * Math.exp(-(((Math.abs(x) - 17) / 6) ** 2)) * smoothstep(-32, -58, y);
    };
    const t = tweed(0, 20, 3.9, 9.8, tone);
    e.fabric(sk, { color: 0x554b46, weave: Weave.Felt, puff: 46, lift: 1, shadow: 1 });
    fringe(e, sk, 11, (x, y, r) => shade(t.col(x, y, 0.1 + r * 0.9), -0.02), { lean: 0.35 });
    e.paint(sk, t.col, t.dir, { w: 2.5, len: 10.5, spacing: 2.35, gloss: 0.28, jitter: 0.16, shadow: 0.5 });
    // brow whiskers' pale patches, and the letter M that all of them wear
    for (const s of [-1, 1]) {
      e.paint(S.blob(S.pts(s * 26, -36, s * 44, -42, s * 60, -36, s * 50, -31, s * 34, -30)), (_x, _y, r) => mix(TWEED.cream, TWEED.light, 0.2 + r * 0.6), (x) => -1.57 + x * 0.012, { w: 2, len: 9, gloss: 0.3 });
      for (const [x0, y0, x1, y1, x2, y2] of [[14, -36, 18, -52, 15, -70], [32, -46, 38, -57, 38, -70], [66, -28, 82, -36, 94, -34], [74, -4, 92, -8, 104, -4], [72, 18, 92, 18, 106, 26]] as const) e.satinPath(S.curve(S.pts(s * x0, y0, s * x1, y1, s * x2, y2)), (q) => 6.4 * Math.sin(0.3 + q * 2.5), (_x, _y, r) => shade(0x453b39, (r - 0.5) * 0.07), { w: 2, slant: 1.9, gloss: 0.3, shadow: 0.35 });
    }
    // blaze, muzzle, chin
    const flow = (x: number, y: number): number => Math.atan2(y - 12, x * 1.4), cream = (x: number, y: number, r: number): Rgb => shade(mix(0xf2e9da, 0xc4b6a0, clamp01((y - 34) / 60 + Math.abs(x) / 130 + (r - 0.5) * 0.35)), 0);
    e.paint(S.blob(S.pts(0, -30, 7, -10, 13, 8, 30, 19, 46, 31, 48, 48, 34, 62, 0, 60, -34, 62, -48, 48, -46, 31, -30, 19, -13, 8, -7, -10), 6), cream, flow, { w: 2.3, len: 10, spacing: 2.1, gloss: 0.35 });
    e.paint(S.blob(S.pts(-26, 60, 0, 56, 26, 60, 20, 80, 0, 88, -20, 80), 6), cream, () => 1.57, { w: 2.3, len: 9, spacing: 2.1, gloss: 0.35 });
    // mouth: two hooks and no opinion
    const k = { w: 2.7, shadow: 0.4 };
    e.stem(S.pts(0, 35, 0, 45), TWEED.ink, k);
    for (const s of [-1, 1]) {
      e.stem(S.curve(S.pts(0, 45, s * 7, 53, s * 18, 54, s * 28, 47)), TWEED.ink, k);
      for (const [x, y] of [[22, 34], [31, 38], [25, 43], [36, 45]] as const) e.knot(s * x, y, 1.5, 0x8a6f5c, { shadow: 0.1 });
      e.satin(S.xf(catEye(3.6), { x: s * EYE.x, y: EYE.y, sx: s }), TWEED.ink, 0.1 * s, { w: 1.8, shadow: 0.2, gloss: 0.4 });
      e.stem(S.curve(S.pts(s * (EYE.x - 27), EYE.y - 1, s * 14.5, 0, s * 11.5, 9)), TWEED.ink, { w: 1.9, shadow: 0.1 });
    }
    // nose
    const n = S.blob(S.pts(-10.5, 23, 0, 20.6, 10.5, 23, 8, 30, 0, 36.4, -8, 30), 6);
    e.fabric(n, { color: 0xb87a72, weave: Weave.Felt, puff: 6, lift: 1.1, shadow: 0.9, gloss: 1, pitch: 1.4 });
    e.stem(n, 0x6f4446, { w: 1.4, closed: true, shadow: 0.1 });
    e.line(-4, 24.4, 3, 24, 0xe9b9ac, { w: 1.6, shadow: 0, gloss: 1 });
  },
  'cat/ear': (e) => {
    // pivot at the root; leans out to the right
    const o = S.blob(S.pts(-31, 12, -25, -20, -6, -52, 12, -66, 24, -54, 33, -20, 33, 14, 0, 20), 7), t = tweed(0, 46, 4.6, 8.6, (x, y) => -0.05 + (y + 20) * -0.0004 - (y < -48 ? 0.09 : 0) + x * 0.0008);
    e.fabric(o, { color: 0x51473f, weave: Weave.Felt, puff: 16, lift: 1, shadow: 1 });
    fringe(e, o, 8, (x, y, r) => t.col(x, y, 0.1 + r * 0.9), { skip: (_x, y) => y > 4 });
    e.paint(o, t.col, t.dir, { w: 2.4, len: 9, spacing: 2.3, gloss: 0.28, jitter: 0.16 });
    const i = S.blob(S.pts(-15, 10, -11, -16, 2, -40, 12, -51, 18, -41, 22, -14, 20, 10, 3, 14), 6);
    e.fabric(i, { color: 0x9c6a68, weave: Weave.Felt, puff: 12, lift: -0.85, shadow: 0.5, pitch: 1.8 });
    for (let k = 0; k < 26; k++) {
      const u = k / 25, x = lerp(-15, 21, u), a = lerp(-1.05, -1.95, u) + (e.rnd() - 0.5) * 0.3, l = 14 + e.rnd() * 16 * Math.sin(0.4 + u * 2.4);
      e.line(x, 12, x + Math.cos(a) * l, 12 + Math.sin(a) * l, mix(TWEED.cream, 0xc9b08a, e.rnd()), { w: 1.8, gloss: 0.3 });
    }
  },
  'cat/iris': (e) => {
    const c = ramp([[0, 0xf4d77a], [0.45, 0xd9aa48], [0.8, 0x9a7a3c], [1, 0x5a4a2c]]);
    e.paint(catEye(), (x, y, r) => c(clamp01(Math.hypot(x / 25, y / 17) + (r - 0.5) * 0.22)), (x, y) => Math.atan2(y, x), { w: 1.7, len: 7, gloss: 0.9, spacing: 1.5 });
  },
  'cat/pupil': (e) => {
    e.satin(S.ellipse(0, 0, 10.4, 13.8, 0, 24), 0x17121a, 0.2, { w: 1.7, gloss: 1, shadow: 0.1 });
    e.knot(-3, -4.6, 2.5, 0xfffaf0, { shadow: 0, gloss: 0 });
  },
  'cat/whisk': (e) => {
    // pivot at the muzzle; to the right
    for (const [x, y, l, a, b] of [[0, -8, 92, -0.3, 13], [7, -3, 104, -0.09, 12], [2, 3, 98, 0.13, 10], [11, 5, 80, 0.36, 7]] as const) {
      const c = S.curve(S.pts(x, y, x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 - b * 0.4, x + Math.cos(a) * l, y + Math.sin(a) * l + b));
      e.satinPath(c, (q) => 2 * (1 - q * 0.72), 0xfdf6e6, { w: 1.1, slant: 4, spacing: 1.4, shadow: 0.4, gloss: 0.9 });
    }
  },
  'cat/paw': (e) => {
    // pivot at the wrist; reaches left, toes at the far end
    const o = S.blob(S.pts(118, -40, 60, -34, 0, -29, -34, -31, -62, -30, -80, -18, -84, 2, -76, 20, -52, 28, -20, 26, 20, 28, 70, 34, 118, 40), 7);
    const t = tweed(210, -4, 13, 9.4, (x, y) => -0.045 - Math.max(0, y) * 0.0045 - Math.max(0, x) * 0.0012);
    e.fabric(o, { color: 0x554b46, weave: Weave.Felt, puff: 24, lift: 1, shadow: 1 });
    fringe(e, o, 8, (x, y, r) => (x < -44 ? mix(TWEED.cream, 0xbfa684, r) : t.col(x, y, 0.1 + r * 0.9)), { skip: (x) => x > 108 });
    e.paint(o, t.col, t.dir, { w: 2.4, len: 9.5, spacing: 2.3, gloss: 0.28, jitter: 0.16 });
    const sock = S.blob(S.pts(-44, -30, -62, -29, -79, -17, -83, 2, -75, 19, -52, 27, -40, 24, -47, 10, -41, 0, -49, -12), 6);
    e.paint(sock, (_x, y, r) => mix(0xf2e9da, 0xbfb09a, clamp01((y + 18) / 48 + (r - 0.5) * 0.35)), (x, y) => Math.atan2(y - 2, x + 30) + Math.PI, { w: 2.3, len: 9.5, spacing: 2.1, gloss: 0.35 });
    for (const [y0, y1, d] of [[-13, -11, 0], [0, 2, 2], [12, 15, 0]] as const) e.stem(S.curve(S.pts(-84 + d, y1, -74, y0 + 0.6, -62, y0)), 0x7a5f4c, { w: 2.3, shadow: 0.35 });
  },
  /** Everything that does not fit in the picture. Sewn at half size and drawn at double: it is a long way off in the dark. */
  'cat/back': (e) => {
    const o = S.blob(S.pts(-52, 74, -58, 30, -50, -20, -26, -58, 8, -74, 40, -66, 60, -36, 66, 8, 62, 60, 30, 80, -20, 82), 7), t = tweed(-10, 150, 12, 5.6, (x, y) => -0.1 - y * 0.0011 - Math.abs(x) * 0.0009);
    e.fabric(o, { color: 0x4f4239, weave: Weave.Felt, puff: 34, lift: 1, shadow: 1 });
    fringe(e, o, 6, (x, y, r) => shade(t.col(x, y, 0.1 + r * 0.9), -0.02));
    e.paint(o, t.col, t.dir, { w: 2.2, len: 7.5, spacing: 2.1, gloss: 0.22, jitter: 0.16 });
  },
  // the tail, a joint at a time: fur lies along it, toward the tip
  'cat/tail': (e) => tailJoint(e, TWEED.dark, TWEED.light),
  'cat/ring': (e) => tailJoint(e, 0x41332e, 0x5c4a3e),
  'cat/tip': (e) => {
    const o = S.blob(S.pts(-17, 14, -18.6, 0, -14, -15, 0, -24, 14, -15, 18.6, 0, 17, 14, 0, 18), 7);
    e.fabric(o, { color: 0x3a2d29, weave: Weave.Felt, puff: 15, lift: 1, shadow: 0.9 });
    e.paint(o, (x, y, r) => shade(mix(0x5c4a3e, 0x3d302b, clamp01((10 - y) / 26)), (r - 0.5) * 0.09 + x * 0.002), (x, y) => Math.atan2(-30 - y, -x * 0.9), { w: 2.3, len: 10, spacing: 1.9, gloss: 0.28, jitter: 0.14 });
  },
};
LIDS.forEach((c, i) => {
  cat[`cat/lid${i}`] = (e) => {
    const top = catEye(4.4), ed = lidEdge(c), up: S.Shape = [];
    for (let j = 0; j < top.length; j += 2) if (top[j + 1]! < -2.6 - (top[j]! + 26) * 0.045) up.push(top[j]!, top[j + 1]!);
    const sh = [...up], n = ed.length;
    for (let j = n - 2; j >= 0; j -= 2) sh.push(ed[j]!, ed[j + 1]!);
    e.fabric(sh, { color: 0x7f7268, weave: Weave.Felt, puff: 7, lift: 0.7, shadow: 0.7 });
    e.paint(sh, (x, y, r) => shade(mix(0x8f8276, 0xc4b8a6, clamp01(0.5 + (y + 6) / 26 + (r - 0.5) * 0.7)), x * 0.0006 - 0.03), (x) => -1.57 + x * 0.034, { w: 2, len: 7.5, spacing: 1.9, gloss: 0.3, shadow: 0.35 });
    e.stem(ed, TWEED.ink, { w: 3.1, shadow: 0.4, gloss: 0.5 });
    if (c > 0.5) for (const k of [0.62, 0.8, 0.96]) { const q = Math.floor((n / 2 - 1) * k) * 2; e.line(ed[q]!, ed[q + 1]!, ed[q]! + 5 + k * 3, ed[q + 1]! + 4.6, TWEED.ink, { w: 1.7, shadow: 0.1 }); }
  };
});

const drawCat = (g: Rig, p: Prop, t: number, w: World): void => {
  const m = mind(p, t, w, 175, 0.4), n = p.n, dt = clamp(t - (n['q'] ?? t), 0, 0.1);
  n['q'] = t;
  // Being leaned on: eyes shut, head down into it, paw going, and a purr you can see.
  const pet = p.n['pet'] ?? 0;
  const br = wave(t, 1.15), purr = Math.max(m.near * 0.22, pet * 0.75) * Math.sin(t * 150);
  // Now and then she opens her eyes properly, to see whether the small red one is still there.
  const peek = since(t, 14, 3), look = peek > 0 && peek < 4.6 ? smoothstep(0, 1.3, peek) * smoothstep(4.6, 3.4, peek) : 0;
  // Somebody under her chin: she draws back to see who, which is also how the player can see who.
  const px = w.player.x, py = w.player.y, beneath = px > 340 && py < p.y - 4 && py > -300 ? clamp01(0.35 + (px - 340) / 180) : 0;
  n['r'] = lerp(n['r'] ?? 0, beneath, 1 - Math.exp(-dt * (beneath > (n['r'] ?? 0) ? 6 : 2.2)));
  const want = Math.max(look, m.near * 0.72, n['r'] > 0.1 ? 1 : 0), slow = since(t, 6.2, 9), nod = slow > 0 && slow < 1.7 ? smoothstep(0, 0.55, slow) * smoothstep(1.7, 0.95, slow) : 0;
  n['w'] = lerp(n['w'] ?? 0, want, 1 - Math.exp(-dt * 3));
  const shut = lerp(lerp(lerp(0.66, 0.17, n['w']), 1, nod * (1 - n['r'])), 1, smoothstep(0.25, 0.8, pet));
  // Where Pocket is, from up here.
  const hx = -64 + n['r'] * 168 * (1 - pet) - pet * 15, hy = -46 + br * 1.3 - n['w'] * 2.5 - n['r'] * 16 * (1 - pet) + pet * (13 + wave(t, 0.62) * 4), dx = w.player.x - (p.x + hx), dy = w.player.y - (p.y + hy), d = Math.hypot(dx, dy) || 1, fol = Math.max(look, m.near, n['r'] > 0.1 ? 1 : 0);
  n['ex'] = lerp(n['ex'] ?? 0, lerp(-0.25, dx / Math.max(d, 70), fol), 1 - Math.exp(-dt * 3.4));
  n['ey'] = lerp(n['ey'] ?? 0, lerp(0.5, dy / Math.max(d, 70), fol), 1 - Math.exp(-dt * 3.4));
  const tilt = -0.055 + n['ex'] * 0.03 + br * 0.004 - n['r'] * 0.1 * (1 - pet) - pet * (0.1 + wave(t, 0.62, 0.6) * 0.022), ct = Math.cos(tilt), st = Math.sin(tilt);
  const K = 1.13, H = (name: string, x: number, y: number, r = 0, kx = 1, ky = 1): void => g.part(name, hx + (x * ct - y * st) * K + purr, hy + (x * st + y * ct) * K, tilt + r, kx * K, ky * K);

  // tail: comes round the far corner of the box, because of course it does
  let tx = 10, ty = 446, ta = 0.06;
  const flick = since(t, 7.4, 6), fl = flick > 0 ? Math.exp(-flick * 2.1) * Math.sin(flick * 9) : 0;
  for (let i = 0; i < 9; i++) {
    g.part(i % 3 === 1 ? 'cat/ring' : 'cat/tail', tx, ty, ta, 1.3 - i * 0.025);
    tx += Math.sin(ta) * 21;
    ty -= Math.cos(ta) * 21;
    ta += (i < 3 ? 0 : -0.15 - (i - 3) * 0.075) + (wave(t, 0.8, -i * 0.6) * 0.05 + fl * 0.08) * (i * 0.32);
  }
  g.part('cat/tip', tx, ty, ta, 1.1);

  g.b.shadow('cat/head', g.x + hx - 28, g.y + hy + 50, { rot: tilt, sx: 1.14, sy: 1.08 }, 0.5, 3.4);
  g.part('cat/back', 118, -92 + br * 1.4, 0.05, 2 * (1 + br * 0.006), 2 * (1 + br * 0.012));
  const tw = (k: number): number => { const q = since(t, 5.6, 12 + k * 5); return q > 0 && q < 0.7 ? Math.sin(q * 31) * Math.exp(-q * 6) * 0.3 : 0; };
  H('cat/ear', -61, -56, -0.3 + tw(0) + m.near * 0.05 - n['w'] * 0.04, -1, 1);
  H('cat/ear', 61, -56, 0.3 - tw(1) - m.near * 0.05 + n['w'] * 0.04);
  const knead = Math.max(m.near, pet * 1.5) * Math.max(0, wave(t, 1.9));
  g.part('cat/paw', -88, 67 + br * 0.5, -0.09 - knead * 0.02, 1.1 + knead * 0.035, 1.06 - knead * 0.03);
  H('cat/head', 0, 0);
  for (const s of [-1, 1]) {
    H('cat/iris', s * EYE.x, EYE.y, 0, s, 1);
    H('cat/pupil', s * EYE.x + n['ex'] * 9 - s * 1.6, EYE.y + n['ey'] * 4.6, 0, 0.82 + n['w'] * 0.34, 0.92 + n['w'] * 0.1);
    let k = 0;
    while (k < LIDS.length - 1 && shut > (LIDS[k]! + LIDS[k + 1]!) / 2) k++;
    H(`cat/lid${k}`, s * EYE.x, EYE.y, 0, s, 1);
  }
  const quiver = tw(3) * 0.35 + purr * 0.02;
  H('cat/whisk', 26, 38, 0.04 + quiver + br * 0.006);
  H('cat/whisk', -26, 38, -0.04 - quiver - br * 0.006, -1, 1);
};

// ------------------------------------------------------------------ furniture

/** Six cloths, washed soft: what the quilt looks like of an evening, after somebody has been at it. */
const PATCH: (Partial<FabricOpts> & { color: Rgb })[] = [
  { color: 0xe0cdb6, print: Print.Gingham, color2: 0xc58a86, scale: 13 }, { color: 0x54709a, weave: Weave.Denim, pitch: 1.4 }, { color: 0x59998f, weave: Weave.Silk, pitch: 2, gloss: 0.8 },
  { color: 0x87517c, weave: Weave.Velvet, pitch: 1.8 }, { color: 0xa5a272, weave: Weave.Knit, pitch: 1.9 }, { color: 0xddd2c4, print: Print.Diamonds, color2: 0xc3b6cf, color3: 0xf6efe2, scale: 12 },
  { color: 0xe8ddc4, print: Print.Florets, color2: 0xc77f7a, color3: 0x7fa0b0, scale: 17 }, { color: 0x6f7f9a, print: Print.Dots, color2: 0xe6dcc6, scale: 11 }, { color: 0xd8b98a, print: Print.Stripes, color2: 0xb98a5a, color3: 0xf0e2c4, scale: 10 },
];
type Warp = (u: number, v: number) => [number, number];
/** Pieces a patchwork onto a warped sheet: `nu` by `nv` squares of cloth, seams quilted, `u` and `v` 0..1. */
const patchwork = (e: Emb, f: Warp, nu: number, nv: number, pick: readonly number[], dark: (u: number, v: number) => number): void => {
  const edge = (u0: number, v0: number, u1: number, v1: number, out: S.Shape, n = 5): void => { for (let i = 0; i < n; i++) out.push(...f(lerp(u0, u1, i / n), lerp(v0, v1, i / n))); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const c = PATCH[pick[j * nu + i]! % PATCH.length]!, a = i / nu, b = (i + 1) / nu, d = j / nv, g = (j + 1) / nv, sh: S.Shape = [];
    edge(a, d, b, d, sh); edge(b, d, b, g, sh); edge(b, g, a, g, sh); edge(a, g, a, d, sh);
    const dl = dark((a + b) / 2, (d + g) / 2), q = f(a, (d + g) / 2), z = f(b, (d + g) / 2);
    e.fabric(sh, { weave: Weave.Linen, pitch: 1.2, ...c, color: shade(c.color, dl), color2: shade(c.color2 ?? c.color, dl), color3: shade(c.color3 ?? c.color2 ?? c.color, dl), angle: Math.atan2(z[1] - q[1], z[0] - q[0]), puff: 13, lift: 0.62, shadow: 0, worn: 0.26 });
  }
  const line = (u0: number, v0: number, u1: number, v1: number): void => { const l: S.Shape = []; for (let i = 0; i <= 24; i++) l.push(...f(lerp(u0, u1, i / 24), lerp(v0, v1, i / 24))); e.run(l, 0xf0e2c2, { w: 1.2, len: 4, gap: 2.9, shadow: 0.4 }); };
  for (let i = 1; i < nu; i++) line(i / nu, 0, i / nu, 1);
  for (let j = 1; j < nv; j++) line(0, j / nv, 1, j / nv);
};
/** Bias binding along an open edge. */
const binding = (e: Emb, p: S.Shape, c: Rgb = 0xeadcc0, wd = 8): void => {
  const s = S.resample(p, 5), a: S.Shape = [], b: S.Shape = [];
  for (const q of s) { a.push(q.x - q.ty * wd * 0.5, q.y + q.tx * wd * 0.5); b.unshift(q.x + q.ty * wd * 0.5); b.splice(1, 0, q.y - q.tx * wd * 0.5); }
  e.fabric([...a, ...b], { color: c, weave: Weave.Silk, puff: wd * 0.5, lift: 0.95, shadow: 0.9, gloss: 0.6, pitch: 1.4 });
  e.run(p, 0xb98a72, { w: 1.1, len: 3.4, gap: 2.6, shadow: 0.2 });
};

/** How far down the quilt comes at each point along the back wall. */
const hem = (x: number): number => 64 + 82 * Math.exp(-((Math.abs(x + 14) / 104) ** 3)) + 2.2 * Math.sin(x * 0.075) + 1.4 * Math.sin(x * 0.17 + 1);

/** Where the quilt comes right down. The hem lifts on the right, where the corner is turned back. Origin at the top middle. */
const covers = (e: Emb): void => {
  const f: Warp = (u, v) => { const x = lerp(-176, 176, u); return [x * (1 - 0.045 * v) + Math.sin(v * 3 + u * 11) * 2, v * hem(x)]; };
  patchwork(e, f, 6, 2, [5, 1, 6, 3, 8, 2, 0, 4, 2, 0, 7, 6], (u, v) => -0.03 + 0.035 * Math.sin(u * 19 + 0.8) + (v < 0.5 ? -0.06 : 0.015));
  const p: S.Shape = [];
  for (let i = 0; i <= 60; i++) p.push(...f(i / 60, 1));
  binding(e, p);
};
/** The corner folded up over itself, showing the backing. Its crease lies along the hem; origin at the left end of it. */
const fold = (e: Emb): void => {
  const c = S.curve(S.pts(0, 0, 24, -1.6, 50, -7, 78, -17), 6), l = S.curve(S.pts(78, -17, 66, -34, 52, -47, 34, -60), 6), r = S.curve(S.pts(34, -60, 20, -40, 9, -20, 0, 0), 6);
  e.fabric([...c, ...l, ...r], { color: 0xf0e4cb, weave: Weave.Linen, print: Print.Florets, color2: 0xc99a92, color3: 0x8fb0b4, scale: 12, puff: 13, lift: 0.85, shadow: 1, pitch: 1.2 });
  binding(e, l, 0xeadcc0, 7);
  binding(e, r, 0xeadcc0, 7);
};
/** What is underneath: dark, warm, exactly her size. */
const burrow = (e: Emb): void => void e.fabric(S.blob(S.pts(-66, -20, 0, -30, 72, -26, 88, -8, 54, 9, 0, 14, -48, 9, -70, -4), 6), { color: 0x2c1c2b, weave: Weave.Felt, puff: 22, lift: -0.3, shadow: 0.8, pitch: 2 });
/** A lavender bag. It has been a pillow since anyone can remember. */
const pillow = (e: Emb): void => {
  const o = S.blob(S.pts(-34, -13, -27, -19, 0, -16, 27, -19, 34, -13, 32, 0, 34, 13, 27, 19, 0, 16.4, -27, 19, -34, 13, -32, 0), 6);
  S.resample(o, 5.6, true).forEach((q) => e.satinPath(S.ellipse(q.x + q.ty * 1.4 * -1, q.y + q.tx * 1.4, 3.6, 3.4, 0, 10), 1.5, 0xfffaf0, { w: 0.9, closed: true, shadow: 0.5 }));
  e.fabric(o, { color: 0xf6eedd, weave: Weave.Linen, puff: 15, lift: 0.95, shadow: 0.9, pitch: 1.1 });
  e.stem(S.curve(S.pts(-13, 8, -3, 2, 8, -8)), 0x7f9a6a, { w: 1.3 });
  for (let i = 0; i < 9; i++) e.satin(S.leaf(-1 + i * 1.5, 1 - i * 1.35, 4.6, 2.6, i % 2 ? -1.9 : 0.35, 0.5), i % 3 ? 0x9a86c2 : 0xb7a6d6, 0, { w: 0.9 });
  e.back(S.offset(o, -4), 0xb9a6cf, { w: 1, len: 2.8, closed: true, shadow: 0.1 });
};

/** Along the back of the box the quilt hangs in single patches, so that it can lift where Pocket brushes under it. */
const DROP = 48, DROPS = [3, 8, 1, 6, 4, 0, 7, 2, 8, 3, 5, 1, 6, 4, 0, 8, 2, 7, 5, 3, 0, 4];
const lamp: Record<string, Recipe> = {
  /** The bottom of the good lamp's shade, lit from inside. Origin at the middle of its rim. */
  'box/shade': (e) => {
    const rim = (x: number): number => 15 * (1 - (x / 150) ** 2), sh: S.Shape = [];
    for (let i = 0; i <= 30; i++) { const x = lerp(-150, 150, i / 30); sh.push(x, rim(x)); }
    sh.push(112, -74, -112, -74);
    // Tassels first, so the braid covers where they are sewn on.
    for (let i = 0; i < 41; i++) {
      const x = lerp(-146, 146, i / 40), y = rim(x);
      e.line(x, y, x + (e.rnd() - 0.5), y + 11 + (i % 2) * 3, 0xd99a52, { w: 1.6, shadow: 0.3, gloss: 0.6 });
      e.knot(x, y + 12 + (i % 2) * 3, 2.7, i % 2 ? 0xc9764e : 0xf0c878, { shadow: 0.4 });
    }
    // Pleat by pleat: brightest where the bulb is, amber going to brown at the sides.
    e.fabric(sh, { color: 0x9a5528, weave: Weave.Linen, shadow: 0.6 });
    const n = 26, heat = ramp([[0, 0xf0ad52], [0.35, 0xdb8a3e], [0.75, 0xb0622f], [1, 0x83431f]]);
    for (let i = 0; i < n; i++) {
      const a = lerp(-150, 150, i / n), b = lerp(-150, 150, (i + 1) / n), m = (a + b) / 2;
      e.fabric(S.pts(a, rim(a), b, rim(b), b * 0.95, -30, b * 0.75, -74, a * 0.75, -74, a * 0.95, -30), { color: heat(Math.min(1, Math.abs(m + 6) / 150)), weave: Weave.Linen, puff: 5, lift: 0.55, shadow: 0, pitch: 1.4 });
    }
    const b: S.Shape = [];
    for (let i = 0; i <= 40; i++) { const x = lerp(-150, 150, i / 40); b.push(x, rim(x) - 1); }
    e.satinPath(b, 7, (_x, _y, r) => shade(0xb5654a, (r - 0.5) * 0.08), { w: 1.7, slant: 0.6 });
    e.chain(b.map((v, i) => (i & 1 ? v - 7 : v)), 0xf0cf8a, 5.4, { w: 1.5 });
  },
  /** One pane of the window, as it falls on the lining. */
  'box/pane': (e) => void e.fabric(S.rect(-20, -20, 40, 40, 3), { color: 0xffffff, weave: Weave.Felt, shadow: 0 }),
  'box/mote': (e) => void e.knot(0, 0, 1.6, 0xfff0cf, { shadow: 0, gloss: 0 }),
};
PATCH.forEach((c, i) => {
  // origin at the top middle
  lamp[`box/drop${i}`] = (e) => {
    const h = DROP / 2 + 1.5, low = (x: number): number => 60 + 4.5 * (1 - (x / h) ** 2), sh = S.pts(-h, 0, h, 0), dl = -0.055;
    for (let k = 0; k <= 10; k++) { const x = lerp(h, -h, k / 10); sh.push(x, low(x)); }
    e.fabric(sh, { weave: Weave.Linen, pitch: 1.2, ...c, color: shade(c.color, dl), color2: shade(c.color2 ?? c.color, dl), color3: shade(c.color3 ?? c.color2 ?? c.color, dl), puff: 11, lift: 0.7, shadow: 0.6, worn: 0.26 });
    e.run(S.pts(-h + 1.4, 4, -h + 1.4, 56), 0xf0e2c2, { w: 1.2, len: 4, gap: 2.9, shadow: 0.4 });
    const b: S.Shape = [];
    for (let k = 0; k <= 12; k++) { const x = lerp(-h - 0.6, h + 0.6, k / 12); b.push(x, low(clamp(x, -h, h))); }
    binding(e, b, 0xeadcc0, 7.5);
  };
});
const drawLamp = (g: Rig, p: Prop, t: number, w: World): void => {
  const X = (x: number): number => x - p.x, Y = (y: number): number => y - p.y, n = p.n, dt = clamp(t - (n['t'] ?? t), 0, 0.05);
  n['t'] = t;
  // Street light, through the window the table stands under: four soft panes across the far end of the box.
  const pane = g.b.atlas.get('box/pane');
  for (let i = 0; i < 4; i++) {
    const u = (i & 1) * 132, v = (i >> 1) * 116, x = -430 + u - v * 0.5, y = 30 + v + u * 0.16;
    g.b.put(pane, g.x + X(x), g.y + Y(y), 2.95, 0.47, -1.25, 2.5, { r: 0.62, g: 0.76, b: 0.82, a: 0.17 + wave(t, 0.31) * 0.012 }, 1, 3);
  }
  const high = smoothstep(-238, -284, w.player.y);
  g.b.shadow('blob', g.x + X(-150), g.y + Y(-300), { sx: 29, sy: 1.5 }, 0.34, 1.2);
  for (let i = 0; i < DROPS.length; i++) {
    const x = -690 + i * DROP, mid = Math.exp(-((x / 150) ** 6)), k = high * Math.exp(-(((w.player.x - x) / 58) ** 2));
    // a soft spring each, so that they settle with a flutter after she has gone by
    const v = `v${i}`, u = `u${i}`, pos = n[v] ?? 0;
    n[u] = ((n[u] ?? 0) + (k - pos) * 190 * dt) * Math.exp(-7.5 * dt);
    n[v] = pos + n[u] * dt;
    g.part(`box/drop${DROPS[i]}`, X(x), Y(-370), 0, 1, (1 + mid * 0.24) * (1 - n[v] * 0.52) + wave(t, 0.9, i * 0.8) * 0.01);
  }
  // the lamp
  g.part('box/shade', X(452), Y(-330), 0, 1, 1, { glow: 0.62 + wave(t, 7.3) * 0.006 + wave(t, 11.9) * 0.006 });
  // dust, going gold as it passes through the light
  for (let i = 0; i < 22; i++) {
    const a = hash1(i * 71), b = hash1(i * 37 + 9), q = (t * (0.012 + a * 0.016) + b) % 1;
    const x = 470 - 270 * a + Math.sin(t * 0.23 + i * 2.1) * 26 + q * -40, y = -310 + q * 330 + Math.sin(t * 0.41 + i) * 9, k = Math.sin(q * Math.PI) * (0.55 + 0.45 * Math.sin(t * (0.6 + b) + i * 3)) * clamp01(1.25 - Math.hypot(x - 470, y + 250) / 330);
    if (k > 0.03) g.part('box/mote', X(x), Y(y), 0, 0.45 + a * 0.6, undefined, { a: k * 0.75, glow: 1.1 });
  }
};

const matchbox: Record<string, Recipe> = {
  'box/matchbox': (e) => {
    // the drawer, not quite shut
    e.fabric(S.pts(30, -22, 56, -20.6, 56, 12, 30, 16), { color: 0xd9c39a, weave: Weave.Felt, puff: 4, lift: 0.8, shadow: 1, pitch: 1.6 });
    e.fabric(S.pts(38, -18, 53, -17, 53, -2, 38, -1), { color: 0x4a3a34, weave: Weave.Felt, puff: 5, lift: -0.7, shadow: 0 });
    for (let i = 0; i < 5; i++) { e.line(38, -15.4 + i * 3.1, 48, -15 + i * 3.1, 0xe9d3a4, { w: 1.7, shadow: 0.4 }); e.knot(49.4, -15 + i * 3.1, 1.9, 0x6b4a58, { shadow: 0.5 }); }
    // sleeve: top, then the side you strike on
    e.fabric(S.pts(-46, -24, 42, -22, 42, 3, -46, 2), { color: 0x3f6f86, weave: Weave.Linen, puff: 5, lift: 0.8, shadow: 0.9, pitch: 1 });
    e.fabric(S.pts(-46, 2, 42, 3, 42, 18, -46, 17.4), { color: 0x5a4038, weave: Weave.Burlap, puff: 5, lift: 0.9, shadow: 0.9, pitch: 1 });
    for (const [x, y, l] of [[-28, 9, 11], [-6, 12, 14], [16, 8, 9]] as const) e.line(x, y, x + l, y - 3, 0xc9a98a, { w: 1, shadow: 0 });
    e.back(S.rect(-42, -20.6, 80, 19, 2), 0xf0e2c2, { w: 1, len: 3, closed: true, shadow: 0.1 });
    letter(e, FONT, 'GULL', 18.6, -6.4, { size: 14.6, color: 0xf6ead2, align: 'center', angle: -0.35, w: 1, shadow: 0.2 });
  },
  /** Somebody has made it comfortable. */
  'box/seat': (e) => {
    const c = S.blob(S.pts(-19, -8.4, 0, -10.4, 19, -8.4, 22, 0, 19, 8.4, 0, 10.4, -19, 8.4, -22, 0), 6);
    e.fabric(c, { color: 0xb98078, weave: Weave.Felt, puff: 9, lift: 1, shadow: 1, pitch: 1.4 });
    e.blanket(c, 0xf3e6cf, { w: 1.2, depth: 3.4, spacing: 5 });
    e.button(0, 0, 3, 0xf0e2c2, 2, 0.4, 0x8a5a4a);
  },
};

const pencils: Record<string, Recipe> = {
  'box/pot': (e) => {
    const o = S.pts(), n = 14;
    for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * Math.PI; o.push(Math.cos(a) * 19, -16 - Math.sin(a) * -6); }
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; o.push(Math.cos(a) * 15.6, 18 + Math.sin(a) * 6); }
    e.fabric(o, { color: 0xb8924e, weave: Weave.Silk, puff: 12, lift: 1.15, gloss: 1, shadow: 1, pitch: 1.5, angle: Math.PI / 2 });
    for (let j = 0; j < 5; j++) for (let i = -3; i <= 3; i++) { const f = (i + (j & 1) * 0.5) * 0.36, W = 17.4 - j * 0.6, x = Math.sin(f) * W, y = -6 + j * 5 + Math.cos(f) * 4; if (Math.abs(f) < 1.3) e.fabric(S.ellipse(x, y, 1.7 * Math.max(0.4, Math.cos(f)), 1.6, 0, 12), { color: 0x8a6a34, weave: Weave.Silk, puff: 1.6, lift: -1.1, gloss: 1, shadow: 0 }); }
    e.satinPath(S.arc(0, -16, 19, 6, Math.PI, 0, 16), 4, (x) => mix(0xf0d490, 0x8a6530, clamp01(0.5 - x / 38)), { w: 1.3, gloss: 1, shadow: 0.7 });
  },
  'box/potback': (e) => { e.fabric(S.ellipse(0, -16, 19, 6, 0, 22), { color: 0x2a1f1c, weave: Weave.Felt, puff: 4, lift: -0.8, shadow: 0.5 }); e.stem(S.arc(0, -16, 19, 6, Math.PI, TAU, 16), 0xa8823f, { w: 2.2, gloss: 1 }); },
  'box/pencilA': (e) => {
    // chewed
    e.fabric(S.pts(-4.4, 0, -4.4, -38, 4.4, -38, 4.4, 0), { color: 0xd3a04a, weave: Weave.Felt, puff: 3.4, lift: 1.1, shadow: 0.9, pitch: 1.2 });
    e.line(-1.4, -2, -1.4, -36, 0xb07f34, { w: 0.9, shadow: 0 });
    e.fabric(S.rect(-4.8, -44, 9.6, 6.4, 1), { color: 0xc3ccd4, weave: Weave.Silk, puff: 2.6, lift: 1.2, gloss: 1, shadow: 0.6 });
    e.fabric(S.rect(-4.3, -51, 8.6, 7.4, 3), { color: 0xcf938c, weave: Weave.Felt, puff: 3.4, lift: 1, shadow: 0.7 });
  },
  'box/pencilB': (e) => {
    e.fabric(S.pts(-4, 0, -4, -34, 4, -34, 4, 0), { color: 0x4f7a6a, weave: Weave.Felt, puff: 3.2, lift: 1.1, shadow: 0.9, pitch: 1.2 });
    e.line(1.4, -2, 1.4, -33, 0x7fa692, { w: 0.9, shadow: 0 });
    e.fabric(S.pts(-4, -33, -2.6, -34.6, -1.2, -33, 0, -34.6, 1.4, -33, 2.8, -34.6, 4, -33, 1, -45, -1, -45), { color: 0xe6c596, weave: Weave.Felt, puff: 3, lift: 1, shadow: 0.6 });
    e.fabric(S.pts(-1.2, -43.6, 1.2, -43.6, 0.2, -49), { color: 0x2f3b38, weave: Weave.Felt, puff: 1, shadow: 0.4 });
  },
  'box/pencilC': (e) => {
    e.fabric(S.pts(-3.6, 0, -3.6, -26, 3.6, -26, 3.6, 0), { color: 0x7a86b0, weave: Weave.Felt, puff: 3, lift: 1.1, shadow: 0.9, pitch: 1.2 });
    e.fabric(S.pts(-3.6, -25, -1.8, -26.6, 0, -25, 1.8, -26.6, 3.6, -25, 0.9, -35, -0.9, -35), { color: 0xe6c596, weave: Weave.Felt, puff: 2.6, lift: 1, shadow: 0.6 });
    e.fabric(S.pts(-1, -34, 1, -34, 0, -38.4), { color: 0x5a68a0, weave: Weave.Felt, puff: 1, shadow: 0.4 });
  },
};

/** Lies open on the lining, so it is stitched straight on to it. */
const needlebook = (e: Emb): void => {
    const pink = (x: number, y: number, wd: number, hg: number, k = 3): S.Shape => {
      const o: S.Shape = [], nx = Math.round(wd / k), ny = Math.round(hg / k);
      for (let i = 0; i < nx; i++) o.push(x + i * k, y + (i & 1 ? 0 : -1.6));
      for (let i = 0; i < ny; i++) o.push(x + wd + (i & 1 ? 0 : 1.6), y + i * k);
      for (let i = 0; i < nx; i++) o.push(x + wd - i * k, y + hg + (i & 1 ? 0 : 1.6));
      for (let i = 0; i < ny; i++) o.push(x - (i & 1 ? 0 : 1.6), y + hg - i * k);
      return o;
    };
    e.fabric(S.rect(-47, 6, 94, 52, 5), { color: 0x7f5470, weave: Weave.Felt, puff: 8, lift: 0.8, shadow: 1, pitch: 1.6 });
    e.blanket(S.rect(-47, 6, 94, 52, 5), 0xf0d9a0, { w: 1.2, depth: 3.6, spacing: 5.6 });
    e.fabric(pink(-40, 11, 38, 42), { color: 0xefe2c6, weave: Weave.Felt, puff: 6, lift: 0.7, shadow: 0.9, pitch: 1.4 });
    e.fabric(pink(2, 11, 38, 42), { color: 0xf3e8d0, weave: Weave.Felt, puff: 6, lift: 0.7, shadow: 0.9, pitch: 1.4 });
    // hers
    letter(e, FONT, 'N.M.', -21, 34, { size: 14, color: 0x5f7f9a, align: 'center', angle: -0.35, w: 1, shadow: 0.2 });
    e.sprig(S.curve(S.pts(-32, 43, -21, 46, -10, 42)), 0x7f9a6a, 0x8fae78, { leafLen: 6, every: 5, w: 1.1 });
    // a row of needles by size, and the place where the big one should be
    for (let i = 0; i < 6; i++) {
      const x = 8 + i * 5.2, l = 30 - i * 3, y0 = 18, gone = i === 1;
      if (!gone) {
        e.fabric(S.pts(x - 0.9, y0, x + 0.9, y0, x + 0.3, y0 + l, x - 0.3, y0 + l), { color: 0xd5dde6, weave: Weave.Silk, puff: 0.9, lift: 1.2, gloss: 1, shadow: 0.7, pitch: 0.6, angle: Math.PI / 2 });
        e.line(x, y0 + 0.8, x, y0 + 2.6, 0x4a4450, { w: 0.6, shadow: 0 });
      } else e.back(S.pts(x, y0 + 1, x, y0 + l), 0xd9c8a6, { w: 0.8, len: 2.4, shadow: 0 });
      for (const y of [y0 + 6, y0 + l - 7]) e.line(x - 2, y, x + 2, y, 0xa8705f, { w: 1.1, shadow: 0.3 });
    }
    e.stem(S.curve(S.pts(8, 18.4, 3, 13, -1, 17, -6, 12, -13, 14)), 0xc9a24a, { w: 1.1 });
    e.stem(S.pts(0, 9, 0, 56), 0x573a50, { w: 2 });
};
const glint: Record<string, Recipe> = {
  'box/glint': (e) => { e.satin(S.star(0, 0, 6, 1.1, 4), 0xffffff, 0.4, { w: 0.9, shadow: 0, gloss: 1 }); },
};

// ------------------------------------------------------------------ the pack

/** Everyone's parts by name, for anything else that wants to draw them (their portraits, for one). */
export const HOUSEHOLD: Record<string, Recipe> = { ...pomfret, ...agnes, ...reel, ...inch, ...tin, ...unwin, ...wick, ...cat };

const baked = new WeakSet<object>();
/** Stitches the whole household on the first frame (behind the fade), so nobody's first blink costs a frame. */
const resident = (id: string, recipes: Record<string, Recipe>, draw: PropArt['draw'], more: Partial<PropArt> = {}): PropArt => ({
  id, recipes, ...more,
  draw: (g, p, t, w) => {
    const a = g.b.atlas;
    if (!baked.has(a)) {
      baked.add(a);
      for (const q of BOX_ART.props ?? []) for (const n of Object.keys(q.recipes)) a.get(n);
      for (const n of Object.keys(BOX_ART.extra ?? {})) a.get(n);
    }
    draw(g, p, t, w);
  },
});

export const BOX_ART: ArtPack = {
  props: [
    resident('npc-pomfret', pomfret, drawPomfret), resident('npc-agnes', agnes, drawAgnes), resident('npc-reel', reel, drawReel), resident('npc-inch', inch, drawInch), resident('npc-tin', tin, drawTin), resident('npc-unwin', unwin, drawUnwin), resident('npc-wick', wick, drawWick, { shadow: 0 }), resident('npc-cat', cat, drawCat, { shadow: 0 }),
    resident('box-lamp', lamp, drawLamp, { shadow: 0, light: [900, 0xffae5c, 2.3] }),
    resident('box-matchbox', matchbox, (g) => { g.part('box/matchbox', -2, 2); g.part('box/seat', -28, -15, -0.03); }, { shadow: 1.2 }),
    resident('box-pencils', pencils, (g, p, t) => {
      g.part('box/potback', 6, 0);
      g.part('box/pencilA', 0, 2, -0.24 + wave(t, 0.8, p.id) * 0.006);
      g.part('box/pencilC', 13, 0, 0.36);
      g.part('box/pencilB', 7, 4, 0.07);
      g.part('box/pot', 6, 0);
    }),
    resident('box-needlecase', glint, (g, _p, t) => {
      const k = since(t, 4.6, 8), i = Math.floor(t / 4.6) % 6;
      if (k > 0 && k < 0.6 && i !== 1) g.part('box/glint', 51.6 + i * 5.2 + k * 3, -39 - i * 0.47 + k * 34, k * 2, Math.sin((k / 0.6) * Math.PI) * 0.9, undefined, { glow: 0.9 });
    }, { shadow: 0 }),
  ],
};

// ------------------------------------------------------------------ the box itself

const LINING: Rgb = 0x537a86;
const WOOD: Rgb = 0x7d5a3e, WOOD_DARK: Rgb = 0x4f3626;

/** A board: smooth cloth with the grain drawn on it in long back stitches. */
const board = (e: Emb, x: number, y: number, w: number, h: number, c: Rgb = WOOD, r = 4, puff = 5): void => {
  e.fabric(S.rect(x, y, w, h, r), { color: c, weave: Weave.Felt, puff, lift: 1, shadow: 0.8, pitch: 2.4, gloss: 0.5 });
  const across = h > w, L = across ? h : w, T = across ? w : h, n = Math.max(2, Math.round(T / 4.2));
  for (let i = 0; i < n; i++) {
    const v = ((i + 0.5) / n - 0.5) * (T - 5) + T / 2, wob = (e.rnd() - 0.5) * 2.4;
    const p = across ? S.curve(S.pts(x + v, y + 5, x + v + wob, y + L * 0.4, x + v - wob * 0.6, y + L * 0.7, x + v, y + L - 5)) : S.curve(S.pts(x + 5, y + v, x + L * 0.4, y + v + wob, x + L * 0.7, y + v - wob * 0.6, x + L - 5, y + v));
    e.back(p, shade(c, i % 3 === 1 ? 0.045 : -0.06 - e.rnd() * 0.03), { w: 0.95, len: 11, shadow: 0.12, gloss: 0.25 });
  }
};

/** A reel of thread standing on end, seen from above. */
const reelTop = (e: Emb, x: number, y: number, r: number, c: Rgb): void => {
  e.satinPath(S.ellipse(x, y, r * 0.86, r * 0.8), r * 0.34, (px, py, q) => shade(c, ((px - x) * 0.5 - (py - y) * 0.5) * 0.006 + (q - 0.5) * 0.05), { w: 1.7, slant: 2.6, closed: true, shadow: 0.7 });
  e.fabric(S.ellipse(x, y, r * 0.72, r * 0.67, 0, 22), { color: 0xc89a64, weave: Weave.Felt, puff: r * 0.3, lift: 0.9, shadow: 0.7, pitch: 2 });
  e.back(S.ellipse(x, y, r * 0.5, r * 0.46), 0x9a6d3e, { w: 0.9, closed: true, shadow: 0.1 });
  e.satin(S.ellipse(x, y, r * 0.2, r * 0.18, 0, 14), 0x2a1a14, 0, { w: 1.4, shadow: 0 });
};

/** One of the four corner compartments: wooden sides and a dark felt well. */
const tray = (e: Emb, x: number, y: number): void => {
  e.fabric(S.rect(x, y, 150, 150, 3), { color: 0x3b3440, weave: Weave.Felt, puff: 26, lift: 0.9, shadow: 0, pitch: 2 });
};
const sides = (e: Emb, x: number, y: number): void => {
  board(e, x - 9, y - 9, 168, 17);
  board(e, x - 9, y + 142, 168, 17);
  board(e, x - 9, y + 4, 17, 142);
  board(e, x + 142, y + 4, 17, 142);
};

/** A diamond with its corners pulled in, the way a cushion is between four buttons. */
const cushion = (x: number, y: number, a: number, b: number, k: number): S.Shape => {
  const v = [x, y - b, x + a, y, x, y + b, x - a, y], out: S.Shape = [];
  for (let i = 0; i < 4; i++) {
    const p = (i + 3) % 4, n = (i + 1) % 4, vx = v[i * 2]!, vy = v[i * 2 + 1]!;
    const ax = mixn(vx, v[p * 2]!, k), ay = mixn(vy, v[p * 2 + 1]!, k), bx = mixn(vx, v[n * 2]!, k), by = mixn(vy, v[n * 2 + 1]!, k);
    for (let j = 0; j <= 7; j++) {
      const t = j / 7, u = 1 - t;
      out.push(u * u * ax + 2 * u * t * vx + t * t * bx, u * u * ay + 2 * u * t * vy + t * t * by);
    }
  }
  return out;
};
const mixn = (a: number, b: number, t: number): number => a + (b - a) * t;

const lining = (e: Emb): void => {
  const W = 150, H = 60;
  e.fabric(S.rect(-690, -316, 1380, 632), { color: shade(LINING, -0.16), weave: Weave.Felt, shadow: 0 });
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
    const x = i * W + (j & 1 ? W / 2 : 0), y = j * H;
    if (Math.abs(x) > 700) continue;
    // Deeper in shade toward the walls.
    const edge = Math.max(0, Math.abs(y) - 150) / 150 + Math.max(0, Math.abs(x) - 500) / 180;
    e.fabric(cushion(x, y, W / 2 + 0.8, H + 0.6, 0.3), { color: shade(LINING, (e.rnd() - 0.5) * 0.014 - edge * 0.045), weave: Weave.Linen, puff: 40, lift: 0.32, pitch: 1.25, gloss: 0.26, shadow: 0 });
  }
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
    const x = i * W + (j & 1 ? W / 2 : 0) + W / 2, y = j * H;
    if (Math.abs(x) > 700) continue;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.39 + (e.rnd() - 0.5) * 0.4, l = 10 + e.rnd() * 9;
      e.line(x + Math.cos(a) * 5, y + Math.sin(a) * 4, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8, shade(LINING, -0.075), { w: 1.3, shadow: 0.12, gloss: 0.1 });
    }
    e.fabric(S.ellipse(x, y, 5.4, 4.7, 0, 16), { color: shade(LINING, 0.02), weave: Weave.Linen, puff: 5, lift: 1.1, pitch: 1, gloss: 0.5, shadow: 0.9 });
  }

  // --- the bed: where the quilt comes down, and the covers are turned back
  const on = (r: (q: Emb) => void, x: number, y: number, rot = 0, k = 1): void => { const q = new Emb((x * 7 + y * 13) & 0xffff); r(q); place(e, q, x, y, rot, k); };
  on(burrow, -4, -226);
  on(pillow, 2, -214, 0.04, 1.06);
  on(covers, 0, -376);
  on(fold, -6, -228, -0.02);

  // --- everybody's own patch of floor
  on(needlebook, 72, -98, -0.09);
  // Pomfret trades from a remnant of deckchair, with the cards of stock laid out in front.
  on((q) => {
    q.fabric(S.rect(-92, -30, 184, 74, 3), { color: 0xe3d6ba, weave: Weave.Linen, print: Print.Stripes, color2: 0x7f93a3, color3: 0xb58a6a, scale: 17, puff: 5, lift: 0.5, shadow: 0.8, fray: 1.6, pitch: 1.4, worn: 0.25 });
    q.run(S.rect(-86, -24, 172, 62, 3), 0xf6ecd4, { w: 1.2, len: 4, gap: 3, closed: true });
    q.fabric(S.rect(-82, 14, 34, 25, 2), { color: 0xf1e6cd, weave: Weave.Felt, puff: 3, lift: 0.7, shadow: 0.9 });
    [0x5f86a8, 0x5f86a8, 0x5f86a8, 0x5f86a8, 0x5f86a8].forEach((c, i) => q.button(-75 + (i % 3) * 10, 21 + Math.floor(i / 3) * 10.6, 3.9, c, 2, 0.4, 0xf3e6cf));
    q.back(S.pts(-56, 30, -52, 30), 0xb58a6a, { w: 0.9 });
    q.fabric(S.rect(50, 15, 31, 23, 2), { color: 0xd9c3a0, weave: Weave.Felt, puff: 3, lift: 0.7, shadow: 0.9 });
    for (let i = 0; i < 6; i++) { const x = 56 + (i % 3) * 9, y = 21.5 + Math.floor(i / 3) * 10; q.stem(S.arc(x, y, 2.6, 2.6, -0.6, 3.8, 8), 0x3f3a44, { w: 1.1, gloss: 1 }); }
  }, -455, -56, 0.02);
  // Reel's mat is crochet. She says it came with the box.
  on((q) => {
    const o = S.ellipse(0, 0, 62, 33, 0, 48);
    S.resample(o, 9.4, true).forEach((p) => q.satinPath(S.ellipse(p.x + p.ty * 2, p.y - p.tx * 2, 5.4, 4.6, 0, 12), 2, 0xf2e8d2, { w: 1.1, closed: true, shadow: 0.5 }));
    q.fabric(o, { color: 0xece0c8, weave: Weave.Lace, puff: 5, lift: 0.4, shadow: 0, pitch: 1.5 });
    for (const k of [0.97, 0.7, 0.42]) q.chain(S.ellipse(0, 0, 62 * k, 33 * k, 0, 40), 0xf6eddb, 5, { w: 1.4, closed: true, shadow: 0.4 });
  }, -203, -114, 0);
  // a few cards of thread she is looking after
  ([[-286, -168, 0xd9a24a, 0.3], [-268, -122, 0x6f9a86, -0.25], [-130, -172, 0x8a7fb5, 0.12]] as const).forEach(([x, y, c, r]) => on((q) => {
    q.fabric(S.pts(-12, -9, -8, -7, 8, -7, 12, -9, 12, 9, 8, 7, -8, 7, -12, 9), { color: 0xeadcc0, weave: Weave.Felt, puff: 2.4, lift: 0.7, shadow: 0.9 });
    q.satin(S.rect(-7.4, -8.4, 14.8, 16.8, 1.5), (_x, _y, u) => shade(c, (u - 0.5) * 0.07), 0.04, { w: 1.6, gloss: 0.9 });
    q.stem(S.curve(S.pts(7, 5, 13, 9, 19, 5, 24, 9)), c, { w: 1.4 });
  }, x, y, r));
  // Inch's records, kept on the lining itself in fives
  for (let i = 0; i < 4; i++) {
    const x = 218 + (i % 2) * 34, y = 196 + Math.floor(i / 2) * 24, m = i === 3 ? 3 : 4;
    for (let k = 0; k < m; k++) e.line(x + k * 5.2 + e.rnd(), y - 6.5, x + k * 5.2 - 1 + e.rnd(), y + 6.5, 0xe6dcc4, { w: 1.7, shadow: 0.35, gloss: 0.3 });
    if (m === 4) e.line(x - 4.5, y + 4, x + 20, y - 4.4, 0xe6dcc4, { w: 1.7, shadow: 0.35, gloss: 0.3 });
  }
  // --- things that have been dropped and not missed
  ([[330, 158, 6.2, 0xb99ac2, 2], [448, 172, 7.4, 0x86b08a, 4], [474, 66, 5.4, 0xe9dcc0, 4], [-392, 44, 5.4, 0x8db7cf, 2], [118, -196, 6, 0xd9a48a, 2], [-34, 250, 5.6, 0xc9b27a, 4]] as const).forEach(([x, y, r, c, h]) => void e.button(x, y, r, c, h, x, 0xf3e6cf, { shadow: 1 }));
  ([[-250, 40, 0.5], [150, -10, 2.6], [350, 255, -0.4], [-470, 240, 1.1], [-60, -170, -0.9]] as const).forEach(([x, y, a]) => on((q) => { pin(x > 0 ? 0xe9dcc4 : 0x7f9fb5, 24, 3.2)(q); }, x, y, a));
  ([[205, 40, 0x9a86b5, 0.2], [-150, 90, 0xd8b06a, 1.9], [-420, 215, 0xc98f86, -0.6], [430, -30, 0x7fa08a, 2.8]] as const).forEach(([x, y, c, a]) => on((q) => {
    q.stem(S.curve(S.pts(-22, 2, -13, -7, -4, 1, -8, 8, -15, 3, -4, -5, 8, 3, 18, -4, 25, 1)), c, { w: 1.5, gloss: 0.6 });
  }, x, y, a));
  // a curl of ribbon, a wedge of tailor's chalk, a safety pin, some of a biscuit
  on((q) => {
    q.satinPath(S.curve(S.pts(-34, 6, -22, -7, -8, -2, 0, 9, 12, 4, 20, -8, 34, -3)), 8.5, (x, _y, r) => shade(0xc9907f, Math.sin(x * 0.2) * 0.07 + (r - 0.5) * 0.03), { w: 1.5, slant: 0.1, gloss: 1, shadow: 0.8 });
  }, 60, 232, 0.1);
  on((q) => { q.fabric(S.blob(S.pts(-14, 8, -10, -8, 0, -11, 10, -8, 14, 8, 0, 11), 5), { color: 0xe9e0cf, weave: Weave.Felt, puff: 5, lift: 0.9, shadow: 1 }); q.back(S.pts(-6, 0, 6, 0), 0xc9bda6, { w: 1.4 }); }, -238, 218, 0.4);
  for (let i = 0; i < 15; i++) e.line(-222 + i * 3.4, 229 + Math.sin(i * 0.5) * 2 - i * 0.7, -219.8 + i * 3.4, 229 + Math.sin(i * 0.5) * 2 - i * 0.7, 0xdcd6c6, { w: 1.6 * (1 - i * 0.04), shadow: 0, gloss: 0 });
  on((q) => {
    q.stem(S.curve(S.pts(20, 3, -14, 4.4, -20, 1, -15, -3, -2, -3, 16, -4)), 0xcfd6de, { w: 1.8, gloss: 1 });
    q.fabric(S.blob(S.pts(14, -6, 22, -6, 25, 0, 22, 5, 15, 5), 5), { color: 0xc9ccd2, weave: Weave.Silk, puff: 4, lift: 1.1, gloss: 1, shadow: 0.9 });
  }, -330, -232, -0.3);
  for (let i = 0; i < 24; i++) { const a = e.rnd() * TAU, r = e.rnd() * e.rnd() * 34; e.knot(352 + Math.cos(a) * r, 66 + Math.sin(a) * r * 0.6, 0.8 + e.rnd() * 1.8, mix(0xe0b878, 0xa87a48, e.rnd()), { shadow: 0.7, gloss: 0 }); }
  // and hairs, naturally
  for (let i = 0; i < 9; i++) { const x = 380 + e.rnd() * 130, y = -40 + e.rnd() * 70, a = e.rnd() * 3; e.back(S.curve(S.pts(x, y, x + Math.cos(a) * 9, y + Math.sin(a) * 7 - 3, x + Math.cos(a) * 19, y + Math.sin(a) * 13)), 0xc8b393, { w: 0.8, len: 4, shadow: 0.2, gloss: 0.2 }); }

  // --- the wooden sides and the corner compartments
  tray(e, -675, -300);
  const cotton = [0xb9a24a, 0x6f7fa8, 0xd8cdb4, 0x7c5a7e, 0x5f8a5a, 0xc98a5a, 0x8a4a52, 0x4f8f8a, 0xe0c08a];
  for (let i = 0; i < 9; i++) reelTop(e, -553 - (i % 3) * 43, -270 + Math.floor(i / 3) * 44, 20, cotton[i]!);
  sides(e, -675, -300);

  tray(e, 525, -300);
  sides(e, 525, -300);

  tray(e, -675, 150);
  // rolled ribbons
  [[-552, 184, 0xb98a9a], [-552, 232, 0xd8c08a], [-552, 278, 0x6f8fa0], [-600, 184, 0x7a8a5a], [-600, 232, 0xc9bfae], [-600, 278, 0x8a6a8a], [-646, 184, 0xd0a070], [-646, 232, 0x5f7f86], [-646, 278, 0xb98a9a]].forEach(([x, y, c]) => {
    const sp: S.Shape = [];
    for (let k = 0; k <= 46; k++) { const a = k * 0.42, r = 3 + k * 0.37; sp.push(x! + Math.cos(a) * r, y! + Math.sin(a) * r * 0.92); }
    e.fabric(S.ellipse(x!, y!, 21, 19.5, 0, 24), { color: shade(c!, -0.16), weave: Weave.Felt, puff: 5, lift: 0.8, shadow: 0.9 });
    e.stem(sp, (_x, _y, r) => shade(c!, (r - 0.5) * 0.06), { w: 2.5, gloss: 0.8, shadow: 0.7 });
  });
  sides(e, -675, 150);

  tray(e, 525, 150);
  const beads = [0x6fa0a8, 0xe0c27a, 0xcf9a8a, 0x8a7fb0, 0xf0e6d0, 0x7fa070, 0x4f6f98];
  for (let i = 0; i < 190; i++) {
    const cell = i % 4, x = 534 + (cell % 2) * 68 + 6 + e.rnd() * 52, y = 160 + Math.floor(cell / 2) * 66 + 6 + e.rnd() * 48;
    e.bead(x, y, 2.6 + e.rnd() * 2, mix(beads[cell + Math.floor(e.rnd() * 2) * 3 - (cell > 2 ? 3 : 0)]!, 0xffffff, e.rnd() * 0.15), { shadow: 0.8 });
  }
  board(e, 596, 158, 9, 136, WOOD, 3, 4);
  board(e, 533, 219, 136, 9, WOOD, 3, 4);
  sides(e, 525, 150);

  // back and front boards outside the lining
  for (let i = 0; i < 9; i++) {
    board(e, -687 + i * 152.7, -318, 153.5, 13, WOOD_DARK, 1, 3);
    board(e, -687 + i * 152.7, 305, 153.5, 13, WOOD_DARK, 1, 3);
  }
  board(e, -693, -150, 15, 300, WOOD_DARK, 1, 3);
  board(e, 678, -150, 15, 300, WOOD_DARK, 1, 3);
};

export const BOX_FLOOR: FloorPalette = {
  ground: [{ color: LINING, weave: Weave.Linen }],
  accent: [{ color: LINING, weave: Weave.Linen }],
  binding: { color: WOOD, weave: Weave.Felt },
  quilting: 0xd9b777, scatterCount: 1, plain: true, scatter: (e) => lining(e),
};
