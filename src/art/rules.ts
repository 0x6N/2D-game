// How the room rules and the One Pull still lifes look: washing, weather, a very large cat, good china; and Dame Agnes's
// training ground, which is a haberdasher's window with numbers pinned to it.
import { type Emb, Print, Weave } from './emb.ts';
import * as S from './shape.ts';
import { mix, ramp, shade, type Rgb } from '../core/color.ts';
import { TAU, clamp, clamp01, dist, lerp, smoothstep } from '../core/math.ts';
import type { ArtPack } from './creatures/types.ts';
import type { Recipe } from '../gfx/atlas.ts';
import type { DrawOpts } from '../gfx/batch.ts';
import type { Enemy, Prop, Tear } from '../sim/ents.ts';
import { EYELET_GAP } from '../sim/ents.ts';
import type { World } from '../sim/world.ts';
import { type DollPose, Rig, drawDoll, enemyRigs } from '../view/rigs.ts';
import { drawText } from '../view/numbers.ts';
import { hash1 } from '../core/rng.ts';
import { RULE_STATE, type RuleState } from '../content/rules.ts';
import { beaten } from '../content/trials.ts';

const state = (w: World): RuleState | undefined => RULE_STATE.get(w);

// ------------------------------------------------------------------ stuff things are made of

const CALICO = { light: 0xeadbbb as Rgb, base: 0xdccaa4 as Rgb, dark: 0xb09468 as Rgb, seam: 0x9a7d55 as Rgb };
const OAK = { light: 0xc79560 as Rgb, base: 0xa87443 as Rgb, dark: 0x6b4425 as Rgb };
const STEEL = { light: 0xe3e9f0 as Rgb, base: 0xaab4c4 as Rgb, dark: 0x667083 as Rgb };

/** Turned wood: felt with the grain drawn round it. */
const turned = (e: Emb, sh: S.Shape, c: Rgb, puff: number, grain: readonly S.Shape[] = []): void => {
  e.fabric(sh, { color: c, weave: Weave.Felt, puff, lift: 1.05, shadow: 0.7, gloss: 0.55, pitch: 2 });
  for (const g of grain) e.back(g, shade(c, -0.11), { w: 1, len: 6, shadow: 0.1, gloss: 0.3 });
};

// ------------------------------------------------------------------ Dame Agnes's dummies

const torso = S.blob(S.pts(-5.5, -50, 5.5, -50, 7.5, -44, 16, -41.5, 18.5, -34, 15.5, -25, 10.5, -17, 13.5, -9, 15, -2, 11, 3, 0, 5, -11, 3, -15, -2, -13.5, -9, -10.5, -17, -15.5, -25, -18.5, -34, -16, -41.5, -7.5, -44), 5);
const panels = (e: Emb, c: Rgb): void => {
  e.back(S.curve(S.pts(0, -49, 0.6, -30, 0, -17, 0.4, 4)), c, { w: 1.1, len: 3, shadow: 0.25 });
  for (const s of [-1, 1]) {
    e.back(S.curve(S.pts(s * 9.5, -42.5, s * 9.4, -31, s * 5.2, -17, s * 7.6, -6, s * 7, 3.6)), c, { w: 1, len: 3, shadow: 0.2 });
    // where the arms are not
    e.fabric(S.ellipse(s * 16, -36.5, 3.4, 5.6, s * 0.25), { color: shade(c, 0.06), weave: Weave.Felt, puff: 2.6, lift: 0.9, shadow: 0.5 });
  }
  e.run(S.curve(S.pts(-10.6, -17, 0, -14.8, 10.6, -17)), shade(c, -0.08), { w: 1.2, len: 3.4, gap: 2 });
};
const cap = (e: Emb): void => {
  turned(e, S.ellipse(0, -50.5, 7.2, 3.5), OAK.base, 3);
  e.fabric(S.ellipse(0, -53.6, 3, 2.9), { color: OAK.light, weave: Weave.Felt, puff: 2.6, lift: 1.1, shadow: 0.6, gloss: 0.7 });
};

const dummies: Record<string, Recipe> = {
  'dummy/stand': (e) => {
    for (const [x, y, k] of [[-13.5, 13, -0.02], [13.5, 13, -0.05], [0, 17, 0.03]] as const) e.satinPath(S.curve(S.pts(0, 5, x * 0.42, 6 + y * 0.12, x, y)), (t) => 4.8 - t * 1.4, (_x, _y, r) => shade(OAK.base, k + (r - 0.5) * 0.06), { w: 1.5, gloss: 0.7, slant: 0.1 });
    e.satinPath(S.pts(0, -2, 0, 8), 5, (x) => shade(OAK.base, x * 0.012), { w: 1.4, gloss: 0.8, slant: 0 });
    e.knot(-13.5, 13.4, 2.2, OAK.dark);
    e.knot(13.5, 13.4, 2.2, OAK.dark);
    e.knot(0, 17.4, 2.2, OAK.dark);
  },
  'dummy/body': (e) => {
    e.fabric(torso, { color: CALICO.base, weave: Weave.Linen, puff: 13, lift: 1.05, shadow: 0.75, pitch: 1.5 });
    panels(e, CALICO.seam);
    cap(e);
  },
  // Round the neck: whoever was using it has gone for their tea.
  'dummy/tape': (e) => {
    const c = (x: number, y: number): Rgb => ((Math.round(y / 3.1) + (x > 0 ? 1 : 0)) % 3 === 0 ? 0x7d6a3c : 0xe6cf7c);
    e.satinPath(S.curve(S.pts(-6, -46, -10.5, -38, -9.6, -24, -11.5, -9)), 4, c, { w: 1.3, gloss: 0.4, slant: 0 });
    e.satinPath(S.curve(S.pts(6, -46, 10.8, -39, 10, -28, 11, -18)), 4, c, { w: 1.3, gloss: 0.4, slant: 0 });
    e.line(-13.4, -8.4, -9.6, -8, STEEL.base, { w: 1.6 });
  },
  'dummy/pins': (e) => {
    for (const [x, y, a, c] of [[-9, -39, 0.7, 0x5b84b8], [-12, -35, 0.9, 0x86a866], [9, -8, 2.3, 0x5b84b8]] as const) {
      e.line(x, y, x + Math.cos(a) * 7, y + Math.sin(a) * 7, STEEL.light, { w: 1 });
      e.bead(x, y, 1.9, c);
    }
  },
  /** The number, on a square of white cotton with a pin at each corner, like a runner's. */
  'dummy/bib': (e) => {
    const b = S.rect(-17, -10.5, 34, 21, 1.8);
    e.fabric(b, { color: 0xf8f3e6, weave: Weave.Linen, puff: 2.6, lift: 0.8, shadow: 0.85, pitch: 1.3 });
    e.run(S.rect(-15.2, -8.7, 30.4, 17.4, 1), 0xc4b492, { w: 0.9, len: 2.6, gap: 1.7, closed: true, shadow: 0.1 });
    for (const [x, y] of [[-14.8, -8.4], [14.8, -8.4], [-14.8, 8.4], [14.8, 8.4]] as const) e.bead(x, y, 1.35, STEEL.base);
  },
  'tin/body': (e) => {
    e.fabric(torso, { color: 0xb3bac6, print: Print.Stripes, color2: 0x76829a, color3: 0xc9ced8, scale: 6.4, angle: Math.PI / 2, weave: Weave.Linen, puff: 13, lift: 1.05, shadow: 0.75, pitch: 1.4 });
    panels(e, 0x5b667b);
  },
  'tin/hat': (e) => {
    const d = S.blob(S.pts(-12, 4, -11, -9, -6.4, -17.5, 0, -19.5, 6.4, -17.5, 11, -9, 12, 4, 0, 7), 6);
    e.fabric(d, { color: 0x9fa9ba, weave: Weave.Silk, puff: 10, lift: 1.2, gloss: 1, shadow: 0.8, pitch: 1 });
    for (let j = 0; j < 4; j++) for (let i = -3; i <= 3; i++) {
      const y = -14 + j * 4, w = 3.5 * Math.sqrt(1 - ((y + 5) / 19) ** 2), x = (i + (j % 2) * 0.5) * w;
      if (Math.abs(x) < 9.6) e.knot(x, y, 0.95, 0x566074, { shadow: 0, gloss: 0.6 });
    }
    e.satinPath(S.curve(S.pts(-13, 3, 0, 6.6, 13, 3)), 4, (x) => mix(0xd2d9e4, 0x76819a, Math.abs(x) / 14), { w: 1.4, gloss: 1 });
  },
  'guard/button': (e) => {
    e.button(0, 0, 17.5, 0x6d4630, 4, 0.75, 0xe9dcc0, { gloss: 1 });
    e.back(S.ellipse(0, 0, 13.4, 13.4, 0, 30), 0x8f6242, { w: 1.2, closed: true, shadow: 0.1 });
  },
  'jar/base': (e) => {
    turned(e, S.ellipse(0, 12, 24, 9.5, 0, 30), OAK.dark, 6);
    turned(e, S.ellipse(0, 9, 22, 8.4, 0, 30), OAK.base, 5, [S.ellipse(0, 9, 16.5, 6, 0, 26)]);
  },
  'jar/glass': (e) => void e.fabric(S.blob(S.pts(-20.5, 8, -20.8, -26, -15, -46, 0, -54, 15, -46, 20.8, -26, 20.5, 8, 0, 13.5), 6), { color: 0xa9d8dc, weave: Weave.Silk, puff: 20, lift: 1.3, gloss: 1, shadow: 0, pitch: 5 }),
  'jar/rim': (e) => {
    const g = S.blob(S.pts(-20.5, 8, -20.8, -26, -15, -46, 0, -54, 15, -46, 20.8, -26, 20.5, 8), 6);
    e.stem(g.slice(0, -8), 0xd9f0ee, { w: 1.8, shadow: 0.25, gloss: 1 });
    e.satinPath(S.curve(S.pts(-20.6, 8, 0, 13.6, 20.6, 8)), 3, 0xc9e8e6, { w: 1.2, gloss: 1, shadow: 0.3 });
    e.satinPath(S.curve(S.pts(-14.5, -36, -17, -24, -16.6, -6)), (t) => 4.2 * Math.sin(0.35 + t * 2.4), 0xffffff, { w: 1.2, gloss: 1, shadow: 0, slant: 1.4 });
    e.satinPath(S.curve(S.pts(-9, -44, -12, -41)), 2.6, 0xffffff, { w: 1.1, gloss: 1, shadow: 0 });
    e.bead(0, -58, 4.4, 0xcdeceb, { gloss: 1 });
  },
};

