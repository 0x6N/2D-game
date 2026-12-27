// The workbasket. Everything the pictures in the tin have in common: two dozen threads, an outline with some life in it,
// the long-and-short shading that turns a flat shape round, a hand to write with, and the things that one family's house,
// harbour and theatre are full of. The lamp is always at the top left.
//
// Two sorts of helper. A WAY OF SEWING (ink, turn, hatch, tube, steam, grass, water...) goes exactly where you tell it. A THING
// (paper, peg, shoe, coat, linnet, pocket...) is drawn upright round its own (0,0): move it, turn it and size it with put().
import { type Emb, type FabricOpts, Kind, type Paint, STITCH_FLOATS, type StitchOpts, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { clamp01, lerp, pointInPolygon, smoothstep } from '../../core/math.ts';
import { hash1 } from '../../core/rng.ts';
import type { Recipe } from '../../gfx/atlas.ts';

// ------------------------------------------------------------------------------------------------ threads

/** The threads. Household cottons, a little sun-faded. Mix and shade from these rather than reaching for a new one. */
export const C = {
  // whites and papers
  milk: 0xfdf8ea, cream: 0xf4e8cf, oat: 0xdfcda6, string: 0xbfa476,
  // darks: never use black
  ink: 0x3b3042, bark: 0x553829, slate: 0x66708a, pewter: 0xabb2bb,
  // browns and golds
  conker: 0x8d5133, biscuit: 0xc48f5b, honey: 0xdf9f3c, butter: 0xf0d48a,
  // greens
  bottle: 0x2f5b4c, moss: 0x5d7c44, leaf: 0x86a65a, sage: 0xb3c494,
  // blues
  navy: 0x2e4066, delft: 0x4f78a8, duck: 0x5c9793, sky: 0xa3c0cd,
  // pinks and purples
  blush: 0xf0c6b4, rose: 0xd4867f, coral: 0xcf7148, plum: 0x6a3d61, lilac: 0xb19fc2,
  /** The only red there is to spare: old wool, brick rather than scarlet. The bright one belongs to the player (and to Pocket's hair). */
  madder: 0xa4473c,
} as const satisfies Record<string, Rgb>;

/** Where shadows fall: down and to the right. put() turns this the other way while it works, so that a claw upside down is still lit from the window. */
let lee: readonly [number, number] = [0.6, 0.8];

// ------------------------------------------------------------------------------------------------ moving things

export interface Place {
  x?: number;
  y?: number;
  rot?: number;
  s?: number;
  flip?: boolean;
}
/**
 * Sews something round its own (0,0), then moves, turns, sizes or mirrors the whole of it, cloth and all. Thread is sized with the rest: at s = 0.5
 * a 2 is a 1. Anything that asks where the lamp is (ink, turn, tube, foliage) still gets the right answer inside.
 */
export const put = (e: Emb, o: Place, f: Recipe): void => {
  const n0 = e.n, k0 = e.ops.length, s = o.s ?? 1, m = o.flip ? -1 : 1, a = o.rot ?? 0, c = Math.cos(a), n = Math.sin(a), X = o.x ?? 0, Y = o.y ?? 0, F = STITCH_FLOATS, was = lee;
  lee = [(was[0] * c + was[1] * n) * m, was[1] * c - was[0] * n];
  try {
    f(e);
  } finally {
    lee = was;
  }
  const d = e.data;
  const tx = (x: number, y: number): number => X + (x * m * c - y * n) * s, ty = (x: number, y: number): number => Y + (x * m * n + y * c) * s;
  for (let i = n0 * F; i < e.n * F; i += F) {
    const x = d[i]!, y = d[i + 1]!, x1 = d[i + 2]!, y1 = d[i + 3]!;
    d[i] = tx(x, y);
    d[i + 1] = ty(x, y);
    d[i + 4]! *= s;
    if (d[i + 5] === Kind.Thread) {
      d[i + 2] = tx(x1, y1);
      d[i + 3] = ty(x1, y1);
    } else {
      d[i + 2] = x1 * s;
      d[i + 3] = y1 * m + a;
    }
  }
  for (const p of e.ops.slice(k0)) if (p.t === 'f') {
    p.shape = p.shape.map((v, i) => (i & 1 ? ty(p.shape[i - 1]!, v) : tx(v, p.shape[i + 1]!)));
    const q = p.o;
    p.o = { ...q, angle: (q.angle ?? 0) * m + a, puff: (q.puff ?? 0) * s, pitch: (q.pitch ?? 1.7) * s, scale: (q.scale ?? 12) * s, fray: (q.fray ?? 0) * s };
  }
};

/** Sews `f` flat, then bends it: lettering round a tin, a flag in the wind. `to` says where each point ends up. Keep it gentle. */
export const warp = (e: Emb, to: (x: number, y: number) => readonly [number, number], f: Recipe): void => {
  const n0 = e.n, k0 = e.ops.length;
  f(e);
  const d = e.data;
  for (let i = n0 * STITCH_FLOATS; i < e.n * STITCH_FLOATS; i += STITCH_FLOATS) for (const j of d[i + 5] === Kind.Thread ? [i, i + 2] : [i]) [d[j], d[j + 1]] = to(d[j]!, d[j + 1]!);
  for (const p of e.ops.slice(k0)) if (p.t === 'f') {
    const q: S.Shape = [];
    for (let i = 0; i < p.shape.length; i += 2) q.push(...to(p.shape[i]!, p.shape[i + 1]!));
    p.shape = q;
  }
};

/** Which way is out, all round a closed shape: evenly spaced points with an outward normal. */
export const edge = (shape: S.Shape, step: number): { x: number; y: number; nx: number; ny: number; tx: number; ty: number }[] => {
  let area = 0;
  for (let i = 0, n = shape.length / 2, j = n - 1; i < n; j = i++) area += shape[j * 2]! * shape[i * 2 + 1]! - shape[i * 2]! * shape[j * 2 + 1]!;
  const g = area > 0 ? 1 : -1;
  return S.resample(shape, step, true).map((p) => ({ x: p.x, y: p.y, nx: p.ty * g, ny: -p.tx * g, tx: p.tx, ty: p.ty }));
};

// ------------------------------------------------------------------------------------------------ ways of sewing

/** A cut piece of felt: soft edge, a little stuffing, a contact shadow. The start of most things. */
export const felt = (e: Emb, shape: S.Shape, color: Rgb, o: Partial<FabricOpts> = {}): void =>
  void e.fabric(shape, { color, weave: Weave.Felt, puff: 9, lift: 0.8, shadow: 0.75, pitch: 1.7, ...o });

/**
 * The outline. Stem stitch with a hand behind it: heavy where the shape turns away from the lamp, thinning to nothing where the light
 * falls, tapering at both ends if the line is open. `even` 0..1 is how much weight it keeps on the lit side.
 */
export const ink = (e: Emb, path: S.Shape, c: Paint = C.ink, o: StitchOpts & { closed?: boolean; even?: number } = {}): void => {
  const w = o.w ?? 1.9, L = o.len ?? w * 3.5, even = o.even ?? 0.35;
  if (o.closed) {
    const s = edge(path, L * 0.5), m = s.length;
    for (let i = 0; i < m; i++) {
      const a = s[i]!, b = s[(i + 2) % m]!, k = lerp(even, 1, smoothstep(-0.75, 0.55, a.nx * lee[0] + a.ny * lee[1])) * (0.92 + 0.16 * e.rnd());
      if (k > 0.24) e.line(a.x, a.y, b.x, b.y, c, { shadow: 0.35, gloss: 0.35, ...o, w: w * k });
    }
    return;
  }
  const s = S.resample(path, L * 0.5), m = s.length;
  for (let i = 0; i < m - 1; i++) {
    const a = s[i]!, b = s[Math.min(m - 1, i + 2)]!, u = m > 2 ? i / (m - 2) : 0.5, k = lerp(even, 1, Math.sin(Math.PI * clamp01(0.08 + u * 0.84)) ** 0.6);
    e.line(a.x, a.y, b.x, b.y, c, { shadow: 0.35, gloss: 0.35, ...o, w: w * k });
  }
};

/**
 * Long and short stitch along one side of a shape: the shadow that turns it round. Lies along the edge that faces `toward` (radians; by
 * default away from the lamp) and reaches `depth` into the shape. Give it a darker thread than the ground. Do it twice, the second time
 * darker and half as deep, for something that has to look heavy; do it with a pale thread and `toward: LIT` for the light.
 */
export const turn = (e: Emb, shape: S.Shape, c: Paint, o: StitchOpts & { depth?: number; toward?: number; wrap?: number; lay?: number } = {}): void => {
  const w = o.w ?? 1.9, lamp = o.toward === LIT, away = o.toward === undefined, tx = away ? lee[0] : lamp ? -lee[0] : Math.cos(o.toward!), ty = away ? lee[1] : lamp ? -lee[1] : Math.sin(o.toward!), depth = o.depth ?? 14, wrap = o.wrap ?? 0.1;
  edge(shape, o.spacing ?? w * 0.95).forEach((p, i) => {
    const d = p.nx * tx + p.ny * ty;
    if (d < wrap) return;
    const k = ((d - wrap) / (1 - wrap)) ** 0.7, l = depth * (0.3 + 0.7 * k) * (i % 2 ? 0.62 : 1) * (0.88 + 0.24 * e.rnd());
    let ux = -p.nx, uy = -p.ny;
    if (o.lay !== undefined) {
      const c0 = Math.cos(o.lay), s0 = Math.sin(o.lay), g = c0 * ux + s0 * uy < 0 ? -1 : 1;
      ux = c0 * g;
      uy = s0 * g;
    }
    e.line(p.x - ux * w * 0.15, p.y - uy * w * 0.15, p.x + ux * l, p.y + uy * l, c, { shadow: 0.12, gloss: 0.4, twist: 0.3, ...o, w });
  });
};
/** `toward: LIT` is the side the lamp is on, whichever way up you are. */
export const LIT = 0.93 + Math.PI;

/** Broken parallel stitches laid across a shape with the ground showing between: grain, fur, straw, corrugation, a hatched shadow. */
export const hatch = (e: Emb, shape: S.Shape | S.Shape[], c: Paint, angle: number, gap: number, o: StitchOpts = {}): void =>
  void e.fill(shape, c, angle, { w: 1.2, len: gap * 5, jitter: 0.7, shadow: 0.12, gloss: 0.3, twist: 0.3, spacing: gap, ...o });

/**
 * Fur, feathers, thatch, wool: short stitches that lie the way `dir` says and overlap like slates, the ones nearest the head laid last.
 * `lie` is roughly which way the whole coat runs; `but` is a hole to leave, where something will cover it. One stitch for every w * len / 2 of area.
 */
export const pelt = (e: Emb, shape: S.Shape, c: Paint, dir: (x: number, y: number) => number, o: StitchOpts & { lie?: number; dense?: number; but?: S.Shape } = {}): void => {
  const w = o.w ?? 2.6, L = o.len ?? 10, k = o.dense ?? 1, dy = (w * 0.92) / k, dx = (L * 0.56) / k, a = o.lie ?? dir(0, 0), ca = Math.cos(a), sa = Math.sin(a), b = S.bounds(shape), at: [number, number, number][] = [];
  const R = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2 + L, mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
  for (let v = -R, j = 0; v <= R; v += dx, j++) for (let u = -R + (j % 2) * dy * 0.5; u <= R; u += dy) {
    const p = v + (e.rnd() - 0.5) * dx * 0.8, q = u + (e.rnd() - 0.5) * dy * 0.7, x = mx + ca * p - sa * q, y = my + sa * p + ca * q;
    if (pointInPolygon(x, y, shape) && !(o.but && pointInPolygon(x, y, o.but))) at.push([p, x, y]);
  }
  for (const [, x, y] of at.sort((p, q) => q[0] - p[0])) {
    const g = dir(x, y) + (e.rnd() - 0.5) * (o.jitter ?? 0.24), l = L * (0.8 + 0.4 * e.rnd());
    e.line(x - Math.cos(g) * l * 0.4, y - Math.sin(g) * l * 0.4, x + Math.cos(g) * l * 0.6, y + Math.sin(g) * l * 0.6, c, { shadow: 0.14, gloss: 0.35, twist: 0.25, ...o, w });
  }
};

/** Soft marks under a thing, so that it stands on the cloth and does not float over it. A dozen or so stitches. */
export const seat = (e: Emb, x: number, y: number, w: number, c: Rgb = 0x5b5468, o: { h?: number; n?: number } = {}): void => {
  const n = o.n ?? 4, h = o.h ?? 9;
  for (let j = 0; j < n; j++) {
    const v = (j + 0.5) / n, hw = (w / 2) * Math.sqrt(1 - (v * 0.92) ** 2), yy = y + v * h;
    for (let u = -hw + e.rnd() * 5; u < hw - 3; ) {
      const l = 7 + e.rnd() * 9;
      e.line(x + u, yy, x + Math.min(hw, u + l), yy + 0.3, c, { w: 1.5, shadow: 0, gloss: 0.1, twist: 0.2 });
      u += l + 2.6 + e.rnd() * 3 + v * 4;
    }
  }
};

// ------------------------------------------------------------------------------------------------ metal, glass, wood, water

export type Metal = 'brass' | 'steel' | 'tin' | 'copper' | 'iron';
const METAL: Record<Metal, (t: number) => Rgb> = {
  brass: ramp([[0, 0x7a5528], [0.14, 0xb9853a], [0.3, 0xf8e3a0], [0.42, 0xdba84e], [0.68, 0xa87432], [0.88, 0x6f4a26], [1, 0xa57a3e]]),
  steel: ramp([[0, 0x6b7686], [0.14, 0xa0abb8], [0.3, 0xf0f1ee], [0.42, 0xbcc4cc], [0.68, 0x8a95a4], [0.88, 0x5a6475], [1, 0x8d97a5]]),
  tin: ramp([[0, 0x7d8387], [0.16, 0xaeb2b1], [0.3, 0xe6e4db], [0.45, 0xbabcb8], [0.7, 0x90959a], [0.9, 0x676d76], [1, 0x92979b]]),
  copper: ramp([[0, 0x6e3524], [0.14, 0xa75a38], [0.3, 0xf3c09a], [0.42, 0xcd8053], [0.68, 0x954d30], [0.88, 0x5f3022], [1, 0x9a5a3c]]),
  iron: ramp([[0, 0x2c2a33], [0.16, 0x474552], [0.3, 0x8b8995], [0.42, 0x55535f], [0.7, 0x35333d], [0.9, 0x25232b], [1, 0x45434e]]),
};
/** Colours round a cylinder of the stuff, 0 at the lamp side to 1 at the far side. */
export const metal = (m: Metal): ((t: number) => Rgb) => METAL[m];
/** The same roundness in any colour: tins, candles, chimneys, sleeves. */
export const rounded = (c: Rgb, k = 1): ((t: number) => Rgb) => ramp([[0, shade(c, -0.1 * k)], [0.28, shade(c, 0.12 * k)], [0.46, c], [0.78, shade(c, -0.15 * k)], [0.92, shade(c, -0.2 * k)], [1, shade(c, -0.1 * k)]]);

/** Threads laid along a cylinder, each the colour of its own place round it. `axis` is the way the cylinder lies. `across` overrides where 0..1 falls. */
export const tube = (e: Emb, shape: S.Shape, tone: (t: number) => Rgb, o: StitchOpts & { axis?: number; across?: (x: number, y: number) => number } = {}): void => {
  const ax = o.axis ?? Math.PI / 2, nx = Math.sin(ax), ny = -Math.cos(ax), sg = nx * lee[0] + ny * lee[1] < 0 ? -1 : 1;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < shape.length; i += 2) {
    const v = (shape[i]! * nx + shape[i + 1]! * ny) * sg;
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const at = o.across ?? ((x: number, y: number): number => ((x * nx + y * ny) * sg - lo) / (hi - lo));
  e.satin(shape, (x, y, r) => shade(tone(clamp01(at(x, y) + (r - 0.5) * 0.05)), (r - 0.5) * 0.02), ax, { w: 2.2, len: 34, gloss: 0.8, shadow: 0.25, ...o });
};

/**
 * A band round a cylinder: the rim of a bucket, the lip of a tin, the hoop of a barrel. `half` is the part of the ellipse you can see: the
 * front of a thing you look down on, the back of its mouth, or the whole ring. The stitches stand upright, so the ends stay clean.
 */
export const hoop = (e: Emb, x: number, y: number, rx: number, ry: number, h: number, tone: (t: number) => Rgb, half: 'front' | 'back' | 'all' = 'front', o: StitchOpts = {}): void => {
  const w = o.w ?? 1.9, n = Math.round((rx * 2.2) / (w * 0.8));
  for (const g of half === 'all' ? [-1, 1] : [half === 'front' ? 1 : -1]) for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI, u = -Math.cos(a), yy = y + g * Math.sin(a) * ry;
    e.line(x + u * rx, yy - h / 2, x + u * rx, yy + h / 2, shade(tone(clamp01(0.5 + u * 0.5)), (e.rnd() - 0.5) * 0.04), { gloss: 0.9, shadow: 0.4, ...o, w });
  }
};

