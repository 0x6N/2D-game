// Plays whole nights with bots, map and all, and says how far they get, what stops them and how rooms pace out.
// node tools/run.mjs tools/night.ts [nights=8] [skills=novice,average,skilled] [first seed=0] [loose threads=0]
// Run several copies with different first seeds to use more cores; each prints its own totals.
import { DT } from '../src/sim/types.ts';
import { BOTS, Bot } from '../src/sim/bot.ts';
import { BAND_ORDER, BIOMES, BOSSES, ENEMIES, PATCHES, PROP_DEFS, RULES, roomSource } from '../src/content/index.ts';
import { MERCY, STALL, stallPrice, mercy, crossSeam, depthAt, mendSquare, newRun, patchSource, seamDepth } from '../src/run/run.ts';
import { activePatches, equip, isHeirloom } from '../src/run/build.ts';
import { PAR, PRESS, STRAIN, buildBoss, buildWorld, makeRoom } from '../src/run/rooms.ts';
import { NIGHT, SEAM_COST, nightOf, bandOf, currentBand, previewLink, reachable, seamOpen } from '../src/run/quilt.ts';
import { BINDINGS, bindingById } from '../src/content/bindings.ts';
import { looseHooks, loosen, raised, unmannerly } from '../src/run/loose.ts';
import { letterOf } from '../src/content/letters.ts';
import { NEEDLES } from '../src/content/needles.ts';
import { threadById } from '../src/content/threads.ts';
import { NOTIONS, notionById } from '../src/content/notions.ts';
import { FABRICS, type RunState } from '../src/run/types.ts';
import type { World } from '../src/sim/world.ts';
import type { Hooks } from '../src/sim/hooks.ts';
import { Rng } from '../src/core/rng.ts';

const N = Number(process.argv[2] ?? 8), skills = (process.argv[3] ?? 'novice,average,skilled').split(','), S0 = Number(process.argv[4] ?? 0), loose = Number(process.argv[5] ?? 0);
// Try other settings without editing anything: MERCY='{"seam":1}' PRESS='{"breath":100}' STRAIN='{"grow":1.17}' node tools/run.mjs tools/night.ts ...
Object.assign(PRESS, JSON.parse(process.env['PRESS'] ?? '{}'));
Object.assign(STRAIN, JSON.parse(process.env['STRAIN'] ?? '{}'));
Object.assign(MERCY, JSON.parse(process.env['MERCY'] ?? '{}'));
Object.assign(PAR, JSON.parse(process.env['PAR'] ?? '{}'));
const ruleOf = (rng: Rng, band: number, type: string): string => {
  const pool = [...RULES.values()].filter((r) => r.bands.includes(band));
  return (type !== 'patch' && type !== 'snarl') || !pool.length || !rng.chance(type === 'snarl' ? 0.35 : 0.2) ? '' : rng.weighted(pool, (r) => r.weight).id;
};
const src = { patch: patchSource(PATCHES), memory: () => 'm', rule: ruleOf };
const wild = isHeirloom(PATCHES);
const kit = (run: RunState): Hooks[] => [NEEDLES.find((n) => n.id === run.needle)?.hooks ?? {}, threadById(run.thread).hooks(), ...run.bindings.map((b) => bindingById(b)?.hooks?.() ?? {}), looseHooks(run)];

interface Tot { n: number; t: number; hit: number; died: number; stuck: number; pulls: number; sum: number; max: number; strain: number }
const zero = (): Tot => ({ n: 0, t: 0, hit: 0, died: 0, stuck: 0, pulls: 0, sum: 0, max: 0, strain: 0 });

