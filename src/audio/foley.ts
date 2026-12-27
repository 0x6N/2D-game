// Listens to a fight and plays it: which sound, how loud, where, in which note, and how hot the music runs.
import type { Audio } from './audio.ts';
import type { SimEvent } from '../sim/events.ts';
import { materialOf, type World } from '../sim/world.ts';
import type { Enemy } from '../sim/ents.ts';
import { clamp, damp } from '../core/math.ts';

/** What it sounds like when it lands. Anything not on the list lands like a dropped iron. */
const STRIKES: Record<string, string> = { sweep: 'swipe', puff: 'puff', clap: 'land', steam: 'puff', chalk: 'chalk' };

export class Foley {
  private heat = 0;
  private step = 0;
  private calm = false;
  private beatT = 0;
  /** 1 on the beat of her heart, when it can be heard, and falling. The edges of the picture go by it. */
  heart = 0;
  private run = { t: -9, n: 0 };
  /** How many the colour has undone so far. */
  private tail = 0;

  constructor(private readonly a: Audio, private readonly w: World, private readonly center: () => number, private readonly halfW: () => number) {
    a.mix({ base: 1, main: 1, tune: 1, drive: 0 }, 0.6);
  }

  private pan(x: number): number {
    return clamp((x - this.center()) / this.halfW(), -1, 1) * 0.7;
  }

  /** Call once per frame with real seconds. */
  update(dt: number): void {
    const w = this.w, a = this.a;
    const beads = w.thread.tally?.beads ?? 0;
    let near = 0;
    for (const e of w.enemies) if (!e.dead && !e.hidden) near += e.boss ? 5 : e.tough ? 2.5 : 1;
    const want = this.calm ? 0 : clamp(near * 0.055 + beads * 0.1 + w.tears.filter((t) => t.open && !t.dead).length * 0.14 + (w.player.hp <= 2 ? 0.25 : 0), 0, 1);
    this.heat = damp(this.heat, want, want > this.heat ? 1.6 : 0.6, dt);
    a.mix({ base: 1, tune: this.calm ? 0 : 0.95, drive: clamp((this.heat - 0.22) * 1.9, 0, 1) }, 0.35);
    this.heart = Math.max(0, this.heart - dt * 1.5);
    // One stuffing left: a slow heartbeat.
    if (w.player.hp === 1 && !this.calm && w.player.state !== 'dead') {
      this.beatT -= dt;
      if (this.beatT <= 0) {
        this.beatT = 1.15;
        this.heart = 1;
        a.sfx('low', { gain: 1 });
        a.sfx('low', { gain: 0.6, delay: 0.2, rate: 1.12, min: 0 });
      }
    }
  }

