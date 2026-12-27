// Wool icons. Everything here has been worn, washed and mended. Muted wools on a dark moss disc; the only true red is a single strand of thread.
import type { Icon } from '../../view/mapview.ts';
import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { pointInPolygon } from '../../core/math.ts';
import { shade, type Rgb } from '../../core/color.ts';

const IVORY: Rgb = 0xf8f0dc, OAT: Rgb = 0xdcc69a, OCHRE: Rgb = 0xdba64b, SKY: Rgb = 0x8db4c9, ROSE: Rgb = 0xcf8a86, CARAMEL: Rgb = 0xc68f55, PLUM: Rgb = 0xa98cb4, INK: Rgb = 0x2b231d, RED: Rgb = 0xd2332e;

/** A pen that draws around (x, y) at size s: shapes in, stitches scaled to match. */
const pen = (x: number, y: number, s: number) => ({
  X: (p: S.Shape): S.Shape => S.xf(p, { x, y, s }),
  w: (n: number): number => Math.max(0.85, n * s),
  px: (n: number): number => x + n * s,
  py: (n: number): number => y + n * s,
});

/** A stuffed tube along a path, as wide as you say at each point. */
const tube = (path: S.Shape, width: (t: number) => number): S.Shape => {
  const c = S.resample(path, 2.4), n = c.length, a: S.Shape = [], b: S.Shape = [];
  c.forEach((p, i) => {
    const h = width(i / (n - 1)) / 2;
    a.push(p.x - p.ty * h, p.y + p.tx * h);
    b.unshift(p.x + p.ty * h, p.y - p.tx * h);
  });
  return [...a, ...b];
};

/** The part of a straight line that lies inside a shape. */
const across = (sh: S.Shape, x0: number, y0: number, x1: number, y1: number): S.Shape => {
  const N = 60, at = (i: number): [number, number] => [x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * i) / N];
  let a = -1, z = -1;
  for (let i = 0; i <= N; i++) if (pointInPolygon(...at(i), sh)) {
    if (a < 0) a = i;
    z = i;
  }
  return a < 0 || z - a < 4 ? [] : [...at(a), ...at(z)];
};

/** Ribbing: short stitches across a band. */
const ribs = (e: Emb, sh: S.Shape, n: number, c: Rgb, w: number, vertical = true): void => {
  const b = S.bounds(sh);
  for (let i = 1; i < n; i++) {
    const u = i / n, l = vertical ? across(sh, b.x0 + (b.x1 - b.x0) * u, b.y0 - 1, b.x0 + (b.x1 - b.x0) * u, b.y1 + 1) : across(sh, b.x0 - 1, b.y0 + (b.y1 - b.y0) * u, b.x1 + 1, b.y0 + (b.y1 - b.y0) * u);
    if (l.length) e.line(l[0]!, l[1]!, l[2]!, l[3]!, c, { w, shadow: 0.3 });
  }
};

