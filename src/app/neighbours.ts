// What each neighbour does for you once they have finished talking.
import type { App } from './app.ts';
import { upWith, type Meta, type QuiltRecord } from '../run/meta.ts';
import { h, rich } from '../ui/kit.ts';
import { choose, keepFocus } from './overlays.ts';
import { BoxScene } from './scenes/box.ts';
import { NEEDLES } from '../content/needles.ts';
import { THREADS, threadById } from '../content/threads.ts';
import { COAT, HELD, PIN_DEFS, type PinDef } from '../content/pins.ts';
import { bindingById } from '../content/bindings.ts';
import { BUTTON_LIST, MEMORY_LIST, memoryLine } from '../content/words.ts';
import { PATTERNS, SHAPE_IDS, type PatternId, type ShapeId } from '../sim/patterns.ts';
import type { Recipe } from '../gfx/atlas.ts';
import { figure } from '../art/figures.ts';
import { sewnQuilt, turnable } from '../view/quiltpicture.ts';
import { PUZZLES, type PullPuzzle } from '../content/trials.ts';
import { BAND_ORDER, BIOMES, BOSSES, PATCHES } from '../content/index.ts';
import { Portraits } from '../view/portraits.ts';
import { MOTIFS } from '../art/motifs/index.ts';
import { BADGES } from '../run/badges.ts';
import { inBag } from '../run/ragbag.ts';
import { say } from '../run/say.ts';
import { LOOSE, LOOSE_PAY } from '../run/loose.ts';
import { MEANT } from '../content/meant.ts';
import { badge } from '../art/badges.ts';
import { FABRIC } from '../art/fabrics.ts';
import { FABRICS } from '../run/types.ts';
import { patchIcon } from '../art/icons.ts';
import { emblem } from '../art/emblems.ts';
import { Weave } from '../art/emb.ts';
import * as S from '../art/shape.ts';
import { CREATURE_ART } from '../art/creatures/index.ts';
import { COATS, coatById, type Coat } from '../content/coats.ts';
import { dress } from '../art/coats.ts';
import { pocketIn } from '../art/portraits.ts';

const num = (n: number): string => n.toLocaleString('en-GB');
const purse = (m: Meta): string => `You have **${m.buttons.toLocaleString('en-GB')}** button${m.buttons === 1 ? '' : 's'}.`;

export const pinShop = async (app: App, m: Meta): Promise<void> => {
  let i: number | null = null;
  const list = PIN_DEFS.filter((p) => !p.gift || m.pins.includes(p.id));
  while (true) {
    // (Only when there is something left over to hold.)
    const room = COAT + m.held, more = m.pins.length > room ? HELD[m.held] : undefined;
    i = await choose(app, {
      at: i, title: 'His best pins, on loan', cls: 'wide linen', text: `Wear up to ${['three', 'four', 'five', 'six'][m.held] ?? room}${m.held ? ', tonight' : ''}. (Not the ones you lunge with. Those are your own.) ${purse(m)}`,
      options: [...list.map((p) => {
        const own = m.pins.includes(p.id), on = m.worn.includes(p.id);
        return {
          costs: !own, label: `${p.name}${on ? ' - *wearing*' : ''}`, note: `${own ? '' : `**${p.cost}** buttons. `}${p.text}`, disabled: !own && m.buttons < p.cost,
          icon: app.ui.icon(`pin.${p.id}`, (e) => { e.fabric(S.pts(-1.1, -4, 1.1, -4, 0.3, 17), { color: 0xe3e9f0, weave: Weave.Silk, puff: 1, lift: 1.2, gloss: 1, pitch: 0.6 }); e.bead(0, -9, 6.5, p.head); }),
        };
      }), ...(more ? [{ costs: true, label: 'Have one more of them held on, for tonight', note: `**${more.price.toLocaleString('en-GB')}** buttons. ${more.by}`, disabled: m.buttons < more.price, icon: app.ui.icon('pin.held', (e) => { for (const [k, c] of [0xc9a04a, 0x7fb0b8, 0x8a6bb0].entries()) e.bead((k - 1) * 10, k === 1 ? -4 : 1, 5, c); }) }] : []), { label: 'Done' }],
    });
    if (more && i === list.length) {
      m.buttons -= more.price;
      m.held++;
      app.audio.sfx('ui.buy');
      continue;
    }
    const p: PinDef | undefined = list[i];
    if (!p) return;
    if (!m.pins.includes(p.id)) {
      m.buttons -= p.cost;
      m.pins.push(p.id);
      app.audio.sfx('ui.buy');
      if (m.worn.length < room) m.worn.push(p.id);
    } else if (m.worn.includes(p.id)) m.worn = m.worn.filter((x) => x !== p.id);
    else {
      m.worn.push(p.id);
      if (m.worn.length > room) m.worn.shift();
    }
  }
};

