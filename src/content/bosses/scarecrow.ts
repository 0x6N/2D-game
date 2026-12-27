// "BECAUSE I SAID SO." A scarecrow. Planted in the middle of everything, and cannot be argued with. Can be tripped.
//
//   One leg.    It comes down where you were standing, and chalks the place first. Lay a line across the middle of the mark and that is
//               what it lands on, and it goes over like a ladder. The end of a line will not do: there has to be something to catch a foot.
//               At the end it only goes round and round on the spot. It still has the one leg, and now you know where it is.
//   Two arms.   Crows sit along them in a row, which is how beads sit. Go along the arm before they come along you.
//   Straw.      It is coming apart. Every landing and every pull knocks some out of it, and that is what you throw at it.
//
// It is there to keep small birds out, for their own good. When it has gone, there is one on the pole.
//
// It has not changed a word of that in twenty years, but some nights it leans on another one. What is on a thread flies to where the thread ends:
//   *I*         and it will be the end of it. It has its arms folded, and a needle gets nowhere; but its one foot goes down wherever your thread leaves off,
//               and you still have the other end. So for once the end comes first and everything else after it: run off with it, all one way, and over it comes.
//               With as much on one side of it as on the other it will stand there all night.
//   *said*      and it can be on one, like anybody else. Once is never enough: wherever it comes down it comes down again, and by then there can be a line
//               there. So have something at the other end that it would rather not meet.
import type { BossDef } from '../biomes/types.ts';
import type { Enemy, EnemyDef, Prop, PropDef } from '../../sim/ents.ts';
import { Tear } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Brain, Chalk, Ent, Hazard } from '../../sim/types.ts';
import { clock, facePlayer, go, ring, stop, wait } from '../../sim/brain.ts';
import { type Stroke, pieces, strokeLength } from '../../sim/patterns.ts';
import type { Bead } from '../../sim/thread.ts';
import { TAU, angleDiff, clamp, dist, lerp, segT } from '../../core/math.ts';
import { strainAt } from '../../run/rooms.ts';
import { windUp } from '../enemies/garden_more.ts';

export const cane: PropDef = { id: 'cane', r: 13, solid: true, fixed: true, weight: 5, mass: 1e6 };

/** How firm it is, in one place, so that it can be measured and moved. Health is in tears of its own depth; the rest are shares of that health. */
export const FIRM = {
  hp: 48,
  /** For each thing that lands on it, however good the sewing. */
  chip: 0.002,
  /** For going over. */
  fall: 0.045,
  /** How much more it feels everything while it is down. */
  down: 1.5,
  /** And how much less with its arms folded; or while it is still talking. */
  folded: 0.5,
  talking: 0.8,
  /** Everything that comes with the thread, when it has had that pulled out from under it. */
  tug: 1.25,
  /** For being thrown the length of the bed and into something. (Being dragged a yard is worth a third of that.) */
  flung: 0.09,
};

const sfx = (w: World, id: string, x: number, y: number, power = 1): void => w.emit({ e: 'sfx', id, x, y, power });
const say = (w: World, i: number): void => w.emit({ e: 'say', id: `boss.${i}`, x: 0, y: 0 });
/** How far gone it is: 0, 1, 2. */
const stage = (e: Enemy): number => (e.hp > e.maxHp * 0.64 ? 0 : e.hp > e.maxHp * 0.3 ? 1 : 2);
/** Which word it is leaning on. */
const lean = (w: World): number => w.n['lean'] ?? 0;

// ------------------------------------------------------------------ straw

/** What comes out of it. Rolls about in whatever wind there is, and wants nothing. */
export const straw: EnemyDef = {
  id: 'loosestraw', name: 'Loose Straw', about: 'It is coming apart. Help yourself.', kind: 'fluff', hp: 7, r: 13, mass: 0.4, speed: 58, weight: 3, contact: 0, cost: 1, loot: 0.15,
  *brain(e, w) {
    const side = w.rng.chance(0.5) ? 1 : -1;
    let puff = w.rng.range(0, 1.4);
    while (true) {
      // Round and round what it fell out of, in fits and starts, never quite out of reach of it.
      const b = w.enemies.find((q) => q.boss), x = e.x - (b?.x ?? 0), y = e.y - (b?.y ?? 0), d = Math.hypot(x, y) || 1, out = clamp((205 - d) / 70, -1, 1);
      puff += w.dt;
      const v = e.def.speed * (0.25 + 1.5 * Math.max(0, Math.sin(puff * 2.1)) ** 2);
      go(e, w, (x / d) * out - (y / d) * side * 0.9, (y / d) * out + (x / d) * side * 0.9, e.strung ? 0 : v, 5);
      e.n['roll'] = (e.n['roll'] ?? 0) + (e.vx * w.dt) / 11;
      yield;
    }
  },
};

const loose = (w: World): number => w.enemies.filter((q) => q.def.id === 'loosestraw' && !q.dead && !q.strung && !q.yank).length;
/** Some of it comes out: each lot a little further round than the last, so that it lies in a ring and not in a heap. */
const shed = (e: Enemy, w: World, n: number, most = 7): void => {
  for (let i = 0, m = Math.min(n, most - loose(w)); i < m; i++) {
    const a = (e.n['shed'] = (e.n['shed'] ?? w.rng.angle()) + 2.1 + w.rng.spread(0.3)), r = w.rng.range(140, 215);
    const q = w.arena.resolve(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.9, 20), s = w.spawn('loosestraw', e.x, e.y - 10, { emerge: 0.5 });
    s.toss = { x0: e.x, y0: e.y - 10, x1: q.x, y1: q.y, dur: 0.5 };
  }
};

// ------------------------------------------------------------------ crows

/** Two to an arm, and one on the hat. How far along, and how far up. */
const SEATS = [[-52, -71], [52, -71], [-86, -65], [86, -65], [0, -121]] as const;

