// One night from dusk to whatever ends it: map, square, map, seam, map...
import type { App } from './app.ts';
import { letterOf } from '../content/letters.ts';
import { MapScene, type MapOpts } from './scenes/map.ts';
import { RoomScene, type RoomResult } from './scenes/room.ts';
import { PlaceScene } from './scenes/place.ts';
import { TeaScene } from './scenes/tea.ts';
import { type Goods, StallScene } from './scenes/stall.ts';
import { KeepsakeScene } from './scenes/keepsake.ts';
import { BAND_ORDER, BIOMES, BOSSES, ENEMIES, PATCHES, PROP_DEFS, RULES, roomSource } from '../content/index.ts';
import { crossSeam, depthAt, mendSquare, mercy, newRun, nextQuilt, patchSource, progress, seamDepth, STALL, stallPrice, type NewRun } from '../run/run.ts';
import { isHeirloom, activePatches, equip, signed } from '../run/build.ts';
import { buildBoss, buildWorld, makeRoom } from '../run/rooms.ts';
import { linkOf, bandOf, idx, type QuiltSource } from '../run/quilt.ts';
import type { RunState, Square } from '../run/types.ts';
import { saveJson, store } from './settings.ts';
import type { Hooks } from '../sim/hooks.ts';
import { NEEDLES } from '../content/needles.ts';
import { THREADS, threadById } from '../content/threads.ts';
import { NOTIONS, notionById } from '../content/notions.ts';
import { BINDINGS, bindingById } from '../content/bindings.ts';
import { PIN_DEFS } from '../content/pins.ts';
import { share } from '../sim/sum.ts';
import { PATTERNS, PATTERN_IDS, SHAPE_IDS, type PatternId, type ShapeId } from '../sim/patterns.ts';
import { award, choose, notice, type ChoiceOpt, morningCard } from './overlays.ts';
import { earn, feats } from '../run/badges.ts';
import type { World } from '../sim/world.ts';
import { recordOf, type Meta } from '../run/meta.ts';
import { turnable } from '../view/quiltpicture.ts';
import { Rng, hashString } from '../core/rng.ts';
import { KEEPSAKE_LIST, memoryLine, memorySource } from '../content/words.ts';
import { FABRIC } from '../art/fabrics.ts';
import { thinkOfNell } from '../art/nell.ts';
import type { SimEvent } from '../sim/events.ts';
import type { Enemy } from '../sim/ents.ts';
import { patchIcon } from '../art/icons.ts';
import { FABRICS } from '../run/types.ts';
import { emblem } from '../art/emblems.ts';
import { sewLast } from '../view/sewnwords.ts';
import { LAST_Y } from '../view/mapview.ts';
import { ANSWERS, SLOTS, STAKES } from '../content/story.ts';
import { pickPuzzle, puzzleWorld, type PullPuzzle } from '../content/trials.ts';
import { Thread } from '../sim/thread.ts';
import { lessonWorld } from '../content/lesson.ts';
import { spritesOf } from '../art/creatures/index.ts';
import { dress } from '../art/coats.ts';
import { said } from '../content/meant.ts';
import { leanOf, seamOrder } from '../content/leans.ts';
import type { BossDef } from '../content/biomes/types.ts';
import { num } from '../ui/kit.ts';
import { dangling, looseHooks, loosen, raised, unmannerly } from '../run/loose.ts';
import { bindingIcon } from '../art/bindings.ts';
import { FIRST_ROW, inBag } from '../run/ragbag.ts';
import { say } from '../run/say.ts';
import { segIntersect } from '../core/math.ts';
import { NELL } from '../content/bosses/nell.ts';
import { dressLinen } from './scenes/last.ts';

const POCKETS = 2;

export class Night {
  readonly run: RunState;
  onOver: (run: RunState, by: string) => void = () => undefined;
  onLast: (run: RunState) => void = () => undefined;
  onPause: () => void = () => undefined;
  /** Asked to see what has been mended so far. */
  onPatches: (figures?: boolean) => void = () => undefined;
  private by = '';
  private readonly src: QuiltSource;

  constructor(private readonly app: App, private readonly meta: Meta, o: NewRun | null, resume?: RunState) {
    // The post is the same for everybody; otherwise a quilt is cut from what is in the ragbag.
    const mode = resume?.mode ?? o?.mode ?? 'night';
    const cut = patchSource(PATCHES, mode === 'daily' ? undefined : inBag(meta, PATCHES));
    const first: QuiltSource['patch'] = (rng, fabric, band, fine, row) => {
      const easy = row === 0 ? FIRST_ROW.filter((id) => PATCHES.get(id)?.fabric === fabric) : [];
      return easy.length ? rng.pick(easy) : cut(rng, fabric, band, fine);
    };
    this.src = { patch: meta.nights === 0 && mode === 'night' ? first : cut, memory: memorySource(mode === 'daily' ? [] : meta.memories), rule: this.ruleSource(mode === 'daily') };
    this.run = resume ?? newRun(o!, this.src);
    // Whatever was said at the top last night has been on her mind since.
    if (!resume) letterOf(this.run)?.quilt?.(this.run, meta.gallery.find((q) => q.end === 'finished' && !q.post) ?? null, this.src);
    app.run = this.run;
  }

  private ruleSource(post: boolean) {
    // The better she knows the place, the more often it has something up its sleeve; and never the same thing twice in a night, while there is another.
    const n = this.meta.nights, often = post ? 0.3 : this.meta.done ? 0.45 : n >= 6 ? 0.34 : 0.2, had = new Set<string>();
    return (rng: Rng, band: number, type: string): string => {
      if (type !== 'patch' && type !== 'snarl') return '';
      // The first night has enough rules in it already.
      if (n === 0 && band === 0 && !post) return '';
      const pool = [...RULES.values()].filter((r) => r.bands.includes(band));
      if (!pool.length || !rng.chance(type === 'snarl' ? Math.max(0.35, often) : often)) return '';
      const left = pool.filter((r) => !had.has(r.id)), id = rng.weighted(left.length ? left : pool, (r) => r.weight).id;
      had.add(id);
      return id;
    };
  }

