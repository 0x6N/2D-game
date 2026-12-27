// The company. Everybody in the theatre wants a part, and each of them is really a question about the line you draw:
//   Sequin            they go exactly where you went: when do you turn round?
//   Wig               it goes on heads, and a head with a wig on is two for the price of one
//   Paper Dove        wants a line to sit on; have you left one up?
//   Understudy        somebody is about to draw what you just drew: where will you cross it?
//   Ribbon Dancer     never mind her: is there a thread where she is going to spin?
//   Pantomime Horse   sew it down the middle; then put it back together
//   Prompter          two of them are talking, and the words go in a line
//   Stagehand         whose rope is that?
//   Critic            yes, but what shape is it?
import type { Enemy, EnemyDef, Prop, PropDef, Shot, Tear } from '../../sim/ents.ts';
import type { Brain, Ent, Hazard } from '../../sim/types.ts';
import type { Hooks } from '../../sim/hooks.ts';
import type { World } from '../../sim/world.ts';
import type { Cinch } from '../../sim/cinch.ts';
import type { Bead, Thread } from '../../sim/thread.ts';
import { PATTERNS, type PatternId, type Stroke, pieces } from '../../sim/patterns.ts';
import { chase, clock, frontal, go, rush, stop, wait } from '../../sim/brain.ts';
import { TAU, angleDiff, clamp, dampAngle, dist, len, segDist2, segIntersect } from '../../core/math.ts';

// ------------------------------------------------------------------ what the house has seen

/** One of your lunges, as a displacement. */
interface Step {
  dx: number;
  dy: number;
}

/** Things everyone backstage is watching: where you have been, what you did there, and what you last took a bow for. */
export interface Stage {
  hooks: Hooks;
  /** Your path, newest last: position, and distance walked to reach it. */
  tx: number[];
  ty: number[];
  ts: number[];
  steps: Step[];
  /** Lunges finished in this room, and when the last one was. */
  count: number;
  last: number;
  /** Patterns in the most recent pull. */
  forms: PatternId[];
  /** ...and whether a bad notice was on it. */
  notice: boolean;
  /** Where the light is, if there is one. */
  spot: Hazard | null;
  /** Seconds left of being told what comes next. Meant for somebody else. */
  cue: number;
}

const STAGES = new WeakMap<World, Stage>();

/** Lines of somebody else's that a stroke of yours has gone over: as good as a Cross-Stitch, for as long as the stroke lasts. */
const BORROWED = new WeakMap<Stroke, Cross[]>();
export const borrowed = (th: Thread): Cross[] => th.strokes.flatMap((q) => BORROWED.get(q) ?? []);
/** On her thread, or on the one she has just been made to drop. */
const laid = (w: World, q: Stroke): boolean => w.thread.strokes.includes(q) || (w.fallen !== null && w.fallen.th.strokes.includes(q));

export const stageOf = (w: World): Stage => {
  let s = STAGES.get(w);
  if (!s) STAGES.set(w, (s = setStage()));
  if (!w.hooks.includes(s.hooks)) w.hooks.push(s.hooks);
  return s;
};

const setStage = (): Stage => {
  let lunging = false, lx = 0, ly = 0;
  const mark = (w: World): void => {
    lunging = false;
    const dx = w.player.x - lx, dy = w.player.y - ly;
    if (len(dx, dy) < 40) return;
    s.steps.push({ dx, dy });
    if (s.steps.length > 8) s.steps.shift();
    s.count++;
    s.last = w.t;
  };
  const s: Stage = {
    tx: [], ty: [], ts: [], steps: [], count: 0, last: -9, forms: [], notice: false, spot: null, cue: 0,
    hooks: {
      lunge: (w) => {
        if (lunging) mark(w);
        lunging = true;
        lx = w.player.x;
        ly = w.player.y;
      },
      tick: (w, dt) => {
        const p = w.player, n = s.tx.length;
        if (lunging && p.state !== 'lunge') mark(w);
        const d = n ? dist(p.x, p.y, s.tx[n - 1]!, s.ty[n - 1]!) : 0;
        if (!n || d > 6) {
          s.tx.push(p.x);
          s.ty.push(p.y);
          s.ts.push((s.ts[n - 1] ?? 0) + d);
          if (n > 420) for (const l of [s.tx, s.ty, s.ts]) l.splice(0, 120);
        }
        if (w.chalks.length) honest(w, w.hushT > dt ? dt * 0.55 : dt);
        for (const e of w.enemies) if ((e.n['cue'] ?? 0) > 0) hurry(e, w, dt);
        if (s.cue > 0) {
          s.cue -= dt;
          if (p.charges < w.stats.pins && p.state !== 'lunge') p.regen += (dt / w.stats.pinRegen) * HURRY * 1.6;
          if (p.state === 'free' && p.moving) {
            p.x += p.vx * dt * HURRY * 0.6;
            p.y += p.vy * dt * HURRY * 0.6;
          }
        }
      },
      strung: (w, b) => {
        if (b.ent.etype === 'shot' && b.ent.species === 'shot:word') dry(b.ent as Shot, w);
        else if (b.ent.etype === 'enemy') {
          // However she was caught, needle, noose or her own two feet, her thread goes with her.
          if ((b.ent as Enemy).def === understudy) slacken(b.ent as Enemy, w);
          andItsHat(b, w);
        }
      },
      kill: (w, k) => {
        const h = hatOn(k.enemy, w);
        if (!h) return;
        doff(k.enemy, h);
        h.kx = w.rng.spread(200);
        h.ky = w.rng.spread(200);
        h.stun = 0.5;
      },
      tally: (w, t) => {
        const th = t.thread, b = borrowed(th);
        if (b.length) {
          t.crossings = [...t.crossings, ...b.map((c) => ({ x: c.x, y: c.y, a: 0, b: 0 }))];
          const m = PATTERNS.cross.base * (1 + (w.levels.cross ?? 0) * 0.5), c = b[b.length - 1]!, was = t.shape;
          if (!was || was.mult < m) {
            t.shape = { id: 'cross', rank: 1, mult: m, strokes: [th.strokes.indexOf(c.s)], x: c.x, y: c.y, r: 40 };
            t.patterns = [...t.patterns.filter((q) => q.id !== was?.id), { id: 'cross', rank: 1, mult: m }];
            t.mult += m - (was?.mult ?? 0);
          }
        }
        // Ended under a critic's nose, plain work counts for half.
        if (t.patterns.length || !t.beads) return;
        const a = th.anchor();
        if (a && w.hazards.some((h) => watched(h, a.x, a.y))) t.final *= 0.5;
      },
      pull: (w, c, th) => {
        const hers = th === w.thread;
        if (hers) {
          s.forms = c.tally.patterns.map((q) => q.id);
          s.notice = th.beads.some((b) => b.ent.species === 'shot:notice');
        }
        const on = th.beads.map((b) => b.ent).filter((q): q is Enemy => q.etype === 'enemy');
        for (const [f, b] of pairs(on)) for (const h of [f, b]) {
          h.invuln = 2;
          h.n['pair'] = c.id;
        }
        if (hers) for (const h of w.hazards) if (watched(h, c.anchor.x, c.anchor.y)) opinion(h, w, c);
      },
      land: (w, c, f) => unwind(f.ent, w, c),
      knot: (w, c) => {
        if (c.anchor.ent) unwind(c.anchor.ent, w, c);
        // Even if they have just been sewn in, or gone through the floor. You cannot keep a good horse down.
        const on = [...c.flights.map((f) => f.ent), c.anchor.ent].filter((q): q is Enemy => !!q && q.etype === 'enemy' && (q as Enemy).n['pair'] === c.id);
        for (const [f, b] of pairs(on)) exeunt(f, b, w, c);
      },
      damage: (_w, c) => {
        const e = c.ent as Enemy;
        if (e.def !== critic || c.src === 'prick' || c.src === 'burn') return;
        if (c.src === 'cinch' || c.src === 'impact' || c.src === 'knot') c.amount *= review(e, s);
      },
      clear: (w) => {
        for (const p of w.props) if (p.def === sandbag && p.yank < 0) letGo(p, 0, false);
        else if (p.def === gaze) p.dead = true;
        // The horse finishes its exit, whatever else has finished.
        for (const h of w.hazards.slice()) if (h.kind === 'th-stampede' && h.t < 2) w.hazard({ ...h, dead: false });
      },
    },
  };
  return s;
};

export interface Cross {
  x: number;
  y: number;
  /** Which stroke, and how far along it. */
  s: Stroke;
  u: number;
}
const crossOf = (s: Stroke, ax: number, ay: number, bx: number, by: number): Cross | null => {
  let c = null as Cross | null;
  pieces(s, (px, py, qx, qy, at) => {
    if (c) return;
    const h = segIntersect(px, py, qx, qy, ax, ay, bx, by);
    if (h) c = { x: px + (qx - px) * h.t, y: py + (qy - py) * h.t, s, u: at + dist(px, py, qx, qy) * h.t };
  });
  return c;
};
/** Where the stroke you are drawing this instant goes over a line, if it does. */
export const liveCross = (w: World, ax: number, ay: number, bx: number, by: number): Cross | null => {
  const th = w.thread, s = th.strokes[th.strokes.length - 1];
  return s && (th.drawing || w.player.sinceLunge < 0.03) ? crossOf(s, ax, ay, bx, by) : null;
};
/** Where a line runs into thread that has already been laid. */
export const laidCross = (w: World, ax: number, ay: number, bx: number, by: number): Cross | null => {
  const th = w.thread;
  for (let k = th.strokes.length - (th.drawing ? 2 : 1); k >= 0; k--) {
    const c = crossOf(th.strokes[k]!, ax, ay, bx, by);
    if (c) return c;
  }
  return null;
};

