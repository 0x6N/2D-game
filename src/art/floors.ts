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
  ground: [
    { color: 0x9db57f, print: Print.Florets, color2: 0xe9e0bd, color3: 0xd98a86, scale: 34 },
    { color: 0xb7c491, print: Print.None },
    { color: 0xa9bd86, print: Print.Gingham, color2: 0x8fa870, scale: 26 },
    { color: 0xd8d2a6, print: Print.Florets, color2: 0x7fa06a, color3: 0xc97b6b, scale: 38 },
    { color: 0x8fae83, print: Print.Dots, color2: 0xa8c199, scale: 24 },
  ],
  accent: [
    { color: 0xe3b98a, print: Print.Dots, color2: 0xf1dcb8, scale: 18 },
    { color: 0xdca39a, print: Print.Gingham, color2: 0xeec9bf, scale: 18 },
    { color: 0xe8dcb4, print: Print.None },
    { color: 0x7fa6a0, print: Print.Stripes, color2: 0x99bab3, color3: 0xe8dcb4, scale: 16 },
  ],
  binding: { color: 0x5f7f56, weave: Weave.Silk },
  quilting: 0xf6eed6,
  scatterCount: 46,
  scatter: (e, x, y, r) => {
    const k = r.next();
    if (k < 0.5) {
      const n = r.int(1, 3);
      for (let i = 0; i < n; i++) {
        const px = x + r.spread(20), py = y + r.spread(16), s = r.range(5, 8.5);
        e.stem(S.curve(S.pts(px + r.spread(4), py + s * 2.6, px + r.spread(3), py + s * 1.3, px, py)), 0x6f8f55, { w: 1.6 });
        e.flower(px, py, s, r.pick([0xe9a7a0, 0xf3ead0, 0xe8c26a, 0xb9a3c9, 0xd98a6a]), 0xe8b84a, r.int(5, 6), { gloss: 0.4 });
      }
    } else if (k < 0.8) {
      const a = r.angle();
      e.sprig(S.curve(S.pts(x, y, x + Math.cos(a) * 16, y + Math.sin(a) * 16, x + Math.cos(a + 0.35) * 34, y + Math.sin(a + 0.35) * 34)), 0x6f8f55, 0x86a866, { leafLen: 9, every: 8, w: 1.6, gloss: 0.4 });
    } else for (let i = 0; i < 5; i++) e.knot(x + r.spread(22), y + r.spread(18), 2, r.pick([0xf3ead0, 0xe8c26a, 0xe9a7a0]));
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
  scatterCount: 46,
  plain: true,
  scatter: (e, x, y, r) => {
    // Short unpicked lines: pairs of tiny holes, nothing left in them.
    const a = r.angle(), n = r.int(3, 9), st = r.range(6, 9);
    for (let i = 0; i < n; i++) {
      const px = x + Math.cos(a) * st * i + r.spread(0.8), py = y + Math.sin(a) * st * i + r.spread(0.8);
      e.knot(px, py, 1.35, 0xfffaf0, { shadow: 0.15, lift: 0.3 });
      e.knot(px, py, 0.8, 0x9c9188, { shadow: 0, lift: 0.1 });
    }
  },
};
