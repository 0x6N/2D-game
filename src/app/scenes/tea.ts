// A cup of tea the size of a bath, and somebody in it.
//
// The same evening four times: see src/art/places/tea.ts for whose cups they are and src/art/places/tea_tables.ts for what they stand on.
// Her head is at one end of it and her heels are over the other, and one arm has been let hang down the front. Everything else she can do here is
// one of three things, and each can be seen coming: she sinks a little and blows on it; she sits up, has the patch off the side of the cup and holds
// it out; she reaches for the tin, as far as can be done lying down, and the biscuit comes up to meet her. However it ends, she lies back again.
import type { App } from '../app.ts';
import { DEFAULT_MOOD, Glow, type Mood } from '../../gfx/renderer.ts';
import type { Batch, DrawOpts } from '../../gfx/batch.ts';
import type { Ribbons } from '../../gfx/ribbon.ts';
import type { CamVec } from './tableau.ts';
import { type Beat, easeOut } from './directed.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import type { Spot } from '../overlays.ts';
import { PlaceScene } from './place.ts';
import type { Emb } from '../../art/emb.ts';
import { type Biscuit, CAST, FULL, SEAT, type TeaPlace, WARE, type Ware, on } from '../../art/places/tea.ts';
import { BULBS, FOOT, HOOK, SHADE, SHEET, SPOUT, SUN, TABLES, TIN_AT } from '../../art/places/tea_tables.ts';
import type { Fabric } from '../../run/types.ts';
import { patchFace } from '../tonight.ts';
import { type Rgb, b8, g8, r8, shade } from '../../core/color.ts';
import { TAU, clamp, clamp01, lerp, smoothstep } from '../../core/math.ts';
import { Rng } from '../../core/rng.ts';

/** How big she is, beside the sizes she is sewn at. */
const K = 2.95;
const RED: Rgb = 0xd2332e;
/** What `tea` is played at. */
const TEMPO = 96;

interface Setting {
  mood: Mood;
  /** Where the cup is, across. */
  cup: number;
  /** How much the tin has been through. */
  age: 0 | 1 | 2 | 3;
  /** Where the coat hangs, from the middle of the cup's mouth. */
  coat: readonly [x: number, y: number];
  boots: readonly [x: number, y: number];
  /** How much of the steam there is light to see by. */
  steam: number;
  /** Ten buttons, wherever there was room: from the cup across, and down the picture. Right to left, as they will be picked up. */
  dish: readonly number[];
}
const M = (o: Partial<Mood>): Mood => ({ ...DEFAULT_MOOD, ...o });
const DISH = [126, 168, 107, 180, 95, 164, 85, 189, 74, 173, 62, 186, 51, 174, 40, 193, 29, 178, 15, 188];
const SETTINGS: Record<TeaPlace, Setting> = {
  garden: {
    mood: M({ ambient: 0x5a68c8, ambientK: 0.23, key: 0xe6c6d6, keyK: 0.06, keyDir: [0.3, -0.72, 0.6], void0: 0x23233a, void1: 0x34324a, lift: [0.004, 0, 0.014], gain: [1.04, 1, 0.96], sat: 1.08, contrast: 1.07, vignette: 0.48, bloom: 0.42 }),
    cup: 26, age: 0, steam: 1, coat: [184, 12], boots: [-128, 146], dish: DISH,
  },
  harbour: {
    mood: M({ ambient: 0x86a8dc, ambientK: 0.46, key: 0xffc48c, keyK: 0.68, keyDir: [0.12, -0.93, 0.26], void0: 0x2b3936, void1: 0x40504c, lift: [0.002, 0.002, 0.01], gain: [1.05, 1.01, 0.97], sat: 1.12, contrast: 1.07, vignette: 0.52, bloom: 0.42 }),
    cup: 14, age: 1, steam: 1, coat: [166, 38], boots: [-150, 176], dish: [196, 164, 183, 183, 172, 165, 166, 186, 154, 170, 146, 187, 137, 171, 129, 184, 119, 170, 160, 154],
  },
  theatre: {
    mood: M({ ambient: 0x6656b0, ambientK: 0.3, key: 0xffc684, keyK: 0.24, keyDir: [0, -0.8, 0.5], void0: 0x1a1020, void1: 0x2c1a30, sat: 1.08, contrast: 1.07, vignette: 0.52, bloom: 0.42 }),
    cup: 18, age: 2, steam: 1, coat: [168, 38], boots: [-192, 184], dish: DISH.map((v, i) => v + (i & 1 ? 2 : -4)),
  },
  kitchen: {
    mood: M({ ambient: 0x5c64b0, ambientK: 0.27, key: 0xffc27c, keyK: 0.09, keyDir: [-0.3, -0.72, 0.6], void0: 0x140f16, void1: 0x241a20, vignette: 0.55, bloom: 0.4 }),
    cup: 24, age: 3, steam: 1, coat: [184, 22], boots: [-150, 130], dish: DISH,
  },
};
/** Where the light is that a moth would want: how far off it goes round; and somewhere to sit down. Not by the sea, not at five in the afternoon. */
const LAMP: Partial<Record<TeaPlace, readonly [x: number, y: number, r: number, px: number, py: number]>> = {
  garden: [HOOK[0] + 8, HOOK[1] + 52, 50, HOOK[0] + 24, HOOK[1] + 40], theatre: [BULBS[0][0] + 14, BULBS[0][1], 58, BULBS[0][0] + 44, BULBS[0][1] + 34], kitchen: [SHADE[0], SHADE[1] + 12, 84, SHADE[0] + 40, SHADE[1] - 44],
};
const SIDES = [-1, 1] as const;
const known = (p: BiomeId): TeaPlace => (p in SETTINGS ? (p as TeaPlace) : 'garden');
const BISCUITS: readonly Biscuit[] = ['nice', 'custard', 'bourbon', 'rich'], CRUMB: Record<Biscuit, Rgb> = { nice: 0xdcb377, custard: 0xdcae6c, bourbon: 0x6b4430, rich: 0xe0b878 };

/** Goes where it is told, a little too far, and comes back. */
class Spring {
  v = 0;
  constructor(public x: number, private readonly k: number, private readonly c: number) {}
  to(want: number, dt: number): void {
    const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((want - this.x) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
  }
  set(x: number): void {
    this.x = x;
    this.v = 0;
  }
}
const enum Bit { Drop, Tuft, Crumb, Lint, Leaf }
const BIT = ['tea/drop', 'tea/tuft', 'fx/bit', 'fx/curl', 'tea/leaf'] as const;
/** Something small on its way somewhere. A handful, used again and again. */
interface Loose { t: number; life: number; kind: Bit; x: number; y: number; vx: number; vy: number; tx: number; ty: number; rot: number; vr: number; s: number; c: Rgb; /** Makes a small splash where it stops. */ ends?: boolean }

/** Where the steam comes off: how far across, how far back, how tall, how wide. The even ones are behind her, and none of them is in front of her face. */
const PLUMES = [[-0.16, -24, 236, 19], [0.2, 10, 178, 13], [0.3, -30, 268, 23], [0.5, 4, 132, 10], [-0.7, -18, 176, 15], [-0.02, 18, 120, 9], [0.66, -20, 190, 16]] as const, LONG = 13;
/** A wisp is a length of organza: a wide soft one, with a closer one in the middle of it, and then a thread you can see. */
const VEIL = [[1.9, 0.26], [1, 0.24], [0.45, 0.2]] as const;
/** One end of a wisp of steam, from the thick of it outwards. */
const half = new Float32Array(LONG * 2);
/** Any other thread that is about. */
const yarn = new Float32Array(2 * 160);
const back = (k: number): number => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;

export class TeaScene extends PlaceScene {
  private readonly set: Setting;
  private readonly w: Ware;
  private readonly here: TeaPlace;
  private readonly dice: Rng;
  private readonly biscuit: Biscuit;
  /** Which way shadows go here, for every unit a thing is tall; and how dark. */
  private readonly lee: readonly [x: number, y: number, dark: number];
  /** The middle of the cup's mouth. */
  private readonly cx: number;
  private readonly cy: number;

  /** How much tea there is, 1 to 0. */
  private level = 1;
  /** How far down in it she is: 0 to the chest, 1 to the eyes, 2 out of sight. */
  private readonly dip = new Spring(-0.74, 90, 13);
  /** Which way she is leaning, and looking: -1 is the tin. */
  private readonly lean = new Spring(0, 70, 11);
  /** How far back she is lying: 1 is her head on one end of the cup and her heels on the other, 0 is sitting up in the middle. */
  private readonly lie = new Spring(0, 60, 11);
  /** The patch: 0 hung on the side of the cup, 1 held up. */
  private readonly held = new Spring(0, 85, 12);
  /** The biscuit: 0 in with the others, 1 up where it can be seen. */
  private readonly offer = new Spring(0, 95, 11);
  /** Things that swing after everything else has stopped. */
  private readonly rock = new Spring(0, 170, 9);
  private readonly coat = new Spring(0, 60, 3.4);
  private readonly knot = new Spring(0, 130, 9);
  /** More of her than there was. */
  private readonly plump = new Spring(1, 190, 13);
  /** The script has hold of her, and it does not matter what is being pointed at. */
  private acting = false;
  /** Up and out of an empty cup; and then over the near side of it, on her elbows. */
  private out = false;
  private perched = false;
  /** There is a tea leaf on her. */
  private leaf = false;
  /** How high her neck is, when it is not up to the water: from the middle of the cup's mouth. */
  private stood = 0;
  private arms = 1;
  /** How much of her legs is out over the end; and how much there ought to be, unless the tea is going down and they are going with it. */
  private readonly shins = new Spring(0, 130, 13);
  private kick: 0 | 1 | null = 0;
  private puff = 1;
  private suck = 0;
  /** The needle's way round the patch, 0 to 1, and how thick the patch is after. */
  private sewn = 0;
  private thick = 0;
  private sewing = false;
  /** What everything here is called in the atlas. */
  private readonly its: { saucer: string; ear: string; in: string; tea: string; near: string; out: string; cast: string; by: string; tin: string; biscuit: string };
  /** Where the patch hangs, from the middle of the cup's mouth. */
  private readonly peg: readonly [x: number, y: number];
  private readonly at0 = { x: 0, y: 0 };
  /** The thread: how much of it is out, 0 to 1; and how far everything on it has come, 0 to 1. */
  private cast = 0;
  private haul = -1;
  private got = false;
  /** Whether it is still being looked over, or has been brought down where a person can enjoy it: 0 to 1. */
  private lap = 0;
  private readonly rings: { t: number; x: number; y: number; k: number }[] = Array.from({ length: 6 }, () => ({ t: 9, x: 0, y: 0, k: 1 }));
  private readonly bits: Loose[] = Array.from({ length: 44 }, () => ({ t: 1, life: 0, kind: Bit.Drop, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, rot: 0, vr: 0, s: 1, c: 0xffffff }));
  private was = -1;
  private wiggle = 0;
  private idle = 2.4;
  private blow = 0;
  private breath = 0;
  private hiccup = 0;
  /** The chord that is sounding; and where we are in the verse, in beats. */
  private sung: unknown = null;
  private beat = 0;
  /** What is about to fall off the ends of her fingers. */
  private drip = 0;

