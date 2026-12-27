// The end. A pull on your own thread, a note, a bird, a telephone.
import type { App } from '../app.ts';
import { type Beat, ease, easeOut, mixMood } from './directed.ts';
import { Tableau, type CamVec } from './tableau.ts';
import { LINEN_DAWN, LINEN_NIGHT, LastStage } from './last.ts';
import { DEFAULT_MOOD, type Mood } from '../../gfx/renderer.ts';
import type { Batch } from '../../gfx/batch.ts';
import type { Ribbons } from '../../gfx/ribbon.ts';
import { drawDoll, type DollPose } from '../../view/rigs.ts';
import { dollArm, dollBody, dollHead, dollKnot, dollLeg } from '../../art/doll.ts';
import { Weave, unfinished, type Emb } from '../../art/emb.ts';
import * as S from '../../art/shape.ts';
import type { Recipe } from '../../gfx/atlas.ts';
import { ART_RECIPES } from '../../art/creatures/index.ts';
import { Hand } from '../../view/hand.ts';
import { PHONE } from '../../art/nell.ts';
import { EPILOGUE, NOTE } from '../../content/story.ts';
import { h, rich } from '../../ui/kit.ts';
import { mix, shade } from '../../core/color.ts';
import { clamp, clamp01, lerp } from '../../core/math.ts';
import { FABRIC } from '../../art/fabrics.ts';
import type { Fabric } from '../../run/types.ts';

export const LAMPLIGHT: Mood = {
  ...DEFAULT_MOOD, ambient: 0x7a7aa8, ambientK: 0.34, key: 0xffd29a, keyK: 0.78, keyDir: [-0.55, -0.55, 0.62], void0: 0x07060d, void1: 0x0f0c19, sat: 1.02, vignette: 0.62, bloom: 0.34,
};

// ------------------------------------------------------------------ the heart

const BIGGER = 11;

/** What the heart was sewn over: a pocket with something in it. */
const pocket = (e: Emb): void => {
  e.fabric(S.blob(S.pts(-33, -27, 33, -27, 35, 20, 24, 37, -24, 37, -35, 20), 5), { color: 0x24212d, weave: Weave.Denim, pitch: 5.5, puff: 9, lift: 0.8, shadow: 0.9 });
  e.fabric(S.leaf(-31, -26, 62, 9, 0, 0.5), { color: 0x0d0b12, weave: Weave.Felt, puff: 2, shadow: 0 });
  e.run(S.curve(S.pts(-31, -22, -32, 18, -22, 33, 0, 35, 22, 33, 32, 18, 31, -22)), 0xf3e6cf, { w: 2.6, len: 7, gap: 5 });
  // The holes the red thread came out of.
  for (const p of S.resample(S.heart(0, 2, 34), 13, true)) e.knot(p.x, p.y, 1.8, 0x0f0d14, { shadow: 0 });
};

export class HeartScene extends Tableau {
  private readonly pose: DollPose = { x: 0, y: 0, aim: 0.7, face: 0, run: 0, walk: 0, lunge: 0, lungeAng: 0, land: 0, hurt: 0, pull: 0, dead: 0, t: 0, lean: 0, scale: BIGGER, bare: true, set: 'dollX' };
  /** 0 sewn, 1..3 as it comes away. */
  private pulled = 0;
  private slide = 0;
  private slack = 0;
  private jerk = 0;
  private lamp = 0;
  private note = 0;
  private open = 0;
  private page: HTMLElement | null = null;
  /** The camera leans in a little with every pull: 0 the whole doll, 1 the coat pocket. */
  private near = 0;
  private wish = 0;

  constructor(app: App, private readonly o: { thread: { color: number; glow: number }; onDone: () => void; onPause: () => void }) {
    super(app, { ...LAMPLIGHT, keyK: 0.1, ambientK: 0.05 }, (e) => {
      e.fabric(S.rect(-900, -620, 1800, 1240, 0), { color: 0xeee6d6, weave: Weave.Linen, pitch: 15, puff: 0, shadow: 0 });
      for (let i = 0; i < 26; i++) {
        const x = (e.rnd() - 0.5) * 1600, y = (e.rnd() - 0.5) * 1000, a = e.rnd() * 6.28;
        for (let k = 0; k < 4; k++) e.knot(x + Math.cos(a) * k * 46, y + Math.sin(a) * k * 46, 7, 0xb9ac9a, { shadow: 0 });
      }
    }, [-900, -620, 1800, 1240], 5, 1);
    this.onPause = o.onPause;
    const a = app.r.atlas;
    // Under the lamp, at this size, black has to be blacker to be black.
    a.define('dollX/head', (e) => dollHead(e, false, 0x0a0607), 7);
    a.define('dollX/knot', dollKnot, 6);
    a.define('dollX/body', (e) => dollBody(e), 8);
    a.define('dollX/arm', dollArm, 7);
    a.define('dollX/leg', dollLeg, 6);
    a.define('story/pocket', pocket, 1.4);
    this.frame();
    this.begin(this.perform());
  }

  override dispose(): void {
    super.dispose();
    this.page?.remove();
  }

  private frame(): void {
    const k = this.near;
    this.cam.x = lerp(0, 34, k);
    this.cam.y = lerp(-72, 4, k);
    this.cam.zoom = this.fit(lerp(1040, 700, k), lerp(748, 470, k));
  }

  /** Where the heart is, on the coat. */
  private heart(): [number, number] {
    return [this.pose.x + 5.6 * BIGGER, this.pose.y + (4 - 2.6) * BIGGER];
  }

