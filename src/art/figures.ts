// The six figures as little pieces of needlework: marks at the needle, swatches pinned beside a tear,
// pages in the pattern book.
import { type Emb, Weave } from './emb.ts';
import * as S from './shape.ts';
import type { ShapeId } from '../sim/patterns.ts';
import type { Rgb } from '../core/color.ts';
import type { Atlas } from '../gfx/atlas.ts';

/** The lines of a figure inside a circle of radius r, as [x0,y0,x1,y1]. */
export const figureLines = (id: ShapeId, r: number): number[][] => {
  const at = (a: number, k = 1): [number, number] => [Math.cos(a) * r * k, Math.sin(a) * r * k];
  if (id === 'running') return [[-r * 1.05, 0, -r * 0.5, 0], [-r * 0.28, 0, r * 0.28, 0], [r * 0.5, 0, r * 1.05, 0]];
  if (id === 'cross') return [[-r * 0.8, -r * 0.8, r * 0.8, r * 0.8], [r * 0.8, -r * 0.8, -r * 0.8, r * 0.8]];
  if (id === 'zigzag') return [[-r, r * 0.6, -r * 0.5, -r * 0.6], [-r * 0.5, -r * 0.6, 0, r * 0.6], [0, r * 0.6, r * 0.5, -r * 0.6], [r * 0.5, -r * 0.6, r, r * 0.6]];
  if (id === 'snowflake') return [0, 1, 2].map((i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3, o = 0.17 * r, nx = -Math.sin(a) * o, ny = Math.cos(a) * o, [x, y] = at(a);
    return [-x + nx, -y + ny, x + nx, y + ny];
  });
  if (id === 'basket') return [[-r * 0.38, -r, -r * 0.38, r], [r * 0.38, -r, r * 0.38, r], [-r, -r * 0.38, r, -r * 0.38], [-r, r * 0.38, r, r * 0.38]];
  return [0, 1, 2, 3, 4].map((i) => [...at(-Math.PI / 2 + (i * 4 * Math.PI) / 5), ...at(-Math.PI / 2 + ((i + 1) * 4 * Math.PI) / 5)]);
};

export const figure = (e: Emb, id: ShapeId, x: number, y: number, r: number, c: Rgb, w = 2.4): void => {
  for (const [ax, ay, bx, by] of figureLines(id, r) as [number, number, number, number][]) e.stem(S.pts(x + ax, y + ay, x + bx, y + by), c, { w, len: Math.max(5, w * 3), shadow: 0.6, gloss: 0.7 });
};

export const SHAPES: readonly ShapeId[] = ['running', 'cross', 'zigzag', 'snowflake', 'basket', 'star'];

