// The embroidery recipe recorder. Art code describes shapes ("a satin-stitched leaf", "a felt body
// with a blanket-stitched edge") and this turns them into an ordered list of individual stitches and
// fabric pieces. The GPU side (gfx/stitchgl.ts) then draws each stitch as a lit strand of thread.
// Because art is literally a list of stitches, the game can also animate it: draw it stitch by stitch,
// or pull it apart into loose threads.

import { type Rgb, shade } from '../core/color.ts';
import { hash1 } from '../core/rng.ts';
import { TAU, clamp, pointInPolygon } from '../core/math.ts';
import { type Shape, bounds, resample, offset, ellipse, leaf } from './shape.ts';

export type Paint = Rgb | ((x: number, y: number, r: number) => Rgb);

export const enum Kind {
  Thread = 0,
  Knot = 1,
  Button = 2,
  Bead = 3,
  Sequin = 4,
}

export const enum Weave {
  Linen = 0,
  Denim = 1,
  Knit = 2,
  Felt = 3,
  Velvet = 4,
  Burlap = 5,
  Silk = 6,
  Corduroy = 7,
  Lace = 8,
  Leather = 9,
}

export const enum Print {
  None = 0,
  Gingham = 1,
  Dots = 2,
  Stripes = 3,
  Plaid = 4,
  Checks = 5,
  Florets = 6,
  Diamonds = 7,
  Waves = 8,
  Stars = 9,
}

/** Floats per stitch instance: x0,y0,x1,y1, width,kind,seed,twist, colour,gloss,shadow,lift */
export const STITCH_FLOATS = 12;

export interface FabricOpts {
  color: Rgb;
  weave?: Weave;
  /** Rounded "stuffed" profile radius in world units. 0 = flat cloth. */
  puff?: number;
  /** Height of the puff shading, 0..1.5 */
  lift?: number;
  print?: Print;
  color2?: Rgb;
  color3?: Rgb;
  scale?: number;
  angle?: number;
  /** Soft contact shadow under the piece. */
  shadow?: number;
  /** World-space thread pitch for the weave. */
  pitch?: number;
  gloss?: number;
  /** Frayed edge amount in world units */
  fray?: number;
  /** Fades the print/colour, 0..1 (worn cloth) */
  worn?: number;
}

export type Op =
  | { t: 's'; start: number; count: number }
  | { t: 'f'; shape: Shape; o: FabricOpts };

export interface StitchOpts {
  /** Thread thickness in world units. */
  w?: number;
  len?: number;
  spacing?: number;
  jitter?: number;
  gloss?: number;
  twist?: number;
  shadow?: number;
  lift?: number;
}

const DEF_W = 2.1;

export class Emb {
  data: Float32Array;
  n = 0;
  ops: Op[] = [];
  private seed: number;

  constructor(seed = 1, capacity = 512) {
    this.seed = seed;
    this.data = new Float32Array(capacity * STITCH_FLOATS);
  }

  rnd(): number {
    this.seed = (this.seed + 1) | 0;
    return hash1(Math.imul(this.seed, 0x9e3779b1));
  }

  private col(p: Paint, x: number, y: number): Rgb {
    return typeof p === 'number' ? p : p(x, y, this.rnd());
  }

  push(x0: number, y0: number, x1: number, y1: number, w: number, kind: number, color: Rgb, o?: StitchOpts): void {
    const need = (this.n + 1) * STITCH_FLOATS;
    if (need > this.data.length) {
      const d = new Float32Array(this.data.length * 2);
      d.set(this.data);
      this.data = d;
    }
    const i = this.n * STITCH_FLOATS, d = this.data;
    d[i] = x0;
    d[i + 1] = y0;
    d[i + 2] = x1;
    d[i + 3] = y1;
    d[i + 4] = w;
    d[i + 5] = kind;
    d[i + 6] = this.rnd();
    d[i + 7] = o?.twist ?? 0.5;
    d[i + 8] = color;
    d[i + 9] = o?.gloss ?? 0.5;
    d[i + 10] = o?.shadow ?? 0.55;
    d[i + 11] = o?.lift ?? 1;
    const last = this.ops[this.ops.length - 1];
    if (last && last.t === 's') last.count++;
    else this.ops.push({ t: 's', start: this.n, count: 1 });
    this.n++;
  }

  // ---------------------------------------------------------------- fabric

  fabric(shape: Shape, o: FabricOpts): this {
    // Fragment shader walks the outline analytically, so keep vertex counts sane.
    let s = shape;
    if (s.length / 2 > 120) {
      const step = s.length / 2 / 120;
      const r: Shape = [];
      for (let i = 0; i < 120; i++) {
        const k = Math.floor(i * step) * 2;
        r.push(s[k]!, s[k + 1]!);
      }
      s = r;
    }
    this.ops.push({ t: 'f', shape: s, o });
    return this;
  }