  protected paint(b: Batch, rb: Ribbons, cv: CamVec): void {
    const q = this.pose, j = this.jerk;
    this.near += (this.wish - this.near) * Math.min(1, this.dt * 1.1);
    this.frame();
    q.t = this.t;
    q.x = Math.sin(this.t * 60) * j * 3;
    q.y = -20 + j * 5;
    q.lean = -j * 0.02;
    b.shadow('dollX/body', q.x + 34, q.y + 80, { sx: BIGGER * 1.04 }, 0.4, 5);
    b.shadow('dollX/head', q.x + 34, q.y - 170, { sx: BIGGER * 1.02 }, 0.4, 5);
    drawDoll(this.rig, b, q, {});
    const [x, y] = this.heart(), off = this.slide;
    b.draw('story/pocket', x, y, { sx: 1.06 });
    if (this.note > 0) {
      const k = ease(this.note);
      b.shadow('story/note', x + 10 + k * 40, y - 20 - k * 60, { sx: 1 + k * 0.5 }, 0.35 * k, 3);
      b.draw('story/note', lerp(x, 40, k), lerp(y - 8, 70, k) - Math.sin(k * Math.PI) * 90, { rot: lerp(0.1, -0.12, k) + Math.sin(this.t * 1.7) * 0.02 * k, sx: 1 + k * 0.9, a: 1 - clamp01((this.open - 0.35) * 4) });
    }
    if (this.pulled < 3 || off < 1) {
      const name = this.pulled >= 1 ? 'story/heartpatch_loose' : 'story/heartpatch', hx = x + off * 210, hy = y + off * off * 300 + off * 40, r = off * 1.5 + (this.pulled >= 2 ? 0.16 : 0) + j * 0.05;
      b.shadow(name, hx + 8, hy + 12, { rot: r, sx: 0.84 }, 0.45, 2.4);
      b.draw(name, hx, hy, { rot: r, sx: 0.84, a: 1 - clamp01((off - 0.75) * 4) });
    }
    b.flush(cv);
    // The end of it: your own thread, going off to wherever you are holding it from.
    if (this.pulled < 3 || off < 0.6) {
      const n = 26, pts: number[] = [], L = 420 + this.slack * 160, sx = x + 26, sy = y + 24;
      for (let i = 0; i <= n; i++) {
        const u = i / n, wv = Math.sin(u * 7 + this.t * 1.3) * 16 * u * (1 - j) * (1 - this.slack * 0.5);
        pts.push(sx + u * L, sy + u * 190 + wv + Math.sin(u * Math.PI) * 70 * (1 - j));
      }
      rb.strandShadow(pts, n + 1, 7, 14, 22, 0.35);
      rb.strand(pts, n + 1, 6.4, this.o.thread.color === 0xd2332e ? 0xd2332e : mix(this.o.thread.color, 0xd2332e, 0.4), 1, 0.02);
      rb.flush(cv);
    }
    if (this.open > 0) {
      const k = easeOut(this.open);
      // Fixed to the window, not the cloth, so that the handwriting (.notepage, at 63%) lands on the lines and she can see over the top.
      const r = this.app.r, z = (3 * Math.min(r.viewW / 1280, r.viewH / 720)) / this.cam.zoom, nx = this.cam.x, ny = this.cam.y + (0.12 * r.viewH) / this.cam.zoom;
      b.shadow('story/note_open', nx + 22, ny + 34, { sx: z * k }, 0.4 * k, 3.4);
      b.draw('story/note_open', nx, ny, { rot: -0.035, sx: lerp(0.6, z, k), sy: lerp(0.3, z, k), a: Math.min(1, k * 2.4) });
    }
  }

  protected lamps(): void {
    const r = this.app.r, [x, y] = this.heart(), k = this.lamp;
    r.light(x - 90, y - 170, 190, 620, 0xffd9a0, 1.25 * k);
    r.light(x, y, 90, 200, 0xffc890, 0.5 * k + this.jerk * 0.5);
  }

  private *perform(): Beat {
    const a = this.app.audio;
    // Nothing at all, for long enough to notice.
    yield* this.wait(1.9);
    this.also(this.tween(2.6, (k) => (this.lamp = k)));
    this.light({ ...LAMPLIGHT }, 2.6);
    yield* this.wait(3);
    for (let i = 0; i < 3; i++) {
      this.app.input.flush();
      this.hint('{pull}');
      yield* this.until(() => this.app.input.take('pull'));
      this.hint('');
      this.jerk = 1;
      this.shake = 0.35 + i * 0.12;
      a.sfx('taut', { gain: 0.8, rate: 0.8 + i * 0.1 });
      a.sfx('slip', { gain: 0.7, rate: 0.7 });
      a.note([4, 3, 5][i]!, 0.9);
      this.app.input.rumble(0.3 + i * 0.2, 0.3, 160);
      this.also(this.tween(0.7, (k) => (this.jerk = 1 - k), easeOut));
      yield* this.tween(0.5, (k) => (this.slack = i + k), easeOut);
      this.pulled = i + 1;
      this.wish = (i + 1) * 0.3;
      if (i < 2) yield* this.wait(1.1 + i * 0.5);
    }
    yield* this.tween(1.5, (k) => (this.slide = k), (k) => k * k);
    this.slide = 1;
    yield* this.wait(0.9);
    a.sfx('ui.page', { gain: 1, rate: 0.8 });
    yield* this.tween(2.2, (k) => (this.note = k));
    yield* this.wait(0.8);
    a.sfx('ui.page', { gain: 1, rate: 1 });
    this.wish = 0.35;
    yield* this.tween(0.9, (k) => (this.open = k));
    yield* this.wait(0.5);
    // Read it at her pace, then at yours.
    this.page = h('div', { class: 'notepage' });
    this.app.ui.root.append(this.page);
    for (const l of NOTE) {
      this.page.append(h('p', { class: 'rise' }, rich(l)));
      yield* this.wait(1 + l.length * 0.075);
    }
    yield* this.wait(1.6);
    this.app.input.flush();
    yield* this.until(() => this.app.input.take('interact') || this.app.input.take('lunge') || this.app.input.take('pull'), 14);
    this.page.classList.add('leave');
    this.also(this.tween(1.2, (k) => (this.lamp = 1 - k)));
    this.light({ ...LAMPLIGHT, keyK: 0.05, ambientK: 0.02 }, 1.2);
    yield* this.wait(1.3);
    this.o.onDone();
  }
}

// ------------------------------------------------------------------ the bird

const STEPS = 6;

export class TogetherScene extends LastStage {
  private at = 0;
  private pop = 0;
  private portrait = 0;
  private noteA = 1;
  private noteOn: 'cloth' | 'hand' | 'gone' = 'cloth';
  private lunged = 0;
  private readonly bx = 60;
  private readonly by = 30;

