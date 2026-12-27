// All art packs, merged into lookups the view can use.
import type { ArtPack, CreatureArt, HazardArt, PropArt, ShotArt } from './types.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import { GARDEN_ART } from '../fray.ts';
import { SCARECROW_ART } from './scarecrow.ts';
import { BOX_ART } from '../box.ts';

const PACKS: ArtPack[] = [GARDEN_ART, SCARECROW_ART, BOX_ART];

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