/** A line crossed is a line crossed, whoever laid it: the pin comes back. */
export const refund = (w: World): void => {
  const p = w.player;
  if (p.refunded) return;
  p.refunded = true;
  p.flow++;
  if (p.charges < w.stats.pins) p.charges++;
};

/** Hangs a creature on a stroke it was not lunged through on. Returns false if that stroke has gone. */
const hang = (e: Enemy, w: World, c: Cross): boolean => {
  const th = w.thread, k = th.strokes.indexOf(c.s);
  if (k < 0 || e.dead || e.yank || e.strung) return false;
  w.catch({ ent: e, how: 'pierced', k, u: c.u, hx: c.x, hy: c.y, t: w.t });
  e.stun = Math.max(e.stun, 0.45);
  w.emit({ e: 'snag', ent: e, x: c.x, y: c.y, n: th.beads.length });
  return true;
};

/** What is chalked on the floor runs on the clock of whoever chalked it: slower when they are cold, gone when they are knocked flat or caught. */
const honest = (w: World, dt: number): void => {
  let off = false;
  for (const c of w.chalks) {
    const e = c.owner ? w.enemies.find((q) => q.id === c.owner) : undefined;
    if (!e) continue;
    if (e.strung || e.yank || (e.stun > 0 && !e.tough)) {
      c.t = c.dur;
      off = true;
    } else if (e.stun > 0) c.t -= dt;
    else if (e.chill > 0) c.t -= dt * 0.45;
  }
  if (off) w.chalks = w.chalks.filter((c) => c.t < c.dur);
};
/** Close enough to be seen doing it. Nobody winds up in the wings. */
const inView = (w: World, e: { x: number; y: number }): boolean => Math.abs(e.x - w.player.x) < 455 && Math.abs(e.y - w.player.y) < 236;
/** Draws itself up for `sec`. Knock it, or string it, and it has lost its place: false, and nothing happens. */
function* windup(e: Enemy, w: World, sec: number): Generator<void, boolean, void> {
  let last = w.t;
  for (const end = clock(e) + sec; clock(e) < end; ) {
    yield;
    if (e.strung || (w.t - last > 0.06 && !e.tough)) return false;
    last = w.t;
  }
  return !e.strung;
}

/** Tied to somebody who is still loose: nothing done to it from the side will hold. */
export const guarded = (t: Tear): boolean => t.warden !== null && !t.warden.dead;

const sfx = (w: World, id: string, x: number, y: number, power = 1): void => w.emit({ e: 'sfx', id, x, y, power });
const free = (e: Enemy): boolean => !e.dead && !e.strung && !e.yank && !e.hidden && e.emerge <= 0;
/** Hazards that belong to somebody go when they do. */
const mine = (e: Enemy): boolean => e.dead || e.yank !== 0 || e.strung !== 0 || e.stun > 0;

/** Runs into her, if she is there. For things that only hurt when they mean it. */
const bump = (e: Enemy, w: World, r = e.r * 0.82): void => {
  if (!e.strung && dist(e.x, e.y, w.player.x, w.player.y) < r + w.player.r) w.hurt(1, e.x, e.y);
};

/** On the thread: too busy to act. */
function* tangled(e: Enemy): Brain {
  e.setAnim('tangled');
  while (e.strung) {
    stop(e);
    yield;
  }
}

// ------------------------------------------------------------------ Sequin

const GAP = 25;

const trailEnd = (s: Stage, w: World): number => {
  const n = s.ts.length - 1;
  return n < 0 ? 0 : s.ts[n]! + dist(w.player.x, w.player.y, s.tx[n]!, s.ty[n]!);
};
const trailAt = (s: Stage, w: World, at: number): { x: number; y: number } => {
  let lo = 0, hi = s.ts.length - 1;
  if (hi < 0) return w.player;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (s.ts[m]! <= at) lo = m;
    else hi = m - 1;
  }
  const last = lo === s.ts.length - 1, bx = last ? w.player.x : s.tx[lo + 1]!, by = last ? w.player.y : s.ty[lo + 1]!;
  const span = (last ? trailEnd(s, w) : s.ts[lo + 1]!) - s.ts[lo]!, u = span > 0.01 ? clamp((at - s.ts[lo]!) / span, 0, 1) : 0;
  return { x: s.tx[lo]! + (bx - s.tx[lo]!) * u, y: s.ty[lo]! + (by - s.ty[lo]!) * u };
};

/** The chorus. Each falls in behind the last, and all of them go exactly where you went. Steps neatly over thread. */
export const sequin: EnemyDef = {
  id: 'sequin', name: 'Sequin', about: 'Goes exactly where you went. Turn round, and there is your row.', kind: 'button', hp: 7, r: 11, mass: 0.5, speed: 168, weight: 5, contact: 0, cost: 1, loot: 0.6, thread: 'over',
  onStrung: (e) => void (e.n['on'] = 0),
  *brain(e, w) {
    const st = stageOf(w);
    e.n['on'] = 0;
    let still = 0, look = 0, tx = e.x, ty = e.y, ts = 0;
    while (true) {
      if (e.strung) {
        yield* tangled(e);
        e.n['on'] = 0;
      }
      if (!e.n['on']) {
        // Falls in at the nearest bit of the path.
        e.setAnim('skip');
        if (clock(e) >= look) {
          look = clock(e) + 0.25;
          const end = trailEnd(st, w);
          let bd = Infinity;
          for (let i = st.ts.length - 1; i >= 0 && st.ts[i]! > end - 640; i--) {
            const d = dist(e.x, e.y, st.tx[i]!, st.ty[i]!) + (end - st.ts[i]!) * 0.22;
            if (d < bd && end - st.ts[i]! > 40) {
              bd = d;
              tx = st.tx[i]!;
              ty = st.ty[i]!;
              ts = st.ts[i]!;
            }
          }
          if (bd === Infinity) {
            tx = w.player.x;
            ty = w.player.y;
            ts = end;
          }
        }
        go(e, w, tx - e.x, ty - e.y, e.def.speed, 9);
        if (dist(e.x, e.y, tx, ty) < 14) {
          e.n['on'] = 1;
          e.n['s'] = ts;
          still = 0;
        }
        yield;
        continue;
      }
      const end = trailEnd(st, w), s = e.n['s']!;
      let lim = end - 46;
      for (const o of w.enemies) if (o !== e && o.def === sequin && o.n['on'] && free(o) && (o.n['s']! > s || (o.n['s'] === s && o.id < e.id))) lim = Math.min(lim, o.n['s']! - GAP);
      e.n['s'] = Math.max(s, Math.min(lim, s + clamp(70 + (lim - s) * 1.9, 0, 310) * w.dt));
      const q = trailAt(st, w, e.n['s']);
      if (dist(q.x, q.y, e.x, e.y) > 70 || s < (st.ts[0] ?? 0)) {
        e.n['on'] = 0;
        continue;
      }
      const vx = (q.x - e.x) * 15, vy = (q.y - e.y) * 15, v = len(vx, vy) || 1, m = Math.min(1, 380 / v);
      e.vx = vx * m;
      e.vy = vy * m;
      if (v > 25) e.face = dampAngle(e.face, Math.atan2(vy, vx), 14, w.dt);
      // Nobody ahead of her but you, and you are just standing there.
      still = end - s < 54 ? still + w.dt : 0;
      if (still > 0.6 && w.mayStrike(e, 1)) {
        still = 0;
        const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), L = 118;
        stop(e);
        e.face = a;
        e.n['on'] = 0;
        e.setAnim('ready');
        w.chalkLine(e.id, e.x, e.y, e.x + p.x * (L + 9), e.y + p.y * (L + 9), 20, 0.5);
        sfx(w, 'button', e.x, e.y, 0.9);
        if (yield* windup(e, w, 0.5)) {
          e.setAnim('kick');
          yield* rush(e, w, a, 400, L, () => bump(e, w));
        }
        e.setAnim('rest');
        yield* wait(e, 0.75);
      }
      yield;
    }
  },
};

// ------------------------------------------------------------------ Wig

/** Who has a head. */
const HEADS = new Set(['understudy', 'dancer', 'horse', 'horsefront', 'prompter', 'stagehand', 'critic']);
const hatOn = (e: Enemy, w: World): Enemy | null => (e.n['wig'] ? (w.enemies.find((q) => q.id === e.n['wig'] && !q.dead) ?? null) : null);
/** Off it comes. */
const doff = (e: Enemy, h: Enemy): void => {
  e.n['wig'] = 0;
  h.n['on'] = 0;
  h.hidden = false;
  h.x = h.px = e.x;
  h.y = h.py = e.y;
};
/** Whatever caught the head has caught the wig too. */
const andItsHat = (b: Bead, w: World): void => {
  const e = b.ent as Enemy, h = hatOn(e, w);
  if (!h) return;
  if (h.strung || h.yank) {
    e.n['wig'] = 0;
    return;
  }
  doff(e, h);
  const s = w.thread.strokes[b.k];
  if (b.how === 'pierced' && s) s.hits++;
  w.player.hits.add(h.id);
  h.stun = 0.3;
  w.catch({ ...b, ent: h, u: b.u + 1, hx: b.hx + 9, hy: b.hy - 9 });
};

