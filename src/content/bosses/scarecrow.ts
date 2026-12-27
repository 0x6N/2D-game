// "BECAUSE I SAID SO." A scarecrow. Planted in the middle of everything; cannot be argued with; hops.
// Teaches: string what it throws at you, and finish on it.
import type { BossDef } from '../biomes/types.ts';
import type { Enemy, EnemyDef, PropDef } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import { clock, facePlayer, ring, rush, stop, wait } from '../../sim/brain.ts';
import { angleDiff, clamp, dist } from '../../core/math.ts';
import { strainAt } from '../../run/rooms.ts';

export const cane: PropDef = { id: 'cane', r: 13, solid: true, fixed: true, weight: 5, mass: 1e6 };

/** Cloth crow. Crosses the bed in a straight line, turns, crosses again. Made to be strung. */
export const crow: EnemyDef = {
  id: 'crow', name: 'Cloth Crow', kind: 'wing', hp: 14, r: 14, mass: 0.5, speed: 300, weight: 5, contact: 1, cost: 2, loot: 0.4, flying: true,
  *brain(e, w) {
    let passes = 0;
    while (passes++ < 4) {
      e.setAnim('perch');
      stop(e);
      const end = clock(e) + 0.72;
      const p0 = w.toPlayer(e), a = Math.atan2(p0.y, p0.x), L = 620;
      e.face = a;
      w.chalkLine(e.id, e.x, e.y, e.x + Math.cos(a) * L, e.y + Math.sin(a) * L, 24, 0.7);
      while (clock(e) < end) yield;
      e.setAnim('fly');
      yield* rush(e, w, a, 520, L);
      e.setAnim('perch');
      yield* wait(e, w.rng.range(0.5, 1.1));
    }
    // Leaves when it gets bored.
    e.setAnim('fly');
    const out = Math.atan2(e.y, e.x);
    for (let t = 0; t < 1.2; t += w.dt) {
      e.vx = Math.cos(out) * 420;
      e.vy = Math.sin(out) * 420;
      yield;
    }
    w.kill(e, 'other');
  },
};

const say = (w: World, i: number): void => w.emit({ e: 'say', id: `boss.${i}`, x: 0, y: 0 });

/** Straw and stuffing: soft, slow, and just what a needle wants. */
const shed = (e: Enemy, w: World): void => {
  const a = w.rng.angle(), q = w.arena.resolve(e.x + Math.cos(a) * w.rng.range(150, 230), e.y + Math.sin(a) * w.rng.range(130, 200), 18), l = w.spawn('lint', e.x, e.y, { emerge: 0.5 });
  l.toss = { x0: e.x, y0: e.y, x1: q.x, y1: q.y, dur: 0.5 };
};

function* hop(e: Enemy, w: World, tx: number, ty: number, air: number): Generator<void, void, void> {
  const q = w.arena.resolve(tx, ty, 60), x = q.x, y = q.y, r = 104;
  w.chalkCircle(e.id, x, y, r, air + 0.28);
  e.setAnim('crouch');
  stop(e);
  yield* wait(e, 0.28);
  e.setAnim('air');
  e.hidden = false;
  const sx = e.x, sy = e.y, t0 = clock(e);
  e.n['air'] = 0;
  while (clock(e) - t0 < air) {
    const k = clamp((clock(e) - t0) / air, 0, 1);
    e.x = sx + (x - sx) * k;
    e.y = sy + (y - sy) * k;
    e.n['air'] = Math.sin(k * Math.PI);
    yield;
  }
  e.n['air'] = 0;
  e.setAnim('land');
  w.emit({ e: 'strike', x, y, kind: 'slam', r });
  // Something always shakes loose when it lands.
  for (let i = 0; i < 2 && w.enemies.length < 14; i++) shed(e, w);
  if (dist(w.player.x, w.player.y, x, y) < r) w.hurt(1, x, y);
  for (const q2 of w.enemies) if (q2 !== e && !q2.dead && !q2.strung && dist(q2.x, q2.y, x, y) < r) {
    const d = dist(q2.x, q2.y, x, y) || 1;
    q2.kx += ((q2.x - x) / d) * 300;
    q2.ky += ((q2.y - y) / d) * 300;
  }
}

function* sweep(e: Enemy, w: World): Generator<void, void, void> {
  stop(e);
  const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), R = 190, half = 1.15;
  e.face = a;
  e.setAnim('wind');
  w.chalkCone(e.id, e.x, e.y, R, a, half, 0.68);
  yield* wait(e, 0.68);
  e.setAnim('sweep');
  w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y });
  w.emit({ e: 'strike', x: e.x + Math.cos(a) * 90, y: e.y + Math.sin(a) * 90, kind: 'sweep', r: 90 });
  const end = clock(e) + 0.16;
  while (clock(e) < end) {
    const q = w.player, d = dist(q.x, q.y, e.x, e.y);
    if (d < R && Math.abs(angleDiff(a, Math.atan2(q.y - e.y, q.x - e.x))) < half) w.hurt(1, e.x, e.y);
    yield;
  }
  yield* wait(e, 0.35);
}

