// Room rules: a few squares where mending means something slightly different.
//
// Each rule is one sentence on the map card and one change to how you think about the thread. They are twists, not taxes:
// every one of them hands you something as well (a crowd ready-pegged, a net to fill, a second needle) and pays for the
// trouble. A rule hangs everything on the world in `start`, before the fight begins. What it pays (`pay`) is on the map card
// and is given to World.pay by whoever opens the door. What a rule is up to is kept in RULE_STATE for the art to read.
import type { RuleDef } from './biomes/types.ts';
import type { World } from '../sim/world.ts';
import type { RoomSpec, TearSpec } from '../run/rooms.ts';
import type { Hooks } from '../sim/hooks.ts';
import type { Brain, Hazard } from '../sim/types.ts';
import { type Enemy, type EnemyDef, type Prop, type PropDef, type Tear, EYELET_GAP } from '../sim/ents.ts';
import { Thread } from '../sim/thread.ts';
import { clock, facePlayer, fan, stop, wait } from '../sim/brain.ts';
import { TAU, angleDiff, clamp, clamp01, dist, dist2, lerp, pointInPolygon, segCircle, segDist2, segIntersect, smoothstep } from '../core/math.ts';
import { Rng } from '../core/rng.ts';
import { moth } from './enemies/garden.ts';

// ------------------------------------------------------------------ what the art needs to know

export interface Twin { a: Tear | null; b: Tear | null; held: Tear | null; until: number; total: number; tick: number }
export interface Broom { on: boolean; t: number; /** 0 leaning in, 1 sweeping, 2 lifting */ phase: number; /** How long it leans before it starts. */ lead: number; ang: number; x: number; y: number; half: number }
/** What a creature in the dark thinks it knows about where you are. */
export interface Mind { x: number; y: number; until: number; /** 0 feeling about, 1 heard something, 2 can see you */ sure: 0 | 1 | 2; heard: number }
export interface Sleeper { x: number; y: number; flip: number; limit: number; /** 0 fast asleep .. 1 wide awake */ awake: number; ear: number; paws: { x: number; y: number; t: number; lead: number; hit: boolean }[] }
export interface Glass { ax: 'x' | 'turn'; th: Thread; x: number; y: number; aim: number; lunge: number }
export interface RuleState {
  id: string;
  dots?: Dots | null;
  wind?: { ang: number; phase: 'calm' | 'warn' | 'blow'; t: number; k: number; sock: { x: number; y: number } };
  tugs?: { tear: Tear; prey: Enemy | null; t: number; rest: number }[];
  twins?: Twin[];
  big?: Tear | null;
  seams?: { x: number; y: number; ang: number; t: number; dur: number; from: Tear }[];
  mouths?: Tear[];
  broom?: Broom;
  lamp?: { x: number; y: number; prop: Prop };
  sleeper?: Sleeper;
  glass?: Glass;
  plates?: Prop[];
  minds?: Map<Enemy, Mind>;
}
export const RULE_STATE = new WeakMap<World, RuleState>();

// ------------------------------------------------------------------ tools

const loose = (e: Enemy): boolean => !e.dead && !e.strung && !e.yank && !e.hidden && !e.boss && e.emerge <= 0;
/** Winding up, or on its way: chalk is a promise, so nothing a rule does may shift it. */
const committed = (w: World, e: Enemy): boolean => e.vx * e.vx + e.vy * e.vy > (e.def.speed * 1.5) ** 2 || w.chalks.some((c) => c.owner === e.id);

const rule = (id: string, name: string, text: string, bands: number[], weight: number, pay: number, make: (w: World, spec: RoomSpec, st: RuleState, rng: Rng) => Hooks): RuleDef => ({
  id, name, text, bands, weight, pay,
  start: (w, spec) => {
    const st: RuleState = { id };
    RULE_STATE.set(w, st);
    w.hooks.push(make(w, spec, st, new Rng(spec.seed).fork(`rule.${id}`)));
    w.applyStats();
  },
});

/** Is a strip of cloth from A to B all there? */
const onCloth = (w: World, x0: number, y0: number, x1: number, y1: number, margin: number): boolean => {
  const n = Math.ceil(dist(x0, y0, x1, y1) / 24);
  for (let i = 0; i <= n; i++) if (!w.arena.inside(lerp(x0, x1, i / n), lerp(y0, y1, i / n), margin)) return false;
  return true;
};
/** A place to put something: on the cloth, away from the tears, the doll, the furniture and `others`. */
const spot = (w: World, spec: RoomSpec, rng: Rng, gap: number, others: readonly { x: number; y: number }[] = []): { x: number; y: number } => {
  const cells = w.arena.floorCells();
  let best = { x: 0, y: 0 }, bs = -Infinity;
  for (let i = 0; i < 90; i++) {
    const c = rng.pick(cells), x = c.x + rng.spread(56), y = c.y + rng.spread(56);
    if (!w.arena.inside(x, y, 46)) continue;
    let v = rng.next() * 30;
    for (const t of spec.tears) v += Math.min(0, dist(x, y, t.x, t.y) - 130);
    for (const q of w.props) v += Math.min(0, dist(x, y, q.x, q.y) - 74) * 1.5;
    for (const q of others) v += Math.min(0, dist(x, y, q.x, q.y) - gap) * 1.5;
    v += Math.min(0, dist(x, y, spec.start.x, spec.start.y) - 110);
    if (v > bs) {
      bs = v;
      best = { x, y };
    }
  }
  return best;
};
/** Scenery: there to be looked at. Nothing can go through it, bump it or string it. */
const scenery = (w: World, def: PropDef, x: number, y: number): Prop => {
  const p = w.addProp(def, x, y);
  p.yank = -1;
  return p;
};
/** How far up the quilt this room is: 0 at the hem, 18 or so at the top. */
const depthOf = (spec: RoomSpec): number => Math.log(Math.max(1, spec.hpScale)) / Math.log(1.1);
const everyTear = (spec: RoomSpec, f: (t: TearSpec, i: number) => void): void => spec.tears.forEach(f);
const sfx = (w: World, id: string, x: number, y: number, power?: number): void => w.emit({ e: 'sfx', id, x, y, ...(power === undefined ? {} : { power }) });
/** Something other than a pull takes strain off a tear: it shows, but does not count as a tug. */
const ease = (w: World, t: Tear, n: number): void => {
  const was = t.strain;
  t.strain = Math.max(1, t.strain - n);
  t.flash = 1;
  const k = Math.round(was - t.strain);
  if (k > 0) w.emit({ e: 'tearHit', ent: t, amount: k, left: t.strain });
};
/** Did the doll's lunge cross this line during the last tick? Where, or null. */
const lunged = (w: World, x0: number, y0: number, x1: number, y1: number): { x: number; y: number } | null => {
  const p = w.player;
  if (p.state !== 'lunge') return null;
  const h = segIntersect(p.px, p.py, p.x + p.ldx * 6, p.y + p.ldy * 6, x0, y0, x1, y1);
  return h ? { x: x0 + (x1 - x0) * h.u, y: y0 + (y1 - y0) * h.u } : null;
};

// ------------------------------------------------------------------ dot to dot

/** Lazy daisy, worked in white, with a number beside it. */
export const daisy: PropDef = {
  id: 'daisy', name: 'Daisy', lead: true, about: 'Numbered. String them in order, all on the one thread.', kind: 'fluff', r: 14, solid: false, fixed: false, weight: 2, mass: 0.5,
  onLand: (p, w) => {
    p.dead = true;
    sfx(w, 'puff', p.x, p.y);
  },
};
/** The prop that carries it about, so that it is drawn among the living. */
export const friend: PropDef = { id: 'friend', r: 24, solid: false, fixed: true, weight: 1, mass: 1e6 };
export type Picture = 'star' | 'fish' | 'snake' | 'bird';
/**
 * Where the daisies go, facing right, in units of one comfortable lunge. The last sits just short of the first, so that the line
 * closes. Three of the four are a figure as well (star, cross, zigzag), whether or not anybody notices.
 */
export const PICTURES: Record<Picture, readonly (readonly [number, number])[]> = {
  star: [...[0, 1, 2, 3, 4].map((i): [number, number] => [Math.sin((i * 4 * Math.PI) / 5) * 0.54, -Math.cos((i * 4 * Math.PI) / 5) * 0.54]), [-0.05, -0.38]],
  fish: [[1.05, 0], [0.18, -0.42], [-0.62, 0.27], [-0.62, -0.27], [0.18, 0.42], [0.92, 0.07]],
  snake: [[1.35, -0.28], [0.82, 0.3], [0.28, -0.3], [-0.26, 0.3], [-0.8, -0.3], [-1.32, 0.26]],
  bird: [[0.94, -0.28], [0.28, -0.6], [-0.66, -0.2], [-0.05, 0.42], [0.6, 0.3], [0.83, -0.1]],
};
export const DOT = 184;
/** Whatever it was, up and about. */
export interface Friend { pic: Picture; x: number; y: number; ang: number; t: number; phase: 'rise' | 'go' | 'sew' | 'off'; tear: Tear | null; from: number; u: number; trail: number[]; a: number }
export interface Dots { pic: Picture; x: number; y: number; flip: number; rot: number; pts: { x: number; y: number }[]; daisies: (Prop | null)[]; next: number; th: Thread | null; phase: 'grow' | 'open' | 'done'; t: number; friend: Friend | null }

