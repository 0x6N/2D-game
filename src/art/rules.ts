// How the room rules and the One Pull still lifes look: washing, weather, a very large cat, good china; and Dame Agnes's
// training ground, which is a haberdasher's window with numbers pinned to it.
import { type Emb, Print, Weave } from './emb.ts';
import * as S from './shape.ts';
import { mix, ramp, shade, type Rgb } from '../core/color.ts';
import { TAU, clamp, clamp01, dist, lerp, segDist2, smoothstep } from '../core/math.ts';
import type { ArtPack } from './creatures/types.ts';
import { HOUSEHOLD } from './box.ts';
import type { Recipe } from '../gfx/atlas.ts';
import type { DrawOpts } from '../gfx/batch.ts';
import type { Enemy, Prop, Tear } from '../sim/ents.ts';
import { EYELET_GAP } from '../sim/ents.ts';
import type { World } from '../sim/world.ts';
import { type DollPose, Rig, drawDoll } from '../view/rigs.ts';
import { drawText } from '../view/numbers.ts';
import { hash1 } from '../core/rng.ts';
import { DOT, RULE_STATE, SEE, type RuleState, echoAt } from '../content/rules.ts';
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

// ------------------------------------------------------------------ dot to dot

/** The blue that iron-on patterns are printed in. */
const TRANSFER = 0x7f9fe6 as Rgb;
const LINNET = { back: 0x8a6a4c as Rgb, wing: 0x6b4f3a as Rgb, head: 0x9b8f86 as Rgb, front: 0xc98f7c as Rgb, belly: 0xe9dcc2 as Rgb };
/** Appliqué: whatever is inside, and a cream edge sewn all round it so that it stands off the cloth. */
const cutout = (e: Emb, sh: S.Shape, c: Rgb, o: { puff?: number; print?: Print; c2?: Rgb; scale?: number; angle?: number } = {}): void => {
  e.satinPath(sh, 5.2, 0xf6efdf, { w: 1.7, closed: true, shadow: 0.7, slant: 0.1 });
  e.fabric(sh, { color: c, weave: Weave.Felt, puff: o.puff ?? 9, lift: 1.05, shadow: 0.4, pitch: 2, ...(o.print === undefined ? {} : { print: o.print, color2: o.c2 ?? c, scale: o.scale ?? 10, angle: o.angle ?? 0 }) });
};
const joinTheDots: Record<string, Recipe> = {
  'dot/leaves': (e) => {
    for (const [a, l, c] of [[0.62, 17, 0x7ba35c], [2.5, 16, 0x6b934f], [1.55, 13, 0x86ad66]] as const) {
      e.satin(S.leaf(0, 3, l, 7, a), (_x, _y, r) => shade(c, (r - 0.5) * 0.08), a + 0.5, { w: 1.5, gloss: 0.5, shadow: 0.5 });
      e.line(0, 3, Math.cos(a) * l * 0.8, 3 + Math.sin(a) * l * 0.8, shade(c, -0.12), { w: 1, shadow: 0.1 });
    }
  },
  // Lazy daisy: a loop for every petal, held down at the tip.
  'dot/daisy': (e) => {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + 0.1, c = Math.cos(a), n = Math.sin(a), f = S.leaf(c * 3.6, n * 3.6, 12.6, 7.4, a, 0.64);
      e.satin(f, (x, y, r) => mix(0xfffef8, 0xc6cbdd, clamp01((x + y) / 34 + 0.25 + (r - 0.5) * 0.2)), a + Math.PI / 2, { w: 1.5, gloss: 0.7, shadow: 0.6 });
      e.line(c * 15.6, n * 15.6, c * 18, n * 18, 0xf2efe6, { w: 1.5, shadow: 0.4 });
    }
    e.satin(S.ellipse(0, 0, 5.4, 5.2), (x, y) => mix(0xffd45e, 0xc77f1f, clamp01((x + y) / 12 + 0.4)), 0.7, { w: 1.4, gloss: 0.6, shadow: 0.7 });
    for (let i = 0; i < 9; i++) e.knot(Math.cos(i * 2.4) * Math.sqrt(i) * 1.6, Math.sin(i * 2.4) * Math.sqrt(i) * 1.55, 1.25, i % 3 ? 0xf6b93a : 0xffe08a, { shadow: 0.3 });
  },
  'dot/link': (e) => void e.chain(S.pts(-13, 0, 13, 0), 0xffffff, 4.6, { w: 1.5, shadow: 0.35, gloss: 0.5 }),
  // What was printed on the cloth before anybody started.
  'hint/eye': (e) => {
    e.back(S.ellipse(0, 0, 6, 6, 0, 18), 0xffffff, { w: 1.6, len: 3, closed: true, shadow: 0 });
    e.knot(0.6, 0, 2.2, 0xffffff, { shadow: 0 });
  },
  'hint/smile': (e) => {
    for (const x of [-11, 11]) e.knot(x, -7, 2.7, 0xffffff, { shadow: 0 });
    e.back(S.curve(S.pts(-12, 5, -5, 11, 5, 11, 12, 5)), 0xffffff, { w: 1.8, len: 4, shadow: 0 });
  },
  'hint/bubbles': (e) => {
    for (const [x, y, r] of [[0, 0, 5], [12, -13, 3.6], [6, -26, 6.4]] as const) e.back(S.ellipse(x, y, r, r, 0, 16), 0xffffff, { w: 1.5, len: 2.8, closed: true, shadow: 0 });
  },
  'hint/gill': (e) => {
    for (const x of [0, -8]) e.run(S.curve(S.pts(x, -15, x - 6, 0, x, 15)), 0xffffff, { w: 1.7, len: 5, gap: 3, shadow: 0 });
  },
  'hint/tongue': (e) => {
    e.back(S.curve(S.pts(0, 0, 9, 1, 17, -2)), 0xffffff, { w: 1.7, len: 4, shadow: 0 });
    e.line(17, -2, 24, -8, 0xffffff, { w: 1.6, shadow: 0 });
    e.line(17, -2, 25, 1, 0xffffff, { w: 1.6, shadow: 0 });
  },
  'hint/wing': (e) => {
    for (const [a, l] of [[0, 1], [0.16, 0.8], [0.32, 0.6]] as const) e.run(S.xf(S.curve(S.pts(20, -14, 4, 12, -22, 20, -48, 10)), { rot: -a, s: l }), 0xffffff, { w: 1.7, len: 6, gap: 3.4, shadow: 0 });
  },
  'hint/feet': (e) => {
    for (const x of [-7, 7]) {
      e.back(S.pts(x, 0, x - 1, 17), 0xffffff, { w: 1.6, len: 4, shadow: 0 });
      for (const q of [-7, 0, 7]) e.line(x - 1, 17, x + q, 23, 0xffffff, { w: 1.5, shadow: 0 });
    }
  },
  // And who it turned out to be. They all face right.
  'friend/star': (e) => {
    cutout(e, S.star(0, 0, 43, 21, 5), 0xf3bd45, { puff: 14 });
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i / 5) * TAU;
      e.line(Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(a) * 34, Math.sin(a) * 34, 0xffe7a3, { w: 1.7, shadow: 0.1 });
    }
    for (const x of [-7.5, 7.5]) e.bead(x, -4, 2.8, 0x3a2438);
    e.stem(S.curve(S.pts(-7, 5, -2.6, 9, 2.6, 9, 7, 5)), 0x8c4a2a, { w: 1.9 });
    for (const x of [-13, 13]) e.satin(S.ellipse(x, 3, 3.4, 2.3), 0xf08a66, 0, { w: 1.1, shadow: 0 });
  },
  'friend/fish': (e) => {
    cutout(e, S.blob(S.pts(45, 1, 30, -15, 4, -24, -22, -13, -37, -3, -37, 4, -22, 14, 4, 23, 30, 15), 7), 0x3f92a0, { puff: 13 });
    for (let j = 0; j < 4; j++) for (let i = -2; i <= 2; i++) {
      const x = -24 + j * 11 + (i & 1) * 5, y = i * 7.4;
      if ((x / 40) ** 2 + (y / 21) ** 2 < 0.72) e.stem(S.arc(x, y, 5.4, 4.6, -1.5, 1.5, 7), i % 2 ? 0x9fd6cf : 0x6fb9bb, { w: 1.5, shadow: 0.15 });
    }
    e.satin(S.leaf(2, -19, 26, 15, -2.6, 0.4), (x) => mix(0xf2a65a, 0xd97e4a, clamp01((x + 22) / 26)), 0.9, { w: 1.6, gloss: 0.8, shadow: 0.6 });
    e.satin(S.leaf(6, 6, 20, 11, 2.4, 0.4), 0xf2a65a, 0.5, { w: 1.5, gloss: 0.8, shadow: 0.7 });
    e.stem(S.arc(25, 0, 7, 15, 2, 4.28, 10), 0x2c6b7a, { w: 2, shadow: 0.2 });
    e.fabric(S.ellipse(32, -4.6, 5.4, 5.4), { color: 0xfdf9ee, weave: Weave.Silk, puff: 5, lift: 1.1, gloss: 1, shadow: 0.4 });
    e.bead(33.4, -4.4, 2.9, 0x2a2036);
    e.stem(S.curve(S.pts(44, 4, 38, 7, 35, 6)), 0x2c6b7a, { w: 1.6, shadow: 0.1 });
  },
  'friend/fishtail': (e) => {
    const sh = S.blob(S.pts(4, 0, -8, -7, -25, -20, -20, 0, -25, 20, -8, 7), 5);
    e.satinPath(sh, 4.6, 0xf6efdf, { w: 1.6, closed: true, shadow: 0.7, slant: 0.1 });
    e.satin(sh, (x, _y, r) => shade(mix(0xf2a65a, 0xd97e4a, clamp01(-x / 26)), (r - 0.5) * 0.08), 0.1, { w: 1.7, gloss: 0.8, shadow: 0.2 });
  },
  'friend/snakehead': (e) => {
    e.stem(S.curve(S.pts(22, 0, 30, 1, 35, -2)), 0xd5748a, { w: 1.7 });
    e.line(35, -2, 41, -7, 0xd5748a, { w: 1.5 });
    e.line(35, -2, 42, 1, 0xd5748a, { w: 1.5 });
    cutout(e, S.blob(S.pts(25, 0, 17, -11, 2, -13.5, -12, -9, -13, 0, -12, 9, 2, 13.5, 17, 11), 6), 0x7fa75c, { puff: 10 });
    e.back(S.curve(S.pts(-10, 0, 2, -5, 10, 0, 2, 5, -10, 0)), 0x4d6f3c, { w: 1.9, len: 5 });
    for (const y of [-8, 8]) {
      e.fabric(S.ellipse(10, y, 4.4, 4.2), { color: 0xfdf9ee, weave: Weave.Silk, puff: 4, lift: 1.1, gloss: 1, shadow: 0.4 });
      e.bead(11.4, y, 2.4, 0x2a2036);
    }
  },
  'friend/snakeseg': (e) => {
    e.satinPath(S.pts(-11, -10.5, 11, -10.5), 4, 0xf6efdf, { w: 1.6, shadow: 0.5 });
    e.satinPath(S.pts(-11, 10.5, 11, 10.5), 4, 0xf6efdf, { w: 1.6, shadow: 0.5 });
    e.fabric(S.rect(-11.5, -9.4, 23, 18.8, 5), { color: 0x7fa75c, weave: Weave.Felt, puff: 9, lift: 1.05, shadow: 0.3, pitch: 2 });
    e.stem(S.pts(-11, 5, 0, -5, 11, 5), 0x4d6f3c, { w: 3, shadow: 0.2 });
    for (const x of [-7, 7]) e.knot(x, -6, 1.5, 0xf3d27a);
  },
  'friend/snaketip': (e) => {
    e.satinPath(S.pts(12, 0, -8, 0, -24, 1), (t) => 15 - t * 13, (_x, _y, r) => shade(0x7fa75c, (r - 0.5) * 0.08), { w: 1.8 });
    e.bead(-25, 1, 3, 0xf3d27a);
  },
  'friend/bird': (e) => {
    const tail = S.pts(-24, -2, -54, -9, -57, -1, -52, 5, -24, 9);
    e.satinPath(tail, 4, 0xf6efdf, { w: 1.6, closed: true, shadow: 0.6 });
    e.satin(tail, (_x, y, r) => shade(LINNET.wing, y * 0.006 + (r - 0.5) * 0.06), 0.12, { w: 1.8 });
    cutout(e, S.blob(S.pts(33, -13, 24, -21, 10, -20, 0, -15, -18, -10, -30, 0, -20, 13, 0, 19, 18, 15, 29, 2), 6), LINNET.back, { puff: 14 });
    e.satin(S.blob(S.pts(27, 1, 20, -4, 8, -1, -4, 12, 2, 17.5, 16, 14), 5), (_x, y, r) => shade(mix(LINNET.front, LINNET.belly, clamp01((y + 2) / 20)), (r - 0.5) * 0.06), 0.5, { w: 1.7, gloss: 0.5, shadow: 0.1 });
    e.satin(S.blob(S.pts(31, -13, 23, -19.5, 12, -18, 8, -9, 18, -5, 29, -7), 5), (_x, _y, r) => shade(LINNET.head, (r - 0.5) * 0.08), 0.3, { w: 1.7, shadow: 0.1 });
    e.satin(S.blob(S.pts(22, -19.4, 28, -17, 24, -13.6, 18, -16)), LINNET.front, 0.2, { w: 1.4, shadow: 0.1 });
    e.satin(S.pts(31, -13, 42, -8.6, 30, -7), 0xdaa24a, 0.2, { w: 1.4, gloss: 0.8 });
    e.bead(23.4, -11, 2.6, 0x2a2036);
  },
  // Pivot at the shoulder.
  'friend/wing': (e) => {
    const w = S.blob(S.pts(8, 0, 2, -9, -14, -24, -36, -34, -34, -20, -24, -4, -8, 5), 6);
    e.satinPath(w, 4, 0xf6efdf, { w: 1.6, closed: true, shadow: 0.6 });
    e.satin(w, (x, y, r) => shade(mix(LINNET.back, LINNET.wing, clamp01((-x - y) / 60)), (r - 0.5) * 0.08), 0.75, { w: 1.8 });
    for (const [x, y] of [[-30, -28], [-28, -18], [-20, -7]] as const) e.line(-3, -4, x, y, LINNET.belly, { w: 1.3, shadow: 0.1 });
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
  // Three long lazy stitches that get away from each other, and a curl at the end of the middle one.
  'wind/streak': (e) => {
    const w = { w: 3.2, len: 16, gap: 5, gloss: 0.4, shadow: 0.35 };
    e.run(S.curve(S.pts(-92, 3, -40, -5, 14, 2, 66, -4)), 0xffffff, w);
    e.back(S.curve(S.pts(66, -4, 82, -8, 87, -20, 77, -27, 67, -20, 71, -12)), 0xffffff, { w: 3, len: 6, shadow: 0.35, gloss: 0.4 });
    e.run(S.curve(S.pts(-62, 17, -20, 11, 22, 17, 58, 12)), 0xffffff, { ...w, w: 2.6 });
    e.run(S.curve(S.pts(-50, -13, -14, -19, 20, -13)), 0xffffff, { ...w, w: 2.4 });
  },
  'wind/leaf': (e) => {
    e.satin(S.leaf(-9, 0, 18, 9, 0), (_x, y, r) => shade(0xb7a96a, y * 0.01 + (r - 0.5) * 0.1), 0.6, { w: 1.5, gloss: 0.5, shadow: 0.6 });
    e.line(-12, 0, 8, 0, 0x7c6f3e, { w: 1.2 });
  },
  'wind/fluff': (e) => {
    for (let i = 0; i < 12; i++) e.line(0, 0, Math.cos(i * 0.53) * 8, Math.sin(i * 0.53) * 7, mix(0xf4efe2, 0xb9b2c6, (i % 4) / 4), { w: 1.7, shadow: 0.3 });
  },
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
    const c = (_x: number, y: number, r: number): Rgb => mix(0xfaf1dc, 0xa796b4, clamp01((y + 16) / 36 + (r - 0.5) * 0.3));
    e.stem(S.curve(S.pts(-4, 2, 6, -11, 17, -16, 25, -6, 28, 9)), c, { w: 3.7, len: 6, shadow: 0.7 });
    e.knot(16.6, -15.4, 2.9, 0xfaf1dc);
    for (const [x, y] of [[35, 11], [31, 15], [25, 15]] as const) e.line(28, 8, x, y, 0xfaf1dc, { w: 2.1, shadow: 0.5 });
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
    const blue = 0x2f56a0 as Rgb, pale = 0x7da0d8 as Rgb, n = { w: 1.2, shadow: 0.08, gloss: 1 };
    // A scalloped edge, a broad blue border with white in it, and then the picture, which is the point of a plate.
    e.fabric(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * TAU, r = 1 + 0.035 * Math.cos(a * 12); return [Math.cos(a) * 25 * r, Math.sin(a) * 21 * r]; }).flat(), { color: 0xfaf8f1, weave: Weave.Silk, puff: 5, lift: 1.15, gloss: 0.9, shadow: 1, pitch: 6 });
    e.satinPath(S.ellipse(0, 0, 20.4, 16.8, 0, 40), 5.4, (x, y, r) => shade(blue, (r - 0.5) * 0.05 - (x + y) * 0.002), { w: 1.7, closed: true, gloss: 1, shadow: 0.05 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.26;
      e.knot(Math.cos(a) * 20.4, Math.sin(a) * 16.8, 1.55, 0xfaf8f1, { shadow: 0 });
    }
    e.fabric(S.ellipse(0, 0.6, 16.4, 13.2, 0, 32), { color: 0xffffff, weave: Weave.Silk, puff: 6, lift: -0.8, gloss: 0.9, shadow: 0, pitch: 7 });
    if (k === 0) {
      // a bird, plainly pleased
      e.satin(S.blob(S.pts(-7, 2, -3, -5, 4, -6, 8, -2, 3, 4.6, -4, 6)), blue, 0.5, n);
      e.satin(S.leaf(-4, 0, 13, 5.6, 2.75), pale, 2.4, n);
      e.line(8, -3, 12, -2, blue, n);
      e.knot(4.6, -3, 1, 0xffffff, { shadow: 0 });
      e.stem(S.curve(S.pts(-11, 8.6, 0, 6.6, 11, 9)), blue, n);
      e.satin(S.leaf(6, 8, 5, 3, -0.6), pale, 0, n);
    } else if (k === 1) {
      for (const a of [0.4, 2.5, 4.4]) e.satin(S.leaf(Math.cos(a) * 6, Math.sin(a) * 5, 7.4, 4, a), pale, a, n);
      e.flower(0, 0, 8.6, blue, 0xe9b44c, 7, n);
    } else {
      // the willow, the house, and two people who have been running for a long time
      e.satin(S.pts(-10, 7, -10, 0, -5.4, -5.6, -0.6, 0, -0.6, 7), blue, 0, n);
      e.satin(S.pts(-6.6, 7, -6.6, 2.4, -4, 2.4, -4, 7), 0xffffff, 0, { w: 1, shadow: 0 });
      e.stem(S.curve(S.pts(6, 8, 5.4, 1, 7, -7)), blue, { ...n, w: 1.7 });
      for (const [x, y] of [[3, -5], [7, -8], [11, -4], [2.4, -0.6], [10.6, 1]] as const) e.stem(S.curve(S.pts(x, y, x + 1, y + 3, x + 0.2, y + 6.4)), pale, n);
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

/** Between one tuft of the dark and the next. */
const TUFT = 54;
/** Black satin, worked thick in the middle and let run out at the edges, so that each piece lies into the next. */
const tuft = (e: Emb): void => {
  const full = TUFT * 0.38, run = TUFT * 0.5;
  for (let y = -full - run; y <= full + run; y += 1.55) {
    if (e.rnd() > clamp01((full + run - Math.abs(y)) / run)) continue;
    const a = -full - run * e.rnd(), b = full + run * e.rnd(), m = lerp(a, b, 0.35 + e.rnd() * 0.3);
    e.line(a, y, m, y + (e.rnd() - 0.5), 0xffffff, { w: 2.5, shadow: 0 });
    e.line(m - 1, y, b, y + (e.rnd() - 0.5), 0xffffff, { w: 2.5, shadow: 0 });
  }
};
const night: Record<string, Recipe> = {
  'dark/plain': (e) => void e.fabric(S.rect(-TUFT / 2 - 0.6, -TUFT / 2 - 0.6, TUFT + 1.2, TUFT + 1.2, 0), { color: 0xffffff, weave: Weave.Silk, puff: 0, lift: 0.2, shadow: 0 }),
  'dark/tuft0': tuft,
  'dark/tuft1': tuft,
  'dark/eye': (e) => {
    e.satin(S.blob(S.pts(-4.6, 0.6, -1.6, -3.4, 2.4, -3, 4.6, 0.4, 1.8, 3.2, -2.2, 3)), (x, y) => mix(0xf6f4dc, 0xb9c3a2, clamp01((Math.abs(x) + Math.abs(y)) / 6)), 0.2, { w: 1.3, shadow: 0, gloss: 0.6 });
    e.satin(S.ellipse(0.2, 0, 1.1, 2.3), 0x1b1530, Math.PI / 2, { w: 1, shadow: 0 });
  },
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
const ink = (c: Rgb): { r: number; g: number; b: number } => ({ r: (c >> 16) / 255, g: ((c >> 8) & 255) / 255, b: (c & 255) / 255 });
const other = new Rig();
const pose: DollPose = { x: 0, y: 0, aim: 0, face: 0, run: 0, walk: 0, lunge: 0, lungeAng: 0, land: 0, hurt: 0, pull: 0, dead: 0, t: 0, lean: 0, scale: 1 };

/** Only these, so that a room sews what it needs before the lights go up, and nothing it does not. */
const just = (from: Record<string, Recipe>, ...names: string[]): Record<string, Recipe> => Object.fromEntries(Object.entries(from).filter(([k]) => names.some((n) => k.startsWith(n))));

// ------------------------------------------------------------------ the dark

interface Gloom { cols: number; rows: number; x0: number; y0: number; on: Uint8Array; a: Float32Array; t: number }
const GLOOM = new WeakMap<World, Gloom>();
/** Something that gives light: along a line, full out to r0, gone by r1. */
type Lit = [x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, k: number];
const MURK = 0.86;

/** How dark every piece of it ought to be just now, and a little nearer to it than last time. Light comes at once and leaves slowly. */
const gather = (w: World, t: number): Gloom => {
  const A = w.arena;
  let q = GLOOM.get(w);
  if (!q) {
    const x0 = A.x0 - TUFT * 1.5, y0 = A.y0 - TUFT * 1.5, cols = Math.ceil(A.w / TUFT) + 4, rows = Math.ceil(A.h / TUFT) + 4;
    q = { cols, rows, x0, y0, on: new Uint8Array(cols * rows), a: new Float32Array(cols * rows), t };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = x0 + i * TUFT, y = y0 + j * TUFT, m = TUFT;
      if ([[0, 0], [m, 0], [-m, 0], [0, m], [0, -m], [m, m], [-m, m], [m, -m], [-m, -m]].some(([u, v]) => A.inside(x + u!, y + v!))) q.on[j * cols + i] = 1;
    }
    GLOOM.set(w, q);
  }
  const dt = clamp(t - q.t, 0, 0.1), p = w.player, st = state(w), dark = Number(w.n['dark'] ?? 0), lit: Lit[] = [];
  q.t = t;
  const at = (x: number, y: number, r0: number, r1: number, k: number): void => void lit.push([x, y, x, y, r0, r1, k]);
  at(p.x, p.y, SEE * 0.74, SEE * 1.95, 1);
  if (st?.lamp) at(st.lamp.x, st.lamp.y, 130, 420, 1);
  for (const z of w.tears) if (!z.dead && z.gape > 0.05) lit.push([z.x - z.dx * z.len * 0.4, z.y - z.dy * z.len * 0.4, z.x + z.dx * z.len * 0.4, z.y + z.dy * z.len * 0.4, 26, 104, 0.85 * Math.min(1, z.gape * 2)]);
  // Whatever is about to hurt shows up as plainly as it would in daylight.
  for (const c of w.chalks) {
    if (c.kind === 'line') lit.push([c.x, c.y, c.x2, c.y2, c.w / 2 + 14, c.w / 2 + 74, 1]);
    else if (c.kind === 'circle') at(c.x, c.y, c.r + 12, c.r + 76, 1);
    else lit.push([c.x, c.y, c.x + Math.cos(c.ang) * c.r, c.y + Math.sin(c.ang) * c.r, c.r * Math.min(1, Math.tan(Math.min(1.2, c.half))) * 0.7, c.r * 0.7 + 70, 1]);
  }
  for (const h of w.hazards) if (!h.dead && h.dmg > 0) lit.push([h.x, h.y, h.x2, h.y2, h.r + 12, h.r + 70, 0.95]);
  for (const z of w.shots) if (!z.strung && !z.dead) at(z.x, z.y, 20, 88, 0.9);
  for (const z of w.thread.strokes) lit.push([z.x0, z.y0, z.x1, z.y1, 8, 66, 0.5]);
  for (const c of w.cinches) at(c.ax, c.ay, 60, 210, 0.95);
  const rings = w.hazards.filter((h) => h.kind === 'echo' && !h.dead).map((h) => ({ x: h.x, y: h.y, r: echoAt(h.t), k: 1 - smoothstep(1.15, 1.7, h.t) }));
  const down = w.t < 1.6 ? 13 : 1.9;
  for (let j = 0; j < q.rows; j++) for (let i = 0; i < q.cols; i++) {
    const o = j * q.cols + i;
    if (!q.on[o]) continue;
    const x = q.x0 + i * TUFT, y = q.y0 + j * TUFT;
    let left = dark > 0 ? 1 : 0;
    if (left) for (const [ax, ay, bx, by, r0, r1, k] of lit) {
      const d2 = segDist2(x, y, ax, ay, bx, by);
      if (d2 < r1 * r1) left *= 1 - k * (1 - smoothstep(r0, r1, Math.sqrt(d2)));
    }
    if (left > 0.02) for (const z of rings) left *= 1 - z.k * (1 - smoothstep(20, 96, Math.abs(dist(x, y, z.x, z.y) - z.r)));
    const goal = dark * MURK * left;
    q.a[o]! += (goal - q.a[o]!) * (1 - Math.exp(-dt * (goal < q.a[o]! ? 16 : down)));
  }
  return q;
};
/** 0 in the light .. 1 in the thick of it. */
const murk = (q: Gloom, x: number, y: number): number => {
  const i = Math.round((x - q.x0) / TUFT), j = Math.round((y - q.y0) / TUFT);
  return i < 0 || j < 0 || i >= q.cols || j >= q.rows ? 0 : q.a[j * q.cols + i]! / MURK;
};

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
  ],
  props: [
    { id: 'mushroom', recipes: { 'prop/mushroom': bones.mushroom }, draw: (g, p, t) => g.part('prop/mushroom', 0, 0, 0.16 + Math.sin(p.wobble * 16) * p.wobble * 0.2 + (p.yank > 0 ? t * 9 : 0)) },
    { id: 'bobbin', recipes: { 'prop/bobbin': bones.bobbin }, draw: (g, p, t) => g.part('prop/bobbin', 0, 0, Math.sin(p.wobble * 16) * p.wobble * 0.2 + (p.yank > 0 ? t * 11 : 0)) },
    { id: 'shuttlecock', recipes: { 'prop/shuttlecock': bones.shuttlecock }, draw: (g, p, t) => g.part('prop/shuttlecock', 0, 0, 0.36 + Math.sin(p.wobble * 16) * p.wobble * 0.25 + (p.yank > 0 ? t * 13 : 0)) },
    { id: 'hatpin', recipes: { 'prop/hatpin': bones.hatpin }, shadow: 0.8, draw: (g, p) => g.part('prop/hatpin', 0, 0, 0.07 * ((p.id % 3) - 1) + Math.sin(p.wobble * 30) * p.wobble * 0.12) },
    {
      id: 'daisy', recipes: joinTheDots, shadow: 0.75,
      draw: (g, p, t, w) => {
        const d = state(w)?.dots, i = d ? d.daisies.indexOf(p) : -1, up = clamp01(p.age / 0.4), pop = up < 1 ? 1 - Math.cos(up * 4.4) * (1 - up) * 1.3 - (1 - up) * (1 - up) * 0.4 : 1;
        if (!d || i < 0 || p.strung || p.yank > 0) {
          g.part('dot/daisy', 0, 0, p.yank > 0 ? t * 10 : Math.sin(t * 3 + p.id) * 0.2, 0.92, 0.92, { glow: 0.18 });
          return;
        }
        const due = d.phase === 'open' && i === d.next, k = Math.max(0.01, pop) * (due ? 1.12 + Math.sin(t * 6) * 0.07 : 0.86), sway = Math.sin(t * 1.6 + i) * 0.09 + p.wobble * Math.sin(t * 20) * 0.2;
        g.part('dot/leaves', 0, 2, 0, Math.min(1, k), Math.min(1, k));
        g.part('dot/daisy', 0, -2, sway + (due ? t * 0.5 : 0), k, k, { glow: due ? 0.3 + 0.12 * Math.sin(t * 6) : 0, ...(due ? {} : { r: 0.84, g: 0.87, b: 1 }) });
        if (up > 0.6) drawText(g.b, String(i + 1), g.x + 27, g.y - 14 - (due ? Math.abs(Math.sin(t * 3)) * 4 : 0), due ? 1 : 0.74, due ? 0xffd86a : 0xc9d8ff, 1, 0.05, due ? 0.5 : 0.12);
      },
    },
    {
      id: 'friend', recipes: {}, shadow: 0,
      draw: (g, _p, t, w) => {
        const f = state(w)?.dots?.friend;
        if (!f) return;
        const out = f.phase === 'rise' ? f.t / 0.6 : 1, k = out < 1 ? 0.3 + 0.7 * out + Math.sin(out * Math.PI) * 0.45 : 1, hop = f.phase === 'rise' ? Math.sin(out * Math.PI) * 40 : f.phase === 'sew' ? 4 : 10 + Math.abs(Math.sin(t * 9)) * 8, c = Math.cos(f.ang), left = c < 0 ? -1 : 1, o: DrawOpts = { a: f.a * clamp01(out * 2.5), glow: 0.16 }, y = -hop;
        g.b.shadow('blob', g.x + 6, g.y + 8, { sx: 2.3 * k, sy: 1.5 * k }, 0.34 * f.a, 1.8);
        g.flip = 1;
        if (f.pic === 'star') {
          g.part('friend/star', 0, y, f.phase === 'rise' ? out * TAU : Math.sin(t * 5) * 0.2 + (f.phase === 'go' ? t * 5 : 0), k, k, { ...o, glow: 0.4 });
        } else if (f.pic === 'fish') {
          const wag = Math.sin(t * 15) * 0.42, n = Math.sin(f.ang) * left * 0.8, X = (u: number, v: number): [number, number] => [(u * Math.cos(n) - v * Math.sin(n)) * left * k, y + (u * Math.sin(n) + v * Math.cos(n)) * k], [ax, ay] = X(-35, 0), [bx, by] = X(0, 0);
          g.part('friend/fishtail', ax, ay, (n + wag) * left, k * left * (1 - Math.abs(wag) * 0.4), k, o);
          g.part('friend/fish', bx, by, (n - wag * 0.14) * left, k * left, k, o);
        } else if (f.pic === 'bird') {
          const n = Math.sin(f.ang) * left * 0.55, fl = Math.sin(t * 24);
          g.part('friend/wing', 4 * left, y - 6, (n + 0.2 - fl * 0.7) * left, k * left * 0.9, k * (0.55 + fl * 0.45), { ...o, r: 0.8, g: 0.8, b: 0.84 });
          g.part('friend/bird', 0, y, n * left, k * left, k, o);
          g.part('friend/wing', -1 * left, y - 2, (n - 0.1 - fl * 0.75) * left, k * left, k * (0.6 + fl * 0.5), o);
        } else {
          // Everybody after the head goes exactly where the head has been.
          const T = f.trail, at = (back: number): [number, number, number] => {
            let need = back, x = f.x, yy = f.y;
            for (let i = 0; i + 1 < T.length; i += 2) {
              const l = dist(x, yy, T[i]!, T[i + 1]!);
              if (l >= need && l > 0) return [lerp(x, T[i]!, need / l), lerp(yy, T[i + 1]!, need / l), Math.atan2(yy - T[i + 1]!, x - T[i]!)];
              need -= l;
              x = T[i]!;
              yy = T[i + 1]!;
            }
            return [x - c * need, yy - Math.sin(f.ang) * need, f.ang];
          };
          for (let i = 7; i >= 0; i--) {
            const [x, yy, a] = at(24 + i * 19), wv = Math.sin(t * 13 - i * 0.9) * 7, nx = -Math.sin(a), ny = Math.cos(a), q = k * (1 - i * 0.045);
            g.part(i === 7 ? 'friend/snaketip' : 'friend/snakeseg', x + nx * wv - g.x, yy + ny * wv - g.y - 5, a + Math.cos(t * 13 - i * 0.9) * 0.3, q, q, o);
          }
          g.part('friend/snakehead', 0, -7, f.ang + Math.sin(t * 13) * 0.16, k * 1.05, k * 1.05, o);
        }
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
    { id: 'china', recipes: just(housework, 'china/'), shadow: 1.05, draw: (g, p, t) => g.part(`china/plate${p.n['look'] ?? 0}`, 0, -3 - (p.wobble > 0 ? Math.abs(Math.sin(p.wobble * 20)) * 3 : 0), Math.sin(p.wobble * 26) * p.wobble * 0.2 + (p.yank > 0 ? t * 14 : (p.id % 7) * 0.1 - 0.3)) },
    {
      id: 'trouble-lamp', recipes: just(night, 'lamp/'), shadow: 0, light: [330, 0xffce86, 1.5],
      draw: (g, p, t) => {
        const sway = clamp((p.x - p.px) * 0.35, -0.3, 0.3) + Math.sin(t * 1.3) * 0.05;
        for (let i = 0; i < 9; i++) g.part('lamp/cord', Math.sin(sway) * -(27 + i * 58), -66 - 25 - i * 58, -sway * 0.8);
        g.part('lamp/bulb', 0, -66, -sway, 1, 1, { glow: 1.5 + Math.sin(t * 31) * 0.06 });
        g.part('lamp/cage', 0, -66, -sway);
      },
    },
    {
      id: 'the-dark', recipes: just(night, 'dark/'), shadow: 0,
      draw: (g, _p, t, w) => {
        const q = gather(w, t), b = g.b, at = (i: number, j: number): number => (i < 0 || j < 0 || i >= q.cols || j >= q.rows ? 0 : q.a[j * q.cols + i]!);
        const all = (i: number, j: number, f: (i: number, j: number) => boolean): boolean => {
          for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (!f(i + u, j + v)) return false;
          return true;
        };
        // In the thick of it one plain piece does the work of three tufts lying across each other, which is most of the room.
        const thick = (i: number, j: number): boolean => all(i, j, (u, v) => at(u, v) > MURK * 0.985);
        for (let j = 0; j < q.rows; j++) for (let i = 0; i < q.cols; i++) {
          const a = at(i, j);
          if (a < 0.015) continue;
          if (thick(i, j)) {
            b.shadow('dark/plain', q.x0 + i * TUFT, q.y0 + j * TUFT, {}, 1 - (1 - a) ** 3, 0);
            if (all(i, j, thick)) continue;
          }
          const v = (i * 7 + j * 13) % 4, turn = (i + j) % 2;
          b.shadow(`dark/tuft${v & 1}`, q.x0 + i * TUFT, q.y0 + j * TUFT, { rot: (turn * Math.PI) / 2 + (v > 1 ? Math.PI : 0) + Math.sin(t * 0.7 + i * 2.1 + j) * 0.02 }, a, 4.2);
        }
        // They cannot see her. She can see that.
        const minds = state(w)?.minds;
        if (!minds) return;
        for (const e of w.enemies) {
          if (e.dead || e.hidden || e.yank) continue;
          const k = smoothstep(0.3, 0.72, murk(q, e.x, e.y));
          if (k < 0.03) continue;
          const m = minds.get(e), blink = (t + e.id * 1.37) % 3.7 < 0.13 ? 0.1 : 1, wide = e.strung ? 0.35 : (m?.sure ?? 0) > 0 ? 1.15 : 0.5 + 0.12 * Math.sin(t * 1.7 + e.id), big = clamp(e.r / 13, 1.05, 1.7), gap = 5 * big, y = e.y - (e.def.flying ? 21 : e.r * 0.62), lx = Math.cos(e.face) * 3 * big, ly = Math.sin(e.face) * 1.6;
          for (const sd of [-1, 1]) b.draw('dark/eye', e.x + sd * gap + lx, y + ly, { sx: big * sd, sy: big * Math.max(0.08, wide * blink), a: k, glow: (m?.sure ?? 0) > 0 ? 1.5 : 0.8 });
        }
      },
    },
    {
      id: 'sleeper', recipes: { ...just(HOUSEHOLD, 'cat/head', 'cat/ear', 'cat/iris', 'cat/pupil', 'cat/lid', 'cat/whisk', 'cat/paw', 'cat/back'), ...just(night, 'cat/') }, shadow: 0,
      draw: (g, p, t, w) => {
        const s = state(w)?.sleeper;
        if (!s) return;
        // The number at the end of the needle, whichever it is showing.
        const tl = w.thread.tally, hit = tl && w.strikes(w.thread, tl, w.thread.anchor()), T = hit ? hit.dmg : tl?.total ?? 0, near = clamp01((T / s.limit - 0.7) / 0.3), n = p.n, dt = clamp(t - (n['q'] ?? t), 0, 0.1);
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
      kind: 'dots', recipes: {},
      draw: (g, _h, t, w) => {
        const d = state(w)?.dots;
        if (!d) return;
        const done = d.phase === 'done', fade = done ? clamp01(1.4 - d.t * 1.1) : clamp01(d.t * 2 + (d.phase === 'open' ? 1 : 0)), n = d.pts.length, c = Math.cos(d.rot), q = Math.sin(d.rot);
        // The bits they print for you.
        const hint = (name: string, u: number, v: number, r = 0): void => g.part(name, d.x + (u * d.flip * c - v * q) * DOT - g.x, d.y + (u * d.flip * q + v * c) * DOT - g.y, d.rot + r * d.flip, d.flip, 1, { a: 0.8 * fade, ...ink(done ? 0xfff0c8 : TRANSFER), glow: done ? 0.4 : 0.12 });
        if (d.pic === 'star') hint('hint/smile', 0, 0, -d.rot * d.flip);
        else if (d.pic === 'fish') {
          hint('hint/eye', 0.7, -0.08);
          hint('hint/gill', 0.46, 0);
          hint('hint/bubbles', 1.22, -0.12);
        } else if (d.pic === 'snake') {
          hint('hint/eye', 1.24, -0.32);
          hint('hint/tongue', 1.45, -0.27);
        } else {
          hint('hint/eye', 0.62, -0.34);
          hint('hint/wing', 0.2, -0.16);
          hint('hint/feet', 0.18, 0.42);
        }
        // Joined up so far.
        for (let i = 0; i < (done ? n : d.next - 1); i++) {
          const a = d.pts[i]!, b = d.pts[(i + 1) % n]!;
          if (done && d.pic === 'snake' && i === n - 1) continue;
          chain(g, 'dot/link', a.x, a.y, b.x, b.y, 26, (u) => ({ s: done ? 1 + Math.max(0, Math.sin(d.t * 9 - u * 2 - i)) * 0.3 : 0.9, o: { a: fade * (done ? 1 : 0.9), ...ink(done ? 0xffd76a : 0xfff3d2), glow: done ? 0.7 : 0.15 } }));
        }
        void t;
      },
    },
    {
      kind: 'wind', recipes: {},
      draw: (g, _h, t, w) => {
        const q = state(w)?.wind;
        if (!q || q.k < 0.02) return;
        const c = Math.cos(q.ang), s = Math.sin(q.ang), W = w.arena.w + 460, H = w.arena.h + 400, span = Math.abs(c) * W + Math.abs(s) * H, wide = Math.abs(s) * W + Math.abs(c) * H, blow = q.phase === 'blow', n = Math.round(wide / 62), strength = clamp01(q.k * (blow ? 1.1 : 2.6));
        for (let i = 0; i < n; i++) {
          // Every one keeps to its own lane; the lanes are what tell you where it is going.
          const r1 = hash1(i * 7 + 3), r2 = hash1(i * 13 + 5), sp = (620 + r1 * 420) * (blow ? 1 : 0.42), u = ((t * sp + r2 * span * 3) % span) - span / 2, v = ((i + 0.2 + r1 * 0.6) / n - 0.5) * wide + Math.sin(t * 2.4 + i) * 9;
          g.part('wind/streak', c * u - s * v - g.x, s * u + c * v - g.y - 8, q.ang + Math.sin(t * 2.2 + i) * 0.04, 1 + q.k * 0.75, i % 2 ? 1 : -1, { a: strength * (0.5 + r2 * 0.4), r: 0.99, g: 0.97, b: 0.9, glow: 0.18 });
          if (!blow) continue;
          const m = ((t * sp * 1.5 + r1 * span * 5) % span) - span / 2, z = v + 31 + Math.sin(t * 6 + i * 2) * 20;
          g.part(i % 3 ? 'wind/leaf' : 'wind/fluff', c * m - s * z - g.x, s * m + c * z - g.y - 14 - Math.abs(Math.sin(t * 7 + i)) * 12, t * (7 + r1 * 6) + i, 1, 0.5 + 0.5 * Math.abs(Math.sin(t * 9 + i)), { a: strength });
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
      kind: 'broom', recipes: just(housework, 'broom/'),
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
        // As far as it has got: everybody inside the first ring has heard.
        for (let j = 0; j < 2; j++) {
          const r = echoAt(h.t - j * 0.13), n = Math.round(r / 13), fade = 1 - smoothstep(0.7, 1.5, h.t - j * 0.13);
          if (r < 20 || fade <= 0) continue;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + j * 0.4;
            g.part('echo/dash', Math.cos(a) * r, Math.sin(a) * r, a + Math.PI / 2, 1.15 - j * 0.3, 1, { a: fade * (0.95 - j * 0.45), glow: 0.45, r: 1, g: 0.93, b: 0.76 });
          }
        }
      },
    },
    {
      kind: 'glass', recipes: just(night, 'glass/'),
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
