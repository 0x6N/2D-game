// Shared simulation types. Nothing in src/sim or src/content may touch the DOM: the same code runs in
// the browser and in headless bot matches.
import type { World } from './world.ts';
import type { Enemy } from './ents.ts';

export const DT = 1 / 120;

export type EntType = 'enemy' | 'shot' | 'prop' | 'tear';

/** Anything a needle can pass through. "Anything you pierce is strung" is the game's one law. */
export interface Ent {
  readonly id: number;
  readonly etype: EntType;
  x: number;
  y: number;
  /** Position at the previous tick, for render interpolation. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  r: number;
  mass: number;
  dead: boolean;
  /** How many live thread nodes reference this. */
  strung: number;
  /** Id of the cinch currently reeling this in, or 0. */
  yank: number;
  /** Bead value: how much it adds to a pull. */
  weight: number;
  /** Identity for Matched Set / Sampler. */
  species: string;
  /** Immovable things make perfect anchors. */
  fixed: boolean;
}

export type Brain = Generator<void, void, void>;

export interface PlayerInput {
  /** Movement, magnitude 0..1 */
  mx: number;
  my: number;
  /** Aim direction (need not be normalised). */
  ax: number;
  ay: number;
  lunge: boolean;
  pull: boolean;
  notion: boolean;
  /** Half-angle of aim magnetism in radians: small for mouse, larger for stick and touch. */
  assist: number;
  /** How far the lunge should carry, in world units (the cursor's distance). Omitted: as far as it goes. */
  reach?: number;
}

export const noInput = (): PlayerInput => ({ mx: 0, my: 0, ax: 1, ay: 0, lunge: false, pull: false, notion: false, assist: 0.08 });

export type Chalk =
  | { kind: 'line'; x: number; y: number; x2: number; y2: number; w: number; t: number; dur: number; owner: number }
  | { kind: 'circle'; x: number; y: number; r: number; t: number; dur: number; owner: number }
  | { kind: 'cone'; x: number; y: number; r: number; ang: number; half: number; t: number; dur: number; owner: number };

export interface Hazard {
  id: number;
  kind: string;
  x: number;
  y: number;
  /** For line hazards: the far end. */
  x2: number;
  y2: number;
  r: number;
  t: number;
  dur: number;
  dmg: number;
  /** Delay before it can hurt. */
  arm: number;
  owner: number;
  /** Whose doing it is. */
  from: Enemy | null;
  data: number;
  dead: boolean;
  tick?: (h: Hazard, w: World, dt: number) => void;
}

export interface Pickup {
  id: number;
  kind: 'button' | 'stuffing' | 'thread';
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  t: number;
  value: number;
  seed: number;
  dead: boolean;
}

export type DamageSource = 'prick' | 'cinch' | 'impact' | 'knot' | 'burn' | 'shock' | 'blast' | 'mend' | 'other';
