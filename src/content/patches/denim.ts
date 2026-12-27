// Denim: what you end on, and what is heavy. Work clothes. Every patch here sends the eye round the room for the right thing
// to hit, or hit it with, or hide behind.
//
// Three ways of wearing it, and they mix:
//   the anvil     end on a reel instead of the tear: Knuckle Down, Dinner Gong, Back Pocket, Bootstraps, Belt Notches
//   the hammer    one heavy thing, over and over: Loose Button, Copper Rivets, Button Press, Bar Tack, Hammer Loop
//   the heave     hang on before you pull: Double Knee, Tray Down the Trousers, Magnetic Clasp
// "Furniture" is every prop that can be strung: reels, pots, crates, bollards, stoves.
import type { PatchDef } from '../../run/types.ts';
import { grown } from '../../run/say.ts';
import type { World } from '../../sim/world.ts';
import { DT, type Ent } from '../../sim/types.ts';
import type { Enemy, Prop, Shot, Tear } from '../../sim/ents.ts';
import type { Cinch } from '../../sim/cinch.ts';
import { type Tally, Thread } from '../../sim/thread.ts';
import type { Hooks } from '../../sim/hooks.ts';
import { materialOf } from '../../sim/world.ts';
import { clamp, dist, segDist2 } from '../../core/math.ts';
import { PROPS } from '../props.ts';

const flash = (w: World, id: string, x: number, y: number): void => w.emit({ e: 'patch', id, x, y });
const sound = (w: World, id: string, x: number, y: number, power = 1): void => w.emit({ e: 'sfx', id, x, y, power });

/** Reels, pots, stoves. Pearl pins are not bodies, and scenery is held out of reach by its `yank`. */
const furniture = (e: Ent | null | undefined): e is Prop => !!e && e.etype === 'prop' && !(e as Prop).def.pin;
const free = (e: Enemy | Prop): boolean => !e.dead && !e.strung && !e.yank && (e.etype === 'prop' ? !e.def.pin && e.weight > 0 : !e.hidden && !e.boss);

/** How far the burst reached: exactly the ring that was drawn. */
const burst = (w: World, c: Cinch): number => {
  for (let i = w.events.length - 1; i >= 0; i--) {
    const e = w.events[i]!;
    if (e.e === 'knot' && e.id === c.id) return e.r;
  }
  return w.stats.knotRadius;
};

