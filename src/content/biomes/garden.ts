// The Garden: Linnet, nought to eight. Beans on canes, sunflowers, a watering can. Nothing here is trying very hard to hurt you.
//
// The first bed anyone sews in, so it is mostly toys. Everything standing in it is a sentence about thread:
//   sunflowers look at the end of your line       (that is where it is all about to go)
//   a flowerpot is a thing to throw               a watering can is a thing to throw things at
//   the washing line catches what blunders in     (and hangs it up in a row, which is what a lunge is for)
// And what you mend, grows.
import type { BiomeDef } from './types.ts';
import type { Enemy, Prop, PropDef } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import { PAR, type RoomSpec, type Roster } from '../../run/rooms.ts';
import type { Layout } from '../layouts.ts';
import type { Rng } from '../../core/rng.ts';
import { clamp, damp, dampAngle, dist, pointInPolygon } from '../../core/math.ts';
import { GARDEN } from '../enemies/garden.ts';
import { GARDEN_MORE, molehill } from '../enemies/garden_more.ts';
import { PROPS } from '../props.ts';
import { GARDEN_FLOOR } from '../../art/floors.ts';
import { DEFAULT_MOOD } from '../../gfx/renderer.ts';

// ------------------------------------------------------------------ sunflower

/** Buttons in a sunflower's face. Each thing you land on it knocks one out. */
export const PIPS = 5;

/** A fixed anchor that pays. Looks wherever the thread ends. */
export const sunflower: PropDef = {
  id: 'sunflower', name: 'Sunflower', about: 'Watches the end of your thread. Pays if you end on it.', kind: 'button', r: 15, solid: true, fixed: true, weight: 5, mass: 1e6,
  onTick: (p, w, dt) => {
    const n = p.n;
    n['pips'] ??= PIPS;
    n['grow'] = Math.min(1, (n['grow'] ?? 1) + dt * 1.5);
    const a = w.thread.anchor(), mine = a?.ent === p, tx = a ? a.x : w.player.x, ty = a ? a.y : w.player.y;
    if (!mine) n['look'] = dampAngle(n['look'] ?? 1.57, Math.atan2(ty - p.y, tx - p.x), 5, dt);
    n['perk'] = damp(n['perk'] ?? 0, mine ? 1 : 0, 9, dt);
    n['far'] = damp(n['far'] ?? 0, mine ? 0 : clamp(dist(p.x, p.y, tx, ty) / 120, 0, 1), 6, dt);
  },
  onStruck: (p, w) => {
    p.wobble = 1;
    if ((p.n['pips'] ?? PIPS) <= 0) return;
    p.n['pips'] = (p.n['pips'] ?? PIPS) - 1;
    w.dropButtons(p.x, p.y + 8, 1);
    w.emit({ e: 'sfx', id: 'pierce_button', x: p.x, y: p.y, power: 0.7 });
  },
};

// ------------------------------------------------------------------ watering can

const SPLASH = 128;

/** Full to the brim. Whatever hits it, or whatever it hits, everybody gets wet. */
export const wateringcan: PropDef = {
  id: 'wateringcan', name: 'Watering Can', about: 'Knock it, or throw it. Everyone near stands about dripping.', kind: 'steel', r: 19, solid: true, fixed: false, weight: 8, mass: 3,
  onTick: (p, _w, dt) => {
    const n = p.n;
    n['full'] = Math.min(1, (n['full'] ?? 1) + dt / 9);
    n['tip'] = Math.max(0, (n['tip'] ?? 0) - dt);
  },
  onLand: (p, w) => spill(p, w),
  onStruck: (p, w) => spill(p, w),
};

