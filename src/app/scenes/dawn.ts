// The first morning she stays awake for. The whole quilt from above, everything you sewed tonight still
// lying on it in your own thread, and an enormous, careful hand.
import type { App } from '../app.ts';
import { Directed, type Beat, ease } from './directed.ts';
import { LAST_Y, MapView, SQ, squarePos, type Icon } from '../../view/mapview.ts';
import { DEFAULT_MOOD, type Mood } from '../../gfx/renderer.ts';
import { Hand } from '../../view/hand.ts';
import { COLS, idx } from '../../run/quilt.ts';
import type { PatchDef, RunState } from '../../run/types.ts';
import { FIRST_NIGHT } from '../../content/story.ts';
import { Weave, crop, type Emb } from '../../art/emb.ts';
import { NELL_RECIPES } from '../../art/nell.ts';
import * as S from '../../art/shape.ts';
import { clamp, damp, lerp } from '../../core/math.ts';

export const MAP_DAWN: Mood = {
  ...DEFAULT_MOOD, ambient: 0xcdb0b8, ambientK: 0.6, key: 0xffc78f, keyK: 1.02, keyDir: [0.72, -0.44, 0.52], void0: 0x2c2733, void1: 0x564a4c, lift: [0.01, 0.003, 0], gain: [1.06, 1, 0.92], sat: 1.1, vignette: 0.34, bloom: 0.4,
};

/** What the hurts of a night look like by morning: a rip at the side, stuffing, and the corner of something that is not stuffing. */
export const rip = (e: Emb): void => {
  e.fabric(S.leaf(-5.2, 0, 10.4, 3.6, 0, 0.5), { color: 0x1a1420, weave: Weave.Felt, puff: 1.2, shadow: 0.3 });
  e.fabric(S.pts(0.6, -1.5, 3.6, -2.4, 4.3, -0.2, 1.4, 0.9), { color: 0xe9eef4, weave: Weave.Linen, pitch: 0.4, puff: 0.3, lift: 0.6, shadow: 0.5 });
  e.line(1.2, -0.6, 3.9, -1.5, 0x8fb0d6, { w: 0.34, shadow: 0 });
  e.line(1.5, 0.2, 4.1, -0.7, 0x8fb0d6, { w: 0.34, shadow: 0 });
  for (const [x, y, r] of [[-3, 0.1, 1.3], [-1.6, -0.6, 1.5], [-0.4, 0.5, 1.4], [-2.2, 0.9, 1.1], [2.9, 0.8, 0.9]] as const) e.knot(x, y, r, 0xf7f1e4, { lift: 0.8 });
};

export interface DawnOpts {
  run: RunState;
  patches: Map<string, PatchDef>;
  icons: (id: string) => Icon | null;
  bandNames: string[];
  last: (e: Emb) => void;
  onDone: () => void;
  onPause: () => void;
}

/** Somebody has kept some by: it is the thread her coat was made with, and not red like everything she sews herself. Reel notices (`reel.mended`). */
const COAT_THREAD = 0xa9a4d6;

export class DawnScene extends Directed {
  readonly view: MapView;
  private readonly hand = new Hand();
  private readonly cam = { x: 0, y: LAST_Y + 70, zoom: 1.12 };
  private readonly doll = { x: 0, y: LAST_Y + 22 };
  private sewn = 0;
  private gash = 0;
  private near = 0;
  private helpless = false;
  private watching = true;

  constructor(app: App, private readonly o: DawnOpts) {
    super(app, MAP_DAWN);
    this.onPause = o.onPause;
    app.r.atlas.define('doll/rip', rip, 4);
    this.view = new MapView(app.r, o.run, o.patches, o.icons, o.bandNames, { live: true, last: o.last });
    this.view.cine = this.cam;
    this.view.sleeping = true;
    this.view.lay = this.doll;
    this.view.lamps = (r) => {
      r.light(560, this.cam.y - 260, 260, 1500, 0xffb878, 0.6 - 0.25 * this.near);
      if (this.near > 0) r.light(this.doll.x - 60, this.doll.y - 90, 90, 300, 0xffe0b0, 0.2 * this.near);
    };
    this.view.overlay = (b, rb, cv) => {
      if (this.gash > 0) this.drawRip(b, rb, cv);
      this.hand.draw(b, this.t);
    };
    this.begin(this.play_());
  }

  override dispose(): void {
    super.dispose();
    this.view.dispose();
    this.fine(false);
  }

  /** Sews the fingertips again, finely enough to be looked at from an inch away (and puts them back after). */
  private fine(on: boolean): void {
    const a = this.app.r.atlas;
    for (const [n, r] of Object.entries(NELL_RECIPES)) if (/^nell\/(needle|point)\./.test(n) && !/\.(thread|slate)$/.test(n)) {
      a.define(n, on ? crop(r, -120, -200, 210, 120) : r, on ? 2.5 : 1);
      a.forget(n);
    }
    if (on) a.warm((n) => /^nell\/(needle|point)\./.test(n) && n !== 'nell/needle.slate');
  }

