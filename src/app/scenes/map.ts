// Choosing the next square.
import type { Recipe } from '../../gfx/atlas.ts';
import { Weave } from '../../art/emb.ts';
import * as S from '../../art/shape.ts';
import { patchThumb } from '../tonight.ts';
import type { App, Scene } from '../app.ts';
import { MapView, squarePos, seamPos, type MapStage, type Pick, type Icon } from '../../view/mapview.ts';
import { DEFAULT_MOOD } from '../../gfx/renderer.ts';
import { h, num, rich } from '../../ui/kit.ts';
import { buttonIcon, heartIcon, moonIcon, sunIcon } from '../../ui/icons.ts';
import { FABRIC, typeEmblem } from '../../art/fabrics.ts';
import type { PatchDef, RunState, Square, SquareType } from '../../run/types.ts';
import { say } from '../../run/say.ts';
import { bandOf, idx, linkOf, nightOf, previewLink, reachable, ROWS, seamOpen } from '../../run/quilt.ts';
import { isHeirloom } from '../../run/build.ts';
import { sofar } from '../tonight.ts';
import { emblem } from '../../art/emblems.ts';
import type { UiAction } from '../input.ts';

export const TYPE_TEXT: Record<SquareType, [string, string]> = {
  patch: ['', ''],
  snarl: ['Snarl', 'Something knotted lives here. Nothing shuts the tear it is tied to while it is loose, and that tear will only give to one figure. Harder; and there is something in it for you besides the patch.'],
  stall: ['Mr. Pomfret\'s Stall', 'Buttons spent here are buttons well spent, says the owner.'],
  tea: ['Tea', 'Sit down for half an hour. Get some stuffing back, or see to a patch.'],
  keepsake: ['Keepsake', 'Something somebody meant to throw away.'],
  onepull: ['One Pull', 'Everything in a single thread. Take your time.'],
};