/** Reel's bag of off-cuts. Looks and nothing else. */
const wardrobe = async (app: App, m: Meta): Promise<void> => {
  let i = Math.max(0, COATS.findIndex((c) => c.id === m.coat));
  while (true) {
    const list = COATS.filter((c) => (!c.gift || m.heard['reel.everybody'] !== undefined) && (!c.after || m.heard[c.after] !== undefined) && m.full >= (c.full ?? 0)), own = (c: Coat): boolean => !c.cost || m.coats.includes(c.id);
    i = await choose(app, {
      at: i, title: 'Over the coat', cls: 'wide linen', text: `It changes nothing but how you feel about it. ${purse(m)}`,
      options: [...list.map((c) => ({ costs: !own(c), label: `${c.name}${m.coat === c.id ? ' - *wearing*' : ''}`, note: `${own(c) ? '' : `**${c.cost}** buttons. `}${c.text}`, disabled: !own(c) && m.buttons < c.cost, icon: app.ui.icon(`coat.${c.id}`, pocketIn(c.id), 3, 'ic tall') })), { label: 'Done' }],
    });
    const c = list[i];
    if (!c) return;
    if (!own(c)) {
      m.buttons -= c.cost;
      m.coats.push(c.id);
      app.audio.sfx('ui.buy');
    }
    m.coat = app.coat = c.id;
    dress(app.r.atlas, c.id);
  }
};

/** What it has done so far, for whoever is choosing. */
const tag = (m: Meta, kind: 'needle' | 'thread', id: string): string => {
  // (With what is in the other hand first: that is one of the crosses on Inch's chart. Then with anything.)
  const both = kind === 'needle' ? `${id}/${m.thread}` : `${m.needle}/${id}`, n = (m.chart[both] ?? 0) - 1, left = (k: number): string => (k > 0 ? `, with ${k} left hanging` : '');
  const other = (kind === 'needle' ? THREADS : NEEDLES).find((q) => q.id === (kind === 'needle' ? m.thread : m.needle))?.name ?? '';
  if (n >= 0) return ` **All the way up with ${other}${left(n)}.**`;
  const any = upWith(m, kind, id);
  return any < 0 ? '' : ` **All the way up${left(any)}, but not yet with ${other}.**`;
};
export const needles = async (app: App, m: Meta): Promise<void> => {
  const coats = m.heard['reel.over'] !== undefined;
  while (true) {
    const t = await choose(app, {
      title: 'What are you taking?', text: `A needle decides the shape of the line. A thread decides what it does. ${purse(m)}`,
      options: [{ label: `Needle: ${NEEDLES.find((n) => n.id === m.needle)!.name}`, note: 'Change' }, { label: `Thread: ${THREADS.find((n) => n.id === m.thread)!.name}`, note: 'Change' },
        ...(coats ? [{ label: `Over the coat: ${m.coat ? coatById(m.coat)!.name : 'nothing'}`, note: 'Change' }] : []), { label: 'That will do' }],
    });
    if (coats && t === 2) {
      await wardrobe(app, m);
      continue;
    }
    if (t > 1) return;
    const list = t === 0 ? NEEDLES.map((n) => ({ id: n.id, name: n.name, text: n.text, how: n.how, cost: n.cost })) : THREADS.map((n, i) => ({ id: n.id, name: n.name, text: n.text, how: n.how, cost: n.cost }));
    const own = t === 0 ? m.needles : m.threads;
    const i = await choose(app, {
      at: list.findIndex((n) => n.id === (t === 0 ? m.needle : m.thread)), title: t === 0 ? 'Needles' : 'Threads', cls: 'wide linen', text: purse(m),
      options: [...list.map((n) => ({ costs: !own.includes(n.id), label: `${n.name}${(t === 0 ? m.needle : m.thread) === n.id ? ' - *in hand*' : ''}`, note: `${own.includes(n.id) ? '' : `**${n.cost}** buttons. `}${n.how} *${n.text}*${tag(m, t === 0 ? 'needle' : 'thread', n.id)}`, disabled: !own.includes(n.id) && m.buttons < n.cost })), { label: 'Back' }],
    });
    const n = list[i];
    if (!n) continue;
    if (!own.includes(n.id)) {
      m.buttons -= n.cost;
      own.push(n.id);
      app.audio.sfx('ui.buy');
    }
    if (t === 0) m.needle = n.id;
    else m.thread = n.id;
  }
};

