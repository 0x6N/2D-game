// Merit badges: a felt round, a blanket-stitched edge, and one small thing in the middle.
import type { Emb } from './emb.ts';
import { Weave } from './emb.ts';
import * as S from './shape.ts';
import type { Recipe } from '../gfx/atlas.ts';
import { BADGE_CLOTH, BADGE_PICTURES } from './badge_pictures.ts';

/** What goes in the middle, drawn about 36 across around (0,0), and what it is sewn on. The pictures are in src/art/badge_pictures.ts. */
export const BADGE_ART: Record<string, { felt: number; edge: number; draw: (e: Emb) => void }> = Object.fromEntries(
  Object.entries(BADGE_PICTURES).map(([id, pic]) => [id, { ...BADGE_CLOTH[id]!, draw: (e: Emb): void => pic(e, 0, 0, 1) }]),
);

export const badge = (id: string, earned = true): Recipe => (e) => {
  const b = BADGE_ART[id], felt = earned ? b?.felt ?? 0x41608f : 0xcbbd9f, edge = earned ? b?.edge ?? 0xe9b44c : 0xb3a483;
  e.fabric(S.ellipse(0, 0, 27, 27), { color: felt, weave: Weave.Felt, puff: 7, lift: 0.8, shadow: earned ? 0.8 : 0.35 });
  e.blanket(S.ellipse(0, 0, 26, 26), edge, { w: 1.7, depth: 5, spacing: 5.2 });
  if (earned) b?.draw(e);
  else e.run(S.ellipse(0, 0, 15, 15), 0xb3a483, { w: 1.4, closed: true });
};
