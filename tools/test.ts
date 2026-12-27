// Everything about the rules that can be checked without looking at it. node tools/run.mjs tools/test.ts [part of a name]
import { FABRICS, type RunState } from '../src/run/types.ts';
import { mercy } from '../src/run/run.ts';
import { NIGHT, nightOf } from '../src/run/quilt.ts';
import { LOOSE, looseHooks, loosen, raised, unmannerly } from '../src/run/loose.ts';
import { COATS, COAT_TALK, coatById } from '../src/content/coats.ts';
import { DRESS, inDress } from '../src/art/coats.ts';
import { dollArm, dollBody, dollKnot, dollLeg } from '../src/art/doll.ts';
import { Emb } from '../src/art/emb.ts';
import { Thread } from '../src/sim/thread.ts';
import { World, materialOf } from '../src/sim/world.ts';
import { Arena } from '../src/sim/arena.ts';
import { Bot, BOTS } from '../src/sim/bot.ts';
import { DT, noInput } from '../src/sim/types.ts';
import { PATTERNS, SHAPE_IDS, newStroke, readSet, readShape, restOfStar, type ShapeId, type Stroke } from '../src/sim/patterns.ts';
import { BAND_ORDER, BIOMES, BOSSES, ENEMIES, PATCHES, PROP_DEFS, RULES, roomSource } from '../src/content/index.ts';
import { buildBoss, buildWorld, makeRoom, strainAt } from '../src/run/rooms.ts';
import { NELL } from '../src/content/bosses/nell.ts';
import { clothsOf, crossSeam, depthAt, mendSquare, newRun, nextQuilt, patchSource } from '../src/run/run.ts';
import { activePatches, equip, signed } from '../src/run/build.ts';
import { nth, quiltText } from '../src/run/share.ts';
import { bandOf, currentBand, fourPatch, linkOf, makeSquares, reachable, seamOpen, spreadFray } from '../src/run/quilt.ts';
import { NEEDLES } from '../src/content/needles.ts';
import { THREADS } from '../src/content/threads.ts';
import { NOTIONS } from '../src/content/notions.ts';
import { BINDINGS } from '../src/content/bindings.ts';
import { PIN_DEFS } from '../src/content/pins.ts';
import { PUZZLES, puzzleWorld } from '../src/content/trials.ts';
import '../src/content/load.ts';
import { BUTTON_LIST, CONVOS, KEEPSAKE_LIST, MEMORY_LIST } from '../src/content/words.ts';
import { bank, hang, holds, newMeta, nextConvo } from '../src/run/meta.ts';
import { seamOrder } from '../src/content/leans.ts';
import { Rng } from '../src/core/rng.ts';
import { BADGES, earn } from '../src/run/badges.ts';
import { FIRST_ROW, inBag, newScraps } from '../src/run/ragbag.ts';
import { BARS, HERS, LEAN, LETTERS, afterwards, crossedOut, inShade, letterOf } from '../src/content/letters.ts';
import { SLOTS } from '../src/content/story.ts';
import { clamp } from '../src/core/math.ts';

const only = process.argv[2] ?? '';
let bad = 0, good = 0;
const fails: string[] = [];
const check = (ok: boolean, what: string): void => {
  if (ok) good++;
  else {
    bad++;
    fails.push(what);
  }
};
const test = (name: string, f: () => void): void => {
  if (only && !name.includes(only)) return;
  const b = bad, t = Date.now();
  try {
    f();
  } catch (e) {
    bad++;
    fails.push(`${name}: threw ${(e as Error).stack?.split('\n').slice(0, 4).join(' | ')}`);
  }
  console.log(`${bad === b ? 'ok  ' : 'FAIL'} ${name.padEnd(46)} ${Date.now() - t} ms`);
};

// ---------------------------------------------------------------- figures
const S = (x0: number, y0: number, x1: number, y1: number, hits = 1, loaded = true): Stroke => ({ ...newStroke(x0, y0), x1, y1, hits, loaded });
const pentagram = (R = 124): Stroke[] => Array.from({ length: 5 }, (_, i) => {
  const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5, b = -Math.PI / 2 + ((i + 1) * 4 * Math.PI) / 5;
  return S(Math.cos(a) * R, Math.sin(a) * R, Math.cos(b) * R, Math.sin(b) * R);
});
const FIG: Record<ShapeId, Stroke[]> = {
  running: [S(0, 0, 230, 0, 3)], cross: [S(-100, -100, 100, 100), S(100, -100, -100, 100)],
  zigzag: [S(0, 0, 80, 180), S(80, 180, 160, 0), S(160, 0, 240, 180), S(240, 180, 320, 0)],
  snowflake: [S(-110, 12, 110, 12), S(-60, -110, 60, 110), S(60, -100, -70, 104)],
  basket: [S(-45, -115, -45, 115), S(45, -115, 45, 115), S(-115, -45, 115, -45), S(-115, 45, 115, 45)], star: pentagram(),
};
test('every figure reads as itself', () => {
  for (const id of SHAPE_IDS) check(readShape(FIG[id]).shape?.id === id, `${id} read as ${readShape(FIG[id]).shape?.id}`);
});
test('figures do not care how they are turned', () => {
  for (const id of SHAPE_IDS) for (let k = 1; k < 12; k++) {
    const a = k * 0.53, c = Math.cos(a), s = Math.sin(a), r = (x: number, y: number): [number, number] => [x * c - y * s + 77, x * s + y * c - 31];
    const st = FIG[id].map((q) => { const [x0, y0] = r(q.x0, q.y0), [x1, y1] = r(q.x1, q.y1); return { ...q, x0, y0, x1, y1 }; });
    check(readShape(st).shape?.id === id, `${id} turned by ${a.toFixed(2)} read as ${readShape(st).shape?.id}`);
  }
});
test('the rest of a star can be told from three lunges of it', () => {
  const rng = new Rng(4), all = pentagram();
  for (let i = 0; i < 60; i++) {
    const m = i % 2 ? 3 : 4, t = i * 0.7, q = all.slice(0, m).map((s): Stroke => ({ ...s })), turn = (x: number, y: number): [number, number] => [x * Math.cos(t) - y * Math.sin(t) + 40, x * Math.sin(t) + y * Math.cos(t) - 90];
    for (const s of q) { const w = (): number => rng.spread(9); [s.x0, s.y0] = turn(s.x0, s.y0); [s.x1, s.y1] = turn(s.x1 + w(), s.y1 + w()); }
    const end = q[m - 1]!, rest = restOfStar(q, { x: end.x1, y: end.y1 }, 260), home = turn(all[0]!.x0, all[0]!.y0);
    check(rest?.length === 5 - m && Math.hypot(rest[4 - m]![0] - home[0], rest[4 - m]![1] - home[1]) < 34, `star ${i}, ${m} lunges in: ${JSON.stringify(rest)}`);
  }
  check(restOfStar([S(0, 0, 200, 0), S(200, 0, 60, 120), S(60, 120, 260, 130)], { x: 260, y: 130 }, 260) === null, 'a zigzag is not three fifths of a star');
  check(restOfStar(all.slice(0, 3).map((s, i) => ({ ...s, loaded: i !== 1 })), { x: 0, y: 0 }, 260) === null, 'one of them went through nothing');
});
test('empty strokes draw nothing', () => {
  for (const id of SHAPE_IDS) check(readShape(FIG[id].map((q) => ({ ...q, loaded: false }))).shape === null, `${id} with nothing on it still counted`);
});
test('strokes that only touch at the ends do not cross', () => check(readShape([S(0, 0, 200, 0), S(200, 0, 100, 170), S(100, 170, 0, 0)]).crossings.length === 0, 'a triangle was read as crossings'));
test('rarer figures are worth more', () => {
  const m = SHAPE_IDS.map((id) => PATTERNS[id].base);
  for (let i = 1; i < m.length; i++) check(m[i]! >= m[i - 1]!, `${SHAPE_IDS[i]} is worth less than ${SHAPE_IDS[i - 1]}`);
});
test('sets', () => {
  const k = (fluff: number, steel: number, wing: number, button: number) => readSet({ fluff, steel, wing, button });
  check(k(4, 0, 0, 0)?.id === 'matched', 'four of a kind is a set'); check(k(4, 1, 0, 0)?.id === 'matched', 'one odd one out is allowed');
  check(k(4, 1, 1, 0) === null, 'two odd ones are not'); check(k(1, 1, 1, 1)?.id === 'sampler', 'one of each'); check(k(3, 0, 0, 0) === null, 'three is not enough');
});