const page = (app: App, title: string, tabs: [string, () => Node[]][]): Promise<void> => new Promise((done) => {
  const body = h('div', { class: 'scroll on body tall' }), bar = h('div', { class: 'tabs' });
  const show = (i: number): void => {
    bar.replaceChildren(...tabs.map(([n], j) => h('button', { class: `tab on ${i === j ? 'sel' : ''}`, onclick: () => show(j) }, n)));
    body.replaceChildren(...tabs[i]![1]());
    body.scrollTop = 0;
    keepFocus(bar, i);
  };
  show(0);
  const panel = h('div', { class: 'panel wide linen drop' }, h('h1', null, title), bar, h('div', { class: 'stitch' }), body, h('div', { class: 'foot' }, app.ui.button('Close', () => { close(); done(); })));
  const close = app.ui.push(h('div', { class: 'layer veil on center' }, panel), () => { close(); done(); });
});

const time = (s: number): string => `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)} h ` : ''}${Math.floor((s % 3600) / 60)} min`;

const far = (q: QuiltRecord): string => `${q.end === 'finished' ? 'all the way up' : `${q.seams} seam${q.seams === 1 ? '' : 's'}`}${q.loose ? `, ${q.loose} left hanging` : ''}`;

/** 'The Bodkin and Gold Thread, bound in Raw Edge. 38 min of it fighting, 4 stuffing lost.' Older quilts do not say. */
const madeWith = (q: QuiltRecord): string => {
  const n = NEEDLES.find((k) => k.id === q.needle)?.name, t = THREADS.find((k) => k.id === q.thread)?.name, b = and((q.strips ?? []).map((id) => bindingById(id)?.name ?? '').filter(Boolean));
  return `${n && t ? `**${n}** and **${t}**${b ? `, bound in ${b}` : ''}. ` : ''}${q.time ? `${Math.max(1, Math.round(q.time / 60))} min of it fighting, ${q.hurt ? `${q.hurt} stuffing lost` : 'and not a scrap of stuffing lost'}. ` : ''}`;
};
const and = (l: readonly string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
/** What was in the best pull of all. */
const handOf = (q: QuiltRecord): string => {
  if (!q.hand) return '';
  const by = q.hand.by.map((k) => PATTERNS[k as PatternId]?.name ?? PATCHES.get(k.slice(6))?.name ?? NEEDLES.find((n) => `needle.${n.id}` === k)?.name ?? THREADS.find((n) => `thread.${n.id}` === k)?.name ?? (k.startsWith('strip.') ? bindingById(k.slice(6))?.name : undefined) ?? PIN_DEFS.find((n) => `pin.${n.id}` === k)?.name ?? (k === 'letter.needle' ? 'her thread' : '')).filter(Boolean);
  return `: ${q.hand.n} thing${q.hand.n === 1 ? '' : 's'}${by.length ? `, ${and(by)}` : ''}`;
};

/** One quilt, held up to the light: the picture of it, and everything that was kept on it, bottom to top. */
const openQuilt = (app: App, q: QuiltRecord): void => {
  const quilt = turnable(app, q, 0.8);
  const cloths = FABRICS.map((f) => [f, q.squares.filter((s) => s.f === f && s.p).length] as const).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const kept = [...q.squares].sort((a, b) => a.r - b.r || a.c - b.c).map((s) => ({ id: s.m, line: memoryLine(s.m), p: s.p ? PATCHES.get(s.p)?.name : '' })).filter((s) => s.line);
  const panel = h('div', { class: 'panel wide linen drop' }, h('div', { class: 'row top quiltview' }, h('div', { class: 'pic' }, quilt.el),
    h('div', { class: 'grow col' }, h('h1', null, q.name), h('p', { class: 'small' }, `Night ${q.night}. ${q.squares.length} squares, ${far(q)}. ${madeWith(q)}Best pull **${q.best.toLocaleString('en-GB')}**${handOf(q)}. ${cloths.map(([f, n]) => `${FABRIC[f].name} ${n}`).join(', ')}.`.split('**').map((t, i) => (i % 2 ? h('b', null, t) : t))),
      h('div', { class: 'stitch' }), h('div', { class: 'scroll on body' }, ...kept.map((s) => h('div', { class: 'keptrow' }, MOTIFS[s.id] ? app.ui.icon(`motif.${s.id}`, MOTIFS[s.id]!, 0.9) : null, h('p', { class: 'mem' }, rich(s.line), s.p ? h('small', null, ` ${s.p}`) : null)))))),
    h('div', { class: 'row end' }, quilt.turn, app.ui.button('Fold it up', () => close())));
  const close = app.ui.push(h('div', { class: 'layer veil on center' }, panel), () => close());
};

export const records = (app: App, m: Meta): Promise<void> => page(app, 'Inch keeps count', [
  ['Figures', () => {
    const t = m.totals;
    const rows: [string, string][] = [['Nights', num(m.nights)], ['Full nights', num(m.full)], ['Squares mended', num(t.mended)], ['Best single pull', num(m.bestPull)], ['...sewn as', m.bestHand ? m.bestHand.split(',').map((p) => PATTERNS[p as keyof typeof PATTERNS]?.name).join(', ') : '-'], ['Pulls', num(t.pulls)], ['Things strung', num(t.beads)], ['Sewn in for good', num(t.sewn)], ['Stuffing lost', num(t.hurt)], ['Buttons found', num(t.buttons)], ['Time at work', time(t.time)], ['Times the cat was petted', num(m.petted)]];
    return rows.map(([a, b]) => h('div', { class: 'fig' }, h('span', null, a), h('b', null, b)));
  }],
  ['Pattern book', () => {
    // Six figures, each plain, matched and as a sampler: eighteen pages and one more.
    const cell = (id: ShapeId, set: '' | 'matched.' | 'sampler.'): HTMLElement => {
      const n = m.book[`${set}${id}`] ?? 0, p = PATTERNS[id];
      const c = app.ui.icon(`book.${n ? id : 'blank'}.${set}`, (e) => {
        e.fabric(S.rect(-24, -24, 48, 48, 4), { color: n ? (set === 'matched.' ? 0xe9d3a2 : set === 'sampler.' ? 0xcfe0dc : 0xf6ecd6) : 0xd9ccb2, weave: Weave.Linen, puff: 5, lift: 0.7, shadow: 0.6, pitch: 1.5 });
        e.run(S.rect(-19, -19, 38, 38, 3), n ? 0xb7986b : 0xc4b596, { w: 1.3, closed: true, len: 3.6, gap: 2.6 });
        if (n) figure(e, id, 0, 0, 12.5, 0xd2332e, 2.6);
      }, 2);
      const name = set === '' ? p.name : `${set === 'matched.' ? 'Matched' : 'Sampler'} ${p.name}`;
      return h('div', { class: `cell ${n ? '' : 'unseen'}` }, c, h('b', null, n ? name : '...'), h('small', null, n ? `Sewn ${n === 1 ? 'once' : `${n} times`}.` : set === '' ? p.how : ''));
    };
    const w = m.patterns['whipstitch'] ?? 0;
    return [...SHAPE_IDS.map((id) => h('div', { class: 'grid three' }, cell(id, ''), cell(id, 'matched.'), cell(id, 'sampler.'))), h('div', { class: `hand ${w ? '' : 'unseen'}` }, h('b', null, w ? 'WHIPSTITCH' : '?'), h('span', { class: 'mult' }, w ? String(w) : ''), h('p', null, w ? PATTERNS.whipstitch.how : 'Nobody has managed it yet.'))];
  }],
  ['Patches', () => {
    const bag = inBag(m, PATCHES);
    return FABRICS.flatMap((f) => {
    const list = [...PATCHES.values()].filter((p) => p.fabric === f);
    return [h('h2', { class: 'fabhead' }, FABRIC[f].name, h('small', null, ` ${list.filter((p) => m.patches.includes(p.id)).length} of ${list.length}`)), h('div', { class: 'grid' }, ...list.map((p) => {
      const seen = m.patches.includes(p.id);
      return h('div', { class: `cell ${seen ? '' : 'unseen'}` }, app.ui.icon(`patch.${p.id}.${f}`, (e) => { emblem(e, f, 1); patchIcon(p.id)?.(e, 0, 0, 0.62); }, 1.5), h('b', null, seen ? p.name : '...'), h('small', null, seen ? say(p.text) : bag.has(p.id) ? 'Not yet mended' : 'Not in the ragbag yet'));
    }))];
    });
  }],
  ['The Fray', () => {
    const todo: [HTMLElement, string][] = [], out: Node[] = [];
    for (const k of BAND_ORDER) {
      const list = BIOMES[k].enemies.filter((d) => d.name && d.cost < 99 && CREATURE_ART.has(d.id));
      if (!list.length) continue;
      out.push(h('h2', { class: 'fabhead' }, BIOMES[k].name, h('small', null, ` ${list.filter((d) => m.foes[d.id]).length} of ${list.length}`)));
      out.push(h('div', { class: 'grid two' }, ...list.map((d) => {
        const n = m.foes[d.id] ?? 0, pic = h('div', { class: 'pic' });
        todo.push([pic, d.id]);
        return h('div', { class: `cell beast ${n ? '' : 'unseen'}` }, pic, h('b', null, n ? d.name : '...'), h('small', null, n ? `${d.about ?? ''} ` : m.met.includes(d.id) ? 'Seen, but not seen off.' : 'Not met yet.', n ? h('i', null, `${n.toLocaleString('en-GB')} seen off.`) : null));
      })));
    }
    const said = [...BOSSES.values()].filter((b) => m.foes[b.id]).sort((a, b) => a.band - b.band);
    for (const b of said) {
      const n = m.foes[b.id]!, meant = MEANT[b.id], who = b.enemies.filter((d) => d.name && d.about && CREATURE_ART.has(d.id));
      out.push(h('h2', { class: 'fabhead' }, `“${b.saying}”`, h('small', null, ` ${n === 1 ? 'once' : n === 2 ? 'twice' : `${n.toLocaleString('en-GB')} times`}`)));
      if (m.done && meant) out.push(h('p', { class: 'meant' }, `“${meant.saying}”`));
      // The same words, every time. He has started underlining.
      for (const l of b.leans ?? []) {
        const k = m.foes[`${b.id}/${l.id}`] ?? 0;
        if (k) out.push(h('p', { class: 'meant lean' }, '“', rich(l.saying), '” ', h('small', null, `${l.about} ${k === 1 ? 'Once.' : k === 2 ? 'Twice.' : `${k} times.`}`)));
      }
      if (who.length) out.push(h('div', { class: 'grid two' }, ...who.map((d) => {
        const pic = h('div', { class: 'pic' });
        todo.push([pic, d.id]);
        return h('div', { class: 'cell beast' }, pic, h('b', null, d.name), h('small', null, d.about!));
      })));
    }
    // Drawn one at a time, so the book opens at once and fills in as you look at it.
    const next = (): void => {
      const q = todo.shift();
      if (!q) return;
      if (q[0].isConnected) {
        const c = Portraits.of(app.r).take(q[1]);
        if (c) {
          const mine = h('canvas', { class: 'ic', width: c.width, height: c.height });
          mine.getContext('2d')!.drawImage(c, 0, 0);
          q[0].append(mine);
        }
      } else if (todo.every(([e]) => !e.isConnected)) return;
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
    return out;
  }],
  [`Badges (${m.medals.length})`, () => [h('div', { class: 'grid two' }, ...BADGES.filter((b) => !b.hush || m.medals.includes(b.id)).map((b) => {
    const on = m.medals.includes(b.id);
    return h('div', { class: `cell beast merit ${on ? '' : 'unearned'}` }, h('div', { class: 'pic' }, app.ui.icon(`badge.${b.id}.${on}`, badge(b.id, on), 2)), h('b', null, b.name), h('small', null, b.text));
  }))]],
  ['The chart', () => {
    // A sampler: needles down the side, threads along the top, and one cross in the thread's own colour for every pair that has been all the way up.
    const last = m.gallery.find((q) => q.end === 'finished' && q.needle), n = Object.keys(m.chart).length;
    const own = (kind: 'needle' | 'thread', id: string): boolean => (kind === 'needle' ? m.needles : m.threads).includes(id);
    // What she has both of can be pressed, and is in her hands tonight: one need not walk over to Reel and remember which.
    const cells: HTMLElement[] = [], tonight = h('span', null), now = (): void => {
      for (const c of cells) c.classList.toggle('now', c.dataset['pair'] === `${m.needle}/${m.thread}`);
      tonight.replaceChildren(...rich(`In hand tonight: **${NEEDLES.find((q) => q.id === m.needle)?.name}** and **${THREADS.find((q) => q.id === m.thread)?.name}**.${m.needles.length * m.threads.length > 1 ? ' Press another square to change them.' : ''}`));
    };
    const out: HTMLElement[] = [h('p', { class: 'small lead' }, ...rich(n ? `One cross for every needle and thread that have gone **all the way up** together. The more was left hanging, the closer it is worked. ${n} of ${NEEDLES.length * THREADS.length}.` : 'One cross for every needle and thread that go **all the way up** together. There is nothing on it yet. He has sharpened a pencil.')),
      h('div', { class: 'chart', style: `--n:${THREADS.length}` }, h('span', null), ...THREADS.map((t) => h('small', { class: own('thread', t.id) ? '' : 'not' }, t.name)),
        ...NEEDLES.flatMap((q) => [h('small', { class: `side ${own('needle', q.id) ? '' : 'not'}` }, q.name), ...THREADS.map((t) => {
          const up = (m.chart[`${q.id}/${t.id}`] ?? 0) - 1, c = crossOf(app, t.id, up, 1.5);
          const cls = `sq ${last && last.needle === q.id && last.thread === t.id ? 'last' : ''}`, title = `${q.name}, ${t.name}: ${up < 0 ? 'not yet' : up ? `all the way up, with ${up} left hanging` : 'all the way up'}`, inside = [c, up > 0 ? h('b', null, String(up)) : null];
          if (!own('needle', q.id) || !own('thread', t.id)) return h('div', { class: cls, title }, ...inside);
          const b = h('button', { class: `${cls} on`, title, onclick: () => {
            m.needle = q.id;
            m.thread = t.id;
            app.audio.sfx('ui.ok', { bus: 'ui' });
            now();
          } }, ...inside);
          b.dataset['pair'] = `${q.id}/${t.id}`;
          cells.push(b);
          return b;
        })]))];
    out[0]!.append(' ', tonight);
    now();
    return out;
  }],
  ['Quilts', () => m.gallery.length ? [h('div', { class: 'quilts' }, ...m.gallery.map((q) => h('button', { class: 'cq on', onclick: () => openQuilt(app, q) }, sewnQuilt(app, q, 0.32), h('b', null, q.name), h('small', null, `Night ${q.night}. ${q.squares.length} squares, ${far(q)}. Best pull ${q.best.toLocaleString('en-GB')}.`))))] : [h('p', null, 'None yet.')]],
]);

/** One square of Inch's chart. `on`: how many were left hanging, or -1 for not yet. */
const cross = (color: number, on: number, half = false): Recipe => (e) => {
  e.fabric(S.rect(-20, -20, 40, 40, 2), { color: on >= 0 ? 0xf6ecd6 : 0xe3d6bb, weave: Weave.Linen, puff: 1.5, lift: 0.3, shadow: 0.25, pitch: 1.5 });
  if (on < 0) return void e.run(S.pts(-7, -7, 7, 7), 0xc9b999, { w: 1, len: 2.4, gap: 2.4 }), void e.run(S.pts(7, -7, -7, 7), 0xc9b999, { w: 1, len: 2.4, gap: 2.4 });
  // The more was left hanging, the closer it is worked.
  const k = 1 + Math.min(3, Math.ceil(on / 3)), d = 13 / k;
  // (All of them one way first and then all of them the other, as it is done.)
  for (let back = 0; back < (half ? 1 : 2); back++) for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
    const x = (i - (k - 1) / 2) * d * 2, y = (j - (k - 1) / 2) * d * 2, r = d * 0.86, w = 4.4 / Math.sqrt(k);
    if (back) e.line(x - r, y - r, x + r, y + r, color, { w, shadow: 0.5 });
    else e.line(x - r, y + r, x + r, y - r, color, { w, shadow: 0.4 });
  }
};
const crossOf = (app: App, thread: string, up: number, scale: number, half = false): HTMLCanvasElement => app.ui.icon(`chart.${up < 0 ? 'no' : thread}.${up < 0 ? 0 : Math.min(3, Math.ceil(up / 3))}${half ? '.half' : ''}`, cross(threadById(thread).color, up, half), scale);

/** What there is on the chart that was not there last night. `was`: how many were left hanging the last time that needle and that thread went up together, or -1. */
export interface Stitched { needle: string; thread: string; up: number; was: number }
/** For the morning: her cross, sewn on where she can see it, and what Mr. Unwin has found her. It can be a long way to go and ask. */
export const tidings = (app: App, m: Meta, c: Stitched | null, found: readonly number[]): HTMLElement[] => {
  const out: HTMLElement[] = [], n = Object.keys(m.chart).length, left = (k: number): string => (k > 0 ? `, with **${k}** left hanging` : '');
  if (c) out.push(h('div', { class: 'cross' }, h('div', { class: 'sew' }, crossOf(app, c.thread, c.was, 1.9), crossOf(app, c.thread, c.up, 1.9, true), crossOf(app, c.thread, c.up, 1.9)),
    h('div', { class: 'grow' }, h('b', null, c.was < 0 ? 'A new cross on Inch\'s chart' : 'One of Inch\'s crosses, worked closer'),
      h('small', null, ...rich(`**${NEEDLES.find((q) => q.id === c.needle)?.name ?? ''}** and **${threadById(c.thread).name}**, all the way up together${left(c.up)}.${c.was > 0 ? ` It was ${c.was} before.` : c.was === 0 ? ' There were none before.' : ''}`))),
    h('span', { class: 'of' }, `${n} of ${NEEDLES.length * THREADS.length}`)));
  if (found.length) out.push(h('div', { class: 'scraps' }, h('h2', { class: 'fabhead' }, `Mr. Unwin has found you ${found.length > 1 ? `${['', '', 'two', 'three'][found.length] ?? found.length} more` : 'another'}`, h('small', null, found.length > 1 ? ' loose threads, if you like' : ' loose thread, if you like')),
    h('div', { class: `grid ${found.length > 2 ? 'three' : 'two'}` }, ...found.map((k) => h('div', { class: 'cell' }, app.ui.icon(`loose.${k}`, hanging(k), 1.1), h('b', null, LOOSE[k - 1]!.name), h('small', null, ...rich(LOOSE[k - 1]!.text)))))));
  return out;
};

export const tin = (app: App, m: Meta): Promise<void> => page(app, 'The Button Tin', [
  [`Buttons (${m.tin.length} of ${BUTTON_LIST.length})`, () => m.tin.length ? BUTTON_LIST.filter((b) => m.tin.includes(b.id)).map((b) => h('div', { class: 'btnrow' }, app.ui.icon(`tin.${b.id}`, (e) => void e.button(0, 0, b.size * 1.15, b.color, b.holes, 0.5, 0xfff3d6)), h('div', { class: 'grow' }, h('b', null, b.off), h('p', null, rich(b.story))))) : [h('p', null, 'Every square you mend may have an odd button in it. Bring them home and they will talk.')]],
  [`Squares (${m.memories.length} of ${MEMORY_LIST.length})`, () => m.memories.length ? [h('div', { class: 'grid two' }, ...MEMORY_LIST.filter((x) => m.memories.includes(x.id)).map((x) => h('div', { class: 'cell beast' }, h('div', { class: 'pic' }, MOTIFS[x.id] ? app.ui.icon(`motif.${x.id}`, MOTIFS[x.id]!, 0.9) : null), h('p', { class: 'mem' }, rich(x.line)))))] : [h('p', null, 'Nothing mended yet.')]],
]);

/** A bit of hem, and how many there are hanging out of it. */
const hanging = (n: number): Recipe => (e) => {
  e.fabric(S.rect(-27, -21, 54, 15, 3), { color: 0xe9dcc0, weave: Weave.Linen, puff: 5, lift: 0.8, shadow: 0.8 });
  e.run(S.pts(-24, -10, 24, -10), 0xd2332e, { w: 1.7, len: 5, gap: 3.4 });
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : -21 + (42 * i) / (n - 1), k = (i * 7 + n * 3) % 5, l = 17 + k * 2.6, c = (i % 2 ? 1 : -1) * (3 + (k % 3));
    e.stem(S.curve(S.pts(x, -11, x + c, -4 + k, x - c * 0.7, 3 + k, x + c * 0.8, l - 7, x + c * 1.5, l - 9)), 0xd2332e, { w: 1.9, shadow: 0.7 });
  }
};

export const looseThreads = async (app: App, m: Meta): Promise<void> => {
  const on = (k: number): string => (m.looseThreads === k ? ' - *as you have it*' : '');
  const i = await choose(app, {
    at: m.looseThreads, title: 'Loose threads', cls: 'wide linen',
    text: `"If I leave one or two hanging," says Mr. Unwin, "the whole thing comes apart faster. I only mention it. Some people like that sort of thing." Each comes with all the ones before it, and makes buttons worth ${Math.round(LOOSE_PAY * 100)}% more.`,
    // Each of them comes with all the ones before it: so all of those light up as well.
    on: (i) => document.querySelectorAll('.choose .choice').forEach((e, k) => e.classList.toggle('with', k > 0 && k <= i && i <= m.maxLoose)),
    options: [{ label: `As it comes${on(0)}`, note: 'Nothing left hanging.', icon: app.ui.icon('loose.0', hanging(0)) }, ...LOOSE.slice(0, m.maxLoose).map((t, k) => ({ label: `${k + 1}. ${t.name}${on(k + 1)}`, note: t.text, icon: app.ui.icon(`loose.${k + 1}`, hanging(k + 1)) })),
      ...(m.maxLoose < LOOSE.length ? [{ label: '...', note: 'Finish a quilt with all of these, and he will find you another. Two, if there were two hours to spare. One more again if you came home nearly whole.', disabled: true }] : []), { label: 'Leave them as they are' }],
  });
  if (i <= m.maxLoose) m.looseThreads = i;
};

const PURR = [
  'She allows it.', 'Her whole side goes up and down like a hill with somebody asleep under it.', 'One eye opens, checks, closes.', 'It is like leaning on a warm sofa that has opinions.', 'She smells of dust and the airing cupboard.',
  'Somewhere inside, an engine starts.', 'There is a place behind the ear. It takes both hands.', 'She leans back. You are moved about a foot.', 'For a minute there is nothing at all that needs mending.', 'The purr goes through the floor of the box, and all the buttons hum.',
  'You come away covered in cat. Nobody mentions it.', 'She has decided you are hers. There was no meeting about it.', 'You had only meant to stop for a second.', 'One paw comes down on your foot, so that you will know where you are.', '"That will do," you say, and go on doing it.',
];
export const petCat = async (app: App, m: Meta): Promise<void> => {
  const s = app.scene;
  if (!(s instanceof BoxScene)) return;
  m.petted++;
  await s.pet(PURR[(m.petted - 1) % PURR.length]!);
};

const TIER = ['First steps', 'Plain sewing', 'Fancy work', 'By lamplight', 'For Dame Agnes only'];

/** Dame Agnes's trials: a still life, a few strokes, one pull. */
export const trials = async (app: App, m: Meta, play: (p: PullPuzzle, then: (solved: boolean, tries: number) => void) => void): Promise<void> => {
  const open = (p: PullPuzzle): boolean => p.tier === 0 || PUZZLES.filter((q) => q.tier === p.tier - 1 && m.trials[q.id] !== undefined).length >= 3;
  if (!PUZZLES.length) return;
  const done = PUZZLES.filter((p) => m.trials[p.id] !== undefined).length;
  const first = await choose(app, {
    title: 'Dame Agnes\'s trials', text: `One thread. One pull. Nothing moves until you do. (${done} of ${PUZZLES.length} done.)`,
    options: [...TIER.map((t, i) => ({ t, i, list: PUZZLES.filter((p) => p.tier === i) })).filter((g) => g.list.length).map((g) => ({
      label: g.t, note: g.list.some(open) ? `${g.list.filter((p) => m.trials[p.id] !== undefined).length} of ${g.list.length}` : 'Do three of the ones before.', disabled: !g.list.some(open),
    })), { label: 'Another time' }],
  });
  const tiers = [0, 1, 2, 3, 4].filter((i) => PUZZLES.some((p) => p.tier === i)), tier = tiers[first];
  if (tier === undefined) return;
  const list = PUZZLES.filter((p) => p.tier === tier);
  const i = await choose(app, {
    title: TIER[tier]!, cls: 'wide linen', text: '"Take your time. I have."',
    options: [...list.map((p) => ({ label: p.name, note: `${p.strokes} stroke${p.strokes === 1 ? '' : 's'}${m.trials[p.id] === undefined ? '' : m.trials[p.id] === 1 ? '. **Done at the first go.**' : `. Done, in ${m.trials[p.id]} goes.`}` })), { label: 'Back' }],
  });
  const p = list[i];
  if (!p) return trials(app, m, play);
  play(p, (ok, tries) => {
    if (ok && !(m.trials[p.id]! <= tries)) {
      if (m.trials[p.id] === undefined) m.buttons += 6 + tier * 4;
      m.trials[p.id] = tries;
    }
  });
};
