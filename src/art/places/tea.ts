// A cup of tea the size of a bath, four times over: one in each part of the quilt, and none of them hers.
//  - The garden: the good china, out on the grass. Somebody small was giving a party.
//  - The harbour: the lid of a flask. Somebody stood here with a towel for forty minutes, and cannot swim.
//  - The theatre: a chipped mug, and lipstick on it.
//  - The kitchen: cream, with a blue line, in the ring it has always been put down in.
// And the biscuit tin, which has been at all four.
//
// Units are the scene's own. A cup's (0,0) is the middle of its mouth; `h` below that, it stands on something. The lamp is at the top left.
import { type Emb, Print, Weave, crop } from '../emb.ts';
import * as S from '../shape.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { TAU, clamp01, lerp, smoothstep } from '../../core/math.ts';
import { hash1 } from '../../core/rng.ts';
import { C, band, felt, ink, put, rounded, tube, warp } from '../motifs/kit.ts';
import { DOLL, dollBody } from '../doll.ts';
import { wearing } from '../coats.ts';

export type TeaPlace = 'garden' | 'harbour' | 'theatre' | 'kitchen';

// ------------------------------------------------------------------------------------------------ things thrown on a wheel

/** What the light does to a glaze: where it falls, the pot itself, where it does not, and what the far edge picks up from the room. */
interface Glaze {
  lit: Rgb;
  body: Rgb;
  lee: Rgb;
  rim: Rgb;
}
/** Which way shadows lie on the table, for every unit a thing is tall; and how dark. */
export const CAST: Record<TeaPlace, readonly [x: number, y: number, dark: number]> = { garden: [1.05, 0.2, 0.42], harbour: [-0.14, 0.6, 0.5], theatre: [-0.1, 0.42, 0.34], kitchen: [0.72, 0.34, 0.46] };
export interface Ware {
  /** The mouth, across and front to back. */
  rx: number;
  ry: number;
  h: number;
  /** Half its width, `v` of the way down from the rim. */
  half: (v: number) => number;
  /** How thick it is at the lip. */
  lip: number;
  glaze: Glaze;
  /** From the edge of the tea to the deep of it. */
  tea: readonly [Rgb, Rgb, Rgb];
}

/** A point on the outside: `u` -1 to 1 across the front, `v` from rim to foot. */
export const on = (w: Ware, u: number, v: number): [number, number] => {
  const a = w.half(v);
  return [u * a, w.h * v + Math.sqrt(Math.max(0, 1 - u * u)) * a * lerp(w.ry / w.rx, 0.4, v)];
};
/** A line round the outside at one height, or wandering. */
const round = (w: Ware, v: number | ((u: number) => number), u0 = -0.998, u1 = 0.998, n = 40): S.Shape => {
  const p: S.Shape = [];
  for (let i = 0; i <= n; i++) {
    const u = Math.sin(lerp(Math.asin(u0), Math.asin(u1), i / n));
    p.push(...on(w, u, typeof v === 'number' ? v : v(u)));
  }
  return p;
};
const wall = (w: Ware): S.Shape => {
  const p: S.Shape = [], n = 12;
  for (let i = 0; i <= n; i++) p.push(-w.half(i / n), w.h * (i / n));
  p.push(...S.arc(0, w.h, w.half(1), w.half(1) * 0.4, Math.PI * 0.96, Math.PI * 0.04, 14));
  for (let i = n; i >= 0; i--) p.push(w.half(i / n), w.h * (i / n));
  p.push(...S.arc(0, 0, w.rx, w.ry, 0.05, Math.PI - 0.05, 28));
  return p;
};
/** Light from the left: a broad shine, a long way round into shade, and the colour of the room along the far edge. */
const glazed = (g: Glaze) => (u: number, v: number, r: number): Rgb => {
  let c = mix(g.body, g.lit, 0.95 * Math.exp(-(((u + 0.45) / 0.34) ** 2)) * (1 - 0.55 * v));
  c = mix(c, g.lee, 0.9 * smoothstep(-0.05, 0.86, u + (r - 0.5) * 0.12));
  c = mix(c, g.lee, 0.6 * smoothstep(-0.78, -1, u));
  c = mix(c, g.rim, 0.75 * smoothstep(0.84, 0.99, u));
  return shade(c, -0.13 * smoothstep(0.5, 1, v) + (r - 0.5) * 0.035);
};
/** How far a thread goes on under the start of the next. (The end of one, seen, is a dark speck; and a cup covered in those wants a shave.) */
const RUN = 7;
/** Level threads across anything round, `edge` being half its width at each height. */
const across = (e: Emb, y0: number, y1: number, edge: (y: number) => number, c: (x: number, y: number, r: number) => Rgb, w: number, len: number): void => {
  for (let y = y0 + w * 0.4; y < y1; y += w * 0.8) {
    const a = edge(y);
    if (a < w) continue;
    for (let x = -a; x < a; ) {
      const l = len * (0.65 + 0.7 * e.rnd()), x1 = a - x - l < len * 0.35 ? a : x + l;
      e.line(x, y, Math.min(a, x1 + RUN), y, c((x + x1) / 2, y, e.rnd()), { w, gloss: 0.95, shadow: 0.12 });
      x = x1;
    }
  }
};
/** Threads laid down the outside from lip to foot, which is what makes it round. */
const thrown = (e: Emb, w: Ware, tone: (u: number, v: number, r: number) => Rgb): void => {
  const th = 2.7, n = Math.round((2 * w.rx) / (th * 0.8)), parts = 3;
  for (let i = 0; i <= n; i++) {
    const u = -1 + (2 * i) / n;
    let v = 0;
    for (let k = 0; k < parts; k++) {
      const next = k === parts - 1 ? 1 : (k + 1 + (e.rnd() - 0.5) * 0.8) / parts, [x0, y0] = on(w, u, v), [x1, y1] = on(w, u, next), r = e.rnd();
      const [xe, ye] = k === parts - 1 ? [x1, y1] : on(w, u, next + RUN / w.h);
      e.line(x0, y0, xe, ye, tone(u, (v + next) / 2, r), { w: th, gloss: 0.95, shadow: 0.12, twist: 0.35 });
      v = next;
    }
  }
};
/** The lip: short stitches from the outside in. The `near` side of it goes on the front of the cup, the far side on the back. */
const lip = (e: Emb, w: Ware, near: boolean, c: (a: number) => Rgb): void => {
  const n = Math.round((Math.PI * w.rx * 0.82) / 2.1), t = w.lip;
  for (let i = 0; i <= n; i++) {
    const a = near ? (i / n) * Math.PI : Math.PI + (i / n) * Math.PI, x = Math.cos(a), y = Math.sin(a), k = 1 - 0.35 * Math.abs(x);
    e.line(x * (w.rx + 1), y * (w.ry + 1), x * (w.rx - t), y * (w.ry - t * k), shade(c(a), (e.rnd() - 0.5) * 0.04), { w: 2.5, gloss: 1, shadow: near ? 0.5 : 0.25 });
  }
};
/** A saucer from a little above. `well`: how much of it is flat; `scallops`: how many, for a good one; `line`: what goes round the edge. */
const saucer = (e: Emb, rx: number, ry: number, g: Glaze, well: number, scallops = 0, line?: Rgb): void => {
  const out = (k: number, n = 60): S.Shape => {
    const p: S.Shape = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, q = k * (1 + (scallops ? 0.026 * Math.abs(Math.sin((a * scallops) / 2)) - 0.013 : 0));
      p.push(Math.cos(a) * rx * q, Math.sin(a) * ry * q);
    }
    return p;
  };
  // its own thickness, underneath
  e.fabric(out(1).map((v, i) => v + (i & 1 ? 7 : 0)), { color: shade(g.lee, -0.14), weave: Weave.Silk, puff: 5, shadow: 1 });
  felt(e, out(1), g.body, { puff: 10, shadow: 0.2 });
  const lobe = (y: number): number => { const v = Math.max(-1, Math.min(1, y / ry)), a = Math.asin(v), q = 1 + (scallops ? 0.026 * Math.abs(Math.sin((a * scallops) / 2)) - 0.013 : 0); return rx * q * Math.sqrt(Math.max(0, 1 - (v / q) ** 2)); };
  across(e, -ry, ry, lobe, (x, y, r) => {
    const px = x / rx, py = y / ry, d = Math.hypot(px, py), a = Math.atan2(py, px), slope = Math.cos(a - 3.75);
    // The rim of a saucer slopes in: the side away from the light is the side it falls on.
    let c = d > well ? mix(g.body, slope < 0 ? g.lit : g.lee, Math.abs(slope) * 0.55 * smoothstep(well, well + 0.12, d)) : mix(g.body, g.lee, 0.28 + 0.2 * px);
    if (d > 0.95) c = mix(c, g.lit, 0.35);
    return shade(c, (r - 0.5) * 0.035 - 0.06 * Math.exp(-(((d - well) / 0.035) ** 2)));
  }, 3, 64);
  ink(e, S.ellipse(0, 1.5, rx * well, ry * well, 0, 44), shade(g.lee, 0.02), { w: 2.6, closed: true, even: 0.35, shadow: 0 });
  ink(e, S.ellipse(0, 4.5, rx * well * 0.985, ry * well * 0.985, 0, 44), g.lit, { w: 1.8, closed: true, even: 0.2, shadow: 0 });
  if (line !== undefined) ink(e, out(0.965, 72), line, { w: 2.8, closed: true, even: 0.75, shadow: 0, gloss: 1 });
};

// ------------------------------------------------------------------------------------------------ the four of them