/** Nobody is in it. It would like somebody to be. */
export const wig: EnemyDef = {
  id: 'wig', name: 'Wig', about: 'Lands on anybody with a head. String the head, get both.', kind: 'fluff', hp: 7, r: 12, mass: 0.4, speed: 118, weight: 5, contact: 0, cost: 1, loot: 0.6,
  *brain(e, w) {
    stageOf(w);
    e.n['style'] ??= w.rng.int(0, 2);
    while (true) {
      if (e.strung) yield* tangled(e);
      e.setAnim('scuttle');
      // The nearest bare head that can be got to.
      const bare = (q: Enemy): boolean => HEADS.has(q.def.id) && free(q) && !q.n['wig'] && q.anim !== 'gallop';
      const q = w.nearestEnemy(e.x, e.y, 400, (o) => o === e || !bare(o));
      if (q) {
        for (const end = clock(e) + 2.5; clock(e) < end && !e.strung && bare(q);) {
          const d = dist(e.x, e.y, q.x, q.y);
          if (d < q.r + 22) break;
          go(e, w, q.x - e.x, q.y - e.y, e.def.speed * 1.25, 7);
          yield;
        }
        if (e.strung || !bare(q) || dist(e.x, e.y, q.x, q.y) > q.r + 26) continue;
        // Up, over, and settle.
        e.setAnim('hop');
        q.n['wig'] = e.id;
        const x = e.x, y = e.y;
        for (let t = 0; t < 0.26 && !e.strung && free(q); t += w.dt) {
          const k = t / 0.26;
          stop(e);
          e.x = x + (q.x - x) * k;
          e.y = y + (q.y - y) * k;
          e.n['air'] = Math.sin(k * Math.PI);
          yield;
        }
        e.n['air'] = 0;
        if (e.strung || !free(q)) {
          if (q.n['wig'] === e.id) q.n['wig'] = 0;
          continue;
        }
        q.n['style'] = e.n['style'];
        q.n['wigT'] = w.t;
        e.hidden = true;
        e.n['on'] = q.id;
        sfx(w, 'puff', e.x, e.y, 0.5);
        while (e.n['on']) {
          const on = w.enemies.find((o) => o.id === e.n['on']);
          if (!on || on.dead || on.n['wig'] !== e.id) {
            e.hidden = false;
            e.n['on'] = 0;
            break;
          }
          stop(e);
          e.x = e.px = on.x;
          e.y = e.py = on.y;
          yield;
        }
        continue;
      }
      // Yours will do.
      const near = yield* chase(e, w, w.rng.range(0.7, 1.3), 128);
      if (!near || e.strung || !w.mayStrike(e, 1)) {
        yield;
        continue;
      }
      stop(e);
      e.setAnim('ready');
      const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), L = 135;
      e.face = a;
      w.chalkLine(e.id, e.x, e.y, e.x + p.x * (L + 10), e.y + p.y * (L + 10), 22, 0.5);
      if (!(yield* windup(e, w, 0.5))) continue;
      e.setAnim('pounce');
      yield* rush(e, w, a, 400, L, () => bump(e, w));
      e.setAnim('rest');
      yield* wait(e, 0.8);
    }
  },
};

// ------------------------------------------------------------------ Paper Dove

/** The nearest bit of quiet line with room on it. */
const perch = (e: Enemy, w: World): Cross | null => {
  const th = w.thread, n = th.strokes.length - (th.drawing ? 1 : 0);
  let best: Cross | null = null, bd = 430;
  for (let k = 0; k < n; k++) {
    if (w.t - th.born[k]! < 0.45) continue;
    const s = th.strokes[k]!;
    pieces(s, (ax, ay, bx, by, at) => {
      const L = dist(ax, ay, bx, by);
      for (let u = 16; u < L - 12; u += 13) {
        const x = ax + ((bx - ax) * u) / L, y = ay + ((by - ay) * u) / L, d = dist(x, y, e.x, e.y);
        if (d >= bd || th.beads.some((b) => b.k === k && Math.abs(b.u - at - u) < 25)) continue;
        // Not where somebody else is about to land.
        if (w.enemies.some((q) => q !== e && q.def === dove && !q.strung && q.n['to'] && dist(q.n['tx']!, q.n['ty']!, x, y) < 25)) continue;
        bd = d;
        best = { x, y, s, u: at + u };
      }
    });
  }
  return best;
};

/** Folded out of old programmes. Wants a line to sit on. If there is not one it comes and asks about it. */
export const dove: EnemyDef = {
  id: 'dove', name: 'Paper Dove', about: 'Wants a line to sit on. Leave one up and it strings itself.', kind: 'wing', hp: 11, r: 12, mass: 0.3, speed: 215, weight: 7, contact: 0, cost: 2, loot: 1, flying: true,
  onStrung: (e) => void (e.n['to'] = 0),
  *brain(e, w) {
    stageOf(w);
    const ph = w.rng.angle(), dir = w.rng.chance(0.5) ? 1 : -1;
    let fed = clock(e) + w.rng.range(1.8, 3);
    while (true) {
      if (e.strung) {
        e.n['to'] = 0;
        // Sits there. Coos. Shuffles up.
        e.setAnim('perch');
        while (e.strung) {
          stop(e);
          yield;
        }
        e.setAnim('fly');
        fed = clock(e) + w.rng.range(1.6, 2.6);
      }
      e.setAnim('fly');
      const c = perch(e, w);
      if (c) {
        e.n['to'] = 1;
        e.n['tx'] = c.x;
        e.n['ty'] = c.y;
        for (let t = 0; t < 2.4 && !e.strung && w.thread.strokes.includes(c.s); t += w.dt) {
          const dx = c.x - e.x, dy = c.y - e.y, d = len(dx, dy);
          if (d < 9) {
            const k = w.thread.strokes.indexOf(c.s);
            e.n['to'] = 0;
            w.catch({ ent: e, how: 'snagged', k, u: c.u, hx: c.x, hy: c.y, t: w.t });
            w.emit({ e: 'snag', ent: e, x: c.x, y: c.y, n: w.thread.beads.length });
            sfx(w, 'flutter', c.x, c.y, 1.2);
            break;
          }
          go(e, w, dx, dy, Math.min(e.def.speed, 60 + d * 3), 9);
          yield;
        }
        e.n['to'] = 0;
        if (!e.strung) yield;
        continue;
      }
      // Nothing doing. Goes round.
      const p = w.toPlayer(e), t = clock(e), k = clamp((p.d - 190) / 70, -1, 1);
      const vx = p.x * k - p.y * dir * 0.8 + Math.cos(t * 2.7 + ph) * 0.5, vy = p.y * k + p.x * dir * 0.8 + Math.sin(t * 3.4 + ph) * 0.5;
      go(e, w, vx, vy, e.def.speed * 0.62, 4);
      yield;
      if (clock(e) < fed || p.d > 330 || !inView(w, e) || !w.mayStrike(e, 1.1)) continue;
      fed = clock(e) + w.rng.range(2.4, 3.6);
      stop(e);
      e.setAnim('fold');
      const a = Math.atan2(p.y, p.x), L = 340;
      e.face = a;
      w.chalkLine(e.id, e.x, e.y, e.x + p.x * (L + 10), e.y + p.y * (L + 10), 20, 0.6);
      if (!(yield* windup(e, w, 0.6))) continue;
      e.setAnim('dart');
      sfx(w, 'shot', e.x, e.y, 1.3);
      yield* rush(e, w, a, 640, L, () => bump(e, w));
      e.setAnim('fly');
      yield* wait(e, 0.5);
    }
  },
};

// ------------------------------------------------------------------ Understudy

/** Her thread, while it lasts. Cold, and sharp to walk into. */
const HERS = 3.4;

/** Everything of hers on the floor. */
const herLine = (e: Enemy, w: World): Hazard[] => w.hazards.filter((h) => h.kind === 'th-mimic' && h.owner === e.id && !h.dead && !h.data);
const slacken = (e: Enemy, w: World): void => {
  for (const h of herLine(e, w)) {
    h.data = 1;
    h.dmg = 0;
    h.dur = h.t + 0.45;
  }
};

/** You went over her line. By the rules of the house she is on yours now, and comes along her own thread to be hung there. */
const caughtOut = (e: Enemy, w: World, c: Cross, at: Hazard): void => {
  const th = w.thread, k = th.strokes.indexOf(c.s), back: number[] = [], own = herLine(e, w);
  for (let i = own.length - 1; i >= 0; i--) {
    if (own[i] === at) break;
    back.push(own[i]!.x, own[i]!.y);
  }
  back.push(c.x, c.y);
  slacken(e, w);
  w.dropChalk(e.id);
  if (k >= 0) {
    BORROWED.set(c.s, [...(BORROWED.get(c.s) ?? []), c]);
    w.hazard({ kind: 'th-xstitch', x: c.x, y: c.y, r: 0, dur: 99, dmg: 0, tick: (h, ww) => void (laid(ww, c.s) || (h.dead = true)) });
  }
  refund(w);
  w.emit({ e: 'crossing', x: c.x, y: c.y, n: 1 });
  e.stun = 0;
  e.brain = reel(e, w, back, c);
};

function* reel(e: Enemy, w: World, path: number[], c: Cross): Brain {
  e.setAnim('caught');
  // No blundering onto anything on the way: she is spoken for.
  e.n['free'] = w.t + 1.2;
  for (let i = 0; i < path.length; i += 2)
    for (let t = 0; t < 0.5; t += w.dt) {
      const dx = path[i]! - e.x, dy = path[i + 1]! - e.y, d = len(dx, dy), v = Math.min(1150, d / Math.max(w.dt, 1e-3));
      if (d < 7) break;
      e.vx = (dx / d) * v;
      e.vy = (dy / d) * v;
      yield;
    }
  stop(e);
  if (!hang(e, w, c)) e.stun = Math.max(e.stun, 1.1);
  yield;
  yield* tangled(e);
  yield* wait(e, 0.6);
}

