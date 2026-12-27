// The first time you ever meet something, it has a label on it: its name, and one line about your thread.
// One label at a time, never in a boss's face, and gone the moment you have dealt with the thing.
import type { App } from './app.ts';
import type { World } from '../sim/world.ts';
import type { Enemy, Prop } from '../sim/ents.ts';
import { h } from '../ui/kit.ts';
import { clamp } from '../core/math.ts';

const READ = 4.6;
/** Round the edge of the picture, clear of the hearts at the top and the hem at the bottom: across and down, 0..1. */
const EDGES = [[0, 0.1], [0, 0.5], [0, 0.95], [1, 0.1], [1, 0.5], [1, 0.95], [0.3, 0], [0.7, 0]] as const;

export class Labels {
  private readonly el = h('div', { class: 'pinned' });
  /** From a card that hangs out of the way to whoever it is about. */
  private readonly line = h('i', { class: 'tether' });
  private on: { ent: Enemy | Prop; t: number; side: number } | null = null;
  private size = { w: 200, h: 70 };
  private x = 0;
  private y = 0;
  private rest = 1.2;
  /** How many have been introduced in this square. */
  private n = 0;

  constructor(private readonly app: App, private readonly met: string[]) {
    app.ui.root.append(this.line, this.el);
  }
  dispose(): void {
    this.line.remove();
    this.el.remove();
  }

