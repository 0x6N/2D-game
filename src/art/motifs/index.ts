// A little picture for every memory and every keepsake. Each one is a recipe drawn inside a box about 180 across,
// centred on (0,0). In a room it sews itself into the mended floor; in the tin it is looked at.
import type { Recipe } from '../../gfx/atlas.ts';
import type { Atlas } from '../../gfx/atlas.ts';
import { Emb, unfinished } from '../emb.ts';
import { hashString } from '../../core/rng.ts';
import { GARDEN_A } from './garden_a.ts';
import { GARDEN_B } from './garden_b.ts';
import { HARBOUR_A } from './harbour_a.ts';
import { HARBOUR_B } from './harbour_b.ts';
import { THEATRE_A } from './theatre_a.ts';
import { THEATRE_B } from './theatre_b.ts';
import { KITCHEN_A } from './kitchen_a.ts';
import { KITCHEN_B } from './kitchen_b.ts';
import { KEEPSAKES_A } from './keepsakes_a.ts';
import { KEEPSAKES_B } from './keepsakes_b.ts';

export const MOTIFS: Record<string, Recipe> = { ...GARDEN_A, ...GARDEN_B, ...HARBOUR_A, ...HARBOUR_B, ...THEATRE_A, ...THEATRE_B, ...KITCHEN_A, ...KITCHEN_B, ...KEEPSAKES_A, ...KEEPSAKES_B };

/** How many stages a picture is sewn in. */
export const STAGES = 5;
/** Registers one picture's stages with the atlas; returns false if nobody has drawn it. */
export const defineMotif = (a: Atlas, id: string): boolean => {
  const r = MOTIFS[id];
  if (!r) return false;
  // The atlas shakes its hand differently for every sprite name. One picture is one piece of sewing, so all of its stages share a hand.
  const sewn: Recipe = (e) => {
    const own = new Emb(hashString(`motif/${id}`) & 0xffff);
    r(own);
    e.data = own.data;
    e.n = own.n;
    e.ops = own.ops;
  };
  for (let i = 1; i <= STAGES; i++) a.define(`motif/${id}/${i}`, unfinished(sewn, i / STAGES));
  return true;
};
