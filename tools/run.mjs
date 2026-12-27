// Bundle a TypeScript tool with esbuild and run it in this process. node tools/run.mjs tools/x.ts args...
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [, , entry, ...rest] = process.argv;
mkdirSync('.cache', { recursive: true });
const out = resolve('.cache', entry.replace(/[\\/]/g, '_').replace(/\.ts$/, `.${process.pid}.mjs`));
await build({ entryPoints: [entry], bundle: true, outfile: out, platform: 'node', format: 'esm', target: 'node22', sourcemap: 'inline', logLevel: 'warning', loader: { '.css': 'empty', '.woff2': 'empty' } });
process.argv = [process.argv[0], out, ...rest];
process.on('exit', () => { try { rmSync(out); } catch { /* ignore */ } });
const { rmSync } = await import('node:fs');
await import(pathToFileURL(out).href);