  private next(w: World): Enemy | Prop | null {
    const p = w.player;
    // Whatever tonight's rule brought with it goes first, or nobody will know what they are looking at.
    let best: Enemy | Prop | null = null, bd = 1e9;
    for (const q of w.props) if (q.def.lead && q.def.about && !q.dead && !this.met.includes(q.def.id) && Math.abs(q.x - p.x) < 560 && Math.abs(q.y - p.y) < 320) {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    if (best) return best;
    bd = 520;
    for (const e of w.enemies) {
      if (!e.def.about || e.dead || e.hidden || e.emerge > 0 || e.strung > 0 || this.met.includes(e.def.id)) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    if (best) return best;
    for (const q of w.props) {
      if (!q.def.about || q.dead || this.met.includes(q.def.id)) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y) + 160;
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    return best;
  }

  /** Somewhere beside it (0..3), or if there is too much going on there, somewhere round the edge of the picture on a thread (4 and up): not on top of it, never on top of her, and clear of what else is going on if that can be managed. */
  private beside(w: World, ent: Enemy | Prop, side: number): { x: number; y: number; cost: number } {
    const a = this.app, z = (a.r.cam.zoom * window.innerHeight) / a.r.viewH, W = this.size.w / 2, H = this.size.h / 2;
    const [ex, ey] = a.toScreen(ent.x, ent.y), r = ent.r * z, far = EDGES[side - 4];
    const x = far ? W + 14 + far[0] * (window.innerWidth - W * 2 - 28) : clamp(side === 2 ? ex + r + 14 + W : side === 3 ? ex - r - 14 - W : ex, W + 8, window.innerWidth - W - 8);
    const y = far ? H + 64 + far[1] * (window.innerHeight - H * 2 - 64 - 118) : clamp(side === 0 ? ey - r - 14 - 14 * z - H : side === 1 ? ey + r + 14 + H : ey, H + 58, window.innerHeight - H - 40);
    /** How much of something this wide and this high would be underneath. */
    const under = (wx: number, wy: number, rx: number, ry: number): number => {
      const [px, py] = a.toScreen(wx, wy);
      return Math.min(1, (Math.max(0, W + rx - Math.abs(px - x)) * Math.max(0, H + ry - Math.abs(py - y))) / (4 * rx * ry));
    };
    // (The bottom of the screen is where she is being told which button does what.)
    let cost = (far ? 1.3 + Math.hypot(x - ex, y - ey) / 1500 : side * 0.04) + (y + H > window.innerHeight * 0.8 ? 0.9 : 0) + under(w.player.x, w.player.y - 12, 34 * z, 42 * z) * 8 + under(ent.x, ent.y - 6, r + 4, r + 8) * 5;
    for (const e of w.enemies) if (e !== ent && !e.dead && !e.hidden) cost += under(e.x, e.y, e.r * z, e.r * z) * 0.7;
    for (const t of w.tears) if (t.open && !t.dead) cost += under(t.x, t.y, t.len * 0.4 * z, 22 * z) * 1.4;
    // The sum of a pull is only there for a second, and is what it was all for.
    for (const q of this.words) cost += under(q.x, q.y, q.w * z, q.h * z) * 3;
    // Nor on top of what the coach is saying, which is usually about the very same thing.
    const q0 = this.said;
    if (q0 && Math.abs(q0.x - x) < W + q0.w && Math.abs(q0.y - y) < H + q0.h) cost += 3;
    // Whatever tonight's rule is about has to be seen, numbers and all; other people's furniture less so.
    for (const q of w.props) if (q !== ent && !q.dead) cost += under(q.x, q.y, (q.r + (q.def.lead ? 14 : 0)) * z, (q.r + (q.def.lead ? 14 : 0)) * z) * (q.def.lead ? 1.2 : 0.22);
    return { x, y, cost };
  }

  /** On upright glass there is often nothing at all underneath the room. Then that is where it goes, off the cloth altogether. */
  private hem(w: World): { x: number; y: number } | null {
    if (window.innerWidth > window.innerHeight) return null;
    const a = this.app, W = this.size.w / 2, H = this.size.h / 2, foot = a.toScreen(0, w.arena.h / 2)[1] + 18, q = this.said;
    // (Not where the thumbs are, nor on top of anybody who is speaking.)
    const low = foot + H * 2 > window.innerHeight - 24 - 112 * a.input.thumbs, taken = low ? 36 + 170 * a.input.thumbs : 0, room = window.innerWidth - W * 2 - 8 - taken;
    if (foot + H * 2 > window.innerHeight - 44 || room < 0 || (q && q.y + q.h > foot && q.y - q.h < foot + H * 2)) return null;
    const x0 = W + 4 + (a.input.lefty ? taken : 0);
    return { x: clamp(a.toScreen(this.on!.ent.x, 0)[0], x0, x0 + room), y: foot + H };
  }

  /** Where the coach's line is at the moment, if there is one: its middle, and how far it goes to either side. */
  private said: { x: number; y: number; w: number; h: number } | null = null;
  /** Somebody is being introduced. */
  get up(): boolean {
    return this.on !== null;
  }
  /** What is written in the world itself just now: what a pull was, and what it came to. */
  private words: readonly { x: number; y: number; w: number; h: number }[] = [];
  /** `hush`: somebody else is speaking, and there is not the room for two. */
  update(w: World, dt: number, hush = false, words: Labels['words'] = []): void {
    const c = this.on;
    this.words = words;
    if (c) {
      const e = document.querySelector('.coach'), b = e?.childNodes.length ? e.getBoundingClientRect() : null;
      this.said = b && b.width ? { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width / 2 + 6, h: b.height / 2 + 4 } : null;
    }
    if (c) {
      c.t += dt;
      const gone = c.ent.dead || c.ent.strung > 0 || w.cleared || w.player.state === 'dead';
      // (It is usually the very next thing she goes through. That is no reason to stop reading: it stays where the thing was, or goes where it goes.)
      if (c.t > READ || (gone && c.t > (w.cleared || w.player.state === 'dead' ? 1.1 : 3))) {
        // (Cut off in the middle of a sentence: some other time, then.)
        if (c.t < 2) this.met.splice(this.met.lastIndexOf(c.ent.def.id), 1);
        this.on = null;
        this.rest = 1.6;
        this.el.classList.remove('rise');
        this.el.replaceChildren();
        this.line.style.opacity = '0';
        return;
      }
      const hem = this.hem(w);
      let at: { x: number; y: number; cost: number } = hem ? { ...hem, cost: 0 } : this.beside(w, c.ent, c.side);
      if (at.cost > 1.2)
        for (let s = 0; s < 4 + EDGES.length; s++) {
          const b = this.beside(w, c.ent, s);
          if (b.cost < at.cost - (c.t > 0.05 ? 1 : 0)) {
            at = b;
            c.side = s;
          }
        }
      const k = c.t < 0.05 ? 1 : 1 - Math.exp(-13 * dt);
      this.x += (at.x - this.x) * k;
      this.y += (at.y - this.y) * k;
      this.el.style.transform = `translate(${this.x.toFixed(1)}px,${this.y.toFixed(1)}px)`;
      const show = (hem || c.side > 3) && !gone;
      this.line.style.opacity = show ? '1' : '0';
      if (show) {
        // From wherever the edge of the card is on the way there.
        const [ex, ey] = this.app.toScreen(c.ent.x, c.ent.y), dx = ex - this.x, dy = ey - this.y, t = Math.min(1, this.size.w / 2 / Math.max(1, Math.abs(dx)), this.size.h / 2 / Math.max(1, Math.abs(dy)));
        this.line.style.width = `${Math.max(0, Math.hypot(dx, dy) * (1 - t) - 12).toFixed(1)}px`;
        this.line.style.transform = `translate(${(this.x + dx * t).toFixed(1)}px,${(this.y + dy * t).toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`;
      }
      return;
    }
    this.rest -= dt;
    if (this.rest > 0 || hush || w.cleared || w.boss || w.player.state === 'dead') return;
    // Four new faces are enough for one square while everybody is still new; whoever is left over is introduced in the next. What tonight's rule brought with it cannot wait.
    const e = this.next(w);
    if (!e || (this.n >= (this.met.length < 16 ? 4 : 7) && !(e.etype === 'prop' && e.def.lead))) return;
    this.n++;
    this.met.push(e.def.id);
    this.el.replaceChildren(h('div', { class: 'tag' }, h('b', null, e.def.name ?? ''), h('span', null, e.def.about ?? '')));
    const card = this.el.firstElementChild as HTMLElement;
    this.size = { w: card.offsetWidth || 200, h: card.offsetHeight || 70 };
    this.on = { ent: e, t: 0, side: 0 };
    // Everybody else holds their breath for a moment while the introductions are made.
    w.hushT = Math.max(w.hushT, 1.3);
    this.app.audio.sfx('ui.page', { bus: 'ui', gain: 0.55, rate: 1.15 });
  }
}
