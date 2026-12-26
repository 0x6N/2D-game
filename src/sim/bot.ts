// A synthetic player. It imagines a couple of dozen possible lunges, scores where each would leave it
// and what each would add to the hand, and picks one - through a filter of reaction time, aim error,
// greed and caution. Used to balance the game across novices and experts, to fuzz it, and to run the
// attract mode.
import { Rng } from '../core/rng.ts';
import { TAU, clamp, dist, len, pointInPolygon, segDist2, segIntersect } from '../core/math.ts';
import { DT, type PlayerInput, noInput } from './types.ts';
import type { World } from './world.ts';

export interface BotSkill {
  name: string;
  /** Seconds between seeing a threat and acting on it. */
  react: number;
  /** Aim error in radians. */
  aim: number;
  /** Beads wanted before cashing in. */
  greed: number;
  /** 0 ignores danger, 1 respects every telegraph. */
  care: number;
  /** Seconds between lunges. */
  tempo: number;
  /** Taste for shapes: how much crossings and loops are valued. */
  flair: number;
}

export const BOTS: Record<string, BotSkill> = {
  novice: { name: 'novice', react: 0.42, aim: 0.2, greed: 2.4, care: 0.35, tempo: 0.42, flair: 0 },
  average: { name: 'average', react: 0.28, aim: 0.1, greed: 3.6, care: 0.62, tempo: 0.24, flair: 0.4 },
  skilled: { name: 'skilled', react: 0.2, aim: 0.05, greed: 5, care: 0.82, tempo: 0.12, flair: 1 },
  expert: { name: 'expert', react: 0.14, aim: 0.025, greed: 6.5, care: 0.95, tempo: 0.05, flair: 1.5 },
};

export class Bot {
  private rng: Rng;
  private input: PlayerInput = noInput();
  private think = 0;
  private cool = 0;
  private strafe = 1;
  private noticed = new Map<object, number>();
  private clock = 0;
  private idle = 0;
  private lastN = -1;

  constructor(readonly skill: BotSkill, seed: number) {
    this.rng = new Rng(seed ^ 0x5bd1e995);
  }

  private see(o: object): boolean {
    const t = this.noticed.get(o);
    if (t === undefined) {
      if (this.noticed.size > 500) this.noticed.clear();
      this.noticed.set(o, this.clock);
      return false;
    }
    return this.clock - t >= this.skill.react;
  }

  private threat(w: World, x: number, y: number): number {
    let d = 0;
    for (const c of w.chalks) {
      if (!this.see(c)) continue;
      if (c.kind === 'line') {
        if (segDist2(x, y, c.x, c.y, c.x2, c.y2) < (c.w / 2 + 18) ** 2) d += 3;
      } else if (dist(x, y, c.x, c.y) < c.r + 14) d += 3;
    }
    for (const h of w.hazards) if (h.dmg > 0 && segDist2(x, y, h.x, h.y, h.x2, h.y2) < (h.r + 22) ** 2) d += 3;
    for (const s of w.shots) {
      if (s.strung || s.dead || !this.see(s)) continue;
      if (segDist2(x, y, s.x, s.y, s.x + s.vx * 0.34, s.y + s.vy * 0.34) < (s.r + 18) ** 2) d += 2;
    }
    for (const e of w.enemies) {
      if (e.strung || e.stun > 0 || e.hidden || e.def.contact <= 0) continue;
      const q = dist(x, y, e.x, e.y);
      if (q < e.r + 44) d += 1.6 * (1 - q / (e.r + 44)) + 0.4;
    }
    return d;
  }

