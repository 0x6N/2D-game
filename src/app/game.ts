// The outer loop: title, sewing box, night, morning, sewing box.
import { afterwards } from '../content/letters.ts';
import type { App } from './app.ts';
import { TitleScene } from './scenes/title.ts';
import { MapScene } from './scenes/map.ts';
import { BoxScene } from './scenes/box.ts';
import { Night } from './night.ts';
import { notice, award, pause, settings, talk, choose, morningCard, type ChoiceOpt, type PauseTab } from './overlays.ts';
import { loadJson, loadSettings, packed, saveJson, store, takeIn, unpack } from './settings.ts';
import { Shelf } from './shelf.ts';
import { spoke, bank, hasNews, newMeta, nextConvo, score, type Meta } from '../run/meta.ts';
import type { RunState } from '../run/types.ts';
import type { NpcId } from '../content/text/types.ts';
import { BUTTON_LIST, CONVOS } from '../content/words.ts';
import { Rng, hashString } from '../core/rng.ts';
import { looseThreads, needles, petCat, pinShop, records, tidings, tin, type Stitched } from './neighbours.ts';
import { COAT, PIN_DEFS } from '../content/pins.ts';
import { NOTIONS } from '../content/notions.ts';
import { SHAPE_IDS } from '../sim/patterns.ts';
import { ENEMIES, BAND_ORDER, BIOMES, BOSSES, PATCHES } from '../content/index.ts';
import { threadById, THREADS } from '../content/threads.ts';
import { ANSWERS, FIRST_MORNING, SLOTS } from '../content/story.ts';
import { patchIcon } from '../art/icons.ts';
import { sewLast } from '../view/sewnwords.ts';
import { LAST_Y } from '../view/mapview.ts';
import { LINEN_NIGHT, LastSquare } from './scenes/last.ts';
import { LINEN_FLOOR } from '../art/floors.ts';
import { newRun } from '../run/run.ts';
import type { PullPuzzle } from '../content/trials.ts';
import { DawnScene } from './scenes/dawn.ts';
import { EpilogueScene, HeartScene, PhoneScene, TogetherScene } from './scenes/ending.ts';
import { CreditsScene } from './scenes/credits.ts';
import { turnable } from '../view/quiltpicture.ts';
import { FABRIC } from '../art/fabrics.ts';
import { FABRICS, type Fabric } from '../run/types.ts';
import { COLS, ROWS } from '../run/quilt.ts';
import { NEEDLES } from '../content/needles.ts';
import { emblem } from '../art/emblems.ts';
import { trials } from './neighbours.ts';
import { COUNTS, earn } from '../run/badges.ts';
import { newScraps } from '../run/ragbag.ts';
import { say } from '../run/say.ts';
import { said } from '../content/meant.ts';
import { REEL, UNWIN } from '../art/box.ts';
import { dated, nth, quiltText, terms } from '../run/share.ts';
import { patchThumb } from './tonight.ts';
import type { PatchDef } from '../run/types.ts';
import { MEMORY_LIST } from '../content/words.ts';
import { PUZZLES } from '../content/trials.ts';

/** A saved night, made safe to walk about in. Things in it may have been called something else since it was put away, or be gone. Throws if it was never a night. */
const mended = (run: RunState): RunState => {
  const num = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
  if (run.v !== 1 || !Array.isArray(run.squares) || run.squares.length !== COLS * ROWS || !run.stats || !Array.isArray(run.cloths) || ![run.seed, run.hp, run.hpMax, run.clock, run.buttons, run.seams].every(num)) throw new Error('not a night');
  const cloth = (f: Fabric): Fabric => (FABRICS.includes(f) ? f : 'cotton');
  run.cloths = run.cloths.map(cloth);
  for (const q of run.squares) {
    if (!num(q.c) || !num(q.r)) throw new Error('not a night');
    q.fabric = cloth(q.fabric);
    if (!SQUARES.includes(q.type)) q.type = 'patch';
    if (q.patch && !PATCHES.has(q.patch)) q.patch = null;
  }
  if (!NEEDLES.some((n) => n.id === run.needle)) run.needle = 'sharp';
  if (!THREADS.some((t) => t.id === run.thread)) run.thread = 'cotton';
  return run;
};
const SQUARES: readonly string[] = ['patch', 'snarl', 'stall', 'tea', 'keepsake', 'onepull'];

