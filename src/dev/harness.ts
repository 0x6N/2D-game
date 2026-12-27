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

export const makeWorld = (o: FilmOpts): World => {
  let w: World;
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
      w.step(bot ? bot.update(w) : still);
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
