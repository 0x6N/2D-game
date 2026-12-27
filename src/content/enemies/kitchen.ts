// The Kitchen, January. What was said, what was not, and supper going cold.
//
//   Cross Words            WELL, NO, SO, FINE. Interrupt, and they are fluff. Hear them out, and it is worth having.
//   Drip                   every line you lay is a road to you.
//   The Kettle             how hot dare you let her get?
//   Cold Shoulder          plays Grandmother's Footsteps. Look away.
//   Wishbone               it takes two people to hold one.
//   The Silence            the safest place in the house. Nothing gets sewn there.
//   The Plate Kept Warm    has never hurt anybody.
//
// Nearly everything here is worth something different from one moment to the next: the kettle on her way up, supper on its way
// down, a drip for every yard it has run, a word for the word before it. The thread is a stove with four things on it.
import type { Enemy, EnemyDef, Prop, PropDef } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import type { Brain, Chalk, Hazard } from '../../sim/types.ts';
import { type Stroke, pieces, strokeLength } from '../../sim/patterns.ts';
import { clock, go, rush, stop, wait, wander } from '../../sim/brain.ts';
import { TAU, angleDiff, clamp, damp, dist, lerp, segT, smoothstep } from '../../core/math.ts';

const num = (e: Enemy, k: string): number => e.n[k] ?? 0;
const byId = (w: World, id: number): Enemy | null => (id ? (w.enemies.find((q) => q.id === id && !q.dead) ?? null) : null);
/** On its feet and its own master. */
const able = (e: Enemy): boolean => !e.dead && !e.strung && !e.yank && e.stun <= 0 && e.emerge <= 0;
const sfx = (w: World, e: { x: number; y: number }, id: string, power = 1): void => w.emit({ e: 'sfx', id, x: e.x, y: e.y, power });
/** The later it gets the shorter everybody's rests are. Warnings never get shorter. */
const rest = (w: World, sec: number): number => sec / (1 + clamp((w.hpScale - 3.3) / 9, 0, 0.35));
/** Can she see it from where she is standing? Nobody starts anything from off the edge of the picture. */
const inView = (w: World, e: { x: number; y: number }): boolean => Math.abs(e.x - w.player.x) < 460 && Math.abs(e.y - w.player.y) < 236;
/** A tick of everybody else's time: for a moment after each catch the whole room holds its breath, and so do its warnings. */
const beat = (w: World): number => (w.hushT > 0 ? w.dt * 0.55 : w.dt);
/**
 * A warning is a promise, in both directions. It fills exactly as fast as whoever is giving it, however cold they are; and if it
 * has been rubbed out, because they were strung or knocked off their feet, nobody goes through with it. See `startled`.
 */
const LONG = 9;
const fill = (c: Chalk, k: number): void => void (c.t = c.dur * clamp(k, 0, 0.998));
const rubbed = (w: World, c: Chalk): boolean => !w.chalks.includes(c);
/** Heels in. A tear drawing breath can pull at it all it likes. */
const plant = (e: Enemy): void => void (e.kx = e.ky = 0);
/** Stands there and means it. Says whether it got to the end. */
function* warn(e: Enemy, w: World, c: Chalk, sec: number): Generator<void, boolean, void> {
  const t0 = clock(e);
  while (clock(e) - t0 < sec) {
    if (e.strung || rubbed(w, c)) break;
    plant(e);
    fill(c, (clock(e) - t0) / sec);
    yield;
  }
  const ok = !e.strung && !rubbed(w, c);
  w.dropChalk(e.id);
  return ok;
}
/** So far along a line, or to the edge of the quilt. Nobody threatens the dark beyond it. `wide` is half the width of whatever is coming. */
const asFar = (w: World, x: number, y: number, dx: number, dy: number, want: number, wide = 0): number => {
  let r = want;
  const on = (u: number): boolean => w.arena.inside(x + dx * r - dy * u, y + dy * r + dx * u);
  while (r > 60 && !on(0) && !on(wide) && !on(-wide)) r -= 10;
  return r;
};
/** Goes where it said it would, and wipes the chalk up as it passes. */
function* charge(e: Enemy, w: World, dx: number, dy: number, speed: number, L: number, wide: number, touch: () => void): Brain {
  const c: Extract<Chalk, { kind: 'line' }> = { kind: 'line', x: e.x, y: e.y, x2: e.x + dx * L, y2: e.y + dy * L, w: wide, t: 0, dur: LONG, owner: e.id };
  w.chalks.push(c);
  yield* rush(e, w, Math.atan2(dy, dx), speed, L, () => {
    plant(e);
    c.x = e.x;
    c.y = e.y;
    fill(c, 1);
    // Knocked over on the way, it may arrive, but it no longer means it.
    if (!e.strung && !rubbed(w, c)) touch();
  });
  w.dropChalk(e.id);
}
/** Knocked off its feet, it forgets what it was going to do. Except the kettle: she has started, and the ring goes where she goes. */
export const startled = (w: World): void => {
  // Nobody left on their feet to finish the sentence.
  for (const s of (talk.get(w) ?? []).slice()) if (s.st !== 'form' && s.words.filter(able).length < 2) endSentence(w, s);
  for (const c of w.chalks.slice()) {
    const e = byId(w, c.owner);
    if (!e) continue;
    if (e.def.id === 'kettle') {
      c.x = e.x;
      c.y = e.y;
      // Dragged about in somebody's hand between one thread and the next, she holds her breath. So does the ring.
      if (e.strung && e.stun > 0 && !w.thread.has(e) && !w.fallen?.th.has(e)) w.dropChalk(e.id);
    } else if (e.stun > 0 && !e.strung && !e.boss) w.dropChalk(e.id);
  }
};
/**
 * Cold drops, thrown outwards, always with a gap where she is standing. They hang in the air a moment before they go: whoever
 * read the chalk and stepped out of it has time to read these as well.
 */
const spray = (w: World, x: number, y: number, n: number, owner: number): void => {
  const a0 = Math.atan2(w.player.y - y, w.player.x - x) + TAU / n / 2;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU, cx = Math.cos(a), cy = Math.sin(a);
    w.shoot({
      kind: 'drop', x: x + cx * 14, y: y + cy * 14, vx: cx * 30, vy: cy * 30, r: 2, life: 1.6, owner,
      tick: (s) => {
        const v = 30 + 145 * smoothstep(0.2, 0.75, s.age);
        s.r = 2 + 4.5 * smoothstep(0, 0.45, s.age);
        s.vx = cx * v;
        s.vy = cy * v;
      },
    });
  }
};

// ------------------------------------------------------------------ the hush

const HUSH = 98;
/** How far a Silence reaches. Thread comes undone in here. */
export const hushRadius = (e: Enemy): number => (HUSH + num(e, 'fat')) * e.scale;
/** The hole itself. Nothing can hurt you in it, and nothing you sew in it will hold. */
export const maw = (e: Enemy): number => hushRadius(e) * 0.56;
export const hushed = (w: World, x: number, y: number): boolean => {
  for (const e of w.enemies) if (e.def.id === 'silence' && !e.dead && num(e, 'open') > 0.5 && dist(e.x, e.y, x, y) < maw(e)) return true;
  return false;
};
/** Everything in this room that means harm goes through here: down in the Silence, nothing reaches you, though you can feel it try. */
const harm = (w: World, x: number, y: number): boolean => {
  const p = w.player;
  if (!hushed(w, p.x, p.y)) return w.hurt(1, x, y);
  if (p.iframes <= 0) {
    p.iframes = 0.5;
    w.emit({ e: 'guard', x: p.x, y: p.y });
  }
  return false;
};

// ------------------------------------------------------------------ Cross Words

/** Reading order. "Well, no, so, fine." */
const ORDER = ['word-well', 'word-no', 'word-so', 'word-fine'];
const HALF: Record<string, number> = { 'word-well': 28, 'word-no': 15, 'word-so': 14, 'word-fine': 24 };
const LETTERS: Record<string, number> = { 'word-well': 4, 'word-no': 2, 'word-so': 2, 'word-fine': 4 };
const GAP = 8, BREATH = 0.82, SAY = 610;

