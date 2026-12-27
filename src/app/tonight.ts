// Everything she is carrying tonight, readable in the middle of a fight: the quilt so far as a list, and her pockets.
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

/** A patch as it looks sewn on: its picture on a square of its cloth. */
export const patchFace = (e: Emb, id: string, f: Fabric, s = 1): void => {
  emblem(e, f, s);
  patchIcon(id)?.(e, 0, 0, 0.62 * s);
};
export const patchThumb = (app: App, id: string, f: Fabric): HTMLElement => app.ui.icon(`patch.${id}.${f}`, (e) => patchFace(e, id, f), 1.5);

/** How far a patch that grows has got, if it is one and it has. */
export const sofar = (run: RunState, q: RunState['squares'][number], d: PatchDef, matched: boolean): string =>
  (q.state === 'mended' && d.sofar?.(run.mem[idx(q.c, q.r)] ?? {}, { matched, lv: q.level, mended: run.squares.filter((s) => s.state === 'mended').length })) || '';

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
      const far = sofar(run, q, d, l.matched);
      return h('div', { class: 'cell' }, patchThumb(app, d.id, f), h('b', null, d.name, q.level > 1 ? h('span', { class: 'red' }, ' ×2') : null, l.nine ? h('span', { class: 'gold' }, ' twice over') : null),
        h('small', null, ...rich(say(d.text, q.level)), h('br', null), h('span', { class: `match ${l.matched ? 'yes' : ''}` }, h('b', null, 'Beside its own cloth: '), ...rich(say(d.matched, q.level))), ...(far ? [h('br', null), h('span', { class: 'far' }, 'So far tonight: ', ...rich(far))] : [])));
    })));
  }
  const folded = run.folded ?? [];
  if (folded.length) {
    const n = new Map<string, number>();
    for (const q of folded) n.set(q.patch, (n.get(q.patch) ?? 0) + 1);
    out.push(h('h2', { class: 'fabhead' }, 'Folded underneath', h('small', null, ' still working')), h('p', { class: 'small' }, [...n].map(([id, k]) => `${PATCHES.get(id)?.name ?? id}${k > 1 ? ` ×${k}` : ''}`).join(', ')));
  }
  return out.length ? out : [h('p', null, 'Nothing yet. Every square you mend lends you its patch until morning.')];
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
    if (d) out.push(row('notion', d.name, `${d.text} *(One go. ${notionKey} in any square.)*`));
  }
  for (const [id, lv] of Object.entries(run.slips)) if (lv) out.push(row('slip', PATTERNS[id as PatternId].name, `Worth ${lv * 50}% more, tonight.`));
  if (run.looseThreads) out.push(row(run.looseThreads === 1 ? 'left hanging' : `${run.looseThreads} left hanging`, LOOSE[run.looseThreads - 1]!.name, LOOSE.slice(0, run.looseThreads).map((t) => t.text).join(' ')));
  return out;
};