const bones = {
  mushroom: (e: Emb): void => {
    turned(e, S.blob(S.pts(-5, -4, 5, -4, 6.4, 5, 7.6, 12, 0, 15, -7.6, 12, -6.4, 5)), OAK.base, 5, [S.curve(S.pts(-6, 8, 0, 9.8, 6, 8))]);
    turned(e, S.blob(S.pts(-20, -6, -17.5, -16, -9, -24, 0, -26, 9, -24, 17.5, -16, 20, -6, 11, -0.5, 0, 1, -11, -0.5), 6), OAK.light, 14, [S.curve(S.pts(-16.6, -10, 0, -5.4, 16.6, -10)), S.curve(S.pts(-13.4, -16.6, 0, -13, 13.4, -16.6)), S.curve(S.pts(-7, -21.6, 0, -19.8, 7, -21.6))]);
    e.satinPath(S.curve(S.pts(-10, -19, -6, -21.6, -2, -22.6)), 2.4, 0xf3d9b0, { w: 1.1, gloss: 1, shadow: 0 });
  },
  bobbin: (e: Emb): void => {
    const disc = (y: number, c: Rgb): void => void e.fabric(S.ellipse(0, y, 16, 7.2, 0, 28), { color: c, weave: Weave.Silk, puff: 4, lift: 1.2, gloss: 1, shadow: 0.7, pitch: 1 });
    disc(7, STEEL.dark);
    e.satin(S.pts(-11, -9, 11, -9, 11.6, 4, 6, 8, -6, 8, -11.6, 4), (x, _y, r) => shade(mix(0x5fa39a, 0x2d5f63, Math.abs(x) / 12.5), (r - 0.5) * 0.06), 0.06, { w: 1.8, len: 60, gloss: 0.8 });
    disc(-10, STEEL.base);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      e.satin(S.ellipse(Math.cos(a) * 9.6, -10 + Math.sin(a) * 4.2, 1.9, 1.1), 0x353b4a, 0, { w: 1, shadow: 0 });
    }
    e.satin(S.ellipse(0, -10, 3.4, 1.8), 0x242836, 0, { w: 1.1, shadow: 0 });
    e.back(S.ellipse(0, -10, 13.6, 5.8, 0, 30), STEEL.light, { w: 0.9, closed: true, shadow: 0 });
  },
  shuttlecock: (e: Emb): void => {
    for (let i = -3; i <= 3; i++) {
      const a = -Math.PI / 2 + i * 0.2, L = 31 - Math.abs(i) * 1.2, f = S.leaf(Math.cos(a) * 4, 4 + Math.sin(a) * 4, L, 10.5, a, 0.72);
      e.satin(f, (x, y, r) => shade(mix(0xfffdf6, 0xc9cbd2, clamp01((y + 24) / 34 + (r - 0.5) * 0.2)), i * 0.012), a + 0.75, { w: 1.5, gloss: 0.5 });
      e.line(Math.cos(a) * 3, 4 + Math.sin(a) * 3, Math.cos(a) * L * 0.92, 4 + Math.sin(a) * L * 0.92, 0xa79f92, { w: 0.9, shadow: 0.2 });
    }
    e.back(S.curve(S.pts(-7, -7, 0, -8.6, 7, -7)), 0x5d8f6a, { w: 1.2, len: 3 });
    e.back(S.curve(S.pts(-9.6, -14, 0, -16.4, 9.6, -14)), 0x5d8f6a, { w: 1.2, len: 3 });
    e.fabric(S.blob(S.pts(-7, 2, 0, 0, 7, 2, 7.4, 9, 4, 13.4, 0, 14.6, -4, 13.4, -7.4, 9)), { color: 0xd8b27a, weave: Weave.Felt, puff: 7, lift: 1.1, shadow: 0.7 });
    e.satinPath(S.curve(S.pts(-7.2, 4, 0, 2.4, 7.2, 4)), 3.6, 0x4f8a66, { w: 1.3, gloss: 0.8 });
  },
  hatpin: (e: Emb): void => {
    // the cloth it has been driven into
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      e.line(Math.cos(a) * 3.4, 10 + Math.sin(a) * 1.8, Math.cos(a) * (9 + (i % 3) * 1.6), 10 + Math.sin(a) * (4.8 + (i % 3)), 0x3b3040, { w: 1.2, shadow: 0.1, gloss: 0 });
    }
    e.fabric(S.pts(-1.3, 11, -2.9, -30, 2.9, -30, 1.3, 11), { color: STEEL.light, weave: Weave.Silk, puff: 2.4, lift: 1.3, gloss: 1, shadow: 0.8, pitch: 0.7 });
    e.satinPath(S.pts(0, -30, 0, -25.5), 7.4, 0xd9c48c, { w: 1.3, gloss: 1, slant: 0 });
    e.fabric(S.ellipse(0, -39, 10.4, 10.4, 0, 28), { color: 0x2d2a40, weave: Weave.Silk, puff: 10, lift: 1.4, gloss: 1, shadow: 0.9, pitch: 3 });
    e.satinPath(S.curve(S.pts(-6.4, -41, -4.6, -45, -1, -46.4)), 2.8, 0xbfc4e2, { w: 1.1, gloss: 1, shadow: 0 });
    e.back(S.ellipse(0, -39, 7, 7, 0, 20), 0x4a4668, { w: 0.9, closed: true, shadow: 0 });
  },
};