  /** Somebody has stopped, given up, or gone to another window. Whatever this night was still in the middle of comes to nothing. */
  gone = false;
  /** The night as it was when she went into the fight she is in. One that is left in the middle begins again from the start: nothing gained. But whoever puts it down themselves (and the page they do it on says so) has paid what it had cost her by then, or nobody would ever lose one. A window that shuts by itself, on a telephone that has begun to ring, costs nothing. */
  private door: string | null = null;
  private inside: { w: World; hp: number; run: number } | null = null;
  private spent(door: string): string {
    const at = this.inside;
    if (!at || at.w.player.hp <= 0) return door;
    const d = JSON.parse(door) as RunState, cost = Math.max(0, at.hp - at.w.player.hp);
    d.hp = Math.max(1, at.run - cost);
    d.stats.hurt += cost;
    d.notions = [...this.run.notions];
    d.seen = [...this.run.seen];
    return JSON.stringify(d);
  }
  save(): void {
    if (this.gone) return;
    // However it ended, a night is kept until the morning has been seen (Game.settle puts it away): it is worth coming back for.
    if (this.door !== null) store.set('run', this.spent(this.door));
    else saveJson('run', this.run);
    saveJson('meta', this.meta);
  }

  private rng(label: string): Rng {
    return new Rng((this.run.seed ^ hashString(`${label}:${progress(this.run)}:${this.run.buttons}`)) >>> 0);
  }

  map(fresh?: number): void {
    if (this.gone) return;
    const run = this.run;
    if (run.owe) return void this.handOver().then(() => this.map(fresh));
    if (run.mode === 'sleepless' && run.over === 'finished') {
      const had = run.looseThreads, rec = recordOf(run, run.night);
      nextQuilt(run, this.src);
      const more = dangling(run, had).map((t) => `**${t.name}.** ${t.text}`).join('\n');
      const quilt = turnable(this.app, rec, 0.8), kept = run.folded?.length ?? 0;
      return void morningCard(this.app, {
        go: 'And another one', name: rec.name, picture: quilt.el, turn: quilt.turn, found: [], best: false,
        how: `Folded, and there is another one underneath. Whatever was **reinforced** on it goes on working from the bottom of the pile. It is not going to get light, and there is a little less of you than there was.${more ? `\n\nAnd something has come loose.\n${more}` : ''}`,
        rows: [['Quilts folded', `${run.quilts}`], ['Squares mended so far', `${run.stats.mended}`], ['Patches still working underneath', `${kept}`]],
      }).then(() => this.map());
    }
    this.save();
    if (run.over === 'finished') {
      this.onLast(run);
      return;
    }
    if (run.over) {
      this.onOver(run, this.by || run.over);
      return;
    }
    this.app.audio.play('map');
    this.app.audio.mix({ main: 1, lift: 0.4 });
    this.app.audio.prepare(BIOMES[BAND_ORDER[Math.min(3, run.seams)]!].music);
    // She is coming, some night or other, and her hand takes some working out: one way of holding it each time the lights are down.
    if (!this.meta.done && run.seams >= 1) this.app.meanwhile = thinkOfNell;
    this.app.go(() => new MapScene(this.app, run, {
      patches: PATCHES, icons: patchIcon, bandNames: BAND_ORDER.map((b) => BIOMES[b].name), bossNames: [0, 1, 2, 3].map((b) => this.saying(b)), bossLeans: [0, 1, 2, 3].map((b) => this.leaning(b)),
      memory: memoryLine, rule: (id) => RULES.get(id) ?? null, fresh, last: sewLast(this.meta.words, ANSWERS, LAST_Y, this.meta.done), bird: this.meta.done, ...this.sinceLast(), unseen: (id) => this.meta.memories.length >= 40 && id !== '' && !this.meta.memories.includes(id), learned: this.meta.learned, intro: this.meta.nights === 0 && !run.seams ? STAKES : undefined,
      onPause: () => this.onPause(), onPatches: () => this.onPatches(),
      onGo: (p) => {
        if (p.kind === 'seam') this.seam();
        else this.enter(p.q);
      },
    }));
  }

  /** What there is on the map of last night, and of what has been done about it since. */
  private sinceLast(): Pick<MapOpts, 'before' | 'letter' | 'onLetter'> {
    const l = letterOf(this.run), m = this.meta, id = `letter.${l?.id}${m.done ? '.after' : ''}`, say = m.done ? l?.after : l?.map;
    if (!l) return {};
    // (Afterwards it is another quilt every time, and nobody has taken anything out of it.)
    return { ...(m.done ? {} : { before: m.gallery.find((q) => q.squares.length > 0 && !q.post)?.squares ?? [] }), ...(!say || m.learned.includes(id) ? {} : { letter: say, onLetter: () => void m.learned.push(id) }) };
  }

  private saying(band: number): string {
    const b = this.bossFor(band);
    return b ? this.words(b).saying : '...';
  }
  /** What it says and how it says it. (Once it has been talked over it says what it meant, however it is standing.) */
  private words(b: BossDef): { saying: string; lines: string[] } {
    const w = said(b, this.meta.done), l = b.leans?.[this.lean(b) - 1];
    return l && !this.meta.done ? { ...w, saying: l.saying } : w;
  }
  /** Which word it leans on tonight. Settled the first time anybody asks, and then that is how it is until morning. */
  private lean(b: BossDef): number {
    const run = this.run, m = this.meta, post = run.mode === 'daily';
    return ((run.lean ??= {})[b.id] ??= leanOf(b, post ? 1 : m.foes[b.id] ?? 0, post ? -1 : m.leant[b.id] ?? 0, run.seed));
  }
  /** A word of warning for the card on the seam, if it has been met this way before. */
  private leaning(band: number): string {
    const b = this.bossFor(band), l = b?.leans?.[this.lean(b) - 1];
    return !b || !l ? '' : this.meta.met.includes(`lean.${b.id}.${l.id}`) ? l.about : this.meta.done ? 'It has another way of standing tonight.' : 'The same words. It is leaning on a different one tonight.';
  }
  private bossFor(band: number): BossDef | undefined {
    const run = this.run, at = seamOrder(run.mode === 'daily' || (this.meta.done && run.mode === 'night') || (run.quilts ?? 0) > 0, run.seed, run.quilts)[band];
    return [...BOSSES.values()].find((b) => b.band === at);
  }

