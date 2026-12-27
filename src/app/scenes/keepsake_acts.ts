// What each of the keepsakes is like when it thinks nobody is looking, and what comes of each answer.
//
// `live` runs every frame and is how a thing breathes. An act is a small script, a second or so long, and it is put together out of the verbs below: what
// is on the card while it plays is the choice's `result` (src/content/text/keepsakes.ts), so the act shows what that says, or whatever was going on just
// before it. pay() is the moment the choice does what it does; what that looks like is the stage's business, and always the same (keepsake.ts).
import { type Beat, ease, easeOut } from './directed.ts';
import type { Batch } from '../../gfx/batch.ts';
import type { Renderer } from '../../gfx/renderer.ts';
import type { Ribbons } from '../../gfx/ribbon.ts';
import type { CamVec } from './tableau.ts';
import { clamp01, lerp, smoothstep } from '../../core/math.ts';
import { HZ } from '../../art/places/keepsake_grounds.ts';
import type { Body, Her, Loose, Piece, Stage } from './keepsake.ts';

type Pt = readonly [x: number, y: number];
export type Act = (k: Stage) => Beat;
/** What she does herself, while an answer is being pointed at (see MANNERS in keepsake.ts). */
export type Hers = '' | 'point' | 'wave' | 'near' | 'away' | 'up' | 'shrug' | 'fists' | 'clap' | 'pay' | 'needle';
/** How the whole of a thing takes being pointed at. */
type Tell = 'perk' | 'lean' | 'shy' | 'droop' | 'jig' | 'swell' | '';

export interface Keep {
  /** How much bigger than its picture. */
  s: number;
  /** Where its foot is on the ground, and which point of the picture that is. */
  at: Pt;
  foot: Pt;
  /** For something hung up by its foot: the ground under it. */
  floor?: number;
  /** Its parts, back to front, and the point each of them turns about. */
  parts: readonly string[];
  pivots?: Readonly<Record<string, Pt>>;
  /** A part that is wanted twice, or that everybody has: which one it is another of. */
  again?: Readonly<Record<string, string>>;
  /** Hung on the wall, and not standing on anything. */
  wall?: boolean;
  /** How much of the light gets to it: all, unless it is well out of the way. */
  lit?: number;
  /** Parts that go wherever another part goes. */
  rides?: Readonly<Record<string, string>>;
  /** Parts that touch the ground higher up the picture than the rest, being further off. */
  soles?: Readonly<Record<string, number>>;
  /** For something on legs: where across the picture it touches the ground, and how much of it does. */
  feet?: readonly Pt[];
  /** Parts that lie on the ground, under everybody's feet. If they are up on the wall instead, `under` says how much of the light gets to them. */
  lies?: readonly string[];
  under?: number;
  /** Parts that are only air. */
  airy?: readonly string[];
  /** Water it is standing in: how wide and high the pool is, and how far down the picture the water comes. */
  pool?: readonly [w: number, h: number, at: number];
  /** Parts that are not to be seen yet, and parts that throw no shadow. */
  hidden?: readonly string[];
  flat?: readonly string[];
  /** Where she stands, and what she looks up at when she has come in. */
  her?: Pt;
  see?: Pt;
  /** Where things come out of it. */
  give?: Pt;
  /** For each answer, while it is being pointed at: where she looks, and what it does. */
  look?: readonly Pt[];
  hers?: readonly Hers[];
  tell?: readonly Tell[];
  set?: (k: Stage) => void;
  live: (k: Stage) => void;
  /** Something on the ground or on the wall behind it, before anybody has thrown a shadow. */
  behind?: (k: Stage, b: Batch) => void;
  /** Anything that is not a picture: a piece of string, say. */
  over?: (k: Stage, b: Batch, rb: Ribbons, cv: CamVec) => void;
  lamps?: (k: Stage, r: Renderer) => void;
  acts: readonly [Act, Act, Act];
}

// ------------------------------------------------------------------------------------------------ verbs

const { sin, cos, abs, PI, max, min } = Math;
/** Past the mark, and back to it. */
export const over = (u: number): number => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
/** 0, and then for `len` seconds out of every `every` a rise to 1 and back. */
const now_and_then = (t: number, every: number, len: number, at = 0): number => { const u = ((t + at) % every) / len; return u < 1 ? sin(u * PI) ** 2 : 0; };
/** Up on to something `up` off the ground. */
const upon = function* (k: Stage, b: Her, x: number, y: number, up: number, h = 50, sec = 0.34): Beat {
  b.squash.kick(-1.8);
  b.armL = b.armR = 0.5;
  yield* k.wait(0.06);
  const x0 = b.X, y0 = b.Y, l0 = b.lift;
  b.squash.kick(2.4);
  yield* k.tween(sec, (u) => {
    b.X = lerp(x0, x, u);
    b.Y = lerp(y0, y, u);
    b.lift = lerp(l0, up, u) + sin(u * PI) * h;
  }, (u) => u);
  b.lift = up;
  b.squash.kick(-2.2);
  b.armL = b.armR = 0;
};
/** Yes; and no. */
const nod = function* (k: Stage, b: Body | Her, n = 2): Beat {
  for (let i = 0; i < n; i++) {
    b.squash.kick(-1.7);
    yield* k.wait(0.15);
  }
};
const shake = function* (k: Stage, b: Body | Her, n = 3, a = 1): Beat {
  for (let i = 0; i < n; i++) {
    b.sway.kick((i % 2 ? 1 : -1) * a * (i ? 1.6 : 0.8));
    yield* k.wait(0.1);
  }
};
/** Round it goes; `half` is when it is edge on, and nobody can see what is being done. */
const about = function* (k: Stage, b: { turn: number }, to: number, sec = 0.3, half?: () => void): Beat {
  const a = b.turn;
  let done = false;
  yield* k.tween(sec, (u) => {
    b.turn = lerp(a, to, u);
    if (!done && u > 0.5) {
      done = true;
      half?.();
    }
  }, half ? (u) => u : ease);
};
/** A part goes somewhere, and slightly past it. */
const pose = function* (k: Stage, p: Piece, to: Partial<Pick<Piece, 'x' | 'y' | 'rot' | 'sx' | 'sy' | 'skew'>>, sec = 0.3, curve: (u: number) => number = over): Beat {
  const a = { x: p.x, y: p.y, rot: p.rot, sx: p.sx, sy: p.sy, skew: p.skew }, keys = Object.keys(to) as (keyof typeof a)[];
  yield* k.tween(sec, (u) => { for (const q of keys) p[q] = lerp(a[q], to[q]!, curve(u)); }, (u) => u);
};
const shiver = function* (k: Stage, b: Body, sec: number, a = 1.4): Beat {
  for (let t = 0; t < sec; t += k.dt) {
    b.add(sin(t * 74) * a, 0, sin(t * 61) * 0.004 * a);
    yield;
  }
};
/** Not all at once. */
const fade = function* (k: Stage, o: { a?: number }, to: number, sec = 0.2): Beat {
  const a = o.a ?? 1;
  yield* k.tween(sec, (u) => (o.a = lerp(a, to, u)));
};
const earth = (k: Stage, [x, y]: Pt, n = 5): void => {
  for (let i = 0; i < n; i++) k.drop('keep/earth', x + k.rnd.spread(12), y, k.rnd.spread(150), -k.rnd.range(130, 330), k.rnd.range(186, 230), k.rnd.range(0.7, 1.1)).bounce = 0.2;
};
/** Out of an open beak, or a tuba. */
const note = (k: Stage, x: number, y: number, s = 1): Loose => {
  const l = k.put(k.rnd.chance(0.35) ? 'keep/notes' : 'keep/note', x, y, s);
  l.vx = k.rnd.range(-46, 26);
  l.vy = -k.rnd.range(46, 84);
  l.vr = k.rnd.spread(0.7);
  l.life = k.rnd.range(1.1, 1.7);
  l.fade = true;
  return l;
};
/** A flash of light off something. */
const glint = function* (k: Stage, x: number, y: number, s = 1): Beat {
  const l = k.put('keep/glint', x, y, 0);
  l.o.glow = 1.2;
  yield* k.tween(0.28, (u) => { l.sx = l.sy = sin(u * PI) * s; l.rot = u * 0.9; }, (u) => u);
  l.on = false;
};

// ---- and hers

const walk = function* (k: Stage, x: number, y = k.her.Y, sec = 0.3): Beat {
  const q = k.her, x0 = q.X, y0 = q.Y;
  if (abs(x - x0) > 8) q.flip = x < x0 ? -1 : 1;
  q.sit = 0;
  yield* k.tween(sec, (u) => {
    const was = q.X, wy = q.Y;
    q.X = lerp(x0, x, u);
    q.Y = lerp(y0, y, u);
    q.walked += (abs(q.X - was) + abs(q.Y - wy)) * 1.05;
    q.run = min(1, min(u, 1 - u) * 7 + 0.15);
  }, (u) => u);
  q.run = 0;
  q.squash.kick(-0.9);
};
const sit = (k: Stage): void => {
  k.her.sit = 1;
  k.her.squash.kick(-2.4);
  k.sfx('lunge_end', 0.5, 0.9);
};
const flat = function* (k: Stage, to: 0 | 1, sec = 0.26): Beat {
  const q = k.her, a = q.flat, x0 = q.X, x1 = to && q.flip > 0 ? max(x0, -158) : x0;
  // (Not with her head out of the picture.)
  yield* k.tween(sec, (u) => { q.flat = lerp(a, to, u); if (x1 !== x0) q.X = lerp(x0, x1, u); }, to ? (u) => u * u : easeOut);
  q.squash.kick(to ? -1.6 : 1.6);
};
/** Into something, until there is only as much of her as will show. */
const into = function* (k: Stage, part: string, x: number, y: number, up: number, size = 1, sec = 0.34): Beat {
  const q = k.her, s0 = q.size, x0 = q.X, y0 = q.Y;
  q.squash.kick(-1.8);
  yield* k.wait(0.06);
  q.squash.kick(2.4);
  yield* k.tween(sec, (u) => {
    q.X = lerp(x0, x, u);
    q.Y = lerp(y0, y, u);
    q.lift = up * smoothstep(0, 1, u) + sin(u * PI) * 70;
    q.size = lerp(s0, size, u);
    if (u > 0.55) q.behind = part;
  }, (u) => u);
  q.squash.kick(-2.2);
};
/** She falls over, and thinks nothing of it. */
const tumble = function* (k: Stage, d: 1 | -1, far = 40): Beat {
  const q = k.her, x0 = q.X;
  q.armL = q.armR = 0.7;
  yield* k.tween(0.34, (u) => {
    q.X = x0 + d * far * u;
    q.lift = sin(u * PI) * 44;
    q.spin = d * u * 6.283;
  }, (u) => u);
  q.spin = q.lift = 0;
  q.armL = q.armR = 0;
  k.dust(q.X, q.Y, 4, 40);
};

// ------------------------------------------------------------------------------------------------ the washing line, for what has to be hung up

const LINE = -206;
/** (It hangs in the middle, and at either end it goes on up to wherever it is tied.) */
const lineAt = (x: number): number => { const d = abs(x - 40), q = min(d, 460); return LINE + 20 - (q / 380) ** 2 * 26 - (d - q) * 0.166; };
const washing = (pegs: readonly Pt[]) => (k: Stage, b: Batch, rb: Ribbons, cv: CamVec): void => {
  b.flush(cv);
  ROPE.length = 0;
  for (let x = -640; x <= 1360; x += 40) ROPE.push(x, lineAt(x) + sin(k.t * 0.9 + x * 0.01) * 1.2);
  k.string(rb, ROPE, 2.3, 0xbfa684);
  rb.flush(cv);
  for (const [x, y] of pegs) {
    const [px, py] = k.it.at(x, y);
    b.draw('keep/peg', px, py, { rot: k.it.rot + k.it.sway.x * 0.6 + x * 0.0012, sx: 1.15 });
  }
};
const ROPE: number[] = [];

/** Seven, exactly, and not a word out of him. */
const exactly = function* (k: Stage, bow: boolean): Beat {
  const { captain, arm } = k.p, her = k.her;
  yield* k.spend(7, ...k.it.at(24, 32));
  k.pay();
  // He counts it. He counts it again.
  k.meanwhile((function* () { for (let i = 0; i < 6; i++) yield* pose(k, captain!, { rot: i % 2 ? 0 : 0.07 }, 0.09, ease); })());
  k.meanwhile(pose(k, arm!, { rot: 0.5 }, 0.2));
  yield* upon(k, her, k.it.X + 46, k.it.Y + 6, 46 * k.it.s, 40, 0.3);
  her.behind = 'rail';
  const x0 = k.it.X, h0 = her.X;
  yield* k.tween(0.62, (u) => { k.it.X = x0 + 96 * u; her.X = h0 + 96 * u; k.v.go = sin(u * PI); });
  if (bow) yield* pose(k, captain!, { rot: -0.24 }, 0.16);
};
/** Smoke, such as it is. */
const chug = (k: Stage, rate: number): void => {
  k.v.smoke = (k.v.smoke ?? 0) + k.dt * rate;
  if (k.v.smoke < 0.5) return;
  k.v.smoke = 0;
  const [x, y] = k.it.at(24, -54), l = k.put('keep/smoke', x, y, 0.5 * k.rnd.range(0.8, 1.2));
  l.vx = 13 + k.rnd.range(0, 10);
  l.vy = -26;
  l.grow = 0.5;
  l.life = 1.9;
  l.fade = true;
};
const afloat = (k: Stage): void => {
  const t = k.t, r = sin(t * 1.5) * 0.028 + sin(t * 2.7) * 0.01 + k.h[2]! * sin(t * 7) * 0.02 + (k.v.rock ?? 0) * sin(t * 15) * 0.05;
  k.it.add(0, sin(t * 1.9) * 2.2, r);
  k.p.wash!.add(sin(t * 1.2) * 3, 0, -r);
  k.p.puddle!.add((k.v.pud! - k.it.X) / k.it.s, -sin(t * 1.9) * 2.2 / k.it.s, -r);
  chug(k, 1 + (k.v.go ?? 0) * 5);
};
const PUDDLE = (k: Stage): void => { k.v.pud = k.it.X + 16; k.p.puddle!.y = 76; k.p.puddle!.sx = 0.86; };

/** The arrow, along the cloth. */
const AX = 24;
const TACKED = washing([[-74, -76], [-22, -78], [66, -74]]);
const STR: number[] = [];

const LIMELIGHT = { r: 0.05, g: 0.03, b: 0.08, a: 0.3 };
const WISPS = ['w0', 'w1', 'w2', 'w3'];
/** Things that have been kept hot: each of the wisps goes up, and is somewhere else, and goes up again. */
const steam = (k: Stage, n: number, a: number): void => {
  for (let i = 0; i < n; i++) {
    const p = k.p[WISPS[i]!]!, u = (k.t * 0.26 + i * 0.37) % 1;
    p.soft = 1.3;
    p.o.a = 0.42 * a * sin(u * PI) ** 0.8;
    p.on = p.o.a > 0.02;
    p.add(0, 11 - u * 30, 0, 0.9 + 0.7 * u, 0.8 + 0.5 * u, sin(k.t * 1.1 + i * 2) * 0.16);
  }
};
/** Up against the door frame, as straight as she'll go, and a pencil laid across the top of her head. `more`: an eighth of an inch. */
const measured = function* (k: Stage, more: 0 | 1): Beat {
  const her = k.her, [x] = k.it.at(-7, 0);
  yield* walk(k, x, HZ + 18, 0.38);
  her.flip = 1;
  her.lookX = 0;
  her.lookY = -0.1;
  her.squash.kick(1.4);
  if (more) {
    yield* k.tween(0.3, (u) => { her.sy = 1 + 0.13 * u; her.sx = 1 - 0.05 * u; her.sway.kick(sin(u * 40) * 0.05); });
    k.sfx('twang', 0.4, 1.4);
    k.pay();
  }
  const y = her.at(0, -37)[1], q = k.put('keep/doorframe/pencil', x + 210, y - 2, 1.05), s = k.it.s;
  yield* k.tween(0.2, (u) => (q.x = lerp(x + 210, x + 6, u)), easeOut);
  const l = k.put('keep/doorframe/line', x + 6, y, s * 0.94);
  l.behind = false;
  l.sx = 0.1;
  k.sfx('chalk', 0.6, 1.4);
  yield* k.tween(0.24, (u) => { l.sx = s * 0.94 * u; q.x = x + 6 - 26 * u + sin(u * 20) * 3; });
  k.pay(-5, 20);
  k.meanwhile((function* () { yield* k.tween(0.24, (u) => { q.x = lerp(x - 20, x + 240, u); q.o.a = min(1, (1 - u) * 4); }, (u) => u * u); q.on = false; })());
  if (more) yield* k.tween(0.3, (u) => { her.sy = 1.13 - 0.13 * u; her.sx = 0.95 + 0.05 * u; });
  yield* walk(k, x - 74, HZ + 50, 0.3);
  // No change.
  her.flip = 1;
  her.look(x + 6, y);
};

/** For anything that has not been given a turn of its own yet: it stands there, breathes, and does what it does. */
const plainly: Act = function* (k) {
  k.her.armR = 0.7;
  yield* nod(k, k.it, 1);
  k.pay();
  k.her.armR = 0;
  yield* shake(k, k.it, 2, 0.5);
};
export const PLAIN: Keep = {
  s: 1.6, at: [60, 196], foot: [0, 84], parts: ['whole'], see: [0, 0], give: [0, 0], tell: ['perk', 'lean', 'droop'], hers: ['point', 'near', 'wave'],
  live: (k) => k.p.whole!.add(0, 0, sin(k.t * 0.9) * 0.012, 1, 1 + 0.008 * sin(k.t * 1.7)), acts: [plainly, plainly, plainly],
};

// ------------------------------------------------------------------------------------------------ and all of them

