// "YOU'LL CATCH YOUR DEATH." Every coat, scarf and mitten in the house, tied into something loving that will not let go.
//
// It never strikes you. It dresses you. Four rules, all of them about string:
//   Held, then hugged.   Whatever of hers gets round you only holds. Lunge to wriggle out, go through her, or pull on her.
//                        Only when the ring fills does it cost you anything.
//   Coats go on whoever they land on.   On lint: heavier, better armoured. On you: held. On HER: pinned in her own sleeves.
//   Her wool catches on your thread.    A line on the floor is a washing line, and it is the only fence you have.
//                                       Pulling takes the fence away. What she has caught there she will tug loose.
//   One hand always comes to help the other.   Mittens on a string: tie both, pull, and the string goes tight across her back.
// Under each layer is a smaller one. Under all of them is a child's coat with a button missing.
import type { BossDef } from '../biomes/types.ts';
import { type Enemy, type EnemyDef, type Prop, type PropDef, Tear } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Brain, Chalk, Ent, Hazard } from '../../sim/types.ts';
import type { Cinch } from '../../sim/cinch.ts';
import { chase, clock, facePlayer, go, rush, stop, wait, wander } from '../../sim/brain.ts';
import { pieces } from '../../sim/patterns.ts';
import { TAU, clamp, clamp01, damp, dist, dist2, lerp, segDist2, segIntersect, smoothstep } from '../../core/math.ts';
import { deal } from '../../sim/deal.ts';
import { strainAt } from '../../run/rooms.ts';
import { windUp } from '../enemies/garden_more.ts';

// ---------------------------------------------------------------------------------------------- state

/** What has hold of her: the scarf, two mittens, a coat over the head, her arms, or the wool of the last act. */
export type Grip = 'scarf' | 'hands' | 'coat' | 'arms' | 'wool';

export interface Hold {
  by: Grip;
  /** Turns of wool still round the doll. Each lunge takes one off. */
  coils: number;
  max: number;
  t: number;
  /** Seconds until the hug. */
  T: number;
  /** Leash length when caught. */
  len0: number;
  /** 1 as a turn comes off, falling to 0. */
  pop: number;
  ring: Chalk;
  /** Did the lunge now in progress start outside her body? Only then does it count as going through. */
  outside: boolean;
  /** The stroke this wriggle is laying, tidied away afterwards if it caught nothing. */
  stroke: object | null;
  /** Is there a coat over her head, and which. */
  coat: boolean;
  v: number;
  big: boolean;
}

export type ScarfMode = 'home' | 'wind' | 'swing' | 'spent' | 'caught' | 'held' | 'off';
export type HandMode = 'none' | 'home' | 'reach' | 'clap' | 'clasp' | 'grip' | 'tied' | 'limp';

export const ROPE = 16;

export interface Smother {
  e: Enemy;
  /** 0 the heap, 1 the jumper, 2 the little coat. */
  ph: 0 | 1 | 2;
  begun: boolean;
  /** Shedding a layer: seconds into it, or -1. */
  shed: number;
  /** Ready to come out of this one. */
  turning: boolean;
  hold: Hold | null;
  /** Seconds into the hug, or -1. */
  hug: number;
  /** Seconds before anything may take hold again. */
  grace: number;
  /** Pinned in clothes that have landed on her. */
  bundle: { t: number; T: number; v: number; kind: 'coat' | 'greatcoat' | 'scarf' } | null;
  mood: string;
  moodT: number;
  // ---- scarf: a rope of nodes lying on the cloth
  scarf: ScarfMode;
  rx: number[];
  ry: number[];
  rpx: number[];
  rpy: number[];
  len: number;
  /** 0..1 how far off the floor she is holding it. */
  lift: number;
  swing: { a: number; dir: number; half: number; R: number; t: number; T: number } | null;
  /** Phrases since the last layer came off. Every other one she goes all the way round. */
  phrase: number;
  tail: Enemy | null;
  caughtT: number;
  // ---- mittens
  hands: { mode: HandMode; t: number; x: number; y: number; ax: number; ay: number; m: [Enemy | null, Enemy | null]; pairs: number; back: number; help: number; next: number; pinned: number; ring: Chalk | null };
  // ---- clothes in the air
  air: { p: Prop; x0: number; y0: number; x1: number; y1: number; r: number; t: number; T: number; v: number; big: boolean; ring: Chalk }[];
  // ---- the last act: wool laid on the floor behind it
  wool: { x0: number; y0: number; x1: number; y1: number; t: number }[];
  /** The same lines, for whoever is looking out for trouble. Being held is not being hurt, so these never hurt anybody. */
  flags: Hazard[];
  /** 0 slack .. 1 pulled tight. */
  taut: number;
  sewn: { x: number; y: number; t: number }[];
  /** Pulls that have one of her things on them. */
  watch: { c: Cinch; hands: boolean }[];
  /** The pull now landing went through her. */
  yanked: boolean;
  seen: number;
  lintT: number;
  /** Bobble hat left on the doll after a hug, in seconds. It is a good hat: it takes the next knock for her. */
  hat: number;
  hugs: number;
  /** How long the last layer has had nobody coming for it. */
  lonely: number;
  wrap: Prop | null;
  /** Never on the floor: it is only where the lint comes out of, for whoever lays it out. */
  seam: Tear;
  over: boolean;
}

const STATE = new WeakMap<World, Smother>();
export const smotherIn = (w: World): Smother | undefined => STATE.get(w);

const trail = (from: number, step: number): number[] => Array.from({ length: ROPE }, (_, i) => from + i * step);

const fresh = (e: Enemy): Smother => ({
  e, ph: 0, begun: false, shed: -1, turning: false, hold: null, hug: -1, grace: 0, bundle: null, mood: '', moodT: 0,
  scarf: 'home', rx: trail(e.x, 5.6), ry: trail(e.y, 1.5), rpx: trail(e.x, 5.6), rpy: trail(e.y, 1.5),
  len: 90, lift: 0, swing: null, phrase: 0, tail: null, caughtT: 0,
  hands: { mode: 'none', t: 0, x: 0, y: 0, ax: 1, ay: 0, m: [null, null], pairs: 0, back: 0, help: 0, next: 1.2, pinned: 0, ring: null },
  air: [], wool: [], flags: [], taut: 0, sewn: [], watch: [], yanked: false, seen: 0, lintT: 2.5, hat: 0, hugs: 0, lonely: 0, wrap: null, seam: new Tear(0, { x: e.x, y: e.y, ang: 0, eyelets: 1 }), over: false,
});

/** How much of her there is, in tears of her own depth. One place, so that it can be measured and moved. */
export const STUFFED = 88;
/** Nobody can keep this up for ever. After so many seconds everything tells on her a little more, and then a little more than that. */
const TIRED = { after: 95, more: 0.012 };
/** What her own things do to her, as shares of all there is of her: however poor the sewing, the right answer is worth having. */
const BITE = { coat: 0.022, greatcoat: 0.045, scarf: 0.012, cuffs: 0.045, trip: 0.045 } as const;
/** Loose things there should always be on the floor, whatever is already on the thread. */
const PLENTY = 7;
/** Her size under each layer. */
export const GIRTH = [58, 42, 25] as const;
const PACE = [50, 84, 150] as const;
/** Fraction of her stuffing at which the next layer comes off. */
const TURNS = [0.71, 0.36, 0] as const;
/** How many turns, and how long until the hug, under each layer. */
const GRIPS: Record<Grip, { coils: number; T: readonly [number, number, number] }> = {
  scarf: { coils: 5, T: [2.1, 1.65, 1.5] },
  arms: { coils: 4, T: [1.7, 1.45, 1.4] },
  hands: { coils: 4, T: [1.5, 1.5, 1.5] },
  coat: { coils: 4, T: [2.1, 1.8, 1.8] },
  wool: { coils: 4, T: [1.4, 1.4, 1.4] },
};
/** Chalk that belongs to nobody in particular, so that interrupting her does not rub it out. */
const RING = -77, HANDS = -78;
/** Arms, hands and coats take this long to close: a lunge that ends inside them has not got out. */
const CLOSING = 0.26;
/** What one more layer adds to the time you have, in seconds. */
const LAYER = 0.35;
/** Mittens: how wide they close, and how long they take to arrive. */
const REACH = 50, COMING = 0.6;

const sfx = (w: World, id: string, x: number, y: number, power = 1): void => w.emit({ e: 'sfx', id, x, y, power });
const say = (w: World, i: number): void => w.emit({ e: 'say', id: `boss.${i}`, x: 0, y: 0 });
const tick = (w: World, id: string): void => void (w.n[`smother.${id}`] = (w.n[`smother.${id}`] ?? 0) + 1);

/** Every straight piece of thread lying on the floor. Return true to stop. */
const laid = (w: World, f: (ax: number, ay: number, bx: number, by: number, k: number, at: number) => boolean | void): void => {
  const th = w.thread, n = th.strokes.length - (th.drawing ? 1 : 0);
  let done = false;
  for (let k = 0; k < n && !done; k++) pieces(th.strokes[k]!, (ax, ay, bx, by, at) => {
    if (!done && f(ax, ay, bx, by, k, at)) done = true;
  });
};

/** Your thread goes at stroke `k`, and everything older with it. Never the stroke you are in the middle of. */
const tearLoose = (w: World, k: number): void => {
  const n = Math.min(k + 1, w.thread.strokes.length - (w.thread.drawing ? 1 : 0));
  if (n > 0) w.snap('break', n);
};

// ---------------------------------------------------------------------------------------------- held, then hugged

