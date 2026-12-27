// The title is the tutorial: ten embroidered letters, a needle, and nothing else to do with it.
import type { App, Scene } from '../app.ts';
import { World } from '../../sim/world.ts';
import { Arena } from '../../sim/arena.ts';
import type { PropDef } from '../../sim/ents.ts';
import { DT, noInput } from '../../sim/types.ts';
import { WorldView } from '../../view/worldview.ts';
import { DEFAULT_MOOD } from '../../gfx/renderer.ts';
import { TITLE_FLOOR } from '../../art/floors.ts';
import { h, rich } from '../../ui/kit.ts';
import { clamp } from '../../core/math.ts';
import { addPack } from '../../art/creatures/index.ts';
import { letter } from '../../art/lettering.ts';
import { FONT } from '../../view/numbers.ts';
import { Foley } from '../../audio/foley.ts';

const WORD = 'WHIPSTITCH';
/** Where each letter stands: the same air between all of them, however wide they are. */
const SPOTS = ((): number[] => {
  const wide = [...WORD].map((ch) => (FONT.g[ch]?.a ?? 60) * 1.18), all = 1140, air = (all - wide.reduce((a, b) => a + b, 0)) / (WORD.length - 1);
  let x = -all / 2;
  return wide.map((w) => {
    const at = x + w / 2;
    x += w + air;
    return at;
  });
})();
/** (As tall as it is written, near enough: whoever goes through the foot of a letter has gone through the letter.) */
const letterDef = (ch: string): PropDef => ({ id: `letter-${ch}`, r: 47, solid: false, fixed: false, weight: 4, mass: 0.7 });
addPack({
  props: [...new Set(WORD)].map((ch) => ({
    id: `letter-${ch}`, shadow: 0,
    recipes: { [`letter/${ch}`]: (e) => letter(e, FONT, ch, 0, 40, { size: 118, color: 0xd2332e, outline: 0x7d1a1e, under: 0x7d1a1e, align: 'center', angle: -0.35, w: 3.3, outlineW: 3.4 }) },
    draw: (g, p, t) => {
      const wb = Math.sin(p.wobble * 15) * p.wobble * 0.22;
      // Its own shadow, in its own shape.
      g.part(`letter/${ch}`, 6, 9, wb + (p.yank ? t * 8 : 0), 1.01, 1.01, { r: 0.12, g: 0.06, b: 0.12, a: 0.34 });
      g.part(`letter/${ch}`, 0, Math.sin(t * 1.2 + p.id) * 1.6, wb + (p.yank ? t * 8 : 0) + Math.sin(t * 0.8 + p.id * 2) * 0.012, 1 + p.wobble * 0.08);
    },
  })),
});

export interface TitleOpts {
  /** First time ever: no menu, just the needle. */
  fresh: boolean;
  canContinue: boolean;
  onBegin: () => void;
  onContinue: () => void;
  onSettings: () => void;
  onCredits: () => void;
}

export class TitleScene implements Scene {
  /** It has its own way to the settings. */
  readonly menuAt = null;
  private readonly w: World;
  private readonly view: WorldView;
  private readonly foley: Foley;
  private readonly inp = noInput();
  private acc = 0;
  private t = 0;
  private lunges = 0;
  private pulled = -1;
  private prompt: HTMLElement;
  private shown = '';
  private menu: HTMLElement | null = null;
  private close: (() => void) | null = null;
  private awake: boolean;
  private strung = 0;
  private readonly presses: number;

  constructor(private readonly app: App, private readonly o: TitleOpts) {
    app.r.mood = { ...DEFAULT_MOOD, ambientK: 0.7, keyK: 0.98, vignette: 0.5, void0: 0x0d0c18, void1: 0x1c1932 };
    const w = (this.w = new World(new Arena(['##########', '##########', '##########', '##########'], 150), 5, new Map()));
    w.autoClear = false;
    w.stats.spool = 12;
    w.stats.lungeDist = 250;
    w.applyStats = () => undefined;
    [...WORD].forEach((ch, i) => w.addProp(letterDef(ch), SPOTS[i]!, -70 + Math.sin(i * 1.7) * 9));
    w.player.x = w.player.px = 0;
    w.player.y = w.player.py = 150;
    w.player.aim = 0.8;
    this.view = new WorldView(app.r, w, TITLE_FLOOR, 77);
    this.view.faded = 0;
    this.view.fixedCam = { x: 0, y: 10, zoom: 0.86 };
    this.foley = new Foley(app.audio, w, () => 0, () => 640);
    this.presses = app.input.presses;
    this.awake = !o.fresh;
    this.view.asleep = o.fresh;
    this.prompt = h('div', { class: 'prompt ink' });
    app.ui.root.append(this.prompt);
    if (!o.fresh) this.openMenu();
    else {
      // No menu yet, but anyone who needs bigger words or other keys should not have to earn them.
      this.corner = h('button', { class: 'corner on', tabindex: '-1', onclick: () => o.onSettings() }, 'Settings');
      app.ui.root.append(this.corner);
    }
  }
  private corner: HTMLElement | null = null;
  private cornerFor = '';

