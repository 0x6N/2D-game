// Threads change the physics of being caught.
import type { Hooks } from '../sim/hooks.ts';
import type { Enemy } from '../sim/ents.ts';
import type { World } from '../sim/world.ts';
import { Thread } from '../sim/thread.ts';
import { pieces } from '../sim/patterns.ts';
import type { Rgb } from '../core/color.ts';

export interface ThreadDef {
  id: string;
  name: string;
  text: string;
  how: string;
  color: Rgb;
  /** 0..0.49 self-glow of the strand */
  glow: number;
  hooks: () => Hooks;
}

const foe = (e: { etype: string }): Enemy | null => (e.etype === 'enemy' ? (e as unknown as Enemy) : null);

/** A copy of the live thread's shape with nothing on it. */
export const shadowOf = (th: Thread, now: number): Thread => {
  const g = new Thread();
  g.strokes = th.strokes.map((s) => ({ ...s, hits: 0, mid: s.mid.slice() }));
  g.born = g.strokes.map(() => now);
  g.loops = th.loops.map((l) => ({ ...l, poly: l.poly.slice() }));
  g.crossings = th.crossings.map((c) => ({ ...c }));
  return g;
};

export const THREADS: ThreadDef[] = [
  { id: 'cotton', name: 'Red Cotton', color: 0xd2332e, glow: 0, text: 'Workroom red. On the reel since anyone can remember.', how: 'Holds.', hooks: () => ({}) },
  {
    id: 'fuse', name: 'Fuse Cord', color: 0xf08a3c, glow: 0.2, text: 'Off a firework that was never let off.', how: 'When you pull, the whole line burns: things on it catch fire, and the scorched path burns whatever stands in it.',
    hooks: () => ({
      pull: (w, c, th) => {
        for (const b of th.beads) {
          const e = foe(b.ent);
          if (e) e.burn = Math.max(e.burn, 3);
        }
        w.n['burnPower'] = Math.max(2, Math.round(c.total * 0.06));
        for (const s of th.strokes) pieces(s, (ax, ay, bx, by) => {
          w.hazard({
            kind: 'embers', x: ax, y: ay, x2: bx, y2: by, r: 14, dur: 1.9, dmg: 0, data: Math.max(2, Math.round(c.total * 0.12)),
            tick: (h, ww) => {
              h.arm -= ww.dt;
              if (h.arm > 0) return;
              h.arm = 0.3;
              for (const e of ww.enemies) if (!e.dead && !e.hidden && !e.yank && ww.nearLine(e.x, e.y, h, h.r + e.r * 0.6)) {
                e.burn = Math.max(e.burn, 1.5);
                ww.damage(e, h.data, 'burn');
              }
            },
          });
        });
      },
    }),
  },
  {
    id: 'copper', name: 'Copper Wire', color: 0xe08a4a, glow: 0.12, text: 'From the inside of the wireless.', how: 'Things strung next to each other spark, over and over, for as long as you dare hold them.',
    hooks: () => {
      let t = 0;
      return {
        tick: (w, dt) => {
          const b = w.thread.beads;
          if (b.length < 2) {
            t = 0.35;
            return;
          }
          t -= dt;
          if (t > 0) return;
          t = 0.6;
          const dmg = Math.max(2, Math.round((w.thread.tally?.total ?? 0) * 0.09));
          for (let i = 0; i + 1 < b.length; i++) {
            const p = b[i]!.ent, q = b[i + 1]!.ent;
            w.emit({ e: 'arc', x: p.x, y: p.y, x2: q.x, y2: q.y });
            for (const x of [p, q]) {
              const e = foe(x);
              if (e) w.damage(e, dmg, 'shock');
            }
          }
        },
      };
    },
  },
  {
    id: 'spider', name: 'Spider Silk', color: 0xdfe6ea, glow: 0.06, text: 'Borrowed from the corner of the ceiling. The owner is out.', how: 'Everything sticks: fliers and heavies are snagged too, from further off, and snags count for more.',
    hooks: () => ({ stats: (s) => { s.sticky = true; s.snagRadius = 12; s.snagWeight += 0.3; } }),
  },
  {
    id: 'elastic', name: 'Elastic', color: 0xe7b9c4, glow: 0.02, text: 'Out of a pair of plimsolls.', how: 'Pulls twang back. Half a second later everything that landed is struck again for 60%.',
    hooks: () => ({
      stats: (s) => void (s.reelSpeed *= 1.2),
      knot: (w, c) => {
        const x = c.ax, y = c.ay, total = c.total, r = 120 + c.n * 6;
        w.after(0.45, () => {
          w.emit({ e: 'twang', x, y, r });
          w.areaDamage(x, y, r, total * 0.6, 'knot', 0, 420);
        });
      },
    }),
  },
  {
    id: 'ice', name: 'Ice Yarn', color: 0xa8d3ea, glow: 0.12, text: 'Unravelled from a mitten left out all night.', how: 'Caught things are chilled. Kill a chilled thing and it shatters over its neighbours.',
    hooks: () => ({
      strung: (_w, b) => {
        const e = foe(b.ent);
        if (e) e.chill = Math.max(e.chill, 4);
      },
      kill: (w, k) => {
        if (k.enemy.chill <= 0 || k.sewn) return;
        w.emit({ e: 'shatter', x: k.enemy.x, y: k.enemy.y, r: 86 });
        w.areaDamage(k.enemy.x, k.enemy.y, 86, Math.max(4, k.enemy.maxHp * 0.45), 'blast', 0, 140);
      },
    }),
  },
  {
    id: 'gold', name: 'Gold Thread', color: 0xf2c451, glow: 0.16, text: 'Theatre gold. Which is to say, not gold.', how: 'Every 12 buttons in your pocket make each pull worth 1 more. Things that die on the thread drop one extra.',
    hooks: () => ({
      tally: (w, t) => void (t.chips += Math.floor((w.purse + (w.n['buttons'] ?? 0)) / 12)),
      kill: (w, k) => void ((k.src === 'cinch' || k.sewn) && w.dropButtons(k.enemy.x, k.enemy.y, 1)),
    }),
  },
  {
    id: 'shadow', name: 'Shadow Thread', color: 0x6a4f8c, glow: 0.05, text: 'It was behind the sewing box. It has always been behind the sewing box.', how: 'After a pull the shape you drew stays behind as a shadow, goes on catching things for three seconds, and then pulls itself.',
    hooks: () => ({
      pull: (w, _c, th) => {
        if (w.ghosts.some((g) => g.th === th)) return;
        w.ghosts.push({ th: shadowOf(th, w.t), t: 3, kind: 'shadow' });
        if (w.ghosts.length > 3) w.ghosts.shift();
      },
    }),
  },
];

export const threadById = (id: string): ThreadDef => THREADS.find((t) => t.id === id) ?? THREADS[0]!;
export const strikesPlayer = (_w: World): boolean => false;
