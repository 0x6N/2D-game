// Turns a running World into pictures. Owns every cosmetic: cloth, thread, particles, camera, juice.
import type { Renderer, FloorTex } from '../gfx/renderer.ts';
import { Glow } from '../gfx/renderer.ts';
import { Cloth } from '../gfx/cloth.ts';
import { Ribbons } from '../gfx/ribbon.ts';
import type { Cinch, ThreadNode, World } from '../sim/world.ts';
import type { Enemy, Prop, Shot, Tear } from '../sim/ents.ts';
import type { SimEvent } from '../sim/events.ts';
import { EYELET_GAP } from '../sim/ents.ts';
import { TAU, clamp, clamp01, damp, dist, lerp, smoothstep } from '../core/math.ts';
import { type Rgb, mix } from '../core/color.ts';
import { Rng, hash1, noise1 } from '../core/rng.ts';
import { Particles } from './particles.ts';
import { Numbers, drawText } from './numbers.ts';
import { Rig, drawDoll, enemyRigs, type DollPose } from './rigs.ts';
import { type FloorPalette, quiltFloor } from '../art/floors.ts';
import { PATTERNS } from '../sim/patterns.ts';

export const RED: Rgb = 0xd2332e;
const HOT: Rgb = 0xff8a5c;
const COLD: Rgb = 0xbfe6ff;

const PALETTE: Record<string, Rgb[]> = {
  lint: [0xb7b1c4, 0x8d879b, 0x57506a, 0xb99a5f],
  snippet: [0xc6ced9, 0x8a7a52, 0x7d8798],
  pincushion: [0x6d3f63, 0x8a5280, 0x3d2540, 0xe9e2d2],
  thimble: [0x9aa3b5, 0x4a4258, 0x596274],
  moth: [0xe2d8c6, 0xb9ae9f, 0x6b6072],
};

interface Flower {
  sprite: string;
  x: number; y: number;
  rot: number; size: number;
  t: number;
}
interface Slack {
  t0: number;
  amp: number;
  seed: number;
}

export class WorldView {
  readonly cloth: Cloth;
  readonly ribbons: Ribbons;
  readonly fx = new Particles();
  readonly numbers = new Numbers();
  private readonly rig = new Rig();
  private readonly floor: FloorTex;
  private readonly rng = new Rng(9);
  private readonly slack = new Map<ThreadNode, Slack>();
  private flowers: Flower[] = [];
  private blooms: { x: number; y: number; r: number; max: number; v: number }[] = [];
  private bloomArr = new Float32Array(64);
  private shake = 0;
  private kickX = 0;
  private kickY = 0;
  private t = 0;
  private aber = 0;
  private hurt = 0;
  private land = 0;
  private pull = 0;
  private lunge = 0;
  private lean = 0;
  private tipX = 0;
  private tipY = 0;
  private trail: number[] = [];
  private tallyShown = 0;
  private tallyPunch = 0;
  private yanks: { c: Cinch; t: number }[] = [];
  private toastY = 0;
  private cam = { x: 0, y: 0, zoom: 1 };
  shakeScale = 1;
  faded = 1;

  constructor(readonly r: Renderer, readonly w: World, readonly pal: FloorPalette, seed = 1) {
    const a = w.arena, m = 40;
    this.cloth = new Cloth(r.gl, a.x0 - m, a.y0 - m, a.w + m * 2, a.h + m * 2);
    this.ribbons = new Ribbons(r.gl);
    this.floor = r.bakeFloor(quiltFloor(a, pal, seed), a.x0 - 16, a.y0 - 16, a.w + 32, a.h + 32, 1.9);
    this.cam.x = w.player.x;
    this.cam.y = w.player.y;
  }

  dispose(): void {
    this.floor.target.dispose();
    this.cloth.dispose();
  }

  private bump(p: number, dx = 0, dy = 0): void {
    this.shake = Math.min(1, this.shake + p * this.shakeScale);
    this.kickX += dx * this.shakeScale;
    this.kickY += dy * this.shakeScale;
  }

  colors(e: { def?: { id: string }; species: string }): Rgb[] {
    return PALETTE[e.def?.id ?? ''] ?? [0x8d879b, 0x57506a, 0xd9d0c0];
  }

  // ------------------------------------------------------------------ events

  consume(events: readonly SimEvent[]): void {
    for (const e of events) this.on(e);
  }

