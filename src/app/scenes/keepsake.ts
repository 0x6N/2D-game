// Something somebody left behind, standing where they left it, and Pocket looking up at it.
//
// This file is the stage: the ground, the light and the way it moves, how a thing in several parts is put together and how she is, and the shows that
// go with what a choice does (stuffing, hearts, buttons, minutes, patches, paper patterns), which look the same whoever's choice it was. What each of
// the things is like, and what comes of each answer, is in keepsake_acts.ts. The pictures are in src/art/motifs; the seams, the four places, and the way
// the light falls on whatever is standing in them are in src/art/places.
import type { App } from '../app.ts';
import type { Batch, DrawOpts } from '../../gfx/batch.ts';
import type { Ribbons } from '../../gfx/ribbon.ts';
import type { CamVec } from './tableau.ts';
import { type Beat, mixMood } from './directed.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import type { Mood } from '../../gfx/renderer.ts';
import { PlaceScene } from './place.ts';
import { FACE, defineKeepsake } from '../../art/places/keepsake.ts';
import { type GroundArt, type GroundView, GROUNDS } from '../../art/places/keepsake_grounds.ts';
import { type LitBy, Sheet } from '../../art/places/keepsake_light.ts';
import { clamp, clamp01, lerp } from '../../core/math.ts';
import { Rng } from '../../core/rng.ts';
import { ACTS, type Hers, type Keep, PLAIN, over } from './keepsake_acts.ts';

// ------------------------------------------------------------------------------------------------ how things are put together

/** Two columns and an origin: where something is, how it is turned, how it is squashed. */
type Mat = Float64Array;
/** out = p, then: go to (x,y), turn, lean, squash, all about the point (px,py) of whatever is being drawn. */
const place = (out: Mat, p: Mat | null, x: number, y: number, rot: number, sx: number, sy: number, skew: number, px: number, py: number): void => {
  const co = Math.cos(rot), si = Math.sin(rot), a = co * sx, b = si * sx, c = (co * skew - si) * sy, d = (co + si * skew) * sy, ex = x + px - a * px - c * py, ey = y + py - b * px - d * py;
  if (!p) {
    out[0] = a; out[1] = b; out[2] = c; out[3] = d; out[4] = ex; out[5] = ey;
    return;
  }
  out[0] = p[0]! * a + p[2]! * b;
  out[1] = p[1]! * a + p[3]! * b;
  out[2] = p[0]! * c + p[2]! * d;
  out[3] = p[1]! * c + p[3]! * d;
  out[4] = p[0]! * ex + p[2]! * ey + p[4]!;
  out[5] = p[1]! * ex + p[3]! * ey + p[5]!;
};

/** One part of a thing. What is set here stays set; what is added with add() is for this frame only, and is how things breathe. */
export class Piece {
  x = 0;
  y = 0;
  rot = 0;
  sx = 1;
  sy = 1;
  skew = 0;
  on = true;
  /** Whether it throws a shadow. */
  casts = true;
  /** 0 for something that stands there; 1 for something lying on the ground; 2 for something that is hardly there at all. */
  kind: 0 | 1 | 2 = 0;
  /** How far it is from having an edge. */
  soft = 0;
  /** How far down its picture it touches the ground, if that is not where the rest of the thing does. */
  sole = NaN;
  /** What it is on, if that is another part. */
  on_: Piece | null = null;
  readonly o: DrawOpts = { a: 1, glow: 0, flash: 0 };
  readonly m: Mat = new Float64Array(6);
  private ix = 0;
  private iy = 0;
  private ir = 0;
  private kx = 1;
  private ky = 1;
  private ik = 0;
  constructor(readonly sprite: string, public px = 0, public py = 0) {}
  add(x: number, y: number, rot = 0, sx = 1, sy = 1, skew = 0): void {
    this.ix += x;
    this.iy += y;
    this.ir += rot;
    this.kx *= sx;
    this.ky *= sy;
    this.ik += skew;
  }
  /** Where the ground is under it. */
  down(): number {
    return this.m[1]! * this.px + this.m[3]! * this.sole + this.m[5]!;
  }
  /** Works out where it is, and forgets what was only for this frame. */
  settle(p: Mat): void {
    place(this.m, this.on_?.m ?? p, this.x + this.ix, this.y + this.iy, this.rot + this.ir, this.sx * this.kx, this.sy * this.ky, this.skew + this.ik, this.px, this.py);
    this.ix = this.iy = this.ir = this.ik = 0;
    this.kx = this.ky = 1;
  }
}

/** How much of a bounce there is to anything: less, for anybody who has asked for less of that. */
let bounce = 1;
/** Springs: everything that stops too suddenly goes on a little. */
class Spring {
  x = 0;
  private v = 0;
  constructor(private readonly k: number, private readonly c: number) {}
  kick(v: number): void {
    this.v += v * bounce;
  }
  step(dt: number): void {
    // (In small steps, for anybody whose frames are long.)
    for (let left = dt; left > 1e-5; left -= 0.012) {
      const h = Math.min(left, 0.012);
      this.v += (-this.k * this.x - this.c * this.v) * h;
      this.x += this.v * h;
    }
    this.x = clamp(this.x, -0.6, 0.6);
  }
}

/** The whole of a thing: it stands on its foot, and is squashed towards it. */
export class Body {
  /** Where its foot is on the ground. */
  X = 0;
  Y = 0;
  /** How far off the ground. */
  lift = 0;
  s = 1;
  rot = 0;
  sx = 1;
  sy = 1;
  skew = 0;
  /** 1, or -1 to be turned about, or anything between on the way. */
  turn = 1;
  on = true;
  a = 1;
  /** The ground under it, for something that is hanging up. */
  floor = NaN;
  readonly parts: Piece[] = [];
  readonly p: Record<string, Piece> = {};
  /** The same, but whatever is carried comes after whatever carries it. */
  order: Piece[] = [];
  readonly m: Mat = new Float64Array(6);
  readonly squash = new Spring(250, 12);
  readonly sway = new Spring(120, 7);
  private ix = 0;
  private iy = 0;
  private ir = 0;
  private kx = 1;
  private ky = 1;
  private ik = 0;
  constructor(public px = 0, public py = 0) {}
  add(x: number, y: number, rot = 0, sx = 1, sy = 1, skew = 0): void {
    this.ix += x;
    this.iy += y;
    this.ir += rot;
    this.kx *= sx;
    this.ky *= sy;
    this.ik += skew;
  }
  settle(dt: number): void {
    this.squash.step(dt);
    this.sway.step(dt);
    const q = this.squash.x;
    place(this.m, null, this.X - this.px + this.ix, this.Y - this.lift - this.py + this.iy, this.rot + this.ir + this.sway.x, this.s * this.sx * this.kx * this.turn * (1 - q * 0.62), this.s * this.sy * this.ky * (1 + q), this.skew + this.ik, this.px, this.py);
    for (const c of this.order) c.settle(this.m);
    this.ix = this.iy = this.ir = this.ik = 0;
    this.kx = this.ky = 1;
  }
  /** Where a point of the picture is in the scene. */
  at(x: number, y: number): [number, number] {
    const m = this.m;
    return [m[0]! * x + m[2]! * y + m[4]!, m[1]! * x + m[3]! * y + m[5]!];
  }
}

/** Something by itself: a button, a tuft of stuffing, a piece of paper. */
export class Loose {
  rot = 0;
  sx: number;
  sy: number;
  skew = 0;
  on = true;
  vx = 0;
  vy = 0;
  vr = 0;
  g = 0;
  drag = 0;
  /** What it lands on, and how much of its fall it gets back. */
  floor = Infinity;
  bounce = 0.42;
  /** Drawn behind everybody. */
  behind = false;
  /** Stood in the light like the rest of them, being as big as they are. */
  lit = false;
  /** Seconds since it was let go, and the most it may last. */
  t = 0;
  life = Infinity;
  /** Goes thin before it goes; and spreads, by this much a second. */
  fade = false;
  grow = 0;
  /** The ground under it, if it is near enough to throw a shadow there; and how much dark it carries about with it. */
  ground = NaN;
  shade = 0;
  readonly o: DrawOpts = { a: 1, glow: 0, flash: 0 };
  constructor(public sprite: string, public x: number, public y: number, s = 1) {
    this.sx = this.sy = s;
  }
  step(dt: number): void {
    this.t += dt;
    if (this.t > this.life) this.on = false;
    if (this.grow) this.sx = this.sy += this.grow * dt;
    if (this.fade) this.o.a = clamp01((this.life - this.t) / Math.min(0.5, this.life * 0.6));
    if (!this.g && !this.vx && !this.vy) return;
    const k = Math.exp(-this.drag * dt);
    this.vy += this.g * dt;
    this.vx *= k;
    this.vy *= k;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += this.vr * dt;
    if (this.y > this.floor && this.vy > 0) {
      this.y = this.floor;
      if (this.vy < 60) {
        this.vx = this.vy = this.vr = this.g = 0;
      } else {
        this.vy *= -this.bounce;
        this.vx *= 0.62;
        this.vr *= 0.5;
      }
    }
  }
}