const GLAZE: Record<TeaPlace, Glaze> = {
  garden: { lit: 0xfff3dc, body: 0xf6e6d2, lee: 0xb49dad, rim: 0xc7a3b8 },
  harbour: { lit: 0xa9d2bf, body: 0x5f9c8d, lee: 0x2c5a5d, rim: 0x7fb3a8 },
  theatre: { lit: 0xfbf0dc, body: 0xe6d8c4, lee: 0x9c8494, rim: 0xe0a56a },
  kitchen: { lit: 0xfff4dc, body: 0xf0e4cc, lee: 0xa2887c, rim: 0x8c87a4 },
};
const TEA: Record<TeaPlace, readonly [Rgb, Rgb, Rgb]> = {
  garden: [0xe0a468, 0xb87540, 0x9a5a30],
  harbour: [0xc98440, 0x9a5524, 0x74390f],
  theatre: [0xb8743a, 0x7f441d, 0x5c2e14],
  kitchen: [0xd0904c, 0xa0602c, 0x7a441c],
};
export const WARE: Record<TeaPlace, Ware> = {
  garden: { rx: 142, ry: 50, h: 118, half: (v) => 54 + 82 * Math.max(0, 1 - v ** 2.5) ** 0.75 + 6 * Math.exp(-v * 9), lip: 4.4, glaze: GLAZE.garden, tea: TEA.garden },
  harbour: { rx: 118, ry: 42, h: 134, half: (v) => 118 - 13 * v - 9 * smoothstep(0.93, 1, v), lip: 7, glaze: GLAZE.harbour, tea: TEA.harbour },
  theatre: { rx: 116, ry: 41, h: 142, half: (v) => 116 - 5 * v - 9 * smoothstep(0.92, 1, v), lip: 9, glaze: GLAZE.theatre, tea: TEA.theatre },
  kitchen: { rx: 142, ry: 50, h: 116, half: (v) => 58 + 84 * Math.max(0, 1 - v ** 3.1) ** 0.7, lip: 6, glaze: GLAZE.kitchen, tea: TEA.kitchen },
};

/** Inside, all the way down: what there is to see when it has been drunk. */
const inside = (p: TeaPlace): Recipe => (e) => {
  const w = WARE[p], g = w.glaze, lining = p === 'harbour' ? { lit: 0xf4ead2, body: 0xdccfb4, lee: 0x8f8a86, rim: 0xb9b8a8 } : g;
  e.fabric(S.ellipse(0, 0, w.rx, w.ry, 0, 44), { color: shade(lining.lee, -0.06), weave: Weave.Silk, puff: 0, shadow: 0.4 });
  across(e, 1 - w.ry, w.ry - 1, (y) => (w.rx - 1) * Math.sqrt(Math.max(0, 1 - (y / (w.ry - 1)) ** 2)), (x, y, r) => {
    const u = x / w.rx, d = (y + Math.sqrt(Math.max(0, 1 - u * u)) * w.ry) / w.ry;
    // The light comes in over the near-left lip and lands on the far right.
    let c = mix(lining.lee, lining.body, clamp01(0.45 + u * 0.75));
    c = mix(c, lining.lit, 0.7 * Math.exp(-(((u - 0.5) / 0.3) ** 2)) * clamp01(1.1 - d));
    // Where the tea has been.
    c = mix(c, w.tea[1], 0.62 * Math.exp(-(((d - 0.3 + (r - 0.5) * 0.04) / 0.045) ** 2)) + 0.14 * smoothstep(0.3, 1.2, d));
    return shade(c, -0.16 * smoothstep(0.5, 1.9, d) + (r - 0.5) * 0.04);
  }, 2.7, 52);
  const far = (a: number): Rgb => mix(lining.lit, lining.body, 0.3 + 0.4 * Math.abs(Math.cos(a)));
  lip(e, w, false, p === 'harbour' ? far : (a) => (p === 'garden' ? mix(0xd9a766, 0xb98448, 0.5 + 0.5 * Math.cos(a)) : far(a)));
};

/** How far below the lip the tea comes when nobody has started it, and how much of the width it fills. */
export const FULL = 9, INNER = 0.955;
/** She sits a little behind the middle. The tea in front of her is another sprite: the same threads, from there forwards. */
export const SEAT = -12;
const brew = (p: TeaPlace, front: boolean): Recipe => (e) => {
  const w = WARE[p], rx = w.rx * INNER, ry = w.ry * INNER, tone = ramp([[0, w.tea[2]], [0.62, w.tea[1]], [0.9, w.tea[0]], [1, shade(w.tea[0], 0.05)]]), th = 2.3;
  let row = 0;
  if (!front) e.fabric(S.ellipse(0, 0, rx, ry, 0, 44), { color: w.tea[1], weave: Weave.Silk, puff: 0, shadow: 0.35 });
  for (let y = -ry + th * 0.5; y < ry; y += th * 0.8, row++) {
    if (front && y < SEAT) continue;
    const a = rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2));
    // The same threads in the same places, whichever of the two this is: hence no dice but these.
    let k = 0;
    for (let x = -a; x < a - 1; k++) {
      const h1 = hash1(row * 131 + k * 17), h2 = hash1(row * 57 + k * 29 + 5), x1 = Math.min(a, x + 34 + h1 * 40), m = (x + x1) / 2;
      const d = Math.hypot(m / rx, y / ry), shine = 0.55 * Math.exp(-(((m + rx * 0.5) / (rx * 0.2)) ** 2) - ((y + ry * 0.3) / (ry * 0.36)) ** 2);
      const c = shade(mix(tone(d), 0xffe2b0, shine * (h2 > 0.35 ? 1 : 0.2)), (h1 - 0.5) * 0.05 - 0.05 * smoothstep(0.1, -0.9, y / ry));
      e.line(x, y, Math.min(a, x1 + RUN), y, c, { w: th, gloss: 1, shadow: 0.05, twist: 0.3 });
      x = x1;
    }
  }
};