  /** From the doll's own space to the quilt's, as she lies there. */
  private spot(lx: number, ly: number): [number, number] {
    const s = 1.25, a = -1.45, c = Math.cos(a), n = Math.sin(a);
    return [this.doll.x + (lx * c - ly * n) * s, this.doll.y - 4 + 10 + (lx * n + ly * c) * s];
  }

  private drawRip(b: import('../../gfx/batch.ts').Batch, rb: import('../../gfx/ribbon.ts').Ribbons, cv: readonly [number, number, number, number]): void {
    const [x, y] = this.spot(-6.5, 6), shut = this.sewn / 4;
    b.draw('doll/rip', x, y, { rot: -1.45 + 1.2, sx: 1.25 * (1 - shut * 0.12), sy: 1.25 * (1 - shut * 0.82), a: this.gash * (1 - Math.max(0, shut - 0.8) * 3) });
    b.flush(cv);
    const a = -1.45 + 1.2, ux = Math.cos(a), uy = Math.sin(a);
    for (let i = 0; i < this.sewn; i++) {
      const u = (i - 1.5) * 2.9, cx = x + ux * u, cy = y + uy * u;
      rb.strand([cx - uy * 2.1 - ux * 0.5, cy + ux * 2.1 - uy * 0.5, cx + uy * 2.1 + ux * 0.5, cy - ux * 2.1 + uy * 0.5], 2, 0.62, COAT_THREAD, 1, 0);
    }
    rb.flush(cv);
  }

  protected override step(dt: number): void {
    this.hand.update(dt);
    const i = this.app.input;
    // Nothing you press does anything. That is the point, and she says so, once.
    if (this.watching && !this.helpless && this.t > 5 && (i.take('lunge') || i.take('pull') || i.holding('up') || i.holding('down') || i.holding('left') || i.holding('right'))) {
      this.helpless = true;
      this.also(this.line(FIRST_NIGHT.helpless, 3.6));
    }
  }

  private *reach(x: number, y: number, sec: number): Beat {
    const h = this.hand, a = h.x, b = h.y;
    yield* this.tween(sec, (k) => {
      h.x = lerp(a, x, k);
      h.y = lerp(b, y, k);
    });
  }
  private *look(x: number, y: number, z: number, sec: number): Beat {
    const a = { ...this.cam };
    yield* this.tween(sec, (k) => {
      this.cam.x = lerp(a.x, x, k);
      this.cam.y = lerp(a.y, y, k);
      this.cam.zoom = Math.exp(lerp(Math.log(a.zoom), Math.log(z), k));
    });
  }

  /** The point of the ripper runs along a square's thread and the thread comes away behind it. */
  private *unpick(i: number, sec: number): Beat {
    const pts = this.view.path(i), h = this.hand;
    let L = 0;
    for (let j = 2; j < pts.length; j += 2) L += Math.hypot(pts[j]! - pts[j - 2]!, pts[j + 1]! - pts[j - 1]!);
    const at = (u: number): [number, number] => {
      let left = u * L;
      for (let j = 2; j < pts.length; j += 2) {
        const l = Math.hypot(pts[j]! - pts[j - 2]!, pts[j + 1]! - pts[j - 1]!);
        if (left <= l) return [lerp(pts[j - 2]!, pts[j]!, left / (l || 1)), lerp(pts[j - 1]!, pts[j + 1]!, left / (l || 1))];
        left -= l;
      }
      return [pts[pts.length - 2]!, pts[pts.length - 1]!];
    };
    let snip = 0;
    yield* this.tween(sec, (k) => {
      const [x, y] = at(k), q = at(Math.max(0, k - 0.06));
      this.view.drawn.set(i, k);
      h.x = damp(h.x, x, 16, this.dt);
      h.y = damp(h.y, y, 16, this.dt);
      this.view.tip = { x: q[0], y: q[1] - 14 };
      if (k * 7 > snip) {
        snip++;
        this.app.audio.sfx('snip', { gain: 0.35, rate: 0.75 + snip * 0.03, min: 0.02 });
      }
    }, (k) => k);
    this.view.wilt(i);
    this.view.tip = null;
    this.app.audio.sfx('slip', { gain: 0.5, rate: 0.9 });
  }