export interface Sentence {
  words: Enemy[];
  /** Where each word stands, relative to the middle. */
  seats: number[];
  half: number;
  x: number;
  y: number;
  st: 'form' | 'breath' | 'said';
  t: number;
  /** Seconds everyone has been in their place. */
  hold: number;
  dx: number;
  dy: number;
  gone: number;
  reach: number;
  tick: number;
  /** Owner of its chalk, so that no one word's end wipes the warning. */
  mark: number;
  /** Where it is going to go; and, once it has started, how much of that is left. */
  lane: Extract<Chalk, { kind: 'line' }> | null;
}
const talk = new WeakMap<World, Sentence[]>();
export const sentenceOf = (w: World, e: Enemy): Sentence | null => talk.get(w)?.find((s) => s.words.includes(e)) ?? null;

const measure = (s: Sentence): void => {
  s.words.sort((a, b) => ORDER.indexOf(a.def.id) - ORDER.indexOf(b.def.id) || a.id - b.id);
  let x = 0;
  s.seats = s.words.map((q) => {
    const h = HALF[q.def.id]! * q.scale, at = x + h;
    x += h * 2 + GAP;
    return at;
  });
  s.half = (x - GAP) / 2;
  s.seats = s.seats.map((v) => v - s.half);
  // Where in the breath each of them comes, for whoever is watching the letters go up.
  const of = s.words.reduce((a, q) => a + LETTERS[q.def.id]!, 0);
  let at = 0;
  for (const q of s.words) {
    q.n['at'] = at;
    q.n['of'] = of;
    at += LETTERS[q.def.id]!;
  }
};

/** Small talk leaves a turn free: there is generally somebody in the room with more to say. */
const smallTalk = (w: World): boolean => {
  let n = 0;
  for (const s of talk.get(w) ?? []) if (s.st !== 'form') n++;
  for (const e of w.enemies) if (num(e, 'leap')) n++;
  return n < w.nerve - 1;
};
const said = (e: Enemy, w: World): void => {
  e.n['heard'] = 1;
  e.n['at0'] = w.t;
};
const endSentence = (w: World, s: Sentence, heard = false): void => {
  w.dropChalk(s.mark);
  // Having said it, there it lies: flat out, and worth twice what it was. Interrupted, it was only noise.
  if (heard) for (const q of s.words) said(q, w);
  s.words = [];
  talk.set(w, (talk.get(w) ?? []).filter((q) => q !== s));
};

/**
 * Once it has been said it cannot be taken back. A moment after the word stops, what it said peels off it, comes round, and goes on.
 * Unless you have got a needle through it by then.
 */
const echo = (e: Enemy, w: World, dx: number, dy: number): void => w.after(0.4, () => {
  if (e.strung || e.yank || e.dead || w.cleared || !num(e, 'heard') || hushed(w, e.x, e.y)) return;
  // Never up through the soles of her feet.
  const p = w.toPlayer(e), back = Math.max(0, 36 - p.d);
  let a = Math.atan2(dy, dx);
  w.shoot({
    kind: `said-${e.def.id.slice(5)}`, x: e.x - p.x * back, y: e.y - p.y * back, vx: dx * 40, vy: dy * 40, r: 2, life: 2.8, owner: e.id,
    tick: (s, _w, dt) => {
      s.r = 2 + 6 * smoothstep(0, 0.45, s.age);
      // Looks about for her, once, and after that it only knows one direction.
      if (s.age > 0.35 && s.age < 1.25) a += clamp(angleDiff(a, Math.atan2(w.player.y - s.y, w.player.x - s.x)), -3 * dt, 3 * dt);
      const v = 40 + 160 * smoothstep(0.25, 1.05, s.age);
      s.vx = Math.cos(a) * v;
      s.vy = Math.sin(a) * v;
    },
  });
});

/** The higher up, the quicker they are to find their places. (Saying it takes as long as it ever did.) */
const brisk = (w: World): number => 1 + (w.eager - 1) * 0.55;

/** Finds a sentence with room in it, or somebody to begin one with. */
const join = (w: World, e: Enemy): Sentence | null => {
  const all = talk.get(w) ?? [];
  talk.set(w, all);
  let best: Sentence | null = null, bd = 460;
  for (const s of all) {
    const d = dist(e.x, e.y, s.x, s.y);
    if (s.st === 'form' && s.words.length < 4 && d < bd) {
      bd = d;
      best = s;
    }
  }
  if (best) best.words.push(e);
  else {
    let other: Enemy | null = null;
    for (const q of w.enemies) {
      if (q === e || !ORDER.includes(q.def.id) || !able(q) || sentenceOf(w, q)) continue;
      const d = dist(e.x, e.y, q.x, q.y);
      if (d < bd) {
        bd = d;
        other = q;
      }
    }
    if (!other) return null;
    best = { words: [other, e], seats: [], half: 0, x: (e.x + other.x) / 2, y: (e.y + other.y) / 2, st: 'form', t: 0, hold: 0, dx: 0, dy: 0, gone: 0, reach: 0, tick: -1, mark: w.id(), lane: null };
    all.push(best);
  }
  measure(best);
  return best;
};

/** One mind between them. Whoever ticks first does the thinking. */
const stepSentence = (w: World, s: Sentence): void => {
  if (s.tick === w.ticks) return;
  s.tick = w.ticks;
  const was = s.words.length;
  s.words = s.words.filter(able);
  const lost = s.words.length < was, p = w.player;
  // Pull words out of it and the rest carry on regardless, until there is only one of them.
  if (s.words.length < 2) return endSentence(w, s);
  if (lost && s.st === 'form') measure(s);
  const dt = beat(w) * (s.st === 'form' ? brisk(w) : 1);
  s.t += dt;
  if (s.st === 'form') {
    const ox = s.x - p.x, oy = s.y - p.y, flat = Math.abs(ox) > Math.abs(oy) * 1.15 + s.half * 0.4;
    // It wants you squarely in front of it. If you will not stand still it settles for roughly.
    const off = 20 + 34 * clamp(s.t - 1.1, 0, 1.8);
    const near = flat ? Math.abs(oy) < off && Math.abs(ox) > s.half + 70 && Math.abs(ox) < s.half + 290 : Math.abs(ox) < s.half * 0.55 + off * 0.7 && Math.abs(oy) > 80 && Math.abs(oy) < 270;
    if (!near) {
      const gx = flat ? p.x + Math.sign(ox) * (s.half + 170) : p.x, gy = flat ? p.y : p.y + (oy < 0 ? -175 : 175), d = dist(s.x, s.y, gx, gy) || 1, v = Math.min(225, d * 5) * dt;
      s.x += ((gx - s.x) / d) * v;
      s.y += ((gy - s.y) / d) * v;
    }
    // Both ends of the line stay on the cloth.
    const l = w.arena.inside(s.x - s.half - 10, s.y), r = w.arena.inside(s.x + s.half + 10, s.y);
    if (l !== r) s.x += (l ? -1 : 1) * 200 * dt;
    else if (!l) s.y -= Math.sign(s.y) * 140 * dt;
    const seated = s.words.every((q, i) => dist(q.x, q.y, s.x + s.seats[i]!, s.y) < 19);
    s.hold = seated ? s.hold + dt : 0;
    // In their places, and in a line with you. That is a sentence.
    if (s.hold > 0.08 && near && (s.words.length >= 3 || s.t > 0.6) && !hushed(w, s.x, s.y) && smallTalk(w) && w.mayStrike(s.words[0]!, BREATH + 0.5)) {
      s.st = 'breath';
      s.t = 0;
      for (const q of s.words) q.n['went'] = 1;
      s.dx = flat ? -Math.sign(ox) : 0;
      s.dy = flat ? 0 : oy < 0 ? 1 : -1;
      s.reach = flat ? asFar(w, s.x + s.dx * s.half, s.y, s.dx, 0, 310) : asFar(w, s.x, s.y, 0, s.dy, 285, s.half * 0.9);
      const c = flat ? w.chalkLine(s.mark, s.x - s.dx * (s.half + 4), s.y, s.x + s.dx * (s.half + s.reach), s.y, 38, LONG) : w.chalkLine(s.mark, s.x, s.y - s.dy * 16, s.x, s.y + s.dy * (s.reach + 16), s.half * 2 + 14, LONG);
      s.lane = c.kind === 'line' ? c : null;
      sfx(w, s, 'mutter');
    } else if (s.t > 9) endSentence(w, s);
  } else if (s.st === 'breath') {
    if (s.lane) fill(s.lane, s.t / BREATH);
    if (s.t >= BREATH) {
      s.st = 'said';
      s.gone = 0;
      sfx(w, s, 'swipe');
    }
  } else {
    s.gone += SAY * dt;
    s.x += s.dx * SAY * dt;
    s.y += s.dy * SAY * dt;
    if (s.lane) {
      // The chalk stays down until they have been over it, and goes as they go.
      fill(s.lane, 1);
      if (s.dx) s.lane.x = s.x - s.dx * (s.half + 4);
      else s.lane.y = s.y - s.dy * 16;
    }
    if (s.gone >= s.reach) {
      for (const q of s.words) echo(q, w, s.dx, s.dy);
      endSentence(w, s, true);
    }
  }
};

