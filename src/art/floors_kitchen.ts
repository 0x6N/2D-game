// The Kitchen floor. Tea towels, oilcloth, lino worn through where people stood, and one window's worth of light.
// Everything on it is something that was left where it was.
import { type Emb, Print, Weave } from './emb.ts';
import * as S from './shape.ts';
import { mix, shade, type Rgb } from '../core/color.ts';
import type { Rng } from '../core/rng.ts';
import type { FloorPalette } from './floors.ts';
import type { Mood } from '../gfx/renderer.ts';

const BLUE: Rgb = 0x5f86ad, CREAM: Rgb = 0xf0e8d4, STEEL: Rgb = 0xaeb9c6, GREEN: Rgb = 0x7d9a6c, BROWN: Rgb = 0x9a7a5a, GOLD: Rgb = 0xd9b060;
const calm = { gloss: 0.35, shadow: 0.35 }, flat = { gloss: 0.2, shadow: 0.15 };

/** Draws around (x,y), turned by `a`. */
const at = (x: number, y: number, a = 0, s = 1) => (p: S.Shape): S.Shape => S.xf(p, { x, y, rot: a, s });

/** January's one flower. */
export const snowdrop = (e: Emb, x: number, y: number, h: number, lean: number): void => {
  const tx = x + lean, ty = y - h, hx = tx + Math.sign(lean || 1) * h * 0.2, hy = ty + h * 0.16;
  e.satin(S.leaf(x - 1, y, h * 0.86, h * 0.17, -Math.PI / 2 - lean * 0.03 - 0.2, 0.4), 0x7f9d78, 1.3, { w: 1.2, ...calm });
  e.satin(S.leaf(x + 1.6, y, h * 0.7, h * 0.15, -Math.PI / 2 + 0.3, 0.4), 0x92ae86, 1.7, { w: 1.2, ...calm });
  e.stem(S.curve(S.pts(x, y, x + lean * 0.2, y - h * 0.55, tx, ty, hx, hy - h * 0.02)), 0x86a27c, { w: 1.2, ...calm });
  for (const a of [2.05, 1.1, 1.57]) e.satin(S.leaf(hx, hy, h * 0.42, h * 0.22, a, 0.6), a === 1.57 ? 0xffffff : 0xe9eef2, a, { w: 1.1, gloss: 0.5, shadow: 0.4 });
  e.knot(hx, hy, h * 0.062, 0x8fae7a, { shadow: 0.2 });
  e.line(hx - 1, hy + h * 0.3, hx + 1, hy + h * 0.3, 0x8fae7a, { w: 0.9, shadow: 0 });
};

