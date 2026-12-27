// The rest of the garden, and the things that stand about in it. Bobble trim, a hatpin, moleskin, a dandelion; a sunflower, a
// watering can, flowerpots and the washing.
import { type Emb, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, ramp, shade, type Rgb } from '../../core/color.ts';
import { TAU, clamp, clamp01, lerp, pointInPolygon, smoothstep } from '../../core/math.ts';
import type { Enemy, Prop } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Rig } from '../../view/rigs.ts';
import type { ArtPack } from './types.ts';
import { FRAY, eye } from '../fray.ts';
import { FALL, RISE } from '../../content/bosses/scarecrow.ts';

const wob = (t: number, f: number, a: number): number => Math.sin(t * f) * a;
/** Quick out, a little too far, and back. */
const pop = (k: number): number => (k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(k * 9.5));

/** Being whipped through the air, as opposed to being the thing everything else is whipped into. */
const aloft = (e: { yank: number; x: number; y: number; px: number; py: number }): boolean => e.yank !== 0 && Math.abs(e.x - e.px) + Math.abs(e.y - e.py) > 0.4;
/** Anchors brace; they do not spin. */
const brace = (g: Rig, e: { yank: number; x: number; y: number; px: number; py: number }, t: number): void => {
  if (e.yank && !aloft(e)) g.rot = Math.sin(t * 46) * 0.045;
};

/** A soft patch of light (k > 0) or shade (k < 0) laid over the cloth: for things that are the cloth. */
const tone = (g: Rig, x: number, y: number, rx: number, ry: number, rot: number, k: number, blur = 1.9): void => {
  const c = Math.cos(rot), s = Math.sin(rot), sp = g.b.atlas.get('blob'), up = k > 0, al = Math.abs(k) * 0.44;
  // Three deep, so the edge falls away instead of stopping.
  for (const q of [1.12, 0.82, 0.52]) {
    const sx = (rx * q * g.s) / 15, sy = (ry * q * g.s) / 7.4;
    g.b.put(sp, g.x + x * g.s, g.y + y * g.s, c * sx, s * sx, -s * sy, c * sy, up ? { r: 1, g: 0.95, b: 0.88, a: al } : { r: 0.06, g: 0.045, b: 0.1, a: al }, 1, blur);
  }
};
/** Cloth with something underneath it: a padded shape, soft at the rim and half see-through, so that the lamp catches it and the print goes over
 *  the top. Grey where the cloth is grey, and green where somebody has been round with a needle. */
const swell = (g: Rig, w: World, nm: string, x: number, y: number, rot: number, sx: number, sy: number, a: number, soft = 1.7): void => {
  const c = Math.cos(rot) * g.s, s = Math.sin(rot) * g.s, X = g.x + x * g.s, Y = g.y + y * g.s;
  let m = w.cleared ? 1 : 0;
  for (const t of w.tears) if (t.dead) m = Math.max(m, smoothstep(435, 375, Math.hypot(t.x - X, t.y - Y)));
  g.b.put(g.b.atlas.get(nm), X, Y, c * sx, s * sx, -s * sy, c * sy, { a, r: lerp(0.77, 1.12, m), g: lerp(0.72, 1.26, m), b: lerp(0.8, 0.8, m) }, 0, soft);
};
/** A crumb of earth, large or small. */
const crumb = (g: Rig, big: boolean, x: number, y: number, rot: number, a: number): void => g.part('garden-crumbs/a', x, y, rot, big ? 1 : 0.65, undefined, big ? { a } : { a, r: 0.7, g: 0.68, b: 0.7 });
/** One stitch of a given colour. */
const bit = (g: Rig, x: number, y: number, rot: number, len: number, w: number, c: readonly [number, number, number], a: number): void => g.part('fx/bit', x, y, rot, len, w, { r: c[0], g: c[1], b: c[2], a });
const PALE = [0.98, 0.95, 0.88] as const, CHALK = [0.89, 0.96, 1] as const, GOLD = [1, 0.76, 0.34] as const, POND = [0.36, 0.61, 0.57] as const, WEED = [0.62, 0.8, 0.68] as const, DEEP = [0.2, 0.17, 0.25] as const;

// ------------------------------------------------------------------ Bobble

/** A pompom: cut ends of yarn, seen end-on all over and side-on only round the rim. */
const pompom = (e: Emb, R: number, lo: Rgb, mid: Rgb, hi: Rgb): void => {
  const c = ramp([[0, hi], [0.45, mid], [1, lo]]);
  const at = (x: number, y: number): number => clamp01(0.46 + (y * 0.85 + x * 0.4) / (R * 1.75) + (e.rnd() - 0.5) * 0.24);
  e.fabric(S.ellipse(0, 0, R * 0.88, R * 0.86), { color: lo, weave: Weave.Felt, puff: R * 0.6, lift: 0.9, shadow: 0.75 });
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU + (e.rnd() - 0.5) * 0.2, l = R * (0.96 + (e.rnd() - 0.5) * 0.16), b = a + (e.rnd() - 0.5) * 0.3;
    e.line(Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66, Math.cos(b) * l, Math.sin(b) * l, c(at(Math.cos(b) * l, Math.sin(b) * l)), { w: 2.3, gloss: 0.12, shadow: 0.3 });
  }
  for (let i = 44; i >= 0; i--) {
    const a = i * 2.39996, r = R * 0.84 * Math.sqrt((i + 0.5) / 45), x = Math.cos(a) * r, y = Math.sin(a) * r, k = r / R, d = 1.3 + k * 1.7;
    e.line(x - Math.cos(a) * d * 0.5, y - Math.sin(a) * d * 0.5, x + Math.cos(a) * d, y + Math.sin(a) * d, c(at(x, y) - 0.04), { w: 2.3, gloss: 0.12, shadow: 0.42 });
  }
};

interface Chain {
  p: number[];
  t: number;
}
const chains = new WeakMap<Enemy, Chain>();
const N_BALLS = 5;

const bobbleRig = (g: Rig, e: Enemy, t: number): void => {
  const fat = e.n['fat'] ?? 0, a = e.anim, k = e.animT;
  const c = Math.cos(e.face), s = Math.sin(e.face), flip = c < 0 ? -1 : 1;
  g.flip = 1;
  if (a === 'cocoon' || a === 'hatch' || (a === 'spin' && k > 0.35)) {
    g.b.shadow('blob', g.x + 4, g.y + 10, { sx: 1.05, sy: 1.1 }, e.yank ? 0.15 : 0.4, 1.6);
    const shake = a === 'hatch' ? wob(t, 46, 0.2) : wob(t + e.id, 2.1, 0.06), grow = a === 'spin' ? clamp01((k - 0.35) / 0.35) : 1;
    g.part('bobble/cocoon', 0, 8, shake, (0.95 + 0.33 * pop(grow)) * (a === 'hatch' ? 1 + wob(t, 38, 0.05) : 1), 0.7 + 0.55 * pop(grow));
    if (a === 'cocoon' && Math.sin(t * 1.3 + e.id) > -0.2) g.part('bobble/peep', 0, -5, shake, 1.15, Math.min(1, Math.abs(Math.sin(t * 0.9 + e.id)) * 12));
    return;
  }
  // The rest of it follows the head, whatever the head is doing. That includes flying through the air.
  const curl = a === 'spin' ? clamp01(k / 0.35) : 0, size = 0.86 + fat * 0.42, gap = 10.6 * size * (1 - curl * 0.72), whip = aloft(e);
  brace(g, e, t);
  if (whip) g.rot = 0;
  const hx = g.x + (whip ? 0 : c * e.r * 0.72), hy = g.y + (whip ? 0 : s * e.r * 0.6);
  let ch = chains.get(e);
  if (!ch) {
    ch = { p: [], t };
    for (let i = 0; i <= N_BALLS; i++) ch.p.push(hx - c * gap * i, hy - s * gap * i);
    chains.set(e, ch);
  }
  const q = ch.p;
  q[0] = hx;
  q[1] = hy;
  for (let i = 1; i <= N_BALLS; i++) {
    const dx = q[i * 2]! - q[i * 2 - 2]!, dy = q[i * 2 + 1]! - q[i * 2 - 1]!, d = Math.hypot(dx, dy) || 1, m = gap * (i === 1 ? 1.12 : 1);
    q[i * 2] = q[i * 2 - 2]! + (dx / d) * (d > m ? m : lerp(d, m, 0.12));
    q[i * 2 + 1] = q[i * 2 - 1]! + (dy / d) * (d > m ? m : lerp(d, m, 0.12));
  }
  for (let i = 0; i <= N_BALLS; i++) g.b.shadow('blob', q[i * 2]! + 3, q[i * 2 + 1]! + 7 * size, { sx: 0.72 * size, sy: 0.8 * size }, whip ? 0.12 : 0.24, 1.6);
  const ph = e.n['inch'] ?? 0, going = a === 'crawl' || a === 'scurry', chew = a === 'munch' ? Math.max(0, Math.sin(k * 15)) : 0;
  const order: { y: number; f: () => void }[] = [];
  for (let i = N_BALLS; i >= 1; i--) {
    const a1 = t * 15 + i * 1.25, x = lerp(q[i * 2]! - g.x, Math.cos(a1) * 9, curl), y = lerp(q[i * 2 + 1]! - g.y, Math.sin(a1) * 6, curl);
    // An inch: a hump that travels forward.
    const hump = going ? Math.max(0, Math.sin(ph - i * 0.75)) * 7 : a === 'burp' ? 0 : Math.abs(wob(t + e.id + i, 2.4, 0.8));
    const sw = a === 'munch' ? 1 + 0.16 * Math.max(0, Math.sin(k * 15 - i * 1.1)) : a === 'burp' ? 1.14 - 0.14 * Math.exp(-Math.abs(k - 0.35) * 7) : 1;
    const z = size * (1 - Math.abs(i - 2.4) * 0.055) * sw;
    order.push({ y: q[i * 2 + 1]!, f: () => {
      g.part('bobble/foot', x - 4 * size, y + 6 * size, going ? wob(ph + i, 1, 0.3) : 0, size);
      g.part('bobble/foot', x + 4 * size, y + 6.6 * size, going ? -wob(ph + i, 1, 0.3) : 0, size);
      g.part(i % 2 ? 'bobble/ballA' : 'bobble/ballB', x, y - 3 - hump, i * 1.3 + (whip ? t * 5 : 0), z, z);
      // What it has had shows.
      if (fat > 0.06) g.part('bobble/fleck', x, y - 3 - hump, i * 2.1, z, z, { a: clamp01(fat * 1.5) });
    } });
  }
  order.sort((m, n) => m.y - n.y);
  for (const o of order) o.f();
  // Head last: you always want to see its face.
  const up = a === 'sniff' ? 7 * pop(k * 4) : a === 'huh' ? 5 : 0, x = hx - g.x, y = hy - g.y - 6 - up - (going ? Math.max(0, Math.sin(ph)) * 2.5 : 0);
  const tilt = a === 'sniff' ? flip * -0.3 * pop(k * 4) + wob(t, 18, 0.05) : a === 'huh' ? wob(k, 9, 0.22) : a === 'munch' ? wob(k, 7.5, 0.07) : wob(t + e.id, 3, 0.05);
  const open = a === 'munch' ? chew : a === 'burp' ? clamp01(1.6 - Math.abs(k - 0.42) * 5) : a === 'sniff' ? 0.35 : 0, h = 0.94 + fat * 0.16;
  const perk = a === 'sniff' || a === 'scurry' ? 0.42 : a === 'burp' ? -0.5 : 0;
  for (const sd of [-1, 1]) g.part('bobble/feeler', x + sd * 4.4 * h, y - 8 * h, sd * (0.42 - perk * 0.5) + tilt + wob(t * 1.3 + sd, 5, 0.09), h * sd, h);
  g.part('bobble/jaw', x + flip * 1.2, y + 3.4 + open * 5.2, tilt, h * flip, h);
  g.part('bobble/head', x, y - open * 1.6, tilt, h * flip, h);
};

// ------------------------------------------------------------------ Hatpin

const grosgrain = (x: number): Rgb => (Math.floor((x + 40) / 5.2) % 2 ? 0x2b2438 : 0xc9b48c);