  constructor(app: App, private readonly o: { words: readonly string[]; thread: { color: number; glow: number }; onDone: () => void; onPause: () => void }) {
    super(app, LINEN_NIGHT, o.thread);
    this.onPause = o.onPause;
    const a = app.r.atlas, r = ART_RECIPES['story/linnet'], none: Recipe = (e) => void e.knot(0, 0, 1, 0xffffff);
    for (let i = 1; i <= STEPS; i++) a.define(`linnet/${i}`, unfinished(r ?? none, i / STEPS), 1.2);
    a.warm((n) => /^(linnet\/|nell\/(arm|ripper|flat|pinch|needle))/.test(n));
    // Only the first word is left, and the holes where the rest was.
    o.words.forEach((w, i) => this.put(w, i, i === 0 ? 'sewn' : 'holes'));
    const w = this.w;
    w.player.x = w.player.px = -150;
    w.player.y = w.player.py = 60;
    this.view.asleep = true;
    this.free = false;
    const under = this.view.ground!;
    this.view.ground = (b, t, at) => {
      under(b, t, at);
      if (this.at > 0) {
        const [x, y] = at(this.bx, this.by);
        b.draw(`linnet/${this.at}`, x, y, { sx: 1.18 * (1 + this.pop * 0.05), glow: this.pop * 0.2 });
      }
      if (this.portrait > 0) {
        const [x, y] = at(this.bx + 190, this.by + 78);
        b.draw('story/dollmotif', x, y, { sx: 0.7 + 0.3 * this.portrait, a: this.portrait });
      }
      if (this.noteOn === 'cloth') {
        b.shadow('story/note_open', -60, 72, { sx: 0.62, rot: 0.2 }, 0.3, 2);
        b.draw('story/note_open', -66, 64, { sx: 0.62, rot: 0.2 });
      }
    };
    const over = this.view.overlay!;
    this.view.overlay = (b, t) => {
      if (this.noteOn === 'hand') b.draw('story/note_open', this.hand.x - 30, this.hand.y + 22, { sx: 0.62, rot: 0.2 - 0.3 * (1 - this.noteA) });
      over(b, t);
    };
    this.begin(this.perform());
  }

  protected override heard(e: import('../../sim/events.ts').SimEvent): void {
    if (e.e === 'lungeEnd') this.lunged++;
  }
  protected override step(dt: number): void {
    super.step(dt);
    this.pop = Math.max(0, this.pop - dt * 1.4);
  }

  /** One more of the bird, by one of you. */
  private grow(x: number): void {
    this.at++;
    this.pop = 1;
    const a = this.app.audio;
    a.sfx('stitch', { gain: 0.9, rate: 0.8 + this.at * 0.04 });
    for (let i = 0; i < 3; i++) a.note(this.at + i * 2, 0.5, clamp(x / 640, -0.6, 0.6));
    this.view.cloth.pinch(this.bx, this.by, 170, 420);
    this.view.fx.burst(this.bx, this.by, 7, [0xd2332e, 0xe9b44c, 0xf3e6cf, 0x9a7a5a], 180, { up: 120 });
  }

  private *perform(): Beat {
    const hd = this.hand, w = this.w, a = this.app.audio, p = w.player;
    hd.pose = 'ripper';
    hd.on = true;
    hd.x = p.x + 70;
    hd.y = p.y - 50;
    this.window = 0;
    // She has stopped.
    yield* this.wait(3.4);
    yield* this.leave(2.6);
    yield* this.wait(1.4);
    hd.pose = 'flat';
    hd.away(120, 120);
    hd.on = true;
    yield* this.reach(118, 116, 2.4);
    yield* this.wait(2.6);
    yield* this.leave(1.8);
    hd.pose = 'pinch';
    hd.away(-30, 40);
    hd.on = true;
    yield* this.reach(-22, 40, 1.9);
    hd.leaning = -1;
    yield* this.wait(0.5);
    hd.leaning = 0;
    yield* this.wait(0.6);
    this.noteOn = 'hand';
    a.sfx('ui.page', { gain: 0.8, rate: 0.85 });
    this.also(this.tween(2.4, (k) => (this.noteA = 1 - k)));
    yield* this.reach(560, -640, 3.2);
    hd.on = false;
    this.noteOn = 'gone';
    // Reading takes as long as it takes.
    yield* this.line('So that is what was in there.', 3.6);
    yield* this.wait(1.6);
    a.play('ending', 0.6);
    this.light(mixMood(LINEN_NIGHT, LINEN_DAWN, 0.45), 9);
    this.also(this.tween(9, (k) => (this.window = k * 0.5)));
    yield* this.wait(3.4);
    this.view.asleep = false;
    yield* this.wait(0.8);
    hd.pose = 'needle';
    hd.away(this.bx + 120, this.by - 60);
    hd.on = true;
    yield* this.reach(this.bx + 120, this.by - 60, 2.4);
    yield* this.wait(0.7);
    this.free = true;
    while (this.at < STEPS) {
      // You.
      const n = this.lunged;
      let still = 0, tap = 0;
      if (this.at === 0) this.hint('{lunge}');
      while (this.lunged === n) {
        still += this.dt;
        // Watching, with the pad on the sofa? She taps the place, as you would for a child.
        if (still > 3.6) {
          this.hint('{lunge}');
          tap -= this.dt;
          if (tap <= 0) {
            tap = 2.6;
            for (let k = 0; k < 2 && this.lunged === n; k++) {
              yield* this.reach(this.bx + 58, this.by + 6, 0.24);
              hd.leaning = 1;
              a.sfx('low', { gain: 0.25, rate: 1.7 });
              this.view.cloth.poke(this.bx + 40, this.by + 12, 70, -90);
              yield* this.wait(0.16);
              hd.leaning = 0;
              yield* this.reach(this.bx + 84, this.by - 22, 0.2);
            }
            yield* this.reach(this.bx + 130, this.by - 70, 0.5);
          }
        }
        yield;
      }
      this.hint('');
      this.grow(p.x);
      yield* this.wait(0.5);
      if (this.at >= STEPS) break;
      // Her.
      for (let k = 0; k < 4; k++) {
        const t = this.at * 1.1 + k * 1.5;
        yield* this.reach(this.bx + Math.cos(t) * 62, this.by + Math.sin(t) * 46, 0.34);
        hd.leaning = 1;
        yield* this.wait(0.13);
        hd.leaning = 0;
        a.sfx('stitch', { gain: 0.5, rate: 0.7 + k * 0.04 });
      }
      this.grow(hd.x);
      yield* this.reach(this.bx + 130, this.by - 70, 0.6);
    }
    yield* this.wait(1.8);
    // One more thing, that was not on the pattern.
    yield* this.reach(this.bx + 190, this.by + 70, 1.4);
    for (let k = 0; k < 5; k++) {
      hd.leaning = 1;
      yield* this.wait(0.14);
      hd.leaning = 0;
      this.portrait = (k + 1) / 5;
      a.sfx('stitch', { gain: 0.5, rate: 0.85 + k * 0.04 });
      yield* this.reach(this.bx + 190 + Math.cos(k * 1.9) * 16, this.by + 78 + Math.sin(k * 1.9) * 20, 0.28);
    }
    yield* this.leave(1.8);
    yield* this.line('That was not on the pattern.', 3.2);
    this.light(LINEN_DAWN, 7);
    this.also(this.tween(7, (k) => (this.window = 0.5 + 0.5 * k)));
    this.free = false;
    // No loose end across the last picture, and she would like to be in it.
    this.tighten();
    yield* this.stroll(this.bx - 132, this.by + 104);
    yield* this.wait(0.35);
    this.view.sitting = true;
    this.view.sproutAt(this.bx, this.by + 20, 420, 22);
    yield* this.zoom(this.bx, this.by - 6, this.cam.zoom * 1.5, 7);
    yield* this.wait(3.5);
    this.o.onDone();
  }
}