/** Its number, and whether a pull made now would beat it. */
const bib = (g: Rig, e: Enemy, w: World, t: number, y: number, k = 1): void => {
  const ok = beaten(w, e), last = w.thread.anchor()?.ent === e && e.strung > 0, n = e.n, was = n['ok'] ?? 0;
  n['okT'] = ok && !was ? t : (n['okT'] ?? -9);
  n['ok'] = ok ? 1 : 0;
  const pop = Math.exp(-(t - n['okT']!) * 7), s = String(Math.max(0, Math.ceil(e.hp))), size = (s.length > 3 ? 0.3 : s.length > 2 ? 0.385 : 0.46) * k * (1 + pop * 0.5);
  g.part('dummy/bib', 0, y, 0, k * (s.length > 3 ? 1.1 : 1), k);
  const c = Math.cos(g.rot), q = Math.sin(g.rot), ty = y + 6.1 * k, x = g.x - ty * q * g.s, yy = g.y + ty * c * g.s;
  drawText(g.b, s, x, yy, size * g.s, ok ? 0xffc23d : 0x6f86d6, g.base.a ?? 1, g.rot, ok ? 0.55 + pop : 0);
  if (last) drawText(g.b, '×2', g.x + 24 * g.s, g.y - 46 * g.s + Math.sin(t * 5) * 1.5, 0.36 * g.s, ok ? 0xffc23d : 0xfff1d6, 1, 0.08, 0.35);
};
const stoodUp = (g: Rig, e: Enemy, t: number): void => {
  const f = e.face;
  g.flip = 1;
  // Planted, but only just: a needle through the middle rocks it; failing to be beaten makes it shake its head.
  g.rot += Math.sin(t * 1.3 + e.id * 2.1) * 0.012 + (e.stun > 0 && !e.yank ? Math.sin(t * 27) * 0.1 * Math.min(1, e.stun * 3) : 0) + (e.anim === 'still' ? Math.sin(e.animT * 16) * Math.exp(-e.animT * 3.2) * 0.2 : 0);
  void f;
};

// ------------------------------------------------------------------ washing day

const wash: Record<string, Recipe> = {
  'wash/pole': (e) => {
    e.satinPath(S.pts(0, 9, 0, -50), 5.4, (x, y, r) => shade(mix(OAK.light, OAK.base, (y + 50) / 60), x * 0.02 + (r - 0.5) * 0.05), { w: 1.6, gloss: 0.5, slant: 0.1 });
    for (const s of [-1, 1]) e.satinPath(S.curve(S.pts(0, -47, s * 2.4, -54, s * 6, -60)), 3.8, OAK.light, { w: 1.4, gloss: 0.5 });
    e.satinPath(S.pts(-3.4, -47, 3.4, -47), 4, 0xe8dcc0, { w: 1.3 });
  },
  'wash/rope': (e) => void e.stem(S.pts(-14, 0, 14, 0), (_x, _y, r) => mix(0xefe4c8, 0xb8a57c, r), { w: 2.5, len: 6, shadow: 0.45 }),
  'wash/peg': (e) => {
    e.fabric(S.pts(-2.2, -6, 0.2, -6.4, 0.8, 7, -2.6, 7), { color: 0xd9b27c, weave: Weave.Felt, puff: 1.6, lift: 1, shadow: 0.6 });
    e.fabric(S.pts(0.4, -6.4, 2.8, -6, 3, 7, 1, 7), { color: 0xc79a62, weave: Weave.Felt, puff: 1.6, lift: 1, shadow: 0.5 });
    e.line(-2.4, -0.4, 3, -0.4, STEEL.base, { w: 1.5 });
  },
  // Pivot at the rope.
  'wash/look0': (e) => {
    for (const [x, c, d] of [[-9, 0x5f8fa8, 0x3d6478], [9, 0x5f8fa8, 0x3d6478]] as const) {
      const o = S.blob(S.pts(x - 5.4, 0, x + 5.4, 0, x + 5.6, 18, x + 13, 25, x + 13.5, 31, x + 4, 32, x - 4.4, 26), 6);
      e.fabric(o, { color: c, print: Print.Stripes, color2: 0xe9e2cc, color3: c, scale: 9, weave: Weave.Knit, puff: 6, lift: 1, shadow: 0.6, pitch: 2 });
      e.satinPath(S.pts(x - 5.4, 1.8, x + 5.4, 1.8), 4, d, { w: 1.4 });
      e.satin(S.ellipse(x + 11, 28.4, 3.6, 3.4), d, 0.6, { w: 1.4 });
    }
  },
  'wash/look1': (e) => {
    const o = S.blob(S.pts(-15, 1, -9, -1, -5, 7, 0, 10, 5, 7, 9, -1, 15, 1, 14, 11, 12, 15, 14, 39, 0, 42, -14, 39, -12, 15, -14, 11), 4);
    e.fabric(o, { color: 0xf2ead8, weave: Weave.Knit, puff: 7, lift: 0.9, shadow: 0.6, pitch: 2.2 });
    e.run(S.curve(S.pts(-13, 36, 0, 38.6, 13, 36)), 0xa9b6a0, { w: 1.3 });
    e.run(S.curve(S.pts(-7, 5, 0, 13, 7, 5)), 0xa9b6a0, { w: 1.2 });
    for (const y of [16, 22]) e.button(0, y, 1.8, 0xd8cdb4, 2, 0.2, null);
  },
  'wash/look2': (e) => {
    const o = S.pts(-17, 0, 17, 0, 16, 31, -16, 31);
    e.fabric(o, { color: 0xe7c9c0, print: Print.Florets, color2: 0xf6ebdc, color3: 0x9fb08a, scale: 15, puff: 6, lift: 0.8, shadow: 0.6 });
    for (let i = 0; i < 9; i++) e.satin(S.ellipse(-14.4 + i * 3.6, 32, 2.1, 2.4), 0xfaf3e4, 0, { w: 1.1 });
    e.run(S.pts(-14, 27, 14, 27), 0xfaf3e4, { w: 1.3 });
  },
  'wash/look3': (e) => {
    const o = S.blob(S.pts(-13, 0, 13, 0, 16, 12, 17, 25, 9, 30, 3, 26, 0, 14, -3, 26, -9, 30, -17, 25, -16, 12), 5);
    e.fabric(o, { color: 0xc9d8d2, weave: Weave.Linen, puff: 8, lift: 1, shadow: 0.6, pitch: 1.6 });
    for (const s of [-1, 1]) {
      e.satinPath(S.pts(s * 5, 25.4, s * 15.6, 22.6), 3, 0xf7f1e2, { w: 1.2 });
      e.satin(S.leaf(s * 10, 24.6, 6, 3.2, 0.9 * s + 1.2), 0x7c9dbf, 0.5, { w: 1.1 });
    }
    e.satinPath(S.pts(-13, 2, 13, 2), 3.4, 0xf7f1e2, { w: 1.3 });
  },
};

// ------------------------------------------------------------------ weather

const weather: Record<string, Recipe> = {
  'sock/pole': (e) => {
    e.satinPath(S.pts(0, 10, 0, -66), 4.6, (x, y, r) => shade(((Math.floor((y + 200) / 11) % 2) ? 0xe9e0cc : 0x6f8796), x * 0.02 + (r - 0.5) * 0.04), { w: 1.5, gloss: 0.6, slant: 0 });
    e.bead(0, -69, 4, 0xd9c48c);
    e.satin(S.ellipse(0, 11, 9, 4), 0x4b4a5c, 0, { w: 1.5 });
  },
  'sock/ring': (e) => void e.satinPath(S.ellipse(0, 0, 4, 12, 0, 22), 3, STEEL.base, { w: 1.2, closed: true, gloss: 1 }),
  ...Object.fromEntries([0, 1, 2, 3].map((i): [string, Recipe] => [`sock/seg${i}`, (e) => {
    const a = 11.5 - i * 1.9, b = 11.5 - (i + 1) * 1.9;
    e.fabric(S.pts(0, -a, 17, -b, 17, b, 0, a), { color: i % 2 ? 0xf0e8d4 : 0x46708c, weave: Weave.Knit, puff: b, lift: 1.1, shadow: 0.55, pitch: 2 });
    if (i === 3) for (let k = -2; k <= 2; k++) e.line(16, k * 1.7, 23, k * 2.6, 0x46708c, { w: 1.5 });
  }])),
  'wind/streak': (e) => {
    e.run(S.curve(S.pts(-46, 2, -16, -2, 14, 1, 44, -3)), 0xffffff, { w: 2, len: 13, gap: 7, gloss: 0.3, shadow: 0.1 });
    e.back(S.curve(S.pts(44, -3, 53, -5, 56, -11, 50, -14, 45, -10)), 0xffffff, { w: 1.7, len: 3.4, shadow: 0.1 });
  },
  'wind/dash': (e) => void e.run(S.curve(S.pts(-24, 0, 0, 1.6, 24, 0)), 0xffffff, { w: 1.7, len: 10, gap: 6, gloss: 0.3, shadow: 0.1 }),
};

