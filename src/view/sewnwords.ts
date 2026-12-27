// Big letters sewn (or pencilled, or unpicked) on the last square, by either hand.
import type { Atlas } from '../gfx/atlas.ts';
import type { Batch, DrawOpts } from '../gfx/batch.ts';
import type { Emb } from '../art/emb.ts';
import { letter, layout, measure } from '../art/lettering.ts';
import * as S from '../art/shape.ts';
import { FONT } from './numbers.ts';
import { mix } from '../core/color.ts';

/** Size the letters are drawn at in the last square itself. */
export const BIG = 98;
/** Nell's hand is smaller and neater. */
export const HERS = 62;
export const ROW_Y = [-268, -134, 0, 134, 268] as const;
export const LEFT = -528, RIGHT = 528;

/** Blue-grey working thread, whatever was on the machine. */
export const SLATE = 0x56657f, SLATE_DARK = 0x33405a;
const RED = 0xd2332e, RED_DARK = 0x7d1a1e;

/** sewn = Pocket's red satin; pencil = still to do; holes = unpicked; hers = Nell's firm backstitch. */
export type Look = 'sewn' | 'pencil' | 'holes' | 'hers';
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ’?';

const outline = (ch: string, size: number): S.Shape[] => layout(FONT, ch, 0, size * 0.355, size, 'center').flatMap((g) => g.shapes);

export const defineWords = (a: Atlas): void => {
  for (const ch of CHARS) {
    a.define(`lt/sewn/${ch}`, (e) => letter(e, FONT, ch, 0, BIG * 0.355, { size: BIG, color: RED, outline: RED_DARK, under: RED_DARK, align: 'center', angle: -0.35, w: 2.9, outlineW: 2.9 }));
    a.define(`lt/pencil/${ch}`, (e) => {
      for (const s of outline(ch, BIG)) e.back(s, (_x, _y, r) => mix(0x8d9ab4, 0xb3bccd, r), { w: 1.7, len: 5, closed: true, shadow: 0.12, lift: 0.3, gloss: 0 });
    });
    a.define(`lt/holes/${ch}`, (e) => pricked(e, outline(ch, BIG)));
    a.define(`lt/hers/${ch}`, (e) => {
      const o = outline(ch, HERS);
      e.satin(o, (_x, _y, r) => mix(SLATE, 0x6b7a94, r * 0.6), -0.35, { w: 2, gloss: 0.4, len: 40 });
      for (const s of o) e.back(s, SLATE_DARK, { w: 2.1, len: 6, closed: true, shadow: 0.5 });
    });
  }
  // Where one length of thread ran out and another begins: two ends, not quite hidden.
  a.define(`lt/hers/${JOIN}`, (e) => {
    e.stem(S.curve(S.pts(-7, 5, -2, 1.5, 4, 3.4, 9, -0.6)), SLATE, { w: 2.1, len: 5 });
    e.stem(S.curve(S.pts(-5, -1.4, 1, 3.2, 6, 0.8)), mix(SLATE, 0x8a97ad, 0.5), { w: 2, len: 5 });
    e.stem(S.curve(S.pts(4, 3, 9, 8.4, 11.6, 14)), SLATE, { w: 1.5, len: 4 });
    e.stem(S.curve(S.pts(-4, 2, -8.4, 8, -7.6, 13)), mix(SLATE, 0x8a97ad, 0.5), { w: 1.4, len: 4 });
  });
  // What she marks things with, when they want seeing to.
  a.define(`lt/hers/${STOP}`, (e) => void e.line(-4.6, 0.8, 4.6, -0.8, RED, { w: 3.6, shadow: 0.8, gloss: 0.8 }));
};

