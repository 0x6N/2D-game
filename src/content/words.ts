// Doors to the written content, tolerant of files that are still being written.
import type { Convo, Keepsake, Memory, ButtonStory } from './text/types.ts';
import type { Rng } from '../core/rng.ts';

export const CONVOS: Convo[] = [];
export const MEMORY_LIST: Memory[] = [];
export const BUTTON_LIST: ButtonStory[] = [];
export const KEEPSAKE_LIST: Keepsake[] = [];

const byId = new Map<string, Memory>();
export const addWords = (w: { convos?: readonly Convo[]; memories?: readonly Memory[]; buttons?: readonly ButtonStory[]; keepsakes?: readonly Keepsake[] }): void => {
  CONVOS.push(...(w.convos ?? []));
  for (const m of w.memories ?? []) {
    MEMORY_LIST.push(m);
    byId.set(m.id, m);
  }
  BUTTON_LIST.push(...(w.buttons ?? []));
  KEEPSAKE_LIST.push(...(w.keepsakes ?? []));
};
export const memoryLine = (id: string): string => byId.get(id)?.line ?? '';

/** Deals memories without repeats, in their proper band. */
/** `known`: what she has seen already. The rest turn up three times as often. */
export const memorySource = (known: readonly string[] = []): ((rng: Rng, band: number) => string) => {
  const used = new Set<string>();
  return (rng, band) => {
    const all = MEMORY_LIST.filter((m) => m.band === band);
    let pool = all.filter((m) => !used.has(m.id));
    // A night that does not end runs out of them. Then round again.
    if (!pool.length) for (const m of (pool = all)) used.delete(m.id);
    if (!pool.length) return '';
    const m = rng.weighted(pool, (q) => (known.includes(q.id) ? 1 : 3));
    used.add(m.id);
    return m.id;
  };
};
