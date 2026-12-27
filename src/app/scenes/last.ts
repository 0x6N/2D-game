// The last square: white linen, no enemies. On the first full night she only sits down and waits to
// see what happens next. After that she sews one word a night, and somebody answers.
import type { App } from '../app.ts';
import { Directed, type Beat, easeOut } from './directed.ts';
import { World } from '../../sim/world.ts';
import { Arena } from '../../sim/arena.ts';
import type { Prop, PropDef } from '../../sim/ents.ts';
import { Thread } from '../../sim/thread.ts';
import { DT, noInput } from '../../sim/types.ts';
import { WorldView } from '../../view/worldview.ts';
import { DEFAULT_MOOD, type Mood, type Renderer } from '../../gfx/renderer.ts';
import { LINEN_FLOOR } from '../../art/floors.ts';
import { PROP_ART } from '../../art/creatures/index.ts';
import { Hand } from '../../view/hand.ts';
import { BIG, LEFT, RIGHT, ROW_Y, type Look, SLATE, drawLetter, spell, spellHers, wordWidth } from '../../view/sewnwords.ts';
import { Foley } from '../../audio/foley.ts';
import { AFTER, ANSWERS, FIRST_NIGHT, LAST_NIGHT, PUT_BACK, SLOTS, WORD_NIGHTS, optionsFor } from '../../content/story.ts';
import { HAND_POSES } from '../../content/bosses/nell.ts';
import { letter } from '../../art/lettering.ts';
import { FONT } from '../../view/numbers.ts';
import * as S from '../../art/shape.ts';
import { Weave, type Emb } from '../../art/emb.ts';
import { clamp, damp, dist, lerp } from '../../core/math.ts';
import type { SimEvent } from '../../sim/events.ts';

export const LINEN_NIGHT: Mood = {
  ...DEFAULT_MOOD, ambient: 0x7c8bc4, ambientK: 0.5, key: 0xc7d2ff, keyK: 0.6, keyDir: [-0.4, -0.62, 0.62], void0: 0x0b0a16, void1: 0x181630, sat: 0.94, vignette: 0.5, bloom: 0.36,
};
export const LINEN_DAWN: Mood = {
  ...DEFAULT_MOOD, ambient: 0xd7b6b4, ambientK: 0.5, key: 0xffc58c, keyK: 0.86, keyDir: [0.74, -0.42, 0.5], void0: 0x2d2834, void1: 0x5c4e4d, lift: [0.012, 0.004, 0], gain: [1.07, 1, 0.91], sat: 1.1, contrast: 1.02, vignette: 0.3, bloom: 0.36,
};

/** Bed linen seen from very close: eight squares by five. */
export const linenWorld = (seed: number): World => {
  const w = new World(new Arena(['########', '########', '########', '########', '########'], 150), seed, new Map());
  w.autoClear = false;
  w.stats.spool = 14;
  w.stats.pinRegen = 0.3;
  w.applyStats = () => undefined;
  return w;
};

const LTR: PropDef = { id: 'story-letter', r: 27, solid: false, fixed: true, weight: 1, mass: 1e6 };
const TAG: PropDef = { id: 'story-tag', r: 58, solid: false, fixed: true, weight: 1, mass: 1e6 };
PROP_ART.set('story-letter', {
  id: 'story-letter', recipes: {}, shadow: 0,
  draw: (g, p) => {
    const ch = String.fromCharCode(p.n['ch'] ?? 65), sewn = p.n['sewn'] ?? 0, look: Look = sewn > 0 ? 'sewn' : p.n['holes'] ? 'holes' : 'pencil', pop = p.n['pop'] ?? 0;
    drawLetter(g.b, look, ch, g.x, g.y, { sx: 1 + pop * 0.28, a: p.n['a'] ?? 1, rot: Math.sin(p.wobble * 15) * p.wobble * 0.08, glow: pop * 0.4 });
  },
});
PROP_ART.set('story-tag', {
  id: 'story-tag', recipes: {}, shadow: 0,
  draw: (g, p, t) => {
    const k = p.n['k'] ?? 1, name = TAG_NAMES[p.n['i'] ?? 0]!, sway = Math.sin(t * 1.4 + p.id) * 0.03 + Math.sin(p.wobble * 14) * p.wobble * 0.12;
    g.b.shadow(name, g.x + 5, g.y + 9, { rot: sway, sx: k }, 0.36 * k, 2.2);
    g.b.draw(name, g.x, g.y, { rot: sway, sx: k * (1 + p.wobble * 0.08) });
  },
});
let TAG_NAMES: string[] = [];

/** A strip of tape with a word on it and a pin through the top. */
const tag = (word: string) => (e: Emb): void => {
  const w = wordWidth(word, 40) / 2 + 22;
  e.fabric(S.rect(-w, -27, w * 2, 54, 5), { color: 0xf8f0dd, weave: Weave.Linen, puff: 6, lift: 0.85, shadow: 0.8, pitch: 1.5, fray: 3 });
  e.run(S.rect(-w + 6, -21, w * 2 - 12, 42, 3), 0xb7986b, { w: 1.4, closed: true, len: 4.4, gap: 3 });
  letter(e, FONT, word, 0, 14, { size: 40, color: 0xd2332e, outline: 0x7d1a1e, align: 'center', angle: -0.35, w: 1.8, outlineW: 1.7 });
  e.line(-3, -36, 6, -18, 0xc6ced9, { w: 2, shadow: 1 });
  e.bead(-4, -38, 4.6, 0xe9b44c);
};