const hatpinRig = (g: Rig, e: Enemy, t: number): void => {
  brace(g, e, t);
  const a = e.anim, k = e.animT, c = Math.cos(e.face), side = c < 0 ? -1 : 1;
  g.flip = 1;
  // Where the sting points. Hanging back while it hovers; swung through underneath to take aim.
  const hang = side > 0 ? 1.57 + 0.62 : 1.57 - 0.62;
  let ang = hang + wob(t + e.id, 3.1, 0.1), lift = 24 + wob(t + e.id, 4.2, 3.5), back = 0, st = 1, buzz = 1, sunk = 1;
  const near = (from: number, to: number, u: number): number => {
    let d = to - from;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return from + d * u;
  };
  if (a === 'aim') {
    ang = near(hang, e.face, pop(clamp01(k * 2.1)));
    back = -7 * clamp01(k * 2);
    lift = 22;
    if (k > 0.4) ang += wob(t, 70, 0.025);
  } else if (a === 'dive') {
    ang = e.face;
    st = 1.18;
    lift = 14;
  } else if (a === 'stuck') {
    // In up to the hilt. Leans back on it, both feet against the cloth, and heaves.
    const tug = Math.max(0, Math.sin(k * 10.5 - 0.6)) ** 1.6;
    ang = near(e.face, 1.57, e.n['in'] ? 0.12 : 0.5) + wob(k, 23, 0.05) * (0.4 + tug);
    back = -6.5 * tug;
    st = 1 + 0.13 * tug;
    sunk = 0.46 + tug * 0.16;
    lift = 17;
  } else if (a === 'free') {
    ang = near(1.57, hang, clamp01(k * 4));
    lift = 21 + 16 * Math.sin(clamp01(k * 4.2) * Math.PI);
  } else if (a === 'fizz') {
    ang = e.face + wob(t, 60, 0.35);
    lift = 18;
  } else if (a === 'bolt') {
    ang = e.face;
    st = 1.25;
    lift = 12;
  } else if (a === 'dangle') {
    ang = 1.57 + wob(t + e.id, 6, 0.4) * Math.exp(-k * 0.9) + 0.2;
    lift = 16;
    buzz = 0.25;
  }
  const ux = Math.cos(ang), uy = Math.sin(ang), at = (d: number, n = 0): [number, number] => [ux * (d + back) - uy * n, uy * (d + back) + ux * n - lift];
  const flap = Math.abs(Math.sin(t * 34 * buzz + e.id)), spread = a === 'dive' || a === 'bolt' ? 0.45 : 0.75;
  const [bx, by] = at(-3);
  // wings, always up the page a bit, so it reads as a thing in the air
  for (const sd of [-1, 1]) g.part('hatpin/wing', bx, by - 2, ang + Math.PI + sd * (spread + flap * 0.55), 1, sd * (0.55 + 0.45 * flap), { a: 0.86 });
  const limp = a === 'dive' || a === 'bolt' ? 1 : 0;
  for (let i = 0; i < 3; i++) {
    const [lx, ly] = at(1 + i * 2.6, 0);
    g.part('hatpin/leg', lx, ly + 2, limp ? ang + 1.9 + i * 0.12 : side * (0.5 - i * 0.42) + wob(t + e.id + i, a === 'stuck' ? 26 : 4, a === 'stuck' ? 0.35 : 0.1), side, a === 'stuck' ? 1.15 : 0.9);
  }
  const [px, py] = at(22 * st);
  g.part('hatpin/pin', px, py, ang, st * sunk, 1);
  if (sunk < 1 && !e.n['in']) {
    const ex = px + ux * 30 * st * sunk, ey = py + uy * 30 * st * sunk;
    tone(g, ex + 2, ey + 2, 11, 6, 0, -0.5);
    for (let i = 0; i < 9; i++) {
      const b = (i / 9) * TAU + 0.3, r = 9 + (i % 2) * 3 - back * 0.3;
      bit(g, ex + Math.cos(b) * r, ey + Math.sin(b) * r * 0.7, Math.atan2(Math.sin(b) * 0.7, Math.cos(b)), 0.6, 0.55, i % 2 ? PALE : DEEP, 0.55);
    }
  }
  const [ax, ay] = at(0);
  g.part('hatpin/tail', ax, ay, ang, st, 2 - st);
  const [fx, fy] = at(-4);
  g.part('hatpin/ruff', fx, fy, ang, 1, 1);
  const [hx, hy] = at(-13 - (st - 1) * 14);
  g.part('hatpin/head', hx, hy - 1, side * (a === 'aim' ? -0.16 : 0.05) + wob(t + e.id, 5, 0.05), side, 1);
};

// ------------------------------------------------------------------ Moleskin

const moleRig = (g: Rig, e: Enemy, t: number): void => {
  const a = e.anim, k = e.animT, side = Math.cos(e.face) < 0 ? -1 : 1, out = aloft(e);
  g.flip = side;
  brace(g, e, t);
  if (out || e.n['out'] || e.emerge > 0) {
    // The whole mole. More of him than you would think, and he would rather you had not seen it.
    const dig = a === 'dig' && !out, thrown = out || e.emerge > 0, sat = thrown ? 0 : 1, y0 = sat * 3 - (dig ? Math.abs(wob(k, 26, 3)) : 0), sink = dig ? smoothstep(0.3, 0.72, k) : 0, up2 = 1 - sink * 0.8;
    for (const sd of [-1, 1]) g.part('mole/foot', sd * (11 + sat * 3), 14 + y0, sd * (0.4 - sat * 0.5) + (thrown ? wob(t, 30, 0.35) : 0), sd * 1, 1);
    g.part('mole/body', 0, 12 + y0, thrown ? wob(t, 17, 0.08) : wob(t + e.id, 2.3, 0.03), 1.04, up2);
    g.part('mole/head', dig ? 5 : 0, 12 + y0 - 26 * up2 + (dig ? 4 : 0), dig ? 0.5 + wob(k, 26, 0.1) : wob(t, thrown ? 22 : 3, 0.08), 1, 0.35 + 0.65 * up2);
    for (const sd of [-1, 1]) g.part('mole/paw', sd * (dig ? 9 : 15), (dig ? 9 : -1) + y0, dig ? sd * 0.4 + wob(k, 34, 0.9) * sd : sd * -1.4 + (thrown ? wob(t + sd, 26, 0.5) : wob(t + sd, 2.6, 0.06)), sd, 1);
    return;
  }
  let up = 1, tilt = wob(t + e.id, 2.2, 0.05), paw = 0, look = 0;
  if (a === 'up') {
    up = pop(clamp01(k * 3.2));
    // Peers. Finds it was a flower.
    look = Math.sin(clamp01((k - 0.45) * 1.4) * Math.PI) * 5;
  } else if (a === 'duck') {
    // Holds its hat, so to speak, and goes.
    up = 1 + 0.12 * Math.sin(clamp01(k * 8) * Math.PI) - smoothstep(0.12, 0.33, k);
  } else if (a === 'dazed') {
    up = pop(clamp01(k * 4)) * 0.94;
    tilt = wob(k, 5.5, 0.26) * Math.exp(-k * 0.5);
    paw = 1;
  }
  // Goes down by going short: nothing of him may show below the heap.
  up = Math.max(0.02, up);
  const floor = 9, at = (h: number): number => floor - h * up;
  g.part('mole/heapB', 0, 3, 0, 1, 1);
  g.part('mole/body', 0, floor, tilt * 0.35, 1 + (1 - up) * 0.08, up);
  g.part('mole/head', tilt * 16 + look, at(28) + look * 0.5, tilt + look * 0.03, 1, 0.25 + 0.75 * up);
  const rim = 5 + (1 - up) * 7;
  if (paw) {
    // One hand on the bump.
    g.part('mole/paw', -8 + tilt * 20, at(41), 0.5 + tilt + wob(t, 9, 0.12), -1, 1);
    g.part('mole/paw', 17, rim, 0.25, 1, 1);
  } else for (const sd of [-1, 1]) g.part('mole/paw', sd * 17, rim, sd * 0.25 + wob(t + sd + e.id, 3, 0.05), sd, 1);
  g.part('mole/heapF', 0, 12, 0, 1, 1);
};

// ------------------------------------------------------------------ Dandelion

const dandelionRig = (g: Rig, e: Enemy, t: number, w: World): void => {
  const n = e.n, grow = n['grow'] ?? 0, a = e.anim, k = e.animT, planted = n['planted'] && !aloft(e);
  brace(g, e, t);
  g.flip = 1;
  const tick = n['tock'] !== undefined ? Math.exp(-Math.max(0, (n['clock'] ?? 0) - n['tock']) * 9) : 0, beat = Math.floor((n['clock'] ?? 0) * 2) % 2 ? 1 : -1;
  const sneeze = a === 'sneeze' ? clamp01(k * 2.2) : 0;
  const sway = a === 'walk' ? wob(t + e.id, 11, 0.16) : wob(t + e.id * 1.7, 1.5, 0.07) + (w.n['windX'] ?? 0) * (w.n['gust'] ?? 0) * 0.26 + tick * beat * 0.24 + (a === 'sneeze' ? -0.62 * sneeze + wob(t, 50, 0.035) : 0);
  const bald = a === 'bald', H = 33 * (a === 'walk' ? 0.72 : 0.72 + 0.28 * Math.max(grow, bald ? 1 : 0)), top = 13;
  if (!planted) for (const sd of [-1, 0, 1]) g.part('dandelion/root', sd * 3.4, top - 4, sd * 0.45 + (a === 'walk' ? wob(t + e.id + sd * 2, 11, 0.7) : wob(t + sd, 20, 0.3)));
  else {
    g.part('dandelion/leaf', -2, top - 1, -0.2 + wob(t + e.id, 1.3, 0.04), -1, 1);
    g.part('dandelion/leaf', 2, top - 1, 0.2 + wob(t + e.id + 1, 1.3, 0.04), 1, 1);
  }
  g.part('dandelion/stalk', 0, top, sway, 1, H / 34);
  const hx = Math.sin(sway) * H, hy = top - Math.cos(sway) * H;
  if (a === 'walk') {
    g.part('dandelion/bud', hx, hy, sway * 1.4);
    return;
  }
  const c = Math.cos(e.face), look = clamp(c * 2, -1, 1);
  if (!bald) {
    const z = 0.3 + 0.7 * pop(clamp01(grow)) + sneeze * 0.24 + tick * 0.07;
    tone(g, hx + 1.5, hy + 2, 21 * z, 21 * z, 0, -0.3);
    g.part('dandelion/puff', hx, hy, sway * 0.6, z, z);
  }
  const duck = bald ? wob(t, 24, 0.05) * Math.exp(-k * 1.5) : 0;
  g.part('dandelion/knob', hx + look * 1.2, hy, sway + duck, 1, bald ? 1 : 0.9);
  if (bald) {
    // Both leaves up over its head, and it is not enough.
    for (const sd of [-1, 1]) g.part('dandelion/hand', sd * 1.6, top - 9, sd * (1.5 * (1 - pop(clamp01(k * 2.6))) + wob(t + sd, 3, 0.04)), sd * 0.98, 1.02);
  }
};

// ------------------------------------------------------------------

const STRAW: Record<string, (e: Emb) => void> = {
  'loosestraw/ball': (e) => {
    e.fabric(S.ellipse(0, 0, 9.4, 9), { color: 0x5b4d3b, weave: Weave.Burlap, puff: 7, lift: 0.9, shadow: 0.75 });
    // Bent round and round, with the ends sticking out.
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996, r = 3 + 9.6 * Math.sqrt((i + 0.5) / 46), b = a + 0.7 + e.rnd() * 0.5, q = r * (0.92 + e.rnd() * 0.22);
      e.line(Math.cos(a) * r, Math.sin(a) * r, Math.cos(b) * q, Math.sin(b) * q, mix(0xdac79a, 0x8d7a55, clamp01(0.3 + (Math.sin(a) * r) / 26 + e.rnd() * 0.35)), { w: 1.7, gloss: 0.35, shadow: 0.45 });
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.2, c = a + 0.5;
      e.line(Math.cos(a) * 11, Math.sin(a) * 11, Math.cos(a) * 11 + Math.cos(c) * 6, Math.sin(a) * 11 + Math.sin(c) * 6, mix(0xe2d1a6, 0xa4926a, e.rnd()), { w: 1.4, gloss: 0.4 });
    }
  },
  'loosestraw/eyes': (e) => {
    eye(e, -4, 0.2, 2);
    eye(e, 4.4, 0, 2.4);
  },
};

