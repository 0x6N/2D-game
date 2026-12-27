// Mr. Pomfret's stall, wherever it has got to tonight.
import type { App } from '../app.ts';
import { DEFAULT_MOOD } from '../../gfx/renderer.ts';
import type { Batch } from '../../gfx/batch.ts';
import { Weave } from '../../art/emb.ts';
import * as S from '../../art/shape.ts';
import { emblem } from '../../art/emblems.ts';
import type { Beat } from './directed.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import { PlaceScene } from './place.ts';

/** One thing on the counter. `id` is a notion, a pattern or a thread, where there is one. */
export interface Goods {
  kind: 'notion' | 'slip' | 'mushroom' | 'swatches' | 'thread';
  id?: string;
}

export class StallScene extends PlaceScene {
  /** `goods`: what is laid out, in the order of the card. `place`: whose part of the quilt he has set up in. */
  constructor(app: App, readonly goods: readonly Goods[], readonly place: BiomeId, readonly seed: number) {
    super(app, { ...DEFAULT_MOOD }, (e) => {
      e.fabric(S.rect(-900, -600, 1800, 1200), { color: 0x5b6f8c, weave: Weave.Denim, puff: 0, shadow: 0 });
      emblem(e, 'stall', 5);
    }, [-900, -600, 1800, 1200], [640, 560]);
    this.pose.x = -190;
    this.pose.y = 150;
    this.pose.scale = 1.6;
    this.pose.set = 'dollL';
  }

  protected paint(b: Batch): void {
    this.doll(b);
  }
  protected lamps(): void {
    this.app.r.light(120, -160, 160, 900, 0xffc488, 0.7);
  }

  protected *react(_i: number): Beat {
    yield* this.wait(0.7);
  }
}
