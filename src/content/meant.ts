// The four things that were said, once they have been talked over: what holds the seams after the telephone call.
// Same voices, same fights. It is only that this time you can hear what they were trying to say.
import type { BossDef } from './biomes/types.ts';
import type { Convo } from './text/types.ts';

export const MEANT: Record<string, { saying: string; lines: string[] }> = {
  scarecrow: { saying: 'Because I was frightened', lines: ['Because I was frightened.', 'I didn\'t understand it either.', 'Go on, then. I\'m listening.', 'Ask me anything.'] },
  smother: { saying: 'Have you got a coat?', lines: ['Have you got a coat?', 'You needn\'t wear it. Just have it.', 'You look lovely. I ought to have said.', 'It\'s cold out. That\'s all.'] },
  puppeteer: { saying: 'I\'d do it all again', lines: ['I\'d do it all again.', 'I gave it up, and I never once missed it.', 'Well. You can worry about me a *bit*.', 'Thank you for ringing.'] },
  // The last part of this one is said without saying anything, either way.
  shears: { saying: 'Ring when you get there', lines: ['Ring when you get there.', 'Go on, then. You\'ll miss your train.', ''] },
};

/** What this seam says tonight. */
export const said = (b: BossDef, done: boolean): { saying: string; lines: string[] } => (done ? MEANT[b.id] : undefined) ?? { saying: b.saying, lines: b.lines };

/** The box has noticed. */
export const MEANT_TALK: Convo[] = [
  { id: 'agnes.meant', who: 'agnes', weight: 8.3, when: { since: [1], beat: 'scarecrow' }, lines: [
    ['pocket', 'It said something else this time. The scarecrow.'],
    'It\'s said the same thing for twenty years.',
    ['pocket', 'It said it was frightened.'],
    ['narr', 'Dame Agnes looks at the pins for some time. The pins look at the floor.'],
    'What did you do?',
    ['pocket', 'Sewed it up. It still wanted sewing up.'],
    'Gently?',
    ['pocket', '*Fairly* gently.'],
  ] },
  { id: 'tin.meant', who: 'tin', weight: 8.3, when: { since: [1], beat: 'smother' }, lines: [
    'Malcolm\'s been on that coat again. He says it was a lovely evening.',
    ['pocket', 'He had me by the neck.'],
    'He says that was a *hug*. He says there\'s a knack to it.',
    'He says it asked if you\'d got one of your own.',
    ['pocket', 'I have. It\'s on the hook.'],
    'We\'ll tell him. He\'ll be *thrilled*.',
  ] },
  { id: 'inch.meant', who: 'inch', weight: 8.3, when: { since: [1], beat: 'puppeteer' }, lines: [
    'I\'ve had to start a new page for the seams. They\'ve changed what they say.',
    ['pocket', 'You write down what they *say*?'],
    'Every night for twenty years. It used to be a very short job. It was always the same four lines.',
    ['pocket', 'And now?'],
    'Now I have to listen.',
  ] },
  { id: 'unwin.meant', who: 'unwin', weight: 8.3, when: { since: [1], beat: 'shears' }, lines: [
    'I happened to be passing a seam last night, miss. I overheard the shears.',
    ['pocket', 'What did they say?'],
    '\'Ring when you get there.\'',
    ['pocket', 'That isn\'t what they used to say.'],
    'No, miss. Same *tone*, though. I went back and checked.',
  ] },
];
