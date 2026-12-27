// The ragbag: which patches tonight's quilt can be cut from. The plain ones are always in it, and a couple of the
// finer ones; the rest turn up a few at a time, every morning, however the night went.
import type { Meta } from './meta.ts';
import { FABRICS, type PatchDef } from './types.ts';
import { Rng } from '../core/rng.ts';

/** Fine patches of each cloth that are there from the first evening. */
const EARLY = 2;

const always = (patches: Map<string, PatchDef>): Set<string> => {
  const out = new Set<string>();
  for (const f of FABRICS) {
    let n = 0;
    for (const p of patches.values()) if (p.fabric === f && (p.rarity === 'plain' || (p.rarity === 'fine' && n++ < EARLY))) out.add(p.id);
  }
  return out;
};

/** Everything that can appear in a quilt tonight. */
export const inBag = (m: Meta, patches: Map<string, PatchDef>): Set<string> => {
  const out = always(patches);
  for (const id of m.rag) out.add(id);
  return out;
};

/** What has been put in the bag since yesterday. Heirlooms only start turning up once she has been about a bit. */
export const newScraps = (m: Meta, patches: Map<string, PatchDef>, n: number): PatchDef[] => {
  const have = inBag(m, patches), rng = new Rng((m.seed ^ Math.imul(m.nights + 1, 0x9e3779b1)) >>> 0);
  const left = rng.shuffle([...patches.values()].filter((p) => !have.has(p.id)));
  const out: PatchDef[] = [];
  for (const p of left) {
    if (out.length >= n) break;
    if (p.rarity === 'heirloom' && (m.nights < 3 || out.some((q) => q.rarity === 'heirloom'))) continue;
    // Not two of the same cloth in one morning, if there is any choice.
    if (out.some((q) => q.fabric === p.fabric) && left.some((q) => !out.includes(q) && q !== p && q.rarity !== 'heirloom' && !out.some((z) => z.fabric === q.fabric))) continue;
    out.push(p);
  }
  m.rag.push(...out.map((p) => p.id));
  return out;
};

/** The first choice anybody ever makes: things that can be seen working, in words that need no explaining. */
export const FIRST_ROW = [
  'extra-thread', 'tacky', 'carpet-beater', 'apron', 'loose-button', 'rivets', 'slip', 'casting-on', 'eye-of-the-needle',
  'best-foot', 'take-a-bow', 'lining', 'cold-hands', 'static-cling', 'counting-sheep', 'drawstring', 'string-vest',
];
