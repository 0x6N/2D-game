// A synthetic player. Skill is expressed as reaction delay, aim error, greed and caution, so balance
// can be measured across novices and experts instead of guessed.
import { Rng } from '../core/rng.ts';
import { TAU, dist, len, segDist2 } from '../core/math.ts';
import { DT, type Ent, type PlayerInput, noInput } from './types.ts';
import type { World } from './world.ts';

export interface BotSkill {
  name: string;
  /** Seconds between seeing and acting. */
  react: number;
  /** Aim error in radians. */
  aim: number;
  /** Beads wanted before pulling. */
  greed: number;
  /** 0 ignores danger, 1 reads every telegraph. */
  care: number;
  /** Seconds between lunges. */
  tempo: number;
}

export const BOTS: Record<string, BotSkill> = {
  novice: { name: 'novice', react: 0.42, aim: 0.2, greed: 2.5, care: 0.35, tempo: 0.5 },
  average: { name: 'average', react: 0.27, aim: 0.1, greed: 4, care: 0.65, tempo: 0.27 },
  skilled: { name: 'skilled', react: 0.18, aim: 0.05, greed: 5.5, care: 0.85, tempo: 0.13 },
  expert: { name: 'expert', react: 0.12, aim: 0.025, greed: 7, care: 0.97, tempo: 0.05 },
};

export class Bot {
  private rng: Rng;
  private input: PlayerInput = noInput();
  private think = 0;
  private cool = 0;
  private strafe = 1;
  private noticed = new Map<object, number>();

  constructor(readonly skill: BotSkill, seed: number) {
    this.rng = new Rng(seed ^ 0x5bd1e995);
  }

  update(w: World): PlayerInput {
    const i = this.input, p = w.player, sk = this.skill;
    i.lunge = i.pull = false;
    i.assist = 0.08;
    this.cool -= DT;
    this.think -= DT;
    if (this.think > 0) return i;
    this.think = 0.04;

    // Danger field: sample directions and pick the least threatened, preferring useful ground.
    const threat = (x: number, y: number): number => {
      let d = 0;
      for (const c of w.chalks) {
        const seen = this.see(c);
        if (!seen) continue;
        if (c.kind === 'line' && segDist2(x, y, c.x, c.y, c.x2, c.y2) < (c.w + 16) ** 2) d += 3;
        else if (c.kind !== 'line' && dist(x, y, c.x, c.y) < c.r + 14) d += 3;
      }
      for (const h of w.hazards) if (h.dmg > 0 && segDist2(x, y, h.x, h.y, h.x2, h.y2) < (h.r + 22) ** 2) d += 3;
      for (const s of w.shots) {
        if (s.strung || s.dead || !this.see(s)) continue;
        const t = 0.32;
        if (segDist2(x, y, s.x, s.y, s.x + s.vx * t, s.y + s.vy * t) < (s.r + 18) ** 2) d += 2;
      }
      for (const e of w.enemies) {
        if (e.strung || e.stun > 0 || e.hidden || e.def.contact <= 0) continue;
        const q = dist(x, y, e.x, e.y);
        if (q < e.r + 44) d += 1.6 * (1 - q / (e.r + 44)) + 0.4;
      }
      return d;
    };

    const here = threat(p.x, p.y) * sk.care;
    const targets: { ent: Ent; x: number; y: number; s: number }[] = [];
    const reach = w.stats.lungeDist + 26;
    const full = w.nodes.length >= w.stats.spool;
    const strungIds = new Set(w.nodes.map((n) => n.ent.id));
    let tearPress = 0;
    for (const t of w.tears) if (t.open && !t.dead) tearPress++;
    for (const e of w.enemies) {
      if (e.dead || e.hidden || e.yank) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d > reach) continue;
      if (e.spiky && this.rng.chance(sk.care)) continue;
      if (e.guarding && this.rng.chance(sk.care)) {
        const ang = Math.atan2(p.y - e.y, p.x - e.x);
        if (Math.abs(Math.atan2(Math.sin(ang - e.face), Math.cos(ang - e.face))) < 1.2) continue;
      }
      targets.push({ ent: e, x: e.x, y: e.y, s: 1.2 + e.weight * 0.06 - (strungIds.has(e.id) ? 1.1 : 0) - d * 0.0015 });
    }
    for (const t of w.tears) {
      if (!t.open || t.dead || t.mending) continue;
      const want = w.nodes.length >= sk.greed * 0.5 || w.enemies.length < 3 || w.nodes.some((n) => n.ent === t);
      for (let k = 0; k < t.eyelets.length; k++) {
        if (t.eyelets[k] !== 0) continue;
        const q = t.eyeletPos(k), d = dist(p.x, p.y, q.x, q.y);
        if (d > reach - 24 || d < 20) continue;
        targets.push({ ent: t, x: q.x, y: q.y, s: (want ? 1.7 : 0.55) - d * 0.001 });
      }
    }
    for (const s of w.shots) {
      if (s.strung || s.solid || s.dead) continue;
      const d = dist(p.x, p.y, s.x, s.y);
      if (d < 120 && sk.care > 0.6) targets.push({ ent: s, x: s.x + s.vx * 0.08, y: s.y + s.vy * 0.08, s: 0.8 });
    }

