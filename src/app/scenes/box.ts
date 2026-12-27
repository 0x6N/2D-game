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
  /** What there is to do with them once they have had their say, or ''. */
  trade: (id: NpcId) => string;
  onQuilt: () => void;
  onPause: () => void;
  /** Asleep on arrival: the morning after. */
  waking: boolean;
  /** Said once she has her eyes open, a line at a time. */
  hello?: readonly string[];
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
  private tagged = '';
  private news = new Set<NpcId>();
  private newsT = 0;
  /** Leaning on the cat. */
  private petting: { t: number; still: number; line: string; el: HTMLElement | null; done: () => void } | null = null;
  private close = 0;

  constructor(private readonly app: App, private readonly o: BoxOpts) {
    app.r.mood = { ...BOX_MOOD };
    this.world = boxWorld(o.present);
    this.view = new WorldView(app.r, this.world, BOX_FLOOR, 21);
    this.view.faded = 0;
    this.view.fixedCam = this.frame();
    this.view.asleep = o.waking;
    this.foley = new Foley(app.audio, this.world, () => 0, () => 640);
    this.tag = h('div', { class: 'prompt neartag' });
    app.ui.root.append(this.tag);
    this.view.overlay = (b) => {
      // A small floating button over anyone with news.
      const shy = 1 - Math.min(1, this.close * 2.2);
      if (shy > 0.02) for (const r of RESIDENTS) if (this.news.has(r.id)) {
        // The cat is a landscape: hers goes between the ears.
        const cat = r.id === 'cat', x = cat ? 496 : r.x, y = (cat ? -275 : r.y - r.r * 1.2 - 66) - Math.abs(Math.sin(this.t * 2.6 + r.x)) * 7;
        b.draw('box/news', x, y, { rot: Math.sin(this.t * 2 + r.x) * 0.07, sx: 1.1 * (0.6 + 0.4 * shy), a: shy, glow: 0.12 });
      }
      void drawText;
    };
  }

  dispose(): void {
    this.view.dispose();
    this.app.canvas.style.cursor = '';
    this.hello?.remove();
    this.tag.remove();
    this.petting?.el?.remove();
    this.app.audio.loop('purr', false);
  }

  /** Over to the cat, and lean. Ends when you have had enough, which is up to you. */
  pet(line: string): Promise<void> {
    return new Promise((done) => {
      this.petting = { t: 0, still: 0, line, el: null, done };
      this.tag.style.display = 'none';
    });
  }

  /** All of it at once; or on a screen held upright, where that would be a letterbox, as much as fills it, and it goes along with her. */
  private frame(): { x: number; y: number; zoom: number; tall: boolean } {
    const r = this.app.r, tall = r.height > r.width * 1.1;
    if (!tall) return { x: 0, y: -30, zoom: Math.min(0.92, r.viewW / 1160), tall };
    const zoom = Math.min(1.5, (r.viewH * 0.6) / 640), half = r.viewW / zoom / 2, edge = Math.max(0, 596 - half);
    return { x: clamp(this.world.player.x, -edge, edge), y: 6, zoom, tall };
  }

  private low = 0;
  private look(dt: number): void {
    const k = this.close * this.close * (3 - 2 * this.close);
    // Whoever is talking stands clear of what they are saying.
    const near = RESIDENTS.find((r) => r.id === this.near), low = this.app.ui.modal && near && document.querySelector('.talk') ? Math.max(0, near.y + 10) : 0;
    this.low += (low - this.low) * Math.min(1, dt * 5);
    const f = this.frame(), tall = f.tall;
    this.view.fixedCam = { x: f.x + (448 - f.x) * k, y: f.y + (-104 - f.y) * k + this.low, zoom: f.zoom * (1 + (tall ? 0.16 : 1.03) * k) };
  }
  private lean(dt: number): void {
    const q = this.petting, p = this.world.player, cat = this.world.props.find((o) => o.def.id === 'npc-cat'), inp = this.inp;
    // (Only while there is a cat to be leant on. Otherwise that press was meant for somebody else.)
    const own = !!q && (inp.mx !== 0 || inp.my !== 0 || inp.lunge || inp.pull || this.app.input.take('interact'));
    const want = q ? 1 : 0;
    this.close += (want - this.close) * Math.min(1, dt * (q ? 1.7 : 3));
    const k = this.close * this.close * (3 - 2 * this.close);
    this.app.r.mood = { ...BOX_MOOD, keyK: BOX_MOOD.keyK * (1 - 0.24 * k), bloom: BOX_MOOD.bloom * (1 - 0.35 * k), vignette: BOX_MOOD.vignette + 0.08 * k };
    if (cat) cat.n['pet'] = (cat.n['pet'] ?? 0) + ((q && q.still > 0 ? 1 : 0) - (cat.n['pet'] ?? 0)) * Math.min(1, dt * 2.6);
    if (!q) return;
    q.t += dt;
    const X = 409, Y = -92, dx = X - p.x, dy = Y - p.y, d = Math.hypot(dx, dy);
    inp.lunge = inp.pull = inp.notion = false;
    inp.mx = inp.my = 0;
    if (q.still <= 0 && d > 9 && q.t < 2.5) {
      inp.mx = dx / d;
      inp.my = dy / d;
      return;
    }
    if (q.still === 0) {
      this.view.leaning = { aim: -0.12, by: 0.3 };
      this.app.audio.loop('purr', true, 1);
      this.app.audio.sfx('puff', { gain: 0.35, rate: 0.7 });
    }
    q.still += dt;
    if (q.still > 0.9 && !q.el) {
      q.el = h('div', { class: 'caption rise' }, rich(q.line));
      this.app.ui.root.append(q.el);
    }
    if (q.still > 9 || (own && q.still > 1.6)) {
      const el = q.el;
      el?.classList.add('leave');
      setTimeout(() => el?.remove(), 420);
      this.app.audio.loop('purr', false);
      this.view.leaning = null;
      this.petting = null;
      this.near = null;
      this.app.input.flush();
      q.done();
    }
  }
  pause(): void {
    this.o.onPause();
  }

  private hello: HTMLElement | null = null;
  private helloT = 1.6;
  private helloN = 0;
  /** Where this is, for somebody who has never been here. */
  private greet(dt: number): void {
    const l = this.o.hello;
    // (Whoever she is standing next to goes first: what there is to be done about them is said in the same place.)
    // And while somebody is talking there is nothing to be done about anybody.
    this.tag.style.visibility = this.app.ui.modal ? 'hidden' : '';
    if (this.hello) this.hello.style.visibility = this.near || this.app.ui.modal ? 'hidden' : '';
    if (!l || this.near || this.app.ui.modal || this.helloN > l.length || (this.helloT -= dt) > 0) return;
    this.hello?.remove();
    this.hello = null;
    const s = l[this.helloN++];
    this.helloT = 5.2;
    if (!s) return;
    this.hello = h('div', { class: 'caption rise' }, rich(s));
    this.app.ui.root.append(this.hello);
  }

  update(dt: number): void {
    const w = this.world, app = this.app;
    this.t += dt;
    this.greet(dt);
    if (!app.ui.modal) {
      const at = app.input.device === 'touch' ? app.input.tapAt : app.input.device === 'kbm' ? [app.input.mouseX, app.input.mouseY] as const : null;
      app.hands(this.inp, w);
      this.lead(at, dt);
      if (this.view.asleep) {
        if (this.t > 0.9 && (this.inp.mx || this.inp.my || this.inp.lunge)) this.view.asleep = false;
        this.inp.mx = this.inp.my = 0;
        this.inp.lunge = this.inp.pull = false;
      }
      this.lean(dt);
      const busy = this.petting !== null, click = this.inp.lunge && app.input.device !== 'kbm';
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
      if (busy) best = null;
      const said = `${best}${best && best !== 'quilt' && this.news.has(best)}${app.input.hands}`;
      if (said !== this.tagged) {
        this.tagged = said;
        this.near = best;
        this.tag.classList.remove('rise');
        void this.tag.offsetWidth;
        this.tag.classList.add('rise');
        const d = app.input.device, k = d === 'touch' ? 'Tap' : app.input.label('interact');
        this.tag.replaceChildren(...(best ? rich(best === 'quilt' ? `[[${k}]] Go to bed` : best === 'cat' && !this.news.has('cat') ? `[[${k}]] Pet Herringbone` : this.news.has(best) || !this.o.trade(best) ? `[[${k}]] ${best === 'cat' ? 'Look in on' : 'Talk to'} ${this.o.names[best].replace(/^The /, 'the ')}` : `[[${k}]] ${this.o.names[best]}: *${this.o.trade(best)}*`) : []));
        this.tag.style.display = best ? '' : 'none';
        this.tag.onclick = () => this.act();
        this.tag.classList.toggle('on', d !== 'pad');
        this.tag.classList.toggle('tapme', d === 'touch');
      }
      if (this.near && (app.input.take('interact') || (click && app.input.device === 'pad'))) this.act();
      this.newsT -= dt;
      if (this.newsT <= 0) {
        this.newsT = 0.5;
        this.news = new Set(this.o.present.filter((i) => this.o.news(i)));
      }
      this.foley.update(dt);
    }
    this.look(dt);
    app.audio.mix({ main: 1, lift: app.ui.modal || this.petting ? 1 : 0.15 }, 0.8);
    this.view.frame(clamp(this.acc / DT, 0, 1), dt, { hud: false });
  }

  /** Somebody has been pointed at: then she goes over and sees what they want, and does not run them through. */
  private going: { to: NpcId | 'quilt'; t: number; x: number; y: number; since: number; turn: number } | null = null;
  private over = '';
  private pointed(sx: number, sy: number): NpcId | 'quilt' | null {
    const [ox, oy] = this.app.toScreen(0, 0), k = (this.app.toScreen(100, 0)[0] - ox) / 100, wx = (sx - ox) / k, wy = (sy - oy) / k;
    let best: NpcId | 'quilt' | null = null, bd = Infinity;
    for (const r of RESIDENTS) {
      if (!this.o.present.includes(r.id)) continue;
      // Themselves, standing taller than they are wide; or what is floating over their heads.
      const cat = r.id === 'cat', d = cat ? Math.max(Math.abs(wx - 520) / 1.5, Math.abs(wy + 130)) - 105 : Math.min(Math.hypot(wx - r.x, (wy - r.y + 22) * 0.8) - Math.max(26, r.r) - 12, Math.hypot(wx - r.x, wy - r.y + r.r * 1.2 + 66) - 26);
      if (d < 0 && d < bd) [best, bd] = [r.id, d];
    }
    return best ?? (Math.abs(wx - QUILT_EDGE.x) < 175 && wy < QUILT_EDGE.y + 68 ? 'quilt' : null);
  }
  private lead(at: readonly [number, number] | null, dt: number): void {
    const inp = this.inp, p = this.world.player, who = at && !this.petting ? this.pointed(at[0], at[1]) : null;
    if (this.app.input.device === 'kbm') {
      const c = who ? 'pointer' : '';
      if (c !== this.over) this.app.canvas.style.cursor = this.over = c;
    }
    if (inp.lunge && who && inp.reach !== undefined && !(this.view.asleep && this.t < 0.9)) {
      // (Asleep on the floor? She gets up, and goes over all the same.)
      this.view.asleep = false;
      inp.lunge = false;
      this.going = { to: who, t: 0, x: p.x, y: p.y, since: 0, turn: 0 };
    }
    const g = this.going;
    if (!g) return;
    g.t += dt;
    if (this.petting || inp.mx || inp.my || inp.lunge || inp.pull || g.t > 6) return void (this.going = null);
    if (this.near === g.to) {
      this.going = null;
      return this.act();
    }
    const r = g.to === 'quilt' ? { x: QUILT_EDGE.x, y: QUILT_EDGE.y + 30 } : RESIDENTS.find((q) => q.id === g.to)!, a = Math.atan2(r.y - p.y, r.x - p.x);
    // (Round whatever is in the way: a few steps to one side, and then on.)
    if ((g.since += dt) > 0.3) {
      g.turn = dist(p.x, p.y, g.x, g.y) < 14 ? (g.turn ? -g.turn : 1.25) : g.turn * 0.4;
      [g.x, g.y, g.since] = [p.x, p.y, 0];
    }
    inp.mx = Math.cos(a + g.turn);
    inp.my = Math.sin(a + g.turn);
  }

  private act(): void {
    const n = this.near;
    if (!n || this.app.busy || this.petting) return;
    this.app.input.flush();
    if (n === 'quilt') this.o.onQuilt();
    else this.o.onTalk(n);
  }
}
