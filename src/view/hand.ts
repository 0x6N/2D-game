// Nell's hand on stage: where it is, what it is doing, and how it gets from one place to the next.
import type { Batch } from '../gfx/batch.ts';
import { Rig } from './rigs.ts';
import { type Cotton, nellHand, type NellPose } from '../art/nell.ts';
import { damp } from '../core/math.ts';

export class Hand {
  x = 900;
  y = -900;
  pose: NellPose = 'flat';
  press = 0;
  scale = 1;
  rot = 0;
  /** -1 for her left hand, which comes from the other side. */
  flip: 1 | -1 = 1;
  a = 1;
  on = false;
  /** Lets the script ask for a lean and have it arrive softly. */
  leaning = 0;
  /** What is in the needle. */
  cotton: Cotton = 'red';
  private readonly rig = new Rig();

  /** Out of frame, up and to the side its arm comes from. */
  away(x: number, y: number): this {
    this.x = x + 760 * this.flip;
    this.y = y - 980;
    return this;
  }
  update(dt: number): void {
    this.press = damp(this.press, this.leaning, 9, dt);
  }
  /** `holding` draws what she has hold of: between palm and fingers, or on its own when she is not there. */
  draw(b: Batch, t: number, holding?: () => void): void {
    if (!this.on || this.a <= 0) return void holding?.();
    this.rig.at(b, this.x, this.y, this.scale, this.flip, this.rot, { a: this.a });
    nellHand(this.rig, this.pose, t, this.press, holding, this.cotton);
  }
}
