// What each neighbour does for you once they have finished talking.
import type { App } from './app.ts';
import type { Meta } from '../run/meta.ts';
import { h, rich } from '../ui/kit.ts';
import { choose, notice } from './overlays.ts';
import { NEEDLES } from '../content/needles.ts';
import { THREADS } from '../content/threads.ts';
import { PIN_DEFS } from '../content/pins.ts';
import { BUTTON_LIST, MEMORY_LIST } from '../content/words.ts';
import { PATTERNS, PATTERN_IDS } from '../sim/patterns.ts';
import { ENEMIES, PATCHES } from '../content/index.ts';
import { FABRIC } from '../art/fabrics.ts';
import { FABRICS } from '../run/types.ts';
import { patchIcon } from '../art/icons.ts';
import { emblem } from '../art/emblems.ts';
import { Weave } from '../art/emb.ts';
import * as S from '../art/shape.ts';
import { CREATURE_ART } from '../art/creatures/index.ts';

const purse = (m: Meta): string => `You have **${m.buttons}** buttons.`;

export const pinShop = async (app: App, m: Meta): Promise<void> => {
  while (true) {
    const i = await choose(app, {
      title: 'Pins, on loan', cls: 'wide linen', text: `Wear up to three. ${purse(m)}`,
      options: [...PIN_DEFS.map((p) => {
        const own = m.pins.includes(p.id), on = m.worn.includes(p.id);
        return {
          label: `${p.name}${on ? ' - *wearing*' : ''}`, note: `${own ? '' : `**${p.cost}** buttons. `}${p.text}`, disabled: !own && m.buttons < p.cost,
          icon: app.ui.icon(`pin.${p.id}`, (e) => { e.fabric(S.pts(-1.1, -4, 1.1, -4, 0.3, 17), { color: 0xe3e9f0, weave: Weave.Silk, puff: 1, lift: 1.2, gloss: 1, pitch: 0.6 }); e.bead(0, -9, 6.5, p.head); }),
        };
      }), { label: 'Done' }],
    });
    const p = PIN_DEFS[i];
    if (!p) return;
    if (!m.pins.includes(p.id)) {
      m.buttons -= p.cost;
      m.pins.push(p.id);
      app.audio.sfx('ui.buy');
      if (m.worn.length < 3) m.worn.push(p.id);
    } else if (m.worn.includes(p.id)) m.worn = m.worn.filter((x) => x !== p.id);
    else {
      m.worn.push(p.id);
      if (m.worn.length > 3) m.worn.shift();
    }
  }
};

