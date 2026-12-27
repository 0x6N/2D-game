// The Harbour: Linnet, eight to fourteen. Summers, ferries, the chandlery. The sea is denim and the foam is lace, and four times a
// minute it comes in and moves everything that is not stitched down.
import type { BiomeDef } from './types.ts';
import type { Enemy, Prop, PropDef } from '../../sim/ents.ts';
import type { Ent, Hazard } from '../../sim/types.ts';
import type { World } from '../../sim/world.ts';
import type { Layout } from '../layouts.ts';
import type { RoomSpec, Roster } from '../../run/rooms.ts';
import type { Rng } from '../../core/rng.ts';
import { DRIFT, HARBOUR, killick, shell } from '../enemies/harbour.ts';
import { HARBOUR_FLOOR, HARBOUR_MOOD } from '../../art/floors_harbour.ts';
import { clamp, dist } from '../../core/math.ts';

// ------------------------------------------------------------------ the tide

export const TIDE = {
  /** Front to back of the wave, and how fast it crosses. */
  depth: 170, speed: 440,
  /** How fast it takes things along with it. */
  carry: 250,
  /** Seconds of foam lapping at the hem before it comes. */
  warn: 2.4,
};

/** How hard the wave is pulling at a point; 0 outside it. `half` is half the arena, measured the way it is going. */
const flow = (h: Hazard, x: number, y: number, half: number): number => {
  const k = (h.data - (x * h.x2 + y * h.y2 + half)) / TIDE.depth;
  return k < 0 || k > 1 ? 0 : TIDE.carry * (k < 0.1 ? k * 10 : 1 - 0.6 * (k - 0.1));
};

/** Is her thread through something that is not going anywhere? Then neither is she. */
export const moored = (w: World): Ent | null => {
  const l = w.thread.laces[w.thread.laces.length - 1];
  if (l) return l.tear;
  for (const b of w.thread.beads) if (b.ent.fixed) return b.ent;
  return null;
};

/**
 * One hazard runs the sea for the whole room. While `data` is below 0 it is out, and `arm` counts down to the next wave; then `data` is
 * how far across the front has come. (x2, y2) is the way it is going. It hurts nobody. It carries off whatever is loose, and whatever is
 * loose catches on thread: a line laid across the tide is a net.
 */
export const tide = (w: World, rng: Rng, first = rng.range(6.5, 9)): Hazard => {
  const a = w.arena, wide = rng.chance(a.w > a.h * 1.3 ? 0.62 : 0.5), s = rng.chance(0.5) ? 1 : -1;
  const span = wide ? a.w : a.h, half = span / 2;
  let tugged = false;
  return w.hazard({
    kind: 'tide', x: 0, y: 0, x2: wide ? s : 0, y2: wide ? 0 : s, r: half, dur: Infinity, dmg: 0, arm: first, data: -1,
    tick: (h, ww, dt) => {
      if (h.data < 0) {
        const was = h.arm;
        h.arm -= dt;
        if (was > TIDE.warn && h.arm <= TIDE.warn) ww.emit({ e: 'sfx', id: 'tide', x: -h.x2 * half, y: -h.y2 * half });
        if (h.arm > 0) return;
        h.data = 0;
        tugged = false;
      }
      h.data += TIDE.speed * dt;
      const p = ww.player, pull = p.state === 'free' ? flow(h, p.x, p.y, half) : 0;
      if (pull > 0) {
        const to = moored(ww), k = to ? 0.12 : 1;
        if (to && !tugged) {
          tugged = true;
          ww.emit({ e: 'twang', x: to.x, y: to.y, r: 34 });
        }
        p.x += h.x2 * pull * k * dt;
        p.y += h.y2 * pull * k * dt;
      }
      for (const e of ww.enemies) {
        if (e.dead || e.hidden || e.yank || e.boss || e.fixed || e.emerge > 0 || (e.n['net'] ?? 0) > ww.t) continue;
        // Fliers only get wet with their feet down.
        if (e.def.flying && DRIFT[e.def.id] === undefined && (e.n['alt'] ?? 1) > 0.3) continue;
        const f = flow(h, e.x, e.y, half);
        if (f <= 0) continue;
        e.n['wet'] = ww.t;
        const k = (DRIFT[e.def.id] ?? clamp(1.1 - e.mass * 0.09, 0.45, 1.05)) * f * dt;
        e.x += h.x2 * k;
        e.y += h.y2 * k;
      }
      for (const q of ww.shots) if (!q.strung && !q.yank) {
        const f = flow(h, q.x, q.y, half) * 0.8 * dt;
        q.x += h.x2 * f;
        q.y += h.y2 * f;
      }
      for (const q of ww.pickups) {
        const f = flow(h, q.x, q.y, half) * dt;
        q.x += h.x2 * f;
        q.y += h.y2 * f;
      }
      for (const q of ww.props) {
        const f = flow(h, q.x, q.y, half);
        if (f <= 0) continue;
        q.n['wet'] = ww.t;
        if (q.fixed || q.yank) continue;
        q.x += h.x2 * f * 0.95 * dt;
        q.y += h.y2 * f * 0.95 * dt;
      }
      if (h.data > span + TIDE.depth) {
        // And out again, the other way.
        h.data = -1;
        h.arm = rng.range(12, 16) - span / TIDE.speed;
        h.x2 = -h.x2;
        h.y2 = -h.y2;
      }
    },
  });
};

