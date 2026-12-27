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
import type { BossDef } from '../biomes/types.ts';
import { EYELET_GAP, type Enemy, type EnemyDef, type Guard, type Prop, type PropDef, Tear } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Brain, Chalk, Hazard } from '../../sim/types.ts';
import type { Cinch } from '../../sim/cinch.ts';
import type { Thread } from '../../sim/thread.ts';
import type { Hooks } from '../../sim/hooks.ts';
import { clock, go, stop, wait } from '../../sim/brain.ts';
import { TAU, angleDiff, clamp, dist, lerp, lerpAngle, segDist2, segIntersect, smoothstep } from '../../core/math.ts';
import { strainAt } from '../../run/rooms.ts';
import type { FloorPalette } from '../../art/floors.ts';
import type { Emb, Print, Weave } from '../../art/emb.ts';
import type { Mood } from '../../gfx/renderer.ts';

/** From the middle of the body to the points: the pair, and one blade. */
const REACH = 96, POINT = 74;
/** How much of the bar is left when they unscrew, when they start answering in contrary motion, and when they stop talking. */
const PART = 0.73, CONTRARY = 0.53, HUSH = 0.35;
/** What sewing up one of its cuts takes off it. */
const MEND = 0.03;
/** Steel goes blunt on other people's stitches. An act that drags costs them more for every mend: seconds before that starts (whole, unscrewed), and how long until it is double. */
const KEEN = [30, 35] as const, BLUNT = 30;
/** How many cuts may lie open before the cloth closes over the oldest by itself: with the pair, and with the two of them. */
const OPEN = 4, OPEN2 = 6;
/** How wide a cut is: the pair of them, running open; the first blade, which only scores the line, and the second, which opens it; and the last act, when there is all the time in the world. */
const WIDE = 92, SCORE = 54, BROAD = 92, GRAND = 92;
/** Nobody can keep that up. After so many rounds of it they start having to stop for breath, longer each time. */
const breath = (rounds: number, from: number): number => clamp((rounds - from) * 0.3, 0, 2.4);
const PUFF = 8;
/** The band plays this one at 168. So do they. */
const BEAT = 60 / 168;

interface Tele {
  c: Chalk;
  e: Enemy;
  t0: number;
  dur: number;
  /** The blade is on its way: stay lit until it has gone by. */
  full: boolean;
  gone: boolean;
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
}

