// The whole quilt, seen from above: the night's map and the player's build in one picture.
import { Emb, Weave } from '../art/emb.ts';
import * as S from '../art/shape.ts';
import { FABRIC, typeEmblem } from '../art/fabrics.ts';
import { letter } from '../art/lettering.ts';
import { FONT } from './numbers.ts';
import { Cloth } from '../gfx/cloth.ts';
import type { FloorTex, Renderer } from '../gfx/renderer.ts';
import { Ribbons } from '../gfx/ribbon.ts';
import { Particles } from './particles.ts';
import { Rig, drawDoll, type DollPose } from './rigs.ts';
import { BANDS, BAND_ROWS, COLS, ROWS, bandOf, idx, linkOf, reachable, seamOpen } from '../run/quilt.ts';
import type { PatchDef, RunState, Square } from '../run/types.ts';
import { isHeirloom } from '../run/build.ts';
import { clamp, damp, lerp, smoothstep } from '../core/math.ts';
import { mix, shade, type Rgb } from '../core/color.ts';
import { SLATE, SLATE_DARK, SLATE_LIGHT } from '../art/letters.ts';
import { createTexture } from '../gfx/gl.ts';

export const SQ = 150;
const SEAM = 58;
const RED: Rgb = 0xd2332e;

export type Icon = (e: Emb, x: number, y: number, s: number) => void;

/** World-space centre of a square (y grows downward, rows go up). */
export const squarePos = (c: number, r: number): { x: number; y: number } => ({
  x: (c - (COLS - 1) / 2) * SQ,
  y: -(r * SQ + bandOf(r) * SEAM),
});
export const seamPos = (band: number): { x: number; y: number } => {
  const a = squarePos(0, band * BAND_ROWS + BAND_ROWS - 1);
  return { x: 0, y: a.y - SQ / 2 - SEAM / 2 };
};
export const LAST_Y = seamPos(BANDS - 1).y - SEAM / 2 - 120;

export interface MapStage {
  /** Threads are drawn live over the quilt instead of baked into it, so they can be pulled out. */
  live?: boolean;
  /** Embroidery already on the last square. */
  last?: (e: Emb) => void;
  /** ...and, once everything has been said, the bird. */
  bird?: boolean;
  /** A night of the story: how many words had been sewn when she set out, which is what Nell has done to it since (content/letters.ts). */
  letter?: number;
  /** Where last night's thread ran, before somebody took it out. */
  before?: readonly { c: number; r: number; s: number[] | null }[];
}

export type Pick = { kind: 'square'; q: Square } | { kind: 'seam'; band: number } | null;

export class MapView {
  private floor!: FloorTex;
  private readonly cloth: Cloth;
  private readonly ribbons: Ribbons;
  private readonly fx = new Particles();
  private readonly rig = new Rig();
  private readonly mask: WebGLTexture;
  private readonly maskData = new Uint8Array(COLS * (ROWS + 2) * 4);
  private alive = new Float32Array(ROWS * COLS);
  private t = 0;
  private cam = { x: 0, y: 0, zoom: 1 };
  private doll = { x: 0, y: 0 };
  private from = { x: 0, y: 0, k: 1 };
  hover: Pick = null;
  /** Story scenes take the camera, put the doll to sleep and draw over the top. */
  cine: { x: number; y: number; zoom: number } | null = null;
  sleeping = false;
  /** Diving into a square, or coming back up out of one: 0 the whole map, 1 all the way in. */
  dive: { x: number; y: number; k: number } | null = null;
  /** 1 when somebody has asked for a square that cannot be reached, and falling. */
  refused = 0;
  /** A square has been chosen: the needle goes in, and the cloth goes down with it. */
  press(x: number, y: number): void {
    this.cloth.poke(x, y, 150, -620);
    this.cloth.pinch(x, y, 240, 760);
    this.fx.stitchRing(x, y, 14, 110, [RED, 0xf3e6cf], 0.42, 1.2);
    this.fx.burst(x, y, 10, [0xf3e6cf, RED, 0xe9b44c], 230, { up: 120 });
  }
  hideDoll = false;
  /** Near enough to need the finely sewn doll. */
  closeUp = false;
  /** Where the doll lies, when a scene has put her somewhere. */
  lay: { x: number; y: number } | null = null;
  /** How much of each square's thread has been drawn out, by index. */
  readonly drawn = new Map<number, number>();
  /** The far end of whatever is being drawn out just now: the point of the ripper. */
  tip: { x: number; y: number } | null = null;
  overlay: ((b: Renderer['batch'], rb: Ribbons, cv: readonly [number, number, number, number]) => void) | null = null;
  lamps: ((r: Renderer) => void) | null = null;
  private readonly x0: number;
  private readonly y0: number;
  private readonly w: number;
  private readonly h: number;

