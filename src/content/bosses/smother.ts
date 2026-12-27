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
//
// Leaning on another word (w.n['lean']):
//   "catch"   She plays it, with a ball of wool. What you pull to her she catches, and bowls back. A line across its way stops it: one line, and then two,
//             and then three; and every pull uses up the lines. It only gets bigger, and she can only hold so much. Stop it and do nothing, and she
//             comes for it, and takes the line as well; but nobody can catch while they are reaching for something.
//             Then piggy in the middle; and then somebody with nobody to play with.
//   "death"   She has caught it. Thread that is left lying freezes, sooner under every layer: worth more and more, and it only has to be trodden on.
import type { BossDef } from '../biomes/types.ts';
import { type Enemy, type EnemyDef, type Prop, type PropDef, Tear } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Brain, Chalk, Ent, Hazard } from '../../sim/types.ts';
import type { Cinch } from '../../sim/cinch.ts';
import { chase, clock, facePlayer, go, rush, stop, wait, wander } from '../../sim/brain.ts';
import { type Stroke, pieces } from '../../sim/patterns.ts';
import { TAU, clamp, clamp01, damp, dist, dist2, lerp, segDist2, segIntersect, segT, smoothstep } from '../../core/math.ts';
import { deal } from '../../sim/deal.ts';
import { strainAt } from '../../run/rooms.ts';
import { windUp } from '../enemies/garden_more.ts';

// ---------------------------------------------------------------------------------------------- state

/** What has hold of her: the scarf, two mittens, a coat over the head, her arms, or the wool of the last act. Leaning on "catch", the ball; on "death", ice. */
export type Grip = 'scarf' | 'hands' | 'coat' | 'arms' | 'wool' | 'ball' | 'ice';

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
export type HandMode = 'none' | 'home' | 'reach' | 'clap' | 'clasp' | 'grip' | 'tied' | 'limp' | 'stand' | 'pass';

export const ROPE = 16;

/** Leaning on "catch": a ball of wool, and who has it. */
export interface Game {
  /** She has: that one, or whatever else she last caught. */
  has: boolean;
  /** Out on the floor, or on your thread. */
  ball: Enemy | null;
  /** Things wound up in what she is holding, and how many times you have sent it back to her. */
  n: number;
  goes: number;
  /** How many times running it has come home with nothing in its way. She is getting her eye in. */
  eye: number;
  /** Straight back with it: she has only this moment caught it. */
  hot: boolean;
  /** A pull she has seen coming; whether she can hold it; and whether the ball was on it. */
  coming: Cinch | null;
  holds: boolean;
  back: boolean;
  /** What is left of its way across the floor, and the lines of yours it has already gone over. */
  lane: Chalk | null;
  over: Stroke[];
  /** Piggy in the middle: how many more times it goes across, and which mitten has it. */
  passes: number;
  hand: 0 | 1;
}

/** Leaning on "death": the cold itself. */
export interface Cold {
  /** How far each length of your thread has frozen where it lies. 1 is through and through; and after that, for how many seconds it has been. */
  on: WeakMap<Stroke, number>;
  /** The last sneeze, on its way across the floor. */
  gust: { x: number; y: number; a: number; half: number; R: number; t: number } | null;
  /** What is left of a frozen thread that has been pulled, or trodden on. */
  bits: { x0: number; y0: number; x1: number; y1: number; t: number }[];
  /** Pulls on their way in, and how much ice there was on them. */
  hard: { c: Cinch; n: number }[];
}

export interface Smother {
  e: Enemy;
  /** The word she leans on: 0 none of them, 1 "catch", 2 "death". */
  lean: number;
  game: Game | null;
  cold: Cold | null;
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
  hands: { mode: HandMode; t: number; x: number; y: number; ax: number; ay: number; m: [Enemy | null, Enemy | null]; pairs: number; back: number; help: number; next: number; pinned: number; ring: Chalk | null; /** How far off each of them can stand, when you are in the middle. */ off: [number, number] };
  // ---- clothes in the air
  air: { p: Prop; x0: number; y0: number; x1: number; y1: number; r: number; t: number; T: number; v: number; big: boolean; ring: Chalk; /** Right off the edge, and good riddance. */ out?: boolean }[];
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
  e, lean: 0, game: null, cold: null, ph: 0, begun: false, shed: -1, turning: false, hold: null, hug: -1, grace: 0, bundle: null, mood: '', moodT: 0,
  scarf: 'home', rx: trail(e.x, 5.6), ry: trail(e.y, 1.5), rpx: trail(e.x, 5.6), rpy: trail(e.y, 1.5),
  len: 90, lift: 0, swing: null, phrase: 0, tail: null, caughtT: 0,
  hands: { mode: 'none', t: 0, x: 0, y: 0, ax: 1, ay: 0, m: [null, null], pairs: 0, back: 0, help: 0, next: 1.2, pinned: 0, ring: null, off: [0, 0] },
  air: [], wool: [], flags: [], taut: 0, sewn: [], watch: [], yanked: false, seen: 0, lintT: 2.5, hat: 0, hugs: 0, lonely: 0, wrap: null, seam: new Tear(0, { x: e.x, y: e.y, ang: 0, eyelets: 1 }), over: false,
});