  // ---------------------------------------------------------------- single strands

  line(x0: number, y0: number, x1: number, y1: number, c: Paint, o: StitchOpts = {}): this {
    this.push(x0, y0, x1, y1, o.w ?? DEF_W, Kind.Thread, this.col(c, (x0 + x1) / 2, (y0 + y1) / 2), o);
    return this;
  }

  knot(x: number, y: number, r: number, c: Paint, o: StitchOpts = {}): this {
    this.push(x, y, r, this.rnd() * TAU, r * 2, Kind.Knot, this.col(c, x, y), o);
    return this;
  }
  bead(x: number, y: number, r: number, c: Paint, o: StitchOpts = {}): this {
    this.push(x, y, r, 0, r * 2, Kind.Bead, this.col(c, x, y), { gloss: 1, ...o });
    return this;
  }
  sequin(x: number, y: number, r: number, c: Paint, o: StitchOpts = {}): this {
    this.push(x, y, r, this.rnd() * TAU, r * 2, Kind.Sequin, this.col(c, x, y), { gloss: 1, ...o });
    return this;
  }
  /** `holes`: 2 or 4. */
  button(x: number, y: number, r: number, c: Paint, holes = 4, rot = 0.6, thread: Rgb | null = null, o: StitchOpts = {}): this {
    this.push(x, y, r, rot, r * 2, Kind.Button, this.col(c, x, y), { gloss: 0.9, twist: holes, ...o });
    if (thread !== null) {
      const h = r * 0.3, w = Math.max(1.1, r * 0.2);
      const co = Math.cos(rot), si = Math.sin(rot);
      const at = (ax: number, ay: number): [number, number] => [x + ax * co - ay * si, y + ax * si + ay * co];
      if (holes === 2) {
        const a = at(-h, 0), b = at(h, 0);
        this.push(a[0], a[1], b[0], b[1], w * 1.2, Kind.Thread, thread, { shadow: 0.7 });
      } else {
        const a = at(-h, -h), b = at(h, h), d = at(h, -h), e = at(-h, h);
        this.push(a[0], a[1], b[0], b[1], w, Kind.Thread, thread, { shadow: 0.7 });
        this.push(d[0], d[1], e[0], e[1], w, Kind.Thread, thread, { shadow: 0.7 });
      }
    }
    return this;
  }

  // ---------------------------------------------------------------- lines along paths

  /** Dashed running stitch. */
  run(path: Shape, c: Paint, o: StitchOpts & { gap?: number; closed?: boolean } = {}): this {
    const w = o.w ?? DEF_W, L = o.len ?? w * 3.2, gap = o.gap ?? w * 1.7;
    const s = resample(path, (L + gap) / 2, o.closed ?? false);
    for (let i = 0; i + 1 < s.length + (o.closed ? 1 : 0); i += 2) {
      const a = s[i]!, b = s[(i + 1) % s.length]!;
      const f = (L * 2) / (L + gap) / 2;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const dx = (b.x - a.x) * f, dy = (b.y - a.y) * f;
      this.push(mx - dx, my - dy, mx + dx, my + dy, w, Kind.Thread, this.col(c, mx, my), o);
    }
    return this;
  }

  /** Continuous back stitch. */
  back(path: Shape, c: Paint, o: StitchOpts & { closed?: boolean } = {}): this {
    const w = o.w ?? DEF_W;
    const s = resample(path, o.len ?? w * 2.6, o.closed ?? false);
    const m = s.length;
    for (let i = 0; i < (o.closed ? m : m - 1); i++) {
      const a = s[i]!, b = s[(i + 1) % m]!;
      this.push(a.x, a.y, b.x, b.y, w, Kind.Thread, this.col(c, a.x, a.y), o);
    }
    return this;
  }

  /** Rope-like stem stitch: overlapping slanted stitches. */
  stem(path: Shape, c: Paint, o: StitchOpts & { closed?: boolean } = {}): this {
    const w = o.w ?? DEF_W, L = o.len ?? w * 3.4;
    const s = resample(path, L * 0.5, o.closed ?? false);
    const m = s.length;
    for (let i = 0; i < m - (o.closed ? 0 : 1); i++) {
      const a = s[i]!, b = s[o.closed ? (i + 2) % m : Math.min(m - 1, i + 2)]!;
      const k = w * 0.28;
      this.push(a.x - a.ty * k, a.y + a.tx * k, b.x + b.ty * k, b.y - b.tx * k, w, Kind.Thread, this.col(c, a.x, a.y), o);
    }
    return this;
  }