const dotToDot = rule('dot-to-dot', 'Dot to Dot', 'The daisies are numbered. Thread them in order, all on one thread, and whatever it turns out to be gets up and helps.', [0, 1], 1.5, 1.2, (w, spec, st, rng) => {
  const deck = rng.shuffle(['star', 'fish', 'snake', 'bird'] as Picture[]);
  let n = 0;
  const hard = (): Prop[] => w.props.filter((p) => !p.dead && (p.def.hard || p.def.solid));
  const lay = (): Dots | null => {
    const pic = deck[n++ % deck.length]!, shape = PICTURES[pic], cells = w.arena.floorCells(), walls = hard(), p = w.player;
    let best: Dots | null = null, bs = -Infinity;
    for (let i = 0; i < 420; i++) {
      const c = rng.pick(cells), x = c.x + rng.spread(80), y = c.y + rng.spread(80), flip = rng.chance(0.5) ? 1 : -1, rot = pic === 'star' ? rng.angle() : rng.spread(0.3), k = DOT * (i < 260 ? 1 : 0.86), a = Math.cos(rot), b = Math.sin(rot);
      const pts = shape.map(([u, v]) => ({ x: x + (u * flip * a - v * b) * k, y: y + (u * flip * b + v * a) * k }));
      if (!pts.every((q) => w.arena.inside(q.x, q.y, 28))) continue;
      let v = rng.next() * 60 - Math.abs(dist(x, y, p.x, p.y) - 190) * 0.25;
      for (const t of [...spec.tears.map((q) => ({ x: q.x, y: q.y, ang: q.ang, len: q.eyelets * EYELET_GAP + 24 }))]) {
        const hx = Math.cos(t.ang) * t.len * 0.5, hy = Math.sin(t.ang) * t.len * 0.5;
        for (const q of pts) v += Math.min(0, Math.sqrt(segDist2(q.x, q.y, t.x - hx, t.y - hy, t.x + hx, t.y + hy)) - 46) * 3;
      }
      for (const o of walls) for (let j = 0; j < pts.length; j++) {
        const q = pts[j]!, r = pts[Math.min(pts.length - 1, j + 1)]!;
        v += Math.min(0, Math.sqrt(segDist2(o.x, o.y, q.x, q.y, r.x, r.y)) - o.r - 20) * 5;
      }
      if (v > bs) {
        bs = v;
        best = { pic, x, y, flip, rot, pts, daisies: pts.map(() => null), next: 0, th: null, phase: 'grow', t: 0, friend: null };
      }
    }
    return best;
  };
  const plant = (d: Dots, i: number): void => {
    const q = d.pts[i]!, p = w.addProp(daisy, q.x, q.y);
    // Not yet: a needle goes past the ones whose turn it is not.
    p.yank = -1;
    p.n['num'] = i + 1;
    d.daisies[i] = p;
  };
  /** The tear most in need of it. */
  const worst = (): Tear | null => w.tears.filter((t) => t.open && !t.dead && !t.mending).sort((a, b) => b.strain - a.strain)[0] ?? null;
  let rest = 0.3;
  st.dots = null;
  w.hazard({ kind: 'dots', x: 0, y: 0, dur: Infinity, dmg: 0 });
  let body: Prop | null = null;
  const befriend = (f: Friend, dt: number): boolean => {
    f.t += dt;
    if (f.phase !== 'rise') {
      f.trail.unshift(f.x, f.y);
      if (f.trail.length > 160) f.trail.length = 160;
      for (const e of w.enemies) if (loose(e) && dist2(e.x, e.y, f.x, f.y) < (40 + e.r) ** 2) {
        // Mind out.
        if (e.stun < 0.5) sfx(w, 'land', e.x, e.y);
        e.stun = Math.max(e.stun, 1.5);
        e.kx += Math.cos(f.ang + 1.2) * 40;
        e.ky += Math.sin(f.ang + 1.2) * 40;
      }
    }
    if (f.phase === 'rise') {
      if (f.t > 0.6) {
        f.phase = 'go';
        f.t = 0;
      }
      return true;
    }
    if (f.phase === 'go') {
      if (!f.tear || f.tear.dead || f.tear.mending) f.tear = worst();
      const t = f.tear;
      if (!t && (w.cleared || f.t > 7)) f.phase = 'off';
      // To the nearer end of it; or round and round her until there is something to do.
      const h = t ? t.len / 2 + 14 : 0, s = t && dist2(f.x, f.y, t.x - t.dx * h, t.y - t.dy * h) < dist2(f.x, f.y, t.x + t.dx * h, t.y + t.dy * h) ? -1 : 1, a = f.t * 3.4;
      const tx = t ? t.x + t.dx * h * s : w.player.x + Math.cos(a) * 92, ty = t ? t.y + t.dy * h * s : w.player.y + Math.sin(a) * 78, d = dist(f.x, f.y, tx, ty);
      const turn = angleDiff(f.ang, Math.atan2(ty - f.y, tx - f.x)), v = lerp(300, 560, clamp01(f.t * 2)) * (d < 90 ? 0.8 : 1);
      f.ang += clamp(turn, -dt * (7 + f.t * 9), dt * (7 + f.t * 9));
      f.x += Math.cos(f.ang) * v * dt;
      f.y += Math.sin(f.ang) * v * dt;
      if (t && d < 26) {
        f.phase = 'sew';
        f.t = f.u = 0;
        f.from = s;
      }
      return true;
    }
    if (f.phase === 'sew') {
      const t = f.tear!, was = f.u;
      if (t.dead || t.mending) {
        f.phase = f.t < 0.2 ? 'go' : 'off';
        return true;
      }
      // In and out, in and out, from one end to the other.
      f.u = clamp01(f.u + dt / 0.75);
      const h = t.len / 2 + 14, m = t.eyelets.length, at = (u: number): [number, number] => {
        const l = lerp(f.from * h, -f.from * h, u), o = Math.sin(u * Math.PI * m) * 24;
        return [t.x + t.dx * l - t.dy * o, t.y + t.dy * l + t.dx * o];
      };
      const [x, y] = at(f.u), [bx, by] = at(Math.max(0, f.u - 0.02));
      f.x = x;
      f.y = y;
      if (f.u > 0.02) f.ang = Math.atan2(y - by, x - bx);
      for (let i = 0; i < m; i++) if (was < (i + 0.5) / m && f.u >= (i + 0.5) / m) {
        const q = t.eyeletPos(f.from > 0 ? m - 1 - i : i);
        w.emit({ e: 'stitch', x: q.x, y: q.y, tear: t, have: i + 1, need: m });
      }
      if (f.u >= 1) {
        const k = t.maxStrain * 0.45;
        if (t.strain <= k) w.mend(t, true, 0);
        else ease(w, t, k);
        f.phase = 'off';
        f.t = 0;
      }
      return true;
    }
    f.x += Math.cos(f.ang) * 600 * dt;
    f.y += Math.sin(f.ang) * 600 * dt;
    f.a = clamp01(1.6 - f.t * 1.4);
    return f.a > 0;
  };
  return {
    strung: (_w, b) => {
      const d = st.dots;
      if (!d || d.phase !== 'open' || b.ent !== d.daisies[d.next]) return;
      if (!d.next) d.th = w.thread;
      d.next++;
      const nx = d.daisies[d.next];
      if (nx) {
        nx.yank = 0;
        sfx(w, 'pin_back', nx.x, nx.y, 0.7);
        return;
      }
      // So that is what it was.
      d.phase = 'done';
      d.t = 0;
      body = scenery(w, friend, d.x, d.y);
      d.friend = { pic: d.pic, x: d.x, y: d.y, ang: d.rot + (d.flip < 0 ? Math.PI : 0), t: 0, phase: 'rise', tear: null, from: 1, u: 0, trail: [], a: 1 };
      w.emit({ e: 'star', x: d.x, y: d.y });
      sfx(w, 'notion', d.x, d.y);
    },
    tick: (_w, dt) => {
      let d = st.dots ?? null;
      if (!d) {
        rest -= dt;
        if (rest <= 0 && !w.cleared) st.dots = lay();
        if (rest <= 0) rest = 3;
        return;
      }
      d.t += dt;
      if (d.phase === 'grow') {
        d.pts.forEach((_, i) => {
          if (!d!.daisies[i] && d!.t > i * 0.1) plant(d!, i);
        });
        if (d.t > d.pts.length * 0.1 + 0.15) {
          d.phase = 'open';
          d.daisies[0]!.yank = 0;
        }
      } else if (d.phase === 'open') {
        // Pulled too soon, or cut, or lost: back to number one. They grow again; they are daisies.
        if (d.next > 0 && w.thread !== d.th && w.fallen?.th !== d.th) {
          for (let i = 0; i < d.next; i++) {
            const p = d.daisies[i];
            if (p && !p.yank && !p.strung) p.dead = true;
            d.daisies[i] = null;
          }
          const nx = d.daisies[d.next];
          if (nx) nx.yank = -1;
          d.next = 0;
          d.phase = 'grow';
          d.t = -0.7;
        }
      } else {
        if (d.friend) {
          const go = befriend(d.friend, dt);
          if (body) {
            body.x = d.friend.x;
            body.y = d.friend.y;
            body.dead = !go;
          }
          if (!go) d.friend = body = null;
        }
        if (!d.friend && d.t > 3) {
          d = st.dots = null;
          rest = 4;
        }
      }
      if (w.cleared && d && d.phase !== 'done') for (const p of d.daisies) if (p && p.yank === -1) p.dead = true;
    },
  };
});

