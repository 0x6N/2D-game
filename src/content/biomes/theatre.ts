// The Theatre: Linnet, fifteen to nineteen. Backstage, footlights, wanting out. Everything in here is for show, and most of it can be made to fall on somebody.
import type { BiomeDef } from './types.ts';
import type { Prop, PropDef } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Cinch } from '../../sim/cinch.ts';
import type { Rng } from '../../core/rng.ts';
import type { Layout } from '../layouts.ts';
import { PROPS } from '../props.ts';
import { THEATRE, THEATRE_PROPS, guarded, rope, sandbag, stageOf } from '../enemies/theatre.ts';
import { THEATRE_FLOOR, THEATRE_MOOD } from '../../art/floors_theatre.ts';
import { clamp, damp, dist, len, lerp } from '../../core/math.ts';

// ------------------------------------------------------------------ the followspot

export const SPOT = 92;

/** Nothing but light: cannot be touched, only stood in. */
const spotlight: PropDef = { id: 'th-spotlight', r: 1, solid: false, fixed: true, weight: 0, mass: 1 };
/** Where its label hangs: with the pool of light, lit or not. */
const limelight: PropDef = { id: 'th-limelight', name: 'The Followspot', lead: true, about: 'End a pull in the light: half as much again, and flowers.', r: 1, solid: false, fixed: true, weight: 0, mass: 1 };

/**
 * Somebody up in the gods has the followspot, and goes where the show is. The more you are holding, and the longer you hold it, the nearer it comes.
 * End a pull in the light and it counts half as much again, and the house comes down.
 */
const followspot = (w: World, rng: Rng): void => {
  const st = stageOf(w), cells = w.arena.floorCells(), lit = new WeakSet<Cinch>();
  const somewhere = (fx: number, fy: number): { x: number; y: number } => {
    let best = { x: 0, y: 0 }, bs = -Infinity;
    for (let i = 0; i < 9; i++) {
      const c = rng.pick(cells), x = c.x + rng.spread(50), y = c.y + rng.spread(50);
      let v = rng.next() * 160 + Math.min(280, dist(x, y, fx, fy));
      for (const t of w.tears) if (t.open && !t.dead) v += Math.max(0, 200 - dist(x, y, t.x, t.y)) * 0.6;
      if (v > bs) {
        bs = v;
        best = { x, y };
      }
    }
    return best;
  };
  const s0 = somewhere(w.player.x, w.player.y), lamp = w.addProp(spotlight, s0.x, s0.y), sign = w.addProp(limelight, s0.x, s0.y);
  lamp.yank = sign.yank = -1;
  let goal = somewhere(s0.x, s0.y), next = 4, vx = 0, vy = 0, shut = 0;
  const h = w.hazard({
    kind: 'th-spot', x: s0.x, y: s0.y, r: 0, dur: Infinity, dmg: 0,
    tick: (me, ww, dt) => {
      const beads = ww.thread.beads.length, k = clamp((beads - 1) / 5, 0, 1), p = ww.player;
      shut = Math.max(0, shut - dt);
      if (shut > 0 && me.data < 0.03) {
        // Blackout. Comes up somewhere else.
        const q = somewhere(me.x, me.y);
        me.x = q.x;
        me.y = q.y;
        goal = somewhere(q.x, q.y);
        vx = vy = 0;
      }
      me.data = damp(me.data, shut > 0 ? 0 : 1, shut > 0 ? 9 : 5, dt);
      me.r = SPOT * me.data;
      next -= dt;
      if (next <= 0 || dist(me.x, me.y, goal.x, goal.y) < 24) {
        goal = somewhere(me.x, me.y);
        next = rng.range(3.5, 6);
      }
      const gx = k > 0 ? p.x : goal.x, gy = k > 0 ? p.y : goal.y, d = dist(me.x, me.y, gx, gy) || 1, v = lerp(72, 310, k) * Math.min(1, d / 40);
      vx = damp(vx, ((gx - me.x) / d) * v, 2.6, dt);
      vy = damp(vy, ((gy - me.y) / d) * v, 2.6, dt);
      const q = ww.arena.resolve(me.x + vx * dt, me.y + vy * dt, 40);
      me.x = sign.x = sign.px = q.x;
      me.y = sign.y = sign.py = q.y;
      // With the iris shut the lamp is pointing at the ceiling.
      lamp.x = lamp.px = me.data > 0.35 ? q.x : 1e5;
      lamp.y = lamp.py = q.y;
    },
  });
  st.spot = h;
  const inLight = (x: number, y: number): boolean => h.data > 0.5 && dist(x, y, h.x, h.y) < SPOT + 8;
  w.hooks.push({
    tally: (ww, t) => {
      const a = t.thread.anchor();
      if (a && inLight(a.x, a.y)) t.final *= 1.5;
    },
    // Only her own. What a shadow does in the light is its own affair.
    pull: (ww, c, th) => void (th === ww.thread && inLight(c.anchor.x, c.anchor.y) && lit.add(c)),
    knot: (ww, c) => {
      if (!lit.has(c)) return;
      ww.emit({ e: 'patch', id: 'followspot', x: c.ax, y: c.ay });
      ww.dropButtons(c.ax, c.ay, 1 + Math.floor(c.n / 3));
      ovation(ww, rng, c.ax, c.ay, Math.min(11, 2 + c.n), 0.55 + Math.min(0.5, c.n * 0.07));
      if (c.n >= 2) shut = 1.6;
    },
    // The last tear shuts, and whoever is up there finds her straight away and stays on her.
    clear: (ww) => {
      const p = ww.player;
      let x = h.data > 0.3 ? h.x : p.x, y = h.data > 0.3 ? h.y : p.y;
      ww.hazard({
        kind: 'th-spot', x, y, r: SPOT, dur: Infinity, dmg: 0, data: h.data,
        tick: (me, w2, dt) => {
          x = damp(x, p.x, 5, dt);
          y = damp(y, p.y, 5, dt);
          me.x = lamp.x = lamp.px = x;
          me.y = lamp.y = lamp.py = y;
          me.data = damp(me.data, 1, 5, dt);
          void w2;
        },
      });
      ovation(ww, rng, p.x, p.y, 14, 1);
    },
  });
};