/** A dog-rose, as painted on the good china: five petals that do not quite meet. */
export const rose = (e: Emb, x: number, y: number, r: number, k = 1): void => {
  for (let i = 0; i < 5; i++) {
    const a = -1.3 + (i / 5) * TAU, l = S.leaf(x + Math.cos(a) * r * 0.16, y + Math.sin(a) * r * 0.16 * k, r, r * 0.98, Math.atan2(Math.sin(a) * k, Math.cos(a)), 0.66);
    e.satin(l, (px, py, q) => shade(mix(0xf5d3c4, 0xcf7f86, clamp01(Math.hypot(px - x, py - y) / r - 0.1 + (q - 0.5) * 0.3)), (q - 0.5) * 0.04), a, { w: 1.9, gloss: 0.7, shadow: 0.3 });
  }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; e.line(x, y, x + Math.cos(a) * r * 0.34, y + Math.sin(a) * r * 0.34 * k, 0xd9a03c, { w: 1.4, shadow: 0.1 }); }
  e.knot(x, y, r * 0.15, 0xb98a34);
};
const leaves = (e: Emb, x: number, y: number, l: number, as: readonly number[]): void => {
  as.forEach((a, i) => void e.satin(S.leaf(x, y, l * (i % 2 ? 0.8 : 1), l * 0.4, a, 0.45), (_x, _y, r) => shade(i % 2 ? 0x8aa56a : 0x6b8b5b, (r - 0.5) * 0.06), a + 0.6, { w: 1.7, gloss: 0.5, shadow: 0.25 }));
};
/** A window, in a glaze. */
const glint = (e: Emb, w: Ware, u0: number, v0: number, c: Rgb = 0xffffff): void => {
  for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) {
    const u = u0 + (i + (i > 2 ? 0.7 : 0)) * 0.018, a = on(w, u, v0 + j * 0.13), b = on(w, u + 0.004, v0 + 0.11 + j * 0.13);
    e.line(...a, ...b, c, { w: 2.2, gloss: 1, shadow: 0 });
  }
};
/** The mug as it was sold: which is still how it looks from behind. */
const mug: Recipe = (e) => {
  const w = WARE.theatre, tone = glazed(w.glaze);
  felt(e, wall(w), w.glaze.body, { weave: Weave.Silk, puff: 26, shadow: 1 });
  thrown(e, w, tone);
  // Two bands, half worn off by washing-up.
  for (const [v, c, t] of [[0.17, 0x5b5f86, 4.6], [0.235, 0x8f83a0, 2.2]] as const) ink(e, round(w, v), (_x, _y, r) => (r > 0.9 ? w.glaze.body : shade(c, (r - 0.5) * 0.06)), { w: t, even: 0.95, shadow: 0 });
};
const outside: Record<TeaPlace, Recipe> = {
  garden: (e) => {
    const w = WARE.garden, tone = glazed(w.glaze);
    felt(e, wall(w), w.glaze.body, { weave: Weave.Silk, puff: 30, shadow: 1 });
    thrown(e, w, tone);
    ink(e, round(w, 0.965), 0xb98a5a, { w: 2.2, even: 0.9, shadow: 0 });
    // the rose, with one bud, and a petal that has come off and got halfway down
    const [x, y] = on(w, -0.3, 0.42);
    e.stem(S.curve(S.pts(x + 12, y + 8, x + 44, y + 13, x + 76, y - 3)), 0x6b8b5b, { w: 1.9, shadow: 0.2 });
    leaves(e, x - 16, y + 12, 27, [2.7, 2.1]);
    leaves(e, x + 40, y + 12, 21, [0.9, 1.7]);
    leaves(e, x + 22, y - 14, 22, [-0.7]);
    rose(e, x, y, 27, 0.92);
    e.satin(S.leaf(x + 72, y + 2, 15, 11, -0.6, 0.5), (_x, _y, r) => shade(0xd6929a, (r - 0.5) * 0.08), 0.9, { w: 1.8, shadow: 0.3 });
    e.satin(S.leaf(x + 71, y + 3, 8, 6, -0.6, 0.5), 0x6b8b5b, -0.6, { w: 1.5, shadow: 0.1 });
    e.satin(S.leaf(...on(w, 0.36, 0.72), 11, 6.5, 0.4, 0.6), 0xd89aa0, 0.4, { w: 1.6, shadow: 0.25 });
    lip(e, w, true, (a) => mix(0xe6b878, 0x9c6e44, clamp01(0.5 + 0.6 * Math.cos(a))));
    glint(e, w, -0.72, 0.16, 0xfffaf0);
  },
  harbour: (e) => {
    const w = WARE.harbour, tone = glazed(w.glaze);
    felt(e, wall(w), w.glaze.body, { weave: Weave.Silk, puff: 26, shadow: 1 });
    thrown(e, w, tone);
    // Ribbed, for wet hands.
    for (const v of [0.2, 0.27, 0.34]) {
      ink(e, round(w, v + 0.022), shade(w.glaze.lee, -0.06), { w: 3, even: 0.9, shadow: 0 });
      ink(e, round(w, v), (x) => mix(0xbfe0cb, w.glaze.body, clamp01(0.2 + (x + 60) / 150)), { w: 2.4, even: 0.9, shadow: 0 });
    }
    ink(e, round(w, 0.93, -0.96, 0.96), shade(w.glaze.lee, -0.05), { w: 2.6, even: 0.9, shadow: 0 });
    // It has been dropped on a slipway, more than once.
    for (const [u, v, l] of [[-0.12, 0.62, 9], [0.02, 0.6, 6], [0.44, 0.8, 11], [-0.55, 0.84, 7]] as const) { const [x, y] = on(w, u, v); e.line(x, y, x + l, y - 2, 0xd6d8c4, { w: 1.8, shadow: 0.1, gloss: 0.2 }); }
    lip(e, w, true, (a) => mix(0xf2ead6, 0xa9a698, clamp01(0.45 + 0.6 * Math.cos(a))));
    glint(e, w, -0.7, 0.44, 0xd2ecd8);
  },
  theatre: (e) => {
    const w = WARE.theatre;
    mug(e);
    // A crack. It has never let anything through.
    const crack: S.Shape = [];
    for (const [u, v] of [[0.19, 0.02], [0.16, 0.13], [0.23, 0.22], [0.18, 0.36], [0.24, 0.47], [0.2, 0.58]] as const) crack.push(...on(w, u, v));
    ink(e, crack, 0x7a6466, { w: 1.7, even: 0.4, shadow: 0 });
    lip(e, w, true, (a) => mix(0xfff6e6, 0xb09aa0, clamp01(0.45 + 0.55 * Math.cos(a))));
    // The chip, with the clay showing: a bite out of the lip, and the tea behind it.
    const [cx, cy] = on(w, 0.19, 0), bite = S.blob(S.pts(cx - 15, cy - 9, cx, cy - 10, cx + 14, cy - 10, cx + 10, cy - 1, cx + 3, cy + 5, cx - 5, cy + 2, cx - 11, cy - 1), 4);
    e.fabric(bite, { color: 0xb98f6c, weave: Weave.Felt, puff: 2, shadow: 0.2 });
    e.satin(bite.map((v, i) => v - (i & 1 ? 3.4 : 0)), (_x, y, r) => shade(mix(0x94786f, 0xb99c8c, clamp01((y - cy + 14) / 14)), (r - 0.5) * 0.06), 0, { w: 2, gloss: 0.4, shadow: 0 });
    ink(e, S.curve(S.pts(cx - 14, cy - 5, cx - 9, cy, cx - 4, cy + 3, cx + 3, cy + 6, cx + 10, cy, cx + 14, cy - 6)), 0xe9d3b4, { w: 2.2, even: 0.8, shadow: 0.2, gloss: 0.1 });
    // On at the stage door.
    const [lx, ly] = on(w, -0.34, 0.03);
    for (const [dy, k, s] of [[0, 1, -1], [9, 0.9, 1]] as const) {
      const p = S.curve(S.pts(lx - 17 * k, ly + dy, lx - 8, ly + dy + 3.4 * s, lx - 1, ly + dy + 1.6 * s, lx + 7, ly + dy + 3.6 * s, lx + 17 * k, ly + dy - 1));
      e.satinPath(p, (t) => 7.5 * Math.sin(Math.PI * clamp01(0.08 + t * 0.84)) ** 0.7, (_x, _y, r) => shade(0xa8566a, (r - 0.5) * 0.2), { w: 1.6, slant: 0.1, shadow: 0, gloss: 0.6 });
    }
    glint(e, w, -0.74, 0.36, 0xfffaf0);
  },
  kitchen: (e) => {
    const w = WARE.kitchen, tone = glazed(w.glaze);
    felt(e, wall(w), w.glaze.body, { weave: Weave.Silk, puff: 30, shadow: 1 });
    thrown(e, w, tone);
    // The blue line, and the thinner one under it. Thirty years of a thumb have been at it on this side.
    for (const [v, t] of [[0.13, 5], [0.225, 2.6]] as const) ink(e, round(w, v), (x, _y, r) => (Math.abs(x - 58) < 20 && r > 0.45 ? tone(x / 142, v, r) : shade(mix(C.delft, 0x3b4f7e, clamp01((x + 20) / 150)), (r - 0.5) * 0.08)), { w: t, even: 0.95, shadow: 0 });
    ink(e, round(w, 0.96), shade(w.glaze.lee, -0.06), { w: 2.2, even: 0.8, shadow: 0 });
    lip(e, w, true, (a) => mix(0xfff6e2, 0xa8949a, clamp01(0.45 + 0.6 * Math.cos(a))));
    glint(e, w, -0.72, 0.34, 0xfffaf0);
  },
};

/** Everything the cup keeps the light off, on the table: from round its foot to where the shadow of the mouth comes. */
const fall = (p: TeaPlace): Recipe => (e) => {
  const w = WARE[p], [dx, dy] = CAST[p], f = w.half(1), pt = [...S.ellipse(0, 12, f * 0.96, f * 0.38, 0, 30), ...S.ellipse(w.h * dx, w.h * dy + 8, w.rx * 0.97, w.rx * 0.34, 0, 36)], q: [number, number][] = [];
  for (let i = 0; i < pt.length; i += 2) q.push([pt[i]!, pt[i + 1]!]);
  q.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (l: [number, number][]): [number, number][] => { const h: [number, number][] = []; for (const c of l) { for (let n = h.length; n > 1 && (h[n - 1]![0] - h[n - 2]![0]) * (c[1] - h[n - 2]![1]) - (h[n - 1]![1] - h[n - 2]![1]) * (c[0] - h[n - 2]![0]) <= 0; n--) h.pop(); h.push(c); } return h.slice(0, -1); };
  e.fabric([...side(q), ...side(q.slice().reverse())].flat(), { color: 0xffffff, weave: Weave.Felt, puff: 0, shadow: 0 });
};
/** The dark under anything: a hundred across, and as flat as it is wanted. */
const spot: Recipe = (e) => void e.fabric(S.ellipse(0, 0, 50, 50, 0, 36), { color: 0xffffff, weave: Weave.Felt, puff: 0, shadow: 0 });

/** The ear of the cup, on its own (0,0) where it leaves the lip on the right. It goes behind the wall. */
const HANDLE: Record<TeaPlace, readonly [path: S.Shape, width: number]> = {
  garden: [S.curve(S.pts(-10, 8, 14, -8, 42, 0, 52, 26, 36, 54, 6, 70, -22, 74), 7), 11],
  harbour: [S.curve(S.pts(-10, 26, 24, 22, 48, 30, 54, 54, 50, 84, 28, 96, -12, 96), 7), 14],
  theatre: [S.curve(S.pts(-10, 26, 24, 20, 50, 30, 60, 58, 54, 90, 28, 104, -12, 104), 7), 19],
  kitchen: [S.curve(S.pts(-12, 14, 16, 4, 44, 12, 52, 36, 38, 62, 8, 76, -24, 78), 7), 14],
};
const handle = (p: TeaPlace): Recipe => (e) => {
  const [path, wd] = HANDLE[p], g = WARE[p].glaze;
  felt(e, band(path, wd + 1), g.lee, { puff: wd * 0.5, shadow: 0.8, weave: Weave.Silk });
  const q = S.resample(path, 2.1);
  q.forEach((s, i) => {
    const nx = -s.ty, ny = s.tx, k = i / q.length;
    // lit along whichever edge is uppermost or to the left
    const a = clamp01(0.5 + (nx * -0.6 + ny * -0.8) * 0.5), hw = wd * 0.5 * (1 + 0.25 * Math.abs(k - 0.5));
    for (const [f, t, u] of [[-1, 0.05, 1 - a], [-0.05, 1, a]] as const) e.line(s.x + nx * hw * f, s.y + ny * hw * f, s.x + nx * hw * t, s.y + ny * hw * t, shade(mix(g.lee, g.lit, 0.15 + 0.8 * u), (e.rnd() - 0.5) * 0.05), { w: 2.5, gloss: 0.95, shadow: 0.15 });
  });
};

// ------------------------------------------------------------------------------------------------ her, in it

