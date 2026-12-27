// "BECAUSE I SAID SO." A scarecrow. Planted in the middle of everything, and cannot be argued with. Can be tripped.
//
//   One leg.    It comes down where you were standing, and chalks the place first. Lay a line across the middle of the mark and that is
//               what it lands on, and it goes over like a ladder. The end of a line will not do: there has to be something to catch a foot.
//   Two arms.   Crows sit along them in a row, which is how beads sit. Go along the arm before they come along you.
//   Straw.      It is coming apart. Every landing and every pull knocks some out of it, and that is what you throw at it.
//
// It is there to keep small birds out, for their own good. When it has gone, there is one on the pole.
import type { BossDef } from '../biomes/types.ts';
import type { Enemy, EnemyDef, PropDef } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Brain } from '../../sim/types.ts';
import { clock, facePlayer, go, ring, stop, wait } from '../../sim/brain.ts';
import { pieces, strokeLength } from '../../sim/patterns.ts';
import { angleDiff, clamp, dist, segT } from '../../core/math.ts';
import { strainAt } from '../../run/rooms.ts';
import { windUp } from '../enemies/garden_more.ts';

export const cane: PropDef = { id: 'cane', r: 13, solid: true, fixed: true, weight: 5, mass: 1e6 };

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

/** From here, in a straight line, through her and out the far side. */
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

/** Cloth crow. Sits on the thing that is there to stop it. */
export const crow: EnemyDef = {
  id: 'crow', name: 'Cloth Crow', about: 'They sit in a row. That is a mistake, and it is theirs.', kind: 'wing', hp: 14, r: 14, mass: 0.5, speed: 300, weight: 5, contact: 0, cost: 2, loot: 0.4, flying: true,
  *brain(e, w) {
    const host = w.enemies.find((q) => q.def.id === 'scarecrow'), due = clock(e) + 1.1 + (e.n['seat'] ?? 0) * 0.4 + w.rng.range(0, 0.3);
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
      else if (Math.abs(p.x * p.d) > 470 || Math.abs(p.y * p.d) > 265) {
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

/** Is there a line lying across this spot? Anybody's line: yours, or the shadow of one. */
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
  for (const g of w.ghosts) read(g.th);
  return yes;
};

/** Flat on its back, with its arms out. Everything it had in its pockets comes out as well. */
function* over(e: Enemy, w: World): Brain {
  const x = e.x, y = e.y, ph = stage(e), lie = [3.3, 2.9, 2.5][ph]!, all = FALL + lie + RISE, dir = x > 0 ? -1 : 1;
  e.n['down'] = 1;
  e.setAnim('land');
  // The art lies down in the hazard: standing up straight is the only thing the rest of it knows how to do.
  const flat = w.hazard({ kind: 'scarecrow-over', x, y, r: 0, dmg: 0, dur: all + 0.1, data: dir, owner: e.id, x2: all, tick: (h) => {
    if (e.dead) h.dead = true;
    const k = clamp((h.t - 0.14) / (FALL - 0.14), 0, 1) ** 2 * (1 - clamp((h.t - all + RISE) / RISE, 0, 1));
    e.x = x + dir * 58 * k;
    e.y = y;
  } });
  e.scale = 0.001;
  // Too surprised to hurt anybody.
  e.stun = all;
  w.emit({ e: 'twang', x, y, r: 64 });
  w.slowmo(0.4, 0.4);
  w.after(FALL, () => {
    if (e.dead || w.cleared) return;
    w.emit({ e: 'slam', x: x + dir * 70, y, power: 700 });
    w.emit({ e: 'shake', power: 0.5 });
    shed(e, w, 4 + ph, 9);
    for (const q of w.enemies) if (q !== e && !q.dead && !q.strung && dist(q.x, q.y, x + dir * 60, y) < 120) q.stun = Math.max(q.stun, 1.4);
  });
  yield;
  flat.dead = true;
  e.x = x;
  e.y = y;
  e.scale = 1;
  e.n['down'] = 0;
  e.setAnim('stand');
  yield* wait(e, 0.45);
}

/** Up, across, and down where she was. True if there was something there to catch its foot on. */
function* hop(e: Enemy, w: World, air: number): Generator<void, boolean, void> {
  const p = w.player, q = w.arena.resolve(p.x + p.vx * 0.25, p.y + p.vy * 0.25, 60), x = q.x, y = q.y, sx = e.x, sy = e.y, all = CROUCH + air;
  const c = w.chalkCircle(e.id, x, y, SLAM, all), mark = w.hazard({ kind: 'scarecrow-foot', x, y, r: 0, dmg: 0, dur: 9, owner: e.id, tick: (h) => {
    h.data = lineAcross(w, x, y) ? 1 : 0;
    if (e.dead) h.dead = true;
  } });
  stop(e);
  e.n['up'] = 1;
  e.setAnim('crouch');
  sfx(w, 'puff', e.x, e.y, 0.7);
  let t = 0, last = clock(e);
  while (t < all) {
    c.t = Math.min(t, all - 0.02);
    const k = clamp((t - CROUCH) / air, 0, 1);
    if (t >= CROUCH) {
      if (e.anim !== 'air') sfx(w, 'swipe', e.x, e.y, 0.6);
      e.setAnim('air');
      e.x = sx + (x - sx) * k;
      e.y = sy + (y - sy) * k;
      e.n['air'] = Math.sin(k * Math.PI);
      // It is over her head, not in her way: nothing on a thread can hurt anybody by touching them.
      e.strung = 1;
    }
    yield;
    const now = clock(e);
    t += (now - last) / (e.strung ? w.stats.strungSlow : 1);
    last = now;
  }
  e.x = x;
  e.y = y;
  e.strung = 0;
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
  for (const o of w.enemies) if (o !== e && !o.dead && !o.strung && dist(o.x, o.y, x, y) < SLAM) {
    const d = dist(o.x, o.y, x, y) || 1;
    o.kx += ((o.x - x) / d) * 300;
    o.ky += ((o.y - y) / d) * 300;
  }
  return false;
}

function* sweep(e: Enemy, w: World): Brain {
  stop(e);
  const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), R = 190, half = 1.15;
  e.face = a;
  e.setAnim('wind');
  if (!(yield* windUp(e, w, w.chalkCone(e.id, e.x, e.y, R, a, half, 0.7), 0.7))) return;
  e.setAnim('sweep');
  sfx(w, 'swipe', e.x, e.y);
  w.emit({ e: 'strike', x: e.x + Math.cos(a) * 90, y: e.y + Math.sin(a) * 90, kind: 'sweep', r: 90 });
  const end = clock(e) + 0.16;
  while (clock(e) < end) {
    const q = w.player, d = dist(q.x, q.y, e.x, e.y);
    if (d < R && Math.abs(angleDiff(a, Math.atan2(q.y - e.y, q.x - e.x))) < half) w.hurt(1, e.x, e.y);
    yield;
  }
  yield* wait(e, 0.35);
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
    q.toss = { x0: q.x, y0: q.y, x1: e.x + dx, y1: e.y + dy, dur: 0.75 };
    yield* wait(e, 0.13);
  }
  // Stands there being sat on.
  e.setAnim('stand');
  yield* wait(e, 1.7 - ph * 0.2);
}

