// Every registry in one place.
import type { EnemyDef, PropDef } from '../sim/ents.ts';
import type { PatchDef } from '../run/types.ts';
import type { RoomSource } from '../run/rooms.ts';
import type { BiomeDef, BiomeId, BossDef, RuleDef } from './biomes/types.ts';
import { STARTER } from './patches/starter.ts';
import { COTTON } from './patches/cotton.ts';
import { DENIM } from './patches/denim.ts';
import { SILK } from './patches/silk.ts';
import { VELVET } from './patches/velvet.ts';
import { WOOL } from './patches/wool.ts';
import { LACE } from './patches/lace.ts';
import { HEIRLOOM } from './patches/heirloom.ts';
import { LAYOUTS } from './layouts.ts';
import { garden } from './biomes/garden.ts';
import { SCARECROW } from './bosses/scarecrow.ts';
import { harbour } from './biomes/harbour.ts';
import { theatre } from './biomes/theatre.ts';
import { kitchen } from './biomes/kitchen.ts';
import { SMOTHER } from './bosses/smother.ts';
import { PUPPETEER } from './bosses/puppeteer.ts';
import { SHEARS } from './bosses/shears.ts';
import { NELL } from './bosses/nell.ts';
import { RULE_DEFS } from './rules.ts';

export const BIOMES: Record<BiomeId, BiomeDef> = { garden, harbour, theatre, kitchen };
export const BAND_ORDER: BiomeId[] = ['garden', 'harbour', 'theatre', 'kitchen'];

export const BOSSES = new Map<string, BossDef>();
for (const b of [SCARECROW, SMOTHER, PUPPETEER, SHEARS, NELL] as (BossDef | null)[]) if (b) BOSSES.set(b.id, b);

export const RULES = new Map<string, RuleDef>();
for (const r of RULE_DEFS) RULES.set(r.id, r);

export const ENEMIES = new Map<string, EnemyDef>();
export const PROP_DEFS: Record<string, PropDef> = {};
for (const b of Object.values(BIOMES)) {
  for (const e of b.enemies) ENEMIES.set(e.id, e);
  for (const p of b.props) PROP_DEFS[p.id] = p;
}
for (const b of BOSSES.values()) {
  for (const e of b.enemies) ENEMIES.set(e.id, e);
  for (const p of b.props ?? []) PROP_DEFS[p.id] = p;
}

export const PATCHES = new Map<string, PatchDef>();
// Later files win, so a rewritten starter replaces the original.
for (const p of [...STARTER, ...COTTON, ...DENIM, ...SILK, ...VELVET, ...WOOL, ...LACE, ...HEIRLOOM]) PATCHES.set(p.id, p);

export const roomSource = (b: BiomeDef): RoomSource => ({ biome: b.id, layouts: [...LAYOUTS, ...(b.layouts ?? [])], defs: ENEMIES, elites: b.elites, roster: b.roster });
export const GARDEN_ROOMS: RoomSource = roomSource(garden);
