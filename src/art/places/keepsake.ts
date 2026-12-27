// What it takes to stand a keepsake on the ground. The pictures themselves are finished (src/art/motifs/keepsakes_a.ts and _b.ts) and are not
// touched: they are taken apart along their own seams, so that a wheel can go round and a lid can come off. Everything that flies about once a
// choice has been made (stuffing, buttons, a paper pattern) is sewn here too.
import type { Atlas, Recipe } from '../../gfx/atlas.ts';
import { hashString } from '../../core/rng.ts';
import { type Rgb, mix, shade } from '../../core/color.ts';
import { clamp01 } from '../../core/math.ts';
import { Emb, type FabricOpts, Kind, Print, STITCH_FLOATS, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { dollHead } from '../doll.ts';
import { figure } from '../figures.ts';
import { MOTIFS } from '../motifs/index.ts';
import { C, edge, felt, ink, pelt, quaver, rounded, wood } from '../motifs/kit.ts';
import { CUTS, DYES, EXTRAS } from './keepsake_parts.ts';
import { GROUNDS, GROUND_RECIPES, GROUND_SCALE } from './keepsake_grounds.ts';

/**
 * Numbers run through a picture in the order it was sewn: each stitch is one, and so is each piece of cloth. A part is some stretches of that.
 * (Where the seams are: run the recipe with an Emb that writes down which line of the source every stitch came from.)
 */
export type Cut = readonly (readonly [from: number, to: number])[];

/** Only some of a recipe, sewn exactly where it always was. */
const cut = (src: Emb, keep: (k: number) => boolean): Recipe => (e) => {
  const F = STITCH_FLOATS;
  if (e.data.length < src.n * F) e.data = new Float32Array(src.n * F);
  let k = 0;
  for (const o of src.ops) {
    if (o.t === 'f') {
      if (keep(k++)) e.ops.push(o);
      continue;
    }
    const start = e.n;
    for (let i = o.start; i < o.start + o.count; i++) if (keep(k++)) e.data.set(src.data.subarray(i * F, (i + 1) * F), e.n++ * F);
    if (e.n > start) e.ops.push({ t: 's', start, count: e.n - start });
  }
};
/** Sewn in other colours. */
const dyed = (r: Recipe, dip: (c: Rgb) => Rgb): Recipe => (e) => {
  r(e);
  for (let i = 0; i < e.n; i++) e.data[i * STITCH_FLOATS + 8] = dip(e.data[i * STITCH_FLOATS + 8]!);
  e.ops = e.ops.map((o) => (o.t === 'f' ? { ...o, o: { ...o.o, color: dip(o.o.color) } } : o));
};
const within = (c: Cut) => (k: number): boolean => c.some(([a, b]) => k >= a && k < b);

let last = '', kept = new Emb();
/** A whole picture. Sewn once however many parts are wanted of it. */
const whole = (id: string): Emb => {
  if (last !== id) {
    kept = new Emb(hashString(`motif/${id}`) & 0xffff);
    MOTIFS[id]?.(kept);
    last = id;
  }
  return kept;
};

// ------------------------------------------------------------------------------------------------ her face

/** The front of her head, in pieces, so that it can turn: she has only the one face, but she can point it at things. */
const MOUTH = 0x9a3b34;
type Feature = 'hair' | 'face' | 'cheekL' | 'cheekR' | 'eyeL' | 'eyeR' | 'mouth' | 'fringe';
/** Where the middle of each of them is, when she is looking straight at you. */
export const FACE = { cheekL: [-10, 6.4], cheekR: [10, 6.4], eyeL: [-6.1, 0.6], eyeR: [6.3, 0.4], mouth: [0, 8.8] } as const;
const feature = (want: Feature): Recipe => (e) => {
  const h = new Emb(hashString('dollL/head') & 0xffff), is: Feature[] = [];
  dollHead(h);
  // They were sewn in this order: hair behind, the face, her cheeks, two buttons, a mouth, the fringe.
  let on: 'hair' | 'cheek' | 'eye' | 'mouth' | 'fringe' = 'hair';
  for (const o of h.ops) {
    if (o.t === 'f') {
      is.push('face');
      on = 'cheek';
      continue;
    }
    for (let i = o.start; i < o.start + o.count; i++) {
      const j = i * STITCH_FLOATS;
      if (h.data[j + 5] === Kind.Button) on = 'eye';
      else if (h.data[j + 8] === MOUTH) on = 'mouth';
      else if (on === 'mouth') on = 'fringe';
      is.push(on === 'cheek' || on === 'eye' ? `${on}${h.data[j]! < 0 ? 'L' : 'R'}` : on);
    }
  }
  cut(h, (k) => is[k] === want)(e);
};

// ------------------------------------------------------------------------------------------------ what flies about

/** A tuft of wadding, pulled off by hand. */
const tuft = (r: number, seed: number): Recipe => (e) => {
  const p = S.blob(Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * 6.283, k = r * (0.8 + 0.34 * Math.sin(seed + i * 2.3)); return [Math.cos(a) * k, Math.sin(a) * k * 0.86]; }).flat(), 5);
  e.fabric(p, { color: 0xf6ecd4, weave: Weave.Felt, puff: r * 0.8, lift: 1, shadow: 0.8, pitch: 1.6 });
  pelt(e, S.offset(p, 1.5), (x, y, q) => shade(0xf6ecd4, -(x + y) * 0.004 + (q - 0.55) * 0.13), () => e.rnd() * 6.283, { w: 2, len: r * 0.85, lie: 1, jitter: 1.4, shadow: 0.35, gloss: 0.12 });
};
/** From everybody's coats. No two the same, and none of them red. */
const BUTTONS: readonly (readonly [Rgb, number, number, Rgb])[] = [[0xe4bf68, 4, 9.4, 0x7a5528], [0xf4e8cf, 2, 8.6, 0x8a6a4a], [0x5c9793, 4, 9, 0xf4e8cf], [0xd4867f, 2, 8.2, 0xf4e8cf], [0x4f78a8, 4, 9.6, 0xf4e8cf], [0xd9a03c, 2, 8.8, 0x6b4433], [0x8d5133, 4, 10.4, 0xf0d48a], [0xb19fc2, 2, 8.4, 0x6a3d61]];

