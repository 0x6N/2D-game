// One night from dusk to whatever ends it: map, square, map, seam, map...
import type { App } from './app.ts';
import { MapScene } from './scenes/map.ts';
import { RoomScene, type RoomResult } from './scenes/room.ts';
import { BAND_ORDER, BIOMES, BOSSES, ENEMIES, PATCHES, PROP_DEFS, RULES, roomSource } from '../content/index.ts';
import { crossSeam, depthAt, mendSquare, newRun, patchSource, progress, seamDepth, type NewRun } from '../run/run.ts';
import { activePatches, equip } from '../run/build.ts';
import { buildBoss, buildWorld, makeRoom } from '../run/rooms.ts';
import { bandOf, idx } from '../run/quilt.ts';
import type { RunState, Square } from '../run/types.ts';
import { saveJson, store } from './settings.ts';
import type { Hooks } from '../sim/hooks.ts';
import { NEEDLES } from '../content/needles.ts';
import { THREADS, threadById } from '../content/threads.ts';
import { NOTIONS, notionById } from '../content/notions.ts';
import { BINDINGS, bindingById } from '../content/bindings.ts';
import { PIN_DEFS } from '../content/pins.ts';
import { PATTERNS, PATTERN_IDS, SHAPE_IDS, type PatternId, type ShapeId } from '../sim/patterns.ts';
import { choose, notice, type ChoiceOpt } from './overlays.ts';
import type { World } from '../sim/world.ts';
import type { Meta } from '../run/meta.ts';
import { Rng, hashString } from '../core/rng.ts';
import { KEEPSAKE_LIST, memoryLine, memorySource } from '../content/words.ts';
import { FABRIC } from '../art/fabrics.ts';
import type { SimEvent } from '../sim/events.ts';
import type { Enemy } from '../sim/ents.ts';
import { patchIcon } from '../art/icons.ts';
import { FABRICS } from '../run/types.ts';
import { emblem } from '../art/emblems.ts';
import { sewLast } from '../view/sewnwords.ts';
import { LAST_Y } from '../view/mapview.ts';
import { ANSWERS } from '../content/story.ts';
import { NELL } from '../content/bosses/nell.ts';
import { dressLinen } from './scenes/last.ts';

const POCKETS = 2;

export class Night {
  readonly run: RunState;
  onOver: (run: RunState, by: string) => void = () => undefined;
  onLast: (run: RunState) => void = () => undefined;
  onPause: () => void = () => undefined;
  private by = '';

  constructor(private readonly app: App, private readonly meta: Meta, o: NewRun | null, resume?: RunState) {
    const src = { patch: patchSource(PATCHES), memory: memorySource(), rule: this.ruleSource() };
    this.run = resume ?? newRun(o!, src);
    app.run = this.run;
  }

  private ruleSource() {
    return (rng: Rng, band: number, type: string): string => {
      if (type !== 'patch' && type !== 'snarl') return '';
      const pool = [...RULES.values()].filter((r) => r.bands.includes(band));
      if (!pool.length || !rng.chance(type === 'snarl' ? 0.35 : 0.2)) return '';
      return rng.weighted(pool, (r) => r.weight).id;
    };
  }

  save(): void {
    if (this.run.over) store.del('run');
    else saveJson('run', this.run);
    saveJson('meta', this.meta);
  }

  private rng(label: string): Rng {
    return new Rng((this.run.seed ^ hashString(`${label}:${progress(this.run)}:${this.run.buttons}`)) >>> 0);
  }

  map(fresh?: number): void {
    this.save();
    const run = this.run;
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
    this.app.go(() => new MapScene(this.app, run, {
      patches: PATCHES, icons: patchIcon, bandNames: BAND_ORDER.map((b) => BIOMES[b].name), bossNames: [0, 1, 2, 3].map((b) => this.bossFor(b)?.saying ?? '...'),
      memory: memoryLine, rule: (id) => RULES.get(id) ?? null, fresh, last: sewLast(this.meta.words, ANSWERS, LAST_Y, this.meta.done),
      onPause: () => this.onPause(),
      onGo: (p) => {
        this.app.audio.sfx('map_go');
        if (p.kind === 'seam') this.seam();
        else this.enter(p.q);
      },
    }));
  }