/** Words are wide and not very tall. */
const bumps = (e: Enemy, w: World): boolean => Math.abs(e.x - w.player.x) < HALF[e.def.id]! * 0.85 * e.scale + w.player.r && Math.abs(e.y - w.player.y) < 9 * e.scale + w.player.r;

const follow = (w: World, e: Enemy, s: Sentence): void => {
  const i = s.words.indexOf(e);
  if (i < 0) return;
  const dx = s.x + s.seats[i]! - e.x, dy = s.y - e.y, d = Math.hypot(dx, dy);
  e.n['lx'] = s.dx;
  e.n['ly'] = s.dy;
  if (s.st !== 'form') plant(e);
  if (s.st === 'said') {
    e.setAnim('said');
    e.vx = s.dx * SAY;
    e.vy = s.dy * SAY;
    if (bumps(e, w)) harm(w, e.x - s.dx * 30, e.y - s.dy * 30);
    return;
  }
  e.setAnim(s.st === 'breath' ? 'breath' : 'walk');
  const v = s.st === 'breath' ? Math.min(90, d * 9) : Math.min(290, d * 9) * brisk(w);
  go(e, w, dx, dy, v, 18);
};

/** By itself: a small one, and it has to get up the nerve. */
function* mutter(e: Enemy, w: World): Brain {
  const p = w.toPlayer(e), L = asFar(w, e.x, e.y, p.x, p.y, 150);
  stop(e);
  e.n['lx'] = p.x;
  e.n['ly'] = p.y;
  e.n['at'] = 0;
  e.n['of'] = LETTERS[e.def.id]!;
  e.setAnim('breath');
  const c = w.chalkLine(e.id, e.x, e.y, e.x + p.x * L, e.y + p.y * L, 28, LONG);
  if (!(yield* warn(e, w, c, 0.5)) || hushed(w, e.x, e.y)) return;
  e.setAnim('said');
  sfx(w, e, 'swipe', 0.45);
  yield* charge(e, w, p.x, p.y, 440, L, 28, () => void (bumps(e, w) && harm(w, e.x, e.y)));
  if (e.strung) return;
  said(e, w);
  echo(e, w, p.x, p.y);
  yield* collapse(e, w, 0.85);
}
/** Said. All its letters come down in the wrong places, and it has to pick itself up. */
function* collapse(e: Enemy, w: World, sec: number): Brain {
  stop(e);
  e.setAnim('after');
  e.stun = Math.max(e.stun, rest(w, sec));
  const end = clock(e) + 0.35;
  yield;
  while (clock(e) < end && !e.strung) yield;
  // On to the next thing.
  if (!e.strung) e.n['heard'] = 0;
}

function* word(e: Enemy, w: World): Brain {
  let lone = 0;
  e.weight = WORTH;
  e.n['reads'] = e.n['heard'] = 0;
  e.setAnim('walk');
  yield* wander(e, w, w.rng.range(0, 0.15));
  while (true) {
    if (e.strung) {
      stop(e);
      e.setAnim('held');
      yield;
      continue;
    }
    // Let go of: whatever it said, it has forgotten.
    e.n['reads'] = e.n['heard'] = 0;
    const s = sentenceOf(w, e) ?? join(w, e);
    if (s) {
      lone = 0;
      while (s.words.includes(e)) {
        stepSentence(w, s);
        follow(w, e, s);
        yield;
      }
      if (e.strung) continue;
      yield* collapse(e, w, w.rng.range(0.95, 1.2));
      if (e.strung) continue;
      e.setAnim('walk');
      yield* wander(e, w, rest(w, w.rng.range(0.15, 0.5)));
      continue;
    }
    // Nobody to agree with. Comes and says it to your face.
    const p = w.toPlayer(e), sw = Math.sin(clock(e) * 2.3 + e.id) * 0.4;
    e.setAnim('walk');
    go(e, w, p.x - p.y * sw, p.y + p.x * sw, e.def.speed);
    lone += w.dt;
    if (lone > 0.6 && p.d < 160 && inView(w, e) && !hushed(w, e.x, e.y) && smallTalk(w) && w.mayStrike(e, 1)) {
      lone = 0;
      yield* mutter(e, w);
    }
    yield;
  }
}

const WORTH = 4;
/**
 * What the words are worth. One that has had its say counts double. Read the thread through from its far end: one that follows
 * a word that would be said before it counts double as well. Nearly nobody lets them finish.
 */
export const hearOut = (w: World): void => {
  for (const e of w.enemies) if (!e.strung && ORDER.includes(e.def.id)) e.weight = WORTH * (num(e, 'heard') ? 2 : 1);
  let n = 0, was = -1, last: Enemy | null = null;
  for (const b of w.thread.beads) {
    const at = ORDER.indexOf(b.ent.species);
    if (at < 0) continue;
    const e = b.ent as Enemy;
    n = at > was ? n + 1 : 1;
    was = at;
    if (n > 1 && num(e, 'reads') < 2) e.n['since'] = w.t;
    // Three in a row is a sentence, and you can hear it land.
    if (n > 2 && num(e, 'reads') < 3) sfx(w, e, 'pin_back');
    e.n['reads'] = n;
    e.n['stop'] = 0;
    if (n === 1 && last && num(last, 'reads') > 2) last.n['stop'] = 1;
    last = e;
    e.weight = WORTH * (num(e, 'heard') ? 2 : 1) * (n > 1 ? 2 : 1);
  }
  if (last && num(last, 'reads') > 2) last.n['stop'] = 1;
};
/** Something has been caught, whichever way: whatever it was about to do, it is not doing it now. */
export const interrupt = (w: World, e: Enemy): void => {
  const s = sentenceOf(w, e);
  if (s && s.words.filter(able).length < 2) endSentence(w, s);
  // Except her. She has started.
  if (e.def.id === 'kettle') return;
  w.dropChalk(e.id);
  e.setAnim(e.def.id === 'drip' ? 'ride' : 'held');
};
const cross = (id: string, name: string, r: number, hp: number, about: string): EnemyDef => ({
  id, name, about, kind: 'fluff', hp, r, mass: 0.6, speed: 100, weight: WORTH, contact: 0, cost: 1, loot: 0.6, brain: word,
});
export const WORDS: EnemyDef[] = [
  cross('word-well', '"Well"', 20, 9, 'Starts sentences. Hear it out and every word counts double.'),
  // The first time you ask, it is no.
  { ...cross('word-no', '"No"', 15, 8, 'Counts double after a "well". Words like to be in order.'), wary: true },
  cross('word-so', '"So"', 14, 7, 'Gathers company, then comes straight at you. Step aside.'),
  cross('word-fine', '"Fine"', 18, 9, 'Has the last word. Counts double after any of the others.'),
];

// ------------------------------------------------------------------ Drip

const RUN = 185, HANG = 0.8, SPLASH = 48;

const pointOn = (s: Stroke, u: number): { x: number; y: number } => {
  const q = { x: s.x1, y: s.y1 };
  let done = false;
  pieces(s, (ax, ay, bx, by, at) => {
    const l = dist(ax, ay, bx, by);
    if (done || u > at + l) return;
    done = true;
    const k = l > 0 ? (u - at) / l : 0;
    q.x = ax + (bx - ax) * k;
    q.y = ay + (by - ay) * k;
  });
  return q;
};

const splash = (e: Enemy, w: World, x: number, y: number): void => {
  w.emit({ e: 'shatter', x, y, r: SPLASH });
  sfx(w, { x, y }, 'puff', 0.7);
  if (dist(x, y, w.player.x, w.player.y) < SPLASH + w.player.r * 0.5) harm(w, x, y);
  if (!hushed(w, x, y)) spray(w, x, y, e.elite ? 8 : 5, e.id);
  w.hazard({ kind: 'rime', x, y, r: 46, dur: 9, dmg: 0 });
};