/** Needle holes, a little stretched, where something has been sewn and unpicked many times. */
const pricked = (e: Emb, shapes: S.Shape[]): void => {
  for (const s of shapes) for (const p of S.resample(s, 7.5, true)) {
    const x = p.x + (e.rnd() - 0.5) * 1.6, y = p.y + (e.rnd() - 0.5) * 1.6;
    e.knot(x, y, 1.5, 0xfffaf0, { shadow: 0.2, lift: 0.4 });
    e.knot(x, y, 0.95, 0x8a7f78, { shadow: 0, lift: 0.1 });
  }
};

export interface Glyph {
  ch: string;
  x: number;
  /** Off the line, and off the straight. */
  y?: number;
  rot?: number;
}
const JOIN = '~', STOP = '.';
/** Letter centres for a word, left- or right-aligned at x. Spaces are skipped. */
export const spell = (word: string, x: number, size: number, align: 'left' | 'right' | 'center' = 'left'): Glyph[] => {
  const w = measure(FONT, word, size), x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2, out: Glyph[] = [];
  for (const g of layout(FONT, word, x0, 0, size)) out.push({ ch: g.ch, x: g.x + ((FONT.g[g.ch]?.a ?? 0) * size) / 200 });
  return out;
};
/**
 * One of Nell's answers, the way she actually sewed it. The box notices all of this (text/hub_b.ts: inch.no, reel.cant, inch.gap, reel.stop):
 * NO slopes, by two degrees; she ran out of thread after the C of I CAN'T, and went and found some more; the space in I'M FINE is an inch and
 * a quarter where the last one was a half; and there is one stitch after it, in the red.
 */
export const spellHers = (word: string): Glyph[] => {
  const out: Glyph[] = spell(word, RIGHT, HERS, 'right');
  if (word === 'NO') {
    const t = -0.042, mid = (out[0]!.x + out[1]!.x) / 2;
    for (const g of out) [g.rot, g.y] = [t, (g.x - mid) * t * 1.6];
  } else if (word === 'I’M FINE') {
    for (const g of out) g.x -= 24;
    for (const g of out.slice(0, 3)) g.x -= 34;
    out.push({ ch: STOP, x: RIGHT - 6, y: HERS * 0.31, rot: 0 });
  } else if (word === 'I CAN’T') out.splice(2, 0, { ch: JOIN, x: (out[1]!.x + out[2]!.x) / 2, y: HERS * 0.27 });
  return out;
};
export const wordWidth = (word: string, size: number): number => measure(FONT, word, size);

export const drawLetter = (b: Batch, look: Look, ch: string, x: number, y: number, o?: DrawOpts): void => {
  const n = `lt/${look}/${ch}`;
  if (b.atlas.has(n)) b.draw(n, x, y, o);
};
export const drawWord = (b: Batch, look: Look, word: string, x: number, y: number, k = 1, align: 'left' | 'right' | 'center' = 'left', o?: DrawOpts): void => {
  for (const g of spell(word, 0, (look === 'hers' ? HERS : BIG) * k, align)) drawLetter(b, look, g.ch, x + g.x, y, { ...o, sx: k * (o?.sx ?? 1) });
};

/** The whole correspondence so far, small, for the last square of the map. `y` is the middle of the square. */
export const sewLast = (words: readonly string[], answers: readonly string[], y: number, bird = false) => (e: Emb): void => {
  const k = 0.162;
  words.forEach((w, i) => {
    // Afterwards there is only her name, and what the two of them sewed beside it.
    if (bird && i > 0) return;
    const ry = y + ROW_Y[i]! * k + BIG * k * 0.355;
    if (i > 0 || words.length > 1) letter(e, FONT, w, LEFT * k, ry, { size: BIG * k, color: RED, outline: RED_DARK, outlineW: 0.9, align: 'left', angle: -0.35, w: 1 });
    const a = bird ? undefined : answers[i];
    if (a) letter(e, FONT, a.replace('M F', 'M  F'), RIGHT * k, ry, { size: HERS * k * 1.15, color: SLATE, outline: SLATE_DARK, outlineW: 0.8, align: 'right', angle: -0.35, w: 0.9 });
  });
};