  update(w: World): PlayerInput {
    const i = this.input, p = w.player, sk = this.skill, th = w.thread;
    this.clock += DT;
    i.lunge = i.pull = false;
    i.assist = 0.08;
    this.cool -= DT;
    this.think -= DT;
    if (this.think > 0) return i;
    this.think = 0.04;
    const here = this.threat(w, p.x, p.y) * sk.care;
    const tl = th.tally, beads = tl?.beads ?? 0;
    const open = w.tears.filter((t) => t.open && !t.dead && !t.mending);

    // ---- cash in?
    if (th.empty) this.idle = 0;
    else if (beads + th.laces.length !== this.lastN) this.idle = 0;
    else this.idle += 0.04;
    this.lastN = beads + th.laces.length;
    if (tl && this.cool <= 0.03 && (beads > 0 || th.laces.length > 0)) {
      const ready = open.some((t) => t.ready);
      const lacing = th.laces.length > 0 && !ready && open.some((t) => th.lacedOf(t) > 0 && t.left > 0);
      let dies = 0;
      for (const b of th.beads) if (b.ent.etype === 'enemy' && (b.ent as { hp?: number }).hp! <= tl.total) dies++;
      const good = beads >= sk.greed || (beads >= sk.greed * 0.6 && dies >= beads * 0.8);
      const near = open.some((t) => tl.total * 2 >= t.strain * 0.8);
      if (ready || (good && !lacing && !(near && sk.flair > 0.3 && this.idle < 0.8)) || (here > 1.4 && beads >= 2 && sk.care > 0.5) || this.idle > 0.8 + sk.greed * 0.18) {
        i.pull = true;
        this.cool = 0.05 + sk.react * 0.3;
        this.idle = 0;
        return i;
      }
    }

    // ---- imagine lunges
    if (this.cool <= 0 && p.charges > 0 && p.state !== 'lunge') {
      const L = w.stats.lungeDist;
      const cand: number[] = [];
      for (const e of w.enemies) if (!e.dead && !e.hidden && !e.yank && dist(p.x, p.y, e.x, e.y) < L + 40) cand.push(Math.atan2(e.y - p.y, e.x - p.x));
      for (const t of open) for (let k = 0; k < t.eyelets.length; k++) if (t.eyelets[k] === 0) {
        const q = t.eyeletPos(k);
        if (dist(p.x, p.y, q.x, q.y) < L + 10) cand.push(Math.atan2(q.y - p.y, q.x - p.x));
      }
      const extra = Math.round(4 + sk.flair * 8), off = this.rng.angle();
      for (let k = 0; k < extra; k++) cand.push(off + (k / extra) * TAU);
      let best = 0, bs = 0.4;
      for (const a of cand) {
        const s = this.value(w, a, L);
        if (s > bs) {
          bs = s;
          best = a;
        }
      }
      if (bs > 0.4) {
        best += this.rng.gauss() * sk.aim;
        i.ax = Math.cos(best);
        i.ay = Math.sin(best);
        i.lunge = true;
        this.cool = sk.tempo + this.rng.range(0, sk.react * 0.4);
        return i;
      }
      if (here > 1.6 && this.rng.chance(sk.care)) {
        let ba = 0, b2 = Infinity;
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * TAU, x = p.x + Math.cos(a) * 220, y = p.y + Math.sin(a) * 220;
          const s = this.threat(w, x, y) + (w.arena.inside(x, y) ? 0 : 2);
          if (s < b2) {
            b2 = s;
            ba = a;
          }
        }
        i.ax = Math.cos(ba);
        i.ay = Math.sin(ba);
        i.lunge = true;
        this.cool = sk.tempo + sk.react;
        return i;
      }
    }

    // ---- walk
    let gx = 0, gy = 0, gd = Infinity;
    const goal = (x: number, y: number, bias: number): void => {
      const d = dist(p.x, p.y, x, y) + bias;
      if (d < gd) {
        gd = d;
        gx = x;
        gy = y;
      }
    };
    for (const e of w.enemies) if (!e.hidden && !e.strung) goal(e.x, e.y, e.spiky ? 200 : 0);
    for (const t of open) for (let k = 0; k < t.eyelets.length; k++) if (t.eyelets[k] === 0) {
      const q = t.eyeletPos(k);
      goal(q.x - t.dy * 90, q.y + t.dx * 90, 60);
      goal(q.x + t.dy * 90, q.y - t.dx * 90, 60);
    }
    if (gd === Infinity) goal(0, 0, 0);
    let best = 0, bs = Infinity;
    if (this.rng.chance(0.03)) this.strafe = -this.strafe;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU, x = p.x + Math.cos(a) * 62, y = p.y + Math.sin(a) * 62;
      let s = this.threat(w, x, y) * sk.care * 2 + (w.arena.inside(x, y, 14) ? 0 : 1.5);
      const dx = gx - p.x, dy = gy - p.y, l = len(dx, dy) || 1, want = gd > 150 ? 1 : -0.4;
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

