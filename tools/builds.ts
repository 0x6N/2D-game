// node tools/run.mjs tools/builds.ts [rooms per bot=10] [only=random,silk,BIG,dream] [played=0] [cards=0]
// What a whole quilt does to a pull: builds of 4, 10 and 18 patches, a third of them matched, at the depth where people have that many.
//   random    somebody who takes what comes: four cloths, plain and fine as the map mixes them
//   a cloth   somebody who takes every bit of silk they see
//   A PATH    somebody who has read the cards (the table below is the curator's: which patches were made for each other)
//   dream     the best cards there are, one after another, whether or not any map would ever have them
// Focused builds are picked the way people pick: a hand of five is held up, and they take one that suits, and of those the one that does
// most for the pull with what they have already. So these are builds within reach, not the best on paper; the dream is the best on paper.
//
// The pulls are real: bots made them, wearing a build of that size (a different one in every room). At each, every card there is was asked
// what it would have added by itself, to the worth, to the multiplier and on top, and any build can be worked out from that afterwards.
// Patches that keep books of their own (what ended the last pull, whether this figure has been worn yet) are told what happened as it
// happens, so they know. What this cannot see is a patch that would have put more on the thread than was there: those count for nothing
// here except where whoever made the pull was wearing one. For them, played=8 has the bots play eight rooms each in the build itself.
//
// Everything is in tears: 1.00 is one ordinary tear at that depth. Aim: random at 18, middle pull 0.45 to 0.7; focused, 0.8 to 1.3; one
// pull in a hundred no more than 8 times the middle one; and nothing anybody could lay hands on with a middle pull above 3.
// cards=3, 9 or 16 prints what every single card is worth at that depth instead, in ordinary builds of that size (about a minute; `only` can name cards or a cloth).
import { BAND_ORDER, BIOMES, ENEMIES, PATCHES, PROP_DEFS, roomSource } from '../src/content/index.ts';
import { buildWorld, makeRoom, strainAt } from '../src/run/rooms.ts';
import { patchSource } from '../src/run/run.ts';
import { FABRICS, type Fabric, type PatchDef } from '../src/run/types.ts';
import { Bot, BOTS } from '../src/sim/bot.ts';
import type { Hooks } from '../src/sim/hooks.ts';
import { baseStats } from '../src/sim/stats.ts';
import type { Thread } from '../src/sim/thread.ts';
import type { Prop } from '../src/sim/ents.ts';
import { World } from '../src/sim/world.ts';
import { Rng } from '../src/core/rng.ts';

const rooms = Number(process.argv[2] ?? 10), only = (process.argv[3] ?? '').split(',').filter((s) => s && s !== 'all'), played = Number(process.argv[4] ?? 0), cards = Number(process.argv[5] ?? 0);
const SIZES = [{ n: 4, d: 3 }, { n: 10, d: 9 }, { n: 18, d: 16 }], WHO = ['player', 'veteran'], HAND = 5, TRIES = 14;