// ------------------------------------------------------------------ the telephone

const HALL: Mood = {
  ...DEFAULT_MOOD, ambient: 0xb9a6b4, ambientK: 0.46, key: 0xffd2a0, keyK: 0.86, keyDir: [0.6, -0.5, 0.6], void0: 0x140f16, void1: 0x2a1c20, sat: 1.04, vignette: 0.5, bloom: 0.36,
};

export class PhoneScene extends Tableau {
  private readonly hand = new Hand();
  /** Her other hand: it has the receiver. */
  private readonly left = new Hand();
  private lamp = 0;
  /** How far the dial has been wound, in radians. */
  private wheel = 0;
  /** Where the receiver is, from the cradle. */
  private readonly rx = { x: 0, y: 0, rot: 0 };
  private held = false;
  private words: HTMLElement | null = null;

  constructor(app: App, private readonly o: { onDone: () => void; onPause: () => void }) {
    super(app, HALL, (e) => {
      // Wallpaper, a dado rail, and the top of a small table.
      e.fabric(S.rect(-900, -560, 1800, 760, 0), { color: 0xb9b28e, weave: Weave.Silk, pitch: 3, puff: 0, shadow: 0, gloss: 0.2 });
      for (let i = -8; i <= 8; i++) e.fabric(S.rect(i * 108 - 13, -560, 26, 760, 0), { color: 0xc9c3a2, weave: Weave.Silk, pitch: 3, puff: 4, shadow: 0.1, gloss: 0.4 });
      for (let j = 0; j < 7; j++) for (let i = -8; i <= 8; i++) {
        const x = i * 108 + 54, y = -500 + j * 104 + (i % 2 ? 52 : 0);
        void e.sprig(S.curve(S.pts(x - 7, y + 20, x + 3, y + 4, x - 1, y - 14)), 0x7d8a62, 0x96a377, { leafLen: 15, every: 10, w: 2 });
        e.flower(x - 1, y - 17, 9, 0xd9b9a2, 0xb98a6a, 5, { w: 1.7 });
      }
      e.fabric(S.rect(-900, 176, 1800, 24, 0), { color: 0x6b4630, weave: Weave.Corduroy, angle: Math.PI / 2, pitch: 3, puff: 9, lift: 1, shadow: 0.9 });
      e.fabric(S.rect(-900, 200, 1800, 400, 0), { color: 0x7a5136, weave: Weave.Corduroy, pitch: 5, puff: 0, shadow: 0 });
      for (let i = 0; i < 90; i++) e.line(-900 + e.rnd() * 1800, 210 + e.rnd() * 380, -900 + e.rnd() * 1800, 210 + e.rnd() * 380, shade(0x7a5136, (e.rnd() - 0.5) * 0.12), { w: 0.1 });
    }, [-900, -560, 1800, 1160], 12, 1.2);
    this.onPause = o.onPause;
    app.r.atlas.warm((n) => /^(story\/(phone_|number)|nell\/(arm|grip|point))/.test(n));
    this.sees = [880, 560];
    this.cam.y = 40;
    this.begin(this.perform());
  }

  override dispose(): void {
    super.dispose();
    this.words?.remove();
  }

  protected override step(dt: number): void {
    this.hand.update(dt);
    this.left.update(dt);
  }

  protected paint(b: Batch, rb: Ribbons, cv: CamVec): void {
    const X = -80, Y = 120, K = 1.25, r = this.rx, hx = X + PHONE.handset[0] * K + r.x, hy = Y + PHONE.handset[1] * K + r.y;
    b.shadow('story/number', 262, -128, {}, 0.3, 2);
    b.draw('story/number', 256, -136, { rot: 0.03, sx: 1.1 });
    b.shadow('story/phone_body', X + 14, Y + 30, { sx: K }, 0.5, 4);
    b.draw('story/phone_body', X, Y, { sx: K });
    b.draw('story/phone_wheel', X + PHONE.dial[0] * K, Y + PHONE.dial[1] * K, { sx: K, rot: this.wheel });
    b.draw('story/phone_stop', X, Y, { sx: K });
    const up = Math.hypot(r.x, r.y), cord = PHONE.cord(r.x / K, r.y / K, r.rot, this.t).map((v, i) => (i & 1 ? Y : X) + v * K);
    // The cord goes with it, and does not want to.
    b.flush(cv);
    rb.strandShadow(cord, cord.length / 2, 4.6, 7, 10, 0.3);
    rb.strand(cord, cord.length / 2, 4.6, 0x654a35, 1);
    rb.flush(cv);
    // Palm behind the receiver, fingers in front.
    this.left.draw(b, this.t, () => {
      b.shadow('story/phone_handset', hx + 8 + up * 0.03, hy + 14 + up * 0.08, { sx: K, rot: r.rot }, this.held ? 0.28 : 0.42, 3);
      b.draw('story/phone_handset', hx, hy, { sx: K, rot: r.rot });
    });
    this.hand.draw(b, this.t);
  }
  protected lamps(): void {
    const r = this.app.r;
    r.light(380, -300, 220, 1000, 0xffc07a, 0.9 * this.lamp);
    r.light(-80, 60, 150, 380, 0xffe0b0, 0.35 * this.lamp);
  }

  private *spoken(text: string, sec: number, cls = ''): Beat {
    this.words?.remove();
    this.words = h('div', { class: `spoken ${cls}` }, rich(text));
    this.app.ui.root.append(this.words);
    yield* this.wait(sec);
    this.words.classList.add('leave');
    yield* this.wait(0.5);
  }

