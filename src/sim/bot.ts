// A synthetic player. It imagines a couple of dozen possible lunges, asks what each would make its
// hand worth to the nearest tear (or boss), what figure it would draw and where it would leave the
// doll standing, and picks one, through a filter of reaction time, aim error, greed and caution.
// Used to balance the game from novice to expert, to fuzz it, and to run the attract mode.
import { Rng } from '../core/rng.ts';
import { TAU, angleDiff, clamp, dist, len, lerp, segDist2, segIntersect } from '../core/math.ts';
import { DT, type Ent, type PlayerInput, noInput } from './types.ts';
import { asked, materialOf, type World } from './world.ts';
import type { Tear } from './ents.ts';
import { PATTERNS, readSet, type ShapeId } from './patterns.ts';

export interface BotSkill {
  name: string;
  /** Seconds between seeing a threat and acting on it. */
  react: number;
  /** Aim error in radians. */
  aim: number;
  /** Share of a tear it wants one pull to be worth before cashing in. */
  greed: number;
  /** 0 ignores danger, 1 respects every telegraph. */
  care: number;
  /** Seconds between lunges. */
  tempo: number;
  /** How well it sees figures: 0 draws them only by accident. */
  flair: number;
  /** Chance of noticing any one threat in time. People get tunnel vision; left out, nothing is ever missed. */
  notice?: number;
}

export const BOTS: Record<string, BotSkill> = {
  novice: { name: 'novice', react: 0.42, aim: 0.11, greed: 0.35, care: 0.4, tempo: 0.55, flair: 0 },
  average: { name: 'average', react: 0.28, aim: 0.06, greed: 0.6, care: 0.62, tempo: 0.37, flair: 0.45 },
  skilled: { name: 'skilled', react: 0.23, aim: 0.045, greed: 0.85, care: 0.82, tempo: 0.28, flair: 0.8 },
  expert: { name: 'expert', react: 0.18, aim: 0.03, greed: 1, care: 0.95, tempo: 0.21, flair: 1 },
  // The same machinery with a person's attention: for judging whole nights rather than single fights.
  newcomer: { name: 'newcomer', react: 0.45, aim: 0.12, greed: 0.35, care: 0.45, tempo: 0.62, flair: 0.05, notice: 0.58 },
  player: { name: 'player', react: 0.34, aim: 0.08, greed: 0.55, care: 0.62, tempo: 0.46, flair: 0.35, notice: 0.74 },
  /** Sees the thread and nothing else. */
  careless: { name: 'careless', react: 0.34, aim: 0.08, greed: 0.55, care: 0, tempo: 0.46, flair: 0.35, notice: 0 },
  veteran: { name: 'veteran', react: 0.26, aim: 0.05, greed: 0.8, care: 0.8, tempo: 0.33, flair: 0.75, notice: 0.88 },
};

interface Plan {
  ang: number;
  reach: number;
}

export class Bot {
  private rng: Rng;
  private input: PlayerInput = noInput();
  private think = 0;
  private cool = 0;
  private strafe = 1;
  private noticed = new Map<object, number>();
  private clock = 0;
  private idle = 0;

  constructor(readonly skill: BotSkill, seed: number) {
    this.rng = new Rng(seed ^ 0x5bd1e995);
  }

  private see(o: object): boolean {
    const t = this.noticed.get(o);
    if (t === undefined) {
      if (this.noticed.size > 500) this.noticed.clear();
      this.noticed.set(o, this.clock + (this.skill.notice === undefined || this.rng.chance(this.skill.notice) ? 0 : 1.3));
      return false;
    }
    return this.clock - t >= this.skill.react;
  }

  /** Who it is keeping an eye on changes every second or so. */
  private readonly eyes = new Map<object, { until: number; on: boolean }>();
  private minds(e: object): boolean {
    const k = this.eyes.get(e);
    if (k && k.until > this.clock) return k.on;
    if (this.eyes.size > 300) this.eyes.clear();
    const on = this.rng.chance(this.skill.notice!);
    this.eyes.set(e, { until: this.clock + this.rng.range(0.6, 1.5), on });
    return on;
  }

