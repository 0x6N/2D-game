// Lace is about holes: how a tear is laced, how it is shut and what comes out of it; rings of thread; and things caught out of the air.
import type { PatchDef } from '../../run/types.ts';
import type { World } from '../../sim/world.ts';
import type { Enemy, Shot, Tear } from '../../sim/ents.ts';
import type { Thread } from '../../sim/thread.ts';
import { materialOf } from '../../sim/world.ts';
import { SHAPE_IDS, type ShapeId } from '../../sim/patterns.ts';
import { tearDamage } from '../../sim/cinch.ts';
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
const shotsOn = (th: Thread): number => th.beads.reduce((n, b) => n + (b.ent.etype === 'shot' ? 1 : 0), 0);
/** How far a tear flings things when it springs back. */
const REACH = 190;

export const LACE: PatchDef[] = [
  // ------------------------------------------------------------------ out of the air
  {
    // Go through them, not round them; then let them fill the air first. (BIG, living dangerously)
    id: 'openwork', name: 'Openwork', fabric: 'lace', rarity: 'plain',
    text: 'Shots you string are worth 5 more each.', matched: 'So are any still in the air when you pull.',
    make: (c) => ({
      tally: (w, t) => void (t.chips += (shotsOn(t.thread) + (c.matched ? flying(w).length : 0)) * 5 * c.lv),
      pull: (w, p, th) => {
        const air = c.matched ? flying(w) : [];
        if (!air.length && !shotsOn(th)) return;
        lit(w, 'openwork', p.ax, p.ay);
        for (const s of air) {
          w.emit({ e: 'arc', x: s.x, y: s.y, x2: p.ax, y2: p.ay });
          w.endShot(s);
        }
      },
    }),
  },
  {
    // Draw a line between you and them, and stand behind it. (COMFORT, SETS)
    id: 'net-curtain', name: 'Net Curtain', fabric: 'lace', rarity: 'plain',
    text: 'Shots that fly into your thread are caught on it.', matched: 'So is anything with wings.',
    make: (c) => {
      const hang = (w: World, e: Shot | Enemy, r: number): boolean => {
        const h = w.thread.touching(e.x, e.y, r, w.t, 0.04);
        if (!h) return false;
        w.catch({ ent: e, how: 'snagged', k: h.k, u: h.u, hx: h.x, hy: h.y, t: w.t });
        w.emit({ e: 'snag', ent: e, x: h.x, y: h.y, n: w.thread.beads.length });
        lit(w, 'net-curtain', h.x, h.y);
        return true;
      };
      return {
        tick: (w) => {
          if (w.thread.empty) return;
          for (const s of flying(w)) if (hang(w, s, s.r + 1 + 5 * c.lv)) s.vx = s.vy = 0;
          if (c.matched) for (const e of w.enemies) {
            if (!loose(e) || e.emerge > 0 || materialOf(e) !== 'wing' || (e.n['free'] ?? 0) > w.t || !hang(w, e, e.r * 0.5 + 5 * c.lv)) continue;
            e.stun = Math.max(e.stun, 0.35);
          }
        },
      };
    },
  },
  // ------------------------------------------------------------------ eyelets
  {
    // One eyelet is next to nothing. All of them is a Cross-Stitch. (LACING, BIG; matched, QUICK)
    id: 'picot', name: 'Picot Edge', fabric: 'lace', rarity: 'plain',
    text: 'Each eyelet you lace adds more multiplier than the last: +0.1, +0.2, +0.3 and so on.', matched: 'And the last one of a tear adds +1.',
    make: (c) => ({
      tally: (_w, t) => {
        const n = t.thread.laces.length;
        t.mult += 0.05 * n * (n + 1) * c.lv;
        if (c.matched) for (const z of new Set(t.thread.laces.map((l) => l.tear))) if (t.thread.lacedOf(z) >= z.eyelets.length) t.mult += c.lv;
      },
      pull: (w, p, th) => void (th.laces.length > 1 && lit(w, 'picot', p.ax, p.ay)),
    }),
  },
  {
    // Sewing brings its own things to sew. (LACING, SETS, BIG)
    id: 'hook-and-eye', name: 'Hook and Eye', fabric: 'lace', rarity: 'plain',
    text: 'Lace an eyelet and the nearest loose thing is hooked onto your thread.', matched: 'The nearest 2.',
    make: (c) => ({
      pierce: (w, p) => {
        const l = w.thread.laces[w.thread.laces.length - 1];
        if (p.ent.etype !== 'tear' || p.again || !l) return;
        for (let i = (c.matched ? 2 : 1) * c.lv; i > 0; i--) {
          const e = w.nearestEnemy(p.x, p.y, 210, (q) => !loose(q) || q.fixed);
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
    id: 'school-shoes', name: 'School Shoes', fabric: 'lace', rarity: 'fine',
    text: 'Eyelets stay laced after you pull, until the tear is shut.', matched: 'And a WHIPSTITCH needs only 3 things strung.',
    make: (c) => {
      const left = new Map<Tear, number[]>();
      return {
        tally: (_w, t) => {
          if (c.matched && t.beads >= 4 - c.lv && t.thread.sealing() && !t.patterns.some((q) => q.id === 'whipstitch')) t.patterns.push({ id: 'whipstitch', rank: 1, mult: 0 });
        },
        pull: (w, _p, th) => {
          for (const l of th.laces) {
            const on = left.get(l.tear) ?? [];
            if (on.includes(l.eyelet)) continue;
            left.set(l.tear, [...on, l.eyelet]);
            const q = l.tear.eyeletPos(l.eyelet);
            lit(w, 'school-shoes', q.x, q.y);
          }
        },
        tick: (w) => {
          const th = w.thread;
          for (const [t, on] of left) {
            if (t.dead) left.delete(t);
            if (!wide(t)) continue;
            for (const i of on) {
              t.eyelets[i] = 1;
              if (!th.empty && !th.laces.some((l) => l.tear === t && l.eyelet === i)) th.laces.push({ tear: t, eyelet: i, k: 0, u: 0 });
            }
          }
        },
      };
    },
  },
  // ------------------------------------------------------------------ rings
  {
    // Round them, not through them. (LOOPS, BIG; matched, BUTTONS)
    id: 'drawstring', name: 'Drawstring', fabric: 'lace', rarity: 'plain',
    text: 'Things you catch by closing a loop round them count double.', matched: 'And each one sewn into a tear pays 2 buttons.',
    make: (c) => ({
      tally: (w, t) => {
        if (t.ringed) for (const b of t.thread.beads) if (b.how === 'ringed') t.chips += b.ent.weight * Math.max(0, 1 + c.lv - w.stats.snagWeight);
      },
      knot: (w, k) => {
        if (!k.tally.ringed) return;
        lit(w, 'drawstring', k.ax, k.ay);
        if (c.matched && k.tear?.closes) w.dropButtons(k.ax, k.ay, k.tally.ringed * 2 * c.lv);
      },
    }),
  },
  {
    // Make yourself somewhere to stand. (LOOPS, COMFORT)
    id: 'antimacassar', name: 'Antimacassar', fabric: 'lace', rarity: 'plain',
    text: 'Catch something in a loop and it leaves a mat that nothing gets across for 4 seconds.', matched: '8 seconds.',
    make: (c) => ({
      loop: (w, l) => {
        if (l.n < 1) return;
        let x = 0, y = 0;
        const m = l.poly.length / 2;
        for (let i = 0; i < m; i++) {
          x += l.poly[i * 2]! / m;
          y += l.poly[i * 2 + 1]! / m;
        }
        w.mat(x, y, clamp(Math.sqrt(Math.abs(polygonArea(l.poly)) / Math.PI) * 1.1, 70, 130), (c.matched ? 8 : 4) * c.lv);
        lit(w, 'antimacassar', x, y);
      },
    }),
  },
  // ------------------------------------------------------------------ shutting them
  {
    // They come in pairs: wear both tears down, then shut both. (COMFORT, LACING)
    id: 'lace-cuffs', name: 'Lace Cuffs', fabric: 'lace', rarity: 'plain',
    text: 'Shut 2 tears within 5 seconds of each other and get 1 stuffing back.', matched: 'Within 8 seconds.',
    make: (c) => {
      let odd: { t: Tear; at: number } | null = null, pair: Tear | null = null;
      return {
        mend: (w, m) => {
          if (m.tear !== pair) {
            if (odd && odd.t !== m.tear && w.t - odd.at < (c.matched ? 8 : 5)) {
              pair = m.tear;
              odd = null;
            } else odd = { t: m.tear, at: w.t };
          }
          if (m.tear !== pair) return;
          w.dropStuffing(m.tear.x, m.tear.y, c.lv);
          lit(w, 'lace-cuffs', m.tear.x, m.tear.y);
        },
      };
    },
  },
  {
    // A pull too small to shut anything is still good for something. (QUICK, COMFORT)
    id: 'sofa-spring', name: 'Sofa Spring', fabric: 'lace', rarity: 'plain',
    text: 'When a tear springs back it bowls over everything loose nearby for 1.5 seconds.', matched: 'And what it took back goes into your next pull.',
    make: (c) => {
      let owed = 0;
      return {
        tally: (_w, t) => void (owed > 0 && t.beads > 0 && (t.final *= 1 + owed / Math.max(1, t.chips * t.mult * t.final))),
        pull: () => void (owed = 0),
        knot: (w, k) => {
          const z = k.tear, back = z && !z.closes && !held(z.tear) ? z.dmg - z.net : 0;
          if (!z || back < 1) return;
          if (c.matched) owed = back * c.lv;
          w.emit({ e: 'twang', x: z.tear.x, y: z.tear.y, r: REACH });
          lit(w, 'sofa-spring', z.tear.x, z.tear.y);
          for (const e of w.enemies) {
            const dx = e.x - z.tear.x, dy = e.y - z.tear.y, d = Math.hypot(dx, dy) || 1;
            if (!loose(e) || e.fixed || d > REACH + e.r) continue;
            e.kx += (dx / d) * 300;
            e.ky += (dy / d) * 300;
            e.stun = Math.max(e.stun, 1.5 * c.lv);
            w.dropChalk(e.id);
          }
        },
      };
    },
  },
  {
    // There is no such thing as too much any more. (BIG, LACING)
    id: 'laddered-tights', name: 'Laddered Tights', fabric: 'lace', rarity: 'plain',
    text: 'All that a shut tear did not need runs on into the next one.', matched: 'And can shut it.',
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
    id: 'swatch-book', name: 'Swatch Book', fabric: 'lace', rarity: 'fine',
    text: 'Every tear has a figure pinned beside it, not just one in each square.', matched: 'And takes twice the pull for it, not half as much again.',
    make: (c) => {
      const ease: Record<ShapeId, number> = { running: 3, cross: 3, zigzag: 2, snowflake: 1.2, basket: 0.6, star: 0.3 }, seen = new Set<Tear>();
      let last: ShapeId | null = null;
      return {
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
          if (t.shape && endTear(t.thread)?.swatch === t.shape.id) t.final *= (1 + (c.matched ? 1 : 0.5) * c.lv) / 1.5;
        },
      };
    },
  },
  {
    // One thread, two tears: the way there matters as much as the end of it. (LACING, BIG)
    id: 'bell-pull', name: 'Bell Pull', fabric: 'lace', rarity: 'fine',
    text: 'End on one tear, and every other tear your thread is laced through takes half of it too.', matched: 'All of it.',
    make: (c) => {
      const due = new Map<number, [Tear, number][]>();
      return {
        pull: (_w, p, th) => {
          if (!p.tear) return;
          const on = new Set(th.laces.map((l) => l.tear));
          on.delete(p.tear.tear);
          if (on.size) due.set(p.id, [...on].map((t) => [t, tearDamage(p.total, th.lacedOf(t), t.eyelets.length) * (c.matched ? 1 : 0.5) * c.lv]));
        },
        knot: (w, p) => {
          for (const [t, hit] of due.get(p.id) ?? []) {
            if (!wide(t)) continue;
            const n = held(t) ? 0 : Math.max(0, Math.round(hit) - t.spring(w.stats.bite));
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
    id: 'tea-strainer', name: 'Tea Strainer', fabric: 'lace', rarity: 'fine',
    text: 'Whatever a tear breathes out while your thread is through it is caught.', matched: 'And counts in full.',
    make: (c) => {
      const got = new Set<number>(), full = (c.matched ? 1 : 0.5) * c.lv;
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
    // Holes are holes. (COMFORT; matched, LACING)
    id: 'cat-flap', name: 'Cat Flap', fabric: 'lace', rarity: 'fine',
    text: 'Walk into a tear and you come out of another, safe for 1 second.', matched: 'And your thread is laced through both.',
    make: (c) => {
      // She has to have stepped clear of every tear since the last trip, or she would swing between two of them all night.
      let ready = true, lean = 0;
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
        tick: (w, dt) => {
          const p = w.player, holes = w.tears.filter(wide), v = Math.hypot(p.vx, p.vy);
          if (p.state !== 'free' || !holes.length) return;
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
          lit(w, 'cat-flap', q.x, q.y);
          if (c.matched) {
            lace(w, into, p.x, p.y);
            if (out !== into) lace(w, out, q.x, q.y);
          }
          ready = false;
          lean = 0;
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
    // The hardest finish there is, once a tear, all night. (GROWTH, LACING)
    id: 'bottom-drawer', name: 'Bottom Drawer', fabric: 'lace', rarity: 'fine',
    text: 'Every WHIPSTITCH adds +0.06 multiplier to your pulls until morning.', matched: '+0.1 each.',
    make: (c) => {
      let last = 0;
      return {
        knot: (w, k) => {
          if (k.forms.whipstitch === undefined || k.id === last) return;
          last = k.id;
          c.mem['put by'] = (c.mem['put by'] ?? 0) + 1;
          w.emit({ e: 'notion', x: k.ax, y: k.ay });
          lit(w, 'bottom-drawer', k.ax, k.ay);
        },
        tally: (_w, t) => void (t.mult += (c.mem['put by'] ?? 0) * (c.matched ? 0.1 : 0.06) * c.lv),
      };
    },
  },
];