/** The correspondence on the floor of the last fight, coming undone a row at a time, and the hand that is doing it. */
export const dressLinen = (v: WorldView, w: World, words: readonly string[]): void => {
  const rows = words.map((word, i) => ({ i, l: spell(word, LEFT, BIG), a: ANSWERS[i] ? spellHers(ANSWERS[i]!) : [] })), hand = new Hand();
  v.faded = 0;
  v.ground = (b, _t, at) => {
    for (const r of rows) {
      const gone = (w.n[`gone${r.i}`] ?? 0) * r.l.length;
      r.l.forEach((g, j) => {
        const [x, y] = at(g.x, ROW_Y[r.i]!);
        drawLetter(b, r.l.length - 1 - j < gone ? 'holes' : 'sewn', g.ch, x, y);
      });
      for (const g of r.a) {
        const [x, y] = at(g.x, ROW_Y[r.i]! + (g.y ?? 0));
        drawLetter(b, 'hers', g.ch, x, y, { rot: g.rot ?? 0 });
      }
    }
  };
  v.overlay = (b, t) => {
    const h = w.enemies.find((e) => e.def.id === 'nell');
    if (!h) return;
    hand.on = true;
    hand.x = h.n['hx'] ?? 0;
    hand.y = h.n['hy'] ?? 0;
    hand.pose = HAND_POSES[h.n['pose'] ?? 0]!;
    hand.press += ((h.n['press'] ?? 0) - hand.press) * 0.3;
    // Seen through a little when she is over the doll, so nobody is ever lost under her.
    const p = w.player, over = p.x > hand.x - 60 && p.y < hand.y + 40 && p.x - hand.x < 420 && hand.y - p.y < 520;
    hand.a += ((over && !w.n['mending'] ? 0.5 : 1) - hand.a) * 0.12;
    hand.draw(b, t);
  };
  v.lamps = (r) => r.light(-330, -260, 260, 1250, 0xffcf94, 0.75);
};

interface Row {
  word: string;
  hers: boolean;
  /** Look of each letter, and a pop as it changes. */
  l: { ch: string; x: number; y?: number; rot?: number; look: Look | null; pop: number }[];
  y: number;
}

/** The linen, the light, the hand and whatever has been sewn: everything the last square's scenes share. */
export abstract class LastStage extends Directed {
  readonly w: World;
  readonly view: WorldView;
  protected readonly foley: Foley;
  protected readonly hand = new Hand();
  protected readonly inp = noInput();
  protected acc = 0;
  /** May she move? */
  protected free = true;
  protected walked = 0;
  /** Where her feet are taking her when nobody is steering. */
  private stride: [number, number] = [0, 0];
  protected rows: Row[] = [];
  protected readonly cam: { x: number; y: number; zoom: number };
  /** Where one is really standing: see `draw`. */
  private readonly eye = { x: 0, y: 0, zoom: 1 };
  /** Going along with her, 0..1. */
  private along = 0;
  /** Daylight, 0..1. */
  protected window = 0;

  constructor(app: App, mood: Mood, thread: { color: number; glow: number }) {
    super(app, mood);
    this.tone = 'ink';
    const w = (this.w = linenWorld(31));
    w.player.x = w.player.px = 0;
    w.player.y = w.player.py = 150;
    w.player.aim = -1.2;
    this.view = new WorldView(app.r, w, LINEN_FLOOR, 404);
    this.view.faded = 0;
    this.view.aimLine = false;
    this.view.nameless = true;
    this.view.shakeScale = app.settings.shake;
    this.view.threadColor = thread.color;
    this.view.threadGlow = thread.glow;
    this.cam = { x: 0, y: 10, zoom: (this.shape = this.all()) };
    Object.assign(this.eye, this.cam);
    this.view.fixedCam = this.eye;
    this.foley = new Foley(app.audio, w, () => 0, () => 640);
    this.view.ground = (b, _t, at) => {
      for (const r of this.rows) for (const g of r.l) if (g.look) {
        const [x, y] = at(g.x, r.y + (g.y ?? 0));
        drawLetter(b, g.look, g.ch, x, y, { sx: 1 + g.pop * 0.25, glow: g.pop * 0.35, rot: g.rot ?? 0 });
      }
    };
    this.view.overlay = (b, t) => this.hand.draw(b, t);
    this.view.lamps = (r) => this.daylight(r);
  }

  override dispose(): void {
    super.dispose();
    this.view.dispose();
  }

  /** Light from a window that is out of the picture: low, warm, coming in from the right. */
  private daylight(r: Renderer): void {
    this.view.own = 1 - 0.75 * this.window;
    if (this.window <= 0) return;
    r.light(620, -330, 240, 1500, 0xffb878, 0.47 * this.window);
    r.light(120, -60, 420, 1100, 0xffd9ae, 0.17 * this.window);
  }