const spill = (p: Prop, w: World): void => {
  p.wobble = 1;
  if ((p.n['full'] ?? 1) < 1) return;
  p.n['full'] = 0;
  p.n['tip'] = 1.5;
  w.hazard({ kind: 'garden-splash', x: p.x, y: p.y, dur: 0.7, dmg: 0, r: SPLASH });
  w.hazard({ kind: 'garden-puddle', x: p.x, y: p.y, dur: 7, dmg: 0, r: SPLASH * 0.62, tick: (h) => {
    for (const e of w.enemies) if (!e.def.flying && !e.hidden && dist(e.x, e.y, h.x, h.y) < h.r) e.chill = Math.max(e.chill, 0.25);
  } });
  w.emit({ e: 'sfx', id: 'hush', x: p.x, y: p.y, power: 1.2 });
  w.emit({ e: 'slam', x: p.x, y: p.y, power: 260 });
  // A sunflower that has given everything will do it all again for a drink. Once.
  for (const q of w.props) if (q.def.id === 'sunflower' && !q.n['drank'] && (q.n['pips'] ?? PIPS) <= 0 && dist(q.x, q.y, p.x, p.y) < SPLASH + q.r) {
    q.n['drank'] = 1;
    q.n['pips'] = PIPS;
    q.n['grow'] = 0.45;
    q.wobble = 1;
  }
  for (const e of w.enemies) {
    if (e.dead || e.boss || dist(e.x, e.y, p.x, p.y) > SPLASH + e.r) continue;
    e.chill = Math.max(e.chill, 3.5);
    e.n['wet'] = w.t;
    if (e.hidden || e.def.id === 'dandelion') continue;
    e.stun = Math.max(e.stun, e.tough ? 0.7 : 1.7);
    w.dropChalk(e.id);
  }
};

// ------------------------------------------------------------------ flowerpot

/** Breaks. That is what they are for. */
export const flowerpot: PropDef = {
  id: 'flowerpot', name: 'Flowerpot', about: 'Breaks over whoever it lands on. That is what it is for.', kind: 'button', r: 14, solid: true, fixed: false, weight: 6, mass: 1.4,
  onLand: (p, w, _into, power) => smash(p, w, power),
  onStruck: (p, w, _by, power) => smash(p, w, power),
};

const smash = (p: Prop, w: World, power: number): void => {
  if (p.dead) return;
  p.dead = true;
  w.hazard({ kind: 'garden-shards', x: p.x, y: p.y, dur: 2.6, dmg: 0, r: 0, data: p.id });
  w.emit({ e: 'slam', x: p.x, y: p.y, power: 330 });
  w.emit({ e: 'sfx', id: 'crockery', x: p.x, y: p.y, power: 0.9 });
  w.areaDamage(p.x, p.y, 74, 8 + power * 0.25, 'impact', p.yank, 240);
  // Somebody always keeps something under one of them.
  w.dropButtons(p.x, p.y, p.id % 4 === 0 ? 4 : 1);
};

// ------------------------------------------------------------------ washing line

/** How far above the foot of the post the line's own ground is: things on it hang behind the washing. */
export const LINE_Y = 10;
/** Room for one thing between pegs. */
const PEG_GAP = 58;

export const linepost: PropDef = { id: 'linepost', name: 'Washing Line', about: 'Catches whoever blunders in, and hangs them up in a row.', kind: 'button', r: 9, solid: true, fixed: true, weight: 4, mass: 1e6 };

interface Pegged {
  e: Enemy;
  slot: number;
  t: number;
}

