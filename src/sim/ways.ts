// Finding the way to her when there is a hole in the floor. Everything that walks uses this: see `chase` and `orbit` in brain.ts.
import type { Enemy } from './ents.ts';
import type { World } from './world.ts';
import { dist, len } from '../core/math.ts';

export const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

/** Is there cloth all the way from A to B, and a bit of it to either side? */
export const sees = (w: World, ax: number, ay: number, bx: number, by: number, m = 6): boolean => {
  const a = w.arena, L = dist(ax, ay, bx, by) || 1, n = Math.ceil(L / 14), ox = ((ay - by) / L) * m, oy = ((bx - ax) / L) * m;
  for (let i = 1; i < n; i++) {
    const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n;
    if (!a.isFloor(...a.cellAt(x + ox, y + oy)) || !a.isFloor(...a.cellAt(x - ox, y - oy))) return false;
  }
  return true;
};
/** Is there cloth between it and her? */
export const facing = (e: Enemy, w: World): boolean => sees(w, e.x, e.y, w.player.x, w.player.y);

/** How many squares it is to hers from every other, by way of the cloth. Counted once for everybody, and again when she moves. */
const counted = new WeakMap<World, { at: number; d: Int16Array }>();
const count = (w: World): Int16Array | null => {
  const a = w.arena, [px, py] = a.cellAt(w.player.x, w.player.y), at = py * a.cols + px, had = counted.get(w);
  // In mid-air over nothing she is still wherever she was.
  if (had?.at === at || !a.isFloor(px, py)) return had?.d ?? null;
  const d = new Int16Array(a.cols * a.rows).fill(-1), q = [at];
  d[at] = 0;
  for (const k of q) {
    const x = k % a.cols, y = Math.floor(k / a.cols);
    for (const [i, j] of WAYS) if (a.isFloor(x + i, y + j) && d[k + i + j * a.cols]! < 0) {
      d[k + i + j * a.cols] = d[k]! + 1;
      q.push(k + i + j * a.cols);
    }
  }
  counted.set(w, { at, d });
  return d;
};

/**
 * Which way to her, and how far. Straight, if there is cloth all the way. If there is a hole in it, round: as far along as it can see, and
 * then again from there. Where it is as near one way as the other they do not all go the same way, so she gets them from both.
 */
export const toward = (e: Enemy, w: World): { x: number; y: number; d: number; round: boolean } => {
  const n = e.n, a = w.arena;
  if (w.t >= (n['wayT'] ?? 0)) {
    n['wayT'] = w.t + 0.17;
    n['round'] = 0;
    const d = facing(e, w) ? null : count(w), [i0, j0] = a.cellAt(e.x, e.y);
    if (d && a.isFloor(i0, j0)) for (let k = j0 * a.cols + i0; d[k]! > 0;) {
      let to = -1, bs = Infinity;
      for (const [i, j] of WAYS) {
        const q = k + i + j * a.cols;
        if (!a.isFloor((k % a.cols) + i, Math.floor(k / a.cols) + j) || d[q]! !== d[k]! - 1) continue;
        const v = (i ? 0 : 1) * (e.id % 2 ? 1 : -1);
        if (v < bs) {
          bs = v;
          to = q;
        }
      }
      if (to < 0) break;
      const x = a.x0 + ((to % a.cols) + 0.5) * a.cell, y = a.y0 + (Math.floor(to / a.cols) + 0.5) * a.cell;
      if (n['round'] && !sees(w, e.x, e.y, x, y)) break;
      n['round'] = 1;
      n['wayX'] = x;
      n['wayY'] = y;
      n['wayD'] = d[to]! * a.cell;
      k = to;
    }
  }
  if (!n['round']) return { ...w.toPlayer(e), round: false };
  const dx = n['wayX']! - e.x, dy = n['wayY']! - e.y, d = len(dx, dy) || 1;
  if (d < 24) n['wayT'] = 0;
  return { x: dx / d, y: dy / d, d: d + n['wayD']!, round: true };
};
