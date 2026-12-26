import type { PropDef } from '../sim/ents.ts';

/** A cotton reel stood on end: walk-around cover, and an immovable anchor for a pull. */
export const reel: PropDef = { id: 'reel', r: 24, solid: true, fixed: true, weight: 4, mass: 1e6 };
/** A big loose button: heavy, slides, a fine projectile. */
export const bigButton: PropDef = { id: 'bigbutton', r: 20, solid: false, fixed: false, weight: 9, mass: 2.4 };
export const PROPS: Record<string, PropDef> = { reel, bigbutton: bigButton };
