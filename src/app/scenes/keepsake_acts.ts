// What each of the keepsakes is like when it thinks nobody is looking, and what comes of each answer.
import type { Beat } from './directed.ts';
import type { Batch } from '../../gfx/batch.ts';
import type { Ribbons } from '../../gfx/ribbon.ts';
import type { CamVec } from './tableau.ts';
import type { Stage } from './keepsake.ts';

type Pt = readonly [x: number, y: number];
export type Act = (k: Stage) => Beat;

export interface Keep {
  /** How much bigger than its picture. */
  s: number;
  /** Where its foot is on the ground, and which point of the picture that is. */
  at: Pt;
  foot: Pt;
  /** Half the width of what it stands on. */
  base: number;
  /** Its parts, back to front, and the point each of them turns about. */
  parts: readonly string[];
  pivots?: Record<string, Pt>;
  /** Where she stands, and what she looks up at. */
  her?: Pt;
  see?: Pt;
  /** Every frame: what it does with itself. */
  live: (k: Stage) => void;
  /** Anything that is not a picture: a piece of string, say. */
  over?: (k: Stage, b: Batch, rb: Ribbons, cv: CamVec) => void;
  acts: readonly Act[];
}

const nothing: Act = function* (k) {
  yield* k.wait(0.5);
};

export const ACTS: Record<string, Keep> = {
  bicycle: {
    s: 1.7, at: [52, 176], foot: [22, 82], base: 92,
    parts: ['back', 'fore', 'rest', 'bars', 'grass'],
    pivots: { back: [-17, 53], fore: [62, 45], bars: [43, 4] },
    live: (k) => {
      k.it.add(0, 0, Math.sin(k.t * 1.9) * 0.035);
    },
    acts: [nothing, nothing, nothing],
  },
};
