// What happens after you pull: the thread snaps taut, straightens, and everything on it is whipped
// into wherever it ended.
import { clamp, dist, len, lerp, segDist2, smoothstep } from '../core/math.ts';
import type { Ent } from './types.ts';
import type { Enemy, Prop, Shot, Tear } from './ents.ts';
import type { World } from './world.ts';
import type { Anchor, Tally } from './thread.ts';
import type { PatternId } from './patterns.ts';

export interface Flight {
  ent: Ent;
  path: number[];
  len: number;
  /** Arrival time after the reel starts. */
  at: number;
  s: number;
  landed: boolean;
  struck: Set<number>;
  dx: number;
  dy: number;
}

export interface Cinch {
  id: number;
  t: number;
  taut: number;
  dur: number;
  flights: Flight[];
  /** Pinned things that take the tally where they stand. */
  still: Ent[];
  anchor: Anchor;
  ax: number;
  ay: number;
  /** Beads in the hand. */
  n: number;
  tally: Tally;
  total: number;
  /** The thread as it was, for the renderer. */
  pts: number[];
  forms: Partial<Record<PatternId, number>>;
  popped: number;
  landed: number;
  started: boolean;
  /** Tears struck by this pull, and whether each will close. */
  tears: { tear: Tear; dmg: number; closes: boolean; clean: boolean }[];
  sewn: number;
  done: boolean;
}

export const stepCinch = (w: World, c: Cinch, dt: number): void => {
  c.t += dt;
  if (c.t < c.taut) return;
  const rt = c.t - c.taut, st = w.stats;
  if (!c.started) {
    c.started = true;
    gather(w, c);
  }
  // Crossings pop one after another as the thread straightens.
  const xs = c.tally.hand.crossings;
  while (c.popped < xs.length && rt > c.popped * 0.03) {
    const q = xs[c.popped++]!;
    w.emit({ e: 'cross', x: q.x, y: q.y, r: st.crossRadius });
    w.areaDamage(q.x, q.y, st.crossRadius, c.total * st.crossDamage, 'knot', c.id);
  }
  for (const f of c.flights) {
    if (f.landed) continue;
    if (f.ent.dead) {
      f.landed = true;
      c.landed++;
      continue;
    }
    const k = clamp(rt / f.at, 0, 1), e = f.ent, ox = e.x, oy = e.y;
    f.s = f.len * k * k;
    along(f, c, k);
    const mx = e.x - ox, my = e.y - oy, ml = len(mx, my);
    if (ml > 0.5) {
      f.dx = mx / ml;
      f.dy = my / ml;
      strike(w, c, f, ox, oy);
    }
    if (k >= 1) land(w, c, f);
  }
  if (rt >= c.dur && c.landed >= c.flights.length && c.popped >= xs.length) knot(w, c);
};

/** Position along the thread, cutting corners more and more as the slack comes out. */
const along = (f: Flight, c: Cinch, k: number): void => {
  const q = f.path;
  let left = f.s, x = q[q.length - 2]!, y = q[q.length - 1]!;
  for (let i = 0; i + 3 < q.length; i += 2) {
    const dx = q[i + 2]! - q[i]!, dy = q[i + 3]! - q[i + 1]!, l = len(dx, dy);
    if (left <= l) {
      const u = l > 0 ? left / l : 1;
      x = q[i]! + dx * u;
      y = q[i + 1]! + dy * u;
      break;
    }
    left -= l;
  }
  const u = f.s / f.len, b = smoothstep(0.05, 0.75, k) * 0.8;
  f.ent.x = lerp(x, lerp(q[0]!, c.ax, u), b);
  f.ent.y = lerp(y, lerp(q[1]!, c.ay, u), b);
};

/** The cloth itself bunches up: loose things near the thread stumble toward the knot. */
const gather = (w: World, c: Cinch): void => {
  const star = c.forms.star !== undefined;
  if (star) w.emit({ e: 'star', x: c.ax, y: c.ay });
  for (const e of w.enemies) {
    if (e.dead || e.hidden || e.yank || e.boss || e.fixed) continue;
    const dx = c.ax - e.x, dy = c.ay - e.y, d = len(dx, dy) || 1;
    if (star) {
      const v = Math.min(2600, d * 5.6);
      e.kx += (dx / d) * v;
      e.ky += (dy / d) * v;
      e.stun = Math.max(e.stun, 0.6);
      continue;
    }
    let near = Infinity;
    for (let i = 0; i + 3 < c.pts.length; i += 2) near = Math.min(near, segDist2(e.x, e.y, c.pts[i]!, c.pts[i + 1]!, c.pts[i + 2]!, c.pts[i + 3]!));
    const r = w.stats.gather;
    if (near > r * r) continue;
    const k = 1 - Math.sqrt(near) / r;
    e.kx += (dx / d) * 420 * k;
    e.ky += (dy / d) * 420 * k;
    e.stun = Math.max(e.stun, 0.3);
  }
};

/** Reeled things batter whatever they pass through. */
const strike = (w: World, c: Cinch, f: Flight, ox: number, oy: number): void => {
  const b = f.ent;
  for (const e of w.enemies) {
    if (e.dead || e.hidden || e.yank || f.struck.has(e.id)) continue;
    const rr = e.r + b.r * 0.8;
    if (segDist2(e.x, e.y, ox, oy, b.x, b.y) > rr * rr) continue;
    f.struck.add(e.id);
    if (!e.boss) {
      e.kx += f.dx * 260;
      e.ky += f.dy * 260;
      e.stun = Math.max(e.stun, 0.35);
    }
    w.damage(e, c.total * w.stats.impact, 'impact', f.dx, f.dy);
  }
  for (const q of w.props) {
    if (q.dead || q.yank || f.struck.has(q.id) || !q.def.onStruck) continue;
    const rr = q.r + b.r * 0.8;
    if (segDist2(q.x, q.y, ox, oy, b.x, b.y) > rr * rr) continue;
    f.struck.add(q.id);
    q.def.onStruck(q, w, b, c.total);
  }
};