  /** Chain stitch: a row of linked loops. */
  chain(path: Shape, c: Paint, size: number, o: StitchOpts & { closed?: boolean } = {}): this {
    const w = o.w ?? size * 0.34;
    const s = resample(path, size, o.closed ?? false);
    const m = s.length;
    for (let i = 0; i < m - (o.closed ? 0 : 1); i++) {
      const a = s[i]!, b = s[(i + 1) % m]!;
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l, bw = size * 0.36;
      const col = this.col(c, a.x, a.y);
      for (const sd of [-1, 1]) {
        const mx = a.x + dx * 0.55 + nx * bw * sd, my = a.y + dy * 0.55 + ny * bw * sd;
        this.push(a.x, a.y, mx, my, w, Kind.Thread, col, o);
        this.push(mx, my, b.x + dx * 0.12, b.y + dy * 0.12, w, Kind.Thread, col, o);
      }
    }
    return this;
  }

  /** Threads laid across a path: stems, letters, limbs, thick outlines. */
  satinPath(path: Shape, width: number | ((t: number) => number), c: Paint, o: StitchOpts & { closed?: boolean; slant?: number } = {}): this {
    const w = o.w ?? DEF_W;
    const s = resample(path, o.spacing ?? w * 0.8, o.closed ?? false);
    const m = s.length, sl = o.slant ?? 0.25;
    for (let i = 0; i < m; i++) {
      const p = s[i]!, t = m > 1 ? i / (m - 1) : 0;
      const hw = (typeof width === 'number' ? width : width(t)) * 0.5;
      if (hw < w * 0.2) continue;
      const nx = -p.ty + p.tx * sl, ny = p.tx + p.ty * sl;
      const j = (o.jitter ?? 0.12) * w;
      const a = hw + (this.rnd() - 0.5) * j * 2, b = hw + (this.rnd() - 0.5) * j * 2;
      this.push(p.x + nx * a, p.y + ny * a, p.x - nx * b, p.y - ny * b, w, Kind.Thread, this.col(c, p.x, p.y), o);
    }
    return this;
  }

  /** Blanket stitch: ticks into the shape plus a line on its edge. */
  blanket(shape: Shape, c: Paint, o: StitchOpts & { depth?: number } = {}): this {
    const w = o.w ?? DEF_W * 0.8, step = o.spacing ?? w * 4, depth = o.depth ?? w * 3.4;
    const inner = offset(shape, -depth);
    const cx = inner, s = resample(shape, step, true);
    for (const p of s) {
      // inward normal: whichever side lands inside
      let nx = -p.ty, ny = p.tx;
      if (!pointInPolygon(p.x + nx * 1.5, p.y + ny * 1.5, shape)) {
        nx = -nx;
        ny = -ny;
      }
      this.push(p.x, p.y, p.x + nx * depth, p.y + ny * depth, w, Kind.Thread, this.col(c, p.x, p.y), o);
    }
    void cx;
    this.back(shape, c, { ...o, w, len: step, closed: true });
    return this;
  }

  // ---------------------------------------------------------------- fills

