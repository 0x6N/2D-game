// Silk: the lunge itself. How far, how often, where from, and what happens where two of them cross.
//
// Nothing here makes her safe while she stands still, and nothing gives a lunge back for ever: whatever returns a pin does it
// once a thread, or once for each thing on it.
import type { PatchDef } from '../../run/types.ts';
import type { Chalk, Ent, Hazard } from '../../sim/types.ts';
import type { Enemy } from '../../sim/ents.ts';
import type { Stats } from '../../sim/stats.ts';
import type { Stroke } from '../../sim/patterns.ts';
import type { Bead, Tally, Thread } from '../../sim/thread.ts';
import type { World } from '../../sim/world.ts';
import { clamp, dist, segDist2 } from '../../core/math.ts';

// ------------------------------------------------------------------ tools

/**
 * A stat that moves during the fight. The sheet is made afresh whenever the build changes, so this remembers which sheet it is
 * writing on and what it has already written there.
 */
const live = (key: 'lungeDist' | 'lungeTime'): ((w: World, k: number) => void) => {
  let sheet: Stats | null = null, on = 1;
  return (w, k) => {
    if (w.stats !== sheet) {
      sheet = w.stats;
      on = 1;
    }
    if (k === on) return;
    w.stats[key] *= k / on;
    on = k;
  };
};

/**
 * Things that count for more than they weigh. Each is remembered with the moment it was caught, so whatever is dropped and strung
 * again starts afresh.
 */
const ledger = (): { of: (b: Bead) => number; set: (b: Bead, n: number) => void; count: (w: World, t: Tally) => void } => {
  const m = new Map<Ent, { t: number; n: number }>();
  const of = (b: Bead): number => {
    const q = m.get(b.ent);
    return q && q.t === b.t ? q.n : 0;
  };
  return {
    of,
    set: (b, n) => void m.set(b.ent, { t: b.t, n }),
    count: (w, t) => {
      if (m.size) for (const b of t.thread.beads) t.chips += b.ent.weight * (b.how === 'pierced' ? w.stats.beadWeight : w.stats.snagWeight) * of(b);
    },
  };
};

/** Could this be put on the thread, here and now? */
const loose = (e: Enemy, w: World): boolean => !e.dead && !e.strung && !e.yank && !e.hidden && !e.boss && e.emerge <= 0 && (e.n['free'] ?? 0) <= w.t;

/** Hangs a creature on the newest stroke at (x, y), wherever it is standing: the thread fetches it. */
const fetch = (w: World, e: Enemy, how: 'pierced' | 'snagged', x: number, y: number, stun: number): void => {
  const th = w.thread, k = th.strokes.length - 1, s = th.strokes[k];
  if (!s) return;
  w.catch({ ent: e, how, k, u: dist(s.x0, s.y0, x, y), hx: e.fixed ? e.x : x, hy: e.fixed ? e.y : y, t: w.t });
  e.toss = null;
  e.stun = Math.max(e.stun, stun);
  w.emit({ e: 'snag', ent: e, x, y, n: th.beads.length });
};

/** Is somebody standing here going to be sorry? */
const inChalk = (c: Chalk, x: number, y: number): boolean => {
  if (c.kind === 'line') return segDist2(x, y, c.x, c.y, c.x2, c.y2) < (c.w / 2 + 9) ** 2;
  const d = dist(x, y, c.x, c.y);
  if (d > c.r + 6) return false;
  if (c.kind === 'circle' || d < 20) return true;
  const a = Math.atan2(y - c.y, x - c.x) - c.ang;
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < c.half + 0.08;
};

/** Seconds a thread stays hot, and seconds of chalk that count as the last moment. */
const HOT = 5, LAST = 0.35;