// ------------------------------------------------------------------ what tears get up to

const cords: Record<string, Recipe> = {
  // Two plies of what the tear is made of, with a knot in it every so often so that you can see which way it is going.
  'tug/cord': (e) => {
    for (let i = 0; i < 4; i++) {
      const x = -11 + i * 7.3;
      e.line(x - 5, 2.6, x + 4, -2.6, i % 2 ? 0xe4dcf2 : 0x8f7fae, { w: 4.4, gloss: 0.5, shadow: 0.8 });
    }
  },
  'tug/knot': (e) => {
    e.knot(0, 0, 5, 0xe4dcf2, { shadow: 0.8 });
    e.line(-4, 3, 3, -3.4, 0x8f7fae, { w: 2.2 });
  },
  'tug/noose': (e) => {
    e.stem(S.ellipse(0, 0, 15, 11, 0, 24), (_x, _y, r) => mix(0xe4dcf2, 0x8f7fae, r), { w: 4.2, len: 7, closed: true, shadow: 0.7, gloss: 0.5 });
  },
  'twin/link': (e) => void e.satinPath(S.ellipse(0, 0, 6.6, 3.8, 0, 18), 2.6, 0xb9add0, { w: 1.2, closed: true, gloss: 0.7, shadow: 0.5 }),
  'twin/gold': (e) => void e.satinPath(S.ellipse(0, 0, 6.6, 3.8, 0, 18), 2.8, 0xe9b44c, { w: 1.2, closed: true, gloss: 1, shadow: 0.5 }),
  // Tacking: big, white, and meant to come out again.
  'twin/tack': (e) => {
    e.line(-13, -11, 13, 11, 0xfdf8ea, { w: 3, shadow: 0.7 });
    e.line(13, -11, -13, 11, 0xf1e9d6, { w: 3, shadow: 0.7 });
  },
  'seam/pop': (e) => {
    e.satin(S.leaf(-8, 0, 16, 4.6, 0), 0x1b1228, 0, { w: 1.3, shadow: 0 });
    for (const [x, s] of [[-5, -1], [-1, 1], [3, -1], [6, 1]] as const) e.line(x, 0, x + 1.4, s * 6, 0xe8dcc0, { w: 1.2, shadow: 0.3 });
  },
  'seam/stitch': (e) => void e.line(-5, 0, 5, 0, 0xe8dcc0, { w: 2, shadow: 0.4 }),
  // Pivot at the hip; a leg of warp thread with a great many ideas about where to go.
  'crawl/leg': (e) => {
    const c = (_x: number, y: number, r: number): Rgb => mix(0xf2e8d2, 0xa294ae, clamp01((y + 14) / 30 + (r - 0.5) * 0.3));
    e.stem(S.curve(S.pts(0, 2, 5, -9, 14, -13, 20, -5, 23, 6)), c, { w: 2.5, len: 5, shadow: 0.55 });
    e.line(23, 6, 28, 8, 0xf2e8d2, { w: 1.7 });
    e.line(23, 6, 25, 11, 0xf2e8d2, { w: 1.7 });
  },
  'echo/dash': (e) => void e.line(-7, 0, 7, 0, 0xffffff, { w: 2.4, shadow: 0.2, gloss: 0.4 }),
};

// ------------------------------------------------------------------ housework

