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
// Counterfactual scoring: play once without patches, and at every real pull ask what each patch would have made of the same hand.
const ratio = new Map<string, { u: number; m: number; n: number }>();
{
  const inst = list.map((p) => ({ p, h: [false, true].map((matched) => p.make({ matched, lv: 1, mem: {}, night: { buttons: 40, mended: d, clock: 200, count: () => 2, hp: 5 } })) }));
  for (const sk of [BOTS['average']!, BOTS['skilled']!, BOTS['expert']!])
    for (let s = 0; s < 22; s++) {
      const w = buildWorld(makeRoom(4000 + s * 17, 'patch', d, roomSource(BIOMES.garden)), ENEMIES, PROP_DEFS);
      w.player.hp = 5;
      let busy = false;
      const probe = { pull: (_w: unknown, c: { total: number }, th: import('../src/sim/thread.ts').Thread) => {
        if (busy) return;
        busy = true;
        const keepH = w.hooks, keepS = w.stats, pins = w.player.charges;
        for (const q of inst) {
          const r = ratio.get(q.p.id) ?? { u: 0, m: 0, n: 0 };
          try {
            const [a, b] = q.h.map((hk) => {
              w.hooks = [hk];
              w.applyStats();
              return w.tally(th).total / Math.max(1, c.total);
            });
            r.u += Math.min(20, a!);
            r.m += Math.min(20, b!);
            r.n++;
          } catch { /* reported by the play test below */ }
          ratio.set(q.p.id, r);
        }
        w.hooks = keepH;
        w.stats = keepS;
        w.player.charges = pins;
        busy = false;
      } };
      w.hooks = [probe as never];
      w.applyStats();
      const b = new Bot(sk, s);
      let i = 0;
      while (!w.cleared && w.player.state !== 'dead' && i++ < 120 * 80) {
        w.step(b.update(w));
        w.events.length = 0;
      }
    }
}
const base = play(null, false);
const avg = (r: R): number => r.T / Math.max(1, r.pulls);
console.log(`baseline  tally ${avg(base).toFixed(0)}  tears/min ${base.spm.toFixed(1)}  hits ${base.hurt}`);
const pc = (a: number, b: number): string => `${a >= b ? '+' : ''}${(((a - b) / b) * 100).toFixed(0)}%`.padStart(6);
for (const p of list) {
  try {
    const u = play(p, false), m = play(p, true);
    const r = ratio.get(p.id) ?? { u: 1, m: 1, n: 1 }, ru = r.u / Math.max(1, r.n), rm = r.m / Math.max(1, r.n);
    const flag = rm > 2.4 ? '  <-- very strong' : '';
    console.log(`${p.id.padEnd(18)} ${p.fabric.padEnd(7)} ${p.rarity.padEnd(8)} same hands: ${pc(ru, 1)} matched ${pc(rm, 1)} | played: tears/min ${pc(u.spm, base.spm)} ${pc(m.spm, base.spm)} hits ${u.hurt} ${m.hurt} (base ${base.hurt})${flag}`);
  } catch (e) {
    console.log(`${p.id.padEnd(18)} CRASH ${(e as Error).message}`);
  }
}