/** From here, in a straight line, through her and out the far side. Nothing in this fight hurts to touch: only what is chalked, and what is thrown. */
function* swoop(e: Enemy, w: World): Brain {
  const L = 560, p = w.toPlayer(e), a = Math.atan2(p.y, p.x), cx = Math.cos(a), cy = Math.sin(a);
  stop(e);
  e.face = a;
  e.setAnim('perch');
  if (!(yield* windUp(e, w, w.chalkLine(e.id, e.x, e.y, e.x + cx * L, e.y + cy * L, 24, 0.72), 0.72))) return;
  e.setAnim('fly');
  sfx(w, 'flutter', e.x, e.y, 1.6);
  for (let gone = 0; gone < L && !e.strung; gone += 560 * w.dt) {
    const was = w.t;
    e.vx = cx * 560;
    e.vy = cy * 560;
    if (dist(e.x, e.y, w.player.x, w.player.y) < 12 + w.player.r) w.hurt(1, e.x, e.y);
    yield;
    // Knocked out of the air is knocked out of it. Or that was the edge of the bed.
    if (w.t - was > 0.03 || (e.n['wall'] && gone > 12)) break;
  }
  stop(e);
  e.setAnim('perch');
}

/** The picture takes in the scarecrow as well as her, so that is what can be seen. */
const inView = (w: World, e: Enemy): boolean => {
  const p = w.player, b = w.enemies.find((q) => q.boss), k = b ? 0.36 : 0;
  return Math.abs(e.x - p.x - ((b?.x ?? 0) - p.x) * k) < 480 && Math.abs(e.y - p.y - ((b?.y ?? 0) - 30 - p.y) * k) < 270;
};

/** Cloth crow. Sits on the thing that is there to stop it. */
export const crow: EnemyDef = {
  id: 'crow', name: 'Cloth Crow', about: 'They sit in a row. That is a mistake, and it is theirs.', kind: 'wing', hp: 14, r: 14, mass: 0.5, speed: 300, weight: 5, contact: 0, cost: 2, loot: 0.4, flying: true,
  *brain(e, w) {
    const host = w.enemies.find((q) => q.def.id === 'scarecrow'), due = clock(e) + [0.55, 0.35, 0.15][host ? stage(host) : 0]! + (e.n['seat'] ?? 0) * 0.24 + w.rng.range(0, 0.15);
    e.setAnim('perch');
    while (e.n['seat'] !== undefined) {
      const s = SEATS[e.n['seat']]!, k = 1 - Math.exp(-16 * w.dt);
      stop(e);
      // Off it goes: its turn, or the perch has started moving about.
      if (!e.strung && (!host || host.dead || host.n['up'] || host.n['down'] || host.n['pose'] || host.anim === 'wind' || (clock(e) > due && w.mayStrike(e, 1.7)))) break;
      if (!e.strung && host) {
        e.x += (host.x + s[0] - e.x) * k;
        e.y += (host.y + s[1] - e.y) * k;
        facePlayer(e, w, 6);
      }
      yield;
    }
    delete e.n['seat'];
    for (let n = 0; n < 3; ) {
      const p = w.toPlayer(e);
      if (e.strung) stop(e);
      else if (!inView(w, e) || p.d > 520) {
        // Nobody can see it from there. Comes in closer before it tries anything.
        e.setAnim('fly');
        go(e, w, p.x, p.y, 210);
      } else if (w.mayStrike(e, 1.7)) {
        n++;
        yield* swoop(e, w);
        // Struts about as if that had gone well.
        for (const end = clock(e) + w.rng.range(1.3, 1.9); clock(e) < end || e.strung; ) {
          const u = clock(e) * 2.2 + e.id;
          go(e, w, Math.cos(u), Math.sin(u * 1.3) * 0.6, e.strung ? 0 : Math.max(0, Math.sin(clock(e) * 9)) * 60, 12);
          yield;
        }
        continue;
      } else {
        e.setAnim('perch');
        stop(e);
      }
      yield;
    }
    // Leaves when it gets bored.
    e.setAnim('fly');
    const a = Math.atan2(e.y, e.x);
    for (let t = 0; t < 1.3; t += w.dt) {
      go(e, w, Math.cos(a), Math.sin(a), 430, 6);
      yield;
    }
    w.kill(e, 'other');
  },
};

// ------------------------------------------------------------------ the scarecrow

const SLAM = 104, CROUCH = 0.32;
/** How near the middle of its mark a line has to run, and how much of it there must be to either side. */
const FOOT = 17, HOLD = 26;
/** Going over, and getting up again. */
export const FALL = 0.42, RISE = 0.55;

/** Is there a line lying across this spot? Any line: the one in her hand, one she has dropped, or the shadow of one. */
const lineAcross = (w: World, x: number, y: number): boolean => {
  let yes = false;
  const read = (l: World['thread']): void => l.strokes.forEach((s) => {
    const L = strokeLength(s);
    pieces(s, (ax, ay, bx, by, at) => {
      const u = segT(x, y, ax, ay, bx, by), q = at + u * dist(ax, ay, bx, by);
      if (dist(x, y, ax + (bx - ax) * u, ay + (by - ay) * u) < FOOT && q > HOLD && q < L - HOLD) yes = true;
    });
  });
  read(w.thread);
  if (w.fallen) read(w.fallen.th);
  for (const g of w.ghosts) read(g.th);
  return yes;
};

/** Lying down or going round, it is still wearing whatever it was leaning on. */
const also = (e: Enemy, w: World): Hazard => w.hazard({ kind: 'scarecrow-also', x: e.x, y: e.y, r: 0, dmg: 0, dur: 99, owner: e.id, tick: (h) => void (e.dead && (h.dead = true)) });

