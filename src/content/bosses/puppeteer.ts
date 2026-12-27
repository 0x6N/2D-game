// "AFTER ALL I'VE DONE FOR YOU." Two white gloves over a stage, and nobody in them.
//
// Three rules, and the whole fight is made of them:
//   1. A line crossed is a line cut. His puppets hang on lines; then he puts one on you; then you see his own.
//   2. Whatever falls, a hand comes down for it. He cannot leave anything alone. That is when he can be reached.
//   3. Both hands on one thread, and he has to clap.
// So with one hand on your thread the question is always: pull now, or wait for the other one to come and help it?
//
// The words are the same every night, but some nights he leans on another one of them. All of his rules still hold:
//   *all*   and on it comes, everything he ever made, all of it hanging from one bar, and lands on top of you. Then for a moment there it hangs. Take some of it,
//           and up goes the rest, and that lands on you as well. But somewhere there is one line that goes across every string of it: close under the bar,
//           where they meet; or where he has wound them together; and by the last act one storey up, because it turns out that he is hanging from a bar himself.
//   *you*   and it is you he has on the strings. A cross of tape goes down on the boards, and he pulls, and you go, and wherever he takes you, you sew. He says
//           where to. Where from is up to you. Come alone, and it is nothing to him, and he calls you straight back. But there is a row of partners set out on the
//           way: come from the far end of that, and the weight of all of them has him down on his knuckles, and the other hand caught where it claps down to
//           make you stay. (And when he dances you round three sides of a star, the thing to do is to stand quite still.)
import type { BossDef } from '../biomes/types.ts';
import type { Brain } from '../../sim/types.ts';
import { type Enemy, type EnemyDef, type Prop, type PropDef, type Shot, Tear } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Cinch } from '../../sim/cinch.ts';
import type { Hooks } from '../../sim/hooks.ts';
import { type Stroke, newStroke, readShape } from '../../sim/patterns.ts';
import { clock, rush, stop, wait } from '../../sim/brain.ts';
import { windUp } from '../enemies/garden_more.ts';
import { angleDiff, clamp, clamp01, damp, dist, lerp, pointInPolygon, segDist2, segIntersect, smoothstep } from '../../core/math.ts';
import { strainAt } from '../../run/rooms.ts';
import type { FloorPalette } from '../../art/floors.ts';
import type { Emb, Weave } from '../../art/emb.ts';
import type { Mood } from '../../gfx/renderer.ts';

// ------------------------------------------------------------------ measurements the pictures share

/** How high a control bar hangs over its puppet, and how high a working hand is. */
export const FLY = 184;
const HIGH = FLY + 32;
/** Puppets wait their turn up here, legs dangling. */
const WINGS = 128;
/** A hand lower than this can be reached with a needle. */
const LOW = 66;
const SLAM_R = 112;
/** The horse runs from here to the same place on the other side. */
const LANE = 590;
/** How long one hand on your thread stays there. */
const HOLD = 1.9;
/** The helping hand comes down this wide. */
const HELP_R = 78;
/** And, when it has undone you, this wide. */
const SHOO_R = 150;
/** What he keeps for you is a good deal stouter than what he uses on other people. He takes a fresh turn of it every time he pulls. */
const STOUT = 5;
/** How long he takes over a cross of tape; and how long he stays down for somebody who has come alone. */
const LAY = [1.5, 1.32, 1.18], ALONE = 0.4;
/** How high he holds the hand he has got you by; how wide the other one comes down when you are where he wants you, and when you are not. */
const GRASP = 74, PAT_R = 104, SHIFT_R = 90;
/** What both hands on one thread are worth. */
const CLAP = 2.2;
/** Where a glove pinches, and where its own strings are tied, from its middle. x is mirrored for the left. */
export const PINCH = { x: -20, y: 60 };
export const WRISTS = [{ x: -25, y: -80 }, { x: 25, y: -80 }];

/** Line, bar end x, joint x and y when at rest. */
type Joint = readonly [bar: number, x: number, y: number];
export type PupKind = 'girl' | 'tenor' | 'horse' | 'finger';
export const RIG: Record<PupKind, { def: string; joints: readonly Joint[] }> = {
  girl: { def: '', joints: [[-40, -15, 31], [40, 15, 31]] },
  tenor: { def: 'pup-tenor', joints: [[-52, -26, 42], [0, 0, 92], [52, 26, 42]] },
  horse: { def: 'pup-horse', joints: [[-55, -30, 58], [5, 6, 60], [58, 47, 82]] },
  finger: { def: 'pup-finger', joints: [[0, 0, 38]] },
};

// ------------------------------------------------------------------ the things on the stage

/** One of his lines, from top to bottom, exactly as drawn. */
export class Line {
  x0 = 0;
  y0 = 0;
  x1 = 0;
  y1 = 0;
  /** Seconds since it was cut (negative while whole), and how far down. */
  cut = -1;
  at = 0.5;
  dx = 1;
  dy = 0;
  /** 1 when plucked, dying away. */
  hum = 0;
  /** Wound up with the rest of them, it goes by way of here. */
  via: { x: number; y: number } | null = null;
  get whole(): boolean {
    return this.cut < 0;
  }
}

/**
 * up: on its lines. down: lines cut, in a heap, waiting to be picked up or thrown at him. hauled: beaten, but still tied
 * on, so up it goes and down it comes again. loose: the girl, on her own two feet. gone: off. yours: taken off the one
 * bar, and hanging from your thread instead.
 */
export type PupState = 'up' | 'down' | 'hauled' | 'loose' | 'gone' | 'yours';

export class Pup {
  state: PupState = 'gone';
  /** Seconds in this state. */
  t = 0;
  /** What stands on the boards. The girl is not one of them: she is a prop, and no needle will have her. */
  e: Enemy | Prop | null = null;
  anim = 'hang';
  animT = 0;
  /** Feet above the boards, and where they are meant to be. */
  z = 0;
  want = WINGS;
  /** Left standing on the stage this much longer after its turn. */
  stay = 0;
  /** Wound up: this many more goes before it has finished its turn. */
  turn = 0;
  /** Seconds spent up there with nothing to do. */
  rest = 0;
  vx = 0;
  vy = 0;
  /** Which way it is looking. */
  dir: 1 | -1 = 1;
  sway = 0;
  bar = { x: 0, y: 0, h: FLY, tilt: 0 };
  lines: Line[];
  /** Joints now, eased toward wherever the pose wants them. */
  joints: { x: number; y: number }[];
  /** The hand that has hold of the bar. */
  by: Enemy | null = null;
  grip = false;
  /** The hand on its way down to pick it up. */
  tended: Enemy | null = null;
  back = 0;
  /** Where it hangs from your thread, when it does. */
  tie: { s: Stroke; x: number; y: number } | null = null;
  constructor(readonly kind: PupKind, readonly v = 0) {
    this.lines = RIG[kind].joints.map(() => new Line());
    this.joints = RIG[kind].joints.map(([, x, y]) => ({ x, y }));
  }
  get whole(): number {
    let n = 0;
    for (const l of this.lines) if (l.whole) n++;
    return n;
  }
  /** The puppet, when it is something you can put a needle through. */
  get foe(): Enemy | null {
    return this.e?.etype === 'enemy' ? this.e : null;
  }
  /** On your thread, or in the middle of being pulled. */
  get held(): boolean {
    const f = this.foe;
    return !!f && (f.strung > 0 || f.yank !== 0);
  }
  /** Up out of sight over the stage, where only the flies can draw it. */
  get aloft(): boolean {
    return this.z > 44;
  }
  set(s: PupState): void {
    this.state = s;
    this.t = 0;
  }
  act(a: string): void {
    if (this.anim === a) return;
    this.anim = a;
    this.animT = 0;
  }
}

/** The cord he puts on you: a real length of string, so it trails after you and can be doubled back through. */
export class Rope {
  static readonly N = 16;
  readonly x = new Float64Array(Rope.N);
  readonly y = new Float64Array(Rope.N);
  private readonly ox = new Float64Array(Rope.N);
  private readonly oy = new Float64Array(Rope.N);
  /** 0 slack .. 1 about to be hauled on. */
  taut = 0;
  age = 0;
  /** Seconds since it parted (negative while it holds), and at which link. */
  cut = -1;
  at = 0;
  /** Each time she crosses it one of these goes. */
  strands: number;
  /** Where it is frayed, and how long ago: it cannot be crossed twice in one breath. */
  frayed = -1;
  sore = 0;
  constructor(readonly by: Enemy, readonly arm: 1 | -1, ax: number, ay: number, bx: number, by_: number, readonly of = 2) {
    this.strands = of;
    for (let i = 0; i < Rope.N; i++) {
      const u = i / (Rope.N - 1);
      this.x[i] = this.ox[i] = lerp(ax, bx, u);
      this.y[i] = this.oy[i] = lerp(ay, by_, u);
    }
  }
  step(dt: number, ax: number, ay: number, bx: number, by: number, slack: number): void {
    const n = Rope.N, { x, y, ox, oy } = this, keep = Math.exp(-9 * dt), g = 420 * dt * dt;
    for (let i = 0; i < n; i++) {
      const vx = (x[i]! - ox[i]!) * keep, vy = (y[i]! - oy[i]!) * keep;
      ox[i] = x[i]!;
      oy[i] = y[i]!;
      x[i]! += clamp(vx, -9, 9);
      y[i]! += clamp(vy, -9, 9) + g;
    }
    const L = slack / (n - 1);
    for (let it = 0; it < 7; it++) {
      x[0] = ax;
      y[0] = ay;
      if (this.cut < 0) {
        x[n - 1] = bx;
        y[n - 1] = by;
      }
      for (let i = 0; i + 1 < n; i++) {
        if (this.cut >= 0 && i === this.at) continue;
        const dx = x[i + 1]! - x[i]!, dy = y[i + 1]! - y[i]!, d = Math.hypot(dx, dy) || 1;
        if (d <= L) continue;
        const k = ((d - L) / d) * 0.5;
        x[i]! += dx * k;
        y[i]! += dy * k;
        x[i + 1]! -= dx * k;
        y[i + 1]! -= dy * k;
      }
    }
  }
}

/** "*You*": a cross of tape on the boards, where you are to stand. One strip, and then the other, and he pulls. */
export interface Mark {
  x: number;
  y: number;
  /** The way back along the row of partners he has set out for her. */
  ux: number;
  uy: number;
  by: Enemy;
  /** Seconds it has been going down, and how long that takes. */
  t: number;
  T: number;
  /** World time she got there (negative until she has). */
  got: number;
  /** How many she brought with her. */
  with: number;
  /** He has thought better of it. */
  off: boolean;
  /** Which step of the dance it is, if it is a dance; and the corners of the star: the ones that would come after the first, and where she ought to have been to begin with. */
  n: number;
  rest: readonly { x: number; y: number }[];
}
interface Clapping {
  c: Cinch;
  /** Where they meet: wherever the thread ended. */
  x: number;
  y: number;
  /** 1 if each is on its own side of the other, -1 if they have got crossed. */
  way: 1 | -1;
  lx: number;
  ly: number;
  lh: number;
  rx: number;
  ry: number;
  rh: number;
  hit: boolean;
}
interface Applause {
  x: number;
  y: number;
  ready: number;
  /** Set when one of them is caught first: no applause tonight. */
  off: boolean;
}
interface Duet {
  t0: number;
  n: number;
  gap: number;
  off: boolean;
}
/** A row of finger puppets going across, arms linked. With you in front of it, it counts itself in and kicks. */
interface Row {
  x: number;
  y: number;
  dir: 1 | -1;
  t: number;
  turns: number;
  /** Seconds until it can kick again, and the world time it was last counted in. */
  cool: number;
  cue: number;
}
/** How far a row goes when it kicks, how fast, how long it takes to count itself in, and how long it stands there panting. */
const KICK = { far: 230, v: 430, tell: 0.7, puff: 0.75 };

const STAGES = new WeakMap<World, Stage>();
export const stageOf = (w: World): Stage | undefined => STAGES.get(w);

export const heightOf = (e: Enemy): number => e.n['h'] ?? 0;
/** -1 for the glove on the left of the stage. */
export const sideOf = (e: Enemy): 1 | -1 => ((e.n['side'] ?? 1) < 0 ? -1 : 1);
const seat = (e: Enemy, h: number): void => {
  e.n['h'] = h;
  e.hidden = h > LOW;
};
export const FINGERS = 5;

/** 0 idle, 1 can be called away, 2 committed. */
const busy = (e: Enemy, v: number): void => void (e.n['busy'] = v);

export class Stage {
  act = 0;
  open = false;
  over = false;
  pups: Pup[] = [new Pup('girl'), new Pup('tenor'), new Pup('horse')];
  /** Cords on you, one to an arm. */
  ropes: Rope[] = [];
  oldRopes: Rope[] = [];
  clap: Clapping | null = null;
  /** World time of the last clap; for the house, which has been waiting years. */
  clapT = -99;
  claps = 0;
  bravo: Applause | null = null;
  duet: Duet | null = null;
  rows: Row[] = [];
  /** His own strings, two to a glove. Always there; only from the third act can you get at them. */
  own: Line[][] = [[new Line(), new Line()], [new Line(), new Line()]];
  /** The bar his own hands hang from. High up in the dark, until it is not. */
  gallows = { x: 0, y: -940, rot: 0 };
  /** Where the frame hangs from. */
  dolly: Enemy | null = null;
  /** Whoever the light is on: them, then you, then him. */
  spot: Prop | null = null;
  /** Hands your thread goes through. He is never a bead, but he does notice. */
  on: { e: Enemy; s: Stroke; x: number; y: number }[] = [];
  /** Cut ends of his string left on your thread. Worth something. */
  tufts: { s: Stroke; x: number; y: number; r: number }[] = [];
  /** The horse has got hold of your thread. */
  tow: { s: Stroke; p: Pup } | null = null;
  /** How many of three picks the helping hand has made at your thread. */
  picks = 0;
  picked: Enemy | null = null;
  nooses = 0;
  phrase = 1;
  /** Which finger puppet is next. */
  next = 0;
  /** Until this runs out the other hand is not falling for that again. */
  helpT = 0;
  nooseT = 6;
  bravoT = 5;
  duetT = 6;
  strollT = 4;
  cueT = 0.5;
  bowT = 1;
  /** How long this act has gone on. Past forty seconds he starts to flag, and everything tells on him more: nobody is kept here all night. */
  actT = 0;
  get tired(): number {
    return clamp(1 + (this.actT - 40) / 30, 1, 3);
  }
  private quick = false;
  private caught = new Map<number, number>();
  /** The word he leans on tonight: 0 none of them, 1 "all", 2 "you". */
  readonly lean: number;
  /** "*All*": the one bar. */
  readonly bar: Batten | null;
  /** How many numbers he has got through, on those nights; and world time of the last dance. */
  turns = 0;
  danced = -99;
  /** "*You*": where he wants you, and the pull you are in the middle of. */
  marks: Mark[] = [];
  led: { m: Mark; dx: number; dy: number; d: number; x: number; y: number; go: boolean; s: Stroke | null } | null = null;
  /** Strokes he has drawn with her, and which of him it was. His own cord is laid in with them: whatever is on them counts twice, and he is on the other end of it. */
  readonly his = new WeakMap<Stroke, Enemy>();

  constructor(readonly w: World, readonly L: Enemy, readonly R: Enemy) {
    STAGES.set(w, this);
    this.lean = w.n['lean'] ?? 0;
    this.bar = this.lean === 1 ? new Batten(this) : null;
    // The company does not come and go one at a time, those nights.
    if (this.lean) {
      this.pups = [new Pup('girl')];
      this.girl.back = Infinity;
    }
  }

  get girl(): Pup {
    return this.pups[0]!;
  }
  other(e: Enemy): Enemy {
    return e === this.L ? this.R : this.L;
  }
  ownOf(e: Enemy): Line[] {
    return this.own[e === this.L ? 0 : 1]!;
  }
  /** When it is you he has on the strings, a line with nobody on it will not hold him. */
  holds(k: number): boolean {
    return this.lean !== 2 || this.w.thread.beads.some((b) => b.k === k);
  }
  /** On the live thread. */
  strung(e: Enemy): boolean {
    for (const o of this.on) if (o.e === e && this.w.thread.strokes.includes(o.s)) return true;
    return false;
  }
  /** The thread goes through this hand, on that stroke. */
  hang(e: Enemy, s: Stroke, x: number, y: number): void {
    const was = this.both();
    this.on = this.on.filter((o) => o.e !== e || o.s !== s);
    this.on.push({ e, s, x: x - e.x, y: y - e.y });
    // That is both of them. Places, please.
    if (!was && this.both()) this.w.emit({ e: 'sfx', id: 'bell', x, y, power: 0.55 });
  }
  /** It has slipped the thread, and the thread no longer ends on it. */
  slip(e: Enemy): void {
    const th = this.w.thread;
    this.on = this.on.filter((o) => o.e !== e);
    th.ends = th.ends.filter((t) => t.ent !== e);
  }
  both(): boolean {
    return this.strung(this.L) && this.strung(this.R);
  }
  /** Both his strings are cut and he is lying there. */
  limp(e: Enemy): boolean {
    return e.n['limp'] === 1;
  }
  /** What each hand is about. */
  readonly doing: Record<number, string> = {};
  task(e: Enemy, s: string): void {
    this.doing[e.id] = s;
  }
  needs(e: Enemy): boolean {
    return this.strung(e) || this.limp(e);
  }
  pupOf(e: Enemy): Pup | undefined {
    return this.pups.find((p) => p.e === e) ?? this.bar?.cast.find((p) => p.e === e) ?? this.bar?.old.find((p) => p.e === e);
  }

  // ---------------------------------------------------------------- casting

  enter(p: Pup, x: number, y: number): void {
    const w = this.w, e = p.kind === 'girl' ? place(w, GIRL, x, y) : w.spawn(RIG[p.kind].def, x, y);
    p.e = e;
    p.act('hang');
    p.z = 460;
    p.want = p.kind === 'girl' ? 0 : WINGS;
    p.stay = p.turn = p.rest = 0;
    p.vx = p.vy = 0;
    p.dir = x > 0 ? -1 : 1;
    p.bar.x = x;
    p.bar.y = y;
    p.bar.h = FLY + 460;
    p.lines = p.lines.map(() => new Line());
    p.tended = p.by = null;
    p.grip = false;
    if (p.foe) p.foe.hidden = true;
    p.set('up');
  }

  /** Let go of whatever this hand is holding, and forget whatever it was about to do. */
  release(e: Enemy): void {
    for (const p of this.pups) {
      if (p.by === e) {
        p.by = null;
        p.grip = false;
        if (p.state === 'up') p.act('hang');
      }
      if (p.tended === e) p.tended = null;
    }
    if (this.picked === e) {
      this.picked = null;
      this.picks = 0;
    }
    if (this.bravo) this.bravo.off = true;
    if (this.duet) this.duet.off = true;
    const r = this.ropeOf(e);
    // (Those nights there is no getting off his strings by keeping him busy.)
    if (r && this.lean !== 2) this.drop(r);
    for (const m of this.marks) if (m.by === e && m.got < 0 && m.t > 0) m.off = true;
    this.bar?.ends.delete(e);
    e.n['floor'] = 0;
    this.w.dropChalk(e.id);
  }

  /** Stop what you are doing and do this. */
  order(e: Enemy, b: Brain): void {
    this.release(e);
    e.brain = b;
  }

  ropeOf(e: Enemy): Rope | undefined {
    return this.ropes.find((r) => r.by === e);
  }
  // ---------------------------------------------------------------- "you"