// ---------------------------------------------------------------- lunging and pulling
const bench = (): World => {
  const w = new World(new Arena(['########', '########', '########', '########', '########'], 160), 5, ENEMIES);
  w.autoClear = false;
  return w;
};
const go = (w: World, x: number, y: number): void => {
  const i = { ...noInput(), ax: x - w.player.x, ay: y - w.player.y, lunge: true, assist: 0, reach: Math.hypot(x - w.player.x, y - w.player.y) };
  w.player.charges = 3;
  w.step(i);
  i.lunge = false;
  for (let k = 0; k < 60 && (w.player.state !== 'free' || w.player.landT > 0 || k < 3); k++) w.step(i);
};
const still = (w: World, id: string, x: number, y: number): void => { const e = w.spawn(id, x, y); e.stun = 1e9; };
test('a lunge is only safe while it travels', () => {
  const w = bench();
  w.step({ ...noInput(), ax: 1, ay: 0, lunge: true });
  check(w.player.iframes > 0, 'safe in the air');
  for (let k = 0; k < 40; k++) w.step(noInput());
  check(w.player.iframes <= 0, 'still safe on the ground');
});
test('everything flies to the last thing you went through', () => {
  const w = bench();
  still(w, 'lint', 60, 0); still(w, 'lint', 110, 0); still(w, 'thimble', 330, 0);
  w.enemies[2]!.guarding = false;
  go(w, 170, 0);
  check(w.thread.beads.length === 2, `strung ${w.thread.beads.length}, not 2`);
  w.enemies[2]!.def.guard = undefined;
  go(w, 400, 0);
  check(w.thread.anchor()?.ent === w.enemies.find((e) => e.def.id === 'thimble'), 'the thimble should be the end');
  go(w, 400, 150);
  check(w.thread.anchor()?.ent?.species === 'thimble', 'a dodge moved the end of the thread');
});
test('a lunge draws if it goes through anything at all', () => {
  const w = bench();
  still(w, 'lint', 0, 0);
  w.player.x = -100;
  go(w, 100, 0);
  w.player.x = 0; w.player.y = -100;
  go(w, 0, 100);
  check(w.thread.beads.length === 1 && w.thread.shape?.id === 'cross', `${w.thread.shape?.id ?? 'nothing'}: the second one went through something she had already`);
  // A star with one lunge of it through nothing at all is not a star, and somebody says so.
  const star = (spots: number[]): { shape: string; nearly: string } => {
    const v = bench(), R = 112, at = (k: number, r: number, a: number): [number, number] => [r * Math.cos(a + (k * 2 * Math.PI) / 5), r * Math.sin(a + (k * 2 * Math.PI) / 5)];
    for (const k of spots) still(v, 'lint', ...at(k, 0.382 * R, Math.PI / 2));
    [v.player.x, v.player.y] = at(0, R, -Math.PI / 2);
    let nearly = '';
    for (const k of [2, 4, 1, 3, 0]) {
      go(v, ...at(k, R, -Math.PI / 2));
      for (const e of v.events) if (e.e === 'nearly') nearly = e.id;
    }
    return { shape: v.thread.shape?.id ?? '', nearly };
  };
  check(star([0, 1, 3]).shape === 'star', `${star([0, 1, 3]).shape}: that was a star`);
  check(star([0, 1]).shape !== 'star', 'a star out of thin air');
});
test('some of them watch the needle', () => {
  const at = (o: (w: World) => void, x = 80, y = 0): World => {
    const w = bench();
    w.wary = true;
    const e = w.spawn('understudy', x, y);
    e.brain = null;
    o(w);
    go(w, x + 100, y);
    return w;
  };
  const w = at(() => undefined);
  check(w.thread.beads.length === 0 && (w.enemies[0]!.n['hopped'] ?? 0) > 0, 'it did not see that coming');
  const e = w.enemies[0]!;
  w.player.x = e.x - 90;
  w.player.y = e.y;
  go(w, e.x + 100, e.y);
  check(w.thread.beads.length === 1, 'it hopped twice');
  check(at((v) => void (v.enemies[0]!.stun = 9)).thread.beads.length === 1, 'dazed, and it hopped');
  check(at((v) => void (v.enemies[0]!.n['went'] = 1)).thread.beads.length === 1, 'it had its mind on something else, and it hopped');
  check(at((v) => void (v.wary = false)).thread.beads.length === 1, 'nobody watches the needle down there');
});
test('the sum adds up', () => {
  for (let s = 0; s < 6; s++) {
    const all = [...PATCHES.values()], rng = new Rng(s + 40), w = buildWorld(makeRoom(900 + s, 'patch', 3 * s, roomSource(BIOMES[BAND_ORDER[Math.min(3, s >> 1)]!]!)), ENEMIES, PROP_DEFS, BIOMES[BAND_ORDER[Math.min(3, s >> 1)]!]!.furnish);
    const night = { buttons: 60, mended: 9, clock: 260, count: () => 3, hp: 4 };
    equip(w, [], [THREADS[s % THREADS.length]!.hooks(), NEEDLES[s % NEEDLES.length]!.hooks, ...Array.from({ length: 12 }, () => { const d = rng.pick(all); return signed(`patch.${d.id}`, d.make({ matched: rng.chance(0.5), lv: 1, mem: {}, night })); })]);
    const bot = new Bot(BOTS['skilled']!, s);
    const heard = new Set<number>();
    let n = 0, off = '';
    for (let k = 0; k < 120 * 20 && !w.cleared && w.player.state !== 'dead'; k++) {
      w.step(bot.update(w));
      for (const e of w.events) if (e.e === 'pull' && !heard.has(e.id)) {
        heard.add(e.id);
        n++;
        const q = e.sum, things = q.parts.reduce((a, p) => a + p.chips, 0), mult = (1 + q.parts.reduce((a, p) => a + p.mult, 0)) * q.parts.reduce((a, p) => a * p.times, 1);
        if (Math.abs(things - q.chips) > 0.5 || Math.abs(mult / q.mult - 1) > 0.02 || Math.abs((q.chips * q.mult) / Math.max(1, q.total) - 1) > 0.05 + 1 / Math.max(1, q.total)) off ||= `${things.toFixed(1)} of ${q.chips.toFixed(1)}, times ${mult.toFixed(2)} of ${q.mult.toFixed(2)}, for ${q.total}`;
      }
    }
    check(n > 0 && !off, `fight ${s}, ${n} pulls: ${off}`);
  }
});
test('a hit drops the thread, and it can be picked up', () => {
  const w = bench();
  still(w, 'lint', 60, 0); still(w, 'lint', 110, 0);
  go(w, 170, 0);
  w.hurt(1, w.player.x + 10, 0);
  check(w.fallen !== null && w.fallen.th.beads.length === 2 && w.thread.empty, 'nothing on the floor');
  for (let k = 0; k < 90; k++) w.step(noInput());
  check(w.fallen !== null, 'picked itself up while she stood still');
  w.player.x = w.fallen!.x;
  w.player.y = w.fallen!.y;
  w.step(noInput());
  check(w.fallen === null && w.thread.beads.length === 2, `holding ${w.thread.beads.length} after going back for it`);
});
test('a bigger hand beats a tear a smaller one cannot', () => {
  const w = bench(), t = w.addTear({ x: 0, y: 0, ang: 0, eyelets: 3, strain: 60, opensAt: 0 });
  for (let k = 0; k < 5; k++) w.step(noInput());
  w.player.x = 0; w.player.y = 120;
  still(w, 'lint', 0, 60);
  go(w, 0, -120);
  check(w.thread.anchor()?.ent === t, 'should end on the tear');
  check(!t.ready, 'one bit of lint should not be enough');
  const before = t.strain;
  w.pull();
  for (let k = 0; k < 120; k++) w.step(noInput());
  check(!t.dead && t.strain <= before, 'the tear should still be open');
});
test('a tear breathes in, then out', () => {
  const w = bench(), t = w.addTear({ x: 0, y: 0, ang: 0, eyelets: 3, strain: 500, opensAt: 0, brood: ['lint'], every: 1, cap: 8, gust: 4, first: 0.5 });
  w.breath = 100;
  w.player.x = 60; w.player.y = 40;
  let swelled = false, hurt = 0, n = 0;
  for (let k = 0; k < 360 && !hurt; k++) {
    w.step(noInput());
    if (t.swell > 0) {
      if (!swelled) check(w.chalks.some((c) => c.owner === t.id), 'no ring drawn');
      swelled = true;
      n = w.enemies.length;
    }
    for (const e of w.events) if (e.e === 'hurt') hurt++;
    w.events.length = 0;
  }
  check(swelled && hurt === 1 && w.enemies.length === n + 4, `swelled ${swelled}, hurt ${hurt}, ${w.enemies.length - n} came out`);
  const v = bench(), u = v.addTear({ x: 0, y: 0, ang: 0, eyelets: 3, strain: 500, opensAt: 0, brood: ['lint'], every: 1, cap: 8, gust: 4, first: 0.5 });
  v.breath = 100;
  while (u.swell <= 0) v.step(noInput());
  v.mend(u, true, 0);
  v.step(noInput());
  check(v.chalks.length === 0 && v.enemies.length === 0, 'it went on after it was shut');
});
test('nothing dies on the thread', () => {
  const w = bench();
  still(w, 'lint', 60, 0);
  go(w, 170, 0);
  w.damage(w.enemies[0]!, 999, 'burn');
  check(!w.enemies[0]!.dead, 'it died on the thread');
});
test('laces alone never close anything', () => {
  const w = bench(), t = w.addTear({ x: 0, y: 0, ang: 0, eyelets: 3, strain: 5, opensAt: 0 });
  for (let k = 0; k < 5; k++) w.step(noInput());
  w.player.x = 0; w.player.y = 90;
  go(w, 0, -100);
  w.pull();
  for (let k = 0; k < 120; k++) w.step(noInput());
  check(!t.dead, 'closed with nothing on the thread');
});
test('the same seed plays the same fight', () => {
  const play = (): string => {
    const w = buildWorld(makeRoom(77, 'patch', 5, roomSource(BIOMES.garden)), ENEMIES, PROP_DEFS, BIOMES.garden.furnish), b = new Bot(BOTS['average']!, 3);
    equip(w, []);
    for (let i = 0; i < 120 * 12; i++) { w.step(b.update(w)); w.events.length = 0; }
    return `${w.player.x.toFixed(4)},${w.player.y.toFixed(4)},${w.enemies.length},${w.t.toFixed(4)},${w.player.hp}`;
  };
  check(play() === play(), 'two runs with one seed differed');
});