const spoon = (e: Emb, x: number, y: number, a: number, s: number): void => {
  const X = at(x, y, a, s);
  e.satinPath(X(S.pts(-14, 0, 7, 0)), 2.1 * s, STEEL, { w: 1.1, gloss: 0.9, shadow: 0.5 });
  e.satin(X(S.ellipse(12, 0, 6.6, 4.3)), (_x, _y, r) => shade(0xbec8d3, (r - 0.5) * 0.08), a + 1.57, { w: 1.2, gloss: 1, shadow: 0.5 });
  e.stem(X(S.ellipse(12, 0, 4.4, 2.6)), 0x8793a2, { w: 0.8, closed: true, shadow: 0 });
  e.satinPath(X(S.pts(-16, 0, -11, 0)), 3.6 * s, STEEL, { w: 1.1, gloss: 0.9, shadow: 0.4 });
};
const fork = (e: Emb, x: number, y: number, a: number, s: number): void => {
  const X = at(x, y, a, s);
  e.satinPath(X(S.pts(-15, 0, 6, 0)), 2.1 * s, STEEL, { w: 1.1, gloss: 0.9, shadow: 0.5 });
  e.satinPath(X(S.curve(S.pts(17, -3.6, 9, -3.6, 6, 0, 9, 3.6, 17, 3.6))), 1.5 * s, STEEL, { w: 1, gloss: 0.9, shadow: 0.4 });
  e.satinPath(X(S.pts(6, 0, 17.6, 0)), 1.5 * s, STEEL, { w: 1, gloss: 0.9, shadow: 0.4 });
};
/** Someone put a cup down here and did not use a saucer. */
const teaRing = (e: Emb, x: number, y: number, r: number, rng: Rng): void => {
  const a = rng.angle();
  e.back(S.arc(x, y, r, r * 0.94, a, a + 5.3, 34), (_x, _y, q) => mix(0xb08a5e, 0xcdb084, q), { w: 1.5, ...flat });
  e.run(S.arc(x, y, r - 2.6, (r - 2.6) * 0.94, a + 0.5, a + 3.6, 24), 0xcdb084, { w: 1, ...flat });
  if (rng.chance(0.5)) e.knot(x + Math.cos(a - 0.4) * (r + 5), y + Math.sin(a - 0.4) * (r + 5), 1.7, 0xb08a5e, flat);
};
const teacup = (e: Emb, x: number, y: number, rng: Rng): void => {
  const c = rng.pick([0xf4eee0, 0xdfe7ea, 0xf0e2c4]);
  e.satin(S.ellipse(x, y + 9, 16, 5), shade(c, -0.05), 0, { w: 1.6, ...calm });
  e.fabric(S.blob(S.pts(x - 11, y - 7, x + 11, y - 7, x + 9, y + 4, x + 4, y + 9, x - 4, y + 9, x - 9, y + 4), 5), { color: c, weave: Weave.Silk, puff: 6, lift: 0.9, shadow: 0.45, gloss: 0.8, pitch: 1.3 });
  e.satinPath(S.curve(S.pts(x + 10, y - 4, x + 17, y - 4, x + 16, y + 3, x + 8, y + 4)), 2.6, c, { w: 1.2, ...calm });
  e.satin(S.ellipse(x, y - 6.6, 10, 2.7), 0xa9713f, 0, { w: 1.2, ...flat });
  e.stem(S.ellipse(x, y - 6.8, 11, 3.2, 0, 24), BLUE, { w: 1.2, closed: true, ...flat });
  e.flower(x - 1, y + 2, 4, rng.pick([0x7f9fc4, 0xd9a0a0, 0xe0b862]), CREAM, 5, { w: 1, ...flat });
  for (const k of [-3.4, 3]) e.stem(S.curve(S.pts(x + k, y - 11, x + k + 2.6, y - 15, x + k - 1.4, y - 19, x + k + 1.6, y - 24)), 0xf8f3e8, { w: 1.1, ...flat });
};
const egg = (e: Emb, x: number, y: number): void => {
  e.fabric(S.blob(S.pts(x - 7, y + 3, x + 7, y + 3, x + 4, y + 11, x + 7, y + 15, x - 7, y + 15, x - 4, y + 11), 4), { color: 0x7fa3bd, weave: Weave.Silk, puff: 4, lift: 0.9, shadow: 0.45, gloss: 0.7 });
  e.satin(S.blob(S.pts(x - 7, y + 3, x - 5.6, y - 6, x, y - 10, x + 5.6, y - 6, x + 7, y + 3, x, y + 6), 5), (_x, py, r) => shade(mix(0xf0d2a8, 0xd9ae7c, (py - y + 10) / 16), (r - 0.5) * 0.04), 0.2, { w: 1.4, ...calm });
  e.back(S.pts(x - 5.4, y - 4, x - 2, y - 6.4, x + 0.6, y - 3.6, x + 3, y - 6, x + 5.4, y - 4), 0x9a7048, { w: 0.9, len: 2, ...flat });
  spoon(e, x + 18, y + 9, -1.2, 0.7);
};
const jug = (e: Emb, x: number, y: number): void => {
  e.fabric(S.blob(S.pts(x - 9, y - 9, x - 12, y - 12, x + 8, y - 11, x + 9, y + 2, x + 11, y + 9, x + 6, y + 15, x - 6, y + 15, x - 11, y + 9, x - 8, y), 5), { color: 0xeee6d4, weave: Weave.Silk, puff: 7, lift: 0.9, shadow: 0.45, gloss: 0.8, pitch: 1.3 });
  e.satinPath(S.curve(S.pts(x + 8, y - 8, x + 17, y - 6, x + 16, y + 5, x + 9, y + 7)), 2.8, 0xe6dcc6, { w: 1.2, ...calm });
  for (const k of [3, 6.4]) e.stem(S.curve(S.pts(x - 10, y + k, x, y + k + 1.8, x + 10, y + k)), BLUE, { w: 1.2, ...flat });
  for (const [a, l] of [[-5, 17], [0, 21], [5, 18]] as const) snowdrop(e, x + a, y - 9, l, a * 1.1 + 0.6);
};
/** The same small brown bird, on a tile. */
const tile = (e: Emb, x: number, y: number, rng: Rng): void => {
  const X = at(x, y, rng.spread(0.06)), k = rng.int(0, 3);
  e.fabric(X(S.rect(-16, -16, 32, 32, 2)), { color: 0xe9eae4, weave: Weave.Silk, puff: 5, lift: 0.7, shadow: 0.35, gloss: 0.8, pitch: 1.6 });
  e.stem(X(S.rect(-13.4, -13.4, 26.8, 26.8, 1)), 0x86a5c4, { w: 1, closed: true, ...flat });
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) e.satin(X(S.leaf(a * 12, b * 12, 6, 3, Math.atan2(-b, -a))), 0x86a5c4, 0.4, { w: 0.9, ...flat });
  if (k === 0) {
    e.satin(X(S.blob(S.pts(-6, 1, -2, -4, 4, -5, 6, -2, 2, 3, -3, 4), 5)), BLUE, 0.4, { w: 1.1, ...flat });
    e.satin(X(S.pts(-5, 1, -11, 3, -9.6, 5.4, -4, 3.6)), 0x4a6d95, 0.2, { w: 1, ...flat });
    e.line(...(X(S.pts(6, -3, 9, -2.4)) as [number, number, number, number]), 0x4a6d95, { w: 1, shadow: 0 });
  } else if (k === 1) {
    e.satin(X(S.pts(-7, 5, -7, -3, 0, -9, 7, -3, 7, 5)), 0x7f9fc0, 0, { w: 1.2, ...flat });
    e.satin(X(S.rect(-1.6, -0.6, 3.6, 5.6)), 0xf0d492, 0, { w: 1, shadow: 0 });
    e.stem(X(S.curve(S.pts(4, -7, 5.6, -10, 3.6, -12))), 0x86a5c4, { w: 0.9, shadow: 0 });
  } else if (k === 2) e.flower(x, y, 9, 0x7f9fc0, 0xf0d492, 6, { w: 1.2, ...flat });
  else {
    e.satinPath(X(S.curve(S.pts(-8, 4, 0, 7, 8, 4))), 3, BLUE, { w: 1.1, ...flat });
    e.satin(X(S.pts(-1, 3, -1, -9, 8, 1)), 0x9db8d2, 0.3, { w: 1.1, ...flat });
    e.satin(X(S.pts(-2.4, 2, -2.4, -6, -7, 1.4)), 0x86a5c4, -0.3, { w: 1.1, ...flat });
  }
};
/** A place laid. Nobody has sat at it. */
const place = (e: Emb, x: number, y: number, rng: Rng): void => {
  const a = rng.spread(0.12), X = at(x, y, a);
  e.satinPath(S.ellipse(x, y, 25, 23.4, a, 44), 6, (_x, _y, r) => shade(0xf2ebda, (r - 0.5) * 0.04), { w: 1.8, closed: true, gloss: 0.7, shadow: 0.4 });
  e.stem(S.ellipse(x, y, 26.6, 25, a, 44), BLUE, { w: 1.4, closed: true, ...flat });
  e.back(S.ellipse(x, y, 20.6, 19.2, a, 40), 0x9db4cc, { w: 1, closed: true, ...flat });
  for (let i = 0; i < 6; i++) {
    const b = a + (i / 6) * 6.283;
    e.satin(S.leaf(x + Math.cos(b) * 7, y + Math.sin(b) * 6.6, 8, 3.4, b), i % 2 ? 0x86a5c4 : 0x9db4cc, b + 0.5, { w: 1, ...flat });
  }
  const f = X(S.pts(-39, 2)), k = X(S.pts(39, 2));
  fork(e, f[0]!, f[1]!, a - Math.PI / 2, 1.15);
  e.satinPath(at(k[0]!, k[1]!, a)(S.pts(0, 17, 0, 3)), 3.4, STEEL, { w: 1.1, gloss: 0.9, shadow: 0.5 });
  e.satin(at(k[0]!, k[1]!, a)(S.pts(-2, 3, 2, 3, 2, -14, -0.4, -18, -2, -13)), 0xc3ccd6, a + 0.2, { w: 1.2, gloss: 1, shadow: 0.5 });
};
const crumbs = (e: Emb, x: number, y: number, rng: Rng): void => {
  for (let i = 0; i < 9; i++) e.knot(x + rng.spread(20), y + rng.spread(14), 0.9 + rng.next() * 1.1, rng.pick([0xc99a5e, 0xe0bd86, 0xa87c4c]), flat);
  if (rng.chance(0.5)) {
    // A crust she did not want.
    e.paint(S.blob(S.pts(x - 11, y - 3, x - 2, y - 8, x + 9, y - 6, x + 6, y, x - 3, y - 1, x - 8, y + 3), 5), (_x, _y, r) => mix(0xd9ae72, 0x9c6f42, r), () => -0.3, { w: 1.5, len: 5, ...calm });
  }
};
/** Pie funnel: a blackbird with its mouth open. */
const funnel = (e: Emb, x: number, y: number): void => {
  e.satin(S.blob(S.pts(x - 7, y + 10, x - 5, y - 3, x - 1, y - 9, x + 4, y - 8, x + 5, y, x + 7, y + 10), 5), 0x4a4656, 0.2, { w: 1.4, ...calm });
  e.satin(S.pts(x + 3, y - 9, x + 10, y - 13, x + 5, y - 6), GOLD, 0.3, { w: 1, ...flat });
  e.satin(S.pts(x + 4, y - 7, x + 11, y - 6.6, x + 5, y - 4), GOLD, 0.1, { w: 1, ...flat });
  e.knot(x + 1.4, y - 7, 0.9, CREAM, { shadow: 0 });
};
const matches = (e: Emb, x: number, y: number, rng: Rng): void => {
  for (let i = 0; i < 4; i++) {
    const a = rng.angle(), px = x + rng.spread(11), py = y + rng.spread(9);
    e.line(px, py, px + Math.cos(a) * 11, py + Math.sin(a) * 11, 0xdcc094, { w: 1.5, ...calm });
    e.knot(px + Math.cos(a) * 11.6, py + Math.sin(a) * 11.6, 1.2, 0x3c3640, flat);
  }
};
const mitten = (e: Emb, x: number, y: number): void => {
  // Just the one, by the door, still the shape of a hand.
  e.fabric(S.blob(S.pts(x - 7, y + 9, x - 8, y - 4, x - 3, y - 11, x + 4, y - 9, x + 6, y - 1, x + 11, y - 5, x + 13, y - 1, x + 7, y + 9), 5), { color: 0x6f9a9c, weave: Weave.Knit, puff: 6, lift: 0.9, shadow: 0.45, pitch: 1.25 });
  e.fabric(S.rect(x - 7.4, y + 7, 14.4, 6, 2), { color: 0xe6dcc4, weave: Weave.Corduroy, puff: 2, lift: 0.8, shadow: 0.3, pitch: 0.9 });
};

