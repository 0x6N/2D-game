// npm run dev: rebuilds as you save and serves dist/ on http://localhost:5173
import { context } from 'esbuild';
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', readFileSync('src/index.html', 'utf8'));
if (existsSync('assets/audio')) cpSync('assets/audio', 'dist/audio', { recursive: true });
const ctx = await context({
  entryPoints: ['src/main.ts'], bundle: true, outfile: 'dist/game.js', format: 'iife', target: 'es2022', sourcemap: 'inline', logLevel: 'info', define: { __DEV__: 'true' }, loader: { '.json': 'json' },
  plugins: [{ name: 'css-text', setup(b) {
    b.onLoad({ filter: /\.css$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8').replace(/url\('([^']+\.woff2)'\)/g, (_, u) => `url(data:font/woff2;base64,${readFileSync(new URL(u, `file://${a.path}`)).toString('base64')})`), loader: 'text' }));
  } }],
});
await ctx.watch();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.json': 'application/json' };
createServer((q, s) => {
  const f = join('dist', decodeURIComponent(q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0]));
  if (f.includes('..') || !existsSync(f)) return void s.writeHead(404).end();
  s.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f));
}).listen(5173, () => console.log('http://localhost:5173  (window.jump("dawn"), window.autopilot("skilled"))'));
