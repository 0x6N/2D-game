// Evenings with Reel (empty cotton reel, threads), Inch (tape measure, records) and Herringbone (cat).
// A plain string is spoken by the owner of the conversation. The cat never speaks: her scenes are narr and Pocket, and once each Inch and a button.
//
// Weights, as run/meta.ts uses them: 9 first meeting; 8 the evening after a story turn; 7 arcs and thread stories (heard on top of the
// evening's ordinary conversation); 5.7 and 5.8 last night, and the set-ups that pay off later, at random among themselves; 5.9 what will not
// come round again; 5 scenes that matter; 3 to 4 idle.
//
// Running threads:
//  - The last of the red:   red > heart > last ... held. Reel thinks her last yard is keeping Linnet's coat shut. It is on Pocket's
//                           chest. She never works that out, not even at the end; by then Pocket knows, and does not say.
//  - Which was the best:    favourite > duckegg > plum ... on.
//  - Mr. Unwin's apology:   unwin > allright.
//  - The door frame:        door > nineteen > someone > suspects > no > slope ... tiptoe. The odd mark is Nell's own. Nobody says so. He has
//                           never had a two before 'no'. Then he finds another.
//  - The telephone:         calls > number > barometer > past ... fourteen.
//  - How long Inch is:      first > far > shrunk > wear > allows.
//  - His page:              page ... turned. Two forks: forks ... forks2.
//  - What the cat knows:    whisker > moths > warm > turn > hand > card > glasses > wash > hall > last ... snore.
//
// Figures, so they stay the same everywhere: Linnet at nineteen, five foot five and an eighth. The odd mark, five foot two and a half.
// Fourteen steps from Nell's chair to the telephone; the barometer is at nine. The cat is thirty-one inches. Pocket's inside leg, 1 1/2.
// The number on the wall is drawn in art/nell.ts: 01632 960417. In inches it really is once round the world and 871 miles over.
//
// Shared with other files, so change both or neither: buttons.ts answers reel.elastic (Mr. Tulley, nine winters), reel.gold (two winters
// undone), reel.plum (Mr. Ormerod, five fittings), reel.bus (the number nine) and inch.calls (Mr. Pettifer). inch.wolves, inch.paper and
// inch.wales answer agnes.wolf, pomfret.deliveries and agnes.liedown in hub_a.ts.
//
// What they claim to see in Nell's stitching, for whoever draws it: NO slopes by two degrees; I CAN'T has a join after the C; the space
// in I'M FINE is wider than it need be, with room for three letters; and after the E there is one stitch of red, like a full stop.
import type { Convo } from './types.ts';
import { PUPPETEER, SHEARS, SMOTHER } from './hub_a.ts';

const BARK = { again: true } as const;

