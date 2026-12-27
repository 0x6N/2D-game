// Nell's hand on stage: where it is, what it is doing, and how it gets from one place to the next.
import type { Batch } from '../gfx/batch.ts';
import { Rig } from './rigs.ts';
import { nellHand, type NellPose } from '../art/nell.ts';
import { damp } from '../core/math.ts';

export class Hand {
  x = 900;
  y = -900;
  pose: NellPose = 'flat';
  press = 0;
  scale = 1;
  rot = 0;
  a = 1;
  on = false;
  /** Lets the script ask for a lean and have it arrive softly. */
  leaning = 0;
  private readonly rig = new Rig();

  /** Out of frame, up and to the right: where the arm comes from. */
  away(x: number, y: number): this {
    this.x = x + 760;
    this.y = y - 980;
    return this;
  }
  update(dt: number): void {
    this.press = damp(this.press, this.leaning, 9, dt);
  }
  draw(b: Batch, t: number): void {
    if (!this.on || this.a <= 0) return;
    this.rig.at(b, this.x, this.y, this.scale, 1, this.rot, { a: this.a });
    nellHand(this.rig, this.pose, t, this.press);
  }
}