  private *perform(): Beat {
    const hd = this.hand, lf = this.left, a = this.app.audio, cx = -80, cy = 127.5, R = PHONE.ring * 1.25, grip = 15.75;
    const move = (h: Hand) => (x: number, y: number, s: number): Beat => {
      const x0 = h.x, y0 = h.y;
      return this.tween(s, (k) => {
        h.x = lerp(x0, x, k);
        h.y = lerp(y0, y, k);
      });
    };
    const reach = move(hd), other = move(lf);
    this.also(this.tween(2.5, (k) => (this.lamp = k)));
    yield* this.wait(2.6);
    // The receiver first. It is heavier than it was.
    lf.flip = -1;
    lf.pose = 'grip';
    lf.press = lf.leaning = -1;
    lf.away(cx - 20, -102);
    lf.on = true;
    yield* other(cx - 10, -86, 2.3);
    yield* this.wait(1.3);
    // The middle of the bar is a little above the receiver's own pivot.
    yield* other(cx, 25 - grip, 0.8);
    lf.leaning = 1;
    yield* this.wait(0.35);
    a.sfx('cradle', { gain: 0.9 });
    this.held = true;
    const carry = (x: number, y: number, rot: number, s: number): Beat => {
      const r = this.rx, x0 = r.x, y0 = r.y, r0 = r.rot;
      return this.tween(s, (k) => {
        r.x = lerp(x0, x, k);
        r.y = lerp(y0, y, k);
        r.rot = lerp(r0, rot, k);
        lf.rot = r.rot;
        lf.x = cx + r.x + grip * Math.sin(r.rot);
        lf.y = 25 + r.y - grip * Math.cos(r.rot);
      });
    };
    yield* carry(-8, -46, -0.1, 0.7);
    yield* carry(-330, -560, -0.7, 2.1);
    yield* this.wait(1.1);
    hd.pose = 'point';
    hd.away(cx + 90, cy - 60);
    hd.on = true;
    yield* reach(cx + 130, cy - 110, 2.2);
    // She has known this number by heart for twenty years. She looks at the wall anyway.
    yield* reach(250, -96, 1.4);
    yield* this.wait(1.7);
    yield* reach(cx + 110, cy - 90, 1.3);
    yield* this.wait(0.8);
    // Eleven figures. She does ten.
    for (const [i, d] of [10, 1, 6, 3, 2, 9, 6, 10, 4, 1, 7].entries()) {
      const a0 = -0.62 - (d - 1) * 0.47, stop = 0.72, brisk = i < 3 ? 1 : i < 8 ? 0.62 : 0.85, at = (k: number): [number, number] => {
        const q = lerp(a0, stop, k);
        return [cx + Math.cos(q) * R, cy + Math.sin(q) * R];
      };
      yield* reach(...at(0), (i ? 0.42 : 0.9) * brisk);
      // Not until it has finished going round.
      yield* this.until(() => this.wheel <= 0.001);
      hd.leaning = 1;
      yield* this.wait(0.1);
      a.sfx('dial.wind', { rate: 0.31 / ((0.22 + d * 0.045) * brisk), jitter: 0 });
      yield* this.tween((0.22 + d * 0.045) * brisk, (k) => {
        [hd.x, hd.y] = at(k);
        this.wheel = (stop - a0) * k;
      });
      hd.leaning = 0;
      // It clicks as many times as the figure. You could write her number down.
      a.sfx(`dial.${d % 10}`, { jitter: 0 });
      const wound = stop - a0;
      this.also(this.tween(0.16 + wound * 0.15, (k) => (this.wheel = wound * (1 - k)), (k) => k));
      yield* reach(cx + 82, cy - 40, (0.3 + d * 0.02) * brisk);
      if (i === 9) {
        // I have had guests stay for less time than this.
        yield* reach(cx + 128, cy - 104, 0.9);
        yield* this.wait(3.4);
        yield* reach(cx + 82, cy - 40, 1);
      }
    }
    yield* reach(cx + 200, cy - 170, 1.2);
    yield* this.wait(1.2);
    for (let i = 0; i < 3; i++) {
      a.sfx('phone', { gain: 0.75, jitter: 0 });
      yield* this.wait(i === 2 ? 1.5 : 2.7);
    }
    a.sfx('cradle', { gain: 0.8, rate: 1.06 });
    yield* this.wait(1.1);
    yield* this.spoken('Hello?', 3.2);
    yield* this.wait(2.3);
    yield* this.spoken('It’s only me.', 3.4, 'hers');
    this.also(this.tween(2.4, (k) => (this.lamp = 1 - k)));
    this.light({ ...HALL, ambientK: 0, keyK: 0, bloom: 0 }, 2.4);
    yield* this.wait(3);
    this.o.onDone();
  }
}

// ------------------------------------------------------------------ after the credits

/** The same table, on another evening, with a moon on it. */
const MOONLIT: Mood = { ...HALL, ambient: 0x6f7fc4, ambientK: 0.36, key: 0xa9bcff, keyK: 0.36, keyDir: [-0.5, -0.6, 0.6], sat: 0.94, vignette: 0.62, bloom: 0.42 };
const RED = 0xd2332e, SIDE = 88;
/** What was left over, in the order it is laid down: which cloth, where, and how straight. */
const SCRAPS: readonly (readonly [Fabric, number, number, number])[] = [
  ['cotton', -132, -42, -0.022], ['silk', -44, -44, 0.016], ['velvet', 44, -42, -0.012], ['wool', -132, 46, 0.02], ['lace', -44, 46, -0.016], ['denim', 44, 45, 0.024],
];
const scrap = (f: Fabric): Recipe => (e) => {
  const H = SIDE / 2, look = FABRIC[f];
  // Cut by somebody who has stopped measuring.
  e.fabric(S.blob(S.pts(-H + 1, -H + 2, 0, -H + 1, H - 1, -H + 1, H - 2, 0, H - 1, H - 1, 2, H - 2, -H + 2, H - 1, -H + 1, 1), 2), { ...look.cloth, puff: 5, lift: 0.5, shadow: 0.7 });
  // Turned under at the edge, and tacked.
  e.run(S.rect(-H + 7, -H + 7, SIDE - 14, SIDE - 14, 3), look.thread, { w: 1.5, len: 4.6, gap: 3.8, closed: true });
};
const redReel: Recipe = (e) => {
  e.fabric(S.ellipse(0, 15, 24, 12), { color: 0x9a6b3c, weave: Weave.Corduroy, angle: 0.3, puff: 6, lift: 0.8, shadow: 0.8, pitch: 0.9 });
  e.satin(S.blob(S.pts(-20, 12, -19, -12, 19, -12, 20, 12, 0, 19), 5), (x, _y, r) => shade(mix(0xe0463c, 0x8f1f22, Math.abs(x) / 21), (r - 0.5) * 0.05), 0.05, { w: 2.2, len: 60 });
  e.fabric(S.ellipse(0, -15, 24, 12.5), { color: 0xc08a52, weave: Weave.Corduroy, angle: 0.3, puff: 6, lift: 0.8, shadow: 0.8, pitch: 0.9 });
  e.satin(S.ellipse(0, -15, 7, 3.8), 0x2f1f16, 0, { w: 1.4 });
  e.back(S.ellipse(0, -15, 16, 8), 0x8a5a2f, { w: 1.1, closed: true });
};
/** Where the reel stands, where the needle is left, and how she goes through what there is of it: from here to there. */
const REEL = { x: 158, y: -88 }, STUCK = { x: 104, y: 34, rot: 2.25 }, FROM = { x: 134, y: 62 }, TO = { x: -216, y: -78 };