const REEL: Convo[] = [
  {
    id: 'reel.first', who: 'reel', weight: 9,
    lines: [
      "Good evening, Pocket. I was just thinking about green.",
      ['pocket', "Which green?"],
      "That's what's taking the time.",
      "You'll be wanting thread. I can tell you whose it was.",
      ['pocket', "I only need it to hold."],
      "...That's what the Mayor said.",
    ],
  },
  {
    id: 'reel.plan', who: 'reel', weight: 8.5, when: { nights: [1], full: [0, 0] },
    lines: [
      "So it's finished, and it's folded, and it's posted, with you asleep in the middle. And there's Linnet.",
      ['pocket', "Yes."],
      "What will you say to her?",
      ['pocket', "Nothing. I'm a doll."],
      "No. Of course. And what will you do?",
      ['pocket', "Sit there."],
      "That's what I'd do.",
    ],
  },
  {
    id: 'reel.hem', who: 'reel', weight: 4.8, when: { nights: [2] },
    lines: [
      ['pocket', "What was I? Before."],
      "The landing curtain. It was four inches too long, and people kept arriving downstairs before they'd meant to.",
      "So Nell took it up. You're the four inches.",
      ['pocket', "What happened to the rest?"],
      "It's still up there. It asks after you.",
    ],
  },

  // ---- which was the best
  {
    id: 'reel.favourite', who: 'reel', weight: 5.7, when: { nights: [3], done: false },
    lines: [
      ['pocket', "You've had every colour there is."],
      "All but orange. I try not to read anything into it.",
      ['pocket', "Which was the best?"],
      ['narr', "Reel goes round once, slowly."],
      "I'll have to come back to you.",
    ],
  },
  {
    id: 'reel.duckegg', who: 'reel', weight: 5.7, when: { nights: [6], after: 'reel.favourite', done: false },
    lines: [
      "Duck-egg blue.",
      ['pocket', "What is?"],
      "You asked me which was the best. I've been round it a few times, and it's duck-egg blue.",
      "It was a going-away dress, for a Miss Pike. She went rather further than the groom had in mind.",
    ],
  },
  {
    id: 'reel.plum', who: 'reel', weight: 5.7, when: { nights: [10], after: 'reel.duckegg', done: false },
    lines: [
      "I've misled you. It wasn't the duck-egg. It was the plum.",
      ['pocket', "I'd stopped wondering."],
      "A dressing-gown, for a Mr. Ormerod. He came back for five fittings.",
      ['pocket', "So it didn't fit."],
      "It fitted the first time. He liked being asked if it was comfortable.",
    ],
  },

  // ---- idle
  {
    id: 'reel.tank', who: 'reel', weight: 5.5, when: { nights: [1] },
    lines: [
      "My sister was a tank.",
      ['pocket', "Was she."],
      "Linnet made her. A rubber band through the middle, a matchstick, a slice of candle, and you wind her up.",
      "She went past that door entirely by herself, very upright, like a woman going to complain.",
      ['pocket', "Where is she now?"],
      "Under the cooker. She was making for the yard.",
    ],
  },
  {
    id: 'reel.tail', who: 'reel', weight: 3.5,
    lines: [
      "You'll have noticed the four little holes.",
      ['pocket', "I thought it was woodworm."],
      "French knitting. You knock in four nails and loop the wool round, and a sort of tail comes out of the bottom.",
      "Linnet did twenty-three feet.",
      ['pocket', "What was it for?"],
      "Nell asked her that. She said it was for being long.",
    ],
  },
  {
    id: 'reel.tree', who: 'reel', weight: 4.8, when: { nights: [2] },
    lines: [
      "Bottle green. Linnet was a tree, in the school play. It wasn't a speaking part.",
      ['pocket', "I was the squirrel."],
      "You could hear her from the harbour.",
    ],
  },
  {
    id: 'reel.invisible', who: 'reel', weight: 3.5, when: { nights: [3] },
    lines: [
      "I've been called empty before, you know. When I was full.",
      ['pocket', "Full of what?"],
      "Invisible thread. A conjuror's, one August. He had a silver ball that floated.",
      "Everyone was so kind about it. Somebody stood a pencil in me.",
      ['pocket', "You could have told them."],
      "He said he did it with his mind. It seemed to matter to him.",
    ],
  },
  {
    id: 'reel.plenty', who: 'reel', weight: 3.6, when: { after: 'reel.invisible' },
    lines: [
      "It happened the other way about, once. A lady came in for invisible thread, and we were out of it. So Nell lent her me.",
      ['pocket', "But you *were* empty."],
      "She brought me back on the Friday. She said there was plenty left.",
    ],
  },
  {
    id: 'reel.navy', who: 'reel', weight: 4.8, when: { nights: [3] },
    lines: [
      "Navy. The harbour-master's uniform. It came in every spring to be pressed.",
      "And every spring Nell moved the buttons over half an inch, and never said.",
      "He used to tell people he was the same size as the day he was married. He used to tell *her*.",
      ['pocket', "And she let him."],
      "She said he was a marvel.",
    ],
  },
  {
    id: 'reel.cardigan', who: 'reel', weight: 3.5, when: { nights: [4] },
    lines: [
      "In all this time I've only once been used on something of Nell's. A cardigan button.",
      "She'd never get out the right colour for herself. She used whatever I'd got on.",
      ['pocket', "What had you got on?"],
      "Flamingo.",
      "It's still there. You see it when she reaches for the lamp.",
    ],
  },
  {
    id: 'reel.tenor', who: 'reel', weight: 4.8, when: { best: [2] },
    lines: [
      "I had a tenor's waistcoat on me once. Old gold. He was only here the one season.",
      ['pocket', "Linnet's father."],
      "Nell let it out for him twice. It was the suppers.",
      "And afterwards he wrote twice. So that was fair.",
    ],
  },

  // ---- the threads, and who wore them
  {
    id: 'reel.fuse', who: 'reel', weight: 7, when: { thread: 'fuse' },
    lines: [
      "That's off a firework. The Demon King's. He used to come up through the floor with a bang.",
      "One night the boy who lit it had got interested in the play. So up came the Demon King in complete silence.",
      ['pocket', "What did he do?"],
      "He looked round at all those people.",
      "And he said, *Bang*.",
    ],
  },
  {
    id: 'reel.copper', who: 'reel', weight: 7, when: { thread: 'copper' },
    lines: [
      "That's out of the wireless. It stopped one Sunday, halfway through a song.",
      ['pocket', "I remember. Nobody noticed."],
      "No. Linnet finished it. She did the trumpets as well.",
      "Nell was going to have it mended on the Monday. But there wasn't any need, for twelve years.",
    ],
  },
  {
    id: 'reel.spider', who: 'reel', weight: 7, when: { thread: 'spider' },
    lines: [
      "You'll look after that, won't you. It's Gerald's.",
      ['pocket', "Who's Gerald?"],
      "The corner over the window. Linnet named him when she was five, and Nell was told never to dust there. She never has.",
      ['pocket', "That's a long time ago, for a spider."],
      "...Yes. I believe it's Gerald and Sons, now.",
    ],
  },
  {
    id: 'reel.elastic', who: 'reel', weight: 7, when: { thread: 'elastic' },
    lines: [
      "Those were Mr. Tulley's plimsolls. He was the back half of the horse. Nine winters.",
      "He mentioned to Nell that he'd never once seen the show. So she put in a little window for him. Under the tail.",
      ['pocket', "That's the wrong end."],
      "He had a very good view of the scenery. He said it was beautifully painted.",
    ],
  },
  {
    id: 'reel.ice', who: 'reel', weight: 7, when: { thread: 'ice' },
    lines: [
      "That was a mitten. Linnet left it on the gatepost all night, and in the morning you could have knocked on a door with it.",
      "Nell had already sat up and knitted another. So then there were three.",
      ['pocket', "What did they do with the third?"],
      "You had a sleeping bag, that winter.",
      ['pocket', "...It was itchy."],
    ],
  },
  {
    id: 'reel.gold', who: 'reel', weight: 7, when: { thread: 'gold' },
    lines: [
      "It isn't gold, you know. It's been on six kings and a Grand Vizier, and none of them ever complained.",
      "There was a yard over. So Nell worked one buttonhole with it, on Linnet's school coat. The top one, where the button hides it.",
      "And for two whole winters she could not get that child to do up her top button.",
      ['pocket', "I remember the draught."],
    ],
  },
  {
    id: 'reel.shadow', who: 'reel', weight: 7, when: { thread: 'shadow' },
    lines: [
      "There was a play once with a boy in it who'd lost his shadow. A girl had to sew it back on him, eight shows a week.",
      "She couldn't sew. She mimed it. So Nell went round afterwards and did it properly.",
      ['pocket', "After the show."],
      "It was the principle. He had to be unpicked before he could get his bus.",
      "Then the run finished, and he went on to Leicester, and it didn't. It's behind the box. It's no trouble.",
    ],
  },

  // ---- the last of the red
  {
    id: 'reel.red', who: 'reel', weight: 7, when: { nights: [3], best: [1], done: false },
    lines: [
      "Nell keeps the red for herself. It's never been on a costume.",
      ['pocket', "What's it for?"],
      "Marking. One stitch, wherever something wants seeing to. She can't walk past it.",
      "She'd have her hat on and be halfway out of the door, and back she'd come. She missed a christening once, over a cuff.",
      ['pocket', "It was only a cuff."],
      "It had red on it.",
    ],
  },
  {
    id: 'reel.heart', who: 'reel', weight: 7, when: { nights: [9], after: 'reel.red', done: false },
    lines: [
      "That's workroom red, round your heart.",
      ['pocket', "It's a patch."],
      "It's a lovely red. I wouldn't say anything about the stitching.",
      ['pocket', "What about the stitching?"],
      "I've just said I wouldn't.",
    ],
  },
  {
    id: 'reel.last', who: 'reel', weight: 7.4, when: { words: [1], after: 'reel.heart', done: false },
    lines: [
      "The last thing I had on me was the red. About a yard. It went one night in January, very late.",
      "It was Linnet. She didn't put the lamp on. She took the lot, and bit the end.",
      ['pocket', "What did she want it for?"],
      "A button, I've always supposed. She'd a train to catch.",
      "So that's my yard, wherever she's got to. Keeping her coat shut.",
      ['pocket', "She never sewed on a button in her life."],
      "...No. I've wondered about that.",
    ],
  },
  {
    id: 'reel.bus', who: 'reel', weight: 7, when: { words: [2], done: false },
    lines: [
      "I hope you don't mind my asking. Had Linnet ever left you behind before?",
      ['pocket', "Once. On the number nine."],
      "What happened?",
      ['pocket', "She ran after it. Four stops."],
      "Did she catch it?",
      ['pocket', "It had to stop. She was standing in front of it."],
    ],
  },

  // ---- what happens in the mornings
  {
    id: 'reel.ends', who: 'reel', weight: 5.75, when: { nights: [3], full: [0, 0] },
    lines: [
      "I've been looking at the ends. Where the quilt's come undone.",
      ['pocket', "It's moths."],
      "Yes. I'm sure it is.",
      "They're very straight, for teeth.",
    ],
  },
  {
    id: 'reel.cut', who: 'reel', weight: 8, when: { full: [1, 1], words: [0, 0] },
    lines: [
      "I've been through the bits. What she left on the floor.",
      "The longest is two inches, and I think that was an accident.",
      ['pocket', "That's how you unpick."],
      "It's how you unpick *quickly*. You can take it out whole, if you mind about it.",
      "She does know how.",
    ],
  },
  {
    id: 'reel.unwin', who: 'reel', weight: 7, when: { full: [1], done: false },
    lines: [
      "Mr. Unwin came to apologise. He was an hour and ten minutes.",
      ['pocket', "That's a long apology."],
      "The apology was the hour. Then I said I'd think about it, and he thanked me.",
    ],
  },
  {
    id: 'reel.allright', who: 'reel', weight: 7, when: { words: [3], after: 'reel.unwin', done: false },
    lines: [
      "I've told Mr. Unwin it's all right.",
      ['pocket', "He thought you'd stopped speaking to him."],
      "I was thinking. I didn't want to say it was all right until it was.",
    ],
  },
  {
    id: 'reel.card', who: 'reel', weight: 8, when: { words: [1, 1] },
    lines: [
      "She took it out whole, every stitch. And then she wound it. On a card.",
      ['pocket', "Reel."],
      "On a *card*, Pocket. I was *right here*.",
    ],
  },
  {
    id: 'reel.still', who: 'reel', weight: 8, when: { words: [2, 2] },
    lines: [
      "I said goodbye to that thread last night. The piece you used for the word.",
      ['pocket', "You say goodbye to it."],
      "Only a few words. One gets into the way of it.",
      "And this morning there it still was. I didn't know where to look.",
    ],
  },
  {
    id: 'reel.no', who: 'reel', weight: 8, when: { words: [3, 3] },
    lines: [
      "Oh, Pocket. And I've only just finished thinking about the question mark.",
      ['pocket', "What did you think?"],
      "I thought it was very promising.",
    ],
  },
  {
    id: 'reel.cant', who: 'reel', weight: 8, when: { words: [4, 4] },
    lines: [
      "She ran out. Did you see? There's a join, after the *C*.",
      ['pocket', "So she ran out."],
      "So she'd got as far as *I C*, and it was past lunch, and nobody would ever have known.",
      "And she got up, and found some more, and licked the end, and came back and sat down.",
      ['pocket', "To say she couldn't."],
      "Yes.",
    ],
  },
  {
    id: 'reel.stop', who: 'reel', weight: 8, when: { words: [5, 5], done: false },
    lines: [
      "Did you see the full stop?",
      ['pocket', "There wasn't one."],
      "It's only small. One stitch, after the *E*. It's in the red.",
      ['pocket', "That's what she marks things with."],
      "When they want seeing to. Yes.",
    ],
  },

  // ---- last night
  {
    id: 'reel.scissors', who: 'reel', weight: 5.7, when: { end: 'fell', by: 'snippet' },
    lines: [
      "I do try to think well of people.",
      ['pocket', "It was scissors."],
      "...Not scissors.",
    ],
  },
  {
    id: 'reel.hermit', who: 'reel', weight: 5.7, when: { end: 'fell', by: ['hermit', 'hermit-bare'] },
    lines: [
      ['pocket', "There's a crab out there living in a cotton reel."],
      "Is he comfortable?",
      ['pocket', "He ran me over in it."],
      "...I've sometimes thought of taking somebody in.",
    ],
  },
  {
    id: 'reel.understudy', who: 'reel', weight: 5.7, when: { end: 'fell', by: 'understudy' },
    lines: [
      ['pocket', "There was another one of me. She did everything I did, a second late."],
      "Did she win?",
      ['pocket', "Yes."],
      "Oh, I *am* glad. They wait such a long time.",
    ],
  },
  {
    id: 'reel.kettle', who: 'reel', weight: 5.7, when: { end: 'fell', by: 'kettle' },
    lines: [
      ['pocket', "The kettle was singing. I stopped to listen."],
      "Was it B flat?",
      ['pocket', "Yes."],
      "Well, then. One would.",
    ],
  },
  {
    id: 'reel.scarf', who: 'reel', weight: 5.7, when: { end: 'fell', by: SMOTHER },
    lines: [
      "That was the school scarf, in amongst all that. I'd know it anywhere.",
      ['pocket', "It wouldn't let go of me."],
      "It always was a bit much. Linnet used to take it off at the corner and stuff it in her pocket.",
      ['pocket', "I know. It's sat on me before."],
    ],
  },
  {
    id: 'reel.string', who: 'reel', weight: 5.7, when: { end: 'fell', by: PUPPETEER },
    lines: [
      "It's string, you know, what that one uses. I've nothing against string. I'd a cousin who went into parcels.",
      ['pocket', "It had me by both arms."],
      "Yes. He was just the same at Christmas.",
    ],
  },
  {
    id: 'reel.shears', who: 'reel', weight: 5.7, when: { end: 'fell', by: SHEARS },
    lines: [
      "I never did get on with those shears.",
      ['pocket', "They cut me in half."],
      "Yes. They always thought they knew when one had finished.",
    ],
  },
  {
    id: 'reel.policeman', who: 'reel', weight: 5.6, when: { end: 'dawn' },
    lines: [
      "You ran out.",
      ['pocket', "Of night."],
      "There are worse things. I ran out of navy once, halfway round a policeman.",
      ['pocket', "What did he do?"],
      "He went home sideways.",
    ],
  },
  {
    id: 'reel.mended', who: 'reel', weight: 5.45, when: { nights: [5], full: [0, 0], end: 'fell' },
    lines: [
      "You've a new seam. Left shoulder.",
      ['pocket', "It was like that when I woke up."],
      "They've matched the thread, whoever it is. That's not an easy colour, your coat. It was discontinued.",
      ['pocket', "I didn't ask anyone to."],
      "No. They must have kept some by.",
    ],
  },
  {
    id: 'reel.singer', who: 'reel', weight: 5.4, when: { needle: 'machine' },
    lines: [
      "I was on the Singer once. You go on the spindle, and then Nell puts her foot down.",
      "It was a marquee. They got through the whole of me before tea.",
      ['pocket', "What was it like?"],
      "I'm told it was a Thursday.",
    ],
  },

  // ---- afterwards
  {
    id: 'reel.wound', who: 'reel', weight: 9.2, when: { done: true },
    lines: [
      "There was some over, when it was finished. She looked about for somewhere to put it.",
      "She looked at the card.",
      "Ask me what colour I am.",
      ['pocket', "What colour are you?"],
      ['narr', "Reel goes round once, to make sure."],
      "Red.",
    ],
  },
  {
    id: 'reel.held', who: 'reel', weight: 6.6, when: { done: true, after: ['reel.wound', 'reel.last'] },
    lines: [
      "I still think about that last yard. The one that went with Linnet. I do hope it held.",
      ['pocket', "It held."],
      "All this time?",
      ['pocket', "All this time."],
      "Well. That's very good, for cotton.",
    ],
  },
  {
    id: 'reel.on', who: 'reel', weight: 6.4, when: { done: true, after: ['reel.wound', 'reel.plum'] },
    lines: [
      "You asked me once which was the best.",
      ['pocket', "Duck-egg. Then it was plum."],
      "I'd had nothing on for a long while. One gets to comparing.",
      "It's whichever one is on.",
    ],
  },

  // ---- barks
  { id: 'reel.bark-between', who: 'reel', ...BARK, when: { done: false }, lines: ["I'm not empty. I'm between threads."] },
  { id: 'reel.bark-table', who: 'reel', ...BARK, lines: ["The table isn't level. I only mention it because I'm the one it happens to."] },
  { id: 'reel.bark-grey', who: 'reel', ...BARK, lines: ["There's a grey called elephant's breath. I often think about whoever had to check."] },
  { id: 'reel.bark-beige', who: 'reel', ...BARK, lines: ["Somebody asked today if I'd ever been beige. I said I'd been *near* it."] },
  { id: 'reel.bark-agnes', who: 'reel', ...BARK, lines: ["Dame Agnes told me to pull myself together. I'm a single piece of wood."] },
  { id: 'reel.bark-tangle', who: 'reel', ...BARK, lines: ["If it tangles, don't pull.", "...You're going to pull."] },
  { id: 'reel.bark-mustard', who: 'reel', ...BARK, lines: ["Nobody has ever been happy in mustard. I've asked."] },
  { id: 'reel.bark-eye', who: 'reel', ...BARK, lines: ["That's a good blue, that eye of yours. I knew the coat."] },
  { id: 'reel.bark-hanging', who: 'reel', ...BARK, when: { end: 'fell' }, lines: ["Your thread's still up in there, where you stopped. I'd give it a pull, if you're passing. It seems unfriendly not to."] },
  { id: 'reel.bark-weddings', who: 'reel', ...BARK, when: { pull: [1500] }, lines: ["That was a great many on one thread, last night. I've known weddings with fewer."] },
  { id: 'reel.bark-red', who: 'reel', ...BARK, when: { done: true, after: 'reel.wound' }, lines: ["Red. In case anybody was wondering."] },
];