const clay = 0xb27a57 as Rgb;
const WOOD = ramp([[0, 0xc19a68], [0.5, 0x9b7347], [1, 0x6e4d2f]]);
const leafGreen = (x: number, y: number, r: number): Rgb => shade(mix(0x7f9f5c, 0x54703f, clamp01(0.4 + (x * 0.4 + y * 0.8) / 30)), (r - 0.5) * 0.06);

const potShape = (e: Emb): void => {
  e.fabric(S.blob(S.pts(-11.5, -4, 11.5, -4, 8.6, 13, 0, 15.4, -8.6, 13), 5), { color: clay, weave: Weave.Felt, puff: 9, lift: 1, shadow: 0.8 });
  e.fabric(S.blob(S.pts(-14, -9, 0, -11.4, 14, -9, 14, -3.4, 0, -0.6, -14, -3.4), 5), { color: shade(clay, 0.05), weave: Weave.Felt, puff: 4, lift: 1.05, shadow: 0.7 });
  e.satin(S.ellipse(0, -8.4, 10.8, 3.2), (_x, _y, r) => mix(0x4d392e, 0x6b4f3c, r), 0.1, { w: 1.7, gloss: 0.1 });
  e.run(S.curve(S.pts(-9.6, 4.4, 0, 6.6, 9.6, 4.4)), 0xe8cba8, { w: 1.3, len: 2.8, gap: 2 });
};
/** What grows in the pots. Roots and all, because the pot will not be there for long. */
const potPlant = (kind: number) => (e: Emb): void => {
  const petals = [[0x8f7fc4, 0xc9bfe8], [0xf3ead0, 0xffffff], [0x6f93c4, 0xb9d0ea]][kind]!, mid = [0xf0c55a, 0xe2a63c, 0xf4e3a0][kind]!;
  const heads = [[-8.5, -13, 6.4], [1, -20, 7.4], [9.4, -12.6, 6.2], [0.6, -9.6, 5.4]] as const;
  for (const [x, y] of heads) e.stem(S.curve(S.pts(0, 1, x * 0.3, y * 0.4, x, y)), 0x5f7f45, { w: 1.6 });
  for (const [x, y, a] of [[-3, -2, -2.7], [3, -2, -0.45], [-1, -6, -2.2], [2, -7, -0.9]] as const) e.satin(S.leaf(x, y, 12, 6, a), leafGreen, a + 0.6, { w: 1.4 });
  for (const [x, y, r] of heads) e.flower(x, y, r, (px, py) => mix(petals[0]!, petals[1]!, clamp01(Math.hypot(px - x, py - y) / r)), mid, kind === 1 ? 7 : 5, { w: 1.4, gloss: 0.5 });
};

const hung: [string, number][] = [['linepost/vest', 23], ['linepost/sock', 12], ['linepost/hanky', 20], ['linepost/bonnet', 17], ['linepost/sock2', 12], ['linepost/romper', 24], ['linepost/square', 26]];

/** The near post draws the whole line, washing, pegs and all, so that whatever is caught hangs behind it. */
const washing = (g: Rig, p: Prop, t: number, w: World): void => {
  const n = p.n, wx = w.n['windX'] ?? 0.6, gust = w.n['gust'] ?? 0, shiver = Math.sin(p.wobble * 22) * p.wobble;
  const span = (n['x2'] ?? 0) - p.x, slots = n['slots'] ?? 0, gap = n['gap'] ?? 58, seed = n['seed'] ?? 0, TOP = 46;
  const at = (x: number): number => {
    const u = clamp01(x / span);
    let y = -TOP + 26 * u * (1 - u) + Math.sin(t * 1.4 + u * 7) * 0.8 + shiver * 3 * Math.sin(u * Math.PI * 3);
    for (let i = 0; i < slots; i++) if (n[`on${i}`]) y += 5 * Math.exp(-(((x - (span / 2 + (i - (slots - 1) / 2) * gap)) / 34) ** 2));
    return y;
  };
  const m = Math.ceil(span / 14);
  for (let i = 0; i < m; i++) {
    const a = (i / m) * span, b = ((i + 1) / m) * span, ya = at(a), yb = at(b);
    g.part('linepost/rope', a, ya, Math.atan2(yb - ya, b - a), Math.hypot(b - a, yb - ya) / 14, 1);
  }
  for (let i = 0; i <= slots; i++) {
    // Washing goes in the gaps between the pegs that catch.
    const x = span / 2 + (i - slots / 2) * gap, it = hung[(seed + i * 3) % hung.length]!;
    if (x < 26 || x > span - 26 || (seed + i) % 5 === 0) continue;
    const y = at(x), sw = Math.sin(t * 1.7 + i * 1.9) * 0.07 - wx * (0.12 + 0.85 * gust) + Math.sin(t * 13 + i) * 0.07 * gust + shiver * 0.3 * (i % 2 ? 1 : -1);
    tone(g, x + 9, 1, it[1] * 0.7, 6, 0, -0.3);
    g.part(it[0], x, y, sw);
    for (const s of it[1] > 15 ? [-1, 1] : [0]) g.part('linepost/peg', x + s * (it[1] / 2 - 3), at(x + s * (it[1] / 2 - 3)) - 1, sw * 0.5 + s * 0.05);
  }
  for (let i = 0; i < slots; i++) if (n[`on${i}`]) {
    const x = span / 2 + (i - (slots - 1) / 2) * gap, since = clamp01((w.t - (n[`hit${i}`] ?? 0)) * 5);
    for (const s of [-1, 1]) g.part('linepost/peg', x + s * 5, at(x) - 1 - (1 - pop(since)) * 9, s * 0.14 + wob(t + i, 17, 0.1));
  }
};

const roll = (p: Prop): number => Math.sin(p.wobble * 16) * p.wobble * 0.16;

