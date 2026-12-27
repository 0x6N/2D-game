// Embroidered digits and words that pop out of the action.
import glyphs from '../assets/glyphs.json';
import type { Batch } from '../gfx/batch.ts';
import type { Atlas } from '../gfx/atlas.ts';
import { letter, type GlyphFont } from '../art/lettering.ts';
import type { Rgb } from '../core/color.ts';
import { b8, g8, r8 } from '../core/color.ts';
import { clamp, clamp01 } from '../core/math.ts';

export const FONT = glyphs as unknown as GlyphFont;
const SIZE = 40;

/** A telephone: everything on it is drawn at half the size. */
export const smallGlass = (): boolean => typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 480;
/** There, an outline that is right on a big screen sews the holes in a 4 shut. */
export const outline = (w: number): number => (smallGlass() ? w * 0.55 : w);

export const defineGlyphs = (a: Atlas): void => {
  for (const ch of '0123456789×+-.!?%') a.define(`g/${ch}`, (e) => letter(e, FONT, ch, 0, 0, { size: SIZE, color: 0xffffff, outline: 0x2a1822, outlineW: outline(2.7), angle: -0.35, w: 2.0, under: 0x2a1822 }));
};

interface Pop {
  text: string;
  x: number; y: number;
  vx: number; vy: number;
  t: number; life: number;
  size: number;
  color: Rgb;
  rot: number;
  punch: number;
  /** One of several the same. */
  of?: number;
  n?: number;
  /** What a pull came to: everything else keeps clear of it. */
  total?: boolean;
}

const WORD = 30;

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export class Numbers {
  private pops: Pop[] = [];
  /** How much larger than usual everything is written, on a small piece of glass. */
  big = 1;

  /** The same blow to several things in one place is said once, and how many times. */
  hit(amount: number, x: number, y: number, size: number, color: Rgb, o: Partial<Pop> = {}): void {
    const p = this.pops.find((q) => q.of === amount && q.t < 0.16 && Math.abs(q.x - x) < 90 && Math.abs(q.y - y) < 90);
    if (p) {
      p.n = (p.n ?? 1) + 1;
      p.text = `${amount}×${p.n}`;
      p.t = Math.min(p.t, 0.06);
      return;
    }
    this.add(String(amount), x, y, size, color, { ...o, of: amount });
  }

  add(text: string, x: number, y: number, size: number, color: Rgb, o: Partial<Pop> = {}): void {
    if (this.pops.length > 80) this.pops.shift();
    // Two big ones in the same place are none at all: the older moves up out of the way.
    if (size > 22) {
      const w = (textWidth(text, size / SIZE) + size) / 2;
      let top = y;
      for (const p of [...this.pops].reverse()) {
        if (p.size <= 22 || p.t > p.life * 0.8 || Math.abs(p.x - x) > w + textWidth(p.text, p.size / SIZE) / 2) continue;
        const need = (p.size + size) * 0.46;
        if (Math.abs(p.y - top) < need) p.y = top - need;
        top = Math.min(top, p.y);
      }
    }
    this.pops.push({ text, x, y, vx: 0, vy: -46, t: 0, life: 0.85, size, color, rot: 0, punch: 1, ...o });
  }
  /** Anything big near here has been read: off it goes. */
  quit(x: number, y: number, r: number, soon = 0.12): void {
    for (const p of this.pops) if (p.size > 22 && Math.abs(p.x - x) < r && Math.abs(p.y - y) < r) {
      p.life = Math.min(p.life, p.t + soon);
      p.vy = Math.min(p.vy, -160);
    }
  }
  clear(): void {
    this.pops.length = 0;
  }
  /** Where the latest total is, as it is being drawn: its middle, and how far it goes to either side. Nothing once it has begun to fade. */
  place(box: Box): { x: number; y: number; w: number; h: number } | null {
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]!;
      if (!p.total || p.t > p.life * 0.9) continue;
      const z = p.size * this.big, w = textWidth(p.text, z / SIZE) / 2, h = z * 0.44;
      return { x: clamp(p.x, box.x0 + w, Math.max(box.x0 + w, box.x1 - w)), y: clamp(p.y, box.y0 + z * 0.5, box.y1 - z * 0.5), w, h };
    }
    return null;
  }
  update(dt: number): void {
    for (const p of this.pops) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy *= Math.exp(-4 * dt);
      p.vx *= Math.exp(-4 * dt);
    }
    if (this.pops.length) this.pops = this.pops.filter((p) => p.t < p.life);
  }

  /** `box`: how much of the world is on show, clear of what lies along the edges. The big ones stay inside it. */
  draw(b: Batch, box?: Box): void {
    for (const p of this.pops) {
      const u = p.t / p.life;
      const inK = clamp01(p.t / 0.09), over = 1 + p.punch * 0.55 * Math.max(0, 1 - p.t / 0.16);
      const s = ((p.size * this.big) / SIZE) * (0.55 + 0.45 * inK) * over;
      const a = u > 0.72 ? 1 - (u - 0.72) / 0.28 : 1;
      let x = p.x, y = p.y;
      if (box && p.size > 22) {
        const w = textWidth(p.text, s) / 2;
        x = clamp(x, box.x0 + w, Math.max(box.x0 + w, box.x1 - w));
        y = clamp(y, box.y0 + p.size * this.big * 0.5, box.y1 - p.size * this.big * 0.5);
      }
      drawText(b, p.text, x, y, s, p.color, a, p.rot);
    }
  }
}

/** Centred text from single-glyph sprites. `s` scales the baked size. */
export const drawText = (b: Batch, text: string, x: number, y: number, s: number, color: Rgb, a = 1, rot = 0, glow = 0): void => {
  let w = 0;
  for (const ch of text) w += (FONT.g[ch]?.a ?? WORD) * 0.01 * SIZE * s * 0.96;
  let cx = -w / 2;
  const c = Math.cos(rot), n = Math.sin(rot);
  const R = r8(color) / 255, G = g8(color) / 255, B = b8(color) / 255;
  for (const ch of text) {
    const g = FONT.g[ch];
    if (g && b.atlas.has(`g/${ch}`)) b.draw(`g/${ch}`, x + cx * c, y + cx * n, { sx: s, rot, r: R, g: G, b: B, a, glow });
    cx += (g?.a ?? WORD) * 0.01 * SIZE * s * 0.96;
  }
};
export const textWidth = (text: string, s: number): number => {
  let w = 0;
  for (const ch of text) w += (FONT.g[ch]?.a ?? WORD) * 0.01 * SIZE * s * 0.96;
  return w;
};