/** Glass: hardly there. A few pale laid threads with the cloth showing through, a dark rim, and one bright window in it. */
export const glass = (e: Emb, shape: S.Shape, tint: Rgb = 0xc9d8cf, o: { rim?: Rgb; gap?: number; angle?: number } = {}): void => {
  e.fill(shape, tint, o.angle ?? 1.35, { w: 1.3, len: 26, spacing: o.gap ?? 3.4, shadow: 0, gloss: 0.9, jitter: 0.5 });
  turn(e, shape, mix(tint, 0x5e7a78, 0.45), { depth: 9, w: 1.4, spacing: 2.2 });
  ink(e, shape, o.rim ?? 0x5e7a78, { closed: true, w: 1.7, even: 0.6 });
};

/** A board: felt the colour of the wood, with the grain run along it. Give `grain` the way the board lies. */
export const wood = (e: Emb, shape: S.Shape, c: Rgb = C.biscuit, o: { grain?: number; gap?: number; edge?: Rgb | null; puff?: number } = {}): void => {
  const g = o.grain ?? 0;
  e.fabric(shape, { color: c, weave: Weave.Felt, puff: o.puff ?? 4, lift: 0.9, shadow: 0.7, pitch: 1.8 });
  hatch(e, shape, (_x, _y, r) => shade(c, r < 0.68 ? -0.07 - r * 0.09 : 0.07), g, o.gap ?? 4.2, { w: 1.1, len: 24 });
  if (o.edge !== null) ink(e, shape, o.edge ?? shade(c, -0.3), { closed: true, w: 1.6 });
};

/** Lines of water: each row a little longer and darker than the one before, broken where the light is. */
export const water = (e: Emb, x0: number, x1: number, y: number, rows = 3, o: { gap?: number; c?: readonly Rgb[]; w?: number; amp?: number; wave?: number } = {}): void => {
  const c = o.c ?? [C.milk, C.sky, C.delft], gap = o.gap ?? 7, amp = o.amp ?? 2.4, wl = o.wave ?? 17;
  for (let j = 0; j < rows; j++) {
    const ins = (rows - 1 - j) * 5 * (j % 2 ? 1.4 : 0.6), a = x0 + ins + e.rnd() * 8, b = x1 - ins - e.rnd() * 8, brk = lerp(a, b, 0.3 + e.rnd() * 0.4), p: S.Shape = [], q: S.Shape = [];
    for (let x = a; x < b; x += 2.4) (x < brk - 5 ? p : x > brk + 5 ? q : []).push(x, y + j * gap - Math.abs(Math.sin((x / wl) * Math.PI + j * 1.3)) * amp);
    for (const l of [p, q]) if (l.length > 6) e.stem(l, c[Math.min(c.length - 1, j)]!, { w: o.w ?? 2, gloss: 0.6, shadow: 0.3 });
  }
};

// ------------------------------------------------------------------------------------------------ air and garden

/** Steam, breath, a smell of cooking: wisps that swell and go out. Visible on pale cloth because each has a grey ghost beside it. */
export const steam = (e: Emb, x: number, y: number, h: number, o: { n?: number; spread?: number; c?: Rgb; ghost?: Rgb; w?: number } = {}): void => {
  const n = o.n ?? 3, sp = o.spread ?? 13;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) - 0.5 : 0, k = h * (1 - Math.abs(u) * 0.5) * (0.85 + 0.3 * e.rnd()), a = x + u * sp * (n - 1), b = 5 + 3 * e.rnd(), g = i % 2 ? -1 : 1;
    const p = S.curve(S.pts(a, y, a + b * g, y - k * 0.28, a - b * 0.8 * g, y - k * 0.6, a + b * 0.7 * g, y - k * 0.86, a + b * 0.2 * g, y - k));
    ink(e, p.map((v, j) => v + (j & 1 ? 0.9 : 1.5)), o.ghost ?? 0x9a93a6, { w: (o.w ?? 2.8) * 0.8, even: 0.3, shadow: 0 });
    ink(e, p, o.c ?? C.milk, { w: o.w ?? 2.8, even: 0.3, shadow: 0.1, gloss: 0.7 });
  }
};

/** Tufts along a line: single straight stitches, some bent over. */
export const grass = (e: Emb, x0: number, x1: number, y: number | ((x: number) => number), o: { h?: number; every?: number; c?: readonly Rgb[] } = {}): void => {
  const c = o.c ?? [C.moss, C.leaf, 0x739253], h = o.h ?? 15;
  for (let x = x0; x <= x1; x += (o.every ?? 4) * (0.6 + 0.8 * e.rnd())) {
    const l = h * (0.5 + 0.6 * e.rnd()), a = -Math.PI / 2 + (e.rnd() - 0.5) * 0.9 + (e.rnd() < 0.2 ? 0.4 : 0), by = typeof y === 'number' ? y : y(x), mx = x + Math.cos(a) * l * 0.6, my = by + Math.sin(a) * l * 0.6, b = a + (e.rnd() - 0.5) * 0.9, col = c[Math.floor(e.rnd() * c.length)]!;
    e.line(x, by, mx, my, col, { w: 2, shadow: 0.3 });
    e.line(mx, my, mx + Math.cos(b) * l * 0.45, my + Math.sin(b) * l * 0.45, shade(col, 0.05), { w: 1.4, shadow: 0.2 });
  }
};

/** A leaf worth looking at: two halves of slanted satin, light and shade, and a rib down the middle. (x,y) is where it joins the stalk. */
export const foliage = (e: Emb, x: number, y: number, l: number, wd: number, a: number, o: { c?: Rgb; rib?: Rgb; curl?: number; w?: number; belly?: number } = {}): void => {
  const c = o.c ?? C.leaf, w = o.w ?? 1.9, curl = o.curl ?? 0.25, m = Math.max(4, Math.round(l / (w * 0.92))), rib: S.Shape = [x, y], belly = o.belly ?? 0.42;
  let px = x, py = y;
  const lit = -Math.sin(a) * lee[0] + Math.cos(a) * lee[1] > 0 ? -1 : 1;
  for (let i = 0; i < m; i++) {
    const u = (i + 0.5) / m, g = a + curl * u, gc = Math.cos(g), gs = Math.sin(g), v = u < belly ? u / belly : (1 - u) / (1 - belly), h = wd * 0.5 * Math.sin(v * Math.PI * 0.5) ** 0.8;
    px += (gc * l) / m;
    py += (gs * l) / m;
    rib.push(px, py);
    if (h > 0.5) for (const sd of [-1, 1]) e.line(px - gc * h * 0.25, py - gs * h * 0.25, px - gs * h * sd + gc * h * 0.75, py + gc * h * sd + gs * h * 0.75, shade(c, (sd === lit ? 0.05 : -0.08) + (e.rnd() - 0.5) * 0.03), { w, gloss: 0.5, shadow: 0.2 });
  }
  e.back(rib, o.rib ?? shade(c, -0.17), { w: w * 0.62, len: 5, shadow: 0.1 });
};

/** A daisy on a stalk, head at (x,y), foot at (fx,fy). */
export const daisy = (e: Emb, x: number, y: number, r: number, fx: number, fy: number, petals: Rgb = C.milk): void => {
  e.stem(S.curve(S.pts(fx, fy, lerp(fx, x, 0.5) + (x - fx) * 0.3 + 1, lerp(fy, y, 0.5), x, y)), C.moss, { w: 1.8 });
  e.flower(x, y, r, petals, C.honey, 9, { w: Math.max(1.3, r * 0.2), shadow: 0.4 });
};

// ------------------------------------------------------------------------------------------------ string, cloth, paper

/** Rope or string, whipped tight, with its own shadow under it. */
export const twine = (e: Emb, path: S.Shape, w = 2.4, c: Rgb = C.oat, o: StitchOpts = {}): void => {
  e.back(path.map((v, i) => v + w * (i & 1 ? 0.5 : 0.36)), shade(c, -0.36), { w: w * 0.8, len: w * 3.4, shadow: 0, gloss: 0.1 });
  e.stem(path, (_x, _y, r) => shade(c, (r - 0.5) * 0.09), { w, len: w * 2.7, shadow: 0.3, gloss: 0.3, ...o });
};

export interface DrapeOpts {
  /** How many folds. */
  n?: number;
  /** How much wider at the hem than at the rail. */
  flare?: number;
  /** How far the hem dips under each fold. */
  dip?: number;
  /** Depth of the folds, 1 for velvet, 0.5 for a net. */
  k?: number;
  w?: number;
  seed?: number;
  weave?: Weave;
}
/** A curtain, hanging. Satin from rail to hem: the folds are only the colour of the thread. Returns its outline: slice(4) is the hem, right to left. */
export const drape = (e: Emb, x0: number, x1: number, y0: number, y1: number, c: Rgb, o: DrapeOpts = {}): S.Shape => {
  const n = o.n ?? 6, fl = o.flare ?? 1.04, mid = (x0 + x1) / 2, hw = (x1 - x0) / 2, dip = o.dip ?? 3.4, k = o.k ?? 1, seed = o.seed ?? 5, cut = [0];
  for (let i = 0; i < n; i++) cut.push(cut[i]! + 0.7 + hash1(seed * 17 + i) * 0.7);
  const all = cut[n]!, at = cut.map((v) => v / all), wide = (y: number): number => hw * lerp(1, fl, (y - y0) / (y1 - y0)), p: S.Shape = [x0, y0, x1, y0];
  for (let i = n - 1; i >= 0; i--) for (let j = 4; j >= (i ? 1 : 0); j--) {
    const u = lerp(at[i]!, at[i + 1]!, j / 4);
    p.push(mid + (u * 2 - 1) * hw * fl, y1 + Math.sin((j / 4) * Math.PI) * dip);
  }
  e.fabric(p, { color: shade(c, -0.05), weave: o.weave ?? Weave.Felt, puff: 6, lift: 0.7, shadow: 0.9 });
  e.satin(p, (x, y, r) => {
    const u = clamp01((x - mid) / (2 * wide(y)) + 0.5);
    let i = 0;
    while (i < n - 1 && at[i + 1]! < u) i++;
    const t = (u - at[i]!) / (at[i + 1]! - at[i]!), h = hash1(seed * 31 + i) * 0.05;
    return shade(c, k * (0.115 * Math.exp(-(((t - 0.3) / 0.2) ** 2)) - 0.17 * smoothstep(0.55, 0.95, t) - 0.09 * smoothstep(0.1, 0, t) + h - 0.02 + (r - 0.5) * 0.035));
  }, Math.PI / 2, { w: o.w ?? 2.6, len: 46, gloss: 0.6, shadow: 0.2 });
  return p;
};
/**
 * Net curtain, veil, muslin: threads laid far enough apart to see through, bunched into folds. Put something dark behind it. `shape` is what it covers;
 * folds run down it, `every` apart. About 200 stitches for a window.
 */