const letGo = (e: Enemy, w: World): void => {
  w.dropChalk(e.id);
  e.n['hang'] = 0;
};
/** It has found a line. Water goes one way along a line: down it, to whoever is holding the end. */
const ride = (e: Enemy, w: World): void => {
  const th = w.thread, b = th.beads.find((q) => q.ent === e), n = e.n;
  // Knocked out of her hand, it waits to see who picks it up.
  if (!b) return void (num(e, 'hang') && letGo(e, w));
  if (n['on'] !== b.t) {
    // A new line, or a better hold on the old one. It keeps what it has gathered.
    if (!n['on']) n['ran'] = 0;
    n['on'] = b.t;
    n['u'] = b.u;
    n['hang'] = 0;
  }
  const last = th.strokes.length - 1, end = th.drawing ? last - 1 : last;
  if (b.k > end) return;
  const s = th.strokes[b.k]!, L = strokeLength(s), step = Math.min(RUN * beat(w), Math.max(0, L - n['u']!));
  n['u'] = clamp(n['u']! + step, 0, L);
  n['ran'] = num(e, 'ran') + step;
  // It gathers as it comes.
  e.weight = 4 + Math.min(12, n['ran'] / 38);
  if (n['u'] >= L - 0.01 && b.k < end) {
    b.k++;
    n['u'] = 0;
  }
  const at = th.strokes[b.k]!, q = pointOn(at, n['u']);
  n['ang'] = Math.atan2(at.y1 - at.y0, at.x1 - at.x0);
  b.hx = q.x;
  b.hy = q.y;
  e.x = damp(e.x, q.x, 24, w.dt);
  e.y = damp(e.y, q.y, 24, w.dt);
  b.u = n['u'];
  if (b.how === 'ringed') b.how = 'snagged';
  // If the thread ends on it, the end of the thread goes along.
  for (const z of th.ends) if (z.ent === e) {
    z.k = b.k;
    z.u = b.u;
  }
  th.sort();
  if (b.k === last && n['u'] >= strokeLength(at) - 0.01) {
    const c = w.chalks.find((z) => z.owner === e.id) ?? w.chalkCircle(e.id, q.x, q.y, SPLASH, LONG);
    n['hang'] = num(e, 'hang') + beat(w);
    fill(c, n['hang'] / HANG);
    if (n['hang'] < HANG) return;
    w.dropChalk(e.id);
    th.beads.splice(th.beads.indexOf(b), 1);
    th.ends = th.ends.filter((z) => z.ent !== e);
    e.strung = 0;
    n['free'] = w.t + 1.4;
    n['on'] = n['hang'] = 0;
    n['flat'] = 1;
    splash(e, w, q.x, q.y);
  } else if (num(e, 'hang')) letGo(e, w); // You moved on, and so does it.
};

/** Squats, and jumps. If it means harm there is chalk where it will come down. Says whether it came down there. */
function* bound(e: Enemy, w: World, tx: number, ty: number, reach: number, squat: number, c: Chalk | null = null): Generator<void, boolean, void> {
  const d = dist(e.x, e.y, tx, ty), k = d > reach ? reach / d : 1, q = w.arena.resolve(e.x + (tx - e.x) * k, e.y + (ty - e.y) * k, e.r), gx = q.x, gy = q.y;
  const T = 0.4, at = clock(e), all = squat + T, off = (): boolean => e.strung > 0 || (c !== null && rubbed(w, c));
  stop(e);
  e.face = Math.atan2(ty - e.y, tx - e.x);
  e.setAnim('squat');
  while (clock(e) - at < squat && !off()) {
    if (c) {
      plant(e);
      fill(c, (clock(e) - at) / all);
    }
    yield;
  }
  if (off()) return false;
  e.setAnim('air');
  const t0 = clock(e), sx = e.x, sy = e.y;
  let hx = sx, hy = sy;
  while (clock(e) - t0 < T && !off()) {
    // Batted out of the air: comes down wherever that is.
    if (Math.abs(e.x - hx) + Math.abs(e.y - hy) > 9) break;
    const u = (clock(e) - t0) / T;
    if (c) fill(c, (clock(e) - at) / all);
    plant(e);
    e.x = hx = lerp(sx, gx, u);
    e.y = hy = lerp(sy, gy, u);
    e.n['z'] = Math.sin(u * Math.PI) * 28;
    // Over things, while it is in the air.
    e.n['free'] = w.t + 0.03;
    yield;
  }
  e.n['z'] = 0;
  return !off() && Math.abs(e.x - gx) + Math.abs(e.y - gy) < 14;
}

export const drip: EnemyDef = {
  id: 'drip', name: 'Drip', about: 'Climbs your thread to you, gathering. Pull before it arrives.', kind: 'button', hp: 8, r: 12, mass: 0.4, speed: 80, weight: 4, contact: 0, cost: 2, loot: 0.6,
  *brain(e, w) {
    while (true) {
      if (e.strung) {
        stop(e);
        e.setAnim('ride');
        yield;
        continue;
      }
      e.n['on'] = 0;
      e.n['z'] = 0;
      e.weight = 4;
      if (num(e, 'flat')) {
        // All over the floor. Pulls itself together.
        e.n['flat'] = 0;
        stop(e);
        e.setAnim('flat');
        yield* wait(e, 1.3);
        continue;
      }
      const p = w.toPlayer(e), line = w.thread.touching(e.x, e.y, 230, w.t, 0);
      if (!line && p.d < 165 && inView(w, e) && !hushed(w, e.x, e.y) && smallTalk(w) && w.mayStrike(e, 1.1)) {
        // Where it can get to, which is not always quite where she is.
        const q = w.freeSpot(w.player.x, w.player.y, e.r);
        e.n['leap'] = 1;
        const down = yield* bound(e, w, q.x, q.y, 220, 0.55, w.chalkCircle(e.id, q.x, q.y, SPLASH, LONG));
        e.n['leap'] = 0;
        w.dropChalk(e.id);
        if (e.strung) continue;
        if (down) splash(e, w, e.x, e.y);
        e.n['flat'] = 1;
        yield;
        continue;
      }
      yield* bound(e, w, line ? line.x : w.player.x, line ? line.y : w.player.y, line ? 110 : 92, 0.2);
      if (e.strung) continue;
      e.setAnim('plip');
      sfx(w, e, 'shot_end', 0.55);
      yield* wait(e, rest(w, w.rng.range(0.15, 0.34)));
    }
  },
  onTick: (e, w) => {
    if (e.strung) ride(e, w);
  },
  onLand: (e, w) => {
    letGo(e, w);
    e.n['on'] = e.n['leap'] = 0;
  },
  onDeath: (e, w) => w.dropChalk(e.id),
};

// ------------------------------------------------------------------ The Kettle

/** She starts to sing here. */
const SING = 0.8, WHISTLE = 1.15;
const roar = (e: Enemy, h = 1): number => (92 + 44 * h) * (e.elite ? 1.25 : 1);

/** Hers: everything nearby, and you. */
const boilOver = (e: Enemy, w: World): void => {
  const r = roar(e), b = w.thread.beads.find((q) => q.ent === e);
  e.n['h'] = 0;
  w.dropChalk(e.id);
  w.emit({ e: 'strike', x: e.x, y: e.y, kind: 'steam', r });
  w.emit({ e: 'shake', power: 0.5 });
  sfx(w, e, 'burn', 1.2);
  // Held too long: she takes the thread with her, up to and including the stroke she was on.
  if (b) w.snap('break', b.k + 1);
  w.areaDamage(e.x, e.y, r, 24 * w.hpScale, 'blast', 0, 340);
  if (dist(e.x, e.y, w.player.x, w.player.y) < r + w.player.r * 0.5) harm(w, e.x, e.y);
  w.hazard({ kind: 'warmth', x: e.x, y: e.y, r: r + 60, dur: 7, dmg: 0 });
};

/** Yours: she goes off where you sent her. */
const scald = (e: Enemy, w: World, power: number): void => {
  const h = num(e, 'h');
  // When the square is mended somebody takes her off the heat.
  if (h < 0.34 || w.cleared) return;
  e.n['h'] = 0;
  const r = roar(e, h);
  w.emit({ e: 'blast', x: e.x, y: e.y, r: r * 0.75, kind: 'steam' });
  sfx(w, e, 'burn', 0.5 + h * 0.6);
  // Everybody but herself: she still has a tear to be sewn into.
  const was = e.invuln;
  e.invuln = 1;
  w.areaDamage(e.x, e.y, r, Math.max(16 * w.hpScale, power * 0.7) * h, 'blast', 0, 320);
  e.invuln = was;
  w.hazard({ kind: 'warmth', x: e.x, y: e.y, r: r + 60, dur: 9, dmg: 0 });
};

