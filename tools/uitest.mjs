// The things around the game: menus, keys, saves, stopping at awkward moments. Every check here was once a real fault.
//   node tools/build.mjs --dev && node tools/e2e.mjs tools/uitest.mjs 960 540        (ONLY=pause,tabs to run some of them)
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);

export default async (page, api) => {
  let bad = 0, good = 0;
  const wait = (ms) => page.waitForTimeout(ms);
  const ok = (v, what, got = '') => { if (v) good++; else { bad++; console.log(`  FAIL ${what}${got === '' ? '' : ` (${typeof got === 'string' ? got : JSON.stringify(got)})`}`); } };
  const ff = (s) => page.evaluate((s) => { for (let t = 0; t < s; t += 0.05) window.app.frame(0.05); }, s);
  const layers = () => page.evaluate(() => [...document.querySelectorAll('.layer h1,.layer h2')].map((e) => e.textContent));
  const scene = () => page.evaluate(() => window.app.scene.constructor.name);
  const key = async (k, ms = 330) => { if (k === 'Enter') await settled(); await page.keyboard.press(k); await wait(ms); await ff(0.1); };
  const fresh = async (save = {}) => {
    await page.evaluate((s) => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(`whipstitch.${k}`, v); }, save);
    await page.reload();
    await page.waitForFunction(() => window.app?.scene, null, { timeout: 60000 });
    await api.manual();
    await ff(1.2);
  };
  const jump = async (what, n) => { await page.evaluate(([w, k]) => window.jump(w, k), [what, n]); await ff(2.6); };
  const centre = (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  const button = (text) => page.evaluate((t) => { const b = [...document.querySelectorAll('button')].filter((e) => e.offsetParent && e.textContent.trim().startsWith(t)).at(-1); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, text);
  // A new panel is deaf for half a second, on purpose: a person reads it first.
  const settled = async () => { for (let i = 0; i < 20 && (await page.locator('.layer.fresh').count()); i++) await wait(60); };
  const click = async (text) => { await settled(); const at = await button(text); if (!at) { ok(false, `no button "${text}"`, await layers()); return; } await page.mouse.click(at[0], at[1]); await wait(330); await ff(0.1); };

  const tests = {
    async title() {
      await fresh();
      const at = await centre('.corner');
      await page.mouse.click(at[0], at[1]);
      await wait(300);
      ok((await layers()).includes('Settings'), 'Settings can be clicked on the very first screen', await layers());
      await key('Escape');
      await page.evaluate(() => { const i = window.app.input; i.mouseT = -1e9; });
      await key('Space'); await ff(1);
      const tip = await page.evaluate(() => document.querySelector('.prompt').textContent);
      ok(/\bJ\b/.test(tip), 'somebody on the keyboard is told a key', tip);
      await page.evaluate(() => { const p = document.querySelector('.prompt'); p.classList.add('on', 'tapme'); });
      ok(await page.evaluate(() => getComputedStyle(document.querySelector('.prompt')).pointerEvents === 'auto'), 'the Pull prompt can be tapped');
    },
    async lists() {
      await fresh(); await jump('box');
      // He has things to say first; then he will show you the book.
      for (let v = 0; v < 6 && !(await page.locator('.tabs').count()); v++) {
        await page.evaluate(() => void window.visit('inch')); await wait(400);
        for (let i = 0; i < 24 && (await page.locator('.talk').count()); i++) await key('Enter', 120);
        await wait(300);
      }
      await key('Tab'); await key('Tab');
      const at = () => page.evaluate(() => ({ tab: document.querySelector('.tab.sel')?.textContent, top: document.querySelector('.panel .scroll')?.scrollTop, on: document.querySelector('.panel')?.contains(document.activeElement) }));
      let a = await at();
      ok(/Patches/.test(a.tab ?? '') && a.on, 'Tab turns the pages and keeps the focus', a);
      await key('ArrowDown', 60); await key('ArrowDown', 60);
      ok((await at()).top > 0, 'a long page can be read from the keyboard', await at());
      await key('End', 60); await key('ArrowDown', 60);
      ok(await page.evaluate(() => document.activeElement?.textContent === 'Close'), 'and leaves by the button at the bottom');
      await key('Escape');
    },
    async pause() {
      await fresh(); await jump('map', 1); await page.evaluate(() => window.square('patch')); await ff(2.2);
      await key('KeyP');
      ok((await layers()).includes('Paused'), 'P pauses', await layers());
      await key('KeyQ'); await key('Escape'); await ff(0.3);
      ok(await page.evaluate(() => window.app.run.notions.length === 2), 'a key pressed in the menu is not played back into the fight');
      await key('Escape'); await page.mouse.click(12, 300); await wait(60); await key('Escape');
      const was = await page.evaluate(() => { const p = window.app.scene.world.player; return [p.x, p.y]; }); await ff(0.3);
      ok(await page.evaluate(([x, y]) => { const p = window.app.scene.world.player; return Math.hypot(p.x - x, p.y - y) < 60; }, was), 'nor is a click beside it');
    },
    async caption() {
      await fresh(); await jump('map', 1); await page.evaluate(() => window.square('patch')); await ff(2.2);
      const n = await page.evaluate(() => window.app.run.stats.mended);
      await page.evaluate(() => { const w = window.app.scene.world; w.script = null; for (const t of w.tears) t.dead = true; w.clear(); });
      await ff(1.2); await key('Escape'); await ff(2.5);
      for (let i = 0; i < 6 && (await layers()).length; i++) await key('Enter');
      await ff(2);
      ok((await scene()) === 'MapScene' && (await page.evaluate(() => window.app.run.stats.mended)) === n + 1, 'stopping while the caption is up keeps the square', [await scene(), await page.evaluate(() => window.app.run?.stats.mended), n]);
      ok(await page.evaluate((k) => JSON.parse(localStorage.getItem('whipstitch.run')).stats.mended === k, n + 1), 'and it is saved');
      // Looking away is not having had enough of it, and a click is.
      await jump('map', 1); await page.evaluate(() => window.square('patch')); await ff(2.2);
      await page.evaluate(() => { const w = window.app.scene.world; w.script = null; for (const t of w.tears) t.dead = true; w.pickups.length = 0; w.clear(); window.app.scene.o.caption = 'x'.repeat(180); window.app.scene.o.fresh = false; });
      const over = () => page.evaluate(() => { const s = window.app.scene; return s.constructor.name !== 'RoomScene' || s.done; });
      await ff(1.7); await page.evaluate(() => window.app.scene.pause(true)); await ff(0.3);
      ok(!(await over()), 'looking away does not put the caption away');
      await page.mouse.click(300, 200); await ff(0.15);
      ok(await over(), 'a click does, once it has been up for a moment');
    },
    async giveup() {
      await fresh(); await jump('map', 1); const n = await page.evaluate(() => window.game.meta.nights);
      await key('Escape'); await click('Give up'); await click('End'); await ff(1); await wait(300);
      for (let i = 0; i < 5; i++) await key('Enter');
      await ff(3);
      ok((await page.evaluate(() => window.game.meta.nights)) === n + 1, 'a night given up is counted once', [n, await page.evaluate(() => window.game.meta.nights), await scene()]);
      ok((await scene()) === 'BoxScene', 'Enter on the morning card goes on to the morning', await scene());
    },
    async rebind() {
      await fresh(); await jump('box'); await key('Escape'); await click('Settings'); await click('Controls');
      const keys = await page.evaluate(() => { const b = [...document.querySelectorAll('.keys')].at(-1), r = b.getBoundingClientRect(); b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
      await page.mouse.dblclick(keys[0], keys[1], { delay: 30 }); await wait(500);
      ok(await page.evaluate(() => window.app.settings.binds.lunge.includes('Mouse0') && !window.app.settings.binds.pause.includes('Mouse0')), 'a double click does not steal the left button', await page.evaluate(() => window.app.settings.binds));
      await page.keyboard.press('KeyF'); await wait(300);
      ok(await page.evaluate(() => window.app.settings.binds.pause[0] === 'KeyF'), 'a key pressed is the key bound', await page.evaluate(() => window.app.settings.binds.pause));
      await key('Escape'); await key('Escape'); await jump('map', 1); await page.evaluate(() => window.square('patch')); await ff(2.2); await key('KeyF');
      ok((await layers()).includes('Paused'), 'and works', await layers());
    },
    async saves() {
      await fresh();
      const code = await page.evaluate(() => { const s = window.app.settings; s.gentle = 3; s.textScale = 1.3; window.app.apply(); window.game.meta.nights = 6; window.game.save(); return btoa(JSON.stringify({ whipstitch: 1, meta: window.game.meta, settings: s })); });
      await fresh({ meta: JSON.stringify({ v: 1, nights: 3 }) });
      await click('Settings'); await click('Save'); await page.locator('.savebox').fill(code); await click('Restore'); await ff(2);
      ok(await page.evaluate(() => window.game.meta.nights === 6 && window.app.settings.gentle === 3 && window.app.settings.textScale === 1.3), 'a save brings its settings with it', await page.evaluate(() => [window.game.meta.nights, window.app.settings.gentle]));
      await fresh({ meta: '{"v":1,"nights":7,"words":null,"gallery":null,"buttons":"lots"}', run: '{"v":1}', settings: '{"binds":null,"master":0.4}' });
      ok((await scene()) === 'TitleScene' && (await page.evaluate(() => window.game.meta.nights === 7 && Array.isArray(window.game.meta.words) && window.app.settings.binds.lunge.length > 0)), 'a save with holes in it still opens');
      await fresh({ meta: '{"v":1,"nights":12,"words":["LINN' });
      ok(await page.evaluate(() => localStorage.getItem('whipstitch.meta.torn')?.includes('LINN')), 'a torn one is kept by');
    },
    // It got light on the last square, and somebody shut the lid before the morning card had come up. The night happened all the same.
    async late() {
      await fresh(); await jump('map', 1); const n = await page.evaluate(() => window.game.meta.nights);
      await page.evaluate(() => { const g = window.game.night, r = g.run; r.clock = 590; g.settled(r.squares.find((q) => q.state !== 'mended' && q.state !== 'hole')); });
      ok(await page.evaluate(() => window.game.night.run.over === 'dawn' && localStorage.getItem('whipstitch.run') !== null), 'a night that is over is kept until the morning');
      const save = await page.evaluate(() => ({ meta: localStorage.getItem('whipstitch.meta'), run: localStorage.getItem('whipstitch.run') }));
      await fresh(save); await click('Pick up'); await ff(2.5); await wait(500);
      ok((await page.evaluate(() => window.game.meta.nights)) === n + 1 && (await page.evaluate(() => localStorage.getItem('whipstitch.run') === null)), 'and is counted when somebody comes back for it', await page.evaluate(() => window.game.meta.nights));
      ok((await page.locator('.layer').count()) === 1, 'with its card', await layers());
      // Things in a save that are not called that any more, or never were.
      const odd = JSON.parse(save.run); odd.over = ''; odd.clock = 100; odd.needle = 'spoon'; odd.thread = 'string'; odd.squares[7].type = 'bus'; odd.squares[8].fabric = 'tin'; odd.squares[9].patch = 'nothing-of-the-kind'; odd.owe = { slip: 'knitting' };
      const box = JSON.parse(save.meta); box.needle = 'spoon'; box.pack = 'tin';
      await fresh({ meta: JSON.stringify(box), run: JSON.stringify(odd) }); await click('Pick up'); await ff(2.5);
      ok((await scene()) === 'MapScene' && (await page.evaluate(() => window.game.meta.needle === 'sharp' && window.app.run.needle === 'sharp')), 'a night with things in it that no longer exist can be picked up', await scene());
      await fresh({ meta: JSON.stringify(box), run: JSON.stringify({ ...odd, clock: 'late', hp: null }) }); await click('Pick up'); await ff(2.5);
      ok((await scene()) === 'BoxScene', 'and one that was never a night leads to the box', await scene());
    },
    // The other shelf (src/app/shelf.ts), with somebody standing in for claude.ai; and what is said where there is no shelf at all.
    async shelf() {
      const host = async (doc) => {
        await page.evaluate((d) => { sessionStorage.setItem('host', '1'); if (d === null) sessionStorage.removeItem('doc'); else if (d) sessionStorage.setItem('doc', d); }, doc);
        if (!host.on) { host.on = true; await page.addInitScript(() => {
          if (sessionStorage.getItem('refuse')) Storage.prototype.setItem = function (k, v) { if (this === window.localStorage) throw new DOMException('no', 'QuotaExceededError'); Object.getPrototypeOf(this); };
          if (!sessionStorage.getItem('host')) return;
          const ref = { get: async () => { if (sessionStorage.getItem('late')) await new Promise((r) => { window.answer = r; }); const s = sessionStorage.getItem('doc'), q = sessionStorage.getItem('stale'); if (q !== null) sessionStorage.setItem('stale', String(Number(q) - 1)); return { exists: !!s, data: () => (s ? JSON.parse(s) : undefined), metadata: { fromCache: q !== null && Number(q) <= 0 } }; }, set: async (d) => sessionStorage.setItem('doc', JSON.stringify(d)) };
          window.claude = { use: async (n) => (n === 'db' ? { doc: (p) => (p === 'data/users/u_test/box' ? ref : null) } : n === 'user' ? { id: async () => 'u_test' } : null) };
        }); }
      };
      const nights = () => page.evaluate(() => window.game.meta.nights), doc = () => page.evaluate(() => sessionStorage.getItem('doc'));
      await host(null); await fresh(); await wait(300);
      ok((await doc()) === null, 'an empty box is not carried anywhere');
      await page.evaluate(() => { window.game.meta.nights = 3; window.game.save(); }); await wait(4600);
      const kept = await doc();
      ok(kept !== null, 'what is written down is carried across to the other shelf');
      await fresh(); await wait(600); await ff(2);
      ok((await nights()) === 3 && (await layers()).length === 0, 'and is there on a machine that has never seen it', [await nights(), await layers()]);
      await page.evaluate((d) => sessionStorage.setItem('doc', d), kept.replace(/"at":\d+/, '"at":4102444800000'));
      await fresh({ meta: JSON.stringify({ v: 1, nights: 9 }), at: '5' }); await wait(900);
      ok((await layers()).includes('You have another box'), 'two boxes: somebody is asked', await layers());
      await click('Open that one'); await ff(2);
      ok((await nights()) === 3, 'and gets the one they said', await nights());
      const seed = await page.evaluate(() => window.game.meta.seed);
      await page.evaluate((d) => sessionStorage.setItem('doc', d), kept.replace(/"at":\d+/, '"at":7'));
      await fresh({ meta: JSON.stringify({ v: 1, seed, nights: 9 }), at: '4102444800000', level: '7' }); await wait(900);
      ok((await layers()).length === 0 && (await nights()) === 9, 'the same box as it was when they were last level is not mentioned', [await layers(), await nights()]);
      // Both of them have been gone on with since: then it is not for the game to say.
      await page.evaluate((d) => sessionStorage.setItem('doc', d), kept.replace(/"at":\d+/, '"at":7'));
      await fresh({ meta: JSON.stringify({ v: 1, seed, nights: 9 }), at: '4102444800000', level: '5' }); await wait(900);
      ok((await layers()).includes('You have another box'), 'one box, gone on with in two places: somebody is asked', await layers());
      // Gone on with on another machine, with nothing done here since it was last in step: that is only fetching it.
      const later = kept.replace(/"at":\d+/, '"at":4102444800000');
      await page.evaluate((d) => sessionStorage.setItem('doc', d), later);
      await fresh({ meta: JSON.stringify({ v: 1, seed, nights: 1 }), at: '5', level: '5' }); await wait(900); await ff(2);
      ok((await layers()).length === 0 && (await nights()) === 3, 'gone on with somewhere else: it is fetched, and nobody is asked', [await layers(), await nights()]);
      // This page was left open, and the box gone on with in the meantime; then somebody comes back here and does something.
      await page.evaluate((d) => sessionStorage.setItem('doc', d), kept.replace(/"at":\d+/, '"at":4102444800999'));
      await page.evaluate(() => { window.game.meta.nights = 4; window.game.save(); }); await wait(5200); await ff(0.5); await wait(600);
      ok((await layers()).includes('You have another box'), 'a page left open does not write over what was done since', await layers());
      await click('Keep this one'); await ff(1); await wait(500);
      ok(!(await doc()).includes('4102444800999') && (await nights()) === 4, 'unless somebody says so', await nights());
      // The same again, and now there is only an old copy of it to be had: that is not an answer, and it is asked for until there is one.
      await page.evaluate((d) => { sessionStorage.setItem('doc', d); sessionStorage.setItem('stale', '1'); window.game.shelf.constructor.patience = 5; }, kept.replace(/"at":\d+/, '"at":4102444800777'));
      await page.evaluate(() => { window.game.meta.nights = 5; window.game.save(); }); await wait(5200); await ff(0.5); await wait(600);
      await page.evaluate(() => { window.game.meta.nights = 6; window.game.save(); }); await wait(4600);
      ok((await doc()).includes('4102444800777') && (await layers()).length === 0, 'an old copy is not an answer: nothing is written over it, and nobody is asked about it', await layers());
      await page.evaluate(() => sessionStorage.removeItem('stale')); await wait(700); await ff(0.5); await wait(700);
      ok((await layers()).includes('You have another box'), 'and when it can be read, somebody is', await layers());
      await click('Keep this one'); await ff(1); await wait(500);
      ok(!(await doc()).includes('4102444800777') && (await nights()) === 6, 'and that settles it', await nights());
      // It can take its time. A first evening begun while it does is not the newer box, and hiding the page while the question is up answers nothing.
      const far = kept.replace(/"at":\d+/, '"at":4102444800000');
      await page.evaluate((d) => { sessionStorage.setItem('doc', d); sessionStorage.setItem('late', '1'); }, far);
      await fresh(); await page.waitForFunction(() => window.answer, null, { timeout: 20000 }); await page.evaluate(() => window.game.setOut(true)); await ff(2.6);
      await page.evaluate(() => { sessionStorage.removeItem('late'); window.answer(); }); await wait(500); await ff(0.5); await wait(900);
      ok((await doc()) === far, 'a night begun before the shelf has answered writes nothing over it');
      ok((await layers()).includes('You have another box'), 'and somebody is asked, once she is out of the fight', await layers());
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }); await wait(300);
      ok((await doc()) === far, 'looking away is not an answer');
      await click('Open that one'); await ff(2);
      ok((await nights()) === 3 && (await scene()) === 'TitleScene' && (await layers()).length === 0, 'then it is that one, and the evening that was begun is gone', [await nights(), await scene(), await layers()]);
      // The question was up, the page was closed on it, and the other one was played on: it is asked again, not answered for them.
      await page.evaluate((d) => { sessionStorage.setItem('doc', d.replace(/"at":\d+/, '"at":7')); }, far);
      await fresh({ meta: JSON.stringify({ v: 1, nights: 1 }), at: '4102444800000' }); await wait(900);
      ok((await layers()).includes('You have another box'), 'a younger box with more nights in it is another box', await layers());
      await click('Keep this one'); await ff(1); await wait(500);
      ok((await doc()) !== far && (await nights()) === 1, 'and can be thrown away, but only by somebody who said so', await nights());
      // Unpicked here is unpicked there.
      await click('Settings'); await click('Save', true); await click('Unpick it all'); await wait(500); await page.evaluate(() => [...document.querySelectorAll('.panel button')].filter((b) => /Unpick|All of it/.test(b.textContent)).at(-1).click()); await ff(1); await wait(700);
      await fresh(); await wait(700); await ff(1);
      ok((await nights()) === 0 && (await layers()).length === 0, 'a box that was unpicked does not come back from the other shelf', [await nights(), await layers()]);
      await page.evaluate(() => { sessionStorage.clear(); sessionStorage.setItem('refuse', '1'); });
      await page.reload(); await page.waitForFunction(() => window.app?.scene, null, { timeout: 60000 }); await api.manual(); await ff(1.2); await wait(400);
      ok((await layers()).includes('Nowhere to put things'), 'where nothing can be kept, somebody says so', await layers());
      await page.evaluate(() => sessionStorage.clear()); await page.reload(); await page.waitForFunction(() => window.app?.scene, null, { timeout: 60000 }); await api.manual();
    },
    // Two pins that are good for one go a night. Neither is spent on a hit that came to nothing.
    async pins() {
      await fresh(); await jump('map', 1);
      await page.evaluate(() => { const r = window.game.night.run; r.pins = ['duck', 'safety']; r.seen = []; }); await page.evaluate(() => window.square('patch')); await ff(2.4);
      const string = () => page.evaluate(() => { const w = window.app.scene.world, p = w.player; w.script = null; w.hazards = []; for (const e of w.enemies) e.dead = true; p.state = 'free'; p.hurtT = 9; p.x = p.px = -40; p.y = p.py = 0; p.charges = 3; for (const x of [20, 60]) { const e = w.spawn('lint', x, 0); e.stun = 9; } const i = { mx: 0, my: 0, ax: 1, ay: 0, lunge: true, pull: false, notion: false, assist: 0, reach: 170 }; w.step(i); i.lunge = false; for (let k = 0; k < 50; k++) w.step(i); return w.thread.beads.length; });
      const hit = (hp, shield = 0) => page.evaluate(([hp, shield]) => { const w = window.app.scene.world, p = w.player; p.iframes = 0; p.state = 'free'; p.hp = hp; p.shield = shield; w.hurt(1, p.x + 20, p.y); return { seen: window.game.night.run.seen.filter((s) => s.startsWith('pin.')).join(' '), beads: w.thread.beads.length, hp: p.hp }; }, [hp, shield]);
      const n = await string(); ok(n >= 2, 'two things on a thread', n);
      await page.evaluate(() => { window.app.settings.strongThread = true; });
      let h = await hit(5); ok(h.seen === '' && h.beads === n, 'a thread that would have held anyway does not need him', h);
      await page.evaluate(() => { window.app.settings.strongThread = false; });
      h = await hit(5); ok(h.seen === 'pin.duck' && h.beads === n, 'him with the duck has hold of it, once', h);
      h = await hit(5); ok(h.beads === 0, 'and only once', h);
      h = await hit(1, 2); ok(!h.seen.includes('safety') && h.hp === 1, 'padding that takes a hit saves the safety pin', h);
      h = await hit(1); ok(h.seen.includes('safety') && h.hp === 2, 'and then it is what keeps her together', h);
    },
    // A coat takes three. For tonight, and for a price, one more of them can be held on by hand.
    async held4() {
      await fresh(); await jump('box');
      await page.evaluate(() => { const m = window.game.meta; m.pins = ['pearl', 'glass', 'brass', 'safety', 'hat', 'drawing', 'hair']; m.worn = ['glass', 'brass', 'safety']; m.held = 0; m.buttons = 1000; m.nights = 12; m.talked.pomfret = 12; m.said.pomfret = [12, 99]; m.hanging = null; void window.game.visit('pomfret'); }); await wait(300);
      for (let i = 0; i < 30 && !(await page.locator('.choose .choice').count()); i++) await key('Enter', 150);
      const pick = async (t) => { await settled(); await page.evaluate((t) => { const b = [...document.querySelectorAll('.choice')].find((e) => e.textContent.trim().startsWith(t)); b.scrollIntoView({ block: 'center' }); }, t); await wait(60); await click(t); await settled(); };
      await pick('Have one more'); await pick('Hairpin');
      const m = () => page.evaluate(() => { const m = window.game.meta; return { b: m.buttons, held: m.held, worn: m.worn.join() }; });
      let a = await m(); ok(a.b === 600 && a.held === 1 && a.worn === 'glass,brass,safety,hair', 'four hundred buttons for a fourth', a);
      await click('Done'); await page.evaluate(() => window.game.setOut(false)); await ff(3); a = await m();
      const on = await page.evaluate(() => window.game.night.run.pins.join()); ok(on === 'glass,brass,safety,hair' && a.held === 0 && a.worn === 'glass,brass,safety', 'it is on her tonight, and only tonight', { on, ...a });
      // Up the ladder and down again is not a night, and what was paid for one is not gone. And they do what they do on every kind of night.
      await key('Escape'); await wait(400); await click('Give up'); await wait(500); await page.evaluate(() => [...document.querySelectorAll('.layer:last-of-type button')].at(-1).click()); await wait(400); await ff(2);
      a = await m(); ok((await scene()) === 'BoxScene' && a.b === 600 && a.held === 1 && a.worn === 'glass,brass,safety,hair', 'a night that was not one gives it back', { scene: await scene(), layers: await layers(), ...a });
      await page.evaluate(() => { window.app.ui.clear(); void window.game.nightShift(); }); await wait(400); await pick('Sleepless'); await ff(3);
      const r = await page.evaluate(() => { const r = window.game.night?.run; return r ? { mode: r.mode, hp: r.hp, max: r.hpMax, pins: r.pins.join(), held: window.game.meta.held } : null; });
      ok(r?.mode === 'sleepless' && r.max === 7 && r.hp === 7 && r.pins === 'glass,brass,safety,hair' && r.held === 0, 'a pin does what it does on a night that does not end as well', r);
    },
    // In the box somebody with a mouse points at whoever they want to talk to. She goes over, round whatever is in the way.
    async point() {
      for (const [who, x, y] of [['pomfret', -455, -90], ['tin', 395, 85], ['agnes', -330, 120], ['quilt', 0, -270]]) {
        await fresh(); await jump('box');
        const at = await page.evaluate(([x, y]) => window.app.toScreen(x, y), [x, y]);
        await page.mouse.move(at[0], at[1]); await ff(0.15);
        ok((await page.evaluate(() => window.app.canvas.style.cursor)) === 'pointer', `${who} can be pointed at`);
        await page.mouse.click(at[0], at[1]);
        for (let i = 0; i < 16 && !(await page.locator('.layer').count()); i++) { await ff(0.4); await wait(40); }
        ok((await page.locator(who === 'quilt' ? '.choose, .panel' : '.talk, .choose').count()) > 0 && (await page.evaluate(() => window.app.scene.world.thread.strokes.length)) === 0, `and she goes over to ${who}, without a needle`, [await layers(), await page.evaluate(() => [Math.round(window.app.scene.world.player.x), Math.round(window.app.scene.world.player.y)])]);
      }
    },
    // A night that does not get light: one quilt is folded, held up, and there is another underneath. And what is said over the map does not lie there for ever.
    async endless() {
      await fresh(); await jump('map', 3);
      await page.evaluate(() => { const g = window.game, r = g.night.run; r.mode = 'sleepless'; r.folded = []; r.quilts = 0; for (const q of r.squares) if (q.state === 'mended' && q.patch && (q.c + q.r) % 3 === 0) q.level = 2; r.seams = 4; r.over = 'finished'; window.app.ui.clear(); g.night.map(); });
      for (let i = 0; i < 20 && !(await layers()).length; i++) { await ff(0.3); await wait(80); }
      ok((await layers()).length > 0 && (await button('And another one')) !== null, 'it is held up, and has a name', await layers());
      await click('And another one'); await ff(1.2); await wait(200); await ff(1.2);
      const at = () => page.evaluate(() => ({ scene: window.app.scene.constructor.name, quilts: window.app.run.quilts, folded: window.app.run.folded.length, heap: document.querySelectorAll('.nightbar .heap canvas').length, clock: document.querySelectorAll('.nightbar .thread, .nightbar .time').length, under: document.querySelectorAll('.nightbar .under canvas').length }));
      const a = await at(); ok(a.scene === 'MapScene' && a.quilts === 1 && a.folded > 0 && a.heap === 1 && a.clock === 0 && a.under > 0, 'then there is another one, a pile, and no clock', a);
      await page.evaluate(() => window.square('patch')); await ff(2.4);
      ok((await page.evaluate(() => document.querySelectorAll('.strip .under').length)) === a.folded, 'and what is folded underneath lies along the hem with the rest', await page.evaluate(() => document.querySelectorAll('.strip .worn').length));
      await fresh(); await jump('map', 1); await ff(3);
      const tip = () => page.evaluate(() => document.querySelector('.maptip')?.textContent ?? '');
      const was = await tip(); await ff(15);
      // (It fades by the clock on the wall, and this machine may be busy.)
      for (let i = 0; i < 20 && (await tip()) !== ''; i++) await wait(300);
      ok(was !== '' && (await tip()) === '', 'what is said over the map goes away again', [was, await tip()]);
    },
    // The quiet squares: whatever has been chosen is had once, however suddenly somebody has to go.
    async quiet() {
      const night = () => page.evaluate(() => { const r = window.game.night.run; return { hp: r.hp, buttons: r.buttons, mended: r.squares.filter((q) => q.state === 'mended').length }; });
      const card = async () => { for (let i = 0; i < 14 && !(await page.locator('.choose').count()); i++) { await ff(0.5); await wait(60); } await settled(); };
      await fresh(); await jump('map', 1); await page.evaluate(() => { window.game.night.run.hp = 3; });
      const was = await night();
      await page.evaluate(() => window.square('tea')); await ff(0.5); await key('Escape'); await ff(3); await wait(200);
      ok((await layers()).join() === 'Paused', 'pausing on the way in to the tea stops the way in', await layers());
      await key('Escape'); await card(); await key('Enter', 60); await ff(0.3); await key('Escape'); await click('Save and stop'); await ff(2);
      ok((await scene()) === 'TitleScene', 'and she can be left with her chin in the cup', await scene());
      // The things themselves can be pointed at, and not only their names on the card.
      await jump('map', 1); await page.evaluate(() => window.square('tea')); await card(); await ff(0.6);
      const tin = await page.evaluate(() => window.app.scene.spots().find((q) => q.i === 2)); await page.mouse.move(tin.x, tin.y, { steps: 3 }); await ff(0.1);
      ok(await page.evaluate(() => window.app.scene.at === 2 && document.activeElement?.textContent.startsWith('Pocket a biscuit')), 'pointing at the biscuit tin is pointing at the biscuit', await page.evaluate(() => [window.app.scene.at, document.activeElement?.textContent]));
      const pence = await page.evaluate(() => window.app.run.buttons); await page.mouse.click(tin.x, tin.y); await wait(120);
      ok((await page.evaluate(() => window.app.run.buttons)) === pence + 10, 'and clicking on it takes one');
      await page.evaluate(() => { window.app.ui.clear(); window.game.night.gone = true; });
      // Called away while she is still walking in, at every sort of moment: nobody asks the front door whether it would like a biscuit.
      for (const at of [0.75, 0.9, 1.05]) {
        await jump('map', 1); await page.evaluate(() => window.square('tea')); await ff(at); await key('Escape', 120);
        if ((await layers()).includes('Paused')) await click('Save and stop'); await ff(2); await wait(150); await ff(0.5);
        ok((await scene()) !== 'TitleScene' || (await layers()).length === 0, `nothing is asked over the title (left after ${at} s)`, await layers());
        if ((await layers()).length) await page.evaluate(() => window.app.ui.clear());
      }
      await fresh(); await jump('map', 1); await page.evaluate(() => { window.game.night.run.hp = 3; }); await page.evaluate(() => window.square('tea')); await card(); await key('Enter', 60); await ff(0.3); await key('Escape'); await click('Save and stop'); await ff(2);
      await click('Pick up'); await ff(2.6); await wait(200);
      const now = await night();
      ok(now.hp > was.hp && now.mended === was.mended + 1, 'the tea was had, once, and the square is mended', [was, now]);
      ok((await scene()) === 'MapScene', 'and it is the map that comes up', await scene());
    },
    // The first whole quilt: she walks off the top of it, somebody comes in the morning, and all of it is on the wall afterwards.
    async whole() {
      await fresh(); await jump('map', 3);
      await page.evaluate(() => { const g = window.game, m = g.meta, n = g.night; m.full = 0; m.words = []; m.done = false; m.gallery = []; m.nights = 6; n.run.seams = 4; n.run.over = 'finished'; n.save(); n.map(); }); await ff(3);
      const sewn = await page.evaluate(() => window.game.night.run.squares.filter((q) => q.state === 'mended').length);
      for (let i = 0; i < 40 && (await scene()) === 'LastSquare'; i++) { await page.evaluate(() => { window.app.scene.walked = 999; window.app.input.press('KeyE'); }); await ff(2); }
      ok((await scene()) === 'DawnScene', 'past the last square it gets light', await scene());
      for (let i = 0; i < 60 && (await scene()) === 'DawnScene' && !(await layers()).length; i++) await ff(3);
      const q = await page.evaluate(() => { const g = window.game.meta.gallery[0]; return g ? { n: g.squares.length, end: g.end } : null; });
      ok(q?.n === sewn && q.end === 'finished', 'and the quilt that is kept is the quilt that was sewn', [q, sewn, await layers()]);
      // What is new is said there and then. (About leaving threads hanging nobody has said a word to her yet.)
      const card = async () => (await page.evaluate(() => [document.querySelector('.morning .cross')?.textContent ?? '', document.querySelector('.morning')?.textContent ?? '']));
      let [c, all] = await card(); ok(/new cross/.test(c) && /1 of 56/.test(c) && !/Unwin/.test(all), 'its cross on the chart is sewn on in front of her', [c, all.slice(0, 300)]);
      await fresh(); await jump('map', 3);
      await page.evaluate(() => { const g = window.game, m = g.meta, r = g.night.run; Object.assign(m, { done: true, maxLoose: 3, chart: { 'sharp/cotton': 2 } }); r.needle = 'sharp'; r.thread = 'cotton'; r.mode = 'night'; r.looseThreads = 3; r.stats.hurt = 9; r.clock = 590; r.seams = 4; r.over = 'finished'; g.morning(r, ''); }); await wait(500);
      [c, all] = await card(); ok(/worked closer/.test(c) && /with 3 left/.test(c) && /It was 1 before/.test(c), 'one that was there already is worked closer', c);
      ok(/found you another/.test(all) && /Dry Rot/.test(all), 'and what Mr. Unwin has found is named', all.slice(0, 500));
      await fresh(); await jump('map', 3);
      await page.evaluate(() => { const g = window.game, m = g.meta, r = g.night.run; Object.assign(m, { done: true, maxLoose: 3, chart: { 'sharp/cotton': 4 } }); r.mode = 'night'; r.needle = 'sharp'; r.thread = 'cotton'; r.looseThreads = 1; r.seams = 4; r.over = 'finished'; g.morning(r, ''); }); await wait(500);
      [c, all] = await card(); ok(!c && !/Unwin/.test(all), 'and where nothing is new nothing is said', [c, all.slice(0, 300)]);
    },
    // Escape stops the game, and does not say no to anything that cannot be asked again. Stopping there clears the table; and it is all there to come back to.
    // The page beside the buttons is long, and there is nothing on it to press. Down is still down the buttons; and after the last of them, down the page.
    async downpage() {
      await fresh(); await jump('map', 2); await page.evaluate(() => window.game.pause('patches')); await wait(500);
      const on = () => page.evaluate(() => document.activeElement?.textContent ?? ''), top = () => page.evaluate(() => Math.round([...document.querySelectorAll('.layer .scroll')].reduce((a, e) => Math.max(a, e.scrollTop), 0)));
      const names = []; for (let i = 0; i < 4; i++) { names.push(await on()); await page.evaluate(() => window.app.ui.action('down')); await wait(60); }
      ok(names[0] === 'Carry on' && names[1] === 'Settings' && new Set(names).size === 4, 'down goes down the buttons', names);
      const last = await on(), was = await top(); for (let i = 0; i < 3; i++) { await page.evaluate(() => window.app.ui.action('down')); await wait(250); }
      ok((await on()) === last && (await top()) > was, 'and then down the page', [last, await on(), was, await top()]);
      await page.evaluate(() => window.app.ui.action('up')); await wait(60); ok((await on()) !== last, 'and up again', [last, await on()]);
      // Where the buttons are underneath, down moves what is above them.
      await fresh(); await jump('map', 3); await page.evaluate(() => { window.app.settings.textScale = 1.3; window.app.apply(); const g = window.game, r = g.night.run; Object.assign(g.meta, { chart: {}, maxLoose: 3, done: true, patches: [] }); r.mode = 'night'; r.looseThreads = 3; r.stats.hurt = 1; r.clock = 300; r.seams = 4; r.over = 'finished'; g.morning(r, ''); }); await wait(700);
      const body = () => page.evaluate(() => { const b = document.querySelector('.morning .body'); return [b.scrollTop, b.scrollHeight - b.clientHeight]; }), b0 = await body(); await page.evaluate(() => window.app.ui.action('down')); await wait(300); const b1 = await body();
      await page.evaluate(() => window.app.ui.action('up')); await wait(300); const b2 = await body();
      ok(b0[1] > 0 && b1[0] > 0 && b2[0] < b1[0], 'down moves the page over the buttons, and up moves it back', [b0, b1, b2]);
    },
    // Her last picture is something that happens, and it is over before the front door comes up again.
    async lastpicture() {
      await fresh(); await jump('epilogue'); const at = () => page.evaluate(() => { const s = window.app.scene; return { scene: s.constructor.name, laid: s.laid?.filter((k) => k > 0.9).length, stuck: s.stuck, night: s.night, bare: s.pose?.bare, line: s.line2, awake: Array.isArray(s.awake) ? s.awake.filter((k) => k > 0.9).length : null }; });
      const till = async (f, max) => { for (let t = 0; t < max; t += 1) { const q = await at(); if (f(q)) return q; await ff(1, 0.1); } return at(); };
      let q = await till((s) => s.laid === 6, 34); ok(q.laid === 6 && q.night === 0, 'six scraps by daylight', q);
      q = await till((s) => s.stuck && s.night >= 1, 12); ok(q.stuck && q.night >= 1 && q.bare, 'the needle is left standing in it at night', q);
      q = await till((s) => s.awake === 6, 16); ok(q.awake === 6 && !q.bare && q.line === 1 && !q.stuck, 'and she has taken it, and been through the lot', q);
      q = await till((s) => s.scene === 'TitleScene', 14); ok(q.scene === 'TitleScene', 'and then there is the front door', q);
    },
    async quietly() {
      const open = async (kind, band) => { await fresh(); await jump('map', band); await page.evaluate((k) => { window.app.run.buttons = 900; window.game.night.save(); window.square(k); }, kind); for (let i = 0; i < 20 && !(await page.locator('.choose').count()); i++) { await ff(0.6); await wait(100); } await wait(700); };
      for (const [kind, band] of [['tea', 1], ['stall', 0], ['keepsake', 1]]) {
        await open(kind, band); ok((await page.locator('.choose').count()) === 1, `${kind}: somebody asks`, await layers());
        await key('Escape'); await wait(500); ok((await layers()).includes('Paused') && (await page.locator('.choose').count()) === 1, `${kind}: Escape is the pause`, await layers());
        await key('Escape'); await wait(500); ok(!(await layers()).includes('Paused') && (await page.locator('.choose').count()) === 1, `${kind}: and Escape again is the end of it, with nothing decided`, await layers());
        if (kind === 'stall') { await page.evaluate(() => [...document.querySelectorAll('.choose .choice')].find((b) => /mushroom|Pattern Slip/.test(b.textContent) && !b.disabled)?.click()); await wait(300); await ff(1); for (let i = 0; i < 6 && !(await page.locator('.choose').count()); i++) { await key('Enter'); await wait(500); await ff(0.4); } await wait(500); }
        const paid = await page.evaluate(() => window.app.run.buttons);
        await key('Escape'); await wait(500); await page.evaluate(() => [...document.querySelectorAll('.layer button')].find((b) => /Save and stop/i.test(b.textContent)).click()); await wait(400); await ff(1.6);
        ok((await scene()) === 'TitleScene' && !(await page.locator('.layer').count()), `${kind}: stopping there leaves nothing lying about`, [await scene(), await layers()]);
        await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Pick up/i.test(b.textContent)).click()); await wait(300); await ff(2.4);
        const now = await page.evaluate((k) => ({ scene: window.app.scene.constructor.name, open: window.app.run.squares.some((q) => q.type === k && q.state !== 'mended'), buttons: window.app.run.buttons, sold: window.app.run.squares.flatMap((q) => q.sold ?? []).length }), kind);
        ok(now.scene === 'MapScene' && now.open && now.buttons === paid && (kind !== 'stall' || (paid < 900 && now.sold === 1)), `${kind}: and it is still there to go back to, less what has been sold`, now);
      }
    },
    async pad() {
      await fresh();
      await page.evaluate(() => { window.pad = { connected: true, mapping: 'standard', id: 'test', index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.pad]; });
      const press = async (i) => { await page.evaluate((k) => { window.pad.buttons[k] = { pressed: true, value: 1 }; }, i); await ff(0.1); await page.evaluate((k) => { window.pad.buttons[k] = { pressed: false, value: 0 }; }, i); await ff(0.1); await wait(320); };
      await jump('map', 1); await page.evaluate(() => window.square('tea'));
      for (let i = 0; i < 12 && !(await page.locator('.choose').count()); i++) { await ff(0.6); await wait(100); }
      await wait(600);
      await press(9);
      ok((await layers()).join() === 'Tea,Paused', 'Start is the pause, in the middle of a question as well', await layers());
      await wait(400); await press(1);
      ok((await layers()).join() === 'Tea', 'B is back to the question', await layers());
      await wait(400); await press(13); await press(13); await press(0);
      for (let i = 0; i < 12 && (await scene()) !== 'MapScene'; i++) await ff(0.6);
      await ff(1.5);
      ok((await scene()) === 'MapScene' && !(await layers()).includes('Tea'), 'and the question can be answered', [await scene(), await layers()]);
      await press(9);
      ok((await layers()).includes('Paused'), 'Start pauses on the map', await layers());
      await press(5); await wait(100);
      const top = () => page.evaluate(() => document.querySelector('.panel .scroll')?.scrollTop ?? -1);
      await page.evaluate(() => { window.pad.axes[3] = 1; }); await ff(0.7); await page.evaluate(() => { window.pad.axes[3] = 0; });
      ok((await top()) > 0, 'the right stick turns the page', await top());
    },
    // The very first minute, on a keyboard: whatever wakes her, doing as one is told has to work.
    async spacebar() {
      await fresh(); await ff(1.4); const say = () => page.evaluate(() => document.querySelector('.prompt')?.textContent ?? ''), on = () => page.evaluate(() => window.app.scene.w?.thread.beads.length ?? -1);
      await key('Space'); await ff(0.6); ok(/Left click or J/.test(await say()), 'it says both, until it knows', await say());
      const n = []; for (let i = 0; i < 3; i++) { await key('KeyJ', 40); await ff(0.8, 0.033); n.push(await on()); }
      ok(n[0] >= 1 && n[2] >= 3 && /Space/.test(await say()), 'J goes through a letter, and through another', [n, await say()]);
      await key('Space'); await ff(4); ok((await scene()) !== 'TitleScene', 'and the space bar pulls it tight', await scene());
    },
    async front() {
      // Coming back, with nothing but a keyboard; and then with nothing but a pad.
      await fresh(); await jump('map', 1); await page.evaluate(() => window.game.night.save());
      const back = async () => { await page.reload(); await page.waitForFunction(() => window.app?.scene, null, { timeout: 60000 }); await api.manual(); await ff(2.2); await wait(120); };
      const on = () => page.evaluate(() => document.activeElement?.textContent ?? '');
      await back();
      ok(/Pick up/.test(await on()), 'the title has a hand on its first button', await on());
      await key('ArrowRight', 80);
      ok(/sewing box/.test(await on()), 'the arrows go along the title', await on());
      await key('ArrowLeft', 80); await key('Enter', 80); await ff(2.6);
      ok((await scene()) === 'MapScene', 'Enter picks a night up', await scene());
      await back();
      const plug = (n) => page.evaluate((n) => { const pad = (index) => ({ connected: true, mapping: 'standard', id: `pad ${index}`, index, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }); window.pads = Array.from({ length: n }, (_, i) => pad(i)); navigator.getGamepads = () => window.pads; }, n);
      const press = async (i, k = 0) => { await page.evaluate(([i, k]) => { window.pads[k].buttons[i] = { pressed: true, value: 1 }; }, [i, k]); await ff(0.1); await page.evaluate(([i, k]) => { window.pads[k].buttons[i] = { pressed: false, value: 0 }; }, [i, k]); await ff(0.1); await wait(60); };
      await plug(1); await press(15);
      ok(/sewing box/.test(await on()), 'the d-pad goes along the title', await on());
      await press(14); await press(0); await ff(2.6);
      ok((await scene()) === 'MapScene', 'A picks a night up', await scene());
      // Two pads on the sofa: the one in somebody's hands is the one that counts.
      await plug(2); await page.evaluate(() => window.square('patch')); await ff(2.4);
      const x = () => page.evaluate(() => window.app.scene.world.player.x);
      const was = await x(); await page.evaluate(() => { window.pads[0].axes[0] = 1; }); await ff(0.5); await page.evaluate(() => { window.pads[0].axes[0] = 0; });
      ok((await x()) - was > 30, 'the first of two pads moves her', (await x()) - was);
      // Some pages are not allowed to ask about pads at all.
      await page.evaluate(() => { navigator.getGamepads = () => { throw new Error('not here'); }; });
      const t = await page.evaluate(() => window.app.scene.world.t); await ff(0.5);
      ok((await page.evaluate(() => window.app.scene.world.t)) > t, 'and where one may not ask, the night goes on without');
    },
    async halfway() {
      // A fight left in the middle begins again from the start, but what it has cost it has cost. One that has been lost is lost, whatever is done with the window.
      await fresh(); await jump('map', 1);
      await page.evaluate(() => { const r = window.app.run; r.notions = ['chalk', 'tape']; r.hp = 5; window.game.night.save(); window.square('patch'); }); await ff(2.4);
      const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('whipstitch.run') ?? 'null'));
      // (The telephone rings, and the browser puts the whole thing away.)
      await page.evaluate(() => { const w = window.app.scene.world; w.player.iframes = w.player.shield = 0; w.hurt(1, w.player.x + 5, w.player.y); }); await ff(0.4);
      ok((await kept()).hp === 5 && (await page.evaluate(() => window.app.scene.world.player.hp)) < 5, 'a window that shuts by itself costs nothing', (await kept()).hp);
      await page.evaluate(() => { const r = window.app.run, w = window.app.scene.world; w.player.hp = 2; w.notion?.(); r.stats.pulls += 9; window.game.night.save(); });
      const half = await kept();
      ok(half.hp === 2 && half.notions.length === 1 && half.stats.pulls === 0 && half.stats.hurt === 3, 'stopping in the middle of a fight begins it again, and does not undo it', [half.hp, half.notions, half.stats.pulls, half.stats.hurt]);
      await page.evaluate(() => { const w = window.app.scene.world; w.player.hp = 1; w.player.iframes = w.player.shield = 0; w.hurt(9, w.player.x + 5, w.player.y); }); await ff(0.4);
      ok((await kept())?.over === 'fell', 'a lost fight cannot be taken back by shutting the window', (await kept())?.over);
      // And something that will not open does not leave anybody in the dark.
      await page.evaluate(() => { console.error = () => undefined; window.app.go(() => { throw new Error('a dropped stitch'); }); }); await ff(1.4); await wait(80);
      ok((await scene()) === 'TitleScene' && (await layers()).includes('A dropped stitch'), 'back to the front door, with a word about it', [await scene(), await layers()]);
    },
    async upright() {
      const was = page.viewportSize();
      await fresh(); await page.setViewportSize({ width: 390, height: 844 }); await ff(0.2);
      const box = await page.evaluate(() => { const c = document.createElement('div'); c.className = 'caption story'; c.textContent = 'The last square. White linen, and a great many very small holes.'; window.app.ui.root.append(c); const r = c.getBoundingClientRect(); c.remove(); return { w: r.width, h: r.height, l: r.left, r: r.right }; });
      ok(box.w > 280 && box.h < 130 && box.l >= 0 && box.r <= 390, 'a caption uses the width of an upright phone', box);
      await page.setViewportSize(was); await ff(0.2);
    },
    // The one thing in the story that is hers to choose: it is the word that was clicked, wherever she was standing and whatever hangs in between.
    async words() {
      await fresh();
      const said = [['YOU', 'HOME', 'SUPPER'], ['RINGHER', 'WRITETOHER', 'ASKHER'], ['ANYWAY', 'FIRST', 'TONIGHT']], got = [];
      for (const n of [0, 1, 2]) for (const j of [0, 1, 2]) {
        await page.evaluate(() => window.app.ui.clear()); await jump('word', n + 2);
        for (let i = 0; i < 30 && !(await page.evaluate(() => window.app.scene.tags?.length === 3)); i++) await ff(0.5);
        await ff(0.7);
        const at = await page.evaluate((j) => { const t = window.app.scene.tags[j]; return window.app.toScreen(t.x, t.y); }, j);
        await page.mouse.move(at[0], at[1]); await wait(20); await page.mouse.click(at[0], at[1]);
        let word = ''; for (let i = 0; i < 20 && !word; i++) { await ff(0.3); word = await page.evaluate(() => window.app.scene.w.props.filter((p) => p.def.id === 'story-letter' && !p.dead).map((p) => String.fromCharCode(p.n.ch)).join('')); }
        got.push(word);
      }
      ok(got.join() === said.flat().join(), 'whichever word is clicked is the word that is sewn', got);
    },
    // Two thumbs and no pointer, on glass held upright, at the smallest picture there is.
    async thumbs() {
      const was = page.viewportSize(), cdp = await page.context().newCDPSession(page);
      const t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const press = async (x, y, ms, dx = 0) => { await t('touchStart', x, y); for (const e = Date.now() + ms; Date.now() < e; ) { await ff(0.05); await wait(15); } if (dx) await t('touchMove', x + dx, y); await t('touchEnd'); await ff(0.1); };
      await fresh(); await page.setViewportSize({ width: 360, height: 800 }); await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
      await jump('map', 2);
      await page.evaluate(() => { window.app.settings.quality = 'low'; window.app.apply(); window.app.resize(); const g = window.game.night, q = g.run.squares.find((q) => q.state !== 'mended' && Math.floor(q.r / 3) === 2); q.type = 'patch'; q.rule = ''; q.seed = 3 * 7919; g.enter(q); }); await ff(3);
      const at = () => page.evaluate(() => { const w = window.app.scene.world, p = w.player; return { n: w.lunges ?? w.thread.strokes.length, x: p.x, y: p.y, s: window.app.toScreen(p.x, p.y), w: w.arena.w, h: w.arena.h }; });
      const calm = () => page.evaluate(() => { const w = window.app.scene.world, p = w.player; window.app.input.touches.length = 0; for (const e of w.enemies) e.dead = true; w.tears.forEach((q) => { q.spawnT = Infinity; }); w.script = null; w.thread.strokes.length = 0; p.charges = 9; p.x = p.px = 0; p.y = p.py = 0; p.hp = 9; p.state = 'free'; });
      let a = await at(); ok(a.h > a.w, 'a long square stands on end', a);
      for (const [dx, dy, what] of [[-90, 0, 'left of her'], [60, -80, 'above her'], [40, 90, 'below her']]) {
        await calm(); await ff(1.2); a = await at();
        await press(a.s[0] + dx, a.s[1] + dy, 40); await ff(0.6);
        const b = await at(), off = Math.abs(Math.atan2(Math.sin(Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(dy, dx)), Math.cos(Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(dy, dx))));
        ok(Math.hypot(b.x - a.x, b.y - a.y) > 60 && off < 0.3, `a tap ${what} is a lunge that way`, [Math.round((off * 180) / Math.PI), Math.round(b.x - a.x), Math.round(b.y - a.y)]);
      }
      await calm(); await ff(0.6); a = await at(); await press(40, 600, 700); await ff(0.4);
      ok(Math.hypot((await at()).x - a.x, (await at()).y - a.y) < 5, 'a thumb resting on the left is only resting');
      const drawn = () => page.evaluate(() => window.app.scene.world.thread.strokes.length);
      await calm(); await ff(0.6); await press(290, 300, 1500); ok((await drawn()) === 1, 'a finger that stays down is one lunge, and then it is resting', await drawn());
      await page.evaluate(() => { window.app.settings.holdThumb = true; window.app.apply(); }); await calm(); await ff(0.6); await press(290, 300, 1500); ok((await drawn()) > 1, 'unless it has been asked to go on', await drawn());
      await page.evaluate(() => { window.app.settings.holdThumb = false; window.app.apply(); }); await calm(); await page.evaluate(() => { const w = window.app.scene.world, p = w.player; p.y = p.py = w.arena.h / 2 - 60; }); await ff(2);
      const foot = await page.evaluate(() => { const r = document.querySelector('.tpull').getBoundingClientRect(); return [r.right + 10, r.bottom - 6]; }); await press(foot[0], foot[1], 80); ok((await drawn()) === 0, 'and the dark beside the button is not cloth', await drawn());
      const tap = async (text) => { await settled(); const b = await button(text); if (!b) return ok(false, `no button "${text}"`); await t('touchStart', b[0], b[1]); await t('touchEnd'); await wait(400); await ff(0.1); };
      await page.evaluate(() => window.app.scene.pause?.()); await wait(300); await ff(0.1); await tap('Settings'); await tap('Controls');
      ok((await page.locator('.glass').count()) === 1 && (await page.locator('.key').count()) === 0, 'Settings talks about thumbs, and not about keys');
      const side = () => page.evaluate(() => document.querySelector('.tpull').getBoundingClientRect().left < 180), right = await side();
      await page.evaluate(() => { window.app.settings.lefty = true; window.app.apply(); }); ok(!right && (await side()), 'and the button changes hands');
      // What costs something is asked about once, and bought the second time.
      await page.evaluate(() => { const s = window.app.settings; s.lefty = false; s.quality = 'auto'; window.app.apply(); window.app.ui.clear(); }); await jump('box');
      await page.evaluate(() => { const m = window.game.meta; m.buttons = 640; m.pins.length = m.worn.length = 0; m.talked.pomfret = m.nights; m.said.pomfret = [m.nights, 99]; void window.game.visit('pomfret'); }); await wait(300);
      for (let i = 0; i < 30 && !(await page.locator('.choose .choice').count()); i++) await key('Enter', 150);
      await settled(); await wait(600);
      const purse = () => page.evaluate(() => window.game.meta.buttons);
      await tap('Safety'); const once = await purse(); await tap('Safety'); ok(once === 640 && (await purse()) < 640, 'the first tap says which, and the second one buys', [once, await purse()]);
      // The story's own act, a letter at a time: whoever pulls after the first one can still pull after the others.
      await page.evaluate(() => window.app.ui.clear()); await jump('word', 1); await ff(6);
      const left = () => page.evaluate(() => (window.app.scene.w?.props ?? []).filter((p) => p.def.id === 'story-letter' && !p.dead && !p.n.sewn && !p.n.due && !p.strung).map((p) => window.app.toScreen(p.x, p.y)));
      const says = () => page.evaluate(() => [...document.querySelectorAll('.prompt.tapme')].filter((e) => /Pull/.test(e.textContent)).map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })[0] ?? null);
      const go = async () => { const l = await left(); if (l.length) { await t('touchStart', l[0][0], l[0][1]); await t('touchEnd'); await wait(30); await ff(0.9); } return l.length; };
      for (let i = 0; i < 12 && !(await left()).length; i++) await ff(1);
      for (let i = 0; i < 4 && (await left()).length === 6; i++) await go();
      let b = await says(); ok(b !== null, 'one letter on the thread, and it can be pulled');
      if (b) { await t('touchStart', b[0], b[1]); await t('touchEnd'); await wait(120); await ff(1.2); }
      for (let i = 0; i < 16 && (await go()); i++); await ff(0.5); b = await says(); ok(b !== null, 'and the rest of them, after that', await page.evaluate(() => document.querySelector('.prompt')?.textContent));
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await page.setViewportSize(was); await ff(0.2);
    },
    async wick() {
      await fresh(); await jump('map', 2); await page.evaluate(() => { window.game.night.save(); window.game.meta.full = 1; window.game.box(false); }); await ff(3);
      await page.evaluate(() => void window.game.nightShift()); await click('Tonight'); await wait(100);
      ok((await layers()).includes('A night half done'), 'Wick asks before a half-done night is thrown away', await layers());
    },
    async help() {
      await fresh(); await jump('map', 1); await page.evaluate(() => window.square('patch')); await ff(2.2);
      await page.evaluate(() => { const s = window.app.settings; s.gentle = 5; s.flash = 0; s.calm = true; window.app.apply(); });
      const got = await page.evaluate(() => { const a = window.app, w = a.scene.world; a.frame(0.05); const hp = w.player.hp; w.player.iframes = 0; w.hurt(1, w.player.x, w.player.y); const kept = w.player.hp === hp; w.player.iframes = 0; for (let i = 0; i < 80; i++) a.frame(0.05); a.scene.view.hurt = 1; const z = []; for (let i = 0; i < 40; i++) { a.frame(0.05); z.push(a.r.cam.zoom); } return { kept, flash: a.r.batch.flashes, still: Math.max(...z) - Math.min(...z) }; });
      ok(got.kept, "'Can\'t be hurt' works from the moment it is chosen");
      ok(got.flash === 0, 'the flashes setting reaches the flashes', got.flash);
      ok(got.still < 0.03, 'calm motion holds the picture still', got.still);
      await page.evaluate(() => { const s = window.app.settings; s.gentle = 0; s.flash = 1; s.calm = false; window.app.apply(); });
    },
    async haste() {
      await fresh(); await jump('map', 1); await page.evaluate(() => { window.app.scene.t = 0; });
      await page.evaluate(() => { window.app.scene.t = 0.1; const p = window.app.run.squares.find((q) => window.app.scene.view.canGo({ kind: 'square', q })); window.app.scene.go({ kind: 'square', q: p }); });
      ok(!(await page.evaluate(() => window.app.scene.gone)), 'a press left over from the fight does not choose a square');
      await page.evaluate(() => void window.game.night.binding()); await wait(60); await page.keyboard.press('Space'); await wait(100);
      ok((await layers()).includes('The seam holds'), 'nor a strip of binding', await layers());
      await wait(600); await key('Enter'); ok(!(await layers()).includes('The seam holds'), 'but a second later it does');
    },
    async largest() {
      await fresh(); await page.evaluate(() => { window.app.settings.textScale = 1.3; window.app.apply(); }); await jump('map', 2);
      const off = await page.evaluate(() => { const sc = window.app.scene, out = []; for (const q of window.app.run.squares) { if (!sc.view.canGo({ kind: 'square', q })) continue; sc.show({ kind: 'square', q }); const b = document.querySelector('.card .go')?.getBoundingClientRect(); if (!b || b.bottom > window.innerHeight + 1) out.push(q.patch ?? q.type); } return out; });
      ok(!off.length, 'with the largest letters every square still shows its button', off);
      await page.evaluate(() => { const r = window.app.run; r.over = 'dawn'; window.game.morning(r, 'dawn'); }); await wait(500);
      const m = await page.evaluate(() => { const b = [...document.querySelectorAll('.morning button')].at(-1).getBoundingClientRect(); return b.bottom <= window.innerHeight; });
      ok(m, 'and the morning card its own');
    },
    async bindpad() {
      await fresh();
      await page.evaluate(() => { window.pad = { connected: true, mapping: 'standard', id: 'test', index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.pad]; });
      const press = async (i) => { await page.evaluate((k) => { window.pad.buttons[k] = { pressed: true, value: 1 }; }, i); await ff(0.1); await page.evaluate((k) => { window.pad.buttons[k] = { pressed: false, value: 0 }; }, i); await ff(0.1); await wait(300); };
      await jump('box'); await key('Escape'); await click('Settings'); await click('Controls');
      await page.evaluate(() => { const rows = [...document.querySelectorAll('.opt')].filter((r) => r.querySelector('.keys')); rows[4].querySelector('.keys').click(); }); await wait(200);
      await press(3);
      ok(await page.evaluate(() => window.app.settings.pad.lunge[0] === 3 && !window.app.settings.pad.notion.includes(3) && window.app.settings.pad.notion.length > 0), 'a pad button can be bound', await page.evaluate(() => window.app.settings.pad));
      await page.evaluate(() => { const rows = [...document.querySelectorAll('.opt')].filter((r) => r.querySelector('.keys')); rows[4].querySelector('.keys').click(); }); await wait(200);
      await click('Done'); await page.keyboard.press('KeyG'); await wait(200);
      ok(await page.evaluate(() => !window.app.settings.binds.lunge.includes('KeyG')), 'and leaving the page stops it listening');
    },
    async won() {
      await fresh(); await jump('map', 1); await page.evaluate(() => window.square('patch')); await ff(2.2);
      const n = await page.evaluate(() => window.app.run.stats.mended);
      // The lid is shut while the caption is still up.
      const stored = await page.evaluate(() => { const w = window.app.scene.world; w.n.buttons = (w.n.buttons ?? 0) + 7; w.clear(); window.app.frame(0.05); window.app.frame(0.05); const r = JSON.parse(localStorage.getItem('whipstitch.run')); return { mended: r.stats.mended, scene: window.app.scene.constructor.name }; });
      ok(stored.mended === n + 1 && stored.scene === 'RoomScene', 'a square is written down the moment it is mended', stored);
      await ff(9); for (let i = 0; i < 6 && (await scene()) !== 'MapScene'; i++) { if ((await layers()).length) await key('Enter'); await ff(2); }
      const b = await page.evaluate(() => ({ mended: window.app.run.stats.mended, owe: window.app.run.owe ?? null }));
      ok(b.mended === n + 1 && b.owe === null, 'and only once', b);
      await jump('map', 1); await page.evaluate(() => window.square('seam')); await ff(3);
      const s = await page.evaluate(() => { const w = window.app.scene.world; w.clear(); window.app.frame(0.05); window.app.frame(0.05); return JSON.parse(localStorage.getItem('whipstitch.run')); });
      ok(s.seams === 2 && s.owe?.binding, 'a seam is crossed the moment it is won, with the binding still owed', { seams: s.seams, owe: s.owe });
      const keep = await page.evaluate(() => { window.game.save(); return { run: localStorage.getItem('whipstitch.run'), meta: localStorage.getItem('whipstitch.meta') }; });
      await fresh(keep); await click('Pick up'); await ff(1); await wait(700); await ff(1);
      ok((await layers()).includes('The seam holds'), 'and it is still owed tomorrow', await layers());
      await key('Enter'); await ff(3);
      ok(await page.evaluate(() => window.app.run?.bindings.length === 2 && !window.app.run.owe), 'and then handed over', await page.evaluate(() => [window.app.run?.bindings, window.app.run?.owe]));
    },
    async held() {
      await fresh(); await jump('map', 1); await page.evaluate(() => window.square('patch')); await ff(2.4);
      await page.evaluate(() => { window.pad = { connected: true, mapping: 'standard', id: 'test', index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.pad]; });
      const set = (i, v) => page.evaluate(([k, on]) => { window.pad.buttons[k] = { pressed: on, value: on ? 1 : 0 }; }, [i, v]);
      await set(9, true); await ff(0.1); await set(9, false); await ff(0.1); await wait(500);
      ok((await layers()).includes('Paused'), 'Start pauses', await layers());
      const at = () => page.evaluate(() => { const p = window.app.scene.world.player; return [Math.round(p.x), Math.round(p.y), p.charges]; });
      const was = await at();
      await set(0, true); await ff(0.05); await wait(50); await ff(0.5);
      ok(JSON.stringify(await at()) === JSON.stringify(was) && !(await layers()).length, 'the A that chose Carry on does not lunge as well', [was, await at(), await layers()]);
      await set(0, false); await ff(0.1); await set(0, true); await ff(0.1);
      ok((await at())[2] < was[2], 'and the next one does', [was, await at()]);
      await set(0, false);
      // B puts cards away. With none on the table it pulls the thread, and what stops the clock is whatever has been told to.
      await page.evaluate(() => { const w = window.app.scene.world, step = w.step; w.step = (i) => { if (i.pull) window.tugged = true; return step.call(w, i); }; });
      await set(1, true); await ff(0.1); await set(1, false); await ff(0.1);
      ok((await page.evaluate(() => window.tugged === true)) && !(await layers()).length, 'B pulls the thread and stops nothing', await layers());
      await page.evaluate(() => { window.app.input.padBinds = { ...window.app.input.padBinds, pause: [3], notion: [4] }; });
      await set(3, true); await ff(0.1); await set(3, false); await ff(0.1); await wait(400);
      ok((await layers()).includes('Paused'), 'and Pause goes where it has been put', await layers());
    },
    async hammering() {
      await fresh(); await jump('map', 1);
      await page.evaluate(() => void window.game.night.binding());
      // (By the clock: on a busy machine nine presses can take longer than anybody would go on hammering.)
      for (const t = Date.now(); Date.now() - t < 1500;) { await page.keyboard.press('Space'); await wait(110); }
      ok((await layers()).includes('The seam holds'), 'hammering through the end of a boss chooses nothing', await layers());
      await wait(700); await key('Enter'); ok(!(await layers()).includes('The seam holds'), 'and one calm press does');
    },
    // Getting on with a conversation is one thing, and buying a hat pin is another.
    async shop() {
      await fresh(); await jump('box'); await page.evaluate(() => { const m = window.game.meta; m.buttons = 500; m.pins = []; m.worn = []; m.said.pomfret = [m.nights, 9]; m.talked.pomfret = m.nights; void window.visit('pomfret'); }); await ff(0.3);
      const at = () => page.evaluate(() => ({ up: [...document.querySelectorAll('.layer h1')].some((e) => /best pins/.test(e.textContent)), pins: window.game.meta.pins.length, on: document.activeElement?.classList.contains('choice') ?? false }));
      for (let i = 0; i < 40 && !(await at()).up; i++) { await page.keyboard.press('KeyE'); await wait(420); await ff(0.1); }
      const was = await at();
      // One more, a moment later than would count as hammering.
      await wait(900); await page.keyboard.press('KeyE'); await wait(250);
      ok(was.up && !was.on && (await at()).pins === 0 && (await at()).up, 'the press that was meant for his last joke buys nothing', [was, await at()]);
      await page.keyboard.press('KeyE'); await wait(300);
      ok((await at()).pins === 1, 'and the next one, on a pin that is plainly picked out, does', await at());
    },
    async sliders() {
      await fresh(); await click('Settings');
      const r = await page.evaluate(() => { const e = document.querySelector('.reach').getBoundingClientRect(); return [e.left, e.top, e.width, e.height]; });
      await page.mouse.move(r[0] + r[2] * 0.9, r[1] + r[3] - 3); await page.mouse.down(); await page.mouse.move(r[0] + r[2] * 0.2, r[1] + r[3] / 2, { steps: 5 }); await page.mouse.up(); await wait(100);
      const v = await page.evaluate(() => document.querySelector('.opt .val').textContent);
      ok(v === '20', 'a slider can be dragged, and need not be hit exactly', v);
    },
    async credits() {
      await fresh(); await page.evaluate(() => { const m = window.game.meta; m.done = true; m.nights = 9; m.learned.push('pull'); window.game.save(); });
      const meta = await page.evaluate(() => localStorage.getItem('whipstitch.meta'));
      await fresh({ meta }); await click('Pick up'); await ff(1.5);
      ok((await scene()) === 'EpilogueScene', 'the epilogue waits for somebody who closed the lid during the credits', await scene());
      await fresh({ meta: meta.slice(0, 300) }); await wait(200);
      ok((await layers()).includes('A page was torn out'), 'a damaged save is mentioned', await layers());
    },
    async button() {
      await fresh(); await jump('map', 1); await page.evaluate(() => window.app.scene.sayings.length = 0); await wait(500);
      await page.mouse.move(700, 500); await wait(30); await page.mouse.move(702, 500); await ff(2.5);
      // Somewhere on the left that can be mended, and has squares between it and the card.
      const at = await page.evaluate(() => { const a = window.app, V = a.scene.view, k = a.canvas.width / innerWidth; for (let x = 40; x < 400; x += 12) for (let y = 260; y < 520; y += 12) { const [wx, wy] = a.r.screenToWorld(x * k, y * k), p = V.pick(wx, wy), q = V.pick(...a.r.screenToWorld((x + 30) * k, (y + 25) * k)); if (p?.kind === 'square' && q?.q === p.q && V.canGo(p)) return [x + 14, y + 12, p.q.c, p.q.r]; } return null; });
      const step = async (x, y, n = 1) => { await page.mouse.move(x, y); await wait(20); for (let i = 0; i < n; i++) await page.evaluate(() => window.app.frame(1 / 60)); };
      await step(at[0], at[1], 2); await step(at[0] + 1, at[1], 30);
      const card = () => page.evaluate(() => { const h = window.app.scene.view.hover; return h?.kind === 'square' ? [h.q.c, h.q.r] : null; });
      ok(JSON.stringify(await card()) === JSON.stringify([at[2], at[3]]), 'resting on a square brings up its card', [await card(), at]);
      if (!(await page.locator('.card .go .btn').count())) return ok(false, 'its card has a button', await page.evaluate(() => document.querySelector('.card')?.textContent.slice(0, 80)));
      const to = await centre('.card .go .btn');
      for (let i = 1; i <= 24; i++) await step(at[0] + (to[0] - at[0]) * i / 24, at[1] + (to[1] - at[1]) * i / 24, 1);
      ok(JSON.stringify(await card()) === JSON.stringify([at[2], at[3]]), 'and the button is still there when the pointer arrives', [await card(), at]);
      await step(at[0] + 118, at[1], 1); await step(at[0] + 119, at[1], 30);
      ok(JSON.stringify(await card()) !== JSON.stringify([at[2], at[3]]), 'while resting on another asks about that one', await card());
    },
    async standing() {
      // Real keys, standing still, in front of everybody.
      await fresh(); await jump('box');
      for (const who of ['pomfret', 'agnes', 'reel', 'inch', 'tin', 'unwin', 'wick', 'cat']) {
        const there = await page.evaluate((w) => { const s = window.app.scene, r = s.world.props.find((o) => o.def.id === 'npc-' + w), p = s.world.player; if (!r) return false; p.x = w === 'cat' ? 420 : r.x - 60; p.y = w === 'cat' ? -80 : r.y + 34; p.vx = p.vy = 0; return true; }, who);
        if (!there) continue;
        await ff(0.5);
        const tag = await page.evaluate(() => [...document.querySelectorAll('.tag')].filter((e) => e.offsetParent && !e.closest('.pinned')).map((e) => e.textContent).join('|'));
        await page.keyboard.press('KeyE'); await ff(0.2); await wait(250);
        const got = await page.evaluate(() => document.querySelectorAll('.layer').length > 0 || !!window.app.scene.petting);
        ok(got, `E talks to ${who}, standing still`, tag);
        for (let i = 0; i < 40 && (await page.locator('.layer').count()); i++) { await page.keyboard.press((await page.locator('.talk').count()) ? 'Enter' : 'Escape'); await wait(150); await ff(0.1); }
        if (who === 'cat') { await ff(3); await page.keyboard.press('KeyE'); await ff(1); }
        await jump('box');
      }
      await fresh(); await jump('box');
      await page.evaluate(() => { const p = window.app.scene.world.player; p.x = 0; p.y = -215; }); await ff(0.5);
      await page.keyboard.press('KeyE'); await ff(0.2); await wait(700);
      ok((await layers()).some((l) => /Go to bed|What will you pack/.test(l)), 'and E goes to bed', [await layers(), await page.evaluate(() => [...document.querySelectorAll('.tag')].map((e) => e.textContent).join('|'))]);
      for (let i = 0; i < 6 && (await page.locator('.layer').count()); i++) await key('Enter'); await ff(3);
      ok((await scene()) === 'MapScene', 'and the next night can be begun by anybody', await scene());
    },
    async click() {
      await fresh(); await jump('map', 1); await page.evaluate(() => window.square('patch')); await ff(2.4);
      // Real frames and a real mouse, held as long as people hold it.
      const lunges = async (ms) => {
        await page.evaluate(() => { const w = window.app.scene.world, p = w.player; for (const e of w.enemies) { e.x = 4000; e.y = 4000; e.hidden = true; } p.x = p.px = -100; p.y = p.py = 60; p.charges = w.stats.pins; w.tears.forEach((t) => (t.opensAt = 1e9)); window.n0 = 0; const v = window.app.scene.view, c = v.consume.bind(v); if (!v.counted) { v.counted = true; v.consume = (ev) => { for (const e of ev) if (e.e === 'lunge') window.n0++; c(ev); }; } window.n0 = 0; });
        await page.mouse.move(700, 300);
        await page.mouse.down(); const t0 = Date.now(); while (Date.now() - t0 < ms) { await page.evaluate(() => window.app.frame(1 / 60)); await wait(14); } await page.mouse.up();
        for (let i = 0; i < 26; i++) await page.evaluate(() => window.app.frame(1 / 60));
        return page.evaluate(() => window.n0);
      };
      const a = await lunges(60), b = await lunges(120), c = await lunges(180), d = await lunges(3200);
      ok(a === 1 && b === 1 && c === 1, 'a click is one lunge, however slow the finger', [a, b, c]);
      ok(d >= 2, 'and leaning on it is more', d);
    },
    async slide() {
      await fresh(); await jump('map', 1); await wait(300);
      const y = () => page.evaluate(() => window.app.r.cam.y);
      await ff(1); const was = await y();
      await page.mouse.move(300, 300); await ff(0.05); await page.mouse.move(306, 302); await ff(1.5);
      ok(Math.abs((await y()) - was) < 2, 'the quilt does not slide away from the pointer', [was, await y()]);
      await page.mouse.wheel(0, -600); await wait(60); await ff(1.5);
      ok((await y()) < was - 150, 'the wheel looks further up it', [was, await y()]);
      const at = await page.evaluate(() => window.app.run.stats.mended);
      await page.mouse.move(300, 200); await page.mouse.down(); await page.mouse.move(300, 330, { steps: 6 }); await page.mouse.up(); await ff(1);
      ok((await scene()) === 'MapScene' && at === (await page.evaluate(() => window.app.run.stats.mended)), 'and dragging it is not a click', await scene());
    },
    async letters() {
      await fresh(); await jump('word', 0); await ff(8);
      const err = [];
      page.on('pageerror', (e) => err.push(e.message));
      for (let i = 0; i < 8; i++) {
        await page.evaluate(() => { const a = window.app, s = a.scene, w = s.w, q = w.props.find((p) => p.def.id === 'story-letter' && !p.strung && !p.n.sewn); if (!q) return; const [x, y] = a.toScreen(q.x, q.y); a.input.mouseX = x; a.input.mouseY = y; a.input.press('Mouse0'); a.frame(0.016); a.frame(0.016); a.input.press('Mouse2'); });
        await ff(0.5);
      }
      ok(!err.length, 'pulling in mid-air in the last square', err[0] ?? '');
    },
    // What Nell answered last night is on the map and in the rooms the next: six nights, set out for the way the game does it.
    async answers() {
      const err = [];
      page.on('pageerror', (e) => err.push(e.message));
      const W = ['LINNET', 'MISSES', 'YOU', 'RING HER', 'ANYWAY'], prop = [null, 'herpin', null, null, 'herneedle', 'hershadow'], say = ['holes', 'pins', 'left some of it in', 'crossed out', 'left the needle in', 'plays dead'];
      for (let k = 0; k < 6; k++) {
        await fresh(); await jump('box');
        await page.evaluate(([k, W]) => { const g = window.game, m = g.meta; m.done = false; m.full = 1 + k; m.nights = 8 + k; m.words = W.slice(0, k); m.learned = m.learned.filter((x) => !x.startsWith('letter.')); m.gallery.forEach((q) => (q.end = 'finished')); g.setOut(false); }, [k, W]);
        await ff(3);
        const at = await page.evaluate(() => { const r = window.game.night.run; return { scene: window.app.scene.constructor.name, letter: r.letter, tip: document.querySelector('.maptip')?.textContent ?? '', left: r.squares.filter((q) => q.left).length, crossed: r.squares.filter((q) => q.rule === 'crossed').length, kept: JSON.parse(localStorage.getItem('whipstitch.run') ?? '{}').letter }; });
        ok(at.scene === 'MapScene' && at.letter === k && at.kept === k, `night ${k}: the quilt knows how many words there are`, at);
        ok(at.tip.includes(say[k]), `night ${k}: and it is said once`, at.tip);
        ok(at.left === (k === 2 ? 4 : 0) && (at.crossed > 0) === (k === 3), `night ${k}: what has been done to it`, at);
        await page.evaluate((k) => { const n = window.game.night, q = n.run.squares.find((q) => q.type === 'patch' && q.state === 'faded' && (k === 3 ? q.rule === 'crossed' : q.r === 0)); if (k !== 3) q.rule = ''; n.enter(q); }, k);
        await ff(4.5);
        const w = await page.evaluate(() => { const w = window.app.scene.world; return { scene: window.app.scene.constructor.name, props: [...new Set(w?.props.map((p) => p.def.id) ?? [])], haz: [...new Set(w?.hazards.map((h) => h.kind) ?? [])] }; });
        ok(w.scene === 'RoomScene' && (!prop[k] || w.props.includes(prop[k])) && (k !== 3 || w.haz.includes('bars')) && (k !== 4 || w.haz.includes('begun')), `night ${k}: and what is in a square`, w);
        // Somebody plays it for a while, with everything drawn.
        await page.evaluate(() => { window.autopilot('veteran'); window.app.run.hp = window.app.scene.world.player.hp = 9; });
        await ff(9);
        await page.evaluate(() => { window.app.autopilot = null; });
        // Put down and picked up again it is the same quilt, and nothing is said twice.
        await page.evaluate(() => { const g = window.game; g.night.run.over = ''; g.night.map(); }); await ff(3);
        const tip = await page.evaluate(() => document.querySelector('.maptip')?.textContent ?? '');
        ok(!tip.includes(say[k]), `night ${k}: and only once`, tip);
      }
      // Afterwards it is play: something of hers most nights, no holes, and another way of saying it.
      await fresh(); await jump('box');
      const seen = [];
      for (let i = 0; i < 9 && new Set(seen.map((q) => q.letter)).size < 4; i++) {
        await page.evaluate(([i, W]) => { const g = window.game, m = g.meta; m.done = true; m.full = 9; m.words = W; m.nights = 30 + i; m.learned = m.learned.filter((x) => !x.startsWith('letter.')); g.setOut(false); }, [i, W]);
        await ff(3);
        seen.push(await page.evaluate(() => { const s = window.app.scene; return { letter: window.game.night.run.letter ?? -1, holes: !!s.view.stage.before, tip: document.querySelector('.maptip')?.textContent ?? '' }; }));
      }
      ok(seen.every((q) => !q.holes && [-1, 1, 3, 4, 5].includes(q.letter)) && seen.some((q) => q.letter > 0), 'afterwards: another quilt every time, and usually something of hers in it', seen);
      ok(seen.filter((q) => q.letter > 0).every((q) => !say.some((t) => q.tip.includes(t) && t !== 'pins' && t !== 'crossed out' && t !== 'left the needle in') && /She|They/.test(q.tip)), 'afterwards: and she means it', seen.map((q) => q.tip));
      ok(!err.length, 'and nothing fell over', err[0] ?? '');
    },
  };
  for (const [n, f] of Object.entries(tests)) {
    if (ONLY.length && !ONLY.includes(n)) continue;
    const was = bad;
    try { await f(); } catch (e) { bad++; console.log(`  FAIL ${n} threw: ${String(e.message ?? e).split('\n')[0]}`); }
    console.log(`${bad === was ? 'ok  ' : 'FAIL'} ${n}`);
  }
  console.log(`${good} checks passed, ${bad} failed`);
  if (bad) process.exitCode = 1;
};
