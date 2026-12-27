// What Nell answered last night, as Pocket finds it on the way up tonight.
//
// Six climbs lie between the first sunrise and the last fight, and every one of them is a night of a correspondence. Whatever was
// said on the last square has come down into the quilt by the next evening: needle holes where the stitches were, her pins in rows
// where she stopped to look, one square in every part that she could not bring herself to unpick, a whole row crossed out, a needle
// left standing in something she had begun, and at last her shadow. Each is one line over the map, one mark on it (view/mapview.ts),
// and one change to what a thread can do in a room. None of them is explained anywhere, and none of them should be.
//
// `run.letter` says which it is: how many words had been sewn at the top when she set out. It is only there on a night of the story.
//
// And afterwards. She leaves it out in the evenings with the needle threaded, and she knows perfectly well who for; so on most nights
// there is something of hers in it again, by way of a joke, or a hand. (`afterwards`, below.)
import type { World } from '../sim/world.ts';
import type { Enemy, Prop, PropDef, Tear } from '../sim/ents.ts';
import type { Hazard } from '../sim/types.ts';
import type { Fabric, RunState, Square } from '../run/types.ts';
import type { QuiltSource } from '../run/quilt.ts';
import type { RoomSpec } from '../run/rooms.ts';
import type { RuleDef } from './biomes/types.ts';
import { BANDS, BAND_ROWS, bandOf } from '../run/quilt.ts';
import { Rng } from '../core/rng.ts';
import { clamp, dist, dist2, segDist2, segIntersect, segT, smoothstep } from '../core/math.ts';
import { pearl } from './props.ts';

export interface Letter {
  id: string;
  /** Said over the map, the first time she sees it. */
  map: string;
  /** ...and the first time afterwards, when it is done on purpose. */
  after?: string;
  /** In her pockets, for whoever wants to read it again. Nothing where there is nothing to know. */
  name?: string;
  about?: string;
  /** What has been done to the quilt before she gets there. `last` is the newest one she got to the top of. */
  quilt?: (run: RunState, last: Kept | null, src: QuiltSource) => void;
  /** What has been left in an ordinary square. */
  room?: (w: World, spec: RoomSpec) => void;
}
/** As much of a finished quilt as is needed to leave some of it in. */
export interface Kept {
  squares: readonly { c: number; r: number; f: string; p: string | null; m: string; s: number[] | null }[];
}

// ------------------------------------------------------------------ her pins

/** Blue glass heads, in rows: she has been over it a line at a time. */
export const herPin: PropDef = { ...pearl, id: 'herpin', name: 'Her Pin', about: 'She stopped here. Your thread turns round it, and a lunge comes back.', lead: true };
export const PIN_GAP = 128;

const pinned = (w: World, spec: RoomSpec): void => {
  const a = w.arena, rows: { x: number; y: number }[][] = [], n = Math.round(a.h / 160);
  const clear = (x: number, y: number): boolean => a.inside(x, y, 26) && dist(x, y, spec.start.x, spec.start.y) > 58
    && spec.tears.every((t) => {
      const h = t.eyelets * 23 + 12, c = Math.cos(t.ang) * h, s = Math.sin(t.ang) * h;
      return segDist2(x, y, t.x - c, t.y - s, t.x + c, t.y + s) > 44 * 44;
    }) && w.props.every((q) => dist(x, y, q.x, q.y) > q.r + (q.def.solid ? 34 : 46)) && spec.furniture.every((q) => dist(x, y, q.x, q.y) > 74);
  // Between one line of the weave and the next, which is where the tears are not.
  for (let j = 1; j < Math.max(2, n); j++) {
    // (A little below the line itself, so that the heads of them are on it.)
    const y = a.y0 + (a.h * j) / Math.max(2, n) + 9, row: { x: number; y: number }[] = [], off = (j % 2) * PIN_GAP * 0.5;
    for (let x = a.x0 + 48 + off; x < a.x0 + a.w - 30; x += PIN_GAP) if (clear(x, y)) row.push({ x, y });
    rows.push(row);
  }
  // Two lines of it are enough to follow.
  for (const row of rows.sort((p, q) => q.length - p.length).slice(0, 2)) for (const q of row) w.addProp(herPin, q.x, q.y);
};