/** Flat on its back, with its arms out. Everything it had in its pockets comes out as well. `long`: how long it lies there, against how long it might. `dir`: which way it goes. */
function* over(e: Enemy, w: World, long = 1, dir = e.x > 0 ? -1 : 1): Brain {
  const x = e.x, y = e.y, ph = stage(e), lie = [3.3, 2.9, 2.5][ph]! * long, all = FALL + lie + RISE;
  e.n['down'] = 1;
  if (lean(w)) pose(e, w, false);
  e.setAnim('land');
  // The art lies down in the hazard: standing up straight is the only thing the rest of it knows how to do.
  let hit = false;
  // (For as long as it takes: somebody may give it a shock on the way up.)
  const flat = w.hazard({ kind: 'scarecrow-over', x, y, r: 0, dmg: 0, dur: 99, data: dir, owner: e.id, x2: all, tick: (h) => {
    if (e.dead) h.dead = true;
    if (h.dead) return;
    const k = clamp((h.t - 0.14) / (FALL - 0.14), 0, 1) ** 2 * (1 - clamp((h.t - all + RISE) / RISE, 0, 1));
    e.x = x + dir * 58 * k;
    e.y = y;
    if (hit || h.t < FALL) return;
    hit = true;
    w.emit({ e: 'slam', x: x + dir * 70, y, power: 700 });
    w.emit({ e: 'shake', power: 0.5 });
    shed(e, w, 4 + ph, 9);
    for (const q of w.enemies) if (q !== e && !q.dead && !q.strung && dist(q.x, q.y, x + dir * 60, y) < 120) q.stun = Math.max(q.stun, 1.4);
    w.damage(e, e.maxHp * FIRM.fall, 'impact', dir, 0);
  } });
  const more = lean(w) ? also(e, w) : null;
  e.scale = 0.001;
  e.stun = all;
  w.emit({ e: 'twang', x, y, r: 64 });
  w.slowmo(0.4, 0.4);
  yield;
  flat.dead = true;
  if (more) more.dead = true;
  e.x = x;
  e.y = y;
  e.scale = 1;
  e.n['down'] = 0;
  e.setAnim('stand');
  yield* wait(e, 0.45);
}

/** Everybody else, out of the way. */
const clearOff = (e: Enemy, w: World, x: number, y: number, r: number, v: number): void => {
  for (const o of w.enemies) if (o !== e && !o.dead && !o.strung && dist(o.x, o.y, x, y) < r) {
    const d = dist(o.x, o.y, x, y) || 1;
    o.kx += ((o.x - x) / d) * v;
    o.ky += ((o.y - y) / d) * v;
    if (o.def.id !== 'crow') continue;
    // Wind-up and all.
    w.dropChalk(o.id);
    o.stun = Math.max(o.stun, 0.5);
  }
};

/** Marks where its one foot is going to be. Goes gold as soon as there is something there for it to catch on. */
const footmark = (e: Enemy, w: World, x: number, y: number): Hazard => w.hazard({ kind: 'scarecrow-foot', x, y, r: 0, dmg: 0, dur: 9, owner: e.id, tick: (h) => {
  h.data = lineAcross(w, x, y) ? 1 : 0;
  if (e.dead) h.dead = true;
} });

/** Up, across, and down there. `high`: against how high it goes as a rule. */
function* leap(e: Enemy, w: World, x: number, y: number, air: number, c: Chalk, high = 1): Brain {
  const sx = e.x, sy = e.y, all = CROUCH + air;
  stop(e);
  e.n['up'] = 1;
  e.setAnim('crouch');
  sfx(w, 'puff', e.x, e.y, 0.7);
  for (const t0 = clock(e); clock(e) - t0 < all; ) {
    const t = clock(e) - t0;
    c.t = Math.min(t, all - 0.02);
    // Stopped in mid-air, it is still coming down there.
    if (!w.chalks.includes(c)) w.chalks.push(c);
    const k = clamp((t - CROUCH) / air, 0, 1);
    if (t >= CROUCH) {
      if (e.anim !== 'air') sfx(w, 'swipe', e.x, e.y, 0.6);
      e.setAnim('air');
      e.x = sx + (x - sx) * k;
      e.y = sy + (y - sy) * k;
      e.n['air'] = Math.sin(k * Math.PI) * high;
      // Leaning on a word takes some height, and a needle goes by underneath.
      if (lean(w)) e.toss = { x0: x, y0: y, x1: x, y1: y, dur: 1, hop: true };
    }
    yield;
  }
  e.x = x;
  e.y = y;
  e.toss = null;
  e.n['air'] = e.n['up'] = 0;
}

/** Down it comes, and nothing there to stop it. */
const slam = (e: Enemy, w: World, x: number, y: number, r = SLAM): void => {
  const p = w.player;
  e.setAnim('land');
  w.emit({ e: 'strike', x, y, kind: 'slam', r });
  shed(e, w, 1);
  if (dist(p.x, p.y, x, y) < r) w.hurt(1, x, y);
  clearOff(e, w, x, y, r, 300);
};

/** Where she is about to be. */
const ahead = (w: World): { x: number; y: number } => ({ ...w.arena.resolve(w.player.x + w.player.vx * 0.25, w.player.y + w.player.vy * 0.25, 60) });

/** Up, across, and down where she was. True if there was something there to catch its foot on. */
function* hop(e: Enemy, w: World, air: number, trip: (e: Enemy, w: World) => Brain = over, { x, y } = ahead(w)): Generator<void, boolean, void> {
  const c = w.chalkCircle(e.id, x, y, SLAM, CROUCH + air), mark = footmark(e, w, x, y);
  yield* leap(e, w, x, y, air, c);
  mark.dead = true;
  w.dropChalk(e.id);
  if (lineAcross(w, x, y)) {
    yield* trip(e, w);
    return true;
  }
  slam(e, w, x, y);
  return false;
}

// ------------------------------------------------------------------ the other ways of saying it

/** The way it stands: arms folded, so that there is nowhere for a needle to go in; or a finger up. `on` is false when it wants its arms for something. */
const pose = (e: Enemy, w: World, on: boolean): void => {
  const way = on ? lean(w) : 0;
  if (way !== (e.n['pose'] ?? 0)) e.n['since'] = w.t;
  e.n['pose'] = way;
  e.n['said'] = 1;
  e.spiky = e.guarding = way === 1;
};

/** Nobody told whoever put it up that it was going to be landed on. */
const splinter = (w: World, p: Prop): void => {
  p.dead = true;
  sfx(w, 'pierce_wood', p.x, p.y, 1.6);
  w.emit({ e: 'slam', x: p.x, y: p.y, power: 700 });
  w.hazard({ kind: 'cane-down', x: p.x, y: p.y, r: 0, dmg: 0, dur: 999, data: p.id });
};

/** A ring round its foot for as long as there is something to be done about it. `x2` is how much of that is `left`, and `data` how much of the ring is gold: all of
 *  it, and a pull will have it over. */