/** Strings a washing line from (x1,y) to (x2,y). It catches whatever walks, flies or is knocked into it, and hangs it up tidily. */
export const washingLine = (w: World, x1: number, x2: number, y: number, seed: number): void => {
  const span = x2 - x1, slots = Math.max(2, Math.floor((span - 40) / PEG_GAP)), at = (i: number): number => x1 + span / 2 + (i - (slots - 1) / 2) * PEG_GAP;
  let on: Pegged[] = [];
  const landed: Enemy[] = [];
  const peg = (e: Enemy, p: Prop): boolean => {
    let best = -1, bd = Infinity;
    for (let i = 0; i < slots; i++) {
      if (on.some((q) => q.slot === i)) continue;
      const d = Math.abs(at(i) - e.x);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    // Five pegs to a line. There were more.
    if (best < 0 || on.length >= 5) return false;
    on.push({ e, slot: best, t: 0 });
    e.strung = 1;
    e.kx = e.ky = 0;
    w.dropChalk(e.id);
    p.n[`hit${best}`] = w.t;
    p.wobble = 1;
    w.emit({ e: 'snag', ent: e, x: at(best), y: y - 40, n: on.length });
    return true;
  };
  const able = (e: Enemy): boolean => !e.dead && !e.strung && !e.yank && !e.hidden && !e.boss && e.emerge <= 0 && !e.fixed && e.mass < 3 && !e.n['planted'] && e.def.id !== 'seed' && (e.n['dry'] ?? 0) < w.t;
  const post = (x: number, tick?: PropDef['onTick']): Prop => w.addProp({ ...linepost, onTick: tick, onStruck: (_p, _w, by) => {
    // Things pulled to a post are as good as thrown at the line.
    if (by.etype === 'enemy') landed.push(by as Enemy);
  } }, x, y);
  const far = post(x2);
  const near = post(x1, (p, _w, dt) => {
    on = on.filter((q) => {
      const e = q.e;
      if (e.dead || e.yank) return false;
      // She has it now.
      if (w.thread.has(e) || w.fallen?.th.has(e) || w.ghosts.some((g) => g.th.has(e))) return false;
      q.t += dt;
      if (q.t > (e.tough ? 2.5 : 7)) {
        // Wriggles off, and is careful for a bit.
        e.strung = 0;
        e.n['dry'] = w.t + 2.5;
        e.ky = (w.player.y > y ? 1 : -1) * 260;
        return false;
      }
      e.strung = 1;
      e.stun = Math.max(e.stun, 0.12);
      const k = 1 - Math.exp(-13 * dt);
      e.x += (at(q.slot) - e.x) * k;
      e.y += (y - (e.def.flying ? 6 : 13) - e.y) * k;
      e.kx = e.ky = 0;
      return true;
    });
    for (let i = 0; i < slots; i++) p.n[`on${i}`] = on.some((q) => q.slot === i) ? 1 : 0;
    for (const e of landed.splice(0)) if (able(e)) peg(e, p);
    if (on.length < 5) for (const e of w.enemies) {
      if (!able(e) || e.x < x1 + 12 || e.x > x2 - 12) continue;
      const ly = y - LINE_Y, a = e.py - ly, b = e.y - ly;
      if (a * b <= 0 || Math.abs(b) < e.r * 0.4 + 3) peg(e, p);
    }
  });
  // Hanging up is not the same as being out of reach: a loop round the washing takes the washing too.
  w.hooks.push({ loop: (_w, l) => {
    const was = l.n;
    for (const { e } of on) {
      if (e.dead || e.yank || w.thread.has(e) || !pointInPolygon(e.x, e.y, l.poly)) continue;
      w.catch({ ent: e, how: 'ringed', k: l.b, u: w.thread.drawn, hx: e.x, hy: e.y, t: w.t });
      l.n++;
      w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: w.thread.beads.length });
    }
    if (!was && l.n) w.emit({ e: 'sfx', id: 'loop', x: l.x, y: l.y });
  } });
  near.n['x2'] = x2;
  near.n['slots'] = slots;
  near.n['gap'] = PEG_GAP;
  near.n['seed'] = seed;
  far.n['end'] = 1;
};

// ------------------------------------------------------------------ setting out the bed

/** Dandelions somebody meant to have. They never go to seed on their own. */
const plant = (w: World, x: number, y: number, grown = 1): void => {
  const q = w.freeSpot(x, y, 20), e = w.spawn('dandelion', q.x, q.y);
  e.n['planted'] = 1;
  e.n['tame'] = 1;
  e.n['grow'] = grown;
};

