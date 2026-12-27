// A fight (or any other place you can run about in).
import type { Fabric } from '../../run/types.ts';
import { patchFace, patchThumb } from '../tonight.ts';
import type { App, Scene } from '../app.ts';
import type { World } from '../../sim/world.ts';
import { DT, noInput } from '../../sim/types.ts';
import { WorldView } from '../../view/worldview.ts';
import type { FloorPalette } from '../../art/floors.ts';
import { Hud } from '../../ui/hud.ts';
import { TouchPad } from '../../ui/touch.ts';
import { STAGES, defineMotif } from '../../art/motifs/index.ts';
import { h, rich } from '../../ui/kit.ts';
import { clamp } from '../../core/math.ts';
import type { SimEvent } from '../../sim/events.ts';
import type { Mood } from '../../gfx/renderer.ts';
import { Foley } from '../../audio/foley.ts';
import { Coach } from '../coach.ts';
import { Labels } from '../labels.ts';

export interface RoomOpts {
  palette: FloorPalette;
  mood: Mood;
  seed: number;
  buttons: number;
  /** Shown once the square is mended. */
  caption?: string;
  /** Nobody has read that line before. */
  fresh?: boolean;
  /** Mended in under so many seconds, it is quick work. */
  par?: number;
  /** Memory whose picture is sewn into the floor at the same time. */
  memory?: string;
  /** The moment the last tear shuts: write it down. */
  onWon?: (r: RoomResult) => void;
  /** When there is nothing more to see. */
  onClear: (r: RoomResult) => void;
  onDeath: (r: RoomResult) => void;
  /** The blow that did it, some time before `onDeath`. */
  onFell?: () => void;
  onPause: () => void;
  /** `figures`: it is the list of figures that has just been spoken of. */
  onPatches?: (figures?: boolean) => void;
  onEvents?: (e: readonly SimEvent[], w: World) => void;
  /** What is working tonight, in the order it was mended. */
  patches?: readonly { id: string; fabric: Fabric; on: boolean; /** Off a quilt that is folded away underneath this one. */ under?: boolean }[];
  /** Lessons learned so far (mutated), and how many squares have ever been entered. */
  coach?: { learned: string[]; rooms: number };
  /** Who has been introduced already (mutated). Leave out for no labels. */
  met?: string[];
  /** Figures sewn before: the others show as a question mark while aiming. */
  known?: ReadonlySet<string>;
  notions?: () => { id: string; name: string; icon: (e: import('../../art/emb.ts').Emb) => void }[];
  thread?: { color: number; glow: number };
  /** Title card shown at the start of a boss. */
  card?: string;
  lines?: string[];
  /** Seconds of fighting already done tonight, for the timer. */
  since?: number;
  /** Lets a special place draw on its own floor, over everybody's heads, and light itself. */
  dress?: (v: WorldView, w: World) => void;
  /** One Pull: counted strokes, no danger, and leave to give up. */
  puzzle?: { name: string; strokes: number; hint?: string };
  onLeave?: () => void;
  /** What grows here (BiomeDef.blooms). */
  blooms?: readonly string[];
  /** Ends the moment it is over: no caption, no lingering. */
  cut?: boolean;
}
export interface RoomResult {
  world: World;
  time: number;
  /** The thread path that shut the last tear, in 0..1 space. */
  stitch: number[] | null;
  /** A tear was shut with the figure it asked for: that alone counts as quick work. */
  quick: boolean;
}

/** How nearly a still life is strung: what the trial's second band plays to. */
const w0 = (w: World): number => 0.25 + 0.75 * Math.min(1, w.thread.beads.length / Math.max(1, w.enemies.filter((e) => !e.dead).length));