/** Staged to tools/music/cue_epilogue.py, which says at what second everything in it happens. */
export class EpilogueScene extends Tableau {
  private readonly pose: DollPose = { x: 210, y: 96, aim: 0.8, face: 0, run: 0, walk: 0, lunge: 0, lungeAng: 0, land: 0, hurt: 0, pull: 0, dead: 0, t: 0, lean: 0, scale: 1.5, bare: true, set: 'dollL', sit: 1 };
  private readonly hand = new Hand();
  private gone = 0;
  private lamp = 0;
  private night = 0;
  /** The squares: how far down each of them is, and how much of its colour it has back. */
  private readonly laid = SCRAPS.map(() => 0);
  private readonly awake = SCRAPS.map(() => 0);
  /** What she has in her hand. */
  private has = -1;
  /** How far along the seams she has got. */
  private sewn = 0;
  private stuck = false;
  private pat = 0;
  /** Her own line: how far it has got, and how tight it is. */
  private line2 = 0;
  private snug = 0;
  private warm = 0;
  private near = 0;
  private readonly flowers: { n: string; x: number; y: number; rot: number; s: number; t: number }[] = [];

  constructor(app: App, private readonly o: { onDone: () => void; onPause: () => void }) {
    // (As wide a table as the glass is wide, or as deep as it is high.)
    const [W, H] = app.r.viewW < app.r.viewH ? [480, 860] : [900, 580];
    super(app, { ...HALL, key: 0xffe2b8, keyK: 0.98, ambientK: 0.58, vignette: 0.36 }, (e) => {
      // The table under the window, in the morning.
      e.fabric(S.rect(-W, -H, W * 2, H * 2, 0), { color: 0x9a6b45, weave: Weave.Corduroy, pitch: 6, puff: 0, shadow: 0 });
      for (let j = Math.ceil((-H + 500) / 196); -500 + j * 196 < H; j++) e.line(-W, -500 + j * 196, W, -500 + j * 196, 0x6b4630, { w: 5, shadow: 0.2 });
      for (let i = 0; i < 40; i++) {
        const x = (e.rnd() - 0.5) * 1500, y = (e.rnd() - 0.5) * 900, a = e.rnd() * 6.28, l = 14 + e.rnd() * 40;
        e.stem(S.curve(S.pts(x, y, x + Math.cos(a) * l * 0.5 + 5, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l + 6)), [0xd2332e, 0xe9b44c, 0x3f9a92, 0xf6eed6, 0x41608f][i % 5]!, { w: 1.7 });
      }
    }, [-W, -H, W * 2, H * 2], 8, 1.2);
    this.onPause = o.onPause;
    const a = app.r.atlas;
    SCRAPS.forEach(([f], i) => a.define(`epi/${i}`, scrap(f), 2));
    a.define('epi/reel', redReel, 2);
    a.warm((n) => /^(epi\/|dollL\/|deco\/(flower|leafs)|nell\/(arm|pinch|needle|flat))/.test(n));
    this.begin(this.perform());
  }

  protected override step(dt: number): void {
    this.hand.update(dt);
    for (const f of this.flowers) f.t += dt;
  }

