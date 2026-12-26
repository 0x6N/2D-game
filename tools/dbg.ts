import { World } from '../src/sim/world.ts';
import { Arena } from '../src/sim/arena.ts';
import { GARDEN } from '../src/content/enemies/garden.ts';
import { Bot, BOTS } from '../src/sim/bot.ts';
const defs = new Map(GARDEN.map((d) => [d.id, d]));
const w = new World(new Arena(['.#######.', '#########', '#########', '#########', '.#######.'], 160), 1003, defs);
w.player.y = 260;
w.addTear({ x: -330, y: -60, ang: 0.5, eyelets: 4, opensAt: 0.5, brood: ['lint', 'lint', 'snippet', 'lint', 'moth'], every: 2.6, cap: 4 });
w.addTear({ x: 330, y: -90, ang: -0.6, eyelets: 4, opensAt: 1.2, brood: ['lint', 'moth', 'lint', 'pincushion'], every: 3, cap: 4 });
const b = new Bot(BOTS['skilled']!, 3);
let n = 0;
for (let t = 0; t < 120 * 40 && n < 60 && !w.cleared; t++) {
  w.step(b.update(w));
  for (const e of w.events) if (['pierce', 'pull', 'snap', 'lunge', 'mend', 'die', 'hurt', 'stitch', 'crossing', 'loop', 'snag', 'slip', 'tearHit'].includes(e.e)) {
    n++;
    const x = e as unknown as Record<string, unknown>;
    console.log(w.t.toFixed(2), e.e, e.e === 'pierce' ? `${(x['ent'] as { species: string }).species}#${(x['ent'] as { id: number }).id} n=${x['n']} again=${x['again']}` : e.e === 'pull' ? `n=${x['n']} T=${x['total']} ${JSON.stringify(x['patterns'])}` : e.e === 'die' ? (x['ent'] as { species: string }).species + ' ' + x['src'] + ' sewn ' + x['sewn'] : '', `| str ${w.thread.strokes.length} T${w.thread.tally?.total ?? 0} tears ${w.tears.map((q) => q.eyelets.join('') + '/' + q.strain).join(' ')} ch${w.player.charges} e${w.enemies.length} @${w.player.x.toFixed(0)},${w.player.y.toFixed(0)}`);
  }
  w.events.length = 0;
}