const CLOTHS: readonly FabricOpts[] = [
  { color: 0xf1e2cd, print: Print.Gingham, color2: 0xd4867f, scale: 15 }, { color: 0x4f86b8, weave: Weave.Denim, print: Print.Dots, color2: 0xf4e8cf, scale: 17 },
  { color: 0xf0d48a, print: Print.Florets, color2: 0x86a65a, color3: 0xcf7148, scale: 20 }, { color: 0x5d7a55, print: Print.Plaid, color2: 0xb3c494, color3: 0xdf9f3c, scale: 24 },
];
/** Fifty across, and ready to go on. */
const square = (o: FabricOpts): Recipe => (e) => {
  const p = S.pts(-25, -24, 0, -25.4, 25, -24.4, 24.4, 0, 25.4, 24, 0, 25, -24.6, 24.6, -25.4, 0);
  e.fabric(p, { puff: 6, lift: 0.9, shadow: 1, pitch: 1.7, ...o });
  e.run(S.offset(p, -4.4), 0xf8f0dc, { w: 1.5, len: 3.6, gap: 2.8, closed: true, shadow: 0.2 });
};

/** Tissue paper, printed, and folded so often that it has given up at the corners. */
const pattern = (what: string): Recipe => (e) => {
  const p = S.pts(-31, -39, -2, -41, 30, -38, 32, 0, 29, 39, 0, 37, -30, 40, -32, 2), brown: Rgb = 0x8a6a4a;
  e.fabric(p, { color: 0xecd7a8, weave: Weave.Linen, puff: 1.6, lift: 0.7, shadow: 1, pitch: 0.9 });
  for (const q of [S.pts(-31, -1, 31, 0), S.pts(0, -40, -1, 38)]) { e.back(q, 0xd2b67e, { w: 2.2, len: 9, shadow: 0 }); e.back(q.map((v, i) => v + (i & 1 ? 1.4 : 1.2)), 0xf8ebca, { w: 1.4, len: 9, shadow: 0 }); }
  if (what) return void figure(e, what as Parameters<typeof figure>[1], 0, 0, 20, 0x4f78a8, 2.8);
  // a sleeve, probably
  const s = S.curve(S.pts(-19, -14, -12, -26, 0, -30, 12, -26, 20, -14)), q = [...s, 13, 27, -12, 28];
  e.run(q, brown, { w: 1.9, len: 5, gap: 3, closed: true, shadow: 0 });
  e.back(S.pts(0, -16, 0, 18), brown, { w: 1.5, len: 5, shadow: 0 });
  for (const k of [-1, 1]) { e.line(0, 18, k * 3.4, 13, brown, { w: 1.5, shadow: 0 }); e.line(0, -16, k * 3.4, -11, brown, { w: 1.5, shadow: 0 }); }
  for (const [x, y] of [[-17, 2], [17, 2]] as const) e.satin(S.pts(x - 3, y - 3, x + 3, y, x - 3, y + 3), brown, 1.57, { w: 1.4, shadow: 0 });
};