// ---------------------------------------------------------------- the quilt
const src = { patch: patchSource(PATCHES), memory: () => 'm', rule: () => '' };
test('a night can always be finished', () => {
  for (let s = 0; s < 160; s++) {
    const run = newRun({ seed: s * 31 + 1, night: 1, mode: 'sleepless' }, src), r = new Rng(s);
    let n = 0;
    while (run.seams < 4 && n++ < 90) {
      const o = reachable(run);
      if (seamOpen(run) && (r.chance(0.3) || !o.length)) crossSeam(run);
      else if (o.length) mendSquare(run, r.pick(o), false);
      else break;
    }
    check(run.seams === 4, `seed ${s}: stuck after ${run.seams} seams`);
  }
});
test('four cloths a night, one of them packed', () => {
  for (let s = 0; s < 40; s++) {
    const run = newRun({ seed: s, night: 1, pack: 'wool' }, src), f = new Set(run.squares.map((q) => q.fabric));
    check(run.cloths.length === 4 && run.cloths.includes('wool') && [...f].every((x) => run.cloths.includes(x)), `seed ${s}: ${[...f]}`);
  }
});
test('going out of your way does not make it harder', () => {
  const run = newRun({ seed: 4, night: 1 }, src), a = depthAt(run, 6);
  for (const q of run.squares.filter((o) => bandOf(o.r) === 0)) q.state = 'mended';
  check(depthAt(run, 6) === a, 'squares in one band made another harder');
  check(depthAt(run, 11) > depthAt(run, 0), 'the top should be harder than the hem');
});
test('a square belongs to one Four-Patch only', () => {
  const run = newRun({ seed: 4, night: 1 }, src), at = (c: number, r: number) => run.squares[r * 5 + c]!;
  for (const [c, r] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) at(c, r).state = 'mended';
  const four = fourPatch(run, at(1, 1));
  check(four?.length === 4, 'should find it');
  four?.forEach((q) => (q.block = true));
  at(2, 0).state = at(2, 1).state = 'mended';
  check(fourPatch(run, at(2, 1)) === null, 'used squares twice');
  check(typeof linkOf(run, at(0, 0)).matched === 'boolean', 'links');
});
test('a night survives being put down and picked up', () => {
  const run = newRun({ seed: 9, night: 1 }, src);
  mendSquare(run, reachable(run)[0]!, true);
  const back = JSON.parse(JSON.stringify(run)) as typeof run;
  check(JSON.stringify(back) === JSON.stringify(run) && reachable(back).length === reachable(run).length, 'changed in storage');
  nextQuilt(back, src);
  check(back.squares.length === 60 && currentBand(back) === 0, 'the next quilt');
});

