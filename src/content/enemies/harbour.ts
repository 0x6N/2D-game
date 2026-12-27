// The Harbour's creatures. Everyone down here has a line of their own, or designs on yours.
import type { Enemy, EnemyDef, Prop, PropDef } from '../../sim/ents.ts';
import type { Brain, Ent } from '../../sim/types.ts';
import type { World } from '../../sim/world.ts';
import type { Bead } from '../../sim/thread.ts';
import { type Stroke, newStroke, pieces, strokeLength } from '../../sim/patterns.ts';
import { clock, facePlayer, go, stop, wait, wander } from '../../sim/brain.ts';
import { TAU, angleDiff, clamp, damp, dampAngle, dist, len, lerp, segDist2, segIntersect, segT } from '../../core/math.ts';

// ------------------------------------------------------------------ shared

/** Its place on the live thread, if it has one. (It may also be hanging on one that has been dropped.) */
const beadOf = (w: World, e: Ent): Bead | undefined => w.thread.beads.find((b) => b.ent === e);

/** Waits in the world's time rather than the creature's: for things that go on at full speed on a thread. */
function* pause(w: World, sec: number): Brain {
  const end = w.t + sec;
  while (w.t < end) yield;
}

/** The point `u` along a stroke, bends and all. */
const along = (s: Stroke, u: number): { x: number; y: number } => {
  let x = s.x0, y = s.y0;
  pieces(s, (ax, ay, bx, by, at) => {
    if (at > 0 && u < at) return;
    const k = clamp((u - at) / (dist(ax, ay, bx, by) || 1), 0, 1);
    x = ax + (bx - ax) * k;
    y = ay + (by - ay) * k;
  });
  return { x, y };
};

/** What going through something new earns: the pin back, once a lunge. */
const refund = (w: World): void => {
  const p = w.player;
  if (p.refunded) return;
  p.refunded = true;
  p.flow++;
  if (p.charges < w.stats.pins) p.charges++;
};

const loose = (q: Enemy): boolean => !q.dead && !q.hidden && !q.yank && !q.boss && q.emerge <= 0;

/** Lobs a newly made creature from A to B. */
const lob = (e: Enemy, x1: number, y1: number, dur = 0.5): void => {
  e.emerge = dur;
  e.toss = { x0: e.x, y0: e.y, x1, y1, dur };
};

/** How far the tide carries each of them, against 1 for something that weighs nothing much. Whoever is not listed goes by weight. */
export const DRIFT: Record<string, number> = { limpet: 0, sprat: 1.15, conger: 0, 'conger-hump': 0, doily: 1.25, angler: 0.4, 'hermit-bare': 1.2, mooring: 0.35 };

// ------------------------------------------------------------------ limpet

/** How far it has to climb to be as fat as it will get. */
const FAT = 420;
/** Seconds it rears for, and how far it can reach. */
const REAR = 0.58;
const nipReach = (e: Enemy): number => 34 + e.r * 0.4;

const snap = (e: Enemy, w: World, x: number, y: number): void => {
  e.setAnim('nip');
  w.emit({ e: 'sfx', id: 'snip', x: e.x, y: e.y, power: 0.5 });
  if (dist(w.player.x, w.player.y, x, y) < nipReach(e) + w.player.r * 0.5) w.hurt(1, x, y);
};

/** On the cloth: it rears, and then all of it arrives at once. */
function* nip(e: Enemy, w: World): Brain {
  stop(e);
  facePlayer(e, w, 60);
  e.setAnim('rear');
  const p = w.toPlayer(e), k = Math.min(112, p.d), q = w.freeSpot(e.x + p.x * k, e.y + p.y * k, e.r), x = q.x, y = q.y;
  w.chalkCircle(e.id, x, y, nipReach(e), REAR + 0.12);
  const end = clock(e) + REAR, x0 = e.x, y0 = e.y;
  while (clock(e) < end) {
    if (e.strung) return void w.dropChalk(e.id);
    yield;
  }
  e.setAnim('leap');
  for (let t = 0; t < 0.12; t += w.dt) {
    if (e.strung) return void w.dropChalk(e.id);
    const u = Math.min(1, (t + w.dt) / 0.12);
    e.x = lerp(x0, x, u);
    e.y = lerp(y0, y, u);
    yield;
  }
  snap(e, w, x, y);
  yield* wait(e, 0.16);
  e.setAnim('shut');
  yield* wait(e, 1);
}

/** Limpet: your thread is bait. It climbs aboard by itself, comes toward you, and gets fatter with every inch. */
export const limpet: EnemyDef = {
  id: 'limpet', name: 'Limpet', kind: 'button', hp: 7, r: 12, mass: 0.7, speed: 100, weight: 3, contact: 1, cost: 1, loot: 0.6,
  /** Along the thread, stitch by stitch, toward whoever is holding it. One you have put a needle through stays where you put it. */
  onHeld(e, w, _held, dt) {
    const n = e.n, p = w.player, th = w.thread, b = beadOf(w, e);
    if (!b || e.stun > 0) return;
    if (b.how !== 'snagged') return e.setAnim('stuck');
    if (n['bite']) {
      // Got to the end of the line. You are the end of the line.
      const t = w.t - n['bite'];
      if (t < REAR) return;
      if (e.anim === 'rear') return snap(e, w, e.x, e.y);
      if (t > REAR + 0.16) e.setAnim('shut');
      if (t > REAR + 1) n['bite'] = 0;
      return;
    }
    const s = th.strokes[b.k];
    if (!s) return;
    // They queue. They are not animals.
    if (th.beads.some((q) => q !== b && q.how === 'snagged' && q.ent.species === 'limpet' && (q.k > b.k || (q.k === b.k && q.u > b.u)) && dist(q.ent.x, q.ent.y, e.x, e.y) < (q.ent.r + e.r) * 0.8)) return e.setAnim('queue');
    const last = th.strokes.length - (th.drawing ? 2 : 1), nx = b.k < last ? th.strokes[b.k + 1] : undefined;
    const L = strokeLength(s), gap = nx ? dist(s.x1, s.y1, nx.x0, nx.y0) : 0;
    e.setAnim('climb');
    if (b.u >= L && !nx && dist(e.x, e.y, p.x, p.y) < 46) {
      if (p.state !== 'free') return;
      facePlayer(e, w, 60);
      e.setAnim('rear');
      n['bite'] = w.t;
      w.chalkCircle(e.id, e.x, e.y, nipReach(e), REAR);
      return;
    }
    const step = 112 * dt * (b.u > L && nx ? 2.6 : 1), f = Math.min(1, (n['fat'] ?? 0) + step / FAT);
    b.u += step;
    n['fat'] = f;
    e.weight = 3 + Math.round(f * 6);
    e.scale = 1 + f * 0.45;
    e.r = e.def.r * (1 + f * 0.3);
    let x = e.x, y = e.y;
    if (b.u <= L) ({ x, y } = along(s, b.u));
    else if (nx) {
      // The next stitch along: over the top, while the thread goes under.
      const g = (b.u - L) / Math.max(1, gap);
      if (g >= 1) {
        b.k++;
        b.u = 0;
        th.sort();
        x = nx.x0;
        y = nx.y0;
      } else {
        x = lerp(s.x1, nx.x0, g);
        y = lerp(s.y1, nx.y0, g);
      }
    } else if (p.state === 'free') {
      const d = dist(e.x, e.y, p.x, p.y) || 1, m = 104 * dt;
      x = e.x + ((p.x - e.x) / d) * m;
      y = e.y + ((p.y - e.y) / d) * m;
    }
    const d = dist(x, y, e.x, e.y), m = Math.min(d, 300 * dt);
    if (d > 0.01) {
      e.face = Math.atan2(y - e.y, x - e.x);
      e.x += ((x - e.x) / d) * m;
      e.y += ((y - e.y) / d) * m;
    }
    b.hx = e.x;
    b.hy = e.y;
  },
  *brain(e, w) {
    let look = 0, bait: { x: number; y: number } | null = null;
    while (true) {
      if (e.strung) {
        stop(e);
        if (!beadOf(w, e)) e.setAnim('stuck');
        yield;
        continue;
      }
      e.n['bite'] = 0;
      look -= w.dt;
      if (look <= 0) {
        look = 0.12;
        bait = w.thread.touching(e.x, e.y, 480, w.t, 0.2);
      }
      const p = w.toPlayer(e);
      if (p.d < 136 && w.mayStrike(e, 1)) {
        yield* nip(e, w);
        continue;
      }
      e.setAnim('creep');
      // In heaves: foot, then shell.
      const k = 0.2 + 1.7 * Math.max(0, Math.sin(clock(e) * 7.5 + e.id)), side = p.d < 70 ? 1 : 0;
      if (bait) go(e, w, bait.x - e.x, bait.y - e.y, e.def.speed * k * 1.3, 16);
      else go(e, w, p.x * (1 - side) - p.y * side, p.y * (1 - side) + p.x * side, e.def.speed * k, 16);
      yield;
    }
  },
};

