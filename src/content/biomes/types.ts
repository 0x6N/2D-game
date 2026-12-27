import type { World } from '../../sim/world.ts';
import type { EnemyDef, PropDef } from '../../sim/ents.ts';
import type { FloorPalette } from '../../art/floors.ts';
import type { Mood } from '../../gfx/renderer.ts';
import type { Layout } from '../layouts.ts';
import type { RoomSpec, Roster } from '../../run/rooms.ts';
import type { Rng } from '../../core/rng.ts';

export type BiomeId = 'garden' | 'harbour' | 'theatre' | 'kitchen';

export interface BiomeDef {
  id: BiomeId;
  name: string;
  band: 0 | 1 | 2 | 3;
  floor: FloorPalette;
  mood: Mood;
  /** Creatures that belong here. Difficulty runs 0..5 in the garden up to about 15..20 in the kitchen. */
  enemies: EnemyDef[];
  props: PropDef[];
  roster: Roster[];
  /** Ids that may appear as the elite in a Snarl. */
  elites: string[];
  /** Places furniture on the X spots of a layout and sets up anything biome-wide (tides, spotlights...). */
  furnish: (w: World, spec: RoomSpec, rng: Rng) => void;
  layouts?: Layout[];
  music: string;
  /** Sprites that sprout around a mended tear; default is garden flowers. */
  blooms?: string[];
}

export interface BossDef {
  id: string;
  /** What was said. Shown as the title, in quotes. */
  saying: string;
  band: 0 | 1 | 2 | 3 | 4;
  mask: string[];
  start: { x: number; y: number };
  enemies: EnemyDef[];
  props?: PropDef[];
  floor?: FloorPalette;
  mood?: Mood;
  music: string;
  /** Places the boss and scenery. Must set w.boss = { name, hp, max, phase } and keep hp current. */
  setup: (w: World, d: number) => void;
  /** Optional overseer: adds, phase changes. The room is won when w.clear() is called. */
  script: (w: World, d: number) => Generator<void, void, void>;
  /** Things it says as phases turn; shown as captions. Lines from the quarrel. */
  lines: string[];
}

export interface RuleDef {
  id: string;
  name: string;
  /** One line shown on the map card. */
  text: string;
  /** Bands it may appear in. */
  bands: number[];
  weight: number;
  start?: (w: World, spec: RoomSpec) => void;
  tick?: (w: World, dt: number) => void;
  /** Reward multiplier for buttons. */
  pay?: number;
}