  private on(e: SimEvent): void {
    const fx = this.fx, c = this.cloth;
    switch (e.e) {
      case 'lunge':
        c.drag(e.x, e.y, 80, e.dx * 320, e.dy * 320);
        c.poke(e.x, e.y, 60, -90);
        fx.fluff(e.x, e.y + 12, 4, 0xe9e0cc, 90, 0.7);
        fx.spark({ kind: Glow.Ring, x: e.x, y: e.y + 6, w0: 8, w1: 34, h0: 5, h1: 20, color: 0xffe9c8, life: 0.22, a: 0.5, p: 0.22 });
        this.lunge = 1;
        this.trail = [e.x, e.y - 6];
        break;
      case 'lungeEnd':
        this.land = 1;
        c.poke(e.x, e.y, 70, -130);
        c.drag(e.x, e.y, 90, (this.w.player.ldx ?? 0) * 200, (this.w.player.ldy ?? 0) * 200);
        break;
      case 'pierce': {
        const k = Math.min(1, e.n / 8);
        fx.spark({ kind: Glow.Streak, x: e.x, y: e.y - 6, w0: 60 + k * 40, h0: 5, w1: 100 + k * 60, h1: 0.6, rot: Math.atan2(e.dy, e.dx), color: 0xfff2d8, life: 0.16, a: 1, hdr: 3 });
        fx.spark({ kind: Glow.Glint, x: e.x, y: e.y - 6, w0: 22 + k * 16, w1: 4, rot: this.rng.angle(), vr: 6, color: mix(0xffe2b0, HOT, k), life: 0.24, a: 1, hdr: 3 });
        if (e.ent.etype === 'enemy') fx.burst(e.x, e.y, 5, this.colors(e.ent as Enemy), 190, { dx: e.dx, dy: e.dy, spread: 0.7 });
        fx.burst(e.x, e.y, 3, [RED, HOT], 150, { dx: e.dx, dy: e.dy, spread: 1.2, life: 0.5 });
        this.bump(0.09, e.dx * 5, e.dy * 5);
        c.poke(e.x, e.y, 60, 90);
        this.tallyPunch = 1;
        break;
      }
      case 'stitch':
        fx.spark({ kind: Glow.Ring, x: e.x, y: e.y, w0: 4, w1: 26, color: 0xffd27a, life: 0.3, a: 0.9, p: 0.25, hdr: 2 });
        c.pinch(e.x, e.y, 90, 260);
        break;
      case 'deflect':
        fx.spark({ kind: Glow.Glint, x: e.x, y: e.y - 6, w0: 46, w1: 8, rot: 0.4, color: COLD, life: 0.22, a: 1, hdr: 4 });
        fx.burst(e.x, e.y, 6, [0xffffff, 0xc6ced9], 220, { dx: -e.dx, dy: -e.dy, spread: 0.9, life: 0.4 });
        this.bump(0.22, -e.dx * 10, -e.dy * 10);
        break;
      case 'snap':
        for (const n of this.slack.keys()) if (!this.w.nodes.includes(n)) this.slack.delete(n);
        fx.burst(e.x, e.y, 10 + e.lost * 2, [RED, 0x8f1d22, HOT], 230, { life: 1.1 });
        this.bump(0.15);
        break;
      case 'pull': {
        const k = Math.min(1, e.n / 9);
        this.pull = 1;
        this.aber = Math.max(this.aber, 0.02 + k * 0.05);
        this.bump(0.12 + k * 0.2);
        const ci = this.w.cinches.find((q) => q.id === e.id);
        if (ci) this.yanks.push({ c: ci, t: 0 });
        c.pinch(e.ax, e.ay, 170 + e.n * 24, 420 + e.n * 90);
        // Announce the hand.
        const px = e.ax, py = clamp(e.ay - 74, this.cam.y - 250, this.cam.y + 250);
        this.toastY = 0;
        e.patterns.forEach((p, i) => {
          this.toasts.push({ id: p.id, mult: p.mult, x: px, y: py - i * 27, t: -i * 0.075, life: 1.25 });
        });
        break;
      }
      case 'cross':
        fx.spark({ kind: Glow.Glint, x: e.x, y: e.y, w0: 62, w1: 12, rot: 0.785, color: 0xffd9a0, life: 0.3, a: 1, hdr: 4 });
        fx.spark({ kind: Glow.Ring, x: e.x, y: e.y, w0: 8, w1: e.r, color: HOT, life: 0.3, a: 0.8, p: 0.2, hdr: 2 });
        fx.burst(e.x, e.y, 6, [RED, HOT, 0xf3e6cf], 230);
        c.poke(e.x, e.y, 70, 190);
        this.bump(0.08);
        break;
      case 'land': {
        const k = (e.i + 1) / Math.max(1, e.n);
        fx.spark({ kind: Glow.Disc, x: e.x, y: e.y, w0: 34 + k * 30, w1: 6, color: 0xfff0d0, life: 0.12, a: 0.9, hdr: 3 });
        fx.burst(e.x, e.y, 5, e.ent.etype === 'enemy' ? this.colors(e.ent as Enemy) : [0xffffff, RED], 260);
        c.poke(e.x, e.y, 80, -150);
        this.bump(0.1 + k * 0.08);
        break;
      }
      case 'knot': {
        const k = Math.min(1, e.n / 9);
        fx.spark({ kind: Glow.Ring, x: e.x, y: e.y, w0: 14, w1: e.r * 1.25, color: 0xffc98a, life: 0.36, a: 1, p: 0.16, hdr: 3 });
        fx.spark({ kind: Glow.Disc, x: e.x, y: e.y, w0: e.r * 0.9, w1: e.r * 0.4, color: HOT, life: 0.2, a: 0.9, hdr: 2.5 });
        if (e.n >= 4) fx.spark({ kind: Glow.Rays, x: e.x, y: e.y, w0: e.r * 0.8, w1: e.r * 2.1, rot: this.rng.angle(), vr: 1.2, p: 5 + Math.min(6, e.n), color: 0xffe0b0, life: 0.45, a: 0.7 + k * 0.4, hdr: 2.4 });
        fx.burst(e.x, e.y, 8 + e.n * 3, [RED, HOT, 0xf3e6cf, 0xe9b44c], 240 + e.n * 34, { up: 220 });
        fx.fluff(e.x, e.y, 4 + e.n, 0xfff6e4, 170 + e.n * 14);
        c.poke(e.x, e.y, 130 + e.n * 16, 330 + e.n * 60);
        c.pinch(e.x, e.y, 200 + e.n * 20, -(260 + e.n * 60));
        this.bump(0.2 + k * 0.5);
        const big = 26 + Math.min(44, Math.sqrt(e.total) * 2.6);
        this.numbers.add(String(e.total), e.x, e.y - 24, big, e.n >= 6 ? 0xffd27a : 0xfff1d6, { life: 1.15, vy: -60, punch: 1.4, rot: this.rng.spread(0.08) });
        break;
      }
      case 'hit':
        if (e.src === 'impact' || e.src === 'knot' || e.src === 'burn' || e.src === 'shock' || e.src === 'blast') {
          if (e.amount >= 2) this.numbers.add(String(e.amount), e.x + this.rng.spread(12), e.y - 18, 13 + Math.min(12, Math.sqrt(e.amount)), e.src === 'burn' ? HOT : 0xf3e6cf, { life: 0.55, vx: this.rng.spread(40), punch: 0.5 });
        }
        break;
      case 'die': {
        const cols = this.colors(e.ent as Enemy), en = e.ent as Enemy;
        const n = Math.round(14 + en.r * 0.7);
        fx.burst(e.x, e.y, n, cols, 230, { dx: e.vx, dy: e.vy, spread: 2.2, up: 200, life: 1.15, size: 1.05 });
        fx.fluff(e.x, e.y, 3 + en.r * 0.15, 0xe9e2f2, 90, 1.1);
        fx.spark({ kind: Glow.Puff, x: e.x, y: e.y - 6, w0: en.r * 1.2, w1: en.r * 2.6, color: cols[0]!, life: 0.4, a: 0.5, p: this.rng.next(), add: 0.4 });
        this.unravel(e.x, e.y - 8, cols, 2 + (en.r > 18 ? 1 : 0), e.vx, e.vy);
        c.poke(e.x, e.y, en.r * 4, 130);
        break;
      }
      case 'spawn':
        if (e.tear) fx.burst(e.x, e.y, 5, [0x57506a, 0x2b2438], 120);
        break;
      case 'tearOpen': {
        const t = e.ent as Tear;
        for (let i = 0; i < 16; i++) {
          const u = (i / 15 - 0.5) * t.len;
          fx.burst(t.x + t.dx * u, t.y + t.dy * u, 2, [this.pal.ground[0]!.color, 0xf6eed6, 0x57506a], 170, { life: 1 });
        }
        c.pinch(t.x, t.y, t.len, -640);
        c.poke(t.x, t.y, t.len, 260);
        this.bump(0.3);
        break;
      }
      case 'mend': {
        const t = e.ent as Tear;
        this.blooms.push({ x: t.x, y: t.y, r: 10, max: e.last ? 2600 : 330 + t.eyelets.length * 34, v: e.last ? 900 : 520 });
        this.sprout(t, e.clean ? 26 : 18);
        for (let i = 0; i < 10; i++) {
          const u = (i / 9 - 0.5) * t.len;
          fx.spark({ kind: Glow.Glint, x: t.x + t.dx * u, y: t.y + t.dy * u, w0: 26, w1: 3, rot: 0.4, color: 0xffd98a, life: 0.5, delay: i * 0.025, hdr: 3 });
        }
        fx.burst(t.x, t.y, 18, [0xf3e6cf, 0xe9b44c, 0xe9a7a0, 0x86a866], 260, { sprite: 'fx/petal', life: 1.4, up: 260 });
        c.pinch(t.x, t.y, t.len * 1.1, 900);
        this.bump(e.last ? 0.55 : 0.35);
        if (e.last) this.aber = 0.05;
        break;
      }
      case 'shotEnd':
        fx.spark({ kind: Glow.Puff, x: e.x, y: e.y, w0: 6, w1: 18, color: COLD, life: 0.25, a: 0.5, p: this.rng.next() });
        fx.burst(e.x, e.y, 2, [0xe9f6ff, 0x9fb7cf], 90, { life: 0.4 });
        break;
      case 'strike':
        fx.spark({ kind: Glow.Ring, x: e.x, y: e.y, w0: e.r * 0.4, w1: e.r * 1.1, color: COLD, life: 0.3, a: 0.9, p: 0.2, hdr: 2 });
        fx.fluff(e.x, e.y, 10, 0xd9d0c0, 210);
        c.poke(e.x, e.y, e.r * 1.7, -480);
        this.bump(0.3);
        break;
      case 'blast':
        fx.spark({ kind: Glow.Disc, x: e.x, y: e.y, w0: e.r * 1.3, w1: e.r * 0.5, color: 0xffd9a0, life: 0.25, a: 1, hdr: 4 });
        fx.spark({ kind: Glow.Ring, x: e.x, y: e.y, w0: e.r * 0.3, w1: e.r * 1.2, color: HOT, life: 0.4, a: 1, p: 0.18, hdr: 2 });
        fx.fluff(e.x, e.y, 14, 0x57506a, 260, 1.4);
        c.poke(e.x, e.y, e.r * 2, 620);
        this.bump(0.5);
        break;
      case 'slam':
        fx.fluff(e.x, e.y, 5, 0xd9d0c0, 160);
        c.poke(e.x, e.y, 90, -240);
        this.bump(0.12);
        break;
      case 'hurt':
        this.hurt = 1;
        this.aber = 0.09;
        this.bump(0.6, e.dx * 16, e.dy * 16);
        fx.fluff(e.x, e.y, 12, 0xffffff, 210, 1);
        fx.burst(e.x, e.y, 10, [0xf3e6cf, 0x9fc4e8, 0xd2332e], 240);
        c.poke(e.x, e.y, 130, -420);
        break;
      case 'die!':
        this.bump(0.8);
        fx.fluff(e.x, e.y, 30, 0xffffff, 260, 1.2);
        break;
      case 'heal':
        fx.spark({ kind: Glow.Ring, x: this.w.player.x, y: this.w.player.y, w0: 8, w1: 46, color: 0xffb0a0, life: 0.5, a: 0.8, p: 0.2 });
        break;
      case 'pickup':
        fx.spark({ kind: Glow.Glint, x: e.x, y: e.y, w0: 16, w1: 3, rot: 0.4, color: 0xffd98a, life: 0.2, hdr: 2 });
        break;
      default:
        break;
    }
  }

