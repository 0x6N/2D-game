// Turns a running World into pictures. Owns every cosmetic: cloth, thread, particles, camera, juice.
import type { Renderer, FloorTex } from '../gfx/renderer.ts';
import { Glow } from '../gfx/renderer.ts';
import { Cloth } from '../gfx/cloth.ts';
import { Ribbons } from '../gfx/ribbon.ts';
import { SWELL, type World } from '../sim/world.ts';
import type { Cinch } from '../sim/cinch.ts';
import { restOfStar, type Stroke, pieces } from '../sim/patterns.ts';
import type { Enemy, Prop, Shot, Tear } from '../sim/ents.ts';
import { times } from '../sim/sum.ts';
import type { SimEvent } from '../sim/events.ts';
import { EYELET_GAP } from '../sim/ents.ts';
import { TAU, clamp, clamp01, damp, dist, lerp, smoothstep } from '../core/math.ts';
import { type Rgb, mix } from '../core/color.ts';
import { Rng, hash1, noise1 } from '../core/rng.ts';
import { Particles } from './particles.ts';
import { FONT, Numbers, drawText, textWidth } from './numbers.ts';
import { CRY, CRY_SIZE } from '../art/registry.ts';
import { Rig, drawDoll, type DollPose } from './rigs.ts';
import { CREATURE_ART, HAZARD_ART, PROP_ART, SHOT_ART } from '../art/creatures/index.ts';
import { type FloorPalette, quiltFloor } from '../art/floors.ts';
import { MATERIALS, PATTERNS, type PatternHit, type PatternId } from '../sim/patterns.ts';

export const RED: Rgb = 0xd2332e;
const HOT: Rgb = 0xff8a5c;
const COLD: Rgb = 0xbfe6ff;

const CRY_WIDE = [...CRY].map((ch) => ((FONT.g[ch]?.a ?? 60) * CRY_SIZE) / 100 + 3);

interface Flower {
  sprite: string;
  x: number; y: number;
  rot: number; size: number;
  t: number;
}
interface Slack {
  t0: number;
  amp: number;
  seed: number;
}

export class WorldView {
  readonly cloth: Cloth;
  readonly ribbons: Ribbons;
  readonly fx = new Particles();
  readonly numbers = new Numbers();
  private readonly rig = new Rig();
  private readonly floor: FloorTex;
  private readonly rng = new Rng(9);
  private readonly slack = new Map<Stroke, Slack>();
  private flowers: Flower[] = [];
  private blooms: { x: number; y: number; r: number; max: number; v: number }[] = [];
  private bloomArr = new Float32Array(64);
  private shake = 0;
  private kickX = 0;
  private kickY = 0;
  private t = 0;
  private aber = 0;
  private loopFlash = 0;
  private hurt = 0;
  private land = 0;
  private pull = 0;
  private lunge = 0;
  private lean = 0;
  private tipX = 0;
  private tipY = 0;
  private trail: number[] = [];
  private tallyShown = 0;
  private tallyPunch = 0;
  private yanks: { c: Cinch; t: number }[] = [];
  private cam = { x: 0, y: 0, zoom: 1 };
  shakeScale = 1;
  /** 0..1: how strongly the screen reddens, gleams and splits when something lands. */
  flashes = 1;
  /** How much of its colour unmended cloth holds on to. */
  keep = 0.36;
  /** The whole of it in one look, however the screen is held: for puzzles. */
  fit = false;
  /** Keeps the picture still: no leaning in and out, no kick, nothing that swells. */
  calm = false;
  /** Locks the camera (title, story scenes). */
  fixedCam: { x: number; y: number; zoom: number } | null = null;
  asleep = false;
  /** Sat down, watching. */
  sitting = false;
  /** Pale floor: danger is marked in blue chalk, because white would not show. */
  pale = false;
  /** Leaning on somebody: which way, and how far over. */
  leaning: { aim: number; by: number } | null = null;
  /** Extra sprites drawn above everything in the world. */
  overlay: ((b: Renderer['batch'], t: number) => void) | null = null;
  /** Extra sprites sewn flat on the cloth, under everyone. `at` follows the cloth as it moves. */
  ground: ((b: Renderer['batch'], t: number, at: (x: number, y: number) => readonly [number, number]) => void) | null = null;
  /** Extra strands drawn just above the actors. */
  strings: ((rb: Ribbons, t: number) => void) | null = null;
  /** A picture sewn into the floor once the square is mended: name of its stages, how far along, and where. */
  motif: { id: string; k: number; stages: number; x: number; y: number } | null = null;
  /** Where the camera would rather look, and how much it wants to. */
  gaze: { x: number; y: number; k: number } | null = null;
  /** Real seconds since she was hit, whatever time has been doing. */
  private struck = 9;
  /** Her heart, when it can be heard (src/audio/foley.ts): 1 on the beat. */
  heart = 0;
  /** Very big pulls go out through the cloth as a slow ring. */
  private swells: { x: number; y: number; t: number; k: number }[] = [];
  /** Where the boss was last seen. */
  private felled: { x: number; y: number; k: number } | null = null;
  /** Extra lights. */
  lamps: ((r: Renderer, t: number) => void) | null = null;
  threadColor: Rgb = RED;
  /** Draws the thread with a contrasting edge. */
  outline = false;
  threadGlow = 0;
  /** Shows where the next lunge would go and what figure it would finish. */
  aimLine = true;
  /** How far the next lunge is asked to carry; undefined for all the way. */
  aimReach: number | undefined;
  /** What comes up where something is mended: each place has its own. */
  posies: readonly string[] = ['deco/flowerA', 'deco/flowerB', 'deco/flowerC', 'deco/leafs', 'deco/leafs'];
  /** Figures sewn before; the others show as a question. */
  known: ReadonlySet<string> | null = null;
  private anchorId = 0;
  private anchorT = 0;
  private figT = 0;
  private figId = '';
  private regrab = 0;
  faded = 1;
  /** How much of her own light she needs. Less of it by day. */
  own = 1;

  constructor(readonly r: Renderer, readonly w: World, readonly pal: FloorPalette, seed = 1) {
    const a = w.arena, m = 40;
    this.cloth = new Cloth(r.gl, a.x0 - m, a.y0 - m, a.w + m * 2, a.h + m * 2);
    this.ribbons = Ribbons.of(r.gl);
    this.floor = r.bakeFloor(quiltFloor(a, pal, seed), a.x0 - 16, a.y0 - 16, a.w + 32, a.h + 32, 1.9);
    this.pale = pal.pale === true;
    this.cam.x = w.player.x;
    this.cam.y = w.player.y;
  }

  dispose(): void {
    this.floor.target.dispose();
    this.cloth.dispose();
  }

  private bump(p: number, dx = 0, dy = 0): void {
    const k = this.calm ? 0 : this.shakeScale;
    this.shake = Math.min(1, this.shake + p * k);
    this.kickX += dx * k;
    this.kickY += dy * k;
  }

  colors(e: { def?: { id: string }; species: string }): Rgb[] {
    return CREATURE_ART.get(e.def?.id ?? '')?.colors ?? [0x8d879b, 0x57506a, 0xd9d0c0];
  }

  // ------------------------------------------------------------------ events

  consume(events: readonly SimEvent[]): void {
    for (const e of events) this.on(e);
  }

