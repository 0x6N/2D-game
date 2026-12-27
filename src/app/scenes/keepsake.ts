// Something somebody left behind.
import type { App } from '../app.ts';
import { DEFAULT_MOOD } from '../../gfx/renderer.ts';
import type { Batch } from '../../gfx/batch.ts';
import { Weave } from '../../art/emb.ts';
import * as S from '../../art/shape.ts';
import { STAGES, defineMotif } from '../../art/motifs/index.ts';
import type { Beat } from './directed.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import { PlaceScene } from './place.ts';

export class KeepsakeScene extends PlaceScene {
  /** `id`: which keepsake (see src/content/text/keepsakes.ts). `place`: whose part of the quilt it is in. `does`: what each choice will do, in the words of that file. */
  constructor(app: App, readonly id: string, readonly place: BiomeId, readonly does: readonly (readonly string[])[], readonly seed: number) {
    super(app, { ...DEFAULT_MOOD }, (e) => {
      e.fabric(S.rect(-900, -600, 1800, 1200), { color: 0xd9ccb0, weave: Weave.Linen, puff: 0, shadow: 0 });
    }, [-900, -600, 1800, 1200], [640, 560]);
    this.pose.x = -190;
    this.pose.y = 150;
    this.pose.scale = 1.6;
    this.pose.set = 'dollL';
    defineMotif(app.r.atlas, id);
  }

  protected paint(b: Batch): void {
    if (this.app.r.atlas.has(`motif/${this.id}/${STAGES}`)) b.draw(`motif/${this.id}/${STAGES}`, 40, -20, { sx: 2.2 });
    this.doll(b);
  }
  protected lamps(): void {
    this.app.r.light(120, -160, 160, 900, 0xffc488, 0.7);
  }

  protected *react(_i: number): Beat {
    yield* this.wait(0.7);
  }
}