/** Something of hers gets round the doll. It holds; it does not hurt. */
const grab = (w: World, s: Smother, by: Grip, v = 0, big = false): boolean => {
  const { coils, T: Ts } = GRIPS[by], T = Ts[s.ph];
  const p = w.player, e = s.e, on = s.hold;
  if (s.hug >= 0 || e.dead || s.shed >= 0 || w.cleared || p.state !== 'free') return false;
  if (on) {
    // Another layer, on top of the last: one more turn, and as long again as it takes to get out of it.
    on.coils = Math.min(6, on.coils + 1);
    on.max = Math.max(on.max, on.coils);
    on.T += LAYER;
    on.ring.dur += LAYER;
    if (by === 'coat') on.v = v, (on.big = big), (on.coat = true);
    sfx(w, 'loop', p.x, p.y);
    tick(w, 'layered');
    return true;
  }
  if (s.grace > 0 || p.iframes > 0) return false;
  s.hold = { by, coils, max: coils, t: 0, T, len0: dist(p.x, p.y, e.x, e.y), pop: 0, ring: w.chalkCircle(RING, p.x, p.y, 38, T), outside: false, stroke: null, v, big, coat: by === 'coat' };
  p.charges = Math.max(1, p.charges);
  p.vx = p.vy = p.kx = p.ky = 0;
  w.freeze(0.05);
  sfx(w, 'loop', p.x, p.y);
  tick(w, 'held');
  tick(w, `by-${by}`);
  return true;
};

type Out = 'wriggle' | 'through' | 'struck' | 'lapse' | 'hug';

const letGo = (w: World, s: Smother, how: Out, quiet = false): void => {
  const h = s.hold, p = w.player;
  if (!h) return;
  s.hold = null;
  h.ring.t = h.ring.dur;
  s.grace = how === 'hug' ? 1.8 : 1.2;
  tick(w, how);
  if (s.scarf === 'held') s.scarf = 'home';
  if (s.hands.mode === 'grip') s.hands.mode = 'limp', (s.hands.t = 0);
  if (h.by === 'wool') s.wool = [];
  if (h.coat && how !== 'hug') {
    // It slides off and lies there wondering what it did.
    const a = Math.atan2(p.ldy, p.ldx) + Math.PI, q = w.arena.resolve(p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40, 24);
    drop(w, q.x, q.y, h.v, h.big);
  }
  if (how === 'hug') return;
  p.iframes = Math.max(p.iframes, 0.4);
  sfx(w, 'slip', p.x, p.y);
  if (quiet) return;
  // All that affection with nobody in it: she topples.
  if (how === 'through') interrupt(w, s, 'dizzy', 1.15);
  else if (how === 'wriggle' && h.by !== 'coat') interrupt(w, s, 'stagger', 0.55);
  else if (how === 'struck') interrupt(w, s, 'stagger', 0.45);
};

/** Wriggling is not sewing: takes back the last stroke if there is nothing on it. */
const unpick = (w: World, st: object): void => {
  const th = w.thread, k = th.strokes.length - 1;
  if (k < 0 || th.strokes[k] !== st || th.drawing || th.beads.some((b) => b.k === k) || th.ends.some((q) => q.k === k) || th.laces.some((l) => l.k === k)) return;
  th.strokes.pop();
  th.born.pop();
  th.loops = th.loops.filter((c) => c.b !== k);
  th.read(w.levels);
};

const stepHold = (w: World, s: Smother, dt: number): void => {
  const h = s.hold, p = w.player, e = s.e;
  if (!h) return;
  if (p.state === 'dead') {
    s.hold = null;
    return;
  }
  h.t += dt;
  h.pop = Math.max(0, h.pop - dt * 4);
  // Nothing else can get at you in there. That is rather the point of it.
  p.iframes = Math.max(p.iframes, 0.06);
  if (p.state === 'lunge' && p.lungeT === 0) {
    h.coils--;
    h.pop = 1;
    h.outside = dist(p.x, p.y, e.x, e.y) > e.r + 16;
    h.stroke = w.thread.strokes[w.thread.strokes.length - 1] ?? null;
    p.charges = Math.min(w.stats.pins, p.charges + 1);
    sfx(w, 'crossing', p.x, p.y, 0.8);
    if (h.coils <= 0) return letGo(w, s, 'wriggle');
  }
  // Straight through her: two turns at once, and she has nothing in her arms but air.
  if (h.outside && p.state === 'lunge' && p.hits.has(e.id)) {
    h.outside = false;
    if (--h.coils <= 0) return letGo(w, s, 'through');
  }
  if (h.stroke && p.state !== 'lunge') {
    unpick(w, h.stroke);
    h.stroke = null;
    p.landT = 0;
  }
  const near = e.r * 0.75 + 12;
  let d = dist(p.x, p.y, e.x, e.y);
  if (h.by === 'coat') {
    // Blind, and up to the knees in somebody else's sleeves.
    if (p.state === 'free') {
      p.x = p.px + (p.x - p.px) * 0.35;
      p.y = p.py + (p.y - p.py) * 0.35;
    }
  } else {
    const L = lerp(Math.max(h.len0, near), near, smoothstep(0.1, 1, h.t / h.T)) + (p.state === 'lunge' ? 46 : 0);
    if (d > L) {
      const want = p.state === 'lunge' ? L : damp(d, L, 16, dt), q = w.arena.resolve(e.x + ((p.x - e.x) / d) * want, e.y + ((p.y - e.y) / d) * want, p.bodyR);
      p.x = q.x;
      p.y = q.y;
      d = want;
    }
  }
  h.ring.kind === 'circle' && ((h.ring.x = p.x), (h.ring.y = p.y + 6));
  if (h.t < h.T) return;
  if (h.by === 'coat' && d > e.r + 90) return letGo(w, s, 'lapse');
  if (p.state === 'lunge') {
    // Caught in mid-wriggle: the needle stops where it is.
    w.thread.drawing = false;
    w.thread.sort();
    w.thread.read(w.levels);
    p.hooked = null;
    p.flying = false;
    if (h.stroke) unpick(w, h.stroke);
  }
  letGo(w, s, 'hug');
  s.hug = 0;
  p.state = 'held';
  interrupt(w, s, 'hug', 9);
};

/** How long she will put up with the hat, in seconds. */
export const HAT = 14;
/** How far in front of her the doll is held, under each layer. */
const HELD = [11, 6, 9] as const;

/** In she goes. Pat, pat, and then the squeeze. */
const stepHug = (w: World, s: Smother, dt: number): void => {
  if (s.hug < 0) return;
  const p = w.player, e = s.e, was = s.hug;
  s.hug += dt;
  // Held in front, with her feet off the floor, the way a small child holds a doll.
  p.x = damp(p.x, e.x, 14, dt);
  p.y = damp(p.y, e.y + HELD[s.ph], 14, dt);
  p.aim = Math.PI / 2;
  for (const t of [0.3, 0.52]) if (was < t && s.hug >= t) sfx(w, 'lunge_end', e.x, e.y, 1.4);
  if (was < 0.7 && s.hug >= 0.7) sfx(w, 'heal', e.x, e.y, 0.7);
  if (s.hug < 0.84) return;
  s.hug = -1;
  s.hugs++;
  // There is always a hat to spare, until there isn't.
  s.hat = s.ph < 2 ? HAT : 0;
  p.state = 'free';
  p.iframes = 0;
  // Out in front, facing away, wearing a hat.
  const q = w.arena.resolve(e.x + e.r * 0.2, e.y + e.r * 0.62 + 20, p.bodyR);
  p.x = q.x;
  p.y = q.y;
  w.n['smother.squeeze'] = 1;
  // The last of them is the smallest, and holds on much the hardest. (Not so hard as to finish anybody who had two left.)
  w.hurt(s.ph === 2 && p.hp !== 2 ? 2 : 1, e.x, e.y);
  w.n['smother.squeeze'] = 0;
  s.grace = 2;
  interrupt(w, s, 'content', 0.95);
};

/** Chalk stays for exactly as long as there is something to be warned about. */
const linger = (c: Chalk): void => void (c.t = Math.min(c.t, c.dur - 0.02));

/** Drops whatever she was doing. The brain picks the mood up from the top. Taking a layer off, or having one put on, outranks everything. */
const interrupt = (w: World, s: Smother, mood: string, sec: number): void => {
  const e = s.e;
  if (e.dead || s.shed >= 0 || (s.bundle && mood !== 'bundled')) return;
  w.dropChalk(e.id);
  stop(e);
  s.mood = mood;
  s.moodT = sec;
  if (s.swing && s.scarf !== 'caught') endSwing(w, s, 'home');
  e.brain = e.def.brain(e, w);
};

// ---------------------------------------------------------------------------------------------- clothes

/** Puts a coat on the floor. */
const drop = (w: World, x: number, y: number, v: number, big = false): Enemy => {
  const c = w.spawn(big ? 'greatcoat' : 'coat', x, y);
  c.n['v'] = v;
  c.face = 0;
  return c;
};

/** Buttons a coat onto a piece of lint. It keeps its place on your thread, and weighs three times as much there. */
const dress = (w: World, q: Enemy, v: number): Enemy => {
  const t = w.spawn('tot', q.x, q.y);
  t.n['v'] = v;
  t.px = q.px;
  t.py = q.py;
  t.kx = q.kx;
  t.ky = q.ky;
  t.armor = Math.round(5 * w.hpScale);
  t.stun = 0.35;
  const b = [w.thread, w.fallen?.th].flatMap((th) => th?.beads ?? []).find((o) => o.ent === q);
  if (b) {
    b.ent = t;
    t.strung = 1;
  }
  q.dead = true;
  sfx(w, 'puff', t.x, t.y, 0.7);
  tick(w, 'dressed');
  return t;
};

const bare = (w: World, x: number, y: number, r: number): Enemy | null => w.nearestEnemy(x, y, r, (q) => q.def.id !== 'lint' || q.yank > 0 || q.emerge > 0);

const flat = (r: number, x: number, y: number, w: World): boolean => dist(x, y, w.player.x, w.player.y) < r + w.player.r * 0.4;

/** A coat goes up; whoever is underneath when it comes down is wearing it. */
const fling = (w: World, s: Smother, x1: number, y1: number, v: number, T: number, big = false, overhead = false): void => {
  const e = s.e, q = w.arena.resolve(x1, y1, big ? 60 : 34), r = big ? 86 : 54, x = q.x, y = q.y, p = w.addProp(smotherAir, e.x, e.y);
  p.yank = -1;
  p.n['v'] = v;
  p.n['big'] = big ? 1 : 0;
  p.n['h0'] = overhead ? [168, 128, 60][s.ph]! : 60;
  s.air.push({ p, x0: e.x, y0: e.y, x1: x, y1: y, r, t: 0, T, v, big, ring: w.chalkCircle(p.id, x, y, r, T) });
  sfx(w, 'swipe', e.x, e.y, 0.7);
};

