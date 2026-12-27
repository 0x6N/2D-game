import { type Emb, Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { mix, shade } from '../../core/color.ts';
import { clamp01, lerp } from '../../core/math.ts';
import type { ArtPack } from './types.ts';
import { FRAY } from '../fray.ts';

const straw = (e: Emb, x: number, y: number, a: number, spread: number, n: number, len: number): void => {
  for (let i = 0; i < n; i++) {
    const b = a + (e.rnd() - 0.5) * spread, l = len * (0.55 + e.rnd() * 0.6);
    const x0 = x + (e.rnd() - 0.5) * 7, y0 = y + (e.rnd() - 0.5) * 5;
    e.line(x0, y0, x0 + Math.cos(b) * l, y0 + Math.sin(b) * l, mix(0xcdb98a, 0x8d7f63, e.rnd()), { w: 2.1, gloss: 0.4 });
  }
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
        'scarecrow/head': (e) => {
          straw(e, 0, 16, 1.57, 2.2, 16, 15);
          const h = S.blob(S.pts(-21, 0, -18, -17, 0, -24, 18, -17, 21, 0, 14, 16, 0, 20, -14, 16), 6);
          e.fabric(h, { color: 0xb3a386, weave: Weave.Burlap, puff: 16, lift: 1, shadow: 0.8, pitch: 1.9 });
          for (const s of [-1, 1]) {
            e.satin(S.ellipse(s * 8.6, -3, 6.2, 6.8), 0x17111f, 0.4, { w: 1.6 });
            e.bead(s * 8.6, -3, 3.4, FRAY.eye);
          }
          // A mouth that has been sewn into a straight line.
          e.back(S.curve(S.pts(-11, 9.5, 0, 8.4, 11, 9.5)), 0x2b2438, { w: 2 });
          for (let i = -4; i <= 4; i++) e.line(i * 2.6, 6.4, i * 2.6 + 0.4, 12, 0x2b2438, { w: 1.4 });
          e.line(-15, -12, -4, -9, 0x4a3f38, { w: 2.4 });
          e.line(15, -12, 4, -9, 0x4a3f38, { w: 2.4 });
        },
        'scarecrow/hat': (e) => {
          e.fabric(S.ellipse(0, 0, 33, 10), { color: 0x3a3148, weave: Weave.Felt, puff: 6, lift: 0.9, shadow: 0.9 });
          e.fabric(S.blob(S.pts(-19, 0, -16, -22, 0, -31, 13, -24, 19, 0, 0, 5), 5), { color: 0x463b56, weave: Weave.Felt, puff: 11, lift: 1 });
          e.satinPath(S.curve(S.pts(-19, -4, 0, 1.4, 19, -4)), 5.6, 0x9a8d76, { w: 1.7 });
          straw(e, -14, -20, -2.4, 0.8, 6, 12);
          e.flower(12, -5, 6.5, 0xb9a3c9, 0xd9d0c0, 5);
        },
      },
      rig: (g, e, t) => {
        const air = e.n['air'] ?? 0, a = e.anim, k = e.animT;
        const crouch = a === 'crouch' ? clamp01(k * 5) : a === 'land' ? Math.exp(-k * 9) : 0;
        const y = -46 - air * 150 + crouch * 13, sq = 1 + crouch * 0.16, sy = 1 - crouch * 0.18 + air * 0.08;
        const sway = Math.sin(t * 1.5) * 0.05;
        const c = Math.cos(e.face), flip = c < 0 ? -1 : 1;
        g.flip = 1;
        let l = Math.PI - 0.18 + sway, r = 0.18 - sway;
        if (a === 'call') { const u = clamp01(k * 4); l = lerp(l, Math.PI + 1.15, u); r = lerp(r, -1.15, u); }
        else if (a === 'wind') { const u = clamp01(k * 3); if (flip > 0) r = lerp(r, -2.1, u); else l = lerp(l, Math.PI + 2.1, u); }
        else if (a === 'sweep') { const u = clamp01(k * 9); if (flip > 0) r = lerp(-2.1, 1.5, u); else l = lerp(Math.PI + 2.1, Math.PI - 1.5, u); }
        else if (a === 'air' || a === 'crouch') { const u = a === 'air' ? 1 : crouch; l = lerp(l, Math.PI + 0.75, u); r = lerp(r, -0.75, u); }
        g.part('scarecrow/pole', 0, y + 32);
        g.part('scarecrow/arm', -15, y - 25, l, 1, -1);
        g.part('scarecrow/arm', 15, y - 25, r);
        g.part('scarecrow/coat', 0, y, sway * 0.7, sq, sy);
        g.part('scarecrow/head', c * 4, y - 50 * sy, sway * -1.2 + c * 0.06, 1, 1);
        g.part('scarecrow/hat', c * 4, y - 66 * sy - air * 7, sway * -1.6 + c * 0.06);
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
    draw: (g, p, t) => g.part('prop/cane', 0, 0, Math.sin(p.wobble * 18) * p.wobble * 0.14 + Math.sin(t * 1.3 + p.id) * 0.012),
  }],
  shots: [{ kind: 'straw', turn: 'aim', r: 8, recipe: (e) => { for (let i = 0; i < 7; i++) e.line(-11 + i, -3 + i * 0.9, 9 + (i % 3) * 3, -2.4 + i * 0.7, mix(0xf4ecd2, 0xbfe4f5, e.rnd()), { w: 2 }); e.satinPath(S.pts(-1, -5, -1, 5), 3.4, 0xbfe4f5, { w: 1.4 }); } }],
};
