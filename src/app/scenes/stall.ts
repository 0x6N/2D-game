// Mr. Pomfret's stall, wherever it has got to tonight.
import type { App } from '../app.ts';
import type { Batch, DrawOpts } from '../../gfx/batch.ts';
import { Glow } from '../../gfx/renderer.ts';
import type { Beat } from './directed.ts';
import type { BiomeId } from '../../content/biomes/types.ts';
import { PlaceScene } from './place.ts';
import { BROLLY, CASE, goodsOf, priced, rim, slipOf, wound } from '../../art/places/stall.ts';
import { GROUNDS, GROUND_RECT } from '../../art/places/stall_grounds.ts';
import { notionById } from '../../content/notions.ts';
import { threadById } from '../../content/threads.ts';
import { STALL, stallPrice } from '../../run/run.ts';
import { BAND_ORDER } from '../../content/index.ts';
import type { PatternId } from '../../sim/patterns.ts';
import { hash1 } from '../../core/rng.ts';
import { clamp, clamp01, lerp, smoothstep } from '../../core/math.ts';

/** One thing on the counter. `id` is a notion, a pattern or a thread, where there is one. */
export interface Goods {
  kind: 'notion' | 'slip' | 'mushroom' | 'swatches' | 'thread';
  id?: string;
  /** What the ticket says. Left out, it is worked out from the price list. */
  price?: number;
}

// Where things are. The middle of the counter's front edge is (MID, LIP).
const MID = 48, LIP = 150, EARTH = 246, HIM = { x: 58, y: 80, s: 1.55 }, CROWN = { x: 32, y: -254, rot: -0.055 };

/** The lodgers: which pin, where it goes in, how it leans. He has no hands, so they are his hands: one to each thing on the counter. */
const GUESTS: readonly (readonly [name: string, x: number, y: number, lean: number])[] = [
  ['ivory', -26, -49, -0.46], ['sky', -8, -55, -0.12], ['lilac', 13, -55, 0.14], ['jet', 29, -49, 0.42], ['moss', 47, -29, 1],
];

interface Lot {
  on: Goods;
  x: number;
  name: string;
  /** Size, and how far below its middle it stands. */
  s: number;
  foot: number;
  ticket: string;
  tilt: number;
  up: number;
  vup: number;
}

export class StallScene extends PlaceScene {
  private readonly lots: Lot[];

  /** `goods`: what is laid out, in the order of the card. `place`: whose part of the quilt he has set up in. */
  constructor(app: App, readonly goods: readonly Goods[], readonly place: BiomeId, readonly seed: number) {
    super(app, { ...GROUNDS[place].mood }, GROUNDS[place].floor, GROUND_RECT, [640, 580], seed);
    const a = app.r.atlas, n = goods.length, x0 = MID - 118, x1 = MID + 168;
    this.lots = goods.map((on, i) => {
      const at = { on, x: lerp(x0, x1, n > 1 ? i / (n - 1) : 0.5), tilt: (hash1(seed + i * 7) - 0.5) * 0.12, up: 0, vup: 0, ticket: priced(a, on.price ?? priceOf(on, place)) };
      if (on.kind === 'notion') return { ...at, name: goodsOf(a, on.id ?? 'salts', notionById(on.id ?? 'salts')!.icon), s: 1.65, foot: 15 };
      if (on.kind === 'slip') return { ...at, name: slipOf(a, (on.id ?? 'cross') as PatternId)[0], s: 1.05, foot: 19 };
      if (on.kind === 'mushroom') return { ...at, name: 'stall/mushroom', s: 0.96, foot: 0 };
      if (on.kind === 'swatches') return { ...at, name: 'stall/swatches', s: 0.92, foot: 6 };
      return { ...at, name: wound(a, on.id ?? 'cotton', threadById(on.id ?? 'cotton').color), s: 1.05, foot: 4 };
    });
    this.pose.x = -212;
    this.pose.y = 184;
    this.pose.scale = 1.85;
    this.pose.set = 'dollL';
  }

  /** From the parasol's own space to ours. */
  private brolly(x: number, y: number): [number, number] {
    const c = Math.cos(CROWN.rot), n = Math.sin(CROWN.rot);
    return [CROWN.x + x * c - y * n, CROWN.y + x * n + y * c];
  }