/** Has your costume and your steps. Does what you did, the other way round, about a second late. */
export const understudy: EnemyDef = {
  id: 'understudy', name: 'Understudy', about: 'Does your last few lunges back at you. Cross her line.', kind: 'fluff', hp: 26, r: 14, mass: 1, speed: 150, weight: 8, contact: 0, cost: 4, wary: true, loot: 2,
  onDeath: (e, w) => slacken(e, w),
  *brain(e, w) {
    const st = stageOf(w);
    let from = st.count;
    while (true) {
      if (e.strung) yield* tangled(e);
      // The mirror scene: she keeps across from you, and moves as you move.
      e.setAnim('mirror');
      const t0 = clock(e);
      while (!e.strung) {
        const q = w.toPlayer(e), p = w.player, nx = -q.x, ny = -q.y;
        const pv = p.state === 'free' ? 0.72 : 0, vn = p.vx * nx + p.vy * ny, k = clamp((238 - q.d) * 1.6, -110, 110);
        const vx = (p.vx - 2 * vn * nx) * pv + nx * k, vy = (p.vy - 2 * vn * ny) * pv + ny * k, v = len(vx, vy), m = v > e.def.speed ? e.def.speed / v : 1;
        const ease = 1 - Math.exp(-9 * w.dt);
        e.vx += (vx * m - e.vx) * ease;
        e.vy += (vy * m - e.vy) * ease;
        e.face = Math.atan2(q.y, q.x);
        const fresh = st.count - from;
        if (clock(e) - t0 > 1 && ((fresh >= 2 && w.t - st.last > 0.42) || fresh >= 5) && inView(w, e) && w.mayStrike(e, 1.6)) break;
        yield;
      }
      if (e.strung) continue;
      stop(e);

      // Your last few steps, as they would look in a glass standing between you.
      const steps = st.steps.slice(-Math.min(st.count - from, 3 + (w.hpScale > 3.6 ? 1 : 0))), q = w.toPlayer(e), fig: number[] = [];
      let x = e.x, y = e.y;
      steps.forEach((s, i) => {
        const dn = (s.dx * q.x + s.dy * q.y) * 2, r = w.arena.resolve(x + s.dx - dn * q.x, y + s.dy - dn * q.y, e.r + 4), bx = r.x, by = r.y;
        if (dist(x, y, bx, by) < 46) return;
        w.chalkLine(e.id, x, y, bx, by, 24, 0.68 + i * 0.29);
        fig.push(x, y, bx, by);
        x = bx;
        y = by;
      });
      from = st.count;
      if (!fig.length) continue;
      e.setAnim('cue');
      e.face = Math.atan2(fig[3]! - fig[1]!, fig[2]! - fig[0]!);
      if (!(yield* windup(e, w, 0.68))) continue;
      for (let i = 0; i < fig.length && !e.strung; i += 4) {
        const bx = fig[i + 2]!, by = fig[i + 3]!, a = Math.atan2(by - e.y, bx - e.x), d = dist(e.x, e.y, bx, by);
        const h: Hazard = w.hazard({
          kind: 'th-mimic', x: e.x, y: e.y, r: 4, dur: HERS + 0.4, dmg: 1, arm: 0.12, owner: e.id,
          tick: (me, ww) => {
            if (me.data || e.dead) return;
            const c = liveCross(ww, me.x, me.y, me.x2, me.y2);
            if (c && !e.strung && !e.yank) caughtOut(e, ww, c, me);
          },
        });
        e.setAnim(i % 8 ? 'lungeB' : 'lunge');
        sfx(w, 'lunge', e.x, e.y, 0.7);
        yield* rush(e, w, a, 1050, d, () => {
          h.x2 = e.x;
          h.y2 = e.y;
          bump(e, w, 12);
        });
        h.x2 = e.x;
        h.y2 = e.y;
        yield* wait(e, 0.29 - d / 1050);
      }
      if (e.strung) continue;
      // And holds for applause.
      e.setAnim('bow');
      yield* wait(e, 1.3);
    }
  },
};

// ------------------------------------------------------------------ Ribbon Dancer

/** Her ribbons sweep from one of these to the other. Nearer than that you are partners. */
export const HEART = 62;
export const REACH = 148;

/** Points of ribbon arm `a`: it trails behind the turn. */
export const ribbonAt = (x: number, y: number, a: number, dir: number, u: number): [number, number] => {
  const r = HEART + (REACH - HEART) * u, b = a - dir * u * u * 0.5;
  return [x + Math.cos(b) * r, y + Math.sin(b) * r];
};

/** Wound right up on your thread. Let go suddenly, she comes unwound the same way. */
const unwind = (q: Ent, w: World, c: Cinch): void => {
  const e = q as Enemy;
  if (q.etype !== 'enemy' || !e.n['wound']) return;
  e.n['wound'] = 0;
  w.hazard({ kind: 'th-unwind', x: e.x, y: e.y, r: 156, dur: 0.6, dmg: 0 });
  sfx(w, 'swipe', e.x, e.y);
  w.areaDamage(e.x, e.y, 156, c.total * 0.6, 'knot', 0, 240);
};

/** The ribbon has found something to go round, and she is on the other end of it. */
function* maypole(e: Enemy, w: World, c: Cross): Brain {
  e.setAnim('wind');
  sfx(w, 'slip', c.x, c.y, 1.2);
  const r0 = dist(e.x, e.y, c.x, c.y), a0 = Math.atan2(e.y - c.y, e.x - c.x), T = 0.44;
  w.hazard({ kind: 'th-wrap', x: c.x, y: c.y, dur: T, dmg: 0, owner: e.id });
  for (let t = 0; t < T && !e.strung; t += w.dt) {
    const k = t / T, a = a0 + k * k * 7.5, r = r0 * (1 - k * k);
    stop(e);
    e.x = c.x + Math.cos(a) * r;
    e.y = c.y + Math.sin(a) * r;
    e.face = a + Math.PI / 2;
    yield;
  }
  if (!e.strung && hang(e, w, c)) {
    e.n['wound'] = 1;
    refund(w);
  }
  yield;
  yield* tangled(e);
  e.n['wound'] = 0;
  e.setAnim('dizzy');
  yield* wait(e, 1);
}

/** Hops over anything on the floor. Her ribbons do not. */
export const dancer: EnemyDef = {
  id: 'dancer', name: 'Ribbon Dancer', about: 'Leave thread where her ribbon goes. She winds herself up in it.', kind: 'wing', hp: 20, r: 13, mass: 0.7, speed: 232, weight: 7, contact: 0, cost: 3, wary: true, loot: 1.6, thread: 'over',
  *brain(e, w) {
    const st = stageOf(w);
    while (true) {
      if (e.strung) yield* tangled(e);
      e.n['wound'] = 0;
      // Crosses the stage in leaps, making for the light if there is any.
      const end = clock(e) + w.rng.range(1.2, 2);
      while (clock(e) < end && !e.strung) {
        const s = st.spot, p = w.player, near = s && !s.dead && s.data > 0.5 && dist(p.x, p.y, s.x, s.y) < 330;
        const gx = near ? s.x : p.x, gy = near ? s.y : p.y, d = dist(e.x, e.y, gx, gy);
        if (d < (near ? 40 : 105)) break;
        const a = Math.atan2(gy - e.y, gx - e.x) + w.rng.spread(0.5), n = Math.min(d, 104);
        e.setAnim('leap');
        const t0 = clock(e), T = 0.4;
        while (clock(e) - t0 < T && !e.strung) {
          e.vx = Math.cos(a) * (n / T);
          e.vy = Math.sin(a) * (n / T);
          e.face = a;
          e.n['air'] = Math.sin(((clock(e) - t0) / T) * Math.PI);
          yield;
        }
        e.n['air'] = 0;
        stop(e);
        e.setAnim('land');
        yield* wait(e, 0.17);
      }
      stop(e);
      if (e.strung) continue;
      if (!inView(w, e) || !w.mayStrike(e, 2.6) || w.enemies.some((q) => q !== e && q.def === dancer && (q.anim === 'twirl' || q.anim === 'pointe'))) {
        // Somebody else's solo. Marks it in the wings, smiling.
        e.setAnim('land');
        yield* wait(e, 0.5);
        continue;
      }

      // Up on her toes, ribbons out either side of you.
      const dir = w.rng.chance(0.5) ? 1 : -1, p0 = w.toPlayer(e);
      let a = Math.atan2(p0.y, p0.x) + Math.PI / 2, sp = 0;
      e.setAnim('pointe');
      e.n['dir'] = dir;
      e.n['a'] = a;
      const T = 0.68, ring = w.hazard({ kind: 'th-ring', x: e.x, y: e.y, r: REACH, dur: T, dmg: 0, owner: e.id, data: dir, tick: (h) => void (mine(e) && (h.dead = true)) });
      for (const k of [0, Math.PI]) {
        const q = ribbonAt(e.x, e.y, a + k, dir, 0), z = ribbonAt(e.x, e.y, a + k, dir, 1);
        w.chalkLine(e.id, q[0], q[1], z[0], z[1], 16, T);
      }
      const up = yield* windup(e, w, T);
      ring.dead = true;
      if (!up) continue;

      e.setAnim('twirl');
      const arm = (k: number, u0: number, u1: number, kind: string): (() => Hazard) => {
        const h = w.hazard({ kind, x: e.x, y: e.y, r: 6, dur: 9, dmg: 1, owner: e.id, data: a + k, tick: (q) => void (mine(e) && (q.dead = true)) });
        return () => {
          const q = ribbonAt(e.x, e.y, a + k, dir, u0), z = ribbonAt(e.x, e.y, a + k, dir, u1);
          h.x = q[0];
          h.y = q[1];
          h.x2 = z[0];
          h.y2 = z[1];
          h.data = a + k;
          return h;
        };
      };
      const arms = [arm(0, 0, 0.55, 'th-ribbon'), arm(0, 0.55, 1, 'th-ribbon2'), arm(Math.PI, 0, 0.55, 'th-ribbon'), arm(Math.PI, 0.55, 1, 'th-ribbon2')];
      const hs = arms.map((f) => f()), stopAt = clock(e) + 1.9;
      sfx(w, 'swipe', e.x, e.y, 0.7);
      let caught: Cross | null = null;
      while (clock(e) < stopAt && !hs[0]!.dead) {
        sp = Math.min(4.7, sp + 15 * w.dt);
        a += dir * sp * w.dt;
        e.n['a'] = a;
        // Keeps you at arm's length. The middle is yours if you go and get it.
        const p = w.toPlayer(e), v = p.d > 118 ? 62 : p.d < 92 ? -44 : 0;
        e.vx += (p.x * v - e.vx) * Math.min(1, 6 * w.dt);
        e.vy += (p.y * v - e.vy) * Math.min(1, 6 * w.dt);
        for (const f of arms) {
          const h = f();
          caught ??= laidCross(w, h.x, h.y, h.x2, h.y2);
        }
        if (caught) break;
        yield;
      }
      for (const h of hs) h.dead = true;
      stop(e);
      if (caught) {
        yield* maypole(e, w, caught);
        continue;
      }
      if (e.strung) continue;
      e.setAnim('curtsey');
      yield* wait(e, 1.2);
    }
  },
};

