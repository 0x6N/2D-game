// "I'M FINE." Nell's own hand, awake at the wrong hour, undoing the ground as fast as you can sew it.
//
// She is not trying to hurt you. She has not noticed you. Everything she does is something a person does to
// cloth: chalks a line and rips along it, smooths out a crease, presses a corner flat, drums her fingers,
// picks off a loose thread. All the chalk that has ever warned you of anything was hers.
//
// She cannot be beaten, only out-stayed. She has no health: the bar is how many rips she has left in her, and
// it goes down when you mend them. And you cannot lose to her either. When you come apart, she mends you.
import type { BossDef } from '../biomes/types.ts';
import type { Enemy, EnemyDef, Tear } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Chalk } from '../../sim/types.ts';
import { strainAt } from '../../run/rooms.ts';
import { TAU, clamp, dist, lerp, segDist2, smoothstep } from '../../core/math.ts';
import { LINEN_FLOOR } from '../../art/floors.ts';
import { DEFAULT_MOOD, type Mood } from '../../gfx/renderer.ts';

type Act = Generator<void, void, void>;

/** Poses by number, so the state stays plain numbers. Matches NellPose. */
export const HAND_POSES = ['flat', 'ripper', 'point', 'pinch', 'needle'] as const;
const FLAT = 0, RIPPER = 1, POINT = 2, PINCH = 3, NEEDLE = 4;

/** Rows of the correspondence, in this arena. */
const ROWS = [-268, -134, 0, 134, 268];

export const NELL_MOOD: Mood = {
  ...DEFAULT_MOOD, ambient: 0x6f79ad, ambientK: 0.44, key: 0xffd9a6, keyK: 0.8, keyDir: [-0.5, -0.6, 0.62], void0: 0x090812, void1: 0x15122a, sat: 0.98, vignette: 0.52, bloom: 0.36,
};

export const nell: EnemyDef = {
  id: 'nell', name: 'I’m Fine', hp: 1e6, r: 10, mass: 1e6, speed: 0, weight: 0, contact: 0, cost: 99, loot: 0, rank: 'boss', flying: true, fixed: true, thread: 'over',
  *brain() {
    while (true) yield;
  },
};

const ease = (k: number): number => k * k * (3 - 2 * k);

function* wait(w: World, s: number): Act {
  for (let t = 0; t < s; t += w.dt) yield;
}
function* move(w: World, h: Enemy, x: number, y: number, s: number): Act {
  const a = h.n['hx']!, b = h.n['hy']!;
  for (let t = 0; t < s; t += w.dt) {
    const k = ease(clamp(t / s, 0, 1));
    h.n['hx'] = lerp(a, x, k);
    h.n['hy'] = lerp(b, y, k);
    yield;
  }
  h.n['hx'] = x;
  h.n['hy'] = y;
}
const pose = (h: Enemy, p: number): void => void (h.n['pose'] = p);
const sfx = (w: World, id: string, x: number, y: number, power = 1): void => w.emit({ e: 'sfx', id, x, y, power });
const say = (w: World, i: number): void => w.emit({ e: 'say', id: `boss.${i}`, x: 0, y: 0 });

/** Swaps what she is holding: out of the light, and back. */
function* change(w: World, h: Enemy, p: number, x: number, y: number, s = 0.7): Act {
  if (h.n['pose'] !== p) {
    yield* move(w, h, h.n['hx']! + 420, h.n['hy']! - 560, s * 0.5);
    pose(h, p);
    h.n['hx'] = x + 420;
    h.n['hy'] = y - 560;
  }
  yield* move(w, h, x, y, s * 0.6);
}

/** Anything soft under a moving hand is swept along with it. */
const sweepAside = (w: World, x: number, y: number, r: number, dx: number, dy: number, v: number): void => {
  for (const e of w.enemies) if (!e.dead && !e.hidden && !e.strung && !e.yank && dist(e.x, e.y, x, y) < r + e.r) {
    e.kx = dx * v;
    e.ky = dy * v;
    e.stun = Math.max(e.stun, 0.6);
  }
  for (const q of w.props) if (!q.fixed && dist(q.x, q.y, x, y) < r + q.r) {
    q.vx = dx * v;
    q.vy = dy * v;
  }
};

// ------------------------------------------------------------------ what she does