// ------------------------------------------------------------------ sprat

/** How near a line a shoal will come before it turns. */
const SHY = 21;

/** Bends a heading so that it runs along any laid thread it was about to cross. */
const fence = (e: Enemy, w: World, vx: number, vy: number): { x: number; y: number; on: boolean } => {
  const st = w.thread.strokes, n = st.length - (w.thread.drawing ? 1 : 0);
  let bd = SHY * SHY, nx = 0, ny = 0;
  for (let k = 0; k < n; k++) pieces(st[k]!, (ax, ay, bx, by) => {
    const t = segT(e.x, e.y, ax, ay, bx, by), dx = e.x - (ax + (bx - ax) * t), dy = e.y - (ay + (by - ay) * t), d = dx * dx + dy * dy;
    if (d >= bd) return;
    bd = d;
    nx = dx;
    ny = dy;
  });
  const d = len(nx, ny);
  if (d < 0.01) return { x: vx, y: vy, on: false };
  nx /= d;
  ny /= d;
  const into = vx * nx + vy * ny, v = len(vx, vy);
  if (into >= 0) return { x: vx, y: vy, on: true };
  // Keep the pace, lose the direction. Straight at it, they pick the way they were already leaning.
  let tx = vx - nx * into, ty = vy - ny * into;
  const l = len(tx, ty);
  if (l < v * 0.15) {
    const sg = e.id % 2 ? 1 : -1;
    tx = -ny * sg;
    ty = nx * sg;
  } else {
    tx /= l;
    ty /= l;
  }
  const off = (1 - d / SHY) * 0.8;
  return { x: (tx + nx * off) * v, y: (ty + ny * off) * v, on: true };
};

/** Sprat: one of a shoal. They will not cross a line. They turn, all of them, and run along it, whichever side of it you are. */
export const sprat: EnemyDef = {
  id: 'sprat', name: 'Sprat', kind: 'steel', hp: 6, r: 10, mass: 0.35, speed: 122, weight: 3, contact: 1, cost: 1, loot: 0.5,
  *brain(e, w) {
    let hx = Math.cos(e.face), hy = Math.sin(e.face), think = 0, spin = e.id % 7 < 4 ? 1 : -1;
    const steer = (tx: number, ty: number, v: number, grip: number): void => {
      const l = len(tx, ty) || 1, f = fence(e, w, (tx / l) * v, (ty / l) * v), k = 1 - Math.exp(-(f.on ? 22 : grip) * w.dt);
      e.vx += (f.x - e.vx) * k;
      e.vy += (f.y - e.vy) * k;
      if (len(e.vx, e.vy) > 8) e.face = Math.atan2(e.vy, e.vx);
    };
    while (true) {
      if (e.strung) {
        stop(e);
        e.setAnim('held');
        yield;
        continue;
      }
      const p = w.toPlayer(e);
      think -= w.dt;
      if (think <= 0) {
        think = 0.05;
        // Where everyone is, which way everyone is going, and not on top of one another.
        let cx = 0, cy = 0, ax = 0, ay = 0, sx = 0, sy = 0, n = 0, turn = 0;
        for (const q of w.enemies) {
          if (q === e || q.def !== e.def || q.strung || !loose(q)) continue;
          const dx = q.x - e.x, dy = q.y - e.y, d = len(dx, dy);
          if (d > 170 || d < 0.01) continue;
          n++;
          cx += dx;
          cy += dy;
          ax += q.vx;
          ay += q.vy;
          turn += q.n['spin'] ?? 0;
          if (d < 24) {
            sx -= dx / d;
            sy -= dy / d;
          }
        }
        if (n && Math.abs(turn) > 0.5) spin = Math.sign(turn);
        if (e.n['wall']) spin = -spin;
        e.n['spin'] = spin;
        // Round you, and in a bit, and round you.
        const k = clamp((p.d - 130) / 60, -0.8, 1);
        hx = p.x * k - p.y * spin;
        hy = p.y * k + p.x * spin;
        if (n) {
          const l = len(ax, ay) || 1;
          hx += (cx / n) * 0.011 + (ax / l) * 0.9 + sx * 1.1;
          hy += (cy / n) * 0.011 + (ay / l) * 0.9 + sy * 1.1;
        }
        const wob = Math.sin(clock(e) * 5 + e.id) * 0.35;
        [hx, hy] = [hx - hy * wob, hy + hx * wob];
      }
      e.setAnim('swim');
      steer(hx, hy, e.def.speed, 7);
      yield;
      // One of them has an idea, and then they have all had it.
      const T = w.n['dart'] ?? -9;
      if (w.t > T + 2.3 && p.d < 200 && w.mayStrike(e, 1.3)) w.n['dart'] = w.t;
      if (w.t - (w.n['dart'] ?? -9) > 0.05 || w.toPlayer(e).d > 240) continue;
      e.setAnim('flash');
      const end = clock(e) + 0.5;
      while (clock(e) < end && !e.strung) {
        e.vx = damp(e.vx, 0, 9, w.dt);
        e.vy = damp(e.vy, 0, 9, w.dt);
        facePlayer(e, w, 16);
        yield;
      }
      if (e.strung) continue;
      e.setAnim('dart');
      const q = w.toPlayer(e), a = Math.atan2(q.y, q.x) + w.rng.spread(0.16), dx = Math.cos(a), dy = Math.sin(a);
      for (let gone = 0; gone < 250 && !e.strung && !e.n['wall']; gone += 305 * w.dt) {
        steer(dx, dy, 305, 14);
        yield;
      }
      e.setAnim('swim');
      const rest = clock(e) + 0.6;
      while (clock(e) < rest && !e.strung) {
        steer(e.vx || dx, e.vy || dy, e.def.speed * 0.6, 4);
        yield;
      }
    }
  },
};

// ------------------------------------------------------------------ gull

/** Where the thread ends, which is the only part of it a gull can see. */
const tail = (w: World): { x: number; y: number } | null => (w.thread.beads.length ? w.thread.anchor() : null);
const taken = (w: World, by: Enemy): boolean => w.enemies.some((q) => q !== by && !q.dead && (q.n['hold'] ?? 0) > 0);

const lift = (e: Enemy, w: World, to: number, rate = 6): void => void (e.n['alt'] = damp(e.n['alt'] ?? 1, to, rate, w.dt));

/** The heading that gets furthest from her without running out of cloth. */
const away = (e: Enemy, w: World, was: number): number => {
  const p = w.toPlayer(e);
  let best = was, bs = -Infinity;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, c = Math.cos(a), s = Math.sin(a);
    let v = -(c * p.x + s * p.y) + Math.cos(angleDiff(was, a)) * 0.8;
    if (!w.arena.inside(e.x + c * 60, e.y + s * 60, 16)) v -= 3;
    if (!w.arena.inside(e.x + c * 130, e.y + s * 130, 16)) v -= 1.2;
    if (v > bs) {
      bs = v;
      best = a;
    }
  }
  return best;
};

/**
 * He has the end of your thread, and he is off. For as long as he holds it he *is* the end of your thread: more of it pays out behind
 * him, sweeping the floor as it goes, and a pull brings the whole lot down on his head.
 */
