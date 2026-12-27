// node tools/run.mjs tools/patches.ts <id,id|all> [d=5] - each patch alone, unmatched and matched, against no patch at all.
// Same rooms, same bot, same seeds. Reports change in average tally, room time and hits; flags crashes and outliers.
import { Bot, BOTS } from '../src/sim/bot.ts';
import { BIOMES, ENEMIES, PATCHES, PROP_DEFS, roomSource } from '../src/content/index.ts';
import { buildWorld, makeRoom } from '../src/run/rooms.ts';
import { equip } from '../src/run/build.ts';
import type { PatchDef } from '../src/run/types.ts';
const arg = process.argv[2] ?? 'all', d = Number(process.argv[3] ?? 5), N = Number(process.argv[4] ?? 10);
const list = arg === 'all' ? [...PATCHES.values()] : arg.split(',').map((i) => { const p = PATCHES.get(i); if (!p) throw new Error(`no patch ${i}`); return p; });
interface R { T: number; t: number; hurt: number; pulls: number; spm: number }
const play = (p: PatchDef | null, matched: boolean): R => {
  const r: R = { T: 0, t: 0, hurt: 0, pulls: 0, spm: 0 };
  let strain = 0;
  for (const sk of [BOTS['average']!, BOTS['skilled']!])
    for (let s = 0; s < N; s++) {
      const spec = makeRoom(700 + s * 13, 'patch', d, roomSource(BIOMES.garden));
      const w = buildWorld(spec, ENEMIES, PROP_DEFS);
      const mem: Record<string, number> = {};
      const hooks = p ? [{ square: 0, def: p, matched, nine: false, lv: 1, hooks: p.make({ matched, lv: 1, mem, night: { buttons: 40, mended: d, clock: 200, count: () => 2, hp: 5 } }) }] : [];
      w.player.hp = 5;
      equip(w, hooks);
      const b = new Bot(sk, s);
      let i = 0;
      while (!w.cleared && w.player.state !== 'dead' && i++ < 120 * 100) {
        w.step(b.update(w));
        for (const e of w.events) {
          if (e.e === 'pull') { r.T += Math.min(e.total, 1e6); r.pulls++; }
          else if (e.e === 'hurt') r.hurt += e.amount;
          else if (e.e === 'mend') strain++;
        }
        w.events.length = 0;
      }
      r.t += w.t;
    }
  r.spm = strain / (r.t / 60);
  return r;
};
const base = play(null, false);
const avg = (r: R): number => r.T / Math.max(1, r.pulls);
console.log(`baseline  tally ${avg(base).toFixed(0)}  tears/min ${base.spm.toFixed(1)}  hits ${base.hurt}`);
const pc = (a: number, b: number): string => `${a >= b ? '+' : ''}${(((a - b) / b) * 100).toFixed(0)}%`.padStart(6);
for (const p of list) {
  try {
    const u = play(p, false), m = play(p, true);
    const flag = avg(m) > avg(base) * 2.6 ? '  <-- very strong' : avg(m) < avg(base) * 1.02 && m.spm < base.spm * 1.03 && m.hurt >= base.hurt ? '  <-- does nothing the bots can use' : '';
    console.log(`${p.id.padEnd(18)} ${p.fabric.padEnd(7)} ${p.rarity.padEnd(8)} tally ${pc(avg(u), avg(base))} matched ${pc(avg(m), avg(base))} | tears/min ${pc(u.spm, base.spm)} ${pc(m.spm, base.spm)} | hits ${u.hurt} ${m.hurt}${flag}`);
  } catch (e) {
    console.log(`${p.id.padEnd(18)} CRASH ${(e as Error).message}`);
  }
}
