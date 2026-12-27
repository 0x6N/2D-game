// Teaches by watching. Each lesson waits until it is relevant, shows one line, and never comes back once you have done the thing.
import type { Tear } from '../sim/ents.ts';
import type { App } from './app.ts';
import type { World } from '../sim/world.ts';
import type { SimEvent } from '../sim/events.ts';
import { h, rich } from '../ui/kit.ts';
import { padName, type Action } from './input.ts';
import { clamp, dist } from '../core/math.ts';

interface Lesson {
  id: string;
  /** Earliest square of the player's life in which it may appear. */
  from: number;
  when: (w: World, c: Coach) => boolean;
  text: (k: (a: Action) => string) => string;
  done: (e: SimEvent, w: World, c: Coach) => boolean;
  /** Gives up after this many seconds on screen. */
  max?: number;
  /** Something has just happened that makes no sense without it: said at once, over whatever else was being said. 'first': even over another of those. */
  now?: true | 'first';
  /** Can be said while something is holding a seam. Nothing else is: there is enough going on. */
  seam?: true;
  /** Only learnt once it has been said: what shows that it has been understood also happens to people who have not. */
  said?: true;
  /** As it is said. */
  begin?: (w: World) => void;
}

/** Nobody can be told about something they cannot see. */
const inSight = (w: World, q: { x: number; y: number }): boolean => Math.abs(q.x - w.player.x) < 460 && Math.abs(q.y - w.player.y) < 250;

/** At the start of a sentence. */
const big = (s: string): string => s[0]!.toUpperCase() + s.slice(1);