for (const name of skills) {
  const sk = BOTS[name]!, rooms = [0, 1, 2, 3].map(zero), bosses = [0, 1, 2, 3].map(zero), ends: Record<string, number> = {}, killers: Record<string, number> = {}, ruled: Record<string, Tot> = {};
  let seams = 0, mended = 0, clock = 0, real = 0, quick = 0, fought = 0;
  const home: number[] = [];
  const reach = [0, 0, 0, 0, 0];

  /** One fight to its end. Returns the thing that did the damage last. */
  const fight = (w: World, run: RunState, seed: number, tot: Tot, limit: number): string => {
    w.player.hp = Math.min(run.hp, w.stats.maxHp);
    w.purse = run.buttons;
    w.notion = () => {
      const d = run.notions[0] ? notionById(run.notions[0]) : undefined;
      if (!d) return false;
      run.notions.shift();
      d.use(w);
      return true;
    };
    loosen(w, run.looseThreads, w.boss !== null);
    const bot = new Bot(sk, seed);
    let by = '', i = 0;
    while (!w.cleared && w.player.state !== 'dead' && i++ < 120 * limit) {
      const inp = bot.update(w);
      // A notion is for when things are going badly.
      if (run.notions.length && w.player.hp <= 2 && i % 240 === 0) inp.notion = true;
      w.step(inp);
      // Seconds as they pass for somebody sitting there, with every freeze and slow moment in them: that is what quick work goes by.
      w.n['real'] = (w.n['real'] ?? 0) + DT;
      for (const e of w.events) {
        if (e.e === 'pull') {
          tot.pulls++;
          tot.sum += e.total;
          tot.max = Math.max(tot.max, e.total);
        } else if (e.e === 'hurt') {
          tot.hit += e.amount;
          let bd = 1e9;
          for (const f of w.enemies) {
            const d = Math.hypot(f.x - e.x, f.y - e.y) - (f.boss ? 120 : 0);
            if (d < bd) {
              bd = d;
              by = f.def.id;
            }
          }
        }
      }
      w.events.length = 0;
    }
    tot.n++;
    tot.t += w.t;
    real += w.t;
    run.buttons += w.n['buttons'] ?? 0;
    run.hp = Math.max(0, w.player.hp);
    if (w.player.state === 'dead') {
      tot.died++;
      run.over = 'fell';
      killers[by] = (killers[by] ?? 0) + 1;
    } else if (!w.cleared) {
      tot.stuck++;
      run.over = 'fell';
      killers['(ran out of time)'] = (killers['(ran out of time)'] ?? 0) + 1;
    }
    return by;
  };

  for (let s = S0; s < S0 + N; s++) {
    const run = newRun({ seed: 9000 + s * 77, night: 1, looseThreads: loose, ...(process.env['PACK'] ? { pack: FABRICS[s % FABRICS.length] } : {}), ...(process.env['LETTER'] ? { letter: Number(process.env['LETTER']) } : {}) }, src), rng = new Rng(s + 5);
    letterOf(run)?.quilt?.(run, null, src);
    let guard = 0;
    while (!run.over && guard++ < 80) {
      const b = currentBand(run), opts = reachable(run), inBand = run.squares.filter((o) => o.state === 'mended' && bandOf(o.r) === b);
      // Spend the night evenly: what is left, less the seams still to cross, over the bands still to do.
      const spare = nightOf(run) - run.clock - SEAM_COST * (4 - run.seams), want = Math.max(3, Math.min(6, Math.floor(spare / (4 - run.seams) / 25)));
      if (seamOpen(run) && (inBand.length >= want || !opts.length)) {
        const boss = [...BOSSES.values()].find((q) => q.band === run.seams);
        reach[run.seams]!++;
        if (boss) {
          const w = buildBoss(boss, seamDepth(run, run.seams) + raised(run.looseThreads), s + 1, ENEMIES, process.env['LEAN'] ? Number(process.env['LEAN']) : new Rng(s * 31 + run.seams).int(0, boss.leans?.length ?? 0));
          w.maxHpBase = run.hpMax;
          equip(w, activePatches(run, PATCHES), kit(run));
          fight(w, run, s * 7 + 1, bosses[run.seams]!, 300);
          if (run.over) break;
          const c = rng.pick(BINDINGS.filter((q) => !run.bindings.includes(q.id) && (q.fits?.(run) ?? true)));
          run.bindings.push(c.id);
          c.take?.(run);
        }
        crossSeam(run);
        run.hp = Math.min(run.hpMax, run.hp + mercy(run).seam);
        continue;
      }
      if (!opts.length) break;
      const top = Math.max(-1, ...inBand.map((q) => q.r % 3)), climb = want - inBand.length <= 2 - top;
      const q = opts.filter((o) => bandOf(o.r) === b || run.hp <= 2).map((o) => ({ o, s: (o.patch ? 1 : 0) + (o.patch && previewLink(run, o, wild).matched ? 1.4 : 0) + (climb && o.r % 3 > top ? 5 : 0) + (o.type === 'snarl' ? 0.2 : 0) + (o.type === 'tea' ? (run.hp <= 3 ? 4 : -1) : 0) + (o.type === 'stall' ? (run.buttons > 40 ? 0.8 : -0.6) : 0) + rng.next() * 0.8 })).sort((x, y) => y.s - x.s)[0]?.o ?? opts[0]!;
      if (q.type === 'tea' || q.type === 'stall' || q.type === 'keepsake' || q.type === 'onepull') {
        if (q.type === 'tea') run.hp = Math.min(run.hpMax, run.hp + mercy(run).tea);
        else if (q.type === 'stall') {
          const heal = stallPrice(STALL.mushroom, bandOf(q.r)), n = rng.pick(NOTIONS), cost = stallPrice(n.price * STALL.notion, bandOf(q.r));
          if (run.buttons >= heal && run.hp < run.hpMax) (run.buttons -= heal), (run.hp = Math.min(run.hpMax, run.hp + mercy(run).mushroom));
          if (run.buttons >= cost && run.notions.length < 2) (run.buttons -= cost), run.notions.push(n.id);
        }
        const four = mendSquare(run, q, q.type === 'onepull').four;
        if (four) four.forEach((z) => (z.block = true));
        continue;
      }
      const biome = BIOMES[BAND_ORDER[bandOf(q.r)]!], rule = RULES.get(q.rule), spec = makeRoom(q.seed, q.type, depthAt(run, q.r), roomSource(biome), q.rule), w = (unmannerly(spec, run.looseThreads), buildWorld(spec, ENEMIES, PROP_DEFS, biome.furnish));
      if (rule) {
        w.pay = rule.pay ?? 1;
        rule.start?.(w, spec);
        if (rule.tick) w.hooks.push({ tick: rule.tick });
      }
      letterOf(run)?.room?.(w, spec);
      w.maxHpBase = run.hpMax;
      equip(w, activePatches(run, PATCHES), kit(run));
      const tot = rooms[bandOf(q.r)]!, was = { ...tot };
      tot.strain += spec.tears.reduce((a, t) => a + t.strain!, 0) / spec.tears.length;
      fight(w, run, s * 31 + q.c + q.r * 5, tot, 200);
      if (rule) {
        const r = (ruled[rule.id] ??= zero());
        r.n++;
        r.t += tot.t - was.t;
        r.hit += tot.hit - was.hit;
        r.died += tot.died - was.died;
        r.stuck += tot.stuck - was.stuck;
      }
      if (run.over) break;
      if (q.type === 'snarl' && run.notions.length < 2) run.notions.push(rng.pick(NOTIONS).id);
      if ((w.n['real'] ?? 0) < spec.par) quick++;
      fought++;
      const four = mendSquare(run, q, (w.n['real'] ?? 0) < spec.par).four;
      if (four) {
        for (const z of four) z.block = true;
        const z = four.find((o) => o.patch && o.level < 2);
        if (z) z.level = 2;
      }
    }
    ends[run.over || 'stuck'] = (ends[run.over || 'stuck'] ?? 0) + 1;
    if (run.over === 'finished') reach[4]!++;
    seams += run.seams;
    mended += run.stats.mended;
    clock += run.clock;
    home.push(Math.round(run.buttons));
  }
  const row = (n: string, r: Tot): string => `  ${n.padEnd(22)} ${String(r.n).padStart(3)}  time ${(r.t / Math.max(1, r.n)).toFixed(0).padStart(4)}s  hits ${(r.hit / Math.max(1, r.n)).toFixed(2)}  died ${String(r.died).padStart(2)}  stuck ${r.stuck}  pulls ${(r.pulls / Math.max(1, r.n)).toFixed(1).padStart(5)}  avg ${(r.sum / Math.max(1, r.pulls)).toFixed(0).padStart(6)}  best ${String(r.max).padStart(7)}${r.strain ? `  strain ${(r.strain / r.n).toFixed(0)}` : ''}`;
  console.log(`\n== ${name}: ${JSON.stringify(ends)} of ${N}; seams ${(seams / N).toFixed(1)}, squares ${(mended / N).toFixed(1)}, clock ${(clock / N).toFixed(0)}/${NIGHT}, quick ${Math.round((100 * quick) / Math.max(1, fought))}%, fighting ${(real / N / 60).toFixed(1)} min a night; reached seam 1-4 and the top: ${reach.join(' ')}`);
  rooms.forEach((r, i) => r.n && console.log(row(BIOMES[BAND_ORDER[i]!].name, r)));
  bosses.forEach((r, i) => r.n && console.log(row(`"${[...BOSSES.values()].find((q) => q.band === i)?.saying}"`.slice(0, 22), r)));
  if (Object.keys(ruled).length) console.log('  rules: ' + Object.entries(ruled).map(([k, r]) => `${k} ${r.n}x ${(r.t / r.n).toFixed(0)}s${r.died ? ` died ${r.died}` : ''}${r.stuck ? ` STUCK ${r.stuck}` : ''}`).join(', '));
  console.log(`  buttons brought home: ${home.join(' ')}`);
  if (Object.keys(killers).length) console.log('  ended by: ' + Object.entries(killers).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} ${n}`).join(', '));
}
