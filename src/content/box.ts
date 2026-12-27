// The sewing box at evening: where everybody lives. Simulation side only (positions, solidity); looks are in src/art/box.ts.
import { World } from '../sim/world.ts';
import { Arena } from '../sim/arena.ts';
import type { PropDef } from '../sim/ents.ts';
import type { NpcId } from './text/types.ts';

export interface Resident {
  id: NpcId;
  x: number;
  y: number;
  /** Talking distance. */
  reach: number;
  r: number;
}

/** Units; the box is about 1350 x 620 around the origin, y down. The quilt's edge hangs over the top middle. */
export const RESIDENTS: Resident[] = [
  { id: 'pomfret', x: -455, y: -70, reach: 105, r: 44 },
  { id: 'agnes', x: -330, y: 140, reach: 90, r: 30 },
  { id: 'reel', x: -205, y: -135, reach: 90, r: 30 },
  { id: 'inch', x: 150, y: 160, reach: 95, r: 34 },
  { id: 'tin', x: 395, y: 105, reach: 105, r: 46 },
  { id: 'unwin', x: 235, y: -105, reach: 90, r: 24 },
  { id: 'wick', x: 330, y: -190, reach: 95, r: 0 },
  { id: 'cat', x: 560, y: -120, reach: 150, r: 0 },
];
export const QUILT_EDGE = { x: 0, y: -245, reach: 95 };

const npc = (r: Resident): PropDef => ({ id: `npc-${r.id}`, r: Math.max(8, r.r), solid: r.r > 0, fixed: true, weight: 1, mass: 1e6, hard: true });

export const boxWorld = (present: readonly NpcId[]): World => {
  const w = new World(new Arena(['.#######.', '#########', '#########', '.#######.'], 150), 3, new Map());
  w.autoClear = false;
  for (const r of RESIDENTS) if (present.includes(r.id)) w.addProp(npc(r), r.x, r.y);
  // Things lying about.
  for (const [id, x, y, rad] of [['lamp', 480, -250, 0], ['matchbox', -90, 185, 30], ['pencils', -560, 60, 26], ['needlecase', 30, -40, 0]] as const) w.addProp({ id: `box-${id}`, r: Math.max(8, rad), solid: rad > 0, fixed: true, weight: 1, mass: 1e6, hard: rad > 0 }, x, y);
  w.player.x = w.player.px = 0;
  w.player.y = w.player.py = 70;
  return w;
};