const bed = (w: World, kind: string, x: number, y: number, rng: Rng): void => {
  const a0 = rng.angle();
  const ringed = (n: number, r: number, f: (px: number, py: number, i: number) => void): void => {
    for (let i = 0; i < n; i++) f(x + Math.cos(a0 + (i / n) * 6.283) * r, y + Math.sin(a0 + (i / n) * 6.283) * r * 0.8, i);
  };
  if (kind === 'sunflower') w.addProp(sunflower, x, y);
  else if (kind === 'can') w.addProp(wateringcan, x, y);
  else if (kind === 'pots') ringed(3, 34, (px, py) => void w.addProp(flowerpot, px, py));
  else if (kind === 'clocks') ringed(2, 44, (px, py) => plant(w, px, py));
};

const ROSTER: Roster[] = [
  { id: 'lint', weight: 5, from: 0 },
  { id: 'moth', weight: 1.8, from: 0 },
  { id: 'dandelion', weight: 0.9, from: 0, max: 1 },
  { id: 'bobble', weight: 1.6, from: 0, max: 1 },
  { id: 'hatpin', weight: 1.8, from: 1, max: 2 },
  { id: 'snippet', weight: 1.6, from: 1, max: 2 },
  { id: 'pincushion', weight: 1.4, from: 1, max: 2 },
  { id: 'moleskin', weight: 1.6, from: 1.5, max: 1 },
  { id: 'thimble', weight: 1.2, from: 2, max: 1 },
];
const PLAIN = ['lint', 'moth'];
/** Rooms that have been through here before. */
const SEEN_TO = new WeakSet<RoomSpec>();

/** A square is one small idea, not a parade. Lint and moths, and then one or two others, while everybody is still new. */
const cast = (w: World, spec: RoomSpec, rng: Rng, d: number): void => {
  const special = (id: string): boolean => !PLAIN.includes(id) && !id.startsWith('*'), cost = (id: string): number => w.defs.get(id)?.cost ?? 1;
  const lists = spec.tears.flatMap((t) => [t.burst, t.brood ?? []]), stars = lists.flat().filter((id) => id.startsWith('*')).map((id) => id.slice(1));
  const on = [...new Set([...stars, ...rng.shuffle([...new Set(lists.flat().filter(special))])])].slice(0, d < 2 ? 1 : d < 3.4 ? 2 : 3);
  for (const l of lists) {
    const had: Record<string, number> = {};
    for (let i = 0, m = l.length; i < m; i++) {
      const id = l[i]!;
      if (!special(id)) continue;
      const as = on.includes(id) ? id : on.find((q) => cost(q) <= cost(id) && cost(q) >= cost(id) - 2);
      const cap = (ROSTER.find((q) => q.id === as)?.max ?? 9) * (l.length > 9 ? 2 : 1);
      if (as && (had[as] = (had[as] ?? 0) + 1) <= cap) {
        l[i] = as;
        continue;
      }
      l[i] = rng.chance(0.75) ? 'lint' : 'moth';
      if (cost(id) > 2 && l.length < 9) l.push('lint');
    }
  }
};

/** Somewhere a rip would fit: on the cloth, clear of the others, of the doll and of the furniture, and lying the way there is most room to cross it. */
const gap = (w: World, spec: RoomSpec, rng: Rng, others: readonly { x: number; y: number }[]): { x: number; y: number; ang: number } | null => {
  const near = (x: number, y: number, l: readonly { x: number; y: number }[]): number => l.reduce((m, q) => Math.min(m, dist(x, y, q.x, q.y)), 900);
  let at: { x: number; y: number } | null = null, best = 0;
  for (const c of w.arena.floorCells()) {
    const x = c.x + rng.spread(26), y = c.y + rng.spread(26), room = near(x, y, others);
    if (!w.arena.inside(x, y, 52) || room < 215 || near(x, y, [spec.start]) < 175 || near(x, y, spec.furniture) < 118 || near(x, y, w.props.filter((p) => !p.def.pin)) < 104) continue;
    const v = Math.min(room, 420) + rng.next() * 160 - w.props.filter((p) => p.def.pin && dist(p.x, p.y, x, y) < 86).length * 120;
    if (v > best) {
      best = v;
      at = { x, y };
    }
  }
  if (!at) return null;
  const { x, y } = at, across = (a: number): number => [-1, 1].reduce((n, s) => n + Number(w.arena.inside(x - Math.sin(a) * 130 * s, y + Math.cos(a) * 130 * s, 16)), rng.next() * 0.9);
  return { x, y, ang: [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].map((a) => ({ a, n: across(a) })).sort((a, b) => b.n - a.n)[0]!.a + rng.spread(0.3) };
};