const INCH: Convo[] = [
  {
    id: 'inch.first', who: 'inch', weight: 9,
    lines: [
      "Sixty-two inches.",
      ['pocket', "What is?"],
      "I am. For the record. I keep the record.",
      ['pocket', "It says sixty on the end of you."],
      "That's where the *numbers* stop.",
      "How far you got, how hard you pulled, what hit you. I don't comment. I just write it down where people can see it.",
    ],
  },
  {
    id: 'inch.page', who: 'inch', weight: 7.2, when: { nights: [2, 6], after: 'inch.first' },
    lines: [
      "I've started you a page.",
      ['pocket', "What does it say?"],
      "It says *Pocket*, at the top. I've left plenty of room.",
    ],
  },
  {
    id: 'inch.neck', who: 'inch', weight: 5.4, when: { nights: [2] },
    lines: [
      "Two people have worn me round the neck. Nell. And Linnet, when she was being Nell.",
      "Matchsticks in her mouth, for the pins. She fitted the coal scuttle for a suit, and told it not to slouch.",
      ['pocket', "I helped."],
      "You were the next customer. I've still got your inside leg.",
      ['pocket', "Don't."],
      "Inch and a half.",
    ],
  },

  // ---- the door frame
  {
    id: 'inch.door', who: 'inch', weight: 7, when: { nights: [3] },
    lines: [
      "That door frame is the best work I ever did.",
      ['pocket', "Linnet's marks."],
      "Nineteen of them. One a birthday. Six to seven, she grew four and a half inches. Seven to eight, nothing at all.",
      ['pocket', "She stopped?"],
      "She was on tiptoe, at seven. It took her a year to catch up with herself.",
      ['pocket', "You never told Nell."],
      "You don't tell on a colleague.",
    ],
  },
  {
    id: 'inch.nineteen', who: 'inch', weight: 7, when: { nights: [5], after: 'inch.door', done: false },
    lines: [
      "Nineteen's the top one. Five foot five and an eighth. She had her coat on already.",
      ['pocket', "And then it stops."],
      "Nell had me up there again that spring. Same mark. And again at Christmas.",
      ['pocket', "It wasn't going to have grown."],
      "No. We were very thorough.",
    ],
  },
  {
    id: 'inch.someone', who: 'inch', weight: 7, when: { nights: [7], after: 'inch.nineteen', done: false },
    lines: [
      "Somebody's been measured in this house without me.",
      ['pocket', "It wasn't me."],
      "There's another mark on that door frame. Lower than nineteen, and newer. No *L*. No age. Nothing.",
      ['pocket', "How tall?"],
      "Five foot two and a half. And it isn't level. I've had to lie down.",
    ],
  },
  {
    id: 'inch.suspects', who: 'inch', weight: 7, when: { nights: [9], after: 'inch.someone', done: false },
    lines: [
      "I've been through everybody I was ever put round. The vicar's five foot nine. The woman about the loose covers is four foot eleven and won't be told.",
      ['pocket', "So it's nobody."],
      "That's what I've had to write. *Nobody. Five foot two and a half.*",
    ],
  },
  {
    id: 'inch.slope', who: 'inch', weight: 6.95, when: { words: [3], after: ['inch.suspects', 'inch.no'], done: false },
    lines: [
      "I've found another two.",
      ['pocket', "Another two what?"],
      "Degrees. It's that mark on the door frame. You only get a slope like that with the pencil in your own hand. You have to reach up over your head and hope.",
      ['pocket', "Why would anyone do it like that?"],
      "There was nobody to hold the pencil.",
      "It's a two-person job, that. It says so on the packet.",
    ],
  },

  // ---- the telephone
  {
    id: 'inch.calls', who: 'inch', weight: 7, when: { nights: [6], done: false },
    lines: [
      "The telephone's rung twice since August. I keep a note. One was about the gas. One was a wrong number.",
      ['pocket', "That's not many."],
      "She talked to the wrong number for seventeen minutes.",
      ['pocket', "What about?"],
      "He was after a Mr. Pettifer. She said she'd keep an eye out.",
    ],
  },
  {
    id: 'inch.number', who: 'inch', weight: 7, when: { full: [1], after: 'inch.door', done: false },
    lines: [
      "There's a number on the wall in the hall. Eleven figures, in pencil, and no units. It's a disgrace.",
      "I've tried it in inches. It goes once round the world, straight past the house, and on for another eight hundred and seventy-one miles.",
      ['pocket', "It's a telephone number, Inch."],
      "...That would explain it.",
      "There's an *L* by it, the same as on the door frame. And it's been gone over, again and again. You have to, with pencil. It fades.",
    ],
  },
  {
    id: 'inch.barometer', who: 'inch', weight: 7, when: { words: [1, 3], after: 'inch.number', done: false },
    lines: [
      "It's fourteen steps from her chair to the telephone.",
      ['pocket', "You've counted."],
      "She did nine of them this afternoon. Then she stopped, and dusted the barometer.",
      ['pocket', "She's always dusting that."],
      "It's a very clean barometer.",
    ],
  },
  {
    id: 'inch.past', who: 'inch', weight: 7.4, when: { words: [4], after: 'inch.barometer', done: false },
    lines: [
      "Thirteen.",
      ['pocket', "Thirteen what?"],
      "Steps. Out of fourteen. She went straight *past* the barometer.",
      ['pocket', "Good."],
      "She did it on the way back.",
    ],
  },

  // ---- how long he is
  {
    id: 'inch.far', who: 'inch', weight: 5.8, when: { nights: [4], after: 'inch.first', done: false },
    lines: [
      ['pocket', "How far is it? To where Linnet is."],
      "It's more than sixty inches.",
      ['pocket', "I know that."],
      "I'm no good past sixty, Pocket. I never have been. I only say I am.",
    ],
  },
  {
    id: 'inch.shrunk', who: 'inch', weight: 5.8, when: { nights: [8], after: 'inch.far' },
    lines: [
      "The quilt's shrunk.",
      ['pocket', "Nobody's washed it."],
      "I've always gone across it exactly. This morning there was a quarter of an inch of me left over.",
      "The door frame's shrunk as well. So has Mr. Pomfret.",
      ['pocket', "So everything's shrunk except you."],
      "...",
      "I'd be grateful if that went no further.",
    ],
  },
  {
    id: 'inch.wear', who: 'inch', weight: 7, when: { nights: [8], after: 'inch.shrunk' },
    lines: [
      ['pocket', "You always *said* you were more than sixty."],
      "That was bragging. This is *wear*.",
      "There's a steel one in the kitchen drawer. He's got a little button. He goes back in by himself.",
      ['pocket', "She's never once asked for the steel one."],
      "No.",
      "No, she hasn't, has she.",
    ],
  },
  {
    id: 'inch.allows', who: 'inch', weight: 7, when: { words: [2], after: 'inch.wear' },
    lines: [
      "She did a hem with me today. Thirty, I said. And she wrote down thirty and an eighth.",
      ['pocket', "So she got it wrong."],
      "That's what I'm out by, at thirty. An eighth. She put it on without looking. She never stopped humming.",
      "I've been back through the book. She's been putting it on for six years.",
      ['pocket', "She might have said."],
      "...Yes. She might.",
    ],
  },

  // ---- figures
  {
    id: 'inch.bars', who: 'inch', weight: 5, when: { nights: [6], done: false },
    lines: [
      "That tune of hers stops two bars short.",
      ['pocket', "She's forgotten the end."],
      "Then she waits. Then she coughs, and puts the kettle on.",
      ['pocket', "She wants her tea."],
      "I've timed it, Pocket. It's two bars, the wait.",
    ],
  },
  {
    id: 'inch.forks', who: 'inch', weight: 7, when: { nights: [8], done: false },
    lines: [
      "Forks. She gets out two, and puts one back. That's four nights in every seven.",
      ['pocket', "What about the other three?"],
      "Soup.",
    ],
  },
  {
    id: 'inch.complaints', who: 'inch', weight: 3.5, when: { nights: [1] },
    lines: [
      "Complaints received this month. Mr. Pomfret, twenty-six. Dame Agnes, twelve, all of them about Mr. Pomfret.",
      "Reel, one. She hasn't finished it yet.",
      ['pocket', "None from you."],
      "I don't make complaints. I make notes.",
    ],
  },
  {
    id: 'inch.toffee', who: 'inch', weight: 3.5,
    lines: [
      "Longest silence ever recorded in this box. Four days. It was about a toffee.",
      ['pocket', "Who ate it?"],
      "We've only just got everybody speaking again, Pocket. Leave it.",
    ],
  },
  {
    id: 'inch.average', who: 'inch', weight: 3.5,
    lines: [
      "I've worked it out. On average, everyone in this box is perfectly happy.",
      ['pocket', "I'm not."],
      "No. Nobody *is*. It's an average.",
    ],
  },
  {
    id: 'inch.bingo', who: 'inch', weight: 3.5, when: { nights: [3] },
    lines: [
      "Do you know what goes on at the Theatre now? A man stands on the stage and shouts out numbers. With no units.",
      ['pocket', "It's bingo."],
      "Forty-two, he says. Forty-two *what*? And nobody asks. They just sit there and take it down.",
      ['pocket', "Sometimes he says. Legs eleven."],
      "Eleven legs. All right. It's a start.",
    ],
  },
  {
    id: 'inch.morning', who: 'inch', weight: 5.8, when: { nights: [4], full: [0, 0] },
    lines: [
      "Mr. Unwin has never once said good morning.",
      ['pocket', "He's polite."],
      "That's what's bothering me. Good afternoon, good evening, good night. And then not a word until twelve.",
      "It's a hole in his manners, Pocket. Six hours wide.",
    ],
  },
  {
    id: 'inch.morning2', who: 'inch', weight: 4.7, when: { full: [1], after: ['inch.morning', 'unwin.confession'] },
    lines: [
      "Mr. Unwin said *good morning* today. Seven minutes past nine. I said it back.",
      ['pocket', "That was nice of you."],
      "Neither of us knew what came next.",
    ],
  },

  // ---- what happens in the mornings
  {
    id: 'inch.column', who: 'inch', weight: 8, when: { full: [1, 1], words: [0, 0] },
    lines: [
      "I've got a column headed *Moth*. How much was undone, every morning. It goes back pages.",
      ['pocket', "It was never the moth."],
      "No. I've crossed it out.",
      ['pocket', "What have you put?"],
      "Nothing, yet. I've never had to put somebody we know.",
    ],
  },
  {
    id: 'inch.apology', who: 'inch', weight: 5.5, when: { full: [1], after: ['inch.column', 'wick.first'] },
    lines: [
      "I gave the moth a written apology. On felt.",
      ['pocket', "He'll have eaten it."],
      "He said it was dry, but sincere.",
    ],
  },
  {
    id: 'inch.linnet', who: 'inch', weight: 8, when: { words: [1, 1] },
    lines: [
      "Is that how it goes? *L, I, N, N*...",
      ['pocket', "It's her name."],
      "On the door frame she's just an *L*. I'd no idea there was so much of her.",
    ],
  },
  {
    id: 'inch.ditto', who: 'inch', weight: 8, when: { words: [2, 2] },
    lines: [
      "I did today's entry for the last square, and it's the same as yesterday's.",
      ['pocket', "She left it in."],
      "I've had to put *ditto*.",
      "I'd never done one before. I had to practise.",
    ],
  },
  {
    id: 'inch.no', who: 'inch', weight: 8, when: { words: [3, 3] },
    lines: [
      "It's two degrees off, that *NO*. It slopes.",
      ['pocket', "She was cross."],
      "Cross is *five*. I've got a letter of hers to the Gas Board.",
      ['pocket', "Then what's two?"],
      "I don't know. I've never had a two.",
    ],
  },
  {
    id: 'inch.apostrophe', who: 'inch', weight: 8, when: { words: [4, 4] },
    lines: [
      "She's put the apostrophe in.",
      ['pocket', "You're supposed to."],
      "It's one stitch, and it goes the other way. You've to stop, and turn the whole thing round, and come at it from the top.",
      "I just think that if you *really* couldn't, you wouldn't bother with the apostrophe.",
    ],
  },
  {
    id: 'inch.gap', who: 'inch', weight: 8, when: { words: [5, 5], done: false },
    lines: [
      "There's a gap in it. After the *M*.",
      ['pocket', "That's called a space, Inch."],
      "It's an inch and a quarter. She only left a half in *I CAN'T*. You could get three more letters in there.",
      ['pocket', "Which three?"],
      "I don't do letters. I do gaps.",
    ],
  },

  // ---- last night
  {
    id: 'inch.halfway', who: 'inch', weight: 5.8, when: { end: 'fell', last: [0, 0] },
    lines: [
      ['pocket', "How far did I get?"],
      "I've put halfway.",
      ['pocket', "It wasn't halfway."],
      "I've put it in *pencil*.",
    ],
  },
  {
    id: 'inch.none', who: 'inch', weight: 5.9, when: { hurt: [0, 0], last: [1] },
    lines: [
      "Number of times hit. I've put one.",
      ['pocket', "It was none."],
      "I know it was none. Nobody's going to believe *none*.",
    ],
  },
  {
    id: 'inch.pole', who: 'inch', weight: 5.8, when: { end: 'fell', by: ['scarecrow', 'crow'] },
    lines: [
      "That scarecrow is not six foot.",
      ['pocket', "It's quite tall, from underneath."],
      "It's three foot ten and a pole. *Anybody's* tall on a pole.",
    ],
  },
  {
    id: 'inch.angler', who: 'inch', weight: 5.8, when: { end: 'fell', by: 'angler' },
    lines: [
      "I hear an angler had you on his hook.",
      ['pocket', "I got away."],
      "Then you're a foot long by now. You'll be two foot by Friday. I know how it's done, Pocket.",
    ],
  },
  {
    id: 'inch.sandbag', who: 'inch', weight: 5.8, when: { end: 'fell', by: 'stagehand' },
    lines: [
      ['pocket', "Somebody dropped a sandbag on me."],
      "From how high?",
      ['pocket', "I was underneath it."],
      "They always say that. I've never once had a figure.",
    ],
  },
  {
    id: 'inch.percent', who: 'inch', weight: 5.8, when: { end: 'fell', last: [3, 3] },
    lines: [
      "I've been through your figures, for something encouraging. You got seventy-five per cent of the way.",
      ['pocket', "I know how far I got."],
      "I could do it as a fraction, if that's nicer.",
    ],
  },
  {
    id: 'inch.ruled', who: 'inch', weight: 5.9, when: { best: [1, 1], last: [1, 1] },
    lines: [
      "You crossed a seam. I've ruled a line under it.",
      ['pocket', "What with?"],
      "...A ruler. We needn't go into it.",
    ],
  },
  {
    id: 'inch.wolves', who: 'inch', weight: 5.6, when: { after: 'agnes.wolf' },
    lines: [
      "Dame Agnes says you were brought down by a wolf. She never gave me a length.",
      ['pocket', "Two wolves."],
      "I've put ten foot.",
      ['pocket', "Each."],
    ],
  },

  {
    id: 'inch.wales', who: 'inch', weight: 5.6, when: { after: 'agnes.liedown' },
    lines: [
      "That pull of yours. I've finally thought of something bigger.",
      ['pocket', "What?"],
      "Wales.",
    ],
  },
  {
    id: 'inch.turned', who: 'inch', weight: 4.6, when: { nights: [15], after: 'inch.page', done: false },
    lines: [
      "You've filled the page.",
      ['pocket', "I haven't finished."],
      "No. That's why I've turned over.",
    ],
  },
  {
    id: 'inch.vote', who: 'inch', weight: 4.6, when: { nights: [4], pull: [300] },
    lines: [
      "I've got your best pull down here. It's a very good number. A very good number of what, nobody can tell me.",
      "So we had a vote. The unit of pull is the *pocket*.",
      ['pocket', "Nobody asked me."],
      "You can't vote. You're the unit.",
      "The Button Tin put in ninety-one votes for the button. I've counted it as one.",
      ['narr', "The tin rattles."],
      "There's going to be a letter.",
    ],
  },

  // ---- afterwards
  {
    id: 'inch.fourteen', who: 'inch', weight: 8.4, when: { done: true, after: 'inch.barometer' },
    lines: [
      "Fourteen.",
      ['pocket', "Fourteen what?"],
      "You *know* what.",
    ],
  },
  {
    id: 'inch.chart', who: 'inch', weight: 8.2, when: { done: true },
    lines: [
      "I've ruled a new page. Needles down the side, threads along the top.",
      ['pocket', "What goes in the squares?"],
      "A cross. One for every needle and every thread that have been all the way up together.",
      ['pocket', "That's fifty-six of them."],
      "I know how many it is. I'm a *tape measure*.",
      "I've sharpened the pencil. I'll leave it on the page. There's no hurry.",
    ],
  },
  {
    id: 'inch.tiptoe', who: 'inch', weight: 8, when: { done: true, after: 'inch.door' },
    lines: [
      "I was round her neck. When she rang the number.",
      "They ran out of things to say, for a bit. It went quiet. And then Nell said, *How tall are you now?*",
      ['pocket', "She's thirty-nine."],
      "Linnet said five foot six. She's five foot five and an eighth. I did it myself.",
      ['pocket', "Perhaps she grew."],
      "She was on *tiptoe*, Pocket. I could hear it.",
    ],
  },
  {
    id: 'inch.forks2', who: 'inch', weight: 6.6, when: { done: true, after: 'inch.forks' },
    lines: [
      "Two forks out, last night. She left them both.",
      ['pocket', "Is somebody coming?"],
      "Not yet. She said she wanted to see how it looked.",
    ],
  },

  // ---- barks
  { id: 'inch.bark-mile', who: 'inch', ...BARK, lines: ["They say a miss is as good as a mile. It isn't. I've measured both."] },
  { id: 'inch.bark-give', who: 'inch', ...BARK, lines: ["Give him an inch, they say, and he'll take a mile. I've never taken a mile in my life. I wouldn't know where to put it."] },
  { id: 'inch.bark-about', who: 'inch', ...BARK, lines: ["Mr. Pomfret is eleven inches round. He's asked me to put *about*."] },
  { id: 'inch.bark-take', who: 'inch', ...BARK, lines: ["Somebody said *give or take* in here this afternoon. I've asked them to leave."] },
  { id: 'inch.bark-tail', who: 'inch', ...BARK, lines: ["The cat is thirty-one inches, not counting the tail. I was asked not to count the tail. By the cat."] },
  { id: 'inch.bark-hanging', who: 'inch', ...BARK, lines: ["Sixty-one and three-quarters, this evening. I slept hanging up."] },
  { id: 'inch.bark-decimals', who: 'inch', ...BARK, lines: ["Decimals are how people get away with things."] },
  {
    id: 'inch.bark-metric', who: 'inch', ...BARK,
    lines: [
      "A hundred and fifty-two.",
      ['pocket', "Of what?"],
      "...Centimetres. You could have let me have it.",
    ],
  },
  { id: 'inch.bark-resting', who: 'inch', ...BARK, when: { end: 'fell' }, lines: ["Last night's entry. I've put *resting*."] },
  { id: 'inch.bark-mark', who: 'inch', ...BARK, when: { done: true, after: 'inch.tiptoe' }, lines: ["There's a new mark on the door frame. Five foot six. It isn't accurate. I've let it stand."] },
];

