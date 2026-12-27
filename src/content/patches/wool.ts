// Wool: keeping hold, and keeping warm. For whoever is careful, and for whoever is clumsy and would rather not be told off about it.
//
// The question the whole cloth asks is what takes the hit for you, and what you do in the moment that buys:
//   padding          Warm Lining, Knit One Purl One, Darned Elbow
//   something else   Blanket Fort (a loop), Long Johns (the thread), Duffel Coat (buttons)
//   nobody           Static Cling, Cold Hands, Counting Sheep, Hard-Wearing: they were going to, and now they are not
// and what to do about a thread on the floor: run back for it (Darned Elbow, Visible Mending), or pull it from here (Mittens on a String).
// For anyone who is never hit: hang on longer (Airing Cupboard), hoover (Static Cling), sew a crowd in (Bolster), and wear it all (Knit One).
import type { PatchCtx, PatchDef } from '../../run/types.ts';
import { grown } from '../../run/say.ts';
import { DT, type Chalk, type Ent, type Pickup } from '../../sim/types.ts';
import type { Enemy } from '../../sim/ents.ts';
import type { Bead, Loop, Thread } from '../../sim/thread.ts';
import type { World } from '../../sim/world.ts';
import { type Stroke, pieces, strokeLength } from '../../sim/patterns.ts';
import { angleDiff, clamp, dist, lerp, pointInPolygon, segDist2 } from '../../core/math.ts';

// ------------------------------------------------------------------ tools

const foe = (e: Ent | null): Enemy | null => (e?.etype === 'enemy' ? (e as Enemy) : null);
const loose = (e: Enemy): boolean => !e.dead && !e.boss && !e.hidden && !e.strung && !e.yank;
const fire = (w: World, id: string, x = w.player.x, y = w.player.y): void => w.emit({ e: 'patch', id, x, y });
const warm = (w: World, n: number): void => {
  w.player.shield += n;
  w.emit({ e: 'guard', x: w.player.x, y: w.player.y });
  w.emit({ e: 'darn', x: w.player.x, y: w.player.y, r: 46 });
};

/** Padding taking a hit looks and sounds like padding taking a hit, whichever patch it came from; and once, however many of them she has. */
const soak = (w: World, h: { cancel: boolean }): void => {
  if (h.cancel || w.player.shield < 1 || w.n['soak'] === w.ticks) return;
  w.n['soak'] = w.ticks;
  w.emit({ e: 'guard', x: w.player.x, y: w.player.y });
};

/** In the middle of a Nine-Patch the same hooks go on twice. Whatever cannot simply happen twice asks how many layers there are. */
const layers = (c: PatchCtx): { on: () => void; n: () => number } => {
  let k = 0;
  return { on: () => void k++, n: () => c.lv * Math.max(1, k) };
};

/** Stops something in its tracks. Returns whether it made any difference. */
const halt = (e: Enemy, sec: number): boolean => {
  if (!loose(e) || e.stun >= sec) return false;
  e.stun = sec;
  return true;
};

/** Chalk keeps time with whoever drew it, or something frozen or asleep would wake and strike after its mark had gone. */
const keepTime = (): ((w: World) => void) => {
  const from = new WeakMap<Chalk, { t: number; at: number }>();
  return (w) => {
    for (const k of w.chalks) {
      const e = w.enemies.find((q) => q.id === k.owner), f = from.get(k), now = e?.n['clock'] ?? 0;
      if (!e || !loose(e)) from.delete(k);
      else if (f) k.t = Math.min(k.t, f.t + now - f.at);
      else from.set(k, { t: k.t, at: now });
    }
  };
};

/** Says yes once for every hit that really landed, on the tick after it did. */
const struck = (): ((w: World) => boolean) => {
  let last = 99;
  return (w) => {
    const t = w.player.hurtT, hit = t < last;
    last = t;
    return hit;
  };
};

/**
 * Who did that? A blow only says where it came from. This has been watching who is about and what they have chalked, and can usually say
 * whose it was: a creature, a tear, or a shot nobody will own up to. Nobody it could swear to is null, and so is the weather.
 */
