// Every arena floor is pieced and quilted like the real thing: blocks cut from a small palette of
// prints, seams quilted in the ditch, a satin binding round the edge, and embroidery scattered on top.
import { Emb, Print, Weave, type FabricOpts } from './emb.ts';
import * as S from './shape.ts';
import { mix, shade, type Rgb } from '../core/color.ts';
import type { Arena } from '../sim/arena.ts';
import { Rng } from '../core/rng.ts';

export interface Cloth {
  color: Rgb;
  weave?: Weave;
  print?: Print;
  color2?: Rgb;
  color3?: Rgb;
  scale?: number;
}
export interface FloorPalette {
  /** Large calm squares. */
  ground: Cloth[];
  /** Accent pieces used in pieced blocks. */
  accent: Cloth[];
  binding: Cloth;
  quilting: Rgb;
  /** Embroidered scatter. */
  scatter: (e: Emb, x: number, y: number, rng: Rng) => void;
  scatterCount: number;
  /** One uninterrupted cloth: no pieced blocks. */
  plain?: boolean;
  /** White chalk would not show on this cloth: danger is marked in blue instead, as any tailor would. */
  pale?: boolean;
}

type Block = 'plain' | 'four' | 'tri' | 'pinwheel' | 'diamond' | 'nine' | 'geese';