  mark(x: number, y: number, ux: number, uy: number, by: Enemy, T: number): Mark {
    const m: Mark = { x, y, ux, uy, by, t: 0, T, got: -1, with: 0, off: false, n: 0, rest: [] };
    this.marks.push(m);
    return m;
  }
  /** He pulls, and she goes. It is a lunge like any of hers, only that he pays for it, and he says where to. Where from is up to her. */
  pull(m: Mark): void {
    const w = this.w, p = w.player, dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy);
    w.emit({ e: 'sfx', id: 'twang', x: p.x, y: p.y, power: 0.8 });
    // Standing on it already. There is no pleasing some people.
    if (d < 44) return void (m.got = w.t);
    this.led = { m, dx: dx / d, dy: dy / d, d, x: m.x, y: m.y, go: false, s: null };
    p.charges++;
    p.landT = 0;
    p.bufLunge = 0.06;
  }
  private stepLed(dt: number): void {
    const w = this.w, p = w.player, l = this.led;
    // Dancing, where they were put, and no trouble to anybody who comes to take her place in the line.
    for (const e of w.enemies) if ((e.n['till'] ?? 0) > w.t && !e.strung && !e.toss) {
      e.emerge = 0.03;
      e.n['beat'] = w.t;
      e.setAnim('kick');
    }
    for (const m of this.marks) m.t += dt;
    this.marks = this.marks.filter((m) => !m.off && (m.got < 0 || w.t - m.got < 1.4));
    if (!l) return;
    if (!l.go) {
      // (Something else had hold of her.)
      if (p.bufLunge <= 0 || p.state === 'dead') {
        l.m.off = true;
        this.led = null;
      }
      return;
    }
    if (p.state === 'lunge') {
      // Wherever he takes her, she sews.
      if (!l.s && (l.s = w.thread.strokes[w.thread.strokes.length - 1] ?? null)) {
        l.s.loaded = true;
        this.his.set(l.s, l.m.by);
        l.d = w.leap(l.s.x0, l.s.y0, l.dx, l.dy, l.d);
        l.x = l.s.x0 + l.dx * l.d;
        l.y = l.s.y0 + l.dy * l.d;
      }
      // Straight to the tape and no farther, whatever she has sewn on and whoever she meets there; and at his pace, whatever sort of needle she keeps.
      const dx = l.x - p.x, dy = l.y - p.y, d = Math.hypot(dx, dy), all = Math.min(p.lungeGone + d, l.d + 40) || 1;
      if (d > 6) {
        p.ldx = dx / d;
        p.ldy = dy / d;
      }
      p.lungeDist = all;
      p.lungeDur = clamp(l.d / 1400, 0.1, 0.36);
      p.lungeT = (1 - Math.max(0, 1 - p.lungeGone / all) ** (1 / 1.7)) * p.lungeDur;
      p.bend = 0;
      p.piece = w.stats.steps;
      p.face = Math.atan2(l.dy, l.dx);
      p.iframes = Math.max(p.iframes, 0.1);
      return;
    }
    const m = l.m;
    m.got = w.t;
    m.with = (l.s?.hits ?? 0) + (this.on.some((o) => o.s === l.s) ? 1 : 0);
    // And there she stops.
    p.vx = p.vy = 0;
    p.iframes = Math.max(p.iframes, 0.3);
    this.led = null;
  }

  /** Whoever she has not taken with her comes after her, all down the line. */
  after(m: Mark): void {
    const { w } = this;
    for (const e of w.enemies) if ((e.n['till'] ?? 0) > w.t && !e.strung) {
      e.n['till'] = 0;
      e.n['off'] = Math.atan2(-m.uy, -m.ux);
      e.n['far'] = (e.x - m.x) * m.ux + (e.y - m.y) * m.uy + 74;
    }
  }

  /** A cord comes off her. */
  drop(r: Rope, at = Rope.N - 2): void {
    this.ropes = this.ropes.filter((q) => q !== r);
    r.cut = 0;
    r.at = at;
    this.oldRopes.push(r);
    this.nooseT = this.lean === 2 ? 1.6 : 9;
  }

  // ---------------------------------------------------------------- every tick, straight after she moves

  tick(dt: number): void {
    const w = this.w, p = w.player;
    this.helpT -= dt;
    for (const q of this.pups) this.stepPup(q, dt);
    this.bar?.step(dt);
    this.stepOwn(dt);
    for (const r of this.ropes) {
      const h = r.by, s = sideOf(h);
      r.age += dt;
      r.sore -= dt;
      r.step(dt, h.x + s * PINCH.x, h.y - heightOf(h) + PINCH.y, p.x + r.arm * 11, p.y - 10, lerp(300, Math.max(60, dist(h.x, h.y, p.x, p.y) * 0.9), r.taut));
    }
    for (const r of this.oldRopes) {
      r.cut += dt;
      const h = r.by, s = sideOf(h);
      r.step(dt, h.x + s * PINCH.x, h.y - heightOf(h) + PINCH.y, 0, 0, 300);
    }
    if (this.oldRopes.length) this.oldRopes = this.oldRopes.filter((r) => r.cut < 1.1);
    // Her needle goes through whatever it crosses.
    const quick = p.state === 'lunge';
    if (quick || this.quick) this.cross(p.px, p.py - 8, p.x + (quick ? p.ldx * 24 : 0), p.y - 8 + (quick ? p.ldy * 24 : 0), p.ldx, p.ldy);
    this.quick = quick;
    if (this.tufts.length) this.tufts = this.tufts.filter((q) => w.thread.strokes.includes(q.s));
    if (this.on.length) this.on = this.on.filter((o) => w.thread.strokes.includes(o.s) || w.fallen?.th.strokes.includes(o.s));
    this.stepTow();
    if (this.lean === 2) this.stepLed(dt);
    this.stepClap();
    if (this.over) return;
    // Rule two: one hand is always minding the other.
    for (const e of [this.L, this.R]) {
      const o = this.other(e), t = this.needs(e) && !this.clap ? (this.caught.get(e.id) ?? 0) + dt : 0;
      this.caught.set(e.id, t);
      if (t > (this.limp(e) ? 0.7 : 0.3) && (this.helpT <= 0 || this.limp(e)) && !this.needs(o) && (o.n['busy'] ?? 0) < 2 && !o.yank && this.picked !== o) {
        this.order(o, rescue(o, w, this, e));
        this.task(o, 'rescue');
        busy(o, 2);
      }
    }
  }

  private stepPup(q: Pup, dt: number): void {
    q.t += dt;
    q.animT += dt;
    const e = q.e, b = q.bar, f = q.foe;
    if (!e || q.state === 'gone') return;
    if (e.dead) {
      // Cut loose and then beaten: that one is finished with.
      q.e = null;
      q.set('gone');
      q.back = [6, 5, 4][this.act]!;
      return;
    }
    // The bar goes with the hand, or hangs where it was left.
    if (q.by && q.grip) {
      const nx = q.by.x, ny = q.by.y;
      b.tilt = damp(b.tilt, clamp((nx - b.x) / Math.max(dt, 1e-4) / 900, -0.4, 0.4), 9, dt);
      b.x = nx;
      b.y = ny;
      b.h = Math.max(26, heightOf(q.by) - 30);
    } else {
      b.tilt = damp(b.tilt, Math.sin(q.t * 1.7 + e.id) * 0.05, 5, dt);
      b.h = damp(b.h, FLY + (q.state === 'up' ? q.z : 0), 5, dt);
      if (q.state === 'up' && !q.held && q.turn <= 0 && (q.stay -= dt) <= 0) q.want = q.kind === 'girl' ? 0 : WINGS;
    }
    if (q.state === 'up') {
      if (!q.held) q.z = damp(q.z, q.want, 5.4, dt);
      if (q.want === 0 && q.z < 1) q.z = 0;
      if (!q.held) {
        // Hangs from its bar and swings.
        const dazed = !!f && f.stun > 0, k = dazed ? 20 : 66, c = dazed ? 9 : 7.5;
        q.vx += ((b.x - e.x) * k - q.vx * c) * dt;
        q.vy += ((b.y - e.y) * k - q.vy * c * 1.5) * dt;
        e.x += q.vx * dt;
        e.y += q.vy * dt;
      } else q.vx = q.vy = 0;
    } else if (q.state === 'hauled') {
      q.z += dt * lerp(120, 760, clamp01(q.t * 1.6));
      b.h = FLY + q.z;
      if (q.z > 520) {
        e.dead = true;
        if (f) f.brain = null;
        q.e = null;
        q.set('gone');
        q.back = q.kind === 'girl' ? 9 : [4.5, 4, 3.4][this.act]!;
        return;
      }
    } else {
      q.z = damp(q.z, 0, 12, dt);
      if (q.state === 'loose') this.stepLoose(q, e, dt);
    }
    if (f) f.hidden = q.aloft;
    this.strings(q, e, q.state === 'up' ? clamp((e.x - b.x) / FLY, -0.6, 0.6) : 0, 1, dt);
  }
  /** Its lines, from the bar to wherever the pose has put its joints. */
  strings(q: Pup, e: Enemy | Prop, sw: number, span: number, dt: number): void {
    const b = q.bar, J = RIG[q.kind].joints, d = q.dir, to = POSE[q.anim]?.[q.kind];
    q.sway = damp(q.sway, sw, 14, dt);
    q.lines.forEach((l, i) => {
      const [bx, jx, jy] = J[i]!, j = q.joints[i]!, o = to?.[i];
      j.x = damp(j.x, jx + (o?.[0] ?? 0), 15, dt);
      j.y = damp(j.y, jy + (o?.[1] ?? 0), 15, dt);
      const c = Math.cos(b.tilt), sn = Math.sin(b.tilt);
      l.x0 = b.x + bx * span * d * c;
      l.y0 = b.y - b.h + bx * span * d * sn + 5;
      l.x1 = e.x + j.x * d + q.sway * j.y * 0.9;
      l.y1 = e.y - j.y - q.z;
      l.hum = Math.max(0, l.hum - dt * 1.7);
      if (!l.whole) l.cut += dt;
    });
  }

  /** The girl, off her strings. Gets up. Looks at her hands. Goes. */
  private stepLoose(q: Pup, e: Enemy | Prop, dt: number): void {
    if (this.over || this.lean) return;
    if (q.t < 0.5) return;
    if (q.t < 0.95) {
      q.act('up');
      q.dir = e.x < 0 ? -1 : 1;
      return;
    }
    q.act('run');
    e.x += q.dir * 118 * dt;
    e.y += Math.sin(q.t * 3) * 14 * dt;
    if (Math.abs(e.x) < 690) return;
    // Off. He will find her again; he always does. But it hurts him.
    const w = this.w;
    e.dead = true;
    q.e = null;
    q.set('gone');
    q.back = 14;
    this.bowT = 16;
    w.damage(this.L, Math.round(this.L.maxHp * 0.03), 'knot');
    w.emit({ e: 'sfx', id: 'swell', x: e.x, y: e.y, power: 0.6 });
  }

  private stepOwn(dt: number): void {
    const b = this.gallows;
    if (this.act >= 2 && !this.over) b.y = damp(b.y, -438 + Math.sin(this.w.t * 0.8) * 5, 1.6, dt);
    if (this.bar) b.x = damp(b.x, clamp(this.bar.x, -400, 400), 2.4, dt);
    b.rot = damp(b.rot, clamp((heightOf(this.L) - heightOf(this.R)) * 0.0005, -0.12, 0.12), 5, dt);
    for (const e of [this.L, this.R]) {
      const s = sideOf(e);
      this.ownOf(e).forEach((l, i) => {
        const j = WRISTS[i]!;
        // (When it is all of it, that is him as well: tied to the middle of a bar, like anybody.)
        const u = this.bar ? s * 26 + (i ? 7 : -7) : s * 230 + (i ? 20 : -20);
        l.x0 = b.x + u * Math.cos(b.rot);
        l.y0 = b.y + u * Math.sin(b.rot) + 18;
        l.x1 = e.x + j.x;
        l.y1 = e.y - heightOf(e) + j.y;
        l.hum = Math.max(0, l.hum - dt * 1.7);
        if (!l.whole) l.cut += dt;
      });
    }
  }

  /** A needle going from A to B. */
  private cross(ax: number, ay: number, bx: number, by: number, dx: number, dy: number): void {
    const w = this.w;
    for (const q of this.pups) {
      if (q.state !== 'up' || !q.e || q.z > 60) continue;
      let any = false;
      for (const l of q.lines) if (this.snip(l, ax, ay, bx, by, dx, dy)) any = true;
      if (any && q.whole === 0) this.fall(q);
    }
    if (this.act >= 2 && !this.over) for (const e of [this.L, this.R]) {
      let any = false;
      const own = this.ownOf(e);
      for (const l of own) if (this.snip(l, ax, ay, bx, by, dx, dy)) any = true;
      if (any && own.every((l) => !l.whole) && !this.limp(e)) {
        e.n['limp'] = 1;
        this.order(e, collapse(e, w, this));
        this.task(e, 'collapse');
        busy(e, 2);
      }
    }
    if (this.bar && !this.over) this.bar.cross(ax, ay, bx, by, dx, dy);
    for (const r of this.ropes.slice()) {
      if (r.age < 0.3 || r.sore > 0) continue;
      for (let i = 0; i < Rope.N - 4; i++) {
        if (!segIntersect(ax, ay, bx, by, r.x[i]!, r.y[i]!, r.x[i + 1]!, r.y[i + 1]!)) continue;
        const h = r.by;
        this.reward((r.x[i]! + r.x[i + 1]!) / 2, (r.y[i]! + r.y[i + 1]!) / 2);
        r.frayed = i;
        r.sore = 0.22;
        w.emit({ e: 'sfx', id: 'twang', x: r.x[i]!, y: r.y[i]!, power: 0.6 });
        if (--r.strands > 0) break;
        this.drop(r, i);
        // He was leaning on it.
        if (!this.strung(h) && !this.limp(h)) {
          this.order(h, stagger(h, w, this));
          this.task(h, 'stagger');
        }
        break;
      }
    }
  }

  snip(l: Line, ax: number, ay: number, bx: number, by: number, dx: number, dy: number): boolean {
    if (!l.whole) return false;
    const v = l.via, h = v ? segIntersect(ax, ay, bx, by, l.x0, l.y0, v.x, v.y) ?? segIntersect(ax, ay, bx, by, v.x, v.y, l.x1, l.y1) : segIntersect(ax, ay, bx, by, l.x0, l.y0, l.x1, l.y1);
    if (!h) return false;
    l.cut = 0;
    l.at = h.u;
    l.dx = dx;
    l.dy = dy;
    this.reward(ax + (bx - ax) * h.t, ay + (by - ay) * h.t);
    return true;
  }

  /** The pin comes back, and the end of his string comes with you. */
  reward(x: number, y: number): void {
    const w = this.w, p = w.player, th = w.thread, s = th.strokes[th.strokes.length - 1];
    if (p.state === 'lunge' && !p.refunded) {
      p.refunded = true;
      p.flow++;
      if (p.charges < w.stats.pins) p.charges++;
    }
    if (s) this.tufts.push({ s, x, y, r: w.rng.angle() });
    w.emit({ e: 'sfx', id: 'snip', x, y, power: 0.7 });
    w.emit({ e: 'sfx', id: 'pluck.c5', x, y, power: 0.5 });
    w.freeze(0.012);
  }

  /** Nothing holding it up. */
  fall(q: Pup): void {
    const w = this.w, e = q.e!, by = q.by;
    if (by) {
      q.by = null;
      q.grip = false;
      by.setAnim('jolt');
    }
    q.tended = null;
    q.turn = 0;
    if (q.kind === 'girl') {
      q.set('loose');
      q.act('tumble');
    } else {
      q.set('down');
      q.act('heap');
      w.dropChalk(e.id);
    }
    if (this.tow?.p === q) this.unhook();
    w.emit({ e: 'slam', x: e.x, y: e.y, power: 300 });
  }

  // ---------------------------------------------------------------- the horse and your thread

  /** It has run through your line and gone off with it. */
  hook(q: Pup): void {
    const w = this.w, th = w.thread, e = q.foe;
    if (!e || this.tow || th.empty || th.drawing || e.strung) return;
    const h = th.touching(e.x, e.y, 24, w.t, 0.06);
    if (!h) return;
    const s = newStroke(h.x, h.y);
    th.strokes.push(s);
    th.born.push(w.t);
    this.tow = { s, p: q };
    w.emit({ e: 'snag', ent: e, x: h.x, y: h.y, n: th.beads.length });
    w.emit({ e: 'sfx', id: 'twang', x: h.x, y: h.y, power: 0.7 });
  }
  /** Wherever it runs, it sews. Rings close behind it just as they do behind you. */
  private stepTow(): void {
    const t = this.tow, w = this.w, th = w.thread;
    if (!t) return;
    const e = t.p.foe, k = th.strokes.length - 1;
    if (!e || e.dead || !th.strokes.includes(t.s)) {
      this.tow = null;
      return;
    }
    if (th.drawing || th.strokes[k] !== t.s) return this.unhook();
    for (const l of th.extend(t.s.x1, t.s.y1, e.x, e.y)) {
      for (const q of w.enemies) {
        if (q === e || q.dead || q.strung || q.yank || q.hidden || q.boss || !pointInPolygon(q.x, q.y, l.poly)) continue;
        w.catch({ ent: q, how: 'ringed', k, u: th.drawn, hx: q.x, hy: q.y, t: w.t });
        q.stun = Math.max(q.stun, 0.4);
        l.n++;
        w.emit({ e: 'snag', ent: q, x: q.x, y: q.y, n: th.beads.length });
      }
      w.emit({ e: 'loop', poly: l.poly, x: l.x, y: l.y, n: l.n });
    }
  }
  /** It pulls up, and there it is on the end of your thread. */
  unhook(): void {
    const t = this.tow, w = this.w, th = w.thread;
    this.tow = null;
    const e = t?.p.foe;
    if (!t || !e || e.dead) return;
    const k = th.strokes.indexOf(t.s);
    if (k < 0 || th.has(e)) return;
    const u = dist(t.s.x0, t.s.y0, t.s.x1, t.s.y1);
    t.s.loaded = true;
    t.s.hits = 1;
    w.catch({ ent: e, how: 'pierced', k, u, hx: e.x, hy: e.y, t: w.t });
    if (k === th.strokes.length - 1) th.touch(e, u, 0, 0);
    if (!th.drawing) th.read(w.levels);
    w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
  }

  // ---------------------------------------------------------------- pulls

  onPull(c: Cinch): void {
    const w = this.w, end = c.anchor.ent, on = (e: Enemy): boolean => this.strung(e) || end === e;
    this.tow = null;
    // What lands on him lands once: being the end of the thread already counts double.
    if (end === this.L || end === this.R) for (const f of c.flights) f.struck.add(end.id);
    // Drawn tight, your thread saws through any line of his it lies across.
    for (const q of this.pups) {
      if (q.state !== 'up' || !q.e) continue;
      let any = false;
      for (const l of q.lines) for (let i = 0; i + 3 < c.pts.length && l.whole; i += 2)
        if (segIntersect(c.pts[i]!, c.pts[i + 1]! - 6, c.pts[i + 2]!, c.pts[i + 3]! - 6, l.x0, l.y0, l.x1, l.y1)) {
          l.cut = 0;
          l.at = 0.6;
          any = true;
          w.emit({ e: 'sfx', id: 'pluck.c5', x: l.x1, y: l.y1, power: 0.5 });
        }
      if (any && q.whole === 0) this.fall(q);
    }
    const { L, R } = this;
    if (on(L) && on(R)) {
      const way = L.x <= R.x ? 1 : -1;
      this.clap = { c, x: c.ax, y: c.ay, way, lx: L.x, ly: L.y, lh: heightOf(L), rx: R.x, ry: R.y, rh: heightOf(R), hit: false };
      for (const e of [L, R]) {
        this.order(e, clapped(e, w, this));
        this.task(e, 'clap');
        busy(e, 2);
        e.n['limp'] = 0;
        e.n['way'] = way;
        e.setAnim('swing');
      }
      w.emit({ e: 'star', x: c.ax, y: c.ay });
      return;
    }
    // Strings work both ways: take the puppet out of his hand and the hand comes with it.
    for (const q of this.pups) {
      const h = q.by;
      if (!h || !q.grip || !q.foe || on(h)) continue;
      if (!c.flights.some((x) => x.ent === q.e) && end !== q.e) continue;
      this.order(h, dragged(h, w, this, c.ax, c.ay));
      this.task(h, 'dragged');
      busy(h, 2);
    }
    // The same goes for anybody he is just tying back on, and for the one he has on them tonight.
    for (const e of [L, R]) if (!on(e) && !this.limp(e) && ((this.doing[e.id] === 'untie' && e.anim === 'tie') || (this.ropeOf(e) && w.thread.strokes.some((s, k) => this.his.get(s) === e && this.holds(k))))) {
      this.also.push({ c, e });
      this.order(e, dragged(e, w, this, c.ax, c.ay));
      this.task(e, 'dragged');
      busy(e, 2);
    }
    for (const e of [L, R]) if (on(e)) {
      if (end !== e) this.also.push({ c, e });
      const a = e.anim;
      if ((this.ropeOf(e) && this.lean !== 2) || a === 'pick' || a === 'tie' || a === 'offer') {
        this.order(e, stagger(e, w, this));
        this.task(e, 'stagger');
        busy(e, 2);
      }
    }
  }
  /** Hands that were on a thread that ended on something else: they get it once, not twice. */
  private also: { c: Cinch; e: Enemy }[] = [];

  private stepClap(): void {
    const q = this.clap;
    // (He was called away in the middle of it, both of him: that is as good as over.)
    if (q?.hit && this.w.t - this.clapT > 2) this.clap = null;
    if (!q || q.hit) return;
    const c = q.c, k = clamp01((c.t - c.taut) / Math.max(0.16, c.dur)), u = k * k * k;
    // They meet in the air, which is where a clap happens, and out of reach.
    this.L.x = lerp(q.lx, q.x - 40 * q.way, u);
    this.L.y = lerp(q.ly, q.y, u);
    this.R.x = lerp(q.rx, q.x + 40 * q.way, u);
    this.R.y = lerp(q.ry, q.y, u);
    for (const [e, h] of [[this.L, q.lh], [this.R, q.rh]] as const) {
      seat(e, lerp(h, 88, u));
      e.hidden = true;
    }
  }

  onKnot(c: Cinch): void {
    const q = this.clap, w = this.w;
    for (const o of this.also) if (o.c === c && !o.e.dead) w.damage(o.e, c.total, 'cinch');
    this.also = this.also.filter((o) => o.c !== c);
    if (!q || q.c !== c || q.hit) return;
    // The noise he has been waiting for all these years.
    q.hit = true;
    this.claps++;
    this.clapT = w.t;
    this.L.x = q.x - 40 * q.way;
    this.R.x = q.x + 40 * q.way;
    this.L.y = this.R.y = q.y;
    for (const e of [this.L, this.R]) {
      seat(e, 88);
      if (c.anchor.ent !== e) w.damage(e, c.total, 'cinch');
    }
    w.emit({ e: 'twang', x: q.x, y: q.y, r: 230 });
    w.emit({ e: 'sfx', id: 'knot_l', x: q.x, y: q.y });
    w.emit({ e: 'sfx', id: 'applause', x: 0, y: 0 });
    w.emit({ e: 'sfx', id: 'swell', x: 0, y: 0, power: 0.8 });
    // Colour comes back where he clapped, and the house throws flowers.
    bouquet(w, q.x, q.y + 30, false);
    if (this.claps === 1) w.dropStuffing(q.x, q.y + 40);
    this.helpT = [9, 8.5, 8][this.act]!;
    w.freeze(0.13);
    w.slowmo(0.3, 0.5);
    for (const p of this.pups) if (p.by) {
      p.by = null;
      p.grip = false;
    }
  }
}

