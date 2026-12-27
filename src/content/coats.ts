// The bag of off-cuts under the table. Things to wear over the coat: art in art/coats.ts, told by Reel, who remembers whose they were.
// Purely for looks. Everything is cut to leave the heart showing, and she goes back to just the coat for anything that matters
// (the last square, the mornings, the ending: see Directed), because that is the one she was found in.
import type { Convo } from './text/types.ts';

export interface Coat {
  id: string;
  name: string;
  /** Buttons. */
  cost: number;
  text: string;
  /** Kept back until this many full nights, or until the story is over. */
  full?: number;
  gift?: boolean;
  /** ...or until this has been heard: whose it was is somebody else's story. */
  after?: string;
}

export const COATS: readonly Coat[] = [
  { id: '', name: 'Just the coat', cost: 0, text: 'Four inches of landing curtain. I always thought it took the light very well.' },
  { id: 'pinny', name: 'Gingham Pinny', cost: 60, text: 'Mrs. Dobie\'s kitchen curtains. She had them up for thirty years and then, one Tuesday, didn\'t care for them.' },
  { id: 'apron', name: 'Potting Apron', cost: 90, text: 'Green drill, for a man with an allotment. He asked for one very deep pocket. He never said what for.' },
  { id: 'oilskin', name: 'Oilskin', cost: 130, text: 'It\'s yellow so that they can find you. I\'ve never liked to point that out.' },
  { id: 'winceyette', name: 'Winceyette', cost: 170, text: 'It\'s a nightdress. You\'d be the only one here properly dressed.' },
  { id: 'sailor', name: 'Page Boy', cost: 220, text: 'He was five. He was told to walk slowly and look at the flowers. He saluted the vicar.' },
  { id: 'school', name: 'School Green', cost: 270, text: 'Two sizes up, so that she\'d grow into it. She grew past it, some time around the February.' },
  { id: 'pirate', name: 'The Third Pirate', cost: 330, text: 'Three pirates in the script, two in the budget. This one was finished anyway.' },
  { id: 'tweed', name: 'Travelling Tweed', cost: 390, text: 'For a lady who was going to Canada. She came in every spring to have the hem looked at.' },
  { id: 'harlequin', name: 'Harlequin', cost: 460, text: 'Every diamond cut by hand. He put his knee through one on the first night, and took his bow sideways.' },
  { id: 'velvet', name: 'Front of House', cost: 540, text: 'The bottom yard of a theatre curtain. It has been bowed at by everybody.' },
  { id: 'fairisle', name: 'Fair Isle', cost: 620, text: 'I\'m in that eleven times, if you know where to look. I do know where to look.' },
  { id: 'gown', name: 'The Dressing-Gown', cost: 710, after: 'reel.plum', text: 'The plum. Mr. Ormerod\'s. There was just enough left over to be asked if it\'s comfortable.' },
  { id: 'airy', name: 'The Airy One', cost: 800, after: 'wick.first', text: 'There was rather more of it before the moths.' },
  { id: 'goingaway', name: 'Going-Away Silk', cost: 900, after: 'reel.duckegg', text: 'Duck-egg. It\'s what was left after Miss Pike. There was never very much left after Miss Pike.' },
  { id: 'stars', name: 'Act Three, Night', cost: 1000, text: 'The sky over Verona. It\'s meant to be seen from forty feet. You might stand back a little.' },
  { id: 'linen', name: 'Good Linen', cost: 1200, full: 1, text: 'White. *Nobody breathe.*' },
  { id: 'offcuts', name: 'Everybody\'s', cost: 0, gift: true, text: 'We all put something in. Don\'t look at the back.' },
];
export const coatById = (id: string): Coat | undefined => COATS.find((c) => c.id === id);

