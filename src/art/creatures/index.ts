// All art packs, merged into lookups the view can use.
import type { ArtPack, CreatureArt, HazardArt, PropArt, ShotArt } from './types.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import { GARDEN_ART } from '../fray.ts';
import { SCARECROW_ART } from './scarecrow.ts';
import { BOX_ART } from '../box.ts';
import { GARDEN_MORE_ART } from './garden_more.ts';
import { HARBOUR_ART } from './harbour.ts';
import { THEATRE_ART } from './theatre.ts';
import { KITCHEN_ART } from './kitchen.ts';
import { SMOTHER_ART } from './smother.ts';
import { PUPPETEER_ART } from './puppeteer.ts';
import { SHEARS_ART } from './shears.ts';
import { RULE_ART } from '../rules.ts';
import { LETTER_ART } from '../letters.ts';
import { NELL_RECIPES, STORY_RECIPES } from '../nell.ts';

const PACKS: ArtPack[] = [GARDEN_ART, GARDEN_MORE_ART, SCARECROW_ART, BOX_ART, HARBOUR_ART, SMOTHER_ART, THEATRE_ART, PUPPETEER_ART, KITCHEN_ART, SHEARS_ART, RULE_ART, LETTER_ART, { extra: { ...NELL_RECIPES, ...STORY_RECIPES } }];

export const CREATURE_ART = new Map<string, CreatureArt>();
export const PROP_ART = new Map<string, PropArt>();
export const SHOT_ART = new Map<string, ShotArt>();
export const HAZARD_ART = new Map<string, HazardArt>();
export const ART_RECIPES: Record<string, Recipe> = {};

export const addPack = (p: ArtPack): void => {
  for (const c of p.creatures ?? []) {
    CREATURE_ART.set(c.id, c);
    Object.assign(ART_RECIPES, c.recipes);
  }
  for (const c of p.props ?? []) {
    PROP_ART.set(c.id, c);
    Object.assign(ART_RECIPES, c.recipes);
  }
  for (const c of p.shots ?? []) {
    SHOT_ART.set(c.kind, c);
    ART_RECIPES[`shot/${c.kind}`] = c.recipe;
  }
  for (const c of p.hazards ?? []) {
    HAZARD_ART.set(c.kind, c);
    Object.assign(ART_RECIPES, c.recipes);
  }
  Object.assign(ART_RECIPES, p.extra ?? {});
};
for (const p of PACKS) addPack(p);

const PLACES: Record<string, ArtPack[]> = {
  garden: [GARDEN_ART, GARDEN_MORE_ART], harbour: [HARBOUR_ART], theatre: [THEATRE_ART], kitchen: [KITCHEN_ART], rule: [RULE_ART],
  scarecrow: [SCARECROW_ART], smother: [SMOTHER_ART], puppeteer: [PUPPETEER_ART], shears: [SHEARS_ART], nell: [{ extra: NELL_RECIPES }],
};
/**
 * Names of the sprites a place may need besides its creatures and furniture (hazards, shots, effects), so they can be
 * sewn before the lights go up instead of in the middle of a fight. `all` adds the creatures and furniture too: bosses.
 */
export const spritesOf = (place: string, all = false): string[] => {
  const out: string[] = [];
  for (const p of PLACES[place] ?? []) {
    for (const h of p.hazards ?? []) out.push(...Object.keys(h.recipes));
    for (const s of p.shots ?? []) out.push(`shot/${s.kind}`);
    out.push(...Object.keys(p.extra ?? {}));
    if (all) for (const c of [...(p.creatures ?? []), ...(p.props ?? [])]) out.push(...Object.keys(c.recipes));
  }
  return out;
};
