// A fight (or any other place you can run about in).
import type { App, Scene } from '../app.ts';
import type { World } from '../../sim/world.ts';
import { DT, noInput } from '../../sim/types.ts';
import { WorldView } from '../../view/worldview.ts';
import type { FloorPalette } from '../../art/floors.ts';
import { Hud } from '../../ui/hud.ts';
import { h, rich } from '../../ui/kit.ts';
import { clamp } from '../../core/math.ts';
import type { SimEvent } from '../../sim/events.ts';
import type { Mood } from '../../gfx/renderer.ts';

export interface RoomOpts {
  palette: FloorPalette;
  mood: Mood;
  seed: number;
  buttons: number;
  /** Shown once the square is mended. */
  caption?: string;
  onClear: (r: RoomResult) => void;
  onDeath: (r: RoomResult) => void;
  onPause: () => void;
  onEvents?: (e: readonly SimEvent[]) => void;
}
export interface RoomResult {
  world: World;
  time: number;
  /** The thread path that shut the last tear, in 0..1 space. */
  stitch: number[] | null;
}

export class RoomScene implements Scene {
  readonly view: WorldView;
  readonly hud: Hud;
  private acc = 0;
  private readonly inp = noInput();
  private endT = -1;
  private deadT = -1;
  private done = false;
  private caption: HTMLElement | null = null;
  private pts: number[] | null = null;
  private won: number[] | null = null;
  paused = false;
  time = 0;

  constructor(private readonly app: App, readonly world: World, private readonly o: RoomOpts) {
    app.r.mood = { ...o.mood };
    this.view = new WorldView(app.r, world, o.palette, o.seed);
    this.view.shakeScale = app.settings.shake;
    this.hud = new Hud(app.ui, o.buttons);
  }

  dispose(): void {
    this.view.dispose();
    this.hud.dispose();
    this.caption?.remove();
  }

  pause(): void {
    if (!this.done && this.world.player.state !== 'dead') this.o.onPause();
  }

  private result(): RoomResult {
    return { world: this.world, time: this.time, stitch: this.won };
  }

  update(dt: number): void {
    const w = this.world, app = this.app, live = !this.paused && !app.ui.modal;
    if (live) {
      const [sx, sy] = app.toScreen(w.player.x, w.player.y - 8);
      app.input.sample(this.inp, sx, sy);
      this.acc += dt * app.settings.speed;
      let n = 0;
      while (this.acc >= DT && n++ < 12) {
        this.acc -= DT;
        w.step(this.inp);
        this.inp.lunge = this.inp.pull = this.inp.notion = false;
        if (!w.cleared) this.time += DT;
      }
      if (n >= 12) this.acc = 0;
      if (w.events.length) {
        for (const e of w.events) this.on(e);
        this.view.consume(w.events);
        this.o.onEvents?.(w.events);
        w.events.length = 0;
      }
      this.hud.update(w);
      this.flow(dt);
    }
    this.view.frame(live ? clamp(this.acc / DT, 0, 1) : 1, live ? dt : 0);
  }

  private on(e: SimEvent): void {
    if (e.e === 'pull') this.pts = this.world.cinches.find((c) => c.id === e.id)?.pts ?? null;
    else if (e.e === 'mend' && e.last && this.pts) {
      const a = this.world.arena, k = 1 / Math.max(a.w, a.h);
      this.won = this.pts.map((v) => Math.round((v * k + 0.5) * 1000) / 1000);
    } else if (e.e === 'clear') this.endT = 0;
    else if (e.e === 'die!') this.deadT = 0;
    if (e.e === 'hurt') app_rumble(this.app, 0.9, 0.5, 170);
    else if (e.e === 'knot') app_rumble(this.app, Math.min(1, 0.2 + e.n * 0.1), 0.3, 110);
    else if (e.e === 'pierce') app_rumble(this.app, 0, 0.25, 30);
  }

  private flow(dt: number): void {
    if (this.endT >= 0) {
      this.endT += dt;
      if (this.endT > 0.7 && !this.caption && this.o.caption) {
        this.caption = h('div', { class: 'caption rise' }, rich(this.o.caption));
        this.app.ui.root.append(this.caption);
      }
      const skip = this.endT > 1.5 && (this.inp.lunge || this.app.input.take('interact'));
      if (!this.done && (this.endT > (this.o.caption ? 3.5 : 1.8) || skip) && !this.world.pickups.length) {
        this.done = true;
        this.o.onClear(this.result());
      }
    }
    if (this.deadT >= 0) {
      this.deadT += dt;
      if (!this.done && this.deadT > 2.3) {
        this.done = true;
        this.o.onDeath(this.result());
      }
    }
  }
}

const app_rumble = (a: App, s: number, w: number, ms: number): void => {
  if (a.settings.rumble) a.input.rumble(s, w, ms);
};
