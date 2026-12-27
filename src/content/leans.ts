// Which word it leans on tonight.
import type { BossDef } from './biomes/types.ts';
import { Rng, hashString } from '../core/rng.ts';

/**
 * 0 is plain, as it was said the first time; n is `b.leans[n - 1]`. The first time anybody meets it, it is plain. After that it is never
 * said the same way twice running.
 */
export const leanOf = (b: BossDef, beaten: number, last: number, seed: number): number => {
  const n = b.leans?.length ?? 0;
  if (!n || !beaten) return 0;
  return new Rng((seed ^ hashString(`lean/${b.id}`)) >>> 0).pick(Array.from({ length: n + 1 }, (_, i) => i).filter((i) => i !== last));
};