export class RoomScene implements Scene {
  readonly menuAt = 'right';
  /** Something is still to be decided here. */
  get fighting(): boolean {
    return !this.o.puzzle && !this.world.cleared && this.world.player.hp > 0;
  }
  get askew(): boolean {
    return !this.world.boss && this.view.askew;
  }
  readonly view: WorldView;
  readonly hud: Hud;
  private readonly foley: Foley;
  private looks = 0;
  private readonly pad: TouchPad;
  private acc = 0;
  private readonly inp = noInput();
  private endT = -1;
  private deadT = -1;
  private done = false;
  private caption: HTMLElement | null = null;
  private pts: number[] | null = null;
  private won: number[] | null = null;
  private quick = false;
  private coach: Coach | null = null;
  private labels: Labels | null = null;
  private card: HTMLElement | null = null;
  private cardT = 0;
  private lineT = 0;
  private line: HTMLElement | null = null;
  paused = false;
  time = 0;

  constructor(private readonly app: App, readonly world: World, private readonly o: RoomOpts) {
    app.r.mood = { ...o.mood };
    // The picture that will be sewn at the end, sewn already.
    if (o.memory && defineMotif(app.r.atlas, o.memory)) app.r.atlas.warm((n) => n.startsWith(`motif/${o.memory}/`));
    this.view = new WorldView(app.r, world, o.palette, o.seed);
    const posies = o.blooms?.filter((n) => app.r.atlas.has(n));
    if (posies?.length) this.view.posies = posies;
    this.tune();
    this.view.fit = !!o.puzzle;
    this.view.known = o.known ?? null;
    this.view.sums = o.coach === undefined || o.coach.learned.includes('mend');
    o.dress?.(this.view, world);
    this.hud = new Hud(app.ui, o.buttons);
    this.foley = new Foley(app.audio, world, () => app.r.cam.x, () => app.r.viewW / 2);
    if (o.coach) this.coach = new Coach(app, o.coach.learned, o.coach.rooms);
    if (o.met) this.labels = new Labels(app, o.met);
    if (o.thread) {
      this.view.threadColor = o.thread.color;
      this.view.threadGlow = o.thread.glow;
    }
    if (o.card) {
      this.card = h('div', { class: 'bosscard' }, h('div', { class: 'quote' }, app.ui.sewn(`“${o.card}”`)));
      app.ui.root.append(this.card);
      // (The small one waits its turn: at first it would only be lying across whoever has come in.)
      this.hud.saying = { text: o.card, after: app.settings.calm ? 1.2 : 2.1 };
    }
    if (o.patches) {
      this.hud.wear(o.patches.map((p) => ({ id: p.id, on: p.on, under: p.under === true, el: patchThumb(app, p.id, p.fabric) })));
      for (const p of o.patches) app.r.atlas.define(`pat/${p.id}`, (e) => patchFace(e, p.id, p.fabric, 0.5), 1.5);
      app.r.atlas.warm((n) => n.startsWith('pat/'));
    }
    if (o.puzzle) this.hud.el.style.display = 'none';
    this.hud.notions = o.notions ?? null;
    this.hud.timer = app.settings.showTimer;
    this.pad = new TouchPad(app.ui, app.input, { notion: !!o.notions });
    app.input.lean = true;
  }

  dispose(): void {
    this.app.input.lean = false;
    this.app.knob.classList.remove('thin', 'light');
    this.view.dispose();
    this.hud.dispose();
    this.pad.dispose();
    this.caption?.remove();
    this.coach?.dispose();
    this.labels?.dispose();
    this.card?.remove();
    this.line?.remove();
    this.tip?.remove();
  }

  private gentle = -1;
  /** Everything in the settings that shows in a fight, read as it goes: they can change in the middle of one. */
  private tune(): void {
    const s = this.app.settings, v = this.view;
    v.shakeScale = s.shake;
    v.flashes = this.app.r.batch.flashes = s.flash;
    v.calm = s.calm;
    v.aimLine = s.aimLine;
    v.outline = s.outline;
    if (this.gentle !== s.gentle) {
      if (this.gentle >= 0) this.world.applyStats();
      this.gentle = s.gentle;
    }
  }
  /** Badges wait until she is out of here. */
  readonly tense = true;

  pause(away = false): void {
    // The square is mended and only the caption is up: go on to the map, where everything has been put away, and stop there. (Unless they have only looked away: then it can be read to its end.)
    if (this.endT >= 0) this.hurry ||= !away;
    else if (!this.done && this.world.player.state !== 'dead') this.o.onPause();
  }

