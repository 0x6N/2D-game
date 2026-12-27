// A cup of tea the size of a bath, four times over: one in each part of the quilt, and none of them hers.
//  - The garden: the good china, out on the grass. Somebody small was giving a party.
//  - The harbour: the lid of a flask. Somebody stood here with a towel for forty minutes, and cannot swim.
//  - The theatre: a chipped mug, and lipstick on it.
//  - The kitchen: cream, with a blue line, in the ring it has always been put down in.
// And the biscuit tin, which has been at all four.
//
// Units are the scene's own. A cup's (0,0) is the middle of its mouth; `h` below that, it stands on something. The lamp is at the top left.
import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { TAU, clamp01, lerp, smoothstep } from '../../core/math.ts';
import { hash1 } from '../../core/rng.ts';
import { C, band, felt, ink, put } from '../motifs/kit.ts';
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
/** Threads laid down the outside from lip to foot, which is what makes it round. */
const thrown = (e: Emb, w: Ware, tone: (u: number, v: number, r: number) => Rgb, o: { w?: number; parts?: number; from?: number; to?: number } = {}): void => {
  const th = o.w ?? 2.7, n = Math.round((2 * w.rx) / (th * 0.8)), parts = o.parts ?? 4, v0 = o.from ?? 0, v1 = o.to ?? 1;
  for (let i = 0; i <= n; i++) {
    const u = -1 + (2 * i) / n;
    let v = v0;
    for (let k = 0; k < parts; k++) {
      const next = k === parts - 1 ? v1 : lerp(v0, v1, (k + 1 + (e.rnd() - 0.5) * 0.8) / parts), [x0, y0] = on(w, u, v), [x1, y1] = on(w, u, next), r = e.rnd();
      e.line(x0, y0, x1, y1, tone(u, (v + next) / 2, r), { w: th, gloss: 0.95, shadow: 0.12, twist: 0.35 });
      v = next;
    }
  }
};
/** The lip: short stitches from the outside in. `half`: the near side of it goes on the front of the cup, the far side on the back. */
const lip = (e: Emb, w: Ware, near: boolean, c: (a: number) => Rgb): void => {
  const n = Math.round((Math.PI * w.rx * 0.82) / 2.1), t = w.lip;
  for (let i = 0; i <= n; i++) {
    const a = near ? (i / n) * Math.PI : Math.PI + (i / n) * Math.PI, x = Math.cos(a), y = Math.sin(a), k = 1 - 0.35 * Math.abs(x);
    e.line(x * (w.rx + 1), y * (w.ry + 1), x * (w.rx - t), y * (w.ry - t * k), shade(c(a), (e.rnd() - 0.5) * 0.04), { w: 2.5, gloss: 1, shadow: near ? 0.5 : 0.25 });
  }
};
/** A saucer from a little above. `edge`: how far out it goes at each angle, for one that is not plain. */
const saucer = (e: Emb, rx: number, ry: number, g: Glaze, well: number, scallops = 0): void => {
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
  e.satin(out(1), (x, y, r) => {
    const px = x / rx, py = y / ry, d = Math.hypot(px, py), a = Math.atan2(py, px), slope = Math.cos(a - 3.75);
    // The rim of a saucer slopes in: the side away from the light is the side it falls on.
    let c = d > well ? mix(g.body, slope < 0 ? g.lit : g.lee, Math.abs(slope) * 0.55 * smoothstep(well, well + 0.12, d)) : mix(g.body, g.lee, 0.28 + 0.2 * px);
    if (d > 0.95) c = mix(c, g.lit, 0.35);
    return shade(c, (r - 0.5) * 0.035 - 0.06 * Math.exp(-(((d - well) / 0.035) ** 2)));
  }, 0, { w: 2.8, len: 40, gloss: 0.95, shadow: 0.12 });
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
  e.satin(S.ellipse(0, 0, w.rx - 1, w.ry - 1, 0, 44), (x, y, r) => {
    const u = x / w.rx, d = (y + Math.sqrt(Math.max(0, 1 - u * u)) * w.ry) / w.ry;
    // The light comes in over the near-left lip and lands on the far right.
    let c = mix(lining.lee, lining.body, clamp01(0.45 + u * 0.75));
    c = mix(c, lining.lit, 0.7 * Math.exp(-(((u - 0.5) / 0.3) ** 2)) * clamp01(1.1 - d));
    // Where the tea has been.
    c = mix(c, w.tea[1], 0.4 * Math.exp(-(((d - 0.3) / 0.07) ** 2)) + 0.12 * smoothstep(0.3, 1.2, d));
    return shade(c, -0.16 * smoothstep(0.5, 1.9, d) + (r - 0.5) * 0.04);
  }, 0, { w: 2.6, len: 36, gloss: 0.8, shadow: 0.1 });
  const far = (a: number): Rgb => mix(lining.lit, lining.body, 0.3 + 0.4 * Math.abs(Math.cos(a)));
  lip(e, w, false, p === 'harbour' ? far : (a) => (p === 'garden' ? mix(0xd9a766, 0xb98448, 0.5 + 0.5 * Math.cos(a)) : far(a)));
};