  private openMenu(): void {
    const u = this.app.ui, o = this.o;
    // Inside claude.ai this shows itself, and opens what the page's own row of buttons would have. Anywhere else it is an empty tag, and stays hidden.
    const share = document.createElement('claude-share');
    share.hidden = true;
    share.append(u.button('Share', () => undefined, { class: 'quiet' }));
    this.menu = h('div', { class: 'titlemenu rise' },
      o.canContinue ? u.button('Pick up where you left off', o.onContinue) : null,
      u.button('To the sewing box', o.onBegin, { class: o.canContinue ? 'quiet' : '' }),
      u.button('Settings', o.onSettings, { class: 'quiet' }),
      u.button('Credits', o.onCredits, { class: 'quiet' }), share);
    u.root.append(this.menu);
    u.standing = this.menu;
    this.app.input.shared = true;
    queueMicrotask(() => this.menu?.querySelector('button')?.focus({ preventScroll: true }));
  }

  dispose(): void {
    this.view.dispose();
    this.prompt.remove();
    this.menu?.remove();
    this.app.ui.standing = null;
    this.app.input.shared = false;
    this.corner?.remove();
    this.close?.();
  }
  pause(away = false): void {
    // Looking away from the front door is not asking for anything.
    if (away) return;
    this.o.onSettings();
  }

  private say(s: string): void {
    if (s === this.shown) return;
    this.shown = s;
    this.prompt.replaceChildren(...rich(s));
    this.prompt.classList.remove('rise');
    void this.prompt.offsetWidth;
    if (s) this.prompt.classList.add('rise');
    const tap = this.app.input.device === 'touch' && s.includes('Pull');
    this.prompt.classList.toggle('on', tap);
    this.prompt.classList.toggle('tapme', tap);
    this.prompt.onclick = tap ? () => this.app.input.push('pull') : null;
  }

  private keys(): { lunge: string; pull: string } {
    if (this.app.input.device === 'touch') return { lunge: '**Tap**', pull: '**Pull**' };
    // (The key that woke her says nothing about how anybody is going to play.)
    if (this.lunges < 1) return { lunge: this.app.input.either('lunge').map((k) => `[[${k}]]`).join(' or '), pull: `[[${this.app.input.label('pull')}]]` };
    return { lunge: `[[${this.app.input.label('lunge')}]]`, pull: `[[${this.app.input.label('pull')}]]` };
  }

  update(dt: number): void {
    const w = this.w, app = this.app;
    this.t += dt;
    // The whole word, however narrow the window.
    this.view.fixedCam!.zoom = Math.min(0.86, app.r.viewW / 1300);
    if (this.corner && this.cornerFor !== app.input.hands) {
      this.cornerFor = app.input.hands;
      this.corner.replaceChildren(...rich(app.input.device === 'touch' ? 'Settings' : `Settings [[${app.input.label('pause')}]]`));
    }
    // With a card up the letters of the keyboard are for the card.
    app.input.shared = this.menu !== null && !app.ui.modal;
    if (!app.ui.modal) {
      app.hands(this.inp, w);
      // On the keyboard alone, and no direction given? Then it is the nearest letter that is not on the thread yet.
      if (this.inp.lunge && app.input.keyed && !this.inp.mx && !this.inp.my) {
        const p = w.player, near = w.props.filter((q) => !q.dead && !w.thread.has(q)).map((q) => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.d - b.d)[0];
        if (near) [this.inp.ax, this.inp.ay] = [near.q.x - p.x, near.q.y - p.y];
      }
      // What presses a button does not pull a thread as well.
      if (this.menu && app.input.answered) this.inp.lunge = this.inp.pull = false;
      app.input.answered = false;
      if (!this.awake) {
        // Anything means anything.
        if (app.input.presses !== this.presses || this.inp.lunge || this.inp.pull || this.inp.mx || this.inp.my) {
          this.awake = true;
          this.view.asleep = false;
          this.t = 0;
        }
        this.inp.lunge = this.inp.pull = false;
        this.inp.mx = this.inp.my = 0;
      }
      this.acc += dt;
      let n = 0;
      while (this.acc >= DT && n++ < 12) {
        this.acc -= DT;
        w.step(this.inp);
        this.inp.lunge = this.inp.pull = this.inp.notion = false;
      }
      for (const e of w.events) {
        if (e.e === 'lunge') this.lunges++;
        if (e.e === 'pull') {
          this.strung = e.n;
          if (e.n >= 3) this.pulled = 0;
        }
        this.foley.on(e);
      }
      this.view.consume(w.events);
      w.events.length = 0;
    }
    const k = this.keys(), b = w.thread.beads.length;
    if (!this.awake) this.say(this.t > 1.2 ? (app.input.device === 'touch' ? 'Tap to wake her' : 'Press anything') : '');
    else if (this.o.fresh && this.pulled < 0) {
      if (b >= 3) this.say(app.input.device === 'touch' ? `${k.pull} it tight` : `${k.pull} to pull it tight`);
      else if (this.lunges < 1 || this.t > 2) this.say(b > 0 ? 'Go through some more' : `${k.lunge} to lunge. Go *through* the letters`);
    } else this.say('');
    if (this.pulled >= 0) {
      this.pulled += dt;
      if (this.o.fresh && this.pulled > 1.5 && this.strung >= 3 && !app.busy) {
        this.strung = 0;
        this.o.onBegin();
      }
      // Returning players may play with the letters for as long as they like.
      if (!this.o.fresh && this.pulled > 2.2) {
        this.pulled = -1;
        w.props.forEach((p, i) => {
          p.x = SPOTS[i] ?? p.x;
          p.y = -70 + Math.sin(i * 1.7) * 9;
          p.wobble = 1;
        });
      }
    }
    this.foley.update(dt);
    app.audio.mix({ main: 1 }, 0.3);
    this.view.frame(clamp(this.acc / DT, 0, 1), dt, { hud: this.o.fresh });
  }
}
