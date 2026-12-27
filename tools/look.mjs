// Look at embroidered pictures: five stages, small sizes, on the cloths of their own district.
// node tools/look.mjs ids=garden.linnet,garden.doll mode=rows|sheet|cloths|card|near:x,y,k w=1400 h=... out=/path.png
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const G = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { build } = createRequire(`${G}/package.json`)('esbuild');
const { launch } = await import(`${G}/tools/browser.mjs`);
const a = Object.fromEntries(process.argv.slice(2).map((s) => [s.slice(0, s.indexOf('=')), s.slice(s.indexOf('=') + 1)]));
const ids = (a.ids ?? '').split(',').filter(Boolean), modes = (a.mode ?? 'sheet').split('+');
const here = dirname(new URL(import.meta.url).pathname), out = a.out ?? `${G}/.cache/look.png`;
mkdirSync(dirname(out), { recursive: true });
const r = await build({ entryPoints: [`${G}/src/dev/look.ts`], bundle: true, write: false, format: 'iife', target: 'es2022', nodePaths: [`${G}/node_modules`], loader: { '.json': 'json', '.css': 'empty', '.woff2': 'empty' } });
const b = await launch();
try {
  for (const mode of modes) {
    const cell = 190, n = ids.length, cols = mode === 'rows' ? 7 : mode === 'cloths' ? 6 : n <= 4 ? n : Math.min(5, n), rows = mode === 'rows' ? n : mode === 'cloths' ? n * 2 : Math.ceil(n / cols);
    const w = Number(a.w ?? (mode === 'rows' ? 1680 : mode === 'cloths' ? 1500 : Math.min(1900, cols * 430))), h = Number(a.h ?? Math.round((w * rows) / cols));
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('console', (m) => { if (!m.text().includes('GPU stall')) console.log('[page]', m.text()); });
    p.on('pageerror', (e) => console.log('[pageerror]', e.stack ?? e.message));
    await p.setContent(`<style>body{margin:0;background:#000}</style><canvas id=c width=${w} height=${h}></canvas>`);
    await p.addScriptTag({ content: r.outputFiles[0].text });
    const f = modes.length > 1 ? out.replace(/\.png$/, `_${mode.replace(/[^a-z0-9]+/gi, '_')}.png`) : out;
    if (mode === 'card') {
      const u = await p.evaluate(([i, k]) => window.card(i, k), [ids, Number(a.k ?? 2)]);
      writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
    } else {
      // Two frames in one: draw, then read it back before the browser lets go of it.
      const info = await p.evaluate(([i, m]) => window.look(document.getElementById('c'), i, m), [ids, mode]);
      console.log(info);
      writeFileSync(f, await p.screenshot());
    }
    console.log(f);
    await p.close();
  }
} finally { await b.close(); }
