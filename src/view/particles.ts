// Cosmetic particles. Lit ones are little sprites of thread and fluff; glowing ones are HDR shapes.
import type { Rgb } from '../core/color.ts';
import { b8, g8, r8 } from '../core/color.ts';
import { Rng } from '../core/rng.ts';
import type { Batch } from '../gfx/batch.ts';
import type { Glow, Renderer } from '../gfx/renderer.ts';

interface Bit {
  sprite: string;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  rot: number; vr: number;
  t: number; life: number;
  size: number;
  color: Rgb;
  drag: number; grav: number;
  /** Sways like something light. */
  float: number;
  over: boolean;
}
interface Spark {
  kind: Glow;
  x: number; y: number; vx: number; vy: number;
  w0: number; h0: number; w1: number; h1: number;
  rot: number; vr: number;
  t: number; life: number; delay: number;
  color: Rgb; a: number; p: number; add: number; hdr: number; drag: number;
  ease: number;
}

export class Particles {
  readonly rng = new Rng(77);
  private bits: Bit[] = [];
  private sparks: Spark[] = [];
  density = 1;

  clear(): void {
    this.bits.length = 0;
    this.sparks.length = 0;
  }

  bit(o: Partial<Bit> & { sprite: string; x: number; y: number; color: Rgb }): void {
    if (this.bits.length > 700) this.bits.shift();
    this.bits.push({ z: 0, vx: 0, vy: 0, vz: 0, rot: this.rng.angle(), vr: this.rng.spread(8), t: 0, life: 0.9, size: 1, drag: 3, grav: 420, float: 0, over: false, ...o });
  }
  spark(o: Partial<Spark> & { kind: Glow; x: number; y: number; w0: number; color: Rgb; life: number }): void {
    if (this.sparks.length > 500) this.sparks.shift();
    const h0 = o.h0 ?? o.w0;
    this.sparks.push({ vx: 0, vy: 0, h0, w1: o.w1 ?? o.w0, h1: o.h1 ?? (o.h0 !== undefined ? h0 : (o.w1 ?? o.w0)), rot: 0, vr: 0, t: 0, delay: 0, a: 1, p: 0, add: 1, hdr: 1, drag: 0, ease: 1, ...o });
  }

  /** A spray of thread ends. */
  burst(x: number, y: number, n: number, colors: readonly Rgb[], speed: number, o: { dx?: number; dy?: number; spread?: number; sprite?: string; life?: number; size?: number; up?: number; over?: boolean } = {}): void {
    n = Math.round(n * this.density);
    const r = this.rng;
    for (let i = 0; i < n; i++) {
      const dir = o.dx !== undefined ? Math.atan2(o.dy ?? 0, o.dx) + r.spread(o.spread ?? 0.8) : r.angle();
      const s = speed * r.range(0.25, 1);
      this.bit({
        sprite: o.sprite ?? (r.chance(0.3) ? 'fx/curl' : 'fx/bit'), x, y, z: r.range(4, 18), vx: Math.cos(dir) * s, vy: Math.sin(dir) * s * 0.85, vz: r.range(0.4, 1) * (o.up ?? 160),
        color: r.pick(colors), life: (o.life ?? 0.8) * r.range(0.7, 1.3), size: (o.size ?? 1) * r.range(0.7, 1.25), over: o.over ?? false,
      });
    }
  }
  /** An embroidered circle flung outward: impact rings are made of stitches, not light. */
  stitchRing(x: number, y: number, r0: number, r1: number, colors: readonly Rgb[], life = 0.42, w = 1): void {
    const n = Math.max(10, Math.round((r1 * 6.28) / 17));
    const v = ((r1 - r0) * 5.2) / (1 - Math.exp(-5.2 * life));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832;
      this.bit({ sprite: 'fx/bit', x: x + Math.cos(a) * r0, y: y + Math.sin(a) * r0, z: 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0, grav: 0, drag: 5.2, rot: a + Math.PI / 2, vr: 0, color: colors[i % colors.length]!, life, size: w, over: false });
    }
  }
  fluff(x: number, y: number, n: number, color: Rgb, speed: number, size = 1): void {
    n = Math.round(n * this.density);
    const r = this.rng;
    for (let i = 0; i < n; i++) {
      const a = r.angle(), s = speed * r.range(0.3, 1);
      this.bit({ sprite: 'fx/fluff', x, y, z: r.range(2, 14), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.85, vz: r.range(20, 80), color, life: r.range(0.7, 1.5), size: size * r.range(0.5, 1.1), grav: 40, float: 1, drag: 3.4, vr: r.spread(3) });
    }
  }

  update(dt: number): void {
    for (const p of this.bits) {
      p.t += dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.x += p.vx * dt + (p.float ? Math.sin(p.t * 5 + p.rot) * 14 * dt : 0);
      p.y += p.vy * dt;
      p.vz -= p.grav * dt;
      p.z += p.vz * dt;
      if (p.z < 0) {
        p.z = 0;
        p.vz = Math.abs(p.vz) > 60 ? -p.vz * 0.35 : 0;
        p.vr *= 0.5;
        p.vx *= 0.7;
        p.vy *= 0.7;
      }
      p.rot += p.vr * dt;
    }
    if (this.bits.length) this.bits = this.bits.filter((p) => p.t < p.life);
    for (const s of this.sparks) {
      if (s.delay > 0) {
        s.delay -= dt;
        continue;
      }
      s.t += dt;
      const k = Math.exp(-s.drag * dt);
      s.vx *= k;
      s.vy *= k;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
    }
    if (this.sparks.length) this.sparks = this.sparks.filter((p) => p.t < p.life);
  }

  drawBits(b: Batch, over: boolean): void {
    for (const p of this.bits) {
      if (p.over !== over) continue;
      const u = p.t / p.life, a = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
      if (!over && p.z > 1) b.shadow('fx/bit', p.x + p.z * 0.25, p.y + 2, { rot: p.rot, sx: p.size, a }, 0.25, 1.5);
      b.draw(p.sprite, p.x, p.y - p.z, { rot: p.rot, sx: p.size * (0.6 + a * 0.4), r: r8(p.color) / 255, g: g8(p.color) / 255, b: b8(p.color) / 255, a });
    }
  }
  drawSparks(r: Renderer): void {
    for (const s of this.sparks) {
      if (s.delay > 0) continue;
      const u = s.t / s.life, e = 1 - (1 - u) ** (1 + s.ease * 2);
      const a = s.a * (1 - u) ** 1.4;
      r.glow(s.kind, s.x, s.y, s.w0 + (s.w1 - s.w0) * e, s.h0 + (s.h1 - s.h0) * e, s.rot, s.color, a, s.p, s.add, s.hdr);
    }
  }
}