function* legIt(e: Enemy, w: World): Brain {
  const th = w.thread, a = th.anchor();
  if (!a) return;
  const loot = a.kind === 'ent' && a.ent && !a.ent.fixed && a.ent.mass <= 3 ? a.ent : null;
  const s = newStroke(a.x, a.y), k = th.strokes.push(s) - 1;
  th.born.push(w.t);
  const b: Bead = { ent: e, how: 'pierced', k, u: 2, hx: e.x, hy: e.y, t: w.t }, end = { ent: e, k, u: 2, ox: 0, oy: 0 };
  w.catch(b);
  const lb = loot ? beadOf(w, loot) : undefined;
  if (lb) {
    lb.k = k;
    lb.u = 1;
  }
  th.sort();
  th.ends = [end];
  e.n['hold'] = 1;
  w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
  w.emit({ e: 'sfx', id: 'caw', x: e.x, y: e.y });
  e.setAnim('run');
  let t = 0, turn = 0, side = Math.cos(e.face) < 0 ? -1 : 1, head = away(e, w, e.face);
  const stay = e.elite ? 3.4 : 2.5;
  // The moment she lays another stitch the end is somewhere else, and he has only got hold of a middle.
  const mine = (): boolean => w.thread === th && e.strung > 0 && th.strokes[th.strokes.length - 1] === s;
  while (mine() && t < stay) {
    t += w.dt;
    turn -= w.dt;
    if (turn <= 0) {
      turn = 0.09;
      head = away(e, w, head);
    }
    e.face = dampAngle(e.face, head, 14, w.dt);
    const v = (200 - (e.n['fat'] ?? 0) * 24) / w.stats.strungSlow;
    e.vx = Math.cos(e.face) * v;
    e.vy = Math.sin(e.face) * v;
    lift(e, w, 0, 12);
    b.hx = s.x1 = e.x;
    b.hy = s.y1 = e.y;
    end.u = b.u = strokeLength(s) + 2;
    if (lb && !loot!.dead && !loot!.yank) {
      // In his beak, which is always to one side: he is drawn in profile, and thinks of himself that way.
      side = damp(side, Math.cos(e.face) < 0 ? -1 : 1, 18, w.dt);
      lb.u = b.u - 1;
      loot!.x = lb.hx = e.x + side * (e.r + 23);
      loot!.y = lb.hy = e.y + Math.sin(e.face) * 6 + 2;
      if (loot!.etype === 'enemy') (loot as Enemy).stun = Math.max((loot as Enemy).stun, 0.2);
    }
    yield;
  }
  stop(e);
  if (!mine()) return void (e.n['hold'] = 0);
  // Nobody has stopped him. Down it goes; last chance.
  e.setAnim('gulp');
  const last = w.t + 0.55;
  while (w.t < last && mine()) yield;
  e.n['hold'] = 0;
  if (!mine()) return;
  // He lets go, and the extra thread goes slack, with anything it had picked up.
  for (const q of th.beads) if (q.k === th.strokes.length - 1) {
    q.ent.strung = 0;
    if (q.ent.etype === 'enemy') (q.ent as Enemy).n['free'] = w.t + (q === b ? 1.4 : 0.5);
  }
  th.beads = th.beads.filter((q) => q.k !== th.strokes.length - 1);
  th.strokes.pop();
  th.born.pop();
  th.ends = [];
  if (lb && !loot!.dead) {
    loot!.dead = true;
    w.emit({ e: 'sfx', id: 'sewn', x: e.x, y: e.y });
    if (loot!.etype === 'enemy') e.n['swag'] = (e.n['swag'] ?? 0) + (loot as Enemy).def.loot * 2;
    e.n['fat'] = Math.min(3, (e.n['fat'] ?? 0) + 1);
    e.weight += Math.round(loot!.weight * 1.5);
    e.scale += 0.12;
    e.r += 1.6;
    e.maxHp = Math.round(e.maxHp * 1.25);
    e.hp = Math.min(e.maxHp, Math.round(e.hp * 1.25));
  }
  e.setAnim('smug');
  yield* wait(e, 0.7);
}

/** Eyes the end of your thread, says so, and goes for it. */
function* steal(e: Enemy, w: World): Brain {
  stop(e);
  e.setAnim('eye');
  w.emit({ e: 'sfx', id: 'caw', x: e.x, y: e.y, power: 0.8 });
  const q0 = tail(w);
  if (!q0) return;
  const c = w.chalkCircle(e.id, q0.x, q0.y, 27, 0.6), end = clock(e) + 0.6;
  while (clock(e) < end && !e.strung) {
    const q = tail(w);
    if (!q) break;
    c.x = q.x;
    c.y = q.y;
    const dx = q.x - e.x, dy = q.y - e.y, d = len(dx, dy) || 1;
    e.face = Math.atan2(dy, dx);
    const k = d > 150 ? 1 : d < 100 ? -0.6 : 0;
    e.vx = damp(e.vx, (dx / d) * 150 * k, 6, w.dt);
    e.vy = damp(e.vy, (dy / d) * 150 * k, 6, w.dt);
    yield;
  }
  if (e.strung) return;
  e.setAnim('swoop');
  w.emit({ e: 'sfx', id: 'flutter', x: e.x, y: e.y });
  for (let t = 0; t < 0.7; t += w.dt) {
    const q = tail(w);
    if (!q || taken(w, e) || e.strung) break;
    const dx = q.x - e.x, dy = q.y - e.y, d = len(dx, dy) || 1;
    if (d < 20 && !w.thread.drawing) return void (yield* legIt(e, w));
    e.face = Math.atan2(dy, dx);
    e.vx = (dx / d) * Math.min(760, d * 24);
    e.vy = (dy / d) * Math.min(760, d * 24);
    lift(e, w, 0.12, 9);
    yield;
  }
  // Pulled out from under his beak. He meant to do that.
  w.dropChalk(e.id);
  e.setAnim('miss');
  for (let t = 0; t < 0.9; t += w.dt) {
    e.vx = damp(e.vx, 0, 5, w.dt);
    e.vy = damp(e.vy, 0, 5, w.dt);
    lift(e, w, 0, 12);
    yield;
  }
}

/** Nothing worth stealing? Then he has an opinion, and it is coming down. */
function* opine(e: Enemy, w: World): Brain {
  e.setAnim('over');
  for (let t = 0; t < 1.1 && !e.strung; t += w.dt) {
    const p = w.toPlayer(e);
    if (p.d < 46) break;
    go(e, w, p.x, p.y, 330, 7);
    lift(e, w, 1);
    yield;
  }
  if (e.strung || w.toPlayer(e).d > 150) return;
  const x = w.player.x + w.player.vx * 0.12, y = w.player.y + w.player.vy * 0.12;
  w.chalkCircle(e.id, x, y, 32, 0.64);
  w.emit({ e: 'sfx', id: 'caw', x: e.x, y: e.y, power: 0.6 });
  e.setAnim('drop');
  w.hazard({
    kind: 'opinion', x, y, r: 32, dur: 5, dmg: 0, owner: e.id, data: 0.64,
    tick: (h, ww) => {
      if (h.data <= 0 || h.t < h.data) return;
      h.data = 0;
      ww.emit({ e: 'sfx', id: 'puff', x: h.x, y: h.y });
      if (dist(ww.player.x, ww.player.y, h.x, h.y) < h.r + ww.player.r * 0.4) ww.hurt(1, h.x, h.y);
    },
  });
  const a = w.rng.angle(), end = clock(e) + 0.9;
  while (clock(e) < end && !e.strung) {
    go(e, w, Math.cos(a), Math.sin(a), 240, 5);
    lift(e, w, 1);
    yield;
  }
}

/** Gull: takes hold of the end of your thread and runs. Whoever has the end gets everything that is on it. */
export const gull: EnemyDef = {
  id: 'gull', name: 'Herring Gull', kind: 'wing', hp: 18, r: 15, mass: 0.9, speed: 165, weight: 6, contact: 0, cost: 3, loot: 1.5, flying: true,
  *brain(e, w) {
    const ph = w.rng.angle();
    let dir = w.rng.chance(0.5) ? 1 : -1;
    const temptation = (): boolean => w.thread.beads.length >= 2 && !w.thread.drawing && !taken(w, e);
    while (true) {
      e.n['hold'] = 0;
      if (e.strung) {
        // On the thread and not by choice.
        e.setAnim('flap');
        stop(e);
        lift(e, w, 0.2);
        yield;
        continue;
      }
      e.setAnim('soar');
      const t0 = clock(e), end = t0 + w.rng.range(0.7, 1.5);
      while (clock(e) < end && !e.strung) {
        if (clock(e) > t0 + 0.3 && temptation()) break;
        const p = w.toPlayer(e), k = clamp((p.d - 195) / 70, -1, 1), t = clock(e);
        go(e, w, p.x * k - p.y * dir + Math.cos(t * 2 + ph) * 0.3, p.y * k + p.x * dir + Math.sin(t * 2.6 + ph) * 0.3, e.def.speed, 4);
        if (e.n['wall']) dir = -dir;
        lift(e, w, 1);
        yield;
      }
      if (e.strung) continue;
      if (temptation()) {
        yield* steal(e, w);
        continue;
      }
      // Buttons, then.
      let k = null as (typeof w.pickups)[number] | null, kd = 420;
      for (const q of w.pickups) {
        const d = dist(q.x, q.y, e.x, e.y);
        if (!q.dead && q.kind === 'button' && q.t > 0.5 && d < kd && dist(q.x, q.y, w.player.x, w.player.y) > 120) {
          k = q;
          kd = d;
        }
      }
      if (k) {
        e.setAnim('swoop');
        for (let t = 0; t < 1.4 && !k.dead && !e.strung; t += w.dt) {
          const dx = k.x - e.x, dy = k.y - e.y, d = len(dx, dy) || 1;
          if (d < 16) {
            stop(e);
            e.setAnim('peck');
            yield* wait(e, 0.3);
            if (!k.dead && dist(k.x, k.y, e.x, e.y) < 30) {
              k.dead = true;
              e.n['swag'] = (e.n['swag'] ?? 0) + k.value * 1.5;
              w.emit({ e: 'sfx', id: 'button', x: e.x, y: e.y, power: 0.7 });
            }
            break;
          }
          go(e, w, dx, dy, 300, 8);
          lift(e, w, 0, 5);
          yield;
        }
        yield* wait(e, 0.35);
        continue;
      }
      if (w.rng.chance(0.72) && w.mayStrike(e, 1.6)) {
        yield* opine(e, w);
        continue;
      }
      // Lands, and looks at you. He can wait.
      e.setAnim('strut');
      const til = clock(e) + w.rng.range(0.8, 1.6);
      while (clock(e) < til && !e.strung && !temptation()) {
        const p = w.toPlayer(e), s = Math.max(0, Math.sin(clock(e) * 5.5 + ph)), k2 = p.d > 190 ? 1 : p.d < 130 ? -1 : 0;
        go(e, w, p.x * k2 - p.y * dir * 0.6, p.y * k2 + p.x * dir * 0.6, 90 * s, 12);
        facePlayer(e, w, 12);
        lift(e, w, 0, 5);
        yield;
      }
    }
  },
  onTick(e, w) {
    // With his feet on the cloth he trips over a laid thread like anybody else.
    if (e.strung || e.yank || (e.n['alt'] ?? 1) > 0.3 || (e.n['free'] ?? 0) > w.t) return;
    const h = w.thread.touching(e.x, e.y, e.r * 0.45 + w.stats.snagRadius, w.t, 0.09);
    if (!h) return;
    w.catch({ ent: e, how: 'snagged', k: h.k, u: h.u, hx: h.x, hy: h.y, t: w.t });
    e.stun = Math.max(e.stun, 0.35);
    w.emit({ e: 'snag', ent: e, x: h.x, y: h.y, n: w.thread.beads.length });
  },
  onDeath(e, w) {
    if (e.n['swag']) w.dropButtons(e.x, e.y, e.n['swag']);
  },
};