  /** Every hook that is not a patch: needle, thread, pins, bindings, help settings. */
  private kit(): Hooks[] {
    const run = this.run, out: Hooks[] = [signed(`needle.${run.needle}`, NEEDLES.find((n) => n.id === run.needle)?.hooks ?? {}), signed(`thread.${run.thread}`, threadById(run.thread).hooks())];
    for (const b of run.bindings) {
      const h = bindingById(b)?.hooks?.();
      if (h) out.push(signed(`strip.${b}`, h));
    }
    for (const p of run.pins) {
      const h = PIN_DEFS.find((q) => q.id === p)?.hooks?.();
      if (h) out.push(signed(`pin.${p}`, h));
    }
    // Help is asked for in the middle of things, so it is read in the middle of things. (Not "from the next square".)
    out.push({
      by: 'help',
      stats: (st) => { st.mult += this.app.settings.gentle * 0.25; st.hurtIframes += this.app.settings.gentle * 0.25; },
      hurt: (w, h) => {
        const g = this.app.settings.gentle;
        if (this.app.settings.strongThread) h.keepThread = true;
        if (g >= 5 || (g > 0 && w.rng.chance(g * 0.13))) h.cancel = true;
      },
    });
    if (this.run.looseThreads > 0) out.push(looseHooks(this.run));
    return out;
  }

  /** Two pins that are good for one go a night. They wait until everybody else has had their say about a hit: it may be that nothing is going to come of it. */
  private lastly(): Hooks[] {
    const run = this.run, out: Hooks[] = [], left = (id: string): boolean => run.pins.includes(id) && !run.seen.includes(`pin.${id}`);
    if (left('safety')) out.push({ hurt: (w, h) => {
      if (h.cancel || !left('safety') || w.player.hp + w.player.shield - h.amount > 0) return;
      run.seen.push('pin.safety');
      h.cancel = true;
      w.player.hp = Math.min(2, w.stats.maxHp);
      w.emit({ e: 'heal', amount: 1, hp: w.player.hp });
    } });
    if (left('duck')) out.push({ hurt: (w, h) => {
      if (h.cancel || h.keepThread || !left('duck') || w.thread.beads.length < 2) return;
      run.seen.push('pin.duck');
      h.keepThread = true;
    } });
    return out;
  }

  private prepare(w: World): void {
    const run = this.run;
    this.door = JSON.stringify(run);
    this.roomHurt = this.fetched = this.fetchedPull = 0;
    this.toll.clear();
    w.levels = { ...run.slips };
    w.maxHpBase = run.hpMax;
    w.purse = run.buttons;
    equip(w, activePatches(run, PATCHES), this.kit());
    w.hooks.push(...this.lastly());
    w.player.hp = Math.min(run.hp, w.stats.maxHp);
    this.inside = { w, hp: w.player.hp, run: run.hp };
    this.helped();
    w.notion = () => {
      const id = run.notions[0], d = id ? notionById(id) : undefined;
      if (!d) return false;
      run.notions.shift();
      d.use(w);
      return true;
    };
    loosen(w, run.looseThreads, w.boss !== null);
  }

  /** Whether anybody has asked Settings to make it easier, at any time tonight. */
  private helped(): void {
    const s = this.app.settings;
    this.run.gentle = Math.max(this.run.gentle, s.gentle, s.strongThread || s.speed < 1 ? 1 : 0);
  }

  /** Badges earned by what just happened. */
  private merit(): void {
    award(this.app, earn(this.meta, this.run));
  }
  /** Beads on a thread that was dropped and fetched back, until it is pulled; then until something shuts. */
  private fetched = 0;
  private fetchedPull = 0;
  private roomHurt = 0;

  private readonly toll = new Map<string, number>();
  private culprit(x: number, y: number, w: World): string {
    if (w.tears.some((t) => t.open && !t.dead && Math.hypot(t.x - x, t.y - y) < 6)) return 'tear';
    let who = '', bd = 1e9;
    for (const f of w.enemies) {
      const d = Math.hypot(f.x - x, f.y - y) - (f.boss ? 120 : f.r);
      if (d < bd) {
        bd = d;
        who = f.def.id;
      }
    }
    return who || 'tear';
  }

  private watch = (events: readonly SimEvent[], w: World): void => {
    const s = this.run.stats, m = this.meta, f = feats(this.run);
    let look = false;
    for (const e of events) {
      if (e.e === 'thread') this.fetched = e.what === 'regrabbed' ? e.n : 0;
      else if (e.e === 'mend') {
        look = true;
        if (this.fetchedPull) f['back'] = Math.max(f['back'] ?? 0, this.fetchedPull);
      }
      if (e.e === 'pull') {
        look = true;
        f['thread'] = Math.max(f['thread'] ?? 0, e.n);
        this.fetchedPull = this.fetched;
        this.fetched = 0;
        s.pulls++;
        s.beads += e.n;
        for (const p of e.patterns) {
          s.patterns[p.id] = (s.patterns[p.id] ?? 0) + 1;
          if (!this.run.sewn.includes(p.id)) {
            // First time tonight: a flourish and a few buttons.
            this.run.sewn.push(p.id);
            w.dropButtons(e.ax, e.ay, 3);
          }
        }
        const shape = e.patterns.find((p) => PATTERNS[p.id].kind === 'shape'), set = e.patterns.find((p) => PATTERNS[p.id].kind === 'set');
        if (shape) {
          const page = `${set ? `${set.id}.` : ''}${shape.id}`;
          m.book[page] = (m.book[page] ?? 0) + 1;
        }
        if (e.mine) s.lastSum = e.sum;
        if (e.mine && e.n >= 2) {
          const did = (s.did ??= {});
          for (const id of new Set(this.run.squares.flatMap((q) => (q.state === 'mended' && q.patch ? [q.patch] : [])))) {
            const d = (did[id] ??= [0, 0]), p = e.sum.parts.find((k) => k.by === `patch.${id}`);
            d[0] += p ? Math.max(0, share(e.sum, p)) : 0;
            d[1]++;
          }
        }
        if (e.total > s.best) {
          s.best = e.total;
          s.bestSum = e.sum;
          s.bestHand = e.patterns.map((p) => p.id).join(',');
        }
      } else if (e.e === 'die') {
        if (e.src !== 'mend' || e.sewn) s.kills++;
        if (e.sewn) s.sewn++;
        const id = (e.ent as Enemy).def.id;
        m.foes[id] = (m.foes[id] ?? 0) + 1;
      } else if (e.e === 'hurt') {
        this.roomHurt += e.amount;
        f['band'] = (f['band'] ?? 0) + e.took;
        s.hurt += e.took;
        // Whoever has cost her the most in this square is who gets the blame for it.
        const by = e.by?.def.id ?? this.culprit(e.sx, e.sy, w);
        this.toll.set(by, (this.toll.get(by) ?? 0) + e.amount);
        this.by = [...this.toll].reduce((a, b) => (b[1] >= a[1] ? b : a))[0];
      }
    }
    if (look) this.merit();
  };

