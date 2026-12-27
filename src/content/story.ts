// The correspondence: five words sewn by a doll, and what comes back. Canon in docs/STORY.md.
// Lines here are narration and captions for the last square; everything anybody says in the box is in text/.

export interface Slot {
  options: readonly string[];
}
/** One word a night, top to bottom of the last square. */
export const SLOTS: readonly Slot[] = [
  { options: ['LINNET'] },
  { options: ['MISSES', 'REMEMBERS', 'FORGIVES'] },
  { options: ['YOU', 'HOME', 'EVERYTHING'] },
  { options: ['RING HER', 'WRITE TO HER', 'ASK HER'] },
  { options: ['ANYWAY', 'FIRST', 'TONIGHT'] },
];

/** What may be said next depends a little on what has been said. */
const THIRD: Record<string, readonly string[]> = { MISSES: ['YOU', 'HOME', 'SUPPER'], REMEMBERS: ['YOU', 'HOME', 'EVERYTHING'], FORGIVES: ['YOU', 'THE SOUP', 'EVERYTHING'] };
export const optionsFor = (i: number, words: readonly string[]): readonly string[] => (i === 2 ? THIRD[words[1] ?? ''] : undefined) ?? SLOTS[i]!.options;

/** What Nell leaves beside each word. */
export const ANSWERS: readonly string[] = ['', '?', 'NO', 'I CAN’T', 'I’M FINE'];

/** Over the first map anybody ever sees. */
export const STAKES = ['It comes undone every day. Every night you sew it back.', 'Choose a square and mend it. Its **patch** is yours until morning.', 'Finished quilts get sent. You know who to.', 'So: up, one square at a time, all the way to the top. It gets light at six.'];

/** The first morning in the box. */
export const FIRST_MORNING = ['This is the sewing box. It is where you are in the daytime.', 'Up on the chair, the quilt has come undone. It always does. Go to bed when you are ready.'];

export const FIRST_NIGHT = {
  enter: 'The last square. White linen, and a great many very small holes.',
  look: 'Nobody up here to fight.',
  sit: '{interact} Sit down',
  sat: ['You have never stayed to see what happens next.', 'Finished quilts get sent. Everybody knows that.', 'All you have to do is be asleep on it when it is folded.'],
  morning: ['So this is morning.', 'It is mostly orange.'],
  /** If the player tries to move while she unpicks. */
  helpless: 'You are a doll in the daytime. You cannot so much as blink.',
  one: 'That is not a moth.',
  oh: 'Oh.',
  tear: 'There is a tear in your side. There generally is, by morning.',
  mended: 'You had always thought that was just something that wore off.',
};

export interface WordNight {
  /** Said on the way in. */
  enter: string;
  /** While the word is being chosen or sewn. */
  sew: string;
  /** Once it is pulled tight. */
  tight: string;
  /** After Nell has answered. */
  answer: string[];
}
export const WORD_NIGHTS: readonly WordNight[] = [
  {
    enter: 'If you stand where the light is, the holes are letters.',
    sew: 'Somebody has sewn this before. And unpicked it. And sewn it.',
    tight: 'It is the first thing you have ever written.',
    answer: ['She keeps the thread.'],
  },
  {
    enter: 'It is still here, wound on a card. Nobody winds up thread they mean to throw away.',
    sew: 'You do not actually know which. You pick the one you would like.',
    tight: 'You put a double knot in it.',
    answer: ['It is a very small question mark.', 'It is still a question mark.'],
  },
  {
    enter: 'She has left it in. Both words, and hers.',
    sew: 'It seems only polite to answer.',
    tight: 'Good. That was the hard one.',
    answer: ['She did that standing up.', 'Well. Now it is a conversation.'],
  },
  {
    enter: '*No*, it says. In backstitch, which is what you use when you mean it.',
    sew: 'You have been told no by a scarecrow. You are used to no.',
    tight: 'Three nights of being reasonable. You think that is plenty.',
    answer: ['The apostrophe took her three goes.'],
  },
  {
    enter: 'There is a light round the edge of the quilt. The lamp is still on. It goes off at eleven.',
    sew: 'One more. Then it is a letter.',
    tight: 'There. Nobody could call that moths.',
    answer: ['You know that one.', 'Everybody in this house knows that one.'],
  },
];
/** Sewing LINNET back in on the second word night. */
export const PUT_BACK = ['You put it back.', 'You are also stubborn.'];

export const LAST_NIGHT = {
  enter: 'There is nothing left to sew.',
  sit: 'So you sit down in the middle of it, and wait to be told off.',
  early: 'She is early.',
};

export const NOTE = ['Mum - look after Pocket.', 'Pocket - look after Mum.', 'I’ll ring when I’m brave.', 'L.'];

/** After the credits. */
export const EPILOGUE = [
  'Finished quilts get sent.',
  'You had it all worked out. Asleep in the third fold, where nobody would think to look.',
  'But there is a note about that.',
  'So you see it off from the table.',
  'She has started another one. It is to use up the scraps.',
  'She leaves it out at night, these days, with the needle threaded.',
  'And she sings while she does it. All the way to the end.',
];

/** At the top, once the story is over. The first pair is for the first time; after that, whichever comes round. */
export const AFTER = {
  enter: [
    ['She sews the last square first, these days.', 'A small brown bird, and somebody with red hair.'],
    ['Flax, on both sides. It is what linnets eat.', 'It is what the *name* is. You never knew that.'],
    ['She has given you a reel to sit on.', 'You have asked Reel. It is nobody she knows.'],
    ['The bird has its beak open.', 'You stand and listen for a bit. You never know.'],
    ['There is room on it for one more.', 'There is always room on it for one more. She leaves it on purpose.'],
    ['It is the same bird every time, and never quite the same bird.', 'This one has seen you coming.'],
  ],
  sat: 'You keep them company until it gets light.',
  dawn: [
    ['She has started another one. She says it is to use up the scraps.', 'She says that every time.'],
    ['She is looking for her glasses.', 'They are on her head. You have told her.'],
    ['"Morning," she says, to nobody in particular.', 'You are fairly sure it is you.'],
    ['She turns you over, to see how your seams are doing.', 'They are doing very well.'],
    ['The telephone goes while the kettle is on.', 'She lets the kettle go cold. It is that sort of call.'],
    ['She folds the corner back, so that you can see out.', 'It is going to be a nice day. You would put a button on it.'],
  ],
};

/** The whole message so far, for captions and the records. */
export const sentence = (words: readonly string[]): string => {
  const w = words.map((s) => s.toLowerCase());
  if (!w.length) return '';
  const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
  const a = ['Linnet', ...w.slice(1, 3)].join(' '), b = w.slice(3).join(' ');
  return b ? `${a}. ${cap(b)}.` : a;
};