// ------------------------------------------------------------------ angler

const REACH = 330;

/** What is on his hook: a creature, a crate. (You are -1.) */
const hooked = (e: Enemy, w: World): Enemy | Prop | null => {
  const id = e.n['got'] ?? 0;
  if (id <= 0) return null;
  return w.enemies.find((q) => q.id === id && !q.dead) ?? w.props.find((q) => q.id === id && !q.dead) ?? null;
};

/** The hook moves from A to B: does anything take it? */
const bite = (e: Enemy, w: World, ax: number, ay: number, bx: number, by: number): boolean => {
  const p = w.player;
  if (p.state === 'free' && p.iframes <= 0 && segDist2(p.x, p.y, ax, ay, bx, by) < 17 * 17) {
    e.n['got'] = -1;
    w.emit({ e: 'sfx', id: 'pierce', x: p.x, y: p.y });
    return true;
  }
  for (const q of w.enemies) {
    if (q === e || !loose(q) || q.strung || q.fixed || q.def.flying || segDist2(q.x, q.y, ax, ay, bx, by) > (q.r * 0.75 + 5) ** 2) continue;
    e.n['got'] = q.id;
    q.stun = Math.max(q.stun, 0.4);
    return true;
  }
  for (const q of w.props) {
    if (q.dead || q.fixed || q.yank || q.strung || segDist2(q.x, q.y, ax, ay, bx, by) > (q.r * 0.8 + 5) ** 2) continue;
    e.n['got'] = q.id;
    q.wobble = 1;
    q.wobbleA = Math.atan2(by - ay, bx - ax);
    return true;
  }
  return false;
};

function* cast(e: Enemy, w: World): Brain {
  const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), cx = Math.cos(a), cy = Math.sin(a), n = e.n;
  stop(e);
  e.face = a;
  e.setAnim('cast');
  w.chalkLine(e.id, e.x, e.y, e.x + cx * REACH, e.y + cy * REACH, 22, 0.68);
  const end = clock(e) + 0.68;
  while (clock(e) < end) {
    if (e.strung) return void w.dropChalk(e.id);
    yield;
  }
  e.setAnim('throw');
  w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y, power: 0.7 });
  n['got'] = 0;
  n['out'] = 1;
  const ox = e.x, oy = e.y;
  for (let r = 24; r < REACH && !e.strung;) {
    const x0 = ox + cx * r, y0 = oy + cy * r;
    r = Math.min(REACH, r + 1150 * w.dt);
    n['hx'] = ox + cx * r;
    n['hy'] = oy + cy * r;
    if (bite(e, w, x0, y0, n['hx'], n['hy'])) break;
    yield;
  }
  if (e.strung) return;
  if (!n['got']) {
    // Nothing. It lies there. He has all day.
    n['out'] = 2;
    e.setAnim('wait');
    for (const til = clock(e) + 1.05; clock(e) < til;) {
      if (e.strung) return;
      yield;
    }
  }
  n['out'] = 3;
  e.setAnim('reel');
  if (n['got'] === -1) {
    let t = 0;
    while (!e.strung) {
      const q = w.player, dx = e.x - q.x, dy = e.y - q.y, d = len(dx, dy) || 1;
      if (q.state === 'dead' || w.cleared) break;
      t += w.dt;
      n['hx'] = q.x;
      n['hy'] = q.y;
      n['pull'] = t;
      e.face = Math.atan2(-dy, -dx);
      if (d > 44 && q.state === 'free') {
        q.x += (dx / d) * 400 * w.dt;
        q.y += (dy / d) * 400 * w.dt;
      }
      if (d <= 52 && t > 0.5) {
        e.setAnim('bonk');
        w.emit({ e: 'strike', x: q.x, y: q.y, kind: 'bonk', r: 42 });
        w.hurt(1, e.x, e.y);
        break;
      }
      yield;
    }
  } else {
    const q = hooked(e, w);
    let from = dist(n['hx']!, n['hy']!, e.x, e.y);
    while (!e.strung && from > (q ? 46 : 22)) {
      if (q && (q.dead || q.yank || q.strung)) break;
      from -= (q ? 420 : 760) * w.dt;
      n['hx'] = e.x + cx * from;
      n['hy'] = e.y + cy * from;
      if (q) {
        q.x = n['hx'];
        q.y = n['hy'];
        if (q.etype === 'enemy') q.stun = Math.max(q.stun, 0.9);
      }
      yield;
    }
    if (q && !e.strung) e.setAnim('huh');
  }
  if (e.strung) return;
  n['out'] = 0;
  n['got'] = 0;
  yield* wait(e, 0.35);
  if (e.anim !== 'huh') e.setAnim('rest');
  yield* wait(e, 0.75);
}

/** Angler: does to you what you do to everyone else. But a line has two ends: cross his and it is him that is caught. */
export const angler: EnemyDef = {
  id: 'angler', name: 'Angler', kind: 'fluff', hp: 22, r: 17, mass: 1.5, speed: 74, weight: 8, contact: 1, cost: 4, loot: 2,
  *brain(e, w) {
    e.n['out'] = e.n['got'] = 0;
    while (true) {
      if (e.strung) {
        e.setAnim('held');
        stop(e);
        yield;
        continue;
      }
      e.n['out'] = e.n['got'] = 0;
      e.setAnim('walk');
      const end = clock(e) + w.rng.range(0.4, 1.1), side = w.rng.chance(0.5) ? 1 : -1;
      while (clock(e) < end && !e.strung) {
        const p = w.toPlayer(e), k = p.d > 280 ? 1 : p.d < 185 ? -1 : 0;
        go(e, w, p.x * k - p.y * side * 0.5, p.y * k + p.x * side * 0.5, e.def.speed * (k < 0 ? 1.25 : 1));
        facePlayer(e, w, 8);
        yield;
      }
      if (!e.strung && w.mayStrike(e, 1.6)) yield* cast(e, w);
    }
  },
  onTick(e, w) {
    const n = e.n, p = w.player, th = w.thread;
    if (e.strung) {
      const b = beadOf(w, e);
      if (b && !n['held']) {
        // His line is on your thread, and so is whatever was on his line.
        const q = hooked(e, w);
        if (q && !q.strung && !q.yank) {
          w.catch({ ent: q, how: 'snagged', k: b.k, u: b.u - 1, hx: q.x, hy: q.y, t: w.t });
          w.emit({ e: 'snag', ent: q, x: q.x, y: q.y, n: th.beads.length });
        }
      }
      n['held'] = 1;
      if (b && n['tow']) {
        // He will not let go of the rod, so he comes along the line to where you crossed it.
        const dx = n['tx']! - e.x, dy = n['ty']! - e.y, d = len(dx, dy), m = 640 * w.dt;
        if (d <= m + 6) n['tow'] = n['out'] = 0;
        else {
          e.x += (dx / d) * m;
          e.y += (dy / d) * m;
        }
        b.hx = e.x;
        b.hy = e.y;
      }
      return;
    }
    n['held'] = n['tow'] = 0;
    if (!n['out'] || p.state !== 'lunge' || th.empty) return;
    const onMe = n['got'] === -1, h = onMe ? null : segIntersect(p.px, p.py, p.x, p.y, e.x, e.y, n['hx']!, n['hy']!);
    if (!h && !onMe) return;
    n['tx'] = onMe ? p.px : p.px + (p.x - p.px) * h!.t;
    n['ty'] = onMe ? p.py : p.py + (p.y - p.py) * h!.t;
    n['tow'] = 1;
    if (onMe) n['got'] = 0;
    // As good as going through him: he is what this lunge went through.
    const s = th.strokes[th.strokes.length - 1]!, u = th.drawn;
    w.catch({ ent: e, how: 'pierced', k: th.strokes.length - 1, u, hx: e.x, hy: e.y, t: w.t });
    th.touch(e, u, 0, 0);
    s.loaded = true;
    s.hits++;
    refund(w);
    p.hits.add(e.id);
    w.emit({ e: 'pierce', ent: e, x: n['tx'], y: n['ty'], dx: p.ldx, dy: p.ldy, n: th.beads.length, again: false });
    w.emit({ e: 'twang', x: n['tx'], y: n['ty'], r: 44 });
    w.freeze(0.03);
  },
  onLand: (e) => void (e.n['out'] = e.n['got'] = e.n['tow'] = 0),
};

