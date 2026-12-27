// The sewing box and everyone in it. (Stub: to be sewn properly.)
import type { ArtPack } from './creatures/types.ts';
import type { FloorPalette } from './floors.ts';
import { Weave } from './emb.ts';
import * as S from './shape.ts';

const stub = (id: string, r: number, color: number): NonNullable<ArtPack['props']>[number] => ({
  id, recipes: { [`${id}/body`]: (e) => void e.fabric(S.ellipse(0, -r * 0.5, r, r), { color, weave: Weave.Felt, puff: r * 0.7, lift: 1 }) }, draw: (g) => g.part(`${id}/body`, 0, 0),
});

export const BOX_ART: ArtPack = {
  props: [
    stub('npc-pomfret', 48, 0xb8443c), stub('npc-agnes', 30, 0xa8adb8), stub('npc-reel', 30, 0xc08a52), stub('npc-inch', 32, 0xe9c65c), stub('npc-tin', 46, 0x5b84b8), stub('npc-unwin', 22, 0x6b7080), stub('npc-wick', 18, 0xcfc4b4), stub('npc-cat', 110, 0x8a7a6a),
    stub('box-lamp', 40, 0xf2d489), stub('box-matchbox', 28, 0x3f7f7a), stub('box-pencils', 24, 0x7a5a3c), stub('box-needlecase', 24, 0x8a1f3d),
  ],
};

export const BOX_FLOOR: FloorPalette = {
  ground: [{ color: 0x8c3f55, weave: Weave.Velvet }, { color: 0x843a50, weave: Weave.Velvet }],
  accent: [{ color: 0x8c3f55, weave: Weave.Velvet }],
  binding: { color: 0x7a5230, weave: Weave.Corduroy },
  quilting: 0xe8c98a, scatterCount: 0, plain: true, scatter: () => undefined,
};