export const net = (e: Emb, shape: S.Shape, c: Rgb = 0xe4deea, o: { gap?: number; every?: number; w?: number } = {}): void => {
  const every = o.every ?? 19, w = o.w ?? 1.7;
  e.satin(shape, (x, _y, r) => { const t = ((x / every) % 1 + 1) % 1; return shade(c, 0.05 * Math.cos(t * 6.283) - 0.11 * Math.exp(-(((t - 0.62) / 0.14) ** 2)) + (r - 0.5) * 0.05); }, Math.PI / 2, { w, spacing: o.gap ?? 3, len: 44, gloss: 0.4, shadow: 0.12, jitter: 0.8 });
};
/** Folds hanging in a cloth from a line of gathers: satin valleys that die away downwards. `x0..x1` at the top, spreading by `flare`. */
export const folds = (e: Emb, x0: number, x1: number, y0: number, y1: number, c: Rgb, o: { n?: number; flare?: number; w?: number; lit?: Rgb } = {}): void => {
  const n = o.n ?? 6, mid = (x0 + x1) / 2, fl = o.flare ?? 1.1;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.35 + 0.4 * e.rnd()) / n, a = lerp(x0, x1, u), b = mid + (a - mid) * fl, l = lerp(0.55, 1, e.rnd()), yy = lerp(y0, y1, l), xx = lerp(a, b, l), p = S.curve(S.pts(a, y0, lerp(a, xx, 0.5) + 1.2, lerp(y0, yy, 0.5), xx, yy));
    ink(e, p, shade(c, -0.12), { w: o.w ?? 3, even: 0.25, shadow: 0.1 });
    ink(e, p.map((v, j) => v - (j & 1 ? 0 : (o.w ?? 3) * 0.8)), o.lit ?? shade(c, 0.08), { w: (o.w ?? 3) * 0.6, even: 0.2, shadow: 0 });
  }
};

export interface PaperOpts {
  c?: Rgb;
  puff?: number;
  shadow?: number;
  /** Torn off a pad along the top. */
  torn?: boolean;
  /** Height of a fancy cut edge: 1 for a postcard or a stamp. */
  deckle?: number;
  /** A printed line just inside the edge. */
  border?: Rgb;
}
/** A piece of paper or card, `w` by `h` about (0,0), cut by hand so that nothing is quite square. Returns its outline. */
export const paper = (e: Emb, w: number, h: number, o: PaperOpts = {}): S.Shape => {
  const a = w / 2, b = h / 2, off = (k: number): number => (hash1(Math.round(w * 13 + h * 7) + k * 31) - 0.5) * Math.min(2.4, w * 0.03), p: S.Shape = [];
  const q = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y], i) => [x! + off(i), y! + off(i + 9)] as const);
  q.forEach(([x0, y0], k) => {
    const [x1, y1] = q[(k + 1) % 4]!, flat = k % 2 === 0, torn = o.torn && k === 0, n = torn ? Math.round(w / 4.5) : o.deckle ? Math.round((flat ? w : h) / 5.4) : 2;
    for (let i = 0; i < n; i++) {
      const r = i === 0 ? 0 : torn ? (i % 2 ? 1.5 : -0.7) * (0.5 + hash1(i * 7 + 3)) : (o.deckle ?? 0) * (i % 2 ? 0.9 : -0.6);
      p.push(lerp(x0, x1, i / n) + (flat ? 0 : r), lerp(y0, y1, i / n) + (flat ? r : 0));
    }
  });
  e.fabric(p, { color: o.c ?? C.cream, weave: Weave.Felt, pitch: 1.1, gloss: 0.12, puff: o.puff ?? 3, lift: 0.65, shadow: o.shadow ?? 0.9 });
  if (o.border !== undefined) e.back(S.rect(-a + 4, -b + 4, w - 8, h - 8, 1), o.border, { w: 1.1, len: 5, closed: true, shadow: 0 });
  return p;
};
/** Printed or ruled lines, one strand each, never perfectly level. */
export const ruled = (e: Emb, x0: number, x1: number, y: number, n: number, gap: number, c: Rgb = 0x8fa9c4, w = 1): void => {
  for (let i = 0; i < n; i++) e.back(S.curve(S.pts(x0, y + i * gap, lerp(x0, x1, 0.5), y + i * gap + (e.rnd() - 0.5), x1, y + i * gap + (e.rnd() - 0.5) * 0.8)), c, { w, len: 7, shadow: 0, gloss: 0.2, twist: 0.2 });
};
/** What writing looks like from too far away to read: words, in wavy running stitch. The last line is short. */
export const scrawl = (e: Emb, x0: number, x1: number, y: number, n: number, gap: number, c: Rgb = C.ink, o: { w?: number; h?: number } = {}): void => {
  const h = o.h ?? 3.4;
  for (let i = 0; i < n; i++) {
    const end = i === n - 1 && n > 1 ? lerp(x0, x1, 0.4 + 0.3 * e.rnd()) : x1 - e.rnd() * 6;
    for (let x = x0; x < end; ) {
      const l = Math.min(end - x, 7 + e.rnd() * 13), p: S.Shape = [];
      for (let u = 0; u <= l; u += 1.9) p.push(x + u, y + i * gap + (Math.round(u / 1.9) % 2 ? -h * (0.45 + e.rnd() * 0.45 + (e.rnd() < 0.2 ? 0.8 : 0)) : 0));
      if (p.length > 4) e.back(p, c, { w: o.w ?? 1.15, len: 2.4, shadow: 0, gloss: 0.2 });
      x += l + 4;
    }
  }
};

// ------------------------------------------------------------------------------------------------ handwriting

/** One stroke of the pen at a time. Capitals are 14 high; small letters sit between 5.5 and 14 and hang to 19. */
const PEN: Record<string, readonly [number, readonly (readonly number[])[]]> = {
  A: [9.8, [[0.4, 14, 4.8, 0], [4.8, 0, 9.4, 14], [2, 9.2, 7.8, 9]]], B: [8.6, [[1, 0, 1, 14], [1, 0.2, 5, 0, 7.4, 3.2, 5, 6.6, 1, 6.8], [1, 6.8, 6, 6.8, 8.4, 10.2, 5.8, 13.8, 1, 14]]],
  C: [9, [[8.6, 2.6, 5.4, 0, 1.8, 2.4, 0.6, 7.4, 2.2, 12.2, 5.6, 14, 8.8, 11.8]]], D: [9.6, [[1, 0, 1, 14], [1, 0.1, 5.4, 0.5, 8.8, 5, 8.2, 10.6, 4.8, 13.7, 1, 14]]],
  E: [8.2, [[1, 0, 1, 14], [1, 0.1, 7.6, 0], [1, 7, 6.4, 6.8], [1, 14, 8, 13.8]]], F: [7.8, [[1, 0, 1, 14], [1, 0.1, 7.6, 0], [1, 6.9, 6.2, 6.7]]],
  G: [9.8, [[8.8, 2.6, 5.4, 0, 1.8, 2.4, 0.6, 7.6, 2.4, 12.6, 5.8, 14, 9, 12.4], [9, 12.6, 9.1, 8], [5.6, 8, 9.4, 8]]], H: [9.6, [[1, 0, 1, 14], [8.6, 0, 8.6, 14], [1, 7, 8.6, 6.8]]],
  I: [2.4, [[1.2, 0, 1.2, 14]]], J: [7, [[6, 0, 6, 9.6, 4.6, 13.4, 1.8, 13.6, 0.4, 10.8]]], K: [8.8, [[1, 0, 1, 14], [8.2, 0, 1.2, 8.2], [3.4, 6, 8.8, 14]]], L: [7.6, [[1, 0, 1, 14], [1, 14, 7.4, 13.8]]],
  M: [12, [[1, 14, 1.4, 0], [1.4, 0, 6, 9.6], [6, 9.6, 10.6, 0], [10.6, 0, 11, 14]]], N: [9.8, [[1, 14, 1, 0], [1, 0, 8.8, 14], [8.8, 14, 8.8, 0]]],
  O: [10.4, [[5.2, 0, 1.6, 2.2, 0.4, 7, 1.6, 11.8, 5.2, 14, 8.8, 11.8, 10, 7, 8.8, 2.2, 5.2, 0]]], P: [8.4, [[1, 14, 1, 0], [1, 0.1, 5.8, 0, 8, 3.6, 5.6, 7.2, 1, 7.6]]],
  Q: [10.6, [[5.2, 0, 1.6, 2.2, 0.4, 7, 1.6, 11.8, 5.2, 14, 8.8, 11.8, 10, 7, 8.8, 2.2, 5.2, 0], [6.4, 10.6, 10.2, 15]]], R: [8.8, [[1, 14, 1, 0], [1, 0.1, 5.8, 0, 8, 3.6, 5.6, 7.2, 1, 7.6], [4.2, 7.6, 8.8, 14]]],
  S: [8.2, [[7.6, 2, 4.6, 0, 1.4, 1.4, 1.3, 4.6, 4.4, 6.7, 7.5, 8.8, 7.5, 12, 4.2, 14, 0.8, 12.2]]], T: [9.2, [[0, 0.2, 9.2, 0], [4.6, 0, 4.6, 14]]], U: [9.8, [[1, 0, 1, 9.2, 2.6, 13, 5, 14, 7.4, 13, 8.8, 9.2, 8.8, 0]]],
  V: [9.6, [[0, 0, 4.8, 14], [4.8, 14, 9.6, 0]]], W: [13, [[0, 0, 3.2, 14], [3.2, 14, 6.5, 3.4], [6.5, 3.4, 9.8, 14], [9.8, 14, 13, 0]]], X: [8.8, [[0.4, 0, 8.6, 14], [8.6, 0, 0.2, 14]]],
  Y: [9.2, [[0, 0, 4.6, 7.2], [9.2, 0, 4.6, 7.2], [4.6, 7.2, 4.6, 14]]], Z: [9, [[0.6, 0.1, 8.4, 0], [8.4, 0, 0.6, 14], [0.6, 14, 8.8, 13.9]]],
  a: [7.8, [[6.3, 6.6, 3.6, 5.4, 1, 8, 1.1, 12, 3.4, 14, 6.2, 11.4], [6.5, 5.6, 6.4, 12.2, 7.6, 14]]], b: [7.6, [[1, 0, 1, 14], [1, 9, 3.6, 5.6, 6.8, 7.6, 6.6, 12, 3.6, 14, 1, 12.2]]], c: [6.8, [[6.2, 7, 3.6, 5.4, 1, 7.6, 0.9, 11.4, 3.3, 14, 6.4, 12.6]]],
  d: [7.8, [[6.4, 7.4, 3.8, 5.4, 1, 7.8, 1, 12, 3.6, 14, 6.4, 11.4], [6.6, 0, 6.6, 14]]], e: [7, [[1, 9.6, 6.2, 9.2, 5.7, 6.2, 3.4, 5.4, 1, 7.8, 1, 12, 3.6, 14, 6.6, 12.4]]], f: [5, [[5.4, 0.8, 3.4, 0.4, 2.4, 3, 2.2, 14], [0.2, 6.2, 5, 6]]],
  g: [7.6, [[6.2, 7, 3.6, 5.4, 1, 7.8, 1.2, 12, 3.8, 13.4, 6.2, 11.2], [6.4, 5.6, 6.4, 16, 4.6, 18.9, 1, 18]]], h: [7.4, [[1, 0, 1, 14], [1, 9, 3.8, 5.6, 6.3, 7.6, 6.4, 14]]], i: [2.4, [[1.1, 5.8, 1.1, 14], [1, 1.9, 1.3, 2.7]]],
  j: [3.6, [[2.6, 5.8, 2.4, 16.4, 0.2, 18.8], [2.6, 1.9, 2.9, 2.7]]], k: [6.6, [[1, 0, 1, 14], [5.8, 5.6, 1.2, 10.4], [2.6, 9.2, 6.4, 14]]], l: [3, [[1, 0, 1, 12, 2.4, 14]]], m: [10.8, [[1, 5.6, 1, 14], [1, 8.8, 3.4, 5.6, 5.2, 7.6, 5.3, 14], [5.3, 8.8, 7.8, 5.6, 9.7, 7.6, 9.8, 14]]],
  n: [7.4, [[1, 5.6, 1, 14], [1, 8.8, 3.8, 5.6, 6.2, 7.6, 6.3, 14]]], o: [7.6, [[3.8, 5.4, 1, 7.4, 0.9, 11.6, 3.6, 14, 6.6, 12, 6.6, 7.6, 3.8, 5.4]]], p: [7.6, [[1, 5.6, 1, 19], [1, 8.4, 3.8, 5.4, 6.8, 7.6, 6.6, 12, 3.8, 14, 1, 12]]],
  q: [7.8, [[6.4, 7, 3.6, 5.4, 1, 7.8, 1.2, 12, 3.8, 14, 6.4, 11.6], [6.6, 5.6, 6.6, 19]]], r: [5.4, [[1, 5.6, 1, 14], [1, 9, 3, 5.9, 5.2, 6.2]]], s: [6.4, [[5.6, 6.8, 3.4, 5.4, 1.1, 6.8, 2, 9, 4.8, 10.3, 5.4, 12.6, 3.2, 14, 0.6, 12.8]]],
  t: [5.6, [[2.4, 1.6, 2.2, 11.6, 4, 14, 5.4, 13.2], [0.2, 5.8, 5, 5.6]]], u: [7.4, [[1, 5.6, 1.1, 11.6, 3.2, 14, 6, 11.4], [6.2, 5.6, 6.3, 14]]], v: [6.6, [[0.4, 5.6, 3.4, 14], [3.4, 14, 6.4, 5.6]]], w: [9.4, [[0.4, 5.6, 2.7, 14], [2.7, 14, 4.8, 7.6], [4.8, 7.6, 7, 14], [7, 14, 9.2, 5.6]]],
  x: [6.4, [[0.6, 5.6, 5.8, 14], [5.8, 5.6, 0.4, 14]]], y: [6.8, [[0.6, 5.6, 3.6, 13], [6.6, 5.6, 3.2, 15.8, 0.6, 18.8]]], z: [6.4, [[0.6, 5.8, 5.6, 5.6], [5.6, 5.6, 0.4, 14], [0.4, 14, 6.2, 13.8]]],
  '0': [8.4, [[4, 0, 0.9, 3, 0.5, 8, 1.8, 12.8, 4.4, 14, 7, 12, 7.8, 7, 6.8, 2, 4, 0]]], '1': [4.6, [[0.6, 3, 3.2, 0], [3.2, 0, 3.2, 14]]], '2': [8.2, [[0.6, 3.4, 3.4, 0, 7, 1.9, 6.2, 6.2, 0.4, 13.8], [0.4, 14, 7.8, 13.8]]],
  '3': [7.8, [[0.8, 1.2, 4.6, 0, 6.8, 2.8, 3, 6.4], [3, 6.4, 7.2, 8.2, 7, 12.4, 3.6, 14, 0.4, 12.4]]], '4': [8.8, [[5.8, 0, 0.2, 9.8], [0.2, 9.8, 8.6, 9.6], [6, 5.4, 6, 14]]], '5': [8, [[7.2, 0, 1.6, 0.2], [1.6, 0.2, 1, 6.4], [1, 6.4, 4.8, 5.4, 7.6, 9, 5.6, 13.4, 0.6, 13.2]]],
  '6': [7.8, [[6.4, 0.2, 2.2, 4.4, 0.6, 9.4, 2.6, 13.8, 6.4, 13, 7.2, 9.4, 4.4, 7.4, 1, 9.6]]], '7': [7.8, [[0.2, 0.2, 7.6, 0], [7.6, 0, 2.8, 14]]], '8': [8.2, [[4, 6.4, 1, 4, 1.8, 0.8, 4.4, 0, 7, 1.6, 6.2, 4.6, 1.6, 8.4, 0.8, 12, 4, 14, 7.4, 12, 6.8, 8.6, 4, 6.4]]],
  '9': [8, [[7.4, 4.4, 4.4, 6.8, 1, 5, 1.2, 1.4, 4.2, 0, 7.2, 2, 7.4, 6.4, 5.2, 14]]], '£': [8.6, [[7.8, 2.4, 5.3, 0, 2.7, 1.8, 2.8, 6.6, 2.4, 11.2, 0.4, 13.8], [0.4, 13.8, 3, 12.9, 5.4, 14, 8.2, 13.2], [0.6, 7.4, 6, 7.2]]],
  '.': [2, [[0.6, 13.3, 1.2, 14]]], ',': [2.2, [[1.4, 13, 0.3, 16.4]]], "'": [1.8, [[1, 0, 0.6, 3.4]]], '"': [4, [[1, 0, 0.7, 3.4], [3.2, 0, 2.9, 3.4]]], '!': [2.4, [[1.2, 0, 1.1, 9.4], [1, 13.2, 1.3, 14]]], '?': [6.6, [[0.4, 2.4, 3.2, 0, 6, 2.2, 4.6, 5.8, 3, 7.8, 3, 9.6], [2.9, 13.2, 3.2, 14]]],
  '-': [5, [[0.4, 8.2, 4.6, 8]]], ':': [2, [[0.8, 6.4, 1.1, 7.2], [0.8, 13.2, 1.1, 14]]], ';': [2.2, [[1, 6.4, 1.3, 7.2], [1.4, 13, 0.3, 16.4]]], '(': [3.4, [[3, -1, 0.9, 3, 0.9, 11, 3, 15.4]]], ')': [3.4, [[0.4, -1, 2.5, 3, 2.5, 11, 0.4, 15.4]]],
  '/': [5.4, [[5, -0.6, 0.2, 14.8]]], '&': [9.4, [[8.8, 14, 2, 4.2, 2.4, 0.8, 4.6, 0, 6, 2.2, 1.2, 8.6, 1.2, 12.4, 3.8, 14, 6.8, 12, 8.8, 8]]], '+': [6.4, [[3.2, 5, 3.2, 11.4], [0, 8.2, 6.4, 8.2]]], '=': [6, [[0.2, 6.6, 5.8, 6.6], [0.2, 10, 5.8, 10]]], '×': [6, [[0.6, 6, 5.4, 11], [5.4, 6, 0.6, 11]]],
  ' ': [5, []],
};
export interface HandOpts {
  /** Thread. Capitals 12 high want about 1.7; go up to a sixth of the height for a sign. */
  w?: number;
  align?: 'left' | 'center' | 'right';
  /** Leans forward by this much for each unit of height. */
  slope?: number;
  /** How unsteady: 1 is a grown-up in a hurry, 3 is somebody of six. */
  shake?: number;
  track?: number;
  gloss?: number;
  shadow?: number;
}
/** How long a line of handwriting comes out. */
export const handWidth = (t: string, size: number, track = 0): number => ([...t].reduce((a, ch) => a + (PEN[ch] ?? PEN[' ']!)[0] + 2.6 + track, 0) - 2.6 - track) * (size / 14);
/** Writes in back stitch, one strand: all of A-Z, a-z, 0-9 and £ . , ' " ! ? - : ; ( ) / & + = ×. `size` is the height of a capital; (x,y) is on the line. */
export const hand = (e: Emb, t: string, x: number, y: number, size: number, c: Paint = C.ink, o: HandOpts = {}): void => {
  const k = size / 14, w = o.w ?? Math.max(1.05, size * 0.135), tr = o.track ?? 0, sl = o.slope ?? 0, sh = (o.shake ?? 1) * 0.35;
  let cx = o.align === 'center' ? x - handWidth(t, size, tr) / 2 : o.align === 'right' ? x - handWidth(t, size, tr) : x;
  for (const ch of t) {
    const [adv, strokes] = PEN[ch] ?? PEN[' ']!, dy = (e.rnd() - 0.5) * 2 * sh, tl = (e.rnd() - 0.5) * 0.06 * sh, gr = 1 + (e.rnd() - 0.5) * 0.1 * sh;
    for (const g of strokes) {
      const p: S.Shape = [];
      for (let i = 0; i < g.length; i += 2) {
        const gx = g[i]! * gr, gy = (g[i + 1]! - 14) * gr;
        p.push(cx + (gx - gy * (sl + tl) + (e.rnd() - 0.5) * sh * 0.5) * k, y + (gy + dy + (e.rnd() - 0.5) * sh * 0.5) * k);
      }
      e.back(S.curve(p, 5), c, { w, len: Math.max(w * 1.9, size * 0.2), shadow: o.shadow ?? 0.12, gloss: o.gloss ?? 0.3, twist: 0.3 });
    }
    cx += (adv + 2.6 + tr) * k;
  }
};

