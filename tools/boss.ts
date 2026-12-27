// node tools/run.mjs tools/boss.ts <bossId> [d] [n] [patches] - headless boss fights at every skill level. LEAN=1 or 2 for the other ways of saying it.
import { Bot, BOTS } from '../src/sim/bot.ts';
import { makeWorld } from '../src/dev/harness.ts';
const id = process.argv[2]!, d = Number(process.argv[3] ?? 5), N = Number(process.argv[4] ?? 16), patches = process.argv[5] ?? '';
for (const sk of Object.values(BOTS)) {
  let win = 0, t = 0, hurt = 0, left = 0, pulls = 0, T = 0, big = 0, n = 0;
  const by: Record<string, number> = {};
  for (let s = 0; s < N; s++) {
    const w = makeWorld({ kind: 'boss', id, seed: 100 + s, skill: '', d, needle: 'sharp', thread: 'cotton', patches, zoom: 1, mended: 0, hp: 0, lean: Number(process.env['LEAN'] ?? 0) } as Parameters<typeof makeWorld>[0]), b = new Bot(sk, s);
    let i = 0;
    while (!w.cleared && w.player.state !== 'dead' && i++ < 120 * 240) {
      w.step(b.update(w));
      for (const e of w.events) {
        if (e.e === 'hurt') { hurt += e.amount; const near = w.enemies.slice().sort((p, q) => Math.hypot(p.x - e.x, p.y - e.y) - Math.hypot(q.x - e.x, q.y - e.y))[0]; by[near?.def.id ?? '?'] = (by[near?.def.id ?? '?'] ?? 0) + 1; }
        else if (e.e === 'pull') { pulls++; T += e.total; big = Math.max(big, e.total); }
      }
      w.events.length = 0;
    }
    n++;
    if (w.cleared) { win++; t += w.t; left += w.player.hp; }
  }
  console.log(`${sk.name.padEnd(8)} win ${Math.round((win / n) * 100)}%  time ${(t / Math.max(1, win)).toFixed(0)}s  hurt ${(hurt / n).toFixed(1)}  hpLeft ${(left / Math.max(1, win)).toFixed(1)}  pulls ${(pulls / n).toFixed(0)}  avgT ${(T / Math.max(1, pulls)).toFixed(0)}  max ${big}  hurt near ${JSON.stringify(by)}`);
}