/** Chalks a line with one finger, then runs the ripper back along it. */
function* rip(w: World, h: Enemy, strain: number, brood: { burst: string[]; brood: string[] }, eyelets: number): Act {
  const L = eyelets * 46 + 24, p = w.player;
  let bx = 0, by = 0, ba = 0, bs = -Infinity;
  for (let k = 0; k < 24; k++) {
    const x = w.rng.range(-480, 480), y = w.rng.range(-255, 255), a = w.rng.pick([0, 0.1, -0.1, 0.6, -0.6, 1.3, -1.3]) + w.rng.spread(0.12);
    let v = w.rng.next();
    for (const t of w.tears) if (!t.dead) v -= Math.max(0, 330 - dist(t.x, t.y, x, y)) / 90;
    const d = dist(x, y, p.x, p.y);
    v -= Math.abs(d - 230) / 300;
    for (const s of [-1, 1]) if (!w.arena.inside(x + Math.cos(a) * (L / 2 + 20) * s, y + Math.sin(a) * (L / 2 + 20) * s, 40)) v -= 3;
    if (v > bs) {
      bs = v;
      bx = x;
      by = y;
      ba = a;
    }
  }
  const cx = Math.cos(ba) * (L / 2), cy = Math.sin(ba) * (L / 2), ax = bx - cx, ay = by - cy, zx = bx + cx, zy = by + cy;
  yield* change(w, h, POINT, ax, ay, 0.8);
  w.chalkLine(h.id, ax, ay, zx, zy, 26, 1.25);
  yield* move(w, h, zx, zy, 0.62);
  yield* change(w, h, RIPPER, zx, zy, 0.55);
  sfx(w, 'tear_open', bx, by, 0.7);
  h.n['press'] = 1;
  let px = zx, py = zy;
  for (let t = 0; t < 0.3; t += w.dt) {
    const k = clamp(t / 0.3, 0, 1);
    h.n['hx'] = lerp(zx, ax, k);
    h.n['hy'] = lerp(zy, ay, k);
    const x = h.n['hx'], y = h.n['hy'];
    if (segDist2(p.x, p.y, px, py, x, y) < (20 + p.r) ** 2) w.hurt(1, x, y);
    w.cutThread(px, py, x, y);
    px = x;
    py = y;
    yield;
  }
  h.n['press'] = 0;
  w.addTear({ x: bx, y: by, ang: ba, eyelets, strain: Math.round(strain), opensAt: 0, ...brood, every: 4, cap: 9, gust: 5, first: 3.4 });
  w.n['ripped'] = (w.n['ripped'] ?? 0) + 1;
  yield* move(w, h, ax + 90, ay - 110, 0.5);
}

/** The flat of the hand, all the way across, as you would do a tablecloth. */
function* smooth(w: World, h: Enemy, quick: number): Act {
  const p = w.player, across = w.rng.chance(0.62), R = 78, s = w.rng.chance(0.5) ? 1 : -1;
  const x0 = across ? -560 * s : clamp(p.x, -430, 430), y0 = across ? clamp(p.y, -250, 250) : -340 * s, x1 = across ? -x0 : x0, y1 = across ? y0 : -y0;
  yield* change(w, h, FLAT, x0, y0, 0.8);
  w.chalkLine(h.id, x0, y0, x1, y1, R * 2, 0.95 * quick);
  yield* wait(w, 0.95 * quick);
  const d = dist(x0, y0, x1, y1), v = 1150, dx = (x1 - x0) / d, dy = (y1 - y0) / d;
  sfx(w, 'swipe', x0, y0);
  h.n['press'] = 1;
  for (let g = 0; g < d; g += v * w.dt) {
    const x = x0 + dx * g, y = y0 + dy * g;
    h.n['hx'] = x;
    h.n['hy'] = y;
    if (dist(p.x, p.y, x, y) < R * 0.86 + p.r && w.hurt(1, x - dx * 60, y - dy * 60)) {
      p.kx = dx * 620;
      p.ky = dy * 620;
    }
    sweepAside(w, x, y, R, dx, dy, 760);
    yield;
  }
  h.n['press'] = 0;
  yield* wait(w, 0.35);
}

