// Something somebody left behind, standing where they left it, and Pocket looking up at it.
//
// This file is the stage: the ground, the light and the way it moves, how a thing in several parts is put together and how she is, and the shows that
// go with what a choice does (stuffing, hearts, buttons, minutes, patches, paper patterns), which look the same whoever's choice it was. What each of
// the things is like, and what comes of each answer, is in keepsake_acts.ts. The pictures are in src/art/motifs, the seams in src/art/places.
import type { App } from '../app.ts';
import type { Batch, DrawOpts } from '../../gfx/batch.ts';
import type { Ribbons } from '../../gfx/ribbon.ts';
import type { CamVec } from './tableau.ts';
import { type Beat, mixMood } from './directed.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import type { Mood } from '../../gfx/renderer.ts';
import { PlaceScene } from './place.ts';
import { defineKeepsake } from '../../art/places/keepsake.ts';
import { type GroundArt, type GroundView, GROUNDS } from '../../art/places/keepsake_grounds.ts';
import { clamp, clamp01, lerp } from '../../core/math.ts';
import { Rng } from '../../core/rng.ts';
import { ACTS, type Keep } from './keepsake_acts.ts';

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
  /** Works out where it is, and forgets what was only for this frame. */
  settle(p: Mat): void {
    place(this.m, p, this.x + this.ix, this.y + this.iy, this.rot + this.ir, this.sx * this.kx, this.sy * this.ky, this.skew + this.ik, this.px, this.py);
    this.ix = this.iy = this.ir = this.ik = 0;
    this.kx = this.ky = 1;
  }
}