  private result(): RoomResult {
    return { world: this.world, time: this.time, stitch: this.won, quick: this.quick };
  }

  update(dt: number): void {
    const w = this.world, app = this.app, live = !this.paused && !app.ui.modal;
    // Settings can change in the middle of a fight.
    this.tune();
    this.hud.notionKey = app.input.device === 'touch' ? '' : app.input.label('notion');
    this.hud.timer = app.settings.showTimer;
    this.hud.showStrip = app.settings.strip;
    if (live && app.input.take('quilt') && !this.done && w.player.state !== 'dead') this.o.onPatches?.(this.coach?.saying === 'figure');
    // Nobody puts a card away and is ready in the same instant: things pick up again over half a second.
    this.back = live ? Math.min(1, this.back + dt / 0.55) : 0;
    if (live) {
      app.hands(this.inp, w);
      this.view.aimReach = this.inp.reach;
      this.pad.update(this.world.cleared);
      this.view.below = this.pad.covers;
      if (this.view.below && !((this.looks = (this.looks + 1) % 6))) {
        const z = (app.r.cam.zoom * window.innerHeight) / app.r.viewH, w = this.world, at = (q: { x: number; y: number }, r: number): readonly [number, number, number] => [...app.toScreen(q.x, q.y), r * z];
        this.pad.through([at(w.player, 20), ...w.enemies.filter((e) => !e.dead && !e.hidden).map((e) => at(e, e.r)), ...w.tears.filter((t) => t.open && !t.dead).map((t) => at(t, 34))]);
      }
      this.asked = this.inp.notion;
      this.pressed = this.inp.lunge;
      this.acc += dt * app.settings.speed * (0.22 + 0.78 * this.back * this.back);
      let n = 0;
      while (this.acc >= DT && n++ < 12) {
        this.acc -= DT;
        w.step(app.autopilot ? app.autopilot(w) : this.inp);
        this.inp.lunge = this.inp.pull = this.inp.notion = false;
        if (!w.cleared) this.time += DT;
      }
      if (n >= 12) this.acc = 0;
      if (w.events.length) {
        for (const e of w.events) {
          this.on(e);
          this.foley.on(e);
        }
        this.view.consume(w.events);
        this.o.onEvents?.(w.events, w);
      }
      // (On a telephone they take turns.)
      const small = Math.min(window.innerWidth, window.innerHeight) < 480;
      // (Nor on top of a hole in the floor, if there is anywhere else to stand.)
      const taken = [...this.view.words, ...w.tears.filter((t) => t.open && !t.dead).map((t) => ({ x: t.x, y: t.y, w: (Math.abs(t.dx) * t.len) / 2 + 12, h: (Math.abs(t.dy) * t.len) / 2 + 14 })), { x: w.player.x, y: w.player.y - 12, w: 24, h: 38 }];
      this.coach?.update(w, w.events, dt, taken, small && !!this.labels?.up);
      this.labels?.update(w, dt, small && !!this.coach?.talking, this.view.words);
      w.events.length = 0;
      this.hud.update(w, this.time, (this.o.since ?? 0) + this.time);
      // A swatch closed as it asked to be counts whatever the time.
      if (this.o.par && app.run?.mode !== 'sleepless') this.hud.haste(Math.max(0, 1 - this.time / this.o.par), this.quick || (w.cleared && this.time < this.o.par));
      if (this.card) {
        this.cardT += dt;
        if (this.cardT > 2.5) {
          this.card.remove();
          this.card = null;
        }
      }
      if (this.line) {
        this.lineT -= dt;
        if (this.lineT <= 0) {
          this.line.remove();
          this.line = null;
        }
      }
      this.foley.update(dt);
      this.view.heart = this.foley.heart;
      if (this.o.puzzle) {
        this.puzzling();
        // The upper half of the tune comes in as the thread fills: somebody is getting warmer.
        app.audio.mix({ lift: Math.min(1, 0.1 + 0.18 * w.thread.beads.length + 0.12 * (w.thread.tally?.patterns.length ?? 0)) }, 0.35);
      }
      this.flow(dt);
    }
    this.view.frame(live ? clamp(this.acc / DT, 0, 1) : 1, live ? dt : 0);
    const her = this.app.toScreen(w.player.x, w.player.y - 18);
    // Three places on every hole that is open: its middle and both its ends.
    const holes = this.world.tears.filter((t) => t.open && !t.dead).flatMap((t) => [-0.42, 0, 0.42].map((u) => app.toScreen(t.x + t.dx * t.len * u, t.y + t.dy * t.len * u)));
    this.hud.aside(her[0], her[1], holes, app.knob);
  }

