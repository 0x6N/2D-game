// The heirlooms: twelve things that this house and this street have never been able to throw away. Each one changes a rule.
// They count as every cloth, so almost any neighbour matches them: write the matched clause as part of the thing, not as a treat.
//
// Where each one comes from, in the words the player may have read. Change both or neither.
//   prince-tights     theatre.tights    'Stand still,' said Nell, to Prince Charming, who was being darned.
//   second-prize      harbour.regatta   Regatta, under-twelves: second, to a boy with a moustache.
//   usherettes-torch  theatre.ices      Linnet did the ices, forty pence a tub, and told you how it ended. The torch went with the job.
//   fifth-fitting     reel.plum         Mr. Ormerod's dressing-gown. It fitted the first time. (btn.ormerod counts to five.)
//   fifty-four-loops  btn.bride         A wedding dress. Fifty-four of them down the back, with loops.
//   nells-pinny       garden.pins       Pins off the workroom floor, a penny a dozen. (She has a mouthful of them in btn.porter.)
//   exit-pursued      theatre.bear      By a bear, except the night Linnet was the bear, and caught him.
//   left-on-the-line  btn.frozen        Linnet's blue cardigan, forgotten on the line, frozen solid with its arms out.
//   landing-curtain   reel.hem          Four inches too long, so Nell took it up. Pocket is the four inches. It asks after her.
//   home-sweet-ho     garden.sampler    It says HOME SWEET HO, and Nell had it framed.
//   nine-feet         theatre.scarf     Nell never waited up. She was knitting. (kitchen.parcel is where it went.)
//   coat-came-back    btn.sevenforsix   Posted to Linnet. Returned: 'not known at this address'.
import type { PatchCtx, PatchDef } from '../../run/types.ts';
import type { Enemy, Tear } from '../../sim/ents.ts';
import type { World } from '../../sim/world.ts';
import { type Bead, type Lace, type Loop, Thread } from '../../sim/thread.ts';
import { DT, type Brain, type Ent } from '../../sim/types.ts';
import { MATERIALS, SHAPE_IDS, type ShapeId, newStroke, readSet, strokeLength } from '../../sim/patterns.ts';
import { dist, len, pointInPolygon, segT } from '../../core/math.ts';

// ------------------------------------------------------------------ shared

/** Lets the square on the map, and anybody listening, know that it has just done something. */
const fires = (w: World, id: string, x: number, y: number): void => w.emit({ e: 'patch', id, x, y });
const small = (e: Enemy): boolean => !e.tough && e.def.cost < 3;
const free = (e: Enemy): boolean => !e.dead && !e.hidden && !e.strung && !e.yank;
/** How firmly the matched clause holds. Where a sentence has no number in it to double, reinforcing it makes the clause hold by itself. */
const bold = (c: PatchCtx): number => (c.matched ? c.lv : c.lv - 1);
/** In the middle of a Nine-Patch the same hooks go on twice. What cannot simply happen twice asks how many extra layers there are. */
const layers = (): { on: () => void; more: () => number } => {
  let k = 0;
  return { on: () => void k++, more: () => Math.max(0, k - 1) };
};
/** What brings something caught without the needle, which counts for half, up to double. Reinforced, double that. */
const double = (e: Ent, lv: number): number => e.weight * (2 * lv - 0.5);

/** A small creature that has seen a bear. It does what it always did, but turns tail whenever that would bring it any nearer. */
const FEAR = 190;
function* spooked(e: Enemy, w: World, inner: Brain, turned: () => void): Brain {
  let vx = 0, vy = 0, face = e.face, calm = true;
  while (true) {
    e.vx = vx;
    e.vy = vy;
    e.face = face;
    if (inner.next().done) inner = e.def.brain(e, w);
    vx = e.vx;
    vy = e.vy;
    face = e.face;
    const p = w.toPlayer(e), v = len(vx, vy), k = v / 40;
    // Only its walk is turned round. Once it has made up its mind to jump, it jumps.
    if (p.d < FEAR && v < e.def.speed * 1.4 && k > 0.2) {
      if (calm) turned();
      calm = false;
      const s = Math.max(e.def.speed * 1.15, 110) * Math.min(1, k);
      e.vx = -p.x * s;
      e.vy = -p.y * s;
      e.face = Math.atan2(e.vy, e.vx);
    }
    yield;
  }
}

