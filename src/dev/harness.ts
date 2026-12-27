// The one harness for looking at the game from outside: rooms, bosses, single creatures. Driven by tools/film.mjs.
import { World } from '../sim/world.ts';
import { Arena } from '../sim/arena.ts';
import { Bot, BOTS } from '../sim/bot.ts';
import { DT, noInput } from '../sim/types.ts';
import { Renderer } from '../gfx/renderer.ts';
import { registerArt } from '../art/registry.ts';
import { WorldView } from '../view/worldview.ts';
import { BIOMES, BOSSES, ENEMIES, PATCHES, PROP_DEFS, roomSource } from '../content/index.ts';
import { buildBoss, buildWorld, makeRoom } from '../run/rooms.ts';
import type { BiomeId } from '../content/biomes/types.ts';
import { NEEDLES } from '../content/needles.ts';
import { threadById } from '../content/threads.ts';
import type { Hooks } from '../sim/hooks.ts';
import { boxWorld } from '../content/box.ts';
import { BOX_FLOOR } from '../art/box.ts';
import { BOX_MOOD } from '../app/scenes/box.ts';

export interface FilmOpts {
  /** room | boss | zoo */
  kind: string;
  id: string;
  seed: number;
  skill: string;
  d: number;
  needle: string;
  thread: string;
  patches: string;
  zoom: number;
  /** 0..1 how mended the floor already looks */
  mended: number;
  hp: number;
}

export const demoInput = noInput();
/** Staged moments: id=star|basket|snowflake|fallen|loop. A few creatures and a fixed list of lunges. */
const demo = (o: FilmOpts): World => {
  const w = new World(new Arena(['########', '########', '########', '########', '########'], 160), o.seed, ENEMIES);
  w.autoClear = false;
  const R = 124, star = Array.from({ length: 6 }, (_, i) => [Math.cos(-Math.PI / 2 + (i * 4 * Math.PI) / 5) * R, Math.sin(-Math.PI / 2 + (i * 4 * Math.PI) / 5) * R] as [number, number]);
  const paths: Record<string, [number, number][]> = {
    star, fallen: star.slice(0, 4),
    snowflake: [[-118, 10], [118, -10], [70, 96], [-60, -104], [-70, 100], [60, -100]],
    basket: [[-50, -118], [-50, 118], [50, 118], [50, -118], [118, -50], [-118, -50], [-118, 50], [118, 50]],
    loop: [[-130, 60], [90, 80], [110, -120], [-60, -110], [-40, 110]],
  };
  const p = paths[o.id] ?? star;
  w.player.x = w.player.px = p[0]![0];
  w.player.y = w.player.py = p[0]![1];
  const ids = ['lint', 'lint', 'moth', 'lint', 'snippet', 'lint', 'lint'];
  for (let i = 0; i + 1 < p.length; i++) {
    const e = w.spawn(ids[i % ids.length]!, (p[i]![0] + p[i + 1]![0]) / 2, (p[i]![1] + p[i + 1]![1]) / 2);
    e.stun = 99;
  }
  if (o.id === 'loop') for (const [x, y] of [[0, -20], [30, 20], [-10, 40]] as const) w.spawn('lint', x, y).stun = 99;
  w.addTear({ x: 250, y: 60, ang: 1.3, eyelets: 4, strain: 300, swatch: o.id === 'fallen' || o.id === 'loop' ? 'cross' : (o.id as 'star') });
  let k = 1, t = 0.4;
  w.script = (function* (): Generator<void, void, void> {
    while (k < p.length) {
      if (w.t > t && w.player.state === 'free' && w.player.landT <= 0) {
        const [x, y] = p[k]!, d = Math.hypot(x - w.player.x, y - w.player.y);
        w.player.charges = 3;
        w.player.aim = Math.atan2(y - w.player.y, x - w.player.x);
        Object.assign(demoInput, { ax: x - w.player.x, ay: y - w.player.y, lunge: d > 50, reach: d, assist: 0 });
        if (d <= 50) {
          w.player.x = x;
          w.player.y = y;
        }
        k++;
        t = w.t + 0.22;
      }
      yield;
    }
    if (o.id === 'fallen') {
      const end = w.t + 0.3;
      while (w.t < end) yield;
      w.hurt(1, w.player.x + 20, w.player.y);
    }
    while (true) yield;
  })();
  return w;
};