// ------------------------------------------------------------------ furniture

const clang = (p: Prop, w: World, by: Ent, id: string, power = 0.8): void => {
  p.wobble = 1;
  p.wobbleA = Math.atan2(p.y - by.y, p.x - by.x);
  w.emit({ e: 'sfx', id, x: p.x, y: p.y, power });
};

/** Bollard: cast iron. The best thing in the harbour to finish on: whatever is reeled into it takes a third again. */
export const bollard: PropDef = {
  id: 'bollard', kind: 'steel', r: 19, solid: true, fixed: true, weight: 5, mass: 1e6,
  onStruck(p, w, by, power) {
    clang(p, w, by, 'pierce_steel');
    if (by.etype === 'enemy' && !by.dead) w.damage(by as Enemy, power * 0.35, 'impact');
  },
};

/** Something coming off a buoy: straight at the next thing along. */
const bounce = (w: World, from: Prop, e: Enemy, power: number): void => {
  if (e.dead || e.yank || e.strung) return;
  const to = w.nearestEnemy(from.x, from.y, 340, (q) => q === e || q.yank > 0 || q.emerge > 0);
  const a = to ? Math.atan2(to.y - e.y, to.x - e.x) : Math.atan2(e.y - from.y, e.x - from.x);
  let v = 820;
  e.stun = Math.max(e.stun, 0.7);
  w.hazard({
    kind: 'bounce', x: e.x, y: e.y, r: e.r, dur: 0.5, dmg: 0, owner: e.id,
    tick: (h, ww, dt) => {
      if (e.dead || e.yank || e.strung) return void (h.dead = true);
      v *= Math.exp(-2.2 * dt);
      const q = ww.arena.resolve(e.x + Math.cos(a) * v * dt, e.y + Math.sin(a) * v * dt, e.r * 0.8);
      e.x = h.x = q.x;
      e.y = h.y = q.y;
      if (q.hit) h.dead = true;
      for (const o of ww.enemies) {
        if (o === e || o.dead || o.hidden || o.yank || dist(o.x, o.y, e.x, e.y) > o.r + e.r) continue;
        h.dead = true;
        ww.emit({ e: 'slam', x: o.x, y: o.y, power: 480 });
        ww.damage(o, power, 'impact', Math.cos(a), Math.sin(a));
        ww.damage(e, power * 0.5, 'impact', -Math.cos(a), -Math.sin(a));
        if (!o.boss) {
          o.kx += Math.cos(a) * 420;
          o.ky += Math.sin(a) * 420;
          o.stun = Math.max(o.stun, 0.8);
        }
        break;
      }
    },
  });
};

const PEAL = 125;

/** Buoy: rings for everything that lands on it, and everybody within earshot feels it. What survives the landing is given back. */
export const buoy: PropDef = {
  id: 'buoy', kind: 'steel', r: 20, solid: true, fixed: true, weight: 6, mass: 1e6,
  onPierce: (p, w) => w.emit({ e: 'sfx', id: 'bell', x: p.x, y: p.y }),
  onStruck(p, w, by, power) {
    clang(p, w, by, 'bell', 1);
    w.emit({ e: 'darn', x: p.x, y: p.y, r: PEAL });
    w.areaDamage(p.x, p.y, PEAL, power * 0.22, 'knot', by.yank, 220);
    if (by.etype === 'enemy') w.after(0.01, () => bounce(w, p, by as Enemy, power * 0.6));
  },
  onTick(p, w) {
    // It rides the wave, and says so.
    const wet = p.n['wet'] ?? -9;
    if (wet >= w.t - w.dt * 1.5 && !p.n['rung']) {
      p.n['rung'] = 1;
      p.wobble = 1;
      w.emit({ e: 'sfx', id: 'bell', x: p.x, y: p.y, power: 0.35 });
    } else if (wet < w.t - 0.5) p.n['rung'] = 0;
  },
};

