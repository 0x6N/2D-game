// Every registry in one place.
import type { EnemyDef } from '../sim/ents.ts';
import type { PatchDef } from '../run/types.ts';
import type { RoomSource } from '../run/rooms.ts';
import { GARDEN } from './enemies/garden.ts';
import { STARTER } from './patches/starter.ts';
import { LAYOUTS } from './layouts.ts';

export const ENEMIES = new Map<string, EnemyDef>();
for (const e of [...GARDEN]) ENEMIES.set(e.id, e);

export const PATCHES = new Map<string, PatchDef>();
for (const p of [...STARTER]) PATCHES.set(p.id, p);

export const GARDEN_ROOMS: RoomSource = {
  biome: 'garden', layouts: LAYOUTS, defs: ENEMIES, elites: ['snippet', 'pincushion', 'thimble'],
  roster: [
    { id: 'lint', weight: 5, from: 0 },
    { id: 'moth', weight: 2.4, from: 0 },
    { id: 'snippet', weight: 2, from: 1, max: 2 },
    { id: 'pincushion', weight: 1.6, from: 1, max: 2 },
    { id: 'thimble', weight: 1.2, from: 2, max: 1 },
  ],
};