/** Where each joint goes in each pose, from its place at rest. */
const POSE: Record<string, Partial<Record<PupKind, (readonly [number, number] | undefined)[]>>> = {
  breath: { tenor: [[2, 8], [0, 5], [-2, 8]] },
  sing: { tenor: [[-16, 34], [0, 2], [16, 34]] },
  bow: { girl: [[-14, 4], [14, 4]] },
  curtsy: { girl: [[-14, 8], [14, 8]] },
  rear: { horse: [[4, -10], [0, 8], [-10, 26]] },
  gallop: { horse: [[-4, 0], [0, 3], [6, -4]] },
  heap: { tenor: [[-10, -30], [8, -62], [10, -34]], horse: [[-8, -38], [0, -30], [10, -56]] },
  tumble: { girl: [[-8, -18], [8, -18]] },
};

/** A fake tear being mended: colour spreads, petals go up, flowers land. */
const bouquet = (w: World, x: number, y: number, last: boolean): void => {
  const t = new Tear(w.id(), { x, y, ang: 0, eyelets: 3 });
  w.emit({ e: 'mend', ent: t, x, y, clean: false, sewn: 0, last });
};

const say = (w: World, i: number): void => w.emit({ e: 'say', id: `boss.${i}`, x: 0, y: 0 });

// ------------------------------------------------------------------ "After *all*": one bar, and everything he ever made on it

/** Left to right: who it is, how far along the bar he has it tied, and how far along the boards that hangs it. */
const BILL: readonly (readonly [kind: PupKind, v: number, tie: number, x: number])[] = [
  ['finger', 0, -54, -284], ['horse', 0, -36, -188], ['finger', 1, -18, -92], ['finger', 4, 0, 0], ['finger', 2, 18, 90], ['tenor', 0, 36, 182], ['finger', 3, 54, 278],
];
/** How far off the boards they dangle, and how far out they go when they go round. */
const DANGLE = 46, RING = 230;
/** How much floor each of them comes down on, and how much of it there is for a needle to meet: how high its middle is, how big. */
const TREAD: Record<PupKind, number> = { girl: 0, finger: 36, tenor: 46, horse: 56 }, BODY: Record<PupKind, readonly [number, number]> = { girl: [0, 0], finger: [18, 12], tenor: [46, 20], horse: [42, 24] };
/** Where along the bar he has hold of it. By the end he is holding on to it with both hands. */
const ENDS = [108, 104, 74];
/** How long it takes him to feel that somebody is missing: up goes all the rest of it, out of reach. And how high that is. */
const SOON = [0.5, 0.45, 0.4], SAFE = 210;
/** This many are not worth his while, neither to hold on to nor to come down for. */
const SOME = 3;

/** How many finger puppets there are about, and how many is a crowd. */
const CROWD = 14;
const crowd = (w: World): number => w.enemies.reduce((n, q) => n + (!q.dead && q.def.id === 'pup-finger' ? 1 : 0), 0);

/** What happens to one of them happens to every one of them. He is rather proud of that. */
export class Batten {
  x = 0;
  y = -40;
  tilt = 0;
  /** How high they are. The bar is always as far above them as it ever was. */
  z = 560;
  /** 0 hanging straight .. 1 wound up as far as they will go; and how far round the bar is to do it. */
  wound = 0;
  twist = 0;
  /** 0 in a row .. 1 in a ring, and how far round that has got. */
  ring = 0;
  turn = 0;
  cast: Pup[] = [];
  /** Off an earlier bar, and still about: on her thread, or in a heap. */
  old: Pup[] = [];
  /** Whoever has an end of it. He can do it with one hand, if he has to. */
  readonly ends = new Set<Enemy>();
  /** Down where everybody can see it. */
  on = false;
  /** In the middle of a number, and where that will leave it. */
  busy = false;
  to = { x: 0, y: 0 };
  /** There is nothing left on it. */
  bare = false;
  /** How many times she has had the lot. */
  lots = 0;
  /** Seconds that somebody has been missing. */
  missed = 0;
  /** He has felt it. */
  shy = false;
  /** How fast it is coming down, when there is nobody holding it (negative while there is). */
  down = -1;
  constructor(readonly st: Stage) {}
  get h(): number {
    return FLY + this.z;
  }
  get grip(): number {
    return ENDS[this.st.act]!;
  }
  get up(): Pup[] {
    return this.cast.filter((q) => q.state === 'up');
  }
  /** Hanging from your thread. */
  get gone(): Pup[] {
    return this.cast.filter((q) => q.state === 'yours' && q.e !== null && q.e.strung > 0);
  }
  /** Too high for any needle. */
  get out(): boolean {
    return this.shy || this.z > SAFE;
  }

  /** Where on the boards the i-th of them belongs. */
  place(i: number): { x: number; y: number } {
    const a = this.turn + (i / BILL.length) * 6.2832, k = 1 - this.wound * 0.84;
    return { x: this.x + lerp(BILL[i]![3], Math.cos(a) * RING, this.ring) * k, y: this.y + lerp(i % 2 ? 12 : -8, Math.sin(a) * RING * 0.84, this.ring) * k };
  }

  /** A fresh lot, up in the flies. */
  fill(): void {
    const { w } = this.st;
    this.old.push(...this.cast.filter((q) => q.e && q.state !== 'up'));
    this.ring = this.wound = this.twist = this.tilt = this.missed = 0;
    this.down = -1;
    this.bare = this.busy = this.shy = false;
    this.cast = BILL.map(([kind, v], i) => {
      const q = new Pup(kind, v), { x, y } = this.place(i), e = w.spawn(RIG[kind].def, x, y);
      e.hidden = true;
      e.brain = hang();
      e.n['v'] = v;
      q.e = e;
      q.z = this.z;
      q.dir = x < -10 ? 1 : -1;
      q.set('up');
      return q;
    });
  }

  step(dt: number): void {
    const { st } = this;
    this.cast.forEach((q, i) => this.one(q, i, dt));
    for (const q of this.old) this.one(q, -1, dt);
    if (this.old.length) this.old = this.old.filter((q) => q.e);
    const left = this.up.length, mine = this.cast.filter((q) => (q.state === 'yours' || q.state === 'down') && q.e !== null && q.e.strung > 0).length;
    if (this.down >= 0 && this.z > 10 - FLY) {
      this.z = Math.max(10 - FLY, this.z - (this.down += 2600 * dt) * dt);
      if (this.z === 10 - FLY) st.w.emit({ e: 'slam', x: this.x, y: this.y, power: 500 });
    }
    if (!this.on) return;
    // His own strings, all four. It turns out that the one bar was hanging from another one.
    if (left && st.limp(st.L) && st.limp(st.R)) {
      this.on = false;
      this.down = 0;
      st.w.emit({ e: 'sfx', id: 'swell', x: this.x, y: this.y, power: 0.6 });
      st.w.slowmo(0.35, 0.4, false);
      for (const q of this.up) this.loosen(q, 2.4);
      return;
    }
    this.missed = mine && left && !this.busy ? this.missed + dt : 0;
    if (this.missed > SOON[st.act]! && !this.shy) {
      this.shy = true;
      for (const e of this.ends) e.setAnim('jolt');
      for (const q of this.up) for (const l of q.lines) l.hum = Math.max(l.hum, 0.8);
      st.w.emit({ e: 'sfx', id: 'reel', x: this.x, y: this.y, power: 0.8 });
      // Whichever hand is nearer goes to see about it. The other one has the rest of them to drop on her.
      const q = this.gone[0]?.tie;
      if (q && this.ends.size > 1) {
        const e = q.x < this.x ? st.L : st.R;
        st.order(e, untie(e, st.w, st));
        st.task(e, 'untie');
        busy(e, 1);
      }
    }
    // (Up in the flies it waits for somebody to come and get it.)
    if (!this.busy && (this.ends.size || this.z < 500)) this.z = damp(this.z, this.shy ? SAFE : DANGLE, 11, dt);
    // (With nothing on it any more, it spins itself out.)
    if (this.bare) {
      this.wound = damp(this.wound, 0, 9, dt);
      this.twist = damp(this.twist, 0, 3, dt);
    }
    // In one hand it hangs crooked.
    this.tilt = damp(this.tilt, this.ends.size === 1 ? (this.ends.has(st.L) ? 0.2 : -0.2) : 0, 5, dt);
    if (!left && !this.bare) {
      this.bare = true;
      // All of it. He drops everything, except that he has nothing left to drop.
      if (mine > SOME) {
        st.w.emit({ e: 'sfx', id: 'swell', x: this.x, y: this.y, power: 0.5 });
        st.w.slowmo(0.4, 0.28, false);
        if (!this.lots++) st.w.dropStuffing(this.x, this.y + 40);
        for (const e of [st.L, st.R]) if (!st.needs(e) && !st.clap && !e.yank) {
          st.order(e, snatch(e, st.w, st));
          st.task(e, 'snatch');
          busy(e, 2);
        }
      }
    }
    if (this.bare && mine <= SOME) this.on = false;
  }
  /** One of them; the i-th along the bar, or (-1) no longer anything to do with it. */
  private one(q: Pup, i: number, dt: number): void {
    const { st } = this, e = q.foe, b = q.bar;
    if (!e) return;
    q.t += dt;
    q.animT += dt;
    if (e.dead) {
      q.e = q.tie = null;
      return q.set('gone');
    }
    let sw = 0;
    // (There are other ways of catching people. However it was done, it is hers.)
    if (q.state === 'up' && (e.strung || e.yank)) this.hers(q, e.x, e.y - 20);
    if (q.state === 'up') {
      const to = this.place(i), k = 1 - Math.exp(-(this.ring > 0.5 ? 40 : 14) * dt), ox = e.x;
      e.x += (to.x - e.x) * k;
      e.y += (to.y - e.y) * k;
      q.z = damp(q.z, this.z + this.wound * 24, 24, dt);
      sw = clamp((ox - e.x) / Math.max(dt, 1e-4) / 1400 + (e.x - this.x) / 2600, -0.4, 0.4);
    } else if (q.state === 'hauled') {
      q.z += dt * lerp(120, 760, clamp01(q.t * 1.6));
      if (q.z > 520) {
        e.dead = true;
        e.brain = null;
        return;
      }
    } else {
      q.z = damp(q.z, 0, 13, dt);
      if (q.state === 'yours' && !e.strung && !e.yank) return this.loosen(q);
      if (q.state === 'down' && !q.held && q.t > 2.6 && !st.over) {
        q.lines = q.lines.map(() => new Line());
        q.set('hauled');
      }
    }
    // Low enough, they can be had in the ordinary way as well. They are no trouble to touch.
    e.hidden = (q.state === 'up' && q.z > 56) || q.state === 'hauled';
    if (q.state === 'up') e.emerge = 0.02;
    const own = i < 0 || q.state === 'hauled', u = own ? 0 : BILL[i]![2], c = Math.cos(this.twist);
    b.x = own ? e.x : this.x + u * c * Math.cos(this.tilt);
    b.y = own ? e.y : this.y + u * Math.sin(this.twist) * 0.32 + u * Math.sin(this.tilt);
    b.h = own ? FLY + q.z : this.h;
    st.strings(q, e, sw, 0.1, dt);
    // Wound up, they all go through the one place.
    q.lines.forEach((l, j) => {
      l.via = this.wound > 0.02 && q.state === 'up' ? { x: lerp((l.x0 + l.x1) / 2, this.x + (i - 3) * 1.5 + j, this.wound), y: lerp((l.y0 + l.y1) / 2, this.y - this.h * 0.68 + (i % 3) * 5, this.wound) } : null;
    });
  }

  /** The needle, going from A to B: through a string, or through whoever is on the end of it. */
  cross(ax: number, ay: number, bx: number, by: number, dx: number, dy: number): void {
    const th = this.st.w.thread, k = th.strokes.length - 1;
    if (k < 0 || this.out) return;
    for (const q of this.up) {
      const e = q.foe!, [mid, r] = BODY[q.kind];
      let any = false;
      for (const l of q.lines) if (this.st.snip(l, ax, ay, bx, by, dx, dy)) any = true;
      if (!any && segDist2(e.x, e.y - q.z - mid, ax, ay, bx, by) < r * r) {
        this.st.reward(e.x, e.y - q.z - mid);
        for (const l of q.lines) l.cut = 0;
        any = true;
      }
      if (!any || q.whole) continue;
      const l = q.lines[q.lines.length >> 1]!, x = lerp(l.x0, l.x1, l.at);
      this.yours(q, k, th.drawn, x, ay + (by - ay) * clamp01((x - ax) / (bx - ax || 1)));
    }
  }
  /** The needle has gone clean through one of them. */
  pierced(e: Enemy): void {
    const q = this.cast.find((z) => z.e === e);
    if (q?.state === 'up') this.hers(q, e.x, e.y - 20);
  }
  /** Off his bar, and hanging from her thread. */
  private hers(q: Pup, x: number, y: number): void {
    const th = this.st.w.thread, e = q.foe!, k = th.beads.find((b) => b.ent === e)?.k ?? th.strokes.length - 1;
    for (const l of q.lines) if (l.whole) l.cut = 0;
    q.set('yours');
    q.act('hang');
    q.tie = { s: th.strokes[k] ?? newStroke(x, y), x, y };
    e.hidden = false;
    this.st.w.dropChalk(e.id);
  }
  /** Has it come down, or run, on to a line of yours? */
  trip(q: Pup): void {
    const w = this.st.w, e = q.foe, h = e && w.thread.touching(e.x, e.y, 20, w.t, 0.06);
    if (!h) return;
    for (const l of q.lines) l.cut = 0;
    this.yours(q, h.k, h.u, h.x, h.y - 6);
  }
  /** By the string, then, and not by the middle of him. */
  private yours(q: Pup, k: number, u: number, x: number, y: number): void {
    const w = this.st.w, th = w.thread, e = q.foe!, s = th.strokes[k]!;
    w.catch({ ent: e, how: 'pierced', side: true, k, u, hx: e.x, hy: e.y, t: w.t });
    this.hers(q, x, y);
    if (k === th.strokes.length - 1) th.touch(e, u, 0, 0);
    s.loaded = true;
    s.hits++;
    if (!th.drawing) th.read(w.levels);
    w.hushT = 0.09;
    w.emit({ e: 'snag', ent: e, x, y, n: th.beads.length });
  }
  /** Back where it belongs. */
  take(q: Pup): void {
    const w = this.st.w, e = q.foe!;
    for (const th of [w.thread, w.fallen?.th, ...w.ghosts.map((g) => g.th)]) if (th) {
      th.beads = th.beads.filter((z) => z.ent !== e);
      th.ends = th.ends.filter((z) => z.ent !== e);
    }
    e.strung = 0;
    // (Not straight back on to the line it was standing on.)
    e.n['free'] = w.t + 0.8;
    q.tie = null;
    q.lines = q.lines.map(() => Object.assign(new Line(), { hum: 1 }));
    q.set('up');
  }
  /** Nobody has hold of it at all. Some of them have legs of their own. */
  loosen(q: Pup, dazed = 0.6): void {
    const { w, over } = this.st, e = q.foe!;
    q.tie = null;
    for (const l of q.lines) if (l.whole) l.cut = 0;
    e.hidden = false;
    w.dropChalk(e.id);
    // (Unless there are quite enough of them running about already. Then it can wait to be fetched.)
    if (q.kind === 'finger' && !over && crowd(w) < CROWD + 5) {
      e.stun = Math.max(e.stun, dazed);
      e.brain = e.def.brain(e, w);
      q.e = null;
      return q.set('gone');
    }
    q.set('down');
    q.act('heap');
    w.emit({ e: 'slam', x: e.x, y: e.y, power: 300 });
  }
}

// ------------------------------------------------------------------ hands

/** Move a hand over the stage and up or down, easing. */
function* glide(e: Enemy, w: World, tx: number, ty: number, th: number, sec: number, ease = (k: number): number => smoothstep(0, 1, k)): Brain {
  const q = w.arena.resolve(tx, ty, 40), X = q.x, Y = q.y, sx = e.x, sy = e.y, sh = heightOf(e), t0 = clock(e);
  while (true) {
    const k = clamp01((clock(e) - t0) / Math.max(0.01, sec)), u = ease(k);
    e.x = lerp(sx, X, u);
    e.y = lerp(sy, Y, u);
    seat(e, lerp(sh, th, u));
    if (k >= 1) return;
    yield;
  }
}
/** Seconds to get somewhere without seeming to hurry. */
const trip = (e: Enemy, x: number, y: number, v = 900): number => clamp(dist(e.x, e.y, x, y) / v, 0.2, 0.62);

function* rise(e: Enemy, w: World, sec = 0.46): Brain {
  busy(e, 1);
  e.setAnim('lift');
  yield* glide(e, w, e.x, e.y - 10, HIGH, sec);
}

/** Lying where it can be reached. On your thread it cannot get up; but it strains, and before long it works itself loose. */
function* rest(e: Enemy, w: World, st: Stage, sec: number): Brain {
  let end = clock(e) + sec, held = 0;
  while (true) {
    if (st.strung(e)) {
      held += w.dt;
      if (e.anim !== 'held') e.setAnim('held');
      e.n['held'] = held / HOLD;
      if (held > HOLD && st.picked === null) {
        st.slip(e);
        w.emit({ e: 'slip', x: e.x, y: e.y, lost: 1 });
        return;
      }
      end = Math.max(end, clock(e) + 0.25);
    } else if (clock(e) >= end) return;
    yield;
  }
}
/** The other hand has undone you: the thread goes, from its far end up to where this hand is on it. Never the stroke still being drawn. */
const unpick = (e: Enemy, w: World, st: Stage): boolean => {
  const th = w.thread;
  let k = -1;
  for (const o of st.on) if (o.e === e) k = Math.max(k, th.strokes.indexOf(o.s));
  if (th.drawing && k === th.strokes.length - 1) return false;
  st.slip(e);
  if (k >= 0) w.snap('cut', k + 1);
  return true;
};
/** Came down on your thread: that will do nicely. */
const pinned = (e: Enemy, w: World, st: Stage, r = 38): void => {
  const th = w.thread;
  if (th.empty || st.strung(e)) return;
  const h = th.touching(e.x, e.y + 10, r, w.t, 0.04);
  // (There may be one that will hold him just behind one that will not.)
  const k = !h || st.holds(h.k) ? h?.k ?? -1 : th.strokes.findIndex((s, i) => st.holds(i) && (!th.drawing || i < th.strokes.length - 1) && segDist2(e.x, e.y + 10, s.x0, s.y0, s.x1, s.y1) < r * r);
  if (!h || k < 0) return;
  st.hang(e, th.strokes[k]!, h.x, h.y);
  w.emit({ e: 'snag', ent: e, x: h.x, y: h.y, n: th.beads.length });
};