  private on(e: SimEvent): void {
    const fx = this.fx, c = this.cloth;
    switch (e.e) {
      case 'patch': {
        const n = `pat/${e.id}`;
        if (!this.r.atlas.has(n) || this.t - (this.patAt.get(n) ?? -9) < 1.1 || this.pats.length >= 4) break;
        this.patAt.set(n, this.t);
        this.pats.push({ n, x: e.x - 16, y: e.y - 34, t: 0 });
        break;
      }
      case 'lunge':
        c.drag(e.x, e.y, 80, e.dx * 320, e.dy * 320);
        c.poke(e.x, e.y, 60, -90);
        fx.fluff(e.x, e.y + 12, 4, 0xe9e0cc, 90, 0.7);
        this.lunge = 1;
        this.trail = [e.x, e.y - 6];
        break;
      case 'lungeEnd':
        this.land = 1;
        c.poke(e.x, e.y, 70, -130);
        c.drag(e.x, e.y, 90, (this.w.player.ldx ?? 0) * 200, (this.w.player.ldy ?? 0) * 200);
        break;
      case 'pierce': {
        const k = Math.min(1, e.n / 8);
        fx.spark({ kind: Glow.Glint, x: e.x, y: e.y - 6, w0: 13 + k * 7, w1: 3, rot: this.rng.angle(), vr: 6, color: 0xffe2b0, life: 0.14, a: 0.8, hdr: 1.2 });
        if (e.ent.etype === 'enemy') fx.burst(e.x, e.y, 5, this.colors(e.ent as Enemy), 190, { dx: e.dx, dy: e.dy, spread: 0.7 });
        fx.burst(e.x, e.y, 3, [RED, HOT], 150, { dx: e.dx, dy: e.dy, spread: 1.2, life: 0.5 });
        this.bump(0.09, e.dx * 5, e.dy * 5);
        c.poke(e.x, e.y, 60, 90);
        this.tallyPunch = 1;
        break;
      }
      case 'stitch':
        fx.stitchRing(e.x, e.y, 3, 24, [0xe9b44c, RED], 0.3, 0.7);
        c.pinch(e.x, e.y, 90, 260);
        break;
      case 'loop': {
        if (e.n > 0) this.loopFlash = 1;
        if (e.n > 0) this.numbers.add(`×${e.n}`, e.poly.reduce((a, v, i) => a + (i % 2 ? 0 : v), 0) / (e.poly.length / 2), e.poly.reduce((a, v, i) => a + (i % 2 ? v : 0), 0) / (e.poly.length / 2) - 20, 24, 0xffd27a, { life: 0.8 });
        let cx = 0, cy = 0;
        const m = e.poly.length / 2;
        for (let i = 0; i < m; i++) {
          cx += e.poly[i * 2]! / m;
          cy += e.poly[i * 2 + 1]! / m;
        }
        c.poke(cx, cy, 130, 170);
        break;
      }
      case 'deflect':
        fx.spark({ kind: Glow.Glint, x: e.x, y: e.y - 6, w0: 46, w1: 8, rot: 0.4, color: COLD, life: 0.22, a: 1, hdr: 4 });
        fx.burst(e.x, e.y, 6, [0xffffff, 0xc6ced9], 220, { dx: -e.dx, dy: -e.dy, spread: 0.9, life: 0.4 });
        this.bump(0.22, -e.dx * 10, -e.dy * 10);
        break;
      case 'snap':
        for (let i = 0; i + 3 < e.pts.length; i += 4) {
          const x0 = e.pts[i]!, y0 = e.pts[i + 1]!, x1 = e.pts[i + 2]!, y1 = e.pts[i + 3]!;
          this.looseStrand(x0, y0, x1, y1, e.cause === 'hit' ? 1.6 : 1);
          fx.burst((x0 + x1) / 2, (y0 + y1) / 2, 4, [RED, 0x8f1d22, HOT], 190, { life: 1 });
        }
        this.bump(0.15);
        break;
      case 'unstitch':
        this.looseStrand(e.x0, e.y0, e.x1, e.y1, 1.1, 0x6d7d99);
        fx.burst((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2, 5, [0x56657f, 0x93a1ba, 0xf3e6cf], 150, { life: 0.8 });
        break;
      case 'dry':
        this.dryT = 1;
        break;
      case 'emptyPull':
        // Everything she had laid comes back at once with nothing on it.
        this.pull = 0.6;
        for (let i = 0; i + 3 < e.pts.length; i += 4) this.looseStrand(e.pts[i]!, e.pts[i + 1]!, e.pts[i + 2]!, e.pts[i + 3]!, 1.3);
        if (e.pts.length) fx.fluff(e.x, e.y - 6, 4, 0xf3e6cf, 120, 0.7);
        this.bump(0.08);
        break;
      case 'slip':
        for (let i = 0; e.pts && i + 3 < e.pts.length; i += 4) this.going.push({ x0: e.pts[i]!, y0: e.pts[i + 1]!, x1: e.pts[i + 2]!, y1: e.pts[i + 3]!, t: 0 });
        if (e.lost) fx.burst(e.x, e.y, 5, [RED, 0x8f1d22], 110, { life: 0.8 });
        if (e.lost) this.numbers.add(`-${e.lost}`, e.x, e.y - 20, 22, 0xe9b7a4, { life: 1 });
        break;
      case 'snag':
        fx.spark({ kind: Glow.Glint, x: e.x, y: e.y - 6, w0: 20, w1: 3, rot: 0.6, color: 0xffd9a0, life: 0.2, hdr: 2 });
        c.poke(e.x, e.y, 50, 70);
        this.tallyPunch = 0.7;
        break;
      case 'hop':
        fx.fluff(e.x, e.y + e.ent.r * 0.6, 4, 0xe9e0cc, 110, 0.7);
        c.poke(e.x, e.y, 60, -160);
        this.numbers.add('!', e.x, e.y - e.ent.r - 26, 21, 0xf6ead2, { life: 0.55 });
        break;
      case 'nearly': {
        // So close: the lunge that went through nothing blinks, and it says what it would have been. (Nobody who has not mended a tear yet has heard of figures.)
        if (!this.sums) break;
        for (const k of e.strokes) {
          const q = this.w.thread.strokes[k];
          if (q) this.blanks.push({ x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1, t: 0 });
        }
        this.toasts = this.toasts.filter((q) => !q.small);
        this.toasts.push({ id: e.id, mult: 0, x: e.x, y: e.y - 22, t: 0, life: 1.5, small: true, nearly: true });
        break;
      }
      case 'shape': {
        // The figure closes: its strokes flash gold and its mark jumps to the needle.
        this.figT = 1;
        fx.stitchRing(e.x, e.y, 6, Math.max(40, e.r * 0.9), [0xe9b44c, 0xfff1d6], 0.42, 1);
        fx.burst(e.x, e.y, 6, [0xe9b44c, 0xf3e6cf, RED], 170, { up: 120 });
        c.pinch(e.x, e.y, 110, 320);
        this.toasts = this.toasts.filter((q) => !q.small);
        if (!this.nameless) this.toasts.push({ id: e.id, mult: 0, x: e.x, y: e.y - 22, t: 0, life: 0.9, small: true });
        break;
      }
      case 'thread':
        if (e.what === 'regrabbed') {
          this.regrab = 1;
          fx.stitchRing(e.x, e.y, 60, 12, [RED, 0xf3e6cf], 0.3, 1);
          c.pinch(e.x, e.y, 110, 420);
          this.numbers.add(`+${e.n}`, e.x, e.y - 34, 22, 0xffd27a, { life: 0.8 });
        } else if (e.what === 'dropped') {
          for (let i = 0; i < 3; i++) fx.stitchRing(e.x, e.y, 6 + i * 6, 46 + i * 10, [RED, HOT], 0.4 + i * 0.08, 0.8);
        }
        break;
      case 'spear': {
        const d = dist(e.x, e.y, e.x2, e.y2), an = Math.atan2(e.y2 - e.y, e.x2 - e.x);
        for (let i = 0; i < 5; i++) {
          const u = (i + 0.5) / 5;
          fx.spark({ kind: Glow.Streak, x: lerp(e.x, e.x2, u), y: lerp(e.y, e.y2, u) - 6, w0: d * 0.16, h0: 5, h1: 0.5, rot: an, color: 0xffb27a, life: 0.2, delay: i * 0.02, hdr: 1.8 });
        }
        this.looseStrand(e.x, e.y, e.x2, e.y2, 0.7, this.threadColor);
        c.drag((e.x + e.x2) / 2, (e.y + e.y2) / 2, 110, Math.cos(an) * 420, Math.sin(an) * 420);
        break;
      }
      case 'spill': {
        // A running stitch hurries from one tear to the next.
        const d = dist(e.x, e.y, e.x2, e.y2), an = Math.atan2(e.y2 - e.y, e.x2 - e.x), m = Math.max(3, Math.round(d / 30));
        for (let i = 0; i < m; i++) {
          const u = (i + 0.5) / m;
          fx.spark({ kind: Glow.Streak, x: lerp(e.x, e.x2, u), y: lerp(e.y, e.y2, u) - 4, w0: 12, h0: 3, h1: 2, rot: an, color: 0xffd27a, life: 0.22, delay: 0.05 + u * 0.35, hdr: 1.6 });
        }
        break;
      }
      case 'mat':
        fx.stitchRing(e.x, e.y, 10, e.r, [RED, 0xe9b44c], 0.4, 1.1);
        c.pinch(e.x, e.y, e.r * 1.6, 520);
        break;
      case 'zip':
        c.drag(e.x, e.y, 90, 0, -200);
        fx.fluff(e.x, e.y + 10, 5, 0xe9e0cc, 120, 0.8);
        break;
      case 'swell': {
        const t = e.ent as Tear;
        c.pinch(t.x, t.y, e.r * 1.5, 420);
        fx.fluff(t.x, t.y, 5, 0x6a5f86, 90, 0.8);
        break;
      }
      case 'exhale': {
        const t = e.ent as Tear;
        c.pinch(t.x, t.y, t.len, -520);
        fx.fluff(t.x, t.y, 6, 0x6a5f86, 190, 1.2);
        this.bump(0.1);
        break;
      }
      case 'held': {
        const t = e.ent as Tear;
        c.pinch(t.x, t.y, t.len, -300);
        // It is not the tear that wants seeing to. It is that one.
        const k = t.warden;
        if (k && !k.dead) {
          fx.stitchRing(k.x, k.y, 10, k.r + 34, [COLD, 0xf3e6cf], 0.5, 1.3);
          this.numbers.add('!', k.x, k.y - k.r - 30, 34, COLD, { life: 1.1, punch: 1.2 });
          for (let i = 1; i < 8; i++) fx.spark({ kind: Glow.Glint, x: lerp(k.x, t.x, i / 8), y: lerp(k.y, t.y, i / 8), w0: 18, w1: 3, rot: i, color: COLD, life: 0.2 + i * 0.05, hdr: 1.6 });
        }
        for (let i = 0; i < 4; i++) fx.spark({ kind: Glow.Glint, x: t.x + t.dx * (i - 1.5) * 24, y: t.y + t.dy * (i - 1.5) * 24, w0: 12, w1: 2, rot: 0.4, color: COLD, life: 0.25, hdr: 1.4 });
        break;
      }
      case 'crossing':
        fx.burst(e.x, e.y, 3, [RED, 0xe9b44c], 110, { life: 0.4, up: 90 });
        c.poke(e.x, e.y, 42, 120);
        this.tallyPunch = 0.6;
        break;
      case 'star':
        for (let i = 0; i < 5; i++) fx.stitchRing(e.x, e.y, 330 - i * 46, 26, [RED, 0xe9b44c, 0xf3e6cf], 0.42 - i * 0.03, 1.2);
        c.pinch(e.x, e.y, 620, 1500);
        this.bump(0.35);
        break;
      case 'pull': {
        const k = e.heft;
        this.pull = 1;
        this.aber = Math.max(this.aber, 0.004 + k * 0.03);
        this.bump(0.07 + k * 0.32);
        const ci = this.w.cinches.find((q) => q.id === e.id);
        if (ci) this.yanks.push({ c: ci, t: 0 });
        c.pinch(e.ax, e.ay, 150 + e.n * 12 + k * 210, 330 + k * 1050);
        // Announce the hand: above the knot if there is room under the top of the frame, below it if not.
        const vw = this.r.viewW / this.cam.zoom / 2, vh = this.r.viewH / this.cam.zoom / 2, n = e.patterns.length;
        void n;
        const lines = this.callLines(e.patterns).filter((l) => !(e.closes && l.id === 'whipstitch'));
        const half = lines.reduce((q, l) => Math.max(q, textWidth(PATTERNS[l.id].name + (l.and ? PATTERNS[l.and].name + '  ' : ''), 0.62 * this.big) / 2 + 46), 60);
        const px = clamp(e.ax, this.cam.x - vw + half, this.cam.x + vw - half);
        let py = Math.min(e.ay - 112, this.cam.y + vh - 90);
        if (py - (lines.length - 1) * 30 < this.cam.y - vh + 70) py = Math.max(e.ay + 84, this.cam.y - vh + 70) + (lines.length - 1) * 30;
        this.toasts = this.toasts.filter((q) => !q.small);
        if (!this.nameless) lines.forEach((l, i) => this.toasts.push({ ...l, x: px, y: py - i * 30 * this.big, t: -i * 0.09, life: 1.25, small: false }));
        // And underneath, the sum: what it was all worth, times what. It adds up while the thread winds in.
        if (this.sums && e.mine && e.n >= 2) this.adding = { x: px, y: py + (lines.length ? 25 * this.big : 0), t: 0, dur: (ci?.taut ?? 0.07) + (ci?.dur ?? 0.2), chips: e.sum.chips, mult: (e.sum.tear?.felt ?? e.total) / (e.sum.tear?.wanted?.felt ?? 1) / Math.max(1, e.sum.chips), cut: e.sum.tear?.held ? 0 : e.sum.tear?.wanted?.felt ?? 1 };
        break;
      }
      case 'cross':
        fx.spark({ kind: Glow.Glint, x: e.x, y: e.y, w0: 30, w1: 6, rot: 0.785, color: 0xffd9a0, life: 0.18, a: 0.9, hdr: 1.6 });
        fx.stitchRing(e.x, e.y, 6, e.r, [RED, 0xf3e6cf], 0.36, 0.95);
        fx.burst(e.x, e.y, 6, [RED, HOT, 0xf3e6cf], 230);
        c.poke(e.x, e.y, 70, 190);
        this.bump(0.08);
        break;
      case 'land': {
        fx.fluff(e.x, e.y, 2, 0xfff6e4, 130, 0.9);
        fx.burst(e.x, e.y, 5, e.ent.etype === 'enemy' ? this.colors(e.ent as Enemy) : [0xffffff, RED], 260);
        c.poke(e.x, e.y, 80, -150);
        this.bump(0.02 + e.heft * 0.06);
        break;
      }
      case 'knot': {
        // A tug, a good pull, and the kind that people tell each other about: not the same thing with a different number on it.
        const k = e.heft;
        // The tear held. Everything lands, and there is nothing to celebrate.
        if (e.failed) {
          fx.burst(e.x, e.y, 5 + Math.min(10, e.n), [RED, 0x8f1d22, 0xf3e6cf], 170 + k * 160, { up: 120, life: 0.7 });
          fx.fluff(e.x, e.y, 4, 0xd9d0c0, 150);
          c.pinch(e.x, e.y, 150 + k * 120, 300 + k * 300);
          this.bump(0.1 + k * 0.3);
          break;
        }
        fx.spark({ kind: Glow.Disc, x: e.x, y: e.y, w0: 22 + k * 62, w1: 8, color: 0xffd9a8, life: 0.09 + k * 0.07, a: 0.8, hdr: 1.2 + k * 1.6 });
        fx.stitchRing(e.x, e.y, 10, e.r * (0.72 + k * 0.4), [RED, 0xf3e6cf, 0xe9b44c], 0.4 + k * 0.14, 0.8 + k * 0.7);
        if (k > 0.34) fx.stitchRing(e.x, e.y, 6, e.r * 0.62, [0xe9b44c, 0xf3e6cf], 0.38, 0.9);
        if (k > 0.62) fx.stitchRing(e.x, e.y, e.r * 0.5, e.r * 1.5 + k * 150, [0xe9b44c, 0xffd27a, 0xf3e6cf], 0.62, 1.1 + k * 0.5);
        for (let i = 0, m = Math.round(2 + k * 11); i < m; i++) {
          const an = this.rng.angle(), l = e.r * this.rng.range(0.5, 1.15) * (0.8 + k * 0.5);
          this.looseStrand(e.x, e.y, e.x + Math.cos(an) * l, e.y + Math.sin(an) * l, 1.1 + k * 0.8);
        }
        fx.burst(e.x, e.y, Math.round(5 + e.n + k * 40), [RED, HOT, 0xf3e6cf, 0xe9b44c], 190 + k * 430, { up: 160 + k * 150 });
        fx.fluff(e.x, e.y, 3 + Math.round(k * 14), 0xfff6e4, 140 + k * 190);
        c.poke(e.x, e.y, 110 + e.n * 8 + k * 190, 260 + k * 950);
        c.pinch(e.x, e.y, 180 + e.n * 8 + k * 210, -(200 + k * 1000));
        this.bump(0.1 + k * 0.85);
        this.aber = Math.max(this.aber, k * 0.034);
        // And the whole quilt hears about it.
        if (k > 0.72) this.swells.push({ x: e.x, y: e.y, t: 0, k });
        this.numbers.add(String(e.felt), e.x, e.y - 40, 24 + k * 56, k > 0.72 ? 0xffe9a8 : k > 0.42 ? 0xffd27a : 0xfff1d6, { life: 0.95 + k * 0.7, vy: -60, punch: 0.9 + k * 1.3, rot: this.rng.spread(0.08), total: true });
        break;
      }
      case 'hit':
        if (e.src === 'impact' || e.src === 'knot' || e.src === 'burn' || e.src === 'shock' || e.src === 'blast') {
          if (e.amount >= 2) this.numbers.hit(e.amount, e.x + this.rng.spread(12), e.y - 18, 13 + Math.min(12, Math.sqrt(e.amount)), e.src === 'burn' ? HOT : 0xf3e6cf, { life: 0.55, vx: this.rng.spread(40), punch: 0.5 });
        }
        break;
      case 'die': {
        const cols = this.colors(e.ent as Enemy), en = e.ent as Enemy;
        const n = Math.round(14 + en.r * 0.7);
        fx.burst(e.x, e.y, n, cols, 230, { dx: e.vx, dy: e.vy, spread: 2.2, up: 200, life: 1.15, size: 1.05 });
        fx.fluff(e.x, e.y, 3 + en.r * 0.15, 0xe9e2f2, 90, 1.1);
        fx.spark({ kind: Glow.Puff, x: e.x, y: e.y - 6, w0: en.r * 1.2, w1: en.r * 2.6, color: cols[0]!, life: 0.4, a: 0.5, p: this.rng.next(), add: 0.4 });
        this.unravel(e.x, e.y - 8, cols, 2 + (en.r > 18 ? 1 : 0), e.vx, e.vy);
        c.poke(e.x, e.y, en.r * 4, 130);
        break;
      }
      case 'spawn':
        if (e.tear) fx.burst(e.x, e.y, 5, [0x57506a, 0x2b2438], 120);
        break;
      case 'tearHit': {
        // It gives, thinks better of it, and springs open wider than it was; and there is one number to read, going down.
        const t = e.ent as Tear, was = this.counts.get(t.id)?.now ?? e.left + e.amount;
        this.counts.set(t.id, { from: was, to: e.left, now: was, t: -0.06, big: e.amount >= t.maxStrain * 0.05 ? 1 : 0.35 });
        this.kicks.set(t.id, 1);
        this.numbers.quit(t.x, t.y, 90);
        for (let q = 0; q < 4; q++) fx.spark({ kind: Glow.Glint, x: t.x + t.dx * (q - 1.5) * 24, y: t.y + t.dy * (q - 1.5) * 24, w0: 14, w1: 2, rot: 0.4, color: COLD, life: 0.24, delay: 0.06 + q * 0.03, hdr: 1.6 });
        break;
      }
      case 'tearOpen': {
        const t = e.ent as Tear;
        for (let i = 0; i < 16; i++) {
          const u = (i / 15 - 0.5) * t.len;
          fx.burst(t.x + t.dx * u, t.y + t.dy * u, 2, [this.pal.ground[0]!.color, 0xf6eed6, 0x57506a], 170, { life: 1 });
        }
        c.pinch(t.x, t.y, t.len, -640);
        c.poke(t.x, t.y, t.len, 260);
        this.bump(0.3);
        break;
      }
      case 'mend': {
        const t = e.ent as Tear;
        this.blooms.push({ x: t.x, y: t.y, r: 10, max: e.last ? 2600 : 330 + t.eyelets.length * 34, v: e.last ? 900 : 520 });
        this.sprout(t, e.clean ? 26 : 18);
        for (let i = 0; i < 10; i++) {
          const u = (i / 9 - 0.5) * t.len;
          fx.spark({ kind: Glow.Glint, x: t.x + t.dx * u, y: t.y + t.dy * u, w0: 18, w1: 3, rot: 0.4, color: 0xffd98a, life: 0.4, delay: i * 0.025, hdr: 1.6 });
        }
        fx.burst(t.x, t.y, 18, [0xf3e6cf, 0xe9b44c, 0xe9a7a0, 0x86a866], 260, { sprite: 'fx/petal', life: 1.4, up: 260 });
        c.pinch(t.x, t.y, t.len * 1.1, 900);
        this.bump(e.last ? 0.55 : 0.35);
        if (e.last) this.aber = 0.05;
        if (e.whip) {
          this.whips.push({ x: t.x, y: t.y, dx: t.dx, dy: t.dy, len: t.len, t: 0, n: 0 });
          this.toasts = this.toasts.filter((q) => q.id !== 'whipstitch');
        }
        if (e.swatch && t.swatch) this.snipped.push({ n: `${t.stubborn < 1 ? 'order' : 'swatch'}/${t.swatch}`, x: this.tagX, y: this.tagY, t: 0 });
        break;
      }
      case 'shotEnd':
        fx.spark({ kind: Glow.Puff, x: e.x, y: e.y, w0: 6, w1: 18, color: COLD, life: 0.25, a: 0.5, p: this.rng.next() });
        fx.burst(e.x, e.y, 2, [0xe9f6ff, 0x9fb7cf], 90, { life: 0.4 });
        break;
      case 'strike':
        fx.spark({ kind: Glow.Ring, x: e.x, y: e.y, w0: e.r * 0.4, w1: e.r * 1.1, color: COLD, life: 0.3, a: 0.9, p: 0.2, hdr: 2 });
        fx.fluff(e.x, e.y, 10, 0xd9d0c0, 210);
        c.poke(e.x, e.y, e.r * 1.7, -480);
        this.bump(0.3);
        break;
      case 'blast':
        if (e.kind === 'breath') {
          // Out it comes: torn ends whipping round, and the cloth jumps.
          fx.spark({ kind: Glow.Ring, x: e.x, y: e.y, w0: e.r * 0.35, w1: e.r * 1.05, color: COLD, life: 0.32, a: 0.95, p: 0.2, hdr: 2 });
          fx.stitchRing(e.x, e.y, e.r * 0.3, e.r, [0x6a5f86, 0xd9d0c0, 0x3a3148], 0.42, 1.3);
          fx.fluff(e.x, e.y, 14, 0x6a5f86, 300, 1.3);
          c.poke(e.x, e.y, e.r * 1.8, 560);
          this.bump(0.26);
          break;
        }
        fx.spark({ kind: Glow.Disc, x: e.x, y: e.y, w0: e.r * 1.3, w1: e.r * 0.5, color: 0xffd9a0, life: 0.25, a: 1, hdr: 4 });
        fx.spark({ kind: Glow.Ring, x: e.x, y: e.y, w0: e.r * 0.3, w1: e.r * 1.2, color: HOT, life: 0.4, a: 1, p: 0.18, hdr: 2 });
        fx.fluff(e.x, e.y, 14, 0x57506a, 260, 1.4);
        c.poke(e.x, e.y, e.r * 2, 620);
        this.bump(0.5);
        break;
      case 'tick':
        c.poke(e.x, e.y, 40, -90);
        fx.burst(e.x, e.y, 2, [this.threadColor], 90, { life: 0.35, up: 70 });
        break;
      case 'darn':
        fx.stitchRing(e.x, e.y, 8, e.r, [this.threadColor, 0xf3e6cf], 0.32, 0.8);
        break;
      case 'arc': {
        const n = 6, d = dist(e.x, e.y, e.x2, e.y2), an = Math.atan2(e.y2 - e.y, e.x2 - e.x);
        let ox = e.x, oy = e.y;
        for (let i = 1; i <= n; i++) {
          const u = i / n, j = i === n ? 0 : this.rng.spread(d * 0.11);
          const x = lerp(e.x, e.x2, u) - Math.sin(an) * j, y = lerp(e.y, e.y2, u) + Math.cos(an) * j;
          fx.spark({ kind: Glow.Streak, x: (ox + x) / 2, y: (oy + y) / 2 - 8, w0: dist(ox, oy, x, y) * 0.62, h0: 3.2, h1: 0.5, rot: Math.atan2(y - oy, x - ox), color: 0xffd9a0, life: 0.13, hdr: 2.6 });
          ox = x;
          oy = y;
        }
        break;
      }
      case 'twang':
        fx.stitchRing(e.x, e.y, 10, e.r, [this.threadColor, 0xfff1d6], 0.4, 1.2);
        c.pinch(e.x, e.y, e.r * 1.6, -700);
        this.bump(0.25);
        break;
      case 'shatter':
        fx.stitchRing(e.x, e.y, 6, e.r, [0xe4f4ff, 0xa8d3ea], 0.36, 1);
        fx.burst(e.x, e.y, 14, [0xe4f4ff, 0xa8d3ea, 0xffffff], 300, { life: 0.6 });
        this.bump(0.14);
        break;
      case 'notion':
        fx.stitchRing(e.x, e.y, 8, 70, [0xe9b44c, 0xf3e6cf], 0.5, 1.1);
        break;
      case 'slam':
        fx.fluff(e.x, e.y, 5, 0xd9d0c0, 160);
        c.poke(e.x, e.y, 90, -240);
        this.bump(0.12);
        break;
      case 'hurt':
        c.poke(e.x, e.y, 130, -420);
        // Padding took it: a great deal of wool, and no harm done.
        if (e.took <= 0) {
          this.bump(0.34, e.dx * 10, e.dy * 10);
          fx.fluff(e.x, e.y, 20, 0xb9c48a, 250, 1.1);
          fx.stitchRing(e.x, e.y, 8, 64, [0xb9c48a, 0xf3e6cf], 0.42, 1.1);
          break;
        }
        this.hurt = 1;
        this.aber = 0.09;
        this.bump(e.took > 1 ? 0.8 : 0.6, e.dx * 16, e.dy * 16);
        // (The wadding flies clear of her: she has to be seen.)
        this.struck = 0;
        fx.fluff(e.x + e.dx * 22, e.y + e.dy * 22, 8 * Math.min(3, e.took), 0xffffff, 330, 0.85);
        // One is what anything costs. More than one is said.
        if (e.took > 1) this.numbers.add(`-${e.took}`, e.x, e.y - 44, 38, 0xff7a66, { life: 1.15, vy: -46, punch: 1.3 });
        fx.burst(e.x, e.y, 10, [0xf3e6cf, 0x9fc4e8, 0xd2332e], 300);
        break;
      case 'die!':
        this.bump(0.8);
        fx.fluff(e.x, e.y, 30, 0xffffff, 260, 1.2);
        break;
      case 'heal':
        fx.spark({ kind: Glow.Ring, x: this.w.player.x, y: this.w.player.y, w0: 8, w1: 46, color: 0xffb0a0, life: 0.5, a: 0.8, p: 0.2 });
        break;
      case 'pickup':
        fx.spark({ kind: Glow.Glint, x: e.x, y: e.y, w0: 16, w1: 3, rot: 0.4, color: 0xffd98a, life: 0.2, hdr: 2 });
        break;
      default:
        break;
    }
  }

  // Loose strands that whip away when something comes undone.
  private strands: { p: Float32Array; v: Float32Array; n: number; t: number; life: number; color: Rgb }[] = [];
  private unravel(x: number, y: number, cols: readonly Rgb[], n: number, vx: number, vy: number): void {
    for (let k = 0; k < n; k++) {
      const m = 11, p = new Float32Array(m * 2), v = new Float32Array(m * 2);
      const a0 = this.rng.angle(), curl = this.rng.pick([-1, 1]) * this.rng.range(0.55, 0.95);
      for (let i = 0; i < m; i++) {
        const a = a0 + i * curl, r = 3 + i * 1.3;
        p[i * 2] = x + Math.cos(a) * r;
        p[i * 2 + 1] = y + Math.sin(a) * r;
        const s = 60 + i * 24;
        v[i * 2] = Math.cos(a0 + i * 0.12) * s + vx * 0.4 + this.rng.spread(30);
        v[i * 2 + 1] = Math.sin(a0 + i * 0.12) * s * 0.8 + vy * 0.4 + this.rng.spread(30);
      }
      this.strands.push({ p, v, n: m, t: 0, life: this.rng.range(0.7, 1.1), color: this.rng.pick(cols) });
    }
    if (this.strands.length > 60) this.strands.splice(0, this.strands.length - 60);
  }

  /** A length of thread that has come off: it whips once and lies down. */
  looseStrand(x0: number, y0: number, x1: number, y1: number, k: number, color: Rgb = RED): void {
    const d = dist(x0, y0, x1, y1) || 1, m = clamp(Math.round(d / 12), 4, 24), p = new Float32Array(m * 2), v = new Float32Array(m * 2);
    // One flick for the whole length of it: every bit shares the same wave, the free end most.
    const nx = -(y1 - y0) / d, ny = (x1 - x0) / d, tx = (x1 - x0) / d, ty = (y1 - y0) / d, A = this.rng.pick([-1, 1]) * this.rng.range(340, 520) * k, B = this.rng.range(180, 320) * k, ph = this.rng.range(-0.6, 0.6);
    for (let i = 0; i < m; i++) {
      const u = 1 - i / (m - 1), wave = A * Math.sin(1.5 * Math.PI * u + ph) * (0.3 + u);
      p[i * 2] = lerp(x0, x1, 1 - u);
      p[i * 2 + 1] = lerp(y0, y1, 1 - u) - 6;
      v[i * 2] = nx * wave + tx * B * u + this.rng.spread(26);
      v[i * 2 + 1] = ny * wave + ty * B * u + this.rng.spread(26);
    }
    this.strands.push({ p, v, n: m, t: 0, life: 0.9, color });
  }
  /** The far end of the thread, running off toward what is left of it. */
  private going: { x0: number; y0: number; x1: number; y1: number; t: number }[] = [];

  /** Flowers along a line, as if something had been mended there. */
  sproutAt(x: number, y: number, w: number, n: number): void {
    const kinds = this.posies;
    for (let i = 0; i < n; i++) this.flowers.push({ sprite: this.rng.pick(kinds), x: x + this.rng.spread(w / 2), y: y + this.rng.pick([-1, 1]) * this.rng.range(44, 66), rot: this.rng.spread(0.5), size: this.rng.range(0.6, 1), t: -this.rng.next() * 0.5 });
  }

  private sprout(t: Tear, n: number): void {
    const kinds = this.posies;
    for (let i = 0; i < n; i++) {
      const u = this.rng.spread(t.len * 0.62), v = this.rng.spread(1);
      const off = Math.sign(v) * (13 + Math.abs(v) ** 1.6 * 62);
      this.flowers.push({ sprite: this.rng.pick(kinds), x: t.x + t.dx * u - t.dy * off, y: t.y + t.dy * u + t.dx * off, rot: this.rng.spread(0.5), size: this.rng.range(0.7, 1.15), t: -0.12 - Math.abs(off) * 0.006 - this.rng.next() * 0.25 });
    }
  }

  /** Patches that have just done something, popping up where they did it. */
  private pats: { n: string; x: number; y: number; t: number }[] = [];
  private readonly patAt = new Map<string, number>();
  private toasts: { id: PatternId; and?: PatternId; mult: number; x: number; y: number; t: number; life: number; small: boolean; /** What it would have been. */ nearly?: boolean }[] = [];
  /** Nobody is counting: what a thread was and what it came to are not said. */
  nameless = false;
  /** Whether sums are any use to anybody yet. */
  sums = false;
  /** What the last pull came to: so many, times so much. */
  /** What is written in the world is written larger on a small piece of glass, or held upright, where there is more of the world on it: about thirteen of its own dots to a capital, at the least. */
  private big = 1;
  /** CSS pixels at the foot of the glass that somebody has their thumbs on. */
  below = 0;
  private wide = true;
  /** The square lies one way and the glass the other: it was laid out standing up, or lying down, and then somebody turned the telephone round. */
  get askew(): boolean {
    const a = this.w.arena, r = this.r;
    return !this.fit && (r.viewW > r.viewH ? a.h > a.w && a.h > r.viewH * 1.6 : a.w > a.h && a.w > r.viewW * 1.7);
  }
  /** Everything written in the world just now, where it is: anybody else with something to say had better say it somewhere else. */
  readonly words: { x: number; y: number; w: number; h: number }[] = [];
  private adding: { x: number; y: number; t: number; dur: number; chips: number; mult: number; /** How much of it a tear took that wanted something else. */ cut: number } | null = null;
  private drawSum(b: Renderer['batch'], dt: number, down: number): void {
    const q = this.adding;
    if (!q) return;
    q.t += dt;
    if (q.t > 1.45) {
      this.adding = null;
      return;
    }
    const on = this.shown(), k = clamp01(q.t / q.dur), a = Math.min(1, q.t / 0.06) * clamp01((1.45 - q.t) / 0.3), pop = Math.max(0, 1 - Math.abs(q.t - q.dur) / 0.1), s = 0.56 * this.big * (1 + 0.24 * pop);
    const c = String(Math.round(q.chips * (1 - (1 - k) ** 2))), m = times(1 + (q.mult - 1) * clamp01((k - 0.25) / 0.75) ** 1.4), x = '×';
    // On a tear that wanted another figure, and hardly felt this one, that is the last thing it is multiplied by; and if somebody is holding it open, by nothing.
    const cut = q.cut < 1 ? String(q.cut) : '', xw = textWidth(x, s * 1.45) + 16 * s, tw = cut ? textWidth(cut, s) + xw : 0;
    const cw = textWidth(String(Math.round(q.chips)), s), mw = textWidth(times(q.mult), s), half = (cw + mw + xw + tw) / 2;
    const px = clamp(q.x, on.x0 + half + 6, Math.max(on.x0 + half + 6, on.x1 - half - 6)), y = q.y - Math.min(q.t, 1.25) * 16 + down, mid = px - half + cw + xw / 2;
    this.backing(b, px, y, half * 2, s, 0.42 * a);
    drawText(b, c, mid - xw / 2 - textWidth(c, s) / 2, y, s, 0xfff1d6, a, 0, 0.1 + pop * 0.6);
    drawText(b, x, mid, y + 5 * s, s * 1.45, 0xfff1d6, a, 0, 0.1);
    drawText(b, m, mid + xw / 2 + textWidth(m, s) / 2, y, s, 0xffc46a, a, 0, 0.25 + pop * 0.8);
    if (cut && k > 0.6) {
      const ink = q.cut ? 0xff7a62 : COLD;
      drawText(b, x, mid + xw + mw, y + 5 * s, s * 1.45, ink, a, 0, 0.1);
      drawText(b, cut, mid + xw * 1.5 + mw + textWidth(cut, s) / 2, y, s, ink, a, 0, 0.3 + pop * 0.6);
    }
  }
  private blanks: { x0: number; y0: number; x1: number; y1: number; t: number }[] = [];
  /** What to call out: "Matched Star ×7", and WHIPSTITCH on a line of its own. */
  private callLines(hits: readonly PatternHit[]): { id: PatternId; and?: PatternId; mult: number }[] {
    const of = (k: string): PatternHit | undefined => hits.find((h) => PATTERNS[h.id].kind === k);
    const set = of('set'), shape = of('shape'), out: { id: PatternId; and?: PatternId; mult: number }[] = [];
    if (shape) out.push({ id: shape.id, and: set?.id, mult: shape.mult + (set?.mult ?? 0) });
    else if (set) out.push({ id: set.id, mult: set.mult });
    if (of('finish')) out.push({ id: 'whipstitch', mult: 0 });
    return out;
  }

  // ------------------------------------------------------------------ frame

  private static rehearsed = false;
  /** One of everything, drawn where nobody can see it. The first of each kind takes the machine a while, and ought not to be the first warning of somebody's life. */
  private rehearse(cv: readonly [number, number, number, number]): void {
    WorldView.rehearsed = true;
    const far = 1e6, rb = this.ribbons;
    rb.drawTear(cv, far, far, 0, 100, 1, 1, 0, 0xffffff, 0, 0);
    for (let i = 0; i < 2; i++) rb.drawChalk(cv, 1, [far, far, 10, 0], [0, 0], 0.5, 0, 0xffffff);
    this.r.glow(Glow.Disc, far, far, 1, 1, 0, 0xffffff, 0.01, 0, 1, 1);
  }

  /** Length of the frame being drawn, in seconds. */
  private dt = 1 / 60;
  /** Moves everything cosmetic forward without drawing. */
  advance(dt: number, px = this.w.player.x, py = this.w.player.y): void {
    const r = this.r, w = this.w, p = w.player;
    this.t += dt;
    this.dt = this.rig.dt = dt;
    r.time = this.t;
    // Smoothed action envelopes.
    const lunging = p.state === 'lunge';
    this.lunge = lunging ? 1 : damp(this.lunge, 0, 16, dt);
    this.land = damp(this.land, 0, 9, dt);
    this.pull = damp(this.pull, 0, 6, dt);
    this.hurt = damp(this.hurt, 0, 2.6, dt);
    this.struck += dt;
    this.aber = damp(this.aber, 0, 7, dt);
    this.loopFlash = damp(this.loopFlash, 0, 3, dt);
    this.lean = damp(this.lean, this.leaning ? this.leaning.by : clamp(p.vx / 252, -1, 1) * 0.12, this.leaning ? 4 : 10, dt);

    // Cloth reacts to feet.
    this.cloth.weigh(px, py + 10, 46, 5.5, dt);
    for (const e of w.enemies) if (!e.hidden && !e.def.flying) this.cloth.weigh(e.x, e.y + 6, e.r * 2.4, 2 + e.mass * 0.9, dt);
    // Somebody underneath: the cloth goes up over him.
    for (const h of w.hazards) if (h.kind === 'garden-hump' && !h.dead) this.cloth.weigh(h.x, h.y, 60, -8 * h.data, dt);
    if (lunging) this.cloth.drag(px, py, 60, p.ldx * 2600 * dt, p.ldy * 2600 * dt);
    this.stepTears(dt);
    for (const q of this.swells) {
      q.t += dt;
      const R = 120 + q.t * 1500, n = 14;
      for (let i = 0; i < n; i++) this.cloth.weigh(q.x + Math.cos((i / n) * TAU) * R, q.y + Math.sin((i / n) * TAU) * R, 120, -26 * q.k * (1 - q.t / 0.75), dt);
    }
    this.swells = this.swells.filter((q) => q.t < 0.75);
    this.cloth.update(dt);
    this.fx.update(dt);
    this.numbers.update(dt);

    // Camera: leads slightly toward the aim, widens for long threads.
    const a = w.arena;
    let ext = 0;
    for (const n of w.thread.strokes) ext = Math.max(ext, dist(n.x0, n.y0, px, py));
    // Bosses share the frame.
    let bx = 0, by = 0, bn = 0, head = 1e9;
    for (const e of w.enemies) if (e.boss && !e.dead) {
      bx += e.x;
      by += e.y;
      bn++;
      // (They are all a good deal taller than they are wide.)
      if (!e.hidden) head = Math.min(head, e.y - (e.def.tall ?? e.r * 2.6 + 40));
    }
    if (bn) {
      bx /= bn;
      by /= bn;
      ext = Math.max(ext, dist(bx, by, px, py) * 1.1);
      this.felled = { x: bx, y: by - 125, k: 0 };
    } else if (this.felled && w.boss && w.boss.hp <= 0) {
      // It is over: have a proper look at what is left.
      this.gaze = this.felled;
      this.felled.k = Math.min(0.72, this.felled.k + dt * 0.8);
    }
    const both = head < 1e8 ? clamp((r.viewH - 70) / (py + 70 - head), 0.74, 1) : 1;
    const lying = !bn && this.askew;
    const lead = this.calm ? 0 : 46;
    let gx = px + Math.cos(p.aim) * lead, gy = py + Math.sin(p.aim) * lead * 0.8, holes = 0, hx = 0, hy = 0;
    if (!bn && !this.fit) for (const t of w.tears) if (t.open && !t.dead) {
      hx += t.x;
      hy += t.y;
      holes++;
    }
    // So do holes in the floor: one leans toward them a little.
    if (holes) {
      gx = lerp(gx, hx / holes, 0.24);
      gy = lerp(gy, hy / holes, 0.24);
    }
    /** How far there is to go, at such a distance. The foot of the glass may be under somebody's thumbs, and upright the hearts and the knob are above the cloth and not beside it: it keeps clear of both, as far as there is room to. */
    const edge = bn ? 190 : 70, dot = r.viewH / window.innerHeight, crown = r.viewH > r.viewW ? 58 : 0, side = (x: number, z: number): number => {
      const m = Math.max(0, a.w / 2 + 70 - r.viewW / z / 2);
      return clamp(x, -m, m);
    }, lift = (y: number, z: number): number => {
      const vh = r.viewH / z, up = vh / 2 - a.h / 2 - Math.max(edge, 70 + (crown * dot) / z), down = a.h / 2 + Math.max(edge, 70 + (this.below * dot) / z) - vh / 2;
      return up > down ? (up + down) / 2 : clamp(y, up, down);
    };
    let zoomT = this.fit ? Math.min(1.08, r.viewW / (a.w + 90), r.viewH / (a.h + 210)) : Math.min(both, lying ? 0.8 : 2, this.calm ? (bn ? 0.84 : clamp(r.viewW / (a.w + 20), 0.78, 0.94)) : clamp(1.08 - Math.max(0, ext - 260) * 0.0006, bn ? 0.8 : 0.86, bn ? 1 : 1.08));
    // Nobody can plan what they cannot see: a step back for as long as one of them is out of the picture, and no further than that helps.
    if (holes && !this.calm) {
      const least = Math.min(zoomT, lying ? 0.6 : r.viewW > r.viewH ? 0.78 : 0.9);
      for (let z = zoomT; ; z -= 0.03) {
        const cx = side(gx, z), cy = lift(gy, z), hw = r.viewW / z / 2 - 30, hh = r.viewH / z / 2 - 34, y0 = (crown * dot) / z - hh, y1 = hh - (this.below * dot * 0.6) / z;
        zoomT = Math.max(least, z);
        if (z <= least || w.tears.every((t) => !t.open || t.dead || (Math.abs(t.x - cx) < hw && t.y - cy > y0 && t.y - cy < y1))) break;
      }
    }
    this.cam.zoom = damp(this.cam.zoom, zoomT, 2.4, dt);
    const zoom = this.cam.zoom, vh = r.viewH / zoom;
    // Its face, clear of its own name, and her feet: as much of both as will go in.
    const top = head - 70 / zoom + vh / 2, foot = py + 70 - vh / 2;
    let tx = gx, ty = gy;
    if (bn) {
      tx = lerp(tx, bx, 0.36);
      ty = lerp(ty, by - 30, 0.36);
      if (head < 1e8) ty = foot < top ? clamp(ty, foot, top) : Math.max(foot, Math.min(ty, top));
    }
    tx = side(tx, zoom);
    ty = lift(ty, zoom);
    if (this.gaze) {
      tx = lerp(tx, side(this.gaze.x, zoom), this.gaze.k);
      ty = lerp(ty, lift(this.gaze.y, zoom), this.gaze.k);
    }
    if (this.fit) {
      tx = 0;
      ty = -34 / this.cam.zoom;
    }
    if (this.fixedCam) {
      tx = this.fixedCam.x;
      ty = this.fixedCam.y;
      this.cam.zoom = this.fixedCam.zoom;
    }
    // (Turned on its side in the middle of things: she is there at once, wherever that is now.)
    const turned = r.viewW > r.viewH;
    if (this.t < 0.1 || turned !== this.wide) {
      this.cam.x = tx;
      this.cam.y = ty;
      // Rooms open from close in, as if you had just dropped through the map.
      this.cam.zoom = this.fixedCam?.zoom ?? zoomT * (this.calm || this.t >= 0.1 ? 1 : 1.32);
      this.wide = turned;
    }
    const calm = !this.fixedCam && (lunging || p.sinceLunge < 0.07) ? 1.1 : 4.4;
    this.cam.x = damp(this.cam.x, tx, calm, dt);
    this.cam.y = damp(this.cam.y, ty, calm, dt);
    this.shake = Math.max(0, this.shake - dt * 1.9);
    this.kickX = damp(this.kickX, 0, 13, dt);
    this.kickY = damp(this.kickY, 0, 13, dt);
  }

  /** The colour comes back, all of it, from here. */
  flourish(x: number, y: number): void {
    this.blooms.push({ x, y, r: 10, max: 2600, v: 900 });
    this.sproutAt(x, y, 300, 26);
    this.cloth.pinch(x, y, 200, 900);
    this.bump(0.4);
  }
  /** What is on show, less the edges where the hearts and the pockets are. */
  private shown(): { x0: number; y0: number; x1: number; y1: number } {
    const c = this.r.cam, w = this.r.viewW / c.zoom / 2, h = this.r.viewH / c.zoom / 2;
    return { x0: c.x - w + 16 / c.zoom, x1: c.x + w - 16 / c.zoom, y0: c.y - h + 62 / c.zoom, y1: c.y + h - 52 / c.zoom };
  }

  /** `alpha` blends between the previous and current simulation tick; `dt` is real seconds. */
  frame(alpha: number, dt: number, opts: { hud?: boolean } = {}): void {
    const r = this.r, w = this.w, p = w.player;
    const X = (e: { x: number; px: number }): number => lerp(e.px, e.x, alpha);
    const Y = (e: { y: number; py: number }): number => lerp(e.py, e.y, alpha);
    const px = X(p), py = Y(p);
    this.advance(dt, px, py);
    this.words.length = 0;
    this.numbers.big = this.big = clamp((0.86 * r.viewH) / (window.innerHeight * this.cam.zoom), 1, 1.55);
    const sh = this.shake * this.shake * 17;
    const c = r.cam;
    c.x = this.cam.x;
    c.y = this.cam.y;
    c.zoom = this.cam.zoom;
    c.sx = noise1(this.t * 27, 1) * sh + this.kickX;
    c.sy = noise1(this.t * 27, 2) * sh + this.kickY;
    r.post.aberration = this.aber * (this.calm ? 0 : this.flashes);
    r.post.hurt = this.hurt * 0.85 * (0.25 + 0.75 * this.flashes) + (p.hp <= 1 && p.state !== 'dead' ? 0.24 + 0.17 * this.flashes * this.heart ** 1.5 : 0);

    // ---- materials
    const cv = r.camVec(), b = r.batch, rb = this.ribbons;
    rb.cloth = this.floor;
    r.beginMaterials();
    let nb = 0;
    for (const bl of this.blooms) {
      bl.r = Math.min(bl.max, bl.r + bl.v * dt * (0.35 + 0.65 * (1 - bl.r / bl.max)));
      if (nb < 16) this.bloomArr.set([bl.x, bl.y, bl.r, 1], nb++ * 4);
    }
    // Forgotten cloth keeps a little of what it was, so that each place is itself before it is mended as well as after.
    r.drawFloor(this.floor, this.cloth, this.faded, this.bloomArr, nb, { tex: this.floor.target.tex[0]!, x0: 0, y0: 0, w: 0, h: 1, keep: this.keep });

    // flowers that grew
    for (const f of this.flowers) {
      f.t += dt;
      const k = clamp01(f.t / 0.42);
      if (k <= 0) continue;
      const s = f.size * (k < 1 ? 1 + 0.35 * Math.sin(k * Math.PI) - (1 - k) ** 2 : 1);
      const d = this.cloth.sample(f.x, f.y);
      b.draw(f.sprite, f.x + d[0], f.y + d[1], { rot: f.rot + (1 - k) * 1.2 + Math.sin(this.t * 1.7 + f.x) * 0.05, sx: Math.max(0.01, s) });
    }
    const mo = this.motif;
    if (mo && mo.k > 0) {
      const u = mo.k * mo.stages, i = Math.min(mo.stages, Math.floor(u) + 1), f = u - (i - 1), [x, y] = this.onCloth(mo.x, mo.y), pop = 1 + 0.05 * Math.sin(Math.min(1, f * 2.5) * Math.PI);
      b.draw(`motif/${mo.id}/${i}`, x, y, { sx: 1.12 * pop, glow: 0.06 });
    }
    this.ground?.(b, this.t, this.onCloth);
    b.flush(cv);

    if (!WorldView.rehearsed) this.rehearse(cv);
    for (const t of w.tears) rb.drawTear(cv, t.x, t.y, t.ang, t.len, t.gape * (1 + this.gulp(t.id) + (t.swell > 0 ? 0.75 * (1 - t.swell / SWELL) + 0.1 * Math.sin(this.t * 40) : 0)), t.id * 7.3, this.t, 0xe8dcc0, 0x140d22, 0x5a4a8a);
    this.drawEyelets(b);
    b.flush(cv);
    const mark = this.pale ? 0x2f5cc0 : 0xe4f4ff;
    for (const ch of w.chalks) {
      const k = clamp01(ch.t / ch.dur);
      if (ch.kind === 'line') rb.drawChalk(cv, 0, [ch.x, ch.y, ch.x2, ch.y2], [ch.w, 0], k, this.t, mark, this.pale);
      else if (ch.kind === 'circle') rb.drawChalk(cv, 1, [ch.x, ch.y, ch.r, 0], [0, 0], k, this.t, mark, this.pale);
      else rb.drawChalk(cv, 2, [ch.x, ch.y, ch.r, 0], [ch.ang, ch.half], k, this.t, mark, this.pale);
    }

    for (const hz of w.hazards) {
      const art = HAZARD_ART.get(hz.kind);
      if (hz.dead) continue;
      if (hz.kind === 'mat') {
        const k = hz.r / 60, left = hz.dur - hz.t, z = Math.min(1, hz.t / 0.16) * (left < 0.4 ? left / 0.4 : 1);
        const [mx, my] = this.onCloth(hz.x, hz.y);
        b.draw('fx/mat', mx, my, { sx: k * (0.7 + 0.3 * z), a: z, rot: 0.2 });
        continue;
      }
      if (!art) continue;
      const [hx, hy] = this.onCloth(hz.x, hz.y);
      this.rig.at(b, hx, hy, 1, 1, 0, {});
      art.draw(this.rig, hz, this.t, w);
    }
    b.flush(cv);

    // shadows
    for (const q of w.props) {
      const k = PROP_ART.get(q.def.id)?.shadow ?? 1;
      if (!q.dead && k > 0) b.shadow('blob', X(q) + 5, Y(q) + q.r * 0.55, { sx: (q.r / 13) * k, sy: (q.r / 11) * k }, 0.42, 1.4);
    }
    for (const e of w.enemies) {
      if (e.hidden) continue;
      const s = (e.r / 13) * this.emergeK(e) * (CREATURE_ART.get(e.def.id)?.shadow ?? 1), f = e.def.flying ? 0.7 : 1;
      if (s <= 0) continue;
      b.shadow('blob', X(e) + (e.def.flying ? 9 : 3), Y(e) + e.r * 0.62 + (e.def.flying ? 9 : 0), { sx: s * f, sy: s * f }, e.def.flying ? 0.26 : 0.4, 1.6);
    }
    for (const s of w.shots) b.shadow('blob', X(s) + 4, Y(s) + 9, { sx: s.r / 17, sy: s.r / 15 }, 0.3, 1.4);
    // On pale cloth a cold light shows nothing: ring each one in its own shade.
    if (this.pale) for (const s of w.shots) if (!s.strung) b.shadow('blob', X(s), Y(s) - 6, { sx: s.r / 7.5, sy: s.r / 7.5, }, 0.62, 1.1);
    for (const k of w.pickups) b.shadow('blob', X(k) + 2, Y(k) + 6, { sx: 0.45 }, 0.3, 1.2);
    b.shadow('blob', px + 3, py + 21, { sx: 1.05 + this.lunge * 0.5, sy: 1.0 }, 0.42, 1.6);
    b.flush(cv);

    // thread
    for (const hz of w.hazards) if (hz.kind === 'embers' && !hz.dead) {
      const k = 1 - hz.t / hz.dur, d = dist(hz.x, hz.y, hz.x2, hz.y2), m = Math.max(1, Math.round(d / 13));
      for (let i = 0; i < m; i++) {
        const u0 = (i + 0.2) / m, u1 = (i + 0.8) / m, f = 0.5 + 0.5 * Math.sin(this.t * 17 + i * 2.1 + hz.x);
        this.buf.set([lerp(hz.x, hz.x2, u0), lerp(hz.y, hz.y2, u0) - 3, lerp(hz.x, hz.x2, u1), lerp(hz.y, hz.y2, u1) - 3 - f * 3]);
        rb.strand(this.buf, 2, 1.6 + f * 1.4 * k, mix(0x7d1a1e, 0xffb14a, f * k), k, 0.3 * k);
      }
    }
    for (const t of w.tears) if (t.warden && !t.warden.dead && !t.dead && !t.warden.yank) this.cord(rb, t.x, t.y, X(t.warden), Y(t.warden));
    if (w.fallen) this.drawFallen(rb, w.fallen, alpha);
    this.drawThread(rb, px, py, alpha);
    this.drawFigures(rb);
    rb.flush(cv);

    // sorted actors
    const list: { y: number; f: () => void }[] = [];
    for (const q of w.props) if (!q.dead) list.push({ y: Y(q) + q.r * 0.4, f: () => this.drawProp(q, X(q), Y(q)) });
    for (const e of w.enemies) if (!e.hidden) list.push({ y: Y(e) + e.r * 0.4 + (e.def.flying ? 14 : 0), f: () => this.drawEnemy(e, X(e), Y(e)) });
    for (const s of w.shots) list.push({ y: Y(s) + 4, f: () => this.drawShot(s, X(s), Y(s)) });
    for (const k of w.pickups) {
      const hop = Math.abs(Math.sin(Math.min(k.t * 5, Math.PI * 1.5))) * 12 * Math.max(0, 1 - k.t);
      const nm = k.kind === 'button' ? (k.value >= 5 ? 'pick/button5' : 'pick/button1') : 'pick/stuffing';
      list.push({ y: Y(k), f: () => b.draw(nm, X(k), Y(k) - 3 - hop + Math.sin(this.t * 3 + k.seed * 9) * 1.5, { rot: Math.sin(this.t * 2 + k.seed * 20) * 0.25, sx: Math.min(1, k.t * 6), glow: 0.12 }) });
    }
    this.pinned.length = 0;
    this.drawTags(b, false);
    list.push({ y: py + 14, f: () => this.drawPlayer(px, py) });
    list.sort((m, n) => m.y - n.y);
    this.fx.drawBits(b, false);
    for (const l of list) l.f();
    b.flush(cv);
    this.drawLengths(rb);
    this.drawStitchMarks(rb);
    this.drawWhips(rb);
    this.drawStrands(rb, dt);
    this.strings?.(rb, this.t);
    rb.flush(cv);
    this.fx.drawBits(b, true);
    this.drawTags(b, true);
    this.drawStrains(b);
    this.numbers.draw(b, this.shown());
    if (opts.hud !== false) {
      this.drawRest(b, px, py);
      this.drawAim(b, px, py);
      this.drawEdges(b);
      this.drawPips(b, px, py, dt);
      this.drawTally(b, px, py, dt);
    }
    this.drawToasts(b, dt);
    this.drawCry(b, dt);
    this.overlay?.(b, this.t);
    b.flush(cv);

    this.lights(px, py);
    this.lamps?.(r, this.t);
    this.fx.drawSparks(r);
    this.worldGlow(px, py);
    r.finish();
  }

  private onCloth = (x: number, y: number): readonly [number, number] => {
    const d = this.cloth.sample(x, y);
    return [x + d[0], y + d[1]];
  };

  private emergeK(e: Enemy): number {
    if (e.toss && !e.toss.hop) return e.scale * (0.45 + 0.55 * smoothstep(0, 0.45, 1 - e.emerge / e.toss.dur));
    return e.scale * (e.emerge > 0 && !e.toss ? 0.35 + 0.65 * smoothstep(0.55, 0, e.emerge) : 1);
  }
  /** Height above the cloth while being thrown out of a tear. */
  private loft(e: Enemy): number {
    return e.toss ? Math.sin(Math.PI * clamp01(1 - e.emerge / e.toss.dur)) * (e.toss.hop ? 26 : 74) : 0;
  }

  private drawEnemy(e: Enemy, x: number, y: number): void {
    const b = this.r.batch, art = CREATURE_ART.get(e.def.id);
    const k = this.emergeK(e);
    const st = e.stun > 0 && !e.yank ? Math.sin(this.t * 34 + e.id) * 0.1 : 0;
    const strung = e.strung > 0 ? Math.sin(this.t * 22 + e.id * 3) * (1.3 + 3.4 * Math.min(1, e.n['fuse'] ?? 0)) : 0;
    const spin = e.yank ? this.t * 13 + e.id : st;
    const flash = e.flash > 0 ? e.flash / 0.12 : 0;
    y -= this.loft(e);
    this.rig.at(b, x + strung, y, k, Math.cos(e.face) < 0 ? -1 : 1, spin, { flash: flash * (e.boss ? 0.22 : 0.6), fade: 0, a: e.toss ? 1 : e.emerge > 0.45 ? (0.55 - e.emerge) * 10 : 1 });
    if (art) art.rig(this.rig, e, this.t, this.w);
    else this.rig.part('lint/body', 0, -4);
    if (e.hp < e.maxHp && e.tough && !e.boss) this.hpBar(x, y - e.r * e.scale - 22, e.hp / e.maxHp, e.r * 1.5);
  }

  private hpBar(x: number, y: number, k: number, w: number): void {
    this.r.glow(Glow.Solid, x, y, w + 2, 3.4, 0, 0x120c1a, 0.85, 0, 0);
    this.r.glow(Glow.Solid, x - w * (1 - k), y, w * k, 2, 0, 0xffc46a, 1, 0, 0, 1.4);
  }

  private drawShot(s: Shot, x: number, y: number): void {
    const art = SHOT_ART.get(s.kind) ?? SHOT_ART.get('pin')!;
    const rot = art.turn === 'spin' ? this.t * 5 + s.id : art.turn === 'aim' ? (s.strung ? s.spin : Math.atan2(s.vy, s.vx)) : 0;
    this.r.batch.draw(`shot/${art.kind}`, x, y - 6, { rot, sx: (s.r / art.r) * Math.min(1, s.age * 9), glow: s.strung ? 0.1 : 0.55 });
  }

  private drawProp(q: Prop, x: number, y: number): void {
    const art = PROP_ART.get(q.def.id);
    if (!art) return;
    this.rig.at(this.r.batch, x, y, 1, 1, 0, {});
    art.draw(this.rig, q, this.t, this.w);
  }

  private pose: DollPose = { x: 0, y: 0, aim: 0, face: 0, run: 0, walk: 0, lunge: 0, lungeAng: 0, land: 0, hurt: 0, pull: 0, dead: 0, t: 0, lean: 0, scale: 1 };
  private run = 0;
  private deadT = 0;
  private sat = 0;
  private drawPlayer(x: number, y: number): void {
    const p = this.w.player, q = this.pose;
    this.run = damp(this.run, p.moving && p.state === 'free' ? 1 : 0, 14, this.dt);
    if (p.state === 'dead' || this.asleep) this.deadT = Math.min(3, this.deadT + this.dt);
    else this.deadT = Math.max(0, Math.min(0.6, this.deadT) - 2.5 * this.dt);
    q.x = x;
    q.y = y - 4;
    q.aim = p.aim;
    q.run = this.run;
    q.walk = p.walk;
    // Flat out along the needle for exactly as long as she is, then down on her feet with a bump.
    q.lunge = clamp01((this.lunge - 0.5) * 2);
    q.lungeAng = Math.atan2(p.ldy, p.ldx);
    q.land = q.lunge > 0.02 ? 0 : this.land;
    q.hurt = Math.max(0, 1 - p.hurtT * 3);
    q.pull = this.pull;
    q.dead = this.deadT;
    this.sat = damp(this.sat, this.sitting ? 1 : 0, 9, this.dt);
    q.sit = this.sat;
    if (this.sitting) q.aim = 0.9;
    if (this.leaning) q.aim = this.leaning.aim;
    q.t = this.t;
    q.lean = this.lean;
    const blink = p.iframes > 0 && p.hurtT < 1.2 && Math.sin(this.t * 38) > 0.2 ? 0.45 : 1;
    const o = drawDoll(this.rig, this.r.batch, q, { a: this.struck < 0.12 ? 1 : blink, flash: this.struck < 0.07 ? 0.9 : 0 });
    this.tipX = o.eyeX;
    this.tipY = o.eyeY;
  }

  // ------------------------------------------------------------------ thread

  private buf = new Float32Array(2 * 640);
  private bn = 0;

  private seg(ax: number, ay: number, bx: number, by: number, sl: Slack | undefined, taut: number): void {
    const d = dist(ax, ay, bx, by), m = clamp(Math.ceil(d / 11), 2, 34);
    const nx = d > 0 ? -(by - ay) / d : 0, ny = d > 0 ? (bx - ax) / d : 0;
    const age = sl ? this.t - sl.t0 : 1, seed = sl?.seed ?? 0;
    const vib = (sl?.amp ?? 0) * Math.exp(-age * 6.5) * Math.cos(age * 74);
    const loose = (1 - taut) * Math.min(1, age * 2.2) * Math.min(1, d / 120);
    for (let i = this.bn === 0 ? 0 : 1; i <= m; i++) {
      const u = i / m, s1 = Math.sin(u * Math.PI), s2 = Math.sin(u * TAU);
      const o = s1 * vib + (s1 * Math.sin(this.t * 1.6 + seed) * 4.5 + s2 * Math.cos(this.t * 2.1 + seed * 2) * 3.4) * loose;
      if (this.bn >= 638) return;
      this.buf[this.bn * 2] = ax + (bx - ax) * u + nx * o;
      this.buf[this.bn * 2 + 1] = ay + (by - ay) * u + ny * o - 6 + s1 * loose * 5;
      this.bn++;
    }
  }

  /** A lunge that went through nothing: basting. It holds, and it catches, but it draws no figure, and it looks it. */
  private baste(rb: Ribbons, col: Rgb): void {
    for (let i = 0; i + 1 < this.bn; i += 2) {
      const j = Math.min(this.bn - 1, i + 1);
      rb.strandShadow(this.buf.subarray(i * 2, j * 2 + 2), 2, 1.2, 3, 8, 0.26);
      rb.strand(this.buf.subarray(i * 2, j * 2 + 2), 2, 1.3, mix(col, 0xf3e6cf, 0.3), 0.85, 0);
    }
    this.bn = 0;
  }

  /** 0..1: how much of somebody else's thread is wound round this one (content/letters.ts). */
  private ply = 0;
  /** Two threads laid up into one: half of the turns go behind and half in front. */
  private twine(rb: Ribbons, hw: number, front: boolean): void {
    const step = 3, turn = 36, q = this.wound, amp = (hw + 2.4) * this.ply;
    let s = 0, m = 0;
    const flush = (): void => {
      if (m > 1) rb.strand(q, m, hw * 1.15, front ? 0x54688f : 0x36435e, 1, 0);
      m = 0;
    };
    for (let i = 1; i < this.bn; i++) {
      const ax = this.buf[i * 2 - 2]!, ay = this.buf[i * 2 - 1]!, bx = this.buf[i * 2]!, by = this.buf[i * 2 + 1]!, d = dist(ax, ay, bx, by);
      if (d < 0.01) continue;
      const nx = -(by - ay) / d, ny = (bx - ax) / d, n = Math.max(1, Math.round(d / step));
      for (let j = 0; j < n; j++) {
        const u = j / n, a = ((s + d * u) / turn) * TAU, o = Math.sin(a) * amp, on = Math.cos(a) > -0.12;
        if (on !== front) {
          flush();
          continue;
        }
        q[m * 2] = ax + (bx - ax) * u + nx * o;
        q[m * 2 + 1] = ay + (by - ay) * u + ny * o;
        if (++m > 30) flush();
      }
      s += d;
    }
    flush();
  }
  private readonly wound = new Float32Array(64);

  private emit(rb: Ribbons, hw: number, col: Rgb, glow: number): void {
    if (this.bn < 2) return;
    rb.strandShadow(this.buf, this.bn, hw, 4, 11, 0.34);
    if (this.ply > 0.02) this.twine(rb, hw, false);
    // A pale edge, for anyone to whom red on green is no use at all.
    if (this.outline) rb.strand(this.buf, this.bn, hw + 1.7, this.pale ? 0x2a1822 : 0xfff6e4, 1, 0.06);
    rb.strand(this.buf, this.bn, hw, col, 1, glow);
    if (this.ply > 0.02) this.twine(rb, hw, true);
    this.bn = 0;
  }

  private drawThread(rb: Ribbons, px: number, py: number, alpha: number): void {
    const th = this.w.thread, strokes = th.strokes, n = th.tally?.beads ?? 0;
    for (const k of this.slack.keys()) if (!strokes.includes(k)) this.slack.delete(k);
    const heat = clamp01((n - 2) / 7), tail = strokes.length >= this.w.stats.spool;
    const base = this.threadColor, col = mix(base, mix(base, 0xffb070, 0.45), heat * 0.8);
    const twin = this.w.stats.twin;
    const ex = this.tipX || px, ey = this.tipY || py;
    // Fill the loops very faintly so a closed ring reads as a trap.
    const line = th.polyline();
    this.bn = 0;
    this.ply = th.ply ? clamp01((this.w.t - th.ply) / 0.22) : 0;
    for (let i = 0; i < line.length; i++) {
      const a = line[i]!, st = strokes[a.k]!;
      let sl = this.slack.get(st);
      if (!sl) {
        sl = { t0: this.t, amp: 12, seed: hash1(this.slack.size * 31 + Math.round(st.x0)) * 9 };
        this.slack.set(st, sl);
      }
      const at = (q: (typeof line)[number]): [number, number] => (q.ent ? [lerp(q.ent.px, q.ent.x, alpha), lerp(q.ent.py, q.ent.y, alpha)] : [q.x, q.y]);
      const p0 = at(a), q = line[i + 1];
      const drawing = th.drawing && a.k === strokes.length - 1;
      if (q?.under) {
        // Between lunges the thread runs beneath the cloth: a faint dashed ridge that never counts.
        this.emit(rb, 1.75, col, this.threadGlow + heat * 0.12);
        const p1 = at(q), d = dist(p0[0], p0[1], p1[0], p1[1]), m = Math.max(1, Math.round(d / 12));
        for (let j = 0; j < m; j++) {
          const u0 = (j + 0.25) / m, u1 = (j + 0.75) / m;
          this.buf.set([lerp(p0[0], p1[0], u0), lerp(p0[1], p1[1], u0), lerp(p0[0], p1[0], u1), lerp(p0[1], p1[1], u1)]);
          rb.strand(this.buf, 2, 1.3, mix(col, 0x3a2a36, 0.35), 0.62, 0);
        }
        continue;
      }
      if (q && !(drawing && i === line.length - 2 && !q.ent)) {
        const p1 = at(q), idle = !drawing && !st.loaded;
        if (idle) this.emit(rb, 1.75, col, this.threadGlow + heat * 0.12);
        this.seg(p0[0], p0[1], p1[0], p1[1], sl, 0.55);
        if (idle) this.baste(rb, col);
      } else if (!q || drawing) {
        this.seg(p0[0], p0[1], ex, ey + 6, sl, Math.max(0.25, this.lunge * 0.9));
        break;
      }
      // The end that is about to slip loose frays and pales.
      if (tail && a.k === 0 && line[i + 1]?.k !== 0) this.emit(rb, 1.6, mix(col, 0xe9b7a4, 0.45 + 0.25 * Math.sin(this.t * 12)), 0);
    }
    this.emit(rb, 1.75, col, this.threadGlow + heat * 0.12);
    this.ply = 0;
    // The second line of a twin needle.
    if (twin) for (const s of strokes) {
      const live = th.drawing && s === strokes[strokes.length - 1];
      pieces(s, (ax, ay, bx, by) => {
        const l = dist(ax, ay, bx, by) || 1, nx = (-(by - ay) / l) * twin, ny = ((bx - ax) / l) * twin;
        this.bn = 0;
        this.seg(ax + nx, ay + ny, bx + nx, by + ny, this.slack.get(s), live ? 0.8 : 0.55);
        this.emit(rb, 1.5, mix(col, 0xf3e6cf, 0.18), this.threadGlow);
      });
    }
    for (const g of this.w.ghosts) for (const s of g.th.strokes) pieces(s, (ax, ay, bx, by) => {
      this.bn = 0;
      this.seg(ax, ay, bx, by, undefined, 0.7);
      rb.strand(this.buf, this.bn, 1.9, g.kind === 'shadow' ? 0x5a3f86 : 0xb0524a, Math.min(1, g.t * 2) * 0.8, 0.05);
      this.bn = 0;
    });
    // Stitches where the needle went in and out of the cloth.
    for (const s of strokes) for (const [x, y] of [[s.x0, s.y0], [s.x1, s.y1]] as const) {
      if (th.drawing && s === strokes[strokes.length - 1] && x === s.x1) continue;
      const d = dist(s.x0, s.y0, s.x1, s.y1) || 1, ux = ((s.x1 - s.x0) / d) * 6, uy = ((s.y1 - s.y0) / d) * 6;
      this.buf.set([x - ux, y - uy - 5, x + ux, y + uy - 5]);
      rb.strand(this.buf, 2, 2.2, mix(col, 0x5a0d12, 0.25), 1, 0);
    }
    // A little tail when nothing is strung: the thread is always part of her.
    if (!strokes.length) {
      this.bn = 0;
      const back = this.lunge > 0.1 ? Math.atan2(-this.w.player.ldy, -this.w.player.ldx) : 1.2 + Math.sin(this.t * 1.4) * 0.3 - this.lean * 5;
      const L = 24 + this.lunge * 90;
      for (let i = 0; i <= 9; i++) {
        const u = i / 9;
        this.buf[i * 2] = ex + Math.cos(back) * L * u + Math.sin(this.t * 5 + u * 5) * 3.6 * u;
        this.buf[i * 2 + 1] = ey + Math.sin(back) * L * u * 0.8 + Math.cos(this.t * 4.3 + u * 6) * 2.6 * u;
        this.bn++;
      }
      rb.strand(this.buf, this.bn, 1.5, this.threadColor, 1, 0.02 + this.threadGlow, 0.5);
      this.bn = 0;
    }
    // Pulls in flight.
    for (const y of this.yanks) {
      const c = y.c;
      y.t += this.dt;
      let far = null as (typeof c.flights)[number] | null;
      for (const q of c.flights) if (!q.landed && (!far || q.len > far.len)) far = q;
      this.bn = 0;
      if (far && !c.done) {
        const e = far.ent;
        const pts = far.path;
        this.buf[0] = lerp(e.px, e.x, alpha);
        this.buf[1] = lerp(e.py, e.y, alpha) - 6;
        this.bn = 1;
        // The slack comes out as it reels: remaining corners slide toward the straight line.
        const u0 = clamp01(far.s / far.len), k = clamp01(((c.t - c.taut) / Math.max(0.01, far.at)) * 1.35) * 0.85;
        let acc = 0;
        for (let i = 2; i < pts.length; i += 2) {
          acc += dist(pts[i - 2]!, pts[i - 1]!, pts[i]!, pts[i + 1]!);
          if (acc > far.s + 2 && this.bn < 600) {
            const u = clamp01((acc / far.len - u0) / Math.max(0.01, 1 - u0));
            this.buf[this.bn * 2] = lerp(pts[i]!, lerp(e.x, c.ax, u), k);
            this.buf[this.bn * 2 + 1] = lerp(pts[i + 1]!, lerp(e.y, c.ay, u), k) - 6;
            this.bn++;
          }
        }
      }
      const k = clamp01(1 - y.t / 0.3);
      if (k > 0 && !c.done) {
        if (!this.bn) {
          this.buf[0] = c.ax;
          this.buf[1] = c.ay - 6;
          this.bn = 1;
        }
        this.buf[this.bn * 2] = lerp(c.ax, ex, k);
        this.buf[this.bn * 2 + 1] = lerp(c.ay - 6, ey, k);
        this.bn++;
      }
      this.ply = this.w.n['hersPull'] === c.id ? 1 : 0;
      this.emit(rb, 2.1, mix(this.threadColor, 0xffc08a, 0.4), 0.2 + this.threadGlow);
      this.ply = 0;
    }
    this.yanks = this.yanks.filter((y) => !y.c.done && y.t < 3);
  }

  /** The cord by which an elite holds its tear open. */
  private cord(rb: Ribbons, x0: number, y0: number, x1: number, y1: number): void {
    const m = 22;
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i <= m; i++) {
        const u = i / m, s = Math.sin(u * Math.PI), o = Math.sin(this.t * 3 + u * 9 + k * Math.PI) * 5 * s, d = dist(x0, y0, x1, y1) || 1;
        this.buf[i * 2] = lerp(x0, x1, u) - ((y1 - y0) / d) * o;
        this.buf[i * 2 + 1] = lerp(y0, y1, u) + ((x1 - x0) / d) * o - 5 + s * 10;
      }
      if (!k) rb.strandShadow(this.buf, m + 1, 2.6, 3, 9, 0.3);
      rb.strand(this.buf, m + 1, 2.2, k ? 0x8d7fc4 : 0x4a3d72, 1, 0.06);
    }
  }

  /** A thread knocked out of her hand: slack, and its loose end beckons. */
  private drawFallen(rb: Ribbons, f: NonNullable<World['fallen']>, alpha: number): void {
    const line = f.th.polyline(), k = clamp01(f.t / f.dur), blink = f.t < 0.6 ? 0.55 + 0.45 * Math.sin(this.t * 34) : 1, col = mix(this.threadColor, 0xffb070, 0.25);
    this.bn = 0;
    this.ply = f.th.ply ? 0.85 : 0;
    for (let i = 0; i + 1 < line.length; i++) {
      const p = line[i]!, q = line[i + 1]!;
      const X = (n: typeof p): number => (n.ent ? lerp(n.ent.px, n.ent.x, alpha) : n.x), Y = (n: typeof p): number => (n.ent ? lerp(n.ent.py, n.ent.y, alpha) : n.y);
      if (q.under) {
        if (this.bn > 1) {
          rb.strand(this.buf, this.bn, 1.7, col, blink, 0.08);
          if (this.ply) this.twine(rb, 1.7, true);
        }
        this.bn = 0;
        continue;
      }
      this.seg(X(p), Y(p), X(q), Y(q), { t0: this.t - 9, amp: 0, seed: i * 1.7 }, 0);
    }
    if (this.bn > 1) {
      rb.strandShadow(this.buf, this.bn, 1.7, 2, 5, 0.3);
      rb.strand(this.buf, this.bn, 1.7, col, blink, 0.08);
      if (this.ply) this.twine(rb, 1.7, true);
    }
    this.ply = 0;
    this.bn = 0;
    // The end to grab: a curl of thread, and a ring that closes as time runs out.
    for (let i = 0; i <= 12; i++) {
      const a = i * 0.62 + this.t * 2.4, r = 3 + i * 1.1;
      this.buf[i * 2] = f.x + Math.cos(a) * r;
      this.buf[i * 2 + 1] = f.y - 6 + Math.sin(a) * r * 0.75;
    }
    rb.strand(this.buf, 13, 2.4, HOT, 1, 0.35);
    const n = 20, R = 16 + 26 * k;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + this.t * 0.8, a1 = a0 + (TAU / n) * 0.55;
      this.buf.set([f.x + Math.cos(a0) * R, f.y + Math.sin(a0) * R * 0.9, f.x + Math.cos(a1) * R, f.y + Math.sin(a1) * R * 0.9]);
      rb.strand(this.buf, 2, 2.1, 0xffe2b0, blink, 0.25);
    }
  }

  /** Strain on its way from one figure to the next, by tear. */
  private readonly counts = new Map<number, { from: number; to: number; now: number; t: number; big: number }>();
  /** Tears that have just been struck and held: 1, and falling. */
  private readonly kicks = new Map<number, number>();
  /** How much wider, or narrower, than it is a tear is drawn just after being struck: shut for an instant, then open too far. */
  private gulp(id: number): number {
    const k = this.kicks.get(id);
    return k === undefined ? 0 : k > 0.66 ? -0.5 * ((1 - k) / 0.34) : 0.42 * (k / 0.66) * Math.cos((1 - k / 0.66) * 7);
  }
  private stepTears(dt: number): void {
    for (const t of this.w.tears) {
      // Drawing breath: the quilt is drawn in after it, more and more, until it all comes back out.
      if (t.swell > 0) this.cloth.pinch(t.x, t.y, Math.max(150, this.w.breath * 1.5), 1500 * dt * (1 + 2.4 * (1 - t.swell / SWELL)));
      const k = this.kicks.get(t.id);
      if (k !== undefined) {
        const next = k * Math.exp(-7 * dt);
        // (The first of it is the pull still pulling.)
        if (k > 0.66 && next <= 0.66) this.cloth.pinch(t.x, t.y, t.len * 1.4, -760);
        if (next < 0.01 || t.dead) this.kicks.delete(t.id);
        else this.kicks.set(t.id, next);
      }
      const c = this.counts.get(t.id);
      if (!c) continue;
      c.t += dt;
      const u = clamp01(c.t / 0.36);
      c.now = Math.round(lerp(c.from, c.to, 1 - (1 - u) ** 2));
      if (c.t > 0.75 || t.dead) this.counts.delete(t.id);
    }
  }

  /** Which end of its tear each card is at. The stubborn kind keeps out from under whatever is holding the tear. */
  private readonly ends = new Map<number, { side: number; x: number; y: number }>();
  /** Swatches pinned beside choosy tears, and the knot on whatever the thread ends on. */
  private drawTags(b: Renderer['batch'], stubborn: boolean): void {
    const th = this.w.thread, a = th.anchor();
    for (const t of this.w.tears) {
      if (!t.swatch || !t.open || t.dead || (t.gape < 0.2 && !t.mending) || t.stubborn < 1 !== stubborn) continue;
      // The stubborn kind shakes its head at anything else that is brought to it.
      const d = t.len / 2 + (t.stubborn < 1 ? 46 : 34), who = t.warden && !t.warden.dead && !t.warden.yank ? t.warden : null, away = (sd: number): number => (who ? dist(who.x, who.y, t.x + t.dx * d * sd, t.y + t.dy * d * sd) : 0);
      let at = this.ends.get(t.id);
      const first = !at;
      if (!at) this.ends.set(t.id, (at = { side: t.dy > 0 ? -1 : 1, x: 0, y: 0 }));
      if (away(-at.side) > away(at.side) + 70) at.side = -at.side;
      const side = at.side, on = th.figures.has(t.swatch) || th.shape?.id === t.swatch, card = `${t.stubborn < 1 ? 'order' : 'swatch'}/${t.swatch}`, no = t.stubborn < 1 && !on && a?.ent === t && th.beads.length > 1;
      let x = t.x + t.dx * d * side, y = t.y + t.dy * d * side;
      const q = this.w.arena.resolve(x, y, 26);
      const k = first ? 1 : 1 - Math.exp(-9 * this.dt);
      x = at.x += (q.x - at.x) * k;
      y = at.y += (q.y - at.y) * k;
      if (t.mending) {
        this.tagX = x;
        this.tagY = y;
      }
      this.pinned.push({ x, y, w: 27, h: 32 });
      b.shadow(card, x + 4, y + 6, {}, 0.4, 2);
      // (Not quite as white as it is: there may be a lamp on it, and it has to be read all the same.)
      b.draw(card, x + (no ? Math.sin(this.t * 19) * 4 : 0), y, { r: 0.82, g: 0.82, b: 0.82, rot: Math.sin(this.t * 1.3 + t.id) * 0.05 + (no ? Math.sin(this.t * 19) * 0.09 : 0), sx: on ? 1.14 + 0.05 * Math.sin(this.t * 14) : 1, glow: on ? 0.35 : 0.1 });
    }
    if (stubborn) return;
    const id = a && a.ent ? a.ent.id : 0;
    if (id !== this.anchorId) {
      this.anchorId = id;
      this.anchorT = 1;
    }
    this.anchorT = damp(this.anchorT, 0, 9, this.dt);
    if (a?.ent && th.beads.length > 0) {
      const e = a.ent, lift = e.etype === 'tear' ? 0 : (e.etype === 'enemy' && (e as Enemy).def.flying ? 40 : 22) + e.r * 0.7;
      b.draw('fx/anchor', a.x, a.y - lift - this.anchorT * 10, { sx: 0.92 + this.anchorT * 0.8, rot: this.t * 1.2, glow: 0.35 });
    }
  }

  /** Little arrows of thread at the edge of the frame for what is out of sight: rips, a dropped thread. */
  private drawEdges(b: Renderer['batch']): void {
    const w = this.w, c = this.r.cam, hw = this.r.viewW / c.zoom / 2, hh = this.r.viewH / c.zoom / 2;
    if (w.cleared || this.fixedCam) return;
    const point = (x: number, y: number, name: string, glow: number): void => {
      const dx = x - this.cam.x, dy = y - this.cam.y;
      if (Math.abs(dx) < hw - 12 && Math.abs(dy) < hh - 12) return;
      const k = Math.min((hw - 34) / Math.max(1, Math.abs(dx)), (hh - 40) / Math.max(1, Math.abs(dy))), a = Math.atan2(dy, dx);
      b.draw(name, this.cam.x + dx * k, this.cam.y + dy * k, { rot: a, sx: 1 + 0.08 * Math.sin(this.t * 6), glow });
    };
    for (const t of w.tears) if (t.open && !t.dead) point(t.x, t.y, t.ready ? 'fx/edgeGold' : 'fx/edge', 0.35);
    if (w.fallen) point(w.fallen.x, w.fallen.y, 'fx/edgeRed', 0.6);
    // Where there is nothing to be strung anywhere in the picture, but there is something outside it: that way. (Whoever is holding a seam has a wide stage, and a telephone held upright shows half of it.)
    if (w.boss) {
      const loose = w.enemies.filter((e) => !e.dead && !e.hidden && !e.boss && e.strung <= 0 && e.def.cost < 90 && e.def.weight > 0);
      if (loose.length && !loose.some((e) => Math.abs(e.x - this.cam.x) < hw - 12 && Math.abs(e.y - this.cam.y) < hh - 12))
        for (const e of loose.sort((p, q) => dist(p.x, p.y, w.player.x, w.player.y) - dist(q.x, q.y, w.player.x, w.player.y)).slice(0, 2)) point(e.x, e.y, 'fx/edgeSoft', 0.15);
    }
  }

  /** Where the next lunge goes, whom it takes, and whether it finishes a figure. */
  private drawAim(b: Renderer['batch'], px: number, py: number): void {
    const w = this.w, p = w.player;
    if (!this.aimLine || p.state !== 'free' || w.cleared || this.fixedCam) return;
    const f = w.foresee(p.aim, this.aimReach ?? w.stats.lungeDist), d = dist(px, py, f.x, f.y), m = Math.floor(d / 17);
    const gold = f.better, c = gold ? 0xffd27a : 0xfff1d6, R = ((c >> 16) & 255) / 255, G = ((c >> 8) & 255) / 255, B = (c & 255) / 255, ready = p.charges > 0;
    for (let i = 2; i <= m; i++) {
      const u = i / m, x = lerp(px, f.x, u), y = lerp(py, f.y, u) - 6;
      b.draw('fx/dash', x, y, { rot: Math.atan2(f.y - py, f.x - px), sx: gold ? 1.25 : 0.95, r: R, g: G, b: B, a: (gold ? 0.85 : 0.34) * (ready ? 1 : 0.35), glow: gold ? 0.4 : 0.1 });
    }
    if (gold && f.shape) {
      const known = !this.known || this.known.has(f.shape), pulse = 1 + 0.08 * Math.sin(this.t * 11);
      b.draw(known ? `fig/${f.shape}` : 'fig/?', f.x + Math.cos(p.aim) * 20, f.y + Math.sin(p.aim) * 20 - 8, { sx: 1.05 * pulse, glow: 0.4 });
    }
  }

  /** Three lunges of a star are down, and it can be finished from here: the rest of it, chalked in, for whoever wants it. (Not in a puzzle. Dame Agnes would call that telling.) */
  private starT = 0;
  private drawRest(b: Renderer['batch'], px: number, py: number): void {
    const w = this.w, p = w.player, th = w.thread, on = this.aimLine && !this.fit && !w.cleared && !this.fixedCam && p.state === 'free' && th.strokes.length >= 3 && th.shape?.id !== 'star';
    const rest = on ? restOfStar(th.strokes.slice(-(w.stats.spool - 1)), p, w.stats.lungeDist) : null, ok = rest?.every(([x, y]) => w.arena.inside(x, y, 14)) ? rest : null;
    this.starT = damp(this.starT, ok ? 1 : 0, ok ? 7 : 14, this.dt);
    if (!ok) return;
    let x0 = px, y0 = py;
    ok.forEach(([x1, y1], k) => {
      const d = dist(x0, y0, x1, y1), m = Math.floor(d / 21), a = this.starT * (k ? 0.45 : 0.82);
      for (let i = 2; i < m; i++) b.draw('fx/dash', lerp(x0, x1, i / m), lerp(y0, y1, i / m) - 4, { rot: Math.atan2(y1 - y0, x1 - x0), sx: 1, r: 1, g: 0.82, b: 0.48, a, glow: 0.3 });
      b.draw(k === ok.length - 1 ? (!this.known || this.known.has('star') ? 'fig/star' : 'fig/?') : 'fx/anchor', x1, y1 - 6, { sx: k === ok.length - 1 ? 0.95 : 0.85, rot: this.t * 0.6, a: this.starT * 0.9, glow: 0.35 });
      x0 = x1;
      y0 = y1;
    });
  }

  /** Thread that is in somebody else's hands: whole lengths of it, point by point. (For the story.) */
  lengths: readonly (readonly number[])[] = [];
  private drawLengths(rb: Ribbons): void {
    for (const p of this.lengths) {
      rb.strandShadow(p, p.length / 2, 4.2, 3, 5, 0.42);
      rb.strand(p, p.length / 2, 4.2, this.threadColor, 1, 0.12);
    }
  }

  /** Bright stitches over each strung body so what is caught is never in doubt. */
  private drawStitchMarks(rb: Ribbons): void {
    const th = this.w.thread;
    const mark = (e: { x: number; y: number; r: number; etype: string }, dx: number, dy: number, col: Rgb, w: number): void => {
      const r = Math.min(13, e.r * 0.62), ux = dx * r, uy = dy * r;
      const lift = e.etype === 'enemy' && (e as Enemy).def.flying ? 18 : 7;
      this.buf.set([e.x - ux, e.y - uy - lift, e.x, e.y - lift - 2.5, e.x + ux, e.y + uy - lift]);
      rb.strandShadow(this.buf, 3, 2, 1, 2, 0.5);
      rb.strand(this.buf, 3, w, col, 1, 0.08);
    };
    for (const b of th.beads) {
      const s = th.strokes[b.k];
      if (!s) continue;
      const l = dist(s.x0, s.y0, s.x1, s.y1) || 1;
      mark(b.ent, (s.x1 - s.x0) / l, (s.y1 - s.y0) / l, b.how === 'pierced' ? mix(this.threadColor, 0xff8a5c, 0.35) : mix(this.threadColor, 0xf3e6cf, 0.35), b.how === 'pierced' ? 2.3 : 1.5);
    }
  }

  /** Crossings are embroidered X's; a closed loop is picked out in gold. */
  private drawFigures(rb: Ribbons): void {
    const th = this.w.thread;
    for (const l of th.loops) {
      if (l.n === 0) continue;
      const m = l.poly.length / 2;
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, x0 = l.poly[i * 2]!, y0 = l.poly[i * 2 + 1]!, x1 = l.poly[j * 2]!, y1 = l.poly[j * 2 + 1]!;
        const d = dist(x0, y0, x1, y1), q = Math.max(1, Math.round(d / 15));
        for (let k = 0; k < q; k++) {
          const a = (k + 0.22) / q, b = (k + 0.78) / q;
          this.buf.set([lerp(x0, x1, a), lerp(y0, y1, a) - 6, lerp(x0, x1, b), lerp(y0, y1, b) - 6]);
          rb.strand(this.buf, 2, 1.5 + this.loopFlash, mix(0xe9b44c, 0xfff0cf, this.loopFlash * 0.5), 0.95, 0.03 + this.loopFlash * 0.12);
        }
      }
    }
    // The strokes that make the figure carry a gold thread alongside the red.
    this.figT = damp(this.figT, 0, 2.6, this.dt);
    const sh = th.shape;
    if (sh && sh.id !== 'running') for (const k of sh.strokes) {
      const q = th.strokes[k];
      if (!q) continue;
      pieces(q, (ax, ay, bx, by) => {
        const l = dist(ax, ay, bx, by) || 1, nx = (-(by - ay) / l) * 3.4, ny = ((bx - ax) / l) * 3.4;
        this.buf.set([ax + nx, ay + ny - 6, bx + nx, by + ny - 6]);
        rb.strand(this.buf, 2, 0.9 + this.figT * 1.6, mix(0xe9b44c, 0xfff1d6, this.figT * 0.6), 0.75 + this.figT * 0.25, 0.04 + this.figT * 0.25);
      });
    }
    for (const c of th.crossings) {
      const r = 7.5;
      this.buf.set([c.x - r, c.y - r - 6, c.x + r, c.y + r - 6]);
      rb.strandShadow(this.buf, 2, 2.4, 1, 3, 0.5);
      rb.strand(this.buf, 2, 2.4, 0xf6c04a, 1, 0.03);
      this.buf.set([c.x + r, c.y - r - 6, c.x - r, c.y + r - 6]);
      rb.strand(this.buf, 2, 2.4, 0xffd978, 1, 0.05);
    }
  }

  private drawStrands(rb: Ribbons, dt: number): void {
    for (const q of this.going) {
      q.t += dt;
      const u = clamp01(q.t / 0.18), e = u * u, d = dist(q.x0, q.y0, q.x1, q.y1) * (1 - e), m = clamp(Math.ceil(d / 14), 2, 18);
      for (let i = 0; i <= m; i++) {
        const w = e + (1 - e) * (i / m), o = Math.sin((i / m) * Math.PI * 2 + q.t * 40) * 9 * u * (1 - i / m);
        this.buf[i * 2] = lerp(q.x0, q.x1, w) + ((q.y1 - q.y0) / (dist(q.x0, q.y0, q.x1, q.y1) || 1)) * o;
        this.buf[i * 2 + 1] = lerp(q.y0, q.y1, w) - ((q.x1 - q.x0) / (dist(q.x0, q.y0, q.x1, q.y1) || 1)) * o - 6;
      }
      rb.strandShadow(this.buf, m + 1, 1.7, 3, 7, 0.24);
      rb.strand(this.buf, m + 1, 1.8, this.threadColor, 1, 0.04);
    }
    if (this.going.length) this.going = this.going.filter((q) => q.t < 0.18);
    for (const q of this.blanks) {
      q.t += dt;
      const a = Math.max(0, 1 - q.t / 1.3) * (0.55 + 0.45 * Math.cos(q.t * 16)), n = Math.max(3, Math.round(dist(q.x0, q.y0, q.x1, q.y1) / 22));
      for (let i = 0; i < n; i++) {
        const u0 = (i + 0.2) / n, u1 = (i + 0.8) / n;
        this.buf.set([lerp(q.x0, q.x1, u0), lerp(q.y0, q.y1, u0) - 6, lerp(q.x0, q.x1, u1), lerp(q.y0, q.y1, u1) - 6]);
        rb.strand(this.buf, 2, 3, 0xfff6e4, a, 0.35);
      }
    }
    if (this.blanks.length) this.blanks = this.blanks.filter((q) => q.t < 1.3);
    for (const s of this.strands) {
      s.t += dt;
      const k = Math.exp(-5 * dt);
      for (let i = 0; i < s.n * 2; i++) {
        s.v[i]! *= k;
        s.p[i]! += s.v[i]! * dt;
      }
      for (let it = 0; it < 2; it++)
        for (let i = 0; i + 1 < s.n; i++) {
          const dx = s.p[i * 2 + 2]! - s.p[i * 2]!, dy = s.p[i * 2 + 3]! - s.p[i * 2 + 1]!, d = Math.hypot(dx, dy) || 1, o = (d - 8) * 0.45;
          if (d < 8) continue;
          s.p[i * 2]! += (dx / d) * o;
          s.p[i * 2 + 1]! += (dy / d) * o;
          s.p[i * 2 + 2]! -= (dx / d) * o;
          s.p[i * 2 + 3]! -= (dy / d) * o;
        }
      const a = clamp01((s.life - s.t) / 0.3);
      rb.strandShadow(s.p, s.n, 1.4, 3, 7, 0.22 * a);
      rb.strand(s.p, s.n, 1.5, s.color, a, 0.02);
    }
    if (this.strands.length) this.strands = this.strands.filter((s) => s.t < s.life);
  }

  private drawEyelets(b: Renderer['batch']): void {
    for (const t of this.w.tears) {
      if (!t.open || t.gape < 0.05) continue;
      for (let i = 0; i < t.eyelets.length; i++) {
        const u = (i - (t.eyelets.length - 1) / 2) * EYELET_GAP, st = t.eyelets[i]!;
        const e = clamp01(1 - Math.abs((u * 2) / t.len) ** 2.2);
        const h = (27 * Math.sqrt(e) + 11) * Math.max(0.35, t.gape);
        for (const sd of [-1, 1]) {
          const x = t.x + t.dx * u - t.dy * h * sd, y = t.y + t.dy * u + t.dx * h * sd;
          const pulse = t.ready ? 0.9 + 0.5 * Math.sin(this.t * 16) : st === 0 ? 0.35 + 0.35 * Math.sin(this.t * 5 + i) : 0.2;
          b.draw(st === 0 ? 'deco/eyelet' : 'deco/eyeletOn', x, y, { glow: pulse, sx: st === 1 ? 1.12 : 1 });
        }
        if (st > 0) {
          const x0 = t.x + t.dx * u + t.dy * h, y0 = t.y + t.dy * u - t.dx * h;
          const j = t.eyelets[i + 1] ? 1 : 0, u2 = u + (j ? EYELET_GAP : 0);
          this.buf.set([x0, y0, t.x + t.dx * u - t.dy * h, t.y + t.dy * u + t.dx * h, t.x + t.dx * u2 + t.dy * h, t.y + t.dy * u2 - t.dx * h]);
          this.ribbons.strandShadow(this.buf, j ? 3 : 2, 1.9, 2, 4, 0.4);
          this.ribbons.strand(this.buf, j ? 3 : 2, 1.9, mix(this.threadColor, 0xff8a5c, 0.3), 1, t.ready ? 0.3 : 0.06);
        }
      }
    }
  }

  /** What each tear will take to shut. On top of everything: it is one half of the only sum in the game. */
  private drawStrains(b: Renderer['batch']): void {
    for (const t of this.w.tears) {
      if (!t.open || t.gape < 0.05 || t.mending || t.dead) continue;
      const c = this.counts.get(t.id), up = c ? c.big * clamp01((0.75 - c.t) / 0.25) : 0;
      const s = 0.56 * Math.min(1.34, this.big) * (1 + 0.62 * up) * (t.ready ? 1.12 + 0.06 * Math.sin(this.t * 16) : 1), txt = String(Math.round(t.need(this.w.stats.bite) + (c ? c.now - c.to : 0))), a = clamp01((t.gape - 0.2) * 3);
      this.backing(b, t.x, t.y - 2, textWidth(txt, s), s, a * 0.62);
      drawText(b, txt, t.x, t.y + 9, s, t.ready ? 0xffd27a : c ? 0xffffff : 0xe9f4ff, a, 0, t.ready ? 0.8 : 0.35 + up * 0.5);
    }
  }
  /** A bit of dark behind a number, so that it can be read off anything. */
  private backing(b: Renderer['batch'], x: number, y: number, w: number, s: number, a: number): void {
    b.shadow('blob', x, y, { sx: (w + 26) / 60, sy: s * 0.95 }, a, 3);
  }

  private dryT = 0;
  private pipT = 0;
  /** Lunges left, at her feet, where the eyes are: only while some are out, and shaking its head when there are none. */
  private drawPips(b: Renderer['batch'], px: number, py: number, dt: number): void {
    const p = this.w.player, n = this.w.stats.pins, left = p.charges;
    this.dryT = Math.max(0, this.dryT - dt * 2.4);
    this.pipT = left < n || this.dryT > 0 ? 1 : Math.max(0, this.pipT - dt * 2.5);
    if (this.pipT <= 0 || p.state === 'dead' || n > 9) return;
    const gap = 11.5, no = Math.sin(this.dryT * 34) * this.dryT * 5, y = py + 33;
    for (let i = 0; i < n; i++) {
      const x = px + no + (i - (n - 1) / 2) * gap, on = i < left, next = i === left ? clamp01(p.regen) : 0;
      b.draw(on ? 'fx/pip' : 'fx/pipOut', x, y, { a: this.pipT * (on ? 1 : 0.85), sx: this.dryT > 0 && !on ? 1.25 : 1 });
      if (next > 0.05) b.draw('fx/pip', x, y, { a: this.pipT * 0.9, sx: next * 0.8 });
    }
  }

  // ------------------------------------------------------------------ light and in-world text

  private lights(px: number, py: number): void {
    const r = this.r, w = this.w;
    r.light(px, py + 10, 130, 430, 0xffd9a0, 0.62 * this.own);
    
    for (const t of w.tears) if (t.gape > 0.05) r.light(t.x, t.y, 34, t.len * 1.25, 0x8a7cff, 0.95 * t.gape);
    for (const s of w.shots) if (!s.strung) r.light(s.x, s.y, 26, 96, COLD, this.pale ? 0.12 : 1.05);
    const n = w.thread.tally?.beads ?? 0;
    // (One lamp to a handful of them, and a little brighter for every one that is in it. A lamp each, all in one place, and nobody could see what is written there.)
    if (n > 2) {
      const lit: { x: number; y: number; k: number }[] = [], k = 0.25 + Math.min(n, 12) * 0.03;
      for (const { ent: e } of w.thread.beads) {
        const by = lit.find((l) => dist(l.x, l.y, e.x, e.y) < 74);
        if (by) by.k = Math.min(k * 1.7, by.k + k * 0.16);
        else lit.push({ x: e.x, y: e.y, k });
      }
      for (const l of lit) r.light(l.x, l.y, 30, 122, 0xff6a3c, l.k);
    }
    for (const y of this.yanks) r.light(y.c.ax, y.c.ay, 70, 260, 0xffc890, 0.7);
    for (const q of w.props) {
      const l = PROP_ART.get(q.def.id)?.light;
      if (l && !q.dead) r.light(q.x, q.y - 14, 60, l[0], l[1], l[2]);
    }
    if (!this.pale) for (const c of w.chalks) if (c.kind !== 'line') r.light(c.x, c.y, 40, c.r * 1.7, COLD, 0.5 * (c.t / c.dur));
  }

  private worldGlow(px: number, py: number): void {
    const r = this.r, w = this.w;
    for (const s of w.shots) if (!s.strung) r.glow(Glow.Disc, s.x, s.y - 6, s.r * 3.1, s.r * 3.1, 0, COLD, this.pale ? 0.06 : 0.34);
    for (const e of w.enemies) if (e.stun > 0 && !e.yank && !e.dead) for (let i = 0; i < 3; i++) {
      const a = this.t * 5 + (i * TAU) / 3;
      r.glow(Glow.Glint, e.x + Math.cos(a) * e.r * 0.9, e.y - e.r - 12 + Math.sin(a) * 5, 6, 6, 0.4, 0xffe2a0, 0.9, 0, 1, 2);
    }
    if (this.lunge > 0.03) {
      const p = w.player;
      r.glow(Glow.Streak, px - p.ldx * 44, py - 8 - p.ldy * 44, 80, 6 * this.lunge, Math.atan2(p.ldy, p.ldx), 0xff9a70, 0.4 * this.lunge, 0, 1, 1);
      r.glow(Glow.Glint, px + p.ldx * 52, py - 8 + p.ldy * 52, 14, 14, 0.4, 0xffffff, this.lunge * 0.8, 0, 1, 1.6);
    }
    void TAU;
  }

  /** What hangs off the needle: what a pull would be worth right now, the figure it makes, and what it is made of. */
  private drawTally(b: Renderer['batch'], px: number, py: number, dt: number): void {
    const th = this.w.thread, t = th.tally;
    this.tallyPunch = damp(this.tallyPunch, 0, 9, dt);
    this.regrab = damp(this.regrab, 0, 4, dt);
    if (!t || t.beads < 1) {
      this.tallyShown = 0;
      this.figId = '';
      return;
    }
    // Ending on a tear, the number is what the tear will feel, so it can be read straight against the tear's own.
    const hit = this.w.strikes(th, t, th.anchor()), v = hit ? hit.dmg : t.total, closes = hit?.closes ?? false;
    this.tallyShown = this.tallyShown < v ? Math.min(v, this.tallyShown + Math.max(1, (v - this.tallyShown) * 14 * dt)) : v;
    const heat = clamp01((t.beads - 2) / 7), s = (0.58 + heat * 0.28 + this.tallyPunch * 0.24 + (closes ? 0.08 + 0.05 * Math.sin(this.t * 14) : 0)) * this.big;
    // (Cold, if somebody is holding that tear open: then it is worth nothing to it, however much it is.)
    const col = closes ? 0xffd27a : hit?.held ? COLD : mix(0xfff1d6, 0xffb14a, heat), y = py - 64 - heat * 8 - (this.big - 1) * 12, txt = String(Math.round(this.tallyShown)), tw = textWidth(txt, s);
    // The last one has been read.
    this.numbers.quit(px, y, 74, 0.18);
    this.words.push({ x: px, y: y - 4, w: tw / 2 + 30, h: 24 * this.big });
    this.backing(b, px, y - 9, tw, s, 0.5);
    drawText(b, txt, px, y, s, col, 1, Math.sin(this.t * 9) * 0.02 * heat, closes ? 0.9 : 0.25 + heat * 0.4);
    const id = t.shape?.id ?? '';
    if (id !== this.figId) {
      this.figId = id;
      if (id) this.figT = 1;
    }
    if (id) b.draw(`fig/${id}`, px - tw / 2 - 19, y - 9, { sx: 0.95 + this.figT * 0.7, rot: this.figT * 0.4, glow: 0.3 + this.figT * 0.5 });
    // The hand itself: one mark per thing caught, grouped by what it is made of.
    const n = MATERIALS.reduce((q, m) => q + t.kinds[m], 0);
    if (n < 2) return;
    const gap = Math.min(11, 96 / n);
    let x = px - ((n - 1) * gap) / 2;
    for (const m of MATERIALS) for (let i = 0; i < t.kinds[m]; i++, x += gap) b.draw(`mat/${m}`, x, y + 11, { sx: t.set ? 1.15 : 0.95, glow: t.set ? 0.45 : 0.15 });
  }

  /** Tears that were finished with a whipstitch: it is sewn, over and over, and then the word goes up. */
  private whips: { x: number; y: number; dx: number; dy: number; len: number; t: number; n: number }[] = [];
  /** Cards off tears that got what they asked for. */
  private snipped: { n: string; x: number; y: number; t: number }[] = [];
  private tagX = 0;
  private tagY = 0;
  private drawWhips(rb: Ribbons): void {
    for (const q of this.whips) {
      const N = 7, a = q.t > 1.8 ? Math.max(0, 1 - (q.t - 1.8) / 0.5) : 1;
      if (a <= 0) continue;
      for (let i = 0; i < N; i++) {
        const k = clamp01((q.t - i * 0.055) / 0.07);
        if (k <= 0) break;
        const u = (i / (N - 1) - 0.5) * q.len * 0.9, cx = q.x + q.dx * u, cy = q.y + q.dy * u, h = 30, l = 13;
        const x0 = cx - q.dy * h - q.dx * l, y0 = cy + q.dx * h - q.dy * l, x1 = cx + q.dy * h + q.dx * l, y1 = cy - q.dx * h + q.dy * l;
        this.buf.set([x0, y0, lerp(x0, x1, k * 0.5), lerp(y0, y1, k * 0.5) - 5 * k, lerp(x0, x1, k), lerp(y0, y1, k)]);
        rb.strandShadow(this.buf, 3, 4.4, 4, 6, 0.4 * a);
        rb.strand(this.buf, 3, 4.4, RED, a, 0.15 + 0.9 * Math.max(0, 1 - (q.t - i * 0.055) * 3.2));
      }
    }
  }
  private drawCry(b: Renderer['batch'], dt: number): void {
    const on = this.shown();
    for (const q of this.whips) {
      q.t += dt;
      while (q.n < 7 && q.t > q.n * 0.055 + 0.05) {
        const u = (q.n++ / 6 - 0.5) * q.len * 0.9;
        this.fx.spark({ kind: Glow.Glint, x: q.x + q.dx * u, y: q.y + q.dy * u, w0: 26, w1: 4, rot: 0.6, color: 0xffd98a, life: 0.24, hdr: 2.2 });
        this.cloth.pinch(q.x + q.dx * u, q.y + q.dy * u, 90, 420);
      }
      // Seventy across for a W and thirty for an I: they stand as they do on the title.
      const wide = CRY_WIDE.map((w) => w * 0.98), all = wide.reduce((a, w) => a + w, 0), s = Math.min(1, (on.x1 - on.x0 - 40) / all), cx = clamp(q.x, on.x0 + (all * s) / 2 + 16, Math.max(on.x0 + (all * s) / 2 + 16, on.x1 - (all * s) / 2 - 16));
      let x = cx - (all * s) / 2;
      // Over the tear where there is room for it, and well under it, clear of the numbers, where there is not.
      const cy = q.y - 176 > on.y0 + 44 ? q.y - 176 : Math.min(q.y + 196, on.y1 - 60);
      for (let i = 0; i < CRY.length; i++) {
        const w = wide[i]! * s, u = i / (CRY.length - 1), at = q.t - 0.4 - i * 0.032, off = q.t - 1.5 - i * 0.026;
        x += w;
        if (at <= 0 || off > 0.34) continue;
        const k = clamp01(at / 0.085), pop = (1.9 - 0.9 * k) * (1 + 0.16 * Math.sin(clamp01(at / 0.2) * Math.PI)), go = off > 0 ? (off / 0.34) ** 2 : 0;
        const lx = x - w / 2 + go * 190, ly = cy - Math.sin(u * Math.PI) * 20 * s + (i % 2 ? 4 : -4) - go * 240, a = Math.min(1, k * 1.6) * (1 - go), rot = (u - 0.5) * 0.14 + (i % 3 - 1) * 0.035 + go * 1.6;
        b.shadow(`cry/${CRY[i]!}`, lx + 5, ly + 8, { sx: pop * s, rot }, 0.5 * a, 1.8);
        b.draw(`cry/${CRY[i]!}`, lx, ly, { sx: pop * s, a, rot, glow: 0.12 + 0.6 * (1 - clamp01(at / 0.3)) });
      }
    }
    this.whips = this.whips.filter((q) => q.t < 2.3);
    for (const q of this.snipped) {
      q.t += dt;
      const p = this.w.player, k = clamp01((q.t - 0.34) / 0.3), e = k * k, x = lerp(q.x, p.x, e), y = lerp(q.y, p.y - 20, e) - Math.sin(k * Math.PI) * 60 - 16 * clamp01(q.t / 0.2), s = (1 + 0.5 * Math.sin(clamp01(q.t / 0.34) * Math.PI)) * (1 - 0.65 * e);
      b.shadow(q.n, x + 5, y + 9, { sx: s }, 0.35 * (1 - k), 2);
      b.draw(q.n, x, y, { sx: s * Math.cos(clamp01(q.t / 0.34) * TAU), sy: s, glow: 0.5 * (1 - k), rot: k * 0.6 });
      if (q.t > 0.64) this.fx.burst(p.x, p.y - 20, 8, [0xe9b44c, 0xf3e6cf], 170, { up: 120 });
    }
    this.snipped = this.snipped.filter((q) => q.t <= 0.64);
  }

  /** The cards that say what a tear would like, where they are in this picture. */
  private pinned: { x: number; y: number; w: number; h: number }[] = [];
  /** How far the names of a pull and its sum have been moved out of the way. */
  private nudge = 0;
  private settled = false;
  private drawToasts(b: Renderer['batch'], dt: number): void {
    // A pull's names go up together, and stay together in the picture.
    const on = this.shown();
    let high = 1e9;
    for (const q of this.toasts) if (!q.small && q.t >= 0) high = Math.min(high, q.y - q.t * 16);
    // Out from under the top edge; and clear of the total, wherever that has got to: over it if there is room up there, and under it if not.
    let want = Math.max(0, on.y0 + 12 - high);
    const T = this.numbers.place(on), up = this.toasts.filter((q) => !q.small && q.t >= 0), sum = this.adding, group = up.length || sum;
    // (And of any card that says what a tear is asking for, which may be the very thing that is to be read just then.)
    const inWay = [...(T ? [T] : []), ...this.pinned];
    if (inWay.length && group) {
      const ys = [...up.map((q) => q.y - q.t * 16), ...(sum ? [sum.y - Math.min(sum.t, 1.25) * 16] : [])], top = Math.min(...ys) - 13 * this.big, bot = Math.max(...ys) + 12 * this.big, gx = up[0]?.x ?? sum!.x;
      const gw = up.reduce((q, l) => Math.max(q, textWidth(PATTERNS[l.id].name + (l.and ? PATTERNS[l.and].name + '  ' : ''), 0.62 * this.big) / 2 + 26), 50);
      const free = (d: number): boolean => !inWay.some((q) => Math.abs(q.x - gx) < q.w + gw && top + d < q.y + q.h && bot + d > q.y - q.h);
      if (!free(want)) want = inWay.flatMap((q) => [q.y - q.h - 3 - bot, q.y + q.h + 5 - top]).filter((d) => top + d >= on.y0 && bot + d <= on.y1 && free(d)).sort((m, n) => Math.abs(m - want) - Math.abs(n - want))[0] ?? want;
    }
    this.nudge = !group ? 0 : this.settled ? damp(this.nudge, want, 16, dt) : want;
    this.settled = !!group;
    if (T) this.words.push(T);
    if (group) {
      const ys = [...up.map((q) => q.y - q.t * 16), ...(sum ? [sum.y - Math.min(sum.t, 1.25) * 16] : [])], lo = Math.min(...ys) + this.nudge, hi = Math.max(...ys) + this.nudge;
      this.words.push({ x: up[0]?.x ?? sum!.x, y: (lo + hi) / 2, w: 120 * this.big, h: (hi - lo) / 2 + 14 * this.big });
    }
    const down = this.nudge;
    for (const q of this.pats) {
      q.t += dt;
      const k = clamp01(q.t / 0.13), s = (0.35 + 0.65 * k) * (1 + 0.35 * Math.sin(Math.min(1, q.t / 0.22) * Math.PI)), a = q.t > 0.62 ? 1 - (q.t - 0.62) / 0.26 : 1, y0 = q.y - 20 * (1 - (1 - Math.min(1, q.t / 0.7)) ** 2), y = T && Math.abs(q.x - T.x) < T.w + 14 && Math.abs(y0 - T.y) < T.h + 12 ? T.y + T.h + 15 : y0;
      if (a <= 0) continue;
      b.shadow(q.n, q.x + 2, y + 4, { sx: s }, 0.35 * a, 1.5);
      b.draw(q.n, q.x, y, { sx: s, a, rot: -0.09 + 0.05 * k, glow: 0.22 * (1 - k) + 0.08 });
    }
    this.pats = this.pats.filter((q) => q.t < 0.88);
    for (const q of this.toasts) {
      q.t += dt;
      if (q.t < 0) continue;
      const u = q.t / q.life, a = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1;
      const k = clamp01(q.t / 0.1), s = (0.6 + 0.4 * k) * (1 + 0.4 * Math.max(0, 1 - q.t / 0.14)) * (q.small ? 0.8 : 1) * this.big;
      const m = q.mult > 0 ? `+${q.mult.toFixed(1).replace(/\.0$/, '')}` : '';
      const ws = s * 0.92, ms = 0.5 * s, W = (id: PatternId): number => textWidth(PATTERNS[id].name, (ws * 27) / 40), ww = W(q.id), aw = q.and ? W(q.and) + 10 * s : 0, mw = m ? textWidth(m, ms) + 9 * s : 0;
      const half = (aw + ww + mw) / 2;
      let x = clamp(q.x, on.x0 + half, Math.max(on.x0 + half, on.x1 - half)) - half;
      const y = q.y - q.t * 16 + (q.small ? 0 : down);
      if (q.and) {
        b.draw(`w/${q.and}`, x + (aw - 10 * s) / 2, y, { sx: ws, a, glow: 0.3 });
        x += aw;
      }
      b.draw(`w/${q.id}`, x + ww / 2, y, { sx: ws, a: q.nearly ? a * 0.6 : a, glow: q.nearly ? 0 : 0.3 });
      if (q.nearly) b.draw('w/nearly', x + ww / 2, y - 19 * s, { sx: ws * 0.72, a: a * 0.9, glow: 0.1 });
      if (m) drawText(b, m, x + ww + mw / 2 + 4 * s, y, ms, 0xffc46a, a, 0, 0.4);
    }
    this.toasts = this.toasts.filter((q) => q.t < q.life);
    this.drawSum(b, dt, down);
  }
}
