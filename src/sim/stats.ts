// Player numbers. Patches, threads and needles modify a fresh copy of these each time the build changes.

export interface Stats {
  speed: number;
  lungeDist: number;
  lungeTime: number;
  /** Lunge charges. Piercing anything refunds the charge. */
  pins: number;
  /** Seconds to regain one charge. */
  pinRegen: number;
  /** Strokes the thread can hold before its far end slips loose. */
  spool: number;
  maxHp: number;
  /** Flat chips added to every pull. */
  chips: number;
  /** Extra multiplier added to every pull. */
  mult: number;
  /** Multiplier for each bead after the first: this is what makes greed pay. */
  perBead: number;
  /** Chips for each eyelet laced. */
  laceChips: number;
  /** Fraction of their weight that snagged and ringed things count for. */
  snagWeight: number;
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
  /** Seconds of safety granted by crossing your own thread. */
  crossGuard: number;
  /** How far from the thread loose things are tugged when it tightens. */
  gather: number;
  pierceRadius: number;
  /** Extra weight multiplier for pierced things. */
  beadWeight: number;
  // ---- how the needle draws
  /** Offset of a second, parallel line (0 = none). */
  twin: number;
  /** Carries the first thing pierced to the end of the lunge. */
  hook: boolean;
  /** Radians per second the lunge may bend toward the aim. */
  curve: number;
  /** Pieces per lunge; you may turn between them. */
  steps: number;
  /** Shove given to whatever is pierced. */
  shove: number;
  /** Radius of the little darn sewn where each lunge stops. */
  darn: number;
  /** Fliers and heavies are snagged too. */
  sticky: boolean;
  /** Extra touch radius of laid thread. */
  snagRadius: number;
}

export const baseStats = (): Stats => ({
  speed: 252,
  lungeDist: 236,
  lungeTime: 0.155,
  pins: 3,
  pinRegen: 0.8,
  spool: 7,
  maxHp: 6,
  chips: 0,
  mult: 0,
  perBead: 0.35,
  laceChips: 0,
  snagWeight: 0.5,
  final: 1,
  anchor: 1,
  prick: 2,
  impact: 0.4,
  knotRadius: 62,
  knotDamage: 0.5,
  iframes: 0.02,
  hurtIframes: 1.15,
  reach: 96,
  buttonGain: 1,
  luck: 0,
  strungSlow: 0.55,
  reelSpeed: 1,
  crossDamage: 0.4,
  crossRadius: 58,
  crossGuard: 0.22,
  gather: 92,
  pierceRadius: 11,
  beadWeight: 1,
  twin: 0,
  hook: false,
  curve: 0,
  steps: 1,
  shove: 50,
  darn: 0,
  sticky: false,
  snagRadius: 2,
});