export const quiltFloor = (a: Arena, pal: FloorPalette, seed: number): Emb => {
  const e = new Emb(seed, 20000), rng = new Rng(seed), c = a.cell;
  const cloth = (shape: S.Shape, q: Cloth, puff = 22, lift = 0.5): void => {
    const o: FabricOpts = { color: q.color, weave: q.weave ?? Weave.Linen, print: q.print ?? Print.None, color2: q.color2 ?? q.color, color3: q.color3 ?? q.color2 ?? q.color, scale: q.scale ?? 20, puff, lift, shadow: 0, pitch: 1.9, worn: 0.12, gloss: q.weave === Weave.Silk ? 0.7 : 0.12, angle: rng.chance(0.5) ? 0 : Math.PI / 2 };
    e.fabric(shape, o);
  };
  // backing so seams never show void
  for (const f of a.floorCells()) e.fabric(S.rect(f.x - c / 2 - 6, f.y - c / 2 - 6, c + 12, c + 12), { color: shade(pal.ground[0]!.color, -0.18), shadow: 0 });
  const used = new Map<string, number>();
  for (const f of a.floorCells()) {
    const x0 = f.x - c / 2, y0 = f.y - c / 2;
    // avoid repeating a neighbour
    const near = [used.get(`${f.cx - 1},${f.cy}`), used.get(`${f.cx},${f.cy - 1}`)];
    let gi = rng.int(0, pal.ground.length - 1);
    for (let k = 0; k < 6 && near.includes(gi); k++) gi = rng.int(0, pal.ground.length - 1);
    used.set(`${f.cx},${f.cy}`, gi);
    const g = pal.ground[gi]!, ac = rng.pick(pal.accent), ac2 = rng.pick(pal.accent);
    const checker = (f.cx + f.cy) % 2 === 0;
    const type: Block = pal.plain ? 'plain' : checker ? rng.weighted<Block>(['plain', 'diamond'], (b) => (b === 'plain' ? 4 : 1)) : rng.weighted<Block>(['plain', 'four', 'tri', 'pinwheel', 'nine', 'geese'], (b) => (b === 'plain' ? 3 : 1.1));
    const h = c / 2;
    if (type === 'plain') cloth(S.rect(x0, y0, c, c), g, 30, 0.42);
    else if (type === 'four') {
      cloth(S.rect(x0, y0, h, h), g); cloth(S.rect(x0 + h, y0, h, h), ac);
      cloth(S.rect(x0, y0 + h, h, h), ac); cloth(S.rect(x0 + h, y0 + h, h, h), g);
    } else if (type === 'tri') {
      const flip = rng.chance(0.5);
      if (flip) { cloth(S.pts(x0, y0, x0 + c, y0, x0, y0 + c), g); cloth(S.pts(x0 + c, y0, x0 + c, y0 + c, x0, y0 + c), ac); }
      else { cloth(S.pts(x0, y0, x0 + c, y0, x0 + c, y0 + c), g); cloth(S.pts(x0, y0, x0 + c, y0 + c, x0, y0 + c), ac); }
    } else if (type === 'pinwheel') {
      const q = (qx: number, qy: number, k: boolean): void => {
        const X = x0 + qx * h, Y = y0 + qy * h;
        if (k) { cloth(S.pts(X, Y, X + h, Y, X, Y + h), g, 16); cloth(S.pts(X + h, Y, X + h, Y + h, X, Y + h), ac, 16); }
        else { cloth(S.pts(X, Y, X + h, Y, X + h, Y + h), ac, 16); cloth(S.pts(X, Y, X + h, Y + h, X, Y + h), g, 16); }
      };
      q(0, 0, true); q(1, 0, false); q(1, 1, true); q(0, 1, false);
    } else if (type === 'diamond') {
      cloth(S.rect(x0, y0, c, c), g, 30, 0.42);
      cloth(S.pts(f.x, y0 + 6, x0 + c - 6, f.y, f.x, y0 + c - 6, x0 + 6, f.y), pal.ground[(gi + 1) % pal.ground.length]!, 24, 0.45);
    } else if (type === 'nine') {
      const t = c / 3;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) cloth(S.rect(x0 + i * t, y0 + j * t, t, t), (i + j) % 2 ? g : i === 1 && j === 1 ? ac2 : ac, 13);
    } else {
      cloth(S.rect(x0, y0, c, c), g, 26, 0.42);
      for (let k = 0; k < 3; k++) cloth(S.pts(x0 + 20, y0 + (k + 1) * (c / 3) - 5, x0 + c - 20, y0 + (k + 1) * (c / 3) - 5, f.x, y0 + k * (c / 3) + 8), k % 2 ? ac2 : ac, 10);
    }
  }
  // Quilting: seams in the ditch, plus an echo line inside each square.
  for (const f of a.floorCells()) {
    const x0 = f.x - c / 2, y0 = f.y - c / 2;
    if (a.isFloor(f.cx + 1, f.cy)) e.run(S.pts(x0 + c, y0 + 3, x0 + c, y0 + c - 3), pal.quilting, { w: 1.9, len: 6.5, gap: 4.2, gloss: 0.3 });
    if (a.isFloor(f.cx, f.cy + 1)) e.run(S.pts(x0 + 3, y0 + c, x0 + c - 3, y0 + c), pal.quilting, { w: 1.9, len: 6.5, gap: 4.2, gloss: 0.3 });
    if ((f.cx * 7 + f.cy * 3) % 3 === 0) e.run(S.rect(x0 + 16, y0 + 16, c - 32, c - 32, 10), mix(pal.quilting, pal.ground[0]!.color, 0.35), { w: 1.4, len: 5, gap: 4.4, closed: true, gloss: 0.2 });
  }
  // Scatter embroidery.
  const cells = a.floorCells();
  for (let i = 0; i < pal.scatterCount; i++) {
    const f = rng.pick(cells);
    pal.scatter(e, f.x + rng.spread(c * 0.42), f.y + rng.spread(c * 0.42), rng);
  }
  // Binding.
  const b = pal.binding, bw = 13;
  const strip = (x: number, y: number, w: number, h: number): void =>
    void e.fabric(S.rect(x, y, w, h, 5), { color: b.color, weave: b.weave ?? Weave.Silk, print: b.print ?? Print.None, color2: b.color2 ?? b.color, scale: b.scale ?? 14, puff: 6.5, lift: 0.95, shadow: 0.55, gloss: 0.7, pitch: 1.6 });
  for (const f of a.floorCells()) {
    const x0 = f.x - c / 2, y0 = f.y - c / 2;
    const L = !a.isFloor(f.cx - 1, f.cy), R = !a.isFloor(f.cx + 1, f.cy), U = !a.isFloor(f.cx, f.cy - 1), D = !a.isFloor(f.cx, f.cy + 1);
    if (U) strip(x0 - (L ? bw / 2 : 0), y0 - bw / 2, c + (L ? bw / 2 : 0) + (R ? bw / 2 : 0), bw);
    if (D) strip(x0 - (L ? bw / 2 : 0), y0 + c - bw / 2, c + (L ? bw / 2 : 0) + (R ? bw / 2 : 0), bw);
    if (L) strip(x0 - bw / 2, y0 - (U ? bw / 2 : 0), bw, c + (U ? bw / 2 : 0) + (D ? bw / 2 : 0));
    if (R) strip(x0 + c - bw / 2, y0 - (U ? bw / 2 : 0), bw, c + (U ? bw / 2 : 0) + (D ? bw / 2 : 0));
    const st = { w: 1.5, len: 4.5, gap: 3.6 };
    if (U) e.run(S.pts(x0, y0 + bw * 0.72, x0 + c, y0 + bw * 0.72), pal.quilting, st);
    if (D) e.run(S.pts(x0, y0 + c - bw * 0.72, x0 + c, y0 + c - bw * 0.72), pal.quilting, st);
    if (L) e.run(S.pts(x0 + bw * 0.72, y0, x0 + bw * 0.72, y0 + c), pal.quilting, st);
    if (R) e.run(S.pts(x0 + c - bw * 0.72, y0, x0 + c - bw * 0.72, y0 + c), pal.quilting, st);
  }
  return e;
};

