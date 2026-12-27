// Silk: the lunge itself, thirteen ways. Through things, between them, across your own line, off the edge of the cloth, out of
// trouble, in a row, in mid-air, from a long way off, with nothing on the needle at all. And one for picking up after yourself.
//
// Nothing here makes her safe while she stands still, and nothing gives a lunge back for ever: whatever returns a pin does it
// once a thread, or once for each thing on it.
import type { PatchCtx, PatchDef } from '../../run/types.ts';
import type { Chalk, Ent, Hazard } from '../../sim/types.ts';
import type { Enemy, Prop, Shot, Tear } from '../../sim/ents.ts';
import type { Stats } from '../../sim/stats.ts';
import type { Stroke } from '../../sim/patterns.ts';
import type { Bead, Tally, Thread } from '../../sim/thread.ts';
import type { World } from '../../sim/world.ts';
import { clamp, dist, segDist2, segIntersect } from '../../core/math.ts';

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
 * How strong a patch is altogether. In the middle of a Nine-Patch the same hooks go on twice: whatever is added up simply happens
 * twice over, and whatever cannot (a distance, a time, a width) asks here instead.
 */
const might = (c: PatchCtx): { on: () => void; n: () => number } => {
  let k = 0;
  return { on: () => void k++, n: () => c.lv * Math.max(1, k) };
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

/** Makes the lunge she is on `far` paces long in all, from where she is and without a lurch. She is safe for as long as it lasts. */
const retime = (w: World, far: number): void => {
  const p = w.player, st = w.stats;
  p.lungeDist = far;
  p.lungeDur = Math.max(0.05, (st.lungeTime * far) / st.lungeDist);
  p.lungeT = (1 - (1 - Math.min(1, p.lungeGone / far)) ** (1 / 1.7)) * p.lungeDur;
  p.iframes = Math.max(p.iframes, p.lungeDur - p.lungeT + st.iframes);
};

/** How far in front of her the needle goes. */
const TIP = 24;

/** Where a lunge of `far` along `ang` would end if everything it went through carried it `each` farther. */
const carried = (w: World, ang: number, far: number, each: number): number => {
  const p = w.player, c = Math.cos(ang), n = Math.sin(ang), at: number[] = [];
  for (const list of [w.enemies, w.props, w.shots] as Ent[][]) for (const e of list) {
    if (e.dead || e.yank || (e as Enemy).hidden || (e as Shot).solid || (e.etype === 'prop' && ((e as Prop).def.pin || (e as Prop).def.hard))) continue;
    const u = (e.x - p.x) * c + (e.y - p.y) * n, v = (e.y - p.y) * c - (e.x - p.x) * n, r = e.r + w.stats.pierceRadius;
    if (u > -r && Math.abs(v) < r) at.push(u - Math.sqrt(r * r - v * v));
  }
  for (const t of w.tears) {
    if (!t.open || t.mending || t.dead) continue;
    const hx = t.dx * (t.len / 2), hy = t.dy * (t.len / 2), h = segIntersect(p.x, p.y, p.x + c * 2000, p.y + n * 2000, t.x - hx, t.y - hy, t.x + hx, t.y + hy);
    if (h) at.push(h.t * 2000);
  }
  let L = far;
  for (const u of at.sort((a, b) => a - b)) {
    if (u > L + TIP) break;
    L += each;
  }
  return L;
};

/** As good as going through something new: the pin comes back, and the run goes on. */
const counts = (w: World): void => {
  const p = w.player;
  if (p.refunded) return;
  p.refunded = true;
  p.flow++;
  if (p.charges < w.stats.pins) p.charges++;
};

/** Two loose creatures with the line from (x0, y0) to (x1, y1) running between them, and neither of them on it. */
const gate = (w: World, x0: number, y0: number, x1: number, y1: number, wide: number): { a: Enemy; b: Enemy; x: number; y: number } | null => {
  const l = dist(x0, y0, x1, y1) || 1, c = (x1 - x0) / l, n = (y1 - y0) / l, hits = w.player.state === 'lunge' ? w.player.hits : null;
  const near = w.enemies.filter((e) => !e.dead && !e.strung && !e.yank && !e.hidden && !e.boss && !e.fixed && !hits?.has(e.id) && (e.n['free'] ?? 0) <= w.t
    && Math.abs((e.y - y0) * c - (e.x - x0) * n) > e.r + w.stats.pierceRadius);
  let best: { a: Enemy; b: Enemy; x: number; y: number } | null = null, bd = wide;
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
    const a = near[i]!, b = near[j]!, d = dist(a.x, a.y, b.x, b.y);
    if (d >= bd) continue;
    const h = segIntersect(x0, y0, x1, y1, a.x, a.y, b.x, b.y);
    if (!h) continue;
    bd = d;
    best = { a, b, x: x0 + (x1 - x0) * h.t, y: y0 + (y1 - y0) * h.t };
  }
  return best;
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

/** Seconds a thread stays hot; seconds of chalk that count as the last moment; the widest gap a needle can be threaded through. */
const HOT = 4, LAST = 0.35, GAP = 145;

export const SILK: PatchDef[] = [
  // ------------------------------------------------------------------ plain
  {
    // THROUGH. BIG, FIGURES: looks along rows. A line of five takes her clean across the room.
    // Weight: Reach, not worth: it weighs 0, and bots do not look for rows.
    id: 'slip', name: 'Satin Slip', fabric: 'silk', rarity: 'plain',
    text: 'For each thing a lunge goes through, it goes {a sixth|a third} further.', matched: '{A quarter|A half} further.',
    make: (c) => {
      const each = (c.matched ? 60 : 40) * c.lv;
      return {
        // The aiming line stretches as it sweeps over things, so she can see where it will put her down.
        roomStart: (w) => {
          const see = w.foresee;
          w.foresee = (ang, far, hits) => see.call(w, ang, carried(w, ang, far, each), hits);
        },
        pierce: (w, q) => {
          const p = w.player, left = p.lungeDist - p.lungeGone;
          if (p.state !== 'lunge') return;
          // A straight needle may not miss its landing. One that bends finds the edge for itself.
          const to = w.stats.curve > 0 || w.stats.steps > 1 ? left + each : w.leap(p.x, p.y, p.ldx, p.ldy, left + each);
          if (to < left + 6) return;
          retime(w, p.lungeGone + to);
          if (q.nth > 1) w.emit({ e: 'tick', x: p.x, y: p.y, dx: p.ldx, dy: p.ldy });
          if (q.nth === 2) w.emit({ e: 'patch', id: 'slip', x: p.x, y: p.y });
        },
      };
    },
  },
  {
    // BUTTONS, QUICK. Shut something, run over whatever falls out of it, and throw the next one while your pockets are still ringing.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +16/+23%, +8/+12%, +8/+11%. tools/patches.ts never picks up a button.
    id: 'nimble', name: 'Pearly Queen', fabric: 'silk', rarity: 'plain',
    text: 'Buttons you pick up add {+0.2} multiplier each to your next pull, up to {+4}.', matched: '{+0.3} each, up to {+6}.',
    make: (c) => {
      let had = 0, got = 0, rang = -9;
      return {
        roomStart: (w) => void (had = w.n['buttons'] ?? 0),
        tick: (w) => {
          const now = w.n['buttons'] ?? 0, n = now - had, p = w.player;
          had = now;
          if (n <= 0 || w.cleared) return;
          // 20 is a handful. A Duffel Coat throws down 50, and picking those up again was worth +15.
          got = Math.min(20, got + n);
          // They come in by the handful: one ring for each handful, a little wider every time.
          if (w.t - rang < 0.2) return;
          rang = w.t;
          w.emit({ e: 'darn', x: p.x, y: p.y, r: 22 + Math.min(20, got) * 2 });
          w.emit({ e: 'patch', id: 'nimble', x: p.x, y: p.y });
        },
        tally: (w, t) => void (t.thread === w.thread && t.beads > 0 && (t.mult += got * (c.matched ? 0.3 : 0.2) * c.lv)),
        pull: (w, k, th) => {
          if (th !== w.thread || !got) return;
          got = 0;
          w.emit({ e: 'spill', x: w.player.x, y: w.player.y, x2: k.ax, y2: k.ay });
          w.emit({ e: 'patch', id: 'nimble', x: k.ax, y: k.ay });
        },
      };
    },
  },
  {
    // QUICK, FIGURES. Looks for the longest line in the room before it pulls anything at all.
    // Weight: Reach, not worth: it weighs 0. Look at tears a minute.
    id: 'casting-on', name: 'Casting On', fabric: 'silk', rarity: 'plain',
    text: 'The first lunge of every thread can go {twice|three times} as far.', matched: 'So can the second.',
    make: (c) => {
      const m = might(c), far = live('lungeDist'), slow = live('lungeTime'), n = c.matched ? 2 : 1;
      let th: Thread | null = null, used = 0, at = -1;
      return {
        roomStart: m.on,
        lunge: (w) => {
          if (at === w.ticks) return;
          at = w.ticks;
          if (used < n) w.emit({ e: 'patch', id: 'casting-on', x: w.player.x, y: w.player.y });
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
          far(w, used < n ? 1 + m.n() : 1);
          slow(w, used < n ? 1 + 0.5 * m.n() : 1);
        },
      };
    },
  },
  {
    // LOOPS, FIGURES. Aim off the cloth and it comes back at you.
    // Weight: Reach, not worth: bots do not aim off the edge.
    id: 'rolled-hem', name: 'Rolled Hem', fabric: 'silk', rarity: 'plain',
    text: 'Lunges bounce off the edge of the cloth and carry on{|, half as far again}.', matched: 'And what they string after the bounce counts {double|three times over}.',
    make: (c) => {
      const m = might(c), book = ledger();
      let banked = false, want = 0, fresh = false, out: { at: number; dx: number; dy: number; rx: number; ry: number; far: number } | null = null;
      /** Needles that bend go straight after a bounce, or they would only turn back into the wall. */
      let bent: { s: Stats; curve: number; steps: number } | null = null;
      /** Which way off the edge just ahead of (x, y), and how far. The cloth is cut square, so ask which way is barred. */
      const off = (w: World, x: number, y: number, dx: number, dy: number, rest: number): { rx: number; ry: number; far: number } | null => {
        const r = w.player.bodyR * 0.8, barX = !w.arena.inside(x + Math.sign(dx) * 8, y, r), barY = !w.arena.inside(x, y + Math.sign(dy) * 8, r), both = barX === barY;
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
        retime(w, p.lungeGone + far);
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
        roomStart: m.on,
        lunge: (_w, l) => {
          want = l.dist;
          fresh = true;
          banked = false;
          out = null;
        },
        strung: (w, b) => {
          if (!c.matched || !banked || w.player.state !== 'lunge' || b.how === 'snagged') return;
          book.set(b, c.lv);
          w.emit({ e: 'darn', x: b.ent.x, y: b.ent.y, r: b.ent.r + 14 });
        },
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
              const at = p.lungeDist, rest = Math.max(120, st.lungeDist - at) * (1 + 0.5 * (m.n() - 1));
              const o = bendy ? { rx: 0, ry: 0, far: rest } : off(w, p.x + p.ldx * at, p.y + p.ldy * at, p.ldx, p.ldy, rest);
              if (o) {
                out = { at, dx: p.ldx, dy: p.ldy, ...o };
                retime(w, at + o.far);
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
    // BETWEEN. FIGURES, QUICK, SETS. Down the aisle, and both sides come too.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +8/+7%, +23/+29%, +17/+15%. tools/patches.ts cannot see what it puts on the thread.
    id: 'eye-of-the-needle', name: 'Eye of the Needle', fabric: 'silk', rarity: 'plain',
    text: 'Lunge through the gap between 2 creatures{|, even a wide one,} and both are caught.', matched: 'And count in full.',
    make: (c) => {
      const m = might(c), wide = (): number => GAP * (1 + 0.35 * (m.n() - 1));
      let said = -1;
      return {
        // A lunge that threads a gap draws, and the aiming line should know it.
        roomStart: (w) => {
          m.on();
          const see = w.foresee;
          w.foresee = (ang, far, hits) => {
            const r = see.call(w, ang, far, hits), p = w.player;
            return r.better || hits !== undefined || !gate(w, p.x, p.y, r.x, r.y, wide()) ? r : see.call(w, ang, far, 2);
          };
        },
        tick: (w) => {
          const p = w.player, th = w.thread, s = th.strokes[th.strokes.length - 1];
          if (p.state !== 'lunge' || !s) return;
          for (let k = 0; k < 6; k++) {
            const g = gate(w, p.px, p.py, p.x + p.ldx * TIP, p.y + p.ldy * TIP, wide());
            if (!g) return;
            for (const e of [g.a, g.b]) {
              // Which side it came in from is the side it hangs.
              const d = ((e.x - g.x) * -p.ldy + (e.y - g.y) * p.ldx > 0 ? 1 : -1) * (e.r * 0.7);
              p.hits.add(e.id);
              fetch(w, e, c.matched ? 'pierced' : 'snagged', g.x - p.ldy * d, g.y + p.ldx * d, 0.45);
              s.hits++;
            }
            s.loaded = true;
            counts(w);
            w.freeze(0.03);
            w.emit({ e: 'spill', x: g.a.x, y: g.a.y, x2: g.b.x, y2: g.b.y });
            if (said !== s.x0 + s.y0) w.emit({ e: 'patch', id: 'eye-of-the-needle', x: g.x, y: g.y });
            said = s.x0 + s.y0;
          }
        },
      };
    },
  },
  {
    // QUICK, LACING. Greed against the clock, and the clock is written on the needle.
    id: 'hot-iron', name: 'Hot Iron', fabric: 'silk', rarity: 'plain',
    text: 'A new thread is hot: {+1.2} multiplier, cooling to nothing in 4 seconds.', matched: '{+2} to begin with.',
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
    // ACROSS, and across, and across. FIGURES, LOOPS. Five crossings is a whole Star, and about as far as it goes,
    // or somebody with enough pins could scribble on one spot for ever.
    id: 'tartan-trews', name: 'Tartan Trews', fabric: 'silk', rarity: 'plain',
    text: 'Every place your thread crosses itself adds {+0.8} multiplier, up to {+4}.', matched: '{+1.5} instead, up to {+8}.',
    make: (c) => ({
      tally: (_w, t) => void (t.mult += (c.matched ? Math.min(8, t.crossings.length * 1.5) : Math.min(4, t.crossings.length * 0.8)) * c.lv),
      // Each one is ringed as it is made, for as long as they still count.
      lungeEnd: (w) => {
        const th = w.thread, k = th.strokes.length - 1, fresh = th.crossings.filter((x) => x.b === k), room = (c.matched ? 6 : 5) - th.crossings.length + fresh.length;
        for (const x of fresh.slice(0, Math.max(0, room))) {
          w.emit({ e: 'darn', x: x.x, y: x.y, r: 32 });
          w.emit({ e: 'patch', id: 'tartan-trews', x: x.x, y: x.y });
        }
      },
      pull: (w, k) => void (k.tally.crossings.length > 0 && w.emit({ e: 'patch', id: 'tartan-trews', x: k.ax, y: k.ay })),
    }),
  },
  {
    // FIGURES, LOOPS, BIG. Cross beside a crowd and it becomes a heap; go through the heap and it is a Running Stitch.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +3/+4%, +5/+8%, +4/+8%. Bots only cross by accident.
    id: 'pucker', name: 'Pucker', fabric: 'silk', rarity: 'plain',
    text: 'Cross your own thread and everything loose nearby{|, and a good way off,} is dragged to the spot and strung.', matched: 'From half as far away again.',
    make: (c) => {
      const m = might(c);
      return {
        roomStart: m.on,
        lungeEnd: (w) => {
          const th = w.thread, k = th.strokes.length - 1, R = (c.matched ? 255 : 170) * (1 + 0.4 * (m.n() - 1));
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
    text: 'Each lunge in a row that catches something adds {+0.1} multiplier to pulls, up to {+1}, until you miss or are hurt.', matched: '{+0.17} each, up to {+1.7}.',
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
        pull: (w, k, th) => void (th === w.thread && w.player.flow > 2 && w.emit({ e: 'patch', id: 'featherstitch', x: k.ax, y: k.ay })),
      };
    },
  },
  {
    // WITH NOTHING ON IT. FIGURES, BIG. Fill the thread first and draw on it afterwards: pins become ink.
    // Weight: Bots do not draw with nothing on the needle, so it weighs 0. A Star on a full thread is +9.
    id: 'blind-stitch', name: 'Blind Stitch', fabric: 'silk', rarity: 'fine',
    text: 'Lunges that catch nothing still count towards figures{|, and the first 5 use up no thread}.', matched: 'And the first {5|10} use up no thread{|, and 2 no pins}.',
    make: (c) => {
      const m = might(c), kind = (): number => (c.matched ? 1 : 0) + m.n() - 1, blind = new Set<Stroke>();
      // Reinforced and matched, two on each thread cost no pin either; afresh only after a pull with something on it, or an
      // empty tug would buy a free lunge.
      let sheet: Stats | null = null, lent = 0, spare = 2;
      return {
        // The aiming line is drawn from what the world foresees: let it see these too.
        roomStart: (w) => {
          m.on();
          const see = w.foresee;
          w.foresee = (ang, far, hits) => {
            const r = see.call(w, ang, far, hits);
            return r.better || hits ? r : see.call(w, ang, far, 1);
          };
        },
        shape: (w, s) => {
          if (w.player.refunded) return;
          w.emit({ e: 'patch', id: 'blind-stitch', x: s.x, y: s.y });
          w.emit({ e: 'darn', x: s.x, y: s.y, r: s.r + 24 });
        },
        lungeEnd: (w) => {
          const p = w.player;
          if (kind() < 2 || spare <= 0 || p.refunded || p.charges >= w.stats.pins) return;
          spare--;
          p.charges++;
          w.emit({ e: 'charge', n: p.charges });
        },
        pull: () => void (spare = 2),
        tick: (w) => {
          const th = w.thread, s = th.strokes[th.strokes.length - 1];
          if (s && th.drawing && w.player.state === 'lunge') s.loaded = true;
          if (kind() < 1) return;
          // The thread is let out by a stroke for each blind one on it, up to a point: past eighteen or so in all, reading the
          // figure takes longer than drawing it.
          if (s && !th.drawing && s.hits === 0 && s.loaded) blind.add(s);
          for (const q of blind) if (!th.strokes.includes(q)) blind.delete(q);
          if (w.stats !== sheet) {
            sheet = w.stats;
            lent = 0;
          }
          const more = Math.min(blind.size, 5 * kind(), Math.max(0, 18 - (w.stats.spool - lent)));
          w.stats.spool += more - lent;
          lent = more;
        },
      };
    },
  },
  {
    // QUICK, LACING, and a use for every other patch that makes a lunge longer: the last one, from as far off as possible.
    // Weight: Bots never pull in mid-lunge, so it weighs 0. A full lunge is +0.9, matched +1.6: a sixth more in the Garden, a tenth in the Kitchen.
    id: 'flying-geese', name: 'Flying Geese', fabric: 'silk', rarity: 'fine',
    text: 'Pull in mid-lunge and the further that lunge goes, the more it adds: {+0.9} multiplier at full stretch.', matched: '{+1.7} instead.',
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
    // OUT OF. Living dangerously, BIG, COMFORT. Stand in it. Stand in it. A tear is drawing breath and they are all coming in. Now.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +2/+2%, +6/+3%, +1/+2%. Bots do not wait for the last moment.
    id: 'by-a-thread', name: 'By a Thread', fabric: 'silk', rarity: 'fine',
    text: 'Lunge out of chalk at the last moment and whoever drew it, or is left in it, is caught and counts {double|three times over}.', matched: '{Three|Five} times over.',
    make: (c) => {
      const book = ledger();
      let from: Chalk[] = [], run = 0;
      return {
        tally: book.count,
        lunge: (w) => {
          run = w.player.flow;
          from = w.chalks.filter((k) => k.dur - k.t <= LAST && inChalk(k, w.player.x, w.player.y));
        },
        lungeEnd: (w) => {
          const p = w.player, th = w.thread, s = th.strokes[th.strokes.length - 1], near = from.filter((k) => !inChalk(k, p.x, p.y));
          from = [];
          if (!near.length || !s) return;
          const L = Math.max(1, dist(s.x0, s.y0, s.x1, s.y1)), along = (e: Enemy): number => ((e.x - s.x0) * (s.x1 - s.x0) + (e.y - s.y0) * (s.y1 - s.y0)) / L;
          const got = w.enemies.filter((e) => loose(e, w) && near.some((k) => k.owner === e.id || inChalk(k, e.x, e.y))).sort((a, b) => along(a) - along(b));
          // Whatever drew it may be more than any thread will hold. Then it is whoever is nearest.
          const alone = got.length ? null : w.nearestEnemy(p.x, p.y, 420, (e) => !loose(e, w));
          if (alone) got.push(alone);
          got.forEach((e, i) => {
            const u = got.length > 1 ? 0.12 + (0.76 * i) / (got.length - 1) : clamp(along(e) / L, 0.15, 0.85);
            if (i < 6) w.emit({ e: 'arc', x: p.x, y: p.y, x2: e.x, y2: e.y });
            fetch(w, e, 'pierced', s.x0 + (s.x1 - s.x0) * u, s.y0 + (s.y1 - s.y0) * u, 0.6);
            const b = th.beads.find((q) => q.ent === e);
            if (b) book.set(b, (c.matched ? 2 : 1) * c.lv);
          });
          if (!got.length) return;
          // That was no miss.
          if (!p.refunded) p.flow = run;
          counts(w);
          p.landT = w.stats.landing;
          w.emit({ e: 'patch', id: 'by-a-thread', x: p.x, y: p.y });
        },
      };
    },
  },
  {
    // BIG, living dangerously, SETS (a Sampler gives every pin back again).
    id: 'pin-money', name: 'Pin Money', fabric: 'silk', rarity: 'fine',
    text: 'A pull spends all your pins but 1, for {+0.5} multiplier each.', matched: '{+0.8} instead.',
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
    // GROWTH, QUICK, FIGURES. There are three or four tears in a square: finish in the air every time, and by the Kitchen she goes
    // half as far again.
    // Weight: Reach, not worth, and bots never pull in mid-lunge.
    id: 'seven-league', name: 'Seven-League Slippers', fabric: 'silk', rarity: 'fine',
    text: 'Shut a tear with a pull in mid-lunge and your lunges go {2.5%} further until morning.', matched: '{4%} each time.',
    sofar: (m) => ((m['far'] ?? 0) > 0 ? `**${((100 * m['far']!) / 236).toFixed(1).replace(/\.0$/, '')}%** further` : ''),
    make: (c) => {
      const due = new Set<Tear>(), BASE = 236;
      let air = false, was = 0, last: Tear | null = null;
      return {
        // Longer, and only half as much slower: she moves like it.
        stats: (s) => {
          const k = (c.mem['far'] ?? 0) / BASE;
          s.lungeDist *= 1 + k;
          s.lungeTime *= 1 + k * 0.5;
        },
        lungeEnd: (w) => void (air = w.player.flying),
        pull: (w, k, th) => void (air && th === w.thread && k.tear?.closes && due.add(k.tear.tear)),
        tick: () => void (air = false),
        mend: (w, m) => {
          if (!due.has(m.tear)) return;
          if (last !== m.tear) {
            last = m.tear;
            was = c.mem['far'] ?? 0;
            c.mem['far'] = was + (c.matched ? 9 : 6) * c.lv;
            // Once the tear has had its moment: a ring, as far out as she can go now.
            w.after(0.5, () => {
              const p = w.player;
              w.emit({ e: 'patch', id: 'seven-league', x: p.x, y: p.y });
              w.emit({ e: 'darn', x: p.x, y: p.y, r: w.stats.lungeDist });
              w.emit({ e: 'sfx', id: 'matched', x: p.x, y: p.y, power: 0.7 });
            });
          }
          // The sheet in use was made before this one: let it out too.
          const now = c.mem['far'] ?? 0;
          w.stats.lungeDist *= (BASE + now) / (BASE + was);
          w.stats.lungeTime *= (BASE + now * 0.5) / (BASE + was * 0.5);
        },
      };
    },
  },
];
