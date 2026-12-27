import { App } from './app/app.ts';
import { Game } from './app/game.ts';
import './content/load.ts';
import { Bot, BOTS } from './sim/bot.ts';
import { install } from './dev/jump.ts';

declare const __DEV__: boolean;

const boot = async (): Promise<void> => {
  const stage = document.getElementById('stage')!;
  const canvas = document.getElementById('gl') as HTMLCanvasElement;
  const app = new App(canvas, stage);
  try {
    await Promise.all(['400 20px Alegreya', '700 20px Alegreya', 'italic 20px Alegreya', '20px Caprasimo'].map((f) => document.fonts.load(f)));
  } catch { /* fall back to system serif */ }
  const game = new Game(app);
  if (__DEV__) {
    // Handles for the test tools; nothing of the kind is in the finished game.
    const g = globalThis as unknown as { app: App; game: Game; autopilot: (skill: string) => void };
    g.app = app;
    g.game = game;
    g.autopilot = (skill) => {
      const b = new Bot(BOTS[skill] ?? BOTS['skilled']!, 7);
      app.autopilot = skill ? (w) => b.update(w) : null;
    };
    install(app, game);
  }
  game.title();
  app.start();
  document.getElementById('boot')?.remove();
};

boot().catch((e: unknown) => {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.textContent = `Whipstitch could not start here. It needs WebGL 2, which nearly every browser has: another one, or the same one with hardware acceleration turned on, should do it. (${e instanceof Error ? e.message : String(e)})`;
});
