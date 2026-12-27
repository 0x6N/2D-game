// The first square anybody ever mends. Nothing in it is in a hurry. One idea at a time: go through things,
// pull, finish on the rip, and then a small real fight to try it on.
import { World } from '../sim/world.ts';
import { Arena } from '../sim/arena.ts';
import type { Enemy, EnemyDef } from '../sim/ents.ts';
import { TAU } from '../core/math.ts';

export const lessonWorld = (defs: Map<string, EnemyDef>, seed = 3): World => {
  const w = new World(new Arena(['.#####.', '#######', '#######', '#######', '.#####.'], 160), seed, defs), p = w.player;
  w.autoClear = false;
  w.tearTotal = 2;
  w.nerve = 0;
  p.x = p.px = -300;
  p.y = p.py = 70;
  p.aim = 0;
  /** Fast asleep: they only sway. */
  const asleep = (x: number, y: number, id = 'lint'): Enemy => {
    const e = w.spawn(id, x, y, { emerge: 0.5 });
    e.stun = 1e9;
    e.poor = true;
    return e;
  };
  const loose = (): number => w.enemies.filter((e) => !e.dead).length;
  w.script = (function* () {
    const pause = function* (s: number): Generator<void, void, void> {
      for (const end = w.t + s; w.t < end; ) yield;
    };
    yield* pause(0.7);
    // Four in a line, an easy lunge or two away. If they are spent without a proper pull, four more turn up.
    let pulled = false;
    w.hooks.push({ pull: (_w, c) => void (c.n >= 2 && (pulled = true)) });
    const lines = [[-150, 60, 56, 0], [60, -90, 0, 56], [-60, 150, 56, -10]] as const;
    for (let k = 0; !pulled; k++) {
      const [x, y, dx, dy] = lines[k % lines.length]!;
      for (let i = 0; i < 4; i++) asleep(x + dx * i, y + dy * i);
      while (!pulled && loose() > 1) yield;
      yield* pause(0.6);
    }
    while (w.cinches.length) yield;
    for (const e of w.enemies) w.kill(e, 'mend');
    yield* pause(1.1);
    // A rip with a small number on it, and enough to beat it with lying all round.
    const t = w.addTear({ x: 150, y: -20, ang: 1.45, eyelets: 3, strain: 34, opensAt: 0.3 });
    t.spawnT = Infinity;
    yield* pause(0.9);
    while (!t.dead) {
      if (loose() < 2) {
        const a0 = w.rng.angle();
        for (let i = 0; i < 5; i++) {
          const a = a0 + (i / 5) * TAU, q = w.freeSpot(-60 + Math.cos(a) * 118, 0 + Math.sin(a) * 118, 18);
          asleep(q.x, q.y);
        }
        yield* pause(0.8);
      }
      yield;
    }
    yield* pause(1.3);
    // And one that means it, a little.
    w.nerve = 1;
    const u = w.addTear({ x: -170, y: -120, ang: 0.35, eyelets: 3, strain: 88, opensAt: 0.4, burst: ['lint', 'lint', 'lint', 'moth', 'lint'], brood: ['lint', 'lint', 'moth', 'lint'], every: 5, cap: 7, gust: 4, first: 5 });
    while (!u.dead) yield;
    w.clear();
  })();
  return w;
};