  /** Figures this player has sewn at least once: the only ones a tear may ask for. */
  private known(): ShapeId[] {
    // (The post asks everybody for the same things.)
    if (this.run.mode === 'daily') return ['running', 'cross', 'zigzag', 'snowflake'];
    const k = SHAPE_IDS.filter((s) => this.meta.patterns[s] || this.run.stats.patterns[s]);
    return k.length ? k : ['running'];
  }

  /** Into the pocket. Safe to do twice: what is picked up after the last knot is counted then. */
  private bank(r: RoomResult): void {
    this.door = null;
    this.helped();
    const run = this.run, n = r.world.n, hp = r.world.player.hp, b = (n['buttons'] ?? 0) - (n['banked'] ?? 0);
    n['banked'] = n['buttons'] ?? 0;
    run.buttons += b;
    run.stats.buttons += b;
    if (n['seen'] === undefined) {
      run.hp = Math.max(0, hp);
      run.stats.time += r.time;
    } else run.hp = Math.min(run.hpMax, run.hp + Math.max(0, hp - n['seen']));
    n['seen'] = hp;
    this.merit();
  }

  private common(w: World) {
    const th = threadById(this.run.thread);
    return {
      buttons: this.run.buttons, onPause: () => this.onPause(), onPatches: (figures?: boolean) => this.onPatches(figures), onEvents: this.watch, thread: { color: th.color, glow: th.glow },
      notions: () => this.run.notions.map((n) => notionById(n)!).filter(Boolean),
      coach: { learned: this.meta.learned, rooms: this.meta.totals.mended + this.run.stats.mended },
      since: this.run.stats.time,
      patches: [
        ...(this.run.folded ?? []).filter((q) => PATCHES.has(q.patch)).map((q) => ({ id: q.patch, fabric: PATCHES.get(q.patch)!.fabric, on: false, under: true })),
        ...this.run.squares.filter((q) => q.state === 'mended' && q.patch && PATCHES.has(q.patch)).map((q) => ({ id: q.patch!, fabric: q.fabric, on: linkOf(this.run, q, isHeirloom(PATCHES)).matched, under: false })),
      ],
      met: this.meta.learned.includes('mend') ? this.meta.met : undefined,
      known: new Set<string>([...Object.keys(this.meta.patterns), ...Object.keys(this.run.stats.patterns)]),
      // It is over the moment it happens, whatever anybody does with the window while she comes apart.
      onFell: () => {
        this.door = null;
        this.run.over = 'fell';
        this.save();
      },
      onDeath: (r: RoomResult) => {
        this.leaveThread(r.world);
        this.bank(r);
        this.run.over = 'fell';
        this.save();
        this.onOver(this.run, this.by);
      },
    };
  }

  /** Where she fell, her thread goes on hanging. */
  private leaveThread(w: World): void {
    const th = w.fallen?.th ?? w.thread, a = w.arena, pts: number[] = [];
    for (const s of th.strokes) pts.push(s.x0 / a.w, s.y0 / a.h, s.x1 / a.w, s.y1 / a.h);
    const p = w.player;
    if (pts.length < 4) pts.push(p.x / a.w - 0.12, p.y / a.h, p.x / a.w + 0.12, p.y / a.h);
    this.meta.hanging = { band: Math.min(3, this.run.seams), path: pts.map((v) => Math.round(v * 1000) / 1000), beads: Math.max(2, Math.min(7, w.lastBeads)) };
  }

  /** Last night's thread, waiting in the first square of the band where you fell. Go through it and it pulls itself. */
  private hang(w: World): void {
    const g = this.run.hanging, a = w.arena;
    if (!g) return;
    const th = new Thread();
    for (let i = 0; i + 3 < g.path.length; i += 4) {
      const A = w.freeSpot(g.path[i]! * a.w, g.path[i + 1]! * a.h, 16), x = A.x, y = A.y, B = w.freeSpot(g.path[i + 2]! * a.w, g.path[i + 3]! * a.h, 16);
      th.strokes.push({ x0: x, y0: y, x1: B.x, y1: B.y, hits: 0, loaded: false, mid: [] });
      th.born.push(-9);
    }
    if (!th.strokes.length) return;
    w.ghosts.push({ th, t: Infinity, kind: 'hanging' });
    w.after(0.6, () => {
      for (let i = 0; i < g.beads; i++) {
        const s = th.strokes[i % th.strokes.length]!, u = w.rng.range(0.2, 0.8);
        w.spawn('lint', s.x0 + (s.x1 - s.x0) * u, s.y0 + (s.y1 - s.y0) * u, { emerge: 0.01 }).poor = true;
      }
    });
    w.hooks.push({
      lungeEnd: () => {
        const gh = w.ghosts.find((o) => o.kind === 'hanging'), s = w.thread.strokes[w.thread.strokes.length - 1];
        if (!gh || !s || !gh.th.strokes.some((o) => segIntersect(s.x0, s.y0, s.x1, s.y1, o.x0, o.y0, o.x1, o.y1))) return;
        gh.t = 0;
        this.run.hanging = null;
        this.meta.hanging = null;
        const z = gh.th.strokes[gh.th.strokes.length - 1]!;
        w.dropButtons(z.x1, z.y1, 6 + g.beads);
        w.emit({ e: 'thread', what: 'regrabbed', x: z.x1, y: z.y1, n: g.beads, old: true });
      },
    });
  }

  /** A single thread, a still life, and a number. */
  private onePull(q: Square): void {
    const run = this.run, m = this.meta, rng = new Rng(q.seed), tier = Math.min(4, bandOf(q.r) + (rng.chance(0.3) ? 1 : 0));
    const p = pickPuzzle(rng, tier, run.mode === 'daily' ? run.seen : [...run.seen, ...Object.keys(m.trials)]), biome = BIOMES[BAND_ORDER[bandOf(q.r)]!];
    this.puzzle(p, biome.floor, { ...biome.mood }, memoryLine(q.memory), (solved, tries) => {
      // (Only now. Stopping half way and coming back is not a way of being asked something easier.)
      run.seen.push(p.id);
      if (!m.memories.includes(q.memory)) m.memories.push(q.memory);
      if (solved && !(m.trials[p.id]! <= tries)) m.trials[p.id] = tries;
      this.mended(q, solved && tries <= 1);
      if (solved) (run.owe ??= {}).slip = this.slip(rng);
      this.save();
      this.map(idx(q.c, q.r));
    }, { memory: q.memory, blooms: biome.blooms, fresh: !m.memories.includes(q.memory) });
  }

