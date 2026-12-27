// What the four cups are standing on, and what is behind them. One very large piece of sewing each: a table (or a lawn, or a slipway)
// going away from you, and a good deal of evening. Everything here keeps still. What moves is in src/app/scenes/tea.ts.
import { type Emb, type FabricOpts, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { type Rgb, mix, ramp, shade } from '../../core/color.ts';
import { TAU, clamp01, lerp, smoothstep } from '../../core/math.ts';
import { C, band, felt, hand, ink, metal, pencil, put, rounded, tube } from '../motifs/kit.ts';
import { BISCUITS, type TeaPlace, rose, tinBack, lid } from './tea.ts';

/**
 * How much is sewn. The window can be any shape: a wide one shows a long way to the right of the cup while there is a card there, and as much of
 * the left as of the right once there is not; one held upright shows a long way down.
 */
export const SHEET = [-640, -450, 1670, 1590] as const;
const [X0, Y0, WIDE, TALL] = SHEET, X1 = X0 + WIDE, Y1 = Y0 + TALL;

/** Where the foot of the cup stands, and where all the lines on the table are going. */
export const FOOT = 128;
const VX = 26, VY = -430, DEEP = 1400;
/** A place on the table: `a` across and `b` away from you, both in the units things are in at the foot of the cup. */
export const lay = (a: number, b: number): [number, number] => {
  const q = 1 / (1 + b / DEEP);
  return [VX + (a - VX) * q, VY + (FOOT - VY) * q];
};
/** How far away the table is where it is drawn at this height. */
const away = (y: number): number => DEEP * ((FOOT - VY) / (y - VY) - 1);
const quad = (a0: number, b0: number, a1: number, b1: number): S.Shape => [...lay(a0, b0), ...lay(a1, b0), ...lay(a1, b1), ...lay(a0, b1)];
/** A line on the table from one place to another. */
const along = (...p: number[]): S.Shape => {
  const o: S.Shape = [];
  for (let i = 0; i + 3 < p.length; i += 2) for (let k = 0; k < 6; k++) o.push(...lay(lerp(p[i]!, p[i + 2]!, k / 6), lerp(p[i + 1]!, p[i + 3]!, k / 6)));
  o.push(...lay(p[p.length - 2]!, p[p.length - 1]!));
  return o;
};
/** Something round, lying flat. */
const flat = (a: number, b: number, r: number, from = 0, to = TAU, n = 44): S.Shape => {
  const o: S.Shape = [], whole = to - from > 6.2;
  for (let i = 0; i < n + (whole ? 0 : 1); i++) { const q = from + (i / n) * (to - from); o.push(...lay(a + Math.cos(q) * r, b + Math.sin(q) * r)); }
  return o;
};

type Tone = (x: number, y: number, r: number) => Rgb;
/** Sky, wall, sea, table: long level threads, each the colour of its own place, over cloth of much the same colour so that nothing shows between them. */
const level = (e: Emb, x0: number, x1: number, y0: number, y1: number, c: Tone, o: { w?: number; len?: number; gloss?: number; step?: number } = {}): void => {
  const w = o.w ?? 3.8, L = o.len ?? 96, n = Math.max(1, Math.round((y1 - y0) / (w * 0.84))), m = Math.ceil((y1 - y0) / (o.step ?? 26));
  for (let i = 0; i < m; i++) {
    const a = lerp(y0, y1, i / m), b = lerp(y0, y1, (i + 1) / m);
    e.fabric([x0, a, x1, a, x1, b + 1, x0, b + 1], { color: shade(c((x0 + x1) / 2, (a + b) / 2, 0.5), -0.02), weave: Weave.Felt, puff: 0, shadow: 0, pitch: 2.4 });
  }
  for (let j = 0; j < n; j++) {
    const y = lerp(y0, y1, (j + 0.5) / n);
    for (let x = x0 - e.rnd() * L; x < x1; ) {
      const l = L * (0.7 + 0.6 * e.rnd()), a = Math.max(x0, x), b = Math.min(x1, x + l + w * 1.4);
      if (b - a > w) e.line(a, y, b, y, c((a + b) / 2, y, e.rnd()), { w, gloss: o.gloss ?? 0.4, shadow: 0.03, twist: 0.3 });
      x += l;
    }
  }
};

/** Check cloth, going away. `one` is each band by itself; where two cross it is `two`. */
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
/** The tin's far half and its lid: whatever is not in front of anything. */
const tin = (e: Emb, p: TeaPlace, age: number, at: readonly [x: number, y: number, rot: number] | null): void => {
  const [x, y, s] = TIN_AT[p];
  if (at) put(e, { x: at[0], y: at[1], rot: at[2], s }, lid(age));
  put(e, { x, y, s }, tinBack(age));
  // the ones nobody is offering you
  for (const [k, dx, up, r] of [['rich', -56, 82, -0.2], ['custard', -22, 87, -0.06], ['bourbon', 52, 80, 0.12]] as const) put(e, { x: x + dx * s, y: y - up * s, rot: r, s: s * 0.78 }, BISCUITS[k]);
};
/** Where it stands, and how big: the near side of it is a sprite, so that there can be a biscuit in between. */
export const TIN_AT: Record<TeaPlace, readonly [x: number, y: number, s: number]> = { garden: [-184, 34, 0.9], harbour: [-184, 34, 0.9], theatre: [-184, 34, 0.9], kitchen: [-184, 40, 0.9] };

// ------------------------------------------------------------------------------------------------ the garden, about a quarter to nine

/** One long blade of grass, bending over at the top: dark where it comes out of the ground, and lit where it gets to. */
const blade = (e: Emb, x: number, y: number, h: number, lean: number, w: number, root: Rgb, tip: Rgb): void => {
  const p = S.curve(S.pts(x, y + 6, x + lean * 0.12, y - h * 0.45, x + lean * 0.5, y - h * 0.86, x + lean * 1.1, y - h), 6), n = p.length / 2, step = 5;
  for (let i = 0; i + step < n; i += 3) {
    const k = i / (n - step), j = Math.min(n - 1, i + step);
    e.line(p[i * 2]!, p[i * 2 + 1]!, p[j * 2]!, p[j * 2 + 1]!, shade(mix(root, tip, k ** 1.5), (e.rnd() - 0.5) * 0.05), { w: w * (1 - k * 0.72), shadow: 0.16, gloss: 0.35 });
  }
};
/** A daisy with the shutters up: they go to bed. (x,y) is where it comes out of the ground. */
const shut = (e: Emb, x: number, y: number, h: number, lean: number, s: number): void => {
  const p = S.curve(S.pts(x, y, x + lean * 0.2, y - h * 0.45, x + lean, y - h), 7), a = Math.atan2(-h * 0.5, lean * 0.7) + Math.PI / 2;
  e.satinPath(p, (t) => (5 - 1.6 * t) * s, (_x, py, r) => shade(mix(0x46574a, 0x8d9a66, clamp01((y - py) / h)), (r - 0.5) * 0.06), { w: 2.2, slant: 1.2, shadow: 0.3 });
  put(e, { x: x + lean, y: y - h, rot: a, s }, () => {
    for (const [dx, l, w, d] of [[-7, 25, 9, -0.24], [7, 25, 9, 0.24], [-3.4, 30, 9, -0.1], [4, 30, 9, 0.12], [0, 32, 9.6, 0]] as const) e.satin(S.leaf(dx, 1, l, w, -Math.PI / 2 + d, 0.42), (_x, py, r) => shade(mix(0xfbf3e2, 0xd99aa0, smoothstep(-15, -32, py + (r - 0.5) * 7)), (r - 0.5) * 0.05 - (dx > 3 ? 0.07 : 0)), -Math.PI / 2 + d, { w: 2, shadow: 0.35, gloss: 0.5 });
    for (const [dx, d] of [[-7, -0.45], [7, 0.45], [-3, -0.16], [3, 0.16]] as const) e.satin(S.leaf(dx * 0.6, 5, 15, 6, -Math.PI / 2 + d, 0.4), (_x, _y, r) => shade(0x6f8156, (r - 0.5) * 0.08), -Math.PI / 2 + d, { w: 1.8, shadow: 0.25 });
  });
};
/** An open one, from above, lying down. Somebody picked it. */
const picked = (e: Emb, x: number, y: number, r: number): void => {
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + x; e.satin(S.leaf(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.14, r * 0.95, r * 0.36, Math.atan2(Math.sin(a) * 0.62, Math.cos(a)), 0.6), (_x, _y, q) => shade(i % 3 ? 0xfbf4e6 : 0xf0d9d2, (q - 0.5) * 0.05), a, { w: 1.7, shadow: 0.35, gloss: 0.5 }); }
  e.satin(S.ellipse(x, y, r * 0.3, r * 0.2, 0, 12), (_x, _y, q) => shade(0xd9a540, (q - 0.5) * 0.12), 0, { w: 1.6, shadow: 0.3 });
};
/** Where the lantern hangs, in the garden. */
export const HOOK = [-108, -262] as const;
const garden = (e: Emb, seed: number): void => {
  const H = -150, BACK = -96, dusk = ramp([[0, 0x3f4676], [0.34, 0x575c8c], [0.56, 0x7a739c], [0.74, 0xac8ea0], [0.88, 0xdcae98], [1, 0xf6d6a6]]);
  const sky: Tone = (x, y, r) => shade(mix(dusk(clamp01((y + 420) / (H + 420) + (r - 0.5) * 0.03)), 0xffe9b8, 0.6 * Math.exp(-(((x - 120) / 250) ** 2) - ((y - H) / 58) ** 2)), (r - 0.5) * 0.02);
  level(e, X0, X1, Y0, -290, sky, { w: 5.4, len: 420 });
  level(e, X0, X1, -290, H + 6, sky, { len: 300 });
  for (const [x, y] of [[62, -262], [-14, -238], [330, -258], [452, -232], [-262, -262], [180, -274], [600, -262]] as const) for (const a of [0, 1.57]) e.line(x - Math.cos(a) * 3.6, y - Math.sin(a) * 3.6, x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6, 0xfff3d2, { w: 1.7, shadow: 0, gloss: 1 });
  // two streaks of cloud, that have still got the sun on their undersides
  for (const [x, y, l] of [[-70, -240, 210], [150, -222, 170], [430, -250, 260], [-330, -214, 130]] as const) for (let k = 0; k < 3; k++) ink(e, S.curve(S.pts(x - l / 2 + k * 16, y + k * 4.4, x, y - 5 + k * 4.4, x + l / 2 - k * 24, y + 1 + k * 4.4)), [0x6f6a94, 0x9c869c, 0xe8bd9c][k]!, { w: 4.6, even: 0.1, shadow: 0, len: 30 });
  // the far end of the garden: next door's trees, and the back of Number 4 with the landing light on
  const far = [X0, H + 50, ...S.curve(S.pts(X0, -204, -400, -214, -330, -194, -262, -206, -190, -182, -110, -176, -30, -164, 60, -166, 130, -160, 196, -164, 262, -178, 340, -204, 430, -196, 540, -220, 700, -198, 860, -214, X1, -200), 5), X1, H + 50];
  felt(e, far, 0x7d7486, { puff: 14, shadow: 0 });
  e.paint(far, (x, y, r) => shade(mix(mix(0x766e84, 0xa08f90, clamp01((y + 210) / 60)), 0xd9b896, 0.5 * Math.exp(-(((x - 10) / 190) ** 2))), (r - 0.5) * 0.045), (x, y) => -1.3 + 0.7 * Math.sin(x * 0.05 + y * 0.03), { w: 5, len: 26, spacing: 5.4, shadow: 0.03, gloss: 0.12 });
  put(e, { x: 214, y: -146, s: 1.05 }, () => {
    felt(e, S.pts(-34, 4, -34, -46, 34, -46, 34, 4), 0xc9b4a2, { puff: 3, shadow: 0.1 });
    e.satin(S.pts(-34, 4, -34, -46, 34, -46, 34, 4), (x, _y, r) => shade(mix(0xd9c2aa, 0xa6929a, clamp01(0.5 + x / 60)), (r - 0.5) * 0.04), 1.571, { w: 3, len: 40, shadow: 0.04 });
    e.satin(S.pts(-40, -44, -27, -71, 28, -71, 41, -44), (_x, _y, r) => shade(0x8c5f5c, (r - 0.5) * 0.05), 0.02, { w: 2.8, shadow: 0.15, gloss: 0.2 });
    e.satinPath(S.pts(18, -69, 18, -84), 9, 0x7b5558, { w: 2.4, shadow: 0.1 });
    for (const [x, y] of [[-17, -31], [17, -11], [-17, -11]] as const) e.satin(S.rect(x - 6, y - 7, 12, 13), 0x776c82, 0, { w: 2.2, shadow: 0 });
    e.satin(S.rect(10, -39, 14, 16), (_x, _y, r) => shade(0xffe9ae, (r - 0.5) * 0.03), 0, { w: 2.2, shadow: 0, gloss: 1 });
    e.line(17, -39, 17, -23, 0xc79a5c, { w: 1.6, shadow: 0 });
  });
  // the lawn, which has not been cut: it is over her head everywhere but the way in
  const low = (x: number): number => BACK + 5 * Math.sin(x * 0.019 + 1) + 3.4 * Math.sin(x * 0.047 + 2);
  const tall = (x: number): number => 0.3 + 0.8 * smoothstep(60, 250, Math.abs(x - 24)) - 0.42 * Math.exp(-(((x - 214) / 46) ** 2)), sun = (x: number): number => Math.exp(-(((x - 10) / 230) ** 2));
  e.fabric([X0, H + 26, X1, H + 26, X1, BACK + 14, X0, BACK + 14], { color: 0x6a6a5c, weave: Weave.Felt, puff: 0, shadow: 0 });
  for (const [dy, h0, w, n, root, tip] of [[-30, 60, 4.6, 210, 0x77745f, 0xb8a47c], [-14, 96, 5.6, 144, 0x59604f, 0x9d9668], [-2, 128, 6.6, 102, 0x3f4b40, 0x7d8453]] as const) for (let i = 0; i < n; i++) {
    const x = X0 + ((i + e.rnd()) / n) * WIDE, h = h0 * tall(x) * (0.55 + 0.7 * e.rnd()), side = x < 24 ? 1 : -1, l = h * ((e.rnd() - 0.42) * 0.55 + side * 0.08);
    blade(e, x, low(x) + dy, h, l, w * (0.75 + 0.5 * e.rnd()), root, mix(tip, 0xf0d49a, 0.6 * sun(x) * e.rnd()));
  }
  // The tallest of them has been given something to hold. It is over at the top because of it.
  const st = HOOK, bend = S.curve(S.pts(st[0] - 46, BACK + 2, st[0] - 58, -190, st[0] - 46, -262, st[0] - 18, -286, st[0], st[1] - 8, st[0] + 6, st[1]), 9);
  e.satinPath(bend, (t) => 7 - 2.4 * t, (_x, py, r) => shade(mix(0x46574a, 0x8d9a66, clamp01((BACK - py) / 170)), (r - 0.5) * 0.06), { w: 2.4, slant: 1.2, shadow: 0.35 });
  put(e, { x: st[0] + 5, y: st[1] - 2, rot: 2.75, s: 1.05 }, () => shut(e, 0, 0, 2, 0, 1));
  shut(e, -322, BACK - 2, 168, 22, 1.1);
  shut(e, 286, BACK - 4, 150, 12, 1);
  shut(e, 132, BACK - 6, 92, -8, 0.8);
  // the picnic cloth, on top of all that, so it goes up and down
  gingham(e, BACK, 74, 0xefe6d2, 0xc2cbae, 0x90a786, {}, (x) => low(x) - BACK);
  const hem: S.Shape = [];
  for (let x = X0; x <= X1; x += 14) hem.push(x, low(x));
  e.satinPath(hem, 6, (_x, _y, r) => shade(0xe6dfc8, (r - 0.5) * 0.06), { w: 2.8, slant: 0.1, shadow: 0.7 });
  e.run(hem.map((v, i) => v + (i & 1 ? 9 : 0)), 0x9aa888, { w: 2, len: 7, gap: 5, shadow: 0.1 });
  for (let i = 0; i < 78; i++) { const x = X0 + e.rnd() * WIDE, h = (16 + e.rnd() * 26) * (0.5 + 0.6 * tall(x)); blade(e, x, low(x) + 5, h, h * (e.rnd() - 0.45), 5, 0x566049, mix(0x8d9164, 0xe6cd92, 0.6 * sun(x))); }
  // Somebody has been making a daisy chain, and has been called in.
  const chain = S.resample(S.curve([...lay(-300, -86), ...lay(-262, -142), ...lay(-196, -150), ...lay(-150, -196), ...lay(-84, -202), ...lay(-40, -172)]), 27);
  if (seed % 3 !== 1) chain.forEach((q, i) => {
    if (i + 1 < chain.length) e.stem(S.curve(S.pts(q.x, q.y, (q.x + chain[i + 1]!.x) / 2, (q.y + chain[i + 1]!.y) / 2 + 4, chain[i + 1]!.x, chain[i + 1]!.y)), 0x7b8d5c, { w: 2.2, shadow: 0.4 });
    picked(e, q.x, q.y, 11.5);
  });
  tin(e, 'garden', 0, [-196, 8, -0.09]);
};