const stepAir = (w: World, s: Smother, dt: number): void => {
  for (const a of s.air) {
    a.t += dt;
    const k = clamp01(a.t / a.T);
    a.p.x = lerp(a.x0, a.x1, k);
    a.p.y = lerp(a.y0, a.y1, k);
    a.p.n['k'] = k;
    if (a.t < a.T + CLOSING - 0.03) linger(a.ring);
    if (k < 1) continue;
    if (a.t - dt < a.T) {
      sfx(w, 'puff', a.x1, a.y1, a.big ? 1.3 : 1);
      w.emit({ e: 'strike', x: a.x1, y: a.y1, kind: 'sweep', r: a.r * 0.9 });
    }
    if (flat(a.r, a.x1, a.y1, w) && grab(w, s, 'coat', a.v, a.big)) {
      a.ring.t = a.ring.dur;
      a.p.dead = true;
      continue;
    }
    if (a.t < a.T + CLOSING) continue;
    a.p.dead = true;
    const q = a.big ? null : bare(w, a.x1, a.y1, a.r + 14);
    if (q) {
      dress(w, q, a.v);
      continue;
    }
    const c = drop(w, a.x1, a.y1, a.v, a.big);
    hang(w, c, a.r * 0.8);
    if (a.big) clatter(w, a.x1, a.y1, 3);
    else if (s.ph > 0 && w.rng.chance(0.5)) clatter(w, a.x1, a.y1, 1);
  }
  if (s.air.some((a) => a.p.dead)) s.air = s.air.filter((a) => !a.p.dead);
};

/**
 * What falls out of old pockets. They roll, and go on rolling, and come back off the skirting board; and any line you
 * have left lying about will stop them, and keep them.
 */
const mothballs = (w: World, e: Enemy, n: number, speed: number, a0: number, spread = TAU): void => {
  for (let i = 0; i < n; i++) {
    const a = a0 + (spread >= TAU ? (i / n) * TAU : (n === 1 ? 0 : i / (n - 1) - 0.5) * spread) + w.rng.spread(0.12), v = speed * w.rng.range(0.86, 1.1);
    w.shoot({
      kind: 'mothball', x: e.x + Math.cos(a) * e.r * 0.7, y: e.y + Math.sin(a) * e.r * 0.7, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 8, life: 6.5, weight: 2, owner: e.id,
      tick: (q, ww, dt) => {
        const hx = q.x + q.vx * dt * 2 + Math.sign(q.vx) * q.r, hy = q.y + q.vy * dt * 2 + Math.sign(q.vy) * q.r;
        if (!ww.arena.inside(hx, q.y)) q.vx = -q.vx;
        if (!ww.arena.inside(q.x, hy)) q.vy = -q.vy;
        const k = Math.exp(-0.09 * dt);
        q.vx *= k;
        q.vy *= k;
        q.spin += (Math.hypot(q.vx, q.vy) / q.r) * dt;
        const h = q.age > 0.15 && !ww.thread.empty ? ww.thread.touching(q.x, q.y, q.r * 0.6 + ww.stats.snagRadius, ww.t, 0.09) : null;
        if (!h) return;
        q.vx = q.vy = 0;
        ww.catch({ ent: q, how: 'snagged', k: h.k, u: h.u, hx: h.x, hy: h.y, t: ww.t });
        ww.emit({ e: 'snag', ent: q, x: h.x, y: h.y, n: ww.thread.beads.length });
      },
    });
  }
  sfx(w, 'button5', e.x, e.y, 0.8);
};

/** Lint, out of the seams, laid out the way a tear would: a row, a ring, a clump. There is always more. */
const shed = (w: World, s: Smother, n: number): void => {
  const e = s.e, t = s.seam;
  if (n <= 0) return;
  t.x = e.x;
  t.y = e.y;
  t.ang = w.rng.angle();
  deal(w, t, new Array<string>(n).fill('lint')).forEach((q, i) => {
    const dur = 0.5 + i * 0.02, l = w.spawn('lint', e.x, e.y, { emerge: dur });
    l.toss = { x0: e.x, y0: e.y, x1: q.x, y1: q.y, dur };
  });
  sfx(w, 'spawn', e.x, e.y, 0.9);
};
/** Clatter. */
const clatter = (w: World, x: number, y: number, n: number): void => {
  for (let i = 0; i < n; i++) {
    const a = w.rng.angle(), q = w.arena.resolve(x + Math.cos(a) * w.rng.range(70, 130), y + Math.sin(a) * w.rng.range(60, 110), 18), l = w.spawn('hanger', x, y, { emerge: 0.45 });
    l.toss = { x0: x, y0: y, x1: q.x, y1: q.y, dur: 0.45 };
  }
  sfx(w, 'pins', x, y, 0.7);
};
/** Mothballs still going about the place. The ones on your thread are yours. */
const rolling = (w: World): number => w.shots.filter((q) => !q.dead && !q.strung && !q.yank).length;
/** How much there is in the room, and how much of it is lying about waiting to be strung. */
const stock = (w: World): Enemy[] => w.enemies.filter((q) => !q.dead && !q.boss && !q.hidden && q.def.id !== 'scarfend');
const spare = (w: World): number => stock(w).filter((q) => !q.strung && !q.yank).length;

/** Anything of hers that comes down across your thread is on the line. */
const hang = (w: World, c: Enemy, r: number): boolean => {
  if (w.thread.empty) return false;
  const h = w.thread.touching(c.x, c.y, r, w.t, 0);
  if (!h) return false;
  c.x = c.px = lerp(c.x, h.x, 0.7);
  c.y = c.py = lerp(c.y, h.y, 0.7);
  w.catch({ ent: c, how: 'snagged', k: h.k, u: h.u, hx: h.x, hy: h.y, t: w.t });
  w.emit({ e: 'snag', ent: c, x: h.x, y: h.y, n: w.thread.beads.length });
  tick(w, 'hung');
  return true;
};

/** Her own clothes, thrown back at her. They fit. */
const bundle = (w: World, s: Smother, kind: 'coat' | 'greatcoat' | 'scarf', v: number): void => {
  const e = s.e;
  if (e.dead || s.shed >= 0) return;
  if (s.hold) letGo(w, s, 'struck');
  const T = kind === 'greatcoat' ? 2.8 : kind === 'scarf' ? 1.2 : 2;
  if (s.bundle) s.bundle.T = Math.max(s.bundle.T, s.bundle.t + T);
  else {
    s.bundle = { t: 0, T, v, kind };
    interrupt(w, s, 'bundled', T);
  }
  sfx(w, 'sewn', e.x, e.y);
  tick(w, 'bundled');
  w.damage(e, e.maxHp * BITE[kind], 'impact');
};

const onto = (kind: 'coat' | 'greatcoat' | 'scarf') => (e: Enemy, w: World, into: Ent): void => {
  const s = STATE.get(w);
  if (into.etype !== 'enemy' || into === e) return;
  const q = into as Enemy;
  if (s && q === s.e) {
    bundle(w, s, kind, e.n['v'] ?? 0);
    e.dead = true;
  } else if (kind === 'coat' && q.def.id === 'lint' && !q.dead) {
    // An odd thing to do on purpose, but it works.
    dress(w, q, e.n['v'] ?? 0);
    e.dead = true;
  }
};

/** An empty coat looking for somebody to keep warm. Harmless, heavy, and always lands on what you throw it at. */
const coatBrain = (big: boolean) => function* (e: Enemy, w: World): Brain {
  const R = big ? 84 : 50, near = big ? 128 : 88;
  e.setAnim('flat');
  yield* wait(e, big ? 1.9 : 2.4);
  while (true) {
    e.setAnim('stir');
    yield* wait(e, 0.5);
    e.setAnim('crawl');
    let ready = false;
    const end = clock(e) + 5;
    while (clock(e) < end && !ready) {
      if (e.strung) {
        e.setAnim('strung');
        stop(e);
        yield;
        continue;
      }
      e.setAnim('crawl');
      // At the end there is somebody colder than you.
      const s = STATE.get(w), cold = s && s.ph === 2 && !s.e.dead ? s.e : null;
      const rail = cold ? null : w.enemies.find((o) => o.def.id === 'hanger' && !o.dead && o.strung > 0 && !o.yank && dist(o.x, o.y, e.x, e.y) < 360);
      const q = big || rail || cold ? null : bare(w, e.x, e.y, 330), t = cold ?? rail ?? q ?? w.player, d = dist(t.x, t.y, e.x, e.y);
      if (s && cold && d < cold.r + (big ? 26 : 18) && !s.bundle && s.shed < 0 && s.hug < 0) {
        bundle(w, s, big ? 'greatcoat' : 'coat', e.n['v'] ?? 0);
        e.dead = true;
        return;
      }
      if (q && d < 30) {
        dress(w, q, e.n['v'] ?? 0);
        e.dead = true;
        return;
      }
      // Hauls itself along by the sleeves.
      const u = Math.max(0, Math.sin(e.animT * (big ? 4.4 : 6.2)));
      go(e, w, t.x - e.x, t.y - e.y, e.def.speed * (0.15 + 1.9 * u), 9);
      ready = !q && !rail && !cold && d < near && w.mayStrike(e, 1.2);
      yield;
    }
    if (!ready) continue;
    stop(e);
    e.setAnim('rear');
    const p = w.player, x = p.x, y = p.y, c = w.chalkCircle(e.id, x, y, R, big ? 0.8 : 0.66);
    e.face = Math.atan2(y - e.y, x - e.x);
    if (!(yield* windUp(e, w, c, c.dur - 0.14))) continue;
    e.setAnim('flop');
    const sx = e.x, sy = e.y, t1 = clock(e);
    while (clock(e) - t1 < 0.14) {
      const k = (clock(e) - t1) / 0.14;
      e.x = lerp(sx, x, k);
      e.y = lerp(sy, y, k);
      linger(c);
      yield;
    }
    const s = STATE.get(w);
    sfx(w, 'puff', x, y);
    const t2 = clock(e);
    while (s && clock(e) - t2 < CLOSING && !e.strung) {
      linger(c);
      if (flat(R, x, y, w) && grab(w, s, 'coat', e.n['v'] ?? 0, big)) {
        w.dropChalk(e.id);
        e.dead = true;
        return;
      }
      yield;
    }
    w.dropChalk(e.id);
    e.setAnim('flat');
    yield* wait(e, 1.7);
  }
};