const chance = (e: Enemy, w: World, on: () => boolean, left: () => number, good: () => number): Hazard => w.hazard({ kind: 'scarecrow-stood', x: e.x, y: e.y + SOLE, r: 0, dmg: 0, dur: 99, owner: e.id, tick: (h) => {
  const was = h.data;
  if (e.dead || !on()) h.dead = true;
  else h.data = clamp(good(), 0, 1);
  h.x2 = clamp(left(), 0, 1);
  h.x = e.x;
  h.y = e.y + SOLE;
  if (h.data >= 1 && was < 1) sfx(w, 'pluck.c6', e.x, e.y, 0.5);
} });

/** The line under its foot, and where along it. The newest, if there are several: it is the far end of a thread that slips. */
const line = (w: World, x: number, y: number, r: number): { s: Stroke; k: number; u: number; x: number; y: number } | null => {
  const th = w.thread, found: ReturnType<typeof line>[] = [];
  th.strokes.forEach((s, k) => (k < th.strokes.length - Number(th.drawing)) && pieces(s, (ax, ay, bx, by, at) => {
    const u = segT(x, y, ax, ay, bx, by), hx = ax + (bx - ax) * u, hy = ay + (by - ay) * u;
    if (dist(x, y, hx, hy) < r) found.push({ s, k, u: at + u * dist(ax, ay, bx, by), x: hx, y: hy });
  }));
  return found.pop() ?? null;
};

/** How far below the middle of it its foot is. */
export const SOLE = 28;

// ---- because *I* said so

/** How much has to be hauling at it before it wants only a tug: one for everything that hangs an arm's length off or more, less one for whatever is hauling the other way. Less will do when it is giddy. */
const TIP = 3, GIDDY = 2, ARM = 110;
/** How long it lies there afterwards, against how long it does if it is tripped up. */
const SOFT = 0.6;
/** How long it will stand on one before it has had enough, act by act; and how soon, in the second, it lifts its foot again and comes along it after her. */
const STAND = [3.2, 3, 3.4], FOLLOW = 0.9;
/** How much of a splash it makes, coming along it; and how much straw flies when it first comes down. (She was there a moment ago, and is not far off.) */
const SHORT = 80, RING = 6;

/** The line it has its foot on, how far along, and where that is. */
const under = new WeakMap<Enemy, { s: Stroke; u: number; x: number; y: number }>();
/** While it has, that is where the thread ends, whatever she goes through next. And it is not to be shifted. */
const stood = (e: Enemy, w: World): void => {
  const f = under.get(e), th = w.thread, k = f ? th.strokes.indexOf(f.s) : -1;
  if (!f || k < 0) return;
  if (!th.ends.some((q) => q.ent === e)) th.ends.push({ ent: e, k, u: f.u, ox: 0, oy: 0 });
  if (!e.n['down']) [e.x, e.y, e.kx, e.ky] = [f.x, f.y, 0, 0];
};
/** What there is on it from there on. That is the end she has hold of: the rest of it is only lying there. */
const beyond = (e: Enemy, w: World): Bead[] => {
  const f = under.get(e), k = f ? w.thread.strokes.indexOf(f.s) : -1;
  return f && k >= 0 ? w.thread.beads.filter((b) => b.ent.etype !== 'shot' && (b.k > k || (b.k === k && b.u > f.u + 30))) : [];
};
export const since = (e: Enemy, w: World): Bead[] => beyond(e, w).filter((b) => b.ent.etype === 'enemy');
/** All of it hauls at that one foot, from wherever it hangs. If it is all on one side it leans that way, and says nothing about it; with some of it on the other, that is what is holding it up. */
const sway = (e: Enemy, w: World, dt: number): void => {
  const n = e.n;
  let x = 0, y = 0;
  if (!n['down']) for (const { ent: q } of since(e, w)) {
    const dx = q.x - e.x, dy = q.y - e.y - SOLE, d = Math.max(ARM, Math.hypot(dx, dy));
    x += dx / d;
    y += dy / d;
  }
  const now = (n['haul'] = Math.hypot(x, y) / (n['wound'] ? GIDDY : TIP)), creak = Math.min(4, Math.floor(now * 4));
  // (It can be drawn going left or right. For anything else you have to look at the ring.)
  if (Math.abs(x) > 0.4) n['side'] = Math.sign(x);
  if (creak > (n['creak'] ?? 0)) sfx(w, 'tear_hit', e.x, e.y, 0.15 + creak * 0.08);
  n['creak'] = now ? Math.max(creak, n['creak'] ?? 0) : 0;
  n['tip'] = lerp(n['tip'] ?? 0, (n['side'] ?? 1) * Math.min(1, now), 1 - Math.exp(-9 * dt));
};
/** As near to there as its foot will go, with room for the rest of it. */
const room = (w: World, x: number, y: number): { x: number; y: number } => {
  const f = { ...w.arena.resolve(x, y, 24) }, q = w.arena.resolve(f.x, f.y - SOLE, 30);
  return { x: q.x, y: q.y + SOLE };
};
/** Puts its foot on whatever line there is at the place it was making for; and if there is somebody on that, on them. */
const step = (e: Enemy, w: World, to: { x: number; y: number }): Stroke | null => {
  const x = e.x, y = e.y + SOLE, at = line(w, to.x, to.y, FOOT + 6);
  if (!at) return null;
  const b = w.thread.beads.find((q) => q.k === at.k && Math.abs(q.u - at.u) < 24 && q.ent.etype === 'enemy');
  if (b) [b.hx, b.hy] = [x + 6, y + 3];
  under.set(e, { s: at.s, u: Math.max(at.u, b?.u ?? 0), x: e.x, y: e.y });
  return at.s;
};
const lift = (e: Enemy, w: World): void => {
  under.delete(e);
  for (const th of [w.thread, w.fallen?.th]) if (th) th.ends = th.ends.filter((q) => q.ent !== e);
};

interface Spot { x: number; y: number; on: Prop | null }
/** That trellis, if it is one. */
const trellis = (q: Ent | null): Spot | null => ((q as Prop | null)?.def === cane ? { x: q!.x, y: q!.y, on: q as Prop } : null);
/** Where her thread leaves off: where the knot is, but on the line itself. If it leaves off at a trellis, that is the place. */
const endOf = (e: Enemy, w: World): Spot | null => {
  const th = w.thread, ends = th.ends;
  th.ends = ends.filter((q) => q.ent !== e);
  const a = th.anchor(), s = a && th.strokes[a.k];
  th.ends = ends;
  if (!s) return null;
  let x = s.x1, y = s.y1;
  pieces(s, (ax, ay, bx, by, at) => {
    const k = clamp((a.u - at) / (dist(ax, ay, bx, by) || 1), 0, 1);
    if (a.u >= at) [x, y] = [ax + (bx - ax) * k, ay + (by - ay) * k];
  });
  return trellis(a.ent) ?? { x, y, on: null };
};

