// A small stage with no rules on it: one piece of cloth, a lamp, and whatever the script puts there.
import type { App } from '../app.ts';
import { Directed } from './directed.ts';
import type { FloorTex, Mood } from '../../gfx/renderer.ts';
import { Cloth } from '../../gfx/cloth.ts';
import { Ribbons } from '../../gfx/ribbon.ts';
import type { Batch } from '../../gfx/batch.ts';
import { Emb } from '../../art/emb.ts';
import { Rig } from '../../view/rigs.ts';
import { noise1 } from '../../core/rng.ts';

const NONE = new Float32Array(64);
export type CamVec = readonly [number, number, number, number];

export abstract class Tableau extends Directed {
  protected readonly cloth: Cloth;
  protected readonly rb: Ribbons;
  protected readonly rig = new Rig();
  private readonly floor: FloorTex;
  readonly cam = { x: 0, y: 0, zoom: 1 };
  /** What has to be in the picture, wide and high, whatever shape the window has turned into since. */
  protected sees: readonly [number, number] | null = null;
  protected shake = 0;

  constructor(app: App, mood: Mood, recipe: (e: Emb) => void, rect: readonly [x: number, y: number, w: number, h: number], seed = 7, ppu = 1.6) {
    super(app, mood);
    const [x, y, w, h] = rect, e = new Emb(seed, 20000);
    recipe(e);
    this.floor = app.r.bakeFloor(e, x, y, w, h, ppu);
    this.cloth = new Cloth(app.r.gl, x - 30, y - 30, w + 60, h + 60);
    this.rb = Ribbons.of(app.r.gl);
    app.input.flush();
  }

  override dispose(): void {
    super.dispose();
    this.floor.target.dispose();
    this.cloth.dispose();
  }

  /** Keeps at least w by h units in view whatever the window's shape. */
  protected fit(w: number, h: number): number {
    const r = this.app.r;
    return Math.min(r.viewH / h, r.viewW / w);
  }

  /** Draw everything on the cloth. Flush sprites before ribbons that must go over them. */
  protected abstract paint(b: Batch, rb: Ribbons, cv: CamVec): void;
  protected abstract lamps(): void;

  protected draw(dt: number): void {
    const r = this.app.r, c = r.cam;
    r.time = this.t;
    if (this.sees) this.cam.zoom = this.fit(...this.sees);
    this.cloth.update(dt);
    this.shake = Math.max(0, this.shake - dt * 1.7);
    const s = this.shake * this.shake * 13 * this.app.settings.shake;
    c.x = this.cam.x;
    c.y = this.cam.y;
    c.zoom = this.cam.zoom;
    c.sx = noise1(this.t * 26, 1) * s;
    c.sy = noise1(this.t * 26, 2) * s;
    r.post.aberration = 0;
    r.post.hurt = 0;
    r.beginMaterials();
    r.drawFloor(this.floor, this.cloth, 0, NONE, 0);
    const cv = r.camVec();
    this.paint(r.batch, this.rb, cv);
    r.batch.flush(cv);
    this.rb.flush(cv);
    this.lamps();
    r.finish();
  }
}
