// How things move. Every creature is a paper doll of baked parts, posed procedurally each frame.
import type { Batch, DrawOpts } from '../gfx/batch.ts';
import type { Enemy } from '../sim/ents.ts';
import type { World } from '../sim/world.ts';
import { TAU, angleDiff, clamp01, lerp, smoothstep } from '../core/math.ts';

export class Rig {
  b!: Batch;
  x = 0;
  y = 0;
  s = 1;
  flip = 1;
  rot = 0;
  base: DrawOpts = {};
  /** Length of the frame being drawn, in seconds. */
  dt = 1 / 60;

  at(b: Batch, x: number, y: number, s: number, flip: number, rot: number, base: DrawOpts): this {
    this.b = b;
    this.x = x;
    this.y = y;
    this.s = s;
    this.flip = flip;
    this.rot = rot;
    this.base = base;
    return this;
  }

  /** Draw a part at a local offset; flip mirrors the whole figure, rot spins it about its origin. */
  part(name: string, px: number, py: number, rot = 0, sx = 1, sy = sx, extra?: DrawOpts): void {
    const s = this.s, f = this.flip;
    const cr = Math.cos(this.rot), sr = Math.sin(this.rot);
    const lx = px * f * s, ly = py * s;
    const X = this.x + lx * cr - ly * sr, Y = this.y + lx * sr + ly * cr;
    const c = Math.cos(rot), n = Math.sin(rot);
    // local matrix = rot(this.rot) * flip * rot(part) * scale
    const ax = c * sx * f, ay = n * sx, bx = -n * sy * f, by = c * sy;
    const sp = this.b.atlas.get(name);
    this.b.put(sp, X, Y, (ax * cr - ay * sr) * s, (ax * sr + ay * cr) * s, (bx * cr - by * sr) * s, (bx * sr + by * cr) * s, extra ? { ...this.base, ...extra } : this.base);
  }
}

export interface DollPose {
  x: number;
  y: number;
  aim: number;
  face: number;
  /** 0 idle .. 1 full run */
  run: number;
  walk: number;
  lunge: number;
  lungeAng: number;
  land: number;
  hurt: number;
  pull: number;
  dead: number;
  t: number;
  lean: number;
  scale: number;
  /** 0 standing .. 1 sat down, legs out, as rag dolls sit. */
  sit?: number;
  /** Which bake of the doll to use: 'doll' or the close-up 'dollL'. */
  set?: string;
  /** Leaves the needle out. */
  bare?: boolean;
}

