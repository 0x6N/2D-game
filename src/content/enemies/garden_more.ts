// The rest of the garden. Four small creatures, each of them really a fact about thread:
//   Bobble            a line has a far end, and something may be eating it
//   Hatpin            a thing with a needle on it, once threaded, sews
//   Moleskin          stitches hold the layers together: nothing under the cloth can pass a line of them
//   Dandelion Clock   how many you catch matters more than how heavy they are
import type { Enemy, EnemyDef, Prop, PropDef, Shot, Tear } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Bead } from '../../sim/thread.ts';
import type { Brain, Chalk } from '../../sim/types.ts';
import { pieces } from '../../sim/patterns.ts';
import { clock as now, facePlayer, go, stop, wait } from '../../sim/brain.ts';
import { angleDiff, clamp, dampAngle, dist, len, segCircle, segDist2, segIntersect } from '../../core/math.ts';

// ------------------------------------------------------------------ things to know about the live thread

/** How far along (x,y) -> (x+dx, y+dy) the first line of stitching lies: 0..1, or -1 if the way is clear. Shadows of old lines stop things
 *  just as well. One that has been knocked out of her hand only counts for whatever is under it. */
const fence = (w: World, x: number, y: number, dx: number, dy: number, dropped = false): number => {
  let best = -1;
  const read = (l: World['thread']): void => l.strokes.forEach((s) => pieces(s, (ax, ay, bx, by) => {
    const h = segIntersect(x, y, x + dx, y + dy, ax, ay, bx, by);
    if (h && (best < 0 || h.t < best)) best = h.t;
  }));
  read(w.thread);
  for (const g of w.ghosts) read(g.th);
  if (dropped && w.fallen) read(w.fallen.th);
  return best;
};

/** The first solid thing along the same line, and how far. Cover is cover. */
const wall = (w: World, x: number, y: number, dx: number, dy: number): { p: Prop; t: number } | null => {
  let best: { p: Prop; t: number } | null = null;
  for (const p of w.props) {
    if (p.dead || p.yank || !p.def.solid) continue;
    const t = segCircle(x, y, x + dx, y + dy, p.x, p.y, p.r + 5);
    if (t > 0 && (!best || t < best.t)) best = { p, t };
  }
  return best;
};

/** Lets go of one bead, the way a cut does, and leaves it a moment to get clear. */
const unhook = (w: World, b: Bead): void => {
  b.ent.strung = 0;
  if (b.ent.etype === 'enemy') (b.ent as Enemy).n['free'] = w.t + 0.6;
  else if (b.ent.etype === 'shot') w.endShot(b.ent as Shot);
};

/** Takes `d` off the far end of the thread, and whatever hung there. Returns how much went down. */
const eat = (w: World, d: number): number => {
  const th = w.thread, s = th.strokes[0];
  if (!s || (th.drawing && th.strokes.length === 1)) return 0;
  const bent = s.mid.length > 0, tx = bent ? s.mid[0]! : s.x1, ty = bent ? s.mid[1]! : s.y1;
  const l = dist(s.x0, s.y0, tx, ty), n = Math.min(d, l), k = l > 0.001 ? n / l : 1;
  s.x0 += (tx - s.x0) * k;
  s.y0 += (ty - s.y0) * k;
  if (n >= l && bent) s.mid.splice(0, 2);
  const lost: Bead[] = [];
  for (const b of th.beads) if (b.k === 0 && (b.u -= n) < 0) lost.push(b);
  for (const q of th.laces) if (q.k === 0) q.u -= n;
  for (const q of th.ends) if (q.k === 0) q.u -= n;
  const last = n >= l && !bent;
  if (last) {
    lost.push(...th.drop(1, w.levels).filter((b) => !lost.includes(b)));
    // Nothing left to be worth anything.
    if (th.empty) th.tally = null;
  } else {
    // A crossing that has been eaten is not a crossing, and a ring with a gap in it is not a ring.
    const still = (c: { a: number; x: number; y: number }): boolean => {
      if (c.a !== 0) return true;
      let near = Infinity;
      pieces(s, (ax, ay, bx, by) => void (near = Math.min(near, segDist2(c.x, c.y, ax, ay, bx, by))));
      return near < 9;
    };
    if (th.crossings.some((c) => !still(c))) th.read(w.levels);
    th.loops = th.loops.filter(still);
    th.laces = th.laces.filter((q) => q.k !== 0 || q.u >= 0);
    th.ends = th.ends.filter((q) => q.k !== 0 || q.u >= 0);
  }
  if (lost.length) th.beads = th.beads.filter((b) => !lost.includes(b));
  for (const t of w.tears) if (!t.dead && !t.mending) for (let i = 0; i < t.eyelets.length; i++) t.eyelets[i] = th.laces.some((q) => q.tear === t && q.eyelet === i) ? 1 : 0;
  for (const b of lost) unhook(w, b);
  if (lost.length || last) {
    w.emit({ e: 'slip', x: s.x0, y: s.y0, lost: lost.length });
    for (const h of w.hooks) h.snap?.(w, lost, 'cut');
  }
  return n;
};