// ------------------------------------------------------------------ Pantomime Horse

const front = (e: Enemy): boolean => e.def === horsefront;
const back = (e: Enemy): boolean => e.def === horseback;
/** Any front will do for any back. It is not that kind of play. */
const pairs = (on: readonly Enemy[]): [Enemy, Enemy][] => {
  const f = on.filter(front), b = on.filter(back);
  return f.slice(0, b.length).map((q, i) => [q, b[i]!]);
};

/** Comes apart at the middle. If a needle did it, both halves are on the thread. */
const part = (e: Enemy, w: World, sewn: boolean): void => {
  const c = Math.cos(e.face), s = Math.sin(e.face), th = w.thread, i = th.beads.findIndex((b) => b.ent === e), was = th.beads[i];
  if (i >= 0) th.beads.splice(i, 1);
  e.dead = true;
  e.brain = null;
  w.dropChalk(e.id);
  sfx(w, 'tear_hit', e.x, e.y);
  const hat = hatOn(e, w);
  for (const [id, k] of [['horsefront', 1], ['horseback', -1]] as const) {
    const q = w.arena.resolve(e.x + c * 25 * k, e.y + s * 25 * k, 13), h = w.spawn(id, q.x, q.y, { tear: k > 0 ? e.tear : 0 });
    h.maxHp = Math.max(1, Math.ceil(e.maxHp / 2));
    h.hp = Math.max(1, Math.ceil(e.hp / 2));
    h.face = e.face;
    h.poor = e.poor;
    h.kx = c * k * (sewn ? 60 : 260);
    h.ky = s * k * (sewn ? 60 : 260);
    if (sewn && was) {
      w.player.hits.add(h.id);
      w.catch({ ...was, ent: h, u: was.u + k * 0.5, hx: h.x, hy: h.y });
      th.touch(h, was.u + k * 0.5, 0, 0);
      h.stun = 0.3;
    }
    if (hat && k > 0) {
      h.n['wig'] = hat.id;
      h.n['style'] = hat.n['style'] ?? 0;
      hat.n['on'] = h.id;
    }
  }
  // Two people, one needle.
  const s0 = was && sewn ? th.strokes[was.k] : undefined;
  if (s0) s0.hits++;
};

const other = (e: Enemy, w: World): Enemy | null => w.nearestEnemy(e.x, e.y, Infinity, (q) => q === e || q.yank !== 0 || q.emerge > 0 || !(front(e) ? back(q) : front(q)));

/** Two people, one horse. Butts from the front, kicks from behind, buttons up the middle. */
export const horse: EnemyDef = {
  id: 'horse', name: 'Pantomime Horse', about: 'Two people. A needle through the side gets both of them.', kind: 'fluff', hp: 52, r: 23, mass: 4, speed: 84, weight: 13, contact: 0, cost: 6, loot: 3, armor: 6, thread: 'over',
  guard: (e, _w, dx, dy) => (Math.abs(Math.cos(e.face) * dy - Math.sin(e.face) * dx) > 0.5 || !e.guarding ? 'ok' : frontal(e, dx, dy) ? 'block' : 'ok'),
  onStrung: (e, w) => {
    const p = w.player;
    if (Math.abs(Math.cos(e.face) * p.ldy - Math.sin(e.face) * p.ldx) > 0.5) part(e, w, true);
  },
  *brain(e, w) {
    stageOf(w);
    e.guarding = true;
    while (true) {
      if (e.strung) yield* tangled(e);
      e.guarding = true;
      e.setAnim('trot');
      yield* chase(e, w, w.rng.range(1.1, 1.9), 175);
      if (e.strung) continue;
      if (!inView(w, e) || !w.mayStrike(e, 1.5)) {
        yield* wait(e, 0.3);
        continue;
      }
      stop(e);
      const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), L = 560;
      e.face = a;
      e.setAnim('paw');
      // To the end of his nose, not the middle of him.
      w.chalkLine(e.id, e.x, e.y, e.x + p.x * (L + 34), e.y + p.y * (L + 34), 48, 0.72);
      let on = true;
      for (let i = 0; i < 3 && on; i++) {
        sfx(w, 'hoof', e.x, e.y, 0.7 + i * 0.2);
        on = yield* windup(e, w, 0.24);
      }
      if (!on) continue;
      e.setAnim('gallop');
      let ox = e.x, oy = e.y, clop = 0;
      const hit = yield* rush(e, w, a, 840, L, () => {
        const q = w.player, hx = p.x * 24, hy = p.y * 24;
        if (e.strung) return;
        if ((clop -= w.dt) <= 0) {
          clop = 0.1;
          sfx(w, 'hoof', e.x, e.y, 1.1);
        }
        if (segDist2(q.x, q.y, e.x - hx, e.y - hy, e.x + hx, e.y + hy) < (19 + q.r) ** 2) w.hurt(1, e.x, e.y);
        // Straight through anything you have hung across the stage.
        const nx = -p.y * 22, ny = p.x * 22, fx = e.x + hx, fy = e.y + hy;
        if (!w.cutThread(ox, oy, fx, fy, 'break')) w.cutThread(fx - nx, fy - ny, fx + nx, fy + ny, 'break');
        ox = fx;
        oy = fy;
      });
      if (e.strung) continue;
      if (hit) {
        // The front half has stopped. News of this takes a moment to travel.
        w.emit({ e: 'slam', x: e.x, y: e.y, power: 420 });
        part(e, w, false);
        return;
      }
      e.guarding = false;
      e.setAnim('skid');
      yield* wait(e, 1.05);
    }
  },
};

/** Has the eyes. */
export const horsefront: EnemyDef = {
  id: 'horsefront', name: 'Front Half', about: 'Has lost his other half. Put both on one thread, and stand back.', species: 'horse', kind: 'fluff', hp: 26, r: 15, mass: 1.4, speed: 108, weight: 7, contact: 0, cost: 3, loot: 1.5,
  *brain(e, w) {
    stageOf(w);
    e.setAnim('dizzy');
    e.n['went'] = 1;
    yield* wait(e, 1.15);
    while (true) {
      if (e.strung) yield* tangled(e);
      const q = other(e, w);
      if (q) {
        e.setAnim('seek');
        const d = dist(e.x, e.y, q.x, q.y);
        if (d > 40 || q.strung || q.stun > 0) {
          if (d > 26) go(e, w, q.x - e.x, q.y - e.y, e.def.speed);
          else stop(e);
          yield;
          continue;
        }
        // Found him. Turn round, breathe in, do up the buttons.
        stop(e);
        e.setAnim('button');
        q.n['hold'] = w.t + 0.75;
        for (let t = 0; t < 0.7 && !e.strung && !q.strung && !q.dead && !q.yank; t += w.dt) {
          const a = Math.atan2(e.y - q.y, e.x - q.x), mx = (e.x + q.x) / 2, my = (e.y + q.y) / 2;
          e.face = q.face = a;
          e.vx = (mx + Math.cos(a) * 22 - e.x) * 8;
          e.vy = (my + Math.sin(a) * 22 - e.y) * 8;
          q.vx = (mx - Math.cos(a) * 22 - q.x) * 8;
          q.vy = (my - Math.sin(a) * 22 - q.y) * 8;
          yield;
        }
        if (e.strung || q.strung || q.dead || q.yank) continue;
        const h = w.spawn('horse', (e.x + q.x) / 2, (e.y + q.y) / 2, { tear: e.tear });
        h.maxHp = e.maxHp + q.maxHp;
        h.hp = e.hp + q.hp;
        h.face = e.face;
        h.poor = e.poor || q.poor;
        const hat = hatOn(e, w);
        if (hat) {
          h.n['wig'] = hat.id;
          h.n['style'] = hat.n['style'] ?? 0;
          hat.n['on'] = h.id;
        }
        e.dead = q.dead = true;
        sfx(w, 'ui.ok', h.x, h.y, 1.4);
        return;
      }
      // On his own. Does the charge anyway, for form.
      e.setAnim('seek');
      yield* chase(e, w, 1.5, 150);
      if (e.strung) continue;
      if (!inView(w, e) || !w.mayStrike(e, 1.2)) {
        yield* wait(e, 0.3);
        continue;
      }
      stop(e);
      const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), L = 230;
      e.face = a;
      e.setAnim('paw');
      w.chalkLine(e.id, e.x, e.y, e.x + p.x * (L + 15), e.y + p.y * (L + 15), 30, 0.62);
      sfx(w, 'hoof', e.x, e.y, 0.8);
      if (!(yield* windup(e, w, 0.62))) continue;
      e.setAnim('charge');
      yield* rush(e, w, a, 520, L, () => bump(e, w, 15));
      e.setAnim('dizzy');
      yield* wait(e, 1);
    }
  },
};