  protected put(word: string, i: number, look: Look | null, hers = false): Row {
    const r: Row = { word, hers, y: ROW_Y[i]!, l: (hers ? spellHers(word) : spell(word, LEFT, BIG)).map((g) => ({ ...g, look, pop: 0 })) };
    this.rows.push(r);
    return r;
  }

  // ------------------------------------------------------------------ running about

  /** She is about to be sent somewhere, or not. */
  protected aimed(): void {}
  /** Something happened in the world. */
  protected heard(_e: SimEvent): void {}
  /** She pulled her thread tight. */
  protected tighten(): void {
    this.w.player.pullT = 0;
    this.letGo();
  }
  /** The thread is out of her hand; and if she was in the middle of a lunge, then so is that. */
  protected letGo(): void {
    const p = this.w.player;
    if (p.state === 'lunge') {
      p.state = 'free';
      p.vx = p.ldx * 200;
      p.vy = p.ldy * 200;
    }
    this.w.thread = new Thread();
  }

  /** How near one can stand and still see the whole square; and what that was when last looked at. Turn the phone round, and she is still in the picture. */
  private all(): number {
    return Math.min(this.app.r.viewH / 800, this.app.r.viewW / 1290);
  }
  private shape: number;

  protected override step(dt: number): void {
    const now = this.all();
    if (now !== this.shape) this.cam.zoom *= now / this.shape;
    this.shape = now;
    const w = this.w, app = this.app;
    this.hand.update(dt);
    for (const r of this.rows) for (const g of r.l) g.pop = Math.max(0, g.pop - dt * 3.2);
    for (const p of w.props) p.n['pop'] = Math.max(0, (p.n['pop'] ?? 0) - dt * 3.2);
    app.hands(this.inp, w);
    if (!this.free) {
      this.inp.mx = this.stride[0];
      this.inp.my = this.stride[1];
      this.inp.lunge = this.inp.pull = false;
    } else this.aimed();
    // Pulling here tightens things where they stand: letters do not fly.
    if (this.inp.pull) {
      this.inp.pull = false;
      this.pulling = true;
    }
    // Not in mid-air: when she lands.
    if (this.pulling && w.player.state !== 'lunge') {
      this.pulling = false;
      this.tighten();
    }
    this.acc += dt;
    let n = 0;
    while (this.acc >= DT && n++ < 12) {
      this.acc -= DT;
      w.step(this.inp);
      this.inp.lunge = false;
    }
    const p = w.player;
    this.walked += dist(p.x, p.y, p.px, p.py) * n;
    for (const e of w.events) {
      this.foley.on(e);
      this.heard(e);
    }
    this.view.consume(w.events);
    w.events.length = 0;
    this.foley.update(dt);
  }

  // ------------------------------------------------------------------ moves

  private pulling = false;

  /** She goes over there by herself, in no hurry. */
  protected *stroll(x: number, y: number, max = 6): Beat {
    const p = this.w.player;
    this.free = false;
    for (let t = 0; t < max; t += this.dt) {
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      if (d < 10) break;
      const k = Math.min(0.72, d / 60);
      this.stride = [(dx / d) * k, (dy / d) * k];
      yield;
    }
    this.stride = [0, 0];
  }

  protected *zoom(x: number, y: number, z: number, sec: number): Beat {
    const a = { ...this.cam }, was = this.shape;
    yield* this.tween(sec, (k) => {
      this.cam.x = lerp(a.x, x, k);
      this.cam.y = lerp(a.y, y, k);
      // (In whatever shape the window has turned into on the way.)
      this.cam.zoom = (lerp(a.zoom, z, k) * this.shape) / was;
    });
  }
  protected *reach(x: number, y: number, sec: number): Beat {
    const h = this.hand, a = h.x, b = h.y;
    yield* this.tween(sec, (k) => {
      h.x = lerp(a, x, k);
      h.y = lerp(b, y, k);
    });
  }
  protected *leave(sec = 1.5): Beat {
    this.hand.leaning = 0;
    yield* this.reach(this.hand.x + 760, this.hand.y - 980, sec);
    this.hand.on = false;
  }

  protected draw(dt: number): void {
    // Held upright there is not the width for the whole square and anybody in it. While she is running about, one goes along with her instead; when somebody else is doing something, back again.
    const r = this.app.r, p = this.w.player, a = this.w.arena;
    this.along = damp(this.along, r.viewH > r.viewW * 1.15 && this.free ? 1 : 0, 2.6, dt);
    // (And with what she has been asked to go through, whichever side of her that is.)
    const wanted = this.w.props.filter((q) => !q.dead && q.r > 0 && !q.strung), side = (q: Prop): number => q.n['half'] ?? q.r, asks = wanted.some((q) => q.n['half']), lo = Math.min(p.x, ...(asks ? [LEFT - 14] : []), ...wanted.map((q) => q.x - side(q))), hi = Math.max(p.x, ...wanted.map((q) => q.x + side(q)));
    const z = Math.max(this.cam.zoom, Math.min(this.cam.zoom * (1 + 0.55 * this.along), asks ? r.viewW / (hi - lo + 24) : 9)), half = r.viewW / z / 2, mx = Math.max(0, a.w / 2 + 46 - half), my = Math.max(0, a.h / 2 + 90 - r.viewH / z / 2);
    this.eye.x = lerp(this.cam.x, clamp(hi - lo < half * 2 ? (lo + hi) / 2 : p.x < (lo + hi) / 2 ? lo + half - 40 : hi - half + 40, -mx, mx), this.along);
    this.eye.y = lerp(this.cam.y, clamp(p.y, -my, my) + 34, this.along);
    this.eye.zoom = z;
    this.view.frame(clamp(this.acc / DT, 0, 1), dt, { hud: false });
  }
}