const witness = (): { look: (w: World) => void; whose: (w: World, x: number, y: number) => Ent | null } => {
  const met = new Map<number, Enemy>(), marks = new Map<Chalk, number>();
  const under = (k: Chalk, x: number, y: number): boolean => (k.kind === 'line' ? segDist2(x, y, k.x, k.y, k.x2, k.y2) < (k.w / 2 + 12) ** 2 : dist(x, y, k.x, k.y) < k.r + 12);
  return {
    look: (w) => {
      for (const e of w.enemies) met.set(e.id, e);
      for (const [k, t] of marks) if (w.t - t > 0.15) marks.delete(k);
      for (const k of w.chalks) marks.set(k, w.t);
    },
    whose: (w, x, y) => {
      const p = w.player, here = (e: { x: number; y: number }): boolean => Math.abs(e.x - x) + Math.abs(e.y - y) < 0.5;
      const s = w.shots.find((q) => !q.dead && here({ x: q.x - q.vx * 0.05, y: q.y - q.vy * 0.05 }));
      if (s) return met.get(s.owner) ?? s;
      const e = w.enemies.find((q) => !q.dead && here(q)) ?? w.tears.find((q) => !q.dead && here(q));
      if (e) return e;
      const h = w.hazards.find((q) => q.dmg > 0 && here(q));
      if (h) return met.get(h.owner) ?? null;
      for (const k of marks.keys()) {
        const o = met.get(k.owner);
        if (o && !o.dead && !o.strung && under(k, p.x, p.y)) return o;
      }
      // Anything a boss does without saying so is the boss.
      return w.boss ? null : w.nearestEnemy(x, y, 110, (q) => !loose(q) || q.stun > 0);
    },
  };
};
/** Has been got over. It may run into her as much as it likes: it bounces. */
const shrugOff = (w: World, e: Enemy): void => {
  const p = w.player, dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
  if (e.def.contact <= 0 || e.stun > 0 || e.emerge > 0 || !loose(e) || p.state === 'lunge' || d > e.r * 0.82 + p.r + 5) return;
  e.kx = (dx / d) * 330;
  e.ky = (dy / d) * 330;
  e.stun = 0.3;
  w.emit({ e: 'sfx', id: 'guard', x: e.x, y: e.y, power: 0.45 });
};

/** Small enough to pick up on a sleeve. */
const small = (e: Enemy): boolean => !e.tough && !e.fixed && e.def.cost < 3;
/** A point so far along a stroke, however it bends. */
const along = (s: Stroke, u: number): { x: number; y: number } => {
  let x = s.x0, y = s.y0;
  pieces(s, (ax, ay, bx, by, at) => {
    const l = dist(ax, ay, bx, by), k = l > 0 ? Math.min(1, (u - at) / l) : 0;
    if (k < 0) return;
    x = lerp(ax, bx, k);
    y = lerp(ay, by, k);
  });
  return { x, y };
};
/** Held in passing: off limits to needles while she is in the air. (No pull has a number below nought.) */
const HELD = -1;