  /** `place`: whose part of the quilt it is in. `seed`: there may be four of these in a quilt, and they need not all be the same cup. */
  constructor(app: App, readonly place: BiomeId, readonly seed: number) {
    const p = known(place);
    super(app, SETTINGS[p].mood, (e: Emb) => TABLES[p](e, seed), SHEET, [620, 560], 11, 1.5);
    this.here = p;
    this.set = SETTINGS[p];
    this.w = WARE[p];
    this.lee = CAST[p];
    this.cx = this.set.cup;
    this.cy = FOOT - this.w.h;
    this.dice = new Rng((seed ^ 0x7ea) + p.length);
    this.biscuit = this.dice.pick([...BISCUITS]);
    this.its = { saucer: `tea/${p}/saucer`, ear: `tea/${p}/ear`, in: `tea/${p}/in`, tea: `tea/${p}/tea`, near: `tea/${p}/near`, out: `tea/${p}/out`, cast: `tea/${p}/cast`, by: `tea/${p}/by`, tin: `tea/tinF${this.set.age}`, biscuit: `tea/bis/${this.biscuit}` };
    this.peg = on(this.w, 0.52, 0);
    const a = app.r.atlas, mine = app.run?.squares.filter((s) => s.state === 'mended' && s.patch) ?? [];
    this.old = new Set(mine.filter((s) => s.level > 1));
    this.hang(mine.filter((s) => s.level < 2).pop() ?? mine[mine.length - 1]);
    // She may have changed her clothes since the last cup.
    for (const n of ['coat', 'shin', 'footA', 'footB', 'bootA', 'bootB']) a.forget(`tea/${n}`);
    const need = new Set([this.its.biscuit, this.its.tin, 'fx/bit', 'fx/curl', 'pick/button1', ...(p === 'theatre' ? ['dollL/headB'] : [])]);
    a.warm((n) => need.has(n) || n.startsWith(`tea/${p}/`) || /^(tea\/[a-z]+[AB]?|dollL\/(head|knot|needle))$/i.test(n));
    this.lucky = [this.dice.chance(0.7), this.dice.chance(0.5), this.dice.chance(0.5)];
    // The base class keeps the camera where the card wants it, every frame. Once the card has gone the picture may have the middle of the
    // window, and come a little nearer: as far as there is cloth.
    const c = this.cam, to = { ...c }, r = app.r, half = (v: number): number => v / 2 / c.zoom, let0 = (from: number, edge: number, v: number): number => lerp(from, Math.min(from, Math.max(-14, edge + 10 + half(v))), this.loose.x);
    Object.defineProperties(c, {
      // (Not on a window held upright: there it is already as wide as it can be.)
      zoom: { get: () => Math.max(to.zoom * (1 + (r.width < r.height ? 0 : 0.07) * this.loose.x), r.viewW / (SHEET[2] - 24)), set: (v: number) => void (to.zoom = v) },
      x: { get: () => clamp(let0(to.x, SHEET[0], r.viewW), SHEET[0] + 12 + half(r.viewW), Math.max(SHEET[0] + 12 + half(r.viewW), SHEET[0] + SHEET[2] - 12 - half(r.viewW))), set: (v: number) => void (to.x = v) },
      y: { get: () => let0(to.y, SHEET[1], r.viewH), set: (v: number) => void (to.y = v) },
    });
  }
  /** How far the camera has been let go: 0 with a card beside the picture, 1 without. */
  private readonly loose = new Spring(0, 16, 7.6);
  /** Whether there is a moth tonight; a spoon; and whatever else there is only sometimes. */
  private readonly lucky: readonly boolean[];

  /** What was already double when she sat down. */
  private readonly old: Set<unknown>;
  /** One of tonight's own patches: the one on the side of the cup, or in her hands. */
  private patch = '';
  private hang(q: { patch: string | null; fabric: Fabric } | undefined): void {
    const a = this.app.r.atlas, id = q?.patch ?? '', f = q?.fabric ?? 'cotton', name = `tea/patch/${id}.${f}`;
    if (!a.has(name)) a.define(name, (e) => patchFace(e, id, f), 2);
    this.patch = name;
  }
  /** Has her hold up another of them instead: for whoever is asking which. */
  hold(q: { patch: string | null; fabric: Fabric }): void {
    if (this.acting) return;
    this.meanwhile((function* (s: TeaScene): Beat {
      yield* s.tween(0.07, (k) => (s.flip = 1 - k));
      s.hang(q);
      yield* s.tween(0.11, (k) => (s.flip = k), back);
    })(this));
    this.app.audio.sfx('ui.page', { gain: 0.25, rate: 1.25, min: 0.1 });
  }

  // ------------------------------------------------------------------ what goes on whatever happens

  /** Asked for fewer bounces: then the cup stays put, and so does the camera. */
  private readonly calm = this.app.settings.calm;
  /** Alongside whatever else is happening, until something overtakes it. (See react.) */
  private readonly beside: Beat[] = [];
  private meanwhile(b: Beat): void {
    this.beside.push(b);
  }

  protected override step(dt: number): void {
    const at = this.at;
    for (let i = this.beside.length - 1; i >= 0; i--) if (this.beside[i]!.next().done) this.beside.splice(i, 1);
    if (!this.acting) {
      if (at !== this.was) this.notice(at);
      this.dip.to(at === 1 ? -0.12 : at === 2 ? -0.2 : this.blow > 0 ? 0.94 : 0.24, dt);
      this.lean.to(at === 1 ? 0.5 : at === 2 ? -1 : 0, dt);
      this.lie.to(at === 1 ? 0.24 : at === 2 ? 0.8 : 1, dt);
      this.held.to(at === 1 ? 1 : 0, dt);
      this.offer.to(at === 2 ? 1 : 0, dt);
      // Blowing on it, because it is hot. In; and out.
      const c = (this.t * 0.42) % 1, on = at <= 0 && this.blow <= 0;
      if (on && c < this.breath && this.breath > 0.6) this.ripple(0, 12, 1);
      if (on && this.breath < 0.5 && c >= 0.5) this.ripple(0, 12, 1.3);
      this.breath = c;
      this.suck += ((on ? (c < 0.42 ? 0.24 : c < 0.8 ? -0.5 : 0) : 0) - this.suck) * Math.min(1, dt * 5);
      this.fidget(dt, at);
      this.idly(dt);
    }
    if (this.kick !== null) this.shins.to(this.kick, dt);
    this.loose.to(this.acting && this.was >= 0 && !this.calm ? 1 : 0, dt);
    if (this.calm) this.rock.set(0);
    else this.rock.to(0, dt);
    this.coat.to(0.02 * Math.sin(this.t * 0.9), dt);
    this.knot.to(-this.lean.v * 0.05 - this.dip.v * 0.01, dt);
    this.plump.to(this.puff, dt);
    this.wiggle = Math.max(0, this.wiggle - dt);
    this.hiccup = Math.max(0, this.hiccup - dt * 3.4);
    for (const r of this.rings) r.t += dt * 0.9;
    this.drift(dt);
    this.weather(dt);
  }

  /** Something else on the card has been pointed at. */
  private notice(at: number): void {
    const a = this.app.audio, first = this.was === -1;
    this.was = at;
    if (at === 0) this.blow = 0;
    this.idle = 3 + this.dice.next() * 3;
    if (first) return;
    this.ripple(0, 0, 0.8);
    if (at === 1) a.sfx('ui.page', { gain: 0.3, rate: 1.1, min: 0.2 });
    else if (at === 2) a.sfx('crockery', { gain: 0.12, rate: 1.3, min: 0.3 });
    else a.sfx('puff', { gain: 0.12, rate: 0.8, min: 0.3 });
  }

  /** What people do in the bath: toes, mostly; and now and then right down, to see if it can be done. */
  private fidget(dt: number, at: number): void {
    this.blow = Math.max(0, this.blow - dt);
    if (this.blow > 0 && this.dice.chance(dt * 7)) this.bubble();
    this.idle -= dt;
    if (this.idle > 0) return;
    this.idle = 2.6 + this.dice.next() * 3.4;
    if (at <= 0 && this.dice.chance(0.3)) this.blow = 1.5;
    else this.wiggle = 0.9;
  }

  /** And what goes on by itself. One foot is keeping time; and there is a drop on the end of the hand that is hanging out, and then there is not. */
  private idly(dt: number): void {
    // Chords change on the beat, and the chord is all that anybody is told. (With nothing playing, she keeps her own.)
    const a = this.app.audio, c = a.current ? a.chord() : null;
    if (c !== this.sung) {
      this.sung = c;
      this.beat = Math.round(this.beat) % 16;
    }
    this.beat = (this.beat + (dt * TEMPO) / 60) % 16;
    if (this.lie.x < 0.7 || this.dip.x > 0.6) return void (this.drip = 0);
    this.drip += dt * 0.3;
    if (this.drip < 1) return;
    this.drip = -0.4 - this.dice.next();
    this.toss(Bit.Drop, this.handX, this.handY + 14, 0, 30, 0.52, 0.8, this.w.tea[0]).ends = true;
  }