  constructor(private readonly r: Renderer, readonly run: RunState, private readonly patches: Map<string, PatchDef>, private readonly icons: (id: string) => Icon | null, private readonly bandNames: string[], private readonly stage: MapStage = {}) {
    this.w = COLS * SQ + 170;
    this.y0 = LAST_Y - 150;
    this.h = SQ / 2 + 120 - this.y0;
    this.x0 = -this.w / 2;
    this.cloth = new Cloth(r.gl, this.x0 - 30, this.y0 - 30, this.w + 60, this.h + 60, 24);
    this.ribbons = Ribbons.of(r.gl);
    this.mask = createTexture(r.gl, { w: 1, h: 1, filter: 'linear' });
    for (const q of run.squares) this.alive[idx(q.c, q.r)] = q.state === 'mended' ? 1 : 0;
    this.rebake();
    const p = this.standing();
    this.doll = { ...p };
    this.from = { ...p, k: 1 };
    this.cam.y = p.y - 90;
  }

  dispose(): void {
    this.floor.target.dispose();
    this.cloth.dispose();
    this.r.gl.deleteTexture(this.mask);
  }

  private standing(): { x: number; y: number } {
    const a = this.run.at;
    if (a < 0) return { x: 0, y: SQ / 2 + 46 };
    const q = this.run.squares[a]!;
    return squarePos(q.c, q.r);
  }

  rebake(): void {
    this.floor?.target.dispose();
    this.floor = this.r.bakeFloor(this.recipe(), this.x0, this.y0, this.w, this.h, 1.7);
  }

