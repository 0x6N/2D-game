// Plays the whole game in the real app, from a first evening to the credits and past them, and complains about anything that is not right.
//   node tools/build.mjs --dev && node tools/e2e.mjs tools/campaign.mjs 960 540
// env: HANDS=skilled (who fights)  NIGHTS=16 (at most)  SEED=1  RELOAD=0.06 (chance of the lid being shut at any calm moment)  SHOTS=<dir> (a picture of every new kind of scene)
// Fights are played by a bot and hardly drawn, so a night takes a minute or two. Everything between them is the real thing: menus, talk, shops, story.
import { mkdirSync } from 'node:fs';

const HANDS = process.env.HANDS ?? 'skilled', NIGHTS = Number(process.env.NIGHTS ?? 16), RELOAD = Number(process.env.RELOAD ?? 0.06), SHOTS = process.env.SHOTS ?? '';
let seed = Number(process.env.SEED ?? 1);
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

export default async (page, api) => {
  const faults = [], seen = new Set();
  const fault = (s) => { faults.push(s); console.log('  !! ' + s); };
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });

  const ready = async () => {
    await page.waitForFunction(() => window.app && window.game, null, { timeout: 60000 });
    await api.manual();
    // Moves the game along, drawing only now and then.
    await page.evaluate((hands) => {
      window.run = (sec, dt = 0.05) => {
        const a = window.app;
        for (let t = 0, i = 0; t < sec; t += dt, i++) {
          const v = a.scene?.view;
          if (v?.frame && !v.thrifty) {
            const f = v.frame.bind(v);
            v.thrifty = true;
            let k = 0;
            v.frame = (...x) => { if (k++ % 40 === 0) f(...x); };
          }
          a.frame(dt);
        }
      };
      /** Presses whatever is bound to this, as a hand would. */
      window.act = (what) => { const i = window.app.input; i.presses++; i.press(i.binds[what][0]); };
      window.autopilot(hands);
    }, HANDS);
  };
  const run = (sec) => page.evaluate((s) => window.run(s), sec);
  const look = () => page.evaluate(() => {
    const a = window.app, s = a.scene, g = window.game, r = a.run, m = g.meta, w = s?.world ?? s?.w;
    return {
      kind: s?.constructor.name ?? 'none', modal: a.ui.modal, busy: a.busy,
      heading: document.querySelector('.panel:last-of-type h1,.panel:last-of-type h2')?.textContent ?? '', prompt: document.querySelector('.prompt')?.textContent ?? '',
      talk: !!document.querySelector('.talk'), choices: document.querySelectorAll('.choose .choice:not([disabled])').length,
      nights: m.nights, full: m.full, words: m.words.length, done: m.done, buttons: m.buttons,
      run: r ? { hp: r.hp, max: r.hpMax, clock: r.clock, seams: r.seams, mended: r.stats.mended, buttons: r.buttons, over: r.over } : null,
      over: w?.player?.state === 'dead', t: w?.t ?? 0,
    };
  });
  const check = async (where) => {
    const bad = await page.evaluate(() => {
      const m = window.game.meta, r = window.app.run, out = [];
      const num = (o, path, depth = 0) => {
        if (depth > 5 || o === null) return;
        if (typeof o === 'number') { if (!Number.isFinite(o)) out.push(`${path} is ${o}`); return; }
        if (typeof o === 'object') for (const k of Object.keys(o)) num(o[k], `${path}.${k}`, depth + 1);
      };
      num(m, 'meta');
      if (r) num(r, 'run');
      for (const k of ['tin', 'memories', 'patches', 'rag', 'needles', 'threads', 'pins', 'medals', 'coats', 'met', 'learned', 'words']) if (new Set(m[k]).size !== m[k].length) out.push(`meta.${k} says something twice`);
      if (m.buttons < 0) out.push(`the tin owes ${-m.buttons} buttons`);
      if (r) {
        if (r.hp > r.hpMax || r.hp < 0) out.push(`stuffing ${r.hp} of ${r.hpMax}`);
        if (r.buttons < 0) out.push(`pocket owes ${-r.buttons} buttons`);
        if (r.notions.length > 3) out.push(`${r.notions.length} notions in two pockets`);
      }
      return out;
    });
    for (const b of bad) fault(`${where}: ${b}`);
  };
  const stray = async (where) => {
    // Things a scene should have taken with it.
    const n = await page.evaluate(() => ({ prompts: document.querySelectorAll('.prompt').length, caps: document.querySelectorAll('.caption').length, veils: document.querySelectorAll('.veil').length, maps: document.querySelectorAll('.mapbar,.card').length }));
    if (n.prompts > 3 || n.caps > 2 || n.veils > 3) fault(`${where}: left behind ${JSON.stringify(n)}`);
  };
  const shot = async (k) => {
    if (!SHOTS || seen.has(k)) return;
    seen.add(k);
    await page.evaluate(() => { const v = window.app.scene?.view; window.app.frame(0.016); for (let i = 0; i < 40; i++) if (v) window.app.frame(0.016); });
    await page.waitForTimeout(400);
    await api.shot(`${SHOTS}/${String(seen.size).padStart(2, '0')}-${k.replace(/[^a-z0-9]+/gi, '_')}.png`);
  };
  /** Shut the lid and open it again: everything that matters should still be there. */
  const reload = async () => {
    const before = await page.evaluate(() => { window.game.save(); return JSON.stringify(window.game.meta); });
    await page.reload();
    await ready();
    const after = await page.evaluate(() => JSON.stringify(window.game.meta));
    if (before !== after) fault('the box remembered something different after being shut');
    await run(2.5);
  };

  await ready();
  await run(2);
  let last = '', still = 0, sig = '', wait = 0, nights = 0, t0 = Date.now(), rooms = 0, resumed = 0, endless = 0, evening = -1;
  const say = (s) => console.log(`${String(Math.round((Date.now() - t0) / 1000)).padStart(5)}s  ${s}`);
  for (let step = 0; step < 60000; step++) {
    const s = await look();
    if (s.kind !== last) {
      if (last) { await check(`${last} to ${s.kind}`); await stray(s.kind); }
      last = s.kind;
      if (!['MapScene', 'RoomScene'].includes(s.kind)) say(s.kind);
      wait = 0;
    }
    if (s.nights !== nights) {
      nights = s.nights;
      const l = await page.evaluate(() => { const m = window.game.meta; return { ...m.last, words: m.words, full: m.full, buttons: m.buttons, met: m.met.length, pictures: m.memories.length, badges: m.medals.length }; });
      say(`night ${nights}: ${l.end}, ${l.mended} squares, ${l.seams} seams, best ${l.pull}, hurt ${l.hurt}${l.by ? `, by ${l.by}` : ''}; full nights ${l.full}; words [${l.words}]; ${l.buttons} buttons, ${l.pictures} pictures, ${l.badges} badges`);
    }
    // Nothing has changed for a long time: somebody is stuck.
    const now = JSON.stringify([s.kind, s.modal, s.heading, s.prompt, s.nights, s.run, s.kind === 'RoomScene' ? Math.floor(s.t) : 0]);
    if (now === sig) still++;
    else { still = 0; sig = now; }
    // (The story scenes are allowed to take their time.)
    if (still > (['MapScene', 'BoxScene', 'TitleScene'].includes(s.kind) || s.modal ? 90 : 420)) {
      fault(`stuck in ${s.kind}: ${now}`);
      if (SHOTS) await api.shot(`${SHOTS}/stuck.png`);
      break;
    }
    if (s.busy) { await run(0.3); continue; }
    if (s.talk) { await shot('talk'); await page.keyboard.press('Enter'); await page.waitForTimeout(20); await run(0.1); continue; }
    if (s.modal) {
      await shot(`modal ${s.heading}`);
      const did = await page.evaluate(([r, r2]) => {
        const top = [...document.querySelectorAll('.layer')].at(-1), opts = [...(top?.querySelectorAll('.choice:not([disabled])') ?? [])];
        const h = top?.querySelector('h1,h2')?.textContent ?? '';
        if (opts.length) {
          // Buy the first thing you can; otherwise leave by the last door. Anywhere else, choose at random.
          const leave = opts.find((o) => /^(Done|That will do|That will be all|Back|Another time|Just an ordinary)/.test(o.textContent));
          let pick = leave ? (r < 0.45 && opts.length > 1 ? opts[Math.floor(r2 * (opts.length - 1))] : leave) : opts[Math.floor(r * opts.length)];
          if (/half done/.test(h)) pick = opts[0];
          if (/Go to bed|What will you pack/.test(h) && /Not yet/.test(pick.textContent)) pick = opts[0];
          const t = pick.querySelector('b')?.textContent ?? pick.textContent;
          pick.click();
          return `${h}: ${t}`;
        }
        const b = [...(top?.querySelectorAll('button.btn:not([disabled])') ?? [])].at(-1);
        if (b) { b.click(); return `${h}: [${b.textContent}]`; }
        const any = top?.querySelector('button:not([disabled])');
        any?.click();
        return `${h}: ${any ? 'button' : 'NOTHING TO PRESS'}`;
      }, [rnd(), rnd()]);
      if (did.includes('NOTHING')) fault(`a panel with no way out: ${did}`);
      await page.waitForTimeout(15);
      await run(0.15);
      continue;
    }
    await shot(s.kind === 'RoomScene' ? `room ${s.run?.seams}` : s.kind === 'MapScene' ? `map ${s.run?.seams}` : `${s.kind} ${s.words}${s.done ? ' done' : ''}`);
    if (s.kind === 'TitleScene') {
      if (s.done && nights >= NIGHTS) break;
      if (process.env.STOP === 'credits' && s.done) break;
      const pressed = await page.evaluate(() => { const b = [...document.querySelectorAll('.titlemenu button:not([disabled])')]; (b.find((x) => /Go back|Continue/.test(x.textContent)) ?? b[0])?.click(); return b.length; });
      // The first time there is no menu: you have to go through some letters.
      if (!pressed) await page.evaluate(() => {
        const a = window.app, sc = a.scene, w = sc.world ?? sc.w, p = w.player, free = w.props.filter((q) => !q.strung && !q.dead);
        window.act('interact');
        const q = free.sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y))[0];
        if (w.thread.beads.length >= 3) window.act('pull');
        else if (q) { const [x, y] = a.toScreen(q.x, q.y - 8); a.input.mouseX = x; a.input.mouseY = y; window.act('lunge'); }
      });
      await run(0.6);
      continue;
    }
    if (s.kind === 'BoxScene') {
      if (NIGHTS <= nights && (s.done || process.env.STOP !== 'credits')) break;
      if (rnd() < RELOAD) { say('(reload in the box)'); await reload(); continue; }
      if (evening !== nights) {
        // Everybody, once an evening; then whoever still has something to say.
        evening = nights;
        await run(3);
        for (let round = 0; round < 3; round++) {
          const who = await page.evaluate((all) => { const b = window.app.scene; return b.o ? b.o.present.filter((id) => all || b.o.news(id)) : []; }, round === 0);
          for (const id of who) {
            await page.evaluate((i) => void window.visit(i), id);
            for (let k = 0; k < 60; k++) {
              await page.waitForTimeout(12);
              await run(0.12);
              const q = await look();
              if (!q.modal && !q.talk && k > 2) { const petting = await page.evaluate(() => !!window.app.scene?.petting); if (!petting) break; }
              if (q.talk) await page.keyboard.press('Enter');
              else if (q.modal) await page.evaluate(([r, r2]) => {
                const top = [...document.querySelectorAll('.layer')].at(-1), opts = [...(top?.querySelectorAll('.choice:not([disabled])') ?? [])];
                if (!opts.length) return void [...(top?.querySelectorAll('button.btn:not([disabled])') ?? [])].at(-1)?.click();
                const leave = opts.find((o) => /^(Done|That will do|Back|Another time|Just an ordinary)/.test(o.textContent)), buy = opts.filter((o) => o !== leave && !/Tonight's Post|Sleepless|wearing|in hand/.test(o.textContent));
                (r < 0.6 && buy.length && !/trials|steps|sewing|work|lamplight|Agnes/i.test(top.querySelector('h1,h2')?.textContent ?? '') ? buy[Math.floor(r2 * buy.length)] : leave ?? opts.at(-1)).click();
              }, [k > 30 ? 1 : rnd(), rnd()]);
              else await page.keyboard.press('e');
            }
          }
        }
        await check('the box');
        continue;
      }
      await page.evaluate(() => void window.game.bedtime());
      await page.waitForTimeout(20);
      await run(0.2);
      continue;
    }
    if (s.kind === 'MapScene') {
      if (rnd() < RELOAD) { resumed++; await reload(); continue; }
      await run(0.5);
      const went = await page.evaluate(([r, HASTE, POWER]) => {
        const sc = window.app.scene, v = sc.view, run = window.app.run;
        if (!v || sc.gone) return 'wait';
        const band = Math.min(run.seams, 3), here = run.squares.filter((q) => q.state === 'mended' && Math.floor(q.r / 3) === band).length;
        const seam = { kind: 'seam', band };
        if (v.canGo(seam) && (here >= HASTE || r < 0.2)) return sc.go(seam), 'seam';
        const can = run.squares.filter((q) => v.canGo({ kind: 'square', q }));
        // Towards the top, more or less.
        can.sort((a, b) => b.r - a.r);
        const q = can[Math.floor(Math.pow(r, POWER) * can.length)];
        if (!q) return v.canGo(seam) ? (sc.go(seam), 'seam') : 'NOWHERE TO GO';
        sc.go({ kind: 'square', q });
        return q.type;
      }, [rnd(), process.env.STOP ? 1 : 3, process.env.STOP ? 12 : 4]);
      if (went === 'NOWHERE TO GO') { fault('nowhere to go on the map'); break; }
      await run(1);
      continue;
    }
    if (s.kind === 'RoomScene') {
      if (wait === 0) { rooms++; if (process.env.TALK) say(`  room ${rooms} ${JSON.stringify(s.run)}`); }
      wait += 2;
      // One Pull squares are beyond the bot: have a go, make a mess of it, and leave, as you may after the first try.
      if (await page.evaluate(() => { const o = window.app.scene.o; if (!o?.puzzle || window.app.scene.world.cleared) return false; for (const a of ['lunge', 'pull', 'notion']) { window.act(a); window.run(1.4); } return true; })) { await shot('puzzle'); await run(0.5); continue; }
      if (wait > 260) {
        fault(`a fight that will not end: ${JSON.stringify(s.run)}`);
        const d = await page.evaluate(() => {
          const sc = window.app.scene, w = sc.world, r = (v) => Math.round(v * 10) / 10, p = w.player;
          const out = {
            square: { card: sc.o.card, rule: sc.o.rule?.id, swatch: w.swatch }, t: r(w.t), cleared: w.cleared, state: p.state, at: [r(p.x), r(p.y)], hp: p.hp, pins: p.charges, held: w.thread.beads.length, fallen: !!w.fallen,
            tears: w.tears.map((t) => ({ at: [r(t.x), r(t.y)], r: r(t.r ?? 0), strain: r(t.strain), max: r(t.max ?? 0), open: t.open, dead: t.dead, left: t.left, swell: r(t.swell ?? 0) })),
            foes: w.enemies.map((e) => `${e.def.id}@${Math.round(e.x)},${Math.round(e.y)}${e.dead ? ' dead' : ''}${e.hidden ? ' hidden' : ''} hp${r(e.hp)}`), props: w.props.length, shots: w.shots.length, hazards: w.hazards.map((h) => h.kind),
            patches: window.app.run.squares.filter((q) => q.state === 'mended' && q.patch).map((q) => q.patch), boss: w.boss, needle: window.app.run.needle, thread: window.app.run.thread,
          };
          // Let it go on from here.
          for (const t of w.tears) t.strain = 0;
          w.player.hp = Math.max(1, w.player.hp);
          return out;
        });
        console.log('     ' + JSON.stringify(d));
        if (SHOTS) await api.shot(`${SHOTS}/endless_${rooms}.png`);
        wait = 1;
        if (++endless > 6) { fault('too many of those'); break; }
      }
      await run(2);
      continue;
    }
    // Story: go through letters and labels if there are any, sit down when asked, and otherwise let it happen.
    await page.evaluate(() => {
      const a = window.app, sc = a.scene, w = sc.w, p = w?.player;
      const live = (sc.free ?? false) && w?.props ? w.props.filter((q) => (q.def.id === 'story-letter' || q.def.id === 'story-tag') && !q.dead && !q.strung && !q.n.sewn && !q.n.due) : [];
      if (live.length) {
        const q = live.sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y))[0];
        if (w.thread.beads.length >= 4) window.act('pull');
        else { const [x, y] = a.toScreen(q.x, q.y - 8); a.input.mouseX = x; a.input.mouseY = y; window.act('lunge'); }
      } else if (w?.thread?.beads?.length) window.act('pull');
      else window.act(['interact', 'pull', 'lunge'][Math.floor(performance.now() / 7) % 3]);
    });
    await run(0.7);
  }
  await check('the end');
  const end = await look();
  say(`${rooms} fights, ${resumed} half-done nights picked up again; story ${end.done ? 'FINISHED' : `at ${end.words} words, ${end.full} full nights`}`);
  console.log(faults.length ? `${faults.length} faults:\n  ${[...new Set(faults)].join('\n  ')}` : 'nothing wrong');
};
