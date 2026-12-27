// Cotton is about catching more: a longer thread, a fuller one, and more out there to put on it.
//
// What each one asks you to do, so that nobody adds the same thing twice:
//   Extra Thread      go once more before the far end slips     Tacky Fingers      lay lines where a crowd will walk
//   Bookends          save the best till last                   Quilting Bee       let the room fill up, then pull
//   Carpet Beater     go to a tear to be fed by it              On the Fly         be there when it breathes, take them in the air
//   One Size Up       start small, and go up every time         Pocket Fluff       lunge where you like: nothing is a miss
//   Hand-Me-Down      keep a pet                                Knot in the End    never stop stringing
//   Playpen           draw the pen first and let them walk in   Dust Bunnies       leave some for later
//   Lint Trap         hunt fluff and nothing else               Cobwebs            put the needle down, and let the thread do the catching
import type { PatchDef } from '../../run/types.ts';
import { materialOf, type World } from '../../sim/world.ts';
import type { Enemy, Prop, Tear } from '../../sim/ents.ts';
import type { Bead, Thread } from '../../sim/thread.ts';
import { pieces, strokeLength, type Stroke } from '../../sim/patterns.ts';
import { angleDiff, dist, lerp, pointInPolygon, segDist2 } from '../../core/math.ts';

// ------------------------------------------------------------------ tools

const fire = (w: World, id: string, x: number, y: number): void => w.emit({ e: 'patch', id, x, y });
/** On the loose and catchable: by a needle, a loop, or anything clever. */
const loose = (e: Enemy): boolean => !e.dead && !e.strung && !e.yank && !e.hidden && !e.boss;
/** What a bead brings to the sum. */
const worth = (w: World, b: Bead): number => b.ent.weight * (b.how === 'pierced' ? w.stats.beadWeight : w.stats.snagWeight);

/** Makes something worth more, for good. Some creatures make up their own minds about their weight as they go along; this goes on top. */
const fatten = (e: Enemy, n: number, scale: number): void => {
  const f = fat.get(e);
  if (f) f.more += n;
  else {
    const q = { own: e.weight, more: n };
    fat.set(e, q);
    Object.defineProperty(e, 'weight', { configurable: true, enumerable: true, get: () => q.own + q.more, set: (v: number) => void (q.own = v) });
  }
  e.scale = scale;
};
const fat = new WeakMap<Enemy, { own: number; more: number }>();

/** Hangs something loose on the live thread, and lets everybody hear it. */
const hang = (w: World, e: Enemy, at: Omit<Bead, 'ent' | 't'>): Bead => {
  const b: Bead = { ent: e, t: w.t, ...at };
  w.catch(b);
  e.toss = null;
  e.stun = Math.max(e.stun, 0.4);
  w.emit({ e: 'snag', ent: e, x: b.hx, y: b.hy, n: w.thread.beads.length });
  return b;
};

/** The thing that has been on the thread longest. What blunders in later never pushes in front of it. */
const first = (th: Thread): Bead | null => th.beads.reduce<Bead | null>((a, b) => (!a || b.t < a.t ? b : a), null);
/** The last thing she put on it herself. */
const last = (th: Thread): Bead | null => th.beads.reduce<Bead | null>((a, b) => (b.how !== 'snagged' && (!a || b.t >= a.t) ? b : a), null);

/** A point part of the way along a stroke, however it bends. */
const along = (s: Stroke, k: number): { x: number; y: number; u: number } => {
  const u = strokeLength(s) * k;
  let x = s.x0, y = s.y0;
  pieces(s, (ax, ay, bx, by, at) => {
    const l = dist(ax, ay, bx, by);
    if (u < at || l < 0.01) return;
    const q = Math.min(1, (u - at) / l);
    x = lerp(ax, bx, q);
    y = lerp(ay, by, q);
  });
  return { x, y, u };
};