/** The curator's table: what was made to be worn together. */
const PATHS: Record<string, string> = {
  BIG: 'tacky apron quilting-bee dust-bunnies knot-in-the-end lint-trap cobwebs double-knee rivets back-pocket button-press slip pucker blind-stitch by-a-thread pin-money stage-fright loud-shirt best-foot odd-sock fainting-couch overdressed counting-sheep airing-cupboard bolster mitten-string picot laddered-tights bell-pull bottom-drawer',
  QUICK: 'one-size-up hand-me-down knuckles bar-tack turn-ups hammer-loop nimble casting-on hot-iron featherstitch flying-geese quick-change third-musketeer party-piece cold-hands school-shoes fifth-fitting second-prize',
  FIGURES: 'extra-thread stitch-in-time bootstraps slip casting-on rolled-hem eye-of-the-needle tartan-trews pucker blind-stitch loud-shirt swagger-coat quick-change curtain-call petticoats party-piece cold-hands counting-sheep swatch-book prince-tights second-prize',
  SETS: 'carpet-beater pocket-fluff dust-bunnies lint-trap magnet tray rivets loose-button button-press openwork string-vest tacky eye-of-the-needle odd-sock curtain-call static-cling hook-and-eye tea-strainer home-sweet-ho',
  LOOPS: 'playpen cobwebs rolled-hem tartan-trews pucker blanket-fort drawstring antimacassar fifty-four-loops exit-pursued',
  ANCHORS: 'apron knuckles loose-button bar-tack gong button-press hammer-loop back-pocket bootstraps notches best-foot costume-jewellery bell-pull usherettes-torch fifth-fitting',
  LACING: 'extra-thread carpet-beater hot-iron featherstitch counting-sheep picot hook-and-eye school-shoes lace-cuffs laddered-tights bell-pull tea-strainer cat-flap bottom-drawer usherettes-torch fifty-four-loops',
  DROPPED: 'back-pocket fainting-couch darned-elbow mitten-string visible-mending long-johns coat-came-back',
  COMFORT: 'playpen tray gong turn-ups slip by-a-thread swagger-coat take-a-bow lining darned-elbow cold-hands counting-sheep static-cling knit-one hard-wearing bolster blanket-fort long-johns duffel-coat string-vest antimacassar lace-cuffs cat-flap prince-tights landing-curtain nine-feet coat-came-back exit-pursued',
  BUTTONS: 'notches nimble take-a-bow costume-jewellery duffel-coat drawstring swatch-book',
  GROWTH: 'pocket-fluff hand-me-down notches seven-league party-piece overdressed visible-mending lining hard-wearing bottom-drawer second-prize',
};
for (const [k, ids] of Object.entries(PATHS)) for (const id of ids.split(' ')) if (!PATCHES.has(id)) console.log(`(${k} names "${id}", which is not a patch any more)`);

const every = [...PATCHES.values()], night = { buttons: 60, mended: 9, clock: 260, count: () => 3, hp: 4 };
/** What a patch that grows has grown to by this depth, in the hands of somebody who means it to. */
const grown = (id: string, d: number): Record<string, number> => ({
  notches: { n: Math.round(d * 1.1) }, overdressed: { n: Math.round(d * 0.7) }, 'visible-mending': { n: Math.round(d * 0.3) }, 'bottom-drawer': { 'put by': Math.round(d * 0.55) },
  'party-piece': { fig: 2, run: 3 }, 'loose-button': { been: Math.round(d * 0.5) }, 'second-prize': { fig: 1, mult: 1 }, 'pocket-fluff': { fluff: Math.min(10, Math.round(d * 0.7)) }, 'seven-league': { far: d * 3 }, lining: { left: 1 },
} as Record<string, Record<string, number>>)[id] ?? {};

/** One card, face up or matched: number 2i is patch i, 2i + 1 the same one matched. */
const K = every.length * 2, idOf = (k: number): PatchDef => every[k >> 1]!, no = new Map(every.map((p, i) => [p.id, i]));
const make = (k: number, d: number): Hooks => idOf(k).make({ matched: k % 2 === 1, lv: 1, mem: { ...grown(idOf(k).id, d) }, night });
/** Every third one put on is matched. */
const slot = (i: number, q: number): number => i * 2 + (q % 3 === 0 ? 1 : 0);
/** A hand as the map would deal it, from these four cloths. */
const draw = patchSource(PATCHES);
const deal = (rng: Rng, cloths: readonly Fabric[], d: number, n: number, not: ReadonlySet<number> = new Set()): number[] => {
  const out: number[] = [];
  for (let k = 0; out.length < n && k < 120; k++) {
    const i = no.get(draw(rng, rng.pick([...cloths]), Math.min(3, Math.floor(d / 4.6)), rng.chance(0.15)) ?? '');
    if (i !== undefined && !not.has(i) && !out.includes(i)) out.push(i);
  }
  return out;
};
const cloths4 = (rng: Rng, must: readonly Fabric[] = []): Fabric[] => [...must, ...rng.shuffle(FABRICS.filter((f) => !must.includes(f)))].slice(0, 4);

