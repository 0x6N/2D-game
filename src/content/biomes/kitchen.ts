// The Kitchen: the night of the quarrel, and twenty years of quiet since. The pipes are frozen. Frost comes in from the
// edges and turns the cloth to satin; the stove pushes it back, and so does mending. Where it has gone for good there are
// snowdrops. The stove is the other thing worth finishing a thread on: what it burns, every open tear in the room can feel.
import type { BiomeDef } from './types.ts';
import type { World } from '../../sim/world.ts';
import type { Enemy, Prop, PropDef, Tear } from '../../sim/ents.ts';
import type { Hazard } from '../../sim/types.ts';
import type { Hooks } from '../../sim/hooks.ts';
import type { Stats } from '../../sim/stats.ts';
import type { Rng } from '../../core/rng.ts';
import type { RoomSpec } from '../../run/rooms.ts';
import type { Layout } from '../layouts.ts';
import { clamp, damp, dist, segDist2 } from '../../core/math.ts';
import { PROPS } from '../props.ts';
import { KITCHEN, hearOut, hushed, interrupt, startled } from '../enemies/kitchen.ts';
import { KITCHEN_FLOOR, KITCHEN_MOOD } from '../../art/floors_kitchen.ts';

// ------------------------------------------------------------------ frost

/** Half the width of a frond, and as far in as one will ever come. */
export const FROND = 50;
const DEEP = 176, CREEP = 5.4, MELT = 150;

interface Frond {
  h: Hazard;
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** This one's own ambition, 0..1. */
  k: number;
  len: number;
  want: number;
  /** What comes up in its place, once it has gone for good. */
  flower: Hazard | null;
}
interface Cold {
  fronds: Frond[];
  /** Places that stay warm for good: anywhere that has been mended. */
  mended: { x: number; y: number; r: number }[];
  t: number;
  tick: number;
  /** You can see it. */
  breath: Prop | null;
  /** What she is really doing, while her feet think otherwise. */
  on: boolean;
  sx: number;
  sy: number;
}
const colds = new WeakMap<World, Cold>();

const frond = (w: World, x: number, y: number, dx: number, dy: number, k: number, kind = 0): Frond => {
  const h = w.hazard({ kind: 'frost', x, y, r: FROND, dur: 1e9, dmg: 0, data: 0, owner: kind });
  return { h, x, y, dx, dy, k, len: 0, want: 0, flower: null };
};

/** Everything in the room that gives off heat. */
const warmth = (w: World, c: Cold): { x: number; y: number; r: number }[] => {
  const out = c.mended.slice();
  for (const p of w.props) if (p.def.id === 'stove' && !p.dead) out.push({ x: p.x, y: p.y, r: stoveReach(p) });
  for (const h of w.hazards) if (h.kind === 'warmth' && !h.dead) out.push({ x: h.x, y: h.y, r: h.r * clamp((h.dur - h.t) / 2, 0, 1) });
  return out;
};

const holed = (t: Tear, x: number, y: number): boolean => {
  const h = t.len / 2;
  return segDist2(x, y, t.x - t.dx * h, t.y - t.dy * h, t.x + t.dx * h, t.y + t.dy * h) < 54 * 54;
};
const creep = (w: World, c: Cold, dt: number): void => {
  c.t += dt;
  // Rethinks a few times a second; grows all the time.
  if (++c.tick % 15 === 0) {
    const hot = warmth(w, c), age = w.cleared ? 0 : 34 + c.t * CREEP, p = w.player;
    if (c.breath) c.breath.n['cold'] = damp(c.breath.n['cold'] ?? 0, hot.some((q) => dist(q.x, q.y, p.x, p.y) < q.r) ? 0 : 1, 3, dt * 15);
    for (const f of c.fronds) {
      let want = Math.min(DEEP, age) * f.k * (f.h.owner === 1 ? 1.7 : 1);
      for (let d = 0; d <= want; d += 12) {
        const x = f.x + f.dx * d, y = f.y + f.dy * d;
        // It keeps off whatever is warm, and it cannot get a hold on cloth that is not there.
        if (hot.some((q) => dist(q.x, q.y, x, y) < q.r) || w.tears.some((t) => t.open && !t.dead && holed(t, x, y))) {
          want = Math.max(0, d - 12);
          break;
        }
      }
      f.want = want;
    }
  }
  for (const f of c.fronds) {
    f.len += clamp(f.want - f.len, -MELT * dt, (f.h.owner === 1 ? 60 : 26) * dt);
    if (f.h.dead && f.len > 1) {
      // Rooms sweep their floors when they are done. Frost takes a moment longer to go than that.
      f.h = w.hazard({ kind: 'frost', x: f.x, y: f.y, r: FROND, dur: 1e9, dmg: 0, owner: f.h.owner });
    }
    f.h.x2 = f.x + f.dx * f.len;
    f.h.y2 = f.y + f.dy * f.len;
    f.h.data = f.len;
    if (f.flower) {
      // The last tear sweeps these up as well. They are only just out: put them back as they were.
      if (f.flower.dead) f.flower = w.hazard({ ...f.flower, dead: false });
    } else if (f.h.owner === 0 && f.len < 3 && (w.cleared || c.mended.some((q) => dist(q.x, q.y, f.x, f.y) < q.r))) {
      f.flower = w.hazard({ kind: 'thaw', x: f.x + f.dx * 26, y: f.y + f.dy * 26, r: 0, dur: 1e9, dmg: 0, data: f.k });
    }
  }
};