/** One finger, firmly, on a corner that will not lie down. */
function* press(w: World, h: Enemy, n: number, quick: number): Act {
  for (let i = 0; i < n; i++) {
    const p = w.player, q = w.arena.resolve(p.x + p.vx * 0.22, p.y + p.vy * 0.22, 40), x = q.x, y = q.y, r = 92, T = (i ? 0.62 : 0.85) * quick;
    w.chalkCircle(h.id, x, y, r, T);
    if (!i) yield* change(w, h, POINT, x + 40, y - 70, T * 0.8);
    else yield* move(w, h, x + 40, y - 70, T * 0.72);
    yield* move(w, h, x, y, T * (i ? 0.28 : 0.2));
    h.n['press'] = 1;
    w.emit({ e: 'strike', x, y, kind: 'slam', r });
    if (dist(p.x, p.y, x, y) < r + p.r * 0.4) w.hurt(1, x, y);
    for (const e of w.enemies) if (!e.dead && !e.hidden && !e.strung && !e.yank && dist(e.x, e.y, x, y) < r) {
      const d = dist(e.x, e.y, x, y) || 1;
      e.kx += ((e.x - x) / d) * 320;
      e.ky += ((e.y - y) / d) * 320;
      e.stun = Math.max(e.stun, 0.6);
    }
    yield* wait(w, 0.2);
    h.n['press'] = 0;
  }
  yield* wait(w, 0.3);
}

/** Four fingers, little one first. Then again. */
function* drum(w: World, h: Enemy, rounds: number, quick: number): Act {
  const p = w.player;
  yield* change(w, h, FLAT, clamp(p.x, -420, 420), clamp(p.y - 40, -240, 240), 0.8);
  for (let r = 0; r < rounds; r++) {
    const cx = clamp(p.x + p.vx * 0.3, -440, 440), cy = clamp(p.y + p.vy * 0.3, -240, 240), a0 = w.rng.spread(0.5) + (r % 2 ? Math.PI : 0), R = 60, spots: [number, number, Chalk][] = [];
    for (let i = 0; i < 4; i++) {
      const a = a0 + (i - 1.5) * 0.62, x = cx + Math.cos(a) * 118 - Math.cos(a0) * 92, y = cy + Math.sin(a) * 118 - Math.sin(a0) * 92;
      spots.push([x, y, w.chalkCircle(h.id, x, y, R, (0.78 + i * 0.15) * quick)]);
    }
    yield* move(w, h, cx, cy - 30, 0.72 * quick);
    for (const [x, y] of spots) {
      h.n['hx'] = lerp(h.n['hx']!, x, 0.6);
      h.n['hy'] = lerp(h.n['hy']!, y, 0.6);
      h.n['press'] = 1;
      w.emit({ e: 'strike', x, y, kind: 'tap', r: R });
      if (dist(p.x, p.y, x, y) < R + p.r * 0.4) w.hurt(1, x, y);
      yield* wait(w, 0.075);
      h.n['press'] = 0;
      yield* wait(w, 0.075 * quick);
    }
    yield* wait(w, 0.35);
  }
}

/** A bit of thread, sticking up. She picks it off. */
function* pinch(w: World, h: Enemy, quick: number): Act {
  const th = w.thread;
  let best = -1, bl = 0;
  th.strokes.forEach((s, i) => {
    const l = dist(s.x0, s.y0, s.x1, s.y1);
    if (l > bl) {
      bl = l;
      best = i;
    }
  });
  const s = th.strokes[best], p = w.player, x = s ? (s.x0 + s.x1) / 2 : p.x, y = s ? (s.y0 + s.y1) / 2 : p.y, r = 48;
  w.chalkCircle(h.id, x, y, r, 1.2 * quick);
  yield* change(w, h, PINCH, x + 24, y - 60, 0.9 * quick);
  h.n['press'] = -1;
  yield* move(w, h, x, y, 0.3 * quick);
  h.n['press'] = 0;
  sfx(w, 'snip', x, y, 0.8);
  if (dist(p.x, p.y, x, y) < r) w.hurt(1, x, y);
  // Whatever still runs under her fingers comes away with them.
  const k = w.thread.touching(x, y, r, w.t + 9, 0);
  if (k) w.snap('cut', k.k + 1);
  yield* move(w, h, x + 110, y - 150, 0.45);
}

/** One of your words, letter by letter. */
function* unpick(w: World, h: Enemy, row: number): Act {
  yield* change(w, h, RIPPER, 120, ROWS[row]!, 0.9);
  h.n['press'] = 0.6;
  for (let t = 0; t < 1.7; t += w.dt) {
    const k = clamp(t / 1.7, 0, 1);
    h.n['hx'] = lerp(160, -530, k);
    h.n['hy'] = ROWS[row]! + Math.sin(k * 22) * 12;
    w.n[`gone${row}`] = k;
    if (Math.floor(t * 9) !== Math.floor((t - w.dt) * 9)) sfx(w, 'snip', h.n['hx'], h.n['hy'], 0.4);
    yield;
  }
  w.n[`gone${row}`] = 1;
  h.n['press'] = 0;
}

