// Faces for the talk box: each neighbour on a round of felt, like a badge somebody has earned.
import { Emb, Weave } from './emb.ts';
import * as S from './shape.ts';
import type { Speaker } from '../content/text/types.ts';
import { mix, ramp, shade, type Rgb } from '../core/color.ts';
import { TAU, lerp, pointInPolygon } from '../core/math.ts';
import { HOUSEHOLD, REEL, place } from './box.ts';
import { dollArm, dollBody, dollHead, dollKnot, dollLeg } from './doll.ts';
import { inDress } from './coats.ts';

type Face = (e: Emb) => void;
const CREAM: Rgb = 0xf3e6cf;
const CX = 0, CY = 3, R = 32.5;

/** The window a sitter shows through: round at the bottom, open at the top so that ears and hats can stick out. */
const SILL: S.Shape = (() => {
  const o: S.Shape = S.pts(-38, -60, 38, -60, 38, -8);
  for (let i = 0; i <= 22; i++) { const a = 0.06 + (i / 22) * (Math.PI - 0.12); o.push(CX + Math.cos(a) * (R - 1.2), CY + Math.sin(a) * (R - 1.2)); }
  o.push(-38, -8);
  return o;
})();

const PORTHOLE: S.Shape = S.ellipse(CX, CY, R - 1.2, R - 1.2, 0, 44);

/** Sutherland-Hodgman against a window, which must be convex. */
const trim = (sh: S.Shape, win: S.Shape): S.Shape => {
  let p = sh;
  const n = win.length / 2;
  for (let i = 0; i < n && p.length; i++) {
    const ax = win[i * 2]!, ay = win[i * 2 + 1]!, j = (i + 1) % n, bx = win[j * 2]!, by = win[j * 2 + 1]!, out: S.Shape = [], m = p.length / 2;
    const side = (x: number, y: number): number => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    for (let k = 0; k < m; k++) {
      const x0 = p[k * 2]!, y0 = p[k * 2 + 1]!, q = (k + 1) % m, x1 = p[q * 2]!, y1 = p[q * 2 + 1]!, s0 = side(x0, y0), s1 = side(x1, y1);
      if (s0 >= 0) out.push(x0, y0);
      if (s0 >= 0 !== s1 >= 0) { const t = s0 / (s0 - s1); out.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); }
    }
    p = out;
  }
  return p;
};

/** Copies a recording into another, keeping only what shows through the window. */
const crop = (dst: Emb, src: Emb, win: S.Shape): void => {
  const d = src.data, seen = (x: number, y: number): boolean => pointInPolygon(x, y, win);
  for (const op of src.ops) {
    if (op.t === 'f') {
      const sh = trim(op.shape, win);
      if (sh.length >= 6) dst.fabric(sh, op.o);
      continue;
    }
    for (let k = op.start; k < op.start + op.count; k++) {
      const i = k * 12, o = { twist: d[i + 7]!, gloss: d[i + 9]!, shadow: d[i + 10]!, lift: d[i + 11]! };
      let x0 = d[i]!, y0 = d[i + 1]!, x1 = d[i + 2]!, y1 = d[i + 3]!;
      const a = seen(x0, y0);
      if (d[i + 5] !== 0) {
        if (a) dst.push(x0, y0, x1, y1, d[i + 4]!, d[i + 5]!, d[i + 8]!, o);
        continue;
      }
      const b = seen(x1, y1);
      if (!a && !b) continue;
      if (!a || !b) {
        let lo = 0, hi = 1;
        for (let z = 0; z < 6; z++) { const t = (lo + hi) / 2; if (seen(lerp(x0, x1, t), lerp(y0, y1, t)) === a) lo = t; else hi = t; }
        if (a) { x1 = lerp(x0, x1, lo); y1 = lerp(y0, y1, lo); } else { x0 = lerp(x0, x1, hi); y0 = lerp(y0, y1, hi); }
      }
      dst.push(x0, y0, x1, y1, d[i + 4]!, 0, d[i + 8]!, o);
    }
  }
};