// ------------------------------------------------------------------ doily

const STING = 104;

/** A needle does not go through lace. It goes in one hole and comes out of another, somewhere else. */
const turn = (e: Enemy, w: World): void => {
  const p = w.player, th = w.thread;
  if (p.state !== 'lunge' || p.hooked) return;
  const ox = e.x - p.x, oy = e.y - p.y, R = e.r + w.stats.pierceRadius, a = Math.atan2(p.ldy, p.ldx);
  const off = clamp((p.ldx * oy - p.ldy * ox) / R, -1, 1);
  // Square on turns you a full right angle and more; a clip only nudges you.
  const bend = lerp(1.85, 0.75, Math.abs(off));
  const spots: { x: number; y: number; r: number }[] = [];
  for (const q of w.enemies) if (q !== e && loose(q) && !p.hits.has(q.id) && beadOf(w, q)?.how !== 'pierced') spots.push({ x: q.x, y: q.y, r: q.r + 8 });
  for (const t of w.tears) if (t.open && !t.dead && !t.mending) t.eyelets.forEach((v, i) => void (!v && spots.push({ ...t.eyeletPos(i), r: 16 })));
  /** The best line out, near enough that way: the one that threads the most. She may be lace, but she has taste. */
  const aim = (way: number): { a: number; s: number } => {
    let best = { a: way, s: 0 };
    for (const q of spots) {
      const d = dist(p.x, p.y, q.x, q.y), t = Math.atan2(q.y - p.y, q.x - p.x), da = Math.abs(angleDiff(way, t));
      if (d < 40 || d > 265 || da > 0.62) continue;
      let n = 0;
      for (const o of spots) if (segDist2(o.x, o.y, p.x, p.y, p.x + Math.cos(t) * 235, p.y + Math.sin(t) * 235) < o.r * o.r) n++;
      const v = n - da * 0.7 - d * 0.0008;
      if (v > best.s) best = { a: t, s: v };
    }
    return best;
  };
  const near = off >= 0 ? -1 : 1, one = aim(a + bend * near), two = aim(a - bend * near);
  // Dead centre could go either way, so it goes the better one; and nobody is ever sent off the edge.
  const far = (q: number): number => w.leap(p.x, p.y, Math.cos(q), Math.sin(q), 196);
  let out = Math.abs(off) < 0.3 && two.s > one.s ? two.a : one.a;
  if (far(out) < 80) out = far(two.a) > far(out) ? two.a : out;
  const D = p.lungeGone + Math.max(24, far(out));
  th.corner(p.x, p.y);
  p.ldx = Math.cos(out);
  p.ldy = Math.sin(out);
  p.face = out;
  // Carry on from here as if the lunge had always been this long, without a lurch.
  p.lungeDist = D;
  p.lungeDur = Math.max(0.05, (w.stats.lungeTime * D) / w.stats.lungeDist);
  p.lungeT = (1 - (1 - p.lungeGone / D) ** (1 / 1.7)) * p.lungeDur;
  p.iframes = Math.max(p.iframes, p.lungeDur - p.lungeT + w.stats.iframes);
  e.n['boing'] = w.t;
  e.n['boingA'] = a;
  e.kx = p.ldx * -150;
  e.ky = p.ldy * -150;
  w.freeze(0.035);
  w.emit({ e: 'twang', x: e.x, y: e.y, r: 40 });
};

/** Doily: a jellyfish crocheted for the back of a chair. Lunge at her and you leave by another door. */
export const doily: EnemyDef = {
  id: 'doily', name: 'Doily', kind: 'wing', hp: 20, r: 20, mass: 0.7, speed: 60, weight: 6, contact: 1, cost: 3, loot: 1.5, flying: true,
  *brain(e, w) {
    let bell = w.rng.range(0, 0.8);
    while (true) {
      e.setAnim('swim');
      const end = clock(e) + w.rng.range(1.2, 2);
      while (clock(e) < end) {
        const p = w.toPlayer(e);
        bell -= w.dt;
        if (bell <= 0) {
          // Shuts like an umbrella: one shove, and a long glide.
          bell = 0.95;
          e.n['puls'] = w.t;
          const a = Math.atan2(p.y, p.x) + w.rng.spread(0.7);
          e.vx = Math.cos(a) * 215;
          e.vy = Math.sin(a) * 215;
        }
        e.vx = damp(e.vx, 0, 1.9, w.dt);
        e.vy = damp(e.vy, 0, 1.9, w.dt);
        if (p.d < 135 && !e.strung) break;
        yield;
      }
      if (e.strung || w.toPlayer(e).d > 185 || !w.mayStrike(e, 1)) {
        yield;
        continue;
      }
      e.setAnim('gather');
      const c = w.chalkCircle(e.id, e.x, e.y, STING, 0.76), til = clock(e) + 0.76;
      while (clock(e) < til && !e.strung) {
        // She does not stop for it. The ring comes too.
        const p = w.toPlayer(e), v = 74 * clamp((til - clock(e)) * 5, 0, 1);
        e.vx = damp(e.vx, p.x * v, 6, w.dt);
        e.vy = damp(e.vy, p.y * v, 6, w.dt);
        c.x = e.x;
        c.y = e.y;
        yield;
      }
      stop(e);
      if (e.strung) {
        w.dropChalk(e.id);
        continue;
      }
      e.setAnim('sting');
      w.emit({ e: 'shatter', x: e.x, y: e.y, r: STING });
      if (dist(w.player.x, w.player.y, e.x, e.y) < STING + w.player.r * 0.4) w.hurt(1, e.x, e.y);
      // She is not particular who she stings.
      for (const q of w.enemies) if (q !== e && loose(q) && !q.strung && q.def !== e.def && dist(q.x, q.y, e.x, e.y) < STING + q.r * 0.4) q.stun = Math.max(q.stun, 1.7);
      yield* wait(e, 0.3);
      e.setAnim('limp');
      yield* wait(e, 1.5);
    }
  },
  onStrung: turn,
};

// ------------------------------------------------------------------ conger

const GAP = 40;
const HUMPS = 3;

interface Eel {
  /** Where the head has been, newest first: [x,y,...] every few units. */
  trail: number[];
  humps: Enemy[];
}
const eels = new WeakMap<Enemy, Eel>();

/** Can something swim along the seam from lattice point (i,j) toward (i+di, j+dj)? There must be cloth on both sides. */
const seam = (w: World, i: number, j: number, di: number, dj: number): boolean => {
  const a = w.arena;
  if (di) {
    const c = di > 0 ? i : i - 1;
    return a.isFloor(c, j - 1) && a.isFloor(c, j);
  }
  const r = dj > 0 ? j : j - 1;
  return a.isFloor(i - 1, r) && a.isFloor(i, r);
};
const node = (w: World, i: number, j: number): { x: number; y: number } => ({ x: w.arena.x0 + i * w.arena.cell, y: w.arena.y0 + j * w.arena.cell });
const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

/** The crossing of seams nearest a point that leads somewhere. */
const crossroads = (w: World, x: number, y: number, skip = 0): { i: number; j: number } | null => {
  let best: { i: number; j: number } | null = null, bd = Infinity;
  for (let j = 0; j <= w.arena.rows; j++) for (let i = 0; i <= w.arena.cols; i++) {
    if (!WAYS.some(([di, dj]) => seam(w, i, j, di, dj))) continue;
    const q = node(w, i, j), d = dist(q.x, q.y, x, y);
    if (d < bd && d >= skip) {
      bd = d;
      best = { i, j };
    }
  }
  return best;
};

