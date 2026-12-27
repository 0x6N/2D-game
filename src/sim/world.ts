// The whole fight, headless and deterministic. One World is one room.
import { Rng } from '../core/rng.ts';
import { angleDiff, clamp, damp, dist, dist2, len, pointInPolygon, segCircle, segDist2, segIntersect, segT } from '../core/math.ts';
import { DT, type Chalk, type DamageSource, type Ent, type Hazard, type Pickup, type PlayerInput } from './types.ts';
import type { SimEvent } from './events.ts';
import { Arena } from './arena.ts';
import { baseStats, type Stats } from './stats.ts';
import { Enemy, Prop, Shot, Tear, type EnemyDef, type Guard, type PropDef, type ShotOpts, type TearOpts } from './ents.ts';
import { type Material, type PatternHit, type PatternId, type PatternLevels, type ShapeId, readSet, readShape } from './patterns.ts';
import type { DamageCtx, Hooks, HurtCtx, LungeCtx, PierceCtx } from './hooks.ts';
import { type Anchor, type Bead, type Tally, Thread } from './thread.ts';
import { type Cinch, launch, stepCinch, tearDamage } from './cinch.ts';
import { type Credit, type Part, credit, jot, sumUp } from './sum.ts';
import { deal } from './deal.ts';

export class Player {
  x = 0;
  y = 0;
  px = 0;
  py = 0;
  vx = 0;
  vy = 0;
  kx = 0;
  ky = 0;
  /** Hurtbox. */
  r = 9;
  bodyR = 14;
  hp = 6;
  shield = 0;
  state: 'free' | 'lunge' | 'zip' | 'dead' | 'held' = 'free';
  aim = 0;
  face = 0;
  charges = 3;
  regen = 0;
  iframes = 0;
  /** Time since last hurt. */
  hurtT = 99;
  lungeT = 0;
  lungeDur = 0;
  lungeDist = 0;
  lungeGone = 0;
  ldx = 1;
  ldy = 0;
  /** Things pierced in this lunge. */
  hits = new Set<number>();
  refunded = false;
  sinceLunge = 99;
  /** Seconds until she has her feet under her and may lunge again. */
  landT = 0;
  bufLunge = 0;
  bufPull = 0;
  pullT = 99;
  /** Consecutive lunges that pierced or crossed something. */
  flow = 0;
  /** Turn accumulated since the last corner, and which piece of a stepped lunge we are on. */
  bend = 0;
  piece = 0;
  /** What a crochet hook is carrying. */
  hooked: Ent | null = null;
  /** Pull was pressed mid-lunge: it goes off on landing. */
  flying = false;
  /** Where a zip is taking her. */
  zx = 0;
  zy = 0;
  moving = false;
  walk = 0;
}

const BUFFER = 0.14;
const TIP = 24;
/** Shortest lunge: enough to go through something and come out the far side. */
const HOP = 96;

const pointIn = pointInPolygon;

export const materialOf = (e: Ent): Material | null =>
  e.etype === 'enemy' ? ((e as Enemy).def.kind ?? ((e as Enemy).def.flying ? 'wing' : 'fluff')) : e.etype === 'prop' ? ((e as Prop).def.pin ? null : ((e as Prop).def.kind ?? 'button')) : null;

/** How long a tear draws breath before it bursts. */
export const SWELL = 0.95;
/** How fast the colour goes over a square when it is all mended, in units a second. */
export const BLOOM = 900;
/** How long a blow goes on throwing her before she hangs in the air. */
const SHOVE = 0.08;

/** Is this well inside the black of it? */
const inMouth = (t: Tear, x: number, y: number): boolean => {
  const hx = t.dx * (t.len / 2 - 8), hy = t.dy * (t.len / 2 - 8);
  return segDist2(x, y, t.x - hx, t.y - hy, t.x + hx, t.y + hy) < (16 * t.gape) ** 2;
};
/** What it is to a tear to be given these figures: half as much again if the one it asked for is there, best of them or not, and precious little if it is not and it is the stubborn kind. */
export const asked = (t: Tear, given: (id: ShapeId) => boolean): number => (t.swatch === null ? 1 : given(t.swatch) ? 1.5 : t.stubborn);

export class World {
  t = 0;
  ticks = 0;
  dt = DT;
  rng: Rng;
  player = new Player();
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  props: Prop[] = [];
  tears: Tear[] = [];
  pickups: Pickup[] = [];
  hazards: Hazard[] = [];
  chalks: Chalk[] = [];
  thread = new Thread();
  /** A thread knocked out of her hand, lying where it fell with everything still on it. */
  fallen: { th: Thread; t: number; dur: number; x: number; y: number } | null = null;
  /** Beads on the thread when it was last lost. */
  lastBeads = 0;
  /** Threads that outlive their pull (Shadow Thread, last night's thread): they keep catching, then go. */
  ghosts: { th: Thread; t: number; kind: string }[] = [];
  cinches: Cinch[] = [];
  events: SimEvent[] = [];
  stats: Stats = baseStats();
  /** Who changed what on that sheet, for the sum at the end of a pull. */
  sheet: Credit[] = [];
  levels: PatternLevels = {};
  hooks: Hooks[] = [];
  hitstop = 0;
  slow = 1;
  slowT = 0;
  private slowHer = true;
  /** Everything except the doll runs slow for a moment after each new catch. */
  hushT = 0;
  /** How many small things may be winding up to strike at once. */
  nerve = 2;
  /** How much faster than it might a creature gets round to its first go at her. Its own clock runs fast until then; the wind-up itself never does. */
  eager = 1;
  /** They have begun to watch the needle (see `startle`). */
  wary: boolean | 'all' = false;
  /** How far the burst reaches when a tear breathes out. 0: only a breath. */
  breath = 0;
  /** How briskly loose creatures get about, against how they were made. */
  pace = 1;
  private strikers: { e: Enemy; until: number }[] = [];
  /** Seconds of quiet after a tear shuts. */
  calmT = 0;
  cleared = false;
  /** Rooms without tears (bosses, puzzles) decide for themselves when they are over. */
  autoClear = true;
  /** How many tears this room will have in all, for the HUD. */
  tearTotal = 0;
  tearsShut = 0;
  script: Generator<void, void, void> | null = null;
  defs: Map<string, EnemyDef>;
  /** Scales enemy health and spawn pressure with depth. */
  hpScale = 1;
  /** Stuffing capacity carried in from the run. */
  maxHpBase = 6;
  /** Buttons carried in from outside this room. */
  purse = 0;
  /** What the notion key does right now; set by the scene. */
  notion: (() => boolean) | null = null;
  private timers: { t: number; f: () => void }[] = [];
  /** Whose doing it is, whatever is going on just now: set while a creature has its turn, and again for anything it has put off till later. */
  private acting: Enemy | null = null;
  /** Boss bookkeeping for the HUD. */
  boss: { name: string; hp: number; max: number; phase: number } | null = null;
  /** Free-form counters for patches and achievements. */
  n: Record<string, number> = {};
  private ids = 1;

  constructor(readonly arena: Arena, seed: number | string, defs: Map<string, EnemyDef>) {
    this.rng = new Rng(seed);
    this.defs = defs;
  }

  id(): number {
    return this.ids++;
  }
  emit(e: SimEvent): void {
    this.events.push(e);
  }

  applyStats(): void {
    const s = baseStats();
    s.maxHp = this.maxHpBase;
    this.sheet = [];
    for (const h of this.hooks) {
      if (!h.stats) continue;
      const was = jot(s);
      h.stats(s);
      const c = credit(h.by ?? '', was, s);
      if (c) this.sheet.push(c);
    }
    this.stats = s;
    this.player.charges = Math.min(this.player.charges, s.pins);
  }

  // ------------------------------------------------------------------ spawning

  spawn(defId: string, x: number, y: number, o: { emerge?: number; tear?: number; elite?: boolean } = {}): Enemy {
    const def = this.defs.get(defId);
    if (!def) throw new Error(`Unknown enemy ${defId}`);
    const e = new Enemy(this.id(), def);
    e.x = e.px = x;
    e.y = e.py = y;
    e.emerge = o.emerge ?? 0;
    e.tear = o.tear ?? 0;
    e.elite = o.elite ?? false;
    e.maxHp = Math.max(1, Math.round(def.hp * this.hpScale * (e.elite ? 2.2 : 1)));
    e.hp = e.maxHp;
    if (e.elite) {
      e.scale = 1.3;
      e.r *= 1.3;
    }
    e.face = Math.atan2(this.player.y - y, this.player.x - x);
    e.brain = def.brain(e, this);
    this.enemies.push(e);
    this.emit({ e: 'spawn', ent: e, x, y, tear: e.tear });
    return e;
  }

  shoot(o: ShotOpts): Shot {
    const s = new Shot(this.id(), o);
    s.from = this.acting;
    this.shots.push(s);
    this.emit({ e: 'shot', x: o.x, y: o.y, kind: s.kind });
    return s;
  }

  addTear(o: TearOpts): Tear {
    const t = new Tear(this.id(), o);
    this.tears.push(t);
    return t;
  }

  addProp(def: PropDef, x: number, y: number): Prop {
    const p = new Prop(this.id(), def, x, y);
    this.props.push(p);
    return p;
  }

  hazard(o: Partial<Hazard> & { kind: string; x: number; y: number; dur: number }): Hazard {
    const h: Hazard = { id: this.id(), x2: o.x, y2: o.y, r: 40, t: 0, dmg: 1, arm: 0, owner: 0, data: 0, dead: false, from: this.acting, ...o };
    this.hazards.push(h);
    return h;
  }

  chalkLine(owner: number, x: number, y: number, x2: number, y2: number, w: number, dur: number): Chalk {
    const c: Chalk = { kind: 'line', x, y, x2, y2, w, t: 0, dur, owner };
    this.chalks.push(c);
    this.emit({ e: 'chalk', x, y });
    return c;
  }
  chalkCircle(owner: number, x: number, y: number, r: number, dur: number): Chalk {
    const c: Chalk = { kind: 'circle', x, y, r, t: 0, dur, owner };
    this.chalks.push(c);
    this.emit({ e: 'chalk', x, y });
    return c;
  }
  chalkCone(owner: number, x: number, y: number, r: number, ang: number, half: number, dur: number): Chalk {
    const c: Chalk = { kind: 'cone', x, y, r, ang, half, t: 0, dur, owner };
    this.chalks.push(c);
    this.emit({ e: 'chalk', x, y });
    return c;
  }
  dropChalk(owner: number): void {
    this.chalks = this.chalks.filter((c) => c.owner !== owner);
  }

  /** What a room with a rule to it pays, against an ordinary one. */
  pay = 1;
  dropButtons(x: number, y: number, n: number): void {
    n = Math.floor(n * this.stats.buttonGain * this.pay + this.rng.next());
    while (n > 0) {
      const v = n >= 5 ? 5 : 1;
      n -= v;
      const a = this.rng.angle(), s = this.rng.range(60, 190);
      this.pickups.push({ id: this.id(), kind: 'button', x, y, px: x, py: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, value: v, seed: this.rng.next(), dead: false });
    }
  }
  dropStuffing(x: number, y: number, value = 1): void {
    const a = this.rng.angle();
    this.pickups.push({ id: this.id(), kind: 'stuffing', x, y, px: x, py: y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, t: 0, value, seed: this.rng.next(), dead: false });
  }