const shove = (w: World, x: number, y: number, r: number): void => {
  for (const q of w.enemies) {
    if (q.dead || q.strung || q.hidden || q.boss || (q.n['till'] ?? 0) > w.t || dist(q.x, q.y, x, y) > r) continue;
    const d = dist(q.x, q.y, x, y) || 1;
    q.kx += ((q.x - x) / d) * 300;
    q.ky += ((q.y - y) / d) * 300;
  }
};

/**
 * Finger puppets come off his fingers when he hits something. They land set out like an offer: a line of them leading
 * up to the hand, or a curve of them round it.
 */
const shed = (e: Enemy, w: World, st: Stage, n: number): void => {
  let alive = 0;
  for (const q of w.enemies) if (!q.dead && q.def.id === 'pup-finger') alive++;
  n = Math.min(n, 15 - alive);
  e.n['worn'] = 0;
  if (n <= 0) return;
  const p = w.player, to = Math.atan2(p.y - e.y, p.x - e.x), spoke = w.rng.chance(0.5);
  let best: [number, number][] = [], bs = -Infinity;
  for (let k = 0; k < 12; k++) {
    const a = to + w.rng.spread(spoke ? 1.3 : 2.4), side = w.rng.chance(0.5) ? 1 : -1, pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const b = spoke ? a : a + side * (i - (n - 1) / 2) * 0.36, r = spoke ? 104 + i * 47 : 168;
      pts.push([e.x + Math.cos(b) * r, e.y + Math.sin(b) * r * 0.94]);
    }
    let v = w.rng.next() * 0.6;
    for (const [x, y] of pts) v -= (w.arena.inside(x, y, 18) ? 0 : 2) + (dist(x, y, p.x, p.y) < 60 ? 0.8 : 0);
    if (v > bs) {
      bs = v;
      best = pts;
    }
  }
  best.forEach(([x, y], i) => {
    const q = w.spawn('pup-finger', e.x, e.y, { emerge: 0.5 + i * 0.03 }), t = w.arena.resolve(x, y, 18);
    q.toss = { x0: e.x, y0: e.y - 20, x1: t.x, y1: t.y, dur: 0.5 + i * 0.03 };
    q.n['row'] = -1;
    q.n['v'] = st.next++ % FINGERS;
  });
};

/** One blow with the flat of the hand, `tell` seconds from now, halfway along to where she is going: strolling on is no way out of it. */
function* blow(e: Enemy, w: World, st: Stage, tell: number, settle: boolean, R = SLAM_R): Brain {
  const p = w.player, o = st.other(e);
  let X = p.x + p.vx * tell * 0.5, Y = p.y + p.vy * tell * 0.5;
  // He does not put both of them in the same place.
  const mark = w.chalks.find((c) => c.owner === o.id && c.kind === 'circle');
  if (mark) {
    const dx = X - mark.x, dy = Y - mark.y, d = Math.hypot(dx, dy), a = d > 8 ? Math.atan2(dy, dx) : w.rng.angle();
    if (d < SLAM_R * 1.5) {
      X = mark.x + Math.cos(a) * SLAM_R * 1.5;
      Y = mark.y + Math.sin(a) * SLAM_R * 1.5;
    }
  }
  const { x, y } = w.arena.resolve(X, Y, 46);
  w.chalkCircle(e.id, x, y, R, tell);
  if (heightOf(e) < 100) e.setAnim('raise');
  yield* glide(e, w, x, y, HIGH + 24, tell - 0.13);
  e.setAnim('fall');
  yield* glide(e, w, x, y, 0, 0.13, (k) => k * k);
  e.setAnim('slam');
  w.emit({ e: 'strike', x, y: y + 12, kind: 'slam', r: R });
  if (dist(p.x, p.y, x, y) < R) w.hurt(1, x, y);
  shove(w, x, y, R);
  // A quick slap bounces. One he leans on will stick to your thread.
  if (settle) pinned(e, w, st);
}
/** Flat of the hand, and again. Then he drums his fingers at you. */
function* slam(e: Enemy, w: World, st: Stage, n: number): Brain {
  const p = w.player, act = st.act;
  busy(e, 2);
  e.n['floor'] = 1;
  e.n['worn'] = act ? 4 : 3;
  e.setAnim('raise');
  yield* glide(e, w, lerp(e.x, p.x, 0.8), lerp(e.y, p.y, 0.8), HIGH, trip(e, p.x, p.y) * 0.8);
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    yield* blow(e, w, st, i ? [0.58, 0.53, 0.49][act]! : [0.72, 0.64, 0.58][act]!, last);
    if (last) {
      // (With all of them on the one bar he has nobody to spare for it.)
      if (!st.bar?.on) chord(w, st, e, 9 + act * 2, 158 + act * 16);
      shed(e, w, st, act ? 4 : 3);
      break;
    }
    if (st.strung(e)) break;
    yield* wait(e, 0.1);
  }
  busy(e, 1.5);
  yield* wait(e, 0.16);
  if (!st.strung(e)) e.setAnim('drum');
  yield* rest(e, w, st, [1.75, 1.45, 1.3][act]!);
  yield* rise(e, w);
  e.n['floor'] = 0;
}
/** Two fingers, out for a walk. It would just like a word. Then it flicks you. */
function* stroll(e: Enemy, w: World, st: Stage): Brain {
  const p = w.player, act = st.act, s = sideOf(e);
  busy(e, 2);
  e.n['floor'] = 1;
  st.strollT = [5, 4.5, 4][act]!;
  e.setAnim('reach');
  const far = Math.abs(p.x) > 330 ? -Math.sign(p.x) : s, x = p.x + far * 290, y = clamp(p.y - 40, -300, 270);
  yield* glide(e, w, x, y, 150, trip(e, x, y));
  yield* glide(e, w, x, y, 0, 0.3, (k) => k * k);
  w.emit({ e: 'slam', x: e.x, y: e.y + 60, power: 260 });
  e.setAnim('walk');
  busy(e, 1.5);
  const t0 = clock(e), v = [112, 126, 140][act]!;
  let step = 0;
  while (clock(e) < t0 + [3, 3.2, 3.4][act]! && !st.strung(e)) {
    const dx = p.x - e.x, dy = p.y - 34 - e.y, d = Math.hypot(dx, dy) || 1, on = clock(e) - t0;
    if (d < 128 && on > 0.5) break;
    // It goes by steps: a little rush, a little wait.
    const go = v * (0.62 + 0.55 * Math.sin(on * 13)) * w.dt;
    e.x += (dx / d) * go;
    e.y += (dy / d) * go;
    e.n['toward'] = dx < 0 ? -1 : 1;
    if (Math.hypot(p.x - e.x, p.y - 26 - e.y) < 40) w.hurt(1, e.x, e.y + 20);
    if (on > step * 0.24) {
      step++;
      w.emit({ e: 'sfx', id: 'drum', x: e.x, y: e.y, power: 0.5 });
    }
    yield;
  }
  if (!st.strung(e)) {
    const a = Math.atan2(p.y - 24 - e.y, p.x - e.x), R = 168, half = 0.62, tell = [0.62, 0.56, 0.5][act]!;
    e.n['aim'] = a;
    e.setAnim('cock');
    w.chalkCone(e.id, e.x, e.y + 24, R, a, half, tell);
    yield* wait(e, tell);
    if (!st.strung(e)) {
      e.setAnim('flick');
      w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y });
      w.emit({ e: 'strike', x: e.x + Math.cos(a) * 96, y: e.y + 24 + Math.sin(a) * 96, kind: 'sweep', r: 74 });
      if (dist(p.x, p.y, e.x, e.y + 24) < R && Math.abs(angleDiff(a, Math.atan2(p.y - e.y - 24, p.x - e.x))) < half) w.hurt(1, e.x, e.y);
      shed(e, w, st, 2);
      yield* wait(e, 0.3);
    } else w.dropChalk(e.id);
  }
  if (!st.strung(e)) e.setAnim('drum');
  yield* rest(e, w, st, [1.5, 1.35, 1.2][act]!);
  yield* rise(e, w);
  e.n['floor'] = 0;
}
/** Both hands, turn about: he plays you like the piano. */
function* scales(e: Enemy, w: World, st: Stage, d: Duet, first: number): Brain {
  busy(e, 2);
  e.setAnim('raise');
  yield* glide(e, w, lerp(e.x, w.player.x, 0.5), lerp(e.y, w.player.y, 0.5) - 20, HIGH, 0.4);
  const tell = 0.58;
  for (let i = first; i < d.n; i += 2) {
    while (w.t < d.t0 + i * d.gap - tell) yield;
    if (d.off) break;
    yield* blow(e, w, st, tell, i + 2 >= d.n);
    w.emit({ e: 'sfx', id: 'pluck.c3', x: e.x, y: e.y });
    if (st.strung(e)) {
      d.off = true;
      break;
    }
    if (i + 2 < d.n) yield* wait(e, 0.12);
  }
  if (st.duet === d) st.duet = null;
  busy(e, 1.5);
  if (!st.strung(e)) e.setAnim('drum');
  yield* rest(e, w, st, 1.4);
  yield* rise(e, w);
}

/** Up out of the way for a moment, thinking of something else you owe him for. */
function* hover(e: Enemy, w: World, sec: number): Brain {
  const s = sideOf(e), you = stageOf(w)?.lean === 2, p = w.player;
  busy(e, 0);
  e.setAnim(you ? 'lead' : 'idle');
  const end = clock(e) + sec;
  while (clock(e) < end) {
    const k = 1 - Math.exp(-2.6 * w.dt), X = you ? p.x + s * 170 : s * 235, Y = you ? p.y - 70 : -30;
    e.x += (X + Math.sin(clock(e) * 0.9 + s) * 50 - e.x) * k;
    e.y += (Y + Math.cos(clock(e) * 1.1 + s * 2) * 34 - e.y) * k;
    seat(e, heightOf(e) + (HIGH - heightOf(e)) * k * 2);
    yield;
  }
}

/** Goes over and takes hold of a control bar. From that moment the puppet is alive. */
function* take(e: Enemy, w: World, q: Pup): Generator<void, boolean, void> {
  busy(e, 1);
  q.by = e;
  e.setAnim('reach');
  yield* glide(e, w, q.bar.x, q.bar.y, q.bar.h + 30, trip(e, q.bar.x, q.bar.y));
  if (q.by !== e || q.state !== 'up') return false;
  q.grip = true;
  e.setAnim('grip');
  for (const l of q.lines) l.hum = Math.max(l.hum, 0.6);
  w.emit({ e: 'sfx', id: 'pluck.c4', x: e.x, y: e.y, power: 0.5 });
  return true;
}
/** Is he still working it, and is it still free to be worked? */
const worked = (e: Enemy, q: Pup): boolean => q.by === e && q.grip && q.state === 'up' && !!q.e && !q.e.dead && !q.held;

/** Move hand, bar and puppet together, setting it on the boards. Stops if it loses the puppet. */
function* carry(e: Enemy, w: World, q: Pup, tx: number, ty: number, sec: number): Generator<void, boolean, void> {
  const a = w.arena.resolve(tx, ty, 40), X = a.x, Y = a.y, sx = e.x, sy = e.y, sh = heightOf(e), t0 = clock(e);
  q.want = 0;
  while (worked(e, q)) {
    const k = clamp01((clock(e) - t0) / sec), u = smoothstep(0, 1, k);
    e.x = lerp(sx, X, u);
    e.y = lerp(sy, Y, u);
    seat(e, lerp(sh, HIGH, u));
    if (k >= 1) return true;
    yield;
  }
  return false;
}
function* hold(e: Enemy, q: Pup, sec: number): Generator<void, boolean, void> {
  const end = clock(e) + sec;
  while (clock(e) < end) {
    if (!worked(e, q)) return false;
    yield;
  }
  return true;
}
function* letGo(e: Enemy, w: World, q: Pup): Brain {
  if (q.by === e) {
    q.by = null;
    q.grip = false;
    q.stay = 1.6;
    if (q.state === 'up') q.act('hang');
  }
  e.setAnim('lift');
  yield* wait(e, 0.16);
  void w;
}

/**
 * Brings one of the company on. They are already drawing breath, or pawing the air, on the way down; the first turn
 * comes as their feet touch, and they do not stop until they have finished or been cut off.
 */
function* bring(e: Enemy, w: World, st: Stage, q: Pup): Brain {
  if (!(yield* take(e, w, q))) return;
  const p = w.player, act = st.act, n = q.foe;
  if (!n) return;
  if (q.kind === 'tenor') {
    const a = Math.atan2(n.y - p.y, n.x - p.x) + w.rng.spread(0.7);
    q.act('breath');
    q.dir = p.x < n.x ? -1 : 1;
    w.emit({ e: 'sfx', id: 'puff', x: n.x, y: n.y, power: 0.5 });
    if (!(yield* carry(e, w, q, p.x + Math.cos(a) * 320, clamp(p.y + Math.sin(a) * 240, -170, 260), 0.74))) return;
    q.turn = [3, 4, 5][act]!;
  } else {
    const d = n.x < p.x ? 1 : -1, y = clamp(p.y, -200, 330);
    q.dir = d;
    q.act('rear');
    if (!(yield* carry(e, w, q, -d * LANE, y, clamp(Math.abs(-d * LANE - e.x) / 820, 0.4, 0.8)))) return;
    q.turn = [2, 3, 4][act]!;
  }
  n.n['cue'] = 1;
  yield* letGo(e, w, q);
}

/** The tenor gives them a phrase. The notes are tied: take one and the rest come with it. */
function* aria(e: Enemy, w: World, st: Stage, q: Pup): Brain {
  const p = w.player, on = (): boolean => q.state === 'up' && !e.strung && q.e === e, cue = e.n['cue'] === 1;
  e.n['cue'] = 0;
  q.dir = p.x < e.x ? -1 : 1;
  if (!cue) {
    q.act('breath');
    w.emit({ e: 'sfx', id: 'puff', x: e.x, y: e.y, power: 0.5 });
  }
  for (const end = clock(e) + (cue ? 0.1 : 0.62); clock(e) < end; ) {
    if (!on()) return;
    yield;
  }
  q.act('sing');
  q.dir = p.x < e.x ? -1 : 1;
  const a = Math.atan2(p.y - (e.y - 40), p.x - e.x), id = st.phrase++, up = w.rng.chance(0.5) ? 88 : -88, sp = 192 + st.act * 14;
  w.emit({ e: 'sfx', id: 'tenor', x: e.x, y: e.y });
  for (let i = 0; i < 7; i++) {
    if (!on()) return;
    note(w, { id: e.id, x: e.x, y: e.y - 40 }, a, id, i, up, sp);
    yield* wait(e, 0.12);
  }
  q.act('hang');
  q.turn--;
  yield* wait(e, [1.1, 0.9, 0.7][st.act]!);
}

/** The horse goes from one wing to the other. If it runs through your thread it takes it along. */
function* gallop(e: Enemy, w: World, st: Stage, q: Pup): Brain {
  const p = w.player, on = (): boolean => q.state === 'up' && !e.strung && q.e === e, d: 1 | -1 = q.bar.x > 0 ? -1 : 1, cue = e.n['cue'] === 1;
  e.n['cue'] = 0;
  q.dir = d;
  // Finds your line.
  const y0 = q.bar.y, x0 = q.bar.x, y1 = cue ? y0 : clamp(p.y, -210, 330), T = cue ? 0.05 : 0.42;
  if (!cue) q.act('trot');
  for (const t0 = clock(e); clock(e) < t0 + T; ) {
    if (!on() || q.by) return;
    const u = smoothstep(0, 1, (clock(e) - t0) / T);
    q.bar.y = lerp(y0, y1, u);
    q.bar.x = lerp(x0, -d * LANE, u);
    yield;
  }
  const y = q.bar.y, L = LANE * 2 - 10, tell = [0.72, 0.66, 0.6][st.act]!;
  q.act('rear');
  w.emit({ e: 'sfx', id: 'neigh', x: e.x, y: e.y });
  w.chalkLine(e.id, -d * (LANE - 20), y, d * (LANE - 10), y, 58, tell);
  for (const end = clock(e) + tell; clock(e) < end; ) {
    if (!on() || q.by) return w.dropChalk(e.id);
    yield;
  }
  q.act('gallop');
  w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y });
  const v = 640 + st.act * 50, t0 = clock(e);
  let hoof = 0;
  while (q.e === e && q.state === 'up' && !q.by && (!e.strung || st.tow?.p === q)) {
    const go = clamp01(((clock(e) - t0) * v) / L);
    q.bar.x = -d * LANE + d * L * go;
    e.x = q.bar.x - d * 14;
    e.y = y;
    q.vx = d * v * 0.4;
    if (Math.abs(p.y - y) < 27 + p.r && Math.abs(p.x - e.x) < 34) w.hurt(1, e.x, e.y);
    st.hook(q);
    if ((hoof -= w.dt) <= 0) {
      hoof = 0.13;
      w.emit({ e: 'sfx', id: 'hoof', x: e.x, y: e.y });
    }
    if (go >= 1) break;
    yield;
  }
  if (st.tow?.p === q) st.unhook();
  q.turn--;
  if (q.state === 'up') q.act('hang');
  yield* wait(e, [0.9, 0.7, 0.5][st.act]!);
}

/** One note. `wave` sends it up the stave and down again; 0 goes straight. */
const note = (w: World, from: { id: number; x: number; y: number }, a: number, id: number, i: number, wave: number, sp: number, weight = 2, off = 20): Shot => {
  const c = Math.cos(a), s = Math.sin(a);
  const q = w.shoot({
    kind: 'note', x: from.x + c * off, y: from.y + s * off, vx: c * sp, vy: s * sp, r: 9, owner: from.id, life: 4.6, weight,
    tick: wave === 0 ? undefined : (z) => {
      const k = Math.cos(z.age * 4.2) * wave * Math.min(1, z.age * 3);
      z.vx = c * sp - s * k;
      z.vy = s * sp + c * k;
    },
  });
  q.n['phrase'] = id;
  q.n['i'] = i;
  return q;
};
/** The boards ring when he strikes them: a necklace of notes, all on one tie. Take any of it and you take the lot. */
const chord = (w: World, st: Stage, e: Enemy, n: number, sp: number, ph = w.rng.angle(), again = st.act > 0): void => {
  const id = st.phrase++;
  // Later on it rings twice.
  if (again) w.after(0.3, () => void (!e.dead && !st.over && !st.clap && chord(w, st, e, n, sp, ph + Math.PI / n, false)));
  for (let i = 0; i < n; i++) note(w, { id: e.id, x: e.x, y: e.y + 8 }, ph + (i / n) * 6.2832, id, i, 0, sp, 1, 46).n['ring'] = n;
};

/** "Say thank you." */
function* bow(e: Enemy, w: World, st: Stage, q: Pup): Brain {
  st.bowT = 7;
  if (!(yield* take(e, w, q))) return;
  const n = q.e!;
  q.act('curtsy');
  if (!(yield* hold(e, q, 0.5))) return;
  q.act('bow');
  e.setAnim('dip');
  w.emit({ e: 'sfx', id: 'pluck.c6', x: n.x, y: n.y, power: 0.4 });
  if (!(yield* hold(e, q, 0.62))) return;
  q.act('hang');
  yield* letGo(e, w, q);
}