/** How far below the lip the tea comes when nobody has started it, and how much of the width it fills. */
export const FULL = 9, INNER = 0.955;
/** She sits a little behind the middle. The tea in front of her is another sprite, with a bite out of it the shape of her. */
export const SEAT = -12;
const brew = (p: TeaPlace, front: boolean): Recipe => (e) => {
  const w = WARE[p], rx = w.rx * INNER, ry = w.ry * INNER, tone = ramp([[0, w.tea[2]], [0.62, w.tea[1]], [0.9, w.tea[0]], [1, shade(w.tea[0], 0.05)]]), th = 2.3;
  let row = 0;
  if (!front) e.fabric(S.ellipse(0, 0, rx, ry, 0, 44), { color: w.tea[1], weave: Weave.Silk, puff: 0, shadow: 0.35 });
  for (let y = -ry + th * 0.5; y < ry; y += th * 0.8, row++) {
    if (front && y < SEAT) continue;
    const a = rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)), gap = front && y < SEAT + 9 ? 31 * Math.sqrt(Math.max(0, 1 - ((y - SEAT) / 9) ** 2)) : 0;
    // The same threads in the same places, whichever of the two this is: hence no dice but these.
    let k = 0;
    for (let x = -a; x < a - 1; k++) {
      const h1 = hash1(row * 131 + k * 17), h2 = hash1(row * 57 + k * 29 + 5), x1 = Math.min(a, x + 18 + h1 * 22), m = (x + x1) / 2;
      const d = Math.hypot(m / rx, y / ry), shine = 0.55 * Math.exp(-(((m + rx * 0.5) / (rx * 0.2)) ** 2) - ((y + ry * 0.3) / (ry * 0.36)) ** 2);
      const c = shade(mix(tone(d), 0xffe2b0, shine * (h2 > 0.35 ? 1 : 0.2)), (h1 - 0.5) * 0.05 - 0.05 * smoothstep(0.1, -0.9, y / ry));
      for (const [p0, p1] of gap > 0 && x < gap && x1 > -gap ? [[x, -gap], [gap, x1]] as const : [[x, x1]] as const) if (p1 - p0 > 1) e.line(p0, y, p1, y, c, { w: th, gloss: 1, shadow: 0.05, twist: 0.3 });
      x = x1;
    }
  }
};