export const GARDEN_FLOOR: FloorPalette = {
  // High summer, not spring: white chalk, white dust and dandelion clocks all have to show on it.
  ground: [
    { color: 0x7f9f60, print: Print.Florets, color2: 0xe6ddb6, color3: 0xdba6b8, scale: 34 },
    { color: 0x859d60, print: Print.None },
    { color: 0x86a363, print: Print.Gingham, color2: 0x729052, scale: 26 },
    { color: 0xa79663, print: Print.Florets, color2: 0x64854a, color3: 0xe3cfe0, scale: 38 },
    { color: 0x6f9670, print: Print.Dots, color2: 0x88ab84, scale: 24 },
    // the lawn, mown this morning
    { color: 0x88a662, print: Print.Stripes, color2: 0x799855, color3: 0x88a662, scale: 46 },
  ],
  accent: [
    { color: 0xc49460, print: Print.Dots, color2: 0xd9b784, scale: 18 },
    { color: 0xc58a92, print: Print.Gingham, color2: 0xdcaeb2, scale: 18 },
    { color: 0xc2b27e, print: Print.None },
    { color: 0x5f8d8b, print: Print.Stripes, color2: 0x7ba5a0, color3: 0xcfc292, scale: 16 },
    // corduroy, for the beds: it comes ready furrowed
    { color: 0x957856, weave: Weave.Corduroy },
  ],
  binding: { color: 0x5f7f56, weave: Weave.Silk },
  // Not white: on this cloth white is the chalk's.
  quilting: 0xcdd19c,
  scatterCount: 58,
  scatter: (e, x, y, r) => {
    const LEAF = 0x86a866, STEM = 0x6f8f55, calm = { gloss: 0.4 }, k = r.next();
    const stem = (x0: number, y0: number, x1: number, y1: number, w = 1.6): void => void e.stem(S.curve(S.pts(x0, y0, (x0 + x1) / 2 + r.spread(3), (y0 + y1) / 2, x1, y1)), STEM, { w, ...calm });
    if (k < 0.34) {
      // Daisies and their friends.
      const n = r.int(1, 3);
      for (let i = 0; i < n; i++) {
        const px = x + r.spread(20), py = y + r.spread(16), s = r.range(5, 8.5);
        stem(px + r.spread(4), py + s * 2.6, px, py);
        e.flower(px, py, s, r.pick([0xe5aabb, 0xf3ead0, 0xe8c26a, 0xb9a3c9, 0x9db4d8]), 0xe8b84a, r.int(5, 6), calm);
      }
    } else if (k < 0.48) {
      const a = r.angle();
      e.sprig(S.curve(S.pts(x, y, x + Math.cos(a) * 16, y + Math.sin(a) * 16, x + Math.cos(a + 0.35) * 34, y + Math.sin(a + 0.35) * 34)), STEM, LEAF, { leafLen: 9, every: 8, w: 1.6, ...calm });
    } else if (k < 0.57) for (let i = 0; i < 5; i++) e.knot(x + r.spread(22), y + r.spread(18), 2, r.pick([0xf3ead0, 0xe8c26a, 0xe5aabb]));
    else if (k < 0.68) {
      // Lavender, along the path.
      for (let i = 0; i < 3; i++) {
        const px = x + (i - 1) * 9 + r.spread(2), h = r.range(20, 28), lean = (i - 1) * 4 + r.spread(3);
        stem(px, y + h * 0.5, px + lean, y - h * 0.3, 1.3);
        for (let j = 0; j < 6; j++) {
          const t = j / 5, qx = px + lean * (0.6 + t * 0.6), qy = y - h * (0.1 + t * 0.52);
          for (const s of [-1, 1]) e.line(qx, qy, qx + s * (3.4 - t * 1.6), qy - 3, j % 2 ? 0xa594cc : 0x8f7fc0, { w: 1.7, ...calm });
        }
      }
    } else if (k < 0.77) {
      // Clover, with now and then a lucky one.
      for (let i = 0; i < 3; i++) {
        const px = x + r.spread(20), py = y + r.spread(15), n = r.chance(0.06) ? 4 : 3, a = r.angle();
        for (let j = 0; j < n; j++) e.satin(S.leaf(px, py, 6.4, 5.4, a + (j / n) * 6.283, 0.66), i % 2 ? 0x7f9f5f : 0x8fae6c, a + (j / n) * 6.283 + 0.4, { w: 1.3, ...calm });
      }
    } else if (k < 0.85) {
      // Beans, getting on with it.
      const v = S.curve(S.pts(x - 22, y + 12, x - 8, y - 6, x + 8, y + 8, x + 24, y - 10));
      e.sprig(v, STEM, LEAF, { leafLen: 10, every: 12, w: 1.6, ...calm });
      for (const [px, py] of [[-9, -2], [9, 9]] as const) e.satinPath(S.curve(S.pts(x + px, y + py, x + px + 4, y + py + 7, x + px + 2, y + py + 15)), (t) => 4.4 * Math.sin(Math.PI * Math.min(0.95, t + 0.08)) + 0.6, 0x9cb870, { w: 1.3, ...calm });
      e.flower(x + 1, y - 1, 4.2, 0xf3ead0, 0xe8c26a, 4, { w: 1.2, ...calm });
    } else if (k < 0.915) {
      // Something has been sown here, and somebody has written down what.
      for (let i = 0; i < 4; i++) {
        const px = x - 18 + i * 10, py = y + r.spread(1.5);
        e.line(px, py + 5, px, py - 1, STEM, { w: 1.4, ...calm });
        for (const s of [-1, 1]) e.satin(S.leaf(px, py, 6, 3.4, -1.57 + s * 0.95), LEAF, 0.5, { w: 1.2, ...calm });
        e.knot(px + 0.6, py + 6.4, 1.8, 0x8f7558, { gloss: 0.1 });
      }
      e.fabric(S.pts(x + 22, y - 13, x + 34, y - 14, x + 34.6, y - 6, x + 22.6, y - 5), { color: 0xeee2c4, weave: Weave.Felt, puff: 1.6, lift: 0.8, shadow: 0.4 });
      e.satinPath(S.pts(x + 28.4, y - 5, x + 28.8, y + 8), 2.2, 0xb48e5c, { w: 1.2, ...calm });
      for (const q of [-10.6, -8.2]) e.back(S.pts(x + 24.4, y + q, x + 32, y + q - 0.4), 0x7d6f7c, { w: 0.8, len: 1.8 });
    } else if (k < 0.955) {
      // A bee, and the way it came.
      const s = r.chance(0.5) ? 1 : -1;
      e.run(S.curve(S.pts(x - 34 * s, y + 12, x - 20 * s, y - 6, x - 8 * s, y + 6, x - 14 * s, y + 13, x - 18 * s, y + 3, x - 5 * s, y - 2)), 0xcdb98a, { w: 1, len: 2.6, gap: 2.8 });
      for (const q of [-1, 1]) e.satin(S.leaf(x + 1 * s, y - 2, 8, 5, -1.57 + q * 0.5), 0xf3ead0, 0.4, { w: 1.1, ...calm });
      e.satinPath(S.pts(x - 4 * s, y, x + 6 * s, y - 1), (t) => 7 * Math.sin(Math.PI * Math.min(0.92, t + 0.12)), (px) => (Math.floor(Math.abs(px - x) / 2.3) % 2 ? 0x5d4a3c : 0xe8c26a), { w: 1.2, slant: 0 });
    } else if (k < 0.985) {
      // A snail with a button on its back.
      const s = r.chance(0.5) ? 1 : -1;
      e.satinPath(S.curve(S.pts(x - 12 * s, y + 7, x, y + 6.4, x + 10 * s, y + 5, x + 14 * s, y - 2)), (t) => 5 - Math.abs(t - 0.6) * 2.4, 0xcbb592, { w: 1.4, ...calm });
      for (const q of [0, 1]) e.line(x + 14 * s, y - 3, x + (16 + q * 3) * s, y - 8 + q, 0xb09a78, { w: 1.1 });
      e.button(x - 1 * s, y - 1, 7.6, r.pick([0x7fa6a0, 0xc98f86, 0xa594cc, 0xd9b45c]), 2, r.angle(), 0xf3ead0, { shadow: 0.5 });
      e.run(S.pts(x - 34 * s, y + 9, x - 15 * s, y + 8.6), 0xe8e4d6, { w: 1.1, len: 2.2, gap: 2.4 });
    } else if (k < 0.995) {
      // The small brown bird that will not stop.
      const s = r.chance(0.5) ? 1 : -1, X = (p: S.Shape): S.Shape => S.xf(p, { x, y, sx: s });
      e.satin(X(S.pts(-9, 1, -21, 4, -20, 7.4, -8, 6)), 0x8a6a4a, 0.2, { w: 1.4, ...calm });
      e.paint(X(S.blob(S.pts(-11, 2, -5, -6, 4, -10, 10, -9, 12, -4, 8, 4, 0, 8, -8, 7), 5)), (px, py, q) => mix(mix(0x9a7852, 0xdcb7a2, Math.max(0, Math.min(1, ((px - x) * s + (py - y) * 0.8 + 2) / 12))), 0x7a5a3e, q * 0.3), () => s * 0.5, { w: 1.5, len: 5, ...calm });
      e.satin(X(S.leaf(3, -1, 17, 8, 2.86, 0.4)), 0x7d5c3f, 2.6, { w: 1.4, ...calm });
      e.satin(X(S.pts(11, -7.4, 17, -5.6, 11, -4.6)), 0xb9a27c, 0, { w: 1 });
      e.knot(x + 8 * s, y - 6.6, 1.2, 0x2f241e);
      for (const q of [0, 4]) e.line(x + q * s, y + 7, x + (q + 1) * s, y + 12.4, 0xa8876a, { w: 1.1 });
      for (const [px, py] of [[21, -12], [27, -17]] as const) {
        e.line(x + px * s, y + py, x + px * s, y + py - 7, 0x8f7558, { w: 1 });
        e.knot(x + (px - 1.4) * s, y + py + 0.6, 1.7, 0x8f7558);
      }
    } else {
      // Two very small wellingtons, taken off in a hurry.
      for (const [px, py, a] of [[-7, 0, -0.1], [9, 5, 1.2]] as const) {
        const X = (p: S.Shape): S.Shape => S.xf(p, { x: x + px, y: y + py, rot: a });
        e.fabric(X(S.blob(S.pts(-4.4, -11, 4, -11, 4, 2, 11, 5, 11, 9.6, -4.6, 9.6), 4)), { color: 0xd9b45c, weave: Weave.Silk, puff: 4, lift: 0.8, shadow: 0.4 });
        e.satinPath(X(S.pts(-4.6, -10, 4.2, -10)), 2.6, 0xf3ead0, { w: 1.2, ...calm });
        e.stem(X(S.pts(-4.4, 9, 11, 9)), 0x9a7a3c, { w: 1.4 });
      }
    }
  },
};