export const KEEPSAKE_RECIPES: Record<string, Recipe> = {
  ...Object.fromEntries((['hair', 'face', 'cheekL', 'cheekR', 'eyeL', 'eyeR', 'mouth', 'fringe'] as const).map((n) => [`her/${n}`, feature(n)])),
  'keep/tuft0': tuft(12, 1), 'keep/tuft1': tuft(9, 4), 'keep/tuft2': tuft(10.4, 7.4),
  ...Object.fromEntries(BUTTONS.map(([c, h, r, t], i) => [`keep/button${i}`, ((e) => void e.button(0, 0, r, c, h, 0.4 + i, t, { shadow: 1 })) satisfies Recipe])),
  // Nobody at the stall has ever thought to bite one. Somebody has bitten this one.
  'keep/choc': (e) => { e.button(0, 0, 9.4, 0x5e3a26, 4, 0.5, 0x3a2216, { shadow: 1, gloss: 1 }); },
  // Room for one more. Workroom red: it is going on her.
  'keep/heart': (e) => {
    const h = S.heart(0, 0, 26);
    e.fabric(h, { color: 0xd2332e, weave: Weave.Felt, puff: 13, lift: 1.05, shadow: 1, pitch: 1.7 });
    e.run(S.heart(0, 0.4, 21), 0xffc9b0, { w: 2, len: 5, gap: 3.4, closed: true, shadow: 0.2 });
    ink(e, S.curve(S.pts(-17, -9, -13, -15, -7, -15)), 0xf0705f, { w: 3, even: 0.4, shadow: 0 });
  },
  ...Object.fromEntries(CLOTHS.map((o, i) => [`keep/square${i}`, square(o)])),
  // Sewn on, a side at a time; and then gone over again, a little further in.
  ...Object.fromEntries([0, 1, 2, 3].flatMap((i) => [['side', 25, 6], ['twice', 18.4, 5]].map(([n, r, m]) => [`keep/${n}${i}`, ((e) => {
    const c = Math.cos((i * Math.PI) / 2), q = Math.sin((i * Math.PI) / 2), R = r as number, k = m as number;
    for (let j = 0; j < k; j++) {
      const u = (j + 0.5) / k * 2 * R - R, at = (a: number, b: number): [number, number] => [a * c - b * q, a * q + b * c], [x0, y0] = at(u - 1.4, -R - 3.6), [x1, y1] = at(u + 1.4, -R + 3.6);
      e.line(x0, y0, x1, y1, 0xd2332e, { w: 2.3, shadow: 0.7, gloss: 0.7 });
    }
  }) satisfies Recipe]))),
  ...Object.fromEntries(['', 'running', 'cross', 'zigzag', 'snowflake', 'basket', 'star'].map((t) => [`keep/slip.${t}`, pattern(t)])),
  // Something for later, in a twist of paper.
  'keep/twist': (e) => {
    const c: Rgb = 0xcfa36a, p = S.blob(S.pts(-15, -4, -11, -13, 0, -15, 11, -13, 15, -4, 13, 11, 0, 15, -13, 11), 6);
    for (const [a, l] of [[-1.9, 21], [-1.57, 24], [-1.25, 21]] as const) e.satin(S.leaf(0, -11, l, 10, a, 0.75), (_x, _y, r) => shade(c, 0.06 + (r - 0.5) * 0.12), a, { w: 2.2, shadow: 0.7 });
    e.fabric(p, { color: c, weave: Weave.Felt, puff: 9, lift: 1, shadow: 1, pitch: 1.2 });
    for (const q of [S.pts(-9, -8, -10, 2, -7, 11), S.pts(2, -11, 3, 0, 1, 12), S.pts(10, -7, 11, 2, 8, 9)]) ink(e, S.curve(q), shade(c, -0.1), { w: 1.8, even: 0.3, shadow: 0 });
    e.satinPath(S.pts(-7, -12, 7, -12.4), 5, (_x, _y, r) => shade(0x5c9793, (r - 0.5) * 0.08), { w: 1.7, slant: 0.1, shadow: 0.9 });
  },
  // Not red. That is the point of it.
  'keep/reel': (e) => {
    const t = rounded(0x3f8f86, 1.1), end = (y: number): void => { e.fabric(S.ellipse(0, y, 23, 7.4, 0, 30), { color: 0xc49460, weave: Weave.Felt, puff: 5, lift: 1, shadow: 1 }); e.satin(S.ellipse(0, y - 1, 22, 6.6, 0, 28), (x, _y, r) => shade(0xd2a06a, -x * 0.004 + (r - 0.5) * 0.06), 0, { w: 2.1, len: 16, shadow: 0.1 }); };
    end(20);
    const w = S.pts(-17, -16, 17, -16, 18, 16, -18, 16);
    felt(e, w, 0x3f8f86, { puff: 10, shadow: 0.8 });
    for (let y = -15; y < 17; y += 2.3) e.back(S.curve(S.pts(-17.4, y, 0, y + 3.4, 17.4, y)), (x, _y, r) => shade(t(clamp01(0.5 + x / 36)), (r - 0.5) * 0.05), { w: 2.5, len: 9, shadow: 0.2, gloss: 0.9 });
    end(-20);
    e.satin(S.ellipse(0, -21, 5, 2, 0, 14), 0x3a2a26, 0, { w: 1.6, shadow: 0 });
  },
  // Three turns of it, round her topknot, and the end left hanging.
  'keep/turns': (e) => {
    for (const [y, q] of [[-1.7, 5.3], [0.4, 5.8], [2.4, 5.4]] as const) e.satinPath(S.curve(S.pts(-q, y - 0.7, 0, y + 0.8, q, y - 0.7)), 2.3, (x, _y, r) => shade(0x3f8f86, 0.06 - x * 0.012 + (r - 0.5) * 0.08), { w: 1, slant: 0.5, shadow: 0.4, gloss: 0.9 });
    ink(e, S.curve(S.pts(5, 1.4, 8.4, 3.6, 7.4, 8, 9.6, 11)), 0x3f8f86, { w: 1.3, even: 0.8, shadow: 0.5 });
  },
  'keep/puff': (e) => { for (const [x, y, r] of [[0, 0, 8], [-7, 3, 5.4], [6, 4, 6]] as const) e.knot(x, y, r, 0xcabda6, { shadow: 0.4, gloss: 0.05 }); },
  'keep/drop': (e) => void e.line(1.6, -7, -1.6, 7, 0x8fb0c4, { w: 2.2, gloss: 1, shadow: 0.2 }),
  'keep/straw': (e) => { e.line(-10, 1, 2, 0, 0xe6c778, { w: 2.5, shadow: 0.6 }); e.line(2, 0, 11, -3, 0xd3a94f, { w: 2.2, shadow: 0.6 }); },
  'keep/glint': (e) => { for (const [a, l] of [[0, 15], [1.57, 15], [0.785, 7], [2.356, 7]] as const) e.line(-Math.cos(a) * l, -Math.sin(a) * l, Math.cos(a) * l, Math.sin(a) * l, 0xfff0c0, { w: 2.2, shadow: 0, gloss: 1 }); },
  'keep/smoke': (e) => void e.knot(0, 0, 8, 0xd6d0ca, { shadow: 0.5, gloss: 0.1 }),
  'keep/leaf': (e) => { e.satin(S.leaf(-9, 0, 19, 9, 0, 0.45), (_x, y, r) => shade(0x5d7c44, -y * 0.02 + (r - 0.5) * 0.1), 0.6, { w: 2, shadow: 0.7 }); e.back(S.pts(-9, 0, 8, 0), 0x3f5a38, { w: 1.3, len: 5, shadow: 0 }); },
  'keep/earth': (e) => { for (let i = 0; i < 5; i++) e.knot((e.rnd() - 0.5) * 11, (e.rnd() - 0.5) * 9, 2.4 + e.rnd() * 2, shade(0x4d382f, e.rnd() * 0.12), { shadow: 0.7 }); },
  'keep/note': (e) => { quaver(e, -5.4, 8.8, 0.9, C.milk); quaver(e, -4, 10, 0.9, C.ink); },
  'keep/notes': (e) => { quaver(e, -13.4, 8.8, 0.8, C.milk, true); quaver(e, -12, 10, 0.8, C.ink, true); },
  'keep/peg': (e) => { wood(e, S.pts(-4.4, -13, -0.8, -14, -0.6, 13, -5, 13.6), C.biscuit, { grain: 1.57, gap: 3 }); wood(e, S.pts(1, -14, 4.6, -13, 5.2, 13.6, 0.8, 13), 0xd2a06a, { grain: 1.57, gap: 3 }); e.line(-5.4, -3, 5.4, -3, C.pewter, { w: 2.2, gloss: 1, shadow: 0.5 }); },
  // Everywhere that somebody is not standing: cloth with a hole in it. (Cut in from one side, so that it is all one piece.)
  'keep/round': (e) => {
    const R = 100, B = 900, p = S.pts(-B, 0, -B, -B, B, -B, B, B, -B, B, -B, 0, -R, 0);
    for (let i = 63; i >= 0; i--) p.push(Math.cos(Math.PI + (i / 64) * Math.PI * 2) * R, Math.sin(Math.PI + (i / 64) * Math.PI * 2) * R);
    e.fabric(p, { color: 0xffffff, weave: Weave.Felt, puff: 0, shadow: 0 });
  },
  // The harbour, all four steps of it: what the last tide left on the boards.
  'keep/puddle': (e) => {
    const p = S.blob(S.pts(-190, 2, -150, -19, -60, -27, 40, -25, 130, -21, 188, -4, 176, 15, 90, 25, -20, 28, -130, 20), 7);
    e.fabric(p, { color: 0x2b4c5e, weave: Weave.Silk, puff: 7, lift: -0.5, shadow: 0, gloss: 1, pitch: 2 });
    e.satin(p, (x, y, r) => mix(mix(0x3f6f80, 0x1d3648, clamp01((y + 26) / 52)), 0xf0cf96, clamp01(1 - Math.abs(x + 118 + y) / 34) * (r > 0.45 ? 0.8 : 0.1)), 0, { w: 2.8, len: 46, gloss: 1, shadow: 0 });
    for (const q of edge(p, 9)) if (q.ny < 0.2) e.line(q.x - q.tx * 4, q.y - q.ty * 4, q.x + q.tx * 4, q.y + q.ty * 4, 0x8fb0b4, { w: 1.8, shadow: 0, gloss: 1 });
  },
};
/** How finely to sew each of those, where life size will not do. */
const FINE = (n: string): number => (n.startsWith('her/') || n === 'keep/turns' ? 3.2 : n === 'keep/puddle' ? 1 : n === 'keep/round' ? 0.2 : /heart|reel|slip|square/.test(n) ? 1.5 : 1.2);