/** Is the cloth frozen here? Frozen cloth is satin: nothing to hold on to, and you go further. */
export const slippery = (w: World, x: number, y: number): boolean => {
  for (const h of w.hazards) {
    if (h.dead) continue;
    if (h.kind === 'frost' && h.data > 14 && segDist2(x, y, h.x, h.y, h.x2, h.y2) < FROND * FROND) return true;
    if (h.kind === 'rime' && dist(x, y, h.x, h.y) < h.r * clamp(Math.min(h.t * 5, (h.dur - h.t) * 1.5), 0, 1)) return true;
  }
  return false;
};

const slide = (w: World, c: Cold, dt: number, ice: boolean): void => {
  const p = w.player;
  if (p.state !== 'free' || !ice) {
    c.on = false;
    return;
  }
  // How she actually moved this tick, walls and tears and all.
  const ax = (p.x - p.px) / dt, ay = (p.y - p.py) / dt;
  if (!c.on || p.hurtT < dt * 1.5) {
    c.on = true;
    c.sx = p.vx + p.kx;
    c.sy = p.vy + p.ky;
  } else {
    if (Math.abs(ax) < Math.abs(c.sx) * 0.5) c.sx = ax;
    if (Math.abs(ay) < Math.abs(c.sy) * 0.5) c.sy = ay;
  }
  const grip = p.moving ? 3.2 : 1.9;
  c.sx = damp(c.sx, p.moving ? p.vx * 1.1 : 0, grip, dt);
  c.sy = damp(c.sy, p.moving ? p.vy * 1.1 : 0, grip, dt);
  p.kx = c.sx - p.vx;
  p.ky = c.sy - p.vy;
};

/** How much further a needle runs on satin. */
const GLIDE = 1.32;
const winter = (w: World, c: Cold): Hooks => {
  let sheet: Stats | null = null, gliding = false;
  // Written on the sheet itself, so that the aiming line tells the truth about it.
  const glide = (ice: boolean): void => {
    if (w.stats !== sheet) {
      sheet = w.stats;
      gliding = false;
    }
    if (ice === gliding) return;
    const k = ice ? GLIDE : 1 / GLIDE;
    w.stats.lungeDist *= k;
    w.stats.lungeTime *= k;
    gliding = ice;
  };
  return {
    tick: (_w, dt) => {
      const p = w.player, ice = slippery(w, p.x, p.y + 6);
      creep(w, c, dt);
      slide(w, c, dt, ice);
      if (p.state === 'free') glide(ice);
      hearOut(w);
      startled(w);
      // Nothing gets any easier while you are down there keeping quiet.
      if (hushed(w, p.x, p.y)) for (const t of w.tears) if (t.open && !t.dead) t.openT = Math.max(0, t.openT - dt);
    },
    // Down in the Silence nothing reaches you, whoever it comes from.
    hurt: (_w, h) => {
      if (hushed(w, w.player.x, w.player.y)) h.cancel = true;
    },
    mend: (_w, m) => {
      c.mended.push({ x: m.tear.x, y: m.tear.y, r: 260 + m.tear.eyelets.length * 22 });
      hang(w, AIR.ember, m.tear.x, m.tear.y);
    },
    strung: (_w, b) => {
      const e = foe(b.ent);
      if (e) interrupt(w, e);
    },
    // On its way somewhere else now.
    pull: (_w, k) => {
      for (const f of k.flights) w.dropChalk(f.ent.id);
    },
  };
};