export const coat: EnemyDef = {
  id: 'coat', name: 'Somebody\'s Coat', about: 'Goes on whoever it lands on. You, the lint, or her.', kind: 'button', hp: 24, r: 21, mass: 1.6, speed: 58, weight: 9, contact: 0, cost: 3, loot: 0.6, armor: 6,
  brain: coatBrain(false), onLand: onto('coat'),
};
export const greatcoat: EnemyDef = {
  id: 'greatcoat', name: 'The Good Coat', about: 'Heavy, and wants somebody in it. It will settle for her.', kind: 'button', hp: 60, r: 34, mass: 5, speed: 50, weight: 16, contact: 0, cost: 7, loot: 4, armor: 12,
  brain: coatBrain(true), onLand: onto('greatcoat'),
};

/** A wire hanger. All it has ever wanted is a rail, and your thread looks very like one. Coats follow it. */
export const hanger: EnemyDef = {
  id: 'hanger', name: 'Wire Hanger', about: 'Takes your thread for a rail. Coats follow it.', kind: 'steel', hp: 10, r: 14, mass: 0.5, speed: 150, weight: 5, contact: 0, cost: 2, loot: 0.4,
  *brain(e, w) {
    while (true) {
      e.setAnim('stand');
      stop(e);
      yield* wait(e, w.rng.range(0.16, 0.34));
      if (e.strung) continue;
      const q = w.thread.empty ? null : w.thread.touching(e.x, e.y, 420, w.t, 0.25), a = q ? Math.atan2(q.y - e.y, q.x - e.x) : w.rng.angle();
      e.setAnim('hop');
      e.animT = 0;
      e.face = a;
      const end = clock(e) + 0.3;
      while (clock(e) < end) {
        e.vx = Math.cos(a) * e.def.speed;
        e.vy = Math.sin(a) * e.def.speed;
        yield;
      }
    }
  },
};

/** Lint that has been told to wrap up. */
export const tot: EnemyDef = {
  id: 'tot', name: 'Lint, Wrapped Up Warm', about: 'Ordinary lint in a coat. Worth far more on a thread.', kind: 'button', hp: 18, r: 17, mass: 1.5, speed: 64, weight: 8, contact: 0, cost: 3, loot: 1, armor: 8,
  *brain(e, w) {
    yield* wander(e, w, w.rng.range(0.1, 0.5));
    while (true) {
      e.setAnim('walk');
      yield* chase(e, w, w.rng.range(1.4, 2.6));
      if (w.toPlayer(e).d < 145 && w.mayStrike(e, 1.1)) {
        stop(e);
        e.setAnim('ready');
        const p = w.toPlayer(e), a = Math.atan2(p.y, p.x);
        if (!(yield* windUp(e, w, w.chalkLine(e.id, e.x, e.y, e.x + Math.cos(a) * 118, e.y + Math.sin(a) * 118, 30, 0.55), 0.55))) continue;
        e.setAnim('hop');
        // It means well. It weighs what a coat weighs.
        yield* rush(e, w, a, 320, 118, () => void (!e.strung && dist(e.x, e.y, w.player.x, w.player.y) < e.r * 0.82 + w.player.r && w.hurt(1, e.x, e.y)));
        e.setAnim('sit');
        yield* wait(e, 0.85);
      }
    }
  },
};

// ---------------------------------------------------------------------------------------------- the scarf

/** The far end of the scarf. Only there to be caught. */
export const scarfend: EnemyDef = {
  id: 'scarfend', name: 'The End of the Scarf', about: 'Catches on any line you leave out. Pull before she does.', kind: 'fluff', hp: 30, r: 15, mass: 1, speed: 0, weight: 8, contact: 0, cost: 0, loot: 0, thread: 'catch',
  *brain() {
    while (true) yield;
  },
  onLand: onto('scarf'),
};

const endSwing = (w: World, s: Smother, to: ScarfMode): void => {
  s.swing = null;
  s.scarf = to;
  if (to === 'home' && s.tail) {
    s.tail.dead = true;
    s.tail = null;
  }
  void w;
};

/** How long the scarf takes to go round, how far its end lags its beginning; and how long the little one leans on its wool before it pulls. */
const SWING = 0.5, LAG = 0.15, HAUL = 0.55;

/** Where along the sweep a point of the scarf is: the far end follows the near end, as scarves do. */
const swingAngle = (q: { a: number; dir: number; half: number; t: number; T: number }, u: number): number =>
  q.a + q.dir * q.half * (2 * smoothstep(0, 1, clamp01((q.t - LAG * u) / q.T)) - 1);

const stepScarf = (w: World, s: Smother, dt: number): void => {
  const e = s.e, p = w.player, n = ROPE, x = s.rx, y = s.ry;
  const idle = [74, 96, 120][s.ph]!;
  s.len = damp(s.len, s.swing ? s.swing.R : s.scarf === 'home' ? idle : s.len, s.scarf === 'home' ? 7 : 20, dt);
  s.lift = damp(s.lift, s.scarf === 'wind' ? 1 : s.scarf === 'swing' ? 0.45 : s.scarf === 'held' || s.scarf === 'caught' ? 0.3 : 0, 9, dt);
  const seg = s.len / (n - 1);
  const pin = (i: number, X: number, Y: number): void => {
    x[i] = X;
    y[i] = Y;
  };
  // Verlet with the cloth's friction.
  const keep = Math.exp(-(s.scarf === 'spent' ? 9 : 6) * dt);
  for (let i = 1; i < n; i++) {
    const vx = (x[i]! - s.rpx[i]!) * keep, vy = (y[i]! - s.rpy[i]!) * keep;
    s.rpx[i] = x[i]!;
    s.rpy[i] = y[i]!;
    x[i]! += vx;
    y[i]! += vy;
  }
  const q = s.swing;
  if (q && (s.scarf === 'wind' || s.scarf === 'swing')) {
    q.t += dt;
    const wind = s.scarf === 'wind', k = wind ? 1 - Math.exp(-9 * dt) : 1;
    for (let i = 1; i < n; i++) {
      const u = i / (n - 1), a = wind ? q.a - q.dir * (q.half + 0.3 * u) : swingAngle(q, u);
      const r = u * q.R * (wind ? 0.5 : lerp(0.5, 1, clamp01(q.t / 0.13)));
      x[i] = lerp(x[i]!, e.x + Math.cos(a) * r, k);
      y[i] = lerp(y[i]!, e.y + Math.sin(a) * r, k);
    }
    if (!wind) sweepHits(w, s);
  }
  pin(0, e.x, e.y);
  if (s.scarf === 'held' && s.hold) {
    const d = dist(p.x, p.y, e.x, e.y);
    s.len = d * (p.state === 'lunge' ? 1 : 1.04) + 8;
    pin(n - 1, p.x, p.y);
  }
  if (s.tail && !s.tail.dead) {
    const t = s.tail;
    t.invuln = 1;
    if (t.strung || t.yank) {
      s.len = Math.max(s.len, dist(t.x, t.y, e.x, e.y));
      pin(n - 1, t.x, t.y);
    } else {
      t.x = x[n - 1]!;
      t.y = y[n - 1]!;
    }
  }
  const fixedTip = (s.scarf === 'held' && s.hold !== null) || (s.tail !== null && (s.tail.strung > 0 || s.tail.yank !== 0));
  if (s.scarf !== 'wind' && s.scarf !== 'swing') for (let it = 0; it < 5; it++) for (let i = 0; i + 1 < n; i++) {
    const dx = x[i + 1]! - x[i]!, dy = y[i + 1]! - y[i]!, d = Math.hypot(dx, dy) || 1;
    if (d <= seg) continue;
    const o = (d - seg) / d, a = i === 0 ? 0 : fixedTip && i + 1 === n - 1 ? 1 : 0.5, b = i === 0 ? 1 : fixedTip && i + 1 === n - 1 ? 0 : 0.5;
    x[i]! += dx * o * a;
    y[i]! += dy * o * a;
    x[i + 1]! -= dx * o * b;
    y[i + 1]! -= dy * o * b;
  }
  // Caught on your line: three good tugs, and then it takes the line with it.
  const t = s.tail;
  if (t && t.strung && s.scarf !== 'caught') {
    s.scarf = 'caught';
    s.caughtT = 0;
    s.swing = null;
    tick(w, 'caught');
    interrupt(w, s, 'tug', 9);
  }
  if (s.scarf === 'caught') {
    const was = s.caughtT;
    s.caughtT += dt;
    if (t && t.yank) return;
    if (!t || t.dead || !t.strung) {
      endSwing(w, s, 'home');
      interrupt(w, s, 'stagger', 0.2);
      return;
    }
    for (const c of [0.4, 0.8, 1.2]) if (was < c && s.caughtT >= c) {
      sfx(w, 'tear_hit', t.x, t.y, 0.8);
      e.n['jerk'] = 1;
    }
    if (s.caughtT >= 1.32) {
      const b = w.thread.beads.find((o) => o.ent === t);
      if (b) tearLoose(w, b.k);
      endSwing(w, s, 'home');
      interrupt(w, s, 'stagger', 0.25);
    }
  }
};