export interface LastOpts {
  /** Words already sewn on earlier nights. */
  words: readonly string[];
  kind: 'first' | 'word' | 'final' | 'after';
  /** Afterwards: how many times she has been here since. Nothing for the first. */
  turn?: number;
  thread: { color: number; glow: number };
  onDone: (word: string | null) => void;
  onPause: () => void;
}

export class LastSquare extends LastStage {
  private card = 0;
  private cardAt = { x: 0, y: 0 };
  /** The words there are to choose from, while there are; the ones she has been through on this lunge; which has been pointed at; and one she has to go on to. */
  private tags: Prop[] = [];
  private hits: number[] = [];
  private meant = -1;
  private onTo: Prop | null = null;

  constructor(app: App, private readonly o: LastOpts) {
    super(app, LINEN_NIGHT, o.thread);
    this.onPause = o.onPause;
    const letters = this.view.ground!;
    this.view.ground = (b, t, at) => {
      if (o.kind === 'after') {
        b.draw('story/linnet', 0, -30, { sx: 1.18 });
        b.draw('story/dollmotif', 190, 48, {});
        return;
      }
      letters(b, t, at);
      if (this.card > 0) {
        b.shadow('story/card', this.cardAt.x + 5, this.cardAt.y + 8, { sx: this.card }, 0.4, 2);
        b.draw('story/card', this.cardAt.x, this.cardAt.y, { sx: 0.8 + 0.2 * this.card, a: Math.min(1, this.card * 2) });
      }
    };
    // Sew the hands this night will want while it is still dark.
    const poses = o.kind === 'word' ? (['ripper|pinch', 'ripper|needle', 'needle', 'needle', 'needle|flat'][o.words.length] ?? '') : o.kind === 'first' ? '' : 'flat';
    if (poses) app.r.atlas.warm((n) => new RegExp(`^nell/(arm|${poses})`).test(n));
    this.recall();
    // With five rows on it there is no room left at the bottom for what is being said: the whole of it goes up a little.
    if (o.kind === 'final' || (o.kind === 'word' && o.words.length > 3)) this.cam.y += 34;
    this.begin(o.kind === 'first' ? this.first() : o.kind === 'word' ? this.wordNight() : o.kind === 'after' ? this.after() : this.final());
  }

  /** Puts back everything said so far. */
  private recall(): void {
    const n = this.o.words.length;
    if (this.o.kind === 'after') return;
    this.o.words.forEach((word, i) => {
      // The first word was unpicked, and stays that way until she sews it in again.
      this.put(word, i, i === 0 && n === 1 ? 'holes' : 'sewn');
      if (ANSWERS[i]) this.put(ANSWERS[i]!, i, 'hers', true);
    });
    if (n >= 1) this.placeCard();
    if (n === 1) this.card = 1;
  }
  private placeCard(): void {
    this.cardAt = { x: LEFT + wordWidth('LINNET', BIG) + 96, y: ROW_Y[0] - 4 };
  }

  protected override heard(e: SimEvent): void {
    if (e.e === 'pierce' && e.ent.etype === 'prop' && (e.ent as Prop).def === TAG) this.hits.push((e.ent as Prop).n['i'] ?? 0);
  }
  /** Which of the words is there, if any is. */
  private tagAt(x: number, y: number, more = 0): number {
    return this.tags.findIndex((q) => Math.abs(x - q.x) < q.n['half']! + more && Math.abs(y - q.y) < 38 + more);
  }
  protected override aimed(): void {
    if (!this.tags.length) return;
    const p = this.w.player, inp = this.inp, r = this.app.r, k = r.viewH / r.cam.zoom / window.innerHeight;
    if (this.onTo) {
      // It was further off than one lunge.
      inp.ax = this.onTo.x - p.x;
      inp.ay = this.onTo.y - p.y;
      inp.reach = Math.hypot(inp.ax, inp.ay) + 30;
      inp.lunge = true;
      this.onTo = null;
    } else if (inp.lunge && p.state === 'free') {
      this.hits.length = 0;
      // With a pointer, or a finger, one of them has been pointed at or it has not.
      this.meant = inp.reach === undefined ? -1 : this.tagAt(p.x + inp.ax * k, p.y - 8 + inp.ay * k, 12);
    }
  }