/** Something has been dropped. He'll do it, shall he. As usual. */
function* mendPup(e: Enemy, w: World, st: Stage, q: Pup): Brain {
  busy(e, 1);
  q.tended = e;
  e.setAnim('reach');
  const n = q.e!, s = sideOf(e);
  yield* glide(e, w, n.x - s * PINCH.x, n.y - 44, 6, trip(e, n.x, n.y) + 0.25);
  e.setAnim('tie');
  for (let i = 0; i < q.lines.length; i++) {
    const end = clock(e) + [0.62, 0.54, 0.46][st.act]!;
    while (clock(e) < end) {
      if (q.state !== 'down' || q.tended !== e || !q.e || q.e.dead) {
        q.tended = null;
        yield* rest(e, w, st, 0.5);
        return void (yield* rise(e, w));
      }
      // It is on your thread, or in the air: he hangs on.
      if (!q.foe?.yank && !st.strung(e)) {
        e.x += clamp(q.e.x - s * PINCH.x - e.x, -240 * w.dt, 240 * w.dt);
        e.y += clamp(q.e.y - 44 - e.y, -240 * w.dt, 240 * w.dt);
      }
      yield;
    }
    w.emit({ e: 'sfx', id: 'stitch', x: e.x, y: e.y, power: 0.5 });
  }
  yield* rest(e, w, st, 0.12);
  if (q.state !== 'down' || !q.e || q.e.dead) return void (yield* rise(e, w));
  restring(q, e);
  yield* rise(e, w, 0.6);
  yield* letGo(e, w, q);
}
const restring = (q: Pup, e: Enemy): void => {
  q.lines = q.lines.map(() => new Line());
  for (const l of q.lines) l.hum = 1;
  q.tended = null;
  q.bar.x = e.x;
  q.bar.y = e.y;
  q.bar.h = 30;
  q.z = 0;
  q.want = 0;
  q.set('up');
  q.by = e;
  q.grip = true;
  if (q.foe) q.foe.hp = Math.max(q.foe.hp, Math.round(q.foe.maxHp * 0.7));
  q.act('hang');
};

/** She is off her strings. Both of them drop everything. */
function* fetch(e: Enemy, w: World, st: Stage, q: Pup): Brain {
  busy(e, 1);
  e.setAnim('reach');
  const s = sideOf(e);
  // Down either side of her, in no state to look where they are going.
  let t = 0, near = 0;
  while (q.state === 'loose' && q.e && !q.e.dead) {
    const n = q.e, tx = n.x + s * 62, ty = n.y - 26, h = heightOf(e), v = h > 90 ? 620 : 128 + st.act * 12;
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, (v * w.dt) / d);
    if (!st.strung(e)) {
      e.x += dx * k;
      e.y += dy * k;
      seat(e, h + (((d < 240 ? 8 : HIGH) - h) * (1 - Math.exp(-5 * w.dt))));
    }
    if (h < 60 && e.anim === 'reach') e.setAnim('grab');
    near = d < 40 && !st.strung(e) ? near + w.dt : Math.max(0, near - w.dt);
    t += w.dt;
    if (near > [1.5, 1.25, 1][st.act]!) {
      // Got her. Up you come, out of harm's way.
      q.act('caught');
      q.lines = q.lines.map(() => new Line());
      q.bar.x = n.x;
      q.bar.y = n.y;
      q.by = q.tended = null;
      q.grip = false;
      q.set('hauled');
      break;
    }
    if (st.strung(e)) {
      yield* rest(e, w, st, 0.3);
      break;
    }
    yield;
  }
  e.setAnim('drum');
  yield* rest(e, w, st, q.state === 'gone' && q.t < 1 ? 1.9 : 0.35);
  yield* rise(e, w);
}

/** One hand has been caught, or has dropped. The other comes down to help: this is the moment. */
function* rescue(e: Enemy, w: World, st: Stage, o: Enemy): Brain {
  st.picked = e;
  st.picks = 0;
  e.setAnim('rush');
  const s = Math.abs(o.x) > 520 ? (o.x > 0 ? -1 : 1) : e.x < o.x ? -1 : 1;
  // It arrives in a state, and does not look where it is putting itself.
  const a = w.arena.resolve(o.x + s * 108, o.y - 4, 40), x = a.x, y = a.y, tell = [0.72, 0.64, 0.58][st.act]!;
  w.chalkCircle(e.id, x, y, HELP_R, tell);
  yield* glide(e, w, x, y, HIGH, tell - 0.14);
  yield* glide(e, w, x, y, 0, 0.14, (k) => k * k);
  w.emit({ e: 'strike', x, y: y + 10, kind: 'slam', r: HELP_R });
  if (dist(w.player.x, w.player.y, x, y) < HELP_R) w.hurt(1, x, y);
  e.setAnim('pick');
  const limp = st.limp(o), per = [0.5, 0.43, 0.37][st.act]!;
  for (let i = 0; i < 3; i++) {
    yield* wait(e, per);
    if (!st.needs(o)) {
      st.picked = null;
      st.picks = 0;
      w.dropChalk(e.id);
      yield* rest(e, w, st, 0.55);
      return void (yield* rise(e, w));
    }
    st.picks = i + 1;
    w.emit({ e: 'sfx', id: limp ? 'stitch' : 'twang', x: (e.x + o.x) / 2, y: o.y, power: 0.35 + i * 0.12 });
    // And you can take your hands off him.
    if (i === 0) w.chalkCircle(e.id, (e.x + o.x) / 2, (e.y + o.y) / 2, SHOO_R, per * 2);
  }
  w.emit({ e: 'strike', x: (e.x + o.x) / 2, y: (e.y + o.y) / 2, kind: 'slam', r: SHOO_R });
  if (dist(w.player.x, w.player.y, (e.x + o.x) / 2, (e.y + o.y) / 2) < SHOO_R) w.hurt(1, (e.x + o.x) / 2, (e.y + o.y) / 2);
  shove(w, (e.x + o.x) / 2, (e.y + o.y) / 2, SHOO_R);
  if (st.limp(o)) {
    o.n['limp'] = 0;
    for (const l of st.ownOf(o)) {
      l.cut = -1;
      l.hum = 1;
    }
  }
  if (st.strung(o)) {
    w.emit({ e: 'sfx', id: 'snip', x: o.x, y: o.y });
    while (!unpick(o, w, st)) yield;
  }
  st.helpT = 4;
  st.picked = null;
  st.picks = 0;
  yield* rest(e, w, st, 0.3);
  yield* rise(e, w);
}

/** Pulled over by the cord, or by a good tug: down on one side, feeling faint. */
function* stagger(e: Enemy, w: World, st: Stage): Brain {
  busy(e, 1.5);
  e.setAnim('swoon');
  yield* glide(e, w, e.x + sideOf(e) * 30, e.y - 14, 0, 0.26);
  yield* rest(e, w, st, 1.35);
  yield* rise(e, w);
}
function* dragged(e: Enemy, w: World, st: Stage, x: number, y: number): Brain {
  e.setAnim('dragged');
  const s = e.x < x ? -1 : 1;
  yield* glide(e, w, x + s * 88, y - 16, 0, 0.3, (k) => k * k);
  w.emit({ e: 'slam', x: e.x, y: e.y, power: 420 });
  pinned(e, w, st);
  e.setAnim('swoon');
  busy(e, 1.5);
  yield* rest(e, w, st, 1.7);
  yield* rise(e, w);
}
/** His own strings are cut. It turns out there is nothing else holding him up. */
function* collapse(e: Enemy, w: World, st: Stage): Brain {
  e.setAnim('limp');
  yield* glide(e, w, e.x, e.y, 0, 0.1 + heightOf(e) / 1100, (k) => k * k);
  w.emit({ e: 'strike', x: e.x, y: e.y + 10, kind: 'slam', r: 84 });
  pinned(e, w, st);
  // Until somebody sees to it.
  let t = 0;
  while (st.limp(e) && t < (st.lean && st.limp(st.other(e)) ? 4.2 : 9)) {
    t += w.dt;
    yield;
  }
  e.n['limp'] = 0;
  for (const l of st.ownOf(e)) l.cut = -1;
  e.setAnim('drum');
  yield* rest(e, w, st, 0.25);
  yield* rise(e, w);
}

/** Both on one thread. */
function* clapped(e: Enemy, w: World, st: Stage): Brain {
  const s = sideOf(e);
  // Still on its way in: the stage moves it.
  let guard = 0;
  while (st.clap && !st.clap.hit && guard++ < 400) yield;
  e.setAnim('clapped');
  yield* wait(e, 0.42);
  st.clap = null;
  e.setAnim('ouch');
  yield* glide(e, w, e.x + s * (e.n['way'] ?? 1) * 120, e.y - 20, HIGH, 0.35);
  yield* wait(e, 0.6);
}

/** A loop on the end of a cord. It comes after you; if it drops over you, he has you by that arm. */
function* noose(e: Enemy, w: World, st: Stage, sure = false): Brain {
  const p = w.player, s = sideOf(e), you = st.lean === 2, R = 62;
  busy(e, 2);
  st.nooseT = you ? 2.4 : 12;
  e.setAnim('twirl');
  w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y, power: 0.5 });
  const over = (x: number, y: number, rate: number): void => {
    const k = 1 - Math.exp(-rate * w.dt);
    e.x += (x - s * PINCH.x + (sure ? s * 40 : 0) - e.x) * k;
    e.y += (y - 84 - e.y) * k;
    seat(e, heightOf(e) + (150 - heightOf(e)) * k);
  };
  for (const end = clock(e) + 0.65; clock(e) < end; ) {
    over(p.x, p.y, 7);
    yield;
  }
  // A little slower than you can run; then it drops.
  let x = p.x, y = p.y;
  const c = !sure || s < 0 || you ? w.chalkCircle(e.id, x, y, R, 1.05) : null;
  for (const t0 = clock(e); clock(e) < t0 + 1.05; ) {
    if (sure) {
      // The first time, there is no getting out of it.
      x = p.x;
      y = p.y;
    } else if (clock(e) < t0 + 0.74) {
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1, v = Math.min(d, 226 * w.dt);
      x += (dx / d) * v;
      y += (dy / d) * v;
    }
    if (c) {
      c.x = x;
      c.y = y;
    }
    e.n['nx'] = x;
    e.n['ny'] = y;
    over(x, y, 14);
    yield;
  }
  if (p.state === 'dead' || (!sure && (dist(p.x, p.y, x, y) > R + 4 || p.state === 'lunge'))) {
    // Missed. He gropes about for it.
    e.setAnim('offer');
    yield* glide(e, w, x - s * PINCH.x, y - 70, 0, 0.16);
    w.emit({ e: 'slam', x, y, power: 200 });
    pinned(e, w, st);
    busy(e, 1.5);
    yield* rest(e, w, st, 1.2);
    return void (yield* rise(e, w));
  }
  st.ropes.push(new Rope(e, s, e.x + s * PINCH.x, e.y - heightOf(e) + PINCH.y, p.x, p.y - 12, you ? STOUT : 2));
  w.emit({ e: 'sfx', id: 'loop', x, y });
  if (you) return void (yield* rise(e, w));
  yield* lead(e, w, st);
}

/** Working you. He has to lean right down to do it, so you have got him too. */
function* lead(e: Enemy, w: World, st: Stage): Brain {
  const p = w.player, s = sideOf(e), r = st.ropeOf(e), BEAT = 0.95;
  if (!r) return;
  busy(e, 1.5);
  e.setAnim('lead');
  const t0 = w.t, until = w.t + 9;
  // With both hands on you they go turn about; alone, one hand keeps the old time.
  let k = 0, warned = false;
  const at = (i: number): number => t0 + 1 + (i * 2 + (s > 0 ? 1 : 0)) * BEAT;
  while (st.ropeOf(e) === r && w.t < until) {
    const on = st.strung(e);
    if (on) {
      if (e.anim !== 'held') e.setAnim('held');
      r.taut = damp(r.taut, 0, 6, w.dt);
      warned = false;
    } else {
      const a = w.arena.resolve(p.x + s * 168, p.y - 128, 40), dx = a.x - e.x, dy = a.y - e.y, d = Math.hypot(dx, dy) || 1, v = Math.min(d * 2.4, 190) * w.dt;
      e.x += (dx / d) * v;
      e.y += (dy / d) * v;
      seat(e, damp(heightOf(e), 30, 6, w.dt));
      if (e.anim === 'held') e.setAnim('lead');
    }
    while (at(k) < w.t - 0.02) k++;
    const left = at(k) - w.t;
    if (!warned && !on && left < 0.46) {
      warned = true;
      e.setAnim('heave');
      w.emit({ e: 'sfx', id: 'taut', x: e.x, y: e.y, power: 0.3 });
    }
    if (warned) r.taut = clamp01(1 - left / 0.46);
    if (warned && left <= w.dt) {
      warned = false;
      k++;
      e.setAnim('tug');
      r.taut = 0.15;
      const d = dist(e.x, e.y, p.x, p.y) || 1;
      if (p.state === 'free') {
        p.kx += ((e.x - p.x) / d) * 1180;
        p.ky += ((e.y - p.y) / d) * 1180;
      }
      w.emit({ e: 'sfx', id: 'twang', x: p.x, y: p.y, power: 0.7 });
      w.emit({ e: 'lungeEnd', x: p.x, y: p.y, hits: 0 });
    } else if (e.anim === 'tug' && e.animT > 0.32) e.setAnim('lead');
    yield;
  }
  if (st.ropeOf(e) === r) st.drop(r);
  yield* rest(e, w, st, 0.4);
  yield* rise(e, w);
}

/** Third act. He would like some applause, and you are where his hands meet. Twice: applause is not one clap. */
function* bravo(e: Enemy, w: World, st: Stage, j: Applause): Brain {
  const s = sideOf(e), p = w.player, REACH = 285, H = 66;
  busy(e, 2);
  for (let k = 0; k < 2; k++) {
    const tell = k ? 0.8 : 0.95;
    if (k && s < 0) {
      j.x = clamp(p.x + p.vx * 0.2, -330, 330);
      j.y = clamp(p.y + p.vy * 0.4, -290, 320);
    }
    e.setAnim('part');
    yield* glide(e, w, j.x + s * REACH, j.y, 96, k ? 0.3 : trip(e, j.x + s * REACH, j.y, 800) + 0.1);
    j.ready++;
    for (let g = 0; j.ready < k * 2 + 2 && !j.off && g < 90; g++) yield;
    if (!j.off) {
      if (s < 0) w.chalkLine(e.id, j.x - REACH + 60, j.y, j.x + REACH - 60, j.y, H * 2, tell);
      e.setAnim('wide');
      for (const end = clock(e) + tell; clock(e) < end && !j.off; ) yield;
    }
    if (j.off || st.strung(e) || st.strung(st.other(e))) {
      j.off = true;
      if (st.bravo === j) st.bravo = null;
      w.dropChalk(e.id);
      // On your thread it stays down; otherwise it is free to go and see to the other.
      busy(e, 1.5);
      if (st.strung(e)) yield* rest(e, w, st, 0.2);
      return void (yield* rise(e, w));
    }
    e.setAnim('smack');
    w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y });
    yield* glide(e, w, j.x + s * 38, j.y, 0, 0.17, (u) => u * u);
    if (s < 0) {
      w.emit({ e: 'strike', x: j.x, y: j.y, kind: 'slam', r: 130 });
      if (Math.abs(p.y - j.y) < H && Math.abs(p.x - j.x) < REACH - 60) w.hurt(2, j.x, j.y + (p.y > j.y ? -10 : 10));
    }
    pinned(e, w, st);
    e.setAnim('pressed');
    yield* wait(e, 0.12);
    if (st.strung(e) || st.strung(st.other(e))) break;
  }
  if (st.bravo === j) st.bravo = null;
  busy(e, 1.5);
  yield* rest(e, w, st, 1.75);
  yield* rise(e, w);
}

/** Up at the back, hands together, for the benefit of the gallery. */
function* flourish(e: Enemy, w: World, st: Stage): Brain {
  const s = sideOf(e);
  busy(e, 2);
  e.setAnim('ouch');
  yield* glide(e, w, s * 150, -150, HIGH - 40, 0.55);
  e.setAnim(st.act === 1 ? 'count' : 'wring');
  yield* wait(e, 1.15);
}

// ---- "all": what he does with it

/** One end of it. */
function* bear(e: Enemy, w: World, st: Stage): Brain {
  const b = st.bar!, s = sideOf(e), t0 = clock(e), x0 = e.x, y0 = e.y, h0 = heightOf(e);
  busy(e, 1);
  e.setAnim('reach');
  while (b.on && !b.bare) {
    const k = smoothstep(0, 0.36, clock(e) - t0), c = Math.cos(b.twist), u = s * b.grip;
    e.x = lerp(x0, b.x + u * c * Math.cos(b.tilt), k);
    e.y = lerp(y0, b.y + u * Math.sin(b.twist) * 0.32, k);
    seat(e, lerp(h0, b.h + 30 - u * Math.sin(b.tilt), k));
    if (k >= 1 && !b.ends.has(e)) {
      b.ends.add(e);
      e.setAnim('grip');
    }
    yield;
  }
  b.ends.delete(e);
}
/** One or two of them have come off. He is very patient about it. He has had to be. */
function* untie(e: Enemy, w: World, st: Stage): Brain {
  const b = st.bar!, s = sideOf(e), q = b.gone[0]?.tie;
  busy(e, 1);
  if (q) {
    e.setAnim('reach');
    yield* glide(e, w, q.x - s * PINCH.x, q.y - 40, 6, trip(e, q.x, q.y) + 0.2);
    e.setAnim('tie');
    for (const end = clock(e) + [1.15, 1, 0.85][st.act]!; clock(e) < end && b.gone.length && !st.strung(e); ) yield;
    if (!st.strung(e) && b.gone.length) {
      for (const z of b.gone) b.take(z);
      w.emit({ e: 'sfx', id: 'stitch', x: e.x, y: e.y, power: 0.6 });
    }
  }
  yield* rest(e, w, st, 0.3);
  if (b.on && !b.bare) yield* bear(e, w, st);
}
/** All of it, gone. Both of them come down after it, and never mind on what. */
function* snatch(e: Enemy, w: World, st: Stage): Brain {
  const b = st.bar!, s = sideOf(e), p = w.player, tell = [0.66, 0.6, 0.56][st.act]!;
  e.setAnim('jolt');
  yield* wait(e, 0.26);
  // One at each end of the line that has them.
  const at = b.gone.map((q) => q.tie!).sort((m, n) => (m.x - n.x) * -s)[0] ?? { x: b.x + s * 90, y: b.y - 60 }, a = w.arena.resolve(at.x + s * 8, at.y, 40), x = a.x, y = a.y;
  w.chalkCircle(e.id, x, y, HELP_R, tell);
  e.setAnim('rush');
  yield* glide(e, w, x, y, HIGH, tell - 0.14);
  yield* glide(e, w, x, y, 0, 0.14, (k) => k * k);
  w.emit({ e: 'strike', x, y: y + 10, kind: 'slam', r: HELP_R });
  if (dist(p.x, p.y, x, y) < HELP_R) w.hurt(1, x, y);
  pinned(e, w, st, 60);
  busy(e, 1.5);
  e.setAnim('grab');
  yield* rest(e, w, st, 0.9);
  // Nobody has pulled. In that case he will have it all back.
  // (Not the end she is still drawing.)
  const th = w.thread, k = Math.min(Math.max(-1, ...b.gone.map((q) => th.strokes.indexOf(q.tie!.s))), th.strokes.length - (th.drawing ? 2 : 1));
  for (const q of b.gone) b.take(q);
  if (k >= 0) w.snap('cut', k + 1);
  if (b.up.length) b.bare = false;
  yield* rise(e, w);
}