/** This is where the knees went: small rips, and one more of them than anywhere else. Mending is the best of it, so there is more mending. */
const knees = (w: World, spec: RoomSpec, rng: Rng, d: number): void => {
  const l = spec.tears;
  // Never two in the same hole.
  l.forEach((t, i) => {
    const q = l.slice(0, i).some((o) => dist(o.x, o.y, t.x, t.y) < 120) ? gap(w, spec, rng, l.filter((o) => o !== t)) : null;
    if (q) Object.assign(t, q);
  });
  if (spec.type !== 'patch' || d >= 5) return;
  const mean = l.reduce((a, t) => a + t.strain!, 0) / l.length, at = l.length < 4 ? gap(w, spec, rng, l) : null;
  if (at) {
    const like = rng.pick(l);
    l.splice(rng.int(1, l.length), 0, { ...like, ...at, opensAt: 0.25, swatch: null, burst: rng.shuffle(like.burst.filter((id) => !id.startsWith('*'))), brood: rng.shuffle([...(like.brood ?? [])]) });
    spec.par += PAR.tear;
  }
  // The first is hardly a snag, and the last is the one that got caught on the gate.
  l.forEach((t, i) => {
    t.eyelets = 3;
    t.strain = Math.round(mean * (l.length > 3 ? 1.04 : 1.35) * (0.7 + (0.6 * i) / (l.length - 1)) * rng.range(0.94, 1.06));
  });
};

