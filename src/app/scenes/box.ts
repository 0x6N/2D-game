// The sewing box: walk about, talk to the neighbours, and go to bed (that is, to work).
import type { App, Scene } from '../app.ts';
import type { World } from '../../sim/world.ts';
import { DT, noInput } from '../../sim/types.ts';
import { WorldView } from '../../view/worldview.ts';
import { DEFAULT_MOOD, type Mood } from '../../gfx/renderer.ts';
import { BOX_FLOOR } from '../../art/box.ts';
import { QUILT_EDGE, RESIDENTS, boxWorld } from '../../content/box.ts';
import type { NpcId } from '../../content/text/types.ts';
import { h, rich } from '../../ui/kit.ts';
import { clamp, dist } from '../../core/math.ts';
import { keyName } from '../input.ts';
import { Foley } from '../../audio/foley.ts';
import { drawText } from '../../view/numbers.ts';

export const BOX_MOOD: Mood = {
  ...DEFAULT_MOOD, ambient: 0x7d82b0, ambientK: 0.42, key: 0xffcf94, keyK: 0.82, keyDir: [0.62, -0.5, 0.6], void0: 0x0b0914, void1: 0x1d1420,
  lift: [0.005, 0, 0.012], gain: [1.05, 1, 0.94], sat: 1.05, contrast: 1.05, vignette: 0.56, bloom: 0.36,
};

export interface BoxOpts {
  present: NpcId[];
  /** Neighbours with something new to say. */
  news: (id: NpcId) => boolean;
  names: Record<NpcId, string>;
  onTalk: (id: NpcId) => void;
  onQuilt: () => void;
  onPause: () => void;
  /** Asleep on arrival: the morning after. */
  waking: boolean;
}

export class BoxScene implements Scene {
  readonly world: World;
  readonly view: WorldView;
  private readonly inp = noInput();
  private readonly foley: Foley;
  private readonly tag: HTMLElement;
  private acc = 0;
  private t = 0;
  private near: NpcId | 'quilt' | null = null;
  private news = new Set<NpcId>();
  private newsT = 0;

  constructor(private readonly app: App, private readonly o: BoxOpts) {
    app.r.mood = { ...BOX_MOOD };
    this.world = boxWorld(o.present);
    this.view = new WorldView(app.r, this.world, BOX_FLOOR, 21);
    this.view.faded = 0;
    this.view.fixedCam = { x: 0, y: -30, zoom: 0.92 };
    this.view.asleep = o.waking;
    this.foley = new Foley(app.audio, this.world, () => 0, () => 640);
    this.tag = h('div', { class: 'prompt neartag' });
    app.ui.root.append(this.tag);
    this.view.overlay = (b) => {
      // A small floating button over anyone with news.
      for (const r of RESIDENTS) if (this.news.has(r.id)) {
        // The cat is a landscape: hers goes between the ears.
        const cat = r.id === 'cat', x = cat ? 496 : r.x, y = (cat ? -275 : r.y - r.r * 1.2 - 66) - Math.abs(Math.sin(this.t * 2.6 + r.x)) * 7;
        b.draw('pick/button1', x, y, { rot: Math.sin(this.t * 2 + r.x) * 0.2, sx: 1.15, glow: 0.35 });
      }
      void drawText;
    };
  }

  dispose(): void {
    this.view.dispose();
    this.tag.remove();
  }
  pause(): void {
    this.o.onPause();
  }

  update(dt: number): void {
    const w = this.world, app = this.app;
    this.t += dt;
    if (!app.ui.modal) {
      app.hands(this.inp, w);
      if (this.view.asleep) {
        if (this.t > 0.9 && (this.inp.mx || this.inp.my || this.inp.lunge)) this.view.asleep = false;
        this.inp.mx = this.inp.my = 0;
        this.inp.lunge = this.inp.pull = false;
      }
      const click = this.inp.lunge && app.input.device !== 'kbm';
      this.acc += dt;
      let n = 0;
      while (this.acc >= DT && n++ < 12) {
        this.acc -= DT;
        w.step(this.inp);
        this.inp.lunge = this.inp.pull = this.inp.notion = false;
      }
      for (const e of w.events) this.foley.on(e);
      this.view.consume(w.events);
      w.events.length = 0;
      const p = w.player;
      let best: NpcId | 'quilt' | null = dist(p.x, p.y, QUILT_EDGE.x, QUILT_EDGE.y) < QUILT_EDGE.reach ? 'quilt' : null, bd = best ? 60 : Infinity;
      for (const r of RESIDENTS) {
        if (!this.o.present.includes(r.id)) continue;
        const d = dist(p.x, p.y, r.x, r.y) - r.r;
        if (d < r.reach && d < bd) {
          bd = d;
          best = r.id;
        }
      }
      if (best !== this.near) {
        this.near = best;
        this.tag.classList.remove('rise');
        void this.tag.offsetWidth;
        this.tag.classList.add('rise');
        const d = app.input.device, k = d === 'pad' ? 'A' : d === 'touch' ? 'Tap' : keyName(app.input.binds.interact[0]!);
        this.tag.replaceChildren(...(best ? rich(best === 'quilt' ? `[[${k}]] Go to bed` : best === 'cat' ? `[[${k}]] Pet Herringbone` : `[[${k}]] ${this.o.names[best]}`) : []));
        this.tag.style.display = best ? '' : 'none';
        this.tag.onclick = () => this.act();
        this.tag.classList.toggle('on', d === 'touch');
      }
      if (this.near && (app.input.take('interact') || (click && app.input.device === 'pad'))) this.act();
      this.newsT -= dt;
      if (this.newsT <= 0) {
        this.newsT = 0.5;
        this.news = new Set(this.o.present.filter((i) => this.o.news(i)));
      }
      this.foley.update(dt);
    }
    app.audio.mix({ main: 1, lift: app.ui.modal ? 1 : 0.15 }, 0.8);
    this.view.frame(clamp(this.acc / DT, 0, 1), dt, { hud: false });
  }

  private act(): void {
    const n = this.near;
    if (!n || this.app.busy) return;
    this.app.input.flush();
    if (n === 'quilt') this.o.onQuilt();
    else this.o.onTalk(n);
  }
}
