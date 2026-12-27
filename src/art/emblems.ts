// Cloth swatches and square-type emblems for cards.
import type { Emb } from './emb.ts';
import * as S from './shape.ts';
import { FABRIC, typeEmblem } from './fabrics.ts';
import type { Fabric, SquareType } from '../run/types.ts';

export const emblem = (e: Emb, id: Fabric | SquareType, s: number): void => {
  if (id in FABRIC) {
    const f = FABRIC[id as Fabric], r = 26 * s;
    e.fabric(S.rect(-r, -r, r * 2, r * 2, 5), { ...f.cloth, puff: 9, lift: 0.8, shadow: 0.7 });
    e.run(S.rect(-r + 5, -r + 5, r * 2 - 10, r * 2 - 10, 4), f.thread, { w: 1.4, closed: true });
  } else typeEmblem(e, id as SquareType, 0, 0, s);
};