export const LESSONS: Lesson[] = [
  { id: 'move', from: 0, when: () => true, text: (k) => (k('up') === 'stick' ? '[[Left stick]] to walk' : k('up').endsWith('thumb') ? `**${k('up')}** to walk` : `[[${k('up')}]] [[${k('left')}]] [[${k('down')}]] [[${k('right')}]] to walk`), done: (_e, _w, c) => c.walked > 150, max: 9 },
  { id: 'string', from: 0, when: (w) => w.enemies.some((e) => e.emerge <= 0) && w.thread.beads.length < 2, text: (k) => `${k('lunge')} to lunge. Go *through* things to string them`, done: (e) => e.e === 'pierce' && e.n >= 2 },
  { id: 'pull', from: 0, now: true, when: (w) => w.thread.beads.length >= 3, text: (k) => `${k('pull').startsWith('press ') ? big(k('pull')) : `${k('pull')} to pull`}. Everything flies to the last thing you went through`, done: (e) => e.e === 'pull' && e.n >= 2 },
  // (The moment there is a hole in the floor with a number on it. Not after she has pulled at nothing beside it.)
  { id: 'lace', from: 0, when: (w, c) => c.knows('pull') && w.tears.some((t) => t.open && !t.dead && t.gape > 0.4 && inSight(w, t)) && w.thread.laces.length === 0, text: () => 'That number is the tear\'s **strain**. Fill your thread, then finish *across the tear*', done: (e) => e.e === 'stitch' },
  { id: 'swipe', from: 1, said: true, when: (w, c) => c.taps && c.knows('pull') && w.thread.beads.length < 3, text: () => 'Or **swipe**, with the thumb that pulls: she goes that way, as far as she can', done: () => false, max: 5 },
  { id: 'beside', from: 0, now: true, when: (_w, c) => c.beside > 0 && !c.knows('mend'), text: () => 'That would have shut it. Finish *across the tear*, and not beside it', done: () => false, max: 5 },
  { id: 'mend', from: 0, when: (w) => w.thread.laces.length > 0 && w.thread.beads.length > 0, text: (k) => `The number at your needle has to beat the tear\'s. When it turns gold, ${k('pull')}`, done: (e) => e.e === 'mend', max: 16 },
  { id: 'greed', from: 0, when: (w, c) => c.knows('mend') && w.thread.beads.length >= 1 && w.thread.beads.length < 4, text: () => 'Five on one thread are worth far more than five pulls of one', done: (e) => e.e === 'pull' && e.n >= 5, max: 9 },
  { id: 'eyelet', said: true, from: 1, when: (w, c) => c.knows('mend') && w.thread.laces.length === 1 && w.thread.beads.length > 0, text: () => 'The rings round a tear are **eyelets**. Go through more of them on one thread and it feels the pull more', done: (e, w) => e.e === 'stitch' && w.thread.laces.length >= 2, max: 7 },
  { id: 'spring', from: 0, when: (w, c) => c.knows('mend') && w.tears.some((t) => t.open && !t.dead && t.tugs >= 2 && t.strain > t.maxStrain * 0.3), text: () => 'Small pulls spring back. Bring it something big', said: true, done: (e) => e.e === 'mend', max: 7 },
  { id: 'boss', from: 0, seam: true, when: (w, c) => !!w.boss && c.knows('pull') && w.t > 3.5 && !w.chalks.length, text: () => 'That will not go on a thread. Fill yours with whatever else there is, then finish *on it*', done: (e, w) => e.e === 'pull' && e.n >= 3 && e.anchor === 'ent' && !!w.boss, max: 9 },
  // (It lies there for less than two seconds. It cannot wait until somebody else has finished.)
  // Before anything else is said about anything: it is lying across the first square, and there is nothing else like it.
  { id: 'hanging', from: 0, now: true, when: (w) => w.t > 1.2 && w.ghosts.some((g) => g.kind === 'hanging' && g.t > 0 && g.th.strokes.some((s) => inSight(w, { x: s.x1, y: s.y1 }))), text: () => 'That is *your thread*, still hanging where you fell last night. Go through it, and it pulls itself', done: (e) => e.e === 'thread' && !!e.old, max: 8 },
  { id: 'hurt', seam: true, from: 0, now: 'first', said: true, when: (w) => w.fallen !== null,
    // And this once it waits until that has been read.
    begin: (w) => {
      if (w.fallen) [w.fallen.t, w.fallen.dur] = [w.fallen.t + 4, w.fallen.dur + 4];
    },
    text: () => 'You dropped your thread. **Run back** and pick it up', done: (e) => e.e === 'thread' && e.what === 'regrabbed' && !e.old, max: 5 },
  { id: 'safe', seam: true, from: 0, when: (w) => w.player.hurtT < 1.5 && w.player.hp > 0 && w.fallen === null, text: () => 'That was **stuffing**, and you have only so much. Nothing can touch you *while you are lunging*', done: () => false, max: 5 },
  { id: 'anchor', said: true, from: 1, when: (w) => w.thread.beads.length >= 2 && w.enemies.some((e) => e.def.weight >= 6), text: () => 'Whatever you go through *last* takes the pull twice', done: (e) => e.e === 'pull' && e.anchor === 'ent' && e.n >= 3, max: 9 },
  { id: 'breath', from: 1, when: (w) => w.tears.some((t) => t.swell > 0), text: () => 'It is drawing breath. Go *through* it, or keep out of the ring', done: () => false, max: 5 },
  { id: 'chalk', seam: true, from: 1, when: (w) => w.chalks.length > 0, text: () => 'Tailor\'s chalk marks where something is about to land', done: () => false, max: 5 },
  { id: 'figure', from: 0, now: true, when: (_w, c) => c.shape > 0 && c.knows('mend'), text: (k) => `That was a *figure*: the shape of your thread. It multiplies the pull. ${k('quilt')} lists them all`, done: () => false, max: 6.5 },
  { id: 'cross', said: true, from: 2, when: (w, c) => w.thread.strokes.length >= 2 && w.thread.beads.length >= 2 && w.thread.shape === null && !c.knows('figure'), text: () => 'The *shape* of your thread counts. Cross two lunges and see', done: (e) => e.e === 'shape' && e.id !== 'running', max: 10 },
  { id: 'order', from: 0, now: true, when: (w) => w.tears.some((t) => t.open && !t.dead && t.stubborn < 1 && t.swatch !== null && t.gape > 0.5 && inSight(w, t)), text: () => 'A tear hemmed in red hardly feels anything but the figure pinned to it. Anything else is worth half, or less', done: (e) => e.e === 'mend' && e.swatch === true, max: 7 },
  { id: 'warden', from: 0, now: true, when: (_w, c) => c.held > 0, text: () => 'That tear felt nothing: the *knotted* one is holding it open. Get it **on the same thread**, or deal with it first', done: () => false, max: 7.5 },
  { id: 'swatch', from: 2, when: (w) => w.tears.some((t) => t.open && !t.dead && t.swatch !== null), text: () => 'A tear with a pattern pinned to it wants *that* figure: half as much again', done: (e) => e.e === 'mend' && e.swatch === true, max: 9 },
  { id: 'loop', said: true, from: 3, when: (w, c) => c.knows('cross') && w.enemies.length >= 5, text: () => 'Close a loop around things and they are caught, all of them', done: (e) => e.e === 'loop' && e.n >= 2, max: 10 },
  { id: 'spool', said: true, from: 0, now: true, when: (w) => w.thread.strokes.length >= w.stats.spool && w.thread.beads.length > 0, text: (k) => `Your thread is only **seven lunges** long. After that the far end slips loose, and whatever is on it. ${big(k('pull'))}`, done: (e) => e.e === 'pull' && e.n >= 1, max: 6 },
  { id: 'hop', from: 0, now: true, when: (_w, c) => c.hop > 0, text: () => 'Some of them have begun to watch the needle. It hops aside **once**. Take it while it is winding up, or close a loop round it', done: () => false, max: 6.5 },
  { id: 'nearly', from: 1, now: true, when: (_w, c) => c.near > 0 && c.knows('mend') && c.knows('figure'), text: () => 'So nearly a figure. Every lunge of it has to go *through* something, new or not', done: () => false, max: 5 },
  { id: 'still', from: 0, now: true, when: (w) => (w.n['still'] ?? -9) > w.t - 0.3, text: () => 'She is looking. They are all **playing dead**: go through as many as you can', done: (e, w) => e.e === 'pierce' && e.n >= 3 && (w.n['still'] ?? -9) > w.t - 0.3, max: 6 },
  { id: 'pins', from: 0, now: true, when: (_w, c) => c.dry > 0, text: () => 'Out of pins. Every lunge takes one, and they come back by themselves: watch your feet', done: () => false, max: 4.5 },
];

