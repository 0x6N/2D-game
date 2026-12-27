// The smallest UI toolkit that could work: a DOM builder, baked cloth surfaces, sprite images, and
// focus that moves with keys, stick or d-pad.
import { letter, measure } from '../art/lettering.ts';
import { FONT } from '../view/numbers.ts';
import css from './style.css';
import type { Snapshots } from '../gfx/snapshot.ts';
import type { Atlas, Recipe } from '../gfx/atlas.ts';
import { Weave, Print, type Emb } from '../art/emb.ts';
import * as S from '../art/shape.ts';
import type { UiAction } from '../app/input.ts';

type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown> & { class?: string; onclick?: (e: MouseEvent) => void };

/** Typewriter quotes in, printer's quotes out. Knows an opening one from an apostrophe by what stands before it. */
export const curl = (s: string): string => (/['"]/.test(s) ? s
  .replace(/(^|[\s([—–“"])(\**)'(?=[^\s'])/g, '$1$2‘').replace(/'/g, '’')
  .replace(/(^|[\s([—–‘])(\**)"(?=[^\s"])/g, '$1$2“').replace(/"/g, '”') : s);

/** How a number is written, wherever one is: 1,130. */
export const num = (n: number): string => n.toLocaleString('en-GB');

export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null, ...kids: Child[]): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v as object)) el.style.setProperty(sk, String(sv));
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  // (Not in a stylesheet, where a quote is a quote.)
  const own = tag === 'style' || tag === 'textarea' ? (s: string): string => s : curl;
  const put = (c: Child): void => {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) c.forEach(put);
    else el.append(c instanceof Node ? c : document.createTextNode(own(String(c))));
  };
  kids.forEach(put);
  return el;
};

/** Safe inline markup for authored text: *italic*, **bold**, [[key]]. */
export const rich = (text: string): Node[] => {
  const s = curl(text);
  const out: Node[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[\[(.+?)\]\]|\n/g;
  let i = 0, m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > i) out.push(document.createTextNode(s.slice(i, m.index)));
    if (m[1] !== undefined) out.push(h('b', null, m[1]));
    else if (m[2] !== undefined) out.push(h('em', null, m[2]));
    else if (m[3] !== undefined) out.push(h('span', { class: 'key' }, m[3]));
    else out.push(h('br', null));
    i = re.lastIndex;
  }
  if (i < s.length) out.push(document.createTextNode(s.slice(i)));
  return out;
};

const surface = (color: number, weave: Weave, edge: number, stitch: 'run' | 'blanket', print: Print = Print.None, color2 = color, gloss = 0.2): Recipe => (e: Emb) => {
  const r = S.rect(3, 3, 154, 154, 17);
  e.fabric(r, { color, weave, print, color2, scale: 10, puff: 15, lift: 0.72, shadow: 0.8, pitch: 1.9, gloss });
  if (stitch === 'run') e.run(S.rect(13, 13, 134, 134, 10), edge, { w: 2.3, len: 6.9, gap: 4.6, closed: true });
  else e.blanket(S.rect(4, 4, 152, 152, 16), edge, { w: 2, depth: 7, spacing: 9 });
};

export class UI {
  readonly root: HTMLElement;
  private nav: { el: HTMLElement; back: ((a?: UiAction) => void) | null; since: number; latest: number }[] = [];
  /** When the last sound of the interface's was made. */
  heard = -1000;
  onSound: (id: string) => void = () => undefined;

  constructor(host: HTMLElement, readonly snaps: Snapshots, readonly atlas: Atlas) {
    document.head.append(h('style', null, css));
    this.root = h('div', { id: 'ui' });
    host.append(this.root);
    window.addEventListener('pointerdown', () => void this.early(), true);
    // A list fades out at the bottom while there is more of it, and only then.
    const more = (): void => {
      for (const e of this.root.querySelectorAll<HTMLElement>('.scroll')) e.classList.toggle('more', e.scrollTop + e.clientHeight < e.scrollHeight - 4);
    };
    this.root.addEventListener('scroll', more, true);
    setInterval(more, 160);
    const set = (n: string, r: Recipe, size = 160, ppu = 2): void => {
      const c = snaps.bake(n, r, ppu, [0, 0, size, size]);
      document.documentElement.style.setProperty(n, `url(${c.toDataURL()})`);
    };
    // border-image slices are given in image pixels: ppu 2 * 26 units = 52.
    set('--p-linen', surface(0xefe2c8, Weave.Linen, 0xc92f2b, 'run'));
    set('--p-felt', surface(0x32283f, Weave.Felt, 0xf3e6cf, 'run'));
    set('--p-plum', surface(0x5c2f55, Weave.Velvet, 0xe9b44c, 'run'));
    const half = (r: Recipe): Recipe => r;
    set('--p-tag', half((e) => {
      e.fabric(S.rect(2, 2, 76, 76, 6), { color: 0xf6ecd6, weave: Weave.Linen, puff: 5, lift: 0.7, shadow: 0.7, pitch: 1.5 });
      e.back(S.rect(6, 6, 68, 68, 4), 0xb7986b, { w: 1.2, closed: true });
    }), 80);
    set('--p-btn', (e) => {
      e.fabric(S.rect(3, 3, 74, 74, 13), { color: 0xc23a35, weave: Weave.Corduroy, pitch: 1.2, puff: 12, lift: 0.95, shadow: 0.9, gloss: 0.3 });
      e.run(S.rect(9.5, 9.5, 61, 61, 8), 0xfbe9cf, { w: 1.9, len: 5.4, gap: 3.7, closed: true });
    }, 80);
    set('--p-btnq', (e) => {
      e.fabric(S.rect(3, 3, 74, 74, 13), { color: 0xe3d2b0, weave: Weave.Linen, puff: 12, lift: 0.9, shadow: 0.9 });
      e.run(S.rect(9.5, 9.5, 61, 61, 8), 0x9a7a4c, { w: 1.9, len: 5.4, gap: 3.7, closed: true });
    }, 80);
    window.addEventListener('pointerover', (e) => {
      const b = (e.target as HTMLElement).closest?.('.btn,[data-nav]') as HTMLElement | null;
      if (b && !b.hasAttribute('disabled') && document.activeElement !== b && e.pointerType === 'mouse') b.focus({ preventScroll: true });
    });
  }

  /** A baked sprite as an element. */
  icon(name: string, r: Recipe, ppu = 2, cls = 'ic'): HTMLCanvasElement {
    const c = h('canvas', { class: cls, width: 1, height: 1 });
    const sew = (): void => {
      const src = this.snaps.bake(name, r, ppu);
      c.width = src.width;
      c.height = src.height;
      c.getContext('2d')!.drawImage(src, 0, 0);
    };
    // A few are sewn on the spot. A drawer with a hundred of them in it opens at once, and they arrive from the top down.
    // (What belongs to a fight is never kept waiting.)
    if (this.sewing < 9 || /^(hud|notion|moon|sun)\b/.test(name) || this.snaps.has(name, ppu)) {
      const t = performance.now();
      sew();
      this.sewing += performance.now() - t;
    } else {
      let waits = 0;
      const job = (): void => {
        if (c.isConnected) sew();
        else if (waits++ < 4) this.later.push(job);
      };
      this.later.push(job);
    }
    this.seam();
    return c;
  }
  /**
   * Something said, in thread: a picture for every word, with ordinary spaces between them, so that it folds where any other line would. A word *leant on* is
   * larger, and another red. Whatever reads the screen aloud gets the sentence.
   */
  sewn(text: string, size = 82): HTMLElement {
    const out = h('span', { class: 'sewn', role: 'img', 'aria-label': text.replaceAll('*', '') });
    text.split(' ').forEach((t, i) => {
      const lean = /\*/.test(t), word = curl(t.replaceAll('*', '')), s = size * (lean ? 1.18 : 1), w = measure(FONT, word, s), src = this.snaps.bake(`sewn.${word}.${lean}.${size}`, (e) => letter(e, FONT, word, 0, 0, {
        size: s, color: lean ? 0xff6f55 : 0xfff3dc, outline: lean ? 0x8f1f1c : 0x8a2226, under: lean ? 0xc9402f : 0xd9b98c, angle: -0.35, w: s * 0.036, outlineW: s * 0.034,
      }), 2, [-s * 0.08, -s * 0.94, w + s * 0.08, s * 0.32]), c = h('canvas', { width: src.width, height: src.height }) as HTMLCanvasElement;
      c.getContext('2d')!.drawImage(src, 0, 0);
      c.style.height = `calc(${(s * 1.26).toFixed(1)}*var(--u))`;
      c.style.verticalAlign = `calc(${(-s * 0.32).toFixed(1)}*var(--u))`;
      out.append(...(i ? [' '] : []), c);
    });
    return out;
  }
  /** Milliseconds of sewing done for the interface since the last frame, and what is still to do. */
  private sewing = 0;
  private later: (() => void)[] = [];
  private seaming = false;
  private seam(): void {
    if (this.seaming) return;
    this.seaming = true;
    requestAnimationFrame(() => {
      this.seaming = false;
      this.sewing = 0;
      const t = performance.now(), n = this.later.length;
      for (let i = 0; i < n && performance.now() - t < 9; i++) this.later.shift()!();
      if (this.later.length) this.seam();
    });
  }

  button(label: Child, onclick: () => void, o: { class?: string; disabled?: boolean; id?: string } = {}): HTMLButtonElement {
    return h('button', { class: `btn on ${o.class ?? ''}`, disabled: o.disabled, id: o.id, onclick: () => {
      this.onSound('ui.ok');
      onclick();
    } }, label);
  }

  /** The last layer has gone. */
  onClear: (() => void) | null = null;

  /** Everything off the table. */
  clear(): void {
    for (const n of this.nav.splice(0)) n.el.remove();
  }
  /** Shows a layer and gives it keyboard/pad focus until closed. */
  push(el: HTMLElement, back: ((a?: UiAction) => void) | null = null, focus?: HTMLElement, calm = 260): () => void {
    // In front of the curtain, whatever is going on behind it. Cards make a noise when they are put down, unless whatever brought this one already did.
    if (performance.now() - this.heard > 90) this.onSound('ui.page');
    el.style.zIndex = '4';
    this.root.append(el);
    // Whatever was being hammered when this came up was not meant for it.
    const now = performance.now(), entry = { el, back, since: now + calm, latest: calm >= 500 ? now + 2500 : 0 };
    el.classList.add('fresh');
    const wake = (): void => {
      const left = entry.since - performance.now();
      if (left > 0) setTimeout(wake, left);
      else el.classList.remove('fresh');
    };
    setTimeout(wake, calm);
    this.nav.push(entry);
    const prev = document.activeElement as HTMLElement | null;
    queueMicrotask(() => (focus ?? this.focusables(el)[0])?.focus({ preventScroll: true }));
    let open = true;
    return () => {
      if (!open) return;
      open = false;
      this.nav = this.nav.filter((n) => n !== entry);
      el.remove();
      if (prev?.isConnected) prev.focus({ preventScroll: true });
      if (!this.nav.length) this.onClear?.();
    };
  }
  get modal(): boolean {
    return this.nav.length > 0;
  }
  /** The card in front stands beside a place, and does not stop it. */
  get aside(): boolean {
    return this.nav[this.nav.length - 1]?.el.classList.contains('beside') ?? false;
  }

  private focusables(el: HTMLElement): HTMLElement[] {
    return Array.from(el.querySelectorAll<HTMLElement>('button:not([disabled]):not([tabindex="-1"]),input,[data-nav],[tabindex="0"]')).filter((e) => e.offsetParent !== null);
  }

  /** The long list on show, if there is one with anything more to it. */
  private get long(): HTMLElement | null {
    const top = this.nav[this.nav.length - 1]?.el;
    return top ? Array.from(top.querySelectorAll<HTMLElement>('.scroll')).find((e) => e.offsetParent !== null && e.scrollHeight > e.clientHeight + 2) ?? null : null;
  }
  /** Moves it, and says whether there was anywhere to go. */
  scroll(px: number): boolean {
    const e = this.long, was = e?.scrollTop ?? 0;
    if (!e) return false;
    e.scrollTop = was + px;
    return Math.abs(e.scrollTop - was) > 0.5;
  }

  /** Too soon to be meant. Where something is really being chosen, still hammering away at it starts the wait again (up to a point). */
  private early(): boolean {
    const top = this.nav[this.nav.length - 1], now = performance.now();
    if (!top || now >= top.since) return false;
    if (top.latest) top.since = Math.max(top.since, Math.min(top.latest, now + 450));
    return true;
  }

  /** Buttons that stand about on a scene itself, and not on a card. Keys and pads reach them whenever there is no card in the way. */
  standing: HTMLElement | null = null;

  action(a: UiAction): boolean {
    const top = this.nav[this.nav.length - 1] ?? (this.standing?.isConnected ? { el: this.standing, back: null, since: 0, latest: 0 } : undefined);
    if (!top || (top.el === this.standing && (a === 'back' || a === 'pause' || a === 'alt'))) return false;
    const cur = document.activeElement as HTMLElement | null, inside = cur && top.el.contains(cur) ? cur : null;
    const handled = inside?.dispatchEvent(new CustomEvent('ui', { bubbles: true, cancelable: true, detail: a })) === false;
    if (handled) return true;
    if (a === 'back' || a === 'pause') {
      // (A thumb that was pulling a moment ago is not saying no to anything.)
      if (this.early()) return true;
      if (top.back) {
        this.onSound('ui.back');
        top.back(a);
        return true;
      }
      // Something here wants an answer first.
      return true;
    }
    if (a === 'ok') {
      if (this.early()) return true;
      if (inside) inside.click();
      else this.focusables(top.el)[0]?.focus({ preventScroll: true });
      return true;
    }
    const list = this.focusables(top.el);
    if (!list.length) return true;
    if (!inside) {
      list[0]!.focus({ preventScroll: true });
      return true;
    }
    if (a === 'tabL' || a === 'tabR') {
      // Where there are pages, that is what these turn.
      const pages = Array.from(top.el.querySelectorAll<HTMLElement>('.tabs .tab')).filter((e) => e.offsetParent !== null);
      if (pages.length > 1) {
        const p = pages.findIndex((e) => e.classList.contains('sel'));
        pages[(p + (a === 'tabR' ? 1 : -1) + pages.length) % pages.length]!.click();
        this.onSound('ui.page');
        return true;
      }
      const i = list.indexOf(inside);
      list[(i + (a === 'tabR' ? 1 : -1) + list.length) % list.length]!.focus();
      return true;
    }
    if (a !== 'up' && a !== 'down' && a !== 'left' && a !== 'right') return false;
    const r = inside.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best: HTMLElement | null = null, bs = Infinity;
    for (const e of list) {
      if (e === inside) continue;
      const q = e.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy;
      const along = a === 'left' ? -dx : a === 'right' ? dx : a === 'up' ? -dy : dy, off = a === 'left' || a === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (along < 4) continue;
      const s = along + off * 2.4;
      if (s < bs) {
        bs = s;
        best = e;
      }
    }
    // A page of reading has nothing on it to go to: up and down move the page, until there is no more of it.
    // (From a button underneath it as well, if there is nothing further down to go to. And unless there is a column of buttons down the side of it. Then they go down the buttons, and only then down the page.)
    const page = this.long;
    if ((a === 'up' || a === 'down') && page && !page.contains(inside) && !this.focusables(page).length) {
      const pr = page.getBoundingClientRect(), beside = (q: DOMRect): boolean => q.right <= pr.left + 4 || q.left >= pr.right - 4, below = r.top >= pr.bottom - 4;
      if (!(best && beside(r) && beside(best.getBoundingClientRect())) && (a === 'down' ? !below || !best : below || page.scrollTop > 0) && this.scroll((a === 'down' ? 1 : -1) * page.clientHeight * 0.3)) return true;
    }
    if (best) {
      best.focus({ preventScroll: false });
      this.onSound('ui.move');
    }
    return true;
  }
}
