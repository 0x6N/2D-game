// Everything she is carrying tonight, readable in the middle of a fight: the quilt so far as a list, and her pockets.
import { letterOf } from '../content/letters.ts';
import type { Emb } from '../art/emb.ts';
import type { App } from './app.ts';
import type { Fabric, PatchDef, RunState } from '../run/types.ts';
import { FABRICS } from '../run/types.ts';
import { h, rich } from '../ui/kit.ts';
import { PATCHES } from '../content/index.ts';
import { idx, linkOf } from '../run/quilt.ts';
import { isHeirloom } from '../run/build.ts';
import { FABRIC } from '../art/fabrics.ts';
import { emblem } from '../art/emblems.ts';
import { patchIcon } from '../art/icons.ts';
import { NEEDLES } from '../content/needles.ts';
import { threadById } from '../content/threads.ts';
import { PIN_DEFS } from '../content/pins.ts';
import { bindingById } from '../content/bindings.ts';
import { LOOSE } from '../run/loose.ts';
import { say } from '../run/say.ts';
import { notionById } from '../content/notions.ts';
import { PATTERNS, type PatternId } from '../sim/patterns.ts';
import { type Part, type Sum, times } from '../sim/sum.ts';

/** A patch as it looks sewn on: its picture on a square of its cloth. */
export const patchFace = (e: Emb, id: string, f: Fabric, s = 1): void => {
  emblem(e, f, s);
  patchIcon(id)?.(e, 0, 0, 0.62 * s);
};
export const patchThumb = (app: App, id: string, f: Fabric): HTMLElement => app.ui.icon(`patch.${id}.${f}`, (e) => patchFace(e, id, f), 1.5);

/** How far a patch that grows has got, if it is one and it has. */
export const sofar = (run: RunState, q: RunState['squares'][number], d: PatchDef, matched: boolean): string =>
  (q.state === 'mended' && d.sofar?.(run.mem[idx(q.c, q.r)] ?? {}, { matched, lv: q.level, mended: run.squares.filter((s) => s.state === 'mended').length })) || '';

/** How much of a pull has been this one's doing tonight, as anybody would say it. Nothing, until there is something to go on. */
export const doing = (run: RunState, id: string): string => {
  const d = run.stats.did?.[id], k = d && d[1] >= 4 ? d[0] / d[1] : 0;
  const of = ([[0.45, 'Half'], [0.3, 'A third'], [0.225, 'A quarter'], [0.175, 'A fifth'], [0.11, 'An eighth'], [0.07, 'A tenth'], [0.035, 'A twentieth']] as const).find(([n]) => k >= n);
  return of ? `${of[1]} of every pull.` : '';
};

/** The patches at work, gathered by cloth. */
export const patchList = (app: App, run: RunState): Node[] => {
  const wild = isHeirloom(PATCHES), out: Node[] = [];
  for (const f of FABRICS) {
    const mine = run.squares.filter((q) => q.state === 'mended' && q.patch && q.fabric === f);
    if (!mine.length) continue;
    out.push(h('h2', { class: 'fabhead' }, FABRIC[f].name, h('small', null, ` for ${FABRIC[f].about}`)));
    out.push(h('div', { class: 'grid two' }, ...mine.map((q) => {
      const d = PATCHES.get(q.patch!), l = linkOf(run, q, wild);
      if (!d) return null;
      const far = [sofar(run, q, d, l.matched), doing(run, d.id)].filter(Boolean).join(' ');
      return h('div', { class: 'cell' }, patchThumb(app, d.id, f), h('b', null, d.name, q.level > 1 ? h('span', { class: 'red' }, ' ×2') : null, l.nine ? h('span', { class: 'gold' }, ' twice over') : null),
        h('small', null, ...rich(say(d.text, q.level)), h('br', null), h('span', { class: `match ${l.matched ? 'yes' : ''}` }, h('b', null, 'Beside its own cloth: '), ...rich(say(d.matched, q.level))), ...(far ? [h('br', null), h('span', { class: 'far' }, 'So far tonight: ', ...rich(far))] : [])));
    })));
  }
  const folded = run.folded ?? [];
  if (folded.length) {
    const n = new Map<string, number>();
    for (const q of folded) n.set(q.patch, (n.get(q.patch) ?? 0) + 1);
    out.push(h('h2', { class: 'fabhead' }, 'Folded underneath', h('small', null, ' and still working')), h('div', { class: 'grid two' }, ...[...n].map(([id, k]) => {
      const d = PATCHES.get(id);
      return d ? h('div', { class: 'cell' }, patchThumb(app, id, d.fabric), h('b', null, d.name, h('span', { class: 'red' }, ` ×2${k > 1 ? `, ${k} times over` : ''}`)), h('small', null, ...rich(say(d.text, 2)))) : null;
    })));
  }
  return out.length ? out : [h('p', null, 'Nothing yet. Every square you mend lends you its patch until morning.')];
};