export const scarecrow: EnemyDef = {
  id: 'scarecrow', name: 'Because I Said So', hp: 100, r: 36, mass: 60, speed: 0, weight: 0, contact: 1, cost: 99, loot: 30, rank: 'boss', thread: 'over',
  *brain(e, w) {
    e.setAnim('stand');
    yield* wait(e, 1.3);
    let n = 0;
    while (true) {
      const k = e.hp / e.maxHp, ph = k > 0.62 ? 0 : k > 0.28 ? 1 : 2;
      n++;
      e.setAnim('stand');
      const rest = [0.95, 0.72, 0.5][ph]!, end = clock(e) + rest;
      while (clock(e) < end) {
        facePlayer(e, w, 5);
        yield;
      }
      const crows = w.enemies.filter((q) => q.def.id === 'crow').length;
      const p = w.toPlayer(e);
      if (crows < 3 + ph && n % 3 === 1) {
        // Calls them in from the edges.
        e.setAnim('call');
        w.emit({ e: 'sfx', id: 'caw', x: e.x, y: e.y });
        yield* wait(e, 0.55);
        const m = 3 + ph;
        for (let i = 0; i < m; i++) {
          const a = w.rng.angle(), q = w.arena.resolve(Math.cos(a) * 900, Math.sin(a) * 700, 30);
          w.spawn('crow', q.x, q.y, { emerge: 0.45 });
          yield* wait(e, 0.13);
        }
        continue;
      }
      if (p.d < 175 && w.rng.chance(0.62)) {
        yield* sweep(e, w);
        continue;
      }
      const hops = ph === 2 ? 3 : ph === 1 ? 2 : 1;
      for (let i = 0; i < hops; i++) {
        yield* hop(e, w, w.player.x + w.player.vx * 0.25, w.player.y + w.player.vy * 0.25, 0.62 - ph * 0.07);
        if (i === hops - 1 || ph === 2) ring(w, e, 8 + ph * 3, 165 + ph * 18, 'straw', w.rng.angle(), 8);
        yield* wait(e, i === hops - 1 ? 0.7 - ph * 0.1 : 0.18);
      }
    }
  },
};

export const SCARECROW: BossDef = {
  id: 'scarecrow', saying: 'Because I said so', band: 0, music: 'scarecrow',
  mask: ['.#######.', '#########', '#########', '#########', '.#######.'],
  start: { x: 0, y: 250 },
  enemies: [scarecrow, crow], props: [cane],
  lines: ['Because I said so.', 'You\'ll understand when you\'re older.', 'I\'m not having this conversation.'],
  setup: (w, d) => {
    for (const [x, y] of [[-430, -150], [430, -150], [-430, 150], [430, 150]] as const) w.addProp(cane, x, y);
    const e = w.spawn('scarecrow', 0, -120);
    e.maxHp = e.hp = Math.round(strainAt(d) * 14.5);
    w.boss = { name: 'Because I said so', hp: e.hp, max: e.maxHp, phase: 0 };
    e.n['boss'] = 1;
  },
  *script(w) {
    const e = w.enemies.find((q) => q.def.id === 'scarecrow')!;
    let ph = 0, lint = 4;
    say(w, 0);
    while (!e.dead) {
      const b = w.boss!;
      b.hp = e.hp;
      const k = e.hp / e.maxHp, now = k > 0.62 ? 0 : k > 0.28 ? 1 : 2;
      if (now > ph) {
        ph = b.phase = now;
        say(w, ph);
        w.slowmo(0.35, 0.5);
        e.stun = Math.max(e.stun, 0.9);
        // The stuffing starts to go: more to string, and more to dodge.
        for (let i = 0; i < 4 + ph * 2; i++) {
          const a = (i / (4 + ph * 2)) * 6.283;
          const q = w.spawn('lint', e.x, e.y, { emerge: 0.5 }), to = w.arena.resolve(e.x + Math.cos(a) * 210, e.y + Math.sin(a) * 190, 18);
          q.toss = { x0: e.x, y0: e.y, x1: to.x, y1: to.y, dur: 0.5 };
        }
      }
      // Never leave her with nothing to throw.
      lint -= w.dt;
      if (lint <= 0) {
        lint = 2.6;
        for (let i = 0; i < 4 && w.enemies.length < 9; i++) shed(e, w);
      }
      yield;
    }
    w.boss!.hp = 0;
    w.slowmo(0.25, 1.1);
    const t = w.t + 0.9;
    while (w.t < t) yield;
    w.clear();
  },
};
