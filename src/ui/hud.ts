// The heads-up display during a fight. DOM elements, touched only when something changes.
import { h, num, type UI, rich } from './kit.ts';
import { buttonIcon, heartIcon, mendedIcon, pinIcon, shieldIcon, tearIcon } from './icons.ts';
import type { World } from '../sim/world.ts';
import { type Sum, share } from '../sim/sum.ts';

const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class Hud {
  readonly el: HTMLElement;
  private hearts: HTMLElement;
  private pins: HTMLElement;
  private count: HTMLElement;
  private tears: HTMLElement;
  private last = { hp: -1, max: -1, sh: -1, pins: -1, maxPins: -1, b: -1, shut: -1, tot: -1 };
  private baseButtons: number;
  private pocket = h('div', { class: 'pocket' });
  private bossbar = h('div', { class: 'bossbar' });
  /** Tonight's patches, along the hem. They light up as they work. */
  private strip = h('div', { class: 'strip' });
  /** Basting under the tears: it is pulled out a stitch at a time, and while there is any left this is quick work. */
  private basting = h('div', { class: 'basting' });
  private bastes = -1;
  private worn = new Map<string, HTMLElement[]>();
  private clock = h('div', { class: 'runclock' });
  private lastPocket = '';
  private lastClock = '';
  private bossShown = -1;
  notions: (() => { id: string; name: string; icon: (e: import('../art/emb.ts').Emb) => void }[]) | null = null;
  timer = false;
  /** What is holding the seam, with the word it leans on marked; and how long to leave it unsaid, while it is being said a good deal larger. */
  saying: { text: string; after: number } | null = null;
  /** What gets the first thing out of the pocket. Empty where there is a button for it on the glass. */
  notionKey = '';

  constructor(private readonly ui: UI, buttons: number) {
    this.baseButtons = buttons;
    this.hearts = h('div', { class: 'hearts' });
    this.pins = h('div', { class: 'pins' });
    this.count = h('span', null, '0');
    this.tears = h('div', { class: 'tears' });
    this.el = h('div', { class: 'hud' },
      h('div', { class: 'tl' }, this.hearts, this.pins),
      h('div', { class: 'tc' }, this.tears, this.basting, this.bossbar),
      h('div', { class: 'bl' }, this.pocket),
      this.strip,
      h('div', { class: 'br' }, this.clock),
      h('div', { class: 'tr' }, h('div', { class: 'count' }, this.count, ui.icon('hud.button', buttonIcon))));
    ui.root.append(this.el);
    this.corners = Array.from(this.el.querySelectorAll<HTMLElement>('.tl,.tr,.bl,.br,.tc,.strip'));
  }

  wear(list: readonly { id: string; on: boolean; under: boolean; el: HTMLElement }[]): void {
    this.worn.clear();
    for (const p of list) this.worn.set(p.id, [...(this.worn.get(p.id) ?? []), p.el]);
    for (const p of list) p.el.classList.toggle('matched', p.on);
    this.strip.replaceChildren(...list.map((p) => h('span', { class: `worn ${p.under ? 'under' : ''}` }, p.el)));
  }
  set showStrip(on: boolean) {
    this.strip.style.display = on ? '' : 'none';
  }
  fired(id: string): void {
    for (const e of this.worn.get(id) ?? []) {
      e.classList.remove('fire');
      void e.offsetWidth;
      e.classList.add('fire');
    }
  }

  /** What each of them put into the pull there has just been: up it hops, one after the other along the hem, and says how much. */
  added(sum: Sum): void {
    const at = Array.from(this.strip.children), mine = sum.parts.filter((p) => p.by.startsWith('patch.')).map((p) => ({ p, k: share(sum, p), el: this.worn.get(p.by.slice(6))?.[0]?.parentElement ?? null }));
    // Two or three carry it, as a rule, and the rest help. Only so many can be read at once.
    const heard = mine.filter((q) => q.el && q.k > 0.015).sort((a, b) => b.k - a.k).slice(0, 8).sort((a, b) => at.indexOf(a.el!) - at.indexOf(b.el!));
    let up = false;
    heard.forEach(({ p, el }, i) => {
      // Next-door neighbours do not talk over each other: one of them stands on tiptoe.
      up = i > 0 && at.indexOf(el!) - at.indexOf(heard[i - 1]!.el!) < 2 && !up;
      el!.querySelector('b')?.remove();
      const say = p.times !== 1 ? `×${p.times.toFixed(2).replace(/0$/, '').replace(/\.0?$/, '')}` : Math.abs(p.mult) >= 0.05 ? `${p.mult > 0 ? '+' : '−'}${Math.abs(p.mult).toFixed(1).replace(/\.0$/, '')}` : `${p.chips > 0 ? '+' : '−'}${Math.round(Math.abs(p.chips))}`;
      const b = h('b', { class: `${Math.abs(p.mult) >= 0.05 || p.times !== 1 ? 'gold' : ''} ${up ? 'up' : ''}`, style: `animation-delay:${i * 45}ms` }, say);
      b.onanimationend = () => b.remove();
      el!.append(b);
    });
  }

  /** How much of the time for quick work is left, 0 to 1; `won` once it has been. Null where there is no such thing. */
  haste(left: number | null, won: boolean): void {
    const n = left === null ? -1 : won ? 99 : Math.ceil(left * 14);
    if (n === this.bastes) return;
    this.bastes = n;
    this.basting.style.width = n < 0 ? '0' : `calc(${Math.min(14, n) * 11} * var(--u))`;
    this.basting.classList.toggle('won', n === 99);
  }
  /** She has walked in behind the hearts: they go thin until she comes out again. */
  aside(x: number, y: number, holes: readonly (readonly [number, number])[] = [], also: HTMLElement | null = null): void {
    for (const e of also ? [...this.corners, also] : this.corners) {
      const r = e.getBoundingClientRect(), m = 34;
      e.classList.toggle('thin', r.width > 0 && x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m);
      // (A hole in the floor behind them, and they are only half there: one has to be able to see that, and them.)
      e.classList.toggle('light', r.width > 0 && holes.some(([hx, hy]) => hx > r.left - 6 && hx < r.right + 6 && hy > r.top - 6 && hy < r.bottom + 6));
    }
  }
  private readonly corners: HTMLElement[];

  update(w: World, time = 0, night = 0): void {
    const p = w.player, l = this.last, max = w.stats.maxHp;
    const nn = this.notions?.() ?? [], key = `${nn.map((n) => n.id).join(',')}|${this.notionKey}`;
    if (key !== this.lastPocket) {
      this.lastPocket = key;
      this.pocket.replaceChildren(...nn.map((n, i) => h('div', { class: `notion ${i === 0 ? 'first' : ''}`, title: n.name }, this.ui.icon(`notion.${n.id}`, n.icon))), ...(nn.length && this.notionKey ? [h('span', { class: 'key' }, this.notionKey)] : []));
    }
    const clock = this.timer ? `${mmss(time)}   ${mmss(night)}` : '';
    if (clock !== this.lastClock) this.clock.textContent = this.lastClock = clock;
    if (w.boss) {
      const k = Math.max(0, w.boss.hp / w.boss.max);
      const up = w.t >= (this.saying?.after ?? 0);
      if (up && this.bossShown < 0) {
        this.bossbar.replaceChildren(h('div', { class: 'bname lean' }, '“', ...rich(this.saying?.text ?? w.boss.name), '”'), h('div', { class: 'btrack' }, h('b', null), h('i', null)));
        this.bossbar.classList.add('rise');
      }
      if (up && Math.abs(k - this.bossShown) > 0.0005) {
        this.bossShown = k;
        for (const e of Array.from(this.bossbar.querySelectorAll<HTMLElement>('.btrack > *'))) e.style.width = `${k * 100}%`;
      }
    }
    if (l.hp !== p.hp || l.max !== max || l.sh !== p.shield) {
      const lost = l.hp > p.hp, gained = l.hp >= 0 && p.hp > l.hp;
      this.hearts.replaceChildren(...Array.from({ length: max }, (_, i) => {
        const c = this.ui.icon('hud.heart', heartIcon);
        if (i >= p.hp) c.classList.add('out');
        if (lost && i >= p.hp && i < l.hp) c.classList.add('lost');
        if (gained && i >= l.hp && i < p.hp) c.classList.add('pop');
        return c;
      }), ...Array.from({ length: p.shield }, () => this.ui.icon('hud.shield', shieldIcon)));
      if (lost) this.jolt(this.hearts);
      l.hp = p.hp;
      l.max = max;
      l.sh = p.shield;
    }
    if (l.pins !== p.charges || l.maxPins !== w.stats.pins) {
      if (l.maxPins !== w.stats.pins) this.pins.replaceChildren(...Array.from({ length: w.stats.pins }, () => this.ui.icon('hud.pin', pinIcon)));
      Array.from(this.pins.children).forEach((c, i) => c.classList.toggle('out', i >= p.charges));
      l.pins = p.charges;
      l.maxPins = w.stats.pins;
    }
    const b = this.baseButtons + (w.n['buttons'] ?? 0);
    if (b !== l.b) {
      this.count.textContent = num(b);
      if (l.b >= 0) this.pop(this.count);
      l.b = b;
    }
    if (l.shut !== w.tearsShut || l.tot !== w.tearTotal) {
      this.tears.replaceChildren(...Array.from({ length: w.tearTotal }, (_, i) => {
        const c = i < w.tearsShut ? this.ui.icon('hud.mended', mendedIcon) : this.ui.icon('hud.tear', tearIcon);
        if (i === w.tearsShut - 1 && l.shut >= 0) c.classList.add('pop');
        return c;
      }));
      l.shut = w.tearsShut;
      l.tot = w.tearTotal;
    }
  }

  private jolt(e: HTMLElement): void {
    e.classList.remove('jolt');
    void e.offsetWidth;
    e.classList.add('jolt');
  }
  private pop(e: HTMLElement): void {
    e.classList.remove('pop');
    void e.offsetWidth;
    e.style.display = 'inline-block';
    e.classList.add('pop');
  }
  dispose(): void {
    this.el.remove();
  }
}