export const defineFigures = (a: Atlas): void => {
  for (const id of SHAPES) {
    // Mark carried at the needle.
    a.define(`fig/${id}`, (e) => {
      for (const [ax, ay, bx, by] of figureLines(id, 12) as [number, number, number, number][]) e.back(S.pts(ax, ay, bx, by), 0x2a1822, { w: 5.4, len: 8, shadow: 0, gloss: 0 });
      figure(e, id, 0, 0, 12, 0xffd27a, 3);
    });
    // Swatch: a scrap of linen with the figure on it, pinned to the cloth.
    a.define(`swatch/${id}`, (e) => {
      e.fabric(S.xf(S.rect(-23, -23, 46, 46, 3), { rot: 0.05 }), { color: 0xf6ecd6, weave: Weave.Linen, puff: 4, lift: 0.8, shadow: 0.9, pitch: 1.5, fray: 3 });
      e.run(S.xf(S.rect(-18.5, -18.5, 37, 37, 2), { rot: 0.05 }), 0xb7986b, { w: 1.2, closed: true, len: 3.4, gap: 2.4 });
      figure(e, id, 0, 1, 12.5, 0xd2332e, 2.7);
      e.line(-3, -27, 5, -14, 0xc6ced9, { w: 1.7, shadow: 0.9 });
      e.bead(-4, -28, 3.6, 0xe9b44c);
    });
  }
  // The same, from a tear that will not take anything else: on red felt, hemmed all round, and pinned at both corners.
  for (const id of SHAPES) a.define(`order/${id}`, (e) => {
    const T = (p: S.Shape): S.Shape => S.xf(p, { rot: -0.04 });
    e.fabric(T(S.rect(-32, -32, 64, 64, 6)), { color: 0xc23a34, weave: Weave.Felt, puff: 6, lift: 0.9, shadow: 1 });
    e.blanket(T(S.rect(-31, -31, 62, 62, 6)), 0xf6e6c4, { w: 2, depth: 6, spacing: 6.6 });
    e.fabric(T(S.rect(-22, -22, 44, 44, 3)), { color: 0xf6ecd6, weave: Weave.Linen, puff: 3, lift: 0.8, shadow: 0.6, pitch: 1.5 });
    figure(e, id, 0, 0, 14.5, 0xd2332e, 3.2);
    for (const sd of [-1, 1]) {
      e.line(sd * 25, -33, sd * 20, -20, 0xd5dde6, { w: 1.8, shadow: 0.9 });
      e.bead(sd * 25.5, -34, 4, 0xe9b44c);
    }
  });
  a.define('fig/?', (e) => {
    e.satin(S.ellipse(0, 0, 11, 11), 0x2a1822, 0.4, { w: 1.8, shadow: 0 });
    e.stem(S.curve(S.pts(-4.5, -4, -2, -8, 3, -7.5, 4.5, -3.5, 0, 0, 0, 3)), 0xffd27a, { w: 2.6 });
    e.knot(0, 7.4, 2, 0xffd27a);
  });
  for (const [n, c, d] of [['fx/edge', 0x9a8adf, 0x2b2050], ['fx/edgeGold', 0xffd27a, 0x5a3410], ['fx/edgeRed', 0xe2483f, 0x4a0d12], ['fx/edgeSoft', 0xcfc6da, 0x3a3048]] as const) a.define(n, (e) => {
    e.satin(S.pts(-12, -12, 14, 0, -12, 12, -6, 0), d, 1.57, { w: 2, shadow: 0.7 });
    e.satin(S.pts(-7.5, -7, 8.5, 0, -7.5, 7, -3.5, 0), c, 1.57, { w: 1.7, shadow: 0.2 });
  });
  a.define('fx/dash', (e) => void e.line(-4.6, 0, 4.6, 0, 0xffffff, { w: 2.5, shadow: 0.25, gloss: 0.3 }));
  // On the map: this one will not be here next time you look.
  a.define('fx/loose', (e) => {
    e.fabric(S.ellipse(0, 0, 19, 19), { color: 0xf3e6cf, weave: Weave.Felt, puff: 4, lift: 0.7, shadow: 0.9 });
    e.back(S.ellipse(0, 0, 16.4, 16.4), 0x7a55e0, { w: 1.4, closed: true, shadow: 0.05 });
    e.stem(S.curve(S.pts(-19, 9, -13, 9, -9, 3, -10, -5, -3, -10, 6, -8, 9, 0, 4, 7, -3, 5, -4, -1, 1, -3)), 0x6a42d8, { w: 2.8, shadow: 0.4 });
  });
  // How many lunges are left in her, at her feet.
  a.define('fx/pip', (e) => { e.knot(0, 0, 5.2, 0x2a1822, { shadow: 0 }); e.bead(0, 0, 3.9, 0xe9b44c, { shadow: 0 }); });
  a.define('fx/pipOut', (e) => { e.knot(0, 0, 5.2, 0x2a1822, { shadow: 0 }); e.bead(0, 0, 3, 0x6a5a78, { shadow: 0 }); });
  // What a bead is made of.
  a.define('mat/fluff', (e) => { e.knot(0, 0, 4.7, 0x2a1822, { shadow: 0 }); e.knot(0, 0, 3.7, 0xb9aecb); });
  a.define('mat/steel', (e) => { e.satin(S.pts(0, -5.6, 5, 0, 0, 5.6, -5, 0), 0x2a1822, 0, { w: 1.4, shadow: 0 }); e.satin(S.pts(0, -4, 3.5, 0, 0, 4, -3.5, 0), 0xd5dde6, 0.5, { w: 1.2, gloss: 1 }); });
  a.define('mat/wing', (e) => { e.satin(S.pts(-5.6, 4, 0, -5.4, 5.6, 4), 0x2a1822, 0, { w: 1.4, shadow: 0 }); e.satin(S.pts(-3.8, 2.9, 0, -3.4, 3.8, 2.9), 0xe3c98f, 0.2, { w: 1.2 }); });
  a.define('mat/button', (e) => { e.knot(0, 0, 4.9, 0x2a1822, { shadow: 0 }); e.button(0, 0, 4, 0x7fa9c9, 2, 0.5, null, { shadow: 0 }); });
  // Dressmaker's pin, seen from nearly above.
  a.define('pin/pearl', (e) => {
    e.line(3, 5, 12, 21, 0xb9c3cf, { w: 2.2, shadow: 1 });
    e.bead(0, 0, 8.2, 0xf6f0e6, { shadow: 1 });
    e.bead(-2.4, -2.6, 2.3, 0xffffff, { shadow: 0 });
  });
  a.define('pin/spent', (e) => {
    e.line(3, 5, 12, 21, 0x7f8894, { w: 2.2, shadow: 1 });
    e.bead(0, 0, 8.2, 0x8f8a99, { shadow: 1 });
  });
  // The knot that marks where everything will fly to.
  a.define('fx/anchor', (e) => {
    e.stem(S.arc(0, 0, 8, 8, 0.4, 5.6), 0xd2332e, { w: 3 });
    e.stem(S.arc(0, 0, 4.4, 4.4, 2.4, 7.4), 0xff6a4a, { w: 2.6 });
  });
  // Somebody in the box has something to say.
  a.define('box/news', (e) => {
    const r = [...S.curve(S.pts(-19, -4, -17, -14, -6, -17.5, 6, -17.5, 17, -14, 19, -4, 16, 5, 6, 8), 5), 1.5, 15.5, -4.5, 8.2, ...S.curve(S.pts(-7, 8, -16, 5, -19, -4), 5)];
    e.fabric(r, { color: 0xfbf1dc, weave: Weave.Felt, puff: 7, lift: 1.1, shadow: 1 });
    e.blanket(r, 0xd9b98a, { w: 1.3, depth: 3.4, spacing: 4.6 });
    for (const x of [-8.4, 0, 8.4]) e.knot(x, -5, 2.7, 0xd2332e, { shadow: 0.4 });
  }, 1.6);
  // Woven mat left by a Basketweave.
  a.define('fx/mat', (e) => {
    const n = 9, R = 60;
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) {
      const o = ((i + 0.5) / n - 0.5) * 2 * R * 0.94, half = Math.sqrt(Math.max(0, R * R - o * o));
      const m = Math.max(1, Math.round((half * 2) / 13));
      for (let j = 0; j < m; j++) if ((i + j + k) % 2 === 0) {
        const u0 = -half + (j / m) * half * 2, u1 = -half + ((j + 1) / m) * half * 2;
        if (k === 0) e.satinPath(S.pts(u0, o, u1, o), 11, (_x, _y, r) => (r > 0.5 ? 0xd2332e : 0xb92c2a), { w: 1.7, slant: 0, shadow: 0.5 });
        else e.satinPath(S.pts(o, u0, o, u1), 11, (_x, _y, r) => (r > 0.5 ? 0xe9b44c : 0xd99f38), { w: 1.7, slant: 0, shadow: 0.5 });
      }
    }
    e.stem(S.ellipse(0, 0, R, R, 0, 40), 0x8f1d22, { w: 3, closed: true });
  });
};
