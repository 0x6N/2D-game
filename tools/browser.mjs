// Shared headless-browser helper for every visual tool.
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
const load = () => {
  for (const base of [import.meta.url, '/opt/node22/lib/node_modules/']) {
    try { return createRequire(base)('playwright'); } catch { /* try next */ }
  }
  throw new Error('playwright not found: npm i -D playwright');
};
export const launch = async (opts = {}) => {
  const { chromium } = load();
  return chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'],
    ...opts,
  });
};
export const exists = existsSync;