// ------------------------------------------------------------------ the pulls

/** Which hooks only write things down, by patch. The rest are left alone: they move creatures about. */
const BOOKS: Record<string, (keyof Hooks)[]> = {
  'one-size-up': ['pull'], 'quick-change': ['roomStart', 'pull'], 'best-foot': ['roomStart', 'pull'], 'bar-tack': ['roomStart', 'pull'], 'hot-iron': ['strung'], 'loud-shirt': ['shape', 'strung'], 'third-musketeer': ['strung'],
  nimble: ['roomStart', 'tick', 'pull'], 'flying-geese': ['lungeEnd', 'pull', 'tick'], 'party-piece': ['pull'], 'second-prize': ['roomStart', 'pull'], 'double-knee': ['tick'], 'stitch-in-time': ['strung'], cobwebs: ['strung'],
  'knot-in-the-end': ['roomStart'], 'fainting-couch': ['roomStart'],
};
const nothing = (): void => undefined;
const DUMB = ['emit', 'freeze', 'slowmo', 'catch', 'mat', 'dropButtons', 'dropStuffing', 'heal', 'after', 'spawn', 'strain', 'mend', 'endShot', 'shoot', 'areaDamage', 'blast', 'damage', 'exhale', 'hurt', 'snap'];

interface Pull { room: number; chips: number; mult: number; final: number; furniture: boolean; beads: number; dc: Float32Array; dm: Float32Array; f: Float32Array; was: number }

/** Asks every card what it would do for each pull, and keeps the books of those that keep any. Nothing it does can touch the room. */
const clerk = (w: World, d: number, room: number, out: Pull[]): Hooks => {
  const s = Object.create(w) as World & { hooks: Hooks[]; player: unknown }, own = (k: string, v: unknown): void => void Object.defineProperty(s, k, { value: v, writable: true });
  let blind = false;
  for (const k of DUMB) own(k, nothing);
  own('hazard', () => ({ dead: false }));
  own('n', Object.create(w.n));
  own('hooks', []);
  own('stats', baseStats());
  own('player', w.player);
  Object.defineProperty(s, 'enemies', { get: () => (blind ? [] : w.enemies) });
  const all = Array.from({ length: K }, (_, k) => make(k, d));
  const tell = (what: keyof Hooks) => (_w: World, ...a: unknown[]): void => {
    s.player = Object.create(w.player);
    blind = what === 'shape';
    for (let k = 0; k < K; k++) if (BOOKS[idOf(k).id]?.includes(what)) (all[k]![what] as ((...q: unknown[]) => void) | undefined)?.(s, ...a);
    blind = false;
  };
  const count = (h: Hooks[], th: Thread): { chips: number; mult: number; final: number } => {
    s.player = w.player;
    s.hooks = h;
    s.stats = baseStats();
    for (const q of h) q.stats?.(s.stats);
    const t = World.prototype.tally.call(s, th);
    return { chips: t.chips, mult: t.mult, final: t.final };
  };
  tell('roomStart')(w);
  return {
    tick: tell('tick'), strung: tell('strung'), shape: tell('shape'), lungeEnd: tell('lungeEnd'),
    pull: (_w, c, th) => {
      if (th === w.thread) {
        const b = count([], th), q: Pull = { room, ...b, furniture: c.anchor.ent?.etype === 'prop' && !(c.anchor.ent as Prop).def.pin, beads: c.n, dc: new Float32Array(K), dm: new Float32Array(K), f: new Float32Array(K), was: c.total };
        for (let k = 0; k < K; k++) {
          const t = count([all[k]!], th);
          q.dc[k] = t.chips - b.chips;
          q.dm[k] = t.mult - b.mult;
          q.f[k] = t.final / b.final;
        }
        out.push(q);
      }
      tell('pull')(w, c, th);
    },
  };
};