  private bossFor(band: number) {
    return [...BOSSES.values()].find((b) => b.band === band);
  }

  /** Every hook that is not a patch: needle, thread, pins, bindings, help settings. */
  private kit(): Hooks[] {
    const run = this.run, s = this.app.settings, out: Hooks[] = [NEEDLES.find((n) => n.id === run.needle)?.hooks ?? {}, threadById(run.thread).hooks()];
    for (const b of run.bindings) {
      const h = bindingById(b)?.hooks?.();
      if (h) out.push(h);
    }
    for (const p of run.pins) {
      const h = PIN_DEFS.find((q) => q.id === p)?.hooks?.();
      if (h) out.push(h);
    }
    if (s.strongThread) out.push({ hurt: (_w, h) => void (h.keepThread = true) });
    const g = s.gentle;
    if (g > 0) out.push({
      stats: (st) => { st.mult += g * 0.25; st.hurtIframes += g * 0.25; },
      hurt: (w, h) => { if (g >= 5 || w.rng.chance(g * 0.13)) h.cancel = true; },
    });
    return out;
  }

  private prepare(w: World): void {
    const run = this.run;
    w.levels = { ...run.slips };
    w.maxHpBase = run.hpMax;
    w.purse = run.buttons;
    equip(w, activePatches(run, PATCHES), this.kit());
    w.player.hp = Math.min(run.hp, w.stats.maxHp);
    w.notion = () => {
      const id = run.notions[0], d = id ? notionById(id) : undefined;
      if (!d) return false;
      run.notions.shift();
      d.use(w);
      return true;
    };
    if (run.looseThreads > 0) w.hpScale *= 1 + run.looseThreads * 0.045;
  }

  private watch = (events: readonly SimEvent[], w: World): void => {
    const s = this.run.stats, m = this.meta;
    for (const e of events) {
      if (e.e === 'pull') {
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
        if (e.total > s.best) {
          s.best = e.total;
          s.bestHand = e.patterns.map((p) => p.id).join(',');
        }
      } else if (e.e === 'die') {
        if (e.src !== 'mend' || e.sewn) s.kills++;
        if (e.sewn) s.sewn++;
        const id = (e.ent as Enemy).def.id;
        m.foes[id] = (m.foes[id] ?? 0) + 1;
      } else if (e.e === 'hurt') {
        s.hurt += e.amount;
        let bd = 1e9;
        for (const f of w.enemies) {
          const d = Math.hypot(f.x - e.x, f.y - e.y) - (f.boss ? 120 : 0);
          if (d < bd) {
            bd = d;
            this.by = f.def.id;
          }
        }
      }
    }
  };

  /** Figures this player has sewn at least once: the only ones a tear may ask for. */
  private known(): ShapeId[] {
    const k = SHAPE_IDS.filter((s) => this.meta.patterns[s] || this.run.stats.patterns[s]);
    return k.length ? k : ['running'];
  }

  private bank(r: RoomResult): void {
    const run = this.run;
    run.hp = Math.max(0, r.world.player.hp);
    const b = r.world.n['buttons'] ?? 0;
    run.buttons += b;
    run.stats.buttons += b;
    run.stats.time += r.time;
  }

  private common(w: World) {
    const th = threadById(this.run.thread);
    return {
      buttons: this.run.buttons, onPause: () => this.onPause(), onEvents: this.watch, thread: { color: th.color, glow: th.glow },
      notions: () => this.run.notions.map((n) => notionById(n)!).filter(Boolean),
      coach: { learned: this.meta.learned, rooms: this.meta.totals.mended + this.run.stats.mended },
      known: new Set<string>([...Object.keys(this.meta.patterns), ...Object.keys(this.run.stats.patterns)]),
      onDeath: (r: RoomResult) => {
        this.bank(r);
        this.run.over = 'fell';
        this.save();
        this.onOver(this.run, this.by);
      },
    };
  }

