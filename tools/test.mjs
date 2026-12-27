// npm test: types first, then the rules, the quilt, the content and a short fuzz. Under a minute on an idle machine.
import { spawnSync } from 'node:child_process';
const run = (name, cmd, args) => {
  const t = Date.now(), r = spawnSync(cmd, args, { stdio: 'inherit' });
  console.log(`${r.status === 0 ? 'ok  ' : 'FAIL'} ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)\n`);
  return r.status === 0;
};
const ok = [run('types', process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit']), run('rules and content', process.execPath, ['tools/run.mjs', 'tools/test.ts'])];
process.exit(ok.every(Boolean) ? 0 : 1);