  private ripple(x: number, y: number, k: number): void {
    let r = this.rings[0]!;
    for (const q of this.rings) if (q.t > r.t) r = q;
    r.t = 0;
    r.x = x + this.mid - this.cx;
    r.y = y;
    r.k = k;
  }
  private spare(): Loose {
    let r = this.bits[0]!;
    for (const q of this.bits) if (q.t >= q.life) return q;
      else if (q.t / q.life > r.t / r.life) r = q;
    return r;
  }
  private toss(kind: Bit, x: number, y: number, vx: number, vy: number, life: number, s: number, c: Rgb): Loose {
    const q = this.spare(), d = this.dice;
    q.t = 0;
    q.life = life;
    q.kind = kind;
    q.x = x;
    q.y = y;
    q.vx = vx;
    q.vy = vy;
    q.rot = d.next() * TAU;
    q.vr = d.spread(9);
    q.s = s;
    q.c = c;
    q.ends = false;
    return q;
  }
  private bubble(): void {
    const d = this.dice, y = this.water;
    this.toss(Bit.Drop, this.mid + d.spread(14), y + 6 + d.next() * 8, d.spread(6), -14, 0.4, 0.8 + d.next() * 0.8, shade(this.w.tea[0], 0.12));
    if (d.chance(0.4)) this.ripple(d.spread(12), 6, 0.5);
  }
  private splash(n: number, up: number): void {
    const d = this.dice;
    for (let i = 0; i < n; i++) {
      const a = d.spread(1.25), v = up * (0.45 + 0.6 * d.next());
      this.toss(Bit.Drop, this.mid + Math.sin(a) * 34 + d.spread(8), this.water + d.next() * 8, Math.sin(a) * v * 0.8, -Math.cos(a) * v, 0.7, 0.8 + d.next() * 0.9, this.w.tea[d.int(0, 1)]!);
    }
    this.ripple(0, 2, 1.5);
  }
  private drift(dt: number): void {
    for (const q of this.bits) {
      if (q.t >= q.life) continue;
      q.t += dt;
      if (q.ends && q.t >= q.life) for (const s of SIDES) this.toss(Bit.Drop, q.x, q.y - 2, s * (18 + this.dice.next() * 22), -34, 0.16, 0.45, q.c);
      q.rot += q.vr * dt;
      if (q.kind === Bit.Tuft) continue;
      q.vy += (q.kind === Bit.Drop ? 760 : q.kind === Bit.Lint ? 160 : q.kind === Bit.Leaf ? 240 : 520) * dt * (q.life < 0.5 && q.kind === Bit.Drop ? 0 : 1);
      if (q.kind === Bit.Lint || q.kind === Bit.Leaf) q.vx *= 1 - 2 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
  }

  /** Whatever there is of it, in each of them. */
  private weather(dt: number): void {
    const c = this.cloth, t = this.t;
    if (this.here === 'garden') {
      // A breath of wind along the lawn, and the weight of a cup on something that is lying on grass.
      for (let i = 0; i < 7; i++) c.drag(-420 + i * 190, -190, 150, (Math.sin(t * 0.7 - i * 0.9) + 0.5 * Math.sin(t * 1.9 - i * 1.7)) * 95 * dt, 0);
      c.weigh(this.cx, FOOT + 26, 230, 1.5, dt);
    } else if (this.here === 'harbour') for (let i = 0; i < 6; i++) c.drag(-400 + i * 210, -142, 90, Math.sin(t * 0.8 + i * 2) * 40 * dt, Math.sin(t * 1.3 + i) * 26 * dt);
  }

  // ------------------------------------------------------------------ painting

  /** One set of options, written over and over, so that a frame costs nothing. */
  private readonly o: DrawOpts = {};
  /** What is being drawn belongs to the cup, and goes over with it. */
  private onCup = false;
  /** How far out of focus whatever is being drawn is. */
  private blur = 0;
  private put(b: Batch, name: string, x: number, y: number, s = 1, rot = 0, sy = s, a = 1, glow = 0): void {
    const o = this.o;
    if (this.onCup && Math.abs(this.rock.x) > 1e-4) {
      const c = Math.cos(this.rock.x), n = Math.sin(this.rock.x), dx = x - this.cx, dy = y - FOOT - 14;
      x = this.cx + dx * c - dy * n;
      y = FOOT + 14 + dx * n + dy * c;
      rot += this.rock.x;
    }
    o.sx = s;
    o.sy = sy;
    o.rot = rot;
    o.a = a;
    o.glow = glow;
    if (this.blur <= 0) return b.draw(name, x, y, o);
    const c = Math.cos(rot), n = Math.sin(rot);
    b.put(b.atlas.get(name), x, y, c * s, n * s, -n * sy, c * sy, o, 0, this.blur);
  }
  /** The shadow of something that stands up, laid down along the table. `foot`: how far below its own middle it touches the ground. */
  private lies(b: Batch, name: string, x: number, y: number, s: number, foot: number, blur = 3, k = 1): void {
    const [dx, dy, dark] = this.lee, q = this.gloom;
    q.a = dark * k;
    b.put(b.atlas.get(name), x + foot * s * dx, y + foot * s * dy, s, 0, -s * dx, -s * dy, q, 1, blur);
  }
  /** The soft dark under something. */
  private under(b: Batch, name: string, x: number, y: number, sx: number, sy: number, rot: number, k: number, blur: number): void {
    const o = this.so;
    o.sx = sx;
    o.sy = sy;
    o.rot = rot;
    b.shadow(name, x, y, o, k, blur);
  }
  private readonly so: DrawOpts = {};
  private readonly gloom: DrawOpts = { r: 0.05, g: 0.035, b: 0.09, a: 1 };
  private dye(c: Rgb): void {
    this.o.r = r8(c) / 255;
    this.o.g = g8(c) / 255;
    this.o.b = b8(c) / 255;
  }
  private plain(): void {
    this.o.r = this.o.g = this.o.b = 1;
  }

  /** How far down the tea is. */
  private get drop(): number {
    return (1 - this.level) * this.w.h * 0.66;
  }
  /** How wide it is there, as a share of the top. */
  private get broad(): number {
    return this.w.half(this.drop / this.w.h) / this.w.rx;
  }
  /** Where it comes to on her. */
  private get water(): number {
    return this.cy + FULL + this.drop + SEAT * this.broad;
  }
  /** Where she is, across. */
  private get mid(): number {
    return this.cx - 4 + this.lean.x * 13 - this.lie.x * this.w.rx * 0.37;
  }
  private get neck(): number {
    return this.out ? this.cy + this.stood : this.water - 27 + 61 * this.dip.x + Math.sin(this.t * 1.5) * 1.8;
  }

  protected paint(b: Batch, rb: Ribbons, cv: CamVec): void {
    const s = this.set, w = this.w, p = this.here, cx = this.cx, cy = this.cy, t = this.t;
    const [tx, ty0, ts] = TIN_AT[p];
    this.standing(b);
    this.moth(b);
    if (!this.got) {
      const k = this.offer.x;
      this.put(b, this.its.biscuit, tx + 14, ty0 - 84 - k * 30 - (k > 0.3 ? Math.sin(t * 3) * 2 : 0), 0.84, 0.08 - k * 0.14);
    }
    this.under(b, 'tea/spot', tx + 34 * this.lee[0], ty0 + 26 * this.lee[1], 2.1, 0.62, 0, 0.62, 2.4);
    this.under(b, this.its.tin, tx + 2, ty0 + 6, ts * 1.02, ts * 0.98, 0, 0.62, 2);
    this.put(b, this.its.tin, tx, ty0, ts);
    if (p !== 'harbour') {
      this.under(b, this.its.saucer, cx + 8 + 14 * this.lee[0], FOOT + 10 + 16 * this.lee[1], 1.02, 1.02, 0, 0.55, 4);
      this.put(b, this.its.saucer, cx, FOOT);
    }
    // Everything that stands on it, lying down across it; and her, head and all.
    this.under(b, this.its.cast, cx, FOOT, 1, 1, 0, this.lee[2], 2.6);
    const hn = this.neck - 12 * K, hx0 = this.mid;
    if (this.out || this.dip.x < 1.5) this.lies(b, 'dollL/head', hx0, FOOT, K, (FOOT - hn) / K, 5.2, 0.9);
    this.lies(b, 'dollL/knot', hx0, FOOT, K, (FOOT - hn) / K + 15, 5.2, 0.6);
    // (Closest and darkest where it stands.)
    this.under(b, 'tea/spot', cx + 4, FOOT + w.half(1) * 0.2, (w.half(1) * 2.3) / 100, (w.half(1) * 1.06) / 100, 0, 0.6, 1.6);
    this.onCup = true;
    this.put(b, this.its.ear, cx + w.rx * 0.98, cy);
    this.put(b, this.its.in, cx, cy);
    const k = this.broad, ty = cy + FULL + this.drop, wet = this.level > 0.02;
    if (wet) this.put(b, this.its.tea, cx, ty, k);
    b.flush(cv);
    this.steam(rb, 0);
    rb.flush(cv);
    const n = this.neck;
    this.hands(n);
    this.bather(b, n, false);
    if (this.shins.x > 0) this.legs(b);
    if (wet) {
      this.put(b, this.its.near, cx, ty, k, 0, k, 0.94);
      this.surface(b, ty, k);
    }
    if (this.got && this.haul >= 1) this.share(b, n);
    if (wet) {
      b.flush(cv);
      this.mist(rb, ty, k);
      rb.flush(cv);
    }
    this.put(b, this.its.out, cx, cy);
    this.bather(b, n, true);
    this.mending(b);
    this.put(b, 'tea/coat', cx + s.coat[0], cy + s.coat[1], K * 0.92, 0.05 + this.coat.x);
    this.onCup = false;
    if (this.lucky[1] && (p === 'garden' || p === 'kitchen')) {
      this.lies(b, 'tea/spoon', cx + 104, FOOT + 24, 1, 4, 3, 0.8);
      this.put(b, 'tea/spoon', cx + 104, FOOT + 20, 1, -0.24);
    }
    if (p === 'garden' && this.lucky[2]) {
      this.lies(b, 'tea/strawberry', cx - 166, FOOT + 12, 1.15, 9, 3);
      this.put(b, 'tea/strawberry', cx - 166, FOOT + 4, 1.15, -0.5);
    }
    // Boots. One of them has gone over, and has been left.
    this.lies(b, 'tea/bootA', cx + s.boots[0], s.boots[1] + 7, K, 3, 2.4, 0.7);
    this.under(b, 'tea/bootB', cx + s.boots[0] + 38, s.boots[1] + 15, K, K * 0.9, 1.72, 0.5, 2.4);
    this.put(b, 'tea/bootA', cx + s.boots[0], s.boots[1], K, -0.05);
    this.put(b, 'tea/bootB', cx + s.boots[0] + 34, s.boots[1] + 11, K, 1.72);
    this.buttons(b);
    if (this.got && this.haul < 1) {
      this.bead(10, clamp01(this.haul));
      this.under(b, this.its.biscuit, this.bx + 12, this.by + 60, 0.7, 0.3, 0, 0.25, 3.4);
      this.put(b, this.its.biscuit, this.bx, this.by, 0.84 + 0.1 * Math.sin(this.haul * Math.PI), -0.06 - this.haul * TAU);
      this.put(b, 'dollL/needle', this.bx + 8, this.by - 10, K * 0.6, -0.9 - this.haul * TAU);
    }
    this.scraps(b);
    b.flush(cv);
    this.stitches(rb);
    this.strung(rb);
    this.steam(rb, 1);
    rb.flush(cv);
    this.eyeY = 0;
    this.needle(b);
    b.flush(cv);
    this.tail(rb);
    rb.flush(cv);
    this.nearest(b);
  }

  /**
   * The corner of something very close, out of focus and out of the light. It goes wherever the corner is; and on a window held upright, where the
   * corner is on top of the card until there is no card, it goes out in the one place and comes up in the other.
   */
  private nearest(b: Batch): void {
    const r = this.app.r, go = clamp01(this.loose.x);
    if (r.width >= r.height) return this.corner(b, 1, 1);
    this.corner(b, 0.54, 1 - go * 2.6);
    this.corner(b, 1, go * 2 - 1);
  }
  private corner(b: Batch, down: number, a: number): void {
    if (a <= 0) return;
    const r = this.app.r, z = this.cam.zoom, o = this.dim;
    o.a = Math.min(1, a);
    // As far out of focus on a big screen as on a small one.
    b.put(b.atlas.get(this.its.by), this.cam.x - r.viewW / 2 / z + 6, this.cam.y + ((down - 0.5) * r.viewH) / z + 14, 1, 0, 0, 1, o, 0, 2.2 + Math.max(0, Math.log2(((r.height / r.viewH) * z) / 1.28)));
  }
  private readonly dim: DrawOpts = { r: 0.5, g: 0.46, b: 0.5, a: 1 };

  /** What the lamp is doing, about 1. */
  private get flick(): number {
    const t = this.t;
    return 0.95 + 0.035 * Math.sin(t * 9.1) + 0.03 * Math.sin(t * 13.7 + 1) + 0.03 * Math.sin(t * 3.1);
  }
  private get swing(): number {
    return (0.05 * Math.sin(this.t * 1.25) + 0.02 * Math.sin(this.t * 0.53 + 1)) * (this.calm ? 0.4 : 1);
  }
  /** What each of them has standing about, behind her. */
  private standing(b: Batch): void {
    if (this.here === 'harbour') {
      // Out past the headland; and out past that, somebody who said she was coming in.
      const t = this.t, y = -150 + Math.sin(t * 1.1) * 1.6, sx = 92 + 5 * Math.sin(t * 0.21), sy = -139 + Math.sin(t * 1.1 + 1) * 1.4, up = clamp01(Math.sin(t * 0.55) * 4 - 2.4);
      this.put(b, 'tea/buoy', 146, y, 0.95, 0.12 * Math.sin(t * 0.9));
      if (up > 0) this.put(b, 'tea/wave', sx + 4, sy - 2, 1.2 * up, 0.35 * Math.sin(t * 7));
      this.put(b, 'tea/swimmer', sx, sy, 1.2);
      const g = (t * 0.055 + 0.62) % 1.4, beat = Math.sin(t * 5) * smoothstep(0.2, 0.9, Math.sin(t * 0.8));
      if (g < 1) this.put(b, 'tea/gull', lerp(330, -340, g), -232 - 26 * Math.sin(g * 3) + 3 * Math.sin(t), 0.8, -0.08, 0.8 * (1 + 0.5 * beat));
      return;
    }
    if (this.here === 'theatre') return void this.glass(b);
    if (this.here === 'kitchen') return void this.put(b, 'tea/kitchen/shade', SHADE[0] + Math.sin(this.swing) * 40, SHADE[1], 0.86, this.swing * 0.5, 0.86, 1, 0);
    const a = this.swing, x = HOOK[0] + 6, y = HOOK[1] - 2, f = this.flick;
    if (this.lucky[1]) this.put(b, 'tea/bee', 129, -207, 0.8 * (1 + 0.03 * Math.sin(this.t * 1.5)), 0.5, 0.8);
    this.put(b, 'tea/garden/jar', x, y, 1, a, 1, 1, 0.26 * f);
    this.put(b, 'tea/garden/flame', x - Math.sin(a) * 62, y + Math.cos(a) * 62, 1, a * 0.3 + 0.05 * Math.sin(this.t * 7), 0.9 + 0.14 * f + 0.05 * Math.sin(this.t * 11), 1, 1.6);
  }

  /** Somebody who came for the light and has stayed for the company. */
  private moth(b: Batch): void {
    const l = LAMP[this.here];
    if (!l || !this.lucky[0]) return;
    const [lx, ly, r, px, py] = l, t = this.t + this.seed % 7, c = t % 13, sit = smoothstep(8, 8.7, c) * (1 - smoothstep(12.4, 12.9, c));
    const fx = lx + Math.cos(t * 1.9) * r * (0.9 + 0.25 * Math.sin(t * 0.7)) + Math.sin(t * 7.3) * 5, fy = ly + Math.sin(t * 2.6) * r * 0.55 + Math.sin(t * 9.1) * 4;
    const x = lerp(fx, px, sit), y = lerp(fy, py, sit), f = lerp(0.2 + 0.8 * Math.abs(Math.sin(t * 25)), 0.72 + 0.2 * Math.sin(t * 1.3), sit), a = lerp(0.5 * Math.cos(t * 1.9 + 1.57), 0.25, sit);
    for (const s of SIDES) this.put(b, 'tea/wing', x, y, 0.82 * f * s, a, 0.82, 1, 0.08);
    this.put(b, 'tea/moth', x, y, 0.82, a);
  }

  /** In the mirror: the same cup from the other side, and the back of somebody's head. She has never thought about it. */
  private glass(b: Batch): void {
    const k = 0.5, x = this.cx + 98, y = -152, s = K * k, l = this.lean.x, w = this.w, o = this.o, bx = x + (this.mid - this.cx) * k, n = (this.neck - this.cy) * k, back = this.lie.x, tilt = l * 0.13 - 0.24 * back, d = this.drop * k, wet = this.level > 0.02;
    // (Two feet of old glass, and a good way off: everything in it is a little brown, and a little soft.)
    o.fade = 0.12;
    this.dye(0xa88a92);
    this.blur = 0.8;
    this.put(b, this.its.ear, x + w.rx * 0.98 * k, y, k);
    this.put(b, this.its.in, x, y, k);
    if (wet) this.put(b, this.its.tea, x, y + (FULL * k + d), k * this.broad);
    if (this.shins.x > 0.1 && !this.out) for (let i = 0; i < 2; i++) this.put(b, i ? 'tea/footA' : 'tea/footB', x + w.rx * k * (i ? 0.78 : 0.9), y - w.ry * k * (i ? 0.3 : 0.05) - 5 + (1 - this.shins.x) * 40, s * 0.9, (i ? 0.1 : 0.34) + 0.04 * Math.sin(this.t * 0.8 + i * 2));
    if (this.dip.x < 1.4 || this.out) {
      const hx = bx + Math.sin(tilt) * 12 * s, hy = y + n - Math.cos(tilt) * 12 * s + 5;
      this.put(b, 'tea/torso', bx + 9 * s * Math.sin(back * 0.5), y + n + 9 * s + 4, s, -back * 0.5);
      this.put(b, 'dollL/headB', hx, hy, s * this.plump.x, tilt, s);
      this.put(b, 'dollL/knot', hx + Math.sin(tilt) * 15 * s, hy - Math.cos(tilt) * 15 * s, s, tilt * 1.6 + this.knot.x);
    }
    this.put(b, 'tea/theatre/ghost', x, y, -k, 0, k);
    this.blur = 0;
    this.plain();
    o.fade = 0;
    this.put(b, 'tea/theatre/rail', x, -100);
  }

  /** Where each of her hands is, and each of her shoulders: [far one, near one]. */
  private readonly hx = [0, 0];
  private readonly hy = [0, 0];
  private readonly sx = [0, 0];
  private readonly sy = [0, 0];
  private hands(neck: number): void {
    const w = this.w, l = this.lean.x, x = this.mid, wd = K * this.plump.x, back = this.lie.x, a = back * 0.5, c = Math.cos(a), n = Math.sin(a), g = clamp01(this.held.x);
    const reach = Math.min(76, w.rx * 0.64), rim = this.cy - w.ry * Math.sqrt(1 - (reach / w.rx) ** 2), under = this.out ? 0 : smoothstep(0.98, 1.3, this.dip.x);
    this.patchAt();
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, sx = x + s * (7.6 + (i ? 4.4 : 1) * back) * wd * c + 3.4 * K * n, sy = neck - s * 7.6 * K * n * (i ? -0.1 : 1) + (3.4 + 2.4 * back) * K * c;
      // Sat up, they are out along the far side. Lying back, one is over the end, and the other has been let hang down the front.
      let hx = lerp(this.cx + s * reach, i ? this.cx - w.rx * 0.02 + 2.4 * Math.sin(this.t * 1.1) : this.cx - w.rx * 0.965, back), hy = lerp(rim + 1, i ? this.cy + w.ry + 13 : this.cy - w.ry * 0.26, back);
      if (this.out) {
        // elbows on the side
        hx = this.cx + s * 58;
        hy = this.cy + w.ry * Math.sqrt(1 - (58 / w.rx) ** 2) - 1;
      } else if (!i && l < -0.1) {
        // As far as it will go toward the biscuits without anybody having to get up.
        const q = clamp01(-l * 1.1), [tx, ty] = TIN_AT[this.here];
        hx = lerp(hx, tx + 66, q);
        hy = lerp(hy, ty - 92 + Math.sin(this.t * 5) * 2, q);
      }
      if (g > 0.02 && !this.out) {
        hx = lerp(hx, this.at0.x + s * 40, g);
        hy = lerp(hy, this.at0.y - 36, g);
      }
      if (i && this.armK > 0) {
        hx = lerp(hx, this.cx + this.armX, this.armK);
        hy = lerp(hy, this.cy + this.armY, this.armK);
      }
      if (this.haul >= 1) {
        hx = x + 8 * this.lap + s * 46;
        hy = neck - 14 + 22 * this.lap;
      }
      if (i) {
        this.handX = hx;
        this.handY = hy;
      }
      // Under she goes, and they come off the side after her.
      this.hx[i] = lerp(hx, sx + s * 20, under);
      this.hy[i] = lerp(hy, sy - 10, under);
      this.sx[i] = sx;
      this.sy[i] = sy;
    }
  }
  private arm(b: Batch, i: number, a: number): void {
    const sx = this.sx[i]!, sy = this.sy[i]!, dx = this.hx[i]! - sx, dy = this.hy[i]! - sy, o = this.o, r = Math.atan2(dy, dx), s = i ? 1 : -1, l = Math.hypot(dx, dy) || 1, from = (3.4 * (l - 17 * K)) / 20.4 / l;
    // (However long it is, there is the same amount of shoulder.)
    o.sx = (l + 3.4 * K) / 20.4;
    // (mirrored by turning it over, so that the seam stays underneath)
    o.sy = s * K * lerp(1, this.plump.x, 0.7);
    o.rot = r;
    o.a = a;
    o.glow = 0;
    b.draw('tea/arm', sx + dx * from, sy + dy * from, o);
    this.put(b, 'tea/mitt', this.hx[i]!, this.hy[i]!, K, r - 1.4 * s, K, a);
  }

