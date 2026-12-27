// Merit badges, as awarded to small persons who can light a fire, tie a reef knot or keep a rabbit alive.
// Each is a fact about what has been done, checked against the box's memory and the night in hand.
import { type Meta, upWith } from './meta.ts';
import { NEEDLES } from '../content/needles.ts';
import { THREADS } from '../content/threads.ts';
import type { RunState } from './types.ts';
import { linkOf } from './quilt.ts';
import { SHAPE_IDS } from '../sim/patterns.ts';

export interface Badge {
  id: string;
  name: string;
  /** What it was for. Dry, short, and enough to go on for somebody who has not got it yet. */
  text: string;
  /** Kept quiet about until it has been earned. */
  hush?: boolean;
  got: (m: Meta, r: RunState | null) => boolean;
}

const feat = (r: RunState | null, k: string): number => r?.feats?.[k] ?? 0;
const pages = (m: Meta, set: string): boolean => SHAPE_IDS.every((s) => (m.book[`${set}${s}`] ?? 0) > 0);
const finished = (r: RunState | null): r is RunState => r !== null && r.over === 'finished' && r.mode === 'night';

/** Sizes are filled in by the content (how many buttons, squares and trials there are to find). */
export const COUNTS = { buttons: 84, memories: 120, trials: 45, talks: 120 };

export const BADGES: Badge[] = [
  { id: 'first', name: 'Plain Sewing', text: 'Mend a square.', got: (m, r) => m.totals.mended + (r?.stats.mended ?? 0) > 0 },
  { id: 'seam', name: 'Because You Said So', text: 'Cross a seam.', got: (m, r) => m.best > 0 || (r?.seams ?? 0) > 0 },
  { id: 'top', name: 'Morning Person', text: 'Reach the top of the quilt before it gets light.', got: (m, r) => m.full > 0 || finished(r) },
  { id: 'star', name: 'Five Points', text: 'Sew a Star.', got: (m) => (m.book['star'] ?? 0) + (m.book['matched.star'] ?? 0) + (m.book['sampler.star'] ?? 0) > 0 },
  { id: 'alphabet', name: 'The Whole Alphabet', text: 'Sew every figure there is, at one time or another.', got: (m) => SHAPE_IDS.every((s) => (m.book[s] ?? 0) + (m.book[`matched.${s}`] ?? 0) + (m.book[`sampler.${s}`] ?? 0) > 0) },
  { id: 'book', name: 'Fair Copy', text: 'Fill the pattern book: every figure plain, matched and as a sampler.', got: (m) => pages(m, '') && pages(m, 'matched.') && pages(m, 'sampler.') },
  { id: 'whip', name: 'The Name on the Box', text: 'WHIPSTITCH ten tears.', got: (m, r) => (m.patterns['whipstitch'] ?? 0) + (r?.stats.patterns['whipstitch'] ?? 0) >= 10 },
  { id: 'long', name: 'Not Another Word', text: 'Have twenty things on one thread.', got: (_m, r) => feat(r, 'thread') >= 20 },
  { id: 'big', name: 'Heavy Duty', text: 'One pull worth ten thousand.', got: (m, r) => Math.max(m.bestPull, r?.stats.best ?? 0) >= 10000 },
  { id: 'huge', name: 'Industrial', text: 'One pull worth a hundred thousand.', got: (m, r) => Math.max(m.bestPull, r?.stats.best ?? 0) >= 100000 },
  { id: 'back', name: 'Going Back for It', text: 'Drop a good thread, go back for it, and shut a tear with it.', got: (_m, r) => feat(r, 'back') >= 6 },
  { id: 'clean', name: 'Clean Sheets', text: 'Cross a seam without having lost a bit of stuffing since the last.', got: (_m, r) => feat(r, 'cleanBand') > 0 },
  { id: 'deaf', name: 'Selective Hearing', text: 'Unpick what holds a seam without being touched.', got: (_m, r) => feat(r, 'cleanBoss') > 0 },
  { id: 'nine', name: 'Nine-Patch', text: 'Mend a square all the way round.', got: (_m, r) => feat(r, 'nine') > 0 },
  { id: 'bolt', name: 'Off One Bolt', text: 'Finish a night wearing eight patches of the same cloth.', got: (_m, r) => finished(r) && r.cloths.some((f) => r.squares.filter((q) => q.state === 'mended' && q.patch && q.fabric === f).length >= 8) },
  { id: 'light', name: 'Travelling Light', text: 'Finish a night without a single pin.', got: (_m, r) => finished(r) && r.pins.length === 0 },
  { id: 'early', name: 'Bed by Two', text: 'Finish a night with four hours to spare.', got: (_m, r) => finished(r) && r.clock <= 360 },
  { id: 'late', name: 'Ten to Six', text: 'Finish a night with under half an hour to spare.', got: (_m, r) => finished(r) && r.clock > 570 },
  { id: 'loose', name: 'Loose Living', text: 'Finish a night with five threads left hanging.', got: (_m, r) => finished(r) && r.looseThreads >= 5 },
  { id: 'frayed', name: 'Holding On', text: 'Finish a night with all ten.', got: (_m, r) => finished(r) && r.looseThreads >= 10 },
  { id: 'each', name: 'One of Each', text: 'Finish a night with every needle there is.', got: (m) => NEEDLES.every((n) => upWith(m, 'needle', n.id) >= 0) },
  { id: 'colours', name: 'Every Colour', text: 'Finish a night with every thread there is.', got: (m) => THREADS.every((n) => upWith(m, 'thread', n.id) >= 0) },
  { id: 'trials', name: 'For Dame Agnes', text: 'Do every one of her trials.', got: (m) => Object.keys(m.trials).length >= COUNTS.trials },
  { id: 'onego', name: 'Measure Twice', text: 'Do fifteen trials at the first go.', got: (m) => Object.values(m.trials).filter((t) => t === 1).length >= 15 },
  { id: 'tin', name: 'A Full Tin', text: 'Bring home every button.', got: (m) => m.tin.length >= COUNTS.buttons },
  { id: 'squares', name: 'Things Worth Keeping', text: 'Mend every square there has ever been.', got: (m) => m.memories.length >= COUNTS.memories },
  { id: 'neighbour', name: 'Good Neighbour', text: 'Stop and listen, a hundred times.', got: (m) => Object.keys(m.heard).length >= 100 },
  { id: 'cat', name: 'She Allows It', text: 'Pet Herringbone twenty-five times.', got: (m) => m.petted >= 25 },
  { id: 'post', name: 'Regular Delivery', text: 'See to Tonight\'s Post on five different days.', got: (m) => Object.keys(m.daily).length >= 5 },
  { id: 'sleepless', name: 'Still Up', text: 'Mend forty squares without its getting light.', got: (m, r) => Math.max(m.sleepless, r?.mode === 'sleepless' ? r.stats.mended : 0) >= 40 },
  { id: 'end', name: 'It\'s Only Me', text: 'Eleven figures. She did all of them.', hush: true, got: (m) => m.done },
];

/** Keeps the night's own small records, from what the fight reports. */
export const feats = (r: RunState): Record<string, number> => (r.feats ??= {});

/** Newly earned badges, already written down. */
export const earn = (m: Meta, r: RunState | null): Badge[] => {
  if (r) for (const q of r.squares) if (q.state === 'mended' && !feat(r, 'nine') && linkOf(r, q).nine) feats(r)['nine'] = 1;
  const out = BADGES.filter((b) => !m.medals.includes(b.id) && b.got(m, r));
  m.medals.push(...out.map((b) => b.id));
  return out;
};