export const GARDEN_MORE_ART: ArtPack = {
  creatures: [
    {
      id: 'bobble', colors: [0xd9d0c0, 0x8a6a90, 0xa89bb5, 0x6f5a78],
      recipes: {
        'bobble/ballA': (e) => pompom(e, 10.5, 0x4f4164, 0x816b93, 0xb7a4c4),
        'bobble/ballB': (e) => pompom(e, 10.5, 0x968f94, 0xd8d0c4, 0xf6f0e4),
        'bobble/fleck': (e) => {
          for (let i = 0; i < 9; i++) {
            const a = i * 2.4 + 0.4, r = 2 + (i % 4) * 2.2;
            e.line(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a + 0.3) * (r + 3.4), Math.sin(a + 0.3) * (r + 3.4), i % 3 ? 0x99565a : 0x7d424c, { w: 1.7, gloss: 0.3, shadow: 0.3 });
          }
        },
        'bobble/foot': (e) => void e.fabric(S.ellipse(0, 1.6, 2.7, 3.1), { color: 0x3a3148, weave: Weave.Felt, puff: 2, lift: 1, shadow: 0.5 }),
        'bobble/head': (e) => {
          const h = S.blob(S.pts(-11.5, 1, -10, -8, 0, -12, 10, -8, 11.8, 1, 8, 6.4, 0, 7.6, -8, 6.4), 6);
          e.fabric(h, { color: 0x5f5468, weave: Weave.Felt, puff: 8.5, lift: 1, shadow: 0.75 });
          e.satin(S.blob(S.pts(-7, -9, 0, -11.4, 7, -9, 3, -5.6, -3, -5.6), 5), (_x, _y, r) => mix(0x857a8e, 0x73677d, r), 1.5, { w: 1.5, gloss: 0.3 });
          eye(e, -3.6, -0.6, 2.7);
          eye(e, 5.2, -0.8, 3);
          e.back(S.curve(S.pts(-7.6, 6.2, 0, 7.8, 8.4, 6.2)), 0x2b2438, { w: 1.2, len: 2 });
        },
        'bobble/jaw': (e) => {
          e.satin(S.blob(S.pts(-7, -4, 7, -4, 6, 3, 0, 5.4, -6, 3), 5), 0x17111f, 0, { w: 1.5, gloss: 0.1 });
          e.fabric(S.blob(S.pts(-7.4, 0.8, 0, 2.8, 7.4, 0.8, 6, 5.4, 0, 7.4, -6, 5.4), 5), { color: 0x74677d, weave: Weave.Felt, puff: 3.4, lift: 1, shadow: 0.5 });
        },
        'bobble/feeler': (e) => {
          e.stem(S.curve(S.pts(0, 0, 1.4, -6, 5, -11)), 0x2b2438, { w: 1.4 });
          e.knot(5.4, -12, 2.4, 0xd9d0c0);
        },
        'bobble/peep': (e) => {
          e.satin(S.blob(S.pts(-7.4, 0, -4, -3.4, 4, -3.4, 7.4, 0, 4, 3, -4, 3), 5), 0x17111f, 0, { w: 1.4, shadow: 0.3 });
          e.bead(-3, -0.2, 1.9, FRAY.eye, { shadow: 0 });
          e.bead(3, -0.2, 1.9, FRAY.eye, { shadow: 0 });
        },
        'bobble/cocoon': (e) => {
          const sh = S.blob(S.pts(-13, -2, -10, -19, 0, -27, 10, -19, 13, -2, 8, 8, 0, 11, -8, 8), 6);
          e.fabric(sh, { color: 0x8d8494, weave: Weave.Felt, puff: 12, lift: 0.9, shadow: 0.8 });
          // wound round and round, first one way and then the other
          const band = (y0: number, sl: number, c: Rgb): void => {
            const w = 13.4 * Math.sqrt(Math.max(0.05, 1 - ((y0 + 8) / 20) ** 2));
            e.stem(S.curve(S.pts(-w, y0 + sl, 0, y0 + 3.4, w, y0 - sl)), c, { w: 2.2, gloss: 0.6 });
          };
          for (let i = 0; i < 13; i++) band(-23 + i * 2.6, i % 2 ? 2.4 : -2.4, [0xd9d0c0, 0xb3aab6, 0x99565a, 0xcfc6bd, 0x7f7086][i % 5]!);
          e.stem(S.curve(S.pts(-4, -24, 3, -31, -1, -35)), 0xd9d0c0, { w: 1.6 });
        },
      },
      rig: bobbleRig,
      shadow: 0,
    },
    {
      id: 'hatpin', colors: [0xc9b48c, 0x2b2438, 0xe9e2d2, 0xaab4c4],
      recipes: {
        'hatpin/tail': (e) => {
          e.satinPath(S.pts(-1, 0, 25, 0), (u) => 19 * Math.sin(Math.PI * clamp(0.2 + u * 0.8, 0, 1)) ** 0.8 * (1 - u * 0.12) + 1.6, (x, y, r) => shade(grosgrain(x), (r - 0.5) * 0.05 - (y + 6) * 0.004), { w: 1.75, slant: 0, spacing: 1.35, gloss: 0.55 });
          e.stem(S.curve(S.pts(1, -6.4, 9, -8.8, 18, -5.6)), 0xeadfc4, { w: 1.1, gloss: 0.6 });
        },
        'hatpin/pin': (e) => {
          e.fabric(S.pts(-1, -2, 5, -1.7, 29, -0.35, 31, 0, 29, 0.35, 5, 1.7, -1, 2), { color: 0xd5dde8, weave: Weave.Silk, puff: 1.5, lift: 1.3, gloss: 1, shadow: 0.7, pitch: 0.6 });
          e.satinPath(S.pts(-1.6, 0, 2.6, 0), 5.4, 0x8a7a52, { w: 1.3, gloss: 0.9 });
        },
        'hatpin/ruff': (e) => {
          e.fabric(S.ellipse(0, 0, 7, 7.4), { color: 0x4a4258, weave: Weave.Felt, puff: 6, lift: 1, shadow: 0.6 });
          for (let i = 0; i < 74; i++) {
            const a = i * 2.39996, r = 6.6 * Math.sqrt((i + 0.5) / 74), x = Math.cos(a) * r, y = Math.sin(a) * r;
            e.line(x, y, x + Math.cos(a) * 3.2 - 1.4, y + Math.sin(a) * 3.2, mix(0xe5dcc9, 0x857b90, clamp01(0.42 + (y + x * 0.4) / 13 + (e.rnd() - 0.5) * 0.5)), { w: 1.3, gloss: 0.1, shadow: 0.35 });
          }
        },
        'hatpin/leg': (e) => {
          e.back(S.curve(S.pts(0, 0, 3.4, 4, 1.6, 9, 3.4, 13)), 0x2b2438, { w: 1.3, len: 2.4 });
        },
        'hatpin/head': (e) => {
          for (const sd of [-1, 1]) {
            e.stem(S.curve(S.pts(sd * 2.4 + 1, -6, sd * 4 + 3, -12, sd * 7 + 5, -14.5)), 0x2b2438, { w: 1.2 });
            e.knot(sd * 7 + 5.6, -14.8, 1.6, 0x2b2438);
          }
          // The pearl.
          e.bead(0, 0, 8.6, 0xd8d2d6, { shadow: 0.8 });
          for (const [x, r] of [[-2.6, 2.3], [4.2, 2.6]] as const) {
            e.satin(S.ellipse(x, 0.6, r * 1.3, r * 1.5, 0.1), 0x17111f, 0.3, { w: 1.2, shadow: 0.2 });
            e.bead(x + 0.4, 0.8, r * 0.82, FRAY.eye, { shadow: 0 });
          }
          // Not in a good mood.
          e.line(-6, -3.2, -0.6, -1.4, 0x2b2438, { w: 1.7 });
          e.line(8.2, -3.4, 2.6, -1.4, 0x2b2438, { w: 1.7 });
        },
        'hatpin/wing': (e) => {
          const sh = S.blob(S.pts(0, 0, 8, -6.5, 20, -8, 28, -3, 25, 3.4, 12, 4), 6);
          e.fabric(sh, { color: 0xd9dbe8, weave: Weave.Lace, puff: 3, lift: 0.6, pitch: 0.62, shadow: 0.25, gloss: 0.6 });
          e.back(sh, 0xbfc3d6, { w: 1.2, len: 2.6, closed: true, shadow: 0.3 });
          e.back(S.curve(S.pts(0, 0, 13, -2, 25, -2.4)), 0x9aa0b8, { w: 1, len: 2.4 });
          e.back(S.curve(S.pts(5, -1.2, 13, -4.6, 19, -7)), 0x9aa0b8, { w: 0.9, len: 2.2 });
        },
      },
      rig: hatpinRig,
    },
    {
      id: 'moleskin', colors: [0x5e5353, 0x7a6d6a, 0xa38490, 0x6b523f],
      recipes: {
        'mole/body': (e) => {
          const b = S.blob(S.pts(-17, 4, -16, -14, -9, -25, 0, -28, 9, -25, 16, -14, 17, 4, 0, 9), 6);
          e.fabric(b, { color: 0x5e5353, weave: Weave.Velvet, puff: 14, lift: 1, shadow: 0.8 });
          e.paint(S.blob(S.pts(-8, 3, -8, -10, 0, -15, 8, -10, 8, 3, 0, 6), 5), (_x, _y, r) => mix(0x9b8d86, 0x7a6d6a, r), (x) => 1.57 + x * 0.05, { w: 1.6, len: 4.6, gloss: 0.15 });
          e.fabric(S.pts(-13, -8, -6.5, -9.4, -5.6, -2.4, -12, -1), { color: 0x7f8f7c, weave: Weave.Corduroy, puff: 2, pitch: 0.8 });
          e.blanket(S.pts(-13, -8, -6.5, -9.4, -5.6, -2.4, -12, -1), 0xd9d0c0, { w: 1.1, depth: 2.4, spacing: 2.7 });
        },
        'mole/head': (e) => {
          const h = S.blob(S.pts(-14, 2, -12, -9, -2, -14, 9, -12, 18, -7, 21, -2, 14, 4, 2, 9, -9, 8), 6);
          e.fabric(h, { color: 0x6b5f5e, weave: Weave.Velvet, puff: 11, lift: 1, shadow: 0.8 });
          for (let i = 0; i < 3; i++) for (const s of [-1, 1]) e.line(15, -1 + i, 15 + 9 - i, -1 + i * 2 + s * (2 + i * 2.4), 0xcfc6d6, { w: 0.7, gloss: 0.6, shadow: 0.2 });
          // nose
          e.fabric(S.ellipse(21.5, -4.6, 4.8, 4.2, 0.2), { color: 0xa38490, weave: Weave.Felt, puff: 4, lift: 1.1, shadow: 0.6 });
          e.bead(20.4, -6, 1.1, 0xf0e2ea, { shadow: 0 });
          // spectacles, one arm mended
          for (const [x, r] of [[2.2, 4.5], [11.4, 4]] as const) {
            e.satin(S.ellipse(x, -4, r, r), 0x17111f, 0.3, { w: 1.4, shadow: 0.3 });
            e.bead(x, -4, r * 0.66, FRAY.eye, { shadow: 0 });
            e.satinPath(S.ellipse(x, -4, r + 0.7, r + 0.7), 1.7, 0xb09a68, { w: 1.1, closed: true, gloss: 1 });
          }
          e.line(6.6, -5, 7.6, -5, 0xb09a68, { w: 1.4, gloss: 1 });
          e.line(-2.8, -4.6, -10, -6, 0xb09a68, { w: 1.3, gloss: 1 });
          e.satinPath(S.pts(-7, -6.4, -5.2, -4.8), 2.6, 0xd9d0c0, { w: 1 });
          e.back(S.curve(S.pts(8, 4.4, 13, 3.6, 17, 1)), 0x2b2438, { w: 1.2, len: 2 });
        },
        'mole/paw': (e) => {
          // Pivot at the wrist, hand spreads up and out.
          e.fabric(S.blob(S.pts(-5, 3, -6.5, -4, -2, -9, 5, -8.4, 7.4, -2, 5, 4), 5), { color: 0x9c808b, weave: Weave.Felt, puff: 4.6, lift: 1, shadow: 0.7 });
          for (const [x, y, a] of [[-4.6, -7.4, -2.1], [-0.6, -9.6, -1.72], [3.8, -9, -1.3], [7, -5.6, -0.8]] as const) e.satin(S.leaf(x - Math.cos(a) * 2, y - Math.sin(a) * 2, 7.4, 3, a, 0.3), 0xe5dcc9, a, { w: 1.1, gloss: 0.8 });
        },
        'mole/foot': (e) => void e.fabric(S.blob(S.pts(-4, -3, 4, -3, 6, 3, 0, 6, -5, 3)), { color: 0x9c808b, weave: Weave.Felt, puff: 4, lift: 1 }),
        'mole/heapB': (e) => heap(e, 0),
        'mole/heapF': (e) => heap(e, 1),
      },
      rig: moleRig,
      shadow: 0.7,
    },
    {
      id: 'dandelion', colors: [0xf0ead8, 0x8a9a78, 0xcfc6d6, 0x6f8066],
      recipes: {
        'dandelion/stalk': (e) => {
          e.satinPath(S.curve(S.pts(0, 0, 1.2, -12, -0.8, -24, 0, -34)), (u) => 5.2 - u * 1.4, (x, y, r) => shade(mix(0x8b9a7c, 0x63725d, clamp01(0.5 + x * 0.16 - y * 0.004)), (r - 0.5) * 0.05), { w: 1.6, slant: 0.5 });
        },
        'dandelion/leaf': (e) => dentate(e, 0x7f8c74, 0x5c6857),
        'dandelion/hand': (e) => {
          // Reaches up from the foot of the stalk and folds over the top.
          const p = S.curve(S.pts(0, 0, 9, -8, 11.5, -19, 6, -29, -5, -33));
          e.satinPath(p, (u) => 7.4 * Math.sin(Math.PI * clamp(0.1 + u * 0.84, 0, 1)) + 1, (_x, y, r) => shade(mix(0x8f9d80, 0x63725d, clamp01(-y / 36)), (r - 0.5) * 0.06), { w: 1.6, slant: 0.6 });
          e.back(p, 0xb9c4a2, { w: 1 });
        },
        'dandelion/root': (e) => void e.satinPath(S.curve(S.pts(0, 0, 0.8, 5, -0.6, 10)), (u) => 3.4 * (1 - u * 0.6), 0xb09a80, { w: 1.3 }),
        'dandelion/bud': (e) => {
          e.fabric(S.blob(S.pts(-6, 2, -6.5, -6, 0, -12, 6.5, -6, 6, 2, 0, 5), 5), { color: 0x7f9170, weave: Weave.Felt, puff: 6, lift: 1, shadow: 0.7 });
          for (const x of [-3.4, 0, 3.4]) e.satin(S.leaf(x, 2, 12, 4.4, -1.57 + x * 0.05), shade(0x6a7c60, x * 0.012), 1.57, { w: 1.4 });
          for (let i = 0; i < 9; i++) e.line(-4 + i, -10, -5 + i * 1.25, -14 - (i % 2) * 2, 0xe9e2d2, { w: 1.3 });
          eye(e, -2.8, -2.4, 1.7);
          eye(e, 2.8, -2.4, 1.7);
        },
        'dandelion/knob': (e) => {
          e.fabric(S.ellipse(0, 0, 7.6, 7.2), { color: 0xcdbf9f, weave: Weave.Felt, puff: 6.4, lift: 1.05, shadow: 0.7 });
          for (let i = 0; i < 12; i++) {
            const a = i * 2.4, r = 6.2 * Math.sqrt((i + 0.6) / 12);
            if (Math.sin(a) * r < -0.4) e.knot(Math.cos(a) * r, Math.sin(a) * r, 0.75, 0x8d7c62, { shadow: 0 });
          }
          eye(e, -2.7, 0.7, 1.7);
          eye(e, 2.7, 0.7, 1.7);
          e.back(S.curve(S.pts(-1.6, 4.6, 0, 4, 1.6, 4.6)), 0x4a3f38, { w: 0.9, len: 1.4 });
        },
        'dandelion/puff': (e) => {
          // Mostly air. Each seed is a spoke with a star on the end, and you can see through the lot of them.
          const spoke = (a: number, r0: number, r1: number, k: number): void => {
            const x = Math.cos(a) * r1, y = Math.sin(a) * r1, lit = clamp01(0.4 + (y * 0.85 + x * 0.4) / 42 + k);
            e.line(Math.cos(a) * r0, Math.sin(a) * r0, x, y, mix(0xd3cddf, 0x766e8a, lit), { w: 0.85, shadow: 0.3, gloss: 0.3 });
            const c = mix(0xffffff, 0xb4aec6, lit), s = 3 + e.rnd() * 0.7, b = a + e.rnd() * 0.5;
            for (let j = 0; j < 4; j++) {
              const q = b + (j * Math.PI) / 4, l = j % 2 ? s * 0.72 : s;
              e.line(x - Math.cos(q) * l, y - Math.sin(q) * l, x + Math.cos(q) * l, y + Math.sin(q) * l, c, { w: 0.9, shadow: 0.5, gloss: 0.3 });
            }
          };
          for (let i = 0; i < 12; i++) spoke((i / 12) * TAU + 0.2, 5, 11.4, 0.1);
          for (let i = 0; i < 21; i++) spoke((i / 21) * TAU + (e.rnd() - 0.5) * 0.1, 6, 17.6 + (i % 2) * 1.7, 0);
        },
      },
      rig: dandelionRig,
      shadow: 0.85,
    },
    {
      id: 'seed', colors: [0xcfc8d4, 0xb3abbd, 0x8b9a7c],
      recipes: {
        'seed/seed': (e) => {
          e.line(0, -1, 0, 7, 0xb9b0a4, { w: 1 });
          for (let i = 0; i < 9; i++) {
            const a = -Math.PI / 2 + (i - 4) * 0.36, l = 8.6 - Math.abs(i - 4) * 0.35;
            e.line(0, -1, Math.cos(a) * l, -1 + Math.sin(a) * l, mix(0xffffff, 0xd3cde0, Math.abs(i - 3) / 6), { w: 1.25, shadow: 0.35, gloss: 0.2 });
          }
          e.fabric(S.ellipse(0, 9.6, 2.8, 3.8), { color: 0x6b5a4a, weave: Weave.Felt, puff: 2.4, lift: 1.1, shadow: 0.6 });
          e.bead(-1, 8.9, 0.85, FRAY.eye, { shadow: 0 });
          e.bead(1.1, 8.9, 0.85, FRAY.eye, { shadow: 0 });
        },
      },
      rig: (g, e, t) => {
        g.flip = 1;
        const land = e.anim === 'landed' ? 1 : e.n['fall'] ?? 0, y = lerp(-13 + wob(t + e.id, 2.1, 3), -3, land), sw = wob(t + e.id * 2.3, 2.6, 0.32) * (1 - land * 0.6);
        const dx = wob(t + e.id, 1.9, 3) * (1 - land);
        tone(g, dx + Math.sin(sw) * 5 + 1, y - 3, 9.5, 7, 0, -0.34);
        g.part('seed/seed', dx, y, sw + (e.anim === 'landed' ? 0.9 : 0), 1, 1 - (e.anim === 'landed' ? 0.3 * clamp01(e.animT * 3) : 0));
      },
      shadow: 0.55,
    },
    {
      id: 'loosestraw', colors: [0xcdb98a, 0xa4926a, 0x8d7f63], recipes: STRAW,
      rig: (g, e, t) => {
        g.flip = 1;
        brace(g, e, t);
        const r = e.n['roll'] ?? 0, fly = aloft(e) || e.toss !== null, hop = fly ? 0 : Math.abs(Math.sin(r * 1.5 + e.id)) * 3.4 * clamp01(Math.hypot(e.vx, e.vy) / 40);
        g.part('loosestraw/ball', 0, -4 - hop, r + (fly ? t * 9 : 0));
        // The rest of it goes round. The eyes would rather not.
        g.part('loosestraw/eyes', Math.sin(r) * 1.6, -5 - hop + Math.cos(r) * 0.8, wob(t + e.id, 2.4, 0.08), 1, Math.sin(t * 0.7 + e.id * 2.3) > 0.975 ? 0.15 : 1);
      },
      shadow: 0.85,
    },
  ],
  props: [
    {
      id: 'sunflower',
      recipes: {
        'sunflower/stem': (e) => {
          e.satinPath(S.curve(S.pts(0, 2, 1.6, -14, -1.4, -30, 0, -46)), (u) => 6.6 - u * 1.6, (x, y, r) => shade(mix(0x7d9c58, 0x4f6a3a, clamp01(0.5 + x * 0.14)), (r - 0.5) * 0.05 + y * 0.0006), { w: 1.7, slant: 0.5 });
          for (const [x, y, a, l] of [[0, -11, -2.75, 21], [0, -19, -0.42, 23]] as const) {
            e.fabric(S.leaf(x, y, l, l * 0.62, a, 0.42), { color: 0x6f8f4e, weave: Weave.Felt, puff: 5, lift: 0.95, shadow: 0.7 });
            e.back(S.pts(x, y, x + Math.cos(a) * l * 0.86, y + Math.sin(a) * l * 0.86), 0xa3bd7a, { w: 1.2 });
            for (const k of [0.35, 0.6]) for (const s of [-1, 1]) e.line(x + Math.cos(a) * l * k, y + Math.sin(a) * l * k, x + Math.cos(a) * l * (k + 0.16) - Math.sin(a) * s * 4, y + Math.sin(a) * l * (k + 0.16) + Math.cos(a) * s * 4, 0x93ad6c, { w: 0.9 });
          }
          for (let i = 0; i < 9; i++) e.line(-9 + i * 2.2, 4, -10 + i * 2.5, -2 - (i % 3) * 2, leafGreen(i, 0, e.rnd()), { w: 1.5 });
        },
        'sunflower/petals': (e) => {
          for (const [n, r0, len, wd, k] of [[17, 7, 19.5, 7.4, 0], [15, 6, 16, 6.6, 1]] as const)
            for (let i = 0; i < n; i++) {
              const a = (i / n) * TAU + k * 0.2 + (e.rnd() - 0.5) * 0.08, x = Math.cos(a) * r0, y = Math.sin(a) * r0;
              e.satin(S.leaf(x, y, len * (0.94 + e.rnd() * 0.12), wd, a, 0.52), (px, py, r) => shade(mix(0xa96d2b, k ? 0xdcb052 : 0xc7933a, clamp01((Math.hypot(px, py) - 9) / 12)), (r - 0.5) * 0.05), a + 0.12, { w: 1.5, gloss: 0.7, shadow: 0.42 });
            }
        },
        'sunflower/face': (e) => {
          e.fabric(S.ellipse(0, 0, 11.6, 11.4), { color: 0x54392b, weave: Weave.Velvet, puff: 8, lift: 1, shadow: 0.8 });
          for (let i = 0; i < 52; i++) {
            const a = i * 2.39996, r = 10.6 * Math.sqrt((i + 0.5) / 52);
            e.knot(Math.cos(a) * r, Math.sin(a) * r, 0.95, r > 7.6 ? 0xa9793c : mix(0x7a5636, 0x3c281f, e.rnd()), { shadow: 0.35, gloss: 0.2 });
          }
        },
        'sunflower/pip': (e) => void e.button(0, 0, 3.9, 0xe9b44c, 2, 0.5, 0xfff3d6),
        'sunflower/socket': (e) => {
          e.satin(S.ellipse(0, 0, 3.2, 3.2), 0x2f1f18, 0.3, { w: 1.2, shadow: 0 });
          e.line(-0.6, 0.6, 2, 3.4, 0xfff3d6, { w: 0.8 });
        },
      },
      draw: (g, p, t, w) => {
        const n = p.n, k = n['grow'] ?? 1, up = pop(clamp01(k * 1.2)), spent = (n['pips'] ?? 5) <= 0 ? 1 : 0, look = n['look'] ?? 1.57, far = n['far'] ?? 0, perk = n['perk'] ?? 0;
        const wx = w.n['windX'] ?? 0.5, sway = Math.sin(t * 1.2 + p.id) * 0.035 + wx * (0.03 + 0.17 * (w.n['gust'] ?? 0)) + Math.sin(p.wobble * 17) * p.wobble * 0.22, H = 48 * up;
        g.part('sunflower/stem', 0, 4, sway, 1, Math.max(0.02, up));
        const hx = Math.sin(sway) * H, hy = 4 - Math.cos(sway) * H + spent * 7, z = (0.86 + perk * 0.12) * clamp01(k * 1.6 - 0.4) * (1 + p.wobble * 0.1);
        if (z < 0.03) return;
        // Turning: the disc foreshortens the way it faces and the middle slides across it.
        const lx = Math.cos(look) * far, ly = Math.sin(look) * far * 0.8 + spent * 0.7, sq = 1 - 0.2 * Math.min(1, Math.hypot(lx, ly)), a = Math.atan2(ly, lx);
        const twist = sway * 2 + lx * 0.16 + (perk ? Math.sin(t * 9) * 0.03 * perk : 0);
        const ring = (nm: string, ox: number, oy: number, s: number, turn: number): void => {
          // Squash along the look direction without spinning the stitches: two half turns.
          const c = Math.cos(a), q = Math.sin(a);
          g.part(nm, hx + ox, hy + oy, turn, z * s * lerp(1, sq, c * c), z * s * lerp(1, sq, q * q));
        };
        ring('sunflower/petals', 0, 0, 1, twist);
        ring('sunflower/face', lx * 4.4, ly * 4.2, 1, twist * 1.3);
        for (let i = 0; i < 5; i++) {
          const b = (i / 5) * TAU - 1.57 + twist * 1.3, r = 5.9 * z;
          ring((n['pips'] ?? 5) > i ? 'sunflower/pip' : 'sunflower/socket', lx * 5.2 + Math.cos(b) * r, ly * 5 + Math.sin(b) * r * 0.96, 0.95, twist);
        }
      },
    },
    {
      id: 'wateringcan',
      recipes: {
        'wateringcan/body': (e) => {
          e.satinPath(S.curve(S.pts(-12, -4, -26, -6, -27, 6, -13, 11)), 4.4, (_x, y) => mix(0x6fa8a2, 0x3a6a68, clamp01((y + 8) / 18)), { w: 1.5, gloss: 0.9 });
          e.fabric(S.pts(11, 2, 13, 11, 40, -13, 35, -19), { color: 0x568f8a, weave: Weave.Silk, puff: 4.6, lift: 1.1, gloss: 1, shadow: 0.7, pitch: 0.9 });
          e.fabric(S.ellipse(38.5, -17, 3.4, 7.6, 0.74), { color: 0x86bdb6, weave: Weave.Silk, puff: 3, lift: 1, gloss: 1, shadow: 0.6 });
          for (let i = -2; i <= 2; i++) for (const j of [-1, 1]) e.knot(38.9 + i * 2.1 + j * 0.8, -17 - i * 1.9 + j * 0.8, 0.8, 0x24403f, { shadow: 0 });
          const b = S.blob(S.pts(-14.5, -10, 0, -12.6, 14.5, -10, 17, 12, 0, 17.4, -17, 12), 6);
          e.fabric(b, { color: 0x5f9a94, weave: Weave.Silk, puff: 13, lift: 1.05, gloss: 1, shadow: 0.85, pitch: 1.1 });
          e.stem(S.curve(S.pts(-16.6, 9.6, 0, 14.4, 16.6, 9.6)), 0x3a6a68, { w: 1.8, gloss: 0.8 });
          e.stem(S.curve(S.pts(-15.4, -3.4, 0, 0, 15.4, -3.4)), 0x3a6a68, { w: 1.5, gloss: 0.8 });
          e.flower(-1, 6.4, 6, 0xf6ead2, 0xe8b84a, 6, { w: 1.4 });
          e.satin(S.leaf(4, 9, 8, 4, 0.3), 0x3f6f4c, 0.8, { w: 1.2 });
          e.satin(S.leaf(-6, 9, 8, 4, 2.9), 0x3f6f4c, 2.4, { w: 1.2 });
          // A darned hole
          for (let i = 0; i < 4; i++) { e.line(9 + i * 1.6, 2, 9 + i * 1.6, 8, 0xe8dcc0, { w: 1 }); e.line(8, 2.8 + i * 1.5, 15, 2.8 + i * 1.5, 0xe8dcc0, { w: 1 }); }
          e.fabric(S.ellipse(0, -10.4, 14.2, 4.4), { color: 0x7fb6ae, weave: Weave.Silk, puff: 2, lift: 1, gloss: 1, shadow: 0.5 });
          e.satin(S.ellipse(0, -10, 11.4, 3), 0x1d2f33, 0, { w: 1.5, gloss: 0.1, shadow: 0.2 });
        },
        'wateringcan/water': (e) => {
          e.satin(S.ellipse(0, 0, 11, 2.8), (x, y, r) => mix(0x7fb3c4, 0x4d8196, clamp01(0.5 + y * 0.18 + (r - 0.5) * 0.5 + x * 0.01)), 0, { w: 1.3, gloss: 1, shadow: 0.1 });
          e.back(S.curve(S.pts(-5, -0.6, 0, 0.4, 5, -0.4)), 0xd9ecef, { w: 0.9, gloss: 1, shadow: 0 });
        },
        'wateringcan/handle': (e) => void e.satinPath(S.curve(S.pts(-10, 2, -8, -13, 6, -14, 11, 1)), 4, (_x, y) => mix(0x86bdb6, 0x467a76, clamp01((y + 14) / 16)), { w: 1.5, gloss: 0.9 }),
      },
      draw: (g, p, t) => {
        const tip = p.n['tip'] ?? 0, u = tip > 0 ? Math.sin(clamp01((1.5 - tip) / 0.22) * 1.57) * smoothstep(0, 0.45, tip) : 0;
        g.rot = roll(p) + u * 1.05 + (aloft(p) ? t * 8 : 0);
        const y = -1 - u * 4;
        g.part('wateringcan/body', 0, y);
        const full = p.n['full'] ?? 1;
        if (!aloft(p) && u < 0.2 && full > 0.05) g.part('wateringcan/water', Math.sin(t * 1.8 + p.id) * 0.5, y - 10 + (1 - full) * 2, 0, 0.45 + 0.55 * full, 0.7 + 0.3 * full, { a: clamp01(full * 1.4) });
        g.part('wateringcan/handle', 0, y - 10);
      },
    },
    {
      id: 'flowerpot',
      recipes: { 'flowerpot/pot': potShape, 'flowerpot/plant0': potPlant(0), 'flowerpot/plant1': potPlant(1), 'flowerpot/plant2': potPlant(2) },
      draw: (g, p, t) => {
        g.rot = roll(p) + (aloft(p) ? t * 11 : 0);
        g.part(`flowerpot/plant${p.id % 3}`, 0, -7, Math.sin(t * 1.4 + p.id) * 0.04 + roll(p) * 1.2);
        g.part('flowerpot/pot', 0, 0);
      },
    },
    {
      id: 'molehill',
      recipes: { 'molehill/heap': (e) => soil(e, S.blob(S.pts(-16, 5, -11, -4, -3, -9, 6, -8, 13, -2, 17, 5, 8, 9, -8, 9), 5), 56, 1.16) },
      draw: (g, p) => {
        const k = clamp01(p.age * 5), out = clamp01((p.n['life'] ?? 9) / 0.6);
        g.part('molehill/heap', 0, 1, roll(p), (0.6 + 0.4 * pop(k)) * (0.7 + 0.3 * out), pop(k) * out);
      },
      shadow: 0.9,
    },
    {
      // What is left of the scarecrow, and the small brown bird that will not stop.
      id: 'barepole',
      recipes: {
        ...STRAW,
        'linnet/bird': (e) => {
          e.satin(S.pts(-7, -9, -21, -4.4, -20, -0.6, -6, -4), 0x5f4634, 0.25, { w: 1.4, gloss: 0.3 });
          e.fabric(S.blob(S.pts(-10, -8, -5, -15, 3, -19, 9.6, -23.6, 15.6, -21, 15.4, -14.6, 10.4, -6, 3, -2.2, -5, -3), 5), { color: 0x8a6a4c, weave: Weave.Felt, puff: 7.4, lift: 1, shadow: 0.7 });
          e.satin(S.blob(S.pts(14.4, -15, 10, -6, 3, -2.8, -1, -5, 6, -12.6), 5), (_x, y) => mix(0xc98f7c, 0xe9dcc2, clamp01((y + 14) / 11)), 0.5, { w: 1.3, gloss: 0.4, shadow: 0.1 });
          e.satin(S.blob(S.pts(5.4, -19, 9.6, -23, 15, -21.4, 14.4, -17.6, 9, -16.4), 4), 0x9b8f86, 0.3, { w: 1.2, shadow: 0.1 });
          e.satin(S.pts(15.2, -20, 21.4, -17.6, 15.2, -15.8), 0xb9a27c, 0, { w: 1 });
          e.bead(12.2, -18.8, 1.4, 0x2a2036, { shadow: 0 });
          for (const x of [1.6, 5.4]) e.line(x, -2.8, x + 0.4, 1.8, 0xa8876a, { w: 1.1 });
        },
        'linnet/wing': (e) => {
          e.satin(S.leaf(3, 0, 19, 9, 2.86, 0.4), (x) => mix(0x6b4f3a, 0x8f6f50, clamp01((x + 16) / 19)), 2.6, { w: 1.4, gloss: 0.4 });
          for (const y of [-1.6, 1]) e.line(0, y * 0.5, -13, 4.4 + y, 0xe9dcc2, { w: 0.9, shadow: 0.1 });
        },
        'linnet/note': (e) => {
          e.satin(S.ellipse(0, 0, 3.4, 2.5, -0.4), 0xf3e6cf, 0.6, { w: 1.2 });
          e.stem(S.curve(S.pts(3, -0.6, 3.2, -6, 3, -11.6)), 0xf3e6cf, { w: 1.2 });
          e.stem(S.curve(S.pts(3, -11.6, 6.4, -9.6, 6, -6)), 0xf3e6cf, { w: 1.3 });
        },
      },
      draw: (g, p, t) => {
        const a = p.age, down = clamp01(a / 0.45), land = Math.max(0, a - 0.45), top = lerp(-176, -84, down * down) - Math.abs(Math.sin(land * 11)) * 9 * Math.exp(-land * 6);
        g.part('scarecrow/pole', 0, -36, Math.sin(a * 17) * 0.05 * Math.exp(-a * 3), 1, 1.36);
        g.part('scarecrow/pole', 8, -70, Math.PI / 2, 0.76, 1.16);
        g.part('scarecrow/hat', 0, top, 0.14 + Math.sin(land * 9) * 0.1 * Math.exp(-land * 5), 1, 1);
        // In from the hedge, once it has looked about.
        const k = clamp01((a - 0.62) / 0.6), u = 1 - (1 - k) ** 2.2;
        if (k <= 0) return;
        const seat = top - 27, x = lerp(-250, -1, u), y = lerp(-250, seat, u) + Math.sin(k * 9) * 9 * (1 - k), n = p.n['note'], sing = n === undefined ? 0 : Math.exp(-(a - n) * 6), flap = k < 1 ? Math.sin(t * 38) : 0, still = k >= 1;
        const nod = still ? (Math.sin(t * 1.9) > 0.86 ? 0.2 : 0) - sing * 0.42 : -0.12;
        if (!still) g.part('linnet/wing', x + 1, y - 14, 0.5 + flap * 0.5, 1, 0.55 + 0.6 * Math.abs(flap), { r: 0.8, g: 0.8, b: 0.84 });
        g.part('linnet/bird', x, y, nod, 1, 1 + sing * 0.1);
        g.part('linnet/wing', x + 1, y - 13, still ? nod - 0.1 + sing * 0.2 * Math.sin(t * 30) : -0.3 - flap * 0.7, 1, still ? 1 : 0.5 + 0.7 * Math.abs(flap));
        for (let i = 0; i < (p.n['sung'] ?? 0); i++) {
          const s = (a - [1.3, 1.52, 1.86][i]!) / 1.5;
          if (s > 0 && s < 1) g.part('linnet/note', x + 22 + i * 11 + s * 16 + Math.sin(s * 8 + i) * 4, y - 24 - s * 46 - i * 3, Math.sin(s * 7 + i) * 0.25, 1.1, 1.1, { a: clamp01((1 - s) * 2.4), glow: 0.25 });
        }
      },
      shadow: 0.9,
    },
    {
      id: 'linepost',
      recipes: {
        'linepost/pole': (e) => {
          e.satinPath(S.pts(0, 7, 0.6, -22, -0.4, -52), 6, (x, y, r) => shade(WOOD(clamp01(0.5 + x * 0.16)), (r - 0.5) * 0.08 + Math.sin(y * 0.5) * 0.015), { w: 1.7, slant: 0.1 });
          e.satinPath(S.pts(-8, -46, 8, -46), 4.6, (_x, y, r) => shade(WOOD(clamp01(0.4 + (y + 46) * 0.2)), (r - 0.5) * 0.06), { w: 1.5 });
          e.fabric(S.ellipse(-0.4, -53.4, 4, 3.6), { color: 0xb88f5e, weave: Weave.Corduroy, puff: 3.4, lift: 1, shadow: 0.6 });
          // rope wound on and tied off
          for (let i = 0; i < 4; i++) e.line(-4.6, -49.4 + i * 2, 4.6, -48.6 + i * 2, 0xe6d9bd, { w: 1.6 });
          e.stem(S.curve(S.pts(3, -43, 6.4, -38, 4.6, -33)), 0xe6d9bd, { w: 1.3 });
          for (let i = 0; i < 11; i++) e.line(-9 + i * 1.8, 8.6, -10 + i * 2, 1.4 - (i % 3) * 2.4, leafGreen(i, 0, e.rnd()), { w: 1.5 });
          e.flower(8, 5, 3.8, 0xf3ead0, 0xe8b84a, 5, { w: 1.2 });
        },
        'linepost/rope': (e) => void e.stem(S.pts(0, 0, 14, 0), (_x, _y, r) => mix(0xefe4cb, 0xb9a888, r * 0.7), { w: 1.9, len: 5, shadow: 0.5 }),
        'linepost/peg': (e) => {
          e.fabric(S.pts(-1.7, -4, -0.2, -4, -0.3, 6, -2, 6), { color: 0xc9a470, weave: Weave.Corduroy, puff: 1, lift: 1, shadow: 0.7, pitch: 0.5 });
          e.fabric(S.pts(0.2, -4, 1.7, -4, 2, 6, 0.3, 6), { color: 0xb48e5c, weave: Weave.Corduroy, puff: 1, lift: 1, shadow: 0.7, pitch: 0.5 });
          e.line(-1.8, 0, 1.8, 0, 0x8d949e, { w: 1.1, gloss: 1 });
        },
        // Very small things, all of them somebody's.
        'linepost/vest': (e) => {
          const v = S.pts(-9, 0, -6, 0, -5.4, 5, 0, 7.4, 5.4, 5, 6, 0, 9, 0, 9.6, 8, 11, 10, 10.6, 25, -10.6, 25, -11, 10, -9.6, 8);
          e.fabric(v, { color: 0xe9dfca, weave: Weave.Knit, puff: 4, lift: 0.8, shadow: 0.6, pitch: 1.1 });
          e.run(S.pts(-10, 22.4, 10, 22.4), 0xa9bfd0, { w: 1.3, len: 2.6, gap: 1.6 });
          e.button(0, 11, 1.7, 0x5b84b8, 2, 0.4, null);
          e.button(0, 16, 1.7, 0x8a7a52, 2, 0.4, null);
        },
        'linepost/sock': (e) => sock(e, 0xe3d6ba, 0x7f9fb8),
        'linepost/sock2': (e) => sock(e, 0xe9dfca, 0xd9b45c),
        'linepost/hanky': (e) => {
          e.fabric(S.pts(-10, 0, 10, 0, 10.6, 17, 0, 19.4, -10.6, 17), { color: 0xf0e8d6, weave: Weave.Linen, puff: 4, lift: 0.6, shadow: 0.55, pitch: 1.1 });
          e.run(S.pts(-7.6, 2.6, 7.6, 2.6, 8, 14.6, 0, 16.6, -8, 14.6), 0x9c8bb8, { w: 1.1, len: 2.2, gap: 1.5, closed: true });
          e.flower(4.4, 11.6, 3, 0x9c8bb8, 0xe8b84a, 5, { w: 1 });
        },
        'linepost/bonnet': (e) => {
          e.fabric(S.blob(S.pts(-8.4, 1, 0, -1, 8.4, 1, 10, 10, 6, 16, -6, 16, -10, 10), 5), { color: 0xd8cfa0, weave: Weave.Linen, puff: 7, lift: 0.9, shadow: 0.6, pitch: 1.1 });
          for (let i = 0; i < 9; i++) e.satin(S.ellipse(-9 + i * 2.25, 15.6 + Math.sin(i * 0.39) * 1.8, 1.9, 2.4), 0xf6efdf, 1.57, { w: 1 });
          e.stem(S.curve(S.pts(-7, 16, -9, 21, -6, 26)), 0xb9c4a2, { w: 1.3 });
          e.stem(S.curve(S.pts(7, 16, 8, 21, 11, 24)), 0xb9c4a2, { w: 1.3 });
        },
        'linepost/romper': (e) => {
          const r = S.pts(-8, 0, -5, 0, -5.6, 7, 5.6, 7, 5, 0, 8, 0, 10.4, 11, 11, 26, 2.4, 27, 0, 20, -2.4, 27, -11, 26, -10.4, 11);
          e.fabric(r, { color: 0x6f8fae, weave: Weave.Denim, puff: 4, lift: 0.85, shadow: 0.6, pitch: 0.9 });
          e.fabric(S.pts(-4, 10, 4, 10, 3.6, 16, -3.6, 16), { color: 0xe3d6ba, weave: Weave.Felt, puff: 1.6 });
          e.blanket(S.pts(-4, 10, 4, 10, 3.6, 16, -3.6, 16), 0xf6efdf, { w: 0.9, depth: 1.6, spacing: 2.2 });
          e.satinPath(S.pts(-10.4, 24.4, -2.8, 25.2), 2.2, 0xe9e0c8, { w: 1.1 });
          e.satinPath(S.pts(2.8, 25.2, 10.4, 24.4), 2.2, 0xe9e0c8, { w: 1.1 });
        },
        'linepost/square': (e) => {
          e.fabric(S.pts(-13, 0, 13, 0, 13.4, 24, 0, 26, -13.4, 24), { color: 0xe6e0d4, weave: Weave.Knit, puff: 4, lift: 0.6, shadow: 0.55, pitch: 0.8 });
          e.run(S.pts(-11, 21.6, 0, 23.4, 11, 21.6), 0xb9c4a2, { w: 1.2, len: 2.4, gap: 1.8 });
        },
      },
      draw: (g, p, t, w) => {
        g.part('linepost/pole', 0, 0, roll(p) * 0.6);
        if (p.n['x2']) washing(g, p, t, w);
      },
    },
  ],
  hazards: [
    {
      // Where its one foot is going to come down. Gold once there is something there for it to catch on.
      kind: 'scarecrow-foot',
      recipes: {},
      draw: (g, h, t) => {
        const on = h.data > 0, z = clamp01(h.t * 7), c = on ? GOLD : CHALK;
        for (let i = 0; i < 4; i++) {
          const a = Math.PI / 4 + (i * Math.PI) / 2, r = 8.5 * z;
          g.part('fx/bit', Math.cos(a) * r, Math.sin(a) * r * 0.84, Math.atan2(Math.sin(a) * 0.84, Math.cos(a)), 1.15, 1.15, { r: c[0], g: c[1], b: c[2], a: 0.95 * z, glow: on ? 0.8 : 0.3 });
        }
        if (on) for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU + t * 1.6, r = 31 + Math.sin(t * 13) * 2;
          g.part('fx/bit', Math.cos(a) * r, Math.sin(a) * r * 0.84, Math.atan2(Math.cos(a) * 0.84, -Math.sin(a)), 1.15, 1.35, { r: GOLD[0], g: GOLD[1], b: GOLD[2], a: 1, glow: 0.9 });
        }
      },
    },
    {
      // Spinning on its one leg: arms and coat foreshorten as they come round. `data` is how far round it has got.
      kind: 'scarecrow-twirl',
      recipes: {},
      draw: (g, h, _t, w) => {
        const e = w.enemies.find((q) => q.id === h.owner), a = h.data, o = { flash: ((e?.flash ?? 0) / 0.12) * 0.22 }, c = Math.cos(a), s = Math.sin(a), up = 7;
        g.b.shadow('blob', g.x + 5, g.y + 24, { sx: 3.1, sy: 2.7 }, 0.42, 1.8);
        // What it stirs up.
        for (let i = 0; i < 26; i++) {
          const b = a * 0.6 + (i / 26) * TAU, r = 96 + ((i * 31) % 66);
          bit(g, Math.cos(b) * r, 10 + Math.sin(b) * r * 0.74, Math.atan2(Math.cos(b) * 0.74, -Math.sin(b)), 1.3 + (i % 3) * 0.5, 0.8, i % 3 ? [0.86, 0.78, 0.56] : PALE, 0.62);
        }
        const arm = (q: number, k: number): void => {
          const x = Math.cos(q), y = Math.sin(q);
          g.part('scarecrow/arm', x * 15, -71 - up + y * 4, Math.atan2(y * 0.3, x), 0.35 + 0.65 * Math.abs(x), 1, { ...o, a: k });
        };
        g.part('scarecrow/pole', 0, -14, 0, 1, 1, o);
        // Each arm, and where it was a moment ago.
        for (const [q, k] of [[a - 0.5, 0.28], [a + Math.PI - 0.5, 0.28], [a, 1], [a + Math.PI, 1]] as const) if (Math.sin(q) < 0) arm(q, k);
        g.part('scarecrow/coat', 0, -46 - up, c * 0.05, 1.14 - 0.16 * Math.abs(s), 0.97, o);
        for (const [q, k] of [[a - 0.5, 0.28], [a + Math.PI - 0.5, 0.28], [a, 1], [a + Math.PI, 1]] as const) if (Math.sin(q) >= 0) arm(q, k);
        g.part('scarecrow/head', s * 5, -96 - up, c * 0.12, 0.45 + 0.55 * Math.abs(s), 1, { ...o, ...(s < 0 ? { r: 0.55, g: 0.52, b: 0.56 } : {}) });
        g.part('scarecrow/hat', s * 5, -115 - up, c * 0.18, 1, 1, o);
      },
    },
    {
      // Over it goes. Pivots on the foot, lands on its back, and cannot get up for its own arms.
      kind: 'scarecrow-over',
      recipes: {},
      draw: (g, h, t, w) => {
        const e = w.enemies.find((q) => q.id === h.owner), dir = h.data, up = h.t - h.x2 + RISE, on = h.t - FALL, k = clamp01((h.t - 0.14) / (FALL - 0.14));
        const A = h.t < 0.14 ? -0.16 * Math.sin((h.t / 0.14) * Math.PI) : on < 0 ? 1.42 * k * k : up < 0 ? 1.42 - 0.17 * Math.abs(Math.sin(on * 12)) * Math.exp(-on * 6) : 1.42 * (1 - pop(clamp01(up / RISE) * 1.02));
        const lie = clamp01(A / 1.42), o = { flash: ((e?.flash ?? 0) / 0.12) * 0.22 };
        g.y += 28;
        g.b.shadow('blob', g.x + Math.sin(A) * dir * 62 + 5, g.y - 24 + 18 * lie, { sx: 2.3 + lie * 2.4, sy: 2.6 }, 0.42, 1.8);
        g.rot = dir * A;
        // Paddling. It does not help.
        const beat = on > 0.25 && up < 0 ? Math.sin(t * 9) * (0.55 + 0.45 * Math.sin(t * 1.7)) : 0, flap = on < 0 ? Math.sin(t * 40) * 0.5 : beat * 0.34, open = on < 0 ? 0.5 * k : 0.1 + 0.18 * Math.sin(t * 2.1);
        const at = (n: string, x: number, y: number, r = 0, sx = 1, sy = 1): void => g.part(n, x, y - 28, r, sx, sy, o);
        at('scarecrow/pole', 0, -14);
        at('scarecrow/arm', -15, -71, Math.PI - 0.18 + flap + open, 1, -1);
        at('scarecrow/arm', 15, -71, 0.18 + flap * 0.8 - open);
        at('scarecrow/coat', 0, -46, flap * 0.08, 1 + 0.08 * lie, 1 - 0.05 * lie);
        at('scarecrow/head', beat * 2, -96 - Math.max(0, beat) * 3, beat * 0.13);
        // The hat has its own ideas.
        const off = up < 0 ? pop(clamp01((on + 0.05) * 1.7)) : 1 - clamp01((up / RISE) * 1.6);
        at('scarecrow/hat', -14 * dir * off, -112 - 30 * off, (0.9 + 0.12 * Math.sin(t * 2)) * off * dir);
        g.rot = 0;
        // What was in the pockets.
        if (on > 0 && on < 0.6) for (let i = 0; i < 20; i++) {
          const a = i * 2.4 + h.id, u = on / 0.6, r = 26 + (20 + ((i * 17) % 50)) * (1 - (1 - u) ** 2.4);
          bit(g, dir * 66 + Math.cos(a) * r * 1.4, -26 + Math.sin(a) * r * 0.7 - Math.sin(u * Math.PI) * (10 + (i % 5) * 5), a + u * 6, 1, 0.8, i % 3 ? [0.8, 0.72, 0.52] : [0.62, 0.55, 0.42], clamp01((1 - u) * 3));
        }
      },
    },
    {
      // The travelling bump. It is the cloth, with him under it: padded, drawn tight over the top of him, and gathering in from the sides.
      kind: 'garden-hump',
      recipes: {
        'garden-hump/lump': (e) => void e.fabric(S.ellipse(0, 0, 25, 19.5), { color: 0xc8c8c8, weave: Weave.Linen, puff: 16, lift: 0.7, shadow: 0 }),
      },
      draw: (g, h, t, w) => {
        const k = h.data;
        if (k < 0.02) return;
        const e = w.enemies.find((q) => q.id === h.owner), heave = e?.anim === 'heave' ? clamp01(e.animT / 0.6) : 0, v = e ? Math.hypot(e.vx, e.vy) : 0, a = e && v > 5 ? Math.atan2(e.vy, e.vx) : 0;
        const z = k * (1 + heave * 0.5 + wob(t, heave ? 44 : 15, heave ? 0.05 * heave : 0.035)), y = -2 - heave * 6, st = 1 + Math.min(0.16, v * 0.0009);
        tone(g, 7, 9, 31 * z * st, 21 * z, a, -0.5);
        swell(g, w, 'garden-hump/lump', 0, y, a, z * st, z * (1 + heave * 0.12), 0.56 * k);
        tone(g, 7 * z, y + 9 * z, 17 * z, 7 * z, 0.35, -0.3);
        tone(g, -8 * z, y - 8 * z, 11 * z, 6 * z, -0.5, 0.1);
        // Folds, where it is drawn in at the edge: more of them behind, where he has pulled it, and none of them sticking out.
        for (let i = 0; i < 11; i++) {
          const b = a + Math.PI + (i - 5) * 0.46 + ((i * 7) % 5) * 0.05, c = Math.cos(b), s2 = Math.sin(b), r = (20.5 + ((i * 3) % 4)) * z, f = Math.atan2(s2 * 0.78, c) + (i - 5) * 0.07, l = (0.95 - Math.abs(i - 5) * 0.06) * (0.9 + 0.4 * heave), px = c * r * st, py = y * 0.5 + 1 + s2 * r * 0.78;
          bit(g, px, py, f, l, 0.7, DEEP, 0.34 * k);
          bit(g, px - 0.8, py - 1.4, f, l * 0.8, 0.5, PALE, 0.15 * k);
        }
      },
    },
    {
      // The way he came: a tunnel, lying down again behind him, and the stitches it has pulled along either side.
      kind: 'garden-run',
      recipes: {
        'garden-run/roll': (e) => void e.fabric(S.ellipse(0, 0, 27, 9), { color: 0xc8c8c8, weave: Weave.Linen, puff: 8.6, lift: 0.7, shadow: 0 }),
      },
      draw: (g, h, _t, w) => {
        const k = (1 - h.t / h.dur) ** 1.2, a = Math.atan2(h.y2 - h.y, h.x2 - h.x), x = (h.x2 - h.x) / 2, y = (h.y2 - h.y) / 2, wd = 0.55 + 0.45 * k;
        tone(g, x + 3, y + 5, 19, 9 * wd, a, -0.36 * k);
        swell(g, w, 'garden-run/roll', x, y - 1, a, 1, wd, 0.34 * k, 2.4);
        for (const s of [-1, 1]) for (const u of [-0.25, 0.25]) bit(g, x + Math.cos(a) * u * 25 - Math.sin(a) * 11.5 * wd * s, y + Math.sin(a) * u * 25 + Math.cos(a) * 11.5 * wd * s, a + 1.57 + s * 0.35, 0.62, 0.55, DEEP, 0.5 * k);
      },
    },
    {
      kind: 'garden-crumbs',
      recipes: {
        'garden-crumbs/a': (e) => void e.knot(0, 0, 3.4, 0x7b6554, { gloss: 0.05 }),
      },
      draw: (g, h) => {
        const u = h.t / h.dur;
        for (let i = 0; i < 13; i++) {
          const a = i * 2.4 + h.id, r = (16 + (i * 7) % 34) * (1 - (1 - u) ** 3), z = Math.max(0, Math.sin(Math.min(1, u * 1.7) * Math.PI)) * (14 + (i % 4) * 7);
          crumb(g, i % 3 === 0, Math.cos(a) * r, Math.sin(a) * r * 0.8 - z, a + u * 5, clamp01((1 - u) * 3));
        }
      },
    },
    {
      // A gust: long running stitches with a curl on the end, going over the bed.
      kind: 'garden-gust',
      recipes: {},
      draw: (g, h, _t, w) => {
        const l = Math.hypot(h.x2, h.y2) || 1, ux = h.x2 / l, uy = h.y2 / l, u = h.t / h.dur, a0 = Math.atan2(uy, ux);
        for (let j = 0; j < 7; j++) {
          const side = (j - 3) * 92 + ((h.data * (j + 3)) % 50) - 25, late = ((h.data + j * 37) % 40) / 100, k = (u - late * 0.5) / 0.75, sg = j % 2 ? 1 : -1;
          if (k <= 0 || k >= 1) continue;
          const head = -520 + 1040 * k, len = 24;
          for (let i = 0; i < len; i++) {
            const d = i * 12.5, wave = Math.sin((head - d) * 0.013 + j * 2) * 13, fade = Math.sin(((i + 0.5) / len) * Math.PI) ** 0.7 * Math.sin(k * Math.PI);
            let x = head - d, y = side + wave, a = Math.cos((head - d) * 0.013 + j * 2) * 0.17;
            if (i < 9) {
              // the curl
              const c = (9 - i) * 0.62, r = 13 - (9 - i) * 0.75;
              x = head - 112 + Math.sin(c) * r;
              y = side + Math.sin((head - 112) * 0.013 + j * 2) * 13 + sg * (r - 13 + 13 * (1 - Math.cos(c) * (r / 13)));
              a = c * sg;
            }
            const px = x * ux - y * uy, py = x * uy + y * ux;
            // Only on the cloth. There is nothing out there to sew it to.
            if (w.arena.inside(h.x + px, h.y + py)) bit(g, px, py, a0 + a, 0.95, 0.62, PALE, 0.5 * fade);
          }
        }
      },
    },
    {
      kind: 'garden-poof',
      recipes: {},
      draw: (g, h) => {
        const u = h.t / h.dur, k = 1 - (1 - u) ** 3;
        for (let i = 0; i < 22; i++) {
          const a = (i / 22) * TAU + h.id, r = 15 + k * (30 + (i % 3) * 9);
          bit(g, Math.cos(a) * r, Math.sin(a) * r * 0.86 - 20 * (1 - k * 0.6), a, 1.25 - u * 0.7, 0.75, PALE, clamp01((1 - u) * 1.8));
        }
      },
    },
    {
      kind: 'garden-splash',
      recipes: {
        'garden-splash/drop': (e) => void e.bead(0, 0, 3.1, 0x84b9a8, { shadow: 0.3 }),
      },
      draw: (g, h) => {
        const u = h.t / h.dur, k = 1 - (1 - u) ** 2.6;
        // Water, so it goes outward in tongues and is never a ring: rings on this cloth mean somebody is about to land in them.
        for (let i = 0; i < 46; i++) {
          const a = ((i + ((i * 29) % 10) / 14) / 46) * TAU + h.id, far = 0.62 + ((i * 53) % 39) / 100, head = h.r * far * k, tail = head * clamp01(u * 1.5 - 0.12), m = (head + tail) / 2, l = head - tail;
          if (l > 1) bit(g, Math.cos(a) * m, Math.sin(a) * m * 0.84, Math.atan2(Math.sin(a) * 0.84, Math.cos(a)), l / 9.5, i % 3 ? 1.25 : 0.8, i % 3 ? POND : WEED, clamp01((1 - u) * 2.6));
        }
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * TAU + (i % 3) * 0.13, r = h.r * (0.4 + ((i * 37) % 60) / 100) * k, hi = Math.sin(Math.min(1, u * 1.12) * Math.PI) * (26 + ((i * 23) % 38));
          const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.84;
          tone(g, x + 3, y + 5, 4, 2.6, 0, -0.3 * (1 - u));
          g.part('garden-splash/drop', x, y - hi, 0, i % 3 ? 0.6 : 0.9, i % 3 ? 0.8 : 1.2, { a: clamp01((1 - u) * 5) });
        }
      },
    },
    {
      // Wet cloth goes dark. Then things come up round the edge.
      kind: 'garden-puddle',
      recipes: {},
      draw: (g, h, t) => {
        const on = pop(clamp01(h.t * 2.4)), off = clamp01((h.dur - h.t) / 1.8), z = (h.r / 80) * on;
        for (const [x, y, rx, ry, r] of [[0, 2, 84, 56, 0], [-46, 14, 44, 32, 0.3], [44, -14, 46, 34, -0.2], [26, 28, 42, 26, 0.1], [-26, -26, 46, 26, 0.1]] as const) tone(g, x * z, y * z, rx * z, ry * z, r, -0.2 * off, 1.2);
        for (let q = 0; q < 2; q++) {
          const rp = (h.t * 0.42 + q * 0.5) % 1, n = 22;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + q, r = 64 * z * rp;
            bit(g, Math.cos(a) * r, 3 + Math.sin(a) * r * 0.66, Math.atan2(Math.cos(a) * 0.66, -Math.sin(a)), 0.4 + rp * 0.9, 0.62, POND, 0.5 * Math.sin(rp * Math.PI) * off);
          }
        }
        for (let i = 0; i < 9; i++) {
          const a = i * 0.698 + h.id * 1.3, k = clamp01((h.t - 0.5 - (i % 4) * 0.22) * 2.2);
          if (k <= 0) continue;
          const s = pop(k) * (0.62 + (i % 3) * 0.14) * clamp01(off * 1.6);
          g.part(['deco/leafs', 'deco/flowerB', 'deco/flowerC', 'deco/leafs'][i % 4]!, Math.cos(a) * h.r * (0.98 + (i % 2) * 0.14), Math.sin(a) * h.r * 0.76 + 2, wob(t + i, 1.6, 0.06) + (1 - k), s);
        }
      },
    },
    {
      kind: 'garden-shards',
      recipes: {
        'flowerpot/shard0': (e) => shard(e, S.pts(-7, -4, 5, -6, 8, 2, -2, 6)),
        'flowerpot/shard1': (e) => shard(e, S.pts(-5, -5, 6, -3, 3, 6, -6, 3)),
        'flowerpot/shard2': (e) => shard(e, S.pts(-9, -2.6, 9, -3.4, 8, 2.8, -8, 3)),
        'flowerpot/roots': (e) => {
          soil(e, S.blob(S.pts(-7, -2, 0, -4, 7, -2, 5, 6, 0, 9, -5, 6), 5), 12, 1.05);
          for (let i = 0; i < 5; i++) e.back(S.curve(S.pts(-4 + i * 2, 5, -5 + i * 2.6, 9, -4.4 + i * 2.2, 13 + (i % 2) * 2)), 0xd9c7a8, { w: 0.9, len: 2 });
        },
      },
      draw: (g, h) => {
        const u = clamp01(h.t / 0.5), k = 1 - (1 - u) ** 2.4, a0 = clamp01((h.dur - h.t) * 2);
        for (let i = 0; i < 9; i++) {
          const a = i * 0.71 + h.data * 1.7, r = (24 + ((i * 19) % 30)) * k, z = Math.sin(u * Math.PI) * (18 + (i % 4) * 9);
          g.part(`flowerpot/shard${i % 3}`, Math.cos(a) * r, Math.sin(a) * r * 0.8 - z, a * 2 + k * 7, 0.8 + (i % 3) * 0.12, undefined, { a: a0 });
          crumb(g, i % 2 === 1, Math.cos(a + 0.4) * r * 0.8, Math.sin(a + 0.4) * r * 0.66 - z * 0.6, a, a0);
        }
        // The plant itself is fine. Surprised.
        const hop = Math.sin(clamp01(h.t * 2.2) * Math.PI) * 26, lie = smoothstep(0.7, 1.05, h.t) * 1.35 * (h.data % 2 ? 1 : -1);
        g.part('flowerpot/roots', 0, 2 - hop, lie, 1, 1, { a: a0 });
        g.part(`flowerpot/plant${h.data % 3}`, Math.sin(lie) * 3, -1 - hop, lie + Math.sin(h.t * 22) * 0.12 * Math.exp(-h.t * 3), 1, 1, { a: a0 });
      },
    },
  ],
};