// ------------------------------------------------------------------------------------------------ things from the garden

/** The angle of the nearest bit of a line, for combing feathers and fur along it; `splay` fans them out to either side. */
export const along = (path: S.Shape, splay = 0): ((x: number, y: number) => number) => {
  const q = S.resample(path, 4);
  return (x, y) => {
    let b = 1e9, a = 0;
    for (const p of q) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < b) {
        b = d;
        a = Math.atan2(p.ty, p.tx) + splay * ((y - p.y) * p.tx - (x - p.x) * p.ty);
      }
    }
    return a;
  };
};

export interface BirdOpts {
  /** 0 shut, 1 singing its head off. */
  sing?: number;
  /** Leave out the legs (sitting on them, or behind something). */
  legs?: boolean;
}
/** One long feather, laid lengthwise, with a pale edge to it. */
const quill = (e: Emb, p: S.Shape, wd: number, c: Rgb, rim: Rgb | null): void => {
  const q = S.resample(S.curve(p), 5), l: S.Shape = [], r: S.Shape = [], n = q.length - 1;
  q.forEach((v, i) => {
    const h = wd * 0.5 * Math.min(1, 0.55 + (i / n) * 1.1) * (i === n ? 0.35 : 1);
    l.push(v.x + v.ty * h, v.y - v.tx * h);
    r.unshift(v.x - v.ty * h, v.y + v.tx * h);
  });
  const a = Math.atan2(p[p.length - 1]! - p[1]!, p[p.length - 2]! - p[0]!);
  e.satin([...l, ...r], (_x, _y, k) => shade(c, (k - 0.5) * 0.07), a, { w: 2, len: 24, gloss: 0.45, shadow: 0.3 });
  if (rim !== null) ink(e, l, rim, { w: 1.5, even: 0.6, shadow: 0.1 });
};
/**
 * The linnet: the small brown bird that will not stop. Always the same bird. Stands on (0,0), facing left: 93 high, 139 from bill to tail, and the
 * tail hangs 29 below its feet. put({ flip: true }) turns it round. 570 stitches, and the eye is the last of them.
 */
export const linnet = (e: Emb, o: BirdOpts = {}): void => {
  const sing = o.sing ?? 1, dark: Rgb = 0x3d2d2b, mid: Rgb = 0x54403a;
  // tail first, then upwards
  quill(e, S.pts(28, -14, 50, 6, 68, 27), 8, dark, C.cream);
  quill(e, S.pts(30, -18, 54, -2, 76, 17), 8, mid, C.cream);
  if (o.legs !== false) for (const x of [-5, 9]) {
    e.satinPath(S.pts(x + 4, -9, x, -1), 3.2, 0x8a5e4c, { w: 1.4 });
    for (const a of [2.9, 3.5, 0.2]) e.stem(S.pts(x, -1, x + Math.cos(a) * 8, 1.4 + Math.sin(a) * 2), 0x7a5040, { w: 2.1, len: 5 });
  }
  const body = S.blob(S.pts(-31, -90, -18, -87, -8, -75, -1, -60, 12, -44, 28, -27, 39, -11, 30, -3, 10, -1, -13, -5, -33, -17, -43, -35, -43, -50, -42, -60, -46, -70, -43, -83), 5);
  felt(e, body, 0xe4cba9, { puff: 17, lift: 0.95 });
  const comb = along(S.curve(S.pts(-48, -80, -32, -72, -18, -50, -6, -30, 14, -14, 42, 4)), 0.006), side = S.resample(S.curve(S.pts(-46, -68, -31, -62, -20, -44, 0, -20, 40, -4)), 4);
  /** Which side of the line where brown turns to cream. */
  const above = (x: number, y: number): number => {
    let b = 1e9, sd = 0;
    for (const p of side) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < b) {
        b = d;
        sd = (x - p.x) * p.ty - (y - p.y) * p.tx;
      }
    }
    return sd;
  };
  const wing = S.blob(S.pts(-15, -49, -4, -54, 10, -44, 24, -28, 33, -13, 20, -12, 4, -15, -10, -24, -17, -37), 5);
  pelt(e, S.offset(body, -1.6), (x, y, r) => {
    const n = r - 0.5, up = above(x, y) + n * 7, head = smoothstep(-8, -24, x * 0.75 + y * 0.66 + 36 + n * 14);
    if (up > 0) return mix(mix(0xa8703f, 0x7a4c30, clamp01(0.4 + (x + y * 0.4) / 60 + n * 0.8)), mix(0xb39f8a, 0x836f5f, clamp01(0.5 + n * 1.3)), head);
    const warm = Math.exp(-(((x + 34) / 14) ** 2) - ((y + 38) / 12) ** 2) * 1.2 + n * 0.3;
    return mix(mix(0xf5e8cd, 0xd3b184, clamp01((x + y + 74) / 84 + n * 0.5)), 0xcf8475, clamp01(warm));
  }, comb, { w: 2.8, len: 10.5, lie: 0.86, but: S.offset(wing, -4) });
  for (const [x, y] of [[-30, -85], [-21, -81], [-15, -72], [-34, -23], [-24, -17], [-14, -13], [-22, -27], [-1, -8]] as const) { const a = comb(x, y); e.line(x, y, x + Math.cos(a) * 7, y + Math.sin(a) * 7, y < -60 ? 0x64503f : 0x9c7550, { w: 1.6, shadow: 0 }); }
  // the wing, folded: long feathers underneath, small ones on top
  for (const [x0, y0, x1, y1, c, rim] of [[14, -22, 59, 9, dark, C.cream], [10, -20, 51, 6, mid, C.cream], [4, -18, 42, 1, dark, C.cream]] as const) quill(e, S.pts(x0, y0, (x0 + x1) / 2 + 2, (y0 + y1) / 2 - 1.4, x1, y1), 8, c, rim);
  felt(e, wing, 0x7d4c30, { puff: 7 });
  pelt(e, wing, (x, y, r) => (r > 0.86 ? 0xdcae7c : mix(0xb5753f, 0x673c28, clamp01(0.3 + (x + 14) / 60 + (y + 50) / 90 + (r - 0.5) * 0.7))), () => 0.82, { w: 2.7, len: 9, lie: 0.82 });
  // a small sharp bill, for seeds and for complaint
  const g = 7 * sing, horn = (p: S.Shape, q: S.Shape, c: Rgb): void => void e.satin([...S.curve(p), ...S.curve(q)], (_x, _y, r) => shade(c, (r - 0.5) * 0.06), 0.4, { w: 1.6, gloss: 0.8, shadow: 0.4 });
  if (sing > 0) e.satin(S.pts(-42, -78, -54, -83 - g * 0.3, -53, -73 + g * 0.5, -43, -68), 0x9c5450, 0.3, { w: 1.6, shadow: 0.1 });
  horn(S.pts(-41, -81, -50, -83.6 - g * 0.6, -60, -82 - g), S.pts(-60, -82 - g, -51, -77.6 - g * 0.4, -42, -75), 0x847a74);
  horn(S.pts(-42, -73.6, -49, -74.4 + g * 0.3, -57, -76 + g * 0.9), S.pts(-57, -76 + g * 0.9, -49, -69.6 + g * 0.5, -42, -67), 0xa3968a);
  // a blush over the bill; and the eye, which misses nothing
  for (let i = 0; i < 5; i++) e.line(-44 + e.rnd() * 3, -84 + i * 1.6, -36 + e.rnd() * 3, -86 + i * 2.2, 0xc27f73, { w: 2, shadow: 0 });
  e.back(S.arc(-31, -76, 5.8, 5.6, -2.9, 2.6, 12), 0xf3e8d2, { w: 1.6, len: 3.4, shadow: 0 });
  e.bead(-31, -76, 4.2, 0x1c1417);
};

