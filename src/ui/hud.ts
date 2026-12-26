// The heads-up display during a fight. DOM elements, touched only when something changes.
import { h, type UI } from './kit.ts';
import { buttonIcon, heartIcon, mendedIcon, pinIcon, shieldIcon, tearIcon } from './icons.ts';
import type { World } from '../sim/world.ts';

export class Hud {
  readonly el: HTMLElement;
  private hearts: HTMLElement;
  private pins: HTMLElement;
  private count: HTMLElement;
  private tears: HTMLElement;
  private last = { hp: -1, max: -1, sh: -1, pins: -1, maxPins: -1, b: -1, shut: -1, tot: -1 };
  private baseButtons: number;

  constructor(private readonly ui: UI, buttons: number) {
    this.baseButtons = buttons;
    this.hearts = h('div', { class: 'hearts' });
    this.pins = h('div', { class: 'pins' });
    this.count = h('span', null, '0');
    this.tears = h('div', { class: 'tears' });
    this.el = h('div', { class: 'hud' },
      h('div', { class: 'tl' }, this.hearts, this.pins),
      h('div', { class: 'tc' }, this.tears),
      h('div', { class: 'tr' }, h('div', { class: 'count' }, this.count, ui.icon('hud.button', buttonIcon))));
    ui.root.append(this.el);
  }

  update(w: World): void {
    const p = w.player, l = this.last, max = w.stats.maxHp;
    if (l.hp !== p.hp || l.max !== max || l.sh !== p.shield) {
      const lost = l.hp > p.hp, gained = l.hp >= 0 && p.hp > l.hp;
      this.hearts.replaceChildren(...Array.from({ length: max }, (_, i) => {
        const c = this.ui.icon('hud.heart', heartIcon);
        if (i >= p.hp) c.classList.add('out');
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
      this.count.textContent = String(b);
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