/** Flowers, from the front row. */
const ovation = (w: World, rng: Rng, x: number, y: number, n: number, power: number): void => {
  w.emit({ e: 'sfx', id: 'applause', x, y, power });
  const front = w.arena.h / 2 + 30;
  for (let i = 0; i < n; i++) {
    const q = w.arena.resolve(x + rng.spread(108), y + rng.spread(76), 14);
    w.hazard({ kind: 'th-bouquet', x: q.x, y: q.y, x2: x + rng.spread(330), y2: Math.min(front, y + 330), r: 0, dur: 4.4 + rng.next() * 1.6, dmg: 0, data: i + rng.next() });
  }
};

// ------------------------------------------------------------------ scenery

/** Seconds a flat takes to come down, and its size. */
export const FALL = 0.52;
export const TALL = 114;
export const WIDE = 104;
/** Where the window is when it lands, and how big (half). There is always a window. */
export const PANE = { at: 67, w: 25, h: 24 };

/** A painted flat, braced from behind by one nail. Reel something into it, or run your thread through it and pull, and down it comes. */
/** The same flat, on its way down. */
const falling: PropDef = { id: 'th-flatfalling', r: 1, solid: false, fixed: true, weight: 0, mass: 1 };

export const flat: PropDef = {
  id: 'th-flat', name: 'Flat', about: 'Pull on it and it comes down. The safe place is the window.', kind: 'button', r: 25, solid: true, fixed: true, weight: 4, mass: 1e6,
  onStruck: (p, w, by, power) => topple(p, w, by.y - by.py, power),
};