  /** Shows a One Pull puzzle; also used by Dame Agnes. */
  puzzle(p: PullPuzzle, palette: import('../art/floors.ts').FloorPalette, mood: import('../gfx/renderer.ts').Mood, caption: string, then: (solved: boolean, tries: number) => void, square?: { memory: string; blooms?: readonly string[]; fresh?: boolean }): void {
    const w = puzzleWorld(p);
    this.app.audio.play('trial');
    this.app.go(() => new RoomScene(this.app, w, {
      palette, mood, seed: 11, caption, buttons: this.run.buttons, onPause: () => this.onPause(), thread: { color: 0xd2332e, glow: 0 },
      memory: square?.memory, blooms: square?.blooms, fresh: square?.fresh, puzzle: { name: p.name, strokes: p.strokes, hint: p.hint }, known: new Set(SHAPE_IDS),
      onClear: () => then(true, (w.n['tries'] ?? 0) + 1), onDeath: () => undefined, onLeave: () => then(false, w.n['tries'] ?? 0),
    }));
  }

  private enter(q: Square): void {
    if (q.type === 'tea') return void this.tea(q);
    if (q.type === 'stall') return void this.stall(q);
    if (q.type === 'keepsake') return void this.keepsake(q);
    if (q.type === 'onepull') return this.onePull(q);
    const run = this.run, biome = BIOMES[BAND_ORDER[bandOf(q.r)]!];
    const spec = makeRoom(q.seed, q.type, depthAt(run, q.r), { ...roomSource(biome), figures: this.known(), tall: window.innerHeight > window.innerWidth * 1.15 }, q.rule);
    unmannerly(spec, run.looseThreads);
    // Nobody minds two holes at once, once they have shut three.
    if (this.meta.totals.mended + run.stats.mended < 3) spec.concurrency = 1;
    // The very first square is a lesson, though it does not say so.
    const lesson = this.meta.nights === 0 && run.stats.mended === 0 && !this.meta.learned.includes('mend');
    const w = lesson ? lessonWorld(ENEMIES) : buildWorld(spec, ENEMIES, PROP_DEFS, biome.furnish);
    // One new idea at a time: on the very first night the tears of the first band only breathe.
    if (this.meta.nights === 0 && bandOf(q.r) === 0) w.breath = 0;
    const rule = lesson ? undefined : RULES.get(q.rule);
    if (rule) {
      w.pay = rule.pay ?? 1;
      rule.start?.(w, spec);
      if (rule.tick) w.hooks.push({ tick: rule.tick });
    }
    letterOf(run)?.room?.(w, spec);
    this.prepare(w);
    if (run.hanging && run.hanging.band === bandOf(q.r)) this.hang(w);
    this.app.audio.play(biome.music);
    const cast = new Set<string>(spec.tears.flatMap((t) => [...t.burst, ...(t.brood ?? [])]));
    for (const p of w.props) cast.add(p.def.id);
    this.app.go(() => {
      this.app.warm(cast, [...spritesOf(biome.id), ...(rule ? spritesOf('rule') : [])]);
      return new RoomScene(this.app, w, {
        ...this.common(w), palette: biome.floor, blooms: biome.blooms, mood: { ...biome.mood }, seed: q.seed & 0xffff, caption: memoryLine(q.memory), memory: q.memory, fresh: !this.meta.memories.includes(q.memory), par: lesson ? undefined : spec.par,
        onWon: (r) => {
          this.bank(r);
          q.stitch = r.stitch;
          if (!this.meta.memories.includes(q.memory)) this.meta.memories.push(q.memory);
          const rng = this.rng('drop');
          this.mended(q, r.quick || r.time < spec.par);
          // Small extras after a square.
          if ((q.type === 'snarl' || rng.chance(0.13)) && run.notions.length < POCKETS) {
            const n = rng.pick(NOTIONS);
            run.notions.push(n.id);
            (run.owe ??= {}).found = n.id;
          }
          this.save();
        },
        onClear: (r) => {
          this.bank(r);
          this.map(idx(q.c, q.r));
        },
      });
    });
  }

  /** Two by two: one of the four may be reinforced. */
  private async block(four: Square[]): Promise<void> {
    for (const s of four) s.block = true;
    void this.app.audio.sting('sting_clear', 0.2, 2.8);
    const s = await this.pickPatch('Four-Patch', 'Four squares, mended together. The corners hold. One of them can be reinforced, and its numbers double: this is what they would do.', (q) => four.includes(q) && q.level < 2, 2, undefined, true);
    if (s) s.level = 2;
  }

  /** One more square on the quilt, and whatever that makes. */
  private mended(q: Square, quick: boolean): void {
    const { four } = mendSquare(this.run, q, quick);
    if (four) (this.run.owe ??= {}).four = four.map((s) => idx(s.c, s.r));
  }

  /** What has been won is written down first and handed over after: shut the lid in between, and it is all still there tomorrow. */
  private async handOver(): Promise<void> {
    // It is getting light: there is nothing left tonight to use any of it on.
    if (this.run.over === 'dawn' || this.run.over === 'fell') return void delete this.run.owe;
    const run = this.run, o = run.owe!, n = o.found ? notionById(o.found) : undefined;
    if (n) await notice(this.app, `In your pocket: ${n.name}`, `${n.text}\n\n*Good for one go, in any square.* ${this.app.input.device === 'touch' ? 'The **pocket** button' : `[[${this.app.input.label('notion')}]]`} *gets it out.*`, undefined, undefined, undefined, this.app.scene instanceof PlaceScene);
    if (o.slip && PATTERNS[o.slip]) await notice(this.app, 'Pattern Slip', `**${PATTERNS[o.slip].name}** is worth half as much again, tonight.`);
    if (o.four) await this.block(o.four.map((k) => run.squares[k]!));
    if (o.binding) await this.binding();
    delete run.owe;
  }