/** Staves and splinters: purely for show. */
const wreck = (w: World, p: Prop, kind: string): void => void w.hazard({ kind, x: p.x, y: p.y, r: p.r, dur: 1.1, dmg: 0, data: p.id });

/** Crate: floats, slides, and comes to bits over whatever it lands on. */
export const crate: PropDef = {
  id: 'crate', kind: 'button', r: 19, solid: true, fixed: false, weight: 8, mass: 2.2,
  onLand: (p, w, _into, power) => smash(p, w, power),
  onStruck: (p, w, _by, power) => smash(p, w, power),
};
const smash = (p: Prop, w: World, power: number): void => {
  if (p.dead) return;
  p.dead = true;
  wreck(w, p, 'crate-bits');
  w.emit({ e: 'slam', x: p.x, y: p.y, power: 620 });
  w.areaDamage(p.x, p.y, 88, power * 0.5, 'impact', p.yank, 280);
  w.dropButtons(p.x, p.y, 2.6);
};

/** Lobster pot: something is in it. */
export const pot: PropDef = {
  id: 'pot', kind: 'button', r: 18, solid: true, fixed: false, weight: 7, mass: 1.8,
  onLand: (p, w, _into, power) => spill(p, w, power),
  onStruck: (p, w, _by, power) => spill(p, w, power),
};
const spill = (p: Prop, w: World, power: number): void => {
  if (p.dead) return;
  p.dead = true;
  wreck(w, p, 'pot-bits');
  w.emit({ e: 'slam', x: p.x, y: p.y, power: 420 });
  w.areaDamage(p.x, p.y, 70, power * 0.3, 'impact', p.yank, 200);
  w.dropButtons(p.x, p.y, 1.2);
  // Out they come, once the noise has stopped, and not at their best.
  w.after(0.28, () => {
    if (w.cleared) return;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283 + w.rng.spread(0.7), q = w.freeSpot(p.x + Math.cos(a) * 82, p.y + Math.sin(a) * 82, 14), e = w.spawn('limpet', p.x, p.y, { emerge: 0.5 });
      e.toss = { x0: p.x, y0: p.y, x1: q.x, y1: q.y, dur: 0.5 };
      e.stun = 2;
    }
  });
};

/** Net: holds whatever blunders in. Put the needle through it and the whole catch is on your thread. */
export const net: PropDef = {
  id: 'net', kind: 'fluff', r: 52, solid: false, fixed: true, weight: 2, mass: 1e6,
  onTick(p, w, dt) {
    p.n['shut'] = Math.max(0, (p.n['shut'] ?? 0) - dt);
    if (p.n['shut'] > 0 || p.strung) return;
    for (const e of w.enemies) {
      if (e.dead || e.hidden || e.yank || e.strung || e.boss || e.fixed || e.emerge > 0 || e.mass > 4) continue;
      if (e.def.flying && (e.n['alt'] ?? 1) > 0.3) continue;
      const d = dist(e.x, e.y, p.x, p.y);
      if (d > p.r - 4) continue;
      if ((e.n['wary'] ?? 0) > w.t) continue;
      if ((e.n['net'] ?? 0) <= w.t) {
        // Just gone in. It will work its way out in the end, and remember.
        if (!e.n['until'] || e.n['until']! < w.t - 6) e.n['until'] = w.t + 3.2;
        p.wobble = Math.max(p.wobble, 0.6);
        w.emit({ e: 'sfx', id: 'snag', x: e.x, y: e.y, power: 0.5 });
      }
      if (e.n['until']! < w.t) {
        e.n['wary'] = w.t + 6;
        continue;
      }
      e.n['net'] = w.t + 0.05;
      e.stun = Math.max(e.stun, 0.06);
      e.kx *= 0.9;
      e.ky *= 0.9;
    }
  },
  onPierce(p, w) {
    const th = w.thread, k = th.strokes.length - 1;
    if ((p.n['shut'] ?? 0) > 0 || k < 0) return;
    p.n['shut'] = 7;
    let n = 0;
    for (const e of w.enemies) {
      if (e.dead || e.hidden || e.yank || e.strung || e.boss || e.emerge > 0 || (e.def.flying && (e.n['alt'] ?? 1) > 0.3)) continue;
      if (dist(e.x, e.y, p.x, p.y) > p.r + e.r * 0.5) continue;
      w.catch({ ent: e, how: 'snagged', k, u: th.drawn + 0.1 * ++n, hx: e.x, hy: e.y, t: w.t });
      e.stun = Math.max(e.stun, 0.6);
      w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
    }
  },
};