/** Weights as in hub_b.ts: 7 is heard on top of the evening's ordinary conversation. */
export const COAT_TALK: Convo[] = [
  { id: 'reel.over', who: 'reel', weight: 7.3, when: { nights: [2] }, lines: [
    'There\'s a bag of off-cuts under the table. I\'ve been going through it. From here.',
    ['pocket', 'What for?'],
    'Something to go over the coat. One likes a change. I know I did.',
    ['pocket', 'Nobody\'s covering the heart.'],
    'No, no. I\'d go round it.',
    ['pocket', '...Has it got pockets?'],
  ] },
  { id: 'reel.everybody', who: 'reel', weight: 8.4, when: { done: true }, lines: [
    'We\'ve been making something. In the evenings, while you were in the quilt.',
    ['narr', 'It goes six ways at once: denim, silk, velvet, lace, wool, and a bit of somebody\'s shirt.'],
    'Everybody put in. Mr. Unwin did the seams. He\'s only ever seen them from the other side.',
    ['pocket', 'One of the sleeves is a sock.'],
    'Inch measured that one.',
    ['narr', 'There is a gap left at the front, about the size of a heart.'],
    ['pocket', '...It\'ll do.'],
    'We did think it might.',
  ] },
  // ---- what people say when they see you in it
  { id: 'agnes.winceyette', who: 'agnes', weight: 7.2, when: { coat: 'winceyette' }, lines: [
    'You are out of uniform.',
    ['pocket', 'It\'s a nightdress.'],
    'I can *see* it\'s a nightdress.',
    ['pocket', 'It\'s night.'],
    ['narr', 'Dame Agnes goes over this for weaknesses.'],
    'Carry on.',
  ] },
  { id: 'pomfret.oilskin', who: 'pomfret', weight: 7.2, when: { coat: 'oilskin' }, lines: [
    'Is it raining?',
    ['pocket', 'No.'],
    'Only you\'re dressed for Norway.',
    ['pocket', 'It was in the bag.'],
    'I\'ve a tie pin here had a brother in the lifeboats. He\'s had to turn round.',
  ] },
  { id: 'inch.stars', who: 'inch', weight: 7.2, when: { coat: 'stars' }, lines: [
    'Sixty stars.',
    ['pocket', 'There are fourteen.'],
    'I\'ve allowed for the ones that aren\'t out yet.',
  ] },
  { id: 'wick.airy', who: 'wick', weight: 7.2, when: { coat: 'airy', before: 'wick.sleeve' }, lines: [
    'Don\'t look at me.',
    ['pocket', 'I wasn\'t.'],
    'It was like that when I got here.',
  ] },
  { id: 'wick.airy2', who: 'wick', weight: 7.2, when: { coat: 'airy', after: 'wick.sleeve' }, lines: [
    ['narr', 'Wick looks at the holes for some time.'],
    'That\'s me, that is. All down the front.',
    ['pocket', 'It\'s very even.'],
    'I was only little.',
    ['pocket', 'It\'s a good coat, Wick.'],
    '...I remember the *elbow*.',
  ] },
  { id: 'tin.pirate', who: 'tin', weight: 7.2, when: { coat: 'pirate' }, lines: [
    'It\'s the third pirate! There wasn\'t a third pirate. There *was*, he had a line. They cut the line. They cut the *pirate*.',
    ['pocket', 'What was the line?'],
    ['narr', 'It goes quiet. Somebody near the bottom clears his throat.'],
    '"It looks like rain, Captain."',
    ['pocket', '...That\'s good.'],
    'He\'d have been *very* good.',
  ] },
  { id: 'unwin.harlequin', who: 'unwin', weight: 7.2, when: { coat: 'harlequin' }, lines: [
    'I know this one, miss.',
    ['pocket', 'From the theatre?'],
    'From the inside. It was let out twice.',
  ] },
  { id: 'pomfret.gown', who: 'pomfret', weight: 7.2, when: { coat: 'gown' }, lines: [
    'Mr. Ormerod! We weren\'t expecting...',
    ['pocket', 'It\'s me.'],
    'So it is. It was how you were standing. As if somebody might be about to ask you if it was comfortable.',
    ['pocket', 'Nobody has.'],
    '*Is* it comfortable?',
    ['narr', 'You think about it properly.'],
    ['pocket', 'Yes.'],
  ] },
  { id: 'agnes.velvet', who: 'agnes', weight: 7.2, when: { coat: 'velvet' }, lines: [
    'Stand up straight in that.',
    ['pocket', 'It\'s heavy.'],
    'It held up *Macbeth* for a fortnight. You can hold up a yard of it.',
  ] },
  { id: 'cat.fairisle', who: 'cat', weight: 7.2, when: { coat: 'fairisle' }, lines: [
    ['narr', 'The cat looks at the jersey. It is wool. It is the best kind of wool.'],
    ['narr', 'One claw comes out, very slowly, like somebody about to sign for something.'],
    ['pocket', 'No.'],
    ['narr', 'The claw goes in again. She was only asking.'],
  ] },
  { id: 'inch.tweed', who: 'inch', weight: 7.2, when: { coat: 'tweed' }, lines: [
    'Are you off somewhere?',
    ['pocket', 'No.'],
    'Only that coat always looks as if it is.',
    'Three thousand, one hundred and four miles, to Canada. I\'d worked it out for her. She never asked.',
  ] },
  { id: 'reel.goingaway', who: 'reel', weight: 7.2, when: { coat: 'goingaway' }, lines: [
    'Would you mind turning round?',
    ['narr', 'You turn round.'],
    '...No. She\'d have been out of the door by now.',
  ] },
  { id: 'unwin.linen', who: 'unwin', weight: 7.2, when: { coat: 'linen' }, lines: [
    ['narr', 'Mr. Unwin moves back until he is against the side of the box.'],
    'I would so hate to catch on it, miss.',
    ['pocket', 'You won\'t.'],
    'That\'s very kind. I shall just stay here, however.',
  ] },
];