// ------------------------------------------------------------------ furniture

const foe = (e: { etype: string }): Enemy | null => (e.etype === 'enemy' ? (e as unknown as Enemy) : null);

/** How far the stove keeps the frost off. It wants feeding. */
export const stoveReach = (p: Prop): number => 165 + 95 * (p.n['fire'] ?? 0.5);
/** What each open tear feels of a pull that ends in the stove. Never as good as sewing; but it is all of them at once, and you need not lace a thing. */
const WARMTH = 0.36;
/** Cloth is easier to work when it is warm. */
const thaw = (p: Prop, w: World, total: number): void => {
  for (const t of w.tears) {
    if (!t.open || t.dead || t.mending) continue;
    w.emit({ e: 'spill', x: p.x, y: p.y, x2: t.x, y2: t.y });
    w.after(0.34, () => {
      const n = Math.round(Math.min(t.strain - 1, total * WARMTH));
      if (t.dead || t.mending || w.cleared || n < 1) return;
      t.strain -= n;
      t.flash = 1;
      w.emit({ e: 'tearHit', ent: t, amount: n, left: t.strain });
    });
  }
};
export const stove: PropDef = {
  id: 'stove', name: 'The Stove', about: 'Pull things into it. Every open tear feels the warmth.', kind: 'steel', r: 38, solid: true, fixed: true, weight: 4, mass: 1e6,
  onTick: (p, w, dt) => {
    p.n['fire'] = Math.max(0.3, (p.n['fire'] ?? 0.75) - dt / 60);
    p.n['roar'] = Math.max(0, (p.n['roar'] ?? 0) - dt * 1.4);
    // A lamp in daylight: the more of the room has its colour back, the less there is for a fire to do.
    p.n['day'] = damp(p.n['day'] ?? 0, w.cleared ? 1 : w.tearsShut / Math.max(1, w.tearTotal), 1.1, dt);
  },
  onStruck: (p, w, by, power) => {
    const e = foe(by);
    if (!e) return;
    // Burns whatever you put in it. Except supper.
    p.n['fire'] = Math.min(1, (p.n['fire'] ?? 0.5) + 0.2);
    p.n['roar'] = 1;
    const c = w.cinches.find((q) => q.id === e.yank);
    if (c && c.anchor.ent === p && p.n['fed'] !== c.id) {
      p.n['fed'] = c.id;
      thaw(p, w, c.total);
    }
    if (e.def.id === 'supper') e.n['warm'] = 1;
    else {
      if (e.def.id === 'kettle') e.n['h'] = 1;
      e.burn = Math.max(e.burn, 4);
      w.damage(e, power * 0.4, 'burn');
    }
    w.emit({ e: 'sfx', id: 'burn', x: p.x, y: p.y });
  },
};

/** A kitchen chair. Heavy, and it slides, and it does not care who it hits. */
export const chair: PropDef = {
  id: 'chair', name: 'A Kitchen Chair', about: 'Heavy, and it slides. Does not mind who it lands on.', kind: 'button', r: 18, solid: false, fixed: false, weight: 8, mass: 2.2, hp: 3,
  onLand: (p, w, _into, power) => {
    w.areaDamage(p.x, p.y, 84, power * 0.5, 'impact', 0, 340);
    w.emit({ e: 'slam', x: p.x, y: p.y, power: 420 });
    if (--p.hp > 0) return;
    // Firewood.
    p.dead = true;
    w.emit({ e: 'sfx', id: 'bone', x: p.x, y: p.y, power: 1.2 });
    w.hazard({ kind: 'shards', x: p.x, y: p.y, r: 30, dur: 9, dmg: 0, data: 1 });
  },
};