/** A drop of it, off the end of the spout. */
const spit = (e: Enemy, w: World, a: number, v: number): void => {
  const sx = e.x + Math.cos(a) * 24, sy = e.y + Math.sin(a) * 24;
  if (!hushed(w, e.x, e.y)) w.shoot({ kind: 'drop', x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 6.5, life: 3, owner: e.id });
};
/** Coming up to the boil she cannot help herself. */
function* splutter(e: Enemy, w: World): Brain {
  const q = w.toPlayer(e);
  stop(e);
  e.face = Math.atan2(q.y, q.x);
  e.setAnim('spit');
  yield* wait(e, 0.5);
  for (let i = 0; i < 3 && !e.strung; i++) {
    const p = w.toPlayer(e);
    if (i === 0) e.n['a'] = e.face = Math.atan2(p.y, p.x);
    spit(e, w, num(e, 'a') + (i - 1) * 0.07, 195 + i * 12);
    yield* wait(e, 0.11);
  }
  yield* wait(e, 0.18);
}

export const kettle: EnemyDef = {
  id: 'kettle', name: 'The Kettle', about: 'Worth more the hotter she gets. Pull before she boils over.', kind: 'steel', hp: 36, r: 20, mass: 2.4, speed: 56, weight: 7, contact: 0, cost: 5, wary: true, loot: 3,
  *brain(e, w) {
    e.n['h'] ??= w.rng.range(0.2, 0.5);
    let due = w.rng.range(0.3, 1);
    while (true) {
      while (num(e, 'h') < SING) {
        due -= w.dt * (0.4 + num(e, 'h'));
        if (due < 0 && !e.strung && w.toPlayer(e).d < 420 && inView(w, e) && !hushed(w, e.x, e.y) && w.mayStrike(e, 0.8)) {
          due = rest(w, 1.15);
          yield* splutter(e, w);
          continue;
        }
        const p = w.toPlayer(e);
        e.setAnim(e.strung ? 'held' : 'walk');
        if (e.strung) stop(e);
        else {
          // The hotter she gets the more of a hurry she is in.
          const k = p.d > 80 ? 1 : 0.1, h = num(e, 'h');
          go(e, w, p.x * k - p.y * 0.3, p.y * k + p.x * 0.3, e.def.speed * (0.75 + h * h * 1.9));
        }
        yield;
      }
      if (hushed(w, e.x, e.y)) {
        // Nobody can hear her in there. She goes off the boil.
        e.n['h'] = 0.5;
        yield;
        continue;
      }
      if (!e.strung && (w.enemies.filter((q) => q !== e && q.anim === 'sing' && q.def.id === 'kettle' && !q.strung && !q.dead).length > 1 || !w.mayStrike(e, WHISTLE + 0.2))) {
        // Two at a time is a kitchen. More is a railway station.
        e.setAnim('walk');
        stop(e);
        yield;
        continue;
      }
      stop(e);
      e.setAnim('sing');
      sfx(w, e, 'whistle');
      const c = w.chalkCircle(e.id, e.x, e.y, roar(e), LONG), t0 = clock(e);
      let k = 0;
      while (k < 1 && num(e, 'h') >= SING) {
        k = (clock(e) - t0) / WHISTLE;
        // The warning goes where she goes, at the speed she is boiling, and it is there whenever she is.
        if (rubbed(w, c)) w.chalks.push(c);
        if (c.kind === 'circle') {
          c.x = e.x;
          c.y = e.y;
        }
        fill(c, k);
        // Loose, she sprays. Not at once: whoever is standing next to her gets a moment to regret it.
        if (!e.strung && k > 0.3 && inView(w, e) && clock(e) > num(e, 'next')) {
          e.n['next'] = clock(e) + 0.13;
          e.n['a'] = num(e, 'a') + 2.4;
          spit(e, w, num(e, 'a'), 165);
        }
        yield;
      }
      if (num(e, 'h') < SING) {
        w.dropChalk(e.id);
        continue;
      }
      boilOver(e, w);
      if (e.dead) return;
      e.setAnim('dry');
      yield* wait(e, rest(w, 2.2));
    }
  },
  onTick: (e, w, dt) => {
    if (e.anim !== 'dry') e.n['h'] = Math.min(1, num(e, 'h') + dt / 6.6);
    const h = num(e, 'h');
    // The whole of her: what she is worth goes up with the temperature, and so does the danger.
    e.weight = 7 + 18 * h * h;
    if (hushed(w, e.x, e.y)) e.n['h'] = Math.max(0, h - dt * 0.3);
  },
  // A live one. Everything on the thread is waiting to see how long you will leave it.
  onHeld: (e) => void (e.n['held'] = 1),
  onLand: (e, w, _into, power) => {
    w.dropChalk(e.id);
    scald(e, w, power);
    e.weight = 7;
  },
  onDeath: (e, w) => {
    w.dropChalk(e.id);
    if (num(e, 'h') > 0.5) scald(e, w, 30 * w.hpScale);
  },
};

// ------------------------------------------------------------------ Cold Shoulder

const HUG = 90, REACHING = 0.75;
/** Half the angle you can get a needle in at. The rest is back, and the back is all icicles. */
const FRONT = 1.95;
const offFront = (e: Enemy, a: number): number => Math.abs(angleDiff(num(e, 'yaw'), a));
/** Is the doll looking this way? */
const watched = (e: Enemy, w: World): boolean => {
  const p = w.player, d = dist(e.x, e.y, p.x, p.y);
  return d < 520 && Math.abs(angleDiff(p.aim, Math.atan2(e.y - p.y, e.x - p.x))) < 0.78;
};
/** Turns the front of it. `face` is where the wool is thickest: its back. Returns how far there is still to go. */
const turn = (e: Enemy, w: World, want: number, rate: number): number => {
  // Never while the needle is in the air: what you saw when you jumped is what you land on.
  const d = angleDiff(num(e, 'yaw'), want), m = w.player.state === 'lunge' ? 0 : rate * w.dt;
  e.n['yaw'] = num(e, 'yaw') + clamp(d, -m, m);
  e.face = e.n['yaw'] + Math.PI;
  return Math.max(0, Math.abs(d) - m);
};

/** You turned round. It stops dead, one foot in the air, facing you. This is the moment. */
function* caught(e: Enemy, w: World): Brain {
  w.dropChalk(e.id);
  stop(e);
  e.setAnim('caught');
  sfx(w, e, 'guard', 0.5);
  const end = clock(e) + 0.46;
  while (clock(e) < end && !e.strung) yield;
}

function* embrace(e: Enemy, w: World): Brain {
  stop(e);
  e.setAnim('reach');
  const c = w.chalkCircle(e.id, e.x, e.y, HUG, LONG), t0 = clock(e);
  while (clock(e) - t0 < REACHING) {
    if (e.strung || rubbed(w, c) || hushed(w, e.x, e.y)) return w.dropChalk(e.id);
    if (watched(e, w)) return yield* caught(e, w);
    const p = w.toPlayer(e);
    turn(e, w, Math.atan2(p.y, p.x), 3);
    fill(c, (clock(e) - t0) / REACHING);
    yield;
  }
  w.dropChalk(e.id);
  e.setAnim('hug');
  w.emit({ e: 'strike', x: e.x, y: e.y, kind: 'sweep', r: HUG });
  if (dist(e.x, e.y, w.player.x, w.player.y) < HUG + w.player.r * 0.5) harm(w, e.x, e.y);
  yield* wait(e, 0.3);
  // And there it stands, with its arms out.
  e.setAnim('open');
  yield* wait(e, rest(w, 1.2));
}

