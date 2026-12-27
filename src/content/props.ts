import type { PropDef } from '../sim/ents.ts';

/** A cotton reel stood on end: walk-around cover, and an immovable anchor for a pull. */
export const reel: PropDef = { id: 'reel', kind: 'button', r: 24, solid: true, fixed: true, weight: 4, mass: 1e6 };
/** A big loose button: heavy, slides, a fine projectile. */
export const bigButton: PropDef = { id: 'bigbutton', kind: 'button', r: 20, solid: false, fixed: false, weight: 9, mass: 2.4 };
/** A pearl-headed pin stuck in the cloth. The thread turns round it and a lunge comes back, but it is not a body: it adds nothing to a pull except its shape. */
export const pearl: PropDef = { id: 'pearl', r: 9, solid: false, fixed: true, weight: 0, mass: 1e6, pin: true };
export const PROPS: Record<string, PropDef> = { reel, bigbutton: bigButton, pearl };