/** How much of her there is, in tears of her own depth. One place, so that it can be measured and moved. */
export const STUFFED = 88;
/** Nobody can keep this up for ever. After so many seconds everything tells on her a little more, and then a little more than that. */
const TIRED = { after: 95, more: 0.012 };
/** What her own things do to her, as shares of all there is of her: however poor the sewing, the right answer is worth having. */
const BITE = { coat: 0.022, greatcoat: 0.045, scarf: 0.012, cuffs: 0.045, trip: 0.045, ball: 0.045 } as const;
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
  ball: { coils: 5, T: [2.1, 1.8, 1.7] },
  ice: { coils: 3, T: [1.9, 1.7, 1.5] },
};
/** Nobody is on the other end of these. You are only wrapped up, and cannot see, and here she comes. */
const PARCEL = new Set<Grip>(['coat', 'ball', 'ice']);
/** Chalk that belongs to nobody in particular, so that interrupting her does not rub it out. */
const RING = -77, HANDS = -78, BALL = -79;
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
  if (h.by === 'ball' && s.game) {
    if (how === 'hug') s.game.has = true;
    else {
      const a = Math.atan2(p.ldy, p.ldx) + Math.PI, q = w.arena.resolve(p.x + Math.cos(a) * 46, p.y + Math.sin(a) * 46, 24);
      putDown(w, s, q.x, q.y);
    }
  }
  if (how === 'hug') return;
  p.iframes = Math.max(p.iframes, 0.4);
  sfx(w, 'slip', p.x, p.y);
  if (quiet) return;
  // All that affection with nobody in it: she topples.
  if (how === 'through') interrupt(w, s, 'dizzy', 1.15);
  else if (how === 'wriggle' && !PARCEL.has(h.by)) interrupt(w, s, 'stagger', 0.55);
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
  if (PARCEL.has(h.by)) {
    // Blind, and up to the knees in somebody else's sleeves.
    if (p.state === 'free') {
      const k = h.by === 'ice' ? 0 : 0.35;
      p.x = p.px + (p.x - p.px) * k;
      p.y = p.py + (p.y - p.py) * k;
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
  if (PARCEL.has(h.by) && d > e.r + 90) return letGo(w, s, 'lapse');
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
  w.hurt(1, e.x, e.y);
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

/** Off to play: she will not be wanting it. */
const castOff = (w: World, s: Smother, v: number, big: boolean): void => {
  const e = s.e, sd = e.x < 0 ? -1 : 1, p = w.addProp(smotherAir, e.x, e.y);
  p.yank = -1;
  Object.assign(p.n, { v, big: big ? 1 : 0, h0: big ? 128 : 60, out: 1 });
  s.air.push({ p, x0: e.x, y0: e.y, x1: sd * (w.arena.w / 2 + 170), y1: e.y * 0.6 - 40, r: 0, t: 0, T: 1.15, v, big, ring: { kind: 'circle', x: 0, y: 0, r: 0, t: 0, dur: 1, owner: 0 }, out: true });
  sfx(w, 'swipe', e.x, e.y, 0.9);
};

const stepAir = (w: World, s: Smother, dt: number): void => {
  for (const a of s.air) {
    a.t += dt;
    const k = clamp01(a.t / a.T);
    a.p.x = lerp(a.x0, a.x1, k);
    a.p.y = lerp(a.y0, a.y1, k);
    a.p.n['k'] = k;
    if (a.out) {
      a.p.dead = k >= 1;
      continue;
    }
    if (a.t < a.T + CLOSING - 0.03) linger(a.ring);
    if (k < 1) continue;
    if (a.t - dt < a.T) {
      tread(w, s, a.x1, a.y1, a.r);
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
      if (s) tread(w, s, e.x, e.y, big ? 26 : 14);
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
    if (s) tread(w, s, x, y, R);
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

/** One either side of you, and the ball in one of them. */
const stand = (w: World, s: Smother): void => {
  const g = s.game!, h = s.hands, p = w.player, d = w.toPlayer(s.e), sg = d.y > 0.2 ? -1 : 1, T = [0.6, 0.56, 0.52, 0.5][pace(g)]!, q = w.freeSpot(p.x + p.vx * 0.12, p.y + p.vy * 0.12, 30);
  g.over = [];
  Object.assign(h, { mode: 'stand', t: 0, x: q.x, y: q.y, ax: -d.y * sg, ay: d.x * sg });
  h.off = [w.leap(q.x, q.y, -h.ax, -h.ay, ASIDE), w.leap(q.x, q.y, h.ax, h.ay, ASIDE)];
  const [x, y] = post(h, g.hand), [x2, y2] = post(h, g.hand ? 0 : 1);
  h.ring = w.chalkLine(HANDS, x, y, x2, y2, ballR(g) * 2 + 8, T);
};
/** Where that one stands. */
const post = (h: Smother['hands'], i: 0 | 1): [number, number] => [h.x + h.ax * (i ? 1 : -1) * h.off[i], h.y + h.ay * (i ? 1 : -1) * h.off[i]];
/** Her mittens are out, and so is the ball. */
const playing = (s: Smother): boolean => s.hands.mode === 'stand' || s.hands.mode === 'pass';
/** The mitten that has it, if she has not got it herself. */
export const carried = (s: Smother): Enemy | null => {
  const m = s.game?.has && s.ph === 1 ? s.hands.m[s.game.hand] : null;
  return m && !m.hidden && !m.strung && !m.yank ? m : null;
};
const stepPiggy = (w: World, s: Smother): void => {
  const g = s.game!, h = s.hands, [L, R] = h.m, b = g.ball;
  if (!playing(s)) return;
  const [A, B] = g.hand ? [R, L] : [L, R];
  if (!A || !B || A.strung || B.strung || A.yank || B.yank || s.hold || s.shed >= 0 || s.bundle) {
    // Take hold of either and they have forgotten what they were doing.
    w.dropChalk(HANDS);
    if (g.has) putDown(w, s, (A ?? s.e).x, (A ?? s.e).y);
    h.mode = 'home';
    h.t = 0;
    return;
  }
  // They keep well up off the floor. It is the ball that your lines are for.
  A.n['free'] = B.n['free'] = w.t + 0.1;
  if (h.mode === 'stand') {
    const c = h.ring!, [x, y] = post(h, g.hand), [x2, y2] = post(h, g.hand ? 0 : 1), a = Math.atan2(y2 - y, x2 - x), L = dist(x, y, x2, y2);
    c.t = Math.min(h.t, c.dur - 0.02);
    mark(w, g, c, x, y, a, 0, L);
    if (h.t < c.dur) return;
    roll(w, s, x, y, a, L, 450 + pace(g) * 70, c);
    h.mode = 'pass';
    h.t = 0;
  } else if (!b || b.strung || b.yank) {
    // Oh.
    h.mode = 'limp';
    h.t = 0;
  } else if (!(b.n['v']! > 0) || dist(b.x, b.y, B.x, B.y) < 16) {
    pickUp(w, s, true);
    g.hand = g.hand ? 0 : 1;
    if (--g.passes > 0) stand(w, s);
    else h.mode = 'home';
  }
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
  if (s.game) stepPiggy(w, s);
  // Give me your hand. Both of them. They do not wait for the rest of her.
  if (!s.game && h.mode === 'home' && L && R && !L.strung && !R.strung && L.emerge <= 0 && R.emerge <= 0 && s.shed < 0 && !s.bundle && !s.hold && s.hug < 0 && p.state !== 'dead') {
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
  // It is the ball they have come for. They do not look what it is hanging on.
  if (s.game && h.mode === 'reach') L!.n['free'] = R!.n['free'] = w.t + 0.2;
  if (h.mode === 'reach' && h.t >= COMING) {
    h.mode = 'clap';
    h.t = 0;
  }
  if (h.mode === 'clap') {
    if (h.t - dt < 0.1 && h.t >= 0.1) {
      tread(w, s, h.x, h.y, REACH);
      w.emit({ e: 'strike', x: h.x, y: h.y, kind: 'sweep', r: 44 });
      sfx(w, 'land', h.x, h.y);
    }
    if (s.game && h.t >= 0.1) takeBack(w, s, h.x, h.y, REACH + 20);
    const got = h.t >= 0.1 && flat(REACH, h.x, h.y, w) && grab(w, s, 'hands');
    if (got || h.t > 0.1 + CLOSING) {
      h.mode = got ? 'grip' : 'clasp';
      h.t = 0;
      w.dropChalk(HANDS);
    }
  }
  // Missed, they hold each other; and if you have sewn their string down, they stay there holding each other.
  if (h.mode === 'clasp') {
    // (With the ball in their hands there is no reason to hang about.)
    const stay = s.game ? 0.8 : 1.35;
    if (s.sewn.length && h.pinned < 2.4) {
      h.pinned += dt;
      h.t = Math.min(h.t, stay - 0.45);
    }
    if (h.t > stay) h.mode = 'home';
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
    if (playing(s)) {
      [tx, ty] = post(h, i);
      k = 11;
      m.setAnim('open');
    } else if (h.mode === 'reach') {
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
  for (const q of lines) laid(w, (ax, ay, bx, by, k) => {
    const h = segIntersect(q.x0, q.y0, q.x1, q.y1, ax, ay, bx, by);
    if (!h || iced(s, w.thread.strokes[k]!) >= 1) return;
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

// ---------------------------------------------------------------------------------------------- leaning on "catch"

/** How many times running she can hold it. There is less of her to do it with under each layer; and once more than that has her over. */
const HOLDS = [2, 1, 0] as const;
/** What is left of a pull that has been caught, and how much worse everything is for whoever is flat on her back. */
const SOFT = 0.5, FLOORED = 1.5;
/** Seconds she spends there; and how fast she can go when somebody else has the ball. */
const DOWN = [2.6, 2.3, 2] as const, WANTS = [100, 128, 0] as const;
/** How long she leaves it on your line before she goes for it. */
const BIDE = 1.2;
/** Each mitten's distance from you, when you are in the middle; and how far the ball goes before it bounces. */
const ASIDE = 148;
export const LOB = 104;

/** How big it is by now. */
export const ballR = (q: { n: number; goes: number }): number => 19 + q.goes * 6 + Math.min(9, q.n * 0.6);
const wound = (b: Enemy): void => {
  const n = b.n['n'] ?? 0, goes = b.n['goes'] ?? 0;
  b.r = ballR({ n, goes });
  b.weight = 8 + n * 2 + goes * 6;
};

const ballOut = (w: World, s: Smother, x: number, y: number): Enemy => {
  const g = s.game!, b = (g.ball = w.spawn('woolball', x, y));
  g.has = false;
  b.n['n'] = g.n;
  b.n['goes'] = g.goes;
  wound(b);
  return b;
};
/** Nobody is playing with it. (If the ball is out already, it is only what she last caught, and that goes back to being lint.) */
const putDown = (w: World, s: Smother, x: number, y: number): void => {
  const g = s.game!;
  if (!g.ball) return ballOut(w, s, x, y).setAnim('lie');
  g.has = false;
  shed(w, s, clamp(Math.round(g.n * 0.5), 3, 6));
};
/** How hard it comes: every time you have sent it back, and every time running that nobody has stopped it. */
const pace = (g: Game): number => Math.min(3, g.goes + g.eye);
/** Lines it takes to stop it: one, and one more for every time you have sent it back. */
const takes = (goes: number): number => Math.min(3, 1 + goes);
/** Lines of yours across its way that it has not been over yet, nearest first, and how far off. One that starts where you were standing counts. */
const across = (w: World, g: Game, x: number, y: number, a: number, from: number, L: number): { st: Stroke; d: number }[] => {
  const c = Math.cos(a), n = Math.sin(a), out: { st: Stroke; d: number }[] = [], R = 10;
  laid(w, (ax, ay, bx, by, k) => {
    const st = w.thread.strokes[k]!, u0 = (ax - x) * c + (ay - y) * n, v0 = (ay - y) * c - (ax - x) * n, u1 = (bx - x) * c + (by - y) * n, v1 = (by - y) * c - (bx - x) * n;
    if (Math.max(v0, v1) < -R || Math.min(v0, v1) > R || g.over.includes(st)) return;
    const at = (v: number): number => (Math.abs(v1 - v0) < 1e-6 ? u0 : lerp(u0, u1, clamp01((clamp(v, -R, R) - v0) / (v1 - v0)))), p = at(v0), q = at(v1), d = Math.max(from, Math.min(p, q)), had = out.find((o) => o.st === st);
    if (Math.max(p, q) < from || d > L) return;
    if (had) had.d = Math.min(had.d, d);
    else out.push({ st, d });
  });
  return out.sort((p, q) => p.d - q.d);
};
/** Its way over the floor, marked as far as it is going to get. */
const mark = (w: World, g: Game, c: Chalk, x: number, y: number, a: number, from: number, L: number): void => {
  const d = across(w, g, x, y, a, from, L)[takes(g.ball?.n['goes'] ?? g.goes) - g.over.length - 1]?.d ?? L;
  Object.assign(c, { x2: x + Math.cos(a) * d, y2: y + Math.sin(a) * d });
};
/** Along the floor, underarm. `back`: one end of it is still in her hand. */
const roll = (w: World, s: Smother, x: number, y: number, a: number, L: number, v: number, lane: Chalk, back = false): Enemy => {
  const b = ballOut(w, s, x, y);
  b.face = a;
  // Out of a hand it is off the floor to begin with, and goes over anything that is right in front of her. (What stops it is its own business: see `across`.)
  Object.assign(b.n, { x0: x, y0: y, L, v, back: back ? 1 : 0, free: 1e9 });
  b.spiky = true;
  lane.owner = BALL;
  Object.assign(s.game!, { lane, hot: false });
  sfx(w, 'swipe', x, y, 0.8);
  return b;
};
/** Hers again, and whatever she had in her hands is wound into it. `home`: it came of its own accord, and nobody had stopped it. */
const pickUp = (w: World, s: Smother, home = false): void => {
  const g = s.game!, b = g.ball!;
  for (const th of [w.thread, w.fallen?.th]) if (th) th.beads = th.beads.filter((o) => o.ent !== b);
  b.dead = true;
  w.dropChalk(BALL);
  Object.assign(g, { ball: null, lane: null, has: true, goes: b.n['goes'] ?? 0, eye: home ? g.eye + 1 : 0, n: (b.n['n'] ?? 0) + (g.has ? g.n : 0) });
  sfx(w, 'slip', b.x, b.y);
};

/** How long you have had it on your line; or -1. (On a thread that you have dropped, it is anybody's.) */
const kept = (w: World, b: Enemy): number => {
  const q = w.thread.beads.find((o) => o.ent === b);
  return q ? w.t - q.t : -1;
};
/** It was on your line, and it is hers. The line comes with it. */
const takeBack = (w: World, s: Smother, x: number, y: number, r: number): void => {
  const b = s.game!.ball;
  if (!b || b.dead || b.yank || b.n['v']! > 0 || dist(b.x, b.y, x, y) > r) return;
  const q = w.thread.beads.find((o) => o.ent === b);
  if (q) tearLoose(w, q.k), tick(w, 'taken back');
  pickUp(w, s);
};

/** Out of anybody's hands. It winds in whatever it rolls over, and it is worth all of it. */
export const woolball: EnemyDef = {
  id: 'woolball', name: 'A Ball of Wool', about: 'The needles are still in it. A line across its way stops it.', kind: 'fluff', hp: 900, r: 19, mass: 1.6, speed: 0, weight: 8, contact: 0, cost: 99, loot: 0,
  guard: (e) => (e.spiky ? 'block' : 'ok'),
  *brain(e, w) {
    const n = e.n;
    while (true) {
      yield;
      const s = STATE.get(w), g = s?.game, c = g?.lane;
      if (!s || !g || e.strung || !((n['v'] ?? 0) > 0)) {
        // On your line, or lying about.
        if (c && g!.ball === e) w.dropChalk(BALL), (g!.lane = null);
        e.spiky = false;
        n['v'] = 0;
        if (n['free']! > 1e8) n['free'] = 0;
        stop(e);
        e.setAnim(e.strung ? 'strung' : 'lie');
        continue;
      }
      e.setAnim('roll');
      if (n['back'] === 2) e.face = Math.atan2(s.e.y - e.y, s.e.x - e.x);
      e.vx = Math.cos(e.face) * n['v']!;
      e.vy = Math.sin(e.face) * n['v']!;
      for (const q of w.enemies) if (q !== e && !q.dead && !q.strung && !q.yank && !q.hidden && !q.boss && q.emerge <= 0 && q.def.cost < 3 && dist(q.x, q.y, e.x, e.y) < e.r + q.r + 8) {
        q.dead = true;
        n['n'] = (n['n'] ?? 0) + 1;
        sfx(w, 'puff', q.x, q.y, 0.5);
        tick(w, 'wound in');
      }
      for (const q of w.shots) if (!q.dead && !q.strung && !q.yank && dist(q.x, q.y, e.x, e.y) < e.r + q.r) (n['n'] = (n['n'] ?? 0) + 0.5), w.endShot(q);
      wound(e);
      if (flat(e.r, e.x, e.y, w) && grab(w, s, 'ball')) {
        w.dropChalk(BALL);
        Object.assign(g, { ball: null, lane: null, n: n['n'], goes: 0 });
        e.dead = true;
        return;
      }
      const home = n['back'] === 2, x = home ? e.x : n['x0']!, y = home ? e.y : n['y0']!, L = home ? dist(e.x, e.y, s.e.x, s.e.y) - s.e.r : n['L']!, from = n['back'] === 1 ? LOB : 0, next = across(w, g, x, y, e.face, from, L)[0];
      if (c) {
        mark(w, g, c, x, y, e.face, from, L);
        if (home || !n['back']) Object.assign(c, { x: e.x, y: e.y });
      }
      if (next && dist(e.x, e.y, x, y) > next.d - 6 - n['v']! * w.dt) {
        g.over.push(next.st);
        const q = w.thread.touching(e.x, e.y, e.r + 16, w.t, 0) ?? { k: w.thread.strokes.indexOf(next.st), u: 0, x: e.x, y: e.y };
        if (g.over.length >= takes(n['goes']!)) {
          w.catch({ ent: e, how: 'snagged', k: q.k, u: q.u, hx: q.x, hy: q.y, t: w.t });
          w.emit({ e: 'snag', ent: e, x: q.x, y: q.y, n: w.thread.beads.length });
          continue;
        }
        // Over that one, and it has taken something out of it.
        n['v']! *= 0.8;
        w.emit({ e: 'twang', x: e.x, y: e.y, r: 34 });
      }
      // Up against something that will not let it by.
      n['jam'] = dist(e.x, e.y, n['wx'] ?? 1e9, n['wy'] ?? 0) < n['v']! * w.dt * 0.2 ? (n['jam'] ?? 0) + w.dt : 0;
      n['wx'] = e.x;
      n['wy'] = e.y;
      const jammed = n['jam']! > 0.2;
      if (jammed) n['jam'] = 0;
      if (home) {
        if (dist(s.e.x, s.e.y, e.x, e.y) < s.e.r + e.r * 0.5) return pickUp(w, s, true);
        if (jammed) n['v'] = 0;
      } else if (jammed || dist(e.x, e.y, n['x0']!, n['y0']!) >= n['L']! || n['wall']) {
        // Far enough. Back it comes, if there is anybody to come back to.
        if (n['back']) (n['back'] = 2), sfx(w, 'taut', e.x, e.y, 0.5);
        else n['v'] = 0;
      }
    }
  },
  onLand: (e, w, into, power) => {
    const s = STATE.get(w), g = s?.game;
    if (!g || into !== s!.e) return;
    // It lands as hard as everything in it would have.
    w.damage(s!.e, power * w.stats.impact * Math.min(16, e.n['n'] ?? 0), 'impact');
    // (Two at once is one more than she has room for.)
    if (g.has) shed(w, s!, 3);
    Object.assign(g, { ball: null, has: false, back: true, n: e.n['n'] ?? 0, goes: e.n['goes'] ?? 0 });
    e.dead = true;
  },
};

/** Both hands free, and nothing else on her mind. */
const handy = (s: Smother): boolean => !s.game!.has && !s.hold && !s.bundle && READY.has(s.e.anim) && (s.ph === 0 || (s.ph === 1 && s.hands.mode === 'home' && !s.hands.m.some((m) => m?.strung)));
const READY = new Set(['keep', 'bowl']);

/** Too much for her: over she goes, and it comes apart all over the floor. */
const bowledOver = (w: World, s: Smother): void => {
  const e = s.e, g = s.game!, n = g.n;
  Object.assign(g, { has: false, n: 0, goes: 0, eye: 0, hot: false });
  if (e.dead || s.shed >= 0) return;
  if (s.hold) letGo(w, s, 'struck');
  w.emit({ e: 'slam', x: e.x, y: e.y, power: 600 });
  sfx(w, 'cross_burst', e.x, e.y);
  tick(w, 'over');
  interrupt(w, s, 'over', DOWN[s.ph]);
  w.damage(e, e.maxHp * BITE.ball, 'impact');
  shed(w, s, clamp(Math.round(n * 0.5), 4, 8));
};

const stepGame = (w: World, s: Smother): void => {
  const g = s.game!, e = s.e, c = g.coming, b = g.ball;
  if (b?.dead) g.ball = null;
  else if (b && (b.strung || b.yank) && b.n['v']! > 0) {
    // Got it.
    b.n['v'] = 0;
    g.eye = 0;
    w.player.charges = Math.min(w.stats.pins, w.player.charges + 1);
    w.emit({ e: 'twang', x: b.x, y: b.y, r: 60 + b.r });
    tick(w, 'netted');
  } else if (b && b.n['v']! > 0) {
    // Nothing that happens to it on the way puts it off, and its mark stays down for as long as it is on it.
    b.stun = b.kx = b.ky = 0;
    if (g.lane) linger(g.lane);
  }
  // Pull anything into the ball and it is wound in with the rest.
  for (const q of s.watch) if (q.c.done && g.ball && q.c.anchor.ent === g.ball) (g.ball.n['n'] = (g.ball.n['n'] ?? 0) + q.c.n - 1), wound(g.ball);
  if (c?.done) {
    const ball = g.back;
    g.coming = null;
    g.back = false;
    g.n = c.n + (ball ? g.n - 1 : 0);
    g.goes = ball ? g.goes + 1 : g.ball ? 0 : 1;
    if (!g.holds) bowledOver(w, s);
    else if (s.shed < 0) {
      // Got it. Back she goes a step, and further every time.
      const p = w.toPlayer(e);
      g.has = g.hot = true;
      e.kx -= p.x * 130 * g.goes;
      e.ky -= p.y * 130 * g.goes;
      w.emit({ e: 'strike', x: e.x, y: e.y - e.r * 1.6, kind: 'clap', r: 34 + g.goes * 12 });
      tick(w, 'caught it');
      interrupt(w, s, 'got', 0.36);
    }
  } else if (!c && g.back) {
    // She was not looking.
    g.back = false;
    bowledOver(w, s);
  }
};

// ---------------------------------------------------------------------------------------------- leaning on "death"

/** Seconds a length of thread takes to freeze. Every layer that comes off lets more of it in; and by her feet it is twice as quick. */
const SETS = [3.4, 2.6, 1.9] as const, BESIDE = 84;
/** What thread is worth in this cold: as it comes, and more for every length of it that has frozen. */
const RAW = 0.85, FROZEN = 0.25, MOST = 7;
/** How much of the floor she treads on at once. */
const FEET = [30, 24, 15] as const;

/** How far gone is it? */
export const iced = (s: Smother, st: Stroke): number => s.cold?.on.get(st) ?? 0;
const freeze = (w: World, s: Smother, st: Stroke): void => {
  if (iced(s, st) >= 1) return;
  s.cold!.on.set(st, 1);
  sfx(w, 'ice', (st.x0 + st.x1) / 2, (st.y0 + st.y1) / 2, 0.28);
  tick(w, 'froze');
};
const shards = (s: Smother, st: Stroke): void => pieces(st, (x0, y0, x1, y1) => void s.cold!.bits.push({ x0, y0, x1, y1, t: 0 }));

/** Something heavy comes down here. Red, it gives. Frozen, it goes, and everything older goes with it. */
const tread = (w: World, s: Smother, x: number, y: number, r: number): void => {
  if (!s.cold) return;
  const th = w.thread;
  for (let k = th.strokes.length - (th.drawing ? 2 : 1); k >= 0; k--) {
    let at: { x: number; y: number } | null = null;
    if (iced(s, th.strokes[k]!) >= 1) pieces(th.strokes[k]!, (ax, ay, bx, by) => {
      const u = segT(x, y, ax, ay, bx, by), qx = lerp(ax, bx, u), qy = lerp(ay, by, u);
      if (!at && dist2(x, y, qx, qy) < r * r) at = { x: qx, y: qy };
    });
    const q = at as { x: number; y: number } | null;
    if (!q) continue;
    for (const st of th.strokes.slice(0, k + 1)) if (iced(s, st) >= 1) shards(s, st);
    w.emit({ e: 'shatter', x: q.x, y: q.y, r: 62 });
    tick(w, 'trodden');
    return tearLoose(w, k);
  }
};

const stepCold = (w: World, s: Smother, dt: number): void => {
  const c = s.cold!, e = s.e, th = w.thread, m = th.strokes.length - (th.drawing ? 1 : 0), r = (e.r + BESIDE) ** 2;
  for (const st of th.strokes.slice(0, m)) {
    const was = iced(s, st);
    let near = false;
    if (was < 1) pieces(st, (ax, ay, bx, by) => void (near ||= segDist2(e.x, e.y, ax, ay, bx, by) < r));
    const now = was + (was < 1 ? (dt / SETS[s.ph]) * (near ? 2 : 1) : dt);
    if (was < 1 && now >= 1) freeze(w, s, st);
    else c.on.set(st, now);
  }
  for (const b of c.bits) b.t += dt;
  if (c.bits.length) c.bits = c.bits.filter((b) => b.t < 0.7);
  if (c.gust && (c.gust.t += dt) > 1.1) c.gust = null;
  if (!e.hidden && Math.hypot(e.vx, e.vy) > 14) tread(w, s, e.x, e.y + e.r * 0.4, FEET[s.ph]);
  // Pulled while it is hard, it goes off like a tray of glasses, and she is left standing there.
  for (const q of c.hard) if (q.c.done) {
    w.emit({ e: 'shatter', x: q.c.ax, y: q.c.ay, r: 70 + q.n * 22 });
    if (q.n > 2 && !s.hold && s.hug < 0) interrupt(w, s, 'stiff', 0.3 + q.n * 0.16), tick(w, 'stiff');
  }
  if (c.hard.length) c.hard = c.hard.filter((q) => !q.c.done);
};

const inCone = (x: number, y: number, q: { x: number; y: number; a: number; half: number }, R: number, pad = 0): boolean => {
  const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy) || 1, da = Math.atan2(dy, dx) - q.a;
  return d < R + pad && (d < 20 || Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) < q.half + pad / d);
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
  else if (mood === 'snatch') while (s.game?.coming) yield;
  else yield* wait(e, sec);
  if (mood !== 'over') return;
  // Up she gets, and everything falls out of her pockets.
  e.setAnim('pockets');
  e.animT = 0;
  sfx(w, 'flutter', e.x, e.y);
  yield* wait(e, 0.6);
  mothballs(w, e, [12, 10, 5][s.ph]!, 200, w.rng.angle());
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
    const v = PARCEL.has(h.by) || h.by === 'hands' ? [118, 150, 170][s.ph]! : h.by === 'arms' ? 0 : PACE[s.ph] * 0.8;
    if (p.d > e.r + 14) go(e, w, p.x, p.y, v, 6);
    else {
      stop(e);
      // She has got to you: no need to wait for the wool.
      if (PARCEL.has(h.by) && h.t > 0.7) h.t = Math.max(h.t, h.T);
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
  tread(w, s, e.x, e.y, R);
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
      tread(w, s, e.x, e.y, FEET[2]);
      if (!met && dist(e.x, e.y, w.player.x, w.player.y) < 30) met = grab(w, s, 'wool');
      yield;
    }
    e.setAnim('land');
    e.animT = 0;
    // There is a hole in its pocket.
    if (rolling(w) < 12) mothballs(w, e, 2, 195, Math.atan2(w.player.y - e.y, w.player.x - e.x) + w.rng.spread(0.3), 0.7);
    yield* wait(e, 0.16);
  }
  yield* haul(e, w, s);
}

/** Over its own feet, toward whatever it was that caught them. */
function* trip(e: Enemy, w: World, s: Smother, q: { x: number; y: number }, n: number): Brain {
  e.setAnim('trip');
  e.animT = 0;
  tick(w, 'sewn');
  w.damage(e, e.maxHp * BITE.trip * (0.7 + 0.3 * Math.min(3, n)), 'impact');
  const t0 = clock(e), sx = e.x, sy = e.y, d = dist(q.x, q.y, sx, sy) || 1, k = Math.min(1, 130 / d), { x, y } = q;
  while (clock(e) - t0 < 0.2) {
    const u = smoothstep(0, 1, (clock(e) - t0) / 0.2);
    e.x = lerp(sx, lerp(sx, x, k), u);
    e.y = lerp(sy, lerp(sy, y, k), u);
    yield;
  }
  w.emit({ e: 'slam', x: e.x, y: e.y, power: 420 });
  s.wool = [];
  e.setAnim('down');
  // (There is still the ball to think of.)
  yield* wait(e, s.game ? 1.3 : 2);
}

/** And pulls. */
function* haul(e: Enemy, w: World, s: Smother): Brain {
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
    return void (yield* trip(e, w, s, s.sewn[0]!, n));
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

/** Full length, the way goalkeepers do. Whatever is in between she has hold of; and then she has to get up again. */
function* dive(e: Enemy, w: World, s: Smother): Brain {
  const b = s.game!.ball!, a = Math.atan2(b.y - e.y, b.x - e.x), { x, y } = w.freeSpot(b.x + Math.cos(a) * 10, b.y + Math.sin(a) * 10, e.r * 0.8), sx = e.x, sy = e.y, L = dist(sx, sy, x, y) || 1;
  stop(e);
  e.face = a;
  e.setAnim('poise');
  e.animT = 0;
  const c = w.chalkLine(e.id, sx, sy, x, y, 92, 0.75);
  if (!(yield* windUp(e, w, c, 0.75))) return;
  e.setAnim('dive');
  e.animT = 0;
  sfx(w, 'swipe', sx, sy, 1.2);
  let d = 0, met = false;
  while (d < L) {
    d = Math.min(L, d + 860 * w.dt);
    e.x = lerp(sx, x, d / L);
    e.y = lerp(sy, y, d / L);
    linger(c);
    if (!met && dist(w.player.x, w.player.y, e.x, e.y) < 50) met = grab(w, s, 'arms');
    yield;
  }
  w.dropChalk(e.id);
  w.emit({ e: 'slam', x: e.x, y: e.y, power: 560 });
  if (met) return void (yield* reelIn(e, w, s));
  takeBack(w, s, e.x, e.y, e.r + 30);
  e.setAnim('flop');
  e.animT = 0;
  yield* wait(e, s.game!.has ? 0.7 : 1.3);
}

/** She does not go herself. That is what mittens are for. */
function* fetch(e: Enemy, w: World, s: Smother): Brain {
  const h = s.hands, b = s.game!.ball!, dx = b.x - e.x, dy = b.y - e.y, d = Math.hypot(dx, dy) || 1, sg = dy > d * 0.2 ? -1 : 1;
  stop(e);
  Object.assign(h, { mode: 'reach', t: 0, x: b.x, y: b.y, ax: (-dy / d) * sg, ay: (dx / d) * sg, ring: w.chalkCircle(HANDS, b.x, b.y, REACH, COMING) });
  while (h.mode !== 'home') {
    if (s.hold) return void (yield* reelIn(e, w, s));
    e.setAnim('watch');
    facePlayer(e, w, 6);
    yield;
  }
}

/** Arms out, on her toes, between you and wherever you were going. If the ball is about, she would like it back. */
function* keep(e: Enemy, w: World, s: Smother, sec: number): Brain {
  const g = s.game!, h = s.hands, end = clock(e) + sec;
  while (clock(e) < end && !g.has) {
    if (s.hold) return void (yield* reelIn(e, w, s));
    const b = g.ball, p = w.toPlayer(e);
    e.setAnim('keep');
    if (b && !(b.n['v']! > 0) && !b.yank) {
      const d = dist(b.x, b.y, e.x, e.y), had = kept(w, b);
      if (had > BIDE && d < 340) {
        // (If her mittens are busy, or caught, she will have to go herself after all.)
        if (!s.ph || had > BIDE + 2) return void (yield* dive(e, w, s));
        if (h.mode === 'home' && h.m.every((m) => m && !m.dead && !m.strung && !m.yank)) return void (yield* fetch(e, w, s));
      }
      // (On your line it is only a matter of getting near enough to jump.)
      if (d >= (had < 0 ? e.r + b.r + 6 : 260)) go(e, w, b.x - e.x, b.y - e.y, WANTS[s.ph], 6);
      else if (had >= 0) stop(e);
      else {
        stop(e);
        pickUp(w, s);
        e.setAnim('got');
        return void (yield* wait(e, 0.25));
      }
    } else if (!b && p.d > e.r + 60) go(e, w, p.x, p.y, PACE[s.ph] * 0.7, 5);
    else stop(e);
    facePlayer(e, w, 6);
    yield;
  }
  stop(e);
}

/** It is on your line, and it is not much of a tug. But it has three goes at it, and then it takes the line as well. */
function* tug(e: Enemy, w: World, s: Smother): Brain {
  const b = s.game!.ball!;
  stop(e);
  for (let i = 0; i < 3; i++) {
    const end = clock(e) + 0.36;
    while (clock(e) < end) {
      if (s.hold || b.dead || !b.strung || b.yank) return;
      e.setAnim('tug');
      e.face = Math.atan2(b.y - e.y, b.x - e.x);
      yield;
    }
    sfx(w, 'tear_hit', b.x, b.y, 0.6 + i * 0.2);
    e.n['jerk'] = 1;
    b.kx -= Math.cos(e.face) * 260;
    b.ky -= Math.sin(e.face) * 260;
  }
  takeBack(w, s, e.x, e.y, 90);
}

/** Here it comes. Every time harder, for as long as there is nothing in its way. */
function* bowl(e: Enemy, w: World, s: Smother): Brain {
  const g = s.game!, p = w.player, k = pace(g), T = [0.68, 0.6, 0.54, 0.5][k]!, a = Math.atan2(p.y + p.vy * 0.1 - e.y, p.x + p.vx * 0.1 - e.x), x = Math.cos(a), y = Math.sin(a), r = e.r * 0.7;
  const L = w.leap(e.x, e.y, x, y, clamp(w.toPlayer(e).d + 190, 340, 560));
  stop(e);
  g.over = [];
  e.face = a;
  e.setAnim('aim');
  e.animT = 0;
  const c = w.chalkLine(e.id, e.x, e.y, e.x + x * L, e.y + y * L, ballR(g) * 2 + 8, T);
  if (!(yield* windUp(e, w, c, T, () => mark(w, g, c, e.x, e.y, a, r + LOB, L)))) return;
  e.setAnim('bowl');
  e.animT = 0;
  roll(w, s, e.x + x * r, e.y + y * r, a, L - r, 480 + k * 90, c, true);
  yield* wait(e, 0.3);
}

/** There is always more wool. */
function* wind(e: Enemy, w: World, s: Smother, sec: number): Brain {
  stop(e);
  e.setAnim('windup');
  e.animT = 0;
  sfx(w, 'flutter', e.x, e.y, 0.8);
  yield* wait(e, sec);
  Object.assign(s.game!, { has: true, n: 0, goes: 0, eye: 0 });
}

/** Something in her hands, and the ball still out. It had better not come back just now. */
function* juggle(e: Enemy, w: World, s: Smother): Brain {
  const g = s.game!, end = clock(e) + 1.3;
  while (g.has && g.ball && clock(e) < end) {
    if (s.hold) return void (yield* reelIn(e, w, s));
    e.setAnim('got');
    stop(e);
    facePlayer(e, w, 6);
    yield;
  }
  if (g.has && g.ball) putDown(w, s, e.x, e.y);
}

/** Catch, for two. */
function* catcher(e: Enemy, w: World, s: Smother): Brain {
  const g = s.game!;
  if (g.has && g.ball) return void (yield* juggle(e, w, s));
  if (!g.has && !g.ball) return void (yield* wind(e, w, s, 0.7));
  if (g.has) {
    // Three running, and then she has to get her breath, and has a look in her pockets while she is about it. So she does before each new game.
    if (g.eye > 2) g.eye = 0;
    if (s.phrase++ && !g.hot && !g.eye && rolling(w) < 11) yield* pockets(e, w, s, 7);
    if (s.hold) return;
    yield* bowl(e, w, s);
  }
  yield* keep(e, w, s, w.rng.range(1.2, 1.7));
  if (!s.hold && !g.has && w.toPlayer(e).d < e.r + 80) yield* cuddle(e, w, s);
}

/** Piggy in the middle. Her mittens can manage it without her; and she can manage nothing without them. */
function* piggy(e: Enemy, w: World, s: Smother): Brain {
  const g = s.game!, h = s.hands, [L, R] = h.m;
  if (!g.has || g.ball || g.hot || s.phrase % 2 || h.mode !== 'home' || !L || !R) return void (yield* catcher(e, w, s));
  s.phrase++;
  g.passes = 4;
  g.hand = w.rng.chance(0.5) ? 1 : 0;
  stand(w, s);
  while (playing(s)) {
    if (s.hold) return void (yield* reelIn(e, w, s));
    e.setAnim('watch');
    facePlayer(e, w, 6);
    yield;
  }
}

/** It has a ball, and nobody to throw it to. So it throws it, and runs after it. */
function* alone(e: Enemy, w: World, s: Smother): Brain {
  const g = s.game!;
  if (!g.has && !g.ball) yield* wind(e, w, s, 0.6);
  e.setAnim('scurry');
  const end = clock(e) + w.rng.range(0.5, 0.8), side = w.rng.chance(0.5) ? 1 : -1;
  while (clock(e) < end) {
    const p = w.toPlayer(e), k = p.d < 190 ? -1 : p.d > 300 ? 1 : 0;
    go(e, w, p.x * k - p.y * side, p.y * k + p.x * side, PACE[2], 9);
    yield;
  }
  // You have got it. It comes with its arms out, jumping; and things fall out of its pocket; and if you do not throw it, well, it is not much of a tug.
  let next = clock(e) + 0.4;
  while (g.ball && !g.has && !s.hold) {
    const b = g.ball;
    e.setAnim('beg');
    if (clock(e) > next && rolling(w) < 9) mothballs(w, e, 1, 170, w.rng.angle()), (next = clock(e) + 0.5);
    if (dist(b.x, b.y, e.x, e.y) < e.r + b.r + 4 && !b.yank) {
      if (kept(w, b) >= 0) yield* tug(e, w, s);
      else pickUp(w, s);
    } else go(e, w, b.x - e.x, b.y - e.y, PACE[2] * 0.8, 7);
    yield;
  }
  s.wool = [];
  s.taut = 0;
  // It has always made them too big. There was nobody to tell it when to stop.
  g.goes = Math.max(1, g.goes);
  const runs = e.hp < e.maxHp * 0.15 ? 4 : 3;
  for (let i = 0; i < runs && !s.hold && g.has; i++) {
    stop(e);
    const p = w.player, t = w.toPlayer(e), a = Math.atan2(p.y + p.vy * 0.14 - e.y, p.x + p.vx * 0.14 - e.x), q = w.arena.resolve(e.x + Math.cos(a) * clamp(t.d + 105, 200, 370), e.y + Math.sin(a) * clamp(t.d + 105, 200, 370), 30);
    const x = q.x, y = q.y, T = i ? 0.5 : 0.56, L = dist(e.x, e.y, x, y) || 1, sx = e.x, sy = e.y, f = Math.atan2(y - sy, x - sx);
    g.over = [];
    e.face = f;
    e.setAnim('crouch');
    e.animT = 0;
    const c = w.chalkLine(e.id, sx, sy, x, y, ballR(g) * 2 + 6, T);
    if (!(yield* windUp(e, w, c, T, () => mark(w, g, c, sx, sy, f, 16, L)))) return;
    const b = roll(w, s, sx + Math.cos(f) * 16, sy + Math.sin(f) * 16, f, L - 16, 640, c), st = { x0: sx, y0: sy, x1: sx, y1: sy, t: 0 };
    e.setAnim('dash');
    e.animT = 0;
    s.wool.push(st);
    let d = 0, met = false;
    while (d < L) {
      // Eyes on the ball, which has stopped. Its feet have not.
      if (b.strung && dist(b.x, b.y, e.x, e.y) < e.r + 12) return void (yield* trip(e, w, s, b, 1));
      d = Math.min(L, d + 560 * w.dt);
      e.x = lerp(sx, x, d / L);
      e.y = lerp(sy, y, d / L);
      st.x1 = e.x;
      st.y1 = e.y;
      if (!met && dist(e.x, e.y, w.player.x, w.player.y) < 30) met = grab(w, s, 'wool');
      yield;
    }
    if (g.ball && !g.ball.strung && !g.ball.yank) pickUp(w, s);
    e.setAnim('land');
    e.animT = 0;
    // (It is still the same pocket.)
    if (rolling(w) < 12) mothballs(w, e, 2, 195, Math.atan2(w.player.y - e.y, w.player.x - e.x) + w.rng.spread(0.3), 0.7);
    yield* wait(e, 0.16);
  }
  if (s.wool.length > 1) yield* haul(e, w, s);
  else s.wool = [];
}

/** It has been coming for some time. Whatever it goes over freezes where it is: lint, thread, and anybody who has not got out of the way. */
function* sneeze(e: Enemy, w: World, s: Smother, R: number, half: number, T: number): Brain {
  stop(e);
  const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), c = w.chalkCone(e.id, e.x, e.y, R, a, half, T);
  e.face = a;
  e.setAnim('ahh');
  e.animT = 0;
  sfx(w, 'inhale', e.x, e.y, 0.9);
  if (!(yield* windUp(e, w, c, T))) return;
  const q = (s.cold!.gust = { x: e.x, y: e.y, a, half, R, t: 0 });
  e.setAnim('choo');
  e.animT = 0;
  sfx(w, 'puff', e.x, e.y, 1.6);
  sfx(w, 'ice', e.x, e.y, 0.8);
  tick(w, 'sneezed');
  // The trouble with sneezing is that one goes backwards.
  const v = [150, 230, 420][s.ph]!;
  e.kx -= Math.cos(a) * v;
  e.ky -= Math.sin(a) * v;
  let got = false;
  while (q.t < 0.32) {
    const far = R * clamp01(q.t / 0.24);
    linger(c);
    tread(w, s, e.x, e.y + e.r * 0.4, FEET[s.ph]);
    laid(w, (ax, ay, bx, by, k) => {
      const st = w.thread.strokes[k]!, n = Math.ceil(dist(ax, ay, bx, by) / 18);
      if (iced(s, st) < 1) for (let i = 0; i <= n; i++) if (inCone(lerp(ax, bx, i / n), lerp(ay, by, i / n), q, far)) return void freeze(w, s, st);
    });
    for (const o of w.enemies) if (!o.dead && !o.boss && !o.yank && !o.hidden && inCone(o.x, o.y, q, far, o.r * 0.5)) (o.chill = Math.max(o.chill, 3)), (o.stun = Math.max(o.stun, 1.6));
    if (!got && inCone(w.player.x, w.player.y, q, far, 4)) got = grab(w, s, 'ice');
    yield;
  }
  w.dropChalk(e.id);
  if (s.hold) return void (yield* reelIn(e, w, s));
  yield* wait(e, 0.3);
}

/** To get the feeling back into her feet. */
function* stamp(e: Enemy, w: World, s: Smother, R: number, T: number): Brain {
  stop(e);
  e.setAnim('stamp');
  e.animT = 0;
  const c = w.chalkCircle(e.id, e.x, e.y, R, T), x = e.x, y = e.y;
  if (!(yield* windUp(e, w, c, T))) return;
  w.dropChalk(e.id);
  e.setAnim('stamped');
  e.animT = 0;
  w.emit({ e: 'strike', x, y, kind: 'slam', r: R * 0.85 });
  tread(w, s, x, y, R);
  const shake = (o: { x: number; y: number; kx: number; ky: number }, v: number): void => {
    const d = dist(o.x, o.y, x, y) || 1;
    if (d < R) (o.kx += ((o.x - x) / d) * v), (o.ky += ((o.y - y) / d) * v);
  };
  for (const o of w.enemies) if (!o.dead && !o.boss && !o.strung && !o.yank && !o.fixed) shake(o, 330);
  if (w.player.state === 'free' && !s.hold) shake(w.player, 420);
  yield* wait(e, 0.4);
}

/** She has caught it already. */
function* poorly(e: Enemy, w: World, s: Smother): Brain {
  const near = (): boolean => w.toPlayer(e).d < e.r + 74;
  yield* shuffle(e, w, s, w.rng.range(0.4, 0.8));
  if (s.phrase++ && rolling(w) < 11) yield* pockets(e, w, s, 7);
  if (s.hold) return;
  yield* sneeze(e, w, s, 330, 0.44, 0.95);
  if (s.hold) return;
  yield* shuffle(e, w, s, w.rng.range(0.5, 0.9));
  if (s.hold) return;
  yield* near() ? cuddle(e, w, s) : stamp(e, w, s, 205, 0.9);
  yield* rest(e, w, s, 0.5);
}

/** And there is not so much of her between it and you. */
function* streaming(e: Enemy, w: World, s: Smother): Brain {
  const near = (): boolean => w.toPlayer(e).d < e.r + 66;
  yield* shuffle(e, w, s, w.rng.range(0.4, 0.7));
  yield* sneeze(e, w, s, 330, 0.52, 0.85);
  if (s.hold) return;
  yield* shuffle(e, w, s, 0.4);
  if (s.hold) return;
  if (near()) yield* cuddle(e, w, s);
  else if (++s.phrase % 2) yield* stamp(e, w, s, 190, 0.8);
  else if (rolling(w) < 11) yield* pockets(e, w, s, 6);
  yield* rest(e, w, s, 0.4);
}

/** Runs to keep warm. It does not work. */
function* perishing(e: Enemy, w: World, s: Smother): Brain {
  yield* little(e, w, s);
  if (s.hold || s.bundle) return;
  yield* sneeze(e, w, s, 240, 0.55, 0.7);
  if (s.hold) return;
  // Off its feet, every time.
  e.setAnim('down');
  yield* wait(e, 0.9);
}

/** A layer comes off. Somebody ought to say something. */
function* undress(e: Enemy, w: World, s: Smother): Brain {
  const first = s.ph === 0;
  s.shed = 0;
  s.bundle = null;
  // (It takes both hands.)
  if (s.game) s.game.goes = s.game.eye = 0;
  if (s.game?.has) putDown(w, s, e.x + (w.player.x > e.x ? 1 : -1) * e.r, e.y + e.r * 0.5);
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
  // Everything on the floor feels that.
  if (s.cold) for (const st of w.thread.strokes) if (!w.thread.drawing || st !== w.thread.strokes.at(-1)) freeze(w, s, st);
  s.turning = false;
  e.r = GIRTH[s.ph];
  w.boss!.phase = s.ph;
  sfx(w, 'mend', e.x, e.y, 0.8);
  const p = w.player, a = Math.atan2(p.y - e.y, p.x - e.x) + (w.rng.chance(0.5) ? 0.9 : -0.9);
  if (first) {
    if (s.game) castOff(w, s, 0, true);
    else fling(w, s, e.x + Math.cos(a) * 210, e.y + Math.sin(a) * 170, 0, 0.95, true);
    s.hands.mode = 'home';
    s.hands.back = 0;
  } else {
    if (s.game) castOff(w, s, 4, false);
    else fling(w, s, e.x + Math.cos(a) * 190, e.y + Math.sin(a) * 150, 4, 0.95);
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

/** Act by act, for every way of saying it. */
const WAYS = [[heap, jumper, little], [catcher, piggy, alone], [poorly, streaming, perishing]] as const;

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
      yield* WAYS[s.lean]![s.ph]!(e, w, s);
    }
  },
  // Nobody has a layer off her that she did not take off herself.
  onHurt: (e, w) => {
    const s = STATE.get(w);
    if (!s) return;
    // (Being thrown to is not being hit.)
    if (s.game?.coming && s.game.holds) e.flash = 0;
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
/** What has grown on your thread; and what is coming down on everybody. One is drawn under all of them, and the other over. */
export const smotherIce: PropDef = { id: 'smother-ice', r: 10, solid: false, fixed: true, weight: 0, mass: 1 };
export const smotherSnow: PropDef = { id: 'smother-snow', r: 10, solid: false, fixed: true, weight: 0, mass: 1 };
/** What is left. */
export const littleCoat: PropDef = { id: 'little-coat', r: 16, solid: false, fixed: true, weight: 0, mass: 1 };

// ---------------------------------------------------------------------------------------------- the room

/** Poses in which she has no arms to spare. */
const HELPLESS = new Set(['pile', 'rise', 'dizzy', 'stagger', 'tied', 'cuffed', 'strain', 'burst', 'content', 'hug', 'down', 'trip', 'cold', 'bared', 'dash', 'snatch', 'got', 'over', 'watch', 'poise', 'dive', 'flop', 'ahh', 'choo', 'stiff']);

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
    // She has seen it coming, and she has nothing in her hands.
    if (s.game && c.anchor.ent === e && handy(s)) {
      const b = s.game.ball;
      s.game.holds = (b && c.flights.some((f) => f.ent === b) ? b.n['goes']! : 0) < HOLDS[s.ph];
      s.game.coming = c;
      interrupt(w, s, 'snatch', 9);
    }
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
  if (s.game) stepGame(w, s);
  if (s.cold) stepCold(w, s, dt);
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
  if (s.ph === 2 && !s.game && s.shed < 0 && !s.bundle && loose(w) + s.air.length === 0) {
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
  enemies: [smother, coat, greatcoat, tot, hanger, mitten, scarfend, woolball],
  props: [smotherAir, smotherWrap, smotherIce, smotherSnow, littleCoat],
  lines: ['You\'ll catch your death.', 'Put something round your neck.', 'You\'re not going out like that.', 'It\'s cold out. That\'s all.'],
  leans: [
    { id: 'catch', saying: 'You\'ll *catch* your death', about: 'She catches what you pull to her, and bowls it back harder. Have a line in its way. Then have two.' },
    { id: 'death', saying: 'You\'ll catch your *death*', about: 'Thread left lying freezes. Frozen, it is worth far more, until she treads on it.' },
  ],
  setup: (w, d) => {
    // There is a great deal of lint in a coat, and no reason for it all to wait its turn.
    w.nerve += 1;
    const e = w.spawn('smother', 0, -110);
    e.maxHp = e.hp = Math.round(strainAt(d) * STUFFED);
    w.boss = { name: 'You\'ll catch your death', hp: e.hp, max: e.maxHp, phase: 0 };
    const s = fresh(e);
    STATE.set(w, s);
    s.lean = w.n['lean'] ?? 0;
    if (s.lean === 2) {
      s.cold = { on: new WeakMap(), gust: null, bits: [], hard: [] };
      w.addProp(smotherIce, 0, -5000).yank = w.addProp(smotherSnow, 0, 5000).yank = -1;
    }
    if (s.lean === 1) s.game = { has: true, ball: null, n: 0, goes: 0, eye: 0, hot: false, coming: null, holds: false, back: false, lane: null, over: [], passes: 0, hand: 0 };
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
      if (s.game?.coming && s.game.holds && c.src !== 'prick') c.amount *= SOFT;
      if (e.anim === 'over') c.amount *= FLOORED;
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
    const cold = s.cold;
    if (cold) w.hooks.push({
      tally: (_w, t) => void (t.final *= RAW + FROZEN * Math.min(MOST, t.thread.strokes.reduce((n, st) => n + (iced(s, st) >= 1 ? 1 : 0), 0))),
      pull: (_w, c, th) => {
        const hard = th.strokes.filter((st) => iced(s, st) >= 1);
        if (!hard.length) return;
        for (const st of hard) shards(s, st);
        sfx(w, 'ice', c.ax, c.ay, 0.5 + hard.length * 0.1);
        cold.hard.push({ c, n: c.anchor.ent === e ? hard.length : 0 });
      },
    });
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
    // (The ball goes and sits with it. That is only a picture: see `little-coat`.)
    if (s.game?.ball) s.game.ball.dead = true;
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
