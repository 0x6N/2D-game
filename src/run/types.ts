// Shapes of a night. Everything in RunState is plain JSON so a night can be put down and picked up again.
import type { Hooks } from '../sim/hooks.ts';
import type { PatternId, PatternLevels } from '../sim/patterns.ts';
import type { Sum } from '../sim/sum.ts';

export type Fabric = 'cotton' | 'denim' | 'silk' | 'velvet' | 'wool' | 'lace';
export const FABRICS: readonly Fabric[] = ['cotton', 'denim', 'silk', 'velvet', 'wool', 'lace'];

export type Rarity = 'plain' | 'fine' | 'heirloom';

export type SquareType = 'patch' | 'snarl' | 'stall' | 'tea' | 'keepsake' | 'onepull';

export interface Square {
  /** Column 0..4, row 0 (hem) upward. */
  c: number;
  r: number;
  type: SquareType;
  fabric: Fabric;
  /** Patch id on offer (patch and snarl squares). */
  patch: string | null;
  state: 'faded' | 'loose' | 'hole' | 'mended';
  /** Reinforced: counts as a level-2 patch. */
  level: number;
  /** Which memory is embroidered here. */
  memory: string;
  /** The thread path of the pull that closed the last tear: [x,y,...] in 0..1 square space. */
  stitch: number[] | null;
  /** Already part of a Four-Patch (each square only counts toward one). */
  block?: boolean;
  /** From last night: she could not bring herself to (content/letters.ts). */
  left?: true;
  /** Special rule in force in this room, or ''. */
  rule: string;
  seed: number;
  /** At a stall: what has been sold. */
  sold?: number[];
}

export interface RunStats {
  mended: number;
  pulls: number;
  best: number;
  bestHand: string;
  /** How the best one tonight was made up, and the last one. */
  bestSum?: Sum;
  lastSum?: Sum;
  /** What each patch has put into the pulls it was there for: shares of a pull, added up, and how many pulls that was. */
  did?: Record<string, [share: number, pulls: number]>;
  beads: number;
  kills: number;
  sewn: number;
  hurt: number;
  buttons: number;
  time: number;
  patterns: Record<string, number>;
}

export interface RunState {
  v: 1;
  seed: number;
  night: number;
  mode: 'night' | 'daily' | 'sleepless';
  /** Minutes since 8pm. The night is 600 long. */
  clock: number;
  hp: number;
  hpMax: number;
  buttons: number;
  /** The four cloths tonight's quilt is cut from. */
  cloths: Fabric[];
  squares: Square[];
  /** Bindings taken from crossed seams. */
  bindings: string[];
  /** Index of the square the doll is standing on, or -1 on the hem. */
  at: number;
  /** Bands whose seam boss is beaten. */
  seams: number;
  /** Boss id chosen for each band. */
  bosses: string[];
  biomes: string[];
  needle: string;
  thread: string;
  notions: string[];
  slips: PatternLevels;
  /** Persistent counters for patches that grow, keyed by square index. */
  mem: Record<string, Record<string, number>>;
  /** The last square was quick work: said once, on the map. */
  quick?: boolean;
  /** A night of the story: how many words there were at the top when she set out, which is what has been done to the quilt since (content/letters.ts). */
  letter?: number;
  /** Which word each seam leans on tonight, by boss (src/content/leans.ts). */
  lean?: Record<string, number>;
  /** Patterns already flourished tonight. */
  sewn: string[];
  /** Pins worn from the pincushion. */
  pins: string[];
  /** Difficulty: number of loose threads pulled before setting out. */
  looseThreads: number;
  /** Won and written down, but not handed over yet: something found, four corners to reinforce, a strip of binding to choose. */
  owe?: { found?: string; slip?: PatternId; four?: number[]; binding?: true };
  /** Whose post this is: the day it was begun. And which go at it. */
  day?: string;
  go?: number;
  /** The most help there has been from Settings at any time tonight. 0 for none. */
  gentle: number;
  stats: RunStats;
  /** What was holding the seams that have been crossed tonight. */
  beat?: string[];
  /** Sleepless nights: how many quilts are already folded under this one, and what they still do. */
  quilts?: number;
  folded?: { patch: string; level: number }[];
  /** Last night's thread, still hanging where she fell. Gone once it has been pulled. */
  hanging?: { band: number; path: number[]; beads: number } | null;
  /** The night's own small records, for badges: longest thread, seams crossed clean... */
  feats?: Record<string, number>;
  /** One-shot events seen tonight. */
  seen: string[];
  over: '' | 'fell' | 'dawn' | 'finished';
}

export interface PatchCtx {
  /** Touching another mended patch of the same cloth. */
  matched: boolean;
  /** 1, or 2 once reinforced. Multiply your numbers by this where it makes sense. */
  lv: number;
  /** Counters that survive the room; use for patches that grow. */
  mem: Record<string, number>;
  /** Read-only facts about the night. */
  night: { buttons: number; mended: number; clock: number; count: (f: Fabric) => number; hp: number };
}

export interface PatchDef {
  id: string;
  name: string;
  fabric: Fabric;
  rarity: Rarity;
  /** What it does. One sentence, numbers included. */
  text: string;
  /** What being matched adds. A short clause. */
  matched: string;
  /** For the ones that grow: how far it has got tonight, out of what it has kept (`mem`). Empty when it has not begun. */
  sofar?: (mem: Record<string, number>, c: { matched: boolean; lv: number; mended: number }) => string;
  make: (c: PatchCtx) => Hooks;
}

/** What a mended neighbour does to a square. */
export interface Link {
  /** Shares an edge with a mended patch of the same cloth. */
  matched: boolean;
  /** Would finish (or sits in) a Four-Patch. */
  four: boolean;
  /** The middle of a mended three-by-three: works twice. */
  nine: boolean;
}