  private threat(w: World, x: number, y: number): number {
    let d = 0;
    for (const c of w.chalks) {
      if (!this.see(c)) continue;
      if (c.kind === 'line') {
        if (segDist2(x, y, c.x, c.y, c.x2, c.y2) < (c.w / 2 + 18) ** 2) d += 3;
      } else {
        const q = dist(x, y, c.x, c.y);
        // A slice of cake is not a cake.
        if (q < c.r + 14 && (c.kind !== 'cone' || q < 16 || Math.abs(angleDiff(c.ang, Math.atan2(y - c.y, x - c.x))) < c.half + 14 / q)) d += 3;
      }
    }
    const drifting = this.skill.notice !== undefined;
    for (const h of w.hazards) if (h.dmg > 0 && (!drifting || this.see(h)) && segDist2(x, y, h.x, h.y, h.x2, h.y2) < (h.r + 22) ** 2) d += 3;
    for (const s of w.shots) {
      if (s.strung || s.dead || !this.see(s)) continue;
      if (segDist2(x, y, s.x, s.y, s.x + s.vx * 0.34, s.y + s.vy * 0.34) < (s.r + 18) ** 2) d += 2;
    }
    for (const e of w.enemies) {
      if (e.strung || e.stun > 0 || e.hidden || e.def.contact <= 0 || e.emerge > 0.1) continue;
      if (drifting && !this.minds(e)) continue;
      const q = dist(x, y, e.x, e.y), r = e.r + (e.boss ? 60 : 40);
      if (q < r) d += 1.5 * (1 - q / r) + 0.3;
    }
    return d;
  }

  /** What everything on the thread is worth right now, against whatever wants closing or beating. */
  private worth(w: World, total: number, laced: (t: Tear) => number, on: Ent | null, figure: ShapeId | null = null): number {
    const given = (id: ShapeId): boolean => id === figure || w.thread.figures.has(id);
    let best = 0;
    for (const t of w.tears) {
      if (!t.open || t.dead || t.mending) continue;
      const held = t.warden && !t.warden.dead && !w.thread.has(t.warden) ? 0.3 : 1;
      // (What a tear asks for is there to be read, by anybody with an eye for it.)
      const p = (total * (1 + (0.8 * laced(t)) / t.eyelets.length) * (t.swatch === null ? 1 : lerp(1, asked(t, given), this.skill.flair))) / t.need(w.stats.bite);
      const here = on === t ? 1 : 0.72;
      best = Math.max(best, Math.min(1.25, p) ** 1.25 * here * held);
    }
    for (const e of w.enemies) if (e.boss && !e.dead && !e.hidden) {
      const p = (total * 2) / (e.maxHp * 0.12);
      best = Math.max(best, Math.min(1.6, p) * (on === e ? 1 : 0.7));
    }
    if (!w.tears.some((t) => t.open && !t.dead) && !w.boss) best = Math.min(0.6, total / (40 * w.hpScale));
    return best;
  }