/** The scarf in flight: it takes hold of the first thing it meets, and your thread counts as a thing. */
const sweepHits = (w: World, s: Smother): void => {
  const e = s.e, p = w.player, n = ROPE, x = s.rx, y = s.ry;
  for (let i = 2; i + 1 < n; i++) {
    const ax = x[i]!, ay = y[i]!, bx = x[i + 1]!, by = y[i + 1]!;
    if (dist(bx, by, e.x, e.y) < e.r + 20) continue;
    let hit: { x: number; y: number } | null = null;
    // She holds the near half up at her shoulder. Only the far end trails along the floor, where thread is.
    if (i > n * 0.62) laid(w, (cx, cy, dx, dy) => {
      const h = segIntersect(ax, ay, bx, by, cx, cy, dx, dy);
      if (!h) return false;
      hit = { x: ax + (bx - ax) * h.t, y: ay + (by - ay) * h.t };
      return true;
    });
    if (hit) {
      const q: { x: number; y: number } = hit, h = w.thread.touching(q.x, q.y, 14, w.t, 0);
      if (!h) continue;
      const t = (s.tail = w.spawn('scarfend', q.x, q.y));
      t.invuln = 1;
      w.catch({ ent: t, how: 'snagged', k: h.k, u: h.u, hx: h.x, hy: h.y, t: w.t });
      w.emit({ e: 'snag', ent: t, x: h.x, y: h.y, n: w.thread.beads.length });
      s.len = dist(q.x, q.y, e.x, e.y);
      return;
    }
    if (segDist2(p.x, p.y, ax, ay, bx, by) < 19 * 19 && grab(w, s, 'scarf')) {
      s.swing = null;
      s.scarf = 'held';
      return;
    }
  }
};

// ---------------------------------------------------------------------------------------------- mittens on a string

export const mitten: EnemyDef = {
  id: 'mitten', name: 'Mitten on a String', about: 'Catch one and the other comes to help. Catch both, and pull.', kind: 'wing', hp: 64, r: 16, mass: 0.7, speed: 0, weight: 7, contact: 0, cost: 3, loot: 0.5, flying: true, thread: 'catch',
  *brain(e, w) {
    // Belongs to somebody. Without them it only drifts about.
    while (true) {
      if (STATE.get(w)?.hands.m.includes(e)) yield;
      else yield* wander(e, w, 1.5, 60);
    }
  },
};

/** String both and pull, and the cord comes tight across her back. */
const cuff = (w: World, s: Smother, c: Cinch): void => {
  const e = s.e;
  if (e.dead || s.shed >= 0) return;
  if (s.hold) letGo(w, s, 'struck');
  w.emit({ e: 'twang', x: e.x, y: e.y, r: 150 });
  w.damage(e, c.total + e.maxHp * BITE.cuffs, 'cinch');
  tick(w, 'cuffed');
  interrupt(w, s, 'cuffed', 1.5);
  s.hands.mode = 'limp';
  s.hands.t = -0.8;
};

const stepHands = (w: World, s: Smother, dt: number): void => {
  const h = s.hands, e = s.e, p = w.player;
  if (h.mode === 'none') return;
  h.t += dt;
  const [L, R] = h.m;
  // There is always another pair. It is never the same pair.
  for (const i of [0, 1] as const) if (h.m[i]?.dead) {
    h.m[i] = null;
    h.back = 3.2;
  }
  if (!h.m[0] || !h.m[1]) {
    h.back -= dt;
    if (h.back <= 0 && s.shed < 0 && !s.bundle) for (const i of [0, 1] as const) if (!h.m[i]) {
      const m = (h.m[i] = w.spawn('mitten', e.x + (i ? 1 : -1) * e.r, e.y));
      m.hidden = true;
      m.n['side'] = i ? 1 : -1;
      m.n['v'] = ++h.pairs;
    }
  }
  const tied = !!L && !!R && L.strung > 0 && R.strung > 0;
  if (tied && h.mode !== 'tied') {
    h.mode = 'tied';
    h.t = 0;
    sfx(w, 'tear_hit', e.x, e.y, 0.8);
    interrupt(w, s, 'tied', 9);
  }
  if (h.mode === 'tied') {
    if (!tied) {
      if (!L?.yank && !R?.yank) h.mode = 'home';
      if (s.mood === 'tied' || e.anim === 'tied') interrupt(w, s, 'stagger', 0.3);
    } else if (h.t > 2) {
      const b = Math.min(...w.thread.beads.filter((o) => o.ent === L || o.ent === R).map((o) => o.k));
      if (Number.isFinite(b)) tearLoose(w, b);
      for (const m of h.m) if (m) m.n['free'] = w.t + 2;
      h.mode = 'home';
      h.t = 0;
      interrupt(w, s, 'stagger', 0.4);
    }
  }
  // Give me your hand. Both of them. They do not wait for the rest of her.
  if (h.mode === 'home' && L && R && !L.strung && !R.strung && L.emerge <= 0 && R.emerge <= 0 && s.shed < 0 && !s.bundle && !s.hold && s.hug < 0 && p.state !== 'dead') {
    h.next -= dt;
    if (h.next <= 0) {
      const d = w.toPlayer(e), q = w.arena.resolve(p.x + p.vx * 0.2, p.y + p.vy * 0.2, 30);
      h.mode = 'reach';
      h.t = 0;
      h.next = w.rng.range(1, 1.6);
      h.x = q.x;
      h.y = q.y;
      // Left hand to the left, right hand to the right.
      const sg = d.y > 0.2 ? -1 : 1;
      h.ax = -d.y * sg;
      h.ay = d.x * sg;
      h.ring = w.chalkCircle(HANDS, h.x, h.y, REACH, COMING);
    }
  }
  // One hand cannot clap. Take hold of either and they have both forgotten what they came for.
  if ((h.mode === 'reach' || h.mode === 'clap') && (!L || !R || L.strung || R.strung || L.yank || R.yank)) {
    h.mode = 'home';
    h.t = 0;
    w.dropChalk(HANDS);
  }
  if (h.ring && (h.mode === 'reach' || h.mode === 'clap')) linger(h.ring);
  if (h.mode === 'reach' && h.t >= COMING) {
    h.mode = 'clap';
    h.t = 0;
  }
  if (h.mode === 'clap') {
    if (h.t - dt < 0.1 && h.t >= 0.1) {
      w.emit({ e: 'strike', x: h.x, y: h.y, kind: 'sweep', r: 44 });
      sfx(w, 'land', h.x, h.y);
    }
    const got = h.t >= 0.1 && flat(REACH, h.x, h.y, w) && grab(w, s, 'hands');
    if (got || h.t > 0.1 + CLOSING) {
      h.mode = got ? 'grip' : 'clasp';
      h.t = 0;
      w.dropChalk(HANDS);
    }
  }
  // Missed, they hold each other; and if you have sewn their string down, they stay there holding each other.
  if (h.mode === 'clasp') {
    if (s.sewn.length && h.pinned < 2.4) {
      h.pinned += dt;
      h.t = Math.min(h.t, 0.9);
    }
    if (h.t > 1.35) h.mode = 'home';
  } else h.pinned = 0;
  if (h.mode === 'limp' && h.t > 0.9) h.mode = 'home';
  for (const i of [0, 1] as const) {
    const m = h.m[i], o = h.m[1 - i], sd = i ? 1 : -1;
    if (!m || m.dead || m.yank || m.emerge > 0) continue;
    if (m.strung) {
      m.setAnim('strung');
      m.vx = m.vy = 0;
      continue;
    }
    let tx = e.x + sd * (e.r + 14), ty = e.y + 4, k = 9;
    // Up the sleeve, where nobody can get at them, unless they are wanted.
    const away = h.mode === 'home' && !(o && o.strung && !o.yank);
    if (!away) m.hidden = false;
    else if (!m.hidden && dist(m.x, m.y, tx, ty) < 26) m.hidden = true;
    if (h.mode === 'reach') {
      tx = h.x + h.ax * sd * 112;
      ty = h.y + h.ay * sd * 112;
      k = 9;
      m.setAnim('open');
    } else if (h.mode === 'clap') {
      tx = h.x + h.ax * sd * 12;
      ty = h.y + h.ay * sd * 12;
      k = 34;
      m.setAnim('open');
    } else if (h.mode === 'grip') {
      tx = p.x + h.ax * sd * 21;
      ty = p.y + h.ay * sd * 21;
      k = 40;
      m.setAnim('grip');
    } else if (h.mode === 'clasp') {
      tx = h.x + h.ax * sd * 11;
      ty = h.y + h.ay * sd * 11;
      k = 26;
      m.setAnim('clasp');
    } else if (h.mode === 'limp') {
      k = 0;
      m.setAnim('limp');
    } else if (o && o.strung && !o.yank) {
      // The other one is caught. It goes, at once, without thinking.
      m.setAnim('help');
      const d = dist(o.x, o.y, m.x, m.y) || 1;
      tx = o.x + ((m.x - o.x) / d) * 20;
      ty = o.y + ((m.y - o.y) / d) * 20;
      k = 5;
      if (d < 34) {
        h.help += dt;
        if (h.help > 0.95) {
          h.help = 0;
          const b = w.thread.beads.findIndex((q) => q.ent === o);
          if (b >= 0) w.thread.beads.splice(b, 1);
          o.strung = 0;
          o.n['free'] = w.t + 0.8;
          sfx(w, 'slip', o.x, o.y);
        }
      }
    } else m.setAnim('home');
    const lim = h.mode === 'home' ? 620 : 1500, vx = (tx - m.x) * k, vy = (ty - m.y) * k, v = Math.hypot(vx, vy), c = v > lim ? lim / v : 1;
    m.vx = vx * c;
    m.vy = vy * c;
    if (m.stun > 0 && h.mode !== 'clasp') m.vx = m.vy = 0;
  }
  if (!L?.strung && !R?.strung) h.help = 0;
};

// ---------------------------------------------------------------------------------------------- her string

interface Line { x0: number; y0: number; x1: number; y1: number }
/** The mittens' string, while it lies across the floor. */
const cords = (s: Smother): Line[] => {
  const h = s.hands, e = s.e;
  if (h.mode !== 'clasp') return [];
  return ([0, 1] as const).flatMap((i) => {
    const m = h.m[i];
    return m && !m.dead && !m.strung && !m.yank ? [{ x0: e.x + (i ? 1 : -1) * e.r * 0.8, y0: e.y, x1: m.x, y1: m.y }] : [];
  });
};

