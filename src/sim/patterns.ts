// The poker hands of embroidery. When you pull, the shape and contents of your thread are read like a
// hand of cards and every pattern found adds to the multiplier. Everything here is evaluated on what
// the player can see right now, so the live preview is always honest.
import { segIntersect, wrapAngle, TAU } from '../core/math.ts';
import type { Ent } from './types.ts';

export type PatternId =
  | 'running'
  | 'zigzag'
  | 'cross'
  | 'star'
  | 'spiral'
  | 'backstitch'
  | 'matched'
  | 'sampler'
  | 'garland';

export interface PatternHit {
  id: PatternId;
  /** How strongly the pattern is expressed (crossings, repeats, extra beads...). Always >= 1. */
  rank: number;
  mult: number;
}

export interface PatternInfo {
  id: PatternId;
  name: string;
  how: string;
  base: number;
  per: number;
}

export const PATTERNS: Record<PatternId, PatternInfo> = {
  running: { id: 'running', name: 'Running Stitch', how: 'Three or more in a straight line.', base: 0.5, per: 0.25 },
  zigzag: { id: 'zigzag', name: 'Zigzag', how: 'Turn sharply left, then right, then left...', base: 0.5, per: 0.35 },
  cross: { id: 'cross', name: 'Cross-Stitch', how: 'Let your thread cross itself.', base: 0.4, per: 0.4 },
  star: { id: 'star', name: 'Star', how: 'Five crossings in one thread.', base: 2, per: 0.25 },
  spiral: { id: 'spiral', name: 'Eyelet', how: 'Keep turning the same way until you come full circle.', base: 0.6, per: 0.3 },
  backstitch: { id: 'backstitch', name: 'Backstitch', how: 'Go through the same thing twice.', base: 0.3, per: 0.3 },
  matched: { id: 'matched', name: 'Matched Set', how: 'Three or more of the same kind.', base: 0.4, per: 0.2 },
  sampler: { id: 'sampler', name: 'Sampler', how: 'Four or more different kinds.', base: 0.8, per: 0.4 },
  garland: { id: 'garland', name: 'Garland', how: 'Seven or more on one thread.', base: 0.7, per: 0.15 },
};

export interface NodeLike {
  x: number;
  y: number;
  ent: Ent;
}

const SHARP = (50 * Math.PI) / 180;

export interface Crossing {
  x: number;
  y: number;
}

export const crossings = (nodes: readonly NodeLike[], out: Crossing[] = []): Crossing[] => {
  out.length = 0;
  for (let i = 0; i + 1 < nodes.length; i++) {
    const a = nodes[i]!, b = nodes[i + 1]!;
    for (let j = i + 2; j + 1 < nodes.length; j++) {
      const c = nodes[j]!, d = nodes[j + 1]!;
      // Segments that merely share a bead (backstitching) do not count as crossing.
      if (a.ent === c.ent || a.ent === d.ent || b.ent === c.ent || b.ent === d.ent) continue;
      const h = segIntersect(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y);
      if (h) out.push({ x: a.x + (b.x - a.x) * h.t, y: a.y + (b.y - a.y) * h.t });
    }
  }
  return out;
};

export type PatternLevels = Partial<Record<PatternId, number>>;

const scratch: Crossing[] = [];

/** `levels`: +1 level adds one more `per` to the pattern and to its base (found as Pattern Slips). */
export const readPatterns = (nodes: readonly NodeLike[], levels: PatternLevels = {}, crossOut: Crossing[] = scratch): PatternHit[] => {
  const hits: PatternHit[] = [];
  const n = nodes.length;
  const add = (id: PatternId, rank: number): void => {
    const p = PATTERNS[id], lv = levels[id] ?? 0;
    hits.push({ id, rank, mult: p.base * (1 + lv * 0.5) + p.per * (rank - 1) * (1 + lv * 0.5) });
  };
  crossOut.length = 0;
  if (n < 2) return hits;

  // Geometry ---------------------------------------------------------------
  let total = 0;
  let alt = 0, bestAlt = 0, lastTurn = 0, turnSum = 0, bestSpin = 0;
  let pa = 0, have = false;
  for (let i = 0; i + 1 < n; i++) {
    const dx = nodes[i + 1]!.x - nodes[i]!.x, dy = nodes[i + 1]!.y - nodes[i]!.y;
    const l = Math.hypot(dx, dy);
    if (l < 6) continue;
    total += l;
    const a = Math.atan2(dy, dx);
    if (have) {
      const turn = wrapAngle(a - pa);
      const s = turn > 0 ? 1 : -1;
      if (Math.abs(turn) > SHARP) {
        alt = s === -lastTurn ? alt + 1 : 1;
        lastTurn = s;
        bestAlt = Math.max(bestAlt, alt);
      } else {
        alt = 0;
        lastTurn = 0;
      }
      // Full about-turns say nothing about winding direction.
      if (Math.abs(turn) < 2.9) turnSum = turnSum === 0 || Math.sign(turnSum) === s ? turnSum + turn : turn;
      else turnSum = 0;
      bestSpin = Math.max(bestSpin, Math.abs(turnSum));
    }
    pa = a;
    have = true;
  }
  if (n >= 3 && total > 60) {
    const chord = Math.hypot(nodes[n - 1]!.x - nodes[0]!.x, nodes[n - 1]!.y - nodes[0]!.y);
    if (chord / total > 0.94) add('running', n - 2);
  }
  if (bestAlt >= 2) add('zigzag', bestAlt - 1);
  // Winding of the polyline plus closing turn: 270 degrees of polyline turning closes a loop.
  if (bestSpin >= TAU * 0.72) add('spiral', Math.max(1, Math.floor(bestSpin / (TAU * 0.72))));

  const x = crossings(nodes, crossOut).length;
  if (x >= 1) add('cross', Math.min(x, 4));
  if (x >= 5) add('star', x - 4);

  // Contents ---------------------------------------------------------------
  const seen = new Map<number, number>();
  const species = new Map<string, number>();
  let repeats = 0;
  for (const nd of nodes) {
    if (nd.ent.etype === 'tear') continue;
    const c = (seen.get(nd.ent.id) ?? 0) + 1;
    seen.set(nd.ent.id, c);
    if (c > 1) repeats++;
    else species.set(nd.ent.species, (species.get(nd.ent.species) ?? 0) + 1);
  }
  if (repeats > 0) add('backstitch', repeats);
  let same = 0;
  for (const c of species.values()) same = Math.max(same, c);
  if (same >= 3) add('matched', same - 2);
  if (species.size >= 4) add('sampler', species.size - 3);
  if (n >= 7) add('garland', n - 6);
  return hits;
};