// ------------------------------------------------------------------ heavy weather

export const windsock: PropDef = { id: 'windsock', name: 'Windsock', lead: true, about: 'Stands up, and then it blows. What is on a thread stays put.', kind: 'fluff', r: 14, solid: false, fixed: true, weight: 1, mass: 1e6 };
const heavyWeather = rule('heavy-weather', 'Heavy Weather', 'Every few seconds it blows, and whatever is not on a thread goes with it. Sew a net.', [1], 1.6, 1.3, (w, spec, st, rng) => {
  const at = spot(w, spec, rng, 0), wind = (st.wind = { ang: rng.angle(), phase: 'calm' as 'calm' | 'warn' | 'blow', t: 1.8, k: 0, sock: at });
  scenery(w, windsock, at.x, at.y);
  w.hazard({ kind: 'wind', x: 0, y: 0, dur: Infinity, dmg: 0 });
  return {
    tick: (_w, dt) => {
      if (w.cleared) wind.phase = 'calm';
      else wind.t -= dt;
      wind.k += ((wind.phase === 'blow' ? 1 : wind.phase === 'warn' ? 0.28 : 0) - wind.k) * Math.min(1, dt * (wind.phase === 'blow' ? 7 : 3));
      if (wind.t <= 0) {
        if (wind.phase === 'calm') {
          // Mostly along the longer way of the room: there is more room for a net.
          const wide = w.arena.w >= w.arena.h * 1.1, was = wind.ang;
          for (let i = 0; i < 8; i++) {
            wind.ang = (wide ? 0 : Math.PI / 2) + (rng.chance(0.5) ? Math.PI : 0) + rng.spread(0.75);
            if (Math.abs(angleDiff(was, wind.ang)) > 0.9) break;
          }
          wind.phase = 'warn';
          wind.t = 1.5;
          sfx(w, 'flutter', at.x, at.y, 1.8);
        } else if (wind.phase === 'warn') {
          wind.phase = 'blow';
          wind.t = 1.5;
          sfx(w, 'swipe', w.player.x - Math.cos(wind.ang) * 200, w.player.y, 1.2);
          sfx(w, 'hush', w.player.x + Math.cos(wind.ang) * 200, w.player.y, 1.1);
        } else {
          wind.phase = 'calm';
          wind.t = rng.range(4.2, 6);
        }
      }
      if (wind.phase !== 'blow' || w.cleared) return;
      const c = Math.cos(wind.ang), s = Math.sin(wind.ang), g = Math.min(1, dt * 7);
      for (const e of w.enemies) {
        if (e.dead || e.strung || e.yank || e.hidden || e.boss || e.fixed || committed(w, e)) continue;
        const v = 430 * (e.tough ? 0.3 : clamp(1.15 - e.mass * 0.16, 0.35, 1.1));
        e.kx += (c * v - e.kx) * g;
        e.ky += (s * v - e.ky) * g;
      }
      // It bends a shot; it does not make it any faster than a shot has a right to be.
      for (const q of w.shots) if (!q.strung && !q.yank) {
        const was = Math.max(150, Math.hypot(q.vx, q.vy));
        q.vx += c * 420 * dt;
        q.vy += s * 420 * dt;
        const k = Math.min(1, was / Math.hypot(q.vx, q.vy));
        q.vx *= k;
        q.vy *= k;
      }
      for (const q of w.pickups) {
        q.vx += c * 500 * dt;
        q.vy += s * 500 * dt;
      }
      // A thread in the cloth is as good as an anchor: you only blow about if you have none.
      const p = w.player;
      if (p.state === 'free' && w.thread.empty) {
        const q = w.arena.resolve(p.x + c * 96 * dt, p.y + s * 96 * dt, p.bodyR);
        p.x = q.x;
        p.y = q.y;
      }
    },
  };
});

// ------------------------------------------------------------------ tug of war

const tugOfWar = rule('tug-of-war', 'Tug of War', 'The tears drag loose things back in, and get stronger on them. Take one off the line and it is the tear that weakens.', [1, 3], 1.3, 1.4, (w, spec, st) => {
  const tugs: NonNullable<RuleState['tugs']> = (st.tugs = []);
  everyTear(spec, (t) => {
    t.cap = (t.cap ?? 8) + 2;
  });
  w.hazard({ kind: 'tug', x: 0, y: 0, dur: Infinity, dmg: 0 });
  const win = (q: (typeof tugs)[number], x: number, y: number): void => {
    q.prey = null;
    q.rest = 3;
    ease(w, q.tear, Math.max(2, q.tear.maxStrain * 0.07));
    sfx(w, 'snap', x, y);
  };
  return {
    tick: (_w, dt) => {
      for (const t of w.tears) if (t.open && !t.dead && !tugs.some((q) => q.tear === t)) tugs.push({ tear: t, prey: null, t: 0, rest: tugs.length ? 2.6 : 1.3 });
      for (const q of tugs) {
        const t = q.tear;
        if (t.dead || t.mending || w.cleared) {
          q.prey = null;
          continue;
        }
        if (!q.prey) {
          q.rest -= dt;
          if (q.rest > 0) continue;
          q.rest = 0.3;
          let bd = 360;
          for (const e of w.enemies) {
            if (!loose(e) || e.tough || e.def.cost >= 6 || committed(w, e) || tugs.some((o) => o.prey === e)) continue;
            const d = dist(e.x, e.y, t.x, t.y);
            if (d > 90 && d < bd) {
              bd = d;
              q.prey = e;
            }
          }
          if (q.prey) {
            q.t = 0;
            sfx(w, 'snag', t.x, t.y);
          }
          continue;
        }
        const e = q.prey, dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 1;
        // Strung: somebody else has it now, and the cord comes away in the tear's face.
        if (e.strung || e.yank) {
          win(q, e.x, e.y);
          continue;
        }
        if (e.dead) {
          q.prey = null;
          q.rest = 2;
          continue;
        }
        const cut = lunged(w, e.x, e.y, t.x, t.y);
        if (cut) {
          e.stun = Math.max(e.stun, 0.9);
          win(q, cut.x, cut.y);
          continue;
        }
        if (committed(w, e)) continue;
        q.t += dt;
        const v = lerp(46, 175, smoothstep(0.3, 2.6, q.t));
        e.x += (dx / d) * v * dt;
        e.y += (dy / d) * v * dt;
        if (d < 30) {
          // Down it goes.
          e.poor = true;
          q.prey = null;
          q.rest = 2.4;
          t.strain = Math.min(t.full, t.strain + t.maxStrain * 0.13);
          t.flash = 0.6;
          w.kill(e, 'other');
          sfx(w, 'sewn', t.x, t.y);
        }
      }
    },
  };
});

// ------------------------------------------------------------------ twins