export const HARBOUR_PROPS: PropDef[] = [bollard, buoy, crate, pot, net, shell, killick];

// ------------------------------------------------------------------ quays and jetties

export const HARBOUR_LAYOUTS: Layout[] = [
  // Two piers round a basin.
  { id: 'horseshoe', size: 2, rows: ['T##T##T#', '#X#P##X#', '##....##', '#X#..#X#', 'T##..##T'] },
  // A broad quay with slips cut into it.
  { id: 'slips', size: 2, rows: ['.T##..T#.', '###X####T', 'T##P#R###', '####X##X#', '.#T..##T.'] },
  // Two locks and the gangway between them.
  { id: 'lock', size: 2, rows: ['T##T##T', '#X.#.X#', '##.P.##', '#X.#.X#', 'T##T##T'] },
  { id: 'crescent', size: 3, rows: ['T##...##T', '#X##T##X#', '##X###X##', '.###P###.', '..T#B#T..'] },
  { id: 'pontoon', size: 1, rows: ['T##.T#', '#X##X#', '##X###', 'T#P##T'] },
];

const ROSTER: Roster[] = [
  { id: 'sprat', weight: 4.2, from: 0 },
  { id: 'limpet', weight: 3.6, from: 0 },
  { id: 'gull', weight: 1.5, from: 0, max: 1 },
  { id: 'doily', weight: 1.7, from: 0, max: 2 },
  { id: 'angler', weight: 1.8, from: 0, max: 2 },
  { id: 'conger', weight: 1.5, from: 4.8, max: 1 },
  { id: 'hermit', weight: 1.5, from: 5.4, max: 2 },
  { id: 'mooring', weight: 1.3, from: 6, max: 1 },
];
const PLAIN = ['sprat', 'limpet'];

/** Nobody can meet the whole harbour at once: each square gets two or three of its characters, and as much flotsam as it likes. */
const cast = (w: World, spec: RoomSpec, rng: Rng, d: number): void => {
  const lists = spec.tears.flatMap((t) => [t.burst, t.brood ?? []]), cost = (id: string): number => w.defs.get(id)?.cost ?? 1;
  const special = (id: string): boolean => !id.startsWith('*') && !PLAIN.includes(id);
  const stars = lists.flat().filter((id) => id.startsWith('*')).map((id) => id.slice(1));
  const on = [...new Set([...stars, ...rng.shuffle([...new Set(lists.flat().filter(special))])])].slice(0, d < 6 ? 2 : 3);
  for (const l of lists) {
    const had: Record<string, number> = {};
    for (let i = 0, m = l.length; i < m; i++) {
      const id = l[i]!;
      if (!special(id)) continue;
      const as = on.includes(id) ? id : on.find((q) => cost(q) <= cost(id) && cost(q) >= cost(id) - 2);
      const cap = (ROSTER.find((q) => q.id === as)?.max ?? 9) * (l.length > 9 ? 2 : 1);
      if (as && (had[as] = (had[as] ?? 0) + 1) <= cap) l[i] = as;
      else {
        l[i] = rng.pick(PLAIN);
        if (cost(id) > 2 && l.length < 9) l.push(rng.pick(PLAIN));
      }
    }
  }
};

const furnish: BiomeDef['furnish'] = (w, spec, rng) => {
  cast(w, spec, rng, Math.log(Math.max(1, spec.hpScale)) / Math.log(1.1));
  // Something to tie up to first; then something to throw; then something odd.
  const deck: PropDef[] = [bollard, ...rng.shuffle([crate, net, buoy, bollard, pot, crate])];
  const spots = rng.shuffle([...spec.furniture]);
  spots.forEach((s, i) => {
    const d = deck[i % deck.length]!, x = s.x + rng.spread(24), y = s.y + rng.spread(20);
    w.addProp(d, x, y);
    if (d === crate && rng.chance(0.55)) {
      const a = rng.angle(), q = w.freeSpot(x + Math.cos(a) * 42, y + Math.sin(a) * 42, 20);
      w.addProp(crate, q.x, q.y);
    }
  });
  tide(w, rng);
};

export const harbour: BiomeDef = {
  id: 'harbour', name: 'The Harbour', band: 1,
  floor: HARBOUR_FLOOR, mood: HARBOUR_MOOD,
  enemies: HARBOUR, props: HARBOUR_PROPS,
  roster: ROSTER,
  elites: ['angler', 'hermit', 'mooring', 'gull'],
  furnish,
  layouts: HARBOUR_LAYOUTS,
  music: 'harbour',
  blooms: ['deco/thrift', 'deco/shell', 'deco/star', 'deco/samphire', 'deco/samphire'],
};