  // Loose strands that whip away when something comes undone.
  private strands: { p: Float32Array; v: Float32Array; n: number; t: number; life: number; color: Rgb }[] = [];
  private unravel(x: number, y: number, cols: readonly Rgb[], n: number, vx: number, vy: number): void {
    for (let k = 0; k < n; k++) {
      const m = 11, p = new Float32Array(m * 2), v = new Float32Array(m * 2);
      const a0 = this.rng.angle(), curl = this.rng.pick([-1, 1]) * this.rng.range(0.55, 0.95);
      for (let i = 0; i < m; i++) {
        const a = a0 + i * curl, r = 3 + i * 1.3;
        p[i * 2] = x + Math.cos(a) * r;
        p[i * 2 + 1] = y + Math.sin(a) * r;
        const s = 60 + i * 24;
        v[i * 2] = Math.cos(a0 + i * 0.12) * s + vx * 0.4 + this.rng.spread(30);
        v[i * 2 + 1] = Math.sin(a0 + i * 0.12) * s * 0.8 + vy * 0.4 + this.rng.spread(30);
      }
      this.strands.push({ p, v, n: m, t: 0, life: this.rng.range(0.7, 1.1), color: this.rng.pick(cols) });
    }
    if (this.strands.length > 60) this.strands.splice(0, this.strands.length - 60);
  }

