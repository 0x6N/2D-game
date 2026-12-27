// "THEN GO." Dressmaking shears. Two blades, one pivot.
//
// They are not after her. They are after the thread, because that is what they are for: show them some and they
// will come for it.
//   One    The pair, whole. Every long cut opens the cloth and lets four scraps go. Sew the cut shut, and nothing with an edge
//          gets past the place again.
//   Two    Unscrewed. The second blade does everything the first one does, one beat later. The first only scores the
//          line; the second opens it. Go down it after them and you are the third voice in the round. One thread through both
//          of them, pulled, is all a screw ever was.
//   Three  Nobody says anything. They cut out a coat, on the fold: whatever is cut on this side is cut on that side too.
//          Sewing works the same way. Hitting them makes no difference now, except to the cloth.
//
// The words have not changed in twenty years. Some nights the weight is on another one:
//   *Then*   First one thing, and then the next. They go for the first line she laid, wherever that is, and through whatever comes after it; and they
//            will always let her cross. So it matters what order she crosses in. Nearest first, each has to be cut by itself, and three in one go
//            is more than they can chew. The second blade comes up behind, and nobody has told it.
//            At the end of it they do one seam at a time; and a seam with three stitches across it, in the right order, does not get cut.
//   *go*     And they come too, a beat behind, along every line she lays. They can go. They cannot stop: so it matters what there is just past the place
//            where she did. A cut that is still open; the edge of the quilt; the other blade.
//            At the end of it they wait for her to go first, and come along on both sides of the fold; and just past the middle there is only themselves.
import type { BossDef } from '../biomes/types.ts';
import { EYELET_GAP, type Enemy, type EnemyDef, type Guard, type Prop, type PropDef, Tear } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Brain, Chalk, Hazard } from '../../sim/types.ts';
import type { Cinch } from '../../sim/cinch.ts';
import { Thread } from '../../sim/thread.ts';
import type { Hooks } from '../../sim/hooks.ts';
import { clock, go, stop, wait } from '../../sim/brain.ts';
import type { Stroke } from '../../sim/patterns.ts';
import { TAU, angleDiff, clamp, dist, lerp, lerpAngle, segDist2, segIntersect, smoothstep } from '../../core/math.ts';
import { strainAt } from '../../run/rooms.ts';
import type { FloorPalette } from '../../art/floors.ts';
import type { Emb, Print, Weave } from '../../art/emb.ts';
import type { Mood } from '../../gfx/renderer.ts';

/** From the middle of the body to the points: the pair, and one blade. */
const REACH = 96, POINT = 74;
/** How much of the bar is left when they unscrew, when they start answering in contrary motion, and when they stop talking. */
const PART = 0.73, CONTRARY = 0.53, HUSH = 0.35;
/** What sewing up one of its cuts takes off it; and what it does when there is something better to be done, leaning on "then" or on "go". */
const MEND = [0.03, 0.02, 0.01] as const;
/** Steel goes blunt on other people's stitches. An act that drags costs them more for every mend: seconds before that starts (whole, unscrewed), and how long until it is double. */
const KEEN = [30, 35] as const, BLUNT = 30;
/** How much more that can get to be. Leaning on a word they do not mind so much to begin with, and there is hardly an end to it. */
const DULL = [1.5, 6, 6] as const;
/** How many cuts may lie open before the cloth closes over the oldest by itself: with the pair, and with the two of them. */
const OPEN = 4, OPEN2 = 6;
/** How wide a cut is: the pair of them, running open; the first blade, which only scores the line, and the second, which opens it; and the last act, when there is all the time in the world. */
const WIDE = 92, SCORE = 54, BROAD = 92, GRAND = 92;
/** Nobody can keep that up. After so many rounds of it they start having to stop for breath, longer each time. */
const breath = (rounds: number, from: number): number => clamp((rounds - from) * 0.3, 0, 2.4);
const PUFF = 8;
/** The band plays this one at 168. So do they. */
const BEAT = 60 / 168;
/** Which word it is leaning on: none of them, "then", or "go". */
const lean = (w: World): number => w.n['lean'] ?? 0;
const THEN = 1, GO = 2;

