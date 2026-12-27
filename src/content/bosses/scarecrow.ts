// "BECAUSE I SAID SO." A scarecrow. Planted in the middle of everything, and cannot be argued with. Can be tripped.
//
//   One leg.    It comes down where you were standing, and chalks the place first. Lay a line across the middle of the mark and that is
//               what it lands on, and it goes over like a ladder. The end of a line will not do: there has to be something to catch a foot.
//               At the end it only goes round and round on the spot. It still has the one leg, and now you know where it is.
//   Two arms.   Crows sit along them in a row, which is how beads sit. Go along the arm before they come along you.
//   Straw.      It is coming apart. Every landing and every pull knocks some out of it, and that is what you throw at it.
//
// It is there to keep small birds out, for their own good. When it has gone, there is one on the pole.
import type { BossDef } from '../biomes/types.ts';
import type { Enemy, EnemyDef, PropDef } from '../../sim/ents.ts';
import { Tear } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Brain, Hazard } from '../../sim/types.ts';
import { clock, facePlayer, go, ring, stop, wait } from '../../sim/brain.ts';
import { pieces, strokeLength } from '../../sim/patterns.ts';
import { TAU, angleDiff, clamp, dist, segT } from '../../core/math.ts';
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
};

const sfx = (w: World, id: string, x: number, y: number, power = 1): void => w.emit({ e: 'sfx', id, x, y, power });
const say = (w: World, i: number): void => w.emit({ e: 'say', id: `boss.${i}`, x: 0, y: 0 });
/** How far gone it is: 0, 1, 2. */
const stage = (e: Enemy): number => (e.hp > e.maxHp * 0.64 ? 0 : e.hp > e.maxHp * 0.3 ? 1 : 2);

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
      if (!e.strung && (!host || host.dead || host.n['up'] || host.n['down'] || host.anim === 'wind' || (clock(e) > due && w.mayStrike(e, 1.7)))) break;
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