  /** What would a lunge along `a` be worth? */
  private value(w: World, a: number, L: number): number {
    const p = w.player, sk = this.skill, th = w.thread, tl = th.tally;
    const c = Math.cos(a), s = Math.sin(a), ex = p.x + c * L, ey = p.y + s * L;
    let v = 0, gain = 0;
    for (const e of w.enemies) {
      if (e.dead || e.hidden || e.yank) continue;
      if (segDist2(e.x, e.y, p.x, p.y, ex + c * 20, ey + s * 20) > (e.r + 9) ** 2) continue;
      if (e.spiky) {
        v -= 9 * sk.care;
        continue;
      }
      if (e.guarding) {
        const d = Math.abs(Math.atan2(Math.sin(a + Math.PI - e.face), Math.cos(a + Math.PI - e.face)));
        if (d < 1.2) {
          v -= 7 * sk.care;
          continue;
        }
      }
      const had = th.beads.find((b) => b.ent === e);
      if (had && had.how === 'pierced' && !e.boss) continue;
      gain += (had ? 0.5 : 1) * (2 + e.weight * 0.35);
    }
    for (const q of w.shots) if (!q.dead && !q.solid && !q.strung && segDist2(q.x, q.y, p.x, p.y, ex, ey) < (q.r + 9) ** 2) gain += 0.8;
    for (const t of w.tears) {
      if (!t.open || t.dead || t.mending) continue;
      const hx = (t.dx * t.len) / 2, hy = (t.dy * t.len) / 2;
      const h = segIntersect(p.x, p.y, ex, ey, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
      if (!h) continue;
      const cx = p.x + (ex - p.x) * h.t, cy = p.y + (ey - p.y) * h.t;
      for (let k = 0; k < t.eyelets.length; k++) {
        if (t.eyelets[k] !== 0) continue;
        const q = t.eyeletPos(k);
        if (dist(q.x, q.y, cx, cy) > 34) continue;
        const worth = tl ? clamp((tl.total * 2) / t.strain, 0.15, 1.4) : 0.15;
        const quiet = w.enemies.length < 2 ? 1.2 : 0;
        gain += (th.lacedOf(t) > 0 ? 1.4 : 0.4) + worth * 3.4 + quiet;
        break;
      }
    }
    if (sk.flair > 0)
      for (let k = 0; k < th.strokes.length - 1; k++) {
        const q = th.strokes[k]!, h = segIntersect(p.x, p.y, ex, ey, q.x0, q.y0, q.x1, q.y1);
        if (!h || p.crossRefunds >= w.stats.spool) continue;
        gain += 1.1 * sk.flair;
        const X = p.x + (ex - p.x) * h.t, Y = p.y + (ey - p.y) * h.t, poly = [X, Y];
        for (let m = k; m < th.strokes.length; m++) poly.push(th.strokes[m]!.x1, th.strokes[m]!.y1);
        for (const e of w.enemies) if (!e.strung && !e.dead && pointInPolygon(e.x, e.y, poly)) gain += 1.2 * sk.flair;
      }
    v += gain;
    if (gain <= 0) return -1;
    if (th.strokes.length >= w.stats.spool) v -= 2.5;
    v -= this.threat(w, ex, ey) * sk.care * 1.5;
    if (!w.arena.inside(ex, ey, 10)) v -= 0.5;
    return v;
  }
}