const STRIPE = 0xd9a032, SOCK = 0xf0e2ca;
/** The doll's own units from here: sewn at the size she is, drawn at whatever size she is wanted. Linen, a seam, and the places she has been mended. */
const torso: Recipe = (e) => {
  const b = S.blob(S.pts(-7, -10.6, 0, -11.6, 7, -10.6, 10.6, -5, 10.8, 5, 12, 14, 0, 17, -12, 14, -10.8, 5, -10.6, -5), 5);
  e.fabric(b, { color: DOLL.linen, weave: Weave.Linen, puff: 8, lift: 0.95, shadow: 0.55, pitch: 1.35 });
  e.back(S.curve(S.pts(0, -10.6, 0.5, 0, 0.2, 15)), DOLL.linenDark, { w: 0.8, len: 2, shadow: 0 });
  // Somebody has had a go at this shoulder, and somebody else has done it again underneath.
  for (let i = 0; i < 5; i++) e.line(4.6 + i * 1.15, -6.9 + i * 0.75, 5.9 + i * 1.15, -9 + i * 0.75, 0xa98a6c, { w: 0.62, shadow: 0.3 });
  e.back(S.pts(4.4, -7.4, 10, -3.8), 0xc9ab84, { w: 0.7, len: 1.6, shadow: 0 });
};
/** Shoulder at (0,0), lying along +x as far as the wrist. The hand is `mitt`, and goes on after: arms are drawn at all sorts of lengths. */
const arm: Recipe = (e) => {
  e.fabric(S.blob(S.pts(-3.4, 0.8, -1.6, -2.8, 4, -4.2, 11, -4.6, 17, -3.4, 18.4, -0.4, 17, 2.4, 11, 1.4, 4, 2.6, -1.6, 4), 5), { color: DOLL.linen, weave: Weave.Linen, puff: 3.2, lift: 0.95, shadow: 0.6, pitch: 1.3 });
  e.back(S.curve(S.pts(0, 2.2, 7, 0.6, 13, 0.1, 16, 1)), DOLL.linenDark, { w: 0.6, len: 1.7, shadow: 0 });
};
/**
 * Her legs, from the knee: out of the tea and over the far end of the cup, and rather longer than anybody remembers them. The ankle is at (0,0)
 * and the shin goes off to the left of it.
 */
const shin: Recipe = (e) => {
  const leg = wearing()?.leg, b = S.blob(S.pts(1.6, -2.9, -6, -3.1, -14, -4.1, -22, -4.2, -31, -3.6, -31, 3.7, -21, 4.7, -13, 4.5, -5, 3.1, 1.6, 2.9), 5);
  e.fabric(b, { color: SOCK, weave: Weave.Knit, pitch: 0.66, print: Print.Stripes, color2: STRIPE, color3: SOCK, scale: 5.2, puff: 4, lift: 1.05, shadow: 0.75, ...leg, angle: (leg?.angle ?? Math.PI / 2) - Math.PI / 2 });
};
/** The foot, on the same ankle: heel down, toes up, and it can be waggled by itself. `darned`: one of them has been. */
const foot = (darned: boolean): Recipe => (e) => {
  const leg = wearing()?.leg, plain = { color: leg?.color ?? SOCK, weave: Weave.Knit, puff: 2.6, lift: 1, shadow: 0.25, pitch: 0.6 };
  e.fabric(S.blob(S.pts(-3, 1.6, 0.2, 3.7, 4, 3.4, 6, 0.2, 5.7, -5, 6.1, -10, 4.7, -13.6, 1.6, -13.6, -0.3, -10, -1.6, -5.6, -3.1, -2.6), 5), { color: SOCK, weave: Weave.Knit, pitch: 0.66, print: Print.Stripes, angle: Math.PI / 2, color2: STRIPE, color3: SOCK, scale: 5.2, puff: 4, lift: 1.05, shadow: 0.75, ...leg });
  e.fabric(S.blob(S.pts(-0.4, -9.4, 0.6, -12.6, 2.6, -14, 4.8, -13.4, 6.1, -10.4, 5.8, -8.4, 2.6, -8.2), 5), plain);
  e.fabric(S.blob(S.pts(0.6, 3.6, 4, 3.3, 5.9, 0.4, 5.4, -1.8, 3, -0.4), 5), { ...plain, puff: 2 });
  if (!darned) return;
  // blue wool: it was what there was
  for (let i = 0; i < 4; i++) {
    e.line(1.2 + i * 1.15, -12.9 + Math.abs(i - 1.5) * 0.35, 1.2 + i * 1.15, -9, 0x5f7fa6, { w: 0.66, shadow: 0.2 });
    e.line(0.5, -12.4 + i * 1.02, 5.4, -12.4 + i * 1.02, 0x84a0bf, { w: 0.58, shadow: 0.1 });
  }
};
const boot = (lean: number): Recipe => (e) => {
  const c = wearing()?.boot ?? DOLL.boot;
  put(e, { rot: lean }, (q) => {
    q.fabric(S.blob(S.pts(-3.4, -8.6, 3.4, -8.6, 3.4, -3, 5.8, 0.4, 4.6, 3, -3.6, 3, -4, -2), 5), { color: c, weave: Weave.Leather, puff: 3.4, lift: 0.95, shadow: 0.9, pitch: 0.9 });
    q.satin(S.ellipse(0, -8.5, 3.1, 1.2, 0, 16), shade(c, -0.13), 0, { w: 0.8, shadow: 0.2 });
    q.satinPath(S.ellipse(0, -8.5, 3.3, 1.35, 0, 18), 0.9, shade(c, 0.1), { w: 0.7, closed: true, shadow: 0.2 });
    q.back(S.curve(S.pts(-3.7, 1.7, 0.6, 2.2, 5.2, 1.4)), shade(c, 0.16), { w: 0.6, len: 1.2, shadow: 0 });
    for (const y of [-5.6, -3.8]) q.line(-1.4, y, 1.7, y + 0.3, 0xd9c49a, { w: 0.6, shadow: 0.3 });
  });
};
/**
 * Whatever she had on, hung up by its loop at (0,0), with nobody in it. It must not get wet; she could not tell you why. An empty coat is all
 * shoulders and then all hem: it goes in where she would be, and the heart is to the front.
 */
const hung: Recipe = (e) => {
  const top = wearing(), cuff = top?.cuff ?? 0xf3e6cf, cloth = { color: DOLL.coat, weave: Weave.Denim, pitch: 1.25, ...top?.sleeve };
  const sleeve = (p: S.Shape, k: number): void => {
    const q = S.curve(p), n = q.length;
    e.fabric(band(q, (t) => 5.2 + t * 1.6, 2.5), { puff: 2.8, lift: 1.05, shadow: 0.9, ...cloth });
    // empty, and flat with it
    ink(e, S.curve([p[0]! + k, p[1]! + 4, p[2]! + k * 0.4, p[3]! + 1, p[4]! + k * 0.7, p[5]! - 4]), shade(cloth.color, 0.1), { w: 0.75, even: 0.5, shadow: 0 });
    const x = q[n - 2]!, y = q[n - 1]!, dx = x - q[n - 8]!, dy = y - q[n - 7]!, l = Math.hypot(dx, dy) || 1;
    e.satinPath([x - (dy / l) * 3.7, y + (dx / l) * 3.7, x + (dy / l) * 3.7, y - (dx / l) * 3.7], 2.9, cuff, { w: 1.05, shadow: 0.6 });
  };
  sleeve(S.pts(6.4, 4.4, 9.4, 9.6, 11.2, 17, 10.6, 25.4), -1);
  warp(e, (x, y) => [x * (0.66 + 0.0125 * (y + 11)) + 0.7 * Math.sin(y * 0.26 + 1), y * 1.12 + 15.4 + Math.abs(x) * 0.2 - (y > 9 ? 0.9 * Math.sin(x * 0.72 + 0.6) : 0)], (q) => dollBody(q));
  // the folds an empty front falls into, from the shoulder
  for (const [x0, x1, c] of [[-4.4, -6.6, -0.07], [-1.6, -2.4, 0.07], [2.6, 3, -0.07], [6.2, 8.6, 0.06]] as const) ink(e, S.curve(S.pts(x0, 15, (x0 + x1) / 2 - 0.4, 21, x1, 28.6)), shade(top?.sleeve?.color ?? DOLL.coat, c), { w: 0.8, even: 0.3, shadow: 0 });
  sleeve(S.pts(-6.2, 4.2, -9.6, 9.4, -9.4, 17, -7, 24.6), 1);
  e.satinPath(S.curve(S.pts(-6.6, 3.6, -3.4, 5.2, 0, 5.8, 3.4, 5.2, 6.6, 3.6)), 3.6, top?.collar ? shade(DOLL.coat, 0.1) : 0xf3e6cf, { w: 1.15, shadow: 0.5 });
  e.stem(S.curve(S.pts(-1.9, 4.6, -1.6, -1.2, 0, -2.2, 1.6, -1.2, 1.9, 4.6)), 0xf3e6cf, { w: 0.9, shadow: 0.4 });
};
const mitt: Recipe = (e) => {
  e.fabric(S.ellipse(0, 0, 3.9, 3.7, 0, 20), { color: DOLL.linen, weave: Weave.Linen, puff: 3.4, lift: 0.95, shadow: 0.8, pitch: 1.3 });
  e.line(-0.6, -2.6, -0.9, -0.6, DOLL.linenDark, { w: 0.6, shadow: 0 });
};
const YARN = ramp([[0, 0xf0584a], [0.5, DOLL.yarn], [1, DOLL.yarnDark]]);
/** Her head again, looking to the left, where the biscuits are. Everything on the front of it has gone round with her; the hair has mostly stayed where it was. */
const glance: Recipe = (e) => {
  const D = -3.4;
  e.paint(S.blob(S.pts(-19, 2, -17, -13, 0, -21, 17, -13, 19, 2, 15, 13, 0, 11, -15, 13)), (_x, y, r) => YARN(0.45 + (y + 10) / 40 + (r - 0.5) * 0.3), (x) => Math.PI / 2 + x * 0.03, { w: 3.1, len: 13, spacing: 2.6 });
  e.fabric(S.blob(S.pts(15.4, 1, 13, -10, -0.6, -16, -14.6, -10, -16.6, 1, -12, 12, -2, 15.5, 10, 12)), { color: DOLL.linen, weave: Weave.Linen, puff: 12, lift: 0.95, shadow: 0.55, pitch: 1.35 });
  e.satin(S.ellipse(10 + D - 0.8, 6.4, 3.4, 2.3), DOLL.cheek, 0.35, { w: 1.1, shadow: 0.15 });
  e.satin(S.ellipse(-10 + D + 0.4, 6.2, 2.1, 2.1), DOLL.cheek, 0.35, { w: 1.1, shadow: 0.15 });
  e.button(-6.1 + D + 0.8, 0.5, 3.7, 0x231a1c, 2, 0.5, null, { shadow: 0.8, gloss: 0.3 });
  e.button(6.3 + D, 0.3, 4.4, 0x3d6ea3, 4, 0.3, 0xf3e6cf, { shadow: 0.8 });
  e.back(S.curve(S.pts(-6.4, 7.8, -3.4, 9.6, -0.4, 8.4)), 0x9a3b34, { w: 1.2, len: 2 });
  const lock = (x0: number, y0: number, x1: number, y1: number, w: number, k: number): void =>
    void e.satinPath(S.curve(S.pts(x0, y0, (x0 + x1) / 2 + k, (y0 + y1) / 2, x1, y1)), (t) => w * (1 - t * 0.75), (_x, y, r) => YARN(0.1 + (y + 18) / 26 + (r - 0.5) * 0.25), { w: 1.7, slant: 1.4 });
  lock(-2, -18, 14.6, 1, 9, 4.6);
  lock(-2, -18, -16.6, -2, 7, -4);
  lock(-1, -18, 9, -4, 8, 2);
  lock(-1, -18, 3, -7, 7, 0.8);
  lock(-2, -18, -9, -8, 6.4, -1.8);
  lock(-1, -18, -3.4, -8.8, 6, -0.4);
};