// ------------------------------------------------------------------------------------------------ her

const S0 = 2, HIGH = 0.77;
/** Pocket, on her own two feet. The parts are the ones every fight uses; only her face is in layers, so that she can look at things. */
export class Her {
  X = 0;
  Y = 0;
  lift = 0;
  /** Leaning, from the feet; and head over heels, about the middle. */
  rot = 0;
  spin = 0;
  sx = 1;
  sy = 1;
  s = S0;
  flip = 1;
  on = true;
  a = 1;
  /** How much of a run she is at, and how far she has run. */
  run = 0;
  walked = 0;
  /** 0 standing, 1 sat down with her legs out. */
  sit = 0;
  /** 0 up, 1 flat on her back. */
  flat = 0;
  /** Where she is looking, -1 to 1 each way. What is asked for, and how far she has got. */
  lookX = 0.4;
  lookY = -0.2;
  /** 0 hanging, 1 straight up. */
  armL = 0;
  armR = 0;
  /** Where the needle is: over her shoulder, in her hand (at `aim`), or somewhere else. */
  needle: 'back' | 'hand' | '' = 'back';
  aim = -0.9;
  /** How full she is. */
  plump = 0;
  /** What she does with herself while she is making up her mind: leans, shifts her feet, holds something up. */
  lean = 0;
  nudge = 0;
  holds = '';
  held = 0;
  /** Her head on one side. */
  tilt = 0;
  /** Turned the other way: all there is to see is hair. */
  away = false;
  /** The part of the thing that is in front of her, if any is. */
  behind = '';
  /** Hearts sewn on since she came in; and whether there is a turn of somebody else's thread round her topknot. */
  hearts = 0;
  ribbon = 0;
  /** For when she has to get into something. 1 is all of her. */
  size = 1;
  readonly squash = new Spring(300, 13);
  readonly sway = new Spring(150, 8);
  readonly m: Mat = new Float64Array(6);
  private readonly q: Mat = new Float64Array(6);
  private readonly hm: Mat = new Float64Array(6);
  readonly o: DrawOpts = { a: 1, flash: 0 };
  private lx = 0.4;
  private ly = -0.2;
  private l = 0;
  private r = 0;
  private f = 1;

  /** Looks at a place in the scene. */
  look(x: number, y: number): void {
    const [hx, hy] = this.head(), dx = x - hx, dy = y - hy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 90);
    this.lookX = (dx / d) * k;
    this.lookY = (dy / d) * k;
    if (Math.abs(dx) > 24) this.flip = dx < 0 ? -1 : 1;
  }
  head(): [number, number] {
    return this.at(0, -19);
  }
  /** Where a point of her is in the scene. */
  at(x: number, y: number): [number, number] {
    const m = this.m;
    return [m[0]! * x + m[2]! * y + m[4]!, m[1]! * x + m[3]! * y + m[5]!];
  }
  settle(dt: number): void {
    this.squash.step(dt);
    this.sway.step(dt);
    const e = 1 - Math.exp(-dt * 11);
    this.lx += (this.lookX - this.lx) * e;
    this.ly += (this.lookY - this.ly) * e;
    // (Any higher and they are behind her hair.)
    this.l += (Math.min(this.armL, HIGH) - this.l) * Math.min(1, dt * 16);
    this.r += (Math.min(this.armR, HIGH) - this.r) * Math.min(1, dt * 16);
    this.f += (this.flip - this.f) * Math.min(1, dt * 18);
    const q = this.squash.x, down = this.flat, puff = 1 + this.plump * 0.15;
    // Flat out, she lies along the ground with her feet where they were.
    place(this.m, null, this.X + this.nudge, this.Y - 24 - this.lift - down * 11 * this.s, this.rot + this.lean + this.sway.x + Math.min(0, this.ly) * 0.055 * Math.sign(this.f || 1) - down * 1.5 * Math.sign(this.f || 1), this.s * this.sx * this.f * (1 - q * 0.6) * puff, this.s * this.sy * (1 + q) * (1 + this.plump * 0.03), 0, 0, 24);
    if (this.spin) {
      // (Everything so far, turned about her middle.)
      const m = this.m, c = Math.cos(this.spin), n = Math.sin(this.spin), [cx, cy] = this.at(0, -2);
      for (const i of [0, 2, 4]) {
        const x = m[i]! - (i === 4 ? cx : 0), y = m[i + 1]! - (i === 4 ? cy : 0);
        m[i] = x * c - y * n + (i === 4 ? cx : 0);
        m[i + 1] = x * n + y * c + (i === 4 ? cy : 0);
      }
    }
  }

  private part(b: Batch, n: string, x: number, y: number, rot = 0, sx = 1, sy = sx, to = this.m, px = 0, py = 0): void {
    place(this.q, to, x, y, rot, sx, sy, 0, px, py);
    const q = this.q;
    b.put(b.atlas.get(n), q[4]!, q[5]!, q[0]!, q[1]!, q[2]!, q[3]!, this.o);
  }
  /** Something on the front of her head, which is round: it goes across, and up, and is seen less of the further round it has got. */
  private feature(b: Batch, n: keyof typeof FACE, yaw: number, up: number): void {
    const [cx, cy] = FACE[n], R = 17, u = cx / R, v = -cy / R, w = Math.sqrt(1 - u * u - v * v), sp = Math.sin(up), cp = Math.cos(up), v1 = v * cp + w * sp, w1 = w * cp - v * sp, u1 = u * Math.cos(yaw) + w1 * Math.sin(yaw);
    this.part(b, `her/${n}`, u1 * R - cx, -v1 * R - cy, 0, Math.sqrt(Math.max(0.06, 1 - u1 * u1) / (1 - u * u)), Math.sqrt(Math.max(0.06, 1 - v1 * v1) / (1 - v * v)), this.hm, cx, cy);
  }
  draw(b: Batch, t: number): void {
    this.o.a = this.a;
    const run = this.run, st = Math.sin(this.walked * 0.092), st2 = Math.cos(this.walked * 0.092), breath = Math.sin(t * 2.4) * (1 - run), bob = Math.abs(st2) * 3.2 * run + breath * 0.5;
    const sit = this.sit, dn = sit * 9, step = (n: number): number => Math.max(0, n) * 4 * run, L = 'dollL/';
    if (sit < 0.5) {
      this.part(b, L + 'leg', -4.6, 12 - step(st), st * 0.75 * run, 1);
      this.part(b, L + 'leg', 4.6, 12 - step(-st), -st * 0.75 * run, 1);
    }
    if (this.needle === 'back' && !this.away) this.part(b, L + 'needle', -10 - sit * 9, 2 - bob + sit * 15, lerp(-2.2 + st * 0.1 * run, -0.12, sit));
    this.part(b, L + 'arm', -10, -5 - bob + dn, 0.32 + st * 0.7 * run + this.l * 2.35 + sit * 0.16 + breath * 0.03, 1, 1 + this.l * 0.36);
    const g = -0.32 - this.r * 2.35, reach = 11 * (1 + this.r * 0.36), gx = 10 - Math.sin(g) * reach, gy = -5 - bob + dn + Math.cos(g) * reach;
    if (this.needle === 'hand') this.part(b, L + 'needle', gx, gy, this.aim);
    this.part(b, L + 'arm', 10, -5 - bob + dn, -0.32 + st * 0.7 * run - this.r * 2.35 - sit * 0.16 - breath * 0.03, 1, 1 + this.r * 0.36);
    if (this.holds && this.held > 0.05) this.part(b, this.holds, gx + 1.5, gy - 3, 0.1, this.held / this.s);
    this.part(b, this.away ? L + 'bodyB' : L + 'body', 0, 4 - bob + dn, st * 0.04 * run, 1 + breath * 0.012, 1 - breath * 0.012);
    if (this.hearts && !this.away) this.part(b, 'keep/heart', 6.2, 9.4 - bob + dn, 0.12, 0.122);
    if (sit >= 0.5) {
      this.part(b, L + 'leg', -6, 19, 0.42, 1, 0.86);
      this.part(b, L + 'leg', 6, 19, -0.42, 1, 0.86);
    }
    // Her head turns the way she is looking, and tips back if that is up: her face goes round to the front of that, and her hair round to the back.
    const hx = this.lx * Math.sign(this.f || 1), hy = this.ly, yaw = hx * 0.6, up = -hy * (hy < 0 ? 0.64 : 0.5), sy = Math.sin(yaw), sp = Math.sin(up), tip = hx * hy * 0.24 + st * 0.05 * run + this.tilt, L1 = this.hm;
    place(L1, this.m, hx * 1.4, -19 - bob * 1.25 + dn + hy * 0.6, tip, 1, 1, 0, 0, 0);
    if (this.away) {
      if (this.needle === 'back') this.part(b, L + 'needle', 2 - sit * 6, 2 - bob + dn, -0.75);
      this.part(b, L + 'knot', 0, -15 - hy * 1.6, tip * 0.4 + breath * 0.03, 1, 1, L1);
      if (this.ribbon) this.part(b, 'keep/turns', 0, -14.4 - hy * 1.6, tip * 0.4 + breath * 0.03, 1, 1, L1);
      this.part(b, L + 'headB', 0, 0, 0, 1, 1, L1);
      return;
    }
    const kx = -sy * 5, ky = -15 + sp * 5.4, kr = tip * 0.4 - yaw * 0.2 + breath * 0.03;
    this.part(b, L + 'knot', kx, ky, kr, 1, 1 - Math.max(0, up) * 0.24, L1);
    if (this.ribbon) this.part(b, 'keep/turns', kx, ky + 0.6, kr, 1, 1, L1);
    this.part(b, 'her/hair', -sy * 3.2, sp * 1.7, 0, 1, 1, L1);
    this.part(b, 'her/face', sy * 2.7, -sp * 1.5, 0, 1 - Math.abs(yaw) * 0.08, 1, L1);
    for (const n of FEATURES) this.feature(b, n, yaw, up);
    this.part(b, 'her/fringe', sy * 5.4, -sp * 4.4, 0, 1 - Math.abs(yaw) * 0.06, 1 - (up > 0 ? up * 0.44 : up * 0.2), L1, 0, -17);
  }
}
const FEATURES = ['cheekL', 'cheekR', 'mouth', 'eyeL', 'eyeR'] as const;

