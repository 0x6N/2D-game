// The poker hands of embroidery. The thread is a line you draw with your own body; when you pull, its
// shape and its contents are read like a hand of cards. Every pattern multiplies the pull AND does
// something physical (see World.forms). Geometry is read from the lunges themselves, so the player
// always owns the figure; contents are read from whatever got caught on it.
import { segIntersect, wrapAngle } from '../core/math.ts';

export type PatternId = 'running' | 'zigzag' | 'cross' | 'star' | 'eyelet' | 'matched' | 'sampler' | 'garland' | 'whipstitch';

export interface PatternHit {
  id: PatternId;
  /** How strongly the pattern is expressed (crossings, extra beads...). Always >= 1. */
  rank: number;
  mult: number;
}

export interface PatternInfo {
  id: PatternId;
  name: string;
  how: string;
  does: string;
  base: number;
  per: number;
  max: number;
}

export const PATTERNS: Record<PatternId, PatternInfo> = {
  running: { id: 'running', name: 'Running Stitch', how: 'String three or more in a single lunge.', does: 'Runs them through: the pull ignores armour.', base: 0.6, per: 0.3, max: 6 },
  zigzag: { id: 'zigzag', name: 'Zigzag', how: 'Lunge back and forth: three or more sharp turns, left, right, left.', does: 'Everything on the thread is jerked off its feet: long stun.', base: 0.6, per: 0.3, max: 6 },
  cross: { id: 'cross', name: 'Cross-Stitch', how: 'Let your thread cross itself.', does: 'Every crossing bursts when you pull.', base: 0.4, per: 0.4, max: 4 },
  star: { id: 'star', name: 'Star', how: 'Five crossings in one thread.', does: 'Drags the whole room in.', base: 1.5, per: 0.25, max: 6 },
  eyelet: { id: 'eyelet', name: 'Eyelet', how: 'Close a loop around something.', does: 'Whatever is inside the loop is caught as well.', base: 0.5, per: 0.25, max: 8 },
  matched: { id: 'matched', name: 'Matched Set', how: 'Three or more of the same kind.', does: 'Pays in buttons.', base: 0.5, per: 0.25, max: 6 },
  sampler: { id: 'sampler', name: 'Sampler', how: 'Four or more different kinds.', does: 'Returns a lunge to every pin.', base: 0.9, per: 0.45, max: 5 },
  garland: { id: 'garland', name: 'Garland', how: 'Seven or more on one thread.', does: 'The knot bursts twice as wide.', base: 0.8, per: 0.2, max: 9 },
  whipstitch: { id: 'whipstitch', name: 'WHIPSTITCH', how: 'Lace a whole tear in one thread, with five or more strung, and finish on the tear.', does: 'Closes the tear outright.', base: 3, per: 0.5, max: 6 },
};
export const PATTERN_IDS = Object.keys(PATTERNS) as PatternId[];

/** One lunge's worth of thread. */
export interface Stroke {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Things pierced during this lunge. */
  hits: number;
  /** Corner points between start and end, for needles that bend: [x,y,...]. Usually empty. */
  mid: number[];
}

/** Calls back with every straight piece of a stroke and the distance along it where the piece begins. */
export const pieces = (s: Stroke, f: (ax: number, ay: number, bx: number, by: number, at: number) => void): void => {
  let x = s.x0, y = s.y0, d = 0;
  for (let i = 0; i < s.mid.length; i += 2) {
    const nx = s.mid[i]!, ny = s.mid[i + 1]!;
    f(x, y, nx, ny, d);
    d += Math.hypot(nx - x, ny - y);
    x = nx;
    y = ny;
  }
  f(x, y, s.x1, s.y1, d);
};

export interface Crossing {
  x: number;
  y: number;
  /** Indices of the two strokes, a < b. */
  a: number;
  b: number;
}

export interface Hand {
  strokes: readonly Stroke[];
  /** Species of every distinct bead (pierced, snagged or ringed). */
  species: readonly string[];
  /** Beads caught only because they stood inside a loop. */
  ringed: number;
  /** Best single-lunge haul. */
  bestRun: number;
  crossings: readonly Crossing[];
  /** A tear was fully laced by this thread and the thread ends on it. */
  sealed: boolean;
}

export type PatternLevels = Partial<Record<PatternId, number>>;

const SHARP = (58 * Math.PI) / 180;

/** Crossings between a fresh piece of the newest stroke (`index`) and all earlier ones. Neighbours share an end and do not count. */
export const crossingsWith = (strokes: readonly Stroke[], ax: number, ay: number, bx: number, by: number, index: number): Crossing[] => {
  const out: Crossing[] = [], b = Math.atan2(by - ay, bx - ax);
  for (let i = 0; i < index - 1; i++) {
    let found = false;
    pieces(strokes[i]!, (px, py, qx, qy) => {
      if (found) return;
      const h = segIntersect(px, py, qx, qy, ax, ay, bx, by);
      if (!h) return;
      // Retracing your own line is not a crossing: demand a real angle between them.
      if (Math.abs(Math.sin(Math.atan2(qy - py, qx - px) - b)) < 0.28) return;
      found = true;
      out.push({ x: px + (qx - px) * h.t, y: py + (qy - py) * h.t, a: i, b: index });
    });
  }
  return out;
};

export const readHand = (h: Hand, levels: PatternLevels = {}): PatternHit[] => {
  const hits: PatternHit[] = [];
  const add = (id: PatternId, rank: number): void => {
    const p = PATTERNS[id], lv = 1 + (levels[id] ?? 0) * 0.5;
    const r = Math.min(rank, p.max);
    hits.push({ id, rank: r, mult: (p.base + p.per * (r - 1)) * lv });
  };
  // Shape
  if (h.bestRun >= 3) add('running', h.bestRun - 2);
  let alt = 0, best = 0, last = 0, pa = 0;
  let first = true;
  const turn = (a: number): void => {
    if (!first) {
      const t = wrapAngle(a - pa), sg = t > 0 ? 1 : -1;
      if (Math.abs(t) > SHARP) {
        alt = sg === -last || last === 0 ? alt + 1 : 1;
        last = sg;
        best = Math.max(best, alt);
      } else {
        alt = 0;
        last = 0;
      }
    }
    first = false;
    pa = a;
  };
  for (const s of h.strokes) pieces(s, (ax, ay, bx, by) => {
    if (Math.hypot(bx - ax, by - ay) > 26) turn(Math.atan2(by - ay, bx - ax));
  });
  if (best >= 3) add('zigzag', best - 2);
  if (h.crossings.length >= 1) add('cross', h.crossings.length);
  if (h.crossings.length >= 5) add('star', h.crossings.length - 4);
  if (h.ringed >= 1) add('eyelet', h.ringed);
  // Contents
  const count = new Map<string, number>();
  for (const s of h.species) count.set(s, (count.get(s) ?? 0) + 1);
  let same = 0;
  for (const c of count.values()) same = Math.max(same, c);
  if (same >= 3) add('matched', same - 2);
  if (count.size >= 4) add('sampler', count.size - 3);
  if (h.species.length >= 7) add('garland', h.species.length - 6);
  if (h.sealed && h.species.length >= 5) add('whipstitch', h.species.length - 4);
  return hits;
};