const HOLD = 9;
const twins = rule('twins', 'Twins', 'Two tears share one strain. Shut one, and you have nine seconds to shut the other before it springs open again.', [2, 3], 1.3, 1.5, (w, spec, st, rng) => {
  const pairs: Twin[] = (st.twins = []), src = spec.tears, n = Math.max(1, Math.round(src.length / 2)), out: TearSpec[] = [], used: { x: number; y: number }[] = [];
  for (let k = 0; k < n; k++) {
    // Side by side, one good lunge apart.
    let best: [TearSpec, TearSpec] | null = null, bs = -1e9;
    const proto = src[(k * 2) % src.length]!, mate = src[(k * 2 + 1) % src.length]!, eyelets = Math.min(4, proto.eyelets), half = (eyelets * EYELET_GAP + 24) / 2;
    for (let i = 0; i < 260; i++) {
      const c = rng.pick(w.arena.floorCells()), a = rng.pick([0, Math.PI / 2, 0.5, -0.5, 1.1]) + rng.spread(0.15), x = c.x + rng.spread(80), y = c.y + rng.spread(80), g = rng.range(96, 122);
      const nx = -Math.sin(a) * g, ny = Math.cos(a) * g, dx = Math.cos(a) * half, dy = Math.sin(a) * half;
      const ok = [-1, 1].every((s) => onCloth(w, x + nx * s - dx, y + ny * s - dy, x + nx * s + dx, y + ny * s + dy, 30));
      if (!ok) continue;
      let v = rng.next() * 40 + Math.min(0, dist(x, y, spec.start.x, spec.start.y) - 190);
      for (const q of w.props) if (q.def.solid) v += Math.min(0, Math.min(dist(q.x, q.y, x + nx, y + ny), dist(q.x, q.y, x - nx, y - ny)) - 90) * 2;
      for (const q of used) v += Math.min(0, dist(x, y, q.x, q.y) - 300);
      if (v > bs) {
        bs = v;
        const strain = Math.round(((proto.strain ?? 100) + (mate.strain ?? 100)) / 2 * 0.8);
        const ask = spec.type === 'snarl' && k === 0;
        best = [{ ...proto, x: x + nx, y: y + ny, ang: a, eyelets, strain, swatch: ask ? proto.swatch : null, stubborn: ask ? proto.stubborn : undefined }, { ...mate, x: x - nx, y: y - ny, ang: a, eyelets, strain, swatch: null, stubborn: undefined, opensAt: 0 }];
      }
    }
    if (!best) break;
    used.push({ x: (best[0].x + best[1].x) / 2, y: (best[0].y + best[1].y) / 2 });
    // One sort of thing between them would be a drought: each brings its own.
    out.push(...best);
    pairs.push({ a: null, b: null, held: null, until: 0, total: HOLD, tick: 0 });
  }
  if (out.length) {
    spec.tears.splice(0, spec.tears.length, ...out);
    spec.concurrency = 2;
    w.tearTotal = out.length;
  }
  w.hazard({ kind: 'twin', x: 0, y: 0, dur: Infinity, dmg: 0 });
  const real = w.mend.bind(w), pairOf = (t: Tear): Twin | undefined => pairs.find((p) => p.a === t || p.b === t);
  const kept = new Map<Tear, [boolean, number, boolean]>();
  w.mend = (t, clean, sewn, swatch = false): void => {
    const p = pairOf(t), o = p ? (p.a === t ? p.b : p.a) : null;
    if (!p || !o || o.dead) return real(t, clean, sewn, swatch);
    if (p.held === o) {
      const k = kept.get(o)!;
      p.held = null;
      real(o, k[0], k[1], k[2]);
      real(t, clean, sewn, swatch);
      w.dropButtons((t.x + o.x) / 2, (t.y + o.y) / 2, 4);
      return;
    }
    // Tacked, not mended. It will hold for a bit.
    kept.set(t, [clean, sewn, swatch]);
    p.held = t;
    p.until = w.t + HOLD;
    t.mending = true;
    w.calmT = 0;
    for (let i = 0; i < t.eyelets.length; i++) {
      const q = t.eyeletPos(i);
      w.emit({ e: 'stitch', x: q.x, y: q.y, tear: t, have: i + 1, need: t.eyelets.length });
    }
    sfx(w, 'mend', t.x, t.y);
  };
  return {
    tick: () => {
      // Whoever opens next to whom is who belongs to whom.
      w.tears.forEach((t, i) => {
        const p = pairs[i >> 1];
        if (p && i % 2 === 0) p.a = t;
        else if (p) p.b = t;
      });
      for (const p of pairs) {
        const { a, b } = p;
        if (!a || !b || a.dead || b.dead) continue;
        if (p.held) {
          p.held.strain = 1;
          const left = Math.ceil(p.until - w.t);
          if (left !== p.tick) sfx(w, 'clock', p.held.x, p.held.y, left <= 3 ? 4 : 2.4);
          p.tick = left;
          if (w.t > p.until && !w.cleared) {
            // Out come the tacking stitches.
            const t = p.held, o = t === a ? b : a;
            p.held = null;
            t.mending = false;
            t.strain = Math.max(o.strain, t.maxStrain * 0.4);
            t.spawnT = Math.min(t.spawnT, 0.6);
            w.emit({ e: 'tearOpen', ent: t });
          }
          continue;
        }
        if (!a.open || !b.open) continue;
        const s = Math.min(a.strain, b.strain);
        if (a.strain > s + 1) a.flash = 1;
        if (b.strain > s + 1) b.flash = 1;
        a.strain = b.strain = s;
      }
    },
  };
});

// ------------------------------------------------------------------ patience

const patience = rule('patience', 'Patience', 'One tear, the size of a door. What comes off it stays off. It keeps opening mouths; sew those up and it feels it.', [0, 1, 2, 3], 0.9, 1.5, (w, spec, st, rng) => {
  const src = spec.tears, sum = src.reduce((a, t) => a + (t.strain ?? 100), 0), mean = sum / src.length, eyelets = 6, half = (eyelets * EYELET_GAP + 24) / 2;
  let at = { x: 0, y: 0, ang: 0 }, bs = -1e9;
  for (let i = 0; i < 240; i++) {
    const c = rng.pick(w.arena.floorCells()), a = rng.pick([0, 0.18, -0.18, Math.PI / 2, 0.7, -0.7]) + rng.spread(0.06), x = c.x + rng.spread(80), y = c.y + rng.spread(80), dx = Math.cos(a) * half, dy = Math.sin(a) * half;
    if (!onCloth(w, x - dx, y - dy, x + dx, y + dy, 34)) continue;
    let v = rng.next() * 30 - Math.hypot(x, y) * 0.35 + Math.min(0, dist(x, y, spec.start.x, spec.start.y) - 150);
    for (const q of w.props) if (q.def.solid) v += Math.min(0, Math.sqrt(segDist2(q.x, q.y, x - dx, y - dy, x + dx, y + dy)) - 64) * 3;
    if (v > bs) {
      bs = v;
      at = { x, y, ang: a };
    }
  }
  const small = (n: number): string[] => {
    const pool = src.flatMap((t) => [...t.burst, ...(t.brood ?? [])]).filter((id) => !id.startsWith('*') && (w.defs.get(id)?.cost ?? 9) < 3);
    return Array.from({ length: n }, () => rng.pick(pool.length ? pool : src[0]!.burst));
  };
  const swatch = src.find((t) => t.swatch)?.swatch ?? null;
  spec.tears.splice(0, src.length, { ...src[0]!, ...at, eyelets, strain: Math.round(mean * lerp(3.2, 2.8, clamp01((depthOf(spec) - 2) / 9))), burst: src[0]!.burst.slice(), brood: src.flatMap((t) => t.brood ?? []), cap: 10, gust: 5, swatch });
  spec.concurrency = 1;
  w.tearTotal = 1;
  st.big = null;
  // One tear, one long look at it.
  w.script = (function* () {
    const b = (st.big = w.addTear(spec.tears[0]!));
    b.knits = 0;
    while (!b.dead) yield;
    for (const end = w.t + 0.35; w.t < end; ) yield;
    w.clear();
  })();
  const mouths: Tear[] = (st.mouths = []), seams: NonNullable<RuleState['seams']> = (st.seams = []);
  w.hazard({ kind: 'seams', x: 0, y: 0, dur: Infinity, dmg: 0 });
  let next = 3.2;
  const dull = new Set<number>(), real = w.mend.bind(w);
  const seal = (m: Tear, clean: boolean, sewn: number, swatched: boolean): void => {
    m.dead = true;
    m.mending = false;
    w.emit({ e: 'mend', ent: m, x: m.x, y: m.y, clean, sewn, last: false, swatch: swatched });
  };
  w.mend = (t, clean, sewn, sw = false): void => {
    if (!mouths.includes(t)) {
      if (t === st.big) for (const m of mouths) if (!m.dead) seal(m, false, 0, false);
      return real(t, clean, sewn, sw);
    }
    if (t.dead) return;
    seal(t, clean, sewn, sw);
    w.calmT = Math.max(w.calmT, 0.6);
    if (!dull.has(t.id)) w.dropButtons(t.x, t.y, 1 + (clean ? 2 : 0) + Math.min(4, sewn));
    const b = st.big;
    if (b && !b.dead && !b.mending) ease(w, b, b.maxStrain * 0.17);
  };
  return {
    tick: (_w, dt) => {
      const b = st.big;
      if (dull.size) for (const e of w.enemies) if (dull.has(e.tear)) e.poor = true;
      if (!b?.open || b.dead || b.mending || w.cleared) return;
      for (const s of seams) {
        s.t += dt;
        if (s.t < s.dur) continue;
        const m = w.addTear({ x: s.x, y: s.y, ang: s.ang, eyelets: 3, strain: Math.round(mean * 0.42), opensAt: 0, burst: small(4), brood: small(6), cap: 4, gust: 3, every: 5, first: 5 });
        mouths.push(m);
        // It has only so much to say for itself. After six, neither the mouths nor what is in them are worth a button.
        if (mouths.length > 6) dull.add(m.id);
      }
      st.seams = seams;
      for (let i = seams.length - 1; i >= 0; i--) if (seams[i]!.t >= seams[i]!.dur) seams.splice(i, 1);
      next -= dt;
      if (next > 0) return;
      next = 7.5;
      if (mouths.filter((m) => !m.dead).length + seams.length >= 3) return;
      let q = { x: 0, y: 0, ang: 0 }, qs = -1e9;
      for (let i = 0; i < 80; i++) {
        const u = rng.spread(b.len * 0.5), sd = rng.chance(0.5) ? 1 : -1, off = rng.range(110, 210) * sd, x = b.x + b.dx * u - b.dy * off, y = b.y + b.dy * u + b.dx * off, a = b.ang + rng.spread(0.9), h = 82;
        if (!onCloth(w, x - Math.cos(a) * h, y - Math.sin(a) * h, x + Math.cos(a) * h, y + Math.sin(a) * h, 26)) continue;
        let v = rng.next() * 40 + Math.min(0, dist(x, y, w.player.x, w.player.y) - 100);
        for (const m of mouths) if (!m.dead) v += Math.min(0, dist(x, y, m.x, m.y) - 190);
        for (const p of w.props) if (p.def.solid) v += Math.min(0, dist(x, y, p.x, p.y) - 90);
        if (v > qs) {
          qs = v;
          q = { x, y, ang: a };
        }
      }
      if (qs > -1e8) {
        seams.push({ ...q, t: 0, dur: 1.3, from: b });
        sfx(w, 'tear_open', q.x, q.y, 0.4);
      }
    },
  };
});

// ------------------------------------------------------------------ loose threads