// ------------------------------------------------------------------ left in

/** One in every part, from the quilt that was finished: in the middle, where it is a way up, and never at the top of a part, where it would open the seam by itself. */
const leftIn = (run: RunState, last: Kept | null, src: QuiltSource): void => {
  const rng = new Rng(run.seed).fork('letter'), kept: Square[] = [];
  for (let b = 0; b < BANDS; b++) {
    const mine = run.squares.filter((q) => bandOf(q.r) === b && q.r % BAND_ROWS < BAND_ROWS - 1);
    const old = (last?.squares ?? []).filter((q) => bandOf(q.r) === b && q.r % BAND_ROWS < BAND_ROWS - 1 && q.p !== null && !kept.some((k) => k.patch === q.p));
    const own = old.filter((q) => run.cloths.includes(q.f as Fabric)), pool = own.length ? own : old;
    const o = pool.length ? rng.pick(pool) : null, q = o ? mine.find((k) => k.c === o.c && k.r === o.r) : rng.pick(mine.filter((k) => k.patch !== null && k.type === 'patch'));
    if (!q) continue;
    if (o) {
      // Whatever there was to be here tonight, tea or a stall or something lying about, is next door instead.
      const next = q.type === 'patch' ? [] : run.squares.filter((k) => k !== q && bandOf(k.r) === b && k.r % BAND_ROWS > 0 && k.type === 'patch'), to = next.length ? rng.pick(next) : null;
      if (to) Object.assign(to, { type: q.type, rule: q.rule, patch: q.patch, fabric: q.fabric });
      // And nobody remembers the same thing twice in one night.
      const twin = run.squares.find((k) => k !== q && k.memory === o.m);
      if (twin) twin.memory = q.memory;
      Object.assign(q, { fabric: o.f as Fabric, patch: o.p, memory: o.m, stitch: o.s });
    }
    q.type = 'patch';
    q.rule = '';
    q.state = 'mended';
    q.left = true;
    kept.push(q);
  }
  // Nothing on offer that she has already got; and nothing twice, if there is enough of that cloth to go round.
  const has = (id: string | null): boolean => kept.some((k) => k.patch === id);
  for (const q of run.squares) if (q.state !== 'mended' && has(q.patch)) for (let i = 0; i < 60; i++) {
    const id = src.patch(rng, q.fabric, bandOf(q.r), q.type === 'snarl', q.r);
    if (id === null) break;
    if (has(id) || (i < 24 && run.squares.some((o) => o.patch === id))) continue;
    q.patch = id;
    break;
  }
};

// ------------------------------------------------------------------ crossed out

/** One of her stitches across the floor. `gone` is when the needle went through it. */
export interface Bar { x0: number; y0: number; x1: number; y1: number; gone: number }
export const BARS = new WeakMap<World, Bar[]>();
const BAR = 58, GAP = 13;

/** Winding up, or on its way: chalk is a promise, and her stitches do not break those either. */
const committed = (w: World, e: Enemy): boolean => e.vx * e.vx + e.vy * e.vy > (e.def.speed * 1.5) ** 2 || w.chalks.some((c) => c.owner === e.id);

