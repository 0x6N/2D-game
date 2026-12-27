// Patches, threads, needles and notions all speak to the simulation through these hooks.
import type { Ent, DamageSource } from './types.ts';
import type { World } from './world.ts';
import type { Bead, Loop, Tally, Thread } from './thread.ts';
import type { Shape } from './patterns.ts';
import type { Cinch, Flight } from './cinch.ts';
import type { Enemy, Tear } from './ents.ts';
import type { Stats } from './stats.ts';

export interface LungeCtx {
  dx: number;
  dy: number;
  dist: number;
}
export interface PierceCtx {
  ent: Ent;
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Nth thing pierced during this one lunge, from 1. */
  nth: number;
  /** Already on the thread. */
  again: boolean;
}
export interface DamageCtx {
  ent: Ent;
  amount: number;
  src: DamageSource;
  dx: number;
  dy: number;
  /** Ignores armour. */
  pierce: boolean;
}
export interface HurtCtx {
  amount: number;
  x: number;
  y: number;
  /** Whose doing it was. Nobody's, if it was a tear or the weather. */
  by: Enemy | null;
  cancel: boolean;
  /** Set to keep the thread intact through this hit. */
  keepThread: boolean;
}
export interface KillCtx {
  enemy: Enemy;
  src: DamageSource;
  sewn: boolean;
}
export interface MendCtx {
  tear: Tear;
  /** Closed in a single pull. */
  clean: boolean;
  sewn: number;
  last: boolean;
  /** Closed with the figure it asked for. */
  swatch: boolean;
}

export interface Hooks {
  /** Whose these are, for the sum at the end of a pull: 'patch.fuse-cord', 'needle.bodkin'. */
  by?: string;
  stats?(s: Stats): void;
  roomStart?(w: World): void;
  tick?(w: World, dt: number): void;
  lunge?(w: World, c: LungeCtx): void;
  lungeEnd?(w: World, hits: number): void;
  pierce?(w: World, c: PierceCtx): void;
  strung?(w: World, b: Bead): void;
  /** Must be free of side effects: it also runs every tick for the live preview. */
  tally?(w: World, t: Tally): void;
  /** When its tally has its say, if that has to wait until everybody else has had theirs: 1 what one thing is worth by itself, 2 what a pull is worth at the very least, 3 what was kept from before. */
  turn?: 1 | 2 | 3;
  /** The thread is still intact here: copy its strokes if you want to keep the shape. */
  pull?(w: World, c: Cinch, th: Thread): void;
  land?(w: World, c: Cinch, f: Flight): void;
  knot?(w: World, c: Cinch): void;
  damage?(w: World, c: DamageCtx): void;
  kill?(w: World, c: KillCtx): void;
  mend?(w: World, c: MendCtx): void;
  hurt?(w: World, c: HurtCtx): void;
  snap?(w: World, lost: Bead[], cause: 'hit' | 'cut' | 'break'): void;
  /** A lunge just completed a better figure than the thread held before. */
  shape?(w: World, s: Shape): void;
  /** A loop closed; `n` things were caught in it. */
  loop?(w: World, l: Loop): void;
  /** A dropped thread was picked back up. */
  regrab?(w: World, n: number): void;
  clear?(w: World): void;
}