  /** The drop, while it is making up its mind. */
  private drop1(b: Batch): void {
    const k = clamp01(this.drip);
    if (k < 0.3 || this.acting) return;
    this.dye(this.w.tea[0]);
    this.put(b, 'tea/drop', this.hx[1]! + 1, this.hy[1]! + 10 + 3 * k, 0.8 * k, 0, 0.8 * k * (1 + 0.5 * k * k));
    this.plain();
  }

  /** Her, from wherever the water comes to on her upwards. `over`: the parts of her that are this side of the cup. */
  private bather(b: Batch, neck: number, over: boolean): void {
    const w = this.w, l = this.lean.x, wd = K * this.plump.x, x = this.mid, deep = this.dip.x, back = this.lie.x, a = back * 0.5, tl = 1 - 0.5 * (this.plump.x - 1);
    neck -= Math.sin(Math.min(1, this.hiccup) * Math.PI) * 9;
    const about = deep < 1.35 || this.out;
    if (!over && about && neck + 26 * K < this.cy + w.h + 4) this.put(b, 'tea/torso', x + 9 * K * Math.sin(a), neck + 9 * K * Math.cos(a), wd, -a, K);
    // The near arm is only this side of everything while its hand is.
    const fore = (this.hy[1]! > this.cy - 4 || this.armK > 0.4) && !this.perched && !(this.got && this.haul >= 1);
    if (over && about && fore) {
      this.arm(b, 1, this.arms * (1 - smoothstep(0.62, 0.84, deep)));
      this.drop1(b);
    }
    if (over !== this.perched) return;
    if (about) {
      this.arm(b, 0, this.arms);
      if (!fore) this.arm(b, 1, this.arms);
    }
    // Looking at whatever it is.
    const turn = Math.exp(-(((l + 0.6) / 0.14) ** 2)), tilt = l * 0.13 - 0.24 * back * (1 - 0.6 * Math.abs(l)) + 0.03 * Math.sin(this.t * 0.9) + 0.03 * back * Math.sin(this.t * 0.37), hx = x + l * 3 + Math.sin(tilt) * 12 * K, hy = neck - Math.cos(tilt) * 12 * K;
    this.put(b, 'dollL/knot', hx + Math.sin(tilt) * 15 * K, hy - Math.cos(tilt) * 15 * K * tl, wd, tilt * 1.6 + this.knot.x, K);
    // (Right under, there is only the knot of it to be seen.)
    if (deep > 1.5 && !this.out) return;
    this.put(b, l < -0.6 ? 'tea/glance' : 'dollL/head', hx, hy, wd * (1 - 0.1 * turn), tilt, K * tl);
    if (this.leaf) this.put(b, 'tea/leaf', hx + 15, hy - 26, 1.7, 0.5 + 0.1 * Math.sin(this.t * 9));
  }