  private sprout(t: Tear, n: number): void {
    const kinds = ['deco/flowerA', 'deco/flowerB', 'deco/flowerC', 'deco/leafs', 'deco/leafs'];
    for (let i = 0; i < n; i++) {
      const u = this.rng.spread(t.len * 0.62), v = this.rng.spread(1);
      const off = Math.sign(v) * (13 + Math.abs(v) ** 1.6 * 62);
      this.flowers.push({ sprite: this.rng.pick(kinds), x: t.x + t.dx * u - t.dy * off, y: t.y + t.dy * u + t.dx * off, rot: this.rng.spread(0.5), size: this.rng.range(0.7, 1.15), t: -0.12 - Math.abs(off) * 0.006 - this.rng.next() * 0.25 });
    }
  }

  private toasts: { id: string; mult: number; x: number; y: number; t: number; life: number }[] = [];

  // ------------------------------------------------------------------ frame

  /** `alpha` blends between the previous and current simulation tick; `dt` is real seconds. */
  frame(alpha: number, dt: number, opts: { hud?: boolean } = {}): void {
    const r = this.r, w = this.w, p = w.player;
    this.t += dt;
    r.time = this.t;
    const X = (e: { x: number; px: number }): number => lerp(e.px, e.x, alpha);
    const Y = (e: { y: number; py: number }): number => lerp(e.py, e.y, alpha);
    const px = X(p), py = Y(p);

    // Smoothed action envelopes.
    const lunging = p.state === 'lunge';
    this.lunge = lunging ? 1 : damp(this.lunge, 0, 16, dt);
    this.land = damp(this.land, 0, 11, dt);
    this.pull = damp(this.pull, 0, 6, dt);
    this.hurt = damp(this.hurt, 0, 2.6, dt);
    this.aber = damp(this.aber, 0, 7, dt);
    this.lean = damp(this.lean, clamp(p.vx / 252, -1, 1) * 0.12, 10, dt);

    // Cloth reacts to feet.
    this.cloth.weigh(px, py + 10, 46, 5.5, dt);
    for (const e of w.enemies) if (!e.hidden && !e.def.flying) this.cloth.weigh(e.x, e.y + 6, e.r * 2.4, 2 + e.mass * 0.9, dt);
    if (lunging) this.cloth.drag(px, py, 60, p.ldx * 2600 * dt, p.ldy * 2600 * dt);
    this.cloth.update(dt);
    this.fx.update(dt);
    this.numbers.update(dt);

    // Camera: leads slightly toward the aim, widens for long threads.
    const a = w.arena;
    let ext = 0;
    for (const n of w.nodes) ext = Math.max(ext, dist(n.x, n.y, px, py));
    const zoomT = clamp(1.08 - Math.max(0, ext - 260) * 0.0006, 0.86, 1.08);
    this.cam.zoom = damp(this.cam.zoom, zoomT, 2.4, dt);
    const vw = r.viewW / this.cam.zoom, vh = r.viewH / this.cam.zoom;
    const lead = 46;
    let tx = px + Math.cos(p.aim) * lead, ty = py + Math.sin(p.aim) * lead * 0.8;
    const mx = Math.max(0, a.w / 2 + 70 - vw / 2), my = Math.max(0, a.h / 2 + 70 - vh / 2);
    tx = clamp(tx, -mx, mx);
    ty = clamp(ty, -my, my);
    this.cam.x = damp(this.cam.x, tx, 5.2, dt);
    this.cam.y = damp(this.cam.y, ty, 5.2, dt);
    this.shake = Math.max(0, this.shake - dt * 1.9);
    this.kickX = damp(this.kickX, 0, 13, dt);
    this.kickY = damp(this.kickY, 0, 13, dt);
    const sh = this.shake * this.shake * 17;
    const c = r.cam;
    c.x = this.cam.x;
    c.y = this.cam.y;
    c.zoom = this.cam.zoom;
    c.sx = noise1(this.t * 27, 1) * sh + this.kickX;
    c.sy = noise1(this.t * 27, 2) * sh + this.kickY;
    r.post.aberration = this.aber;
    r.post.hurt = this.hurt * 0.85 + (p.hp <= 1 && p.state !== 'dead' ? 0.28 + 0.1 * Math.sin(this.t * 5) : 0);

    // ---- materials
    const cv = r.camVec(), b = r.batch, rb = this.ribbons;
    r.beginMaterials();
    let nb = 0;
    for (const bl of this.blooms) {
      bl.r = Math.min(bl.max, bl.r + bl.v * dt * (0.35 + 0.65 * (1 - bl.r / bl.max)));
      if (nb < 16) this.bloomArr.set([bl.x, bl.y, bl.r, 1], nb++ * 4);
    }
    r.drawFloor(this.floor, this.cloth, this.faded, this.bloomArr, nb);

    // flowers that grew
    for (const f of this.flowers) {
      f.t += dt;
      const k = clamp01(f.t / 0.42);
      if (k <= 0) continue;
      const s = f.size * (k < 1 ? 1 + 0.35 * Math.sin(k * Math.PI) - (1 - k) ** 2 : 1);
      const d = this.cloth.sample(f.x, f.y);
      b.draw(f.sprite, f.x + d[0], f.y + d[1], { rot: f.rot + (1 - k) * 1.2 + Math.sin(this.t * 1.7 + f.x) * 0.05, sx: Math.max(0.01, s) });
    }
    b.flush(cv);

    for (const t of w.tears) rb.drawTear(cv, t.x, t.y, t.ang, t.len, t.gape, t.id * 7.3, this.t, 0xe8dcc0, 0x140d22, 0x5a4a8a);
    this.drawEyelets(b);
    b.flush(cv);
    for (const ch of w.chalks) {
      const k = clamp01(ch.t / ch.dur);
      if (ch.kind === 'line') rb.drawChalk(cv, 0, [ch.x, ch.y, ch.x2, ch.y2], [ch.w, 0], k, this.t, 0xe4f4ff);
      else if (ch.kind === 'circle') rb.drawChalk(cv, 1, [ch.x, ch.y, ch.r, 0], [0, 0], k, this.t, 0xe4f4ff);
      else rb.drawChalk(cv, 2, [ch.x, ch.y, ch.r, 0], [ch.ang, ch.half], k, this.t, 0xe4f4ff);
    }

    // shadows
    for (const q of w.props) if (!q.dead) b.shadow('blob', X(q) + 5, Y(q) + q.r * 0.55, { sx: q.r / 13, sy: q.r / 11 }, 0.42, 1.4);
    for (const e of w.enemies) {
      if (e.hidden) continue;
      const s = (e.r / 13) * this.emergeK(e), f = e.def.flying ? 0.7 : 1;
      b.shadow('blob', X(e) + (e.def.flying ? 9 : 3), Y(e) + e.r * 0.62 + (e.def.flying ? 9 : 0), { sx: s * f, sy: s * f }, e.def.flying ? 0.26 : 0.4, 1.6);
    }
    for (const s of w.shots) b.shadow('blob', X(s) + 4, Y(s) + 9, { sx: s.r / 17, sy: s.r / 15 }, 0.3, 1.4);
    for (const k of w.pickups) b.shadow('blob', X(k) + 2, Y(k) + 6, { sx: 0.45 }, 0.3, 1.2);
    b.shadow('blob', px + 3, py + 21, { sx: 1.05 + this.lunge * 0.5, sy: 1.0 }, 0.42, 1.6);
    b.flush(cv);

    // thread
    this.drawThread(rb, px, py, alpha);
    rb.flush(cv);

    // sorted actors
    const list: { y: number; f: () => void }[] = [];
    for (const q of w.props) if (!q.dead) list.push({ y: Y(q) + q.r * 0.4, f: () => this.drawProp(q, X(q), Y(q)) });
    for (const e of w.enemies) if (!e.hidden) list.push({ y: Y(e) + e.r * 0.4 + (e.def.flying ? 14 : 0), f: () => this.drawEnemy(e, X(e), Y(e)) });
    for (const s of w.shots) list.push({ y: Y(s) + 4, f: () => this.drawShot(s, X(s), Y(s)) });
    for (const k of w.pickups) {
      const hop = Math.abs(Math.sin(Math.min(k.t * 5, Math.PI * 1.5))) * 12 * Math.max(0, 1 - k.t);
      const nm = k.kind === 'button' ? (k.value >= 5 ? 'pick/button5' : 'pick/button1') : 'pick/stuffing';
      list.push({ y: Y(k), f: () => b.draw(nm, X(k), Y(k) - 3 - hop + Math.sin(this.t * 3 + k.seed * 9) * 1.5, { rot: Math.sin(this.t * 2 + k.seed * 20) * 0.25, sx: Math.min(1, k.t * 6), glow: 0.12 }) });
    }
    list.push({ y: py + 14, f: () => this.drawPlayer(px, py) });
    list.sort((m, n) => m.y - n.y);
    this.fx.drawBits(b, false);
    for (const l of list) l.f();
    b.flush(cv);
    this.drawStitchMarks(rb);
    this.drawStrands(rb, dt);
    rb.flush(cv);
    this.fx.drawBits(b, true);
    this.numbers.draw(b);
    if (opts.hud !== false) this.drawTally(b, px, py, dt);
    this.drawToasts(b, dt);
    b.flush(cv);

    this.lights(px, py);
    this.fx.drawSparks(r);
    this.worldGlow(px, py);
    r.finish();
  }

