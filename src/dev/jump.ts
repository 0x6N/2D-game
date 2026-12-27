// Development only: start any part of the story from the console. window.jump('dawn')
import type { App } from '../app/app.ts';
import type { Game } from '../app/game.ts';
import { crossSeam, mendSquare, newRun, patchSource } from '../run/run.ts';
import { PATCHES } from '../content/index.ts';
import { memorySource } from '../content/words.ts';
import { reachable, seamOpen, bandOf, currentBand } from '../run/quilt.ts';
import { Rng } from '../core/rng.ts';
import type { RunState } from '../run/types.ts';
import { SLOTS } from '../content/story.ts';

/** A night that went well, with believable thread left on every square. */
export const goodNight = (seed = 5): RunState => {
  const run = newRun({ seed, night: 9 }, { patch: patchSource(PATCHES), memory: memorySource(), rule: () => '' }), r = new Rng(seed);
  while (!run.over) {
    const n = run.squares.filter((q) => q.state === 'mended' && bandOf(q.r) === currentBand(run)).length;
    if (seamOpen(run) && n >= 5) {
      crossSeam(run);
      continue;
    }
    const q = r.pick(reachable(run)), pts: number[] = [];
    let x = r.range(0.2, 0.8), y = r.range(0.2, 0.8);
    for (let i = 0; i < 7; i++) {
      pts.push(x, y);
      x = r.range(0.12, 0.88);
      y = r.range(0.12, 0.88);
    }
    q.stitch = pts;
    mendSquare(run, q, true);
    run.clock = 200;
  }
  run.hp = 3;
  return run;
};

export const install = (app: App, game: Game): void => {
  (globalThis as unknown as { jump: (what: string, n?: number) => void }).jump = (what, n = 0) => {
    const m = game.meta, run = goodNight();
    app.run = run;
    m.words = SLOTS.slice(0, n).map((s) => s.options[0]!);
    m.full = what === 'first' || what === 'dawn' ? 0 : Math.max(1, n + 1);
    game.jump(what, run);
  };
};