/** The world slows for an instant whenever something is caught. So does he. */
const beat = (w: World): number => (w.hushT > 0 ? w.dt * 0.55 : w.dt);
/** Up, over, and down, every one of them at once. `last`: and he lets go. */
function* stamp(w: World, st: Stage, b: Batten, last = false): Brain {
  const p = w.player, T = [1.08, 0.86, 0.72][st.act]!, up = b.up, x0 = b.x, y0 = b.y, z0 = b.z, on = BILL[b.cast.indexOf(w.rng.pick(up))]![3];
  const X = clamp(p.x + p.vx * T * 0.4 - on, -400, 400), Y = clamp(p.y + p.vy * T * 0.4, st.act === 2 ? 70 : -110, 290);
  b.x = X;
  b.y = Y;
  b.to = { x: X, y: Y };
  const at = new Map(up.map((q) => [q, b.place(b.cast.indexOf(q))]));
  b.x = x0;
  b.y = y0;
  for (const [q, a] of at) {
    q.act('hang');
    w.chalkCircle(q.e!.id, a.x, a.y, TREAD[q.kind], T);
  }
  for (let t = 0; t < T; t += beat(w)) {
    if (!b.on) return;
    const k = smoothstep(0, T * 0.72, t);
    b.x = lerp(x0, X, k);
    b.y = lerp(y0, Y, k);
    b.z = t < T - 0.13 ? lerp(z0, DANGLE + 92, smoothstep(0, T * 0.45, t)) : lerp(DANGLE + 92, 0, ((t - T + 0.13) / 0.13) ** 2);
    yield;
  }
  b.x = X;
  b.y = Y;
  b.z = 0;
  let n = 0;
  for (const [q, a] of at) {
    if (q.state !== 'up') continue;
    if (dist(p.x, p.y, a.x, a.y) < TREAD[q.kind]) w.hurt(1, a.x, a.y);
    if (n < 3) w.emit(n++ ? { e: 'slam', x: a.x, y: a.y, power: 200 } : { e: 'strike', x: a.x, y: a.y, kind: 'slam', r: TREAD[q.kind] });
    b.trip(q);
    if (last && q.state === 'up') b.loosen(q, 1.5);
  }
  if (last) return;
  for (const e of b.ends) e.setAnim('dip');
  // They all draw breath; and then there is one word out of every one of them, all along the row.
  w.emit({ e: 'sfx', id: 'puff', x: X, y: Y, power: 0.7 });
  for (const q of b.up) q.act('breath');
  const cast = b.cast;
  w.after(0.55, () => {
    if (st.over || st.clap || b.cast !== cast) return;
    const id = st.phrase++, dir = p.y > b.y - 40 ? 1.5708 : -1.5708;
    b.cast.forEach((q, i) => {
      if (q.state !== 'up') return;
      q.act('sing');
      note(w, { id: q.e!.id, x: q.e!.x, y: q.e!.y - 20 }, dir, id, i, 0, 150 + st.act * 14, 2, 10);
    });
  });
  for (let t = 0; t < 0.3; t += beat(w)) {
    b.z = DANGLE * smoothstep(0, 0.3, t);
    yield;
  }
  b.z = DANGLE;
  for (const e of b.ends) e.setAnim('grip');
}

/** He winds them up as far as they will go. Then he lets go. */
function* whirl(w: World, st: Stage, b: Batten): Brain {
  const p = w.player, T = [1.8, 1.7, 1.5][st.act]!, id = st.dolly!.id, x0 = b.x, y0 = b.y, z0 = b.z, way = w.rng.chance(0.5) ? 1 : -1;
  const X = clamp(p.x, -420, 420), Y = clamp(p.y, st.act === 2 ? 90 : -50, 150), sfx = (s: string, power: number): void => w.emit({ e: 'sfx', id: s, x: b.x, y: b.y, power });
  let warned = false, half = 0;
  b.to = { x: X, y: Y };
  for (let t = 0; t < T; t += beat(w)) {
    // Everybody is off it: there is nothing to let go of.
    if (b.bare || !b.on) return w.dropChalk(id);
    const k = smoothstep(0, T * 0.55, t);
    b.x = lerp(x0, X, k);
    b.y = lerp(y0, Y, k);
    b.z = lerp(z0, DANGLE, k);
    b.wound = smoothstep(0, T * 0.72, t);
    b.twist = b.wound * 18.85 * way;
    if (Math.floor(b.wound * 6) > half) sfx('tear_hit', 0.25 + 0.06 * ++half);
    if (!warned && t > T - 1) {
      warned = true;
      w.chalkCircle(id, X, Y, RING + 34, T - t);
    }
    yield;
  }
  sfx('reel', 1);
  b.ring = 1;
  b.turn = w.rng.angle();
  const G = 1.9;
  let swish = 0;
  for (let t = 0; t < G && b.on; t += beat(w)) {
    const k = t / G;
    b.wound = 1 - smoothstep(0, 0.2, k);
    b.twist = 18.85 * way * (1 - smoothstep(0, 0.8, k));
    b.turn -= way * lerp(6, 2.2, smoothstep(0.1, 1, k)) * beat(w);
    if (t > swish * 0.34) sfx('swipe', 0.7 - 0.1 * swish++);
    for (const q of b.up) {
      const e = q.foe!;
      if (k > 0.05 && dist(p.x, p.y, e.x, e.y) < e.r + 8) w.hurt(1, e.x, e.y);
      // A line left lying is a stick in the wheel.
      b.trip(q);
    }
    yield;
  }
  b.wound = b.twist = 0;
  // Back into line, and look as if it had been meant.
  for (let t = 0; t < 0.45; t += beat(w)) {
    b.ring = 1 - smoothstep(0, 0.45, t);
    yield;
  }
  b.ring = 0;
}

/** All of it, from the top. */
function* revue(w: World, st: Stage): Brain {
  const b = st.bar!, p = w.player;
  while (true) {
    if (!b.on) {
      // There is always another lot of them up in the flies. As soon as he has hold of it, down it comes.
      b.x = clamp(p.x * 0.4, -260, 260);
      b.y = st.act === 2 ? 90 : -20;
      b.z = 560;
      b.fill();
      b.on = true;
    }
    while (b.on && b.up.length + b.gone.length > SOME) {
      // (One thing at a time: whatever either hand is about to come down on comes first.)
      if (!b.ends.size || b.bare || !b.up.length || w.chalks.some((c) => c.owner === st.L.id || c.owner === st.R.id)) {
        yield;
        continue;
      }
      // Winding them up takes both hands. For the rest of it one can manage, and the other one would like a word with her itself.
      const wind = st.act > 0 && st.turns % 3 === 1;
      for (let t = 0; wind && t < 2.4 && b.ends.size < 2 && !b.bare; t += beat(w)) yield;
      if (b.bare || !b.ends.size || !b.up.length) continue;
      b.busy = true;
      b.shy = false;
      yield* (wind && b.ends.size > 1 ? whirl : stamp)(w, st, b);
      b.busy = false;
      // (Or every time, if she is standing where the rest of them cannot get at her.)
      if (!wind && ((st.act ? st.turns % 3 === 2 : st.turns % 2) || (st.act < 2 && p.y < b.y - 110)) && b.on && !b.bare && b.ends.size > 1) {
        const e = Math.abs(p.x - st.L.x) < Math.abs(p.x - st.R.x) ? st.L : st.R;
        st.order(e, slam(e, w, st, 1));
        st.task(e, 'slam');
        busy(e, 2);
      }
      st.turns++;
      // And there it all is, until somebody touches it. Whatever she leaves on it comes down on her again.
      for (let t = 0; t < [2.4, 1.9, 1.3][st.act]! && !b.shy; t += beat(w)) yield;
    }
    // Two or three are not worth holding on to. She may have those, since she is so fond of them: on her head.
    if (b.on && !b.bare && b.up.length && crowd(w) < CROWD) {
      b.busy = true;
      b.shy = false;
      yield* stamp(w, st, b, true);
    }
    b.on = b.busy = false;
    // Nobody has it, and nobody is above it either.
    if (b.down >= 0) {
      const n = st.claps;
      while (b.z > 10 - FLY) yield;
      for (let t = 0; t < 2.4 && st.claps === n; t += beat(w)) yield;
      b.down = -1;
    }
    for (let t = 0; b.z < 560; t += beat(w)) {
      b.z += (400 + 2400 * t) * beat(w);
      yield;
    }
    // (Whoever is still on it when it goes, goes with it.)
    for (const q of b.up) {
      q.e!.dead = true;
      q.e = null;
      q.set('gone');
    }
    while (st.clap) yield;
  }
}

/** "All": both hands on the one bar, unless something has come off it. */
const pickAll = (e: Enemy, w: World, st: Stage, job: (s: string, b: Brain) => Brain): Brain => {
  const b = st.bar!, o = st.other(e);
  // (Between two lots of them there is nothing to hold.)
  if (!b.on || (b.bare && b.gone.length <= SOME)) return hover(e, w, 0.2);
  if (b.bare) return job('snatch', snatch(e, w, st));
  if (b.gone.length && b.ends.size && st.doing[o.id] !== 'untie') return job('untie', untie(e, w, st));
  return job('bear', bear(e, w, st));
};

// ---- "you": she is the one on the strings tonight

/** Partners for her, for so many seconds. Anybody standing about is used first; the rest come off his fingers, within reason. */
const partners = (e: Enemy, w: World, st: Stage, places: readonly { x: number; y: number }[], sec: number): void => {
  let room = CROWD - crowd(w);
  const idle = w.enemies.filter((q) => q.def.id === 'pup-finger' && !q.dead && !q.strung && !q.yank && !q.toss && !w.chalks.some((c) => c.owner === q.id));
  places.forEach(({ x, y }, i) => {
    const dur = 0.44 + i * 0.03;
    idle.sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y));
    const old = idle.shift();
    if (!old && room-- <= 0) return;
    const q = old ?? w.spawn('pup-finger', e.x, e.y, { emerge: dur });
    q.emerge = dur;
    // (On its toes: there is no having it before it gets there.)
    q.toss = { x0: old ? q.x : e.x, y0: old ? q.y : e.y - heightOf(e) * 0.6, x1: x, y1: y, dur, hop: true };
    q.kx = q.ky = q.stun = 0;
    q.n['row'] = -1;
    if (!old) q.n['v'] = st.next++ % FINGERS;
    // They keep their places till the music stops.
    q.n['till'] = w.t + sec;
  });
};
/** Has her by one arm, and puts a cross of tape where he would like her. By the time it is down he has a good grip. `again`: how often he will call her straight back, if she comes alone. */
function* haul(e: Enemy, w: World, st: Stage, m: Mark, again: number): Brain {
  const p = w.player, r = st.ropeOf(e), o = st.other(e);
  busy(e, 2);
  while (true) {
    e.setAnim('lead');
    if (r) r.strands = r.of;
    w.emit({ e: 'sfx', id: 'stitch', x: m.x, y: m.y, power: 0.7 });
    // In line with the tape: whoever comes down the line comes through every one of them.
    partners(e, w, st, Array.from({ length: st.act ? 5 : 4 }, (_, i) => ({ x: m.x + m.ux * (66 + i * 46), y: m.y + m.uy * (66 + i * 46) })), m.T + 0.7);
    // At the head of the line, with his back to where she is going.
    const a = w.arena.resolve(m.x - m.ux * 112, m.y - m.uy * 112, 44), x = a.x, y = a.y;
    yield* glide(e, w, x, y, GRASP, Math.min(m.T * 0.45, trip(e, x, y)));
    w.emit({ e: 'sfx', id: 'stitch', x: m.x, y: m.y, power: 0.7 });
    e.setAnim('heave');
    while (!m.off && (m.t < m.T || p.state !== 'free')) {
      if (r) r.taut = clamp01(m.t / m.T) ** 2;
      if (p.state === 'dead' || st.ropeOf(e) !== r) m.off = true;
      yield;
    }
    if (m.off) break;
    st.pull(m);
    // (He puts his back into it. She may well find him on her way.)
    seat(e, 34);
    e.setAnim('tug');
    if (r) r.taut = 0.2;
    while (m.got < 0 && !m.off) yield;
    // One small doll is nothing to him. With half the company on the line as well, down he comes after it.
    if (m.with) {
      e.setAnim('swoon');
      yield* glide(e, w, e.x, e.y, 0, 0.16);
      w.emit({ e: 'slam', x: e.x, y: e.y, power: 260 });
      break;
    }
    if (m.off || st.strung(e)) break;
    // All by herself? He has hardly had to bend. Then she can come over here instead.
    yield* glide(e, w, e.x, e.y, GRASP, 0.08);
    if (again-- <= 0 || st.needs(e) || st.needs(o) || o.yank) {
      st.after(m);
      break;
    }
    const at = whereTo(w);
    m = st.mark(at.x, at.y, at.ux, at.uy, e, LAY[st.act]!);
  }
  if (r) r.taut = 0;
  busy(e, 1.5);
  yield* rest(e, w, st, m.with ? [1.3, 1.15, 1][st.act]! : ALONE * 0.3);
  yield* rise(e, w);
}
/** "Not there." And when she is where he wants her: "And now stay there." The other one sees to both. */
function* pat(e: Enemy, w: World, st: Stage, m: Mark, move: boolean): Brain {
  const p = w.player, act = st.act, tell = [0.8, 0.68, 0.6][act]!;
  busy(e, 2);
  e.setAnim('raise');
  // Wherever it is that she is standing now, it is not that.
  if (move) {
    yield* blow(e, w, st, m.T * 0.62, false, SHIFT_R);
    yield* wait(e, 0.2);
  }
  for (let next: Mark | undefined = m; next && !st.strung(e); ) {
    m = next;
    e.setAnim('raise');
    yield* glide(e, w, m.x + (m.ux < 0 ? -150 : 150), m.y - 20, HIGH + 10, move ? 0.3 : 0.5);
    // It is on its way before she is there.
    while (m.got < 0 && !m.off && st.led?.m !== m) yield;
    if (m.off) return void (yield* rise(e, w, 0.2));
    const a = w.arena.resolve(m.x, m.y, 40), x = a.x, y = a.y;
    w.chalkCircle(e.id, x, y, PAT_R, tell);
    yield* glide(e, w, x, y, HIGH + 24, tell - 0.13);
    e.setAnim('fall');
    yield* glide(e, w, x, y, 0, 0.13, (k) => k * k);
    e.setAnim('slam');
    w.emit({ e: 'strike', x, y: y + 12, kind: 'slam', r: PAT_R });
    if (dist(p.x, p.y, x, y) < PAT_R) w.hurt(1, x, y);
    shove(w, x, y, PAT_R);
    // On the spot where her thread has just stopped. He did say to stay.
    pinned(e, w, st, 46);
    chord(w, st, e, 8 + act * 2, 142 + act * 18, w.rng.angle(), act > 1);
    yield* wait(e, 0.16);
    // Called away again already, is she?
    next = st.marks.find((q) => q.by !== e && q.got < 0 && !q.off && !q.n);
    move = true;
  }
  // Nobody there to speak of? Then he is not stopping.
  busy(e, 1.5);
  if (!st.strung(e)) e.setAnim('drum');
  yield* rest(e, w, st, ALONE);
  yield* rise(e, w);
}

/** How big a star they dance. */
const POINT = 124;
/** One, two, three: three sides of a star, turn and turn about, and she has only to stand still for it. Then they both stop to be admired; and it is not finished. */
function* waltz(e: Enemy, w: World, st: Stage, ms: readonly Mark[], cx: number, cy: number): Brain {
  const p = w.player, s = sideOf(e), r = st.ropeOf(e);
  busy(e, 2);
  e.setAnim('count');
  if (r) r.strands = r.of;
  for (const m of ms) if (m.by === e) {
    // (Where he would be standing in front of it, he goes to one side: the one with the better view.)
    const view = (q: number): number => Math.min(...[...ms, { x: cx, y: cy }].map((o) => segDist2(o.x, o.y, m.x + q, m.y - 60, m.x + q, m.y - 200))), q = view(-180) > view(180) ? -180 : 180;
    const a = m.uy < -0.35 ? w.arena.resolve(m.x + q, m.y, 44) : w.arena.resolve(m.x - m.ux * 112, m.y - m.uy * 112, 44), x = a.x, y = a.y;
    yield* glide(e, w, x, y, GRASP, 0.42);
    e.setAnim('heave');
    while (!m.off && (m.t < m.T || p.state !== 'free' || st.led)) {
      if (r) r.taut = clamp01(1 - (m.T - m.t) / 0.5) ** 2;
      if (p.state === 'dead' || st.ropeOf(e) !== r) for (const q of ms) q.off = q.off || q.got < 0;
      yield;
    }
    if (m.off) break;
    st.pull(m);
    w.emit({ e: 'sfx', id: `pluck.c${3 + m.n}`, x: m.x, y: m.y, power: 0.8 });
    seat(e, 34);
    e.setAnim('tug');
    if (r) r.taut = 0.2;
    yield* wait(e, 0.16);
  }
  while (ms.some((m) => m.got < 0 && !m.off)) yield;
  if (r) r.taut = 0;
  busy(e, 1.5);
  if (!ms.some((m) => m.off)) {
    // Well? (If she was not in her place to begin with, he is not speaking to her.)
    if (ms[0]!.with) {
      e.setAnim('offer');
      yield* glide(e, w, cx + s * 204, cy - 4, 6, 0.36);
      yield* rest(e, w, st, st.act > 1 ? 1.1 : 2.2);
    }
    if (st.act > 1 && !st.needs(e) && !st.needs(st.other(e)) && st.doing[st.other(e).id] === 'waltz') yield* applaud(e, w, st, cx, cy);
  }
  yield* rise(e, w);
}
/** By the last act he does not wait to be clapped. He sees to it himself, in the middle of what they have danced; and if that is a star, it is a star he has put both hands into. */
function* applaud(e: Enemy, w: World, st: Stage, x: number, y: number): Brain {
  const p = w.player, s = sideOf(e), o = st.other(e), REACH = 285, H = 66, tell = 0.95;
  busy(e, 2);
  e.setAnim('part');
  yield* glide(e, w, x + s * REACH, y, 96, 0.3);
  e.setAnim('wide');
  if (s < 0) w.chalkLine(e.id, x - REACH + 60, y, x + REACH - 60, y, H * 2, tell);
  for (const end = clock(e) + tell; clock(e) < end; ) {
    // It takes two.
    if (st.doing[o.id] !== 'waltz') return w.dropChalk(e.id);
    yield;
  }
  e.setAnim('smack');
  w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y });
  yield* glide(e, w, x + s * 34, y, 0, 0.17, (u) => u * u);
  if (s < 0) {
    w.emit({ e: 'strike', x, y, kind: 'slam', r: 130 });
    if (Math.abs(p.y - y) < H && Math.abs(p.x - x) < REACH - 60) w.hurt(2, x, y + (p.y > y ? -10 : 10));
  }
  pinned(e, w, st, 60);
  e.setAnim('pressed');
  busy(e, 1.5);
  yield* rest(e, w, st, 1.4);
}
/** The first three of them, chalked out from where she is standing, and five to dance round in the middle. */
const steps = (w: World, st: Stage): { ms: Mark[]; x: number; y: number } | null => {
  const p = w.player, a0 = Math.hypot(p.x, p.y + 20) < 90 ? w.rng.angle() : Math.atan2(-20 - p.y, -p.x), x = p.x + Math.cos(a0) * POINT, y = p.y + Math.sin(a0) * POINT, way = w.rng.chance(0.5) ? 1 : -1;
  const at = (k: number): { x: number; y: number } => ({ x: x + Math.cos(a0 + Math.PI + way * k * 2.5133) * POINT, y: y + Math.sin(a0 + Math.PI + way * k * 2.5133) * POINT });
  for (let k = 1; k < 5; k++) if (!w.arena.inside(at(k).x, at(k).y, 30)) return null;
  const ms: Mark[] = [], T = [1.5, 1.5, 1.35][st.act]!, first = st.turns % 2 ? st.L : st.R;
  for (let k = 1; k < 4; k++) {
    const q = at(k), o = at(k - 1), d = dist(q.x, q.y, o.x, o.y), m = st.mark(q.x, q.y, (o.x - q.x) / d, (o.y - q.y) / d, k === 2 ? st.other(first) : first, T + (k - 1) * 0.62);
    m.n = k;
    m.rest = [2, 3, 4, 0].map(at);
    ms.push(m);
  }
  partners(first, w, st, [0, 1, 2, 3, 4].map((k) => ({ x: x + Math.cos(a0 + k * 1.2566) * POINT * 0.382, y: y + Math.sin(a0 + k * 1.2566) * POINT * 0.382 })), T + 3.8);
  return { ms, x, y };
};

/** What being pulled there from where she is standing would be worth to her: 0 nothing, 1 something, 2 worth standing here for. */
export const promise = (w: World, m: Mark): 0 | 1 | 2 => {
  const p = w.player, th = w.thread, pr = w.stats.pierceRadius;
  let n = 0;
  for (const e of w.enemies) {
    if (e.dead || e.yank || segDist2(e.x, e.y, p.x, p.y, m.x, m.y) > (e.r + pr) ** 2) continue;
    // Right through his own hand.
    if (e === m.by) return 2;
    if (!e.boss && !e.hidden && !th.has(e)) n++;
  }
  const line = (a: { x: number; y: number }, b: { x: number; y: number }): Stroke => ({ ...newStroke(a.x, a.y), x1: b.x, y1: b.y, hits: n, loaded: true });
  // (A dance is worth being in the right place for, if from here it would make the star.)
  const round = [p, m, ...m.rest.slice(0, 3), p];
  if (m.n) return m.n === 1 && readShape(round.slice(1).map((q, i) => line(round[i]!, q))).all.has('star') ? 2 : 1;
  // Nobody at all is no use to her, whatever it draws.
  if (!n) return 0;
  const s = readShape([...th.strokes.slice(-(w.stats.spool - 1)), line(p, m)], w.levels).shape;
  return n > 2 || (s !== null && s.mult > (th.shape?.mult ?? 0)) ? 2 : 1;
};