  // ------------------------------------------------------------------ queries

  /** Nearest pierceable thing to a point. */
  nearestEnemy(x: number, y: number, max = Infinity, skip?: (e: Enemy) => boolean): Enemy | null {
    let best: Enemy | null = null, bd = max * max;
    for (const e of this.enemies) {
      if (e.dead || e.hidden || skip?.(e)) continue;
      const d = dist2(x, y, e.x, e.y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }
  toPlayer(e: { x: number; y: number }): { x: number; y: number; d: number } {
    const dx = this.player.x - e.x, dy = this.player.y - e.y, d = len(dx, dy) || 1;
    return { x: dx / d, y: dy / d, d };
  }
  freeSpot(x: number, y: number, r: number): { x: number; y: number } {
    const q = this.arena.resolve(x, y, r);
    return { x: q.x, y: q.y };
  }

  // ------------------------------------------------------------------ main step

  step(input: PlayerInput): void {
    this.ticks++;
    const p = this.player;
    // Inputs are buffered in real time so they survive hit-stop and slow motion.
    if (input.lunge) p.bufLunge = BUFFER;
    if (input.pull) p.bufPull = BUFFER;
    if (this.hitstop > 0) {
      this.hitstop -= DT;
      this.savePrev();
      return;
    }
    p.bufLunge = Math.max(0, p.bufLunge - DT);
    p.bufPull = Math.max(0, p.bufPull - DT);
    if (this.slowT > 0) {
      this.slowT -= DT;
      if (this.slowT <= 0) this.slow = 1;
    }
    const dt = (this.dt = DT * this.slow);
    this.t += dt;
    this.savePrev();
    this.stepPlayer(input, this.slowHer ? dt : DT);
    for (const h of this.hooks) h.tick?.(this, dt);
    if (this.timers.length) {
      const due = this.timers.filter((q) => q.t <= this.t);
      if (due.length) {
        this.timers = this.timers.filter((q) => q.t > this.t);
        for (const q of due) q.f();
      }
    }
    if (input.notion && this.notion && p.state !== 'dead' && this.notion()) this.emit({ e: 'notion', x: p.x, y: p.y });
    if (this.script && this.script.next().done) this.script = null;
    this.hushT = Math.max(0, this.hushT - dt);
    this.calmT = Math.max(0, this.calmT - dt);
    const others = this.hushT > 0 ? dt * 0.55 : dt;
    this.stepTears(dt, others);
    for (const e of this.enemies) this.stepEnemy(e, others);
    this.separate();
    this.stepShots(others);
    this.stepHazards(others);
    for (const c of this.chalks) c.t += others;
    if (this.chalks.length) this.chalks = this.chalks.filter((c) => c.t < c.dur);
    this.stepProps(dt);
    this.stepThread(dt);
    this.stepFallen(dt);
    if (this.ghosts.length) this.stepGhosts(dt);
    for (const c of this.cinches) stepCinch(this, c, dt);
    if (this.cinches.length) this.cinches = this.cinches.filter((c) => !c.done);
    this.stepPickups(dt);
    this.sweep();
    if (!this.cleared && this.autoClear && this.tears.length > 0 && this.tears.every((t) => t.dead)) this.clear();
  }

  private savePrev(): void {
    const p = this.player;
    p.px = p.x;
    p.py = p.y;
    for (const l of [this.enemies, this.shots, this.props] as { px: number; py: number; x: number; y: number }[][])
      for (const e of l) {
        e.px = e.x;
        e.py = e.y;
      }
    for (const k of this.pickups) {
      k.px = k.x;
      k.py = k.y;
    }
  }

  private sweep(): void {
    const alive = (e: Ent): boolean => !e.dead;
    if (this.enemies.some((e) => e.dead)) this.enemies = this.enemies.filter(alive);
    if (this.shots.some((e) => e.dead)) this.shots = this.shots.filter(alive);
    if (this.props.some((e) => e.dead)) this.props = this.props.filter(alive);
    if (this.pickups.some((e) => e.dead)) this.pickups = this.pickups.filter((e) => !e.dead);
    if (this.hazards.some((e) => e.dead)) this.hazards = this.hazards.filter((e) => !e.dead);
  }

  /** Run something later, in game time. */
  after(sec: number, f: () => void): void {
    const who = this.acting;
    this.timers.push({ t: this.t + sec, f: who ? () => this.turn(who, f) : f });
  }
  private turn(who: Enemy | null, f: () => void): void {
    const was = this.acting;
    this.acting = who;
    f();
    this.acting = was;
  }

  nearLine(x: number, y: number, h: { x: number; y: number; x2: number; y2: number }, r: number): boolean {
    return segDist2(x, y, h.x, h.y, h.x2, h.y2) < r * r;
  }

  freeze(sec: number): void {
    this.hitstop = Math.max(this.hitstop, sec);
  }
  /** `her`: whether it happens to her too. */
  slowmo(scale: number, sec: number, her = true): void {
    if (this.slowT <= 0 || scale <= this.slow) {
      this.slowHer = her;
      this.slow = scale;
      this.slowT = sec;
    }
  }

  /** Where the last tear was that shut. */
  private shutAt: { x: number; y: number } | null = null;
  clear(): void {
    if (this.cleared) return;
    this.cleared = true;
    this.emit({ e: 'clear' });
    // Harmless at once, every one of them; but it is the colour that undoes them, when it gets there.
    const from = this.shutAt;
    for (const e of this.enemies) if (!e.dead && !e.boss) {
      const d = from ? dist(e.x, e.y, from.x, from.y) / BLOOM : 0;
      if (d < 0.03 || e.strung || e.yank) this.kill(e, 'mend');
      else {
        e.stun = 9;
        this.after(d, () => void (e.dead || this.kill(e, 'mend')));
      }
    }
    for (const s of this.shots) this.endShot(s);
    for (const h of this.hazards) h.dead = true;
    this.chalks = [];
    for (const h of this.hooks) h.clear?.(this);
  }

  // ------------------------------------------------------------------ player

  private stepPlayer(input: PlayerInput, dt: number): void {
    const p = this.player, st = this.stats;
    p.iframes = Math.max(0, p.iframes - dt);
    p.hurtT += dt;
    p.sinceLunge += dt;
    p.pullT += dt;
    if (p.state === 'dead') {
      p.kx = damp(p.kx, 0, 6, dt);
      p.ky = damp(p.ky, 0, 6, dt);
      return;
    }
    if (len(input.ax, input.ay) > 0.01) p.aim = Math.atan2(input.ay, input.ax);
    if (p.charges < st.pins) {
      if (p.state !== 'lunge') p.regen += dt / st.pinRegen;
      if (p.regen >= 1) {
        p.regen = 0;
        p.charges++;
        this.emit({ e: 'charge', n: p.charges });
      }
    } else p.regen = 0;

    if (p.state === 'held') {
      p.vx = p.vy = 0;
      return;
    }

    if (p.state === 'zip') {
      this.stepZip(dt);
      return;
    }
    if (p.bufPull > 0) {
      p.bufPull = 0;
      // Pulled in mid-air, it goes off on landing: whatever the needle is about to reach still counts.
      if (p.state === 'lunge') p.flying = true;
      else this.pull();
    }

    if (p.state === 'lunge') {
      this.stepLunge(dt, input.assist);
      return;
    }
    p.landT = Math.max(0, p.landT - dt);

    if (p.bufLunge > 0 && p.landT <= 0) {
      if (p.charges > 0) {
        this.startLunge(input);
        return;
      }
      p.bufLunge = 0;
      this.emit({ e: 'dry' });
    }

    // Walking: quick to start, quick to stop, brief carry-over after a lunge.
    let mx = input.mx, my = input.my;
    const ml = len(mx, my);
    if (ml > 1) {
      mx /= ml;
      my /= ml;
    }
    p.moving = ml > 0.1;
    const grip = p.sinceLunge < 0.09 ? 9 : p.moving ? 16 : 20;
    p.vx = damp(p.vx, mx * st.speed, grip, dt);
    p.vy = damp(p.vy, my * st.speed, grip, dt);
    if (p.moving) {
      p.face = Math.atan2(my, mx);
      p.walk += len(p.vx, p.vy) * dt;
    }
    // Knocked flying, and then hanging there.
    const drag = p.hurtT < SHOVE ? 18 : 9;
    p.kx = damp(p.kx, 0, drag, dt);
    p.ky = damp(p.ky, 0, drag, dt);
    p.x += (p.vx + p.kx) * dt;
    p.y += (p.vy + p.ky) * dt;
    this.collidePlayer();
  }

  private collidePlayer(): boolean {
    const p = this.player;
    let hit = false;
    for (const q of this.props) {
      if (q.dead || !q.def.solid || q.yank) continue;
      const rr = q.r + p.bodyR * 0.75, dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && p.state !== 'lunge') {
        const d = Math.sqrt(d2) || 1;
        p.x = q.x + (dx / d) * rr;
        p.y = q.y + (dy / d) * rr;
        hit = true;
      }
    }
    // Open tears are holes: you can fly across, not stroll in.
    if (p.state !== 'lunge')
      for (const t of this.tears) {
        if (!t.open || t.mending) continue;
        const hx = t.dx * (t.len / 2 - 8), hy = t.dy * (t.len / 2 - 8);
        const k = segT(p.x, p.y, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
        const qx = t.x - hx + hx * 2 * k, qy = t.y - hy + hy * 2 * k;
        const dx = p.x - qx, dy = p.y - qy, d2 = dx * dx + dy * dy, rr = 20 * t.gape + 4;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2);
          const nx = d > 0.01 ? dx / d : -t.dy, ny = d > 0.01 ? dy / d : t.dx;
          p.x = qx + nx * rr;
          p.y = qy + ny * rr;
        }
      }
    const q = this.arena.resolve(p.x, p.y, p.bodyR);
    if (q.hit) {
      p.x = q.x;
      p.y = q.y;
      hit = true;
    }
    return hit;
  }

  /** Furthest point along a heading, up to `want`, that is on the cloth. Gaps may be leapt; landings may not be missed. */
  leap(x: number, y: number, dx: number, dy: number, want: number): number {
    const m = this.player.bodyR * 0.8;
    for (let s = want; s > 0; s -= 6) if (this.arena.inside(x + dx * s, y + dy * s, m)) return s;
    return 0;
  }