const alive = (e: Enemy): Enemy[] => (eels.get(e)?.humps ?? []).filter((h) => !h.dead);
const pinned = (e: Enemy): boolean => e.strung > 0 || alive(e).some((h) => h.strung > 0 || h.yank > 0);

/** How many squares of clear seam there are from here, that way. */
const reachOf = (w: World, i: number, j: number, di: number, dj: number): number => {
  let n = 0;
  while (n < 4 && seam(w, i + di * n, j + dj * n, di, dj)) n++;
  return n;
};

/** Somewhere to come up with a clear run at her: a crossing on a seam she happens to be standing near. */
const ambush = (w: World): { i: number; j: number; way: number } | null => {
  const p = w.player;
  let best: { i: number; j: number; way: number } | null = null, bs = -Infinity;
  for (let j = 0; j <= w.arena.rows; j++) for (let i = 0; i <= w.arena.cols; i++) for (let k = 0; k < 4; k++) {
    const [di, dj] = WAYS[k]!;
    if (!seam(w, i, j, di, dj)) continue;
    const q = node(w, i, j), fwd = (p.x - q.x) * di + (p.y - q.y) * dj, off = Math.abs((p.x - q.x) * dj - (p.y - q.y) * di);
    if (off > 40 || fwd < 105 || fwd > 300 || reachOf(w, i, j, di, dj) * w.arena.cell < fwd + 24) continue;
    const v = -Math.abs(fwd - 185) / 120 - off / 50 + w.rng.next() * 0.8;
    if (v > bs) {
      bs = v;
      best = { i, j, way: k };
    }
  }
  return best;
};

/** Under the cloth, along, and up again somewhere better. */
function* dive(e: Enemy, w: World, i: number, j: number): Brain {
  const q = node(w, i, j), eel = eels.get(e)!;
  stop(e);
  e.setAnim('under');
  yield* wait(e, 0.24);
  if (pinned(e)) return;
  e.hidden = true;
  for (const h of alive(e)) h.hidden = true;
  e.x = e.px = q.x;
  e.y = e.py = q.y;
  eel.trail = [q.x, q.y];
  w.chalkCircle(e.id, q.x, q.y, 34, 0.5);
  yield* wait(e, 0.5);
  e.hidden = false;
  e.setAnim('up');
  w.emit({ e: 'slam', x: e.x, y: e.y, power: 260 });
  if (dist(w.player.x, w.player.y, q.x, q.y) < 34 + w.player.r * 0.4) w.hurt(1, q.x, q.y);
  yield* wait(e, 0.22);
}

/** All the way down the seam, whoever is standing on it. */
function* surge(e: Enemy, w: World, di: number, dj: number, run: number): Brain {
  const p = w.player;
  stop(e);
  e.face = Math.atan2(dj, di);
  e.setAnim('sight');
  w.chalkLine(e.id, e.x, e.y, e.x + di * run, e.y + dj * run, 34, 0.66);
  const end = clock(e) + 0.66;
  while (clock(e) < end) {
    if (pinned(e)) return void w.dropChalk(e.id);
    yield;
  }
  e.setAnim('surge');
  w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y });
  for (let gone = 0; gone < run && !pinned(e);) {
    const v = Math.min(640, (run - gone) / w.dt);
    e.vx = di * v;
    e.vy = dj * v;
    gone += v * w.dt;
    for (const q of [e, ...alive(e)]) if (!q.hidden && dist(q.x, q.y, p.x, p.y) < q.r * 0.8 + p.r) w.hurt(1, q.x, q.y);
    yield;
  }
  stop(e);
  if (pinned(e)) return;
  // Stretched out along the seam, blowing. Now.
  e.setAnim('spent');
  yield* wait(e, 1.35);
}

/** Conger: a running stitch with a face. It swims the seams. Go across it and you get a mouthful; go along it and you get the lot. */
export const conger: EnemyDef = {
  id: 'conger', name: 'Conger', kind: 'fluff', hp: 20, r: 15, mass: 1.6, speed: 122, weight: 5, contact: 1, cost: 5, loot: 2,
  *brain(e, w) {
    while (e.strung) yield;
    if (!eels.has(e)) {
      const humps: Enemy[] = [];
      for (let k = 0; k < HUMPS; k++) {
        const h = w.spawn('conger-hump', e.x, e.y);
        h.n['of'] = e.id;
        h.n['slot'] = k + 1;
        h.hidden = true;
        humps.push(h);
      }
      eels.set(e, { trail: [e.x, e.y], humps });
    }
    let at = crossroads(w, e.x, e.y), way = -1, rest = 0;
    if (!at) {
      // Nowhere to swim: a very narrow jetty. It sulks about on foot.
      while (true) yield* wander(e, w, 1);
    }
    const here = (): { x: number; y: number } => node(w, at!.i, at!.j);
    let below = true;
    while (true) {
      if (pinned(e)) {
        e.setAnim('held');
        stop(e);
        yield;
        continue;
      }
      const p = w.player;
      rest -= w.dt;
      if (rest <= 0 && w.mayStrike(e, 2.2)) {
        const q = ambush(w);
        if (q) {
          const [di, dj] = WAYS[q.way]!;
          at = q;
          way = q.way;
          below = false;
          yield* dive(e, w, q.i, q.j);
          if (!pinned(e)) yield* surge(e, w, di, dj, Math.min(360, reachOf(w, q.i, q.j, di, dj) * w.arena.cell));
          rest = w.rng.range(1.4, 2.4);
          at = crossroads(w, e.x, e.y) ?? at;
          continue;
        }
        rest = 0.3;
      }
      if (below || dist(e.x, e.y, here().x, here().y) > 60) {
        // Fresh out of a tear, or thrown across the room: back to the nearest seam.
        at = crossroads(w, e.x, e.y) ?? at;
        way = -1;
        below = false;
        yield* dive(e, w, at.i, at.j);
        continue;
      }
      // Otherwise it goes about, a stitch at a time. Toward her, never straight back.
      let bw = -1, bs = -Infinity;
      for (let k = 0; k < 4; k++) {
        const [di, dj] = WAYS[k]!;
        if (!seam(w, at.i, at.j, di, dj)) continue;
        const d = dist(p.x, p.y, e.x, e.y) || 1;
        const s = ((p.x - e.x) * di + (p.y - e.y) * dj) / d + (k === (way + 2) % 4 && way >= 0 ? -3 : 0) + (k === way ? 0.25 : 0) + w.rng.spread(0.35);
        if (s > bs) {
          bs = s;
          bw = k;
        }
      }
      way = bw;
      const [di, dj] = WAYS[way]!, to = node(w, at.i + di, at.j + dj);
      e.setAnim('swim');
      while (!pinned(e)) {
        const left = (to.x - e.x) * di + (to.y - e.y) * dj;
        if (left <= 1) break;
        e.face = Math.atan2(dj, di);
        const v = Math.min(e.def.speed * (alive(e).length ? 1 : 1.35), left / w.dt);
        e.vx = di * v;
        e.vy = dj * v;
        rest -= w.dt;
        yield;
      }
      if (!pinned(e)) at = crossroads(w, e.x, e.y) ?? at;
    }
  },
  onTick(e, w) {
    const eel = eels.get(e);
    if (!eel || e.hidden || e.yank) return;
    const t = eel.trail;
    if (dist(t[0]!, t[1]!, e.x, e.y) > 60) t.length = 0;
    if (!t.length || dist(t[0]!, t[1]!, e.x, e.y) > 3) {
      t.unshift(e.x, e.y);
      if (t.length > 160) t.length = 160;
    }
    // Every hump keeps its place on the line the head has drawn.
    let k = 0;
    for (const h of alive(e)) {
      k++;
      if (h.strung || h.yank || h.stun > 0) continue;
      let want = k * GAP, x = e.x, y = e.y, found = false, a = h.face;
      for (let i = 0; i + 1 < t.length; i += 2) {
        const d = dist(x, y, t[i]!, t[i + 1]!);
        if (d >= want && d > 0) {
          a = Math.atan2(y - t[i + 1]!, x - t[i]!);
          x += ((t[i]! - x) / d) * want;
          y += ((t[i + 1]! - y) / d) * want;
          found = true;
          break;
        }
        want -= d;
        x = t[i]!;
        y = t[i + 1]!;
      }
      const jump = dist(h.x, h.y, x, y) > 50;
      if (!found) h.hidden = true;
      else {
        if (h.hidden || jump) {
          h.hidden = false;
          h.setAnim('up');
          h.animT = 0;
          h.px = x;
          h.py = y;
        }
        h.x = x;
        h.y = y;
        h.face = a;
      }
      h.vx = h.vy = 0;
    }
  },
  onDeath(e, w) {
    // Without a head the rest of it comes unstitched, one loop after another.
    alive(e).forEach((h, i) => void (h.n['loose'] = w.t + 1.1 + i * 0.16));
  },
};

