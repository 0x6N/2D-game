// Velvet: drama. The biggest multipliers in the box, and not one of them for nothing: each is something you have to do in front of people.
import type { PatchDef } from '../../run/types.ts';
import { grown } from '../../run/say.ts';
import type { World } from '../../sim/world.ts';
import type { Enemy } from '../../sim/ents.ts';
import { DT, type Ent } from '../../sim/types.ts';
import type { Cinch } from '../../sim/cinch.ts';
import type { Anchor, Bead, Tally, Thread } from '../../sim/thread.ts';
import { MATERIALS, PATTERNS, SHAPE_IDS, readShape, type Crossing, type PatternHit, type PatternId, type ShapeId } from '../../sim/patterns.ts';
import { damp, dist } from '../../core/math.ts';

// ------------------------------------------------------------------ stagecraft

const flash = (w: World, id: string, x: number, y: number): void => w.emit({ e: 'patch', id, x, y });
const sound = (w: World, id: string, x: number, y: number, power = 1): void => w.emit({ e: 'sfx', id, x, y, power });

/** Gold hurrying outward from a point: footlights coming up. */
const footlights = (w: World, x: number, y: number, r: number, n = 9): void => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    w.emit({ e: 'spill', x: x + c * 34, y: y + s * 34, x2: x + c * r, y2: y + s * r });
  }
};

/** Makes a figure or a set worth more: in the sum, and on the label that goes up when you pull. */
const swell = (t: Tally, id: PatternId, n: number): void => {
  t.mult += n;
  const i = t.patterns.findIndex((q) => q.id === id), q = t.patterns[i];
  if (q) t.patterns[i] = { ...q, mult: q.mult + n };
};

/** The middle of a Nine-Patch goes on twice. Its share of being worth so much more: twice a half more is double, not two and a quarter. */
const share = (more: number, worn: number): number => (1 + more * Math.max(1, worn)) ** (1 / Math.max(1, worn));

/** The audience: anything not on a thread. Bosses do not attend. */
const loose = (w: World): Enemy[] => w.enemies.filter((e) => !e.dead && !e.strung && !e.yank && !e.hidden && !e.boss);

/**
 * Counts how often a hook has been called this tick. A square in the middle of a Nine-Patch is hooked in twice, and
 * whatever it does to the world (rather than to the tally) should come out twice as strong, not twice as confused.
 */
const calls = (): ((w: World) => number) => {
  let at = -1, n = 0;
  return (w) => {
    n = w.ticks === at ? n + 1 : 1;
    at = w.ticks;
    return n;
  };
};

/** Is it in the middle of having a go at you? Chalk is down for it, or it has asked its turn. The moth and the pincushion do neither: they puff. */
const striking = (w: World, e: Enemy): boolean =>
  w.chalks.some((c) => c.owner === e.id) ||
  ((w as unknown as { strikers?: { e: Enemy; until: number }[] }).strikers ?? []).some((q) => q.e === e && q.until > w.t) ||
  (e.stun <= 0 && (e.anim === 'puff' || e.anim === 'swell'));

const layers = new WeakMap<readonly Crossing[], PatternHit[]>();
/** Every figure a thread holds, not only the best one. Worked out once each time the thread itself is read. */
const figures = (w: World, th: Thread): PatternHit[] => {
  const was = layers.get(th.crossings);
  if (was) return was;
  const out: PatternHit[] = [], strokes = th.drawing ? th.strokes.slice(0, -1) : th.strokes;
  for (const id of SHAPE_IDS) {
    // Pretend this one is worth the earth, and see whether it is there at all.
    const s = readShape(strokes, { [id]: 1e6 }).shape, p = PATTERNS[id];
    if (s?.id === id) out.push({ id, rank: s.rank, mult: (p.base + p.per * (s.rank - 1)) * (1 + (w.levels[id] ?? 0) * 0.5) });
  }
  layers.set(th.crossings, out);
  return out;
};

