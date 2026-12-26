// The ground is a sheet of cloth. This is a cheap damped membrane on a coarse grid: height for
// ripples and dents, plus a sideways displacement so the fabric can be dragged and gathered.
// Purely cosmetic; it listens to the simulation and never feeds back.
import { clamp } from '../core/math.ts';
import type { GL } from './gl.ts';

export class Cloth {
  readonly cols: number;
  readonly rows: number;
  private h: Float32Array;
  private vh: Float32Array;
  private dx: Float32Array;
  private dy: Float32Array;
  private vx: Float32Array;
  private vy: Float32Array;
  private out: Float32Array;
  readonly tex: WebGLTexture;
  private acc = 0;
  energy = 0;

  constructor(private readonly gl: GL, readonly x0: number, readonly y0: number, readonly w: number, readonly hgt: number, readonly cell = 17) {
    this.cols = Math.max(4, Math.ceil(w / cell));
    this.rows = Math.max(4, Math.ceil(hgt / cell));
    const n = this.cols * this.rows;
    this.h = new Float32Array(n);
    this.vh = new Float32Array(n);
    this.dx = new Float32Array(n);
    this.dy = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.out = new Float32Array(n * 4);
    this.tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, this.cols, this.rows, 0, gl.RGBA, gl.FLOAT, this.out);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  dispose(): void {
    this.gl.deleteTexture(this.tex);
  }

  private each(x: number, y: number, r: number, f: (i: number, k: number, gx: number, gy: number) => void): void {
    const c = this.cell;
    const i0 = clamp(Math.floor((x - r - this.x0) / c), 0, this.cols - 1), i1 = clamp(Math.ceil((x + r - this.x0) / c), 0, this.cols - 1);
    const j0 = clamp(Math.floor((y - r - this.y0) / c), 0, this.rows - 1), j1 = clamp(Math.ceil((y + r - this.y0) / c), 0, this.rows - 1);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const gx = this.x0 + (i + 0.5) * c - x, gy = this.y0 + (j + 0.5) * c - y;
        const d2 = (gx * gx + gy * gy) / (r * r);
        if (d2 >= 1) continue;
        const k = (1 - d2) * (1 - d2);
        f(j * this.cols + i, k, gx, gy);
      }
  }

  /** Vertical kick: negative presses down, positive puffs up. */
  poke(x: number, y: number, r: number, power: number): void {
    this.each(x, y, r, (i, k) => void (this.vh[i]! += power * k));
  }
  /** Gathers cloth toward a point (positive) or pushes it away (negative). */
  pinch(x: number, y: number, r: number, power: number): void {
    this.each(x, y, r, (i, k, gx, gy) => {
      const l = Math.hypot(gx, gy) || 1;
      const m = power * k * Math.min(1, l / (r * 0.18));
      this.vx[i]! -= (gx / l) * m;
      this.vy[i]! -= (gy / l) * m;
    });
  }
  drag(x: number, y: number, r: number, px: number, py: number): void {
    this.each(x, y, r, (i, k) => {
      this.vx[i]! += px * k;
      this.vy[i]! += py * k;
    });
  }
  /** Standing weight: nudges height toward a shallow dent. */
  weigh(x: number, y: number, r: number, depth: number, dt: number): void {
    this.each(x, y, r, (i, k) => void (this.vh[i]! -= depth * k * dt * 60));
  }

  update(dt: number): void {
    this.acc = Math.min(this.acc + dt, 0.05);
    const step = 1 / 90;
    while (this.acc >= step) {
      this.acc -= step;
      this.tick(step);
    }
    const n = this.cols * this.rows, o = this.out;
    for (let i = 0; i < n; i++) {
      o[i * 4] = this.h[i]!;
      o[i * 4 + 1] = this.dx[i]!;
      o[i * 4 + 2] = this.dy[i]!;
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.cols, this.rows, gl.RGBA, gl.FLOAT, o);
  }

  private tick(dt: number): void {
    const { cols: C, rows: R, h, vh, dx, dy, vx, vy } = this;
    let e = 0;
    const cw = 950, kw = 34, dw = Math.exp(-3.1 * dt);
    const cs = 420, ks = 95, ds = Math.exp(-6.2 * dt);
    for (let j = 0; j < R; j++)
      for (let i = 0; i < C; i++) {
        const q = j * C + i;
        const l = i > 0 ? q - 1 : q, r = i < C - 1 ? q + 1 : q, u = j > 0 ? q - C : q, d = j < R - 1 ? q + C : q;
        const lh = h[l]! + h[r]! + h[u]! + h[d]! - 4 * h[q]!;
        vh[q] = (vh[q]! + (cw * lh - kw * h[q]!) * dt) * dw;
        const lx = dx[l]! + dx[r]! + dx[u]! + dx[d]! - 4 * dx[q]!;
        const ly = dy[l]! + dy[r]! + dy[u]! + dy[d]! - 4 * dy[q]!;
        vx[q] = (vx[q]! + (cs * lx - ks * dx[q]!) * dt) * ds;
        vy[q] = (vy[q]! + (cs * ly - ks * dy[q]!) * dt) * ds;
      }
    for (let q = 0; q < C * R; q++) {
      h[q] = clamp(h[q]! + vh[q]! * dt, -40, 40);
      dx[q] = clamp(dx[q]! + vx[q]! * dt, -60, 60);
      dy[q] = clamp(dy[q]! + vy[q]! * dt, -60, 60);
      e += Math.abs(vh[q]!);
    }
    this.energy = e / (C * R);
  }

  /** Displacement and height under a point, so sprites ride the cloth. */
  sample(x: number, y: number): [number, number, number] {
    const i = clamp(Math.floor((x - this.x0) / this.cell), 0, this.cols - 1), j = clamp(Math.floor((y - this.y0) / this.cell), 0, this.rows - 1);
    const q = j * this.cols + i;
    return [this.dx[q]!, this.dy[q]!, this.h[q]!];
  }
}
