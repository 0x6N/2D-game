// Wool: keeping hold, and keeping warm. For whoever is careful, and for whoever is clumsy and would rather not be told off about it.
//
// Three ways to wear it, and they darn into one another:
//   the slow way     string a few, walk about, stand still, let it hang: static cling, airing cupboard, knit one, blanket fort
//   the clumsy way   get hit, and be the better for it: much mended, mittens, dropped stitch, nightcap, thermal vest, duffel coat
//   the quiet way    nothing near you is altogether awake: eiderdown, cold hands, nightcap
import type { PatchCtx, PatchDef } from '../../run/types.ts';
import type { Chalk, Ent } from '../../sim/types.ts';
import type { Enemy } from '../../sim/ents.ts';
import type { Bead, Loop, Tally, Thread } from '../../sim/thread.ts';
import { type World, materialOf } from '../../sim/world.ts';
import { TAU, dist, pointInPolygon } from '../../core/math.ts';

const foe = (e: Ent): Enemy | null => (e.etype === 'enemy' ? (e as Enemy) : null);
const loose = (e: Enemy): boolean => !e.dead && !e.boss && !e.hidden && !e.strung && !e.yank;
const fire = (w: World, id: string, x = w.player.x, y = w.player.y): void => w.emit({ e: 'patch', id, x, y });

/** In the middle of a Nine-Patch the same hooks go on twice. Whatever cannot simply happen twice asks how many layers there are. */
const layers = (c: PatchCtx): { on: () => void; n: () => number } => {
  let k = 0;
  return { on: () => void k++, n: () => c.lv * Math.max(1, k) };
};

/** Stops something in its tracks; tough things for half as long. Returns whether it made any difference. */
const halt = (e: Enemy, sec: number): boolean => {
  const s = e.tough ? sec / 2 : sec;
  if (!loose(e) || e.stun >= s) return false;
  e.stun = s;
  return true;
};
/** Sends something to sleep. */
const doze = (w: World, e: Enemy, sec: number): boolean => {
  if (!halt(e, sec)) return false;
  e.n['bed'] = w.t + e.stun;
  return true;
};
const asleep = (w: World, e: Enemy): boolean => e.stun > 0 && (e.n['bed'] ?? 0) > w.t;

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