/** Has not. Follows its nose, which is in the other half. Harmless, and rather low about it. */
export const horseback: EnemyDef = {
  id: 'horseback', name: 'Back Half', about: 'Harmless. Goes on the same thread as a front half, if you can.', species: 'horse', kind: 'fluff', hp: 26, r: 15, mass: 1.4, speed: 76, weight: 7, contact: 0, cost: 3, harmless: true, loot: 1.5,
  *brain(e, w) {
    stageOf(w);
    e.setAnim('dizzy');
    yield* wait(e, 1.3);
    let a = w.rng.angle(), next = 0;
    while (true) {
      if (e.strung) yield* tangled(e);
      if ((e.n['hold'] ?? 0) > w.t) {
        e.setAnim('button');
        yield;
        continue;
      }
      const q = other(e, w);
      if (!q) {
        e.setAnim('sulk');
        stop(e);
        yield;
        continue;
      }
      // Blunders about; knows roughly where he is wanted only by the shouting.
      e.setAnim('grope');
      if (clock(e) > next || e.n['wall']) {
        next = clock(e) + w.rng.range(0.4, 0.9);
        a = Math.atan2(q.y - e.y, q.x - e.x) + w.rng.spread(q.strung ? 0.35 : 1.5);
      }
      go(e, w, Math.cos(a), Math.sin(a), e.def.speed * (q.strung ? 1.5 : 1), 6);
      yield;
    }
  },
};

/** The horse as it was always meant to be. It is only ever on for a moment. */
export const steed: PropDef = { id: 'th-steed', r: 1, solid: false, fixed: true, weight: 0, mass: 1 };

/** Both halves, one thread, one knot. They have found each other, and it is thanks to you. */
const exeunt = (f: Enemy, b: Enemy, w: World, c: Cinch): void => {
  const x = c.ax, y = c.ay, L = 640;
  for (const h of [f, b]) {
    h.invuln = 0;
    w.kill(h, 'cinch');
  }
  // Whichever way does most harm.
  let best = 0, bs = -1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU, ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    let v = 0;
    for (const e of w.enemies) if (!e.dead && !e.hidden && segDist2(e.x, e.y, x, y, ex, ey) < (e.r + 30) ** 2) v += 2 + e.weight * 0.2;
    for (const t of w.tears) if (t.open && !t.dead && !t.mending && segDist2(t.x, t.y, x, y, ex, ey) < 50 ** 2) v += 5;
    if (v > bs) {
      bs = v;
      best = a;
    }
  }
  const dx = Math.cos(best), dy = Math.sin(best), p = w.addProp(steed, x, y), done = new Set<number>();
  p.yank = -1;
  p.n['a'] = best;
  sfx(w, 'neigh', x, y, 1.2);
  w.emit({ e: 'patch', id: 'exeunt', x, y });
  w.hazard({
    kind: 'th-stampede', x, y, r: 0, dur: 2.2, dmg: 0, data: c.total,
    tick: (h, ww, dt) => {
      const v = Math.min(720, 160 + h.t * 2200) * dt, ox = h.x, oy = h.y;
      p.px = ox;
      p.py = oy;
      p.x = h.x = ox + dx * v;
      p.y = h.y = oy + dy * v;
      if (Math.floor(h.t * 10) !== Math.floor((h.t - dt) * 10)) sfx(ww, 'hoof', h.x, h.y, 1.2);
      const off = !ww.arena.inside(h.x, h.y);
      p.n['off'] = off ? (p.n['off'] ?? 0) + dt : 0;
      for (const e of ww.enemies) {
        if (e.dead || e.hidden || e.yank || done.has(e.id) || segDist2(e.x, e.y, ox, oy, h.x, h.y) > (e.r + 32) ** 2) continue;
        done.add(e.id);
        const side = (e.x - h.x) * -dy + (e.y - h.y) * dx > 0 ? 1 : -1;
        e.kx += dx * 330 - dy * side * 260;
        e.ky += dy * 330 + dx * side * 260;
        e.stun = Math.max(e.stun, 1);
        ww.damage(e, h.data * 0.9, 'impact', dx, dy, true);
        ww.emit({ e: 'slam', x: e.x, y: e.y, power: 380 });
      }
      for (const t of ww.tears) {
        if (!t.open || t.dead || t.mending || guarded(t) || done.has(t.id) || segDist2(t.x, t.y, ox, oy, h.x, h.y) > 46 ** 2) continue;
        done.add(t.id);
        ww.strain(t, Math.round(h.data * 0.5));
      }
      if ((p.n['off'] ?? 0) > 0.5 || h.t > 2.1) p.dead = h.dead = true;
    },
  });
};

// ------------------------------------------------------------------ Prompter

const HURRY = 0.45;

/** Knows the next line, and cannot wait to get to it. */
const hurry = (e: Enemy, w: World, dt: number): void => {
  e.n['cue']! -= dt;
  // Quicker on their feet, and quicker to try again. Never quicker with a blow that has already been chalked.
  if (!free(e) || e.stun > 0 || w.chalks.some((c) => c.owner === e.id)) return;
  e.n['clock'] = clock(e) + dt * HURRY;
  e.animT += dt * HURRY;
  if (!e.fixed) {
    e.x += e.vx * dt * HURRY;
    e.y += e.vy * dt * HURRY;
  }
};

/** You have caught a word meant for somebody else. They stand there; you know what comes next. */
const dry = (s: Shot, w: World): void => {
  const st = stageOf(w), p = w.player;
  if (st.cue <= 0) w.hazard({ kind: 'th-cue', x: p.x, y: p.y, r: 12, dur: 99, dmg: 0, data: 1, tick: (h, ww) => { h.x = ww.player.x; h.y = ww.player.y; if (st.cue <= 0) h.dead = true; } });
  st.cue = Math.min(5, Math.max(0, st.cue) + 0.9);
  const e = w.enemies.find((q) => q.id === s.n['to']);
  if (!e || !free(e) || e.boss) return;
  e.n['cue'] = 0;
  e.stun = Math.max(e.stun, 0.8);
  w.dropChalk(e.id);
};

const word = (e: Enemy, w: World, to: Enemy | null, a: number, i: number): void => {
  const s = w.shoot({
    kind: `word${i % 3}`, x: e.x + Math.cos(a) * 20, y: e.y + Math.sin(a) * 20, vx: Math.cos(a) * 205, vy: Math.sin(a) * 205, r: 7, life: 5, weight: 2, owner: e.id,
    tick: (me, ww, dt) => {
      const q = to && !to.dead && !to.hidden ? to : null, tx = q ? q.x : ww.player.x, ty = q ? q.y : ww.player.y;
      if (to && !q) return;
      if (q && dist(me.x, me.y, tx, ty) < q.r + 9) {
        // Cue: up she goes.
        if (!q.n['cue'] || q.n['cue']! <= 0) ww.hazard({ kind: 'th-cue', x: q.x, y: q.y, r: q.r, dur: 99, dmg: 0, owner: q.id, tick: (h) => { h.x = q.x; h.y = q.y; if (q.dead || (q.n['cue'] ?? 0) <= 0) h.dead = true; } });
        q.n['cue'] = Math.min(5, Math.max(0, q.n['cue'] ?? 0) + 1.1);
        ww.endShot(me);
        return;
      }
      const v = len(me.vx, me.vy), b = Math.atan2(me.vy, me.vx), t = q ? 7 : 0.9, n = b + clamp(angleDiff(b, Math.atan2(ty - me.y, tx - me.x)), -t * dt, t * dt);
      me.vx = Math.cos(n) * v;
      me.vy = Math.sin(n) * v;
    },
  });
  s.species = 'shot:word';
  s.n['to'] = to?.id ?? 0;
};

/** Somewhere along the front, out of the way, with a view. */
const post = (e: Enemy, w: World): { x: number; y: number } => {
  const cells = w.arena.floorCells();
  let best = { x: e.x, y: e.y }, bs = -Infinity;
  for (let i = 0; i < 26; i++) {
    const c = w.rng.pick(cells), x = c.x + w.rng.spread(58), y = c.y + w.rng.spread(58), d = dist(x, y, w.player.x, w.player.y);
    let v = -Math.abs(d - 330) * 0.6 - (w.arena.isFloor(c.cx, c.cy + 1) ? 70 : 0);
    for (const t of w.tears) if (!t.dead) v -= Math.max(0, 150 - dist(x, y, t.x, t.y)) * 3;
    for (const p of w.props) v -= Math.max(0, 60 - dist(x, y, p.x, p.y)) * 4;
    for (const q of w.enemies) if (q !== e && q.def === prompter) v -= Math.max(0, 300 - dist(x, y, q.x, q.y));
    if (v > bs) {
      bs = v;
      best = { x, y };
    }
  }
  return best;
};