export const makeWorld = (o: FilmOpts): World => {
  let w: World;
  if (o.kind === 'demo') return demo(o);
  if (o.kind === 'box') return boxWorld(['pomfret', 'agnes', 'reel', 'inch', 'tin', 'cat', 'unwin', 'wick']);
  if (o.kind === 'boss') w = buildBoss(BOSSES.get(o.id)!, o.d, o.seed, ENEMIES);
  else if (o.kind === 'zoo') {
    w = new World(new Arena(['#######', '#######', '#######', '#######'], 160), o.seed, ENEMIES);
    w.autoClear = false;
    const ids = o.id.split(',');
    ids.forEach((id, i) => w.spawn(id, (i - (ids.length - 1) / 2) * 170, -60));
    w.player.y = w.player.py = 210;
  } else {
    const b = BIOMES[(o.id as BiomeId) || 'garden'];
    const spec = makeRoom(o.seed, 'patch', o.d, roomSource(b));
    w = buildWorld(spec, ENEMIES, PROP_DEFS, b.furnish);
  }
  const hooks: Hooks[] = [NEEDLES.find((n) => n.id === o.needle)?.hooks ?? {}, threadById(o.thread).hooks()];
  for (const p of o.patches.split(',').filter(Boolean)) {
    const [id, m] = p.split('+');
    const def = PATCHES.get(id!);
    if (def) hooks.push(def.make({ matched: m !== undefined, lv: 1, mem: {}, night: { buttons: 50, mended: o.d, clock: 200, count: () => 3, hp: 6 } }));
  }
  w.hooks = [...w.hooks, ...hooks];
  w.applyStats();
  w.player.charges = w.stats.pins;
  if (o.hp > 0) w.player.hp = o.hp;
  for (const h of w.hooks) h.roomStart?.(w);
  return w;
};

export const start = (canvas: HTMLCanvasElement, o: FilmOpts): void => {
  const r = new Renderer(canvas, 2.25);
  r.resize(canvas.width, canvas.height);
  if (o.zoom) r.viewH = 610 / o.zoom;
  registerArt(r.atlas);
  const w = makeWorld(o);
  const biome = o.kind === 'room' ? BIOMES[(o.id as BiomeId) || 'garden'] : o.kind === 'boss' ? BIOMES[(['garden', 'harbour', 'theatre', 'kitchen', 'kitchen'] as BiomeId[])[BOSSES.get(o.id)!.band]!] : BIOMES.garden;
  const boss = o.kind === 'boss' ? BOSSES.get(o.id)! : null;
  r.mood = { ...(o.kind === 'box' ? BOX_MOOD : boss?.mood ?? biome.mood) };
  const v = new WorldView(r, w, o.kind === 'box' ? BOX_FLOOR : boss?.floor ?? biome.floor, o.seed & 0xffff);
  v.faded = o.kind === 'box' ? 0 : 1 - o.mended;
  if (o.kind === 'box') v.fixedCam = { x: 0, y: -30, zoom: 0.92 };
  const th = threadById(o.thread);
  v.threadColor = th.color;
  v.threadGlow = th.glow;
  const bot = o.skill === 'none' ? null : new Bot(BOTS[o.skill]!, o.seed), still = noInput();
  let owed = 0;
  const step = (dt: number, draw: boolean): string => {
    const n = Math.round(dt / DT);
    for (let i = 0; i < n; i++) {
      const asked = demoInput.lunge;
      w.step(bot ? bot.update(w) : o.kind === 'demo' ? demoInput : still);
      if (asked) demoInput.lunge = false;
      v.consume(w.events);
      w.events.length = 0;
    }
    owed += dt;
    if (draw) {
      // Catch the cosmetics up in coarse steps after a stretch without drawing.
      while (owed > 0.05) {
        v.advance(0.05);
        owed -= 0.05;
      }
      v.frame(1, owed);
      owed = 0;
    }
    return `t${w.t.toFixed(2)} hp${w.player.hp} beads${w.thread.beads.length} foes${w.enemies.length} boss${w.boss ? `${w.boss.hp}/${w.boss.max}` : '-'} ${w.cleared ? 'CLEARED' : ''} atlas[${r.atlas.usage}]`;
  };
  const g = globalThis as unknown as Record<string, unknown>;
  g['stepGame'] = step;
  g['world'] = w;
};
(globalThis as unknown as { startFilm: typeof start }).startFilm = start;