export class Coach {
  walked = 0;
  private was: [number, number] | null = null;
  private under = 0;
  private seam = false;
  /** How long it has been where it is. It moves out of the way, and out of the way again, but it does not hop about. */
  private still = 9;
  /** She was asked to lunge just now, and had nothing to do it with. */
  dry = 0;
  /** Something saw the needle coming just now. */
  hop = 0;
  /** A figure was drawn just now, all but one lunge of it. */
  near = 0;
  /** A figure has just come together, and not merely three in a row. */
  shape = 0;
  /** She has just pulled at a tear that somebody is holding open. */
  held = 0;
  /** She has just made a pull that would have shut a tear, if it had ended on one. */
  beside = 0;
  /** Somebody with thumbs, who has only ever tapped. */
  get taps(): boolean {
    return this.app.input.device === 'touch' && !this.app.input.swiped;
  }
  /** `read`: how long anybody needs to have got the gist of it. Until then it stays, and nobody is taken to have understood it. */
  private cur: { l: Lesson; t: number; read: number; hands: string } | null = null;
  private last = { id: '', t: 0 };
  /** What it is talking about, or was a moment ago: somebody may want to look it up. */
  get saying(): string {
    return this.cur?.l.id ?? (this.last.t > 0 ? this.last.id : '');
  }
  /** In the middle of a sentence. */
  get talking(): boolean {
    return this.cur !== null;
  }
  private readonly el = h('div', { class: 'prompt coach' });
  private rest = 0.6;
  private readonly fresh = new Set<string>();

  constructor(private readonly app: App, private readonly learned: string[], private readonly rooms: number) {
    app.ui.root.append(this.el);
  }
  dispose(): void {
    this.el.remove();
  }
  knows(id: string): boolean {
    return this.learned.includes(id);
  }

