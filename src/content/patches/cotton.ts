// Cotton is about catching more: a longer thread, a fuller one, and more out there to put on it.
//
// What each one asks you to do, so that nobody adds the same thing twice:
//   Extra Thread        go once more before the far end slips     Tacky Fingers      lay lines where a crowd will walk
//   Apron Pockets       choose who goes on first                  Quilting Bee       let the room fill up, then pull
//   Tumble Dryer        more to string, and always some fluff     A Stitch in Time   stand at the tear, take them in the air
//   One Size Up         start small, and go up every time         Pocket Fluff       nothing is a miss
//   Hand-Me-Down        keep a pet                                Knot in the End    never stop stringing
//   Dressing-Gown Cord  run, and let the line sweep               Playpen            draw the pen first and let them walk in
//   Lint Trap           hunt fluff and nothing else               Room to Grow       beat your own record
import type { PatchDef } from '../../run/types.ts';
import { materialOf, type World } from '../../sim/world.ts';
import type { Enemy, Prop, Tear } from '../../sim/ents.ts';
import type { Bead, Thread } from '../../sim/thread.ts';
import { pieces, strokeLength, type Stroke } from '../../sim/patterns.ts';
import { clamp, dist, lerp, pointInPolygon, segDist2, segT } from '../../core/math.ts';

// ------------------------------------------------------------------ tools

const fire = (w: World, id: string, x: number, y: number): void => w.emit({ e: 'patch', id, x, y });
/** On the loose and catchable: by a needle, a loop, or anything clever. */
const loose = (e: Enemy): boolean => !e.dead && !e.strung && !e.yank && !e.hidden && !e.boss;
/** What a bead brings to the sum. */
const worth = (w: World, b: Bead): number => b.ent.weight * (b.how === 'pierced' ? w.stats.beadWeight : w.stats.snagWeight);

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

