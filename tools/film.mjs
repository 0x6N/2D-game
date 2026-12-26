// node tools/film.mjs [seed] [skill] [warmupSec] [frames] [every] [w] [h] -> contact sheet + frames
import { build } from 'esbuild';
import { launch } from './browser.mjs';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [, , seed = '3', skill = 'skilled', warm = '3', frames = '12', every = '4', W = '1280', H = '720', cols = '3', tag = 'film'] = process.argv;
const out = `/tmp/claude-0/s/388758625760/scratchpad/${tag}`;
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const r = await build({ entryPoints: ['src/dev/arena.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', loader: { '.json': 'json' } });
const b = await launch();
const p = await b.newPage({ viewport: { width: +W, height: +H } });
p.on('console', (m) => { if (!m.text().includes('GPU stall')) console.log('[page]', m.text()); });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.setContent(`<style>body{margin:0;background:#000}</style><canvas id=c width=${W} height=${H}></canvas>`);
await p.addScriptTag({ content: r.outputFiles[0].text });
const t0 = Date.now();
await p.evaluate(([s, k]) => window.startArena(document.getElementById('c'), s, k), [+seed, skill]);
console.log('start', Date.now() - t0, 'ms');
for (let i = 0; i < Math.round(+warm * 60); i++) await p.evaluate((d) => window.stepGame(1 / 60, d), i % 30 === 0);
const t1 = Date.now(); let info = '';
for (let f = 0; f < +frames; f++) {
  for (let k = 0; k < +every; k++) info = await p.evaluate(([d]) => window.stepGame(1 / 60, d), [true]);
  writeFileSync(`${out}/f${String(f).padStart(3, '0')}.png`, await p.screenshot());
}
console.log('avg frame', ((Date.now() - t1) / (+frames * +every)).toFixed(0), 'ms', info);
await b.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/f%03d.png`, '-vf', `scale=${Math.round(1920 / +cols)}:-1,tile=${cols}x${Math.ceil(+frames / +cols)}`, '-frames:v', '1', `${out}/sheet.png`]);
console.log(out);
