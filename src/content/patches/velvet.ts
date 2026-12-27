// Velvet: drama. The biggest multipliers in the box, and not one of them for nothing: each is something you have to do in front of people.
import type { PatchDef } from '../../run/types.ts';
import type { World } from '../../sim/world.ts';
import type { Enemy, Shot } from '../../sim/ents.ts';
import type { Ent } from '../../sim/types.ts';
import type { Cinch } from '../../sim/cinch.ts';
import type { Anchor, Tally, Thread } from '../../sim/thread.ts';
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

/** The audience: anything not on a thread. Bosses do not attend. */
const loose = (w: World): Enemy[] => w.enemies.filter((e) => !e.dead && !e.strung && !e.yank && !e.hidden && !e.boss);
const flying = (w: World): Shot[] => w.shots.filter((s) => !s.dead && !s.strung && !s.yank);

/** Snatches everything loose toward a point, as a Star does. */
const sweep = (w: World, x: number, y: number): void => {
  w.emit({ e: 'star', x, y });
  for (const e of loose(w)) {
    if (e.fixed) continue;
    const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy) || 1, v = Math.min(2600, d * 5.6);
    e.kx += (dx / d) * v;
    e.ky += (dy / d) * v;
    e.stun = Math.max(e.stun, 0.6);
  }
};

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
    id: 'stage-fright', name: 'Stage Fright', fabric: 'velvet', rarity: 'plain',
    text: 'While you have 2 stuffing or less, pulls are worth half as much again.', matched: 'At 3 or less.',
    make: (c) => {
      const on = (w: World): boolean => w.player.hp <= (c.matched ? 3 : 2);
      let was = false;
      return {
        tick: (w) => {
          const now = on(w);
          if (now && !was) flash(w, 'stage-fright', w.player.x, w.player.y);
          was = now;
        },
        tally: (w, t) => void (on(w) && (t.final *= 1 + 0.5 * c.lv)),
        pull: (w, q) => void (on(w) && flash(w, 'stage-fright', q.ax, q.ay)),
      };
    },
  },
  {
    // FIGURES, BIG: the figure first, then the biggest thing in the room. Every better figure is another go.
    id: 'loud-shirt', name: 'Loud Shirt', fabric: 'velvet', rarity: 'plain',
    text: 'Finish a figure, and the next thing you string counts double.', matched: 'And everything loose nearby stops to stare.',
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
    id: 'best-foot', name: 'Best Foot', fabric: 'velvet', rarity: 'plain',
    text: 'The first pull in every square is worth twice as much.', matched: 'On the last tear, half as much again.',
    make: (c) => {
      let first = false;
      const entrance = (w: World, th: Thread): boolean => first && th === w.thread;
      const exit = (w: World, end: Anchor | null): boolean => c.matched && w.tearTotal > 0 && w.tearsShut === w.tearTotal - 1 && end?.kind === 'tear';
      return {
        roomStart: () => void (first = true),
        tally: (w, t) => {
          if (entrance(w, t.thread)) t.final *= 1 + c.lv;
          else if (exit(w, t.thread.anchor())) t.final *= 1 + 0.5 * c.lv;
        },
        pull: (w, q, th) => {
          if (entrance(w, th) || exit(w, q.anchor)) flash(w, 'best-foot', q.ax, q.ay);
          if (th === w.thread) first = false;
        },
      };
    },
  },
  {
    // COMFORT, BIG: a full thread is somewhere to stand.
    id: 'velvet-rope', name: 'Velvet Rope', fabric: 'velvet', rarity: 'plain',
    text: 'With 4 or more on your thread, nothing loose can get near you.', matched: 'Nor can their shots.',
    make: (c) => {
      const arm = 64 + 44 * (c.lv - 1);
      let up = false, rest = 0;
      return { tick: (w, dt) => {
        const p = w.player, was = up;
        up = w.thread.beads.length >= 4;
        rest -= dt;
        if (!up) return;
        if (!was) flash(w, 'velvet-rope', p.x, p.y);
        // She may go to them. They may not come to her.
        if (p.state !== 'free' && p.state !== 'held') return;
        let held = !was;
        for (const e of loose(w)) {
          if (e.fixed || e.emerge > 0) continue;
          const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1, r = arm + e.r;
          if (d >= r) continue;
          const k = Math.min(r - d, (Math.hypot(e.vx, e.vy) * 1.6 + Math.hypot(e.kx, e.ky) + 560) * dt) / d;
          e.x += dx * k;
          e.y += dy * k;
          held = true;
        }
        if (c.matched) for (const s of flying(w)) if (dist(s.x, s.y, p.x, p.y) < arm + 12) w.endShot(s);
        if (!held || rest > 0) return;
        rest = 1;
        w.emit({ e: 'darn', x: p.x, y: p.y, r: arm + 8 });
      } };
    },
  },
  {
    // FIGURES, QUICK: never the same thing twice, until there is nothing left to wear.
    id: 'quick-change', name: 'Quick Change', fabric: 'velvet', rarity: 'plain',
    text: 'The first time you pull each figure in a square, it counts double.', matched: 'It counts three times.',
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
    id: 'cut-a-dash', name: 'Cut a Dash', fabric: 'velvet', rarity: 'plain',
    text: 'Anything you lunge through while it is winding up to strike adds +0.5 multiplier to the pull.', matched: '+0.8 each.',
    make: (c) => {
      const caught = new WeakSet<Ent>();
      return {
        strung: (w, b) => {
          if (b.how !== 'pierced' || b.ent.etype !== 'enemy') return;
          if (!striking(w, b.ent as Enemy)) caught.delete(b.ent);
          else if (!caught.has(b.ent)) {
            caught.add(b.ent);
            w.freeze(0.05);
            flash(w, 'cut-a-dash', b.ent.x, b.ent.y);
            w.emit({ e: 'twang', x: b.ent.x, y: b.ent.y, r: 46 });
          }
        },
        tally: (_w, t) => {
          for (const b of t.thread.beads) if (caught.has(b.ent)) t.mult += (c.matched ? 0.8 : 0.5) * c.lv;
        },
      };
    },
  },
  {
    // BUTTONS, COMFORT: the hardest thing to do in a fight is nothing.
    id: 'take-a-bow', name: 'Take a Bow', fabric: 'velvet', rarity: 'plain',
    text: 'Stand still for 1 second after shutting a tear and 5 buttons are thrown to you.', matched: 'And nothing can touch you while you do.',
    make: (c) => {
      let due = 0, by = 0, since = 0, beat = 0;
      const bowing = (w: World): boolean => w.player.state === 'free' && !w.player.moving && w.player.hurtT > 0.25;
      return {
        mend: (w) => {
          due += 5 * c.lv;
          by = w.t + 4;
          since = w.t;
          beat = 0;
        },
        tick: (w) => {
          if (!due) return;
          const p = w.player;
          if (!bowing(w)) {
            since = w.t;
            beat = 0;
            if (w.t > by) due = 0;
            return;
          }
          // Down she goes, slowly. They can hear it coming.
          if (w.t - since > (beat + 1) * 0.3 && beat < 3) w.emit({ e: 'darn', x: p.x, y: p.y, r: 22 + beat++ * 16 });
          if (w.t - since < 1) return;
          for (let i = Math.floor(due * w.stats.buttonGain + w.rng.next()); i > 0; i--) {
            const a = w.rng.angle(), cx = Math.cos(a), cy = Math.sin(a), r = w.rng.range(120, 185), v = w.rng.range(330, 470), x = p.x + cx * r, y = p.y + cy * r;
            w.pickups.push({ id: w.id(), kind: 'button', x, y, px: x, py: y, vx: -cx * v, vy: -cy * v, t: 0, value: 1, seed: w.rng.next(), dead: false });
          }
          due = 0;
          flash(w, 'take-a-bow', p.x, p.y);
          sound(w, 'applause', p.x, p.y, 0.8);
        },
        hurt: (w, h) => void (c.matched && due > 0 && bowing(w) && w.t - since > 0.1 && (h.cancel = true)),
      };
    },
  },
  {
    // SETS: four of a kind, and then stop at one that is not.
    id: 'odd-sock', name: 'Odd Sock', fabric: 'velvet', rarity: 'plain',
    text: 'A Matched set with exactly one odd one out in it counts three times over.', matched: 'Five times over.',
    make: (c) => {
      const odd = (t: Tally): boolean => {
        const k = MATERIALS.map((m) => t.kinds[m]);
        return t.set?.id === 'matched' && k.reduce((a, b) => a + b, 0) - Math.max(...k) === 1;
      };
      return {
        tally: (_w, t) => void (odd(t) && swell(t, 'matched', t.set!.mult * (c.matched ? 4 : 2) * c.lv)),
        pull: (w, q) => void (odd(q.tally) && flash(w, 'odd-sock', q.ax, q.ay)),
      };
    },
  },
  // ------------------------------------------------------------------ fine: something you will want to have rehearsed
  {
    // FIGURES, SETS: both hands at once.
    id: 'curtain-call', name: 'Curtain Call', fabric: 'velvet', rarity: 'fine',
    text: 'A pull with both a figure and a set in it is worth half as much again.', matched: 'Twice as much.',
    make: (c) => {
      const both = (t: Tally): boolean => t.shape !== null && t.set !== null;
      return {
        tally: (_w, t) => void (both(t) && (t.final *= 1 + (c.matched ? 1 : 0.5) * c.lv)),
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
    text: 'Buttons stay where they fall, and each one left lying adds +0.05 multiplier to your pulls.', matched: '+0.08 each.',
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
        tally: (w, t) => void (t.mult += lying(w) * (c.matched ? 0.08 : 0.05) * c.lv),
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
    // BIG, living dangerously: the spool is full in four seconds. The other three are nerve.
    id: 'evening-gloves', name: 'Evening Gloves', fabric: 'velvet', rarity: 'fine',
    text: 'Go 7 seconds without pulling, and the next pull is worth twice as much.', matched: 'And it drags in the whole room.',
    make: (c) => {
      const LONG = 7;
      let last = Infinity, beat = 0;
      const ripe = (w: World): boolean => w.t - last >= LONG;
      return {
        roomStart: (w) => void (last = w.t),
        tick: (w) => {
          // A clock in another room: three ticks, and then it is time.
          const n = Math.floor(w.t - last), p = w.player;
          if (n <= beat) return;
          beat = n;
          if (n === LONG) {
            sound(w, 'matched', p.x, p.y, 0.9);
            flash(w, 'evening-gloves', p.x, p.y);
            w.emit({ e: 'darn', x: p.x, y: p.y, r: 100 });
          } else if (n >= LONG - 3 && n < LONG) sound(w, 'clock', p.x, p.y, 1.6);
        },
        tally: (w, t) => void (t.thread === w.thread && ripe(w) && (t.final *= 1 + c.lv)),
        pull: (w, q, th) => {
          if (th !== w.thread) return;
          if (ripe(w)) {
            flash(w, 'evening-gloves', q.ax, q.ay);
            if (c.matched && q.forms.star === undefined) w.after(q.taut, () => sweep(w, q.ax, q.ay));
          }
          last = w.t;
          beat = 0;
        },
      };
    },
  },
  {
    // FIGURES, LOOPS: a cross under a snowflake under a star.
    id: 'petticoats', name: 'Petticoats', fabric: 'velvet', rarity: 'fine',
    text: 'Every figure on your thread counts, not only the best one.', matched: 'The ones underneath count double.',
    make: (c) => {
      const under = (w: World, t: Tally): PatternHit[] => (t.shape ? figures(w, t.thread).filter((q) => q.id !== t.shape!.id) : []);
      return {
        tally: (w, t) => {
          for (const q of under(w, t)) {
            const n = q.mult * (c.matched ? 2 : 1) * c.lv;
            t.mult += n;
            if (!t.patterns.some((o) => o.id === q.id)) t.patterns.push({ ...q, mult: n });
          }
        },
        pull: (w, q) => void (q.tally.patterns.filter((o) => PATTERNS[o.id].kind === 'shape').length > 1 && flash(w, 'petticoats', q.ax, q.ay)),
      };
    },
  },
  {
    // FIGURES, QUICK, GROWTH: everybody's uncle has one.
    id: 'party-piece', name: 'Party Piece', fabric: 'velvet', rarity: 'fine',
    text: 'Each time you pull the same figure again it is worth +0.5 more, up to +2.5, until you pull another.', matched: '+0.8 more, up to +4.',
    make: (c) => {
      const no = (id: ShapeId): number => SHAPE_IDS.indexOf(id) + 1;
      let done: Cinch | null = null;
      return {
        tally: (_w, t) => void (t.shape && c.mem['fig'] === no(t.shape.id) && swell(t, t.shape.id, Math.min(5, c.mem['run'] ?? 0) * (c.matched ? 0.8 : 0.5) * c.lv)),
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
    id: 'overdressed', name: 'Overdressed', fabric: 'velvet', rarity: 'fine',
    text: 'Shut a tear with twice what it needed and your pulls gain +0.1 multiplier until morning.', matched: '+0.15 each time.',
    make: (c) => {
      const grand = new WeakSet<Cinch>();
      let told: Thread | null = null;
      return {
        tally: (_w, t) => void (t.mult += (c.mem['n'] ?? 0) * (c.matched ? 0.15 : 0.1) * c.lv),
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
