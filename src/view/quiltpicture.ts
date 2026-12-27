// A whole night's quilt as one piece of needlework: every square in its own cloth, your own thread where you sewed it, and on top of that
// whatever it gave back. For the morning, for Inch's book and for the credits.
import type { App } from '../app/app.ts';
import type { QuiltRecord } from '../run/meta.ts';
import type { Fabric } from '../run/types.ts';
import { COLS, ROWS } from '../run/quilt.ts';
import { Emb, Weave } from '../art/emb.ts';
import * as S from '../art/shape.ts';
import { FABRIC } from '../art/fabrics.ts';
import { MOTIFS } from '../art/motifs/index.ts';
import { place } from '../art/box.ts';
import { hashString } from '../core/rng.ts';
import { h } from '../ui/kit.ts';
import { quiltPicture } from '../app/scenes/credits.ts';
import { SQ, seamPos, squarePos } from './mapview.ts';

const RED = 0xd2332e, X0 = -(COLS * SQ) / 2, TOP = squarePos(0, ROWS - 1).y - SQ / 2, FOOT = SQ / 2, EDGE = 26;
/** Where it all is, for framing. */
const BOX: [number, number, number, number] = [X0 - EDGE - 6, TOP - EDGE - 6, -X0 + EDGE + 6, FOOT + EDGE + 6];

const recipe = (q: QuiltRecord) => (e: Emb): void => {
  const on = new Map(q.squares.map((s) => [s.r * COLS + s.c, s]));
  e.fabric(S.rect(X0 - EDGE, TOP - EDGE, COLS * SQ + EDGE * 2, FOOT - TOP + EDGE * 2, 24), { color: 0x2f2944, weave: Weave.Linen, puff: 14, lift: 0.6, shadow: 0.8 });
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!on.has(r * COLS + c)) {
    const p = squarePos(c, r);
    e.run(S.rect(p.x - SQ / 2 + 12, p.y - SQ / 2 + 12, SQ - 24, SQ - 24, 8), 0x5f577c, { w: 3.4, len: 15, gap: 13, closed: true });
  }
  for (let b = 0; b < 3; b++) {
    const y = seamPos(b).y, done = q.seams > b;
    e.fabric(S.rect(X0 - 6, y - 21, COLS * SQ + 12, 42, 8), { color: done ? 0xe9d3a2 : 0x443c5a, weave: Weave.Silk, puff: 14, lift: 0.9, shadow: 0.6 });
    e.run(S.pts(X0 + 8, y, -X0 - 8, y), done ? RED : 0x6c6388, { w: 5, len: 20, gap: 13 });
  }
  for (const s of q.squares) {
    const p = squarePos(s.c, s.r), H = SQ / 2, look = FABRIC[s.f as Fabric] ?? FABRIC.cotton;
    e.fabric(S.rect(p.x - H + 1, p.y - H + 1, SQ - 2, SQ - 2, 6), { ...look.cloth, puff: 20, lift: 0.6, shadow: 0.4 });
    e.run(S.rect(p.x - H + 10, p.y - H + 10, SQ - 20, SQ - 20, 8), 0xfff4e2, { w: 2.8, len: 9, gap: 7, closed: true });
    if (s.s && s.s.length >= 4) {
      const k = SQ * 0.92, pts: number[] = [];
      for (let i = 0; i < s.s.length; i += 2) pts.push(p.x + (s.s[i]! - 0.5) * k, p.y + (s.s[i + 1]! - 0.5) * k);
      e.stem(pts, RED, { w: 4.4, len: 13, shadow: 0.7 });
    }
    const pic = MOTIFS[s.m];
    if (pic) {
      const own = new Emb(hashString(`motif/${s.m}`) & 0xffff);
      pic(own);
      place(e, own, p.x, p.y, 0, 0.62);
    }
  }
};

const queue: (() => void)[] = [];
/** One a frame: a book of thirty quilts opens at once and fills in as you look at it. */
const later = (f: () => void): void => {
  queue.push(f);
  if (queue.length > 1) return;
  const next = (): void => {
    queue[0]!();
    queue.shift();
    if (queue.length) requestAnimationFrame(next);
  };
  requestAnimationFrame(next);
};

/** The quilt, sewn. Shows the plan of it for the moment that takes. `ppu` is pixels to the unit: a square is 150 across. */
export const sewnQuilt = (app: App, q: QuiltRecord, ppu: number): HTMLElement => {
  const el = h('div', { class: 'sewnquilt' }, quiltPicture(q, 13));
  later(() => {
    if (!el.isConnected) return;
    const c = app.snaps.bake(`quilt.${q.night}.${q.name}.${q.squares.length}`, recipe(q), ppu, BOX), mine = h('canvas', { width: c.width, height: c.height });
    mine.getContext('2d')!.drawImage(c, 0, 0);
    el.replaceChildren(mine);
  });
  return el;
};
