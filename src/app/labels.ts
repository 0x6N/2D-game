// The first time you ever meet something, it has a label on it: its name, and one line about your thread.
// One label at a time, never in a boss's face, and gone the moment you have dealt with the thing.
import type { App } from './app.ts';
import type { World } from '../sim/world.ts';
import type { Enemy, Prop } from '../sim/ents.ts';
import { h } from '../ui/kit.ts';
import { clamp } from '../core/math.ts';

const READ = 4.6;

export class Labels {
  private readonly el = h('div', { class: 'pinned' });
  private on: { ent: Enemy | Prop; t: number; top: number } | null = null;
  private rest = 1.2;

  constructor(private readonly app: App, private readonly met: string[]) {
    app.ui.root.append(this.el);
  }
  dispose(): void {
    this.el.remove();
  }

  private next(w: World): Enemy | Prop | null {
    const p = w.player;
    // Whatever tonight's rule brought with it goes first, or nobody will know what they are looking at.
    for (const q of w.props) if (q.def.lead && q.def.about && !q.dead && !this.met.includes(q.def.id) && Math.abs(q.x - p.x) < 560 && Math.abs(q.y - p.y) < 320) return q;
    let best: Enemy | Prop | null = null, bd = 520;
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

  update(w: World, dt: number): void {
    const c = this.on;
    if (c) {
      c.t += dt;
      const gone = c.ent.dead || c.ent.strung > 0 || w.cleared || w.player.state === 'dead';
      if (c.t > READ || (gone && c.t > 1.1)) {
        this.on = null;
        this.rest = 1.6;
        this.el.classList.remove('rise');
        this.el.replaceChildren();
        return;
      }
      const [x, y] = this.app.toScreen(c.ent.x, c.ent.y - c.top), m = 130;
      this.el.style.transform = `translate(${clamp(x, m, window.innerWidth - m).toFixed(1)}px,${clamp(y, 90, window.innerHeight - 40).toFixed(1)}px)`;
      return;
    }
    this.rest -= dt;
    if (this.rest > 0 || w.cleared || w.boss || w.player.state === 'dead') return;
    const e = this.next(w);
    if (!e) return;
    this.met.push(e.def.id);
    this.on = { ent: e, t: 0, top: e.r + 30 };
    this.el.replaceChildren(h('div', { class: 'tag' }, h('b', null, e.def.name ?? ''), h('span', null, e.def.about ?? '')));
    void this.el.offsetWidth;
    this.app.audio.sfx('ui.page', { bus: 'ui', gain: 0.55, rate: 1.15 });
  }
}