const CAT: Convo[] = [
  {
    id: 'cat.first', who: 'cat', weight: 9,
    lines: [
      ['narr', "The cat is asleep on the quilt. The cat is, to be accurate, most of the quilt."],
      ['pocket', "I need to get in there. I haven't got all night."],
      ['narr', "Pocket has exactly all night. The cat opens one eye, to point this out."],
      ['narr', "Then she moves a paw. It isn't the paw that was in the way."],
    ],
  },
  {
    id: 'cat.pet', who: 'cat', weight: 6, when: { nights: [1] },
    lines: [
      ['narr', "Pocket puts a hand in the fur. It goes in up to the shoulder before it reaches any cat."],
      ['narr', "The purr starts at the far end, and takes a moment to arrive."],
      ['pocket', "That's enough."],
      ['narr', "Nobody stops."],
    ],
  },
  {
    id: 'cat.box', who: 'cat', weight: 3.5, when: { nights: [2] },
    lines: [
      ['narr', "The sewing box is sixteen inches long. The cat is thirty-one. The cat is in the sewing box."],
      ['narr', "Somewhere underneath, Dame Agnes is giving orders."],
      ['pocket', "Out."],
      ['narr', "The cat makes herself comfortable. Something goes ping."],
    ],
  },
  {
    id: 'cat.gordon', who: 'cat', weight: 4, when: { nights: [3] },
    lines: [
      ['narr', "There's a slip of paper tied to the cat's collar. IS THIS ANYBODY'S CAT? WE CALL HIM GORDON."],
      ['pocket', "Gordon."],
      ['narr', "The cat doesn't look round. One ear does."],
    ],
  },
  {
    id: 'cat.gull', who: 'cat', weight: 3.5, when: { nights: [4] },
    lines: [
      ['narr', "There's a gull on the windowsill. The cat is making the noise."],
      ['pocket', "What would you do with it if you got it?"],
      ['narr', "The gull turns round. It's much bigger than it looked from the back. It taps on the glass, twice."],
      ['narr', "The cat remembers that she's asleep."],
    ],
  },
  {
    id: 'cat.stretch', who: 'cat', weight: 3.8, when: { nights: [4], after: 'inch.first' },
    lines: [
      ['narr', "The cat is lying on Inch."],
      ['inch', "Thirty-one inches. I can confirm it."],
      ['narr', "The cat stretches."],
      ['inch', "...Thirty-*eight*."],
    ],
  },
  {
    id: 'cat.again', who: 'cat', weight: 3.7, when: { nights: [5], after: 'tin.first' },
    lines: [
      ['narr', "The cat has got hold of a button, and is batting it up and down the tray."],
      ['tin', "Help."],
      ['narr', "It goes past. It comes back."],
      ['tin', "*Help.*"],
      ['narr', "She stops, and looks at it, with her head on one side."],
      ['tin', "...Again."],
    ],
  },
  {
    id: 'cat.dish', who: 'cat', weight: 3.4, when: { nights: [7] },
    lines: [
      ['narr', "It's past teatime. The cat is sitting next to an empty dish, looking at Pocket."],
      ['pocket', "I'm a doll. I can't work a tin-opener."],
      ['narr', "The cat goes on looking. She's heard that one before."],
    ],
  },
  {
    id: 'cat.boot', who: 'cat', weight: 5.6, when: { nights: [2], end: 'fell' },
    lines: [
      ['narr', "The cat puts something down in front of Pocket. It's a boot. It's Pocket's boot."],
      ['pocket', "Thank you."],
      ['narr', "The cat steps back, to give it a chance to run."],
    ],
  },
  {
    id: 'cat.scruff', who: 'cat', weight: 5.6, when: { nights: [5], end: 'fell', after: 'cat.boot' },
    lines: [
      ['pocket', "My collar's wet. There are tooth marks in it."],
      ['narr', "The cat is looking at the wall. It's a very good wall."],
      ['pocket', "Did you carry me home?"],
      ['narr', "The cat begins to wash, starting at the end furthest from the question."],
    ],
  },
  {
    id: 'cat.outwards', who: 'cat', weight: 5.65, when: { end: 'fell', by: 'gull' },
    lines: [
      ['narr', "Pocket smells of gull. The cat goes over her carefully, one boot at a time."],
      ['pocket', "It was bigger than you."],
      ['narr', "The cat sits down next to her, facing outwards."],
    ],
  },

  // ---- what she knows
  {
    id: 'cat.whisker', who: 'cat', weight: 5.7, when: { nights: [2], full: [0, 0] },
    lines: [
      ['narr', "There's an inch of red thread on the cat's chin."],
      ['pocket', "That's mine. Where did you get it?"],
      ['narr', "The cat looks at Mr. Unwin."],
      ['narr', "Then she looks at the window, as if she'd meant the window."],
    ],
  },
  {
    id: 'cat.moths', who: 'cat', weight: 5.7, when: { nights: [3], full: [0, 0], after: 'cat.whisker' },
    lines: [
      ['pocket', "You're on that quilt all day. You must have seen them."],
      ['narr', "The cat waits."],
      ['pocket', "The moths. How many were there?"],
      ['narr', "The cat shuts both eyes."],
      ['pocket', "That many."],
    ],
  },
  {
    id: 'cat.warm', who: 'cat', weight: 5.7, when: { nights: [6], full: [0, 0], after: 'cat.moths' },
    lines: [
      ['narr', "There are two warm places on the quilt. The cat is in one of them."],
      ['pocket', "You've been moving about."],
      ['narr', "The cat hasn't moved since breakfast, and would like that noted."],
    ],
  },
  {
    id: 'cat.crackle', who: 'cat', weight: 4.5, when: { nights: [5], done: false },
    lines: [
      ['narr', "The cat puts her chin down on top of Pocket. It's a heavy chin. Something in Pocket crackles."],
      ['pocket', "That's just stuffing."],
      ['narr', "The cat lifts her chin, and puts it down again. It crackles."],
      ['pocket', "*Stuffing*."],
      ['narr', "The cat does it once more, with her head on one side."],
    ],
  },
  {
    id: 'cat.turn', who: 'cat', weight: 8, when: { full: [1, 1], words: [0, 0] },
    lines: [
      ['pocket', "You knew."],
      ['narr', "The cat is lying where she always lies."],
      ['pocket', "You're here every day. She does it *round* you."],
      ['narr', "The cat looks at Pocket. She doesn't look at the window, or the wall."],
      ['narr', "After a while she gets up, turns round, and lies down again with a gap in the middle. It's about the size of a doll."],
    ],
  },
  {
    id: 'cat.hand', who: 'cat', weight: 6, when: { full: [1], after: 'cat.turn', done: false },
    lines: [
      ['pocket', "What does she do with the other hand? While she's doing it."],
      ['narr', "The cat puts her head down."],
      ['narr', "Between her ears there's a place where the fur has been stroked quite flat."],
    ],
  },
  {
    id: 'cat.wick', who: 'cat', weight: 4, when: { full: [1], after: 'wick.first' },
    lines: [
      ['narr', "Wick is going round the lamp. The cat's head is going round with him."],
      ['pocket', "No."],
      ['narr', "The cat's back end begins to waggle."],
      ['pocket', "He's a *guest*."],
      ['narr', "The cat lies down on both her front paws, where she can keep an eye on them."],
    ],
  },
  {
    id: 'cat.card', who: 'cat', weight: 8, when: { words: [1, 1] },
    lines: [
      ['narr', "There's red thread on a card, pinned to the quilt. The loose end is moving in the draught."],
      ['narr', "The cat is sitting eight inches away from it. She has been there all day, and she hasn't touched it."],
      ['pocket', "Good girl."],
      ['narr', "One whisker is shaking."],
    ],
  },
  {
    id: 'cat.glasses', who: 'cat', weight: 8, when: { words: [2, 2] },
    lines: [
      ['narr', "The cat is lying on the last square. The word is still in it."],
      ['pocket', "There's something under you."],
      ['narr', "It's a pair of glasses. Nell has been looking for them since three o'clock."],
      ['narr', "The cat yawns. It's a very large yawn. It goes on until the subject has changed."],
    ],
  },
  {
    id: 'cat.wash', who: 'cat', weight: 8, when: { words: [3, 3] },
    lines: [
      ['narr', "Pocket sits down against the cat, with her back to the quilt."],
      ['pocket', "I'm fine."],
      ['narr', "The cat puts a paw on her, to hold her still, and starts on her hair."],
      ['pocket', "I said I'm *fine*."],
      ['narr', "The cat does the other side."],
    ],
  },
  {
    id: 'cat.hall', who: 'cat', weight: 8, when: { words: [4, 4] },
    lines: [
      ['narr', "The cat isn't asleep. She only looks it. One of her ears is turned to the hall, where the telephone is."],
      ['pocket', "It doesn't do anything."],
      ['narr', "The cat goes on listening, the way she listens to the gap under the cooker."],
      ['narr', "Pocket sits down next to her, and listens too. It's quite warm there."],
    ],
  },
  {
    id: 'cat.last', who: 'cat', weight: 8, when: { words: [5, 5], done: false },
    lines: [
      ['narr', "The cat is lying on the last square. Nobody has ever got her off anything."],
      ['pocket', "I need to get in there. Tonight."],
      ['narr', "The cat thinks about it. Then she moves a paw."],
      ['narr', "Then, one at a time, she moves the other three."],
    ],
  },
  {
    id: 'cat.snore', who: 'cat', weight: 8, when: { done: true },
    lines: [
      ['narr', "The cat is asleep on the quilt. Nobody has unpicked anything round her all day."],
      ['narr', "She has both ears down. It turns out she snores."],
      ['pocket', "Leave her."],
    ],
  },

  // ---- barks
  { id: 'cat.bark-asleep', who: 'cat', ...BARK, lines: [['narr', "The cat is asleep. The quilt is underneath her. Nothing can be done about either."]] },
  { id: 'cat.bark-lamp', who: 'cat', ...BARK, lines: [['narr', "The cat has found the only patch of lamplight, and is using all of it."]] },
  { id: 'cat.bark-stairs', who: 'cat', ...BARK, lines: [['narr', "Somebody goes past in the hall. The cat's ears follow them all the way to the stairs, and come back by themselves."]] },
  { id: 'cat.bark-evening', who: 'cat', ...BARK, lines: [['narr', "Pocket says good evening. The cat says nothing, at some length."]] },
  { id: 'cat.bark-behind', who: 'cat', ...BARK, lines: [['narr', "The cat is looking at something just behind Pocket. There is nothing just behind Pocket."], ['pocket', "Stop it."]] },
  { id: 'cat.bark-first', who: 'cat', ...BARK, lines: [['narr', "The cat is lying on something somebody wants. She was here first. She has always been here first."]] },
  { id: 'cat.bark-moment', who: 'cat', ...BARK, lines: [['narr', "The cat holds up one paw. In a moment. She goes back to washing."]] },
  { id: 'cat.bark-tail', who: 'cat', ...BARK, lines: [['narr', "The cat's tail is lying across Mr. Pomfret. It's nothing to do with her."]] },
];

export const HUB_B: Convo[] = [...REEL, ...INCH, ...CAT];