/** You have come apart. She does what she does every morning. */
function* mendDoll(w: World, h: Enemy): Act {
  const p = w.player;
  p.state = 'held';
  p.vx = p.vy = p.kx = p.ky = 0;
  w.dropChalk(h.id);
  for (const e of w.enemies) if (!e.boss) e.stun = Math.max(e.stun, 3.2);
  for (const s of w.shots) w.endShot(s);
  say(w, 5);
  w.n['mending'] = 1;
  yield* change(w, h, NEEDLE, p.x + 16, p.y - 26, 0.9);
  for (let i = 0; i < 4; i++) {
    yield* move(w, h, p.x - 5 + i * 3, p.y - 2, 0.16);
    h.n['press'] = 1;
    sfx(w, 'stitch', p.x, p.y, 0.9);
    p.hp = Math.min(w.stats.maxHp, p.hp + 1);
    w.emit({ e: 'heal', amount: 1, hp: p.hp });
    yield* wait(w, 0.12);
    h.n['press'] = 0;
    yield* move(w, h, p.x + 22, p.y - 34, 0.18);
  }
  w.n['mended'] = (w.n['mended'] ?? 0) + 1;
  w.n['mending'] = 0;
  p.state = 'free';
  p.iframes = 1.4;
  p.charges = w.stats.pins;
}

// ------------------------------------------------------------------ the night

/** She cannot be lost to, so all that can go wrong with her is that it goes on. A rip that has been open for so long begins to draw together by itself, nearly, by so much of it a second. (Whoever comes with a good quilt never sees that.) And after so many seconds her hand begins to tire, and so many later it is as tired as it gets: the rips are half the size. */
const LONG = 13, DRAW = 0.034, LATE = 100, TIRED = 60;
const tiredness = (w: World): number => clamp((w.t - LATE) / TIRED, 0, 1);

const BROODS = [
  { burst: ['lint', 'lint', 'lint', 'moth', 'lint', 'moth'], brood: ['lint', 'moth', 'lint', 'lint', 'snippet', 'lint'] },
  { burst: ['lint', 'lint', 'lint', 'snippet', 'moth', 'lint', 'moth'], brood: ['lint', 'lint', 'moth', 'pincushion', 'lint', 'moth', 'lint', 'snippet'] },
  { burst: ['lint', 'lint', 'moth', 'lint', 'thimble', 'lint', 'moth'], brood: ['lint', 'moth', 'lint', 'snippet', 'lint', 'lint', 'pincushion', 'moth'] },
];