const flag = (w: World, s: Smother, lines: readonly Line[]): void => {
  while (s.flags.length < lines.length) s.flags.push(w.hazard({ kind: 'smother-line', x: 0, y: 0, dur: 1e9, r: 6, arm: 1e12, owner: s.e.id }));
  while (s.flags.length > lines.length) s.flags.pop()!.dead = true;
  lines.forEach((q, i) => Object.assign(s.flags[i]!, { x: q.x0, y: q.y0, x2: q.x1, y2: q.y1 }));
};

/** Her string is the same as yours. Walk into it and you are on it. Go across it with a needle and it is sewn to the quilt. */
const stepString = (w: World, s: Smother, dt: number): void => {
  for (const q of s.wool) q.t += dt;
  const lines: Line[] = s.wool.length ? s.wool : cords(s);
  flag(w, s, lines);
  if (!lines.length) {
    s.sewn = [];
    return;
  }
  const now: { x: number; y: number; t: number }[] = [];
  for (const q of lines) laid(w, (ax, ay, bx, by) => {
    const h = segIntersect(q.x0, q.y0, q.x1, q.y1, ax, ay, bx, by);
    if (!h) return;
    const x = q.x0 + (q.x1 - q.x0) * h.t, y = q.y0 + (q.y1 - q.y0) * h.t;
    if (dist(x, y, s.e.x, s.e.y) < s.e.r) return;
    const old = s.sewn.find((o) => dist2(o.x, o.y, x, y) < 64);
    if (!old) sfx(w, 'stitch', x, y, 0.9);
    now.push(old ? { ...old, t: old.t + dt } : { x, y, t: 0 });
  });
  s.sewn = now;
  const p = w.player;
  if (s.hold || p.state !== 'free') return;
  if (s.wool.length) {
    for (const q of s.wool) if (q.t > 0.12 && segDist2(p.x, p.y, q.x0, q.y0, q.x1, q.y1) < 15 * 15 && grab(w, s, 'wool')) return;
  } else if (s.hands.t > 0.3) for (const q of lines) if (dist(p.x, p.y, s.e.x, s.e.y) > s.e.r + 24 && segDist2(p.x, p.y, q.x0, q.y0, q.x1, q.y1) < 12 * 12 && grab(w, s, 'hands')) {
    s.hands.mode = 'grip';
    s.hands.t = 0;
    return;
  }
};

// ---------------------------------------------------------------------------------------------- how it behaves

function* sulk(e: Enemy, w: World, s: Smother): Brain {
  const mood = s.mood, sec = s.moodT;
  s.mood = '';
  s.moodT = 0;
  if (mood === 'bundled') return void (yield* bundled(e, w, s));
  e.setAnim(mood);
  e.animT = 0;
  if (mood === 'hug') while (s.hug >= 0) yield;
  else if (mood === 'tug') while (s.scarf === 'caught') yield;
  else if (mood === 'tied') while (s.hands.mode === 'tied') yield;
  else yield* wait(e, sec);
}

/** Arms pinned in her own sleeves. In the end the buttons go. */
function* bundled(e: Enemy, w: World, s: Smother): Brain {
  const last = s.ph === 2;
  e.setAnim(last ? 'warm' : 'bundled');
  e.animT = 0;
  while (s.bundle && s.bundle.t < s.bundle.T) {
    s.bundle.t += w.dt;
    yield;
  }
  const b = s.bundle;
  if (!b) return;
  if (last || b.kind === 'scarf') {
    // The little one does not throw it off. It only slips.
    s.bundle = null;
    if (b.kind !== 'scarf') {
      const q = w.arena.resolve(e.x + w.rng.spread(40), e.y + 34, 24);
      drop(w, q.x, q.y, b.v, b.kind === 'greatcoat');
    }
    return;
  }
  e.setAnim('strain');
  e.animT = 0;
  sfx(w, 'tear_hit', e.x, e.y, 0.9);
  yield* wait(e, 0.6);
  s.bundle = null;
  e.setAnim('burst');
  mothballs(w, e, 13, 205, w.rng.angle());
  sfx(w, 'cross_burst', e.x, e.y);
  const a = w.rng.angle(), R = w.rng.range(170, 260);
  fling(w, s, e.x + Math.cos(a) * R, e.y + Math.sin(a) * R * 0.8, b.v, 0.8, b.kind === 'greatcoat');
  yield* wait(e, 0.45);
}

/** She holds you with whatever she has, and comes the rest of the way herself. */
function* reelIn(e: Enemy, w: World, s: Smother): Brain {
  while (s.hold) {
    const h = s.hold, p = w.toPlayer(e);
    e.setAnim(h.by === 'arms' ? 'cuddle' : 'reel');
    facePlayer(e, w, 8);
    const v = h.by === 'coat' || h.by === 'hands' ? [118, 150, 170][s.ph]! : h.by === 'arms' ? 0 : PACE[s.ph] * 0.8;
    if (p.d > e.r + 14) go(e, w, p.x, p.y, v, 6);
    else {
      stop(e);
      // She has got to you: no need to wait for the wool.
      if (h.by === 'coat' && h.t > 0.7) h.t = Math.max(h.t, h.T);
    }
    yield;
  }
  stop(e);
}

function* shuffle(e: Enemy, w: World, s: Smother, sec: number): Brain {
  e.setAnim('walk');
  const end = clock(e) + sec;
  while (clock(e) < end) {
    const p = w.toPlayer(e);
    if (s.hold) return void (yield* reelIn(e, w, s));
    if (p.d > e.r + 40) go(e, w, p.x, p.y, PACE[s.ph], 5);
    else stop(e);
    facePlayer(e, w, 6);
    yield;
  }
  stop(e);
}

/** The long scarf, across you. It takes hold of the first thing it meets. */
function* sweep(e: Enemy, w: World, s: Smother, dir: number, half: number, R: number, wind: number, T = SWING): Brain {
  stop(e);
  const p = w.toPlayer(e), a = Math.atan2(p.y, p.x);
  e.face = a;
  e.n['dir'] = dir;
  e.setAnim('wind');
  e.animT = 0;
  s.swing = { a, dir, half, R, t: 0, T };
  s.scarf = 'wind';
  const c = w.chalkCone(e.id, e.x, e.y, R + 8, a, half, wind);
  if (!(yield* windUp(e, w, c, wind))) return;
  e.setAnim('swing');
  s.scarf = 'swing';
  s.swing.t = 0;
  sfx(w, 'swipe', e.x, e.y);
  while (s.scarf === 'swing' && s.swing && s.swing.t < T + LAG) {
    // It rubs the mark out as it goes: what is left of it is what is still to come.
    const k = smoothstep(0, 1, clamp01((s.swing.t - LAG) / T)), left = half * (1 - k);
    linger(c);
    if (c.kind === 'cone') (c.half = Math.max(0.02, left)), (c.ang = a + dir * (half - left));
    yield;
  }
  w.dropChalk(e.id);
  if (s.hold) return void (yield* reelIn(e, w, s));
  if (s.scarf !== 'swing') return;
  // Missed. It lies there, all the way out, for anybody to pick up.
  s.swing = null;
  s.scarf = 'spent';
  s.tail = w.spawn('scarfend', s.rx[ROPE - 1]!, s.ry[ROPE - 1]!);
  s.tail.invuln = 1;
  hang(w, s.tail, 16);
  e.setAnim('spent');
  yield* wait(e, 0.95);
  endSwing(w, s, 'home');
}

/** All the way round, and nowhere to stand but outside it, or behind a line of your own. */
const whirl = (e: Enemy, w: World, s: Smother, dir: number): Brain => sweep(e, w, s, dir, Math.PI, s.ph ? 272 : 286, s.ph ? 0.78 : 0.9, s.ph ? 1.05 : 1.2);

/** Turns out her pockets. */
function* pockets(e: Enemy, w: World, s: Smother, n: number): Brain {
  stop(e);
  e.setAnim('pockets');
  e.animT = 0;
  sfx(w, 'flutter', e.x, e.y);
  yield* wait(e, 0.62);
  // One pocket, and then the other.
  for (const k of [-1, 1]) {
    if (s.hold) return;
    const t = w.toPlayer(e);
    mothballs(w, e, n, 210 + k * 14, Math.atan2(t.y, t.x) + k * 0.16, 2.5);
    e.setAnim('emptied');
    e.animT = 0;
    yield* wait(e, 0.32);
  }
}

/** Come here. */
function* cuddle(e: Enemy, w: World, s: Smother): Brain {
  stop(e);
  e.setAnim('open');
  e.animT = 0;
  const R = e.r + 58, T = [0.62, 0.52, 0.5][s.ph]!, c = w.chalkCircle(e.id, e.x, e.y, R, T);
  if (!(yield* windUp(e, w, c, T))) return;
  e.setAnim('close');
  w.emit({ e: 'strike', x: e.x, y: e.y, kind: 'sweep', r: R * 0.8 });
  const end = clock(e) + CLOSING;
  while (clock(e) < end) {
    linger(c);
    if (dist(w.player.x, w.player.y, e.x, e.y) < R && grab(w, s, 'arms')) {
      w.dropChalk(e.id);
      return void (yield* reelIn(e, w, s));
    }
    yield;
  }
  w.dropChalk(e.id);
  yield* wait(e, 0.35);
}

/** Put your coat on. */
function* toss(e: Enemy, w: World, s: Smother, n: number): Brain {
  stop(e);
  e.setAnim('rummage');
  e.animT = 0;
  sfx(w, 'flutter', e.x, e.y);
  yield* wait(e, 0.4);
  for (let i = 0; i < n; i++) {
    const v = w.rng.int(0, 3);
    e.n['coat'] = v;
    e.setAnim('offer');
    e.animT = 0;
    yield* wait(e, 0.26);
    const q = i > 0 ? bare(w, e.x, e.y, 700) : null, p = w.player;
    if (q) fling(w, s, q.x + q.vx * 0.3, q.y + q.vy * 0.3, v, 0.72, false, true);
    else fling(w, s, p.x + p.vx * 0.22, p.y + p.vy * 0.22, v, 0.78, false, true);
    e.setAnim('throw');
    e.animT = 0;
    yield* wait(e, 0.22);
  }
}