export const drawDoll = (g: Rig, b: Batch, p: DollPose, o: DrawOpts): { eyeX: number; eyeY: number } => {
  const lookUp = Math.sin(p.aim) < -0.45 && p.lunge < 0.1;
  const flip = Math.cos(p.lunge > 0.05 ? p.lungeAng : p.aim) < 0 ? -1 : 1;
  const breathe = Math.sin(p.t * 2.6) * (1 - p.run);
  const out = { eyeX: p.x, eyeY: p.y };
  if (p.dead > 0) {
    const k = smoothstep(0, 0.6, p.dead);
    g.at(b, p.x, p.y + k * 10, p.scale, flip, -k * 1.45 * flip, o);
  } else if (p.lunge > 0.02) {
    // Stretched out flat along the needle.
    const a = p.lungeAng;
    const up = Math.sin(a);
    // (Kept within half a turn: her head goes only some of the way round with it, and some of nearly a whole turn is upside down.)
    const ang = angleDiff(0, flip > 0 ? a : Math.PI - a);
    const st = 1 + 0.22 * p.lunge, sq = 1 - 0.14 * p.lunge;
    g.at(b, p.x, p.y - 8, p.scale, flip, 0, o);
    const c = Math.cos(ang), s = Math.sin(ang);
    const L = (dx: number, dy: number): [number, number] => [dx * c - dy * s, dx * s + dy * c];
    const parts: [string, number, number, number, number, number][] = [
      ['doll/leg', -17, 4, ang + Math.PI / 2 - 0.1, 1, st],
      ['doll/leg', -15, -3, ang + Math.PI / 2 + 0.2, 1, st],
      [up < -0.5 ? 'doll/bodyB' : 'doll/body', -8, 0, ang + Math.PI / 2 + 0.08, sq, st],
      ['doll/needle', 24, 2, ang, 1.06, 1],
      ['doll/knot', -8, -10, ang - 0.7, 1, 1.15],
      [up < -0.5 ? 'doll/headB' : 'doll/head', 5, -4, ang * 0.55, 1.03, 0.98],
      ['doll/arm', 6, 3, ang - Math.PI / 2 + 0.05, 1, 1.1],
    ];
    for (const [n, dx, dy, r, sx, sy] of parts) {
      const q = L(dx, dy);
      g.part(n, q[0], q[1], r, sx, sy);
    }
    const q = L(12, 2);
    out.eyeX = p.x + q[0] * flip * p.scale;
    out.eyeY = p.y - 8 + q[1] * p.scale;
    return out;
  } else g.at(b, p.x, p.y, p.scale, flip, p.lean + (p.hurt > 0 ? Math.sin(p.t * 60) * 0.12 * p.hurt : 0), o);

  const step = Math.sin(p.walk * 0.092), step2 = Math.cos(p.walk * 0.092);
  const bob = Math.abs(step2) * 3.2 * p.run + breathe * 0.6;
  const sq = p.land > 0 ? 1 + 0.34 * p.land : 1, sy = 1 / sq;
  const lift = (n: number): number => Math.max(0, n) * 4 * p.run;
  // Needle rests over the shoulder; swings out when pulling.
  const aimLocal = flip > 0 ? p.aim : Math.PI - p.aim;
  const rest = lookUp ? -0.75 : -2.2;
  const na = p.pull > 0 ? lerp(rest, aimLocal + Math.PI, Math.min(1, p.pull * 1.4)) : rest + step * 0.1 * p.run;
  const S = p.set ?? 'doll', sit = p.sit ?? 0, down = sit * 9;
  if (sit < 0.5) {
    g.part(`${S}/leg`, -4.6, 12 - lift(step), step * 0.75 * p.run, 1, sy);
    g.part(`${S}/leg`, 4.6, 12 - lift(-step), -step * 0.75 * p.run, 1, sy);
  }
  if (!lookUp && !p.bare) g.part(`${S}/needle`, -10 - sit * 9, 2 - bob + sit * 15, lerp(na, -0.12, sit));
  g.part(`${S}/arm`, -10, -5 - bob + down, 0.32 + step * 0.7 * p.run - p.pull * 1.2 + sit * 0.16);
  g.part(`${S}/arm`, 10, -5 - bob + down, -0.32 + step * 0.7 * p.run + p.pull * 1.5 - sit * 0.16);
  g.part(lookUp ? `${S}/bodyB` : `${S}/body`, 0, 4 - bob + down, step * 0.04 * p.run, sq * (1 + breathe * 0.012), sy * (1 - breathe * 0.012));
  if (sit >= 0.5) {
    // Legs straight out toward us, toes apart.
    g.part(`${S}/leg`, -6, 19, 0.42, 1, 0.86);
    g.part(`${S}/leg`, 6, 19, -0.42, 1, 0.86);
  }
  if (lookUp && !p.bare) g.part(`${S}/needle`, 2, 2 - bob, na);
  const hy = -19 * sy - bob * 1.25 + down;
  g.part(`${S}/knot`, -step * 0.8 * p.run, hy - 15, -p.lean * 2.4 * flip + step * 0.16 * p.run + breathe * 0.03, 1, 1);
  g.part(lookUp ? `${S}/headB` : `${S}/head`, 0, hy, step * 0.05 * p.run + p.lean * -0.4 * flip + sit * Math.sin(p.t * 0.9) * 0.05, sq * 1.0, sy);
  const nx = -10 + Math.cos(na) * -10, ny = 2 - bob + Math.sin(na) * -10;
  out.eyeX = p.x + nx * flip * p.scale;
  out.eyeY = p.y + ny * p.scale;
  return out;
};

export type EnemyDraw = (g: Rig, e: Enemy, t: number, w: World) => void;

const wig = (t: number, f: number, a: number): number => Math.sin(t * f) * a;

