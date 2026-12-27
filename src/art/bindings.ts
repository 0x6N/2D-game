// A strip of each kind of binding, folded once over itself, the way it comes off the card. For the choice after a seam and for the pocket list.
import { type Emb, type FabricOpts, Print, Weave } from './emb.ts';
import * as S from './shape.ts';
import type { Rgb } from '../core/color.ts';

interface Strip {
  cloth: FabricOpts;
  /** Thread along both edges, or none. */
  edge?: Rgb;
  more?: (e: Emb) => void;
}
const A = S.pts(-28, -15, -12, -22, 8, 16, -6, 21), B = S.pts(-7, 20.5, 8.5, 16.5, 28, -15, 12, -21);
/** Somewhere along the strip: t 0..1 from one end to the other, k -1..1 from edge to edge. */
const at = (t: number, k: number): [number, number] => (t < 0.5
  ? [-20 + 21.5 * t * 2 + k * 7.2, -18.5 + 37 * t * 2 - k * 3.2]
  : [1.5 + 18.5 * (t - 0.5) * 2 + k * 7.4, 18.5 - 36.5 * (t - 0.5) * 2 + k * 2.6]);

const STRIPS: Record<string, Strip> = {
  bias: { cloth: { color: 0xf3e6cf, print: Print.Stripes, color2: 0x3f8f8a, color3: 0xf3e6cf, angle: 0.75, scale: 6 }, edge: 0x2f6f6b },
  interfacing: { cloth: { color: 0xf6f3ea, weave: Weave.Felt }, edge: 0xb9b2a2, more: (e) => {
    for (let i = 0; i < 12; i++) { const [x, y] = at(0.06 + i * 0.08, i % 2 ? 0.4 : -0.35); e.line(x - 1.6, y - 1.6, x + 1.6, y + 1.6, 0xcfc8b8, { w: 1 }); e.line(x + 1.6, y - 1.6, x - 1.6, y + 1.6, 0xcfc8b8, { w: 1 }); }
  } },
  'long-reel': { cloth: { color: 0xd9a24a, weave: Weave.Silk, gloss: 0.6 }, more: (e) => {
    for (const k of [-0.7, -0.35, 0, 0.35, 0.7]) for (const [a, b] of [[0.02, 0.47], [0.53, 0.98]] as const) e.stem([...at(a, k), ...at(b, k)], k === 0 ? 0xffe2a0 : 0xb87f2c, { w: 1.3, gloss: 0.7 });
  } },
  'hem-weights': { cloth: { color: 0x5d6f96, weave: Weave.Denim }, edge: 0xc9b98f, more: (e) => {
    for (const t of [0.66, 0.79, 0.92]) { const [x, y] = at(t, 1.15); e.bead(x, y, 3.6, 0x8f959f, { shadow: 1 }); }
  } },
  'pin-tuck': { cloth: { color: 0xc6d8e6, weave: Weave.Linen }, more: (e) => {
    for (const k of [-0.55, 0, 0.55]) for (const [a, b] of [[0.02, 0.47], [0.53, 0.98]] as const) { e.stem([...at(a, k), ...at(b, k)], 0x8faac2, { w: 1.5 }); e.run([...at(a, k + 0.16), ...at(b, k + 0.16)], 0xffffff, { w: 0.9, len: 2, gap: 1.6 }); }
    e.line(2, 7, 23, 0, 0xe6ebf1, { w: 1.7, gloss: 1, shadow: 0.9 });
    e.bead(24, -0.4, 3.4, 0xe0a63a);
  } },
  'french-seam': { cloth: { color: 0xb9a3d6, weave: Weave.Silk, gloss: 0.8 }, more: (e) => {
    for (const [a, b] of [[0.02, 0.47], [0.53, 0.98]] as const) { e.satinPath([...at(a, 0), ...at(b, 0)], 5, 0xd9caee, { w: 1.1 }); for (const k of [-0.42, 0.42]) e.back([...at(a, k), ...at(b, k)], 0x7a62a4, { w: 1, len: 2.4 }); }
  } },
  overlock: { cloth: { color: 0xeee3cc, weave: Weave.Linen }, more: (e) => {
    const c = [0x3f8f8a, 0xe0a63a, 0x6d5a94];
    for (let i = 0; i < 34; i++) { const t = 0.02 + i * 0.029; if (Math.abs(t - 0.5) < 0.03) continue; for (const s of [-1, 1]) { const [x, y] = at(t, s * 1.05), [x1, y1] = at(t + 0.014, s * 0.45); e.line(x, y, x1, y1, c[i % 3]!, { w: 1.4 }); } }
  } },
  fringe: { cloth: { color: 0xe0a93a, weave: Weave.Silk, gloss: 0.9 }, edge: 0xfff0b8, more: (e) => {
    for (let i = 0; i < 11; i++) { const [x, y] = at(0.55 + i * 0.042, 1); e.line(x, y, x + 6, y + 6.4 + (i % 2), i % 2 ? 0xf6d067 : 0xc98f25, { w: 1.6, gloss: 0.9 }); }
    for (let i = 0; i < 10; i++) { const [x, y] = at(0.03 + i * 0.045, -1); e.line(x, y, x - 6, y + 6 + (i % 2), i % 2 ? 0xf6d067 : 0xc98f25, { w: 1.6, gloss: 0.9 }); }
  } },
  'raw-edge': { cloth: { color: 0xc4a673, weave: Weave.Burlap, fray: 3.4, pitch: 1.7 } },
  gathers: { cloth: { color: 0xe6a9b4, weave: Weave.Linen }, more: (e) => {
    for (let i = 0; i < 22; i++) { const t = 0.03 + i * 0.044; if (Math.abs(t - 0.5) < 0.03) continue; e.line(...at(t, -0.95), ...at(t + 0.012, 0.95), i % 2 ? 0xc67f90 : 0xf6cfd6, { w: 1.5 }); }
    for (const [a, b] of [[0.02, 0.47], [0.53, 0.98]] as const) e.run([...at(a, 0), ...at(b, 0)], 0xfff4ea, { w: 1.4, len: 3, gap: 1.6 });
  } },
  smocking: { cloth: { color: 0x8fb06a, weave: Weave.Linen }, more: (e) => {
    for (let i = 0; i < 14; i++) { const a = 0.03 + i * 0.068; if (Math.abs(a - 0.47) < 0.05) continue; for (const k of [-0.6, 0.2]) { e.line(...at(a, k), ...at(a + 0.034, k + 0.4), 0xf3ead0, { w: 1.3 }); e.line(...at(a + 0.034, k + 0.4), ...at(a + 0.068, k), 0xf3ead0, { w: 1.3 }); } }
  } },
  lockstitch: { cloth: { color: 0x33426e, weave: Weave.Denim }, more: (e) => {
    for (const k of [-0.62, 0, 0.62]) for (const [a, b] of [[0.02, 0.47], [0.53, 0.98]] as const) e.back([...at(a, k), ...at(b, k)], 0xf3ead0, { w: 1.5, len: 3 });
  } },
  selvedge: { cloth: { color: 0xefe6d2, weave: Weave.Linen, pitch: 1.6 }, more: (e) => {
    for (const [a, b] of [[0.02, 0.47], [0.53, 0.98]] as const) { e.satinPath([...at(a, 0.62), ...at(b, 0.62)], 3, 0x4f78b0, { w: 1.1 }); e.stem([...at(a, 0.2), ...at(b, 0.2)], 0x4f78b0, { w: 1 }); }
    [0xe0a63a, 0x3f8f8a, 0x6d5a94].forEach((c, i) => { const [x, y] = at(0.62 + i * 0.12, -0.45); e.dot(x, y, 2.2, c); });
  } },
};

export const bindingIcon = (id: string) => (e: Emb): void => {
  const s = STRIPS[id];
  if (!s) return;
  const o = { puff: 3, lift: 0.85, pitch: 1.3, ...s.cloth };
  e.fabric(A, { ...o, shadow: 0.6 });
  e.fabric(B, { ...o, ...(o.angle ? { angle: -o.angle } : {}), shadow: 0.95 });
  if (s.edge !== undefined) for (const k of [-0.74, 0.74]) for (const [a, b] of [[0.02, 0.47], [0.53, 0.98]] as const) e.run([...at(a, k), ...at(b, k)], s.edge, { w: 1.2, len: 2.8, gap: 1.8 });
  s.more?.(e);
};
export const BINDING_ART = Object.keys(STRIPS);