  private emergeK(e: Enemy): number {
    return e.scale * (e.emerge > 0 ? 0.35 + 0.65 * smoothstep(0.55, 0, e.emerge) : 1);
  }

  private drawEnemy(e: Enemy, x: number, y: number): void {
    const b = this.r.batch, rig = enemyRigs[e.def.id];
    const k = this.emergeK(e);
    const st = e.stun > 0 && !e.yank ? Math.sin(this.t * 34 + e.id) * 0.1 : 0;
    const strung = e.strung > 0 ? Math.sin(this.t * 22 + e.id * 3) * 1.3 : 0;
    const spin = e.yank ? this.t * 13 + e.id : st;
    const flash = e.flash > 0 ? e.flash / 0.12 : 0;
    this.rig.at(b, x + strung, y, k, Math.cos(e.face) < 0 ? -1 : 1, spin, { flash: flash * 0.85, fade: 0, a: e.emerge > 0.45 ? (0.55 - e.emerge) * 10 : 1 });
    if (rig) rig(this.rig, e, this.t, this.w);
    else this.rig.part('lint/body', 0, -4);
    if (e.hp < e.maxHp && e.tough && !e.boss) this.hpBar(x, y - e.r * e.scale - 22, e.hp / e.maxHp, e.r * 1.5);
  }