/** Holds a pose while its mark burns down, both on the creature's own clock: chilled, the chalk waits for it. Knocked silly for long
 *  enough to lose the mark, it has to start again. False if it never got there. */
export function* windUp(e: Enemy, w: World, c: Chalk, sec: number, each?: () => void): Generator<void, boolean, void> {
  const from = now(e);
  while (now(e) - from < sec) {
    if (e.strung || !w.chalks.includes(c)) {
      w.dropChalk(e.id);
      // Always takes at least a moment, so that whoever asked cannot ask again for ever.
      yield;
      return false;
    }
    c.t = Math.min(now(e) - from, c.dur - 0.02);
    each?.();
    yield;
  }
  return true;
}

/** Something other than her finished the figure. She still gets the credit, and the pin. */
const reread = (w: World): void => {
  const th = w.thread, was = th.shape, p = w.player;
  th.read(w.levels);
  const is = th.shape;
  if (!is || (was && (was.id === is.id || was.mult >= is.mult))) return;
  if (p.charges < w.stats.pins) p.charges++;
  w.emit({ e: 'shape', id: is.id, x: is.x, y: is.y, r: is.r, strokes: is.strokes });
  for (const h of w.hooks) h.shape?.(w, is);
};

// ------------------------------------------------------------------ Bobble

/** Eaten thread, in units, that makes a Bobble as fat as it can get. */
const FULL = 330;

const fatten = (e: Enemy, d: number): void => {
  const f = (e.n['fat'] = Math.min(1, (e.n['fat'] ?? 0) + d / FULL));
  e.weight = e.def.weight + Math.round(f * 10);
  e.r = (e.def.r + f * 8) * e.scale;
};

/** Gets along by inches: a push, a gather, a push. */
const inch = (e: Enemy, w: World, dx: number, dy: number, speed: number): void => {
  const ph = (e.n['inch'] = (e.n['inch'] ?? 0) + w.dt * (4.2 + speed * 0.045));
  go(e, w, dx, dy, speed * (0.35 + 1.3 * Math.max(0, Math.sin(ph))), 14);
};

/** A caterpillar off the edge of a lampshade. Harmless, and always hungry; it eats your thread from the far end, and
 *  every inch makes it better worth catching. Left to finish, it turns into somebody else's problem. */