const land = (w: World, c: Cinch, f: Flight): void => {
  f.landed = true;
  const i = c.landed++, e = f.ent, a = c.anchor;
  w.emit({ e: 'land', id: c.id, ent: e, x: e.x, y: e.y, i, n: c.flights.length, speed: f.len / Math.max(0.01, f.at) });
  const sealing = a.kind === 'tear' && c.tears.some((t) => t.tear === a.ent && t.closes);
  if (e === a.ent) return; // a lone hooked thing: the knot deals with it
  if (a.ent && !a.ent.dead) {
    const share = (c.total * w.stats.anchor) / Math.max(1, c.flights.length);
    if (a.ent.etype === 'enemy') w.damage(a.ent as Enemy, share, 'impact', f.dx, f.dy, c.forms.running !== undefined);
    else if (a.ent.etype === 'prop') (a.ent as Prop).def.onStruck?.(a.ent as Prop, w, e, c.total);
  }
  e.yank = 0;
  if (e.etype === 'enemy') {
    const en = e as Enemy;
    en.def.onLand?.(en, w, a.ent ?? en, c.total);
    if (sealing && !en.tough && !en.dead) {
      c.sewn++;
      w.kill(en, 'mend', f.dx, f.dy, true);
    } else if (!en.dead) {
      en.stun = Math.max(en.stun, c.forms.zigzag !== undefined ? 1.8 : 0.85);
      const back = (a.ent ? a.ent.r : 6) + e.r * 0.9;
      const q = w.arena.resolve(c.ax - f.dx * back, c.ay - f.dy * back, e.r * 0.8);
      e.x = q.x;
      e.y = q.y;
      en.kx = -f.dx * 90;
      en.ky = -f.dy * 90;
      w.damage(en, c.total, 'cinch', f.dx, f.dy, c.forms.running !== undefined);
    }
  } else if (e.etype === 'prop') {
    const pr = e as Prop;
    const q = w.arena.resolve(c.ax - f.dx * ((a.ent?.r ?? 0) + e.r), c.ay - f.dy * ((a.ent?.r ?? 0) + e.r), e.r);
    e.x = q.x;
    e.y = q.y;
    pr.def.onLand?.(pr, w, a.ent ?? pr, c.total);
  } else w.endShot(e as Shot);
  w.freeze(0.012);
  for (const h of w.hooks) h.land?.(w, c, f);
};

const knot = (w: World, c: Cinch): void => {
  c.done = true;
  const a = c.anchor, st = w.stats, ap = c.forms.running !== undefined;
  for (const s of c.still) {
    s.yank = 0;
    if (s.etype === 'enemy') w.damage(s as Enemy, c.total, 'cinch', 0, 0, ap);
  }
  const r = (st.knotRadius + Math.min(70, c.n * 7)) * (c.forms.garland !== undefined ? 1.8 : 1);
  w.emit({ e: 'knot', id: c.id, x: c.ax, y: c.ay, n: c.n, total: c.total, r, anchor: a.kind });
  if (a.ent) {
    a.ent.yank = 0;
    if (a.ent.etype === 'enemy' && !a.ent.dead) {
      const e = a.ent as Enemy;
      if (!e.boss) e.stun = Math.max(e.stun, e.tough ? 0.3 : 0.9);
      w.damage(e, c.total, 'cinch', 0, 0, ap);
    } else if (a.ent.etype === 'shot') w.endShot(a.ent as Shot);
  }
  if (c.n > 1) w.areaDamage(c.ax, c.ay, r, c.total * st.knotDamage, 'knot', c.id, 200);
  if (c.forms.matched !== undefined) w.dropButtons(c.ax, c.ay, c.forms.matched);
  if (c.forms.sampler !== undefined) {
    w.player.charges = st.pins;
    w.emit({ e: 'charge', n: st.pins });
  }
  w.freeze(0.025 + Math.min(0.075, c.n * 0.009));
  for (const t of c.tears) {
    if (t.tear.dead) continue;
    if (t.closes) w.mend(t.tear, t.clean, t.tear === a.ent ? c.sewn : 0);
    else {
      t.tear.strain = Math.max(1, t.tear.strain - t.dmg);
      t.tear.flash = 1;
      t.tear.mending = false;
      w.emit({ e: 'tearHit', ent: t.tear, amount: t.dmg, left: t.tear.strain });
    }
  }
  for (const h of w.hooks) h.knot?.(w, c);
};

/** How hard a pull of `total` strikes a tear. Finishing on it, and lacing more of it, both count. */
export const tearDamage = (total: number, laced: number, eyelets: number, anchored: boolean): number =>
  Math.round(total * (anchored ? 1 : 0.5) * (1 + laced / Math.max(1, eyelets)));

export const launch = (w: World, c: Cinch): void => {
  const L = c.flights.reduce((m, f) => Math.max(m, f.len), 0);
  const dur = clamp(L / 2900, 0.13, 0.4) / w.stats.reelSpeed;
  c.flights.sort((a, b) => a.len - b.len);
  let prev = -1;
  for (const f of c.flights) {
    f.at = Math.max(dur * Math.sqrt(f.len / Math.max(L, 1)), prev + 0.026);
    prev = f.at;
  }
  c.dur = Math.max(dur, prev);
  void dist;
};
