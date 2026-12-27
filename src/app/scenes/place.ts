// The quiet squares: a cup of tea, a stall, and whatever somebody left lying about. Each is a small place with her standing in it.
// The card that does the asking stands to one side (below, when the screen is held upright), and the place is in full view beside it.
//
// A place says three things: what it looks like (a recipe for the cloth, and paint()), how she comes in (enter()), and what is to be seen of
// each choice once it has been made (react()). What the choice is worth is none of its business: that is src/app/night.ts.
import type { App } from '../app.ts';
import type { Emb } from '../../art/emb.ts';
import type { Mood } from '../../gfx/renderer.ts';
import type { Batch } from '../../gfx/batch.ts';
import { clamp, damp } from '../../core/math.ts';
import { type DollPose, drawDoll } from '../../view/rigs.ts';
import { dress } from '../../art/coats.ts';
import type { Beat } from './directed.ts';
import { Tableau } from './tableau.ts';
import type { Spot } from '../overlays.ts';

export abstract class PlaceScene extends Tableau {
  /** Pocket. Units are the scene's own; `scale` 1 is as big as she is in a fight. 'dollL' is the close-up bake, for scales over 1.4. */
  protected readonly pose: DollPose = { x: 0, y: 0, aim: 0.8, face: 0, run: 0, walk: 0, lunge: 0, lungeAng: 0, land: 0, hurt: 0, pull: 0, dead: 0, t: 0, lean: 0, scale: 1 };
  private came: () => void = () => undefined;
  /** Resolves when she has come in and it is time to ask. */
  readonly ready = new Promise<void>((done) => (this.came = done));

  /** `see`: how much of the scene, centred on (0,0), must be in view beside the card. */
  constructor(app: App, mood: Mood, recipe: (e: Emb) => void, rect: readonly [x: number, y: number, w: number, h: number], private readonly see: readonly [w: number, h: number], seed = 7, ppu = 1.6) {
    super(app, mood, recipe, rect, seed, ppu);
    this.through = true;
    // This is an ordinary night: she has on whatever she has on.
    dress(app.r.atlas, app.coat);
    this.look();
    this.begin(this.arrive());
  }

  private *arrive(): Beat {
    // (One frame, so that whoever is building this has finished.)
    yield;
    yield* this.enter();
    this.came();
  }
  /** Coming in. Short: this is the hundredth cup of tea for somebody. */
  protected *enter(): Beat {
    yield* this.wait(0.45);
  }
  /** Which option of the card is being pointed at, from the top; -1 before anything has been. Let the place show it: she looks that way, the thing lifts off the counter. */
  at = -1;
  /** The things themselves, where they stand: which option each is, its middle, and how far it goes to either side. The smaller ones first. */
  protected things(): readonly Spot[] {
    return [];
  }
  /** The same, on the screen: for pointing at them instead of at the card. */
  readonly spots = (): Spot[] => {
    const [x0] = this.app.toScreen(0, 0), k = this.app.toScreen(100, 0)[0] / 100 - x0 / 100;
    return this.things().map((s) => {
      const [x, y] = this.app.toScreen(s.x, s.y);
      return { i: s.i, x, y, w: s.w * k, h: s.h * k };
    });
  };
  /** What came of it, for everybody to see: a second or two. `i` is the option taken, from the top; -1 is going away again. */
  protected abstract react(i: number): Beat;

  /** Plays react(i) to its end. */
  show(i: number): Promise<void> {
    this.busy++;
    return new Promise((done) => {
      const then = this.react(i), over = (): void => {
        if (!--this.busy) this.rush = 1;
        done();
      };
      this.also((function* (): Beat {
        yield* then;
        over();
      })());
    });
  }
  /** How many answers are being shown. Somebody in a hurry can have bought two things. */
  private busy = 0;
  private rush = 1;

  /** Anybody who has seen it before may hurry it along. */
  override update(dt: number): void {
    const n = this.app.input;
    if (this.busy && !this.app.ui.modal && (n.take('interact') || n.take('lunge') || n.take('pull'))) this.rush = 4;
    super.update(dt * this.rush);
  }

  /**
   * The part of the window that is hers: of its width, or of its height when it is held upright. A card is as wide as its letters want it to be, so now and
   * then somebody looks where it has really got to. With no card up there is no hurry to be anywhere else.
   */
  private free = 0;
  private freeTo = 0;
  private asked = 0;
  /** Puts (0,0) in the middle of whatever the card leaves free. */
  private look(dt = 0): void {
    const r = this.app.r, up = r.width < r.height, usual = up ? 0.54 : 0.62, [w, h] = this.see;
    if ((this.asked -= dt) <= 0) {
      this.asked = 0.25;
      const b = this.app.ui.aside ? document.querySelector('.panel.aside')?.getBoundingClientRect() : undefined;
      if (b && b.width > 0) this.freeTo = clamp((up ? b.top / window.innerHeight : b.left / window.innerWidth) - 0.012, 0.4, usual);
    }
    this.free = this.free ? damp(this.free, this.freeTo || usual, 9, dt) : usual;
    const fw = up ? 1 : this.free, fh = up ? this.free : 1, z = (this.cam.zoom = Math.min((r.viewW * fw) / w, (r.viewH * fh) / h));
    this.cam.x = up ? 0 : ((0.5 - fw / 2) * r.viewW) / z;
    this.cam.y = up ? ((0.5 - fh / 2) * r.viewH) / z : 0;
  }
  protected override draw(dt: number): void {
    this.look(dt);
    super.draw(dt);
  }

  protected doll(b: Batch): void {
    const q = this.pose;
    q.t = this.t;
    b.shadow('blob', q.x + 3 * q.scale, q.y + 25 * q.scale, { sx: 1.1 * q.scale }, 0.45, 1.6);
    drawDoll(this.rig, b, q, {});
  }
}
