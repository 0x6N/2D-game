// Mr. Pomfret's stall, wherever it has got to tonight: a suitcase, a doll's parasol, a thimble with a light in it.
// "How do you get there before me?" - "I leave earlier." - "You haven't got any legs." - "I leave a great deal earlier."
//
// The lamp hangs between the two of them, and whatever is bought passes under it. He has no hands. What he has is lodgers: there is a pin to each
// thing on the counter, and whatever is pointed at, its pin gets up and holds out, and he looks round the side of it to see how you are taking it.
import type { App } from '../app.ts';
import type { Batch } from '../../gfx/batch.ts';
import type { Ribbons } from '../../gfx/ribbon.ts';
import type { CamVec } from './tableau.ts';
import { Glow } from '../../gfx/renderer.ts';
import { type Beat, easeOut } from './directed.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import type { Spot } from '../overlays.ts';
import { PlaceScene } from './place.ts';
import { BROLLY, CASE, CLOTHS, FEATURES, HOOK, LOCKS, coilOf, goodsOf, lamplit, priced, rim, sewStall, slipOf, stitching, wound } from '../../art/places/stall.ts';
import { type Ground, GROUNDS, GROUND_RECT } from '../../art/places/stall_grounds.ts';
import type { Rig } from '../../view/rigs.ts';
import { notionById } from '../../content/notions.ts';
import { threadById } from '../../content/threads.ts';
import type { PatternId } from '../../sim/patterns.ts';
import type { Fabric } from '../../run/types.ts';
import { hash1, noise1 } from '../../core/rng.ts';
import { clamp, clamp01, damp, lerp, smoothstep } from '../../core/math.ts';

/** One thing on the counter. `id` is a notion, a pattern or a thread, where there is one. */
export interface Goods {
  kind: 'notion' | 'slip' | 'mushroom' | 'swatches' | 'thread';
  id?: string;
  /** What the ticket says. */
  price: number;
}

// ------------------------------------------------------------------ where everything is

/** The middle of the counter's front edge is (MID, LIP); the ground is at EARTH. */
const MID = 74, LIP = 130, EARTH = 228;
const HIM = { x: 90, y: 40, s: 1.5 }, HER = { x: -186, y: 150, s: 2.45 }, CROWN = { x: 24, y: -242, rot: -0.05 }, TILL = { x: MID - 172, y: LIP - 10 };
/** For short customers: two dominoes, one on the other. The middle of the top of each; and where the ground is, as near as that. */
const STEP = 208, STEP1 = 229, NEAR_EARTH = 258;
/** How much of it all has to be in view. */
const SEE = [612, 552] as const;
/** The lamp is a size larger than the thimble it started from. */
const LAMP = 1.24;

/** The lodgers: which pin, where it goes in, how it leans. One to each thing on the counter, left to right. The one with the sign stays where he is. */
const GUESTS: readonly (readonly [name: string, x: number, y: number, lean: number])[] = [
  ['ivory', -26, -49, -0.46], ['sky', -8, -55, -0.12], ['lilac', 13, -55, 0.14], ['jet', 29, -49, 0.42], ['plum', 39, -41, 0.72], ['moss', 47, -29, 1.02],
];

/** Something with a weight and a will of its own. */
class Spring {
  v = 0;
  constructor(public x: number, private readonly k = 170, private readonly c = 16) {}
  go(to: number, dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.016)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((to - this.x) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
  }
}

interface Lot {
  on: Goods;
  x: number;
  name: string;
  /** Opened out, where it does open. */
  more: string;
  /** Size on the counter, and how far below its middle it stands. */
  s: number;
  foot: number;
  price: number;
  ticket: string;
  tilt: number;
  /** 0 lying there, 1 held out for inspection. */
  up: Spring;
  /** Its pin: 0 in his head, 1 underneath it. */
  pin: number;
  /** 0 packed, 1 on the counter. */
  out: Spring;
  gone: boolean;
  /** The ticket: 0 the price, 1 the other side. */
  turned: number;
}
/** Something on its way from the counter to her. */
interface Sale {
  lot: Lot;
  t: number;
  /** Which way it goes tonight. Never the same way twice running. */
  v: number;
  cues: number;
  /** How far from its usual path it was, and when, and how much larger: it joins the path from wherever it had got to. */
  dx: number;
  dy: number;
  ds: number;
  t0: number;
  /** For a slip: what there is to be sewn. */
  path: readonly (readonly number[])[];
  /** For the swatches: which they settle on, where we happen to know. */
  cloth: Fabric | null;
}
interface Coin {
  t: number;
  h: number;
  spin: number;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  s: number;
  /** Stuffing goes to her; lint goes where it likes. */
  home: boolean;
}
/** How long there is to see each of them. */
const LAST: Record<Goods['kind'], number> = { notion: 1.25, slip: 1.95, mushroom: 2.15, swatches: 1.9, thread: 1.9 };
/** Where a thing waits in the air while she finishes with the one before. */
const HOVER = 0.3;
/** The three ways of taking delivery of something small: when it gets to her, and when it goes in the pocket. */
const CATCH = [0.4, 0.42, 0.6], STOW = [0.7, 0.62, 0.5];

/** The scallops: the middle of each along the rim, how far it is from one end to the other, how tall it looks from here, how much of the lamp it gets. */
const FLAPS = Array.from({ length: BROLLY.flaps }, (_, i) => {
  const f0 = Math.PI * (1 - i / BROLLY.flaps), f1 = Math.PI * (1 - (i + 1) / BROLLY.flaps), a = rim(f0), c = rim(f1), x = (a[0] + c[0]) / 2, y = (a[1] + c[1]) / 2 - 2;
  return [x, y, c[0] - a[0], c[1] - a[1], 0.82 + 0.14 * Math.sin((f0 + f1) / 2), lamplit(x, y)] as const;
});
/** Where they end up, as the evening goes on. */
const HEAP: readonly (readonly [number, number, number])[] = [[-9, -26, 0.4], [9, -27, 1.3], [0, -30, 2.2], [-15, -28, 0.9], [15, -30, 1.8], [-4, -34, 0.2], [7, -36, 2.6]];
const NEAR = { r: 0.42, g: 0.44, b: 0.58 };
/** How she holds a needle out to have it wound. */
const UPRIGHT = -1.12;
const LOCK_NAMES = LOCKS.map((_, i) => `lock${i}`);

/** In over a..b, out over c..d. */
const during = (t: number, a: number, b: number, c: number, d: number): number => smoothstep(a, b, t) * (1 - smoothstep(c, d, t));

export class StallScene extends PlaceScene {
  private readonly lots: Lot[];
  private readonly sales: Sale[] = [];
  private coins: Coin[] = [];
  private bits: Bit[] = [];
  private bought = 0;

  /** How far it has all come out of its suitcase: the lid, him, the parasol, the light. */
  private readonly lid = new Spring(0.05, 170, 13);
  private readonly rise = new Spring(0, 150, 12);
  private readonly open = new Spring(0, 120, 11);
  private readonly lit = new Spring(0, 90, 10);
  private unpacking = -1;
  private lighting = false;
  private readonly tin = new Spring(0, 520, 13);
  private readonly fat = new Spring(0, 260, 11);
  /** How much of her there is: less than nothing if it has been that sort of night. */
  private stuffing = 0;
  private darned = false;
  private coil = '';
  private wind = 0;
  /** There is nobody there. */
  private readonly peep = new Spring(0, 160, 15);

  /** Her, as she stands. Everything is set afresh each frame: first how she would be, then what is being done to her. */
  private readonly q = { x: -480, y: NEAR_EARTH - 60, flip: 1, lean: 0, run: 1, walk: 0, land: 0, tip: 0, sit: 0, head: 0, hx: 0, hy: 0, yaw: 0.4, nod: 0, l: 0.32, r: -0.32, held: 0, kick: 0, oh: 0 };
  /** What is left of that when nothing is being done to her. */
  private readonly own = { x: -480, y: NEAR_EARTH - 60, land: 0, run: 1, flip: 1, head: 0, yaw: 0.4, nod: 0, r: -0.32, tip: 0, lean: 0, on: 0, kick: 0 };
  /** Him: where he is looking, and what sort of evening it is being. */
  private readonly m = { x: -0.8, y: 0.3, hat: new Spring(0, 130, 13), brow: 0, glad: 9, kind: 0, lean: 0, aside: new Spring(0, 95, 13), talk: 9 };
  private looked = { at: -2, t: 9, said: 9 };
  /** 0 while she is staying; then how fast things have to go. */
  private leaving = 0;
  private readonly ground: Ground;

  /** `goods`: what is laid out, in the order of the card. `place`: whose part of the quilt he has set up in. */
  constructor(app: App, readonly goods: readonly Goods[], readonly place: BiomeId, readonly seed: number) {
    super(app, { ...GROUNDS[place].mood }, GROUNDS[place].floor, GROUND_RECT, SEE, seed);
    this.ground = GROUNDS[place];
    this.was = (app.run?.squares ?? []).map((q) => q.fabric);
    this.stuffing = this.fat.x = app.run ? lerp(-0.36, 0.08, clamp01(app.run.hp / app.run.hpMax)) : 0;
    const a = app.r.atlas, n = goods.length, x0 = MID - 116, x1 = MID + 170;
    this.lots = goods.map((on, i) => {
      const price = on.price, at = { on, x: lerp(x0, x1, n > 1 ? i / (n - 1) : 0.5), tilt: (hash1(seed + i * 7) - 0.5) * 0.12, up: new Spring(0, 330, 23), pin: 0, out: new Spring(0, 260, 15), price, ticket: priced(a, price), more: '', gone: false, turned: 0 };
      if (on.kind === 'notion') return { ...at, name: goodsOf(a, on.id ?? 'salts', notionById(on.id ?? 'salts')!.icon), s: 1.65, foot: 15 };
      if (on.kind === 'slip') { const [name, more] = slipOf(a, (on.id ?? 'cross') as PatternId); return { ...at, name, more, s: 1.05, foot: 19 }; }
      if (on.kind === 'mushroom') return { ...at, name: 'stall/mushroom', s: 0.96, foot: 0 };
      if (on.kind === 'swatches') return { ...at, name: 'stall/ring', s: 0.92, foot: 6 };
      return { ...at, name: wound(a, on.id ?? 'cotton', threadById(on.id ?? 'cotton').color), more: coilOf(a, on.id ?? 'cotton', threadById(on.id ?? 'cotton').color), s: 1.05, foot: 4 };
    });
    sewStall(a, this.ground.uses);
  }

