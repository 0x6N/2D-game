// Boot, the frame loop, and which scene is on.
import { dress } from '../art/coats.ts';
import { Renderer } from '../gfx/renderer.ts';
import { Snapshots } from '../gfx/snapshot.ts';
import { registerArt } from '../art/registry.ts';
import { UI, h } from '../ui/kit.ts';
import { Input } from './input.ts';
import { type Settings, loadSettings, saveJson, store } from './settings.ts';
import type { RunState } from '../run/types.ts';
import { damp } from '../core/math.ts';
import { Audio } from '../audio/audio.ts';
import type { World } from '../sim/world.ts';
import type { PlayerInput } from '../sim/types.ts';
import { CREATURE_ART, PROP_ART } from '../art/creatures/index.ts';

export interface Scene {
  update(dt: number): void;
  dispose(): void;
  /** Escape / Start pressed with nothing else open. */
  /** `away`: nobody asked for it. The window has lost them for a moment, or the screen has gone off. */
  pause?(away?: boolean): void;
  /** Where the knob for the menu goes, for thumbs: in a fight under the buttons, otherwise in the left-hand corner. Null: nowhere. */
  readonly menuAt?: 'left' | 'right' | null;
  /** What is on it. Where there is nothing to stop, only something to leave, that is a cross. */
  readonly menuIs?: string;
  /** In the thick of something: not the moment to slide things in front of it. */
  readonly tense?: boolean;
}

/** What some creatures throw, or come apart into. */
const THROWS: Record<string, string[]> = { dandelion: ['seed'], horse: ['horsefront', 'horseback'], horsefront: ['horse'] };
/** Sprites wanted in any square at all. */
const ALWAYS = /^(doll|fx|deco|g|mat|fig|w|swatch|order|pick|pat|cry)\/|^pin\/spent$|^lint\/body$/;

export class App {
  readonly r: Renderer;
  readonly ui: UI;
  readonly snaps: Snapshots;
  readonly input: Input;
  readonly audio = new Audio();
  settings: Settings;
  scene: Scene | null = null;
  run: RunState | null = null;
  private last = 0;
  private fadeTo = 1;
  private fadeNow = 1;
  private onFaded: (() => void) | null = null;
  /** What the governor makes of this machine. Remembered, or every evening would begin with ten bad seconds. */
  private autoScale = 1;
  /** Test hook: when set, the loop is driven from outside. */
  manual = false;
  dpr = 1;
  /** When set, a bot plays every fight (testing, attract mode). */
  autopilot: ((w: World) => PlayerInput) | null = null;