/** Whose doing a line of the sum was: in words, and with a picture where there is one. */
const whose = (app: App, run: RunState, by: string, s: Sum): Node[] => {
  if (by === 'things') return [t(s.n === 1 ? 'One thing' : `${s.n} things`)];
  if (by === 'many') return [t(`${s.n} on one thread`)];
  if (by in PATTERNS) return [t(PATTERNS[by as PatternId].name)];
  const [kind, id = ''] = by.split('.');
  if (kind === 'patch') {
    const d = PATCHES.get(id), f = run.squares.find((q) => q.patch === id)?.fabric ?? d?.fabric;
    return d ? [...(f ? [patchThumb(app, id, f)] : []), t(d.name)] : [];
  }
  return [t(kind === 'needle' ? NEEDLES.find((n) => n.id === id)?.name ?? 'The needle' : kind === 'thread' ? threadById(id).name : kind === 'strip' ? bindingById(id)?.name ?? 'The binding' : kind === 'letter' ? 'Her thread' : kind === 'pin' ? PIN_DEFS.find((q) => q.id === id)?.name ?? 'A pin' : kind === 'notion' ? notionById(id)?.name ?? 'A notion' : kind === 'help' ? 'A gentler night' : 'This square')];
};
const t = (s: string): Text => document.createTextNode(s);
/** A pull, written out: what was on the thread, everything that was added to it, and what it came to. */
const sumList = (app: App, run: RunState, title: string, s: Sum): HTMLElement => {
  const line = (by: Node[], n: string, plain = false): HTMLElement => h('div', { class: 'hand' }, h('b', null, ...by), h('span', { class: `mult ${plain ? 'plain' : ''}` }, n)), rows: HTMLElement[] = [];
  // First what the things are worth, then what that is multiplied by, and then whatever goes on top of it all; the most telling first.
  const by = (f: (p: Part) => number): Part[] => s.parts.filter((p) => Math.abs(f(p)) >= 0.05).sort((a, b) => Number(b.by === 'things' || b.by === 'many') - Number(a.by === 'things' || a.by === 'many') || f(b) - f(a));
  for (const p of by((q) => q.chips)) rows.push(line(whose(app, run, p.by, s), `${p.by === 'things' ? '' : p.chips > 0 ? '+' : '−'}${Math.round(Math.abs(p.chips))}`, true));
  for (const p of by((q) => q.mult)) rows.push(line(whose(app, run, p.by, s), `${p.mult > 0 ? '+' : '−'}${times(Math.abs(p.mult))}`));
  for (const p of by((q) => q.times - 1)) rows.push(line(whose(app, run, p.by, s), `×${p.times.toFixed(2).replace(/0$/, '').replace(/\.0?$/, '')}`));
  const e = s.tear, why = e?.held ? 'held' : e ? [e.laced ? `laced through ${e.laced} of ${e.of}` : '', e.whip ? 'whipstitched' : '', e.swatch ? 'and just what it asked for' : '', e.wanted ? `and only ${e.wanted.felt < 0.4 ? 'a third' : 'half'} of it, because it wanted a ${PATTERNS[e.wanted.figure as PatternId]?.name ?? 'different figure'}` : ''].filter(Boolean).join(', ') : '';
  return h('div', null, h('h2', null, title), ...rows, h('div', { class: 'hand all' }, h('b', null, `${Math.round(s.chips)} × ${times(s.mult)}`), h('span', { class: 'mult' }, s.total.toLocaleString('en-GB')), ...(e && why ? [h('p', null, e.held ? 'The tear felt none of it: somebody knotted was holding it open.' : `The tear felt ${e.felt.toLocaleString('en-GB')}: ${why}.`)] : [])));
};
export const sums = (app: App, run: RunState): Node[] => {
  const { bestSum: a, lastSum: b } = run.stats;
  if (!a && !b) return [h('p', null, 'Nothing pulled yet tonight. When there is, this is where it is added up.')];
  return [h('p', { class: 'small lead' }, ...rich('What is on the thread, added up, times your **multiplier**, which begins at 1.')), h('div', { class: 'sums' }, ...(b ? [sumList(app, run, 'The last pull', b)] : []), ...(a && a !== b && a.total !== b?.total ? [sumList(app, run, 'The best tonight', a)] : []))];
};

/** Needle, thread, pins, bindings, notions, slips. */
export const pockets = (run: RunState, notionKey = '[[Q]]'): Node[] => {
  const row = (kind: string, name: string, text: string): HTMLElement => h('div', { class: 'hand' }, h('b', null, name), h('span', { class: 'mult' }, kind), h('p', null, ...rich(text)));
  const out: HTMLElement[] = [], nd = NEEDLES.find((n) => n.id === run.needle), th = threadById(run.thread);
  if (nd) out.push(row('needle', nd.name, nd.how));
  out.push(row('thread', th.name, th.how));
  for (const b of run.bindings) {
    const d = bindingById(b);
    if (d) out.push(row('binding', d.name, d.text));
  }
  for (const p of run.pins) {
    const d = PIN_DEFS.find((q) => q.id === p);
    if (d) out.push(row('worn', d.name, d.text));
  }
  for (const n of run.notions) {
    const d = notionById(n);
    if (d) out.push(row('notion', d.name, `${d.text} *One go, in any square:* ${notionKey}`));
  }
  for (const [id, lv] of Object.entries(run.slips)) if (lv) out.push(row('slip', PATTERNS[id as PatternId].name, `Worth ${lv * 50}% more, tonight.`));
  const l = letterOf(run);
  if (l?.name) out.push(row('hers', l.name, l.about ?? ''));
  if (run.looseThreads) out.push(row(run.looseThreads === 1 ? 'left hanging' : `${run.looseThreads} left hanging`, LOOSE[run.looseThreads - 1]!.name, LOOSE.slice(0, run.looseThreads).map((t) => t.text).join(' ')));
  return out;
};
