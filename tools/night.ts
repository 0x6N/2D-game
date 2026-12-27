// Plays whole nights with bots and reports how far they get, how strong they grow and how rooms pace out.
// node tools/run.mjs tools/night.ts [nights] [skills,comma] [--verbose]
import { BOTS, Bot } from '../src/sim/bot.ts';
import { BAND_ORDER, BIOMES, BOSSES, ENEMIES, PATCHES, PROP_DEFS, roomSource } from '../src/content/index.ts';
import { crossSeam, depthAt, mendSquare, newRun, patchSource, progress, seamDepth } from '../src/run/run.ts';
import { activePatches, equip, isHeirloom } from '../src/run/build.ts';
import { buildBoss, buildWorld, makeRoom } from '../src/run/rooms.ts';
import { bandOf, currentBand, previewLink, reachable, seamOpen } from '../src/run/quilt.ts';
import { Rng } from '../src/core/rng.ts';

const N = Number(process.argv[2] ?? 12), skills = (process.argv[3] ?? 'novice,average,skilled,expert').split(',');
const src = { patch: patchSource(PATCHES), memory: () => 'm', rule: () => '' };
const wild = isHeirloom(PATCHES);

for (const name of skills) {
  const sk = BOTS[name]!;
  const by: { n: number; t: number; hit: number; T: number; max: number; pulls: number; beads: number; died: number; strain: number; spool: number }[] = [];
  let far = 0, fin = 0, rooms = 0, totalT = 0, bossT = 0, bossN = 0, bossHurt = 0, bossDied = 0;
  for (let s = 0; s < N; s++) {
    const run = newRun({ seed: 9000 + s * 77, night: 1 }, src), rng = new Rng(s + 5);
    while (!run.over) {
      const opts = reachable(run);
      // Keep pace with the clock: about five squares a band, then the seam.
      const inBand = run.squares.filter((o) => o.state === 'mended' && bandOf(o.r) === currentBand(run)).length;
      if (seamOpen(run) && (inBand >= 4 || !opts.length || run.clock > (run.seams + 1) * 150)) {
        const boss = [...BOSSES.values()].find((b) => b.band === run.seams);
        if (boss) {
          const w = buildBoss(boss, seamDepth(run, run.seams), s + 1, ENEMIES);
          w.player.hp = run.hp;
          equip(w, activePatches(run, PATCHES));
          const bot = new Bot(sk, s * 7 + 1);
          let steps = 0;
          while (!w.cleared && w.player.state !== 'dead' && steps++ < 120 * 240) {
            w.step(bot.update(w));
            w.events.length = 0;
          }
          bossT += w.t;
          bossN++;
          bossHurt += run.hp - w.player.hp;
          run.hp = w.player.hp;
          if (!w.cleared) {
            bossDied++;
            run.over = 'fell';
            break;
          }
          run.hp = Math.min(6, run.hp + 2);
        }
        crossSeam(run);
        continue;
      }
      if (!opts.length) break;
      // macro policy: matched power squares first, forward progress second
      const q = opts.map((o) => ({ o, s: (o.patch ? 1 : 0) + (o.patch && previewLink(run, o, wild).matched ? 1.4 : 0) + (o.r % 3) * 0.9 + (o.type === 'snarl' ? 0.2 : 0) + (o.type === 'tea' && run.hp <= 3 ? 3 : 0) + rng.next() * 0.8 })).sort((a, b) => b.s - a.s)[0]!.o;
      const d = depthAt(run, q.r), D = Math.round(d);
      if (q.type === 'tea') {
        run.hp = Math.min(6, run.hp + 3);
        mendSquare(run, q, false);
        continue;
      }
      if (q.type === 'stall' || q.type === 'keepsake') {
        mendSquare(run, q, false);
        continue;
      }
      const biome = BIOMES[BAND_ORDER[bandOf(q.r)]!];
      const spec = makeRoom(q.seed, q.type, d, roomSource(biome));
      const w = buildWorld(spec, ENEMIES, PROP_DEFS, biome.furnish);
      w.player.hp = run.hp;
      equip(w, activePatches(run, PATCHES));
      const bot = new Bot(sk, s * 31 + D);
      const r = (by[D] ??= { n: 0, t: 0, hit: 0, T: 0, max: 0, pulls: 0, beads: 0, died: 0, strain: 0, spool: 0 });
      r.strain += spec.tears.reduce((a, t) => a + t.strain!, 0) / spec.tears.length;
      let steps = 0;
      while (!w.cleared && w.player.state !== 'dead' && steps++ < 120 * 180) {
        w.step(bot.update(w));
        for (const e of w.events) {
          if (e.e === 'pull') { r.pulls++; r.T += e.total; r.max = Math.max(r.max, e.total); r.beads += e.n; }
          else if (e.e === 'hurt') r.hit += e.amount;
        }
        w.events.length = 0;
      }
      r.n++; r.t += w.t; rooms++; totalT += w.t; r.spool += w.stats.spool;
      run.hp = w.player.hp;
      if (!w.cleared) { r.died++; run.over = 'fell'; break; }
      const four = mendSquare(run, q, w.t < spec.par).four;
      if (four) {
        for (const z of four) z.block = true;
        const z = four.find((o) => o.patch && o.level < 2);
        if (z) z.level = 2;
      }
    }
    far += progress(run);
    if (run.over === 'finished') fin++;
  }
  console.log(`\n== ${name}: finished ${fin}/${N}, average depth ${(far / N).toFixed(1)}, rooms ${rooms}, avg room ${(totalT / rooms).toFixed(0)}s, bosses ${bossN} avg ${(bossT / Math.max(1, bossN)).toFixed(0)}s hurt ${(bossHurt / Math.max(1, bossN)).toFixed(1)} died ${bossDied}`);
  console.log(' d   n  time  hits  pulls beads   avgT   maxT  strain died');
  by.forEach((r, d) => r && console.log(`${String(d).padStart(2)} ${String(r.n).padStart(3)} ${(r.t / r.n).toFixed(0).padStart(5)} ${(r.hit / r.n).toFixed(2).padStart(5)} ${(r.pulls / r.n).toFixed(1).padStart(6)} ${(r.beads / Math.max(1, r.pulls)).toFixed(1).padStart(5)} ${(r.T / Math.max(1, r.pulls)).toFixed(0).padStart(6)} ${String(r.max).padStart(6)} ${(r.strain / r.n).toFixed(0).padStart(6)} ${String(r.died).padStart(4)}`));
}
