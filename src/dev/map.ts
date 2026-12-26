import { Renderer } from '../gfx/renderer.ts';
import { registerArt } from '../art/registry.ts';
import { MapView, squarePos } from '../view/mapview.ts';
import { PATCHES } from '../content/index.ts';
import { mendSquare, newRun, patchSource, crossSeam } from '../run/run.ts';
import { reachable, seamOpen } from '../run/quilt.ts';
import { Rng } from '../core/rng.ts';

(globalThis as unknown as { startMap: (c: HTMLCanvasElement, seed: number, n: number, zoom: number) => void }).startMap = (canvas, seed, n, zoom) => {
  const r = new Renderer(canvas, 2);
  r.resize(canvas.width, canvas.height);
  registerArt(r.atlas);
  const run = newRun({ seed, night: 1 }, { patch: patchSource(PATCHES), memory: () => 'm', rule: () => '' });
  const rng = new Rng(seed);
  for (let i = 0; i < n; i++) {
    if (seamOpen(run) && rng.chance(0.6)) { crossSeam(run); continue; }
    const o = reachable(run);
    if (!o.length) break;
    const q = rng.pick(o);
    mendSquare(run, q, true);
    const pts: number[] = [];
    let x = 0.5, y = 0.85;
    for (let k = 0; k < 6; k++) { pts.push(x, y); x = 0.12 + rng.next() * 0.76; y = 0.12 + rng.next() * 0.76; }
    q.stitch = pts;
  }
  const v = new MapView(r, run, PATCHES, () => null, ['The Garden', 'The Harbour', 'The Theatre', 'The Kitchen']);
  const o = reachable(run)[0];
  if (o) v.hover = { kind: 'square', q: o };
  if (zoom !== 1) r.viewH = 610 / zoom;
  for (let i = 0; i < 40; i++) v.frame(1 / 30, o ? squarePos(o.c, o.r).y : null);
};