  protected override tighten(): void {
    const w = this.w, th = w.thread, got = th.beads.map((b) => b.ent as Prop).filter((p) => p.def === LTR && !p.n['sewn']);
    w.player.pullT = 0;
    this.letGo();
    for (const b of th.beads) b.ent.strung = 0;
    if (!got.length) {
      this.app.audio.sfx('dry', { gain: 0.6 });
      return;
    }
    const z = got[got.length - 1]!, e: SimEvent = { e: 'pull', id: -1, n: got.length, total: 0, sum: { n: got.length, chips: 0, mult: 1, total: 0, parts: [] }, mine: false, patterns: [], ax: z.x, ay: z.y, anchor: 'tack', closes: false, flying: false, heft: 0.3 };
    this.view.consume([e]);
    this.foley.on(e);
    got.forEach((p, i) => (p.n['due'] = this.t + 0.12 + i * 0.075));
  }

  // ------------------------------------------------------------------ pieces of the script

  private *sit(wait?: number): Beat {
    this.hint(FIRST_NIGHT.sit);
    this.app.input.flush();
    yield* this.until(() => this.app.input.take('interact'), wait);
    this.hint('');
    this.free = false;
    this.letGo();
    this.view.sitting = true;
    this.app.audio.sfx('lunge_end', { gain: 0.5, rate: 0.8 });
    yield* this.wait(0.9);
  }
  private *lieDown(): Beat {
    this.view.sitting = false;
    this.view.asleep = true;
    this.app.audio.sfx('lunge_end', { gain: 0.6, rate: 0.7 });
    yield* this.wait(1.1);
  }

  /** Letters appear in pencil (or as old holes); go through them and pull tight. */
  private *sew(i: number, word: string, old: boolean): Beat {
    const w = this.w, ps: Prop[] = [];
    for (const [j, g] of spell(word, LEFT, BIG).entries()) {
      const p = w.addProp(LTR, g.x, ROW_Y[i]!);
      p.n['ch'] = g.ch.charCodeAt(0);
      p.n['holes'] = old ? 1 : 0;
      p.n['a'] = 0;
      ps.push(p);
      const born = this.t + j * 0.07;
      this.also((function* (s: LastSquare): Beat {
        yield* s.until(() => s.t >= born);
        yield* s.tween(0.3, (k) => (p.n['a'] = k));
      })(this));
    }
    yield* this.wait(0.4);
    let told = 0;
    while (ps.some((p) => !p.n['sewn'])) {
      for (const p of ps) if (p.n['due'] && this.t >= p.n['due'] && !p.n['sewn']) {
        p.n['sewn'] = 1;
        p.n['pop'] = 1;
        this.view.cloth.pinch(p.x, p.y, 90, 320);
        this.view.fx.burst(p.x, p.y, 5, [0xd2332e, 0xe9b44c, 0xf3e6cf], 170, { up: 130 });
        this.app.audio.note(ps.indexOf(p), 0.8, clamp(p.x / 640, -0.7, 0.7));
        this.app.audio.sfx('stitch', { pan: clamp(p.x / 640, -0.7, 0.7) });
      }
      // (For a thumb those words are the button itself. It is there for as long as there is anything to pull; anybody else has only to be told once, and again when there is nothing else left to do.)
      const n = w.thread.beads.length, thumb = this.app.input.device === 'touch';
      if (n > 0 && (told < 2 || thumb || n >= ps.filter((p) => !p.n['sewn'] && !p.n['due']).length)) {
        this.hint('{pull} to pull it tight||{pull} it tight');
        told = Math.max(told, 1);
      } else if (n === 0 && told !== 1) this.hint('{lunge} Go through the letters||**Tap** a letter, and go through it');
      else if (told === 1 && n === 0) {
        this.hint('');
        told = 2;
      }
      yield;
    }
    this.hint('');
    this.free = false;
    this.letGo();
    yield* this.wait(0.45);
    // All at once, tight.
    for (const p of ps) p.dead = true;
    if (i === 0) this.rows = this.rows.filter((q) => q.hers || q.y !== ROW_Y[0]);
    for (const g of this.put(word, i, 'sewn').l) g.pop = 1;
    const mid = LEFT + wordWidth(word, BIG) / 2;
    this.view.cloth.pinch(mid, ROW_Y[i]!, 300, 900);
    this.view.sproutAt(mid, ROW_Y[i]!, wordWidth(word, BIG) + 40, 12);
    void this.app.audio.sting('sting_word', 0.3, 2.4);
    yield* this.wait(1.6);
    this.free = true;
  }