  protected paint(b: Batch): void {
    const t = this.t;
    this.shade(b, MID + 24, EARTH - 2, 270, 34, 0.62);
    this.shade(b, MID + 6, EARTH - 8, 200, 20, 0.5);
    for (const s of [-1, 1]) b.draw('stall/trestle', MID + s * 128 + 8, LIP + 38, { sx: 0.86 * s, sy: 0.82, r: 0.5, g: 0.46, b: 0.56 });
    const cr = this.brolly(0, 466);
    b.draw('stall/crook', cr[0] + 34, cr[1] + 2, { r: 0.8, g: 0.76, b: 0.76 });
    for (const s of [-1, 1]) b.draw('stall/trestle', MID + s * 148, LIP + 42, { sx: s, sy: 1 });
    b.draw('stall/under', CROWN.x, CROWN.y, { rot: CROWN.rot, glow: 0.16 });
    const p = this.brolly(0, 170);
    b.draw('stall/pole', p[0], p[1], { rot: CROWN.rot });
    b.draw('stall/lid', MID, LIP - CASE.deep + 4);
    b.draw('stall/tray', MID, LIP);
    b.draw('stall/handle', MID, LIP + 34);
    for (const s of [-1, 1]) b.draw('stall/latch', MID + s * 178, LIP + 14);
    this.him(b, t);
    b.shadow('blob', MID - 170, LIP - 8, { sx: 1.7, sy: 1 }, 0.5, 1.4);
    b.draw('stall/tillBack', MID - 170, LIP - 10);
    b.draw('stall/tillFront', MID - 170, LIP - 10);
    this.lots.forEach((l, i) => this.lot(b, l, i));
    b.draw('stall/dome', CROWN.x, CROWN.y, { rot: CROWN.rot, glow: 0.2, r: 0.84, g: 0.82, b: 0.9 });
    for (let i = 0; i < BROLLY.flaps; i++) {
      const f0 = Math.PI * (1 - i / BROLLY.flaps), f1 = Math.PI * (1 - (i + 1) / BROLLY.flaps), a = rim(f0), c = rim(f1), m = this.brolly((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 2);
      const w = Math.hypot(c[0] - a[0], c[1] - a[1]), rot = Math.atan2(c[1] - a[1], c[0] - a[0]) * 0.72 + CROWN.rot + Math.sin(t * 1.5 - i * 0.55) * 0.045;
      b.draw((i >> 1) % 2 ? 'stall/flapT' : 'stall/flapC', m[0], m[1], { rot, sx: (w / 61) * 1.03, sy: 0.82 + 0.14 * Math.sin((f0 + f1) / 2), glow: 0.1 });
    }
    const [lx, ly] = this.hook(), sway = Math.sin(t * 1.1) * 0.05;
    b.draw('stall/lamp', lx, ly, { rot: sway });
    const fx = lx - Math.sin(sway) * 71, fy = ly + Math.cos(sway) * 71;
    b.draw('stall/flame', fx, fy, { sx: 1 + Math.sin(t * 13) * 0.05, sy: 1 + Math.sin(t * 17 + 1) * 0.07, glow: 1.5 });
    b.draw('stall/glass', lx, ly, { rot: sway });
    this.shade(b, -204, EARTH + 14, 86, 20, 0.7);
    b.draw('stall/step', -212, 234, { sx: 1.06 });
    this.doll(b);
  }
  /** Soft shade, `rx` by `ry` to where it is nearly gone. */
  private shade(b: Batch, x: number, y: number, rx: number, ry: number, a: number): void {
    b.shadow('stall/soft', x, y, { sx: rx / 9, sy: ry / 9 }, a, 1.6);
  }
  private hook(): [number, number] {
    const q = rim(Math.PI * (1 - 2 / 7));
    return this.brolly(q[0] + 2, q[1] + 4);
  }

  private lot(b: Batch, l: Lot, i: number): void {
    const base = LIP - 10, lift = l.up * 46;
    b.shadow('blob', l.x + 4, base - 1, { sx: 1.5 * (1 - l.up * 0.25), sy: 0.95 }, 0.5, 1.4);
    b.draw(l.name, l.x, base - l.foot * l.s - lift, { sx: l.s * (1 + l.up * 0.12), rot: l.tilt * 0.6 });
    b.draw(l.ticket, l.x, LIP + 17, { rot: l.tilt + Math.sin(this.t * 1.3 + i) * 0.02, sx: 1 + l.up * 0.16 });
  }

  private him(b: Batch, t: number): void {
    const g = this.rig.at(b, HIM.x, HIM.y, HIM.s, 1, 0, {} as DrawOpts), br = Math.sin(t * 1.6), P = 'stall/him.';
    const sx = 1 + br * 0.011, sy = 1 - br * 0.013, Y = (y: number): number => 30 + (y - 30) * sy;
    b.shadow('blob', HIM.x + 8, HIM.y + 30 * HIM.s - 4, { sx: 6, sy: 2.4 }, 0.6, 1.8);
    g.part(`${P}pin-flag`, -44, Y(-32), -0.86);
    g.part('stall/open', -44 + Math.sin(-0.86) * 36, Y(-32) - Math.cos(-0.86) * 36, Math.sin(t * 1.9) * 0.05);
    for (const [n, x, y, a] of GUESTS) g.part(`${P}pin-${n}`, x, Y(y), a + Math.sin(t * 1.6 + x) * 0.022);
    g.part(`${P}body`, 0, 30 * (1 - sy), 0, sx, sy);
    g.part(`${P}fob`, 1, Y(6));
    g.part(`${P}emery`, 28, Y(4.5), Math.sin(t * 2.1) * 0.1);
    const ex = clamp(-0.7, -1, 1) * 4.6, ey = 1.4;
    g.part(`${P}eyes`, ex, Y(-26) + ey);
    for (const s of [-1, 1]) {
      g.part(`${P}lid`, ex + s * 14.5, Y(-27.4) + ey, s * -0.08, 1, 0.95 + (s > 0 ? -0.3 : 0));
      g.part(`${P}tache`, ex * 1.25 + s * 0.6, Y(-12.5) + ey, s * Math.sin(t * 1.6 + 0.6) * 0.02, s, 1);
    }
    g.part(`${P}calyx`, ex * -0.25 + 0.5, Y(-55), br * 0.008, sx, 1);
    for (const s of [-1, 1]) g.part(`${P}brow`, ex * 1.1 + s * 15.5, Y(s > 0 ? -39.5 : -36.4) + ey, s * -0.1 + (s > 0 ? -0.1 : 0.04), s, 1);
  }

  protected override step(dt: number): void {
    this.lots.forEach((l, i) => {
      const to = this.at === i ? 1 : 0;
      l.vup += ((to - l.up) * 190 - l.vup * 17) * dt;
      l.up = clamp(l.up + l.vup * dt, -0.2, 1.4);
    });
  }

  protected lamps(): void {
    const r = this.app.r, [lx, ly] = this.hook(), k = 1 + Math.sin(this.t * 11) * 0.02;
    r.light(lx + 12, ly + 62, 96, 640, 0xffbe78, 1.5 * k);
    r.light(lx + 60, ly + 90, 210, 420, 0xffd29a, 0.6);
    // what falls on the ground, and on whoever is standing there
    r.light(-150, 214, 96, 330, 0xffbe78, 0.75 * k);
    r.light(-168, 96, 120, 190, 0xffcf96, 0.55 * k);
    // and a little night on the other side of her
    r.light(-330, 90, 34, 230, 0x8b9ade, 0.7);
    r.glow(Glow.Disc, lx, ly + 60, 120, 120, 0, 0xffb45e, 0.34 * k);
  }

  protected *react(_i: number): Beat {
    yield* this.wait(0.7);
  }
}

const priceOf = (g: Goods, place: BiomeId): number => {
  const base = g.kind === 'notion' ? (notionById(g.id ?? '')?.price ?? 16) * STALL.notion : g.kind === 'slip' ? STALL.slip : g.kind === 'mushroom' ? STALL.mushroom : g.kind === 'swatches' ? STALL.recover : STALL.thread;
  return stallPrice(base, BAND_ORDER.indexOf(place));
};
void clamp01;
void smoothstep;
