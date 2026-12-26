// Small, allocation-conscious math helpers shared by simulation and rendering.

export const TAU = Math.PI * 2;
export const PI = Math.PI;

export interface Vec {
  x: number;
  y: number;
}

export const v2 = (x = 0, y = 0): Vec => ({ x, y });

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number): number => (a === b ? 0 : (v - a) / (b - a));
export const remap = (v: number, a: number, b: number, c: number, d: number): number =>
  c + (d - c) * clamp01(invLerp(a, b, v));
export const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const sign = (v: number): number => (v < 0 ? -1 : v > 0 ? 1 : 0);

/** Frame-rate independent exponential approach. `rate` ~ how many e-folds per second. */
export const damp = (a: number, b: number, rate: number, dt: number): number =>
  b + (a - b) * Math.exp(-rate * dt);

export const approach = (v: number, target: number, step: number): number =>
  v < target ? Math.min(v + step, target) : Math.max(v - step, target);

export const len = (x: number, y: number): number => Math.sqrt(x * x + y * y);
export const len2 = (x: number, y: number): number => x * x + y * y;
export const dist = (ax: number, ay: number, bx: number, by: number): number => len(bx - ax, by - ay);
export const dist2 = (ax: number, ay: number, bx: number, by: number): number => len2(bx - ax, by - ay);

export const wrapAngle = (a: number): number => {
  a = (a + PI) % TAU;
  if (a < 0) a += TAU;
  return a - PI;
};
export const angleDiff = (from: number, to: number): number => wrapAngle(to - from);
export const lerpAngle = (a: number, b: number, t: number): number => a + wrapAngle(b - a) * t;
export const dampAngle = (a: number, b: number, rate: number, dt: number): number =>
  a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));

/** Closest point parameter t in [0,1] on segment AB to P. */
export const segT = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-9) return 0;
  return clamp01(((px - ax) * dx + (py - ay) * dy) / l2);
};

export const segDist2 = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
  const t = segT(px, py, ax, ay, bx, by);
  return dist2(px, py, ax + (bx - ax) * t, ay + (by - ay) * t);
};

/** Segment/segment intersection. Returns null or parameters t (on AB) and u (on CD). */
export const segIntersect = (
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): { t: number; u: number } | null => {
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / den;
  const u = ((cx - ax) * ry - (cy - ay) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u };
};

/** Ray (segment) vs circle: smallest t in [0,1] where |A + t(B-A) - C| = r, or -1. */
export const segCircle = (
  ax: number, ay: number, bx: number, by: number, cx: number, cy: number, r: number,
): number => {
  const dx = bx - ax, dy = by - ay, fx = ax - cx, fy = ay - cy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy;
  if (a < 1e-9) return -1;
  const b = 2 * (fx * dx + fy * dy);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : -1;
};

export const polygonArea = (p: ArrayLike<number>): number => {
  let a = 0;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    a += (p[j * 2]! + p[i * 2]!) * (p[j * 2 + 1]! - p[i * 2 + 1]!);
  }
  return a / 2;
};

export const pointInPolygon = (x: number, y: number, p: ArrayLike<number>): boolean => {
  let inside = false;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[i * 2]!, yi = p[i * 2 + 1]!, xj = p[j * 2]!, yj = p[j * 2 + 1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