export const VELVET: PatchDef[] = [
  // ------------------------------------------------------------------ plain: something anybody can do, if they do not mind being looked at
  {
    // BIG, living dangerously: do not drink the tea.
    // Weight: Bots start every bench with plenty of stuffing, so unmatched it weighs 0. It is half as much again whenever it is on.
    id: 'stage-fright', name: 'Stage Fright', fabric: 'velvet', rarity: 'plain',
    text: 'While you have 2 stuffing or less, pulls are worth {half as much again|twice as much}.', matched: 'At 3 or less.',
    make: (c) => {
      const on = (w: World): boolean => w.player.hp <= (c.matched ? 3 : 2);
      let was = false, worn = 0;
      return {
        roomStart: () => void worn++,
        tick: (w) => {
          const now = on(w);
          if (now && !was) flash(w, 'stage-fright', w.player.x, w.player.y);
          was = now;
        },
        tally: (w, t) => void (on(w) && (t.final *= share(0.5 * c.lv, worn))),
        pull: (w, q) => void (on(w) && flash(w, 'stage-fright', q.ax, q.ay)),
      };
    },
  },
  {
    // FIGURES, BIG: the figure first, then the biggest thing in the room. Every better figure is another go.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +12/+12%, +10/+10%, +7/+7%. tools/patches.ts does not see the figure being finished.
    id: 'loud-shirt', name: 'Loud Shirt', fabric: 'velvet', rarity: 'plain',
    text: 'Finish a figure, and the next {thing you string counts|2 things you string count} double.', matched: 'And everything loose nearby stops to stare.',
    make: (c) => {
      const star = new WeakMap<Ent, Thread>();
      let due = 0, at = -1;
      return {
        shape: (w, s) => {
          if (at === w.ticks) return;
          at = w.ticks;
          due = c.lv;
          flash(w, 'loud-shirt', s.x, s.y);
          if (!c.matched) return;
          sound(w, 'hush', s.x, s.y, 0.8);
          w.emit({ e: 'darn', x: w.player.x, y: w.player.y, r: 300 });
          for (const e of loose(w)) {
            const dx = w.player.x - e.x, dy = w.player.y - e.y;
            if (Math.hypot(dx, dy) > 300 + e.r) continue;
            e.stun = Math.max(e.stun, e.tough ? 0.8 : 1.5);
            if (!e.guarding) e.face = Math.atan2(dy, dx);
          }
        },
        strung: (w, b) => {
          if (due < 1 || star.get(b.ent) === w.thread) return;
          due--;
          star.set(b.ent, w.thread);
          flash(w, 'loud-shirt', b.ent.x, b.ent.y);
          footlights(w, b.ent.x, b.ent.y, 78, 6);
        },
        tally: (w, t) => {
          for (const b of t.thread.beads) if (star.get(b.ent) === t.thread) t.chips += b.ent.weight * (b.how === 'pierced' ? w.stats.beadWeight : w.stats.snagWeight);
        },
      };
    },
  },
  {
    // BIG, ANCHORS: one enormous entrance, and matched, an exit.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +16/+26%, +25/+37%, +13/+22%. tools/patches.ts thinks every pull is the second.
    id: 'best-foot', name: 'Best Foot', fabric: 'velvet', rarity: 'plain',
    text: 'The first pull in every square is worth {twice|three times} as much.', matched: 'And pulls on the last tear, {half as much again|twice as much}.',
    make: (c) => {
      let first = false, worn = 0;
      const entrance = (w: World, th: Thread): boolean => first && th === w.thread;
      const exit = (w: World, end: Anchor | null): boolean => c.matched && w.tearTotal > 0 && w.tearsShut === w.tearTotal - 1 && end?.kind === 'tear';
      return {
        roomStart: () => {
          first = true;
          worn++;
        },
        tally: (w, t) => {
          if (entrance(w, t.thread)) t.final *= share(c.lv, worn);
          else if (exit(w, t.thread.anchor())) t.final *= share(0.5 * c.lv, worn);
        },
        pull: (w, q, th) => {
          if (entrance(w, th) || exit(w, q.anchor)) flash(w, 'best-foot', q.ax, q.ay);
          if (th === w.thread) first = false;
        },
      };
    },
  },
  {
    // COMFORT, FIGURES: a figure on the thread is a shield in the hand. Pull it when it is worth most, or when something is about to
    // land on you?
    id: 'swagger-coat', name: 'Swagger Coat', fabric: 'velvet', rarity: 'plain',
    text: 'Nothing can touch you for {1 second|2 seconds} after you pull a figure.', matched: 'For {1.5} seconds.',
    make: (c) => {
      let until = -1, on = false, beat = 0, layers = 0;
      return {
        roomStart: () => void layers++,
        pull: (w, q, th) => {
          if (th !== w.thread || !q.tally.shape) return;
          until = w.t + (c.matched ? 1.5 : 1) * c.lv * Math.max(1, layers);
          if (!on) flash(w, 'swagger-coat', w.player.x, w.player.y);
          on = true;
        },
        tick: (w) => {
          if (!on) return;
          const p = w.player;
          if (w.t >= until) {
            // The coat comes to rest, and she is only a doll again.
            on = false;
            sound(w, 'ui.back', p.x, p.y, 0.9);
          } else if (w.t >= beat) {
            beat = w.t + 0.24;
            w.emit({ e: 'darn', x: p.x, y: p.y, r: 44 });
          }
        },
        hurt: (w, h) => {
          if (w.t >= until || h.cancel) return;
          h.cancel = true;
          flash(w, 'swagger-coat', w.player.x, w.player.y);
          w.emit({ e: 'twang', x: w.player.x, y: w.player.y, r: 60 });
        },
      };
    },
  },
  {
    // FIGURES, QUICK: never the same thing twice, until there is nothing left to wear.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +9/+17%, +9/+17%, +5/+10%. tools/patches.ts has nothing left on its rail.
    id: 'quick-change', name: 'Quick Change', fabric: 'velvet', rarity: 'plain',
    text: 'Each figure counts {double|three times over} the first time you pull it in a square.', matched: '{Three|Five} times over.',
    make: (c) => {
      // Everything clean and on its hanger. What has been worn goes in the basket.
      const rail = new Set<ShapeId>();
      return {
        roomStart: () => SHAPE_IDS.forEach((id) => rail.add(id)),
        tally: (_w, t) => void (t.shape && rail.has(t.shape.id) && swell(t, t.shape.id, t.shape.mult * (c.matched ? 2 : 1) * c.lv)),
        pull: (w, q) => {
          const s = q.tally.shape;
          if (!s || !rail.delete(s.id)) return;
          flash(w, 'quick-change', q.ax, q.ay);
          sound(w, 'ui.page', q.ax, q.ay, 1.4);
        },
      };
    },
  },
  {
    // QUICK, living dangerously: go at whatever is coming at you.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +7/+11%, +10/+15%, +2/+3%. Bots only lunge into a blow by accident.
    id: 'third-musketeer', name: 'Third Musketeer', fabric: 'velvet', rarity: 'plain',
    text: 'Anything you lunge through while it is winding up to strike adds {+0.8} multiplier to the pull.', matched: '{+1.2} each.',
    make: (c) => {
      const caught = new WeakSet<Ent>();
      return {
        strung: (w, b) => {
          if (b.how !== 'pierced' || b.ent.etype !== 'enemy') return;
          if (!striking(w, b.ent as Enemy)) caught.delete(b.ent);
          else if (!caught.has(b.ent)) {
            caught.add(b.ent);
            w.freeze(0.05);
            flash(w, 'third-musketeer', b.ent.x, b.ent.y);
            w.emit({ e: 'twang', x: b.ent.x, y: b.ent.y, r: 46 });
          }
        },
        tally: (_w, t) => {
          for (const b of t.thread.beads) if (caught.has(b.ent)) t.mult += (c.matched ? 1.2 : 0.8) * c.lv;
        },
      };
    },
  },
  {
    // BUTTONS, COMFORT: the hardest thing to do in a fight is nothing.
    id: 'take-a-bow', name: 'Take a Bow', fabric: 'velvet', rarity: 'plain',
    text: 'Sew a tear in the cloth shut, then stand still for 1 second, and {5} buttons are thrown to you.', matched: 'And nothing can touch you while you do.',
    make: (c) => {
      let due = 0, by = 0, held = 0, at = -1, beat = 0;
      const bowing = (w: World): boolean => w.player.state === 'free' && !w.player.moving && w.player.hurtT > 0.25;
      return {
        mend: (w) => {
          due += 5 * c.lv;
          by = w.t + 4;
          held = beat = 0;
        },
        tick: (w) => {
          if (!due) return;
          const p = w.player;
          if (!bowing(w)) {
            held = beat = 0;
            if (w.t > by) due = 0;
            return;
          }
          // Her own seconds, not the room's.
          if (at !== w.ticks) held += DT;
          at = w.ticks;
          // Down she goes, slowly. They can hear it coming.
          if (held > (beat + 1) * 0.3 && beat < 3) w.emit({ e: 'darn', x: p.x, y: p.y, r: 22 + beat++ * 16 });
          if (held < 1) return;
          for (let i = Math.floor(due * w.stats.buttonGain + w.rng.next()); i > 0; i--) {
            const a = w.rng.angle(), cx = Math.cos(a), cy = Math.sin(a), r = w.rng.range(120, 185), v = w.rng.range(330, 470), x = p.x + cx * r, y = p.y + cy * r;
            w.pickups.push({ id: w.id(), kind: 'button', x, y, px: x, py: y, vx: -cx * v, vy: -cy * v, t: 0, value: 1, seed: w.rng.next(), dead: false });
          }
          due = 0;
          flash(w, 'take-a-bow', p.x, p.y);
          sound(w, 'applause', p.x, p.y, 0.8);
        },
        hurt: (w, h) => void (c.matched && due > 0 && bowing(w) && held > 0.1 && (h.cancel = true)),
      };
    },
  },
  {
    // SETS: four of a kind, and then stop at one that is not.
    id: 'odd-sock', name: 'Odd Sock', fabric: 'velvet', rarity: 'plain',
    text: 'A Matched set with exactly one odd one out in it counts {three|five} times over.', matched: '{Four|Seven} times over.',
    make: (c) => {
      const odd = (t: Tally): boolean => {
        const k = MATERIALS.map((m) => t.kinds[m]);
        return t.set?.id === 'matched' && k.reduce((a, b) => a + b, 0) - Math.max(...k) === 1;
      };
      return {
        tally: (_w, t) => void (odd(t) && swell(t, 'matched', t.set!.mult * (c.matched ? 3 : 2) * c.lv)),
        pull: (w, q) => void (odd(q.tally) && flash(w, 'odd-sock', q.ax, q.ay)),
      };
    },
  },
  // ------------------------------------------------------------------ fine: something you will want to have rehearsed
  {
    // FIGURES, SETS: both hands at once.
    id: 'curtain-call', name: 'Curtain Call', fabric: 'velvet', rarity: 'fine',
    text: 'A pull with both a figure and a set in it is worth {half as much again|twice as much}.', matched: '{Twice|Three times} as much.',
    make: (c) => {
      const both = (t: Tally): boolean => t.shape !== null && t.set !== null;
      let worn = 0;
      return {
        roomStart: () => void worn++,
        tally: (_w, t) => void (both(t) && (t.final *= share((c.matched ? 1 : 0.5) * c.lv, worn))),
        knot: (w, q) => {
          if (!both(q.tally)) return;
          flash(w, 'curtain-call', q.ax, q.ay);
          footlights(w, q.ax, q.ay, 190);
        },
      };
    },
  },
  {
    // BUTTONS, ANCHORS: where you end is where the money falls, and then you have to not walk on it.
    id: 'costume-jewellery', name: 'Costume Jewellery', fabric: 'velvet', rarity: 'fine',
    text: 'Buttons stay where they fall, and each one left lying adds {+0.08} multiplier to pulls, up to {+4}.', matched: '{+0.15} each, up to {+6}.',
    make: (c) => {
      const turn = calls(), lying = (w: World): number => w.pickups.reduce((n, k) => n + (k.kind === 'button' && !k.dead ? k.value : 0), 0);
      let reach = 0;
      return {
        stats: (s) => {
          reach = Math.max(reach, s.reach);
          s.reach = 0;
        },
        tick: (w, dt) => {
          // Stuffing still comes when it is wanted.
          if (w.cleared || turn(w) > 1) return;
          for (const k of w.pickups) {
            if (k.kind === 'button' || k.dead || k.t < 0.35) continue;
            const dx = w.player.x - k.x, dy = w.player.y - k.y, d = Math.hypot(dx, dy) || 1;
            if (d > reach) continue;
            k.vx = damp(k.vx, (dx / d) * 620, 14, dt);
            k.vy = damp(k.vy, (dy / d) * 620, 14, dt);
          }
        },
        tally: (w, t) => void (t.mult += (c.matched ? Math.min(6, lying(w) * 0.15) : Math.min(4, lying(w) * 0.08)) * c.lv),
        pull: (w, q) => {
          const b = w.pickups.filter((k) => k.kind === 'button' && !k.dead);
          if (!b.length || turn(w) > 1) return;
          flash(w, 'costume-jewellery', q.ax, q.ay);
          // They catch the light, one after another, toward the knot.
          for (const k of b.sort((x, y) => dist(x.x, x.y, q.ax, q.ay) - dist(y.x, y.y, q.ax, q.ay)).slice(0, 8)) w.emit({ e: 'spill', x: k.x, y: k.y, x2: q.ax, y2: q.ay });
        },
      };
    },
  },
  {
    // DROPPED THREAD, BIG, living dangerously: go down where there are plenty of them to see it, then get up and thank them all for coming.
    // Weight: Only for a thread that has been dropped: that one pull is worth twice as much, matched three times. Weighs 0 for whoever is never hit.
    id: 'fainting-couch', name: 'Fainting Couch', fabric: 'velvet', rarity: 'fine',
    text: 'A thread knocked out of your hand strings every creature in the room as it falls{|, and each of them counts double}.', matched: 'And each of them counts {double|three times over}.',
    make: (c) => {
      let seen: World['fallen'] = null, layers = 0;
      /** Who has come running, and where there is room for them to stand. */
      let crowd: { b: Bead; x: number; y: number }[] = [];
      const came = new WeakSet<Bead>();
      return {
        roomStart: () => void layers++,
        tick: (w, dt) => {
          const f = w.fallen;
          if (f && f !== seen) {
            const th = f.th, k = th.strokes.length - 1, u = th.drawn, far = (e: Enemy): number => dist(e.x, e.y, f.x, f.y);
            crowd = loose(w).sort((p, q) => far(p) - far(q)).map((e, i) => {
              // Nobody is in the middle of anything any more. They are all looking at her.
              const b: Bead = { ent: e, how: 'snagged', k, u: u + 1 + i, hx: e.x, hy: e.y, t: w.t, side: true }, a = i * 2.4, r = 24 + 13 * Math.sqrt(i);
              th.beads.push(b);
              came.add(b);
              e.strung = 1;
              e.toss = null;
              e.stun = Math.max(e.stun, f.dur + 0.1);
              w.dropChalk(e.id);
              if (i < 8) w.emit({ e: 'arc', x: f.x, y: f.y, x2: e.x, y2: e.y });
              w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
              return e.fixed ? { b, x: e.x, y: e.y } : { b, x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r };
            });
            th.sort();
            if (crowd.length) {
              flash(w, 'fainting-couch', f.x, f.y);
              sound(w, 'hush', f.x, f.y, 0.9);
              for (const r of [120, 230, 340]) w.emit({ e: 'darn', x: f.x, y: f.y, r });
            }
          }
          seen = f;
          if (!f) crowd = [];
          // Quickly, but not all at once: it is a small room and there is only one of her.
          const go = 1 - Math.exp(-9 * dt);
          for (const q of crowd) {
            q.b.hx += (q.x - q.b.hx) * go;
            q.b.hy += (q.y - q.b.hy) * go;
          }
        },
        tally: (w, t) => {
          // Things caught without the needle count for half. These came of their own accord, and count in full.
          const much = c.lv * Math.max(1, layers), full = much + (c.matched ? 1 : 0);
          for (const b of t.thread.beads) if (came.has(b)) t.chips += (b.ent.weight * Math.max(0, full - w.stats.snagWeight)) / Math.max(1, layers);
        },
      };
    },
  },
  {
    // FIGURES, LOOPS: a cross under a snowflake under a star.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +8/+24%, +6/+18%, +6/+17%. Bots draw one figure at a time.
    id: 'petticoats', name: 'Petticoats', fabric: 'velvet', rarity: 'fine',
    text: 'Every figure on your thread counts, not only the best one{|, and the lesser ones count double}.', matched: 'And the lesser ones count {three|six} times over.',
    make: (c) => {
      const under = (w: World, t: Tally): PatternHit[] => (t.shape ? figures(w, t.thread).filter((q) => q.id !== t.shape!.id) : []);
      let told: Cinch | null = null;
      return {
        tally: (w, t) => {
          for (const q of under(w, t)) {
            const n = q.mult * (c.matched ? 3 : 1) * c.lv;
            t.mult += n;
            if (!t.patterns.some((o) => o.id === q.id)) t.patterns.push({ ...q, mult: n });
          }
        },
        // The label names only the best of them. The rest are called out below it, one after another.
        pull: (w, q) => {
          const rest = SHAPE_IDS.filter((id) => id !== q.tally.shape?.id && q.tally.patterns.some((o) => o.id === id));
          if (!rest.length || told === q) return;
          told = q;
          flash(w, 'petticoats', q.ax, q.ay);
          rest.forEach((id, i) => w.after(0.12 + i * 0.35, () => w.emit({ e: 'shape', id, x: q.ax, y: q.ay + 40, r: 46, strokes: [] })));
        },
      };
    },
  },
  {
    // FIGURES, QUICK, GROWTH: everybody's uncle has one.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +10/+17%, +6/+10%, +6/+10%. Bots only repeat a figure by accident.
    id: 'party-piece', name: 'Party Piece', fabric: 'velvet', rarity: 'fine',
    text: 'Pull the same figure again and again and it gains {+0.6} multiplier a time, up to {+3}, until you pull another.', matched: '{+1} a time, up to {+5}.',
    make: (c) => {
      const no = (id: ShapeId): number => SHAPE_IDS.indexOf(id) + 1;
      let done: Cinch | null = null;
      return {
        tally: (_w, t) => void (t.shape && c.mem['fig'] === no(t.shape.id) && swell(t, t.shape.id, Math.min(5, c.mem['run'] ?? 0) * (c.matched ? 1 : 0.6) * c.lv)),
        pull: (w, q) => {
          const s = q.tally.shape;
          if (!s || done === q) return;
          done = q;
          if (c.mem['fig'] === no(s.id)) {
            c.mem['run'] = (c.mem['run'] ?? 0) + 1;
            flash(w, 'party-piece', q.ax, q.ay);
          } else {
            if ((c.mem['run'] ?? 0) >= 3) sound(w, 'ui.no', q.ax, q.ay);
            c.mem['fig'] = no(s.id);
            c.mem['run'] = 1;
          }
        },
      };
    },
  },
  {
    // BIG, GROWTH: gold is enough. Do not stop at enough.
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +3/+7%, +8/+17%, +11/+22%. tools/patches.ts starts from nothing, and bots stop at enough.
    id: 'overdressed', name: 'Overdressed', fabric: 'velvet', rarity: 'fine',
    text: 'Shut a tear with twice what it needed and your pulls gain {+0.1} multiplier until morning.', matched: '{+0.2} each time.',
    sofar: (m, c) => grown((m['n'] ?? 0) * (c.matched ? 0.2 : 0.1) * c.lv),
    make: (c) => {
      const grand = new WeakSet<Cinch>();
      let told: Thread | null = null;
      return {
        tally: (_w, t) => void (t.mult += (c.mem['n'] ?? 0) * (c.matched ? 0.2 : 0.1) * c.lv),
        tick: (w) => {
          // A word in your ear the moment it is enough.
          const th = w.thread, h = th.tally && w.strikes(th, th.tally, th.anchor()), enough = !!h && h.closes && h.dmg >= 2 * h.tear.need(w.stats.bite);
          if (enough && told !== th) {
            sound(w, 'matched', w.player.x, w.player.y, 0.8);
            flash(w, 'overdressed', w.player.x, w.player.y);
          }
          if (enough) told = th;
          else if (told === th) told = null;
        },
        pull: (w, q) => void (q.tear?.closes && q.tear.dmg >= 2 * q.tear.tear.need(w.stats.bite) && grand.add(q)),
        knot: (w, q) => {
          if (!grand.delete(q)) return;
          c.mem['n'] = (c.mem['n'] ?? 0) + 1;
          flash(w, 'overdressed', q.ax, q.ay);
          footlights(w, q.ax, q.ay, 240, 12);
        },
      };
    },
  },
];
