// A cup of tea the size of a bath.
import type { App } from '../app.ts';
import { DEFAULT_MOOD } from '../../gfx/renderer.ts';
import type { Batch } from '../../gfx/batch.ts';
import { Print } from '../../art/emb.ts';
import * as S from '../../art/shape.ts';
import { emblem } from '../../art/emblems.ts';
import type { Beat } from './directed.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import { PlaceScene } from './place.ts';

export class TeaScene extends PlaceScene {
  /** `place`: whose part of the quilt it is in. `seed`: there may be four of these in a quilt, and they need not all be the same cup. */
  constructor(app: App, readonly place: BiomeId, readonly seed: number) {
    super(app, { ...DEFAULT_MOOD }, (e) => {
      e.fabric(S.rect(-900, -600, 1800, 1200), { color: 0xc6b793, print: Print.Gingham, color2: 0x8ba574, scale: 46, puff: 0, shadow: 0 });
      emblem(e, 'tea', 5);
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
