// How hard do ordinary rooms press? Human-like bots play rooms at each depth, wearing about what a night would have given them by then.
// node tools/run.mjs tools/pressure.ts [rooms=6] [bots=newcomer,player,veteran] [depths=1,4,7,10,13,16,18]
// Try other settings without editing anything: PRESS='{"nerveEvery":5,"pace":0.01,"teethMin":5}' node tools/run.mjs tools/pressure.ts
import { BOTS, Bot } from '../src/sim/bot.ts';
import { BAND_ORDER, BIOMES, ENEMIES, PATCHES, PROP_DEFS, roomSource } from '../src/content/index.ts';
import { PRESS, buildWorld, makeRoom } from '../src/run/rooms.ts';
import { equip, type ActivePatch } from '../src/run/build.ts';
import { Rng } from '../src/core/rng.ts';
Object.assign(PRESS, JSON.parse(process.env['PRESS'] ?? '{}'));
const N = Number(process.argv[2] ?? 6), who = (process.argv[3] ?? 'newcomer,player,veteran').split(','), depths = (process.argv[4] ?? '1,4,7,10,13,16,18').split(',').map(Number);
const all = [...PATCHES.values()].filter((p) => p.rarity !== 'heirloom'), night = { buttons: 40, mended: 9, clock: 200, count: () => 2, hp: 4 };
/** Four cloths, a patch for every square so far, a third of them matched. */
const worn = (d: number, s: number): ActivePatch[] => {
  const r = new Rng(s * 91 + 7), cloths = r.shuffle(['cotton', 'denim', 'silk', 'velvet', 'wool', 'lace']).slice(0, 4), pool = r.shuffle(all.filter((p) => cloths.includes(p.fabric))), n = Math.min(pool.length, Math.round(d * 0.95));
  return pool.slice(0, n).map((def, i) => ({ square: i, def, matched: i % 5 < 2, nine: false, lv: 1, hooks: def.make({ matched: i % 5 < 2, lv: 1, mem: {}, night }) }));
};
console.log(JSON.stringify(PRESS));
for (const name of who) {
  const cells: string[] = [];
  for (const d of depths) {
    const b = Math.min(3, Math.floor(d / 4.6)), bio = BIOMES[BAND_ORDER[b]!];
    let t = 0, hits = 0, dead = 0, stuck = 0;
    for (let s = 0; s < N; s++) {
      const w = buildWorld(makeRoom(4400 + s * 29, s % 5 === 4 ? 'snarl' : 'patch', d, roomSource(bio)), ENEMIES, PROP_DEFS, bio.furnish), bot = new Bot(BOTS[name]!, s * 3 + 1);
      equip(w, worn(d, s));
      w.player.hp = w.stats.maxHp;
      let i = 0;
      while (!w.cleared && w.player.state !== 'dead' && i++ < 120 * 150) {
        w.step(bot.update(w));
        for (const e of w.events) if (e.e === 'hurt') hits += e.amount;
        w.events.length = 0;
      }
      t += w.t;
      if (w.player.state === 'dead') dead++;
      else if (!w.cleared) stuck++;
    }
    cells.push(`d${d}: ${(t / N).toFixed(0)}s ${(hits / N).toFixed(2)}${dead ? ` †${dead}` : ''}${stuck ? ` stuck${stuck}` : ''}`);
  }
  console.log(`${name.padEnd(9)} ${cells.map((c) => c.padEnd(18)).join(' ')}`);
}
