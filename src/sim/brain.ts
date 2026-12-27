// Building blocks for creature behaviour. Brains are generators: `yield` means "wait one tick", and
// `yield*` runs a sub-behaviour to completion. Timing uses the creature's own clock so being strung
// or chilled slows its attacks, and being stunned pauses them.
import { TAU, angleDiff, clamp, dampAngle, len } from '../core/math.ts';
import type { Brain } from './types.ts';
import type { Enemy } from './ents.ts';
import type { World } from './world.ts';
import { toward } from './ways.ts';

export const clock = (e: Enemy): number => e.n['clock'] ?? 0;

export function* wait(e: Enemy, sec: number): Brain {
  const end = clock(e) + sec;
  while (clock(e) < end) yield;
}

export const stop = (e: Enemy): void => {
  e.vx = 0;
  e.vy = 0;
};

export const go = (e: Enemy, w: World, dx: number, dy: number, speed: number, accel = 8): void => {
  const l = len(dx, dy) || 1, k = 1 - Math.exp(-accel * w.dt);
  e.vx += ((dx / l) * speed - e.vx) * k;
  e.vy += ((dy / l) * speed - e.vy) * k;
  if (speed > 1) e.face = Math.atan2(e.vy, e.vx);
};

export const facePlayer = (e: Enemy, w: World, rate = 10): void => {
  const p = w.toPlayer(e);
  e.face = dampAngle(e.face, Math.atan2(p.y, p.x), rate, w.dt);
};

/** Walk toward the player for up to `sec`, stopping early inside `range`. Returns whether in range. */
export function* chase(e: Enemy, w: World, sec: number, range = 0, speed = e.def.speed): Generator<void, boolean, void> {
  const end = clock(e) + sec;
  const wob = w.rng.angle();
  while (clock(e) < end) {
    const p = toward(e, w);
    if (p.d < range && !p.round) {
      stop(e);
      return true;
    }
    // With a long way round to go, a bit brisker and without the dawdling.
    const s = Math.sin(clock(e) * 2.1 + wob) * (p.round ? 0.08 : 0.35);
    go(e, w, p.x - p.y * s, p.y + p.x * s, p.round ? speed * 1.2 : speed);
    yield;
  }
  return false;
}

/** Circle the player at a preferred distance. */
export function* orbit(e: Enemy, w: World, sec: number, dist: number, speed = e.def.speed, dir = w.rng.chance(0.5) ? 1 : -1): Brain {
  const end = clock(e) + sec;
  while (clock(e) < end) {
    const p = toward(e, w), k = p.round ? 1 : clamp((p.d - dist) / 60, -1, 1), side = p.round ? 0 : dir * (1 - Math.abs(k) * 0.6);
    go(e, w, p.x * k - p.y * side, p.y * k + p.x * side, speed);
    if (e.n['wall']) dir = -dir as 1 | -1;
    yield;
  }
}

export function* wander(e: Enemy, w: World, sec: number, speed = e.def.speed * 0.6): Brain {
  const end = clock(e) + sec;
  let a = w.rng.angle(), next = 0;
  while (clock(e) < end) {
    if (clock(e) > next || e.n['wall']) {
      a = w.rng.angle();
      next = clock(e) + w.rng.range(0.5, 1.3);
    }
    go(e, w, Math.cos(a), Math.sin(a), speed, 5);
    yield;
  }
}

/** Straight committed dash along `ang`. Stops on walls. Returns true if it hit one. */
export function* rush(e: Enemy, w: World, ang: number, speed: number, dist: number, onStep?: () => void): Generator<void, boolean, void> {
  let gone = 0;
  const cx = Math.cos(ang), cy = Math.sin(ang);
  e.face = ang;
  while (gone < dist) {
    e.vx = cx * speed;
    e.vy = cy * speed;
    onStep?.();
    yield;
    gone += speed * w.dt;
    if (e.n['wall'] && gone > 12) {
      stop(e);
      return true;
    }
  }
  stop(e);
  return false;
}

/** Ring of shots. */
export const ring = (w: World, e: { x: number; y: number; id: number }, n: number, speed: number, kind = 'pin', phase = 0, r = 7): void => {
  for (let i = 0; i < n; i++) {
    const a = phase + (i / n) * TAU;
    w.shoot({ kind, x: e.x + Math.cos(a) * 14, y: e.y + Math.sin(a) * 14, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r, owner: e.id });
  }
};

export const fan = (w: World, e: { x: number; y: number; id: number }, ang: number, n: number, spread: number, speed: number, kind = 'pin', r = 7): void => {
  for (let i = 0; i < n; i++) {
    const a = ang + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
    w.shoot({ kind, x: e.x + Math.cos(a) * 14, y: e.y + Math.sin(a) * 14, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r, owner: e.id });
  }
};

/** Is a needle travelling along (dx,dy) hitting this creature's front? */
export const frontal = (e: Enemy, dx: number, dy: number, half = 1.1): boolean => Math.abs(angleDiff(e.face, Math.atan2(-dy, -dx))) < half;
