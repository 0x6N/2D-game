// The first fray: small, distinct, each one asking a different question of the needle.
import type { EnemyDef } from '../../sim/ents.ts';
import { chase, clock, facePlayer, fan, orbit, ring, rush, stop, wait, wander, frontal } from '../../sim/brain.ts';
import { angleDiff, dist } from '../../core/math.ts';
import type { World } from '../../sim/world.ts';
import { windUp } from './garden_more.ts';

/** Would she see it do it? */
const inSight = (w: World, e: { x: number; y: number }): boolean => Math.abs(e.x - w.player.x) < 460 && Math.abs(e.y - w.player.y) < 265;

/** Lint: harmless alone, bead fodder. Exists to be strung by the handful. */
export const lint: EnemyDef = {
  id: 'lint', name: 'Lint', about: 'Never comes singly. String it by the handful.', kind: 'fluff', hp: 6, r: 13, mass: 0.5, speed: 92, weight: 3, contact: 0, cost: 1, loot: 0.6,
  *brain(e, w) {
    yield* wander(e, w, w.rng.range(0.2, 0.7));
    while (true) {
      yield* chase(e, w, w.rng.range(1.2, 2.4), 40);
      // little hop of intent before pouncing
      if (w.toPlayer(e).d < 150 && w.mayStrike(e, 1)) {
        stop(e);
        e.setAnim('ready');
        const p = w.toPlayer(e), a = Math.atan2(p.y, p.x);
        if (!(yield* windUp(e, w, w.chalkLine(e.id, e.x, e.y, e.x + Math.cos(a) * 125, e.y + Math.sin(a) * 125, 24, 0.48), 0.48))) continue;
        e.setAnim('hop');
        // Being near it is nothing. Being jumped on by it is.
        yield* rush(e, w, a, 330, 125, () => void (!e.strung && dist(e.x, e.y, w.player.x, w.player.y) < e.r * 0.82 + w.player.r && w.hurt(1, e.x, e.y)));
        e.setAnim('idle');
        yield* wait(e, 0.6);
      } else yield;
    }
  },
};

/** Snippet: a pair of scissors with ambitions. Its dash cuts your thread. */
export const snippet: EnemyDef = {
  id: 'snippet', name: 'Snippet', about: 'Cuts thread, even while it is hanging on it. Pull soon.', kind: 'steel', hp: 19, r: 15, mass: 0.9, speed: 130, weight: 6, contact: 1, cost: 3, loot: 1.5,
  // Scissors do not hang quietly. After a couple of seconds it cuts itself down, and everything older than it goes too.
  onHeld: (e, w, held) => {
    e.setAnim(held > 1.5 ? 'snip' : 'open');
    if (held > 2.6) w.cutDown(e);
  },
  *brain(e, w) {
    while (true) {
      e.setAnim('walk');
      yield* orbit(e, w, w.rng.range(1.1, 2.0), 210);
      // Prefers to cut a thread if there is one, otherwise goes for you.
      if (!e.strung && (!inSight(w, e) || !w.mayStrike(e, 1.4))) continue;
      stop(e);
      e.setAnim('open');
      const st = w.thread.strokes, z = st[st.length - 1];
      let tx = w.player.x, ty = w.player.y;
      if (z && !e.strung) {
        tx = (z.x0 + z.x1) / 2;
        ty = (z.y0 + z.y1) / 2;
      }
      const ang = Math.atan2(ty - e.y, tx - e.x), L = 270;
      e.face = ang;
      if (!(yield* windUp(e, w, w.chalkLine(e.id, e.x, e.y, e.x + Math.cos(ang) * L, e.y + Math.sin(ang) * L, 22, 0.62), 0.62))) {
        yield* wait(e, 0.3);
        continue;
      }
      e.setAnim('snip');
      w.emit({ e: 'sfx', id: 'snip', x: e.x, y: e.y });
      let cut = false;
      yield* rush(e, w, ang, 780, L, () => {
        if (cut || e.strung) return;
        const nx = -Math.sin(ang) * 16, ny = Math.cos(ang) * 16;
        if (w.cutThread(e.x - nx, e.y - ny, e.x + nx, e.y + ny) || w.cutThread(e.x, e.y, e.x + e.vx * w.dt * 2, e.y + e.vy * w.dt * 2)) cut = true;
      });
      e.setAnim('rest');
      yield* wait(e, 0.75);
    }
  },
};