  on(e: SimEvent): void {
    const a = this.a, w = this.w;
    switch (e.e) {
      case 'lunge': a.sfx('lunge', { pan: this.pan(e.x) }); break;
      case 'tick': a.sfx('lunge', { pan: this.pan(e.x), gain: 0.55, rate: 1.3 }); break;
      case 'lungeEnd': a.sfx('lunge_end', { pan: this.pan(e.x), gain: 0.8 }); break;
      case 'dry': a.sfx('dry'); break;
      // Up, and over there.
      case 'hop': a.sfx('twang', { pan: this.pan(e.x), gain: 0.5, rate: 1.75, min: 0.06 }); a.sfx('puff', { pan: this.pan(e.x), gain: 0.5, rate: 1.5, delay: 0.17 }); break;
      // A press-stud, very small, somewhere about her person.
      case 'patch': a.sfx('ui.ok', { pan: this.pan(e.x), gain: 0.42, rate: 1.35, min: 0.16 }); break;
      case 'charge': a.sfx('pin_back', { gain: 0.7, rate: 0.9 + e.n * 0.08 }); break;
      case 'pierce': {
        const p = this.pan(e.x), m = materialOf(e.ent), prop = e.ent.etype === 'prop';
        a.sfx(m === 'steel' ? 'pierce_steel' : !prop || m === 'fluff' ? 'pierce' : e.ent.species.includes('button') ? 'pierce_button' : 'pierce_wood', { pan: p, gain: e.again ? 0.4 : 1, min: 0.012 });
        // The melody of a chain: each new bead is the next note up the chord the band is on.
        if (!e.again && e.ent.etype !== 'tear') {
          this.step = Math.max(0, e.n - 1);
          a.note(this.step, 0.8 + Math.min(0.35, e.n * 0.04), p * 0.6);
        }
        break;
      }
      case 'stitch': a.sfx('stitch', { pan: this.pan(e.x), rate: 0.92 + (e.have / Math.max(1, e.need)) * 0.24 }); break;
      case 'crossing': a.sfx('crossing', { pan: this.pan(e.x), rate: 1 + Math.min(0.5, e.n * 0.06), min: 0.05 }); break;
      case 'nearly': a.sfx('refuse', { pan: this.pan(e.x), gain: 0.7, rate: 1.25 }); break;
      case 'loop': if (e.n > 0) a.sfx('loop', { pan: this.pan(e.x), min: 0.2 }); break;
      // A figure closes: the top of the chord, spread.
      case 'shape': {
        const n = ['running', 'cross', 'zigzag', 'snowflake', 'basket', 'star'].indexOf(e.id);
        a.sfx('loop', { pan: this.pan(e.x), rate: 1.12 + n * 0.05, gain: 0.8, min: 0.1 });
        for (let i = 0; i <= 1 + Math.floor(n / 2); i++) a.note(4 + n + i * 2, 0.55, this.pan(e.x));
        break;
      }
      case 'thread':
        // (After the blow that did it, or nobody would hear it go.)
        if (e.what === 'dropped') a.sfx('slip', { gain: 2, rate: 0.8, delay: 0.17 });
        else if (e.what === 'regrabbed') {
          a.sfx('taut', { rate: 1.25 });
          for (let i = 0; i < Math.min(5, e.n); i++) a.note(i + 1, 0.6, this.pan(e.x));
        }
        break;
      case 'zip': a.sfx('reel', { rate: 1.3 }); break;
      case 'spear': a.sfx('swipe', { pan: this.pan(e.x), rate: 1.25 }); break;
      case 'spill': a.sfx('stitch', { pan: this.pan(e.x2), rate: 1.2 }); break;
      case 'mat': a.sfx('bloom', { pan: this.pan(e.x), rate: 0.8, gain: 0.7 }); break;
      // It climbs for as long as the chalk does, and the music makes room for it.
      case 'swell':
        a.sfx('inhale', { pan: this.pan(e.x), gain: 1.15, jitter: 0, min: 0.2 });
        a.dip(0.55, 0.9, 0.2);
        break;
      case 'exhale': a.sfx('spawn', { pan: this.pan(e.ent.x), rate: 0.8, gain: 1.1 }); break;
      case 'held': a.sfx('refuse', { pan: this.pan(e.x), rate: 0.85, min: 0.2 }); break;
      case 'snag': a.sfx('snag', { pan: this.pan(e.x), min: 0.05 }); a.note(Math.max(0, e.n - 1), 0.45, this.pan(e.x)); break;
      case 'slip': a.sfx('slip', { pan: this.pan(e.x), gain: e.lost ? 1.1 : 0.5 }); break;
      case 'snap': a.sfx('snap', { pan: this.pan(e.x), gain: e.cause === 'hit' ? 1 : 0.85 }); a.dip(0.55, 0.35); break;
      case 'deflect': a.sfx('pierce_steel', { pan: this.pan(e.x), gain: 1.2, rate: 0.85 }); break;
      case 'emptyPull':
        a.sfx('slip', { gain: 1.3, rate: 1.15 });
        a.sfx('dry', { gain: 0.6, rate: 1.2, delay: 0.09 });
        break;
      case 'pull': {
        a.sfx('taut', { gain: 0.5 + e.heft * 0.7, rate: 1.1 - e.heft * 0.22 });
        a.sfx('reel', { gain: 0.42 + Math.min(0.2, e.n * 0.03) + e.heft * 0.4, delay: 0.05 });
        if (e.heft > 0.42) a.dip(0.3 + e.heft * 0.35, 0.2 + e.heft * 0.2);
        if (e.heft > 0.6) a.sfx('swell', { delay: 0.12, gain: 0.4 + e.heft * 0.55, jitter: 0, rate: a.inKey() });
        e.patterns.forEach((_, i) => a.note(3 + i * 2, 0.5, 0));
        break;
      }
      case 'land': a.sfx('land', { pan: this.pan(e.x), rate: 0.9 + (e.i / Math.max(1, e.n)) * 0.35, min: 0.015 }); a.note(this.step + 1 + e.i, 0.55, this.pan(e.x)); break;
      case 'knot': {
        const p = this.pan(e.x);
        a.sfx(e.heft > 0.58 ? 'knot_l' : e.heft > 0.3 ? 'knot_m' : 'knot_s', { pan: p, gain: 0.62 + e.heft * 0.62, rate: 1.07 - e.heft * 0.17 });
        // It pulled, and the tear held. (What is over from a good one tugs at the next tear as well, and there is nothing sad about that.)
        if (e.failed) a.sfx('refuse', { pan: p, gain: 1.1, delay: 0.1 });
        // The very big ones are felt in the floor.
        if (e.heft > 0.72) {
          a.sfx('blast', { pan: p, gain: (e.heft - 0.55) * 1.3, rate: 0.62, jitter: 0 });
          a.sfx('low', { gain: 0.5 + e.heft * 0.5, rate: 0.7, delay: 0.04 });
          a.dip(0.6, 0.5);
        }
        break;
      }
      case 'cross': a.sfx('cross_burst', { pan: this.pan(e.x), min: 0.02 }); break;
      case 'star': a.sfx('star'); break;
      case 'die': {
        const en = e.ent as Enemy;
        // Undone by the colour, one after another, as it gets to them: up the chord they go.
        if (this.calm && e.src === 'mend') {
          a.note(2 + this.tail++, 0.7, this.pan(e.x));
          a.sfx('sewn', { pan: this.pan(e.x), gain: 0.45, rate: 1.1 + Math.min(0.5, this.tail * 0.04), min: 0.03 });
          break;
        }
        if (en.boss) a.sfx('boss_die', { jitter: 0 });
        else a.sfx(e.sewn ? 'sewn' : en.r > 19 ? 'die_big' : 'die', { pan: this.pan(e.x), min: 0.03 });
        break;
      }
      case 'spawn': if (e.tear) a.sfx('spawn', { pan: this.pan(e.x), min: 0.07 }); break;
      case 'tearOpen': a.sfx('tear_open', { pan: this.pan(e.ent.x) }); a.dip(0.6, 0.5); break;
      case 'tearHit':
        a.sfx('tear_hit', { pan: this.pan(e.ent.x), gain: 0.8 });
        break;
      case 'mend':
        a.sfx('mend', { pan: this.pan(e.x), gain: e.whip ? 0.6 : 1 });
        a.sfx('bloom', { delay: e.whip ? 0.42 : 0.25, gain: 0.9 });
        if (e.whip) {
          a.sfx('whip', { pan: this.pan(e.x) * 0.5, gain: 1.15, jitter: 0, rate: a.inKey() });
          a.dip(0.45, 0.6);
        }
        // The last of them. The whole square breathes out.
        if (e.last) {
          a.sfx('swell', { delay: 0.1, gain: 0.95, jitter: 0, rate: a.inKey(), min: 0 });
          a.sfx('bloom', { delay: 0.5, gain: 1, rate: 0.8, min: 0 });
          a.dip(0.35, 1.2);
        }
        // The one it asked for: snipped off its card, and there is something extra in it.
        if (e.swatch) {
          a.sfx('snip', { pan: this.pan(e.x), delay: 0.1 });
          a.sfx('matched', { delay: 0.2, rate: a.inKey(), jitter: 0 });
        }
        break;
      case 'shot': a.sfx(e.kind === 'pin' ? 'pins' : 'shot', { pan: this.pan(e.x), min: 0.09 }); break;
      case 'shotEnd': a.sfx('shot_end', { pan: this.pan(e.x), min: 0.05 }); break;
      case 'chalk': a.sfx('chalk', { pan: this.pan(e.x), min: 0.08 }); break;
      case 'strike': a.sfx(STRIKES[e.kind] ?? 'slam', { pan: this.pan(e.x) }); break;
      case 'slam': a.sfx('slam', { pan: this.pan(e.x), gain: clamp(e.power / 600, 0.25, 0.7) }); break;
      case 'blast':
        if (e.kind === 'breath') {
          a.sfx('tear_open', { pan: this.pan(e.x), gain: 1.3, rate: 0.8 });
          a.sfx('slam', { pan: this.pan(e.x), gain: 0.7, rate: 0.8 });
        }
        else {
          a.sfx('blast', { pan: this.pan(e.x) });
          a.dip(0.5, 0.3);
        }
        break;
      case 'arc': a.sfx('arc', { pan: this.pan(e.x), min: 0.06 }); break;
      case 'twang': a.sfx('twang'); break;
      case 'shatter': a.sfx('ice', { pan: this.pan(e.x) }); break;
      case 'notion': a.sfx('notion'); break;
      case 'hurt':
        if (e.took <= 0) {
          a.sfx('puff', { gain: 1.1, rate: 0.8 });
          a.sfx('guard', { gain: 0.6, rate: 0.85 });
          break;
        }
        a.sfx('hurt', { gain: 1.7, rate: e.took > 1 ? 0.86 : 1 });
        a.sfx('slam', { gain: e.took > 1 ? 0.9 : 0.6, rate: e.took > 1 ? 0.55 : 0.7 });
        // (There were teeth in that.)
        if (e.took > 1) a.sfx('snip', { gain: 0.9, rate: 0.6 });
        a.dip(0.14, 0.9, 0.02);
        break;
      case 'guard': a.sfx('guard'); break;
      case 'heal': a.sfx('heal'); break;
      case 'die!': a.sfx('fall', { jitter: 0 }); a.dip(0.12, 3, 0.1); break;
      // A handful of them goes up the scale.
      case 'pickup': {
        const now = performance.now() / 1000;
        this.run = now - this.run.t < 0.45 ? { t: now, n: Math.min(9, this.run.n + 1) } : { t: now, n: 0 };
        const step = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][this.run.n]!;
        a.sfx(e.kind === 'button' ? (e.value >= 5 ? 'button5' : 'button') : 'heal', { pan: this.pan(e.x), min: 0.03, jitter: 0.012, gain: 1.15, rate: e.kind === 'button' ? 0.86 * 2 ** (step / 12) : 1 });
        break;
      }
      case 'clear': this.calm = true; break;
      case 'sfx': a.sfx(e.id === 'swipe' ? 'swipe' : e.id, { pan: this.pan(e.x), gain: e.power ?? 1 }); break;
      default: break;
    }
    void w;
  }
}