export const scarecrow: EnemyDef = {
  id: 'scarecrow', name: 'Because I Said So', about: 'Has one leg. Lay a line where it means to land.', hp: 100, r: 36, mass: 60, speed: 0, weight: 0, contact: 1, cost: 99, loot: 30, rank: 'boss', thread: 'over',
  // A pull can finish it in mid-air. It need not come down first.
  onHurt: (e, w) => {
    if (!e.strung || e.hp > 1) return;
    e.strung = 0;
    w.kill(e, 'cinch');
  },
  *brain(e, w) {
    e.setAnim('stand');
    yield* wait(e, 1.3);
    let last = '';
    for (let n = 1; ; n++) {
      const ph = stage(e), end = clock(e) + [0.85, 0.65, 0.45][ph]!;
      e.setAnim('stand');
      while (clock(e) < end) {
        facePlayer(e, w, 5);
        yield;
      }
      const birds = w.enemies.filter((q) => q.def.id === 'crow' && !q.dead).length, near = w.toPlayer(e).d < 180;
      if (birds < 2 + ph && (n % 3 === 1 || last === 'over')) {
        yield* call(e, w);
        last = 'call';
      } else if (near && last !== 'sweep' && w.rng.chance(0.7)) {
        yield* sweep(e, w);
        last = 'sweep';
      } else {
        last = 'hop';
        for (let i = 0; i <= ph; i++) {
          if (yield* hop(e, w, 0.64 - ph * 0.06)) {
            last = 'over';
            break;
          }
          if (i === ph || ph === 2) ring(w, e, 6 + ph * 2, 156 + ph * 16, 'straw', w.rng.angle(), 8);
          yield* wait(e, i === ph ? 0.55 - ph * 0.08 : 0.22);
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
  lines: ['Because I said so.', 'You\'ll understand when you\'re older.', 'I\'m not having this conversation.'],
  setup: (w, d) => {
    for (const [x, y] of [[-430, -150], [430, -150], [-430, 150], [430, 150]] as const) w.addProp(cane, x, y);
    const e = w.spawn('scarecrow', 0, -120);
    e.maxHp = e.hp = Math.round(strainAt(d) * Number((globalThis as unknown as { process?: { env: Record<string, string> } }).process?.env['HK'] ?? 14.5));
    w.boss = { name: 'Because I said so', hp: e.hp, max: e.maxHp, phase: 0 };
    w.hooks.push({
      // The harder it is hit, the more comes out.
      knot: (q, c) => {
        if (c.anchor.ent === e && !e.dead) shed(e, q, 1 + Number(c.n >= 6));
      },
      // Whatever lands on it knocks some out as well, however good the sewing.
      land: (q, c) => {
        if (c.anchor.ent === e && !e.dead) q.damage(e, e.maxHp * Number((globalThis as unknown as { process?: { env: Record<string, string> } }).process?.env['LK'] ?? 0.004), 'impact');
      },
      // It is a good deal easier to be firm with standing up.
      damage: (_w, c) => {
        if (c.ent === e && e.n['down']) c.amount *= 1.5;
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
    for (const end = w.t + 1.7; w.t < end; ) yield;
    w.clear();
  },
};
