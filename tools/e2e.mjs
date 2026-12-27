// Drives the real build in a browser: node tools/e2e.mjs <script.mjs>. The script default-exports async (page, api) => {}.
import { launch } from './browser.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [, , script, W = '1280', H = '720', dsf = '1'] = process.argv;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.json': 'application/json', '.png': 'image/png' };
const srv = createServer((q, s) => {
  const f = join(process.env.DIST ?? 'dist', decodeURIComponent(q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0]));
  if (!existsSync(f)) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); s.end(readFileSync(f));
}).listen(0);
const port = srv.address().port;
const b = await launch();
const errors = [];
const page = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: +dsf });
page.on('console', (m) => { if (!m.text().includes('GPU stall') && m.type() !== 'debug') console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.stack ?? e.message); });
await page.goto(`http://127.0.0.1:${port}/`);
await page.waitForFunction(() => window.app, null, { timeout: 30000 });
const api = {
  shot: async (p) => { writeFileSync(p, await page.screenshot({ timeout: 120000 })); console.log(p); },
  /** Freeze real time and step the app by hand: far faster and repeatable under software GL. */
  manual: () => page.evaluate(() => { window.app.manual = true; }),
  step: (sec, dt = 1 / 30) => page.evaluate(([s, d]) => { for (let t = 0; t < s; t += d) window.app.frame(d); }, [sec, dt]),
};
try { await (await import(pathToFileURL(resolve(script)).href)).default(page, api); } finally { await b.close(); srv.close(); }
if (errors.length) { console.log(`${errors.length} page errors`); process.exit(1); }
