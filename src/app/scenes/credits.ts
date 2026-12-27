// Credits: the night going by, every quilt you ever made going by with it, and who was in it.
import type { App } from '../app.ts';
import type { Beat } from './directed.ts';
import { Tableau } from './tableau.ts';
import * as S from '../../art/shape.ts';
import { DEFAULT_MOOD } from '../../gfx/renderer.ts';
import { h, rich } from '../../ui/kit.ts';
import type { Meta, QuiltRecord } from '../../run/meta.ts';
import { FABRIC } from '../../art/fabrics.ts';
import type { Fabric } from '../../run/types.ts';
import { COLS, ROWS, bandOf } from '../../run/quilt.ts';
import { sentence } from '../../content/story.ts';
import { ENEMIES } from '../../content/index.ts';

/** A finished (or not) quilt as a small picture: its cloths, its holes, and the thread exactly where it was sewn. */
export const quiltPicture = (q: QuiltRecord, px = 13): HTMLCanvasElement => {
  const seam = px * 0.42, W = COLS * px, H = ROWS * px + 3 * seam, k = 3;
  const c = h('canvas', { width: Math.ceil((W + 6) * k), height: Math.ceil((H + 6) * k) }), g = c.getContext('2d')!;
  g.scale(k, k);
  g.translate(3, 3);
  g.fillStyle = '#2a2438';
  g.beginPath();
  g.roundRect(-3, -3, W + 6, H + 6, 3);
  g.fill();
  const at = (col: number, r: number): [number, number] => [col * px, H - (r + 1) * px - bandOf(r) * seam];
  g.fillStyle = 'rgba(141,135,155,.16)';
  for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
    const [x, y] = at(col, r);
    g.fillRect(x + 0.5, y + 0.5, px - 1, px - 1);
  }
  for (const s of q.squares) {
    const [x, y] = at(s.c, s.r);
    g.fillStyle = FABRIC[s.f as Fabric]?.css ?? '#998877';
    g.fillRect(x + 0.4, y + 0.4, px - 0.8, px - 0.8);
    g.strokeStyle = 'rgba(255,244,226,.55)';
    g.lineWidth = 0.35;
    g.setLineDash([1.1, 0.8]);
    g.strokeRect(x + 1.4, y + 1.4, px - 2.8, px - 2.8);
    g.setLineDash([]);
    if (s.s && s.s.length >= 4) {
      g.strokeStyle = '#d2332e';
      g.lineWidth = 0.62;
      g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i < s.s.length; i += 2) g.lineTo(x + s.s[i]! * px, y + s.s[i + 1]! * px);
      g.stroke();
    }
  }
  g.strokeStyle = '#d2332e';
  g.lineWidth = 0.5;
  for (let b = 0; b < q.seams && b < 3; b++) {
    const y = at(0, b * 3 + 2)[1] - seam / 2;
    g.setLineDash([1.6, 1]);
    g.beginPath();
    g.moveTo(1, y);
    g.lineTo(W - 1, y);
    g.stroke();
  }
  return c;
};

export class CreditsScene extends Tableau {
  private readonly el: HTMLElement;
  private y = 0;
  private done = false;

  constructor(app: App, private readonly meta: Meta, private readonly o: { onDone: () => void; first: boolean }) {
    // No cloth at all: only the dark, going by.
    super(app, { ...DEFAULT_MOOD, void0: 0x0d0b18, void1: 0x231d3a }, (e) => void e.fabric(S.rect(90000, 90000, 10, 10), { color: 0x231d3a }), [89990, 89990, 40, 40], 1, 1);
    const m = meta, t = m.totals, num = (n: number): string => Math.round(n).toLocaleString('en-GB');
    const head = (s: string): HTMLElement => h('h2', null, s), p = (s: string, c = ''): HTMLElement => h('p', { class: c }, rich(s));
    const foes = Object.entries(m.foes).filter(([id]) => ENEMIES.has(id) && id !== 'nell').sort((a, b) => b[1] - a[1]);
    const hours = t.time / 3600;
    const quilts = m.gallery.slice().reverse().map((q) => h('div', { class: 'cq' }, quiltPicture(q), h('b', null, q.name), h('small', null, `Night ${q.night}. ${q.end === 'finished' ? 'Finished.' : q.end === 'dawn' ? 'The light came.' : 'Came apart.'}`)));
    this.el = h('div', { class: 'credits' }, h('div', { class: 'roll' },
      h('h1', null, 'Whipstitch'),
      p('for anybody you have been meaning to ring'),
      ...(m.words.length ? [head('Sewn'), p(`*${sentence(m.words)}*`)] : []),
      head('With'),
      ...['Pocket', 'Mr. Pomfret', 'Dame Agnes', 'Reel', 'Inch', 'The Button Tin', 'Mr. Unwin', 'Wick', 'Herringbone'].map((n) => p(n)),
      p('and Eleanor Marsh'),
      head('Your quilts'), h('div', { class: 'quilts' }, ...quilts),
      head('Also appearing'),
      h('div', { class: 'cast' }, ...foes.map(([id, n]) => h('div', null, h('span', null, ENEMIES.get(id)!.name), h('i', null, `×${num(n)}`)))),
      head('In figures'),
      p(`${num(m.nights)} nights. ${num(t.mended)} squares. ${num(t.pulls)} pulls.`),
      p(`${num(t.beads)} things on ${num(t.pulls)} threads, and never more than **${num(m.bestPull)}** on one.`),
      p(`${num(t.hurt)} stitches in one doll.`),
      p(hours >= 1 ? `${hours.toFixed(1)} hours with a needle in your hand.` : `${num(t.time / 60)} minutes with a needle in your hand.`),
      head('Made of'),
      p('Designed, written, sewn, scored and tested by Claude.'),
      p('Every thread is drawn, one stitch at a time, as you play.'),
      p('Music played on the *MuseScore General* soundfont. Percussion by scissors, thimble, pins and a sewing machine.'),
      p('Lettering in *Caprasimo*, *Alegreya* and *Caveat*.'),
      h('div', { class: 'gap' }),
      p('Thank you for staying up.'),
      h('div', { class: 'gap' })));
    app.ui.root.append(this.el);
    this.onPause = () => this.finish();
    app.input.flush();
    app.audio.play('credits', 1.5);
    this.begin(this.perform());
  }

  override dispose(): void {
    super.dispose();
    this.el.remove();
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.o.onDone();
  }

  private *perform(): Beat {
    yield* this.wait(0.2);
    const roll = this.el.firstElementChild as HTMLElement;
    while (true) {
      const H = roll.offsetHeight, V = this.el.offsetHeight, i = this.app.input;
      const fast = i.holding('lunge') || i.holding('interact') || i.holding('down') ? 5 : 1;
      this.y += this.dt * fast * V * 0.062;
      roll.style.transform = `translateY(${V - this.y}px)`;
      if (this.y > H + V * 0.55) break;
      yield;
    }
    yield* this.wait(0.6);
    this.finish();
  }

  protected override step(): void {
    this.cam.x = Math.sin(this.t * 0.05) * 300;
    this.cam.y = -this.t * 14;
  }
  protected paint(): void {}
  protected lamps(): void {}
}