  private *choose(i: number): Generator<void, string, void> {
    const opts = optionsFor(i, this.o.words), w = this.w;
    TAG_NAMES = opts.map((q) => `tag/${q}`);
    opts.forEach((q) => this.app.r.atlas.define(`tag/${q}`, tag(q)));
    const ps = opts.map((q, j) => {
      const p = w.addProp({ ...TAG, r: Math.min(66, wordWidth(q, 40) / 2 + 12) } as PropDef, (j - (opts.length - 1) / 2) * 350, ROW_Y[i]! + (i > 3 ? -20 : 0));
      (p as { def: PropDef }).def = TAG;
      p.n['i'] = j;
      p.n['k'] = 0;
      // (What is written on it is wider than what can be hit.)
      p.n['half'] = wordWidth(q, 40) / 2 + 26;
      return p;
    });
    yield* this.tween(0.5, (k) => ps.forEach((p) => (p.n['k'] = easeOut(k))));
    this.tags = ps;
    // (Not from on top of one of them: whichever way she went, that would be the first she went through; and nobody could read it.)
    if (this.tagAt(w.player.x, w.player.y, 30) >= 0) {
      yield* this.stroll(w.player.x, ROW_Y[i]! + 122, 2);
      this.free = true;
    }
    this.hits.length = 0;
    this.meant = -1;
    this.hint('{lunge} Choose one||**Tap** the one you mean', i > 3);
    // The one that was meant, and not whichever happens to hang in between. Without a pointer it is the last she went through.
    let got = -1, tries = 0;
    while (got < 0) {
      yield;
      const p = w.player;
      if (p.state !== 'free' || (!this.hits.length && this.meant < 0)) continue;
      if (this.meant >= 0) {
        if (this.hits.includes(this.meant) || this.tagAt(p.x, p.y) === this.meant || ++tries > 4) got = this.meant;
        else if (!this.onTo) this.onTo = ps[this.meant]!;
      } else {
        got = this.hits.at(-1) ?? -1;
        this.hits.length = 0;
      }
    }
    this.hint('');
    this.tags = [];
    this.meant = -1;
    this.letGo();
    this.app.audio.sfx('ui.ok');
    // The others come off their pins.
    yield* this.tween(0.55, (k) => ps.forEach((p, j) => {
      if (j === got) p.n['k'] = 1 + 0.12 * Math.sin(k * Math.PI);
      else {
        p.y += k * 9;
        p.n['k'] = 1 - k;
      }
    }));
    yield* this.tween(0.25, (k) => (ps[got]!.n['k'] = 1 - k));
    for (const p of ps) p.dead = true;
    return opts[got]!;
  }

  // ------------------------------------------------------------------ the nights

  private *first(): Beat {
    const T = FIRST_NIGHT;
    this.app.audio.play('last');
    yield* this.wait(1);
    yield* this.line(T.enter, 4.6);
    yield* this.until(() => this.walked > 160, 5);
    yield* this.line(T.look, 2.6);
    yield* this.sit();
    this.app.audio.play('dawn', 4);
    this.light(LINEN_DAWN, 30);
    this.also(this.tween(30, (k) => (this.window = k)));
    this.also(this.zoom(this.w.player.x * 0.6, this.w.player.y * 0.5, this.cam.zoom * 1.35, 24));
    for (const l of T.sat) {
      yield* this.line(l, 3.9);
      yield* this.wait(0.7);
    }
    for (const l of T.morning) yield* this.line(l, 3);
    yield* this.lieDown();
    yield* this.wait(1.6);
    this.o.onDone(null);
  }

  private *final(): Beat {
    const T = LAST_NIGHT;
    this.app.audio.play('last');
    yield* this.wait(1.1);
    yield* this.line(T.enter, 3);
    yield* this.sit();
    yield* this.line(T.sit, 4.4);
    this.app.audio.play(null, 2.5);
    yield* this.wait(2.2);
    // A shadow first.
    const h = this.hand;
    h.pose = 'flat';
    h.away(this.w.player.x + 200, this.w.player.y - 60);
    h.on = true;
    yield* this.reach(this.w.player.x + 330, this.w.player.y - 210, 2.6);
    yield* this.line(T.early, 2.6);
    this.o.onDone(null);
  }

  private *wordNight(): Beat {
    const n = this.o.words.length, W = WORD_NIGHTS[n]!, a = this.app.audio;
    a.play('last');
    yield* this.wait(0.9);
    yield* this.line(W.enter);
    if (n === 1) {
      yield* this.sew(0, 'LINNET', true);
      for (const l of PUT_BACK) yield* this.line(l, 2.2);
      yield* this.tween(0.4, (k) => (this.card = 1 - k));
    }
    this.also(this.line(W.sew, 5));
    const word = optionsFor(n, this.o.words).length > 1 ? yield* this.choose(n) : SLOTS[n]!.options[0]!;
    yield* this.sew(n, word, n === 0);
    yield* this.line(W.tight, 3.4);
    yield* this.sit();
    a.play('dawn', 4);
    this.light(LINEN_DAWN, 11);
    this.also(this.tween(11, (k) => (this.window = k)));
    yield* this.wait(2.4);
    yield* this.lieDown();
    const keep = { ...this.cam };
    // Close on the word for the first night; after that, wide enough for the question and the answer.
    this.also(n ? this.zoom(0, ROW_Y[n]! * 0.72 - 40, Math.min(this.cam.zoom * 1.25, this.app.r.viewW / 1130), 5) : this.zoom(-160, ROW_Y[0] * 0.72 - 110, this.cam.zoom * 1.42, 5));
    yield* this.wait(3.4);
    yield* this.answer(n, word);
    this.also(this.zoom(keep.x, keep.y, keep.zoom, 5));
    for (const l of W.answer) yield* this.line(l, 3.4);
    yield* this.wait(1.2);
    yield* this.lastly();
    this.o.onDone(word);
  }