  private key = (a: Action): string => {
    const d = this.app.input.device;
    if (a === 'lunge') return d === 'touch' ? '**Tap** the cloth' : d === 'pad' ? this.app.input.padBinds.lunge.slice(0, 3).filter((_, i) => i !== 1).map((k) => `[[${padName(k)}]]`).join(' or ') : `[[${this.app.input.label('lunge')}]]`;
    if (a === 'pull') return d === 'touch' ? 'press **Pull**' : d === 'pad' ? this.app.input.padBinds.pull.slice(0, 2).map((k) => `[[${padName(k)}]]`).join(' or ') : `[[${this.app.input.label('pull')}]]`;
    if (a === 'quilt') return d === 'touch' ? 'The map' : d === 'pad' ? `[[${padName(this.app.input.padBinds.quilt[0] ?? 8)}]]` : `[[${this.app.input.label('quilt')}]]`;
    if (d === 'pad') return 'stick';
    if (d === 'touch') return this.app.input.lefty ? 'Right thumb' : 'Left thumb';
    return this.app.input.label(a);
  };

  private learn(id: string): void {
    if (!this.learned.includes(id)) this.learned.push(id);
  }

  /** On a strip that is as wide as the words are, and not as wide as they might have been. (A line that breaks in two leaves its box at full stretch.) */
  private write(text: string): void {
    const el = this.el;
    el.style.width = '';
    el.replaceChildren(...rich(text));
    const all = document.createRange();
    all.selectNodeContents(el);
    const w = all.getBoundingClientRect().width, s = getComputedStyle(el), pad = parseFloat(s.paddingLeft) + parseFloat(s.paddingRight);
    if (w > 0 && w + pad + 2 < el.offsetWidth) el.style.width = `${Math.ceil(w + pad + 2)}px`;
  }

  /** How much of what is written in the world would be underneath, if it stood up there (or down here). */
  private hides(high: boolean, words: readonly { x: number; y: number; w: number; h: number }[]): number {
    const W = window.innerWidth, H = window.innerHeight, [y0, y1] = high ? (this.seam && W > H ? [0.12, 0.25] : [0.47, 0.6]) : H > W ? [0.1, 0.2] : [0.73, 0.86];
    let n = 0;
    for (const q of words) {
      const [ax, ay] = this.app.toScreen(q.x - q.w, q.y - q.h), [bx, by] = this.app.toScreen(q.x + q.w, q.y + q.h);
      if (bx > W * 0.2 && ax < W * 0.8) n += Math.max(0, Math.min(by, y1 * H) - Math.max(ay, y0 * H));
    }
    return n;
  }