  update(w: World): PlayerInput {
    const i = this.input, p = w.player, sk = this.skill, th = w.thread;
    this.clock += DT;
    i.lunge = i.pull = false;
    i.assist = 0.08;
    i.reach = undefined;
    this.cool -= DT;
    this.think -= DT;
    if (this.think > 0) return i;
    this.think = 0.04;
    const here = this.threat(w, p.x, p.y) * sk.care;
    const tl = th.tally, beads = tl?.beads ?? 0, anchor = th.anchor();

    // ---- a dropped thread is worth going back for
    const f = w.fallen;
    if (f && p.state === 'free' && f.dur - f.t > sk.react && f.th.beads.length >= 2) {
      const d = dist(p.x, p.y, f.x, f.y);
      if (this.threat(w, f.x, f.y) * sk.care < 2.6) {
        i.mx = (f.x - p.x) / (d || 1);
        i.my = (f.y - p.y) / (d || 1);
        if (d > 110 && this.cool <= 0 && p.charges > 0) {
          i.ax = i.mx;
          i.ay = i.my;
          i.reach = d;
          i.lunge = true;
          this.cool = sk.tempo;
        }
        return i;
      }
    }

    // ---- imagine lunges
    const now = tl ? this.worth(w, tl.total, (t) => th.lacedOf(t), anchor?.ent ?? null, th.shape?.id ?? null) : 0;
    let plan: Plan | null = null, gain = 0;
    if (p.charges > 0 && p.state === 'free') {
      const L = w.stats.lungeDist, cand: Plan[] = [];
      const add = (x: number, y: number, past: number): void => {
        const d = dist(p.x, p.y, x, y);
        if (d < L + 40) cand.push({ ang: Math.atan2(y - p.y, x - p.x), reach: clamp(d + past, 96, L) });
      };
      for (const e of w.enemies) if (!e.dead && !e.hidden && !e.yank) add(e.x, e.y, e.r + 30);
      for (const t of w.tears) if (t.open && !t.dead && !t.mending) for (let k = 0; k < t.eyelets.length; k++) if (t.eyelets[k] === 0) {
        const q = t.eyeletPos(k);
        add(q.x, q.y, 44);
      }
      const extra = Math.round(3 + sk.flair * 9), off = this.rng.angle();
      for (let k = 0; k < extra; k++) cand.push({ ang: off + (k / extra) * TAU, reach: L });
      for (const c of cand) {
        const v = this.imagine(w, c, now);
        if (v > gain) {
          gain = v;
          plan = c;
        }
      }
    }

    // ---- cash in?
    if (th.empty) this.idle = 0;
    else this.idle += 0.04;
    if (tl && beads > 0 && this.cool <= 0.04) {
      const hit = w.strikes(th, tl, anchor);
      const live = th.beads.some((b) => b.ent.etype === 'enemy' && (b.ent as unknown as { def: { onHeld?: unknown } }).def.onHeld !== undefined && w.t - b.t > 1.7);
      const boss = anchor?.ent?.etype === 'enemy' && (anchor.ent as { boss?: boolean }).boss === true;
      const share = hit ? hit.net / Math.max(1, hit.tear.strain) : boss ? now : 0;
      const good = (hit !== null && hit.closes) || (share >= sk.greed && gain < 0.12) || (boss && now >= sk.greed * 0.9);
      const scared = here > 1.5 && beads >= 3 && sk.care > 0.5 && gain < 0.3;
      const stale = this.idle > 1 + sk.greed * 3.4 && gain < 0.2;
      const cheap = sk.flair === 0 && beads >= 2 + Math.floor(this.rng.next() * 3) && this.idle > 0.5 && this.rng.chance(0.25);
      const nothing = !w.tears.some((t) => t.open && !t.dead) && !w.boss && gain < 0.1 && this.idle > 1.2;
      if (good || scared || stale || cheap || nothing || (live && gain < 0.35)) {
        i.pull = true;
        this.cool = 0.05 + sk.react * 0.3;
        this.idle = 0;
        return i;
      }
    }

    if (this.cool <= 0 && plan && gain > 0.03) {
      const a = plan.ang + this.rng.gauss() * sk.aim;
      i.ax = Math.cos(a);
      i.ay = Math.sin(a);
      i.reach = plan.reach * (1 + this.rng.gauss() * sk.aim);
      i.lunge = true;
      this.cool = sk.tempo + this.rng.range(0, sk.react * 0.4);
      return i;
    }
    // ---- get out of the way
    if (here > 1.6 && p.charges > 0 && p.state === 'free' && this.cool <= 0 && this.rng.chance(sk.care)) {
      let ba = 0, b2 = Infinity;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU, L = w.leap(p.x, p.y, Math.cos(a), Math.sin(a), 220);
        const s = this.threat(w, p.x + Math.cos(a) * L, p.y + Math.sin(a) * L) + (L < 90 ? 2 : 0);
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
    for (const e of w.enemies) if (!e.hidden && !e.strung) goal(e.x, e.y, e.spiky || e.boss ? 200 : 0);
    for (const t of w.tears) if (t.open && !t.dead && !t.mending) for (let k = 0; k < t.eyelets.length; k++) if (t.eyelets[k] === 0) {
      const q = t.eyeletPos(k), b = beads >= 3 ? -120 : 90;
      goal(q.x - t.dy * 90, q.y + t.dx * 90, b);
      goal(q.x + t.dy * 90, q.y - t.dx * 90, b);
    }
    if (gd === Infinity) goal(0, 0, 0);
    let best = 0, bs = Infinity;
    if (this.rng.chance(0.03)) this.strafe = -this.strafe;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU, x = p.x + Math.cos(a) * 62, y = p.y + Math.sin(a) * 62;
      let s = this.threat(w, x, y) * sk.care * 2 + (w.arena.inside(x, y, 14) ? 0 : 1.5);
      const dx = gx - p.x, dy = gy - p.y, l = len(dx, dy) || 1, want = l > 150 ? 1 : -0.4;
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

  /** How much better off would this lunge leave us? */
  private imagine(w: World, c: Plan, now: number): number {
    const p = w.player, sk = this.skill, th = w.thread, tl = th.tally, st = w.stats;
    const cx = Math.cos(c.ang), cy = Math.sin(c.ang), L = w.leap(p.x, p.y, cx, cy, c.reach);
    if (L < 60) return -1;
    let ex = p.x + cx * L, ey = p.y + cy * L, bad = 0, hits = 0, thru = false, chips = tl?.chips ?? st.chips, n = tl?.beads ?? 0;
    const kinds = { ...(tl?.kinds ?? { fluff: 0, steel: 0, wing: 0, button: 0 }) };
    let on: Ent | null = th.anchor()?.ent ?? null, heavy = -1;
    // Strokes that will slip off the far end take their beads with them.
    if (th.strokes.length >= st.spool) for (const b of th.beads) if (b.k < th.strokes.length - st.spool + 1) {
      chips -= b.ent.weight * (b.how === 'pierced' ? st.beadWeight : st.snagWeight);
      n--;
      const m = materialOf(b.ent);
      if (m) kinds[m]--;
    }
    for (const list of [w.enemies, w.props, w.shots] as Ent[][]) for (const e of list) {
      if (e.dead || e.yank) continue;
      const en = e.etype === 'enemy' ? (e as unknown as { hidden: boolean; spiky: boolean; guarding: boolean; face: number; boss: boolean }) : null;
      if (en?.hidden || (e.etype === 'shot' && (e as unknown as { solid: boolean }).solid)) continue;
      if (segDist2(e.x, e.y, p.x, p.y, ex + cx * 20, ey + cy * 20) > (e.r + st.pierceRadius - 2) ** 2) continue;
      if (en?.spiky) {
        bad += 1.4 * sk.care;
        continue;
      }
      if (en?.guarding && Math.abs(Math.atan2(Math.sin(c.ang + Math.PI - en.face), Math.cos(c.ang + Math.PI - en.face))) < 1.2) {
        bad += 1 * sk.care;
        continue;
      }
      const h = e.etype === 'prop' && (e as unknown as { def: { pin?: boolean } }).def.pin ? -2 : en?.boss ? 1e6 : e.etype === 'prop' && e.fixed ? 1e5 : e.etype === 'shot' ? 0 : e.mass;
      if (h >= heavy) {
        heavy = h;
        on = e;
      }
      if (e.etype !== 'shot') thru = true;
      if (en?.boss) continue;
      const pin = e.etype === 'prop' ? (e as unknown as { def: { pin?: boolean }; n: Record<string, number> }) : null;
      if (pin?.def.pin) {
        if ((pin.n['cool'] ?? 0) <= w.t) hits += 0.5;
        continue;
      }
      const had = th.beads.find((b) => b.ent === e);
      if (had?.how === 'pierced') continue;
      // This one is watching. A careful player knows that it will not be there.
      if (en && sk.care >= 0.5 && w.dodges(e as unknown as Parameters<World['dodges']>[0])) continue;
      chips += e.weight * (had ? 1 - st.snagWeight : 1) * st.beadWeight;
      if (had) continue;
      n += e.etype === 'shot' ? 0.4 : 1;
      if (e.etype !== 'shot') hits++;
      const m = materialOf(e);
      if (m) kinds[m]++;
    }
    let lace: Tear | null = null, fresh = false;
    for (const t of w.tears) {
      if (!t.open || t.dead || t.mending) continue;
      const hx = (t.dx * t.len) / 2, hy = (t.dy * t.len) / 2, h = segIntersect(p.x, p.y, ex + cx * 20, ey + cy * 20, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
      if (!h) continue;
      on = t;
      thru = true;
      const X = p.x + (ex - p.x) * h.t, Y = p.y + (ey - p.y) * h.t;
      for (let k = 0; k < t.eyelets.length; k++) {
        const q = t.eyeletPos(k);
        if (t.eyelets[k] === 0 && dist(q.x, q.y, X, Y) < 36) {
          lace = t;
          fresh = true;
          break;
        }
      }
    }
    // Through something already caught, and ending where it ends now: only worth it for what it draws.
    const same = !hits && !fresh && on === (th.anchor()?.ent ?? null);
    if (same && (!thru || sk.flair <= 0)) return -1;
    // The figure, if this player can see it coming.
    let shape = th.shape?.mult ?? 0, id = th.shape?.id ?? null;
    if (thru && sk.flair > 0) {
      const s = w.foresee(c.ang, c.reach, Math.ceil(hits));
      if (same && !s.better) return -1;
      if (s.better) {
        shape += (Math.max(shape, PATTERNS[s.shape!].base) - shape) * sk.flair;
        id = s.shape;
      }
    }
    const mult = 1 + st.mult + st.perBead * Math.max(0, n - 1) + shape + (readSet(kinds)?.mult ?? 0);
    const k = tl && tl.beads > 0 ? tl.total / Math.max(1, tl.chips * (1 + st.mult + st.perBead * Math.max(0, tl.beads - 1) + (tl.shape?.mult ?? 0) + (tl.set?.mult ?? 0))) : 1;
    const total = n > 0.5 ? chips * mult * clamp(k, 0.5, 6) : 0;
    const U = this.worth(w, total, (t) => th.lacedOf(t) + (t === lace ? 1 : 0), on, id);
    let v = U - now;
    // Early on nothing moves the needle much; take what is there.
    v += hits * 0.07 + (fresh && n >= 2 ? 0.05 : 0);
    if (hits || fresh) v += p.charges < st.pins ? 0.03 : 0;
    v -= bad;
    v -= this.threat(w, ex, ey) * sk.care * 0.16;
    return v;
  }
}