/** The title: one big linen sampler, bordered and calm. */
export const TITLE_FLOOR: FloorPalette = {
  ground: [{ color: 0xe6d9bd }, { color: 0xe3d5b6 }],
  accent: [{ color: 0xe6d9bd }],
  binding: { color: 0x7d3c4a, weave: Weave.Velvet },
  quilting: 0xf7eeda,
  scatterCount: 30,
  plain: true,
  scatter: (e, x, y, r) => {
    // Keep the middle clear for the word.
    if (Math.abs(y + 70) < 92 && Math.abs(x) < 640) return;
    const k = r.next();
    if (k < 0.62) {
      const s = r.range(7, 11);
      e.stem(S.curve(S.pts(x + r.spread(5), y + s * 2.8, x + r.spread(3), y + s * 1.3, x, y)), 0x5f8a58, { w: 1.9 });
      e.satin(S.leaf(x, y + s * 2, s * 1.4, s * 0.6, 0.5), 0x7fa66a, 1, { w: 1.6 });
      e.flower(x, y, s, r.pick([0x5b84b8, 0xe9b44c, 0xc7637a, 0x8a6bb0]), 0xf6e6b8, r.int(5, 7));
    } else {
      const a = r.angle();
      e.sprig(S.curve(S.pts(x, y, x + Math.cos(a) * 20, y + Math.sin(a) * 20, x + Math.cos(a + 0.4) * 42, y + Math.sin(a + 0.4) * 42)), 0x5f8a58, 0x7fa66a, { leafLen: 12, every: 9, w: 1.8 });
    }
  },
};

/** The last square: good white linen, pricked all over by twenty years of second thoughts. */
export const LINEN_FLOOR: FloorPalette = {
  ground: [{ color: 0xf0e9da }, { color: 0xeee6d6 }],
  accent: [{ color: 0xf0e9da }],
  binding: { color: 0xd9ceb8, weave: Weave.Linen },
  quilting: 0xfffaf0,
  scatterCount: 120,
  plain: true,
  pale: true,
  scatter: (e, x, y, r) => {
    // Short unpicked lines: pairs of tiny holes, nothing left in them.
    const a = r.angle(), n = r.int(3, 9), st = r.range(6, 9);
    for (let i = 0; i < n; i++) {
      const px = x + Math.cos(a) * st * i + r.spread(0.8), py = y + Math.sin(a) * st * i + r.spread(0.8);
      e.knot(px, py, 1.7, 0xfffaf0, { shadow: 0.25, lift: 0.4 });
      e.knot(px, py, 1.15, 0x7d726c, { shadow: 0, lift: 0.1 });
    }
  },
};
