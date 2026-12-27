// Development only: start any part of the story from the console. window.jump('dawn')
import type { App } from '../app/app.ts';
import type { Game } from '../app/game.ts';
import { crossSeam, mendSquare, newRun, patchSource } from '../run/run.ts';
import { PATCHES } from '../content/index.ts';
import { memorySource } from '../content/words.ts';
import { reachable, seamOpen, bandOf, currentBand } from '../run/quilt.ts';
import { Rng } from '../core/rng.ts';
import type { RunState, Square } from '../run/types.ts';
import { SLOTS } from '../content/story.ts';
import { ENEMIES, RULES } from '../content/index.ts';
import { BUTTON_LIST, KEEPSAKE_LIST, MEMORY_LIST } from '../content/words.ts';
import { PIN_DEFS } from '../content/pins.ts';
import { NOTIONS } from '../content/notions.ts';
import { BINDINGS } from '../content/bindings.ts';
import { PUZZLES } from '../content/trials.ts';
import { quiltName } from '../run/meta.ts';
import type { QuiltSource } from '../run/quilt.ts';

/** A night that went well, with believable thread left on every square. Stops early at `seams` crossed and `extra` squares more. */
export const goodNight = (seed = 5, seams = 9, extra = 3, rule: QuiltSource['rule'] = () => ''): RunState => {
  const run = newRun({ seed, night: 9 }, { patch: patchSource(PATCHES), memory: memorySource(), rule }), r = new Rng(seed);
  while (!run.over) {
    if (run.seams === seams && run.squares.filter((q) => q.state === 'mended' && bandOf(q.r) === seams).length >= extra) break;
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
  /** A box that has been lived in for a while. */
  const lived = (): void => {
    const m = game.meta;
    Object.assign(m, { nights: 8, full: 2, words: SLOTS.slice(0, 1).map((s) => s.options[0]!), best: 4, buttons: 640, maxLoose: 3, bestPull: 48210, bestHand: 'star,matched', petted: 12, learned: ['pull', 'mend'],
      pins: PIN_DEFS.slice(0, 4).map((p) => p.id), worn: PIN_DEFS.slice(0, 2).map((p) => p.id), tin: BUTTON_LIST.slice(0, 22).map((b) => b.id), memories: MEMORY_LIST.filter((_, i) => i % 3 === 0).map((b) => b.id),
      patches: [...PATCHES.keys()].filter((_, i) => i % 3 !== 0), foes: Object.fromEntries([...ENEMIES.keys()].filter((_, i) => i % 4 !== 3).map((k, i) => [k, 3 + i * 7])),
      patterns: { running: 120, cross: 60, zigzag: 14, star: 2, whipstitch: 9 }, book: { running: 90, 'matched.running': 8, cross: 44, 'sampler.cross': 3, zigzag: 12, star: 2 } });
    m.totals = { kills: 3120, pulls: 1480, beads: 7210, hurt: 212, mended: 101, time: 15240, sewn: 610, buttons: 1904 };
    m.rag = [...PATCHES.keys()];
    m.gallery = [3, 7, 11].map((s) => { const run = goodNight(s); return { night: s, name: quiltName(run.seed), seams: run.seams, end: run.over, best: 900 * s, squares: run.squares.filter((q) => q.state === 'mended').map((q) => ({ c: q.c, r: q.r, f: q.fabric, p: q.patch, m: q.memory, s: q.stitch })) }; });
  };
  type Dev = { trial: (i: number) => void; jump: (what: string, n?: number) => void; visit: (id: string) => void; /** `only`: which keepsake. */ square: (type: string, only?: string) => boolean };
  const g = globalThis as unknown as Dev;
  /** Everything inside the game is fair play from the console. */
  const guts = game as unknown as { night: { run: RunState; enter: (q: Square) => void; seam: () => void } | null; visit: (id: string) => void; begin: (r: RunState) => void; trial: (p: (typeof PUZZLES)[number], then: () => void) => void };
  g.trial = (i) => guts.trial(PUZZLES[i]!, () => undefined);
  g.visit = (id) => void guts.visit(id);
  g.square = (type, only) => {
    const n = guts.night;
    if (!n) return false;
    if (type === 'seam') return n.seam(), true;
    if (only) n.run.seen = KEEPSAKE_LIST.map((k) => k.id).filter((id) => id !== only);
    const q = n.run.squares.find((s) => s.type === type && s.state !== 'mended' && bandOf(s.r) === currentBand(n.run));
    if (q) n.enter(q);
    return !!q;
  };
  g.jump = (what, n = 0) => {
    if (what === 'box') {
      lived();
      app.run = null;
      return game.box(false);
    }
    if (what === 'map') {
      lived();
      const r = goodNight(6, n, n ? 3 : 4, (rng, band, type) => ((type === 'patch' || type === 'snarl') && rng.chance(0.4) ? rng.pick([...RULES.values()].filter((x) => x.bands.includes(band)))?.id ?? '' : ''));
      r.buttons = 84;
      r.notions = NOTIONS.slice(0, 2).map((x) => x.id);
      r.bindings = BINDINGS.slice(0, n).map((x) => x.id);
      r.pins = PIN_DEFS.slice(0, 2).map((p) => p.id);
      r.slips = { star: 1, running: 2 };
      return guts.begin(r);
    }
    const m = game.meta, run = goodNight();
    app.run = run;
    m.words = SLOTS.slice(0, n).map((s) => s.options[0]!);
    m.full = what === 'first' || what === 'dawn' ? 0 : Math.max(1, n + 1);
    game.jump(what, run);
  };
};