const housework: Record<string, Recipe> = {
  // Seen from above and behind: the stock, and in front of it the bristles. Points along +x.
  'broom/seg': (e) => {
    for (let i = 0; i < 46; i++) {
      const y = -30 + (i / 45) * 60 + (e.rnd() - 0.5) * 2, l = 27 + e.rnd() * 9;
      e.line(5, y, 5 + l, y + (e.rnd() - 0.5) * 7, mix(0xd9c08a, 0x8d7440, e.rnd()), { w: 1.9, gloss: 0.4, shadow: 0.35 });
    }
    e.back(S.pts(17, -30, 17, 30), 0x5f7a88, { w: 1.6, len: 6 });
    turned(e, S.rect(-9, -30.5, 17, 61, 2), 0x9a6a3e, 7, [S.pts(-4, -29, -4, 29), S.pts(2, -29, 2, 29)]);
  },
  'broom/pole': (e) => {
    e.satinPath(S.pts(0, 0, -250, 0), 11, (_x, y, r) => shade(mix(0xc79560, 0x9a6a3e, (y + 6) / 12), (r - 0.5) * 0.05), { w: 2, gloss: 0.5, slant: 0.05 });
    turned(e, S.ellipse(0, 0, 12, 14), 0x7d5230, 6);
  },
  ...Object.fromEntries([0, 1, 2].map((k): [string, Recipe] => [`china/plate${k}`, (e) => {
    const blue = 0x3b62a3, pale = 0x7f9fce;
    e.fabric(S.ellipse(0, 0, 22, 18.4, 0, 34), { color: 0xf7f5ee, weave: Weave.Silk, puff: 4, lift: 1.1, gloss: 0.9, shadow: 0.95, pitch: 6 });
    e.back(S.ellipse(0, 0, 20.2, 16.7, 0, 34), blue, { w: 1.5, closed: true, shadow: 0.1, gloss: 1 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      e.satin(S.leaf(Math.cos(a) * 14.4, Math.sin(a) * 11.6, 4.4, 2.8, a + 0.6), i % 2 ? blue : pale, a, { w: 1, shadow: 0.05, gloss: 1 });
    }
    e.fabric(S.ellipse(0, 0.4, 12.6, 10, 0, 28), { color: 0xfdfcf6, weave: Weave.Silk, puff: 5, lift: -0.7, gloss: 0.9, shadow: 0, pitch: 6 });
    const n = { w: 1.1, shadow: 0.05, gloss: 1 };
    if (k === 0) {
      // a bird, plainly pleased
      e.satin(S.blob(S.pts(-6, 1, -2, -4, 3, -4, 6, -1, 2, 3, -3, 4)), blue, 0.5, n);
      e.satin(S.leaf(-4, 1, 9, 4, 2.7), pale, 2.4, n);
      e.line(6, -1.6, 9, -1, blue, n);
      e.stem(S.curve(S.pts(-9, 6, 0, 5, 8, 7)), blue, n);
    } else if (k === 1) {
      e.flower(0, 0, 6.5, blue, 0xe9b44c, 7, n);
      for (const a of [0.6, 2.4, 4.2]) e.satin(S.leaf(Math.cos(a) * 5, Math.sin(a) * 4, 5.4, 2.8, a), pale, a, n);
    } else {
      // the willow, the house, and two people who have been running for a long time
      e.satin(S.pts(-7, 5, -7, -1, -3.4, -4.6, 0.4, -1, 0.4, 5), blue, 0, n);
      e.stem(S.curve(S.pts(5, 6, 4.6, 0, 6, -5)), blue, n);
      for (const [x, y] of [[3, -4], [6, -5.6], [8.6, -2.6], [2.6, 0]] as const) e.stem(S.curve(S.pts(x, y, x + 0.8, y + 2.4, x + 0.2, y + 5)), pale, n);
    }
  }])),
  'china/shards': (e) => {
    for (const [x, y, a, s] of [[-13, -4, 0.3, 1.1], [5, -9, 1.7, 1], [13, 3, 2.9, 0.9], [-3, 8, 4.1, 1.15], [-17, 9, 5, 0.6], [10, 12, 0.9, 0.6], [1, -1, 2.2, 0.55]] as const) {
      const p = S.xf(S.pts(-8, -3, 1, -7, 8, 0, 2, 6, -5, 5), { x, y, rot: a, s });
      e.fabric(p, { color: 0xf4f1e8, weave: Weave.Silk, puff: 2.4, lift: 1.1, gloss: 0.9, shadow: 0.7, pitch: 6 });
      e.back(S.xf(S.pts(-7, -2, 1, -5.6, 7, 0), { x, y, rot: a, s }), 0x3b62a3, { w: 1.3, shadow: 0.05, gloss: 1 });
    }
  },
};

// ------------------------------------------------------------------ after dark

const night: Record<string, Recipe> = {
  'lamp/cord': (e) => void e.stem(S.pts(0, 0, 0, -60), 0x2f2b3a, { w: 2.6, len: 6, shadow: 0.2 }),
  'lamp/bulb': (e) => {
    e.fabric(S.blob(S.pts(0, 20, -9.5, 12, -11, 1, -6, -9, 6, -9, 11, 1, 9.5, 12), 6), { color: 0xffe6a8, weave: Weave.Silk, puff: 11, lift: 1.2, gloss: 1, shadow: 0, pitch: 5 });
    e.stem(S.curve(S.pts(-3.4, -7, -3, 4, 0, 1, 3, 4, 3.4, -7)), 0xffc85a, { w: 1.4, shadow: 0, gloss: 1 });
  },
  'lamp/cage': (e) => {
    for (const x of [-13, -5, 5, 13]) e.stem(S.curve(S.pts(x * 0.5, -13, x, -2, x * 1.02, 10, x * 0.4, 25)), 0x5d6476, { w: 1.7, shadow: 0.35, gloss: 0.8 });
    for (const y of [-3, 10]) e.stem(S.curve(S.pts(-13.4, y, 0, y + 4.6, 13.4, y)), 0x747c90, { w: 1.7, shadow: 0.35, gloss: 0.8 });
    turned(e, S.blob(S.pts(-7.4, -10, -6, -24, 0, -27, 6, -24, 7.4, -10, 0, -7.6), 5), 0x3f6b5a, 6);
    e.satinPath(S.pts(-7, -12.4, 7, -12.4), 3.6, 0xd9c48c, { w: 1.3, gloss: 1 });
  },
  'glass/lozenge': (e) => {
    e.satin(S.leaf(0, -9, 18, 6.4, Math.PI / 2), (x, y) => mix(0xffffff, 0x9fb4c4, clamp01(Math.abs(x) / 3 + (y + 9) / 40)), 0.4, { w: 1.2, gloss: 1, shadow: 0.35 });
  },
  'glass/frame': (e) => {
    e.fabric(S.ellipse(0, 0, 40, 26, 0, 34), { color: 0xb8cad4, weave: Weave.Silk, puff: 26, lift: 0.7, gloss: 1, shadow: 0.7, pitch: 7 });
    e.satinPath(S.ellipse(0, 0, 41, 27, 0, 36), 7, (x, y, r) => shade(mix(0xb99a5e, 0x7a5f34, clamp01((y + 27) / 54)), (r - 0.5) * 0.08), { w: 1.8, closed: true, gloss: 1 });
    for (const [x0, y0, x1, y1] of [[-22, -4, -8, -16], [-16, 6, 6, -14], [8, 12, 24, -2]] as const) e.line(x0, y0, x1, y1, 0xffffff, { w: 2, gloss: 1, shadow: 0 });
  },
  // Off the cat's collar. Brass, with a number on it, because somebody measured.
  'cat/tag': (e) => {
    e.satinPath(S.ellipse(0, -19, 4.6, 4.6, 0, 16), 2.2, STEEL.base, { w: 1.1, closed: true, gloss: 1 });
    e.fabric(S.ellipse(0, 0, 19, 19, 0, 34), { color: 0xb08c46, weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 1, shadow: 0.9, pitch: 5 });
    e.back(S.ellipse(0, 0, 15.6, 15.6, 0, 32), 0x7a5c28, { w: 1.2, closed: true, shadow: 0.1 });
  },
  'cat/zed': (e) => {
    e.satinPath(S.pts(-6, -6, 6, -6), 3, 0xffffff, { w: 1.3 });
    e.satinPath(S.pts(6, -6, -6, 6), 2.6, 0xffffff, { w: 1.3 });
    e.satinPath(S.pts(-6, 6, 6, 6), 3, 0xffffff, { w: 1.3 });
  },
};

// ------------------------------------------------------------------ putting it on the cloth

/** Lays a part along a line, over and over, like a row of stitches. `f` may move or fade each. */
const chain = (g: Rig, name: string, x0: number, y0: number, x1: number, y1: number, gap: number, f?: (u: number, i: number, n: number) => { dy?: number; o?: DrawOpts; s?: number; skip?: boolean }): void => {
  const L = dist(x0, y0, x1, y1), n = Math.max(1, Math.round(L / gap)), a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a), at = (u: number): [number, number, ReturnType<NonNullable<typeof f>>] => {
    const q = f?.(u, Math.round(u * n), n) ?? {};
    return [lerp(x0, x1, u) + nx * (q.dy ?? 0) - g.x, lerp(y0, y1, u) + ny * (q.dy ?? 0) - g.y, q];
  };
  for (let i = 0; i < n; i++) {
    const [x, y, q] = at((i + 0.5) / n);
    if (q.skip) continue;
    const [ax, ay] = at(i / n), [bx, by] = at((i + 1) / n), d = Math.hypot(bx - ax, by - ay);
    g.part(name, x, y, Math.atan2(by - ay, bx - ax), (d / gap) * (q.s ?? 1), q.s ?? 1, q.o);
  }
};
const other = new Rig();
const pose: DollPose = { x: 0, y: 0, aim: 0, face: 0, run: 0, walk: 0, lunge: 0, lungeAng: 0, land: 0, hurt: 0, pull: 0, dead: 0, t: 0, lean: 0, scale: 1 };
const ropeY = (u: number, down: number, twang: number, t: number): number => lerp(-57 + Math.sin(u * Math.PI) * 13, Math.sin(u * 9) * 5 + 4, down) + Math.sin(u * Math.PI) * Math.sin(t * 40) * twang * 5;