export const HEIRLOOM: PatchDef[] = [
  // Everything runs at a tenth of the pace while she stands there, and is let go again the instant she moves. It only holds its breath
  // when there is something in the room to be still for, so waiting for the next tear to open takes no longer than it ever did.
  // (FIGURES, because there is time to draw one; COMFORT.)
  {
    id: 'prince-tights', name: 'The Prince\'s Tights', fabric: 'silk', rarity: 'heirloom',
    text: 'While you stand still, so does everything else{|, and your pins come back}.', matched: 'And your pins come back while you do{|, twice as fast}.',
    make: (c) => {
      let held = 0;
      const posing = (w: World): boolean => {
        const p = w.player;
        return p.state === 'free' && !p.moving && p.landT <= 0 && p.sinceLunge >= 0.16 && p.hurtT >= 0.4 && !w.cinches.length && !w.cleared && (w.enemies.some((e) => free(e) && e.emerge <= 0) || w.shots.some((s) => !s.strung));
      };
      return {
        tick: (w) => {
          const p = w.player;
          if (!posing(w)) {
            held = 0;
            return;
          }
          if (held % 66 === 0) w.emit({ e: 'sfx', id: 'clock', x: p.x, y: p.y, power: 2 });
          if (held++ === 0) fires(w, 'prince-tights', p.x, p.y);
          w.slowmo(0.1 / c.lv, DT * 1.2);
          if (p.charges < w.stats.pins) p.regen += ((DT - w.dt) / w.stats.pinRegen) * bold(c);
        },
        // A pull made standing still would otherwise be over before anybody saw it: hers goes first, and in its own time.
        pull: (w, k) => {
          if (!held) return;
          held = 0;
          w.slow = 1;
          w.slowT = 0;
          if (k.heft > 0.5 || (k.tear?.closes && k.n >= 3)) w.slowmo(0.48 - k.heft * 0.16, 0.1 + k.heft * 0.17, false);
        },
      };
    },
  },
  // A rosette is for wearing. Draw one good figure early and every pull after it is that much better, however plain. (FIGURES, QUICK)
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +26/+29%, +17/+21%, +15/+17%. tools/patches.ts never has a rosette on.
    id: 'second-prize', name: 'Second Prize', fabric: 'cotton', rarity: 'heirloom',
    text: 'The best figure you sew in a square counts again{|, and again,} on every pull you make there afterwards.', matched: 'And you wear it into the next one.',
    make: (c) => {
      let worn: { id: ShapeId; mult: number } | null = null, shown = 0;
      return {
        roomStart: () => {
          if (c.matched && c.mem['mult']) worn = { id: SHAPE_IDS[c.mem['fig']!]!, mult: c.mem['mult'] };
          c.mem['mult'] = 0;
        },
        tally: (_w, t) => void (worn && t.beads > 0 && (t.mult += worn.mult * c.lv)),
        pull: (w, k, th) => {
          const p = w.player, s = k.tally.shape;
          if (shown === k.id) return;
          shown = k.id;
          if (worn) w.emit({ e: 'shape', id: worn.id, x: k.ax, y: k.ay + 40, r: 46, strokes: [] });
          if (!s || th !== w.thread) return;
          if (s.mult > (c.mem['mult'] ?? 0)) {
            c.mem['mult'] = s.mult;
            c.mem['fig'] = SHAPE_IDS.indexOf(s.id);
          }
          if (worn && worn.mult >= s.mult) return;
          worn = { id: s.id, mult: s.mult };
          fires(w, 'second-prize', p.x, p.y);
          w.emit({ e: 'darn', x: p.x, y: p.y, r: 52 });
          w.emit({ e: 'sfx', id: 'notion', x: p.x, y: p.y, power: 0.8 });
        },
      };
    },
  },
  // The end comes first: light up the tear, then go and fetch whatever you want to throw at it. (ANCHORS, LACING, BIG)
  {
    id: 'usherettes-torch', name: 'The Usherette\'s Torch', fabric: 'velvet', rarity: 'heirloom',
    text: 'Once your thread has been through a tear it ends there, whatever you go through afterwards{|, and that is worth 3 more each}.', matched: 'Things strung after that are worth {3} more each.',
    make: (c) => {
      /** For each thread: the tear it last went through, the newest eyelet on it, and since when. */
      const lit = new WeakMap<Thread, { tear: Tear; at: Lace; t: number }>();
      /** Turns the end of the thread back to the tear. Once the eyelet has slipped off the far end, the light is out. */
      const point = (th: Thread): void => {
        const l = lit.get(th), q = l && !l.tear.dead && !l.tear.mending ? [...th.laces].reverse().find((z) => z.tear === l.tear) : undefined;
        if (!q || th.ends.some((e) => e.ent.etype === 'tear')) return;
        const o = q.tear.eyeletPos(q.eyelet);
        th.ends.push({ ent: q.tear, k: q.k, u: q.u, ox: o.x - q.tear.x, oy: o.y - q.tear.y });
      };
      return {
        tick: (w) => {
          const th = w.thread, at = th.laces[th.laces.length - 1], l = lit.get(th);
          if (l && !th.laces.some((q) => q.tear === l.tear)) return void lit.delete(th);
          if (!at || at === l?.at) return;
          const tear = at.tear;
          // Tied back on to a thread she had dropped, it has been lit since the lunge that did it.
          lit.set(th, { tear, at, t: l?.t ?? Math.min(w.t, th.born[at.k]! + 0.16) });
          if (l?.tear === tear) return;
          fires(w, 'usherettes-torch', tear.x, tear.y);
          w.emit({ e: 'darn', x: tear.x, y: tear.y, r: tear.len * 0.6 });
        },
        pierce: (w, k) => {
          const l = lit.get(w.thread);
          if (l && k.again && k.ent.etype === 'tear') l.tear = k.ent as Tear;
          else if (k.ent.etype !== 'tear') point(w.thread);
        },
        regrab: (w) => point(w.thread),
        tally: (_w, t) => {
          const l = lit.get(t.thread);
          if (l && t.thread.laces.some((q) => q.tear === l.tear)) for (const b of t.thread.beads) if (b.t > l.t && b.ent.etype !== 'shot') t.chips += 3 * bold(c);
        },
      };
    },
  },
  // He had it fitted five times. What is left after the fourth is one stitch, and the number on the tear says so. (QUICK, ANCHORS)
  {
    id: 'fifth-fitting', name: 'The Fifth Fitting', fabric: 'velvet', rarity: 'heirloom',
    text: 'The {5th|4th} pull of 3 or more things to end on a tear shuts it, however feeble.', matched: 'The {4th|3rd}.',
    make: (c) => {
      const seen = new Map<number, number>();
      return { knot: (w, k) => {
        const t = k.tear?.tear;
        // 3 or more: with one bit of lint at a time it shut any tear in the house in three seconds, and there was no need to sew.
        if (!t || t.dead || k.tear!.closes || k.n < 3) return;
        const n = (seen.get(t.id) ?? 0) + 1;
        seen.set(t.id, n);
        w.emit({ e: 'crossing', x: t.x, y: t.y, n: n * 2 });
        if (n < (c.matched ? 4 : 5) - c.lv) return;
        t.strain = t.maxStrain = 1;
        t.flash = 1;
        fires(w, 'fifth-fitting', t.x, t.y);
        w.emit({ e: 'twang', x: t.x, y: t.y, r: 70 });
      } };
    },
  },
  // Instead of going across a tear at every eyelet, go once round the lot. (LOOPS, LACING)
  {
    id: 'fifty-four-loops', name: 'Fifty-Four Loops', fabric: 'lace', rarity: 'heirloom',
    text: 'Close a loop round a tear and it is laced all the way along, and your thread ends on it{|, and a quarter of its strain comes off}.', matched: 'And {a quarter|half} of its strain comes off.',
    make: (c) => {
      const done = new Map<Tear, { th: Thread; l: Loop }>();
      return { loop: (w, l) => {
        const th = w.thread, k = th.strokes.length - 1, u = th.drawn;
        for (const t of w.tears) {
          const was = done.get(t);
          if (!t.open || t.dead || t.mending || (was?.th === th && was.l !== l) || !pointInPolygon(t.x, t.y, l.poly)) continue;
          done.set(t, { th, l });
          let i = 0;
          for (let j = 0; j < t.eyelets.length; j++) {
            if (t.eyelets[j] !== 0) continue;
            t.eyelets[j] = 1;
            th.laces.push({ tear: t, eyelet: j, k, u });
            const q = t.eyeletPos(j), have = j + 1;
            w.after(0.04 * i++, () => w.emit({ e: 'stitch', x: q.x, y: q.y, tear: t, have, need: t.eyelets.length }));
          }
          th.touch(t, u, 0, 0);
          fires(w, 'fifty-four-loops', t.x, t.y);
          const off = t.warden === null || t.warden.dead ? Math.min(t.strain - 1, Math.ceil(t.maxStrain * 0.25 * bold(c))) : 0;
          if (off < 1) continue;
          t.strain -= off;
          t.flash = 1;
          w.emit({ e: 'tearHit', ent: t, amount: off, left: t.strain });
        }
      } };
    },
  },
  // What it costs you now is thread: lunge about too freely and the far end slips off with your catch. (QUICK, FIGURES)
  {
    id: 'nells-pinny', name: 'Nell\'s Pinny', fabric: 'cotton', rarity: 'heirloom',
    text: 'Lunge as often as you like: you never run out of pins{|, and each lunge on your thread adds +0.2 multiplier}.', matched: 'And each lunge on your thread adds {+0.2} multiplier.',
    make: (c) => {
      /** What there would be on her wrist without it. */
      let left = 0, at = -1;
      return {
        roomStart: (w) => void (left = w.stats.pins),
        stats: (s) => void (s.whiff = Math.min(s.whiff, s.landing)),
        tally: (_w, t) => void (t.beads > 0 && (t.mult += t.thread.strokes.length * 0.2 * bold(c))),
        lunge: (w) => {
          if (at === w.ticks) return;
          at = w.ticks;
          if (left >= 1) return void left--;
          // It only makes a point of the ones she could not have had.
          fires(w, 'nells-pinny', w.player.x, w.player.y);
          w.emit({ e: 'darn', x: w.player.x, y: w.player.y, r: 40 });
        },
        lungeEnd: (w) => void (w.player.refunded && (left = Math.min(w.stats.pins, left + 1))),
        tick: (w, dt) => {
          const p = w.player;
          if (p.state !== 'lunge') left = Math.min(w.stats.pins, left + dt / w.stats.pinRegen);
          p.charges = Math.max(p.charges, w.stats.pins);
        },
      };
    },
  },
  // For one night only, she is the bear. The thing to do is lay a line and drive them on to it. (LOOPS, COMFORT)
  {
    id: 'exit-pursued', name: 'Exit, Pursued', fabric: 'velvet', rarity: 'heirloom',
    text: 'Small creatures run away from you instead of at you{|, and count double if they run into your thread}.', matched: 'Chased into your thread, they count {double|four times over}.',
    make: (c) => {
      let said = -9;
      return {
        // One that was driven on to the line, and is worth more for it.
        strung: (w, b) => {
          if (!bold(c) || b.how === 'pierced' || b.ent.etype !== 'enemy' || !small(b.ent as Enemy)) return;
          w.emit({ e: 'darn', x: b.ent.x, y: b.ent.y, r: b.ent.r + 14 });
          fires(w, 'exit-pursued', b.ent.x, b.ent.y);
        },
        tally: (_w, t) => {
          if (bold(c)) for (const b of t.thread.beads) if (b.how !== 'pierced' && b.ent.etype === 'enemy' && small(b.ent as Enemy)) t.chips += double(b.ent, bold(c));
        },
        tick: (w) => {
          for (const e of w.enemies) {
            if (e.n['spooked'] || !e.brain || !small(e)) continue;
            e.n['spooked'] = 1;
            // The first of a crowd to turn tail speaks for the rest.
            e.brain = spooked(e, w, e.brain, () => {
              if (w.t - said < 3) return;
              said = w.t;
              fires(w, 'exit-pursued', e.x, e.y);
            });
          }
        },
      };
    },
  },
  // Nothing is over the first time. The whole crowd is left lying round the knot with its arms out, waiting to be gone through again.
  // (BIG, SETS)
  {
    id: 'left-on-the-line', name: 'Left Out on the Line', fabric: 'denim', rarity: 'heirloom',
    text: 'What a pull would finish off freezes stiff instead, {once|twice} each, and can be strung again.', matched: 'Frozen things are worth half as much again.',
    make: (c) => {
      const deep = layers();
      return {
        roomStart: deep.on,
        damage: (w, d) => {
          const e = d.ent as unknown as Enemy, stiff = e.n['stiff'] ?? 0, blow = d.pierce || e.armor <= 0 ? d.amount : Math.max(1, d.amount - e.armor);
          if ((d.src !== 'cinch' && d.src !== 'impact' && d.src !== 'knot') || e.tough || stiff >= c.lv + deep.more() || Math.round(blow) < Math.max(1, e.hp)) return;
          e.n['stiff'] = stiff + 1;
          if (c.matched) {
            // Whatever has been fattened up puts its fat back on top of anything it is told, so tell it that much less.
            const to = e.weight * 1.5;
            e.weight = to;
            e.weight = to * 2 - e.weight;
          }
          d.amount = 0;
          e.hp = 1;
          e.armor = 0;
          e.guarding = e.spiky = false;
          e.invuln = 0.6;
          e.stun = Math.max(e.stun, 5);
          e.chill = Math.max(e.chill, 5);
          w.emit({ e: 'shatter', x: e.x, y: e.y, r: e.r + 14 });
          fires(w, 'left-on-the-line', e.x, e.y);
        },
        // Frost on them until they thaw.
        tick: (w) => {
          for (const e of w.enemies) if (e.n['stiff'] && e.chill > 0 && !e.yank) e.flash = Math.max(e.flash, 0.08);
        },
      };
    },
  },
  // She was four inches of it once, and there is plenty more where she came from. So come out of the last one in any state you like.
  // (COMFORT, and anything that likes you to be short of stuffing.)
  {
    id: 'landing-curtain', name: 'The Landing Curtain', fabric: 'silk', rarity: 'heirloom',
    text: 'However you left the last square, you start the next one with at least {4|5} stuffing.', matched: 'At least {5|6}.',
    make: (c) => {
      const deep = layers();
      let done = false;
      return { roomStart: deep.on, tick: (w) => {
        if (done) return;
        done = true;
        const p = w.player, n = Math.min(w.stats.maxHp, (c.matched ? 5 : 4) + c.lv - 1 + deep.more()) - p.hp;
        if (n <= 0 || p.state === 'dead') return;
        w.heal(n);
        fires(w, 'landing-curtain', p.x, p.y);
        w.emit({ e: 'darn', x: p.x, y: p.y, r: 58 });
      } };
    },
  },
  // (SETS, BIG)
  {
    id: 'home-sweet-ho', name: 'Home Sweet Ho', fabric: 'lace', rarity: 'heirloom',
    text: 'Any 3 of fluff, steel, wing and button make a Sampler{|, and sets count double}.', matched: 'And sets of either kind count {double|three times over}.',
    make: (c) => ({
      tally: (w, t) => {
        // Count it as if the last thing it needs were there, in the space where Linnet ran out of room.
        const short = MATERIALS.filter((m) => t.kinds[m] === 0), s = short.length === 1 ? readSet({ ...t.kinds, [short[0]!]: 1 }, w.levels) : null, old = t.set;
        if (s && s.mult > (old?.mult ?? 0)) {
          t.mult += s.mult - (old?.mult ?? 0);
          t.set = s;
          if (old) t.patterns.splice(t.patterns.indexOf(old), 1);
          t.patterns.unshift(s);
        }
        if (t.set) t.mult += t.set.mult * bold(c);
      },
      pull: (w, k) => {
        const { set, kinds } = k.tally;
        if (set && (bold(c) > 0 || (set.id === 'sampler' && MATERIALS.some((m) => kinds[m] === 0)))) fires(w, 'home-sweet-ho', k.ax, k.ay);
      },
    }),
  },
  // A thread of its own that follows her about. What touches it is towed along behind like tins after a wedding, and belongs to whatever
  // she is sewing at the time. They end up in a row, so the thing to do is turn round. Scissors and the like cut themselves free of it.
  // (BIG, COMFORT)
  {
    // Weight at depth 3, 9 and 16 (tools/builds.ts): +20/+30%, +39/+61%, +8/+13%. tools/patches.ts cannot see what it puts on the thread.
    id: 'nine-feet', name: 'Nine Feet of Scarf', fabric: 'wool', rarity: 'heirloom',
    text: 'It trails behind you wherever you go{|, twice as long}, and whatever touches it is strung.', matched: 'And counts {double|four times over}.',
    make: (c) => {
      const scarf = new Thread(), ghost = { th: scarf, t: Infinity, kind: 'scarf' }, on = new WeakMap<Bead, number>(), long = 9 * 66 * c.lv;
      /** The way she came, newest first: x, y, x, y... */
      const way: number[] = [];
      let tow: { e: Enemy; s: number }[] = [], at = -1;
      scarf.strokes = [newStroke(0, 0), newStroke(0, 0), newStroke(0, 0)];
      scarf.born = [-9, -9, -9];
      const leg = (i: number): number => dist(way[i]!, way[i + 1]!, way[i + 2]!, way[i + 3]!);
      /** So many paces back along it. */
      const back = (s: number): [number, number] => {
        let i = 0;
        for (; i + 3 < way.length; i += 2) {
          const l = leg(i), u = s / (l || 1);
          if (u <= 1) return [way[i]! + (way[i + 2]! - way[i]!) * u, way[i + 1]! + (way[i + 3]! - way[i + 1]!) * u];
          s -= l;
        }
        return [way[i]!, way[i + 1]!];
      };
      const wind = (w: World, e: Enemy, s: number): void => {
        tow.push({ e, s: Math.max(24, s) });
        e.strung = 1;
        fires(w, 'nine-feet', e.x, e.y);
      };
      /** Where along it this point touches, or -1. The last few paces are still round her neck, and protect nobody. */
      const touch = (x: number, y: number, r: number): number => {
        for (let i = 0, s = 0; i + 3 < way.length; s += leg(i), i += 2) {
          const u = segT(x, y, way[i]!, way[i + 1]!, way[i + 2]!, way[i + 3]!), d = s + leg(i) * u;
          if (d > 24 && dist(x, y, way[i]! + (way[i + 2]! - way[i]!) * u, way[i + 1]! + (way[i + 3]! - way[i + 1]!) * u) < r) return d;
        }
        return -1;
      };
      /** Three strands side by side, which is as near as thread gets to knitting. */
      const lay = (): void => scarf.strokes.forEach((s, j) => {
        const pts: number[] = [];
        for (let i = 0; i < way.length; i += 2) {
          const a = Math.max(0, i - 2), b = Math.min(way.length - 2, i + 2), dx = way[b]! - way[a]!, dy = way[b + 1]! - way[a + 1]!, l = len(dx, dy) || 1, o = (j - 1) * 4.4;
          pts.push(way[i]! - (dy / l) * o, way[i + 1]! + (dx / l) * o);
        }
        [s.x0, s.y0] = [pts[0]!, pts[1]!];
        [s.x1, s.y1] = [pts[pts.length - 2]!, pts[pts.length - 1]!];
        s.mid = pts.slice(2, -2);
      });
      return {
        tick: (w) => {
          const p = w.player, th = w.thread, k = th.strokes.length - 1;
          if (at === w.ticks) return;
          at = w.ticks;
          if (w.cleared || p.state === 'dead') {
            w.ghosts = w.ghosts.filter((g) => g !== ghost);
            return;
          }
          if (!w.ghosts.includes(ghost)) w.ghosts.push(ghost);
          if (way.length < 4 || dist(p.x, p.y, way[2]!, way[3]!) > 15) way.unshift(p.x, p.y);
          way[0] = p.x;
          way[1] = p.y;
          for (let i = 0, d = 0; i + 3 < way.length; i += 2) if ((d += leg(i)) > long) way.length = i + 4;
          lay();
          // A scarf is a good deal wider than a thread, so it reaches further than the engine thinks. What the engine did catch on it is
          // wound in with the rest, except for whatever is nailed down, or has blades: those are let go, and left alone for a bit.
          for (const b of scarf.beads) {
            const e = b.ent as Enemy;
            if (e.dead || e.yank) continue;
            if (!e.fixed && !e.def.onHeld) {
              wind(w, e, b.u);
              continue;
            }
            e.strung = 0;
            e.n['free'] = w.t + 1.5;
          }
          scarf.beads = [];
          for (const e of w.enemies) {
            if (!free(e) || e.boss || e.fixed || e.emerge > 0 || e.def.onHeld || (e.n['free'] ?? 0) > w.t) continue;
            const s = touch(e.x, e.y, e.r * 0.7 + 11);
            if (s < 0) continue;
            e.stun = Math.max(e.stun, 0.4);
            w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length + tow.length + 1 });
            wind(w, e, s);
          }
          tow = tow.filter((q) => !q.e.dead && !q.e.yank);
          for (const { e, s } of tow) {
            const [x, y] = back(s);
            if (k < 0) {
              e.x += (x - e.x) * 0.2;
              e.y += (y - e.y) * 0.2;
              continue;
            }
            const b: Bead = { ent: e, how: 'snagged', k, u: 1e5 + s, hx: x, hy: y, t: w.t, side: true };
            on.set(b, s);
            w.catch(b);
          }
          if (k < 0) return;
          tow = [];
          for (const b of th.beads) {
            const s = on.get(b);
            if (s === undefined) continue;
            b.k = k;
            [b.hx, b.hy] = back(s);
          }
        },
        tally: (_w, t) => {
          if (c.matched) for (const b of t.thread.beads) if (on.has(b)) t.chips += double(b.ent, c.lv);
        },
      };
    },
  },
  // Addressed to her, and nothing in the house can stop it arriving. (DROPPED THREAD, COMFORT)
  {
    id: 'coat-came-back', name: 'The Coat Came Back', fabric: 'denim', rarity: 'heirloom',
    text: 'A thread knocked out of your hand comes after you{|, twice as fast}, stringing whatever it meets on the way.', matched: '{Once|Twice} a square, it brings the stuffing back too.',
    make: (c) => {
      let on: World['fallen'] = null, tail = newStroke(0, 0), owed = c.lv - 1, paid = -1;
      return {
        roomStart: () => void owed++,
        tick: (w) => {
          const f = w.fallen, p = w.player;
          if (!f) {
            on = null;
            return;
          }
          const th = f.th, gone = f.dur - f.t;
          if (f !== on) {
            // The loose end gets a length of its own to come after her on; it is wound in again when it arrives.
            on = f;
            tail = newStroke(f.x, f.y);
            th.strokes.push(tail);
            th.born.push(w.t);
          }
          if (gone < 0.3 || p.state === 'dead') return;
          f.t = Math.max(f.t, 0.4);
          const k = th.strokes.length - 1, d = dist(p.x, p.y, f.x, f.y) || 1, s = Math.min(d, (260 + gone * 520) * c.lv * w.dt);
          f.x += ((p.x - f.x) / d) * s;
          f.y += ((p.y - f.y) / d) * s;
          tail.x1 = f.x;
          tail.y1 = f.y;
          for (const e of w.enemies) {
            if (!free(e) || e.boss || e.emerge > 0 || dist(e.x, e.y, f.x, f.y) > e.r + 30) continue;
            th.beads.push({ ent: e, how: 'snagged', k, u: strokeLength(tail), hx: e.x, hy: e.y, t: w.t });
            e.strung = 1;
            e.stun = Math.max(e.stun, 0.6);
            w.emit({ e: 'snag', ent: e, x: e.x, y: e.y, n: th.beads.length });
          }
          // Exactly as near as the hand that is about to close on it: a little less, and it was usually taken before this had its say.
          if (dist(p.x, p.y, f.x, f.y) > 42) return;
          // Wound in: what it met hangs from the last real stroke, so nothing slips off the far end to make room.
          const z = th.strokes[k - 1];
          if (z) for (const b of th.beads) if (b.k === k) {
            b.k = k - 1;
            b.u += strokeLength(z) + 1;
          }
          th.strokes.pop();
          th.born.pop();
          on = null;
          fires(w, 'coat-came-back', p.x, p.y);
          if (!c.matched || owed <= 0 || paid === w.ticks || p.hp >= w.stats.maxHp) return;
          owed--;
          paid = w.ticks;
          w.heal(1);
        },
      };
    },
  },
];
