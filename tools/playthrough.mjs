// e2e script: a bot plays the real app from the title through several squares. node tools/e2e.mjs tools/playthrough.mjs 960 540
// Env: ROOMS (default 4), SHOTS dir, SKILL
const S = process.env.SHOTS ?? '/tmp/claude-0/s/388758625760/scratchpad/play';
import { mkdirSync, rmSync } from 'node:fs';
export default async (page, api) => {
  rmSync(S, { recursive: true, force: true }); mkdirSync(S, { recursive: true });
  const rooms = Number(process.env.ROOMS ?? 4), skill = process.env.SKILL ?? 'skilled';
  await api.manual();
  await page.evaluate((k) => { window.autopilot(k); }, skill);
  const kind = () => page.evaluate(() => { const s = window.app.scene; return s ? s.constructor.name : 'none'; });
  const modal = () => page.evaluate(() => window.app.ui.modal);
  const press = async (k) => { await page.keyboard.press(k); };
  // Fast-forward: simulate without drawing every frame.
  const ff = (sec) => page.evaluate((s) => { const a = window.app; const f = a.r.finish; for (let t = 0; t < s; t += 0.05) a.frame(0.05); void f; }, sec);
  await ff(1.2); await api.shot(`${S}/00-title.png`);
  await press('Space'); await ff(0.6);
  if (process.env.SKIP_TITLE !== '0') await page.evaluate(() => window.game.setOut(true));
  await ff(1.5);
  let n = 1, done = 0, guard = 0, lastKind = '';
  while (done < rooms && guard++ < 400) {
    const k = await kind();
    if (k !== lastKind) { console.log(guard, k); lastKind = k; }
    if (await modal()) { await ff(0.3); await api.shot(`${S}/${String(n++).padStart(2, '0')}-modal.png`); await press('Enter'); await ff(0.4); await press('Enter'); await ff(0.3); continue; }
    if (k.startsWith('MapScene')) { await ff(0.8); await api.shot(`${S}/${String(n++).padStart(2, '0')}-map.png`); await press('Enter'); await ff(1.2); continue; }
    if (k.startsWith('RoomScene')) {
      if (n < 40) { await ff(2.5); await api.shot(`${S}/${String(n++).padStart(2, '0')}-room.png`); }
      for (let i = 0; i < 60 && (await kind()).startsWith('RoomScene') && !(await modal()); i++) { await ff(1.5); if (await page.evaluate(() => window.app.scene?.world?.cleared && window.app.scene.endT > 0.8 && window.app.scene.endT < 3)) { await api.shot(`${S}/${String(n++).padStart(2, '0')}-clear.png`); } }
      done++; continue;
    }
    if (k.startsWith('BoxScene')) { await ff(1); await api.shot(`${S}/${String(n++).padStart(2, '0')}-box.png`); break; }
    await ff(0.5);
  }
  console.log(await page.evaluate(() => JSON.stringify({ run: window.app.run && { clock: window.app.run.clock, hp: window.app.run.hp, b: window.app.run.buttons, seams: window.app.run.seams, mended: window.app.run.stats.mended, best: window.app.run.stats.best }, meta: { nights: window.game.meta.nights, learned: window.game.meta.learned } })));
};