/** Pincushion: bristles, then bares itself. Needles bounce off the pins. */
export const pincushion: EnemyDef = {
  id: 'pincushion', name: 'Pincushion', about: 'Not while it bristles. Any other time, it is a cushion.', kind: 'fluff', hp: 28, r: 20, mass: 1.8, speed: 56, weight: 8, contact: 1, cost: 4, loot: 2,
  guard: (e) => (e.spiky ? 'hurt' : 'ok'),
  *brain(e, w) {
    e.spiky = false;
    yield* wander(e, w, w.rng.range(0.4, 1.0));
    while (true) {
      e.setAnim('walk');
      e.spiky = false;
      yield* chase(e, w, w.rng.range(1.4, 2.4), 170);
      if (!e.strung && (!inSight(w, e) || !w.mayStrike(e, 1.4))) {
        yield;
        continue;
      }
      stop(e);
      e.setAnim('swell');
      yield* wait(e, 0.55);
      e.spiky = true;
      e.setAnim('spike');
      yield* wait(e, 0.7);
      if (e.strung) {
        e.spiky = false;
        continue;
      }
      ring(w, e, 8, 175, 'pin', w.rng.angle());
      w.emit({ e: 'sfx', id: 'pins', x: e.x, y: e.y });
      e.spiky = false;
      e.setAnim('bare');
      yield* wait(e, 1.5);
    }
  },
};

/** Thimble: tin-hatted bruiser. Blocks from the front; magnificent as an anchor or a wrecking ball. */
export const thimble: EnemyDef = {
  id: 'thimble', name: 'Thimble', about: 'No needle goes in from the front. It is slow to turn round.', kind: 'steel', hp: 52, r: 22, mass: 4, speed: 62, weight: 14, contact: 1, cost: 6, loot: 3, armor: 10, thread: 'over',
  guard: (e, _w, dx, dy) => (e.guarding && frontal(e, dx, dy) ? 'block' : 'ok'),
  *brain(e, w) {
    e.guarding = true;
    while (true) {
      e.setAnim('walk');
      e.guarding = true;
      const end = clock(e) + w.rng.range(2.2, 3.4);
      while (clock(e) < end) {
        const p = w.toPlayer(e);
        // turns slowly: get behind it
        const want = Math.atan2(p.y, p.x), da = angleDiff(e.face, want);
        const turn = 2.1 * w.dt;
        e.face += Math.max(-turn, Math.min(turn, da));
        e.vx = Math.cos(e.face) * e.def.speed;
        e.vy = Math.sin(e.face) * e.def.speed;
        if (p.d < 105 && Math.abs(da) < 0.5 && w.mayStrike(e, 1)) break;
        yield;
      }
      stop(e);
      e.setAnim('raise');
      const r = 92;
      const hx = e.x + Math.cos(e.face) * 46, hy = e.y + Math.sin(e.face) * 46;
      if (!(yield* windUp(e, w, w.chalkCircle(e.id, hx, hy, r, 0.75), 0.75))) continue;
      e.setAnim('slam');
      w.emit({ e: 'strike', x: hx, y: hy, kind: 'slam', r });
      const pl = w.player;
      if (Math.hypot(pl.x - hx, pl.y - hy) < r + pl.r * 0.5) w.hurt(1, hx, hy);
      e.guarding = false;
      yield* wait(e, 1.15);
    }
  },
  onLand: (e, w, into) => {
    void into;
    w.areaDamage(e.x, e.y, 80, 10, 'impact', e.yank, 260);
    w.emit({ e: 'slam', x: e.x, y: e.y, power: 500 });
  },
};

/** Moth: flutters after lamplight, spits dust. Hard to line up, sweet to string. */
export const moth: EnemyDef = {
  id: 'moth', name: 'Clothes Moth', about: 'Flies over your lines. You must go through it yourself.', kind: 'wing', hp: 12, r: 13, mass: 0.4, speed: 118, weight: 5, contact: 0, cost: 2, loot: 1, flying: true,
  *brain(e, w) {
    const ph = w.rng.angle();
    while (true) {
      const end = clock(e) + w.rng.range(1.5, 2.6);
      e.setAnim('fly');
      while (clock(e) < end) {
        const p = w.toPlayer(e), t = clock(e);
        const k = p.d > 230 ? 1 : p.d < 150 ? -1 : 0;
        const fx = Math.cos(t * 3.1 + ph) * 0.9 + p.x * k, fy = Math.sin(t * 4.3 + ph) * 0.9 + p.y * k;
        e.vx += (fx * e.def.speed - e.vx) * Math.min(1, 6 * w.dt);
        e.vy += (fy * e.def.speed - e.vy) * Math.min(1, 6 * w.dt);
        facePlayer(e, w);
        yield;
      }
      // Not from where she cannot see it, and not all of them at once.
      if (!e.strung && (!inSight(w, e) || !w.mayStrike(e, 0.9))) continue;
      stop(e);
      e.setAnim('puff');
      yield* wait(e, 0.5);
      const p = w.toPlayer(e);
      if (!e.strung) fan(w, e, Math.atan2(p.y, p.x), 3, 0.5, 210, 'dust', 8);
      yield* wait(e, 0.35);
    }
  },
};

export const GARDEN: EnemyDef[] = [lint, snippet, pincushion, thimble, moth];