  /** Calls back with each horizontal span (in rotated space) of the even-odd interior. */
  private spans(shapes: Shape[], angle: number, spacing: number, cb: (ax: number, ay: number, bx: number, by: number, row: number) => void): void {
    const c = Math.cos(-angle), s = Math.sin(-angle);
    const rot = shapes.map((sh) => {
      const r: Shape = new Array(sh.length);
      for (let i = 0; i < sh.length; i += 2) {
        r[i] = sh[i]! * c - sh[i + 1]! * s;
        r[i + 1] = sh[i]! * s + sh[i + 1]! * c;
      }
      return r;
    });
    let y0 = Infinity, y1 = -Infinity;
    for (const r of rot) {
      const b = bounds(r);
      y0 = Math.min(y0, b.y0);
      y1 = Math.max(y1, b.y1);
    }
    const ic = Math.cos(angle), is = Math.sin(angle);
    const rows = Math.max(1, Math.round((y1 - y0) / spacing));
    const xs: number[] = [];
    for (let k = 0; k < rows; k++) {
      const y = y0 + ((k + 0.5) / rows) * (y1 - y0);
      xs.length = 0;
      for (const r of rot) {
        const n = r.length / 2;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const ay = r[j * 2 + 1]!, by = r[i * 2 + 1]!;
          if (ay > y !== by > y) xs.push(r[j * 2]! + ((y - ay) / (by - ay)) * (r[i * 2]! - r[j * 2]!));
        }
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const a = xs[i]!, b = xs[i + 1]!;
        cb(a * ic - y * is, a * is + y * ic, b * ic - y * is, b * is + y * ic, k);
      }
    }
  }

  /** Woven-looking brick fill for large areas. */
  fill(shape: Shape | Shape[], c: Paint, angle = 0, o: StitchOpts = {}): this {
    const w = o.w ?? DEF_W, L = o.len ?? w * 5.5, jit = o.jitter ?? 0.18;
    const shapes = (Array.isArray(shape[0]) ? shape : [shape]) as Shape[];
    this.spans(shapes, angle, o.spacing ?? w * 0.82, (ax, ay, bx, by, row) => {
      const span = Math.hypot(bx - ax, by - ay);
      if (span < w * 0.5) return;
      const dx = (bx - ax) / span, dy = (by - ay) / span;
      let d = -L * ((row % 3) / 3) - L * jit * this.rnd();
      while (d < span) {
        const l = L * (1 + (this.rnd() - 0.5) * jit * 2);
        const s0 = Math.max(0, d), s1 = Math.min(span, d + l);
        if (s1 - s0 > w * 0.6 || (s0 === 0 && s1 === span)) {
          const x0 = ax + dx * s0, y0 = ay + dy * s0, x1 = ax + dx * s1, y1 = ay + dy * s1;
          this.push(x0, y0, x1, y1, w, Kind.Thread, this.col(c, (x0 + x1) / 2, (y0 + y1) / 2), o);
        }
        d += l;
      }
    });
    return this;
  }

  /** Glossy satin fill: each thread spans the shape. Long spans are split naturally. */
  satin(shape: Shape | Shape[], c: Paint, angle = 0, o: StitchOpts = {}): this {
    const w = o.w ?? DEF_W, max = o.len ?? w * 16, jit = (o.jitter ?? 0.25) * w;
    const shapes = (Array.isArray(shape[0]) ? shape : [shape]) as Shape[];
    this.spans(shapes, angle, o.spacing ?? w * 0.8, (ax, ay, bx, by) => {
      const span = Math.hypot(bx - ax, by - ay);
      if (span < w * 0.3) return;
      const dx = (bx - ax) / span, dy = (by - ay) / span;
      const parts = Math.ceil(span / max);
      let prev = -(this.rnd() * jit);
      for (let i = 1; i <= parts; i++) {
        const next = i === parts ? span + this.rnd() * jit : (span * (i + (this.rnd() - 0.5) * 0.7)) / parts;
        const x0 = ax + dx * prev, y0 = ay + dy * prev, x1 = ax + dx * next, y1 = ay + dy * next;
        this.push(x0, y0, x1, y1, w, Kind.Thread, this.col(c, (x0 + x1) / 2, (y0 + y1) / 2), o);
        prev = next;
      }
    });
    return this;
  }

  /** "Needle painting": short directional stitches following a flow field. The painterly one. */
  paint(shape: Shape, c: Paint, dir: (x: number, y: number) => number, o: StitchOpts & { density?: number } = {}): this {
    const w = o.w ?? DEF_W, L = o.len ?? w * 5, sp = o.spacing ?? w * 0.95;
    const b = bounds(shape);
    const along = L * 0.55;
    let row = 0;
    for (let y = b.y0; y <= b.y1; y += sp, row++) {
      for (let x = b.x0 + (row % 2) * along * 0.5; x <= b.x1; x += along) {
        const px = x + (this.rnd() - 0.5) * along * 0.9, py = y + (this.rnd() - 0.5) * sp * 0.9;
        if (!pointInPolygon(px, py, shape)) continue;
        const a = dir(px, py) + (this.rnd() - 0.5) * (o.jitter ?? 0.22);
        const l = L * (0.75 + this.rnd() * 0.5);
        const ca = Math.cos(a), sa = Math.sin(a);
        // Trim each end back to the outline.
        let h0 = l / 2, h1 = l / 2;
        for (let k = 0; k < 4 && !pointInPolygon(px - ca * h0, py - sa * h0, shape); k++) h0 *= 0.6;
        for (let k = 0; k < 4 && !pointInPolygon(px + ca * h1, py + sa * h1, shape); k++) h1 *= 0.6;
        this.push(px - ca * h0, py - sa * h0, px + ca * h1, py + sa * h1, w, Kind.Thread, this.col(c, px, py), o);
      }
    }
    return this;
  }

  /** Counted cross-stitch from a character grid. Spaces are skipped. */
  cross(rows: string[], x: number, y: number, cell: number, key: Record<string, Paint>, o: StitchOpts = {}): this {
    const w = o.w ?? cell * 0.42, k = cell * 0.4;
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) {
        const p = key[r[i]!];
        if (p === undefined) continue;
        const cx = x + (i + 0.5) * cell, cy = y + (j + 0.5) * cell;
        const col = this.col(p, cx, cy);
        this.push(cx - k, cy + k, cx + k, cy - k, w, Kind.Thread, shade(col, -0.04), o);
        this.push(cx - k, cy - k, cx + k, cy + k, w, Kind.Thread, col, o);
      }
    });
    return this;
  }

  // ---------------------------------------------------------------- motifs

  /** Lazy-daisy flower. */
  flower(x: number, y: number, r: number, petals: Paint, centre: Paint, n = 6, o: StitchOpts = {}): this {
    const rot = this.rnd() * TAU, w = o.w ?? Math.max(1.2, r * 0.2);
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * TAU;
      const sh = leaf(x + Math.cos(a) * r * 0.18, y + Math.sin(a) * r * 0.18, r * 0.92, r * clamp(3.4 / n, 0.35, 0.8), a, 0.62);
      this.satin(sh, petals, a, { ...o, w });
    }
    this.knot(x, y, r * 0.24, centre, o);
    return this;
  }

  sprig(path: Shape, stem: Paint, leafC: Paint, o: StitchOpts & { leafLen?: number; every?: number } = {}): this {
    const w = o.w ?? 1.8;
    this.stem(path, stem, { ...o, w });
    const s = resample(path, o.every ?? 9);
    s.forEach((p, i) => {
      if (i === 0) return;
      const sd = i % 2 ? 1 : -1, L = (o.leafLen ?? 11) * (1 - (i / s.length) * 0.35);
      const a = Math.atan2(p.ty, p.tx) + sd * 0.85;
      this.satin(leaf(p.x, p.y, L, L * 0.45, a), leafC, a + 0.5, { ...o, w: w * 0.8 });
    });
    return this;
  }

  dot(x: number, y: number, r: number, c: Paint, angle = 0, o: StitchOpts = {}): this {
    return this.satin(ellipse(x, y, r, r, 0, 20), c, angle, o);
  }
}