export const RULE_ART: ArtPack = {
  creatures: [
    {
      id: 'dummy', colors: [CALICO.base, CALICO.light, OAK.base, 0xf8f3e6], recipes: dummies, shadow: 1.05,
      rig: (g, e, t, w) => {
        stoodUp(g, e, t);
        g.part('dummy/stand', 0, 0);
        g.part('dummy/body', 0, 0);
        if (e.id % 3 === 0) g.part('dummy/tape', 0, 0);
        else if (e.id % 3 === 1) g.part('dummy/pins', 0, 0);
        bib(g, e, w, t, -27);
      },
    },
    {
      id: 'tin', colors: [0xb3bac6, 0x76829a, STEEL.light, OAK.base], recipes: {}, shadow: 1.05,
      rig: (g, e, t, w) => {
        stoodUp(g, e, t);
        g.part('dummy/stand', 0, 0);
        g.part('tin/body', 0, 0);
        g.part('tin/hat', 0, -49, Math.sin(t * 1.1 + e.id) * 0.03);
        bib(g, e, w, t, -25);
      },
    },
    {
      id: 'guard', colors: [CALICO.base, 0x6d4630, OAK.base], recipes: {}, shadow: 1.05,
      rig: (g, e, t, w) => {
        stoodUp(g, e, t);
        const c = Math.cos(e.face), s = Math.sin(e.face), up = s < -0.25, k = Math.sin(t * 1.7 + e.id) * 0.8;
        const shield = (): void => g.part('guard/button', c * (20 + k), -18 + s * 11, c * 0.12, 0.34 + Math.abs(s) * 0.62, 0.96);
        if (up) shield();
        g.part('dummy/stand', 0, 0);
        g.part('dummy/body', 0, 0);
        bib(g, e, w, t, up || Math.abs(s) < 0.5 ? -28 : -36, up || Math.abs(s) < 0.5 ? 1 : 0.86);
        if (!up) shield();
      },
    },
    {
      id: 'jar', colors: [0xcdeceb, 0xffffff, CALICO.base, OAK.base], recipes: {}, shadow: 1.1,
      rig: (g, e, t, w) => {
        g.flip = 1;
        g.rot += e.anim === 'still' ? Math.sin(e.animT * 16) * Math.exp(-e.animT * 3.2) * 0.1 : 0;
        g.part('jar/base', 0, 0);
        const s = g.s;
        g.s = s * 0.8;
        g.part('dummy/stand', 0, 0);
        g.part('dummy/body', 0, 2);
        g.s = s;
        bib(g, e, w, t, -19, 0.84);
        g.part('jar/glass', 0, 0, 0, 1, 1, { a: 0.3 });
        g.part('jar/rim', 0, 0, 0, 1, 1, { a: 0.92 });
      },
    },
    { id: 'lampmoth', colors: [0xe2d8c6, 0xb9ae9f, 0x6b6072], recipes: {}, rig: enemyRigs['moth']! },
  ],
  props: [
    { id: 'mushroom', recipes: { 'prop/mushroom': bones.mushroom }, draw: (g, p, t) => g.part('prop/mushroom', 0, 0, 0.16 + Math.sin(p.wobble * 16) * p.wobble * 0.2 + (p.yank > 0 ? t * 9 : 0)) },
    { id: 'bobbin', recipes: { 'prop/bobbin': bones.bobbin }, draw: (g, p, t) => g.part('prop/bobbin', 0, 0, Math.sin(p.wobble * 16) * p.wobble * 0.2 + (p.yank > 0 ? t * 11 : 0)) },
    { id: 'shuttlecock', recipes: { 'prop/shuttlecock': bones.shuttlecock }, draw: (g, p, t) => g.part('prop/shuttlecock', 0, 0, 0.36 + Math.sin(p.wobble * 16) * p.wobble * 0.25 + (p.yank > 0 ? t * 13 : 0)) },
    { id: 'hatpin', recipes: { 'prop/hatpin': bones.hatpin }, shadow: 0.8, draw: (g, p) => g.part('prop/hatpin', 0, 0, 0.07 * ((p.id % 3) - 1) + Math.sin(p.wobble * 30) * p.wobble * 0.12) },
    {
      id: 'washing', recipes: wash, shadow: 0.7,
      draw: (g, p, t, w) => {
        const l = state(w)?.lines?.find((q) => q.wash.includes(p)), k = p.n['look'] ?? 0;
        if (l && !p.yank && !p.strung) {
          const u = clamp01(dist(p.x, p.y, l.x0, l.y0) / Math.max(1, dist(l.x0, l.y0, l.x1, l.y1))), y = ropeY(u, l.down, l.twang, t);
          g.part(`wash/look${k}`, 0, y + 2, Math.sin(t * 1.9 + p.id) * 0.07 + l.twang * Math.sin(t * 22) * 0.12);
          for (const x of k === 0 ? [-9, 9] : [-11, 11]) g.part('wash/peg', x, y + 1, x * 0.01);
        } else g.part(`wash/look${k}`, 0, p.strung ? -30 : -14, (p.yank > 0 ? t * 8 : Math.sin(t * 3 + p.id) * 0.16) + p.wobble * 0.3);
      },
    },
    {
      id: 'windsock', recipes: weather, shadow: 0.8,
      draw: (g, _p, t, w) => {
        const q = state(w)?.wind, k = q ? clamp(q.k * 1.15, 0, 1) : 0, a = q?.ang ?? 0, dir = Math.cos(a) < 0 ? -1 : 1;
        g.part('sock/pole', 0, 0);
        g.flip = dir;
        // Hangs when it is calm; stands straight out when it is not.
        let x = 3, y = -62;
        const rise = Math.sin(a) * 0.5;
        g.part('sock/ring', x, y, 0.2 * (1 - k));
        for (let i = 0; i < 4; i++) {
          const b = lerp(1.35 + i * 0.05, rise + Math.sin(t * 17 - i * 0.9) * 0.1 * (0.4 + i * 0.3), k) + (1 - k) * Math.sin(t * 1.4 - i * 0.6) * 0.07;
          g.part(`sock/seg${i}`, x, y, b);
          x += Math.cos(b) * 16;
          y += Math.sin(b) * 16;
        }
      },
    },
    { id: 'china', recipes: housework, shadow: 1.05, draw: (g, p, t) => g.part(`china/plate${p.n['look'] ?? 0}`, 0, -3 - (p.wobble > 0 ? Math.abs(Math.sin(p.wobble * 20)) * 3 : 0), Math.sin(p.wobble * 26) * p.wobble * 0.2 + (p.yank > 0 ? t * 14 : (p.id % 7) * 0.1 - 0.3)) },
    {
      id: 'trouble-lamp', recipes: night, shadow: 0, light: [330, 0xffce86, 1.5],
      draw: (g, p, t) => {
        const sway = clamp((p.x - p.px) * 0.35, -0.3, 0.3) + Math.sin(t * 1.3) * 0.05;
        for (let i = 0; i < 9; i++) g.part('lamp/cord', Math.sin(sway) * -(27 + i * 58), -66 - 25 - i * 58, -sway * 0.8);
        g.part('lamp/bulb', 0, -66, -sway, 1, 1, { glow: 1.5 + Math.sin(t * 31) * 0.06 });
        g.part('lamp/cage', 0, -66, -sway);
      },
    },
    {
      id: 'sleeper', recipes: {}, shadow: 0,
      draw: (g, p, t, w) => {
        const s = state(w)?.sleeper;
        if (!s) return;
        const T = w.thread.tally?.total ?? 0, near = clamp01((T / s.limit - 0.7) / 0.3), n = p.n, dt = clamp(t - (n['q'] ?? t), 0, 0.1);
        n['q'] = t;
        n['w'] = lerp(n['w'] ?? 0, Math.max(s.awake, near * 0.35), 1 - Math.exp(-dt * (s.awake > 0.5 ? 7 : 3)));
        const wake = n['w'], br = Math.sin(t * 1.05) * (1 - wake), K = 1.18, hx = 0, hy = -20 + br * 2.2 - wake * 9, tilt = 0.09 * s.flip + br * 0.006 - wake * 0.09 * s.flip;
        const tw = (k: number): number => {
          const q = (t + k * 1.9) % 6.3;
          return (q < 0.6 ? Math.sin(q * 31) * Math.exp(-q * 6) * 0.3 : 0) + Math.max(s.ear, near) * Math.sin(t * 13 + k) * 0.1;
        };
        g.flip = 1;
        const c = Math.cos(tilt), q = Math.sin(tilt), H = (name: string, x: number, y: number, r = 0, kx = 1, ky = 1, o?: DrawOpts): void => g.part(name, hx + (x * c - y * q) * K, hy + (x * q + y * c) * K, tilt + r, kx * K, ky * K, o);
        // The rest of her is off the edge of the cloth and goes on for some time.
        g.part('cat/back', 172 * s.flip, -106 + br * 3, 0.06 * s.flip, 2.3 * s.flip, 2.15 * (1 + br * 0.012));
        // One paw stays out, unless it is wanted.
        n['up'] = lerp(n['up'] ?? 0, s.paws.length > 1 ? 1 : 0, 1 - Math.exp(-dt * 9));
        if (n['up']! < 0.95) g.part('cat/paw', (-96 + n['up']! * 60) * s.flip, 58 + br - n['up']! * 120, (-0.1 + n['up']! * 0.7) * s.flip, 1.12 * s.flip, 1.06);
        H('cat/ear', -61, -56, -0.3 + tw(0) - wake * 0.12, -1, 1);
        H('cat/ear', 61, -56, 0.3 - tw(1) + wake * 0.12);
        H('cat/head', 0, 0);
        const look = Math.atan2(w.player.y - p.y, w.player.x - p.x), shut = lerp(1, 0.08, smoothstep(0.05, 0.75, wake)), lids = [0.08, 0.24, 0.4, 0.56, 0.72, 0.87, 1];
        for (const sd of [-1, 1]) {
          H('cat/iris', sd * 46, -9, 0, sd, 1);
          H('cat/pupil', sd * 46 + Math.cos(look) * 8, -9 + Math.sin(look) * 4, 0, 0.8 + wake * 0.5, 0.95 + wake * 0.12);
          let k = 0;
          while (k < lids.length - 1 && shut > (lids[k]! + lids[k + 1]!) / 2) k++;
          H(`cat/lid${k}`, sd * 46, -9, 0, sd, 1);
        }
        H('cat/whisk', 26, 38, 0.04 + br * 0.006 + tw(2) * 0.3);
        H('cat/whisk', -26, 38, -0.04 - br * 0.006 - tw(2) * 0.3, -1, 1);
        // Her collar tag has a number on it. It turns gold when what is on your needle would wake her.
        const loud = T >= s.limit, y = 122 + br * 2;
        g.part('cat/tag', 6, y, Math.sin(t * 1.4) * 0.05 + near * Math.sin(t * 19) * 0.05, 1.05);
        drawText(g.b, String(s.limit), g.x + 6, g.y + y + 7, s.limit > 99 ? 0.42 : 0.52, loud ? 0xffd86a : 0x3c2a14, 1, 0, loud ? 0.7 : 0);
        if (wake < 0.2) for (let i = 0; i < 3; i++) {
          const u = (t * 0.28 + i / 3) % 1;
          g.part('cat/zed', (58 + u * 46 + Math.sin(u * 7 + i) * 7) * s.flip, -8 - u * 70, 0.2 * Math.sin(u * 5), 0.55 + u * 0.75, 0.55 + u * 0.75, { a: Math.sin(u * Math.PI) * 0.85 * (1 - wake * 5) });
        }
      },
    },
    {
      id: 'paw', recipes: {}, shadow: 0,
      draw: (g, p, t) => {
        const lead = p.n['lead'] ?? 1, k = p.age / lead, up = p.age - lead, f = p.n['flip'] ?? 1;
        // Raised out of sight; hangs there just long enough to be sure; down like a dropped book.
        const h = up < 0 ? lerp(620, 250, smoothstep(0, 0.62, k)) * (k < 0.86 ? 1 : 1 - ((k - 0.86) / 0.14) ** 2.4) : up < 0.24 ? Math.max(0, Math.sin(up * 26) * 5 * Math.exp(-up * 9)) : ((up - 0.24) / 0.5) ** 2 * 640;
        const sq = up >= 0 ? Math.exp(-up * 9) * 0.14 : 0, wob = up < 0 ? Math.sin(t * 9) * 0.03 * smoothstep(0.3, 0.8, k) : 0;
        const low = clamp01(1 - h / 620);
        g.b.shadow('blob', g.x, g.y - 60, { sx: lerp(3.4, 8, low), sy: lerp(3.2, 7.2, low) }, lerp(0.18, 0.55, low), 2.2);
        g.flip = 1;
        // Toes just past the middle of the ring, and the rest of the arm goes up and off the top of the world.
        g.part('cat/paw', 0, -60 + 66 - 84 * 2.45 - h, -Math.PI / 2 + wob, 2.45 * (1 - sq), 2.65 * f * (1 + sq));
      },
    },
  ],
  hazards: [
    {
      kind: 'washline', recipes: {},
      draw: (g, h, t, w) => {
        const l = state(w)?.lines?.[h.data];
        if (!l) return;
        for (const [x, y, a] of [[l.x0, l.y0, -0.1], [l.x1, l.y1, 0.1]] as const) g.part('wash/pole', x - g.x, y - g.y, a + l.down * a * 7);
        const n = 14;
        for (let i = 0; i < n; i++) {
          const u = i / n, v = (i + 1) / n, ax = lerp(l.x0, l.x1, u), ay = lerp(l.y0, l.y1, u) + ropeY(u, l.down, l.twang, t), bx = lerp(l.x0, l.x1, v), by = lerp(l.y0, l.y1, v) + ropeY(v, l.down, l.twang, t);
          g.part('wash/rope', (ax + bx) / 2 - g.x, (ay + by) / 2 - g.y, Math.atan2(by - ay, bx - ax), dist(ax, ay, bx, by) / 27, 1);
        }
        for (const q of l.pegs) g.part('wash/peg', q.e.x - g.x, q.e.y + ropeY(q.u, 0, l.twang, t) - g.y + 2, 0.05, 1.2);
      },
    },
    {
      kind: 'wind', recipes: {},
      draw: (g, _h, t, w) => {
        const q = state(w)?.wind;
        if (!q || q.k < 0.02) return;
        const c = Math.cos(q.ang), s = Math.sin(q.ang), W = w.arena.w + 360, H = w.arena.h + 300, span = Math.abs(c) * W + Math.abs(s) * H, wide = Math.abs(s) * W + Math.abs(c) * H, n = 34, go = q.phase === 'blow' ? 1 : 0.55;
        for (let i = 0; i < n; i++) {
          const r1 = hash1(i * 7 + 3), r2 = hash1(i * 13 + 5), sp = (560 + r1 * 380) * go, u = ((t * sp + r2 * span * 3) % span) - span / 2, v = (((i + r1 * 0.8) / n) - 0.5) * wide, wav = Math.sin(t * 3 + i) * 7;
          const x = c * u - s * (v + wav), y = s * u + c * (v + wav);
          if (!w.arena.inside(x, y)) continue;
          g.part(i % 3 ? 'wind/dash' : 'wind/streak', x - g.x, y - g.y - 10, q.ang + Math.sin(t * 2.2 + i) * 0.05, 1 + q.k * 1.1, 1.35, { a: clamp01(q.k * (q.phase === 'blow' ? 1 : 1.6)) * (0.5 + r2 * 0.45), r: 0.97, g: 0.95, b: 0.88, glow: 0.12 });
        }
      },
    },
    {
      kind: 'tug', recipes: cords,
      draw: (g, _h, t, w) => {
        for (const q of state(w)?.tugs ?? []) {
          const e = q.prey;
          if (!e || q.tear.dead) continue;
          // Paid out from the prey's end, so that the knots go in at the tear as it winds.
          const taut = smoothstep(0.1, 1.2, q.t), ey = e.y + 3, d = dist(q.tear.x, q.tear.y, e.x, ey), ux = (q.tear.x - e.x) / d, uy = (q.tear.y - ey) / d, amp = (1 - taut) * 13 + 1.2, gap = 22, n = Math.floor(d / gap);
          const off = (v: number): number => (Math.sin(v * 0.045 - t * 9) * amp + Math.sin(t * 47 + v * 0.1) * taut * 0.9) * Math.sin((v / d) * Math.PI);
          for (let i = 0; i <= n; i++) {
            const v = Math.min(d, (i + 0.5) * gap), o = off(v), k = Math.atan2(off(v + 8) - off(v - 8), 16), lit = { glow: 0.1 + 0.12 * taut };
            g.part('tug/cord', e.x + ux * v - uy * o - g.x, ey + uy * v + ux * o - g.y, Math.atan2(uy, ux) + k, 1.02, 1, lit);
            if (i % 3 === 1) g.part('tug/knot', e.x + ux * v - uy * o - g.x, ey + uy * v + ux * o - g.y, i, 1, 1, lit);
          }
          g.part('tug/noose', e.x - g.x, e.y + 5 - g.y, Math.sin(t * 8) * 0.06, e.r / 12, e.r / 12, { glow: 0.15 });
        }
      },
    },
    {
      kind: 'twin', recipes: {},
      draw: (g, _h, t, w) => {
        for (const p of state(w)?.twins ?? []) {
          const { a, b } = p;
          if (!a || !b || a.dead || b.dead || (!a.open && !b.open)) continue;
          const left = p.held ? clamp01((p.until - w.t) / p.total) : 1, late = p.held !== null && p.until - w.t < 3, from = p.held ?? a, to = from === a ? b : a, reach = Math.min(a.gape, b.gape || 1);
          // The cord between them. Once one is shut it runs out, link by link, toward the one that is not.
          chain(g, p.held ? 'twin/gold' : 'twin/link', from.x, from.y, to.x, to.y, 13, (u, i) => ({
            skip: u > (p.held ? left : 1), dy: Math.sin(u * 9 + t * 1.6) * 5 * Math.sin(u * Math.PI),
            s: p.held && u > left - 0.08 ? 1.35 : 1, o: { a: p.held ? 1 : 0.35 + reach * 0.5, glow: p.held ? (late ? 0.5 + 0.5 * Math.sin(t * 22) : 0.3) : 0.04 + 0.05 * Math.sin(t * 3 + i) },
          }));
          if (p.held) for (let i = 0; i < p.held.eyelets.length; i++) {
            const q = p.held.eyeletPos(i), j = late ? Math.sin(t * 40 + i * 2) * 0.09 : 0;
            g.part('twin/tack', q.x - g.x, q.y - g.y, p.held.ang + j, 0.95, 0.95 + (late ? Math.sin(t * 31 + i) * 0.08 : 0));
          }
        }
      },
    },
    {
      kind: 'seams', recipes: {},
      draw: (g, _h, t, w) => {
        for (const q of state(w)?.seams ?? []) {
          const k = clamp01(q.t / q.dur), b = q.from, dx = q.x - b.x, dy = q.y - b.y;
          chain(g, 'seam/stitch', b.x, b.y, q.x, q.y, 15, (u) => ({ skip: u < k * 1.12 || u > k * 1.12 + 0.55, o: { a: 0.9 } }));
          chain(g, 'seam/pop', b.x, b.y, q.x, q.y, 16, (u) => ({ skip: u > k * 1.12, dy: Math.sin(u * 40) * 1.5, s: 0.7 + 0.5 * Math.exp(-((u - k * 1.12) ** 2) * 60) }));
          // and where it is going, the cloth has begun to fidget
          for (let i = 0; i < 3; i++) {
            const u = (i - 1) * EYELET_GAP;
            g.part('seam/pop', q.x + Math.cos(q.ang) * u - g.x, q.y + Math.sin(q.ang) * u - g.y + Math.sin(t * 37 + i * 2) * 1.6 * k, q.ang, 0.6 + k * 1.6, 0.5 + k * 0.9, { a: smoothstep(0.1, 0.6, k) });
          }
          void dx;
          void dy;
        }
      },
    },
    {
      kind: 'crawl', recipes: {},
      draw: (g, _h, t, w) => {
        for (const q of w.tears) {
          if (!q.open || q.gape < 0.2 || (q.dead && q.gape < 0.35)) continue;
          const held = q.eyelets.some((e) => e === 1), n = Math.max(4, Math.round(q.len / 34)), pace = held || q.mending ? 21 : 7.5;
          for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
            const u = ((i + 0.5) / n - 0.5) * q.len * 0.9, e = clamp01(1 - Math.abs((u * 2) / q.len) ** 2.2), h = (25 * Math.sqrt(e) + 7) * Math.max(0.3, q.gape), ph = t * pace + i * 1.7 + (sd > 0 ? 2.4 : 0), k = held ? 0.09 : 0.36;
            const x = q.x + q.dx * u - q.dy * h * sd, y = q.y + q.dy * u + q.dx * h * sd, out = Math.atan2(q.dx * sd, -q.dy * sd);
            g.part('crawl/leg', x - g.x, y - g.y, out + Math.sin(ph) * k, 0.8 + Math.cos(ph) * k * 0.4, (i % 2 ? 1 : -1) * 0.85, { a: clamp01((q.gape - 0.15) * 3) });
          }
        }
      },
    },
    {
      kind: 'broom', recipes: {},
      draw: (g, _h, t, w) => {
        const b = state(w)?.broom;
        if (!b?.on) return;
        const k = b.phase === 0 ? smoothstep(0, 0.7, b.t) : b.phase === 2 ? 1 - smoothstep(0.1, 0.6, b.t) : 1, c = Math.cos(b.ang), s = Math.sin(b.ang), lean = b.phase === 0 ? -34 * (1 - k) - Math.sin(b.t * 9) * 3 : 0, lift = (1 - k) * 60;
        const x = b.x + c * lean, y = b.y + s * lean - lift, o = { a: clamp01(k * 1.6) }, n = 5;
        for (let i = 0; i < n; i++) {
          const v = (i - (n - 1) / 2) * 60, bend = Math.sin(b.t * 12 + i) * 0.02;
          g.b.shadow('blob', b.x - s * v + c * 6, b.y + c * v + s * 6 + 10, { sx: 2.4, sy: 2 }, 0.3 * k, 2);
          void bend;
        }
        g.part('broom/pole', x - g.x - c * 4, y - g.y - s * 4 - 6, b.ang, 1, 1, o);
        for (let i = 0; i < n; i++) {
          const v = (i - (n - 1) / 2) * 60;
          g.part('broom/seg', x - s * v - g.x, y + c * v - g.y, b.ang, 1 + (b.phase === 1 ? Math.sin(b.t * 6.2 - 1) * 0.07 : 0), 1.005, o);
        }
      },
    },
    { kind: 'shards', recipes: {}, draw: (g, h) => g.part('china/shards', 0, 0, h.data * 2.1, 1, 1, { a: clamp01((h.dur - h.t) / 1.2) }) },
    {
      kind: 'echo', recipes: {},
      draw: (g, h) => {
        for (let j = 0; j < 3; j++) {
          const u = clamp01((h.t - j * 0.16) / 1.05), r = 24 + 300 * (1 - (1 - u) ** 2), n = Math.round(r / 11);
          if (u <= 0 || u >= 1) continue;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + j * 0.4;
            g.part('echo/dash', Math.cos(a) * r, Math.sin(a) * r, a + Math.PI / 2, 1, 1, { a: (1 - u) * 0.75, glow: 0.25, r: 1, g: 0.95, b: 0.82 });
          }
        }
      },
    },
    {
      kind: 'glass', recipes: {},
      draw: (g, _h, t, w) => {
        const q = state(w)?.glass, p = w.player;
        if (!q) return;
        if (q.ax === 'x') {
          for (let y = w.arena.y0 + 12; y < w.arena.y0 + w.arena.h; y += 21) if (w.arena.inside(0, y)) {
            const f = Math.sin(t * 1.7 - y * 0.03) ** 8;
            g.part('glass/lozenge', -g.x, y - g.y, 0, 0.9, 0.9, { a: 0.85, glow: 0.12 + f * 0.7 });
          }
        } else g.part('glass/frame', -g.x, -g.y, Math.sin(t * 0.5) * 0.08);
        // Pocket, the wrong way round.
        const turn = q.ax === 'turn', mx = (a: number): number => (turn ? a + Math.PI : Math.PI - a);
        Object.assign(pose, { x: q.x, y: q.y - 4, aim: mx(p.aim), t, run: p.moving && p.state === 'free' ? 1 : 0, walk: p.walk, lunge: p.state === 'lunge' ? 1 : 0, lungeAng: mx(Math.atan2(p.ldy, p.ldx)), pull: Math.exp(-p.pullT * 6), hurt: Math.max(0, 1 - p.hurtT * 3), dead: 0, lean: -clamp(p.vx / 252, -1, 1) * 0.12, land: 0, scale: 0.98 });
        if (p.state === 'dead') return;
        g.b.shadow('blob', q.x + 3, q.y + 21, { sx: 1.05, sy: 1 }, 0.25, 1.6);
        drawDoll(other, g.b, pose, { a: 0.62, fade: 0.75, r: 0.78, g: 0.95, b: 1.12, glow: 0.1 });
      },
    },
  ],
};
void ([] as Tear[]);
void (0 as unknown as Prop);
void ramp;