/** Best china. It has been waiting twenty years for somebody to throw it. */
const smash = (p: Prop, w: World, power: number): void => {
  if (p.dead) return;
  p.dead = true;
  w.emit({ e: 'shatter', x: p.x, y: p.y, r: 96 });
  w.emit({ e: 'sfx', id: 'crockery', x: p.x, y: p.y });
  w.areaDamage(p.x, p.y, 96, power * 0.6, 'blast', 0, 200);
  w.hazard({ kind: 'shards', x: p.x, y: p.y, r: 30, dur: 9, dmg: 0 });
};
export const plate: PropDef = {
  id: 'plate', name: 'The Good Plates', about: 'For best. Pull one into something. Nobody will say a word.', kind: 'button', r: 15, solid: false, fixed: false, weight: 5, mass: 0.8,
  onLand: (p, w, _into, power) => smash(p, w, power),
  onStruck: (p, w, by, power) => {
    if (by !== p) smash(p, w, power * 0.6);
  },
};

/** Frozen solid. Knock it and it lets go of whatever it has been holding back. */
export const pipe: PropDef = {
  id: 'pipe', name: 'A Frozen Pipe', about: 'Put a needle in it and three drips come out.', kind: 'steel', r: 19, solid: true, fixed: true, weight: 4, mass: 1e6,
  onTick: (p, w, dt) => {
    p.n['dry'] = Math.max(0, (p.n['dry'] ?? 0) - dt);
    p.n['drip'] = (p.n['drip'] ?? w.rng.range(0, 3)) + (p.n['dry'] > 0 ? 0 : dt);
    if (p.n['drip'] > 3.4) {
      p.n['drip'] = 0;
      w.hazard({ kind: 'rime', x: p.x + w.rng.spread(12), y: p.y + 26, r: 52, dur: 5, dmg: 0 });
    }
  },
  onPierce: (p, w) => burst(p, w),
  onStruck: (p, w) => burst(p, w),
};
const burst = (p: Prop, w: World): void => {
  if ((p.n['dry'] ?? 0) > 0 || w.cleared) return;
  p.n['dry'] = 13;
  w.emit({ e: 'shatter', x: p.x, y: p.y, r: 60 });
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + i * 1.05, e = w.spawn('drip', p.x + Math.cos(a) * 24, p.y + Math.sin(a) * 24, { emerge: 0.3 });
    e.poor = true;
    e.kx = Math.cos(a) * 260;
    e.ky = Math.sin(a) * 260;
  }
};

/** Somebody left it open. Reel something into it and it will slam. */
export const door: PropDef = {
  id: 'door', name: 'The Back Door', about: 'Lets the cold in. Pull something into it and it will slam.', kind: 'button', r: 26, solid: true, fixed: true, weight: 4, mass: 1e6,
  onTick: (p, _w, dt) => void (p.n['shut'] = p.n['slam'] ? Math.min(1, (p.n['shut'] ?? 0) + dt * 9) : 0),
  onStruck: (p, w) => {
    if (p.n['slam']) return;
    p.n['slam'] = 1;
    w.emit({ e: 'slam', x: p.x, y: p.y, power: 900 });
    w.emit({ e: 'shake', power: 0.5 });
    w.areaDamage(p.x, p.y, 190, 14 * w.hpScale, 'blast', 0, 620);
    const c = colds.get(w);
    if (c) for (const f of c.fronds) if (f.h.owner === 1) f.k = 0;
  },
};

/** It is in the hall, on its own little table. It does not ring. */
export const telephone: PropDef = { id: 'telephone', kind: 'steel', r: 20, solid: true, fixed: true, weight: 4, mass: 1e6 };

/** Things that are only light and air: never touched, never strung. */
const air = (id: string): PropDef => ({ id, r: 0, solid: false, fixed: true, weight: 0, mass: 1e6 });
const AIR = { moon: air('kitchen-moon'), breath: air('kitchen-breath'), ember: air('kitchen-ember'), hearth: air('kitchen-hearth') };
const hang = (w: World, d: PropDef, x: number, y: number): Prop => {
  const p = w.addProp(d, x, y);
  p.yank = -1;
  return p;
};

export const KITCHEN_PROPS: PropDef[] = [stove, chair, plate, pipe, door, telephone, ...Object.values(AIR)];

// ------------------------------------------------------------------ who is in tonight

/** There is always somebody talking, or something dripping. */
const PLAIN = ['word-well', 'word-no', 'word-so', 'word-fine', 'drip'];
/** Who does the talking depends on what it is about. In the same order as above. */
const VOICES: Record<string, readonly number[]> = { kettle: [3, 3, 3, 3, 1.6], shoulder: [1.2, 4, 1.2, 4, 1.6], wishbone: [4, 1.2, 4, 2, 3], silence: [0.4, 0.4, 0.4, 3, 6] };
/**
 * One thing going on at a time. The first of each pair is what the square is about, and there are two of it at once: two coats
 * creeping up from different sides, two kettles at different heats. The second is what makes the first one awkward.
 */