/** Springs: everything that stops too suddenly goes on a little. */
class Spring {
  x = 0;
  private v = 0;
  constructor(private readonly k: number, private readonly c: number) {}
  kick(v: number): void {
    this.v += v;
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
  readonly parts: Piece[] = [];
  readonly p: Record<string, Piece> = {};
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
    for (const c of this.parts) c.settle(this.m);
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
  /** Seconds since it was let go, and the most it may last. */
  t = 0;
  life = Infinity;
  /** The ground under it, if it is near enough to throw a shadow there. */
  ground = NaN;
  readonly o: DrawOpts = { a: 1, glow: 0, flash: 0 };
  constructor(public sprite: string, public x: number, public y: number, s = 1) {
    this.sx = this.sy = s;
  }
  step(dt: number): void {
    this.t += dt;
    if (this.t > this.life) this.on = false;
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

const S0 = 2;
/** Pocket, on her own two feet. The parts are the ones every fight uses; only her face is in layers, so that she can look at things. */
export class Her {
  X = 0;
  Y = 0;
  lift = 0;
  rot = 0;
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
  /** The part of the thing that is in front of her, if any is. */
  behind = '';
  /** Hearts sewn on since she came in. */
  hearts = 0;
  readonly squash = new Spring(300, 13);
  readonly sway = new Spring(150, 8);
  readonly m: Mat = new Float64Array(6);
  private readonly q: Mat = new Float64Array(6);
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
  settle(dt: number, t: number): void {
    this.squash.step(dt);
    this.sway.step(dt);
    const e = 1 - Math.exp(-dt * 11);
    this.lx += (this.lookX - this.lx) * e;
    this.ly += (this.lookY - this.ly) * e;
    this.l += (this.armL - this.l) * Math.min(1, dt * 16);
    this.r += (this.armR - this.r) * Math.min(1, dt * 16);
    this.f += (this.flip - this.f) * Math.min(1, dt * 18);
    const q = this.squash.x, down = this.flat, puff = 1 + this.plump * 0.1;
    // Flat out, she lies along the ground with her feet where they were.
    place(this.m, null, this.X, this.Y - 24 - this.lift - down * 11 * this.s, this.rot + this.sway.x - down * 1.5 * Math.sign(this.f || 1), this.s * this.sx * this.f * (1 - q * 0.6) * puff, this.s * this.sy * (1 + q) * (1 + this.plump * 0.02), 0, 0, 24);
    void t;
  }

  private part(b: Batch, n: string, x: number, y: number, rot = 0, sx = 1, sy = sx): void {
    place(this.q, this.m, x, y, rot, sx, sy, 0, 0, 0);
    const q = this.q;
    b.put(b.atlas.get(n), q[4]!, q[5]!, q[0]!, q[1]!, q[2]!, q[3]!, this.o);
  }
  draw(b: Batch, t: number): void {
    this.o.a = this.a;
    const run = this.run, st = Math.sin(this.walked * 0.092), st2 = Math.cos(this.walked * 0.092), breath = Math.sin(t * 2.4) * (1 - run), bob = Math.abs(st2) * 3.2 * run + breath * 0.5;
    const sit = this.sit, dn = sit * 9, up = (n: number): number => Math.max(0, n) * 4 * run, L = 'dollL/';
    if (sit < 0.5) {
      this.part(b, L + 'leg', -4.6, 12 - up(st), st * 0.75 * run, 1);
      this.part(b, L + 'leg', 4.6, 12 - up(-st), -st * 0.75 * run, 1);
    }
    if (this.needle === 'back') this.part(b, L + 'needle', -10 - sit * 9, 2 - bob + sit * 15, lerp(-2.2 + st * 0.1 * run, -0.12, sit));
    this.part(b, L + 'arm', -10, -5 - bob + dn, 0.32 + st * 0.7 * run + this.l * 2.35 + sit * 0.16 + breath * 0.03);
    if (this.needle === 'hand') {
      const g = -0.32 - this.r * 2.35, hx = 10 - Math.sin(g) * 11, hy = -5 - bob + dn + Math.cos(g) * 11;
      this.part(b, L + 'needle', hx, hy, this.aim);
    }
    this.part(b, L + 'arm', 10, -5 - bob + dn, -0.32 + st * 0.7 * run - this.r * 2.35 - sit * 0.16 - breath * 0.03);
    this.part(b, L + 'body', 0, 4 - bob + dn, st * 0.04 * run, 1 + breath * 0.012, 1 - breath * 0.012);
    if (sit >= 0.5) {
      this.part(b, L + 'leg', -6, 19, 0.42, 1, 0.86);
      this.part(b, L + 'leg', 6, 19, -0.42, 1, 0.86);
    }
    // Her head goes the way she is looking, and what is on the front of it goes further than what is at the back.
    const hx = this.lx * Math.sign(this.f || 1), hy = this.ly, x = hx * 1.2, y = -19 - bob * 1.25 + dn + hy * 1.1, tip = hx * hy * -0.14 + st * 0.05 * run;
    this.part(b, L + 'knot', x - hx * 2.2, y - 15 - hy * 0.8, tip * 1.4 - hx * 0.1 + breath * 0.03);
    this.part(b, 'her/hair', x - hx * 1.1, y - hy * 0.7, tip);
    this.part(b, 'her/face', x + hx * 0.5, y + hy * 0.3, tip);
    this.part(b, 'her/eyes', x + hx * 2.5, y + hy * 1.9, tip);
    this.part(b, 'her/fringe', x + hx * 1.1, y + hy * 0.9, tip);
  }
}

// ------------------------------------------------------------------------------------------------ the scene

/** What an act has to work with. */
export type Stage = KeepsakeScene;

const SHADE: DrawOpts = { r: 0.05, g: 0.035, b: 0.09, a: 1 };

export class KeepsakeScene extends PlaceScene {
  readonly it: Body;
  readonly her = new Her();
  readonly rnd: Rng;
  /** Whatever an act wants remembered, by name. Nought until somebody says otherwise. */
  readonly v: Record<string, number> = {};
  /** How much each of the options is being pointed at, 0 to 1. */
  readonly h = [0, 0, 0];
  /** What is going about by itself. */
  readonly loose: Loose[] = [];
  /** -1 an hour ago, 0 now, 1 in an hour's time: what the light says. */
  hour = 0;
  /** 1 while nothing has been chosen; less while something is happening and the breathing would get in the way. */
  idle = 1;
  private readonly keep: Keep;
  private readonly ground: GroundArt;
  private readonly view: GroundView;
  private readonly late: Mood;
  private readonly early: Mood;
  private readonly now: Mood;
  private readonly gm: Mat = new Float64Array(6);
  private readonly qm: Mat = new Float64Array(6);
  private pointed = -1;

  /** `id`: which keepsake (see src/content/text/keepsakes.ts). `place`: whose part of the quilt it is in. `does`: what each choice will do, in the words of that file. */
  constructor(app: App, readonly id: string, place: BiomeId, readonly does: readonly (readonly string[])[], seed: number) {
    const g = GROUNDS[place] ?? GROUNDS['garden']!;
    super(app, g.mood, g.sew, g.rect, [640, 560], 7, g.ppu);
    this.ground = g;
    this.now = { ...g.mood };
    this.late = { ...g.mood, ...g.late };
    this.early = { ...g.mood, ...g.early };
    this.rnd = new Rng(seed);
    const k = (this.keep = ACTS[id] ?? ACTS['bicycle']!);
    defineKeepsake(app.r.atlas, ACTS[id] ? id : 'bicycle', k.s, g);
    const it = (this.it = new Body(k.foot[0], k.foot[1]));
    it.s = k.s;
    [it.X, it.Y] = k.at;
    for (const n of k.parts) {
      const [px, py] = k.pivots?.[n] ?? k.foot, q = new Piece(`keep/${ACTS[id] ? id : 'bicycle'}/${n}`, px, py);
      it.parts.push(q);
      it.p[n] = q;
    }
    [this.her.X, this.her.Y] = k.her ?? [-186, 214];
    this.view = { b: app.r.batch, r: app.r, t: 0, hour: 0, sway: app.settings.calm ? 0.35 : 1 };
  }

  get p(): Record<string, Piece> {
    return this.it.p;
  }

  // ---------------------------------------------------------------------------------------------- every frame

  protected override step(dt: number): void {
    // Whatever is being pointed at, she looks that way at once, and it notices.
    if (this.at !== this.pointed) {
      this.pointed = this.at;
      if (this.at >= 0 && this.idle > 0.5) {
        this.her.squash.kick(0.9);
        this.it.squash.kick(0.5);
      }
    }
    for (let i = 0; i < 3; i++) this.h[i]! += ((this.at === i && this.idle > 0.5 ? 1 : 0) - this.h[i]!) * Math.min(1, dt * 9);
    let n = 0;
    for (const l of this.loose) {
      l.step(dt);
      if (l.on) this.loose[n++] = l;
    }
    this.loose.length = n;
  }

  private cast(sprite: string, m: Mat, ground: number, a: number, blur: number): void {
    const G = this.gm, q = this.qm, [vx, vy] = this.ground.sun(this.hour), dx = this.lx - vx, dy = ground - vy, d = Math.hypot(dx, dy) || 1, k = this.ground.long * (1 + Math.max(0, this.hour) * 0.4), ux = (dx / d) * k, uy = (dy / d) * k;
    // Up becomes along the ground, away from the light.
    G[0] = 1; G[1] = 0; G[2] = -ux; G[3] = -uy; G[4] = ground * ux; G[5] = ground + ground * uy;
    q[0] = G[0] * m[0]! + G[2] * m[1]!;
    q[1] = G[3] * m[1]!;
    q[2] = G[0] * m[2]! + G[2] * m[3]!;
    q[3] = G[3] * m[3]!;
    q[4] = G[0] * m[4]! + G[2] * m[5]! + G[4];
    q[5] = G[3] * m[5]! + G[5];
    SHADE.a = a;
    const b = this.app.r.batch;
    b.put(b.atlas.get(sprite), q[4]!, q[5]!, q[0]!, q[1]!, q[2]!, q[3]!, SHADE, 1, blur);
  }
  /** x of whatever is throwing the shadow. */
  private lx = 0;

  protected paint(b: Batch, rb: Ribbons, cv: CamVec): void {
    const v = this.view, it = this.it, her = this.her, dark = 0.5 * clamp01(1 - this.hour * 0.5);
    v.t = this.t;
    v.hour = this.hour;
    this.keep.live(this);
    it.settle(this.dt);
    her.settle(this.dt, this.t);
    this.ground.under(v);
    // shadows first, so that nobody's falls on anybody
    if (it.on) {
      this.lx = it.X;
      b.shadow('blob', it.X + 4, it.Y + 3, { sx: (this.keep.base / 13) * (1 - clamp(it.lift / 260, 0, 0.6)), sy: Math.min(2.6, this.keep.base / 40) }, 0.5 * it.a, 2);
      for (const p of it.parts) if (p.on && p.casts) this.cast(p.sprite, p.m, it.Y, dark * it.a * (p.o.a ?? 1), 1.7);
    }
    if (her.on) {
      this.lx = her.X;
      b.shadow('blob', her.X + 3, her.Y + 2, { sx: 2.2 * (1 - clamp(her.lift / 200, 0, 0.6)) }, 0.5 * her.a, 1.6);
      for (const [n, x, y] of HERS) {
        place(this.qm2, her.m, x, y + her.sit * 9, 0, 1, 1, 0, 0, 0);
        this.cast(n, this.qm2, her.Y, dark * her.a, 2.2);
      }
    }
    for (const l of this.loose) if (l.behind) this.one(b, l);
    let done = !her.on;
    if (it.on) for (const p of it.parts) {
      if (!done && her.behind === p.sprite.slice(p.sprite.lastIndexOf('/') + 1)) {
        her.draw(b, this.t);
        done = true;
      }
      if (!p.on) continue;
      const m = p.m, a = p.o.a ?? 1;
      p.o.a = a * it.a;
      b.put(b.atlas.get(p.sprite), m[4]!, m[5]!, m[0]!, m[1]!, m[2]!, m[3]!, p.o);
      p.o.a = a;
    }
    if (!done) her.draw(b, this.t);
    for (const l of this.loose) if (!l.behind) this.one(b, l);
    this.keep.over?.(this, b, rb, cv);
    this.ground.over(v);
  }
  private readonly qm2: Mat = new Float64Array(6);
  private one(b: Batch, l: Loose): void {
    const c = Math.cos(l.rot), n = Math.sin(l.rot);
    if (l.ground === l.ground) {
      SHADE.a = 0.34 * (l.o.a ?? 1);
      b.put(b.atlas.get(l.sprite), l.x + (l.ground - l.y) * 0.4 + 3, l.ground + 2, c * l.sx, n * l.sx * 0.5, -n * l.sy, c * l.sy * 0.5, SHADE, 1, 2);
    }
    b.put(b.atlas.get(l.sprite), l.x, l.y, c * l.sx, n * l.sx, (c * l.skew - n) * l.sy, (c + n * l.skew) * l.sy, l.o);
  }

  protected lamps(): void {
    this.ground.lamps(this.view);
    this.mood = this.hour >= 0 ? mixMood(this.now, this.late, clamp01(this.hour)) : mixMood(this.now, this.early, clamp01(-this.hour));
    this.app.r.mood = this.mood;
  }

  // ---------------------------------------------------------------------------------------------- coming in, and what comes of it

  protected override *enter(): Beat {
    const q = this.her, x = q.X, x0 = x - 150, [tx, ty] = this.keep.see ?? [this.it.X, this.it.Y - 150];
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
    q.look(tx, ty);
    this.it.squash.kick(0.9);
    yield* this.wait(0.24);
  }

  protected *react(i: number): Beat {
    const act = this.keep.acts[i];
    if (!act) return yield* this.wait(0.3);
    this.also(this.tween(0.2, (k) => (this.idle = 1 - k * 0.8)));
    yield* act(this);
    yield* this.wait(0.2);
  }
}

const HERS: readonly (readonly [string, number, number])[] = [['dollL/leg', -4.6, 12], ['dollL/leg', 4.6, 12], ['dollL/body', 0, 4], ['her/hair', 0, -19], ['dollL/knot', 0, -34]];