export interface TabbyOpts {
  /** One light and one dark stripe together, a hundred units from (cx,cy). */
  stripe?: number;
  /** How far down the stripes get before they give out. */
  fade?: number;
  /** Lighter or darker, by place: the roundness of the animal. */
  tone?: (x: number, y: number) => number;
}
/**
 * The cat's coat, for pelt(). Hair falls away from (cx,cy), which wants to be some way above the spine, and the stripes fall with it. There is only
 * one cat, Herringbone: she sits by the box, and once she was the kitten.
 */
export const tabby = (cx: number, cy: number, o: TabbyOpts = {}): { c: (x: number, y: number, r: number) => Rgb; dir: (x: number, y: number) => number } => {
  const K = 100 / (o.stripe ?? 22), fade = o.fade ?? 80;
  return {
    c: (x, y, r) => {
      const d = Math.hypot(x - cx, y - cy), ph = Math.atan2(x - cx, y - cy) * K + 0.16 * Math.sin(d / 8), v = Math.abs(ph - Math.floor(ph) - 0.5) * 2, n = r - 0.5, w = 0.66 * (1 - 0.55 * d / fade) + 0.07 * Math.sin(Math.floor(ph) * 2.4);
      const fur = mix(TABBY.mid, TABBY.light, clamp01(0.5 + n * 1.1)), stripe = smoothstep(w + 0.14, w - 0.14, v + n * 0.2);
      return shade(mix(fur, mix(TABBY.dark, TABBY.mid, clamp01(n * 0.9)), stripe), o.tone?.(x, y) ?? 0);
    },
    // columns lean alternate ways, as the cloth she is named for does: only just, or she turns into a hedgehog
    dir: (x, y) => Math.atan2(y - cy, x - cx) + (Math.floor(Math.atan2(x - cx, y - cy) * K * 2) & 1 ? 0.19 : -0.19),
  };
};
/** Her threads. The cream is for the blaze, the muzzle and the socks. */
export const TABBY = { light: 0xcfb189, mid: 0xa5835d, dark: 0x4e3b30, cream: 0xf6ead2, nose: 0xb87a72, ear: 0xa8716a } as const satisfies Record<string, Rgb>;

/** A clothes peg, gripping at (0,0). */
export const peg = (e: Emb): void => {
  wood(e, S.pts(-3.4, -9, -0.6, -10, -0.4, 9, -4, 9.6), C.biscuit, { grain: 1.57, gap: 3 });
  wood(e, S.pts(0.8, -10, 3.6, -9, 4, 9.6, 0.6, 9), 0xd2a06a, { grain: 1.57, gap: 3 });
  e.line(-4, -1.6, 4, -1.6, C.pewter, { w: 1.9, gloss: 1, shadow: 0.5 });
};

// ------------------------------------------------------------------------------------------------ Pocket

export interface PocketOpts {
  /** sit: legs out in front. hang: arms and hair flung up past her head, for turning upside down. */
  pose?: 'sit' | 'stand' | 'hang';
  /** To begin with, she had one. The other place is only marked. */
  eyes?: 1 | 2;
  /** The felt heart over her pocket. Only from the night Linnet left (kitchen.doll) and ever after; before that it is a plain pocket. */
  heart?: boolean;
}
const YARN = ramp([[0, 0xf4695a], [0.45, 0xd2332e], [1, 0x861a20]]);
/**
 * The doll. Always this doll: red wool, a black button and a blue one, a coat cut from the landing curtain. Her seat is on (0,0): 143 above it, 41 of
 * boot below, 111 wide. 600 stitches; the face comes last.
 */
export const pocket = (e: Emb, o: PocketOpts = {}): void => {
  const pose = o.pose ?? 'sit', cloth: Rgb = 0x353246, thread: Rgb = C.cream, skin: Rgb = 0xf3e2c4, hy = -78;
  const boot = (x: number, y: number, a: number): void => put(e, { x, y, rot: a }, (q) => {
    const b = S.blob(S.pts(-10, -9, 9, -9, 13, 4, 8, 14, -6, 14, -12, 5), 5);
    felt(q, b, 0x6a4636, { weave: Weave.Leather, puff: 8, pitch: 2.4 });
    turn(q, b, 0x35231f, { depth: 8, w: 1.8 });
    q.back(S.curve(S.pts(-11, 8, 0, 11.6, 11, 7.6)), 0xa9805c, { w: 1.5, len: 3.6, shadow: 0 });
  });
  const stripes = (x0: number, y0: number, x1: number, y1: number): void =>
    void e.satinPath(S.pts(x0, y0, x1, y1), 14, (x, y, r) => shade(Math.floor(Math.hypot(x - x0, y - y0) / 5.4) % 2 ? 0xd8a03a : C.cream, (r - 0.5) * 0.04), { w: 2.1, slant: 0.05, shadow: 0.35 });
  if (pose === 'sit') {
    stripes(-14, -4, -31, 17);
    stripes(15, -4, 33, 15);
    boot(-37, 23, 0.6);
    boot(39, 20, -0.75);
  } else for (const s of [-1, 1]) {
    stripes(s * 13, -4, s * 14, 24);
    boot(s * 15, 34, 0);
  }
  // the coat: four inches of landing curtain, hem and all
  const coat = S.blob(S.pts(-15, -49, 15, -49, 25, -28, 34, 0, 18, 6, 0, 7, -18, 6, -34, 0, -25, -28), 5);
  e.fabric(coat, { color: cloth, weave: Weave.Denim, pitch: 3, puff: 15, lift: 0.95, shadow: 0.8 });
  e.back(S.curve(S.pts(1, -46, 2, -20, 1, 5)), 0x1b1826, { w: 1.7, len: 5, shadow: 0 });
  e.run(S.curve(S.pts(-32, -5, -17, 0, 0, 1.4, 17, 0, 32, -5)), thread, { w: 1.8, len: 5, gap: 3.2 });
  for (const y of [-33, -15]) e.button(-6, y, 4.4, 0xe9b94e, 2, 0.5 + y, 0x7a5528);
  if (o.heart) {
    const h = S.heart(14.6, -27, 9);
    felt(e, h, 0xc2342f, { puff: 4, shadow: 1 });
    for (const p of edge(h, 6.4)) e.line(p.x + p.nx * 0.3, p.y + p.ny * 0.3, p.x - p.nx * 2.8, p.y - p.ny * 2.8, 0xea6a5a, { w: 1.1, shadow: 0.3 });
  } else e.stem(S.pts(8, -31, 8.6, -18, 21, -19, 20, -32), thread, { w: 1.3, len: 4 });
  // arms
  const arm = (p: S.Shape): void => {
    const q = S.curve(p), n = q.length, hx = q[n - 2]!, h = q[n - 1]!;
    e.satinPath(q, 13, (x, _y, r) => shade(cloth, 0.09 - Math.abs(x) / 900 + (r - 0.5) * 0.06), { w: 2, shadow: 0.5, slant: 0.1 });
    e.satinPath(S.pts(lerp(q[n - 4]!, hx, -1), lerp(q[n - 3]!, h, -1), hx, h), 13.6, thread, { w: 1.6, shadow: 0.4 });
    felt(e, S.ellipse(hx + (hx - q[n - 4]!) * 1.6, h + (h - q[n - 3]!) * 1.6, 7, 7, 0, 14), skin, { weave: Weave.Linen, puff: 7, pitch: 1.6 });
  };
  if (pose === 'hang') {
    arm(S.pts(-17, -43, -38, -62, -47, -92));
    arm(S.pts(17, -43, 40, -60, 46, -88));
  } else {
    arm(S.pts(-17, -42, -32, -26, -35, -8));
    arm(S.pts(17, -42, 31, -27, 33, -9));
  }
  e.satinPath(S.curve(S.pts(-15, -47, 0, -42, 15, -47)), 8, thread, { w: 1.9, shadow: 0.5 });
  // head, hair, face, more hair
  const face = S.blob(S.pts(-37, hy + 3, -33, hy - 20, 0, hy - 33, 33, hy - 20, 37, hy + 3, 26, hy + 26, 0, hy + 34, -26, hy + 26), 6), linen: FabricOpts = { color: skin, weave: Weave.Linen, puff: 26, lift: 0.9, shadow: 0.7, pitch: 1.9 };
  e.fabric(face, linen);
  const back = S.blob(pose === 'hang' ? S.pts(-44, hy + 8, -46, hy - 24, -34, hy - 58, -8, hy - 48, 14, hy - 62, 36, hy - 50, 46, hy - 18, 43, hy + 10, 30, hy + 28, 0, hy + 26, -30, hy + 28) : S.pts(-46, hy + 10, -44, hy - 24, -22, hy - 42, 0, hy - 46, 24, hy - 41, 44, hy - 22, 46, hy + 10, 39, hy + 31, 22, hy + 27, 0, hy + 24, -24, hy + 28, -38, hy + 31), 5);
  pelt(e, back, (_x, y, r) => YARN(0.55 + (y - hy + 10) / 120 + (r - 0.5) * 0.4), (x, y) => (pose === 'hang' ? -Math.PI / 2 + x * 0.006 : Math.atan2(y - hy + 60, x * 1.6)), { w: 3.2, len: 13, lie: pose === 'hang' ? -Math.PI / 2 : Math.PI / 2, but: S.ellipse(0, hy + 2, 32, 28), shadow: 0.35 });
  e.fabric(face, linen);
  for (const s of [-1, 1]) e.satin(S.ellipse(s * 24, hy + 15, 7, 4.8), (_x, _y, r) => shade(0xe39a88, (r - 0.5) * 0.06), 0.35, { w: 1.7, shadow: 0.1 });
  const lock = (x0: number, y0: number, x1: number, y1: number, w: number, k: number, d: number): void =>
    void e.satinPath(S.curve(S.pts(x0, hy + y0, (x0 + x1) / 2 + k, hy + (y0 + y1) / 2, x1, hy + y1)), (t) => w * (1 - t * 0.8), (_x, y, r) => YARN(d + (y - hy + 44) / 74 + (r - 0.5) * 0.3), { w: 2.4, slant: 1.5, shadow: 0.5 });
  if (pose === 'hang') for (const [x0, x1, w] of [[-20, -32, 16], [18, 30, 16], [-4, -10, 15], [6, 10, 14]] as const) lock(x0, -24, x1, -66, w, 3, 0.1);
  else for (const [x0, y0, x1, y1, w, k, d] of [[2, -42, -39, 6, 17, -11, 0.1], [2, -42, 40, 4, 17, 11, 0.1], [0, -42, -27, -10, 15, -7, 0], [2, -42, 26, -12, 15, 7, 0.02], [0, -42, -11, -16, 13, -3, 0.04], [2, -42, 12, -18, 13, 3, 0]] as const) lock(x0, y0, x1, y1, w, k, d);
  if (pose !== 'hang') {
    const kx = 2, ky = hy - 50;
    pelt(e, S.ellipse(kx, ky, 15, 13), (_x, y, r) => YARN(0.1 + (y - ky + 12) / 34 + (r - 0.5) * 0.3), (x, y) => Math.atan2(y - ky, x - kx) + 1.5, { w: 2.8, len: 11, lie: 1.57, shadow: 0.3 });
    e.satinPath(S.pts(kx - 9, hy - 39, kx + 9, hy - 40), 6, 0x9c2226, { w: 2 });
  }
  // the face
  e.button(-15, hy - 1, 9, 0x2a1f20, 2, 0.5, 0x5b4c4c, { shadow: 0.9 });
  e.back(S.curve(S.pts(-8, hy + 20, 0, hy + 22, 9, hy + 19)), 0x9a3b34, { w: 2, len: 4 });
  if (o.eyes === 1) e.run(S.ellipse(15, hy - 2, 9.4, 9.4, 0, 24), 0x6d6892, { w: 1.8, len: 4.2, gap: 2.8, closed: true, shadow: 0.1 });
  else e.button(15, hy - 2, 10, 0x3d6ea3, 4, 0.3, C.cream, { shadow: 0.9 });
};

// ------------------------------------------------------------------------------------------------ hands

export interface FingerOpts {
  skin?: Rgb;
  /** Which finger has the thimble on: 0 is the first. */
  thimble?: number;
  /** How far over the edge they come. */
  reach?: number;
  /** A sleeve: the colour of its wool. Nell's cardigan is 0x5d7a55. */
  cuff?: Rgb;
}
/**
 * Four fingers come over an edge from behind: all you ever need to see of somebody holding a towel, a curtain, a page. The edge runs down through
 * (0,0); the fingers point left, first finger at the top, and the hand (with its sleeve, if you give it one) is on the right. 44 from top to bottom,
 * 160 stitches.
 */
