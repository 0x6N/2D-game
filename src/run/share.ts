// A quilt small enough to post: one little square of colour for every square mended, the way it hung on the wall.
import type { Fabric, RunState } from './types.ts';
import { COLS } from './quilt.ts';
import { score } from './meta.ts';

const PATCH: Record<Fabric, string> = { cotton: '🟥', denim: '🟦', silk: '🟩', velvet: '🟪', wool: '🟨', lace: '⬜' };

export const nth = (n: number): string => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][n - 1] ?? `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
/** 27 December. (The post goes by its own date, wherever anybody is and however late they finish it.) */
export const dated = (day: string): string => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
/** On what terms: which go it was, and whether Settings had been asked for any help. Everybody gets the same quilt, and ought to be able to tell what they are looking at. */
export const terms = (run: RunState): string => `${nth(run.go ?? 1)} go${run.gentle ? ', with some help' : ''}`;

/** Top row first, as you would look at it. Only as far up as anybody got. */
export const quiltText = (run: RunState, name: string, today = new Date()): string => {
  const mended = run.squares.filter((q) => q.state === 'mended'), top = mended.reduce((a, q) => Math.max(a, q.r), 0), rows: string[] = [];
  for (let r = top; r >= 0; r--) rows.push(Array.from({ length: COLS }, (_, c) => { const q = mended.find((s) => s.c === c && s.r === r); return q ? PATCH[q.fabric] : '⬛'; }).join(''));
  // The post goes by its own date, wherever anybody is and however late they finish it.
  const post = run.mode === 'daily' && run.day ? new Date(`${run.day}T12:00:00Z`) : null, day = (post ?? today).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(post ? { timeZone: 'UTC' } : {}) }), how = run.over === 'finished' ? 'all the way up' : `${run.seams} seam${run.seams === 1 ? '' : 's'} up`;
  return [run.mode === 'daily' ? `Whipstitch, Tonight's Post, ${day}: ${score(run).toLocaleString('en-GB')} (${terms(run)})` : `Whipstitch: "${name}"`, ...rows, `${mended.length} squares, ${how}, best pull ${run.stats.best.toLocaleString('en-GB')}`].join('\n');
};