const run = (d: number, bot: string, seed: number, worn: readonly number[], watch?: (w: World) => Hooks): { w: World; hits: number } => {
  const bio = BIOMES[BAND_ORDER[Math.min(3, Math.floor((d + 0.3) / 4.6))]!], w = buildWorld(makeRoom(3100 + seed * 41, seed % 5 === 4 ? 'snarl' : 'patch', d, roomSource(bio)), ENEMIES, PROP_DEFS, bio.furnish);
  // First in the queue, so that it sees every pull before anything else has reacted to it.
  if (watch) w.hooks.unshift(watch(w));
  w.hooks.push(...worn.map((k) => make(k, d)));
  w.applyStats();
  w.player.charges = w.stats.pins;
  w.player.hp = 3 + (seed % 4);
  w.purse = 60;
  for (const q of w.hooks.slice()) q.roomStart?.(w);
  const b = new Bot(BOTS[bot]!, seed);
  let hits = 0;
  for (let i = 0; !w.cleared && w.player.state !== 'dead' && i < 120 * 70; i++) {
    w.step(b.update(w));
    for (const e of w.events) if (e.e === 'hurt') hits += e.amount;
    w.events.length = 0;
  }
  return { w, hits };
};

/** Every pull made in this many rooms, by dolls wearing `n` patches each. */
const record = (d: number, n: number): Pull[] => {
  const out: Pull[] = [];
  WHO.forEach((bot, j) => {
    for (let s = 0; s < rooms; s++) {
      const rng = new Rng(s * 7 + j * 1000 + n), worn = deal(rng, cloths4(rng), d, n).map(slot);
      run(d, bot, s + j * 100, worn, (w) => clerk(w, d, s + j * 100, out));
    }
  });
  return out;
};

/** Cards that put things on the thread, or in the way of it. No replay can see that, so they are worn, and what they brought is taken off again. */
const BRINGS = new Set('extra-thread tacky carpet-beater pocket-fluff hand-me-down dust-bunnies knot-in-the-end playpen loose-button magnet button-press turn-ups eye-of-the-needle pucker by-a-thread static-cling string-vest hook-and-eye tea-strainer nine-feet'.split(' '));
/** Everything pulled in a few rooms by somebody wearing this among others, against the same pulls without what the card itself had hung there. */
const brought = (d: number, n: number, card: number): number => {
  let on = 0, off = 0;
  const id = idOf(card).id, few = Math.max(3, Math.round(rooms * 0.6));
  WHO.forEach((bot, j) => {
    for (let s = 0; s < few; s++) {
      const rng = new Rng(s * 11 + j * 1000 + n), worn = deal(rng, cloths4(rng), d, n - 1, new Set([card >> 1])).map(slot), mine = new Set<object>();
      run(d, bot, s + j * 100 + 40, worn, (w) => {
        const h = make(card, d), put = w.catch, spawn = w.spawn, prop = w.addProp, emit = w.emit;
        let busy = false;
        w.catch = (b) => { if (busy) mine.add(b.ent); put.call(w, b); };
        w.spawn = (...a) => { const e = spawn.apply(w, a); if (busy) mine.add(e); return e; };
        w.addProp = (...a) => { const e = prop.apply(w, a); if (busy) mine.add(e); return e; };
        // The clasp does not hang anything: it moves things into the way, and says which.
        w.emit = (e) => { if (busy && id === 'magnet' && e.e === 'patch') for (const q of [...w.enemies, ...w.props]) if (q.x === e.x && q.y === e.y) mine.add(q); emit.call(w, e); };
        const mind = <A extends unknown[]>(f: ((...a: A) => void) | undefined) => (...a: A): void => {
          const was = busy, th = w.thread, end = th.strokes.length - w.stats.spool + 1;
          if (f === h.lunge && id === 'knot-in-the-end') for (const b of th.beads) if (b.k < end) mine.add(b.ent);
          busy = true;
          f?.(...a);
          busy = was;
        };
        // Its own hooks go on here, in front, so that the hand is counted before anybody has reacted to it.
        return {
          ...Object.fromEntries((Object.keys(h) as (keyof Hooks)[]).map((k) => [k, k === 'tally' || k === 'stats' ? h[k] : mind(h[k] as (...a: unknown[]) => void)])),
          pull: (z, c, th) => {
            const all = th.beads, short = id === 'extra-thread' ? th.strokes.length - w.stats.spool + 1 : 0;
            if (th === w.thread) {
              on += z.tally(th).total;
              th.beads = all.filter((b) => !mine.has(b.ent) && b.k >= short);
              off += z.tally(th).total;
              th.beads = all;
            }
            mind(h.pull)(z, c, th);
          },
        };
      });
    }
  });
  return on / Math.max(1, off);
};