export const shoulder: EnemyDef = {
  id: 'shoulder', name: 'Cold Shoulder', about: 'Never go at its back. Look away, let it creep up, then turn.', kind: 'fluff', hp: 38, r: 20, mass: 2, speed: 68, weight: 14, contact: 0, cost: 5, loot: 3,
  // You have to be behind it, and coming at it from behind. Getting away from one that is breathing down your neck does not count.
  guard: (e, w, dx, dy) => (e.strung || e.stun > 0 || e.emerge > 0 || Math.min(offFront(e, Math.atan2(-dy, -dx)), offFront(e, Math.atan2(w.player.y - e.y, w.player.x - e.x))) < FRONT ? 'ok' : 'hurt'),
  *brain(e, w) {
    // Comes in looking at nobody in particular. Then it sees who it is.
    e.n['yaw'] ??= 1.3;
    let alone = 0;
    while (true) {
      if (e.strung) {
        stop(e);
        e.setAnim('held');
        yield;
        continue;
      }
      const p = w.toPlayer(e), to = Math.atan2(p.y, p.x), front = offFront(e, to);
      if (watched(e, w)) {
        if (alone > 0.45 && front < 1.1) yield* caught(e, w);
        alone = 0;
        // Turns its back, and goes to stand somewhere else.
        const left = turn(e, w, to + Math.PI, 8.5);
        e.setAnim(e.n['wall'] ? 'sulk' : 'walk');
        if (left < 0.8 && !e.n['wall'] && p.d < 400) go(e, w, Math.cos(num(e, 'yaw')), Math.sin(num(e, 'yaw')), e.def.speed);
        else stop(e);
      } else {
        alone += w.dt;
        if (alone > 0.32) {
          // Has a look to see whether you are still there.
          const left = turn(e, w, to, 5), close = p.d < HUG - 14;
          // Right behind you. If it is not its turn, it stands there on tiptoe until it is.
          if (left < 0.7) e.setAnim('creep');
          // The longer nobody looks round, the bolder it gets.
          if (left < 0.7 && !close) go(e, w, p.x, p.y, e.def.speed * lerp(1.7, 3, clamp((alone - 0.4) / 1.3, 0, 1)));
          else stop(e);
          if (close && left < 0.7 && !hushed(w, e.x, e.y) && w.mayStrike(e, 1)) yield* embrace(e, w);
        } else stop(e);
      }
      yield;
    }
  },
  onTick: (e, w) => {
    const p = w.toPlayer(e);
    e.spiky = !e.strung && offFront(e, Math.atan2(p.y, p.x)) > FRONT;
  },
  // Strung, reeled in, and with both sleeves free at last: it takes hold of everybody.
  onLand: (e, w, _into, power) => {
    let n = 0;
    for (const q of w.enemies) {
      if (q === e || q.dead || q.hidden || q.boss || q.fixed || q.yank) continue;
      const d = dist(q.x, q.y, e.x, e.y);
      if (d > 165) continue;
      q.kx += ((e.x - q.x) / (d || 1)) * Math.min(900, d * 6.4);
      q.ky += ((e.y - q.y) / (d || 1)) * Math.min(900, d * 6.4);
      q.stun = Math.max(q.stun, 0.7);
      w.damage(q, power * 0.35, 'impact');
      n++;
    }
    if (n) sfx(w, e, 'swipe', 0.7);
  },
  onDeath: (e, w) => w.dropChalk(e.id),
};

// ------------------------------------------------------------------ Wishbone

const STAND = 58, REACH = STAND + 20, POINT = 34;
const twinOf = (e: Enemy, w: World): Enemy | null => byId(w, num(e, 'twin'));
const steady = (e: Enemy): boolean => !e.strung && !e.yank && e.stun <= 0;
const place = (w: World, e: Enemy, x: number, y: number, z: number): void => {
  const q = w.arena.resolve(x, y, e.r);
  e.x = q.x;
  e.y = q.y;
  e.vx = e.vy = 0;
  e.n['z'] = z;
  if (z > 1) e.n['free'] = w.t + 0.03;
};

/** One end came and the other did not. */
const snapBone = (w: World, a: Enemy, b: Enemy): void => {
  a.n['twin'] = b.n['twin'] = 0;
  a.n['lost'] = b.id;
  b.n['lost'] = a.id;
  a.n['z'] = b.n['z'] = 0;
  b.stun = Math.max(b.stun, 1);
  w.dropChalk(a.id);
  w.dropChalk(b.id);
  sfx(w, b, 'bone');
  w.emit({ e: 'slam', x: b.x, y: b.y, power: 320 });
};

/** Both ends, one thread. The first is worth having; after that it is mostly wishing for more wishes. */
const wish = (w: World, e: Enemy): void => {
  const n = (w.n['wishes'] = (w.n['wishes'] ?? 0) + 1);
  sfx(w, e, 'bone', 0.7);
  sfx(w, e, 'matched');
  w.emit({ e: 'notion', x: e.x, y: e.y });
  if (n === 1 && w.player.hp < w.stats.maxHp) w.dropStuffing(e.x, e.y);
  else w.dropButtons(e.x, e.y, Math.max(1, 6 - n));
  w.player.charges = w.stats.pins;
  w.emit({ e: 'charge', n: w.stats.pins });
};

/** Walks like a pair of compasses: one foot stays, the other goes round it. Compasses have a point on the end. */
function* stride(e: Enemy, b: Enemy, w: World): Brain {
  const p = w.player, near = dist(e.x, e.y, p.x, p.y) < dist(b.x, b.y, p.x, p.y), P = near ? e : b, S = near ? b : e, d = dist(P.x, P.y, p.x, p.y);
  const stab = d < 104 && !hushed(w, P.x, P.y) && w.mayStrike(e, 0.8), T = stab ? 0.5 : 0.4, reach = stab ? clamp(d, 34, 90) : STAND;
  const a0 = Math.atan2(S.y - P.y, S.x - P.x), a1 = a0 + angleDiff(a0, Math.atan2(p.y - P.y, p.x - P.x) + (stab ? 0 : w.rng.chance(0.5) ? 0.5 : -0.5)), r0 = dist(P.x, P.y, S.x, S.y), t0 = clock(e);
  const lx = P.x + Math.cos(a1) * reach, ly = P.y + Math.sin(a1) * reach;
  P.setAnim('plant');
  S.setAnim('swing');
  const c = stab ? w.chalkCircle(e.id, lx, ly, POINT, LONG) : null;
  while (clock(e) - t0 < T) {
    if (!steady(P) || !steady(S) || (c && rubbed(w, c))) {
      S.n['z'] = 0;
      yield;
      return w.dropChalk(e.id);
    }
    if (c) fill(c, (clock(e) - t0) / T);
    // A stab hangs in the air until the last moment and comes straight down.
    const k = (clock(e) - t0) / T, u = smoothstep(0, stab ? 0.8 : 1, k), a = lerp(a0, a1, u), r = lerp(r0, reach, u);
    place(w, S, P.x + Math.cos(a) * r, P.y + Math.sin(a) * r, stab ? 34 * Math.min(1, k * 2.4) * (1 - smoothstep(0.8, 1, k)) : Math.sin(u * Math.PI) * 22);
    yield;
  }
  S.n['z'] = 0;
  S.setAnim('plant');
  if (stab) {
    w.dropChalk(e.id);
    w.emit({ e: 'slam', x: S.x, y: S.y, power: 240 });
    if (dist(lx, ly, p.x, p.y) < POINT + p.r * 0.5) harm(w, lx, ly);
  } else sfx(w, S, 'pierce_wood', 0.35);
  yield* wait(e, stab ? rest(w, 0.3) : 0.08);
}

