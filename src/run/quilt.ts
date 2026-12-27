// The quilt itself: layout, adjacency, what is reachable, how the Fray spreads. Pure functions over
// RunState so they can be tested, simulated and previewed.
import { Rng } from '../core/rng.ts';
import { FABRICS, type Fabric, type Link, type RunState, type Square, type SquareType } from './types.ts';

export const COLS = 5;
export const BAND_ROWS = 3;
export const BANDS = 4;
export const ROWS = BAND_ROWS * BANDS;
export const NIGHT = 600;
/** Minutes from eight in the evening until it is light: less with the ninth loose thread (loose.ts). */
export const nightOf = (run: Pick<RunState, 'looseThreads'>): number => NIGHT - (run.looseThreads >= 9 ? 90 : 0);
export const SQUARE_COST = 30;
export const QUICK_COST = 20;
export const SEAM_COST = 30;

export const idx = (c: number, r: number): number => r * COLS + c;
export const bandOf = (r: number): number => Math.floor(r / BAND_ROWS);
export const at = (run: RunState, c: number, r: number): Square | null => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? null : run.squares[idx(c, r)]!);

export const neighbours = (run: RunState, q: Square): Square[] => {
  const out: Square[] = [];
  for (const [dc, dr] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
    const s = at(run, q.c + dc, q.r + dr);
    if (s) out.push(s);
  }
  return out;
};

/** Index of the band the doll is working in. */
export const currentBand = (run: RunState): number => Math.min(BANDS - 1, run.seams);

/** Squares that could be mended next. */
export const reachable = (run: RunState): Square[] => {
  const b = currentBand(run);
  if (run.seams >= BANDS) return [];
  return run.squares.filter((q) => {
    if (q.state === 'mended' || q.state === 'hole' || bandOf(q.r) > b) return false;
    if (neighbours(run, q).some((n) => n.state === 'mended' && bandOf(n.r) <= b)) return true;
    // A sewn seam is a road: you may always start again anywhere along it (the hem only offers the middle three).
    return q.r === b * BAND_ROWS && (b > 0 || (q.c >= 1 && q.c <= COLS - 2));
  });
};

/** The seam above the current band can be challenged once its top row has been reached. */
export const seamOpen = (run: RunState): boolean => {
  const b = currentBand(run);
  if (run.seams >= BANDS) return false;
  return run.squares.some((q) => q.state === 'mended' && q.r === b * BAND_ROWS + BAND_ROWS - 1);
};

/** A two-by-two of mended squares that includes this one and has not been counted yet. */
export const fourPatch = (run: RunState, q: Square): Square[] | null => {
  if (q.state !== 'mended') return null;
  for (const [dc, dr] of [[0, 0], [-1, 0], [0, -1], [-1, -1]] as const) {
    const four = [at(run, q.c + dc, q.r + dr), at(run, q.c + dc + 1, q.r + dr), at(run, q.c + dc, q.r + dr + 1), at(run, q.c + dc + 1, q.r + dr + 1)];
    if (four.every((s): s is Square => s !== null && s.state === 'mended' && !s.block && bandOf(s.r) === bandOf(q.r))) return four;
  }
  return null;
};

/** Is this the middle of a mended three-by-three? */
const middle = (run: RunState, q: Square): boolean => {
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (at(run, q.c + i, q.r + j)?.state !== 'mended') return false;
  return true;
};

export const linkOf = (run: RunState, q: Square, heirloom: (id: string | null) => boolean = () => false): Link => {
  const wild = heirloom(q.patch), bias = run.bindings.includes('bias');
  const near = neighbours(run, q);
  if (bias) for (const [dc, dr] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const s = at(run, q.c + dc, q.r + dr);
    if (s) near.push(s);
  }
  const matched = near.some((n) => n.state === 'mended' && n.patch !== null && (n.fabric === q.fabric || wild || heirloom(n.patch)));
  return { matched, four: q.block === true || fourPatch(run, q) !== null, nine: q.state === 'mended' && middle(run, q) };
};

/** How a square would link if it were mended right now, for map previews. */
export const previewLink = (run: RunState, q: Square, heirloom?: (id: string | null) => boolean): Link => {
  const was = q.state;
  q.state = 'mended';
  const l = linkOf(run, q, heirloom);
  q.state = was;
  return l;
};

/** Could the top row of the band still be reached if `skip` were lost? */
const passable = (run: RunState, band: number, skip: Square | null): boolean => {
  const lo = band * BAND_ROWS, hi = lo + BAND_ROWS - 1;
  const ok = (q: Square | null): q is Square => q !== null && q !== skip && q.state !== 'hole' && bandOf(q.r) === band;
  const open: Square[] = run.squares.filter((q) => ok(q) && (q.state === 'mended' || (q.r === lo && (band > 0 || (q.c >= 1 && q.c <= COLS - 2)))));
  const seen = new Set(open);
  while (open.length) {
    const q = open.pop()!;
    if (q.r === hi) return true;
    for (const n of neighbours(run, q)) if (ok(n) && !seen.has(n)) {
      seen.add(n);
      open.push(n);
    }
  }
  return false;
};