export const bobble: EnemyDef = {
  id: 'bobble', name: 'Bobble', about: 'Eats your thread from the far end. It goes to its weight.', kind: 'fluff', hp: 18, r: 16, mass: 0.9, speed: 66, weight: 4, contact: 0, cost: 2, loot: 1.2, thread: 'over',
  *brain(e, w) {
    const side = w.rng.chance(0.5) ? 1 : -1;
    let miffed = 0;
    while (true) {
      if ((e.n['fat'] ?? 0) >= 1) {
        yield* cocoon(e, w);
        return;
      }
      const s = w.thread.strokes[0];
      if (e.strung) {
        e.setAnim('crawl');
        stop(e);
        yield;
        continue;
      }
      if (!s || dist(e.x, e.y, s.x0, s.y0) > 520 || now(e) < miffed) {
        // Potters about at her heels. Thread always begins where she is standing.
        e.setAnim('crawl');
        const p = w.toPlayer(e), k = clamp((p.d - 135) / 70, -1, 1), o = (1 - Math.abs(k)) * side;
        inch(e, w, p.x * k - p.y * o, p.y * k + p.x * o, e.def.speed);
        yield;
        continue;
      }
      if (e.anim === 'crawl') {
        // Smells it.
        stop(e);
        e.face = Math.atan2(s.y0 - e.y, s.x0 - e.x);
        e.setAnim('sniff');
        yield* wait(e, 0.32);
        e.setAnim('scurry');
        continue;
      }
      const a0 = e.anim, dx = s.x0 - e.x, dy = s.y0 - e.y, d = len(dx, dy), m = e.r + 2;
      if (a0 !== 'munch') {
        e.setAnim('scurry');
        inch(e, w, dx, dy, 165);
        if (d < m + 5) e.setAnim('munch');
        yield;
        continue;
      }
      if (d > m + 34) {
        // Pulled out from under its nose.
        stop(e);
        e.setAnim('huh');
        yield* wait(e, 0.7);
        e.setAnim('crawl');
        miffed = now(e) + 0.5;
        continue;
      }
      // Eats like a train on a rail: the mouth is wherever the end is.
      const nx = s.mid.length ? s.mid[0]! : s.x1, ny = s.mid.length ? s.mid[1]! : s.y1;
      if (dist(s.x0, s.y0, nx, ny) > 3) e.face = dampAngle(e.face, Math.atan2(ny - s.y0, nx - s.x0), 9, w.dt);
      const bite = Math.sin(e.animT * 15);
      const got = eat(w, 128 * w.dt * (0.55 + 0.9 * Math.max(0, bite)));
      fatten(e, got);
      if (got > 0 && (e.n['chew'] = (e.n['chew'] ?? 0) - w.dt) <= 0) {
        e.n['chew'] = 0.42;
        w.emit({ e: 'sfx', id: 'slip', x: e.x, y: e.y, power: 0.32 });
      }
      const z = w.thread.strokes[0];
      if (z) {
        const gx = z.x0 - Math.cos(e.face) * m - e.x, gy = z.y0 - Math.sin(e.face) * m - e.y, v = Math.min(260, len(gx, gy) * 14), l = len(gx, gy) || 1;
        e.vx = (gx / l) * v;
        e.vy = (gy / l) * v;
      } else {
        stop(e);
        e.setAnim('huh');
        yield* wait(e, 0.6);
        e.setAnim('crawl');
      }
      yield;
    }
  },
};

/** Full. Winds itself up in what it has eaten, and is an excellent weight to throw until it hatches. */
function* cocoon(e: Enemy, w: World): Brain {
  stop(e);
  e.setAnim('burp');
  w.emit({ e: 'sfx', id: 'puff', x: e.x, y: e.y, power: 0.8 });
  yield* wait(e, 0.9);
  e.setAnim('spin');
  yield* wait(e, 0.7);
  e.setAnim('cocoon');
  yield* wait(e, 5.2);
  e.setAnim('hatch');
  w.emit({ e: 'sfx', id: 'cross_burst', x: e.x, y: e.y, power: 0.9 });
  yield* wait(e, 0.6);
  while (e.strung) yield;
  for (const s of [-1, 1]) {
    const m = w.spawn('moth', e.x + s * 10, e.y, { emerge: 0.45 });
    m.kx = s * 170;
    m.ky = -120;
  }
  w.kill(e, 'other');
}

// ------------------------------------------------------------------ Hatpin

/** How far a threaded Hatpin runs on with your thread, and how far one dives when nobody has asked it to. */
const BOLT = 340, L = 330;