export const enemyRigs: Record<string, EnemyDraw> = {
  lint(g, e, t) {
    const k = e.anim === 'ready' ? 1 - Math.exp(-e.animT * 9) : 0;
    const hop = e.anim === 'hop' ? 1 : 0;
    const sx = 1 + k * 0.24 - hop * 0.16 + wig(t + e.id, 7, 0.04), sy = 1 - k * 0.26 + hop * 0.2 + wig(t + e.id, 7, -0.04);
    g.part('lint/body', 0, -6 + k * 4 - hop * 12 - Math.abs(wig(t + e.id, 6, 3)), wig(t + e.id, 3.1, 0.12), sx, sy);
  },
  snippet(g, e, t) {
    const dash = e.anim === 'snip', open = e.anim === 'open';
    const a = (dash || open ? e.face : -Math.PI / 2 + wig(t + e.id, 9, 0.1) + Math.cos(e.face) * 0.35) + Math.PI / 2;
    const ap = dash ? 0.1 + Math.abs(Math.sin(e.animT * 34)) * 0.35 : open ? 0.16 + 0.5 * clamp01(e.animT * 4) : 0.16 + Math.abs(wig(t + e.id, 9, 0.1));
    g.flip = 1;
    const bob = dash || open ? 0 : Math.abs(wig(t + e.id, 9, 4));
    g.part('snippet/half', 0, -8 - bob, a - ap);
    g.part('snippet/half', 0, -8 - bob, a + ap, -1, 1);
    g.part('snippet/screw', 0, -8 - bob, 0);
  },
  pincushion(g, e, t) {
    const sw = e.anim === 'swell' ? clamp01(e.animT * 2.2) : e.anim === 'spike' ? 1 : e.anim === 'bare' ? -0.6 * Math.exp(-e.animT * 2) : 0;
    const sx = 1 + sw * 0.13 + wig(t + e.id, 4, 0.02), sy = 1 + sw * 0.1 - wig(t + e.id, 4, 0.03);
    const n = 12, out = e.spiky ? 1 : e.anim === 'swell' ? clamp01(e.animT * 1.6) * 0.3 : e.anim === 'bare' ? 0 : 0.12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.2;
      if (out > 0.03) g.part('pincushion/pin', Math.cos(a) * (9 + out * 8) * sx, -5 + Math.sin(a) * (7 + out * 6) * sy, a, 0.4 + out * 0.65, 1);
    }
    g.part('pincushion/body', 0, -5, wig(t + e.id, 3, 0.04), sx, sy);
  },
  thimble(g, e, t) {
    const walk = e.anim === 'walk' ? 1 : 0, st = Math.sin(t * 7 + e.id);
    const raise = e.anim === 'raise' ? clamp01(e.animT * 2.4) : 0, slam = e.anim === 'slam' ? Math.exp(-e.animT * 5) : 0;
    const c = Math.cos(e.face), s = Math.sin(e.face), up = s < -0.3;
    g.flip = 1;
    g.part('thimble/foot', -9, 12 - Math.max(0, st) * 5 * walk);
    g.part('thimble/foot', 9, 12 - Math.max(0, -st) * 5 * walk);
    const shield = (): void => {
      const k = raise * 20 - slam * 16;
      g.part('thimble/shield', c * (17 + slam * 18), -2 + s * 11 - k, c * 0.2, 0.42 + Math.abs(s) * 0.58, 1);
    };
    if (e.guarding && up) shield();
    const sq = slam * 0.18;
    g.part('thimble/dome', 0, -8 - raise * 8 + slam * 6 - Math.abs(st) * 2 * walk, c * 0.08 + st * 0.05 * walk - raise * c * 0.15, 1 + sq, 1 - sq);
    if (!up) g.part('thimble/face', c * 7, 0 - raise * 8 + slam * 6 - Math.abs(st) * 2 * walk);
    if (!(e.guarding && up)) shield();
  },
  moth(g, e, t) {
    const puff = e.anim === 'puff';
    const f = puff ? 0.55 + wig(t, 40, 0.08) : 0.35 + 0.65 * Math.abs(Math.sin(t * 15 + e.id));
    const hover = -20 + wig(t + e.id, 3.3, 5);
    g.flip = 1;
    const tilt = Math.cos(e.face) * 0.25;
    g.part('moth/wing', 2, hover, tilt - 0.1, f, 1);
    g.part('moth/wing', -2, hover, tilt + 0.1, -f, 1);
    g.part('moth/body', 0, hover, tilt, 1, 1);
  },
};