  /** Out over the far end, one on top of the other. It is all one piece with her head: when that goes down they come up. */
  private legs(b: Batch): void {
    const w = this.w, q = K * 0.94, up = smoothstep(0.75, 1.6, this.dip.x), y0 = this.water, lift = clamp(this.dip.x, -0.3, 0.8) * -7, k = this.shins.x, wig = this.wiggle;
    for (let i = 0; i < 2; i++) {
      // the far one, and then the one that is on top of it
      const restX = this.cx + w.rx * (i ? 0.8 : 0.9), restY = this.cy - w.ry * (i ? 0.86 : 0.62) + lift + Math.sin(this.t * 1.1 + i) * 0.8, rest = i ? -0.52 : -0.4;
      const ax = lerp(this.cx + 30, lerp(restX, this.cx + (i ? 38 : 62), up), k), ay = Math.min(FOOT - 16, lerp(y0 + 40, lerp(restY, y0 - (i ? 66 : 58), up), k)), a = lerp(rest, i ? -1.72 : -1.36, up);
      const beat = wig > 0 ? Math.sin((0.9 - wig) * 21 + i * 0.8) * Math.sin((wig / 0.9) * Math.PI) : 0, seen = clamp01(k * 5);
      // (The one on top is conducting. It does half a verse, and has a rest.)
      const u = this.beat % 1, time = i && this.beat < 10 ? 0.22 * (u < 0.14 ? u / 0.14 : Math.exp(-(u - 0.14) * 4.6)) * (1 - up) : 0;
      // (There is a bottom to the cup, and her knees stop at it.)
      this.put(b, 'tea/shin', ax, ay, q * clamp((FOOT - 4 - ay) / (-31 * q * Math.sin(a)), 0.2, 1), a, q, seen);
      this.put(b, i ? 'tea/footA' : 'tea/footB', ax, ay, q, a + lerp(i ? 0.5 : 0.62, 0.95, up) + beat * 0.3 + time + 0.04 * Math.sin(this.t * 0.8 + i * 2), q, seen);
    }
  }

  private surface(b: Batch, ty: number, k: number): void {
    this.dye(shade(this.w.tea[0], 0.1));
    for (const r of this.rings) if (r.t < 1) {
      const q = easeOut(r.t), x = this.cx + r.x, room = Math.min(1.75, (this.w.rx * 0.9 * k - Math.abs(r.x)) / 42);
      this.put(b, 'tea/ring', x, ty + (SEAT + 6) * k + r.y, Math.min(room, 0.5 + q * 1.3 * r.k), 0, Math.min(1.25, 0.5 + q * 1.1 * r.k), 0.75 * (1 - q) ** 1.2);
    }
    if (this.dip.x < 1.6 && !this.out) this.put(b, 'tea/collar', this.mid, ty + SEAT * k + 1, 1 + 0.03 * Math.sin(this.t * 1.7), 0, 1, 0.75);
    if (this.shins.x > 0.6 && this.dip.x < 0.9) this.put(b, 'tea/collar', this.cx + this.w.rx * 0.36, ty + SEAT * k + 1, 0.6 + 0.02 * Math.sin(this.t * 1.3), 0, 0.6, 0.6);
    this.plain();
  }

  /** Where the patch is: hung over the lip, or in her hands. */
  private patchAt(): { x: number; y: number } {
    const [hx, hy] = this.peg, k = clamp(this.held.x, -0.15, 1.2), a = this.at0;
    a.x = lerp(this.cx + hx, this.cx + 6, k);
    a.y = lerp(this.cy + hy + 27, this.cy + 20, k) - Math.sin(clamp01(k) * Math.PI) * 26;
    return a;
  }
  /** The patch on the side of the cup, the tin, and the cup itself. */
  protected override things(): Spot[] {
    const q = this.patchAt(), z = 26 * this.patchSize(), [tx, ty, ts] = TIN_AT[this.here];
    return [{ i: 1, x: q.x, y: q.y, w: z, h: z }, { i: 2, x: tx, y: ty - 44 * ts, w: 88 * ts, h: 58 * ts }, { i: 0, x: this.cx, y: this.cy + 26, w: 128, h: 96 }];
  }
  private patchSize(): number {
    return lerp(1.2, 2.05, clamp(this.held.x, -0.1, 1.15)) * (1 + this.knock * this.thick * Math.exp(-this.sinceThick * 7) * Math.cos(this.sinceThick * 24));
  }
  private flip = 1;
  private sinceThick = 9;
  /** Which way it jumped, and how far; and how near her hand is to it. */
  private knock = 0.13;
  private pat = 0;
  private mending(b: Batch): void {
    const q = this.patchAt(), k = clamp01(this.held.x), z = this.patchSize(), r = lerp(-0.15, -0.03 + 0.03 * Math.sin(this.t * 1.3), k) + (this.sewing ? Math.sin(this.sewn * 40) * 0.02 : 0);
    this.under(b, this.patch, q.x + 6 + k * 5, q.y + 7 + k * 9, z * this.flip, z, r, 0.42, 2 + k);
    if (this.thick > 0) this.put(b, 'tea/under', q.x + 5 * this.thick * z * 0.6, q.y + 7.5 * this.thick * z * 0.6, z * this.flip, r, z, clamp01(this.thick * 3));
    this.put(b, this.patch, q.x, q.y, z * this.flip, r, z);
    if (k > 0.5 && !this.out) for (const s of SIDES) {
      const p = s > 0 ? this.pat : 0;
      this.put(b, 'tea/mitt', q.x + s * 25.5 * z * (1 - 0.8 * p), q.y - 24 * z - s * r * 26 + p * 26 * z - Math.sin(p * Math.PI) * 26, K * (1 + 0.16 * Math.sin(p * Math.PI)), -0.5 * p, undefined, smoothstep(0.5, 0.8, k));
    }
  }
  /** Whipstitch, all the way round. It is the only one she was ever shown. */
  private stitches(rb: Ribbons): void {
    if (this.sewn <= 0) return;
    const q = this.patchAt(), z = this.patchSize(), R = 27 * z, n = 28, done = this.sewn * n, c = this.flip;
    for (let i = 0; i < done && i < n; i++) {
      this.edge((i + 0.5) / n, R);
      const nx = this.ex, ny = this.ey, tx = this.etx, ty = this.ety, l = 5.4 * Math.min(1, done - i);
      yarn[0] = q.x + (nx + (this.enx * l + tx * 3)) * c;
      yarn[1] = q.y + ny + this.eny * l + ty * 3.4;
      yarn[2] = q.x + (nx - (this.enx * l * 1.1 + tx * 3.4)) * c;
      yarn[3] = q.y + ny - this.eny * l * 1.1 - ty * 3.4;
      rb.strand(yarn, 2, 0.95 * z, RED, 1, 0.02);
    }
  }
  private ex = 0;
  private ey = 0;
  private enx = 0;
  private eny = 0;
  private etx = 0;
  private ety = 0;
  /** A place on the hem of a square, `u` of the way round, clockwise from its top left corner. */
  private edge(u: number, R: number): void {
    const s = (((u % 1) + 1) % 1) * 4, i = Math.floor(s), f = (s - i) * 2 - 1;
    this.enx = [0, 1, 0, -1][i]!;
    this.eny = [-1, 0, 1, 0][i]!;
    this.etx = -this.eny;
    this.ety = this.enx;
    this.ex = this.enx * R + this.etx * f * R;
    this.ey = this.eny * R + this.ety * f * R;
  }