const looseThreads = rule('loose-threads', 'Wandering Hems', 'The tears crawl about after you. Let one crawl across your thread, and it laces itself.', [0, 1, 2, 3], 1, 1.25, (w, spec, _st) => {
  w.hazard({ kind: 'crawl', x: 0, y: 0, dur: Infinity, dmg: 0 });
  const pace = 25 + Math.min(12, spec.hpScale * 3);
  const fits = (t: Tear, x: number, y: number, a: number): boolean => {
    const h = t.len / 2 - 10, dx = Math.cos(a) * h, dy = Math.sin(a) * h;
    return w.arena.inside(x, y, 26) && w.arena.inside(x - dx, y - dy, 24) && w.arena.inside(x + dx, y + dy, 24);
  };
  return {
    tick: (_w, dt) => {
      const p = w.player, th = w.thread;
      for (const t of w.tears) {
        if (!t.open || t.dead || t.mending || w.cleared) continue;
        // Held by the thread, it stays where it is.
        if (!t.eyelets.some((e) => e === 1)) {
          const dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy) || 1, go = pace * clamp01((d - 74) / 40) * (0.75 + 0.25 * Math.sin(t.age * 5));
          let vx = (dx / d) * go, vy = (dy / d) * go;
          for (const o of w.tears) if (o !== t && o.open && !o.dead) {
            const ox = t.x - o.x, oy = t.y - o.y, od = Math.hypot(ox, oy) || 1, near = (t.len + o.len) * 0.36 + 40;
            if (od < near) {
              vx += (ox / od) * 40;
              vy += (oy / od) * 40;
            }
          }
          // Turns broadside on, the better to be walked round.
          let turn = angleDiff(t.ang, Math.atan2(dy, dx) + Math.PI / 2);
          if (Math.abs(turn) > Math.PI / 2) turn -= Math.sign(turn) * Math.PI;
          const a = t.ang + clamp(turn, -1, 1) * 0.4 * dt, x = t.x + vx * dt, y = t.y + vy * dt;
          if (fits(t, t.x, t.y, a)) t.ang = a;
          if (fits(t, x, y, t.ang)) {
            t.x = x;
            t.y = y;
          } else if (fits(t, x, t.y, t.ang)) t.x = x;
          else if (fits(t, t.x, y, t.ang)) t.y = y;
          else if (!fits(t, t.x, t.y, t.ang)) {
            // Got itself into a corner: back toward the middle.
            t.x *= 1 - dt * 0.4;
            t.y *= 1 - dt * 0.4;
          }
          t.px = t.x;
          t.py = t.y;
        }
        // Whatever thread it has crawled over is through it.
        if (th.empty) continue;
        const hx = t.dx * (t.len / 2 + 4), hy = t.dy * (t.len / 2 + 4);
        for (let k = 0; k < th.strokes.length - (th.drawing ? 1 : 0); k++) {
          if (th.laces.some((l) => l.tear === t && l.k === k)) continue;
          const s = th.strokes[k]!, h = segIntersect(s.x0, s.y0, s.x1, s.y1, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
          if (!h) continue;
          const x = s.x0 + (s.x1 - s.x0) * h.t, y = s.y0 + (s.y1 - s.y0) * h.t;
          let bi = -1, bd = 46 * 46;
          for (let i = 0; i < t.eyelets.length; i++) {
            if (t.eyelets[i]) continue;
            const q = t.eyeletPos(i), d = dist2(x, y, q.x, q.y);
            if (d < bd) {
              bd = d;
              bi = i;
            }
          }
          if (bi < 0) continue;
          t.eyelets[bi] = 1;
          th.laces.push({ tear: t, eyelet: bi, k, u: h.t * dist(s.x0, s.y0, s.x1, s.y1) });
          const q = t.eyeletPos(bi);
          w.emit({ e: 'stitch', x: q.x, y: q.y, tear: t, have: t.eyelets.length - t.left, need: t.eyelets.length });
        }
      }
    },
  };
});

// ------------------------------------------------------------------ spring clean

const springClean = rule('spring-clean', 'Spring Clean', 'Lint, nothing but lint, and no end of it. It weighs half what it should, and somebody is sweeping.', [0, 3], 1.2, 1, (w, spec, st, rng) => {
  const id = w.defs.has('lint') ? 'lint' : null, deep = clamp01((depthOf(spec) - 2) / 13);
  everyTear(spec, (t) => {
    if (id) {
      const elite = t.burst.filter((q) => q.startsWith('*'));
      t.burst = [...elite, ...Array.from({ length: 9 }, () => id)];
      t.brood = [id];
    }
    t.cap = 16;
    t.gust = 6;
    t.every = 3.2;
    t.strain = Math.round((t.strain ?? 100) * lerp(0.85, 0.36, deep));
  });
  const b: Broom = (st.broom = { on: false, t: 0, phase: 0, lead: 1, ang: 0, x: 0, y: 0, half: 150 });
  w.hazard({ kind: 'broom', x: 0, y: 0, dur: Infinity, dmg: 0 });
  let rest = 0.12, gone = 0, far = 0, first = true;
  // They had got as far as this, and gone to put the kettle on: two rows of it, swept up and waiting.
  if (id) {
    let best: [number, number][] = [], bs = -Infinity;
    for (let i = 0; i < 90; i++) {
      const a = rng.pick([0, Math.PI / 2]) + rng.spread(0.12), d = rng.angle(), x = spec.start.x + Math.cos(d) * 165, y = spec.start.y + Math.sin(d) * 165, c = Math.cos(a), s = Math.sin(a), at: [number, number][] = [];
      for (let k = 0; k < 10; k++) {
        const u = ((k % 5) - 2) * 41, v = k < 5 ? -31 : 31;
        at.push([x + u * c - v * s + rng.spread(4), y + u * s + v * c + rng.spread(4)]);
      }
      let v = rng.next() * 20;
      for (const [q, r] of at) {
        if (!w.arena.inside(q, r, 24)) v -= 60;
        for (const t of spec.tears) v += Math.min(0, dist(q, r, t.x, t.y) - 84);
        for (const o of w.props) if (o.def.solid) v += Math.min(0, dist(q, r, o.x, o.y) - 40);
        v += Math.min(0, dist(q, r, spec.start.x, spec.start.y) - 60);
      }
      if (v > bs) {
        bs = v;
        best = at;
      }
    }
    for (const [x, y] of best) if (w.arena.inside(x, y, 14)) w.spawn(id, x, y, { emerge: 0.01 }).stun = 0.9;
  }
  return {
    // Everything in here matches. If matching paid what it usually does nobody would ever do anything else.
    stats: (s) => {
      s.buttonGain *= 0.8;
    },
    tick: (_w, dt) => {
      for (const e of w.enemies) if (e.def.id === 'lint' && !e.n['light']) {
        e.n['light'] = 1;
        e.weight *= 0.5;
        // There is no money in fluff.
        e.poor = true;
      }
      if (w.cleared) return;
      if (!b.on) {
        rest -= dt;
        if (rest > 0) return;
        // Along whichever way there is more to sweep.
        const dust = w.enemies.filter((e) => loose(e) && !e.tough);
        if (dust.length < 4) {
          rest = 1.5;
          return;
        }
        b.ang = rng.pick([0, Math.PI, Math.PI / 2, -Math.PI / 2]);
        const c = Math.cos(b.ang), s = Math.sin(b.ang), across = dust.map((e) => -e.x * s + e.y * c).sort((p, q) => p - q), lane = across[across.length >> 1]!, reach = Math.abs(c) * w.arena.w * 0.5 + Math.abs(s) * w.arena.h * 0.5;
        far = reach * 2 - 60;
        b.x = -s * lane - c * (reach - 20);
        b.y = c * lane - s * (reach - 20);
        b.on = true;
        b.phase = 0;
        b.t = 0;
        // The first time, it is there when you arrive, and gives you time to look at it.
        b.lead = first ? 3.4 : 1;
        first = false;
        gone = 0;
        return;
      }
      b.t += dt;
      const c = Math.cos(b.ang), s = Math.sin(b.ang);
      if (b.phase === 0 && b.t > b.lead) {
        b.phase = 1;
        b.t = 0;
        sfx(w, 'swipe', b.x, b.y);
      } else if (b.phase === 1) {
        // Long strokes, not a bulldozer: it leans into each one.
        const beat = b.t * 6.2 - 1, v = 300 * (0.62 + 0.38 * Math.sin(beat)), step = v * dt;
        if (Math.floor(beat / TAU) > Math.floor((beat - dt * 6.2) / TAU)) sfx(w, 'puff', b.x, b.y, 0.6);
        b.x += c * step;
        b.y += s * step;
        gone += step;
        const shove = (o: { x: number; y: number }, k: number): boolean => {
          const rx = o.x - b.x, ry = o.y - b.y, along = rx * c + ry * s, side = -rx * s + ry * c;
          if (Math.abs(side) > b.half || along < -26 || along > 30) return false;
          const q = (30 - along) * k;
          o.x += c * q;
          o.y += s * q;
          return true;
        };
        for (const e of w.enemies) if (loose(e) && !e.fixed && shove(e, e.tough ? 0.15 : 0.5)) {
          e.stun = Math.max(e.stun, 0.22);
          e.kx = c * v;
          e.ky = s * v;
        }
        for (const q of w.pickups) shove(q, 0.5);
        const p = w.player;
        if (p.state === 'free' && shove(p, 0.4)) {
          const q = w.arena.resolve(p.x, p.y, p.bodyR);
          p.x = q.x;
          p.y = q.y;
        }
        if (gone > far) {
          b.phase = 2;
          b.t = 0;
          sfx(w, 'puff', b.x, b.y);
        }
      } else if (b.phase === 2 && b.t > 0.6) {
        b.on = false;
        rest = rng.range(6, 8);
      }
    },
  };
});

