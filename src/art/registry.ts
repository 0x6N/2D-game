// Registers every sprite recipe with the atlas. Nothing is stitched until first use.
import type { Atlas } from '../gfx/atlas.ts';
import { dollArm, dollBody, dollHead, dollKnot, dollLeg, dollNeedle } from './doll.ts';
import { ART_RECIPES } from './creatures/index.ts';
import { defineGlyphs, outline, FONT } from '../view/numbers.ts';
import { PATTERNS } from '../sim/patterns.ts';
import { letter } from './lettering.ts';
import * as S from './shape.ts';
import { mix } from '../core/color.ts';
import { defineWords } from '../view/sewnwords.ts';
import { defineFigures } from './figures.ts';
import { defineKeepsakes } from './places/keepsake.ts';
import { defineStall } from './places/stall.ts';
import { TEA_ART } from './places/tea.ts';
import { NEAR } from './places/tea_tables.ts';

export const CRY = 'WHIPSTITCH', CRY_SIZE = 66;

export const registerArt = (a: Atlas): void => {
  // Twice over: once at playing size, once closely enough sewn to be looked at with a face full of screen.
  for (const [set, k] of [['doll', 1], ['dollL', 3.2]] as const) {
    a.define(`${set}/head`, (e) => dollHead(e), k);
    a.define(`${set}/headB`, (e) => dollHead(e, true), k);
    a.define(`${set}/knot`, dollKnot, k);
    a.define(`${set}/body`, (e) => dollBody(e), k);
    a.define(`${set}/bodyB`, (e) => dollBody(e, true), k);
    a.define(`${set}/arm`, dollArm, k);
    a.define(`${set}/leg`, dollLeg, k);
    a.define(`${set}/needle`, dollNeedle, k);
  }
  for (const [k, r] of Object.entries(ART_RECIPES)) a.define(k, r);
  const fl = (c1: number, c2: number, n: number) => (e: import('./emb.ts').Emb): void => {
    e.satin(S.leaf(2, 4, 13, 6, 0.9), 0x6f9450, 1.4, { w: 1.6 });
    e.satin(S.leaf(-2, 4, 12, 6, 2.3), 0x86a866, 1.9, { w: 1.6 });
    e.flower(0, 0, 11.5, (x, y, r) => mix(c1, c2, Math.min(1, Math.hypot(x, y) / 13 + (r - 0.5) * 0.3)), 0xf0c24a, n, { w: 1.9, gloss: 0.7 });
  };
  a.define('deco/flowerA', fl(0xf7d9c8, 0xd9574e, 6));
  a.define('deco/flowerB', fl(0xfff3cf, 0xe9a93c, 5));
  a.define('deco/flowerC', fl(0xe7e0f5, 0x7f8fd0, 7));
  a.define('deco/leafs', (e) => void e.sprig(S.curve(S.pts(-12, 6, -2, 1, 12, -7)), 0x5f8a48, 0x86b05e, { leafLen: 11, every: 7, w: 1.8 }));
  a.define('deco/eyelet', (e) => {
    e.satinPath(S.ellipse(0, 0, 4.4, 4.4), 3, 0xcfe6f5, { w: 1.3, closed: true, gloss: 0.9 });
    e.satin(S.ellipse(0, 0, 3, 3), 0x1b1530, 0, { w: 1.2, shadow: 0 });
  });
  a.define('deco/eyeletOn', (e) => {
    e.satinPath(S.ellipse(0, 0, 4.4, 4.4), 3, 0xe9b44c, { w: 1.3, closed: true, gloss: 0.9 });
    e.knot(0, 0, 3, 0xd2332e);
  });
  defineGlyphs(a);
  defineWords(a);
  defineFigures(a);
  defineKeepsakes(a);
  defineStall(a);
  for (const [name, r, k] of TEA_ART) a.define(name, r, k);
  for (const [p, r] of Object.entries(NEAR)) a.define(`tea/${p}/by`, r, 0.5);
  // The name of the game, a letter at a time, for whoever finishes with the stitch it is named after.
  for (const ch of new Set(CRY)) a.define(`cry/${ch}`, (e) => letter(e, FONT, ch, 0, CRY_SIZE * 0.355, { size: CRY_SIZE, color: 0xd2332e, outline: 0x7d1a1e, under: 0x7d1a1e, align: 'center', angle: -0.35, w: 2.5, outlineW: 2.6 }));
  a.define('w/nearly', (e) => letter(e, FONT, 'nearly', 0, 0, { size: 27, color: 0xe6dff0, outline: 0x2a1822, align: 'center', w: 1.7, outlineW: outline(1.9), shadow: 0.5 }));
  for (const p of Object.values(PATTERNS)) a.define(`w/${p.id}`, (e) => letter(e, FONT, p.name, 0, 0, { size: 27, color: 0xf6ead2, outline: 0x2a1822, outlineW: outline(2.4), angle: -0.35, w: 1.5, under: 0x2a1822, align: 'center' }));
};