/** In a hooded box let into the floor. Feeds the others their lines; is all ears and no armour while doing it. */
export const prompter: EnemyDef = {
  id: 'prompter', name: 'Prompter', about: 'Shut tight, until somebody needs a line. That is your cue.', kind: 'steel', hp: 26, r: 18, mass: 6, speed: 0, weight: 9, contact: 0, cost: 4, wary: false, loot: 2.4, thread: 'over',
  guard: (e) => (e.guarding ? 'block' : 'ok'),
  *brain(e, w) {
    stageOf(w);
    if (!e.fixed && !e.strung) {
      // Down through the boards, and up again where he belongs.
      e.setAnim('sink');
      yield* wait(e, 0.35);
      if (!e.strung) {
        e.hidden = true;
        const q = post(e, w);
        e.x = e.px = q.x;
        e.y = e.py = q.y;
        e.kx = e.ky = 0;
        yield* wait(e, 0.35);
        e.hidden = false;
        sfx(w, 'ui.page', e.x, e.y, 1.2);
      }
      e.fixed = true;
      e.setAnim('rise');
      yield* wait(e, 0.4);
    }
    while (true) {
      if (e.strung) yield* tangled(e);
      e.setAnim('shut');
      e.guarding = true;
      e.n['to'] = 0;
      yield* wait(e, w.rng.range(1.5, 2.2));
      if (e.strung) continue;
      // Whoever is nearest and not already saying something.
      let to: Enemy | null = null, bs = Infinity;
      for (const q of w.enemies) {
        if (q === e || !free(q) || q.def === prompter || q.boss || (q.n['cue'] ?? 0) > 0.5) continue;
        const d = dist(e.x, e.y, q.x, q.y) - q.weight * 14;
        if (d < 520 && d < bs) {
          bs = d;
          to = q;
        }
      }
      if (!to && (!inView(w, e) || !w.mayStrike(e, 1.6))) continue;
      const t: { x: number; y: number } = to ?? w.player, a = Math.atan2(t.y - e.y, t.x - e.x);
      e.guarding = false;
      e.face = a;
      e.setAnim('open');
      sfx(w, 'ui.page', e.x, e.y, 0.8);
      if (!to) w.chalkLine(e.id, e.x, e.y, e.x + Math.cos(a) * 200, e.y + Math.sin(a) * 200, 16, 0.6);
      if (!(yield* windup(e, w, 0.6))) continue;
      e.setAnim('speak');
      for (let i = 0; i < 5 && !e.strung; i++) {
        if (to?.dead) to = null;
        const q: { x: number; y: number } = to ?? w.player, b = Math.atan2(q.y - e.y, q.x - e.x);
        e.face = b;
        word(e, w, to, b, i);
        sfx(w, 'flutter', e.x, e.y, 1.3);
        yield* wait(e, 0.17);
      }
      e.setAnim('open');
      yield* wait(e, 0.9);
    }
  },
};

// ------------------------------------------------------------------ Stagehand

/** How high a bag hangs, and how wide it lands. */
export const LIFT = 84;
export const THUD = 58;
/** Seconds he takes to let go of it, and seconds it takes to arrive. */
const HEAVE = 0.64;
const DROP = 0.167;

const letGo = (p: Prop, dmg: number, you: boolean): void => {
  p.yank = 0;
  p.n['v'] = 0;
  p.n['dmg'] = dmg;
  p.n['you'] = you ? 1 : 0;
};

/** A sandbag, on or off its rope. On the floor it is yours: heavy, slow to slide, stops people dead. */
export const sandbag: PropDef = {
  id: 'th-sandbag', name: 'Sandbag', about: 'Heavy. Whoever it lands beside will want to sit down.', kind: 'fluff', r: 17, solid: false, fixed: false, weight: 9, mass: 3,
  onTick: (p, w, dt) => {
    const h = p.n['h'] ?? 0;
    if (h <= 0) return;
    p.n['v'] = (p.n['v'] ?? 0) + 72 * dt;
    p.n['h'] = h - p.n['v'] * dt;
    if (p.n['h'] > 0) return;
    p.n['h'] = 0;
    p.n['fell'] = w.t;
    w.emit({ e: 'strike', x: p.x, y: p.y, kind: 'slam', r: THUD });
    const q = w.player, dmg = p.n['dmg'] ?? 0;
    if (p.n['you'] && dist(q.x, q.y, p.x, p.y) < THUD) w.hurt(1, p.x, p.y);
    if (dmg > 0) for (const e of w.enemies) {
      if (e.dead || e.hidden || e.yank || dist(e.x, e.y, p.x, p.y) > THUD + e.r * 0.4) continue;
      e.stun = Math.max(e.stun, 1.5);
      w.damage(e, dmg, 'impact', 0, 0, true);
    }
  },
  onLand: (p, w, _into, power) => {
    w.emit({ e: 'slam', x: p.x, y: p.y, power: 520 });
    for (const e of w.enemies) if (!e.dead && !e.boss && dist(e.x, e.y, p.x, p.y) < 86 + e.r) e.stun = Math.max(e.stun, 1.1);
    void power;
  },
};

/** A rope from somebody's hands to a bag in the air. Lay a stroke over it and see. */
export const rope = (w: World, bag: Prop, owner: number, hand: () => { x: number; y: number; up: number } | null, onCut: (c: Cross) => void): Hazard => {
  bag.yank = -1;
  return w.hazard({
    kind: 'th-rope', x: bag.x, y: bag.y, r: 0, dur: Infinity, dmg: 0, owner,
    tick: (h, ww) => {
      const p = hand();
      if (!p || bag.dead || bag.yank >= 0) {
        h.dead = true;
        if (bag.yank < 0) letGo(bag, 0, false);
        return;
      }
      h.x = p.x;
      h.y = p.y;
      h.x2 = bag.x;
      h.y2 = bag.y;
      h.data = p.up;
      const k = bag.n['h'] ?? 0;
      if (k < 0.3) return;
      // Over the rope as it lies on the floor, or over the rope as you see it: either will do.
      const c = liveCross(ww, p.x, p.y, bag.x, bag.y) ?? liveCross(ww, p.x, p.y - p.up, bag.x, bag.y - LIFT * k);
      if (!c) return;
      h.dead = true;
      ww.hazard({ kind: 'th-ropecut', x: h.x, y: h.y - p.up, x2: c.x, y2: c.y - p.up * 0.6, dur: 0.5, dmg: 0, data: 0 });
      letGo(bag, 28 * ww.hpScale, false);
      refund(ww);
      sfx(ww, 'snip', c.x, c.y, 0.8);
      ww.emit({ e: 'crossing', x: c.x, y: c.y, n: 1 });
      onCut(c);
    },
  });
};

/** He was leaning on that. */
function* pratfall(e: Enemy, w: World, away: number): Brain {
  e.setAnim('fall');
  // He has other things on his mind than needles.
  e.n['went'] = 1;
  e.armor = 0;
  stop(e);
  e.kx = Math.cos(away) * 190;
  e.ky = Math.sin(away) * 190;
  yield* wait(e, 0.3);
  w.emit({ e: 'slam', x: e.x, y: e.y, power: 360 });
  e.setAnim('down');
  yield* wait(e, 2.3);
  if (e.strung) yield* tangled(e);
  e.setAnim('getup');
  yield* wait(e, 0.5);
}

