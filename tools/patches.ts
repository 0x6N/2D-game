// node tools/run.mjs tools/patches.ts <id,id|all|fabric> [d=6] [rooms=6]
// Weighs patches the way they are really worn: inside other builds.
//   same hands   Real pulls are recorded from bots playing without patches. Every pull is then counted again inside three
//                random builds of five other patches, with and without this one. Precise; blind to anything but the tally.
//   played       The same bots play the same rooms in the same small build, with and without it. Noisy; watch for crashes,
//                stuck rooms, and changes in hits taken (that is where comforts show).
import { Bot, BOTS } from '../src/sim/bot.ts';
import { BIOMES, ENEMIES, PATCHES, PROP_DEFS, roomSource } from '../src/content/index.ts';
import { buildWorld, makeRoom } from '../src/run/rooms.ts';
import { equip, type ActivePatch } from '../src/run/build.ts';
import type { PatchDef } from '../src/run/types.ts';
import type { Hooks } from '../src/sim/hooks.ts';
import { Rng } from '../src/core/rng.ts';
const arg = process.argv[2] ?? 'all', d = Number(process.argv[3] ?? 6), N = Number(process.argv[4] ?? 6);
const every = [...PATCHES.values()];
const list = arg === 'all' ? every : every.filter((p) => p.fabric === arg || arg.split(',').includes(p.id));
if (!list.length) throw new Error(`nothing called "${arg}"; have ${every.map((p) => p.id).join(', ')}`);
const night = { buttons: 40, mended: 10, clock: 260, count: () => 2, hp: 5 };
const make = (p: PatchDef, matched: boolean): Hooks => p.make({ matched, lv: 1, mem: {}, night });
const wear = (p: PatchDef, matched: boolean, i: number): ActivePatch => ({ square: i, def: p, matched, nine: false, lv: 1, hooks: make(p, matched) });
const build = (seed: number, not: PatchDef, n = 5): PatchDef[] => new Rng(seed).shuffle(every.filter((p) => p.id !== not.id && p.rarity !== 'heirloom')).slice(0, n);

// ---- same hands
const acc = new Map<string, { u: number; m: number; n: number }>();
const kit = list.map((p) => ({ p, a: make(p, false), b: make(p, true), builds: [1, 2, 3].map((k) => build(k * 101 + p.id.length, p).map((q, i) => make(q, i % 2 === 0))) }));
for (const sk of [BOTS['average']!, BOTS['expert']!]) for (let s = 0; s < Math.max(4, N); s++) {
  const w = buildWorld(makeRoom(4000 + s * 17, 'patch', d, roomSource(BIOMES.garden)), ENEMIES, PROP_DEFS);
  let busy = false;
  const probe: Hooks = { pull: (_w, _c, th) => {
    if (busy) return;
    busy = true;
    const keepH = w.hooks, keepS = w.stats, pins = w.player.charges;
    const count = (h: Hooks[]): number => {
      w.hooks = h;
      w.applyStats();
      th.read(w.levels);
      return Math.max(1, w.tally(th).total);
    };
    for (const q of kit) for (const bld of q.builds) {
      const base = count(bld), r = acc.get(q.p.id) ?? { u: 0, m: 0, n: 0 };
      r.u += Math.min(12, count([...bld, q.a]) / base);
      r.m += Math.min(12, count([...bld, q.b]) / base);
      r.n++;
      acc.set(q.p.id, r);
    }
    w.hooks = keepH;
    w.stats = keepS;
    w.player.charges = pins;
    busy = false;
  } };
  w.hooks = [probe];
  w.applyStats();
  const b = new Bot(sk, s);
  for (let i = 0; !w.cleared && w.player.state !== 'dead' && i < 120 * 60; i++) {
    w.step(b.update(w));
    w.events.length = 0;
  }
}

// ---- played
interface R { t: number; hurt: number; tears: number; stuck: number; big: number }
const play = (ps: ActivePatch[]): R => {
  const r: R = { t: 0, hurt: 0, tears: 0, stuck: 0, big: 0 };
  for (const sk of [BOTS['average']!, BOTS['skilled']!]) for (let s = 0; s < N; s++) {
    const w = buildWorld(makeRoom(700 + s * 13, 'patch', d, roomSource(BIOMES.garden)), ENEMIES, PROP_DEFS);
    equip(w, ps.map((a) => ({ ...a, hooks: make(a.def, a.matched) })));
    const b = new Bot(sk, s);
    let i = 0;
    while (!w.cleared && w.player.state !== 'dead' && i++ < 120 * 90) {
      w.step(b.update(w));
      for (const e of w.events) {
        if (e.e === 'hurt') r.hurt += e.amount;
        else if (e.e === 'mend') r.tears++;
        else if (e.e === 'pull') r.big = Math.max(r.big, e.total);
      }
      w.events.length = 0;
    }
    if (!w.cleared && w.player.state !== 'dead') r.stuck++;
    r.t += w.t;
  }
  return r;
};
const pc = (x: number): string => `${x >= 1 ? '+' : ''}${Math.round((x - 1) * 100)}%`.padStart(6);
const rate = (r: R): number => r.tears / (r.t / 60);
console.log('Budget (same hands): plain +6..15%, matched +14..26%; fine +12..24%, matched +25..42%; heirlooms may double. Comforts score 0 here: judge them by hits.');
for (const p of list) {
  const a = acc.get(p.id)!, u = a.u / a.n, m = a.m / a.n;
  let line = `${p.id.padEnd(20)} ${p.fabric.padEnd(7)} ${p.rarity.padEnd(8)} same hands ${pc(u)} matched ${pc(m)}`;
  const top = p.rarity === 'heirloom' ? 2.4 : p.rarity === 'fine' ? 1.5 : 1.32;
  if (m > top) line += '  <-- too strong';
  else if (m < u - 0.01) line += '  <-- matched is worse';
  if (N > 0) try {
    const bld = build(77, p, 4).map((q, i) => wear(q, i % 2 === 0, i)), base = play(bld), on = play([...bld, wear(p, true, 9)]);
    line += ` | played matched: tears/min ${pc(rate(on) / rate(base))} hits ${on.hurt} (without ${base.hurt})${on.stuck > base.stuck ? `  <-- STUCK in ${on.stuck}` : ''} best ${on.big}`;
  } catch (e) {
    line += ` | CRASH ${(e as Error).message}`;
  }
  console.log(line);
}