  protected paint(b: Batch, rb: Ribbons, cv: CamVec): void {
    const g = ease(this.gone), nt = this.night, q = this.pose, hd = this.hand, k = ease(this.near);
    const up = this.app.r.viewW < this.app.r.viewH;
    this.cam.x = lerp(up ? -14 : 0, up ? -30 : -38, k);
    this.cam.y = lerp(0, -4, k);
    this.cam.zoom = this.fit(up ? lerp(590, 560, k) : lerp(760, 610, k), lerp(480, 385, k));
    // The window: the sun goes round, and later on it is the moon. In between there is nothing in it.
    const sun = clamp01(1 - nt * 2.4), moon = clamp01(nt * 2.2 - 1.2);
    if (sun > 0) b.draw('story/window', 60 + nt * 90, -20, { sx: 2.4, a: 0.35 * this.lamp * sun, glow: 0.25 * this.lamp * sun });
    if (moon > 0) b.draw('story/window', -34, -14, { sx: -2.4, sy: 2.4, r: 0.62, g: 0.8, b: 1.3, a: 0.3 * this.lamp * moon, glow: 0.3 * this.lamp * moon });
    b.shadow('epi/reel', REEL.x + 7, REEL.y + 9, { sx: 1.25 }, 0.4, 2.4);
    b.draw('epi/reel', REEL.x, REEL.y, { sx: 1.25 });
    for (const [i, [, x, y, rot]] of SCRAPS.entries()) {
      const u = this.laid[i]!;
      if (u <= 0) continue;
      const up = 1 - easeOut(u);
      b.shadow(`epi/${i}`, x + 4 + up * 18, y + 6 + up * 24, { rot, sx: 1 + up * 0.06 }, 0.34, 2 + up * 3);
      b.draw(`epi/${i}`, x, y - up * 10, { rot: rot + up * 0.1, sx: 1 + up * 0.08, fade: 0.62 * nt * (1 - this.awake[i]!), glow: 0.05 * this.awake[i]! });
    }
    b.shadow('story/parcel', -40 - g * 700, 70, { sx: 1.5 }, 0.5, 3.6);
    b.draw('story/parcel', -50 - g * 700, 40 - Math.sin(g * Math.PI) * 60, { sx: 1.5, rot: -g * 0.12 });
    b.flush(cv);
    this.seams(rb);
    if (this.line2 > 0) {
      const x = lerp(FROM.x, TO.x, this.line2), y = lerp(FROM.y, TO.y, this.line2), n = 24, pts: number[] = [];
      for (let i = 0; i <= n; i++) {
        const v = i / n, w = Math.sin(v * 9 + 1) * 7 * (1 - this.snug) * Math.sin(v * Math.PI);
        pts.push(lerp(FROM.x, x, v) - 0.37 * w, lerp(FROM.y, y, v) + 0.93 * w);
      }
      rb.strandShadow(pts, n + 1, 2, 3, 4, 0.4);
      rb.strand(pts, n + 1, 3.2, RED, 1, 0.14);
    }
    rb.flush(cv);
    for (const f of this.flowers) {
      const u = clamp01(f.t / 0.42);
      if (u > 0) b.draw(f.n, f.x, f.y, { rot: f.rot + (1 - u) * 1.2 + Math.sin(this.t * 1.7 + f.x) * 0.05, sx: Math.max(0.01, f.s * (u < 1 ? 1 + 0.35 * Math.sin(u * Math.PI) - (1 - u) ** 2 : 1)) });
    }
    if (this.stuck) {
      b.shadow('dollL/needle', STUCK.x + 7, STUCK.y + 6, { rot: STUCK.rot, sx: 1.5 }, 0.45, 1.4);
      b.draw('dollL/needle', STUCK.x, STUCK.y, { rot: STUCK.rot, sx: 1.5, glow: 0.12 * nt });
    }
    q.t = this.t;
    b.shadow('blob', q.x + 4, q.y + 30, { sx: 2 }, 0.45, 1.6);
    const eye = drawDoll(this.rig, b, { ...q, y: q.y + this.pat * 5, scale: q.scale * (1 - this.pat * 0.05) }, {});
    b.flush(cv);
    // The rest of it, back to the reel.
    const end = this.stuck ? { x: STUCK.x - Math.cos(STUCK.rot) * 15, y: STUCK.y - Math.sin(STUCK.rot) * 15 } : this.line2 > 0 ? FROM : !q.bare ? { x: eye.eyeX, y: eye.eyeY } : this.sewn > 0 && this.sewn < 1 ? this.point() : null;
    if (end) {
      const n = 20, pts: number[] = [], sag = 34 * (1 - this.snug * 0.4);
      for (let i = 0; i <= n; i++) {
        const v = i / n;
        pts.push(lerp(end.x, REEL.x - 6, v) + Math.sin(v * 5 + this.t * 0.9) * 3 * Math.sin(v * Math.PI), lerp(end.y, REEL.y + 8, v) + Math.sin(v * Math.PI) * sag);
      }
      rb.strandShadow(pts, n + 1, 4, 7, 6, 0.3);
      rb.strand(pts, n + 1, 2.1, RED, 1, 0.05 + 0.1 * nt);
      rb.flush(cv);
    }
    if (this.has >= 0) {
      b.shadow(`epi/${this.has}`, hd.x - 6, hd.y + 44, { rot: -0.05, sx: 1.08 }, 0.3, 5);
      b.draw(`epi/${this.has}`, hd.x - 24, hd.y + 16, { rot: -0.05, sx: 1.08 });
    }
    hd.draw(b, this.t);
  }

  /** Along the middle first; and down each of the others as she comes to it. */
  private seams(rb: Ribbons): void {
    const at = this.sewn, dash = (x0: number, y0: number, dx: number, dy: number, n: number, from: number, to: number): void => {
      for (let i = 0; i < n; i++) {
        const u = (i + 0.2) / n, v = (i + 0.78) / n;
        if (lerp(from, to, (i + 1) / n) > at) break;
        const pts = [x0 + dx * u, y0 + dy * u, x0 + dx * v, y0 + dy * v];
        rb.strandShadow(pts, 2, 1, 1.6, 2, 0.4);
        rb.strand(pts, 2, 1.7, RED, 1, 0.03);
      }
    };
    if (at <= 0) return;
    dash(-174, 2, 262, 0, 20, 0, 1);
    dash(-88, -84, 0, 170, 13, 0.33, 0.62);
    dash(0, -84, 0, 170, 13, 0.67, 0.95);
  }
  private point(): { x: number; y: number } {
    return { x: -174 + 262 * this.sewn, y: 2 };
  }

  protected lamps(): void {
    const r = this.app.r, k = this.lamp, nt = this.night;
    if (nt < 1) r.light(420, -330, 260, 1500, 0xffc488, 0.8 * k * (1 - nt));
    if (nt > 0) r.light(-380, -320, 300, 1500, 0x93a8ff, 0.62 * k * nt);
    // It is only a needle. But there is a moon on it.
    if (this.stuck && nt > 0) r.light(STUCK.x + 10, STUCK.y - 14, 60, 150, 0xdfe6ff, 0.5 * k * nt);
    if (this.warm > 0) r.light(-40, -8, 90, 460, 0xffcf96, 1.05 * k * this.warm);
  }

  private *reach(x: number, y: number, sec: number): Beat {
    const hd = this.hand, x0 = hd.x, y0 = hd.y;
    yield* this.tween(sec, (k) => {
      hd.x = lerp(x0, x, k);
      hd.y = lerp(y0, y, k);
    });
  }
  private *walk(x: number, y: number, sec: number): Beat {
    const q = this.pose, x0 = q.x, y0 = q.y;
    q.aim = Math.atan2((y - y0) * 0.3, x - x0);
    let was = 0;
    yield* this.tween(sec, (k) => {
      q.x = lerp(x0, x, k);
      q.y = lerp(y0, y, k);
      q.walk += (Math.hypot(x - x0, y - y0) * (k - was)) / q.scale;
      was = k;
      q.run = 0.8 * Math.min(1, 4 * k * (1 - k) + 0.1);
    });
    q.run = 0;
  }