/** Works the flies. Keeps a sandbag over your head on the end of a long rope, and lets go. */
export const stagehand: EnemyDef = {
  id: 'stagehand', name: 'Stagehand', about: 'Hangs a sandbag over you on a rope. Lunge across the rope.', kind: 'fluff', hp: 52, r: 21, mass: 4, speed: 58, weight: 14, contact: 0, cost: 6, wary: true, loot: 3, armor: 10, thread: 'over',
  *brain(e, w) {
    stageOf(w);
    e.armor = e.def.armor!;
    while (true) {
      if (e.strung) yield* tangled(e);
      // Any bag that is lying about, or one he brought.
      let bag: Prop | null = null, bd = 560;
      for (const p of w.props) if (p.def === sandbag && !p.dead && !p.yank && !p.strung && (p.n['h'] ?? 0) <= 0) {
        const d = dist(e.x, e.y, p.x, p.y);
        if (d < bd) {
          bd = d;
          bag = p;
        }
      }
      if (!bag && w.props.filter((p) => p.def === sandbag).length < 3) {
        const p = w.toPlayer(e), q = w.arena.resolve(e.x + p.x * 40, e.y + p.y * 40, 18);
        bag = w.addProp(sandbag, q.x, q.y);
      }
      if (!bag) {
        // Somebody has walked off with all of them.
        e.setAnim('walk');
        yield* chase(e, w, 1.2, 160);
        yield* wait(e, 0.4);
        continue;
      }
      const b = bag;
      if (bd > 250 && bd < 560) {
        e.setAnim('walk');
        for (const end = clock(e) + 1.6; clock(e) < end && dist(e.x, e.y, b.x, b.y) > 210 && !e.strung && !b.strung && !b.yank;) {
          go(e, w, b.x - e.x, b.y - e.y, e.def.speed * 1.3);
          yield;
        }
      }
      stop(e);
      e.face = Math.atan2(b.y - e.y, b.x - e.x);
      e.setAnim('throw');
      yield* wait(e, 0.42);
      if (e.strung || b.strung || b.yank || b.dead) continue;

      const line = rope(w, b, e.id, () => (e.dead || e.yank ? null : { x: e.x, y: e.y, up: 16 }), () => {
        e.stun = 0;
        w.dropChalk(e.id);
        e.brain = pratfall(e, w, Math.atan2(e.y - b.y, e.x - b.x));
      });
      b.n['h'] = 0.01;
      b.n['on'] = e.id;
      e.setAnim('haul');
      const t0 = clock(e);
      while (clock(e) - t0 < 0.8 && !line.dead) {
        const k = (clock(e) - t0) / 0.8;
        b.n['h'] = clamp(k * k * (3 - 2 * k), 0.01, 1);
        yield;
      }
      if (line.dead) continue;
      b.n['h'] = 1;

      // Over your head, or near enough; it swings, and he has to lean. On the thread, he is still holding on. Admirable.
      let vx = 0, vy = 0;
      while (!line.dead) {
        e.setAnim('hold');
        let on = 0;
        for (const end = clock(e) + 3.4; !line.dead; ) {
          const p = w.player, d = dist(b.x, b.y, p.x, p.y), k = 1 - Math.exp(-2.6 * w.dt), v = e.strung ? 0 : 205;
          const near = Math.min(1, d / 46);
          vx += (((p.x - b.x) / (d || 1)) * v * near - vx) * k;
          vy += (((p.y - b.y) / (d || 1)) * v * near - vy) * k;
          b.x += vx * w.dt;
          b.y += vy * w.dt;
          b.n['sw'] = vx;
          const r = w.arena.resolve(b.x, b.y, 8);
          b.x = r.x;
          b.y = r.y;
          const L = dist(e.x, e.y, b.x, b.y);
          e.face = Math.atan2(b.y - e.y, b.x - e.x);
          if (L > 235 && !e.strung) {
            e.vx = ((b.x - e.x) / L) * e.def.speed * Math.min(2, L / 235);
            e.vy = ((b.y - e.y) / L) * e.def.speed * Math.min(2, L / 235);
          } else stop(e);
          on = d < 32 ? on + w.dt : 0;
          if (!e.strung && (on > 0.12 || clock(e) > end) && w.mayStrike(e, 1)) break;
          yield;
        }
        stop(e);
        if (line.dead) break;
        e.setAnim('heave');
        // There until the bag is.
        const c = w.chalkCircle(e.id, b.x, b.y, THUD, HEAVE + DROP);
        b.n['shake'] = w.t + HEAVE;
        sfx(w, 'tear_hit', e.x, e.y, 0.5);
        const up = yield* windup(e, w, HEAVE);
        if (line.dead) break;
        if (!up) continue;
        c.owner = 0;
        line.dead = true;
        letGo(b, 14 * w.hpScale, true);
        e.setAnim('slack');
        yield* wait(e, 1.3);
      }
    }
  },
  onDeath: (e, w) => {
    for (const p of w.props) if (p.def === sandbag && p.yank < 0 && p.n['on'] === e.id) letGo(p, 0, false);
  },
};

// ------------------------------------------------------------------ Critic

/** What he sees through his glasses: two rounds, side by side. */
export const LENS = 52;
export const SPREAD = 33;
const FAR = 480;

/** The cold light itself. Not a thing you can touch. */
export const gaze: PropDef = { id: 'th-gaze', r: 1, solid: false, fixed: true, weight: 0, mass: 1 };

/** Is this spot under scrutiny? */
export const watched = (h: Hazard, x: number, y: number): boolean => h.kind === 'th-stare' && !h.dead && h.t > 0.25 && Math.min(dist(x, y, h.x - SPREAD, h.y), dist(x, y, h.x + SPREAD, h.y)) < LENS + 6;

const BIT: Record<PatternId, number> = { running: 1, zigzag: 2, cross: 4, star: 8, snowflake: 16, matched: 32, sampler: 64, basket: 128, whipstitch: 256 };

/** What a pull is worth to him. Something new, a great deal; something he has seen, less; nothing in particular, next to nothing. */
const review = (e: Enemy, s: Stage): number => {
  if (s.notice) return 2;
  if (!s.forms.length) return 0.25;
  return s.forms.some((f) => !((e.n['seen'] ?? 0) & BIT[f])) ? 1.5 : 0.7;
};

/** You pulled in front of him. */
const opinion = (h: Hazard, w: World, c: Cinch): void => {
  const e = w.enemies.find((q) => q.id === h.owner);
  if (!e || e.dead) return;
  const fresh = c.tally.patterns.filter((q) => !((e.n['seen'] ?? 0) & BIT[q.id])).length;
  for (const q of c.tally.patterns) e.n['seen'] = (e.n['seen'] ?? 0) | BIT[q.id];
  if (!fresh) return;
  // Lost for words. It will not last.
  h.dead = true;
  for (const p of w.props) if (p.def === gaze && dist(p.x, p.y, h.x, h.y) < 2) p.dead = true;
  e.n['moved'] = w.t + 2.6;
  // Speechless. Nobody in that state sees a needle coming.
  e.n['went'] = 1;
  w.dropButtons(e.x, e.y, fresh);
  sfx(w, 'ui.ok', e.x, e.y, 1.3);
};

/**
 * A stuffed shirt with opera glasses. What he is looking at is a cold pool on the floor, and it comes after you slowly: a pull that ends in it counts for half
 * unless there is a pattern in it. Show him one he has not seen and he is speechless.
 */
export const critic: EnemyDef = {
  id: 'critic', name: 'Critic', about: 'Plain work counts for half where he is looking. Draw something.', kind: 'fluff', hp: 28, r: 18, mass: 2.4, speed: 62, weight: 12, contact: 0, cost: 5, wary: true, loot: 3, thread: 'over',
  *brain(e, w) {
    stageOf(w);
    while (true) {
      if (e.strung) yield* tangled(e);
      if ((e.n['moved'] ?? 0) > w.t) {
        e.setAnim('moved');
        stop(e);
        yield;
        continue;
      }
      // Finds a good seat.
      e.setAnim('stroll');
      const side = w.rng.chance(0.5) ? 1 : -1;
      for (const end = clock(e) + w.rng.range(1, 1.8); clock(e) < end && !e.strung;) {
        const p = w.toPlayer(e), k = clamp((p.d - 285) / 60, -1, 1);
        go(e, w, p.x * k - p.y * side * 0.6, p.y * k + p.x * side * 0.6, e.def.speed);
        e.face = Math.atan2(p.y, p.x);
        yield;
      }
      if (e.strung) continue;
      stop(e);
      const p = w.toPlayer(e);
      e.face = Math.atan2(p.y, p.x);
      e.setAnim('raise');
      yield* wait(e, 0.6);
      if (e.strung) continue;
      e.setAnim('stare');
      const h = w.hazard({
        kind: 'th-stare', x: e.x + p.x * 90, y: e.y + p.y * 90, x2: e.x, y2: e.y, r: LENS, dur: 12, dmg: 0, owner: e.id,
        tick: (q, ww) => {
          if (mine(e) || ww.cleared) q.dead = true;
          beam.dead = q.dead;
          beam.x = beam.px = q.x;
          beam.y = beam.py = q.y;
        },
      });
      const beam = w.addProp(gaze, h.x, h.y);
      beam.yank = -1;
      let idle = 0, seen = 0, vx = 0, vy = 0;
      for (const end = clock(e) + 5.6; clock(e) < end && !h.dead && seen < 3;) {
        const q = w.player, d = dist(h.x, h.y, q.x, q.y) || 1, v = Math.min(1, d / 40) * (128 + Math.min(4, w.thread.beads.length) * 9), k = 1 - Math.exp(-3.4 * w.dt);
        vx += (((q.x - h.x) / d) * v - vx) * k;
        vy += (((q.y - h.y) / d) * v - vy) * k;
        h.x += vx * w.dt;
        h.y += vy * w.dt;
        const L = dist(h.x, h.y, e.x, e.y);
        if (L > FAR) {
          h.x = e.x + ((h.x - e.x) / L) * FAR;
          h.y = e.y + ((h.y - e.y) / L) * FAR;
        }
        h.x2 = e.x;
        h.y2 = e.y;
        e.face = Math.atan2(h.y - e.y, h.x - e.x);
        if (watched(h, q.x, q.y)) {
          seen += w.dt;
          idle = w.thread.empty ? idle + w.dt : 0;
          // Nothing is happening. He has a deadline.
          if (idle > 1.5) break;
        }
        yield;
      }
      h.dead = beam.dead = true;
      if (e.strung || (e.n['moved'] ?? 0) > w.t || seen < 0.4 || !inView(w, e) || !w.mayStrike(e, 1)) continue;
      e.setAnim('write');
      sfx(w, 'chalk', e.x, e.y, 0.8);
      if (!(yield* windup(e, w, 0.62)) || (e.n['moved'] ?? 0) > w.t) continue;
      const q = w.toPlayer(e);
      w.shoot({ kind: 'notice', x: e.x + q.x * 20, y: e.y + q.y * 20, vx: q.x * 215, vy: q.y * 215, r: 10, life: 5, weight: 6, owner: e.id });
      sfx(w, 'ui.page', e.x, e.y, 1.1);
      e.setAnim('polish');
      yield* wait(e, 1.4);
    }
  },
};

export const THEATRE: EnemyDef[] = [sequin, wig, dove, understudy, dancer, horse, horsefront, horseback, prompter, stagehand, critic];
export const THEATRE_PROPS: PropDef[] = [sandbag, steed, gaze];