  private on(e: SimEvent): void {
    if (e.e === 'pull') this.pts = this.world.cinches.find((c) => c.id === e.id)?.pts ?? null;
    if (e.e === 'mend' && e.swatch) this.quick = true;
    if (e.e === 'mend' && e.last && this.pts) {
      const a = this.world.arena, k = 1 / Math.max(a.w, a.h);
      this.won = this.pts.map((v) => Math.round((v * k + 0.5) * 1000) / 1000);
    } else if (e.e === 'clear') {
      // Something that was still in the air when she came apart has shut the last of them. It does not make it any better.
      if (this.deadT >= 0) return;
      this.endT = 0;
      // A puzzle has no tear to shut, but the colour comes back all the same.
      if (this.o.puzzle) {
        this.view.flourish(this.world.player.x, this.world.player.y);
        void this.app.audio.sting('sting_clear', 0.12, 2.6);
      }
      this.o.onWon?.(this.result());
    }
    else if (e.e === 'die!') {
      this.deadT = 0;
      this.o.onFell?.();
    }
    else if (e.e === 'say' && e.id.startsWith('boss.')) {
      const i = Number(e.id.slice(5)), t = this.o.lines?.[i];
      if (t && i > 0) {
        this.line?.remove();
        this.line = h('div', { class: 'caption bossline rise' }, '“', ...rich(t), '”');
        this.lineT = 3.2;
        this.app.ui.root.append(this.line);
        this.app.audio.sfx('phase');
      }
    }
    if (e.e === 'patch') this.hud.fired(e.id);
    if (e.e === 'pull' && e.mine && e.n >= 2) this.hud.added(e.sum);
    if (e.e === 'hurt') app_rumble(this.app, e.took > 0 ? 0.9 : 0.35, 0.5, e.took > 0 ? 170 : 90);
    else if (e.e === 'mend' && e.last) app_rumble(this.app, 0.8, 0.4, 260);
    else if (e.e === 'knot') app_rumble(this.app, 0.12 + e.heft * 0.88, 0.2 + e.heft * 0.5, 80 + e.heft * 190);
    else if (e.e === 'pierce') app_rumble(this.app, 0, 0.25, 30);
  }

  private asked = false;
  /** The lunge, as it was at the start of this frame: by the time the caption hears of it the fight has used it up. */
  private pressed = false;
  private tip: HTMLElement | null = null;
  private tipFor = '';
  /** What there is to say about a still life: its name, what is left of the thread, and after a while, a hint. */
  private puzzling(): void {
    // The band leans in as the thread fills up.
    this.app.audio.mix({ main: 1, lift: w0(this.world) }, 0.5);
    const q = this.o.puzzle!, w = this.world, left = w.n['left'] ?? 0, tries = w.n['tries'] ?? 0, key = `${left}|${tries}|${w.cleared}|${this.app.input.device}`;
    if (key !== this.tipFor) {
      this.tipFor = key;
      this.tip?.remove();
      this.tip = w.cleared ? null : h('div', { class: 'puzzle' }, h('div', { class: 'disp' }, q.name), h('div', { class: 'left' }, ...Array.from({ length: q.strokes }, (_, i) => h('i', { class: i < left ? '' : 'out' }))),
        h('small', null, tries >= 2 && q.hint ? q.hint : 'One thread. One pull. Beat every number.'), tries >= 1 && this.o.onLeave ? h('small', { class: 'dim on', onclick: () => this.leave() }, rich(`[[${this.app.input.label('notion')}]] Leave it unfinished`)) : null);
      if (this.tip) this.app.ui.root.append(this.tip);
    }
    if (tries >= 1 && !w.cleared && this.asked) this.leave();
  }
  private leave(): void {
    if (this.done || !this.o.onLeave) return;
    this.done = true;
    this.o.onLeave();
  }