    // Pull?
    if (w.nodes.length) {
      const tl = w.lastTally;
      const lastTear = w.nodes[w.nodes.length - 1]!.ent;
      const closes = lastTear.etype === 'tear' && (lastTear as { left?: number }).left === 0;
      const danger = here > 1.2;
      const kills = tl !== null && w.nodes.every((n) => n.ent.etype !== 'enemy' || (n.ent as { hp?: number }).hp! <= tl.total);
      if (full || closes || w.nodes.length >= sk.greed || (danger && w.nodes.length >= 2) || (!targets.length && this.rng.chance(0.25)) || (kills && w.nodes.length >= sk.greed * 0.6)) {
        if (this.cool <= 0.02) {
          i.pull = true;
          this.cool = Math.max(this.cool, 0.08);
          return i;
        }
      }
    }

    // Lunge?
    if (this.cool <= 0 && p.charges > (here > 0.5 ? 0 : 0) && targets.length && !full) {
      targets.sort((a, b) => b.s - a.s);
      const t = targets[0]!;
      const a = Math.atan2(t.y - p.y, t.x - p.x) + this.rng.gauss() * sk.aim;
      // Where would that leave us?
      const lx = p.x + Math.cos(a) * w.stats.lungeDist, ly = p.y + Math.sin(a) * w.stats.lungeDist;
      const risk = threat(lx, ly) * sk.care;
      if (risk < 2.4 || here > risk || w.nodes.length > 0) {
        i.ax = Math.cos(a);
        i.ay = Math.sin(a);
        i.lunge = true;
        this.cool = sk.tempo + this.rng.range(0, sk.react * 0.5);
        return i;
      }
    }
    if (here > 1.6 && this.cool <= 0 && p.charges > 0 && this.rng.chance(sk.care)) {
      // Escape lunge.
      let best = 0, bs = Infinity;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU, x = p.x + Math.cos(a) * 220, y = p.y + Math.sin(a) * 220;
        const s = threat(x, y) + (w.arena.inside(x, y) ? 0 : 2);
        if (s < bs) {
          bs = s;
          best = a;
        }
      }
      i.ax = Math.cos(best);
      i.ay = Math.sin(best);
      i.lunge = true;
      this.cool = sk.tempo + sk.react;
      return i;
    }

    // Walk.
    let gx = 0, gy = 0, gd = Infinity;
    const goal = (x: number, y: number, bias: number): void => {
      const d = dist(p.x, p.y, x, y) + bias;
      if (d < gd) {
        gd = d;
        gx = x;
        gy = y;
      }
    };
    for (const e of w.enemies) if (!e.hidden && !strungIds.has(e.id)) goal(e.x, e.y, e.spiky ? 200 : 0);
    for (const t of w.tears) if (t.open && !t.dead) for (let k = 0; k < t.eyelets.length; k++) if (t.eyelets[k] === 0) {
      const q = t.eyeletPos(k);
      goal(q.x - t.dy * 90, q.y + t.dx * 90, 30);
      goal(q.x + t.dy * 90, q.y - t.dx * 90, 30);
    }
    if (gd === Infinity) goal(0, 0, 0);
    let best = 0, bs = Infinity;
    if (this.rng.chance(0.03)) this.strafe = -this.strafe;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU, x = p.x + Math.cos(a) * 62, y = p.y + Math.sin(a) * 62;
      let s = threat(x, y) * sk.care * 2 + (w.arena.inside(x, y, 14) ? 0 : 1.5);
      const dx = gx - p.x, dy = gy - p.y, l = len(dx, dy) || 1;
      const want = gd > 150 ? 1 : -0.4;
      s -= ((Math.cos(a) * dx + Math.sin(a) * dy) / l) * 0.7 * want;
      s -= ((-Math.sin(a) * dx + Math.cos(a) * dy) / l) * 0.35 * this.strafe;
      if (s < bs) {
        bs = s;
        best = a;
      }
    }
    i.mx = Math.cos(best);
    i.my = Math.sin(best);
    return i;
  }

  private see(o: object): boolean {
    const t = this.noticed.get(o);
    const now = performanceNow();
    if (t === undefined) {
      this.noticed.set(o, now);
      if (this.noticed.size > 400) this.noticed.clear();
      return false;
    }
    return now - t >= this.skill.react;
  }
  tickClock(): void {
    simClock += DT;
  }
}

let simClock = 0;
const performanceNow = (): number => simClock;