const shard = (e: Emb, p: S.Shape): void => {
  e.fabric(S.blob(p, 2), { color: clay, weave: Weave.Felt, puff: 3, lift: 1.1, shadow: 0.8 });
  e.back(S.pts(p[0]!, p[1]!, p[2]!, p[3]!), 0xd9a27c, { w: 1.1, len: 2.4 });
};

/** Striped, and there is only ever the one. */
function sock(e: Emb, c: Rgb, stripe: Rgb): void {
  e.fabric(S.blob(S.pts(-5, 0, 5, 0, 5, 14, 11, 19, 10, 25, 2, 25.6, -4.6, 21, -5, 12), 5), { color: c, weave: Weave.Knit, puff: 5, lift: 0.9, shadow: 0.6, pitch: 0.9 });
  for (const y of [3, 7.4, 11.8]) e.satinPath(S.pts(-4.6, y, 4.6, y), 2.2, stripe, { w: 1.1 });
  e.satin(S.blob(S.pts(6, 17.6, 11, 19.4, 10, 25, 5.6, 25), 4), stripe, 0.4, { w: 1.2 });
}

/** Crumbled earth: a dark mound under a scatter of lumps of every size, with the odd root and pebble. */
function soil(e: Emb, shape: S.Shape, n: number, spill = 1.12): void {
  e.fabric(shape, { color: 0x463a35, weave: Weave.Burlap, puff: 7, lift: 0.9, shadow: 0.75, pitch: 1.5 });
  const b = S.bounds(shape), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, lumps: [number, number, number][] = [];
  for (let i = 0; i < n * 3 && lumps.length < n; i++) {
    const x = cx + (e.rnd() - 0.5) * (b.x1 - b.x0) * spill, y = cy + (e.rnd() - 0.5) * (b.y1 - b.y0) * spill;
    if (!pointInPolygon(cx + (x - cx) / spill, cy + (y - cy) / spill, shape)) continue;
    lumps.push([x, y, e.rnd() < 0.24 ? 2.4 + e.rnd() * 0.9 : 1.2 + e.rnd() * 1.2]);
  }
  lumps.sort((p, q) => p[1] - q[1]);
  for (const [x, y, r] of lumps) e.knot(x, y, r, mix(0x8c7663, 0x4d3f38, clamp01(0.25 + (y - b.y0) / (b.y1 - b.y0) * 0.45 + (e.rnd() - 0.5) * 0.7)), { gloss: 0.06, shadow: 0.6 });
  e.back(S.curve(S.pts(cx - 9, cy - 1, cx - 5, cy + 2, cx - 1, cy + 0.6)), 0xb9a890, { w: 0.9, len: 2 });
  e.bead(cx + 7, cy + 1.6, 1.4, 0x9a94a0, { shadow: 0.5, gloss: 0.5 });
}
/** Heaped round a hole; the front half hides his feet. */
function heap(e: Emb, front: number): void {
  if (front) soil(e, S.blob(S.pts(-25, -6, -17, -3.4, 0, -1.4, 17, -3.4, 25, -6, 22, 3, 10, 7.6, -9, 7.8, -22, 3), 5), 62);
  else {
    soil(e, S.blob(S.pts(-24, 3, -18, -6, -6, -9.4, 8, -9, 19, -5.4, 24, 3, 14, 6, -14, 6), 5), 36);
    e.satin(S.ellipse(0, 3, 17.6, 7), 0x17111a, 0, { w: 1.8, gloss: 0.03, shadow: 0.3 });
  }
}

/** A dandelion leaf: lion's teeth. */
function dentate(e: Emb, hi: Rgb, lo: Rgb): void {
  const up: number[] = [0, 0], dn: number[] = [];
  for (let i = 1; i <= 4; i++) {
    const x = i * 5.6, w = 4.6 * Math.sin((i / 4.6) * Math.PI) + 1.6;
    up.push(x - 1, -x * 0.32 - w * 0.4, x - 3.4, -x * 0.32 - w * 1.25);
    dn.unshift(x - 3.4, -x * 0.32 + w * 0.95, x - 1, -x * 0.32 + w * 0.2);
  }
  up.push(27, -7);
  e.fabric([...up, ...dn], { color: hi, weave: Weave.Felt, puff: 3.4, lift: 0.9, shadow: 0.6 });
  e.back(S.curve(S.pts(1, 0, 13, -4.6, 25, -7)), lo, { w: 1.2 });
}