export const WOOL: PatchDef[] = [
  // ------------------------------------------------------------------ plain
  {
    // One mistake, already paid for. Matched, a tidy night has her as wide as she is tall. (COMFORT, GROWTH)
    id: 'lining', name: 'Warm Lining', fabric: 'wool', rarity: 'plain',
    text: 'Start every square with {1 layer of padding, which takes|2 layers of padding, which each take} a hit instead of your stuffing.', matched: 'And wear any that is left into the next one.',
    make: (c) => ({
      roomStart: (w) => {
        const p = w.player;
        p.shield += c.lv;
        w.after(0.5, () => {
          w.emit({ e: 'darn', x: p.x, y: p.y, r: 46 });
          fire(w, 'lining');
        });
        if (!c.matched || w.n['lining']) return;
        // However many linings there are, she only has the one body to have been wearing it on.
        w.n['lining'] = 1;
        p.shield += c.mem['left'] ?? 0;
      },
      hurt: (w, h) => {
        soak(w, h);
        if (!h.cancel && w.player.shield > 0) fire(w, 'lining');
      },
      clear: (w) => {
        c.mem['left'] = w.player.shield;
        if (!c.matched || w.player.shield < 1) return;
        w.emit({ e: 'darn', x: w.player.x, y: w.player.y, r: 46 });
        fire(w, 'lining');
      },
    }),
  },
  {
    // Being hit is not the mistake. Leaving it there is. (DROPPED THREAD, COMFORT)
    id: 'darned-elbow', name: 'Darned Elbow', fabric: 'wool', rarity: 'plain',
    text: 'Pick up the first thread you drop in a square and the stuffing you lost comes back with it{|, and 1 layer of padding}.', matched: 'And {1 layer|2 layers} of padding on top.',
    make: (c) => {
      const on = layers(c);
      let was = 0, fell: World['fallen'] = null, owed = 0, done = false;
      return {
        roomStart: on.on,
        tick: (w) => {
          const p = w.player, f = w.fallen;
          if (f && f !== fell) {
            // One was left lying there with stuffing on it. That was the one.
            if (owed > 0) done = true;
            owed = Math.max(0, was - p.hp);
          }
          fell = f;
          was = p.hp;
        },
        hurt: soak,
        regrab: (w) => {
          // If padding took the hit there is nothing to bring back, and it does not count.
          const p = w.player, extra = on.n() - (c.matched ? 0 : 1);
          if (done || (owed <= 0 && extra <= 0)) return;
          done = true;
          w.heal(owed);
          was = p.hp;
          if (extra > 0) warm(w, extra);
          else w.emit({ e: 'darn', x: p.x, y: p.y, r: 46 });
          fire(w, 'darned-elbow');
        },
      };
    },
  },
  {
    // It is going round. Follow it through the crowd, and mind you do not leave a gap. (QUICK, FIGURES, COMFORT)
    id: 'cold-hands', name: 'Cold Hands', fabric: 'wool', rarity: 'plain',
    text: 'Lunge through something and whatever is near it freezes for {1.5} seconds.', matched: 'Things caught cold are worth {2} more.',
    make: (c) => {
      const R = 100, cold = new Map<Ent, number>(), time = keepTime(), on = layers(c);
      let rang = -1;
      return {
        roomStart: on.on,
        tick: time,
        pierce: (w, q) => {
          if (q.again || (q.ent.etype !== 'enemy' && q.ent.etype !== 'prop')) return;
          let n = 0;
          for (const e of w.enemies) {
            if (e === q.ent || !loose(e) || dist(e.x, e.y, q.ent.x, q.ent.y) > R + e.r) continue;
            if (halt(e, 1.5 * on.n())) n++;
            e.chill = Math.max(e.chill, 1.5 * on.n());
          }
          if (!n) return;
          fire(w, 'cold-hands', q.ent.x, q.ent.y);
          // One gust to a lunge, however many it goes through.
          if (w.t - rang < 0.16) return;
          rang = w.t;
          w.emit({ e: 'shatter', x: q.ent.x, y: q.ent.y, r: R });
        },
        strung: (w, b) => {
          const e = foe(b.ent);
          if (!e || e.chill <= 0) return;
          cold.set(e, b.t);
          if (c.matched) w.emit({ e: 'sfx', id: 'ice', x: e.x, y: e.y, power: 0.5 });
        },
        tally: (_w, t) => {
          if (c.matched) for (const b of t.thread.beads) if (cold.get(b.ent) === b.t) t.chips += 2 * c.lv;
        },
      };
    },
  },
  {
    // One, two, three. Get to five, and then take your time. (BIG, FIGURES, LACING, COMFORT)
    id: 'counting-sheep', name: 'Counting Sheep', fabric: 'wool', rarity: 'plain',
    text: 'Once every 10 seconds, 5 things on your thread put the rest of the room to sleep for {3}.', matched: 'For {5|7}.',
    make: (c) => {
      const time = keepTime(), on = layers(c);
      let next = 0;
      return {
        roomStart: on.on,
        tick: time,
        strung: (w) => {
          const p = w.player;
          if (w.t < next || w.thread.beads.length < 5) return;
          // Every thread gets to 5: when each of them did it, the room was asleep three quarters of the night. Never more than 7 in every 10.
          next = w.t + 10;
          for (const e of w.enemies) halt(e, Math.min(7, (c.matched ? 5 : 3) * on.n()));
          w.emit({ e: 'darn', x: p.x, y: p.y, r: 360 });
          w.emit({ e: 'darn', x: p.x, y: p.y, r: 230 });
          w.emit({ e: 'sfx', id: 'hush', x: p.x, y: p.y, power: 0.9 });
          fire(w, 'counting-sheep');
        },
      };
    },
  },
  {
    // Straight out of the dryer, and through a crowd of lint, on foot. (SETS, BIG, COMFORT)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +1/+2%, +3/+8%, +1/+3%. Bots do not walk into things on purpose.
    id: 'static-cling', name: 'Static Cling', fabric: 'wool', rarity: 'plain',
    text: 'Small creatures you walk into cling to you, and your next lunge strings them{|, and they count twice}.', matched: 'And anything small next to them comes too.',
    make: (c) => {
      /** Who is on her, whereabouts round the skirt, and since when. */
      const on = new Map<Enemy, { a: number; t: number }>(), more = layers(c), mine = new WeakSet<Bead>();
      let at = -1;
      const sticks = (e: Enemy): boolean => small(e) && loose(e) && e.emerge <= 0 && !e.spiky;
      const grab = (w: World, e: Enemy, x: number, y: number): void => {
        on.set(e, { a: Math.atan2(e.y - w.player.y, e.x - w.player.x), t: w.t });
        e.strung = 1;
        w.dropChalk(e.id);
        w.emit({ e: 'arc', x, y, x2: e.x, y2: e.y });
        fire(w, 'static-cling', e.x, e.y);
      };
      const drop = (e: Enemy): void => {
        on.delete(e);
        e.strung = 0;
        if (e.yank === HELD) e.yank = 0;
      };
      return {
        roomStart: more.on,
        tick: (w) => {
          if (at === w.ticks) return;
          at = w.ticks;
          const p = w.player;
          for (const e of [...on.keys()]) if (e.dead || (e.yank && e.yank !== HELD) || p.state === 'dead' || w.cleared) drop(e);
          // Knocked out of a lunge, or stopped short by something hard: still on her.
          if (p.state !== 'lunge') for (const e of on.keys()) e.yank = 0;
          // Walk into, it says: anybody just standing there gets what anybody standing there gets.
          if (p.state === 'free' && p.moving && !w.cleared) for (const e of w.enemies) {
            if (!sticks(e) || dist(e.x, e.y, p.x, p.y) > e.r + p.bodyR + 3) continue;
            // It jumps, but only the once: from the one she touched to whoever was standing beside it.
            if (c.matched) for (const q of w.enemies) if (q !== e && sticks(q) && dist(q.x, q.y, e.x, e.y) < q.r + 75) grab(w, q, e.x, e.y);
            grab(w, e, p.x, p.y);
          }
          // They shuffle round until everybody has hold of a bit of jumper. Seven to a row; whoever comes late holds on to whoever came early.
          const all = [...on];
          all.forEach(([e, o], i) => {
            const row = Math.floor(i / 7);
            for (let j = row * 7; j < i; j++) {
              const d = angleDiff(all[j]![1].a, o.a);
              if (Math.abs(d) < 0.85) o.a += d < 0 ? -0.03 : 0.03;
            }
            // Round the skirt, where they can hold on and she can still see out. A hop to get there.
            const r = 18 + e.r * 0.4 + row * 18, k = clamp((w.t - o.t) / 0.12, 0.05, 1);
            e.x = lerp(e.x, p.x + Math.cos(o.a) * r, k);
            e.y = lerp(e.y, p.y + (e.def.flying ? 20 : 5) + Math.sin(o.a) * r * 0.62, k);
            e.kx = e.ky = e.vx = e.vy = 0;
            e.stun = Math.max(e.stun, 0.12);
          });
        },
        // In the air they hang on for dear life, and nothing she is wearing can be run through.
        lunge: () => {
          for (const e of on.keys()) e.yank = HELD;
        },
        lungeEnd: (w) => {
          const th = w.thread, k = th.strokes.length - 1, s = th.strokes[k];
          if (!on.size || !s) return;
          let u = strokeLength(s);
          for (const e of [...on.keys()]) {
            drop(e);
            u = Math.max(0, u - e.r * 1.8);
            const q = along(s, u), b: Bead = { ent: e, how: 'snagged', k, u, hx: q.x, hy: q.y, t: w.t };
            w.catch(b);
            mine.add(b);
            e.stun = Math.max(e.stun, 0.4);
            w.emit({ e: 'snag', ent: e, x: q.x, y: q.y, n: th.beads.length });
          }
          fire(w, 'static-cling');
        },
        tally: (w, t) => {
          // Reinforced, they count twice; and between them however many layers there are add up to no more than that.
          const k = ((more.n() - 1) * c.lv) / more.n();
          if (k > 0) for (const b of t.thread.beads) if (mine.has(b)) t.chips += b.ent.weight * w.stats.snagWeight * k;
        },
      };
    },
  },
  {
    // The thread is humming, they are all coming, and she has got her needles out. (COMFORT, BIG)
    id: 'knit-one', name: 'Knit One, Purl One', fabric: 'wool', rarity: 'plain',
    text: 'Stand still for 2 seconds with 4 or more on your thread to knit {1 layer|2 layers} of padding, up to {3}.', matched: 'Each layer you wear adds {+0.4} multiplier to pulls.',
    make: (c) => {
      let t = 0, row = 0;
      return {
        tick: (w) => {
          const p = w.player, most = 3 * c.lv;
          if (p.state !== 'free' || p.moving || w.cleared || w.thread.beads.length < 4 || p.shield >= most) {
            t = row = 0;
            return;
          }
          // Her own seconds, not the room's: beside The Prince's Tights it would take all night. You can hear the needles.
          t += DT;
          if (t > row * 0.33 + 0.3) w.emit({ e: 'sfx', id: 'pin_back', x: p.x, y: p.y, power: 0.5 + row++ * 0.09 });
          if (t < 2) return;
          t = row = 0;
          warm(w, Math.min(c.lv, most - p.shield));
          fire(w, 'knit-one');
        },
        hurt: soak,
        tally: (w, q) => void (c.matched && (q.mult += w.player.shield * 0.4 * c.lv)),
        pull: (w, q) => void (c.matched && w.player.shield > 0 && fire(w, 'knit-one', q.ax, q.ay)),
      };
    },
  },
  {
    // Find out about the scissors once, and then walk straight at them. (COMFORT, living dangerously, GROWTH)
    id: 'hard-wearing', name: 'Hard-Wearing', fabric: 'wool', rarity: 'plain',
    text: 'Once anything but a boss has hurt you, nothing of its kind can again for the rest of the square{|, and you get 1 layer of padding}.', matched: 'Until morning.',
    make: (c) => {
      const worn = new Set<string>(), eyes = witness(), hit = struck(), on = layers(c), known = new WeakSet<Ent>();
      const over = (e: Ent): boolean => worn.has(e.species) || (c.matched && c.mem[`by ${e.species}`] === 1);
      let by: Ent | null = null;
      return {
        roomStart: on.on,
        hurt: (w, h) => {
          if (h.cancel) return;
          const e = eyes.whose(w, h.x, h.y);
          by = e && !foe(e)?.boss ? e : null;
          if (!by || !over(by)) return;
          h.cancel = true;
          fire(w, 'hard-wearing', by.x, by.y);
          by = null;
        },
        tick: (w) => {
          eyes.look(w);
          for (const e of w.enemies) if (over(e)) {
            shrugOff(w, e);
            // Whoever turns up later is marked too, as soon as it has found its feet.
            if (e.emerge > 0 || known.has(e)) continue;
            known.add(e);
            w.emit({ e: 'darn', x: e.x, y: e.y, r: e.r + 18 });
          }
          if (!hit(w) || !by) return;
          const e = by, p = w.player;
          by = null;
          worn.add(e.species);
          c.mem[`by ${e.species}`] = 1;
          // Everybody it applies to is marked, so that she knows whom she need not mind.
          for (const q of [...w.enemies, ...w.tears]) if (!q.dead && q.species === e.species) {
            known.add(q);
            w.emit({ e: 'darn', x: q.x, y: q.y, r: q.r + 18 });
          }
          w.emit({ e: 'sfx', id: 'ui.ok', x: p.x, y: p.y, power: 1.5 });
          if (on.n() > 1) warm(w, on.n() - 1);
          fire(w, 'hard-wearing');
        },
      };
    },
  },
  {
    // A good deal of what goes into a tear is perfectly good stuffing. (BIG, COMFORT)
    id: 'bolster', name: 'Bolster', fabric: 'wool', rarity: 'plain',
    text: 'Once a square, sew 12 or more creatures into a tear in one pull and {1} stuffing comes back.', matched: 'If you are full, it becomes padding.',
    make: (c) => {
      // Once: or by the Kitchen, where crowds are easily come by, she would never be short of any.
      let left = 0;
      return {
        roomStart: () => void left++,
        hurt: soak,
        mend: (w, m) => {
          const p = w.player;
          if (m.sewn < 12 || left < 1) return;
          if (p.hp < w.stats.maxHp) w.dropStuffing(m.tear.x, m.tear.y, c.lv);
          else if (c.matched) warm(w, c.lv);
          else return;
          left--;
          w.emit({ e: 'darn', x: m.tear.x, y: m.tear.y, r: 70 });
          fire(w, 'bolster', m.tear.x, m.tear.y);
        },
      };
    },
  },
  // ------------------------------------------------------------------ fine
  {
    // Hang on. No, hang on. (BIG, living dangerously)
    id: 'airing-cupboard', name: 'Airing Cupboard', fabric: 'wool', rarity: 'fine',
    text: 'Whatever has hung on your thread for 3 seconds is worth {double|three times as much}.', matched: '2 seconds is enough.',
    make: (c) => {
      const need = c.matched ? 2 : 3, aired = new WeakSet<Bead>();
      return {
        tick: (w) => {
          for (const b of w.thread.beads) {
            if (w.t - b.t < need || aired.has(b)) continue;
            aired.add(b);
            w.emit({ e: 'darn', x: b.ent.x, y: b.ent.y, r: b.ent.r + 14 });
            w.emit({ e: 'sfx', id: 'crossing', x: b.ent.x, y: b.ent.y, power: 0.7 });
            fire(w, 'airing-cupboard', b.ent.x, b.ent.y);
          }
        },
        tally: (w, t) => {
          for (const b of t.thread.beads) if (w.t - b.t >= need) t.chips += b.ent.weight * (b.how === 'pierced' ? w.stats.beadWeight : w.stats.snagWeight) * c.lv;
        },
      };
    },
  },
  {
    // Knocked out of her hand, and still up her sleeve. (DROPPED THREAD, BIG, living dangerously)
    // Weight: Only for a thread that has been dropped, so it weighs 0 for whoever is never hit.
    id: 'mitten-string', name: 'Mittens on a String', fabric: 'wool', rarity: 'fine',
    text: 'A thread knocked out of your hand can still be pulled from wherever you are, for {twice|three times} as much.', matched: 'Left alone, it pulls itself.',
    make: (c) => {
      let floor: Thread | null = null, worn = 0;
      return {
        roomStart: () => void worn++,
        tick: (w, dt) => {
          const f = w.fallen, p = w.player;
          // Pull was pressed this very tick; or nobody pressed anything and this is the last tick it has.
          if (!f || !f.th.beads.length || w.cleared || p.state === 'dead' || !(p.pullT === 0 || (c.matched && f.t <= dt))) return;
          w.fallen = null;
          floor = f.th;
          // There was nothing in her hand to pull; but something came, so no dry click.
          w.events = w.events.filter((e) => e.e !== 'emptyPull');
          w.emit({ e: 'twang', x: f.x, y: f.y, r: 70 });
          w.emit({ e: 'spill', x: p.x, y: p.y, x2: f.x, y2: f.y });
          fire(w, 'mitten-string', f.x, f.y);
          w.pullThread(f.th);
          floor = null;
        },
        // In a Nine-Patch, added up and not squared.
        tally: (_w, t) => void (t.thread === floor && (t.final *= (1 + c.lv * Math.max(1, worn)) ** (1 / Math.max(1, worn)))),
      };
    },
  },
  {
    // Draw the ring first and the crowd second, and do your sewing from indoors. (LOOPS, COMFORT)
    id: 'blanket-fort', name: 'Blanket Fort', fabric: 'wool', rarity: 'fine',
    text: 'Inside a loop of your own thread, {a hit undoes the loop instead of you|the loop takes 2 hits for you before it comes undone}.', matched: 'And whatever did it is caught.',
    make: (c) => {
      const worn = new WeakMap<Loop, number>(), on = layers(c), eyes = witness(), round = (w: World): Loop | undefined => w.thread.loops.find((l) => pointInPolygon(w.player.x, w.player.y, l.poly));
      let home = false, bell = 0;
      return {
        roomStart: on.on,
        tick: (w) => {
          eyes.look(w);
          const p = w.player, l = p.state === 'free' ? round(w) : undefined, now = l !== undefined;
          // Rings that are holding something are picked out in gold. This one is holding her. (Half, so that nobody else counts it as a catch.)
          if (l && l.n === 0) l.n = 0.5;
          if (now && !home && w.t > bell) {
            bell = w.t + 1;
            w.emit({ e: 'darn', x: p.x, y: p.y, r: 38 });
            fire(w, 'blanket-fort');
          }
          home = now;
        },
        hurt: (w, h) => {
          const p = w.player, th = w.thread, l = h.cancel ? undefined : round(w), n = l ? (worn.get(l) ?? 0) + 1 : 0;
          if (!l) return;
          h.cancel = true;
          worn.set(l, n);
          if (n >= on.n()) th.loops = th.loops.filter((q) => q !== l);
          w.emit({ e: 'twang', x: p.x, y: p.y, r: 90 });
          fire(w, 'blanket-fort');
          const e = c.matched ? foe(eyes.whose(w, h.x, h.y)) : null;
          if (!e || !loose(e)) return;
          w.catch({ ent: e, how: 'ringed', k: th.strokes.length - 1, u: th.drawn, hx: e.x, hy: e.y, t: w.t });
          e.toss = null;
          e.stun = Math.max(e.stun, 0.6);
          w.emit({ e: 'arc', x: p.x, y: p.y, x2: e.x, y2: e.y });
          w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
        },
      };
    },
  },
  {
    // Nobody ever threw out a jumper for having been mended. (GROWTH, DROPPED THREAD)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +3/+5%, +9/+13%, +10/+15%. tools/patches.ts starts from nothing, bots are hit once in four squares.
    id: 'visible-mending', name: 'Visible Mending', fabric: 'wool', rarity: 'fine',
    text: 'Each dropped thread you pick back up is worth {+0.2} multiplier until morning, up to twice a square.', matched: '{+0.3} each time.',
    sofar: (m, c) => grown((m['n'] ?? 0) * (c.matched ? 0.3 : 0.2) * c.lv),
    make: (c) => {
      let at = -1, done = 0;
      return {
        regrab: (w) => {
          // Twice a square: or anybody who can afford to be hit all day would stand there being hit all day.
          if (at === w.ticks || done >= 2) return;
          at = w.ticks;
          done++;
          const p = w.player;
          c.mem['n'] = (c.mem['n'] ?? 0) + 1;
          w.emit({ e: 'notion', x: p.x, y: p.y });
          w.emit({ e: 'sfx', id: 'matched', x: p.x, y: p.y, power: 0.8 });
          fire(w, 'visible-mending');
        },
        tally: (_w, t) => void (t.mult += (c.mem['n'] ?? 0) * (c.matched ? 0.3 : 0.2) * c.lv),
      };
    },
  },
  {
    // One stuffing left and never empty-handed. It is the moment after a pull that wants watching. (living dangerously, DROPPED THREAD)
    id: 'long-johns', name: 'Long Johns', fabric: 'wool', rarity: 'fine',
    text: 'While {3|2} or more things are on your thread, no hit can {finish you|take you below 2 stuffing}.', matched: 'Even 1 will do.',
    make: (c) => {
      const on = layers(c);
      return {
        roomStart: on.on,
        hurt: (w, h) => {
          const p = w.player, all = p.hp + p.shield;
          // Reinforced, it takes fewer things to hold her together, and there is 2 stuffing no hit can get at.
          if (h.cancel || all - h.amount >= on.n() || w.thread.beads.length < (c.matched ? 1 : 3 / on.n())) return;
          h.amount = Math.max(0, all - on.n());
          w.emit({ e: 'twang', x: p.x, y: p.y, r: 110 });
          w.emit({ e: 'sfx', id: 'low', x: p.x, y: p.y, power: 1.2 });
          fire(w, 'long-johns');
        },
      };
    },
  },
  {
    // Big pockets, badly sewn. (BUTTONS, COMFORT)
    id: 'duffel-coat', name: 'Duffel Coat', fabric: 'wool', rarity: 'fine',
    text: 'With {50|25} buttons in your pockets, a hit sends them flying instead of 1 stuffing: catch what you can.', matched: 'And everything near you slips over on them.',
    make: (c) => {
      const hit = struck(), on = layers(c), price = (): number => Math.ceil(50 / on.n());
      let owed = 0, flung: { k: Pickup; end: number }[] = [];
      return {
        roomStart: on.on,
        hurt: (w, h) => {
          if (h.cancel || h.amount <= w.player.shield || w.purse + (w.n['buttons'] ?? 0) < price()) return;
          h.amount -= 1;
          owed = price();
        },
        tick: (w) => {
          const p = w.player;
          // What is not picked up rolls under something. When the square is done there is time to look.
          if (w.cleared) flung = [];
          flung = flung.filter((q) => {
            if (q.end - w.t < 0.2) q.k.t = Math.max(0, q.end - w.t) * 0.8;
            if (w.t >= q.end) q.k.dead = true;
            return !q.k.dead;
          });
          // Paid once the hit is known to have landed.
          let n = owed;
          owed = 0;
          if (!hit(w) || !n) return;
          w.n['buttons'] = (w.n['buttons'] ?? 0) - n;
          for (let i = 0; n > 0; i++) {
            const v = n > 12 && i % 3 === 2 ? 5 : 1, a = i * 2.4 + w.rng.spread(0.3), s = w.rng.range(620, 1500);
            n -= v;
            const k: Pickup = { id: w.id(), kind: 'button', x: p.x, y: p.y, px: p.x, py: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, value: v, seed: w.rng.next(), dead: false };
            w.pickups.push(k);
            flung.push({ k, end: w.t + 2.4 + w.rng.next() });
          }
          w.emit({ e: 'sfx', id: 'button5', x: p.x, y: p.y, power: 1.3 });
          w.emit({ e: 'notion', x: p.x, y: p.y });
          fire(w, 'duffel-coat');
          if (!c.matched) return;
          // One after another, as the buttons get to them.
          for (const e of w.enemies) {
            const d = dist(e.x, e.y, p.x, p.y);
            if (d < 230 && loose(e) && !e.def.flying) w.after(d / 700, () => {
              if (halt(e, 2)) w.emit({ e: 'slam', x: e.x, y: e.y, power: 180 });
            });
          }
        },
      };
    },
  },
];
