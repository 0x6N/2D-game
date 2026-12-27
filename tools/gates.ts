// The rules under pressure: ordinary bots and bots that only exploit, in ordinary rooms.
// node tools/run.mjs tools/gates.ts [depths=1,8] [rooms=14] [who,...] [biome=garden]
import { BOTS, Bot, type BotSkill } from '../src/sim/bot.ts';
import { BIOMES, ENEMIES, PROP_DEFS, roomSource } from '../src/content/index.ts';
import { buildWorld, makeRoom } from '../src/run/rooms.ts';
import { equip } from '../src/run/build.ts';
import { Rng } from '../src/core/rng.ts';
import { dist } from '../src/core/math.ts';
import { DT, type PlayerInput, noInput } from '../src/sim/types.ts';
import type { World } from '../src/sim/world.ts';
import type { BiomeId } from '../src/content/biomes/types.ts';

type Policy = (w: World) => PlayerInput;
const bot = (s: BotSkill) => (seed: number): Policy => { const b = new Bot(s, seed); return (w) => b.update(w); };
const near = (w: World, f: (e: World['enemies'][number]) => boolean = () => true) => w.nearestEnemy(w.player.x, w.player.y, Infinity, (e) => !f(e));
const WHO: Record<string, (seed: number) => Policy> = {
  novice: bot(BOTS['novice']!), average: bot(BOTS['average']!), skilled: bot(BOTS['skilled']!), expert: bot(BOTS['expert']!),
  // Same hands, but figures mean nothing to it.
  blind: bot({ ...BOTS['expert']!, name: 'blind', flair: 0 }),
  // Lunge at whatever is nearest, pull on a timer.
  masher: (seed) => { const r = new Rng(seed), i = noInput(); let t = 0, pull = 2; return (w) => {
    t += DT; i.lunge = i.pull = false; const e = near(w), p = w.player;
    if (e) { i.ax = e.x - p.x; i.ay = e.y - p.y; i.mx = Math.sign(i.ax); i.my = Math.sign(i.ay); }
    if (t > 0.3) { t = 0; i.lunge = true; }
    if ((pull -= DT) < 0) { pull = r.range(1.2, 3); i.pull = true; }
    return i; }; },
  // One body, touch the tear, pull. Repeat.
  poker: () => { const i = noInput(); let t = 0; return (w) => {
    t += DT; i.lunge = i.pull = false; i.reach = undefined; const p = w.player, th = w.thread, n = th.beads.length;
    const tear = w.tears.filter((q) => q.open && !q.dead && !q.mending).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
    const aim = n > 0 && tear ? tear : near(w, (e) => !e.strung && !e.spiky);
    if (aim) { i.ax = aim.x - p.x; i.ay = aim.y - p.y; const l = Math.hypot(i.ax, i.ay) || 1; i.mx = i.ax / l; i.my = i.ay / l; }
    if (t < 0.24) return i;
    t = 0;
    if (n > 0 && (th.laces.length || !tear)) i.pull = true; else if (aim && Math.hypot(i.ax, i.ay) < 250) i.lunge = true;
    return i; }; },
  // Never pulls, never stops lunging back and forth.
  pingpong: () => { const i = noInput(); return (w) => { const e = near(w), p = w.player; i.lunge = true; if (e) { i.ax = e.x - p.x; i.ay = e.y - p.y; } return i; }; },
  // Stands where it is and lunges on the spot.
  camper: (seed) => { const r = new Rng(seed), i = noInput(); let t = 0; return (w) => {
    t += DT; i.lunge = i.pull = false; const e = near(w, (q) => !q.strung), p = w.player;
    if (e) { i.ax = e.x - p.x; i.ay = e.y - p.y; }
    if (t > 0.25) { t = 0; if (w.thread.beads.length >= 5 + r.int(0, 2)) i.pull = true; else if (e && dist(e.x, e.y, p.x, p.y) < 240) i.lunge = true; }
    return i; }; },
};

const depths = (process.argv[2] ?? '1,8').split(',').map(Number), N = Number(process.argv[3] ?? 14);
const who = (process.argv[4] ?? 'novice,average,expert,blind,masher,poker,pingpong').split(','), biome = BIOMES[(process.argv[5] ?? 'garden') as BiomeId];
console.log('who       d  clear  time  hit/min lost% pulls beads   avgT  need safe% dry figures');
for (const d of depths) for (const name of who) {
  let clear = 0, t = 0, hits = 0, pulls = 0, beads = 0, T = 0, need = 0, safe = 0, dry = 0, lunges = 0, empty = 0, lost = 0, strung = 0;
  const fig: Record<string, number> = {}, lens: number[] = [];
  for (let s = 0; s < N; s++) {
    const spec = makeRoom(4000 + s * 13, 'patch', d, roomSource(biome)), w = buildWorld(spec, ENEMIES, PROP_DEFS, biome.furnish);
    equip(w, []);
    const f = WHO[name]!(s * 7 + 1);
    let i = 0;
    while (!w.cleared && w.player.state !== 'dead' && i++ < 120 * 120) {
      w.step(f(w));
      if (w.player.iframes > 0) safe += DT;
      for (const e of w.events) {
        if (e.e === 'hurt') hits += e.amount;
        else if (e.e === 'pull') { pulls++; beads += e.n; T += e.total; for (const q of e.patterns) fig[q.id] = (fig[q.id] ?? 0) + 1; if (!e.patterns.some((q) => q.id !== 'matched' && q.id !== 'sampler' && q.id !== 'whipstitch')) fig['-'] = (fig['-'] ?? 0) + 1; }
        else if (e.e === 'lunge') lunges++;
        else if (e.e === 'lungeEnd') { if (!e.hits) empty++; }
        else if (e.e === 'dry') dry++;
        else if (e.e === 'pierce' && !e.again) strung++;
        else if (e.e === 'thread' && e.what === 'lost') lost += e.n;
      }
      w.events.length = 0;
    }
    if (w.cleared) { clear++; lens.push(w.t); }
    t += w.t;
    need += spec.tears.reduce((a, q) => a + q.strain!, 0) / spec.tears.length;
  }
  void lunges; void empty;
  lens.sort((a, b) => a - b);
  const pc = (x: number, y: number): string => `${Math.round((x / Math.max(1, y)) * 100)}`;
  console.log(`${name.padEnd(8)} ${String(d).padStart(2)}  ${pc(clear, N).padStart(3)}%  ${(lens[Math.floor(lens.length / 2)] ?? 0).toFixed(0).padStart(3)}s  ${((hits / t) * 60).toFixed(1).padStart(5)}  ${pc(lost, strung).padStart(3)}  ${(pulls / N).toFixed(0).padStart(4)}  ${(beads / Math.max(1, pulls)).toFixed(1)}  ${(T / Math.max(1, pulls)).toFixed(0).padStart(5)} ${(need / N).toFixed(0).padStart(5)}  ${pc(safe, t).padStart(3)}  ${(dry / N).toFixed(0).padStart(2)}  ${Object.entries(fig).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${pc(v, pulls)}`).join(' ')}`);
}