const furnish = (w: World, spec: RoomSpec, rng: Rng): void => {
  // A bit of a breeze, always the same way in the same bed.
  const wind = rng.angle();
  w.n['windX'] = Math.cos(wind);
  w.n['windY'] = Math.sin(wind) * 0.6;

  const d = Math.log(Math.max(1, spec.hpScale)) / Math.log(1.1);
  // These two rewrite the plan of the room, so once is enough.
  if (!SEEN_TO.has(spec)) {
    SEEN_TO.add(spec);
    knees(w, spec, rng, d);
    cast(w, spec, rng, d);
  }
  w.tearTotal = spec.tears.length;
  let spots = [...spec.furniture], line: { x1: number; x2: number; y: number } | null = null;
  // Two spots facing each other across the bed are a washing line, more often than not.
  for (const a of spots) {
    const b = spots.find((q) => Math.abs(q.y - a.y) < 1 && q.x - a.x >= 300 && q.x - a.x <= 660 && ![...spec.props, spec.start].some((o) => Math.abs(o.y - a.y) < 50 && o.x > a.x && o.x < q.x));
    if (!b || !(spec.id === 'washday' || rng.chance(0.42))) continue;
    line = { x1: a.x, x2: b.x, y: a.y + LINE_Y + (spec.id === 'washday' ? 36 : 0) };
    washingLine(w, line.x1, line.x2, line.y, rng.int(0, 999));
    spots = spots.filter((q) => q !== a && q !== b);
    break;
  }
  // One thing is worth looking at in each bed to begin with, and two later on. The rest is pots: there are always pots.
  const deck = rng.shuffle(['sunflower', 'can', 'clocks']);
  if (spec.id === 'lawn') deck.sort((a, b) => Number(b === 'clocks') - Number(a === 'clocks'));
  const many = d < 2 ? 1 : 2, star = deck.slice(0, many - (line ? 1 : 0));
  rng.shuffle(spots).forEach((s, i) => bed(w, i < star.length * (3 - many) ? star[i % star.length]! : 'pots', s.x, s.y, rng));

  // Something within reach of the first lunge, and a few things lying about.
  const cell = 160, rows = spec.mask.length, cols = spec.mask[0]!.length, free: { x: number; y: number }[] = [];
  spec.mask.forEach((r, j) => [...r].forEach((c, i) => {
    if (c !== '#') return;
    const x = (i - (cols - 1) / 2) * cell, y = (j - (rows - 1) / 2) * cell;
    const near = (o: { x: number; y: number }, r2: number): boolean => dist(o.x, o.y, x, y) < r2;
    if (line && x > line.x1 - 60 && x < line.x2 + 60 && Math.abs(y - line.y) < 90) return;
    if (near(spec.start, 110) || spec.tears.some((t) => near(t, 130)) || w.props.some((p) => near(p, p.def.pin ? 62 : 100)) || spec.furniture.some((f) => near(f, 100))) return;
    free.push({ x: x + rng.spread(34), y: y + rng.spread(34) });
  }));
  free.sort((a, b) => dist(a.x, a.y, spec.start.x, spec.start.y) - dist(b.x, b.y, spec.start.x, spec.start.y));
  const first = free.splice(0, 1)[0];
  if (first && d < 5) {
    if (spec.id === 'lawn' || rng.chance(0.55)) plant(w, first.x, first.y);
    else w.addProp(flowerpot, first.x, first.y);
  }
  rng.shuffle(free);
  for (const s of free.slice(0, d < 2 ? 2 : 1)) w.addProp(flowerpot, s.x, s.y);

  let shut = 0, next = rng.range(3, 6), gust = -1;
  w.hooks.push({
    // Down by the hem you are let off lightly: longer to get your breath back after a knock.
    stats: (s) => void (s.hurtIframes += Math.max(0, 1 - d * 0.42)),
    // Every so often the wind gets up. The washing knows first.
    tick: (_w, dt) => {
      if (gust < 0) {
        if ((next -= dt) > 0) return;
        gust = 0;
        next = rng.range(8, 13);
        w.hazard({ kind: 'garden-gust', x: w.player.x, y: w.player.y, x2: w.n['windX']!, y2: w.n['windY']!, dur: 2, dmg: 0, r: 0, data: rng.int(0, 99) });
      }
      gust += dt / 1.8;
      w.n['gust'] = Math.sin(Math.min(1, gust) * Math.PI);
      if (gust >= 1) gust = -1;
    },
    // What you mend, grows.
    mend: (_w, c) => {
      if (c.last) return;
      const { x, y } = c.tear, k = shut++;
      w.after(0.75, () => {
        if (w.cleared) return;
        const s = w.addProp(sunflower, x, y);
        s.n['grow'] = 0;
        s.n['look'] = 1.57;
        if (k % 2 === 0) plant(w, x + c.tear.dx * 74, y + c.tear.dy * 74 + 10, 0.02);
      });
    },
  });
};

// ------------------------------------------------------------------ gentle beds

const BEDS: Layout[] = [
  // The washing is out between you and them.
  { id: 'washday', size: 1, rows: ['.T#T#T.', '#X###X#', '#######', '.##P##.'] },
  // In the middle of everything, with something at every corner.
  { id: 'fourcorners', size: 1, rows: ['##T##', '#X#X#', 'T#P#T', '#X#X#', '##T##'] },
  // Mostly dandelions.
  { id: 'lawn', size: 2, rows: ['.#T##T#.', '#X####X#', 'T##P###T', '#X####X#', '.#T##T#.'] },
];

export const garden: BiomeDef = {
  id: 'garden', name: 'The Garden', band: 0,
  floor: GARDEN_FLOOR, mood: DEFAULT_MOOD,
  enemies: [...GARDEN, ...GARDEN_MORE], props: [...Object.values(PROPS), sunflower, wateringcan, flowerpot, linepost, molehill],
  roster: ROSTER,
  elites: ['snippet', 'pincushion', 'thimble', 'hatpin', 'moleskin'],
  furnish,
  layouts: BEDS,
  music: 'garden',
};