// ------------------------------------------------------------------ heirloom china

const smash = (p: Prop, w: World, power: number): void => {
  if (p.dead) return;
  p.dead = true;
  w.emit({ e: 'shatter', x: p.x, y: p.y, r: 60 });
  sfx(w, 'crockery', p.x, p.y);
  w.hazard({ kind: 'shards', x: p.x, y: p.y, r: 20, dur: 5, dmg: 0, data: p.n['look'] ?? 0 });
  if (power > 0) w.areaDamage(p.x, p.y, 92, power * 0.45, 'blast', 0, 260);
};
/** The good plates. As a bead, magnificent. Once. */
export const china: PropDef = {
  id: 'china', name: 'A Good Plate', lead: true, about: 'As a bead, magnificent. It will not survive the landing.', kind: 'button', r: 19, solid: false, fixed: false, weight: 11, mass: 1.4,
  onLand: (p, w, _into, power) => smash(p, w, power),
  onStruck: (p, w) => smash(p, w, 0),
};
const heirloomChina = rule('heirloom-china', 'Heirloom China', 'Six good plates. Every one still whole at the end pays four buttons. (Thrown, they are unforgettable.)', [3], 1.7, 1, (w, spec, st, rng) => {
  const plates: Prop[] = (st.plates = []);
  for (let i = 0; i < 6; i++) {
    const q = spot(w, spec, rng, 150, plates), p = w.addProp(china, q.x, q.y);
    p.n['look'] = i % 3;
    plates.push(p);
  }
  return {
    clear: () => {
      let k = 0;
      for (const p of plates) if (!p.dead) {
        const { x, y } = p;
        w.after(0.25 + k++ * 0.16, () => {
          w.dropButtons(x, y, 4);
          w.emit({ e: 'notion', x, y });
          sfx(w, 'button5', x, y);
        });
      }
      w.n['china'] = k;
    },
  };
});

// ------------------------------------------------------------------ moth night

export const lamp: PropDef = { id: 'trouble-lamp', name: 'The Lamp', lead: true, about: 'Every moth in the room goes round it. So should your thread.', kind: 'steel', r: 16, solid: false, fixed: true, weight: 1, mass: 1e6 };
/** The same moths as ever, with their minds on something else. In this room, and in this room only, they are what 'moth' means. */
export const lampMoth: EnemyDef = {
  ...moth,
  *brain(e, w) {
    const way = w.rng.chance(0.5) ? 1 : -1, r0 = w.rng.range(52, 104), sp = w.rng.range(1.7, 2.5), ph = w.rng.angle();
    let a = w.rng.angle();
    while (true) {
      const end = clock(e) + w.rng.range(2.6, 5);
      e.setAnim('fly');
      while (clock(e) < end || Math.abs(e.x - w.player.x) > 440 || Math.abs(e.y - w.player.y) > 255 || !w.mayStrike(e, 1.2)) {
        const l = RULE_STATE.get(w)?.lamp, t = clock(e);
        if (!l) {
          yield;
          continue;
        }
        const d = dist(e.x, e.y, l.x, l.y);
        a = d < 190 ? a + way * sp * w.dt : Math.atan2(e.y - l.y, e.x - l.x);
        const r = r0 + Math.sin(t * 2.3 + ph) * 18, tx = l.x + Math.cos(a) * r, ty = l.y + Math.sin(a) * r * 0.86, dx = tx - e.x, dy = ty - e.y, q = Math.hypot(dx, dy) || 1, v = Math.min(240, q * 5);
        const k = Math.min(1, 7 * w.dt);
        e.vx += ((dx / q) * v - e.vx) * k;
        e.vy += ((dy / q) * v - e.vy) * k;
        e.face = Math.atan2(e.vy, e.vx);
        yield;
      }
      stop(e);
      e.setAnim('puff');
      for (const t = clock(e) + 0.55; clock(e) < t; ) {
        facePlayer(e, w);
        yield;
      }
      const p = w.toPlayer(e);
      if (!e.strung) fan(w, e, Math.atan2(p.y, p.x), 3, 0.45, 200, 'dust', 8);
      yield* wait(e, 0.5);
    }
  },
};
const mothNight = rule('moth-night', 'Moth Night', 'Moths, and one lamp. They will not leave it alone, so draw your loops round that.', [0, 2], 1.1, 1, (w, spec, st, rng) => {
  w.defs = new Map(w.defs).set(lampMoth.id, lampMoth);
  everyTear(spec, (t) => {
    const elite = t.burst.filter((q) => q.startsWith('*'));
    t.burst = [...elite, ...Array.from({ length: 6 }, () => lampMoth.id)];
    t.brood = [lampMoth.id];
    t.cap = 9;
    t.gust = 4;
    t.every = 3.6;
    t.strain = Math.round((t.strain ?? 100) * 0.9);
  });
  w.n['dark'] = 0.6;
  scenery(w, theDark, 0, 1e5);
  // Somebody is carrying it about, looking for something.
  const cells = w.arena.floorCells().filter((c) => w.arena.isFloor(c.cx - 1, c.cy) || w.arena.isFloor(c.cx, c.cy - 1)), inner = cells.filter((c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => w.arena.isFloor(c.cx + i!, c.cy + j!)));
  const walk = inner.length >= 2 ? inner : cells;
  // Where she can see it from where she drops in.
  const at = [...walk].sort((a, b) => Math.abs(dist(a.x, a.y, spec.start.x, spec.start.y) - 235) - Math.abs(dist(b.x, b.y, spec.start.x, spec.start.y) - 235))[0]!, prop = scenery(w, lamp, at.x, at.y), l = (st.lamp = { x: at.x, y: at.y, prop });
  let to: { x: number; y: number } = at, rest = 3, v = 0;
  return {
    // One sort of thing, so everything matches; see Spring Clean.
    stats: (s) => {
      s.buttonGain *= 0.9;
    },
    tick: (_w, dt) => {
      rest -= dt;
      const d = dist(l.x, l.y, to.x, to.y);
      if (d < 6 && rest <= 0) {
        to = rng.pick(walk);
        rest = rng.range(2.5, 4.5);
      }
      v += ((d > 6 ? Math.min(58, d * 1.6) : 0) - v) * Math.min(1, dt * 2);
      if (d > 1) {
        l.x += ((to.x - l.x) / d) * v * dt;
        l.y += ((to.y - l.y) / d) * v * dt;
      }
      prop.px = prop.x;
      prop.py = prop.y;
      prop.x = l.x;
      prop.y = l.y;
    },
  };
});

// ------------------------------------------------------------------ somebody's sleeping