  private slip(rng: Rng, which?: PatternId): PatternId {
    const id = which ?? rng.pick(PATTERN_IDS.filter((p) => p !== 'whipstitch' || rng.chance(0.4)));
    this.run.slips[id] = (this.run.slips[id] ?? 0) + 1;
    return id;
  }

  // ------------------------------------------------------------------ quiet squares

  /** Written down the moment it has been decided. There may be a good deal still to see; shutting the lid on that loses nothing, and brings nothing back to be had twice. */
  private settled(q: Square): void {
    if (!this.meta.memories.includes(q.memory)) this.meta.memories.push(q.memory);
    this.mended(q, false);
    this.save();
  }
  private done(q: Square): void {
    this.settled(q);
    this.map(idx(q.c, q.r));
  }

  /** `as`: show them as they would be at that thickness. */
  /** `at`: where she is, if that is anywhere in particular. The card stands to one side of it then, and she may hold up whichever is being looked at. */
  /** `once`: it will not be offered again. */
  private async pickPatch(title: string, text: string, ok: (q: Square) => boolean = () => true, as?: number, at?: { hold?(q: Square): void }, once = false, no = 'Never mind'): Promise<Square | null> {
    const list = this.run.squares.filter((s) => s.state === 'mended' && s.patch && ok(s));
    if (!list.length) return null;
    const i = await choose(this.app, { title, text, aside: !!at, stay: once, on: (o) => list[o] && at?.hold?.(list[o]!), options: [...list.map((s) => {
      const d = PATCHES.get(s.patch!)!;
      return { label: d.name + (s.level > 1 ? ' (reinforced)' : ''), note: `${say(d.text, as ?? s.level)}\n*Beside its own cloth:* ${say(d.matched, as ?? s.level)}`, icon: this.app.ui.icon(`patch.${s.patch}.${s.fabric}`, patchThumb(s.patch!, s.fabric), 1.5) };
    }), { label: no }] });
    return list[i] ?? null;
  }

  /** Goes somewhere quiet, and is there when the lights are up. */
  private visit<T extends PlaceScene>(make: () => T): Promise<T> {
    return new Promise((there) => this.app.go(() => {
      const s = make();
      s.onPause = () => this.onPause();
      // (She can have been called away while she was still walking in. Then nobody asks her anything.)
      void s.ready.then(() => !this.gone && there(s));
      return s;
    }));
  }

  private async tea(q: Square): Promise<void> {
    const run = this.run;
    this.app.audio.play('tea');
    const place = await this.visit(() => new TeaScene(this.app, BAND_ORDER[bandOf(q.r)]!, q.seed));
    while (true) {
      const i = await choose(this.app, {
        title: 'Tea', aside: true, spots: place.spots, on: (o) => (place.at = o), text: 'A cup the size of a bath, still warm. Somebody has left the biscuit tin where a person could reach it.',
        options: [
          { label: 'Drink it while it is hot', note: `${words(mercy(run).tea)} stuffing back. (${run.hp} of ${run.hpMax})`, disabled: run.hp >= run.hpMax },
          { label: 'See to a patch', note: 'Reinforce one: its numbers double.', disabled: !run.squares.some((s) => s.state === 'mended' && s.patch && s.level < 2) },
          { label: 'Pocket a biscuit', note: 'A notion for later, and ten buttons off the saucer.' },
        ],
      });
      if (i === 0) run.hp = Math.min(run.hpMax, run.hp + mercy(run).tea);
      else if (i === 1) {
        const s = await this.pickPatch('Which one?', 'Double thickness, double stitched. This is what each of them would do then, until morning.', (p) => p.level < 2, 2, place);
        if (!s) continue;
        s.level = 2;
      } else {
        run.buttons += 10;
        if (run.notions.length < POCKETS) {
          const got = this.rng('tea').pick(NOTIONS).id;
          run.notions.push(got);
          (run.owe ??= {}).found = got;
        }
      }
      this.app.audio.sfx('heal');
      this.settled(q);
      await place.show(i);
      break;
    }
    this.map(idx(q.c, q.r));
  }

  private async stall(q: Square): Promise<void> {
    const run = this.run, rng = new Rng(q.seed), u = this.app.ui, ask = (base: number): number => stallPrice(base, bandOf(q.r));
    this.app.audio.play('tea');
    this.app.audio.mix({ lift: 1 });
    const goods: { label: string; note: string; price: number; on: Omit<Goods, 'price'>; icon?: HTMLElement; /** Why not, if not. */ not?: () => string; buy: () => Promise<boolean> | boolean }[] = [];
    for (const n of rng.shuffle([...NOTIONS]).slice(0, 2)) goods.push({ on: { kind: 'notion', id: n.id }, label: n.name, note: `For your pocket, once: ${n.text.charAt(0).toLowerCase()}${n.text.slice(1)}`, price: ask(n.price * STALL.notion), icon: u.icon(`notion.${n.id}`, n.icon), not: () => (run.notions.length >= POCKETS ? 'Your pockets are full.' : ''), buy: () => run.notions.length < POCKETS && !!run.notions.push(n.id) });
    const pat = rng.pick(PATTERN_IDS);
    goods.push({ on: { kind: 'slip', id: pat }, label: `Pattern Slip: ${PATTERNS[pat].name}`, note: `${PATTERNS[pat].how} Worth half as much again, tonight.`, price: ask(STALL.slip), buy: () => !!this.slip(rng, pat) });
    goods.push({ on: { kind: 'mushroom' }, label: 'Half an hour with a darning mushroom', note: `${words(mercy(run).mushroom)} stuffing back.`, price: ask(STALL.mushroom), not: () => (run.hp >= run.hpMax ? 'You are as full as you go.' : ''), buy: () => run.hp < run.hpMax && !!(run.hp = Math.min(run.hpMax, run.hp + mercy(run).mushroom)) });
    goods.push({ on: { kind: 'swatches' }, label: 'Re-cover a patch', note: 'Same patch, different cloth. Useful if it is sitting next to the wrong people.', price: ask(STALL.recover), buy: async () => {
      const s = await this.pickPatch('Which one?', 'He holds up swatches.', undefined, undefined, {});
      if (!s) return false;
      const f = await choose(this.app, { title: 'In what?', text: 'Mind the nap.', aside: true, options: FABRICS.map((k) => ({ label: FABRIC[k].name, note: FABRIC[k].about, disabled: k === s.fabric, icon: this.app.ui.icon(`pack.${k}`, (e) => emblem(e, k, 1)) })) });
      s.fabric = FABRICS[f]!;
      return true;
    } });
    if (rng.chance(0.6)) {
      const t = rng.pick(THREADS.filter((x) => x.id !== run.thread));
      goods.push({ on: { kind: 'thread', id: t.id }, label: t.name, note: `Instead of your ${threadById(run.thread).name}, tonight. ${t.how}`, price: ask(STALL.thread), buy: () => !!(run.thread = t.id) });
    }
    // (Somebody may have put the night down in the middle of the shopping.)
    const sold = new Set<number>(q.sold), place = await this.visit(() => new StallScene(this.app, goods.map((g) => ({ ...g.on, price: g.price })), BAND_ORDER[bandOf(q.r)]!, q.seed));
    while (true) {
      const opts: ChoiceOpt[] = goods.map((g, i) => ({ costs: true, label: g.label, note: `${sold.has(i) ? 'Sold.' : `**${num(g.price)}** buttons. ${g.not?.() || g.note}`}`, disabled: sold.has(i) || run.buttons < g.price || !!g.not?.(), icon: g.icon ? (g.icon.cloneNode(true) as HTMLElement) : null }));
      goods.forEach((g, i) => {
        if (g.icon) opts[i]!.icon = u.icon(`notion.${NOTIONS.find((n) => n.name === g.label)?.id}`, NOTIONS.find((n) => n.name === g.label)!.icon);
      });
      const i = await choose(this.app, { title: 'Mr. Pomfret\'s Stall', aside: true, stay: true, spots: place.spots, on: (o) => (place.at = o), text: `"Everything must go. Not tonight. In general." You have **${num(run.buttons)}** button${run.buttons === 1 ? '' : 's'}. What you do not spend goes in the tin.`, options: [...opts, { label: 'That will be all' }] });
      const g = goods[i];
      if (!g) break;
      if (await g.buy()) {
        run.buttons -= g.price;
        sold.add(i);
        q.sold = [...sold];
        this.app.audio.sfx('ui.buy');
        void place.show(i);
      } else this.app.audio.sfx('ui.no');
    }
    this.settled(q);
    await place.show(-1);
    this.map(idx(q.c, q.r));
  }