/** What she does while each of the answers is being thought about: her arms, how she leans, where she shifts to, and what she has in her hand. */
const MANNERS: Readonly<Record<Hers, { l?: number; r?: number; lean?: number; x?: number; wag?: number; holds?: string }>> = {
  '': {}, point: { r: 0.68, lean: 0.03, x: 5 }, wave: { r: 0.8, wag: 0.12 }, near: { r: 0.18, l: 0.1, lean: 0.12, x: 14 }, away: { l: 0.2, r: 0.2, lean: -0.1, x: -12 }, up: { l: 0.92, r: 0.92 },
  shrug: { l: 0.4, r: 0.4, wag: 0.04 }, fists: { l: 0.62, r: 0.62, wag: 0.05 }, clap: { l: 0.45, r: 0.45, wag: 0.1 }, pay: { r: 0.56, lean: 0.04, x: 6, holds: 'keep/button0' }, needle: { r: 0.45, lean: 0.03, x: 5 },
};

// ------------------------------------------------------------------------------------------------ the scene

/** What an act has to work with. */
export type Stage = KeepsakeScene;

/** A piece of thread or string, for as long as somebody goes on filling it in. */
export interface Strand {
  pts: number[];
  w: number;
  c: number;
  a: number;
  on: boolean;
}

/** Where on the ground a patch is put. */
const LAID = 238;
const SHADE: DrawOpts = { r: 0.05, g: 0.035, b: 0.09, a: 1 };
/** On the sheet, before anybody has said how dark it is: what has fallen, and what touches. */
const FELL: DrawOpts = { r: 1, g: 0, b: 0, a: 1 }, TOUCH: DrawOpts = { r: 0, g: 1, b: 0, a: 1 };
const HERS: readonly (readonly [string, number, number])[] = [['dollL/leg', -4.6, 12], ['dollL/leg', 4.6, 12], ['dollL/body', 0, 4], ['her/hair', 0, -19], ['dollL/knot', 0, -34]];
export class KeepsakeScene extends PlaceScene {
  readonly it: Body;
  readonly her = new Her();
  readonly rnd: Rng;
  /** Whatever an act wants remembered, by name. Nought until somebody says otherwise. */
  readonly v: Record<string, number> = {};
  /** ...and whatever loose things it wants to be able to find again. */
  readonly q: Record<string, Loose> = {};
  /** How much each of the options is being pointed at, 0 to 1. */
  readonly h = [0, 0, 0];
  /** -1 an hour ago, 0 now, 1 in an hour's time: what the light says. */
  hour = 0;
  /** 1 while nothing has been chosen; less once something is happening and the breathing would get in the way. */
  idle = 1;
  private readonly loose: Loose[] = [];
  private readonly strands: Strand[] = [];
  private readonly keep: Keep;
  private readonly ground: GroundArt;
  private readonly view: GroundView;
  private readonly late: Mood;
  private readonly early: Mood;
  private readonly now: Mood;
  private readonly qm: Mat = new Float64Array(6);
  private readonly hm: Mat = new Float64Array(6);
  private readonly sheet: Sheet;
  private pointed = -1;

  /** `id`: which keepsake (see src/content/text/keepsakes.ts). `place`: whose part of the quilt it is in. `does`: what each choice will do, in the words of that file. */
  constructor(app: App, readonly id: string, place: BiomeId, readonly does: readonly (readonly string[])[], seed: number) {
    const g = GROUNDS[place] ?? GROUNDS['garden']!;
    super(app, g.mood, g.sew, g.rect, [640, 560], 7, g.ppu);
    this.ground = g;
    this.sheet = Sheet.of(app.r.gl);
    this.now = { ...g.mood };
    this.late = { ...g.mood, ...g.late };
    this.early = { ...g.mood, ...g.early };
    this.rnd = new Rng(seed);
    bounce = app.settings.calm ? 0.4 : 1;
    const k = (this.keep = ACTS[id] ?? PLAIN);
    defineKeepsake(app.r.atlas, id, k.s);
    const it = (this.it = new Body(k.foot[0], k.foot[1]));
    it.s = k.s;
    [it.X, it.Y] = k.at;
    it.floor = k.floor ?? NaN;
    for (const n of k.parts) {
      const [px, py] = k.pivots?.[n] ?? k.foot, is = k.again?.[n] ?? n, q = new Piece(is.startsWith('keep/') ? is : `keep/${id}/${is}`, px, py);
      it.parts.push(q);
      it.p[n] = q;
      if (k.hidden?.includes(n)) q.on = false;
      if (k.flat?.includes(n)) q.casts = false;
      if (k.lies?.includes(n)) q.kind = 1;
      if (k.airy?.includes(n)) q.kind = 2;
      if (q.kind) q.casts = false;
    }
    for (const [n, on] of Object.entries(k.rides ?? {})) it.p[n]!.on_ = it.p[on]!;
    for (const [n, y] of Object.entries(k.soles ?? {})) it.p[n]!.sole = y;
    const deep = (q: Piece): number => (q.on_ ? 1 + deep(q.on_) : 0);
    it.order = [...it.parts].sort((a, b) => deep(a) - deep(b));
    [this.her.X, this.her.Y] = k.her ?? [-186, 214];
    this.view = { b: app.r.batch, r: app.r, t: 0, hour: 0, sway: app.settings.calm ? 0.35 : 1, drop: 0, rise: 0 };
    k.set?.(this);
  }

  /** The parts of the thing, by name. */
  get p(): Record<string, Piece> {
    return this.it.p;
  }

  // ---------------------------------------------------------------------------------------------- for the acts