  private hpBar(x: number, y: number, k: number, w: number): void {
    this.r.glow(Glow.Solid, x, y, w + 2, 3.4, 0, 0x120c1a, 0.85, 0, 0);
    this.r.glow(Glow.Solid, x - w * (1 - k), y, w * k, 2, 0, 0xffc46a, 1, 0, 0, 1.4);
  }

  private drawShot(s: Shot, x: number, y: number): void {
    const b = this.r.batch;
    const n = s.kind === 'dust' ? 'shot/dust' : 'shot/pin';
    const rot = s.kind === 'dust' ? this.t * 5 + s.id : s.spin;
    const k = Math.min(1, s.age * 9);
    b.draw(n, x, y - 6, { rot, sx: (s.r / 7.5) * k, glow: s.strung ? 0.1 : 0.55 });
  }

  private drawProp(q: Prop, x: number, y: number): void {
    const wb = Math.sin(q.wobble * 16) * q.wobble * 0.16;
    this.r.batch.draw(`prop/${q.def.id}`, x, y - (q.def.id === 'reel' ? 10 : 2), { rot: wb + (q.yank ? this.t * 9 : 0) });
  }

  private pose: DollPose = { x: 0, y: 0, aim: 0, face: 0, run: 0, walk: 0, lunge: 0, lungeAng: 0, land: 0, hurt: 0, pull: 0, dead: 0, t: 0, lean: 0, scale: 1 };
  private run = 0;
  private deadT = 0;
  private drawPlayer(x: number, y: number): void {
    const p = this.w.player, q = this.pose;
    this.run = damp(this.run, p.moving && p.state === 'free' ? 1 : 0, 14, 1 / 60);
    if (p.state === 'dead') this.deadT += 1 / 60;
    q.x = x;
    q.y = y - 4;
    q.aim = p.aim;
    q.run = this.run;
    q.walk = p.walk;
    q.lunge = this.lunge;
    q.lungeAng = Math.atan2(p.ldy, p.ldx);
    q.land = this.land * (1 - this.lunge);
    q.hurt = Math.max(0, 1 - p.hurtT * 3);
    q.pull = this.pull;
    q.dead = this.deadT;
    q.t = this.t;
    q.lean = this.lean;
    const blink = p.iframes > 0 && p.hurtT < 1.2 && Math.sin(this.t * 38) > 0.2 ? 0.45 : 1;
    const o = drawDoll(this.rig, this.r.batch, q, { a: blink, flash: p.hurtT < 0.09 ? 0.9 : 0 });
    this.tipX = o.eyeX;
    this.tipY = o.eyeY;
  }

  // ------------------------------------------------------------------ thread

  private buf = new Float32Array(2 * 640);
  private bn = 0;

  private seg(ax: number, ay: number, bx: number, by: number, sl: Slack | undefined, taut: number): void {
    const d = dist(ax, ay, bx, by), m = clamp(Math.ceil(d / 11), 2, 34);
    const nx = d > 0 ? -(by - ay) / d : 0, ny = d > 0 ? (bx - ax) / d : 0;
    const age = sl ? this.t - sl.t0 : 1, seed = sl?.seed ?? 0;
    const vib = (sl?.amp ?? 0) * Math.exp(-age * 6.5) * Math.cos(age * 74);
    const loose = (1 - taut) * Math.min(1, age * 2.2) * Math.min(1, d / 120);
    for (let i = this.bn === 0 ? 0 : 1; i <= m; i++) {
      const u = i / m, s1 = Math.sin(u * Math.PI), s2 = Math.sin(u * TAU);
      const o = s1 * vib + (s1 * Math.sin(this.t * 1.6 + seed) * 4.5 + s2 * Math.cos(this.t * 2.1 + seed * 2) * 3.4) * loose;
      if (this.bn >= 638) return;
      this.buf[this.bn * 2] = ax + (bx - ax) * u + nx * o;
      this.buf[this.bn * 2 + 1] = ay + (by - ay) * u + ny * o - 6 + s1 * loose * 5;
      this.bn++;
    }
  }

  private emit(rb: Ribbons, hw: number, col: Rgb, glow: number): void {
    if (this.bn < 2) return;
    rb.strandShadow(this.buf, this.bn, hw, 4, 11, 0.34);
    rb.strand(this.buf, this.bn, hw, col, 1, glow);
    this.bn = 0;
  }