export const COTTON: PatchDef[] = [
  // ------------------------------------------------------------------ plain
  {
    id: 'extra-thread', name: 'Extra Thread', fabric: 'cotton', rarity: 'plain',
    text: 'Your thread holds 1 more stroke.', matched: 'Use every one and the pull gains +0.8 multiplier.',
    make: (c) => {
      const spent = (w: World, th: Thread): boolean => th.strokes.length >= w.stats.spool;
      return {
        stats: (s) => void (s.spool += c.lv),
        tally: (w, t) => void (c.matched && spent(w, t.thread) && (t.mult += 0.8 * c.lv)),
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
    id: 'tacky', name: 'Tacky Fingers', fabric: 'cotton', rarity: 'plain',
    text: 'Whatever blunders into your thread sticks to its nearest neighbour, and brings it along.', matched: 'Both count in full.',
    make: (c) => {
      let busy = false;
      const pair = new WeakMap<Bead, { to: Bead; x: number; y: number }>();
      return {
        stats: (s) => void (c.matched && (s.snagWeight += 0.5)),
        strung: (w, b) => {
          // One brings one: the neighbour does not bring its own neighbour, or the whole room would come.
          if (busy || b.how !== 'snagged') return;
          busy = true;
          for (let i = 0; i < c.lv; i++) {
            const e = w.nearestEnemy(b.ent.x, b.ent.y, 130, (q) => !loose(q) || q.emerge > 0 || q.fixed);
            if (!e) break;
            const a = Math.atan2(e.y - b.hy, e.x - b.hx), r = (b.ent.r + e.r) * 0.85, x = Math.cos(a) * r, y = Math.sin(a) * r;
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
    id: 'apron', name: 'Apron Pockets', fabric: 'cotton', rarity: 'plain',
    text: 'The first thing you string on each thread counts double.', matched: 'So does the last.',
    make: (c) => ({
      tally: (w, t) => {
        const a = first(t.thread), z = c.matched ? last(t.thread) : null;
        if (a) t.chips += worth(w, a) * c.lv;
        if (z && z !== a) t.chips += worth(w, z) * c.lv;
      },
      strung: (w, b) => {
        if (first(w.thread) !== b) return;
        w.emit({ e: 'darn', x: b.ent.x, y: b.ent.y, r: b.ent.r + 16 });
        fire(w, 'apron', b.ent.x, b.ent.y);
      },
    }),
  },
  {
    id: 'quilting-bee', name: 'Quilting Bee', fabric: 'cotton', rarity: 'plain',
    text: 'Pulls gain +0.25 multiplier for every 5 creatures in the room.', matched: 'For every 3.',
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
    id: 'tumble-dryer', name: 'Tumble Dryer', fabric: 'cotton', rarity: 'plain',
    text: 'Every breath a tear takes has 1 more bit of lint in it than it should.', matched: '2 more.',
    make: (c) => {
      const breath = new WeakMap<Tear, number>();
      let worn = 0;
      return {
        roomStart: () => void worn++,
        tick: (w) => {
          for (const t of w.tears) {
            if (t.dead) continue;
            const now = t.spawned - t.burst.length, was = breath.get(t);
            if (was !== undefined && now > was) fire(w, 'tumble-dryer', t.x, t.y);
            breath.set(t, now);
            if (was !== undefined) continue;
            // A new tear: slip the lint in among whatever it was going to breathe out.
            const n = (c.matched ? 2 : 1) * c.lv * Math.max(1, worn), lint = Array.from({ length: n }, () => 'lint');
            if (t.burst.length) t.burst.push(...lint);
            if (t.brood.length) {
              const mixed: string[] = [];
              for (let i = 0; i < t.brood.length; i += t.gust) mixed.push(...t.brood.slice(i, i + t.gust), ...lint);
              t.brood = mixed;
              t.gust += n;
              t.cap += n * 2;
            }
            breath.set(t, t.spawned - t.burst.length);
          }
        },
      };
    },
  },
  {
    id: 'stitch-in-time', name: 'A Stitch in Time', fabric: 'cotton', rarity: 'plain',
    text: 'String 3 things still flying out of a tear in one lunge, and the pull is worth 9 more.', matched: '2 will do.',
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
          fire(w, 'stitch-in-time', b.ent.x, b.ent.y);
        },
        tally: (w, t) => {
          const n = new Map<number, number>();
          for (const b of t.thread.beads) if (early(w, b)) n.set(b.k, (n.get(b.k) ?? 0) + 1);
          for (const v of n.values()) if (v >= need) t.chips += 9 * c.lv;
        },
      };
    },
  },
  {
    id: 'one-size-up', name: 'One Size Up', fabric: 'cotton', rarity: 'plain',
    text: 'If this thread holds more than the last one did, its pull is worth a fifth as much again.', matched: 'A third.',
    make: (c) => {
      let was = 0;
      return {
        tally: (_w, t) => void (t.beads > was && (t.final *= 1 + (c.matched ? 0.33 : 0.2) * c.lv)),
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
    id: 'pocket-fluff', name: 'Pocket Fluff', fabric: 'cotton', rarity: 'plain',
    text: 'A lunge that goes through nothing leaves a bit of fluff from your pocket on the thread.', matched: '2 bits.',
    make: (c) => ({
      lungeEnd: (w, hits) => {
        const th = w.thread, k = th.strokes.length - 1, s = th.strokes[k], n = (c.matched ? 2 : 1) * c.lv;
        if (hits > 0 || !s || w.cleared || !w.defs.has('lint')) return;
        for (let i = 0; i < n; i++) {
          const q = along(s, (i + 1) / (n + 1)), e = w.spawn('lint', q.x, q.y);
          e.poor = true;
          hang(w, e, { how: 'pierced', k, u: q.u, hx: q.x, hy: q.y });
          w.emit({ e: 'darn', x: q.x, y: q.y, r: 26 });
          fire(w, 'pocket-fluff', q.x, q.y);
        }
      },
    }),
  },
  // ------------------------------------------------------------------ fine
  {
    id: 'hand-me-down', name: 'Hand-Me-Down', fabric: 'cotton', rarity: 'fine',
    text: 'When you pull, the first thing on your thread stays in your hand and starts the next one.', matched: 'The first 2.',
    make: (c) => {
      let kept: (Enemy | Prop)[] = [];
      return {
        pull: (w, k, th) => {
          if (th !== w.thread) return;
          const old = th.beads.slice().sort((a, b) => a.t - b.t);
          let n = (c.matched ? 2 : 1) * c.lv;
          for (const b of old) {
            if (n <= 0) break;
            const i = k.flights.findIndex((f) => f.ent === b.ent);
            if (i < 0 || b.ent.etype === 'shot') continue;
            k.flights.splice(i, 1);
            b.ent.yank = 0;
            b.ent.strung = 1;
            kept.push(b.ent as Enemy | Prop);
            n--;
            fire(w, 'hand-me-down', b.ent.x, b.ent.y);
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
    id: 'knot-in-the-end', name: 'Knot in the End', fabric: 'cotton', rarity: 'fine',
    text: 'Nothing slips off the far end of your thread any more, but what bunches up there counts for half.', matched: 'It counts in full.',
    make: (c) => {
      const slid = new WeakSet<Bead>(), share = (c.matched ? 1 : 0.5) * c.lv;
      let worn = 0;
      return {
        roomStart: () => void worn++,
        // Called just before the oldest strokes slip: whatever hung on them slides down to the next.
        lunge: (w) => {
          const th = w.thread, n = th.strokes.length - w.stats.spool + 1, s = th.strokes[n];
          if (n <= 0 || !s) return;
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
          // Working twice, two halves make a whole; each time round adds its part of what is missing.
          const n = Math.max(1, worn), up = Math.max(0, share * n - w.stats.snagWeight) / n;
          if (up > 0) for (const b of t.thread.beads) if (slid.has(b)) t.chips += b.ent.weight * up;
        },
      };
    },
  },
  {
    id: 'dressing-gown-cord', name: 'Dressing-Gown Cord', fabric: 'cotton', rarity: 'fine',
    text: 'The thread between your hand and your last lunge catches things too, as you run.', matched: 'Fliers and heavies as well.',
    make: (c) => {
      const on = new WeakMap<Bead, number>();
      let worn = 0;
      return {
        roomStart: () => void worn++,
        tick: (w) => {
          const th = w.thread, p = w.player, k = th.strokes.length - 1, s = th.strokes[k];
          if (!s || th.drawing || p.state !== 'free' || w.cleared) return;
          // What already hangs there swings along with her.
          for (const b of th.beads) {
            const f = on.get(b);
            if (f === undefined || b.k !== k) continue;
            b.hx = lerp(s.x1, p.x, f);
            b.hy = lerp(s.y1, p.y, f);
          }
          if (dist(s.x1, s.y1, p.x, p.y) < 34) return;
          const u = strokeLength(s), wide = w.stats.snagRadius + 7 * (c.lv * Math.max(1, worn) - 1);
          for (const e of w.enemies) {
            if (!loose(e) || e.emerge > 0 || e.fixed || (e.n['free'] ?? 0) > w.t) continue;
            if (!c.matched && !w.stats.sticky && (e.def.thread ?? (e.def.flying ? 'over' : 'catch')) !== 'catch') continue;
            if (segDist2(e.x, e.y, s.x1, s.y1, p.x, p.y) > (e.r * 0.55 + wide) ** 2) continue;
            const f = clamp(segT(e.x, e.y, s.x1, s.y1, p.x, p.y), 0.06, 0.94);
            on.set(hang(w, e, { how: 'snagged', k, u: u + f, hx: e.x, hy: e.y, side: true }), f);
            fire(w, 'dressing-gown-cord', e.x, e.y);
          }
        },
      };
    },
  },
  {
    id: 'playpen', name: 'Playpen', fabric: 'cotton', rarity: 'fine',
    text: 'A closed loop goes on catching: whatever sets foot in it is caught.', matched: 'And closing it drags in what is just outside.',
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
    text: 'From the 4th bit of fluff on your thread, each is worth 1 more than the last.', matched: 'From the 2nd.',
    make: (c) => {
      const from = c.matched ? 1 : 3, sum = (n: number): number => (n > from ? ((n - from) * (n - from + 1)) / 2 : 0);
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
    id: 'room-to-grow', name: 'Room to Grow', fabric: 'cotton', rarity: 'fine',
    text: 'Your thread holds 1 more stroke for every 6 things on your fullest thread tonight.', matched: 'For every 4.',
    make: (c) => {
      const grown = (): number => Math.floor((c.mem['most'] ?? 0) / (c.matched ? 4 : 6)) * c.lv;
      let worn = 0;
      return {
        stats: (s) => void (s.spool += grown()),
        roomStart: () => void worn++,
        strung: (w) => {
          const n = w.thread.beads.length, was = grown();
          if (n <= (c.mem['most'] ?? 0)) return;
          c.mem['most'] = n;
          if (grown() === was) return;
          // Longer at once, not in the next square.
          w.stats.spool += (grown() - was) * Math.max(1, worn);
          w.emit({ e: 'twang', x: w.player.x, y: w.player.y, r: 70 });
          fire(w, 'room-to-grow', w.player.x, w.player.y);
        },
      };
    },
  },
];