// ---------------------------------------------------------------- content
test('creatures', () => {
  for (const e of ENEMIES.values()) {
    // Bosses may keep nameless stagehands.
    check(e.hp > 0 && e.r > 0 && e.mass > 0 && (e.name.length > 0 || e.cost >= 99), `${e.id}: numbers`);
    const w = bench(), q = w.spawn(e.id, 100, 0);
    check(['fluff', 'steel', 'wing', 'button', null].includes(materialOf(q)), `${e.id}: made of nothing`);
  }
});
test('rooms in every band can be built', () => {
  for (const [i, b] of BAND_ORDER.entries()) for (let s = 0; s < 14; s++) for (const type of ['patch', 'snarl'] as const) {
    const spec = makeRoom(s * 7 + i, type, i * 4.6 + 1.5, roomSource(BIOMES[b])), w = buildWorld(spec, ENEMIES, PROP_DEFS, BIOMES[b].furnish);
    check(spec.tears.length >= 2 && spec.tears.every((t) => t.burst.length > 0 && t.strain! > 0), `${b} ${type} ${s}: tears`);
    for (const t of spec.tears) for (const id of [...t.burst, ...(t.brood ?? [])]) check(ENEMIES.has(id.replace('*', '')), `${b}: no creature ${id}`);
    check(w.arena.inside(w.player.x, w.player.y, 10), `${b} ${spec.id}: starts off the cloth`);
  }
  check(strainAt(18) > strainAt(0) * 6, 'strain should climb');
});
test('patches, needles, threads, notions, bindings, pins', () => {
  const night = { buttons: 40, mended: 9, clock: 200, count: () => 2, hp: 3 };
  const uses = (name: string, hooks: ReturnType<(typeof PATCHES extends Map<string, infer P> ? P : never)['make']>[]): void => {
    const w = buildWorld(makeRoom(31, 'patch', 6, roomSource(BIOMES.garden)), ENEMIES, PROP_DEFS), b = new Bot(BOTS['skilled']!, 2);
    w.hooks.push(...hooks);
    equip(w, []);
    for (let i = 0; i < 120 * 5; i++) {
      w.step(b.update(w));
      w.events.length = 0;
      const t = w.thread.tally;
      if (!Number.isFinite(w.player.x + w.player.y) || (t && !Number.isFinite(t.total))) {
        check(false, `${name}: not a number`);
        return;
      }
    }
    check(true, name);
  };
  for (const p of PATCHES.values()) {
    check(p.text.length > 8 && p.matched.length > 2 && p.name.length < 26, `${p.id}: words`);
    uses(p.id, [p.make({ matched: true, lv: 2, mem: {}, night })]);
  }
  for (const n of NEEDLES) uses(`needle ${n.id}`, [n.hooks]);
  for (const n of THREADS) uses(`thread ${n.id}`, [n.hooks()]);
  for (const n of BINDINGS) uses(`binding ${n.id}`, [n.hooks?.() ?? {}]);
  for (const n of PIN_DEFS) uses(`pin ${n.id}`, [n.hooks?.() ?? {}]);
  for (const n of NOTIONS) uses(`notion ${n.id}`, [{ roomStart: (w) => w.after(2, () => n.use(w)) }]);
});
test('bosses stand up', () => {
  for (const l of [...BOSSES.values()].flatMap((b) => b.leans?.map((q) => [b, q] as const) ?? [])) {
    // The words have not changed for twenty years. Only the weight on them.
    check(l[1].saying.replaceAll('*', '') === l[0].saying && /\*[^*]+\*/.test(l[1].saying), `${l[0].id}/${l[1].id}: those are not the same words, or it leans on none of them`);
    check(l[1].about.length > 10 && l[1].about.length <= 110, `${l[0].id}/${l[1].id}: the line for the card is ${l[1].about.length} long`);
  }
  for (const [b, lean] of [...BOSSES.values()].flatMap((q) => Array.from({ length: 1 + (q.leans?.length ?? 0) }, (_, i) => [q, i] as const))) {
    const w = buildBoss(b, 4.6 * b.band + 3, 5, ENEMIES, lean), bot = new Bot(BOTS['skilled']!, 4);
    equip(w, []);
    check(w.boss !== null && w.boss.max > 0, `${b.id}: no bar`);
    for (let i = 0; i < 120 * 14 && !w.cleared && w.player.state !== 'dead'; i++) {
      w.step(bot.update(w));
      w.events.length = 0;
      if (!Number.isFinite(w.player.x + w.player.y + (w.boss?.hp ?? 0))) { check(false, `${b.id}: not a number at ${w.t.toFixed(1)}s`); break; }
    }
  }
});
test('the last fight ends', () => {
  // Whenever it is that she comes apart: before a rip, while it is being chalked, and while it is being made.
  for (const at of [0.2, 0.9, 1.5, 1.9, 2.3, 3]) {
    const w = buildBoss(NELL, 18, 5, ENEMIES), age = new Map<object, number>();
    equip(w, []);
    let t0 = -1, fell = 0, made = 0;
    for (let i = 0; i < 120 * 170 && !w.cleared; i++) {
      w.step(noInput());
      w.events.length = 0;
      w.player.iframes = 1;
      // A rip has been set out for: her finger is on its way.
      const h = w.enemies.find((e) => e.def.id === 'nell')!, setsOut = w.chalks.some((c) => c.owner === h.id && c.kind === 'line');
      if (t0 < 0 && setsOut) t0 = w.t;
      if (t0 >= 0 && w.t - t0 > at - 0.8) { w.n['fell'] = 1; fell++; t0 = 1e9; }
      if (t0 === 1e9 && !setsOut && fell < 5 && !w.n['mending']) t0 = -1;
      for (const t of w.tears) if (!t.dead) { if (!age.has(t)) { age.set(t, w.t); made++; } else if (w.t - age.get(t)! > 1) w.mend(t, true, 0); }
    }
    check(w.cleared && made >= 9, `came apart ${fell} times, ${at} s into it: ${w.cleared ? 'over' : 'still at it'} after ${w.t.toFixed(0)} s with ${made} rips`);
  }
});
test('she never lets her fall apart', () => {
  // Not with ten threads left hanging, and not whatever anybody she is wearing has to say about it.
  for (const looseThreads of [0, 5, 10]) for (const hp of [1, 2, 3]) {
    const w = buildBoss(NELL, 18, 5, ENEMIES), run = { ...newRun({ seed: 5, night: 9, looseThreads }, { patch: () => null, memory: () => '', rule: () => '' }), seams: 4 };
    equip(w, [], [looseHooks(run)]);
    w.player.hp = hp;
    for (let i = 0; i < 6; i++) { w.player.iframes = 0; w.player.state = 'free'; w.hurt(1, w.player.x + 9, w.player.y); }
    check(w.player.hp > 0 && (w.player.state as string) !== 'dead' && w.n['fell'] === 1, `with ${looseThreads} left hanging and ${hp} stuffing: ${w.player.hp}, ${w.player.state}`);
  }
});
test('rules run', () => {
  for (const r of RULES.values()) {
    const band = r.bands[0] ?? 0, bio = BIOMES[BAND_ORDER[band]!], spec = makeRoom(12, 'patch', band * 4.6 + 2, roomSource(bio), r.id), w = buildWorld(spec, ENEMIES, PROP_DEFS, bio.furnish), bot = new Bot(BOTS['average']!, 4);
    r.start?.(w, spec);
    if (r.tick) w.hooks.push({ tick: r.tick });
    equip(w, []);
    for (let i = 0; i < 120 * 8 && !w.cleared; i++) { w.step(bot.update(w)); w.events.length = 0; }
    check(Number.isFinite(w.player.x), `${r.id}: not a number`);
  }
});
test('puzzles are well made', () => {
  const ids = new Set<string>();
  for (const p of PUZZLES) {
    check(!ids.has(p.id), `${p.id} twice`);
    ids.add(p.id);
    const w = puzzleWorld(p);
    for (let i = 0; i < 30; i++) w.step(noInput());
    check(w.arena.inside(p.start.x, p.start.y, 8), `${p.id}: starts off the cloth`);
  }
});
test('first choices', () => {
  const bag = inBag(newMeta(), PATCHES);
  for (const id of FIRST_ROW) {
    const p = PATCHES.get(id);
    check(!!p && bag.has(id), `${id} is there on the first night`);
    if (p) check(!/multiplier|figure|\bset\b|eyelet|Matched/.test(p.text), `${id} says what it does in words nobody has to be taught`);
  }
  for (const f of ['cotton', 'denim', 'silk', 'velvet', 'wool', 'lace']) check(FIRST_ROW.filter((id) => PATCHES.get(id)?.fabric === f).length >= 2, `there is some choice in ${f}`);
});
test('the ragbag', () => {
  const m = newMeta(), first = inBag(m, PATCHES).size;
  check(first >= 12 && first < PATCHES.size, `${first} of ${PATCHES.size} to begin with`);
  for (let i = 0; i < 80 && inBag(m, PATCHES).size < PATCHES.size; i++) {
    const got = newScraps(m, PATCHES, 2);
    check(got.length > 0 && !(m.nights < 3 && got.some((p) => p.rarity === 'heirloom')), `morning ${i}: ${got.map((p) => p.id)}`);
    m.nights++;
  }
  check(inBag(m, PATCHES).size === PATCHES.size && new Set(m.rag).size === m.rag.length, 'some never turn up');
  check(newScraps(m, PATCHES, 2).length === 0, 'more than there are');
});
test('who is at which seam', () => {
  check(seamOrder(false, 77).join() === '0,1,2,3', 'while there is a story each of them has its own');
  const seen = new Set<string>();
  for (let i = 0; i < 80; i++) { const o = seamOrder(true, i * 7919); seen.add(o.join()); check([...o].sort().join() === '0,1,2,3' && o.join() === seamOrder(true, i * 7919).join(), `seams ${i}: ${o.join()}`); }
  check(seen.size > 15, `only ${seen.size} ways of standing`);
  for (const c of CONVOS) if (c.when?.beat !== undefined) check(BOSSES.has(c.when.beat), `${c.id}: nobody called ${c.when.beat} holds a seam`);
  const m = newMeta(), run = newRun({ seed: 3, night: 1 }, { patch: () => null, memory: () => '', rule: () => '' });
  m.done = true; m.doneOn = m.nights + 1; run.over = 'finished'; run.beat = ['smother'];
  bank(m, run, '');
  check(holds(m, { since: [0] }) && !holds(m, { since: [1] }), 'the morning after the end is not a night since');
  bank(m, run, '');
  check(holds(m, { since: [1], beat: 'smother' }) && !holds(m, { beat: 'shears' }), 'one night since, and it was the coat');
});
test('loose threads', () => {
  const src = { patch: () => null, memory: () => '', rule: () => '' };
  const at = (n: number): RunState => newRun({ seed: 5, night: 9, looseThreads: n }, src);
  check(LOOSE.length === 10 && new Set(LOOSE.map((t) => t.name)).size === 10, 'there should be ten, all different');
  check(at(5).hpMax === at(0).hpMax && at(6).hpMax === at(0).hpMax - 1, 'Thin Stuffing');
  check(mercy(at(7)).seam === mercy(at(0)).seam && mercy(at(8)).seam === mercy(at(0)).seam - 1, 'Cold Tea');
  check(nightOf(at(8)) === NIGHT && nightOf(at(9)) < NIGHT, 'Early Light');
  const room = (n: number): World => {
    const w = buildWorld(makeRoom(3, 'patch', 1, roomSource(BIOMES.garden)), ENEMIES, PROP_DEFS, BIOMES.garden.furnish);
    loosen(w, n, false);
    equip(w, [], [looseHooks(at(n))]);
    return w;
  };
  check(room(0).breath === 0 && room(1).breath > 0, 'A Draught');
  check(raised(1) === 0 && raised(2) > 0, 'Raised Voices');
  const eyes = (n: number): boolean => { const w = room(n), e = w.spawn('snippet', 0, 0); e.brain = null; return w.dodges(e); };
  check(!eyes(2) && eyes(3), 'Eyes in Their Heads');
  const hung = (n: number): number => {
    const w = bench(), b = w.spawn('understudy', 60, 0);
    b.stun = 1e9;
    w.hooks = [looseHooks(at(n))];
    go(w, 170, 0);
    for (let k = 0; k < 120 * 4; k++) w.step(noInput());
    return w.thread.beads.length;
  };
  check(hung(4) === 1 && hung(5) === 0, `Teeth: ${hung(4)} and ${hung(5)}`);
  const open = (n: number): number => { const s = makeRoom(3, 'patch', 5, roomSource(BIOMES.harbour)); unmannerly(s, n); return s.concurrency; };
  check(room(7).nerve === room(6).nerve + 1 && room(7).pace > room(6).pace && open(7) === open(6) + 1, 'No Manners');
  // What it costs to be hurt, in a square and at a seam.
  const bite = (n: number, seams = 0, seam = false): number => {
    const w = buildWorld(makeRoom(3, 'patch', 1, roomSource(BIOMES.garden)), ENEMIES, PROP_DEFS, BIOMES.garden.furnish), was = w.player.hp;
    equip(w, [], [looseHooks({ ...at(n), seams })]);
    if (seam) w.boss = { name: '', hp: 1, max: 1, phase: 0 } as never;
    w.hurt(1, 60, 0);
    return was - w.player.hp;
  };
  check([bite(4), bite(5), bite(5, 2, true), bite(9, 3)].join() === '1,2,1,2', `Teeth: ${[bite(4), bite(5), bite(5, 2, true), bite(9, 3)]}`);
  check([bite(9, 2, true), bite(10, 1, true), bite(10, 2, true), bite(10, 2)].join() === '1,1,2,2', `Threadbare: ${[bite(9, 2, true), bite(10, 1, true), bite(10, 2, true), bite(10, 2)]}`);
  check(room(2).eager === 1 && room(3).eager > 1, 'Eyes in Their Heads: at once');
  check(room(10).stats.buttonGain > room(0).stats.buttonGain * 1.5, 'it should pay');
});