/** Written on a night in which the last fight is already over. */
const FOUGHT = 'nell.fought';

const NAMES: Record<NpcId, string> = { pomfret: 'Mr. Pomfret', agnes: 'Dame Agnes', reel: 'Reel', inch: 'Inch', tin: 'The Button Tin', cat: 'Herringbone', unwin: 'Mr. Unwin', wick: 'Wick' };

export class Game {
  meta: Meta;
  private night: Night | null = null;

  constructor(private readonly app: App) {
    this.meta = this.lift();
    window.addEventListener('storage', (e) => {
      if (e.key === 'whipstitch.meta' && e.newValue && !store.frozen) void this.elsewhere();
    });
    store.probe();
    app.onStuck = () => {
      this.night = null;
      this.app.run = null;
      this.app.ui.clear();
      this.title();
      void notice(this.app, 'A dropped stitch', 'Something has come apart that is not supposed to. Everything up to the last square you mended is safe, and so is the box.');
    };
    store.onWrite = () => this.shelf.touch();
    document.addEventListener('visibilitychange', () => (document.hidden ? this.shelf.touch(true) : void this.shelf.look()));
    this.shelf.onNews = () => void this.reachUp(true);
    Object.assign(COUNTS, { buttons: BUTTON_LIST.length, memories: MEMORY_LIST.length, trials: PUZZLES.length });
  }

  save(): void {
    saveJson('meta', this.meta);
  }
  /** The box, off the shelf, with something she knows how to use in her hand. */
  private lift(): Meta {
    const m = loadJson('meta', newMeta);
    if (!NEEDLES.some((n) => n.id === m.needle)) m.needle = 'sharp';
    if (!THREADS.some((t) => t.id === m.thread)) m.thread = 'cotton';
    if (m.pack && !FABRICS.includes(m.pack as Fabric)) m.pack = null;
    // Given in a conversation that was had before there was anything to give.
    for (const p of PIN_DEFS) if (p.gift && m.heard[p.gift] !== undefined && !m.pins.includes(p.id)) m.pins.push(p.id);
    return m;
  }

  /** Two windows, one box. Whoever wrote last has it; the other stops writing, and says so. */
  private async elsewhere(): Promise<void> {
    store.frozen = true;
    await notice(this.app, 'The box is open somewhere else', 'Another window has it now, so this one has stopped writing things down. You can have it back here, just as the other one left it.', 'Have it here');
    // From the top, with nothing left lying about from before.
    location.reload();
  }

