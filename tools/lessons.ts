// Which lessons do beginners ever get to see, and in which square of their lives? Bots play, and the coach's list is gone through as the coach does it.
// node tools/run.mjs tools/lessons.ts [beginners=12] [squares=9] [bot=newcomer]
import { Bot, BOTS } from '../src/sim/bot.ts';
import { ENEMIES, BIOMES, PROP_DEFS, roomSource } from '../src/content/index.ts';
import { buildWorld, makeRoom } from '../src/run/rooms.ts';
import { equip } from '../src/run/build.ts';
import { LESSONS } from '../src/app/coach.ts';
const seen: Record<string, number[]> = {};
const N = Number(process.argv[2] ?? 12), R = Number(process.argv[3] ?? 9), who_ = process.argv[4] ?? 'newcomer';
for (let who = 0; who < N; who++) {
  const learned: string[] = ['move', 'string', 'pull'], fresh = new Set<string>(); let rooms = 1, T = 0;
  for (let r = 0; r < R; r++) {
    const spec = makeRoom(100 + who * 31 + r, 'patch', r * 0.8, roomSource(BIOMES.garden)), w = buildWorld(spec, ENEMIES, PROP_DEFS); equip(w, []);
    const b = new Bot(BOTS[who_]!, who * 7 + r); let cur: { id: string; t: number; max?: number } | null = null, rest = 0, dry = 0, hop = 0, near = 0, shape = 0, held = 0;
    fresh.clear();
    for (let i = 0; i < 120 * 90 && !w.cleared && w.player.state !== 'dead'; i++) {
      w.step(b.update(w)); T += 1 / 120;
      const ev = w.events.slice(); w.events.length = 0;
      dry = ev.some((e) => e.e === 'dry') ? 0.6 : Math.max(0, dry - 1 / 120); hop = ev.some((e) => e.e === 'hop') ? 0.8 : Math.max(0, hop - 1 / 120); near = ev.some((e) => e.e === 'nearly') ? 0.6 : Math.max(0, near - 1 / 120); shape = ev.some((e) => e.e === 'shape' && e.id !== 'running') ? 1.5 : Math.max(0, shape - 1 / 120); held = ev.some((e) => e.e === 'held' && !!(e.ent as { warden?: { dead: boolean } | null }).warden && !(e.ent as { warden?: { dead: boolean } | null }).warden!.dead) ? 0.6 : Math.max(0, held - 1 / 120);
      const c = { knows: (id: string) => learned.includes(id), dry, hop, near, shape, held, walked: 200 } as never;
      for (const l of LESSONS) if (!learned.includes(l.id) && (!l.said || cur?.id === l.id)) for (const e of ev) if (l.done(e, w, c)) { learned.push(l.id); break; }
      const now = LESSONS.find((l) => l.now && !learned.includes(l.id) && !fresh.has(l.id) && l.from <= rooms && (!w.boss || l.seam || l.now) && l.when(w, c));
      if (cur) { cur.t += 1 / 120; if ((now && now.id !== cur.id) || learned.includes(cur.id) || cur.t > (cur.max ?? 40)) { if (cur.max && cur.t > cur.max) learned.push(cur.id); cur = null; rest = now ? 0 : 2.2; } continue; }
      if ((rest -= 1 / 120) > 0) continue;
      const l = now ?? LESSONS.find((q) => !learned.includes(q.id) && !fresh.has(q.id) && q.from <= rooms && q.when(w, c)); if (!l) continue;
      cur = { id: l.id, t: 0, max: l.max }; if (l.max) fresh.add(l.id); (seen[l.id] ??= []).push(r + 1);
    }
    rooms++;
  }
}
for (const l of LESSONS) console.log(l.id.padEnd(9), 'from', l.from, 'shown to', new Set(seen[l.id] ?? []).size ? `${(seen[l.id] ?? []).length} times over ${N} beginners, first in squares ${[...new Set(seen[l.id])].sort((a, b) => a - b).slice(0, 6).join(' ')}` : '--- NOBODY');
