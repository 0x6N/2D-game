// Colours are 0xRRGGBB integers at the API surface. Mixing happens in OKLab so that fades between
// thread colours stay rich instead of passing through mud.

export type Rgb = number;

const toLin = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toSrgb = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

export const r8 = (c: Rgb): number => (c >> 16) & 255;
export const g8 = (c: Rgb): number => (c >> 8) & 255;
export const b8 = (c: Rgb): number => c & 255;

export const rgb = (r: number, g: number, b: number): Rgb =>
  ((Math.max(0, Math.min(255, Math.round(r))) << 16) |
    (Math.max(0, Math.min(255, Math.round(g))) << 8) |
    Math.max(0, Math.min(255, Math.round(b)))) >>> 0;

export interface Lab {
  L: number;
  a: number;
  b: number;
}

export const toLab = (c: Rgb): Lab => {
  const r = toLin(r8(c) / 255), g = toLin(g8(c) / 255), b = toLin(b8(c) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
};

export const fromLab = (L: number, a: number, b: number): Rgb => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return rgb(
    toSrgb(Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)) * 255,
    toSrgb(Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)) * 255,
    toSrgb(Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)) * 255,
  );
};

export const mix = (c0: Rgb, c1: Rgb, t: number): Rgb => {
  if (t <= 0) return c0;
  if (t >= 1) return c1;
  const p = toLab(c0), q = toLab(c1);
  return fromLab(p.L + (q.L - p.L) * t, p.a + (q.a - p.a) * t, p.b + (q.b - p.b) * t);
};

/** Shift lightness by dl (-1..1) keeping hue, with chroma multiplier. */
export const shade = (c: Rgb, dl: number, chroma = 1): Rgb => {
  const p = toLab(c);
  return fromLab(Math.max(0, Math.min(1, p.L + dl)), p.a * chroma, p.b * chroma);
};

export const desaturate = (c: Rgb, t: number): Rgb => {
  const p = toLab(c);
  return fromLab(p.L, p.a * (1 - t), p.b * (1 - t));
};

export const lch = (L: number, C: number, hDeg: number): Rgb => {
  const h = (hDeg * Math.PI) / 180;
  return fromLab(L, C * Math.cos(h), C * Math.sin(h));
};

export const css = (c: Rgb, a = 1): string => `rgba(${r8(c)},${g8(c)},${b8(c)},${a})`;

/** Piecewise gradient sampler: stops are [position, colour], ascending positions. */
export const ramp = (stops: ReadonlyArray<readonly [number, Rgb]>) => (t: number): Rgb => {
  if (t <= stops[0]![0]) return stops[0]![1];
  for (let i = 1; i < stops.length; i++) {
    const [p1, c1] = stops[i]!;
    if (t <= p1) {
      const [p0, c0] = stops[i - 1]!;
      return mix(c0, c1, (t - p0) / (p1 - p0));
    }
  }
  return stops[stops.length - 1]![1];
};