  private async keepsake(q: Square): Promise<void> {
    const run = this.run, rng = new Rng(q.seed), band = bandOf(q.r);
    const pool = KEEPSAKE_LIST.filter((k) => (k.band === undefined || k.band === band) && !run.seen.includes(k.id));
    if (!pool.length) return this.done(q);
    // One she has never read, as long as there is one; after that, whichever she has not seen for longest. (The post is the same for everybody.)
    const last = (id: string): number => (run.mode === 'daily' ? 0 : this.meta.kept[id] ?? 0), old = Math.min(...pool.map((q) => last(q.id)));
    const k = rng.pick(pool.filter((q) => last(q.id) <= (old ? old + 2 : 0)));
    this.app.audio.play('keepsake');
    const place = await this.visit(() => new KeepsakeScene(this.app, k.id, BAND_ORDER[band]!, k.choices.map((o) => o.effects), q.seed));
    const i = await choose(this.app, { title: k.title, text: k.text, aside: true, on: (o) => (place.at = o), options: k.choices.map((c) => ({ label: c.label, note: c.cost ? `**${num(c.cost)}** buttons` : undefined, disabled: c.cost !== undefined && run.buttons < c.cost })) });
    const c = k.choices[i]!, seen = place.show(i);
    // Anything that has to be asked about waits until everybody has seen what happened. The rest is had at once.
    if (c.effects.some((e) => /^patch:(reinforce|lose)|matched/.test(e))) await seen;
    run.seen.push(k.id);
    this.meta.kept[k.id] = this.meta.nights + 1;
    if (c.cost) run.buttons -= c.cost;
    const notes: string[] = [];
    for (const e of c.effects) {
      const n = await this.effect(e, rng);
      if (n) notes.push(n);
    }
    const alive = run.hp > 0;
    if (alive) this.settled(q);
    else {
      // It cost her everything she had. That is so from now on, whatever is still to be seen of it.
      run.over = 'fell';
      this.by = 'keepsake';
      this.save();
    }
    // Watch first, and then read. (It is two or three seconds, and pressing anything hurries it.)
    await seen;
    await notice(this.app, '', `${c.result}${notes.length ? `\n\n*${notes.join(' ')}*` : ''}`, 'Go on', 'linen', undefined, true);
    if (alive) return this.map(idx(q.c, q.r));
    this.done(q);
  }

  /** Interprets the effect vocabulary used by keepsakes. */
  private async effect(e: string, rng: Rng): Promise<string> {
    const run = this.run, m = /^(hp|buttons|clock|maxhp)([+-]\d+)$/.exec(e);
    if (m) {
      const v = Number(m[2]);
      if (m[1] === 'hp') {
        run.hp = Math.max(0, Math.min(run.hpMax, run.hp + v));
        return v > 0 ? `${v} stuffing back.` : `${-v} stuffing lost.`;
      }
      if (m[1] === 'buttons') {
        run.buttons = Math.max(0, run.buttons + v);
        return v > 0 ? `${v} button${v === 1 ? '' : 's'}.` : `${-v} button${v === -1 ? '' : 's'} gone.`;
      }
      if (m[1] === 'clock') {
        run.clock = Math.max(0, run.clock + v);
        return v > 0 ? `${v} minutes gone.` : `${-v} minutes found.`;
      }
      run.hpMax = Math.max(1, run.hpMax + v);
      run.hp = Math.min(run.hpMax, run.hp + Math.max(0, v));
      return v > 0 ? `Room for ${v} more stuffing.` : `Room for ${-v} less stuffing.`;
    }
    const [k, a] = e.split(':');
    const mine = run.squares.filter((s) => s.state === 'mended' && s.patch);
    switch (k) {
      case 'notion': {
        if (run.notions.length >= POCKETS) {
          run.buttons += 10;
          return 'Your pockets are full. Ten buttons instead.';
        }
        const n = rng.pick(NOTIONS);
        run.notions.push(n.id);
        return `In your pocket: ${n.name}.`;
      }
      case 'slip': return `Pattern Slip: ${PATTERNS[this.slip(rng, a && a !== 'random' ? (a as PatternId) : undefined)].name}, worth half as much again tonight.`;
      case 'thread': run.thread = rng.pick(THREADS.filter((t) => t.id !== run.thread)).id; return `You are sewing with ${threadById(run.thread).name} now.`;
      case 'needle': run.needle = rng.pick(NEEDLES.filter((t) => t.id !== run.needle)).id; return `You are holding the ${NEEDLES.find((n) => n.id === run.needle)!.name.replace(/^The /, '')} now.`;
      case 'patch': {
        if (!mine.length) return '';
        if (a === 'reinforce') {
          const c = mine.filter((s) => s.level < 2);
          if (!c.length) return '';
          const s = (await this.pickPatch('Reinforce which?', 'Double stitched. This is what each of them would do then, until morning.', (p) => p.level < 2, 2, undefined, true, 'Whichever comes to hand')) ?? rng.pick(c);
          s.level = 2;
          return `${PATCHES.get(s.patch!)!.name} is reinforced.`;
        }
        if (a === 'lose') {
          const s = rng.pick(mine), n = PATCHES.get(s.patch!)!.name;
          s.patch = null;
          return `${n} is gone. The square stays.`;
        }
        const s = rng.pick(mine), n = patchSource(PATCHES)(rng, s.fabric, 3, true);
        if (n) s.patch = n;
        return n ? `One of your patches is now ${PATCHES.get(n)!.name}.` : '';
      }
      default: return '';
    }
  }