// ------------------------------------------------------------------------------------------------ small and moving

/** Steam does not last, but some of it can be caught: it is only stuffing, a long way apart. */
const tuft: Recipe = (e) => {
  const b = S.blob(S.pts(-12, 2, -10, -6, -3, -10, 5, -9, 11, -3, 11, 4, 4, 9, -6, 8), 4);
  felt(e, b, 0xf1e6d2, { puff: 9, shadow: 0.45 });
  e.paint(S.offset(b, 1), (_x, y, r) => mix(0xffffff, 0xd9c9b0, clamp01((y + 7) / 20 + (r - 0.5) * 0.5)), (x, y) => Math.atan2(y + 2, x) + 0.7, { w: 2.1, len: 6.5, gloss: 0.1, shadow: 0.18 });
};
/** What goes behind a patch to make two of it. Mattress ticking: it was that or nothing. */
const ticking: Recipe = (e) => void e.fabric(S.rect(-28.5, -28.5, 57, 57, 5), { color: 0xf1e6cf, weave: Weave.Linen, print: Print.Stripes, color2: 0x7d90ad, color3: 0xf1e6cf, scale: 9, puff: 7, lift: 0.9, shadow: 0.9 });
const ring: Recipe = (e) => void e.stem(S.ellipse(0, 0, 40, 14, 0, 34), 0xffffff, { w: 1.7, len: 7, closed: true, gloss: 1, shadow: 0 });
/** Where she goes in. The near side of it. */
const collar: Recipe = (e) => {
  ink(e, S.arc(0, 0, 33, 10, 0.05, Math.PI - 0.05, 20), 0xffe9c4, { w: 2, even: 0.5, shadow: 0, gloss: 1 });
  ink(e, S.arc(0, 3.4, 40, 13, 0.5, 1.5, 12), 0xffe0b0, { w: 1.5, even: 0.3, shadow: 0, gloss: 1 });
};
const splash: Recipe = (e) => void e.bead(0, 0, 3.4, 0xffffff, { shadow: 0.3 });
const tealeaf: Recipe = (e) => void e.satin(S.leaf(-5, 0.6, 11, 4.4, -0.1, 0.5), (_x, _y, r) => shade(0x4c3a26, (r - 0.5) * 0.12), 0.5, { w: 1.4, shadow: 0.4 });
const wing: Recipe = (e) => {
  const p = S.blob(S.pts(0, 0, 3, -9, 11, -13, 17, -9, 14, 0, 15, 6, 8, 9, 2, 5), 5);
  e.fabric(p, { color: 0xd9c4a0, weave: Weave.Felt, puff: 3, lift: 0.8, shadow: 0.5 });
  e.paint(p, (x, y, r) => mix(0xead9b8, 0xa8845c, clamp01(Math.hypot(x, y) / 19 + (r - 0.5) * 0.4)), (x, y) => Math.atan2(y, x), { w: 1.7, len: 6, shadow: 0.1, gloss: 0.3 });
  e.knot(10.4, -4.4, 1.9, 0x6b4a38, { shadow: 0.1 });
};
const mothBody: Recipe = (e) => {
  e.satin(S.ellipse(0, 1.6, 2.5, 7.4, 0, 14), (_x, y, r) => shade(0xb8976c, -y * 0.012 + (r - 0.5) * 0.08), 0, { w: 1.5, shadow: 0.5 });
  for (const s of [-1, 1]) e.back(S.curve(S.pts(s * 0.8, -5, s * 3, -9, s * 5.6, -10)), 0x7a5c40, { w: 0.8, len: 2, shadow: 0.1 });
  for (const s of [-1, 1]) e.bead(s * 1.5, -4.8, 1.1, 0x2a1f1c);
};
/** A bumble bee, who has been out too late to go home. */
const bee: Recipe = (e) => {
  const b = S.ellipse(0, 0, 9, 7, 0.1, 18);
  e.fabric(b, { color: 0x3a2c2c, weave: Weave.Felt, puff: 6, shadow: 0.7 });
  e.paint(b, (x, _y, r) => (x < -5.4 ? shade(0xeadfca, (r - 0.5) * 0.08) : (x > -2.6 && x < 1.4) || x > 5.4 ? shade(0xc99a3e, (r - 0.5) * 0.1) : shade(0x3a2c2c, (r - 0.5) * 0.08)), (x, y) => Math.atan2(y, x), { w: 1.5, len: 4, shadow: 0.1, gloss: 0.1 });
  for (const [a, l] of [[-2.2, 11], [-1.85, 9]] as const) e.satin(S.leaf(1, -4, l, 5.4, a, 0.6), (_x, _y, r) => shade(0xd9d2c4, (r - 0.5) * 0.06), a, { w: 1.3, gloss: 0.9, shadow: 0.2 });
};
const spoon: Recipe = (e) => {
  const t = (d: number) => (_x: number, _y: number, r: number): Rgb => shade(0xb9b2a8, d + (r - 0.5) * 0.08);
  e.satinPath(S.curve(S.pts(18, 0, 60, -2, 100, 0, 134, 3)), (k) => 5 + 6.5 * smoothstep(0.55, 1, k), t(0), { w: 2, slant: 0.05, gloss: 1, shadow: 0.9 });
  ink(e, S.pts(24, -1.4, 100, -2.6, 130, -0.6), 0xf6efe0, { w: 1.7, even: 0.4, shadow: 0, gloss: 1 });
  const b = S.ellipse(0, 0, 22, 12.5, 0, 28);
  e.fabric(b, { color: 0x8f8a86, weave: Weave.Silk, puff: 5, shadow: 1, gloss: 1 });
  e.satin(b, (x, y, r) => shade(mix(0xe6dccb, 0x6d6870, clamp01(0.42 - (x * 0.5 + y) / 20 + (r - 0.5) * 0.15)), 0), 0.1, { w: 2, gloss: 1, shadow: 0.1 });
  e.stem(b, t(0.06), { w: 1.9, closed: true, gloss: 1, shadow: 0.3 });
};
/** The summer there was one of them. It is not ripe, and has been picked, and nobody has said anything. */
const strawberry: Recipe = (e) => {
  const b = S.blob(S.pts(-11, -7, 0, -10, 11, -7, 10, 4, 0, 14, -10, 4), 5);
  felt(e, b, 0xc79a86, { puff: 9, shadow: 0.9 });
  e.satin(b, (x, y, r) => shade(mix(0xecd6b4, 0xb87668, clamp01(0.4 + x / 26 + y / 60 + (r - 0.5) * 0.2)), 0), 1.571, { w: 1.9, len: 12, gloss: 0.8, shadow: 0.1 });
  for (const [x, y] of [[-5, -3], [2, -2], [7, -1], [-6, 3], [0, 4], [5, 4], [-2, 9], [3, 9]] as const) e.line(x, y, x, y + 1.6, 0xe9c987, { w: 1.2, shadow: 0 });
  for (const a of [-2.7, -2.1, -1.57, -1, -0.4]) e.satin(S.leaf(0, -9, 10, 5, a + 0.9 * Math.cos(a), 0.45), (_x, _y, r) => shade(0x718b56, (r - 0.5) * 0.08), a, { w: 1.5, shadow: 0.3 });
  e.stem(S.curve(S.pts(0, -10, 2, -15, 7, -18)), 0x718b56, { w: 1.8, shadow: 0.3 });
};
/** A long way up, and not interested in biscuits so far. */
const gull: Recipe = (e) => {
  for (const s of [-1, 1]) {
    e.satin(S.blob(S.pts(s * 1, 0, s * 9, -6, s * 19, -5, s * 28, 1, s * 18, -1, s * 9, -1), 4), (x, _y, r) => shade(Math.abs(x) > 22 ? 0x66707a : 0xf4eee0, (r - 0.5) * 0.05), s * 0.3, { w: 1.5, shadow: 0.1 });
  }
  e.satin(S.ellipse(0, 0.6, 3.4, 4.6, 0, 14), 0xfaf4e6, 0, { w: 1.4, shadow: 0.2 });
};
/** Out past the headland: the buoy, wherever it is this week. */
const buoy: Recipe = (e) => {
  const c = S.pts(-9, 0, -4, -22, 4, -22, 9, 0);
  felt(e, c, 0xf1e5cb, { puff: 5, shadow: 0.3 });
  e.satin(c, (_x, y, r) => shade(y < -15 || (y > -9 && y < -3) ? 0x3f5a72 : 0xf1e5cb, (r - 0.5) * 0.05), 0, { w: 1.7, shadow: 0.05 });
  e.satin(S.ellipse(0, 0, 12, 4, 0, 16), 0x34495c, 0, { w: 1.7, shadow: 0.3 });
  e.bead(0, -25, 2.6, 0xf0c75f);
};
/** And somebody a good deal further out than she said she was going. */
const swimmer: Recipe = (e) => {
  e.satin(S.ellipse(0, -2.4, 4.4, 4.6, 0, 14), 0x5b3b2c, 0.3, { w: 1.5, shadow: 0.2 });
  e.satin(S.ellipse(0.6, -1.4, 2.6, 2.8, 0, 12), 0xd9ab8c, 0, { w: 1.3, shadow: 0 });
};
const wave: Recipe = (e) => void e.satinPath(S.curve(S.pts(0, 0, 1.4, -5, 1, -11)), (t) => 2.6 - t * 0.6, 0xd9ab8c, { w: 1.3, shadow: 0.1 });

