// Film anything and get a contact sheet.
//   node tools/film.mjs kind=room id=garden seed=3 d=2 skill=skilled warm=3 frames=9 every=5
//   node tools/film.mjs kind=boss id=scarecrow d=5 warm=6
//   node tools/film.mjs kind=zoo id=lint,moth skill=none zoom=1.8 frames=8 every=8
// Options: kind id seed d skill(novice|average|skilled|expert|none) warm frames every cols zoom w h tag needle thread patches(a,b+) mended hp
import { build } from 'esbuild';
import { launch } from './browser.mjs';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const a = Object.fromEntries(process.argv.slice(2).map((s) => s.split('=')));
const o = { kind: 'room', id: 'garden', seed: 3, d: 2, skill: 'skilled', warm: 3, frames: 9, every: 5, cols: 3, zoom: 1, w: 1280, h: 720, tag: 'film', needle: 'sharp', thread: 'cotton', patches: '', mended: 0, hp: 0, ...a };
for (const k of ['seed', 'd', 'warm', 'frames', 'every', 'cols', 'zoom', 'w', 'h', 'mended', 'hp']) o[k] = Number(o[k]);
const base = process.env.FILM_DIR ?? '/tmp/claude-0/s/388758625760/scratchpad';
const out = `${base}/${o.tag}`;
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const r = await build({ entryPoints: ['src/dev/harness.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', loader: { '.json': 'json', '.css': 'empty', '.woff2': 'empty' } });
const b = await launch();
const p = await b.newPage({ viewport: { width: o.w, height: o.h } });
p.on('console', (m) => { if (!m.text().includes('GPU stall')) console.log('[page]', m.text()); });
p.on('pageerror', (e) => console.log('[pageerror]', e.stack ?? e.message));
await p.setContent(`<style>body{margin:0;background:#000}</style><canvas id=c width=${o.w} height=${o.h}></canvas>`);
await p.addScriptTag({ content: r.outputFiles[0].text });
await p.evaluate((q) => window.startFilm(document.getElementById('c'), q), o);
let info = await p.evaluate(([n]) => { let s = ''; for (let i = 0; i < n; i++) s = window.stepGame(1 / 60, i % 30 === 0 || i > n - 8); return s; }, [Math.round(o.warm * 60)]);
for (let f = 0; f < o.frames; f++) {
  info = await p.evaluate(([k]) => { let s = ''; for (let i = 0; i < k; i++) s = window.stepGame(1 / 60, true); return s; }, [o.every]);
  writeFileSync(`${out}/f${String(f).padStart(3, '0')}.png`, await p.screenshot());
}
await b.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/f%03d.png`, '-vf', `scale=${Math.round(1920 / o.cols)}:-1,tile=${o.cols}x${Math.ceil(o.frames / o.cols)}`, '-frames:v', '1', `${out}/sheet.png`]);
console.log(info); console.log(`${out}/sheet.png`);