const topple = (p: Prop, w: World, dy: number, power: number): void => {
  if (p.dead) return;
  p.dead = true;
  const { x, y } = p, face = p.n['paint'] ?? 0;
  let dir = Math.sign(dy);
  if (Math.abs(dy) < 1.2) {
    // Struck side on: goes over on whoever deserves it.
    const near = (d: number): number => w.enemies.filter((e) => !e.dead && Math.abs(e.x - x) < 70 && (e.y - y) * d > 0 && (e.y - y) * d < TALL).length;
    dir = near(1) >= near(-1) ? 1 : -1;
  }
  // Chalked as it will land, window and all: the only part of the floor nobody has chalked is where to stand.
  const lo = PANE.at - PANE.h, hi = PANE.at + PANE.h, side = (WIDE / 2 + PANE.w) / 2, strip = WIDE / 2 - PANE.w;
  w.chalkLine(0, x, y, x, y + dir * lo, WIDE, FALL);
  w.chalkLine(0, x, y + dir * hi, x, y + dir * TALL, WIDE, FALL);
  for (const k of [-1, 1]) w.chalkLine(0, x + k * side, y + dir * lo, x + k * side, y + dir * hi, strip, FALL);
  w.hazard({ kind: 'th-pane', x, y: y + dir * PANE.at, r: 0, dur: FALL + 0.1, dmg: 0 });
  w.emit({ e: 'sfx', id: 'tear_hit', x, y, power: 0.9 });
  let down = false, up = false;
  // Falling, it is above everybody; fallen, it is underneath them, and they have come through the canvas.
  const f = w.addProp(falling, x, dir > 0 ? y + TALL : y);
  f.yank = -1;
  f.n['paint'] = face;
  f.n['dir'] = dir;
  w.hazard({
    kind: 'th-flatfall', x, y, x2: x, y2: y + dir * TALL, r: 0, dur: FALL + 5.6, dmg: 0, data: face,
    tick: (h, ww) => {
      if (!down && h.t >= FALL) {
        down = true;
        f.dead = true;
        const cy = y + dir * TALL * 0.5, q = ww.player, wy = y + dir * PANE.at;
        ww.emit({ e: 'strike', x, y: cy, kind: 'slam', r: 74 });
        const under = (ex: number, ey: number, r: number): boolean => Math.abs(ex - x) < WIDE / 2 + r && (ey - y) * dir > -r && (ey - y) * dir < TALL + r;
        for (const e of ww.enemies) if (!e.dead && !e.hidden && !e.yank && under(e.x, e.y, e.r * 0.4)) {
          e.stun = Math.max(e.stun, 1.5);
          ww.damage(e, Math.max(power * 0.8, 14 * ww.hpScale), 'impact', 0, dir, true);
        }
        if (under(q.x, q.y, 0)) {
          if (Math.abs(q.x - x) < PANE.w && Math.abs(q.y - wy) < PANE.h) {
            // It has been done before, but it is always nice to see it.
            q.iframes = Math.max(q.iframes, 0.3);
            ovation(ww, ww.rng, q.x, q.y, 5, 1);
            ww.emit({ e: 'patch', id: 'window', x: q.x, y: q.y });
            ww.dropButtons(q.x, q.y, 6);
          } else ww.hurt(1, x, cy);
        }
      }
      // Time creeps while the world is hushed, so this can be nearly over for several ticks: one piece of scenery goes back up, once.
      if (!up && h.t + ww.dt >= h.dur && !ww.cleared) {
        up = true;
        const r = ww.addProp(flat, x, y);
        r.n['paint'] = face;
        r.wobble = 0.6;
      }
    },
  });
};

/** What goes under the stage has to come up somewhere: a good part of the pull arrives at the nearest tear, from below. */
const beneath = (w: World, x: number, y: number, power: number): void => {
  let best: World['tears'][number] | null = null, bd = Infinity;
  for (const t of w.tears) if (t.open && !t.dead && !t.mending && !guarded(t) && dist(t.x, t.y, x, y) < bd) {
    bd = dist(t.x, t.y, x, y);
    best = t;
  }
  if (!best) return;
  w.emit({ e: 'spill', x, y, x2: best.x, y2: best.y });
  w.strain(best, Math.round(power));
};

/** Finish on it and the floor gives way: whatever you caught is not in this scene any more. Takes a while to bolt again. */
export const trapdoor: PropDef = {
  id: 'th-trap', name: 'Trapdoor', about: 'End a pull on it: they go under the stage, and tug at a tear.', kind: 'button', r: 23, solid: false, fixed: true, weight: 2, mass: 1e6,
  onStruck: (p, w, by, power) => {
    if (!p.yank || by.etype !== 'enemy' || (p.n['bolt'] ?? 0) > w.t) return;
    const e = w.enemies.find((q) => q.id === by.id);
    if (!e || e.dead || e.tough) return;
    p.n['open'] = w.t;
    if (!p.n['fed']) {
      p.n['fed'] = 1;
      w.after(0.5, () => {
        p.n['fed'] = 0;
        p.n['bolt'] = w.t + 7;
        w.emit({ e: 'slam', x: p.x, y: p.y, power: 300 });
        if (!w.cleared) beneath(w, p.x, p.y, power * 0.7);
      });
    }
    w.kill(e, 'mend', 0, 0, true);
  },
};