/** A night light in a jam jar, by its handle from (0,0). Somebody thought the party could go on a bit. */
const jar: Recipe = (e) => {
  e.stem(S.curve(S.pts(-19, 22, -15, 6, 0, 0, 15, 6, 19, 22)), 0x8d8578, { w: 1.6, shadow: 0.2 });
  const g = S.blob(S.pts(-19, 24, 19, 24, 24, 36, 24, 76, 17, 85, -17, 85, -24, 76, -24, 36), 4);
  e.fabric(g, { color: 0xd98f4c, weave: Weave.Silk, puff: 14, lift: 0.9, shadow: 0.4, gloss: 1 });
  e.satin(g, (x, y, r) => shade(mix(0xffe2a0, 0xb9683a, clamp01(Math.hypot(x / 25, (y - 58) / 34) ** 1.5 + (r - 0.5) * 0.16)), (r - 0.5) * 0.03), 1.571, { w: 2.2, len: 22, gloss: 1, shadow: 0.05 });
  // what is left of the candle
  e.satin(S.rect(-10, 66, 20, 14, 2), (x, _y, r) => shade(mix(0xfff6de, 0xe2b98a, clamp01(0.5 + x / 20)), (r - 0.5) * 0.04), 1.571, { w: 1.9, shadow: 0.3 });
  e.line(0, 66, 0.6, 61, 0x4a3a34, { w: 1.4, shadow: 0 });
  // glass: the edges of it, and one long shine
  for (const s of [-1, 1]) ink(e, S.curve(S.pts(s * 18, 26, s * 23.4, 36, s * 23.4, 76, s * 17, 84)), s < 0 ? 0xf4e4c0 : 0xa7a59c, { w: 1.8, even: 0.5, shadow: 0, gloss: 1 });
  ink(e, S.pts(-15, 40, -15, 68), 0xfffaf0, { w: 2.4, even: 0.3, shadow: 0, gloss: 1 });
  e.satinPath(S.pts(-20, 23.6, 20, 23.6), 5, (_x, _y, r) => shade(0xb0a894, (r - 0.5) * 0.12), { w: 1.7, slant: 0, gloss: 1, shadow: 0.5 });
  e.stem(S.pts(-20, 25.4, 20, 25.4), 0x7d766a, { w: 1.3, shadow: 0 });
};
/** The good lamp, or the bottom of it: green outside, white in. (0,0) is the middle of the rim. */
const shadeOf: Recipe = (e) => {
  e.back(S.pts(0, -190, 0, -116), 0x3a3034, { w: 4, len: 12, shadow: 0.3 });
  const rim = S.ellipse(0, 0, 106, 24, 0, 44), side = S.pts(-106, 0, -96, -22, -66, -52, -34, -72, -22, -92, -20, -118);
  e.fabric(rim, { color: 0xffe9b8, weave: Weave.Silk, puff: 0, shadow: 0.3 });
  e.satin(rim, (x, y, r) => shade(mix(0xfff6d4, 0xdba860, clamp01(Math.hypot(x / 106, y / 24) ** 2 + (r - 0.5) * 0.1)), (r - 0.5) * 0.02), 0, { w: 2.6, len: 40, gloss: 0.9, shadow: 0 });
  const cap = [...S.curve(side), ...S.curve(S.mirrorX(side)), ...S.arc(0, 0, 106, 24, 0, -Math.PI, 24).slice(2, -2)];
  felt(e, cap, 0x2f5b4c, { puff: 26, shadow: 0.9, weave: Weave.Silk });
  e.satin(cap, (x, y, r) => shade(mix(mix(0x3b6d5a, 0x79a98f, 0.8 * Math.exp(-(((x + 34 + y * 0.2) / 15) ** 2))), 0x1c3733, 0.75 * smoothstep(-4, 88, x)), (r - 0.5) * 0.05), 1.571, { w: 3, len: 130, gloss: 1, shadow: 0.1 });
  ink(e, S.arc(0, 0, 106, 24, 0, -Math.PI, 40), 0xd9c08a, { w: 3, even: 0.9, shadow: 0, gloss: 1 });
  ink(e, S.arc(0, 0, 106, 24, 0, Math.PI, 40), 0xf3dfae, { w: 3.4, even: 0.9, shadow: 0.2, gloss: 1 });
};
/** A length of the frame along the bottom of the mirror, to go in front of what is in it. */
const rail: Recipe = (e) => void tube(e, S.rect(-92, -8, 184, 16), rounded(0xa78f78, 0.9), { axis: 0, w: 3.4, len: 80, shadow: 0.1, gloss: 0.5 });
/** (0,0) is the wick. */
const flame: Recipe = (e) => {
  e.satin(S.leaf(0, 1, 23, 11, -1.571, 0.34), (_x, y, r) => mix(0xfff3c4, 0xf2a53c, clamp01(-y / 20 + (r - 0.5) * 0.3)), 1.571, { w: 1.7, gloss: 1, shadow: 0 });
  e.satin(S.leaf(0, -1, 11, 5, -1.571, 0.4), 0xfffbe8, 1.571, { w: 1.5, shadow: 0 });
};


// ------------------------------------------------------------------------------------------------ the biscuit tin, thirty years of it