export const hump: EnemyDef = {
  id: 'conger-hump', name: 'Conger', species: 'conger', kind: 'fluff', hp: 8, r: 13, mass: 0.9, speed: 0, weight: 4, contact: 1, cost: 9, loot: 0.4,
  *brain() {
    while (true) yield;
  },
  onTick(e, w) {
    const l = e.n['loose'] ?? 0;
    if (!l) return;
    if (e.hidden) e.hidden = false;
    e.setAnim('loose');
    if (w.t > l && !e.strung) w.kill(e, 'other');
  },
};

// ------------------------------------------------------------------ hermit

/** A cotton reel with nobody in it. Slides, rolls, hits like a cannonball. */
export const shell: PropDef = { id: 'shell', kind: 'button', r: 17, solid: false, fixed: false, weight: 9, mass: 2.2 };

/** Along the axle, near enough: the only way in. */
const threads = (axle: number, a: number): boolean => Math.abs(Math.cos(angleDiff(axle, a))) > 0.72;

/** How far it is to the edge of the cloth that way. */
const room = (w: World, x: number, y: number, a: number, max: number, r: number): number => {
  let d = 0;
  while (d < max && w.arena.inside(x + Math.cos(a) * (d + 12), y + Math.sin(a) * (d + 12), r)) d += 12;
  return Math.min(d, max);
};

/** Going into a closing tear, the whole household goes. */
const swallowed = (e: Enemy, w: World): boolean => w.tears.some((t) => t.mending && dist(t.x, t.y, e.x, e.y) < t.len / 2 + 50);

/** Hermit: thread goes round a cotton reel or through it. Round it, and he winds you in; you want through. */
export const hermit: EnemyDef = {
  id: 'hermit', name: 'Hermit', kind: 'button', hp: 30, r: 19, mass: 2.6, speed: 92, weight: 10, contact: 1, cost: 5, loot: 2.5, armor: 6, thread: 'over',
  guard: (e, _w, dx, dy) => (threads(e.n['axle'] ?? 0, Math.atan2(dy, dx)) ? 'ok' : 'block'),
  *brain(e, w) {
    const n = e.n;
    n['axle'] ??= Math.atan2(w.toPlayer(e).y, w.toPlayer(e).x) + Math.PI / 2;
    e.guarding = true;
    let dir = w.rng.chance(0.5) ? 1 : -1;
    while (true) {
      e.setAnim('sidle');
      const end = clock(e) + w.rng.range(1.5, 2.5);
      while (clock(e) < end) {
        // Always side on. It is not manners, it is woodwork.
        const p = w.toPlayer(e), to = Math.atan2(p.y, p.x), want = to + Math.PI / 2;
        let da = angleDiff(n['axle'], want);
        if (Math.abs(da) > Math.PI / 2) da = angleDiff(n['axle'], want + Math.PI);
        n['axle'] += clamp(da, -2.1 * w.dt, 2.1 * w.dt);
        const k = clamp((p.d - 190) / 80, -1, 1), s = Math.max(0.15, Math.sin(clock(e) * 9));
        go(e, w, -p.y * dir + p.x * k * 0.8, p.x * dir + p.y * k * 0.8, e.def.speed * s * 1.3, 10);
        if (e.n['wall']) dir = -dir;
        // `face` is the wooden side nearest her: it is what bots and the unwary bounce off.
        e.face = Math.abs(angleDiff(n['axle'] - Math.PI / 2, to)) < Math.PI / 2 ? n['axle'] - Math.PI / 2 : n['axle'] + Math.PI / 2;
        yield;
      }
      if (e.strung) {
        stop(e);
        e.setAnim('held');
        while (e.strung) yield;
        continue;
      }
      if (!w.mayStrike(e, 1.8)) continue;
      for (let k = 0; k < (e.elite ? 2 : 1) && !e.strung; k++) {
        stop(e);
        const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), L = Math.max(60, room(w, e.x, e.y, a, 470, 17));
        n['axle'] = a + Math.PI / 2;
        e.face = a;
        e.setAnim('tuck');
        w.chalkLine(e.id, e.x, e.y, e.x + Math.cos(a) * L, e.y + Math.sin(a) * L, 38, 0.68);
        const til = clock(e) + 0.68;
        while (clock(e) < til && !e.strung) yield;
        if (e.strung) {
          w.dropChalk(e.id);
          break;
        }
        e.setAnim('roll');
        n['rolled'] = 0;
        for (let gone = 0; gone < L && !e.strung;) {
          const v = 540 * Math.min(1, 0.4 + gone / 90);
          e.vx = Math.cos(a) * v;
          e.vy = Math.sin(a) * v;
          gone += v * w.dt;
          n['rolled'] = gone;
          const q = w.player;
          if (dist(q.x, q.y, e.x, e.y) < e.r * 0.85 + q.r) w.hurt(1, e.x, e.y);
          // Whatever thread he goes over goes round him.
          const cx = Math.cos(a) * 14, cy = Math.sin(a) * 14, st = w.thread.strokes;
          for (let i = st.length - (w.thread.drawing ? 2 : 1); i >= 0; i--) {
            let over = false;
            pieces(st[i]!, (ax, ay, bx, by) => void (over ||= segIntersect(e.x - cx, e.y - cy, e.x + cx, e.y + cy, ax, ay, bx, by) !== null));
            if (!over) continue;
            n['wound'] = Math.min(5, (n['wound'] ?? 0) + i + 1);
            e.weight = 10 + n['wound'] * 3;
            w.snap('break', i + 1);
            break;
          }
          if (e.n['wall'] && gone > 30) break;
          yield;
        }
        stop(e);
      }
      if (e.strung) continue;
      w.emit({ e: 'slam', x: e.x, y: e.y, power: 300 });
      e.setAnim('dizzy');
      yield* wait(e, 1.5);
    }
  },
  onDeath(e, w) {
    if (w.cleared || swallowed(e, w)) return;
    const q = w.addProp(shell, e.x, e.y);
    q.n['axle'] = e.n['axle'] ?? 0;
    q.n['wound'] = e.n['wound'] ?? 0;
    q.vx = e.kx * 0.4;
    q.vy = e.ky * 0.4;
    const a = w.rng.angle(), to = w.freeSpot(e.x + Math.cos(a) * 95, e.y + Math.sin(a) * 95, 14), b = w.spawn('hermit-bare', e.x, e.y, { tear: e.tear });
    lob(b, to.x, to.y);
  },
};

/** What was inside. It would like you to look the other way. */
export const bare: EnemyDef = {
  id: 'hermit-bare', name: 'Hermit, Evicted', kind: 'fluff', hp: 6, r: 11, mass: 0.6, speed: 150, weight: 4, contact: 0, cost: 9, loot: 0.6,
  *brain(e, w) {
    let head = w.rng.angle(), next = 0;
    while (true) {
      const s = w.props.filter((q) => q.def === shell && !q.dead && !q.yank && !q.strung).sort((p, q) => dist(p.x, p.y, e.x, e.y) - dist(q.x, q.y, e.x, e.y))[0];
      if (e.strung) {
        stop(e);
        e.setAnim('held');
        yield;
        continue;
      }
      if (s && e.age > 0.9) {
        e.setAnim('dash');
        const d = dist(s.x, s.y, e.x, e.y);
        if (d < 15) {
          stop(e);
          e.setAnim('in');
          yield* wait(e, 0.55);
          if (s.dead || s.yank || s.strung || e.strung || dist(s.x, s.y, e.x, e.y) > 30) continue;
          // Home.
          const h = w.spawn('hermit', s.x, s.y, { tear: e.tear });
          h.hp = Math.ceil(h.maxHp * 0.6);
          h.n['axle'] = s.n['axle'] ?? 0;
          h.n['wound'] = s.n['wound'] ?? 0;
          h.weight = 10 + h.n['wound'] * 3;
          h.stun = 0.25;
          s.dead = true;
          e.dead = true;
          w.emit({ e: 'sfx', id: 'pierce_wood', x: e.x, y: e.y });
          yield;
          return;
        }
        go(e, w, s.x - e.x, s.y - e.y, e.def.speed, 9);
      } else {
        e.setAnim('dash');
        if (clock(e) > next) {
          next = clock(e) + 0.12;
          head = away(e, w, head);
        }
        go(e, w, Math.cos(head), Math.sin(head), e.def.speed * 0.85, 8);
      }
      yield;
    }
  },
};

// ------------------------------------------------------------------ mooring

/** The anchor he leaves behind him. Yours now. */
export const killick: PropDef = { id: 'killick', kind: 'steel', r: 15, solid: true, fixed: true, weight: 5, mass: 1e6 };
const ROPE = 126;

const postOf = (e: Enemy, w: World): Prop | null => (e.n['post'] ? (w.props.find((q) => q.id === e.n['post'] && !q.dead) ?? null) : null);

