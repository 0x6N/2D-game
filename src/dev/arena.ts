// Dev harness: a bot plays a room while the real view renders it. Driven frame by frame from tools/film.mjs.
import { World } from '../sim/world.ts';
import { Arena } from '../sim/arena.ts';
import { GARDEN } from '../content/enemies/garden.ts';
import { PROPS } from '../content/props.ts';
import { Bot, BOTS } from '../sim/bot.ts';
import { DT } from '../sim/types.ts';
import { Renderer } from '../gfx/renderer.ts';
import { registerArt } from '../art/registry.ts';
import { WorldView } from '../view/worldview.ts';
import { GARDEN_FLOOR } from '../art/floors.ts';

const defs = new Map(GARDEN.map((d) => [d.id, d]));

export const start = (canvas: HTMLCanvasElement, seed: number, skill: string): void => {
  const r = new Renderer(canvas, 2);
  r.resize(canvas.width, canvas.height);
  registerArt(r.atlas);
  const w = new World(new Arena(['.#######.', '#########', '#########', '#########', '.#######.'], 160), seed, defs);
  w.player.y = w.player.py = 240;
  w.addTear({ x: -300, y: -40, ang: 0.5, eyelets: 4, strain: 60, opensAt: 0.5, brood: ['lint', 'lint', 'snippet', 'lint', 'moth'], every: 0.9, cap: 6 });
  w.addTear({ x: 300, y: -70, ang: -0.6, eyelets: 4, strain: 60, opensAt: 0.9, brood: ['lint', 'moth', 'pincushion', 'thimble'], every: 1.0, cap: 6 });
  w.addProp(PROPS['reel']!, 0, -40);
  w.addProp(PROPS['bigbutton']!, -120, 170);
  const v = new WorldView(r, w, GARDEN_FLOOR, 5);
  const bot = new Bot(BOTS[skill]!, seed);
  const step = (dt: number, draw: boolean): string => {
    const n = Math.round(dt / DT);
    for (let i = 0; i < n; i++) {
      w.step(bot.update(w));
      v.consume(w.events);
      w.events.length = 0;
    }
    if (draw) v.frame(1, dt);
    return `${w.t.toFixed(2)} hp${w.player.hp} n${w.thread.beads.length} e${w.enemies.length} atlas ${r.atlas.usage} st${r.atlas.stitches}`;
  };
  (globalThis as unknown as { stepGame: typeof step }).stepGame = step;
};
(globalThis as unknown as { startArena: typeof start }).startArena = start;