  private recipe(): Emb {
    const e = new Emb(5, 40000), run = this.run, wild = isHeirloom(this.patches);
    // hem
    e.fabric(S.rect(-COLS * SQ * 0.5 - 16, SQ / 2 - 6, COLS * SQ + 32, 92, 14), { color: 0xc9b79a, weave: Weave.Linen, puff: 16, lift: 0.7, shadow: 0.6 });
    e.run(S.pts(-COLS * SQ * 0.5, SQ / 2 + 74, COLS * SQ * 0.5, SQ / 2 + 74), RED, { w: 2.2 });
    for (let b = 0; b < BANDS; b++) {
      const s = seamPos(b), done = run.seams > b;
      e.fabric(S.rect(-COLS * SQ * 0.5 - 8, s.y - SEAM / 2 - 3, COLS * SQ + 16, SEAM + 6, 8), { color: done ? 0xe9d3a2 : 0x4a4258, weave: Weave.Silk, puff: 18, lift: 1, shadow: 0.7, gloss: 0.7 });
      letter(e, FONT, this.bandNames[b] ?? '', 0, s.y + 11, { size: 31, color: done ? RED : 0xb9b0c9, outline: done ? 0x7d1a1e : 0x2b2438, align: 'center', angle: -0.35, w: 1.7 });
      const hw = COLS * SQ * 0.5 - 6;
      e.run(S.pts(-hw, s.y - SEAM / 2 + 6, hw, s.y - SEAM / 2 + 6), done ? RED : 0x8d879b, { w: 1.8 });
      e.run(S.pts(-hw, s.y + SEAM / 2 - 6, hw, s.y + SEAM / 2 - 6), done ? RED : 0x8d879b, { w: 1.8 });
    }
    // the last square
    e.fabric(S.rect(-110, LAST_Y - 100, 220, 200, 6), { color: 0xf7f2e6, weave: Weave.Linen, puff: 26, lift: 0.6, shadow: 0.7 });
    e.run(S.rect(-94, LAST_Y - 84, 188, 168, 6), 0xb7c4d8, { w: 1.6, closed: true, len: 7, gap: 6 });
    this.stage.last?.(e);

    for (const q of run.squares) {
      const p = squarePos(q.c, q.r), h = SQ / 2;
      if (q.state === 'hole') {
        for (let i = 0; i < 34; i++) {
          const a = (i / 34) * 6.283, k = 0.93 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
          const x = p.x + Math.cos(a) * h * k, y = p.y + Math.sin(a) * h * k, l = 6 + e.rnd() * 16;
          e.line(x, y, x - Math.cos(a + (e.rnd() - 0.5)) * l, y - Math.sin(a + (e.rnd() - 0.5)) * l, mix(0x8d879b, 0xd9d0c0, e.rnd()), { w: 1.8 });
        }
        continue;
      }
      const look = FABRIC[q.fabric], on = q.state === 'mended';
      // (By night, and with half its colour gone, teal is just another blue. It is the cloth that has to be told apart up here, so it is dyed a little greener until it is mended.)
      e.fabric(S.rect(p.x - h, p.y - h, SQ, SQ, 5), { ...look.cloth, ...(on || q.fabric !== 'silk' ? {} : { color: 0x2fa583 }), puff: 24, lift: 0.62, shadow: 0.35, fray: q.state === 'loose' ? 5 : 0 });
      e.run(S.rect(p.x - h + 9, p.y - h + 9, SQ - 18, SQ - 18, 8), on ? 0xfff4e2 : look.thread, { w: 1.7, closed: true });
      if (!on && this.stage.before) this.holes(e, q, p.x, p.y);
      if (!on && this.stage.letter === 3 && q.r % BAND_ROWS === 1) this.struck(e, p.x, p.y);
      if (on && !this.stage.live && q.stitch && q.stitch.length >= 4) {
        const k = SQ * 0.9, pts: number[] = [];
        for (let i = 0; i < q.stitch.length; i += 2) pts.push(p.x + (q.stitch[i]! - 0.5) * k, p.y + (q.stitch[i + 1]! - 0.5) * k);
        e.stem(pts, RED, { w: 2.1, len: 8 });
      }
      if (q.type !== 'patch') {
        // Beside a patch it is only a small mark, and has to be seen on any cloth, in any light.
        if (q.patch) {
          e.fabric(S.ellipse(p.x - 42, p.y + 41, 19, 19), { color: 0xf3e6cf, weave: Weave.Felt, puff: 4, lift: 0.7, shadow: 0.7 });
          e.back(S.ellipse(p.x - 42, p.y + 41, 16.6, 16.6), 0xc9a56a, { w: 1.2, closed: true, shadow: 0.05 });
        }
        typeEmblem(e, q.type, p.x + (q.patch ? -42 : 0), p.y + (q.patch ? 41 : 0), q.patch ? 0.72 : 1.5);
      }
      if (q.patch) {
        // icon on a small felt disc
        e.fabric(S.ellipse(p.x, p.y - 4, 38, 38), { color: shade(look.dark, on ? 0.02 : 0), weave: Weave.Felt, puff: 9, lift: 0.8, shadow: 0.55 });
        e.stem(S.ellipse(p.x, p.y - 4, 35, 35), look.thread, { w: 1.6, closed: true });
        const ic = this.icons(q.patch);
        if (ic) ic(e, p.x, p.y - 4, 1);
        else letter(e, FONT, (this.patches.get(q.patch)?.name ?? '?')[0]!, p.x, p.y + 12, { size: 46, color: look.thread, align: 'center', angle: -0.35, w: 2 });
        if (q.level > 1) e.button(p.x + 34, p.y + 26, 9, 0xe9b44c, 4, 0.5, 0xfff4e2);
      }
      if (on && linkOf(run, q, wild).matched)
        for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) e.flower(p.x + dx * (h - 17), p.y + dy * (h - 17), 7.5, 0xe9b44c, RED, 5);
      this.marks(e, q, p.x, p.y, h);
      if (q.state === 'loose')
        for (let i = 0; i < 9; i++) {
          const a = e.rnd() * 6.283, x = p.x + Math.cos(a) * h * 0.92, y = p.y + Math.sin(a) * h * 0.92;
          e.back(S.curve(S.pts(x, y, x + e.rnd() * 20 - 10, y + 10, x + e.rnd() * 26 - 13, y + 24)), look.thread, { w: 1.5 });
        }
    }
    return e;
  }

  /** Where the thread ran last night. It was taken out very carefully, and there is nothing left of it but the holes. */
  private holes(e: Emb, q: Square, x: number, y: number): void {
    const s = this.stage.before?.find((o) => o.c === q.c && o.r === q.r)?.s;
    if (!s || s.length < 4) return;
    const k = SQ * 0.9, pts: number[] = [];
    for (let i = 0; i < s.length; i += 2) pts.push(x + (s[i]! - 0.5) * k, y + (s[i + 1]! - 0.5) * k);
    for (const p of S.resample(pts, 9.5, false)) {
      e.knot(p.x, p.y, 2, 0xe9e2f2, { shadow: 0.15, lift: 0.3 });
      e.knot(p.x, p.y, 1.3, 0x120d1c, { shadow: 0, lift: 0.1 });
    }
  }

  /** One square's worth of a line drawn through the whole row, twice, from one side of the quilt to the other. It slopes, by two degrees. */
  private struck(e: Emb, x: number, y: number): void {
    for (const d of [-13, 13]) for (let i = 0; i < 5; i++) {
      const x0 = x - SQ / 2 + i * (SQ / 5) + 2.5, x1 = x0 + SQ / 5 - 5, at = (u: number): number => y + d - u * 0.036 + Math.sin(u * 0.03 + d) * 1.6, path = S.pts(x0, at(x0), x1, at(x1));
      e.satinPath(path, (u) => 7 + Math.sin(u * Math.PI) * 4.4, SLATE_DARK, { w: 1.6, shadow: 1, lift: 1.3, slant: 0.4 });
      e.satinPath(path, (u) => 4.6 + Math.sin(u * Math.PI) * 3.6, (_x, _y, r) => mix(SLATE, SLATE_LIGHT, 0.15 + r * 0.4), { w: 1.5, shadow: 0, gloss: 0.6, lift: 1.45, slant: 0.4 });
    }
  }

  /** What has been done to it since: in slate, because that is what was on the machine. */
  private marks(e: Emb, q: Square, x: number, y: number, h: number): void {
    const n = this.stage.letter, on = q.state === 'mended', fight = q.type === 'patch' || q.type === 'snarl';
    if (q.left) {
      // It is a very small question mark.
      e.fabric(S.ellipse(x + 45, y - 43, 18, 18), { color: 0xf7f2e6, weave: Weave.Linen, puff: 4, lift: 0.8, shadow: 0.7 });
      letter(e, FONT, '?', x + 45, y - 33, { size: 29, color: SLATE, outline: SLATE_DARK, outlineW: 1, align: 'center', angle: -0.35, w: 1.3 });
      return;
    }
    if (on || !fight || n === undefined) return;
    if (n === 1) for (const [i, u] of [-44, 0, 44].entries()) {
      const px = x + u + 4, py = y + h - 23 + (i % 2) * 1.5;
      e.line(px + 1.6, py + 2.6, px + 7.4, py + 13, 0xc6cfda, { w: 1.8, shadow: 0.9 });
      e.bead(px, py, 5.6, 0x3f73b4, { shadow: 0.9 });
      e.bead(px - 1.7, py - 1.9, 1.7, 0xf1f8ff, { shadow: 0 });
    }
    else if (n === 4) {
      // A needle left in it, and the thread left in that.
      const nx = x + 40, ny = y - 20, two = mix(SLATE, SLATE_LIGHT, 0.45);
      // (A few stitches along the top, in from the corner, and then no more.)
      for (let i = 0; i < 4; i++) e.satinPath(S.pts(nx - 17 - i * 15, y - h + 11, nx - 11 - i * 15, y - h + 27), 4.6, two, { w: 1.4, gloss: 0.6, slant: 0.3, shadow: 0.9 });
      e.stem(S.curve(S.pts(nx + 13, ny - 34, nx + 28, ny - 26, nx + 21, ny - 8, nx + 29, ny + 6, nx + 12, ny + 13, nx - 5, ny + 4)), two, { w: 3, shadow: 0.9 });
      e.satinPath(S.pts(nx - 2, ny + 9, nx + 15, ny - 42), (u) => 2.2 + u * 3.6, 0xf0f4f8, { w: 1.4, gloss: 1, slant: 0.2, shadow: 1 });
      e.back(S.pts(nx + 1, ny + 1, nx + 13, ny - 36), 0xffffff, { w: 1.2, gloss: 1, shadow: 0, len: 7 });
      e.line(nx + 12, ny - 33, nx + 13.6, ny - 38, 0x241d30, { w: 1.8, shadow: 0 });
    }
  }

  /** Somebody is sitting up with it. Every so often she leans over to look. */
  private leaning(b: Renderer['batch']): void {
    const r = this.r, u = (this.t + 3) % 15, k = smoothstep(0, 1.6, u) * (1 - smoothstep(6.5, 8.2, u));
    if (k <= 0.01) return;
    const vh = r.viewH / r.cam.zoom, x = Math.sin(Math.floor((this.t + 3) / 15) * 2.4) * 190 + Math.sin(this.t * 0.5) * 9, y = this.cam.y - vh * 0.24 - (1 - k) * 420 + Math.sin(this.t * 0.37) * 6;
    for (const [m, a, z] of [[1.035, 0.36, 2.6], [1, 0.46, 1.6]] as const) b.shadow('letter/head', x, y, { sx: 4.9 * m, sy: 4.3 * m, rot: 0.03 * Math.sin(this.t * 0.4) }, a * k, z);
  }

  /** How far up the quilt she is standing. */
  get at(): number {
    return this.doll.y;
  }

  /** What is under a world point. */
  pick(x: number, y: number): Pick {
    for (let b = 0; b < BANDS; b++) {
      const s = seamPos(b);
      if (Math.abs(y - s.y) < SEAM / 2 && Math.abs(x) < (COLS * SQ) / 2) return { kind: 'seam', band: b };
    }
    for (const q of this.run.squares) {
      const p = squarePos(q.c, q.r);
      if (Math.abs(x - p.x) < SQ / 2 && Math.abs(y - p.y) < SQ / 2) return { kind: 'square', q };
    }
    return null;
  }

  canGo(p: Pick): boolean {
    if (!p) return false;
    if (p.kind === 'seam') return p.band === this.run.seams && seamOpen(this.run);
    return reachable(this.run).includes(p.q);
  }

  /** Called after the run state changed; animates the doll to where she now stands. */
  moved(): void {
    this.from = { x: this.doll.x, y: this.doll.y, k: 0 };
  }

  bloom(q: Square): void {
    const p = squarePos(q.c, q.r);
    this.cloth.poke(p.x, p.y, 150, 420);
    this.fx.burst(p.x, p.y, 26, [RED, 0xe9b44c, 0xf3e6cf, 0x86a866], 260, { sprite: 'fx/petal', life: 1.3, up: 260 });
    this.fx.stitchRing(p.x, p.y, 20, SQ * 0.8, [0xe9b44c, 0xf3e6cf], 0.6, 1.2);
  }

  private pose: DollPose = { x: 0, y: 0, aim: 0.6, face: 0, run: 0, walk: 0, lunge: 0, lungeAng: 0, land: 0, hurt: 0, pull: 0, dead: 0, t: 0, lean: 0, scale: 1.25 };

  frame(dt: number, focusY: number | null): void {
    const r = this.r, run = this.run;
    this.t += dt;
    r.time = this.t;
    const to = this.standing();
    if (this.from.k < 1) {
      this.from.k = Math.min(1, this.from.k + dt * 1.7);
      const k = smoothstep(0, 1, this.from.k);
      this.doll.x = lerp(this.from.x, to.x, k);
      this.doll.y = lerp(this.from.y, to.y, k);
    }
    run.squares.forEach((q, i) => (this.alive[i] = damp(this.alive[i]!, q.state === 'mended' ? 1 : 0, 3.2, dt)));

    this.cloth.weigh(this.doll.x, this.doll.y + 10, 60, 5, dt);
    if (this.hover && this.hover.kind === 'square') {
      const p = squarePos(this.hover.q.c, this.hover.q.r);
      this.cloth.weigh(p.x, p.y, 105, -4.2, dt);
    }
    for (const q of this.run.squares) if (q.state === 'loose') {
      const p = squarePos(q.c, q.r), a = this.t * 2.1 + q.c;
      this.cloth.weigh(p.x + Math.cos(a) * 52, p.y + Math.sin(a * 1.3) * 52, 46, -9 - 5 * Math.sin(this.t * 4.6 + q.r), dt);
    }
    this.cloth.update(dt);
    this.fx.update(dt);

    const tall = r.width < r.height, zoom = tall ? Math.min(0.8, r.viewW / (this.w + 10)) : 0.88;
    // Held upright, the clock lies over the top of it and the card over the bottom: what matters goes in between.
    const hy = r.viewH / 2 / zoom, lo = this.y0 + hy * (tall ? 0.62 : 1), hi = this.y0 + this.h - hy * (tall ? 0.44 : 1);
    const want = clamp((focusY ?? this.doll.y) + (tall ? hy * 0.12 : -70), lo, Math.max(lo, hi));
    this.cam.y = this.t < 0.05 && tall ? want : damp(this.cam.y, want, 4, dt);
    const c = r.cam;
    c.zoom = zoom;
    c.x = tall ? 0 : (r.viewW / c.zoom) * 0.156;
    c.y = this.cam.y;
    if (this.dive) {
      const k = smoothstep(0, 1, this.dive.k);
      c.x = lerp(c.x, this.dive.x, Math.min(1, k * 1.25));
      c.y = lerp(c.y, this.dive.y, Math.min(1, k * 1.25));
      c.zoom *= Math.exp(k * 1.35);
    }
    if (this.cine) {
      c.x = this.cine.x;
      c.y = this.cine.y;
      c.zoom = this.cine.zoom;
    }
    c.sx = c.sy = 0;
    r.post.aberration = 0;
    r.post.hurt = 0;
    const cv = r.camVec(), b = r.batch, rb = this.ribbons;
    r.beginMaterials();
    this.uploadMask();
    r.drawFloor(this.floor, this.cloth, 1, EMPTY, 0, { tex: this.mask, x0: -COLS * SQ * 0.5, y0: LAST_Y - 100, w: COLS * SQ, h: SQ / 2 + 120 - (LAST_Y - 100), keep: this.stage.live ? 0.2 : 0.55 });

    if (this.stage.live) this.threads(rb);
    if (this.stage.bird) {
      b.draw('story/linnet', -6, LAST_Y - 4, { sx: 0.4 });
      b.draw('story/dollmotif', 58, LAST_Y + 22, { sx: 0.36 });
    }
    // basting round every square you could reach
    const can = this.cine ? [] : reachable(run);
    const dash = (x0: number, y0: number, x1: number, y1: number, col: Rgb, w: number, g: number): void => {
      const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 17), o = (this.t * 1.1) % 1;
      for (let i = 0; i < n; i++) {
        const a = Math.min(1, (i + o) / n), z = Math.min(1, (i + o + 0.55) / n);
        rb.strand([lerp(x0, x1, a), lerp(y0, y1, a), lerp(x0, x1, z), lerp(y0, y1, z)], 2, w, col, 1, g);
      }
    };
    const box = (x: number, y: number, hw: number, hh: number, col: Rgb, w: number, g: number): void => {
      dash(x - hw, y - hh, x + hw, y - hh, col, w, g);
      dash(x + hw, y - hh, x + hw, y + hh, col, w, g);
      dash(x + hw, y + hh, x - hw, y + hh, col, w, g);
      dash(x - hw, y + hh, x - hw, y - hh, col, w, g);
    };
    for (const q of can) {
      const p = squarePos(q.c, q.r), hot = this.hover?.kind === 'square' && this.hover.q === q;
      box(p.x, p.y, SQ / 2 - 3, SQ / 2 - 3, hot ? 0xfff0cf : 0xe9b44c, hot ? 2.7 : 1.9, hot ? 0.1 : 0.03);
    }
    if (!this.cine && seamOpen(run)) {
      const s = seamPos(run.seams), hot = this.hover?.kind === 'seam' && this.hover.band === run.seams;
      box(s.x, s.y, COLS * SQ * 0.5, SEAM / 2 - 2, hot ? 0xfff0cf : RED, hot ? 3 : 2.3, 0.1);
    }
    this.refused = Math.max(0, this.refused - dt * 2.6);
    if (this.hover?.kind === 'square' && !can.includes(this.hover.q)) {
      const p = squarePos(this.hover.q.c, this.hover.q.r);
      box(p.x + Math.sin(this.t * 46) * 7 * this.refused, p.y, SQ / 2 - 3, SQ / 2 - 3, this.refused > 0 ? 0xe6dff0 : 0x9c94ad, 1.6 + this.refused * 1.4, 0);
    }
    // Coming loose: it lifts at the edges, and ends come out of it.
    if (!this.cine) for (const q of run.squares) if (q.state === 'loose') {
      const p = squarePos(q.c, q.r), H = SQ / 2 - 4, look = FABRIC[q.fabric], n = 20;
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n) * 4, side = Math.floor(u), f = (u - side) * 2 - 1, seed = i * 1.7 + q.c * 3 + q.r;
        const x = side === 0 ? f * H : side === 1 ? H : side === 2 ? -f * H : -H, y = side === 0 ? -H : side === 1 ? f * H : side === 2 ? H : -f * H;
        const nx = side === 1 ? 1 : side === 3 ? -1 : 0, ny = side === 0 ? -1 : side === 2 ? 1 : 0, L = 22 + 13 * Math.sin(seed * 5.3), w = Math.sin(this.t * 3.1 + seed) * 9, w2 = Math.sin(this.t * 3.1 + seed - 1) * 15;
        rb.strand([p.x + x - nx * 9, p.y + y - ny * 9, p.x + x + nx * L * 0.5 + ny * w * 0.5, p.y + y + ny * L * 0.5 + nx * w * 0.5, p.x + x + nx * L + ny * w2, p.y + y + ny * L + nx * w2], 3, 2.7, i % 3 ? 0x9a7cff : look.thread, 1, i % 3 ? 0.22 : 0.03, 0.6);
      }
    }
    rb.flush(cv);

    if (this.lay) Object.assign(this.doll, this.lay);
    if (!this.hideDoll) b.shadow('blob', this.doll.x + 3, this.doll.y + 27, { sx: 1.4, sy: 1.3 }, 0.45, 1.6);
    const q = this.pose;
    q.x = this.doll.x;
    q.y = this.doll.y - 4;
    q.dead = this.sleeping ? 0.6 : 0;
    q.bare = this.sleeping;
    q.set = this.closeUp ? 'dollL' : 'doll';
    q.t = this.t;
    q.run = this.from.k < 1 ? 1 : 0;
    q.walk = this.t * 240;
    q.aim = this.from.k < 1 ? Math.atan2(to.y - this.from.y, to.x - this.from.x) : 0.7;
    if (!this.cine) for (const o of run.squares) if (o.state === 'loose') {
      const p = squarePos(o.c, o.r);
      b.draw('fx/loose', p.x + 44, p.y - 44, { sx: 1.05 + 0.13 * Math.sin(this.t * 5), rot: Math.sin(this.t * 2.6) * 0.14 });
    }
    this.fx.drawBits(b, false);
    if (!this.hideDoll) drawDoll(this.rig, b, q, {});
    this.fx.drawBits(b, true);
    if (this.stage.letter === 5 && !this.cine) this.leaning(b);
    this.overlay?.(b, rb, cv);
    b.flush(cv);
    r.light(this.doll.x, this.doll.y - 20, 130, 330, 0xffd9a0, 0.34);
    if (this.hover?.kind === 'square') {
      const p = squarePos(this.hover.q.c, this.hover.q.r);
      r.light(p.x, p.y, 90, 210, 0xffe0b0, 0.4);
    }
    this.lamps?.(r);
    this.fx.drawSparks(r);

    r.finish();
  }

  /** A square's own thread path, in world units. */
  path(i: number): number[] {
    const q = this.run.squares[i]!, p = squarePos(q.c, q.r), k = SQ * 0.9;
    const s = q.stitch && q.stitch.length >= 4 ? q.stitch : [0.16, 0.2, 0.84, 0.2, 0.84, 0.8, 0.16, 0.8, 0.16, 0.2];
    return s.map((v, j) => (j % 2 ? p.y : p.x) + (v - 0.5) * k);
  }

  /** The night's threads, each lying where it was sewn, except whatever has been picked out so far. */
  private threads(rb: Ribbons): void {
    const buf: number[] = [];
    this.run.squares.forEach((q, i) => {
      const gone = this.drawn.get(i) ?? (q.state === 'mended' ? 0 : 1);
      if (gone >= 1 || !q.stitch) return;
      const pts = this.path(i);
      let L = 0;
      for (let j = 2; j < pts.length; j += 2) L += Math.hypot(pts[j]! - pts[j - 2]!, pts[j + 1]! - pts[j - 1]!);
      // Sewn thread: short stitches with the cloth showing between.
      const step = 10, m = Math.max(2, Math.floor(L / step)), at = (d: number): [number, number] => {
        let left = d;
        for (let j = 2; j < pts.length; j += 2) {
          const l = Math.hypot(pts[j]! - pts[j - 2]!, pts[j + 1]! - pts[j - 1]!);
          if (left <= l || j + 2 >= pts.length) {
            const u = l > 0 ? Math.min(1, left / l) : 1;
            return [lerp(pts[j - 2]!, pts[j]!, u), lerp(pts[j - 1]!, pts[j + 1]!, u)];
          }
          left -= l;
        }
        return [pts[0]!, pts[1]!];
      };
      for (let k = Math.ceil(gone * m); k < m; k++) {
        const a = at((k + 0.08) * step), z = at((k + 0.92) * step);
        rb.strand([a[0], a[1], z[0], z[1]], 2, 2.1, RED, 1, 0);
      }
      // The part already out hangs from the ripper.
      if (gone > 0 && this.tip) {
        const s = at(gone * L), e = this.tip, n = 14;
        buf.length = 0;
        for (let k = 0; k <= n; k++) {
          const u = k / n, w = Math.sin(u * Math.PI);
          buf.push(lerp(s[0], e.x, u) + Math.sin(this.t * 3 + u * 8) * 5 * w, lerp(s[1], e.y, u) + w * 16);
        }
        rb.strandShadow(buf, n + 1, 2, 5, 9, 0.3);
        rb.strand(buf, n + 1, 1.9, RED, 1, 0.03);
      }
    });
  }

  /** The colour goes out of a square. */
  wilt(i: number): void {
    const q = this.run.squares[i]!, p = squarePos(q.c, q.r);
    this.drawn.set(i, 1);
    q.state = 'faded';
    this.cloth.poke(p.x, p.y, 130, -160);
    this.fx.fluff(p.x, p.y, 3, 0xd9d0c0, 60, 0.7);
  }

  private uploadMask(): void {
    const gl = this.r.gl, W = COLS, H = 32, d = new Uint8Array(W * 8 * H * 4 * 4);
    // Rasterise the per-square values into a small texture in the same space the shader samples.
    const tw = W * 8, thh = H * 4, y0 = LAST_Y - 100, hgt = SQ / 2 + 120 - y0;
    for (let j = 0; j < thh; j++) {
      const y = y0 + ((j + 0.5) / thh) * hgt;
      for (let i = 0; i < tw; i++) {
        const x = (-COLS / 2) * SQ + ((i + 0.5) / tw) * COLS * SQ;
        let v = 0;
        if (y > SQ / 2) v = 1;
        else if (y < seamPos(BANDS - 1).y - SEAM / 2) v = 0.85;
        else {
          const p = this.pick(x, y);
          if (p?.kind === 'square') v = this.alive[idx(p.q.c, p.q.r)]!;
          else if (p?.kind === 'seam') v = this.run.seams > p.band ? 1 : 0.25;
        }
        d[(j * tw + i) * 4] = v * 255;
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, this.mask);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, thh, 0, gl.RGBA, gl.UNSIGNED_BYTE, d.subarray(0, tw * thh * 4));
    void this.maskData;
  }
}
const EMPTY = new Float32Array(64);