  /** Everything on the counter, and the ticket below it. */
  protected override things(): Spot[] {
    return this.lots.flatMap((l, i) => (l.gone ? [] : [{ i, x: l.x, y: LIP - 8, w: 31, h: 56 }]));
  }

  private sfx(id: string, gain: number, rate = 1, x = 0): void {
    this.app.audio.sfx(id, { gain, rate, pan: clamp(x / 420, -0.6, 0.6) - 0.15 });
  }

  // ------------------------------------------------------------------ coming and going

  protected override *enter(): Beat {
    // A suitcase, on legs. Then not.
    this.also(this.arrival());
    yield* this.wait(0.1);
    this.unpacking = 0;
    this.sfx('pin_back', 0.7, 0.7, 30);
    this.sfx('knot_s', 0.3, 1.2, 30);
    yield* this.wait(0.07);
    this.sfx('flutter', 0.9, 0.7, 30);
    this.sfx('swipe', 0.28, 1.25, 30);
    yield* this.wait(0.2);
    this.lighting = true;
    this.sfx('puff', 0.3, 1.5, -120);
    yield* this.wait(0.3);
    // "Madam."
    this.doff = 0.75;
    yield* this.wait(0.12);
  }
  private *arrival(): Beat {
    const p = this.own, x0 = p.x;
    let foot = 0;
    yield* this.tween(0.5, (k) => {
      p.x = lerp(x0, HER.x - 88, k);
      if (k * 5 > foot) { foot++; this.sfx('lunge_end', 0.3, 1.1, p.x); }
    }, (k) => k);
    const x1 = p.x, y1 = p.y;
    p.run = 0;
    yield* this.tween(0.26, (k) => {
      p.x = lerp(x1, HER.x, k);
      p.y = lerp(y1, HER.y, k) - Math.sin(k * Math.PI) * 38;
    }, (k) => k);
    this.sfx('land', 0.22, 1.2, HER.x);
    this.thud(HER.x, STEP + 10, 0.7);
    p.on = 1;
    yield* this.tween(0.3, (k) => (p.land = 1 - k), easeOut);
  }
  /** How far round the sign has been turned. */
  private shutting = 0;
  /** Seconds he has still to hold his hat off. It is the green part. */
  private doff = 0;
  private *leave(): Beat {
    // Anything still being wrapped is wrapped faster.
    this.leaving = Math.max(2.6, this.sales.reduce((a, s) => a + LAST[s.lot.on.kind] - s.t, 0) / 0.8);
    yield* this.until(() => !this.sales.length, 1.2);
    const p = this.own;
    this.doff = 2;
    this.sfx('talk.pomfret', 0.5, 0.92, HIM.x);
    p.flip = -1;
    p.yaw = 0.3;
    p.on = 0;
    const x0 = p.x, y0 = p.y;
    this.sfx('lunge_end', 0.35, 1, x0);
    yield* this.tween(0.22, (k) => {
      p.x = lerp(x0, x0 - 74, k);
      p.y = lerp(y0, NEAR_EARTH - 60, k) - Math.sin(k * Math.PI) * 22;
    }, (k) => k);
    p.run = 1;
    const x1 = p.x;
    this.sfx('ui.back', 0.5, 0.9, HIM.x - 60);
    yield* this.tween(0.54, (k) => {
      p.x = lerp(x1, -520, k);
      this.shutting = clamp01(k * 2.2);
    }, (k) => k * (0.7 + 0.3 * k));
  }

  // ------------------------------------------------------------------ business

  protected *react(i: number): Beat {
    const lot = this.lots[i];
    if (!lot) return void (yield* this.leave());
    if (lot.gone) return void (yield* this.wait(0.2));
    const s: Sale = { lot, t: 0, v: (++this.bought + this.seed) % 3, cues: 0, dx: 0, dy: 0, ds: 0, t0: 0, path: lot.on.kind === 'slip' ? stitching((lot.on.id ?? 'cross') as PatternId) : [], cloth: lot.on.kind === 'swatches' ? this.settled() : null }, [hx, hy, hs] = this.shown(lot), [x, y] = this.way(s, 0);
    s.dx = hx - x;
    s.dy = hy - y;
    s.ds = hs - lot.s;
    lot.gone = true;
    this.sales.push(s);
    this.sfx('talk.pomfret', 0.45, 1.06, HIM.x);
    this.m.talk = 0;
    const n = clamp(Math.round(lot.price / 13), 3, 6);
    for (let k = 0; k < n; k++) this.coins.push({ t: -0.05 - k * 0.075, h: 30 + hash1(k * 3 + this.bought) * 34, spin: (hash1(k + this.bought * 5) - 0.5) * 16 });
    yield* this.until(() => s.t >= LAST[lot.on.kind], 9);
  }

  /** What every square of tonight's quilt was made of when she came in. */
  private readonly was: Fabric[];
  /** The cloth that has just been chosen, if anything has been re-covered since anybody looked. */
  private settled(): Fabric | null {
    const now = this.app.run?.squares ?? [], i = now.findIndex((q, k) => q.fabric !== this.was[k]);
    if (i < 0) return null;
    return (this.was[i] = now[i]!.fabric);
  }

  /** True once, when the clock of a sale goes past `at`. They must be asked in order. */
  private cue(s: Sale, n: number, at: number): boolean {
    if (s.cues !== n || s.t < at) return false;
    s.cues++;
    return true;
  }
  private thud(x: number, y: number, k: number): void {
    this.cloth.poke(x, y, 60, -60 * k);
    for (let i = 0; i < 4; i++) this.lint(x + (i - 1.5) * 24, y, (i - 1.5) * 56, -30 - 24 * hash1(i + this.t), 0.5, 0.6);
  }
  private lint(x: number, y: number, vx: number, vy: number, life: number, s: number, home = false): void {
    if (this.bits.length < 40) this.bits.push({ x, y, vx, vy, t: 0, life, s, home });
  }