export const NELL: BossDef = {
  id: 'nell', saying: 'I’m fine', band: 4, music: 'final',
  mask: ['########', '########', '########', '########', '########'],
  start: { x: 0, y: 40 },
  enemies: [nell], floor: LINEN_FLOOR, mood: NELL_MOOD,
  lines: ['I’m fine.', 'I said I’m fine.', 'It’s late. You ought to be in bed.', 'I’m *fine*.', '...', 'Oh, look at the state of you.'],
  setup: (w, d) => {
    const h = w.spawn('nell', 0, 0);
    h.hidden = true;
    h.invuln = Infinity;
    h.n['hx'] = 700;
    h.n['hy'] = -900;
    h.n['pose'] = FLAT;
    w.boss = { name: 'I’m fine', hp: 1, max: 1, phase: 0 };
    w.n['strain'] = strainAt(d) * 0.62;
    // She will not let you fall apart. (However hard it was, and with however many threads left hanging.)
    w.mercy = (c) => {
      if (w.n['mending']) c.cancel = true;
      else if (!c.cancel && w.player.hp + w.player.shield - c.amount <= 0) {
        c.cancel = true;
        w.n['fell'] = 1;
      }
    };
  },
  *script(w) {
    const h = w.enemies.find((e) => e.def.id === 'nell')!, strain = w.n['strain']!;
    const acts = [{ n: 2, at: 1, eye: 4 }, { n: 3, at: 2, eye: 4 }, { n: 4, at: 2, eye: 5 }], all = acts.reduce((s, a) => s + a.n, 0);
    let shut = 0, last = '';
    const since = new Map<Tear, number>();
    const bar = (): void => {
      // What is left in her: the rips still to come, and what remains of the open ones.
      let open = 0;
      for (const t of w.tears) if (!t.dead) open += t.strain / t.maxStrain;
      const left = all - w.tearsShut - w.tears.filter((t) => !t.dead).length + open;
      w.boss!.hp = Math.max(0.012, left / all);
    };
    /** Runs one of her acts, but drops everything if you come apart in the middle of it. */
    const run = function* (g: Act): Act {
      while (true) {
        // (Never all the way: the last of it is always hers to do.)
        for (const t of w.tears) {
          if (t.dead) continue;
          if (!since.has(t)) since.set(t, w.t);
          if (w.t - since.get(t)! > LONG && t.strain > t.maxStrain * 0.14) t.strain -= t.maxStrain * DRAW * w.dt;
        }
        bar();
        if (w.n['fell']) {
          w.n['fell'] = 0;
          yield* mendDoll(w, h);
          return;
        }
        if (g.next().done) return;
        yield;
      }
    };
    w.tearTotal = 0;
    yield* wait(w, 1.6);
    say(w, 0);
    for (const [i, act] of acts.entries()) {
      w.boss!.phase = i;
      // (Counted when it is there, and not when she sets out to make it: she drops everything if you come apart, and that one would never be mended.)
      const before = w.n['ripped'] ?? 0, goal = shut + act.n, quick = [1, 0.9, 0.8][i]!;
      while (w.tearsShut < goal) {
        const open = w.tears.filter((t) => !t.dead).length;
        if ((w.n['ripped'] ?? 0) - before < act.n && open < act.at) {
          yield* run(rip(w, h, strain * (1 + i * 0.12) * lerp(1, 0.5, tiredness(w)), { burst: [...BROODS[i]!.burst], brood: BROODS[i]!.brood }, act.eye));
          yield* run(wait(w, 0.9 * quick));
          continue;
        }
        const busy = w.thread.beads.length >= 2;
        const pick = w.rng.weighted([['smooth', 3], ['press', 3], ['drum', i > 0 ? 3 : 0], ['pinch', i > 0 && busy ? 4 : 0]] as [string, number][], (q) => (q[0] === last ? q[1] * 0.25 : q[1]))[0];
        last = pick;
        yield* run(pick === 'smooth' ? smooth(w, h, quick) : pick === 'press' ? press(w, h, 1 + i, quick) : pick === 'drum' ? drum(w, h, i, quick) : pinch(w, h, quick));
        // She rests her hand, and does not quite know what to do with it.
        const p = w.player, rx = clamp(-p.x * 0.6, -380, 380), ry = clamp(-p.y * 0.6, -200, 200);
        yield* run(move(w, h, rx + 60, ry - 40, 0.55));
        yield* run(wait(w, [1.25, 0.95, 0.75][i]!));
      }
      shut = goal;
      bar();
      for (const e of w.enemies) if (!e.boss && !e.dead) w.kill(e, 'mend');
      if (i < acts.length - 1) {
        say(w, i + 1);
        yield* run(wait(w, 0.8));
        // It is a very small quarrel. She unpicks the last thing you said.
        yield* run(unpick(w, h, 4 - i));
        yield* run(wait(w, 0.5));
      }
    }
    // Nothing left to rip. There is only the first word.
    say(w, 3);
    yield* run(wait(w, 1));
    for (const r of [2, 1]) yield* run(unpick(w, h, r));
    yield* change(w, h, RIPPER, -200, ROWS[0]! + 10, 1.1);
    say(w, 4);
    for (let t = 0; t < 2.6; t += w.dt) {
      h.n['hx'] = -200 + Math.sin(w.t * 31) * 2.4 * smoothstep(0, 2, t);
      h.n['hy'] = ROWS[0]! + 10 + Math.sin(w.t * 27) * 2 * smoothstep(0, 2, t);
      yield;
    }
    // Not that one. She turns to the only other loose thread in the room.
    const p = w.player;
    let ring: Chalk | null = null;
    for (let t = 0; t < 1.7; t += w.dt) {
      const k = clamp(t / 1.7, 0, 1);
      if (!ring) ring = w.chalkCircle(h.id, p.x, p.y, 90, 1.75);
      if (ring.kind === 'circle') {
        ring.x = p.x;
        ring.y = p.y;
        ring.r = lerp(110, 30, k);
      }
      h.n['hx'] = lerp(h.n['hx']!, p.x + 60 * (1 - k), 0.05);
      h.n['hy'] = lerp(h.n['hy']!, p.y - 80 * (1 - k), 0.05);
      if (k > 0.7) w.slowmo(0.3, 0.2);
      yield;
    }
    w.n['caught'] = 1;
    p.state = 'held';
    p.vx = p.vy = 0;
    sfx(w, 'snip', p.x, p.y, 1.3);
    w.boss!.hp = 0;
    w.clear();
  },
};
void TAU;