/** Its foot is on your thread. What became of that: it went over, or it did not, or it is coming along the thread after you. */
function* stand(e: Enemy, w: World, ph: number, to: { x: number; y: number }): Generator<void, boolean | Spot, void> {
  const s = step(e, w, to), n = e.n;
  n['rug'] = n['out'] = n['wound'] = 0;
  if (!s) return false;
  const sec = STAND[ph]!, t0 = clock(e), on = (): boolean => w.thread.strokes.includes(s);
  sfx(w, 'twang', e.x, e.y);
  const h = chance(e, w, on, () => 1 - (clock(e) - t0) / sec, () => n['haul'] ?? 0);
  let next: Bead | undefined;
  // At the end it cannot even stand still on it. Every turn takes a turn of thread with it.
  if (ph === 2) {
    pose(e, w, false);
    yield* twirl(e, w, () => !on());
    if (on()) pose(e, w, true);
  }
  while (on() && !next && clock(e) - t0 < sec) {
    facePlayer(e, w, 5);
    if (ph === 1 && clock(e) - t0 > FOLLOW) next = beyond(e, w)[0];
    yield;
  }
  if (on() && !next) {
    // That is quite enough of that.
    e.setAnim('crouch');
    yield* wait(e, 0.3);
    if (on()) {
      e.setAnim('land');
      w.emit({ e: 'slam', x: e.x, y: e.y, power: 420 });
      w.snap('break', w.thread.strokes.indexOf(s) + 1);
    }
  }
  h.dead = true;
  lift(e, w);
  if (next) return trellis(next.ent) ?? { x: next.hx, y: next.hy, on: null };
  // Pulled. It takes a moment for all of it to arrive.
  for (const end = w.t + 0.7; n['rug'] && !n['out'] && w.t < end; ) yield;
  const rug = n['rug'] ?? 0, wound = n['wound'];
  n['rug'] = n['out'] = n['wound'] = 0;
  if (rug && wound) yield* unwind(e, w);
  if (rug === 2) {
    yield* over(e, w, SOFT, n['side']);
    return true;
  }
  // It felt that. Not enough to say so.
  if (rug) e.setAnim('land');
  yield* wait(e, rug ? 0.35 : 0);
  return false;
}

/** Puts its foot down, and it has only the one: wherever your thread leaves off. (If you have none out, wherever you are. A line there does not trip it. It is what it wanted.) */
function* foot(e: Enemy, w: World, ph: number): Generator<void, boolean, void> {
  let to = endOf(e, w);
  for (let i = 0; i < [1, 4, 1][ph]!; i++) {
    const { x, y } = to ? room(w, to.x, to.y) : ahead(w), air = 0.64 - ph * 0.06, r = i ? SHORT : SLAM, c = w.chalkCircle(e.id, x, y, r, CROUCH + air), on = to?.on;
    const mark = w.hazard({ kind: 'scarecrow-foot', x, y, r: 0, dmg: 0, dur: 9, owner: e.id, data: Number(!!on), tick: (h) => void (e.dead && (h.dead = true)) });
    yield* leap(e, w, x, y - SOLE, air, c);
    mark.dead = true;
    w.dropChalk(e.id);
    slam(e, w, x, y, r);
    if (on && !on.dead) {
      splinter(w, on);
      step(e, w, on);
      yield* over(e, w, SOFT);
      lift(e, w);
      return true;
    }
    if (!i && ph < 2) ring(w, e, RING, 150, 'straw', w.rng.angle(), 8);
    const did: boolean | Spot = yield* stand(e, w, ph, to ?? { x, y });
    if (did === true) return true;
    yield* wait(e, 0.2);
    if (!did) break;
    to = did;
  }
  return false;
}

// ---- because I *said* so

/** What it weighs on a thread, and how long it stays on one. */
const HEAVY = 16, TUG = 2.6;
/** From coming down to coming down again in the same place: it stands there, and then up it goes, for a good deal longer; and straight down, so there is less of a splash. */
const BEAT = 0.35, AGAIN = 0.9, STRAIGHT = 84;
/** Any less than this and it only hops along after you. */
const FAR = 240;
/** How far from everywhere it has already been it comes down: nobody could tell one of them from another otherwise. */
const APART = 150;

/** Where it is being thrown, how hard, and what is there. */
interface Throw { x: number; y: number; total: number; into: Prop | null }
const thrown = new WeakMap<Enemy, Throw>();

/** On your thread, like anybody else: and what is on a thread goes where the thread ends. */
function* caught(e: Enemy, w: World): Brain {
  const h = line(w, e.x, e.y, FOOT), on = (): boolean => w.thread.has(e) || !!w.fallen?.th.has(e);
  // (A line you have dropped, or the shadow of one, will do no more than trip it.)
  if (!h) return yield* over(e, w);
  e.setAnim('caught');
  w.catch({ ent: e, how: 'snagged', k: h.k, u: h.u, hx: h.x, hy: h.y, t: w.t });
  w.emit({ e: 'snag', ent: e, x: h.x, y: h.y, n: w.thread.beads.length });
  w.emit({ e: 'twang', x: h.x, y: h.y, r: 64 });
  w.slowmo(0.4, 0.3);
  const end = w.t + TUG, r = chance(e, w, on, () => (end - w.t) / TUG, () => {
    const a = w.thread.anchor();
    return !a || a.ent === e ? 0 : trellis(a.ent) ? 1 : dist(a.x, a.y, e.x, e.y) / FAR;
  });
  while (w.t < end && on()) yield;
  r.dead = true;
  const b = w.thread.beads.find((q) => q.ent === e), f = thrown.get(e);
  if (b) {
    // It is a great deal heavier than anybody else.
    w.emit({ e: 'slam', x: e.x, y: e.y, power: 420 });
    w.snap('break', b.k + 1);
  }
  e.strung = 0;
  thrown.delete(e);
  if (f) yield* fling(e, w, f);
  else yield* wait(e, 0.3);
}