  private readonly shelf = new Shelf();
  private asked = false;
  private told = false;
  private anything(): boolean {
    return this.meta.nights > 0 || this.meta.learned.length > 0 || store.get('run') !== null;
  }
  /** A moment when nobody is in the middle of anything. */
  private lull(): Promise<void> {
    return new Promise((done) => {
      const look = (): void => {
        const s = this.app.scene;
        if (!this.app.busy && !this.app.ui.modal && (s instanceof TitleScene || s instanceof BoxScene || s instanceof MapScene)) done();
        else setTimeout(look, 400);
      };
      look();
    });
  }
  /** Is there a box of theirs on the other shelf, and is it further on than this one? Asked once, while the title is up; and again if it turns out that somebody has been at it since. */
  private async reachUp(news = false): Promise<void> {
    if (this.asked && !news) return;
    this.asked = true;
    // It can take its time answering. What counts is how things stood when the page was opened: a first evening begun in the meantime does not make this the newer box.
    const at = store.at(), had = this.anything(), seed = this.meta.seed, f = await this.shelf.open();
    if (!this.shelf.ready) {
      // It was there a moment ago, with something newer on it, and will be again. Until it says what, nothing is taken across.
      if (news) window.setTimeout(() => void this.reachUp(true), Shelf.patience * 15);
      else this.nowhere();
      return;
    }
    const mine = (soon = false): void => {
      this.shelf.held = false;
      if (this.anything()) this.shelf.touch(soon);
    };
    // The same box, and nothing has happened to that copy of it since the two were level: then this is the one to go by. (If it is another one, or both have been
    // played on, then somebody has to be asked, however new this one is.)
    const level = Shelf.level();
    if (!f || f.text === packed() || (!news && had && f.seed === seed && f.at === level)) return mine();
    // Nothing has happened to this copy since: that is only fetching it.
    const same = had && f.seed === seed && at === level && store.at() === at;
    if ((this.anything() && !same) || !(this.app.scene instanceof TitleScene)) {
      await this.lull();
      const day = new Date(f.at).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }), n = (k: number, w: string): string => `${k} ${w}${k === 1 ? '' : 's'}`;
      const i = await choose(this.app, {
        title: 'You have another box', text: `It was last shut on ${day}, after ${n(f.nights, 'night')}${f.words ? ` and ${n(f.words, 'word')}` : ''}. This one has seen ${n(this.meta.nights, 'night')}. There is only room for one of them.`,
        options: [{ label: 'Open that one', note: 'This one is thrown away.' }, { label: 'Keep this one', note: 'That one is thrown away.' }],
      });
      if (i === 1) return mine(true);
    }
    // Whatever was going on here is over, and has nothing more to write down.
    if (this.night) this.night.gone = true;
    this.app.ui.clear();
    takeIn(unpack(f.text)!);
    store.set('at', String(f.at));
    store.set('level', String(f.at));
    this.shelf.held = false;
    this.app.settings = loadSettings();
    this.app.apply();
    this.app.resize();
    this.meta = this.lift();
    this.night = null;
    this.app.run = null;
    this.title();
  }

  /** The browser will not keep anything and there is no other shelf. Somebody about to spend ten hours here ought to know. Said once, and not in the middle of a fight. */
  private nowhere(): void {
    if (!store.refused || this.shelf.ready || this.told || this.app.scene?.tense) return;
    this.told = true;
    void notice(this.app, 'Nowhere to put things', 'This browser will not let the game keep anything. It plays just the same, but all of it will be gone when the page is closed.\n\n*Settings, Save* gives you the whole box as a piece of text, to put somewhere dry and bring back another day.');
  }

  // ------------------------------------------------------------------ title

  title(): void {
    this.app.coat = this.meta.coat;
    void this.reachUp();
    const m = this.meta, resume = loadJson<{ v?: number }>('run', () => ({}));
    const fresh = m.nights === 0 && !m.learned.includes('pull'), late = m.done && !m.learned.includes('epilogue');
    this.app.audio.play('title');
    this.app.go(() => new TitleScene(this.app, {
      // (Closed the lid during the credits? There is one more thing to see.)
      fresh, canContinue: resume.v === 1 || late,
      onBegin: () => (fresh ? this.setOut(true) : this.box(false)),
      onContinue: () => (resume.v === 1 ? this.resume() : this.epilogue()),
      onSettings: () => settings(this.app, () => {
        this.app.settings = loadSettings();
        this.app.apply();
        this.app.resize();
        this.meta = this.lift();
        // Another box, or none any more: that goes for the other shelf as well, and at once.
        this.shelf.touch(true);
        this.title();
      }),
      onCredits: () => this.credits(false),
    }), fresh ? 0.5 : 1);
    if (store.torn) {
      store.torn = false;
      void notice(this.app, 'A page was torn out', 'The saved game could not be read, so this is a new one. The old one has been put by, just as it was, in case somebody can make something of it. If you kept a copy, *Settings, Save* will take it.');
    }
  }


  private resume(): void {
    const s = store.get('run');
    if (!s) return this.box(false);
    try {
      const run = JSON.parse(s) as RunState;
      this.begin(mended(run));
    } catch {
      store.del('run');
      this.box(false);
    }
  }

  // ------------------------------------------------------------------ the box

  private present(): NpcId[] {
    const m = this.meta, out: NpcId[] = ['pomfret', 'agnes', 'cat', 'unwin'];
    if (m.nights >= 1) out.push('reel', 'tin');
    if (m.nights >= 2) out.push('inch');
    if (m.full >= 1) out.push('wick');
    return out;
  }

  box(waking: boolean): void {
    const m = this.meta;
    this.app.coat = m.coat;
    REEL.wound = m.done;
    UNWIN.heap = !m.done;
    this.app.run = null;
    this.save();
    if (this.asked) this.nowhere();
    this.app.audio.play('box');
    this.app.go(() => new BoxScene(this.app, {
      present: this.present(), names: NAMES, waking, hello: waking && m.nights === 1 ? FIRST_MORNING : undefined,
      news: (id) => hasNews(m, CONVOS, id),
      onTalk: (id) => void this.visit(id),
      trade: (id) => this.trade(id),
      onQuilt: () => void this.bedtime(),
      onPause: () => this.pause(),
    }));
    if (m.owed) void this.owed();
  }
  /** The quilt that was sent was one of hers, and had a name like all the others. */
  private async owed(): Promise<void> {
    await this.lull();
    const m = this.meta, o = m.owed;
    if (!o || !(this.app.scene instanceof BoxScene)) return;
    delete m.owed;
    this.save();
    await notice(this.app, 'The one that was posted', `It was **${o.name}**. Nobody asked, with one thing and another.${o.found.length ? `\n\nIn your pocket, from the last time you were in it: a button off ${o.found.join('; one off ')}.` : ''}${o.scraps?.length ? `\n\nNew in the ragbag, and in any quilt from now on: ${o.scraps.map((q) => `*${q}*`).join(', ')}.` : ''}`);
  }

  private pause(tab?: PauseTab): void {
    const run = this.night?.run ?? null, inRun = this.app.run !== null;
    pause(this.app, {
      tab,
      run: inRun ? run : null,
      onQuit: () => {
        if (inRun) this.night?.save();
        if (this.night) this.night.gone = true;
        this.night = null;
        this.save();
        // (There may have been a question on the table, at tea or at the stall. Nobody is there to be asked any more.)
        this.app.ui.clear();
        this.title();
      },
      onAbandon: inRun && run && !run.over ? () => {
        // Up the ladder and down again is not a night. Nothing is counted, and nothing comes home.
        if (this.night) this.night.gone = true;
        this.app.ui.clear();
        if (!run.stats.mended) {
          this.unpinned(run);
          store.del('run');
          this.night = null;
          this.save();
          return this.box(false);
        }
        run.over = 'fell';
        this.morning(run, 'gave-up');
      } : undefined,
    });
  }

  /** One of Dame Agnes's, out of the box and back again. */
  private trial(p: PullPuzzle, then: (solved: boolean, tries: number) => void): void {
    const n = new Night(this.app, this.meta, null, newRun({ seed: 1, night: 0 }, { patch: () => null, memory: () => '', rule: () => '' }));
    this.app.run = null;
    n.onPause = () => this.pause();
    n.puzzle(p, LINEN_FLOOR, { ...LINEN_NIGHT, keyK: 0.9, key: 0xffdcae, ambientK: 0.56 }, '', (ok, tries) => {
      then(ok, tries);
      award(this.app, earn(this.meta, null));
      this.box(false);
    });
  }

  private rng(label: string): Rng {
    return new Rng((this.meta.seed ^ hashString(`${label}:${this.meta.nights}:${Object.keys(this.meta.heard).length}`)) >>> 0);
  }

  /** What each of them does, once you know them. */
  private trade(id: NpcId): string {
    const m = this.meta;
    return id === 'pomfret' ? (m.nights >= 1 ? 'best pins, on loan' : '') : id === 'agnes' ? (m.nights >= 2 ? 'trials' : '') : id === 'reel' ? 'needles and thread' : id === 'inch' ? 'records'
      : id === 'tin' ? 'have a rummage' : id === 'unwin' ? (this.hangs() ? 'loose threads' : '') : id === 'wick' ? ((m.heard['wick.first'] ?? 1e9) < m.nights ? 'other nights' : '') : '';
  }

  private async visit(id: NpcId): Promise<void> {
    const m = this.meta, c = nextConvo(m, CONVOS, id, this.rng(id));
    if (c) {
      await talk(this.app, id, c.lines);
      m.heard[c.id] = m.nights;
      if (!c.again) {
        spoke(m, c);
        // (That was petting. It counts.)
        if (c.id === 'cat.pet') m.petted++;
        // Somebody has been given something.
        const pin = PIN_DEFS.find((p) => p.gift === c.id && !m.pins.includes(p.id));
        if (pin) {
          m.pins.push(pin.id);
          if (m.worn.length < COAT + m.held) m.worn.push(pin.id);
          await notice(this.app, `Through your coat: ${pin.name}`, pin.text);
        }
        // A scene ends where it ends. Whatever they do for a living will still be there when you come back.
        award(this.app, earn(m, null));
        return this.save();
      }
    } else if (id !== 'cat' && !CONVOS.length) await talk(this.app, id, ['...']);
    if (id === 'cat') await petCat(this.app, m);
    // Their trade, once you know them.
    else if (!this.trade(id)) return this.save();
    else if (id === 'pomfret') await pinShop(this.app, m);
    else if (id === 'agnes') await trials(this.app, m, (p, then) => this.trial(p, then));
    else if (id === 'reel') await needles(this.app, m);
    else if (id === 'inch') await records(this.app, m);
    else if (id === 'tin') await tin(this.app, m);
    else if (id === 'unwin') await looseThreads(this.app, m);
    else if (id === 'wick') await this.nightShift();
    award(this.app, earn(m, null));
    this.save();
  }

  /** Wick knows about other kinds of night. */
  private async nightShift(): Promise<void> {
    // (Somebody who has a score has had a go, whether or not anybody was counting them yet.)
    const m = this.meta, day = new Date().toISOString().slice(0, 10), best = m.daily[day], next = Math.max(m.goes[day] ?? 0, best ? 1 : 0) + 1;
    const i = await choose(this.app, { title: 'Other nights', text: 'Wick has been round the lamp a few times and has picked things up.', options: [
      { label: 'Tonight\'s Post', note: `The same quilt for everybody, today only. The Sharp, red cotton, nothing on loan, two threads left hanging (which only means that it is a little harder), and whatever you find.${best ? ` Your best today: **${best.toLocaleString('en-GB')}**. This would be your ${nth(next)} go.` : ''}` },
      { label: 'Sleepless', note: `It does not get light. When you finish a quilt there is another one underneath.${m.sleepless ? ` You have managed **${m.sleepless}** squares.` : ''}` },
      { label: 'Just an ordinary night, thank you' },
    ] });
    if (i < 2 && this.halfDone) {
      const k = await choose(this.app, { title: 'A night half done', text: 'There is a needle still in the other one, where you put it down. It cannot be two places at once.', options: [{ label: 'Go back to it' }, { label: 'Leave it', note: 'What is not finished by morning comes undone.' }, { label: 'Neither, for now' }] });
      if (k === 0) return this.resume();
      if (k === 2) return;
      this.unpinned();
    }
    if (i === 0) {
      m.goes = { [day]: next };
      this.start(new Night(this.app, m, { seed: hashString(`post:${day}`), night: m.nights + 1, mode: 'daily', looseThreads: 2, day, go: next }));
    }
    else if (i === 1) {
      const { pins, hp, pockets } = this.pinned(), n = new Night(this.app, m, { seed: Math.floor(this.rng('sleepless').next() * 2e9), night: m.nights + 1, mode: 'sleepless', needle: m.needle, thread: m.thread, pins, hp, hanging: null });
      pockets(n.run);
      this.start(n);
    }
  }

  private get halfDone(): boolean {
    return loadJson<{ v?: number }>('run', () => ({})).v === 1;
  }

  private async bedtime(): Promise<void> {
    const m = this.meta, u = this.app.ui;
    if (this.halfDone) {
      const i = await choose(this.app, { title: 'A night half done', text: 'There is a needle still in it, where you put it down.', options: [{ label: 'Go back to it' }, { label: 'Leave it, and start another', note: 'What is not finished by morning comes undone anyway.' }, { label: 'Not yet' }] });
      if (i === 0) return this.resume();
      if (i === 2) return;
      this.unpinned();
    }
    // The first time or two there is nothing to pack. After that, one cloth is yours to choose.
    if (m.nights < 2) {
      const i = await choose(this.app, { title: 'Go to bed?', text: 'The quilt is over the back of the chair. From here it looks like weather.', options: [{ label: 'Climb in' }, { label: 'Not yet' }] });
      // (A first evening that was given up before anything came of it is still the first evening.)
      if (i === 0) this.setOut(m.nights === 0);
      return;
    }
    const opts: ChoiceOpt[] = FABRICS.map((f) => ({ label: `${FABRIC[f].name}${m.pack === f ? ' - *last night\'s*' : ''}`, note: `For ${FABRIC[f].about}.`, icon: u.icon(`pack.${f}`, (e) => emblem(e, f, 1)) }));
    const i = await choose(this.app, { title: 'What will you pack?', cls: 'wide linen', text: 'Tonight\'s quilt is cut from four cloths. One of them is whatever you bring, and there will be plenty of it where you begin.', options: [...opts, { label: 'Whatever comes', note: 'All four up to the night.' }, { label: 'Not yet' }] });
    if (i > FABRICS.length) return;
    m.pack = FABRICS[i] ?? null;
    this.setOut(false, FABRICS[i]);
  }

  // ------------------------------------------------------------------ the night

  /** What she has on when she sets out, on whatever kind of night, and what comes of it on the doorstep. Whatever was being held on for her was for this once. */
  private pinned(): { pins: string[]; hp: number; pockets: (run: RunState) => void } {
    const m = this.meta, pins = [...m.worn], starts = pins.map((p) => PIN_DEFS.find((q) => q.id === p)?.start ?? {});
    m.held = 0;
    m.worn = pins.slice(0, COAT);
    return { pins, hp: 6 + starts.reduce((a, s) => a + (s.hp ?? 0), 0), pockets: (run) => {
      const r = this.rng('pins');
      for (const s of starts) {
        run.buttons += s.buttons ?? 0;
        for (let i = 0; i < (s.notions ?? 0); i++) run.notions.push(r.pick(NOTIONS).id);
        if (s.slip) run.slips[r.pick(SHAPE_IDS)] = 1;
      }
    } };
  }
  /** A night on which nothing was mended has not been one: and what was held on for it is held on still. */
  private unpinned(run: Partial<RunState> = loadJson<Partial<RunState>>('run', () => ({}))): void {
    const m = this.meta;
    if (!run.pins || !run.stats || run.stats.mended || run.pins.length <= COAT || m.held) return;
    m.worn = [...run.pins];
    m.held = run.pins.length - COAT;
  }

  private setOut(first: boolean, pack?: Fabric): void {
    const m = this.meta, seed = first ? 20260 : Math.floor(this.rng('seed').next() * 2e9);
    store.del('run');
    const { pins, hp, pockets } = this.pinned();
    const n = new Night(this.app, m, { seed, night: m.nights + 1, needle: m.needle, thread: m.thread, pins, looseThreads: m.looseThreads, hp, pack, first, hanging: first ? null : m.hanging, ...(m.done ? { letter: afterwards(seed) } : m.full > 0 ? { letter: m.words.length } : {}) });
    pockets(n.run);
    this.start(n);
  }
  private begin(run: RunState): void {
    this.start(new Night(this.app, this.meta, null, run));
  }
  private start(n: Night): void {
    this.night = n;
    n.onPause = () => this.pause();
    n.onPatches = (figures) => this.pause(figures ? 'figures' : 'patches');
    n.onOver = (run, by) => this.morning(run, by);
    n.onLast = (run) => this.last(run);
    n.map();
  }

  /** The top of the quilt. What happens there depends on how often you have been. */
  private last(run: RunState): void {
    const m = this.meta, th = threadById(run.thread), thread = { color: th.color, glow: th.glow }, onPause = (): void => this.pause();
    // The post does not stop for the story.
    if (run.mode === 'daily') return this.morning(run, '');
    if (!m.done && m.full === 0) {
      this.app.go(() => new LastSquare(this.app, { words: [], kind: 'first', thread, onPause, onDone: () => this.dawn(run) }), 0.6);
      return;
    }
    if (!m.done && m.words.length < SLOTS.length) {
      this.app.go(() => new LastSquare(this.app, {
        words: m.words, kind: 'word', thread, onPause,
        onDone: (w) => {
          if (w) m.words.push(w);
          this.morning(run, '');
        },
      }), 0.6);
      return;
    }
    if (m.done) {
      this.app.go(() => new LastSquare(this.app, { words: m.words, kind: 'after', turn: m.learned.includes('after') ? m.nights : 0, thread, onPause, onDone: () => {
        if (!m.learned.includes('after')) m.learned.push('after');
        this.morning(run, '');
      } }), 0.6);
      return;
    }
    if (run.seen.includes(FOUGHT)) return this.finale(run);
    this.app.go(() => new LastSquare(this.app, { words: m.words, kind: 'final', thread, onPause, onDone: () => this.finale(run) }), 0.6);
  }

  /** The last fight, the heart, the bird, the telephone. */
  private finale(run: RunState): void {
    const m = this.meta, th = threadById(run.thread), thread = { color: th.color, glow: th.glow }, onPause = (): void => this.pause();
    const after = (): void => {
      // Closed the lid at the wrong moment? You will not have to go through that again.
      if (!run.seen.includes(FOUGHT)) run.seen.push(FOUGHT);
      this.night?.save();
      // A cut, not a fade: one snip, and the dark.
      this.app.audio.play(null, 0.05);
      this.app.go(() => new HeartScene(this.app, { thread, onPause, onDone: () => {
        this.app.go(() => new TogetherScene(this.app, { words: m.words, thread, onPause, onDone: () => {
          this.app.go(() => new PhoneScene(this.app, { onPause, onDone: () => {
            m.done = true;
            m.doneOn = m.nights + 1;
            const { found, scraps } = this.settle(run, '');
            // There is no morning after that one. What there would have been to say about it is said later.
            m.owed = { name: m.gallery[0]!.name, found, scraps: scraps.map((p) => p.name) };
            this.save();
            this.credits(true);
          } }), 0.35);
        } }), 0.5);
      } }), 4);
    };
    if (run.seen.includes(FOUGHT)) after();
    else this.night!.finale(m.words, after);
  }

  /** The long way: with every quilt you made. */
  private credits(first: boolean): void {
    this.app.go(() => new CreditsScene(this.app, this.meta, { first, onDone: () => {
      if (!this.meta.done) return this.title();
      this.epilogue();
    } }), 0.5);
  }
  private epilogue(): void {
    this.app.go(() => new EpilogueScene(this.app, { onPause: () => this.pause(), onDone: () => {
      if (!this.meta.learned.includes('epilogue')) this.meta.learned.push('epilogue');
      this.save();
      this.title();
    } }), 0.5);
  }

  private dawn(run: RunState): void {
    this.app.go(() => new DawnScene(this.app, {
      // (Its own copy: in there the quilt fades with the daylight, and what is kept is the quilt as it was.)
      run: structuredClone(run), patches: PATCHES, icons: patchIcon, bandNames: BAND_ORDER.map((b) => BIOMES[b].name), last: sewLast(this.meta.words, ANSWERS, LAST_Y),
      onPause: () => this.pause(), onDone: () => this.morning(run, ''),
    }), 0.5);
  }

  /** Development: straight to a moment. See src/dev/jump.ts. */
  jump(what: string, run: RunState): void {
    const thread = { color: 0xd2332e, glow: 0 }, onPause = (): void => this.pause(), back = (): void => this.title();
    this.night = new Night(this.app, this.meta, null, run);
    if (what === 'dawn') this.dawn(run);
    else if (what === 'nell') this.finale(run);
    else if (what === 'heart') this.app.go(() => new HeartScene(this.app, { thread, onPause, onDone: back }));
    else if (what === 'bird') this.app.go(() => new TogetherScene(this.app, { words: this.meta.words, thread, onPause, onDone: back }));
    else if (what === 'phone') this.app.go(() => new PhoneScene(this.app, { onPause, onDone: back }));
    else if (what === 'credits') this.credits(false);
    else if (what === 'epilogue') this.app.go(() => new EpilogueScene(this.app, { onPause, onDone: back }));
    else this.last(run);
  }

  /** Puts a night away: what it earned, what was learned, what was in her pockets. */
  private settle(run: RunState, by: string): { found: string[]; scraps: PatchDef[]; cross: Stitched | null; loose: number[] } {
    const m = this.meta, pair = `${run.needle}/${run.thread}`, was = (m.chart[pair] ?? 0) - 1, most = m.maxLoose;
    store.del('run');
    bank(m, run, by);
    // What she would otherwise have to go and ask Inch and Mr. Unwin about. (He has to have brought it up himself first.)
    const up = (m.chart[pair] ?? 0) - 1, cross = up > was ? { needle: run.needle, thread: run.thread, up, was } : null, loose = this.hangs() ? Array.from({ length: m.maxLoose - most }, (_, k) => most + 1 + k) : [];
    award(this.app, earn(m, run));
    for (const q of run.squares) if (q.state === 'mended' && q.patch && !m.patches.includes(q.patch)) m.patches.push(q.patch);
    // An odd button or two comes home in her pocket.
    const r = this.rng('tin'), found: string[] = [];
    const pool = BUTTON_LIST.filter((b) => !m.tin.includes(b.id) && (!b.late || m.done));
    const k = Math.min(pool.length, Math.max(1, Math.round(run.stats.mended / 4)));
    for (const b of r.shuffle([...pool]).slice(0, k)) {
      m.tin.push(b.id);
      found.push(b.off);
    }
    // What turns up in the ragbag goes by how far she got, or setting out and turning back would be the quickest way to fill it.
    const n = run.stats.mended;
    const scraps = newScraps(m, PATCHES, run.seams >= 2 ? 3 : n >= 4 ? 2 : n >= 1 && by !== 'gave-up' ? 1 : 0);
    this.save();
    this.night = null;
    return { found, scraps, cross, loose };
  }

  /** Whether Mr. Unwin has said anything yet about leaving threads hanging. */
  private hangs(): boolean {
    const m = this.meta;
    return m.maxLoose > 0 && (m.done || m.heard['unwin.loose'] !== undefined);
  }

  /** Nights that have been put away. Each of them once. */
  private readonly folded = new WeakSet<RunState>();
  private morning(run: RunState, by: string): void {
    if (this.folded.has(run)) return;
    this.folded.add(run);
    const { found, scraps, cross, loose } = this.settle(run, by);
    // (Somebody who holds a seam is known by what they said, and by how they were saying it this time.)
    const beast = ENEMIES.get(by), boss = BOSSES.get(by), way = boss?.leans?.[(this.meta.leant[boss.id] ?? 0) - 1], who = boss ? way?.saying ?? said(boss, this.meta.done).saying : by === 'tear' ? 'The breath of a tear' : beast?.name ?? '';
    const tip = by === 'tear' ? 'It swells before it blows. Go through it, or get outside the ring.' : boss ? way?.about ?? boss.enemies[0]?.about ?? '' : beast?.about ?? '';
    const how = run.over === 'finished' ? 'All the way up, before the light.' : run.over === 'dawn' ? 'The window went grey before you were done.' : by === 'gave-up' ? 'You went back to bed.' : who ? `You came apart. (${who}, mostly.)${tip ? `\n${tip}` : ''}` : 'You came apart.';
    const s = run.stats, rec = this.meta.gallery[0]!, rows: [string, string][] = [['Squares mended', `${s.mended}`], ['Seams crossed', `${run.seams}`], ['Best pull', s.best.toLocaleString('en-GB')], ['Buttons for the tin', run.buttons.toLocaleString('en-GB')]];
    const most = Object.entries(s.did ?? {}).sort((a, b) => b[1][0] - a[1][0])[0];
    if (most && most[1][0] > 1 && PATCHES.has(most[0])) rows.splice(3, 0, ['What did the most', PATCHES.get(most[0])!.name]);
    if (run.mode === 'daily') rows.unshift([`Tonight's Post, ${dated(run.day ?? new Date().toISOString().slice(0, 10))} (${terms(run)})`, score(run).toLocaleString('en-GB')]);
    void (run.over === 'finished' ? this.app.audio.sting('sting_win', 0.04, 5.2) : this.app.audio.sting('sting_fall', 0.15, 3));
    this.app.audio.play('dawn');
    const quilt = turnable(this.app, rec, 0.8);
    void morningCard(this.app, {
      name: rec.name, how, picture: quilt.el, turn: quilt.turn, found, news: tidings(this.app, this.meta, cross, loose), share: quiltText(run, rec.name), scraps: scraps.map((p) => ({ name: p.name, text: say(p.text), cloth: p.rarity === 'heirloom' ? 'Heirloom' : FABRIC[p.fabric].name, icon: patchThumb(this.app, p.id, p.fabric) })), best: s.best > 0 && s.best >= this.meta.bestPull,
      rows,
    }).then(() => this.letOut()).then(() => this.box(true));
  }

  /** After a run of hard nights, a note under the lid. Once or twice in a lifetime, and never a word about it again. */
  private async letOut(): Promise<void> {
    const m = this.meta, s = this.app.settings, id = m.nights >= 4 && m.best === 0 ? 'note.first' : m.nights >= 11 && m.full === 0 ? 'note.second' : '';
    if (!id || s.gentle > 0 || m.learned.includes(id)) return;
    m.learned.push(id);
    this.save();
    const i = await choose(this.app, { title: 'A note, pushed under the lid', text: id === 'note.first'
      ? '"If the nights are on the tight side, miss, they can be let out a little. I have done it for the best people. Nobody can see it from the front. *U.*"'
      : '"I hope you will forgive me mentioning it again, miss. An inch at the seams. It is still the same coat. *U.*"',
    options: [{ label: 'Let them out a little', note: 'Opens *Help*, where nights can be made gentler. Change it back whenever you like.' }, { label: 'They fit, thank you' }] });
    if (i === 0) await new Promise<void>((done) => settings(this.app, undefined, 2, done));
  }
}