export const WOOL_ICONS: Record<string, Icon> = {
  // A heart, quilted.
  lining: (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s), h = X(S.heart(0, 0, 21));
    e.fabric(h, { color: OAT, weave: Weave.Silk, puff: 13 * s, lift: 1.1, shadow: 0.9, gloss: 0.5 });
    const b = S.offset(h, -2.5 * s);
    for (const k of [-24, -12, 0, 12, 24]) for (const d of [-1, 1]) {
      const l = across(b, x + (k - 24 * d) * s, y - 24 * s, x + (k + 24 * d) * s, y + 24 * s);
      if (l.length) e.run(l, shade(OAT, -0.3), { w: w(1.7), len: w(3), gap: w(1.4), shadow: 0.2 });
    }
    for (const [a, c] of [[0, -8], [-12, -8], [12, -8], [-6, 4], [6, 4], [0, 12]] as const) if (pointInPolygon(px(a), py(c), b)) e.knot(px(a), py(c), 1.7 * s, IVORY);
    e.stem(S.offset(h, -0.6 * s), IVORY, { w: w(2.6), closed: true });
  },

  // A jumper with its sleeves on its hips, and what has been done about the elbows.
  'darned-elbow': (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s), knit = { color: PLUM, weave: Weave.Knit, lift: 1, shadow: 0.85, pitch: 2.4 * s }, rib = { color: IVORY, weave: Weave.Knit, lift: 1, shadow: 0.6, pitch: 2 * s };
    for (const d of [-1, 1]) {
      e.fabric(X(tube(S.curve(S.pts(d * 6, -13, d * 13.5, -8.5, d * 18.6, 0, d * 14.6, 7, d * 8, 11)), (t) => 9.4 - t * 1.6)), { ...knit, puff: 4.6 * s });
      e.fabric(X(S.xf(S.rect(-3.4, -4.4, 6.8, 8.8, 2), { x: d * 10.6, y: 9.8, rot: d * 0.95 })), { ...rib, puff: 3 * s });
    }
    e.fabric(X(S.blob(S.pts(-10, -16.5, 0, -14.5, 10, -16.5, 10, -2, 10.5, 16, 0, 17, -10.5, 16, -10, -2))), { ...knit, puff: 8 * s });
    e.fabric(X(S.rect(-10.5, 13.5, 21, 6.4, 2)), { ...rib, puff: 3 * s });
    e.fabric(X(S.ellipse(0, -16.4, 7, 3.6)), { ...rib, puff: 2.6 * s });
    e.satin(X(S.ellipse(0, -16.8, 4.2, 1.7)), INK, 0, { w: w(1.3), shadow: 0 });
    // the darns: over and under, in whatever wool there was
    for (const d of [-1, 1]) {
      e.fabric(X(S.ellipse(d * 18, -0.4, 5.6, 5.6)), { color: OCHRE, weave: Weave.Felt, puff: 2.6 * s, lift: 1, shadow: 0.7 });
      for (const k of [-1.9, 1.9]) {
        e.line(px(d * 18 + k), py(-5), px(d * 18 + k), py(4.2), IVORY, { w: w(1.2), shadow: 0.4 });
        e.line(px(d * 18 - 4.6), py(-0.4 + k), px(d * 18 + 4.6), py(-0.4 + k), IVORY, { w: w(1.2), shadow: 0.4 });
      }
    }
  },

  // A ball of wool with its needles in.
  'knit-one': (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s);
    for (const d of [-1, 1]) {
      e.satinPath(X(S.pts(d * 17, -19, d * -13, 17)), 3 * s, (_a, b) => shade(OCHRE, b < y ? 0.02 : -0.06), { w: w(1.4), slant: 1.6, shadow: 0.7 });
      e.bead(px(d * 18), py(-20.5), 3.6 * s, ROSE);
    }
    const ball = X(S.ellipse(0, 4, 16.5, 15.5));
    e.fabric(ball, { color: shade(IVORY, -0.1), weave: Weave.Felt, puff: 13 * s, lift: 1, shadow: 0.9 });
    // three wraps, each lying over the last
    const wrap = (a: number, n: number, c: Rgb): void => {
      for (let i = 0; i < n; i++) {
        const u = (i / (n - 1) - 0.5) * 1.5, k = Math.sqrt(1 - u * u * 0.72), p: S.Shape = [];
        for (let j = 0; j <= 10; j++) {
          const v = (j / 10 - 0.5) * 2;
          p.push(v * 15.4 * k, u * 14 + (1 - v * v) * 3.4);
        }
        e.stem(X(S.xf(p, { rot: a, y: 4 })), shade(c, -0.05 + (i % 2) * 0.05), { w: w(2.3), shadow: 0.4 });
      }
    };
    wrap(0.5, 6, IVORY);
    const top = X(S.xf(S.ellipse(0, 0, 13, 6.4), { x: 1, y: 2, rot: -0.85 }));
    e.satin(top, (a) => shade(IVORY, (a - x) * 0.004 - 0.02), 0.72, { w: w(2.3), shadow: 0.5 });
    e.stem(X(S.curve(S.pts(8, 17, 15, 21, 22, 16, 18, 11))), IVORY, { w: w(2.3) });
  },

  // A glove that has been out all night.
  'cold-hands': (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s), o = { color: SKY, weave: Weave.Knit, puff: 4 * s, lift: 1, shadow: 0.8, pitch: 2.1 * s };
    for (const [fx, fy, l, r] of [[-8.4, 0, 15, -0.2], [-2.9, -2, 18, -0.06], [2.9, -2, 17.5, 0.08], [8.4, 0, 14, 0.24]] as const) e.fabric(X(S.xf(S.rect(-3.1, -l, 6.2, l + 4, 3.1), { x: fx, y: fy, rot: r })), o);
    e.fabric(X(S.xf(S.rect(-3.4, -13, 6.8, 17, 3.4), { x: -10, y: 9, rot: -0.95 })), o);
    e.fabric(X(S.blob(S.pts(-11, -3, 0, -5, 11.5, -3, 10.5, 8, 8, 14, -8, 14, -11, 8))), { ...o, puff: 7 * s });
    const cuff = X(S.rect(-10.5, 12, 21, 10, 3));
    e.fabric(cuff, { color: IVORY, weave: Weave.Knit, puff: 4 * s, lift: 1, shadow: 0.7, pitch: 2.1 * s });
    // frost
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3 + 0.26, c = Math.cos(a) * 7, n = Math.sin(a) * 7;
      e.line(px(-c), py(4 - n), px(c), py(4 + n), 0xffffff, { w: w(2), shadow: 0.7 });
    }
    e.knot(px(0), py(4), 1.8 * s, 0xffffff);
  },

  // Number six. Went over the gate and straight off.
  'counting-sheep': (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s), dark = 0x4a3a34;
    for (const [lx, ly, r] of [[-9, 11, 0.12], [-3.5, 12.5, -0.05], [7, 12.5, 0.05], [12.5, 11, -0.12]] as const) e.fabric(X(S.xf(S.rect(-1.9, 0, 3.8, 9.5, 1.8), { x: lx, y: ly, rot: r })), { color: dark, weave: Weave.Felt, puff: 2 * s, lift: 0.9, shadow: 0.7 });
    const fleece: S.Shape = [];
    for (let i = 0; i < 11; i++) for (const k of [0, 1]) {
      const a = ((i + k * 0.5) / 11) * Math.PI * 2, r = k ? 0.88 : 1.08;
      fleece.push(2.5 + Math.cos(a) * 18.5 * r, 3 + Math.sin(a) * 13 * r);
    }
    e.fabric(X(S.blob(fleece)), { color: shade(IVORY, -0.1), weave: Weave.Felt, puff: 10 * s, lift: 1, shadow: 0.95 });
    // every curl a knot
    for (let i = 0; i < 74; i++) {
      const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 74);
      e.knot(px(2.5 + Math.cos(a) * 17.6 * r), py(2.8 + Math.sin(a) * 12.2 * r), 2.5 * s, i % 3 ? IVORY : shade(OAT, 0.14));
    }
    // asleep on its feet
    e.fabric(X(S.xf(S.ellipse(0, 0, 3.2, 5.4), { x: -9.2, y: -5.6, rot: 1.0 })), { color: dark, weave: Weave.Felt, puff: 2.4 * s, lift: 1, shadow: 0.7 });
    e.fabric(X(S.blob(S.pts(-15, -7.5, -9.5, -5, -9, 3, -13, 9.5, -18.5, 9, -20.8, 3, -19.5, -4.5))), { color: dark, weave: Weave.Felt, puff: 5 * s, lift: 1, shadow: 0.9 });
    e.back(X(S.curve(S.pts(-17.8, 0.4, -15.4, 2.4, -12.4, 0.8))), IVORY, { w: w(1.7) });
    for (let i = 0; i < 7; i++) e.knot(px(-15.4 + Math.cos(i * 2.4) * 3.4 * Math.sqrt(i / 7)), py(-7.4 + Math.sin(i * 2.4) * 2.2 * Math.sqrt(i / 7)), 2.2 * s, IVORY);
    const zed = (zx: number, zy: number, k: number): void => void e.satinPath(X(S.xf(S.pts(-1, -1, 1, -1, -1, 1, 1, 1), { x: zx, y: zy, s: k })), 2.4 * s, OCHRE, { w: w(1.5), slant: 0.9, shadow: 0.7 });
    zed(-12, -16.5, 2.9);
    zed(-3, -20.5, 3.9);
  },

  // Fresh out of the dryer. Do not walk it through a room full of lint.
  'static-cling': (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s);
    for (const [a, b, r] of [[14.5, -14, 0.3], [-19, 13, -0.2]] as const) e.satinPath(X(S.xf(S.pts(1.8, -8, -2.4, -0.6, 2.4, 0.6, -1.8, 8), { x: a, y: b, rot: r })), 2.7 * s, 0xffdf8a, { w: w(1.4), slant: 0.5, gloss: 1, shadow: 0.7 });
    e.fabric(X(S.blob(S.pts(-9, -19, 5, -19, 5.5, -4, 11, 4, 19, 8, 20, 16, 10, 19.5, -4, 18.5, -10.5, 11, -9.5, -4))), { color: ROSE, weave: Weave.Knit, puff: 8 * s, lift: 1, shadow: 0.9, pitch: 2.4 * s });
    e.fabric(X(S.blob(S.pts(13, 5, 19, 7.5, 21, 13, 17, 18.5, 12, 19, 14, 12))), { color: IVORY, weave: Weave.Knit, puff: 5 * s, lift: 1, shadow: 0.3, pitch: 2 * s });
    e.fabric(X(S.rect(-11, -22, 18, 8, 3)), { color: IVORY, weave: Weave.Knit, puff: 4 * s, lift: 1, shadow: 0.6, pitch: 2 * s });
    // it has made friends
    const lint = (lx: number, ly: number, r: number, look: number): void => {
      for (let i = 0; i < 34; i++) {
        const a = i * 2.4, k = Math.sqrt((i + 0.5) / 34), c = Math.cos(a), n = Math.sin(a);
        e.line(px(lx + c * r * k * 0.55), py(ly + n * r * k * 0.55), px(lx + c * r * (0.45 + k * 0.62)), py(ly + n * r * (0.45 + k * 0.62)), [0x8d879b, 0x6f6783, 0xa9a3b5][i % 3]!, { w: w(2), shadow: 0.45 });
      }
      for (const d of [-1, 1]) e.bead(px(lx + look + d * r * 0.34), py(ly - 0.4), r * 0.24 * s, 0xe8fbff);
    };
    lint(-11, -5, 6.4, 0.9);
    lint(8.6, -5.5, 5.2, -0.7);
    lint(-1.5, 11, 6.6, 0.6);
  },

  // It went in a size fourteen.
  'boil-wash': (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s), knit = { color: ROSE, weave: Weave.Knit, lift: 1, shadow: 0.85, pitch: 1.9 * s }, rib = { color: IVORY, weave: Weave.Knit, lift: 1, shadow: 0.5, pitch: 1.6 * s };
    e.stem(X(S.curve(S.pts(-25, -13.5, -10, -11, 0, -10.2, 10, -11, 25, -13.5))), RED, { w: w(2), shadow: 0.7 });
    for (const d of [-1, 1]) {
      e.fabric(X(S.xf(S.rect(-3.2, -1.6, 6.4, 10.6, 2.6), { x: d * 8.2, y: -5.4, rot: d * -0.5 })), { ...knit, puff: 3 * s });
      e.fabric(X(S.xf(S.rect(-2.8, -1.8, 5.6, 3.6, 1.4), { x: d * 12.6, y: 3.2, rot: d * -0.5 })), { ...rib, puff: 1.6 * s });
    }
    e.fabric(X(S.blob(S.pts(-7, -9.4, 0, -8.2, 7, -9.4, 7.2, 0, 7.2, 8.6, 0, 9.4, -7.2, 8.6, -7.2, 0))), { ...knit, puff: 5 * s });
    e.fabric(X(S.rect(-7.4, 6.4, 14.8, 4.4, 1.6)), { ...rib, puff: 1.8 * s });
    e.fabric(X(S.ellipse(0, -8.8, 4.4, 2.2)), { ...rib, puff: 1.4 * s });
    // two ordinary pegs, for scale
    for (const d of [-1, 1]) {
      const P = (p: S.Shape): S.Shape => X(S.xf(p, { x: d * 7.6, y: -13.6, rot: d * 0.1 }));
      for (const k of [-1, 1]) e.fabric(P(S.pts(k * 0.5, -9.5, k * 3.8, -8.5, k * 4.2, 1.5, k * 3, 10.5, k * 0.8, 10.5, k * 0.7, 1)), { color: shade(OCHRE, k * 0.05 - 0.04), weave: Weave.Corduroy, puff: 2 * s, lift: 1, shadow: 0.85, pitch: 1.6 * s });
      e.satinPath(P(S.pts(-4.4, -1.2, 4.4, -1.2)), 2 * s, 0xd5dbe2, { w: w(1.3), shadow: 0.5 });
    }
    for (const [a, b, r] of [[-17.5, 17.5, 3.2], [16.5, 15.5, 3.8], [20.5, 8, 2.3], [-20.5, 10, 2.2]] as const) {
      e.stem(X(S.ellipse(a, b, r, r)), SKY, { w: w(1.5), closed: true, shadow: 0.4 });
      e.knot(px(a - r * 0.3), py(b - r * 0.35), 0.9 * s, 0xffffff);
    }
  },

  // Three blankets, folded, still warm.
  'airing-cupboard': (e, x, y, s) => {
    const { X, w } = pen(x, y, s);
    const fold = (cy: number, wd: number, dx: number, c: Rgb, c2: Rgb): void => {
      e.fabric(X(S.rect(-wd / 2 + dx, cy - 4.8, wd, 9.6, 4.8)), { color: c, weave: Weave.Knit, puff: 4.8 * s, lift: 1.1, shadow: 0.8, pitch: 2.2 * s });
      e.stem(X(S.curve(S.pts(wd / 2 + dx - 2, cy - 0.4, dx + 4, cy + 0.5, -wd / 2 + dx + 6, cy))), shade(c, -0.2), { w: w(1.6), shadow: 0.2 });
      for (const k of [-0.14, -0.22]) e.satinPath(X(S.pts(wd * k + dx, cy - 4.4, wd * k + dx, cy + 4.4)), 2.2 * s, c2, { w: w(1.3), shadow: 0.2 });
    };
    fold(16.4, 41, 0, SKY, IVORY);
    fold(7, 38, 0.8, IVORY, OCHRE);
    fold(-2.2, 36, -0.8, ROSE, IVORY);
    for (const k of [-10.5, 0, 10.5]) e.satinPath(X(S.curve(S.pts(k - 1, -9.5, k + 2, -12.6, k + 1, -15.4, k - 1.6, -18, k + 0.6, -22))), (u) => (3 - u * 1.4) * s, IVORY, { w: w(1.4), shadow: 0.5, slant: 0.9 });
  },

  // Two chairs, one blanket, no grown-ups.
  'blanket-fort': (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s);
    e.satinPath(X(S.pts(0, -23, 0, -12)), 2.4 * s, CARAMEL, { w: w(1.4) });
    e.fabric(X(S.pts(0.8, -23.4, 12.5, -19.6, 0.8, -15.8)), { color: ROSE, weave: Weave.Felt, puff: 2 * s, lift: 0.9, shadow: 0.7 });
    const side = S.pts(0, -15, 4, -9, 9.5, 3, 15, 12, 22, 19, 0, 20, -22, 19, -15, 12, -9.5, 3, -4, -9);
    e.fabric(X(side), { color: OCHRE, print: Print.Plaid, color2: 0xa8623f, color3: IVORY, scale: 12 * s, weave: Weave.Felt, puff: 8 * s, lift: 0.9, shadow: 0.9 });
    e.fabric(X(S.pts(0, -7, 8, 19.6, -8, 19.6)), { color: INK, weave: Weave.Felt, puff: 3 * s, lift: -0.5, shadow: 0 });
    for (const d of [-1, 1]) e.fabric(X(S.blob(S.pts(0, -8, d * 4, 4, d * 10.5, 19.5, d * 6.4, 19.7, d * 3, 8))), { color: IVORY, weave: Weave.Linen, puff: 3 * s, lift: 1, shadow: 0.7 });
    e.stem(X(S.pts(-22, 19.6, -9.5, 20)), IVORY, { w: w(1.8) });
    e.stem(X(S.pts(9.5, 20, 22, 19.6)), IVORY, { w: w(1.8) });
    // somebody is in
    e.bead(px(-2.2), py(12), 1.5 * s, 0xffe9b0);
    e.bead(px(2.2), py(12), 1.5 * s, 0xffe9b0);
  },

  // Has been loved, sat on, dropped, boiled and left on a bus.
  'hard-wearing': (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s), fur = { color: CARAMEL, weave: Weave.Felt, lift: 1, shadow: 0.85 };
    for (const d of [-1, 1]) {
      e.fabric(X(S.ellipse(d * 14, -12, 8, 8)), { ...fur, puff: 5 * s });
      e.satin(X(S.ellipse(d * 14, -12, 4.2, 4.2)), OAT, 0.4, { w: w(1.6), shadow: 0.2 });
    }
    e.fabric(X(S.ellipse(0, 3, 20, 17.5)), { ...fur, puff: 13 * s });
    e.fabric(X(S.ellipse(0, 10, 9, 6.8)), { color: OAT, weave: Weave.Felt, puff: 5 * s, lift: 1, shadow: 0.4 });
    e.satin(X(S.ellipse(0, 7, 3.4, 2.3)), INK, 0, { w: w(1.3), shadow: 0.4 });
    e.back(X(S.curve(S.pts(-3.8, 11.4, 0, 13.6, 3.8, 11.4))), INK, { w: w(1.5) });
    e.line(px(0), py(9), px(0), py(13), INK, { w: w(1.3), shadow: 0.2 });
    e.button(px(-8.5), py(0), 3.9 * s, INK, 2, 0.5, IVORY);
    // the other eye is on order
    for (const d of [-1, 1]) e.line(px(8.5 - 3), py(-0.5 - 3 * d), px(8.5 + 3), py(-0.5 + 3 * d), INK, { w: w(2.1) });
    const p = X(S.xf(S.rect(-6.4, -5.6, 12.8, 11.2, 1), { x: 2, y: -10, rot: 0.2 }));
    e.fabric(p, { color: 0x5f86a3, weave: Weave.Felt, puff: 2 * s, lift: 0.9, shadow: 0.6 });
    for (const [a, c, r] of [[-5, -6.2, 1.77], [2.5, -4.6, 1.77], [9, -3, 1.77], [-4.6, -14, 0.2], [-6, -8.5, 0.2], [8.6, -11, 0.2]] as const) e.line(px(a - Math.cos(r) * 2), py(c - Math.sin(r) * 2), px(a + Math.cos(r) * 2), py(c + Math.sin(r) * 2), IVORY, { w: w(1.7), shadow: 0.5 });
  },

  // So as not to lose them.
  'mitten-string': (e, x, y, s) => {
    const { X, w } = pen(x, y, s);
    e.stem(X(S.curve(S.pts(-12, -5, -15, -13, -9, -18.5, 0, -17.5, 6, -13, 3.5, -8, -2, -8.6, -3.6, -14, 1.5, -20.5, 9, -21, 14.5, -14.5, 12, -5))), RED, { w: w(2.1), shadow: 0.8 });
    for (const d of [-1, 1]) {
      const M = (p: S.Shape): S.Shape => X(S.xf(d > 0 ? p : S.mirrorX(p), { x: d * 11.5, y: 5, rot: d * 0.13 }));
      e.fabric(M(S.xf(S.rect(-3.1, -7, 6.2, 12, 3.1), { x: -8, y: 5, rot: -0.62 })), { color: OCHRE, weave: Weave.Knit, puff: 4 * s, lift: 1, shadow: 0.7, pitch: 2.1 * s });
      e.fabric(M(S.blob(S.pts(-7, -4, 0, -5, 7.4, -4, 8.2, 6, 5.5, 14.5, 0, 16.5, -5.5, 14.5, -8, 6))), { color: OCHRE, weave: Weave.Knit, puff: 6 * s, lift: 1, shadow: 0.85, pitch: 2.1 * s });
      e.fabric(M(S.rect(-8, -10.5, 16, 8, 3)), { color: IVORY, weave: Weave.Knit, puff: 4 * s, lift: 1, shadow: 0.7, pitch: 2.1 * s });
      e.satin(M(S.star(0, 6, 5, 2, 4)), IVORY, 0.4, { w: w(1.4), shadow: 0.3 });
    }
  },

  // One got away.
  'dropped-stitch': (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s);
    e.fabric(X(S.blob(S.pts(-15, -12, 0, -12.5, 15, -13, 15.6, 0, 14.6, 12.5, 0, 13.5, -14.6, 13, -15.6, 0))), { color: IVORY, weave: Weave.Knit, puff: 5 * s, lift: 1, shadow: 0.9, pitch: 3.2 * s });
    // the ladder it left on the way down
    e.fabric(X(S.pts(-3.4, -11, 3.8, -11, 3, 13, -3, 13)), { color: 0x33422c, weave: Weave.Felt, puff: 2 * s, lift: -0.7, shadow: 0 });
    for (let i = 0; i < 5; i++) e.stem(X(S.curve(S.pts(-4.4, -7.6 + i * 4.2, 0, -6.2 + i * 4.2, 4.4, -7.8 + i * 4.2))), OAT, { w: w(1.5), shadow: 0.4 });
    e.satinPath(X(S.pts(-20, -12.5, 23, -14.5)), (u) => (u > 0.9 ? 4 * (1 - u) * 10 : 4) * s, OCHRE, { w: w(1.5), slant: 1.5, shadow: 0.9 });
    e.bead(px(-20.5), py(-12.5), 4.2 * s, ROSE);
    for (const k of [-12, -7.6, 8, 12.4]) e.satinPath(X(S.curve(S.pts(k - 0.8, -9, k - 1, -15, k + 1, -16.6, k + 1.6, -10.4))), 2.4 * s, IVORY, { w: w(1.4), shadow: 0.6 });
    e.satinPath(X(S.curve(S.pts(-7, 13, -3.4, 13.6, -4.6, 18.6, 0, 22.4, 4.6, 18.6, 3.4, 13.6, 7, 13))), 3 * s, RED, { w: w(1.5), shadow: 0.8, slant: 0.6 });
  },

  // Nell would ask whether you had got it on.
  'thermal-vest': (e, x, y, s) => {
    const { X, w } = pen(x, y, s);
    const v = S.pts(-13, -21, -7.5, -21, -7, -14, -4.5, -9.5, 0, -8, 4.5, -9.5, 7, -14, 7.5, -21, 13, -21, 12.6, -12, 14, -6, 17.5, -2, 17, 20, 0, 21.5, -17, 20, -17.5, -2, -14, -6, -12.6, -12), sh = X(v);
    e.fabric(sh, { color: IVORY, weave: Weave.Knit, puff: 8 * s, lift: 1, shadow: 0.9, pitch: 3 * s });
    const trim = { w: w(2), shadow: 0.4 };
    e.stem(X(S.curve(S.pts(-7.5, -21, -7, -14, -4.5, -9.5, 0, -8, 4.5, -9.5, 7, -14, 7.5, -21))), SKY, trim);
    for (const d of [-1, 1]) e.stem(X(S.curve(S.pts(d * 13, -21, d * 12.6, -12, d * 14, -6, d * 17.5, -2))), SKY, trim);
    ribs(e, X(S.pts(-17, 15.5, 17, 15.5, 17, 20, 0, 21.5, -17, 20)), 13, shade(OAT, -0.1), w(1.4));
    e.fabric(X(S.heart(-7.5, 1.5, 4.4)), { color: ROSE, weave: Weave.Felt, puff: 3 * s, lift: 1, shadow: 0.5 });
  },

  // Toggles. Room underneath for a jumper, and another jumper.
  'duffel-coat': (e, x, y, s) => {
    const { X, w } = pen(x, y, s), cloth = { color: CARAMEL, weave: Weave.Felt, lift: 0.95, shadow: 0.85 };
    for (const d of [-1, 1]) e.fabric(X(S.xf(S.rect(-4.2, 0, 8.4, 24, 4), { x: d * 12, y: -9, rot: d * -0.3 })), { ...cloth, color: shade(CARAMEL, -0.05), puff: 5 * s });
    e.fabric(X(S.pts(-10.5, -11, 10.5, -11, 13.5, 3, 16.5, 21, -16.5, 21, -13.5, 3)), { ...cloth, puff: 8 * s });
    e.fabric(X(S.blob(S.pts(-11, -10, -11, -18, 0, -24, 11, -18, 11, -10, 0, -6.5))), { ...cloth, color: shade(CARAMEL, 0.03), puff: 6 * s });
    e.fabric(X(S.ellipse(0, -13.4, 6.6, 6)), { color: INK, weave: Weave.Felt, puff: 3 * s, lift: -0.6, shadow: 0 });
    e.back(X(S.pts(0, -6.5, 0, 20.5)), shade(CARAMEL, -0.24), { w: w(1.6), shadow: 0.2 });
    for (const k of [-1.5, 6, 13.5]) {
      e.stem(X(S.pts(-7, k, 7, k)), INK, { w: w(1.6), shadow: 0.2 });
      e.satinPath(X(S.pts(-4, k, 4, k)), (t) => (2.6 + 2 * Math.sin(t * Math.PI)) * s, IVORY, { w: w(1.4), slant: 0, shadow: 0.7 });
    }
  },
};