type Put = (name: string, x: number, y: number, s?: number, rot?: number, flip?: boolean, sy?: number, tone?: number) => void;
/** A badge: felt, the sitter, and the edge stitched back over their lap. */
const bust = (felt: Rgb, thread: Rgb, sit: (q: Emb, put: Put) => void, win = SILL): Face => (e) => {
  const o = S.ellipse(CX, CY, R, R, 0, 48);
  e.fabric(o, { color: felt, weave: Weave.Felt, puff: 7, lift: 0.7, shadow: 0.95, pitch: 1.5 });
  e.run(S.ellipse(CX, CY, R - 5, R - 5, 0, 40), mix(felt, thread, 0.45), { w: 1, len: 3.2, gap: 2.6, closed: true, shadow: 0.2 });
  const back = (): void => void e.stem(S.arc(CX, CY, R, R, Math.PI, TAU, 40), thread, { w: 2, shadow: 0.3 });
  if (win === SILL) back();
  const q = new Emb(7);
  sit(q, (name, x, y, s = 1, rot = 0, flip = false, sy = 1, tone = 0) => {
    const p = new Emb((name.length * 131 + Math.round(x * 7 + y)) & 0xffff);
    HOUSEHOLD[name]!(p);
    place(q, flip || sy !== 1 || tone ? bend(p, flip ? -1 : 1, sy, tone) : p, x, y, rot, s);
  });
  crop(e, q, win);
  if (win !== SILL) back();
  e.stem(S.arc(CX, CY, R, R, 0, Math.PI, 40), thread, { w: 2.1, shadow: 0.6 });
};
/** Mirrors and stretches a recording about its own origin, and can hold it up to a brighter light. */
const bend = (src: Emb, sx: number, sy: number, tone = 0): Emb => {
  const r = new Emb(3), d = src.data, c = (v: Rgb): Rgb => (tone ? shade(v, tone, 1.08) : v);
  for (const op of src.ops) {
    if (op.t === 'f') r.fabric(op.shape.map((v, i) => (i & 1 ? v * sy : v * sx)), { ...op.o, color: c(op.o.color) });
    else for (let k = op.start; k < op.start + op.count; k++) {
      const i = k * 12, th = d[i + 5] === 0, o = { twist: d[i + 7]!, gloss: d[i + 9]!, shadow: d[i + 10]!, lift: d[i + 11]! };
      r.push(d[i]! * sx, d[i + 1]! * sy, th ? d[i + 2]! * sx : d[i + 2]!, th ? d[i + 3]! * sy : d[i + 3]!, d[i + 4]!, d[i + 5]!, c(d[i + 8]!), o);
    }
  }
  return r;
};

// ------------------------------------------------------------------ the sitters