const SCENES: readonly (readonly [string, string])[] = [
  ['kettle', 'supper'], ['kettle', 'shoulder'], ['shoulder', 'kettle'], ['shoulder', 'wishbone'], ['wishbone', 'supper'], ['wishbone', 'kettle'],
  ['shoulder', 'silence'], ['kettle', 'silence'], ['wishbone', 'silence'],
];
/** Some rooms know what they are for. */
const HERE: Record<string, readonly [string, string]> = {
  supper: ['kettle', 'supper'], hearth: ['wishbone', 'supper'], backdoor: ['shoulder', 'kettle'], passage: ['shoulder', 'silence'],
};
const seated = new WeakSet<RoomSpec>();
const cast = (spec: RoomSpec, rng: Rng): void => {
  // Once a square. It may be laid out more than once.
  if (seated.has(spec)) return;
  seated.add(spec);
  // A long room is a long walk between one thing and the next. It asks for less at the end of it.
  if (Math.max(spec.mask.length, ...spec.mask.map((r) => r.length)) > 9) for (const t of spec.tears) t.strain = Math.round((t.strain ?? 0) * 0.78);
  const star = spec.tears.flatMap((t) => t.burst).find((id) => id.startsWith('*'))?.slice(1);
  // Nobody meets the quiet on their first evening in here. There is enough going on.
  const late = spec.hpScale > 3.95, ok = (s: readonly [string, string]): boolean => (!star || s[0] === star) && (late || s[1] !== 'silence');
  const here = HERE[spec.id], [lead, second] = here && ok(here) && rng.chance(0.8) ? here : rng.pick(SCENES.filter(ok));
  const quiet = second === 'silence', other = quiet ? 'supper' : second, voice = VOICES[quiet ? second : lead]!;
  const plain = (): string => rng.weighted(PLAIN, (id) => voice[PLAIN.indexOf(id)]!);
  spec.tears.forEach((t, k) => {
    // Everybody comes through to the kitchen in the end.
    t.gust = (t.gust ?? 4) + 1;
    t.cap = (t.cap ?? 8) + 2;
    for (const list of [t.burst, t.brood ?? []]) {
      const had: Record<string, number> = {};
      for (let i = 0, m = list.length; i < m; i++) {
        const id = list[i]!;
        if (id.startsWith('*')) continue;
        if (PLAIN.includes(id)) {
          list[i] = plain();
          continue;
        }
        const as = (had[lead] ?? 0) <= (had[other] ?? 0) ? lead : (had[other] ?? 0) < 1 ? other : lead;
        if ((had[as] = (had[as] ?? 0) + 1) <= (as === lead ? 2 : 1)) {
          list[i] = as;
          continue;
        }
        // Three is a crowd. A couple of words instead.
        list[i] = plain();
        if (list === t.burst && list.length < 9) list.push(plain());
      }
    }
    // Quiet never comes in first.
    if (quiet && k % 2 === 1) t.burst[Math.max(0, t.burst.findIndex((id) => PLAIN.includes(id)))] = 'silence';
  });
};

// ------------------------------------------------------------------ laying the room