export const WOOL: PatchDef[] = [
  // ------------------------------------------------------------------ warm
  {
    id: 'lining', name: 'Warm Lining', fabric: 'wool', rarity: 'plain',
    text: 'Start every square with 1 layer of padding, which soaks up a hit.', matched: 'While any is left, pulls gain +0.6 multiplier.',
    make: (c) => ({
      roomStart: (w) => void (w.player.shield += c.lv),
      hurt: (w, h) => {
        if (h.cancel || w.player.shield < 1) return;
        w.emit({ e: 'guard', x: w.player.x, y: w.player.y });
        fire(w, 'lining');
      },
      tally: (w, t) => void (c.matched && w.player.shield > 0 && (t.mult += 0.6 * c.lv)),
    }),
  },
  {
    id: 'darned-elbow', name: 'Darned Elbow', fabric: 'wool', rarity: 'plain',
    text: 'Shut a tear in a single pull and 1 stuffing comes back.', matched: 'If you are full, it becomes padding.',
    make: (c) => ({
      mend: (w, m) => {
        const p = w.player;
        if (!m.clean) return;
        if (p.hp < w.stats.maxHp) w.dropStuffing(m.tear.x, m.tear.y, c.lv);
        else if (c.matched) {
          p.shield += c.lv;
          w.emit({ e: 'guard', x: p.x, y: p.y });
          w.emit({ e: 'darn', x: p.x, y: p.y, r: 40 });
        } else return;
        fire(w, 'darned-elbow', m.tear.x, m.tear.y);
      },
    }),
  },
  {
    id: 'knit-one', name: 'Knit One, Purl One', fabric: 'wool', rarity: 'plain',
    text: 'Stand still for 2 seconds with 4 or more on your thread to knit 1 layer of padding, if you have none.', matched: 'Keep going, up to 3.',
    make: (c) => {
      let t = 0, row = 0;
      return {
        tick: (w, dt) => {
          const p = w.player, cap = (c.matched ? 3 : 1) * c.lv;
          if (p.state !== 'free' || p.moving || w.cleared || w.thread.beads.length < 4 || p.shield >= cap) {
            t = row = 0;
            return;
          }
          t += dt;
          // You can hear the needles.
          if (t > row * 0.33 + 0.3) w.emit({ e: 'sfx', id: 'pin_back', x: p.x, y: p.y, power: 0.5 + row++ * 0.09 });
          if (t < 2) return;
          t = row = 0;
          p.shield = Math.min(cap, p.shield + c.lv);
          w.emit({ e: 'guard', x: p.x, y: p.y });
          w.emit({ e: 'darn', x: p.x, y: p.y, r: 46 });
          fire(w, 'knit-one');
        },
      };
    },
  },
  // ------------------------------------------------------------------ quiet
  {
    id: 'cold-hands', name: 'Cold Hands', fabric: 'wool', rarity: 'plain',
    text: 'Every pull freezes whatever is near you for 2 seconds.', matched: 'Things caught cold are worth 2 more.',
    make: (c) => {
      const R = 190, cold = new Set<number>(), time = keepTime(), on = layers(c);
      return {
        roomStart: on.on,
        tick: time,
        pull: (w, _c, th) => {
          // Only the thread in her hand: shadows of old ones have no hands to speak of.
          if (th !== w.thread) return;
          const p = w.player, s = 2 * on.n();
          let n = 0;
          for (const e of w.enemies) {
            if (e.dead || e.boss || e.hidden || dist(e.x, e.y, p.x, p.y) > R + e.r) continue;
            if (halt(e, s)) n++;
            e.chill = Math.max(e.chill, s);
          }
          if (!n) return;
          w.emit({ e: 'shatter', x: p.x, y: p.y, r: R });
          fire(w, 'cold-hands');
        },
        strung: (_w, b) => {
          const e = foe(b.ent);
          if (e && e.chill > 0) cold.add(e.id);
          else cold.delete(b.ent.id);
        },
        tally: (_w, t) => {
          if (c.matched) for (const b of t.thread.beads) if (cold.has(b.ent.id)) t.chips += 2 * c.lv;
        },
      };
    },
  },
  {
    id: 'eiderdown', name: 'Eiderdown', fabric: 'wool', rarity: 'plain',
    text: 'New arrivals land asleep, and stay asleep for 2 seconds.', matched: 'Things caught asleep are worth 1 more.',
    make: (c) => {
      const caught = new Set<number>(), time = keepTime(), on = layers(c);
      return {
        roomStart: on.on,
        tick: (w) => {
          time(w);
          let n = 0, x = 0, y = 0;
          for (const e of w.enemies) {
            if (!e.toss || e.n['tucked']) continue;
            e.n['tucked'] = 1;
            if (!doze(w, e, 2 * on.n())) continue;
            // Sleep does not start to run out until it has landed.
            e.n['bed']! += e.emerge;
            n++;
            x += e.toss.x1;
            y += e.toss.y1;
          }
          if (n) fire(w, 'eiderdown', x / n, y / n);
        },
        strung: (w, b) => {
          const e = foe(b.ent);
          if (e && asleep(w, e)) caught.add(e.id);
        },
        tally: (_w, t) => {
          if (c.matched) for (const b of t.thread.beads) if (caught.has(b.ent.id)) t.chips += c.lv;
        },
      };
    },
  },
  {
    id: 'nightcap', name: 'Nightcap', fabric: 'wool', rarity: 'plain',
    text: 'When you are hurt, everything else in the room nods off for 3 seconds.', matched: 'And all your pins come back.',
    make: (c) => {
      const hit = struck(), time = keepTime(), on = layers(c);
      return {
        roomStart: on.on,
        tick: (w) => {
          time(w);
          const p = w.player;
          if (!hit(w) || p.state === 'dead') return;
          for (const e of w.enemies) doze(w, e, 3 * on.n());
          w.emit({ e: 'darn', x: p.x, y: p.y, r: 380 });
          fire(w, 'nightcap');
          if (!c.matched) return;
          p.charges = w.stats.pins;
          w.emit({ e: 'charge', n: p.charges });
        },
      };
    },
  },
  // ------------------------------------------------------------------ slow
  {
    id: 'static-cling', name: 'Static Cling', fabric: 'wool', rarity: 'plain',
    text: 'Walk for 3 seconds and the next thing you go through brings the 2 nearest of its kind with it.', matched: 'The 4 nearest.',
    make: (c) => {
      let walked = 0, spit = 0;
      return {
        tick: (w, dt) => {
          const p = w.player;
          if (walked < 3) {
            if (p.moving && p.state === 'free') walked += dt;
            if (walked < 3) return;
            fire(w, 'static-cling');
            spit = 0;
          }
          // Charged: she crackles until she touches something.
          spit -= dt;
          if (spit > 0) return;
          spit = 1.1;
          const a = w.rng.angle();
          w.emit({ e: 'arc', x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 14, x2: p.x - Math.cos(a) * 20, y2: p.y - Math.sin(a) * 14 });
        },
        pierce: (w, q) => {
          const m = walked < 3 || q.again ? null : materialOf(q.ent), th = w.thread, at = th.beads.find((b) => b.ent === q.ent);
          if (!m || !at) return;
          const far = (e: Enemy): number => dist(e.x, e.y, q.ent.x, q.ent.y);
          const near = w.enemies.filter((e) => e !== q.ent && loose(e) && materialOf(e) === m && far(e) < 280).sort((a, b) => far(a) - far(b)).slice(0, (c.matched ? 4 : 2) * c.lv);
          if (!near.length) return;
          walked = 0;
          for (const e of near) {
            // They fly across and stick to it.
            const a = Math.atan2(e.y - q.ent.y, e.x - q.ent.x), r = q.ent.r + e.r * 0.8;
            w.emit({ e: 'arc', x: q.ent.x, y: q.ent.y, x2: e.x, y2: e.y });
            w.catch({ ent: e, how: 'snagged', k: at.k, u: at.u, hx: q.ent.x + Math.cos(a) * r, hy: q.ent.y + Math.sin(a) * r, t: w.t });
            e.toss = null;
            e.stun = Math.max(e.stun, 0.4);
            w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
          }
          fire(w, 'static-cling', q.ent.x, q.ent.y);
        },
      };
    },
  },
  {
    id: 'airing-cupboard', name: 'Airing Cupboard', fabric: 'wool', rarity: 'fine',
    text: 'Whatever has hung on your thread for 3 seconds is worth double.', matched: '2 seconds is enough.',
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
    id: 'blanket-fort', name: 'Blanket Fort', fabric: 'wool', rarity: 'fine',
    text: 'Stand inside a loop of your own thread and a hit undoes the loop instead of you.', matched: 'And whatever did it is caught.',
    make: (c) => {
      const worn = new WeakMap<Loop, number>(), on = layers(c), round = (w: World): Loop | undefined => w.thread.loops.find((l) => pointInPolygon(w.player.x, w.player.y, l.poly));
      let home = false, bell = 0;
      return {
        roomStart: on.on,
        tick: (w) => {
          const p = w.player, now = p.state === 'free' && round(w) !== undefined;
          if (now && !home && w.t > bell) {
            bell = w.t + 1;
            w.emit({ e: 'darn', x: p.x, y: p.y, r: 38 });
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
          if (!c.matched) return;
          const far = (e: Enemy): number => dist(e.x, e.y, h.x, h.y);
          const e = w.enemies.filter((q) => loose(q) && dist(q.x, q.y, p.x, p.y) < 130 + q.r).sort((a, b) => far(a) - far(b))[0];
          if (!e) return;
          w.catch({ ent: e, how: 'ringed', k: th.strokes.length - 1, u: th.drawn, hx: e.x, hy: e.y, t: w.t });
          e.stun = Math.max(e.stun, 0.6);
          w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
        },
      };
    },
  },
  // ------------------------------------------------------------------ clumsy
  {
    id: 'much-mended', name: 'Much Mended', fabric: 'wool', rarity: 'plain',
    text: 'Every stuffing knocked out of you tonight adds +0.1 multiplier to your pulls until morning.', matched: '+0.2.',
    make: (c) => {
      let hp = -1;
      return {
        tick: (w) => {
          const p = w.player;
          if (hp >= 0 && p.hp < hp && p.state !== 'dead') {
            c.mem['lost'] = (c.mem['lost'] ?? 0) + hp - p.hp;
            w.emit({ e: 'darn', x: p.x, y: p.y, r: 46 });
            fire(w, 'much-mended');
          }
          hp = p.hp;
        },
        tally: (_w, t) => void (t.mult += (c.mem['lost'] ?? 0) * (c.matched ? 0.2 : 0.1) * c.lv),
      };
    },
  },
  {
    id: 'mitten-string', name: 'Mittens on a String', fabric: 'wool', rarity: 'fine',
    text: 'A thread knocked out of your hand can still be pulled from wherever you are, for half as much again.', matched: 'Left alone, it pulls itself.',
    make: (c) => {
      let floor: Thread | null = null;
      return {
        tick: (w, dt) => {
          const f = w.fallen, p = w.player;
          // Pull was pressed this very tick; or nobody pressed anything and this is the last tick it has.
          if (!f || !f.th.beads.length || w.cleared || p.state === 'dead' || !(p.pullT === 0 || (c.matched && f.t <= dt))) return;
          w.fallen = null;
          floor = f.th;
          w.emit({ e: 'twang', x: f.x, y: f.y, r: 70 });
          fire(w, 'mitten-string', f.x, f.y);
          w.pullThread(f.th);
          floor = null;
        },
        tally: (_w, t) => void (t.thread === floor && (t.final *= 1 + 0.5 * c.lv)),
      };
    },
  },
  {
    id: 'dropped-stitch', name: 'Dropped Stitch', fabric: 'wool', rarity: 'fine',
    text: 'Pick up a thread you dropped and its pull is worth double.', matched: 'Treble.',
    make: (c) => {
      const on = layers(c);
      let held: Thread | null = null, last: Tally | null = null;
      return {
        roomStart: on.on,
        regrab: (w) => {
          held = w.thread;
          fire(w, 'dropped-stitch');
        },
        tally: (_w, t) => {
          // Once a count, or two layers would square it.
          if (t.thread !== held || t === last) return;
          last = t;
          t.final *= 1 + (c.matched ? 2 : 1) * on.n();
        },
      };
    },
  },
  {
    id: 'thermal-vest', name: 'Thermal Vest', fabric: 'wool', rarity: 'fine',
    text: 'A hit that would finish you takes your thread instead, if 3 or more things are on it.', matched: 'Even 1 will do.',
    make: (c) => {
      const on = layers(c);
      return {
        roomStart: on.on,
        hurt: (w, h) => {
          const p = w.player;
          if (h.cancel || p.hp + p.shield > h.amount || w.thread.beads.length < (c.matched ? 1 : 3 / on.n())) return;
          h.amount = 0;
          h.keepThread = false;
          w.emit({ e: 'twang', x: p.x, y: p.y, r: 110 });
          fire(w, 'thermal-vest');
        },
      };
    },
  },
  {
    id: 'duffel-coat', name: 'Duffel Coat', fabric: 'wool', rarity: 'fine',
    text: 'A hit knocks 10 buttons off you instead of 1 stuffing, and 10 more every time after that.', matched: 'Only 5 more every time.',
    make: (c) => {
      const hit = struck(), on = layers(c), price = (): number => Math.ceil((10 + (c.mem['paid'] ?? 0) * (c.matched ? 5 : 10)) / on.n());
      let owed = 0;
      return {
        roomStart: on.on,
        hurt: (w, h) => {
          if (h.cancel || h.amount <= w.player.shield || w.purse + (w.n['buttons'] ?? 0) < price()) return;
          h.amount -= 1;
          owed = price();
        },
        // Paid once the hit is known to have landed.
        tick: (w) => {
          const p = w.player, n = owed;
          owed = 0;
          if (!hit(w) || !n) return;
          c.mem['paid'] = (c.mem['paid'] ?? 0) + 1;
          w.n['buttons'] = (w.n['buttons'] ?? 0) - n;
          // A few of them only roll into a corner.
          for (let i = Math.min(8, Math.floor(n / 5)); i > 0; i--) {
            const a = w.rng.range(0, TAU), s = w.rng.range(280, 620);
            w.pickups.push({ id: w.id(), kind: 'button', x: p.x, y: p.y, px: p.x, py: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, value: 1, seed: w.rng.next(), dead: false });
          }
          w.emit({ e: 'sfx', id: 'button5', x: p.x, y: p.y, power: 1.2 });
          fire(w, 'duffel-coat');
        },
      };
    },
  },
];