const pocket = bust(0x6f8f8a, CREAM, (q) => {
  const yarn = ramp([[0, 0xf4695a], [0.45, 0xd2332e], [1, 0x861a20]]);
  const at = (f: Face, x: number, y: number, s: number, r = 0): void => { const p = new Emb(Math.round(x * 9 + y * 5) + 300); f(p); place(q, p, x, y, r, s); };
  at((p) => dollBody(p), 0, 33, 1.42);
  at(dollKnot, 3, -19, 1.2, 0.18);
  q.paint(S.blob(S.pts(-27, 4, -25, -17, 0, -28, 25, -17, 27, 4, 22, 21, 0, 16, -22, 21)), (_x, y, r) => yarn(0.5 + (y + 12) / 60 + (r - 0.5) * 0.35), (x) => Math.PI / 2 + x * 0.02, { w: 3, len: 14, spacing: 2.5 });
  const face = S.blob(S.pts(-21.5, 2, -19, -13, 0, -21, 19, -13, 21.5, 2, 15, 16.5, 0, 21, -15, 16.5), 7);
  q.fabric(face, { color: 0xf3e3c6, weave: Weave.Linen, puff: 16, lift: 0.95, shadow: 0.6, pitch: 1.35 });
  // the seam down her face, and where it was once done again in a different white
  q.run(S.curve(S.pts(0.4, -9, 1.2, 3, 0, 20)), 0xd8c3a0, { w: 0.9, len: 2.2, gap: 1.8, shadow: 0.1 });
  for (const s of [-1, 1]) {
    q.satin(S.ellipse(s * 13.6, 8.8, 4.1, 2.9), (_x, _y, r) => shade(0xe58f7e, (r - 0.5) * 0.06), 0.35, { w: 1.1, shadow: 0.12 });
    for (const [x, y] of [[10.8, 7.2], [13.4, 9.6], [16, 7.6]] as const) q.knot(s * x, y, 0.62, 0xb8694f, { shadow: 0 });
  }
  q.button(-8.6, 0.8, 5.6, 0x1c1416, 2, 0.5, null, { shadow: 0.9, gloss: 0.3 });
  q.button(8.8, 0.6, 6.3, 0x3d6ea3, 4, 0.3, 0xf3e6cf, { shadow: 0.9 });
  // She is not cross. This is her face.
  q.stem(S.pts(-14.6, -7.4, -4.2, -6), 0x7d1a1e, { w: 1.9, shadow: 0.3 });
  q.stem(S.pts(3.6, -6.6, 15, -8.4), 0x7d1a1e, { w: 1.9, shadow: 0.3 });
  q.back(S.curve(S.pts(-4.6, 11.4, 0, 12, 5, 10.6)), 0x9a3b34, { w: 1.6, len: 2.6 });
  const lock = (x0: number, y0: number, x1: number, y1: number, w: number, k: number, d: number): void =>
    void q.satinPath(S.curve(S.pts(x0, y0, (x0 + x1) / 2 + k, (y0 + y1) / 2, x1, y1)), (t) => w * (1 - t * 0.78), (_x, y, r) => yarn(d + (y + 24) / 40 + (r - 0.5) * 0.28), { w: 1.7, slant: 1.4, shadow: 0.6 });
  lock(1, -24.6, -22.6, 5, 10, -6, 0.12);
  lock(1, -24.6, 23, 4, 10, 6, 0.12);
  lock(0, -24.6, -16, -5, 9, -4, 0);
  lock(1, -24.6, 15, -6, 9, 4, 0.02);
  lock(0, -24.6, -7.4, -8.6, 8, -1.6, 0.05);
  lock(1, -24.6, 7.4, -10, 8, 1.6, 0);
  lock(0, -24.8, 0.6, -11.6, 7, 0, 0.04);
});

const pomfret = bust(0xb7a675, 0x5b3a30, (_q, put) => {
  const b = 0.575, k = 0.82, oy = 18.4, Y = (y: number): number => y * k + oy;
  put('pomfret/pin-sky', -13, -23, 0.56, -0.5);
  put('pomfret/pin-lilac', 6, -24, 0.5, 0.14);
  put('pomfret/pin-ivory', 19, -20, 0.56, 0.66);
  put('pomfret/body', 0, 15.4, b, 0, false, 1.26, 0.06);
  put('pomfret/fob', 1, 24.6, b * 1.1);
  put('pomfret/eyes', 0, Y(-25), k);
  for (const s of [-1, 1]) {
    const f = s < 0;
    put('pomfret/lid', s * 14.5 * k, Y(-26.2), k, s * -0.08, f, s > 0 ? 0.62 : 0.95, 0.05);
    put('pomfret/tache', s * 0.6, Y(-10.8), k, 0, f, 1, 0.05);
  }
  put('pomfret/calyx', 0.4, -23.6, b * 1.1);
  put('pomfret/brow', -15 * k, Y(-35.4), k, 0.06, true);
  put('pomfret/brow', 15.8 * k, Y(-39.6), k, -0.2);
});

