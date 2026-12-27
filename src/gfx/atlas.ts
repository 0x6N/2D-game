// Sprite atlas. Recipes are baked on demand into layers of a texture array (albedo + normal/gloss),
// so every sprite in the game can be drawn in a single instanced call and still be lit per-pixel.
import { Emb } from '../art/emb.ts';
import { hashString } from '../core/rng.ts';
import type { GL } from './gl.ts';
import type { StitchRenderer } from './stitchgl.ts';

export interface Sprite {
  name: string;
  layer: number;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  /** World-space rectangle relative to the recipe's origin (the pivot). */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export type Recipe = (e: Emb) => void;

const PAD = 3;

export class Atlas {
  readonly size: number;
  readonly layers: number;
  readonly albedo: WebGLTexture;
  readonly normal: WebGLTexture;
  private readonly fbo: WebGLFramebuffer;
  private readonly sprites = new Map<string, Sprite>();
  private readonly recipes = new Map<string, { r: Recipe; ppu: number }>();
  private shelves: { layer: number; y: number; h: number; x: number }[] = [];
  private top: number[] = [0];
  private dirty = false;
  stitches = 0;

  constructor(private readonly gl: GL, private readonly sr: StitchRenderer, readonly ppu: number, size = 2048, layers = 4) {
    this.size = Math.min(size, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);
    this.layers = layers;
    const mk = (): WebGLTexture => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 6, gl.RGBA8, this.size, this.size, layers);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.albedo = mk();
    this.normal = mk();
    this.fbo = gl.createFramebuffer()!;
  }

  /** Registers a recipe; it is stitched the first time it is needed. */
  define(name: string, r: Recipe, scale = 1): void {
    this.recipes.set(name, { r, ppu: this.ppu * scale });
  }
  has(name: string): boolean {
    return this.recipes.has(name);
  }
  names(): string[] {
    return [...this.recipes.keys()];
  }

  get(name: string): Sprite {
    const s = this.sprites.get(name);
    if (s) return s;
    const q = this.recipes.get(name);
    if (!q) throw new Error(`No sprite recipe named "${name}"`);
    return this.bake(name, q.r, q.ppu);
  }

  private bake(name: string, r: Recipe, ppu: number): Sprite {
    const e = new Emb(hashString(name) & 0xffff);
    r(e);
    this.stitches += e.n;
    const b = embBounds(e);
    const m = 4 + 1 / ppu;
    b.x0 -= m;
    b.y0 -= m;
    b.x1 += m;
    b.y1 += m;
    let k = ppu;
    const lim = this.size - PAD * 2;
    k = Math.min(k, lim / (b.x1 - b.x0), lim / (b.y1 - b.y0));
    const w = Math.ceil((b.x1 - b.x0) * k), h = Math.ceil((b.y1 - b.y0) * k);
    const at = this.place(w + PAD * 2, h + PAD * 2);
    const x = at.x + PAD, y = at.y + PAD;
    const gl = this.gl;
    // Sprites are often first needed half-way through a frame: put everything back as it was.
    const was = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null, vp = gl.getParameter(gl.VIEWPORT) as Int32Array;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.albedo, 0, at.layer);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, this.normal, 0, at.layer);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(x, y, w, h);
    gl.enable(gl.SCISSOR_TEST);
    // The space may have been used before a reset: clear it, margins and all, since blurred shadows read past the edge.
    gl.scissor(at.x, at.y, w + PAD * 2, h + PAD * 2);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.scissor(x, y, w, h);
    this.sr.draw(e, { x0: b.x0, y0: b.y0, x1: b.x0 + w / k, y1: b.y0 + h / k, ppu: k });
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, was);
    gl.viewport(vp[0]!, vp[1]!, vp[2]!, vp[3]!);
    const S = this.size;
    const s: Sprite = { name, layer: at.layer, u0: x / S, v0: y / S, u1: (x + w) / S, v1: (y + h) / S, x0: b.x0, y0: b.y0, x1: b.x0 + w / k, y1: b.y0 + h / k };
    this.sprites.set(name, s);
    this.dirty = true;
    return s;
  }

  private place(w: number, h: number): { layer: number; x: number; y: number } {
    let best: (typeof this.shelves)[number] | null = null;
    for (const s of this.shelves) if (s.h >= h && s.h <= h * 1.35 + 8 && s.x + w <= this.size && (!best || s.h < best.h)) best = s;
    if (!best) {
      let layer = this.top.findIndex((y) => y + h <= this.size);
      if (layer < 0) {
        if (this.top.length >= this.layers) {
          // Out of cloth. Start again: whatever is still wanted is sewn again the next time it is drawn.
          this.reset();
          layer = 0;
        } else {
          layer = this.top.length;
          this.top.push(0);
        }
      }
      best = { layer, y: this.top[layer]!, h, x: 0 };
      this.top[layer]! += h;
      this.shelves.push(best);
    }
    const r = { layer: best.layer, x: best.x, y: best.y };
    best.x += w;
    return r;
  }

  /** Forgets every baked sprite (the recipes stay). */
  reset(): void {
    this.sprites.clear();
    this.shelves = [];
    this.top = [0];
    this.resets++;
  }
  /** Forgets one sprite, so that a new recipe under the same name takes effect. */
  forget(name: string): void {
    this.sprites.delete(name);
  }
  recipe(name: string): { r: Recipe; ppu: number } | undefined {
    return this.recipes.get(name);
  }
  /** Share of all the room there is that has been used. */
  get fill(): number {
    let a = 0;
    for (const y of this.top) a += y / this.size;
    return a / this.layers;
  }
  resets = 0;

  /** Stitches sprites ahead of time, so nothing hitches when it first appears. `match` tests names. */
  warm(match: (name: string) => boolean, budget = Infinity): number {
    let n = 0;
    for (const [k, q] of this.recipes) if (!this.sprites.has(k) && match(k)) {
      if (n >= budget) break;
      this.bake(k, q.r, q.ppu);
      n++;
    }
    return n;
  }

  /** Must run before drawing if anything new was baked. */
  sync(): void {
    if (!this.dirty) return;
    this.dirty = false;
    const gl = this.gl;
    for (const t of [this.albedo, this.normal]) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
  }

  get usage(): string {
    return this.top.map((y) => `${Math.round((y / this.size) * 100)}%`).join(' ');
  }
}

export const embBounds = (e: Emb): { x0: number; y0: number; x1: number; y1: number } => {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const put = (x: number, y: number, r: number): void => {
    b.x0 = Math.min(b.x0, x - r);
    b.y0 = Math.min(b.y0, y - r);
    b.x1 = Math.max(b.x1, x + r);
    b.y1 = Math.max(b.y1, y + r);
  };
  for (let i = 0; i < e.n; i++) {
    const o = i * 12, d = e.data;
    if (d[o + 5] === 0) {
      put(d[o]!, d[o + 1]!, d[o + 4]! * 0.7);
      put(d[o + 2]!, d[o + 3]!, d[o + 4]! * 0.7);
    } else put(d[o]!, d[o + 1]!, d[o + 2]! * 1.2);
  }
  for (const op of e.ops) if (op.t === 'f') for (let i = 0; i < op.shape.length; i += 2) put(op.shape[i]!, op.shape[i + 1]!, 1);
  if (b.x0 === Infinity) return { x0: 0, y0: 0, x1: 1, y1: 1 };
  return b;
};
