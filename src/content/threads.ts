// Threads change the physics of being caught.
import type { Hooks } from '../sim/hooks.ts';
import type { World } from '../sim/world.ts';
import { Thread } from '../sim/thread.ts';
import { pieces, strokeLength } from '../sim/patterns.ts';
import type { Rgb } from '../core/color.ts';

export interface ThreadDef {
  id: string;
  name: string;
  /** Buttons. */
  cost: number;
  text: string;
  how: string;
  color: Rgb;
  /** 0..0.49 self-glow of the strand */
  glow: number;
  hooks: () => Hooks;
}

/** A copy of the live thread's line with nothing on it. It catches, but it draws no figure. */
export const shadowOf = (th: Thread, now: number): Thread => {
  const g = new Thread();
  g.strokes = th.strokes.map((s) => ({ ...s, hits: 0, loaded: false, mid: s.mid.slice() }));
  g.born = g.strokes.map(() => now);
  g.loops = th.loops.map((l) => ({ ...l, poly: l.poly.slice(), n: 0 }));
  return g;
};
const lengthOf = (th: Thread): number => th.strokes.reduce((a, s) => a + strokeLength(s), 0);
const GOLD: Record<string, number> = { running: 1, cross: 1, zigzag: 2, snowflake: 3, basket: 4, star: 8 };

