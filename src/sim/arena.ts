// Arenas are quilts: a grid of cloth squares, some present, some missing. Missing squares are the
// void beyond the edge. This keeps collision trivial and makes every room literally a piece of quilt.
import { clamp } from '../core/math.ts';

export interface Resolved {
  x: number;
  y: number;
  nx: number;
  ny: number;
  hit: boolean;
}

export class Arena {
  readonly cols: number;
  readonly rows: number;
  /** World position of the grid's top-left corner. The grid is centred on the origin. */
  readonly x0: number;
  readonly y0: number;
  private readonly floor: Uint8Array;
  private readonly res: Resolved = { x: 0, y: 0, nx: 0, ny: 0, hit: false };

  constructor(readonly mask: readonly string[], readonly cell = 160) {
    this.rows = mask.length;
    this.cols = Math.max(...mask.map((r) => r.length));
    this.x0 = (-this.cols * cell) / 2;
    this.y0 = (-this.rows * cell) / 2;
    this.floor = new Uint8Array(this.cols * this.rows);
    mask.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) this.floor[j * this.cols + i] = r[i] === '.' || r[i] === ' ' ? 0 : 1;
    });
  }

  get w(): number {
    return this.cols * this.cell;
  }
  get h(): number {
    return this.rows * this.cell;
  }

  isFloor(cx: number, cy: number): boolean {
    return cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows && this.floor[cy * this.cols + cx] === 1;
  }
  cellAt(x: number, y: number): [number, number] {
    return [Math.floor((x - this.x0) / this.cell), Math.floor((y - this.y0) / this.cell)];
  }
  inside(x: number, y: number, margin = 0): boolean {
    if (margin <= 0) return this.isFloor(...this.cellAt(x, y));
    const r = this.resolve(x, y, margin);
    return !r.hit;
  }

  /** Push a circle out of the void. The returned object is reused; copy what you need. */
  resolve(x: number, y: number, r: number): Resolved {
    const o = this.res, c = this.cell;
    o.hit = false;
    o.nx = 0;
    o.ny = 0;
    let [cx, cy] = this.cellAt(x, y);
    if (!this.isFloor(cx, cy)) {
      // Centre is off the cloth: snap to the nearest floor square first.
      let best = Infinity, bx = x, by = y;
      for (let j = 0; j < this.rows; j++)
        for (let i = 0; i < this.cols; i++) {
          if (this.floor[j * this.cols + i] !== 1) continue;
          const qx = clamp(x, this.x0 + i * c + 0.5, this.x0 + (i + 1) * c - 0.5);
          const qy = clamp(y, this.y0 + j * c + 0.5, this.y0 + (j + 1) * c - 0.5);
          const d = (qx - x) ** 2 + (qy - y) ** 2;
          if (d < best) {
            best = d;
            bx = qx;
            by = qy;
          }
        }
      const l = Math.hypot(bx - x, by - y) || 1;
      o.nx = (bx - x) / l;
      o.ny = (by - y) / l;
      o.hit = true;
      x = bx;
      y = by;
      [cx, cy] = this.cellAt(x, y);
    }
    for (let it = 0; it < 2; it++) {
      let moved = false;
      for (let j = cy - 1; j <= cy + 1; j++)
        for (let i = cx - 1; i <= cx + 1; i++) {
          if (this.isFloor(i, j)) continue;
          const qx = clamp(x, this.x0 + i * c, this.x0 + (i + 1) * c);
          const qy = clamp(y, this.y0 + j * c, this.y0 + (j + 1) * c);
          const dx = x - qx, dy = y - qy, d2 = dx * dx + dy * dy;
          if (d2 >= r * r || d2 < 1e-9) continue;
          const d = Math.sqrt(d2);
          x = qx + (dx / d) * r;
          y = qy + (dy / d) * r;
          o.nx += dx / d;
          o.ny += dy / d;
          o.hit = true;
          moved = true;
        }
      if (!moved) break;
    }
    if (o.hit) {
      const l = Math.hypot(o.nx, o.ny);
      if (l > 1e-6) {
        o.nx /= l;
        o.ny /= l;
      }
    }
    o.x = x;
    o.y = y;
    return o;
  }

  /** Centres of all floor squares. */
  floorCells(): { cx: number; cy: number; x: number; y: number }[] {
    const out: { cx: number; cy: number; x: number; y: number }[] = [];
    for (let j = 0; j < this.rows; j++)
      for (let i = 0; i < this.cols; i++)
        if (this.floor[j * this.cols + i]) out.push({ cx: i, cy: j, x: this.x0 + (i + 0.5) * this.cell, y: this.y0 + (j + 0.5) * this.cell });
    return out;
  }
}