/** Takes one picture to pieces, sewn finely enough to be looked at `s` times life size. */
export const defineKeepsake = (a: Atlas, id: string, s: number): void => {
  // (Not quite as fine as it will be drawn: the cloth is soft, and there is only so much room on the table.)
  const k = Math.max(1, s * 0.86);
  if (!CUTS[id]) return a.define(`keep/${id}/whole`, (e) => cut(whole(id), () => true)(e), k);
  for (const [n, r] of Object.entries(CUTS[id]!)) {
    const dip = DYES[id]?.[n], some: Recipe = (e) => cut(whole(id), within(r))(e);
    a.define(`keep/${id}/${n}`, dip ? dyed(some, dip) : some, k);
  }
  for (const [n, r] of Object.entries(EXTRAS[id] ?? {})) a.define(`keep/${id}/${n}`, r, k);
};
/** What all of them share: the four places, her face, and everything that flies about. */
export const defineKeepsakes = (a: Atlas): void => {
  for (const [n, r] of Object.entries(KEEPSAKE_RECIPES)) a.define(n, r, FINE(n));
  for (const [n, r] of Object.entries(GROUND_RECIPES)) a.define(n, r, GROUND_SCALE[n] ?? 1);
  for (const g of Object.values(GROUNDS)) for (const [n, r] of Object.entries(g.recipes)) a.define(n, r, g.coarse?.[n] ?? 0.8);
};
