import { App } from './app/app.ts';
import { Night } from './app/night.ts';

const boot = async (): Promise<void> => {
  const stage = document.getElementById('stage')!;
  const canvas = document.getElementById('gl') as HTMLCanvasElement;
  const app = new App(canvas, stage);
  await document.fonts?.ready;
  const begin = (): void => {
    const n = new Night(app, (Math.random() * 1e9) | 0);
    n.onOver = () => begin();
    n.map();
  };
  begin();
  app.start();
  document.getElementById('boot')?.remove();
  (globalThis as unknown as { app: App }).app = app;
};

boot().catch((e: unknown) => {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.textContent = `Whipstitch could not start: ${e instanceof Error ? e.message : String(e)}`;
});
