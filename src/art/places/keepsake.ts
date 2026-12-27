// What it takes to stand a keepsake on the ground. The pictures themselves are finished (src/art/motifs/keepsakes_a.ts and _b.ts) and are not
// touched: they are taken apart along their own seams, so that a wheel can go round and a lid can come off. Everything that flies about once a
// choice has been made (stuffing, buttons, a paper pattern) is sewn here too.
import type { Atlas, Recipe } from '../../gfx/atlas.ts';
import { hashString } from '../../core/rng.ts';
import { Emb, STITCH_FLOATS } from '../emb.ts';
import { dollHead } from '../doll.ts';
import { MOTIFS } from '../motifs/index.ts';
import { CUTS } from './keepsake_parts.ts';
import { GROUND_RECIPES, GROUND_SCALE, type GroundArt } from './keepsake_grounds.ts';

/**
 * Numbers run through a picture in the order it was sewn: each stitch is one, and so is each piece of cloth. A part is some stretches of that.
 * (Where the seams are: run the recipe with an Emb that writes down which line of the source every stitch came from.)
 */
export type Cut = readonly (readonly [from: number, to: number])[];

/** Only some of a recipe, sewn exactly where it always was. */
export const cut = (src: Emb, keep: (k: number) => boolean): Recipe => (e) => {
  const F = STITCH_FLOATS;
  if (e.data.length < src.n * F) e.data = new Float32Array(src.n * F);
  let k = 0;
  for (const o of src.ops) {
    if (o.t === 'f') {
      if (keep(k++)) e.ops.push(o);
      continue;
    }
    const start = e.n;
    for (let i = o.start; i < o.start + o.count; i++) if (keep(k++)) e.data.set(src.data.subarray(i * F, (i + 1) * F), e.n++ * F);
    if (e.n > start) e.ops.push({ t: 's', start, count: e.n - start });
  }
};
const within = (c: Cut) => (k: number): boolean => c.some(([a, b]) => k >= a && k < b);

let last = '', kept = new Emb();
/** A whole picture. Sewn once however many parts are wanted of it. */
const whole = (id: string): Emb => {
  if (last !== id) {
    kept = new Emb(hashString(`motif/${id}`) & 0xffff);
    MOTIFS[id]?.(kept);
    last = id;
  }
  return kept;
};

/** Puts the parts of a keepsake in the atlas, sewn finely enough to be looked at `s` times life size. Whatever no part has claimed is 'rest'. */
export const defineParts = (a: Atlas, id: string, s: number): void => {
  const c = CUTS[id] ?? {}, all = Object.values(c).flat();
  for (const [n, r] of Object.entries(c)) a.define(`keep/${id}/${n}`, (e) => cut(whole(id), within(r))(e), s);
  a.define(`keep/${id}/rest`, (e) => cut(whole(id), (k) => !within(all)(k))(e), s);
};

// ------------------------------------------------------------------------------------------------ her face

/** The front of her head in four layers, so that it can turn a little: she has only the one face, but she can point it at things. */
const FACE = 0x9a3b34;
const head = (): Emb => {
  const e = new Emb(hashString('dollL/head') & 0xffff);
  dollHead(e);
  return e;
};
const layer = (want: 0 | 1 | 2 | 3): Recipe => (e) => {
  const h = head();
  // Hair behind, then the face and her cheeks, then buttons and a mouth, then the fringe.
  let k = 0, face = 0, eyes = 0, fringe = 0;
  for (const o of h.ops) {
    if (o.t === 'f') face = k++;
    else for (let i = o.start; i < o.start + o.count; i++, k++) {
      const d = h.data, j = i * STITCH_FLOATS;
      if (!eyes && d[j + 5] === 2) eyes = k;
      if (d[j + 8] === FACE) fringe = k + 1;
    }
  }
  const at = [0, face, eyes, fringe, k];
  cut(h, (n) => n >= at[want]! && n < at[want + 1]!)(e);
};

export const KEEPSAKE_RECIPES: Record<string, Recipe> = {
  'her/hair': layer(0), 'her/face': layer(1), 'her/eyes': layer(2), 'her/fringe': layer(3),
};

/** Everything one keepsake needs: its own parts at `s` times life size, the ground it stands on, and her face. */
export const defineKeepsake = (a: Atlas, id: string, s: number, g: GroundArt): void => {
  // Not quite as fine as it will be drawn: the cloth is soft, and there is only so much room on the table.
  defineParts(a, id, Math.max(1, s * 0.86));
  for (const [n, r] of Object.entries(KEEPSAKE_RECIPES)) a.define(n, r, n.startsWith('her/') ? 3.2 : 1.4);
  for (const [n, r] of Object.entries(GROUND_RECIPES)) a.define(n, r, GROUND_SCALE[n] ?? 1);
  for (const [n, r] of Object.entries(g.recipes)) a.define(n, r, g.coarse?.[n] ?? 0.8);
};