const agnes = bust(0x7f4f52, 0xe9d9b4, (_q, put) => {
  const k = 1.1, oy = 30;
  put('agnes/body', 0, oy, k);
  put('agnes/sash', 0, oy + 1, k);
  put('agnes/medal', 5, oy - 8, k * 0.95, 0.04);
  put('agnes/eye', -9 * k, -29 * k + oy, k);
  put('agnes/pupil', -8 * k, -28.4 * k + oy, k);
  put('agnes/squint', 10 * k, -28.6 * k + oy, k);
  put('agnes/pupil', 8.6 * k, -28.6 * k + oy, k * 0.6);
  put('agnes/lid', -9 * k, -31.6 * k + oy, k, 0, false, 0.74);
  put('agnes/brow', -9.5 * k, -39 * k + oy, k);
  put('agnes/brow', 10.5 * k, -35.4 * k + oy, k, 0, true);
  put('agnes/mouth', 0.6 * k, -15.6 * k + oy, k);
});

const reel = bust(0x4f6f86, 0xf0dfba, (q, put) => {
  const k = 1.06, oy = 22.6;
  put('reel/foot', 0, 12 * k + oy, k);
  put('reel/drum', 0, 9.5 * k + oy, k);
  if (REEL.wound) put('reel/wound', 0, 9.5 * k + oy, k);
  put('reel/eyes', 0, -17 * k + oy, k * 1.08);
  put('reel/mouth', 0, -6 * k + oy, k * 1.12);
  put('reel/cap', 0, -44.5 * k + oy, k);
  if (REEL.wound) q.stem(S.curve(S.pts(25 * k, -37.4 * k + oy, 30, -9, 25.6, 0, 29, 9, 24, 17, 25.4, 22)), 0xd2332e, { w: 2, gloss: 0.7, shadow: 0.7 });
});

const inch = bust(0x55735c, 0xf0dfba, (_q, put) => {
  put('inch/coil', 0, 42, 0.96);
  put('inch/n2', 0.2, 46, 1.36, 0.01);
  put('inch/n1', 0.4, 32, 1.36, 0.02);
  const k = 1.34, x = 0.8, y = 11.6, t = 0.04, H = (n: string, dx: number, dy: number, sy = 1, s = 1): void => put(n, x + (dx - dy * t) * k, y + (dy + dx * t) * k, k * s, t, false, sy);
  H('inch/head', 0, 0);
  H('inch/eyes', 0.8, -14.5);
  H('inch/pupils', 0, -14);
  H('inch/lids', 0.8, -15.7, 0.52);
  H('inch/brows', 1, -21.6, 1.25);
  H('inch/mouth', 0.8, -4.6, 1, 1.08);
});

const tin = bust(0xcfa27c, 0x2c4573, (q, put) => {
  put('tin/well', 0, 24, 0.66);
  const one = (i: number, x: number, y: number, s: number, lx: number, ly: number, mouth: string, mood = '', r = 0): void => {
    put(`tin/b${i}`, x, y, s, r);
    const z = s * [8.6, 9.6, 9, 10.2, 8.4, 9.4, 11.6, 8.4, 9.8][i]! / 9.4;
    put('tin/eyes', x, y - 0.8 * z, z, r);
    put('tin/pupils', x + lx * z, y - 0.8 * z + ly * z, z, r);
    if (mood) put(mood, x, y - 5 * z, z, r);
    put(mouth, x, y + 4.6 * z, z, r);
  };
  one(0, -22, -4, 1.02, 0.9, 0.5, 'tin/hmph', 'tin/cross', -0.12);
  one(3, 21, -4.6, 0.98, -0.9, 0.5, 'tin/smile', '', 0.14);
  one(1, 0, -7.4, 1.02, 0.1, 0.9, 'tin/smile', '', 0.05);
  one(5, -13, 8.4, 1.12, 0.9, -0.2, 'tin/hmph', 'tin/fret', 0.1);
  one(8, 15.6, 9, 1.12, -0.9, 0, 'tin/smile', '', -0.1);
  one(6, 1.4, 9.6, 1.08, 0.2, 0.2, 'tin/oh', 'tin/cross', 0.03);
  put('tin/front', 0, 32, 0.74);
  put('tin/lid', 1, -25.6, 0.655, 0.08);
  void q;
});