export const fingers = (e: Emb, o: FingerOpts = {}): void => {
  const skin = o.skin ?? 0xdba888, reach = o.reach ?? 17, back = S.blob(S.pts(-2, -18, 8, -17.6, 14, -10, 15, 12, 9, 18.6, -2, 18), 5);
  if (o.cuff !== undefined) {
    e.fabric(S.pts(12, -15, 30, -17, 31, 18, 12, 16), { color: o.cuff, weave: Weave.Knit, pitch: 1.7, puff: 7, shadow: 0.9 });
    for (let y = -12; y < 15; y += 4.4) e.line(11.6, y, 18, y - 0.2, shade(o.cuff, 0.08), { w: 2.3, shadow: 0.3 });
  }
  felt(e, back, shade(skin, -0.05), { puff: 8, shadow: 0.9 });
  turn(e, back, shade(skin, -0.14), { depth: 7, w: 1.8 });
  for (const [i, y, l, a, w] of [[3, 13.6, 0.76, -0.14, 7.2], [2, 5, 1, -0.05, 8.2], [1, -4.2, 1.12, 0.03, 8.6], [0, -13.4, 0.95, 0.1, 8.4]] as const) {
    const L = reach * l, c = Math.cos(a), n = Math.sin(a), at = (u: number, v: number): [number, number] => [-u * c - v * n, y - u * -n * -1 + v * c];
    const line = S.curve([...at(-5, 0), ...at(L * 0.45, -0.7), ...at(L, 0)]), tip = at(L, 0), tone = (_x: number, yy: number, r: number): Rgb => shade(skin, 0.03 - (yy - y) * 0.02 + (r - 0.5) * 0.05);
    ink(e, line.map((v, k) => v + (k & 1 ? w * 0.52 : 0.6)), shade(skin, -0.26), { w: 2.2, even: 0.6, shadow: 0 });
    e.satinPath(line, (t) => w * (1 - 0.14 * t), tone, { w: 1.8, slant: 0.35, shadow: 0.35 });
    if (o.thimble === i) {
      const root = at(L * 0.5, 0), end = at(L + 3.4, 0);
      e.satinPath([...root, ...end], (t) => w * (1.24 - 0.3 * t ** 3), (_x, yy, r) => METAL.steel(clamp01(0.5 + (yy - y) / 11 + (r - 0.5) * 0.08)), { w: 1.7, slant: 0.05, gloss: 1, shadow: 0.7 });
      for (const [u, v] of [[0.72, -2], [0.72, 1.6], [0.94, -0.4]] as const) { const q = at(L * u, v); e.knot(q[0], q[1], 0.8, 0x6b7686, { shadow: 0 }); }
      continue;
    }
    e.satin(S.xf(S.ellipse(0, 0, w * 0.52, w * 0.43, 0, 12), { x: tip[0], y: tip[1], rot: a }), tone, a + 1.57, { w: 1.7, shadow: 0.2 });
    e.satin(S.xf(S.ellipse(0, 0, 3, 2.4, 0, 12), { x: tip[0] - 0.6, y: tip[1] - 0.6, rot: a }), 0xf3d6c2, a, { w: 1.5, gloss: 1, shadow: 0 });
    const k = at(L * 0.5, 0);
    e.line(k[0] + 0.6, k[1] - 2.4, k[0], k[1] + 2, shade(skin, -0.12), { w: 1.2, shadow: 0 });
  }
};

// ------------------------------------------------------------------------------------------------ shoes

export interface ShoeOpts {
  /** bar: a child's, with a strap and one big button. lace: Nell's: sensible, laced, a small heel. */
  kind?: 'bar' | 'lace';
  c?: Rgb;
  lining?: Rgb;
  button?: Rgb;
}
/** Leather, in satin: the light sits at (lx,ly) and falls away over `r`. */
const leather = (e: Emb, shape: S.Shape, c: Rgb, lay: number, lx: number, ly: number, r: number): void =>
  void e.satin(shape, (x, y, q) => shade(c, 0.13 - clamp01(Math.hypot((x - lx) * 0.8, y - ly) / r + (q - 0.5) * 0.12) * 0.3), lay, { w: 2.4, len: 22, gloss: 0.8, shadow: 0.2 });
/** One shoe from the side, toe to the right, standing on (0,0): 126 long, 65 high. A child's is 410 stitches and fastens last; Nell's is 210. */
export const shoe = (e: Emb, o: ShoeOpts = {}): void => {
  const c = o.c ?? C.conker, lining = o.lining ?? C.blush, dark = shade(c, -0.19), bar = (o.kind ?? 'bar') === 'bar';
  if (bar) {
    // inside, the far edge, and the far half of the strap
    const rim = S.curve(S.pts(-52, -50, -42, -60, -25, -60, -8, -50, 8, -34));
    e.satin([...rim, ...S.curve(S.pts(6, -28, -8, -25, -24, -30, -40, -41, -50, -48))], (_x, y, r) => shade(lining, -0.17 - (y + 44) * 0.008 + (r - 0.5) * 0.04), 0.3, { w: 2, shadow: 0.4 });
    ink(e, rim, shade(c, 0.04), { w: 3.6, even: 0.8, gloss: 0.6 });
    e.satinPath(S.curve(S.pts(12, -40, 10, -50, 1, -56, -8, -57)), 10, (_x, _y, r) => shade(dark, 0.03 + (r - 0.5) * 0.05), { w: 2, slant: 0.1 });
    const sole = S.blob(S.pts(-55, -9, 0, -7, 40, -8, 61, -13, 62, -5, 40, 1, -30, 1, -54, 0), 4), q = S.curve(S.pts(-51, -8, -58, -24, -53, -50, -43, -45, -27, -32, -8, -26, 5, -29));
    felt(e, sole, 0xcbb184, { puff: 3, shadow: 0.9 });
    e.satin(sole, (x, _y, r) => shade(0xdcc697, -0.04 - x / 1200 + (r - 0.5) * 0.07), 1.45, { w: 2.2, shadow: 0.1 });
    const upper = [...q, ...S.curve(S.pts(12, -38, 29, -44, 46, -40, 59, -26, 61, -10)), 40, -7, 0, -6];
    felt(e, upper, c, { puff: 16 });
    leather(e, [...q, ...S.curve(S.pts(10, -20, 14, -7))], c, 1.75, -45, -40, 58);
    leather(e, [...S.curve(S.pts(4, -30, 13, -40, 29, -45, 46, -41, 59, -27, 61, -10)), ...S.curve(S.pts(42, -7, 15, -6, 11, -19, 4, -30))], c, 1.2, 24, -38, 44);
    ink(e, S.curve(S.pts(4, -30, 11, -19, 15, -7)), dark, { w: 2, shadow: 0 });
    ink(e, S.curve(S.pts(-52, -49, -42, -44, -27, -31, -8, -25, 6, -29)), dark, { w: 2.2, even: 0.7 });
    // petals punched in the toe, with a clean sock behind them; and where the toe has met the kerb
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      const a = -1.48 + k * 0.7, x = 33 + Math.cos(a) * 5, y = -14.5 + Math.sin(a) * 4.4, l = 13.4 - Math.abs(k) * 1.6;
      e.satin(S.leaf(x - 0.6, y - 0.8, l + 1.6, 7.6, a, 0.62), 0x4a2a1c, a, { w: 1.8, shadow: 0 });
      e.satin(S.leaf(x + Math.cos(a) * 2 + 0.7, y + Math.sin(a) * 2 + 0.8, l - 3, 4.4, a, 0.6), 0xf3e6cf, a, { w: 1.7, shadow: 0 });
    }
    for (const [x, y, l] of [[54, -27, 6], [57, -22, 7], [55, -17, 8], [59, -14, 5]] as const) e.line(x, y, x - l, y + 2, 0xd9a883, { w: 1.5, shadow: 0, gloss: 0.1 });
    e.run(S.curve(S.pts(-54, -10.4, 0, -8.6, 40, -9.6, 60, -14)), C.cream, { w: 1.6, len: 3.6, gap: 2.6, shadow: 0.1 });
    // the bar up from the toe, and the strap that goes through it, over the top and down to its button
    const bar2 = S.curve(S.pts(17, -40, 7, -46, -6, -56)), strap = S.curve(S.pts(-3, -58, -11, -55, -18, -44, -20, -30, -18, -18)), lit = (_x: number, y: number, r: number): Rgb => shade(c, 0.13 - clamp01((y + 60) / 46) * 0.13 + (r - 0.5) * 0.05);
    e.satinPath(bar2.map((v, i) => v + (i & 1 ? 1.8 : 0.6)), 10.6, dark, { w: 2, slant: 0.1, shadow: 0.5 });
    e.satinPath(bar2, 10, lit, { w: 2, slant: 0.1, gloss: 0.8 });
    e.satinPath(strap.map((v, i) => v + (i & 1 ? 1.4 : 2)), 12, dark, { w: 2, slant: 0.1, shadow: 0.5 });
    e.satinPath(strap, 11.6, lit, { w: 2, slant: 0.1, gloss: 0.8 });
    e.button(-18.6, -22, 8.6, o.button ?? C.cream, 2, 0.4, 0x8a6a4a, { shadow: 0.9 });
    return;
  }
  // laced, resoled twice, good for years
  const sole = [...S.curve(S.pts(-58, -12, -20, -9, 14, -4, 44, -5, 68, -8, 69, -2, 40, 1, 12, 1)), ...S.curve(S.pts(-20, -4, -31, -2, -33, 1, -58, 1))];
  felt(e, sole, 0x4b352c, { puff: 3, shadow: 0.9 });
  const upper = [...S.curve(S.pts(-57, -11, -62, -30, -57, -52, -44, -50, -30, -54, -17, -50, 4, -38, 26, -30, 48, -26, 64, -17, 68, -8)), 44, -5, 14, -4, -20, -9];
  felt(e, upper, c, { puff: 15 });
  leather(e, upper, c, 1.5, -10, -42, 74);
  ink(e, S.curve(S.pts(-57, -51, -44, -49, -30, -52, -18, -49)), dark, { w: 2.6, even: 0.8 });
  ink(e, S.curve(S.pts(-30, -51, -24, -34, -6, -24, 10, -22, 14, -34)), dark, { w: 2, shadow: 0 });
  ink(e, S.curve(S.pts(40, -28, 46, -18, 45, -6)), dark, { w: 2, shadow: 0 });
  for (const [x, y] of [[-20, -45], [-11, -40], [-2, -35]] as const) e.line(x - 4, y + 9, x + 6, y - 1, C.oat, { w: 2.3 });
  for (const s of [-1, 1]) e.stem(S.curve(S.pts(-20, -46, -20 + s * 10 - 2, -58, -20 + s * 17, -52, -20 + s * 5, -45)), C.oat, { w: 2, len: 6 });
  e.run(S.curve(S.pts(-56, -13, -20, -11, 14, -6, 44, -7, 66, -10)), shade(c, 0.17), { w: 1.4, len: 3.2, gap: 2.4, shadow: 0 });
};

// ------------------------------------------------------------------------------------------------ things that turn up again and again

/** The outline of a strip that follows a line: a sleeve, a strap, a scarf, a road. `w` may change along it. */
export const band = (path: S.Shape, w: number | ((t: number) => number), step = 5): S.Shape => {
  const q = S.resample(path, step), l: S.Shape = [], r: S.Shape = [];
  q.forEach((p, i) => {
    const h = (typeof w === 'number' ? w : w(i / (q.length - 1))) / 2;
    l.push(p.x + p.ty * h, p.y - p.tx * h);
    r.unshift(p.x - p.ty * h, p.y + p.tx * h);
  });
  return [...l, ...r];
};
/** Loose fibres standing off an outline, for anything woollen. */
export const fuzz = (e: Emb, shape: S.Shape, c: Rgb, o: { len?: number; every?: number; w?: number } = {}): void => {
  const l = o.len ?? 4;
  for (const p of edge(shape, o.every ?? 3.4)) {
    const k = l * (0.5 + e.rnd() * 0.8), a = (e.rnd() - 0.5) * 1.3, c0 = Math.cos(a), s0 = Math.sin(a);
    e.line(p.x - p.nx * 1.4, p.y - p.ny * 1.4, p.x + (p.nx * c0 - p.ny * s0) * k, p.y + (p.nx * s0 + p.ny * c0) * k, shade(c, (e.rnd() - 0.4) * 0.12), { w: o.w ?? 1.1, shadow: 0.15, gloss: 0.2 });
  }
};
/** Light, as embroidery has it: broken straight stitches going outwards and giving up. Honey shows on pale cloth, butter on dark; never white or blue. */
export const rays = (e: Emb, x: number, y: number, r0: number, r1: number, o: { n?: number; from?: number; to?: number; c?: Rgb; w?: number } = {}): void => {
  const n = o.n ?? 14, a0 = o.from ?? 0, a1 = o.to ?? Math.PI * 2, whole = Math.abs(a1 - a0) > 6.2;
  for (let i = 0; i < n; i++) {
    const a = lerp(a0, a1, whole ? i / n : i / (n - 1)), far = r1 * (i % 2 ? 0.76 : 1), c = Math.cos(a), s = Math.sin(a);
    for (let r = r0, k = 0; r < far; k++) {
      const l = 7 - k * 1.2;
      e.line(x + c * r, y + s * r, x + c * Math.min(far, r + l), y + s * Math.min(far, r + l), o.c ?? C.honey, { w: (o.w ?? 2) * (1 - 0.45 * ((r - r0) / (r1 - r0))), shadow: 0.2 });
      r += l + 4;
    }
  }
};
/** Basketwork: fat strands over and under. Give it the outline of the hamper; add a rim with hoop() or twine(). */
export const wicker = (e: Emb, shape: S.Shape, c: Rgb = C.biscuit, o: { every?: number; row?: number } = {}): void => {
  const b = S.bounds(shape), ev = o.every ?? 10, row = o.row ?? 4.6;
  felt(e, shape, shade(c, -0.22), { puff: 9 });
  for (let j = 0, y = b.y0 + row * 0.6; y < b.y1; y += row, j++) for (let x = b.x0 - ev * (j % 2 ? 1 : 0); x < b.x1 + ev; x += ev * 2) {
    let a = x + (e.rnd() - 0.5) * 1.4, z = x + ev * 1.86 + (e.rnd() - 0.5) * 1.4;
    const yy = y + (e.rnd() - 0.5) * 0.7, m = clamp01(((a + z) / 2 - b.x0) / (b.x1 - b.x0)) * (b.x1 - b.x0) + b.x0;
    if (!pointInPolygon(m, yy, shape)) continue;
    while (a < m && !pointInPolygon(a, yy, shape)) a += 1;
    while (z > m && !pointInPolygon(z, yy, shape)) z -= 1;
    if (z - a > 2) e.line(a, yy, z, yy, shade(c, 0.07 - 0.13 * ((m - b.x0) / (b.x1 - b.x0)) - 0.05 * ((yy - b.y0) / (b.y1 - b.y0)) + (e.rnd() - 0.5) * 0.09), { w: row * 0.92, shadow: 0.6, gloss: 0.4 });
  }
};