// ------------------------------------------------------------------------------------------------ the harbour, not long after five

/** Tartan, once round a flask: every line of it goes round the back and has to be drawn going. */
const flask = (e: Emb): void => {
  const w = 58, top = -210, bot = 18, ground: Rgb = 0x2f5f56, blue: Rgb = 0x29475f, line: Rgb = 0xd6c083;
  // what the light makes of it: a long shine down the side the sun is on, and the far side going away
  const lit = (c: Rgb, x: number, r: number): Rgb => {
    const u = Math.asin(Math.max(-1, Math.min(1, x / w)));
    return shade(mix(mix(c, 0xf2e6bc, 0.5 * Math.exp(-(((u + 0.62) / 0.2) ** 2))), 0x152b38, 0.72 * smoothstep(0.1, 1.35, u) + 0.34 * smoothstep(-1.05, -1.5, u)), (r - 0.5) * 0.05);
  };
  const belt = (y: number, t: number, c: Rgb): void => {
    const n = t > 9 ? 54 : 46;
    for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * Math.PI * 0.985, x = Math.sin(u) * (w - 1.6), d = 13 * Math.cos(u); if (t > 9) e.line(x, y + d - t / 2, x, y + d + t / 2, lit(c, x, e.rnd()), { w: 2.8 * Math.max(0.6, Math.cos(u) ** 0.5), shadow: 0.05, gloss: 0.8 }); else if (i < n) { const u1 = ((i + 1) / n - 0.5) * Math.PI * 0.985; e.line(x, y + d, Math.sin(u1) * (w - 1.6), y + 13 * Math.cos(u1), lit(c, x, e.rnd()), { w: t, shadow: 0, gloss: 0.8 }); } }
  };
  const post = (u: number, t: number, c: Rgb): void => { const x = Math.sin(u) * (w - 2), d = 13 * Math.cos(u); e.back([x, top + d, x, bot - 4 + d], (_x, _y, r) => lit(c, x, r), { w: Math.max(1.4, t * Math.cos(u)), len: 40, shadow: 0, gloss: 0.8 }); };
  tube(e, [-w, top, ...S.arc(0, bot, w, 15, Math.PI, 0, 16), w, top], () => ground, { w: 3, len: 60, shadow: 0.1, across: (x) => (x + w) / (2 * w) });
  e.satin([-w, top, ...S.arc(0, bot, w, 15, Math.PI, 0, 16), w, top], (x, _y, r) => lit(ground, x, r), 1.571, { w: 3, len: 80, shadow: 0.08, gloss: 0.8 });
  for (let y = top + 24; y < bot; y += 48) belt(y, 21, blue);
  for (const u0 of [-1.12, -0.38, 0.36, 1.1]) for (let i = -3; i <= 3; i++) post(u0 + i * 0.052, 3.1, blue);
  for (let y = top + 24; y < bot; y += 48) { belt(y, 2.4, line); belt(y + 24, 2, shade(line, -0.12)); }
  for (const u of [-1.12, -0.38, 0.36, 1.1]) post(u, 2.6, line);
  for (const u of [-0.75, -0.01, 0.73]) post(u, 2, shade(line, -0.12));
  const teal = rounded(0x5f9c8d, 1.15);
  tube(e, [-w - 2, bot + 2, ...S.arc(0, bot + 16, w + 2, 17, Math.PI, 0, 16), w + 2, bot + 2, ...S.arc(0, bot + 2, w + 2, 16, 0, Math.PI, 16)], teal, { w: 2.8, len: 30, shadow: 0.6 });
  tube(e, [-w - 1, top - 2, -44, top - 34, -36, top - 40, 36, top - 40, 44, top - 34, w + 1, top - 2, ...S.arc(0, top - 2, w + 1, 14, 0, Math.PI, 16)], teal, { w: 2.8, len: 34, shadow: 0.6 });
  tube(e, S.pts(-36, top - 64, 36, top - 64, 38, top - 34, -38, top - 34), metal('steel'), { w: 2.6, shadow: 0.7 });
  for (const y of [-54, -47, -40]) e.back(S.arc(0, top + y - 4, 37, 7, 0.1, Math.PI - 0.1, 12), 0x5e6a74, { w: 1.8, shadow: 0 });
  tube(e, S.pts(-27, top - 88, 27, top - 88, 31, top - 60, -31, top - 60), rounded(0xc79a68, 1), { w: 2.6, shadow: 0.7, gloss: 0.2 });
  e.satin(S.ellipse(0, top - 88, 27, 6, 0, 18), (x, _y, r) => shade(0xd9b084, (r - 0.5) * 0.08 - x * 0.002), 0, { w: 2.4, shadow: 0.2, gloss: 0.2 });
};
/** Half a scallop, hollow side up. It does for a saucer. */
const shell = (e: Emb): void => {
  const fan = (k: number, dy = 0): S.Shape => {
    const p: S.Shape = [-15, -40 + dy, 15, -40 + dy];
    for (let i = 0; i <= 44; i++) { const a = lerp(-0.42, Math.PI + 0.42, i / 44), q = k * (1 + 0.028 * Math.cos(i * TAU / 4)); p.push(Math.cos(a) * 80 * q, 2 + dy + Math.sin(a) * 34 * q); }
    return p;
  };
  e.fabric(fan(1.02, 6), { color: 0x9c7a68, weave: Weave.Silk, puff: 5, shadow: 1 });
  felt(e, fan(1), 0xeed6c0, { puff: 12, shadow: 0.2 });
  for (let i = 0; i <= 22; i++) {
    const a = lerp(-0.4, Math.PI + 0.4, i / 22), x = Math.cos(a) * 79, y = 2 + Math.sin(a) * 33.5;
    for (const [f, t] of [[0.06, 0.4], [0.36, 0.72], [0.68, 1]] as const) e.line(lerp(0, x, f), lerp(-38, y, f), lerp(0, x, t), lerp(-38, y, t), shade(mix(i % 2 ? 0xf7e6d2 : 0xd9a695, 0xc08a80, 0.35 * smoothstep(-20, 80, x) + 0.2 * (1 - t)), (e.rnd() - 0.5) * 0.05), { w: 3.4 * (0.45 + 0.75 * t), gloss: 0.9, shadow: 0.15 });
  }
};
/** Where the sun is, over the water. */
export const SUN = [66, -208] as const;
const harbour = (e: Emb): void => {
  const H = -178, BACK = -88, air = ramp([[0, 0x86aab0], [0.4, 0xa6c0ba], [0.72, 0xdcd3b0], [0.9, 0xf4d99e], [1, 0xfbdf9c]]), deep = ramp([[0, 0xb4b993], [0.16, 0x74a098], [0.55, 0x47858a], [1, 0x2f6a74]]), [SX, SY] = SUN;
  const sky: Tone = (x, y, r) => shade(mix(air(clamp01((y + 440) / (H + 440) + (r - 0.5) * 0.04)), 0xfff4cc, 0.85 * Math.exp(-(((x - SX) / 120) ** 2) - ((y - SY) / 64) ** 2)), (r - 0.5) * 0.02);
  level(e, X0, X1, Y0, -290, sky, { w: 5.4, len: 420 });
  level(e, X0, X1, -290, H, sky, { len: 190 });
  e.satin(S.ellipse(SX, SY, 25, 25, 0, 26), (_x, y, r) => shade(mix(0xfffbe6, 0xffe9a8, clamp01((y - SY + 25) / 50)), (r - 0.5) * 0.02), 0, { w: 3, len: 60, gloss: 1, shadow: 0 });
  for (const [x, y, l] of [[60, -236, 230], [-250, -250, 190], [330, -262, 300], [700, -240, 260]] as const) for (let k = 0; k < 2; k++) ink(e, S.curve(S.pts(x - l / 2 + k * 20, y + k * 5, x, y - 4 + k * 5, x + l / 2 - k * 26, y + 1 + k * 5)), [0xc3c9b4, 0xf9e6b8][k]!, { w: 5, even: 0.1, shadow: 0, len: 44 });
  // the headland, and the lighthouse, which is where a thumb would be
  const hill = S.curve(S.pts(66, H - 3, 110, H - 11, 146, H - 22, 190, H - 25, 250, H - 44, 350, H - 58, 480, H - 78, 700, H - 70, X1, H - 90)), head = [66, H + 1, ...hill, X1, H + 1];
  felt(e, head, 0x7d968c, { puff: 9, shadow: 0 });
  for (let j = 0; j < 9; j++) for (let x = 60 + j * 18; x < X1; ) { const l = 50 + e.rnd() * 60, i = Math.min(hill.length / 2 - 1, Math.round(((x - 66) / (X1 - 66)) * (hill.length / 2 - 1))), y = lerp(hill[Math.max(0, i) * 2 + 1]! + 3, H - 1, j / 9); if (y < H - 1) e.line(x, y, Math.min(X1, x + l), y - 1.5, shade(mix(0x8fa594, 0x67837c, j / 9), (e.rnd() - 0.5) * 0.05), { w: 5, shadow: 0, gloss: 0.12 }); x += l; }
  tube(e, S.pts(135, H - 20, 139, H - 60, 151, H - 60, 155, H - 20), rounded(0xefe2c8, 0.8), { w: 2.2, shadow: 0.2 });
  for (const y of [28, 44]) e.satinPath(S.pts(136.6, H - y, 153.4, H - y), 7, 0x5b6e80, { w: 2, shadow: 0 });
  tube(e, S.rect(139.6, H - 70, 11, 10), rounded(0xffe7a0, 0.4), { w: 2, shadow: 0.2 });
  e.satin(S.pts(137, H - 70, 145, H - 79, 153, H - 70), 0x5d706e, 0, { w: 2, shadow: 0.1 });
  // the sea, with the sun going across it
  level(e, X0, X1, H, BACK + 12, (x, y, r) => shade(deep(clamp01((y - H) / (BACK - H) + (r - 0.5) * 0.16)), (r - 0.5) * 0.05), { w: 3.6, len: 58, gloss: 0.9 });
  for (let i = 0; i < 210; i++) { const k = e.rnd() ** 0.8, y = lerp(H + 2, BACK + 8, k), x = SX + 14 * k + (e.rnd() + e.rnd() + e.rnd() - 1.5) * (30 + 120 * k), l = 6 + 24 * k * e.rnd(); e.line(x - l / 2, y, x + l / 2, y, mix(mix(0xfff0c4, 0xe9bd7c, e.rnd()), 0x7fa89c, 0.35 * k * e.rnd()), { w: 2 + k * 1.5, gloss: 0.8, shadow: 0 }); }
  // the top of a crate that used to have rope in it
  const plank = 118, tone = (i: number): Rgb => [0x9c8b72, 0x8f7f6a, 0xa8967b, 0x8a7b66][((i % 4) + 4) % 4]!;
  e.fabric([X0, BACK, X1, BACK, X1, Y1, X0, Y1], { color: 0x5b4c40, weave: Weave.Felt, puff: 0, shadow: 0.9 });
  const b1 = away(BACK), b0 = away(Y1);
  for (let i = -9; i < 12; i++) {
    const a = i * plank - 40, p = quad(a + 3, b0, a + plank - 3, b1);
    e.fabric(p, { color: tone(i), weave: Weave.Felt, puff: 5, lift: 0.5, shadow: 0.5, pitch: 2.4 });
    for (let k = 0; k < 20; k++) { const u = a + 8 + e.rnd() * (plank - 16), v = lerp(b0, b1, e.rnd() ** 0.7), l = 90 + e.rnd() * 260; ink(e, along(u, v, u + (e.rnd() - 0.5) * 9, Math.min(b1, v + l)), shade(tone(i), e.rnd() < 0.7 ? -0.07 - e.rnd() * 0.05 : 0.06), { w: 2.2, even: 0.3, shadow: 0, gloss: 0.15, len: 34 }); }
    for (const s of [14, plank - 14]) { const [x, y] = lay(a + s, b1 - 70); e.satin(S.ellipse(x, y, 3.4, 1.8, 0, 10), 0x57504e, 0, { w: 1.6, shadow: 0.2, gloss: 0.9 }); }
  }
  e.satinPath([X0, BACK, X1, BACK], 7, (x, _y, r) => shade(mix(0xb9a684, 0xffe2a4, 0.8 * Math.exp(-(((x - SX) / 210) ** 2))), (r - 0.5) * 0.1), { w: 3, slant: 0.1, shadow: 0.6 });
  // The sun again, along the grain of it: a great deal at the far edge, and less and less on the way over here.
  for (let i = 0; i < 210; i++) {
    const v = b1 * (1 - 0.92 * e.rnd() ** 1.7), u = SX + 20 + (e.rnd() + e.rnd() - 1) * (900 + 0.9 * (b1 - v)), l = 60 + 210 * e.rnd(), [x] = lay(u, v), k = Math.exp(-(((x - SX) / 330) ** 2)) * (0.35 + 0.65 * (v / b1));
    if (k > 0.12) ink(e, along(u, v - l, u + (e.rnd() - 0.5) * 5, v), mix(0xa8967b, 0xffe0a6, clamp01(k * 1.1 + (e.rnd() - 0.5) * 0.25)), { w: 1.7 + 1.1 * (1 - v / b1) + 0.6 * k, even: 0.15, shadow: 0, gloss: 1, len: 40 });
  }
  // a chart, folded so many times that it will only lie one way
  const sheet = (a0: number, b2: number, a1: number, b3: number, c: Rgb): void => void e.fabric([...lay(a0, b2), ...lay(a1, b2 - 6), ...lay(a1 + 4, b3), ...lay(a0 + 3, b3 + 5)], { color: c, weave: Weave.Felt, puff: 4, lift: 0.5, shadow: 1, pitch: 1.6 });
  sheet(-222, -204, 258, 250, 0xcdbd97);
  sheet(-228, -198, 252, 256, 0xe6d9ba);
  const land = S.blob([...lay(-224, 252), ...lay(-60, 252), ...lay(-84, 190), ...lay(-150, 150), ...lay(-140, 80), ...lay(-196, 30), ...lay(-226, 60)], 4);
  e.fabric(land, { color: 0xd3b87f, weave: Weave.Felt, puff: 3, lift: 0.4, shadow: 0.2 });
  for (const k of [0, 1, 2]) ink(e, S.curve([...lay(-52 + k * 22, 250), ...lay(-74 + k * 24, 186 - k * 6), ...lay(-138 + k * 26, 144 - k * 10), ...lay(-128 + k * 26, 74 - k * 14), ...lay(-184 + k * 24, 18 - k * 20), ...lay(-212 + k * 26, -60 - k * 24)]), [0x6f979a, 0x8fb0aa, 0xadc0b2][k]!, { w: 2.8, even: 0.6, shadow: 0 });
  for (const b of [30, -80]) ink(e, along(-226, b, 252, b - 4), 0xbca97c, { w: 2.6, even: 0.9, shadow: 0 });
  for (const a of [-70, 88]) ink(e, along(a, -198, a + 3, 254), 0xbca97c, { w: 2.6, even: 0.9, shadow: 0 });
  put(e, { x: 176, y: 174, rot: -0.1, s: 0.98 }, shell);
  put(e, { x: 226, y: 14, s: 0.84 }, flask);
  tin(e, 'harbour', 1, [-196, 8, -0.09]);
};