const loose = (w: World): number => w.enemies.filter((q) => !q.dead && (q.def.id === 'coat' || q.def.id === 'greatcoat')).length;

/** Everything she does comes in phrases: a few beats run together, and then a rest long enough to be sorry in. */
function* rest(e: Enemy, w: World, s: Smother, sec: number): Brain {
  e.setAnim('rest');
  const end = clock(e) + sec;
  while (clock(e) < end) {
    if (s.hold) return void (yield* reelIn(e, w, s));
    facePlayer(e, w, 4);
    yield;
  }
}

function* heap(e: Enemy, w: World, s: Smother): Brain {
  const near = (): boolean => w.toPlayer(e).d < e.r + 80, dir = w.rng.chance(0.5) ? 1 : -1, k = w.rng.next();
  yield* shuffle(e, w, s, w.rng.range(0.3, 0.6));
  if (rolling(w) < 11) yield* pockets(e, w, s, 7);
  if (loose(w) + s.air.length < 3 && k < 0.45) {
    // Coats first, and while you are looking up, the scarf.
    yield* toss(e, w, s, 2);
    if (near()) yield* cuddle(e, w, s);
    else yield* sweep(e, w, s, dir, 1, 285, 0.62);
  } else if (near()) {
    yield* cuddle(e, w, s);
    yield* shuffle(e, w, s, 0.35);
    yield* near() ? cuddle(e, w, s) : sweep(e, w, s, dir, 1, 285, 0.62);
  } else {
    yield* sweep(e, w, s, dir, 1, 285, 0.68);
    yield* shuffle(e, w, s, 0.4);
    if (near()) yield* cuddle(e, w, s);
  }
  if (++s.phrase % 2 === 0) {
    yield* shuffle(e, w, s, 0.3);
    yield* whirl(e, w, s, -dir);
  }
  yield* rest(e, w, s, 0.45);
}

function* jumper(e: Enemy, w: World, s: Smother): Brain {
  const near = (): boolean => w.toPlayer(e).d < e.r + 70, dir = w.rng.chance(0.5) ? 1 : -1;
  yield* shuffle(e, w, s, w.rng.range(0.25, 0.5));
  if (rolling(w) < 11) yield* pockets(e, w, s, 6);
  yield* near() ? cuddle(e, w, s) : sweep(e, w, s, dir, 0.95, 275, 0.54);
  if (++s.phrase % 2 === 0) yield* whirl(e, w, s, -dir);
  else if (loose(w) + s.air.length < 2 && w.rng.chance(0.5)) yield* toss(e, w, s, 2);
  else {
    yield* shuffle(e, w, s, 0.3);
    yield* near() ? cuddle(e, w, s) : sweep(e, w, s, -dir, 0.95, 275, 0.5);
  }
  yield* rest(e, w, s, 0.35);
}

/** It has seen how you do it. It runs, and lays a line, and pulls. */
function* little(e: Enemy, w: World, s: Smother): Brain {
  // Keeps its distance while it gets its nerve up.
  e.setAnim('scurry');
  const end = clock(e) + w.rng.range(0.55, 0.9), side = w.rng.chance(0.5) ? 1 : -1;
  while (clock(e) < end) {
    const p = w.toPlayer(e), k = p.d < 190 ? -1 : p.d > 300 ? 1 : 0;
    go(e, w, p.x * k - p.y * side, p.y * k + p.x * side, PACE[2], 9);
    yield;
  }
  s.wool = [];
  s.taut = 0;
  // Nearer the end it runs further before it dares to stop.
  const runs = e.hp < e.maxHp * 0.15 ? 4 : 3;
  for (let i = 0; i < runs && !s.hold; i++) {
    stop(e);
    const p = w.player, t = w.toPlayer(e), a = Math.atan2(p.y + p.vy * 0.14 - e.y, p.x + p.vx * 0.14 - e.x), q = w.arena.resolve(e.x + Math.cos(a) * clamp(t.d + 95, 190, 360), e.y + Math.sin(a) * clamp(t.d + 95, 190, 360), 30);
    const x = q.x, y = q.y, T = i ? 0.45 : 0.52;
    e.face = a;
    e.setAnim('crouch');
    e.animT = 0;
    if (!(yield* windUp(e, w, w.chalkLine(e.id, e.x, e.y, x, y, 40, T), T))) return;
    e.setAnim('dash');
    e.animT = 0;
    sfx(w, 'lunge', e.x, e.y, 0.9);
    const st = { x0: e.x, y0: e.y, x1: e.x, y1: e.y, t: 0 }, L = dist(e.x, e.y, x, y) || 1, sx = e.x, sy = e.y;
    s.wool.push(st);
    let g = 0, met = false;
    while (g < L) {
      g = Math.min(L, g + 1050 * w.dt);
      e.x = lerp(sx, x, g / L);
      e.y = lerp(sy, y, g / L);
      st.x1 = e.x;
      st.y1 = e.y;
      if (!met && dist(e.x, e.y, w.player.x, w.player.y) < 30) met = grab(w, s, 'wool');
      yield;
    }
    e.setAnim('land');
    e.animT = 0;
    // There is a hole in its pocket.
    if (rolling(w) < 12) mothballs(w, e, 2, 195, Math.atan2(w.player.y - e.y, w.player.x - e.x) + w.rng.spread(0.3), 0.7);
    yield* wait(e, 0.16);
  }
  // And pulls.
  e.setAnim('haul');
  e.animT = 0;
  const marks = s.wool.map((q) => w.chalkLine(e.id, q.x0, q.y0, q.x1, q.y1, 30, HAUL));
  if (marks[0]) yield* windUp(e, w, marks[0], HAUL, () => marks.forEach((c) => (c.t = marks[0]!.t)));
  const n = s.sewn.length;
  s.taut = 1;
  sfx(w, 'taut', e.x, e.y);
  if (n > 0) {
    // You have sewn it to the floor.
    if (s.hold) letGo(w, s, 'struck', true);
    const q = s.sewn[0]!;
    e.setAnim('trip');
    e.animT = 0;
    tick(w, 'sewn');
    w.damage(e, e.maxHp * BITE.trip * (0.7 + 0.3 * Math.min(3, n)), 'impact');
    const t0 = clock(e), sx = e.x, sy = e.y, d = dist(q.x, q.y, sx, sy) || 1, k = Math.min(1, 130 / d);
    while (clock(e) - t0 < 0.2) {
      const u = smoothstep(0, 1, (clock(e) - t0) / 0.2);
      e.x = lerp(sx, lerp(sx, q.x, k), u);
      e.y = lerp(sy, lerp(sy, q.y, k), u);
      yield;
    }
    w.emit({ e: 'slam', x: e.x, y: e.y, power: 420 });
    s.wool = [];
    e.setAnim('down');
    yield* wait(e, 2);
    return;
  }
  if (!s.hold) for (const q of s.wool) if (segDist2(w.player.x, w.player.y, q.x0, q.y0, q.x1, q.y1) < 24 * 24 && grab(w, s, 'wool')) break;
  if (s.hold) {
    yield* reelIn(e, w, s);
    return;
  }
  s.wool = [];
  e.setAnim('shiver');
  yield* wait(e, 0.85);
}

/** A layer comes off. Somebody ought to say something. */
function* undress(e: Enemy, w: World, s: Smother): Brain {
  const first = s.ph === 0;
  s.shed = 0;
  s.bundle = null;
  if (s.swing) endSwing(w, s, 'home');
  e.setAnim(first ? 'unbutton' : 'overhead');
  e.animT = 0;
  const T = first ? 1.0 : 1.35;
  // Three buttons; or two goes at getting it over her head.
  const pops = first ? [0.34, 0.6, 0.82] : [0.1, 0.75];
  while (s.shed < T) {
    const was = s.shed;
    s.shed += w.dt;
    for (const t of pops) if (was < t && s.shed >= t) sfx(w, first ? 'button' : 'flutter', e.x, e.y, first ? 1.6 : 1);
    yield;
  }
  s.ph = first ? 1 : 2;
  s.phrase = 0;
  s.turning = false;
  e.r = GIRTH[s.ph];
  w.boss!.phase = s.ph;
  sfx(w, 'mend', e.x, e.y, 0.8);
  const p = w.player, a = Math.atan2(p.y - e.y, p.x - e.x) + (w.rng.chance(0.5) ? 0.9 : -0.9);
  if (first) {
    fling(w, s, e.x + Math.cos(a) * 210, e.y + Math.sin(a) * 170, 0, 0.95, true);
    s.hands.mode = 'home';
    s.hands.back = 0;
  } else {
    fling(w, s, e.x + Math.cos(a) * 190, e.y + Math.sin(a) * 150, 4, 0.95);
    // The string went with the jumper.
    for (const m of s.hands.m) if (m && !m.dead) w.kill(m, 'other');
    s.hands.mode = 'none';
    s.hands.m = [null, null];
  }
  shed(w, s, 5 + s.ph);
  // Some of the lining comes away with it. It is only wadding, but so are you.
  if (!first && p.hp < w.stats.maxHp) w.dropStuffing(e.x, e.y + e.r);
  e.setAnim(first ? 'bared' : 'cold');
  e.animT = 0;
  while (s.shed < T + (first ? 1.0 : 1.5)) {
    s.shed += w.dt;
    yield;
  }
  s.shed = -1;
}