export const sleeper: PropDef = { id: 'sleeper', name: 'Somebody Large', lead: true, about: 'One pull as big as the number on her tag, and she is awake.', r: 40, solid: false, fixed: true, weight: 1, mass: 1e6 };
export const paw: PropDef = { id: 'paw', r: 40, solid: false, fixed: true, weight: 1, mass: 1e6 };
export const PAW_R = 108;
const somebodysSleeping = rule('somebodys-sleeping', 'Somebody\'s Sleeping', 'Somebody very large is asleep on this bit. Keep your pulls small, or be elsewhere when the paw comes down.', [0, 1, 2, 3], 1, 1.5, (w, spec, st, rng) => {
  everyTear(spec, (t) => {
    t.strain = Math.round((t.strain ?? 100) * 0.72);
  });
  const mean = spec.tears.reduce((a, t) => a + (t.strain ?? 100), 0) / spec.tears.length, step = mean < 120 ? 5 : mean < 300 ? 10 : 25;
  // On the top edge of the cloth, wherever there is a straight bit of it.
  const top = w.arena.floorCells().filter((c) => !w.arena.isFloor(c.cx, c.cy - 1)), far = top.sort((a, b) => a.cy - b.cy || Math.min(...spec.tears.map((t) => dist(t.x, t.y, b.x, b.y))) - Math.min(...spec.tears.map((t) => dist(t.x, t.y, a.x, a.y))))[0]!;
  const s: Sleeper = (st.sleeper = { x: far.x, y: far.y - 80, flip: far.x > 0 ? -1 : 1, limit: Math.max(15, Math.round((mean * 0.6) / step) * step), awake: 0, ear: 0, paws: [] });
  scenery(w, sleeper, s.x, s.y);
  // Put down where the first thing there is to see is who else is here.
  let px = spec.start.x, py = spec.start.y, best = -Infinity;
  for (const c of w.arena.floorCells()) for (let i = 0; i < 5; i++) {
    const x = c.x + rng.spread(60), y = c.y + rng.spread(60);
    if (!w.arena.inside(x, y, 30) || y < s.y + 190) continue;
    let v = rng.next() * 25 - Math.abs(dist(x, y, s.x, s.y + 60) - 270);
    spec.tears.slice(0, 2).forEach((t) => (v += Math.min(0, dist(x, y, t.x, t.y) - 180) * 2));
    for (const q of w.props) if (q.def.solid) v += Math.min(0, dist(x, y, q.x, q.y) - q.r - 30) * 6;
    if (v > best) {
      best = v;
      px = x;
      py = y;
    }
  }
  w.player.x = w.player.px = px;
  w.player.y = w.player.py = py;
  let next: { x: number; y: number; at: number; chase: boolean }[] = [], sore = 0, snore = 0.4;
  /** How far inside her something is: her head, or the long side of her. */
  const under = (x: number, y: number, r: number): { x: number; y: number } | null => {
    for (const [cx, cy, a, b] of [[s.x, s.y - 8, 124, 78], [s.x + 178 * s.flip, s.y - 46, 176, 96]] as const) {
      const dx = (x - cx) / (a + r), dy = (y - cy) / (b + r), d = Math.hypot(dx, dy);
      if (d < 1) return { x: cx + (dx / Math.max(d, 0.05)) * (a + r), y: cy + (Math.max(dy, 0.05) / Math.max(d, 0.05)) * (b + r) };
    }
    return null;
  };
  const swat = (x: number, y: number, power: number): void => {
    const q = w.arena.resolve(x, y, 20), px = q.x, py = q.y, lead = 1.05, rec = { x: px, y: py, t: 0, lead, hit: false };
    w.chalkCircle(-7, px, py, PAW_R, lead);
    s.paws.push(rec);
    const prop = scenery(w, paw, px, py + 60);
    prop.n['lead'] = lead;
    prop.n['flip'] = s.flip * (s.paws.length > 1 ? -1 : 1);
    w.after(lead, () => {
      rec.hit = true;
      if (w.cleared) return;
      w.emit({ e: 'strike', x: px, y: py, kind: 'slam', r: PAW_R });
      sfx(w, 'slam', px, py);
      w.areaDamage(px, py, PAW_R, power, 'blast', 0, 420);
      for (const t of w.tears) if (t.open && !t.dead && !t.mending && dist(t.x, t.y, px, py) < PAW_R) ease(w, t, power * 0.4);
      if (dist(w.player.x, w.player.y, px, py) < PAW_R) w.hurt(1, px, py);
    });
    w.after(lead + 0.75, () => {
      prop.dead = true;
      s.paws = s.paws.filter((r) => r !== rec);
    });
  };
  return {
    stats: (q) => {
      q.bite *= 0.4;
    },
    pull: (_w, c, th) => {
      // Hers, and not some old thread letting go by itself. The number is the one she can read off the needle.
      if (th !== w.thread || w.cleared) return;
      const said = c.tear ? c.tear.dmg : c.total;
      if (said < s.limit) {
        // Close enough to twitch an ear.
        if (said > s.limit * 0.7) s.ear = 1;
        return;
      }
      s.awake = 1;
      const loud = said / s.limit;
      sfx(w, 'purr', s.x, s.y, 0.5);
      // One where the noise was, and then at whatever is moving.
      next.push({ x: c.ax, y: c.ay, at: w.t + 0.5, chase: false }, { x: 0, y: 0, at: w.t + 1.75, chase: true });
      if (loud > 2) next.push({ x: 0, y: 0, at: w.t + 2.9, chase: true });
      next = next.slice(-5);
      s.ear = 1;
      w.n['swat'] = Math.max(w.n['swat'] ?? 0, c.total * 0.55);
    },
    lungeEnd: () => {
      // Nobody has ever got away with this.
      const z = w.thread.strokes[w.thread.strokes.length - 1];
      if (!z || w.cleared || w.t < sore || ![0.25, 0.5, 0.75, 1].some((u) => under(lerp(z.x0, z.x1, u), lerp(z.y0, z.y1, u), -14))) return;
      sore = w.t + 3;
      s.awake = s.ear = 1;
      sfx(w, 'purr', s.x, s.y, 1);
      next.push({ x: 0, y: 0, at: w.t + 0.35, chase: true });
      w.n['swat'] = Math.max(w.n['swat'] ?? 0, s.limit * 0.6);
    },
    tick: (_w, dt) => {
      s.ear = Math.max(0, s.ear - dt * 0.8);
      if (w.t > snore && s.awake < 0.2 && !w.cleared) {
        snore = w.t + 6;
        sfx(w, 'purr', s.x, s.y, 0.4);
      }
      for (const e of w.enemies) if (loose(e) && !e.fixed) {
        const q = under(e.x, e.y, e.r * 0.5);
        if (q) {
          e.x = lerp(e.x, q.x, 0.2);
          e.y = lerp(e.y, q.y, 0.2);
        }
      }
      if (w.player.state === 'free') {
        const q = under(w.player.x, w.player.y, 8);
        if (q) {
          w.player.x = lerp(w.player.x, q.x, 0.3);
          w.player.y = lerp(w.player.y, q.y, 0.3);
        }
      }
      if (!next.length && !s.paws.length) s.awake = Math.max(0, s.awake - dt * 0.7);
      if (w.cleared) next = [];
      for (const q of next.filter((r) => r.at <= w.t)) {
        const p = w.player;
        swat(q.chase ? p.x + p.vx * 0.2 : q.x, q.chase ? p.y + p.vy * 0.2 : q.y, w.n['swat'] ?? 20);
      }
      next = next.filter((r) => r.at > w.t);
      if (!next.length) w.n['swat'] = 0;
    },
  };
});

// ------------------------------------------------------------------ lights out

/** What the dark is made of: see RULE_ART. Carried by a thing that stands in front of everybody. */
export const theDark: PropDef = { id: 'the-dark', r: 1, solid: false, fixed: true, weight: 0, mass: 1e6 };
/** How far her own light goes, which is how close they have to be to see her by it. */
export const SEE = 118;
/** How far a knot carries, and how long it takes to get there. */
export const ECHO = { far: 940, dur: 1.3 };
export const echoAt = (t: number): number => ECHO.far * (1 - (1 - clamp01(t / ECHO.dur)) ** 1.7);
const lightsOut = rule('lights-out', 'Lights Out', 'The lamp has gone. When a knot lands you see where they all are, and they all come to see what it was.', [0, 1, 2, 3], 1, 1.5, (w, spec, st, rng) => {
  const minds = (st.minds = new Map<Enemy, Mind>());
  scenery(w, theDark, 0, 1e5);
  let out = false, fooled = false;
  // In the dark a creature acts on where it believes you are. Whatever it does to the doll it has imagined, it cannot hurt the real one.
  const hurt = w.hurt.bind(w), seen = new WeakSet<object>();
  w.hurt = (n, x, y): boolean => !fooled && hurt(n, x, y);
  const fool = (e: Enemy, inner: Brain): Brain => (function* (): Brain {
    while (true) {
      const m = minds.get(e), p = w.player;
      let over: boolean;
      if (!m || m.sure === 2 || e.strung || w.cleared) over = inner.next().done === true;
      else {
        const { x, y, px, py, vx, vy, kx, ky, state } = p;
        p.x = p.px = m.x;
        p.y = p.py = m.y;
        p.vx = p.vy = 0;
        fooled = true;
        try {
          over = inner.next().done === true;
        } finally {
          fooled = false;
          Object.assign(p, { x, y, px, py, vx, vy, kx, ky, state });
        }
      }
      if (over) return;
      yield;
    }
  })();
  void spec;
  return {
    knot: (_w, c) => void w.hazard({ kind: 'echo', x: c.ax, y: c.ay, r: 0, dur: ECHO.dur + 0.5, dmg: 0 }),
    tick: () => {
      const p = w.player;
      // On, just long enough to see where everything was. It goes, comes back, thinks about it, and goes.
      const lit = w.t < 0.55 || (w.t > 0.63 && w.t < 0.78);
      if (!lit && !out && w.t > 0.78) {
        out = true;
        sfx(w, 'arc', 0, 0, 1.4);
      }
      // Every tear shut lets a little of the room back in.
      w.n['dark'] = w.cleared || lit ? 0 : 1 - clamp01(w.tearsShut / Math.max(1, w.tearTotal)) * 0.4;
      const calls = w.hazards.filter((h) => h.kind === 'echo' && !h.dead);
      for (const e of minds.keys()) if (e.dead) minds.delete(e);
      for (const e of w.enemies) {
        if (e.dead) continue;
        let m = minds.get(e);
        if (!m) minds.set(e, (m = { x: e.x + rng.spread(140), y: e.y + rng.spread(140), until: 0, sure: 0, heard: 0 }));
        if (e.brain && !seen.has(e.brain)) seen.add((e.brain = fool(e, e.brain)));
        // It reaches them when it reaches them, and they come to where it was.
        for (const h of calls) if (h.id > m.heard && dist(e.x, e.y, h.x, h.y) < echoAt(h.t)) {
          m.heard = h.id;
          m.x = h.x + rng.spread(46);
          m.y = h.y + rng.spread(46);
          m.until = w.t + 4.5;
          m.sure = 1;
        }
        if (dist(e.x, e.y, p.x, p.y) < SEE + e.r) {
          m.x = p.x;
          m.y = p.y;
          m.until = w.t + 0.9;
          m.sure = 2;
        } else if (w.t > m.until || (m.sure !== 2 && dist(e.x, e.y, m.x, m.y) < 24)) {
          // Nobody there. Feel about.
          const a = rng.angle(), r = rng.range(90, 230), q = w.arena.resolve(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 24);
          m.x = q.x;
          m.y = q.y;
          m.until = w.t + rng.range(1.6, 3);
          m.sure = 0;
        }
      }
    },
  };
});

// ------------------------------------------------------------------ the looking-glass