  private enter(q: Square): void {
    if (q.type === 'tea') return void this.tea(q);
    if (q.type === 'stall') return void this.stall(q);
    if (q.type === 'keepsake') return void this.keepsake(q);
    const run = this.run, biome = BIOMES[BAND_ORDER[bandOf(q.r)]!];
    const spec = makeRoom(q.seed, q.type, depthAt(run, q.r), { ...roomSource(biome), figures: this.known() }, q.rule, run.looseThreads);
    const w = buildWorld(spec, ENEMIES, PROP_DEFS, biome.furnish);
    const rule = RULES.get(q.rule);
    if (rule) {
      rule.start?.(w, spec);
      if (rule.tick) w.hooks.push({ tick: rule.tick });
    }
    this.prepare(w);
    this.app.audio.play(biome.music);
    this.app.go(() => new RoomScene(this.app, w, {
      ...this.common(w), palette: biome.floor, mood: { ...biome.mood }, seed: q.seed & 0xffff, caption: memoryLine(q.memory),
      onClear: (r) => {
        this.bank(r);
        q.stitch = r.stitch;
        if (!this.meta.memories.includes(q.memory)) this.meta.memories.push(q.memory);
        const rng = this.rng('drop'), { four } = mendSquare(run, q, r.quick || r.time < spec.par);
        void this.spoils(q, rng).then(() => this.block(four)).then(() => this.map(idx(q.c, q.r)));
      },
    }));
  }

  /** Two by two: one of the four may be reinforced. */
  private async block(four: Square[] | null): Promise<void> {
    if (!four) return;
    for (const s of four) s.block = true;
    const s = await this.pickPatch('Four-Patch', 'Four squares, mended together. The corners hold. One of them can be reinforced: its numbers double.', (q) => four.includes(q) && q.level < 2);
    if (s) s.level = 2;
  }

  /** Small extras after a square. */
  private async spoils(q: Square, rng: Rng): Promise<void> {
    const run = this.run;
    if (q.type === 'onepull') {
      const id = this.slip(rng);
      await notice(this.app, 'Pattern Slip', `**${PATTERNS[id].name}** is worth half as much again, tonight.`);
    } else if ((q.type === 'snarl' || rng.chance(0.13)) && run.notions.length < POCKETS) {
      const n = rng.pick(NOTIONS);
      run.notions.push(n.id);
      await notice(this.app, `In your pocket: ${n.name}`, n.text);
    }
  }

  private slip(rng: Rng, which?: PatternId): PatternId {
    const id = which ?? rng.pick(PATTERN_IDS.filter((p) => p !== 'whipstitch' || rng.chance(0.4)));
    this.run.slips[id] = (this.run.slips[id] ?? 0) + 1;
    return id;
  }

  // ------------------------------------------------------------------ quiet squares

  private done(q: Square): void {
    if (!this.meta.memories.includes(q.memory)) this.meta.memories.push(q.memory);
    const { four } = mendSquare(this.run, q, false);
    void this.block(four).then(() => this.map(idx(q.c, q.r)));
  }

  private async pickPatch(title: string, text: string, ok: (q: Square) => boolean = () => true): Promise<Square | null> {
    const list = this.run.squares.filter((s) => s.state === 'mended' && s.patch && ok(s));
    if (!list.length) return null;
    const i = await choose(this.app, { title, text, options: [...list.map((s) => {
      const d = PATCHES.get(s.patch!)!;
      return { label: d.name + (s.level > 1 ? ' (reinforced)' : ''), note: d.text, icon: this.app.ui.icon(`patch.${s.patch}`, patchThumb(s.patch!, s.fabric)) };
    }), { label: 'Never mind' }] });
    return list[i] ?? null;
  }

  private async tea(q: Square): Promise<void> {
    const run = this.run, u = this.app.ui;
    this.app.audio.play('tea');
    while (true) {
      const i = await choose(this.app, {
        title: 'Tea', picture: u.icon('type.tea.big', (e) => emblem(e, 'tea', 2.4)), text: 'A cup the size of a bath, still warm. Somebody has left the biscuit tin where a person could reach it.',
        options: [
          { label: 'Drink it while it is hot', note: `Three stuffing back. (${run.hp} of ${run.hpMax})`, disabled: run.hp >= run.hpMax },
          { label: 'See to a patch', note: 'Reinforce one: its numbers double.', disabled: !run.squares.some((s) => s.state === 'mended' && s.patch && s.level < 2) },
          { label: 'Pocket a biscuit', note: 'A notion for later, and ten buttons off the saucer.' },
        ],
      });
      if (i === 0) run.hp = Math.min(run.hpMax, run.hp + 3);
      else if (i === 1) {
        const s = await this.pickPatch('Which one?', 'Double thickness, double stitched.', (p) => p.level < 2);
        if (!s) continue;
        s.level = 2;
      } else {
        run.buttons += 10;
        if (run.notions.length < POCKETS) run.notions.push(this.rng('tea').pick(NOTIONS).id);
      }
      break;
    }
    this.app.audio.sfx('heal');
    this.done(q);
  }

