// Prototype balance probe: bots of four skill levels in a generic garden room.
import { World } from '../src/sim/world.ts';
import { Arena } from '../src/sim/arena.ts';
import { GARDEN } from '../src/content/enemies/garden.ts';
import { PROPS } from '../src/content/props.ts';
import { Bot, BOTS } from '../src/sim/bot.ts';

const defs = new Map(GARDEN.map((d) => [d.id, d]));
const room = (seed: number): World => {
  const w = new World(new Arena(['.#######.', '#########', '#########', '#########', '.#######.'], 160), seed, defs);
  w.player.y = 260;
  w.addTear({ x: -330, y: -60, ang: 0.5, eyelets: 4, strain: 45, opensAt: 0.5, brood: ['lint', 'lint', 'snippet', 'lint', 'moth'], every: 2.6, cap: 4 });
  w.addTear({ x: 330, y: -90, ang: -0.6, eyelets: 4, strain: 45, opensAt: 1.2, brood: ['lint', 'moth', 'lint', 'pincushion'], every: 3, cap: 4 });
  w.addTear({ x: 0, y: -240, ang: 0.05, eyelets: 5, strain: 70, opensAt: 9, brood: ['lint', 'thimble', 'lint', 'snippet'], every: 3.2, cap: 4 });
  w.addProp(PROPS['reel']!, 0, 20);
  w.addProp(PROPS['bigbutton']!, -180, 180);
  return w;
};

const N = Number(process.argv[2] ?? 60);
for (const sk of Object.values(BOTS)) {
  const m = { win: 0, time: 0, hp: 0, pulls: 0, beads: 0, maxT: 0, tot: 0, lunges: 0, hits: 0, snaps: 0, cuts: 0, slips: 0, snags: 0, cross: 0, dry: 0, buttons: 0, sewn: 0, kills: 0 };
  const pat: Record<string, number> = {};
  const sizes = new Array<number>(12).fill(0);
  for (let s = 0; s < N; s++) {
    const w = room(1000 + s), b = new Bot(sk, s);
    let t = 0;
    while (t < 120 * 120 && !w.cleared && w.player.state !== 'dead') {
      w.step(b.update(w));
      for (const e of w.events) {
        if (e.e === 'pull') { m.pulls++; m.beads += e.n; m.tot += e.total; m.maxT = Math.max(m.maxT, e.total); sizes[Math.min(11, e.n)]!++; for (const p of e.patterns) pat[p.id] = (pat[p.id] ?? 0) + 1; }
        else if (e.e === 'lunge') m.lunges++;
        else if (e.e === 'hurt') m.hits += e.amount;
        else if (e.e === 'snap') { if (e.cause !== 'hit') m.cuts++; else m.snaps++; }
        else if (e.e === 'dry') m.dry++;
        else if (e.e === 'slip') m.slips++;
        else if (e.e === 'snag') m.snags++;
        else if (e.e === 'crossing') m.cross++;
        else if (e.e === 'mend') m.sewn += e.sewn;
        else if (e.e === 'die') m.kills++;
      }
      w.events.length = 0;
      t++;
    }
    if (w.cleared) m.win++;
    m.time += w.t; m.hp += w.player.hp; m.buttons += w.n['buttons'] ?? 0;
  }
  const d = (x: number): string => (x / N).toFixed(1);
  console.log(`${sk.name.padEnd(8)} win ${((m.win / N) * 100).toFixed(0)}%  t ${d(m.time)}s  hits ${d(m.hits)}  hpLeft ${d(m.hp)}  pulls ${d(m.pulls)}  beads/pull ${(m.beads / Math.max(1, m.pulls)).toFixed(2)}  avgT ${(m.tot / Math.max(1, m.pulls)).toFixed(0)} maxT ${m.maxT}  lunges ${d(m.lunges)} dry ${d(m.dry)} snaps ${d(m.snaps)} cuts ${d(m.cuts)} slips ${d(m.slips)} snags ${d(m.snags)} cross ${d(m.cross)} sewn ${d(m.sewn)} kills ${d(m.kills)}`);
  console.log('         sizes', sizes.slice(1).map((x) => (x / N).toFixed(1)).join(' '), ' patterns', Object.entries(pat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${(v / m.pulls * 100).toFixed(0)}%`).join(' '));
}