const unwin = bust(0xa9b0b4, 0x2f2734, (_q, put) => {
  const k = 1.52, x = -0.6, y = 17, t = 0.1;
  put('unwin/handle', x - 3, y + 80, k);
  put('unwin/tail', x - 3, y + 11, k * 0.95, 0.24);
  put('unwin/tail', x + 3, y + 11, k * 0.95, -0.16);
  const H = (n: string, dx: number, dy: number, s = 1, sy = 1, r = 0): void => put(n, x + (dx * Math.cos(t) - dy * Math.sin(t)) * k, y + (dx * Math.sin(t) + dy * Math.cos(t)) * k, k * s, t + r, false, sy);
  H('unwin/fork', 0, -27.6, 0.8, 0.62);
  H('unwin/head', 0, 0);
  H('unwin/eyes', -0.8, -11.4);
  H('unwin/pupils', -1.8, -9.9);
  H('unwin/lids', -0.8, -11.8);
  H('unwin/brows', -0.8, -18.4, 1, 1.15);
  H('unwin/mouth', -0.8, -3.2, 1.05);
  put('unwin/bow', x, y + 5.4, k * 0.96, 0.04);
});

const wick = bust(0x4d5c86, 0xf0dfba, (_q, put) => {
  for (const f of [false, true]) put('wick/wing', f ? -7 : 7, 12, 1.24, f ? 0.12 : -0.12, f);
  put('wick/body', 0, 17, 1.9);
  put('wick/scarf', 0, 15.6, 1.95);
  put('wick/end', -7.4, 24.4, 1.8, 0.14);
  put('wick/feelers', 0, -15.6, 1.4, 0.02);
  put('wick/head', 0, 1, 1.9, 0.04);
  put('wick/eyes', 0.6, 0.2, 1.95, 0.04);
  put('wick/mouth', 0.4, 11, 1.9, 0.04);
});

/** She did sit for it. This is as much as would go in. */
const cat = bust(0x4f7a80, 0xf0dfba, (_q, put) => {
  const k = 0.5, x = -14, y = 4, X = (v: number): number => x + v * k, Y = (v: number): number => y + v * k;
  put('cat/ear', X(61), Y(-56), k, 0.24);
  put('cat/ear', X(-61), Y(-56), k, -0.24, true);
  put('cat/head', x, y, k);
  for (const s of [-1, 1]) {
    put('cat/iris', X(s * 46), Y(-9), k, 0, s < 0);
    put('cat/pupil', X(s * 46 - 4), Y(-6), k);
    put('cat/lid2', X(s * 46), Y(-9), k, 0, s < 0);
  }
  put('cat/whisk', X(26), Y(38), k * 0.86, 0.02);
}, PORTHOLE);

/** All of her, in one of the things from the bag: for looking at before buying. */
export const pocketIn = (id: string) => (q: Emb): void => inDress(id, () => {
  let n = 0;
  const at = (f: (p: Emb) => void, x: number, y: number, r = 0): void => { const p = new Emb(400 + n++); f(p); place(q, p, x, y, r, 1); };
  for (const s of [-1, 1]) at(dollLeg, s * 4.6, 12);
  for (const s of [-1, 1]) at(dollArm, s * 10, -5, s * -0.32);
  at((p) => dollBody(p), 0, 4);
  at(dollKnot, 0, -34);
  at((p) => dollHead(p), 0, -19);
});

export const PORTRAITS: Partial<Record<Speaker, Face>> = { pocket, pomfret, agnes, reel, inch, tin, unwin, wick, cat };
export const portrait = (s: Speaker): Face | null => PORTRAITS[s] ?? null;
