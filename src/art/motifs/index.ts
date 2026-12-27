// A little picture for every memory and every keepsake. Each one is a recipe drawn inside a box about 180 across,
// centred on (0,0). In a room it sews itself into the mended floor; in the tin it is looked at.
import type { Recipe } from '../../gfx/atlas.ts';
import type { Atlas } from '../../gfx/atlas.ts';
import { unfinished } from '../emb.ts';

export const MOTIFS: Record<string, Recipe> = {};
export const addMotifs = (m: Record<string, Recipe>): void => void Object.assign(MOTIFS, m);

/** How many stages a picture is sewn in. */
export const STAGES = 5;
/** Registers one picture's stages with the atlas; returns false if nobody has drawn it. */
export const defineMotif = (a: Atlas, id: string): boolean => {
  const r = MOTIFS[id];
  if (!r) return false;
  for (let i = 1; i <= STAGES; i++) a.define(`motif/${id}/${i}`, unfinished(r, i / STAGES));
  return true;
};