/** He is tied up, so a pull cannot bring him to you. It brings him round. */
const whirl = (e: Enemy, w: World, post: Prop, way: number, power: number): void => {
  const L = Math.max(70, dist(e.x, e.y, post.x, post.y)), hit = new Map<number, number>();
  let left = clamp(power / Math.max(20, e.maxHp * 0.55), 0.8, 2.4) * TAU, a = Math.atan2(e.y - post.y, e.x - post.x);
  const all = left;
  w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y });
  w.hazard({
    kind: 'whirl', x: post.x, y: post.y, r: L, dur: 3, dmg: 0, owner: e.id, data: way,
    tick: (h, ww) => {
      if (e.dead || post.dead || left <= 0 || e.yank) {
        h.dead = true;
        e.n['whirl'] = 0;
        if (!e.dead) e.stun = Math.max(e.stun, 1.6);
        return;
      }
      const v = lerp(5.5, 15.5, Math.sqrt(left / all)) * ww.dt;
      left -= v;
      a += v * way;
      e.n['whirl'] = left;
      e.stun = Math.max(e.stun, 0.12);
      const q = ww.arena.resolve(post.x + Math.cos(a) * L, post.y + Math.sin(a) * L, e.r * 0.8);
      e.x = q.x;
      e.y = q.y;
      e.kx = e.ky = 0;
      h.x2 = e.x;
      h.y2 = e.y;
      for (const o of ww.enemies) {
        if (o === e || o.dead || o.hidden || o.yank || (hit.get(o.id) ?? -1) > ww.t || dist(o.x, o.y, e.x, e.y) > o.r + e.r) continue;
        hit.set(o.id, ww.t + 0.35);
        if (!o.boss) {
          o.kx += -Math.sin(a) * way * 460;
          o.ky += Math.cos(a) * way * 460;
          o.stun = Math.max(o.stun, 0.7);
        }
        ww.damage(o, power * 0.5, 'impact', -Math.sin(a) * way, Math.cos(a) * way);
        ww.emit({ e: 'slam', x: o.x, y: o.y, power: 420 });
      }
    },
  });
};

/** Mooring: never goes anywhere he has not tied himself up. Which way he swings depends on who is pulling. */
export const mooring: EnemyDef = {
  id: 'mooring', name: 'Mooring', kind: 'steel', hp: 55, r: 24, mass: 6, speed: 60, weight: 14, contact: 1, cost: 6, loot: 3, armor: 9, thread: 'over',
  *brain(e, w) {
    const n = e.n;
    while (true) {
      e.fixed = false;
      n['post'] = 0;
      e.setAnim('lumber');
      const end = clock(e) + 2.6;
      while (clock(e) < end) {
        const p = w.toPlayer(e);
        if (p.d < 165 && !e.strung) break;
        go(e, w, p.x, p.y, e.def.speed, 6);
        yield;
      }
      stop(e);
      while (e.strung) {
        e.setAnim('held');
        yield;
      }
      // A post, if there is one handy. Otherwise he has brought his own.
      const b = w.props.find((q) => q.def.id === 'bollard' && !q.dead && dist(q.x, q.y, e.x, e.y) < 175 && dist(q.x, q.y, w.player.x, w.player.y) < 230);
      if (b) {
        n['post'] = b.id;
        e.setAnim('tie');
        w.emit({ e: 'sfx', id: 'snag', x: b.x, y: b.y });
        b.wobble = 1;
        yield* wait(e, 0.4);
      } else {
        const p = w.toPlayer(e), d = Math.min(p.d, 138), R = 50;
        const q = w.arena.resolve(e.x + p.x * d, e.y + p.y * d, 30), x = q.x, y = q.y;
        e.face = Math.atan2(p.y, p.x);
        e.setAnim('heave');
        n['tx'] = x;
        n['ty'] = y;
        w.chalkCircle(e.id, x, y, R, 0.98);
        const til = clock(e) + 0.76;
        while (clock(e) < til && !e.strung) yield;
        if (e.strung) {
          w.dropChalk(e.id);
          continue;
        }
        e.setAnim('hurl');
        yield* wait(e, 0.22);
        const k = w.addProp(killick, x, y);
        k.wobble = 1;
        n['post'] = k.id;
        w.emit({ e: 'strike', x, y, kind: 'slam', r: R });
        if (dist(w.player.x, w.player.y, x, y) < R + w.player.r * 0.4) w.hurt(1, x, y);
        for (const o of w.enemies) if (o !== e && loose(o) && !o.strung && dist(o.x, o.y, x, y) < R + o.r * 0.5) o.stun = Math.max(o.stun, 0.9);
        yield* wait(e, 0.3);
      }
      e.fixed = true;
      for (let i = 0; i < (e.elite ? 3 : 2); i++) {
        const post = postOf(e, w);
        if (!post) break;
        // Backs off to the end of his rope, leaning.
        e.setAnim('lean');
        let a = Math.atan2(e.y - post.y, e.x - post.x);
        w.chalkCircle(e.id, post.x, post.y, ROPE + e.r, 0.85);
        const til = clock(e) + 0.85;
        while (clock(e) < til && !e.strung && !n['whirl']) {
          const q = w.arena.resolve(post.x + Math.cos(a) * ROPE, post.y + Math.sin(a) * ROPE, e.r * 0.8), dx = q.x - e.x, dy = q.y - e.y, d = len(dx, dy);
          const m = Math.min(d, 190 * w.dt);
          if (d > 0.5) {
            e.x += (dx / d) * m;
            e.y += (dy / d) * m;
          }
          e.face = Math.atan2(post.y - e.y, post.x - e.x);
          yield;
        }
        if (e.strung || n['whirl']) {
          w.dropChalk(e.id);
          e.setAnim('held');
          while (e.strung || n['whirl']) yield;
          break;
        }
        e.setAnim('swing');
        a = Math.atan2(e.y - post.y, e.x - post.x);
        const p = w.player, way = angleDiff(a, Math.atan2(p.y - post.y, p.x - post.x)) >= 0 ? 1 : -1;
        n['way'] = way;
        w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y });
        for (let g = 0; g < TAU * 1.12 && !e.strung && !n['whirl'];) {
          const v = 7.4 * Math.min(1, 0.35 + g * 0.9) * w.dt;
          g += v;
          a += v * way;
          const q = w.arena.resolve(post.x + Math.cos(a) * ROPE, post.y + Math.sin(a) * ROPE, e.r * 0.8);
          e.x = q.x;
          e.y = q.y;
          e.face = a + (way * Math.PI) / 2;
          // The rope counts. Lunge over it: this is a skipping game.
          if (segDist2(p.x, p.y, post.x, post.y, e.x, e.y) < 17 * 17 || dist(p.x, p.y, e.x, e.y) < e.r * 0.9 + p.r) w.hurt(1, e.x, e.y);
          for (const o of w.enemies) if (o !== e && loose(o) && !o.strung && !o.fixed && o.stun <= 0 && dist(o.x, o.y, e.x, e.y) < o.r + e.r) {
            o.kx += -Math.sin(a) * way * 380;
            o.ky += Math.cos(a) * way * 380;
            o.stun = 0.8;
          }
          yield;
        }
        e.setAnim('dizzy');
        yield* wait(e, 1.4);
      }
      while (e.strung || n['whirl']) {
        e.setAnim('held');
        yield;
      }
      const post = postOf(e, w);
      e.fixed = false;
      if (post && post.def === killick) {
        // Up anchor.
        e.setAnim('walk');
        for (let t = 0; t < 2.5 && dist(e.x, e.y, post.x, post.y) > e.r + 24 && !e.strung; t += w.dt) {
          go(e, w, post.x - e.x, post.y - e.y, e.def.speed * 1.6, 8);
          yield;
        }
        stop(e);
        if (!e.strung && !post.strung && !post.yank) {
          e.setAnim('weigh');
          yield* wait(e, 0.5);
          if (!post.strung && !post.yank && !e.strung) post.dead = true;
        }
      }
    }
  },
  onHurt(e, w) {
    const post = postOf(e, w);
    if (!post || !e.fixed || e.n['whirl']) return;
    const c = w.cinches.find((q) => q.done && (q.still.includes(e) || q.anchor.ent === e));
    if (!c || e.hp <= 0) return;
    // Round the way he was pulled.
    let dx = c.ax - e.x, dy = c.ay - e.y;
    if (c.anchor.ent === e) {
      dx = c.flights.reduce((s, f) => s + f.dx, 0);
      dy = c.flights.reduce((s, f) => s + f.dy, 0);
    }
    const way = (e.x - post.x) * dy - (e.y - post.y) * dx >= 0 ? 1 : -1;
    e.n['whirl'] = 1;
    whirl(e, w, post, way, c.total);
  },
};

export const HARBOUR: EnemyDef[] = [limpet, sprat, gull, angler, doily, conger, hump, hermit, bare, mooring];