  /** `hush`: somebody else is speaking, and there is not the room for two. `words`: whatever is written in the world itself just now, which may be the very thing that is being explained. */
  update(w: World, events: readonly SimEvent[], dt: number, words: readonly { x: number; y: number; w: number; h: number }[] = [], hush = false): void {
    const p = w.player;
    if (this.cur) this.last = { id: this.cur.l.id, t: 9 };
    else this.last.t -= dt;
    this.dry = events.some((e) => e.e === 'dry') ? 0.6 : Math.max(0, this.dry - dt);
    this.hop = events.some((e) => e.e === 'hop') ? 0.8 : Math.max(0, this.hop - dt);
    this.near = events.some((e) => e.e === 'nearly') ? 0.6 : Math.max(0, this.near - dt);
    this.shape = events.some((e) => e.e === 'shape' && e.id !== 'running') ? 1.5 : Math.max(0, this.shape - dt);
    // (A tear also tugs back when there was nothing on the thread at all. That is nobody's doing.)
    // Enough, and in the wrong place.
    this.beside = events.some((e) => e.e === 'pull' && e.mine && e.anchor !== 'tear' && w.tears.some((t) => t.open && !t.dead && inSight(w, t) && e.total >= t.strain)) ? 0.8 : Math.max(0, this.beside - dt);
    this.held = events.some((e) => e.e === 'held' && !!(e.ent as Tear).warden && !(e.ent as Tear).warden!.dead) ? 0.6 : Math.max(0, this.held - dt);
    const may = (l: Lesson): boolean => !this.knows(l.id) && !this.fresh.has(l.id) && l.from <= this.rooms && (!w.boss || !!l.seam || !!l.now) && l.when(w, this);
    const now = LESSONS.find((l) => l.now && l !== this.cur?.l && (!this.cur?.l.now || (l.now === 'first' && this.cur.l.now !== 'first')) && may(l));
    // Not over her head: there are two places for it. It takes the free one, and gets up and goes to the other at most once, if she has come to stand in it.
    const [sx, sy] = this.app.toScreen(p.x, p.y), at = sy / window.innerHeight, high = this.el.classList.contains('high');
    this.under = Math.abs(sx / window.innerWidth - 0.5) < 0.24 && (high ? (this.seam && window.innerWidth > window.innerHeight ? at > 0.12 && at < 0.3 : at > 0.47 && at < 0.65) : window.innerHeight > window.innerWidth ? at < 0.25 : at > 0.74) ? this.under + dt : 0;
    this.still = this.cur ? this.still + dt : 9;
    // (At a seam there is somebody in the middle of the picture. Its other place there is right up under their name.)
    if (this.seam !== !!w.boss) this.el.classList.toggle('seam', (this.seam = !!w.boss));
    if (this.under > (this.cur ? 0.6 : 0) && this.still > 2.4) {
      this.el.classList.toggle('high', !high);
      if (this.cur) this.still = 0;
    }
    // Nor over the very sum that it is talking about, if that has turned up since.
    if (this.cur && this.still > 2.4 && this.hides(high, words) > this.hides(!high, words) + 16) {
      this.el.classList.toggle('high', !high);
      this.still = 0;
    }
    // (Since the last frame, not the last step: there are two or more of those to a frame. A lunge is not walking.)
    if (p.state === 'free' && this.was) this.walked += Math.min(20, dist(p.x, p.y, this.was[0], this.was[1]));
    this.was = [p.x, p.y];
    for (const l of LESSONS) {
      if (this.knows(l.id)) continue;
      // (Something that has to have been said first cannot be learnt by accident.)
      if (!l.said || (this.cur?.l === l && this.cur.t > this.cur.read)) for (const e of events) if (l.done(e, w, this)) this.learn(l.id);
      if (l.id === 'move' && this.walked > 150) this.learn('move');
    }
    if (this.cur) {
      this.cur.t += dt;
      // Put the mouse down and picked up a pad? Then so does this.
      if (this.cur.hands !== this.app.input.hands) {
        this.cur.hands = this.app.input.hands;
        this.write(this.cur.l.text(this.key));
      }
      const over = !!now || (this.knows(this.cur.l.id) && this.cur.t > this.cur.read) || this.cur.t > (this.cur.l.max ?? 40) || w.cleared || p.state === 'dead';
      if (over) {
        // Things you were merely told count as told.
        if (this.cur.l.max && this.cur.t > this.cur.l.max) this.learn(this.cur.l.id);
        this.cur = null;
        // (One thing at a time, and a moment in between to try it.)
        this.rest = now ? 0 : 2.2;
        this.el.classList.remove('rise');
        this.el.replaceChildren();
      }
      return;
    }
    this.rest -= dt;
    if (this.rest > 0 || w.cleared || (hush && !now)) return;
    // (She begins a seam standing where this usually goes, and whoever holds it is making an entrance in the other place. It can wait until she has moved.)
    if (this.seam && !now && w.t < 12 && this.hides(false, words) > 0) return;
    for (const l of now ? [now] : LESSONS) {
      if (!may(l)) continue;
      const long = l.text(this.key).split(/\s+/).length;
      l.begin?.(w);
      this.cur = { l, t: 0, read: clamp(0.4 + long * 0.13, 0.8, 3.2), hands: this.app.input.hands };
      if (l.max) this.fresh.add(l.id);
      this.write(l.text(this.key));
      const up = this.el.classList.contains('high');
      if (this.hides(up, words) > this.hides(!up, words) + 4) this.el.classList.toggle('high', !up);
      this.el.classList.add('rise');
      this.app.audio.sfx('ui.page', { bus: 'ui', gain: 0.7 });
      return;
    }
  }
}