export const KITCHEN_FLOOR: FloorPalette = {
  ground: [
    // Nothing paler than a tea towel that has been used: white chalk has to show on all of it.
    // the good tea towel
    { color: 0xd0bf92, print: Print.Gingham, color2: 0x8ba574, scale: 30 },
    // lino, laid in the year of the flood
    { color: 0x97a876, weave: Weave.Felt, print: Print.Checks, color2: 0xc9b980, scale: 40 },
    // glass-cloth stripe
    { color: 0xcdbd90, print: Print.Stripes, color2: 0xc0ae7e, color3: 0xc7964a, scale: 54 },
    // oilcloth with a sprig on it
    { color: 0xd1aa52, weave: Weave.Leather, print: Print.Florets, color2: 0x7c9a5c, color3: 0xf0e2b6, scale: 36 },
    // washed so often it has forgotten what colour it was
    { color: 0x93a988 },
  ],
  accent: [
    { color: 0x5a84a4, print: Print.Dots, color2: 0xccd3c6, scale: 15 },
    { color: 0xc3933c, print: Print.Gingham, color2: 0xdabd7a, scale: 16 },
    { color: 0xb8937a, print: Print.Stripes, color2: 0xcab49a, color3: 0x8d6a56, scale: 18 },
    { color: 0x728e70, print: Print.Plaid, color2: 0xa1b390, color3: 0xcbb372, scale: 22 },
  ],
  binding: { color: 0xa87f3a, weave: Weave.Silk },
  quilting: 0xfaf5e8,
  scatterCount: 54,
  scatter: (e, x, y, r) => {
    const k = r.next();
    if (k < 0.24) for (let i = 0, m = r.int(1, 3); i < m; i++) snowdrop(e, x + (i - (m - 1) / 2) * 11 + r.spread(3), y + 9 + r.spread(4), r.range(17, 25), r.spread(6) + (r.chance(0.5) ? 3 : -3));
    else if (k < 0.34) crumbs(e, x, y, r);
    else if (k < 0.44) teaRing(e, x, y, r.range(12, 16), r);
    else if (k < 0.51) spoon(e, x, y, r.angle(), r.range(0.8, 1.05));
    else if (k < 0.56) fork(e, x, y, r.angle(), r.range(0.8, 1));
    else if (k < 0.63) teacup(e, x, y, r);
    else if (k < 0.72) tile(e, x, y, r);
    else if (k < 0.76) place(e, x, y, r);
    else if (k < 0.82) egg(e, x, y);
    else if (k < 0.86) jug(e, x, y);
    else if (k < 0.89) funnel(e, x, y);
    else if (k < 0.93) matches(e, x, y, r);
    else if (k < 0.95) mitten(e, x, y);
    else for (let i = 0; i < 6; i++) e.knot(x + r.spread(20), y + r.spread(15), 1.5, r.pick([0x9ab87e, 0x86a868]), flat); // peas
    void GREEN;
    void BROWN;
  },
};

/** One cold window, and whatever you can keep alight. */
export const KITCHEN_MOOD: Mood = {
  ambient: 0x86a2b6, ambientK: 0.66, key: 0xe4ebf6, keyK: 0.74, keyDir: [-0.66, -0.5, 0.56],
  void0: 0x070c1a, void1: 0x152238, lift: [0, 0.002, 0.012], gain: [1.01, 1, 1.02], sat: 1.06, contrast: 1.06, vignette: 0.42, bloom: 0.38,
};