  constructor(readonly canvas: HTMLCanvasElement, readonly host: HTMLElement) {
    this.settings = loadSettings();
    const found = Number(store.get('scale') ?? 1);
    if (found > 0.4 && found < 1) this.autoScale = this.pace.from = found;
    this.r = new Renderer(canvas, 2.25);
    registerArt(this.r.atlas);
    this.snaps = new Snapshots(this.r.gl, this.r.stitch);
    this.ui = new UI(host, this.snaps, this.r.atlas);
    this.ui.root.append(this.curtain, this.knob);
    for (const t of ['touchstart', 'mousedown'] as const) this.knob.addEventListener(t, (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!this.ui.modal) this.scene?.pause?.();
    }, { passive: false });
    this.wayBack();
    this.input = new Input(canvas);
    this.input.onScroll = (px) => void this.ui.scroll(px);
    this.ui.onClear = () => this.input.flush();
    this.input.onUi = (a, card = a) => {
      if (this.ui.action(card)) {
        if (card === 'ok') this.input.answered = true;
        return;
      }
      // (B on a pad is for putting cards away. With none on the table it is for pulling the thread.)
      if (a === 'pause' || (a === 'back' && this.input.device !== 'pad')) this.scene?.pause?.();
    };
    for (const t of ['pointerdown', 'keydown', 'touchend'] as const) window.addEventListener(t, () => this.audio.unlock());
    this.audio.prime('title');
    this.ui.onSound = (id) => {
      this.ui.heard = performance.now();
      this.audio.sfx(id, { bus: 'ui' });
    };
    this.apply();
    this.resize();
    let upright = window.innerHeight > window.innerWidth;
    window.addEventListener('resize', () => {
      this.resize();
      // Turning a telephone round takes both thumbs off it.
      const now = window.innerHeight > window.innerWidth;
      if (now !== upright && this.input.device === 'touch' && this.scene?.tense) away();
      upright = now;
    });
    const away = (): void => {
      // Looked away while the next place was still opening: stop there as soon as it has.
      if (this.busy) this.looked = false;
      else if (!this.manual && !this.autopilot && !this.ui.modal) this.scene?.pause?.(true);
    };
    window.addEventListener('blur', away);
    window.addEventListener('focus', () => (this.looked = true));
    // Nobody can play with a pad that has gone.
    window.addEventListener('gamepaddisconnected', () => {
      if (this.input.device === 'pad') away();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) away();
      this.audio.sleep(document.hidden);
    });
    // The graphics can be taken away at any time (a driver restart, a tablet asleep). The night is saved at every map.
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this.lost) return;
      this.lost = true;
      this.lostAt = this.input.presses;
      this.board('The lamp went out. It does that.', 'Light it again', 'Your night is safe as far as the last square you mended.');
    });
  }
  /** Words on the dark, when there is nothing left to draw them on. */
  private board(what: string, again: string, but: string): void {
    this.host.append(h('div', { id: 'boot' }, h('div', null, h('p', null, what), h('button', { style: { 'font-size': '1.2em', 'text-decoration': 'underline' }, onclick: () => location.reload() }, again), h('p', { style: { opacity: '.7' } }, but))));
  }
  private lost = false;
  private lostAt = 0;
  private looked = true;

  apply(): void {
    const s = this.settings;
    this.input.binds = s.binds;
    this.input.aimMode = s.aimMode;
    this.input.assistScale = s.assist * 2;
    this.input.holdToRepeat = s.holdRepeat;
    this.input.padBinds = s.pad;
    this.input.swapSticks = s.swapSticks;
    this.input.lefty = s.lefty;
    this.input.thumbs = s.thumbs;
    this.input.leanOn = s.holdThumb;
    document.documentElement.classList.toggle('lefty', s.lefty);
    document.documentElement.style.setProperty('--thumb', String(s.thumbs));
    this.r.batch.flashes = s.flash;
    this.letters();
    document.documentElement.classList.toggle('calm', s.calm);
    this.audio.volumes(s.master, s.music, s.sfx);
    saveJson('settings', s);
  }

  /** Letters are as big as was asked for, and never smaller than can be read: on a phone everything else shrinks further than they do. */
  private letters(): void {
    const w = window.innerWidth, h = window.innerHeight, u = w < h ? Math.min(w / 620, h / 1000) : Math.min(w / 1280, h / 720);
    document.documentElement.style.setProperty('--text', String(Math.round(this.settings.textScale * Math.min(1.45, Math.max(1, 0.74 / u)) * 100) / 100));
  }

  resize(): void {
    this.letters();
    const q = this.settings.quality;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const k = q === 'auto' ? Math.min(this.dpr, 1.5) * this.autoScale : Math.min(this.dpr, q === 'low' ? 0.75 : q === 'medium' ? 1 : 2);
    // (There is a smallest it can be. It has to be that in both directions at once, or it is out of shape, and nothing is where it looks as if it is.)
    const f = Math.max(k, 320 / window.innerWidth, 180 / window.innerHeight), w = Math.round(window.innerWidth * f), h = Math.round(window.innerHeight * f);
    this.canvas.width = w;
    this.canvas.height = h;
    this.r.resize(w, h);
  }

  /** CSS-pixel position of a world point. */
  toScreen(x: number, y: number): [number, number] {
    const [sx, sy] = this.r.worldToScreen(x, y);
    return [(sx * window.innerWidth) / this.canvas.width, (sy * window.innerHeight) / this.canvas.height];
  }

  /** Reads the player's hands for a world: where the cursor is also says how far to lunge. */
  hands(inp: PlayerInput, w: World): PlayerInput {
    this.input.cloth = (x, y) => {
      const k = this.canvas.width / window.innerWidth, [wx, wy] = this.r.screenToWorld(x * k, y * k), q = w.arena.resolve(wx, wy, 0.1);
      return Math.hypot(q.x - wx, q.y - wy) < 34;
    };
    const p = w.player, [sx, sy] = this.toScreen(p.x, p.y - 8);
    this.input.sample(inp, sx, sy);
    const px = this.input.reachPx;
    inp.reach = px === null ? undefined : (px * this.r.viewH) / this.r.cam.zoom / window.innerHeight;
    return inp;
  }

  /** Sews everything these creatures and props are made of before they are needed. */
  warm(ids: Iterable<string>, sprites: readonly string[] = []): void {
    const names = new Set<string>(sprites);
    // And whatever they throw, or turn into.
    const all = [...ids].map((id) => id.replace('*', ''));
    for (const id of [...all, ...all.flatMap((id) => THROWS[id] ?? [])]) for (const list of [CREATURE_ART.get(id)?.recipes, PROP_ART.get(id)?.recipes]) for (const n of Object.keys(list ?? {})) names.add(n);
    // Every figure, number and mark that a fight can call for as well. Sewing one of them in the middle of things costs a frame.
    this.r.atlas.warm((n) => names.has(n) || ALWAYS.test(n));
  }

  /** What Pocket has on over the coat (art/coats.ts). Story scenes take it off again. */
  coat = '';

  /** Something slow to get out of the way the next time the lights are down. */
  meanwhile: (() => void) | null = null;

  /** Does something that leads on to somewhere else. If that comes apart before it gets there, it is seen to like any other fall, once whoever asked is out of the way. */
  attempt(f: () => void): void {
    try {
      f();
    } catch (e) {
      queueMicrotask(() => this.stuck(e));
    }
  }
  /** Fade out, swap, fade in. */
  go(make: () => Scene, speed = 1): void {
    this.fadeTo = 1;
    this.fadeSpeed = 9 * speed;
    this.onFaded = () => {
      this.scene?.dispose();
      this.scene = null;
      // Between scenes is the time to clear the sewing table.
      if (this.r.atlas.fill > 0.66) this.r.atlas.reset();
      this.input.flush();
      dress(this.r.atlas, this.coat);
      this.meanwhile?.();
      this.meanwhile = null;
      try {
        this.scene = make();
      } catch (e) {
        return this.stuck(e);
      }
      this.fadeTo = 0;
      if (!this.looked && !this.manual && !this.autopilot) {
        this.looked = true;
        this.scene.pause?.(true);
      }
    };
    if (!this.scene) {
      this.fadeNow = 1;
      const f = this.onFaded;
      this.onFaded = null;
      f();
    }
  }
  /** Something that cannot be got into, or cannot go on. Better to be put back at the front door than left in the dark. */
  onStuck: (() => void) | null = null;
  private falls = 0;
  private steady = 0;
  private stuck(e: unknown): void {
    console.error(e);
    this.scene?.dispose();
    this.scene = null;
    this.trips = 0;
    // Whatever it had hung up before it fell.
    this.ui.clear();
    for (const e of [...this.ui.root.children]) if (e !== this.curtain && e !== this.knob) e.remove();
    if (++this.falls <= 2 && this.onStuck) return this.onStuck();
    // Not even the front door.
    if (this.lost) return;
    this.lost = true;
    this.lostAt = this.input.presses;
    this.board('This is not supposed to happen.', 'Start again', 'Everything up to the last square you mended is safe.');
  }
  /** Frames in a row that have gone wrong. One is a hiccup. */
  private trips = 0;
  private readonly curtain = h('div', { class: 'curtain' });
  readonly knob = h('div', { class: 'tbtn on tpause', style: { display: 'none' } }, h('span', null, 'II'));
  private knobAt: string | null = null;
  private showKnob(): void {
    const s = this.scene, at = this.input.device !== 'touch' || !s?.pause || s.menuAt === null || this.ui.modal || this.busy ? null : s.menuAt ?? 'left';
    if (at === this.knobAt) return;
    this.knobAt = at;
    this.knob.firstElementChild!.textContent = s?.menuIs ?? 'II';
    this.knob.style.display = at ? '' : 'none';
    this.ui.root.classList.toggle('knobbed', at === 'right');
    this.knob.classList.toggle('left', at === 'left');
  }

  /** The back button on a phone is Escape. It is only the way out from the title, where there is nothing to lose. */
  private wayBack(): void {
    let armed = false;
    // (Browsers do not count a page's own history until somebody has touched the page since.)
    window.addEventListener('pointerup', () => {
      if (armed || this.input.device !== 'touch') return;
      armed = true;
      history.pushState({ whipstitch: 1 }, '');
    });
    window.addEventListener('popstate', () => {
      if (!armed) return;
      armed = false;
      if (this.ui.modal) this.ui.action('back');
      else if (this.scene?.menuAt === null) history.back();
      else this.scene?.pause?.();
    });
  }
  private fadeSpeed = 9;
  get busy(): boolean {
    return this.onFaded !== null;
  }

  start(): void {
    const tick = (t: number): void => {
      requestAnimationFrame(tick);
      if (this.lost) {
        // Any button at all lights it again.
        const n = this.input.presses;
        this.input.poll(0.016);
        if (this.input.presses !== n || this.input.presses > this.lostAt) location.reload();
        return;
      }
      if (this.manual) return;
      const real = (t - this.last) / 1000 || 0.016;
      this.last = t;
      this.govern(real);
      this.frame(Math.min(0.05, real));
    };
    requestAnimationFrame(tick);
  }

  private readonly pace = { n: 0, sum: 0, slow: 0, was: 0, vain: 0, from: 1, done: false, good: 0, cap: 1, age: 99 };
  /**
   * Quietly lowers the resolution if the machine cannot keep up, a second at a time, and sees whether that helped.
   * If it never does, then the picture was not the trouble (a screen that only does thirty, a laptop saving its battery), and it is put back as it was.
   * One bad second is a hiccup, and says nothing: three together are the machine. A size that turned out too much the moment it was tried again is not tried a third time.
   */
  private govern(dt: number): void {
    const g = this.pace;
    if (this.settings.quality !== 'auto' || document.hidden || g.done) return;
    // Something was being fetched or sewn: not a fair sample.
    if (dt > 0.2 || this.busy) {
      g.n = g.sum = 0;
      return;
    }
    g.sum += dt;
    if (++g.n < 60) return;
    const mean = g.sum / g.n;
    g.n = g.sum = 0;
    g.age++;
    if (g.was) {
      if (mean < g.was * 0.93 || mean < 0.0171) {
        g.vain = 0;
        g.from = this.autoScale;
      } else if (++g.vain >= 3) {
        g.done = true;
        this.autoScale = g.from;
        return this.resize();
      }
      g.was = 0;
    }
    if (mean > 0.0178) {
      g.good = 0;
      if (++g.slow < (mean > 0.03 ? 1 : 3) || this.autoScale < 0.46) return;
      if (g.age <= 6) g.cap = this.autoScale * 0.8;
      g.slow = 0;
      g.was = mean;
      this.autoScale *= 0.8;
      return this.resize();
    }
    g.slow = 0;
    if (mean > 0.0175 || ++g.good < 20) return;
    // Twenty quiet seconds. This is what the machine can do, for next time; and perhaps it can do more than it could.
    g.good = 0;
    store.set('scale', this.autoScale.toFixed(3));
    if (this.autoScale >= Math.min(1, g.cap * 0.999)) return;
    g.vain = g.age = 0;
    this.autoScale = Math.min(1, this.autoScale * 1.25);
    g.from = this.autoScale;
    this.resize();
  }

  frame(dt: number): void {
    this.input.poll(dt);
    this.showKnob();
    this.fadeNow = damp(this.fadeNow, this.fadeTo, this.fadeSpeed, dt);
    if (this.fadeTo === 1 && this.fadeNow > 0.985 && this.onFaded) {
      const f = this.onFaded;
      this.onFaded = null;
      f();
    }
    if (this.fadeTo === 0 && this.fadeNow < 0.01) this.fadeNow = 0;
    this.r.post.fade = this.fadeNow;
    // Hearts and clocks go dark with everything else.
    this.curtain.style.opacity = this.fadeNow.toFixed(3);
    this.curtain.style.display = this.fadeNow > 0 ? '' : 'none';
    try {
      this.scene?.update(dt);
      this.trips = 0;
      // Ten good seconds, and whatever it was is forgotten.
      if (this.falls && ++this.steady > 600) this.falls = this.steady = 0;
    } catch (e) {
      if (++this.trips < 20) throw e;
      this.stuck(e);
    }
  }
}
