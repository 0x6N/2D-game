// Vector geometry used to describe everything that gets stitched. A Shape is a flat [x0,y0,x1,y1,...]
// list. Closed shapes are implicitly closed (no repeated last point).

import { TAU, lerp } from '../core/math.ts';

export type Shape = number[];

export const pts = (...p: number[]): Shape => p;

export const ellipse = (cx: number, cy: number, rx: number, ry = rx, rot = 0, n = 28): Shape => {
  const out: Shape = [];
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    out.push(cx + x * c - y * s, cy + x * s + y * c);
  }
  return out;
};

export const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 16): Shape => {
  const out: Shape = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    out.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  }
  return out;
};

export const rect = (x: number, y: number, w: number, h: number, r = 0): Shape => {
  if (r <= 0) return [x, y, x + w, y, x + w, y + h, x, y + h];
  r = Math.min(r, w / 2, h / 2);
  const out: Shape = [];
  const corner = (cx: number, cy: number, a0: number): void => {
    for (let i = 0; i <= 5; i++) {
      const a = a0 + (i / 5) * (Math.PI / 2);
      out.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  corner(x + w - r, y + r, -Math.PI / 2);
  corner(x + w - r, y + h - r, 0);
  corner(x + r, y + h - r, Math.PI / 2);
  corner(x + r, y + r, Math.PI);
  return out;
};

const cr = (p0: number, p1: number, p2: number, p3: number, t: number): number => {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};

/** Smooth closed curve through control points (Catmull-Rom). */
export const blob = (p: Shape, sub = 6): Shape => {
  const n = p.length / 2, out: Shape = [];
  const g = (i: number, k: number): number => p[(((i % n) + n) % n) * 2 + k]!;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < sub; j++) {
      const t = j / sub;
      out.push(cr(g(i - 1, 0), g(i, 0), g(i + 1, 0), g(i + 2, 0), t), cr(g(i - 1, 1), g(i, 1), g(i + 1, 1), g(i + 2, 1), t));
    }
  return out;
};

/** Smooth open curve through control points. */
export const curve = (p: Shape, sub = 8): Shape => {
  const n = p.length / 2, out: Shape = [];
  if (n < 3) return p.slice();
  const g = (i: number, k: number): number => p[Math.max(0, Math.min(n - 1, i)) * 2 + k]!;
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < sub; j++) {
      const t = j / sub;
      out.push(cr(g(i - 1, 0), g(i, 0), g(i + 1, 0), g(i + 2, 0), t), cr(g(i - 1, 1), g(i, 1), g(i + 1, 1), g(i + 2, 1), t));
    }
  out.push(g(n - 1, 0), g(n - 1, 1));
  return out;
};

export const star = (cx: number, cy: number, r0: number, r1: number, n: number, rot = -Math.PI / 2): Shape => {
  const out: Shape = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU;
    const r = i & 1 ? r1 : r0;
    out.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return out;
};

export const ngon = (cx: number, cy: number, r: number, n: number, rot = -Math.PI / 2): Shape => {
  const out: Shape = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    out.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return out;
};

/** Teardrop / leaf from (x,y) pointing along `ang`; `belly` 0..1 is where it is widest. */
export const leaf = (x: number, y: number, length: number, width: number, ang: number, belly = 0.5, n = 10): Shape => {
  const l: Shape = [], r: Shape = [];
  const c = Math.cos(ang), s = Math.sin(ang);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const e = t < belly ? t / belly : (1 - t) / (1 - belly);
    const w = Math.sin((e * Math.PI) / 2) * width * 0.5;
    const px = t * length;
    l.push(x + px * c - w * s, y + px * s + w * c);
    r.push(x + px * c + w * s, y + px * s - w * c);
  }
  const out = l.slice();
  for (let i = n - 1; i > 0; i--) out.push(r[i * 2]!, r[i * 2 + 1]!);
  return out;
};

export const heart = (cx: number, cy: number, r: number, n = 28): Shape => {
  const out: Shape = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = 16 * Math.sin(a) ** 3;
    const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    out.push(cx + (x * r) / 16, cy + (y * r) / 16);
  }
  return out;
};

