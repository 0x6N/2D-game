// The whole fight, headless and deterministic. One World is one room.
import { Rng } from '../core/rng.ts';
import { angleDiff, clamp, damp, dist, dist2, len, segCircle, segDist2, segIntersect, segT } from '../core/math.ts';
import { DT, type Chalk, type DamageSource, type Ent, type Hazard, type Pickup, type PlayerInput } from './types.ts';
import type { SimEvent } from './events.ts';
import { Arena } from './arena.ts';
import { baseStats, type Stats } from './stats.ts';
import { Enemy, Prop, Shot, Tear, type EnemyDef, type Guard, type PropDef, type ShotOpts, type TearOpts } from './ents.ts';
import { type Crossing, type PatternHit, type PatternLevels, readPatterns } from './patterns.ts';
import type { DamageCtx, Hooks, HurtCtx, LungeCtx, PierceCtx } from './hooks.ts';

export interface ThreadNode {
  ent: Ent;
  /** Offset from the entity's centre where the thread passes through. */
  ox: number;
  oy: number;
  x: number;
  y: number;
  t: number;
  /** For tears: which eyelet this stitch laced, else -1. */
  eyelet: number;
  /** Allowed distance to the next bead before the thread drags them together. */
  rest: number;
}

export interface Tally {
  nodes: readonly ThreadNode[];
  chips: number;
  mult: number;
  final: number;
  total: number;
  patterns: PatternHit[];
  crossings: Crossing[];
}

export interface Bead {
  ent: Ent;
  path: number[];
  len: number;
  s: number;
  /** Arrival time after the reel starts. */
  at: number;
  landed: boolean;
  /** Ids already struck in passing. */
  struck: Set<number>;
  dx: number;
  dy: number;
}

export interface Cinch {
  id: number;
  t: number;
  taut: number;
  dur: number;
  beads: Bead[];
  /** Pinned things that take the tally where they stand. */
  still: Ent[];
  anchor: Ent;
  anchorNode: ThreadNode;
  ax: number;
  ay: number;
  n: number;
  tally: Tally;
  total: number;
  /** Polyline as it was when pulled, for rendering the snap. */
  pts: number[];
  crossed: number;
  landed: number;
  closing: { tear: Tear; clean: boolean }[];
  sewn: number;
  done: boolean;
}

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
  state: 'free' | 'lunge' | 'dead' | 'held' = 'free';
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
  bufLunge = 0;
  bufPull = 0;
  pullT = 99;
  /** Consecutive lunges that pierced something. */
  flow = 0;
  moving = false;
  walk = 0;
}