  private async stall(q: Square): Promise<void> {
    const run = this.run, rng = new Rng(q.seed), u = this.app.ui;
    this.app.audio.play('tea');
    this.app.audio.mix({ lift: 1 });
    const goods: { label: string; note: string; price: number; icon?: HTMLElement; buy: () => Promise<boolean> | boolean }[] = [];
    for (const n of rng.shuffle([...NOTIONS]).slice(0, 2)) goods.push({ label: n.name, note: n.text, price: n.price, icon: u.icon(`notion.${n.id}`, n.icon), buy: () => run.notions.length < POCKETS && !!run.notions.push(n.id) });
    const pat = rng.pick(PATTERN_IDS);
    goods.push({ label: `Pattern Slip: ${PATTERNS[pat].name}`, note: 'Worth half as much again, tonight.', price: 16, buy: () => !!this.slip(rng, pat) });
    goods.push({ label: 'Half an hour with a darning mushroom', note: 'Two stuffing back.', price: 18, buy: () => run.hp < run.hpMax && !!(run.hp = Math.min(run.hpMax, run.hp + 2)) });
    goods.push({ label: 'Re-cover a patch', note: 'Same patch, different cloth. Useful if it is sitting next to the wrong people.', price: 14, buy: async () => {
      const s = await this.pickPatch('Which one?', 'He holds up swatches.');
      if (!s) return false;
      const f = await choose(this.app, { title: 'In what?', text: 'Mind the nap.', options: FABRICS.map((k) => ({ label: FABRIC[k].name, note: FABRIC[k].about, disabled: k === s.fabric })) });
      s.fabric = FABRICS[f]!;
      return true;
    } });
    if (rng.chance(0.6)) {
      const t = rng.pick(THREADS.filter((x) => x.id !== run.thread));
      goods.push({ label: t.name, note: t.how, price: 24, buy: () => !!(run.thread = t.id) });
    }
    const sold = new Set<number>();
    while (true) {
      const opts: ChoiceOpt[] = goods.map((g, i) => ({ label: g.label, note: `${sold.has(i) ? 'Sold.' : `**${g.price}** buttons. ${g.note}`}`, disabled: sold.has(i) || run.buttons < g.price, icon: g.icon ? (g.icon.cloneNode(true) as HTMLElement) : null }));
      goods.forEach((g, i) => {
        if (g.icon) opts[i]!.icon = u.icon(`notion.${NOTIONS.find((n) => n.name === g.label)?.id}`, NOTIONS.find((n) => n.name === g.label)!.icon);
      });
      const i = await choose(this.app, { title: 'Mr. Pomfret\'s Stall', cls: 'wide linen', picture: u.icon('type.stall.big', (e) => emblem(e, 'stall', 2.2)), text: `"Everything must go. Not tonight. In general." You have **${run.buttons}** buttons.`, options: [...opts, { label: 'That will be all' }] });
      const g = goods[i];
      if (!g) break;
      if (await g.buy()) {
        run.buttons -= g.price;
        sold.add(i);
        this.app.audio.sfx('ui.buy');
      } else this.app.audio.sfx('ui.no');
    }
    this.done(q);
  }