  private drawThread(rb: Ribbons, px: number, py: number, alpha: number): void {
    const nodes = this.w.nodes;
    for (const k of this.slack.keys()) if (!nodes.includes(k)) this.slack.delete(k);
    const full = nodes.length >= this.w.stats.spool;
    const heat = clamp01((nodes.length - 2) / 7);
    const col = mix(RED, full ? 0xff9a5a : 0xff5a3c, heat * 0.8 + (full ? 0.2 + 0.2 * Math.sin(this.t * 18) : 0));
    const ex = this.tipX || px, ey = this.tipY || py;
    this.bn = 0;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      let s = this.slack.get(n);
      if (!s) {
        s = { t0: this.t, amp: 13, seed: hash1(n.ent.id * 31 + i) * 9 };
        this.slack.set(n, s);
      }
      const ax = lerp(n.ent.px, n.ent.x, alpha) + n.ox, ay = lerp(n.ent.py, n.ent.y, alpha) + n.oy;
      const q = nodes[i + 1];
      if (q) this.seg(ax, ay, lerp(q.ent.px, q.ent.x, alpha) + q.ox, lerp(q.ent.py, q.ent.y, alpha) + q.oy, this.slack.get(q) ?? s, 0);
      else this.seg(ax, ay, ex, ey + 6, s, this.lunge * 0.9);
    }
    this.emit(rb, 1.75, col, heat * 0.4);
    // A little tail when nothing is strung: the thread is always part of her.
    if (!nodes.length) {
      this.bn = 0;
      const back = this.lunge > 0.1 ? Math.atan2(-this.w.player.ldy, -this.w.player.ldx) : 1.2 + Math.sin(this.t * 1.4) * 0.3 - this.lean * 5;
      const L = 24 + this.lunge * 90;
      for (let i = 0; i <= 9; i++) {
        const u = i / 9;
        this.buf[i * 2] = ex + Math.cos(back) * L * u + Math.sin(this.t * 5 + u * 5) * 3.6 * u;
        this.buf[i * 2 + 1] = ey + Math.sin(back) * L * u * 0.8 + Math.cos(this.t * 4.3 + u * 6) * 2.6 * u;
        this.bn++;
      }
      rb.strand(this.buf, this.bn, 1.5, RED, 1, 0.05, 0.5);
      this.bn = 0;
    }
    // Pulls in flight.
    for (const y of this.yanks) {
      const c = y.c;
      y.t += 1 / 60;
      let far = null as (typeof c.beads)[number] | null;
      for (const q of c.beads) if (!q.landed && (!far || q.len > far.len)) far = q;
      this.bn = 0;
      if (far && !c.done) {
        const e = far.ent;
        const pts = far.path;
        this.buf[0] = lerp(e.px, e.x, alpha);
        this.buf[1] = lerp(e.py, e.y, alpha) - 6;
        this.bn = 1;
        let acc = 0;
        for (let i = 2; i < pts.length; i += 2) {
          acc += dist(pts[i - 2]!, pts[i - 1]!, pts[i]!, pts[i + 1]!);
          if (acc > far.s + 2) {
            this.buf[this.bn * 2] = pts[i]!;
            this.buf[this.bn * 2 + 1] = pts[i + 1]! - 6;
            this.bn++;
          }
        }
      }
      const k = clamp01(1 - y.t / 0.3);
      if (k > 0 && !c.done) {
        if (!this.bn) {
          this.buf[0] = c.ax;
          this.buf[1] = c.ay - 6;
          this.bn = 1;
        }
        this.buf[this.bn * 2] = lerp(c.ax, ex, k);
        this.buf[this.bn * 2 + 1] = lerp(c.ay - 6, ey, k);
        this.bn++;
      }
      this.emit(rb, 2.1, 0xff7a4a, 0.45);
    }
    this.yanks = this.yanks.filter((y) => !y.c.done && y.t < 3);
  }

  /** Bright stitches over each strung body so what is caught is never in doubt. */
  private drawStitchMarks(rb: Ribbons): void {
    const nodes = this.w.nodes;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (n.ent.etype === 'tear') continue;
      const a = nodes[i - 1], z = nodes[i + 1] ?? this.w.player;
      const dx = z.x - (a?.x ?? n.x), dy = z.y - (a?.y ?? n.y), l = Math.hypot(dx, dy) || 1;
      const r = Math.min(13, n.ent.r * 0.62), ux = (dx / l) * r, uy = (dy / l) * r;
      const lift = n.ent.etype === 'enemy' && (n.ent as Enemy).def.flying ? 18 : 7;
      this.buf.set([n.x - ux, n.y - uy - lift, n.x, n.y - lift - 2.5, n.x + ux, n.y + uy - lift]);
      rb.strandShadow(this.buf, 3, 2, 1, 2, 0.5);
      rb.strand(this.buf, 3, 2.3, 0xff5a3c, 1, 0.3);
    }
  }

  private drawStrands(rb: Ribbons, dt: number): void {
    for (const s of this.strands) {
      s.t += dt;
      const k = Math.exp(-3.6 * dt);
      for (let i = 0; i < s.n * 2; i++) {
        s.v[i]! *= k;
        s.p[i]! += s.v[i]! * dt;
      }
      for (let it = 0; it < 2; it++)
        for (let i = 0; i + 1 < s.n; i++) {
          const dx = s.p[i * 2 + 2]! - s.p[i * 2]!, dy = s.p[i * 2 + 3]! - s.p[i * 2 + 1]!, d = Math.hypot(dx, dy) || 1, o = (d - 9) * 0.45;
          if (d < 9) continue;
          s.p[i * 2]! += (dx / d) * o;
          s.p[i * 2 + 1]! += (dy / d) * o;
          s.p[i * 2 + 2]! -= (dx / d) * o;
          s.p[i * 2 + 3]! -= (dy / d) * o;
        }
      const a = clamp01((s.life - s.t) / 0.3);
      rb.strandShadow(s.p, s.n, 1.4, 3, 7, 0.22 * a);
      rb.strand(s.p, s.n, 1.5, s.color, a, 0.02);
    }
    if (this.strands.length) this.strands = this.strands.filter((s) => s.t < s.life);
  }

  private drawEyelets(b: Renderer['batch']): void {
    for (const t of this.w.tears) {
      if (!t.open || t.gape < 0.05) continue;
      for (let i = 0; i < t.eyelets.length; i++) {
        const u = (i - (t.eyelets.length - 1) / 2) * EYELET_GAP, st = t.eyelets[i]!;
        const e = clamp01(1 - Math.abs((u * 2) / t.len) ** 2.2);
        const h = (27 * Math.sqrt(e) + 11) * Math.max(0.35, t.gape);
        for (const sd of [-1, 1]) {
          const x = t.x + t.dx * u - t.dy * h * sd, y = t.y + t.dy * u + t.dx * h * sd;
          const pulse = st === 0 ? 0.35 + 0.35 * Math.sin(this.t * 5 + i) : 0;
          b.draw(st === 0 ? 'deco/eyelet' : 'deco/eyeletOn', x, y, { glow: pulse, sx: st === 1 ? 1.12 : 1 });
        }
        if (st > 0) {
          const x0 = t.x + t.dx * u + t.dy * h, y0 = t.y + t.dy * u - t.dx * h;
          const j = t.eyelets[i + 1] ? 1 : 0, u2 = u + (j ? EYELET_GAP : 0);
          this.buf.set([x0, y0, t.x + t.dx * u - t.dy * h, t.y + t.dy * u + t.dx * h, t.x + t.dx * u2 + t.dy * h, t.y + t.dy * u2 - t.dx * h]);
          this.ribbons.strandShadow(this.buf, j ? 3 : 2, 1.9, 2, 4, 0.4);
          this.ribbons.strand(this.buf, j ? 3 : 2, 1.9, st === 2 ? 0xc92f2b : 0xff6a44, 1, st === 2 ? 0.02 : 0.3);
        }
      }
    }
  }

  // ------------------------------------------------------------------ light and in-world text

  private lights(px: number, py: number): void {
    const r = this.r, w = this.w;
    r.light(px, py - 20, 110, 430, 0xffd9a0, 0.95);
    if (this.lunge > 0.05) r.light(px, py, 60, 220, HOT, 1.2 * this.lunge);
    for (const t of w.tears) if (t.gape > 0.05) r.light(t.x, t.y, 34, t.len * 1.25, 0x8a7cff, 0.95 * t.gape);
    for (const s of w.shots) if (!s.strung) r.light(s.x, s.y, 26, 96, COLD, 1.05);
    const n = w.nodes.length;
    if (n > 2) for (const q of w.nodes) r.light(q.x, q.y, 30, 120, 0xff6a3c, 0.35 + n * 0.06);
    for (const y of this.yanks) r.light(y.c.ax, y.c.ay, 50, 330, 0xffa060, 1.7);
    for (const c of w.chalks) if (c.kind !== 'line') r.light(c.x, c.y, 40, c.r * 1.7, COLD, 0.5 * (c.t / c.dur));
  }

  private worldGlow(px: number, py: number): void {
    const r = this.r, w = this.w;
    for (const s of w.shots) if (!s.strung) r.glow(Glow.Disc, s.x, s.y - 6, s.r * 3.1, s.r * 3.1, 0, COLD, 0.34);
    for (const e of w.enemies) if (e.stun > 0 && !e.yank && !e.dead) for (let i = 0; i < 3; i++) {
      const a = this.t * 5 + (i * TAU) / 3;
      r.glow(Glow.Glint, e.x + Math.cos(a) * e.r * 0.9, e.y - e.r - 12 + Math.sin(a) * 5, 6, 6, 0.4, 0xffe2a0, 0.9, 0, 1, 2);
    }
    if (this.lunge > 0.03) {
      const p = w.player;
      r.glow(Glow.Streak, px - p.ldx * 34, py - 8 - p.ldy * 34, 92, 9 * this.lunge, Math.atan2(p.ldy, p.ldx), 0xffb890, 0.75 * this.lunge, 0, 1, 1.6);
      r.glow(Glow.Glint, px + p.ldx * 50, py - 8 + p.ldy * 50, 20, 20, 0.4, 0xffffff, this.lunge, 0, 1, 2.5);
    }
    void TAU;
  }

  /** The running tally that hangs off the needle: what a pull would be worth right now. */
  private drawTally(b: Renderer['batch'], px: number, py: number, dt: number): void {
    const t = this.w.lastTally;
    this.tallyPunch = damp(this.tallyPunch, 0, 9, dt);
    if (!t || t.nodes.length < 2) {
      this.tallyShown = 0;
      return;
    }
    this.tallyShown = this.tallyShown < t.total ? Math.min(t.total, this.tallyShown + Math.max(1, (t.total - this.tallyShown) * 14 * dt)) : t.total;
    const heat = clamp01((t.nodes.length - 2) / 7), s = 0.5 + heat * 0.38 + this.tallyPunch * 0.24;
    const col = mix(0xfff1d6, 0xffb14a, heat);
    drawText(b, String(Math.round(this.tallyShown)), px, py - 62 - heat * 8, s, col, 1, Math.sin(this.t * 9) * 0.02 * heat, 0.25 + heat * 0.5);
  }

  private drawToasts(b: Renderer['batch'], dt: number): void {
    for (const q of this.toasts) {
      q.t += dt;
      if (q.t < 0) continue;
      const u = q.t / q.life, a = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1;
      const k = clamp01(q.t / 0.1), s = (0.6 + 0.4 * k) * (1 + 0.4 * Math.max(0, 1 - q.t / 0.14));
      const nm = `w/${q.id}`;
      const m = `×${(1 + q.mult).toFixed(1).replace(/\.0$/, '')}`;
      b.draw(nm, q.x - 26, q.y - q.t * 16, { sx: s * 0.92, a, glow: 0.3 });
      drawText(b, m, q.x + 74 * s, q.y - q.t * 16, 0.46 * s, 0xffc46a, a, 0, 0.4);
    }
    this.toasts = this.toasts.filter((q) => q.t < q.life);
    void PATTERNS;
  }
}