/** Standing on (0,0), which is the middle of its near edge. It has been to everything, and looks more like it every time. */
export const TIN = { w: 184, h: 86, back: 34, in: 10 };
const GREEN: Rgb = 0x3c6a57, TRIM: Rgb = 0xc9a25c;
export const tinBack = (age: number): Recipe => (e) => {
  const { w, h, back, in: k } = TIN, a = w / 2, y = -h;
  const mouth = S.blob(S.pts(-a + 4, y + 1, -a + k + 2, y - back + 5, -a + k + 12, y - back, a - k - 12, y - back, a - k - 2, y - back + 5, a - 4, y + 1, a - 12, y + 6, -a + 12, y + 6), 3);
  e.fabric(mouth, { color: 0x3a3230, weave: Weave.Felt, puff: 3, shadow: 0.8 });
  // the far side of the inside, which is plain tin, and the paper that goes round it
  e.satin(S.pts(-a + k, y - back + 1, a - k, y - back + 1, a - k - 3, y + 2, -a + k + 3, y + 2), (x, py, r) => shade(mix(0xa99f92, 0x5d5250, clamp01((py - y + back) / back + 0.1)), (r - 0.5) * 0.05 + x * 0.0004), 1.571, { w: 2.4, len: 30, gloss: 0.8, shadow: 0.1 });
  e.satinPath(S.curve(S.pts(-a + k - 1, y - back + 1, 0, y - back - 1, a - k + 1, y - back + 1)), 4.4, (x, _y, r) => shade(age > 1 && r > 0.8 ? 0x9b8f86 : 0xd9ccb4, (r - 0.5) * 0.06 - x * 0.0006), { w: 2, slant: 0, gloss: 1, shadow: 0.4 });
  for (let i = 0; i < 21; i++) { const x = lerp(-a + k + 6, a - k - 6, i / 20), q = i % 2 ? 7 : 2; e.line(x - 4, y - back + 12 - q, x + 4, y - back + 5 + q, i % 2 ? 0xf6efe0 : 0xd8cfc0, { w: 3, gloss: 0.3, shadow: 0.35 }); }
};
/** A small brown bird, on the front and again on the lid. It was only a biscuit tin. */
const birdie = (e: Emb): void => {
  const brown = (r: number, d = 0): Rgb => shade(mix(0x9a6a42, 0x6f4a32, r), d);
  e.stem(S.curve(S.pts(-52, 24, -18, 17, 14, 20, 50, 10)), 0x7a5a42, { w: 3, shadow: 0.4 });
  for (const [x, y, l, d] of [[-40, 22, 20, -2.3], [-30, 20, 17, 0.7], [30, 16, 20, -0.9], [38, 14, 18, 0.9], [46, 12, 15, -0.3]] as const) e.satin(S.leaf(x, y, l, 8.5, d, 0.45), (_x, _y, r) => shade(d < 0 ? 0x86a065 : 0x64805a, (r - 0.5) * 0.06), d + 0.6, { w: 1.9, gloss: 0.5, shadow: 0.25 });
  for (const [x1, y1] of [[36, 26], [40, 20]] as const) e.satin(S.leaf(12, 4, Math.hypot(x1 - 12, y1 - 4), 8, Math.atan2(y1 - 4, x1 - 12), 0.7), (_x, _y, r) => brown(0.8 + r * 0.4, -0.06), Math.atan2(y1 - 4, x1 - 12), { w: 1.8, shadow: 0.3 });
  const body = S.blob(S.pts(-25, -34, -13, -36, -4, -27, 8, -14, 19, 2, 12, 13, -6, 15, -22, 7, -28, -8, -27, -20), 5);
  felt(e, body, 0xe2caa6, { puff: 11, shadow: 0.7 });
  e.paint(S.offset(body, -1), (x, y, r) => { const up = (x + 14) * 0.8 - (y + 14) * 0.62 + (r - 0.5) * 9; return up > 0 ? brown(r) : mix(0xefdcba, 0xc98a78, clamp01(Math.exp(-(((x + 21) / 9) ** 2) - ((y + 12) / 9) ** 2) * 1.1 + (r - 0.5) * 0.3)); }, () => 0.9, { w: 2.5, len: 8.5, spacing: 2.2, shadow: 0.12 });
  for (const [l, wd, a, o] of [[33, 13, 0.72, 0], [28, 10, 0.86, 1], [22, 7, 1, 2]] as const) e.satin(S.leaf(-9 + o, -17 + o * 1.5, l, wd, a, 0.45), (_x, _y, r) => brown(0.35 + o * 0.22 + (r - 0.5) * 0.5, -0.02 * o), a, { w: 2, gloss: 0.5, shadow: 0.35 });
  e.satin(S.pts(-26, -31, -36, -27.4, -26.4, -25), 0x756a60, 0.2, { w: 1.7, shadow: 0.3 });
  e.bead(-20, -29, 2.5, 0x1c1417);
  for (const x of [-9, -1]) e.line(x, 13, x - 1.5, 20, 0x8a5e4c, { w: 1.9 });
};
const tinFront = (age: number): Recipe => (e) => {
  const { w, h } = TIN, a = w / 2, body = [-a, -h, a, -h, a - 1, -9, ...S.arc(a - 11, -8, 10, 9, 0, Math.PI / 2, 5), ...S.arc(-a + 11, -8, 10, 9, Math.PI / 2, Math.PI, 5), -a + 1, -9];
  felt(e, body, GREEN, { puff: 12, shadow: 1, weave: Weave.Silk });
  const tone = (x: number, r: number): Rgb => {
    const u = x / a, corner = smoothstep(0.86, 0.99, Math.abs(u));
    return shade(mix(mix(GREEN, 0x7fae92, 0.75 * Math.exp(-(((u + 0.84) / 0.07) ** 2)) + 0.22 * Math.exp(-(((u + 0.4) / 0.5) ** 2))), 0x1f3a38, 0.6 * smoothstep(0.2, 1, u) + 0.4 * corner * (u > 0 ? 1 : 0.3)), (r - 0.5) * 0.045);
  };
  e.satin(body, (x, _y, r) => tone(x, r), 1.571, { w: 2.8, len: 100, gloss: 0.95, shadow: 0.12 });
  // a cream label the shape of a loaf, a small brown bird on it, and a gilt line that is mostly gone by the end
  const lab = S.blob(S.pts(-58, -43, -50, -64, -24, -69, 0, -72, 24, -69, 50, -64, 58, -43, 50, -22, 24, -17, 0, -14, -24, -17, -50, -22), 4);
  e.fabric(lab, { color: age > 1 ? 0xdccfae : 0xf0e4c6, weave: Weave.Silk, puff: 2, shadow: 0.3, pitch: 1.2, worn: age * 0.14 });
  e.stem(lab, (x, _y, r) => (age * 0.17 > r * (1.2 - Math.abs(x) / 120) ? shade(GREEN, 0.05) : TRIM), { w: 2.2, closed: true, gloss: 0.9, shadow: 0.2 });
  put(e, { x: 3, y: -35, s: 0.76 }, birdie);
  // what has happened to it
  const r0 = age * 9;
  for (let i = 0; i < r0; i++) {
    const s = i % 2 ? 1 : -1, near = e.rnd(), x = s * (a - 3 - near * near * 26), y = i % 3 ? -h + 5 + e.rnd() * 12 : -6 - e.rnd() * 14, l = 4 + e.rnd() * 9;
    e.line(x, y, x - s * l * 0.6, y + (e.rnd() - 0.4) * l, mix(0xb9b2a4, 0x8d8a86, e.rnd()), { w: 2 + e.rnd(), gloss: 0.7, shadow: 0.05 });
  }
  if (age > 1) { ink(e, S.curve(S.pts(62, -60, 72, -50, 74, -36, 68, -24)), 0x16302e, { w: 3, even: 0.4, shadow: 0 }); ink(e, S.curve(S.pts(66, -60, 77, -49, 78, -36)), 0x86ab96, { w: 1.7, even: 0.3, shadow: 0 }); }
  // the lip
  e.satinPath(S.pts(-a - 1, -h, a + 1, -h), 6.4, (x, _y, r) => shade(age > 0 && r > 1 - age * 0.13 ? 0x7c746e : mix(0xe6cf9a, 0x8d7148, clamp01(0.5 + x / w)), (r - 0.5) * 0.07), { w: 2.2, slant: 0, gloss: 1, shadow: 0.7 });
};
/** Leaning on whatever is behind it, picture side out. (0,0) is the middle of the edge it stands on. */
export const lid = (age: number): Recipe => (e) => {
  const w = 192, h = 134, a = w / 2, out = S.rect(-a, -h, w, h, 15), pic = S.rect(-a + 13, -h + 13, w - 26, h - 26, 8), sky = ramp([[0, age > 1 ? 0xb9c0a8 : 0xaecabc], [0.7, 0xe9dcb8], [1, 0xe6c79a]]);
  e.fabric(out.map((v, i) => v + (i & 1 ? 4 : 3)), { color: 0x4b4038, weave: Weave.Silk, puff: 3, shadow: 1 });
  felt(e, out, GREEN, { puff: 7, shadow: 0.5, weave: Weave.Silk });
  e.satinPath(S.rect(-a + 6.5, -h + 6.5, w - 13, h - 13, 11), 13, (x, y, r) => shade(age > 0 && r > 1 - age * 0.1 ? 0xaaa394 : mix(0x5f927a, 0x274944, clamp01(0.5 + x / w + (y + h / 2) / h * 0.5)), (r - 0.5) * 0.06), { w: 2.8, closed: true, slant: 0.05, gloss: 0.9, shadow: 0.12 });
  e.satin(pic, (x, y, r) => shade(sky(clamp01((y + h - 13) / (h - 26) + (r - 0.5) * 0.12)), (r - 0.5) * 0.02 - x * 0.0003 * age), 0, { w: 2.9, len: 46, gloss: 0.6, shadow: 0.06 });
  e.stem(pic, (_x, _y, r) => (r > 1 - age * 0.22 ? 0x8f8a7a : TRIM), { w: 2.6, closed: true, gloss: 1, shadow: 0.35 });
  put(e, { x: 2, y: -h / 2 + 6, s: 1.12 }, birdie);
  for (let i = 0; i < age * 7; i++) { const s = i % 2 ? 1 : -1, x = s * (a - 4 - e.rnd() * 20), y = i % 3 ? -h + 4 + e.rnd() * 14 : -4 - e.rnd() * 16; e.line(x, y, x - s * (3 + e.rnd() * 9), y + (e.rnd() - 0.5) * 8, mix(0xbab4a6, 0x85827e, e.rnd()), { w: 2 + e.rnd(), gloss: 0.6, shadow: 0.05 }); }
};

// ------------------------------------------------------------------------------------------------ biscuits. There is a right order to eat them in