const furnish = (w: World, spec: RoomSpec, rng: Rng): void => {
  cast(spec, rng);
  const a = w.arena, spots = spec.furniture.map((q) => ({ ...q }));
  // One stove, always, as near the middle of things as there is room for it.
  const free = spots.length ? spots : a.floorCells().filter((f) => dist(f.x, f.y, spec.start.x, spec.start.y) > 200 && spec.tears.every((t) => dist(t.x, t.y, f.x, f.y) > 120) && spec.props.every((p) => dist(p.x, p.y, f.x, f.y) > 100));
  free.sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
  const hearth = free[0] ?? { x: 0, y: 0 };
  w.addProp(stove, hearth.x, hearth.y).n['fire'] = 0.75;
  hang(w, AIR.hearth, hearth.x, hearth.y + 74);
  const rest = spots.filter((q) => q !== hearth);
  // The door belongs in a wall.
  const wall = rest.findIndex((q) => !a.inside(q.x, q.y - a.cell));
  const c: Cold = { fronds: [], mended: [], t: 0, tick: 0, breath: null, on: false, sx: 0, sy: 0 };
  if (wall >= 0 && rng.chance(0.7)) {
    const q = rest.splice(wall, 1)[0]!, d = w.addProp(door, q.x, q.y - 44);
    for (const s of [-1, 0, 1]) c.fronds.push(frond(w, d.x + s * 20, d.y + 6, s * 0.5, Math.sqrt(1 - s * s * 0.25), 1, 1));
  }
  rng.shuffle(rest);
  rest.forEach((q, i) => {
    const kind = i === 0 ? pipe : i % 3 === 1 ? chair : plate;
    if (spec.id === 'passage') return void w.addProp(telephone, q.x, q.y);
    if (kind === plate) for (let k = 0; k < 2; k++) w.addProp(plate, q.x + (k ? 26 : -20) + rng.spread(8), q.y + (k ? 12 : -10));
    else w.addProp(kind, q.x + rng.spread(12), q.y + rng.spread(12));
  });
  // Frost, rooted in the binding.
  const s = a.cell;
  for (const f of a.floorCells()) for (const [ix, iy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    if (a.isFloor(f.cx + ix, f.cy + iy)) continue;
    // Some walls are colder than others, and nothing about it is regular.
    const cold = rng.range(0.66, 1);
    for (const u of [-0.27, 0.25]) {
      const lean = rng.spread(0.42), c1 = Math.cos(lean), s1 = Math.sin(lean), nx = -ix, ny = -iy;
      const o = u * s + rng.spread(24);
      c.fronds.push(frond(w, f.x + ix * s * 0.5 + (iy ? o : 0), f.y + iy * s * 0.5 + (ix ? o : 0), nx * c1 - ny * s1, nx * s1 + ny * c1, cold * rng.range(0.62, 1.06)));
    }
  }
  colds.set(w, c);
  w.hooks.push(winter(w, c));
  // Moonlight through the one window, lying across the floor.
  const m = hang(w, AIR.moon, 0, -5000);
  Object.assign(m.n, { wx: (rng.chance(0.5) ? -1 : 1) * a.w * 0.2, wy: -a.h * 0.06 + rng.spread(30), wa: -0.42 + rng.spread(0.12) });
  c.breath = hang(w, AIR.breath, 0, 5000);
};

const LAYOUTS: Layout[] = [
  // The long table.
  { id: 'supper', size: 3, rows: ['T##T#T##T', '#X#X#X#X#', '###B#P###', 'T##T#T##T'] },
  // Down the passage to the hall.
  { id: 'passage', size: 3, rows: ['T#T#..T#T', '##X####X#', '#P##..###', 'T#T...T#T'] },
  // By the stove.
  { id: 'hearth', size: 2, rows: ['.T###T.', '##X#X##', 'T##X##T', '#######', '.T#P#T.'] },
  // The back door.
  { id: 'backdoor', size: 2, rows: ['.#X#X#.', 'T##R##T', '##X#X##', 'T##P##T'] },
];

export const kitchen: BiomeDef = {
  id: 'kitchen', name: 'The Kitchen', band: 3,
  floor: KITCHEN_FLOOR, mood: KITCHEN_MOOD,
  enemies: KITCHEN, props: [...KITCHEN_PROPS, ...Object.values(PROPS)],
  roster: [
    { id: 'word-well', weight: 1.5, from: 0, max: 2 },
    { id: 'word-no', weight: 1.7, from: 0, max: 2 },
    { id: 'word-so', weight: 1.5, from: 0, max: 2 },
    { id: 'word-fine', weight: 1.5, from: 0, max: 2 },
    { id: 'drip', weight: 1.4, from: 0, max: 3 },
    { id: 'kettle', weight: 2.2, from: 0, max: 1 },
    { id: 'shoulder', weight: 2, from: 0, max: 1 },
    { id: 'wishbone', weight: 1.8, from: 0, max: 1 },
    { id: 'supper', weight: 0.8, from: 0, max: 1 },
    { id: 'silence', weight: 0.6, from: 14, max: 1 },
  ],
  elites: ['kettle', 'shoulder', 'wishbone'],
  furnish, layouts: LAYOUTS, music: 'kitchen',
  blooms: ['kitchen/snowdrop', 'kitchen/crocus', 'kitchen/jasmine', 'kitchen/blades'],
};