  // ------------------------------------------------------------------ what comes back

  private *answer(n: number, word: string): Beat {
    const h = this.hand, y = ROW_Y[n]!, end = LEFT + wordWidth(word, BIG);
    const enter = (pose: Hand['pose'], x: number, yy: number): void => {
      h.pose = pose;
      h.away(x, yy);
      h.on = true;
      h.leaning = 0;
    };
    if (n === 0) {
      // She unpicks it, as she has unpicked everything. But slowly, and in one length, from the last letter to the first: nothing is cut. And she winds it up as she goes.
      enter('ripper', end + 40, y);
      yield* this.reach(end + 40, y, 2.6);
      yield* this.wait(1.9);
      const r = this.rows.find((q) => !q.hers && q.y === y)!, last = r.l[r.l.length - 1]!, out: { x: number; y: number; turns: number; hx: number; hy: number; slack: number } = { x: last.x, y, turns: 0, hx: Math.min(end + 84, 520), hy: y + 70, slack: 1 };
      // The end that is still in the cloth, the slack of it, and what has been wound up so far.
      const lay = (): void => {
        const p: number[] = [], my = Math.max(out.y, out.hy) + 34 * out.slack, d = Math.hypot(out.hx - out.x, out.hy - out.y);
        if (d > 4) for (let i = 0; i <= 14; i++) {
          const k = i / 14, u = 1 - k;
          p.push(u * u * out.x + 2 * u * k * (out.x + out.hx) * 0.5 + k * k * out.hx, u * u * out.y + 2 * u * k * my + k * k * out.hy);
        }
        for (let i = 0; i <= out.turns * 12; i++) {
          // No two turns of it alike: wider and narrower, a little to one side and the other, and leaning.
          const a = (i / 12) * Math.PI * 2, q = i / 12, rx = 27 + 8 * Math.sin(q * 2.4 + 1), ry = 12 + 4.5 * Math.cos(q * 3.1), px = Math.sin(a) * rx + 5 * Math.sin(q * 1.7), py = -Math.cos(a) * ry + 3.5 * Math.cos(q * 2.7), l = 0.16 * Math.sin(q * 1.3) - 0.12, w = Math.min(1, i / 9);
          p.push(out.hx + (px * Math.cos(l) - py * Math.sin(l)) * w, out.hy + 14 * w + (px * Math.sin(l) + py * Math.cos(l)) * w);
        }
        this.view.lengths = p.length >= 4 ? [p] : [];
      };
      for (let j = r.l.length - 1; j >= 0; j--) {
        const g = r.l[j]!, x0 = out.x, t0 = out.turns;
        yield* this.reach(g.x + 16, y + 14, 0.42);
        h.leaning = 1;
        yield* this.wait(0.22);
        this.app.audio.sfx('slip', { gain: 0.8, rate: 0.72 + 0.03 * j, pan: clamp(g.x / 640, -0.7, 0.7) });
        g.look = 'holes';
        this.view.cloth.poke(g.x, y, 80, -120);
        h.leaning = 0;
        yield* this.tween(0.34, (k) => {
          out.x = lerp(x0, g.x, k);
          out.turns = t0 + 1.4 * k;
          lay();
        });
        yield* this.wait(j === 0 ? 1.5 : 0.1);
      }
      // The last of it comes out of the cloth.
      const x0 = out.x, t0 = out.turns;
      this.app.audio.sfx('slip', { gain: 1, rate: 0.62, pan: clamp(x0 / 640, -0.7, 0.7) });
      yield* this.tween(1.1, (k) => {
        const u = k * k;
        out.x = lerp(x0, out.hx, u);
        out.y = lerp(y, out.hy, u);
        out.slack = 1 - u;
        out.turns = t0 + 2 * u;
        lay();
      });
      yield* this.leave(1.5);
      yield* this.wait(0.9);
      // And that she takes with her.
      enter('pinch', out.hx, out.hy);
      yield* this.reach(out.hx + 6, out.hy - 26, 1.9);
      h.leaning = 1;
      yield* this.wait(0.7);
      this.app.audio.sfx('slip', { gain: 0.4, rate: 0.9 });
      h.leaning = 0;
      this.also((function* (s: LastSquare): Beat {
        while (h.on) {
          out.x = out.hx = h.x - 6;
          out.y = out.hy = h.y + 26;
          lay();
          yield;
        }
        s.view.lengths = [];
      })(this));
      yield* this.leave(1.7);
      yield* this.wait(1.1);
      this.placeCard();
      // (Not on top of anybody who has stopped there to watch.)
      const p = this.w.player;
      if (dist(p.x, p.y, this.cardAt.x, this.cardAt.y) < 104) this.cardAt.x = p.x + 112;
      enter('pinch', this.cardAt.x, this.cardAt.y);
      this.also(this.tween(2, () => (this.card = 0)));
      yield* this.reach(this.cardAt.x + 6, this.cardAt.y - 34, 2);
      h.leaning = 1;
      yield* this.tween(0.5, (k) => (this.card = k));
      this.app.audio.sfx('stitch', { gain: 0.7 });
      yield* this.wait(0.9);
      h.leaning = 0;
      yield* this.leave(1.8);
      return;
    }
    if (n === 1) {
      // First the ripper, out of habit. It stays there a long time.
      enter('ripper', end - 30, y);
      yield* this.reach(end - 30, y + 6, 2.4);
      h.leaning = 0.6;
      yield* this.wait(1.6);
      h.leaning = 0;
      yield* this.wait(1.5);
      yield* this.leave(1.7);
      yield* this.wait(1.2);
    }
    const r = this.put(ANSWERS[n]!, n, null, true), firm = n === 2, first = r.l[0]!;
    h.cotton = 'slate';
    enter('needle', first.x, y);
    yield* this.reach(first.x, y, firm ? 1.1 : 2);
    const stitch = function* (this: LastSquare, g: Row['l'][number], quick: number): Beat {
      for (let k = 0; k < 3; k++) {
        const a = k * 2.2;
        yield* this.reach(g.x + Math.cos(a) * 13, y + Math.sin(a) * 15, 0.17 * quick);
        h.leaning = 1;
        yield* this.wait(0.1 * quick);
        h.leaning = 0;
        this.app.audio.sfx('stitch', { gain: 0.55, rate: 0.75 + k * 0.05, pan: clamp(g.x / 640, -0.7, 0.7), min: 0.01 });
        this.view.cloth.pinch(g.x, y, 60, 130);
      }
      g.look = 'hers';
      g.pop = 1;
    }.bind(this);
    for (const g of r.l) {
      // One stitch in the red: that comes last, by itself, once she has seen what it says.
      if (g.ch === '.') continue;
      if (g.ch === '~') {
        // That was the end of the thread. She could have left it there.
        yield* this.wait(0.9);
        yield* this.leave(1.3);
        yield* this.wait(3.2);
        enter('needle', g.x, y + (g.y ?? 0));
        yield* this.reach(g.x, y + (g.y ?? 0), 1.7);
      }
      yield* stitch(g, firm ? 0.62 : n === 1 ? 1.5 : 1);
      if (g.ch === '’' && n === 3) for (let k = 0; k < 2; k++) {
        // Not there. Not there either.
        yield* this.wait(0.8);
        g.look = null;
        this.view.looseStrand(g.x - 8, y - 20, g.x + 8, y - 4, 0.3, SLATE);
        this.app.audio.sfx('snip', { gain: 0.35, rate: 1.2 });
        yield* this.wait(0.7);
        yield* stitch(g, 1.2);
      }
    }
    yield* this.wait(firm ? 0.5 : 1.8);
    if (n === 4) {
      // She smooths it flat, as if somebody might see.
      yield* this.leave(1.2);
      enter('flat', RIGHT - 60, y);
      yield* this.reach(RIGHT - 60, y + 10, 1.4);
      h.leaning = 1;
      yield* this.reach(RIGHT - 250, y + 14, 1.7);
      h.leaning = 0;
      yield* this.wait(0.8);
      const z = r.l.find((g) => g.ch === '.');
      if (z) {
        yield* this.leave(1.2);
        yield* this.wait(1.5);
        h.cotton = 'red';
        enter('needle', z.x, y + (z.y ?? 0));
        yield* this.reach(z.x, y + (z.y ?? 0), 1.6);
        h.leaning = 1;
        yield* this.wait(0.35);
        z.look = 'hers';
        z.pop = 1;
        this.app.audio.sfx('stitch', { gain: 0.6, rate: 0.7, pan: 0.6 });
        this.view.cloth.pinch(z.x, y + (z.y ?? 0), 50, 110);
        h.leaning = 0;
        yield* this.wait(0.7);
      }
    }
    yield* this.leave(firm ? 0.9 : 1.7);
  }