// ------------------------------------------------------------------------------------------------ the theatre, the half

/** Where the bulbs are, how big, and whether anybody has been round to change them. */
export const BULBS = [[-262, -168, 34, 1], [-258, -268, 33, 0.94], [277, -178, 34, 1], [273, -276, 33, 0]] as const;
const theatre = (e: Emb): void => {
  const BACK = -92, deepest: Rgb = 0x2b1d36;
  // the mirror: a room with nobody in it, and a rail of other people's clothes
  level(e, X0, X1, Y0, BACK, (x, y, r) => shade(mix(deepest, 0x4b2f4c, clamp01(0.2 + 0.7 * Math.exp(-(((x - 10) / 230) ** 2)) * smoothstep(-440, -100, y) + (r - 0.5) * 0.1)), (r - 0.5) * 0.03), { w: 4.4, len: 90, gloss: 0.7 });
  const rail = -266, brass: Rgb = 0x6e5a5c;
  ink(e, S.pts(-226, rail, 240, rail - 3), 0x6a5a66, { w: 3.6, even: 0.8, shadow: 0 });
  // KINGS (3), GHOSTS (VARIOUS), POLICEMEN (SMALL). Hung by the shoulders, and seen in a mirror, across a dark room.
  const hang = (x: number, p: S.Shape, c: Rgb, folds: number, o: { sleeves?: Rgb; over?: () => void } = {}): void => {
    const y = rail + 5;
    ink(e, S.curve(S.pts(x - 4, y - 7, x + 1, y - 12, x + 4, y - 7, x, y + 2)), brass, { w: 2, even: 0.8, shadow: 0 });
    if (o.sleeves !== undefined) for (const s of [-1, 1]) {
      const q = S.curve(S.pts(x + s * 13, y + 12, x + s * 24, y + 40, x + s * 23, y + 74));
      felt(e, band(q, (t) => 15 + 3 * t, 8), shade(o.sleeves, -0.03), { puff: 6, shadow: 0.3 });
      e.satinPath(q, (t) => 14 + 3 * t, (_x, _y, r) => shade(o.sleeves!, s * 0.02 + (r - 0.5) * 0.05), { w: 3.2, slant: 0.1, shadow: 0.05, gloss: 0.4 });
    }
    const b = p.map((v, i) => v + (i & 1 ? y : x));
    felt(e, b, c, { puff: 11, shadow: 0.4 });
    e.satin(b, (px, py, r) => shade(c, 0.06 * Math.sin(((px - x) / folds) * (1 - 0.0022 * (py - y))) - 0.05 * smoothstep(60, 150, py - y) + (r - 0.5) * 0.05), 1.571, { w: 3.4, len: 60, gloss: 0.5, shadow: 0.04 });
    o.over?.();
  };
  const coat = (w: number, l: number): S.Shape => S.blob(S.pts(-5, 0, 5, 0, w * 0.62, 9, w * 0.6, l * 0.42, w * 0.82, l, 0, l + 5, -w * 0.82, l, -w * 0.6, l * 0.42, -w * 0.62, 9), 4);
  // a king, or most of one
  hang(-186, coat(24, 138), 0x54304a, 3.4, { sleeves: 0x54304a, over: () => {
    e.satinPath(S.curve(S.pts(-202, rail + 14, -194, rail + 24, -186, rail + 27, -178, rail + 24, -170, rail + 14)), 13, (_x, _y, r) => shade(r > 0.9 ? 0x4a3a48 : 0xa8999a, (r - 0.5) * 0.1), { w: 3, slant: 0.3, shadow: 0.3 });
    for (const s of [-1, 1]) e.satinPath(S.pts(-186 + s * 3.4, rail + 30, -186 + s * 5, rail + 142), 6, (_x, _y, r) => shade(r > 0.88 ? 0x4a3a48 : 0x9c8d90, (r - 0.5) * 0.1), { w: 2.8, slant: 0.2, shadow: 0.1 });
  } });
  // a ghost. It is a sheet, and it is somebody's good one
  hang(-124, S.blob(S.pts(-13, 6, 0, 0, 13, 6, 17, 40, 22, 92, 25, 122, 12, 116, 3, 126, -8, 117, -17, 125, -25, 118, -21, 88, -17, 40), 4), 0x8d86a0, 5, { over: () => {
    for (const s of [-1, 1]) e.satin(S.ellipse(-124 + s * 6.4, rail + 31, 3.8, 5.8, s * 0.1, 14), 0x2a2034, 0, { w: 2, shadow: 0 });
    e.satin(S.ellipse(-124, rail + 46, 4, 5, 0, 12), 0x2a2034, 0, { w: 2, shadow: 0 });
  } });
  // and a crinoline, which takes up the room of three
  hang(-52, S.blob(S.pts(-7, 2, 7, 2, 11, 18, 7, 40, 20, 62, 35, 104, 39, 134, 14, 141, -14, 141, -39, 134, -35, 104, -20, 62, -7, 40, -11, 18), 4), 0x4a4470, 4.6, { over: () => {
    for (const [y, w] of [[88, 28], [116, 37]] as const) for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5, x = -52 + u * 2 * w; ink(e, S.curve(S.pts(x - w / 9, rail + y + 5 * (1 - 4 * u * u), x, rail + y + 6 + 5 * (1 - 4 * u * u), x + w / 9, rail + y + 5 * (1 - 4 * u * u))), 0x8f86a8, { w: 2.6, even: 0.9, shadow: 0.1 }); }
    e.satinPath(S.pts(-60, rail + 44, -44, rail + 44), 5, 0x8f86a8, { w: 2.4, slant: 0, shadow: 0.2 });
  } });
  // a policeman, small, and his helmet, which has been put where he would want it
  hang(210, coat(21, 116), 0x2c3a50, 40, { sleeves: 0x2c3a50, over: () => {
    for (let i = 0; i < 5; i++) e.knot(210, rail + 24 + i * 17, 2.5, 0x9a865c, { shadow: 0.1 });
    e.satinPath(S.pts(193, rail + 74, 227, rail + 74), 6, 0x1d2536, { w: 2.6, slant: 0, shadow: 0.2 });
  } });
  // the frame of it, painted cream by somebody in a hurry in about 1950
  for (const [a, b] of [[-292, -232], [247, 307]] as const) {
    tube(e, S.rect(a, Y0, b - a, BACK - Y0 + 4), rounded(0xbfa88e, 0.9), { w: 3.6, len: 70, shadow: 0.6, gloss: 0.5 });
    for (const x of [a + 5, b - 5]) ink(e, S.pts(x, Y0, x, BACK), 0x8f6f3e, { w: 3, even: 0.9, shadow: 0 });
  }
  level(e, X0, -292, Y0, BACK, (_x, _y, r) => shade(0x33233a, (r - 0.5) * 0.05), { w: 5, len: 90 });
  level(e, 307, X1, Y0, BACK, (_x, _y, r) => shade(0x33233a, (r - 0.5) * 0.05), { w: 5, len: 120 });
  tube(e, S.rect(X0, BACK - 16, WIDE, 20), rounded(0xa78f78, 0.9), { axis: 0, w: 3.4, len: 90, shadow: 0.7, gloss: 0.5 });
  for (const [x, y, r, on] of BULBS) {
    e.satin(S.ellipse(x, y, r * 0.72, r * 0.72, 0, 22), 0x7a5a34, 0, { w: 2.4, shadow: 0.8, gloss: 1 });
    const g = S.ellipse(x, y, r, r, 0, 34);
    e.fabric(g, { color: on ? 0xf6c878 : 0x86788a, weave: Weave.Silk, puff: r, lift: 0.9, shadow: 0.8, gloss: 1 });
    e.satin(g, (px, py, q) => { const d = Math.hypot(px - x, py - y) / r; return on ? shade(mix(0xffe6ae, 0xd9963f, clamp01(d ** 1.8 + (q - 0.5) * 0.12)), 0) : shade(mix(0x9a8c9c, 0x55495e, clamp01(d + (q - 0.5) * 0.12)), 0); }, 0.6, { w: 2.6, len: 34, gloss: 1, shadow: 0.05 });
    if (!on) {
      for (const [q, h] of [[-1, 0], [1, 5]] as const) ink(e, S.pts(x + q * 6, y + 18, x + q * 7, y + 2 + h), 0x463a4a, { w: 2, even: 0.9, shadow: 0 });
      ink(e, S.curve(S.pts(x - 7, y + 2, x - 3, y - 7, x + 3, y - 8, x + 5, y - 3)), 0x463a4a, { w: 1.6, even: 0.4, shadow: 0 });
      e.satin(S.ellipse(x - 12, y - 13, 7, 4, -0.7, 12), 0xc9b9b4, 0.4, { w: 2, shadow: 0 });
    }
  }
  // the table: varnish, with the lights lying in it
  for (let i = 0; i < 14; i++) { const y0 = lerp(BACK + 2, Y1, (i / 14) ** 1.5), y1 = lerp(BACK + 2, Y1, ((i + 1) / 14) ** 1.5); e.fabric([X0, y0, X1, y0, X1, y1 + 1, X0, y1 + 1], { color: mix(0x543229, 0x6c4431, clamp01(1 - Math.abs(i - 5) / 7)), weave: Weave.Silk, puff: 0, shadow: 0, pitch: 5 + i * 0.7, gloss: 0.9 }); }
  for (let i = 0; i < 150; i++) { const k = e.rnd() ** 1.6, y = lerp(BACK + 6, 520, k), x = X0 + e.rnd() * WIDE, l = 60 + e.rnd() * 170; ink(e, S.curve(S.pts(x, y, x + l / 2, y + (e.rnd() - 0.5) * 7, x + l, y + (e.rnd() - 0.5) * 5)), shade(0x5a3629, e.rnd() < 0.6 ? -0.05 : 0.07), { w: 2.4 + k * 2, even: 0.1, shadow: 0, gloss: 0.4, len: 40 }); }
  for (const [bx, , , on] of BULBS) if (on === 1) for (let i = 0; i < 46; i++) { const k = i / 46, y = lerp(BACK + 6, 150, k), hw = (30 - 12 * k) * (0.5 + 0.7 * e.rnd()), x = bx + (e.rnd() - 0.5) * 14; e.line(x - hw, y, x + hw, y, mix(0xffd28a, 0x9a5a38, clamp01(k * 1.15 + (e.rnd() - 0.5) * 0.3)), { w: 3.2, gloss: 1, shadow: 0, twist: 0.2 }); }
  // A towel, for wiping your face on. It has been a great many people.
  const huck = [...lay(-238, -206), ...along(-238, -206, 262, -214), ...lay(262, -214), ...along(262, -214, 246, 214), ...along(246, 214, -226, 208), ...along(-226, 208, -238, -206)];
  e.fabric(huck, { color: 0xd9c9b4, weave: Weave.Linen, puff: 7, lift: 0.6, shadow: 1, pitch: 2.6 });
  for (const b of [-176, -160, 172, 186]) ink(e, along(-232, b, 254, b - 3), 0x7f8fa6, { w: b === -160 || b === 172 ? 6 : 3, even: 0.95, shadow: 0, gloss: 0.2 });
  for (let i = 0; i <= 38; i++) { const [x, y] = lay(lerp(-237, 261, i / 38), -208), [x1, y1] = lay(lerp(-237, 261, i / 38) + (e.rnd() - 0.5) * 9, -232 - e.rnd() * 9); e.line(x, y, x1, y1, shade(0xe6d8c2, (e.rnd() - 0.5) * 0.08), { w: 3, shadow: 0.35, gloss: 0.2 }); }
  for (const [a, b, l, r, c] of [[-150, -128, 46, 0.3, 0xc98a76], [-118, -138, 34, 0.42, 0xb5705f], [206, 96, 40, -0.5, 0x8a93b4], [214, -8, 50, 0.24, 0xd3a184], [96, -170, 40, -0.2, 0xc27f7c]] as const) for (let k = 0; k < 9; k++) { const u = a + (e.rnd() - 0.5) * l, v = b + (k - 4) * 4.4; ink(e, along(u - l * 0.6, v - l * r * 0.5, u + l * 0.6, v + l * r * 0.5), shade(c, (e.rnd() - 0.5) * 0.12), { w: 3, even: 0.1, shadow: 0, gloss: 0.1 }); }
  // five and nine. You put the one on and then you put the other on, and there you are, a person in good health
  for (const [x, y, rot, l, c, n] of [[204, 120, 0.2, 94, 0xeac39c, '5'], [198, 158, 0.02, 98, 0xa65f45, '9']] as const) put(e, { x, y, rot }, () => {
    const w = 14;
    tube(e, [0, -w, l, -w, ...S.arc(l, 0, 5, w, -Math.PI / 2, Math.PI / 2, 8), 0, w, ...S.arc(0, 0, 5, w, Math.PI / 2, Math.PI * 1.5, 8)], rounded(0xe6d6b4, 1.1), { axis: 0, w: 2.6, len: 34, shadow: 1, gloss: 0.4 });
    tube(e, S.rect(l - 22, -w - 0.6, 9, w * 2 + 1.2), metal('brass'), { axis: 0, w: 2, shadow: 0.3 });
    tube(e, S.rect(9, -w - 0.6, 5, w * 2 + 1.2), metal('brass'), { axis: 0, w: 2, shadow: 0.3 });
    const nib = [-4, -w + 1.6, ...S.curve(S.pts(-4, -w + 1.6, -20, -w + 3, -26, -3, -22, w - 4, -4, w - 1.6))];
    felt(e, nib, c, { puff: 9, shadow: 0.6 });
    e.satin(nib, (_x, py, r) => shade(c, 0.08 - (py + w) * 0.009 + (r - 0.5) * 0.06), 0.1, { w: 2.2, len: 20, gloss: 1, shadow: 0.1 });
    hand(e, n, l * 0.44, 8, 18, 0x5a3b34, { w: 3.2, align: 'center' });
  });
  tin(e, 'theatre', 2, [-196, 8, -0.09]);
};

