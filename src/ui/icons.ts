// Recipes for HUD and menu images.
import { Weave, type Emb } from '../art/emb.ts';
import * as S from '../art/shape.ts';
import { mix } from '../core/color.ts';

export const heartIcon = (e: Emb): void => {
  e.paint(S.blob(S.pts(-15, 2, -13, -9, -6, -14, 3, -13, 12, -10, 15, 1, 9, 12, -1, 14, -11, 11)), (_x, y, r) => mix(0xffffff, 0xdcc9ad, (y + 14) / 28 + r * 0.25), (x, y) => Math.atan2(y, x) + 1.4, { w: 3, len: 10 });
  e.fabric(S.heart(0, 0.5, 8.5), { color: 0xd2332e, weave: Weave.Felt, puff: 6, lift: 1 });
  e.run(S.xf(S.heart(0, 0, 6), { y: 0.5 }), 0xffc9b0, { w: 1.1, len: 2.4, gap: 1.7, closed: true });
};
export const shieldIcon = (e: Emb): void => {
  e.fabric(S.blob(S.pts(-14, 0, -10, -11, 0, -14, 10, -11, 14, 0, 9, 11, 0, 14, -9, 11)), { color: 0xc9c08a, weave: Weave.Knit, puff: 10, lift: 1, pitch: 2 });
};
export const pinIcon = (e: Emb): void => {
  e.fabric(S.pts(-1.1, -4, 1.1, -4, 0.3, 17), { color: 0xe3e9f0, weave: Weave.Silk, puff: 1, lift: 1.2, gloss: 1, pitch: 0.6, shadow: 0.6 });
  e.bead(0, -8, 5.4, 0xe9b44c);
};
export const buttonIcon = (e: Emb): void => void e.button(0, 0, 13, 0xe9b44c, 4, 0.5, 0xfff3d6);
export const tearIcon = (e: Emb): void => {
  e.fabric(S.leaf(-17, 4, 34, 15, -0.22), { color: 0x2a1b4d, weave: Weave.Felt, puff: 5, lift: -0.6 });
  for (let i = 0; i < 9; i++) {
    const x = -13 + i * 3.2, y = 1.2 - i * 0.7;
    e.line(x, y - 5, x, y - 9.5, 0xe8dcc0, { w: 1.5 });
    e.line(x, y + 4, x, y + 8.5, 0xe8dcc0, { w: 1.5 });
  }
};
export const mendedIcon = (e: Emb): void => {
  for (let i = 0; i < 7; i++) e.line(-13 + i * 4, 5 - i * 0.8, -9 + i * 4, -6 - i * 0.8, 0xd2332e, { w: 2 });
  e.flower(2, -1, 9, 0xe9b44c, 0xd2332e, 5);
};
export const moonIcon = (e: Emb): void => {
  const m = S.blob(S.pts(3, -14, -8, -10, -13, 0, -8, 10, 4, 14, -2, 7, -4, 0, -2, -8));
  e.satin(m, 0xf6e6b8, 0.5, { w: 1.7 });
};
export const sunIcon = (e: Emb): void => {
  for (let i = 0; i < 10; i++) e.line(Math.cos(i * 0.628) * 9, Math.sin(i * 0.628) * 9, Math.cos(i * 0.628) * 15, Math.sin(i * 0.628) * 15, 0xf0a24a, { w: 2.2 });
  e.satin(S.ellipse(0, 0, 8, 8), 0xf6c95a, 0.4, { w: 1.6 });
};