  private startLunge(input: PlayerInput): void {
    const p = this.player, st = this.stats;
    p.bufLunge = 0;
    p.charges--;
    const ang = this.magnet(p.aim, input.assist);
    const c: LungeCtx = { dx: Math.cos(ang), dy: Math.sin(ang), dist: input.reach === undefined ? st.lungeDist : clamp(input.reach, HOP, st.lungeDist) };
    for (const h of this.hooks) h.lunge?.(this, c);
    c.dist = this.leap(p.x, p.y, c.dx, c.dy, c.dist);
    p.state = 'lunge';
    p.flying = false;
    p.ldx = c.dx;
    p.ldy = c.dy;
    p.lungeDist = c.dist;
    p.lungeDur = Math.max(0.05, st.lungeTime * (c.dist / st.lungeDist));
    p.lungeT = 0;
    p.lungeGone = 0;
    p.hits.clear();
    p.refunded = false;
    p.bend = 0;
    p.piece = 0;
    p.hooked = null;
    p.iframes = Math.max(p.iframes, p.lungeDur + st.iframes);
    p.face = ang;
    p.kx = p.ky = 0;
    this.emit({ e: 'lunge', x: p.x, y: p.y, dx: c.dx, dy: c.dy, dist: c.dist });
    // The thread is finite: past the spool, its far end slips loose and takes the oldest beads with it.
    const th = this.thread;
    if (th.strokes.length >= st.spool) this.slip(th.strokes.length - st.spool + 1);
    th.begin(p.x, p.y, this.t);
    this.sweepPierce(p.x, p.y, p.x + c.dx * TIP, p.y + c.dy * TIP);
  }

  private slip(n: number): void {
    const th = this.thread, x = th.strokes[0]!.x1, y = th.strokes[0]!.y1, pts = th.strokes.slice(0, n).flatMap((s) => [s.x0, s.y0, s.x1, s.y1]), lost = th.drop(n, this.levels);
    this.release(lost);
    this.emit({ e: 'slip', x, y, lost: lost.length, pts });
  }

  /** Nudges the aim toward something worth piercing if it is nearly on target already. */
  private magnet(ang: number, assist: number): number {
    if (assist <= 0) return ang;
    const p = this.player, reach = this.stats.lungeDist + 40;
    let best = 0, score = Infinity;
    const test = (x: number, y: number, r: number, bias: number): void => {
      const dx = x - p.x, dy = y - p.y, d = len(dx, dy);
      if (d > reach + r || d < 4) return;
      const da = angleDiff(ang, Math.atan2(dy, dx));
      const slack = Math.atan2(r * 0.7, d);
      const off = Math.max(0, Math.abs(da) - slack);
      if (off > assist) return;
      const s = Math.abs(da) + d * 0.0004 + bias;
      if (s < score) {
        score = s;
        best = da;
      }
    };
    // Never toward the points of something.
    for (const e of this.enemies) if (!e.dead && !e.hidden && !e.yank && !(e.spiky && !e.strung)) test(e.x, e.y, e.r, e.strung ? 0.12 : 0);
    for (const t of this.tears)
      if (t.open && !t.mending)
        for (let i = 0; i < t.eyelets.length; i++)
          if (t.eyelets[i] === 0) {
            const q = t.eyeletPos(i);
            test(q.x, q.y, 16, 0.05);
          }
    for (const s of this.shots) if (!s.dead && !s.solid && !s.yank && !s.strung) test(s.x, s.y, s.r, 0.1);
    if (score === Infinity) return ang;
    return ang + clamp(best, -assist * 1.6, assist * 1.6) * 0.85;
  }

  private stepLunge(dt: number, assist: number): void {
    const p = this.player, st = this.stats;
    // (Somebody has had the thread off her in mid-air. Whatever is left of the lunge draws on the next one.)
    if (this.thread.empty) this.thread.begin(p.x, p.y, this.t);
    p.lungeT += dt;
    const k = Math.min(1, p.lungeT / p.lungeDur);
    if (st.curve > 0) {
      const cur = Math.atan2(p.ldy, p.ldx), d = clamp(angleDiff(cur, p.aim), -st.curve * dt, st.curve * dt);
      p.bend += Math.abs(d);
      if (p.bend > 0.2) {
        p.bend = 0;
        this.thread.corner(p.x, p.y);
      }
      p.ldx = Math.cos(cur + d);
      p.ldy = Math.sin(cur + d);
      p.face = cur + d;
    }
    if (st.steps > 1) {
      const i = Math.floor(p.lungeGone / (p.lungeDist / st.steps) + 0.02);
      if (i > p.piece && i < st.steps) {
        p.piece = i;
        this.thread.corner(p.x, p.y);
        const a = this.magnet(p.aim, assist);
        p.ldx = Math.cos(a);
        p.ldy = Math.sin(a);
        p.face = a;
        this.emit({ e: 'tick', x: p.x, y: p.y, dx: p.ldx, dy: p.ldy });
      }
    }
    // Fast off the mark, easing at the end so the eye can catch where you stopped.
    const s = (1 - (1 - k) ** 1.7) * p.lungeDist;
    const step = Math.max(0, s - p.lungeGone);
    p.lungeGone = s;
    const ox = p.x, oy = p.y;
    p.x += p.ldx * step;
    p.y += p.ldy * step;
    // Bending needles can still meet the edge; straight ones were measured before they left.
    if (st.curve > 0 || st.steps > 1) {
      const q = this.arena.resolve(p.x, p.y, p.bodyR);
      if (q.hit) {
        p.x = q.x;
        p.y = q.y;
      }
    }
    for (const l of this.thread.extend(ox, oy, p.x, p.y)) this.looped(l);
    this.startle();
    this.sweepPierce(ox, oy, p.x + p.ldx * TIP, p.y + p.ldy * TIP);
    const hk = p.hooked;
    if (hk && !hk.dead && p.state === 'lunge') {
      hk.x = p.x + p.ldx * (TIP + hk.r * 0.5);
      hk.y = p.y + p.ldy * (TIP + hk.r * 0.5);
      const b = this.thread.beads.find((q) => q.ent === hk);
      if (b) {
        b.hx = hk.x;
        b.hy = hk.y;
        b.u = this.thread.drawn + TIP;
      }
    }
    if (p.state !== 'lunge') return;
    if (k >= 1) this.endLunge();
  }

  /**
   * From the middle of the quilt up, some of them have begun to watch the needle. One of those hops out of the way of it, once. Winding up, or dazed, or with
   * nowhere to hop to, it is as easily strung as anybody; and thread lying about, or a loop closing round it, it never sees at all.
   */
  private startle(): void {
    if (!this.wary) return;
    const p = this.player, pr = this.stats.pierceRadius, left = p.lungeDist - p.lungeGone + TIP;
    for (const e of this.enemies) {
      if (!this.dodges(e) || p.hits.has(e.id)) continue;
      const dx = e.x - p.x, dy = e.y - p.y, on = dx * p.ldx + dy * p.ldy, off = dy * p.ldx - dx * p.ldy;
      if (on < 0 || on > Math.min(130, left + e.r) || Math.abs(off) > e.r + pr + 6) continue;
      for (const sd of off >= 0 ? [1, -1] : [-1, 1]) {
        const far = e.r + pr + 24 - off * sd, x = e.x - p.ldy * sd * far, y = e.y + p.ldx * sd * far;
        if (!this.arena.inside(x, y, e.r * 0.9)) continue;
        e.n['hopped'] = Math.max(this.t, DT);
        e.toss = { x0: e.x, y0: e.y, x1: x, y1: y, dur: 0.22, hop: true };
        e.emerge = 0.22;
        e.kx = e.ky = 0;
        this.emit({ e: 'hop', ent: e, x: e.x, y: e.y });
        break;
      }
    }
  }
  /** Would this one hop, if a needle came at it now? (And there were room.) */
  dodges(e: Enemy): boolean {
    // (Not if it is fixed where it is, or is not the hopping sort; nor when it has already drawn where its own blow is going to land. What a boss brings along has its eye on the boss.)
    if (!this.wary || e.def.wary === false || e.def.harmless || e.fixed || e.def.fixed || this.chalks.some((c) => c.owner === e.id)) return false;
    return (e.def.wary === true || e.elite || (this.wary === 'all' && !this.boss && e.def.cost >= 3 && !e.def.guard)) && !e.dead && !e.strung && !e.yank && !e.hidden && !e.boss && e.emerge <= 0 && e.stun <= 0 && !e.n['hopped'] && !e.n['went'];
  }

  /** A ring has closed. Whatever is standing in it is caught, there and then, until you pull. */
  private looped(l: import('./thread.ts').Loop): void {
    const th = this.thread, k = th.strokes.length - 1;
    for (const e of this.enemies) {
      if (e.dead || e.strung || e.yank || e.hidden || e.boss || !pointIn(e.x, e.y, l.poly)) continue;
      this.catch({ ent: e, how: 'ringed', k, u: th.drawn, hx: e.x, hy: e.y, t: this.t });
      e.toss = null;
      e.stun = Math.max(e.stun, 0.4);
      l.n++;
      this.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
    }
    this.emit({ e: 'loop', poly: l.poly, x: l.x, y: l.y, n: l.n });
    for (const h of this.hooks) h.loop?.(this, l);
  }

