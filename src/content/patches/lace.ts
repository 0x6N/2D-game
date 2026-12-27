// Lace is about holes: how a tear is laced, how it is shut and what comes out of it; rings of thread; and things caught out of the air.
import type { PatchCtx, PatchDef } from '../../run/types.ts';
import { grown } from '../../run/say.ts';
import type { World } from '../../sim/world.ts';
import type { Ent } from '../../sim/types.ts';
import type { Enemy, Shot, Tear } from '../../sim/ents.ts';
import type { Loop, Thread } from '../../sim/thread.ts';
import { materialOf } from '../../sim/world.ts';
import { SHAPE_IDS, type ShapeId } from '../../sim/patterns.ts';
import { clamp, dist, dist2, polygonArea, segT } from '../../core/math.ts';

const lit = (w: World, id: string, x: number, y: number): void => w.emit({ e: 'patch', id, x, y });

/** The tear this thread ends on, if it ends on one. */
const endTear = (th: Thread): Tear | null => {
  const a = th.anchor();
  return a?.kind === 'tear' ? (a.ent as Tear) : null;
};
const wide = (t: Tear): boolean => t.open && !t.dead && !t.mending;
/** Held open by something that is still loose. */
const held = (t: Tear): boolean => t.warden !== null && !t.warden.dead;
const nearestTear = (w: World, from: Tear): Tear | null => {
  let best: Tear | null = null, bd = Infinity;
  for (const t of w.tears) {
    const d = dist(t.x, t.y, from.x, from.y);
    if (t !== from && wide(t) && d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
};
/** Could still blunder about: not on a thread, not in mid-pull, not the size of a house. */
const loose = (e: Enemy): boolean => !e.dead && !e.strung && !e.yank && !e.hidden && !e.boss;
const flying = (w: World): Shot[] => w.shots.filter((s) => !s.dead && !s.strung && !s.yank && !s.solid);
/** Caught out of the air: a shot, or anything with wings. */
const airy = (e: Ent): boolean => e.etype === 'shot' || materialOf(e) === 'wing';

/** In the middle of a Nine-Patch the same hooks go on twice. What cannot simply happen twice asks how many layers there are. */
const layers = (c: PatchCtx): { on: () => void; n: () => number } => {
  let k = 0;
  return { on: () => void k++, n: () => c.lv * Math.max(1, k) };
};

export const LACE: PatchDef[] = [
  // ------------------------------------------------------------------ out of the air
  {
    // Go through them, not round them; and matched, let them fill the air first. (SETS, BIG, living dangerously)
    id: 'openwork', name: 'Openwork', fabric: 'lace', rarity: 'plain',
    text: 'Shots and winged things you string are worth {2} more each.', matched: 'And {2} for every one still in the air when you pull.',
    make: (c) => {
      const on = (th: Thread): number => th.beads.reduce((n, b) => n + (airy(b.ent) ? 1 : 0), 0), up = (w: World): Enemy[] => w.enemies.filter((e) => loose(e) && e.emerge <= 0 && airy(e));
      return {
        strung: (w, b) => {
          if (!airy(b.ent)) return;
          lit(w, 'openwork', b.ent.x, b.ent.y);
          w.emit({ e: 'sfx', id: 'crossing', x: b.ent.x, y: b.ent.y });
        },
        tally: (w, t) => void (t.beads > 0 && (t.chips += (on(t.thread) * 2 + (c.matched ? (flying(w).length + up(w).length) * 2 : 0)) * c.lv)),
        pull: (w, p, th) => {
          const shots = c.matched ? flying(w) : [], wings = c.matched ? up(w) : [];
          if (!shots.length && !wings.length && !on(th)) return;
          lit(w, 'openwork', p.ax, p.ay);
          for (const s of [...shots, ...wings]) w.emit({ e: 'arc', x: s.x, y: s.y, x2: p.ax, y2: p.ay });
          for (const s of shots) w.endShot(s);
        },
      };
    },
  },
  {
    // A net with a doll in it. Fill your hands, and then go and stand where things are going to land. (BIG, SETS, COMFORT, living dangerously)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +10/+14%, +11/+16%, +7/+10%. tools/patches.ts cannot see what it puts on the thread.
    id: 'string-vest', name: 'String Vest', fabric: 'lace', rarity: 'plain',
    text: 'With {4|2} or more things strung, anything that flies near you is strung too.', matched: 'With {2 or more|even 1}.',
    make: (c) => {
      const NEAR = 50, on = layers(c), need = (): number => Math.max(1, Math.round((c.matched ? 2 : 4) / on.n()));
      /** Shots, anything with wings, and whatever a tear is throwing across the room. */
      const flies = (e: Enemy): boolean => e.toss !== null || (e.emerge <= 0 && (e.def.flying === true || materialOf(e) === 'wing'));
      return {
        roomStart: on.on,
        tick: (w) => {
          const p = w.player, th = w.thread;
          if (th.beads.length < need() || p.state === 'lunge' || p.state === 'dead') return;
          const near = [...flying(w), ...w.enemies.filter((e) => loose(e) && flies(e))].filter((e) => dist2(e.x, e.y, p.x, p.y) < (e.r + NEAR) ** 2);
          for (const e of near) {
            if (e.etype === 'shot') e.vx = e.vy = 0;
            else {
              e.toss = null;
              e.stun = Math.max(e.stun, 0.35);
            }
            // It hangs where it met her, off to one side: the line does not go out of its way for it.
            w.catch({ ent: e, how: 'snagged', k: th.strokes.length - 1, u: th.drawn, hx: e.x, hy: e.y, t: w.t, side: true });
            w.emit({ e: 'arc', x: p.x, y: p.y, x2: e.x, y2: e.y });
            w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
            lit(w, 'string-vest', e.x, e.y);
          }
        },
      };
    },
  },
  // ------------------------------------------------------------------ eyelets
  {
    // One eyelet is next to nothing. All of them is a Cross-Stitch. (LACING, BIG; matched, QUICK)
    id: 'picot', name: 'Picot Edge', fabric: 'lace', rarity: 'plain',
    text: 'Each eyelet you lace in a tear adds more multiplier than the last: {+0.2}, {+0.3}, {+0.4} and so on.', matched: 'And the last one of a tear adds {+1.5}.',
    make: (c) => ({
      tally: (_w, t) => {
        for (const z of new Set(t.thread.laces.map((l) => l.tear))) {
          const n = t.thread.lacedOf(z);
          t.mult += 0.05 * n * (n + 3) * c.lv;
          if (c.matched && n >= z.eyelets.length) t.mult += 1.5 * c.lv;
        }
      },
      pierce: (w, p) => {
        if (p.ent.etype !== 'tear' || p.again) return;
        lit(w, 'picot', p.x, p.y);
        const z = p.ent as Tear;
        if (c.matched && w.thread.lacedOf(z) >= z.eyelets.length) w.emit({ e: 'darn', x: z.x, y: z.y, r: z.len * 0.6 });
      },
    }),
  },
  {
    // Sewing brings its own things to sew. (LACING, SETS, BIG)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +15/+14%, +12/+20%, +19/+30%. tools/patches.ts cannot see what it puts on the thread.
    id: 'hook-and-eye', name: 'Hook and Eye', fabric: 'lace', rarity: 'plain',
    text: 'Lace an eyelet and {a loose creature close by is|2 loose creatures close by are} hooked onto your thread.', matched: '{2} of them.',
    make: (c) => ({
      pierce: (w, p) => {
        const l = w.thread.laces[w.thread.laces.length - 1];
        if (p.ent.etype !== 'tear' || p.again || !l) return;
        for (let i = (c.matched ? 2 : 1) * c.lv; i > 0; i--) {
          const e = w.nearestEnemy(p.x, p.y, 150, (q) => !loose(q) || q.fixed);
          if (!e) return;
          w.emit({ e: 'arc', x: p.x, y: p.y, x2: e.x, y2: e.y });
          lit(w, 'hook-and-eye', e.x, e.y);
          // Held at the eyelet itself: the stitch snaps it across.
          e.toss = null;
          e.stun = Math.max(e.stun, 0.35);
          w.catch({ ent: e, how: 'snagged', k: l.k, u: l.u, hx: p.x + w.rng.spread(12), hy: p.y + w.rng.spread(12), t: w.t });
          w.emit({ e: 'snag', ent: e, x: p.x, y: p.y, n: w.thread.beads.length });
        }
      },
    }),
  },
  {
    // Nobody has undone these since September. Keep coming back to the same tear, and little pulls add up. (QUICK, LACING)
    // Weight: Works on the tear (lacing is worth up to four fifths more there) and not on the sum. Look at tears a minute.
    id: 'school-shoes', name: 'School Shoes', fabric: 'lace', rarity: 'fine',
    text: 'Eyelets stay laced after you pull{|, and 1 more is done up}, until the tear is shut.', matched: 'And every tear opens with {2} laced already.',
    make: (c) => {
      const left = new Map<Tear, Set<number>>(), met = new Set<Tear>(), more = layers(c);
      let last = 0;
      /** What was done up before is on this thread as well, from where it goes through that tear; and on no thread that does not. */
      const tie = (th: Thread, t: Tear, k: number, u: number): void => {
        for (const i of left.get(t) ?? []) if (!th.laces.some((l) => l.tear === t && l.eyelet === i)) th.laces.push({ tear: t, eyelet: i, k, u });
      };
      return {
        roomStart: more.on,
        pierce: (w, p) => {
          const th = w.thread, t = p.ent as Tear, on = p.ent.etype === 'tear' ? left.get(t) : undefined;
          if (!on) return;
          th.laces = th.laces.filter((l) => l.tear !== t || !on.has(l.eyelet));
          tie(th, t, th.strokes.length - 1, th.drawn);
        },
        pull: (w, p, th) => {
          if (p.id === last) return;
          last = p.id;
          for (const t of new Set(th.laces.map((l) => l.tear))) {
            const on = left.get(t) ?? new Set<number>(), had = on.size;
            for (const l of th.laces) if (l.tear === t) on.add(l.eyelet);
            // Reinforced, the next hole along is done up as well.
            for (let i = 0, extra = more.n() - 1; i < t.eyelets.length && extra > 0; i++) if (!on.has(i)) {
              on.add(i);
              extra--;
            }
            left.set(t, on);
            if (on.size > had) lit(w, 'school-shoes', t.x, t.y);
          }
        },
        tick: (w) => {
          const th = w.thread;
          if (c.matched) for (const t of w.tears) {
            if (met.has(t) || !wide(t)) continue;
            met.add(t);
            const on = left.get(t) ?? new Set<number>();
            left.set(t, on);
            // Never quite all of them: somebody has to finish the job.
            for (let i = 0; i < Math.min(2 * more.n(), t.eyelets.length - 1); i++) {
              on.add(i);
              const q = t.eyeletPos(i);
              w.emit({ e: 'stitch', x: q.x, y: q.y, tear: t, have: i + 1, need: t.eyelets.length });
            }
            lit(w, 'school-shoes', t.x, t.y);
          }
          for (const [t, on] of left) {
            if (t.dead) left.delete(t);
            if (!wide(t)) continue;
            for (const i of on) t.eyelets[i] = 1;
            // Laced some other way than by going through it.
            const l = th.laces.find((q) => q.tear === t);
            if (l) tie(th, t, l.k, l.u);
          }
        },
      };
    },
  },
  // ------------------------------------------------------------------ rings
  {
    // Round them, not through them. (LOOPS, BIG; matched, BUTTONS)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +3/+3%, +3/+3%, +3/+3%. Bots only make loops by accident; four things in one are worth half as much again.
    id: 'drawstring', name: 'Drawstring', fabric: 'lace', rarity: 'plain',
    text: 'Things you catch by closing a loop round them count {double|three times over}.', matched: 'And each one sewn into a tear pays {2} buttons.',
    make: (c) => ({
      loop: (w, l) => void (l.n > 0 && lit(w, 'drawstring', l.x, l.y)),
      tally: (w, t) => {
        if (t.ringed) for (const b of t.thread.beads) if (b.how === 'ringed') t.chips += b.ent.weight * Math.max(0, 1 + c.lv - w.stats.snagWeight);
      },
      knot: (w, k) => {
        if (!c.matched || !k.tally.ringed || !k.tear?.closes) return;
        w.dropButtons(k.ax, k.ay, k.tally.ringed * 2 * c.lv);
        lit(w, 'drawstring', k.ax, k.ay);
      },
    }),
  },
  {
    // Make yourself somewhere to stand. (LOOPS, COMFORT)
    id: 'antimacassar', name: 'Antimacassar', fabric: 'lace', rarity: 'plain',
    text: 'Catch something in a loop and it leaves a mat that shots and walkers cannot cross for {6} seconds.', matched: '{12} seconds.',
    make: (c) => {
      const on = layers(c);
      let last: Loop | null = null;
      return {
        roomStart: on.on,
        loop: (w, l) => {
          if (l.n < 1 || l === last) return;
          last = l;
          let x = 0, y = 0;
          const m = l.poly.length / 2;
          for (let i = 0; i < m; i++) {
            x += l.poly[i * 2]! / m;
            y += l.poly[i * 2 + 1]! / m;
          }
          w.mat(x, y, clamp(Math.sqrt(Math.abs(polygonArea(l.poly)) / Math.PI) * 1.1, 70, 130), (c.matched ? 12 : 6) * on.n());
          lit(w, 'antimacassar', x, y);
        },
      };
    },
  },
  // ------------------------------------------------------------------ shutting them
  {
    // They come in pairs: wear both down, then shut both before the clock stops. (COMFORT, LACING; matched, QUICK)
    id: 'lace-cuffs', name: 'Lace Cuffs', fabric: 'lace', rarity: 'plain',
    text: 'Get {1} stuffing back for shutting 2 tears within 4 seconds of each other.', matched: 'And the strain you take off a tear stays off.',
    make: (c) => {
      const worn = new Map<Tear, number>();
      let odd: Tear | null = null, pair: Tear | null = null, until = 0, tock = 0;
      return {
        tick: (w) => {
          if (c.matched) for (const t of w.tears) if (wide(t)) {
            // Only the slow creep is held back. Whatever wrenches one open on purpose still does.
            const was = worn.get(t);
            if (was !== undefined && t.strain > was && t.strain - was < t.maxStrain * 0.031 * w.dt + 1e-6) t.strain = was;
            worn.set(t, t.strain);
          }
          // The clock runs, and the ones that would do are ringed.
          if (!odd || w.t < tock || w.cleared) return;
          tock += 1;
          if (w.t > until) {
            odd = null;
            return;
          }
          w.emit({ e: 'sfx', id: 'clock', x: odd.x, y: odd.y, power: 2.5 });
          for (const t of w.tears) if (wide(t)) w.emit({ e: 'darn', x: t.x, y: t.y, r: t.len * 0.55 });
        },
        mend: (w, m) => {
          if (m.tear !== pair) {
            if (odd && odd !== m.tear && w.t <= until) {
              pair = m.tear;
              odd = null;
            } else {
              odd = m.tear;
              until = w.t + 4;
              tock = w.t + 0.5;
            }
          }
          if (m.tear !== pair) return;
          w.dropStuffing(m.tear.x, m.tear.y, c.lv);
          lit(w, 'lace-cuffs', m.tear.x, m.tear.y);
        },
      };
    },
  },
  {
    // There is no such thing as too much any more. (BIG, LACING)
    // Weight: Works on the next tear and not on the sum. Look at tears a minute.
    id: 'laddered-tights', name: 'Laddered Tights', fabric: 'lace', rarity: 'plain',
    text: 'Shut a tear with more than it needed and all the rest runs on into the next one{|, twice over}.', matched: 'And can shut that one too.',
    make: (c) => ({
      knot: (w, k) => {
        if (!k.tear?.closes) return;
        // Three tenths of it have gone across already; everybody gets those.
        let from = k.tear.tear, over = (k.tear.net - from.strain) * (c.lv - 0.3);
        for (let i = 0; i < 6 && over >= 1; i++) {
          const t = nearestTear(w, from);
          if (!t) return;
          w.emit({ e: 'spill', x: from.x, y: from.y, x2: t.x, y2: t.y });
          lit(w, 'laddered-tights', t.x, t.y);
          if (!c.matched || held(t) || over < t.strain) {
            w.strain(t, Math.round(Math.min(over, t.strain)));
            return;
          }
          over -= t.strain;
          w.mend(t, t.tugs === 0, 0);
          from = t;
        }
      },
    }),
  },
  {
    // Every tear is a different question. (FIGURES, BUTTONS)
    // Weight: Works on the tear and not on the sum. Look at tears a minute.
    id: 'swatch-book', name: 'Swatch Book', fabric: 'lace', rarity: 'fine',
    text: 'Every tear has a figure pinned beside it, not just one in each square{|, and drawing it counts double}.', matched: 'And drawing it counts {double, not half as much again|three times over}.',
    make: (c) => {
      const ease: Record<ShapeId, number> = { running: 3, cross: 3, zigzag: 2, snowflake: 1.2, basket: 0.6, star: 0.3 }, seen = new Set<Tear>();
      let last: ShapeId | null = null, worn = 0;
      return {
        roomStart: () => void worn++,
        tick: (w) => {
          for (const t of w.tears) {
            if (seen.has(t) || t.dead) continue;
            seen.add(t);
            if (t.swatch === null) {
              t.swatch = w.rng.weighted(SHAPE_IDS.filter((s) => s !== last), (s) => ease[s]);
              lit(w, 'swatch-book', t.x, t.y);
            }
            last = t.swatch;
          }
        },
        tally: (_w, t) => {
          // In a Nine-Patch, added up and not squared.
          const n = Math.max(1, worn);
          const want = endTear(t.thread)?.swatch;
          if (want && (t.shape?.id === want || t.thread.figures.has(want))) t.final *= ((1 + (c.matched ? 1 : 0.5) * c.lv * n) / 1.5) ** (1 / n);
        },
        pull: (w, p) => void (p.tear?.swatch && lit(w, 'swatch-book', p.ax, p.ay)),
      };
    },
  },
  {
    // One thread, two tears: the way there matters as much as the end of it. (LACING, BIG)
    // Weight: Works on the other tears and not on the sum. Look at tears a minute.
    id: 'bell-pull', name: 'Bell Pull', fabric: 'lace', rarity: 'fine',
    text: 'End on one tear, and every other tear your thread is laced through takes {half|all} the pull too.', matched: 'All of it{|, twice}.',
    make: (c) => {
      const due = new Map<number, [Tear, number][]>();
      return {
        pull: (_w, p, th) => {
          if (!p.tear) return;
          const on = new Set(th.laces.map((l) => l.tear));
          on.delete(p.tear.tear);
          // The number at the needle, and no more: lacing pays where the thread ends.
          if (on.size) due.set(p.id, [...on].map((t) => [t, held(t) && !th.has(t.warden!) ? 0 : p.total * (c.matched ? 1 : 0.5) * c.lv]));
        },
        knot: (w, p) => {
          for (const [t, hit] of due.get(p.id) ?? []) {
            if (!wide(t)) continue;
            const n = Math.max(0, Math.round(hit) - t.spring(w.stats.bite));
            w.emit({ e: 'spill', x: p.ax, y: p.ay, x2: t.x, y2: t.y });
            lit(w, 'bell-pull', t.x, t.y);
            if (n >= t.strain) w.mend(t, t.tugs === 0, 0);
            else w.strain(t, n);
          }
        },
      };
    },
  },
  // ------------------------------------------------------------------ what is on the other side
  {
    // Put your thread across the hole and dare to wait. (LACING, SETS, living dangerously)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +11/+26%, +17/+28%, +21/+33%. tools/patches.ts cannot see what it puts on the thread.
    id: 'tea-strainer', name: 'Tea Strainer', fabric: 'lace', rarity: 'fine',
    text: 'Whatever a tear breathes out while your thread is through it is caught{|, and counts in full}.', matched: 'And counts {double|four times over}.',
    make: (c) => {
      const got = new Set<number>(), full = (c.matched ? 2 : 0.5) * c.lv;
      return {
        tick: (w) => {
          const th = w.thread;
          if (th.empty || !th.laces.length) return;
          let n = 0;
          for (const e of w.enemies) {
            // Only just out of the hole.
            if (!e.toss || e.age > 0.03 || !loose(e)) continue;
            const l = th.laces.find((q) => q.tear.id === e.tear);
            if (!l) continue;
            const q = l.tear.eyeletPos(l.eyelet), s = n % 2 ? 1 : -1, o = 22 + 9 * (n >> 1), a = w.rng.spread(20);
            if (!n++) lit(w, 'tea-strainer', q.x, q.y);
            e.toss = null;
            got.add(e.id);
            w.catch({ ent: e, how: 'snagged', k: l.k, u: l.u, hx: q.x - l.tear.dy * o * s + l.tear.dx * a, hy: q.y + l.tear.dx * o * s + l.tear.dy * a, t: w.t });
            w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
          }
        },
        tally: (w, t) => {
          for (const b of t.thread.beads) if (b.how === 'snagged' && got.has(b.ent.id)) t.chips += b.ent.weight * Math.max(0, full - w.stats.snagWeight);
        },
      };
    },
  },
  {
    // Holes are holes. (COMFORT, living dangerously; matched, LACING)
    id: 'cat-flap', name: 'Cat Flap', fabric: 'lace', rarity: 'fine',
    text: 'Once between pulls, walk into a tear and you come out of another, safe for {1 second|2 seconds}.', matched: 'And your thread is laced through both.',
    make: (c) => {
      // Once between pulls, or she could stand in a doorway all night and never be touched. And she has to have stepped clear of every
      // tear since the last trip, or she would swing straight back.
      let ready = true, lean = 0, goes = 1, last = 0;
      const lace = (w: World, t: Tear, x: number, y: number): void => {
        const th = w.thread, k = th.strokes.length - 1;
        let i = -1, bd = Infinity;
        t.eyelets.forEach((v, j) => {
          const q = t.eyeletPos(j), d = dist2(x, y, q.x, q.y);
          if (!v && d < bd) {
            bd = d;
            i = j;
          }
        });
        if (k < 0 || i < 0) return;
        const q = t.eyeletPos(i);
        t.eyelets[i] = 1;
        th.laces.push({ tear: t, eyelet: i, k, u: th.drawn });
        w.emit({ e: 'stitch', x: q.x, y: q.y, tear: t, have: t.eyelets.length - t.left, need: t.eyelets.length });
        // Laced is laced, whichever way it was done.
        for (const h of w.hooks) h.pierce?.(w, { ent: t, x: q.x, y: q.y, dx: 0, dy: 1, nth: 1, again: false });
      };
      return {
        pull: (_w, k) => {
          goes = k.id === last ? goes + 1 : 1;
          last = k.id;
        },
        tick: (w, dt) => {
          const p = w.player, holes = w.tears.filter(wide), v = Math.hypot(p.vx, p.vy);
          if (p.state !== 'free' || !holes.length || goes < 1) return;
          let into: Tear | null = null, clear = true;
          for (const t of holes) {
            const hx = t.dx * (t.len / 2 - 8), hy = t.dy * (t.len / 2 - 8), u = segT(p.x, p.y, t.x - hx, t.y - hy, t.x + hx, t.y + hy) * 2 - 1;
            const dx = t.x + hx * u - p.x, dy = t.y + hy * u - p.y, d = Math.hypot(dx, dy), rim = 20 * t.gape + 4;
            if (d < rim + 22) clear = false;
            // Straight in. Brushing past does not count.
            if (d < rim + 3 && p.moving && v > 90 && dx * p.vx + dy * p.vy > 0.7 * d * v) into = t;
          }
          if (clear) ready = true;
          lean = into && ready ? lean + dt : 0;
          if (!into || lean < 0.1) return;
          // Round the open ones in turn; with only one, out of the far side of it. She keeps going the way she was going.
          const out = holes[(holes.indexOf(into) + 1) % holes.length]!, o = 20 * out.gape + 18;
          let s = -out.dy * p.vx + out.dx * p.vy >= 0 ? 1 : -1;
          if (!w.arena.inside(out.x - out.dy * o * s, out.y + out.dx * o * s, p.bodyR)) s = -s;
          const q = w.freeSpot(out.x - out.dy * o * s, out.y + out.dx * o * s, p.bodyR);
          w.emit({ e: 'zip', x: p.x, y: p.y });
          w.emit({ e: 'darn', x: q.x, y: q.y, r: 46 });
          lit(w, 'cat-flap', q.x, q.y);
          if (c.matched) {
            lace(w, into, p.x, p.y);
            if (out !== into) lace(w, out, q.x, q.y);
          }
          ready = false;
          lean = 0;
          goes--;
          p.zx = q.x;
          p.zy = q.y;
          p.state = 'zip';
          p.iframes = Math.max(p.iframes, dist(p.x, p.y, q.x, q.y) / 1500 + c.lv);
        },
      };
    },
  },
  // ------------------------------------------------------------------ put by for later
  {
    // The hardest finish there is, and then the only one worth having. (GROWTH, LACING, BIG)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +2/+3%, +2/+4%, +3/+5%. Only WHIPSTITCHes, one pull in eight for a bot: those are worth a third to two thirds more by the Kitchen.
    id: 'bottom-drawer', name: 'Bottom Drawer', fabric: 'lace', rarity: 'fine',
    text: 'Once a square, a WHIPSTITCH that shuts a tear adds {+0.4} multiplier to every later WHIPSTITCH until morning.', matched: '{+0.7} each time.',
    sofar: (m, c) => ((m['put by'] ?? 0) ? `${grown(m['put by']! * (c.matched ? 0.7 : 0.4) * c.lv)} on every WHIPSTITCH` : ''),
    make: (c) => {
      let done = false;
      return {
        knot: (w, k) => {
          // Only one that shuts something, or she could leave a tear open and practise on it; and only one a square, or she would in School Shoes.
          if (done || k.forms.whipstitch === undefined || !k.tear?.closes) return;
          done = true;
          c.mem['put by'] = (c.mem['put by'] ?? 0) + 1;
          w.emit({ e: 'notion', x: k.ax, y: k.ay });
          lit(w, 'bottom-drawer', k.ax, k.ay);
        },
        pull: (w, k) => void (c.mem['put by'] && k.forms.whipstitch !== undefined && lit(w, 'bottom-drawer', k.ax, k.ay)),
        tally: (_w, t) => void (t.patterns.some((q) => q.id === 'whipstitch') && (t.mult += (c.mem['put by'] ?? 0) * (c.matched ? 0.7 : 0.4) * c.lv)),
      };
    },
  },
];
