// Scenes that follow a script. A script is a generator: `yield` waits one frame, and the helpers below
// wait for longer things. Captions, key prompts, mood changes and skipping live here so the scenes
// themselves can be read from top to bottom like a play.
import type { App, Scene } from '../app.ts';
import type { Mood } from '../../gfx/renderer.ts';
import { h, rich } from '../../ui/kit.ts';
import type { Action } from '../input.ts';
import { clamp01, lerp } from '../../core/math.ts';
import { mix } from '../../core/color.ts';
import { dress } from '../../art/coats.ts';

export type Beat = Generator<void, void, void>;

export const ease = (k: number): number => k * k * (3 - 2 * k);
export const easeOut = (k: number): number => 1 - (1 - k) ** 3;

export const mixMood = (a: Mood, b: Mood, k: number): Mood => ({
  ambient: mix(a.ambient, b.ambient, k), ambientK: lerp(a.ambientK, b.ambientK, k), key: mix(a.key, b.key, k), keyK: lerp(a.keyK, b.keyK, k),
  keyDir: [lerp(a.keyDir[0], b.keyDir[0], k), lerp(a.keyDir[1], b.keyDir[1], k), lerp(a.keyDir[2], b.keyDir[2], k)],
  void0: mix(a.void0, b.void0, k), void1: mix(a.void1, b.void1, k),
  lift: [lerp(a.lift[0], b.lift[0], k), lerp(a.lift[1], b.lift[1], k), lerp(a.lift[2], b.lift[2], k)],
  gain: [lerp(a.gain[0], b.gain[0], k), lerp(a.gain[1], b.gain[1], k), lerp(a.gain[2], b.gain[2], k)],
  sat: lerp(a.sat, b.sat, k), contrast: lerp(a.contrast, b.contrast, k), vignette: lerp(a.vignette, b.vignette, k), bloom: lerp(a.bloom, b.bloom, k),
});

export abstract class Directed implements Scene {
  /** Whatever this is, it is being told. Badges and the like can wait until it has been. */
  readonly tense = true;
  /** Seconds since the scene began, and the length of this frame. */
  t = 0;
  dt = 0;
  protected mood: Mood;
  private moodFrom: Mood | null = null;
  private moodTo: Mood | null = null;
  private moodT = 0;
  private moodDur = 1;
  private play: Beat | null = null;
  private side: Beat[] = [];
  private cap: HTMLElement | null = null;
  private capT = -1;
  /** Goes on living while its own card is up beside it. (Anything else in front stops it like any other scene.) */
  protected through = false;
  /** 'ink' for scenes played on white cloth. */
  protected tone = '';
  private tip: HTMLElement | null = null;
  private tipKey = '';
  private holdT = 0;
  private skipTag: HTMLElement | null = null;
  /** Set when the player has seen this before: holding a key skips to the end. */
  onSkip: (() => void) | null = null;
  onPause: ((away: boolean) => void) | null = null;

  constructor(protected readonly app: App, mood: Mood) {
    this.mood = { ...mood };
    app.r.mood = this.mood;
    // Just the coat, for anything that matters. It is the one she was found in.
    dress(app.r.atlas, '');
  }

  protected begin(b: Beat): void {
    this.play = b;
  }
  /** Runs something alongside the script. */
  protected also(b: Beat): void {
    this.side.push(b);
  }

  dispose(): void {
    this.cap?.remove();
    this.tip?.remove();
    this.skipTag?.remove();
    this.play = null;
    this.side = [];
  }
  /** `away`: nobody asked for it, they are only looking at something else. */
  pause(away = false): void {
    this.onPause?.(away);
  }

  // ------------------------------------------------------------------ vocabulary

  *wait(sec: number): Beat {
    for (let t = 0; t < sec; t += this.dt) yield;
  }
  *until(f: () => boolean, max = Infinity): Beat {
    for (let t = 0; t < max && !f(); t += this.dt) yield;
  }
  /** Calls f with 0..1 over `sec` seconds. */
  *tween(sec: number, f: (k: number) => void, curve: (k: number) => number = ease): Beat {
    for (let t = 0; t < sec; t += this.dt) {
      f(curve(clamp01(t / sec)));
      yield;
    }
    f(1);
  }
  /** A line at the foot of the screen, for long enough to read it. */
  *line(text: string, sec = 1.4 + text.length * 0.055): Beat {
    this.say(text);
    yield* this.wait(sec);
    this.say('');
    yield* this.wait(0.35);
  }