/** One turn of rot: what was loose is lost, and something else starts to loosen. Returns what changed. */
export const spreadFray = (run: RunState, rng: Rng, speed = 1): { lost: Square[]; loosened: Square[] } => {
  const b = currentBand(run), lost: Square[] = [], loosened: Square[] = [];
  for (const q of run.squares) if (q.state === 'loose') {
    // (Nobody needs a way up through a band that is behind her.)
    if (bandOf(q.r) < b || passable(run, bandOf(q.r), q)) {
      q.state = 'hole';
      lost.push(q);
    } else q.state = 'faded';
  }
  for (let i = 0; i < speed; i++) {
    // (It is only rot. It is not spiteful: while she is nearly empty it leaves the tea alone.)
    const low = run.hp * 3 <= run.hpMax, pool = run.squares.filter((q) => q.state === 'faded' && bandOf(q.r) === b && !(low && q.type === 'tea') && passable(run, b, q));
    // Leave the player something to choose from.
    if (pool.length <= 3) break;
    const q = rng.weighted(pool, (s) => 1 + (s.r % BAND_ROWS === 0 ? 1.2 : 0) + (neighbours(run, s).some((n) => n.state === 'hole') ? 1.5 : 0));
    q.state = 'loose';
    loosened.push(q);
  }
  return { lost, loosened };
};

export interface QuiltSource {
  /** Draws a patch id for a square. */
  patch: (rng: Rng, fabric: Fabric, band: number, fine: boolean, row?: number) => string | null;
  memory: (rng: Rng, band: number) => string;
  rule: (rng: Rng, band: number, type: SquareType) => string;
}

/** `first`: on the first evening of all there is enough to learn without knots at the bottom of the quilt, and nobody has met Mr. Pomfret yet, let alone bought anything from him.
 *  `own`: the cloth she packed. It is where she begins, and in every other part of the quilt but one; otherwise there would be no point in asking. */
export const makeSquares = (seed: number, src: QuiltSource, cloths: readonly Fabric[] = FABRICS, own?: Fabric, first = false): Square[] => {
  const rng = new Rng(seed).fork('quilt'), hers = new Rng(seed).fork('pack'), without = hers.int(1, BANDS - 1);
  const out: Square[] = [];
  for (let b = 0; b < BANDS; b++) {
    // Each band leans toward two or three of tonight's cloths, so clusters form and routes matter.
    const lean = rng.shuffle([...cloths]).slice(0, rng.chance(0.5) ? 2 : 3), mine = own !== undefined && b !== without;
    if (mine && !lean.includes(own)) lean[0] = own;
    const cells: Square[] = [];
    for (let j = 0; j < BAND_ROWS; j++)
      for (let c = 0; c < COLS; c++) {
        const r = b * BAND_ROWS + j;
        cells.push({ c, r, type: 'patch', fabric: rng.chance(0.78) ? rng.pick(lean) : rng.pick(cloths), patch: null, state: 'faded', level: 1, memory: '', stitch: null, rule: '', seed: Math.floor(rng.next() * 0x7fffffff) });
      }
    // Smooth once: half the time a square copies a neighbour, giving small islands of cloth.
    for (const q of cells) if (rng.chance(0.4)) {
      const n = cells.filter((o) => Math.abs(o.c - q.c) + Math.abs(o.r - q.r) === 1);
      q.fabric = rng.pick(n).fabric;
    }
    // At least four of it, and those together where they can be.
    if (mine) for (let i = 0; i < 12 && cells.filter((q) => q.fabric === own).length < 4; i++) {
      const near = cells.filter((q) => q.fabric !== own && cells.some((o) => o.fabric === own && Math.abs(o.c - q.c) + Math.abs(o.r - q.r) === 1));
      hers.pick(near.length ? near : cells).fabric = own;
    }
    const free = rng.shuffle(cells.filter((q) => q.r % BAND_ROWS !== 0 || b > 0));
    const take = (t: SquareType, n: number, ok: (q: Square) => boolean = () => true): void => {
      for (let i = 0; i < n; i++) {
        const k = free.findIndex(ok);
        if (k < 0) return;
        free.splice(k, 1)[0]!.type = t;
      }
    };
    if (!first) take('stall', 1, (q) => q.r % BAND_ROWS > 0);
    take('tea', 1, (q) => q.r % BAND_ROWS === BAND_ROWS - 1 || b > 0);
    if (!first || b > 0) take('snarl', b === 0 ? 1 : 2, (q) => q.r % BAND_ROWS > 0);
    take('keepsake', 1);
    if (b % 2 === 1 || rng.chance(0.5)) take('onepull', 1);
    const used = new Set(out.map((q) => q.patch));
    for (const q of cells) {
      if (q.type === 'patch' || q.type === 'snarl' || q.type === 'onepull') {
        for (let k = 0; k < 24; k++) {
          const id = src.patch(rng, q.fabric, b, q.type === 'snarl', q.r);
          if (id === null) break;
          q.patch = id;
          if (!used.has(id)) break;
        }
        used.add(q.patch);
      }
      q.memory = src.memory(rng, b);
      q.rule = src.rule(rng, b, q.type);
      out.push(q);
    }
  }
  return out;
};
