// Generic: node tools/page.mjs <entry.ts> <out.png> <js expression> [w] [h] - bundles, runs, screenshots.
import { build } from 'esbuild';
import { launch } from './browser.mjs';
import { writeFileSync } from 'node:fs';
const [, , entry, out, expr, W = '1280', H = '720'] = process.argv;
const r = await build({ entryPoints: [entry], bundle: true, write: false, format: 'iife', target: 'es2022', loader: { '.json': 'json', '.css': 'text', '.woff2': 'dataurl', '.mp3': 'dataurl' } });
const b = await launch();
const p = await b.newPage({ viewport: { width: +W, height: +H } });
p.on('console', (m) => { if (!m.text().includes('GPU stall')) console.log('[page]', m.text()); });
p.on('pageerror', (e) => console.log('[pageerror]', e.stack ?? e.message));
await p.setContent(`<style>body{margin:0;background:#000}</style><canvas id=c width=${W} height=${H}></canvas>`);
await p.addScriptTag({ content: r.outputFiles[0].text });
const v = await p.evaluate(expr);
if (v !== undefined && v !== null) console.log(v);
writeFileSync(out, await p.screenshot());
await b.close();
console.log(out);