  /** Shows (or with '' hides) the caption without waiting. */
  say(text: string, cls = ''): void {
    const old = this.cap;
    this.cap = null;
    if (old) {
      old.classList.add('leave');
      setTimeout(() => old.remove(), 420);
    }
    if (!text) return;
    this.cap = h('div', { class: `caption story rise ${this.tone} ${cls}` }, rich(text));
    this.app.ui.root.append(this.cap);
    this.capT = 0;
  }

  /** A key prompt in the middle of the lower third. `{lunge}` and friends become the right keycap. After `||`: how one would say it to a thumb.
   *  `low`: right down by what is being said, where there is something in the usual place. */
  hint(said: string, low = false): void {
    const d = this.app.input.device, [plain, thumb] = said.split('||'), text = (d === 'touch' ? thumb : undefined) ?? plain!, key = `${this.app.input.hands}|${text}`;
    if (key === this.tipKey) return;
    this.tipKey = key;
    this.tip?.remove();
    this.tip = null;
    if (!text) return;
    this.tip = h('div', { class: `prompt rise story ${this.tone}${low ? ' low' : ''}` }, rich(text.replace(/\{(\w+)\}/g, (_, a: string) => this.key(a as Action))));
    // With no buttons to press, the words themselves are the button.
    const ask = /\{(pull|interact)\}/.exec(text);
    if (d === 'touch' && ask) {
      this.tip.classList.add('on', 'tapme');
      this.tip.addEventListener('click', () => this.app.input.push(ask[1] as Action));
    }
    this.app.ui.root.append(this.tip);
  }
  protected key(a: Action): string {
    const d = this.app.input.device;
    if (d === 'touch') return a === 'pull' ? '**Pull**' : '**Tap**';
    return `[[${this.app.input.label(a)}]]`;
  }

  /** A while with nobody saying anything; and then the light goes down, so that the accounts of the night do not come up over the picture. */
  protected *lastly(sec = 1.9): Beat {
    yield* this.wait(sec);
    const m = this.mood;
    this.light({ ...m, ambientK: m.ambientK * 0.26, keyK: m.keyK * 0.2 }, 1.1);
    yield* this.wait(1.2);
  }

  /** Slides the light toward another mood. */
  light(m: Mood, sec: number): void {
    this.moodFrom = { ...this.mood };
    this.moodTo = m;
    this.moodT = 0;
    this.moodDur = sec;
  }

  protected abstract draw(dt: number): void;
  /** Input and simulation, before the script gets its turn. */
  protected step(_dt: number): void {}

  update(dt: number): void {
    const app = this.app;
    this.dt = app.ui.modal && !(this.through && app.ui.aside) ? 0 : dt;
    if (this.dt > 0) {
      this.t += dt;
      if (this.moodTo && this.moodFrom) {
        this.moodT += dt;
        const k = clamp01(this.moodT / this.moodDur);
        this.mood = mixMood(this.moodFrom, this.moodTo, ease(k));
        if (k >= 1) this.moodTo = null;
      }
      this.step(dt);
      if (this.play && this.play.next().done) this.play = null;
      // (Something said alongside may set off something else alongside. It joins in from the next frame.)
      if (this.side.length) {
        const now = this.side;
        this.side = [];
        const on = now.filter((s) => !s.next().done);
        this.side.unshift(...on);
      }
      if (this.capT >= 0) this.capT += dt;
      this.skipping(dt);
    }
    app.r.mood = this.mood;
    this.draw(this.dt);
  }

  private skipping(dt: number): void {
    if (!this.onSkip || !this.play) return this.noSkip();
    const held = this.app.input.holding('interact');
    this.holdT = held ? this.holdT + dt : Math.max(0, this.holdT - dt * 3);
    if (this.t > 1.5 && !this.skipTag) {
      this.skipTag = h('div', { class: 'skiptag' }, rich(`Hold ${this.key('interact')} to skip`), h('i', null));
      this.app.ui.root.append(this.skipTag);
    }
    if (this.skipTag) (this.skipTag.lastElementChild as HTMLElement).style.transform = `scaleX(${clamp01(this.holdT / 0.8)})`;
    if (this.holdT > 0.8) {
      const f = this.onSkip;
      this.onSkip = null;
      this.play = null;
      this.side = [];
      this.noSkip();
      this.cap?.remove();
      f();
    }
  }
  /** There is nothing left to skip, and nobody offers it. */
  private noSkip(): void {
    this.skipTag?.remove();
    this.skipTag = null;
  }
}