const POCKET = no.get('back-pocket') ?? -1;
/** What each of those pulls comes to in this build. Back Pocket needs to know what everything else made of the one before. */
const count = (ps: readonly Pull[], build: readonly number[], sum?: number[][]): number[] => {
  const pocket = build.find((k) => k >> 1 === POCKET) !== undefined, out = new Array<number>(ps.length);
  let kept = 0, room = -1;
  ps.forEach((p, i) => {
    let c = p.chips, m = p.mult, f = p.final;
    for (const k of build) {
      c += p.dc[k]!;
      m += p.dm[k]!;
      f *= p.f[k]!;
    }
    let v = Math.max(1, c * m * f);
    sum?.push([c, m, f]);
    if (pocket) {
      if (p.room !== room) kept = 0;
      room = p.room;
      if (p.furniture) kept += v * 1.5;
      else {
        v += kept;
        kept = 0;
      }
    }
    out[i] = v;
  });
  return out;
};
const at = (xs: readonly number[], q: number): number => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))] ?? 0;
/** What people feel when they look at a card: the ordinary pull, and a little of what happens on a good one. */
const good = (xs: readonly number[]): number => at(xs, 0.5) + 0.25 * at(xs, 0.8);

// ------------------------------------------------------------------ picking

const best = (ps: readonly Pull[], from: readonly number[], have: readonly number[]): number => {
  let k = -1, v = -1;
  for (const i of from) {
    const g = good(count(ps, [...have, slot(i, have.length)]));
    if (g > v) {
      v = g;
      k = i;
    }
  }
  return k;
};
/** Five are held up at a time; one that suits is taken, and of those the one that does most. */
const pick = (ps: readonly Pull[], rng: Rng, d: number, n: number, cloths: readonly Fabric[], suits: (p: PatchDef) => boolean): number[] => {
  const have: number[] = [];
  while (have.length < n) {
    const hand = deal(rng, cloths, d, HAND, new Set(have.map((k) => k >> 1))), like = hand.filter((i) => suits(every[i]!)), i = best(ps, like.length ? like : hand, have);
    if (i < 0) break;
    have.push(slot(i, have.length));
  }
  return have;
};
const names = (b: readonly number[]): string => b.map((k) => idOf(k).id + (k % 2 ? '+' : '')).join(' ');