/** Head over foot, the length of the thread. The further it has to go, the more it knows about it when it gets there. */
function* fling(e: Enemy, w: World, f: Throw): Brain {
  const q = w.arena.resolve(f.x, f.y, 40), x = q.x, y = q.y, sx = e.x, sy = e.y, far = dist(sx, sy, x, y), sec = 0.3 + far / 1500, dx = (x - sx) / (far || 1), dy = (y - sy) / (far || 1);
  e.n['up'] = 1;
  e.n['spin'] = far < FAR && !f.into ? 0 : (dx < 0 ? -1 : 1) * Math.max(1, Math.round(far / 260)) * TAU;
  e.setAnim('flung');
  sfx(w, 'swipe', sx, sy, 1.3);
  for (const t0 = clock(e); clock(e) - t0 < sec; ) {
    const k = (e.n['fly'] = clamp((clock(e) - t0) / sec, 0, 1));
    e.x = sx + (x - sx) * k;
    e.y = sy + (y - sy) * k;
    yield;
  }
  e.x = x;
  e.y = y;
  e.n['up'] = 0;
  if (f.into && !f.into.dead) splinter(w, f.into);
  clearOff(e, w, x, y, 90, 300);
  w.damage(e, f.total, 'cinch', dx, dy);
  w.damage(e, e.maxHp * FIRM.flung * clamp(far / 420, 0.33, 1), 'impact', dx, dy);
  if (e.dead) return;
  if (f.into || far >= FAR) return yield* over(e, w, f.into ? 1 : 0.7);
  e.setAnim('land');
  w.emit({ e: 'slam', x, y, power: 420 });
  shed(e, w, 2, 9);
  yield* wait(e, 0.7);
}

/** A place it has been, and is going to be again in `sec`. `x2` is how much of that has gone. */
const print = (e: Enemy, w: World, sec: number): Hazard => {
  const t0 = clock(e), x = e.x, y = e.y;
  return w.hazard({ kind: 'scarecrow-print', x, y, r: STRAIGHT, dmg: 0, dur: 99, owner: e.id, tick: (h) => {
    h.data = Number(lineAcross(w, x, y));
    h.x2 = clamp((clock(e) - t0) / sec, 0, 1);
    if (e.dead) h.dead = true;
  } });
};

/** Says it, and says it again: the same places, in the same order. */
function* twice(e: Enemy, w: World, ph: number): Generator<void, boolean, void> {
  const air = 0.64 - ph * 0.06, said: Hazard[] = [];
  const trip = (): Brain => {
    for (const h of said) h.dead = true;
    return caught(e, w);
  };
  for (let i = 0; i <= ph; i++) {
    let at = ahead(w);
    for (const h of said) {
      const d = dist(at.x, at.y, h.x, h.y), a = d > 1 ? Math.atan2(at.y - h.y, at.x - h.x) : Math.atan2(-h.y, -h.x);
      if (d < APART) at = { ...w.arena.resolve(h.x + Math.cos(a) * APART, h.y + Math.sin(a) * APART, 60) };
    }
    if (yield* hop(e, w, air, trip, at)) return true;
    said.push(print(e, w, (ph - i) * (0.2 + CROUCH + air) + BEAT + (i + 1) * (CROUCH + AGAIN) + i * 0.2));
    if (i === ph) ring(w, e, 8 + ph * 2, 160 + ph * 16, 'straw', w.rng.angle(), 8);
    yield* wait(e, i === ph ? BEAT : 0.2);
  }
  e.n['said'] = 2;
  for (const h of said) {
    yield* leap(e, w, h.x, h.y, AGAIN, w.chalkCircle(e.id, h.x, h.y, STRAIGHT, CROUCH + AGAIN), 1.2);
    w.dropChalk(e.id);
    h.dead = true;
    if (lineAcross(w, h.x, h.y)) {
      yield* trip();
      return true;
    }
    slam(e, w, h.x, h.y, STRAIGHT);
    yield* wait(e, 0.2);
  }
  return false;
}

function* sweep(e: Enemy, w: World, sec: number): Brain {
  stop(e);
  const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), R = 190, half = 1.15;
  e.face = a;
  e.setAnim('wind');
  if (!(yield* windUp(e, w, w.chalkCone(e.id, e.x, e.y, R, a, half, sec), sec))) return;
  e.setAnim('sweep');
  sfx(w, 'swipe', e.x, e.y);
  w.emit({ e: 'strike', x: e.x + Math.cos(a) * 90, y: e.y + Math.sin(a) * 90, kind: 'sweep', r: 90 });
  const end = clock(e) + 0.16;
  while (clock(e) < end) {
    const q = w.player, d = dist(q.x, q.y, e.x, e.y);
    if (d < R && Math.abs(angleDiff(a, Math.atan2(q.y - e.y, q.x - e.x))) < half) w.hurt(1, e.x, e.y);
    yield;
  }
  yield* wait(e, 0.3);
}

/** How long it goes round for, and how far its arms reach. */
export const TWIRL = 0.62;
const ARMS = 172;