// ------------------------------------------------------------------------------------------------ the kitchen, ten past two

/** On a cork mat, off the stove, and still thinking about it. (0,0) is under the middle of it, and its lip is at `SPOUT`. */
const kettle = (e: Emb): void => {
  const enamel: Rgb = 0x46637c, rim: Rgb = 0xe6d8bc;
  const tone = (u: number, r: number): Rgb => shade(mix(mix(enamel, 0xb9cbd0, 0.75 * Math.exp(-(((u - 0.34) / 0.13) ** 2))), 0x1d2a3c, 0.7 * smoothstep(0.52, 0.98, u) + 0.35 * smoothstep(0.16, 0, u)), (r - 0.5) * 0.05);
  const half = (y: number): number => 80 * Math.sqrt(Math.max(0.05, 1 - ((y + 44) / 88) ** 2)) * (y > -44 ? 1 + 0.16 * smoothstep(-44, 0, y) : 1);
  // the handle: a wire over the top, with a grip on it that has been boiled dry on at least once
  const arch = S.curve(S.pts(-56, -104, -66, -150, -44, -194, 0, -210, 44, -194, 66, -150, 56, -104), 9);
  e.satinPath(arch, 8, (x, y, r) => shade(mix(0x8b8f94, 0x3f4450, clamp01(0.5 + x / 130 + (y + 160) / 300)), (r - 0.5) * 0.08), { w: 2.6, slant: 0.1, gloss: 1, shadow: 0.7 });
  const grip = S.curve(S.pts(-34, -201, -16, -209, 0, -211, 16, -209, 34, -201), 8);
  felt(e, band(grip, 19, 5), 0x5b3a2a, { puff: 8, shadow: 0.9 });
  e.satinPath(grip, 18, (_x, y, r) => shade(mix(0xa9744a, 0x55352a, clamp01((y + 220) / 26)), (r - 0.5) * 0.07), { w: 2.8, slant: 0.05, gloss: 0.7, shadow: 0.1 });
  // the spout, which points at you wherever you sit
  const sp = S.curve(S.pts(48, -40, 78, -52, 88, -88, 112, -122), 9);
  felt(e, band(sp, (t) => 40 - 25 * t ** 0.7, 5), 0x2c3f52, { puff: 9, shadow: 0.9 });
  e.satinPath(sp, (t) => 38 - 24 * t ** 0.7, (x, y, r) => shade(mix(0x86a0ad, 0x2a3c50, clamp01(0.12 + (x * 0.7 + y * 0.8 + 32) / 62)), (r - 0.5) * 0.05), { w: 2.8, slant: 0.02, gloss: 1, shadow: 0.08 });
  e.satinPath(S.pts(104, -127, 119, -117), 5, rim, { w: 2.2, slant: 0, gloss: 1, shadow: 0.4 });
  const body: S.Shape = [];
  for (let i = 0; i <= 10; i++) { const y = lerp(-114, -6, i / 10); body.push(half(y), y); }
  body.push(...S.arc(0, -6, half(-6), 12, 0, Math.PI, 16));
  for (let i = 10; i >= 0; i--) { const y = lerp(-114, -6, i / 10); body.push(-half(y), y); }
  body.push(...S.arc(0, -114, half(-114), 9, Math.PI, TAU, 12));
  felt(e, body, enamel, { puff: 34, shadow: 1, weave: Weave.Silk });
  e.satin(body, (x, y, r) => tone(clamp01(0.5 + x / (2 * half(y))), r), 1.571, { w: 3.2, len: 62, gloss: 1, shadow: 0.08 });
  for (let i = 0; i < 46; i++) { const y = -112 + e.rnd() * 104, x = (e.rnd() * 2 - 1) * half(y) * 0.92; e.knot(x, y, 0.9 + e.rnd() * 0.8, shade(0xcfd6d4, (e.rnd() - 0.7) * 0.2), { shadow: 0, gloss: 0.4 }); }
  // The knob came off, and there was a button that did, off a small coat that nobody was wearing any more. (She has one just like it.)
  const cap = [...S.arc(0, -112, 46, 27, Math.PI, TAU, 18), ...S.arc(0, -112, 46, 9, 0, Math.PI, 14)];
  felt(e, cap, enamel, { puff: 14, shadow: 0.8, weave: Weave.Silk });
  e.satin(cap, (x, _y, r) => tone(clamp01(0.5 + x / 92), r), 1.571, { w: 3, len: 40, gloss: 1, shadow: 0.08 });
  e.satinPath(S.arc(0, -112, 46, 9, 0, Math.PI, 22), 4.6, (x, _y, r) => shade(rim, -0.0016 * x + (r - 0.5) * 0.06), { w: 2.4, slant: 0.05, gloss: 1, shadow: 0.5 });
  e.button(0, -144, 10, 0x3d6ea3, 4, 0.3, 0xf3e6cf, { shadow: 0.9 });
};
/** Where the steam comes out of it. */
export const SPOUT = [-120, -122] as const;
/** The other cup, from when there was somebody else to give one to: upside down on its saucer, to keep the dust out. */
const putAway = (e: Emb): void => {
  const dish = (y: number, c: Rgb): void => void e.satin(S.ellipse(0, y, 100, 36, 0, 40), (x, py, r) => shade(c, -0.05 * smoothstep(0.2, 1, x / 100) - 0.05 * ((py - y) / 36) + (r - 0.5) * 0.03), 0, { w: 2.8, len: 36, gloss: 0.9, shadow: 0.1 });
  e.fabric(S.ellipse(0, 6, 101, 37, 0, 40), { color: 0x8d7a80, weave: Weave.Silk, puff: 4, shadow: 1 });
  dish(0, 0xe6d6c6);
  const d = [...S.curve(S.pts(-72, 0, -68, -26, -52, -50, -30, -62)), ...S.curve(S.pts(30, -62, 52, -50, 68, -26, 72, 0)), ...S.arc(0, 0, 72, 24, 0, Math.PI, 18)];
  e.satinPath(S.curve(S.pts(58, -48, 86, -44, 96, -22, 78, -6, 64, -8)), 7, 0xd9c7ba, { w: 2.4, slant: 0.1, shadow: 0.6 });
  felt(e, d, 0xf2e4d2, { puff: 22, shadow: 1 });
  e.satin(d, (x, y, r) => shade(mix(mix(0xf6e8d4, 0xfff4e0, Math.exp(-(((x + 34) / 22) ** 2))), 0xa38f98, 0.85 * smoothstep(-6, 72, x) + 0.3 * smoothstep(-50, -72, x)), (r - 0.5) * 0.035 + 0.02 * (y / 60)), 1.571, { w: 2.8, len: 30, gloss: 0.9, shadow: 0.1 });
  ink(e, S.arc(0, -61, 30, 9, 0, Math.PI, 16), 0xb98448, { w: 3, even: 0.8, shadow: 0 });
  e.satin(S.ellipse(0, -62, 29, 8, 0, 20), 0xd8c8bc, 0, { w: 2.4, shadow: 0.1 });
  ink(e, S.arc(0, 0, 72, 24, 0.05, Math.PI - 0.05, 24), 0xc7965a, { w: 3.4, even: 0.8, shadow: 0 });
  rose(e, -16, -16, 20, 0.86);
  for (const [x, y, a] of [[4, -8, 0.3], [-34, -4, 2.6], [2, -26, -0.6]] as const) e.satin(S.leaf(x, y, 17, 7, a, 0.45), 0x71895e, a + 0.6, { w: 1.8, shadow: 0.2 });
};
/** Where the lamp hangs, in the kitchen: the bottom of the shade. */
export const SHADE = [-52, -236] as const;
const kitchen = (e: Emb): void => {
  const BACK = -96, [LX, LY] = SHADE;
  // the far side of the kitchen, which is mostly not there
  level(e, X0, X1, Y0, BACK, (x, y, r) => shade(mix(0x2b2130, 0x5c4238, clamp01(0.95 * Math.exp(-(((x - LX) / 230) ** 2) - ((y + 130) / 150) ** 2) + (r - 0.5) * 0.06)), (r - 0.5) * 0.025), { w: 5, len: 240, gloss: 0.3 });
  // a chair, on the other side of the table, pushed in
  const wood = (a: number, b: number, c: number, d: number, w: number, k = 0): void => { const p = S.pts(a, b, c, d); felt(e, band(p, w, 30), 0x4b3230, { puff: w * 0.5, shadow: 0.5 }); e.satinPath(p, w, (x, _y, r) => shade(mix(0x44302f, 0x85583f, clamp01((60 - x) / 200 + 0.3)), k + (r - 0.5) * 0.06), { w: 3.6, slant: 0.05, shadow: 0.05, gloss: 0.6 }); };
  for (const x of [84, 124, 164]) wood(x, -92, x + 1, -246, 13, -0.04);
  wood(40, -92, 34, -310, 22);
  wood(208, -92, 215, -310, 22, -0.02);
  wood(26, -250, 223, -252, 27, 0.02);
  // oilcloth
  gingham(e, BACK, 58, 0xe3d8be, 0xa3aeb6, 0x64789a, { weave: Weave.Silk, gloss: 0.9, pitch: 3 });
  e.satinPath([X0, BACK, X1, BACK], 6, (_x, _y, r) => shade(0xd9cdb2, (r - 0.5) * 0.06), { w: 3, slant: 0.1, shadow: 0.8, gloss: 0.9 });
  // Where the cup goes when nobody is looking, which has always been here; and the once or twice it went over there.
  for (const [a, b, r, k] of [[-178, -92, 100, 1], [-170, -84, 101, 0.8], [-186, -100, 99, 0.6], [-176, -104, 100, 0.45], [-160, -92, 101, 0.35], [330, 330, 100, 0.4]] as const) {
    const from = e.rnd() * 6;
    ink(e, flat(a, b, r, from, from + 4.2 + k * 1.7), (_x, _y, q) => mix(0xc9b48c, 0x8d5c34, clamp01(k * (0.45 + q * 0.7))), { w: 3.4 + k * 2.4, even: 0.35, shadow: 0, gloss: 0.4 });
  }
  put(e, { x: 222, y: -14, s: 0.66 }, putAway);
  put(e, { x: -222, y: -14, s: 0.9 }, kettle);
  // a stamp, and nothing else, on the front of an envelope
  const at = (u: number, v: number): [number, number] => lay(172 + u * 104 + v * 20, -152 - u * 24 + v * 92), env = [...at(0, 0), ...at(1, 0), ...at(1, 1), ...at(0, 1)], st = [...at(0.76, 0.6), ...at(0.95, 0.6), ...at(0.95, 0.9), ...at(0.76, 0.9)];
  e.fabric(env, { color: 0xe9e0ca, weave: Weave.Felt, puff: 4, lift: 0.6, shadow: 1, pitch: 1.4 });
  ink(e, env, 0xbfae90, { closed: true, w: 2, even: 0.6, shadow: 0 });
  e.satin(st, (_x, _y, r) => shade(0x6f8f86, (r - 0.5) * 0.08), 0.1, { w: 2, shadow: 0.4 });
  e.stem(st, 0xf3ead6, { w: 1.8, closed: true, shadow: 0.1 });
  e.satin(S.ellipse(...at(0.855, 0.75), 5, 3.6, 0, 12), 0xe6d9ba, 0, { w: 1.6, shadow: 0 });
  put(e, { x: 232, y: 180, rot: -0.5, s: 0.95 }, () => pencil(e, 46, 0xc98f3a));
  tin(e, 'kitchen', 3, null);
};