/** A tear across its path gets a stitch like anybody else's, and that is then where the thread ends. */
const lace = (w: World, t: Tear, b: Bead, ox: number, oy: number, x: number, y: number): void => {
  if (!t.open || t.dead || t.mending) return;
  const hx = t.dx * (t.len / 2 + 6), hy = t.dy * (t.len / 2 + 6), h = segIntersect(ox, oy, x, y, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
  if (!h) return;
  const cx = ox + (x - ox) * h.t, cy = oy + (y - oy) * h.t, th = w.thread;
  let k = -1, bd = 40;
  for (let i = 0; i < t.eyelets.length; i++) {
    const q = t.eyeletPos(i), d = dist(cx, cy, q.x, q.y);
    if (t.eyelets[i] === 0 && d < bd) {
      bd = d;
      k = i;
    }
  }
  if (k < 0) return;
  const q = t.eyeletPos(k);
  t.eyelets[k] = 1;
  th.laces.push({ tear: t, eyelet: k, k: b.k, u: b.u });
  if (!th.ends.length || th.ends[0]!.k === b.k) th.ends = [...th.ends.filter((o) => o.ent !== t), { ent: t, k: b.k, u: b.u, ox: q.x - t.x, oy: q.y - t.y }];
  w.emit({ e: 'stitch', x: q.x, y: q.y, tear: t, have: t.eyelets.length - t.left, need: t.eyelets.length });
};

/** You have threaded a needle that can fly. It goes on the way you were going, and sews what it meets. */
function* bolt(e: Enemy, w: World, bx: number, by: number, reach: number): Brain {
  e.face = Math.atan2(by, bx);
  e.setAnim('bolt');
  w.emit({ e: 'sfx', id: 'lunge', x: e.x, y: e.y, power: 0.9 });
  let left = reach, n = 0;
  while (left > 0) {
    const th = w.thread, me = th.beads.find((b) => b.ent === e);
    if (!me) break;
    const d = Math.min(left, 1080 * w.dt), ox = e.x, oy = e.y;
    left -= d;
    const q = w.arena.resolve(e.x + bx * d, e.y + by * d, e.r * 0.8);
    e.x = q.x;
    e.y = q.y;
    if (q.hit) left = 0;
    me.hx = e.x;
    me.hy = e.y;
    const run = (o: Enemy | Shot): boolean => segDist2(o.x, o.y, ox, oy, e.x, e.y) < (o.r + e.r * 0.8 + 6) ** 2;
    const sew = (o: Enemy | Shot): void => {
      n++;
      w.catch({ ent: o, how: me.how, k: me.k, u: me.u - 1 + n * 0.02, hx: o.x, hy: o.y, t: w.t });
      const st = th.strokes[me.k];
      if (st && o.etype === 'enemy') st.hits++;
      w.emit({ e: 'snag', ent: o, x: o.x, y: o.y, n: th.beads.length });
    };
    for (const o of w.enemies) if (o !== e && !o.dead && !o.strung && !o.yank && !o.hidden && !o.boss && !o.spiky && run(o)) {
      o.toss = null;
      sew(o);
      o.stun = Math.max(o.stun, 0.45);
    }
    for (const o of w.shots) if (!o.dead && !o.strung && !o.yank && !o.solid && run(o)) {
      sew(o);
      o.vx = o.vy = 0;
    }
    for (const t of w.tears) lace(w, t, me, ox, oy, e.x, e.y);
    yield;
  }
  stop(e);
  e.setAnim('dangle');
  // Three on one line is a Running Stitch, whoever ran it.
  if (n && !w.thread.drawing) reread(w);
  while (e.strung) yield;
  e.setAnim('fly');
  yield* wait(e, 0.5);
}

/** Flew into a line that was already there. It gives, and gives it back. */
function* twang(e: Enemy, w: World, bx: number, by: number): Brain {
  const b = w.thread.beads.find((q) => q.ent === e);
  e.setAnim('dangle');
  if (b) for (let t = 0, hx = b.hx, hy = b.hy; t < 0.7 && e.strung; t += w.dt) {
    const s = Math.exp(-t * 5) * Math.sin(t * 15) * 78;
    b.hx = e.x = hx + bx * s;
    b.hy = e.y = hy + by * s;
    yield;
  }
  while (e.strung) yield;
  e.setAnim('fly');
  yield* wait(e, 0.5);
}

/** A wasp with a hatpin where the sting goes. Lunges the way you do: a straight line, all the way, no steering. */
export const hatpin: EnemyDef = {
  id: 'hatpin', name: 'Hatpin', about: 'Thread it, and it flies on and sews whatever it meets.', kind: 'wing', hp: 14, r: 14, mass: 0.6, speed: 128, weight: 5, contact: 0, cost: 3, loot: 1.4, flying: true,
  *brain(e, w) {
    const dir = w.rng.chance(0.5) ? 1 : -1;
    e.n['bolted'] = 0;
    while (true) {
      e.setAnim('fly');
      const end = now(e) + w.rng.range(1.0, 1.9), far = w.rng.range(205, 250);
      while (now(e) < end) {
        const p = w.toPlayer(e), k = clamp((p.d - far) / 60, -1, 1), t = now(e);
        const bob = Math.sin(t * 6 + e.id) * 0.6;
        go(e, w, p.x * k - p.y * dir * (1 - Math.abs(k) * 0.6) + bob * p.x, p.y * k + p.x * dir * (1 - Math.abs(k) * 0.6) + bob * p.y, e.def.speed);
        facePlayer(e, w, 9);
        yield;
      }
      if (e.strung) {
        stop(e);
        yield;
        continue;
      }
      // Never from somewhere she cannot see it.
      const p = w.toPlayer(e);
      if (p.d > L - 20 || Math.abs(p.y * p.d) > 265 || !w.mayStrike(e, 1.4)) {
        yield;
        continue;
      }
      // Tips up, points, draws back.
      stop(e);
      e.setAnim('aim');
      const a = Math.atan2(p.y, p.x), cx = Math.cos(a), cy = Math.sin(a);
      e.face = a;
      w.emit({ e: 'sfx', id: 'flutter', x: e.x, y: e.y, power: 1.2 });
      const c = w.chalkLine(e.id, e.x, e.y, e.x + cx * L, e.y + cy * L, 22, 0.64) as Extract<Chalk, { kind: 'line' }>;
      const x0 = e.x, y0 = e.y;
      if (!(yield* windUp(e, w, c, 0.64, () => {
        // The mark stops where it will stop: at any line you have laid across it, or anything solid.
        const f = fence(w, x0, y0, cx * L, cy * L), q = wall(w, x0, y0, cx * L, cy * L), r = Math.min(f < 0 ? 1 : f, q ? q.t : 1) * L;
        c.x2 = x0 + cx * r;
        c.y2 = y0 + cy * r;
        e.vx = -cx * 26;
        e.vy = -cy * 26;
      }))) continue;
      e.setAnim('dive');
      w.emit({ e: 'sfx', id: 'shot', x: e.x, y: e.y, power: 1.5 });
      let gone = 0, into: Prop | null = null;
      while (gone < L && !e.strung) {
        e.vx = cx * 780;
        e.vy = cy * 780;
        yield;
        const step = 780 * w.dt;
        gone += step;
        if (e.strung) break;
        const h = w.thread.touching(e.x + cx * 8, e.y + cy * 8, 13, w.t, 0);
        if (h) {
          w.catch({ ent: e, how: 'snagged', k: h.k, u: h.u, hx: h.x, hy: h.y, t: w.t });
          w.emit({ e: 'snag', ent: e, x: h.x, y: h.y, n: w.thread.beads.length });
          w.emit({ e: 'twang', x: h.x, y: h.y, r: 52 });
          stop(e);
          yield* twang(e, w, cx, cy);
          return;
        }
        const q = w.player;
        if (dist(e.x + cx * 10, e.y + cy * 10, q.x, q.y) < 11 + q.r) w.hurt(1, e.x, e.y);
        // Never mind the hair.
        for (const o of w.enemies) if (o.def.id === 'dandelion' && !o.strung && !o.yank && (o.n['grow'] ?? 0) >= 1 && dist(o.x, o.y, e.x, e.y) < o.r + 12) blow(o, w);
        into = wall(w, e.x - cx * step, e.y - cy * step, cx * (step + 8), cy * (step + 8))?.p ?? null;
        if (into || (e.n['wall'] && gone > 12)) break;
      }
      stop(e);
      if (e.strung) continue;
      e.n['in'] = 0;
      if (into) {
        // Whatever it was, it has been hit.
        into.wobble = 1;
        into.wobbleA = a;
        into.def.onStruck?.(into, w, e, 6);
        w.emit({ e: 'sfx', id: 'pierce_wood', x: e.x, y: e.y, power: 1 });
        if (!into.dead) e.n['in'] = 1;
      } else w.emit({ e: 'sfx', id: 'pierce_steel', x: e.x, y: e.y, power: 0.5 });
      // Up to the head in the quilt, or in the furniture, which is worse.
      e.setAnim('stuck');
      yield* wait(e, e.n['in'] ? 2.1 : 1.2);
      e.setAnim('free');
      yield* wait(e, 0.24);
    }
  },
  onStrung: (e, w) => {
    if (e.n['bolted'] || !w.thread.has(e)) return;
    e.n['bolted'] = 1;
    w.dropChalk(e.id);
    e.setAnim('fizz');
    e.stun = 0.17;
    e.brain = bolt(e, w, w.player.ldx, w.player.ldy, BOLT * (e.elite ? 1.5 : 1));
  },
};

// ------------------------------------------------------------------ Moleskin

/** A heap of what came up with the mole. Light, loose, and free to anyone with a needle. */
export const molehill: PropDef = {
  id: 'molehill', name: 'Molehill', about: 'What he left behind. Light, loose, and yours to string.', kind: 'fluff', r: 14, solid: false, fixed: false, weight: 3, mass: 0.8,
  onTick: (p, _w, dt) => {
    p.n['life'] = (p.n['life'] ?? 14) - dt;
    if (p.n['life'] <= 0 && !p.strung) p.dead = true;
  },
  onLand: (p, w) => crumble(p.x, p.y, p, w),
  onStruck: (p, w) => crumble(p.x, p.y, p, w),
};
const crumble = (x: number, y: number, p: { dead: boolean; yank: number }, w: World): void => {
  if (p.dead) return;
  p.dead = true;
  w.hazard({ kind: 'garden-crumbs', x, y, dur: 0.9, dmg: 0, data: 0 });
  w.areaDamage(x, y, 52, 5, 'impact', p.yank, 150);
};

const UNDER = 172;
const HEAVE = 56;

/** Comes up through the cloth, with some of what is underneath. */
const surface = (e: Enemy, w: World, anim: string): void => {
  e.hidden = false;
  e.n['out'] = 0;
  stop(e);
  e.setAnim(anim);
};

/** Back down the hole; or, if he has been pulled out of it, down a new one. */
function* duck(e: Enemy, w: World): Brain {
  stop(e);
  if (e.n['out']) {
    e.setAnim('dig');
    for (let i = 0; i < 3 && !e.strung; i++) {
      w.hazard({ kind: 'garden-crumbs', x: e.x, y: e.y + 8, dur: 0.7, dmg: 0, data: 1 });
      yield* wait(e, 0.24);
    }
  } else {
    e.setAnim('duck');
    yield* wait(e, 0.34);
  }
  if (e.strung) return;
  e.n['out'] = 0;
  const heaps = w.props.filter((p) => p.def.id === 'molehill' && !p.dead);
  if (heaps.length < 4 && !heaps.some((p) => dist(p.x, p.y, e.x, e.y) < 40)) w.addProp(molehill, e.x, e.y);
  e.hidden = true;
  w.emit({ e: 'sfx', id: 'spawn', x: e.x, y: e.y, power: 0.9 });
}

/** Has a look round, for all the good it does him. */
function* look(e: Enemy, w: World, sec: number): Brain {
  const end = now(e) + sec;
  while (now(e) < end || e.strung) {
    const t = w.toPlayer(e);
    e.face += clamp(angleDiff(e.face, Math.atan2(t.y, t.x) + Math.sin(now(e) * 3) * 0.7), -4 * w.dt, 4 * w.dt);
    yield;
  }
}

/** A mole, short-sighted, between the top and the backing. The stitching is what stops the layers sliding about, so
 *  it is also what stops him. */
export const moleskin: EnemyDef = {
  id: 'moleskin', name: 'Moleskin', about: 'Goes under everything except your stitching.', kind: 'fluff', hp: 24, r: 17, mass: 1.7, speed: 60, weight: 8, contact: 0, cost: 4, loot: 2.2,
  *brain(e, w) {
    if (!e.n['hump']) {
      e.n['hump'] = 1;
      e.n['out'] = 1;
      // The bump: drawn on the cloth, follows him about, and goes when he goes.
      w.hazard({ kind: 'garden-hump', x: e.x, y: e.y, dur: 1e9, dmg: 0, r: 0, owner: e.id, tick: (h) => {
        h.x = h.x2 = e.x;
        h.y = h.y2 = e.y;
        h.data = e.hidden ? Math.min(1, h.data + w.dt * 7) : 0;
        if (e.dead) h.dead = true;
      } });
      yield* wait(e, 0.35);
    }
    while (true) {
      while (e.strung) {
        e.setAnim('up');
        stop(e);
        yield;
      }
      if (!e.hidden) yield* duck(e, w);
      if (!e.hidden) continue;
      // Along between the layers.
      let lx = e.x, ly = e.y, bonk = false, lost = false;
      const wob = w.rng.angle(), from = now(e);
      e.setAnim('under');
      while (true) {
        const p = w.toPlayer(e), t = now(e) - from, s = Math.sin(t * 3.1 + wob) * 0.5 * clamp(p.d / 220, 0, 1);
        go(e, w, p.x - p.y * s, p.y + p.x * s, UNDER * clamp(0.5 + t * 0.8, 0, 1), 5);
        const v = len(e.vx, e.vy) || 1, ux = e.vx / v, uy = e.vy / v;
        const f = fence(w, e.x - ux * 6, e.y - uy * 6, ux * 24, uy * 24, true);
        if (f >= 0 && v > 30) {
          e.x += ux * (f * 24 - 11);
          e.y += uy * (f * 24 - 11);
          bonk = true;
          break;
        }
        if (dist(e.x, e.y, lx, ly) > 25) {
          w.hazard({ kind: 'garden-run', x: lx, y: ly, x2: e.x, y2: e.y, dur: 1.5, dmg: 0, r: 0 });
          lx = e.x;
          ly = e.y;
        }
        if (p.d < 40 && t > 0.5 && w.mayStrike(e, 1)) break;
        if (t > 5 || (e.n['wet'] ?? 0) > w.t - 0.1) {
          lost = true;
          break;
        }
        yield;
      }
      if (bonk) {
        // Straight into the back of your stitching, and up through it with one hand on his head.
        surface(e, w, 'dazed');
        const h = w.thread.touching(e.x, e.y, 26, w.t, 0);
        if (h) {
          w.catch({ ent: e, how: 'snagged', k: h.k, u: h.u, hx: h.x, hy: h.y, t: w.t });
          w.emit({ e: 'snag', ent: e, x: h.x, y: h.y, n: w.thread.beads.length });
        }
        w.emit({ e: 'sfx', id: 'pierce_wood', x: e.x, y: e.y, power: 1.3 });
        w.emit({ e: 'slam', x: e.x, y: e.y, power: 120 });
        yield* wait(e, 2.0);
        continue;
      }
      if (lost) {
        // Comes up for air, nowhere near anything.
        surface(e, w, 'up');
        w.emit({ e: 'slam', x: e.x, y: e.y, power: 80 });
        yield* look(e, w, 1.9);
        continue;
      }
      // Underneath you. The cloth starts to lift.
      stop(e);
      e.setAnim('heave');
      if (!(yield* windUp(e, w, w.chalkCircle(e.id, e.x, e.y, HEAVE, 0.66), 0.66))) {
        surface(e, w, 'up');
        yield* look(e, w, 1.2);
        continue;
      }
      surface(e, w, 'up');
      w.emit({ e: 'strike', x: e.x, y: e.y, kind: 'slam', r: HEAVE });
      const q = w.player;
      if (dist(q.x, q.y, e.x, e.y) < HEAVE + q.r * 0.5) w.hurt(1, e.x, e.y);
      for (const o of w.enemies) if (o !== e && !o.dead && !o.hidden && !o.strung && !o.boss && dist(o.x, o.y, e.x, e.y) < HEAVE + o.r) {
        const d = dist(o.x, o.y, e.x, e.y) || 1;
        o.kx += ((o.x - e.x) / d) * 260;
        o.ky += ((o.y - e.y) / d) * 260;
        o.stun = Math.max(o.stun, 0.4);
      }
      yield* look(e, w, 1.7);
    }
  },
  onLand: (e) => {
    // Pulled out by the roots.
    e.n['out'] = 1;
  },
};

// ------------------------------------------------------------------ Dandelion Clock

/** One seed and its parachute. Worth almost nothing, and it counts just the same. */
export const seed: EnemyDef = {
  id: 'seed', name: 'Dandelion Seed', about: 'Weighs nothing. Counts the same as anybody.', kind: 'wing', hp: 6, r: 11, mass: 0.15, speed: 30, weight: 1, contact: 0, cost: 1, loot: 0, flying: true, thread: 'catch',
  *brain(e, w) {
    const ph = w.rng.angle(), life = w.rng.range(6.5, 8.5);
    e.setAnim('float');
    while (now(e) < life) {
      const t = now(e), wx = w.n['windX'] ?? 0.8, wy = w.n['windY'] ?? 0.3, wet = e.chill > 0 ? 0 : 1;
      // Downwind is a good place to have laid a line.
      const blow = 24 + 120 * (w.n['gust'] ?? 0);
      e.vx = (wx * blow + Math.cos(t * 1.7 + ph) * 16) * wet;
      e.vy = (wy * blow + Math.sin(t * 2.3 + ph) * 12) * wet;
      e.n['fall'] = clamp((t - life + 1.4) / 1.4, 0, 1);
      yield;
    }
    // What lands and is not swept up becomes Lint. This is where Lint comes from.
    stop(e);
    e.setAnim('landed');
    yield* wait(e, 0.5);
    while (e.strung) yield;
    if (w.rng.chance(0.34) && w.enemies.length < 14) w.spawn('lint', e.x, e.y, { emerge: 0.5 });
    e.dead = true;
  },
};

const SEEDS = 5;

/** All at once, and most of it the way the needle was going. */
const blow = (e: Enemy, w: World): void => {
  if ((e.n['grow'] ?? 0) < 1 || w.cleared) return;
  e.n['grow'] = 0;
  e.n['bald'] = 1;
  const p = w.player, by = p.state === 'lunge' && p.hits.has(e.id), a0 = by ? Math.atan2(p.ldy, p.ldx) : w.rng.angle();
  w.emit({ e: 'sfx', id: 'puff', x: e.x, y: e.y, power: 1 });
  w.hazard({ kind: 'garden-poof', x: e.x, y: e.y, dur: 0.5, dmg: 0, r: 0 });
  // Drawn out along your line and only a little to either side, so the way back is the harvest.
  const cx = Math.cos(a0), cy = Math.sin(a0);
  for (let i = 0; i < SEEDS; i++) {
    const a = (i / SEEDS) * 6.283 + w.rng.spread(0.25), v = w.rng.range(300, 540), u = Math.cos(a) * v * (by ? 1.3 : 1), o = Math.sin(a) * v * (by ? 0.55 : 1);
    const f = w.spawn('seed', e.x + Math.cos(a0 + a) * 10, e.y + Math.sin(a0 + a) * 8 - 4);
    f.kx = cx * u - cy * o;
    f.ky = cy * u + cx * o;
    // The needle takes a couple with it. The rest have to be gone back for.
    if (by && i > 1) p.hits.add(f.id);
  }
  e.setAnim('bald');
};

/** Tells the time by losing its hair. */
export const dandelion: EnemyDef = {
  id: 'dandelion', name: 'Dandelion Clock', about: 'Go through it once, then go back for the rest.', kind: 'fluff', hp: 10, r: 15, mass: 0.7, speed: 78, weight: 3, contact: 0, cost: 2, loot: 0.5,
  *brain(e, w) {
    const n = e.n;
    // Only what a tear throws out has to go looking for somewhere to stand. Any other has been here for years.
    if (!e.tear && !n['planted']) n['planted'] = n['grow'] = 1;
    if (!n['planted']) {
      // Up on its roots, on tiptoe, looking for somewhere nice.
      e.setAnim('walk');
      const a = w.rng.angle(), end = now(e) + w.rng.range(0.9, 1.5);
      while (now(e) < end) {
        const p = w.toPlayer(e);
        go(e, w, Math.cos(a) - p.x * 0.3, Math.sin(a) - p.y * 0.3, e.def.speed);
        yield;
      }
      n['planted'] = 1;
    }
    stop(e);
    e.mass = 40;
    while (true) {
      if (n['bald']) {
        // Nobody look.
        e.setAnim('bald');
        const back = now(e) + 9, wet = n['wet'] ?? 0;
        while (now(e) < back && (n['wet'] ?? 0) <= wet) yield;
        while (e.strung) yield;
        // Watering helps. It always does.
        if ((n['wet'] ?? 0) > wet) n['grow'] = 0.75;
        n['bald'] = 0;
      }
      e.setAnim('grow');
      while ((n['grow'] ?? 0) < 1 && !n['bald']) {
        n['grow'] = Math.min(1, (n['grow'] ?? 0) + w.dt / 2.2);
        yield;
      }
      e.setAnim('full');
      if (n['tame']) {
        while (!n['bald']) yield;
        continue;
      }
      // Tick. Tock.
      const till = now(e) + 6.5;
      let tick = now(e) + 2.5;
      while (now(e) < till && !n['bald']) {
        if (now(e) > tick) {
          tick += clamp((till - now(e)) * 0.2, 0.22, 0.8);
          n['tock'] = now(e);
          w.emit({ e: 'sfx', id: 'clock', x: e.x, y: e.y, power: 1.6 });
        }
        yield;
      }
      // Holds it in while there is plenty in the air already.
      while (!n['bald'] && w.enemies.filter((q) => q.def.id === 'seed').length > 8) yield;
      if (n['bald']) continue;
      e.setAnim('sneeze');
      yield* wait(e, 0.55);
      if (!n['bald']) blow(e, w);
    }
  },
  onTick: (e) => {
    if (e.n['planted'] && !e.strung) e.kx = e.ky = 0;
  },
  onHurt: (e, w) => blow(e, w),
};

export const GARDEN_MORE: EnemyDef[] = [bobble, hatpin, moleskin, dandelion, seed];