export const crossedOut: RuleDef = {
  id: 'crossed', name: 'Crossed Out', text: 'Nothing walks over her stitches, and nor do you. Go through one and it comes undone.', bands: [], weight: 0, pay: 1.4,
  start: (w, spec) => {
    const a = w.arena, bars: Bar[] = [], m = 26, X0 = a.x0 + m, X1 = a.x0 + a.w - m, Y0 = a.y0 + m, Y1 = a.y0 + a.h - m;
    for (const [x0, y0, x1, y1] of [[X0, Y0, X1, Y1], [X1, Y0, X0, Y1]] as const) {
      // Counted out from the middle, so that the two of them cross on the cloth between stitches and not on top of one.
      const L = dist(x0, y0, x1, y1), dx = (x1 - x0) / L, dy = (y1 - y0) / L, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      for (const sd of [-1, 1]) for (let u = GAP * 0.5; u + BAR * 0.6 < L / 2; u += BAR + GAP) {
        const v = Math.min(L / 2, u + BAR), b: Bar = { x0: mx + dx * u * sd, y0: my + dy * u * sd, x1: mx + dx * v * sd, y1: my + dy * v * sd, gone: -1 };
        if (!a.inside((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 4) && !a.inside(b.x0, b.y0, 4) && !a.inside(b.x1, b.y1, 4)) continue;
        // She did not sew it over anybody's feet.
        if (segDist2(spec.start.x, spec.start.y, b.x0, b.y0, b.x1, b.y1) < 34 * 34) continue;
        bars.push(b);
      }
    }
    BARS.set(w, bars);
    w.hazard({ kind: 'bars', x: 0, y: 0, dur: Infinity, dmg: 0 } as Partial<Hazard> & { kind: string; x: number; y: number; dur: number });
    /** Out of the way of it, on the side it came from. */
    const hold = (q: { x: number; y: number }, px: number, py: number, r: number, b: Bar): boolean => {
      if (segDist2(q.x, q.y, b.x0, b.y0, b.x1, b.y1) >= r * r) return false;
      const k = segT(q.x, q.y, b.x0, b.y0, b.x1, b.y1), nx = -(b.y1 - b.y0), ny = b.x1 - b.x0, l = Math.hypot(nx, ny) || 1, cx = b.x0 + (b.x1 - b.x0) * k, cy = b.y0 + (b.y1 - b.y0) * k;
      const s = (px - b.x0) * nx + (py - b.y0) * ny >= 0 ? 1 : -1;
      q.x = cx + (nx / l) * s * r;
      q.y = cy + (ny / l) * s * r;
      return true;
    };
    const was = new WeakMap<Enemy, [number, number]>();
    w.hooks.push({
      tick: () => {
        const p = w.player, on = bars.filter((b) => b.gone < 0);
        if (!on.length || w.cleared) return;
        if (p.state === 'lunge') {
          for (const b of on) if (segIntersect(p.px, p.py, p.x + p.ldx * 10, p.y + p.ldy * 10, b.x0, b.y0, b.x1, b.y1)) {
            b.gone = w.t;
            const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2;
            w.emit({ e: 'sfx', id: 'snip', x, y, power: 0.7 });
            w.emit({ e: 'unstitch', x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });
          }
        } else if (p.state === 'free' && p.kx * p.kx + p.ky * p.ky < 180 * 180) for (const b of on) hold(p, p.px, p.py, 15, b);
        for (const e of w.enemies) {
          if (e.dead || e.strung || e.yank || e.hidden || e.boss || e.fixed || e.def.flying || e.emerge > 0 || e.toss || committed(w, e)) {
            was.delete(e);
            continue;
          }
          const q = was.get(e) ?? [e.x, e.y];
          for (const b of on) if (hold(e, q[0], q[1], e.r * 0.8 + 5, b)) break;
          was.set(e, [e.x, e.y]);
        }
      },
    });
  },
};

// ------------------------------------------------------------------ begun

/** What her thread adds to a pull, alongside Pocket's. */
export const HERS = 1.5;
/** How much of every tear she had already seen to. */
const DONE = 0.82;
export interface Begun { tear: Tear; /** Which end of it she started at. */ end: 1 | -1; needle: Prop | null; at: number }
export const BEGUN = new WeakMap<World, Begun[]>();
export const herNeedle: PropDef = {
  id: 'herneedle', name: 'Her Needle', about: 'Still in it. Go through it, and her thread comes with yours: the pull is worth half as much again.', lead: true, r: 15, solid: false, fixed: true, weight: 0, mass: 1e6, pin: true,
  onPierce: (p, w) => {
    if (w.thread.ply) return;
    w.thread.ply = Math.max(w.t, 0.001);
    p.dead = true;
    w.emit({ e: 'sfx', id: 'pierce_steel', x: p.x, y: p.y, power: 0.8 });
    w.emit({ e: 'sfx', id: 'pluck.c4', x: p.x, y: p.y, power: 0.9 });
    w.emit({ e: 'darn', x: p.x, y: p.y, r: 54 });
  },
};

const begun = (w: World): void => {
  const all: Begun[] = [];
  BEGUN.set(w, all);
  w.hazard({ kind: 'begun', x: 0, y: 0, dur: Infinity, dmg: 0 } as Partial<Hazard> & { kind: string; x: number; y: number; dur: number });
  /** Beyond the end of the tear, on the cloth, and not in the middle of the furniture. */
  const spot = (t: Tear, end: number): { x: number; y: number } => ({ x: t.x + t.dx * end * (t.len / 2 + 25), y: t.y + t.dy * end * (t.len / 2 + 25) });
  const free = (q: { x: number; y: number }): boolean => w.arena.inside(q.x, q.y, 20) && w.props.every((o) => o.dead || o.def.pin || dist(o.x, o.y, q.x, q.y) > o.r + 22);
  w.hooks.push({
    by: 'letter.needle',
    tick: () => {
      for (const t of w.tears) {
        if (!t.open || t.dead || all.some((q) => q.tear === t)) continue;
        t.maxStrain = Math.ceil(t.maxStrain * DONE);
        t.strain = Math.min(t.strain, t.maxStrain);
        all.push({ tear: t, end: free(spot(t, -1)) ? -1 : 1, needle: null, at: w.t + 0.35 });
      }
      for (const q of all) {
        if (q.needle?.dead) {
          q.needle = null;
          q.at = w.t + 1.1;
        }
        if (q.tear.dead || q.tear.mending || w.cleared) {
          if (q.needle) q.needle.dead = true;
          q.needle = null;
          continue;
        }
        // (Some tears walk about, and some open in a corner. Wherever it is, it can be got at.)
        const at = spot(q.tear, q.end), p = w.arena.inside(at.x, at.y, 18) ? at : w.freeSpot(at.x, at.y, 20);
        // There is only the one thread of hers. While it is on Pocket's needle, or lying where she dropped it, there is none in this one.
        if (!q.needle && !w.thread.ply && !w.fallen?.th.ply && w.t >= q.at) q.needle = w.addProp(herNeedle, p.x, p.y);
        if (q.needle) {
          q.needle.x = p.x;
          q.needle.y = p.y;
        }
      }
    },
    tally: (_w, t) => {
      if (t.thread.ply && t.beads > 0) t.final *= HERS;
    },
    pull: (_w, c, th) => {
      // For the picture: this one went taut in two colours.
      if (th.ply) w.n['hersPull'] = c.id;
    },
  });
};

// ------------------------------------------------------------------ her shadow

/** Somebody leaning over: where the middle of her head will be, how far short of that it still is, and how much of it has arrived. */
export interface Lean { x: number; y: number; off: number; k: number; t: number; /** 0 not there, 1 coming, 2 looking, 3 going */ phase: 0 | 1 | 2 | 3 }
export const LEAN = new WeakMap<World, Lean>();
/** The shape of it, as it is sewn (art/letters.ts), and how many times bigger than that it falls. */
export const HEAD = { rx: 28, ry: 33 }, BUN = { x: 5, y: 40, r: 15 }, SHADE = { x: 4.9, y: 4.3 };
const LOOK = { rest: 6.2, come: 0.85, stay: 2.6, go: 0.8, from: -430 };
/** Is this in it? Head, bun, neck and shoulders: what looks dark has to be what keeps still. */
export const inShade = (s: Lean, x: number, y: number): boolean => {
  if (s.k <= 0.05) return false;
  const u = (x - s.x) / SHADE.x, v = (y - s.y - s.off) / SHADE.y;
  if ((u / HEAD.rx) ** 2 + (v / HEAD.ry) ** 2 < 1 || (u - BUN.x) ** 2 + (v - BUN.y) ** 2 < BUN.r ** 2) return true;
  return v < -28 && Math.abs(u) < (v > -49 ? 14 : Math.min(90, 18 + (-49 - v) * 2.6));
};
export const herShadow: PropDef = { id: 'hershadow', r: 1, solid: false, fixed: true, weight: 0, mass: 1e6 };

/** Everything in a quilt knows what to do when somebody looks at it. */
const shadowed = (w: World, spec: RoomSpec): void => {
  // (With the lamp out there is nothing to throw one.)
  if (spec.rule === 'lights-out') return;
  const s: Lean = { x: 0, y: 0, off: LOOK.from, k: 0, t: -1.6, phase: 0 };
  LEAN.set(w, s);
  w.addProp(herShadow, 0, 1e5);
  const loose = (e: Enemy): boolean => !e.dead && !e.yank && !e.hidden && !e.boss && e.emerge <= 0;
  w.hooks.push({
    tick: (_w, dt) => {
      s.t += dt;
      if (s.phase === 0) {
        s.k = 0;
        if (s.t < LOOK.rest || w.cleared) return;
        // She looks where the most is going on.
        const on = w.enemies.filter((e) => loose(e) && !e.strung);
        if (on.length < 4) return;
        let best = on[0]!, n = 0;
        for (const e of on) {
          let k = 0;
          for (const o of on) if (dist2(e.x, e.y, o.x, o.y) < 190 * 190) k++;
          if (k > n) {
            n = k;
            best = e;
          }
        }
        s.x = clamp(best.x, w.arena.x0 + 130, w.arena.x0 + w.arena.w - 130);
        s.y = clamp(best.y, w.arena.y0 + 90, w.arena.y0 + w.arena.h - 90);
        s.phase = 1;
        s.t = 0;
        w.emit({ e: 'sfx', id: 'hush', x: s.x, y: s.y, power: 0.9 });
      } else if (s.phase === 1) {
        s.k = clamp(s.t / LOOK.come, 0, 1);
        if (s.t >= LOOK.come) [s.phase, s.t] = [2, 0];
      } else if (s.phase === 2) {
        s.k = 1;
        if (s.t >= LOOK.stay || w.cleared) [s.phase, s.t] = [3, 0];
      } else {
        s.k = 1 - clamp(s.t / LOOK.go, 0, 1);
        if (s.t >= LOOK.go) [s.phase, s.t] = [0, 0];
      }
      s.off = LOOK.from * (1 - smoothstep(0, 1, s.k));
      if (s.k < 0.05) return;
      let n = 0;
      for (const e of w.enemies) if (loose(e) && !e.strung && inShade(s, e.x, e.y) && !committed(w, e)) {
        e.stun = Math.max(e.stun, 0.14);
        e.n['still'] = w.t;
        n++;
      }
      if (n) w.n['still'] = w.t;
    },
  });
};

// ------------------------------------------------------------------ six nights

/** By how many words there were at the top when she set out. */
export const LETTERS: readonly Letter[] = [
  { id: 'holes', map: 'There are holes in it where your stitches were. Very small ones, and neat' },
  { id: 'pins', map: 'There are pins in it tonight, in rows. Somebody has been *reading* it', after: 'She has left her pins in it, in rows, where you can reach them', name: 'Her pins', about: 'She has been over it a line at a time. Your thread turns round every one of them, and a lunge comes back.', room: pinned },
  { id: 'left', map: 'She has left some of it in. One in every part, with a small question mark', name: 'Left in', about: 'Four squares of the last one you finished are still where you sewed them, and their patches are still working.', quilt: leftIn },
  {
    id: 'crossed', map: 'She has crossed out a whole row, in every part of it. Quite *firmly*', after: 'She has crossed out a row in every part of it. It was getting too easy', name: 'Crossed out', about: crossedOut.text,
    quilt: (run) => {
      for (const q of run.squares) if (q.r % BAND_ROWS === 1 && (q.type === 'patch' || q.type === 'snarl')) q.rule = crossedOut.id;
    },
  },
  { id: 'begun', map: 'She has begun on every one of these. And stopped; and left the needle in', after: 'She has begun on all of these, and left the needle in. On purpose, this time', name: 'Her needle', about: 'Standing at the end of every tear. Go through it and her thread comes with yours: the pull is worth half as much again.', room: begun },
  { id: 'shadow', map: 'Her light is still on. When she leans over, everything down here *plays dead*', after: 'She is leaning over to see how you are. They all *play dead*. She isn\'t fooled', name: 'Her shadow', about: 'Whatever it falls on keeps perfectly still until she has finished looking. Everything but you.', room: shadowed },
];
/** What there is of hers in a quilt once it is all said: something, two nights out of three. (Nothing is left in from last night, because there is nothing to leave it in: it has been sent.) */
export const afterwards = (seed: number): number | undefined => new Rng(seed).fork('afterwards').pick([1, 3, 4, 5, undefined, undefined]);
export const letterOf = (run: Pick<RunState, 'letter'>): Letter | undefined => (run.letter === undefined ? undefined : LETTERS[run.letter]);
