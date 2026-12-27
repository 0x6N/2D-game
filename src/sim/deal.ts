// Where a tear throws what comes out of it. Never at random: a row, a ring, a clump, two rows. Each
// is an offer of a figure, laid out where a needle can get at it.
import { TAU, clamp, dist } from '../core/math.ts';
import type { World } from './world.ts';
import type { Tear } from './ents.ts';

type Figure = 'row' | 'ring' | 'clump' | 'rows' | 'arc' | 'cross';

const layout = (f: Figure, n: number, j: () => number): [number, number][] => {
  const out: [number, number][] = [];
  if (f === 'row') for (let i = 0; i < n; i++) out.push([(i - (n - 1) / 2) * 52 + j() * 5, j() * 7]);
  else if (f === 'ring') for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    out.push([Math.cos(a) * 114 + j() * 6, Math.sin(a) * 114 + j() * 6]);
  } else if (f === 'clump') for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = 17 * Math.sqrt(i + 0.4);
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  } else if (f === 'rows') for (let i = 0; i < n; i++) {
    const k = Math.floor(i / 2), m = Math.ceil(n / 2);
    out.push([(k - (m - 1) / 2) * 74 + (i % 2) * 37, (i % 2 ? 1 : -1) * 78 + j() * 6]);
  } else if (f === 'arc') for (let i = 0; i < n; i++) {
    const a = ((i - (n - 1) / 2) / Math.max(1, n - 1)) * 2.1;
    out.push([Math.sin(a) * 130, -Math.cos(a) * 130 + 95]);
  } else for (let i = 0; i < n; i++) {
    const a = (i % 4) * (TAU / 4) + TAU / 8, r = 58 + Math.floor(i / 4) * 52;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
};

/** Landing places for a breath of creatures. Specials go to the outside, away from the doll. */
export const deal = (w: World, t: Tear, ids: readonly string[]): { id: string; x: number; y: number }[] => {
  const p = w.player, rng = w.rng, cost = (id: string): number => w.defs.get(id.replace('*', ''))?.cost ?? 1;
  const small = ids.filter((i) => cost(i) < 3 && !i.startsWith('*')), big = ids.filter((i) => !small.includes(i));
  const out: { id: string; x: number; y: number }[] = [], n = small.length, j = (): number => rng.spread(1);
  if (n) {
    const pool: Figure[] = n >= 5 ? ['ring', 'row', 'rows', 'clump', 'arc'] : n === 4 ? ['row', 'cross', 'clump', 'arc'] : ['row', 'clump', 'arc'];
    let best: [number, number][] | null = null, bs = -Infinity, bf: Figure = 'clump';
    for (let k = 0; k < 26; k++) {
      const f = rng.pick(pool), dir = t.ang + (rng.chance(0.5) ? 1 : -1) * (Math.PI / 2) + rng.spread(1.1), far = rng.range(120, 260);
      const cx = t.x + Math.cos(dir) * far, cy = t.y + Math.sin(dir) * far, rot = rng.angle(), c = Math.cos(rot), s = Math.sin(rot);
      const pts = layout(f, n, j).map(([x, y]): [number, number] => [cx + x * c - y * s, cy + x * s + y * c]);
      let v = f === t.dealt ? -1.2 : 0;
      for (const [x, y] of pts) {
        if (!w.arena.inside(x, y, 16)) v -= 1.6;
        const d = dist(x, y, p.x, p.y);
        if (d < 96) v -= 1.4;
        if (d > 420) v -= 0.4;
        for (const e of w.enemies) if (!e.dead && dist(x, y, e.x, e.y) < 26) v -= 0.25;
      }
      const d = dist(cx, cy, p.x, p.y);
      v -= Math.abs(d - 210) / 260;
      v += rng.next() * 0.5;
      if (v > bs) {
        bs = v;
        best = pts;
        bf = f;
      }
    }
    t.dealt = bf;
    best!.forEach(([x, y], i) => {
      const q = w.arena.resolve(x, y, 16);
      out.push({ id: small[i]!, x: q.x, y: q.y });
    });
  }
  for (const id of big) {
    let bx = t.x, by = t.y, bs = -Infinity;
    for (let k = 0; k < 14; k++) {
      const a = rng.angle(), r = rng.range(90, 230), q = w.arena.resolve(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, 24), d = dist(q.x, q.y, p.x, p.y);
      const v = -Math.abs(clamp(d, 0, 300) - 300) / 100 + rng.next() * 0.6;
      if (v > bs) {
        bs = v;
        bx = q.x;
        by = q.y;
      }
    }
    out.push({ id, x: bx, y: by });
  }
  return out;
};
