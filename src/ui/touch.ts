// Thumbs. A stick wherever the left one lands, a pull knob for the right one; everything else on the
// right half of the screen is cloth: tap it to lunge there, swipe to lunge that way.
import { h, type UI } from './kit.ts';
import type { Input } from '../app/input.ts';

export class TouchPad {
  private readonly el: HTMLElement;
  private readonly ring = h('div', { class: 'tring' }, h('i', null));
  private shown = false;

  constructor(ui: UI, private readonly input: Input, o: { notion: boolean }) {
    const press = (f: () => void) => (e: Event): void => {
      e.preventDefault();
      e.stopPropagation();
      f();
    };
    const btn = (cls: string, label: string, f: () => void): HTMLElement => {
      const b = h('div', { class: `tbtn on ${cls}` }, h('span', null, label));
      b.addEventListener('touchstart', press(f), { passive: false });
      b.addEventListener('mousedown', press(f));
      return b;
    };
    this.el = h('div', { class: 'touchpad' }, this.ring, btn('tpull', 'Pull', () => input.push('pull')), o.notion ? btn('tnotion', 'Pocket', () => input.push('notion')) : null);
    this.el.style.display = 'none';
    ui.root.append(this.el);
  }

  /** `over`: there is nothing left to pull. */
  update(over = false): void {
    const on = this.input.device === 'touch' && !over;
    if (on !== this.shown) {
      this.shown = on;
      this.el.style.display = on ? '' : 'none';
    }
    if (!on) return;
    const m = this.input.touches.find((t) => t.role === 'move');
    this.ring.style.opacity = m ? '1' : '0';
    if (!m) return;
    this.ring.style.transform = `translate(${m.x0}px,${m.y0}px)`;
    const dx = m.x - m.x0, dy = m.y - m.y0, l = Math.hypot(dx, dy) || 1, k = Math.min(l, 46) / l;
    (this.ring.firstElementChild as HTMLElement).style.transform = `translate(${dx * k}px,${dy * k}px)`;
  }
  dispose(): void {
    this.el.remove();
  }
}