/** A knock from outside: takes strain off a tear, and shuts it if that is enough, but is not a pull and does not count as one. */
const knock = (w: World, t: Tear, n: number): void => {
  n = Math.round(n);
  if (n < 1) return;
  if (t.warden && !t.warden.dead) return w.emit({ e: 'held', ent: t, x: t.x, y: t.y });
  if (n >= t.strain) return w.mend(t, t.tugs === 0, 0);
  t.strain -= n;
  t.flash = 1;
  w.emit({ e: 'tearHit', ent: t, amount: n, left: t.strain });
};
/** Stops a shot in mid-air for a while. It goes on as if nothing had happened, unless somebody has had it down by then. */
const hang = (w: World, s: Shot, sec: number): void => {
  const n = s.n;
  if (s.dead || s.strung || s.yank) return;
  if ((n['hung'] ?? 0) <= w.t) {
    n['hungX'] = s.vx;
    n['hungY'] = s.vy;
    s.vx = s.vy = 0;
  }
  n['hung'] = Math.max(n['hung'] ?? 0, w.t + sec);
  s.life += sec;
  w.after(sec, () => {
    if (s.dead || s.strung || s.yank || n['hung']! > w.t + 1e-6) return;
    s.vx = n['hungX']!;
    s.vy = n['hungY']!;
  });
};
/** Sums that have to wait until every other patch has had its say: first what one thing is worth by itself, then what was kept from before. */
const kept = new WeakSet<Hooks>();
const atLast = (w: World, by: string, turn: 0 | 1, tally: (w: World, t: Tally) => void): void => {
  const h: Hooks = { by, tally }, at = turn ? -1 : w.hooks.findIndex((q) => kept.has(q));
  if (turn) kept.add(h);
  if (at < 0) w.hooks.push(h);
  else w.hooks.splice(at, 0, h);
};
/** The middle of a Nine-Patch goes on twice. Its share of being worth so much more: twice a half more is double, not two and a quarter. */
const share = (more: number, worn: number): number => (1 + more * Math.max(1, worn)) ** (1 / Math.max(1, worn));
const nearestTear = (w: World, x: number, y: number): Tear | null => {
  let best: Tear | null = null, bd = Infinity;
  for (const t of w.tears) {
    if (!t.open || t.dead || t.mending) continue;
    const d = dist(t.x, t.y, x, y);
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
};

export const DENIM: PatchDef[] = [
  // ------------------------------------------------------------------ plain
  {
    // Kneel and heave. Watch the tear: when it turns gold, that is long enough. (BIG, living dangerously)
    // Weight: Bots never stand still, so every bench says 0. For anybody who dares, it is half as much again for a second in the open.
    id: 'double-knee', name: 'Double Knee', fabric: 'denim', rarity: 'plain',
    text: 'Stand still before you pull and it grows, to {half as much again|twice as much} after 1 second.', matched: 'And goes on growing, to {double|three times} after 2.',
    make: (c) => {
      let still = 0, at = -1, worn = 0;
      const most = c.matched ? 1 : 0.5, grown = (): number => Math.min(most, still / 2);
      return {
        roomStart: () => void worn++,
        tick: (w) => {
          if (at === w.ticks) return;
          at = w.ticks;
          const p = w.player, was = grown();
          // Her own seconds, not the room's: in The Prince's Tights everything else stands still as well, and one would take ten.
          still = p.state === 'free' && !p.moving && p.landT <= 0 && w.thread.beads.length > 0 ? still + DT : 0;
          if (was >= most || grown() < most) return;
          flash(w, 'double-knee', p.x, p.y);
          w.emit({ e: 'darn', x: p.x, y: p.y + 10, r: 34 });
        },
        tally: (_w, t) => void (t.final *= share(grown() * c.lv, worn)),
      };
    },
  },
  {
    // Go by way of the furniture. (SETS, BIG)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +17/+24%, +14/+21%, +6/+9%. tools/patches.ts plays in rooms without furniture.
    id: 'rivets', name: 'Copper Rivets', fabric: 'denim', rarity: 'plain',
    text: 'Reels, pots, crates and other furniture on your thread are worth {4} more each.', matched: 'And {+0.2} multiplier each.',
    make: (c) => ({
      strung: (w, b) => {
        if (!furniture(b.ent)) return;
        flash(w, 'rivets', b.ent.x, b.ent.y);
        sound(w, 'pierce_steel', b.ent.x, b.ent.y, 0.5);
      },
      tally: (_w, t) => {
        for (const b of t.thread.beads) if (furniture(b.ent)) {
          t.chips += 4 * c.lv;
          if (c.matched) t.mult += 0.2 * c.lv;
        }
      },
    }),
  },
  {
    // Ending somewhere else stops being a waste of a pull. (ANCHORS, QUICK)
    // Weight: Works on the tear and not on the sum, so it weighs 0. Look at tears a minute.
    id: 'knuckles', name: 'Knuckle Down', fabric: 'denim', rarity: 'plain',
    text: 'When a pull ends on anything but a tear, the nearest tear feels {half|all} of it anyway.', matched: 'All of it{|, twice}.',
    make: (c) => ({
      knot: (w, k) => {
        if (k.anchor.kind === 'tear') return;
        const t = nearestTear(w, k.ax, k.ay);
        // It springs back from this as it does from any other pull, or one bit of lint at a time from the far side of the room would do.
        const n = t ? (k.total - t.spring(w.stats.bite)) * (c.matched ? 1 : 0.5) * c.lv : 0;
        if (!t || n < 1) return;
        flash(w, 'knuckles', k.ax, k.ay);
        w.emit({ e: 'spill', x: k.ax, y: k.ay, x2: t.x, y2: t.y });
        knock(w, t, n);
      },
    }),
  },
  {
    // Something heavy to start with, to finish on, and to hit people with: by the Kitchen, very heavy. (ANCHORS, SETS, GROWTH)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +12/+27%, +12/+18%, +4/+17%. tools/patches.ts cannot see what it puts on the thread.
    id: 'loose-button', name: 'Loose Button', fabric: 'denim', rarity: 'plain',
    text: '{A big loose button comes|2 big loose buttons come} with you into every square, worth 1 more each time, up to 14.', matched: '{2} of them.',
    make: (c) => {
      let n = 0;
      return {
        roomStart: (w) => {
          const p = w.player, up = p.y > 0 ? -1 : 1, big = 4 + (c.mem['been'] = Math.min(10, (c.mem['been'] ?? 0) + 1));
          for (let i = 0; i < (c.matched ? 2 : 1) * c.lv; i++) {
            const q = w.freeSpot(p.x + (n % 2 ? 56 : -56), p.y + up * (62 + Math.floor(n++ / 2) * 52), 20), b = w.addProp(PROPS['bigbutton']!, q.x, q.y);
            // Off a coat to begin with, and by the end off a sofa.
            b.weight = big;
            b.wobble = 1;
            flash(w, 'loose-button', b.x, b.y);
          }
        },
      };
    },
  },
  {
    // Hammer one thing until it gives. Four goes and it is as flat as it will get. (QUICK, ANCHORS)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +4/+8%, +2/+5%, +5/+11%. Bots only end on the same thing twice by accident.
    id: 'bar-tack', name: 'Bar Tack', fabric: 'denim', rarity: 'plain',
    text: 'Keep ending on the same thing, and each pull in a row is worth another {25%}, up to {double|three times as much}.', matched: 'Another {50%}, up to {3|5} times as much.',
    make: (c) => {
      let on = 0, n = 0, seen = 0, worn = 0;
      return {
        roomStart: () => void worn++,
        tally: (_w, t) => void (n > 0 && t.thread.anchor()?.ent?.id === on && (t.final *= share(Math.min(4, n) * (c.matched ? 0.5 : 0.25) * c.lv, worn))),
        pull: (w, k, th) => {
          if (k.id === seen || th !== w.thread) return;
          seen = k.id;
          const id = k.anchor.ent?.id ?? 0;
          if (id !== on) n = 0;
          on = id;
          if (!id) return;
          if (n) {
            flash(w, 'bar-tack', k.ax, k.ay);
            w.emit({ e: 'darn', x: k.ax, y: k.ay, r: 22 + Math.min(4, n) * 14 });
          }
          n++;
        },
      };
    },
  },
  {
    // Get something to hide behind, then decide whether you can bear to throw it. (COMFORT, SETS, living dangerously)
    id: 'tray', name: 'Tray Down the Trousers', fabric: 'denim', rarity: 'plain',
    text: 'Steel or furniture on your thread takes {a hit|2 hits} for you, and is knocked off it.', matched: 'And bowls over everything near you.',
    make: (c) => {
      const dents = new Map<number, { t: number; n: number }>();
      let worn = 0;
      return {
        roomStart: () => void worn++,
        hurt: (w, h) => {
          const p = w.player, th = w.thread, hard = th.beads.filter((q) => furniture(q.ent) || materialOf(q.ent) === 'steel');
          if (h.cancel || !hard.length) return;
          h.cancel = true;
          // The least of them: nobody holds up the good tray.
          const b = hard.reduce((m, q) => (q.ent.weight < m.ent.weight ? q : m)), e = b.ent as Enemy | Prop, d = dist(h.x, h.y, p.x, p.y) || 1, ux = (h.x - p.x) / d, uy = (h.y - p.y) / d;
          flash(w, 'tray', p.x, p.y);
          sound(w, 'pierce_steel', p.x, p.y, 1.3);
          w.emit({ e: 'slam', x: p.x, y: p.y, power: 420 });
          w.emit({ e: 'arc', x: p.x, y: p.y, x2: e.x, y2: e.y });
          if (c.matched) {
            w.emit({ e: 'twang', x: p.x, y: p.y, r: 170 });
            for (const q of w.enemies) {
              const l = dist(q.x, q.y, p.x, p.y) || 1;
              if (q.dead || q.hidden || q.boss || q.strung || l > 170 + q.r) continue;
              q.stun = Math.max(q.stun, 1.5);
              w.dropChalk(q.id);
              if (q.fixed) continue;
              q.kx += ((q.x - p.x) / l) * 520;
              q.ky += ((q.y - p.y) / l) * 520;
            }
          }
          // Reinforced, or in a Nine-Patch, it is good for another one first.
          const m = dents.get(e.id), n = (m?.t === b.t ? m.n : 0) + 1;
          dents.set(e.id, { t: b.t, n });
          if (e.etype === 'prop') e.wobble = 1;
          if (n < c.lv * Math.max(1, worn)) return;
          th.beads.splice(th.beads.indexOf(b), 1);
          th.ends = th.ends.filter((q) => q.ent !== e);
          e.strung = 0;
          if (e.etype === 'enemy') {
            e.n['free'] = w.t + 1.2;
            e.stun = Math.max(e.stun, 0.8);
            e.kx += ux * 460;
            e.ky += uy * 460;
          } else if (!e.fixed) {
            e.vx = ux * 520;
            e.vy = uy * 520;
          }
        },
      };
    },
  },
  {
    // Spend a pull to have the room to yourself. (COMFORT, FIGURES, ANCHORS)
    id: 'gong', name: 'Dinner Gong', fabric: 'denim', rarity: 'plain',
    text: 'End on a reel or other furniture and the room stands still, {0.6} seconds for each thing you bring. Each rings once.', matched: 'And comes in close first.',
    make: (c) => {
      let worn = 0, seen = 0;
      // Once each. With one to keep going back to, the room stood still five sixths of the time, for as long as anybody liked.
      const rung = new WeakSet<Ent>();
      return {
        roomStart: () => void worn++,
        knot: (w, k) => {
          const n = k.still.length + k.flights.filter((f) => f.ent !== k.anchor.ent).length, s = n * 0.6 * c.lv * Math.max(1, worn);
          if (k.id === seen || !furniture(k.anchor.ent) || !n) return;
          seen = k.id;
          // One that has rung already says so, flatly, or she would wonder what she did wrong.
          if (rung.has(k.anchor.ent)) return sound(w, 'ui.no', k.ax, k.ay);
          rung.add(k.anchor.ent);
          flash(w, 'gong', k.ax, k.ay);
          sound(w, 'bell', k.ax, k.ay);
          for (const r of [130, 240, 360]) w.emit({ e: 'darn', x: k.ax, y: k.ay, r });
          for (const e of w.enemies) {
            if (e.dead || e.hidden) continue;
            const was = Math.max(0, e.stun), t = e.boss ? Math.min(1.2, s * 0.4) : s;
            e.stun = Math.max(was, t);
            // Whatever it was about to do, it will still do: the chalk waits exactly as much longer as it does.
            for (const q of w.chalks) if (q.owner === e.id) q.dur += e.stun - was;
            if (!c.matched || e.boss || e.fixed || e.strung || e.yank) continue;
            const dx = k.ax - e.x, dy = k.ay - e.y, d = Math.hypot(dx, dy) || 1, v = Math.min(1700, Math.max(0, d - 70) * 5.5);
            e.kx += (dx / d) * v;
            e.ky += (dy / d) * v;
          }
          for (const q of w.shots) hang(w, q, s);
        },
      };
    },
  },
  {
    // Start a thread where the tin things are, and steer past them, not through them. (SETS, FIGURES)
    // (On every lunge, and matched from anywhere, it was worth +33/+72% to somebody not even looking.)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +8/+18%, +7/+13%, +3/+4%. tools/patches.ts cannot see what it puts on the thread.
    id: 'magnet', name: 'Magnetic Clasp', fabric: 'denim', rarity: 'plain',
    text: 'Start a thread and the nearest {bit of steel or loose furniture jumps|2 bits of steel or loose furniture jump} into its path.', matched: 'From twice as far away.',
    make: (c) => {
      const far = c.matched ? 240 : 120;
      const begun = new WeakSet<Thread>();
      let on = false, worn = 0, at = -1, got: { e: Enemy | Prop; u: number }[] = [];
      return {
        roomStart: () => void worn++,
        tick: (w) => {
          if (at === w.ticks) return;
          at = w.ticks;
          const p = w.player;
          if (p.state !== 'lunge') {
            on = false;
            got = [];
            return;
          }
          const L = p.lungeDist, x0 = p.x - p.ldx * p.lungeGone, y0 = p.y - p.ldy * p.lungeGone;
          if (!on) {
            on = true;
            if (begun.has(w.thread) && w.thread.strokes.length > 1) return;
            begun.add(w.thread);
            const all: { e: Enemy | Prop; u: number; d: number }[] = [];
            for (const list of [w.enemies, w.props] as (Enemy | Prop)[][]) for (const e of list) {
              if (!free(e) || e.fixed || e.mass > 4.5 || (e.etype === 'enemy' && (materialOf(e) !== 'steel' || (e.def.guard?.(e, w, p.ldx, p.ldy) ?? 'ok') !== 'ok'))) continue;
              const d = Math.sqrt(segDist2(e.x, e.y, x0, y0, x0 + p.ldx * L, y0 + p.ldy * L)) - e.r;
              if (d > w.stats.pierceRadius && d < far) all.push({ e, d, u: clamp((e.x - x0) * p.ldx + (e.y - y0) * p.ldy, 30, L) });
            }
            got = all.sort((a, b) => a.d - b.d).slice(0, c.lv * Math.max(1, worn));
            for (const q of got) {
              flash(w, 'magnet', q.e.x, q.e.y);
              w.emit({ e: 'arc', x: q.e.x, y: q.e.y, x2: x0 + p.ldx * q.u, y2: y0 + p.ldy * q.u });
            }
          }
          // Straight at the needle, wherever it has got to.
          for (const q of got) {
            if (!free(q.e)) continue;
            const u = clamp(Math.max(q.u, p.lungeGone + 34), 0, L + 14), dx = x0 + p.ldx * u - q.e.x, dy = y0 + p.ldy * u - q.e.y, d = Math.hypot(dx, dy) || 1, s = Math.min(d, Math.max(17, d * 0.24));
            q.e.x += (dx / d) * s;
            q.e.y += (dy / d) * s;
          }
        },
      };
    },
  },
  // ------------------------------------------------------------------ fine
  // (The first two are in the ragbag from the first evening, so they are the two that explain themselves.)
  {
    // Squash the leavings into something worth throwing, and throw it. (BIG, SETS, ANCHORS)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +13/+22%, +14/+20%, +16/+30%. tools/patches.ts cannot see what it puts on the thread.
    id: 'button-press', name: 'Button Press', fabric: 'denim', rarity: 'fine',
    text: 'What a pull finishes off is pressed into a loose button, good for one throw and worth {half|all} of the lot.', matched: 'Worth {the whole|twice the} lot.',
    make: (c) => {
      const made = new Set<Ent>();
      let lump = 0;
      return {
        kill: (w, k) => void (!k.sewn && w.cinches.length > 0 && (k.src === 'cinch' || k.src === 'impact' || k.src === 'knot') && (lump += k.enemy.weight)),
        knot: (w, k) => {
          for (const e of [...k.flights.map((f) => f.ent), k.anchor.ent]) if (e && made.delete(e) && !e.dead) {
            // Comes apart over whatever it lands on.
            e.dead = true;
            w.emit({ e: 'slam', x: e.x, y: e.y, power: 360 });
            sound(w, 'puff', e.x, e.y);
          }
          const n = Math.round(lump * (c.matched ? 1 : 0.5) * c.lv), p = w.player, t = k.tear?.tear;
          // Too little to press stays in the press.
          if (n < 2 || w.cleared) return;
          lump = 0;
          // On her side of the tear, so that the next lunge goes through both.
          const l = dist(p.x, p.y, k.ax, k.ay) || 1, sd = t ? Math.sign((p.x - t.x) * -t.dy + (p.y - t.y) * t.dx) || 1 : 0;
          const q = w.freeSpot(k.ax + (t ? -t.dy * sd : (p.x - k.ax) / l) * 48, k.ay + (t ? t.dx * sd : (p.y - k.ay) / l) * 48, 20), b = w.addProp(PROPS['bigbutton']!, q.x, q.y);
          b.weight = n;
          b.wobble = 1;
          made.add(b);
          flash(w, 'button-press', b.x, b.y);
          w.emit({ e: 'darn', x: b.x, y: b.y, r: 40 });
          sound(w, 'pierce_button', b.x, b.y, 1.2);
        },
      };
    },
  },
  {
    // One heavy thing, one clean line, and mind nothing blunders into it. (QUICK, ANCHORS)
    // Weight: Bots never pull one thing on purpose. Played that way (one thing, the tear, pull) and matched, it keeps up with a full thread
    // as far as the Theatre, but she is hit twice as often. In the Kitchen it wants something heavy: Loose Button, Button Press, Bar Tack.
    id: 'hammer-loop', name: 'Hammer Loop', fabric: 'denim', rarity: 'fine',
    text: 'With only 1 thing on your thread, that thing gains {+14} multiplier.', matched: '{+24} instead.',
    make: (c) => {
      const more = (c.matched ? 24 : 14) * c.lv;
      return {
        // The thing itself, and not the whole sum. When it was the pull that was worth 25 times as much, so was everything else she had
        // on, and every button in her purse if the thread was gold: one lunge shut a tear in the Kitchen.
        roomStart: (w) => atLast(w, 'patch.hammer-loop', 0, (q, t) => {
          const b = t.beads === 1 ? t.thread.beads[0] : undefined;
          if (b) t.mult += (more * b.ent.weight * (b.how === 'pierced' ? q.stats.beadWeight : q.stats.snagWeight)) / Math.max(1, t.chips);
        }),
        knot: (w, k) => {
          if (k.n !== 1) return;
          flash(w, 'hammer-loop', k.ax, k.ay);
          w.emit({ e: 'slam', x: k.ax, y: k.ay, power: 620 });
        },
      };
    },
  },
  {
    // Bank two, spend three. The number leaps when the thread stops ending on the reel. (BIG, ANCHORS, dropped thread)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +8/+8%, +13/+13%, +9/+9%. tools/patches.ts does not know what was kept.
    id: 'back-pocket', name: 'Back Pocket', fabric: 'denim', rarity: 'fine',
    text: 'Up to 3 pulls that end on a reel or other furniture are kept, with {50%} interest, for the next one that does not.', matched: 'So is a thread knocked out of your hand.',
    make: (c) => {
      let seen = 0, fell: World['fallen'] = null, pocket: number[] = [];
      const sum = (): number => pocket.reduce((a, n) => a + n, 0);
      // The best 3: with room for more, one button hammered on the spot for half a minute came to sixteen tears.
      const keep = (n: number): void => void (pocket = [...pocket, n * (1 + 0.5 * c.lv)].sort((a, b) => b - a).slice(0, 3));
      return {
        // Added on at the very end, and not multiplied.
        roomStart: (w) => atLast(w, 'patch.back-pocket', 1, (q, t) => {
          if (!pocket.length || t.thread !== q.thread || !t.beads || furniture(t.thread.anchor()?.ent)) return;
          t.final *= 1 + sum() / Math.max(1, t.chips * t.mult * t.final);
        }),
        pull: (w, k, th) => {
          if (k.id === seen || th !== w.thread) return;
          seen = k.id;
          const p = w.player, by = furniture(k.anchor.ent);
          if (!by && !pocket.length) return;
          flash(w, 'back-pocket', k.ax, k.ay);
          w.emit(by ? { e: 'spill', x: k.ax, y: k.ay, x2: p.x, y2: p.y } : { e: 'spill', x: p.x, y: p.y, x2: k.ax, y2: k.ay });
          if (by) keep(k.total);
          else pocket = [];
        },
        tick: (w) => {
          const f = w.fallen;
          if (f === fell) return;
          fell = f;
          if (!f || !c.matched) return;
          keep(w.tally(f.th).total);
          flash(w, 'back-pocket', f.x, f.y);
          w.emit({ e: 'spill', x: f.x, y: f.y, x2: w.player.x, y2: w.player.y });
        },
      };
    },
  },
  {
    // Moor yourself to a reel, go round the back of everybody, and come home through the middle. (ANCHORS, FIGURES)
    // Weight: Bots never pull on a lone reel, so every bench says 0. Between two reels with a crowd in the middle it fills a thread in one go.
    id: 'bootstraps', name: 'Bootstraps', fabric: 'denim', rarity: 'fine',
    text: 'Pull with only a reel or other fixture on your thread and you fly to it, stringing everything you pass{|, from twice as far off}.', matched: 'And everything near where you land{|, twice as far round}.',
    make: (c) => {
      let worn = 0;
      const wide = (n: number): number => n * c.lv * Math.max(1, worn);
      let on: { th: Thread; x: number; y: number; to: Prop | null } | null = null;
      const sweep = (w: World, x0: number, y0: number, x1: number, y1: number, pad: number, how: 'pierced' | 'snagged'): void => {
        const th = w.thread, s = th.strokes[th.strokes.length - 1], p = w.player, face = Math.atan2(p.zy - p.y, p.zx - p.x), dx = Math.cos(face), dy = Math.sin(face);
        if (!s) return;
        for (const list of [w.enemies, w.props] as (Enemy | Prop)[][]) for (const e of list.slice()) {
          if (!free(e) || segDist2(e.x, e.y, x0, y0, x1, y1) > (e.r + pad) ** 2 || (e.etype === 'enemy' && (e.def.guard?.(e, w, dx, dy) ?? 'ok') !== 'ok')) continue;
          w.catch({ ent: e, how, k: th.strokes.length - 1, u: th.drawn, hx: e.x, hy: e.y, t: w.t });
          if (how === 'pierced') {
            s.loaded = true;
            s.hits++;
          }
          if (e.etype === 'enemy') {
            e.toss = null;
            e.stun = Math.max(e.stun, 0.4);
            e.def.onStrung?.(e, w);
          } else e.wobble = 1;
          w.emit({ e: 'pierce', ent: e, x: e.x, y: e.y, dx, dy, n: th.beads.length, again: false });
        }
      };
      return {
        roomStart: () => void worn++,
        tick: (w) => {
          const p = w.player;
          if (p.state === 'zip') {
            const th = w.thread;
            if (!on) {
              th.begin(p.x, p.y, w.t);
              on = { th, x: p.x, y: p.y, to: w.props.find((q) => q.fixed && free(q) && dist(q.x, q.y, p.zx, p.zy) < q.r + 44) ?? null };
              flash(w, 'bootstraps', p.x, p.y);
            }
            if (on.th !== th) return;
            th.extend(on.x, on.y, p.x, p.y);
            sweep(w, on.x, on.y, p.x, p.y, wide(36), 'pierced');
            on.x = p.x;
            on.y = p.y;
          } else if (on) {
            const { th, to, x, y } = on;
            on = null;
            if (p.state !== 'lunge') w.thread.drawing = false;
            if (th !== w.thread || p.state !== 'free') return;
            th.extend(x, y, p.x, p.y);
            sweep(w, x, y, p.x, p.y, wide(36), 'pierced');
            // And the thread ends where she does, whoever caught what on the way.
            if (to && !to.dead && !to.yank) {
              if (free(to)) w.catch({ ent: to, how: 'pierced', k: th.strokes.length - 1, u: th.drawn + 1, hx: to.x, hy: to.y, t: w.t });
              th.touch(to, th.drawn + 1, 0, 0);
            }
            if (c.matched) {
              w.emit({ e: 'darn', x: p.x, y: p.y, r: wide(140) });
              sweep(w, p.x, p.y, p.x, p.y, wide(140), 'snagged');
            }
            th.sort();
            th.read(w.levels);
            const s = th.shape;
            if (!s) return;
            if (p.charges < w.stats.pins) p.charges++;
            w.emit({ e: 'shape', id: s.id, x: s.x, y: s.y, r: s.r, strokes: s.strokes });
            for (const h of w.hooks) h.shape?.(w, s);
          }
        },
      };
    },
  },
  {
    // End in the thick of them, not at the edge. (QUICK, SETS, COMFORT)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +25/+41%, +22/+28%, +12/+21%. tools/patches.ts cannot see what it puts on the thread.
    id: 'turn-ups', name: 'Turn-Ups', fabric: 'denim', rarity: 'fine',
    text: 'The burst at the end of a pull strings what it reaches on your next thread, and does not hurt it{|, and it reaches further}.', matched: 'It reaches {half as far again|more than twice as far}.',
    make: (c) => ({
      stats: (s) => {
        s.knotDamage = 0;
        s.knotRadius += (c.matched ? 165 : 70) * c.lv;
      },
      knot: (w, k) => {
        if (w.cleared || k.n < 2) return;
        const r = burst(w, k), got = ([...w.enemies, ...w.props] as (Enemy | Prop)[]).filter((e) => free(e) && !(e.etype === 'enemy' && e.emerge > 0) && dist(e.x, e.y, k.ax, k.ay) < r + e.r * 0.5);
        if (!got.length) return;
        // An old end of thread, already lying there, with whatever she had in her hand tied on after it.
        const th = new Thread();
        th.begin(k.ax, k.ay, w.t);
        th.extend(k.ax, k.ay, k.ax + 1, k.ay);
        th.drawing = false;
        th.splice(w.thread, w.levels);
        w.thread = th;
        got.forEach((e, i) => {
          w.catch({ ent: e, how: 'snagged', k: 0, u: i * 0.01, hx: e.x, hy: e.y, t: w.t });
          if (e.etype === 'enemy') e.stun = Math.max(e.stun, 0.6);
          w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
        });
        flash(w, 'turn-ups', k.ax, k.ay);
      },
    }),
  },
  {
    // I-spy. Finish on one of everything before it gets light. (GROWTH, ANCHORS, BUTTONS)
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +5/+5%, +14/+14%, +18/+18%. tools/patches.ts starts with no notches, bots do not look for them.
    id: 'notches', name: 'Belt Notches', fabric: 'denim', rarity: 'fine',
    text: 'The first pull tonight to end on each kind of thing is a notch in your belt: {+0.1} multiplier until morning.', matched: 'And 5 buttons each time.',
    sofar: (m, c) => grown((m['n'] ?? 0) * 0.1 * c.lv),
    make: (c) => ({
      tally: (_w, t) => void (t.mult += (c.mem['n'] ?? 0) * 0.1 * c.lv),
      pull: (w, k) => {
        const kind = k.anchor.ent?.species;
        if (!kind || c.mem[`on ${kind}`]) return;
        c.mem[`on ${kind}`] = 1;
        c.mem['n'] = (c.mem['n'] ?? 0) + 1;
        flash(w, 'notches', k.ax, k.ay);
        w.emit({ e: 'notion', x: k.ax, y: k.ay });
        if (c.matched) w.dropButtons(k.ax, k.ay, 5);
      },
    }),
  },
];