/** Papier mache, four foot across, and hollow. Sweeps the stage on its way past. */
export const moon: PropDef = {
  id: 'th-moon', name: 'Paper Moon', about: 'Hollow, and four foot wide. Clears the stage where it lands.', kind: 'button', r: 28, solid: false, fixed: false, weight: 8, mass: 1.4,
  onLand: (p, w, _into, power) => {
    w.emit({ e: 'slam', x: p.x, y: p.y, power: 460 });
    w.areaDamage(p.x, p.y, 104, power * 0.35, 'impact', 0, 340);
  },
};

/** Footlight. Unscrews if you put a needle through it; goes off where it lands. */
export const bulb: PropDef = {
  id: 'th-bulb', name: 'Footlight', about: 'Unscrews. Goes off where it lands, and everybody sees spots.', kind: 'steel', r: 10, solid: false, fixed: false, weight: 3, mass: 0.4,
  onLand: (p, w) => {
    p.dead = true;
    w.emit({ e: 'blast', x: p.x, y: p.y, r: 62, kind: 'bulb' });
    for (const e of w.enemies) if (!e.dead && !e.boss && dist(e.x, e.y, p.x, p.y) < 124) e.stun = Math.max(e.stun, 1.3);
  },
};

/** What the rope on a rigged bag is tied to. */
export const cleat: PropDef = { id: 'th-cleat', name: 'Cleat', about: 'Holds a bag up. Lunge across the rope and it lands on the X.', kind: 'button', r: 13, solid: true, fixed: true, weight: 2, mass: 1e6 };

const footlights = (w: World, rng: Rng): void => {
  const a = w.arena, spots: { x: number; y: number }[] = [];
  for (const c of a.floorCells()) if (!a.isFloor(c.cx, c.cy + 1)) for (const k of [-1, 1]) spots.push({ x: c.x + k * 42, y: c.y + a.cell / 2 - 25 });
  rng.shuffle(spots);
  const used: { x: number; y: number }[] = [];
  for (const s of spots) {
    if (used.length >= 6) break;
    if (used.some((q) => dist(q.x, q.y, s.x, s.y) < 130) || dist(s.x, s.y, w.player.x, w.player.y) < 60) continue;
    used.push(s);
    let b: Prop | null = w.addProp(bulb, s.x, s.y), t = 0;
    w.hazard({
      kind: 'th-socket', x: s.x, y: s.y, r: 0, dur: Infinity, dmg: 0,
      tick: (_h, ww, dt) => {
        if (b && (b.dead || dist(b.x, b.y, s.x, s.y) > 40)) {
          b = null;
          t = 13;
        }
        if (!b && (t -= dt) <= 0) b = ww.addProp(bulb, s.x, s.y);
      },
    });
  }
};

/** A bag on a line, tied off at one side of the stage and hanging over a cross of tape at the other. */
const rig = (w: World, x: number, y: number, clear: (x: number, y: number) => number, rng: Rng): boolean => {
  let best: { x: number; y: number } | null = null, bs = 60;
  for (let i = 0; i < 18; i++) {
    const a = rng.angle(), L = rng.range(150, 195), mx = x + Math.cos(a) * L, my = y + Math.sin(a) * L * 0.85;
    if (!w.arena.inside(mx, my, 60) || !w.arena.inside((x + mx) / 2, (y + my) / 2, 10)) continue;
    const v = Math.min(150, clear(mx, my)) + rng.next() * 40;
    if (v > bs) {
      bs = v;
      best = { x: mx, y: my };
    }
  }
  if (!best) return false;
  const c = w.addProp(cleat, x, y), b = w.addProp(sandbag, best.x, best.y);
  b.n['h'] = 1;
  w.hazard({ kind: 'th-mark', x: best.x, y: best.y, r: 58, dur: Infinity, dmg: 0, data: rng.next() });
  rope(w, b, 0, () => ({ x: c.x, y: c.y, up: 10 }), () => undefined);
  return true;
};