  /** (The stage keeps its own list. One script here may start another, and that one another.) */
  private readonly asides: Beat[] = [];
  protected override also(b: Beat): void {
    this.asides.push(b);
  }
  meanwhile(b: Beat): void {
    this.asides.push(b);
  }
  /** Goes on until there is nobody here. */
  hum(id: string, gain: number): void {
    this.humming = id;
    this.app.audio.loop(id, true, gain);
  }
  private humming = '';
  override dispose(): void {
    super.dispose();
    if (this.humming) this.app.audio.loop(this.humming, false);
    this.sheet.fold();
    this.asides.length = this.loose.length = this.strands.length = 0;
  }
  sfx(id: string, gain = 0.5, rate = 1, delay = 0): void {
    this.app.audio.sfx(id, { gain, rate, delay });
  }
  /** Turns something loose in the scene. */
  put(sprite: string, x: number, y: number, s = 1): Loose {
    const l = new Loose(sprite, x, y, s);
    this.loose.push(l);
    return l;
  }
  /** A small jolt, for anybody who has not asked for there to be none. */
  shakes(k: number): void {
    this.shake = Math.max(this.shake, k);
  }
  thread(w: number, c: number): Strand {
    const s: Strand = { pts: [], w, c, a: 1, on: true };
    this.strands.push(s);
    return s;
  }
  /** Over in an arc to wherever `to` is by the time it gets there. */
  *fly(l: Loose, to: () => readonly [number, number], h: number, sec: number, s1 = 1, spin = 0): Beat {
    const x0 = l.x, y0 = l.y, sx = l.sx, sy = l.sy;
    yield* this.tween(sec, (k) => {
      const [x, y] = to(), e = k * k * (3 - 2 * k), q = 1 + (s1 - 1) * k * k;
      l.x = lerp(x0, x, e);
      l.y = lerp(y0, y, k) - Math.sin(k * Math.PI) * h;
      l.sx = sx * q;
      l.sy = sy * q;
      l.rot += spin * this.dt;
    }, (k) => k);
  }
  /** How big she is, standing that far back. */
  depth(y: number): number {
    return clamp(lerp(0.56, 1, (y - 58) / 156), 0.5, 1.14);
  }
  /** A little cloud of dust, where something has come down. */
  dust(x: number, y: number, n = 4, w = 30): void {
    for (let i = 0; i < n; i++) {
      const l = this.put('keep/puff', x + this.rnd.spread(w * 0.5), y - 3, this.rnd.range(0.5, 0.9));
      l.vx = this.rnd.spread(w * 2.4);
      l.vy = -this.rnd.range(12, 46);
      l.drag = 3.2;
      l.life = this.rnd.range(0.4, 0.7);
      l.fade = true;
    }
  }
  /** Something dropped, or thrown: it falls, bounces and stays where it stops. */
  drop(sprite: string, x: number, y: number, vx: number, vy: number, floor: number, s = 1): Loose {
    const l = this.put(sprite, x, y, s);
    l.vx = vx;
    l.vy = vy;
    l.vr = this.rnd.spread(9);
    l.g = 1100;
    l.floor = floor;
    l.ground = floor + 6 * s;
    return l;
  }

  // ---------------------------------------------------------------------------------------------- what a choice does, for everybody to see

  private chosen = -1;
  private paid = false;
  private showing = 0;

  /** Whatever the choice does, it does now, and it comes from (x,y): a point of the picture, unless it is told otherwise. */
  pay(x?: number, y?: number): void {
    if (this.paid) return;
    this.paid = true;
    const from: readonly [number, number] = x === undefined || y === undefined ? this.it.at(...(this.keep.give ?? this.keep.foot)) : this.it.at(x, y), seen: Record<string, number> = {};
    for (const d of this.does[this.chosen] ?? []) {
      const m = /^(hp|buttons|clock|maxhp)([+-]\d+)$/.exec(d), [k, a] = d.split(':'), kind = m ? m[1]! : k!, n = m ? Number(m[2]) : 0, i = (seen[kind] = (seen[kind] ?? -1) + 1);
      const show = kind === 'hp' ? (n > 0 ? this.stuffing(n, from) : this.seam(-n)) : kind === 'maxhp' ? this.heart() : kind === 'buttons' ? (n > 0 ? this.buttonsIn(n, from) : this.buttonsOut(-n)) : kind === 'clock' ? this.hours(n)
        : kind === 'patch' ? (a === 'random' ? this.patched(from) : a === 'reinforce' ? this.twice() : this.unpatched()) : kind === 'slip' ? this.slip(i, a ?? '') : kind === 'notion' ? this.notion(from) : kind === 'needle' ? this.needle() : kind === 'thread' ? this.reel() : null;
      if (!show) continue;
      this.showing++;
      this.also(this.shown(show));
    }
  }
  private *shown(b: Beat): Beat {
    yield* b;
    this.showing--;
  }