const BUFFER = 0.14;
const TIP = 24;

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
  nodes: ThreadNode[] = [];
  cinches: Cinch[] = [];
  events: SimEvent[] = [];
  stats: Stats = baseStats();
  levels: PatternLevels = {};
  hooks: Hooks[] = [];
  hitstop = 0;
  slow = 1;
  slowT = 0;
  cleared = false;
  /** Rooms without tears (bosses, puzzles) decide for themselves when they are over. */
  autoClear = true;
  script: Generator<void, void, void> | null = null;
  defs: Map<string, EnemyDef>;
  lastTally: Tally | null = null;
  /** Scales enemy health and spawn pressure with depth. */
  hpScale = 1;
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
    for (const h of this.hooks) h.stats?.(s);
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
    const h: Hazard = { id: this.id(), x2: o.x, y2: o.y, r: 40, t: 0, dmg: 1, arm: 0, owner: 0, data: 0, dead: false, ...o };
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

  dropButtons(x: number, y: number, n: number): void {
    n = Math.floor(n * this.stats.buttonGain + this.rng.next());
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
    this.stepPlayer(input, dt);
    for (const h of this.hooks) h.tick?.(this, dt);
    if (this.script && this.script.next().done) this.script = null;
    this.stepTears(dt);
    for (const e of this.enemies) this.stepEnemy(e, dt);
    this.separate();
    this.stepShots(dt);
    this.stepHazards(dt);
    for (const c of this.chalks) c.t += dt;
    if (this.chalks.length) this.chalks = this.chalks.filter((c) => c.t < c.dur);
    this.stepProps(dt);
    this.stepThread();
    for (const c of this.cinches) this.stepCinch(c, dt);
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

  freeze(sec: number): void {
    this.hitstop = Math.max(this.hitstop, sec);
  }
  slowmo(scale: number, sec: number): void {
    if (this.slowT <= 0 || scale <= this.slow) {
      this.slow = scale;
      this.slowT = sec;
    }
  }

  clear(): void {
    if (this.cleared) return;
    this.cleared = true;
    this.emit({ e: 'clear' });
    for (const e of this.enemies) if (!e.dead && !e.boss) this.kill(e, 'mend');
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

    if (p.bufPull > 0) {
      p.bufPull = 0;
      this.pull();
    }

    if (p.state === 'lunge') {
      this.stepLunge(dt);
      const canChain = p.state !== 'lunge' || (p.refunded && p.lungeT > p.lungeDur * 0.62);
      if (canChain && p.bufLunge > 0 && p.charges > 0) this.startLunge(input);
      return;
    }

    if (p.bufLunge > 0) {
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
    p.kx = damp(p.kx, 0, 9, dt);
    p.ky = damp(p.ky, 0, 9, dt);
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

  private startLunge(input: PlayerInput): void {
    const p = this.player, st = this.stats;
    p.bufLunge = 0;
    p.charges--;
    let ang = p.aim;
    ang = this.magnet(ang, input.assist);
    const c: LungeCtx = { dx: Math.cos(ang), dy: Math.sin(ang), dist: st.lungeDist };
    for (const h of this.hooks) h.lunge?.(this, c);
    p.state = 'lunge';
    p.ldx = c.dx;
    p.ldy = c.dy;
    p.lungeDist = c.dist;
    p.lungeDur = st.lungeTime * (c.dist / st.lungeDist);
    p.lungeT = 0;
    p.lungeGone = 0;
    p.hits.clear();
    p.refunded = false;
    p.iframes = Math.max(p.iframes, p.lungeDur + st.iframes);
    p.face = ang;
    p.kx = p.ky = 0;
    this.emit({ e: 'lunge', x: p.x, y: p.y, dx: c.dx, dy: c.dy, dist: c.dist });
    this.sweepPierce(p.x, p.y, p.x + c.dx * TIP, p.y + c.dy * TIP);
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
    for (const e of this.enemies) if (!e.dead && !e.hidden && !e.yank) test(e.x, e.y, e.r, e.strung ? 0.12 : 0);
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

  private stepLunge(dt: number): void {
    const p = this.player;
    p.lungeT += dt;
    const k = Math.min(1, p.lungeT / p.lungeDur);
    // Fast off the mark, easing at the end so the eye can catch where you stopped.
    const s = (1 - (1 - k) ** 1.7) * p.lungeDist;
    const step = Math.max(0, s - p.lungeGone);
    p.lungeGone = s;
    const ox = p.x, oy = p.y;
    p.x += p.ldx * step;
    p.y += p.ldy * step;
    const q = this.arena.resolve(p.x, p.y, p.bodyR);
    if (q.hit) {
      p.x = q.x;
      p.y = q.y;
    }
    this.sweepPierce(ox, oy, p.x + p.ldx * TIP, p.y + p.ldy * TIP);
    if (p.state !== 'lunge') return;
    if (k >= 1) this.endLunge();
  }

  private endLunge(): void {
    const p = this.player;
    p.state = 'free';
    p.sinceLunge = 0;
    p.vx = p.ldx * 300;
    p.vy = p.ldy * 300;
    if (p.hits.size === 0) p.flow = 0;
    this.emit({ e: 'lungeEnd', x: p.x, y: p.y, hits: p.hits.size });
    for (const h of this.hooks) h.lungeEnd?.(this, p.hits.size);
    this.collidePlayer();
  }

  private sweepPierce(x0: number, y0: number, x1: number, y1: number): void {
    const p = this.player, pr = this.stats.pierceRadius;
    const found: { ent: Ent; t: number; eyelet: number; hx: number; hy: number }[] = [];
    const circ = (e: Ent, pad: number): void => {
      if (e.dead || e.yank || p.hits.has(e.id)) return;
      const t = segCircle(x0, y0, x1, y1, e.x, e.y, e.r + pad);
      if (t < 0) return;
      const k = segT(e.x, e.y, x0, y0, x0 + p.ldx * 400, y0 + p.ldy * 400);
      let hx = x0 + p.ldx * 400 * k - e.x, hy = y0 + p.ldy * 400 * k - e.y;
      const l = len(hx, hy), m = e.r * 0.55;
      if (l > m) {
        hx *= m / l;
        hy *= m / l;
      }
      found.push({ ent: e, t, eyelet: -1, hx, hy });
    };
    for (const e of this.enemies) if (!e.hidden) circ(e, pr);
    for (const s of this.shots) if (!s.solid) circ(s, pr + 3);
    for (const q of this.props) circ(q, pr * 0.7);
    for (const t of this.tears) {
      if (!t.open || t.mending || p.hits.has(t.id)) continue;
      const hx = t.dx * (t.len / 2 + 6), hy = t.dy * (t.len / 2 + 6);
      const h = segIntersect(x0, y0, x1, y1, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
      if (!h) continue;
      const cx = x0 + (x1 - x0) * h.t, cy = y0 + (y1 - y0) * h.t;
      let bi = -1, bd = 40 * 40;
      for (let i = 0; i < t.eyelets.length; i++) {
        if (t.eyelets[i] !== 0) continue;
        const q = t.eyeletPos(i), d = dist2(cx, cy, q.x, q.y);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      const at = bi >= 0 ? t.eyeletPos(bi) : { x: cx, y: cy };
      found.push({ ent: t, t: h.t, eyelet: bi, hx: at.x - t.x, hy: at.y - t.y });
    }
    if (!found.length) return;
    found.sort((a, b) => a.t - b.t);
    for (const f of found) {
      if (p.state !== 'lunge') return;
      this.pierce(f.ent, f.hx, f.hy, f.eyelet);
    }
  }

  private pierce(ent: Ent, hx: number, hy: number, eyelet: number): void {
    const p = this.player, st = this.stats;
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
    if (!p.refunded) {
      p.refunded = true;
      p.flow++;
      if (p.charges < st.pins) p.charges++;
    }
    const again = ent.strung > 0;
    const x = ent.x + hx, y = ent.y + hy;
    const room = this.nodes.length < st.spool;
    // A crossing that lands on no open eyelet still counts as a pierce but wastes no thread.
    const strings = room && !(ent.etype === 'tear' && eyelet < 0);
    this.emit({ e: 'pierce', ent, x, y, dx: p.ldx, dy: p.ldy, n: this.nodes.length + (strings ? 1 : 0), again });
    const c: PierceCtx = { ent, x, y, dx: p.ldx, dy: p.ldy, nth: p.hits.size, again };
    for (const h of this.hooks) h.pierce?.(this, c);
    // Always come out the far side.
    const need = (ent.x - p.x) * p.ldx + (ent.y - p.y) * p.ldy + (ent.etype === 'tear' ? 34 : ent.r + p.bodyR + 6);
    const left = p.lungeDist - p.lungeGone;
    if (need > left) p.lungeDist += Math.min(need - left, 110);

    if (strings) this.string(ent, hx, hy, eyelet);
    else if (!room) this.emit({ e: 'full' });

    if (ent.etype === 'enemy') {
      const e = ent as Enemy;
      this.freeze(0.022);
      this.damage(e, st.prick, 'prick', p.ldx, p.ldy);
      e.kx += p.ldx * 60;
      e.ky += p.ldy * 60;
      if (!e.dead) e.def.onStrung?.(e, this);
    } else if (ent.etype === 'prop') {
      const q = ent as Prop;
      q.wobble = 1;
      q.wobbleA = Math.atan2(p.ldy, p.ldx);
      q.def.onPierce?.(q, this);
    }
  }

  /** Adds something to the live thread. Also used by patches that string things for you. */
  string(ent: Ent, hx = 0, hy = 0, eyelet = -1): ThreadNode | null {
    if (this.nodes.length >= this.stats.spool || ent.dead) return null;
    const prev = this.nodes[this.nodes.length - 1];
    const n: ThreadNode = { ent, ox: hx, oy: hy, x: ent.x + hx, y: ent.y + hy, t: this.t, eyelet, rest: 0 };
    if (prev) prev.rest = dist(prev.x, prev.y, n.x, n.y) + 46;
    this.nodes.push(n);
    ent.strung++;
    if (ent.etype === 'shot') {
      ent.vx = 0;
      ent.vy = 0;
    }
    if (eyelet >= 0) {
      const t = ent as Tear;
      t.eyelets[eyelet] = 1;
      this.emit({ e: 'stitch', x: n.x, y: n.y, tear: t, have: t.eyelets.length - t.left, need: t.eyelets.length });
    }
    for (const h of this.hooks) h.strung?.(this, n);
    return n;
  }

  private bounce(ent: Ent, hurt: boolean): void {
    const p = this.player;
    p.state = 'free';
    p.sinceLunge = 0;
    p.vx = p.vy = 0;
    p.kx = -p.ldx * 330;
    p.ky = -p.ldy * 330;
    p.flow = 0;
    this.freeze(0.05);
    this.emit({ e: 'deflect', ent, x: ent.x - p.ldx * ent.r, y: ent.y - p.ldy * ent.r, dx: p.ldx, dy: p.ldy, hurt });
    if (hurt) {
      p.iframes = 0;
      this.hurt(1, ent.x, ent.y);
    } else p.iframes = Math.max(p.iframes, 0.16);
  }

  hurt(amount: number, x: number, y: number): boolean {
    const p = this.player;
    if (p.iframes > 0 || p.state === 'dead' || p.state === 'held' || this.cleared) return false;
    const c: HurtCtx = { amount, x, y, cancel: false, keepThread: false };
    for (const h of this.hooks) h.hurt?.(this, c);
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
    if (p.state === 'lunge') p.state = 'free';
    const dx = p.x - x, dy = p.y - y, d = len(dx, dy) || 1;
    p.kx = (dx / d) * 380;
    p.ky = (dy / d) * 380;
    p.vx = p.vy = 0;
    this.freeze(0.11);
    this.slowmo(0.4, 0.22);
    this.emit({ e: 'hurt', x: p.x, y: p.y, amount: c.amount, hp: p.hp, dx: dx / d, dy: dy / d });
    if (!c.keepThread) this.snap('hit');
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

  /** Drop the live thread. `keep` keeps the nodes nearest the player. */
  snap(cause: 'hit' | 'cut', keep = 0): void {
    const lost = this.nodes.slice(0, Math.max(0, this.nodes.length - keep));
    if (!lost.length) return;
    this.nodes = keep > 0 ? this.nodes.slice(-keep) : [];
    for (const n of lost) this.release(n);
    const last = lost[lost.length - 1]!;
    this.emit({ e: 'snap', x: last.x, y: last.y, lost: lost.length, cause });
    for (const h of this.hooks) h.snap?.(this, lost, cause);
  }

  private release(n: ThreadNode): void {
    n.ent.strung = Math.max(0, n.ent.strung - 1);
    if (n.eyelet >= 0) {
      const t = n.ent as Tear;
      if (t.eyelets[n.eyelet] === 1) t.eyelets[n.eyelet] = 0;
    }
    if (n.ent.etype === 'shot' && !n.ent.strung) this.endShot(n.ent as Shot);
  }

  /** A blade from A to B. Everything beyond the cut falls off; what is still tied to you stays. */
  cutThread(ax: number, ay: number, bx: number, by: number): boolean {
    const p = this.player, n = this.nodes;
    for (let i = n.length - 1; i >= 0; i--) {
      const a = n[i]!, b = n[i + 1] ?? p;
      if (segIntersect(ax, ay, bx, by, a.x, a.y, b.x, b.y)) {
        this.snap('cut', n.length - 1 - i);
        return true;
      }
    }
    return false;
  }

  private stepThread(): void {
    const nodes = this.nodes;
    // Things that died or left while strung slip off the thread.
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i]!;
      if (n.ent.dead || n.ent.yank) {
        nodes.splice(i, 1);
        n.ent.strung = Math.max(0, n.ent.strung - 1);
      }
    }
    for (const n of nodes) {
      n.x = n.ent.x + n.ox;
      n.y = n.ent.y + n.oy;
    }
    // Neighbouring beads cannot wander further apart than the thread between them.
    for (let i = 0; i + 1 < nodes.length; i++) {
      const a = nodes[i]!, b = nodes[i + 1]!;
      const dx = b.x - a.x, dy = b.y - a.y, d = len(dx, dy);
      if (d <= a.rest || d < 1) continue;
      const over = (d - a.rest) * 0.16, wa = a.ent.fixed ? 0 : 1 / a.ent.mass, wb = b.ent.fixed ? 0 : 1 / b.ent.mass, sum = wa + wb;
      if (sum <= 0) continue;
      a.ent.x += (dx / d) * over * (wa / sum);
      a.ent.y += (dy / d) * over * (wa / sum);
      b.ent.x -= (dx / d) * over * (wb / sum);
      b.ent.y -= (dy / d) * over * (wb / sum);
    }
    this.lastTally = nodes.length ? this.tally(nodes) : null;
  }

  tally(nodes: readonly ThreadNode[]): Tally {
    const cross: Crossing[] = [];
    const patterns = readPatterns(nodes, this.levels, cross);
    const t: Tally = { nodes, chips: this.stats.chips, mult: 1 + this.stats.mult, final: this.stats.final, total: 0, patterns, crossings: cross };
    for (const n of nodes) t.chips += n.ent.weight;
    for (const p of patterns) t.mult += p.mult;
    for (const h of this.hooks) h.tally?.(this, t);
    t.total = Math.max(1, Math.round(t.chips * t.mult * t.final));
    return t;
  }

  pull(): Cinch | null {
    const p = this.player, nodes = this.nodes;
    p.pullT = 0;
    if (!nodes.length) {
      this.emit({ e: 'emptyPull', x: p.x, y: p.y });
      return null;
    }
    const tally = this.tally(nodes);
    this.nodes = [];
    const last = nodes[nodes.length - 1]!, anchor = last.ent;
    const pts: number[] = [];
    for (const n of nodes) pts.push(n.x, n.y);
    const c: Cinch = {
      id: this.id(), t: 0, taut: 0.075, dur: 0, beads: [], still: [], anchor, anchorNode: last, ax: last.x, ay: last.y, n: nodes.length,
      tally, total: tally.total, pts, crossed: 0, landed: 0, closing: [], sewn: 0, done: false,
    };
    // Seal eyelets.
    const tears = new Map<Tear, number>();
    for (const n of nodes) {
      n.ent.strung = 0;
      if (n.eyelet >= 0) {
        const t = n.ent as Tear;
        t.eyelets[n.eyelet] = 2;
        tears.set(t, (tears.get(t) ?? 0) + 1);
      }
    }
    for (const [t, k] of tears) {
      if (t.unsewn === 0) {
        t.mending = true;
        c.closing.push({ tear: t, clean: k === t.eyelets.length });
      } else this.emit({ e: 'tearShrink', ent: t, left: t.unsewn });
    }
    // Lay out the beads. Something strung twice flies from its last stitch.
    const seen = new Set<number>([anchor.id]);
    for (let i = nodes.length - 2; i >= 0; i--) {
      const n = nodes[i]!;
      if (seen.has(n.ent.id) || n.ent.dead) continue;
      seen.add(n.ent.id);
      n.ent.yank = c.id;
      const boss = n.ent.etype === 'enemy' && (n.ent as Enemy).boss;
      if (n.ent.fixed || boss) {
        c.still.push(n.ent);
        continue;
      }
      const path = [n.ent.x, n.ent.y];
      let L = 0;
      for (let j = i + 1; j < nodes.length; j++) {
        const q = nodes[j]!;
        L += dist(path[path.length - 2]!, path[path.length - 1]!, q.x, q.y);
        path.push(q.x, q.y);
      }
      c.beads.push({ ent: n.ent, path, len: Math.max(L, 1), s: 0, at: 0, landed: false, struck: new Set(), dx: 0, dy: 0 });
    }
    anchor.yank = c.id;
    // A lone enemy is hooked toward you instead: "Tack".
    if (nodes.length === 1 && !anchor.fixed && !(anchor.etype === 'enemy' && (anchor as Enemy).boss)) {
      const d = dist(anchor.x, anchor.y, p.x, p.y);
      const stop = Math.max(0, d - 74);
      if (stop > 4) {
        const ux = (p.x - anchor.x) / d, uy = (p.y - anchor.y) / d;
        c.ax = anchor.x + ux * stop;
        c.ay = anchor.y + uy * stop;
        c.beads.push({ ent: anchor, path: [anchor.x, anchor.y, c.ax, c.ay], len: stop, s: 0, at: 0, landed: false, struck: new Set(), dx: ux, dy: uy });
      }
    }
    const Lmax = c.beads.reduce((m, b) => Math.max(m, b.len), 0);
    const dur = clamp(Lmax / 2700, 0.13, 0.36) / this.stats.reelSpeed;
    c.beads.sort((a, b) => a.len - b.len);
    let prev = -1;
    for (const b of c.beads) {
      b.at = Math.max(dur * Math.sqrt(b.len / Math.max(Lmax, 1)), prev + 0.026);
      prev = b.at;
    }
    c.dur = Math.max(dur, prev);
    this.cinches.push(c);
    this.emit({ e: 'pull', id: c.id, n: c.n, total: c.total, chips: tally.chips, mult: tally.mult * tally.final, patterns: tally.patterns, pts, ax: c.ax, ay: c.ay });
    this.freeze(0.03 + Math.min(0.06, c.n * 0.008));
    if (c.n >= 4) this.slowmo(0.45, 0.1 + Math.min(0.12, c.n * 0.012));
    for (const h of this.hooks) h.pull?.(this, c);
    return c;
  }

  private stepCinch(c: Cinch, dt: number): void {
    c.t += dt;
    const p = this.player;
    // Keep the anchor put; its own brain is asleep while it is tied.
    if (c.t < c.taut) return;
    const rt = c.t - c.taut;
    // Crossings pop one after another as the thread straightens.
    while (c.crossed < c.tally.crossings.length && rt > c.crossed * 0.028) {
      const q = c.tally.crossings[c.crossed++]!;
      this.emit({ e: 'cross', x: q.x, y: q.y, r: this.stats.crossRadius });
      this.areaDamage(q.x, q.y, this.stats.crossRadius, c.total * this.stats.crossDamage, 'knot', c.id);
    }
    for (const b of c.beads) {
      if (b.landed) continue;
      const k = clamp(rt / b.at, 0, 1);
      const s = b.len * k * k;
      const e = b.ent;
      if (e.dead) {
        b.landed = true;
        c.landed++;
        continue;
      }
      const ox = e.x, oy = e.y;
      this.along(b, s);
      b.s = s;
      const mx = e.x - ox, my = e.y - oy, ml = len(mx, my);
      if (ml > 0.5) {
        b.dx = mx / ml;
        b.dy = my / ml;
        this.strike(c, b, ox, oy);
      }
      if (k >= 1) this.land(c, b);
    }
    if (rt >= c.dur && c.landed >= c.beads.length) this.knot(c);
    void p;
  }

  private along(b: Bead, s: number): void {
    const q = b.path;
    let left = s;
    for (let i = 0; i + 3 < q.length; i += 2) {
      const dx = q[i + 2]! - q[i]!, dy = q[i + 3]! - q[i + 1]!, l = len(dx, dy);
      if (left <= l || i + 5 >= q.length) {
        const k = l > 0 ? Math.min(1, left / l) : 1;
        b.ent.x = q[i]! + dx * k;
        b.ent.y = q[i + 1]! + dy * k;
        return;
      }
      left -= l;
    }
  }

  /** Reeled things batter whatever they pass through. */
  private strike(c: Cinch, b: Bead, ox: number, oy: number): void {
    for (const e of this.enemies) {
      if (e.dead || e.hidden || e.yank || b.struck.has(e.id)) continue;
      const rr = e.r + b.ent.r * 0.8;
      if (segDist2(e.x, e.y, ox, oy, b.ent.x, b.ent.y) > rr * rr) continue;
      b.struck.add(e.id);
      e.kx += b.dx * 260;
      e.ky += b.dy * 260;
      e.stun = Math.max(e.stun, 0.35);
      this.damage(e, c.total * this.stats.impact, 'impact', b.dx, b.dy);
    }
    for (const q of this.props) {
      if (q.dead || q.yank || b.struck.has(q.id) || !q.def.onStruck) continue;
      const rr = q.r + b.ent.r * 0.8;
      if (segDist2(q.x, q.y, ox, oy, b.ent.x, b.ent.y) > rr * rr) continue;
      b.struck.add(q.id);
      q.def.onStruck(q, this, b.ent, c.total);
    }
  }

  private land(c: Cinch, b: Bead): void {
    b.landed = true;
    const i = c.landed++;
    const e = b.ent, a = c.anchor;
    this.emit({ e: 'land', id: c.id, ent: e, x: e.x, y: e.y, i, n: c.beads.length, speed: b.len / Math.max(0.01, b.at) });
    const sealing = a.etype === 'tear' && (a as Tear).mending;
    if (e !== a) {
      // Bead's contribution to the anchor.
      if (!a.dead) {
        const share = (c.total * this.stats.anchor) / Math.max(1, c.beads.length);
        if (a.etype === 'enemy') this.damage(a as Enemy, share, 'impact', b.dx, b.dy);
        else if (a.etype === 'prop') (a as Prop).def.onStruck?.(a as Prop, this, e, c.total);
      }
      if (e.etype === 'enemy') {
        const en = e as Enemy;
        en.yank = 0;
        en.def.onLand?.(en, this, a, c.total);
        if (sealing && !en.tough && !en.dead) {
          c.sewn++;
          this.kill(en, 'mend', b.dx, b.dy, true);
        } else if (!en.dead) {
          en.stun = Math.max(en.stun, 0.85);
          const back = a.r + e.r * 0.9;
          e.x = c.ax - b.dx * back;
          e.y = c.ay - b.dy * back;
          en.kx = -b.dx * 90;
          en.ky = -b.dy * 90;
          this.damage(en, c.total, 'cinch', b.dx, b.dy);
        }
      } else if (e.etype === 'prop') {
        const pr = e as Prop;
        pr.yank = 0;
        e.x = c.ax - b.dx * (a.r + e.r);
        e.y = c.ay - b.dy * (a.r + e.r);
        pr.def.onLand?.(pr, this, a, c.total);
      } else this.endShot(e as Shot);
      this.freeze(0.012);
    } else e.yank = c.id;
    for (const h of this.hooks) h.land?.(this, c, b);
  }

  private knot(c: Cinch): void {
    c.done = true;
    const a = c.anchor;
    a.yank = 0;
    for (const s of c.still) {
      s.yank = 0;
      if (s.etype === 'enemy') this.damage(s as Enemy, c.total, 'cinch', 0, 0);
    }
    const r = this.stats.knotRadius + Math.min(70, c.n * 7);
    this.emit({ e: 'knot', id: c.id, x: c.ax, y: c.ay, n: c.n, total: c.total, r });
    if (a.etype === 'enemy' && !a.dead) {
      const e = a as Enemy;
      e.stun = Math.max(e.stun, e.tough ? 0.25 : 0.9);
      this.damage(e, c.total, 'cinch', 0, 0);
    } else if (a.etype === 'shot') this.endShot(a as Shot);
    if (c.n > 1) this.areaDamage(c.ax, c.ay, r, c.total * this.stats.knotDamage, 'knot', c.id, 200);
    this.freeze(0.025 + Math.min(0.075, c.n * 0.009));
    for (const { tear, clean } of c.closing) this.mend(tear, clean, tear === a ? c.sewn : 0);
    for (const h of this.hooks) h.knot?.(this, c);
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

  damage(e: Enemy, amount: number, src: DamageSource, dx = 0, dy = 0): number {
    if (e.dead || e.invuln > 0) return 0;
    const c: DamageCtx = { ent: e, amount, src, dx, dy };
    for (const h of this.hooks) h.damage?.(this, c);
    const n = Math.max(0, Math.round(c.amount));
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
    if (e.def.loot > 0) this.dropButtons(e.x, e.y, e.def.loot * (e.elite ? 4 : 1) * (sewn ? 1.5 : 1));
    e.def.onDeath?.(e, this);
    for (const h of this.hooks) h.kill?.(this, { enemy: e, src, sewn });
  }

  mend(t: Tear, clean: boolean, sewn: number): void {
    if (t.dead) return;
    t.dead = true;
    t.mending = false;
    const last = this.tears.every((q) => q.dead);
    this.emit({ e: 'mend', ent: t, x: t.x, y: t.y, clean, sewn, last });
    this.dropButtons(t.x, t.y, 2 + (clean ? 2 : 0) + sewn);
    for (const h of this.hooks) h.mend?.(this, { tear: t, clean, sewn, last });
  }

  // ------------------------------------------------------------------ others

  private stepTears(dt: number): void {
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
      t.gape = damp(t.gape, t.mending ? 0.15 : 0.45 + 0.55 * (t.unsewn / t.eyelets.length), t.mending ? 20 : 7, dt);
      if (t.mending || this.cleared || !t.brood.length) continue;
      t.spawnT -= dt;
      if (t.spawnT > 0) continue;
      let alive = 0;
      for (const e of this.enemies) if (e.tear === t.id) alive++;
      if (alive >= t.cap) {
        t.spawnT = 0.4;
        continue;
      }
      t.spawnT = t.every;
      const id = t.brood[t.spawned++ % t.brood.length]!;
      const u = this.rng.spread(t.len * 0.32), side = this.rng.chance(0.5) ? 1 : -1;
      const x = t.x + t.dx * u, y = t.y + t.dy * u;
      const e = this.spawn(id, x, y, { emerge: 0.55, tear: t.id });
      e.kx = -t.dy * side * 150;
      e.ky = t.dx * side * 150;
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
    } else if (e.stun > 0) {
      e.stun -= dt;
      e.vx = e.vy = 0;
    } else {
      e.animT += dt * slow;
      e.n['clock'] = (e.n['clock'] ?? 0) + dt * slow;
      if (e.brain && e.brain.next().done) e.brain = e.def.brain(e, this);
      e.def.onTick?.(e, this, dt * slow);
      if (e.dead) return;
    }
    e.x += (e.vx * slow + (e.fixed ? 0 : e.kx)) * dt;
    e.y += (e.vy * slow + (e.fixed ? 0 : e.ky)) * dt;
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
      if (dist2(e.x, e.y, p.x, p.y) < rr * rr) this.hurt(e.def.contact, e.x, e.y);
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
      s.tick?.(s, this, dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0 || !this.arena.inside(s.x, s.y)) {
        this.endShot(s);
        continue;
      }
      const rr = s.r * 0.8 + p.r;
      if (dist2(s.x, s.y, p.x, p.y) < rr * rr && this.hurt(s.dmg, s.x - s.vx * 0.05, s.y - s.vy * 0.05)) this.endShot(s);
    }
  }

  endShot(s: Shot): void {
    if (s.dead) return;
    s.dead = true;
    this.emit({ e: 'shotEnd', x: s.x, y: s.y, kind: s.kind, vx: s.vx, vy: s.vy });
    s.onEnd?.(s, this);
  }

  private stepHazards(dt: number): void {
    const p = this.player;
    for (const h of this.hazards) {
      if (h.dead) continue;
      h.t += dt;
      h.tick?.(h, this, dt);
      if (h.t >= h.dur) {
        h.dead = true;
        continue;
      }
      if (h.t < h.arm || h.dmg <= 0) continue;
      const rr = h.r + p.r;
      if (segDist2(p.x, p.y, h.x, h.y, h.x2, h.y2) < rr * rr) this.hurt(h.dmg, h.x, h.y);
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
