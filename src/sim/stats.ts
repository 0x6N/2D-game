// Player numbers. Patches, threads and needles modify a fresh copy of these each time the build changes.

export interface Stats {
  speed: number;
  lungeDist: number;
  lungeTime: number;
  /** Lunge charges. Piercing anything refunds the charge. */
  pins: number;
  /** Seconds to regain one charge. */
  pinRegen: number;
  /** Stitches the thread can hold. */
  spool: number;
  maxHp: number;
  /** Flat chips added to every pull. */
  chips: number;
  /** Extra multiplier added to every pull. */
  mult: number;
  /** Everything after chips x mult. */
  final: number;
  /** How much of the tally the anchor takes on top. */
  anchor: number;
  prick: number;
  impact: number;
  knotRadius: number;
  knotDamage: number;
  iframes: number;
  hurtIframes: number;
  /** Pickup radius. */
  reach: number;
  buttonGain: number;
  luck: number;
  strungSlow: number;
  reelSpeed: number;
  crossDamage: number;
  crossRadius: number;
  pierceRadius: number;
}

export const baseStats = (): Stats => ({
  speed: 252,
  lungeDist: 236,
  lungeTime: 0.155,
  pins: 3,
  pinRegen: 0.8,
  spool: 7,
  maxHp: 6,
  chips: 4,
  mult: 0,
  final: 1,
  anchor: 1,
  prick: 2,
  impact: 0.4,
  knotRadius: 62,
  knotDamage: 0.5,
  iframes: 0.07,
  hurtIframes: 1.15,
  reach: 96,
  buttonGain: 1,
  luck: 0,
  strungSlow: 0.55,
  reelSpeed: 1,
  crossDamage: 0.4,
  crossRadius: 54,
  pierceRadius: 11,
});