// One law for all of them: nothing on the thread is spoiled before you pull it. Whatever a thread
// does, it does along the line, at the pull.
export const THREADS: ThreadDef[] = [
  { id: 'cotton', name: 'Red Cotton', cost: 0, color: 0xd2332e, glow: 0, text: 'Workroom red, off the end of your own hair. It has not run out yet.', how: 'Holds. Knocked out of your hand, it waits twice as long to be picked up.', hooks: () => ({ stats: (s) => void (s.dropTime *= 2) }) },
  {
    id: 'fuse', name: 'Fuse Cord', cost: 50, color: 0xf08a3c, glow: 0.2, text: 'Off a firework that was never let off.', how: 'The longer the thread, the bigger the bang: +0.25 multiplier for every full lunge of it. Tears and tough things along the line are scorched.',
    hooks: () => ({
      tally: (_w, t) => void (t.mult += (lengthOf(t.thread) / 236) * 0.25),
      pull: (w, c, th) => {
        const hot = c.total * 0.3;
        for (const t of w.tears) if (t.open && !t.dead && !t.mending && c.anchor.ent !== t && th.touching(t.x, t.y, t.len * 0.5 + 10, w.t + 9, 0)) w.strain(t, Math.round(Math.min(t.strain - 1, hot)));
        for (const e of w.enemies) if (!e.dead && !e.hidden && !e.yank && (e.tough || e.def.cost >= 3) && th.touching(e.x, e.y, e.r + 26, w.t + 9, 0)) w.damage(e, hot, 'burn');
        for (const s of th.strokes) pieces(s, (ax, ay, bx, by) => void w.hazard({ kind: 'embers', x: ax, y: ay, x2: bx, y2: by, r: 14, dur: 1.1, dmg: 0 }));
      },
    }),
  },
  {
    id: 'copper', name: 'Copper Wire', cost: 110, color: 0xe08a4a, glow: 0.12, text: 'From the inside of the wireless.', how: 'Things strung close together spark: +0.12 multiplier for each close pair, up to ten. When you pull, the sparks jump to whatever is near.',
    hooks: () => {
      const pairs = (th: Thread): number => {
        const b = th.beads;
        let n = 0;
        for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (Math.hypot(b[i]!.ent.x - b[j]!.ent.x, b[i]!.ent.y - b[j]!.ent.y) < 120) n++;
        return Math.min(10, n);
      };
      return {
        tally: (_w, t) => void (t.mult += pairs(t.thread) * 0.12),
        pull: (w, c, th) => {
          let z = 0;
          for (const b of th.beads) for (const e of w.enemies) {
            if (z >= 8 || e.dead || e.hidden || e.yank || e.strung || Math.hypot(e.x - b.ent.x, e.y - b.ent.y) > 150) continue;
            z++;
            w.emit({ e: 'arc', x: b.ent.x, y: b.ent.y, x2: e.x, y2: e.y });
            e.stun = Math.max(e.stun, 0.8);
            w.damage(e, c.total * 0.25, 'shock');
          }
        },
      };
    },
  },
  {
    id: 'spider', name: 'Spider Silk', cost: 180, color: 0xdfe6ea, glow: 0.06, text: 'Borrowed from the corner of the ceiling. The owner is out.', how: 'Everything sticks: fliers and heavies are snagged too, from further off, and what is snagged counts for more.',
    hooks: () => ({ stats: (s) => { s.sticky = true; s.snagRadius = 12; s.snagWeight += 0.3; } }),
  },
  {
    id: 'elastic', name: 'Elastic', cost: 260, color: 0xe7b9c4, glow: 0.02, text: 'Out of a pair of plimsolls.', how: 'Pulls twang back. Half a second later everything that landed is struck again, for half; a tear you ended on is tugged again, for a quarter.',
    hooks: () => ({
      stats: (s) => void (s.reelSpeed *= 1.2),
      knot: (w, c) => {
        const x = c.ax, y = c.ay, total = c.total, r = 120 + c.n * 6, t = c.tear && !c.tear.closes ? c.tear.tear : null, tug = c.tear ? c.tear.net * 0.25 : 0;
        w.after(0.45, () => {
          w.emit({ e: 'twang', x, y, r });
          w.areaDamage(x, y, r, total * 0.5, 'knot', 0, 420);
          if (t && !t.dead && tug >= 1) {
            if (tug >= t.strain) w.mend(t, false, 0);
            else w.strain(t, Math.round(tug));
          }
        });
      },
    }),
  },
  {
    id: 'ice', name: 'Ice Yarn', cost: 350, color: 0xa8d3ea, glow: 0.12, text: 'Unravelled from a mitten left out all night.', how: 'Cold comes off it: loose things near your thread are slowed to a crawl. Chilled things shatter over their neighbours when they go.',
    hooks: () => ({
      tick: (w) => {
        const th = w.thread;
        if (th.empty) return;
        for (const e of w.enemies) if (!e.dead && !e.hidden && !e.strung && !e.boss && e.chill < 0.4 && th.touching(e.x, e.y, 84, w.t, 0)) e.chill = 0.8;
      },
      kill: (w, k) => {
        if (k.enemy.chill <= 0 || k.sewn) return;
        w.emit({ e: 'shatter', x: k.enemy.x, y: k.enemy.y, r: 86 });
        w.areaDamage(k.enemy.x, k.enemy.y, 86, Math.max(4, k.enemy.maxHp * 0.45), 'blast', 0, 140);
      },
    }),
  },
  {
    id: 'gold', name: 'Gold Thread', cost: 450, color: 0xf2c451, glow: 0.16, text: 'Theatre gold. Which is to say, not gold.', how: 'Figures pay: one button for the plain ones, eight for a Star. Every 12 buttons in your pocket add 1 to what is on the thread, up to 15.',
    hooks: () => ({
      tally: (w, t) => void (t.chips += Math.min(15, Math.floor((w.purse + (w.n['buttons'] ?? 0)) / 12))),
      pull: (w, c) => void (c.tally.shape && c.n >= 2 && w.dropButtons(c.ax, c.ay, GOLD[c.tally.shape.id] ?? 1)),
    }),
  },
  {
    id: 'shadow', name: 'Shadow Thread', cost: 560, color: 0x6a4f8c, glow: 0.05, text: 'It was behind the sewing box. It has always been behind the sewing box.', how: 'After a pull your line stays behind as a shadow, goes on catching things for three seconds, and then pulls itself.',
    hooks: () => ({
      pull: (w, _c, th) => {
        if (w.ghosts.some((g) => g.th === th)) return;
        w.ghosts.push({ th: shadowOf(th, w.t), t: 3, kind: 'shadow' });
        // The oldest lets go of whatever is on it.
        if (w.ghosts.length > 3) for (const b of w.ghosts.shift()!.th.beads) if (!b.ent.yank) b.ent.strung = 0;
      },
    }),
  },
];

export const threadById = (id: string): ThreadDef => THREADS.find((t) => t.id === id) ?? THREADS[0]!;
export const strikesPlayer = (_w: World): boolean => false;