test('what she packed is in the quilt', () => {
  const src = { patch: () => null, memory: () => '', rule: () => '' }, count = (r: RunState, b: number, f: string): number => r.squares.filter((q) => Math.floor(q.r / 3) === b && q.fabric === f).length;
  for (const pack of FABRICS) for (let seed = 1; seed <= 60; seed++) {
    const r = newRun({ seed: seed * 7919, night: 9, pack }, src), n = [0, 1, 2, 3].map((b) => count(r, b, pack));
    check(n[0]! >= 4, `${pack}, seed ${seed}: where she begins (${n.join(' ')})`);
    check(n.filter((k) => k >= 4).length >= 3, `${pack}, seed ${seed}: and in all but one of the other parts (${n.join(' ')})`);
  }
  // Nothing packed, nothing changed: the first quilt of all and the one everybody shares are cut as they always were.
  const plain = newRun({ seed: 20260, night: 1 }, src).squares.map((q) => q.fabric[0]).join('');
  check(plain === makeSquares(20260, src, clothsOf(20260)).map((q) => q.fabric[0]).join(''), 'a quilt nobody packed for');
});
test('a telephone held upright', () => {
  // Long squares stand up: the same square with the same people in it, and somebody can still get through it.
  let stood = 0;
  for (let k = 0; k < 24; k++) {
    const b = BIOMES[BAND_ORDER[k % 4]!]!, d = (k % 4) * 4.6 + 1.5, seed = 5000 + k * 37, src = roomSource(b);
    const one = makeRoom(seed, 'patch', d, src), two = makeRoom(seed, 'patch', d, { ...src, tall: true });
    const wide = Math.max(...one.mask.map((r) => r.length)), turned = two.mask.length === wide && wide > one.mask.length;
    if (turned) stood++;
    const cells = (m: readonly string[]): number => m.join('').replace(/[^#]/g, '').length;
    check(two.id === one.id && cells(two.mask) === cells(one.mask) && two.tears.length === one.tears.length, `${one.id}: the same cloth and as many tears`);
    const w = buildWorld(two, ENEMIES, PROP_DEFS, b.furnish), a = w.arena;
    check(two.tears.every((t) => a.inside(t.x, t.y, 20)) && a.inside(two.start.x, two.start.y, 10) && w.props.every((p) => p.r === 0 || a.inside(p.x, p.y)), `${one.id}, standing up: everything in it is on it`);
    if (k < 8) {
      const bot = new Bot(BOTS['expert']!, k + 1);
      equip(w, []);
      w.player.hp = 99;
      for (let i = 0; i < 120 * 90 && !w.cleared; i++) {
        w.step(bot.update(w));
        w.events.length = 0;
      }
      check(w.cleared || w.tears.some((t) => t.dead), `${one.id}, standing up: can be mended`);
    }
  }
  check(stood > 12, `and most of them did stand up (${stood} of 24)`);
});
test('the post says on what terms', () => {
  const src = { patch: () => 'x', memory: () => '', rule: () => '' }, r = newRun({ seed: 5, night: 3, mode: 'daily', day: '2026-12-27', go: 2 }, src);
  check(/27 December: [\d,]+ \(second go\)/.test(quiltText(r, 'x')), `which go it was (${quiltText(r, 'x').split('\n')[0]})`);
  r.gentle = 2;
  check(quiltText(r, 'x').includes('(second go, with some help)'), 'and whether there was help');
  check([1, 6, 7, 11, 12, 13, 21, 22, 23, 111].map(nth).join() === 'first,sixth,7th,11th,12th,13th,21st,22nd,23rd,111th', 'and can count');
});
test('it is only rot', () => {
  const src = { patch: () => 'x', memory: () => '', rule: () => '' };
  let low = 0, well = 0;
  for (let seed = 1; seed <= 400; seed++) for (const hp of [1, 6]) {
    const r = newRun({ seed: seed * 31, night: 3 }, src);
    r.hp = hp;
    for (let k = 0; k < 6; k++) spreadFray(r, new Rng(seed * 7 + k));
    const gone = r.squares.some((q) => q.type === 'tea' && bandOf(q.r) === 0 && (q.state === 'loose' || q.state === 'hole'));
    if (gone) hp === 1 ? low++ : well++;
  }
  check(low === 0 && well > 60, `the tea is left alone while she is nearly empty (${low}), and not otherwise (${well} of 400)`);
});
test('the first quilt of all', () => {
  const src = { patch: () => 'x', memory: () => '', rule: () => '' }, q = newRun({ seed: 20260, night: 1, first: true }, src).squares;
  check(!q.some((s) => s.type === 'stall') && !q.some((s) => s.type === 'snarl' && bandOf(s.r) === 0), 'nobody is selling anything yet, and there are no knots at the bottom of it');
  check(q.filter((s) => s.type === 'patch').every((s) => s.patch !== null), 'and every plain square has something on it');
});
test('what she answered: the quilt', () => {
  const src = { patch: patchSource(PATCHES), memory: () => 'm', rule: () => 'patience' }, blank = LETTERS.length;
  check(blank === SLOTS.length + 1 && new Set(LETTERS.map((l) => l.id)).size === blank, 'one for every number of words there can be at the top');
  check(newRun({ seed: 5, night: 1 }, src).letter === undefined && letterOf({}) === undefined, 'on any other night she has not touched it');
  const later = Array.from({ length: 600 }, (_, i) => afterwards(i * 7919));
  check(later.every((k) => k === undefined || (LETTERS[k]!.after !== undefined && k !== 2 && k !== 0)) && new Set(later).size === 5 && later.filter((k) => k !== undefined).length > 330, 'and afterwards there is something of hers in it, most nights');
  check(crossedOut.bands.length === 0 && RULES.get('crossed') === crossedOut, 'nobody but her crosses anything out');
  for (let seed = 1; seed <= 40; seed++) {
    // Somebody finished a quilt last night.
    const old = newRun({ seed: seed * 977, night: 8 }, src);
    for (const q of old.squares) if (q.patch) Object.assign(q, { state: 'mended', stitch: [0.1, 0.1, 0.9, 0.9] });
    const last = { squares: old.squares.filter((q) => q.state === 'mended').map((q) => ({ c: q.c, r: q.r, f: q.fabric, p: q.patch, m: q.memory, s: q.stitch })) };
    for (const kept of [last, null]) {
      const r = newRun({ seed: seed * 7919, night: 9, letter: 2 }, src), quiet = (): string => [0, 1, 2, 3].map((b) => r.squares.filter((q) => bandOf(q.r) === b && q.type !== 'patch').map((q) => q.type).sort().join()).join('|'), was = quiet();
      letterOf(r)!.quilt!(r, kept, src);
      check(quiet() === was, `seed ${seed}: with as much tea in every part as there would have been (${was}, then ${quiet()})`);
      const left = r.squares.filter((q) => q.left);
      check(left.length === 4 && [0, 1, 2, 3].every((b) => left.filter((q) => bandOf(q.r) === b).length === 1), `seed ${seed}: one in every part (${left.map((q) => q.r)})`);
      check(left.every((q) => q.state === 'mended' && q.patch !== null && q.type === 'patch' && q.r % 3 !== 2), `seed ${seed}: mended, and not at the top of anything`);
      check(!seamOpen(r) && reachable(r).length >= 3 && currentBand(r) === 0, `seed ${seed}: no seam is open for it`);
      check(!r.squares.some((q) => q.state !== 'mended' && left.some((k) => k.patch === q.patch)), `seed ${seed}: and nothing on offer that she has already`);
      if (kept) check(left.every((q) => { const o = last.squares.find((k) => k.c === q.c && k.r === q.r)!; return o.p === q.patch && o.f === q.fabric && o.s === q.stitch; }), `seed ${seed}: just where and as it was sewn`);
      check(activePatches(JSON.parse(JSON.stringify(r)) as RunState, PATCHES).length === 4, `seed ${seed}: all four of them working from the start`);
    }
    const x = newRun({ seed: seed * 7919, night: 9, letter: 3 }, src);
    letterOf(x)!.quilt!(x, null, src);
    check(x.squares.every((q) => (q.rule === 'crossed') === (q.r % 3 === 1 && (q.type === 'patch' || q.type === 'snarl'))), `seed ${seed}: the middle row of every part, wherever there is anything to fight`);
  }
});
test('what she answered: the rooms', () => {
  // Crossed out: nobody walks over it, a needle does, and then there is a way through.
  const w = bench();
  crossedOut.start!(w, { start: { x: 0, y: 220 }, tears: [], props: [], furniture: [], seed: 1 } as unknown as Parameters<NonNullable<typeof crossedOut.start>>[1]);
  const bars = BARS.get(w)!, b = bars.find((q) => q.x0 > 120 && q.y0 > 40 && q.y0 < 180)!;
  check(bars.length > 16 && bars.every((q) => Math.hypot(q.x0 - q.x1, q.y0 - q.y1) < 60), `stitches from corner to corner (${bars.length})`);
  // Square on to one of them: n is straight across it.
  const mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2, L = Math.hypot(b.x1 - b.x0, b.y1 - b.y0), nx = -(b.y1 - b.y0) / L, ny = (b.x1 - b.x0) / L, side = (q: { x: number; y: number }): number => (q.x - mx) * nx + (q.y - my) * ny;
  const put = (d: number): void => { w.player.x = w.player.px = mx + nx * d; w.player.y = w.player.py = my + ny * d; w.player.vx = w.player.vy = 0; };
  put(60);
  for (let i = 0; i < 200; i++) w.step({ ...noInput(), mx: -nx, my: -ny });
  check(side(w.player) > 8, `she cannot walk over it (${side(w.player).toFixed(0)})`);
  put(150);
  const e = w.spawn('lint', mx - nx * 60, my - ny * 60);
  let over = false;
  for (let i = 0; i < 480 && !over; i++) {
    w.player.hp = 9;
    w.step(noInput());
    if (!e.dead && side(e) > 4 && Math.hypot(e.x - mx, e.y - my) < 60) over = true;
  }
  check(!over && !e.dead, 'and nor can lint');
  e.dead = true;
  put(60);
  go(w, mx - nx * 90, my - ny * 90);
  check(b.gone >= 0 && side(w.player) < 0, `through it with the needle, and it comes undone (${side(w.player).toFixed(0)})`);
  put(-60);
  for (let i = 0; i < 120; i++) w.step({ ...noInput(), mx: nx, my: ny });
  check(side(w.player) > 20, `and then there is a way through (${side(w.player).toFixed(0)})`);

  // Begun: go through the needle and the pull is worth half as much again, once; and then the needle is back.
  const v = bench(), t = v.addTear({ x: 0, y: 0, ang: 0, eyelets: 3, strain: 400, opensAt: 0 });
  LETTERS[4]!.room!(v, { rule: '' } as never);
  v.applyStats();
  for (let i = 0; i < 80; i++) v.step(noInput());
  const nd = v.props.find((p) => p.def.id === 'herneedle')!;
  check(!!nd && Math.abs(nd.y) < 1 && Math.abs(nd.x) > t.len / 2 && t.maxStrain < 400, 'her needle, at the end of it, and some of it done');
  v.player.x = v.player.px = nd.x - 60;
  v.player.y = v.player.py = 90;
  for (const x of [-10, 10]) { const l = v.spawn('lint', nd.x - 30 + x, 60); l.stun = 9; }
  go(v, nd.x - 30, -10 + 60 - 20);
  const plain = v.tally().total;
  v.player.x = nd.x - 60; v.player.y = 0;
  go(v, nd.x + 40, 0);
  check(v.thread.ply > 0 && nd.dead, 'her thread comes along');
  const both = v.tally();
  check(both.total >= Math.round(both.chips * both.mult) * HERS - 1 && plain > 0, `half as much again (${plain}, then ${both.total})`);
  // Knocked out of her hand it lies there with everything still on it, that included; and while it does there is no other.
  const held = v.thread.beads.length;
  v.player.iframes = 0;
  v.hurt(1, v.player.x + 30, v.player.y);
  check(!v.thread.ply && v.fallen!.th.ply > 0, 'dropped, with hers still on it');
  for (let i = 0; i < 60; i++) v.step(noInput());
  check(!v.props.some((p) => p.def.id === 'herneedle' && !p.dead), 'and no second needle while it lies there');
  v.player.hp = 9;
  v.player.x = v.player.px = v.fallen!.x;
  v.player.y = v.player.py = v.fallen!.y;
  for (let i = 0; i < 40 && v.fallen; i++) v.step(noInput());
  check(v.thread.ply > 0 && v.thread.beads.length === held, `fetched back, hers and all (${v.thread.beads.length} of ${held})`);
  // Cut to nothing it is gone, hers with it.
  { const z = new Thread(); z.begin(0, 0, 0); z.ply = 3; z.drop(1); check(z.ply === 0, 'a thread that is cut away takes hers with it'); }
  v.pull();
  check(!v.thread.ply, 'and it is used up');
  for (let i = 0; i < 260; i++) v.step(noInput());
  check(v.props.some((p) => p.def.id === 'herneedle' && !p.dead) === !t.dead, 'back where it was, if there is still anything to sew');

  // Her shadow: everything in it keeps still, and nothing outside it does.
  const u = bench();
  LETTERS[5]!.room!(u, { rule: '' } as never);
  u.applyStats();
  const crowd = Array.from({ length: 6 }, (_, i) => u.spawn('lint', 300 + i * 14, 60 + (i % 2) * 20)), far = u.spawn('lint', -560, 300);
  u.player.x = u.player.px = -600;
  u.player.y = u.player.py = -330;
  let still = 0, moved = 0;
  for (let i = 0; i < 120 * 14; i++) {
    u.player.hp = 9;
    const was = crowd.map((q) => [q.x, q.y] as const), k = LEAN.get(u)!;
    u.step(noInput());
    if (k.phase === 2) for (const [j, q] of crowd.entries()) if (!q.dead && inShade(k, q.x, q.y)) {
      still++;
      if (Math.hypot(q.x - was[j]![0], q.y - was[j]![1]) > 1.2) moved++;
    }
    else if (inShade(k, far.x, far.y) && k.k < 0.05) check(false, 'no shadow, and somebody under it');
  }
  check(still > 200 && moved < still * 0.08, `they keep still when she looks (${still} looks, ${moved} fidgets)`);

  // And every one of them can be played through, on every kind of cloth there is.
  for (const k of [1, 3, 4, 5]) for (let b2 = 0; b2 < 4; b2++) {
    const biome = BIOMES[BAND_ORDER[b2]!], spec = makeRoom(40 + k * 7 + b2, 'patch', b2 * 4.6 + 1, roomSource(biome), k === 3 ? 'crossed' : ''), q = buildWorld(spec, ENEMIES, PROP_DEFS, biome.furnish);
    if (k === 3) crossedOut.start!(q, spec);
    LETTERS[k]!.room?.(q, spec);
    equip(q, [], [{ stats: (st) => void (st.mult += 2 * b2) }]);
    const bot = new Bot(BOTS['skilled']!, 3);
    let i = 0;
    while (!q.cleared && i++ < 120 * 150) { q.player.hp = 9; q.step(bot.update(q)); q.events.length = 0; }
    check(q.cleared, `${LETTERS[k]!.id} in the ${biome.id}: ${(q.t).toFixed(0)}s and not done`);
    if (k === 1) check(q.props.filter((p) => p.def.id === 'herpin').length >= 4, `pins in the ${biome.id} (${q.props.filter((p) => p.def.id === 'herpin').length})`);
  }
});
test('a thread taken away in mid-air', () => {
  const w = bench();
  for (const x of [40, 90, 140]) w.spawn('lint', x, 0).stun = 9;
  w.player.x = w.player.px = -20;
  w.player.y = w.player.py = 0;
  w.player.charges = 3;
  const i = { ...noInput(), ax: 1, ay: 0, lunge: true, assist: 0, reach: 230 };
  w.step(i);
  i.lunge = false;
  for (let k = 0; k < 4; k++) w.step(i);
  check(w.player.state === 'lunge', 'she is in the air');
  w.thread = new Thread();
  for (let k = 0; k < 60; k++) w.step(i);
  check(w.player.state === 'free' && w.thread.strokes.length === 1 && w.thread.beads.length > 0, `and comes down with a new one (${w.thread.strokes.length}, ${w.thread.beads.length})`);
});
test('the wall of quilts', () => {
  const wall: { end: string; n: number }[] = [];
  // Two finished ones early on, and then sixty nights of trying.
  for (let n = 0; n < 62; n++) {
    wall.unshift({ end: n === 3 || n === 7 ? 'finished' : 'fell', n });
    hang(wall);
    check(wall[0]!.n === n, `tonight's quilt hangs in front (${n})`);
  }
  check(wall.length === 40 && wall.some((q) => q.n === 3) && wall.some((q) => q.n === 7), `what was finished stays up: ${wall.map((q) => q.n).join(' ')}`);
  // Nothing but finished ones: then it is the oldest that comes down.
  for (let n = 100; n < 150; n++) { wall.unshift({ end: 'finished', n }); hang(wall); }
  check(wall.length === 40 && wall[0]!.n === 149 && wall.at(-1)!.n === 110, `and then the oldest comes down: ${wall.map((q) => q.n).join(' ')}`);
});
test('the wardrobe', () => {
  check(COATS.every((c) => c.id === '' || DRESS[c.id] !== undefined), 'something in the bag has never been sewn');
  check(Object.keys(DRESS).every((id) => coatById(id)), 'something was sewn that is not in the bag');
  check(new Set(COATS.map((c) => c.name)).size === COATS.length, 'two things in the bag have the same name');
  for (const c of COATS) for (const back of [false, true]) {
    const e = new Emb(1);
    inDress(c.id, () => { dollBody(e, back); dollArm(e); dollLeg(e); dollKnot(e); });
    check(e.n > 0 && e.data.subarray(0, e.n * 12).every((v) => Number.isFinite(v)), `${c.name} has a hole in it that nobody put there`);
  }
  check(COAT_TALK.every((c) => c.when?.coat === undefined || coatById(c.when.coat) !== undefined), 'somebody admires a coat that does not exist');
});

test('badges', () => {
  const m = newMeta(), run = newRun({ seed: 3, night: 1 }, src);
  check(earn(m, null).length === 0 && earn(m, run).length === 0, 'a badge for nothing');
  check(new Set(BADGES.map((b) => b.id)).size === BADGES.length, 'a badge twice');
  for (const c of [0, 1, 2]) for (const r of [0, 1, 2]) run.squares[r * 5 + c]!.state = 'mended';
  run.stats.mended = 9;
  const got = earn(m, run).map((b) => b.id);
  check(got.includes('first') && got.includes('nine') && got.length === 2, `nine squares earned ${got}`);
  check(earn(m, run).length === 0, 'the same badge again');
  run.over = 'finished';
  run.pins = [];
  run.clock = 340;
  const more = earn(m, run).map((b) => b.id);
  check(['top', 'light', 'early'].every((x) => more.includes(x)), `finishing earned ${more}`);
});
test('words', () => {
  const ids = new Set<string>();
  for (const c of CONVOS) {
    check(!ids.has(c.id), `conversation ${c.id} twice`);
    ids.add(c.id);
    check(c.lines.length > 0, `${c.id} says nothing`);
  }
  for (const c of CONVOS) for (const l of [c.when?.after, c.when?.before, c.when?.later]) for (const i of l === undefined ? [] : typeof l === 'string' ? [l] : l) check(ids.has(i), `${c.id} waits for ${i}, which does not exist`);
  for (const l of [MEMORY_LIST, BUTTON_LIST, KEEPSAKE_LIST] as { id: string }[][]) check(new Set(l.map((x) => x.id)).size === l.length, 'an id is used twice');
  for (const b of [0, 1, 2, 3]) check(MEMORY_LIST.filter((m) => m.band === b).length >= 15, `band ${b} has too few memories for one night`);
  for (const k of KEEPSAKE_LIST) check(k.choices.some((c) => !c.cost), `${k.id}: nothing free to choose`);
  const m = newMeta();
  for (const who of ['pomfret', 'agnes', 'cat', 'unwin'] as const) check(nextConvo(m, CONVOS, who, new Rng(1)) !== null, `${who} has nothing to say on the first evening`);
  check(CONVOS.some((c) => holds(m, c.when)), 'conditions');
});

// ---------------------------------------------------------------- mischief
test('a cat on the keyboard', () => {
  for (const [k, b] of BAND_ORDER.entries()) for (let s = 0; s < 4; s++) {
    const r = new Rng(s * 9 + k), w = buildWorld(makeRoom(s + 50, 'snarl', k * 4.6 + 2, roomSource(BIOMES[b])), ENEMIES, PROP_DEFS, BIOMES[b].furnish), i = noInput();
    w.hooks.push({ hurt: (_w, h) => void (h.amount = 0) });
    equip(w, []);
    for (let n = 0; n < 120 * 12; n++) {
      if (r.chance(0.08)) Object.assign(i, { mx: r.spread(1), my: r.spread(1), ax: r.spread(1), ay: r.spread(1), reach: r.chance(0.3) ? undefined : r.range(0, 400) });
      i.lunge = r.chance(0.07);
      i.pull = r.chance(0.015);
      i.notion = r.chance(0.002);
      w.step(i);
      w.events.length = 0;
      const p = w.player;
      if (!Number.isFinite(p.x + p.y) || w.enemies.some((e) => !Number.isFinite(e.x + e.y))) { check(false, `${b} ${s}: not a number at ${(n * DT).toFixed(1)}s`); break; }
      if (n % 60 === 0 && p.state === 'free') check(w.arena.inside(p.x, p.y, 1), `${b} ${s}: off the cloth at ${p.x | 0},${p.y | 0}`);
    }
    check(w.enemies.length < 80 && w.shots.length < 400, `${b} ${s}: ${w.enemies.length} creatures, ${w.shots.length} shots`);
  }
});

console.log(`\n${good} checks passed, ${bad} failed`);
for (const f of fails.slice(0, 40)) console.log(` - ${f}`);
if (fails.length > 40) console.log(` ...and ${fails.length - 40} more`);
process.exit(bad ? 1 : 0);