/** A luggage label, `w` by `h` about (0,0), with its string coming away to the left. Write on it with hand(). */
export const tag = (e: Emb, w = 96, h = 46, o: { c?: Rgb; string?: boolean } = {}): void => {
  const a = w / 2, b = h / 2, k = b * 0.62;
  e.fabric(S.pts(-a, -b + k, -a + k, -b, a, -b + 0.8, a - 0.6, b, -a + k, b - 0.6, -a, b - k), { color: o.c ?? 0xe8cf9f, weave: Weave.Felt, pitch: 1.1, gloss: 0.12, puff: 3, lift: 0.7, shadow: 1 });
  e.satinPath(S.ellipse(-a + k * 0.86, 0, h * 0.13, h * 0.13, 0, 18), h * 0.085, C.madder, { w: 1.6, closed: true });
  e.satin(S.ellipse(-a + k * 0.86, 0, h * 0.085, h * 0.085, 0, 12), C.bark, 0.4, { w: 1.5, shadow: 0 });
  if (o.string !== false) for (const s of [-1, 1]) twine(e, S.curve(S.pts(-a + k * 0.86, s, -a - 8, s * 5, -a - 20, -s * 3, -a - 31, s * 5)), 2, C.oat);
};
/** A pencil, its point at (0,0), lying away along +x. Under 50 long it is a stub, and has been chewed. */
export const pencil = (e: Emb, l = 96, c: Rgb = C.honey): void => {
  const w = 5.4;
  tube(e, S.pts(17, -w, l, -w, l, w, 17, w), ramp([[0, shade(c, 0.1)], [0.3, shade(c, 0.1)], [0.34, c], [0.66, c], [0.7, shade(c, -0.13)], [1, shade(c, -0.13)]]), { axis: 0, w: 2, len: 40, shadow: 0.7 });
  e.satin(S.pts(4.6, -1.6, 17, -w, 20, -w * 0.4, 18, 0, 20, w * 0.5, 17, w, 4.6, 1.6), (_x, y, r) => shade(0xe6c394, -y * 0.018 + (r - 0.5) * 0.05), 0, { w: 1.8, len: 16, shadow: 0.4 });
  e.satin(S.pts(0, 0, 6, -2, 6, 2), 0x45414a, 0, { w: 1.7 });
  if (l < 50) for (const [x, y] of [[l - 4, -3], [l - 8, 1.6], [l - 3, 2.6], [l - 12, -1.4]] as const) e.line(x, y - 1.2, x + 1.4, y + 1.2, shade(c, -0.26), { w: 1.6, shadow: 0 });
  else {
    tube(e, S.rect(l - 1, -w - 0.4, 9, w * 2 + 0.8), METAL.brass, { axis: 0, w: 1.7, shadow: 0.5 });
    e.fabric(S.rect(l + 7, -w, 9, w * 2, 3.4), { color: C.rose, weave: Weave.Felt, puff: 4, shadow: 0.8 });
  }
};
/** A sewing needle, its point at (0,0), lying away along +x; its eye is at (l - 7, 0). */
export const needle = (e: Emb, l = 90): void => {
  e.fabric(S.pts(0, 0, 14, -1.5, l - 13, -2.1, l - 4, -2.8, l, -1.4, l, 1.4, l - 4, 2.8, l - 13, 2.1, 14, 1.5), { color: 0xdfe4e8, weave: Weave.Silk, puff: 2, lift: 1.25, gloss: 1, shadow: 1, pitch: 0.7 });
  e.satin(S.ellipse(l - 7.6, 0, 4.4, 1.1, 0, 12), 0x3f3a4a, 0, { w: 1.1, shadow: 0 });
};
/** A dressmaker's pin: goes in at (0,0) and lies away along +x to its head. */
export const pin = (e: Emb, l = 34, head: Rgb = C.milk): void => {
  e.fabric(S.pts(0, 0, 6, -0.8, l, -1, l, 1, 6, 0.8), { color: 0xd7dde2, weave: Weave.Silk, puff: 1, lift: 1.2, gloss: 1, shadow: 1, pitch: 0.7 });
  e.bead(l + 2, 0, 4.4, head, { shadow: 0.9 });
};
/** A birthday candle, twisted, standing on (0,0). There is only one like this: it was borrowed. */
export const candle = (e: Emb, h = 70, o: { c?: Rgb; lit?: boolean; w?: number } = {}): void => {
  const w = o.w ?? 12, c = o.c ?? C.rose, t = rounded(c), p = rounded(C.cream);
  e.satin(S.pts(-w / 2, 0, -w / 2, -h, w / 2, -h - 1.4, w / 2, 0), (x, y, r) => { const u = clamp01(x / w + 0.5 + (r - 0.5) * 0.1); return ((y + x * 0.8) / 13 + 100) % 1 < 0.42 ? p(u) : t(u); }, 0.42, { w: 2.2, shadow: 0.8, gloss: 0.7 });
  ink(e, S.curve(S.pts(0, -h, 0.6, -h - 5, 2, -h - 8)), C.ink, { w: 2, even: 1 });
  if (o.lit === false) return;
  const flame = S.leaf(1.6, -h - 3, 30, 15, -1.6, 0.36);
  e.satin(flame, (_x, y, r) => mix(0xd9792a, 0xeeb04a, clamp01((-y - h) / 26 + (r - 0.5) * 0.3)), 1.5, { w: 2, gloss: 0.9, shadow: 0.5 });
  e.satin(S.leaf(1.7, -h - 5, 16, 7, -1.6, 0.4), 0xfbe6a6, 1.5, { w: 1.8, gloss: 0.6, shadow: 0 });
  ink(e, flame, 0xb9602a, { closed: true, w: 1.5, even: 0.7, shadow: 0 });
};
/** A flowerpot standing on (0,0), `w` across the rim. Plant what you like at (0, -h). */
export const pot = (e: Emb, w = 60, h = 58, c: Rgb = 0xbf6f4a): void => {
  const a = w / 2, rim = h * 0.27, k = 0.17, tone = rounded(c, 0.95), foot = a * 0.68;
  e.satin(S.ellipse(0, -h, a * 0.94, a * k, 0, 24), (_x, y, r) => shade(0x4d382f, (y + h) * 0.012 + (r - 0.5) * 0.07), 0, { w: 2.2, shadow: 0.2 });
  hoop(e, 0, -h, a, a * k, 3, tone, 'back');
  const top = -h + rim, body = [...S.arc(0, top - 3, a * 0.9, a * k, Math.PI, 0, 14), ...S.arc(0, 0, foot, foot * k, 0, Math.PI, 14)];
  felt(e, body, c, { puff: 12 });
  tube(e, body, tone, { w: 2.4, len: 30, shadow: 0.1, gloss: 0.3, across: (x, y) => 0.5 + x / (2 * lerp(a * 0.9, foot, clamp01((y - top) / -top))) });
  const lip = [...S.arc(0, -h, a, a * k, Math.PI, 0, 16), ...S.arc(0, top, a * 0.98, a * k, 0, Math.PI, 16)];
  felt(e, lip, c, { puff: 6, shadow: 1 });
  tube(e, lip, rounded(shade(c, 0.03), 0.95), { w: 2.4, len: 30, shadow: 0.1, gloss: 0.3 });
  // lime, from a hard water town
  for (let i = 0; i < 9; i++) { const x = (e.rnd() - 0.6) * foot * 1.4, y = -h * (0.08 + e.rnd() * 0.42); e.line(x, y, x + 2 + e.rnd() * 6, y + 0.6, 0xe3bfa6, { w: 1.4, shadow: 0, gloss: 0.1 }); }
};
/** A kitchen chair, standing on (0,0), a little turned: 65 wide, 112 high. `seat` recovers it. 310 stitches. */
export const chair = (e: Emb, o: { c?: Rgb; seat?: Rgb } = {}): void => {
  const c = o.c ?? C.conker, bar = (x0: number, y0: number, x1: number, y1: number, w: number, d = 0): void => void e.satinPath(S.pts(x0, y0, x1, y1), w, (_x, _y, r) => shade(c, d + (r - 0.5) * 0.08), { w: 2.5, slant: 0.1, shadow: 0.5 });
  bar(-19, -40, -19, -8, 5, -0.08);
  bar(19, -50, 20, -14, 5, -0.08);
  bar(-19, -22, 20, -28, 3, -0.1);
  bar(-19, -50, -23, -106, 5.6);
  bar(18, -54, 17, -110, 5.6);
  for (const u of [0.26, 0.5, 0.74]) bar(lerp(-20, 18, u), lerp(-52, -56, u), lerp(-22, 17, u), lerp(-94, -98, u), 3.4, 0.03);
  const rail = band(S.curve(S.pts(-27, -99, -4, -104, 21, -103)), 12);
  felt(e, rail, c, { puff: 4 });
  e.satin(rail, (_x, y, r) => shade(c, 0.1 + (y + 103) * -0.012 + (r - 0.5) * 0.05), -0.08, { w: 2.2, len: 30, shadow: 0.1 });
  bar(-22, -44, -24, 0, 5.4, 0.02);
  bar(28, -48, 30, -4, 5.4, -0.02);
  bar(-23, -18, 29, -22, 3.4);
  const st = S.pts(-28, -48, 17, -58, 34, -50, -13, -38), sc = o.seat ?? shade(c, 0.06);
  e.satin(S.pts(-28, -48, -13, -38, 34, -50, 34, -45, -13, -33, -28, -43), shade(sc, -0.14), 0.3, { w: 2, shadow: 0.7 });
  felt(e, st, sc, { puff: 7 });
  e.satin(st, (x, y, r) => shade(sc, 0.05 - Math.hypot(x - 1, (y + 49) * 2) * -0.0016 + (r - 0.5) * 0.05), -0.22, { w: 2.2, len: 34, shadow: 0.1 });
};

