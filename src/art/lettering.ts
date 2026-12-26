// Embroidered lettering: font outlines become satin-stitched shapes, so words in the world are made
// of thread like everything else.
import type { Emb, Paint, StitchOpts } from './emb.ts';
import { type Shape } from './shape.ts';

export interface GlyphFont {
  name: string;
  asc: number;
  desc: number;
  g: Record<string, { a: number; c: number[][] }>;
  k: Record<string, number>;
}

export interface LetterOpts extends StitchOpts {
  /** Cap size: em height in world units. */
  size: number;
  color: Paint;
  /** Back-stitched outline. */
  outline?: Paint | null;
  outlineW?: number;
  /** Thread direction. */
  angle?: number;
  align?: 'left' | 'center' | 'right';
  tracking?: number;
  /** Padding stitches underneath to give loft. */
  under?: Paint | null;
}

export const measure = (f: GlyphFont, s: string, size: number, tracking = 0): number => {
  let w = 0;
  for (let i = 0; i < s.length; i++) {
    const g = f.g[s[i]!];
    w += g ? g.a : 32;
    if (i + 1 < s.length) w += (f.k[s[i]! + s[i + 1]!] ?? 0) + tracking;
  }
  return (w * size) / 100;
};

export const layout = (f: GlyphFont, s: string, x: number, y: number, size: number, align: 'left' | 'center' | 'right' = 'left', tracking = 0): { ch: string; shapes: Shape[]; x: number }[] => {
  const k = size / 100, w = measure(f, s, size, tracking);
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const out: { ch: string; shapes: Shape[]; x: number }[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!, g = f.g[ch];
    if (g) {
      out.push({ ch, x: cx, shapes: g.c.map((c) => {
        const r: Shape = new Array(c.length);
        for (let j = 0; j < c.length; j += 2) {
          r[j] = cx + c[j]! * k;
          r[j + 1] = y + c[j + 1]! * k;
        }
        return r;
      }) });
      cx += g.a * k;
    } else cx += 32 * k;
    if (i + 1 < s.length) cx += ((f.k[ch + s[i + 1]!] ?? 0) + tracking) * k;
  }
  return out;
};

export const letter = (e: Emb, f: GlyphFont, s: string, x: number, y: number, o: LetterOpts): void => {
  const w = o.w ?? Math.max(1.1, o.size * 0.045);
  for (const g of layout(f, s, x, y, o.size, o.align, o.tracking)) {
    if (!g.shapes.length) continue;
    if (o.under) e.satin(g.shapes, o.under, (o.angle ?? 0) + Math.PI / 2, { ...o, w: w * 1.1, spacing: w * 1.6, shadow: 0.7 });
    e.satin(g.shapes, o.color, o.angle ?? 0, { gloss: 0.75, len: w * 26, ...o, w });
    if (o.outline !== undefined && o.outline !== null) for (const sh of g.shapes) e.stem(sh, o.outline, { w: o.outlineW ?? w * 0.95, closed: true, shadow: 0.5 });
  }
};
