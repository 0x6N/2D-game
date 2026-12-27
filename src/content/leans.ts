// Which word it leans on tonight, and what is said about that in the box.
import type { BossDef } from './biomes/types.ts';
import type { Convo } from './text/types.ts';
import { Rng, hashString } from '../core/rng.ts';

/**
 * 0 is plain, as it was said the first time; n is `b.leans[n - 1]`. The first time anybody meets it, it is plain. After that it is never
 * said the same way twice running.
 */
export const leanOf = (b: BossDef, beaten: number, last: number, seed: number): number => {
  const n = b.leans?.length ?? 0;
  if (!n || !beaten) return 0;
  return new Rng((seed ^ hashString(`lean/${b.id}`)) >>> 0).pick(Array.from({ length: n + 1 }, (_, i) => i).filter((i) => i !== last));
};

/**
 * Which of the four is at which seam, bottom to top. While there is still a story each has its own. Once they have been talked over they stand where they like;
 * and nobody minds which is which on the second quilt of a night that does not end, nor in the post.
 */
export const seamOrder = (free: boolean, seed: number, quilts = 0): number[] => (free ? new Rng((seed ^ hashString(`seams/${quilts}`)) >>> 0).shuffle([0, 1, 2, 3]) : [0, 1, 2, 3]);

export const LEAN_TALK: Convo[] = [
  { id: 'agnes.stress', who: 'agnes', weight: 5, when: { leant: true, done: false }, lines: [
    ['pocket', 'It said it differently.'],
    'It said the same thing.',
    ['pocket', 'It *leant* on it differently.'],
    'Twenty years, and it has never changed a word.',
    ['narr', 'Dame Agnes turns right round, once, which is as near as she comes to pacing.'],
    'Then it\'s started wondering what it meant. Stand further back.',
  ] },
  { id: 'unwin.stress', who: 'unwin', weight: 5, when: { after: 'agnes.stress', done: false }, lines: [
    ['pocket', 'Why would it say it three different ways?'],
    'People do, miss. They lie there at night and say it over again with the weight on another word.',
    ['pocket', 'To see if it comes out better?'],
    'To see if it comes out as *sorry*.',
    ['narr', 'He looks at his prongs.'],
    'It hasn\'t the right words in it, you see. It\'s a good strong sentence. There is just no *sorry* in it anywhere.',
  ] },
  { id: 'inch.stress', who: 'inch', weight: 3, when: { leant: true }, lines: [
    'I\'ve had to start underlining.',
    ['pocket', 'Underlining what?'],
    'What they *say*. Four sentences. It\'s been four sentences for twenty years. I ruled the page for four.',
    ['pocket', 'How many is it now?'],
    'Twelve, if you count how they say it. And I do, so it\'s twelve. I\'ve had to go up the margin.',
  ] },
  { id: 'agnes.anywhere', who: 'agnes', weight: 5, when: { since: [2], last: [1], moved: true }, lines: [
    ['pocket', 'They\'ve moved.'],
    'Who has?',
    ['pocket', 'All of them. The scarecrow\'s not where the scarecrow *is*.'],
    'They\'ve been let off. They can stand where they like.',
    ['pocket', 'I was used to them where they were.'],
    'Yes. So was she.',
  ] },
  { id: 'agnes.watching', who: 'agnes', weight: 3, when: { best: [2] }, lines: [
    ['pocket', 'One of them got out of the way.'],
    'Of course it got out of the way. You were pointing a needle at it.',
    ['pocket', 'They never used to.'],
    'You never used to be worth watching.',
    ['narr', 'This is, by some distance, the nicest thing she has ever said.'],
  ] },
];
