import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade } from '../../core/color.ts';
import { TAU, angleDiff, clamp01, lerp } from '../../core/math.ts';
import type { ArtPack } from './types.ts';
import type { Rig } from '../../view/rigs.ts';
import { FRAY } from '../fray.ts';
import { FALL, RISE, SOLE, since } from '../../content/bosses/scarecrow.ts';

const straw = (e: Emb, x: number, y: number, a: number, spread: number, n: number, len: number): void => {
  for (let i = 0; i < n; i++) {
    const b = a + (e.rnd() - 0.5) * spread, l = len * (0.55 + e.rnd() * 0.6);
    const x0 = x + (e.rnd() - 0.5) * 7, y0 = y + (e.rnd() - 0.5) * 5;
    e.line(x0, y0, x0 + Math.cos(b) * l, y0 + Math.sin(b) * l, mix(0xcdb98a, 0x8d7f63, e.rnd()), { w: 2.1, gloss: 0.4 });
  }
};

/** Quick out, a little too far, and back. */
const pop = (k: number): number => (k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(k * 9.5));
const GOLD = [1, 0.76, 0.34] as const, CHALK = [0.89, 0.96, 1] as const, WOOD = [0.78, 0.62, 0.4] as const;
/** One stitch on the floor. */
const stitch = (g: Rig, x: number, y: number, rot: number, len: number, w: number, c: readonly [number, number, number], a: number, glow: number): void => g.part('fx/bit', x, y, rot, len, w, { r: c[0], g: c[1], b: c[2], a, glow });

/** A length of sleeve, and the hand of a gardening glove. */
const sleeve = (e: Emb, p: S.Shape): void => void e.fabric(S.blob(p, 6), { color: 0x5d5568, weave: Weave.Burlap, puff: 9, lift: 0.95, shadow: 0.8, pitch: 2.1 });
const GLOVE = 0xa89a83, CREASE = 0x6b5f52;
const glove = (e: Emb, p: S.Shape, puff = 8): void => void e.fabric(S.blob(p, 5), { color: GLOVE, weave: Weave.Leather, puff, lift: 1, shadow: 0.7 });

/** The face. A mouth that has been sewn into a straight line; or that somebody has unpicked. */
const face = (e: Emb, open: boolean): void => {
  straw(e, 0, 16, 1.57, 2.2, 16, 15);
  const h = S.blob(S.pts(-21, 0, -18, -17, 0, -24, 18, -17, 21, 0, 14, 16, 0, 20, -14, 16), 6);
  e.fabric(h, { color: 0xb3a386, weave: Weave.Burlap, puff: 16, lift: 1, shadow: 0.8, pitch: 1.9 });
  for (const s of [-1, 1]) {
    e.satin(S.ellipse(s * 8.6, -3 - Number(open) * 1.6, 6.2, 6.8), 0x17111f, 0.4, { w: 1.6 });
    e.bead(s * 8.6, -3 - Number(open) * 1.6, 3.4, FRAY.eye);
  }
  if (open) {
    const m = S.blob(S.pts(-10, 8.6, 0, 5.4, 10, 8.6, 7.4, 15.4, 0, 17.6, -7.4, 15.4), 5);
    e.satin(m, 0x17111f, 0.1, { w: 1.6, shadow: 0.2, gloss: 0.1 });
    e.back(m, 0x2b2438, { w: 1.8, closed: true });
    // The ends of what used to hold it shut.
    for (const [x, y, a] of [[-8, 6.6, -2.2], [-3.4, 5.4, -1.7], [2.6, 5.2, -1.3], [7.6, 6.4, -0.8], [-6, 16, 2.3], [0.4, 17.6, 1.7], [6, 16, 0.9]] as const) e.line(x, y, x + Math.cos(a) * 5, y + Math.sin(a) * 5, 0x2b2438, { w: 1.4 });
  } else {
    e.back(S.curve(S.pts(-11, 9.5, 0, 8.4, 11, 9.5)), 0x2b2438, { w: 2 });
    for (let i = -4; i <= 4; i++) e.line(i * 2.6, 6.4, i * 2.6 + 0.4, 12, 0x2b2438, { w: 1.4 });
  }
  e.line(-15, -12, -4, -9, 0x4a3f38, { w: 2.4 });
  e.line(15, -12, 4, -9, 0x4a3f38, { w: 2.4 });
};