export const smother: EnemyDef = {
  id: 'smother', name: 'You\'ll Catch Your Death', about: 'She throws you a coat. String it, finish on her, and pull.', hp: 100, r: GIRTH[0], mass: 80, speed: PACE[0], weight: 0, contact: 0, cost: 99, loot: 40, rank: 'boss', thread: 'over', kind: 'fluff',
  *brain(e, w) {
    const s = STATE.get(w);
    if (!s) return void (yield* wait(e, 1));
    if (s.mood) yield* sulk(e, w, s);
    if (!s.begun) {
      s.begun = true;
      e.setAnim('pile');
      yield* wait(e, 0.72);
      sfx(w, 'flutter', e.x, e.y);
      yield* wait(e, 0.28);
      e.setAnim('rise');
      sfx(w, 'puff', e.x, e.y);
      yield* wait(e, 0.9);
    }
    while (true) {
      if (s.hold) yield* reelIn(e, w, s);
      // Layers come off only when she is next on her feet.
      if (s.ph < 2 && e.hp <= e.maxHp * TURNS[s.ph] + 1) yield* undress(e, w, s);
      yield* [heap, jumper, little][s.ph]!(e, w, s);
    }
  },
  // Nobody has a layer off her that she did not take off herself.
  onHurt: (e, w) => {
    const s = STATE.get(w);
    if (!s) return;
    const floor = Math.ceil(e.maxHp * TURNS[s.ph]);
    if (s.ph === 2) {
      // The last of her does not come apart. It stops.
      if (e.hp <= 0) {
        e.hp = 1;
        s.over = true;
      }
      return;
    }
    if (e.hp <= floor) {
      e.hp = floor;
      if (s.shed < 0 && s.hug < 0 && !s.bundle && !s.turning) {
        s.turning = true;
        interrupt(w, s, 'stagger', 0.2);
      }
    }
  },
};

// ---------------------------------------------------------------------------------------------- props that are only pictures

/** A coat on its way down. */
export const smotherAir: PropDef = { id: 'smother-air', r: 10, solid: false, fixed: true, weight: 0, mass: 1 };
/** Whatever is wound round the doll. */
export const smotherWrap: PropDef = { id: 'smother-wrap', r: 10, solid: false, fixed: true, weight: 0, mass: 1 };
/** What is left. */
export const littleCoat: PropDef = { id: 'little-coat', r: 16, solid: false, fixed: true, weight: 0, mass: 1 };

// ---------------------------------------------------------------------------------------------- the room

/** Poses in which she has no arms to spare. */
const HELPLESS = new Set(['pile', 'rise', 'dizzy', 'stagger', 'tied', 'cuffed', 'strain', 'burst', 'content', 'hug', 'down', 'trip', 'cold', 'bared', 'dash']);

const oversee = (w: World, s: Smother, real: number): void => {
  // When something is caught the room holds its breath, and so does she.
  const dt = w.hushT > 0 ? real * 0.55 : real;
  const e = s.e, p = w.player;
  s.grace = Math.max(0, s.grace - dt);
  s.hat = Math.max(0, s.hat - dt);
  s.taut = damp(s.taut, 0, 5, dt);
  e.n['jerk'] = damp(e.n['jerk'] ?? 0, 0, 9, dt);
  // Pulls with her things on them.
  for (const c of w.cinches) if (c.id > s.seen) {
    s.seen = c.id;
    const on = (m: Enemy | null): boolean => !!m && (c.anchor.ent === m || c.flights.some((f) => f.ent === m));
    s.watch.push({ c, hands: on(s.hands.m[0]) && on(s.hands.m[1]) });
  }
  for (const q of s.watch) if (q.c.done) {
    // Holding on to you takes both hands. The harder a pull lands on her, the more turns of wool it costs her.
    if (s.hold && s.yanked) {
      s.hold.coils -= Math.max(1, Math.round((q.c.total / e.maxHp) * 170));
      s.hold.pop = 1;
      if (s.hold.coils <= 0) letGo(w, s, 'struck');
    }
    s.yanked = false;
    if (q.hands) cuff(w, s, q.c);
    if (s.tail && s.scarf === 'caught' && !s.tail.yank && !s.tail.strung) {
      // The scarf went somewhere, and she went with it.
      const dx = q.c.ax - e.x, dy = q.c.ay - e.y, d = Math.hypot(dx, dy) || 1;
      e.kx += (dx / d) * 380;
      e.ky += (dy / d) * 380;
      w.damage(e, q.c.total * 0.5, 'impact');
    }
  }
  if (s.watch.some((q) => q.c.done)) s.watch = s.watch.filter((q) => !q.c.done);
  // Walk into her arms and that is where you are.
  if (!s.hold && s.shed < 0 && s.begun && !s.bundle && !HELPLESS.has(e.anim) && dist(p.x, p.y, e.x, e.y) < e.r * 0.8 + p.r) {
    if (grab(w, s, 'arms')) interrupt(w, s, 'cuddle', 0);
  }
  stepHold(w, s, dt);
  stepHug(w, s, dt);
  stepScarf(w, s, dt);
  stepHands(w, s, dt);
  stepAir(w, s, dt);
  stepString(w, s, dt);
  if (s.wrap) {
    // Drawn just in front of the doll; or, while there is a hug on, just in front of the hug.
    const arms = s.hug >= 0 && s.ph < 2;
    s.wrap.x = arms ? e.x : p.x;
    s.wrap.y = arms ? e.y + 26 : p.y + 11;
  }
  // One of them always comes back for it.
  if (s.ph === 2 && s.shed < 0 && !s.bundle && loose(w) + s.air.length === 0) {
    s.lonely += dt;
    if (s.lonely > 3.2) {
      s.lonely = 0;
      const side = p.x > e.x ? -1 : 1, q = w.arena.resolve(side * w.arena.w, w.rng.spread(240), 30), c = drop(w, q.x, q.y, w.rng.int(0, 3));
      c.setAnim('stir');
    }
  }
  // Never leave her with nothing to throw.
  s.lintT -= dt;
  if (s.lintT <= 0 && s.begun && s.shed < 0) {
    // Every few seconds as a matter of course, and sooner than that if the floor is bare.
    const k = spare(w), n = Math.min(PLENTY - k, 20 - stock(w).length);
    if (n >= 3 && (k < 3 || s.lintT <= -1.2)) {
      shed(w, s, Math.min(6, n));
      s.lintT = 1.4;
    }
  }
};

export const SMOTHER: BossDef = {
  id: 'smother', saying: 'You\'ll catch your death', band: 1, music: 'smother',
  mask: ['.######.', '########', '########', '########', '.######.'],
  start: { x: 0, y: 250 },
  enemies: [smother, coat, greatcoat, tot, hanger, mitten, scarfend],
  props: [smotherAir, smotherWrap, littleCoat],
  lines: ['You\'ll catch your death.', 'Put something round your neck.', 'You\'re not going out like that.', 'It\'s cold out. That\'s all.'],
  setup: (w, d) => {
    // There is a great deal of lint in a coat, and no reason for it all to wait its turn.
    w.nerve += 1;
    const e = w.spawn('smother', 0, -110);
    e.maxHp = e.hp = Math.round(strainAt(d) * STUFFED);
    w.boss = { name: 'You\'ll catch your death', hp: e.hp, max: e.maxHp, phase: 0 };
    const s = fresh(e);
    STATE.set(w, s);
    s.wrap = w.addProp(smotherWrap, w.player.x, w.player.y);
    s.wrap.yank = -1;
    w.hazard({ kind: 'smother-floor', x: 0, y: 0, dur: 1e9, dmg: 0 });
    for (let i = 0; i < 6; i++) w.spawn('lint', -260 + i * 104, 20 + Math.abs(i - 2.5) * -34, { emerge: 0.5 });
  },
  *script(w) {
    const s = STATE.get(w)!, e = s.e;
    // Pinned in her own sleeves she cannot brace herself.
    w.hooks.push({ damage: (_w, c) => {
      if (c.ent !== e) return;
      if (s.bundle) c.amount *= 1.5;
      if (w.t > TIRED.after) c.amount *= 1 + (w.t - TIRED.after) * TIRED.more;
      if (s.hold && c.src === 'cinch') s.yanked = true;
    } });
    // Say what you like about her, it is a good hat.
    w.hooks.push({ hurt: (_w, c) => {
      if (s.hat <= 0 || w.n['smother.squeeze'] || c.cancel) return;
      s.hat = 0;
      c.cancel = true;
      tick(w, 'hat');
    } });
    say(w, 0);
    let ph = 0;
    while (!s.over) {
      w.boss!.hp = e.hp;
      if (s.ph > ph) {
        ph = s.ph;
        say(w, ph);
        w.slowmo(0.4, 0.45);
      }
      oversee(w, s, w.dt);
      yield;
    }
    w.boss!.hp = 0;
    if (w.player.state === 'held') w.player.state = 'free';
    if (s.hold) s.hold.ring.t = s.hold.ring.dur;
    s.hold = null;
    s.hug = -1;
    s.bundle = null;
    for (const a of s.air) a.p.dead = true;
    s.air = [];
    s.wool = [];
    s.sewn = [];
    flag(w, s, []);
    // Nobody is left to hold the hat on.
    s.hat = 0;
    if (s.wrap) s.wrap.dead = true;
    if (s.tail) s.tail.dead = true;
    w.emit({ e: 'die', ent: e, x: e.x, y: e.y, vx: 0, vy: 0, src: 'cinch', sewn: false });
    for (const h of w.hooks) h.kill?.(w, { enemy: e, src: 'cinch', sewn: false });
    // Still in the room, so that nobody looks away from it.
    e.brain = null;
    e.hidden = true;
    e.invuln = 1e9;
    stop(e);
    e.kx = e.ky = 0;
    // Nobody has the heart to go on with it.
    w.chalks = [];
    w.player.iframes = Math.max(w.player.iframes, 6);
    for (const q of w.enemies) if (q !== e && !q.dead) {
      q.brain = null;
      stop(q);
      q.setAnim(q.def.id === 'coat' || q.def.id === 'greatcoat' ? 'flat' : 'idle');
      // They give it a little room.
      const dx = q.x - e.x, dy = q.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (d < 96 && !q.strung) (q.kx = (dx / d) * (96 - d) * 7), (q.ky = (dy / d) * (96 - d) * 7);
    }
    // Nobody in it. There never was.
    const c = w.addProp(littleCoat, e.x, e.y);
    c.yank = -1;
    w.slowmo(0.25, 1.1);
    const t = w.t + 0.9;
    while (w.t < t) yield;
    say(w, 3);
    while (w.t < t + 1.5) yield;
    w.emit({ e: 'mend', ent: new Tear(w.id(), { x: c.x, y: c.y, ang: 0, eyelets: 2 }), x: c.x, y: c.y, clean: true, sewn: 0, last: true });
    // It had these in its pocket.
    w.dropButtons(c.x, c.y, e.def.loot * 0.5);
    w.clear();
  },
};