export const clockText = (min: number): string => {
  const t = 20 * 60 + min, hh = Math.floor(t / 60) % 24, m = t % 60;
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`;
};

export interface MapOpts {
  patches: Map<string, PatchDef>;
  icons: (id: string) => Icon | null;
  bandNames: string[];
  /** What holds each seam, with the word it leans on in *asterisks*; and what that means, if it leans at all. */
  bossNames: string[];
  bossLeans?: string[];
  memory: (id: string) => string;
  rule: (id: string) => { name: string; text: string; pay?: number } | null;
  onGo: (p: NonNullable<Pick>) => void;
  onPause: () => void;
  onPatches: () => void;
  /** What is already sewn on the last square. */
  last?: (e: import('../../art/emb.ts').Emb) => void;
  /** After the end: the bird they sewed there. */
  bird?: boolean;
  /** On a night of the story: what last night's sewing left behind it. */
  before?: MapStage['before'];
  /** What there is to say about what Nell has done to it since, if it has not been said. */
  letter?: string;
  /** It has been read. */
  onLetter?: () => void;
  /** Square just mended, to celebrate on arrival. */
  fresh?: number;
  /** Has never turned up on a square she has mended: worth pointing out, once there are not many left. */
  unseen?: (memory: string) => boolean;
  /** Said before anything else: what all this is for. */
  intro?: readonly string[];
  /** Lessons learned so far (mutated): the map says one thing at a time, once each. */
  learned?: string[];
}

interface Tip {
  id: string;
  when: (r: RunState, o: MapOpts) => boolean;
  text: string;
}
/** In order of usefulness. At most one a visit, and never the same one twice in a lifetime. */
const TIPS: Tip[] = [
  { id: 'map.match', when: (r, o) => r.stats.mended > 0 && reachable(r).some((q) => previewLink(r, q, isHeirloom(o.patches)).matched), text: 'A patch works harder *beside its own cloth*. The card says how much' },
  { id: 'map.seam', when: (r) => seamOpen(r), text: 'The seam is within reach, and something is holding it. Go now, or mend a little more first' },
  { id: 'map.behind', when: (r) => r.seams > 0 && r.squares.some((q) => q.state === 'loose' && bandOf(q.r) < r.seams), text: 'What you left behind is **coming loose**. One more of it, if you like, and then it is gone' },
  { id: 'map.quick', when: (r) => r.quick === true && r.mode !== 'sleepless', text: 'That was **quick work**: twenty minutes gone, not thirty. While there are stitches under the tears, there is time for it' },
  { id: 'map.loose', when: (r) => r.squares.some((q) => q.state === 'loose'), text: 'One of these is **coming loose**. It will be gone once you have mended something else' },
  { id: 'map.four', when: (r) => reachable(r).some((q) => previewLink(r, q).four), text: 'Four mended squares in a block make a **Four-Patch**, and one of them may be reinforced' },
  { id: 'map.clock', when: (r) => r.clock > 220 && r.mode !== 'sleepless', text: 'It gets light at six. Not everything has to be mended: only far enough to reach the top' },
];

/** A quilt, folded: what can be seen of it is the edge. */
const folded = (i: number): Recipe => (e) => {
  const f = [FABRIC.cotton, FABRIC.denim, FABRIC.silk, FABRIC.velvet, FABRIC.wool][i % 5]!;
  for (let k = 0; k < 3; k++) e.fabric(S.rect(-22, 7 - k * 7, 44, 8.5, 4), { ...(k === 1 ? f.cloth : { color: 0xe9dcc0, weave: Weave.Linen }), puff: 4, lift: 0.8, shadow: 0.7 });
  e.run(S.pts(-18, 11, 18, 11), 0xd2332e, { w: 1.4, len: 4, gap: 3 });
};

/** One word for what a pointer can be over. */
const keyOf = (p: Pick): string => (!p ? '' : p.kind === 'seam' ? `s${p.band}` : `q${idx(p.q.c, p.q.r)}`);

export class MapScene implements Scene {
  readonly view: MapView;
  private readonly el: HTMLElement;
  private readonly card: HTMLElement;
  private readonly bar: HTMLElement;
  private shown: string | null = null;
  /** Until the pointer actually moves, the map's own suggestion stands. */
  private byKeys = true;
  private lastMouse = '';
  private gone = false;
  private deaf = 0.45;
  private t = 0;

  constructor(private readonly app: App, private readonly run: RunState, private readonly o: MapOpts) {
    app.r.mood = { ...DEFAULT_MOOD, ambientK: 0.7, keyK: 0.86, vignette: 0.42, void0: 0x0d0c18, void1: 0x1c1932 };
    this.view = new MapView(app.r, run, o.patches, o.icons, o.bandNames, { last: o.last, bird: o.bird, letter: run.letter, before: o.before });
    this.card = h('div', { class: 'card linen' });
    this.bar = h('div', { class: 'nightbar' });
    this.el = h('div', { class: 'mapui' }, this.bar, this.card);
    app.ui.root.append(this.el);
    this.drawBar();
    // First of all what this is for, over as many maps as that takes. After that, one thing at a time.
    const intro = (o.intro ?? []).filter((_, i) => !o.learned?.includes(`stakes.${i}`));
    const tip = o.learned && !intro.length ? TIPS.find((t) => !o.learned!.includes(t.id) && t.when(run, o)) : undefined;
    this.sayings = [...(o.letter ? [o.letter] : []), ...intro, ...(tip && !o.letter ? [tip.text] : [])];
    const first = this.first();
    this.view.hover = first;
    this.show(first);
    if (o.fresh !== undefined) {
      const q = run.squares[o.fresh];
      if (q) {
        this.view.bloom(q);
        if (!app.settings.calm) this.view.dive = { ...squarePos(q.c, q.r), k: 1 };
      }
    }
    window.addEventListener('resize', this.refit);
    const prev = app.input.onUi;
    this.restore = () => (app.input.onUi = prev);
    app.input.onUi = (a, card) => {
      if (app.ui.modal || !this.nav(card ?? a)) prev?.(a, card);
    };
    app.canvas.addEventListener('pointerup', this.click);
    app.canvas.addEventListener('pointerdown', this.grab);
    app.canvas.addEventListener('pointermove', this.drag);
    app.canvas.addEventListener('wheel', this.wheel, { passive: true });
  }
  private restore: () => void;
  private tip: HTMLElement | null = null;
  /** What there is to say, one thing at a time; the last of it stays. */
  private sayings: string[] = [];
  private sayT = 0.5;
  /** How much longer the last of it lies there. It has a way of being on top of what it is about. */
  private stayT = Infinity;

  dispose(): void {
    window.removeEventListener('resize', this.refit);
    this.restore();
    this.app.canvas.removeEventListener('pointerup', this.click);
    this.app.canvas.removeEventListener('pointerdown', this.grab);
    this.app.canvas.removeEventListener('pointermove', this.drag);
    this.app.canvas.removeEventListener('wheel', this.wheel);
    this.el.remove();
    this.tip?.remove();
    this.view.dispose();
  }
  pause(): void {
    this.o.onPause();
  }

  private first(): Pick {
    const opts = reachable(this.run);
    if (opts.length) {
      const wild = isHeirloom(this.o.patches);
      // What somebody who knows the way might point at: up, and beside its own cloth; not the shop with an empty purse, nor tea when she is not thirsty.
      const run = this.run, worth = (q: Square): number => (bandOf(q.r) === Math.min(3, run.seams) ? 4 : 0) + (q.patch && previewLink(run, q, wild).matched ? 3 : 0) + (q.r % 3) * 0.5
        - (q.type === 'stall' && run.buttons < 60 ? 4 : 0) - (q.type === 'tea' ? (run.hpMax - run.hp >= 3 ? -2 : 4) : 0) - (q.type === 'snarl' && (run.hp < run.hpMax || (this.o.intro?.length ?? 0) > 0) ? 2 : 0);
      return { kind: 'square', q: opts.reduce((a, b) => (worth(b) > worth(a) ? b : a)) };
    }
    return seamOpen(this.run) ? { kind: 'seam', band: this.run.seams } : null;
  }

  private drawBar(): void {
    const k = Math.min(1, this.run.clock / nightOf(this.run)), u = this.app.ui;
    this.bar.replaceChildren(
      ...(this.run.mode === 'sleepless' ? this.pile() : [
        h('div', { class: 'row night' }, u.icon('moon', moonIcon), h('div', { class: 'thread' }, h('i', { style: { width: `${k * 100}%` } }), h('b', { style: { left: `${k * 100}%` } })), u.icon('sun', sunIcon)),
        h('div', { class: 'row time disp' }, clockText(this.run.clock), this.run.quick ? h('small', { class: 'quickwork' }, 'quick work: 20 min') : null),
      ]),
      h('div', { class: 'row stats' },
        ...Array.from({ length: this.run.hpMax }, (_, i) => {
          const c = u.icon('hud.heart', heartIcon);
          if (i >= this.run.hp) c.classList.add('out');
          return c;
        }),
        h('span', { class: 'grow' }), h('span', { class: 'disp' }, num(this.run.buttons)), u.icon('hud.button', buttonIcon)),
      this.legend());
  }

  /** A night that does not get light has no use for a clock. What there is instead is what she has already folded, and what is still working down there. */
  private pile(): HTMLElement[] {
    const run = this.run, u = this.app.ui, n = run.quilts ?? 0, under = new Map<string, number>();
    for (const q of run.folded ?? []) under.set(q.patch, (under.get(q.patch) ?? 0) + 1);
    return [
      h('div', { class: 'row night' }, u.icon('moon', moonIcon), h('div', { class: 'heap' }, ...Array.from({ length: Math.min(n, 5) }, (_, i) => u.icon(`fold.${i}`, folded(i)))), h('span', { class: 'disp' }, `${['The first', 'The second', 'The third', 'The fourth', 'The fifth', 'The sixth', 'The seventh', 'The eighth', 'The ninth'][n] ?? 'Another'} quilt`)),
      ...(under.size ? [h('div', { class: 'row under', title: [...under.keys()].map((id) => this.o.patches.get(id)?.name ?? '').join(', ') }, h('small', null, 'folded, and still working'), ...[...under].slice(0, 9).map(([id, k]) => h('span', null, patchThumb(this.app, id, this.o.patches.get(id)?.fabric ?? 'cotton'), k > 1 ? h('b', null, `×${k}`) : null)))] : []),
    ];
  }

  /** Tonight's four cloths, what each is good for, and how much of it there is so far. */
  private legend(): HTMLElement {
    const u = this.app.ui, run = this.run, n = run.squares.filter((q) => q.state === 'mended' && q.patch).length;
    return h('div', { class: 'legend' }, ...run.cloths.map((f) => {
      const k = run.squares.filter((q) => q.state === 'mended' && q.patch && q.fabric === f).length;
      return h('div', { class: `lg ${k ? '' : 'none'}` }, u.icon(`pack.${f}`, (e) => emblem(e, f, 1)), h('b', null, FABRIC[f].name, k ? ` ${k}` : ''), h('small', null, FABRIC[f].about));
    }), n ? h('button', { class: 'lgall on', tabindex: '-1', onclick: () => this.o.onPatches() }, `${n === 1 ? 'One patch' : `${n} patches`}, figures, sums`, this.app.input.device === 'kbm' ? h('span', { class: 'key' }, 'Tab') : null) : null);
  }

  /** A square with a lot to say gets the whole column: the cloths step aside, and if need be it is set smaller. */
  private squeeze(): void {
    const c = this.card, over = (): boolean => c.offsetTop + c.offsetHeight > this.el.clientHeight;
    this.el.classList.remove('tight', 'tighter', 'rolled');
    for (const k of ['tight', 'tighter', 'rolled']) if (over()) this.el.classList.add(k);
  }

  private readonly refit = (): void => void requestAnimationFrame(() => this.squeeze());

  private show(p: Pick): void {
    this.fill(p);
    this.squeeze();
  }
  private fill(p: Pick): void {
    const key = !p ? '' : p.kind === 'seam' ? `s${p.band}` : `q${idx(p.q.c, p.q.r)}${p.q.state}`;
    if (key === this.shown) return;
    this.shown = key;
    const u = this.app.ui, can = this.view.canGo(p), go = can ? h('div', { class: 'go' }, u.button(p?.kind === 'seam' ? 'Cross the seam' : 'Mend this square', () => this.go(p))) : null;
    if (!p) {
      this.card.style.display = 'none';
      return;
    }
    this.card.style.display = '';
    this.card.classList.remove('rise');
    void this.card.offsetWidth;
    this.card.classList.add('rise');
    if (p.kind === 'seam') {
      const beaten = this.run.seams > p.band;
      this.card.replaceChildren(h('h2', { class: 'lean' }, '“', rich(this.o.bossNames[p.band] ?? '...'), '”'), h('div', { class: 'stitch' }),
        h('p', null, beaten ? 'Sewn shut behind you.' : can ? 'Something that was said once is still holding this seam.' : 'Reach the top of the band to challenge what holds the seam.'), ...(!beaten && this.o.bossLeans?.[p.band] ? [h('p', { class: 'small rule' }, this.o.bossLeans[p.band]!)] : []), ...(go ? [go] : []));
      return;
    }
    const q = p.q, look = FABRIC[q.fabric], def = q.patch ? this.o.patches.get(q.patch) : undefined, wild = isHeirloom(this.o.patches);
    if (q.state === 'hole') {
      this.card.replaceChildren(h('h2', null, 'Gone'), h('div', { class: 'stitch' }), h('p', null, 'It rotted through before anyone could get to it.'));
      return;
    }
    const link = q.state === 'mended' ? linkOf(this.run, q, wild) : previewLink(this.run, q, wild);
    const [tn, tt] = TYPE_TEXT[q.type];
    const kids: (Node | null)[] = [];
    if (tn && def) kids.push(h('div', { class: 'row kind' }, u.icon(`type.${q.type}`, (e) => typeEmblem(e, q.type, 0, 0, 1)), h('span', null, tn)));
    if (def) {
      kids.push(h('h2', null, def.name));
      kids.push(h('div', { class: 'chip', style: { background: look.label } }, def.rarity === 'heirloom' ? 'Heirloom - counts as every cloth' : `${look.name}${def.rarity === 'fine' ? ' - fine' : ''}`));
      kids.push(h('p', { class: 'fx' }, rich(say(def.text, q.level))));
      kids.push(h('p', { class: `fx match ${link.matched ? 'yes' : ''}` }, h('b', null, 'Beside its own cloth: '), rich(say(def.matched, q.level))));
      const far = sofar(this.run, q, def, link.matched);
      if (far) kids.push(h('p', { class: 'small far' }, 'So far tonight: ', rich(far)));
      if (link.nine) kids.push(h('p', { class: 'small block' }, h('b', null, 'Nine-Patch. '), 'Mended all the way round: it works twice over.'));
    } else kids.push(h('div', { class: 'row place' }, u.icon(`type.${q.type}.l`, (e) => typeEmblem(e, q.type, 0, 0, 1.5)), h('h2', null, tn)));
    if (q.state !== 'mended' && link.four) kids.push(h('p', { class: 'small block' }, h('b', null, 'Makes a Four-Patch. '), 'You may reinforce one of the four.'));
    if (q.left) kids.push(h('p', { class: 'small block' }, 'She has left this one in.'));
    if (q.state === 'mended' && q.level > 1) kids.push(h('p', { class: 'small block' }, h('b', null, 'Reinforced. '), 'Its numbers are doubled.'));
    if (tt) kids.push(h('p', { class: 'small dim' }, tt));
    const rule = q.rule ? this.o.rule(q.rule) : null;
    if (rule && q.state !== 'mended') kids.push(h('p', { class: 'small rule' }, h('b', null, `${rule.name}. `), rule.text, (rule.pay ?? 1) > 1.05 ? ` Buttons ×${(rule.pay ?? 1).toFixed(2).replace(/\.?0+$/, '')}.` : ''));
    if (q.state !== 'mended' && this.o.unseen?.(q.memory)) kids.push(h('p', { class: 'small dim' }, 'The picture on it is one you have not seen.'));
    if (q.state === 'loose') kids.push(h('p', { class: 'small red' }, 'Coming loose. It will be gone after the next square.'));
    if (q.state === 'mended') kids.push(h('div', { class: 'stitch' }), h('p', { class: 'small' }, h('em', null, this.o.memory(q.memory))));
    this.card.replaceChildren(...kids.filter((k): k is Node => k !== null), ...(go ? [go] : []));
  }

  private go(p: Pick): void {
    // Whatever was still being pressed when the map came up was not a choice.
    if (this.gone || !p || this.app.busy) return;
    if (!this.view.canGo(p)) {
      // Not from here. (If it is mended there is nothing to refuse.)
      if (this.t < this.deaf || (p.kind === 'square' ? p.q.state === 'mended' : this.run.seams > p.band)) return;
      this.view.refused = 1;
      this.app.ui.onSound('ui.no');
      this.card.classList.remove('nope');
      void this.card.offsetWidth;
      this.card.classList.add('nope');
      return;
    }
    if (this.t < this.deaf) {
      // Still hammering away? Then not yet.
      this.deaf = Math.max(this.deaf, Math.min(2.2, this.t + 0.35));
      return;
    }
    this.gone = true;
    // Down into the cloth, and the room comes up to meet you.
    const at = p.kind === 'seam' ? seamPos(p.band) : squarePos(p.q.c, p.q.r);
    this.view.press(at.x, at.y);
    this.app.audio.sfx('map_go');
    this.el.classList.add('leave');
    this.tip?.remove();
    if (this.app.settings.calm) return this.app.attempt(() => this.o.onGo(p));
    this.view.dive = { ...at, k: 0 };
    this.going = p;
  }
  /** Where she is on her way to. The lights do not go down until the picture has begun to fall. */
  private going: NonNullable<Pick> | null = null;

  /** What the picture is centred on, up and down. Null is wherever she is. */
  private lookY: number | null = null;
  private held: { y: number; look: number; far: boolean } | null = null;
  /** Up the quilt and down again, to see what is coming. */
  private scroll(to: number): void {
    this.byKeys = false;
    this.lookY = Math.max(squarePos(0, ROWS - 1).y - 60, Math.min(squarePos(0, 0).y, to));
  }
  private wheel = (e: WheelEvent): void => {
    if (!this.app.ui.modal && !this.gone) this.scroll((this.lookY ?? this.view.at) + e.deltaY * (e.deltaMode ? 24 : 0.8));
  };
  private grab = (e: PointerEvent): void => void (this.held = { y: e.clientY, look: this.lookY ?? this.view.at, far: false });
  private drag = (e: PointerEvent): void => {
    const q = this.held;
    if (!q || !e.buttons || this.app.ui.modal || this.gone) return;
    const d = e.clientY - q.y;
    if (Math.abs(d) > 9) q.far = true;
    if (q.far) this.scroll(q.look - (d * this.app.r.viewH) / window.innerHeight / this.app.r.cam.zoom);
  };

  private click = (e: PointerEvent): void => {
    const far = this.held?.far;
    this.held = null;
    if (far || this.app.ui.modal || e.button === 2) return;
    const k = this.app.canvas.width / window.innerWidth;
    const [x, y] = this.app.r.screenToWorld(e.clientX * k, e.clientY * k), p = this.view.pick(x, y);
    // Whatever is on the card is what a click agrees to. Anything else is only being asked about.
    if (keyOf(p) !== keyOf(this.view.hover)) {
      if (!p) return;
      this.view.hover = p;
      this.show(p);
      // (Somebody who is choosing has read it.)
      if (!this.sayings.length) this.stayT = Math.min(this.stayT, 0.5);
      this.app.ui.onSound('ui.move');
      return;
    }
    this.go(p);
  };

  private nav(a: UiAction): boolean {
    if (a === 'ok') {
      this.go(this.view.hover);
      return true;
    }
    if (a !== 'up' && a !== 'down' && a !== 'left' && a !== 'right') return false;
    this.byKeys = true;
    const cur = this.view.hover, from = !cur ? { x: 0, y: 0 } : cur.kind === 'seam' ? seamPos(cur.band) : squarePos(cur.q.c, cur.q.r);
    const cands: { p: NonNullable<Pick>; x: number; y: number }[] = this.run.squares.filter((q) => q.state !== 'hole').map((q) => ({ p: { kind: 'square', q } as const, ...squarePos(q.c, q.r) }));
    for (let b = 0; b < 4; b++) cands.push({ p: { kind: 'seam', band: b }, x: from.x, y: seamPos(b).y });
    let best: Pick = null, bs = Infinity;
    for (const c of cands) {
      const dx = c.x - from.x, dy = c.y - from.y;
      const along = a === 'left' ? -dx : a === 'right' ? dx : a === 'up' ? -dy : dy, off = a === 'left' || a === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (along < 20) continue;
      const s = along + off * 2.5;
      if (s < bs) {
        bs = s;
        best = c.p;
      }
    }
    if (best) {
      this.view.hover = best;
      this.show(best);
      this.app.ui.onSound('ui.move');
    }
    return true;
  }

  private lure = { x: 0, y: 0, vx: 0, vy: 0, t: 0 };
  /** The pointer is over something. That is only a question if it stays, and is not just on its way to the button. */
  private ask(p: Pick, mx: number, my: number, dt: number): void {
    const l = this.lure, s = Math.max(dt, 0.004), k = Math.min(1, dt * 14);
    l.vx += ((mx - l.x) / s - l.vx) * k;
    l.vy += ((my - l.y) / s - l.vy) * k;
    const still = mx === l.x && my === l.y;
    l.x = mx;
    l.y = my;
    if (!p || keyOf(p) === keyOf(this.view.hover)) {
      l.t = 0;
      return;
    }
    const sp = Math.hypot(l.vx, l.vy);
    l.t = !still && sp > 90 && this.view.canGo(this.view.hover) && this.towardsCard(mx, my, l.vx, l.vy) ? -0.06 : l.t + dt * (still ? 2 : 1);
    if (l.t < (sp > 500 && !still ? 0.14 : 0.05)) return;
    l.t = 0;
    this.view.hover = p;
    this.show(p);
    this.app.ui.onSound('ui.move');
  }
  private towardsCard(x: number, y: number, vx: number, vy: number): boolean {
    const r = this.card.getBoundingClientRect(), m = 50;
    let a = 0, b = Infinity;
    for (const [o, v, lo, hi] of [[x, vx, r.left - m, r.right + m], [y, vy, r.top - m, r.bottom + m]] as const) {
      if (Math.abs(v) < 1) {
        if (o < lo || o > hi) return false;
        continue;
      }
      const t0 = (lo - o) / v, t1 = (hi - o) / v;
      a = Math.max(a, Math.min(t0, t1));
      b = Math.min(b, Math.max(t0, t1));
    }
    return a < b;
  }

  update(dt: number): void {
    if (this.sayings.length && !this.app.ui.modal && (this.sayT -= dt) <= 0) {
      const t = this.sayings.shift()!, id = this.o.intro?.includes(t) ? `stakes.${this.o.intro.indexOf(t)}` : TIPS.find((q) => q.text === t)?.id;
      if (id) this.o.learned?.push(id);
      if (t === this.o.letter) this.o.onLetter?.();
      this.sayT = 5.4;
      this.tip?.remove();
      this.tip = h('div', { class: `prompt rise maptip ${this.o.intro?.includes(t) ? 'why' : ''}` }, rich(t));
      // Held upright, there is only the space between the clock and the card.
      if (window.innerHeight > window.innerWidth) this.el.insertBefore(this.tip, this.card);
      else {
        // Over the map, and not over the clock: how wide that column is depends on how large it is written.
        const room = this.bar.getBoundingClientRect().left;
        this.tip.style.left = `${(room / 2).toFixed(1)}px`;
        this.tip.style.maxWidth = `${(room - 22).toFixed(1)}px`;
        this.app.ui.root.append(this.tip);
      }
      this.stayT = this.sayings.length ? Infinity : 6 + t.length * 0.055;
    }
    if (this.tip && !this.app.ui.modal && (this.stayT -= dt) <= 0) {
      const old = this.tip;
      this.tip = null;
      old.classList.add('leave');
      setTimeout(() => old.remove(), 500);
    }
    this.t += dt;
    if (!this.app.ui.modal && !this.gone && this.app.input.take('quilt')) this.o.onPatches();
    const d = this.view.dive;
    if (d) {
      d.k = this.gone ? Math.min(1, d.k + dt * 2.9) : Math.max(0, d.k - dt * 1.7);
      if (this.going && d.k > 0.52) {
        const p = this.going;
        this.going = null;
        this.app.attempt(() => this.o.onGo(p));
      }
      if (!this.gone && d.k <= 0) this.view.dive = null;
    }
    const inp = this.app.input, m = `${inp.mouseX},${inp.mouseY}`;
    if (m !== this.lastMouse) {
      if (this.lastMouse !== '') this.byKeys = false;
      this.lastMouse = m;
    }
    if (!this.app.ui.modal && inp.device === 'kbm' && !this.byKeys && this.t > 0.3) {
      const over = document.elementFromPoint(inp.mouseX, inp.mouseY);
      if (over === this.app.canvas) {
        const k = this.app.canvas.width / window.innerWidth;
        const [x, y] = this.app.r.screenToWorld(inp.mouseX * k, inp.mouseY * k);
        this.ask(this.view.pick(x, y), inp.mouseX, inp.mouseY, dt);
      }
    }
    const hv = this.view.hover;
    // Keys take the picture with them. A pointer never does: whatever it was heading for stays where it is.
    if (this.byKeys && hv) this.lookY = hv.kind === 'seam' ? seamPos(hv.band).y : squarePos(hv.q.c, hv.q.r).y;
    this.view.frame(dt, this.lookY);
  }
}