export type Biscuit = 'nice' | 'custard' | 'bourbon' | 'rich';
const crumbly = (c: Rgb, x: number, y: number, r: number, rx: number, ry: number): Rgb => shade(c, 0.05 * Math.exp(-(((x + rx * 0.4) / rx) ** 2) * 3 - ((y + ry * 0.5) / ry) ** 2 * 3) - 0.09 * smoothstep(0.7, 1, Math.max(Math.abs(x) / rx, Math.abs(y) / ry)) + (r - 0.5) * 0.07);
const crimped = (rx: number, ry: number, n: number, d: number): S.Shape => {
  const p: S.Shape = [], per = 2 * (rx + ry) * 2, s = S.resample(S.rect(-rx, -ry, rx * 2, ry * 2, 9), per / (n * 2), true);
  s.forEach((q, i) => p.push(q.x + (i % 2 ? 1 : -1) * q.ty * d, q.y - (i % 2 ? 1 : -1) * q.tx * d));
  return p;
};
export const BISCUITS: Record<Biscuit, Recipe> = {
  // It does say it on them.
  nice: (e) => {
    const s = crimped(54, 37, 20, 2.4);
    felt(e, s.map((v, i) => v + (i & 1 ? 5 : 2)), 0x9c6f3d, { puff: 5 });
    felt(e, s, 0xdcb377, { puff: 9, shadow: 0.4 });
    e.fill(S.rect(-52, -35, 104, 70, 8), (x, y, r) => crumbly(0xdfb67b, x, y, r, 54, 37), 0.04, { w: 2.7, len: 15, gloss: 0.3, shadow: 0.1 });
    for (const [ch, x] of [['N', -31], ['I', -10], ['C', 7], ['E', 29]] as const) for (const g of ({ N: [[-8, 13, -8, -13], [-8, -13, 8, 13], [8, 13, 8, -13]], I: [[0, -13, 0, 13]], C: [[8, -9, 1, -13, -7, -7, -8, 1, -6, 9, 1, 13, 8, 10]], E: [[-7, -13, -7, 13], [-7, -13, 8, -13], [-7, 0, 5, 0], [-7, 13, 8, 13]] } as Record<string, number[][]>)[ch]!) {
      const p = S.curve(g).map((v, i) => v + (i & 1 ? 0 : x));
      ink(e, p.map((v) => v + 1.3), 0xf3d7a2, { w: 3, even: 1, shadow: 0 });
      ink(e, p, 0x8a5b30, { w: 3.6, even: 1, shadow: 0 });
    }
    for (let i = 0; i < 46; i++) e.knot((e.rnd() - 0.5) * 96, (e.rnd() - 0.5) * 62, 1 + e.rnd() * 0.8, 0xfdf6e6, { shadow: 0.4, gloss: 1 });
  },
  custard: (e) => {
    const s = crimped(53, 38, 26, 1.7);
    felt(e, s.map((v, i) => v + (i & 1 ? 11 : 2)), 0xb98a4c, { puff: 6 });
    e.fabric(S.rect(-50, -30, 102, 76, 9), { color: 0xf3dfa6, weave: Weave.Felt, puff: 4, shadow: 0.4 });
    felt(e, s, 0xdcae6c, { puff: 9, shadow: 0.5 });
    e.fill(S.rect(-51, -36, 102, 72, 8), (x, y, r) => crumbly(0xdfb474, x, y, r, 53, 38), 0.02, { w: 2.7, len: 14, gloss: 0.3, shadow: 0.1 });
    // baroque, for no reason anybody has ever been given
    const curl = (x: number, y: number, k: number, a: number): void => {
      const p: S.Shape = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16, q = a + k * t * 5.2, d = 13 * (1 - t * 0.82); p.push(x + Math.cos(q) * d, y + Math.sin(q) * d); }
      ink(e, p.map((v) => v + 1.4), 0xf4d9a0, { w: 2.4, even: 0.8, shadow: 0 });
      ink(e, p, 0x94632f, { w: 2.9, even: 0.8, shadow: 0 });
    };
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) curl(sx * 33, sy * 18, sx * sy, sy > 0 ? 1.57 : -1.57);
    ink(e, S.pts(0, -27, 12, 0, 0, 27, -12, 0), 0x94632f, { w: 2.9, closed: true, even: 1, shadow: 0 });
    e.knot(0, 0, 4, 0x94632f);
    e.stem(S.rect(-46, -31, 92, 62, 7), 0x9d6c37, { w: 2.2, closed: true, shadow: 0 });
  },
  bourbon: (e) => {
    const b = S.rect(-57, -31, 114, 62, 6);
    felt(e, b.map((v, i) => v + (i & 1 ? 12 : 2)), 0x3f2519, { puff: 5 });
    e.fabric(S.rect(-54, -22, 110, 60, 6), { color: 0x7d5138, weave: Weave.Felt, puff: 3, shadow: 0.3 });
    felt(e, b, 0x5c3826, { puff: 8, shadow: 0.5 });
    e.fill(S.rect(-55, -29, 110, 58, 5), (x, y, r) => crumbly(0x653e2a, x, y, r, 57, 31), 0, { w: 2.7, len: 15, gloss: 0.3, shadow: 0.1 });
    for (let i = 0; i < 5; i++) for (const y of [-13, 13]) { const x = -38 + i * 19; e.satin(S.ellipse(x, y, 3.6, 3.2, 0, 12), 0x2c1812, 0, { w: 1.6, shadow: 0 }); e.line(x - 2.6, y + 3.8, x + 2.8, y + 3.8, 0x9a6b4c, { w: 1.5, shadow: 0 }); }
    for (let i = 0; i < 34; i++) e.knot((e.rnd() - 0.5) * 106, (e.rnd() - 0.5) * 54, 1 + e.rnd() * 0.7, 0xf4e6d2, { shadow: 0.3, gloss: 1 });
  },
  rich: (e) => {
    const c = S.ellipse(0, 0, 47, 46, 0, 40);
    felt(e, c.map((v, i) => v + (i & 1 ? 5 : 2)), 0x9c6d38, { puff: 6 });
    felt(e, c, 0xe0b878, { puff: 11, shadow: 0.4 });
    e.paint(S.ellipse(0, 0, 45, 44, 0, 36), (x, y, r) => mix(crumbly(0xe4bf82, x, y, r, 47, 47), 0xc08c4e, 0.75 * smoothstep(34, 46, Math.hypot(x, y) + (r - 0.5) * 8)), (x, y) => Math.atan2(y, x) + 1.57, { w: 2.7, len: 12, spacing: 2.4, gloss: 0.3, shadow: 0.1 });
    for (let j = 0; j < 3; j++) for (let i = 0; i < (j ? 6 * j : 1); i++) { const a = (i / (j ? 6 * j : 1)) * TAU + j * 0.4, d = j * 15; e.satin(S.ellipse(Math.cos(a) * d, Math.sin(a) * d, 2.4, 2.4, 0, 10), 0x8a5b2f, 0, { w: 1.4, shadow: 0 }); }
    e.stem(S.ellipse(0, 0, 41, 40, 0, 36), 0xbf8b4d, { w: 2, closed: true, shadow: 0 });
  },
};

// ------------------------------------------------------------------------------------------------ all of it

/** Atlas names and how finely each is sewn, as a multiple of everything else. */
export const TEA_ART: readonly (readonly [name: string, recipe: Recipe, k: number])[] = [
  ...(['garden', 'harbour', 'theatre', 'kitchen'] as const).flatMap((p) => [
    [`tea/${p}/in`, inside(p), 1], [`tea/${p}/tea`, brew(p, false), 1], [`tea/${p}/near`, brew(p, true), 1], [`tea/${p}/out`, outside[p], 1], [`tea/${p}/ear`, handle(p), 1], [`tea/${p}/cast`, fall(p), 0.5],
  ] as const),
  ['tea/spot', spot, 0.5],
  ['tea/garden/saucer', (e) => {
    saucer(e, 206, 80, GLAZE.garden, 0.55, 14, 0xc7965c);
    for (const [a, d] of [[2.62, 0.6], [1.62, -0.2], [0.42, 0.2], [3.5, 0.9]] as const) {
      const x = Math.cos(a) * 160, y = Math.sin(a) * 62;
      e.stem(S.curve(S.pts(x - 17, y + 4, x, y - 2, x + 18, y + 3)), 0x7f9a68, { w: 1.7, shadow: 0.1 });
      leaves(e, x - 5, y, 14, [d - 2.4, d + 1.2]);
      leaves(e, x + 9, y, 12, [d - 0.8]);
      for (const [dx, r] of [[-17, 5], [18, 4]] as const) e.satin(S.ellipse(x + dx, y + 3, r, r * 0.8, 0, 12), (_x, _y, q) => shade(0xd58c94, (q - 0.5) * 0.12), 0.4, { w: 1.6, shadow: 0.25 });
    }
  }, 1],
  ['tea/kitchen/saucer', (e) => saucer(e, 206, 80, GLAZE.kitchen, 0.55, 0, C.delft), 1],
  ['tea/theatre/saucer', (e) => saucer(e, 172, 66, { lit: 0xa9bd9a, body: 0x6f8c76, lee: 0x3f5450, rim: 0x86a08c }, 0.6, 0, 0xb08a4c), 1],
  ['tea/torso', torso, 3.2], ['tea/arm', arm, 3.2], ['tea/shin', shin, 3.2], ['tea/footA', foot(false), 3.2], ['tea/footB', foot(true), 3.2],
  ['tea/bootA', boot(0), 3], ['tea/bootB', boot(0.05), 3], ['tea/coat', hung, 3], ['tea/mitt', mitt, 3.2], ['tea/glance', glance, 3.2],
  ['tea/tuft', tuft, 1.4], ['tea/under', ticking, 1.6], ['tea/ring', ring, 1.2], ['tea/collar', collar, 1.2], ['tea/drop', splash, 1.4], ['tea/leaf', tealeaf, 1.6], ['tea/wing', wing, 1.4], ['tea/moth', mothBody, 1.4], ['tea/bee', bee, 1.4],
  ['tea/theatre/rail', rail, 1], ['tea/theatre/ghost', crop((e) => { mug(e); lip(e, WARE.theatre, true, (a) => mix(0xfff6e6, 0xb09aa0, clamp01(0.45 + 0.55 * Math.cos(a)))); }, -140, -60, 140, 100), 0.6], ['tea/kitchen/shade', shadeOf, 1], ['tea/garden/jar', jar, 1.4], ['tea/garden/flame', flame, 1.4], ['tea/spoon', spoon, 1.2], ['tea/strawberry', strawberry, 1.4], ['tea/gull', gull, 1.2], ['tea/buoy', buoy, 1], ['tea/swimmer', swimmer, 1.3], ['tea/wave', wave, 1.3],
  ...([0, 1, 2, 3] as const).map((n) => [`tea/tinF${n}`, tinFront(n), 1] as const),
  ...(Object.keys(BISCUITS) as Biscuit[]).map((k) => [`tea/bis/${k}`, BISCUITS[k], 1.2] as const),
];