const f2 = (x: number): string => (x >= 9.95 ? x.toFixed(1) : x.toFixed(2)).padStart(5);
const t0 = Date.now();
for (const { n, d } of SIZES) {
  if (cards && cards !== d) continue;
  const ps = record(d, n), S = strainAt(d), bare = count(ps, []).map((v) => v / S), was = ps.map((p) => p.was / S);
  console.log(`\n${n} patches at depth ${d}, one tear = ${Math.round(S)}: ${ps.length} pulls, ${(ps.reduce((a, p) => a + p.beads, 0) / ps.length).toFixed(1)} things on each. As made: middle ${f2(at(was, 0.5))}, 99th ${f2(at(was, 0.99))}. In nothing but a coat: ${f2(at(bare, 0.5))}, 99th ${f2(at(bare, 0.99))}`);
  if (cards) {
    // Each card inside a dozen ordinary builds of the others: everything pulled with it on, against everything pulled without.
    const inn = Array.from({ length: 12 }, (_, s) => { const r = new Rng(s + 500); return deal(r, cloths4(r), d, n - 1).map(slot); });
    const sum = (xs: number[]): number => xs.reduce((a, x) => a + x, 0), pc = (g: number): string => `${g >= 1 ? '+' : ''}${Math.round((g - 1) * 100)}%`.padStart(6);
    for (const p of every) {
      if (only.length && !only.includes(p.id) && !only.includes(p.fabric)) continue;
      const i = no.get(p.id)!, gain = [0, 1].map((m) => sum(inn.map((b) => { const o = b.filter((k) => k >> 1 !== i); return sum(count(ps, [...o, i * 2 + m])) / sum(count(ps, o)); })) / inn.length);
      const hung = BRINGS.has(p.id) ? [0, 1].map((m) => brought(d, n, i * 2 + m)) : null;
      console.log(`  ${p.id.padEnd(20)} ${p.fabric.padEnd(7)} ${p.rarity.padEnd(8)} ${gain.map((g, m) => pc(hung ? hung[m]! : g)).join(' ')}${hung ? '  (by what it hung on the thread)' : ''}`);
    }
    continue;
  }
  console.log(`  ${'build'.padEnd(10)}  middle   90th   99th  99th:middle   luckiest of ${TRIES}   made of (mean)`);
  const row = (name: string, builds: number[][], show = false): void => {
    if (only.length && !only.includes(name)) return;
    const parts: number[][] = [], each = builds.map((b) => count(ps, b, parts).map((v) => v / S)), mean = (j: number): number => parts.reduce((a, q) => a + q[j]!, 0) / parts.length, all = each.flat(), mid = at(all, 0.5), top = at(all, 0.99), mids = each.map((x) => at(x, 0.5)), i = mids.indexOf(Math.max(...mids));
    let line = `  ${name.padEnd(10)}   ${f2(mid)}  ${f2(at(all, 0.9))}  ${f2(top)}   x${(top / mid).toFixed(1).padStart(4)}          ${f2(mids[i]!)}     ${mean(0).toFixed(0).padStart(4)} x ${mean(1).toFixed(1).padStart(4)} x ${mean(2).toFixed(2)}`;
    if (played > 0) {
      const live: number[] = [];
      let t = 0, shut = 0, hits = 0, dead = 0;
      for (let s = 0; s < played; s++) for (const [j, bot] of WHO.entries()) {
        const r = run(d, bot, s + j * 100, builds[(s * 2 + j) % builds.length]!, () => ({ pull: (_w, c) => void live.push(c.total / S) }));
        t += r.w.t;
        shut += r.w.tearsShut;
        hits += r.hits;
        if (r.w.player.state === 'dead') dead++;
      }
      line += `   | played: middle ${f2(at(live, 0.5))}  99th ${f2(at(live, 0.99))}  ${(shut / (t / 60)).toFixed(1).padStart(4)} tears a minute, ${(hits / played / WHO.length).toFixed(2)} hits a room${dead ? `, died ${dead}` : ''}`;
    }
    console.log(line);
    if (show) console.log(`             ${names(builds[i]!)}`);
  };
  const tries = (f: (rng: Rng) => number[]): number[][] => Array.from({ length: TRIES }, (_, s) => f(new Rng(s * 13 + n)));
  row('random', Array.from({ length: TRIES * 4 }, (_, s) => { const r = new Rng(s * 5 + 1 + n); return deal(r, cloths4(r), d, n).map(slot); }));
  for (const f of FABRICS) row(f, tries((r) => pick(ps, r, d, n, cloths4(r, [f]), (p) => p.fabric === f || p.rarity === 'heirloom')), only.length > 0);
  for (const [name, ids] of Object.entries(PATHS)) {
    const on = new Set(ids.split(' '));
    row(name, tries((r) => pick(ps, r, d, n, cloths4(r), (p) => on.has(p.id))), only.length > 0);
  }
  const dream: number[] = [];
  while (dream.length < n) dream.push(slot(best(ps, every.map((_, i) => i).filter((i) => !dream.some((k) => k >> 1 === i)), dream), dream.length));
  row('dream', [dream], true);
}
console.log(`\n(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