  private async keepsake(q: Square): Promise<void> {
    const run = this.run, rng = new Rng(q.seed), band = bandOf(q.r);
    const pool = KEEPSAKE_LIST.filter((k) => (k.band === undefined || k.band === band) && !run.seen.includes(k.id));
    if (!pool.length) return this.done(q);
    const k = rng.pick(pool);
    run.seen.push(k.id);
    this.app.audio.play('keepsake');
    const i = await choose(this.app, { title: k.title, text: k.text, options: k.choices.map((c) => ({ label: c.label, note: c.cost ? `**${c.cost}** buttons` : undefined, disabled: c.cost !== undefined && run.buttons < c.cost })) });
    const c = k.choices[i]!;
    if (c.cost) run.buttons -= c.cost;
    const notes: string[] = [];
    for (const e of c.effects) {
      const n = await this.effect(e, rng);
      if (n) notes.push(n);
    }
    await notice(this.app, '', `${c.result}${notes.length ? `\n\n*${notes.join(' ')}*` : ''}`);
    if (run.hp <= 0) {
      run.over = 'fell';
      this.by = 'keepsake';
    }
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
        return v > 0 ? `${v} buttons.` : `${-v} buttons gone.`;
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
      case 'slip': return `Pattern Slip: ${PATTERNS[this.slip(rng, a && a !== 'random' ? (a as PatternId) : undefined)].name}.`;
      case 'thread': run.thread = rng.pick(THREADS.filter((t) => t.id !== run.thread)).id; return `You are sewing with ${threadById(run.thread).name} now.`;
      case 'needle': run.needle = rng.pick(NEEDLES.filter((t) => t.id !== run.needle)).id; return `You are holding the ${NEEDLES.find((n) => n.id === run.needle)!.name.replace(/^The /, '')} now.`;
      case 'patch': {
        if (!mine.length) return '';
        if (a === 'reinforce') {
          const c = mine.filter((s) => s.level < 2);
          if (!c.length) return '';
          const s = (await this.pickPatch('Reinforce which?', 'Double stitched.', (p) => p.level < 2)) ?? rng.pick(c);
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
    const cross = async (): Promise<void> => {
      run.hp = Math.min(run.hpMax, run.hp + 2);
      await this.binding();
      crossSeam(run);
      this.map();
    };
    if (!b) {
      void cross();
      return;
    }
    const biome = BIOMES[BAND_ORDER[Math.min(3, b.band)]!];
    const w = buildBoss(b, seamDepth(run, run.seams), (run.seed ^ (run.seams * 7919)) >>> 0, ENEMIES);
    this.prepare(w);
    this.app.audio.play(b.music);
    void this.app.audio.sting('sting_boss', 0.3, 1.8);
    this.app.go(() => new RoomScene(this.app, w, {
      ...this.common(w), palette: b.floor ?? biome.floor, mood: { ...(b.mood ?? biome.mood) }, seed: run.seams + 40, card: b.saying, lines: b.lines,
      onClear: (r) => {
        this.bank(r);
        this.meta.foes[b.id] = (this.meta.foes[b.id] ?? 0) + 1;
        void this.app.audio.sting('sting_win', 0.2, 3);
        void cross();
      },
    }));
  }

  /** The last square, on the last night. The hand comes while it is still dark. */
  finale(words: readonly string[], then: () => void): void {
    const run = this.run, w = buildBoss(NELL, seamDepth(run, 3) + 1, (run.seed ^ 0x4e11) >>> 0, ENEMIES);
    this.prepare(w);
    this.app.audio.play(NELL.music);
    void this.app.audio.sting('sting_boss', 0.3, 1.8);
    this.app.go(() => new RoomScene(this.app, w, {
      ...this.common(w), palette: NELL.floor!, mood: { ...NELL.mood! }, seed: 404, card: NELL.saying, lines: NELL.lines, cut: true,
      dress: (v) => dressLinen(v, w, words),
      onClear: (r) => {
        this.bank(r);
        this.meta.foes['nell'] = (this.meta.foes['nell'] ?? 0) + 1;
        run.stats.time += 0;
        then();
      },
    }));
  }

  private async binding(): Promise<void> {
    const run = this.run, rng = this.rng('binding');
    const three = rng.shuffle(BINDINGS.filter((b) => !run.bindings.includes(b.id))).slice(0, 3);
    if (!three.length) return;
    const i = await choose(this.app, { title: 'The seam holds', text: 'Two stuffing back, and enough binding left over for one good strip of it.', options: three.map((b) => ({ label: b.name, note: b.text })) });
    const b = three[i]!;
    run.bindings.push(b.id);
    b.take?.(run);
  }
}

const patchThumb = (id: string, f: keyof typeof FABRIC) => (e: import('../art/emb.ts').Emb): void => {
  emblem(e, f, 1);
  patchIcon(id)?.(e, 0, 0, 0.62);
};