  /** Later nights, when there is nothing left to say. */
  private *after(): Beat {
    // She comes here every time she gets to the top, from now on. It is there for whoever wants it.
    this.onSkip = () => this.o.onDone(null);
    const n = this.o.turn ?? 0, pick = (l: readonly string[][], k: number): readonly string[] => l[n ? 1 + ((n * k) % (l.length - 1)) : 0]!;
    this.app.audio.play('last');
    yield* this.wait(1);
    for (const l of pick(AFTER.enter, 1)) yield* this.line(l, 3.6);
    // (She will sit down by herself, if nobody says anything.)
    yield* this.sit(5);
    this.also(this.line(AFTER.sat, 4));
    this.app.audio.play('dawn', 4);
    this.light(LINEN_DAWN, 9);
    this.also(this.tween(9, (k) => (this.window = k)));
    yield* this.wait(5);
    const h = this.hand, p = this.w.player;
    h.pose = 'flat';
    // (Beside her, and below the two of them that were sewn there: not on top of anybody.)
    h.away(p.x + 276, p.y + 128);
    h.on = true;
    yield* this.reach(p.x + 240, p.y + 100, 2.6);
    h.leaning = 1;
    yield* this.wait(1.2);
    h.leaning = 0;
    for (const l of pick(AFTER.dawn, 3)) yield* this.line(l, 3.4);
    yield* this.wait(1);
    yield* this.lastly(1.2);
    this.o.onDone(null);
  }
}
