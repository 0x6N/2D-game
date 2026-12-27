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
    const lint = (lx: number, ly: number, r: number, tilt: number): void => {
      for (let ring = 0; ring < 3; ring++) {
        const n = 17 - ring * 4, k = 1 - ring * 0.28;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + ring * 0.5 + Math.sin(i * 7.3) * 0.2, b = a + Math.sin(i * 4.7 + ring) * 0.85, r0 = r * k * 0.42, r1 = r * k * (0.92 + Math.sin(i * 3.9) * 0.16);
          e.line(px(lx + Math.cos(a) * r0), py(ly + Math.sin(a) * r0), px(lx + Math.cos(b) * r1), py(ly + Math.sin(b) * r1), [0xb9b6bd, 0x8f8b95, 0x6b6673][(i + ring) % 3]!, { w: w(1.9), gloss: 0.1, shadow: 0.45 });
        }
      }
      for (const d of [-1, 1]) {
        const ex = lx + d * r * 0.36, ey = ly + d * tilt;
        e.satin(X(S.ellipse(ex, ey, r * 0.27, r * 0.31)), 0x17111f, 0.3, { w: w(1.2), shadow: 0.2 });
        e.bead(px(ex), py(ey), r * 0.2 * s, 0xe2f8ff);
      }
    };
    lint(-11, -4.5, 8.6, 0.8);
    lint(9.5, 10.5, 8, -0.7);
  },

  // Full of whatever there was. Best not to ask, and best not to unpick it.
  bolster: (e, x, y, s) => {
    const { X, w } = pen(x, y, s), R = (p: S.Shape): S.Shape => X(S.xf(p, { x: -0.6, y: 1.5, rot: -0.12 }));
    e.fabric(R(S.blob(S.pts(-22.5, -14, -9, -13.4, 8, -13.4, 22, -14.6, 19.6, -1, 22.5, 14.5, 8, 14, -9, 14, -22.5, 15, -19.6, 0))), { color: IVORY, print: Print.Stripes, color2: SKY, color3: IVORY, scale: 8.6 * s, angle: -0.12, weave: Weave.Linen, puff: 14 * s, lift: 1.1, shadow: 0.95 });
    // a seam has gone, and it is trying to get out
    e.satinPath(R(S.curve(S.pts(-11, -3.6, -1, -0.4, 10, -2.2))), (t) => 6.4 * Math.sin(Math.PI * (0.12 + t * 0.76)) * s, INK, { w: w(1.4), shadow: 0 });
    for (let i = 0; i < 26; i++) {
      const t = (i + 0.5) / 26, u = -9.4 + t * 18, v = -3 + Math.sin(t * Math.PI) * 2.4, q = R(S.pts(u + Math.sin(i * 5) * 1.2, v + Math.cos(i * 3.1) * 3.2 * Math.sin(Math.PI * t)));
      e.knot(q[0]!, q[1]!, (2 + (i % 3) * 0.45) * s, i % 4 ? 0xffffff : OAT);
    }
    for (let i = 0; i < 4; i++) {
      const u = -8 + i * 5.6, v = -2.2 + Math.sin(((i + 0.6) / 4) * Math.PI) * 1.8;
      e.line(...(R(S.pts(u - 1.4, v - 5.4, u + 1.4, v + 5.4)) as [number, number, number, number]), RED, { w: w(2.2), shadow: 0.8 });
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

  // Has been loved, and it shows. It is meant to.
  'visible-mending': (e, x, y, s) => {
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

  // Has been walked on by everybody, and look at it.
  'hard-wearing': (e, x, y, s) => {
    const { X, w } = pen(x, y, s), R = (p: S.Shape): S.Shape => X(S.xf(p, { rot: -0.2 }));
    // a fringe at either end
    for (const d of [-1, 1]) for (let i = 0; i < 12; i++) {
      const u = -13.2 + i * 2.4;
      e.line(...(R(S.pts(d * 19.5, u, d * (24.6 + (i % 3) * 0.6), u + Math.sin(i * 2) * 0.8)) as [number, number, number, number]), i % 2 ? OAT : shade(OAT, -0.1), { w: w(2), shadow: 0.5 });
    }
    const m = R(S.rect(-20.5, -15, 41, 30, 2.5));
    e.fabric(m, { color: shade(OAT, -0.06), weave: Weave.Burlap, puff: 4 * s, lift: 1, shadow: 0.95, pitch: 2.2 * s });
    e.stem(S.offset(m, -3 * s), PLUM, { w: w(2.2), closed: true, shadow: 0.4 });
    // somebody's boot, going in
    const B = (p: S.Shape): S.Shape => X(S.xf(p, { x: -0.5, y: 0, rot: 0.5 }));
    for (const h of [S.pts(0, -13.6, 5.4, -11, 6.6, -5, 5, 1.6, -3.4, 1.8, -5.8, -4.4, -4.6, -11), S.pts(-3.4, 4.8, 4.4, 4.6, 4.8, 9.8, 0.6, 13, -3.4, 10.4)]) e.satin(B(S.blob(h)), 0x3b2d27, 0.5, { w: w(1.7), shadow: 0.25 });
    for (const [k, l] of [[-8.2, 4.2], [-3, 4.6]] as const) e.line(...(B(S.pts(-l, k + 0.8, l + 0.6, k - 0.8)) as [number, number, number, number]), shade(OAT, -0.02), { w: w(2), shadow: 0.1 });
  },

  // Nell would ask whether you had got them on.
  'long-johns': (e, x, y, s) => {
    const { X, w, px, py } = pen(x, y, s), knit = { color: IVORY, weave: Weave.Knit, lift: 1, shadow: 0.9, pitch: 2.4 * s }, rib = { color: SKY, weave: Weave.Knit, lift: 1, shadow: 0.6, pitch: 2 * s };
    for (const d of [-1, 1]) {
      e.fabric(X(tube(S.curve(S.pts(d * 5.6, -17, d * 12, -12.4, d * 16.4, -3)), (t) => 7.4 - t * 1.4)), { ...knit, puff: 3.6 * s });
      e.fabric(X(S.xf(S.rect(-3.8, -2.4, 7.6, 5, 1.6), { x: d * 17.2, y: -1.2, rot: d * -0.42 })), { ...rib, puff: 2.2 * s });
      e.fabric(X(tube(S.curve(S.pts(d * 3.8, -5, d * 4.8, 7, d * 7.2, 18)), (t) => 8 - t * 1.6)), { ...knit, puff: 4 * s });
      e.fabric(X(S.xf(S.rect(-4, -2.6, 8, 5.2, 1.6), { x: d * 7.7, y: 20.2, rot: d * -0.2 })), { ...rib, puff: 2.2 * s });
    }
    e.fabric(X(S.blob(S.pts(-7, -21, 0, -19, 7, -21, 7.8, -13, 7, -6, 7.6, 0, 0, 2.4, -7.6, 0, -7, -6, -7.8, -13))), { ...knit, puff: 6.4 * s });
    e.fabric(X(S.ellipse(0, -20.2, 5.8, 2.8)), { ...rib, puff: 2.2 * s });
    e.satin(X(S.ellipse(0, -20.6, 3.4, 1.3)), INK, 0, { w: w(1.3), shadow: 0 });
    // Done up all the way down, because it is only May.
    e.stem(X(S.pts(0, -16.4, 0, 1)), shade(OAT, -0.12), { w: w(1.6), shadow: 0.3 });
    for (const k of [-13.4, -8, -2.6]) e.button(px(0), py(k), 2.1 * s, OCHRE, 2, 0.3, INK);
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