/** Plants the point, lifts the pencil, and draws a circle. */
function* pirouette(e: Enemy, b: Enemy, w: World): Brain {
  const p = w.player, near = dist(e.x, e.y, p.x, p.y) < dist(b.x, b.y, p.x, p.y), P = near ? e : b, S = near ? b : e;
  P.setAnim('point');
  S.setAnim('lift');
  const c = w.chalkCircle(e.id, P.x, P.y, REACH, LONG), a0 = Math.atan2(S.y - P.y, S.x - P.x), t0 = clock(e);
  while (clock(e) - t0 < 0.74) {
    fill(c, (clock(e) - t0) / 0.74);
    if (!steady(P) || !steady(S) || rubbed(w, c) || hushed(w, P.x, P.y)) {
      w.dropChalk(e.id);
      S.n['z'] = 0;
      yield;
      return;
    }
    // Winds back a little before it goes.
    const u = smoothstep(0, 0.6, clock(e) - t0);
    place(w, S, P.x + Math.cos(a0 - u * 0.7) * STAND, P.y + Math.sin(a0 - u * 0.7) * STAND, u * 18);
    yield;
  }
  S.setAnim('whirl');
  sfx(w, P, 'swipe');
  // The circle stays on the floor for as long as it is not safe to stand in.
  const t1 = clock(e), T = 0.58;
  while (clock(e) - t1 < T) {
    if (!steady(P) || !steady(S) || rubbed(w, c)) break;
    fill(c, 1);
    const u = (clock(e) - t1) / T, a = a0 - 0.7 + (1 - (1 - u) ** 1.6) * TAU * 2;
    place(w, S, P.x + Math.cos(a) * STAND, P.y + Math.sin(a) * STAND, 14 * (1 - u * u) + 2);
    if (dist(P.x, P.y, w.player.x, w.player.y) < REACH) harm(w, P.x, P.y);
    yield;
  }
  S.n['z'] = 0;
  w.dropChalk(e.id);
  // Dizzy. Legs all over the place, and in a perfectly straight line.
  P.setAnim('splay');
  S.setAnim('splay');
  const t2 = clock(e);
  while (clock(e) - t2 < rest(w, 1.35) && steady(P) && steady(S)) {
    const a = Math.atan2(S.y - P.y, S.x - P.x), d = dist(P.x, P.y, S.x, S.y), v = (84 - d) * 5 * w.dt;
    if (d < 84) {
      place(w, S, S.x + Math.cos(a) * v * 0.5, S.y + Math.sin(a) * v * 0.5, 0);
      place(w, P, P.x - Math.cos(a) * v * 0.5, P.y - Math.sin(a) * v * 0.5, 0);
    }
    yield;
  }
}

/** Half a wishbone. It goes looking for the other half. */
function* half(e: Enemy, w: World): Brain {
  e.setAnim('half');
  while (!num(e, 'twin')) {
    if (e.strung) {
      stop(e);
      yield;
      continue;
    }
    const o = byId(w, num(e, 'lost')), p = w.toPlayer(e);
    if (o && !o.yank && dist(o.x, o.y, e.x, e.y) < 34 && steady(o)) {
      // As if nothing had happened.
      e.n['twin'] = o.id;
      o.n['twin'] = e.id;
      e.n['second'] = 0;
      o.n['second'] = 1;
      sfx(w, e, 'guard', 0.6);
      return;
    }
    const dx = o ? o.x - e.x : w.player.x - e.x, dy = o ? o.y - e.y : w.player.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (!o && p.d < 130 && !hushed(w, e.x, e.y) && w.mayStrike(e, 1)) {
      const L = asFar(w, e.x, e.y, p.x, p.y, 140);
      stop(e);
      e.setAnim('crouch');
      if (!(yield* warn(e, w, w.chalkLine(e.id, e.x, e.y, e.x + p.x * L, e.y + p.y * L, 28, LONG), 0.6))) {
        if (!e.strung) e.setAnim('half');
        yield;
        continue;
      }
      e.setAnim('hop');
      sfx(w, e, 'swipe', 0.45);
      yield* charge(e, w, p.x, p.y, 430, L, 28, () => void (dist(e.x, e.y, w.player.x, w.player.y) < e.r * 0.85 + w.player.r && harm(w, e.x, e.y)));
      e.setAnim('half');
      yield* wait(e, 0.9);
      continue;
    }
    // Hop, and wobble, and hop.
    const t0 = clock(e), sx = e.x, sy = e.y, L = Math.min(56, d);
    while (clock(e) - t0 < 0.3 && !e.strung) {
      const u = (clock(e) - t0) / 0.3;
      place(w, e, sx + (dx / d) * L * u, sy + (dy / d) * L * u, Math.sin(u * Math.PI) * 14);
      yield;
    }
    e.n['z'] = 0;
    yield* wait(e, 0.22);
  }
}

export const wishbone: EnemyDef = {
  id: 'wishbone', name: 'Wishbone', about: 'Two feet, one thread. Pull both at once and make a wish.', kind: 'wing', hp: 17, r: 12, mass: 0.9, speed: 100, weight: 6, contact: 0, cost: 5, wary: false, loot: 1.6,
  *brain(e, w) {
    if (!num(e, 'twin') && !num(e, 'lost')) {
      // Comes out folded. The other foot was behind this one.
      const b = w.spawn('wishbone', e.x + 13, e.y + 2, { tear: e.tear, elite: e.elite });
      b.poor = e.poor;
      b.n['twin'] = e.id;
      b.n['second'] = 1;
      e.n['twin'] = b.id;
    }
    while (true) {
      const b = twinOf(e, w);
      if (!b) {
        e.n['twin'] = 0;
        yield* half(e, w);
        continue;
      }
      stop(e);
      if (num(e, 'second') || !steady(e) || !steady(b)) {
        // Caught by one foot: the other walks round it, tugging.
        const o = e.strung && !b.strung && steady(b) ? b : null;
        if (o && !num(e, 'second')) tug(e, o, w);
        else if (num(e, 'second') && e.strung && steady(b)) tug(e, b, w);
        else if (e.strung) e.setAnim('held');
        yield;
        continue;
      }
      const d = Math.min(dist(e.x, e.y, w.player.x, w.player.y), dist(b.x, b.y, w.player.x, w.player.y));
      if (d < 112 && !hushed(w, e.x, e.y) && !hushed(w, b.x, b.y) && num(e, 'steps') >= 2 && w.mayStrike(e, 1.4)) {
        e.n['steps'] = 0;
        yield* pirouette(e, b, w);
      }
      else {
        e.n['steps'] = num(e, 'steps') + (d < 104 ? 1 : 0.4);
        yield* stride(e, b, w);
        yield;
      }
    }
  },
  onTick: (e, w) => {
    const b = twinOf(e, w);
    if (!b) return void (e.weight = 5);
    // Worth more as a pair.
    e.weight = e.strung && b.strung ? 14 : 6;
    // The big one holds its tear open by both ends: one foot on your thread is not enough.
    if (e.elite) {
      const t = w.tears.find((q) => q.id === e.tear);
      if (t && (t.warden === e || t.warden === b)) t.warden = e.strung ? b : e;
    }
    if (!e.yank && (b.yank || dist(e.x, e.y, b.x, b.y) > 175)) snapBone(w, b, e);
  },
  onLand: (e, w) => {
    const b = twinOf(e, w);
    e.weight = 6;
    if (!b || num(e, 'granted')) return;
    if (b.yank) {
      e.n['granted'] = b.n['granted'] = 1;
      wish(w, e);
    } else if (!num(b, 'granted')) snapBone(w, e, b);
  },
  onDeath: (e, w) => w.dropChalk(e.id),
};
const tug = (held: Enemy, free: Enemy, w: World): void => {
  held.setAnim('held');
  free.setAnim('tug');
  const a = Math.atan2(free.y - held.y, free.x - held.x) + 2.3 * w.dt * (held.id & 1 ? 1 : -1);
  place(w, free, held.x + Math.cos(a) * STAND, held.y + Math.sin(a) * STAND, 3 + Math.abs(Math.sin(w.t * 9)) * 9);
};

// ------------------------------------------------------------------ The Silence

export interface Chord {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
}
export interface Hole {
  /** Seconds each of your strokes has been lying across it. */
  chew: Map<Stroke, number>;
  /** Strokes already counted. */
  known: Set<Stroke>;
  /** Threads that have been laid across it, relative to the middle. They hold for a while. */
  chords: Chord[];
  /** Bodies that were thrown in. */
  fed: Set<number>;
  art: Hazard;
  tag: Prop;
}
const holes = new WeakMap<Enemy, Hole>();
export const holeOf = (e: Enemy): Hole | null => holes.get(e) ?? null;

/** How long a line can lie in it before it goes; how long a line laid across it holds. */
export const BITE = 0.95;
const DARN = 3.6;
export const darnsNeeded = (e: Enemy): number => (e.elite ? 4 : 3);

const mend = (e: Enemy): void => {
  const h = holes.get(e);
  if (h) h.art.dead = h.tag.dead = true;
};
/** Enough has been put across it. Everything it swallowed comes back up at once. */
const closeHole = (e: Enemy, w: World): void => {
  const ate = num(e, 'ate'), r = 150 + Math.min(130, ate * 16);
  mend(e);
  w.emit({ e: 'star', x: e.x, y: e.y });
  w.emit({ e: 'cross', x: e.x, y: e.y, r });
  w.areaDamage(e.x, e.y, r, (16 + ate * 7) * w.hpScale, 'knot', 0, 380);
  w.player.charges = w.stats.pins;
  w.emit({ e: 'charge', n: w.stats.pins });
  w.kill(e, 'knot');
};