  private endLunge(): void {
    const p = this.player, st = this.stats;
    const th = this.thread;
    th.drawing = false;
    p.state = 'free';
    p.hooked = null;
    th.sort();
    p.landT = p.refunded || p.hits.size > 0 ? st.landing : st.whiff;
    p.iframes = Math.max(p.iframes, st.iframes);
    this.reread();
    if (st.darn > 0) {
      const k = this.thread.strokes.length - 1, u = this.thread.drawn;
      let n = 0;
      for (const e of this.enemies) {
        if (e.dead || e.strung || e.yank || e.hidden || e.boss || e.emerge > 0 || dist(e.x, e.y, p.x, p.y) > st.darn + e.r) continue;
        this.catch({ ent: e, how: 'snagged', k, u, hx: p.x, hy: p.y, t: this.t });
        e.stun = Math.max(e.stun, 0.35);
        this.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: ++n });
      }
      this.emit({ e: 'darn', x: p.x, y: p.y, r: st.darn });
    }
    p.sinceLunge = 0;
    p.vx = p.ldx * 300;
    p.vy = p.ldy * 300;
    if (p.hits.size === 0 && !p.refunded) p.flow = 0;
    this.emit({ e: 'lungeEnd', x: p.x, y: p.y, hits: p.hits.size });
    for (const h of this.hooks) h.lungeEnd?.(this, p.hits.size);
    this.collidePlayer();
    if (p.flying) {
      p.flying = false;
      // The Flying Knot: land and tighten in one movement, and nothing touches you while you do.
      p.iframes = Math.max(p.iframes, 0.14);
      this.pull(true);
    }
  }

  /** Reads the figure after a lunge; a better one than before gives a pin back and is announced. */
  private reread(): void {
    const th = this.thread, p = this.player, was = th.shape, nx = th.crossings.length;
    th.read(this.levels);
    for (let i = nx; i < th.crossings.length; i++) this.emit({ e: 'crossing', x: th.crossings[i]!.x, y: th.crossings[i]!.y, n: i + 1 });
    const now = th.shape;
    this.nearly();
    if (!now || (was && (was.id === now.id || was.mult >= now.mult))) return;
    if (p.charges < this.stats.pins) p.charges++;
    this.emit({ e: 'shape', id: now.id, x: now.x, y: now.y, r: now.r, strokes: now.strokes });
    for (const h of this.hooks) h.shape?.(this, now);
  }

  /** It is there on the cloth for anybody to see, and it does not count, because one lunge of it went through nothing at all. Somebody ought to say so. */
  private nearly(): void {
    const th = this.thread, n = th.strokes.length;
    if (n < 3 || th.strokes.every((s) => s.loaded)) return;
    const r = readShape(th.strokes.map((s) => ({ ...s, loaded: true })), this.levels).shape;
    // (All of it but one lunge; two, of a star. Four dodges in a row are not nearly a zigzag.)
    if (!r || r.strokes.filter((k) => !th.strokes[k]!.loaded).length > (r.id === 'star' ? 2 : 1) || r.id === 'cross' || r.id === 'running' || r.mult <= (th.shape?.mult ?? 0) || !r.strokes.includes(n - 1) || th.missed.has(r.id)) return;
    th.missed.add(r.id);
    this.emit({ e: 'nearly', id: r.id, x: r.x, y: r.y, strokes: r.strokes.filter((k) => !th.strokes[k]!.loaded) });
  }

  /** What figure would the thread make if she lunged from here along `ang`? For the aiming line, and for bots (who say how many new things they reckon it would go through). */
  foresee(ang: number, dist: number, hits?: number): { shape: ShapeId | null; better: boolean; asked: boolean; x: number; y: number } {
    const p = this.player, th = this.thread, c = Math.cos(ang), n = Math.sin(ang), L = this.leap(p.x, p.y, c, n, clamp(dist, HOP, this.stats.lungeDist));
    const x = p.x + c * L, y = p.y + n * L;
    let h = hits ?? 0, some = h > 0;
    for (const list of [this.enemies, this.props] as (Enemy | Prop)[][]) for (const e of list) {
      if (some && hits !== undefined) break;
      if (e.dead || e.yank || (e.etype === 'enemy' && (e as Enemy).hidden) || (e.etype === 'prop' && (e as Prop).def.hard)) continue;
      if (segDist2(e.x, e.y, p.x, p.y, x + c * TIP, y + n * TIP) >= (e.r + this.stats.pierceRadius) ** 2) continue;
      some = true;
      if ((e.etype === 'enemy' && (e as Enemy).boss) || (e.etype === 'prop' && (e as Prop).def.pin && (e.n['cool'] ?? 0) > this.t) || th.beads.some((b) => b.ent === e && b.how === 'pierced')) continue;
      if (hits === undefined) h++;
    }
    if (!some) some = this.tears.some((t) => t.open && !t.mending && (segIntersect(p.x, p.y, x + c * TIP, y + n * TIP, t.x - (t.dx * t.len) / 2, t.y - (t.dy * t.len) / 2, t.x + (t.dx * t.len) / 2, t.y + (t.dy * t.len) / 2) !== null || [-0.3, 0, 0.3].some((k) => segDist2(t.x + t.dx * t.len * k, t.y + t.dy * t.len * k, p.x, p.y, x + c * TIP, y + n * TIP) < (16 * t.gape) ** 2)));
    const keep = th.strokes.length >= this.stats.spool ? th.strokes.slice(th.strokes.length - this.stats.spool + 1) : th.strokes;
    const read = some ? readShape([...keep, { x0: p.x, y0: p.y, x1: x, y1: y, hits: h, loaded: true, mid: [] }], this.levels) : null, r = read ? read.shape : th.shape;
    // The figure a tear is asking for is worth having, whatever else is on the thread.
    const want = read ? this.tears.find((t) => t.swatch !== null && t.open && !t.dead && !t.mending && read.all.has(t.swatch) && !th.figures.has(t.swatch))?.swatch ?? null : null;
    return { shape: want ?? r?.id ?? null, better: want !== null || (!!r && r.mult > (th.shape?.mult ?? 0)), asked: want !== null, x, y };
  }

  private sweepPierce(x0: number, y0: number, x1: number, y1: number): void {
    const p = this.player, pr = this.stats.pierceRadius;
    const found: { ent: Ent; t: number; eyelet: number; hx: number; hy: number; side: boolean }[] = [];
    const tw = this.stats.twin;
    const circ = (e: Ent, pad: number): void => {
      if (e.dead || e.yank || p.hits.has(e.id)) return;
      let t = segCircle(x0, y0, x1, y1, e.x, e.y, e.r + pad), side = false;
      if (t < 0 && tw !== 0) {
        const ox = -p.ldy * tw, oy = p.ldx * tw;
        t = segCircle(x0 + ox, y0 + oy, x1 + ox, y1 + oy, e.x, e.y, e.r + pad);
        side = t >= 0;
      }
      if (t < 0) return;
      const k = segT(e.x, e.y, x0, y0, x0 + p.ldx * 400, y0 + p.ldy * 400);
      let hx = x0 + p.ldx * 400 * k - e.x, hy = y0 + p.ldy * 400 * k - e.y;
      const l = len(hx, hy), m = e.r * 0.55;
      if (l > m) {
        hx *= m / l;
        hy *= m / l;
      }
      found.push({ ent: e, t, eyelet: -1, hx, hy, side });
    };
    // (Whatever is in the middle of a hop has the needle go by underneath it.)
    for (const e of this.enemies) if (!e.hidden && !e.toss?.hop) circ(e, pr);
    for (const s of this.shots) if (!s.solid) circ(s, pr + 3);
    for (const q of this.props) circ(q, pr * 0.7);
    for (const t of this.tears) {
      if (!t.open || t.mending || p.hits.has(t.id)) continue;
      const hx = t.dx * (t.len / 2 + 6), hy = t.dy * (t.len / 2 + 6);
      let h = segIntersect(x0, y0, x1, y1, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
      // Into the black and no further, or down the length of it: that is going through a tear, as anybody would see it, whatever the line down the middle says.
      const rest = p.lungeDist - p.lungeGone, crossed = h !== null;
      if (!h && inMouth(t, x1, y1) && !segIntersect(x1, y1, x1 + p.ldx * rest, y1 + p.ldy * rest, t.x - hx, t.y - hy, t.x + hx, t.y + hy)) h = { t: 1, u: 0 };
      if (!h) continue;
      const cx = x0 + (x1 - x0) * h.t, cy = y0 + (y1 - y0) * h.t;
      // (In at the narrow end, the first eyelet there is.)
      let bi = -1, bd = crossed ? 40 * 40 : 80 * 80;
      for (let i = 0; i < t.eyelets.length; i++) {
        if (t.eyelets[i] !== 0) continue;
        const q = t.eyeletPos(i), d = dist2(cx, cy, q.x, q.y);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      const at = bi >= 0 ? t.eyeletPos(bi) : { x: cx, y: cy };
      found.push({ ent: t, t: h.t, eyelet: bi, hx: at.x - t.x, hy: at.y - t.y, side: false });
    }
    if (!found.length) return;
    found.sort((a, b) => a.t - b.t);
    for (const f of found) {
      if (p.state !== 'lunge') return;
      this.pierce(f.ent, f.hx, f.hy, f.eyelet, f.side);
    }
  }

  private pierce(ent: Ent, hx: number, hy: number, eyelet: number, side: boolean): void {
    const p = this.player, st = this.stats, th = this.thread;
    p.hits.add(ent.id);
    let g: Guard = 'ok';
    if (ent.etype === 'enemy') {
      const e = ent as Enemy;
      g = e.def.guard?.(e, this, p.ldx, p.ldy) ?? 'ok';
    } else if (ent.etype === 'prop' && (ent as Prop).def.hard) g = 'block';
    if (g !== 'ok') {
      this.bounce(ent, g === 'hurt');
      return;
    }
    if (ent.etype === 'prop' && (ent as Prop).def.pin) {
      this.piercePin(ent as Prop);
      return;
    }
    const boss = ent.etype === 'enemy' && (ent as Enemy).boss, tear = ent.etype === 'tear' ? (ent as Tear) : null;
    const had = tear || boss ? undefined : th.beads.find((b) => b.ent === ent);
    // Everything gives a pin back once per thread and once only. Going through it again earns nothing, but does move the end of the thread.
    const fresh = tear ? eyelet >= 0 : boss ? !th.touched.has(ent.id) : !had || had.how !== 'pierced';
    if (fresh && !p.refunded) {
      p.refunded = true;
      p.flow++;
      if (p.charges < st.pins) p.charges++;
    }
    const x = ent.x + hx, y = ent.y + hy;
    const k = th.strokes.length - 1, s = th.strokes[k]!;
    // A lunge that goes through something draws, whatever it is and however often it has been gone through. Only the main line: a twin needle's second one merely catches.
    if (!side && ent.etype !== 'shot') s.loaded = true;
    const ahead = (ent.x - p.x) * p.ldx + (ent.y - p.y) * p.ldy, u = th.drawn + (tear ? (x - p.x) * p.ldx + (y - p.y) * p.ldy : ahead);
    th.touch(ent, u, tear ? hx : 0, tear ? hy : 0);
    if (fresh) {
      if (tear) {
        tear.eyelets[eyelet] = 1;
        th.laces.push({ tear, eyelet, k, u });
        this.emit({ e: 'stitch', x, y, tear, have: tear.eyelets.length - tear.left, need: tear.eyelets.length });
      } else if (boss) th.touched.add(ent.id);
      else {
        if (had) th.beads.splice(th.beads.indexOf(had), 1);
        const off = side ? st.twin : 0;
        this.catch({ ent, how: 'pierced', k, u, hx: p.x + p.ldx * ahead - p.ldy * off, hy: p.y + p.ldy * ahead + p.ldx * off, t: this.t, side });
        if (ent.etype !== 'shot') {
          if (!side) s.hits++;
          this.hushT = 0.09;
        }
        if (ent.etype === 'enemy') (ent as Enemy).toss = null;
        if (st.hook && !p.hooked && !ent.fixed && ent.etype !== 'shot') p.hooked = ent;
      }
    }
    this.emit({ e: 'pierce', ent, x, y, dx: p.ldx, dy: p.ldy, n: th.beads.length, again: !fresh });
    const c: PierceCtx = { ent, x, y, dx: p.ldx, dy: p.ldy, nth: p.hits.size, again: !fresh };
    for (const h of this.hooks) h.pierce?.(this, c);
    // Always come out the far side. (Which is a good way off, going down the length of a tear.)
    const along = tear ? Math.abs(tear.dx * p.ldx + tear.dy * p.ldy) : 0;
    const need = (ent.x - p.x) * p.ldx + (ent.y - p.y) * p.ldy + (tear ? (along > 0.85 ? tear.len / 2 + 20 : 34) : ent.r + p.bodyR + 6);
    const left = p.lungeDist - p.lungeGone;
    if (need > left) {
      const far = left + Math.min(need - left, 110);
      if (this.arena.inside(p.x + p.ldx * far, p.y + p.ldy * far, p.bodyR * 0.8)) p.lungeDist = p.lungeGone + far;
    }

    if (ent.etype === 'enemy') {
      const e = ent as Enemy;
      this.freeze(0.02);
      this.damage(e, st.prick, 'prick', p.ldx, p.ldy);
      if (!e.boss) {
        e.kx += p.ldx * st.shove;
        e.ky += p.ldy * st.shove;
        // The puzzled quarter-second: contact feedback, and your safety margin.
        e.stun = Math.max(e.stun, 0.3);
      }
      if (!e.dead) e.def.onStrung?.(e, this);
    } else if (ent.etype === 'shot') {
      ent.vx = 0;
      ent.vy = 0;
    } else if (ent.etype === 'prop') {
      const q = ent as Prop;
      q.wobble = 1;
      q.wobbleA = Math.atan2(p.ldy, p.ldx);
      q.def.onPierce?.(q, this);
    }
  }

  /** A pearl-headed pin stuck in the cloth: the thread turns round it, and once every few seconds it gives a lunge back. */
  private piercePin(q: Prop): void {
    const p = this.player, th = this.thread;
    const fresh = (q.n['cool'] ?? 0) <= this.t;
    if (fresh) {
      q.n['cool'] = this.t + 4;
      if (!p.refunded) {
        p.refunded = true;
        p.flow++;
        if (p.charges < this.stats.pins) p.charges++;
      }
    }
    // It draws every time, whether or not it gives a pin back.
    th.strokes[th.strokes.length - 1]!.loaded = true;
    q.wobble = 1;
    q.wobbleA = Math.atan2(p.ldy, p.ldx);
    this.emit({ e: 'pierce', ent: q, x: q.x, y: q.y, dx: p.ldx, dy: p.ldy, n: th.beads.length, again: !fresh });
    q.def.onPierce?.(q, this);
  }

  /** Hangs something on the live thread. Also used by patches that catch things for you. */
  catch(b: Bead): void {
    // Nothing hangs on the same thread twice.
    if (b.ent.dead || this.thread.empty || this.thread.has(b.ent)) return;
    this.thread.beads.push(b);
    this.thread.sort();
    b.ent.strung = 1;
    for (const h of this.hooks) h.strung?.(this, b);
  }

  private release(beads: readonly Bead[]): void {
    for (const b of beads) {
      b.ent.strung = 0;
      if (b.ent.etype === 'shot') this.endShot(b.ent as Shot);
      else if (b.ent.etype === 'enemy') (b.ent as Enemy).n['free'] = this.t + 0.5;
    }
    this.syncLaces();
  }

  /** Eyelets glow only while the live thread runs through them. */
  private syncLaces(): void {
    for (const t of this.tears) if (!t.dead && !t.mending) for (let i = 0; i < t.eyelets.length; i++) t.eyelets[i] = this.thread.laces.some((l) => l.tear === t && l.eyelet === i) ? 1 : 0;
  }

  private bounce(ent: Ent, hurt: boolean): void {
    const p = this.player;
    p.state = 'free';
    this.thread.drawing = false;
    p.sinceLunge = 0;
    p.vx = p.vy = 0;
    p.kx = -p.ldx * 330;
    p.ky = -p.ldy * 330;
    p.flow = 0;
    // Whatever was asked for next was asked before this happened.
    p.bufLunge = 0;
    this.freeze(0.05);
    this.emit({ e: 'deflect', ent, x: ent.x - p.ldx * ent.r, y: ent.y - p.ldy * ent.r, dx: p.ldx, dy: p.ldy, hurt });
    // Being in mid-lunge is no protection from that. Having been hurt a moment ago is.
    if (hurt && p.hurtT >= this.stats.hurtIframes) {
      p.iframes = 0;
      this.hurt(1, ent.x, ent.y);
    } else p.iframes = Math.max(p.iframes, 0.16);
  }

  /** Has the last word on a hurt, whatever anybody she is wearing has made of it. */
  mercy: ((c: HurtCtx) => void) | null = null;
  hurt(amount: number, x: number, y: number, by = this.acting): boolean {
    const p = this.player;
    if (p.iframes > 0 || p.state === 'dead' || p.state === 'held' || this.cleared) return false;
    const c: HurtCtx = { amount, x, y, by, cancel: false, keepThread: false };
    for (const h of this.hooks) h.hurt?.(this, c);
    this.mercy?.(c);
    if (c.cancel) {
      p.iframes = Math.max(p.iframes, 0.5);
      this.emit({ e: 'guard', x: p.x, y: p.y });
      return false;
    }
    let left = c.amount;
    if (p.shield > 0) {
      const s = Math.min(p.shield, left);
      p.shield -= s;
      left -= s;
    }
    p.hp = Math.max(0, p.hp - left);
    p.iframes = this.stats.hurtIframes;
    p.hurtT = 0;
    p.flow = 0;
    if (p.state === 'lunge' || p.state === 'zip') p.state = 'free';
    p.flying = false;
    p.landT = 0;
    this.thread.drawing = false;
    const dx = p.x - x, dy = p.y - y, d = len(dx, dy) || 1;
    // Far enough that the thread she drops is out of reach until she goes back for it.
    p.kx = (dx / d) * 1250;
    p.ky = (dy / d) * 1250;
    p.vx = p.vy = 0;
    this.freeze(0.075);
    this.after(SHOVE, () => this.slowmo(0.4, 0.2));
    this.emit({ e: 'hurt', x: p.x, y: p.y, amount: c.amount, took: left, hp: p.hp, dx: dx / d, dy: dy / d, sx: x, sy: y, by });
    if (!c.keepThread) this.fumble();
    if (p.hp <= 0) {
      p.state = 'dead';
      this.emit({ e: 'die!', x: p.x, y: p.y });
    }
    return true;
  }

  heal(n: number): void {
    const p = this.player, was = p.hp;
    p.hp = Math.min(this.stats.maxHp, p.hp + n);
    if (p.hp > was) this.emit({ e: 'heal', amount: p.hp - was, hp: p.hp });
  }

  // ------------------------------------------------------------------ thread

  /** Hurt: the thread is knocked out of her hand. It lies there for a moment with everything still on it. */
  private fumble(): void {
    const p = this.player, th = this.thread;
    if (this.fallen) this.lose();
    if (th.empty) return;
    this.lastBeads = th.beads.length;
    if (!th.beads.length) {
      this.snap('hit', th.strokes.length);
      return;
    }
    th.sort();
    const z = th.strokes[th.strokes.length - 1]!, q = this.arena.resolve(z.x1, z.y1, 10);
    this.fallen = { th, t: this.stats.dropTime, dur: this.stats.dropTime, x: q.x, y: q.y };
    for (const b of th.beads) if (b.ent.etype === 'enemy') (b.ent as Enemy).stun = Math.max((b.ent as Enemy).stun, this.stats.dropTime + 0.1);
    this.thread = new Thread();
    this.syncLaces();
    this.emit({ e: 'thread', what: 'dropped', x: q.x, y: q.y, n: th.beads.length });
  }

  /** Too late: a dropped thread comes apart. */
  private lose(): void {
    const f = this.fallen;
    if (!f) return;
    this.fallen = null;
    const pts: number[] = [];
    for (const q of f.th.strokes) pts.push(q.x0, q.y0, q.x1, q.y1);
    const lost = f.th.beads.slice();
    this.release(lost);
    this.emit({ e: 'snap', x: f.x, y: f.y, lost: lost.length, cause: 'hit', pts });
    this.emit({ e: 'thread', what: 'lost', x: f.x, y: f.y, n: lost.length });
    for (const h of this.hooks) h.snap?.(this, lost, 'hit');
  }

  private stepFallen(dt: number): void {
    const f = this.fallen, p = this.player;
    if (!f) return;
    f.th.beads = f.th.beads.filter((b) => !b.ent.dead && !b.ent.yank);
    f.th.tether();
    f.t -= dt;
    if (f.t <= 0 || !f.th.beads.length || p.state === 'dead' || this.cleared) {
      this.lose();
      return;
    }
    // She has to have let go of it first: knocked back out of reach, then come back.
    if (f.dur - f.t < 0.3 || dist(p.x, p.y, f.x, f.y) > 42) return;
    const cur = this.thread, n = f.th.beads.length;
    this.fallen = null;
    f.th.splice(cur, this.levels);
    this.thread = f.th;
    if (f.th.strokes.length > this.stats.spool) this.slip(f.th.strokes.length - this.stats.spool);
    this.syncLaces();
    this.emit({ e: 'thread', what: 'regrabbed', x: f.x, y: f.y, n });
    for (const h of this.hooks) h.regrab?.(this, n);
  }

  /** Lose the oldest `n` strokes of the live thread and everything on them. */
  snap(cause: 'hit' | 'cut' | 'break', n: number): void {
    const th = this.thread;
    n = Math.min(n, th.strokes.length);
    if (n <= 0) return;
    const pts: number[] = [];
    for (let i = 0; i < n; i++) pts.push(th.strokes[i]!.x0, th.strokes[i]!.y0, th.strokes[i]!.x1, th.strokes[i]!.y1);
    const e = th.strokes[n - 1]!;
    const lost = th.drop(n, this.levels);
    this.release(lost);
    this.emit({ e: 'snap', x: e.x1, y: e.y1, lost: lost.length, cause, pts });
    for (const h of this.hooks) h.snap?.(this, lost, cause);
  }

  /** Something on the thread cuts itself down, and everything strung before it falls too. */
  cutDown(e: Enemy): void {
    const b = this.thread.beads.find((q) => q.ent === e);
    if (!b) return;
    this.emit({ e: 'sfx', id: 'snip', x: e.x, y: e.y });
    this.snap('cut', b.k + 1);
    e.n['free'] = this.t + 1.2;
  }

  /** A blade from A to B. Everything beyond the cut falls off; what is still tied to you stays. */
  cutThread(ax: number, ay: number, bx: number, by: number, cause: 'cut' | 'break' = 'cut'): boolean {
    const p = this.player, th = this.thread, m = th.strokes.length;
    if (!m) return false;
    const z = th.strokes[m - 1]!;
    if (!th.drawing && segIntersect(ax, ay, bx, by, z.x1, z.y1, p.x, p.y)) {
      this.snap(cause, m);
      return true;
    }
    for (let i = m - (th.drawing ? 2 : 1); i >= 0; i--) {
      const s = th.strokes[i]!;
      if (segIntersect(ax, ay, bx, by, s.x0, s.y0, s.x1, s.y1)) {
        this.snap(cause, i + 1);
        return true;
      }
    }
    return false;
  }

  private stepThread(dt: number): void {
    const th = this.thread;
    if (th.empty) {
      for (const t of this.tears) t.ready = false;
      return;
    }
    // Things that died or were taken by another pull slip off.
    if (th.beads.some((b) => b.ent.dead || b.ent.yank)) th.beads = th.beads.filter((b) => !b.ent.dead && !b.ent.yank);
    th.tether();
    // Some things do not hang quietly.
    for (const b of th.beads.slice()) if (b.ent.etype === 'enemy') (b.ent as Enemy).def.onHeld?.(b.ent as Enemy, this, this.t - b.t, dt);
    // Whatever blunders into a laid line is caught on it.
    for (const e of this.enemies) {
      if (e.dead || e.strung || e.yank || e.hidden || e.boss || e.emerge > 0) continue;
      const mode = this.stats.sticky ? 'catch' : e.def.thread ?? (e.def.flying ? 'over' : 'catch');
      if (mode === 'over' || (e.n['free'] ?? 0) > this.t) continue;
      const h = th.touching(e.x, e.y, e.r * 0.45 + this.stats.snagRadius, this.t, 0.09);
      if (!h) continue;
      if (mode === 'break') {
        if (e.stun <= 0 && len(e.vx, e.vy) > 20) this.snap('break', h.k + 1);
        continue;
      }
      this.catch({ ent: e, how: 'snagged', k: h.k, u: h.u, hx: h.x, hy: h.y, t: this.t });
      e.stun = Math.max(e.stun, 0.35);
      this.emit({ e: 'snag', ent: e, x: h.x, y: h.y, n: th.beads.length });
    }
    th.tally = this.tally();
    const hit = this.strikes(th, th.tally, th.anchor());
    for (const t of this.tears) t.ready = hit !== null && hit.tear === t && hit.closes;
  }

  private stepGhosts(dt: number): void {
    for (const g of this.ghosts) {
      g.t -= dt;
      g.th.tether();
      for (const e of this.enemies) {
        if (e.dead || e.strung || e.yank || e.hidden || e.boss || e.emerge > 0 || (e.n['free'] ?? 0) > this.t) continue;
        const h = g.th.touching(e.x, e.y, e.r * 0.5 + 3, this.t, 0.05);
        if (!h) continue;
        g.th.beads.push({ ent: e, how: 'snagged', k: h.k, u: h.u, hx: h.x, hy: h.y, t: this.t });
        g.th.sort();
        e.strung = 1;
        e.stun = Math.max(e.stun, 0.35);
        this.emit({ e: 'snag', ent: e, x: h.x, y: h.y, n: g.th.beads.length });
      }
      if (g.t <= 0) {
        g.th.read(this.levels);
        this.pullThread(g.th);
      }
    }
    if (this.ghosts.some((g) => g.t <= 0)) this.ghosts = this.ghosts.filter((g) => g.t > 0);
  }

  /** What a pull would be worth this instant. Pure: also drives the live preview. */
  /** `each` hears what everybody added, one at a time. */
  tally(th: Thread = this.thread, each?: (p: Part) => void): Tally {
    const st = this.stats, kinds: Record<Material, number> = { fluff: 0, steel: 0, wing: 0, button: 0 };
    let chips = st.chips + th.laces.length * st.laceChips, ringed = 0, shots = 0;
    for (const b of th.beads) {
      chips += b.ent.weight * (b.how === 'pierced' ? st.beadWeight : st.snagWeight);
      if (b.how === 'ringed') ringed++;
      const m = materialOf(b.ent);
      if (m) kinds[m]++;
      if (b.ent.etype === 'shot') shots++;
    }
    const beads = th.beads.length, set = readSet(kinds, this.levels), shape = th.shape, patterns: PatternHit[] = [];
    if (set) patterns.push(set);
    if (shape) patterns.push({ id: shape.id, rank: shape.rank, mult: shape.mult });
    if (beads >= 5 && th.sealing()) patterns.push({ id: 'whipstitch', rank: 1, mult: 0 });
    const t: Tally = { chips, mult: 1 + st.mult + st.perBead * Math.max(0, beads - 1 - shots * 0.6), final: st.final, total: 0, patterns, shape, set, crossings: th.crossings, beads, kinds, ringed, thread: th };
    for (const q of patterns) {
      t.mult += q.mult;
      each?.({ by: q.id, chips: 0, mult: q.mult, times: 1 });
    }
    for (let turn = 0; turn < 4; turn++) for (const h of this.hooks) {
      if (!h.tally || (h.turn ?? 0) !== turn) continue;
      const { chips: c, mult: m, final: f } = t;
      h.tally(this, t);
      each?.({ by: h.by ?? '', chips: t.chips - c, mult: t.mult - m, times: f ? t.final / f : 1 });
    }
    t.total = beads > 0 ? Math.max(1, Math.round(t.chips * t.mult * t.final)) : 0;
    return t;
  }

  /** What a pull of this worth would do to the tear it ends on. */
  strikes(th: Thread, t: Tally, a: Anchor | null): { tear: Tear; dmg: number; net: number; closes: boolean; clean: boolean; swatch: boolean; /** By somebody knotted, who is not on this thread. */ held: boolean } | null {
    if (!a || a.kind !== 'tear') return null;
    const tear = a.ent as Tear;
    if (tear.dead || tear.mending) return null;
    const whip = t.patterns.some((q) => q.id === 'whipstitch'), given = (id: ShapeId): boolean => t.shape?.id === id || th.figures.has(id), swatch = tear.swatch !== null && given(tear.swatch);
    const dmg = Math.round(tearDamage(t.total, th.lacedOf(tear), tear.eyelets.length) * (whip ? 1 + 0.33 * (1 + 0.5 * (this.levels.whipstitch ?? 0)) : 1) * asked(tear, given));
    // While its warden is loose the tear is held open; string the warden onto the same thread and it goes in too.
    const held = tear.warden !== null && !tear.warden.dead && !th.has(tear.warden);
    const net = held || t.beads < 1 ? 0 : Math.max(0, dmg - (whip ? 0 : tear.spring(this.stats.bite)));
    return { tear, dmg, net, closes: net >= tear.strain, clean: tear.tugs === 0, swatch, held };
  }

  /** Takes strain off a tear without closing it. */
  strain(t: Tear, n: number): void {
    t.tugs++;
    t.mending = false;
    if (t.warden && !t.warden.dead && n <= 0) {
      this.emit({ e: 'held', ent: t, x: t.x, y: t.y });
      return;
    }
    t.strain = Math.max(1, t.strain - n);
    t.flash = 1;
    this.emit({ e: 'tearHit', ent: t, amount: n, left: t.strain });
  }

  /**
   * How much of an occasion a pull is, 0 to 1: mostly against what this room is asking for, and a little against anything there has ever been.
   * Everything that is seen, heard and felt about it goes by this. It decides nothing.
   */
  heft(total: number): number {
    const n = this.tears.length, need = n ? this.tears.reduce((a, t) => a + t.maxStrain, 0) / n : this.boss ? this.boss.max * 0.07 : 200, v = Math.log10(Math.max(1, total));
    return clamp(0.62 * clamp(0.5 + 0.55 * (v - Math.log10(Math.max(1, need))), 0, 1) + 0.38 * clamp((v - 1.2) / 3, 0, 1), 0, 1);
  }

  pull(flying = false): Cinch | null {
    const p = this.player;
    p.pullT = 0;
    if (p.state === 'lunge') {
      p.state = 'free';
      p.hooked = null;
      this.thread.drawing = false;
      this.thread.sort();
      p.vx = p.ldx * 260;
      p.vy = p.ldy * 260;
      p.sinceLunge = 0;
    }
    return this.pullThread(this.thread, flying);
  }

  pullThread(th: Thread, flying = false): Cinch | null {
    const p = this.player, mine = th === this.thread, anchor = th.anchor();
    if (!anchor || !th.beads.length) {
      if (mine) {
        // Laces with nothing on them: the tear tugs back.
        if (anchor?.kind === 'tear') this.emit({ e: 'held', ent: anchor.ent!, x: anchor.x, y: anchor.y });
        const pts = th.strokes.flatMap((s) => [s.x0, s.y0, s.x1, s.y1]);
        this.thread = new Thread();
        this.syncLaces();
        this.emit({ e: 'emptyPull', x: p.x, y: p.y, pts });
      }
      return null;
    }
    // Nothing on the thread will move, so she does.
    if (mine && anchor.ent?.fixed && anchor.ent.etype === 'prop' && th.beads.every((b) => b.ent.fixed)) {
      const d = dist(p.x, p.y, anchor.ent.x, anchor.ent.y);
      if (d > 60) {
        const k = (d - anchor.ent.r - 20) / d, q = this.arena.resolve(p.x + (anchor.ent.x - p.x) * k, p.y + (anchor.ent.y - p.y) * k, p.bodyR);
        p.zx = q.x;
        p.zy = q.y;
        p.state = 'zip';
        p.iframes = Math.max(p.iframes, d / 1500 + 0.03);
        this.emit({ e: 'zip', x: p.x, y: p.y });
      }
      this.release(th.beads);
      this.thread = new Thread();
      this.syncLaces();
      return null;
    }
    const late: Part[] = [], tally = this.tally(th, (q) => late.push(q)), sum = sumUp(tally, this.sheet, late);
    const pts: number[] = [];
    for (const q of th.polyline()) pts.push(q.x, q.y);
    const forms: Partial<Record<PatternId, number>> = {};
    for (const q of tally.patterns) forms[q.id] = q.rank;
    const z = th.strokes[Math.min(anchor.k, th.strokes.length - 1)]!, zl = dist(z.x0, z.y0, z.x1, z.y1) || 1;
    const c: Cinch = {
      id: this.id(), t: 0, taut: 0.07, dur: 0, flights: [], still: [], anchor, ax: anchor.x, ay: anchor.y, n: tally.beads, tally, total: tally.total, pts,
      dx: (z.x1 - z.x0) / zl, dy: (z.y1 - z.y0) / zl, forms, popped: 0, landed: 0, started: false, tear: this.strikes(th, tally, anchor), sewn: 0, done: false, heft: this.heft(tally.total), hold: 0,
    };
    if (c.tear) {
      const { tear, dmg, swatch } = c.tear;
      sum.tear = { laced: th.lacedOf(tear), of: tear.eyelets.length, whip: forms.whipstitch !== undefined, swatch, times: dmg / Math.max(1, tally.total), felt: dmg };
      if (tear.swatch !== null && !swatch && tear.stubborn < 1) sum.tear.wanted = { figure: tear.swatch, felt: tear.stubborn };
      if (c.tear.held) sum.tear.held = true;
      if (c.tear.closes) tear.mending = true;
    }
    // Lay out what flies.
    const seen = new Set<Ent>();
    for (const b of th.beads) {
      const e = b.ent;
      if (e === anchor.ent || seen.has(e) || e.dead) continue;
      seen.add(e);
      e.yank = c.id;
      e.strung = 0;
      if (e.fixed) {
        c.still.push(e);
        continue;
      }
      const path = th.pathTo(b.k, b.u, e.x, e.y, anchor);
      let L = 0;
      for (let i = 2; i < path.length; i += 2) L += dist(path[i - 2]!, path[i - 1]!, path[i]!, path[i + 1]!);
      c.flights.push({ ent: e, path, len: Math.max(L, 1), s: 0, at: 0, landed: false, struck: new Set(), dx: 0, dy: 0 });
    }
    if (anchor.ent && anchor.ent.etype !== 'tear') {
      const e = anchor.ent, boss = e.etype === 'enemy' && (e as Enemy).boss;
      if (!boss) e.yank = c.id;
      e.strung = 0;
      // Hooking a lone thing drags it to you.
      if (tally.beads === 1 && !c.flights.length && !e.fixed && !boss) {
        const d = dist(e.x, e.y, p.x, p.y), stop = Math.max(0, d - 74);
        if (stop > 4) {
          c.ax = e.x + ((p.x - e.x) / d) * stop;
          c.ay = e.y + ((p.y - e.y) / d) * stop;
          c.flights.push({ ent: e, path: [e.x, e.y, c.ax, c.ay], len: stop, s: 0, at: 0, landed: false, struck: new Set(), dx: 0, dy: 0 });
        }
      }
    }
    launch(this, c);
    this.cinches.push(c);
    const heft = c.heft;
    this.emit({ e: 'pull', id: c.id, n: c.n, total: c.total, sum, mine, patterns: tally.patterns, ax: c.ax, ay: c.ay, anchor: anchor.kind, closes: c.tear?.closes ?? false, flying, heft });
    this.freeze(0.022 + heft * 0.028);
    // Everything holds its breath but her: her feet are her own.
    if (heft > 0.5 || (c.tear?.closes && c.n >= 3)) this.slowmo(0.48 - heft * 0.16, 0.1 + heft * 0.17, false);
    for (const h of this.hooks) h.pull?.(this, c, th);
    if (mine) this.thread = new Thread();
    this.syncLaces();
    return c;
  }

  /** Reeling herself in along her own thread to something that will not budge. */
  private stepZip(dt: number): void {
    const p = this.player, dx = p.zx - p.x, dy = p.zy - p.y, d = len(dx, dy), s = 1500 * dt;
    if (d <= s) {
      p.x = p.zx;
      p.y = p.zy;
      p.state = 'free';
      p.vx = p.vy = 0;
      p.landT = 0;
      this.collidePlayer();
      return;
    }
    p.x += (dx / d) * s;
    p.y += (dy / d) * s;
    p.face = Math.atan2(dy, dx);
  }

  /** A woven mat: stops shots dead, and loose things cannot walk onto it. */
  mat(x: number, y: number, r: number, dur: number): void {
    this.emit({ e: 'mat', x, y, r });
    this.hazard({
      kind: 'mat', x, y, r, dur, dmg: 0,
      tick: (h, w) => {
        for (const q of w.shots) if (!q.dead && !q.strung && !q.yank && dist2(q.x, q.y, h.x, h.y) < h.r * h.r) w.endShot(q);
        for (const e of w.enemies) {
          if (e.dead || e.strung || e.yank || e.boss || e.fixed || e.def.flying) continue;
          const dx = e.x - h.x, dy = e.y - h.y, d = len(dx, dy);
          if (d < h.r + e.r * 0.5 && d > 0.1) {
            e.x = h.x + (dx / d) * (h.r + e.r * 0.5);
            e.y = h.y + (dy / d) * (h.r + e.r * 0.5);
          }
        }
      },
    });
  }

  /** Asked before a small thing winds up to strike: crowds take turns. Bosses and elites never ask. */
  mayStrike(e: Enemy, sec = 1): boolean {
    if (e.tough) {
      e.n['went'] = 1;
      return true;
    }
    this.strikers = this.strikers.filter((q) => q.until > this.t && !q.e.dead && !q.e.strung && q.e !== e);
    const n = this.thread.beads.length;
    if (this.strikers.length >= this.nerve + (n >= 5 ? 1 : 0) + (n >= 8 ? 1 : 0)) return false;
    this.strikers.push({ e, until: this.t + sec });
    e.n['went'] = 1;
    return true;
  }

  areaDamage(x: number, y: number, r: number, amount: number, src: DamageSource, skipYank = 0, push = 120): number {
    let hits = 0;
    for (const e of this.enemies) {
      if (e.dead || e.hidden || (skipYank && e.yank === skipYank)) continue;
      const d = dist(x, y, e.x, e.y);
      if (d > r + e.r) continue;
      const k = d > 1 ? 1 / d : 0;
      e.kx += (e.x - x) * k * push;
      e.ky += (e.y - y) * k * push;
      this.damage(e, amount, src, (e.x - x) * k, (e.y - y) * k);
      hits++;
    }
    return hits;
  }

  /** Hostile or neutral explosion that hurts everyone. */
  blast(x: number, y: number, r: number, amount: number, kind = 'blast', hurtsPlayer = true): void {
    this.emit({ e: 'blast', x, y, r, kind });
    this.areaDamage(x, y, r, amount, 'blast', 0, 320);
    if (hurtsPlayer && dist(x, y, this.player.x, this.player.y) < r + this.player.r) this.hurt(1, x, y);
    for (const q of this.props) if (!q.dead && q.def.onStruck && dist(x, y, q.x, q.y) < r + q.r) q.def.onStruck(q, this, q, amount);
  }

  damage(e: Enemy, amount: number, src: DamageSource, dx = 0, dy = 0, pierce = false): number {
    if (e.dead || e.invuln > 0) return 0;
    const c: DamageCtx = { ent: e, amount, src, dx, dy, pierce };
    for (const h of this.hooks) h.damage?.(this, c);
    if (e.armor > 0 && !c.pierce && src !== 'prick' && src !== 'burn') c.amount = Math.max(1, c.amount - e.armor);
    let n = Math.max(0, Math.round(c.amount));
    if (n <= 0) return 0;
    if (e.boss) {
      // One pull can take a third of a boss and no more; what is left over falls out as buttons.
      if (this.t - (e.n['burstT'] ?? -9) > 0.7) {
        e.n['burstT'] = this.t;
        e.n['burst'] = 0;
      }
      const room = Math.max(0, Math.round(e.maxHp * 0.34) - (e.n['burst'] ?? 0)), over = n - room;
      if (over > 0) {
        if ((e.n['spare'] ?? -9) < this.t) {
          this.dropButtons(e.x, e.y, 5);
          e.n['spare'] = this.t + 1.5;
        }
        n = room;
        if (n <= 0) return 0;
      }
      e.n['burst'] = (e.n['burst'] ?? 0) + n;
    }
    // Nothing dies on the thread: it takes what is coming to it when you pull.
    if (e.strung && !e.yank) n = Math.min(n, e.hp - 1);
    if (n <= 0) return 0;
    e.hp -= n;
    e.flash = 0.12;
    const kill = e.hp <= 0;
    this.emit({ e: 'hit', ent: e, x: e.x, y: e.y, amount: n, src, kill, big: src === 'cinch' });
    e.def.onHurt?.(e, this, n);
    if (e.hp <= 0) this.kill(e, src, dx, dy);
    return n;
  }

  kill(e: Enemy, src: DamageSource, dx = 0, dy = 0, sewn = false): void {
    if (e.dead) return;
    e.dead = true;
    e.brain = null;
    this.dropChalk(e.id);
    this.emit({ e: 'die', ent: e, x: e.x, y: e.y, vx: dx * 200 + e.kx, vy: dy * 200 + e.ky, src, sewn });
    if (e.def.loot > 0 && !e.poor) this.dropButtons(e.x, e.y, e.def.loot * (e.elite ? 5 : 0.5) * (this.cleared ? 0.5 : 1));
    e.def.onDeath?.(e, this);
    for (const h of this.hooks) h.kill?.(this, { enemy: e, src, sewn });
  }

  mend(t: Tear, clean: boolean, sewn: number, swatch = false, whip = false): void {
    if (t.dead) return;
    t.dead = true;
    t.mending = false;
    if (t.swell > 0) this.hushTear(t);
    this.tearsShut++;
    this.shutAt = { x: t.x, y: t.y };
    this.calmT = 1.6;
    const last = this.tearTotal > 0 ? this.tearsShut >= this.tearTotal : this.tears.every((q) => q.dead);
    this.emit({ e: 'mend', ent: t, x: t.x, y: t.y, clean, sewn, last, swatch, whip });
    // Sewing pays; standing about does not.
    this.dropButtons(t.x, t.y, 1 + (clean ? 3 : 0) + (swatch ? 3 : 0) + Math.min(6, sewn));
    for (const h of this.hooks) h.mend?.(this, { tear: t, clean, sewn, last, swatch });
  }

  // ------------------------------------------------------------------ others

  private stepTears(dt: number, others: number): void {
    let loose = 0;
    for (const e of this.enemies) if (!e.dead && !e.strung && !e.yank && e.def.cost < 3) loose++;
    for (const t of this.tears) {
      if (t.dead) {
        t.gape = damp(t.gape, 0, 14, dt);
        continue;
      }
      t.age += dt;
      if (!t.open) {
        if (t.age >= t.opensAt) {
          t.open = true;
          this.emit({ e: 'tearOpen', ent: t });
        }
        continue;
      }
      t.openT += dt;
      t.flash = Math.max(0, t.flash - dt * 3);
      if (!t.mending) {
        // Cloth pulls itself open again, slowly; and after long enough it is simply tired.
        const full = t.full;
        t.strain = Math.min(full, Math.max(t.strain, 1) + t.maxStrain * 0.03 * t.knits * dt * (t.strain < full ? 1 : 0));
      }
      t.gape = damp(t.gape, t.mending ? 0.15 : 0.45 + 0.55 * (t.strain / t.maxStrain), t.mending ? 20 : 7, dt);
      if (t.mending || this.cleared) {
        if (t.swell > 0) this.hushTear(t);
        continue;
      }
      if (t.swell > 0) {
        this.breathe(t, others);
        continue;
      }
      t.spawnT -= dt;
      const first = t.burst.length > 0;
      // When the room runs short of things to string, the next breath comes early.
      if (!first && loose < 6 && this.calmT <= 0) t.spawnT = Math.min(t.spawnT, 0.7);
      if (t.spawnT > 0 || (!first && this.calmT > 0)) continue;
      const ids = first ? t.burst.splice(0) : [];
      if (!first) {
        let alive = 0;
        for (const e of this.enemies) if (e.tear === t.id) alive++;
        const n = Math.min(t.gust, t.cap - alive);
        if (!t.brood.length || n < Math.min(3, t.gust) || this.enemies.length > 24) {
          t.spawnT = 0.5;
          continue;
        }
        for (let i = 0; i < n; i++) ids.push(t.brood[t.spawned++ % t.brood.length]!);
      }
      t.spawnT = first ? t.first : t.every;
      loose += ids.length;
      if (first || this.breath <= 0) this.exhale(t, ids, !first);
      else {
        t.held = ids;
        t.swell = SWELL;
        this.chalkCircle(t.id, t.x, t.y, this.breath, SWELL);
        this.emit({ e: 'swell', ent: t, x: t.x, y: t.y, r: this.breath });
      }
    }
  }

  private hushTear(t: Tear): void {
    t.swell = 0;
    t.held = [];
    this.dropChalk(t.id);
  }

  /**
   * In, and then out. While a tear draws breath whatever is small and loose is drawn toward it and bunches up, which
   * is the best moment there is to go straight through the lot. When it lets go, nobody wants to be standing there.
   */
  private breathe(t: Tear, dt: number): void {
    const r = this.breath;
    t.swell -= dt;
    for (const e of this.enemies) {
      if (e.dead || e.strung || e.yank || e.boss || e.fixed || e.hidden || e.emerge > 0 || e.def.cost >= 3) continue;
      const dx = t.x - e.x, dy = t.y - e.y, d = len(dx, dy);
      if (d > r + 120 || d < 34) continue;
      const k = (1400 * dt) / d;
      e.kx += dx * k;
      e.ky += dy * k;
    }
    if (t.swell > 0) return;
    t.swell = 0;
    this.emit({ e: 'blast', x: t.x, y: t.y, r, kind: 'breath' });
    for (const e of this.enemies) {
      if (e.dead || e.strung || e.yank || e.boss || e.fixed || e.hidden || e.emerge > 0) continue;
      const dx = e.x - t.x, dy = e.y - t.y, d = len(dx, dy) || 1;
      if (d > r) continue;
      e.kx += (dx / d) * 420;
      e.ky += (dy / d) * 420;
      if (!e.tough) e.stun = Math.max(e.stun, 0.35);
    }
    const p = this.player;
    if (dist(p.x, p.y, t.x, t.y) < r) this.hurt(1, t.x, t.y);
    this.exhale(t, t.held.splice(0), true);
  }

  /** A tear breathes out: everything at once, thrown well into the room, laid out like an offer. */
  exhale(t: Tear, ids: readonly string[], poor = false): void {
    this.emit({ e: 'exhale', ent: t, n: ids.length });
    let i = 0;
    for (const q of deal(this, t, ids)) {
      const elite = q.id.startsWith('*'), u = this.rng.spread(t.len * 0.3), dur = 0.5 + i++ * 0.02;
      const x = t.x + t.dx * u, y = t.y + t.dy * u, e = this.spawn(elite ? q.id.slice(1) : q.id, x, y, { emerge: dur, tear: t.id, elite });
      e.toss = { x0: x, y0: y, x1: q.x, y1: q.y, dur };
      e.poor = poor;
      if (elite) t.warden = e;
    }
  }

  private stepEnemy(e: Enemy, dt: number): void {
    if (e.dead) return;
    e.age += dt;
    e.flash = Math.max(0, e.flash - dt);
    e.invuln = Math.max(0, e.invuln - dt);
    if (e.burn > 0) {
      e.burn -= dt;
      e.burnTick += dt;
      if (e.burnTick >= 0.25) {
        e.burnTick = 0;
        this.damage(e, Math.max(1, e.maxHp * 0.02 + (this.n['burnPower'] ?? 2)), 'burn');
        if (e.dead) return;
      }
    }
    e.chill = Math.max(0, e.chill - dt);
    e.shock = Math.max(0, e.shock - dt);
    if (e.yank) return;
    const slow = (e.strung ? this.stats.strungSlow : 1) * (e.chill > 0 ? 0.55 : 1);
    if (e.emerge > 0) {
      e.emerge -= dt;
      e.vx = e.vy = 0;
      if (e.toss) {
        const o = e.toss, k = clamp(1 - e.emerge / o.dur, 0, 1), u = 1 - (1 - k) ** 2.2;
        e.x = o.x0 + (o.x1 - o.x0) * u;
        e.y = o.y0 + (o.y1 - o.y0) * u;
        if (e.emerge <= 0) e.toss = null;
      }
    } else if (e.stun > 0) {
      e.stun -= dt;
      e.vx = e.vy = 0;
    } else {
      e.animT += dt * slow;
      // (Whoever has just hopped out of the way has its mind made up. But a warning is as long as it is: once there is chalk on the cloth nobody hurries.)
      const keen = !e.boss && !e.n['went'] && !this.chalks.some((c) => c.owner === e.id) && (e.n['hopped'] ? this.t - e.n['hopped'] < 1 : this.eager > 1 && e.age < 4);
      e.n['clock'] = (e.n['clock'] ?? 0) + dt * slow * (keen ? Math.max(this.eager, e.n['hopped'] ? 3 : 1) : 1);
      this.acting = e;
      if (e.brain && e.brain.next().done) e.brain = e.def.brain(e, this);
      e.def.onTick?.(e, this, dt * slow);
      this.acting = null;
      if (e.dead) return;
    }
    // A full thread hums, and whatever is loose can hear it. The higher up the quilt, the brisker they are anyway.
    // Walking only: something that has committed to a dash goes exactly as far as the chalk said it would.
    const dash = e.vx * e.vx + e.vy * e.vy > (e.def.speed * 1.5) ** 2;
    const go = e.strung || e.boss || dash ? slow : slow * this.pace * (1 + Math.min(0.6, Math.max(0, this.thread.beads.length - 3) * this.stats.hum));
    e.x += (e.vx * go + (e.fixed ? 0 : e.kx)) * dt;
    e.y += (e.vy * go + (e.fixed ? 0 : e.ky)) * dt;
    e.kx = damp(e.kx, 0, 7, dt);
    e.ky = damp(e.ky, 0, 7, dt);
    const q = this.arena.resolve(e.x, e.y, e.r * 0.8);
    if (q.hit) {
      const into = -(e.kx * q.nx + e.ky * q.ny);
      e.x = q.x;
      e.y = q.y;
      if (into > 240 && e.stun > 0) {
        this.emit({ e: 'slam', x: e.x, y: e.y, power: into });
        e.kx = -e.kx * 0.3;
        e.ky = -e.ky * 0.3;
      }
      e.n['wall'] = 1;
    } else e.n['wall'] = 0;
    if (!e.def.flying)
      for (const pr of this.props) {
        if (!pr.def.solid || pr.dead || pr.yank) continue;
        const rr = pr.r + e.r * 0.7, dx = e.x - pr.x, dy = e.y - pr.y, d2 = dx * dx + dy * dy;
        if (d2 < rr * rr && d2 > 0.01) {
          const d = Math.sqrt(d2);
          e.x = pr.x + (dx / d) * rr;
          e.y = pr.y + (dy / d) * rr;
        }
      }
    // Touch. Strung or stunned things are too tangled up to hurt you.
    if (e.def.contact > 0 && !e.strung && e.stun <= 0 && e.emerge <= 0 && !e.hidden) {
      const p = this.player, rr = e.r * 0.82 + p.r;
      if (dist2(e.x, e.y, p.x, p.y) < rr * rr) this.hurt(e.def.contact, e.x, e.y, e);
    }
  }

  private separate(): void {
    const es = this.enemies;
    for (let i = 0; i < es.length; i++) {
      const a = es[i]!;
      if (a.dead || a.yank || a.hidden) continue;
      for (let j = i + 1; j < es.length; j++) {
        const b = es[j]!;
        if (b.dead || b.yank || b.hidden || a.def.flying !== b.def.flying) continue;
        const rr = (a.r + b.r) * 0.86, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 < 1e-4) continue;
        const d = Math.sqrt(d2), push = (rr - d) * 0.12, wa = a.fixed ? 0 : 1 / a.mass, wb = b.fixed ? 0 : 1 / b.mass, s = wa + wb;
        if (s <= 0) continue;
        a.x -= (dx / d) * push * (wa / s);
        a.y -= (dy / d) * push * (wa / s);
        b.x += (dx / d) * push * (wb / s);
        b.y += (dy / d) * push * (wb / s);
      }
    }
  }

  private stepShots(dt: number): void {
    const p = this.player;
    for (const s of this.shots) {
      if (s.dead || s.yank) continue;
      s.age += dt;
      if (s.strung) continue;
      s.life -= dt;
      this.acting = s.from;
      s.tick?.(s, this, dt);
      this.acting = null;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0 || !this.arena.inside(s.x, s.y)) {
        this.endShot(s);
        continue;
      }
      const rr = s.r * 0.8 + p.r;
      if (dist2(s.x, s.y, p.x, p.y) < rr * rr && this.hurt(s.dmg, s.x - s.vx * 0.05, s.y - s.vy * 0.05, s.from)) this.endShot(s);
    }
  }

  endShot(s: Shot): void {
    if (s.dead) return;
    s.dead = true;
    this.emit({ e: 'shotEnd', x: s.x, y: s.y, kind: s.kind, vx: s.vx, vy: s.vy });
    const was = this.acting;
    this.acting = s.from;
    s.onEnd?.(s, this);
    this.acting = was;
  }

  private stepHazards(dt: number): void {
    const p = this.player;
    for (const h of this.hazards) {
      if (h.dead) continue;
      h.t += dt;
      this.acting = h.from;
      h.tick?.(h, this, dt);
      this.acting = null;
      if (h.t >= h.dur) {
        h.dead = true;
        continue;
      }
      if (h.t < h.arm || h.dmg <= 0) continue;
      const rr = h.r + p.r;
      if (segDist2(p.x, p.y, h.x, h.y, h.x2, h.y2) < rr * rr) this.hurt(h.dmg, h.x, h.y, h.from);
    }
  }

  private stepProps(dt: number): void {
    for (const q of this.props) {
      q.age += dt;
      q.wobble = Math.max(0, q.wobble - dt * 2.4);
      if (!q.yank) q.def.onTick?.(q, this, dt);
      if (!q.fixed && !q.yank) {
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.vx = damp(q.vx, 0, 5, dt);
        q.vy = damp(q.vy, 0, 5, dt);
        const r = this.arena.resolve(q.x, q.y, q.r);
        q.x = r.x;
        q.y = r.y;
      }
    }
  }

  private stepPickups(dt: number): void {
    const p = this.player;
    for (const k of this.pickups) {
      k.t += dt;
      const dx = p.x - k.x, dy = p.y - k.y, d = len(dx, dy);
      const pullIn = k.t > 0.35 && (this.cleared || d < this.stats.reach) && p.state !== 'dead';
      if (pullIn) {
        const sp = this.cleared ? 900 : 620;
        k.vx = damp(k.vx, (dx / (d || 1)) * sp, 10, dt);
        k.vy = damp(k.vy, (dy / (d || 1)) * sp, 10, dt);
      } else {
        k.vx = damp(k.vx, 0, 5, dt);
        k.vy = damp(k.vy, 0, 5, dt);
      }
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      if (!pullIn) {
        const q = this.arena.resolve(k.x, k.y, 8);
        k.x = q.x;
        k.y = q.y;
      }
      if (d < 22 && k.t > 0.3 && p.state !== 'dead') {
        k.dead = true;
        if (k.kind === 'button') this.n['buttons'] = (this.n['buttons'] ?? 0) + k.value;
        else if (k.kind === 'stuffing') this.heal(k.value);
        this.emit({ e: 'pickup', kind: k.kind, x: k.x, y: k.y, value: k.value });
      }
    }
  }
}