export const TABLES: Record<TeaPlace, (e: Emb, seed: number) => void> = { garden, harbour, theatre, kitchen };

// ------------------------------------------------------------------------------------------------ very near, and out of focus

/** What is right under your nose, on its own (0,0): the bottom left-hand corner of the picture. Sewn coarsely, since it is going to be looked past. */
export const NEAR: Record<TeaPlace, (e: Emb) => void> = {
  garden: (e) => {
    for (const [x, h, l, w] of [[-30, 150, 46, 15], [4, 118, 62, 14], [30, 176, 20, 16], [64, 96, 58, 13], [96, 128, 40, 13], [128, 74, 48, 12]] as const) blade(e, x, 20, h, l, w, 0x39453a, 0x76804e);
    put(e, { x: 40, y: 10 }, () => shut(e, 0, 0, 150, 34, 2.1));
  },
  harbour: (e) => {
    // the towel, folded. It will be wanted
    for (const [y, k] of [[0, 1], [-34, 0.94], [-66, 0.86]] as const) {
      const p = S.blob(S.pts(-60, y - 34, 90 * k, y - 38, 176 * k, y - 30, 190 * k, y - 8, 172 * k, y + 8, 60, y + 10, -60, y + 10), 5);
      felt(e, p, 0xefe3cb, { puff: 20, shadow: 1 });
      e.satin(p, (x, py, r) => { const u = ((x + 60) % 62) / 62, c = u < 0.16 ? 0x5d7f86 : u > 0.24 && u < 0.31 ? C.navy : 0xefe3cb; return shade(c, -0.004 * (py - y + 14) + (r - 0.5) * 0.06); }, 1.5, { w: 5, len: 26, gloss: 0.1, shadow: 0.1 });
    }
  },
  theatre: (e) => {
    // on at the stage door
    const m = metal('brass');
    tube(e, [8, 10, 8, -84, ...S.arc(48, -84, 40, 11, Math.PI, 0, 12), 88, 10], m, { w: 4, len: 40, shadow: 1 });
    tube(e, [17, -84, 17, -128, ...S.arc(48, -128, 31, 9, Math.PI, 0, 12), 79, -84, ...S.arc(48, -84, 31, 9, 0, Math.PI, 12)], (t) => shade(m(t), 0.05), { w: 4, len: 30, shadow: 0.8 });
    const b = [22, -128, 22, -168, ...S.curve(S.pts(22, -168, 34, -196, 54, -206, 72, -192, 74, -170)), 74, -128, ...S.arc(48, -128, 26, 8, 0, Math.PI, 12)];
    felt(e, b, 0x9c4f66, { puff: 16, shadow: 0.6 });
    e.satin(b, (x, _y, r) => shade(mix(0xbb6c80, 0x6e3049, clamp01((x - 22) / 52)), (r - 0.5) * 0.05), 1.571, { w: 4, len: 40, gloss: 1, shadow: 0.1 });
    e.satin(S.blob(S.pts(28, -166, 40, -190, 56, -200, 68, -188, 66, -172, 48, -164), 4), (_x, _y, r) => shade(0xc98090, (r - 0.5) * 0.06), 0.5, { w: 3.6, gloss: 1, shadow: 0.1 });
  },
  kitchen: (e) => {
    // her other glasses
    for (const x of [-10, 118]) {
      e.fabric(S.ellipse(x, -34, 56, 27, 0, 30), { color: 0x8d8a86, weave: Weave.Silk, puff: 8, shadow: 0.3, gloss: 1 });
      e.satinPath(S.ellipse(x, -34, 57, 28, 0, 40), 11, (_x, y, r) => shade(0x6d4534, -y * 0.002 - 0.08 + (r - 0.5) * 0.06), { w: 4, closed: true, slant: 0.1, shadow: 0.9, gloss: 0.9 });
    }
    e.satinPath(S.curve(S.pts(40, -48, 54, -58, 68, -48)), 9, 0x7a4e3a, { w: 4, shadow: 0.6 });
    e.satinPath(S.curve(S.pts(174, -40, 214, -62, 246, -104, 252, -120)), 9, 0x6d4534, { w: 4, shadow: 0.8 });
  },
};
