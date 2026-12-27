// How a creature, prop or shot looks. Art lives apart from behaviour so the simulation stays headless.
import type { Rgb } from '../../core/color.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import type { Rig } from '../../view/rigs.ts';
import type { Enemy, Prop, Shot } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';

export interface CreatureArt {
  id: string;
  /** Thread colours it unravels into. */
  colors: Rgb[];
  /** Atlas recipes, keyed by full name, by convention `<id>/<part>`. */
  recipes: Record<string, Recipe>;
  /** Poses the baked parts each frame. `g` is centred on the creature's feet-ish position; -y is up. */
  rig: (g: Rig, e: Enemy, t: number, w: World) => void;
  /** Blob shadow multiplier; 0 for none. */
  shadow?: number;
}
export interface PropArt {
  id: string;
  recipes: Record<string, Recipe>;
  draw: (g: Rig, p: Prop, t: number, w: World) => void;
  shadow?: number;
  /** Optional light: radius, colour, strength */
  light?: [radius: number, color: Rgb, k: number];
}
export interface ShotArt {
  kind: string;
  recipe: Recipe;
  /** 'aim' points along its flight, 'spin' tumbles. */
  turn: 'aim' | 'spin' | 'none';
  /** World radius the recipe was drawn at. */
  r: number;
}
/** Ground hazards by `kind`, drawn on the cloth beneath everyone. */
export interface HazardArt {
  kind: string;
  recipes: Record<string, Recipe>;
  draw: (g: Rig, h: import('../../sim/types.ts').Hazard, t: number, w: World) => void;
}
export interface ArtPack {
  creatures?: CreatureArt[];
  props?: PropArt[];
  shots?: ShotArt[];
  hazards?: HazardArt[];
  /** Anything else to register with the atlas. */
  extra?: Record<string, Recipe>;
}