  private *play_(): Beat {
    const T = FIRST_NIGHT, run = this.o.run, v = this.view, h = this.hand;
    this.app.audio.play('dawn');
    const mended = run.squares.filter((q) => q.state === 'mended').sort((a, b) => b.r - a.r || Math.abs(a.c - 2) - Math.abs(b.c - 2));
    yield* this.wait(1.7);
    const first = mended[0];
    if (first) {
      const i0 = idx(first.c, first.r), p = squarePos(first.c, first.r), s = v.path(i0);
      h.pose = 'ripper';
      h.away(p.x, p.y);
      h.on = true;
      this.also(this.look(p.x * 0.5 + 40, p.y - 40, 1.02, 4.2));
      yield* this.reach(s[0]! + 60, s[1]! - 70, 3.4);
      yield* this.wait(1.5);
      yield* this.reach(s[0]!, s[1]!, 1);
      h.leaning = 1;
      yield* this.wait(0.7);
      yield* this.unpick(i0, 3.6);
      h.leaning = 0.4;
      yield* this.wait(0.5);
      yield* this.line(T.one, 2.4);
    }
    const rest = mended.slice(1);
    for (const [n, q] of rest.slice(0, 2).entries()) {
      const s = v.path(idx(q.c, q.r)), p = squarePos(q.c, q.r);
      this.also(this.look(p.x * 0.4 + 40, p.y - 20, 0.98, 1.4));
      yield* this.reach(s[0]!, s[1]!, 0.8 - n * 0.2);
      yield* this.unpick(idx(q.c, q.r), 1.8 - n * 0.6);
    }
    // After that she is quick. She has done this a great many times.
    const left = rest.slice(2), rows = [...new Set(left.map((q) => q.r))];
    for (const [n, r] of rows.entries()) {
      const row = left.filter((q) => q.r === r), y = squarePos(0, r).y, dir = n % 2 ? 1 : -1, x0 = (-dir * COLS * SQ) / 2, sec = Math.max(0.42, 0.95 - n * 0.09);
      const cy = this.cam.y, hx = h.x, hy = h.y;
      const done = new Set<number>();
      yield* this.tween(0.2, (k) => {
        h.x = lerp(hx, x0, k);
        h.y = lerp(hy, y, k);
      });
      yield* this.tween(sec, (k) => {
        h.x = x0 + dir * k * COLS * SQ;
        h.y = y + Math.sin(k * 14) * 16;
        this.cam.y = lerp(cy, y - 10, ease(k));
        this.cam.x = lerp(this.cam.x, 40, 0.05);
        for (const q of row) {
          const i = idx(q.c, q.r), px = squarePos(q.c, q.r).x, u = clamp(((h.x - px) * dir) / SQ + 0.6, 0, 1);
          if (u > 0 && !done.has(i)) {
            v.drawn.set(i, u);
            v.tip = { x: h.x, y: h.y - 12 };
            if (u >= 1) {
              done.add(i);
              v.wilt(i);
              this.app.audio.sfx('slip', { gain: 0.4, rate: 0.9 + n * 0.04, min: 0.03 });
            }
          }
        }
      }, (k) => k);
      for (const q of row) if (!done.has(idx(q.c, q.r))) v.wilt(idx(q.c, q.r));
    }
    v.tip = null;
    h.leaning = 0;
    this.watching = false;
    yield* this.reach(h.x + 700, h.y - 900, 1.5);
    h.on = false;
    yield* this.wait(1.3);
    yield* this.look(0, LAST_Y + 20, 1.5, 3.2);
    yield* this.wait(0.7);
    // Nothing is moving: the moment to sew her fingertips.
    this.fine(true);
    yield* this.wait(0.2);
    // She leans over. (Until there is nothing else in the picture, and nothing under the word but the cloth.)
    yield* this.look(0, LAST_Y + 6, Math.min(2.75, this.app.r.viewW / 118), 1.7);
    yield* this.line(T.oh, 2.2);
    yield* this.mending();
    yield* this.lastly();
    this.o.onDone();
  }

  /** And then the other thing she does every morning. */
  private *mending(): Beat {
    const T = FIRST_NIGHT, h = this.hand, a = this.app.audio;
    this.gash = 1;
    this.view.closeUp = true;
    this.also(this.tween(3, (k) => (this.near = k)));
    yield* this.look(this.doll.x + 6, this.doll.y - 6, 4.3, 3.4);
    yield* this.line(T.tear, 3.6);
    const [x, y] = this.spot(-6.5, 6);
    h.pose = 'needle';
    h.x = x + 230;
    h.y = y - 260;
    h.on = true;
    yield* this.reach(x + 20, y - 24, 2.2);
    yield* this.wait(0.5);
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 2.9, cx = x + Math.cos(-0.25) * u, cy = y + Math.sin(-0.25) * u;
      yield* this.reach(cx, cy, 0.7);
      h.leaning = 1;
      yield* this.wait(0.26);
      this.sewn = i + 1;
      a.sfx('stitch', { gain: 0.8, rate: 0.72 + i * 0.05 });
      // Four notes of something she hums without noticing.
      a.note([0, 3, 2, 1][i]!, 0.7);
      h.leaning = 0;
      yield* this.reach(cx + 34, cy - 40, 0.62);
      yield* this.wait(0.16);
    }
    yield* this.reach(x + 260, y - 300, 1.3);
    yield* this.wait(0.6);
    // One fingertip, on the hair.
    const [hx, hy] = this.spot(0, -30);
    h.pose = 'point';
    h.x = hx + 240;
    h.y = hy - 270;
    yield* this.reach(hx - 5, hy - 17, 1.7);
    h.leaning = 1;
    yield* this.wait(1.7);
    h.leaning = 0;
    yield* this.reach(hx + 280, hy - 320, 1.6);
    h.on = false;
    yield* this.line(T.mended, 4.4);
  }

  protected draw(dt: number): void {
    this.view.frame(dt, null);
  }
}