  /** Wadding, going back where it belongs. */
  private *stuffing(n: number, [x, y]: readonly [number, number]): Beat {
    const her = this.her, m = 4 + n * 2;
    for (let i = 0; i < m; i++) this.also(this.tuft(x, y, i * 0.05, 1 / m));
    this.sfx('heal', 0.55, 1.08, 0.36);
    yield* this.wait(0.42 + m * 0.05);
    // A pat, and she is a little fuller than she was.
    her.squash.kick(-2.6);
    this.sfx('heal', 0.7, 0.94);
    yield* this.tween(0.42, (k) => (her.plump = lerp(1, 0.2 + n * 0.05, k)));
  }
  private *tuft(x: number, y: number, late: number, k: number): Beat {
    yield* this.wait(late);
    const l = this.put(`keep/tuft${this.rnd.int(0, 2)}`, x + this.rnd.spread(26), y + this.rnd.spread(16), this.rnd.range(0.85, 1.2)), her = this.her;
    l.rot = this.rnd.angle();
    l.shade = 0.5;
    yield* this.fly(l, () => her.at(-9, 6), this.rnd.range(50, 120), 0.42, 0.5, this.rnd.spread(6));
    l.on = false;
    her.plump = Math.min(1, her.plump + k);
    her.squash.kick(0.6);
  }
  /** A seam goes. */
  private *seam(n: number): Beat {
    const her = this.her, [x, y] = her.at(-9, 4);
    her.squash.kick(3);
    her.sway.kick(-3.4 * her.flip);
    her.o.flash = 0.5;
    her.plump = -0.5;
    this.sfx('hurt', 0.4, 1.06);
    this.shakes(0.22);
    for (let i = 0; i < 4 + n * 2; i++) {
      const l = this.drop(`keep/tuft${i % 3}`, x, y, -her.flip * this.rnd.range(30, 170), -this.rnd.range(90, 300), her.Y + this.rnd.range(-8, 22), this.rnd.range(0.6, 1));
      l.g = 520;
      l.drag = 1.6;
      l.bounce = 0.15;
      l.shade = 0.4;
    }
    yield* this.tween(0.16, (k) => (her.o.flash = 0.5 * (1 - k)));
    yield* this.wait(0.3);
    yield* this.tween(0.4, (k) => (her.plump = lerp(-0.5, -0.12, k)));
  }
  /** Room for one more. */
  private *heart(): Beat {
    const her = this.her, h = this.put('keep/heart', her.X + 6, her.Y - 176 * her.s, 0);
    h.y = Math.max(-215, her.Y - her.lift - 88 * her.s);
    const y0 = h.y, x0 = h.x;
    this.sfx('notion', 0.35, 1.3);
    yield* this.tween(0.26, (k) => (h.sx = h.sy = over(k) * 1.05), (k) => k);
    yield* this.tween(0.16, (k) => (h.y = y0 - k * 9));
    yield* this.tween(0.24, (k) => {
      const [x, y] = her.at(6.2, 9.4), s = lerp(1.05, 0.122 * her.s, k);
      h.x = lerp(x0, x, k);
      h.y = lerp(y0 - 9, y, k);
      h.sx = h.sy = s;
      h.rot = k * 0.12;
    }, (k) => k * k);
    h.on = false;
    her.hearts++;
    her.squash.kick(-2);
    for (let i = 0; i < 3; i++) this.sfx('stitch', 0.55 - i * 0.1, 1 + i * 0.16, i * 0.11);
    yield* this.wait(0.34);
    her.squash.kick(1.4);
  }
  /** Out they come, down they go, and one after another into her pocket. */
  private *buttonsIn(n: number, [x, y]: readonly [number, number]): Beat {
    const her = this.her, m = Math.min(17, 5 + Math.round(n * 0.32)), all: Loose[] = [];
    for (let i = 0; i < m; i++) {
      const l = this.drop(`keep/button${this.rnd.int(0, 7)}`, x + this.rnd.spread(18), y + this.rnd.spread(10), this.rnd.range(-210, 60), -this.rnd.range(170, 400), this.rnd.range(186, 248), this.rnd.range(0.85, 1.12));
      if (this.choc) l.sprite = `keep/${this.choc}`;
      all.push(l);
      if (i % 3 === 0) this.sfx('button', 0.4, 0.9 + this.rnd.next() * 0.3, 0.3 + i * 0.03);
      if (i % 4 === 3) yield;
    }
    yield* this.wait(0.55);
    for (const [i, l] of all.entries()) {
      l.g = l.vx = l.vy = 0;
      l.ground = NaN;
      this.also(this.pocketed(l, i));
      yield* this.wait(0.4 / m);
    }
    yield* this.wait(0.24);
    her.squash.kick(-1.2);
  }
  /** Sprite to use instead of buttons: they are not always what they seem. */
  choc = '';
  private *pocketed(l: Loose, i: number): Beat {
    yield* this.fly(l, () => this.her.at(6, 6), 46, 0.22, 0.4, 14);
    l.on = false;
    this.her.squash.kick(0.35);
    this.sfx('button', 0.45, 0.86 + i * 0.05);
  }
  /** And out of it again. */
  private *buttonsOut(n: number): Beat {
    const her = this.her, m = Math.min(14, 5 + Math.round(n * 0.3));
    for (let i = 0; i < m; i++) {
      const [x, y] = her.at(6, 6), d = i % 2 ? 1 : -1, l = this.drop(`keep/button${this.rnd.int(0, 7)}`, x, y, d * this.rnd.range(60, 260), -this.rnd.range(120, 330), this.rnd.range(196, 250), 1);
      l.life = this.rnd.range(1.6, 3.2);
      l.fade = true;
      her.squash.kick(0.5);
      if (i % 2 === 0) this.sfx('button', 0.45, 1.2 - i * 0.03);
      yield* this.wait(0.045);
    }
    yield* this.wait(0.35);
  }
  /** What she paid, thrown to (x,y) in the scene. */
  *spend(n: number, x: number, y: number, gone = true): Beat {
    const m = Math.min(9, n);
    this.her.armR = 0.8;
    for (let i = 0; i < m; i++) {
      this.also(this.spent(i, x + this.rnd.spread(16), y + this.rnd.spread(6), gone));
      yield* this.wait(0.035);
    }
    yield* this.wait(0.26);
    this.her.armR = 0;
  }
  private *spent(i: number, x: number, y: number, gone: boolean): Beat {
    const [x0, y0] = this.her.at(12, 4), l = this.put(`keep/button${this.rnd.int(0, 7)}`, x0, y0, 1);
    yield* this.fly(l, () => [x, y], 70, 0.3, 0.9, 12);
    this.sfx('button', 0.4, 0.8 + i * 0.06);
    if (gone) l.on = false;
  }
  /** The light goes on without you, or comes back for you. */
  private *hours(min: number): Beat {
    const a = this.hour, b = clamp(a + min / 60, -1, 1), sec = 0.62 + Math.abs(min) / 90;
    let tick = 0;
    yield* this.tween(sec, (k) => {
      this.hour = lerp(a, b, k);
      if (k * (3 + Math.abs(min) / 8) > tick) this.sfx('clock', 0.9, (min > 0 ? 1 : 1.25) + (tick++ % 2) * 0.12);
    }, (k) => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2));
  }

  private patch(which: number, x = this.her.X + 84, y = LAID): { l: Loose; sides: Loose[] } {
    const l = this.put(`keep/square${which}`, x, y, 1), sides: Loose[] = [];
    l.behind = true;
    return { l, sides };
  }
  /** Flat on the ground, as patches are. */
  private lay(l: Loose, k = 1): void {
    l.sx = 1.25 * k;
    l.sy = 0.66 * k;
    l.skew = -0.42;
    l.rot = 0;
  }
  private *sew(l: Loose, name: string, gain = 0.5): Beat {
    for (let i = 0; i < 4; i++) {
      const q = this.put(`keep/${name}${i}`, l.x, l.y);
      q.behind = true;
      this.lay(q, 1.35);
      this.also(this.tween(0.12, (k) => this.lay(q, lerp(1.35, 1, k))));
      this.sfx('stitch', gain, 0.94 + i * 0.09);
      yield* this.wait(0.085);
    }
    l.o.flash = 0.35;
    yield* this.tween(0.2, (k) => (l.o.flash = 0.35 * (1 - k)));
  }
  /** One more square: over it comes, and down it goes, and she sews it on. */
  private *patched([x, y]: readonly [number, number]): Beat {
    const { l } = this.patch(this.rnd.int(0, 3), x, y), tx = this.her.X + 84, x0 = l.x, y0 = l.y;
    l.behind = false;
    this.sfx('flutter', 0.6, 0.8);
    yield* this.tween(0.6, (k) => {
      const f = Math.cos(k * Math.PI * 3);
      l.x = lerp(x0, tx, k);
      l.y = lerp(y0, LAID, k * k) - Math.sin(k * Math.PI) * 90;
      l.sx = 1.25 * (0.25 + 0.75 * Math.abs(f));
      l.sy = lerp(1.1, 0.66, k);
      l.skew = -0.42 * k;
      l.rot = (1 - k) * 0.7;
    }, (k) => k);
    l.behind = true;
    this.lay(l);
    this.dust(tx, LAID + 10, 3, 50);
    this.sfx('lunge_end', 0.6);
    this.her.look(tx, LAID);
    yield* this.sew(l, 'side');
  }
  /** One she has already, gone over again. */
  private *twice(): Beat {
    const { l } = this.patch(this.rnd.int(0, 3)), her = this.her;
    const sides = [0, 1, 2, 3].map((i) => { const q = this.put(`keep/side${i}`, l.x, l.y); q.behind = true; return q; });
    yield* this.tween(0.2, (k) => { for (const q of [l, ...sides]) this.lay(q, over(k)); }, (k) => k);
    her.look(l.x, l.y);
    yield* this.wait(0.06);
    yield* this.sew(l, 'twice', 0.65);
    this.sfx('mend', 0.35, 1.3);
    her.squash.kick(1);
  }
  /** And one she has not. */
  private *unpatched(): Beat {
    const { l } = this.patch(this.rnd.int(0, 3)), her = this.her, x0 = l.x, y0 = l.y;
    const sides = [0, 1, 2, 3].map((i) => { const q = this.put(`keep/side${i}`, l.x, l.y); q.behind = true; return q; });
    yield* this.tween(0.16, (k) => { for (const q of [l, ...sides]) this.lay(q, over(k)); }, (k) => k);
    her.look(x0, y0);
    for (const [i, q] of sides.entries()) {
      q.vx = this.rnd.spread(120);
      q.vy = -this.rnd.range(120, 220);
      q.vr = this.rnd.spread(8);
      q.g = 700;
      q.life = 0.5;
      q.fade = true;
      this.sfx('snip', 0.4, 1 + i * 0.1);
      yield* this.wait(0.07);
    }
    l.behind = false;
    this.sfx('flutter', 0.7, 0.7);
    her.armR = 0.8;
    yield* this.tween(0.75, (k) => {
      l.x = x0 + k * k * 460;
      l.y = y0 - k * 120 - k * k * 210;
      l.sx = 1.25 * Math.cos(k * 11) * (1 - k * 0.4);
      l.sy = lerp(0.66, 1, Math.min(1, k * 3)) * (1 - k * 0.4);
      l.rot = k * 2.4;
      l.o.a = Math.min(1, (1 - k) * 3);
      her.look(l.x, l.y);
    }, (k) => k);
    l.on = false;
    her.armR = 0;
  }
  /** A paper pattern, sailing down from nowhere in particular. */
  private *slip(i: number, which: string): Beat {
    yield* this.wait(i * 0.17);
    const her = this.her, l = this.put(`keep/slip.${which === 'random' ? '' : FIGURES.has(which) ? which : ''}`, her.X + 96 + i * 34 + this.rnd.spread(20), -330, 0.86), x0 = l.x, d = this.rnd.chance(0.5) ? 1 : -1, w = this.rnd.range(34, 52);
    this.sfx('ui.page', 0.5, 0.9 + i * 0.08);
    const y1 = her.Y - 74 * her.s;
    yield* this.tween(0.74, (k) => {
      const q = k * 5.2 + i;
      l.x = lerp(x0, her.X + 24, k * k) + Math.sin(q) * w * d * (1 - k * 0.6);
      l.y = lerp(-330, y1, k) + Math.cos(q * 2) * 9;
      l.rot = Math.cos(q) * 0.5 * d * (1 - k * 0.5);
      l.skew = Math.sin(q) * 0.25 * d;
      if (i === 0) her.look(l.x, l.y);
    }, (k) => k);
    her.armR = 0.75;
    // Folded in four, and away.
    yield* this.tween(0.12, (k) => (l.sx = 0.86 * (1 - k * 0.5)));
    yield* this.fly(l, () => her.at(6, 6), 0, 0.18, 0.3);
    l.on = false;
    her.armR = 0;
    her.squash.kick(0.8);
    this.sfx('ui.page', 0.45, 1.3);
  }
  private *notion([x, y]: readonly [number, number]): Beat {
    const her = this.her, l = this.put('keep/twist', x, y, 0.2);
    this.also(this.tween(0.16, (k) => (l.sx = l.sy = lerp(0.2, 1, over(k))), (k) => k));
    yield* this.fly(l, () => [her.X + 66, 232], 96, 0.42, 1, 6);
    this.dust(l.x, 246, 2, 20);
    this.sfx('lunge_end', 0.6, 1.2);
    l.rot = 0;
    yield* this.tween(0.12, (k) => (l.sy = l.sx * (1 - Math.sin(k * Math.PI) * 0.3)));
    yield* this.fly(l, () => her.at(6, 6), 60, 0.26, 0.35, -8);
    l.on = false;
    her.squash.kick(-1.4);
    this.sfx('notion', 0.8);
  }
  /** Hers goes one way, and one that nobody came for comes the other. */
  private *needle(): Beat {
    const her = this.her, [x, y] = her.at(-10, -6), old = this.put('dollL/needle', x, y, her.s);
    her.needle = '';
    old.rot = -2.2;
    old.vx = -190;
    old.vy = -420;
    old.vr = -13;
    old.g = 900;
    old.life = 0.9;
    old.fade = true;
    this.sfx('swipe', 0.35, 1.3);
    const n = this.put('dollL/needle', her.X + 74, -330, her.s * 1.04), y1 = her.Y + 14 - 40 * her.s;
    n.rot = Math.PI / 2;
    n.o.r = 1.12;
    n.o.g = 1.05;
    n.o.b = 0.86;
    yield* this.wait(0.12);
    her.look(n.x, -200);
    yield* this.tween(0.24, (k) => (n.y = lerp(-330, y1, k)), (k) => k * k);
    this.sfx('twang', 0.55, 1.2);
    this.dust(n.x, her.Y + 8, 3, 24);
    yield* this.tween(0.3, (k) => (n.rot = Math.PI / 2 + Math.sin(k * 26) * 0.16 * (1 - k)), (k) => k);
    her.armR = 0.4;
    her.look(n.x, n.y);
    yield* this.fly(n, () => her.at(-10, 2), 40, 0.2, 1, -18);
    n.on = false;
    her.needle = 'back';
    her.armR = 0;
    her.squash.kick(1.2);
  }
  /** They were out. They had this. */
  private *reel(): Beat {
    const her = this.her, l = this.put('keep/reel', 420, 232, 1.05), s = this.thread(2.6, 0x3f8f86);
    l.ground = 256;
    this.sfx('hoof', 0.3, 1.2);
    yield* this.tween(0.6, (k) => {
      l.x = lerp(420, her.X + 118, k);
      l.y = 232 - Math.abs(Math.sin(k * 9)) * 14 * (1 - k);
      l.rot = (1 - k) * -9;
    });
    // The end of it finds the end of her.
    let t = 0;
    yield* this.tween(0.55, (k) => {
      t += this.dt;
      const [x1, y1] = her.at(0, -35), n = 22, turns = k * 3.4;
      s.pts.length = 0;
      for (let i = 0; i <= n; i++) {
        const u = i / n, q = Math.min(1, k * 2.2), v = Math.min(u, q);
        let x = lerp(l.x - 14, x1, v), y = lerp(l.y, y1, v) + Math.sin(v * Math.PI) * 30 + Math.sin(v * 9 + t * 9) * 5;
        if (u > 0.72 && q >= 1) {
          const a = (u - 0.72) / 0.28 * turns * Math.PI * 2;
          x = x1 + Math.cos(a) * 15;
          y = y1 + Math.sin(a) * 6 + (u - 0.86) * 18;
        }
        s.pts.push(x, y);
      }
      l.rot = Math.sin(t * 24) * 0.05;
    }, (k) => k);
    this.sfx('taut', 0.4, 1.3);
    her.squash.kick(1.6);
    her.ribbon = 1;
    yield* this.tween(0.16, (k) => (s.a = 1 - k));
    s.on = false;
  }

  // ---------------------------------------------------------------------------------------------- every frame

  protected override step(dt: number): void {
    // Whatever is being pointed at, she looks that way at once, and it notices.
    if (this.at !== this.pointed) {
      this.pointed = this.at;
      if (this.at >= 0 && this.idle > 0.5) {
        const p = this.keep.look?.[this.at], her = this.her;
        if (p) her.look(...this.it.at(p[0], p[1]));
        this.mull = 0;
        this.next = this.rnd.range(2, 3.4);
        her.sit = 0;
        her.squash.kick(0.8);
        this.it.squash.kick(0.45);
        this.sfx('ui.move', 0.25, 0.8);
      }
    }
    for (let i = 0; i < this.asides.length; i++) if (this.asides[i]!.next().done) this.asides.splice(i--, 1);
    // (With a spring in it: a little too far, and back to where it is going to stay.)
    for (let i = 0; i < 3; i++) for (let left = dt; left > 1e-5; left -= 0.016) {
      const d = Math.min(left, 0.016);
      this.hv[i]! += (((this.at === i && this.idle > 0.5 ? 1.7 : 0) - this.h[i]!) * 190 - this.hv[i]! * 17) * d;
      this.h[i]! += this.hv[i]! * d;
    }
    this.wonder(dt);
    this.manners();
    let n = 0;
    for (const l of this.loose) {
      l.step(dt);
      if (l.on) this.loose[n++] = l;
    }
    this.loose.length = n;
  }
  /** How long she has been thinking about it, and when she is next going to look at something else. */
  private mull = -1;
  private next = 0;
  /** Left to herself she has a good look at it, a bit at a time; then she looks at you; and if that does no good either, she sits down. */
  private wonder(dt: number): void {
    const her = this.her, k = this.keep;
    if (this.mull < 0 || this.idle < 1 || this.chosen >= 0) return;
    const was = this.mull, all = k.look ?? [], here = this.at >= 0 ? all[this.at] : k.see;
    this.mull += dt;
    this.next -= dt;
    const you = this.mull > 8.2 && this.mull < 9.7;
    her.tilt += ((you ? 0.12 : 0) - her.tilt) * Math.min(1, dt * 7);
    if (you) {
      her.lookX = 0;
      her.lookY = 0.12;
      this.next = 0;
    } else if (this.next <= 0) {
      this.next = this.rnd.range(1.5, 3);
      // (Mostly at whatever is being talked about; and then at some other bit of it, to be sure.)
      const p = this.rnd.chance(0.58) ? here : this.rnd.pick(all.length ? all : [[0, 0] as const]);
      if (p && !her.away) her.look(...this.it.at(p[0] + this.rnd.spread(7), p[1] + this.rnd.spread(7)));
      if (this.rnd.chance(0.5)) her.sway.kick(this.rnd.spread(0.34));
    }
    if (was < 14.5 && this.mull >= 14.5 && !her.sit) {
      her.sit = 1;
      her.squash.kick(-2.2);
      this.sfx('lunge_end', 0.35, 0.9);
    }
  }
  private readonly hv = [0, 0, 0];
  private manners(): void {
    const her = this.her;
    let l = 0, r = 0, lean = 0, x = 0, held = 0;
    for (let i = 0; i < 3; i++) {
      const k = clamp(this.h[i]!, 0, 1.2), m = MANNERS[this.keep.hers?.[i] ?? ''], w = (m.wag ?? 0) * Math.sin(this.t * 9);
      l += k * ((m.l ?? 0) + (m.l ? w : 0));
      r += k * ((m.r ?? 0) + w);
      lean += k * (m.lean ?? 0);
      x += k * (m.x ?? 0);
      if (m.holds) { her.holds = m.holds; held += k; }
    }
    her.lean = lean * Math.sign(this.it.X - her.X || 1);
    her.nudge = x * Math.sign(this.it.X - her.X || 1);
    her.held = held;
    // Her arms are her own again as soon as she has decided.
    if (this.idle < 1 || this.chosen >= 0) return;
    const w = her.sit ? 0.3 : 1;
    her.armL = l * w;
    her.armR = r * w;
    if (this.at >= 0) her.needle = this.keep.hers?.[this.at] === 'needle' ? 'hand' : 'back';
  }
  /** What it does with the whole of itself when one of the answers is being thought about. */
  private tell(): void {
    const it = this.it, t = this.t;
    for (let i = 0; i < 3; i++) {
      const k = this.h[i]!, how = this.keep.tell?.[i];
      if (k < 0.01 || !how) continue;
      if (how === 'perk') it.add(0, 0, 0, 1 - 0.035 * k, 1 + 0.065 * k + Math.sin(t * 8) * 0.012 * k);
      else if (how === 'lean') it.add(0, 0, -0.07 * k * Math.sign(it.X - this.her.X || 1), 1, 1 + 0.02 * k);
      else if (how === 'shy') it.add(7 * k, 0, 0.06 * k * Math.sign(it.X - this.her.X || 1), 1, 1 - 0.035 * k);
      else if (how === 'droop') it.add(0, 0, 0, 1 + 0.03 * k, 1 - 0.075 * k);
      else if (how === 'jig') it.add(0, 0, Math.sin(t * 13) * 0.018 * k, 1, 1 + Math.abs(Math.sin(t * 6.5)) * 0.03 * k);
      else if (how === 'swell') it.add(0, 0, 0, 1 + 0.05 * k, 1 + 0.05 * k);
    }
  }

  /** How far down the scene a picture comes. */
  private lowest(sprite: string, m: Mat): number {
    const q = this.app.r.atlas.get(sprite);
    return m[5]! + Math.max(m[1]! * q.x0, m[1]! * q.x1) + Math.max(m[3]! * q.y0, m[3]! * q.y1);
  }
  private sun: readonly [number, number] = [0, 0];
  /** Along the ground, away from the light. */
  private cast(sprite: string, m: Mat, x: number, ground: number, a: number, blur: number): void {
    const dx = x - this.sun[0], dy = ground - this.sun[1], d = Math.hypot(dx, dy) || 1, k = this.ground.long * (1 + Math.max(0, this.hour) * 0.4), ux = (dx / d) * k, uy = (dy / d) * k, q = this.qm;
    // Up becomes along.
    q[0] = m[0]! - ux * m[1]!;
    q[1] = -uy * m[1]!;
    q[2] = m[2]! - ux * m[3]!;
    q[3] = -uy * m[3]!;
    q[4] = m[4]! - ux * m[5]! + ground * ux;
    q[5] = -uy * m[5]! + ground + ground * uy;
    this.fell(sprite, q, a, blur);
  }
  private fell(sprite: string, q: Mat, a: number, blur: number): void {
    const b = this.app.r.batch;
    FELL.a = a;
    this.round(sprite, q);
    b.put(b.atlas.get(sprite), q[4]!, q[5]!, q[0]!, q[1]!, q[2]!, q[3]!, FELL, 1, blur);
  }
  /** Squashed flat, where it touches. */
  private under(sprite: string, m: Mat, ground: number, a: number): void {
    const b = this.app.r.batch, k = 0.06, q = this.qm;
    q[0] = m[0]!;
    q[1] = m[1]! * k;
    q[2] = m[2]!;
    q[3] = m[3]! * k;
    q[4] = m[4]! + 2;
    q[5] = ground + (m[5]! - ground) * k;
    this.round(sprite, q);
    TOUCH.a = a;
    b.put(b.atlas.get(sprite), q[4], q[5], q[0], q[1], q[2], q[3], TOUCH, 1, 0.8);
  }
  private foot(x: number, y: number, w: number, h: number, a: number): void {
    TOUCH.a = a;
    TOUCH.sx = w;
    TOUCH.sy = h;
    const b = this.app.r.batch, s = b.atlas.get('blob');
    this.sheet.round(x, y, w * 21, h * 13);
    b.put(s, x, y, w, 0, 0, h, TOUCH, 1, 1);
  }
  private shadows(b: Batch, cv: CamVec, dark: number): void {
    const it = this.it, her = this.her, wall = !!this.keep.wall, has = it.on && it.a > 0.05, y = it.floor === it.floor ? it.floor : it.Y;
    b.flush(cv);
    if (has && wall) {
      // (On the wall, it falls on the wall.)
      this.sheet.open(this.app.r);
      for (const p of it.parts) if (p.on && p.casts) {
        this.qm.set(p.m);
        this.qm[4]! += 15 + this.hour * 6;
        this.qm[5]! += 17;
        this.fell(p.sprite, this.qm, it.a * (p.o.a ?? 1), 1);
      }
      b.flush(cv);
      this.sheet.shade(this.app.r, cv, 0, 5, 0, 0.46);
    }
    this.sheet.open(this.app.r);
    if (has && !wall) for (const p of it.parts) {
      if (!p.on || !p.casts) continue;
      const g = p.sole === p.sole ? p.down() : y, a = it.a * (p.o.a ?? 1), up = g - this.lowest(p.sprite, p.m);
      this.cast(p.sprite, p.m, it.X, g, a, clamp(up / 60, 0.3, 2.4));
    }
    if (her.on && !her.behind) for (const [n, x, py] of HERS) {
      place(this.hm, her.m, x, py + her.sit * 9, 0, 1, 1, 0, 0, 0);
      this.cast(n, this.hm, her.X, her.Y, her.a, 0.4 + her.lift / 70);
    }
    // ...and the dark just underneath, which is what makes anything stand anywhere
    if (has && !wall) {
      const k = it.a * (1 - clamp(it.lift / 70, 0, 0.92));
      if (!this.keep.feet) for (const p of it.parts) {
        if (!p.on || !p.casts) continue;
        const g = p.sole === p.sole ? p.down() : y;
        if (g - this.lowest(p.sprite, p.m) < 14) this.under(p.sprite, p.m, g + 1, k * (p.o.a ?? 1));
      }
      for (const [x, w] of this.keep.feet ?? []) this.foot(it.m[0]! * x + it.m[2]! * it.py + it.m[4]! + 2, y + 1, (w * it.s) / 11, 0.4, k);
    }
    if (her.on && !her.behind) this.foot(her.X + 2, her.Y + 1, 0.86 * her.s * (1 + her.flat) * (1 - clamp(her.lift / 200, 0, 0.6)), 0.3 * her.s, her.a * (1 - clamp(her.lift / 120, 0, 0.85)));
    b.flush(cv);
    this.sheet.shade(this.app.r, cv, Math.min(has && !wall ? y : her.Y, her.Y), 0.9, 0.045, dark);
  }

  protected paint(b: Batch, rb: Ribbons, cv: CamVec): void {
    const v = this.view, it = this.it, her = this.her, dark = 0.5 * clamp01(1 - this.hour * 0.4);
    v.t = this.t;
    v.hour = this.hour;
    v.drop = Math.max(0, this.cam.y + this.app.r.viewH / 2 / this.cam.zoom - 292);
    v.rise = -292 - (this.cam.y - this.app.r.viewH / 2 / this.cam.zoom);
    this.sun = this.ground.sun(this.hour);
    if (this.idle > 0.3) this.tell();
    this.keep.live(this);
    it.settle(this.dt);
    her.s = S0 * this.depth(her.Y) * her.size;
    her.settle(this.dt);
    // (What lies on the floor has the same light on it as the floor has, and the same dark. What is on the wall has neither.)
    const flat = it.on && !!this.keep.lies, up = this.keep.under !== undefined;
    if (flat && !up) this.laid(b, cv, this.ground.by(this.hour));
    this.ground.under(v);
    const by = this.ground.by(this.hour), all = it.parts.length, mid = her.on && her.behind && it.on ? it.parts.indexOf(it.p[her.behind]!) : -1;
    this.keep.behind?.(this, b);
    if (flat && up) this.laid(b, cv, by);
    // shadows first, so that nobody's falls on anybody; and all on the one sheet, so that two together are no darker than one
    this.shadows(b, cv, dark);
    for (const l of this.loose) if (l.behind) (l.lit ? this.big(b, cv, by, l) : this.one(b, l));
    if (it.on) this.stand(b, cv, by, 0, mid < 0 ? all : mid);
    if (mid >= 0) {
      this.herself(b, cv, by);
      this.stand(b, cv, by, mid, all);
    }
    this.keep.over?.(this, b, rb, cv);
    if (it.on && this.keep.airy) for (const p of it.parts) if (p.on && p.kind === 2) this.show1(b, p, p.soft);
    if (her.on && mid < 0) this.herself(b, cv, by);
    for (const l of this.loose) if (!l.behind) (l.lit ? this.big(b, cv, by, l) : this.one(b, l));
    let n = 0;
    for (const s of this.strands) if (s.on) this.strands[n++] = s;
    this.strands.length = n;
    if (n) {
      b.flush(cv);
      for (const s of this.strands) this.string(rb, s.pts, s.w, s.c, s.a);
      rb.flush(cv);
    }
    this.ground.over(v);
  }
  /** Where on the sheet something has been put. */
  private round(sprite: string, m: Mat): void {
    const q = this.app.r.atlas.get(sprite), x = (q.x0 + q.x1) / 2, y = (q.y0 + q.y1) / 2, w = (q.x1 - q.x0) / 2, h = (q.y1 - q.y0) / 2;
    this.sheet.round(m[0]! * x + m[2]! * y + m[4]!, m[1]! * x + m[3]! * y + m[5]!, Math.abs(m[0]!) * w + Math.abs(m[2]!) * h, Math.abs(m[1]!) * w + Math.abs(m[3]!) * h);
  }
  private show1(b: Batch, p: Piece, blur = 0): void {
    const m = p.m, a = p.o.a ?? 1;
    p.o.a = a * this.it.a;
    b.put(b.atlas.get(p.sprite), m[4]!, m[5]!, m[0]!, m[1]!, m[2]!, m[3]!, p.o, 0, blur);
    p.o.a = a;
  }
  /** Some of the parts of the thing, put together and stood in the light as one. */
  private stand(b: Batch, cv: CamVec, by: LitBy, from: number, to: number): void {
    const it = this.it, sheet = this.sheet, k = this.keep;
    b.flush(cv);
    sheet.open(this.app.r);
    for (let i = from; i < to; i++) {
      const p = it.parts[i]!;
      if (!p.on || p.kind) continue;
      this.round(p.sprite, p.m);
      this.show1(b, p);
    }
    b.flush(cv);
    if (k.pool) {
      const [x, y] = [it.p.puddle!.m[4]!, it.p.puddle!.m[5]!];
      sheet.mirror(this.app.r, cv, x, y, k.pool[0], k.pool[1], it.at(it.px, k.pool[2])[1], this.t, 0.8 * it.a);
    }
    sheet.close(this.app.r, cv, by, k.wall || k.pool || it.floor === it.floor ? NaN : it.Y, clamp(sheet.wide * 0.42, 24, 150), it.a, 0, k.lit ?? (k.wall ? 0.3 : 1));
  }
  /** What is lying about underneath it. It has an edge to it, but only just. */
  private laid(b: Batch, cv: CamVec, by: LitBy): void {
    const it = this.it, sheet = this.sheet;
    for (const p of it.parts) if (p.on && p.kind === 1 && !this.keep.pool) {
      const m = p.m;
      SHADE.a = 0.5 * it.a * (p.o.a ?? 1);
      b.put(b.atlas.get(p.sprite), m[4]! + 4, m[5]! + 4, m[0]!, m[1]!, m[2]!, m[3]!, SHADE, 1, 1.6);
    }
    b.flush(cv);
    sheet.open(this.app.r);
    for (const p of it.parts) if (p.on && p.kind === 1) {
      this.round(p.sprite, p.m);
      this.show1(b, p);
    }
    b.flush(cv);
    if (this.keep.under === undefined) sheet.close(this.app.r, cv, by, NaN, clamp(sheet.wide * 0.6, 24, 260), it.a, 1, 0.5);
    else sheet.close(this.app.r, cv, by, NaN, clamp(sheet.wide * 0.6, 24, 260), it.a, 0.3, this.keep.under);
  }
  private herself(b: Batch, cv: CamVec, by: LitBy): void {
    const her = this.her, sheet = this.sheet, [x, y] = her.at(0, -8);
    b.flush(cv);
    sheet.open(this.app.r);
    // (As far as the point of the needle, and a bit over, for when she is stretched.)
    sheet.round(x, y, 80 * her.s * Math.max(1, Math.abs(her.sx), her.sy));
    her.draw(b, this.t);
    b.flush(cv);
    sheet.close(this.app.r, cv, by, her.behind || her.lift > 1 ? NaN : her.Y, 17 * her.s, her.a, 0.62);
  }
  /** String, with its own shadow under it. */
  string(rb: Ribbons, pts: readonly number[], w: number, c: number, a = 1): void {
    if (pts.length < 4) return;
    rb.strandShadow(pts, pts.length / 2, w, 3, 5, 0.32 * a);
    rb.strand(pts, pts.length / 2, w, c, a);
  }
  private big(b: Batch, cv: CamVec, by: LitBy, l: Loose): void {
    const q = b.atlas.get(l.sprite), r = Math.max(Math.hypot(q.x0, q.y0), Math.hypot(q.x1, q.y1), Math.hypot(q.x0, q.y1), Math.hypot(q.x1, q.y0)) * Math.max(Math.abs(l.sx), Math.abs(l.sy));
    if (l.shade || l.ground === l.ground) this.shaded(b, l);
    b.flush(cv);
    this.sheet.open(this.app.r);
    this.sheet.round(l.x, l.y, r);
    this.plain(b, l);
    b.flush(cv);
    this.sheet.close(this.app.r, cv, by, NaN, clamp(r * 0.7, 14, 90), l.o.a ?? 1, 0.2);
  }
  private one(b: Batch, l: Loose): void {
    if (l.shade || l.ground === l.ground) this.shaded(b, l);
    this.plain(b, l);
  }
  private plain(b: Batch, l: Loose): void {
    const c = Math.cos(l.rot), n = Math.sin(l.rot);
    b.put(b.atlas.get(l.sprite), l.x, l.y, c * l.sx, n * l.sx, (c * l.skew - n) * l.sy, (c + n * l.skew) * l.sy, l.o);
  }
  private shaded(b: Batch, l: Loose): void {
    const c = Math.cos(l.rot), n = Math.sin(l.rot);
    if (l.shade) {
      // (A little dark of its own, so that white can be seen on white.)
      SHADE.a = l.shade * (l.o.a ?? 1);
      b.put(b.atlas.get(l.sprite), l.x + 3, l.y + 6, c * l.sx, n * l.sx, -n * l.sy, c * l.sy, SHADE, 1, 2);
    }
    if (l.ground === l.ground) {
      SHADE.a = 0.34 * (l.o.a ?? 1);
      b.put(b.atlas.get(l.sprite), l.x + (l.ground - l.y) * 0.4 + 3, l.ground + 2, c * l.sx, n * l.sx * 0.5, -n * l.sy, c * l.sy * 0.5, SHADE, 1, 2);
    }
  }

  /** What hour the light has been mixed for. */
  private lit = NaN;
  protected lamps(): void {
    this.ground.lamps(this.view);
    this.keep.lamps?.(this, this.app.r);
    // Whatever is being thought about gets a little more of the light than the rest.
    for (let i = 0; i < 3; i++) {
      const k = this.h[i]! * this.idle, p = this.keep.look?.[i];
      if (k < 0.02 || !p) continue;
      const [x, y] = this.it.at(p[0], p[1]);
      this.app.r.light(x - 14, y - 10, 46, 116, 0xffdca4, 0.92 * k);
    }
    if (this.lit !== this.hour) {
      this.lit = this.hour;
      this.mood = this.hour >= 0 ? mixMood(this.now, this.late, clamp01(this.hour)) : mixMood(this.now, this.early, clamp01(-this.hour));
    }
    this.app.r.mood = this.mood;
  }

  /** Whoever has read what it says and put the card away has seen enough, and the rest of it can hurry up. */
  private read = 0;
  override update(dt: number): void {
    if (this.chosen >= 0) this.read = this.app.ui.modal ? 1 : this.read ? 2 : 0;
    super.update(this.read === 2 ? dt * 3 : dt);
  }

  // ---------------------------------------------------------------------------------------------- coming in, and what comes of it

  protected override *enter(): Beat {
    // (From out of the picture, however wide it is.)
    const q = this.her, x = q.X, x0 = Math.min(x - 150, this.cam.x - this.app.r.viewW / 2 / this.cam.zoom - 46);
    q.X = x0;
    q.lookX = 1;
    q.lookY = 0;
    yield* this.tween(0.72, (k) => {
      const was = q.X;
      q.X = lerp(x0, x, k);
      q.walked += Math.abs(q.X - was) * 1.05;
      q.run = Math.min(1, (1 - k) * 5) * 0.8;
    }, (k) => 1 - (1 - k) ** 1.6);
    q.run = 0;
    q.squash.kick(-1.4);
    // And she looks at the bottom of it, and up, and up.
    q.look(this.it.X, Math.min(q.Y + 6, this.it.Y));
    this.it.squash.kick(0.9);
    yield* this.wait(0.12);
    q.look(...(this.keep.see ? this.it.at(...this.keep.see) : ([this.it.X, this.it.Y - 150] as const)));
    this.mull = 0;
    this.next = 2.4;
    yield* this.wait(0.14);
  }

  protected *react(i: number): Beat {
    const act = this.keep.acts[i];
    if (i < 0) return yield* this.wait(0.3);
    this.chosen = i;
    const her = this.her;
    if (her.sit) {
      her.sit = 0;
      her.squash.kick(2.2);
    }
    her.tilt = her.armL = her.armR = 0;
    her.needle = 'back';
    this.also(this.tween(0.2, (k) => (this.idle = 1 - k * 0.85)));
    if (act) yield* act(this);
    this.pay();
    yield* this.until(() => this.showing === 0, 2.2);
    yield* this.wait(0.12);
  }
}
const FIGURES = new Set(['running', 'cross', 'zigzag', 'snowflake', 'basket', 'star']);
