// node tools/run.mjs tools/duel.ts <enemyId> [count=4] [d=4] - bots against one kind of creature (with a little lint for company).
import { World } from '../src/sim/world.ts';
import { Arena } from '../src/sim/arena.ts';
import { Bot, BOTS } from '../src/sim/bot.ts';
import { ENEMIES } from '../src/content/index.ts';
import { hpAt } from '../src/run/rooms.ts';
const id = process.argv[2]!, count = Number(process.argv[3] ?? 4), d = Number(process.argv[4] ?? 4), N = 14;
if (!ENEMIES.has(id)) throw new Error(`no creature "${id}"; have ${[...ENEMIES.keys()].join(', ')}`);
for (const sk of Object.values(BOTS)) {
  let t = 0, hurt = 0, dead = 0, beads = 0, pulls = 0, defl = 0, lost = 0, stuck = 0;
  for (let s = 0; s < N; s++) {
    const w = new World(new Arena(['#######', '#######', '#######', '#######', '#######'], 160), 50 + s, ENEMIES);
    w.autoClear = false;
    w.hpScale = hpAt(d);
    w.player.y = w.player.py = 280;
    for (let i = 0; i < count; i++) w.spawn(id, w.rng.spread(380), -w.rng.range(40, 300), { emerge: 0.4 });
    if (id !== 'lint') for (let i = 0; i < 4; i++) w.spawn('lint', w.rng.spread(380), -w.rng.range(40, 300), { emerge: 0.4 });
    const b = new Bot(sk, s);
    let i = 0;
    while (w.enemies.some((e) => !e.dead) && w.player.state !== 'dead' && i++ < 120 * 90) {
      w.step(b.update(w));
      for (const e of w.events) {
        if (e.e === 'hurt') hurt += e.amount;
        else if (e.e === 'pull') { pulls++; beads += e.n; }
        else if (e.e === 'deflect') defl++;
        else if (e.e === 'snap') lost += e.lost;
        if (e.e === 'hurt' && (!Number.isFinite(e.x) || !Number.isFinite(e.y))) throw new Error('NaN position');
      }
      for (const e of w.enemies) if (!Number.isFinite(e.x + e.y + e.vx + e.vy)) throw new Error(`NaN in ${e.def.id}`);
      w.events.length = 0;
    }
    if (w.player.state === 'dead') dead++;
    else if (w.enemies.length) stuck++;
    t += w.t;
  }
  const f = (x: number): string => (x / N).toFixed(1);
  console.log(`${sk.name.padEnd(8)} time ${f(t)}s  hurt ${f(hurt)}  died ${dead}/${N}  stuck ${stuck}  pulls ${f(pulls)}  beads/pull ${(beads / Math.max(1, pulls)).toFixed(1)}  bounced ${f(defl)}  beads lost ${f(lost)}`);
}