export const SILK: PatchDef[] = [
  // ------------------------------------------------------------------ plain
  {
    id: 'slip', name: 'Slip Stitch', fabric: 'silk', rarity: 'plain',
    text: 'Lunges carry 20% further.', matched: 'And you have 1 more pin.',
    make: (c) => ({ stats: (s) => {
      s.lungeDist *= 1 + 0.2 * c.lv;
      if (c.matched) s.pins += c.lv;
    } }),
  },
  {
    // COMFORT, BIG, and time to see the next figure. The room stays slow for exactly as long as she keeps catching things.
    id: 'nimble', name: 'Stocking Feet', fabric: 'silk', rarity: 'plain',
    text: 'Whenever you catch something, everything but you slows to half speed for 0.4 seconds.', matched: 'For 0.7 seconds.',
    make: (c) => {
      let quiet = -9;
      return {
        pierce: (w, q) => {
          if (q.again || (q.ent.etype !== 'enemy' && q.ent.etype !== 'prop')) return;
          w.hushT = Math.max(w.hushT, (c.matched ? 0.7 : 0.4) * c.lv);
          // Said once at the start of a quiet spell, not at every step.
          if (w.t - quiet > 1.2) {
            w.emit({ e: 'patch', id: 'nimble', x: q.x, y: q.y });
            w.emit({ e: 'sfx', id: 'hush', x: q.x, y: q.y, power: 0.3 });
          }
          quiet = w.t;
        },
      };
    },
  },
  {
    // QUICK, FIGURES. Looks for the longest line in the room before it pulls anything at all.
    id: 'casting-on', name: 'Casting On', fabric: 'silk', rarity: 'plain',
    text: 'The first lunge of every thread goes twice as far.', matched: 'So does the second.',
    make: (c) => {
      const far = live('lungeDist'), slow = live('lungeTime'), n = c.matched ? 2 : 1;
      let th: Thread | null = null, used = 0;
      return {
        lunge: (w) => {
          if (used < n && w.stats.lungeDist > 0) w.emit({ e: 'patch', id: 'casting-on', x: w.player.x, y: w.player.y });
          used++;
        },
        // Picked up off the floor it is the same old thread.
        regrab: (w) => {
          th = w.thread;
          used = n;
        },
        tick: (w) => {
          if (w.thread !== th || w.thread.empty) {
            th = w.thread;
            used = 0;
          }
          far(w, used < n ? 1 + c.lv : 1);
          slow(w, used < n ? 1 + 0.5 * c.lv : 1);
        },
      };
    },
  },
  {
    // LOOPS, FIGURES. Aim off the cloth and it comes back at you.
    id: 'rolled-hem', name: 'Rolled Hem', fabric: 'silk', rarity: 'plain',
    text: 'Lunges bounce off the edge of the cloth and carry on.', matched: 'And whatever they string after it counts double.',
    make: (c) => {
      const more = 1 + 0.5 * (c.lv - 1), book = ledger();
      let banked = false;
      let want = 0, fresh = false, out: { at: number; dx: number; dy: number; rx: number; ry: number; far: number } | null = null;
      /** Needles that bend go straight after a bounce, or they would only turn back into the wall. */
      let bent: { s: Stats; curve: number; steps: number } | null = null;
      /** Which way off the edge just ahead of (x, y), and how far. The cloth is cut square, so ask which way is barred. */
      const off = (w: World, x: number, y: number, dx: number, dy: number, rest: number): { rx: number; ry: number; far: number } | null => {
        const m = w.player.bodyR * 0.8, barX = !w.arena.inside(x + Math.sign(dx) * 8, y, m), barY = !w.arena.inside(x, y + Math.sign(dy) * 8, m), both = barX === barY;
        for (const [rx, ry] of [[both || barX ? -dx : dx, both || barY ? -dy : dy], [-dx, -dy]] as const) {
          const far = w.leap(x, y, rx, ry, rest);
          if (far >= 60) return { rx, ry, far };
        }
        return null;
      };
      const turn = (w: World, rx: number, ry: number, far: number): void => {
        const p = w.player, st = w.stats, th = w.thread, s = th.strokes[th.strokes.length - 1];
        if (!s) return;
        s.x1 = p.x;
        s.y1 = p.y;
        th.corner(p.x, p.y);
        p.ldx = rx;
        p.ldy = ry;
        p.face = Math.atan2(ry, rx);
        // Carry on as if the lunge had always been this long, without a lurch.
        const D = p.lungeGone + far;
        p.lungeDist = D;
        p.lungeDur = Math.max(0.05, (st.lungeTime * D) / st.lungeDist);
        p.lungeT = (1 - (1 - p.lungeGone / D) ** (1 / 1.7)) * p.lungeDur;
        p.iframes = Math.max(p.iframes, p.lungeDur - p.lungeT + st.iframes);
        if (st.curve > 0 || st.steps > 1) {
          bent = { s: st, curve: st.curve, steps: st.steps };
          st.curve = 0;
          st.steps = 1;
        }
        banked = true;
        w.freeze(0.02);
        w.emit({ e: 'tick', x: p.x, y: p.y, dx: rx, dy: ry });
        w.emit({ e: 'sfx', id: 'twang', x: p.x, y: p.y, power: 0.4 });
        w.emit({ e: 'patch', id: 'rolled-hem', x: p.x, y: p.y });
      };
      return {
        lunge: (_w, l) => {
          want = l.dist;
          fresh = true;
          banked = false;
          out = null;
        },
        strung: (w, b) => void (c.matched && banked && w.player.state === 'lunge' && b.how !== 'snagged' && book.set(b, c.lv)),
        tally: book.count,
        tick: (w) => {
          const p = w.player, st = w.stats;
          if (p.state !== 'lunge') {
            if (bent) {
              bent.s.curve = bent.curve;
              bent.s.steps = bent.steps;
              bent = null;
            }
            fresh = false;
            out = null;
            return;
          }
          const bendy = st.curve > 0 || st.steps > 1;
          if (fresh) {
            fresh = false;
            // Stopped short of where it was going: only the edge does that.
            if (p.lungeDist < want - 14) {
              const at = p.lungeDist, rest = Math.max(120, st.lungeDist - at) * more;
              const o = bendy ? { rx: 0, ry: 0, far: rest } : off(w, p.x + p.ldx * at, p.y + p.ldy * at, p.ldx, p.ldy, rest);
              if (o) {
                out = { at, dx: p.ldx, dy: p.ldy, ...o };
                p.lungeDist = at + o.far;
                p.lungeDur = Math.max(0.05, (st.lungeTime * p.lungeDist) / st.lungeDist);
                p.iframes = Math.max(p.iframes, p.lungeDur + st.iframes);
              }
            }
          }
          const o = out;
          if (!o) return;
          if (bendy) {
            if (!w.arena.resolve(p.x + p.ldx * 7, p.y + p.ldy * 7, p.bodyR).hit) return;
            out = null;
            const q = off(w, p.x, p.y, p.ldx, p.ldy, o.far);
            if (q) turn(w, q.rx, q.ry, q.far);
          } else if (p.ldx !== o.dx || p.ldy !== o.dy) out = null; // Something else has already sent her another way.
          else if (p.lungeGone >= o.at) {
            const over = p.lungeGone - o.at;
            out = null;
            p.x -= p.ldx * over;
            p.y -= p.ldy * over;
            p.lungeGone = o.at;
            turn(w, o.rx, o.ry, o.far);
          }
        },
      };
    },
  },
  {
    // BIG, ANCHORS, LACING. String it, finish it, run.
    id: 'arms-length', name: 'Arm\'s Length', fabric: 'silk', rarity: 'plain',
    text: 'Pulls gain +0.5 multiplier for every 100 paces between you and what you end on.', matched: '+0.8 instead.',
    make: (c) => ({
      tally: (w, t) => {
        const a = t.beads > 0 ? t.thread.anchor() : null;
        if (a) t.mult += (dist(w.player.x, w.player.y, a.x, a.y) / 100) * (c.matched ? 0.8 : 0.5) * c.lv;
      },
      pull: (w, k) => {
        const p = w.player;
        if (dist(p.x, p.y, k.ax, k.ay) < 200) return;
        w.emit({ e: 'patch', id: 'arms-length', x: p.x, y: p.y });
        w.emit({ e: 'spill', x: p.x, y: p.y, x2: k.ax, y2: k.ay });
      },
    }),
  },
  {
    // QUICK, LACING. Greed against the clock, and the clock is written on the needle.
    id: 'hot-iron', name: 'Hot Iron', fabric: 'silk', rarity: 'plain',
    text: 'Every thread starts hot, at +1.2 multiplier, and cools to nothing in 5 seconds.', matched: 'It starts at +2.',
    make: (c) => {
      let lit: { th: Thread; t: number } | null = null;
      const glow = new Map<Stroke, Hazard>();
      const heat = (w: World, th: Thread): number => {
        if (!th.beads.length) return 0;
        const from = lit?.th === th ? lit.t : th.beads.reduce((m, b) => Math.min(m, b.t), Infinity);
        return clamp(1 - (w.t - from) / HOT, 0, 1);
      };
      return {
        strung: (w) => void (w.thread.beads.length === 1 && (lit = { th: w.thread, t: w.t })),
        tally: (w, t) => void (t.mult += heat(w, t.thread) * (c.matched ? 2 : 1.2) * c.lv),
        lungeEnd: (w) => {
          const th = w.thread, s = th.strokes[th.strokes.length - 1], h = heat(w, th);
          if (s && h > 0.05 && !glow.has(s)) glow.set(s, w.hazard({ kind: 'embers', x: s.x0, y: s.y0, x2: s.x1, y2: s.y1, r: 14, dur: h * HOT, dmg: 0 }));
        },
        tick: (w) => {
          for (const [s, h] of glow) if (h.dead || !w.thread.strokes.includes(s)) {
            h.dead = true;
            glow.delete(s);
          }
        },
        pull: (w, k, th) => {
          if (heat(w, th) < 0.4) return;
          w.emit({ e: 'patch', id: 'hot-iron', x: k.ax, y: k.ay });
          w.emit({ e: 'sfx', id: 'burn', x: k.ax, y: k.ay, power: 0.6 });
        },
      };
    },
  },
  {
    // FIGURES, LOOPS.
    id: 'cats-cradle', name: 'Cat\'s Cradle', fabric: 'silk', rarity: 'plain',
    text: 'Every place your thread crosses itself adds +0.4 multiplier.', matched: '+0.8 instead.',
    make: (c) => ({
      tally: (_w, t) => void (t.mult += t.crossings.length * (c.matched ? 0.8 : 0.4) * c.lv),
      pull: (w, k) => void (k.tally.crossings.length > 1 && w.emit({ e: 'patch', id: 'cats-cradle', x: k.ax, y: k.ay })),
    }),
  },
  {
    // FIGURES, LOOPS, BIG. Cross beside a crowd and it becomes a heap; go through the heap and it is a Running Stitch.
    id: 'pucker', name: 'Pucker', fabric: 'silk', rarity: 'plain',
    text: 'Where your thread crosses itself, everything loose nearby is dragged onto it.', matched: 'From half as far away again.',
    make: (c) => {
      const R = (c.matched ? 255 : 170) * (1 + 0.4 * (c.lv - 1));
      return {
        lungeEnd: (w) => {
          const th = w.thread, k = th.strokes.length - 1;
          for (const x of th.crossings) {
            if (x.b !== k) continue;
            const near = w.enemies.filter((e) => loose(e, w) && !e.fixed && dist(e.x, e.y, x.x, x.y) < R + e.r * 0.5);
            if (!near.length) continue;
            near.forEach((e, i) => fetch(w, e, 'snagged', x.x + Math.cos(i * 2.4) * 11 * Math.sqrt(i), x.y + Math.sin(i * 2.4) * 11 * Math.sqrt(i), 0.45));
            w.emit({ e: 'twang', x: x.x, y: x.y, r: R });
            w.emit({ e: 'patch', id: 'pucker', x: x.x, y: x.y });
          }
        },
      };
    },
  },
  // ------------------------------------------------------------------ fine
  {
    // QUICK, LACING, living dangerously: she can only dodge by going through something.
    id: 'featherstitch', name: 'Featherstitch', fabric: 'silk', rarity: 'fine',
    text: 'Each lunge in a row that catches something adds +0.1 multiplier to your pulls, up to +1, until you miss.', matched: '+0.17 each, up to +1.7.',
    make: (c) => {
      let was = 0;
      return {
        tally: (w, t) => void (t.mult += Math.min(10, w.player.flow) * (c.matched ? 0.17 : 0.1) * c.lv),
        lungeEnd: (w) => {
          const p = w.player, n = p.flow;
          if (n > was && n > 1) w.emit({ e: 'darn', x: p.x, y: p.y, r: 14 + Math.min(10, n) * 4 });
          if (n === 10 && was < 10) w.emit({ e: 'patch', id: 'featherstitch', x: p.x, y: p.y });
          if (n === 0 && was > 3) w.emit({ e: 'sfx', id: 'slip', x: p.x, y: p.y, power: 0.8 });
          was = n;
        },
      };
    },
  },
  {
    // FIGURES, BIG. Pins become ink.
    id: 'blind-stitch', name: 'Blind Stitch', fabric: 'silk', rarity: 'fine',
    text: 'Lunges that catch nothing still count towards figures, and use up no thread.', matched: 'And the first 2 on each thread cost no pin.',
    make: (c) => {
      const blind = new Set<Stroke>();
      // Pins are given back afresh only by a pull with something on it, or an empty tug would buy a free lunge.
      let sheet: Stats | null = null, lent = 0, spare = 2 * c.lv;
      return {
        // The aiming line is drawn from what the world foresees: let it see these too.
        roomStart: (w) => {
          const see = w.foresee;
          w.foresee = (ang, far, hits) => {
            const r = see.call(w, ang, far, hits);
            return r.better || hits ? r : see.call(w, ang, far, 1);
          };
        },
        shape: (w, s) => void (!w.player.refunded && w.emit({ e: 'patch', id: 'blind-stitch', x: s.x, y: s.y })),
        lungeEnd: (w) => {
          const p = w.player;
          if (!c.matched || spare <= 0 || p.refunded || p.charges >= w.stats.pins) return;
          spare--;
          p.charges++;
          w.emit({ e: 'charge', n: p.charges });
        },
        pull: () => void (spare = 2 * c.lv),
        tick: (w) => {
          const th = w.thread, s = th.strokes[th.strokes.length - 1];
          if (s && th.drawing && w.player.state === 'lunge') s.loaded = true;
          // The thread is let out by as many strokes as there are blind ones on it.
          if (s && !th.drawing && s.hits === 0 && s.loaded) blind.add(s);
          for (const q of blind) if (!th.strokes.includes(q)) blind.delete(q);
          if (w.stats !== sheet) {
            sheet = w.stats;
            lent = 0;
          }
          w.stats.spool += blind.size - lent;
          lent = blind.size;
        },
      };
    },
  },
  {
    // QUICK, LACING, and a use for every other patch that makes a lunge longer: the last one, from as far off as possible.
    id: 'flying-geese', name: 'Flying Geese', fabric: 'silk', rarity: 'fine',
    text: 'Pull in mid-lunge and every 100 paces of that lunge adds +0.4 multiplier.', matched: '+0.7 instead.',
    make: (c) => {
      /** How far she has come with the pull already asked for: the knot is counted the moment she lands. */
      let far = 0;
      return {
        lungeEnd: (w) => void (far = w.player.flying ? w.player.lungeGone : 0),
        tally: (w, t) => {
          const p = w.player, d = t.thread !== w.thread ? 0 : p.state === 'lunge' && p.flying ? p.lungeGone : far;
          t.mult += (d / 100) * (c.matched ? 0.7 : 0.4) * c.lv;
        },
        pull: (w, _k, th) => {
          const p = w.player, s = th.strokes[th.strokes.length - 1];
          if (!far || th !== w.thread || !s) return;
          far = 0;
          w.emit({ e: 'patch', id: 'flying-geese', x: p.x, y: p.y });
          w.emit({ e: 'spear', x: s.x0, y: s.y0, x2: s.x1, y2: s.y1 });
          w.emit({ e: 'sfx', id: 'flutter', x: p.x, y: p.y });
        },
        tick: () => void (far = 0),
      };
    },
  },
  {
    // Living dangerously, COMFORT, ANCHORS. Stand in it. Stand in it. Now.
    id: 'by-a-thread', name: 'By a Thread', fabric: 'silk', rarity: 'fine',
    text: 'Lunge out of chalk at the last moment and whoever drew it is caught on your thread.', matched: 'And counts double.',
    make: (c) => {
      const book = ledger();
      let from: Chalk[] = [];
      return {
        tally: book.count,
        lunge: (w) => void (from = w.chalks.filter((k) => k.dur - k.t <= LAST && inChalk(k, w.player.x, w.player.y))),
        lungeEnd: (w) => {
          const p = w.player, th = w.thread, s = th.strokes[th.strokes.length - 1];
          const near = from.filter((k) => !inChalk(k, p.x, p.y));
          if (!near.length || !s) return;
          for (const k of near) {
            // Whoever drew it; or, if that is something no thread will hold, whoever is nearest.
            const e = w.enemies.find((q) => q.id === k.owner && loose(q, w)) ?? w.nearestEnemy(p.x, p.y, 420, (q) => !loose(q, w));
            if (!e) continue;
            const u = clamp(((e.x - s.x0) * (s.x1 - s.x0) + (e.y - s.y0) * (s.y1 - s.y0)) / Math.max(1, (s.x1 - s.x0) ** 2 + (s.y1 - s.y0) ** 2), 0.15, 0.85);
            w.emit({ e: 'arc', x: p.x, y: p.y, x2: e.x, y2: e.y });
            fetch(w, e, 'pierced', s.x0 + (s.x1 - s.x0) * u, s.y0 + (s.y1 - s.y0) * u, 0.6);
            const b = c.matched ? th.beads.find((q) => q.ent === e) : undefined;
            if (b) book.set(b, c.lv);
          }
          w.emit({ e: 'patch', id: 'by-a-thread', x: p.x, y: p.y });
        },
      };
    },
  },
  {
    // BIG, living dangerously, SETS (a Sampler gives every pin back again).
    id: 'pin-money', name: 'Pin Money', fabric: 'silk', rarity: 'fine',
    text: 'A pull spends all your pins but 1, for +0.5 multiplier each.', matched: '+0.8 instead.',
    make: (c) => ({
      tally: (w, t) => void (t.thread === w.thread && (t.mult += Math.max(0, w.player.charges - 1) * (c.matched ? 0.8 : 0.5) * c.lv)),
      pull: (w, k, th) => {
        const p = w.player;
        if (th !== w.thread || p.charges < 2) return;
        p.charges = 1;
        w.emit({ e: 'patch', id: 'pin-money', x: p.x, y: p.y });
        w.emit({ e: 'spill', x: p.x, y: p.y, x2: k.ax, y2: k.ay });
        w.emit({ e: 'sfx', id: 'pins', x: p.x, y: p.y, power: 0.5 });
      },
    }),
  },
  {
    // BIG, QUICK. There and back.
    id: 'backstitch', name: 'Backstitch', fabric: 'silk', rarity: 'fine',
    text: 'Go back through something on your thread and it counts double.', matched: 'And you get the pin back.',
    make: (c) => {
      const book = ledger();
      let last: Ent | null = null, at = -1;
      return {
        tally: book.count,
        pierce: (w, q) => {
          const p = w.player, b = q.again ? w.thread.beads.find((o) => o.ent === q.ent) : undefined;
          if (!b || book.of(b) >= c.lv || (last === q.ent && at === w.ticks)) return;
          last = q.ent;
          at = w.ticks;
          book.set(b, book.of(b) + 1);
          if (c.matched && !p.refunded) {
            p.refunded = true;
            if (p.charges < w.stats.pins) p.charges++;
          }
          w.emit({ e: 'darn', x: b.ent.x, y: b.ent.y, r: b.ent.r + 14 });
          w.emit({ e: 'sfx', id: 'stitch', x: b.ent.x, y: b.ent.y, power: 0.7 });
          w.emit({ e: 'patch', id: 'backstitch', x: b.ent.x, y: b.ent.y });
        },
      };
    },
  },
];