export const SCARECROW_ART: ArtPack = {
  creatures: [
    {
      id: 'scarecrow', colors: [0x6b6272, 0xcdb98a, 0x4a4258, 0x9a8d76], shadow: 0.9,
      recipes: {
        'scarecrow/pole': (e) => void e.fabric(S.rect(-5, -30, 10, 74, 3), { color: 0x7a6248, weave: Weave.Corduroy, puff: 4, lift: 1, shadow: 0.7 }),
        'scarecrow/coat': (e) => {
          straw(e, -24, 34, 1.9, 1.2, 12, 20);
          straw(e, 24, 34, 1.2, 1.2, 12, 20);
          straw(e, 0, 38, 1.57, 1.4, 14, 20);
          const c = S.blob(S.pts(-17, -36, 17, -36, 27, -8, 34, 34, 0, 41, -34, 34, -27, -8), 6);
          e.fabric(c, { color: 0x5d5568, weave: Weave.Burlap, puff: 16, lift: 0.95, shadow: 0.8, pitch: 2.1 });
          e.fabric(S.pts(8, 2, 24, 0, 26, 17, 10, 19), { color: 0x8a7f95, print: Print.Plaid, color2: 0x4a4258, color3: 0xcdb98a, scale: 9, puff: 3 });
          e.blanket(S.pts(8, 2, 24, 0, 26, 17, 10, 19), 0xd9d0c0, { w: 1.4, depth: 4 });
          e.back(S.curve(S.pts(0, -34, -2, 0, 0, 38)), 0x2b2438, { w: 1.9 });
          for (const y of [-20, -4, 12]) e.button(-8, y, 4.4, 0x2b2438, 2, y, 0x9f97ad);
          e.run(S.curve(S.pts(-31, 27, 0, 34, 31, 27)), 0xd9d0c0, { w: 1.7 });
        },
        'scarecrow/arm': (e) => {
          // points along +x from the shoulder
          straw(e, 58, 0, 0, 1.1, 14, 20);
          e.fabric(S.blob(S.pts(-4, -9, 30, -12, 60, -13, 62, 12, 30, 10, -4, 9), 6), { color: 0x5d5568, weave: Weave.Burlap, puff: 9, lift: 0.95, shadow: 0.8, pitch: 2.1 });
          e.satinPath(S.pts(57, -13, 58, 12), 7, 0x4a4258, { w: 1.9 });
          const g = S.blob(S.pts(64, -10, 78, -14, 93, -9, 97, 1, 90, 11, 76, 12, 64, 9), 5);
          e.fabric(g, { color: 0xa89a83, weave: Weave.Leather, puff: 8, lift: 1 });
          for (const k of [-5, 1, 7]) e.stem(S.curve(S.pts(82, k - 1, 90, k, 96, k * 0.8)), 0x6b5f52, { w: 1.5 });
        },
        'scarecrow/head': (e) => face(e, false),
        'scarecrow/headO': (e) => face(e, true),
        // Across the front, one over the other, and nobody is to say anything.
        'scarecrow/folded': (e) => {
          straw(e, -38, 9, 2.6, 1.2, 7, 11);
          straw(e, 38, 9, 0.5, 1.2, 7, 11);
          for (const s of [-1, 1]) sleeve(e, S.pts(s * 14, -25, s * 24, -26, s * 39, -4, s * 43, 9, s * 33, 13, s * 24, 2));
          glove(e, S.pts(-22, -7, -33, -13, -40, -9, -38, -1, -27, 3, -20, 1), 6);
          sleeve(e, S.pts(40, 14, 42, 4, 20, -5, -16, -9, -19, 2, 12, 10));
          e.satinPath(S.pts(-16, -9.6, -18.4, 2.4), 6.4, 0x4a4258, { w: 1.9 });
          sleeve(e, S.pts(-40, 15, -42, 4, -18, -3, 14, -13, 19, -2, -8, 10));
          straw(e, 18, -8, -0.35, 1.2, 8, 13);
          e.satinPath(S.pts(13.6, -13.4, 18.6, -1.4), 6.6, 0x4a4258, { w: 1.9 });
          glove(e, S.pts(19, -14, 29, -19, 39, -16, 40, -8, 33, -3, 22, -3));
          for (const k of [0, 1, 2]) e.stem(S.curve(S.pts(30, -14.6 + k * 4, 35, -14.8 + k * 3.8, 39.6, -13.4 + k * 2.9)), CREASE, { w: 1.4 });
        },
        // Up from the elbow. Points along +x from the shoulder, as the other one does.
        'scarecrow/bent': (e) => {
          sleeve(e, S.pts(-4, -9, 20, -9, 37, -3, 43, 9, 34, 17, 14, 13, -4, 9));
          straw(e, 41, -28, -1.5, 1.1, 12, 17);
          sleeve(e, S.pts(26, 9, 30, -8, 33, -27, 51, -26, 49, -4, 44, 13, 34, 18));
          e.satinPath(S.pts(31.6, -25, 52, -24), 7, 0x4a4258, { w: 1.9 });
          e.back(S.curve(S.pts(29, 4, 34, 9, 42, 10)), 0x2b2438, { w: 1.4 });
        },
        // That is once.
        'scarecrow/one': (e) => {
          glove(e, S.pts(-4.6, -13, -5.4, -28, -1.6, -34, 2.2, -28, 2.8, -13), 5);
          glove(e, S.pts(-10, 1, -12.6, -8, -9, -16, 0, -17.6, 9, -15.6, 12.4, -7, 9.6, 1));
          for (const [x, y] of [[4.4, -12.6], [8.4, -11]] as const) e.stem(S.curve(S.pts(x - 1.6, y - 3.6, x + 2, y - 1.4, x + 1.4, y + 4)), CREASE, { w: 1.4 });
          glove(e, S.pts(-11, -3, -8, -9.4, 1.6, -10, 7, -7.4, 6, -3, -2, -1.4), 4);
          e.back(S.curve(S.pts(-7, -8.6, 1, -9.4, 6.4, -7.2)), CREASE, { w: 1.2 });
        },
        // And that is twice.
        'scarecrow/two': (e) => {
          glove(e, S.pts(-8.4, -12, -13.6, -26, -11.6, -33, -6.8, -28.6, -1.4, -13), 5);
          glove(e, S.pts(1, -13, 3.6, -28.6, 7.8, -33.6, 10.6, -27, 7, -12), 5);
          glove(e, S.pts(-10, 1, -12.6, -8, -9, -15, 0, -15.6, 9, -14.6, 12.4, -7, 9.6, 1));
          e.stem(S.curve(S.pts(6.6, -14.6, 10.4, -12, 9.4, -7)), CREASE, { w: 1.4 });
          glove(e, S.pts(-11, -3, -8, -9.4, 1.6, -10, 7, -7.4, 6, -3, -2, -1.4), 4);
          e.back(S.curve(S.pts(-7, -8.6, 1, -9.4, 6.4, -7.2)), CREASE, { w: 1.2 });
        },
        // It has only the one, and it is somebody else's. The laces are for show.
        'scarecrow/boot': (e) => {
          straw(e, 0, -17, -1.57, 1.5, 11, 11);
          const b = S.blob(S.pts(-10, -17, 9, -17, 9.6, -4, 18, 0, 28, 3, 31, 10, 28, 14, 6, 14, -11, 14, -12, 2), 5);
          e.fabric(b, { color: 0x574842, weave: Weave.Leather, puff: 10, lift: 1, shadow: 0.85 });
          e.fabric(S.blob(S.pts(16, 0.4, 27, 2.6, 30.6, 9.4, 27.6, 13, 17, 13), 5), { color: 0x675650, weave: Weave.Leather, puff: 6, lift: 1 });
          e.satinPath(S.curve(S.pts(-12, 14.6, 8, 15.2, 30, 14.4)), 4.6, 0x2b2438, { w: 1.7 });
          e.run(S.curve(S.pts(-10.4, 11.4, 8, 12, 27, 11.4)), 0xd9d0c0, { w: 1.1, len: 2.6, gap: 1.8 });
          e.satinPath(S.pts(-10.4, -15.6, 9.6, -15.6), 4.4, 0x3a3034, { w: 1.6 });
          for (let i = 0; i < 4; i++) {
            const x = 5.4 + i * 3, y = -11 + i * 3.8;
            e.line(x - 4.4, y + 1.4, x + 3, y - 1, 0xd9d0c0, { w: 1.5 });
          }
          e.stem(S.curve(S.pts(7, -12, 14, -15, 17, -10, 13, -8)), 0xd9d0c0, { w: 1.4 });
        },
        'scarecrow/hat': (e) => {
          e.fabric(S.ellipse(0, 0, 33, 10), { color: 0x3a3148, weave: Weave.Felt, puff: 6, lift: 0.9, shadow: 0.9 });
          e.fabric(S.blob(S.pts(-19, 0, -16, -22, 0, -31, 13, -24, 19, 0, 0, 5), 5), { color: 0x463b56, weave: Weave.Felt, puff: 11, lift: 1 });
          e.satinPath(S.curve(S.pts(-19, -4, 0, 1.4, 19, -4)), 5.6, 0x9a8d76, { w: 1.7 });
          straw(e, -14, -20, -2.4, 0.8, 6, 12);
          e.flower(12, -5, 6.5, 0xb9a3c9, 0xd9d0c0, 5);
        },
      },
      rig: (g, e, t, w) => {
        const air = e.n['air'] ?? 0, a = e.anim, k = e.animT, way = w.n['lean'] ?? 0;
        const crouch = a === 'crouch' ? clamp01(k * 5) : a === 'land' ? Math.exp(-k * 9) : 0, fuss = a === 'caught' ? Math.sin(t * 11) : 0;
        const y = -46 - air * 150 + crouch * 13 - Math.abs(fuss) * 9, sq = 1 + crouch * 0.16, sy = 1 - crouch * 0.18 + air * 0.08;
        const sway = Math.sin(t * 1.5) * 0.05 + fuss * 0.1;
        const c = Math.cos(e.face), flip = c < 0 ? -1 : 1;
        g.flip = 1;
        let l = Math.PI - 0.18 + sway, r = 0.18 - sway, up = 0;
        if (a === 'call') { const u = clamp01(k * 4); l = lerp(l, Math.PI + 1.15, u); r = lerp(r, -1.15, u); }
        else if (a === 'wind') { const u = clamp01(k * 3); if (flip > 0) r = lerp(r, -2.1, u); else l = lerp(l, Math.PI + 2.1, u); }
        else if (a === 'sweep') { const u = clamp01(k * 9); if (flip > 0) r = lerp(-2.1, 1.5, u); else l = lerp(Math.PI + 2.1, Math.PI - 1.5, u); }
        else if (a === 'air' || a === 'crouch') { const u = a === 'air' ? 1 : crouch; l = lerp(l, Math.PI + 0.75, u); r = lerp(r, -0.75, u); }
        else if (a === 'caught') { l = Math.PI + 0.3 + Math.sin(t * 23) * 0.8; r = -0.3 + Math.sin(t * 21 + 1) * 0.8; }
        else if (a === 'flung') {
          // About its middle, with everything flying.
          const u = e.n['fly'] ?? 0;
          up = 62;
          g.y -= up + Math.sin(u * Math.PI) * 96;
          g.rot = (e.n['spin'] ?? 0) * u;
          l = Math.PI + 0.9 + Math.sin(t * 31) * 0.3;
          r = -0.9 + Math.sin(t * 29) * 0.3;
        }
        // Being pulled over, and not going to mention it. (About its foot; the boot stays where it was put, and the chin level.)
        const tip = e.n['tip'] ?? 0, far = Math.abs(tip), T = tip * 0.44 + (far > 0.9 ? Math.sin(t * 15) * 0.035 : 0);
        if (far > 0.001) {
          g.y += SOLE;
          g.rot += T;
          up = -SOLE;
        }
        const at = (n: string, px: number, py: number, rot = 0, sx = 1, sz = sx): void => g.part(n, px, py + up, rot, sx, sz);
        // How far its arms have got with folding themselves; and how many times it has said so, if anybody is counting.
        const how = e.n['pose'] ?? 0, shut = how === 1 ? clamp01((w.t - (e.n['since'] ?? -9)) * 6) : 0, said = how === 2 ? e.n['said'] ?? 0 : 0;
        // Somebody has just tried to interrupt.
        const no = clamp01(1 - (w.t - (e.n['no'] ?? -9)) * (said ? 1.2 : 2.6)) * (said ? 1 : shut), nod = Math.sin(no * 19) * no;
        const beat = (t * 0.55) % 1, loud = beat > 0.32 && beat < 0.5 ? 1 : 0, wag = Math.sin(t * 14) * (0.05 + 0.2 * loud) + (said ? Math.sin(no * 26) * Math.min(0.42, no * 1.4) : 0);
        at('scarecrow/pole', 0, y + 32);
        // One foot, and it is tapping.
        if (way === 1) at('scarecrow/boot', 0, y + 61, (a === 'air' ? flip * 0.35 : a === 'stand' && shut && far < 0.1 ? -flip * 0.2 * Math.max(0, Math.sin(t * 10)) ** 2 * Number(Math.sin(t * 1.7) > -0.3) : 0) - T, flip, 1);
        if (shut < 0.5) {
          at('scarecrow/arm', -15, y - 25, lerp(l, Math.PI - 1.5, shut * 2), 1 - shut * 0.7, -1);
          if (said) {
            const b = -0.06 - sway + wag * 0.4, cb = Math.cos(b), sb = Math.sin(b);
            at('scarecrow/bent', 15, y - 25, b);
            at(said > 1 ? 'scarecrow/two' : 'scarecrow/one', 15 + 42 * cb + 28 * sb, y - 25 + 42 * sb - 28 * cb, wag * 1.6 + 0.06, 1.06);
          } else at('scarecrow/arm', 15, y - 25, lerp(r, 1.5, shut * 2), 1 - shut * 0.7);
        }
        at('scarecrow/coat', 0, y, sway * 0.7, sq, sy);
        if (shut >= 0.5) at('scarecrow/folded', 0, y - 10 * sy + Math.sin(t * 1.5) * 0.8 - no * 5, sway * 0.5, sq * (1 + 0.14 * Math.sin((shut - 0.5) * TAU)), sy);
        // Chin up, for being argued with. Mouth open, for having said it.
        const talk = way === 2 && (a === 'flung' || a === 'caught' || a === 'air' || (beat < 0.6 && Math.sin(beat * 47) > -0.35) || loud > 0), chin = shut * 4;
        at(talk ? 'scarecrow/headO' : 'scarecrow/head', c * 4 + nod * 5, y - 50 * sy - chin + loud * said * 1.2, sway * -1.2 + c * 0.06 - flip * shut * 0.07 - T * 0.75, 1, 1);
        at('scarecrow/hat', c * 4 + nod * 3.4 + T * 10, y - 66 * sy - air * 7 - chin, sway * -1.6 + c * 0.06 - flip * shut * 0.07 - T * 0.6);
      },
    },
    {
      id: 'crow', colors: [0x3a3148, 0x57506a, 0x2b2438],
      recipes: {
        'crow/body': (e) => {
          e.fabric(S.blob(S.pts(-15, 0, -7, -8, 7, -8, 14, -3, 9, 6, -5, 8), 6), { color: 0x3f3550, weave: Weave.Felt, puff: 7, lift: 1 });
          e.satin(S.pts(-13, -2, -25, -6, -24, 3, -13, 4), 0x2b2438, 0.1, { w: 1.6 });
          e.fabric(S.ellipse(13, -7, 7.4, 6.6), { color: 0x4a3f5c, weave: Weave.Felt, puff: 6, lift: 1 });
          e.satin(S.pts(18, -9, 29, -5, 18, -3), 0xb3a386, 0.1, { w: 1.3 });
          e.bead(14.6, -8.6, 2.2, FRAY.eye);
        },
        'crow/wing': (e) => {
          const w = S.blob(S.pts(-6, 0, 2, -5, 10, -26, 3, -36, -9, -27, -15, -10), 5);
          e.fabric(w, { color: 0x352c45, weave: Weave.Felt, puff: 5, lift: 0.9 });
          for (let i = 0; i < 4; i++) e.stem(S.curve(S.pts(-4 + i * 2, -4, -6 + i * 3, -16, -10 + i * 5, -29 + i * 1.4)), shade(0x57506a, 0.04), { w: 1.3 });
        },
      },
      rig: (g, e, t) => {
        const fly = e.anim === 'fly', f = fly ? Math.sin(t * 26 + e.id) : Math.sin(t * 5 + e.id) * 0.15 - 0.75;
        const y = fly ? -26 : -20 + Math.sin(t * 4 + e.id) * 3;
        const tilt = fly ? Math.sin(e.face) * 0.5 * g.flip : 0;
        g.part('crow/wing', -1, y + 1, tilt - 0.15, 0.8, -f * 0.9 - 0.2);
        g.part('crow/body', 0, y, tilt);
        g.part('crow/wing', 1, y - 1, tilt + 0.1, 0.9, f * 0.9 + 0.35);
      },
    },
  ],
  props: [{
    id: 'cane',
    recipes: {
      'prop/cane': (e) => {
        for (const [x, r] of [[-13, 0.23], [0, 0], [13, -0.23]] as const) e.satinPath(S.pts(x, 14, x * (0.12 + Math.abs(r)), -64), 4, (_x, y) => mix(0xb89a68, 0x8a6d45, (y + 64) / 90), { w: 1.6 });
        e.satinPath(S.pts(-6, -52, 6, -52), 5, 0xd9d0c0, { w: 1.5 });
        const v = S.curve(S.pts(-12, 12, 6, -4, -8, -22, 5, -40, -2, -58));
        e.sprig(v, 0x5f8a48, 0x7fa65c, { leafLen: 14, every: 12, w: 2 });
        for (const [x, y] of [[5, -6], [-9, -24], [6, -42]] as const) e.flower(x, y, 6.5, 0xe9e2f2, 0xe8c26a, 5);
      },
    },
    draw: (g, p, t) => {
      // (`up`: it has been flat on the floor, and somebody has mended it.)
      const k = p.n['up'] ? pop(clamp01(p.age * 1.7)) : 1;
      g.part('prop/cane', 0, 12 * (1 - k), Math.sin(p.wobble * 18) * p.wobble * 0.14 + Math.sin(t * 1.3 + p.id) * 0.012 + (1 - k) * 1.3, 1, 0.3 + 0.7 * k);
    },
  }, {
    // Comes down last, on its heel, and stands there. When the colour is back there turns out to be something growing in it.
    id: 'oldboot',
    recipes: {},
    draw: (g, p, t) => {
      const k = clamp01(p.age / 0.5), land = Math.max(0, p.age - 0.5), y = -120 * (1 - k * k) - Math.abs(Math.sin(land * 9)) * 13 * Math.exp(-land * 5), b = p.n['bloom'] === undefined ? 0 : clamp01((p.age - p.n['bloom'] - 0.35) * 1.5), up = pop(b);
      if (b > 0) for (const [n, x, h, r] of [['deco/leafs', -9, 13, -0.9], ['deco/leafs', 9, 12, 0.5], ['deco/flowerC', -9, 24, -0.3], ['deco/flowerA', 8, 26, 0.3], ['deco/flowerB', -1, 34, 0]] as const) g.part(n, x * up, -13 - h * up, r + Math.sin(t * 1.6 + x) * 0.06, 0.35 + 0.5 * up);
      g.part('scarecrow/boot', 0, y, (1 - k) * 4 + Math.sin(land * 12) * 0.16 * Math.exp(-land * 4));
    },
    shadow: 1.6,
  }],
  hazards: [
    {
      // Whoever is lying there or going round (they are drawn with the rest of the garden) has a boot on, or has just been saying something.
      kind: 'scarecrow-also',
      recipes: {},
      draw: (g, h, t, w) => {
        const q = w.hazards.find((o) => o.owner === h.owner && !o.dead && (o.kind === 'scarecrow-over' || o.kind === 'scarecrow-twirl')), boot = w.n['lean'] === 1;
        if (!q) return;
        if (q.kind === 'scarecrow-twirl') {
          const s = Math.sin(q.data), c = Math.cos(q.data);
          if (boot) g.part('scarecrow/boot', 0, 15, 0, 0.35 * (c < 0 ? -1 : 1) + 0.65 * c, 1);
          else if (s > 0) g.part('scarecrow/headO', s * 5, -103, c * 0.12, 0.45 + 0.55 * s, 1);
          if (!boot && s > 0) g.part('scarecrow/hat', s * 5, -122, c * 0.18);
          return;
        }
        // Exactly as it falls: over on its foot, a bounce, and up again the way it went.
        const dir = q.data, up = q.t - q.x2 + RISE, on = q.t - FALL, k = clamp01((q.t - 0.14) / (FALL - 0.14));
        const A = q.t < 0.14 ? -0.16 * Math.sin((q.t / 0.14) * Math.PI) : on < 0 ? 1.42 * k * k : up < 0 ? 1.42 - 0.17 * Math.abs(Math.sin(on * 12)) * Math.exp(-on * 6) : 1.42 * (1 - pop(clamp01(up / RISE) * 1.02));
        const beat = on > 0.25 && up < 0 ? Math.sin(t * 9) * (0.55 + 0.45 * Math.sin(t * 1.7)) : 0, off = up < 0 ? pop(clamp01((on + 0.05) * 1.7)) : 1 - clamp01((up / RISE) * 1.6);
        g.y += 28;
        g.rot = dir * A;
        if (boot) g.part('scarecrow/boot', 0, -13, beat * 0.25, -dir, 1);
        else {
          g.part('scarecrow/headO', beat * 2, -124 - Math.max(0, beat) * 3, beat * 0.13);
          if (off < 0.6) g.part('scarecrow/hat', -14 * dir * off, -140 - 30 * off, (0.9 + 0.12 * Math.sin(t * 2)) * off * dir);
        }
        g.rot = 0;
      },
    },
    {
      // What is left of somebody's runner beans.
      kind: 'cane-down',
      recipes: {
        'cane/down': (e) => {
          for (const [x0, y0, x1, y1] of [[-44, 10, 30, -9], [-26, -15, 42, 13], [-8, 17, 5, -8], [13, -17, 24, -22]] as const) e.satinPath(S.pts(x0, y0, x1, y1), 4, (x) => mix(0xb89a68, 0x8a6d45, clamp01((x + 44) / 90)), { w: 1.6 });
          e.satinPath(S.pts(-9, -3, -3, 4), 5, 0xd9d0c0, { w: 1.5 });
          e.sprig(S.curve(S.pts(-34, 3, -16, -7, 4, 4, 22, -4, 36, 6)), 0x5f8a48, 0x7fa65c, { leafLen: 13, every: 12, w: 2 });
          for (const [x, y] of [[-22, 6], [15, 7], [31, -12]] as const) e.flower(x, y, 6.5, 0xe9e2f2, 0xe8c26a, 5);
        },
      },
      draw: (g, h) => {
        const u = clamp01(h.t / 0.7), k = 1 - (1 - u) ** 2.4, z = Math.min(1, h.t * 12);
        g.part('cane/down', 0, 4, (h.data % 7) * 0.12 - 0.36, (h.data % 2 ? 1 : -1) * (1.12 - 0.12 * z), 1.1 - 0.1 * z);
        if (u < 1) for (let i = 0; i < 16; i++) {
          const a = i * 2.4 + h.data, r = (22 + ((i * 19) % 46)) * k, y = Math.sin(a) * r * 0.8 - Math.sin(u * Math.PI) * (22 + (i % 5) * 9) - 14 * (1 - u), o = { a: clamp01((1 - u) * 3) };
          if (i % 4 === 3) g.part('deco/flowerB', Math.cos(a) * r * 1.4, y, a + u * 5, 0.55, 0.55, o);
          else if (i % 2) g.part('fx/leaf', Math.cos(a) * r * 1.4, y, a + u * 7, 1, 1, { ...o, r: 0.5, g: 0.68, b: 0.38 });
          else stitch(g, Math.cos(a) * r * 1.4, y, a + u * 6, 1.6, 1.4, WOOD, o.a, 0);
        }
      },
    },
    {
      // What becomes of it, on your thread. The ring closes as the chance goes. The gold in it is where it is being pulled from, or how far it would have to go; when it is gold all round, pull.
      kind: 'scarecrow-stood',
      recipes: {},
      draw: (g, h, t, w) => {
        const n = 24, on = h.data, R = 27 + 30 * h.x2, z = clamp01(h.t * 9), hurry = h.x2 < 0.3 ? 0.55 + 0.45 * Math.sin(t * 30) : 1;
        const e = w.enemies.find((q) => q.id === h.owner), from = e && w.n['lean'] === 1 ? since(e, w).map((b) => Math.atan2(b.ent.y - h.y, b.ent.x - h.x)) : null;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + ((i + 0.5) / n) * TAU, gold = on >= 1 || (from ? from.some((q) => Math.abs(angleDiff(q, a)) < 0.16) : i < on * n - 0.01), r = R * (2 - z) + (on >= 1 ? Math.sin(t * 13) * 2 : 0);
          stitch(g, Math.cos(a) * r, Math.sin(a) * r * 0.84, Math.atan2(Math.cos(a) * 0.84, -Math.sin(a)), 1.05, 1.25, gold ? GOLD : CHALK, z * (gold ? 1 : 0.8 * hurry), gold ? 0.8 : 0.3);
        }
      },
    },
    {
      // It has been here, and it will be here again. Round it goes, and when it is all the way round, so is it.
      kind: 'scarecrow-print',
      recipes: {},
      draw: (g, h, t, w) => {
        const n = 40, on = h.data > 0, soon = clamp01((h.x2 - 0.72) / 0.28), z = clamp01(h.t * 5);
        g.b.shadow('blob', g.x, g.y, { sx: 2.4, sy: 3.1 }, 0.3 + 0.2 * soon, 1.9);
        // (Once it has left the ground there is chalk, and nobody needs telling twice.)
        if (!w.chalks.some((c) => c.kind === 'circle' && c.x === h.x && c.y === h.y)) for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + ((i + 0.5) / n) * TAU, lit = i < h.x2 * n;
          stitch(g, Math.cos(a) * h.r, Math.sin(a) * h.r, a + Math.PI / 2, lit ? 1.3 : 0.8, lit ? 1.3 : 0.8, CHALK, z * (lit ? 0.95 : 0.34), lit ? 0.4 : 0.05);
        }
        for (let i = 0; i < 4; i++) {
          const a = Math.PI / 4 + (i * Math.PI) / 2;
          stitch(g, Math.cos(a) * 8.5, Math.sin(a) * 7.2, Math.atan2(Math.sin(a) * 0.84, Math.cos(a)), 1.15, 1.15, on ? GOLD : CHALK, z * 0.95, on ? 0.8 : 0.3);
        }
        if (on) for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU + t * 1.6, r = 31 + Math.sin(t * 13) * 2;
          stitch(g, Math.cos(a) * r, Math.sin(a) * r * 0.84, Math.atan2(Math.cos(a) * 0.84, -Math.sin(a)), 1.15, 1.35, GOLD, 1, 0.9);
        }
      },
    },
  ],
  shots: [{ kind: 'straw', turn: 'aim', r: 8, recipe: (e) => { for (let i = 0; i < 7; i++) e.line(-11 + i, -3 + i * 0.9, 9 + (i % 3) * 3, -2.4 + i * 0.7, mix(0xf4ecd2, 0xbfe4f5, e.rnd()), { w: 2 }); e.satinPath(S.pts(-1, -5, -1, 5), 3.4, 0xbfe4f5, { w: 1.4 }); } }],
};
