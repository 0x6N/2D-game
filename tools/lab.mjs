// node tools/lab.mjs <scene> [out.png] [scale] [x0,y0,x1,y1]
import { build } from 'esbuild';
import { launch } from './browser.mjs';
import { writeFileSync } from 'node:fs';
const [, , scene = 'motifs', out = `/tmp/claude-0/s/388758625760/scratchpad/${scene}.png`, scaleArg = '1', viewArg = '0,0,1280,720'] = process.argv;
const scale = Number(scaleArg), view = viewArg.split(',').map(Number);
const r = await build({ entryPoints: ['src/dev/lab.ts'], bundle: true, write: false, format: 'iife', target: 'es2022' });
const b = await launch();
const w = Math.round((view[2] - view[0]) * scale), h = Math.round((view[3] - view[1]) * scale);
const p = await b.newPage({ viewport: { width: w, height: h } });
p.on('console', (m) => console.log('[page]', m.text()));
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.setContent(`<style>body{margin:0;background:#000}</style><canvas id=c width=${w} height=${h}></canvas>`);
await p.addScriptTag({ content: r.outputFiles[0].text });
await p.evaluate(([s, sc, v]) => window.runLab(document.getElementById('c'), s, sc, v), [scene, scale, view]);
writeFileSync(out, await p.screenshot());
await b.close();
console.log(out);