  private needle(b: Batch): void {
    const q = this.patchAt(), z = this.patchSize(), o = this.o;
    o.glow = 0;
    if (this.haul >= 1 && this.out) return;
    if (this.cast > 0 && this.haul < 0) return void this.put(b, 'dollL/needle', this.nx, this.ny, K * 0.66, this.na);
    if (this.cast > 0) return;
    if (this.sewing) {
      this.edge(this.sewn, 27 * z);
      const beat = Math.sin(this.sewn * 28 * TAU), a = Math.atan2(-this.eny, -this.enx) - 0.5;
      const x = q.x + this.ex * this.flip + this.enx * (8 + beat * 11), y = q.y + this.ey + this.eny * (8 + beat * 11);
      return this.needleAt(b, x - Math.cos(a) * 30, y - Math.sin(a) * 30, K * 0.62, a);
    }
    // Parked in the work, as you do.
    const r = lerp(-0.15, -0.03, clamp01(this.held.x)), a = 0.72 + r;
    this.needleAt(b, q.x - Math.cos(a) * 12 * z + 4 * z, q.y - Math.sin(a) * 12 * z + 3 * z, K * 0.55 * lerp(0.92, 1.2, clamp01(this.held.x)), a);
  }
  private needleAt(b: Batch, x: number, y: number, s: number, a: number): void {
    this.put(b, 'dollL/needle', x, y, s, a);
    this.eyeX = x - Math.cos(a) * 10.4 * s;
    this.eyeY = y - Math.sin(a) * 10.4 * s;
  }
  private eyeX = 0;
  private eyeY = 0;
  /** There is always some thread in it. */
  private tail(rb: Ribbons): void {
    if (this.cast > 0 || this.eyeY === 0) return;
    const q = this.patchAt(), x0 = this.eyeX, y0 = this.eyeY, t = this.t;
    let n = 0;
    if (this.sewing) {
      // from the last stitch, by way of some slack
      const z = this.patchSize();
      this.edge(this.sewn, 27 * z);
      const x1 = q.x + this.ex * this.flip, y1 = q.y + this.ey;
      for (; n <= 10; n++) {
        const k = n / 10;
        yarn[n * 2] = lerp(x0, x1, k) + Math.sin(k * Math.PI) * this.enx * 26;
        yarn[n * 2 + 1] = lerp(y0, y1, k) + Math.sin(k * Math.PI) * (this.eny * 26 + 10);
      }
    } else for (; n <= 14; n++) {
      const k = n / 14;
      yarn[n * 2] = x0 - 13 * Math.sin(k * 2.6) * (1 - 0.4 * k) + Math.sin(t * 1.1 + k * 3) * 4 * k + Math.sin(k * 8) * 4 * k;
      yarn[n * 2 + 1] = y0 + k * 58 - 12 * Math.sin(Math.min(1, k * 2.4) * Math.PI) * (1 - k);
    }
    rb.strandShadow(yarn, n, 1.8, 3, 5, 0.25);
    rb.strand(yarn, n, 1.8, RED, 1, 0.03);
  }

  private buttons(b: Batch): void {
    const d = this.set.dish, wave = this.offer.x > 0.4 && !this.acting ? this.t * 2.2 : -1;
    for (let i = 0; i < 10; i++) {
      const x0 = this.cx + d[i * 2]!, y0 = d[i * 2 + 1]!;
      if (this.haul < 0) {
        const hop = wave < 0 ? 0 : Math.max(0, Math.sin(wave - i * 0.42)) ** 14, hit = this.cast > 0 ? clamp01((this.cast - 0.1 - i * 0.055) * 9) : 0;
        this.put(b, 'pick/button1', x0, y0 - hop * 6 - Math.sin(hit * Math.PI) * 7, 1.3, i * 1.7 + hit * 0.8, 1.3, 1, hop * 0.3);
        continue;
      }
      const k = clamp01((this.haul * 1.5 - i * 0.045) * 1.25);
      if (k >= 1) continue;
      this.bead(i, k);
      this.put(b, 'pick/button1', this.bx, this.by, 1.3 * (1 - 0.35 * k), i * 1.7 + k * 9, 1.3 * (1 - 0.35 * k));
    }
    this.plain();
  }
  private bx = 0;
  private by = 0;
  /** Where each thing on the thread has got to. The eleventh is the biscuit. */
  private bead(i: number, k: number): void {
    const [tx, ty] = TIN_AT[this.here], d = this.set.dish, x0 = i < 10 ? this.cx + d[i * 2]! : tx + 14, y0 = i < 10 ? d[i * 2 + 1]! : ty - 114, q = k * k * (1.6 - 0.6 * k);
    this.bx = lerp(x0, i < 10 ? this.handX : this.mid, q);
    this.by = lerp(y0, i < 10 ? this.handY : this.neck + 12, q) - Math.sin(k * Math.PI) * (i < 10 ? 34 : 74);
  }
  /** Her right hand, as last seen; and where it has been told to be, from the middle of the cup's mouth. */
  private handX = 0;
  private handY = 0;
  private armX = 0;
  private armY = 0;
  private armK = 0;

  private nx = 0;
  private ny = 0;
  private na = 0;
  /** The thread itself: out of her hand, through ten buttons, and round to the tin. */
  private strung(rb: Ribbons): void {
    if (this.cast <= 0 || this.haul >= 1) return;
    const [tx, ty] = TIN_AT[this.here], key = this.keys, h = clamp01(this.haul);
    let n = 0;
    const add = (x: number, y: number): void => {
      key[n * 2] = x;
      key[n * 2 + 1] = y;
      n++;
    };
    add(this.handX, this.handY);
    if (h <= 0) add(this.cx + 168, 96);
    for (let i = 0; i < 10; i++) {
      const k = this.haul < 0 ? 0 : clamp01((this.haul * 1.5 - i * 0.045) * 1.25);
      if (k >= 1) continue;
      this.bead(i, k);
      add(this.bx, this.by);
    }
    if (h < 0.35) add(lerp(this.cx - 120, this.cx - 60, h / 0.35), lerp(214, 90, h / 0.35));
    this.bead(10, h);
    if (h < 0.35) add(lerp(tx + 86, tx + 70, h / 0.35), lerp(ty + 40, ty - 60, h / 0.35));
    add(this.bx, this.by);
    // Smooth, and only as far as it has got.
    const per = 9, all = (n - 1) * per, upto = this.haul < 0 ? clamp01(this.cast) * all : all;
    let m = 0;
    for (let j = 0; j <= all && j <= upto && m < 158; j++) {
      const i = Math.min(n - 2, Math.floor(j / per)), u = j / per - i, a = Math.max(0, i - 1), c = i + 1, d = Math.min(n - 1, i + 2);
      for (let v = 0; v < 2; v++) {
        const p0 = key[a * 2 + v]!, p1 = key[i * 2 + v]!, p2 = key[c * 2 + v]!, p3 = key[d * 2 + v]!;
        yarn[m * 2 + v] = 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);
      }
      m++;
    }
    if (m < 2) return;
    this.nx = yarn[m * 2 - 2]!;
    this.ny = yarn[m * 2 - 1]!;
    this.na = Math.atan2(this.ny - yarn[m * 2 - 3]!, this.nx - yarn[m * 2 - 4]!);
    rb.strandShadow(yarn, m, 2.6, 4, 8, 0.3);
    rb.strand(yarn, m, 2.6, RED, 1, 0.04);
  }
  private readonly keys = new Float32Array(32);

  /** The biscuit, once it is hers. It is bigger than her face, and she is behind it. */
  private share(b: Batch, neck: number): void {
    const x = this.mid + 8 * this.lap, y = neck + 12 + 22 * this.lap;
    this.put(b, this.its.biscuit, x, y, 0.9, 0.04 * Math.sin(this.t * 2.1) - 0.13 * this.lap);
    for (const s of SIDES) this.put(b, 'tea/mitt', x + s * 38 - 4 * this.lap, y - 30 - s * 5 * this.lap, K);
  }

  private scraps(b: Batch): void {
    for (const q of this.bits) {
      if (q.t >= q.life) continue;
      const k = q.t / q.life;
      if (q.kind === Bit.Tuft) {
        // Steam, on its way in.
        const e = k * k, x = lerp(q.x, q.tx, e) + Math.sin(k * 5 + q.vr) * 22 * (1 - k), y = lerp(q.y, q.ty, e) - Math.sin(k * Math.PI) * 26;
        this.put(b, 'tea/tuft', x, y, q.s * (0.4 + 0.9 * Math.sin(Math.min(1, k * 1.7) * 1.57)) * (1 - 0.45 * e), q.rot, undefined, Math.min(1, k * 5), 0.16);
        continue;
      }
      this.dye(q.c);
      const s = q.s * (q.kind === Bit.Drop ? 1 - 0.3 * k : 1);
      this.put(b, BIT[q.kind], q.x, q.y, s, q.kind === Bit.Drop ? 0 : q.rot, s, Math.min(1, (1 - k) * 4));
      this.plain();
    }
  }