const furnish: BiomeDef['furnish'] = (w, spec, rng) => {
  const clear = (x: number, y: number): number => {
    let d = 400;
    for (const t of spec.tears) d = Math.min(d, dist(x, y, t.x, t.y) - 50);
    for (const p of w.props) d = Math.min(d, dist(x, y, p.x, p.y));
    return Math.min(d, dist(x, y, spec.start.x, spec.start.y));
  };
  const deal = rng.shuffle(['flat', 'rig', 'trap', 'flat', 'moon', 'rig', 'trap']), spots = rng.shuffle([...spec.furniture]);
  // Always something to drop on somebody.
  deal.unshift(...rng.shuffle(['flat', 'rig']).slice(0, 1));
  let moons = 0;
  for (const s of spots) {
    const kind = deal.shift() ?? 'flat';
    if (kind === 'rig' && rig(w, s.x, s.y, clear, rng)) continue;
    if (kind === 'trap') w.addProp(trapdoor, s.x, s.y);
    else if (kind === 'moon' && !moons++) w.addProp(moon, s.x, s.y);
    else w.addProp(flat, s.x, s.y + 20).n['paint'] = rng.int(0, 2);
  }
  footlights(w, rng);
  followspot(w, rng);
  // What is only painted on the floor stays there when everybody has gone home.
  const fixtures = w.hazards.filter((h) => h.kind === 'th-socket' || h.kind === 'th-mark');
  // A flat with thread through it comes down toward wherever the thread ends.
  w.hooks.push({
    clear: (ww) => {
      for (const h of fixtures) ww.hazard({ kind: h.kind, x: h.x, y: h.y, r: h.r, dur: Infinity, dmg: 0, data: h.data });
      for (const h of ww.hazards.slice()) if (h.kind === 'th-flatfall') ww.hazard({ kind: h.kind, x: h.x, y: h.y, x2: h.x2, y2: h.y2, r: 0, dur: Infinity, dmg: 0, data: h.data, t: Math.max(h.t, FALL + 0.2) });
      for (const p of ww.props) if (p.def === falling) p.dead = true;
    },
    pull: (ww, c, th) => {
      for (const b of th.beads) if (b.ent.etype === 'prop' && b.ent !== c.anchor.ent) {
        const p = b.ent as Prop;
        if (p.def === flat) ww.after(0.12, () => topple(p, ww, c.ay - p.y || 1, c.total));
      }
    },
  });
  void len;
};

const LAYOUTS: Layout[] = [
  // The stage, wider than it is deep, and the apron.
  { id: 'stage', size: 3, rows: ['.T#####T.', '##X###X##', 'T###R###T', '#X#####X#', '.##.P.##.'] },
  // Two wings, and the bit in the middle you are not supposed to run across.
  { id: 'wings', size: 3, rows: ['T##...##T', '#X#####X#', '##T#X#T##', '#R#####R#', '##T.P.T##'] },
  // The orchestra has gone home and left a hole.
  { id: 'pit', size: 3, rows: ['##T###T##', '#X##X##X#', 'T##...##T', '###...###', '#T##P##T#'] },
  // The dressing-room corridor.
  { id: 'corridor', size: 2, rows: ['T#X#..', '####T.', '.#X###', '.T##X#', '..P##T'] },
];

export const theatre: BiomeDef = {
  id: 'theatre', name: 'The Theatre', band: 2,
  floor: THEATRE_FLOOR, mood: THEATRE_MOOD,
  enemies: THEATRE, props: [...Object.values(PROPS), ...THEATRE_PROPS, spotlight, limelight, flat, falling, trapdoor, moon, bulb, cleat],
  roster: [
    { id: 'sequin', weight: 3.4, from: 0, max: 6 },
    { id: 'wig', weight: 2.2, from: 0, max: 3 },
    { id: 'dove', weight: 2, from: 0, max: 3 },
    { id: 'dancer', weight: 1.4, from: 0, max: 1 },
    { id: 'horse', weight: 1.1, from: 0, max: 1 },
    { id: 'understudy', weight: 1.3, from: 9.5, max: 1 },
    { id: 'prompter', weight: 0.9, from: 10, max: 1 },
    { id: 'stagehand', weight: 1, from: 10, max: 1 },
    { id: 'critic', weight: 1, from: 11, max: 1 },
  ],
  elites: ['understudy', 'stagehand', 'critic'],
  furnish, layouts: LAYOUTS,
  blooms: ['bloom/rosette', 'bloom/star', 'bloom/carnation', 'bloom/spray', 'bloom/spray'],
  music: 'theatre',
};
