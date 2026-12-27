// Production build into dist/. --dev keeps names and adds source maps.
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
const dev = process.argv.includes('--dev');
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
const r = await build({
  entryPoints: ['src/main.ts'], bundle: true, outfile: 'dist/game.js', format: 'iife', target: 'es2022', minify: !dev, sourcemap: dev ? 'inline' : false, metafile: true, legalComments: 'none', define: { __DEV__: String(dev) },
  loader: { '.json': 'json', '.css': 'text', '.woff2': 'dataurl' }, plugins: [{
    // CSS is imported as text; inline its font urls ourselves.
    name: 'css-text', setup(b) {
      b.onLoad({ filter: /\.css$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8').replace(/url\('([^']+\.woff2)'\)/g, (_, u) => `url(data:font/woff2;base64,${readFileSync(new URL(u, `file://${a.path}`)).toString('base64')})`), loader: 'text' }));
    },
  }],
});
writeFileSync('dist/index.html', readFileSync('src/index.html', 'utf8'));
if (existsSync('assets/page')) cpSync('assets/page', 'dist', { recursive: true });
if (existsSync('assets/audio')) cpSync('assets/audio', 'dist/audio', { recursive: true });
console.log(`game.js ${(statSync('dist/game.js').size / 1024).toFixed(0)} KB, ${Object.keys(r.metafile.inputs).length} modules`);