/** Round and round with its arms out, so as not to have to listen. Still only the one leg: a line through that, and it is over. (`off`: that is your thread it is standing on, until this says otherwise.) */
function* twirl(e: Enemy, w: World, off?: () => boolean): Generator<void, boolean, void> {
  const x = e.x, y = e.y, c = w.chalkCircle(e.id, x, y, ARMS, 0.86), mark = off ? null : footmark(e, w, x, y);
  stop(e);
  e.setAnim('wind');
  sfx(w, 'puff', x, y, 0.7);
  const go1 = yield* windUp(e, w, c, 0.86, () => void (off?.() && w.dropChalk(e.id)));
  if (mark) mark.dead = true;
  if (!go1) return false;
  if (mark && lineAcross(w, x, y)) {
    yield* over(e, w);
    return true;
  }
  const from = clock(e), a0 = e.face, spin = w.hazard({ kind: 'scarecrow-twirl', x, y, r: 0, dmg: 0, dur: 9, owner: e.id, data: 0, tick: (h) => void (e.dead && (h.dead = true)) });
  e.setAnim('stand');
  e.scale = 0.001;
  let thrown = 0;
  sfx(w, 'swipe', x, y, 1.1);
  w.emit({ e: 'strike', x, y, kind: 'sweep', r: ARMS * 0.8 });
  clearOff(e, w, x, y, ARMS, 620);
  const more = lean(w) ? also(e, w) : null;
  if (off) e.n['wound'] = 1;
  for (let t = 0; t < TWIRL && !off?.(); t = clock(e) - from) {
    spin.data = (t / TWIRL) * (2 - t / TWIRL) * 5 * TAU;
    if (dist(w.player.x, w.player.y, x, y) < ARMS && t < 0.3) w.hurt(1, x, y);
    // Bits of it come off as it goes.
    for (; thrown < (t / TWIRL) * 15; thrown++) {
      const a = a0 + thrown * 2.6;
      w.shoot({ kind: 'straw', x: x + Math.cos(a) * 60, y: y + Math.sin(a) * 60, vx: Math.cos(a) * 178, vy: Math.sin(a) * 178, r: 8, owner: e.id });
    }
    yield;
  }
  spin.dead = true;
  if (more) more.dead = true;
  e.scale = 1;
  e.setAnim('stand');
  shed(e, w, 2);
  // Has to stand still for a bit afterwards.
  for (const end = clock(e) + 1.1; clock(e) < end && !off?.(); ) {
    e.face = clock(e) * 7;
    yield;
  }
  return false;
}

/** Whatever it had wound round itself comes off again, all at once, and the other way. That is how you spin a top. */
function* unwind(e: Enemy, w: World): Brain {
  const t0 = clock(e), spin = w.hazard({ kind: 'scarecrow-twirl', x: e.x, y: e.y, r: 0, dmg: 0, dur: 9, owner: e.id, data: 0, tick: (h) => void (e.dead && (h.dead = true)) }), more = also(e, w);
  sfx(w, 'reel', e.x, e.y, 1.2);
  e.scale = 0.001;
  for (let t = 0; t < 0.5; t = clock(e) - t0) {
    spin.data = -(t / 0.5) * (2 - t / 0.5) * 4 * TAU;
    yield;
  }
  spin.dead = more.dead = true;
  e.scale = 1;
}

/** Holds its arms out, and they come and sit on them. It has never once worked. */
function* call(e: Enemy, w: World): Brain {
  const ph = stage(e);
  e.setAnim('call');
  sfx(w, 'caw', e.x, e.y);
  yield* wait(e, 0.45);
  const taken = w.enemies.filter((q) => q.def.id === 'crow' && !q.dead).map((q) => q.n['seat']);
  let n = 3 + ph;
  for (let i = 0; i < SEATS.length && n > 0; i++) {
    if (taken.includes(i)) continue;
    n--;
    const [dx, dy] = SEATS[i]!, side = dx ? Math.sign(dx) : w.rng.chance(0.5) ? 1 : -1, q = w.spawn('crow', e.x + dx + side * 330, e.y + dy - 170, { emerge: 0.75 });
    q.n['seat'] = i;
    q.setAnim('fly');
    q.toss = { x0: q.x, y0: q.y, x1: e.x + dx, y1: e.y + dy, dur: 0.75 };
    yield* wait(e, 0.13);
  }
  // Stands there being sat on.
  e.setAnim('stand');
  yield* wait(e, lean(w) === 1 ? 0.6 : 1.15 - ph * 0.2);
}

export const scarecrow: EnemyDef = {
  id: 'scarecrow', name: 'Because I Said So', about: 'Has one leg. Lay a line where it means to land.', hp: 100, r: 36, mass: 60, speed: 0, weight: 0, contact: 0, cost: 99, loot: 30, rank: 'boss', thread: 'over',
  guard: (e, w) => {
    if (e.n['pose'] !== 1) return 'ok';
    e.n['no'] = w.t;
    return 'block';
  },
  *brain(e, w) {
    const way = lean(w);
    pose(e, w, true);
    e.setAnim('stand');
    yield* wait(e, 1.3);
    let last = '';
    for (let n = 1; ; n++) {
      const ph = stage(e), end = clock(e) + [0.6, 0.45, 0.32][ph]!;
      pose(e, w, true);
      e.setAnim('stand');
      while (clock(e) < end) {
        facePlayer(e, w, 5);
        yield;
      }
      const birds = w.enemies.filter((q) => q.def.id === 'crow' && !q.dead).length, near = !way && w.toPlayer(e).d < 180;
      if (way === 1 ? !birds && n % 3 === 1 : birds < 2 + ph && (n % 3 === 1 || last === 'over')) {
        pose(e, w, false);
        yield* call(e, w);
        last = 'call';
      } else if (near && last !== 'sweep' && w.rng.chance(0.85)) {
        last = 'sweep';
        pose(e, w, false);
        if (ph === 2) {
          if (yield* twirl(e, w)) last = 'over';
          continue;
        }
        yield* sweep(e, w, 0.7);
        // And another thing.
        if (ph > 0 && w.toPlayer(e).d < 230) yield* sweep(e, w, 0.62);
      } else {
        last = 'hop';
        if (way && (yield* (way === 1 ? foot : twice)(e, w, ph))) last = 'over';
        if (way) continue;
        for (let i = 0; i <= ph; i++) {
          if (yield* hop(e, w, 0.64 - ph * 0.06)) {
            last = 'over';
            break;
          }
          if (i === ph || ph === 2) ring(w, e, 8 + ph * 2, 160 + ph * 16, 'straw', w.rng.angle(), 8);
          yield* wait(e, i === ph ? 0.45 - ph * 0.06 : 0.2);
        }
      }
    }
  },
};

// ------------------------------------------------------------------ afterwards

/** What it was tied to. Its hat comes down on the top of it, and then somebody else does. */
export const barepole: PropDef = {
  id: 'barepole', r: 9, solid: true, fixed: true, weight: 0, mass: 1e6,
  onTick: (p, w) => {
    const n = p.n, at = [1.3, 1.52, 1.86, 2.44, 2.66, 3];
    // Three notes. It does not stop there, but that is all there is time for. (Some nights everything has to be said twice.)
    while ((n['sung'] ?? 0) < (lean(w) === 2 ? 6 : 3) && p.age > at[n['sung'] ?? 0]!) {
      const i = n['sung'] ?? 0;
      n['sung'] = i + 1;
      n['note'] = p.age;
      sfx(w, i % 3 === 1 ? 'pluck.c5' : 'pluck.c6', p.x, p.y - 80, 0.4);
    }
  },
};