const ACTS = new WeakMap<World, Act>();
const act = (w: World): Act => {
  let s = ACTS.get(w);
  if (!s) {
    s = {
      d: 0, ph: 0, began: 0, hp: 1, max: 1, beat: BEAT, teles: [], notes: [], seams: [], darns: [], whole: null, lead: null, second: null, screw: null, phrase: 0, puffed: false, braced: 0, held: null, both: false,
      coat: SEAMS.map((i) => ({ i, t: [null, null], sewn: false })), line: -1, slack: 0, hushed: false, spare: 3, pattern: null, over: false,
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
function* rest(e: Enemy, sec: number): Brain {
  const end = now(e) + sec;
  while (now(e) < end) yield;
}
/** Chalk normally runs on the room's clock. This runs on theirs, so that it is always exact. */
const mark = (w: World, e: Enemy, c: Chalk): Tele => {
  const q: Tele = { c, e, t0: now(e), dur: c.dur, full: false, gone: false };
  act(w).teles.push(q);
  return q;
};
const rub = (w: World, s: Act, e: Enemy): void => {
  for (const q of s.teles) if (q.e === e) q.gone = true;
  w.dropChalk(e.id);
};
const keepTime = (s: Act): void => {
  if (!s.teles.length) return;
  for (const q of s.teles) q.c.t = q.gone || q.e.dead ? q.dur : clamp(q.full ? q.dur : now(q.e) - q.t0, 0, q.dur - 0.02);
  s.teles = s.teles.filter((q) => !q.gone && !q.e.dead);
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
  for (let i = 0; i < live.length - cap; i++) if (cap <= 0 || w.thread.lacedOf(live[i]!) === 0) live[i]!.dead = true;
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

// ------------------------------------------------------------------ cutting

/**
 * Scissors go for thread; failing that, or for a change, for whoever is holding it. If they can have the thread somewhere that
 * the line runs on through her as well, that is where they will have it. So it matters where you stand, against your own work.
 */
const quarry = (w: World, e: Enemy, her = false): { x: number; y: number } => {
  const th = w.thread, p = w.player, n = her ? 0 : th.strokes.length - (th.drawing ? 1 : 0), px = p.x + p.vx * 0.22, py = p.y + p.vy * 0.22;
  let best = 0.6, bx = px, by = py;
  for (let k = 0; k < n; k++) {
    const q = th.strokes[k]!, mx = (q.x0 + q.x1) / 2, my = (q.y0 + q.y1) / 2;
    if (dist(mx, my, e.x, e.y) < 70) continue;
    let v = 0;
    for (const b of th.beads) if (b.k === k) v += 1;
    for (const l of th.laces) if (l.k === k) v += 0.7;
    // It wants to go across, not along.
    v *= Math.abs(Math.sin(angleDiff(Math.atan2(q.y1 - q.y0, q.x1 - q.x0), Math.atan2(my - e.y, mx - e.x))));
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
  e.setAnim(anim);
  e.guarding = false;
  e.stun = Math.max(e.stun, sec);
  e.vx = e.vy = 0;
  e.brain = e.def.brain(e, w);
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
}

/** Chalk, a breath, and then straight down the line through whatever is on it. False if something stopped it. */
function* cutAlong(e: Enemy, w: World, c: Cut): Generator<void, boolean, void> {
  const s = act(w), L = dist(c.x0, c.y0, c.x1, c.y1), a = Math.atan2(c.y1 - c.y0, c.x1 - c.x0), dx = Math.cos(a), dy = Math.sin(a);
  const sx = e.x, sy = e.y, back = 24, pal = e === s.lead ? s.second : e === s.second ? s.lead : null;
  e.face = e.n['a'] = a;
  e.setAnim('aim');
  const q = mark(w, e, w.chalkLine(e.id, c.x0, c.y0, c.x1, c.y1, c.w, c.warn));
  // Lines itself up and draws back, like an arm.
  let t0 = now(e);
  while (now(e) - t0 < c.warn) {
    const k = (now(e) - t0) / c.warn, on = smoothstep(0, 0.55, k), off = back * smoothstep(0.3, 0.95, k);
    pin(e, lerp(sx, c.x0, on) - dx * off, lerp(sy, c.y0, on) - dy * off);
    yield;
  }
  q.full = true;
  e.setAnim('cut');
  sfx(w, 'snip', e);
  const bx = c.x0 - dx * back, by = c.y0 - dy * back, run = L - c.reach + back - (c.short ?? 0);
  let px = bx + dx * 30, py = by + dy * 30, told = false;
  t0 = now(e);
  for (let k = 0; k < 1; ) {
    k = Math.min(1, (now(e) - t0) / c.time);
    const u = run * (1 - (1 - k) ** 1.4), x = bx + dx * u, y = by + dy * u, tx = x + dx * c.reach, ty = y + dy * c.reach;
    const m = caught(w, s, e, px, py, tx, ty);
    if (m) {
      pin(e, m.x - dx * (c.reach - 8), m.y - dy * (c.reach - 8));
      q.gone = true;
      return false;
    }
    pin(e, x, y);
    // The other one is stuck fast in the middle of the line. It did not think to look.
    if (pal && pal.anim === 'jam' && pal.stun > 0 && segDist2(pal.x, pal.y, x, y, tx, ty) < 30 * 30) {
      q.gone = true;
      clash(w, s, 1);
      yield;
      return true;
    }
    w.cutThread(px, py, tx, ty);
    const p = w.player;
    if (inLane(p.x, p.y, c.x0, c.y0, dx, dy, L, c.w, u - back - 10, u - back + c.reach + 6)) {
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
  for (let i = 0; i < 8 && !w.thread.beads.length; i++) {
    const p = w.toPlayer(e);
    yield* step(e, w, Math.atan2(p.y, p.x) + (p.d < 210 ? Math.PI : 0) + (i % 2 ? 0.8 : -0.8), 0.32);
    yield* rest(e, 0.14);
  }
  e.setAnim('spot');
  sfx(w, 'snip', e, 0.7);
  yield* rest(e, 0.5);
}

/** Opens as wide as the chalk, and shuts. And again, a step nearer. And again. */
function* snips(e: Enemy, w: World, n: number): Brain {
  const far = 204, half = 0.6;
  for (let i = 0; i < n; i++) {
    const p = w.toPlayer(e), a = Math.atan2(p.y, p.x), warn = i ? 0.47 : 0.72, dx = Math.cos(a), dy = Math.sin(a);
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
      if (!cut) cut = w.cutThread(x0 + dx * 24, y0 + dy * 24, x0 + dx * far, y0 + dy * far);
      if (dist(pl.x, pl.y, x0, y0) < far && Math.abs(angleDiff(a, Math.atan2(pl.y - y0, pl.x - x0))) < half) w.hurt(1, x0, y0);
      yield;
    }
    yield* rest(e, 0.08);
  }
  yield* rest(e, 1);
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

/** The long one: across the room, through whatever is worth most, and the cloth comes open behind it. */
function* longCut(e: Enemy, w: World, warn: number, her = false): Generator<void, boolean, void> {
  const s = act(w), t = quarry(w, e, her), x0 = e.x, y0 = e.y, c = ruler(w, x0, y0, t.x, t.y, 240, 420, 760);
  const ok = yield* cutAlong(e, w, {
    x0, y0, x1: c.x1, y1: c.y1, w: WIDE, warn, time: (c.L - REACH + 24) / 1150, reach: REACH,
    passing: () => {
      const o = openSeam(w, s, lerp(x0, c.x1, 0.2), lerp(y0, c.y1, 0.2), c.x1, c.y1, 6, OPEN);
      letGo(w, o.x, o.y, 4);
    },
  });
  if (!ok) daze(w, s, e, 1.5, 'jam');
  return ok;
}

export const shears: EnemyDef = {
  id: 'shears', name: 'Then Go', about: 'It wants the thread, not you. It cannot get through a mend.',
  hp: 100, r: 34, tall: 235, mass: 60, speed: 0, weight: 0, contact: 0, cost: 99, loot: 0, rank: 'boss', kind: 'steel', thread: 'over',
  *brain(e, w) {
    if (e.n['last']) {
      yield* tailor(e, w);
      return;
    }
    const s = act(w);
    if (!e.n['met']) {
      e.n['met'] = 1;
      e.setAnim('wake');
      yield* rest(e, 0.86);
      sfx(w, 'snip', e, 0.8);
      yield* rest(e, 0.64);
      yield* browse(e, w);
    }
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
  pin(e, x, y);
  // Whoever gets there second does the honours.
  if ([s.lead, s.second].every((q) => q && dist(q.x, q.y, x, y) < 4)) clash(w, s, knocked(w, s));
  yield* still();
}

/** The first voice makes it up as it goes along, and scores every line it takes. */
function* first(e: Enemy, w: World): Brain {
  const s = act(w);
  if (e.n['sprung']) yield* spring(e, w);
  e.setAnim('stand');
  yield* rest(e, e.n['woke'] ? 0.15 : 1);
  e.n['woke'] = 1;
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
        daze(w, s, e, 0.9, 'jam');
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
  if (e.n['sprung']) yield* spring(e, w);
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
      daze(w, s, e, 0.9, 'jam');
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

function* unscrew(e: Enemy, w: World): Brain {
  const s = act(w), x0 = e.x, y0 = e.y, x1 = clamp(x0, -380, 380), y1 = clamp(y0, -170, 190), t0 = now(e), T = 1.7;
  rub(w, s, e);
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
const drawnShut = (w: World, t: Tear): void => {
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
  const e = s.whole ?? (s.lead && s.second ? (dist(s.lead.x, s.lead.y, t.x, t.y) < dist(s.second.x, s.second.y, t.x, t.y) ? s.lead : s.second) : null);
  if (!e || e.invuln > 0) return;
  const n = Math.round(s.max * MEND * (1 + clamp((w.t - s.began - KEEN[s.ph]) / BLUNT, 0, 1.5)));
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

/** On the fold: whatever is done on this side is done on that side too. It was always going to work both ways. */
const folded = (w: World, s: Act, t: Tear): void => {
  const c = s.coat.find((q) => q.t.includes(t)), e = s.whole;
  if (!c || c.sewn) return;
  c.sewn = true;
  const o = c.t[0] === t ? c.t[1] : c.t[0], q = HALF[c.i]!, left = s.coat.filter((f) => !f.sewn).length, was = s.hp;
  for (const m of [1, -1]) w.hazard({ kind: 'shears.sewn', x: q[0] * m, y: q[1], x2: q[2] * m, y2: q[3], dur: 1e9, dmg: 0, r: 0, data: c.i + (m > 0 ? 0 : 8) });
  if (o && !o.dead) {
    o.dead = true;
    w.emit({ e: 'spill', x: t.x, y: t.y, x2: o.x, y2: o.y });
    drawnShut(w, o);
  }
  s.hp = Math.round((s.max * HUSH * left) / s.coat.length);
  if (e) {
    tell(w, t, e, was - s.hp);
    e.stun = Math.max(e.stun, s.line === c.i ? 1.1 : 0.3);
    if (s.line === c.i) e.setAnim('jam');
  }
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
  e.setAnim('jam');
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
  s.notes.length = 0;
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
  setup: (w, d) => {
    const s = act(w), e = w.spawn('shears', 0, -110);
    s.d = d;
    s.max = s.hp = e.maxHp = e.hp = Math.round(strainAt(d) * 59);
    s.whole = e;
    w.hooks.push(hooks(s));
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