export const ACTS: Readonly<Record<string, Keep>> = {
  // ================================================================== the garden
  coats: {
    s: 1.62, at: [70, 188], foot: [4, 86], give: [-9, -4],
    parts: ['pots', 'small', 'big', 'pot', 'arm', 'earth'],
    pivots: { small: [-45, 38], big: [-9, 34], arm: [50, 26] },
    see: [40, -64], hers: ['near', 'near', 'pay'], look: [[-9, -8], [38, -66], [-45, 30]], tell: ['jig', 'perk', 'lean'],
    live: (k) => {
      const t = k.t, { arm, small, big } = k.p, q = now_and_then(t, 5.2, 1.5);
      // It is feeling about for the rest of itself.
      arm!.add(0, 0, sin(t * 0.9) * 0.045 + q * sin(t * 6) * 0.05 - k.h[2]! * 0.12, 1, 1 + 0.02 * sin(t * 1.7) + 0.06 * k.h[1]!, sin(t * 0.63) * 0.05);
      small!.add(0, 0, sin(t * 1.4 + 1) * 0.06, 1 - 0.12 * k.h[0]!, 1 - 0.16 * k.h[0]!);
      big!.add(0, 0, sin(t * 1.2) * 0.05, 1 - 0.08 * k.h[0]!, 1 - 0.14 * k.h[0]!);
    },
    acts: [
      function* (k) {
        const { small, big, arm } = k.p, her = k.her;
        yield* walk(k, -78, 208, 0.24);
        her.armL = her.armR = 0.6;
        k.sfx('stitch', 0.5, 0.7);
        for (const [p, x, y] of [[small!, -45, 34], [big!, -9, 30]] as const) {
          earth(k, k.it.at(x, y), 5);
          k.meanwhile(pose(k, p, { y: -46, rot: -0.5 }, 0.22));
          k.meanwhile(fade(k, p.o, 0, 0.34));
        }
        k.meanwhile(pose(k, arm!, { rot: 0.32, sy: 0.72 }, 0.5));
        k.pay();
        yield* k.wait(0.3);
        her.armL = her.armR = 0;
        // Somebody had been led to expect a duffel coat.
        const [x, y] = k.it.at(-9, 36), w = k.put('keep/coats/worm', x, y - 12, 0);
        yield* k.tween(0.36, (u) => { w.sx = 1.5; w.sy = 1.5 * over(u); w.rot = sin(u * 9) * 0.14; }, (u) => u);
      },
      function* (k) {
        const { arm, small, big } = k.p;
        k.pay(38, -66);
        k.her.armR = 1;
        const [x, y] = k.it.at(-4, -48), c = k.put('keep/coats/thimble', x, y, 1.7);
        k.meanwhile((function* () { yield* k.tween(0.2, (u) => (c.rot = -1.9 * u)); for (let i = 0; i < 12; i++) { const d = k.put('keep/drop', c.x - 16 + k.rnd.spread(6), c.y + 12, 1); d.vy = 120; d.g = 900; d.life = 0.26; if (i % 4 === 0) k.sfx('shot_end', 0.6, 0.7); yield* k.wait(0.035); } yield* fade(k, c.o, 0, 0.2); c.on = false; })());
        yield* k.wait(0.4);
        k.her.armR = 0;
        k.meanwhile(pose(k, small!, { sx: 1.25, sy: 1.25 }, 0.4));
        k.meanwhile(pose(k, big!, { sx: 1.12, sy: 1.12 }, 0.5));
        // Nothing, for ten minutes. Then an elbow.
        yield* pose(k, arm!, { sy: 0.9 }, 0.12, ease);
        yield* pose(k, arm!, { sx: 1.12, sy: 1.24, rot: -0.1 }, 0.4);
        k.it.sway.kick(1.1);
      },
      function* (k) {
        const [x, y] = k.it.at(-9, 32), her = k.her;
        yield* k.spend(12, x, y);
        earth(k, [x, y], 4);
        const w = k.put('keep/coats/waistcoat', x, y, 0);
        yield* k.tween(0.3, (u) => { w.sx = w.sy = 1.3 * over(u); w.y = y - 52 * ease(u); }, (u) => u);
        k.pay();
        yield* k.fly(w, () => her.at(0, 6), 54, 0.3, 0.62);
        her.squash.kick(-1.8);
        k.sfx('lunge_end', 0.6);
        yield* k.tween(0.2, (u) => { [w.x, w.y] = her.at(0, 6); w.o.a = 1 - u; });
        w.on = false;
      },
    ],
  },

  bicycle: {
    s: 1.55, at: [50, 180], foot: [20, 81], give: [58, 0], feet: [[-17, 11], [62, 11]],
    parts: ['back', 'fore', 'frame', 'bars', 'grass'],
    pivots: { back: [-17, 53.5], fore: [62, 44.5], bars: [43, 3], frame: [20, 81] }, flat: ['grass'],
    see: [46, -8], hers: ['point', 'wave', 'near'], look: [[-6, 2], [50, -10], [4, 4]], tell: ['jig', 'droop', 'lean'],
    set: (k) => { k.it.rot = 0.09; },
    live: (k) => {
      const t = k.t, { back, fore, bars, grass } = k.p, w = sin(t * 1.9) * 0.04 * k.idle, x = sin(t * 0.55) * 15 * k.idle;
      k.it.add(x, 0, w);
      grass!.add(-x / k.it.s, 0, -w);
      const roll = (k.v.roll ?? 0) + x * 0.022;
      back!.add(0, 0, roll);
      fore!.add(0, 0, roll);
      // Have you got me?
      const look = max(now_and_then(t, 3.7, 1.5, 1.4) * k.idle, k.v.look ?? 0, k.h[1]!), q = 1 - 1.75 * ease(clamp01(look * 1.25));
      bars!.add(0, 0, -w * 1.6 + look * 0.05, q, 1);
      fore!.add(0, 0, 0, 1 - 0.22 * look, 1);
    },
    acts: [
      function* (k) {
        const it = k.it, her = k.her, x0 = it.X;
        yield* walk(k, -74, 200, 0.22);
        her.armR = 0.7;
        k.sfx('bell', 0.3, 1.6);
        it.squash.kick(1.2);
        k.pay();
        // Off it goes: past you, right round behind, and away through the gate.
        yield* k.tween(0.34, (u) => { it.X = x0 + 330 * u * u; k.v.roll = u * u * 9; it.rot = 0.09 - 0.2 * sin(u * PI); her.look(it.X, 90); }, (u) => u);
        it.turn = -1;
        it.rot = 0;
        yield* k.tween(0.5, (u) => { it.X = lerp(x0 + 330, -150, u); it.Y = lerp(150, 70, u); it.s = lerp(1.1, 0.42, u); k.v.roll = -u * 8; it.rot = sin(u * 16) * 0.06; her.look(it.X, 40); }, (u) => u);
        yield* k.tween(0.3, (u) => { it.X = lerp(-150, -192, u); it.Y = lerp(70, 52, u); it.s = lerp(0.42, 0.16, u); it.a = 1 - u * u; });
        it.on = false;
        her.armR = 0;
      },
      function* (k) {
        const it = k.it;
        k.meanwhile(k.tween(0.2, (u) => (k.v.look = u)));
        yield* shake(k, it, 3, 1.5);
        // Over it goes, towards you, and there it lies with a wheel going round.
        yield* k.tween(0.32, (u) => { it.sy = 1 - 0.48 * u; it.skew = -0.62 * u; it.rot = 0.09 - 0.05 * u; }, (u) => u ** 2.4);
        k.sfx('land', 0.4, 0.9);
        k.dust(it.X, it.Y + 4, 7, 190);
        k.pay(20, 60);
        k.meanwhile(k.tween(0.8, (u) => (k.v.roll = (1 - (1 - u) ** 2) * 7)));
        yield* k.tween(0.18, (u) => (it.sy = 0.52 + sin(u * PI) * 0.08), (u) => u);
        yield* walk(k, -84, 212, 0.24);
        k.her.flip = 1;
        sit(k);
      },
      function* (k) {
        const it = k.it, her = k.her, x0 = it.X, [sx, sy] = it.at(-4, 2);
        yield* upon(k, her, sx, it.Y + 4, it.Y - sy + 6, 46, 0.28);
        her.sit = 1;
        k.sfx('bell', 0.35, 1.7);
        k.pay();
        yield* k.tween(0.34, (u) => { it.X = x0 + 560 * u * u; her.X = sx + 560 * u * u; k.v.roll = u * u * 14; it.rot = 0.09 + u * 0.12; }, (u) => u);
        it.on = false;
        k.sfx('swipe', 0.4, 0.8);
        // Through the hedge.
        for (let i = 0; i < 16; i++) { const l = k.drop('keep/leaf', -40 + k.rnd.spread(46), 4 + k.rnd.spread(24), k.rnd.spread(200), -k.rnd.range(80, 280), k.rnd.range(150, 262), k.rnd.range(0.7, 1.2)); l.g = 480; l.drag = 1.4; l.bounce = 0; }
        her.sit = 0;
        her.armL = her.armR = 0.9;
        yield* k.tween(0.42, (u) => { her.X = lerp(-40, -128, u); her.Y = lerp(120, 214, u); her.lift = 130 * (1 - u) + sin(u * PI) * 70; her.spin = -u * 6.283; }, (u) => u);
        her.lift = her.spin = her.armL = her.armR = 0;
        her.flip = 1;
        k.dust(her.X, her.Y, 6, 60);
        sit(k);
      },
    ],
  },

  marrow: {
    s: 1.66, at: [62, 184], foot: [4, 83], give: [-22, -30], feet: [[-66, 6], [-41, 6], [41, 6], [66, 6]],
    parts: ['table', 'second', 'card', 'first', 'zip', 'wad'],
    pivots: { second: [-10, -6], card: [-10, -6], wad: [46, 10], first: [14, 36], zip: [14, 13] },
    see: [40, -20], hers: ['point', 'up', 'near'], look: [[2, 8], [-30, -34], [50, 0]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { second, card, wad } = k.p, b = sin(t * 1.5);
      // The one that came second would rather not say anything.
      second!.add(0, 0, -0.03 * k.h[0]! + sin(t * 0.7) * 0.008, 1 + 0.012 * b + 0.06 * k.h[1]!, 1 + 0.02 * b + 0.1 * k.h[1]!);
      card!.add(0, 0, -0.03 * k.h[0]! + sin(t * 0.7) * 0.008, 1, 1);
      wad!.add(0, 0, 0, 1 + 0.02 * sin(t * 1.1) + 0.1 * k.h[2]!, 1 + 0.03 * sin(t * 1.1) + 0.16 * k.h[2]!);
    },
    acts: [
      function* (k) {
        const { second, card, zip } = k.p;
        k.her.armR = 0.75;
        k.meanwhile(glint(k, ...k.it.at(4, 12), 1.3));
        zip!.o.flash = 0.3;
        k.meanwhile(pose(k, card!, { x: 5, y: -9, rot: 0.2 }, 0.26));
        yield* pose(k, second!, { x: 5, y: -9, rot: 0.2 }, 0.26);
        zip!.o.flash = 0;
        k.her.armR = 0;
        // "A zip," says the marrow.
        k.meanwhile(pose(k, card!, { x: 0, y: 6, rot: 0.06 }, 0.2));
        yield* pose(k, second!, { x: 0, y: 2, rot: -0.02, sx: 0.96, sy: 0.84 }, 0.2);
        k.pay();
        yield* k.wait(0.3);
        // It asks if it could have a minute.
        k.meanwhile(pose(k, card!, { x: -132, y: 9, rot: -0.14 }, 0.3, ease));
        yield* pose(k, second!, { sx: -0.94, rot: 0.03 }, 0.3, ease);
      },
      function* (k) {
        const { second, card, table, first } = k.p;
        yield* pose(k, second!, { sx: 1.02, sy: 0.94 }, 0.12, ease);
        k.meanwhile(pose(k, card!, { x: 21, y: -20, rot: 0.1 }, 0.8, (u) => over(ease(u))));
        k.meanwhile(pose(k, second!, { sx: 1.34, sy: 1.5, y: -2 }, 0.8, (u) => over(ease(u))));
        // You can hear it.
        for (let i = 0; i < 5; i++) { k.sfx('taut', 0.16, 0.6 + i * 0.09); k.it.squash.kick(-0.5); if (i === 2) k.pay(); yield* k.wait(0.15); }
        k.meanwhile(pose(k, table!, { sy: 0.965 }, 0.2));
        yield* pose(k, first!, { x: 7 }, 0.2);
      },
      function* (k) {
        const { wad, first, zip } = k.p, her = k.her;
        yield* walk(k, -56, 212, 0.24);
        her.armR = 0.9;
        k.sfx('slip', 0.5, 1.3);
        yield* pose(k, wad!, { sx: 1.35, sy: 1.6 }, 0.2);
        k.pay(48, 0);
        k.meanwhile(pose(k, first!, { sy: 0.72 }, 0.7, ease));
        k.meanwhile(pose(k, zip!, { y: 9 }, 0.7, ease));
        yield* pose(k, wad!, { sx: 0.8, sy: 0.4, y: 8 }, 0.75, ease);
        her.armR = 0;
        // Half an hour, to get it looking like a marrow again.
        k.meanwhile(pose(k, first!, { sy: 1 }, 0.24));
        k.meanwhile(pose(k, zip!, { y: 0 }, 0.24));
        k.sfx('heal', 0.4, 0.8);
        yield* pose(k, wad!, { sx: 0.94, sy: 0.9, y: 0 }, 0.24);
      },
    ],
  },

  tortoise: {
    s: 1.62, at: [58, 182], foot: [0, 79], give: [-20, 14],
    parts: ['back', 'shell', 'straw', 'neck', 'head', 'lid', 'box', 'feet'],
    pivots: { head: [-44, -36], neck: [-26, 16], lid: [-61, -57], shell: [14, 22] }, rides: { head: 'neck', lid: 'head' },
    see: [-62, -52], hers: ['near', 'shrug', 'up'], look: [[-62, -52], [-62, -52], [20, 18]], tell: ['', 'droop', ''],
    live: (k) => {
      const t = k.t, { neck, head, lid, shell } = k.p, b = sin(t * 0.9);
      // He is hardly breathing. That is how he does it.
      shell!.add(0, 0, 0, 1, 1 + 0.011 * b);
      neck!.add(0, 0, sin(t * 0.36) * 0.03 - 0.07 * k.h[0]!, 1, 1 + 0.02 * k.h[0]!);
      head!.add(0, 0, sin(t * 0.36 + 1) * 0.05 + 0.08 * k.h[2]!);
      const shut = max(now_and_then(t, 5.3, 1.1), k.v.shut ?? 0);
      lid!.add(0, 0, 0, 1 + 0.06 * shut, 1 + 0.95 * shut);
    },
    acts: [
      function* (k) {
        yield* walk(k, -118, 212, 0.2);
        k.her.flip = 1;
        sit(k);
        k.her.look(...k.it.at(-62, -52));
        k.pay();
        for (let i = 0; i < 3; i++) { k.her.armR = i % 2 ? 0.1 : 0.6; k.her.armL = i % 2 ? 0.5 : 0.1; k.sfx('talk.pocket', 0.5, 1 + i * 0.06); yield* k.wait(0.16); }
        k.her.armL = k.her.armR = 0;
        // He thinks about it for a long time, even for him.
        yield* k.tween(0.3, (u) => (k.v.shut = u));
        yield* k.wait(0.2);
        k.meanwhile(k.tween(0.3, (u) => (k.v.shut = 1 - u)));
        yield* pose(k, k.p.head!, { rot: -0.2, x: -4 }, 0.36);
      },
      function* (k) {
        yield* shake(k, k.her, 2, 0.8);
        k.meanwhile(k.tween(0.3, (u) => (k.v.shut = u)));
        k.pay();
        yield* pose(k, k.p.neck!, { y: 5 }, 0.14, ease);
        yield* pose(k, k.p.neck!, { y: 44, rot: 0.1, sy: 0.9 }, 0.46, ease);
        for (let i = 0; i < 3; i++) k.drop('keep/straw', ...k.it.at(-50 + i * 20, 14), k.rnd.spread(90), -110, 226, 1);
        k.it.squash.kick(-1);
      },
      function* (k) {
        const her = k.her, [x, y] = k.it.at(24, 24);
        k.meanwhile(pose(k, k.p.shell!, { x: 13 }, 0.24));
        yield* into(k, 'box', x - 4, k.it.Y, k.it.Y - y - 46, 0.96, 0.34);
        for (let i = 0; i < 7; i++) k.drop('keep/straw', x + k.rnd.spread(40), y - 6, k.rnd.spread(140), -k.rnd.range(80, 240), k.rnd.range(196, 236), 1);
        k.sfx('puff', 0.35, 0.9);
        k.pay();
        k.meanwhile(k.tween(0.5, (u) => (k.v.shut = u)));
        k.meanwhile(pose(k, k.p.neck!, { y: 14, rot: 0.06 }, 0.6, ease));
        yield* k.tween(0.5, (u) => (her.rot = 0.17 * u));
      },
    ],
  },

  tidy: {
    s: 1.62, at: [66, LINE + 14], foot: [0, -68], floor: 214, give: [10, 20],
    parts: ['cloth', ...Array.from({ length: 23 }, (_, i) => `p${i}`), 'loose', 'card', 'back'],
    pivots: { card: [-34, 8], back: [0, -68] }, hidden: ['back'],
    see: [0, 0], hers: ['near', 'needle', 'point'], look: [[64, -40], [-10, -40], [40, 10]], tell: ['', '', 'shy'],
    live: (k) => {
      const t = k.t, w = sin(t * 0.8) * 0.018 + sin(t * 1.9) * 0.007;
      k.it.add(0, 0, w, 1 - 0.1 * k.h[0]!, 1, sin(t * 0.8 + 0.6) * 0.03);
      k.p.card!.add(0, 0, sin(t * 1.3) * 0.03 + k.h[2]! * sin(t * 15) * 0.03);
      k.p.loose!.add(0, 0, 0.01 * sin(t * 2) + k.h[1]! * sin(t * 9) * 0.03);
    },
    over: washing([[-58, -61], [6, -65], [62, -61]]),
    acts: [
      function* (k) {
        k.her.armR = 0.9;
        yield* walk(k, -120, 210, 0.2);
        k.sfx('flutter', 0.6, 0.6);
        yield* about(k, k.it, -1, 0.44, () => { for (const [n, q] of Object.entries(k.p)) q.on = n === 'back'; });
        k.her.armR = 0;
        k.pay();
        // where it doesn't show
        for (const [x, y] of [[62, -54], [-62, -54], [-60, 54], [60, 54]] as const) { k.meanwhile(glint(k, ...k.it.at(x, y), 1.1)); k.sfx('pin_back', 0.5, 1.1); yield* k.wait(0.1); }
      },
      function* (k) {
        const her = k.her;
        her.needle = 'hand';
        her.armR = 0.4;
        her.aim = 0.3;
        yield* walk(k, -128, 208, 0.16);
        // One like that. It is harder than it looks
        for (const [ax, ay, bx, by] of [[-74, 236, -38, 214], [-22, 218, -6, 250], [18, 244, 62, 226], [70, 208, 96, 246]] as const) {
          const s = k.thread(5.4, 0xd2332e);
          yield* k.tween(0.1, (u) => { const m = lerp(0, 1, u); s.pts.length = 0; s.pts.push(ax, ay, lerp(ax, bx, m * 0.5) + 2, lerp(ay, by, m * 0.5) - 5 * u, lerp(ax, bx, m), lerp(ay, by, m)); her.look(lerp(ax, bx, u), lerp(ay, by, u)); her.X = -128 + (ax + 74) * 0.4; }, (u) => u);
          k.sfx('stitch', 0.45, 0.7 + ax * 0.002);
        }
        k.pay();
        her.needle = 'back';
        her.armR = 0;
        k.it.sway.kick(0.6);
        yield* walk(k, -146, 212, 0.24);
        her.flip = 1;
        her.sway.kick(1.8);
      },
      function* (k) {
        const { cloth, loose, card } = k.p, her = k.her;
        yield* walk(k, -96, 210, 0.18);
        her.armR = 1;
        yield* pose(k, k.p.p5!, { x: -16, y: 8, rot: -0.5 }, 0.16);
        k.sfx('slip', 0.6, 1.1);
        k.pay();
        // It was the one holding up the others.
        const fall = function* (q: Piece, i: number): Beat {
          yield* k.wait(0.05 + i * 0.026);
          if (i % 4 === 0) k.sfx('pin_back', 0.4, 1 - i * 0.02);
          const d = k.rnd.spread(1);
          yield* k.tween(0.46, (u) => { q.y = u * u * 200; q.x = d * 40 * u; q.rot = d * 5 * u; q.o.a = min(1, (1 - u) * 4); }, (u) => u);
          q.on = false;
        };
        const all = [5, 4, 3, 6, 7, 2, 8, 1, 0, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
        for (const [i, n] of all.entries()) k.meanwhile(fall(k.p[`p${n}`]!, i));
        k.meanwhile(fall(card!, 6));
        k.meanwhile(fall(loose!, 14));
        her.armR = 0;
        yield* k.wait(0.5);
        yield* k.tween(0.5, (u) => { cloth!.y = -u * u * 90; cloth!.x = u * 190; cloth!.rot = u * 1.3; cloth!.sx = cos(u * 5); cloth!.o.a = min(1, (1 - u) * 3); }, (u) => u);
        cloth!.on = false;
        yield* tumble(k, -1, 20);
      },
    ],
  },

  bird: {
    s: 1.6, at: [62, 190], foot: [2, 88], give: [-46, -70],
    parts: ['fence', 'sing', 'shut', 'n0', 'n1'],
    pivots: { sing: [12, 10], shut: [12, 10], n0: [-62, -60], n1: [-70, -20] }, flat: ['n0', 'n1'],
    see: [-30, -72], hers: ['wave', 'up', 'near'], look: [[-30, -72], [-30, -72], [-26, 14]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { sing, shut, n0, n1 } = k.p, quiet = max(k.v.quiet ?? 0, k.h[1]! > 0.5 ? 1 : 0), go_ = !quiet && (t % 3.4 < 2.7 || k.h[0]! > 0.3), beat = abs(sin(t * 7.2));
      // It does not stop. That is all it does
      const open = go_ && beat > 0.22;
      sing!.on = open;
      shut!.on = !open;
      for (const q of [sing!, shut!]) q.add((k.v.along ?? 0) + k.h[2]! * 6, 0, go_ ? -0.03 * beat - 0.05 * k.h[0]! : 0.02, 1 - 0.02 * beat * +go_, 1 + (go_ ? 0.035 * beat : 0.008 * sin(t * 2)));
      n0!.on = n1!.on = false;
      k.v.sung = (k.v.sung ?? 0) + (go_ ? k.dt : 0);
      if (k.v.sung > 0.46 - 0.2 * k.h[0]!) {
        k.v.sung = 0;
        note(k, ...k.it.at(-58 + (k.v.along ?? 0), -72), 1.25);
      }
    },
    acts: [
      function* (k) {
        yield* k.wait(0.1);
        for (let i = 0; i < 9; i++) {
          if (i === 3) k.pay();
          const l = note(k, ...k.it.at(-58, -72), k.rnd.range(1.1, 1.7));
          l.vx = -k.rnd.range(10, 130);
          k.sfx('whistle', 0.12, 1.3 + k.rnd.next() * 0.5);
          k.it.squash.kick(0.5);
          k.her.sway.kick(i % 2 ? 0.7 : -0.7);
          yield* k.wait(0.09);
        }
      },
      function* (k) {
        k.v.quiet = 1;
        k.sfx('hush', 0.3, 1.2);
        k.it.squash.kick(-1.4);
        yield* k.wait(0.42);
        // They pay up; and a light goes on, two doors down.
        const all = [];
        for (let i = 0; i < 3; i++) all.push(i);
        k.v.window = 1;
        k.pay(74, -40);
        yield* k.wait(0.7);
        yield* pose(k, k.p.shut!, { rot: 0.05 }, 0.3);
      },
      function* (k) {
        const [x, y] = k.it.at(-42, 14);
        k.v.along = 6;
        yield* upon(k, k.her, x, k.it.Y + 2, k.it.Y - y + 2, 40, 0.34);
        k.her.flip = 1;
        k.pay();
        for (let i = 0; i < 7; i++) {
          const [hx, hy] = k.her.head();
          // (With her chin up, as she has seen it done.)
          k.her.lookX = -0.3;
          k.her.lookY = i % 2 ? -1 : -0.75;
          note(k, hx - 22, hy - 44, 1.1);
          k.sfx('talk.pocket', 0.35, 1 + [0, 0.12, 0.26, 0.12, 0.33, 0.5, 0.33][i]!);
          k.her.sway.kick(i % 2 ? 0.9 : -0.9);
          k.her.squash.kick(0.7);
          yield* k.wait(0.12);
        }
      },
    ],
    lamps: (k, r) => {
      // Later on, the lady two doors down opens her window, and leaves it open.
      if (k.v.window) r.light(176, -56, 60, 160, 0xffd08a, 0.8 * min(1, k.v.window));
    },
  },

  lint: {
    s: 0.86, at: [96, 208], foot: [0, 81], give: [0, -4], her: [-150, 214],
    parts: ['legL', 'legR', 'body', 'shut', 'fistL', 'fistR'],
    pivots: { legL: [-22, 32], legR: [20, 32], fistL: [-42, 6], fistR: [40, 2] }, hidden: ['shut'],
    see: [0, -10], hers: ['fists', 'point', 'near'], look: [[-66, -26], [55, -47], [0, 20]], tell: ['jig', 'perk', 'droop'],
    live: (k) => {
      const t = k.t, { fistL, fistR, legL, legR } = k.p, q = k.idle * (1 - 0.6 * k.h[2]!), st = sin(t * 5.4);
      // Feet well apart. It is shaking slightly; it would call that being ready
      k.it.add(st * 5 * q, -abs(st) * 5 * q, st * 0.03 * q + sin(t * 43) * 0.004);
      legL!.add(0, max(0, st) * -6 * q, st * 0.08 * q);
      legR!.add(0, max(0, -st) * -6 * q, st * 0.08 * q);
      fistL!.add(cos(t * 6.3) * 4 * q, sin(t * 6.3) * 5 * q + 10 * k.h[2]!, 0.1 * sin(t * 3) - 0.2 * k.h[2]!);
      fistR!.add(cos(t * 6.3 + 2) * 4 * q, sin(t * 6.3 + 2) * 5 * q + 16 * k.h[2]!, -0.1 * sin(t * 3) + 0.25 * k.h[2]!);
    },
    acts: [
      function* (k) {
        const it = k.it, her = k.her;
        her.armL = her.armR = 0.62;
        yield* k.tween(0.16, (u) => { it.X = 96 + 22 * u; it.rot = 0.12 * u; });
        // Its eyes are shut.
        k.p.shut!.on = true;
        yield* k.tween(0.26, (u) => { it.X = lerp(118, -92, u); it.rot = lerp(0.12, -0.16, u); it.lift = abs(sin(u * 9)) * 12; }, (u) => u * u);
        it.lift = 0;
        k.sfx('land', 0.4, 1.3);
        it.squash.kick(-2.4);
        her.armL = her.armR = 0.8;
        // You fall over, to be fair to it.
        k.meanwhile(k.tween(0.2, (u) => (her.X = lerp(-150, -160, u))));
        yield* flat(k, 1, 0.24);
        k.dust(her.X - 50, her.Y, 5, 80);
        k.p.shut!.on = false;
        yield* k.tween(0.24, (u) => { it.X = lerp(-92, -84, u); it.rot = -0.16 + sin(u * PI) * 0.1; });
        it.rot = -0.1;
        k.pay();
        her.armL = her.armR = 0;
        yield* k.wait(0.26);
        yield* flat(k, 0, 0.18);
      },
      function* (k) {
        const it = k.it, { fistL } = k.p, her = k.her;
        yield* walk(k, -2, 214, 0.26);
        her.armR = 0.7;
        yield* pose(k, fistL!, { rot: 0.7 }, 0.14);
        k.sfx('pin_back', 0.5);
        yield* pose(k, fistL!, { rot: 0 }, 0.14);
        her.armR = 0;
        // It says thank you, and hits you.
        yield* nod(k, it, 1);
        yield* pose(k, fistL!, { x: 26, rot: 0.2 }, 0.09, ease);
        yield* pose(k, fistL!, { x: -46, rot: -0.1 }, 0.07, ease);
        k.sfx('land', 0.35, 1.5);
        k.pay();
        k.meanwhile(pose(k, fistL!, { x: 0, rot: 0 }, 0.3));
        yield* tumble(k, -1, 74);
        her.flip = 1;
      },
      function* (k) {
        const it = k.it, her = k.her;
        yield* shake(k, it, 3, 1.2);
        k.pay();
        // Twenty minutes.
        k.meanwhile(pose(k, k.p.fistL!, { y: 40, rot: -0.7 }, 0.4));
        k.meanwhile(pose(k, k.p.fistR!, { y: 52, rot: 0.8 }, 0.4));
        k.p.shut!.on = true;
        yield* k.tween(0.4, (u) => { it.sy = 1 - 0.2 * u; it.rot = 0.16 * u; });
        yield* walk(k, 6, 214, 0.24);
        her.armR = 0.45;
        it.squash.kick(1);
        const x0 = it.X, y0 = it.Y;
        yield* k.tween(0.32, (u) => { const [x, y] = her.at(20, 4); it.X = lerp(x0, x, u); it.Y = lerp(y0, her.Y + 2, u); it.lift = lerp(0, her.Y - y - 12, u) + sin(u * PI) * 40; it.s = lerp(0.86, 0.3, u); }, (u) => u);
        her.squash.kick(-1);
        her.look(it.X, it.Y - it.lift);
      },
    ],
  },

  // ================================================================== the harbour
  'ferry.1': {
    s: 1.4, at: [48, 206], foot: [0, 73], give: [20, 20],
    parts: ['puddle', 'ship', 'sign', 'captain', 'arm', 'rail', 'wash'], again: { puddle: 'keep/puddle' }, pivots: { captain: [62, 38], arm: [50, 16], sign: [-36, 32], puddle: [0, 0] }, flat: ['ship', 'sign', 'captain', 'rail', 'arm'], lies: ['puddle'], airy: ['wash'], pool: [218, 37, 70], rides: { arm: 'captain' },
    see: [62, -10], hers: ['pay', 'pay', 'away'], look: [[20, 30], [62, -10], [80, 74]], tell: ['', '', ''], set: PUDDLE,
    live: (k) => {
      afloat(k);
      const t = k.t;
      k.p.captain!.add(0, 0, sin(t * 0.9) * 0.02 - 0.09 * k.h[0]!);
      k.p.arm!.add(0, 0, sin(t * 2.2) * 0.06 + max(k.h[1]!, k.v.talk ?? 0) * sin(t * 13) * 0.24);
    },
    acts: [
      (k) => exactly(k, false),
      function* (k) {
        yield* k.spend(10, ...k.it.at(24, 32));
        // It isn't about the money. He explains what it is about.
        k.v.talk = k.v.rock = 1;
        k.pay(62, -20);
        for (let i = 0; i < 6; i++) { k.p.captain!.sy = i % 2 ? 0.95 : 1.07; k.sfx('mutter', 0.3, 1.5 + i * 0.05); k.her.squash.kick(i === 5 ? -1.4 : 0.2); yield* k.wait(0.13); }
        k.p.captain!.sy = 1;
        yield* k.tween(0.3, (u) => (k.v.talk = k.v.rock = 1 - u));
      },
      function* (k) {
        const her = k.her, x0 = k.it.X;
        // It's four steps.
        her.look(k.it.X + 190, 230);
        yield* walk(k, 246, 250, 0.6);
        k.pay(84, 60);
        her.flip = -1;
        yield* k.tween(0.7, (u) => { k.it.X = x0 + 46 * u; k.v.go = 0.4; });
      },
    ],
  },
  'ferry.2': {
    s: 1.4, at: [48, 206], foot: [0, 73], give: [56, 0],
    parts: ['puddle', 'ship', 'sign', 'captain', 'arm', 'rail', 'wash'], again: { puddle: 'keep/puddle' }, pivots: { captain: [62, 38], arm: [50, 18], sign: [-36, 32], puddle: [0, 0] }, flat: ['ship', 'sign', 'captain', 'rail', 'arm'], lies: ['puddle'], airy: ['wash'], pool: [218, 37, 70],
    see: [62, -10], hers: ['pay', 'pay', 'near'], look: [[62, -14], [20, 30], [62, -10]], tell: ['', '', ''], set: PUDDLE,
    live: (k) => {
      afloat(k);
      const t = k.t;
      k.p.captain!.add(0, 0, sin(t * 0.9) * 0.02 + 0.07 * k.h[2]!, 1, 1 + 0.03 * k.h[0]!);
      k.p.arm!.add(0, 0, sin(t * 1.6) * 0.05 - 0.12 * k.h[0]!);
    },
    acts: [
      function* (k) {
        const c = k.p.captain!;
        k.meanwhile(k.spend(20, ...k.it.at(58, 24)));
        yield* k.wait(0.36);
        // He shuts his eyes.
        k.v.rock = 0.4;
        yield* pose(k, c, { rot: -0.1, sy: 0.93 }, 0.1);
        for (let i = 0; i < 3; i++) { k.sfx('talk.inch', 0.3, 1 + i * 0.1); c.x = i % 2 ? 1.6 : -1.6; yield* k.wait(0.05); }
        c.x = k.v.rock = 0;
        k.pay();
        yield* pose(k, c, { rot: 0.06, sy: 1.08 }, 0.16);
        yield* pose(k, c, { rot: 0, sy: 1 }, 0.24);
      },
      (k) => exactly(k, true),
      function* (k) {
        const c = k.p.captain!, [x, y] = k.it.at(52, 12), w = k.put('keep/ferry.2/whelk', x, y, 0);
        yield* pose(k, c, { rot: 0.14, y: 6 }, 0.22);
        yield* pose(k, c, { rot: -0.05, y: 0 }, 0.2);
        // He has still got it.
        k.sfx('knot_s', 0.25, 1.5);
        yield* k.tween(0.36, (u) => { w.sx = w.sy = 1.45 * over(u); w.y = y - 74 * ease(u); w.x = x - 16 * u; w.rot = sin(u * 7) * 0.12; }, (u) => u);
        k.meanwhile(glint(k, w.x + 6, w.y - 10, 1.2));
        k.pay();
        yield* nod(k, k.her, 2);
      },
    ],
  },

  lost: {
    s: 1.56, at: [60, 190], foot: [0, 89], give: [10, 20],
    parts: ['string', 'clerk', 'eyes', 'counter', 'bell', 'form', 'arm', 'pen'],
    pivots: { clerk: [2, 40], pen: [-34, 2], arm: [36, 4], bell: [66, 40], form: [-45, 38], string: [2, 40], eyes: [2, 40] }, rides: { string: 'clerk', eyes: 'clerk', arm: 'clerk', pen: 'clerk' }, flat: ['eyes'],
    see: [2, -8], hers: ['point', 'needle', 'up'], look: [[2, -8], [40, 10], [2, -8]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { clerk, eyes, pen } = k.p, up = max(k.h[0]!, k.h[2]!, now_and_then(t, 4.6, 1.6)), w = 1 - up;
      // He writes it down.
      pen!.add(sin(t * 9) * 2.2 * w * k.idle, sin(t * 13) * 1.1 * w * k.idle, 0.03 * sin(t * 9) * w - 0.16 * k.h[0]!);
      eyes!.add(-4.4 * up + 3 * k.h[1]!, -5.6 * up);
      clerk!.add(0, 0, -0.05 * k.h[2]! + 0.09 * k.h[1]!, 1 - 0.2 * k.h[1]!, 1 + 0.008 * sin(t * 1.7));
    },
    acts: [
      function* (k) {
        const { clerk, form, bell, arm, pen, string } = k.p, gone = (is: boolean): void => { for (const q of [arm!, pen!, string!]) q.on = !is; };
        bell!.o.flash = 0.2;
        k.meanwhile((function* () { yield* k.wait(0.1); gone(true); })());
        yield* pose(k, clerk!, { y: 47, sy: 0.44, sx: 0.92 }, 0.24, ease);
        bell!.o.flash = 0;
        k.sfx('crockery', 0.22, 0.8);
        for (let i = 0; i < 3; i++) { form!.y = i % 2 ? 0 : -2; k.it.squash.kick(0.3); yield* k.wait(0.06); }
        const [x, y] = k.it.at(52, 20), q = k.put('keep/lost/kite', x, y + 60, 0.4), h = k.put('keep/lost/hat', x - 126, y + 40, 1.2);
        q.behind = h.behind = true;
        k.meanwhile(k.tween(0.34, (u) => { q.sx = q.sy = lerp(0.4, 1.45, ease(u)); q.y = lerp(y + 60, y - 62, over(u)); q.rot = 0.2; h.y = lerp(y + 40, y - 13, over(u)); }, (u) => u));
        k.meanwhile((function* () { yield* k.wait(0.12); gone(false); })());
        yield* pose(k, clerk!, { y: 0, sy: 1, sx: 1 }, 0.34);
        k.pay();
        // None of these, you say, when you have finished looking at the hat.
        k.her.look(h.x, h.y);
        yield* shake(k, k.her, 3, 0.9);
      },
      function* (k) {
        const { clerk } = k.p;
        yield* walk(k, -104, 212, 0.2);
        k.pay();
        yield* pose(k, clerk!, { sx: -1, x: 10 }, 0.2, ease);
        yield* k.wait(0.3);
        yield* pose(k, clerk!, { sx: 1, x: 0 }, 0.2, ease);
      },
      function* (k) {
        const { clerk, form } = k.p, her = k.her, [x, y] = k.it.at(-66, 36), s = k.it.s;
        yield* upon(k, her, x - 6, k.it.Y + 6, k.it.Y - y + 4, 46, 0.3);
        her.flip = 1;
        sit(k);
        her.look(...k.it.at(2, -8));
        // He looks you up.
        yield* pose(k, clerk!, { rot: -0.09 }, 0.14);
        k.meanwhile(pose(k, form!, { rot: -0.16, y: -6 }, 0.2));
        k.sfx('ui.page', 0.4, 0.8);
        const l = k.put('keep/lost/label', ...k.it.at(-20, 0), s * 0.86);
        yield* k.fly(l, () => her.at(2, 13), 30, 0.22);
        k.pay();
        her.squash.kick(-1);
        k.meanwhile((function* () { for (;;) { [l.x, l.y] = her.at(2, 13); l.rot = her.rot + 0.05; yield; } })());
        yield* pose(k, clerk!, { rot: 0 }, 0.3);
      },
    ],
  },

  coat: {
    s: 1.72, at: [54, 182], foot: [0, 74], give: [-6, 30], feet: [[-72, 7], [73, 7]],
    parts: ['rail', 'coat', 'b0', 'b1', 'b2', 'gape', 'purse'],
    pivots: { coat: [1, -52], b0: [-5, 1], b1: [-6, 16], b2: [-7, 31], gape: [19, 32], purse: [19, 60] }, rides: { b0: 'coat', b1: 'coat', b2: 'coat', gape: 'coat', purse: 'coat' }, flat: ['b0', 'b1', 'b2', 'gape', 'purse'],
    see: [-4, 10], hers: ['near', 'up', 'point'], look: [[-6, 40], [19, 34], [-6, 16]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { coat, b0, b1, b2, gape, purse } = k.p, home = k.v.home ?? 0, open = max(k.h[1]!, k.v.in ?? 0);
      // There has always been room.
      gape!.add(0, -1.6 * open, 0, 1 + 0.03 * open, 0.4 + 0.9 * open);
      purse!.add(0, 0, 0, 1 + 0.05 * open, 1 - 0.03 * open);
      // as if somebody were walking it home
      coat!.add(0, home * -abs(sin(t * 4.4)) * 3, sin(t * 1.05) * 0.028 + sin(t * 2.3) * 0.01 + home * sin(t * 4.4) * 0.05 + 0.05 * k.h[0]!, 1, 1, sin(t * 0.9) * 0.02);
      for (const [i, b] of [b0!, b1!, b2!].entries()) b.add(0, 0, k.h[2]! * sin(t * 16 + i) * 0.35, 1 + 0.06 * k.h[2]!, 1 + 0.06 * k.h[2]!);
    },
    acts: [
      function* (k) {
        const her = k.her, [x] = k.it.at(-48, 60);
        yield* walk(k, x - 34, 208, 0.28);
        her.flip = 1;
        yield* pose(k, k.p.coat!, { rot: 0.075 }, 0.24);
        her.lift = 0;
        her.look(...k.it.at(-6, 30));
        k.pay(-6, 20);
        // Four of them, in a row again.
        for (const [px, py] of [[-5, 1], [-6, 16], [-7, 31]] as const) { k.meanwhile(glint(k, ...k.it.at(px, py), 1.1)); k.sfx('pin_back', 0.45, 1.05); yield* k.wait(0.11); }
        k.meanwhile(glint(k, ...her.at(6, -19), 1.1));
        k.sfx('bell', 0.12, 2);
        yield* k.wait(0.24);
      },
      function* (k) {
        const her = k.her, size = 0.6, m = k.p.coat!.m, mouth = (): Pt => [m[0]! * 19 + m[2]! * 31 + m[4]!, m[1]! * 19 + m[3]! * 31 + m[5]!], up = (): number => k.it.Y - 26 * her.s - mouth()[1];
        k.meanwhile(k.tween(0.2, (u) => (k.v.in = u)));
        yield* into(k, 'purse', mouth()[0], k.it.Y, k.it.Y - 26 * 2 * size * k.depth(k.it.Y) - mouth()[1], size, 0.36);
        k.sfx('lunge_end', 0.6, 0.8);
        // It still fits.
        her.needle = '';
        her.armL = her.armR = 0.66;
        k.p.purse!.sy = 1.1;
        k.meanwhile(pose(k, k.p.purse!, { sy: 1 }, 0.3));
        k.pay(19, 30);
        k.meanwhile((function* () { for (;;) { her.X = mouth()[0]; her.lift = up(); her.rot = k.p.coat!.rot + k.it.sway.x; yield; } })());
        her.look(-400, k.it.Y - 260);
        yield* k.tween(0.8, (u) => (k.v.home = u));
      },
      function* (k) {
        const { b0, b1, b2, coat } = k.p, off = function* (b: Piece, i: number): Beat {
          k.sfx('cross_burst', 0.4, 1 + i * 0.1);
          k.it.sway.kick(i % 2 ? 0.3 : -0.3);
          yield* k.tween(0.34, (u) => { b.x = -70 * u; b.y = -sin(u * PI) * 34 + 30 * u; b.rot = u * 7; b.o.a = min(1, (1 - u) * 5); }, (u) => u);
          b.on = false;
        };
        k.her.armR = 0.6;
        k.meanwhile(off(b2!, 0));
        yield* k.wait(0.12);
        k.meanwhile(off(b1!, 1));
        // It has some trouble with the last one.
        for (let i = 0; i < 4; i++) { b0!.rot = i % 2 ? 0.5 : -0.4; yield* pose(k, coat!, { rot: i % 2 ? -0.03 : 0.05 }, 0.07, ease); }
        k.meanwhile(off(b0!, 2));
        k.pay(-6, 74);
        k.her.armR = 0;
        yield* pose(k, coat!, { rot: 0 }, 0.3);
      },
    ],
  },

  band: {
    s: 1.72, at: [58, 204], foot: [0, 88], give: [2, 30], her: [-196, 226],
    parts: ['wall', 'cornet', 'drum', 'tuba', 'stand', 'c0', 'c1', 'c2', 'c3'],
    pivots: { cornet: [-37, 20], drum: [37, 20], tuba: [2, 28], c0: [-66, 88], c1: [-20, 88], c2: [22, 87], c3: [67, 88] },
    see: [0, -10], hers: ['clap', 'near', 'needle'], look: [[2, -6], [-22, 60], [37, -4]], tell: ['', '', ''], soles: { wall: 45, stand: 45, cornet: 45, drum: 45, tuba: 45 },
    set: (k) => { const [x, y] = [k.it.X, k.it.Y - 300], c = (k.q.cloud = k.put('keep/band/cloud', x, y, 1.35)); c.behind = c.lit = true; k.v.cx = x; k.v.cy = y; },
    live: (k) => {
      const t = k.t, { cornet, drum, tuba } = k.p, w = k.v.gone ?? 0, sp = 1 + 0.7 * k.h[0]!, b = (o: number): number => abs(sin(t * 3.1 * sp + o)), up = k.v.up ?? 0;
      if (!w) {
        // Oom; and pah.
        tuba!.add(0, 0, 0.03 * sin(t * 1.55), 1 + 0.03 * b(0), 1 + 0.05 * b(0));
        cornet!.add(0, 0, -0.05 * b(1.57) - 0.08 * k.h[2]!, 1, 1 + 0.03 * b(1.57));
        drum!.add(0, -2 * b(1.57) - 5 * up, 0.04 * sin(t * 3.1), 1, 1 + 0.06 * k.h[2]!);
        k.v.blow = (k.v.blow ?? 0) + k.dt;
        if (k.v.blow > 0.9) { k.v.blow = 0; note(k, ...k.it.at(-18, -46), 0.9).vx = 20; }
      }
      // It has been like this since Tuesday.
      k.v.rain = (k.v.rain ?? 0) + k.dt * (k.v.dry ? 0 : 46);
      while (k.v.rain! > 1) {
        k.v.rain! -= 1;
        const d = k.put('keep/drop', k.v.cx! + k.rnd.spread(98), k.v.cy! + 14, k.rnd.range(0.7, 1.05));
        d.behind = true;
        d.vy = k.rnd.range(330, 420);
        d.vx = -34;
        d.rot = 0.08;
        d.o.a = 0.75;
        d.life = k.rnd.range(0.62, 0.92);
      }
    },
    acts: [
      function* (k) {
        const her = k.her, { cornet, drum, tuba } = k.p;
        her.armL = her.armR = 0.45;
        for (let i = 0; i < 2; i++) { yield* k.wait(0.07); her.armL = her.armR = 0.72; her.squash.kick(0.8); k.sfx('button5', 0.7, 1.1 + i * 0.1); k.meanwhile(glint(k, her.X + 6, her.Y - 84, 1.2)); yield* k.wait(0.07); her.armL = her.armR = 0.4; }
        // They stop halfway through a note.
        k.v.gone = 1;
        k.it.squash.kick(0.7);
        // The collection was left where it was, in somebody's cap.
        const [px, py] = k.it.at(2, 40), cap = k.put('keep/band/cap', px, py, 0);
        k.meanwhile((function* () { yield* k.wait(0.3); yield* k.tween(0.24, (u) => (cap.sx = cap.sy = 1.7 * over(u)), (u) => u); })());
        k.pay(2, 40);
        const off = function* (q: Piece, i: number): Beat { yield* k.wait(0.08 + i * 0.07); yield* k.tween(0.5, (u) => { q.x = 150 * u * u; q.y = -abs(sin(u * 13)) * 9 + 10 * u; q.rot = 0.12; q.o.a = min(1, (1 - u) * 4); }, (u) => u); q.on = false; };
        k.meanwhile(off(drum!, 0));
        k.meanwhile(off(tuba!, 1));
        yield* off(cornet!, 2);
        her.armL = her.armR = 0;
        // and so has the weather
        k.v.dry = 1;
        const c = k.q.cloud!;
        c.vx = 90;
        c.life = c.t + 1.6;
        c.fade = true;
      },
      function* (k) {
        const her = k.her, [x, y] = k.it.at(-20, 66);
        yield* upon(k, her, x, k.it.Y + 10, k.it.Y - y + 2, 40, 0.34);
        her.away = true;
        sit(k);
        her.look(...k.it.at(0, -10));
        k.pay(2, 10);
        // You clap all the way through, in your way.
        for (let i = 0; i < 6; i++) { her.armL = her.armR = i % 2 ? 0.2 : 0.5; k.sfx('heal', 0.14, 1.4); if (i % 2) note(k, ...k.it.at(k.rnd.spread(40), -40), 1.1); yield* k.wait(0.13); }
        her.armL = her.armR = 0;
      },
      function* (k) {
        const her = k.her, [x, y] = k.it.at(44, 30);
        yield* upon(k, her, x - 30, k.it.Y + 4, k.it.Y - y, 70, 0.34);
        her.needle = 'hand';
        for (let i = 0; i < 4; i++) { her.armR = i % 2 ? 0.9 : 0.4; her.aim = i % 2 ? -1.2 : -0.1; k.it.squash.kick(0.3); k.v.up = i % 2; k.sfx('drum', 0.12, 1.3); yield* k.wait(0.08); }
        // They have waited years for somebody to point at them.
        k.sfx('crockery', 0.6, 0.6);
        k.shakes(0.4);
        k.pay();
        k.meanwhile(glint(k, x + 26, k.it.Y - her.lift - 60, 3));
        const x0 = her.X, l0 = her.lift;
        yield* k.tween(0.4, (u) => { her.X = lerp(x0, -150, u); her.lift = lerp(l0, 0, u) + sin(u * PI) * 60; her.Y = lerp(k.it.Y + 4, 226, u); her.spin = -u * 6.283; }, (u) => u);
        her.lift = her.spin = her.armR = 0;
        her.needle = 'back';
        k.dust(her.X, her.Y, 5, 50);
        sit(k);
      },
    ],
  },

  sorry: {
    s: 1.62, at: [146, 180], foot: [58, 77], give: [-8, 0],
    parts: ['w0', 'w1', 'w2', 'post', 'horn', 'sign'],
    pivots: { horn: [30, -48], sign: [55, 20], w0: [-20, 20], w1: [-20, 40], w2: [20, 60] }, airy: ['w0', 'w1', 'w2'],
    see: [-14, -2], hers: ['wave', 'point', 'near'], look: [[-14, -4], [55, 32], [-14, -4]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { horn, sign, w0, w1, w2 } = k.p, up = k.v.up ?? 0;
      horn!.add(0, 0, sin(t * 0.8) * 0.03 + 0.18 * k.h[0]! - 0.07 * k.h[2]! + up * 0.6);
      sign!.add(0, 0, sin(t * 1.3) * 0.025 + k.h[1]! * sin(t * 6) * 0.06);
      // It can't seem to stop.
      for (const [i, w] of [w0!, w1!, w2!].entries()) {
        const u = ((t * 0.19 + i * 0.34) % 1), a = sin(min(1, u * 1.5) * PI * (u < 0.66 ? 1 : 0.999)) ** 0.7;
        w.o.a = up ? 0 : u < 0.66 ? a : 0;
        w.on = w.o.a > 0.02;
        w.add(-u * 12, u * 16 - 8, (u - 0.3) * 0.12, 0.7 + 0.36 * min(1, u * 3), 0.7 + 0.36 * min(1, u * 3));
      }
    },
    acts: [
      function* (k) {
        yield* nod(k, k.her, 1);
        // A long crackle. Is it? Is it really?
        for (let i = 0; i < 4; i++) { k.p.horn!.rot = k.rnd.spread(0.06); k.sfx('arc', 0.16, 0.8); yield* k.wait(0.05); }
        k.p.horn!.rot = 0;
        k.pay(-14, 0);
        yield* k.tween(0.55, (u) => (k.v.up = over(u)), (u) => u);
      },
      function* (k) {
        const { sign, horn } = k.p;
        k.pay();
        k.meanwhile(pose(k, horn!, { rot: -0.26 }, 0.3));
        for (let i = 0; i < 3; i++) { yield* pose(k, sign!, { sx: 0.06 }, 0.09, ease); k.sfx('ui.ok', 0.4, 1 + i * 0.08); yield* pose(k, sign!, { sx: 1 }, 0.09, ease); }
        yield* pose(k, horn!, { rot: -0.1 }, 0.3);
      },
      function* (k) {
        const g = k.put('keep/sorry/girl', -80, -27, 0.8), her = k.her;
        g.behind = g.lit = true;
        g.o.a = 0;
        yield* walk(k, -196, 228, 0.12);
        her.flip = 1;
        her.away = true;
        sit(k);
        k.pay(-70, 40);
        // Frost, and a girl with a suitcase and only the one glove.
        k.meanwhile((function* () { for (let i = 0; i < 4; i++) { const l = k.put('keep/smoke', g.x + 18, g.y - 40, 0.3); l.vx = 12; l.vy = -16; l.grow = 0.6; l.life = 0.8; l.fade = true; yield* k.wait(0.3); } })());
        yield* k.tween(1.5, (u) => { g.x = lerp(-78, -146, u); g.y = -27 - abs(sin(u * 9)) * 2; g.o.a = min(1, u * 5, (1 - u) * 5); her.look(g.x, g.y - 40); }, (u) => u);
        g.on = false;
      },
    ],
  },

  jigsaw: {
    s: 2.05, at: [96, 212], foot: [-4, 41], give: [12, -58],
    parts: ['strut', 'tray', 'piece'], pivots: { piece: [57, 90], strut: [96, 41] }, soles: { piece: 88 }, her: [-222, 230],
    see: [12, -58], hers: ['wave', 'near', 'up'], look: [[-91, 58], [-91, 58], [12, -58]], tell: ['', '', ''],
    set: (k) => { k.it.sy = 0.66; k.it.skew = -0.16; k.p.piece!.sy = 1.34; k.p.piece!.sx = 0.92; k.p.piece!.x = -148; k.p.piece!.y = -14; k.p.piece!.rot = -0.34; },
    live: (k) => {
      const t = k.t, { piece } = k.p, q = k.idle;
      // It knows.
      piece!.add(k.h[1]! * sin(t * 40) * 0.8 + 6 * k.h[1]!, 0, sin(t * 1.1) * 0.05 * q, 1, 1 + 0.02 * sin(t * 1.7) * q - 0.06 * k.h[1]! + 0.03 * k.h[0]!);
    },
    acts: [
      function* (k) {
        const { piece, tray } = k.p;
        yield* nod(k, k.her, 1);
        yield* pose(k, piece!, { rot: -0.24, sy: 1.22 }, 0.3);
        k.pay(57, 40);
        // From the tray, a small sigh, in nine hundred and ninety-nine places.
        k.sfx('hush', 0.25, 0.9);
        yield* pose(k, tray!, { sy: 1.035 }, 0.24, ease);
        for (let i = 0; i < 5; i++) k.dust(k.it.X - 120 + i * 62, k.it.Y - 40 - k.rnd.next() * 90, 1, 10);
        yield* pose(k, tray!, { sy: 1 }, 0.4, ease);
        yield* pose(k, piece!, { sy: 1.34 }, 0.2);
      },
      function* (k) {
        const { piece } = k.p, her = k.her, [x] = k.it.at(-100, 70);
        yield* walk(k, x - 22, 226, 0.16);
        her.armR = 0.6;
        // It fights you all the way.
        for (let i = 0; i < 6; i++) { piece!.rot = -0.2 + (i % 2 ? 0.42 : -0.3); her.sway.kick(i % 2 ? 1.6 : -1.6); k.sfx('knot_s', 0.14, 1.4); yield* k.wait(0.055); }
        const a = { x: piece!.x, y: piece!.y }, x0 = her.X;
        yield* k.tween(0.36, (u) => { piece!.x = lerp(a.x, -33.8, u); piece!.y = lerp(a.y, -124.8, u) - sin(u * PI) * 60; piece!.rot = lerp(-0.2, -0.47, u); piece!.sy = lerp(1.34, 1, u); piece!.sx = lerp(0.92, 1, u); her.X = x0 + sin(u * PI) * 60; her.lift = sin(u * PI) * 40; }, (u) => u);
        her.armR = her.lift = 0;
        k.sfx('knot_m', 0.4, 1.2);
        k.shakes(0.2);
        k.it.squash.kick(-1.6);
        k.pay();
      },
      function* (k) {
        const her = k.her, [x, y] = k.it.at(30, -44);
        yield* upon(k, her, x + 34, y + 12, 0, 80, 0.34);
        // You're not a natural. You look like weather.
        her.flip = 1;
        her.look(x, -400);
        yield* flat(k, 1, 0.24);
        k.pay();
        for (let i = 0; i < 4; i++) { her.armL = i % 2 ? 0.9 : 0.6; her.armR = i % 2 ? 0.6 : 0.9; yield* k.wait(0.12); }
        her.armL = her.armR = 0.75;
      },
    ],
  },

  // ================================================================== the theatre
  'calico.1': {
    s: 1.7, at: [70, 188], foot: [24, 80], give: [30, -30],
    parts: ['hand', 'tab', 'hem', 'dress', 'sleeve', ...Array.from({ length: 9 }, (_, i) => `n${i}`)],
    pivots: { hand: [8, -46], tab: [-60, 74], hem: [-60, 74], sleeve: [39, -52], dress: [24, 80] }, rides: { sleeve: 'dress', ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`n${i}`, 'dress'])) },
    see: [22, -56], hers: ['up', 'near', 'point'], look: [[22, -56], [22, -56], [30, 0]], tell: ['', '', ''],
    // The curtain goes on up.
    set: (k) => { k.p.tab!.sy = 2.7; },
    live: (k) => {
      const t = k.t, { dress, sleeve, hand, tab, hem } = k.p, w = sin(t * 1.1) * 0.014;
      // Word perfect. She wonders if the green one looks at all tired to you.
      dress!.add(-3 * k.h[1]!, 0, w - 0.05 * k.h[1]! + 0.02 * k.h[0]!, 1, 1 + 0.008 * sin(t * 1.7) + 0.02 * k.h[0]!, sin(t * 0.7) * 0.02);
      sleeve!.add(0, 0, sin(t * 1.3) * 0.04);
      hand!.add(0, 0, sin(t * 1.1 + 1) * 0.03);
      for (const q of [tab!, hem!]) q.add(0, 0, 0, 1 + 0.012 * sin(t * 0.8));
      for (let i = 0; i < 9; i++) k.p[`n${i}`]!.add(k.h[2]! * sin(t * 30 + i) * 0.5, 0);
    },
    acts: [
      function* (k) {
        const { dress, n1 } = k.p;
        k.it.squash.kick(1.2);
        yield* pose(k, dress!, { rot: 0.03, sy: 1.02 }, 0.2);
        // "Oh, good," after a moment.
        yield* k.wait(0.14);
        yield* pose(k, dress!, { rot: -0.04, sy: 0.97 }, 0.26, ease);
        // You may as well have one of her pins, then.
        k.meanwhile(pose(k, n1!, { x: -52, y: -22, rot: -2.4 }, 0.3));
        k.meanwhile(fade(k, n1!.o, 0, 0.34));
        k.sfx('pin_back', 0.6);
        k.pay(40, -56);
        yield* pose(k, dress!, { rot: 0, sy: 1 }, 0.4);
      },
      function* (k) {
        const { dress } = k.p;
        yield* walk(k, -128, 212, 0.14);
        k.her.armR = 0.7;
        k.meanwhile(pose(k, dress!, { rot: -0.09, x: -5 }, 0.2));
        k.sfx('mutter', 0.3, 1.7);
        yield* k.wait(0.12);
        // It's all round the company in four minutes.
        for (let i = 0; i < 4; i++) { k.sfx('mutter', 0.2, 1.9 + i * 0.12, i * 0.05); dress!.rot = i % 2 ? -0.05 : 0.05; k.it.sway.kick(i % 2 ? 0.9 : -0.9); yield* k.wait(0.07); }
        k.her.armR = 0;
        k.pay(86, -70);
        yield* pose(k, dress!, { rot: 0.02, x: 0 }, 0.3);
      },
      function* (k) {
        const { dress, sleeve, hand } = k.p;
        k.her.armR = 0.8;
        k.pay(20, 20);
        for (let i = 0; i < 9; i++) {
          const q = k.p[`n${i}`]!, a = k.rnd.angle();
          k.meanwhile(pose(k, q, { x: cos(a) * 60, y: sin(a) * 34 + 70, rot: k.rnd.spread(5) }, 0.5, (u) => u * u));
          k.meanwhile(fade(k, q.o, 0, 0.5));
          k.sfx('pin_back', 0.4, 0.9 + i * 0.05);
          yield* k.wait(0.05);
        }
        k.her.armR = 0;
        // Oh, she says. She moves her arms about.
        k.meanwhile(pose(k, hand!, { rot: 0.3, x: 4 }, 0.3));
        yield* pose(k, sleeve!, { rot: -1.1 }, 0.26);
        yield* pose(k, sleeve!, { rot: -0.4 }, 0.2);
        k.meanwhile(pose(k, dress!, { sy: 1.03, rot: 0.05 }, 0.24));
        yield* pose(k, sleeve!, { rot: -0.8 }, 0.24);
        yield* pose(k, dress!, { sy: 1, rot: 0 }, 0.24);
      },
    ],
  },

  'calico.2': {
    s: 1.76, at: [62, 194], foot: [-6, 72], give: [0, 0],
    parts: ['ring', 'armL', 'armR', 'dress', 'glints'],
    pivots: { armL: [-16, -46], armR: [18, -45], ring: [0, 0], glints: [-6, 72] }, rides: { armL: 'dress', armR: 'dress', glints: 'dress' }, flat: ['glints'], hidden: ['ring'], airy: ['glints'],
    see: [0, -52], hers: ['point', 'shrug', 'pay'], look: [[0, -52], [0, -52], [0, -10]], tell: ['', '', 'perk'],
    live: (k) => {
      const t = k.t, { armL, armR, dress, glints } = k.p, n = 1 - (k.v.calm ?? 0);
      // It is a good line. It is from a different play
      dress!.add(sin(t * 31) * 0.35 * n, 0, sin(t * 1.4) * 0.02 * n, 1, 1 + 0.01 * sin(t * 2.6));
      armL!.add(0, 0, -0.62 + sin(t * 1.9) * 0.08 + 0.4 * k.h[1]!);
      armR!.add(0, 0, 0.62 - sin(t * 1.9 + 1) * 0.08 - 0.4 * k.h[1]!);
      glints!.o.a = 0.4 + 0.5 * abs(sin(t * 2.1));
      // The edge of it, which is never quite where you are standing.
      k.v.rx = 16 * sin(t * 0.7) * n;
      k.v.ry = 9 * sin(t * 1.1) * n;
    },
    // One big circle of light.
    behind: (k, b) => {
      const [x, y] = k.it.at(k.v.rx ?? 0, (k.v.ry ?? 0) + 6), s = 1.72 * (1 + 0.6 * (k.v.off ?? 0));
      LIMELIGHT.a = 0.3 * (1 - (k.v.off ?? 0));
      for (const g of [1, 1.03, 1.06]) b.put(b.atlas.get('keep/round'), x, y, s * g, 0, 0, s * g, LIMELIGHT, 1, 0);
    },
    lamps: (k, r) => {
      const [x, y] = k.it.at((k.v.rx ?? 0), (k.v.ry ?? 0) + 6), a = 1 - (k.v.off ?? 0);
      r.light(x - 30, y - 70, 170, 250, 0xffe2b0, 0.62 * a);
    },
    acts: [
      function* (k) {
        const { armL, armR, dress } = k.p, it = k.it;
        k.her.armR = 0.6;
        yield* k.wait(0.12);
        k.her.armR = 0;
        // "Oh, that one."
        k.meanwhile(k.tween(0.2, (u) => (k.v.calm = u)));
        k.meanwhile(pose(k, armL!, { rot: -0.5 }, 0.24));
        yield* pose(k, armR!, { rot: 0.5 }, 0.24);
        k.pay();
        yield* nod(k, it, 1);
        // And goes on, like somebody going out for the milk.
        const x0 = it.X, y0 = it.Y, s0 = it.s;
        yield* k.tween(0.95, (u) => { it.X = lerp(x0, -204, u); it.Y = lerp(y0, 56, ease(u)); it.s = lerp(s0, 0.5, ease(u)); dress!.rot = sin(u * 26) * 0.05; it.lift = abs(sin(u * 13)) * 4; it.a = min(1, (1 - u) * 5); k.v.off = u; k.her.look(it.X, it.Y - 60 * it.s); }, (u) => u);
        it.on = false;
        k.sfx('applause', 0.18, 1.1);
      },
      function* (k) {
        const { armL, armR, dress, glints } = k.p;
        k.meanwhile(k.tween(0.3, (u) => (k.v.calm = u)));
        k.meanwhile(pose(k, armL!, { rot: 0.9 }, 0.3));
        yield* pose(k, armR!, { rot: -0.9 }, 0.3);
        k.pay();
        k.sfx('swell', 0.25, 1.2);
        glints!.o.flash = 0.4;
        // They have all come over to hers.
        yield* pose(k, dress!, { rot: 0.16, sy: 0.93 }, 0.24, ease);
        k.sfx('applause', 0.3);
        k.meanwhile(pose(k, armL!, { rot: -0.2 }, 0.3));
        k.meanwhile(pose(k, armR!, { rot: 0.2 }, 0.3));
        yield* pose(k, dress!, { rot: 0, sy: 1 }, 0.3);
        k.meanwhile(pose(k, armL!, { rot: 0.7 }, 0.3));
        yield* pose(k, armR!, { rot: -0.7 }, 0.3);
      },
      function* (k) {
        const { armL, armR } = k.p;
        // Down the front, and no two the same
        const on = function* (i: number): Beat {
          const [hx, hy] = k.her.at(10, 2), l = k.put(`keep/button${(i * 3) % 8}`, hx, hy, 0.9), y = -34 + i * 9.6, px = -1 + i * -0.35;
          yield* k.fly(l, () => k.it.at(px, y), 70, 0.3, 0.86, 10);
          k.sfx('button', 0.45, 0.8 + i * 0.06);
          k.it.squash.kick(0.3);
          for (;;) { [l.x, l.y] = k.it.at(px, y); yield; }
        };
        k.her.armR = 0.8;
        for (let i = 0; i < 10; i++) { k.meanwhile(on(i)); yield* k.wait(0.045); }
        k.her.armR = 0;
        yield* k.wait(0.2);
        k.meanwhile(k.tween(0.2, (u) => (k.v.calm = u)));
        k.meanwhile(pose(k, armL!, { rot: 0.85 }, 0.3));
        k.meanwhile(pose(k, armR!, { rot: -0.85 }, 0.3));
        k.pay();
        yield* shake(k, k.it, 2, 0.7);
      },
    ],
  },

  change: {
    s: 1.6, at: [66, 196], foot: [0, 86], give: [-10, -50],
    // (Each half has another half, for when it is the whole of what she is wearing.)
    parts: ['armL', 'armR', 'fish2', 'fish', 'duchess2', 'duchess', 'seam', 'handL', 'handR'], again: { armL: 'sleeve', armR: 'sleeve', fish2: 'fish', duchess2: 'duchess' },
    pivots: { armL: [0, 0], armR: [0, 0], fish: [30, -40], duchess: [-20, -50], fish2: [0.4, 0], duchess2: [0.4, 0], handL: [-38, -58], handR: [48, -54], seam: [0, 0] }, flat: ['armL', 'armR', 'handL', 'handR'], hidden: ['fish2', 'duchess2'], rides: { fish2: 'fish', duchess2: 'duchess' },
    see: [0, -50], hers: ['up', 'up', 'away'], look: [[-30, -20], [20, -36], [48, -54]], tell: ['', '', ''],
    set: (k) => { const { armL, armR, fish2, duchess2 } = k.p; fish2!.sx = duchess2!.sx = -1; armL!.x = -37; armL!.y = -78; armR!.x = 57; armR!.y = -76; armR!.rot = 0.1; armL!.rot = -0.05; armL!.sy = armR!.sy = 1.45; armL!.o.r = armL!.o.g = armR!.o.r = armR!.o.g = 0.7; },
    live: (k) => {
      const t = k.t, { armL, armR, fish, duchess, handL, handR } = k.p, i = k.idle, a = k.h[0]! - k.h[1]!, l = sin(t * 2.3) * 3 * i, r = sin(t * 2.3 + 1.2) * 3 * i;
      // Nine seconds. Arms.
      for (const q of [armL!, handL!]) q.add(-2 * a, l + 3 * a);
      for (const q of [armR!, handR!]) q.add(-2 * a, r - 3 * a);
      duchess!.add(-2 * a, l + 3 * a, 0.02 * sin(t * 1.7) * i, 1 + 0.06 * max(0, a), 1 + 0.05 * max(0, a), 0.03 * sin(t * 2.1) * i);
      fish!.add(-2 * a, r - 3 * a, -0.02 * sin(t * 1.7) * i, 1 - 0.07 * a, 1 - 0.05 * a, 0.03 * sin(t * 2.1) * i);
    },
    acts: [0, 1].map((w): Act => function* (k) {
      const { armL, armR, fish, fish2, duchess, duchess2, seam, handL, handR } = k.p, her = k.her, it = k.it, [on, half, off, hOn, hOff, aOn, aOff] = w ? [fish!, fish2!, duchess!, handR!, handL!, armR!, armL!] : [duchess!, duchess2!, fish!, handL!, handR!, armL!, armR!];
      her.armL = her.armR = 0.9;
      her.needle = '';
      seam!.on = false;
      k.sfx('slip', 0.5, 1.4);
      // The half that is not wanted goes back up into the dark
      for (const q of [off, hOff, aOff]) { k.meanwhile(pose(k, q, { y: q.y - 370 }, 0.42, (u) => u * u)); q.casts = false; }
      k.sfx('flutter', 0.6, 0.7);
      // and the other goes over your head. There is another half to it, round the back.
      half.on = true;
      half.sx = -0.1;
      k.meanwhile(k.tween(0.3, (u) => (half.sx = -0.1 - 0.9 * u)));
      const f = w ? 0.8 : 0.66, neck = w ? -57 : -45, up = f * it.s * (88 - neck) - 32 * her.s, p0 = { x: on.x, y: on.y }, hx = hOn.x, hy = hOn.y, ax = aOn.x, ay = aOn.y;
      const worn = { u: 0, a: 0 };
      her.behind = w ? 'fish2' : 'duchess2';
      k.meanwhile((function* () {
        for (;;) {
          // (Its neck is wherever hers is.)
          const u = ease(worn.u), nx = (her.X - it.X) / it.s + it.px, ny = (her.Y - her.lift - 32 * her.s * her.sy - it.Y) / it.s + it.py, g = lerp(1, f, u);
          on.sx = on.sy = g;
          on.x = lerp(p0.x, nx - on.px - g * (0.4 - on.px), u);
          on.y = lerp(p0.y, ny - on.py - g * (neck - on.py), u);
          if (worn.a < 1) { const dx = on.x - p0.x, dy = on.y - p0.y; hOn.x = hx + dx; hOn.y = hy + dy; aOn.x = ax + dx; aOn.y = ay + dy; }
          yield;
        }
      })());
      yield* k.tween(0.3, (u) => { worn.u = u; her.lift = up * ease(u); aOn.sy = 1.45 + 0.4 * u; }, (u) => u);
      her.armL = her.armR = 0;
      her.squash.kick(-1.4);
      k.sfx('stitch', 0.6, 1.2);
      worn.a = 1;
      // (And stands where she stands.)
      on.sole = half.sole = 88;
      for (const q of [hOn, aOn]) k.meanwhile(pose(k, q, { y: q.y - 420 }, 0.4, (u) => u * u));
      // Pushed out into the light.
      const x0 = her.X;
      her.look(-60, -300);
      yield* k.tween(0.32, (u) => { her.X = x0 + 176 * u; on.rot = sin(u * 9) * 0.05; }, easeOut);
      k.v.lit = 1;
      const [px, py] = her.at(0, w ? 14 : 4);
      k.pay((px - it.X) / it.s + it.px, (py - it.Y) / it.s + it.py);
      her.armL = her.armR = 1;
      // The fish has a solo; and the duchess says, "My jewels!"
      if (w) for (let i = 0; i < 4; i++) { on.rot = i % 2 ? -0.13 : 0.13; k.sfx('heal', 0.2, 1.7); her.squash.kick(0.8); yield* k.wait(0.12); }
      else { on.rot = -0.05; k.sfx('tenor', 0.16, 1.9); her.squash.kick(1.4); yield* k.wait(0.34); }
      on.rot = her.armL = her.armR = 0;
    }).concat([function* (k) {
      const { armL, handL, duchess, fish, seam, armR, handR } = k.p, her = k.her;
      yield* shake(k, her, 2, 0.9);
      // There generally is.
      for (const q of [duchess!, fish!, seam!, armR!, handR!]) { k.meanwhile(pose(k, q, { y: q.y - 370 }, 0.5, (u) => u * u)); q.casts = false; }
      const [x, y] = her.at(12, -6), s = k.it.s, tx = (x - k.it.X) / s + 40 + 22, ty = (y - k.it.Y) / s + 86 + 58 - 8, ax = armL!.x, ay = armL!.y;
      yield* k.tween(0.3, (u) => { handL!.x = tx * u; handL!.y = ty * u; armL!.x = ax + tx * u; armL!.y = ay + ty * u; armL!.sy = 1.45 + 0.65 * u; });
      // They do a bit of your shoulder, while they're there.
      for (let i = 0; i < 3; i++) { handL!.y += 5; armL!.y += 5; her.squash.kick(-0.7); k.sfx('stitch', 0.45, 1 + i * 0.1); if (!i) k.pay(-10, -160); yield* k.wait(0.08); handL!.y -= 5; armL!.y -= 5; yield* k.wait(0.06); }
      yield* k.tween(0.4, (u) => { handL!.y = ty - 420 * u; armL!.y = ay + ty - 420 * u; }, (u) => u * u);
    }]) as unknown as readonly [Act, Act, Act],
    lamps: (k, r) => { if (k.v.lit) r.light(k.her.X + 10, 60, 130, 260, 0xffe6b8, 0.5); },
  },

  horse: {
    s: 1.64, at: [72, 190], foot: [14, 85], give: [-54, 10],
    parts: ['tail', 'legB', 'legA', 'rump', 'tapes', 'mouth', 'l0', 'l1', 'girth'],
    pivots: { tail: [50, -46], legB: [33, 6], legA: [-3, 6], rump: [14, 10], tapes: [-60, -40], mouth: [-55, -20], l0: [-9, 4], l1: [6, 6] }, rides: { tail: 'rump', tapes: 'rump', mouth: 'rump', l0: 'rump', l1: 'rump', girth: 'rump' },
    see: [-10, -30], hers: ['near', 'up', 'point'], look: [[4, -26], [-55, -20], [30, 10]], tell: ['', 'lean', ''],
    live: (k) => {
      const t = k.t, { tail, legA, legB, rump, tapes, l0, l1 } = k.p, w = sin(t * 0.9), i = k.idle, sw = now_and_then(t, 3.3, 0.9);
      // He shifts his weight. He has been standing here since the end of the season
      rump!.add(w * 2.4 * i, abs(w) * -1.4 * i + 6 * k.h[2]!, w * 0.018 * i, 1, 1 + 0.007 * sin(t * 1.8));
      legA!.add(w * 1.2 * i, 0, w * -0.03 * i, 1, 1 - 0.04 * k.h[2]!);
      legB!.add(w * 1.2 * i, max(0, w) * -3 * i, w * -0.05 * i, 1, 1 - 0.04 * k.h[2]!);
      tail!.add(0, 0, sin(t * 1.2) * 0.05 + sw * sin(t * 9) * 0.2, 1, 1, sin(t * 1.4) * 0.05);
      tapes!.add(0, 0, sin(t * 1.5) * 0.04);
      l0!.add(0, -5 * k.h[0]!, -0.04 * k.h[0]!);
      l1!.add(0, -9 * k.h[0]!, 0.05 * k.h[0]!);
    },
    acts: [
      function* (k) {
        const { l0, l1, tail } = k.p;
        yield* walk(k, -116, 212, 0.2);
        k.her.armR = 0.7;
        // The first one says he's got as far as Goole. The second one says he's left Goole.
        yield* pose(k, l0!, { x: -44, y: -26, rot: -0.24 }, 0.24);
        k.sfx('ui.page', 0.5, 1);
        yield* k.wait(0.12);
        k.meanwhile(pose(k, l0!, { x: 0, y: 0, rot: 0 }, 0.2));
        yield* pose(k, l1!, { x: -58, y: -30, rot: 0.1 }, 0.24);
        k.sfx('ui.page', 0.5, 0.86);
        k.pay();
        yield* k.wait(0.2);
        k.her.armR = 0;
        k.meanwhile(pose(k, tail!, { rot: 0.16, sy: 0.93 }, 0.4, ease));
        yield* pose(k, l1!, { x: 0, y: 0, rot: 0 }, 0.24);
      },
      function* (k) {
        const it = k.it, her = k.her, { legA, legB } = k.p, [x] = it.at(-58, 0);
        yield* upon(k, her, x - 16, it.Y + 8, 0, 60, 0.28);
        her.flip = -1;
        her.armL = her.armR = 0.3;
        k.pay();
        // He always went left, apparently.
        const x0 = it.X, h0 = her.X;
        yield* k.tween(1.05, (u) => {
          const d = u < 0.36 ? -54 * sin((u / 0.36) * PI * 0.5) : lerp(-54, 38, ease((u - 0.36) / 0.64)), q = u * 30;
          it.X = x0 + d;
          her.X = h0 + d;
          her.run = 0.8;
          her.walked += k.dt * 260;
          her.flip = u < 0.36 ? -1 : 1;
          it.lift = abs(sin(q)) * 7;
          legA!.rot = sin(q) * 0.3;
          legB!.rot = -sin(q) * 0.3;
          if (sin(q) > 0.9) k.sfx('hoof', 0.3, 1.1);
        }, (u) => u);
        // You go right. There's a gasp from the little window.
        it.lift = her.run = legA!.rot = legB!.rot = her.armL = her.armR = 0;
        k.sfx('neigh', 0.2, 1.3);
        it.squash.kick(1.6);
      },
      function* (k) {
        const { rump, legA, legB, tail } = k.p;
        k.sfx('tear_hit', 0.4, 0.6);
        // (Legs out in front, and the front of him in the air.)
        k.meanwhile(pose(k, legB!, { rot: 1.16, x: 4, y: 44 }, 0.5, (u) => u * u));
        k.meanwhile(pose(k, legA!, { rot: 1.34, x: 6, y: 50 }, 0.5, (u) => u * u));
        k.meanwhile(pose(k, tail!, { rot: -0.95 }, 0.5, ease));
        yield* pose(k, rump!, { rot: 0.34, y: 49, x: 4 }, 0.5, (u) => u * u);
        k.it.squash.kick(-1.8);
        k.sfx('land', 0.4, 0.7);
        k.dust(k.it.X + 50, k.it.Y, 6, 90);
        k.pay(-52, 10);
        // Nobody ever said.
        yield* pose(k, rump!, { rot: 0.29, y: 47 }, 0.4);
      },
    ],
  },

  curtain: {
    s: 1.76, at: [62, 198], foot: [0, 82], give: [0, 40],
    parts: ['dark', 'cloth', 'rail', 'frame', 'shoes', 'tail', 'lip', 'floats'],
    pivots: { cloth: [0, -57], shoes: [-20, 64], tail: [27, 62], lip: [0, -57], dark: [0, 0] }, rides: { lip: 'cloth' }, flat: ['dark', 'cloth', 'rail', 'lip', 'shoes', 'tail'],
    see: [0, 0], hers: ['near', 'wave', 'pay'], look: [[4, 54], [0, 0], [40, 34]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { cloth, shoes, tail } = k.p, i = k.idle, tap = max(0, sin(t * 5)) * i;
      // Holding very still. It tells people it was moths.
      cloth!.add(0, 0, 0, 1 + 0.004 * sin(t * 3), 1 + 0.004 * sin(t * 2.1) + 0.035 * k.h[0]! - 0.03 * k.h[2]!, sin(t * 27) * 0.0024 * (1 + 3 * k.h[1]!) * i + sin(t * 0.7) * 0.006);
      shoes!.add(0, 0, sin(t * 2.5) * 0.03 * i, 1, 1 + 0.05 * tap);
      tail!.add(0, 0, sin(t * 3.1) * 0.12 * i);
    },
    acts: [
      function* (k) {
        const { shoes, tail, cloth } = k.p, her = k.her, [x, y] = k.it.at(26, 64);
        for (const q of [shoes!, tail!]) { k.meanwhile(pose(k, q, { y: -16 }, 0.2, ease)); k.meanwhile(fade(k, q.o, 0, 0.2)); }
        yield* walk(k, -60, 220, 0.24);
        yield* k.tween(0.3, (u) => { her.X = lerp(-60, x + 34, u); her.Y = lerp(220, k.it.Y + 2, u); her.lift = (k.it.Y - y) * u + sin(u * PI) * 22; her.flat = u; her.size = lerp(1, 0.86, u); if (u > 0.5) her.behind = 'lip'; }, (u) => u);
        her.squash.kick(-1.4);
        k.sfx('lunge_end', 0.6, 0.9);
        k.pay();
        // "There you are," says the curtain.
        k.meanwhile(pose(k, cloth!, { sy: 1.02 }, 0.4));
        yield* k.wait(0.5);
        k.sfx('hush', 0.16, 1.1);
        yield* k.wait(0.3);
      },
      function* (k) {
        const { cloth, shoes } = k.p;
        yield* walk(k, -124, 212, 0.18);
        k.her.armR = 0.9;
        // It has told everybody about you.
        k.meanwhile(pose(k, cloth!, { skew: -0.06, sy: 1.025 }, 0.24));
        k.sfx('flutter', 0.6, 0.6);
        k.pay();
        for (let i = 0; i < 4; i++) { k.her.armR = i % 2 ? 0.9 : 0.6; shoes!.y = i % 2 ? 0 : -3; if (i === 1) k.sfx('applause', 0.16, 1.2); yield* k.wait(0.12); }
        k.her.armR = shoes!.y = 0;
        yield* pose(k, cloth!, { skew: 0, sy: 1 }, 0.4);
      },
      function* (k) {
        const { cloth, lip, shoes, tail } = k.p;
        yield* k.spend(8, ...k.it.at(0, 74));
        k.sfx('tear_hit', 0.35, 1.2);
        // In for a penny.
        yield* pose(k, lip!, { x: -3, rot: -0.03, y: 3 }, 0.14, ease);
        k.sfx('slip', 0.6, 1);
        k.meanwhile(pose(k, cloth!, { sy: 0.84 }, 0.4));
        k.pay(-20, 36);
        k.meanwhile(pose(k, lip!, { x: -90, y: 44, rot: -0.6 }, 0.4, (u) => u * u));
        yield* fade(k, lip!.o, 0, 0.4);
        // and everybody's knees
        for (let i = 0; i < 4; i++) { shoes!.rot = i % 2 ? 0.08 : -0.08; tail!.rot = i % 2 ? -0.2 : 0.1; yield* k.wait(0.09); }
        shoes!.rot = tail!.rot = 0;
      },
    ],
  },

  bingo: {
    s: 1.6, at: [64, 200], foot: [0, 94], give: [30, 10], feet: [[-74, 6], [72, 6]],
    parts: ['easel', 'card', 'lot', 'dab'], pivots: { easel: [0, 94], card: [0, 74], lot: [0, 74], dab: [74, 74] }, rides: { lot: 'card' },
    see: [28, 10], hers: ['pay', 'pay', 'near'], look: [[28, 10], [0, 20], [30, 96]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { card, lot, dab } = k.p, i = k.idle, j = abs(sin(t * (3 + 4 * k.h[0]!)));
      // Ready.
      if (!k.v.down) dab!.add(-18 * k.h[0]! * j, -j * (5 + 16 * k.h[0]!) * i, sin(t * 3) * 0.12 * i, 1 + 0.05 * (1 - j) * i, 1 - 0.07 * (1 - j) * i);
      card!.add(0, 0, sin(t * 0.8) * 0.006);
      lot!.add(0, k.h[1]! * sin(t * 24) * 0.8, 0);
    },
    acts: [
      function* (k) {
        const { dab, lot, card } = k.p;
        k.meanwhile(k.spend(8, ...k.it.at(-20, 78)));
        yield* k.wait(0.18);
        // One and nine.
        k.v.down = 1;
        yield* pose(k, dab!, { y: 6, sy: 0.8, sx: 1.15 }, 0.09, ease);
        yield* k.tween(0.32, (u) => { dab!.x = -45 * u; dab!.y = -63 * u - sin(u * PI) * 46; dab!.rot = u * 6.283; dab!.sx = dab!.sy = 1 + sin(u * PI) * 0.5; }, (u) => u);
        dab!.rot = 0;
        k.sfx('button5', 0.8, 1);
        k.it.squash.kick(-1.4);
        // Goodbye, teens. It is a moment before you remember to shout.
        yield* k.wait(0.12);
        k.her.armL = k.her.armR = 1;
        k.her.squash.kick(2.4);
        k.sfx('bell', 0.3, 1.4);
        for (let j = 0; j < 5; j++) k.meanwhile(glint(k, ...k.it.at(-60 + j * 30, 12), 1.2));
        lot!.o.flash = card!.o.flash = 0.18;
        k.pay();
        yield* k.wait(0.2);
        lot!.o.flash = card!.o.flash = 0;
        yield* k.wait(0.3);
        k.her.armL = k.her.armR = 0;
      },
      function* (k) {
        const [x, y] = k.it.at(0, 0);
        k.meanwhile(k.spend(15, x, y + 40));
        yield* k.wait(0.2);
        // Six of them. The sixth turns out to be a menu.
        const all: Loose[] = [];
        for (let i = 0; i < 5; i++) {
          const l = k.put('keep/bingo/card', x, y, 0.5), a = -2.62 + i * 0.52;
          l.behind = true;
          all.push(l);
          k.sfx('ui.page', 0.4, 0.9 + i * 0.08);
          k.meanwhile(k.tween(0.3, (u) => { l.x = x + cos(a) * 208 * over(u); l.y = y - 18 + sin(a) * 168 * over(u); l.rot = (a + PI / 2) * 0.55 * u; }, (u) => u));
          yield* k.wait(0.045);
        }
        yield* k.wait(0.16);
        for (const i of [1, 3]) { all[i]!.o.flash = 0.3; k.meanwhile(glint(k, all[i]!.x, all[i]!.y, 2)); k.sfx('bell', 0.25, 1.2 + i * 0.12); }
        k.pay(-60, -40);
        yield* k.wait(0.14);
        for (const [i, l] of all.entries()) { l.o.flash = 0; if (i % 2 === 0) { l.g = 900; l.vy = -80; l.vr = i ? 2 : -2; l.life = l.t + 0.8; l.fade = true; } }
        yield* k.wait(0.3);
      },
      function* (k) {
        const her = k.her;
        yield* walk(k, -108, 226, 0.2);
        yield* k.tween(0.24, (u) => { her.X = -108 + 74 * u; her.flat = 1 * u; her.flip = -1; }, (u) => u);
        k.sfx('slip', 0.4, 0.8);
        k.pay(-20, 90);
        // Fourteen buttons, and somebody's teeth.
        const d = k.drop('keep/bingo/teeth', her.X + 60, 214, -120, -300, 250, 1.1);
        d.vr = -4;
        for (let i = 0; i < 6; i++) { her.sway.kick(i % 2 ? 0.8 : -0.8); if (i > 2) k.sfx('bone', 0.3, 1.3 + (i % 2) * 0.2); yield* k.wait(0.12); }
        d.rot = 0.1;
        yield* flat(k, 0, 0.2);
        her.flip = 1;
        her.look(d.x, d.y);
      },
    ],
  },

  hook: {
    s: 1.62, at: [66, 192], foot: [0, 83], give: [6, -50],
    parts: ['skirt', 'left', 'right'], pivots: { left: [-40, -30], right: [44, -20], skirt: [0, 83] },
    see: [0, -60], hers: ['point', 'shrug', 'near'], look: [[4, -50], [47, -46], [4, -46]], tell: ['', '', 'shy'],
    live: (k) => {
      const t = k.t, { left, right, skirt } = k.p, i = k.idle, huff = now_and_then(t, 3.9, 0.7), huff2 = now_and_then(t, 3.9, 0.7, 1.9);
      // They are perfectly all right as they are.
      left!.add(-2.6 * huff * i, -1.4 * huff * i, (-0.012 + sin(t * 0.8) * 0.008 - 0.035 * huff) * i, 1, 1 + 0.02 * huff);
      right!.add(2.6 * huff2 * i - 4 * k.h[1]!, -1.4 * huff2 * i, (0.012 - sin(t * 0.8) * 0.008 + 0.035 * huff2) * i - 0.03 * k.h[1]!, 1, 1 + 0.02 * huff2);
      skirt!.add(0, 0, 0, 1 + 0.004 * sin(t * 1.3), 1 - 0.01 * (0.5 + 0.5 * sin(t * 0.8)) * i, sin(t * 0.9) * 0.006);
    },
    acts: [
      function* (k) {
        const { left, right } = k.p;
        k.pay();
        // To and fro. It is the same message every time
        for (let i = 0; i < 4; i++) {
          yield* walk(k, i % 2 ? -104 : 196, 226, 0.26);
          k.sfx(i % 2 ? 'talk.agnes' : 'talk.inch', 0.5, i % 2 ? 0.8 : 1.3);
          k.meanwhile(pose(k, i % 2 ? left! : right!, { rot: i % 2 ? -0.06 : 0.06 }, 0.1, ease));
          k.meanwhile(pose(k, i % 2 ? right! : left!, { rot: 0 }, 0.14));
        }
        k.her.flip = 1;
        yield* pose(k, left!, { rot: 0 }, 0.2);
      },
      function* (k) {
        const { left, right, skirt } = k.p;
        k.her.armR = 0.6;
        yield* pose(k, right!, { x: -5, rot: -0.05 }, 0.24);
        k.sfx('talk.inch', 0.4, 1.3);
        yield* pose(k, left!, { x: -4, rot: -0.07 }, 0.14);
        // I thought it was a bit well put.
        yield* k.wait(0.12);
        k.her.armR = 0;
        k.pay();
        k.meanwhile(pose(k, left!, { x: 7, y: -4, rot: 0.03 }, 0.4));
        k.meanwhile(pose(k, right!, { x: -9, y: -8, rot: -0.09 }, 0.4));
        // The skirt goes up all the same.
        yield* pose(k, skirt!, { sy: 1.045 }, 0.4);
      },
      function* (k) {
        const { left, right, skirt } = k.p, her = k.her, [x] = k.it.at(-82, 0);
        yield* upon(k, her, x - 14, 216, k.it.Y - k.it.at(0, -36)[1] - 26, 30, 0.26);
        her.armR = 0.7;
        // There's some language.
        for (let i = 0; i < 4; i++) { left!.rot = i % 2 ? 0.05 : -0.05; right!.rot = i % 2 ? -0.06 : 0.06; k.sfx('mutter', 0.22, 1.5 + i * 0.2); yield* k.wait(0.055); }
        k.meanwhile(pose(k, left!, { x: 15, y: -5, rot: 0.04 }, 0.14, ease));
        k.meanwhile(pose(k, right!, { x: -15, y: -11, rot: -0.1 }, 0.14, ease));
        yield* k.wait(0.14);
        // Then there's a click.
        k.sfx('ui.ok', 0.9, 0.7);
        k.meanwhile(glint(k, ...k.it.at(4, -58), 2));
        k.it.squash.kick(1.2);
        k.meanwhile(pose(k, skirt!, { sy: 1.045 }, 0.3));
        k.pay();
        const l0 = her.lift, x0 = her.X;
        yield* k.tween(0.3, (u) => { her.X = x0 - 34 * u; her.lift = l0 * (1 - u) + sin(u * PI) * 30; }, (u) => u);
        her.lift = her.armR = 0;
        her.squash.kick(-2);
      },
    ],
  },

  // ================================================================== the kitchen
  'supper.1': {
    s: 1.6, at: [58, 206], foot: [0, 87], give: [-8, 40],
    parts: ['towel', 'plate', 'food', 'bowl', 'w0', 'w1', 'w2', 'w3', 'card', 'over'],
    pivots: { bowl: [46, 58], card: [37, 78], over: [37, 78], food: [-8, 58], w0: [-77, 44], w1: [-62, 16], w2: [57, 6], w3: [75, 38] }, hidden: ['over'], flat: ['food'], lies: ['towel'], airy: WISPS,
    see: [-6, 10], hers: ['point', 'near', 'up'], look: [[37, 48], [-20, 50], [-8, -20]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { bowl, card, over: back } = k.p, i = k.idle;
      steam(k, 4, 1 - (k.v.cold ?? 0));
      bowl!.add(0, 0, -0.012 * now_and_then(t, 2.9, 0.5) * i + 0.07 * k.h[1]! + 0.004 * sin(t * 40) * k.h[2]!);
      for (const c of [card!, back!]) c.add(0, 0, 0.01 * sin(t * 0.9) * i - 0.06 * k.h[0]!, 1 - 0.12 * k.h[0]!, 1);
    },
    acts: [
      function* (k) {
        const { card, over: back, bowl } = k.p;
        k.her.armR = 0.7;
        yield* pose(k, card!, { sx: 0.03 }, 0.14, ease);
        card!.on = false;
        back!.on = true;
        back!.sx = 0.03;
        k.sfx('ui.page', 0.6, 0.9);
        yield* pose(k, back!, { sx: 1 }, 0.2);
        // Unless you're hungry. You have a corner, and put the bowl on straight.
        yield* k.wait(0.12);
        yield* pose(k, bowl!, { rot: 0.3 }, 0.16);
        k.pay(-40, 52);
        k.sfx('crockery', 0.25, 1.3);
        yield* k.wait(0.3);
        k.her.armR = 0;
        yield* pose(k, bowl!, { rot: 0 }, 0.2);
        k.sfx('crockery', 0.3, 1);
      },
      function* (k) {
        const { bowl, food } = k.p, her = k.her, [x, y] = k.it.at(-70, 54);
        k.meanwhile(k.tween(0.2, (u) => (k.v.cold = u)));
        k.meanwhile((function* () { yield* k.tween(0.36, (u) => { bowl!.x = 70 * u; bowl!.y = -sin(u * PI) * 80 + 20 * u; bowl!.rot = 1.6 * u; }, (u) => u); k.sfx('crockery', 0.5, 0.8); yield* pose(k, bowl!, { rot: 1.38 }, 0.3); })());
        yield* upon(k, her, x, k.it.Y + 8, k.it.Y - y - 6, 40, 0.28);
        k.pay();
        // Mince and potatoes.
        for (let i = 0; i < 4; i++) { her.squash.kick(-1.7); k.meanwhile(pose(k, food!, { sx: 0.8 - i * 0.2, sy: 0.75 - i * 0.22 }, 0.1)); k.sfx('heal', 0.3, 1.4 - i * 0.08); yield* k.wait(0.09); }
        food!.on = false;
        // Then a door goes, somewhere in the house.
        k.v.door = 1;
        k.sfx('cradle', 0.6, 0.6);
        her.squash.kick(3);
        yield* k.wait(0.1);
        her.lift = 0;
        her.Y = 214;
        yield* walk(k, -430, 214, 0.5);
        her.on = false;
      },
      function* (k) {
        const her = k.her, { bowl } = k.p, [x, y] = k.it.at(-7, -20);
        yield* upon(k, her, x, k.it.Y + 4, k.it.Y - y - 4, 70, 0.36);
        sit(k);
        k.sfx('crockery', 0.2, 1.2);
        her.flip = 1;
        her.look(320, -40);
        k.pay();
        k.meanwhile(k.tween(0.6, (u) => (k.v.cold = u * 0.6)));
        yield* k.wait(0.62);
        // Would you mind doing the other side?
        yield* pose(k, bowl!, { rot: -0.05 }, 0.14, ease);
        yield* pose(k, bowl!, { rot: 0 }, 0.2);
        her.squash.kick(0.8);
        her.flip = -1;
        her.look(-320, -40);
      },
    ],
    lamps: (k, r) => { if (k.v.door) r.light(380, 60, 120, 620, 0xffd9a0, 1.1); },
  },

  'supper.2': {
    s: 1.62, at: [66, 200], foot: [-6, 87], give: [-22, 40],
    parts: ['cooker', 'inside', 'small', 'door', 'plate', 'bowl', 'w0', 'w1', 'card', 'blank', 'beside'], again: { beside: 'small' },
    pivots: { door: [-22, 75], small: [0, 0], beside: [0, 0], bowl: [14, -6], card: [42, 0], blank: [42, 0], w0: [-83, -18], w1: [-30, -62] }, hidden: ['blank', 'beside'], flat: ['inside', 'small', 'plate', 'beside'], airy: WISPS,
    see: [-20, -30], hers: ['near', 'up', 'point'], look: [[-22, 44], [-26, -20], [40, 0]], tell: ['', '', ''],
    set: (k) => { k.p.small!.x = -22; k.p.small!.y = 62; },
    live: (k) => {
      const { door, bowl, card } = k.p, t = k.t;
      steam(k, 2, 1 - (k.v.cold ?? 0));
      door!.add(0, 0, 0, 1, 1 - 0.13 * k.h[0]! - 0.08 * k.h[1]!);
      bowl!.add(0, 0, 0.06 * k.h[1]!);
      card!.add(0, 0, 0.008 * sin(t * 0.8));
    },
    acts: [
      function* (k) {
        const { door, small } = k.p;
        yield* walk(k, -128, 212, 0.18);
        k.sfx('cradle', 0.5, 0.8);
        yield* pose(k, door!, { sy: -0.42 }, 0.26, (u) => over(u * u));
        // It's a very small plate, with a thimble turned over it.
        yield* k.tween(0.32, (u) => { small!.x = lerp(-22, -40, u); small!.y = lerp(62, 86, u); small!.sx = small!.sy = lerp(1, 1.5, u); });
        k.sfx('crockery', 0.25, 1.6);
        k.pay(-40, 70);
        k.her.look(...k.it.at(-40, 80));
        yield* k.wait(0.3);
      },
      function* (k) {
        const { door, small, bowl, card, blank } = k.p, her = k.her;
        k.pay();
        k.meanwhile(pose(k, door!, { sy: -0.42 }, 0.24, (u) => over(u * u)));
        k.meanwhile(pose(k, bowl!, { rot: 0.7, x: 12, y: -6 }, 0.3));
        k.meanwhile(k.tween(0.2, (u) => (k.v.cold = u)));
        k.sfx('crockery', 0.4, 0.9);
        yield* k.wait(0.2);
        small!.on = false;
        // You have yours, and then you have the other one, and then you have to lie down.
        for (let i = 0; i < 4; i++) { her.squash.kick(-1.6); her.armL = her.armR = i % 2 ? 0.1 : 0.5; k.sfx('heal', 0.3, 1.3 - i * 0.07); yield* k.wait(0.11); }
        her.armL = her.armR = 0;
        k.meanwhile(pose(k, bowl!, { rot: 0, x: 0, y: 0 }, 0.3));
        yield* flat(k, 1, 0.3);
        // Somebody has turned the card to face the wall.
        yield* pose(k, card!, { sx: 0.03 }, 0.14, ease);
        card!.on = false;
        blank!.on = true;
        blank!.sx = 0.03;
        k.sfx('ui.page', 0.4, 0.8);
        yield* pose(k, blank!, { sx: 1 }, 0.2);
      },
      function* (k) {
        const { door, small, beside, card } = k.p;
        k.sfx('cradle', 0.5, 0.8);
        yield* pose(k, door!, { sy: -0.42 }, 0.2, (u) => over(u * u));
        k.her.armR = 0.7;
        small!.on = false;
        beside!.on = true;
        // The card moves up.
        k.meanwhile(pose(k, card!, { x: 9, y: -3, rot: 0.05 }, 0.3));
        yield* k.tween(0.42, (u) => { beside!.x = lerp(-22, 31, u); beside!.y = lerp(62, 6, u) - sin(u * PI) * 58; beside!.sx = beside!.sy = lerp(1, 1.36, u); beside!.rot = sin(u * PI) * 0.2; }, (u) => u);
        beside!.rot = 0;
        k.sfx('crockery', 0.4, 1.4);
        k.it.squash.kick(-0.5);
        k.her.armR = 0;
        k.pay();
        // Anybody coming in would think they were expected.
        yield* pose(k, door!, { sy: 1 }, 0.3);
      },
    ],
    lamps: (k, r) => {
      const [x, y] = k.it.at(-22, 46), open = clamp01(1 - k.p.door!.sy);
      const f = 1 + 0.06 * sin(k.t * 7) + 0.04 * sin(k.t * 11.3);
      r.light(x, y + 10, 46, 150 + 90 * open, 0xffa44e, (0.62 - 0.12 * open) * f);
      // (It has been left on.)
      for (const [w, a] of [[70, 0.34], [96, 0.16]] as const) r.glow(0, x, y, w * k.it.s, w * 0.42 * k.it.s, 0, 0xff9a3c, a * f * k.it.a, 0, 1, 1.5);
    },
  },

  telephone: {
    s: 1.5, at: [66, 196], foot: [2, 87], give: [2, -20],
    parts: ['paper', 'flex', 'body', 'wheel', 'boss', 'cradle', 'ear'],
    pivots: { paper: [0, -56], wheel: [2, 38], ear: [2, -20], flex: [-66, 82], cradle: [2, -10] }, flat: ['wheel', 'boss', 'flex'], lies: ['paper'], under: 0.12,
    see: [2, -20], hers: ['up', 'near', 'point'], look: [[2, -30], [0, -116], [-84, 40]], tell: ['', '', ''],
    set: (k) => { k.p.paper!.y = -58; },
    live: (k) => {
      const t = k.t, { ear, flex, wheel, paper } = k.p, i = k.idle, want = now_and_then(t, 3.4, 1.1, 1.2) * i;
      // It is not ringing. It puts a great deal into it
      k.it.add(sin(t * 57) * 0.9 * want, 0, 0, 1 - 0.012 * want, 1 + 0.03 * want);
      ear!.add(0, -1.8 * want - 5 * k.h[0]!, sin(t * 63) * 0.008 * want - 0.03 * k.h[0]!);
      wheel!.add(0, 0, 0.05 * want);
      flex!.add(0, 0, k.h[2]! * sin(t * 9) * 0.05);
      paper!.o.glow = 0.12 * k.h[1]!;
    },
    acts: [
      function* (k) {
        const { ear } = k.p, her = k.her, s = k.thread(3.6, 0x4a3530), cord = function* (): Beat {
          for (;;) {
            const [x0, y0] = k.it.at(-64, 80), m = ear!.m, x1 = m[0]! * -62 + m[2]! * 2 + m[4]!, y1 = m[1]! * -62 + m[3]! * 2 + m[5]!;
            s.pts.length = 0;
            for (let i = 0; i <= 26; i++) { const u = i / 26; s.pts.push(lerp(x0, x1, u) - sin(u * PI) * 30 + sin(u * 60) * 3.4, lerp(y0, y1, u) + sin(u * PI) * 46 + cos(u * 60) * 3.4); }
            yield;
          }
        };
        k.meanwhile(cord());
        her.armL = her.armR = 0.55;
        k.sfx('cradle', 0.7);
        const [hx, hy] = her.at(16, -20), tx = (hx - k.it.X) / k.it.s + 18, ty = (hy - k.it.Y) / k.it.s + 107;
        yield* k.tween(0.42, (u) => { ear!.x = tx * u; ear!.y = ty * u - sin(u * PI) * 40; ear!.rot = -1.2 * u; ear!.sx = ear!.sy = 1 - 0.36 * u; }, ease);
        // There is a purring noise.
        k.sfx('purr', 0.5, 1.3);
        her.squash.kick(-1.2);
        her.sway.kick(0.8);
        k.pay();
        yield* k.wait(0.3);
        yield* pose(k, ear!, { rot: -1.3 }, 0.3, ease);
      },
      function* (k) {
        const { paper } = k.p;
        k.pay();
        k.her.away = true;
        k.her.look(...k.it.at(-60, -116));
        // An L, and eleven figures.
        for (let i = 0; i < 12; i++) {
          const [x, y] = k.it.at(-62 + i * 11 + (i ? 4 : 0), -119 - i * 0.2);
          k.meanwhile(glint(k, x, y, 0.62));
          if (i % 2 === 0) k.sfx('pin_back', 0.3, 0.9 + i * 0.03);
          k.her.look(x, y);
          yield* k.wait(0.07);
        }
        k.her.away = false;
        yield* k.tween(0.2, (u) => (paper!.o.glow = 0.16 * u));
      },
      function* (k) {
        const { flex } = k.p, her = k.her, s = k.thread(4.2, 0x6b4a3a), [x0, y0] = k.it.at(-82, 60);
        yield* walk(k, -128, 212, 0.18);
        her.armR = 0.4;
        let pull = 0;
        k.meanwhile((function* () { while (s.on) { const [x1, y1] = her.at(13, 6); s.pts.length = 0; for (let i = 0; i <= 18; i++) { const u = i / 18; s.pts.push(lerp(x0, x1, u), lerp(y0, y1, u) + sin(u * PI) * 30 * (1 - pull) + sin(u * 22) * 4 * (1 - pull)); } yield; } })());
        k.meanwhile(pose(k, flex!, { rot: -0.16 }, 0.3));
        yield* k.tween(0.3, (u) => { her.X = -128 - 40 * u; pull = u; k.it.sway.kick(-0.04); });
        k.sfx('twang', 0.6, 0.9);
        k.it.sway.kick(1.2);
        yield* pose(k, flex!, { rot: 0 }, 0.12, ease);
        s.on = false;
        her.armR = 0;
        her.squash.kick(-1.6);
        her.sway.kick(-1.6);
        k.pay();
      },
    ],
  },

  doorframe: {
    s: 1.6, at: [70, HZ + 11], foot: [-5, 85], give: [-5, 0],
    parts: ['dark', 'door', 'frame', 'mark', 'lintel'],
    pivots: { door: [30, 0], dark: [30, 0], mark: [-5, 50], lintel: [0, -92] }, flat: ['dark', 'mark'], lit: 0.34,
    see: [-5, -60], hers: ['near', 'up', 'up'], look: [[-5, 52], [6, -30], [10, -76]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { door, mark } = k.p;
      // Ajar.
      door!.add(0, 0, 0, 1 - 0.05 * (0.5 + 0.5 * sin(t * 0.5)), 1);
      mark!.o.flash = 0.12 * k.h[0]!;
    },
    acts: [
      function* (k) { yield* measured(k, 0); },
      function* (k) { yield* measured(k, 1); },
      function* (k) {
        const her = k.her, [x] = k.it.at(-14, 0);
        yield* walk(k, x, HZ + 20, 0.34);
        k.pay(-5, 40);
        her.flip = 1;
        her.away = true;
        // It takes you half an hour.
        for (const [i, y] of [48, 20, -6, -34, -62].entries()) {
          const l0 = her.lift, l1 = k.it.Y - k.it.at(0, y)[1];
          her.armL = i % 2 ? 1 : 0.6;
          her.armR = i % 2 ? 0.6 : 1;
          yield* k.tween(0.15, (u) => (her.lift = lerp(l0, l1, over(u))), (u) => u);
          k.sfx('stitch', 0.4, 0.9 + i * 0.1);
        }
        // The last one says 19. There is a lot of door left over.
        her.away = false;
        her.look(her.X, -400);
        yield* k.wait(0.3);
      },
    ],
  },

  chair: {
    s: 1.96, at: [66, 204], foot: [0, 86], give: [60, 0], her: [-206, 226], feet: [[-78, 5], [-42, 5], [-28, 5], [31, 5], [44, 5], [82, 5]],
    parts: ['legs', 'old', 'new', 'scuffs', 'top', 'w0', 'w1', 'tag'],
    pivots: { old: [-60, 85], new: [62, 85], scuffs: [62, 85], tag: [52, 20], w0: [-23, -40], w1: [-13, -39] }, rides: { scuffs: 'new', tag: 'new' }, hidden: ['scuffs'], flat: ['scuffs'], airy: WISPS,
    see: [60, -10], hers: ['near', 'needle', 'point'], look: [[62, 2], [72, 40], [0, 20]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { old, new: spare, tag } = k.p, i = k.idle, f = now_and_then(t, 3.1, 0.6);
      steam(k, 2, 1);
      // One of them has had company, and one of them can't bear it.
      spare!.add(-4 * k.h[0]!, 0, (0.03 * f * sin(t * 24) - 0.05 * k.h[1]!) * i, 1, 1 + 0.02 * k.h[0]!);
      old!.add(0, 0, 0.012 * k.h[2]! * sin(t * 16), 1, 1 + 0.003 * sin(t * 1.2));
      spare!.add(0, 0, 0.012 * k.h[2]! * sin(t * 16 + 2));
      tag!.add(0, 0, sin(t * 1.9) * 0.08 + f * 0.2);
    },
    acts: [
      function* (k) {
        const her = k.her, { new: spare } = k.p, [x, y] = k.it.at(60, 2);
        yield* upon(k, her, x, k.it.Y + 4, k.it.Y - y + 2, 90, 0.42);
        sit(k);
        her.flip = -1;
        her.look(-300, 0);
        k.pay();
        // It creaks as loudly as it can.
        for (let i = 0; i < 6; i++) { k.sfx('tear_hit', 0.34 - i * 0.04, 0.6 + i * 0.05); spare!.rot = (i % 2 ? 0.045 : -0.045) * (1 - i / 7); spare!.sy = 1 - 0.035 * (1 - i / 6); her.squash.kick(i % 2 ? 0.8 : -0.8); yield* k.wait(0.09); }
        spare!.rot = 0;
        spare!.sy = 1;
      },
      function* (k) {
        const her = k.her, { new: spare, scuffs, tag } = k.p;
        yield* walk(k, 100, 236, 0.3);
        her.needle = 'hand';
        k.pay(66, 20);
        const [tx, ty] = k.it.at(80, 40);
        for (let i = 0; i < 6; i++) {
          her.armR = i % 2 ? 0.95 : 0.35;
          her.aim = i % 2 ? -1 : -0.2;
          k.sfx('stitch', 0.4, 0.6 + (i % 3) * 0.1);
          spare!.rot = i % 2 ? 0.02 : -0.02;
          if (i === 2) scuffs!.on = true;
          if (i === 4) { tag!.on = false; const l = k.drop('keep/chair/tag', tx, ty, 160, -260, 246, k.it.s); l.x -= 62 * k.it.s; l.y -= 40 * k.it.s; l.g = 0; l.vx = 0; l.vy = 0; l.vr = 0; l.life = 0.3; l.fade = true; l.ground = NaN; }
          k.dust(tx - 10, ty + 30, 1, 30);
          yield* k.wait(0.1);
        }
        her.needle = 'back';
        her.armR = 0;
        // "How do I look?"
        k.meanwhile(walk(k, 20, 240, 0.24));
        yield* pose(k, spare!, { rot: -0.09, y: -4 }, 0.24);
        yield* pose(k, spare!, { rot: 0.03, y: 0 }, 0.24);
      },
      function* (k) {
        const { old, new: spare, tag } = k.p;
        k.sfx('hush', 0.25, 1.3);
        // Nobody will notice until they sit down.
        const cross = function* (q: Piece, d: number, h: number): Beat { yield* k.tween(0.7, (u) => { q.x = d * u; q.y = -abs(sin(u * PI * 3)) * h; q.sx = lerp(1, -1, smoothstep(0.3, 0.7, u)); q.rot = sin(u * PI * 6) * 0.03; }, ease); q.y = 0; };
        // (It still says so.)
        k.meanwhile(k.tween(0.7, (u) => (tag!.sx = lerp(1, -1, smoothstep(0.3, 0.7, u))), ease));
        k.meanwhile(cross(old!, 122, 12));
        k.meanwhile((function* () { for (let i = 0; i < 6; i++) { k.sfx('lunge_end', 0.5, 0.8 + (i % 2) * 0.2); yield* k.wait(0.11); } })());
        yield* cross(spare!, -122, 16);
        k.it.squash.kick(-0.8);
        k.dust(k.it.X, k.it.Y, 6, 240);
        k.pay(0, -30);
        yield* k.wait(0.2);
      },
    ],
  },

  list: {
    s: 1.66, at: [58, HZ + 13], foot: [0, 88], give: [-36, 60],
    parts: ['door', 'paper', ...Array.from({ length: 12 }, (_, i) => `word${(i / 4) | 0}.${(i % 4) + 1}`), 'pencil'],
    pivots: { pencil: [6.8, -82], paper: [-36, -86] }, hidden: Array.from({ length: 12 }, (_, i) => `word${(i / 4) | 0}.${(i % 4) + 1}`), lit: 0.34, flat: ['paper', 'pencil', ...Array.from({ length: 12 }, (_, i) => `word${(i / 4) | 0}.${(i % 4) + 1}`)],
    see: [-30, -30], hers: ['point', 'point', 'point'], look: [[-36, 72], [-36, 72], [-36, 72]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { pencil, paper } = k.p, near = max(...k.h), w = k.v.write ?? 0;
      // on a string, so that it stays where it is
      if (!w) pencil!.add(0, 0, sin(t * 1.15) * 0.05 * (1 - near) + near * (0.2 + 0.04 * sin(t * 5)));
      paper!.add(0, 0, 0, 1, 1, sin(t * 0.8) * 0.004);
    },
    acts: [0, 1, 2].map((n): Act => function* (k) {
      const { pencil } = k.p, her = k.her, [x] = k.it.at(-30, 0);
      yield* walk(k, x - 16, HZ + 46, 0.24);
      her.away = true;
      her.armR = 1;
      k.v.write = 1;
      yield* pose(k, pencil!, { rot: 0.4 }, 0.1, ease);
      for (let j = 1; j <= 4; j++) {
        k.sfx('chalk', 0.5, 1.5 + j * 0.05);
        yield* k.tween(0.09, (u) => { pencil!.rot = 0.4 - (j - 1 + u) * 0.075 + sin(u * 19) * 0.014; her.sway.kick(sin(u * 19) * 0.05); }, (u) => u);
        if (j > 1) k.p[`word${n}.${j - 1}`]!.on = false;
        k.p[`word${n}.${j}`]!.on = true;
      }
      k.meanwhile(pose(k, pencil!, { rot: 0 }, 0.6));
      her.armR = 0;
      her.away = false;
      // It comes. It's sage and onion. They're chocolate. They were out; they had this
      if (n === 1) k.choc = 'choc';
      k.meanwhile(walk(k, -130, 206, 0.3));
      if (n === 0) for (let i = 0; i < 9; i++) { const l = k.drop('keep/leaf', k.it.X - 60 + k.rnd.spread(50), 60, k.rnd.range(-220, -40), -k.rnd.range(120, 300), k.rnd.range(200, 250), 0.6); l.g = 620; l.drag = 0.8; l.life = 1.8; l.fade = true; }
      k.pay();
      k.v.write = 0;
      yield* k.wait(0.3);
    }) as unknown as readonly [Act, Act, Act],
  },

  clock: {
    s: 1.32, at: [70, -148], foot: [-3, -4], floor: 190, give: [0, 60], wall: true, her: [-150, 208],
    parts: ['face', 'glad', 'hour', 'min', 'boss', 'tag'],
    pivots: { hour: [-3, -4], min: [-3, -4], tag: [55, 58], glad: [-3, -4] }, hidden: ['glad'], flat: ['hour', 'min', 'boss', 'glad'],
    see: [0, 0], hers: ['up', 'wave', 'point'], look: [[40, -30], [0, -20], [40, -30]], tell: ['jig', 'swell', 'jig'],
    live: (k) => {
      const t = k.t, { min: hand, hour, tag, glad } = k.p, s = t % 1, tick = s < 0.14 ? sin((s / 0.14) * PI) * 0.045 : 0;
      // Looking pleased with itself, once a second
      if (k.idle > 0.6) {
        if (s < k.v.was!) k.sfx('clock', 0.35, 1 + (Math.floor(t) % 2) * 0.1);
        hand!.add(0, 0, tick);
        hour!.add(0, 0, tick * 0.2);
      }
      k.v.was = s;
      k.it.add(0, 0, 0.012 * sin(t * PI) * k.idle);
      tag!.add(0, 0, 0.03 * sin(t * 1.4));
      glad!.on = (k.v.glad ?? 0) > 0 || k.h[1]! > 0.5 || now_and_then(t, 4.7, 0.24) > 0.4;
    },
    acts: [
      function* (k) {
        const { min: hand, hour, face } = k.p, her = k.her, tip = (): Pt => { const m = hand!.m; return [m[0]! * 40 + m[2]! * -28 + m[4]!, m[1]! * 40 + m[3]! * -28 + m[5]!]; }, [x, y] = tip();
        her.armL = her.armR = 1;
        yield* upon(k, her, x, 206, 206 - y - 78, 40, 0.36);
        her.away = true;
        her.armL = her.armR = 1;
        k.sfx('snag', 0.4, 1.2);
        k.pay();
        // Ten minutes. Then it goes a bit red, and gives you another twenty.
        yield* k.tween(0.3, (u) => { hand!.rot = -1.05 * u; hour!.rot = -0.09 * u; const [px, py] = tip(); her.X = px; her.lift = 206 - py - 78; her.rot = sin(u * 8) * 0.12; });
        const x0 = her.X, l0 = her.lift;
        k.meanwhile((function* () { yield* k.tween(0.34, (u) => { her.X = lerp(x0, -110, u); her.lift = l0 * (1 - u * u); her.rot = 0; }, (u) => u); her.lift = her.armL = her.armR = 0; her.away = false; her.squash.kick(-2.6); k.dust(her.X, her.Y, 4, 40); })());
        k.meanwhile(k.tween(0.3, (u) => { face!.o.g = 1 - 0.1 * u; face!.o.b = 1 - 0.1 * u; }));
        yield* k.tween(0.6, (u) => { hand!.rot = -1.05 - 2.1 * u; hour!.rot = -0.09 - 0.18 * u; });
        yield* k.tween(0.3, (u) => { face!.o.g = 0.9 + 0.1 * u; face!.o.b = 0.9 + 0.1 * u; });
      },
      function* (k) {
        k.v.glad = 1;
        k.pay();
        // It strikes twelve. It isn't twelve. You let it finish.
        for (let i = 0; i < 5; i++) {
          k.sfx('bell', 0.34, 0.8);
          k.it.squash.kick(1.5);
          k.it.sway.kick(i % 2 ? 0.5 : -0.5);
          yield* k.wait(0.24);
        }
      },
      function* (k) {
        const { min: hand, hour } = k.p, her = k.her;
        her.armR = 1;
        k.pay();
        k.meanwhile(k.tween(0.9, (u) => { hand!.rot = 6.283 * u; hour!.rot = 0.52 * u; }));
        yield* k.wait(0.34);
        her.armR = 0;
        // Supper turns up at once, very flustered.
        const l = k.put('keep/clock/dinner', 460, 236, 1.15);
        l.ground = 250;
        yield* k.tween(0.5, (u) => { l.x = lerp(460, 8, u); l.y = 236 - abs(sin(u * 14)) * 16 * (1 - u); l.rot = sin(u * 14) * 0.1 * (1 - u); });
        k.sfx('crockery', 0.45, 1.1);
        her.look(l.x, l.y);
        yield* k.tween(0.24, (u) => (l.rot = sin(u * 20) * 0.05 * (1 - u)), (u) => u);
      },
    ],
  },

  // ================================================================== anywhere at all
  mending: {
    s: 1.94, at: [36, 192], foot: [0, 0], give: [30, -20], her: [-84, 212],
    parts: ['cloth', 'hole', 'seam', 'arrow'], pivots: { cloth: [0, 0], hole: [36, -26], seam: [36, -30], arrow: [-30, 18] }, rides: { hole: 'cloth', seam: 'cloth' }, hidden: ['hole', 'seam'], lies: ['cloth', 'hole', 'seam'],
    see: [30, -50], hers: ['wave', 'near', 'needle'], look: [[46, -8], [46, -8], [46, -8]], tell: ['', '', ''],
    set: (k) => { const { cloth, arrow } = k.p; cloth!.sy = 0.42; cloth!.skew = -0.3; arrow!.sx = arrow!.sy = 0.66; arrow!.rot = 1.24; arrow!.x = AX; arrow!.y = -84; },
    live: (k) => {
      const t = k.t, { arrow, cloth, seam } = k.p, b = abs(sin(t * 2.1)) * k.idle;
      // Pointing at nothing, as hard as it can.
      arrow!.add(5 * b, 5 * b, 0.03 * sin(t * 1.3) + k.h[0]! * sin(t * 12) * 0.05);
      cloth!.add(0, 0, 0, 1, 1 + 0.008 * sin(t * 0.9));
      seam!.o.glow = 0.5 + 0.4 * sin(t * 9);
    },
    acts: [
      function* (k) {
        const { arrow } = k.p, spots: readonly (readonly [number, number, number])[] = [[74, -70, 1.8], [4, -66, 1.34], [66, -98, 1], [AX, -84, 1.24]];
        yield* nod(k, k.her, 1);
        k.pay();
        // Where? Show me where.
        for (const [i, [x, y, r]] of spots.entries()) { yield* pose(k, arrow!, { x, y, rot: r }, 0.18); k.sfx('ui.move', 0.6, 0.8 + i * 0.1); k.her.look(...k.it.at(x, 0)); yield* k.wait(0.05); }
        yield* k.tween(0.34, (u) => (arrow!.rot = 1.24 + 6.283 * ease(u)), (u) => u);
        arrow!.rot = 1.24;
        k.it.squash.kick(1);
      },
      function* (k) {
        const { seam } = k.p, her = k.her, [x, y] = k.it.at(38, -10);
        yield* walk(k, x - 60, y + 18, 0.28);
        her.look(x, y);
        her.sit = 1;
        k.meanwhile(k.tween(0.2, (u) => (her.rot = 0.42 * u)));
        k.pay();
        yield* k.wait(0.34);
        // It's four inches long, and must have taken somebody all night.
        seam!.on = true;
        seam!.sx = 0.02;
        k.sfx('pin_back', 0.4, 1.2);
        yield* pose(k, seam!, { sx: 1 }, 0.42, ease);
        k.meanwhile(glint(k, ...k.it.at(34, -13), 1.2));
        k.meanwhile(glint(k, ...her.at(12, 0), 1));
        k.sfx('bell', 0.12, 1.9);
        yield* k.tween(0.2, (u) => (her.rot = 0.42 - 0.3 * u));
      },
      function* (k) {
        const { hole, arrow, cloth } = k.p, her = k.her, [x, y] = k.it.at(38, -10);
        yield* walk(k, x - 54, y + 16, 0.24);
        her.needle = 'hand';
        for (let i = 0; i < 3; i++) { her.armR = i % 2 ? 0.1 : 0.5; her.aim = 0.5; her.squash.kick(-0.6); k.sfx('snip', 0.4, 1.1 + i * 0.1); yield* k.wait(0.08); }
        hole!.on = true;
        hole!.sx = hole!.sy = 0.1;
        k.sfx('tear_open', 0.4, 1.3);
        k.meanwhile(pose(k, hole!, { sx: 1.3, sy: 1.3 }, 0.24));
        her.needle = 'back';
        her.armR = 0;
        k.pay();
        // Now you know how it's done. So does the wind.
        for (let i = 0; i < 8; i++) { const l = k.put('keep/puff', x, y, 0.6); l.vx = k.rnd.range(60, 260); l.vy = -k.rnd.range(60, 300); l.drag = 1.2; l.grow = 0.6; l.life = 0.8; l.fade = true; }
        her.sway.kick(-3);
        k.meanwhile(pose(k, cloth!, { skew: -0.42 }, 0.2));
        yield* k.tween(0.5, (u) => { arrow!.x = AX + 170 * u * u; arrow!.y = -84 - 60 * u; arrow!.rot = 1.24 + 5 * u; arrow!.o.a = min(1, (1 - u) * 4); }, (u) => u);
        arrow!.on = false;
        yield* pose(k, cloth!, { skew: -0.3 }, 0.3);
      },
    ],
  },

  scissors: {
    s: 1.66, at: [72, 200], foot: [-4, 80], give: [0, -10],
    parts: ['curl', 'screw0', 'left', 'right', 'screw', 'tag'], again: { screw0: 'screw' },
    pivots: { screw0: [-2, -10.7], screw: [-2, -10.7], left: [-2, -10.7], right: [-2, -10.7], curl: [-42, 66], tag: [58, 20] }, rides: { left: 'screw0', right: 'screw0', screw: 'screw0' }, flat: ['screw0'],
    see: [0, -60], hers: ['wave', 'near', 'away'], look: [[0, -60], [0, -30], [-46, 50]], tell: ['', 'lean', ''],
    set: (k) => { const { screw0, tag, curl } = k.p; screw0!.rot = 0.72; tag!.x = -14; tag!.y = 9; curl!.x = -44; curl!.y = 13; },
    live: (k) => {
      const t = k.t, { screw0, left, right, tag, curl } = k.p, i = k.idle, u = (t % 5.2) / 5.2, side = u < 0.36 ? smoothstep(0, 0.07, u) - smoothstep(0.29, 0.36, u) : -(smoothstep(0.5, 0.57, u) - smoothstep(0.79, 0.86, u));
      // They look both ways.
      screw0!.add(0, 0, side * 0.12 * i);
      const a = 0.02 + 0.05 * max(now_and_then(t, 2.6, 0.5), 0) * i + 0.06 * k.h[0]! + (k.v.open ?? 0);
      left!.add(0, 0, a);
      right!.add(0, 0, -a);
      tag!.add(0, 0, 0.05 * sin(t * 1.6) + side * 0.06);
      curl!.add(0, 0, 0.02 * sin(t * 1.1) + k.h[2]! * sin(t * 12) * 0.03);
    },
    acts: [
      function* (k) {
        yield* k.wait(0.12);
        // With points?
        k.sfx('snip', 0.6, 0.7);
        k.it.squash.kick(1.8);
        yield* k.tween(0.2, (u) => (k.v.open = 0.44 * over(u)), (u) => u);
        k.sfx('pierce_steel', 0.25, 1.4);
        k.pay();
        // Nobody says anything for a while.
        yield* k.wait(0.5);
        yield* k.tween(0.5, (u) => (k.v.open = 0.44 * (1 - u)));
      },
      function* (k) {
        const { screw0 } = k.p;
        yield* walk(k, -98, 212, 0.2);
        k.her.armR = 0.7;
        yield* pose(k, screw0!, { rot: 0.54 }, 0.24);
        k.sfx('mutter', 0.24, 1.8);
        k.pay();
        for (let i = 0; i < 3; i++) { k.v.open = i % 2 ? 0 : 0.12; k.sfx('snip', 0.2, 1.4); yield* k.wait(0.12); }
        k.v.open = 0;
        k.her.armR = 0;
        // It could be heard next door.
        k.meanwhile((function* () { yield* shiver(k, k.it, 0.3, 1.2); })());
        yield* pose(k, screw0!, { rot: 0.72 }, 0.4);
      },
      function* (k) {
        const her = k.her, { curl } = k.p, [x, y] = k.it.at(-44, 40);
        // Looking the other way.
        her.flip = -1;
        her.look(-600, 100);
        her.squash.kick(1.2);
        k.pay(-44, 40);
        curl!.on = false;
        for (let i = 0; i < 11; i++) {
          k.v.open = i % 2 ? 0 : 0.26;
          k.p.screw0!.rot = 0.72 - 0.3 + (i % 2) * 0.05;
          k.sfx('snip', 0.3, 1.2 + (i % 3) * 0.12);
          const l = k.drop('keep/scissors/star', x + k.rnd.spread(26), y, k.rnd.range(-60, 260), -k.rnd.range(200, 420), k.rnd.range(206, 262), k.rnd.range(0.8, 1.3));
          l.g = 640;
          l.drag = 0.9;
          l.bounce = 0.1;
          yield* k.wait(0.07);
        }
        k.v.open = 0;
        // And a row of ladies, holding hands.
        const q = k.put('keep/scissors/ladies', x - 34, 226, 1.4);
        q.sx = 0.1;
        q.ground = 254;
        k.sfx('ui.page', 0.6, 1.2);
        yield* k.tween(0.34, (u) => (q.sx = 1.4 * over(u)), (u) => u);
        yield* pose(k, k.p.screw0!, { rot: 0.72 }, 0.3);
      },
    ],
  },

  tacking: {
    s: 1.62, at: [58, LINE + 15], foot: [0, -80], floor: 214, give: [10, 10],
    parts: ['under', 'right', 'left', 'proper', 's0', 's1', 's2', 's3', 'knot', 'case'],
    pivots: { proper: [2, -78], case: [44, 72], right: [40, -78], under: [40, -78], knot: [-15, -68] }, soles: { case: 72 }, hidden: ['under', 'proper'],
    see: [-10, -20], hers: ['point', 'needle', 'near'], look: [[-15, -68], [0, 0], [-16, 60]], tell: ['', '', ''],
    set: (k) => { k.p.case!.y = 76; },
    live: (k) => {
      const t = k.t, w = sin(t * 0.8) * 0.014 + sin(t * 1.7) * 0.006;
      k.it.add(0, 0, w, 1, 1, sin(t * 0.8 + 0.7) * 0.02);
      // Don't mind them. They're only temporary.
      for (let i = 0; i < 4; i++) k.p[`s${i}`]!.add(sin(t * 1.9 + i) * 0.4, k.h[1]! * -abs(sin(t * 7 + i)) * 2, sin(t * 1.4 + i * 1.3) * 0.02 + k.h[0]! * sin(t * 11 + i) * 0.03);
      k.p.case!.add(0, 0, -w + k.h[2]! * sin(t * 8) * 0.03 - 0.02);
    },
    over: (k, b, rb, cv) => {
      const c = k.p.case!;
      if (k.v.loose === undefined && c.on) {
        const [x0, y0] = k.it.at(-16, 60), m = c.m, x1 = m[0]! * -17 + m[2]! * 62 + m[4]!, y1 = m[1]! * -17 + m[3]! * 62 + m[5]!;
        b.flush(cv);
        STR.length = 0;
        for (let i = 0; i <= 12; i++) { const u = i / 12; STR.push(lerp(x0, x1, u) - sin(u * PI) * 9, lerp(y0, y1, u)); }
        k.string(rb, STR, 3.6, 0xbdb6aa);
        rb.flush(cv);
      }
      TACKED(k, b, rb, cv);
    },
    acts: [
      function* (k) {
        const c = k.p.case!;
        k.her.armR = 0.8;
        k.v.loose = 1;
        k.sfx('slip', 0.6, 0.9);
        // They go very quietly, all in one piece.
        for (const [i, n] of ['s3', 's2', 's1', 's0', 'knot'].entries()) k.meanwhile((function* () { const q = k.p[n]!, y1 = 66 - i * 4; yield* k.wait(0.04 * i); yield* k.tween(0.55, (u) => { q.x = 52 * u * u; q.y = (96 + i * 22) * u * u - 20 * sin(u * PI); q.rot = -0.9 * u; q.o.a = min(1, (1 - u) * 5); }, (u) => u); q.on = false; void y1; })());
        yield* k.wait(0.42);
        k.her.armR = 0;
        k.pay(20, 60);
        // The seam stays exactly where it is.
        yield* k.tween(0.12, (u) => { c.rot = -0.08 * u; });
        yield* k.tween(0.62, (u) => { c.x = 230 * u * u; c.y = 76 - abs(sin(u * PI * 3)) * 9; c.rot = 0.1 * sin(u * 18); }, (u) => u);
        c.on = false;
      },
      function* (k) {
        const { proper } = k.p, her = k.her;
        proper!.on = true;
        proper!.sy = 0.02;
        her.needle = 'hand';
        her.armR = 0.8;
        k.pay(20, 0);
        k.meanwhile((function* () { for (let i = 0; i < 6; i++) { k.sfx('stitch', 0.45, 0.8 + i * 0.07); her.aim = i % 2 ? -1.2 : -0.6; yield* k.wait(0.08); } })());
        yield* pose(k, proper!, { sy: 1 }, 0.52, ease);
        her.needle = 'back';
        her.armR = 0;
        // "Well. We might put a picture up."
        const [x, y] = k.it.at(44, -16), q = k.put('keep/tacking/picture', x, y - 60, 0);
        k.meanwhile((function* () { yield* k.wait(0.3); for (;;) { const [a, b] = k.it.at(44, -30); q.x = a; q.y = b; q.rot = k.it.rot + k.it.sway.x + 0.05 * sin(k.t * 1.4); yield; } })());
        yield* k.tween(0.3, (u) => { q.sx = q.sy = 1.5 * over(u); q.y = lerp(y - 60, y - 22, u); }, (u) => u);
        k.sfx('knot_s', 0.2, 1.4);
      },
      function* (k) {
        const { right, under } = k.p, her = k.her;
        yield* walk(k, -78, 214, 0.2);
        her.armR = 0.9;
        her.flip = 1;
        k.v.loose = 1;
        const s = k.thread(3.6, 0xbdb6aa), [x0, y0] = k.it.at(-16, 60);
        k.meanwhile((function* () { while (s.on) { const [x1, y1] = her.at(13, -2); s.pts.length = 0; for (let i = 0; i <= 12; i++) { const u = i / 12; s.pts.push(lerp(x0, x1, u), lerp(y0, y1, u) + sin(u * PI) * 5); } yield; } })());
        for (const n of ['s3', 's2', 's1', 's0', 'knot']) { k.p[n]!.on = false; k.sfx('cross_burst', 0.35, 1.2); her.X -= 9; her.squash.kick(0.5); yield* k.wait(0.06); }
        s.on = false;
        her.armR = 0;
        // Something that had been relying on them comes down. There's another one underneath.
        under!.on = true;
        k.sfx('star', 0.3, 1.2);
        k.pay(40, 0);
        yield* k.tween(0.5, (u) => { right!.y = 150 * u * u; right!.rot = 0.34 * u; right!.sy = 1 - 0.5 * u; right!.o.a = min(1, (1 - u) * 5); }, (u) => u);
        right!.on = false;
        k.dust(k.it.X + 60, 220, 6, 130);
        k.it.sway.kick(0.4);
      },
    ],
  },

  cat: {
    s: 2.24, at: [76, 214], foot: [0, 88], give: [-50, 40], her: [-222, 232],
    parts: ['square', 'body', 'tail', 'earL', 'earR', 'paws', 'head', 'eye'],
    pivots: { body: [0, 64], tail: [78, 30], earL: [-70, -10], earR: [-26, -16], head: [-44, 44], eye: [-62, 21], paws: [-52, 64] }, rides: { eye: 'head' }, soles: { body: 65, tail: 74, paws: 69, head: 60 }, hidden: ['eye'], flat: ['eye', 'earL', 'earR'], lies: ['square'],
    see: [-46, 6], hers: ['wave', 'away', 'up'], look: [[-60, 16], [60, 60], [10, -50]], tell: ['', '', ''],
    live: (k) => {
      const t = k.t, { body, head, earL, earR, tail, eye } = k.p, b = sin(t * 1.25);
      // It is warm, and goes up and down.
      body!.add(0, 0, 0, 1 + 0.004 * b, 1 + 0.02 * b);
      const y = -1.1 * b, tw = now_and_then(t, 4.3, 0.36) * sin(t * 40);
      head!.add(0, y, 0.006 * b);
      earL!.add(0, y, 0.12 * tw - 0.12 * k.h[0]!);
      earR!.add(0, y, 0.05 * now_and_then(t, 6.1, 0.3, 2) * sin(t * 38));
      tail!.add(0, 0, 0.03 * now_and_then(t, 3.7, 0.9) * sin(t * 7) + 0.04 * k.h[1]! * sin(t * 5));
      eye!.on = (k.v.eye ?? 0) > 0.05 || k.h[0]! > 0.4;
      eye!.add(0, 0, 0, 1, max(0.12, k.v.eye ?? 0, 0.34 * k.h[0]!));
    },
    acts: [
      function* (k) {
        const it = k.it, her = k.her, { head, paws } = k.p, x0 = it.X, x1 = her.X + 50 * it.s;
        // She opens one eye, gives it some thought, and moves.
        yield* k.tween(0.12, (u) => (k.v.eye = over(u)), (u) => u);
        her.look(...it.at(-60, 16));
        yield* k.wait(0.22);
        k.meanwhile(k.tween(0.3, (u) => (k.v.eye = 1 - u)));
        k.hum('purr', 0.8);
        her.armL = her.armR = 0.8;
        // On to you.
        her.behind = 'head';
        k.meanwhile(pose(k, head!, { y: -13, rot: 0.03 }, 0.3, ease));
        yield* k.tween(0.4, (u) => { it.X = lerp(x0, x1, u); it.lift = abs(sin(u * PI * 2)) * 11; });
        it.lift = 0;
        it.squash.kick(-1);
        k.sfx('puff', 0.5, 0.6);
        k.dust(her.X, her.Y + 6, 5, 150);
        // That is the next half hour settled.
        her.sit = 1;
        her.squash.kick(-3);
        her.armL = her.armR = 0;
        her.lookX = 0;
        her.lookY = 0.1;
        k.meanwhile(k.tween(0.2, (u) => (her.sy = 1 - 0.14 * u)));
        k.meanwhile(pose(k, paws!, { y: 7, sx: 1.12 }, 0.3, ease));
        k.pay();
        yield* pose(k, head!, { y: 1, rot: 0 }, 0.3);
      },
      function* (k) {
        const her = k.her, { tail } = k.p;
        her.behind = 'square';
        // It's a long way round.
        yield* walk(k, -120, 132, 0.16);
        yield* walk(k, 262, 128, 0.36);
        her.behind = '';
        yield* walk(k, 254, 236, 0.15);
        her.flip = -1;
        k.meanwhile((function* () { yield* k.tween(0.16, (u) => (k.v.eye = 0.7 * u)); yield* k.wait(0.6); yield* k.tween(0.2, (u) => (k.v.eye = 0.7 * (1 - u))); })());
        // One at a time, while looking at somebody.
        k.pay(72, 66);
        yield* pose(k, tail!, { rot: -0.24 }, 0.12);
        yield* pose(k, tail!, { rot: 0.1 }, 0.14);
        yield* pose(k, tail!, { rot: 0 }, 0.3);
      },
      function* (k) {
        const it = k.it, her = k.her, { earL, earR, head } = k.p, [x1, y1] = it.at(-46, -34), [x2, y2] = it.at(6, -58);
        yield* upon(k, her, x1, it.Y + 4, it.Y - y1 - 6, 40, 0.24);
        yield* upon(k, her, x2, it.Y + 4, it.Y - y2 - 6, 26, 0.18);
        // She has a dream about something small.
        for (let i = 0; i < 4; i++) { earL!.rot = i % 2 ? 0.2 : -0.1; earR!.rot = i % 2 ? -0.1 : 0.2; head!.rot = i % 2 ? 0.02 : -0.03; it.squash.kick(i === 3 ? 2.6 : 0.3); yield* k.wait(0.05); }
        k.sfx('swipe', 0.5, 0.7);
        k.pay();
        const l0 = her.lift;
        yield* k.tween(0.26, (u) => { her.X = x2 + 90 * u; her.lift = l0 + 330 * u; her.spin = 5 * u; }, (u) => u);
        // You come down a long way further on.
        yield* k.tween(0.36, (u) => { her.X = lerp(x2 + 90, 252, u); her.Y = 246; her.lift = (l0 + 330) * (1 - u * u); her.spin = 5 + 7.566 * u; }, (u) => u);
        her.lift = her.spin = 0;
        earL!.rot = earR!.rot = head!.rot = 0;
        her.flip = -1;
        k.sfx('land', 0.5, 1);
        k.dust(252, 248, 6, 60);
        sit(k);
      },
    ],
  },
};