/** What is left standing beside it, on the nights it had a foot to put down. Nobody has ever come back for it, so it does for flowers. */
export const oldboot: PropDef = {
  id: 'oldboot', r: 8, solid: false, fixed: true, weight: 0, mass: 1e6,
  onTick: (p, w) => void (w.cleared && (p.n['bloom'] ??= p.age)),
};

export const SCARECROW: BossDef = {
  id: 'scarecrow', saying: 'Because I said so', band: 0, music: 'scarecrow',
  mask: ['.#######.', '#########', '#########', '#########', '.#######.'],
  start: { x: 0, y: 250 },
  enemies: [scarecrow, crow, straw], props: [cane, barepole, oldboot],
  lines: ['Because I said so.', 'You\'ll understand when you\'re older.', 'I\'m not having this conversation.', 'Ask me again tomorrow.'],
  leans: [
    { id: 'foot', saying: 'Because *I* said so', about: 'It puts its one foot down where your thread ends. Run off one way with the other end, and pull.' },
    { id: 'twice', saying: 'Because I *said* so', about: 'It says everything twice, in the same place. Leave a line there, tied to something a long way off.' },
  ],
  setup: (w, d) => {
    for (const [x, y] of [[-430, -150], [430, -150], [-430, 150], [430, 150]] as const) w.addProp(cane, x, y);
    const e = w.spawn('scarecrow', 0, -120);
    if (lean(w) === 2) e.weight = HEAVY;
    e.maxHp = e.hp = Math.round(strainAt(d) * FIRM.hp);
    w.boss = { name: 'Because I said so', hp: e.hp, max: e.maxHp, phase: 0 };
    // Not up yet. It is on the list so that whoever is to sit on it gets sewn in good time.
    w.addProp(barepole, 0, -120).dead = true;
    w.hooks.push({
      // Its foot is still on the thread, whoever has just had a needle through them.
      tick: (q, dt) => {
        stood(e, q);
        sway(e, q, dt);
      },
      pierce: (q) => stood(e, q),
      pull: (_q, c, th) => {
        const f = under.get(e), i = c.flights.findIndex((v) => v.ent === e);
        if (f && !e.n['down'] && th.strokes.includes(f.s)) {
          // That is the thread out from under it, and there go its arms, and here it all comes.
          if ((e.n['rug'] = e.n['haul']! >= 1 ? 2 : 1) === 2) pose(e, w, false);
        }
        if (i < 0) return;
        // It goes the same way as everybody else, but it goes like a scarecrow.
        c.flights.splice(i, 1);
        e.yank = e.stun = 0;
        thrown.set(e, { x: c.ax, y: c.ay, total: c.total, into: trellis(c.anchor.ent)?.on ?? null });
      },
      // The harder it is hit, the more comes out.
      knot: (q, c) => {
        if (c.anchor.ent !== e) return;
        if (!e.dead) shed(e, q, 1 + Number(c.n >= 6));
        if (e.n['rug']) e.n['out'] = 1;
        // Nobody is to interrupt.
        else if (e.n['pose'] === 2) e.n['no'] = q.t;
      },
      // Whatever lands on it knocks some out as well, however good the sewing.
      land: (q, c) => {
        if (c.anchor.ent === e && !e.dead) q.damage(e, e.maxHp * FIRM.chip, 'impact');
      },
      // It is a good deal easier to be firm with standing up.
      damage: (_w, c) => {
        if (c.ent !== e) return;
        if (e.n['down']) c.amount *= FIRM.down;
        else if (e.n['rug'] === 2) c.amount *= FIRM.tug;
        // (Not much is said on the way through the air.)
        else if (e.n['pose'] && e.anim !== 'flung') c.amount *= e.n['pose'] === 1 ? FIRM.folded : FIRM.talking;
      },
    });
  },
  *script(w) {
    const e = w.enemies.find((q) => q.def.id === 'scarecrow')!, b = w.boss!;
    let ph = 0, spare = 2;
    say(w, 0);
    while (!e.dead) {
      b.hp = e.hp;
      const now = stage(e);
      // It has something to say about that, but not in mid-air, and not lying down. (Nor on the way.)
      if (now > ph && !e.n['up'] && !e.n['down'] && !e.n['rug']) {
        ph = b.phase = now;
        say(w, ph);
        w.slowmo(0.35, 0.5);
        w.dropChalk(e.id);
        e.stun = Math.max(e.stun, 0.9);
        shed(e, w, 4 + ph, 9);
      }
      // Never leave her with nothing to throw.
      if ((spare -= w.dt) <= 0) {
        spare = 0.9;
        shed(e, w, 2, 5);
      }
      yield;
    }
    b.hp = 0;
    w.slowmo(0.25, 1.1);
    w.addProp(barepole, e.x, e.y);
    if (lean(w) === 1) {
      const q = w.freeSpot(e.x + 38, e.y + 20, 20);
      w.addProp(oldboot, q.x, q.y);
    }
    for (const q of w.enemies) if (q.def.id === 'crow') {
      // Nothing to sit on.
      w.dropChalk(q.id);
      q.brain = (function* (): Brain {
        q.setAnim('fly');
        const a = Math.atan2(q.y - e.y, q.x - e.x) + w.rng.spread(0.4);
        while (true) {
          go(q, w, Math.cos(a), Math.sin(a) - 0.4, 460, 5);
          yield;
        }
      })();
    }
    for (const end = w.t + 0.9; w.t < end; ) yield;
    say(w, 3);
    for (const end = w.t + 1.5; w.t < end; ) yield;
    // And that was all that was holding it up.
    w.emit({ e: 'mend', ent: new Tear(w.id(), { x: e.x, y: e.y, ang: 0, eyelets: 2 }), x: e.x, y: e.y, clean: true, sewn: 0, last: true });
    // Whatever it came down on gets up again.
    for (const h of w.hazards) if (h.kind === 'cane-down') w.addProp(cane, h.x, h.y).n['up'] = 1;
    w.clear();
  },
};