export const needles = async (app: App, m: Meta): Promise<void> => {
  while (true) {
    const t = await choose(app, {
      title: 'What are you taking?', text: `A needle decides the shape of the line. A thread decides what it does. ${purse(m)}`,
      options: [{ label: `Needle: ${NEEDLES.find((n) => n.id === m.needle)!.name}`, note: 'Change' }, { label: `Thread: ${THREADS.find((n) => n.id === m.thread)!.name}`, note: 'Change' }, { label: 'That will do' }],
    });
    if (t === 2) return;
    const list = t === 0 ? NEEDLES.map((n) => ({ id: n.id, name: n.name, text: n.text, how: n.how, cost: n.cost })) : THREADS.map((n, i) => ({ id: n.id, name: n.name, text: n.text, how: n.how, cost: i === 0 ? 0 : 40 + i * 25 }));
    const own = t === 0 ? m.needles : m.threads;
    const i = await choose(app, {
      title: t === 0 ? 'Needles' : 'Threads', cls: 'wide linen', text: purse(m),
      options: [...list.map((n) => ({ label: `${n.name}${(t === 0 ? m.needle : m.thread) === n.id ? ' - *in hand*' : ''}`, note: `${own.includes(n.id) ? '' : `**${n.cost}** buttons. `}${n.how} *${n.text}*`, disabled: !own.includes(n.id) && m.buttons < n.cost })), { label: 'Back' }],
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
  };
  show(0);
  const panel = h('div', { class: 'panel wide linen drop' }, h('h1', null, title), bar, h('div', { class: 'stitch' }), body, h('div', { class: 'foot' }, app.ui.button('Close', () => { close(); done(); })));
  const close = app.ui.push(h('div', { class: 'layer veil on center' }, panel), () => { close(); done(); });
});

const time = (s: number): string => `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)} h ` : ''}${Math.floor((s % 3600) / 60)} min`;

export const records = (app: App, m: Meta): Promise<void> => page(app, 'Inch keeps count', [
  ['Figures', () => {
    const t = m.totals;
    const rows: [string, string][] = [['Nights', String(m.nights)], ['Full nights', String(m.full)], ['Squares mended', String(t.mended)], ['Best single pull', m.bestPull.toLocaleString()], ['...sewn as', m.bestHand ? m.bestHand.split(',').map((p) => PATTERNS[p as keyof typeof PATTERNS]?.name).join(', ') : '-'], ['Pulls', String(t.pulls)], ['Things strung', String(t.beads)], ['Sewn in for good', String(t.sewn)], ['Stuffing lost', String(t.hurt)], ['Buttons found', String(t.buttons)], ['Time at work', time(t.time)], ['Times the cat was petted', String(m.petted)]];
    return rows.map(([a, b]) => h('div', { class: 'fig' }, h('span', null, a), h('b', null, b)));
  }],
  ['Patterns', () => PATTERN_IDS.map((id) => {
    const p = PATTERNS[id], n = m.patterns[id] ?? 0;
    return h('div', { class: `hand ${n ? '' : 'unseen'}` }, h('b', null, n || id !== 'whipstitch' ? p.name : '?'), h('span', { class: 'mult' }, n ? `${n}` : ''), h('p', null, n || id !== 'whipstitch' ? `${p.how} ` : 'Nobody has managed it yet.', n ? h('em', null, p.does) : null));
  })],
  ['Patches', () => FABRICS.flatMap((f) => {
    const list = [...PATCHES.values()].filter((p) => p.fabric === f);
    return [h('h2', { class: 'fabhead' }, FABRIC[f].name, h('small', null, ` ${list.filter((p) => m.patches.includes(p.id)).length} of ${list.length}`)), h('div', { class: 'grid' }, ...list.map((p) => {
      const seen = m.patches.includes(p.id);
      return h('div', { class: `cell ${seen ? '' : 'unseen'}` }, app.ui.icon(`patch.${p.id}`, (e) => { emblem(e, f, 1); patchIcon(p.id)?.(e, 0, 0, 0.62); }, 1.5), h('b', null, seen ? p.name : '...'), h('small', null, seen ? p.text : 'Not yet mended'));
    }))];
  })],
  ['The Fray', () => [...ENEMIES.values()].map((d) => {
    const n = m.foes[d.id] ?? 0, art = CREATURE_ART.get(d.id);
    void art;
    return h('div', { class: `fig ${n ? '' : 'unseen'}` }, h('span', null, n ? d.name : '...'), h('b', null, n ? String(n) : ''));
  })],
  ['Quilts', () => m.gallery.length ? m.gallery.map((q) => h('div', { class: 'fig' }, h('span', null, q.name, h('small', null, ` Night ${q.night}. ${q.squares.length} squares, ${q.end === 'finished' ? 'all the way up' : `${q.seams} seam${q.seams === 1 ? '' : 's'}`}.`)), h('b', null, q.best.toLocaleString()))) : [h('p', null, 'None yet.')]],
]);

export const tin = (app: App, m: Meta): Promise<void> => page(app, 'The Button Tin', [
  [`Buttons (${m.tin.length} of ${BUTTON_LIST.length})`, () => m.tin.length ? BUTTON_LIST.filter((b) => m.tin.includes(b.id)).map((b) => h('div', { class: 'btnrow' }, app.ui.icon(`tin.${b.id}`, (e) => void e.button(0, 0, b.size * 1.15, b.color, b.holes, 0.5, 0xfff3d6)), h('div', { class: 'grow' }, h('b', null, b.off), h('p', null, rich(b.story))))) : [h('p', null, 'Every square you mend may have an odd button in it. Bring them home and they will talk.')]],
  [`Squares (${m.memories.length} of ${MEMORY_LIST.length})`, () => m.memories.length ? MEMORY_LIST.filter((x) => m.memories.includes(x.id)).map((x) => h('p', { class: 'mem' }, rich(x.line))) : [h('p', null, 'Nothing mended yet.')]],
]);

export const looseThreads = async (app: App, m: Meta): Promise<void> => {
  const names = ['As it comes', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'All ten'];
  const i = await choose(app, {
    title: 'Loose threads', text: '"If I leave one or two hanging," says Mr. Unwin, "the whole thing comes apart faster. I only mention it. Some people like that sort of thing."',
    options: [...names.slice(0, m.maxLoose + 1).map((n, k) => ({ label: `${n}${m.looseThreads === k ? ' - *as you have it*' : ''}`, note: k === 0 ? undefined : `The Fray is ${k * 5}% tougher${k >= 3 ? ', and there is more of it' : ''}${k >= 6 ? '; two squares rot at a time' : ''}.` })), { label: 'Never mind' }],
  });
  if (i <= m.maxLoose) m.looseThreads = i;
};

export const petCat = async (app: App, m: Meta): Promise<void> => {
  m.petted++;
  app.audio.loop('purr', true, 0.9);
  const lines = ['She allows it.', 'Her whole side goes up and down like a hill with somebody asleep under it.', 'One eye opens, checks, closes.', 'You lean on her for a while. It is like leaning on a warm sofa that has opinions.', 'She smells of dust and the airing cupboard.', 'Somewhere inside, an engine starts.'];
  await notice(app, '', lines[(m.petted - 1) % lines.length]!, 'Enough', 'felt');
  app.audio.loop('purr', false);
};