  // ------------------------------------------------------------------ seams

  private seam(): void {
    const run = this.run, b = this.bossFor(run.seams);
    const cross = (): void => {
      crossSeam(run);
      run.hp = Math.min(run.hpMax, run.hp + mercy(run).seam);
      // Nobody needs a strip of binding for a quilt that is finished, unless there is somebody waiting at the top.
      if (!run.over || (run.over === 'finished' && (run.mode === 'sleepless' || (run.mode === 'night' && !this.meta.done && this.meta.words.length >= SLOTS.length)))) (run.owe ??= {}).binding = true;
      this.save();
    };
    if (!b) {
      cross();
      return this.map();
    }
    const biome = BIOMES[BAND_ORDER[Math.min(3, b.band)]!], words = this.words(b), lean = this.lean(b), way = b.leans?.[lean - 1];
    // (Further up than it is used to it does not get all the way as firm as whoever belongs there, or it would take till morning.)
    const here = seamDepth(run, run.seams), own = seamDepth(run, Math.min(b.band, run.seams)), d = own + (here - own) * 0.75;
    const w = buildBoss(b, d + raised(run.looseThreads), (run.seed ^ (run.seams * 7919)) >>> 0, ENEMIES, lean);
    if (w.boss) w.boss.name = words.saying.replaceAll('*', '');
    // However it goes, that is how it was said this time.
    this.meta.leant[b.id] = lean;
    if (way && !this.meta.met.includes(`lean.${b.id}.${way.id}`)) this.meta.met.push(`lean.${b.id}.${way.id}`);
    this.prepare(w);
    // The sting has the room to itself first, down to the snip.
    this.app.audio.play(b.music, 1.1, 2.3);
    void this.app.audio.sting('sting_boss', 0.3, 1.8);
    this.app.go(() => (this.app.warm(w.props.map((q) => q.def.id), spritesOf(b.id, true)), new RoomScene(this.app, w, {
      ...this.common(w), palette: b.floor ?? biome.floor, blooms: biome.blooms, mood: { ...(b.mood ?? biome.mood) }, seed: run.seams + 40, card: words.saying, lines: words.lines,
      onWon: (r) => {
        if (this.roomHurt === 0) feats(run)['cleanBoss'] = (feats(run)['cleanBoss'] ?? 0) + 1;
        if (!feats(run)['band']) feats(run)['cleanBand'] = (feats(run)['cleanBand'] ?? 0) + 1;
        feats(run)['band'] = 0;
        this.bank(r);
        this.meta.foes[b.id] = (this.meta.foes[b.id] ?? 0) + 1;
        (run.beat ??= []).push(b.id);
        if (way) this.meta.foes[`${b.id}/${way.id}`] = (this.meta.foes[`${b.id}/${way.id}`] ?? 0) + 1;
        cross();
      },
      onClear: (r) => {
        this.bank(r);
        void this.app.audio.sting('sting_win', 0.04, 5.2);
        this.map();
      },
    })));
  }

  /** The last square, on the last night. The hand comes while it is still dark. */
  finale(words: readonly string[], then: () => void): void {
    const run = this.run, w = buildBoss(NELL, seamDepth(run, 3) + 1, (run.seed ^ 0x4e11) >>> 0, ENEMIES);
    this.prepare(w);
    this.app.audio.play(NELL.music, 1.1, 2.3);
    void this.app.audio.sting('sting_boss', 0.3, 1.8);
    // (Nobody is taught anything any more.)
    this.app.go(() => (dress(this.app.r.atlas, ''), this.app.warm([], spritesOf('nell', true)), new RoomScene(this.app, w, {
      ...this.common(w), coach: undefined, palette: NELL.floor!, mood: { ...NELL.mood! }, seed: 404, card: NELL.saying, lines: NELL.lines, cut: true,
      dress: (v) => dressLinen(v, w, words),
      onClear: (r) => {
        this.bank(r);
        this.meta.foes['nell'] = (this.meta.foes['nell'] ?? 0) + 1;
        then();
      },
    })));
  }

  private async binding(): Promise<void> {
    const run = this.run, rng = this.rng('binding');
    const three = rng.shuffle(BINDINGS.filter((b) => !run.bindings.includes(b.id) && (b.fits?.(run) ?? true))).slice(0, 3);
    if (!three.length) return;
    const i = await choose(this.app, { title: 'The seam holds', text: mercy(run).seam ? `${words(mercy(run).seam)} stuffing back, and enough binding left over for one good strip of it.` : 'Nothing to spare for you, this time, but there is enough binding left over for one good strip of it.', options: three.map((b) => ({ label: b.name, note: b.text, icon: this.app.ui.icon(`binding.${b.id}`, bindingIcon(b.id)) })) });
    const b = three[i]!;
    run.bindings.push(b.id);
    b.take?.(run);
  }
}

const words = (n: number): string => ['No', 'One', 'Two', 'Three', 'Four', 'Five'][n] ?? String(n);

const patchThumb = (id: string, f: keyof typeof FABRIC) => (e: import('../art/emb.ts').Emb): void => {
  emblem(e, f, 1);
  patchIcon(id)?.(e, 0, 0, 0.62);
};