  /** Steam, a wisp at a time: thick in the middle and thinning to nothing both ways, with a wave going up it. */
  private steam(rb: Ribbons, near: number): void {
    const t = this.t, pull = this.suck, hot = 0.25 + 0.75 * this.level;
    if (!near && this.here === 'kitchen') this.wisp(rb, 7, SPOUT[0], SPOUT[1], 92 + 14 * Math.sin(t * 0.4), 9, 0.7, 0);
    if (this.level < 0.03) return;
    for (let i = near; i < PLUMES.length; i += 2) {
      const [u, up, big, wide] = PLUMES[i]!, a = (0.72 + 0.28 * Math.sin(t * 0.43 + i * 1.3)) * hot * (1 - clamp01(pull - 0.7) * 3) * this.set.steam;
      if (a > 0.02) this.wisp(rb, i, this.cx + u * this.w.rx * this.broad, this.cy + FULL + this.drop + up, big * (0.84 + 0.16 * Math.sin(t * 0.31 + i * 2)) * hot, wide * (0.7 + 0.3 * hot), a, pull);
    }
  }
  /** One of them. `i`: which, so that they do not all go the same way. `pull`: how hard she is breathing in; or, under nothing, out. */
  private wisp(rb: Ribbons, i: number, x0: number, y0: number, tall: number, wide: number, a: number, pull: number): void {
    const t = this.t, ox = this.mid, oy = this.water + 4;
    for (const dir of SIDES) {
      for (let j = 0; j < LONG; j++) {
        const k = j / (LONG - 1), s = dir > 0 ? 0.42 + 0.58 * k : 0.42 * (1 - k), amp = (3 + 24 * s) * Math.min(1, tall / 150);
        let x = x0 + amp * (Math.sin(s * 4.6 - t * 0.85 + i * 1.9) - Math.sin(i * 1.9 - t * 0.85)) + 9 * s * Math.sin(s * 9 - t * 1.3 + i), y = y0 - s * tall;
        if (pull) {
          // Breathed in: the top of it bends over, and then all of it goes.
          const q = clamp01(pull * 1.5 * (0.25 + s) - 0.1);
          x = lerp(x, ox, q);
          y = lerp(y, oy, q * q);
          if (pull < 0) x += (x0 < ox ? -1 : 1) * -pull * 62 * Math.sin(Math.min(1, s * 1.6) * 1.57);
        }
        half[j * 2] = x;
        half[j * 2 + 1] = y;
      }
      for (const [w, al] of VEIL) rb.strand(half, LONG, wide * w, 0xfff0dc, al * a, 0.51, 0.96);
      rb.strand(half, LONG, 1, 0xfffaf0, 0.12 * a, 0.04, 0.96);
    }
  }

  /** What lies on top of it, being too hot to go anywhere yet. (It also hides where she goes in.) */
  private mist(rb: Ribbons, ty: number, k: number): void {
    const t = this.t, hot = this.level * (1 - clamp01(this.suck)) * this.set.steam, w = this.w.rx * 0.9 * k;
    if (hot < 0.05) return;
    for (let i = 0; i < 3; i++) {
      const c = this.cx + w * (0.34 * Math.sin(t * 0.17 + i * 2.3) + 0.1), l = w * (0.62 - 0.12 * i), y = ty + SEAT * k - 5 + i * 8;
      for (const dir of SIDES) {
        for (let j = 0; j < LONG; j++) {
          const u = j / (LONG - 1), x = c + dir * l * u;
          half[j * 2] = clamp(x, this.cx - w, this.cx + w);
          half[j * 2 + 1] = y + 2.4 * Math.sin(u * 5 + t * 0.7 + i * 2);
        }
        rb.strand(half, LONG, 15 - i * 2, 0xfff0dc, 0.2 * hot, 0.51, 0.96);
      }
    }
  }

  private glare = 1.7;
  protected lamps(): void {
    const r = this.app.r, t = this.t;
    if (this.here === 'garden') {
      const f = this.flick, x = HOOK[0] + 6 + Math.sin(this.swing) * 60, y = HOOK[1] + 58;
      // The pool of it is on the cloth, a good way below the lamp; and everything outside that has gone blue.
      r.light(x + 112, y + 200, 176, 520, 0xffb464, 1.72 * f);
      r.light(x, y + 10, 40, 170, 0xffc070, 0.45 * f);
      r.light(260, -230, 46, 560, 0xa0a8ff, 0.7);
      r.glow(Glow.Disc, x, y, 190, 190, 0, 0xff9c40, 0.2 * f);
      r.glow(Glow.Disc, 232, -179, 34, 34, 0, 0xffb860, 0.22);
    } else if (this.here === 'harbour') {
      // Low, and behind her: it is all edges and long shadows, and the steam has the best of it.
      // (Sat up, she is right in it; and her hair is red, whatever the sun thinks.)
      this.glare += (1.02 + 0.68 * clamp01(this.lie.x) - this.glare) * Math.min(1, this.dt * 5);
      r.light(SUN[0] + 14, SUN[1] + 150, 60, 560, 0xffbc7c, this.glare);
      r.light(-46, 56, 210, 370, 0xffe4d0, 0.4);
      r.light(190, 60, 170, 460, 0xffd0a0, 0.46);
      r.glow(Glow.Disc, SUN[0], SUN[1], 210, 180, 0, 0xffb648, 0.2);
      r.glow(Glow.Disc, SUN[0], SUN[1], 54, 54, 0, 0xffe6a6, 0.6);
      // where the sun has caught a wave
      for (let i = 0; i < 7; i++) {
        const p = t * (0.5 + 0.07 * i) + i * 2.6, n = Math.floor(p), u = p - n, h = (n * 0.618 + i * 0.37) % 1, k = (n * 0.382 + i * 0.71) % 1;
        r.glow(Glow.Glint, SUN[0] + 14 * k + (h - 0.5) * (90 + 190 * k), -172 + 78 * k, 9 + 8 * k, 6 + 4 * k, 0, 0xffeeb8, Math.sin(u * Math.PI) ** 2 * 0.55 * this.app.settings.flash);
      }
    } else if (this.here === 'theatre') for (const [x, y, , lit] of BULBS) {
      if (!lit) continue;
      // From both sides at once, so that you can see what you are doing to your face.
      r.light(x * 0.8, y + 90, 80, 500, 0xffb868, 0.9 * lit);
      r.glow(Glow.Disc, x, y, 150, 150, 0, 0xffa850, 0.17 * lit);
      r.glow(Glow.Disc, x, y, 40, 40, 0, 0xffe4a8, 0.5 * lit);
      if (x < 0 && lit === 1) r.light(-6, 34, 190, 410, 0xffd2a0, 0.72);
    } else {
      const x = SHADE[0] + Math.sin(this.swing) * 90;
      // Enough to see a cup by. The rest of the house has gone to bed.
      r.light(x + 48, SHADE[1] + 252, 184, 500, 0xffb45c, 1.76);
      r.light(x, SHADE[1] + 26, 60, 245, 0xffc880, 0.95);
      r.light(300, -200, 48, 610, 0x8a96e8, 0.42);
      r.glow(Glow.Disc, x, SHADE[1] + 6, 200, 120, 0, 0xffa850, 0.21);
    }
  }

  // ------------------------------------------------------------------ what happens

  protected override *enter(): Beat {
    // Already on her way in when the lights come up.
    this.acting = true;
    this.dip.set(-0.74);
    this.lie.set(0);
    yield* this.wait(0.16);
    yield* this.tween(0.2, (k) => (this.dip.x = lerp(-0.74, 0.62, k)), (k) => k * k);
    this.app.audio.sfx('puff', { gain: 0.3, rate: 0.75 });
    this.splash(7, 190);
    this.dip.v = 2;
    this.acting = false;
    yield* this.wait(0.1);
    this.kick = 1;
    this.wiggle = 0.9;
    yield* this.wait(0.1);
  }

  protected *react(i: number): Beat {
    this.acting = true;
    // Whatever was going on alongside has been overtaken.
    this.beside.length = 0;
    this.flip = 1;
    this.kick = 1;
    this.blow = 0;
    this.at = i;
    this.was = Math.max(0, i);
    if (i === 0) yield* this.drink();
    else if (i === 1) yield* this.mend();
    else if (i === 2) yield* this.pocket();
    else yield* this.wait(0.2);
  }

  /** Down she goes, and so does the tea. */
  private *drink(): Beat {
    const a = this.app.audio, d = this.dice, d0 = this.dip.x, h0 = this.held.x, l0 = this.lean.x, o0 = this.offer.x, b0 = this.lie.x;
    // One breath, for two.
    yield* this.tween(0.2, (k) => {
      this.dip.set(lerp(d0, -0.34, k));
      this.held.set(lerp(h0, 0, k));
      this.lean.set(lerp(l0, 0, k));
      this.offer.set(lerp(o0, 0, k));
      this.lie.set(lerp(b0, 0.55, k));
      this.puff = 1 + 0.05 * k;
    }, easeOut);
    a.sfx('puff', { gain: 0.4, rate: 0.66 });
    yield* this.tween(0.13, (k) => this.dip.set(lerp(-0.34, 2, k)), (k) => k * k);
    this.splash(9, 230);
    this.arms = 0;
    this.meanwhile(this.tween(0.9, (k) => (this.suck = k), (k) => k));
    const from = this.level, gulps = 4;
    this.kick = null;
    for (let i = 0; i < gulps; i++) {
      const l1 = lerp(from, 0, (i + 1) / gulps), was = this.level;
      a.sfx('sewn', { gain: 0.26, rate: 1.25 + i * 0.13, jitter: 0.02 });
      a.note(i, 0.35);
      this.rock.v += (i % 2 ? -1 : 1) * 0.42;
      this.coat.v += (i % 2 ? 1 : -1) * 1.3;
      this.ripple(0, 4, 0.9);
      // The steam that goes in with it is most of the good.
      for (let j = 0; j < 2; j++) {
        const q = this.toss(Bit.Tuft, this.cx + d.spread(120), this.cy - 120 - d.next() * 70, 0, 0, 0.3 + d.next() * 0.12, 1.3 + d.next() * 0.7, 0xffffff);
        q.tx = this.cx - 4;
        q.ty = this.cy + 10;
      }
      yield* this.tween(0.13, (k) => {
        this.level = lerp(was, l1, k);
        if (i > 1) this.shins.set(Math.min(this.shins.x, 1 - (i - 2 + k) / 2));
      }, easeOut);
      yield* this.wait(0.05);
    }
    this.level = 0;
    this.shins.set(0);
    // Nothing. For about as long as it is funny.
    yield* this.wait(0.12);
    this.out = true;
    this.lie.set(0);
    this.arms = 1;
    this.puff = 1.2;
    this.plump.v = 4;
    a.sfx('heal', { gain: 0.5, rate: 1.12 });
    a.note(5, 0.4);
    for (let i = 0; i < 5; i++) this.toss(Bit.Drop, this.cx + d.spread(40), this.cy + 10, d.spread(150), -150 - d.next() * 130, 0.65, 0.7 + d.next() * 0.6, this.w.tea[1]);
    this.rock.v += 0.5;
    this.leaf = d.chance(0.45);
    yield* this.tween(0.17, (k) => (this.stood = lerp(120, -34, k)), easeOut);
    this.perched = true;
    yield* this.tween(0.22, (k) => (this.stood = lerp(-34, 30, k)), (k) => k * k * (1.5 - 0.5 * k));
    a.sfx('crockery', { gain: 0.14, rate: 1.1 });
    this.puff = 1.14;
    yield* this.wait(0.24);
    if (this.leaf) {
      // There is always one. She looks at it; and it is asked to leave.
      yield* this.tween(0.16, (k) => {
        this.stood = 30 - 5 * k;
        this.dip.x = lerp(0, -0.3, k);
      });
      this.leaf = false;
      a.sfx('puff', { gain: 0.3, rate: 1.5 });
      const q = this.toss(Bit.Leaf, this.cx + 10, this.cy + this.stood - 60, 46 + d.next() * 40, -170, 1.1, 1.7, 0xffffff);
      q.vr = 5;
      this.knot.v -= 4;
      yield* this.tween(0.12, (k) => (this.stood = 25 + 5 * k), back);
      yield* this.wait(0.24);
      return;
    }
    this.hiccup = 1;
    a.sfx('talk.pocket', { gain: 0.8, rate: 1.5 });
    this.knot.v += 5;
    for (let i = 0; i < 3; i++) this.toss(Bit.Lint, this.cx + d.spread(12), this.cy - 50, d.spread(50), -70 - d.next() * 40, 0.8, 1, 0xfff6e6);
    yield* this.wait(0.42);
  }