/** Only the part of a recipe inside a box: for looking at a corner of something very large from very near. */
export const crop = (r: (e: Emb) => void, x0: number, y0: number, x1: number, y1: number): ((e: Emb) => void) => (e) => {
  r(e);
  const src = e.data.slice(0, e.n * STITCH_FLOATS), ops = e.ops, F = STITCH_FLOATS;
  e.n = 0;
  e.ops = [];
  const cut = (p: Shape): Shape => {
    // Sutherland and Hodgman, once for each side.
    let q = p;
    for (const [ax, lim, sg] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]] as const) {
      const out: Shape = [], n = q.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = (q[i * 2 + ax]! - lim) * sg, b = (q[j * 2 + ax]! - lim) * sg;
        if (a >= 0) out.push(q[i * 2]!, q[i * 2 + 1]!);
        if (a * b < 0) {
          const u = a / (a - b);
          out.push(q[i * 2]! + (q[j * 2]! - q[i * 2]!) * u, q[i * 2 + 1]! + (q[j * 2 + 1]! - q[i * 2 + 1]!) * u);
        }
      }
      q = out;
      if (!q.length) break;
    }
    return q;
  };
  for (const o of ops) {
    if (o.t === 'f') {
      const shape = cut(o.shape);
      if (shape.length >= 6) e.ops.push({ ...o, shape });
      continue;
    }
    const start = e.n;
    for (let i = o.start; i < o.start + o.count; i++) {
      const a = i * F, line = src[a + 5] === Kind.Thread, mx = line ? (src[a]! + src[a + 2]!) / 2 : src[a]!, my = line ? (src[a + 1]! + src[a + 3]!) / 2 : src[a + 1]!;
      if (mx < x0 || mx > x1 || my < y0 || my > y1) continue;
      e.data.set(src.subarray(a, a + F), e.n * F);
      e.n++;
    }
    if (e.n > start) e.ops.push({ t: 's', start, count: e.n - start });
  }
};

/** A recipe, stopped part-way: the first `k` of its stitches, sewn exactly where they will always be. */
export const unfinished = (r: (e: Emb) => void, k: number): ((e: Emb) => void) => (e) => {
  r(e);
  let left = Math.floor(e.n * k);
  e.ops = e.ops.filter((o) => {
    if (o.t === 'f') return left > 0;
    if (left <= 0) return false;
    o.count = Math.min(o.count, left);
    left -= o.count;
    return true;
  });
};