  protected override step(dt: number): void {
    const t = this.t, set = this.app.settings;
    if (this.unpacking >= 0) this.unpacking += dt;
    const u = this.unpacking;
    this.lid.go(u >= 0 ? 1 : 0.05, dt);
    this.rise.go(u > 0.05 ? 1 : 0, dt);
    this.open.go(u > 0.07 ? 1 : 0, dt);
    this.lit.go(this.lighting ? 1 : 0, dt);
    if (set.flash < 0.5) this.lit.x = Math.min(1, this.lit.x);
    this.tin.go(0, dt);
    this.fat.go(this.stuffing, dt);
    this.wind = (noise1(t * 0.35, 3) * 0.6 + noise1(t * 0.9, 8) * 0.4) * (set.calm ? 0.25 : 1);
    // the counter
    this.lots.forEach((l, i) => {
      const on = this.at === i && !l.gone && !this.leaving;
      l.up.go(on ? 1 : 0, dt);
      l.pin = clamp01(l.pin + (on ? dt : -dt) / 0.15);
      l.out.go(u > 0.2 + i * 0.045 ? 1 : 0, dt);
      l.turned = clamp01(l.turned + (l.gone ? dt * 4.2 : 0));
    });
    // whoever is being served first is served faster while somebody waits
    this.sales.forEach((s, i) => {
      if (i > 0) s.t = Math.max(s.t, Math.min(HOVER, s.t + dt));
      else s.t += dt * (this.leaving || (this.sales.length > 1 ? 2.6 : 1));
      this.serve(s);
    });
    if (this.sales[0] && this.sales[0].t >= LAST[this.sales[0].lot.on.kind]) {
      this.sales.shift();
      const next = this.sales[0];
      if (next) {
        const [hx, hy] = this.waiting(next);
        next.dx = next.dy = 0;
        next.t0 = next.t;
        const [x, y] = this.way(next, next.t);
        next.dx = hx - x;
        next.dy = hy - y;
      }
    }
    for (const c of this.coins) {
      const was = c.t;
      c.t += dt;
      if (was < 0.44 && c.t >= 0.44) {
        this.tin.v += 9;
        this.sfx('button', 0.75, 0.94 + (this.taken++ % 6) * 0.06, TILL.x);
      }
    }
    if (this.coins.length && this.coins.every((c) => c.t > 0.6)) this.coins = [];
    for (const f of this.bits) {
      f.t += dt;
      if (f.home) {
        const k = clamp01(f.t / f.life);
        f.x += (this.q.x - f.x) * k * 0.5;
        f.y += (this.q.y + 14 - f.y) * k * 0.5;
      } else {
        f.vy += 40 * dt;
        f.vx *= 1 - 2.4 * dt;
        f.vy *= 1 - 2.4 * dt;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    if (this.bits.some((f) => f.t > f.life)) this.bits = this.bits.filter((f) => f.t <= f.life);
    this.attend(dt);
    this.stand(dt);
  }
  /** Buttons in the tin that were hers. */
  private taken = 0;

  /** Which of the lodgers is out with a needle and thread, if any is. It is the one who brought the mushroom. */
  private get darner(): number {
    const s = this.sales[0];
    return s && s.lot.on.kind === 'mushroom' && s.t > 0.52 && s.t < 1.62 ? this.lots.indexOf(s.lot) % GUESTS.length : -1;
  }

  /** The noises, and what flies about, for each thing in its turn. */
  private serve(s: Sale): void {
    const k = s.lot.on.kind, q = this.q;
    if (this.cue(s, 0, 0.08)) this.sfx('swipe', 0.16, 1.5, s.lot.x);
    if (this.cue(s, 1, 0.44)) {
      this.m.glad = 0;
      this.m.kind = (this.bought * 2 + (this.seed >> 3)) % 3;
    }
    if (k === 'notion') {
      if (this.cue(s, 2, CATCH[s.v]!)) this.sfx(s.v === 1 ? 'land' : 'lunge_end', s.v === 1 ? 0.3 : 0.5, 1.3, q.x);
      if (this.cue(s, 3, STOW[s.v]! + 0.14)) {
        this.sfx('button5', 0.6, 0.9, q.x);
        for (let i = 0; i < 3; i++) this.lint(q.x - 18, q.y + 18, -36 - i * 20, -50 + i * 14, 0.5, 0.55);
      }
    } else if (k === 'slip') {
      if (this.cue(s, 2, 0.38)) this.sfx('ui.page', 0.8, 1.15, q.x);
      if (this.cue(s, 3, 0.52)) this.sfx('ui.page', 0.8, 0.95, q.x);
      for (let i = 0; i < 4; i++) if (this.cue(s, 4 + i, 0.76 + i * 0.14)) this.sfx('stitch', 0.42, 0.95 + i * 0.09, q.x);
      if (this.cue(s, 8, 1.36)) { this.sfx('crossing', 0.5, 1.1, q.x); this.own.land = 0.2; }
      if (this.cue(s, 9, 1.56)) this.sfx('ui.page', 0.6, 1.3, q.x);
      if (this.cue(s, 10, 1.72)) this.sfx('button5', 0.45, 0.85, q.x);
    } else if (k === 'mushroom') {
      if (this.cue(s, 2, 0.5)) {
        this.sfx('land', 0.4, 0.9, q.x);
        this.sfx('knot_s', 0.25, 1.1, q.x);
        this.thud(q.x, STEP + 6, 1);
      }
      for (let i = 0; i < 5; i++) if (this.cue(s, 3 + i, 0.66 + i * 0.17)) {
        this.sfx('stitch', 0.5, 0.86 + i * 0.07, q.x);
        this.stuffing += (0.7 - this.stuffing) * (0.3 + i * 0.12);
        this.fat.v += 3;
        this.darned = true;
        for (const d of [0, 1]) this.lint(HIM.x - 96 + d * 14, LIP - 30 - d * 12, -150 - d * 60, -170 + d * 50, 0.3 + d * 0.06, 1.5, true);
      }
      if (this.cue(s, 8, 1.42)) this.sfx('heal', 0.55, 1, q.x);
      if (this.cue(s, 9, 1.78)) {
        this.sfx('land', 0.45, 0.72, q.x);
        this.thud(q.x, STEP + 6, 1.4);
        this.fat.v += 3.4;
        this.stuffing = 0.46;
      }
    } else if (k === 'swatches') {
      for (let i = 0; i < 3; i++) if (this.cue(s, 2 + i, 0.5 + i * 0.29)) this.sfx('ui.page', 0.75, 0.9 + i * 0.12, q.x);
      if (this.cue(s, 5, 1.22)) this.sfx('pins', 0.22, 1.3, q.x);
      if (this.cue(s, 6, 1.56)) this.sfx('swipe', 0.24, 1.3, q.x);
    } else {
      if (this.cue(s, 2, 0.42)) this.sfx('reel', 0.4, 0.8, q.x);
      if (this.cue(s, 3, 0.86)) this.sfx('reel', 0.34, 1, q.x);
      if (this.cue(s, 4, 1.36)) {
        this.sfx('snip', 0.4, 1.1, q.x);
        this.coil = s.lot.more;
      }
      if (this.cue(s, 5, 1.6)) this.sfx('lunge_end', 0.4, 1, q.x);
    }
  }

  /** His attention: on whatever you are looking at, and then on you. */
  private attend(dt: number): void {
    const m = this.m, l = this.looked, s = this.sales[0], n = this.lots.length;
    if (l.at !== this.at) {
      l.at = this.at;
      l.t = 0;
      const on = this.lots[this.at];
      if (on && !on.gone) {
        this.sfx('pin_back', 0.35, 0.9 + this.at * 0.04, on.x);
        m.talk = 9;
        l.said = 0;
      }
    }
    l.t += dt;
    // "Now that, madam." (Only to somebody who has stopped to look.)
    if (l.said < 3 && l.t > 0.3 + l.said * 0.13 && !s && !this.leaving) {
      if (!l.said++) m.talk = 0;
      this.sfx('talk.pomfret', 0.22, 0.94 + hash1(this.seed + l.at * 5 + l.said) * 0.16, HIM.x);
    }
    m.glad += dt;
    m.talk += dt;
    this.doff -= dt;
    m.hat.go(this.doff > 0 ? 1 : 0, dt);
    const lot = this.lots[this.at], held = lot && !lot.gone && !this.leaving ? lot : null, her = this.q, cycle = l.t % 4.6;
    // it, you, it again in case you missed it
    let tx = her.x, ty = her.y - 50, doubt = 0;
    if (this.coins.length && !s) { tx = TILL.x; ty = TILL.y; }
    else if (s && s.t < 0.5) { tx = lerp(s.lot.x, TILL.x, 0.6); ty = TILL.y; }
    else if (!s && lot && !this.leaving && (l.t < 0.62 || (cycle > 3 && cycle < 3.7))) { tx = lot.x; ty = LIP - 60; }
    else if (!s && l.t > 6 && l.t % 11 > 8.4 && this.t > 4) {
      // It is only a moth. He is only looking.
      [tx, ty] = this.flutterer();
      doubt = 1;
    }
    const e = 1 - Math.exp(-dt * 11);
    m.x += (clamp((tx - HIM.x) / 150, -1, 1) - m.x) * e;
    m.y += (clamp((ty - (HIM.y - 40)) / 110, -1, 1) - m.y) * e;
    m.lean += ((held ? clamp((held.x - HIM.x) / 150, -1, 1) * 0.045 : -0.02) - m.lean) * (1 - Math.exp(-dt * 6));
    // round the side of whatever is being held up in front of his face
    const off = held ? held.x - 22 - HIM.x : 99;
    m.aside.go(Math.abs(off) < 86 ? -Math.sign(off || -1) * (86 - Math.abs(off)) * 0.42 : 0, dt);
    m.brow = damp(m.brow, doubt ? -0.42 : this.at >= n ? 1 : l.t < 0.5 && this.at >= 0 ? 0.5 : 0, 9, dt);
    // There is nobody round the back, and he only looks out when nobody is looking that way.
    const out = this.t > 2.6 && !s && !this.leaving && l.t > 1.5 && !(held && held.x > HIM.x - 10) && this.t % 13 > 3;
    this.peep.go(out ? 1 : 0, dt);
  }

  /** How she stands, from nothing in particular to being darned. */
  private stand(dt: number): void {
    const q = this.q, p = this.own, lot = this.lots[this.at], keen = lot && !lot.gone && !this.leaving && !this.sales.length ? 1 : 0, away = this.at >= this.lots.length && !this.sales.length && !this.leaving ? 1 : 0;
    const far = lot ? clamp01((lot.x - MID + 116) / 286) : 0, l = this.looked.t, idle = this.t % 9.6;
    p.land = Math.max(0, p.land - dt * 2.4);
    // It; him; it. With nothing to look at, him mostly, and along the counter, and now and then whoever is watching.
    let yaw = 0.34, nod = -0.42;
    if (p.flip < 0) { yaw = 0.35; nod = 0; }
    else if (away) { yaw = -0.6; nod = 0.05; }
    else if (keen) { if (l % 4.6 > 1.1 && l % 4.6 < 2.1) { yaw = 0.44; nod = -0.5; } else { yaw = 0.24 + far * 0.36; nod = 0.04; } }
    else if (!p.on) { yaw = 0.4; nod = -0.1; }
    else if (idle > 3.2 && idle < 5.4) { yaw = lerp(0.2, 0.6, (idle - 3.2) / 2.2); nod = 0.16; }
    else if (idle > 5.4 && idle < 6.7) { yaw = 0; nod = 0; }
    p.yaw = damp(p.yaw, yaw, keen || away ? 15 : 9, dt);
    p.nod = damp(p.nod, nod, keen || away ? 15 : 9, dt);
    p.head = damp(p.head, keen ? 0.05 + far * 0.05 : away ? -0.05 : 0.02, 11, dt);
    // a hand on the edge of the counter, for want of anywhere better to put it
    p.r = damp(p.r, keen ? -1.95 - far * 0.3 : away || !p.on || p.flip < 0 ? -0.32 : -1.62, 12, dt);
    p.tip = damp(p.tip, keen ? 1.2 + far * 2.2 : 0, 12, dt);
    p.lean = damp(p.lean, keen ? 0.03 + far * 0.1 : away ? -0.03 : 0.012, 10, dt);
    p.kick = damp(p.kick, keen ? smoothstep(0.45, 1, far) : 0, 9, dt);
    q.walk += Math.abs(p.x - q.x) * 1.6;
    q.x = p.x;
    q.y = p.y;
    q.flip = p.flip;
    q.run = p.run;
    q.land = p.land;
    q.yaw = p.yaw;
    q.nod = p.nod;
    q.head = p.head + Math.sin(this.t * 0.7) * 0.012;
    q.hx = 0;
    q.hy = 0;
    q.tip = p.tip;
    q.lean = p.lean;
    q.l = 0.32;
    q.r = p.r + (keen || p.on < 1 ? 0 : during(this.t % 5.1, 3.4, 3.5, 3.52, 3.62) * 0.2 + during(this.t % 5.1, 3.66, 3.76, 3.78, 3.9) * 0.2);
    q.kick = p.kick;
    q.sit = q.held = q.oh = 0;
    const s = this.sales[0];
    if (!s) return;
    const t = s.t, k = s.lot.on.kind;
    if (k === 'notion') {
      // in both hands, to have a look at; or on the head; or straight in, as thrown
      const got = CATCH[s.v]!, in_ = STOW[s.v]!, wait = during(t, 0.02, 0.18, got, got + 0.12), have = s.v === 0 ? during(t, got - 0.2, got + 0.04, in_ - 0.02, in_ + 0.14) : 0, bonk = s.v === 1 ? during(t, got - 0.03, got + 0.03, got + 0.1, got + 0.26) : 0, stow = during(t, in_ - 0.02, in_ + 0.12, 1, 1.22), pat = during(t, in_ + 0.16, in_ + 0.26, 0.98, 1.2);
      q.r = lerp(lerp(q.r, -2.1, wait), -0.95, have);
      q.l = lerp(lerp(lerp(q.l, s.v === 2 ? 1.1 : 1.9, wait), 0.95, have), 0.1 - pat * 0.55, stow);
      q.nod = lerp(lerp(lerp(q.nod, s.v === 2 ? 0.2 : -0.85, wait), 0.62, have), 0.85, stow);
      q.yaw = lerp(lerp(lerp(q.yaw, 0.12, wait), 0.04, have), -0.24, stow);
      q.head = -bonk * 0.1 + have * Math.sin((t - got) * 14) * 0.03;
      q.hy = bonk * 3;
      q.oh = bonk > 0.3 ? 1 : 0;
      q.land = Math.max(q.land, during(t, in_ + 0.1, in_ + 0.18, in_ + 0.2, in_ + 0.42) * 0.42 + bonk * 0.4 + have * (1 - smoothstep(got, got + 0.16, t)) * 0.24);
      q.tip = p.tip + wait * 3;
    } else if (k === 'slip') {
      const read = during(t, 0.34, 0.48, 1.52, 1.66), sew = during(t, 0.66, 0.76, 1.32, 1.46), pat = during(t, 1.58, 1.76, 1.8, 1.95);
      q.r = lerp(lerp(q.r, -1.9, during(t, 0.05, 0.18, 0.3, 0.44)), -0.9, read);
      q.l = lerp(q.l, 0.9, read) - pat * 0.6;
      q.yaw = lerp(q.yaw, 0.05 + sew * Math.sin(t * 11) * 0.12, read);
      q.nod = lerp(lerp(q.nod, 0.7, read), 0.85, pat);
      q.head = lerp(q.head, 0, read);
      q.held = sew > 0.02 ? 2 : 0;
      q.land = Math.max(q.land, during(t, 1.68, 1.74, 1.76, 1.94) * 0.4);
    } else if (k === 'mushroom') {
      const up = smoothstep(0.3, 0.5, t) * (1 - smoothstep(1.6, 1.78, t)), sat = t > 0.42 && t < 1.68 ? 1 : 0, hop = during(t, 0.26, 0.42, 0.42, 0.56) * 30 + during(t, 1.6, 1.68, 1.68, 1.8) * 18;
      q.sit = sat;
      q.y -= up * 68 + hop - during(t, 0.5, 0.54, 0.56, 0.68) * 8;
      q.r = lerp(lerp(q.r, -0.32, during(t, 0.02, 0.2, 1.98, 2.15)), -1.5, during(t, 0.3, 0.5, 0.58, 0.72));
      q.l = lerp(0.32, 1.5, during(t, 0.3, 0.5, 0.58, 0.72));
      // It tickles. She would rather it were not mentioned.
      const prod = during(t, 0.64, 0.7, 1.36, 1.44);
      q.yaw = lerp(q.yaw, 0.1, up);
      q.nod = lerp(q.nod, 0.5, prod);
      q.head = prod * Math.sin((t - 0.66) * 37) * 0.07;
      q.oh = prod > 0.4 && Math.sin((t - 0.66) * 18.5) > 0 ? 1 : 0;
      q.l += prod * 0.5;
      q.r -= prod * 0.5;
      q.land = Math.max(during(t, 0.5, 0.54, 0.56, 0.72) * 0.55, during(t, 1.74, 1.8, 1.82, 2.1) * 0.8);
      const pat = during(t, 1.84, 1.92, 2.05, 2.15);
      q.nod = lerp(q.nod, 0.9, pat);
      q.l -= pat * 0.75;
      q.r += pat * 0.75;
    } else if (k === 'swatches') {
      const out = during(t, 0.2, 0.38, 1.5, 1.7);
      q.l = lerp(q.l, 1.42, out);
      q.r = lerp(q.r, -1.42, out);
      q.head = lerp(q.head, 0, out) + during(t, 0.54, 0.62, 0.72, 0.8) * 0.14 - during(t, 0.83, 0.91, 1.0, 1.08) * 0.14;
      q.yaw = lerp(q.yaw, 0, out);
      q.nod = lerp(q.nod, 0.8, out);
      q.tip = p.tip + during(t, 1.08, 1.16, 1.2, 1.34) * 2.4;
    } else {
      const out = during(t, 0.16, 0.36, 1.44, 1.66);
      q.held = out;
      q.r = lerp(q.r, -1.42, out);
      q.yaw = lerp(q.yaw, 0.42, out);
      q.nod = lerp(q.nod, 0.1, out);
      q.head = lerp(q.head, 0.1, out);
      q.lean = lerp(q.lean, 0.02 + Math.sin(t * 24) * 0.006, out);
    }
  }

  // ------------------------------------------------------------------ drawing

  /** From the parasol's own space to ours, however far open it is. */
  private brolly(x: number, y: number): [number, number] {
    const c = Math.cos(CROWN.rot), n = Math.sin(CROWN.rot), k = this.open.x;
    x *= lerp(0.12, 1, k);
    y *= lerp(1.42, 1, k);
    return [CROWN.x + x * c - y * n, CROWN.y + x * n + y * c];
  }
  /** Soft shade, `rx` by `ry` to where it is nearly gone. */
  private shade(b: Batch, x: number, y: number, rx: number, ry: number, a: number): void {
    b.shadow('stall/soft', x, y, { sx: rx / 9, sy: ry / 9 }, a, 2.7);
  }
  /** Where the lamp hangs, and how far it is swinging. */
  private hook(): [number, number, number] {
    const q = rim(HOOK), [x, y] = this.brolly(q[0] + 2, q[1] + 4);
    return [x, y, Math.sin(this.t * 1.1) * 0.035 + this.wind * 0.04 - this.open.v * 0.05 + this.pride().out * Math.sin((this.m.glad - 0.4) * 17) * 0.09];
  }

  protected paint(b: Batch, rb: Ribbons, cv: CamVec): void {
    const t = this.t, k = this.open.x, bx = lerp(0.12, 1, k), by = lerp(1.42, 1, k), rot = CROWN.rot + this.wind * 0.006, lamp = clamp01(this.lit.x);
    this.ground.live(b, t, this.t > 1.6 ? 1 : 0, this.jolt(0) / 6);
    this.shade(b, MID + 40, EARTH, 300, 36, 0.62);
    this.shade(b, MID + 16, EARTH - 8, 190, 20, 0.4);
    for (const s of [-1, 1]) b.draw('stall/trestle', MID + s * 128 + 8, LIP + 38, { sx: 0.86 * s, sy: 0.82, r: 0.5, g: 0.46, b: 0.56 });
    b.draw('stall/crook', MID + 40, LIP + 63, { r: 0.8, g: 0.76, b: 0.76 });
    for (const s of [-1, 1]) b.draw('stall/trestle', MID + s * 148, LIP + 42, { sx: s, sy: 1 });
    b.draw('stall/under', CROWN.x, CROWN.y, { rot, sx: bx, sy: by, glow: 0.2 * lamp });
    b.draw('stall/pole', CROWN.x + 9, CROWN.y + 134, { rot: CROWN.rot });
    const lid = this.lid.x, packed = this.sunk > 5;
    b.draw('stall/lid', MID, LIP - CASE.deep + 4, { sy: lid });
    if (lid > 0.8) {
      this.shade(b, MID, LIP - CASE.deep + 4 - CASE.lid + 16, 208, 15, 0.42 * clamp01(k));
      b.shadow('stall/him.body', HIM.x + this.m.aside.x + 26, HIM.y + 10 + this.sunk, { sx: HIM.s * 1.02, sy: HIM.s }, 0.44, 3.2);
      this.nobody(b);
    }
    if (packed) this.him(b);
    b.draw('stall/tray', MID, LIP);
    b.draw('stall/handle', MID, LIP + 34, { rot: this.wind * 0.02 });
    for (const s of [-1, 1]) b.draw('stall/latch', MID + s * 178, LIP + 14);
    if (!packed) this.him(b);
    this.till(b);
    let held: Lot | null = null;
    for (const l of this.lots) if (l.up.x > 0.5) held = l;
      else this.lot(b, l);
    if (held) this.lot(b, held);
    b.draw('stall/dome', CROWN.x, CROWN.y, { rot, sx: bx, sy: by, glow: 0.34 * lamp, r: 0.72, g: 0.7, b: 0.82 });
    this.valance(b, bx, by, rot, lamp);
    this.lantern(b, lamp);
    // the steps, and whoever is on them
    this.shade(b, HER.x - 34, STEP1 + 28, 96, 18, 0.7);
    b.draw('stall/step', HER.x - 14, STEP1, { sx: 1.1, rot: 0.035, r: 0.74, g: 0.7, b: 0.72 });
    this.shade(b, HER.x - 20, STEP + 27, 62, 7, 0.6);
    b.draw('stall/step', HER.x - 6, STEP, { sx: 1.02, rot: -0.012 });
    const h = STEP + 3 - this.q.y - 58;
    this.shade(b, this.q.x - 8, this.own.on ? STEP + 2 : NEAR_EARTH + 2, 46 - Math.min(20, h * 0.2), 10, 0.6);
    this.behind(b);
    this.her(b);
    this.fetched(b, rb, cv);
    for (const f of this.bits) b.draw(f.home ? 'stall/stuffing' : 'stall/lint', f.x, f.y, { rot: f.t * 3 + f.x, sx: f.s * (1 - 0.4 * f.t / f.life), a: 1 - smoothstep(0.7, 1, f.t / f.life) });
    this.moth(b);
    const r = this.app.r, foot = r.width < r.height ? 0 : this.cam.y + r.viewH / 2 / this.cam.zoom;
    for (const [name, x, y, z, sway, low] of this.ground.near) this.near(b, name, x, low ? Math.max(y, foot + y - 290) : y, z, (Math.sin(t * 0.8 + x) * 0.02 + this.wind * 0.03) * sway);
  }
  /** Out of focus: nearer than we are looking. */
  private near(b: Batch, name: string, x: number, y: number, s: number, rot: number): void {
    const c = Math.cos(rot), n = Math.sin(rot), k = Math.abs(s);
    b.put(b.atlas.get(`stall/${name}`), x, y, c * s, n * s, -n * k, c * k, NEAR, 0, 2.6);
  }
  /** "There's nobody there, madam, and he's not to be disturbed." */
  private nobody(b: Batch): void {
    const k = clamp(this.peep.x, 0, 1.2);
    b.draw('stall/duck', HIM.x + 58 + k * 26 + this.m.aside.x, LIP - 82 - k * 8, { rot: -0.5 + k * 0.16 + Math.sin(this.t * 0.9) * 0.03, sx: 1.05 });
  }

  private valance(b: Batch, bx: number, by: number, rot: number, lamp: number): void {
    const t = this.t, puffed = this.pride().out;
    FLAPS.forEach(([mx, my, dx, dy, tall, near], i) => {
      const [x, y] = this.brolly(mx, my), w = Math.hypot(dx * bx, dy * by), slope = Math.atan2(dy * by, dx * bx), k = lerp(0.62, 1, near);
      const flutter = Math.sin(t * 1.5 - i * 0.55) * 0.035 + this.wind * 0.05 * Math.sin(t * 2.3 + i) - this.open.v * 0.035 * (i / FLAPS.length - 0.5) + puffed * Math.sin(t * 34 - i * 0.9) * 0.1;
      b.draw((i >> 1) % 2 ? 'stall/flapT' : 'stall/flapC', x, y, { rot: slope * 0.72 + rot + flutter, sx: (w / 61) * 1.03, sy: tall * (1 - this.open.v * 0.03), glow: 0.24 * lamp * near, r: k, g: k * 0.98, b: lerp(0.78, 0.94, near) });
    });
  }
  private lantern(b: Batch, lamp: number): void {
    const [lx, ly, a] = this.hook(), t = this.t, fx = lx - Math.sin(a) * 71 * LAMP, fy = ly + Math.cos(a) * 71 * LAMP, flare = Math.max(0, this.lit.x - 1);
    b.draw('stall/lamp', lx, ly, { rot: a, sx: LAMP });
    if (lamp > 0.02) b.draw('stall/flame', fx, fy, { rot: a * 0.4 + noise1(t * 3, 5) * 0.08, sx: LAMP * lamp * (1 + Math.sin(t * 13) * 0.05 + flare), sy: LAMP * lamp * (1 + Math.sin(t * 17 + 1) * 0.07 + flare * 1.6), glow: 1.1 * lamp });
    b.draw('stall/glass', lx, ly, { rot: a, sx: LAMP, glow: 0.1 * lamp });
  }

  private till(b: Batch): void {
    const { x } = TILL, y = TILL.y - this.jolt(TILL.x - HIM.x) * 0.6, j = this.tin.x;
    if (this.lid.x < 0.5) return;
    this.shade(b, x + 9, y + 2, 36, 11, 0.6);
    b.draw('stall/tillBack', x, y, { rot: j * 0.05, sy: 1 - j * 0.12, sx: 1 + j * 0.06 });
    HEAP.forEach(([hx, hy, r], i) => { if (this.taken > i * 2 + 1) b.draw('pick/button1', x + hx + j * hy * 0.05, y + hy - j * 2, { rot: r, sx: 0.84, sy: 0.7 }); });
    for (const c of this.coins) if (c.t > 0.34 && c.t < 0.56) this.coin(b, c);
    b.draw('stall/tillFront', x, y, { rot: j * 0.05, sy: 1 - j * 0.12, sx: 1 + j * 0.06 });
  }
  private coin(b: Batch, c: Coin): void {
    // along the front of her, and up: not across her face
    const k = c.t / 0.44, u = Math.min(1, k), x = lerp(this.q.x - 12, TILL.x, 1 - (1 - u) ** 2), y = lerp(this.q.y + 18, TILL.y - 24, u * u) - Math.sin(u ** 1.5 * Math.PI) * c.h + Math.max(0, k - 1) * 60;
    b.draw('pick/button1', x, y, { rot: c.spin * c.t, sx: 1, sy: 0.55 + 0.45 * Math.abs(Math.cos(c.t * 14)), glow: 0.12 });
  }

  /** Where the i-th lodger lives, as things stand. */
  private home(i: number): [number, number, number] {
    const [, x, y, a] = GUESTS[i % GUESTS.length]!, sy = this.breath(), l = this.roll, c = Math.cos(l), n = Math.sin(l), lx = x * HIM.s, ly = (30 + (y - 30) * sy) * HIM.s;
    return [HIM.x + this.m.aside.x + lx * c - ly * n, HIM.y + this.sunk + lx * n + ly * c, a + l];
  }
  /** He does not step aside, having nothing to do it with. */
  private get roll(): number {
    return this.m.lean + this.m.aside.x * 0.0042;
  }
  /** How much of him is still in the suitcase. */
  private get sunk(): number {
    return (1 - this.rise.x) * 80;
  }
  /** How tall he is just now. */
  private breath(): number {
    const { up, out } = this.pride();
    // (He packs flat. It is a gift.)
    return (1 - Math.sin(this.t * 1.6) * 0.013 + up * 0.06 - out * 0.05) * lerp(0.4, 1, this.rise.x);
  }
  /** Mr. Pomfret goes through something. It starts when there is money in the tin. */
  private pride(): { up: number; out: number } {
    const g = this.m.glad;
    return { up: during(g, 0, 0.24, 0.3, 0.46), out: g > 0.4 && g < 2 ? Math.exp(-(g - 0.4) * 4.2) : 0 };
  }

  /** When he goes through something, so does everything he is standing on. How far off the counter a thing `d` away from him has been bounced. */
  private jolt(d: number): number {
    const g = this.m.glad - 0.42 - Math.abs(d) * 0.0005, k = this.app.settings.calm ? 0.35 : 1;
    return g > 0 && g < 0.42 ? (g < 0.2 ? Math.sin((g / 0.2) * Math.PI) * 6 : Math.sin(((g - 0.2) / 0.22) * Math.PI) * 1.8) * k : 0;
  }
  /** Where a thing is, and how large, while it is still for sale: on the counter, or however far off it its pin has got it. */
  private shown(l: Lot): [number, number, number] {
    const z = Math.max(0, l.out.x), u = l.up.x, k = smoothstep(0.08, 1, u) + Math.max(0, u - 1) * 1.4, s = l.s * (1 + clamp01(u) * 0.3) * z;
    return [l.x - k * 22, LIP - 10 - l.foot * s - k * 42 - Math.sin(clamp01(z) * Math.PI) * 26 - this.jolt(l.x - HIM.x), s];
  }
  private lot(b: Batch, l: Lot): void {
    const i = this.lots.indexOf(l), base = LIP - 10, z = Math.max(0, l.out.x), u = l.up.x;
    if (z < 0.02) return;
    if (!l.gone) this.shade(b, l.x + 9, base, (31 - clamp01(u) * 6) * z, 11, 0.62 - clamp01(u) * 0.2);
    this.porter(b, i, l.x - smoothstep(0.08, 1, u) * 22, base - 2, l.pin);
    if (!l.gone) { const [x, y, s] = this.shown(l); this.goodsAt(b, l, x, y, s, l.tilt * 0.6 + Math.sin(this.t * 2.2) * 0.04 * clamp01(u) + this.jolt(l.x - HIM.x) * 0.012 * (i & 1 ? 1 : -1), clamp01(u)); }
    // the ticket, and the other side of the ticket
    const f = Math.cos(Math.PI * smoothstep(0, 1, l.turned)), jig = l.gone && this.at === i ? Math.sin(this.looked.t * 26) * 0.09 * Math.exp(-this.looked.t * 4) : 0;
    b.draw(f > 0 ? l.ticket : 'stall/sold', l.x, LIP + 17 - clamp01(u) * 2, { rot: l.tilt + Math.sin(this.t * 1.3 + i) * 0.02 + jig, sx: Math.max(0.06, Math.abs(f)) * (1 + clamp01(u) * 0.2), sy: (1 + clamp01(u) * 0.2) * z });
  }
  /** A pin, between his head and the foot of whatever it is he is holding up. */
  private porter(b: Batch, i: number, x: number, y: number, u: number): void {
    if (u <= 0) return;
    const [hx, hy, ha] = this.home(i), k = smoothstep(0, 1, u), hop = Math.sin(k * Math.PI);
    b.draw(`stall/him.pin-${GUESTS[i % GUESTS.length]![0]}`, lerp(hx, x, k), lerp(hy, y, k) - hop * 34, { rot: lerp(ha, 0, k) + hop * 0.5 * (x > hx ? 1 : -1), sx: lerp(HIM.s, 1.3, k) });
  }
  /** One of the things for sale, wherever it has got to. `u`: how much of it is being shown. */
  private goodsAt(b: Batch, l: Lot, x: number, y: number, s: number, rot: number, u: number, a = 1): void {
    if (l.on.kind === 'swatches') {
      const c = Math.cos(rot), n = Math.sin(rot);
      CLOTHS.forEach((f, j) => {
        const r = rot + (j - 2.5) * lerp(0.2, 0.4, u) - 0.1, d = 29 * s;
        b.draw(`stall/cloth.${f}`, x + Math.sin(r) * d, y - Math.cos(r) * d, { rot: r, sx: s * 0.9, a });
      });
      b.draw(l.name, x - n * 3 * s, y - c * 3 * s, { rot, sx: s, a });
      return;
    }
    b.draw(l.name, x, y, { rot, sx: s, a });
  }

  private him(b: Batch): void {
    const t = this.t, m = this.m, P = 'stall/him.', br = Math.sin(t * 1.6), { up, out } = this.pride(), shake = out * Math.sin((m.glad - 0.4) * 42), hat = Math.max(m.hat.x, m.kind === 1 ? during(m.glad, 0.5, 0.7, 1.1, 1.4) * 0.7 : 0);
    const g = this.rig.at(b, HIM.x + m.aside.x, HIM.y + this.sunk, HIM.s, 1, this.roll, {}), sy = this.breath(), sx = 1 + br * 0.011 + up * 0.03 + out * 0.05, Y = (y: number): number => 30 + (y - 30) * sy;
    const say = m.talk > 0 && m.talk < 0.62 ? Math.abs(Math.sin(m.talk * 21)) * (1 - m.talk / 0.62) : 0;
    if (this.sunk < 4) this.shade(b, HIM.x + m.aside.x + 14, HIM.y + 30 * HIM.s - 3, 104, 17, 0.7);
    const fl = -0.86 + shake * 0.09, fx0 = -44 * sx, fy0 = Y(-32);
    g.part(`${P}pin-flag`, fx0, fy0, fl);
    // "I don't sleep, madam. I *close*."
    const shut = Math.cos(Math.PI * smoothstep(0, 1, this.shutting));
    g.part(shut > 0 ? 'stall/open' : 'stall/closed', fx0 + Math.sin(fl) * 36, fy0 - Math.cos(fl) * 36, Math.sin(t * 1.9) * 0.05 + shake * 0.3 + this.wind * 0.05 - this.roll + Math.sin(this.shutting * Math.PI) * 0.2, Math.max(0.06, Math.abs(shut)), 1);
    GUESTS.forEach(([n, x, y, a], i) => {
      if ((this.lots[i]?.pin ?? 0) > 0 || i === this.darner) return;
      // One of the lodgers is always getting up for something. When there has been a sale, all of them do, along the row.
      const own = Math.floor(t / 4.3) % GUESTS.length === i ? (t / 4.3 - Math.floor(t / 4.3)) * 4.3 : 9, cheer = m.glad - 0.42 - i * 0.05;
      const hop = (own < 1.1 ? Math.sin((own / 1.1) * Math.PI) * 6 : 0) + (cheer > 0 && cheer < 0.3 ? Math.sin((cheer / 0.3) * Math.PI) * 13 : 0), r = a + Math.sin(t * 1.6 + i * 1.9) * 0.022 + shake * 0.09 * (i & 1 ? 1 : -1);
      g.part(`${P}pin-${n}`, x * sx + Math.sin(r) * hop, Y(y) - Math.cos(r) * hop, r);
    });
    g.part(`${P}body`, 0, 30 * (1 - sy), 0, sx, sy);
    const ex = m.x * 11 * (1 - 0.12 * Math.abs(m.x)), ey = m.y * 3.6 - up * 3 + hat * 2.4;
    g.part(`${P}fob`, 1 + ex * 0.3, Y(6) + up * 2 - out * 2, shake * 0.03, 1 + out * 0.03, 1 + up * 0.1);
    if (this.rise.x > 0.6) g.part(`${P}emery`, 28 + ex * 0.3, Y(4.5), Math.sin(t * 2.1) * 0.13 + shake * 0.5 - this.roll);
    const b0 = Math.max(blink(t), hat > 0.4 ? smoothstep(0.4, 0.9, hat) : 0);
    g.part(`${P}eyes`, ex, Y(-26) + ey, 0, 1 - Math.abs(m.x) * 0.05, 1);
    for (const s of [-1, 1]) {
      const side = ex + s * 14.5 * (1 - Math.abs(m.x) * 0.05);
      g.part(`${P}lid`, side, Y(-27.4) + ey, s * -0.08, 1, lerp((s > 0 ? 0.62 : 0.92) - m.brow * 0.45 - up * 0.3, 1, b0));
      if (b0 > 0.02) g.part(`${P}lid`, side, Y(-27.4) + ey, 0, 1, -b0);
      g.part(`${P}tache`, ex * 1.2 + s * 0.6, Y(-12.5) + ey * 1.1 - out * 1.5 - during(m.glad, 0.5, 0.8, 1.3, 1.9) * 1.4 - say * 1.6, s * (Math.sin(t * 1.6 + 0.6) * 0.02 - up * 0.1 + shake * 0.24 - during(m.glad, 0.5, 0.8, 1.6, 2.2) * 0.16 - say * 0.13), s, 1);
    }
    g.part(`${P}calyx`, ex * -0.2 + 0.5 + hat * 5, Y(-55) - hat * 15, shake * 0.05 + br * 0.008 + hat * 0.3, sx, 1);
    for (const s of [-1, 1]) g.part(`${P}brow`, ex * 1.06 + s * 15.5, Y(s > 0 ? -39.5 : -36.4) + ey - up * 3 - m.brow * (s > 0 ? 4 : 2) + shake * 1.4 - say * 1.2, s * -0.1 + (s > 0 ? -0.1 : 0.04), s, 1);
    if (m.kind === 2 && m.glad > 0.5 && m.glad < 1) this.app.r.glow(Glow.Glint, HIM.x + m.aside.x + (ex + 21) * HIM.s, HIM.y + (Y(-33) + ey) * HIM.s, 17, 17, m.glad * 3, 0xffe9b8, Math.sin(((m.glad - 0.5) / 0.5) * Math.PI) * 0.9 * this.app.settings.flash);
  }

  private her(b: Batch): void {
    const q = this.q, S = 'dollL', t = this.t, g = this.rig.at(b, q.x, q.y, HER.s, q.flip, q.lean, {}), fat = this.fat.x, w = Math.sin(q.yaw);
    const breathe = Math.sin(t * 2.6) * (1 - q.run), step = Math.sin(q.walk * 0.092), bob = Math.abs(Math.cos(q.walk * 0.092)) * 3.2 * q.run + breathe * 0.6 + q.tip, sq = 1 + 0.34 * q.land, sy = 1 / sq, down = q.sit * 9;
    const wide = 10 + fat * 4.4, lift = (n: number): number => Math.max(0, n) * 4 * q.run;
    if (q.sit < 0.5) for (const s of [-1, 1]) g.part(`${S}/leg`, s * (4.6 + fat) + w * 0.6, 12 - lift(s < 0 ? step : -step) - q.tip, s * -step * 0.75 * q.run + (s < 0 ? q.kick * (0.72 + Math.sin(t * 5) * 0.07) : 0), 1, sy * (1 + q.tip * 0.075));
    // the arm on the far side of her, the needle, the coat, and the other arm
    g.part(`${S}/arm`, wide - w * 1.4, -5 - bob + down, q.r + step * 0.7 * q.run);
    const h = Math.min(1, q.held), na = lerp(-2.2, UPRIGHT, h) + step * 0.1 * q.run, nx = lerp(-10 - q.sit * 9, 17, h), ny = lerp(2 - bob + q.sit * 15, -4, h), ra = lerp(na, -0.12, q.sit);
    if (q.held < 2) g.part(`${S}/needle`, nx, ny, ra);
    if (this.coil && q.held < 2) g.part(this.coil, nx + Math.cos(ra) * 7, ny + Math.sin(ra) * 7, ra);
    g.part(`${S}/body`, w * 0.8, 4 - bob + down, step * 0.04 * q.run, sq * (1 + breathe * 0.012 + fat * 0.46) * (1 - Math.abs(w) * 0.08), sy * (1 - breathe * 0.012 + fat * 0.07));
    if (this.darned) g.part('stall/darn', -7.4 - fat * 2.6 + w * 0.8, 6 - bob + down, 0.12, 1, 1);
    g.part(`${S}/arm`, -wide - w * 0.8, -5 - bob + down, q.l + step * 0.7 * q.run);
    if (q.sit >= 0.5) for (const s of [-1, 1]) g.part(`${S}/leg`, s * (6 + fat), 19, s * -0.42, 1, 0.86);
    const hy = -19 * sy - bob * 1.25 + down + q.hy, hr = q.head + step * 0.05 * q.run, hx = q.hx + w * 1.2;
    g.part(`${S}/knot`, hx - w * 2.6 + Math.sin(hr) * 15 - step * 0.8 * q.run, hy - Math.cos(hr) * 15 + q.nod * 0.8, hr * 1.5 - w * 0.12 + step * 0.16 * q.run + breathe * 0.03 - q.land * 0.1);
    this.visage(g, hx, hy, hr, sq * (1 + fat * 0.05), sy, q.yaw, q.nod, q.oh > 0);
  }
  /** Her head about (x, y), turned by `yaw` to our right and tipped down by `nod`. Everything on the front of it rides on a ball. */
  private visage(g: Rig, x: number, y: number, r: number, sx: number, sy: number, yaw: number, nod: number, oh: boolean): void {
    const c = Math.cos(r), n = Math.sin(r), w = Math.sin(yaw);
    const at = (name: string, px: number, py: number, a: number, kx: number, ky: number): void => g.part(`stall/her.${name}`, x + px * sx * c - py * sy * n, y + px * sx * n + py * sy * c, r + a, kx * sx, ky * sy);
    at('hair', w * -2.4, nod * -1.2, 0, 1, 1);
    at('face', w * 2, nod * 1, 0, 1 - 0.05 * w * w, 1);
    for (const [name, fx, fy] of FEATURES) {
      const a = Math.asin(fx / 17.4), k = Math.cos(a + yaw) / Math.cos(a);
      if (k > 0.12) at(oh && name === 'mouth' ? 'oh' : name, Math.sin(a + yaw) * 17.4, fy + nod * 4.4, 0, Math.min(1.15, k), 1 - 0.07 * Math.abs(nod));
    }
    const rx = 1 + w * 4.4, ry = -18 + nod * 1.6;
    // whichever side she has turned toward us is all hair
    const side = yaw > 0 ? 0 : 1, [ax, ay] = LOCKS[side]!, vx = ax + w * -1.4 - rx, vy = ay + 3 - ry, k0 = Math.hypot(vx, vy) / Math.hypot(ax - 1, ay + 18);
    if (Math.abs(yaw) > 0.03) at(LOCK_NAMES[side]!, rx, ry, Math.atan2(vy, vx) - Math.atan2(ay + 18, ax - 1), k0, k0);
    LOCKS.forEach(([lx, ly], i) => {
      const a = Math.asin(lx / 19) + yaw, ux = Math.sin(a) * 19 - rx, uy = ly + nod * 3.4 - ry, k = clamp(Math.hypot(ux, uy) / Math.hypot(lx - 1, ly + 18), 0.6, 1.4);
      at(LOCK_NAMES[i]!, rx, ry, Math.atan2(uy, ux) - Math.atan2(ly + 18, lx - 1), k, k);
    });
  }

  /** Where a thing waits, in the air, while she finishes with the one before. */
  private waiting(s: Sale): [number, number] {
    const k = smoothstep(0.06, HOVER, s.t), l = s.lot, off = 1 - k;
    return [l.x - 40 * k + s.dx * off, LIP - 10 - l.foot * l.s - k * 74 + s.dy * off + Math.sin(this.t * 5) * 3 * k];
  }
  /** Its way over to her, once she is ready for it. */
  private way(s: Sale, t: number): [number, number] {
    const l = s.lot, q = this.q, H = HER.s, kind = l.on.kind, x0 = l.x, y0 = LIP - 10 - l.foot * l.s + during(t, 0, 0.06, 0.06, 0.12) * 5, go = 1 - smoothstep(s.t0, s.t0 + 0.26, t), ox = s.dx * go, oy = s.dy * go;
    if (kind === 'notion') {
      // into the pocket she can get at (the other one is sewn shut), by way of her hands, or of the top of her head, or directly
      const got = CATCH[s.v]!, in_ = STOW[s.v]!, a = smoothstep(0.06, got, t), j = clamp01((t - in_) / 0.2), px = q.x - 6.6 * H, py = q.y - 1.2 * H, into = smoothstep(0.55, 1, j) * 12;
      if (s.v === 2) return [lerp(x0, px, a) + ox, lerp(y0, py, a) - Math.sin(a * Math.PI) * 96 + smoothstep(got - 0.04, got + 0.08, t) * 12 + oy];
      const hx = q.x + (s.v ? 5 : 2), hy = s.v ? q.y - 47 * H + q.land * 16 : q.y + 6 * H;
      return [lerp(lerp(x0, hx, a), px, j) + ox, lerp(lerp(y0, hy, a), py, j * j) - Math.sin(a * Math.PI) * (s.v ? 62 : 104) - Math.sin(j * Math.PI) * (s.v ? 26 : 12) + into + oy];
    }
    if (kind === 'slip') {
      const k = smoothstep(0.06, 0.38, t), into = smoothstep(1.62, 1.76, t);
      return [lerp(lerp(x0, q.x + 4, k), q.x - 6.6 * H, into) + ox, lerp(y0, q.y + 16 * H, k) - Math.sin(k * Math.PI) * 70 - into * 34 + oy];
    }
    if (kind === 'mushroom') {
      const k = smoothstep(0.04, 0.5, t), off = smoothstep(1.74, 2.12, t);
      return [lerp(x0, HER.x + 2, k) - off * 104 + ox, lerp(LIP - 12, STEP + 6, k) - Math.sin(k * Math.PI) * 92 + off * off * 50 - Math.sin(off * Math.PI) * 22 + oy];
    }
    if (kind === 'swatches') {
      const k = smoothstep(0.06, 0.42, t), go2 = smoothstep(1.5, 1.86, t);
      return [lerp(lerp(x0, q.x + 118, k), HIM.x - 20, go2) + ox, lerp(lerp(y0, q.y - 84, k), HIM.y + 30, go2) - Math.sin(k * Math.PI) * 60 - Math.sin(go2 * Math.PI) * 60 + oy];
    }
    const k = smoothstep(0.06, 0.38, t), back = smoothstep(1.4, 1.84, t);
    return [lerp(lerp(x0, q.x + 142, k), HIM.x, back) + ox, lerp(lerp(y0, q.y - 78, k), HIM.y + 20, back) - Math.sin(k * Math.PI) * 40 - Math.sin(back * Math.PI) * 50 + Math.sin(t * 30) * 1.6 * during(t, 0.4, 0.5, 1.3, 1.4) + oy];
  }
  /** How large it still is from having been held out. */
  private size(s: Sale): number {
    return s.ds * (1 - smoothstep(s.t0, s.t0 + 0.26, s.t));
  }

  /** What she sits on. */
  private behind(b: Batch): void {
    const s = this.sales[0];
    if (!s || s.lot.on.kind !== 'mushroom') return;
    const t = s.t, l = s.lot, k = smoothstep(0.04, 0.5, t), off = smoothstep(1.74, 2.12, t), [x, y] = this.way(s, t), sq = during(t, 0.5, 0.54, 0.56, 0.7) * 0.16, z = lerp(l.s, 1.55, k) + this.size(s);
    b.draw(l.name, x, y, { rot: (1 - k) * 1.6 * Math.sin(k * 3) - off * 1.9, sx: z * (1 + sq), sy: z * (1 - sq), a: 1 - smoothstep(0.75, 1, off) });
  }

  /** What is on its way to her, or in her hands. */
  private fetched(b: Batch, rb: Ribbons, cv: CamVec): void {
    for (const c of this.coins) if (c.t > 0 && c.t <= 0.34) this.coin(b, c);
    this.sales.forEach((s, i) => {
      const l = s.lot, q = this.q, t = s.t, kind = l.on.kind, big = this.size(s);
      if (i > 0) {
        const [x, y] = this.waiting(s), k = smoothstep(0.06, HOVER, t);
        return this.goodsAt(b, l, x, y, l.s + s.ds * (1 - k), Math.sin(this.t * 3) * 0.08 * k, k);
      }
      const [x, y] = this.way(s, t);
      if (kind === 'notion') {
        const got = CATCH[s.v]!, in_ = STOW[s.v]!, k = smoothstep(0.06, got, t), into = smoothstep(in_ + (s.v === 2 ? 0.06 : 0.1), in_ + 0.22, t), have = s.v === 0 ? during(t, got - 0.05, got + 0.04, in_, in_ + 0.08) : 0;
        if (into < 1) this.goodsAt(b, l, x, y, (lerp(l.s, s.v === 0 ? 2 : 1.7, k) + big) * (1 - into * 0.6), lerp(l.tilt, -6.28 * (s.v === 2 ? 2 : 1), k), 1, 1 - smoothstep(0.7, 1, into));
        if (have > 0.05) for (const sd of [-1, 1]) b.draw('stall/mitt', x + sd * 27, y + 9, { sx: HER.s * sd, sy: HER.s, a: have });
      } else if (kind === 'slip') this.sewing(b, rb, cv, s, x, y, big);
      else if (kind === 'mushroom') this.darning(b, rb, cv, t);
      else if (kind === 'swatches') {
        const k = smoothstep(0.06, 0.42, t), go = smoothstep(1.5, 1.86, t), n0 = this.seed + this.bought;
        for (let n = 0; n < 3; n++) {
          const c = (n === 2 && s.cloth) || CLOTHS[(n0 + n * 2 + (n >> 1)) % 6]!, from = 0.42 + n * 0.29, u = smoothstep(from, from + 0.13, t), last = n === 2, off = last ? smoothstep(1.54, 1.76, t) : smoothstep(from + 0.29, from + 0.52, t);
          if (u <= 0 || off >= 1) continue;
          const slap = during(t, from + 0.12, from + 0.15, from + 0.16, from + 0.26), cx = lerp(x, q.x, u) - off * 64 * (n % 2 ? -1 : 1), cy = lerp(y - 26, q.y + 12, u) + off * (last ? -40 : 84), z = lerp(0.9, 1.62, u);
          b.shadow(`stall/cloth.${c}`, cx + 3, cy + 5, { sx: z }, 0.35 * (1 - off), 2);
          b.draw(`stall/cloth.${c}`, cx, cy, { rot: lerp(0.9, [0.06, -0.05, 0.03][n]!, u) + off * (n % 2 ? 2 : -2), sx: z + slap * 0.16, sy: z - slap * 0.13, a: 1 - smoothstep(0.6, 1, off) });
        }
        if (go < 1) this.goodsAt(b, l, x, y, (lerp(l.s, 1.2, k) + big) * (1 - go * 0.5), lerp(l.tilt, 0.5, k) - go, 1, 1 - smoothstep(0.7, 1, go));
      } else this.winding(b, rb, cv, s, x, y);
    });
  }
  /** What a slip is for: it is pencilled on the paper, and she sews it, and after that it is hers. */
  private sewing(b: Batch, rb: Ribbons, cv: CamVec, s: Sale, x: number, y: number, big: number): void {
    const l = s.lot, t = s.t, k = smoothstep(0.06, 0.38, t), into = smoothstep(1.62, 1.76, t), Z = 1.12, wx = lerp(1 / 3, 1, during(t, 0.36, 0.48, 1.58, 1.66)) * Z, wy = lerp(1 / 2, 1, during(t, 0.5, 0.62, 1.5, 1.6)) * Z, tug = during(t, 1.33, 1.37, 1.38, 1.52), wob = Math.sin(t * 9) * 0.012 - tug * 0.03;
    if (t > 1.76) return;
    if (t < 0.38 || t > 1.62) return this.goodsAt(b, l, x, y, (lerp(l.s, 1.25, k) + big) * (1 - into * 0.6), l.tilt - 6.28 * k * (t < 1 ? 1 : 0), 1, 1 - smoothstep(0.7, 1, into));
    const oy = y - tug * 9, sx = wx * (1 - tug * 0.05), sy = wy * (1 + tug * 0.04), H = HER.s;
    b.shadow(l.more, x + 5, y + 9, { sx: wx, sy: wy, rot: wob }, 0.4, 2.4);
    b.draw(l.more, x, oy, { sx, sy, rot: wob });
    b.draw('stall/mitt', x - 52 * sx, oy + 5, { sx: -H, sy: H });
    const sew = clamp01((t - 0.7) / 0.6), hand = during(t, 0.6, 0.72, 1.4, 1.5), c = threadById(this.app.run?.thread ?? 'cotton');
    if (hand < 0.5) b.draw('stall/mitt', x + 52 * sx, oy + 5, { sx: H, sy: H });
    if (t < 0.62) return;
    // so far, at an even pace, however many pieces it is in
    b.flush(cv);
    let left = sew * s.path.length, ex = s.path[0]![0]!, ey = s.path[0]![1]!;
    for (const [ax, ay, bx, by] of s.path as readonly [number, number, number, number][]) {
      if (left <= 0) break;
      const u = Math.min(1, left);
      left -= 1;
      ex = lerp(ax, bx, u);
      ey = lerp(ay, by, u);
      const p = [x + ax * sx, oy + ay * sy, x + ex * sx, oy + ey * sy];
      rb.strandShadow(p, 2, 3.1, 1.5, 3, 0.35);
      rb.strand(p, 2, 3.1, c.color, 1, c.glow * 0.5);
    }
    if (hand < 0.02) return void rb.flush(cv);
    // the needle, and what it is trailing, which is her own hair unless she has bought something better
    const dip = Math.sin(t * 46) * 5 * during(t, 0.7, 0.76, 1.26, 1.32), a = 2.36 + Math.sin(t * 7) * 0.05, q = 0.86 * H, tipx = lerp(x + 60, x + ex * sx, hand) + (tug > 0 ? tug * 26 : 0), tipy = lerp(oy - 10, oy + ey * sy, hand) - tug * 30, nx = tipx - Math.cos(a) * (39 * q + dip), ny = tipy - Math.sin(a) * (39 * q + dip);
    if (sew > 0 && t < 1.38) {
      const tail = [nx - Math.cos(a) * 10 * q, ny - Math.sin(a) * 10 * q, nx + 26, ny - 12, nx + 22, ny + 26, x + ex * sx + 22, oy + ey * sy + 8, x + ex * sx, oy + ey * sy], pts: number[] = [];
      for (let i = 0; i <= 16; i++) { const u = i / 16, w = 1 - u, f = [w ** 4, 4 * w ** 3 * u, 6 * w * w * u * u, 4 * w * u ** 3, u ** 4]; pts.push(f.reduce((m, v, j) => m + v * tail[j * 2]!, 0), f.reduce((m, v, j) => m + v * tail[j * 2 + 1]!, 0)); }
      rb.strandShadow(pts, 17, 1.8, 3, 6, 0.3);
      rb.strand(pts, 17, 1.8, c.color, 1 - smoothstep(1.33, 1.38, t), c.glow * 0.5);
    }
    rb.flush(cv);
    b.shadow('dollL/needle', nx + 5, ny + 9, { rot: a, sx: q }, 0.35 * hand, 2);
    b.draw('dollL/needle', nx, ny, { rot: a, sx: q, a: hand });
    b.draw('stall/mitt', nx + 4, ny + 2, { sx: H, sy: H, rot: 0.3, a: hand });
  }
  /** One of the lodgers, and a length of wool. */
  private darning(b: Batch, rb: Ribbons, cv: CamVec, t: number): void {
    const on = during(t, 0.52, 0.66, 1.46, 1.62), who = this.darner;
    if (who < 0) return;
    const q = this.q, a = (t - 0.66) * 18.5, cx = q.x - 12, cy = q.y + 30, [hx, hy, ha] = this.home(who), near = on ** 4, go = (w: number): [number, number] => [lerp(hx, cx + Math.cos(w) * 36, on), lerp(hy, cy + Math.sin(w) * 15, on)], [x, y] = go(a), pts: number[] = [];
    for (let n = 0; n <= 14; n++) { const u = n / 14, [px, py] = go(a - u * 3.4); pts.push(lerp(px, lerp(px + 26, cx, near), u * u), lerp(py, lerp(py + 20, cy, near), u * u) + Math.sin(u * Math.PI) * 9); }
    b.flush(cv);
    rb.strandShadow(pts, 15, 2.1, 3, 6, 0.3);
    rb.strand(pts, 15, 2.1, 0xe6cf98);
    rb.flush(cv);
    b.draw(`stall/him.pin-${GUESTS[who]![0]}`, x - Math.cos(a) * 4 * on, y - 2 * on, { rot: lerp(ha, 1.42 + Math.cos(a) * 0.3, on), sx: HIM.s * lerp(1, 1.1, on) });
  }
  /** Off the reel and on to the needle. */
  private winding(b: Batch, rb: Ribbons, cv: CamVec, s: Sale, rx: number, ry: number): void {
    const l = s.lot, q = this.q, t = s.t, k = smoothstep(0.06, 0.38, t), go = smoothstep(1.4, 1.84, t), run = smoothstep(0.4, 1.36, t), { color: c, glow } = threadById(l.on.id ?? 'cotton');
    if (go < 1) this.goodsAt(b, l, rx, ry, (lerp(l.s, 1.4, k) + this.size(s)) * (1 - go * 0.4), lerp(l.tilt, -0.5, k) + Math.sin(t * 34) * 0.05 * during(t, 0.4, 0.5, 1.3, 1.4), 1, 1 - smoothstep(0.6, 1, go));
    if (t < 0.3 || t > 1.42) return;
    // the needle is held up; the coil grows along it
    const a = UPRIGHT + q.lean, gx = q.x + 17 * HER.s, gy = q.y - 4 * HER.s, along = (d: number): [number, number] => [gx + Math.cos(a) * d * HER.s, gy + Math.sin(a) * d * HER.s], turn = t * 40, [ex, ey] = along(7 + run * 16), ox = -Math.sin(a), oy = Math.cos(a);
    b.flush(cv);
    for (let i = 0, n = Math.floor(run * 11); i < n; i++) {
      const [x, y] = along(7 + i * 1.5);
      rb.strand([x - ox * 9 - 1, y - oy * 9, x + ox * 9 + 1, y + oy * 9], 2, 2.2, c, 1, 0.02);
    }
    const reach = smoothstep(0.3, 0.42, t), pts: number[] = [];
    for (let i = 0; i <= 14; i++) {
      const u = (i / 14) * reach, loop = smoothstep(0.7, 1, u) * Math.sin(turn) * 12;
      pts.push(lerp(rx - 14, ex, u) + loop * ox, lerp(ry - 14, ey, u) + Math.sin(u * Math.PI) * 20 + loop * oy);
    }
    rb.strandShadow(pts, 15, 2.1, 5, 8, 0.3);
    rb.strand(pts, 15, 2.1, c, 1, glow * 0.5);
    rb.flush(cv);
  }

  /** Not one of the ones that get blamed. */
  private flutterer(): [number, number] {
    const [lx, ly] = this.hook(), t = this.t + this.seed % 97;
    return [lx + Math.cos(t * 0.83) * 50 + Math.sin(t * 2.1) * 15, ly + 50 + Math.sin(t * 1.27) * 38 + Math.cos(t * 2.9) * 8];
  }
  private moth(b: Batch): void {
    if (this.lit.x < 0.5) return;
    const t = this.t, [x, y] = this.flutterer(), f = Math.abs(Math.sin(t * 19));
    const r = Math.sin(t * 1.9) * 0.35;
    for (const s of [-1, 1]) b.draw('stall/mothWing', x + s, y, { rot: r, sx: s * (0.25 + 0.65 * f), sy: 0.9, glow: 0.1 });
    b.draw('stall/mothBody', x, y, { rot: r, sx: 0.9 });
  }

  protected lamps(): void {
    const r = this.app.r, [lx, ly] = this.hook(), k = this.lit.x * (1 + Math.sin(this.t * 11) * 0.015 + noise1(this.t * 5, 2) * 0.03), fy = ly + 71 * LAMP;
    if (k > 0.01) {
      // one lamp, and it does not reach the end of the counter
      r.light(lx, fy + 20, 88, 440, 0xffb668, 1.95 * k);
      // it comes through the cloth, where it is nearest
      r.light(lx + 14, ly - 34, 46, 200, 0xffa848, 1.5 * k);
      r.light(MID + 60, 30, 190, 330, 0xffc992, 0.62 * k);
      // what falls on the ground, and on whoever is standing there
      r.light(-150, 236, 66, 260, 0xffb668, 0.8 * k);
      // (it lies along the ground, which is nearly edge on to us)
      for (let i = 0; i < 5; i++) r.light(-216 + i * 62, 254 - i * 3, 34, 104 - Math.abs(i - 1.6) * 9, 0xffb25c, (1.15 - Math.abs(i - 1.6) * 0.27) * k);
      r.light(-134, 92, 74, 134, 0xffd2a0, 0.95 * k);
      r.glow(Glow.Disc, lx, fy, 150, 150, 0, 0xffa850, 0.2 * Math.min(1.3, k));
      r.glow(Glow.Disc, lx + 60, fy + 10, 360, 240, 0, 0xffa24e, 0.05 * k);
      // and whatever is in the air, which is mostly him
      const t = this.t;
      for (let i = 0; i < 10; i++) r.glow(Glow.Disc, lx + 16 + Math.cos(i * 2.4 + t * (0.13 + i * 0.012)) * (28 + i * 15), fy + Math.sin(i * 1.7 + t * (0.17 + i * 0.01)) * (20 + i * 9), 2.4, 2.4, 0, 0xffd9a0, (0.2 + 0.2 * Math.sin(t * 1.3 + i * 2)) * Math.min(1, k));
    }
    // whatever is being held out
    for (const l of this.lots) if (l.up.x > 0.2 && !l.gone) r.light(l.x - 34, LIP - 76, 60, 110, 0xffe2b4, 0.16 * clamp01(l.up.x) * clamp01(this.lit.x));
    // and a little night on the other side of her
    const q = this.q;
    r.light(q.x - 58, q.y - 50, 15, 84, this.ground.rim, 1.5);
    r.light(q.x - 44, q.y + 8, 13, 66, this.ground.rim, 1.2);
    r.light(330, -330, 40, 420, this.ground.rim, 0.5);
    this.ground.lights?.(r, this.t);
  }
}

/** 1 for a moment, now and then: quick to shut, a little slower to open. */
const blink = (t: number): number => {
  const k = Math.floor(t / 3.7), d = t - k * 3.7 - 0.4 - hash1(k * 31) * 2.6;
  return d < 0 || d > 0.2 ? 0 : d < 0.06 ? d / 0.06 : d < 0.1 ? 1 : 1 - (d - 0.1) / 0.1;
};
