// The simulation narrates what happened; rendering, audio, haptics, achievements and bots listen.
import type { Ent, DamageSource } from './types.ts';
import type { Enemy } from './ents.ts';
import type { PatternHit, ShapeId } from './patterns.ts';
import type { Sum } from './sum.ts';

export type SimEvent =
  | { e: 'lunge'; x: number; y: number; dx: number; dy: number; dist: number }
  | { e: 'lungeEnd'; x: number; y: number; hits: number }
  | { e: 'tick'; x: number; y: number; dx: number; dy: number } // a stepped lunge turning a corner
  | { e: 'darn'; x: number; y: number; r: number }
  | { e: 'arc'; x: number; y: number; x2: number; y2: number }
  | { e: 'twang'; x: number; y: number; r: number }
  /** The needle has gone through somebody else's stitch, and it has come out. */
  | { e: 'unstitch'; x0: number; y0: number; x1: number; y1: number }
  | { e: 'shatter'; x: number; y: number; r: number }
  | { e: 'notion'; x: number; y: number }
  | { e: 'nearly'; id: ShapeId; x: number; y: number; /** The strokes that went through nothing. */ strokes: number[] }
  | { e: 'hop'; ent: Ent; x: number; y: number }
  | { e: 'dry' } // tried to lunge with no charge
  | { e: 'charge'; n: number }
  | { e: 'pierce'; ent: Ent; x: number; y: number; dx: number; dy: number; n: number; again: boolean }
  | { e: 'deflect'; ent: Ent; x: number; y: number; dx: number; dy: number; hurt: boolean }
  | { e: 'stitch'; x: number; y: number; tear: Ent; have: number; need: number }
  | { e: 'crossing'; x: number; y: number; n: number }
  | { e: 'loop'; poly: number[]; x: number; y: number; n: number }
  /** The lunge that just ended completed a better figure. */
  | { e: 'shape'; id: ShapeId; x: number; y: number; r: number; strokes: number[] }
  | { e: 'thread'; what: 'dropped' | 'regrabbed' | 'lost'; x: number; y: number; n: number; /** Not tonight's: the one that was left hanging where she fell. */ old?: boolean }
  | { e: 'spear'; x: number; y: number; x2: number; y2: number }
  | { e: 'spill'; x: number; y: number; x2: number; y2: number }
  | { e: 'mat'; x: number; y: number; r: number }
  | { e: 'zip'; x: number; y: number }
  | { e: 'exhale'; ent: Ent; n: number }
  /** A tear is drawing breath: in a moment it will burst, out to r. */
  | { e: 'swell'; ent: Ent; x: number; y: number; r: number }
  | { e: 'held'; ent: Ent; x: number; y: number }
  | { e: 'snag'; ent: Ent; x: number; y: number; n: number }
  | { e: 'slip'; x: number; y: number; lost: number; /** The strokes that went, two points each, oldest first. */ pts?: number[] }
  | { e: 'snap'; x: number; y: number; lost: number; cause: 'hit' | 'cut' | 'break'; pts: number[] }
  | { e: 'pull'; id: number; n: number; total: number; /** Where it all came from. */ sum: Sum; /** Off the thread in her hand, not the shadow of one. */ mine: boolean; patterns: PatternHit[]; ax: number; ay: number; anchor: 'ent' | 'tear' | 'tack'; closes: boolean; flying: boolean; heft: number }
  | { e: 'land'; id: number; ent: Ent; x: number; y: number; i: number; n: number; speed: number; heft: number }
  | { e: 'knot'; id: number; x: number; y: number; n: number; total: number; /** What came of it: on a tear, what the tear felt, which is the number that was at the needle. */ felt: number; heft: number; r: number; anchor: 'ent' | 'tear' | 'tack'; /** It ended on a tear, and the tear held. */ failed: boolean }
  | { e: 'cross'; x: number; y: number; r: number }
  | { e: 'star'; x: number; y: number }
  | { e: 'emptyPull'; x: number; y: number; /** What had been laid, two points a stroke. */ pts: number[] }
  | { e: 'hit'; ent: Ent; x: number; y: number; amount: number; src: DamageSource; kill: boolean; big: boolean }
  | { e: 'die'; ent: Ent; x: number; y: number; vx: number; vy: number; src: DamageSource; sewn: boolean }
  | { e: 'spawn'; ent: Ent; x: number; y: number; tear: number }
  | { e: 'tearOpen'; ent: Ent }
  | { e: 'tearHit'; ent: Ent; amount: number; left: number }
  | { e: 'mend'; ent: Ent; x: number; y: number; clean: boolean; sewn: number; last: boolean; swatch?: boolean; /** Finished with a whipstitch. */ whip?: boolean }
  | { e: 'shot'; x: number; y: number; kind: string }
  | { e: 'shotEnd'; x: number; y: number; kind: string; vx: number; vy: number }
  | { e: 'chalk'; x: number; y: number }
  | { e: 'strike'; x: number; y: number; kind: string; r: number }
  | { e: 'blast'; x: number; y: number; r: number; kind: string }
  | { e: 'slam'; x: number; y: number; power: number }
  | { e: 'hurt'; x: number; y: number; amount: number; /** What of it got through the padding. */ took: number; hp: number; dx: number; dy: number; sx: number; sy: number; by: Enemy | null }
  | { e: 'guard'; x: number; y: number }
  | { e: 'heal'; amount: number; hp: number }
  | { e: 'die!'; x: number; y: number }
  | { e: 'pickup'; kind: string; x: number; y: number; value: number }
  | { e: 'clear' }
  | { e: 'patch'; id: string; x: number; y: number }
  | { e: 'say'; id: string; x: number; y: number }
  | { e: 'sfx'; id: string; x: number; y: number; power?: number }
  | { e: 'shake'; power: number };