/** Where to put it, and which way the row runs: so that the far end of it is a step or two from where she is. She ought to have something to do. */
const whereTo = (w: World): { x: number; y: number; ux: number; uy: number } => {
  const p = w.player;
  // (And she has to be able to see it, both ends. There is less to be seen below her than there is above.)
  const seen = (x: number, y: number): boolean => Math.abs(x - p.x) < 440 && y - p.y < 185 && p.y - y < 330;
  let best = { x: 0, y: 0, ux: 0, uy: 1 }, bs = -Infinity;
  for (let k = 0; k < 60; k++) {
    // The end of the line, and then the line. (Never much up the stage from the tape: he would have to stand in the footlights to pull.)
    const a = w.rng.angle(), r = w.rng.range(115, 225), sx = p.x + Math.cos(a) * r, sy = p.y + Math.sin(a) * r, d = w.rng.range(-0.36, 3.5), ux = Math.cos(d), uy = Math.sin(d), x = sx - ux * 300, y = sy - uy * 300;
    if (!seen(sx, sy) || !seen(x, y) || !w.arena.inside(sx, sy, 24) || !w.arena.inside(x, y, 70) || !w.arena.inside(x - ux * 112, y - uy * 112, 30)) continue;
    const v = w.rng.next() - Math.hypot(x / 720, y / 400) * 0.6 - Math.abs(r - 150) / 140 * 0.5;
    if (v > bs) {
      bs = v;
      best = { x, y, ux, uy };
    }
  }
  return best;
};
/** "You": one of them leads, the other one sees that she stays where she has been put. */
const pickYou = (e: Enemy, w: World, st: Stage, job: (s: string, b: Brain) => Brain): Brain => {
  const o = st.other(e), p = w.player, partner = (o.n['busy'] ?? 0) < 1.2 && !st.needs(o) && !o.yank;
  // Off his strings? Not for long. He has had this loop ready since before she was born, and there is no getting out of the way of it.
  if (!st.ropeOf(e)) return st.nooseT <= 0 && st.doing[o.id] !== 'noose' ? job('noose', noose(e, w, st, true)) : hover(e, w, 0.2);
  if (!partner) return hover(e, w, 0.15);
  const both = (f: (h: Enemy) => [string, Brain]): Brain => {
    const [name, b] = f(o);
    st.order(o, b);
    st.task(o, name);
    busy(o, 2);
    return job(...f(e));
  };
  // From the second act on he dances with her now and then; in the third, every other time.
  const k = st.turns++, act = st.act, two = st.ropeOf(o) !== undefined, d = two && act && (act > 1 ? k % 2 === 1 : k % 3 === 2) ? steps(w, st) : null;
  if (d) {
    st.danced = w.t;
    return both((h) => ['waltz', waltz(h, w, st, d.ms, d.x, d.y)]);
  }
  const to = two && k % 2 ? o : e, at = whereTo(w), m = st.mark(at.x, at.y, at.ux, at.uy, to, LAY[act]!);
  // (The first time, she may stand where she likes.)
  return both((h) => (h === to ? ['haul', haul(h, w, st, m, act > 1 ? 2 : 1)] : ['pat', pat(h, w, st, m, k + act > 0)]));
};

const pick = (e: Enemy, w: World, st: Stage): Brain => {
  const o = st.other(e), g = st.girl, act = st.act, p = w.player;
  const job = (s: string, b: Brain): Brain => (st.task(e, s), b);
  // (Caught on the way up. In that case it is not up.)
  if (st.lean && st.strung(e)) return job('stagger', stagger(e, w, st));
  if (st.bar) return pickAll(e, w, st, job);
  if (st.lean === 2) return pickYou(e, w, st, job);
  // To begin with they both drop everything. Later one goes, and the other wants a word with you about it.
  if (g.state === 'loose' && g.t > 0.35 && (act === 0 || st.doing[o.id] !== 'fetch')) return job('fetch', fetch(e, w, st, g));
  const fallen = st.pups.find((q) => q.state === 'down' && !q.tended && q.t > [1.5, 1.2, 1][act]!);
  if (fallen) return job('mend', mendPup(e, w, st, fallen));
  const partner = (o.n['busy'] ?? 0) < 1.2 && !st.needs(o) && !o.yank;
  if (act >= 2 && st.bravoT <= 0 && partner && !st.ropes.length) {
    st.bravoT = 9;
    const j: Applause = { x: clamp(p.x, -330, 330), y: clamp(p.y, -290, 320), ready: 0, off: false };
    st.order(o, bravo(o, w, st, j));
    st.task(o, 'bravo');
    busy(o, 2);
    st.bravo = j;
    return job('bravo', bravo(e, w, st, j));
  }
  if (act >= 1 && st.nooseT <= 0 && !st.ropes.length && !st.strung(o)) {
    // The first time he makes a proper job of it: one for each arm.
    if (st.nooses++ > 0) return job('noose', noose(e, w, st));
    st.order(o, noose(o, w, st, true));
    st.task(o, 'noose');
    busy(o, 2);
    return job('noose', noose(e, w, st, true));
  }
  if (act >= 1 && st.duetT <= 0 && partner && !st.ropes.length) {
    st.duetT = 8;
    const d: Duet = { t0: w.t + 1.05, n: act === 1 ? 5 : 7, gap: act === 1 ? 0.46 : 0.41, off: false };
    st.order(o, scales(o, w, st, d, 1));
    st.task(o, 'scales');
    busy(o, 2);
    st.duet = d;
    return job('scales', scales(e, w, st, d, 0));
  }
  const free = (k: PupKind): Pup | undefined => st.pups.find((q) => q.kind === k && q.state === 'up' && q.t > 0.9 && !q.by && !!q.e && !q.held);
  // Anyone waiting in the flies is brought on.
  const idle = (k: PupKind): Pup | undefined => (free(k)?.aloft ? free(k) : undefined);
  const tenor = idle('tenor'), horse = act >= 1 ? idle('horse') : undefined, girl = st.bowT <= 0 ? free('girl') : undefined;
  const opts: { v: number; f: () => Brain }[] = [];
  // One hand on the boards, one hand for the company. He has only the two; but once he has been made to clap he stops being fair about it.
  if ((act > 0 || (!tenor && st.claps > 0) || o.n['floor'] !== 1) && !st.needs(o)) {
    if (st.strollT <= 0) opts.push({ v: 3, f: () => job('stroll', stroll(e, w, st)) });
    opts.push({ v: 3 + act * 2, f: () => job('slam', slam(e, w, st, 2 + act + (w.rng.chance(0.35) ? 1 : 0))) });
  }
  if (tenor) opts.push({ v: 5, f: () => job('bring', bring(e, w, st, tenor)) });
  if (horse) opts.push({ v: 5, f: () => job('bring', bring(e, w, st, horse)) });
  if (girl) opts.push({ v: 0.9, f: () => job('bow', bow(e, w, st, girl)) });
  if (!opts.length) return hover(e, w, 0.2);
  return w.rng.weighted(opts, (q) => q.v).f();
};

export const glove: EnemyDef = {
  id: 'puppeteer', name: 'After All I\'ve Done For You', about: 'Cannot leave the other hand alone. Thread both, then pull.', hp: 100, r: 46, mass: 60, speed: 0, weight: 0, contact: 0, cost: 99, loot: 0, rank: 'boss', fixed: true, thread: 'over',
  *brain(e, w) {
    // Whatever cut the last thing short, get back up out of reach first.
    while (true) {
      const st = stageOf(w);
      if (!st || !st.open || st.over) {
        yield;
        continue;
      }
      if (heightOf(e) < HIGH - 40) yield* rise(e, w, 0.4);
      // Somebody has seen to his strings.
      const own = st.ownOf(e);
      if (!st.limp(e) && own.every((l) => !l.whole)) for (const l of own) {
        l.cut = -1;
        l.hum = 1;
      }
      st.task(e, 'hover');
      yield* hover(e, w, [0.36, 0.2, 0.12][st.act]!);
      yield* pick(e, w, st);
    }
  },
  onHurt: (e, w) => {
    const st = stageOf(w);
    if (!st) return;
    const o = st.other(e);
    // One pair of hands: what one has taken this pull, the other has too.
    o.n['burst'] = e.n['burst'] ?? 0;
    o.n['burstT'] = e.n['burstT'] ?? 0;
    if (e.hp <= 0) {
      // Not like that. He gets to make a scene.
      e.hp = o.hp = 1;
      e.invuln = o.invuln = Infinity;
      st.over = true;
    } else o.hp = e.hp;
  },
};

// ------------------------------------------------------------------ the company

const hang = function* (): Brain {
  while (true) yield;
};
/** Beaten while still tied on: limp, up into the flies, and down again good as new. */
const unkillable: NonNullable<EnemyDef['onHurt']> = (e, w) => {
  const st = stageOf(w), q = st?.pupOf(e);
  if (!st || !q || e.hp > 0 || q.whole === 0 || q.state !== 'up') return;
  e.hp = e.maxHp;
  e.invuln = 1;
  if (q.by) st.release(q.by);
  q.act('caught');
  q.set('hauled');
  w.emit({ e: 'sfx', id: 'reel', x: e.x, y: e.y, power: 0.7 });
};

/** Wound up and left to it. */
const perform = (go: (e: Enemy, w: World, st: Stage, q: Pup) => Brain): EnemyDef['brain'] => function* (e, w) {
  while (true) {
    const st = stageOf(w), q = st?.pupOf(e);
    if (!st || !q || q.turn <= 0 || q.state !== 'up' || q.by || q.aloft || e.strung || st.over) yield;
    else {
      yield* go(e, w, st, q);
      yield;
    }
  }
};
/** A tenor. He was only ever here for the season. */
export const tenor: EnemyDef = { id: 'pup-tenor', name: 'The Tenor', about: 'His notes are tied together. Take one and you have the song.', kind: 'fluff', hp: 30, r: 21, mass: 1.8, speed: 0, weight: 9, contact: 0, cost: 99, loot: 2, flying: true, thread: 'catch', brain: perform(aria), onHurt: unkillable };
/** What he left on. */
export const horse: EnemyDef = { id: 'pup-horse', name: 'The Horse', about: 'Runs through your thread and takes the end of it along.', kind: 'fluff', hp: 46, r: 27, mass: 3, speed: 0, weight: 13, contact: 0, cost: 99, loot: 3, flying: true, thread: 'over', brain: perform(gallop), onHurt: unkillable };

/** How far a finger puppet jumps. */
const LEAP = 170;
/** Finger puppets, five to a hand. Some come on in a row, arms linked, kicking; some just come. Get too close and they mean it. */
export const finger: EnemyDef = {
  id: 'pup-finger', name: 'Finger Puppet', about: 'Five to a hand. You may as well take the hand.', kind: 'fluff', hp: 7, r: 13, mass: 0.6, speed: 108, weight: 4, contact: 1, cost: 1, loot: 0.6,
  *brain(e, w) {
    const wob = w.rng.angle();
    let cool = clock(e) + w.rng.range(0.8, 1.6);
    while (true) {
      // Left standing in a row, when the row has gone.
      if (e.n['off'] !== undefined && !e.strung) {
        const a = e.n['off'], far = e.n['far'] ?? 0;
        delete e.n['off'];
        if (far > 40 && far < 420) {
          stop(e);
          e.face = a;
          e.setAnim('ready');
          if (!(yield* windUp(e, w, w.chalkLine(e.id, e.x, e.y, e.x + Math.cos(a) * far, e.y + Math.sin(a) * far, 28, KICK.tell), KICK.tell))) continue;
          e.setAnim('leap');
          yield* rush(e, w, a, KICK.v, far);
          e.setAnim('dizzy');
          stop(e);
          yield* wait(e, KICK.puff);
        }
        continue;
      }
      const p = w.toPlayer(e), row = stageOf(w)?.rows[e.n['row'] ?? -1];
      const cued = row !== undefined && row.cue > (e.n['cued'] ?? 0);
      if (cued) e.n['cued'] = row.cue;
      if (cued && w.t - row.cue < 0.2 && !e.strung) {
        // Five, six, seven, eight. All of them, straight ahead: a wall, for whoever does not sew it up first.
        const a = row.dir > 0 ? 0 : Math.PI;
        stop(e);
        e.face = a;
        e.setAnim('ready');
        if (!(yield* windUp(e, w, w.chalkLine(e.id, e.x, e.y, e.x + row.dir * KICK.far, e.y, 28, KICK.tell), KICK.tell))) continue;
        e.setAnim('leap');
        yield* rush(e, w, a, KICK.v, KICK.far);
        e.setAnim('dizzy');
        stop(e);
        yield* wait(e, KICK.puff);
        continue;
      }
      // Come up behind them, or leave too few of them to hold hands, and it is every one for itself.
      if (row && (row.turns < 0 || (p.d < 150 && p.x * row.dir < 0))) e.n['row'] = -1;
      if (!row && clock(e) > cool && p.d < 185 && !e.strung && w.mayStrike(e, 0.9)) {
        // It goes exactly where the chalk says, and not one step after you.
        const a = Math.atan2(p.y, p.x);
        stop(e);
        e.face = a;
        e.setAnim('ready');
        if (!(yield* windUp(e, w, w.chalkLine(e.id, e.x, e.y, e.x + Math.cos(a) * LEAP, e.y + Math.sin(a) * LEAP, 22, 0.5), 0.5))) continue;
        e.setAnim('leap');
        w.emit({ e: 'sfx', id: 'swipe', x: e.x, y: e.y, power: 0.35 });
        yield* rush(e, w, a, 390, LEAP);
        e.setAnim('dizzy');
        stop(e);
        yield* wait(e, 0.55);
        cool = clock(e) + w.rng.range(0.6, 1.8);
        continue;
      }
      if (row) {
        const tx = row.x, ty = clamp(row.y + (e.n['at'] ?? 0) * 43, -370, 370), dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1, v = Math.min(190, d * 7);
        e.vx = (dx / d) * v;
        e.vy = (dy / d) * v;
        e.face = row.dir > 0 ? 0 : Math.PI;
        e.n['beat'] = row.t;
      } else {
        const s = Math.sin(clock(e) * 1.9 + wob) * 0.5;
        e.vx += ((p.x - p.y * s) * e.def.speed - e.vx) * Math.min(1, 7 * w.dt);
        e.vy += ((p.y + p.x * s) * e.def.speed - e.vy) * Math.min(1, 7 * w.dt);
        e.face = Math.atan2(p.y, p.x);
        e.n['beat'] = clock(e) + wob;
      }
      e.setAnim('kick');
      yield;
    }
  },
};

/** Nobody. The frame is hung from the bosses in it, and his hands are a long way over the stage: this keeps their eyes in the picture. */
export const dolly: EnemyDef = { id: 'pup-dolly', name: '', hp: 1, r: 1, mass: 1e6, speed: 0, weight: 0, contact: 0, cost: 99, loot: 0, rank: 'boss', fixed: true, brain: hang };

// ------------------------------------------------------------------ scenery (nothing here can be touched)

const scenery = (id: string): PropDef => ({ id, r: 10, solid: false, fixed: true, weight: 0, mass: 1e6 });
export const SET = scenery('pup-set'), FLIES = scenery('pup-flies'), HOUSE = scenery('pup-house'), FOOTLIGHT = scenery('pup-foot'), SPOT = scenery('pup-spot'), EMPTY = scenery('pup-empty');
/** A small girl who sings. She never hurt anybody. He keeps making her bow. */
export const GIRL: PropDef = { ...scenery('pup-girl'), name: 'A Small Girl', about: 'Cut both her strings and she walks off. He takes it badly.' };
const place = (w: World, d: PropDef, x: number, y: number): Prop => {
  const p = w.addProp(d, x, y);
  // Spoken for, as far as needles and pulls are concerned.
  p.yank = -1;
  return p;
};

const hooksFor = (st: Stage): Hooks => ({
  tick: (_w, dt) => st.tick(dt),
  lunge: (_w, c) => {
    const l = st.led;
    if (!l || l.go) return;
    l.go = true;
    c.dx = l.dx;
    c.dy = l.dy;
    c.dist = l.d;
  },
  tally: (w, t) => {
    // Shadows of old threads are counted too, and he is not on those.
    if (t.beads < 1 || t.thread !== w.thread) return;
    t.chips += st.tufts.length * 2;
    if (st.lean === 2) for (const b of w.thread.beads) if (st.his.has(w.thread.strokes[b.k]!)) t.chips += b.ent.weight * w.stats.beadWeight;
    if (st.both()) t.final *= CLAP;
  },
  damage: (_w, c) => {
    if (c.ent === st.L || c.ent === st.R) c.amount *= st.tired;
  },
  pull: (w, c, th) => {
    if (th === w.thread) st.onPull(c);
  },
  knot: (_w, c) => st.onKnot(c),
  pierce: (w, q) => {
    const th = w.thread, k = th.strokes.length - 1;
    if (q.ent === st.L || q.ent === st.R) st.hang(q.ent as Enemy, th.strokes[k]!, q.x, q.y);
    if (q.ent.etype === 'enemy') st.bar?.pierced(q.ent as Enemy);
    if (q.ent.etype !== 'shot' || q.again) return;
    const s = q.ent as Shot, id = s.n['phrase'];
    if (!id) return;
    // Tied notes: the whole phrase comes along.
    for (const o of w.shots) {
      if (o === s || o.dead || o.strung || o.yank || o.n['phrase'] !== id || th.has(o)) continue;
      o.vx = o.vy = 0;
      const m = s.n['ring'] ?? 0, d = (o.n['i'] ?? 0) - (s.n['i'] ?? 0), j = m && Math.abs(d) > m / 2 ? d - Math.sign(d) * m : d;
      w.catch({ ent: o, how: 'snagged', k, u: Math.max(0, th.drawn + j * 9), hx: q.x + q.dx * j * 12, hy: q.y + q.dy * j * 12, t: w.t });
      w.emit({ e: 'snag', ent: o, x: o.x, y: o.y, n: th.beads.length });
    }
  },
});

/** On they come from one side or the other, arms linked. */
const enterRow = (w: World, st: Stage, n: number): void => {
  const p = w.player, s: 1 | -1 = p.x > 220 ? -1 : p.x < -220 ? 1 : w.rng.chance(0.5) ? 1 : -1, y = clamp(p.y + w.rng.spread(150), -210, 260), x = s * 500;
  st.rows.push({ x, y, dir: -s as 1 | -1, t: 0, turns: 0, cool: 0.6, cue: 0 });
  for (let i = 0; i < n; i++) {
    const at = i - (n - 1) / 2, q = w.spawn('pup-finger', s * 690, clamp(y + at * 30, -370, 370), { emerge: 0.5 + i * 0.04 });
    q.toss = { x0: q.x, y0: q.y, x1: x, y1: clamp(y + at * 43, -370, 370), dur: 0.5 + i * 0.04 };
    q.n['row'] = st.rows.length - 1;
    q.n['at'] = at;
    q.n['v'] = st.next++ % FINGERS;
  }
};