  /** The other thing you can do in a bath. */
  private *mend(): Beat {
    const a = this.app.audio, d0 = this.dip.x, h0 = this.held.x, l0 = this.lean.x, o0 = this.offer.x, b0 = this.lie.x;
    // Whichever she has just been asked to see to.
    const run = this.app.run, q = run?.squares.find((s) => s.state === 'mended' && s.patch && s.level > 1 && !this.old.has(s));
    yield* this.tween(0.16, (k) => {
      this.held.set(lerp(h0, 1.08, k));
      this.dip.set(lerp(d0, -0.16, k));
      this.lean.set(lerp(l0, 0.1, k));
      this.offer.set(lerp(o0, 0, k));
      this.lie.set(lerp(b0, 0.16, k));
    }, easeOut);
    a.sfx('ui.page', { gain: 0.5, rate: 1.2 });
    yield* this.tween(0.08, (k) => (this.flip = 1 - k));
    if (q) this.hang(q);
    this.meanwhile(this.tween(0.2, (k) => (this.thick = k), back));
    yield* this.tween(0.1, (k) => (this.flip = k), easeOut);
    this.held.set(1);
    this.sewing = true;
    let n = 0;
    yield* this.tween(0.74, (k) => {
      this.sewn = k;
      if (k * 5 > n) {
        a.sfx('stitch', { gain: 0.38, rate: 0.95 + n * 0.09, min: 0.01, pan: [-0.1, 0.1, 0.1, -0.1, -0.1][n] ?? 0 });
        n++;
        this.knot.v += n % 2 ? 1.6 : -1.6;
      }
    }, (k) => k * (1.35 - 0.35 * k));
    this.sewing = false;
    // Drawn up tight; and then twice as thick as it was.
    yield* this.tween(0.1, (k) => (this.flip = 1 - 0.12 * k), easeOut);
    this.sinceThick = 0;
    this.knock = 0.13;
    this.meanwhile((function* (s: TeaScene): Beat {
      while (s.sinceThick < 3) {
        s.sinceThick += s.dt;
        yield;
      }
    })(this));
    a.sfx('knot_s', { gain: 0.32, rate: 1.15 });
    a.note(4, 0.5);
    for (let i = 0; i < 8; i++) this.toss(Bit.Lint, this.at0.x + this.dice.spread(46), this.at0.y + this.dice.spread(46), this.dice.spread(150), -60 - this.dice.next() * 120, 0.7, 0.9, i % 3 ? 0xf3e6cf : RED);
    yield* this.tween(0.12, (k) => (this.flip = lerp(0.88, 1, k)), back);
    // Pat; pat. Anybody who has ever finished anything does this.
    for (let i = 0; i < 2; i++) {
      yield* this.tween(0.075, (k) => (this.pat = k), (k) => k * k);
      this.sinceThick = 0;
      this.knock = -0.075;
      a.sfx('land', { gain: 0.15 - i * 0.04, rate: 1.5 + i * 0.12 });
      this.toss(Bit.Lint, this.at0.x + this.dice.spread(26), this.at0.y + 20, this.dice.spread(90), -50, 0.6, 0.8, 0xf3e6cf);
      yield* this.tween(0.075, (k) => (this.pat = 1 - k * (i ? 1 : 0.7)));
    }
    // Back over the side, where it can be seen to be heavier.
    yield* this.tween(0.24, (k) => {
      this.held.set(1 - k);
      this.lean.set(lerp(0.1, 0.5, k));
      this.dip.set(lerp(-0.16, 0.1, k));
    }, (k) => k * k);
    this.held.v = -1.4;
    a.sfx('puff', { gain: 0.35, rate: 0.6 });
    this.rock.v += 0.6;
    this.coat.v -= 1.6;
    this.ripple(0, 0, 1.2);
    yield* this.tween(0.36, () => {
      this.held.to(0, this.dt);
      this.dip.to(0.3, this.dt);
      this.lean.to(0, this.dt);
      this.lie.to(1, this.dt);
    });
  }

  /** What she does with everything else: puts a thread through it, and pulls. */
  private *pocket(): Beat {
    const a = this.app.audio, d = this.dice, d0 = this.dip.x, h0 = this.held.x, l0 = this.lean.x, o0 = this.offer.x, b0 = this.lie.x;
    this.armX = 112;
    this.armY = -92;
    yield* this.tween(0.2, (k) => {
      this.held.set(lerp(h0, 0, k));
      this.dip.set(lerp(d0, -0.1, k));
      this.lean.set(lerp(l0, 0.6, k));
      this.offer.set(lerp(o0, 1, k));
      this.lie.set(lerp(b0, 0.1, k));
      this.armK = k;
    }, easeOut);
    a.sfx('lunge', { gain: 0.36, rate: 0.95 });
    let n = 0;
    yield* this.tween(0.36, (k) => {
      this.cast = Math.max(0.001, k);
      this.lean.set(lerp(0.6, -0.7, easeOut(k)));
      this.armX = lerp(112, 104, k);
      this.armY = lerp(-92, -14, easeOut(Math.min(1, k * 2.2)));
      while (n < 10 && k > 0.12 + n * 0.055) {
        a.sfx('pierce_button', { gain: 0.2, rate: 0.9 + n * 0.045, min: 0.01, pan: 0.3 - n * 0.06 });
        n++;
      }
    }, (k) => k * (1.5 - 0.5 * k));
    a.sfx('pierce', { gain: 0.36, rate: 0.9, pan: -0.4 });
    this.offer.v = 5;
    for (let i = 0; i < 5; i++) this.toss(Bit.Crumb, TIN_AT[this.here][0] + d.spread(40), TIN_AT[this.here][1] - 90, d.spread(120), -80 - d.next() * 90, 0.6, 0.6, CRUMB[this.biscuit]);
    yield* this.wait(0.1);
    a.sfx('taut', { gain: 0.28, rate: 1.15 });
    this.got = true;
    this.haul = 0;
    let m = 0;
    yield* this.tween(0.42, (k) => {
      this.haul = Math.min(0.999, k);
      this.lean.set(lerp(-0.7, 0.3, k));
      this.armX = lerp(104, 82, easeOut(k));
      this.armY = lerp(-14, -96, easeOut(Math.min(1, k * 1.6)));
      while (m < 10 && (k * 1.5 - m * 0.045) * 1.25 >= 1) {
        a.sfx('button', { gain: 0.36, rate: 0.92 + m * 0.05, min: 0.005 });
        m++;
      }
    }, (k) => k);
    // It weighs more than she does.
    this.haul = 1;
    this.cast = 0;
    this.armK = 0;
    a.sfx('knot_s', { gain: 0.28, rate: 0.95 });
    this.splash(12, 260);
    this.rock.v -= 0.9;
    this.coat.v += 2.4;
    yield* this.tween(0.1, (k) => this.dip.set(lerp(-0.1, 1.15, k)), easeOut);
    this.meanwhile(this.tween(0.3, (k) => this.lean.set(lerp(0.3, 0, k))));
    yield* this.wait(0.14);
    this.wiggle = 0.9;
    yield* this.tween(0.3, (k) => this.dip.set(lerp(1.15, 0.06, k)), back);
    a.note(5, 0.4);
    for (let i = 0; i < 4; i++) this.toss(Bit.Crumb, this.mid + d.spread(40), this.neck + 40, d.spread(60), -40, 0.6, 0.6, CRUMB[this.biscuit]);
    yield* this.wait(0.14);
    // It has been in the tea, and there are limits.
    const soft = d.chance(0.5);
    if (soft) for (let i = 0; i < 3; i++) this.toss(Bit.Crumb, this.mid + 22 + i * 5, this.neck + 44, 6, -20, 0.5, 1.5 - i * 0.3, CRUMB[this.biscuit]);
    // And back, with it, as before; only with a biscuit.
    this.wiggle = 0.9;
    let plop = !soft;
    const l1 = this.lie.x, d1 = this.dip.x;
    yield* this.tween(0.44, (k) => {
      this.lie.set(lerp(l1, 1, k));
      this.dip.set(lerp(d1, 0.1, k));
      this.lap = k;
      if (plop || k < 0.4) return;
      plop = true;
      a.sfx('puff', { gain: 0.16, rate: 1.7 });
      this.ripple(40, 18, 0.9);
    }, back);
    yield* this.wait(0.12);
  }
}