/** The middle of a Nine-Patch goes on twice. Its share of being worth so much more: twice a half more is double, not two and a quarter. */
const share = (more: number, worn: number): number => (1 + more * Math.max(1, worn)) ** (1 / Math.max(1, worn));

export const COTTON: PatchDef[] = [
  // ------------------------------------------------------------------ plain
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +6/+6%, +10/+10%, +4/+5%. tools/patches.ts plays without the extra stroke.
    id: 'extra-thread', name: 'Extra Thread', fabric: 'cotton', rarity: 'plain',
    text: 'Your thread is {1 lunge|2 lunges} longer before its far end slips loose.', matched: 'Use it all and the pull gains {+1.5} multiplier.',
    make: (c) => {
      const spent = (w: World, th: Thread): boolean => th.strokes.length >= w.stats.spool;
      return {
        stats: (s) => void (s.spool += c.lv),
        tally: (w, t) => void (c.matched && spent(w, t.thread) && (t.mult += 1.5 * c.lv)),
        // The end is in sight: the far end has started to fray, and the number has jumped.
        lungeEnd: (w) => {
          if (!spent(w, w.thread)) return;
          if (c.matched) w.emit({ e: 'darn', x: w.player.x, y: w.player.y, r: 48 });
          fire(w, 'extra-thread', w.player.x, w.player.y);
        },
      };
    },
  },
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +7/+10%, +15/+9%, +10/+12%. tools/patches.ts cannot see what it puts on the thread.
    id: 'tacky', name: 'Tacky Fingers', fabric: 'cotton', rarity: 'plain',
    text: 'Whatever blunders into your thread drags its {2} nearest neighbours in with it.', matched: 'All of them count in full.',
    make: (c) => {
      let busy = false;
      const pair = new WeakMap<Bead, { to: Bead; x: number; y: number }>();
      return {
        stats: (s) => void (c.matched && (s.snagWeight += 0.5)),
        strung: (w, b) => {
          // One brings two: the neighbours do not bring their own neighbours, or the whole room would come.
          if (busy || b.how !== 'snagged') return;
          busy = true;
          const taken: number[] = [];
          for (let i = 0; i < 2 * c.lv; i++) {
            const e = w.nearestEnemy(b.ent.x, b.ent.y, 130, (q) => !loose(q) || q.emerge > 0 || q.fixed);
            if (!e) break;
            // Each on the side it came from, but not one on top of the other.
            const from = Math.atan2(e.y - b.hy, e.x - b.hx), a = [0, 0.9, -0.9, 1.8, -1.8, 2.7, -2.7].map((o) => from + o).find((q) => taken.every((t) => Math.abs(angleDiff(t, q)) > 0.85)) ?? from;
            const r = (b.ent.r + e.r) * 0.85, x = Math.cos(a) * r, y = Math.sin(a) * r;
            taken.push(a);
            w.emit({ e: 'arc', x: b.hx, y: b.hy, x2: e.x, y2: e.y });
            pair.set(hang(w, e, { how: 'snagged', k: b.k, u: b.u + 0.01, hx: b.hx + x, hy: b.hy + y, side: true }), { to: b, x, y });
            fire(w, 'tacky', e.x, e.y);
          }
          busy = false;
        },
        // Stuck is stuck: wherever the one goes, the other goes.
        tick: (w) => {
          for (const b of w.thread.beads) {
            const p = pair.get(b);
            if (!p || !w.thread.beads.includes(p.to)) continue;
            b.hx = p.to.hx + p.x;
            b.hy = p.to.hy + p.y;
          }
        },
      };
    },
  },
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +11/+22%, +9/+19%, +8/+17%. tools/patches.ts reads high: it only plays in the Garden, where one good catch is a third of the thread.
    id: 'apron', name: 'Bookends', fabric: 'cotton', rarity: 'plain',
    text: 'The last thing you string before a pull counts {double|three times over}.', matched: 'So does the first.',
    make: (c) => {
      const ends = (th: Thread): Bead[] => {
        const z = last(th), a = c.matched ? first(th) : null;
        return [z, a !== z ? a : null].filter((b): b is Bead => b !== null);
      };
      return {
        tally: (w, t) => {
          for (const b of ends(t.thread)) t.chips += worth(w, b) * c.lv;
        },
        pull: (w, k, th) => {
          if (k.n < 2) return;
          for (const b of ends(th)) {
            w.emit({ e: 'darn', x: b.ent.x, y: b.ent.y, r: b.ent.r + 18 });
            fire(w, 'apron', b.ent.x, b.ent.y);
          }
        },
      };
    },
  },
  {
    id: 'quilting-bee', name: 'Quilting Bee', fabric: 'cotton', rarity: 'plain',
    text: 'Pulls gain {+0.25} multiplier for every 5 creatures in the room.', matched: 'For every 3.',
    make: (c) => {
      const here = (w: World): number => w.enemies.reduce((n, e) => n + (e.dead || e.hidden || e.boss ? 0 : 1), 0), per = c.matched ? 3 : 5;
      return {
        tally: (w, t) => void (t.mult += Math.floor(here(w) / per) * 0.25 * c.lv),
        // Everybody who is only watching is counted too, and can be seen to be.
        pull: (w, k) => {
          if (here(w) < per) return;
          let n = 0;
          for (const e of w.enemies) if (loose(e) && n++ < 14) w.emit({ e: 'darn', x: e.x, y: e.y, r: e.r + 10 });
          fire(w, 'quilting-bee', k.ax, k.ay);
        },
      };
    },
  },
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +14/+17%, +12/+14%, +11/+12%. tools/patches.ts cannot see what it puts on the thread.
    id: 'carpet-beater', name: 'Carpet Beater', fabric: 'cotton', rarity: 'plain',
    text: 'Every time you go through a tear it coughs up {a bit|2 bits} of lint.', matched: '{A big bit|Big bits}, worth half as much again.',
    make: (c) => {
      let tickled: Tear[] = [];
      return {
        pierce: (_w, q) => void (q.ent.etype === 'tear' && tickled.push(q.ent as Tear)),
        // Once she is out the other side, or it would only cough it straight onto her needle.
        tick: (w) => {
          if (!tickled.length || w.player.state === 'lunge') return;
          for (const t of tickled) {
            if (t.dead || t.mending || w.enemies.length > 26 || !w.defs.has('lint')) continue;
            const n = w.enemies.length;
            w.exhale(t, Array.from({ length: c.lv }, () => 'lint'), true);
            for (const e of w.enemies.slice(n)) {
              // Over and above what it was going to breathe out anyway, so it does not count against it.
              e.tear = 0;
              if (c.matched) fatten(e, e.weight / 2, 1.45);
            }
            fire(w, 'carpet-beater', t.x, t.y);
          }
          tickled = [];
        },
      };
    },
  },
  {
    id: 'on-the-fly', name: 'On the Fly', fabric: 'cotton', rarity: 'plain',
    text: 'String 3 things still flying out of a tear in one lunge, and the pull gains {+1.5} multiplier.', matched: '2 will do.',
    make: (c) => {
      // Known for certain if it was caught while we watched; otherwise worked out from its age.
      const seen = new WeakMap<Bead, boolean>(), need = c.matched ? 2 : 3;
      const early = (w: World, b: Bead): boolean => b.how === 'pierced' && (seen.get(b) ?? (b.ent.etype === 'enemy' && (b.ent as Enemy).age - (w.t - b.t) < 0.5));
      return {
        strung: (w, b) => {
          if (seen.has(b)) return;
          seen.set(b, b.ent.etype === 'enemy' && (b.ent as Enemy).emerge > 0);
          if (!early(w, b) || w.thread.beads.filter((q) => q.k === b.k && early(w, q)).length !== need) return;
          w.emit({ e: 'darn', x: b.ent.x, y: b.ent.y, r: 60 });
          w.emit({ e: 'sfx', id: 'stitch', x: b.ent.x, y: b.ent.y, power: 1.1 });
          fire(w, 'on-the-fly', b.ent.x, b.ent.y);
        },
        tally: (w, t) => {
          const n = new Map<number, number>();
          for (const b of t.thread.beads) if (early(w, b)) n.set(b.k, (n.get(b.k) ?? 0) + 1);
          for (const v of n.values()) if (v >= need) t.mult += 1.5 * c.lv;
        },
      };
    },
  },
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +13/+21%, +15/+25%, +14/+23%. tools/patches.ts forgets what the last pull had, and pays it every time.
    id: 'one-size-up', name: 'One Size Up', fabric: 'cotton', rarity: 'plain',
    text: 'A pull with more on it than the last one had is worth {a fifth|two fifths} as much again.', matched: '{A third.|Two thirds.}',
    make: (c) => {
      let was = 0, worn = 0;
      return {
        roomStart: () => void worn++,
        tally: (_w, t) => void (t.beads > was && (t.final *= share((c.matched ? 1 / 3 : 1 / 5) * c.lv, worn))),
        strung: (w) => {
          if (!was || w.thread.beads.length !== was + 1) return;
          w.emit({ e: 'darn', x: w.player.x, y: w.player.y, r: 54 });
          fire(w, 'one-size-up', w.player.x, w.player.y);
        },
        pull: (w, k, th) => void (th === w.thread && (was = k.n)),
      };
    },
  },
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +2/+4%, +3/+5%, +1/+3%. Bots never miss on purpose, and somebody who does gets a tenth more for every miss.
    id: 'pocket-fluff', name: 'Pocket Fluff', fabric: 'cotton', rarity: 'plain',
    text: 'A lunge that goes through nothing leaves {a bit|2 bits} of fluff from your pocket on the thread.', matched: 'And each is worth 1 more than the last, up to 15.',
    make: (c) => ({
      lungeEnd: (w, hits) => {
        const th = w.thread, k = th.strokes.length - 1, s = th.strokes[k];
        // A full room gets no fuller, or a thread that never lets go of anything could be fed for ever.
        if (hits > 0 || !s || w.cleared || w.enemies.length > 24 || !w.defs.has('lint')) return;
        for (let i = 0; i < c.lv; i++) {
          const q = along(s, (i + 1) / (c.lv + 1)), e = w.spawn('lint', q.x, q.y);
          e.poor = true;
          // It has been in there for years, and there is plenty more behind it.
          if (c.matched) {
            const n = (c.mem['fluff'] = Math.min(15 - e.weight, (c.mem['fluff'] ?? 0) + 1)), big = 1 + n * 0.07;
            fatten(e, n, big);
            e.r *= Math.sqrt(big);
          }
          hang(w, e, { how: 'pierced', k, u: q.u, hx: q.x, hy: q.y });
          w.emit({ e: 'darn', x: q.x, y: q.y, r: e.r + 13 });
          fire(w, 'pocket-fluff', q.x, q.y);
        }
      },
    }),
  },
  // ------------------------------------------------------------------ fine
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +16/+28%, +17/+23%, +10/+18%. tools/patches.ts cannot see what it puts on the thread.
    id: 'hand-me-down', name: 'Hand-Me-Down', fabric: 'cotton', rarity: 'fine',
    text: 'Pull 2 or more things and the {first of them stays|first 2 of them stay} in your hand, to start the next thread.', matched: '{And is|And are} worth 2 more every time, up to 20.',
    make: (c) => {
      let kept: (Enemy | Prop)[] = [];
      const grow = (e: Enemy | Prop): void => {
        const n = Math.min(2, 20 - e.weight);
        if (n <= 0) return;
        if (e.etype === 'enemy') fatten(e, n, Math.min(2.2, e.scale * 1.09));
        else {
          e.weight += n;
          e.wobble = 1;
        }
      };
      return {
        pull: (w, k, th) => {
          if (th !== w.thread) return;
          // Something always has to go. On its own, the first thing is also the last, and is thrown like anything else.
          const going = (): number => k.flights.length + k.still.length + (k.anchor.kind === 'ent' && !k.flights.some((f) => f.ent === k.anchor.ent) ? 1 : 0);
          let n = c.lv;
          for (const b of th.beads.slice().sort((x, y) => x.t - y.t)) {
            if (n <= 0 || going() < 2) break;
            const i = k.flights.findIndex((f) => f.ent === b.ent);
            if (i < 0 || b.ent.etype === 'shot') continue;
            const e = b.ent as Enemy | Prop;
            k.flights.splice(i, 1);
            e.yank = 0;
            e.strung = 1;
            kept.push(e);
            if (c.matched) grow(e);
            n--;
            fire(w, 'hand-me-down', e.x, e.y);
          }
        },
        tick: (w, dt) => {
          kept = kept.filter((e) => !e.dead && !e.yank);
          if (!kept.length) return;
          const p = w.player, th = w.thread, s = th.strokes[0];
          if (!s) {
            // Between threads they are dragged along behind, one after the other.
            let to: { x: number; y: number } = p, gap = Math.max(30, kept[0]!.r + 17);
            for (const e of kept) {
              const d = dist(e.x, e.y, to.x, to.y), q = d > gap ? (1 - gap / d) * (1 - Math.exp(-11 * dt)) : 0;
              e.x += (to.x - e.x) * q;
              e.y += (to.y - e.y) * q;
              e.strung = 1;
              if (e.etype === 'enemy') e.stun = Math.max(e.stun, 0.25);
              to = e;
              gap = e.r + 16;
            }
            return;
          }
          kept.forEach((e, i) => {
            // She may have gone straight back through it, which strings it just as well.
            if (th.has(e)) return;
            const back = 12 + i * 26;
            w.catch({ ent: e, how: 'pierced', k: 0, u: -1 - i, hx: s.x0 - p.ldx * back, hy: s.y0 - p.ldy * back, t: w.t - 0.001 * (kept.length - i) });
            w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
          });
          kept = [];
        },
      };
    },
  },
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +16/+26%, +3/+11%, +6/+12%. tools/patches.ts cannot see what it puts on the thread.
    id: 'dust-bunnies', name: 'Dust Bunnies', fabric: 'cotton', rarity: 'fine',
    text: 'Leave a small bit of fluff alone for 2 seconds and it becomes {2|3}.', matched: '1 second.',
    make: (c) => {
      const left = new WeakMap<Enemy, number>(), due = c.matched ? 1 : 2, SWELL = 0.7;
      const settle = (e: Enemy): void => {
        if ((left.get(e) ?? 0) > due - SWELL) e.scale = 1;
        left.delete(e);
      };
      return {
        // Caught in time: it was only thinking about it.
        strung: (_w, b) => void (b.ent.etype === 'enemy' && settle(b.ent as Enemy)),
        tick: (w, dt) => {
          if (w.cleared) return;
          for (const e of w.enemies.slice()) {
            // Only the smallest: a Bobble has plans of its own, and two Pantomime Horses would be a stampede.
            if (!loose(e) || e.emerge > 0 || e.fixed || e.tough || e.def.cost !== 1 || materialOf(e) !== 'fluff') continue;
            let t = (left.get(e) ?? 0) + dt;
            // Nobody has any more room for them than this. They wait.
            if (w.enemies.length >= 20) t = Math.min(t, due - SWELL);
            left.set(e, t);
            if (t <= due - SWELL) continue;
            const k = (t - due) / SWELL + 1;
            e.scale = 1 + 0.5 * k + Math.sin(k * 26) * 0.08 * k;
            if (t < due) continue;
            settle(e);
            const p = w.player, away = Math.atan2(e.y - p.y, e.x - p.x);
            for (let i = 0; i < c.lv; i++) {
              const a = away + w.rng.spread(1.3), q = w.arena.resolve(e.x + Math.cos(a) * 54, e.y + Math.sin(a) * 54, e.r), n = w.spawn(e.def.id, e.x, e.y, { emerge: 0.36 });
              n.toss = { x0: e.x, y0: e.y, x1: q.x, y1: q.y, dur: 0.36 };
              n.poor = true;
              e.kx -= Math.cos(a) * 130;
              e.ky -= Math.sin(a) * 130;
            }
            w.emit({ e: 'darn', x: e.x, y: e.y, r: 34 });
            w.emit({ e: 'sfx', id: 'puff', x: e.x, y: e.y, power: 0.5 });
            fire(w, 'dust-bunnies', e.x, e.y);
          }
        },
      };
    },
  },
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +10/+10%, +8/+7%, +2/+2%. Bots seldom run past the end of their thread.
    id: 'knot-in-the-end', name: 'Knot in the End', fabric: 'cotton', rarity: 'fine',
    text: 'Creatures no longer slip off the far end of your thread: they bunch up there, and each adds {+0.2} multiplier.', matched: '{+0.35} each.',
    make: (c) => {
      const slid = new WeakSet<Bead>();
      let worn = 0;
      return {
        roomStart: () => void worn++,
        // Called just before the oldest strokes slip: whatever hung on them slides down to the next.
        lunge: (w) => {
          const th = w.thread, n = th.strokes.length - w.stats.spool + 1, s = th.strokes[n];
          if (n <= 0 || !s) return;
          // Pots and buttons come too. Reels are nailed down, and shots would never stop: somebody counted a hundred and four.
          const on = th.beads.filter((b) => b.k < n && !b.ent.fixed && b.ent.etype !== 'shot');
          if (!on.length) return;
          on.forEach((b, i) => {
            const a = i * 2.4, r = 9 * Math.sqrt(i);
            b.k = n;
            b.u = (i + 1) * 0.01;
            b.hx = s.x0 + Math.cos(a) * r;
            b.hy = s.y0 + Math.sin(a) * r;
            b.how = 'snagged';
            slid.add(b);
          });
          th.sort();
          w.emit({ e: 'darn', x: s.x0, y: s.y0, r: 16 + 9 * Math.sqrt(on.length) });
          w.emit({ e: 'sfx', id: 'stitch', x: s.x0, y: s.y0, power: 0.6 });
          fire(w, 'knot-in-the-end', s.x0, s.y0);
        },
        tally: (w, t) => {
          // They were strung by hand, and count as if they still hung where she strung them.
          const full = Math.max(0, w.stats.beadWeight - w.stats.snagWeight) / Math.max(1, worn);
          for (const b of t.thread.beads) if (slid.has(b)) {
            t.chips += b.ent.weight * full;
            t.mult += (c.matched ? 0.35 : 0.2) * c.lv;
          }
        },
      };
    },
  },
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +1/+14%, +3/+15%, +3/+13%. Bots only make loops by accident.
    id: 'playpen', name: 'Playpen', fabric: 'cotton', rarity: 'fine',
    text: 'A closed loop goes on catching: whatever sets foot in it is caught{|, and closing it drags in what is just outside}.', matched: 'And closing it drags in what is {just|well} outside.',
    make: (c) => {
      let worn = 0;
      return {
        roomStart: () => void worn++,
        loop: (w, l) => {
          // An empty pen is still a pen. Anything but nought gets drawn; less than nought, so that nobody mistakes it for a catch.
          if (!l.n) l.n = -1;
          const m = l.poly.length / 2, reach = 80 * (c.lv * Math.max(1, worn) - (c.matched ? 0 : 1));
          if (reach <= 0) return;
          let cx = 0, cy = 0;
          for (let i = 0; i < m; i++) {
            cx += l.poly[i * 2]! / m;
            cy += l.poly[i * 2 + 1]! / m;
          }
          for (const e of w.enemies) {
            if (!loose(e) || e.fixed) continue;
            let near = Infinity;
            for (let i = 0; i < m; i++) near = Math.min(near, segDist2(e.x, e.y, l.poly[i * 2]!, l.poly[i * 2 + 1]!, l.poly[((i + 1) % m) * 2]!, l.poly[((i + 1) % m) * 2 + 1]!));
            if (near > reach * reach) continue;
            const d = dist(e.x, e.y, cx, cy) || 1, q = Math.min(1, (Math.sqrt(near) + 26) / d);
            hang(w, e, { how: 'ringed', k: l.b, u: w.thread.drawn, hx: lerp(e.x, cx, q), hy: lerp(e.y, cy, q) });
            l.n = Math.max(0, l.n) + 1;
          }
          fire(w, 'playpen', cx, cy);
        },
        tick: (w) => {
          const th = w.thread;
          for (const l of th.loops) for (const e of w.enemies) {
            const s = th.strokes[l.b];
            if (!s || !loose(e) || e.emerge > 0 || (e.n['free'] ?? 0) > w.t || !pointInPolygon(e.x, e.y, l.poly)) continue;
            hang(w, e, { how: 'ringed', k: l.b, u: strokeLength(s), hx: e.x, hy: e.y });
            l.n = Math.max(0, l.n) + 1;
            w.emit({ e: 'darn', x: e.x, y: e.y, r: e.r + 12 });
            fire(w, 'playpen', e.x, e.y);
          }
        },
      };
    },
  },
  {
    id: 'lint-trap', name: 'Lint Trap', fabric: 'cotton', rarity: 'fine',
    text: 'From the 4th bit of fluff on your thread, each is worth {1} more than the last, up to {8} more.', matched: 'From the 2nd.',
    make: (c) => {
      // Up to 8: thirty bits of lint on a Knot in the End would otherwise have been worth nine tears.
      const from = c.matched ? 1 : 3, sum = (n: number): number => { const k = Math.max(0, n - from), up = Math.min(k, 8); return (up * (up + 1)) / 2 + (k - up) * 8; };
      return {
        tally: (_w, t) => void (t.chips += sum(t.kinds.fluff) * c.lv),
        strung: (w, b) => {
          if (materialOf(b.ent) !== 'fluff') return;
          let n = 0;
          for (const q of w.thread.beads) if (materialOf(q.ent) === 'fluff') n++;
          if (n <= from) return;
          // The ring gets bigger every time, as the number does.
          w.emit({ e: 'darn', x: b.ent.x, y: b.ent.y, r: 14 + (n - from) * 7 });
          fire(w, 'lint-trap', b.ent.x, b.ent.y);
        },
      };
    },
  },
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +12/+20%, +16/+28%, +21/+35%. Bots go through things rather than wait for them.
    id: 'cobwebs', name: 'Cobwebs', fabric: 'cotton', rarity: 'fine',
    text: 'Everything your thread catches without the needle adds {+0.7} multiplier.', matched: '{+1.2} each.',
    make: (c) => {
      // What went on by hand went on by hand, wherever it has slid to since.
      const byHand = new WeakMap<Bead, boolean>(), itself = (b: Bead): boolean => !(byHand.get(b) ?? b.how === 'pierced');
      return {
        tally: (_w, t) => {
          for (const b of t.thread.beads) if (itself(b)) t.mult += (c.matched ? 1.2 : 0.7) * c.lv;
        },
        strung: (w, b) => {
          byHand.set(b, b.how === 'pierced');
          if (!itself(b)) return;
          // A strand across to each of the nearest two: that is how it is done.
          const x = b.ent.x, y = b.ent.y, near = w.thread.beads.filter((q) => q !== b).sort((p, q) => dist(p.ent.x, p.ent.y, x, y) - dist(q.ent.x, q.ent.y, x, y));
          for (const q of near.slice(0, 2)) w.emit({ e: 'arc', x, y, x2: q.ent.x, y2: q.ent.y });
          w.emit({ e: 'darn', x, y, r: b.ent.r + 14 });
          fire(w, 'cobwebs', x, y);
        },
      };
    },
  },
];
