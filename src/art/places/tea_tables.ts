// What the four cups are standing on, and what is behind them. One very large piece of sewing each: a table (or a lawn, or a slipway)
// going away from you, and a good deal of dusk. Everything here keeps still. What moves is in src/app/scenes/tea.ts.
import { type Emb, type FabricOpts, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { TAU, clamp01, lerp, smoothstep } from '../../core/math.ts';
import { C, felt, hatch, ink, put } from '../motifs/kit.ts';
import type { TeaPlace } from './tea.ts';

/** How much is sewn. The window can be any shape: a wide one shows a long way to the right, one held upright a long way down. */
export const SHEET = [-470, -450, 1500, 1590] as const;
const [X0, Y0, WIDE, TALL] = SHEET, X1 = X0 + WIDE, Y1 = Y0 + TALL;

/** Where the foot of the cup stands, and where all the lines on the table are going. */
export const FOOT = 128;
const VX = 26, VY = -430, DEEP = 1400;
/** A place on the table: `a` across and `b` away from you, both in the units things are in at the foot of the cup. */
export const lay = (a: number, b: number): [number, number] => {
  const q = 1 / (1 + b / DEEP);
  return [VX + (a - VX) * q, VY + (FOOT - VY) * q];
};
/** How far away the table is where it is drawn at this height; and how small. */
const away = (y: number): number => DEEP * ((FOOT - VY) / (y - VY) - 1);
export const small = (y: number): number => (y - VY) / (FOOT - VY);
const quad = (a0: number, b0: number, a1: number, b1: number): S.Shape => [...lay(a0, b0), ...lay(a1, b0), ...lay(a1, b1), ...lay(a0, b1)];
/** A line on the table from one place to another, bending as little as it can. */
const along = (...p: number[]): S.Shape => {
  const o: S.Shape = [];
  for (let i = 0; i + 3 < p.length; i += 2) for (let k = 0; k < 8; k++) o.push(...lay(lerp(p[i]!, p[i + 2]!, k / 8), lerp(p[i + 1]!, p[i + 3]!, k / 8)));
  o.push(...lay(p[p.length - 2]!, p[p.length - 1]!));
  return o;
};
/** A ring on the table, or a round mat. */
const ringOn = (a: number, b: number, r: number, n = 40): S.Shape => {
  const o: S.Shape = [];
  for (let i = 0; i < n; i++) o.push(...lay(a + Math.cos((i / n) * TAU) * r, b + Math.sin((i / n) * TAU) * r));
  return o;
};

/** Sky, wall, sea: long level threads, the colour of their own height. Longer and thicker where nobody is likely to look. */
const level = (e: Emb, x0: number, x1: number, y0: number, y1: number, c: (x: number, y: number, r: number) => Rgb, o: { w?: number; len?: number; gloss?: number } = {}): void =>
  void e.satin([x0, y0, x1, y0, x1, y1, x0, y1], c, 0, { w: o.w ?? 3.6, len: o.len ?? 96, spacing: (o.w ?? 3.6) * 0.86, gloss: o.gloss ?? 0.4, shadow: 0.05, twist: 0.3 });

/** Check cloth, going away. `a` and `b` are the two threads of it; where they cross it is dark. */
const gingham = (e: Emb, far: number, size: number, ground: Rgb, one: Rgb, two: Rgb, o: Partial<FabricOpts> = {}, bend: (x: number) => number = () => 0): void => {
  const b1 = away(far), b0 = away(Y1), f: Partial<FabricOpts> = { weave: Weave.Linen, puff: 0, shadow: 0, pitch: 2.1, ...o };
  const edge: S.Shape = [];
  for (let x = X0; x <= X1; x += 30) edge.push(x, far + bend(x));
  e.fabric([...edge, X1, Y1, X0, Y1], { color: ground, ...f });
  const left = (b: number): number => VX + (X0 - VX) * (1 + b / DEEP), right = (b: number): number => VX + (X1 - VX) * (1 + b / DEEP);
  for (let j = Math.floor(b0 / size); j * size < b1; j++) if (j & 1) {
    const n = j * size, m = Math.min(b1, n + size);
    e.fabric(quad(left(n), n, right(n), m), { color: one, ...f });
  }
  for (let i = Math.floor(left(b1) / size); i * size < right(b1); i++) if (i & 1) {
    const a0 = i * size, a1 = a0 + size, near = Math.max(b0, a0 > VX ? DEEP * ((a0 - VX) / (X1 - VX) - 1) : DEEP * ((a1 - VX) / (X0 - VX) - 1));
    if (near >= b1) continue;
    e.fabric(quad(a0, near, a1, b1), { color: one, ...f });
    for (let j = Math.floor(near / size); j * size < b1; j++) if (j & 1) e.fabric(quad(a0, j * size, a1, Math.min(b1, (j + 1) * size)), { color: two, ...f });
  }
};
/** A crease in a cloth: one side of it in the light and the other not. */
const crease = (e: Emb, p: S.Shape, dark: Rgb, lit: Rgb, w = 6): void => {
  for (let k = 0; k < 3; k++) ink(e, p.map((v, i) => v + (i & 1 ? k * w * 0.62 : k * w * 0.3)), k === 0 ? shade(dark, 0.03) : dark, { w: w * (1 - k * 0.24), even: 0.12, shadow: 0, gloss: 0.15, len: w * 5 });
  ink(e, p.map((v, i) => v - (i & 1 ? w * 0.7 : w * 0.34)), lit, { w: w * 0.8, even: 0.1, shadow: 0, gloss: 0.2, len: w * 5 });
};

// ------------------------------------------------------------------------------------------------ the garden, about a quarter to nine

/** One blade of grass, seen from among it. */
const blade = (e: Emb, x: number, y: number, h: number, lean: number, c: Rgb, w: number): void => {
  const p = S.curve(S.pts(x, y, x + lean * 0.25, y - h * 0.5, x + lean, y - h), 5);
  e.satinPath(p, (t) => w * (1 - t * 0.86), (_x, py, r) => shade(c, 0.1 * clamp01((y - py) / h) + (r - 0.5) * 0.05), { w: 2.3, slant: 1.8, shadow: 0.25, gloss: 0.35 });
};
const BACK = -104;
const garden = (e: Emb, seed: number): void => {
  const dusk = ramp([[0, 0x3d3a63], [0.34, 0x5f5080], [0.58, 0x96697f], [0.78, 0xcf8e72], [0.92, 0xeab37b], [1, 0xf4cd92]]), H = -118;
  level(e, X0, X1, Y0, -290, (_x, y, r) => shade(dusk((y - Y0) / (H - Y0)), (r - 0.5) * 0.03), { w: 5, len: 150 });
  level(e, X0, X1, -290, H + 8, (x, y, r) => shade(mix(dusk(clamp01((y - Y0) / (H - Y0) + (r - 0.5) * 0.03)), 0xffe0a4, 0.5 * Math.exp(-(((x + 150) / 190) ** 2) - ((y - H) / 60) ** 2)), (r - 0.5) * 0.03));
  // the far end of the garden: next door's trees, and the back of Number 4, with the landing light on
  const trees = [X0, H + 20, ...S.curve(S.pts(X0, -178, -380, -196, -300, -170, -232, -188, -160, -158, -96, -168, -30, -150, 60, -156, 118, -150, 190, -152, 262, -170, 340, -196, 430, -186, 540, -214, 700, -190, 860, -210, X1, -196)), X1, H + 20];
  felt(e, trees, 0x4f4867, { puff: 16, shadow: 0 });
  e.paint(trees, (_x, y, r) => shade(mix(0x4a4566, 0x6f5872, clamp01((y + 200) / 90)), (r - 0.5) * 0.08), (x, y) => -1.2 + 0.6 * Math.sin(x * 0.05 + y * 0.03), { w: 4, len: 17, spacing: 4.4, shadow: 0.08, gloss: 0.15 });
  put(e, { x: 214, y: -136 }, () => {
    felt(e, S.pts(-34, 0, -34, -46, 34, -46, 34, 0), 0xa58f8c, { puff: 3, shadow: 0.2 });
    e.satin(S.pts(-40, -44, -27, -72, 28, -72, 41, -44), (_x, _y, r) => shade(0x6f4c55, (r - 0.5) * 0.07), 0.02, { w: 2.6, shadow: 0.3, gloss: 0.2 });
    e.satinPath(S.pts(19, -70, 19, -84), 9, 0x634450, { w: 2.2 });
    for (const [x, y] of [[-17, -31], [17, -14], [-17, -13]] as const) e.satin(S.rect(x - 6, y - 7, 12, 13), 0x5d5168, 0, { w: 2, shadow: 0.1 });
    e.satin(S.rect(11, -38, 12, 14), (_x, _y, r) => shade(0xffdf9a, (r - 0.5) * 0.05), 0, { w: 2, shadow: 0, gloss: 1 });
  });
  // the lawn, which has not been cut: it is over her head
  const n = Math.round(WIDE / 6.2);
  for (const [y0, h0, c, w] of [[H + 12, 34, 0x51506a, 5.4], [BACK + 6, 58, 0x474a5a, 6.4], [BACK + 14, 44, 0x3f4a4c, 7]] as const) for (let i = 0; i < n; i++) {
    const x = X0 + ((i + e.rnd()) / n) * WIDE, h = h0 * (0.55 + 0.75 * e.rnd()) * (1 + 0.35 * Math.sin(x * 0.021 + h0)), warm = Math.exp(-(((x + 170) / 240) ** 2));
    blade(e, x, y0 + e.rnd() * 5, h, (e.rnd() - 0.42) * h * 0.9, mix(shade(c, (e.rnd() - 0.5) * 0.08), 0xa98a5a, 0.42 * warm * e.rnd()), w * (0.7 + 0.5 * e.rnd()));
  }
  // the picnic cloth, on top of all that, so it goes up and down
  const bump = (x: number): number => 5 * Math.sin(x * 0.019 + 1) + 3.4 * Math.sin(x * 0.047 + 2);
  gingham(e, BACK, 74, 0xe9dfc8, 0xb7c2a0, 0x86a07c, {}, bump);
  const hem: S.Shape = [];
  for (let x = X0; x <= X1; x += 14) hem.push(x, BACK + bump(x));
  e.satinPath(hem, 7, (_x, _y, r) => shade(0xd8d2b6, (r - 0.5) * 0.06), { w: 2.6, slant: 0.1, shadow: 0.7 });
  e.run(hem.map((v, i) => v + (i & 1 ? 9 : 0)), 0x8c9c78, { w: 2, len: 7, gap: 5, shadow: 0.1 });
  // grass that has come up over the edge to see
  for (let i = 0; i < 46; i++) { const x = X0 + e.rnd() * WIDE, h = 18 + e.rnd() * 26; blade(e, x, BACK + bump(x) + 6, h, (e.rnd() - 0.4) * h, mix(0x4c5a4c, 0x9a8a5c, 0.5 * e.rnd() * Math.exp(-(((x + 170) / 260) ** 2))), 5.6); }
  const dk: Rgb = 0x8d9488, lt: Rgb = 0xf4ead2;
  crease(e, along(-520, 420, -260, 330, -60, 470), dk, lt, 6);
  crease(e, along(160, 640, 420, 420, 760, 480), dk, lt, 6);
  crease(e, along(-420, -170, -190, -120, -40, -230), dk, lt, 9);
  crease(e, along(190, -160, 330, -40, 620, -60), dk, lt, 9);
  crease(e, along(-120, -380, 120, -330, 420, -420), dk, lt, 11);
  // somebody has been making daisy chains, and not finishing them
  void seed;
};

export const TABLES: Record<TeaPlace, (e: Emb, seed: number) => void> = { garden, harbour: garden, theatre: garden, kitchen: garden };
void hatch; void smoothstep; void C;