  /** The memory comes back as a picture, stitch by stitch, wherever there is a clear bit of floor. */
  private sewMotif(dt: number): void {
    const v = this.view, id = this.o.memory;
    if (!id || this.endT < 0.55) return;
    if (!v.motif) {
      if (!defineMotif(this.app.r.atlas, id)) {
        this.o.memory = undefined;
        return;
      }
      // Near the middle of the room, but on the cloth, and not under anybody's feet.
      const a = this.world.arena, p = this.world.player;
      let bx = 0, by = 0, bs = -Infinity;
      for (const f of a.floorCells()) {
        let s = -Math.hypot(f.x, f.y) / 200 - Math.max(0, 150 - Math.hypot(f.x - p.x, f.y - p.y)) / 60 - Math.hypot(f.x - p.x, f.y - p.y) / 420;
        // Things stand taller than they are wide, so what is just below gets in the way most.
        for (const q of this.world.props) if (!q.dead && !q.def.pin) {
          const d = Math.hypot(q.x - f.x, (q.y - 26 - f.y) * 0.85);
          if (d < 118 + q.r) s -= 1.5 + 3 * (1 - d / (118 + q.r));
        }
        for (const t of this.world.tears) if (Math.hypot(t.x - f.x, t.y - f.y) < 120) s -= 0.5;
        if (s > bs) {
          bs = s;
          bx = f.x;
          by = f.y;
        }
      }
      v.motif = { id, k: 0, stages: STAGES, x: bx, y: by };
      v.gaze = { x: bx, y: by, k: 0 };
      v.cloth.pinch(bx, by, 170, 500);
    }
    const was = Math.floor(v.motif.k * STAGES);
    v.motif.k = Math.min(1, v.motif.k + dt / 1.5);
    v.gaze!.k = Math.min(0.8, v.gaze!.k + dt * 0.9);
    const now = Math.floor(v.motif.k * STAGES);
    if (now > was) {
      this.app.audio.sfx('stitch', { gain: 0.7, rate: 0.85 + now * 0.05 });
      this.app.audio.note(now + 1, 0.55);
      v.fx.burst(v.motif.x, v.motif.y, 4, [0xe9b44c, 0xf3e6cf, 0xe9a7a0], 150, { up: 90, life: 0.8 });
    }
  }

  private hurry = false;
  /** How far the fight has got going again after somebody put it down, 0 to 1. */
  private back = 1;
  private flow(dt: number): void {
    // On the way to somewhere else already.
    if (this.app.busy) return;
    if (this.endT >= 0 && this.o.cut) {
      this.endT += dt;
      if (!this.done && this.endT > 0.3) {
        this.done = true;
        this.o.onClear(this.result());
      }
      return;
    }
    if (this.endT >= 0) {
      this.endT += dt;
      this.sewMotif(dt);
      if (this.endT > 0.7 && !this.caption && this.o.caption) {
        this.caption = h('div', { class: 'caption rise' }, rich(this.o.caption));
        this.app.ui.root.append(this.caption);
      }
      // Long enough to read it: the first time for certain, and after that until she has had enough.
      const text = this.o.caption?.length ?? 0, read = text ? 0.7 + Math.max(3.2, 1.2 + text * 0.056) : 1.8, sure = text && this.o.fresh ? 0.7 + (read - 0.7) * 0.55 : 1.5;
      const skip = this.hurry || (this.endT > sure && (this.pressed || this.app.input.take('interact'))), w = this.world;
      if (!this.done && (this.endT > read || skip) && (!w.pickups.length || this.hurry)) {
        this.done = true;
        // Nothing is left on the floor for being in a hurry.
        for (const k of w.pickups) if (k.kind === 'button') w.n['buttons'] = (w.n['buttons'] ?? 0) + k.value;
        w.pickups.length = 0;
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
