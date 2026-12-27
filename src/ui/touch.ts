// Thumbs. A stick wherever the left one lands, a pull knob for the right one; everything else on the
// right half of the screen is cloth: tap it to lunge there, swipe to lunge that way.
import { h, type UI } from './kit.ts';
import type { Input } from '../app/input.ts';

export class TouchPad {
  private readonly el: HTMLElement;
  private readonly ring = h('div', { class: 'tring' }, h('i', null));
  private shown = false;
  private readonly pocket: boolean;

  constructor(private readonly ui: UI, private readonly input: Input, o: { notion: boolean }) {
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
    this.pocket = o.notion;
    this.el = h('div', { class: 'touchpad' }, this.ring, btn('tpull', 'Pull', () => input.push('pull')), o.notion ? btn('tnotion', 'Pocket', () => input.push('notion')) : null);
    this.el.style.display = 'none';
    ui.root.append(this.el);
  }

  /** How much of the foot of the glass is under them, in CSS pixels. (Held upright there is height to spare; on its side there is not, and only the corners are covered.) */
  get covers(): number {
    return this.shown ? (window.innerHeight > window.innerWidth ? 24 + 88 * this.input.thumbs : 58 * this.input.thumbs) : 0;
  }

  /** Is something this wide, at this place on the glass, behind one of the buttons? */
  private behind(x: number, y: number, r: number): boolean {
    const k = this.input.thumbs, W = window.innerWidth, H = window.innerHeight, fx = this.input.lefty ? x : W - x, fy = H - y;
    return Math.hypot(fx - 24 - 52 * k, fy - 24 - 52 * k) < 52 * k + r || (this.pocket && Math.hypot(fx - 34 - 137 * k, fy - 22 - 33 * k) < 33 * k + r);
  }
  private sheer = false;
  /** Whoever matters, wherever they are on the glass: if any of them are behind a button, one can see through it. */
  through(all: Iterable<readonly [number, number, number]>): void {
    let any = false;
    if (this.shown) for (const [x, y, r] of all) if (this.behind(x, y, r)) { any = true; break; }
    if (any !== this.sheer) this.el.classList.toggle('sheer', (this.sheer = any));
  }

  /** `over`: there is nothing left to pull. */
  update(over = false): void {
    const on = this.input.device === 'touch' && !over;
    if (on !== this.shown) {
      this.shown = on;
      this.el.style.display = on ? '' : 'none';
      this.ui.root.classList.toggle('thumbs', on);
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
    this.ui.root.classList.remove('thumbs');
    this.el.remove();
  }
}