/** Flat on its back, with its arms out. Everything it had in its pockets comes out as well. */
function* over(e: Enemy, w: World): Brain {
  const x = e.x, y = e.y, ph = stage(e), lie = [3.3, 2.9, 2.5][ph]!, all = FALL + lie + RISE, dir = x > 0 ? -1 : 1;
  e.n['down'] = 1;
  e.setAnim('land');
  // The art lies down in the hazard: standing up straight is the only thing the rest of it knows how to do.
  let hit = false;
  const flat = w.hazard({ kind: 'scarecrow-over', x, y, r: 0, dmg: 0, dur: all + 0.1, data: dir, owner: e.id, x2: all, tick: (h) => {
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
  e.scale = 0.001;
  e.stun = all;
  w.emit({ e: 'twang', x, y, r: 64 });
  w.slowmo(0.4, 0.4);
  yield;
  flat.dead = true;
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

/** Up, across, and down where she was. True if there was something there to catch its foot on. */
function* hop(e: Enemy, w: World, air: number): Generator<void, boolean, void> {
  const p = w.player, q = w.arena.resolve(p.x + p.vx * 0.25, p.y + p.vy * 0.25, 60), x = q.x, y = q.y, sx = e.x, sy = e.y, all = CROUCH + air;
  const c = w.chalkCircle(e.id, x, y, SLAM, all), mark = footmark(e, w, x, y);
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
      e.n['air'] = Math.sin(k * Math.PI);
    }
    yield;
  }
  e.x = x;
  e.y = y;
  e.n['air'] = e.n['up'] = 0;
  mark.dead = true;
  w.dropChalk(e.id);
  if (lineAcross(w, x, y)) {
    yield* over(e, w);
    return true;
  }
  e.setAnim('land');
  w.emit({ e: 'strike', x, y, kind: 'slam', r: SLAM });
  shed(e, w, 1);
  if (dist(p.x, p.y, x, y) < SLAM) w.hurt(1, x, y);
  clearOff(e, w, x, y, SLAM, 300);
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

/** Round and round with its arms out, so as not to have to listen. Still only the one leg: a line through that, and it is over. */
function* twirl(e: Enemy, w: World): Generator<void, boolean, void> {
  const x = e.x, y = e.y, c = w.chalkCircle(e.id, x, y, ARMS, 0.86), mark = footmark(e, w, x, y);
  stop(e);
  e.setAnim('wind');
  sfx(w, 'puff', x, y, 0.7);
  const go1 = yield* windUp(e, w, c, 0.86);
  mark.dead = true;
  if (!go1) return false;
  if (lineAcross(w, x, y)) {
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
  for (let t = 0; t < TWIRL; t = clock(e) - from) {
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
  e.scale = 1;
  e.setAnim('stand');
  shed(e, w, 2);
  // Has to stand still for a bit afterwards.
  for (const end = clock(e) + 1.1; clock(e) < end; ) {
    e.face = clock(e) * 7;
    yield;
  }
  return false;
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
  yield* wait(e, 1.15 - ph * 0.2);
}

export const scarecrow: EnemyDef = {
  id: 'scarecrow', name: 'Because I Said So', about: 'Has one leg. Lay a line where it means to land.', hp: 100, r: 36, mass: 60, speed: 0, weight: 0, contact: 0, cost: 99, loot: 30, rank: 'boss', thread: 'over',
  *brain(e, w) {
    e.setAnim('stand');
    yield* wait(e, 1.3);
    let last = '';
    for (let n = 1; ; n++) {
      const ph = stage(e), end = clock(e) + [0.6, 0.45, 0.32][ph]!;
      e.setAnim('stand');
      while (clock(e) < end) {
        facePlayer(e, w, 5);
        yield;
      }
      const birds = w.enemies.filter((q) => q.def.id === 'crow' && !q.dead).length, near = w.toPlayer(e).d < 180;
      if (birds < 2 + ph && (n % 3 === 1 || last === 'over')) {
        yield* call(e, w);
        last = 'call';
      } else if (near && last !== 'sweep' && w.rng.chance(0.85)) {
        last = 'sweep';
        if (ph === 2) {
          if (yield* twirl(e, w)) last = 'over';
          continue;
        }
        yield* sweep(e, w, 0.7);
        // And another thing.
        if (ph > 0 && w.toPlayer(e).d < 230) yield* sweep(e, w, 0.62);
      } else {
        last = 'hop';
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
    const n = p.n, at = [1.3, 1.52, 1.86];
    // Three notes. It does not stop there, but that is all there is time for.
    while ((n['sung'] ?? 0) < 3 && p.age > at[n['sung'] ?? 0]!) {
      const i = n['sung'] ?? 0;
      n['sung'] = i + 1;
      n['note'] = p.age;
      sfx(w, i === 1 ? 'pluck.c5' : 'pluck.c6', p.x, p.y - 80, 0.4);
    }
  },
};

export const SCARECROW: BossDef = {
  id: 'scarecrow', saying: 'Because I said so', band: 0, music: 'scarecrow',
  mask: ['.#######.', '#########', '#########', '#########', '.#######.'],
  start: { x: 0, y: 250 },
  enemies: [scarecrow, crow, straw], props: [cane, barepole],
  lines: ['Because I said so.', 'You\'ll understand when you\'re older.', 'I\'m not having this conversation.', 'Ask me again tomorrow.'],
  setup: (w, d) => {
    for (const [x, y] of [[-430, -150], [430, -150], [-430, 150], [430, 150]] as const) w.addProp(cane, x, y);
    const e = w.spawn('scarecrow', 0, -120);
    e.maxHp = e.hp = Math.round(strainAt(d) * FIRM.hp);
    w.boss = { name: 'Because I said so', hp: e.hp, max: e.maxHp, phase: 0 };
    // Not up yet. It is on the list so that whoever is to sit on it gets sewn in good time.
    w.addProp(barepole, 0, -120).dead = true;
    w.hooks.push({
      // The harder it is hit, the more comes out.
      knot: (q, c) => {
        if (c.anchor.ent === e && !e.dead) shed(e, q, 1 + Number(c.n >= 6));
      },
      // Whatever lands on it knocks some out as well, however good the sewing.
      land: (q, c) => {
        if (c.anchor.ent === e && !e.dead) q.damage(e, e.maxHp * FIRM.chip, 'impact');
      },
      // It is a good deal easier to be firm with standing up.
      damage: (_w, c) => {
        if (c.ent === e && e.n['down']) c.amount *= FIRM.down;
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
      // It has something to say about that, but not in mid-air, and not lying down.
      if (now > ph && !e.n['up'] && !e.n['down']) {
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
    w.clear();
  },
};