/** Keep the company up to strength and the rows moving. */
const manage = (w: World, st: Stage, dt: number): void => {
  const p0 = w.player;
  if (st.spot) {
    const p = w.player, g = st.girl.e, e = heightOf(st.L) < heightOf(st.R) ? st.L : st.R;
    const [x, y] = st.lean ? [p.x, p.y] : st.act === 0 ? (g ? [g.x, g.y] : [0, -60]) : st.act === 1 ? [p.x, p.y] : [e.x, e.y];
    st.spot.x = damp(st.spot.x, x, 3, dt);
    st.spot.y = damp(st.spot.y, y, 3, dt);
  }
  if (st.bar) return;
  st.nooseT -= dt;
  st.bravoT -= dt;
  st.duetT -= dt;
  st.strollT -= dt;
  st.bowT -= dt;
  for (const q of st.pups) {
    if (q.state !== 'gone' || (q.kind === 'horse' && st.act < 1)) continue;
    q.back -= dt;
    if (q.back > 0) continue;
    const x = q.kind === 'girl' ? w.rng.spread(90) : (q.kind === 'tenor' ? 1 : -1) * w.rng.range(210, 380), y = q.kind === 'girl' ? -130 : w.rng.range(-150, 90);
    st.enter(q, x, y);
    w.emit({ e: 'sfx', id: 'reel', x, y, power: 0.4 });
  }
  // While he has you on a string the rest of them carry on without him; and later on they know the show by heart.
  const idle = st.ropes.length ? 1 : [Infinity, 5.5, 4][st.act]!;
  for (const q of st.pups) if (q.kind !== 'girl' && q.foe && q.state === 'up' && !q.by && !q.held && q.turn <= 0 && q.aloft && (q.rest += dt) > idle) {
    q.rest = 0;
    q.want = 0;
    q.turn = 3;
    q.stay = 1;
    q.bar.x = q.kind === 'horse' ? Math.sign(q.bar.x || 1) * LANE : clamp(p0.x + (q.bar.x > p0.x ? 280 : -280), -600, 600);
    q.bar.y = clamp(p0.y - 60, -200, 280);
    q.act(q.kind === 'horse' ? 'rear' : 'breath');
  }
  st.rows.forEach((r, i) => {
    r.t += dt;
    r.cool -= dt;
    if (r.t < 1 || r.turns < 0) return;
    const line = w.enemies.filter((e) => !e.dead && !e.strung && !e.yank && e.def.id === 'pup-finger' && e.n['row'] === i), lead = line[0];
    if (!lead || line.length < 3) {
      r.turns = -1;
      return;
    }
    const since = w.t - r.cue, far = (p0.x - r.x) * r.dir;
    if (r.cue && since < KICK.tell + KICK.far / KICK.v + KICK.puff) {
      if (since > KICK.tell && since - dt <= KICK.tell) {
        r.x += r.dir * KICK.far;
        w.emit({ e: 'sfx', id: 'swipe', x: r.x, y: r.y, power: 0.7 });
      }
      return;
    }
    if (r.cool <= 0 && far > 20 && far < KICK.far + 20 && Math.abs(p0.y - r.y) < 110 && Math.abs(r.x + r.dir * KICK.far) < 690 && w.mayStrike(lead, 1.3)) {
      r.cue = w.t;
      r.cool = 3;
      w.emit({ e: 'sfx', id: 'drum', x: r.x, y: r.y, power: 0.8 });
      return;
    }
    r.x += r.dir * 112 * dt;
    if (Math.abs(r.x) > 610 && Math.sign(r.x) === r.dir) {
      r.dir = -r.dir as 1 | -1;
      r.turns++;
    }
  });
  if (st.lean) return;
  // Never leave her with nothing to throw: they are queueing in the wings.
  let loose = 0;
  for (const e of w.enemies) if (!e.dead && !e.strung && !e.yank && e.def.id === 'pup-finger') loose++;
  st.cueT -= dt * (loose < 3 ? 2.4 : 1);
  if (st.cueT <= 0) {
    st.cueT = [2.5, 2.3, 2][st.act]!;
    if (loose < 10) enterRow(w, st, loose < 6 ? 5 : 3);
  }
};

/** Boards, a mark to stand on, and what has been dropped here over thirty-one years. */
const sewn = new WeakSet<Emb>();
const BOARDS: FloorPalette = {
  ground: [{ color: 0xab8860 }, { color: 0xa5815b }, { color: 0xb18e66 }],
  accent: [{ color: 0xa5815b }],
  binding: { color: 0x5d2f52, weave: 4 as Weave },
  quilting: 0xc9ac82, scatterCount: 26, plain: true,
  scatter: (e, x, y, r) => {
    if (!sewn.has(e)) {
      sewn.add(e);
      // Planks run across, so that everything hanging from above stands out against them.
      for (let j = 0; j < 20; j++) {
        const v = -400 + j * 40, half = j >= 16 ? 556 : 716;
        if (j) {
          for (let u = -half; u < half; u += 13) e.line(u, v + r.spread(0.5), u + 14, v + r.spread(0.5), 0x6d4f36, { w: 2, gloss: 0.1, shadow: 0.3 });
          for (let u = -half; u < half; u += 26) if (r.chance(0.7)) e.line(u, v + 2.2, u + 20 + r.spread(7), v + 2.2, 0xcfae84, { w: 1.2, gloss: 0.3, shadow: 0 });
        }
        // butt ends, and the nails that hold them
        for (let u = -half + r.range(60, 260); u < half - 40; u += r.range(260, 420)) {
          e.line(u, v + 2, u, v + 38, 0x6d4f36, { w: 2, gloss: 0.1, shadow: 0.3 });
          for (const s of [-1, 1]) for (const q of [9, 31]) e.knot(u + s * 8, v + q, 1.8, 0x5a4a44, { gloss: 0.8 });
        }
        // grain
        for (let i = 0; i < 9; i++) {
          const u = r.spread(half - 60), q = v + r.range(8, 33), l = r.range(26, 80);
          e.back([u, q, u + l * 0.4, q + r.spread(2.4), u + l, q + r.spread(1.6)], r.chance(0.5) ? 0x977450 : 0xbd9a70, { w: 1.3, len: 9, gloss: 0.2, shadow: 0 });
        }
      }
      // Centre stage: a star let into the wood, with a ring round it.
      const ring = (R: number, c: number, w: number): void => {
        const p: number[] = [];
        for (let i = 0; i < 72; i++) p.push(Math.cos((i / 72) * 6.2832) * R, Math.sin((i / 72) * 6.2832) * R);
        e.satinPath(p, w, c, { w: 2, closed: true, gloss: 0.4, shadow: 0.3 });
      };
      ring(152, 0x7b5a3c, 9);
      ring(141, 0xc7a672, 3);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.2832 - Math.PI / 2, R = i % 4 === 0 ? 132 : i % 2 === 0 ? 96 : 62, b = 0.2, k = 26;
        const at = (q: number, d: number): [number, number] => [Math.cos(a + q) * d, Math.sin(a + q) * d];
        for (const s of [-1, 1]) e.satin([...at(0, R), ...at(s * b * 1.9, k), 0, 0], s < 0 ? 0xc7a676 : 0x80603f, a + s * 0.5, { w: 2, gloss: 0.45, shadow: 0.15 });
      }
      // Two bits of tape. Stand here.
      for (const q of [0.7, -0.75]) e.satinPath([-Math.cos(q) * 17, 236 - Math.sin(q) * 17, Math.cos(q) * 17, 236 + Math.sin(q) * 17], 8, 0xe3dccb, { w: 1.7, gloss: 0.2 });
    }
    if (Math.hypot(x, y) < 170) return;
    const k = r.next();
    if (k < 0.45) {
      // petals off a bouquet
      const c = r.pick([0xe6d3c4, 0xd7b5b4, 0xc9b6cc]);
      for (let i = r.int(2, 5); i > 0; i--) {
        const a = r.angle(), u = x + r.spread(26), v = y + r.spread(18), l = r.range(6, 9);
        for (let q = -2; q <= 2; q++) e.line(u - Math.sin(a) * q * 1.3, v + Math.cos(a) * q * 1.3, u - Math.sin(a) * q * 1.3 + Math.cos(a) * l * (1 - Math.abs(q) * 0.2), v + Math.cos(a) * q * 1.3 + Math.sin(a) * l * (1 - Math.abs(q) * 0.2), c, { w: 1.6, gloss: 0.5, shadow: 0.3 });
      }
    } else if (k < 0.75) for (let i = r.int(2, 5); i > 0; i--) e.sequin(x + r.spread(24), y + r.spread(18), r.range(1.8, 3), r.pick([0xc7b07a, 0x9fb0b8, 0xb79ab8]), { shadow: 0.4 });
    else {
      // a pin somebody will swear at
      const a = r.angle();
      e.line(x, y, x + Math.cos(a) * 20, y + Math.sin(a) * 20, 0xcfd6dc, { w: 1.2, gloss: 1 });
      e.bead(x, y, 2.4, 0xe9e2d2);
    }
  },
};
/** The house is dark. What light there is, is on you. */
const HOUSE_DOWN: Mood = {
  ambient: 0x8a82c2, ambientK: 0.44, key: 0xffd9ac, keyK: 0.7, keyDir: [-0.34, -0.66, 0.64],
  void0: 0x0c0714, void1: 0x23112a, lift: [0.004, 0, 0.012], gain: [1.05, 0.99, 0.96], sat: 1.08, contrast: 1.07, vignette: 0.46, bloom: 0.4,
};

export const PUPPETEER: BossDef | null = {
  id: 'puppeteer', saying: 'After all I\'ve done for you', band: 2, music: 'strings',
  mask: ['#########', '#########', '#########', '#########', '.#######.'],
  start: { x: 0, y: 210 },
  leans: [
    { id: 'bar', saying: 'After *all* I\'ve done for you', about: 'Everything he ever made, on one bar. What you leave him lands on you. One line goes across the lot.' },
    { id: 'led', saying: 'After all I\'ve done for *you*', about: 'He has you on strings tonight. He says where to. Where from is up to you. Never come alone.' },
  ],
  floor: BOARDS, mood: HOUSE_DOWN,
  enemies: [glove, tenor, horse, finger, dolly],
  props: [SET, FLIES, HOUSE, FOOTLIGHT, SPOT, EMPTY, GIRL],
  lines: ['After all I\'ve done for you.', 'I gave that up for you, you know.', 'Well. Don\'t you worry about me.', 'I never asked for thanks.'],
  setup: (w, d) => {
    place(w, SET, 0, -398);
    place(w, HOUSE, 0, 5000);
    place(w, FLIES, 0, 9000);
    w.hazard({ kind: 'pup-boards', x: 0, y: 0, dur: Infinity, dmg: 0 });
    for (let i = -3; i <= 3; i++) place(w, FOOTLIGHT, i * 176, 398);
    const L = w.spawn('puppeteer', -170, -60), R = w.spawn('puppeteer', 170, -60);
    // (With both hands full he has fewer notes to spare, and there is a good deal less to throw at him.)
    const hp = Math.round(strainAt(d) * [20, 15.5, 16][w.n['lean'] ?? 0]!);
    for (const [e, s] of [[L, -1], [R, 1]] as const) {
      e.maxHp = e.hp = hp;
      e.n['side'] = s;
      seat(e, 640);
      e.setAnim('grip');
    }
    w.boss = { name: 'After all I\'ve done for you', hp, max: hp, phase: 0 };
    const st = new Stage(w, L, R), cam = w.spawn('pup-dolly', 0, 0);
    cam.hidden = true;
    cam.yank = -1;
    cam.y = cam.py = -900;
    st.dolly = cam;
    st.spot = place(w, SPOT, 0, -60);
    w.hooks.push(hooksFor(st));
  },
  *script(w) {
    const st = stageOf(w)!, { L, R } = st, b = w.boss!;
    say(w, 0);
    // House lights down. In they come, with the company.
    if (st.lean) {
      // The small girl has the night off. She has come to see who is on instead.
      const g = st.girl;
      st.enter(g, 436, -322);
      g.z = 0;
      g.dir = -1;
      g.lines = g.lines.map(() => Object.assign(new Line(), { cut: 9 }));
      g.set('loose');
      g.act('look');
    }
    if (st.bar) yield* allOn(w, st);
    else if (st.lean) yield* youOn(w, st);
    else {
      st.enter(st.pups[0]!, -170, -60);
      st.enter(st.pups[1]!, 170, -60);
      for (const [q, e] of [[st.pups[0]!, L], [st.pups[1]!, R]] as const) {
        q.by = e;
        q.grip = true;
        q.want = 0;
      }
      for (let t = 0; t < 1.25; t += w.dt) {
        const k = smoothstep(0, 1.1, t);
        for (const e of [L, R]) seat(e, lerp(640, HIGH, k));
        yield;
      }
      for (const q of st.pups) q.act('bow');
      for (let t = 0; t < 0.75; t += w.dt) yield;
      for (const e of [L, R]) st.release(e);
      for (const q of st.pups) q.stay = 0.5;
    }
    st.open = true;
    const show = st.bar ? revue(w, st) : null;
    while (!st.over) {
      show?.next();
      b.hp = Math.min(L.hp, R.hp);
      const k = b.hp / b.max;
      // One act at a time, however hard he was hit.
      if (st.act < 2 && k <= (st.act ? 0.33 : 0.66)) {
        const now = (st.act = b.phase = st.act + 1);
        st.actT = 0;
        say(w, now);
        w.slowmo(0.35, 0.5);
        for (const s of w.shots) if (!s.strung) w.endShot(s);
        for (const e of [L, R]) {
          e.n['limp'] = 0;
          if (!st.clap) {
            st.slip(e);
            st.order(e, flourish(e, w, st));
            busy(e, 2);
          }
        }
        st.nooseT = now === 1 ? 0 : 7;
        st.bravoT = 1.2;
        st.duetT = now === 1 ? 6 : 5;
        if (!st.lean) for (const q of st.pups) if (q.state === 'gone') q.back = Math.min(q.back, 0.8);
        // (And what is new comes first. But nobody wants to dance twice running.)
        if (st.lean) st.turns = st.lean === 2 && (now === 1 || w.t - st.danced < 9) ? 2 : 1;
      }
      st.actT += w.dt;
      manage(w, st, w.dt);
      yield;
    }
    b.hp = 0;
    yield* finale(w, st);
  },
};

/** "All": the whole bill comes on together, and takes its bow before anybody has asked for one. */
function* allOn(w: World, st: Stage): Brain {
  const b = st.bar!;
  b.y = 170;
  b.z = 480;
  b.fill();
  // (Hands off. It has not started yet.)
  b.on = b.shy = true;
  for (const e of [st.L, st.R]) b.ends.add(e);
  for (let t = 0; t < 2; t += w.dt) {
    b.z = lerp(480, 150, smoothstep(0, 1, t));
    for (const q of b.up) q.act(t < 1.2 ? 'hang' : q.kind === 'horse' ? 'rear' : q.kind === 'tenor' ? 'sing' : 'kick');
    for (const e of [st.L, st.R]) {
      e.x = b.x + sideOf(e) * b.grip;
      e.y = b.y;
      seat(e, b.h + 30);
    }
    yield;
  }
  for (const q of b.up) q.act('hang');
  for (const e of [st.L, st.R]) {
    st.order(e, bear(e, w, st));
    st.task(e, 'bear');
  }
}

/** "You": nobody comes on at all. There is one on already, and he has had her by the arms since before the lights went down. */
function* youOn(w: World, st: Stage): Brain {
  const p = w.player;
  for (const e of [st.L, st.R]) {
    const s = sideOf(e);
    e.setAnim('lead');
    st.ropes.push(new Rope(e, s, e.x + s * PINCH.x, e.y - 640 + PINCH.y, p.x, p.y - 12, STOUT));
  }
  let bow = 0;
  for (let t = 0; t < 2; t += w.dt) {
    const k = smoothstep(0, 1.1, t);
    for (const e of [st.L, st.R]) {
      e.x = lerp(e.x, p.x + sideOf(e) * 150, 1 - Math.exp(-4 * w.dt));
      e.y = lerp(e.y, p.y - 90, 1 - Math.exp(-4 * w.dt));
      seat(e, lerp(640, 150, k));
    }
    // "Say good evening."
    if (t > 1.3 + bow * 0.34 && bow < 2) {
      for (const r of st.ropes) r.taut = 1;
      for (const e of [st.L, st.R]) e.setAnim('tug');
      if (p.state === 'free') p.ky -= 380;
      w.emit({ e: 'sfx', id: 'twang', x: p.x, y: p.y, power: 0.4 + bow++ * 0.2 });
    }
    for (const r of st.ropes) r.taut = damp(r.taut, 0, 7, w.dt);
    yield;
  }
}

/** One hand goes. The other bends down to help it. */
function* finale(w: World, st: Stage): Brain {
  const { L, R } = st;
  w.slowmo(0.25, 1.0);
  w.chalks = [];
  for (const s of w.shots) w.endShot(s);
  for (const e of [L, R]) {
    st.slip(e);
    st.release(e);
    e.brain = hang();
    e.yank = -1;
    e.stun = e.n['worn'] = 0;
  }
  for (const r of st.ropes.slice()) st.drop(r);
  // Nobody goes on performing at her once he is beaten.
  for (const q of st.pups) {
    q.turn = 0;
    if (q.foe) q.foe.brain = hang();
    if (q.state === 'up') q.act('hang');
  }
  for (const e of w.enemies) if (e.def.id === 'pup-finger' && !st.pupOf(e)) w.kill(e, 'mend');
  const from = [L, R].map((e) => [e.x, e.y, heightOf(e)] as const);
  L.setAnim('ouch');
  R.setAnim('ouch');
  const cuts: Line[] = [];
  const all = st.bar?.up ?? [];
  for (const q of [...st.pups, ...all]) if (q.state === 'up') cuts.push(...q.lines.filter((l) => l.whole));
  let t = 0;
  const till = function* (end: number, f?: (k: number) => void): Brain {
    const t0 = t;
    while (t < end) {
      t += w.dt;
      f?.(clamp01((t - t0) / (end - t0)));
      yield;
    }
  };
  let n = 0;
  yield* till(0.75, (k) => {
    [L, R].forEach((e, i) => {
      const [x, y, h] = from[i]!, u = smoothstep(0, 1, k);
      e.x = lerp(x, (i ? 1 : -1) * 120, u);
      e.y = lerp(y, -20, u);
      seat(e, lerp(h, 150, u));
    });
    while (n < cuts.length && k > (n + 1) / (cuts.length + 1)) {
      const l = cuts[n++]!;
      l.cut = 0;
      l.at = 0.3;
      w.emit({ e: 'sfx', id: 'pluck.c5', x: l.x1, y: l.y1, power: 0.7 });
    }
    for (const q of st.pups) if (q.state === 'up' && q.whole === 0) st.fall(q);
    for (const q of all) if (q.state === 'up' && q.whole === 0) st.bar!.loosen(q);
  });
  if (st.bar) st.bar.down = 0;
  const ping = (l: Line): void => {
    l.cut = 0;
    l.at = 0.86;
    w.emit({ e: 'sfx', id: 'twang', x: l.x1, y: l.y1 });
    w.freeze(0.03);
  };
  const [l0, l1] = st.ownOf(L), [r0, r1] = st.ownOf(R);
  ping(l0!);
  L.setAnim('hung');
  yield* till(0.98);
  ping(l1!);
  L.setAnim('limp');
  yield* till(1.16, (k) => seat(L, 150 * (1 - k * k)));
  w.emit({ e: 'strike', x: L.x, y: L.y, kind: 'slam', r: 90 });
  yield* till(1.5);
  say(w, 3);
  R.setAnim('reach');
  yield* till(2.2, (k) => {
    const u = smoothstep(0, 1, k);
    R.x = lerp(120, L.x + 74, u);
    R.y = lerp(-20, L.y - 6, u);
    seat(R, lerp(150, 34, u));
  });
  R.setAnim('pat');
  yield* till(2.85);
  ping(r0!);
  yield* till(3.0);
  ping(r1!);
  R.setAnim('limp');
  const rx = R.x;
  yield* till(3.16, (k) => {
    R.x = lerp(rx, L.x + 34, k);
    seat(R, 34 * (1 - k * k));
  });
  w.emit({ e: 'strike', x: L.x + 20, y: L.y, kind: 'slam', r: 90 });
  yield* till(3.5);
  // Nobody in them.
  const x = L.x, y = L.y;
  L.yank = R.yank = 0;
  // One of him, for the record: there was only ever the one.
  w.kill(L, 'cinch');
  R.dead = true;
  R.brain = null;
  place(w, EMPTY, x + 17, y);
  bouquet(w, x + 17, y + 10, true);
  w.dropButtons(x, y, 34);
  // She is still there. Nobody is making her do anything.
  const g = st.girl;
  if (!g.e) st.enter(g, 0, -130);
  if (g.state !== 'loose') {
    g.z = 0;
    g.lines = g.lines.map(() => Object.assign(new Line(), { cut: 9 }));
    g.set('loose');
    g.act('up');
  }
  w.clear();
  // She does not bow.
  g.t = 0;
  g.dir = 1;
  g.act('look');
  while (g.e && g.e.x < 900) {
    if (g.t > 1.2) {
      g.act('walk');
      g.e.x += 96 * w.dt * smoothstep(1.2, 1.6, g.t);
    }
    yield;
  }
}