interface Tele {
  c: Chalk;
  e: Enemy;
  t0: number;
  dur: number;
  /** Rubbed out as far as this and no further. */
  low: number;
  /** The blade is on its way: stay lit until it has gone by. */
  full: boolean;
  gone: boolean;
  /** Which line of the coat it is on, if it is on one. Once that is sewn there is no more to be said about it; and not before. */
  on: Fold | null;
}
/** One stroke of the first voice, written down for the second to repeat. */
interface Note {
  kind: 'cut' | 'spin' | 'bow';
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  at: number;
  last: boolean;
  opens: boolean;
  /** To be answered not on the same line but next to it, on whichever side of it she has gone. */
  aside: boolean;
}
/** One line of the coat, and its twin across the fold. */
interface Fold {
  i: number;
  t: [Tear | null, Tear | null];
  sewn: boolean;
}
/** Lines of hers, oldest first, as they were cut, with everything that was on them; and how many times it had to shut. */
interface Mouth {
  th: Thread;
  n: number;
}
interface Path {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** The same line on this side of the fold (1), or on that one (-1). */
const twin = (q: Path, m: number): Path => ({ x0: q.x0 * m, y0: q.y0, x1: q.x1 * m, y1: q.y1 });
/** Where she has been: one lunge of it. */
interface Way extends Path {
  /** The line she left there, if it is still there. */
  s: Stroke;
  /** When she got to the end of it. */
  at: number;
}
interface Act {
  d: number;
  ph: 0 | 1 | 2;
  /** When this act began. */
  began: number;
  hp: number;
  max: number;
  /** Everything the two of them do is counted in these. */
  beat: number;
  teles: Tele[];
  notes: Note[];
  seams: Tear[];
  darns: Hazard[];
  whole: Enemy | null;
  lead: Enemy | null;
  second: Enemy | null;
  screw: Prop | null;
  phrase: number;
  /** Getting their breath back. */
  puffed: boolean;
  /** Until when they are ready to be knocked together, or tugged at. */
  braced: number;
  /** The thread as it was a moment ago, and whether it went through both of them. */
  held: Thread | null;
  both: boolean;
  coat: Fold[];
  /** Which line of it is being cut, or -1. */
  line: number;
  /** Tugged out of the cloth before there was a seam to feel it. */
  slack: number;
  hushed: boolean;
  /** Seconds until something else falls out from between them, if there is nothing much on the floor. */
  spare: number;
  /** The chalk drawing of the whole thing; `data` has a bit for each line already cut. */
  pattern: Hazard | null;
  over: boolean;
  /** Leaning on "then": what whichever of them is going has had in one go. */
  mouth: Mouth | null;
  /** Leaning on "go": where she has been that they have not, oldest first; and when the second of the two is to join in, or never, if it has seen what is coming. */
  trail: Way[];
  turn: number;
  /** What it is on its way to, and has not seen. And whether the last of those was the edge of the quilt. */
  due: Drop | null;
  shy: boolean;
  /** Which line of the coat she has just gone along, and how. */
  led: (Way & { c: Fold }) | null;
}

const ACTS = new WeakMap<World, Act>();
const act = (w: World): Act => {
  let s = ACTS.get(w);
  if (!s) {
    s = {
      d: 0, ph: 0, began: 0, hp: 1, max: 1, beat: BEAT, teles: [], notes: [], seams: [], darns: [], whole: null, lead: null, second: null, screw: null, phrase: 0, puffed: false, braced: 0, held: null, both: false,
      coat: SEAMS.map((i) => ({ i, t: [null, null], sewn: false })), line: -1, slack: 0, hushed: false, spare: 3, pattern: null, over: false,
      mouth: null, trail: [], turn: 0, due: null, shy: false, led: null,
    };
    ACTS.set(w, s);
  }
  return s;
};

const say = (w: World, i: number): void => w.emit({ e: 'say', id: `boss.${i}`, x: 0, y: 0 });
const sfx = (w: World, id: string, e: { x: number; y: number }, power = 1): void => w.emit({ e: 'sfx', id, x: e.x, y: e.y, power });
const pin = (e: Enemy, x: number, y: number): void => {
  e.x = x;
  e.y = y;
  e.vx = e.vy = 0;
};
function* still(): Brain {
  while (true) yield;
}

// ------------------------------------------------------------------ their own time

const now = (e: Enemy): number => e.n['now'] ?? 0;
/** Says whether it has been stopped since the last time of asking. Anybody who has come up beside it meanwhile had every reason to think that that was that. */
const halted = (w: World, e: Enemy): (() => boolean) => {
  let was = w.t - now(e);
  return () => {
    const v = w.t - now(e), yes = v - was > 0.05;
    was = v;
    return yes;
  };
};
function* rest(e: Enemy, sec: number): Brain {
  const end = now(e) + sec;
  while (now(e) < end) yield;
}
/** Chalk normally runs on the room's clock. This runs on theirs, so that it is always exact. */
const mark = (w: World, e: Enemy, c: Chalk): Tele => {
  const q: Tele = { c, e, t0: now(e), dur: c.dur, low: 0, full: false, gone: false, on: null };
  act(w).teles.push(q);
  return q;
};
const rub = (w: World, s: Act, e: Enemy): void => {
  for (const q of s.teles) if (q.e === e) q.gone = true;
  w.dropChalk(e.id);
};
const keepTime = (s: Act): void => {
  if (!s.teles.length) return;
  for (const q of s.teles) q.c.t = (q.gone ||= q.e.dead || !!q.on?.sewn) ? q.dur : clamp(q.full ? q.dur : now(q.e) - q.t0, q.low, q.dur - 0.02);
  s.teles = s.teles.filter((q) => !q.gone);
};

// ------------------------------------------------------------------ what a cut leaves behind

/** Stitches where a seam was mended. The next blade to meet them stops dead. Only the last few are fresh enough to hold. */
const HOLD = 2;
const darn = (w: World, s: Act, t: Tear): void => {
  const h = t.len / 2 - 4, old = s.darns.filter((q) => q.data > 0);
  for (let i = 0; i <= old.length - HOLD; i++) scar(old[i]!);
  s.darns.push(w.hazard({ kind: 'shears.darn', x: t.x - t.dx * h, y: t.y - t.dy * h, x2: t.x + t.dx * h, y2: t.y + t.dy * h, dur: 1e9, dmg: 0, r: 0, data: 1 }));
};

/** The cloth closes over the oldest cuts by itself, unless there is thread through them. */
const closeOld = (w: World, s: Act, cap: number): void => {
  const live = s.seams.filter((q) => !q.dead && !q.mending);
  for (let i = 0; i < live.length - cap; i++) if (cap <= 0 || (w.thread.lacedOf(live[i]!) === 0 && !sunkIn(s, live[i]!))) live[i]!.dead = true;
};

const openSeam = (w: World, s: Act, x0: number, y0: number, x1: number, y1: number, most: number, cap: number, k = 1): Tear => {
  const n = clamp(Math.floor((dist(x0, y0, x1, y1) - 30) / EYELET_GAP), 2, most);
  const t = w.addTear({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, ang: Math.atan2(y1 - y0, x1 - x0), eyelets: n, strain: Math.round(strainAt(s.d) * (0.05 + 0.018 * n) * k), opensAt: 0.01, cap: 0 });
  s.seams.push(t);
  closeOld(w, s, cap);
  return t;
};

/** Scraps leave in single file, by whichever edge of the cloth is nearest without being next door. */
const letGo = (w: World, x: number, y: number, n: number): void => {
  const A = w.arena, ways = [[-1, 0, x - A.x0], [1, 0, A.x0 + A.w - x], [0, -1, y - A.y0], [0, 1, A.y0 + A.h - y]] as const;
  const far = ways.filter((q) => q[2] >= 250), [hx, hy, room] = far.length ? far.reduce((m, q) => (q[2] < m[2] ? q : m)) : ways.reduce((m, q) => (q[2] > m[2] ? q : m));
  const gap = clamp((room - 130) / Math.max(1, n - 1), 28, 44);
  let ahead = 0;
  for (let i = 0; i < n && w.enemies.length < 20; i++) {
    const d = 56 + (n - 1 - i) * gap, e = w.spawn('offcut', x, y, { emerge: 0.44 + i * 0.03 });
    e.toss = { x0: x, y0: y, x1: x + hx * d + hy * w.rng.spread(5), y1: y + hy * d + hx * w.rng.spread(5), dur: 0.44 + i * 0.03 };
    pack(w, e, hx, hy, i, ahead);
    ahead = e.id;
  }
};
/** Nipped off, and flung. */
const clipping = (w: World, x: number, y: number, a: number, d: number, i = 0): void => {
  if (w.enemies.length >= 20) return;
  const q = w.arena.resolve(x + Math.cos(a) * d, y + Math.sin(a) * d, 16), e = w.spawn('offcut', x, y, { emerge: 0.46 }), A = w.arena;
  e.toss = { x0: x, y0: y, x1: q.x, y1: q.y, dur: 0.46 };
  const dl = q.x - A.x0, dr = A.x0 + A.w - q.x, du = q.y - A.y0, dd = A.y0 + A.h - q.y, m = Math.min(dl, dr, du, dd);
  pack(w, e, m === dl ? -1 : m === dr ? 1 : 0, m === dl || m === dr ? 0 : m === du ? -1 : 1, i, 0);
};
const pack = (w: World, e: Enemy, hx: number, hy: number, i: number, ahead: number): void => {
  e.n['hx'] = hx;
  e.n['hy'] = hy;
  e.n['i'] = i;
  e.n['ahead'] = ahead;
  e.n['cloth'] = w.rng.int(0, 3);
};

/** It holds once. Then it is only a scar, and then it is not even that. */
const scar = (h: Hazard): void => {
  h.data = 0;
  h.t = 0;
  h.dur = 5;
};
/** Has this blade, going from here to there, met somebody's mending? */
const caught = (w: World, s: Act, e: Enemy, px: number, py: number, tx: number, ty: number): { x: number; y: number } | null => {
  for (const h of s.darns) {
    if (h.data <= 0) continue;
    const m = segIntersect(px, py, tx, ty, h.x, h.y, h.x2, h.y2);
    if (!m) continue;
    scar(h);
    const x = lerp(px, tx, m.t), y = lerp(py, ty, m.t);
    w.emit({ e: 'deflect', ent: e, x, y, dx: tx - px, dy: ty - py, hurt: false });
    w.emit({ e: 'twang', x, y, r: 74 });
    w.freeze(0.07);
    return { x, y };
  }
  return null;
};

// ------------------------------------------------------------------ one thing, *then* another

/** Where a run along here will have to shut, if her lines stay as they are: on the first it meets, and then on the next one that was laid after that. (Anything older has gone with it.) On the fold it is two runs, and one pair of them. */
export const shuts = (w: World, ...ways: Path[]): { x: number; y: number; k: number; way: Path }[] => {
  const { strokes, drawing } = w.thread, z = strokes[strokes.length - 1], meets = (o: Path, q: Path): number => segIntersect(o.x0, o.y0, o.x1, o.y1, q.x0, q.y0, q.x1, q.y1)?.t ?? Infinity;
  // What is in her hand is as good as another line. And nothing gets past somebody's mending.
  const all: Path[] = z && !drawing ? [...strokes, { x0: z.x1, y0: z.y1, x1: w.player.x, y1: w.player.y }] : strokes, whole = act(w).darns.filter((h) => h.data > 0).map((h) => ({ x0: h.x, y0: h.y, x1: h.x2, y1: h.y2 }));
  let last = -1;
  return ways.flatMap((way) => {
    const far = Math.min(1, ...whole.map((h) => meets(way, h)));
    return all.map((q, k) => ({ u: meets(way, q), k, way })).filter(({ u }) => u <= far);
  }).sort((a, b) => a.u - b.u).filter(({ k }) => k > last && ((last = k), true)).map(({ u, k, way: q }) => ({ x: lerp(q.x0, q.x1, u), y: lerp(q.y0, q.y1, u), k, way: q }));
};
/** More than it can chew. */
const MANY = 3;
/** It has had as many as it can take. */
const holding = (s: Act): boolean => (s.mouth?.n ?? 0) >= MANY;
/** What goes in does not come out: her line, and all that was on it. Every time it shuts there is another turn of it round the screw. */
const bite = (w: World, s: Act, e: Enemy, ax: number, ay: number, bx: number, by: number): boolean => {
  const at = shuts(w, { x0: ax, y0: ay, x1: bx, y1: by }), was = s.mouth?.n ?? 0, half = (i: number): [number, number] => (i < 0 ? [ax, ay] : i > at.length - 2 ? [bx, by] : [(at[i]!.x + at[i + 1]!.x) / 2, (at[i]!.y + at[i + 1]!.y) / 2]);
  // (However close together they are, it is one at a time.)
  for (let i = 0; i < at.length; i++) {
    const th = w.thread, had = th.strokes.slice(), on = th.beads.map((b) => ({ ...b }));
    if (!w.cutThread(...half(i - 1), ...half(i))) continue;
    const m = (s.mouth ??= { th: new Thread(), n: 0 }), n = had.length - th.strokes.length, k0 = m.th.strokes.length;
    m.th.strokes.push(...had.slice(0, n));
    m.th.born.push(...had.slice(0, n).map(() => w.t));
    for (const b of on) if (b.k < n) m.th.beads.push({ ...b, k: b.k + k0 });
    e.n['coils'] = ++m.n;
    e.n['since'] = w.t;
    w.emit({ e: 'crossing', x: at[i]!.x, y: at[i]!.y, n: m.n });
  }
  return (s.mouth?.n ?? 0) > was;
};
/** It always lets her cross, so many times and no more; and then it is this long before it so much as thinks of going. */
const POLITE = 5, PATIENCE = 0.78;
/** After you. When it can start counting again, for a line it was going to wait so long for. */
const afterYou = (w: World, e: Enemy, warn: number, ways: Path[], ...lanes: Tele[]): number => {
  const t0 = now(e) + Math.max(0, PATIENCE - warn);
  for (const l of lanes) {
    l.t0 = t0;
    l.low = l.dur * 0.13;
  }
  e.n['nod'] = w.t;
  sfx(w, 'pin_back', e, 1.2);
  if (shuts(w, ...ways).length === MANY) sfx(w, 'loop', w.player);
  return t0;
};
/** From this far on the one side of the middle of it to as far on the other. Getting out of the way is not going across. */
const RIGHT = 30;
/** Says when she has gone right across one of these with a line of her own. */
const crossing = (w: World, ...ways: Path[]): (() => boolean) => {
  let last = w.thread.strokes[w.thread.strokes.length - 1], left = POLITE;
  const over = (o: Path, q: Path): boolean => {
    const a = Math.atan2(o.y1 - o.y0, o.x1 - o.x0), off = (x: number, y: number): number => (y - o.y0) * Math.cos(a) - (x - o.x0) * Math.sin(a), u = off(q.x0, q.y0), v = off(q.x1, q.y1);
    return u * v < 0 && Math.min(Math.abs(u), Math.abs(v)) > RIGHT && segIntersect(o.x0, o.y0, o.x1, o.y1, q.x0, q.y0, q.x1, q.y1) !== null;
  };
  return () => {
    const q = w.thread.strokes[w.thread.strokes.length - 1];
    if (!q || q === last || !left || !ways.some((o) => over(o, q))) return false;
    last = q;
    left--;
    return true;
  };
};
/** So much of the bar, at once, and everybody can see it. */
const smart = (w: World, s: Act, e: Enemy, k: number): void => {
  const n = Math.round(s.max * k);
  share(w, n);
  w.emit({ e: 'hit', ent: e, x: e.x, y: e.y - 60, amount: n, src: 'knot', kill: false, big: true });
};
/** Everything it has had is pulled tight, and it is on the end of it. */
const choke = (w: World, s: Act, e: Enemy): void => {
  const m = s.mouth!, th = m.th;
  th.beads = th.beads.filter((b) => !b.ent.dead && !b.ent.strung && !b.ent.yank);
  th.touch(e, 60, 0, 0);
  th.sort();
  th.read(w.levels);
  w.pullThread(th);
  e.n['wound'] = m.n;
  if (s.ph < 2) smart(w, s, e, CHOKE + (m.n - MANY) * MORE);
  e.flash = 0.12;
  w.emit({ e: 'deflect', ent: e, x: e.x, y: e.y - 20, dx: 0, dy: 1, hurt: false });
  sfx(w, 'taut', e, 1.2);
  w.slowmo(0.35, 0.25);
};
/** What that takes off it, and how long it lasts; how much more of each for every one over; and what a pull on it is worth meanwhile. */
const CHOKE = 0.09, MORE = 0.03, CHOKED = 2.2, OVER = 0.45, BOUND = 2;
const mouthful = (s: Act): Hooks => ({
  tally: (_w, t) => {
    if (s.mouth && t.thread === s.mouth.th) t.final *= 1 + 0.5 * (s.mouth.n - MANY);
    else {
      const at = t.thread.anchor()?.ent;
      if (at?.etype === 'enemy' && (at as Enemy).n['wound']) t.final *= BOUND;
    }
  },
});

// ------------------------------------------------------------------ then *go*, and it comes too

/** How long she may stand at the end of a line before it comes along it after her; and how many lines behind it will let itself get before it cuts the corner. */
const BEHIND = [0.36, 0.16] as const, LAG = 2;
/** It can go wherever she has gone, over anything, because her line does. It cannot stop where she stopped. This is how much further on it will be before it has. */
const SKID = 110;
/** (With this much quilt left it can just about hang on, or if it only meets the edge sideways. And having been over once it minds it, until it has been down something else.) */
const BRINK = 40, SQUARE = 0.8;
/** What is waiting for it there: a cut that is still open, or the other one, or no more quilt; or, on the fold, itself, coming the other way. */
interface Drop {
  x: number;
  y: number;
  t: Tear | null;
  e: Enemy | null;
  fold: boolean;
}
/** The whole of a line of hers and what comes after it, as far as it gets. */
const past = (w: World, s: Act, q: Path): Path & { drop: Drop | null } => {
  const a = Math.atan2(q.y1 - q.y0, q.x1 - q.x0), dx = Math.cos(a), dy = Math.sin(a), at = (u: number, t: Tear | null = null, e: Enemy | null = null, fold = false): Drop => ({ x: q.x1 + dx * u, y: q.y1 + dy * u, t, e, fold });
  let l = SKID, drop: Drop | null = null;
  for (let u = 0; u < l; u += 5) if (!w.arena.inside(q.x1 + dx * u, q.y1 + dy * u)) {
    l = u;
    const e = w.arena.resolve(q.x1 + dx * u, q.y1 + dy * u, 24);
    if (u < BRINK && !s.shy && -(e.nx * dx + e.ny * dy) > SQUARE) drop = at(u);
  }
  for (const t of s.seams) {
    const h = t.len / 2 - 14, m = !t.open || t.dead || t.mending || t.openT < 0.3 ? null : segIntersect(q.x1, q.y1, q.x1 + dx * l, q.y1 + dy * l, t.x - t.dx * h, t.y - t.dy * h, t.x + t.dx * h, t.y + t.dy * h);
    if (!m || Math.abs(dx * t.dy - dy * t.dx) < 0.42) continue;
    l *= m.t;
    drop = at(l, t);
  }
  // (Somebody's mending always stops it.)
  for (const h of s.darns) {
    const m = h.data > 0 ? segIntersect(q.x1, q.y1, q.x1 + dx * l, q.y1 + dy * l, h.x, h.y, h.x2, h.y2) : null;
    if (!m) continue;
    l *= m.t;
    drop = null;
  }
  const mid = s.ph > 1 && q.x1 * dx < 0 ? Math.abs(q.x1 / dx) : Infinity;
  if (mid < l) {
    l = mid;
    drop = at(l, null, null, true);
  }
  // (The other one, if it is only standing there.)
  const o = s.ph === 1 && s.second && !s.second.n['busy'] ? s.second : null, u = o ? (o.x - q.x1) * dx + (o.y - q.y1) * dy : 0;
  if (o && o.stun <= 0 && !o.yank && u > 20 && u < l + 24 && Math.abs((o.y - q.y1) * dx - (o.x - q.x1) * dy) < 36) {
    l = Math.min(l, u);
    drop = at(l, null, o);
  }
  return { x0: q.x0, y0: q.y0, x1: q.x1 + dx * l, y1: q.y1 + dy * l, drop };
};
/** For whoever draws them: where she has been that they have not, and what is waiting for them there. */
export const footsteps = (w: World): { ways: Path[]; drops: { x: number; y: number }[] } => {
  const s = act(w), ways: Path[] = s.led ? [s.led] : s.trail, drops = [...ways.map((o) => past(w, s, o).drop), s.due].filter((d) => d !== null), far = <T>(f: (m: number) => T[]): T[] => (s.ph > 1 ? [1, -1] : [1]).flatMap(f);
  return { ways: far((m) => ways.map((q) => twin(q, m))), drops: far((m) => drops.map((d) => ({ x: (d.e?.x ?? d.x) * m, y: d.e?.y ?? d.y }))) };
};
/** And at the end of it, while they stand and wait for her: which line may be next. With "then" there is only ever the one. */
export const upNext = (w: World): number[] => {
  const s = act(w), all = s.coat.filter((q) => !q.sewn && !q.t[0]);
  return s.whole?.anim !== 'look' || !s.whole.n['last'] ? [] : (lean(w) === THEN ? all.slice(0, 1) : lean(w) === GO ? all : []).map((q) => q.i);
};
/** How long it is no use to anybody, and what the surprise takes off it. What a pull on it is worth meanwhile, and otherwise. */
const DOWN = 2.4, SURPRISE = 0.03, HELPLESS = 2.5, UPRIGHT = 0.5;
/** What it is to have a cut sewn up round you, and how much longer you are there. */
const CLAMP = 0.08, HELD = 1.4;
/** Down a hole to the screw, or over the edge as far as the screw, or into the other one. */
function* drops(e: Enemy, w: World, d: Drop): Generator<void, boolean, void> {
  const s = act(w), x0 = e.x, y0 = e.y, a = e.n['a'] ?? 0;
  // Somebody has seen to it; or it is not there any more.
  if (d.t ? d.t.dead || d.t.mending : d.e && (d.e.stun > 0 || d.e.yank || dist(d.e.x, d.e.y, d.x, d.y) > 90)) return false;
  s.shy = !d.t && !d.e;
  if (d.e) {
    clash(w, s, DOWN);
    s.trail.length = 0;
  } else {
    // There is a moment in which nothing has happened yet.
    for (const t0 = now(e); now(e) - t0 < 0.13; ) {
      const k = (now(e) - t0) / 0.13;
      pin(e, lerp(x0, d.x, k), lerp(y0, d.y, k));
      yield;
    }
    if (d.t) pin(e, d.x, d.y);
    else pin(e, d.x - Math.cos(a) * 14, d.y - Math.sin(a) * 14);
    e.n['in'] = d.t ? d.t.id : -1;
    w.emit({ e: 'slam', x: e.x, y: e.y, power: 560 });
    sfx(w, 'snip', e, 1.2);
    w.freeze(0.07);
    w.slowmo(0.4, 0.22);
    for (let i = 0; i < 4; i++) clipping(w, e.x, e.y, a + Math.PI + (i - 1.5) * 0.6, w.rng.range(90, 130), i);
    daze(w, s, e, DOWN, d.t ? 'sunk' : 'over');
  }
  if (s.ph < 2) smart(w, s, e, SURPRISE);
  return true;
}
const sunkIn = (s: Act, t: Tear): Enemy | null => [s.whole, s.lead].find((e) => e && !e.dead && e.n['in'] === t.id) ?? null;
const tracks = (s: Act): Hooks => ({
  lungeEnd: (w) => {
    const q = w.thread.strokes[w.thread.strokes.length - 1];
    if (!q || dist(q.x0, q.y0, q.x1, q.y1) < 50) return;
    const c = s.ph > 1 ? s.coat.find((o) => o.i === alongside(q) && !o.sewn) : null, o = { x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1, s: q, at: w.t };
    if (c === undefined) return;
    if (past(w, s, q).drop) sfx(w, 'loop', w.player);
    if (c) {
      s.led = { ...o, c };
      return;
    }
    s.trail.push(o);
    // (Not the corner with something round it.)
    if (s.trail.length > LAG) s.trail.splice(Math.max(0, s.trail.findIndex((o) => !past(w, s, o).drop)), 1);
  },
  tally: (_w, t) => {
    const at = s.ph < 2 ? t.thread.anchor()?.ent : null;
    if (at && (at === s.whole || at === s.lead || at === s.second)) t.final *= (at as Enemy).n['in'] || (at as Enemy).anim === 'stuck' ? HELPLESS : UPRIGHT;
  },
});
/** Nose down, at her heels, until there is somewhere to go. Whatever it goes over comes up in bits. */
function* heel(e: Enemy, w: World): Generator<void, Way | null, void> {
  const s = act(w);
  let gone = 0, idle = e.n['go'] ? 0 : -1.4;
  e.setAnim('heel');
  while (true) {
    const q = s.trail[0], p = w.toPlayer(e);
    // Not while she is still standing at the end of it. Not for a moment, anyway.
    if (q && (s.trail.length > 1 || w.t - q.at > BEHIND[s.ph ? 1 : 0])) {
      e.n['idle'] = 0;
      return s.trail.shift()!;
    }
    const a = lerpAngle(e.n['a'] ?? 0, Math.atan2(p.y, p.x), 1 - Math.exp(-7 * w.dt)), v = clamp((p.d - 180) * 2.6, -80, 240) * w.dt, r = w.arena.resolve(e.x + Math.cos(a) * v, e.y + Math.sin(a) * v, 40);
    pin(e, r.x, r.y);
    e.face = e.n['a'] = a;
    gone += Math.abs(v);
    idle += q ? 0 : w.dt;
    if (gone > 90) {
      gone = 0;
      sfx(w, 'pin_back', e, 0.8);
      clipping(w, e.x, e.y, w.rng.angle(), w.rng.range(90, 130));
    }
    // Nowhere to go but where she is.
    if (idle > 0.25 && p.d < 340) {
      // (Twice running, and she has not stirred? She has found herself a corner, then.)
      if ((e.n['idle'] = (e.n['idle'] ?? 0) + 1) % 3 === 0) yield* seek(e, w);
      else if (s.ph) yield* straight(e, w, 0.55);
      else if (p.d < 200) yield* snips(e, w, 1);
      else yield* longCut(e, w, 0.62, true);
      return null;
    }
    yield;
  }
}
/** Straight at her, and well past. */
function* straight(e: Enemy, w: World, warn: number, opens = false): Brain {
  const s = act(w), p = w.player, x0 = e.x, y0 = e.y, c = ruler(w, x0, y0, p.x + p.vx * 0.3, p.y + p.vy * 0.3, 170, 320, 620);
  const ok = yield* cutAlong(e, w, { x0, y0, x1: c.x1, y1: c.y1, w: opens ? BROAD : 80, warn, time: s.beat * 0.6, reach: POINT, passing: () => {
    if (!opens || s.seams.some((t) => already(t, { ...c, x0, y0 }))) return;
    const o = openSeam(w, s, lerp(x0, c.x1, 0.2), lerp(y0, c.y1, 0.2), c.x1, c.y1, 5, OPEN2);
    letGo(w, o.x, o.y, 3);
  } });
  if (!ok) daze(w, s, e, 0.9, 'jam');
}
/** Is that a cut there already, or as good as? Nobody can open cloth that is open. */
const already = (t: Tear, q: Path): boolean => {
  const h = t.len / 2 + 30, x = t.dx * h, y = t.dy * h;
  return !t.dead && !t.mending && (segIntersect(q.x0, q.y0, q.x1, q.y1, t.x - x, t.y - y, t.x + x, t.y + y) !== null || segDist2(t.x, t.y, q.x0, q.y0, q.x1, q.y1) < 60 * 60 || segDist2((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, t.x - x, t.y - y, t.x + x, t.y + y) < 60 * 60);
};
/** Wherever she goes, it goes, a beat behind, for as long as she keeps going. Her line goes as it comes along it, and the cloth with it. */
function* after(e: Enemy, w: World): Brain {
  const s = act(w), pair = e === s.whole;
  if (e.n['in']) yield* climb(e, w, s);
  while (true) {
    const q = yield* heel(e, w);
    // (Stopped, by somebody's mending. It will think of something else when it has got over that.)
    if (e.stun > 0) return;
    if (!q) continue;
    const { drop, ...c } = past(w, s, q), L = dist(q.x0, q.y0, q.x1, q.y1);
    if (dist(e.x, e.y, q.x0, q.y0) > 330) yield* glide(e, lerp(e.x, q.x0, 0.6), lerp(e.y, q.y0, 0.6), 0.25);
    // The other one does not trouble with where she has been. It comes straight at her, half a beat later; unless it has seen what is coming.
    if (!pair) s.turn = drop?.e ? Infinity : w.t + s.beat * 0.5;
    s.due = drop;
    yield* cutAlong(e, w, { ...c, hers: true, w: pair ? 92 : 84, warn: pair ? 0.6 : 0.5, time: pair ? 0.22 : s.beat * 0.6, reach: pair ? REACH : POINT, passing: () => {
      const k = w.thread.strokes.indexOf(q.s);
      if (k >= 0 && !(w.thread.drawing && k === w.thread.strokes.length - 1)) w.snap('cut', k + 1);
      if (!pair) w.hazard({ kind: 'shears.score', x: q.x0, y: q.y0, x2: q.x1, y2: q.y1, dur: 2.4, dmg: 0, r: 0 });
      if (L < 165 || !pair || s.seams.some((t) => already(t, q))) return;
      const o = openSeam(w, s, lerp(q.x0, q.x1, 0.12), lerp(q.y0, q.y1, 0.12), q.x1, q.y1, 4, OPEN);
      letGo(w, o.x, o.y, 3);
    } });
    if (!pair) s.turn = Math.min(s.turn, w.t);
    s.due = null;
    if (drop && (yield* drops(e, w, drop))) return;
    // Not where it meant to be at all. (No time for that, if she is off again.)
    if (!s.trail.length) {
      e.setAnim('skid');
      sfx(w, 'swipe', e, 0.5);
      yield* rest(e, 0.16);
    }
    const n = (e.n['go'] = (e.n['go'] ?? 0) + 1);
    if (n % 9 === 0) {
      s.puffed = true;
      e.setAnim('puff');
      yield* rest(e, 0.7 + breath(n, 18));
      s.puffed = false;
    }
  }
}
/** Round the other side of her from the first; and then at her. */
function* beside(e: Enemy, w: World): Brain {
  const s = act(w);
  let idle = 0;
  s.turn = 0;
  for (let n = 0; ; n++) {
    e.n['busy'] = 0;
    for (; (w.t < s.turn && idle < 1.6) || s.puffed || (!s.turn && idle < 0.8); idle += w.dt) {
      const p = w.player, o = s.lead!, b = Math.atan2(p.y - o.y, p.x - o.x), side = angleDiff(b, Math.atan2(e.y - p.y, e.x - p.x)) < 0 ? -1 : 1, g = w.arena.resolve(p.x + Math.cos(b + side * 1.5) * 220, p.y + Math.sin(b + side * 1.5) * 220, 50), d = dist(g.x, g.y, e.x, e.y), a = Math.atan2(g.y - e.y, g.x - e.x);
      const v = s.puffed || s.turn === Infinity ? 0 : Math.min(d, clamp(d * 2, 0, 230) * w.dt);
      pin(e, e.x + Math.cos(a) * v, e.y + Math.sin(a) * v);
      e.face = e.n['a'] = lerpAngle(e.n['a'] ?? 0, Math.atan2(p.y - e.y, p.x - e.x), 1 - Math.exp(-9 * w.dt));
      e.setAnim(s.turn === Infinity ? 'oh' : s.puffed ? 'puff' : 'heel');
      yield;
    }
    s.turn = idle = 0;
    e.n['busy'] = 1;
    yield* straight(e, w, s.beat * 1.4, n % 2 === 0);
    if (e.stun > 0) return;
  }
}
/** Out again, and the cloth closes after it; unless there is thread through that. */
function* climb(e: Enemy, w: World, s: Act): Brain {
  const t = s.seams.find((q) => q.id === e.n['in']), x0 = e.x, y0 = e.y, l = Math.hypot(x0, y0) || 1, q = w.arena.resolve(x0 - (x0 / l) * 90, y0 - (y0 / l) * 90, 50), x1 = q.x, y1 = q.y, t0 = now(e);
  e.n['in'] = 0;
  if (t && !t.dead && !w.thread.lacedOf(t)) t.dead = true;
  e.setAnim('out');
  sfx(w, 'snip', e);
  while (now(e) - t0 < 0.36) {
    const k = (now(e) - t0) / 0.36;
    pin(e, lerp(x0, x1, k), lerp(y0, y1, k));
    e.n['air'] = Math.sin(k * Math.PI);
    yield;
  }
  e.n['air'] = 0;
  // It has lost her by now; except where it would have been better off if it had.
  s.trail = s.trail.filter((o) => past(w, s, o).drop);
}

// ------------------------------------------------------------------ cutting

/**
 * Scissors go for thread; failing that, or for a change, for whoever is holding it. If they can have the thread somewhere that
 * the line runs on through her as well, that is where they will have it. So it matters where you stand, against your own work.
 */
const quarry = (w: World, e: Enemy, her = false): { x: number; y: number } => {
  const then = lean(w) === THEN, th = w.thread, p = w.player, all = th.strokes.length - (th.drawing ? 1 : 0), n = !then && (her || lean(w) === GO) ? 0 : all, px = p.x + p.vx * 0.22, py = p.y + p.vy * 0.22;
  let best = 0.6, bx = px, by = py;
  for (let k = 0; k < n; k++) {
    const q = th.strokes[k]!, mx = (q.x0 + q.x1) / 2, my = (q.y0 + q.y1) / 2;
    if (dist(mx, my, e.x, e.y) < 70) continue;
    let v = 0;
    for (const b of th.beads) if (b.k === k) v += 1;
    for (const l of th.laces) if (l.k === k) v += 0.7;
    // It wants to go across, not along.
    v *= Math.abs(Math.sin(angleDiff(Math.atan2(q.y1 - q.y0, q.x1 - q.x0), Math.atan2(my - e.y, mx - e.x))));
    // One thing after another: whichever she laid first, whatever is on it. (Unless it is standing on it.)
    if (then) v = 1;
    if (v <= best) continue;
    best = v;
    const dx = px - e.x, dy = py - e.y, a = (q.x0 - e.x) * dy - (q.y0 - e.y) * dx, b = (q.x1 - q.x0) * dy - (q.y1 - q.y0) * dx, u = Math.abs(b) > 1 ? clamp(-a / b, 0.16, 0.84) : 0.5;
    bx = lerp(q.x0, q.x1, u);
    by = lerp(q.y0, q.y1, u);
    // She is the other side of it. Never mind her.
    if ((bx - e.x) * dx + (by - e.y) * dy < 0) {
      bx = mx;
      by = my;
    }
  }
  return { x: bx, y: by };
};

/** A straight line from here through there and out the other side, stopping short of the edge of the cloth. */
const ruler = (w: World, x: number, y: number, tx: number, ty: number, over: number, min: number, max: number): { x1: number; y1: number; L: number } => {
  let a = Math.atan2(ty - y, tx - x), L = 0;
  for (let k = 0; k < 2; k++) {
    const want = clamp(dist(x, y, tx, ty) + over, min, max);
    L = 30;
    while (L < want && w.arena.inside(x + Math.cos(a) * (L + 10), y + Math.sin(a) * (L + 10), 26)) L += 10;
    if (L >= min * 0.72) break;
    // Nothing worth cutting that way. Back across the middle.
    a = Math.atan2(-y * 0.6 - y, -x * 0.6 - x);
    tx = x + Math.cos(a) * 400;
    ty = y + Math.sin(a) * 400;
  }
  return { x1: x + Math.cos(a) * L, y1: y + Math.sin(a) * L, L };
};

/** Never run at the points. Anywhere else is fine. It takes them a moment to be any danger: until they have visibly swung round, they are not. */
const POINTED: Readonly<Record<string, number>> = { aim: 0.3, gape: 0.3, gape2: 0.3, cut: 0, work: 0.12 };
const pointing = (e: Enemy): boolean => e.animT >= (POINTED[e.anim] ?? Infinity);
/** Nor are they any danger to somebody who has only just been hurt: one thing at a time. */
const points = (e: Enemy, w: World, dx: number, dy: number): Guard => (pointing(e) && w.player.hurtT >= w.stats.hurtIframes && Math.abs(angleDiff(e.n['a'] ?? 0, Math.atan2(-dy, -dx))) < 0.42 ? 'hurt' : 'ok');
const tick = (e: Enemy, w: World, dt: number): void => {
  e.n['now'] = now(e) + dt;
  e.guarding = pointing(e);
  // For whoever draws them: where in the bar they are, and what they have got their eye on.
  e.n['bar'] = (e.n['bar'] ?? 0) + dt / act(w).beat;
  const q = quarry(w, e);
  e.n['qx'] = q.x;
  e.n['qy'] = q.y;
};

/** What it was doing is forgotten. */
const daze = (w: World, s: Act, e: Enemy, sec: number, anim: string): void => {
  rub(w, s, e);
  if (e !== s.second) s.due = null;
  e.setAnim(anim);
  e.guarding = false;
  e.stun = Math.max(e.stun, sec);
  e.vx = e.vy = 0;
  // (At the end of it, it goes on from where it was.)
  if (!e.n['last']) e.brain = e.def.brain(e, w);
};

/** Stopped, by somebody's mending; or by having had enough. */
const stuck = (w: World, s: Act, e: Enemy, sec: number): void => {
  const n = s.mouth?.n ?? 0;
  if (n < MANY) return daze(w, s, e, sec, 'jam');
  s.mouth = null;
  daze(w, s, e, CHOKED + (n - MANY) * OVER, 'choke');
};

/** Seconds they are any use to nobody: knocked together, which only interrupts them, and shut properly, on the screw. */
const KNOCK = 0.85, SHUT = 3.2;
/** Once is a surprise. For this long afterwards they are braced for it, and it hardly holds them up. */
const BRACED = 3.4;
const knocked = (w: World, s: Act): number => {
  const again = w.t < s.braced;
  s.braced = w.t + BRACED;
  return again ? 0.35 : KNOCK;
};
/** Shut on each other. */
const clash = (w: World, s: Act, sec: number): void => {
  const a = s.lead!, b = s.second!, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  s.puffed = false;
  for (const e of [a, b]) {
    daze(w, s, e, sec, 'stuck');
    e.n['in'] = 0;
    e.n['mx'] = x;
    e.n['my'] = y;
    e.n['sprung'] = 1;
  }
  s.notes.length = 0;
  // Whatever they had between them.
  for (let i = 0; i < (sec > 2 ? 5 : 3); i++) clipping(w, x, y, (i / 5) * TAU + 0.6, w.rng.range(96, 130), i);
  w.emit({ e: 'deflect', ent: a, x, y: y - 54, dx: 0, dy: 1, hurt: false });
  w.emit({ e: 'slam', x, y, power: 620 });
  sfx(w, 'snip', { x, y }, 1.2);
  w.freeze(sec > 2 ? 0.09 : 0.04);
  if (sec > 2) w.slowmo(0.3, 0.3);
};

/** Is she in it? Square at both ends, exactly like the chalk: `from` and `to` are how much of the line the steel is on just now. */
const inLane = (px: number, py: number, x0: number, y0: number, dx: number, dy: number, L: number, wide: number, from: number, to: number): boolean => {
  const u = (px - x0) * dx + (py - y0) * dy, v = Math.abs((py - y0) * dx - (px - x0) * dy);
  return v < wide / 2 + 3 && u > Math.max(-4, from) && u < Math.min(L + 4, to);
};

interface Cut {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Width of the chalk, which is the width of the danger. */
  w: number;
  warn: number;
  /** Seconds from one end to the other. */
  time: number;
  reach: number;
  /** Stops this much early, to leave room for somebody. */
  short?: number;
  /** Called once, when most of the line is behind it. */
  passing?: () => void;
  /** This is a line of hers. It goes wherever that goes, over anything. */
  hers?: boolean;
}

/** Chalk, a breath, and then straight down the line through whatever is on it. False if something stopped it. */
function* cutAlong(e: Enemy, w: World, c: Cut): Generator<void, boolean, void> {
  const s = act(w), L = dist(c.x0, c.y0, c.x1, c.y1), a = Math.atan2(c.y1 - c.y0, c.x1 - c.x0), dx = Math.cos(a), dy = Math.sin(a);
  const sx = e.x, sy = e.y, back = 24, pal = e === s.lead ? s.second : e === s.second ? s.lead : null, way = lean(w), then = way === THEN;
  e.face = e.n['a'] = a;
  e.setAnim('aim');
  const q = mark(w, e, w.chalkLine(e.id, c.x0, c.y0, c.x1, c.y1, c.w, c.warn));
  // Lines itself up and draws back, like an arm.
  let t0 = now(e);
  const crossed = then ? crossing(w, c) : null;
  while (now(e) - t0 < c.warn) {
    if (crossed?.()) {
      t0 = afterYou(w, e, c.warn, [c], q);
      e.animT = 0;
    }
    const k = (now(e) - t0) / c.warn, on = smoothstep(0, 0.55, k), off = back * smoothstep(0.3, 0.95, k);
    pin(e, lerp(sx, c.x0, on) - dx * off, lerp(sy, c.y0, on) - dy * off);
    yield;
  }
  q.full = true;
  e.setAnim('cut');
  sfx(w, 'snip', e);
  if (then) {
    s.mouth = null;
    e.n['coils'] = 0;
  }
  const bx = c.x0 - dx * back, by = c.y0 - dy * back, run = L - c.reach + back - (c.short ?? 0);
  let px = then ? c.x0 : bx + dx * 30, py = then ? c.y0 : by + dy * 30, told = false, clear = -Infinity;
  const halt = halted(w, e);
  t0 = now(e);
  for (let k = 0; k < 1; ) {
    k = Math.min(1, (now(e) - t0) / c.time);
    const u = run * (1 - (1 - k) ** 1.4), x = bx + dx * u, y = by + dy * u, tx = x + dx * c.reach, ty = y + dy * c.reach;
    const m = c.hers ? null : caught(w, s, e, px, py, tx, ty);
    if (m) {
      pin(e, m.x - dx * (c.reach - 8), m.y - dy * (c.reach - 8));
      q.gone = true;
      return false;
    }
    pin(e, x, y);
    // The other one is stuck fast in the middle of the line. It did not think to look.
    if (pal && (pal.anim === 'jam' || pal.anim === 'choke') && pal.stun > 0 && segDist2(pal.x, pal.y, x, y, tx, ty) < 30 * 30) {
      q.gone = true;
      clash(w, s, pal.anim === 'jam' ? 1 : CHOKED + 0.4);
      yield;
      return true;
    }
    // (Leaning on "go", they are not after the thread. Only after her.)
    if (!way) w.cutThread(px, py, tx, ty);
    // (One more, if there is one.)
    else if (then && bite(w, s, e, px, py, tx, ty) && holding(s) && !shuts(w, { ...c, x0: tx, y0: ty }).length) {
      q.gone = true;
      choke(w, s, e);
      return false;
    }
    const p = w.player;
    // (After a stop, only what is still in front of it.)
    if (way && halt()) clear = u - back + c.reach;
    if (inLane(p.x, p.y, c.x0, c.y0, dx, dy, L, c.w, Math.max(clear, u - back - 10), u - back + c.reach + 6)) {
      const f = (p.x - x) * dx + (p.y - y) * dy;
      w.hurt(1, x + dx * f, y + dy * f);
    }
    if (!told && k > 0.7) {
      told = true;
      c.passing?.();
    }
    px = tx;
    py = ty;
    // The chalk is eaten as they go.
    if (q.c.kind === 'line') {
      q.c.x = c.x1;
      q.c.y = c.y1;
      q.c.x2 = tx;
      q.c.y2 = ty;
    }
    if (k < 1) yield;
  }
  q.gone = true;
  return true;
}

// ------------------------------------------------------------------ one: the pair

const R = 44;
/**
 * Which point is planted, and where the rest is from there. `phi` is the way from the first point to the second and never jumps,
 * so that whoever draws them can tell which leg is which.
 */
const plant = (e: Enemy, x: number, y: number): { x: number; y: number; from: number; flip: number } => {
  const phi = e.n['phi'] ?? 0, b = Math.cos(phi) * x + Math.sin(phi) * y >= 0, lead = b ? phi : phi + Math.PI;
  e.n['free'] = b ? 0 : 1;
  return { x: e.x + Math.cos(lead) * R, y: e.y + Math.sin(lead) * R, from: lead + Math.PI, flip: b ? Math.PI : 0 };
};
/** One step of a pair of dividers: plant the leading point and swing the rest round it. */
function* step(e: Enemy, w: World, h: number, dur: number): Brain {
  const side = (e.n['side'] = -(e.n['side'] ?? 1)), f = plant(e, Math.cos(h), Math.sin(h));
  let sweep = angleDiff(f.from, h);
  if (sweep * side < 0) sweep += TAU * side;
  e.setAnim('step');
  const t0 = now(e);
  for (let k = 0; k < 1; ) {
    k = Math.min(1, (now(e) - t0) / dur);
    const a = f.from + sweep * smoothstep(0, 1, k), q = w.arena.resolve(f.x + Math.cos(a) * R, f.y + Math.sin(a) * R, 40);
    pin(e, q.x, q.y);
    e.n['phi'] = a - f.flip;
    e.n['lift'] = Math.sin(k * Math.PI);
    if (k < 1) yield;
  }
  e.n['lift'] = 0;
  sfx(w, 'pin_back', e, 0.8);
  // It cannot take a step without cutting something.
  clipping(w, e.x, e.y, w.rng.angle(), w.rng.range(90, 130));
}

function* stalk(e: Enemy, w: World, want: number, most: number): Brain {
  for (let i = 0; i < most; i++) {
    const p = w.toPlayer(e);
    if (Math.abs(p.d - want) < 60) return;
    yield* step(e, w, Math.atan2(p.y, p.x) + (p.d < want ? Math.PI : 0) + (i % 2 ? 0.35 : -0.35), 0.3);
    yield* rest(e, 0.07);
  }
}

/** Has a walk round, and drops things, until there is some thread to look at. Then it looks at it. */
function* browse(e: Enemy, w: World): Brain {
  const none = (): boolean => !(lean(w) === THEN ? w.thread.strokes : w.thread.beads).length;
  for (let i = 0; i < 8 && none(); i++) {
    const p = w.toPlayer(e);
    yield* step(e, w, Math.atan2(p.y, p.x) + (p.d < 210 ? Math.PI : 0) + (i % 2 ? 0.8 : -0.8), 0.32);
    yield* rest(e, 0.14);
  }
  e.setAnim('spot');
  sfx(w, 'snip', e, 0.7);
  yield* rest(e, 0.5);
}

/** Nothing of hers to go by, and nothing doing? Then it goes to where she is, wherever she has tucked herself away, and opens. */
function* seek(e: Enemy, w: World): Brain {
  const p = w.player, a = Math.atan2(e.y - p.y, e.x - p.x), q = w.arena.resolve(p.x + Math.cos(a) * 128, p.y + Math.sin(a) * 128, 50), d = dist(e.x, e.y, q.x, q.y);
  if (d > 40) yield* glide(e, q.x, q.y, clamp(d / 620, 0.2, 0.75));
  yield* snips(e, w, 2);
}

/** Opens as wide as the chalk, and shuts. And again, a step nearer. And again. */
function* snips(e: Enemy, w: World, n: number): Brain {
  const far = 204, half = 0.6;
  for (let i = 0; i < n; i++) {
    const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), warn = i ? (lean(w) ? 0.55 : 0.47) : 0.72, dx = Math.cos(a), dy = Math.sin(a);
    e.face = e.n['a'] = a;
    e.setAnim(i % 2 ? 'gape2' : 'gape');
    const x0 = e.x, y0 = e.y, q = mark(w, e, w.chalkCone(e.id, x0, y0, far, a, half, warn));
    yield* rest(e, warn);
    q.gone = true;
    e.setAnim('shut');
    sfx(w, 'snip', e, 1.2);
    w.emit({ e: 'strike', x: x0 + dx * 120, y: y0 + dy * 120, kind: 'sweep', r: 62 });
    clipping(w, x0 + dx * 120, y0 + dy * 120, a + (i % 2 ? 1 : -1) * w.rng.range(0.9, 1.5), 90, i);
    const t0 = now(e);
    let cut = false;
    while (now(e) - t0 < 0.1) {
      const u = 88 * smoothstep(0, 0.1, now(e) - t0), b = w.arena.resolve(x0 + dx * u, y0 + dy * u, 40), pl = w.player;
      pin(e, b.x, b.y);
      if (!cut && lean(w) !== GO) cut = w.cutThread(x0 + dx * 24, y0 + dy * 24, x0 + dx * far, y0 + dy * far);
      if (dist(pl.x, pl.y, x0, y0) < far && Math.abs(angleDiff(a, Math.atan2(pl.y - y0, pl.x - x0))) < half) w.hurt(1, x0, y0);
      yield;
    }
    yield* rest(e, 0.08);
  }
  if (lean(w) !== GO) yield* rest(e, 1);
}

/** Plants a point and draws the biggest circle it can. */
function* compass(e: Enemy, w: World): Brain {
  const W = 84, p = w.toPlayer(e), f = plant(e, p.x, p.y), rad = W * 2 + 4, side = w.rng.chance(0.5) ? 1 : -1;
  const at = (a: number, r: number): void => {
    pin(e, f.x + Math.cos(a) * r, f.y + Math.sin(a) * r);
    e.n['phi'] = a - f.flip;
  };
  e.setAnim('plant');
  const q = mark(w, e, w.chalkCircle(e.id, f.x, f.y, rad, 0.8));
  let t0 = now(e);
  while (now(e) - t0 < 0.8) {
    const k = (e.n['wide'] = smoothstep(0, 0.4, now(e) - t0));
    // Winds itself up the other way first.
    at(f.from - side * 0.5 * smoothstep(0.3, 0.8, now(e) - t0), lerp(R, W, k));
    yield;
  }
  q.full = true;
  e.setAnim('round');
  sfx(w, 'swipe', f);
  t0 = now(e);
  let was = f.from - side * 0.5;
  for (let k = 0; k < 1; ) {
    k = Math.min(1, (now(e) - t0) / 0.44);
    const a = f.from + side * ((TAU + 0.5) * (k * k * (3 - 2 * k)) - 0.5);
    at(a, W);
    w.cutThread(f.x, f.y, f.x + Math.cos(a) * rad, f.y + Math.sin(a) * rad);
    const pl = w.player, da = angleDiff(was, Math.atan2(pl.y - f.y, pl.x - f.x)) * side, sw = (a - was) * side;
    if (dist(pl.x, pl.y, f.x, f.y) < rad && da >= -0.12 && da <= sw + 0.12) w.hurt(1, f.x, f.y);
    was = a;
    if (k < 1) yield;
  }
  q.gone = true;
  for (let i = 0; i < 5; i++) clipping(w, f.x, f.y, f.from + (i + 0.5) * (TAU / 5), 122, i);
  t0 = now(e);
  while (now(e) - t0 < 0.25) {
    const k = (now(e) - t0) / 0.25;
    e.n['wide'] = 1 - k;
    at(f.from, lerp(W, R, k));
    yield;
  }
  e.n['wide'] = 0;
  e.setAnim('stand');
  yield* rest(e, 0.9);
}

/** Across the room from here, through whatever it has its eye on. */
export const sight = (w: World, e: Enemy, her = false): Path & { L: number } => {
  const t = quarry(w, e, her);
  return { x0: e.x, y0: e.y, ...ruler(w, e.x, e.y, t.x, t.y, 240, 420, 760) };
};
/** The long one: through whatever is worth most, and the cloth comes open behind it. */
function* longCut(e: Enemy, w: World, warn: number, her = false): Generator<void, boolean, void> {
  const s = act(w), c = sight(w, e, her), { x0, y0 } = c;
  const ok = yield* cutAlong(e, w, {
    x0, y0, x1: c.x1, y1: c.y1, w: WIDE, warn, time: (c.L - REACH + 24) / 1150, reach: REACH,
    passing: () => {
      const o = openSeam(w, s, lerp(x0, c.x1, 0.2), lerp(y0, c.y1, 0.2), c.x1, c.y1, 6, OPEN);
      letGo(w, o.x, o.y, 4);
    },
  });
  if (!ok) stuck(w, s, e, 1.5);
  return ok;
}

/** The first of her lines, wherever that is. *Then* the one after that. */
function* inTurn(e: Enemy, w: World): Brain {
  e.n['wound'] = e.n['coils'] = 0;
  while (true) {
    const n = (e.n['go'] = (e.n['go'] ?? -1) + 1), out = breath(n, 5);
    e.n['coils'] = 0;
    e.setAnim(out > 0.5 ? 'puff' : 'stand');
    yield* rest(e, 0.3 + out);
    // (She is in the way.)
    if (n % 2 && w.toPlayer(e).d < 280) {
      yield* snips(e, w, 2);
      continue;
    }
    yield* stalk(e, w, 240, n ? 2 : 0);
    if (!w.thread.strokes.length) {
      yield* browse(e, w);
      if (!w.thread.strokes.length) {
        yield* seek(e, w);
        continue;
      }
    }
    // That one.
    e.setAnim('stand');
    yield* rest(e, 0.3);
    for (const warn of [1.05, 0.9, 0.9]) {
      if (!(yield* longCut(e, w, warn))) return;
      e.setAnim('shut');
      yield* rest(e, 0.11);
    }
    yield* rest(e, 0.4);
  }
}

export const shears: EnemyDef = {
  id: 'shears', name: 'Then Go', about: 'It wants the thread, not you. It cannot get through a mend.',
  hp: 100, r: 34, tall: 235, mass: 60, speed: 0, weight: 0, contact: 0, cost: 99, loot: 0, rank: 'boss', kind: 'steel', thread: 'over',
  *brain(e, w) {
    if (e.n['last']) {
      yield* lean(w) ? fitting(e, w) : tailor(e, w);
      return;
    }
    const s = act(w);
    if (!e.n['met']) {
      e.n['met'] = 1;
      e.setAnim('wake');
      yield* rest(e, 0.86);
      sfx(w, 'snip', e, 0.8);
      yield* rest(e, 0.64);
      if (lean(w) !== GO) yield* browse(e, w);
    }
    if (lean(w) === THEN) return yield* inTurn(e, w);
    if (lean(w) === GO) return yield* after(e, w);
    while (true) {
      const n = (e.n['go'] = (e.n['go'] ?? -1) + 1);
      const out = breath(n, 5);
      e.setAnim(out > 0.5 ? 'puff' : 'stand');
      yield* rest(e, 0.3 + out);
      yield* stalk(e, w, 225, n ? 3 : 0);
      if (n % 2 === 0) {
        // There, and back. And, once it has lost its temper, there.
        for (const [i, warn] of (s.hp < s.max * 0.88 ? [0.84, 0.6, 0.56] : [0.84, 0.6]).entries()) {
          if (!(yield* longCut(e, w, warn, i === 1))) return;
          e.setAnim('shut');
          yield* rest(e, 0.11);
        }
        yield* rest(e, 0.6);
      } else if (w.toPlayer(e).d < 185) yield* compass(e, w);
      else yield* snips(e, w, 3);
    }
  },
  guard: points,
  onStrung: (e, w) => sfx(w, 'pierce_steel', e, 0.6),
  onHurt: (_e, w, n) => share(w, n),
  onTick: tick,
};

// ------------------------------------------------------------------ two: the two of them

/** One bar, two owners. It cannot be spent past the end of the scene they are in; and once they have stopped talking, it is not spent by hitting them at all. */
const share = (w: World, n: number): void => {
  const s = act(w);
  if (s.max <= 1) return;
  if (s.ph < 2) s.hp = Math.round(Math.max(s.max * (s.ph ? HUSH : PART), s.hp - n));
  for (const q of [s.whole, s.lead, s.second]) if (q && !q.dead) q.hp = Math.max(1, s.hp);
};

/** Up on its point, and round. */
function* pirouette(e: Enemy, w: World, x: number, y: number): Brain {
  const s = act(w), rad = 126, warn = s.beat * 1.4, sx = e.x, sy = e.y;
  const q = mark(w, e, w.chalkCircle(e.id, x, y, rad, warn));
  e.setAnim('rise');
  let t0 = now(e);
  while (now(e) - t0 < warn) {
    const k = smoothstep(0, 0.6, (now(e) - t0) / warn);
    pin(e, lerp(sx, x, k), lerp(sy, y, k));
    yield;
  }
  q.full = true;
  e.setAnim('spin');
  sfx(w, 'swipe', e);
  t0 = now(e);
  while (now(e) - t0 < s.beat * 0.6) {
    const a = now(e) * 40;
    w.cutThread(x, y, x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    if (dist(w.player.x, w.player.y, x, y) < rad + 2) w.hurt(1, x, y);
    yield;
  }
  q.gone = true;
}

function* glide(e: Enemy, x: number, y: number, dur: number): Brain {
  const x0 = e.x, y0 = e.y, t0 = now(e);
  e.face = Math.atan2(y - y0, x - x0);
  e.setAnim('glide');
  while (now(e) - t0 < dur) {
    const k = smoothstep(0, 1, (now(e) - t0) / dur);
    pin(e, lerp(x0, x, k), lerp(y0, y, k));
    yield;
  }
}

/** Gets well clear of the other one. */
function* spring(e: Enemy, w: World): Brain {
  const v = e.n['v'] ?? 0, q = w.arena.resolve(e.x + (v ? 250 : -250), e.y + (v ? 30 : -30), 50);
  const x0 = e.x, y0 = e.y, x1 = q.x, y1 = q.y, t0 = now(e);
  e.n['sprung'] = 0;
  e.setAnim('spring');
  sfx(w, 'snip', e);
  while (now(e) - t0 < 0.42) {
    const k = (now(e) - t0) / 0.42, u = 1 - (1 - k) ** 2;
    pin(e, lerp(x0, x1, u), lerp(y0, y1, u));
    e.n['air'] = Math.sin(k * Math.PI);
    yield;
  }
  e.n['air'] = 0;
}

/** Drawn together on a thread, and that is the only thing on it. */
function* drawn(e: Enemy, w: World, x: number, y: number): Brain {
  const s = act(w), x0 = e.x, y0 = e.y, T = clamp(dist(x0, y0, x, y) / 1500, 0.14, 0.34), t0 = now(e);
  e.setAnim('reeled');
  while (now(e) - t0 < T) {
    const k = ((now(e) - t0) / T) ** 2;
    pin(e, lerp(x0, x, k), lerp(y0, y, k));
    yield;
  }
  while (true) {
    pin(e, x, y);
    // Whoever gets there second does the honours.
    if ([s.lead, s.second].every((q) => q && dist(q.x, q.y, x, y) < 4)) clash(w, s, knocked(w, s));
    // (Whoever was first waits for the other one, however long that takes. Copper can hold one of them up on the way.)
    yield;
  }
}

/** The first voice makes it up as it goes along, and scores every line it takes. */
function* first(e: Enemy, w: World): Brain {
  const s = act(w);
  e.n['wound'] = e.n['coils'] = 0;
  if (e.n['sprung']) yield* spring(e, w);
  e.setAnim('stand');
  yield* rest(e, e.n['woke'] ? 0.15 : 1);
  e.n['woke'] = 1;
  if (lean(w) === GO) return yield* after(e, w);
  while (true) {
    // The first time through it is short, and slow enough to follow; the second is the same thing at speed. After that the answer comes in
    // alongside, wherever she has gone to get out of the way; and later on, every other time, in the mirror.
    const once = s.phrase === 0, fierce = !once && s.hp < s.max * CONTRARY, flip = fierce && s.phrase % 2 === 1, aside = s.phrase > 1 && !flip, n = once ? 2 : fierce ? 6 : 5;
    s.phrase++;
    s.beat = once ? BEAT * 1.5 : BEAT;
    if (flip) {
      // They take their places either side of the middle.
      const x = (e.x < 0 ? -1 : 1) * clamp(Math.abs(e.x), 210, 430), y = clamp(e.y, -190, 210);
      s.notes.push({ kind: 'bow', x0: -x, y0: y, x1: 0, y1: 0, at: -9, last: false, opens: false, aside: false });
      yield* glide(e, x, y, 0.62);
      e.face = x < 0 ? 0 : Math.PI;
      e.setAnim('bow');
      yield* rest(e, 0.4);
    }
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, spin = i > 0 && !last && w.toPlayer(e).d < 150;
      let t = quarry(w, e, i % 2 === 1), c = ruler(w, e.x, e.y, t.x, t.y, 230, 420, 760);
      if (last && flip) {
        // ...and meet in the middle of it.
        t = { x: e.x < 0 ? -36 : 36, y: clamp(w.player.y, -210, 230) };
        if (dist(t.x, t.y, e.x, e.y) < 130) t.y = e.y > 0 ? -190 : 190;
        const a = Math.atan2(t.y - e.y, t.x - e.x), L = dist(t.x, t.y, e.x, e.y) + POINT;
        c = { x1: e.x + Math.cos(a) * L, y1: e.y + Math.sin(a) * L, L };
      }
      const m = flip ? -1 : 1, x0 = e.x, y0 = e.y;
      s.notes.push({ kind: spin ? 'spin' : 'cut', x0: x0 * m, y0, x1: c.x1 * m, y1: c.y1, at: w.t, last, opens: i % 2 === 0 || last, aside: aside && !last });
      if (spin) {
        yield* pirouette(e, w, x0, y0);
        continue;
      }
      const ok = yield* cutAlong(e, w, { x0, y0, x1: c.x1, y1: c.y1, w: SCORE, warn: s.beat * 1.4, time: s.beat * 0.6, reach: POINT });
      if (!ok) {
        // The other one has already been told about this line, and will be along.
        stuck(w, s, e, 0.9);
        return;
      }
      w.hazard({ kind: 'shears.score', x: x0, y: y0, x2: c.x1, y2: c.y1, dur: 2.4, dmg: 0, r: 0 });
    }
    const out = breath(s.phrase, PUFF);
    s.puffed = out > 0.5;
    e.setAnim(s.puffed ? 'puff' : 'stand');
    yield* rest(e, s.beat * 1.25 + out);
    s.puffed = false;
  }
}

/** The same line, moved over to where she went to get away from it. Where it was the first time is the place to be. */
const ASIDE = 90;
const sidestep = (w: World, q: Note): void => {
  const a = Math.atan2(q.y1 - q.y0, q.x1 - q.x0), nx = -Math.sin(a), ny = Math.cos(a), p = w.player, d = ASIDE * ((p.x - q.x0) * nx + (p.y - q.y0) * ny < 0 ? -1 : 1);
  const A = w.arena.resolve(q.x0 + nx * d, q.y0 + ny * d, 28), x0 = A.x, y0 = A.y, c = ruler(w, x0, y0, q.x1 + nx * d, q.y1 + ny * d, 0, 120, 800);
  Object.assign(q, { x0, y0, x1: c.x1, y1: c.y1 });
};

/** The second voice says exactly what the first one said, a beat after it. */
function* echo(e: Enemy, w: World): Brain {
  const s = act(w);
  e.n['wound'] = e.n['coils'] = 0;
  if (e.n['sprung']) yield* spring(e, w);
  if (lean(w) === GO) return yield* beside(e, w);
  e.setAnim('stand');
  while (true) {
    const q = s.notes[0];
    if (!q || w.t < q.at + s.beat) {
      if (s.puffed && e.anim === 'stand') e.setAnim('puff');
      yield;
      continue;
    }
    s.notes.shift();
    if (q.kind === 'bow') {
      yield* glide(e, q.x0, q.y0, 0.62);
      e.face = q.x0 < 0 ? 0 : Math.PI;
      e.setAnim('bow');
      continue;
    }
    if (w.t > q.at + s.beat + 1.2) {
      e.setAnim('stand');
      continue;
    }
    if (q.kind === 'spin') {
      yield* pirouette(e, w, q.x0, q.y0);
      continue;
    }
    if (q.aside) sidestep(w, q);
    const ok = yield* cutAlong(e, w, {
      x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1, w: BROAD, warn: s.beat * 1.4, time: s.beat * 0.6, reach: POINT, short: q.last ? 50 : 0,
      passing: () => {
        if (!q.opens) return;
        const o = openSeam(w, s, lerp(q.x0, q.x1, 0.1), lerp(q.y0, q.y1, 0.1), q.x1, q.y1, 6, OPEN2);
        letGo(w, o.x, o.y, 3);
      },
    });
    if (!ok) {
      stuck(w, s, e, 0.9);
      return;
    }
    if (q.last) {
      e.setAnim('stand');
      yield* rest(e, s.beat * 1.4);
    }
  }
}

export const blade: EnemyDef = {
  id: 'blade', name: 'Go On, Then', about: 'Repeats the other one, a beat later. Thread both, and pull.',
  hp: 100, r: 25, mass: 40, speed: 0, weight: 0, contact: 0, cost: 99, loot: 0, rank: 'boss', kind: 'steel', thread: 'over',
  brain: (e, w) => (e.n['v'] ? echo(e, w) : first(e, w)),
  guard: points,
  onStrung: (e, w) => sfx(w, 'pierce_steel', e, 0.6),
  onHurt: (_e, w, n) => share(w, n),
  onTick: tick,
  onLand: (e, w, into) => {
    const s = act(w);
    if (!s.lead || !s.second || s.ph !== 1) return;
    const o = e === s.lead ? s.second : s.lead;
    if (into === o) clash(w, s, knocked(w, s));
    else if (into === s.screw && !o.yank && o.anim !== 'stuck') clash(w, s, SHUT);
  },
};

/** The pivot. Heavy, loose, and no use to anybody on its own. */
export const pivot: PropDef = { id: 'pivot', name: 'The Screw', about: 'Thread both blades, finish on this, and pull. That is a screw.', kind: 'steel', r: 17, solid: false, fixed: false, weight: 11, mass: 2.6 };

/** Where the numbers are called out. A long way off, so as to be drawn after everybody else. */
const counter: PropDef = { id: 'counter', r: 0, solid: false, fixed: true, weight: 0, mass: 1 };

function* unscrew(e: Enemy, w: World): Brain {
  const s = act(w), x0 = e.x, y0 = e.y, x1 = clamp(x0, -380, 380), y1 = clamp(y0, -170, 190), t0 = now(e), T = 1.7;
  rub(w, s, e);
  s.trail.length = 0;
  s.due = null;
  e.invuln = 9;
  e.setAnim('unscrew');
  let turns = 0;
  while (now(e) - t0 < T) {
    const k = (now(e) - t0) / T, u = smoothstep(0, 0.7, k);
    pin(e, lerp(x0, x1, u), lerp(y0, y1, u));
    e.n['turn'] = k;
    if (k > 0.2 + turns * 0.13) {
      turns++;
      sfx(w, 'pin_back', e, 1.4);
    }
    yield;
  }
  say(w, 1);
  s.screw = w.addProp(pivot, e.x, e.y + 6);
  s.screw.vx = w.rng.spread(160);
  s.screw.vy = 210;
  w.emit({ e: 'slam', x: e.x, y: e.y, power: 520 });
  for (const v of [0, 1]) {
    const b = w.spawn('blade', e.x + (v ? 22 : -22), e.y);
    b.maxHp = s.max;
    b.hp = s.hp;
    b.n['v'] = v;
    b.n['sprung'] = 1;
    b.brain = b.def.brain(b, w);
    if (v) s.second = b;
    else s.lead = b;
  }
  e.dead = true;
  s.whole = null;
}

/** Has this thread been through the hole in each of them? */
const threaded = (th: Thread, s: Act): boolean => s.lead !== null && s.second !== null && th.touched.has(s.lead.id) && th.touched.has(s.second.id);

/** Knocked together where they stand, more or less. */
const draw = (w: World, s: Act, a: Enemy, b: Enemy): void => {
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  for (const e of [a, b]) {
    rub(w, s, e);
    e.stun = 0;
    e.brain = drawn(e, w, x, y);
  }
};
/** One thread through both holes, and pulled: that is all a screw ever did. */
const hookPull = (w: World, s: Act, c: Cinch, th: Thread): void => {
  const a = s.lead, b = s.second, at = c.anchor.ent;
  if (!a || !b || a.dead || b.dead || a.yank || b.yank || s.ph !== 1 || !threaded(th, s)) return;
  if (at !== a && at !== b && (at === null || at !== s.screw)) {
    // It ends somewhere else. It still goes through the pair of them on the way.
    if (a.anim !== 'stuck') draw(w, s, a, b);
    return;
  }
  let last = c.flights.reduce((m, f) => Math.max(m, f.at), 0);
  for (const e of [a, b]) {
    if (e === at) continue;
    const L = dist(e.x, e.y, c.ax, c.ay);
    last = Math.max(last + 0.05, clamp(L / 2600, 0.16, 0.4));
    rub(w, s, e);
    e.guarding = false;
    e.yank = c.id;
    e.setAnim('reeled');
    c.flights.push({ ent: e, path: [e.x, e.y, c.ax, c.ay], len: Math.max(L, 1), s: 0, at: last, landed: false, struck: new Set(), dx: 0, dy: 0 });
    c.dur = Math.max(c.dur, last);
  }
};
/** Watches the thread. With nothing else strung, the world calls that an empty pull. The two of them do not. */
const hookTick = (w: World, s: Act): void => {
  const was = s.held, th = w.thread, both = s.ph === 1 && threaded(th, s);
  s.held = th;
  if (both && !s.both) sfx(w, 'loop', w.player);
  s.both = both;
  if (!was || was === th || w.player.pullT > 0 || was.beads.length || s.ph !== 1 || !threaded(was, s)) return;
  const [a, b] = [s.lead!, s.second!];
  if (a.dead || b.dead || a.yank || b.yank || a.anim === 'stuck') return;
  sfx(w, 'taut', w.player, 0.7);
  draw(w, s, a, b);
};

/** The thread runs from the place that was mended to whoever cut it. */
const tell = (w: World, t: { x: number; y: number }, e: Enemy, n: number): void => {
  e.flash = 0.12;
  w.emit({ e: 'spill', x: t.x, y: t.y, x2: e.x, y2: e.y - 60 });
  w.emit({ e: 'hit', ent: e, x: e.x, y: e.y - 60, amount: n, src: 'knot', kill: false, big: false });
  sfx(w, 'pierce_steel', e, 0.8);
};
/** Drawn shut, with a tug of the cloth. The colour does not come back yet: not while this is going on. */
const drawnShut = (w: World, t: Pick<Tear, 'x' | 'y' | 'dx' | 'dy' | 'len'>): void => {
  w.emit({ e: 'mat', x: t.x, y: t.y, r: 40 + t.len * 0.16 });
  for (const k of [-1, 1]) w.emit({ e: 'cross', x: t.x + t.dx * k * t.len * 0.36, y: t.y + t.dy * k * t.len * 0.36, r: 34 });
  sfx(w, 'mend', t);
};
/** Its work, undone. */
const undone = (w: World, s: Act, t: Tear): void => {
  const i = w.events.findIndex((e) => e.e === 'mend' && e.ent === t);
  if (i >= 0) w.events.splice(i, 1);
  drawnShut(w, t);
  if (!s.seams.includes(t) || s.over) return;
  if (s.ph === 2) {
    folded(w, s, t);
    return;
  }
  darn(w, s, t);
  const it = lean(w) === GO ? sunkIn(s, t) : null;
  if (it) {
    // With them in it.
    it.stun = Math.max(it.stun, HELD);
    it.setAnim('held');
    share(w, Math.round(s.max * CLAMP));
    sfx(w, 'taut', it, 1.2);
    w.freeze(0.08);
  }
  const e = it ?? s.whole ?? (s.lead && s.second ? (dist(s.lead.x, s.lead.y, t.x, t.y) < dist(s.second.x, s.second.y, t.x, t.y) ? s.lead : s.second) : null);
  if (!e || e.invuln > 0) return;
  const n = Math.round(s.max * MEND[lean(w)]! * (1 + clamp((w.t - s.began - KEEN[s.ph]) / BLUNT, 0, DULL[lean(w)]!)));
  share(w, n);
  tell(w, t, e, n);
};
const hooks = (s: Act): Hooks => ({
  tick: (w) => hookTick(w, s),
  pull: (w, c, th) => hookPull(w, s, c, th),
  knot: (w, c) => {
    if (s.ph === 2 && s.whole !== null && c.anchor.ent === s.whole) tugged(w, s, s.whole, c.total);
  },
  mend: (w, m) => undone(w, s, m.tear),
});

// ------------------------------------------------------------------ three: the coat

/** Half of the front, laid flat with its sleeve out, as a pattern is. The other half is the fold's business. Last figure: eyelets. */
export const HALF: readonly (readonly [x0: number, y0: number, x1: number, y1: number, eyelets: number])[] = [
  [0, -250, 156, -222, 0],
  [156, -222, 336, 8, 6],
  [336, 8, 268, 62, 0],
  [268, 62, 140, -86, 4],
  [140, -86, 226, 252, 7],
  [226, 252, 0, 252, 4],
  [0, 252, 0, -250, 0],
];
/** The lines that come open, and so can be sewn; and the one straight up the front, which is only ever cut. */
export const SEAMS: readonly number[] = HALF.flatMap((q, i) => (q[4] ? [i] : [])), FRONT = HALF.length - 1;
/** One cut every this many seconds, and the chalk for it is down this long before. */
const PACE = 1.36, AHEAD = 1.7, STROKE = 0.84;
/** Cut on purpose, these take more closing than the ones they made in a temper. */
const FIRM = 1.45;
/** Leaning on a word, they do one line at a time. How much warning there is of it; how long they are any use to nobody, if they come to grief on it. */
const NOTICE = 1.2, GRIEF = 1.4;
/** Leaning on "then": and *then* it is her turn, for as long as that takes her; or for this long. */
const HERS = 5;
/** Leaning on "go": how long they will stand there and look at her before they pick one for themselves, the first time and after that; and how much closing it takes, if it was cut where she went. */
const AFTER = [3.2, 2] as const, FITS = 0.95;
/** Which line of the coat a line of hers goes along, near enough, on whichever side of the fold; or -1. */
const alongside = (q: Path): number => {
  let best = 64, out = -1;
  for (const i of SEAMS) for (const m of [1, -1]) {
    const o = HALF[i]!, a = Math.atan2(q.y1 - q.y0, q.x1 - q.x0), b = Math.atan2(o[3] - o[1], (o[2] - o[0]) * m), d = Math.sqrt(segDist2((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, o[0] * m, o[1], o[2] * m, o[3]));
    if (d >= best || Math.abs(Math.sin(a - b)) > 0.42) continue;
    best = d;
    out = i;
  }
  return out;
};
/** On the fold: whatever is done on this side is done on that side too. It was always going to work both ways. */
const folded = (w: World, s: Act, t: Tear): void => {
  const c = s.coat.find((q) => q.t.includes(t)), e = s.whole;
  if (!c || c.sewn) return;
  settled(w, s, c, t);
  if (!e) return;
  e.stun = Math.max(e.stun, s.line === c.i ? 1.1 : 0.3);
  if (s.line === c.i) e.setAnim('jam');
};
/** That is that line done with, however it was done: by her, `t`; or, as it turned out, by them. */
const settled = (w: World, s: Act, c: Fold, t: Tear | null): void => {
  c.sewn = true;
  const q = HALF[c.i]!, e = s.whole, left = s.coat.filter((f) => !f.sewn).length, was = s.hp, l = dist(q[0], q[1], q[2], q[3]), x = (q[0] + q[2]) / 2, y = (q[1] + q[3]) / 2;
  for (const m of [1, -1]) w.hazard({ kind: 'shears.sewn', x: q[0] * m, y: q[1], x2: q[2] * m, y2: q[3], dur: 1e9, dmg: 0, r: 0, data: c.i + (m > 0 ? 0 : 8) });
  for (const o of c.t) if (o && o !== t && !o.dead) {
    o.dead = true;
    if (t) w.emit({ e: 'spill', x: t.x, y: t.y, x2: o.x, y2: o.y });
    drawnShut(w, o);
  }
  // It was never cut.
  if (!t && !c.t[0]) for (const m of [1, -1]) drawnShut(w, { x: x * m, y, dx: ((q[2] - q[0]) / l) * m, dy: (q[3] - q[1]) / l, len: l });
  s.hp = Math.round((s.max * HUSH * left) / s.coat.length);
  if (e) tell(w, t ?? { x: e.x < 0 ? -x : x, y }, e, was - s.hp);
  if (!left) s.over = true;
};

/** They do not feel it any more. The cloth does: everything that is open gives, and they have to stop. With nothing open, they do not even look round. */
const tugged = (w: World, s: Act, e: Enemy, total: number): void => {
  if (s.over) return;
  const n = Math.round(total * 0.4);
  let felt = false;
  for (const c of s.coat) {
    const open = c.sewn ? [] : c.t.filter((t): t is Tear => t !== null && !t.dead && !t.mending);
    if (!open.length) continue;
    // The nearer one shows it. The other is the same seam.
    const t = open.reduce((m, q) => (dist(q.x, q.y, e.x, e.y) < dist(m.x, m.y, e.x, e.y) ? q : m));
    w.strain(t, n);
    w.emit({ e: 'spill', x: e.x, y: e.y - 40, x2: t.x, y2: t.y });
    felt = true;
  }
  if (!felt) {
    s.slack += n;
    sfx(w, 'guard', e);
    return;
  }
  if (w.t < s.braced) return;
  s.braced = w.t + BRACED;
  e.stun = Math.max(e.stun, 1.1);
  if (!e.n['wound']) e.setAnim('jam');
};

/** Round and round it, one line at a time, until there is nothing left to cut. They leave alone whatever has been sewn. */
function* tailor(e: Enemy, w: World): Brain {
  const s = act(w), W = GRAND, sewn = (i: number): boolean => s.coat.some((c) => c.i === i && c.sewn);
  let tx = HALF[0]![0], ty = HALF[0]![1], ang = Math.PI / 2 - 0.4;
  e.setAnim('stand');
  yield* rest(e, 0.8);
  for (let round = 0; ; round++) {
    const todo = HALF.map((_, i) => i).filter((i) => i === FRONT || (round ? HALF[i]![4] > 0 && !sewn(i) : true));
    const t0 = now(e) + AHEAD, lines: Tele[][] = [], ghost = w.hazard({ kind: 'shears.ghost', x: 0, y: 0, dur: 1e9, dmg: 0, r: 0 });
    if (s.pattern) s.pattern.data = HALF.reduce((m, _, i) => (todo.includes(i) ? m : m | (1 << i)), 0);
    let fx = tx, fy = ty, fa = ang, wx = tx, wy = ty, begun = -1, told = -1;
    for (let j = 0; j < todo.length; ) {
      const t = now(e);
      while (lines.length < todo.length && t > t0 + lines.length * PACE - AHEAD) {
        const k = lines.length, i = todo[k]!, q = HALF[i]!, dur = Math.max(0.3, t0 + k * PACE - t), front = i === FRONT;
        lines.push(sewn(i) ? [] : (front ? [1] : [1, -1]).map((m) => mark(w, e, w.chalkLine(e.id, q[0] * m, q[1], q[2] * m, q[3], front ? W * 1.4 : W, dur))));
      }
      const i = todo[j]!, q = HALF[i]!, front = i === FRONT, a = Math.atan2(q[3] - q[1], q[2] - q[0]), u = (t - t0 - j * PACE) / STROKE, done = sewn(i);
      s.line = !done && u >= 0 ? i : -1;
      if (done) for (const l of lines[j] ?? []) l.gone = true;
      if (u < 0) {
        // Over to where the next one starts, turning on its points.
        const k = smoothstep(-(PACE - STROKE) / STROKE, -0.06, u);
        tx = lerp(fx, q[0], k);
        ty = lerp(fy, q[1], k);
        ang = lerpAngle(fa, a, k);
        e.setAnim('turn');
      } else if (done) {
        // Somebody has been here. It has a look.
        e.setAnim('look');
      } else {
        e.setAnim('work');
        if (begun !== j) {
          begun = j;
          sfx(w, 'snip', e, 0.7);
          for (const l of lines[j]!) l.full = true;
          wx = q[0];
          wy = q[1];
        }
        const k = Math.min(1, u), v = (k * k * (3 - 2 * k) + k) / 2, half = front ? W * 0.7 : W / 2, dx = Math.cos(a), dy = Math.sin(a), len = dist(q[0], q[1], q[2], q[3]), p = w.player;
        tx = lerp(q[0], q[2], v);
        ty = lerp(q[1], q[3], v);
        ang = a;
        for (const [n, m] of (front ? [1] : [1, -1]).entries()) {
          w.cutThread(wx * m, wy, tx * m, ty);
          const along = (p.x * m - q[0]) * dx + (p.y - q[1]) * dy, tip = v * len;
          if (inLane(p.x * m, p.y, q[0], q[1], dx, dy, len, half * 2, tip - 72, tip + 14)) w.hurt(front ? 2 : 1, (q[0] + dx * along) * m, q[1] + dy * along);
          const c = lines[j]![n]!.c;
          if (c.kind === 'line') {
            c.x = q[2] * m;
            c.y = q[3];
            c.x2 = tx * m;
            c.y2 = ty;
          }
        }
        wx = tx;
        wy = ty;
        if (told !== j && k > 0.8) {
          told = j;
          const f = s.coat.find((o) => o.i === i);
          for (const [n, m] of [1, -1].entries()) {
            if (!f) break;
            const o = (f.t[n] ??= openSeam(w, s, q[0] * m, q[1], q[2] * m, q[3], q[4], 99, FIRM));
            if (s.slack) o.strain = Math.max(1, o.strain - s.slack);
            for (let h = 0; h < (round ? 1 : 2); h++) clipping(w, o.x, o.y, o.ang + (m * Math.PI) / 2 + (h - 0.5) * 0.9, 74, h);
          }
          if (f) s.slack = 0;
        }
      }
      if (u >= 1) {
        for (const l of lines[j]!) l.gone = true;
        if (s.pattern) s.pattern.data |= 1 << i;
        j++;
        fx = tx;
        fy = ty;
        fa = ang;
      }
      e.face = e.n['a'] = ang;
      const b = w.arena.resolve(tx - Math.cos(ang) * REACH, ty - Math.sin(ang) * REACH, 30);
      pin(e, b.x, b.y);
      ghost.x = -b.x;
      ghost.y = b.y;
      ghost.data = Math.PI - ang;
      yield;
    }
    ghost.dead = true;
    s.line = -1;
    // Looks at what it has done, and at what somebody else has.
    e.setAnim('stand');
    yield* rest(e, round ? 0.7 : 1.5);
  }
}

/** The same coat, one line of it at a time; and they mind what she does about it. A line they come to grief on has not been cut, and is as good as sewn. */
function* fitting(e: Enemy, w: World): Brain {
  const s = act(w), then = lean(w) === THEN;
  let x = HALF[0]![0], y = HALF[0]![1], a = Math.PI / 2 - 0.4, last: Fold | null = null;
  // Points there, and pointing that way.
  const put = (): void => {
    e.face = e.n['a'] = a;
    const b = w.arena.resolve(x - Math.cos(a) * REACH, y - Math.sin(a) * REACH, 30);
    pin(e, b.x, b.y);
  };
  w.hazard({ kind: 'shears.ghost', x: 0, y: 0, dur: 1e9, dmg: 0, r: 0, tick: (h) => {
    h.x = -e.x;
    h.y = e.y;
    h.data = Math.PI - (e.n['a'] ?? 0);
  } });
  e.setAnim('stand');
  yield* rest(e, 0.8);
  for (let n = 0; ; n++) {
    // Off the work, and out of her light, until she has done something.
    const at = Math.hypot(x, y) || 1, far = last ? 200 : 0, ox = x + (x / at) * far, oy = y + (y / at) * far;
    let left = then ? (last && !last.sewn ? HERS : 0) : AFTER[n ? 1 : 0]!, was = now(e);
    e.n['coils'] = 0;
    while (left > 0 && !s.led) {
      const t = now(e), k = 1 - Math.exp(-4 * (t - was));
      // (Again, every time: she will have given it a tug.)
      e.setAnim('look');
      left -= t - was;
      was = t;
      if (last?.sewn && then) left = Math.min(left, 0.6);
      x = lerp(x, ox, k);
      y = lerp(y, oy, k);
      put();
      yield;
    }
    // Which one, and which way along it.
    const led: Act['led'] = s.led, c: Fold | undefined = led?.c.sewn === false ? led.c : next(s, last);
    s.led = null;
    if (!c) return yield* still();
    const h = HALF[c.i]!, { drop, ...q } = led?.c === c ? past(w, s, led) : { x0: h[0], y0: h[1], x1: h[2], y1: h[3], drop: null }, L = dist(q.x0, q.y0, q.x1, q.y1), to = Math.atan2(q.y1 - q.y0, q.x1 - q.x0), dx = Math.cos(to), dy = Math.sin(to), sides = [1, -1].map((m) => twin(q, m));
    const lanes = sides.map((o) => mark(w, e, w.chalkLine(e.id, o.x0, o.y0, o.x1, o.y1, GRAND, NOTICE))), crossed = then ? crossing(w, ...sides) : null, fx = x, fy = y, fa = a, t1 = now(e);
    for (const l of lanes) l.on = c;
    s.due = drop;
    for (let t0 = t1; now(e) - t0 < NOTICE && !c.sewn; ) {
      e.setAnim('turn');
      if (crossed?.()) t0 = afterYou(w, e, NOTICE, sides, ...lanes);
      const k = smoothstep(0, 0.6, now(e) - t1);
      x = lerp(fx, q.x0, k);
      y = lerp(fy, q.y0, k);
      a = lerpAngle(fa, to, k);
      put();
      yield;
    }
    last = c;
    // (She has seen to that one.)
    if (c.sewn) {
      s.due = null;
      continue;
    }
    // Both sides at once.
    sfx(w, 'snip', e, 0.7);
    for (const l of lanes) l.full = true;
    s.mouth = null;
    s.line = c.i;
    const halt = halted(w, e);
    let grief = false, clear = -Infinity;
    for (let t0 = now(e), k = 0, u0 = 0; k < 1 && !c.sewn && !grief; ) {
      e.setAnim('work');
      k = Math.min(1, (now(e) - t0) / (STROKE * clamp(L / 300, 0.7, 1.4)));
      const u = (k * k * (3 - 2 * k) + k) / 2, p = w.player;
      a = to;
      x = lerp(q.x0, q.x1, u);
      y = lerp(q.y0, q.y1, u);
      if (halt()) clear = u * L;
      for (const [i, o] of sides.entries()) {
        const X = (v: number): number => lerp(o.x0, o.x1, v), Y = (v: number): number => lerp(o.y0, o.y1, v), m = i ? -1 : 1, on = (p.x * m - q.x0) * dx + (p.y - q.y0) * dy, l = lanes[i]!.c;
        if (then) bite(w, s, e, X(u0), Y(u0), X(u), Y(u));
        if (inLane(p.x * m, p.y, q.x0, q.y0, dx, dy, L, GRAND, Math.max(clear, u * L - 72), u * L + 14)) w.hurt(1, (q.x0 + dx * on) * m, q.y0 + dy * on);
        if (l.kind === 'line') [l.x, l.y, l.x2, l.y2] = [o.x1, o.y1, X(u), Y(u)];
      }
      u0 = u;
      grief = holding(s) && !shuts(w, ...sides.map((o) => ({ ...o, x0: lerp(o.x0, o.x1, u), y0: lerp(o.y0, o.y1, u) }))).length;
      put();
      yield;
    }
    const b = led ? w.thread.strokes.indexOf(led.s) : -1;
    if (b >= 0 && !w.thread.drawing) w.snap('cut', b + 1);
    for (const l of lanes) l.gone = true;
    s.line = -1;
    s.due = null;
    if (s.pattern) s.pattern.data |= 1 << c.i;
    if (c.sewn) continue;
    if (grief) {
      choke(w, s, e);
      daze(w, s, e, GRIEF, 'choke');
    } else if (drop?.fold) {
      // They meet in the middle.
      s.shy = false;
      w.emit({ e: 'deflect', ent: e, x: 0, y, dx, dy, hurt: false });
      w.emit({ e: 'slam', x: 0, y, power: 480 });
      sfx(w, 'snip', e, 1.2);
      w.freeze(0.06);
      w.slowmo(0.4, 0.3);
      daze(w, s, e, GRIEF, 'meet');
    } else if (!drop || !(yield* drops(e, w, drop))) {
      for (const [i, m] of [1, -1].entries()) {
        const o = (c.t[i] ??= openSeam(w, s, h[0] * m, h[1], h[2] * m, h[3], h[4], 99, led ? FITS : FIRM));
        if (s.slack) o.strain = Math.max(1, o.strain - s.slack);
        for (let j = 0; j < 2; j++) clipping(w, o.x, o.y, o.ang + (m * Math.PI) / 2 + (j - 0.5) * 0.9, 74, j);
      }
      s.slack = 0;
      continue;
    }
    settled(w, s, c, null);
    yield;
    e.n['wound'] = 0;
    if (e.n['in']) yield* climb(e, w, s);
    x = e.x + Math.cos(a) * REACH;
    y = e.y + Math.sin(a) * REACH;
  }
}
/** The next line of the coat round from this one that wants doing; the ones that have been cut already come last. */
const next = (s: Act, last: Fold | null): Fold | undefined => {
  const k = last ? s.coat.indexOf(last) + 1 : 0, all = [...s.coat.slice(k), ...s.coat.slice(0, k)].filter((q) => !q.sewn);
  return all.find((q) => !q.t[0]) ?? all[0];
};

/** The blades go and find their pivot, and put themselves back together. */
function* rejoin(w: World, s: Act): Generator<void, void, void> {
  const a = s.lead!, b = s.second!;
  for (const e of [a, b]) {
    rub(w, s, e);
    e.invuln = 9;
    e.stun = 0;
    e.setAnim('glide');
    e.brain = still();
  }
  s.notes.length = s.trail.length = 0;
  s.hushed = true;
  // For whoever is playing the band.
  w.n['hush'] = 1;
  sfx(w, 'hush', { x: 0, y: 0 });
  // A clean piece of cloth.
  closeOld(w, s, 0);
  for (const h of s.darns) h.dur = Math.min(h.dur, h.t + 1);
  s.darns = [];
  s.pattern = w.hazard({ kind: 'shears.pattern', x: 0, y: 0, dur: 1e9, dmg: 0, r: 0, data: 0 });
  const x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y, q = s.screw, qx = q?.x ?? 0, qy = q?.y ?? -60, x = 0, y = -262, T = 2.2, t0 = w.t;
  while (w.t - t0 < T) {
    const k = smoothstep(0, 0.8, (w.t - t0) / T);
    if (w.t - t0 > T * 0.62) for (const e of [a, b]) e.setAnim('join');
    if (!a.yank) pin(a, lerp(x0, x - 22, k), lerp(y0, y, k));
    if (!b.yank) pin(b, lerp(x1, x + 22, k), lerp(y1, y, k));
    if (q && !q.dead && !q.yank) {
      q.x = lerp(qx, x, k);
      q.y = lerp(qy, y, k);
      q.vx = q.vy = 0;
    }
    yield;
  }
  a.dead = b.dead = true;
  if (q) q.dead = true;
  s.lead = s.second = s.screw = null;
  const e = w.spawn('shears', x, y);
  e.maxHp = s.max;
  e.hp = s.hp;
  e.n['last'] = 1;
  s.whole = e;
  sfx(w, 'snip', e, 0.6);
}

// ------------------------------------------------------------------ what falls off

/** Nobody is shouting any more. It stops, and has a think; and then it goes and sits by her. */
function* comeBack(e: Enemy, w: World, i: number): Brain {
  stop(e);
  e.setAnim('look');
  yield* wait(e, 0.5 + i * 0.22);
  const near = 92 + (e.id % 6) * 17;
  while (true) {
    const p = w.toPlayer(e);
    if (p.d > near + (e.anim === 'sit' ? 90 : 0)) {
      e.setAnim('walk');
      e.n['hx'] = p.x;
      e.n['hy'] = p.y;
      go(e, w, p.x, p.y, Math.min(120, 40 + (p.d - near) * 0.5), 6);
    } else {
      stop(e);
      e.setAnim('sit');
    }
    yield;
  }
}

/** A scrap, with everything it owns in a spotted handkerchief. It has been told to go, and it is going. */
export const offcut: EnemyDef = {
  id: 'offcut', name: 'Offcut', about: 'Told to go, and going. String it before it reaches the edge.', kind: 'fluff', hp: 8, r: 13, mass: 0.5, speed: 52, weight: 5, contact: 0, cost: 1, loot: 0.3,
  *brain(e, w) {
    const s = act(w), hx = e.n['hx'] ?? 1, hy = e.n['hy'] ?? 0, i = e.n['i'] ?? 0;
    e.face = Math.atan2(hy, hx);
    e.setAnim('lie');
    yield* wait(e, 0.4 + i * 0.12);
    e.setAnim('up');
    yield* wait(e, 0.3);
    let look = clock(e) + 1.1 + w.rng.range(0, 0.5);
    while (true) {
      if (s.hushed) {
        yield* comeBack(e, w, i);
        return;
      }
      const q = w.enemies.find((o) => o.id === e.n['ahead'] && !o.dead && !o.strung && !o.yank);
      // Every so often the one in front stops and looks back. The rest bump into it.
      if (!q && clock(e) > look) {
        stop(e);
        e.setAnim('look');
        yield* wait(e, 0.6);
        look = clock(e) + w.rng.range(1.6, 2.6);
      }
      e.setAnim('walk');
      if (q) {
        const dx = q.x - hx * 30 - e.x, dy = q.y - hy * 30 - e.y, d = Math.hypot(dx, dy);
        if (d < 5) {
          stop(e);
          e.setAnim('wait');
        } else go(e, w, dx, dy, Math.min(104, 26 + d * 2.4), 9);
      } else go(e, w, hx, hy, e.def.speed, 6);
      if (e.n['wall'] && !q) break;
      yield;
    }
    stop(e);
    e.setAnim('off');
    yield* wait(e, 0.62);
    e.dead = true;
  },
};

// ------------------------------------------------------------------ the end of it

/** How long the rest of the coat takes to sew itself: shoulders and cuffs, and then up the front. */
export const SEWING = 1.2, FRONTING = 0.6;

/** The shears are put down, side by side, next to what they have been cutting. What she did not get round to is sewn for her, and it gets its buttons. */
function* finish(w: World, s: Act, last: Tear): Generator<void, void, void> {
  const e = s.whole, t0 = w.t, at = (): number => w.t - t0;
  if (e) {
    rub(w, s, e);
    e.invuln = 1e9;
    e.stun = 0;
    e.setAnim('done');
    e.brain = still();
  }
  s.hushed = true;
  s.led = null;
  if (e) e.n['wound'] = e.n['coils'] = 0;
  for (const h of w.hazards) if (h.kind === 'shears.ghost' || h.kind === 'shears.score') h.dead = true;
  w.slowmo(0.25, 0.9);
  // Beside the coat, on the side away from her, so that whoever is looking can see all of it.
  const ex = e?.x ?? 0, ey = e?.y ?? 0, x1 = w.player.x > 0 ? -520 : 520;
  let coat: Hazard | null = null, sew = 0;
  /** Whatever is still in her hand goes into it. It is all the same thread. */
  const given = (): void => {
    const th = w.thread, z = th.strokes[th.strokes.length - 1];
    if (!z || w.player.state !== 'free') return;
    w.emit({ e: 'slip', x: z.x1, y: z.y1, lost: 0 });
    for (const b of th.drop(th.strokes.length)) b.ent.strung = 0;
  };
  const cues: [number, () => void][] = [
    [0.7, () => {
      // From here on it is all one coat.
      coat = w.hazard({ kind: 'shears.coat', x: 0, y: 0, dur: 1e9, dmg: 0, r: 0 });
      for (const h of w.hazards) if (h.kind === 'shears.sewn' || h === s.pattern) h.dead = true;
      closeOld(w, s, 0);
      given();
      sfx(w, 'stitch', { x: 160, y: -230 }, 0.8);
    }],
    [1.1, () => sfx(w, 'stitch', { x: -200, y: 30 }, 0.8)],
    [1.5, () => {
      if (!e) return;
      e.setAnim('fall');
      sfx(w, 'boss_die', e, 0.7);
      s.screw = w.addProp(pivot, e.x + 10, e.y + 8);
      s.screw.vx = 130;
      s.screw.vy = 90;
    }],
    [1.9, () => sfx(w, 'stitch', { x: 0, y: 100 }, 0.8)],
    [2.0, () => { if (e) w.emit({ e: 'slam', x: e.x - 50, y: e.y, power: 200 }); }],
    [2.46, () => { if (e) w.emit({ e: 'slam', x: e.x - 50, y: e.y + 20, power: 160 }); }],
    ...Array.from({ length: 5 }, (_, i): [number, () => void] => [2.6 + i * 0.13, () => sfx(w, 'button5', { x: 0, y: 0 }, 0.8)]),
    // Morning comes down the cloth from the top.
    [3.7, () => {
      given();
      last.dead = true;
      w.emit({ e: 'mend', ent: new Tear(w.id(), { x: 0, y: -760, ang: 0, eyelets: 1 }), x: 0, y: -760, clean: false, sewn: 0, last: true });
    }],
  ];
  while (at() < 5.5) {
    while (cues.length && at() >= cues[0]![0]) cues.shift()![1]();
    // Off the work first, so as not to tread on it.
    if (e && at() < 1.5) {
      const k = smoothstep(0.3, 1.4, at());
      pin(e, lerp(ex, x1, k), lerp(ey, 40, k));
    }
    // Everything that was told to go comes in under the thread, a few at a time.
    if (coat && at() > 0.8 + sew * 0.09) {
      const o = w.enemies.find((q) => q.def.id === 'offcut' && !q.dead && !q.yank);
      if (o) w.kill(o, 'mend', 0, 0, true);
      sew++;
    }
    keepTime(s);
    yield;
  }
  w.clear();
  // Clearing sweeps the cloth. Not this.
  if (coat) w.hazards.push({ ...(coat as Hazard), id: w.id(), dead: false });
  w.dropButtons(0, -40, 32);
}

// ------------------------------------------------------------------ the room

/** The only cloth in the whole quilt that has never been cut: a length of green melton, laid out on the table for something. */
const seen = new WeakSet<Emb>();
const LENGTH: FloorPalette = {
  ground: [{ color: 0x46776b, weave: 3 as Weave, print: 3 as Print, color2: 0x427166, color3: 0x518276, scale: 40 }],
  accent: [{ color: 0x46776b, weave: 3 as Weave }],
  binding: { color: 0x2f4a4a, weave: 6 as Weave },
  quilting: 0xb9cfc0, scatterCount: 30, plain: true,
  scatter: (e, x, y, r) => {
    if (!seen.has(e)) {
      seen.add(e);
      // Brass tacks along the edge of the table, for measuring by.
      for (let i = 0; i <= 72; i++) {
        const u = -720 + i * 20, big = i % 8 === 0, half = i % 4 === 0;
        for (const s of [-1, 1]) {
          const v = 382 * s;
          if (big) e.knot(u, v - 4 * s, 3.4, 0xc9b27a, { gloss: 1 });
          e.line(u, v, u, v - (big ? 20 : half ? 13 : 7) * s, 0xb9cfc0, { w: 1.5, shadow: 0.3 });
        }
      }
    }
    if (Math.abs(x) < 380 && Math.abs(y) < 300 && r.chance(0.6)) return;
    const k = r.next(), a = r.angle(), c = Math.cos(a), n = Math.sin(a);
    if (k < 0.4) {
      // A pin somebody will find later, with a foot.
      e.line(x, y, x + c * 24, y + n * 24, 0xc4ced6, { w: 1.3, gloss: 1 });
      e.bead(x, y, 2.9, r.pick([0xe9e2d2, 0x7fa3c0, 0xd9c27a, 0x9a86a8]));
    } else if (k < 0.7) {
      for (let i = 0; i < 3; i++) e.line(x + c * i * 9 - n * 5, y + n * i * 9 + c * 5, x + c * i * 9 + n * 5, y + n * i * 9 - c * 5, 0xc3d8cc, { w: 1.6, shadow: 0.2, gloss: 0 });
    } else if (k < 0.88) {
      e.line(x - 5, y - 5, x + 5, y + 5, 0xc3d8cc, { w: 1.7, shadow: 0.2, gloss: 0 });
      e.line(x - 5, y + 5, x + 5, y - 5, 0xc3d8cc, { w: 1.7, shadow: 0.2, gloss: 0 });
    } else for (let i = 0; i < 4; i++) e.line(x + r.spread(9), y + r.spread(7), x + r.spread(9), y + r.spread(7), r.pick([0xe9dfc6, 0x8fb0a4, 0xc9b27a]), { w: 1.3 });
  },
};
/** One lamp over the table, and nobody else up. */
const LAMP: Mood = {
  ambient: 0x7f8fc4, ambientK: 0.54, key: 0xfff0d6, keyK: 0.98, keyDir: [-0.56, -0.6, 0.58],
  void0: 0x0a0914, void1: 0x171528, lift: [0, 0, 0.012], gain: [1.03, 1, 0.98], sat: 1.04, contrast: 1.07, vignette: 0.5, bloom: 0.32,
};

export const SHEARS: BossDef | null = {
  id: 'shears', saying: 'Then go', band: 3, music: 'shears',
  mask: ['#########', '#########', '#########', '#########', '#########'],
  start: { x: 0, y: 260 },
  enemies: [shears, blade, offcut], props: [pivot], floor: LENGTH, mood: LAMP,
  lines: ['Then go.', 'Go on, then.', ''],
  leans: [
    { id: 'turn', saying: '*Then* go', about: 'It takes your lines in the order you laid them. Three, nearest first, is more than it can chew.' },
    { id: 'after', saying: 'Then *go*', about: 'It comes wherever you go, a beat behind, and it can\'t stop where you stop. Stop just short of something.' },
  ],
  setup: (w, d) => {
    const s = act(w), e = w.spawn('shears', 0, -110);
    s.d = d;
    s.max = s.hp = e.maxHp = e.hp = Math.round(strainAt(d) * 59);
    s.whole = e;
    w.hooks.push(hooks(s));
    if (lean(w) === GO) {
      w.hooks.push(tracks(s));
      w.hazard({ kind: 'shears.tracks', x: 0, y: 0, dur: Infinity, dmg: 0, r: 0 });
    }
    if (lean(w) === THEN) {
      w.hooks.push(mouthful(s));
      w.hazard({ kind: 'shears.turns', x: 0, y: 0, dur: Infinity, dmg: 0, r: 0 });
      w.addProp(counter, 0, 9999);
    }
    w.boss = { name: 'Then go', hp: s.hp, max: s.max, phase: 0 };
    // Never opens. While it is here, no mend is the last one.
    w.addTear({ x: 0, y: 0, ang: 0, eyelets: 1, opensAt: Infinity });
    // Shears do not rip. They leave a slit, and the slit stays the width they left it.
    w.hazard({ kind: 'shears.slits', x: 0, y: 0, dur: Infinity, dmg: 0, r: 0, tick: () => { for (const t of s.seams) t.gape = Math.min(t.gape, s.hushed ? 0.56 : 0.72); } });
  },
  *script(w) {
    const s = act(w), b = w.boss!, last = w.tears[0]!;
    let scene: Generator<void, void, void> | null = null;
    say(w, 0);
    while (!s.over) {
      keepTime(s);
      if (s.seams.some((t) => t.dead)) s.seams = s.seams.filter((t) => !t.dead);
      if (s.lead && s.second) for (const [e, o] of [[s.lead, -13], [s.second, 13]] as const) if (e.anim === 'stuck' && e.stun > 0 && !e.yank) pin(e, e.n['mx']! + o, e.n['my']!);
      // (Nor can anything hold them up halfway through coming apart, if they are leaning on a word.)
      if (lean(w) && s.whole?.anim === 'unscrew') s.whole.stun = 0;
      // Two sides of one seam.
      for (const { t: [p, q] } of s.coat) if (p && q && !p.dead && !q.dead) p.strain = q.strain = Math.min(p.strain, q.strain);
      b.hp = s.hp;
      // Never leave her with nothing to throw.
      s.spare -= w.dt;
      if (s.spare <= 0) {
        s.spare = 1.5;
        let loose = 0;
        for (const e of w.enemies) if (e.def.id === 'offcut' && !e.strung && !e.yank) loose++;
        const from = s.whole ?? (w.rng.chance(0.5) ? s.lead : s.second);
        if (from && !from.yank) for (let i = loose; i < 6; i++) clipping(w, from.x, from.y, w.rng.angle(), w.rng.range(100, 160), i);
      }
      if (s.ph === 0 && s.hp <= Math.round(s.max * PART) && !s.whole!.yank) {
        s.ph = b.phase = 1;
        s.began = w.t;
        w.slowmo(0.35, 0.5);
        s.whole!.stun = 0;
        s.whole!.brain = unscrew(s.whole!, w);
      } else if (s.ph === 1 && s.lead && s.second && s.hp <= Math.round(s.max * HUSH) && !s.lead.yank && !s.second.yank) {
        s.ph = b.phase = 2;
        say(w, 2);
        w.slowmo(0.3, 0.7);
        scene = rejoin(w, s);
      }
      if (scene?.next().done) scene = null;
      yield;
    }
    b.hp = 0;
    yield* finish(w, s, last);
  },
};