export interface Xform {
  x?: number;
  y?: number;
  rot?: number;
  s?: number;
  sx?: number;
  sy?: number;
}
export const xf = (p: Shape, t: Xform): Shape => {
  const c = Math.cos(t.rot ?? 0), s = Math.sin(t.rot ?? 0);
  const sx = (t.sx ?? 1) * (t.s ?? 1), sy = (t.sy ?? 1) * (t.s ?? 1);
  const out: Shape = new Array(p.length);
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i]! * sx, y = p[i + 1]! * sy;
    out[i] = x * c - y * s + (t.x ?? 0);
    out[i + 1] = x * s + y * c + (t.y ?? 0);
  }
  return out;
};
export const mirrorX = (p: Shape, about = 0): Shape => {
  const out: Shape = [];
  for (let i = p.length - 2; i >= 0; i -= 2) out.push(2 * about - p[i]!, p[i + 1]!);
  return out;
};

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export const bounds = (p: Shape): Box => {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i < p.length; i += 2) {
    b.x0 = Math.min(b.x0, p[i]!);
    b.x1 = Math.max(b.x1, p[i]!);
    b.y0 = Math.min(b.y0, p[i + 1]!);
    b.y1 = Math.max(b.y1, p[i + 1]!);
  }
  return b;
};

/** Evenly resample an open or closed polyline at roughly `step`; returns points plus unit tangents. */
export const resample = (p: Shape, step: number, closed = false): { x: number; y: number; tx: number; ty: number; d: number }[] => {
  const n = p.length / 2;
  const segs = closed ? n : n - 1;
  let total = 0;
  const L: number[] = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % n;
    const l = Math.hypot(p[j * 2]! - p[i * 2]!, p[j * 2 + 1]! - p[i * 2 + 1]!);
    L.push(l);
    total += l;
  }
  const count = Math.max(1, Math.round(total / step));
  const out: { x: number; y: number; tx: number; ty: number; d: number }[] = [];
  let seg = 0, acc = 0;
  const last = closed ? count - 1 : count;
  for (let k = 0; k <= last; k++) {
    const target = (k / count) * total;
    while (seg < segs - 1 && acc + L[seg]! < target) {
      acc += L[seg]!;
      seg++;
    }
    const l = L[seg]! || 1;
    const t = Math.min(1, (target - acc) / l);
    const i = seg, j = (seg + 1) % n;
    const dx = p[j * 2]! - p[i * 2]!, dy = p[j * 2 + 1]! - p[i * 2 + 1]!;
    out.push({ x: p[i * 2]! + dx * t, y: p[i * 2 + 1]! + dy * t, tx: dx / l, ty: dy / l, d: target });
  }
  // Smooth tangents slightly so satin columns fan around corners instead of snapping.
  const m = out.length;
  const sm = out.map((o, i) => {
    const a = out[closed ? (i - 1 + m) % m : Math.max(0, i - 1)]!;
    const b = out[closed ? (i + 1) % m : Math.min(m - 1, i + 1)]!;
    const tx = a.tx + o.tx * 2 + b.tx, ty = a.ty + o.ty * 2 + b.ty;
    const l = Math.hypot(tx, ty) || 1;
    return { ...o, tx: tx / l, ty: ty / l };
  });
  return sm;
};

/** Offset a closed shape along its normals (positive = outward for either winding). */
export const offset = (p: Shape, d: number): Shape => {
  const n = p.length / 2;
  let area = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) area += p[j * 2]! * p[i * 2 + 1]! - p[i * 2]! * p[j * 2 + 1]!;
  const sgn = area > 0 ? 1 : -1;
  const out: Shape = [];
  for (let i = 0; i < n; i++) {
    const a = (i - 1 + n) % n, b = (i + 1) % n;
    let e0x = p[i * 2]! - p[a * 2]!, e0y = p[i * 2 + 1]! - p[a * 2 + 1]!;
    let e1x = p[b * 2]! - p[i * 2]!, e1y = p[b * 2 + 1]! - p[i * 2 + 1]!;
    const l0 = Math.hypot(e0x, e0y) || 1, l1 = Math.hypot(e1x, e1y) || 1;
    e0x /= l0; e0y /= l0; e1x /= l1; e1y /= l1;
    let nx = e0y + e1y, ny = -(e0x + e1x);
    const l = Math.hypot(nx, ny) || 1;
    nx /= l; ny /= l;
    const cosHalf = Math.max(0.35, nx * e1y - ny * e1x);
    out.push(p[i * 2]! + (nx * d * sgn) / cosHalf, p[i * 2 + 1]! + (ny * d * sgn) / cosHalf);
  }
  return out;
};