  private *perform(): Beat {
    const a = this.app.audio, hd = this.hand, q = this.pose, l = EPILOGUE;
    a.play('epilogue', 0.05);
    // (It may have to be sent for. Nobody waits long for it.)
    yield* this.until(() => a.into('epilogue') >= 0, 1.6);
    const t0 = this.t - Math.max(0, a.into('epilogue')), at = (sec: number): Beat => this.until(() => this.t - t0 >= sec);
    this.also(this.tween(2.4, (k) => (this.lamp = k)));
    yield* at(1.5);
    yield* this.line(l[0]!, 4);
    yield* at(6.3);
    yield* this.line(l[1]!, 5.2);
    yield* at(12.4);
    yield* this.line(l[2]!, 3.9);
    yield* at(17.6);
    this.also(this.line(l[3]!, 4));
    yield* at(18.5);
    a.sfx('swipe', { gain: 0.5, rate: 0.6 });
    this.also(this.tween(3.4, (k) => (this.gone = k)));
    // One to a beat, as they come to hand.
    yield* at(22.7);
    this.also(this.line(l[4]!, 4.6));
    hd.pose = 'pinch';
    hd.on = true;
    this.has = 0;
    hd.away(SCRAPS[0]![1] + 24, SCRAPS[0]![2] - 16);
    for (const [i, [, x, y]] of SCRAPS.entries()) {
      yield* this.reach(x + 24, y - 16, i ? 0.4 : 1.6);
      yield* at(24.45 + i * 0.655);
      hd.leaning = 1;
      this.has = -1;
      this.also(this.tween(0.24, (k) => (this.laid[i] = k), (k) => k));
      a.sfx('puff', { gain: 0.32, rate: 0.9 + i * 0.04 });
      a.sfx('stitch', { gain: 0.3, rate: 0.7 + i * 0.05 });
      yield* this.wait(0.12);
      hd.leaning = 0;
      if (i + 1 < SCRAPS.length) this.has = i + 1;
    }
    // A thread along them.
    hd.pose = 'needle';
    yield* this.reach(-174, 2, 0.5);
    for (let i = 1; i <= 20; i++) {
      const s0 = this.sewn;
      yield* this.tween(0.115, (k) => {
        this.sewn = lerp(s0, i / 20, k);
        hd.x = this.point().x;
        hd.y = 2 - Math.sin(k * Math.PI) * 9;
      }, (k) => k);
      if (i % 2) a.sfx('stitch', { gain: 0.26, rate: 0.85 + (i % 4) * 0.05 });
    }
    this.sewn = 1;
    this.light(MOONLIT, 4.6);
    this.also(this.tween(4.6, (k) => (this.night = k), (k) => k));
    this.also(this.line(l[5]!, 4.6));
    yield* this.reach(STUCK.x - 30, STUCK.y + 30, 0.6);
    hd.leaning = 1;
    yield* this.wait(0.16);
    this.stuck = true;
    a.sfx('pin_back', { gain: 0.5, rate: 0.8 });
    hd.pose = 'flat';
    hd.leaning = 0;
    // She knows perfectly well.
    yield* this.reach(q.x - 6, q.y - 54, 1);
    for (let i = 0; i < 2; i++) {
      hd.leaning = 1;
      yield* this.tween(0.2, (k) => (this.pat = k));
      if (!i) a.sfx('puff', { gain: 0.25, rate: 0.8 });
      hd.leaning = 0;
      yield* this.tween(0.24, (k) => (this.pat = 1 - k));
    }
    yield* this.reach(q.x + 700, q.y - 900, 1.7);
    hd.on = false;
    // Nothing at all. And then, outside:
    yield* at(37);
    q.aim = Math.PI + 0.25;
    yield* at(38.1);
    this.also(this.line(l[6]!, 5));
    this.also(this.tween(8, (k) => (this.near = k)));
    yield* at(39.1);
    a.sfx('puff', { gain: 0.2, rate: 1.1 });
    yield* this.tween(0.45, (k) => {
      q.sit = 1 - k;
      q.y = 96 - 7 * k;
    });
    yield* this.wait(0.5);
    yield* this.walk(FROM.x, FROM.y, 1.35);
    q.aim = Math.PI - 0.5;
    yield* at(42.4);
    // It is as long as she is.
    this.stuck = false;
    q.bare = false;
    a.sfx('slip', { gain: 0.5, rate: 1.1 });
    this.also(this.tween(0.4, (k) => (q.pull = 1 - k)));
    yield* this.wait(0.6);
    const ang = Math.atan2(TO.y - FROM.y, TO.x - FROM.x);
    q.aim = ang;
    yield* at(45.05);
    // All the way to the end.
    a.sfx('lunge', { gain: 0.8 });
    q.lunge = 1;
    q.lungeAng = ang;
    let through = 0;
    yield* this.tween(0.4, (k) => {
      this.line2 = k;
      q.x = lerp(FROM.x, TO.x, k);
      q.y = lerp(FROM.y, TO.y, k);
      for (const i of [5, 4, 1, 0]) if (this.awake[i] === 0 && q.x < SCRAPS[i]![1] + 20) {
        this.awake[i] = 0.01;
        this.also(this.tween(0.7, (u) => (this.awake[i] = Math.max(0.01, u))));
        a.sfx('pierce', { gain: 0.5, rate: 0.9 + through++ * 0.08 });
      }
    }, easeOut);
    q.lunge = 0;
    a.sfx('lunge_end', { gain: 0.6 });
    this.also(this.tween(0.3, (k) => (q.land = 1 - k)));
    this.also(this.tween(0.5, (k) => (this.snug = k), easeOut));
    this.also(this.tween(1.6, (k) => (this.warm = k)));
    a.sfx('sewn', { gain: 0.45 });
    for (let i = 0; i < 26; i++) {
      const u = 0.06 + 0.9 * (i / 26), v = (i % 2 ? 1 : -1) * (12 + ((i * 37) % 40)), n = ['deco/flowerA', 'deco/flowerB', 'deco/flowerC', 'deco/leafs'][(i * 7) % 4]!;
      this.flowers.push({ n, x: lerp(FROM.x, TO.x, u) + 0.37 * v, y: lerp(FROM.y, TO.y, u) - 0.93 * v, rot: ((i * 53) % 10) / 10 - 0.5, s: 0.7 + ((i * 29) % 10) / 22, t: -0.1 - Math.abs(u - 0.5) * 0.9 - ((i * 13) % 7) * 0.03 });
    }
    for (const i of [2, 3]) this.also(this.tween(1.1, (k) => (this.awake[i] = Math.max(0.01, k))));
    yield* at(47.6);
    // And then she sits down by it, for a while, and looks at what there is.
    q.aim = 0.8;
    a.sfx('puff', { gain: 0.2 });
    yield* this.tween(0.4, (k) => {
      q.sit = k;
      q.y = TO.y + 5 * k;
    });
    yield* at(51.4);
    this.light({ ...MOONLIT, ambientK: 0, keyK: 0, bloom: 0 }, 1.8);
    this.also(this.tween(1.8, (k) => (this.lamp = 1 - k)));
    yield* this.wait(2);
    this.o.onDone();
  }
}
