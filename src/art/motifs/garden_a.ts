import type { Recipe } from '../../gfx/atlas.ts';
import { type Rgb, shade } from '../../core/color.ts';
import { lerp } from '../../core/math.ts';
import { Print, Weave } from '../emb.ts';
import * as S from '../shape.ts';
import { C, felt, ink, linnet, peg, pocket, put, seat, shoe, turn, twine } from './kit.ts';

/** On the washing line, over the smallest washing in the world. The song is one thread and nobody has found the end of it. */
const bird: Recipe = (e) => {
  twine(e, S.curve(S.pts(-90, 4, -40, 12, 14, 16, 54, 10, 90, -4)), 2.6);
  // a vest, for somebody a week old
  const vest = S.blob(S.pts(-74, 14, -62, 13, -56, 19, -48, 14, -36, 15, -26, 26, -34, 34, -39, 31, -38, 62, -56, 65, -73, 61, -71, 31, -77, 35, -85, 26), 4);
  felt(e, vest, 0xf6eedb, { weave: Weave.Knit, pitch: 1.5, puff: 7 });
  turn(e, vest, 0xd9c8a6, { depth: 8, w: 1.8 });
  e.run(S.curve(S.pts(-71, 57, -56, 60, -40, 58)), C.sky, { w: 1.6, len: 3.4, gap: 2.2 });
  for (const [x, y] of [[-70, 12], [-41, 14]] as const) put(e, { x, y, s: 0.9 }, peg);
  put(e, { x: 14, y: 14, s: 0.96 }, (q) => linnet(q));
  ink(e, S.curve(S.pts(-46, -78, -62, -88, -80, -82, -84, -64, -70, -56, -62, -68, -76, -80)), C.honey, { w: 2 });
};

const doll: Recipe = (e) => put(e, { y: 52 }, (q) => pocket(q, { eyes: 1 }));

/** One shoe, and how it was got from here to there: chair, table, door, gate. She gets surer of it as she goes, and smaller. */
const steps: Recipe = (e) => {
  const oak: Rgb = 0x7d4a2e, bar = (x0: number, y0: number, x1: number, y1: number, w: number, c: Rgb = oak): void => void e.satinPath(S.pts(x0, y0, x1, y1), w, (_x, _y, r) => shade(c, (r - 0.5) * 0.07), { w: 1.8, shadow: 0.4, slant: 0.1 });
  seat(e, -8, 74, 128, 0x6f7f52, { h: 8, n: 3 });
  put(e, { x: -12, y: 76 }, (q) => shoe(q));
  // strides: short and all over the place to begin with
  const way = S.resample(S.curve(S.pts(58, 70, 72, 74, 82, 64, 74, 54, 86, 42, 72, 26, 80, 12, 50, 14, 20, 10, 2, -8, -34, 2, -72, -6, -80, -30, -56, -44, -16, -46, 22, -52, 58, -60, 88, -76)), 0.5);
  for (let d = 0; d < way.length - 4; ) {
    const u = d / way.length, l = Math.round(lerp(6, 15, u)), p = way[d]!, q = way[Math.min(way.length - 1, d + l)]!;
    e.line(p.x, p.y, q.x, q.y, C.bark, { w: lerp(2.7, 2.1, u), shadow: 0.35 });
    d += l + Math.round(lerp(6, 9, u));
  }
  // chair
  put(e, { x: 52, y: 6, rot: 0.04 }, () => {
    bar(-10, -38, -10, 0, 4);
    bar(9, -17, 10, 1, 3.6);
    bar(-10, -7, 9, -7, 2.2);
    bar(-12, -17, 12, -16, 5, 0xa5683c);
  });
  // table
  put(e, { x: -32, y: -10 }, () => {
    bar(-15, -20, -16, 0, 3.4);
    bar(15, -20, 16, 0, 3.4);
    e.fabric(S.pts(-20, -24, 20, -24, 22, -11, 10, -14, 2, -9, -8, -14, -22, -10), { color: 0xefe4cc, print: Print.Gingham, color2: C.rose, scale: 6.4, puff: 3, shadow: 0.6, pitch: 1.2 });
    bar(-21, -24.6, 21, -24.6, 3, C.cream);
  });
  // door, ajar
  put(e, { x: -58, y: -50 }, () => {
    e.satin(S.rect(-10, -35, 20, 35), 0x4a3a44, 1.57, { w: 2, len: 18 });
    felt(e, S.pts(-4, -35, 13, -37, 13, 3, -4, 0), C.duck, { puff: 3 });
    e.back(S.pts(0, -31, 9, -32, 9, -19, 0, -18.6, 0, -31), shade(C.duck, -0.16), { w: 1.3, len: 4, shadow: 0 });
    e.back(S.pts(0, -14, 9, -14.4, 9, -2, 0, -3, 0, -14), shade(C.duck, -0.16), { w: 1.3, len: 4, shadow: 0 });
    e.bead(-1, -16.6, 1.9, 0xe0b04c);
  });
  // gate, wide open
  put(e, { x: 44, y: -62 }, () => {
    for (let i = 0; i < 5; i++) bar(-14 + i * 5.4, -19 - i * 0.5, -14 + i * 5.4, 0 + i * 0.6, 3, C.cream);
    bar(-15, -14, 9, -15.4, 2.4, C.cream);
    bar(-15, -5, 9, -4, 2.4, C.cream);
  });
};

export const GARDEN_A: Record<string, Recipe> = { 'garden.linnet': bird, 'garden.doll': doll, 'garden.steps': steps };