const gnaw = (e: Enemy, w: World, dt: number): void => {
  const h = holes.get(e);
  if (!h) return;
  const R = maw(e), ring = hushRadius(e), th = w.thread, near: Set<Stroke> = new Set();
  e.n['open'] = damp(num(e, 'open'), 1, 3, dt);
  h.art.x = h.art.x2 = h.tag.x = e.x;
  h.art.y = h.art.y2 = h.tag.y = e.y;
  h.art.r = R;
  for (const c of h.chords) c.t -= dt;
  h.chords = h.chords.filter((c) => c.t > 0);
  if (num(e, 'open') < 0.6) return;
  // Shots go out. Everyone else forgets what they came in for.
  for (const s of w.shots) if (!s.strung && !s.dead && dist(s.x, s.y, e.x, e.y) < R) w.endShot(s);
  for (const q of w.enemies) if (q !== e && !q.dead && !q.boss && dist(q.x, q.y, e.x, e.y) < R) q.chill = Math.max(q.chill, 0.2);
  let eaten = -1;
  th.strokes.forEach((s, k) => {
    const live = th.drawing && k === th.strokes.length - 1;
    let cross: Chord | null = null, touch = false;
    pieces(s, (ax, ay, bx, by) => {
      const u = segT(e.x, e.y, ax, ay, bx, by), qx = ax + (bx - ax) * u, qy = ay + (by - ay) * u, d = dist(e.x, e.y, qx, qy), l = dist(ax, ay, bx, by);
      if (d < ring) touch = true;
      if (d >= R || l < 1) return;
      const c = Math.sqrt(R * R - d * d), ux = (bx - ax) / l, uy = (by - ay) / l, a = Math.min(c, l * u), b = Math.min(c, l * (1 - u));
      if (a + b < R * 0.7 || cross) return;
      cross = { x0: qx - ux * a - e.x, y0: qy - uy * a - e.y, x1: qx + ux * b - e.x, y1: qy + uy * b - e.y, t: DARN };
    });
    if (!touch) return;
    near.add(s);
    if (live) return;
    if (cross && !h.known.has(s)) {
      h.known.add(s);
      h.chords.push(cross);
      sfx(w, e, 'stitch', 0.8);
    }
    const t = (h.chew.get(s) ?? 0) + dt;
    h.chew.set(s, t);
    if (t > BITE) eaten = k;
  });
  for (const s of h.chew.keys()) if (!near.has(s)) h.chew.delete(s);
  // Things reeled into it fill it as well as thread does.
  for (const c of w.cinches) if (dist(c.ax, c.ay, e.x, e.y) < R * 1.15) for (const f of c.flights) if (f.landed && f.ent !== c.anchor.ent && !h.fed.has(f.ent.id)) h.fed.add(f.ent.id);
  if (h.chords.length + h.fed.size >= darnsNeeded(e)) return closeHole(e, w);
  if (eaten >= 0) {
    const n = eaten + 1;
    e.n['ate'] = num(e, 'ate') + n;
    e.n['fat'] = Math.min(46, num(e, 'fat') + 5 * n);
    e.n['gulp'] = w.t;
    sfx(w, e, 'hush');
    w.snap('cut', n);
  }
};

function* drift(e: Enemy, w: World): Brain {
  while (true) {
    // Quiet collects. Two of them are only ever one of them, larger.
    for (const q of w.enemies) {
      if (q === e || q.def.id !== 'silence' || q.dead || dist(q.x, q.y, e.x, e.y) > maw(e) || num(q, 'fat') > num(e, 'fat')) continue;
      e.n['fat'] = Math.min(46, num(e, 'fat') + 14 + num(q, 'fat'));
      e.n['ate'] = num(e, 'ate') + num(q, 'ate');
      mend(q);
      q.dead = true;
    }
    // Comes to wherever something is about to be said.
    const line = w.thread.touching(e.x, e.y, 900, w.t, 0), tx = line ? line.x : w.player.x, ty = line ? line.y : w.player.y, d = dist(e.x, e.y, tx, ty);
    if (d > 14) go(e, w, tx - e.x, ty - e.y, e.def.speed * (line ? 1.25 : 0.8), 2);
    else stop(e);
    // A hole has to have some cloth round it.
    const q = w.arena.resolve(e.x, e.y, Math.min(76, maw(e) + 10)), k = 1 - Math.exp(-6 * w.dt);
    e.x += (q.x - e.x) * k;
    e.y += (q.y - e.y) * k;
    // And it stands beside a tear, never on top of one: two holes in the same place are only one mess.
    for (const t of w.tears) {
      if (t.dead || !t.open) continue;
      const hx = (t.dx * t.len) / 2, hy = (t.dy * t.len) / 2, u = segT(e.x, e.y, t.x - hx, t.y - hy, t.x + hx, t.y + hy), dx = e.x - (t.x - hx + hx * 2 * u), dy = e.y - (t.y - hy + hy * 2 * u), l = Math.hypot(dx, dy), out = Math.max(0, maw(e) + 24 - l) * k;
      e.x += (l > 1 ? dx / l : -t.dy) * out;
      e.y += (l > 1 ? dy / l : t.dx) * out;
    }
    yield;
  }
}

const HUSHED = { name: 'The Silence', about: 'Eats any thread left near it. Darn it: three lines across.' };
/** Nothing there to pin a label to, so the label has a body of its own. It goes where the quiet goes and cannot be touched. */
export const quiet: PropDef = { id: 'silence', ...HUSHED, r: 30, solid: false, fixed: true, weight: 0, mass: 1e6 };
export const silence: EnemyDef = {
  id: 'silence', ...HUSHED, kind: 'fluff', hp: 60, r: 40, mass: 60, speed: 36, weight: 0, contact: 0, cost: 6, loot: 6, thread: 'over',
  brain: (e, w) => {
    // There is nothing there to put a needle through.
    e.hidden = true;
    if (!holes.has(e)) {
      const tag = w.addProp(quiet, e.x, e.y);
      tag.yank = -1;
      tag.n['of'] = e.id;
      holes.set(e, { chew: new Map(), known: new Set(), chords: [], fed: new Set(), art: w.hazard({ kind: 'silence', x: e.x, y: e.y, r: 0, dur: 1e9, dmg: 0, owner: e.id }), tag });
    }
    return drift(e, w);
  },
  onTick: gnaw,
  onDeath: mend,
};

// ------------------------------------------------------------------ The Plate Kept Warm

const COOL = 12, SIT = 1;
export const supper: EnemyDef = {
  id: 'supper', name: 'The Plate Kept Warm', about: 'Has never hurt anybody. Eat it, or string it while it is hot.', kind: 'button', hp: 14, r: 17, mass: 1.6, speed: 48, weight: 22, contact: 0, cost: 4, harmless: true, loot: 2,
  *brain(e, w) {
    e.n['warm'] ??= 1;
    while (true) {
      const p = w.toPlayer(e), warm = num(e, 'warm'), pl = w.player;
      if (e.strung) {
        stop(e);
        e.setAnim('held');
      } else if (warm <= 0) {
        stop(e);
        e.setAnim('cold');
      } else {
        // It only wants you to have it while it is hot. Stand still beside it for a moment and it is yours.
        const still = p.d < 56 && pl.state === 'free' && !pl.moving && pl.hp < w.stats.maxHp && (w.n['suppers'] ?? 0) < 2;
        e.n['lid'] = clamp(num(e, 'lid') + (still ? w.dt / SIT : -w.dt * 2.5), 0, 1);
        if (p.d > 46) {
          go(e, w, p.x, p.y, e.def.speed * (0.6 + warm * 0.4));
          e.setAnim('walk');
        } else {
          stop(e);
          e.setAnim('wait');
        }
        if (num(e, 'lid') >= 1) {
          w.n['suppers'] = (w.n['suppers'] ?? 0) + 1;
          w.heal(1);
          return w.kill(e, 'other');
        }
      }
      yield;
    }
  },
  onTick: (e, _w, dt) => {
    // Held on a thread, it keeps.
    if (!e.strung) e.n['warm'] = Math.max(0, num(e, 'warm') - dt / COOL);
    e.weight = 4 + 18 * num(e, 'warm');
  },
};

export const KITCHEN: EnemyDef[] = [...WORDS, drip, kettle, shoulder, wishbone, silence, supper];