const lookingGlass = rule('looking-glass', 'Looking-Glass', 'Whatever you sew on this side of the glass is sewn on the other side as well.', [2], 1.7, 1.15, (w, spec, st) => {
  const a = w.arena, same = (f: (i: number, j: number) => [number, number]): boolean => {
    for (let j = 0; j < a.rows; j++) for (let i = 0; i < a.cols; i++) if (a.isFloor(i, j) !== a.isFloor(...f(i, j))) return false;
    return true;
  };
  const ax: Glass['ax'] = same((i, j) => [a.cols - 1 - i, j]) || !same((i, j) => [a.cols - 1 - i, a.rows - 1 - j]) ? 'x' : 'turn', M = (x: number, y: number): [number, number] => (ax === 'x' ? [-x, y] : [-x, -y]);
  const g: Glass = (st.glass = { ax, th: new Thread(), x: 0, y: 0, aim: 0, lunge: 0 });
  // Tears come in pairs, one either side: what laces this one laces that one. Both have to be on the cloth.
  const rng = new Rng(spec.seed).fork('glass'), put: { x: number; y: number }[] = [];
  for (let i = 0; i + 1 < spec.tears.length; i += 2) {
    const t = spec.tears[i]!, half = (t.eyelets * EYELET_GAP + 24) / 2;
    let best: { x: number; y: number; ang: number } | null = null, bs = -Infinity;
    for (let k = 0; k < 260; k++) {
      const c = rng.pick(w.arena.floorCells()), x = k ? c.x + rng.spread(80) : t.x, y = k ? c.y + rng.spread(80) : t.y, ang = k ? rng.pick([t.ang, 0.3, -0.3, Math.PI / 2, 1.1, -1.1]) : t.ang;
      const [mx, my] = M(x, y), ma = ax === 'x' ? Math.PI - ang : ang;
      if (ax === 'x' ? Math.abs(x) < 118 : Math.hypot(x, y) < 130) continue;
      if (![[x, y, ang], [mx, my, ma]].every(([u, v, q]) => onCloth(w, u! - Math.cos(q!) * half, v! - Math.sin(q!) * half, u! + Math.cos(q!) * half, v! + Math.sin(q!) * half, 30))) continue;
      let v = rng.next() * 30 - dist(x, y, t.x, t.y) * 0.12 + (k ? 0 : 40);
      for (const q of [[x, y], [mx, my]] as const) {
        v += Math.min(0, dist(q[0], q[1], spec.start.x, spec.start.y) - 180);
        for (const o of put) v += Math.min(0, dist(q[0], q[1], o.x, o.y) - 230) * 2;
        for (const o of w.props) if (o.def.solid) v += Math.min(0, dist(q[0], q[1], o.x, o.y) - 84) * 1.5;
      }
      if (v > bs) {
        bs = v;
        best = { x, y, ang };
      }
    }
    if (!best) continue;
    Object.assign(t, best);
    const [mx, my] = M(t.x, t.y);
    put.push(best, { x: mx, y: my });
    spec.tears[i + 1] = { ...spec.tears[i + 1]!, x: mx, y: my, ang: ax === 'x' ? Math.PI - t.ang : t.ang, eyelets: t.eyelets, opensAt: 0, strain: Math.round((spec.tears[i + 1]!.strain ?? 100) * 0.8) };
  }
  spec.concurrency = Math.max(2, spec.concurrency);
  w.hazard({ kind: 'glass', x: 0, y: 0, dur: Infinity, dmg: 0 });
  const ghost = { th: g.th, t: 1e9, kind: 'glass' };
  w.ghosts.push(ghost);
  let mine = w.thread, done = 0;
  const let_go = (th: Thread): void => {
    for (const b of th.beads) {
      b.ent.strung = 0;
      if (b.ent.etype === 'enemy') (b.ent as Enemy).n['free'] = w.t + 0.5;
      else if (b.ent.etype === 'shot') w.endShot(b.ent as import('../sim/ents.ts').Shot);
    }
  };
  const fresh = (): void => {
    g.th = ghost.th = new Thread();
    ghost.t = 1e9;
    if (!w.ghosts.includes(ghost)) w.ghosts.push(ghost);
    done = 0;
  };
  /** The other needle goes where this one went. */
  const copy = (x0: number, y0: number, x1: number, y1: number): void => {
    const th = g.th, st2 = w.stats, [sx, sy] = M(x0, y0), [ex, ey] = M(x1, y1), L = dist(sx, sy, ex, ey);
    if (L < 20) return;
    const c = (ex - sx) / L, s = (ey - sy) / L;
    if (th.strokes.length >= st2.spool) let_go2(th.drop(th.strokes.length - st2.spool + 1, w.levels));
    th.begin(sx, sy, w.t);
    const k = th.strokes.length - 1, z = th.strokes[k]!;
    const hang = (e: Enemy | Prop | import('../sim/ents.ts').Shot, how: 'snagged' | 'ringed', u: number): void => {
      th.beads.push({ ent: e, how, k, u, hx: e.x, hy: e.y, t: w.t });
      e.strung = 1;
      if (e.etype === 'enemy') e.stun = Math.max(e.stun, 0.35);
      w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
    };
    for (const l of th.extend(sx, sy, ex, ey)) for (const e of w.enemies) if (loose(e) && pointInPolygon(e.x, e.y, l.poly)) hang(e, 'ringed', L);
    const under = (e: { x: number; y: number; r: number }): boolean => segCircle(sx, sy, ex + c * 24, ey + s * 24, e.x, e.y, e.r + st2.pierceRadius) >= 0;
    // It draws over there by the same rule as over here: through anything at all, caught already or not.
    if (w.enemies.some((e) => e.strung && !e.dead && under(e)) || w.props.some((e) => e.strung && !e.dead && under(e))) z.loaded = true;
    const bodies = [...w.enemies.filter((e) => loose(e) || e.toss), ...w.props.filter((p) => !p.yank && !p.dead && !p.def.hard && !p.def.pin && !p.strung), ...w.shots.filter((q) => !q.dead && !q.solid && !q.yank && !q.strung)];
    for (const e of bodies) {
      if (e.strung || !under(e)) continue;
      if (e.etype === 'enemy' && (e.def.guard?.(e, w, c, s) ?? 'ok') !== 'ok') continue;
      const u = (e.x - sx) * c + (e.y - sy) * s;
      th.touch(e, u, 0, 0);
      hang(e, 'snagged', u);
      if (e.etype === 'shot') {
        e.vx = e.vy = 0;
        continue;
      }
      z.loaded = true;
      z.hits++;
    }
    for (const t of w.tears) {
      if (!t.open || t.dead || t.mending) continue;
      const hx = t.dx * (t.len / 2 + 6), hy = t.dy * (t.len / 2 + 6), h = segIntersect(sx, sy, ex + c * 24, ey + s * 24, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
      if (!h) continue;
      z.loaded = true;
      const x = sx + (ex + c * 24 - sx) * h.t, y = sy + (ey + s * 24 - sy) * h.t;
      let bi = -1, bd = 40 * 40;
      for (let i = 0; i < t.eyelets.length; i++) {
        if (t.eyelets[i]) continue;
        const q = t.eyeletPos(i), d = dist2(x, y, q.x, q.y);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      const q = bi >= 0 ? t.eyeletPos(bi) : { x, y }, u = (q.x - sx) * c + (q.y - sy) * s;
      th.touch(t, u, q.x - t.x, q.y - t.y);
      if (bi < 0) continue;
      th.laces.push({ tear: t, eyelet: bi, k, u });
      w.emit({ e: 'stitch', x: q.x, y: q.y, tear: t, have: th.lacedOf(t), need: t.eyelets.length });
    }
    th.drawing = false;
    th.sort();
    th.read(w.levels);
  };
  const let_go2 = (beads: readonly { ent: { strung: number; etype: string } }[]): void => {
    for (const b of beads) b.ent.strung = 0;
  };
  return {
    lungeEnd: () => {
      const th = w.thread, z = th.strokes[th.strokes.length - 1];
      if (z) copy(z.x0, z.y0, z.x1, z.y1);
    },
    tick: () => {
      const p = w.player;
      [g.x, g.y] = M(p.x, p.y);
      g.aim = p.aim;
      if (w.thread !== mine) {
        if (w.fallen?.th === mine) {
          // Dropped here, dropped there. It waits.
        } else if (mine.empty || w.fallen) {
          mine = w.thread;
        } else {
          // Pulled: so is the other.
          mine = w.thread;
          if (g.th.beads.length) ghost.t = 0;
          else fresh();
        }
      }
      if (!w.ghosts.includes(ghost)) fresh();
      // The live thread is what lights an eyelet; so is the one in the glass.
      for (const l of g.th.laces) if (!l.tear.dead && !l.tear.mending) l.tear.eyelets[l.eyelet] = 1;
      if (w.cleared && g.th.beads.length) {
        let_go(g.th);
        fresh();
      }
      void done;
    },
    snap: (_w, _lost, cause) => {
      if (cause !== 'hit') return;
      let_go(g.th);
      fresh();
      mine = w.thread;
    },
  };
});

// ------------------------------------------------------------------ the list

export const RULE_DEFS: RuleDef[] = [
  dotToDot, mothNight, springClean, heavyWeather, tugOfWar, lookingGlass, twins, heirloomChina, looseThreads, patience, somebodysSleeping, lightsOut,
];
void (null as unknown as Hazard);