/** A wooden coat hanger, hooked over (0,0): 92 across. */
export const hanger = (e: Emb): void => {
  ink(e, S.curve(S.pts(-7, 4, -6.4, -3, 0, -6, 6, -2, 4, 5, 0, 9, 0, 17)), (_x, y) => METAL.steel(0.3 + (y + 6) / 50), { w: 3, even: 1, gloss: 1 });
  const s = band(S.curve(S.pts(-46, 33, -22, 21, 0, 17, 22, 21, 46, 33)), (t) => 5 + 5 * Math.sin(t * Math.PI));
  felt(e, s, C.biscuit, { puff: 4 });
  e.satin(s, (_x, y, r) => shade(C.biscuit, 0.09 - (y - 16) * 0.008 + (r - 0.5) * 0.06), 0, { w: 2, len: 26, shadow: 0.1 });
};
export interface CoatOpts {
  /**
   * There are two coats in this story, and they always look like themselves. child: Linnet's at four, camel, with blue buttons, one of which went to
   * the doll. good: the one she got for her eighteenth and left in, bottle green with a velvet collar. Neither: your own colours.
   */
  whose?: 'child' | 'good';
  c?: Rgb;
  collar?: Rgb;
  button?: Rgb;
  /** How many buttons it ought to have, and which one (from the top, 0 first) is a bit of thread instead. */
  buttons?: number;
  missing?: number;
  weave?: Weave;
}
/** A coat hanging by its collar from (0,0): 114 wide and 134 long (a child's 117). 510 to 570 stitches; the buttons go on last. */
export const coat = (e: Emb, o: CoatOpts = {}): void => {
  const kid = o.whose === 'child', good = o.whose === 'good', c = o.c ?? (kid ? 0xc79a62 : good ? 0x2f5b4c : C.slate), vel = o.collar ?? (kid ? shade(c, -0.09) : good ? 0x1f3f38 : shade(c, -0.1)), H = kid ? 112 : 128, but = o.button ?? (kid ? 0x3d6ea3 : good ? 0x6b4a33 : C.cream), dark = shade(c, -0.13), lit = shade(c, 0.08);
  const cloth: FabricOpts = { color: c, weave: o.weave ?? Weave.Felt, puff: 13, lift: 0.85, shadow: 0.9, pitch: 1.9 };
  // the lining, at the back of the neck
  e.satin(S.ellipse(0, 9, 13, 6, 0, 20), good ? 0xb98a5e : 0x8d7a86, 0.1, { w: 2 });
  const sleeve = (s: number): void => {
    const p = band(S.curve(S.pts(s * 27, 17, s * 41, 44, s * 46, 70, s * 45, H - 34)), (t) => 20 - t * 3);
    e.fabric(p, cloth);
    turn(e, p, dark, { depth: 11, w: 2.2 });
    turn(e, p, lit, { depth: 6, w: 2, toward: LIT, wrap: 0.3 });
    e.back(S.curve(S.pts(s * 45 - 9, H - 43, s * 45, H - 41.4, s * 45 + 9, H - 43)), dark, { w: 1.8, len: 5, shadow: 0 });
  };
  sleeve(-1);
  sleeve(1);
  const body = [...S.curve(S.pts(-11, 5, -30, 12, -29, 40, -29, 64, -40, H)), ...S.curve(S.pts(-20, H + 3, 0, H + 4, 20, H + 3)), ...S.curve(S.pts(40, H, 29, 64, 29, 40, 30, 12, 11, 5)), 0, 12];
  e.fabric(body, cloth);
  turn(e, body, dark, { depth: 17, w: 2.4, wrap: 0 });
  turn(e, body, lit, { depth: 9, w: 2.2, toward: LIT, wrap: 0.4 });
  folds(e, -20, 20, H * 0.62, H - 4, c, { n: 4, flare: 1.4, w: 2.8 });
  ink(e, S.curve(S.pts(2, 30, 4, 60, 4, H + 2)), dark, { w: 2.4, even: 0.8 });
  for (const s of [-1, 1]) {
    const f = S.pts(s * 11, H * 0.57, s * 27, H * 0.57 + 1.6, s * 27, H * 0.57 + 8, s * 11, H * 0.57 + 7);
    felt(e, f, shade(c, 0.02), { puff: 2, shadow: 1 });
    e.run(f, lit, { w: 1.2, len: 2.8, gap: 2, closed: true, shadow: 0 });
  }
  for (const s of [-1, 1]) {
    const l = S.blob(S.pts(s * 1, 14, s * 9, 3, s * 16, 3, s * 21, 14, s * 15, 25, s * 4, 38, s * 1, 28), 4);
    e.fabric(l, { color: vel, weave: good ? Weave.Velvet : Weave.Felt, puff: 5, shadow: 1, pitch: 1.4 });
    ink(e, l, shade(vel, 0.1), { closed: true, w: 1.5, even: 0.5 });
  }
  const n = o.buttons ?? (kid ? 4 : 3), gone = o.missing ?? -1;
  for (let i = 0; i < n; i++) {
    const y = 44 + (i * (H - 66)) / Math.max(1, n - 1) * (n > 3 ? 0.9 : 0.76), x = -4;
    if (i === gone) for (const [dx, dy] of [[-7, 4], [3, 11], [8, 3]] as const) ink(e, S.curve(S.pts(x, y, x + dx * 0.2 + 1, y + dy * 0.6, x + dx, y + dy)), kid ? C.navy : C.cream, { w: 1.9, even: 0.7, len: 4 });
    else e.button(x, y, kid ? 6 : 5.4, but, 4, 0.4 + i, kid ? C.cream : shade(but, 0.2), { shadow: 0.9 });
  }
};
/** The lost mitten, and the one it left behind: brick-red wool. Fingers up, cuff on (0,0), thumb to the right; 77 wide, 87 high. */
export const mitten = (e: Emb, o: { c?: Rgb; trim?: Rgb } = {}): void => {
  const c = o.c ?? 0x9c4a40, trim = o.trim ?? C.cream, hand1 = S.blob(S.pts(-20, -16, -25, -36, -25, -60, -15, -79, 1, -84, 15, -77, 21, -58, 21, -34, 19, -16), 6), thumb = S.blob(S.pts(14, -18, 22, -24, 32, -44, 41, -48, 44, -38, 37, -18, 24, -6, 15, -8), 5);
  for (const [p, a] of [[thumb, 0.5], [hand1, 0]] as const) {
    e.fabric(p, { color: c, weave: Weave.Knit, pitch: 2.4, puff: 14, lift: 0.95, shadow: 0.9, angle: a });
    fuzz(e, p, shade(c, 0.05), { len: 2.6, every: 3.4, w: 0.9 });
    turn(e, p, shade(c, -0.1), { depth: 7, w: 2, wrap: 0.2 });
  }
  const cuff = S.pts(-21, -18, 20, -18, 21, 0, -22, 0);
  e.fabric(cuff, { color: trim, weave: Weave.Knit, pitch: 2, puff: 6, shadow: 1 });
  for (let x = -19; x < 20; x += 4.6) e.line(x, -16.6, x - 0.4, -1.4, shade(trim, -0.11), { w: 1.9, shadow: 0 });
  e.line(-20, -13, 19.4, -13, c, { w: 2.2, shadow: 0.1 });
};
/** The gilt anchor, three pounds eighty: 82 wide, 101 high about (0,0). `worn` is what twenty years do to three pounds eighty. */
export const brooch = (e: Emb, o: { worn?: boolean } = {}): void => {
  const g = METAL.brass, gilt = (k: number) => (x: number, y: number, r: number): Rgb => {
    const v = g(clamp01(0.36 + (x * 0.5 + y * 0.35) / 90 + k + (r - 0.5) * 0.3));
    return o.worn && Math.sin(x * 0.21 + y * 0.13) + Math.sin(y * 0.27 - x * 0.1) + (r - 0.5) * 0.5 > 0.45 ? mix(0x5f9476, 0x85694a, r * r) : v;
  }, st = { w: 2, gloss: 1, shadow: 0.6 };
  e.satinPath(S.ellipse(0, -39, 7.4, 7.4, 0, 24), 5, gilt(0), { ...st, closed: true });
  e.satinPath(S.pts(0, -31, 0, 40), (t) => 8.6 + t * 2, gilt(0), st);
  e.satinPath(S.pts(-21, -22, 21, -22), 7, gilt(-0.06), st);
  for (const s of [-1, 1]) e.bead(s * 23, -22, 4.6, 0xe0ad50);
  const arm = S.curve(S.pts(-32, 10, -25, 30, 0, 43, 25, 30, 32, 10));
  e.satinPath(arm, (t) => 6 + 6 * Math.sin(t * Math.PI), gilt(0.04), st);
  for (const s of [-1, 1]) e.satin(S.pts(s * 20, 17, s * 33, -5, s * 40, 20, s * 31, 14), gilt(-0.05), s * 0.6, st);
  twine(e, S.curve(S.pts(5, -36, 15, -30, 6, -14, -10, -6, -9, 6, 7, 12, 10, 24, -4, 30)), 3.2, 0xe6c983, { gloss: 1 });
};

// ------------------------------------------------------------------------------------------------ the kitchen crockery: cream, with a blue line

const GLAZE: Rgb = 0xefe8d8;
/** A plate from a little above, about (0,0). */
export const plate = (e: Emb, rx = 60, ry = rx * 0.26, o: { c?: Rgb; line?: Rgb } = {}): void => {
  const c = o.c ?? GLAZE, l = o.line ?? C.delft;
  e.satin(S.ellipse(0, ry * 0.2, rx * 0.99, ry, 0, 40), shade(c, -0.2), 0, { w: 2.2, shadow: 1 });
  e.satin(S.ellipse(0, 0, rx, ry, 0, 40), (x, y, r) => { const d = Math.hypot(x / rx, y / ry); return shade(c, 0.02 - (d < 0.66 ? 0.03 - (y / ry) * 0.05 : (y / ry) * 0.05) - x * 0.0004 + (r - 0.5) * 0.03); }, 0, { w: 2.3, len: 44, gloss: 0.9, shadow: 0.2 });
  ink(e, S.ellipse(0, 0, rx * 0.95, ry * 0.93, 0, 40), l, { closed: true, w: 2.1, even: 0.8, shadow: 0 });
  e.back(S.arc(0, 0, rx * 0.66, ry * 0.62, 0.1, Math.PI * 0.94, 18), shade(c, -0.12), { w: 1.6, len: 6, shadow: 0 });
};
/** A bowl standing on (0,0), `w` across and `h` high; `over` turns it upside down, to keep something warm. */
export const bowl = (e: Emb, w = 88, h = 40, o: { c?: Rgb; line?: Rgb; over?: boolean; full?: Rgb } = {}): void => {
  const a = w / 2, c = o.c ?? GLAZE, l = o.line ?? C.delft, tone = rounded(c, 0.8), k = 0.2;
  if (o.over) {
    const d = [...S.curve(S.pts(-a, 0, -a * 0.94, -h * 0.4, -a * 0.68, -h * 0.8, -a * 0.36, -h)), ...S.curve(S.pts(a * 0.36, -h, a * 0.68, -h * 0.8, a * 0.94, -h * 0.4, a, 0)), ...S.arc(0, 0, a, a * k * 0.8, 0, Math.PI, 18)];
    felt(e, d, c, { puff: 20, shadow: 1 });
    e.satin(d, (x, y, r) => shade(tone(clamp01(0.5 + x / (2 * a * Math.sqrt(1 - Math.min(0.93, (y / -h) ** 2 * 0.86))) + (r - 0.5) * 0.05)), 0.03 + y * -0.0008), 1.571, { w: 2.5, len: 32, gloss: 0.9, shadow: 0.1 });
    hoop(e, 0, -h - 1, a * 0.36, a * 0.09, 6, tone, 'front');
    e.satin(S.ellipse(0, -h - 4, a * 0.35, a * 0.08, 0, 18), shade(c, -0.05), 0, { w: 2 });
    for (const [y, q] of [[-5, 2.4], [-10, 1.5]] as const) ink(e, S.arc(0, y, a * (1 + y * 0.003), a * k * 0.8, Math.PI, 0, 24), l, { w: q, even: 0.9, shadow: 0 });
    return;
  }
  e.satin(S.ellipse(0, -h, a, a * k, 0, 32), (x, _y, r) => shade(c, -0.12 + x * 0.0012 + (r - 0.5) * 0.03), 0, { w: 2.2, shadow: 0.3 });
  if (o.full !== undefined) e.fabric(S.ellipse(0, -h + 2, a * 0.92, a * k * 0.8, 0, 28), { color: o.full, weave: Weave.Silk, puff: 5, lift: 0.8, gloss: 0.9, shadow: 0 });
  hoop(e, 0, -h, a, a * k, 2.6, tone, 'back');
  const d = [...S.arc(0, -h, a, a * k, Math.PI, 0, 18), ...S.curve(S.pts(a, -h, a * 0.9, -h * 0.5, a * 0.6, -h * 0.14, a * 0.4, 0)), ...S.curve(S.pts(-a * 0.4, 0, -a * 0.6, -h * 0.14, -a * 0.9, -h * 0.5, -a, -h))];
  felt(e, d, c, { puff: 16, shadow: 1 });
  e.satin(d, (x, y, r) => shade(tone(clamp01(0.5 + x / (2 * a * Math.max(0.42, Math.sqrt(-y / h)))) + (r - 0.5) * 0.05), -0.05 * (1 + y / h)), 1.571, { w: 2.5, len: 32, gloss: 0.9, shadow: 0.1 });
  for (const [y, q] of [[5, 2.4], [10, 1.5]] as const) ink(e, S.arc(0, -h + y, a * (1 - y * 0.004), a * k, Math.PI, 0, 24), l, { w: q, even: 0.9, shadow: 0 });
};
/** A shut book, front cover up, about (0,0). Title it with hand() or letter(). */
export const book = (e: Emb, w = 84, h = 108, c: Rgb = C.navy, o: { thick?: number; line?: Rgb } = {}): void => {
  const a = w / 2, b = h / 2, t = o.thick ?? 9, board: FabricOpts = { color: shade(c, -0.1), weave: Weave.Linen, puff: 3, shadow: 1, pitch: 1.3 };
  e.fabric(S.pts(-a + t * 0.4, -b + t, a + t, -b + t, a + t, b + t, -a + t * 0.4, b + t), board);
  const leaves = S.pts(a - 2, -b + 1, a + t - 2, -b + t, a + t - 2, b + t - 2.4, -a + 3, b + t - 2.4, -a + 1, b - 1, a - 2, b - 1);
  e.fabric(leaves, { color: 0xe9dcc0, weave: Weave.Felt, puff: 1, shadow: 0 });
  for (let i = 0; i < 3; i++) { const k = 2 + (i * (t - 5)) / 2; e.back(S.pts(a + k - 1, -b + k + 2, a + k - 1, b + k - 1, -a + 3, b + k - 1), i % 2 ? 0xcdbb95 : 0xfaf1dc, { w: 1.3, len: 12, shadow: 0 }); }
  e.fabric(S.rect(-a, -b, w, h, 2.4), { color: c, weave: Weave.Linen, puff: 4, lift: 0.8, shadow: 1, pitch: 1.3 });
  e.satinPath(S.pts(-a + 3.4, -b, -a + 3.4, b), 7, (_x, _y, r) => shade(c, -0.05 + (r - 0.5) * 0.05), { w: 2.2, slant: 0, shadow: 0.2 });
  e.back(S.rect(-a + 12, -b + 6, w - 18, h - 12, 1), o.line ?? mix(c, C.butter, 0.6), { w: 1.6, len: 6, closed: true, shadow: 0 });
};
/** A quaver, its head at (x,y). `pair` joins it to another, a step up. */
export const quaver = (e: Emb, x: number, y: number, s = 1, c: Rgb = C.ink, pair = false): void => {
  const head = (a: number, b: number): void => void e.satin(S.xf(S.ellipse(0, 0, 6, 4.2, 0, 16), { x: a, y: b, s, rot: -0.4 }), c, 0.5, { w: 1.7 });
  head(x, y);
  e.back(S.pts(x + 5 * s, y - 2 * s, x + 6 * s, y - 27 * s), c, { w: 2 * s, len: 7 });
  if (!pair) return void ink(e, S.curve(S.pts(x + 6 * s, y - 27 * s, x + 9 * s, y - 19 * s, x + 16 * s, y - 14 * s, x + 13 * s, y - 5 * s)), c, { w: 2.8 * s });
  head(x + 23 * s, y - 4 * s);
  e.back(S.pts(x + 28 * s, y - 6 * s, x + 29 * s, y - 31 * s), c, { w: 2 * s, len: 7 });
  e.satinPath(S.pts(x + 5 * s, y - 26 * s, x + 30 * s, y - 30 * s), 5 * s, c, { w: 1.8, slant: 0 });
};

// ------------------------------------------------------------------------------------------------ two things that have to match

/** Linnet's number, wherever it is written down: an L, and eleven figures. The same one is on the wall in art/nell.ts. It is out of the range kept back for stories. */
export const NUMBER = '01632 960417';
/** The colour of Nell's scarf, `d` units along it: brick, and whatever was left over from something else. A stripe is 9.4 long; the fringe is 0xefe4cb. `r` is the usual tremble. */
export const scarfAt = (d: number, r = 0.5): Rgb => {
  const k = Math.floor(d / 9.4);
  return shade(k % 4 === 1 ? 0xefe4cb : k % 8 === 3 ? 0xd9a03c : k % 8 === 7 ? 0x3f7568 : 0xa9503f, (r - 0.5) * 0.05);
};