/** A dog-rose, as painted on the good china: five petals that do not quite meet. */
const rose = (e: Emb, x: number, y: number, r: number, k = 1): void => {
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
    ink(e, round(w, 0.94), shade(w.glaze.lee, -0.05), { w: 2.6, even: 0.9, shadow: 0 });
    // It has been dropped on a slipway, more than once.
    for (const [u, v, l] of [[-0.12, 0.62, 9], [0.02, 0.6, 6], [0.44, 0.8, 11], [-0.55, 0.84, 7]] as const) { const [x, y] = on(w, u, v); e.line(x, y, x + l, y - 2, 0xd6d8c4, { w: 1.8, shadow: 0.1, gloss: 0.2 }); }
    lip(e, w, true, (a) => mix(0xf2ead6, 0xa9a698, clamp01(0.45 + 0.6 * Math.cos(a))));
    glint(e, w, -0.7, 0.44, 0xe9fbe9);
  },
  theatre: (e) => {
    const w = WARE.theatre, tone = glazed(w.glaze);
    felt(e, wall(w), w.glaze.body, { weave: Weave.Silk, puff: 26, shadow: 1 });
    thrown(e, w, tone);
    // Two bands, half worn off by washing-up.
    for (const [v, c, t] of [[0.17, 0x5b5f86, 4.6], [0.235, 0x8f83a0, 2.2]] as const) ink(e, round(w, v), (_x, _y, r) => (r > 0.9 ? w.glaze.body : shade(c, (r - 0.5) * 0.06)), { w: t, even: 0.95, shadow: 0 });
    // A crack. It has never let anything through.
    const crack: S.Shape = [];
    for (const [u, v] of [[0.43, 0.02], [0.4, 0.13], [0.46, 0.22], [0.42, 0.36], [0.47, 0.47], [0.45, 0.58]] as const) crack.push(...on(w, u, v));
    ink(e, crack, 0x7a6466, { w: 1.7, even: 0.4, shadow: 0 });
    lip(e, w, true, (a) => mix(0xfff6e6, 0xb09aa0, clamp01(0.45 + 0.55 * Math.cos(a))));
    // The chip, with the clay showing.
    const [cx, cy] = on(w, 0.43, 0);
    e.satin(S.blob(S.pts(cx - 13, cy - 7, cx - 3, cy - 9, cx + 11, cy - 11, cx + 9, cy - 2, cx + 1, cy + 5, cx - 8, cy + 1), 4), (_x, y, r) => shade(0xc7a27c, (y - cy) * 0.012 + (r - 0.5) * 0.08), 0.3, { w: 2, gloss: 0.1, shadow: 0.2 });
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
/** Shoulder at (0,0), lying along +x, with a hand on the end of it. */
const arm: Recipe = (e) => {
  const p = S.curve(S.pts(-1, 0.6, 6, -1.2, 12, -1.9, 17, -1));
  e.fabric(band(p, (t) => 6.6 - 1.2 * t, 2.5), { color: DOLL.linen, weave: Weave.Linen, puff: 3.2, lift: 0.95, shadow: 0.6, pitch: 1.3 });
  e.back(S.curve(S.pts(0, 2.4, 7, 0.8, 13, 0.2, 16, 1.2)), DOLL.linenDark, { w: 0.6, len: 1.7, shadow: 0 });
  e.fabric(S.ellipse(18.6, -0.4, 3.9, 3.7, 0.2, 20), { color: DOLL.linen, weave: Weave.Linen, puff: 3.4, lift: 0.95, shadow: 0.6, pitch: 1.3 });
  e.satinPath(S.pts(15.4, -3.5, 15.6, 2.4), 1, DOLL.linenDark, { w: 0.9, slant: 0, shadow: 0.2 });
};
/** One foot, up out of the water, in its sock. `darned`: one of them has been. */
const toe = (darned: boolean): Recipe => (e) => {
  const leg = wearing()?.leg, b = S.blob(S.pts(-3.9, 2, -4.3, -5, -3.6, -10.4, 0, -12.6, 3.6, -10.4, 4.3, -5, 3.9, 2), 5);
  e.fabric(b, { color: SOCK, print: Print.Stripes, angle: Math.PI / 2, color2: STRIPE, color3: SOCK, scale: 4.6, puff: 4, lift: 0.95, shadow: 0.7, ...leg });
  e.fabric(S.blob(S.pts(-3.9, -7.6, -3.4, -10.8, 0, -12.8, 3.4, -10.8, 3.9, -7.6, 0, -6.8), 5), { color: leg?.color ?? SOCK, weave: Weave.Knit, puff: 3.2, lift: 0.95, shadow: 0.35, pitch: 0.7 });
  if (!darned) return;
  // blue wool: it was what there was
  for (let i = 0; i < 4; i++) {
    e.line(-1.6 + i * 1.1, -11.6 + Math.abs(i - 1.5) * 0.3, -1.6 + i * 1.1, -8, 0x5f7fa6, { w: 0.62, shadow: 0.2 });
    e.line(-2.2, -11.1 + i * 0.95, 2.2, -11.1 + i * 0.95, 0x84a0bf, { w: 0.55, shadow: 0.1 });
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
/** Whatever she had on, hung up by its collar at (0,0), with nobody in it. The heart is to the front. It must not get wet; she could not tell you why. */
const hung: Recipe = (e) => {
  const top = wearing();
  for (const s of [-1, 1]) {
    e.fabric(band(S.curve(S.pts(s * 7, 4, s * 10.6, 9, s * 11.6, 15, s * 11, 20)), (t) => 5.6 + t * 0.6, 2.5), { color: DOLL.coat, weave: Weave.Denim, puff: 2.6, lift: 0.85, shadow: 0.7, pitch: 1.25, ...top?.sleeve });
    e.satinPath(S.pts(s * 11.2 - 3, 19.4, s * 11.2 + 3, 19.8), 2, top?.cuff ?? 0xf3e6cf, { w: 1 });
  }
  put(e, { y: 12.5 }, (q) => dollBody(q));
  // the loop
  e.stem(S.curve(S.pts(-1.6, 1.8, -1.2, -1.6, 1.2, -1.6, 1.6, 1.8)), 0xf3e6cf, { w: 0.9, shadow: 0.4 });
};

/** Atlas names and how finely each is sewn, as a multiple of everything else. */
export const TEA_ART: readonly (readonly [name: string, recipe: Recipe, k: number])[] = [
  ...(['garden', 'harbour', 'theatre', 'kitchen'] as const).flatMap((p) => [
    [`tea/${p}/in`, inside(p), 1], [`tea/${p}/tea`, brew(p, false), 1], [`tea/${p}/near`, brew(p, true), 1], [`tea/${p}/out`, outside[p], 1], [`tea/${p}/ear`, handle(p), 1],
  ] as const),
  ['tea/garden/saucer', (e) => saucer(e, 206, 80, GLAZE.garden, 0.55, 14), 1],
  ['tea/kitchen/saucer', (e) => saucer(e, 206, 80, GLAZE.kitchen, 0.55), 1],
  ['tea/theatre/saucer', (e) => saucer(e, 172, 66, { lit: 0xa9bd9a, body: 0x6f8c76, lee: 0x3f5450, rim: 0x86a08c }, 0.6), 1],
  ['tea/torso', torso, 3.2], ['tea/arm', arm, 3.2], ['tea/toeA', toe(false), 3.2], ['tea/toeB', toe(true), 3.2],
  ['tea/bootA', boot(0), 3], ['tea/bootB', boot(0.05), 3], ['tea/coat', hung, 3],
];

// ------------------------------------------------------------------------------------------------ the biscuit tin, thirty years of it

/** Standing on (0,0), which is the middle of its near edge. It has been to everything, and looks more like it every time. */
export const TIN = { w: 184, h: 86, back: 34, in: 10 };
const GREEN: Rgb = 0x3c6a57, TRIM: Rgb = 0xc9a25c;
const tinBack = (age: number): Recipe => (e) => {
  const { w, h, back, in: k } = TIN, a = w / 2, y = -h;
  const mouth = S.blob(S.pts(-a + 4, y + 1, -a + k + 2, y - back + 5, -a + k + 12, y - back, a - k - 12, y - back, a - k - 2, y - back + 5, a - 4, y + 1, a - 12, y + 6, -a + 12, y + 6), 3);
  e.fabric(mouth, { color: 0x3a3230, weave: Weave.Felt, puff: 3, shadow: 0.8 });
  // the far side of the inside, which is plain tin, and the paper that goes round it
  e.satin(S.pts(-a + k, y - back + 1, a - k, y - back + 1, a - k - 3, y + 2, -a + k + 3, y + 2), (x, py, r) => shade(mix(0xa99f92, 0x5d5250, clamp01((py - y + back) / back + 0.1)), (r - 0.5) * 0.05 + x * 0.0004), 1.571, { w: 2.4, len: 30, gloss: 0.8, shadow: 0.1 });
  e.satinPath(S.curve(S.pts(-a + k - 1, y - back + 1, 0, y - back - 1, a - k + 1, y - back + 1)), 4.4, (x, _y, r) => shade(age > 1 && r > 0.8 ? 0x9b8f86 : 0xd9ccb4, (r - 0.5) * 0.06 - x * 0.0006), { w: 2, slant: 0, gloss: 1, shadow: 0.4 });
  for (let i = 0; i < 21; i++) { const x = lerp(-a + k + 6, a - k - 6, i / 20), q = i % 2 ? 7 : 2; e.line(x - 4, y - back + 12 - q, x + 4, y - back + 5 + q, i % 2 ? 0xf6efe0 : 0xd8cfc0, { w: 3, gloss: 0.3, shadow: 0.35 }); }
};
const tinFront = (age: number): Recipe => (e) => {
  const { w, h } = TIN, a = w / 2, body = [-a, -h, a, -h, a - 1, -9, ...S.arc(a - 11, -8, 10, 9, 0, Math.PI / 2, 5), ...S.arc(-a + 11, -8, 10, 9, Math.PI / 2, Math.PI, 5), -a + 1, -9];
  felt(e, body, GREEN, { puff: 12, shadow: 1, weave: Weave.Silk });
  const tone = (x: number, r: number): Rgb => {
    const u = x / a, corner = smoothstep(0.86, 0.99, Math.abs(u));
    return shade(mix(mix(GREEN, 0x7fae92, 0.75 * Math.exp(-(((u + 0.84) / 0.07) ** 2)) + 0.22 * Math.exp(-(((u + 0.4) / 0.5) ** 2))), 0x1f3a38, 0.6 * smoothstep(0.2, 1, u) + 0.4 * corner * (u > 0 ? 1 : 0.3)), (r - 0.5) * 0.045);
  };
  e.satin(body, (x, _y, r) => tone(x, r), 1.571, { w: 2.8, len: 42, gloss: 0.95, shadow: 0.12 });
  // a cream label the shape of a loaf, a sprig on it, and a gilt line that is mostly gone by the end
  const lab = S.blob(S.pts(-58, -43, -50, -64, -24, -68, 0, -71, 24, -68, 50, -64, 58, -43, 50, -22, 24, -18, 0, -15, -24, -18, -50, -22), 4);
  e.fabric(lab, { color: age > 1 ? 0xdccfae : 0xf0e4c6, weave: Weave.Silk, puff: 2, shadow: 0.3, pitch: 1.2, worn: age * 0.14 });
  e.stem(lab, (x, _y, r) => (age * 0.17 > r * (1.2 - Math.abs(x) / 120) ? shade(GREEN, 0.05) : TRIM), { w: 2.2, closed: true, gloss: 0.9, shadow: 0.2 });
  e.stem(S.curve(S.pts(-38, -36, -14, -43, 10, -42, 38, -52)), 0x6f8a5a, { w: 2, shadow: 0.2 });
  for (const [x, y, l, d] of [[-28, -39, 17, -2.2], [-18, -42, 17, 0.8], [-2, -43, 18, -1.9], [8, -42, 16, 0.7], [24, -47, 15, -2.1], [30, -49, 13, 0.4]] as const) e.satin(S.leaf(x, y, l, 7.5, d, 0.45), (_x, _y, r) => shade(d < 0 ? 0x8fa76a : 0x6f8a5a, (r - 0.5) * 0.06), d + 0.6, { w: 1.7, gloss: 0.5, shadow: 0.2 });
  for (const [x, y] of [[-33, -51], [15, -57], [-8, -29]] as const) { e.knot(x, y, 3.4, 0xa9695e); e.knot(x + 5, y + 3, 2.6, 0x96574f); }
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
/** A small brown bird, on the lid. It was only a biscuit tin. */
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
/** Leaning on whatever is behind it, picture side out. (0,0) is the middle of the edge it stands on. */
const lid = (age: number): Recipe => (e) => {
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
const BISCUITS: Record<Biscuit, Recipe> = {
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
(TEA_ART as [string, Recipe, number][]).push(
  ...([0, 1, 2, 3] as const).flatMap((n): [string, Recipe, number][] => [[`tea/tinB${n}`, tinBack(n), 1], [`tea/tinF${n}`, tinFront(n), 1], [`tea/lid${n}`, lid(n), 1]]),
  ...(Object.keys(BISCUITS) as Biscuit[]).map((k): [string, Recipe, number] => [`tea/bis/${k}`, BISCUITS[k], 1.2]),
);
