// Evenings with Mr. Unwin (seam ripper, apologises), Wick (clothes moth, from the first full night) and the Button Tin (chorus).
// A plain string is spoken by the owner of the conversation. Read docs/WRITING.md before touching a line.
//
// Weights, as run/meta.ts uses them (strict priorities): 9 first meetings and the confession; 8 the evening after a story turn; 7 and a bit
// what nobody should miss, several an evening if need be, in the order they should be heard; below 7 the slow work and last night, one an
// evening, best first. Before the first full night Mr. Unwin's rarer remarks about last night are 7.6, or his arc would always drown them out.
//
// Running threads, so nobody breaks one by accident:
//  - Mr. Unwin never tells a lie. Before the first full night everything he says is true, and most of it is a confession.
//  - The sorry he leaves with her:    first ... used. ("That one did.")
//  - What he knows about unpicking:   letout, stitch, eel, amount. Every one of them is a slip.
//  - Something in the diary:          diary > tie. She said she would run whoever it was through the middle.
//  - The heap he stands in front of:  heap > least. It is drawn beside him (art/box.ts): this morning's snips, some of them red.
//  - The little red ball:             ball > linnet. It is there to protect the cloth from him. For LINNET Nell used him that side up.
//  - The needle packet:               confession > packet > fourwords. Two sides, one side, four words.
//  - What her hands do:               linnet, round, doorstep, finger. "I'd just been put down" (table) comes back in tea.
//  - Who mends Pocket:                tea > plums, careful. She has been awake for it once (story.ts). He has been awake for all of them.
//  - Not going easy:                  favour > (easy) ... welcome. The one time anybody thanks a seam ripper. Nobody can lose the last fight, so
//                                     'easy' is for somebody who walked out of it.
//  - Letting people out:              letout ... guesses, and the waistband bark. The mornings: mornings, amount, sunrise > near ... toast.
//  - Wick only eats what nobody's wearing: scarf > (march) ... worn, holes. He is ashamed of his mother until 'sleeve'.
//  - Grown moths have no mouths:      sleeve > mouth. The one you can see on him is a marking.
//  - Wick and the lamp:               lamp > touched, nell ... allnight, friends. She is never 'the lamp' to him, she is Lamp.
//  - "When I'm brave" (wick.vests) is Linnet's phrase, from the note. Nobody in the box has read the note. It is a coincidence.
//  - The tin votes on things:         moths, biscuits > humming ... keep. Raymond is Pocket's black eye. A button alone says 'I', and is serious.
//  - The peppermint:                  census > peppermint. The lid: lid ... opened.
//  - Linnet left notes:               tin.notes. The only place anybody says so. Leave it sounding like nothing.
//
// Shared with other files, so change both or neither: the coat that came back is btn.sevenforsix and btn.letout, "not known at this address";
// tin.christening is btn.christening, tin.peppermint is btn.peppermint, tin.warm is btn.wintercoat, the big green one is btn.schoolcoat, and
// ninety-one is inch.vote. wick.mouth answers inch.apology, unwin.goodmorning answers inch.morning2, unwin.queue is waiting for reel.allright,
// and unwin.blunt went to see pomfret.strawberry. unwin.loose is where he offers the loose threads (looseThreads in app/neighbours.ts).
import type { Convo, Line } from './types.ts';
import { PUPPETEER, SMOTHER } from './hub_a.ts';

const pocket = (text: string): Line => ['pocket', text];
const wick = (text: string): Line => ['wick', text];
const agnes = (text: string): Line => ['agnes', text];
const narr = (text: string): Line => ['narr', text];

/** Best single pull of a night that the whole table felt. The same number as in hub_a. */
const BIG = 1200;

const UNWIN: Convo[] = [
  // ------------------------------------------------------------------ before anybody knows
  {
    id: 'unwin.first', who: 'unwin', when: { full: [0, 0] }, weight: 9,
    lines: [
      "Good evening, Miss Pocket. Unwin. We have met, but one doesn't like to presume.",
      pocket("I know who you are, Mr. Unwin."),
      "Yes. I'm so sorry.",
      pocket("What for?"),
      "Might I just leave it with you, miss? Then it's there if you need it.",
    ],
  },
  {
    id: 'unwin.letout', who: 'unwin', when: { full: [0, 0], after: 'unwin.first' }, weight: 7.05,
    lines: [
      pocket("You've never said what it is you do."),
      "I'm a seam ripper, miss. I know how it sounds. I let people out.",
      "They have a nice Christmas, and they come in, and I let them out. There was a Friar Tuck I used to see every Monday.",
      pocket("There aren't any friars now."),
      "No, miss. But she always finds something for me. First thing, as a rule.",
    ],
  },
  {
    id: 'unwin.mornings', who: 'unwin', when: { nights: [2], full: [0, 0], after: 'unwin.first' }, weight: 7,
    lines: [
      "Rough night, miss?",
      pocket("I've had worse."),
      "I find the mornings worse.",
      pocket("What's wrong with the mornings?"),
      "I'm so often in them.",
    ],
  },
  {
    id: 'unwin.diary', who: 'unwin', when: { nights: [3], full: [0, 0], after: 'unwin.first' }, weight: 7,
    lines: [
      pocket("When I find whatever's doing it, I'm going to run it through."),
      "With the needle, miss?",
      pocket("With the needle."),
      "Would that be anywhere in particular?",
      pocket("The middle."),
      "Thank you. One likes to have it in the diary.",
    ],
  },
  {
    id: 'unwin.heap', who: 'unwin', when: { nights: [4], full: [0, 0], after: 'unwin.first' }, weight: 7,
    lines: [
      pocket("You're standing in front of something."),
      "I'd hoped I was standing in front of all of it, miss.",
      pocket("It's thread. It's all the bits. You've swept them up."),
      "It seemed the least I could do.",
      pocket("That's good of you."),
      "I do wish you wouldn't, miss.",
    ],
  },
  {
    id: 'unwin.heart', who: 'unwin', when: { nights: [5], full: [0, 0], after: 'unwin.first' }, weight: 7,
    lines: [
      "Forgive me for staring, miss. It's the job. One looks at a seam and thinks, now, how would that come out.",
      pocket("You're looking at my heart."),
      "Yes. That's what's so odd. I look at that one and I think, I do hope it holds.",
      pocket("It's sewn shut. I don't like to pry."),
      "No, miss. I do it for a living, and I can't say I like it either.",
    ],
  },
  {
    id: 'unwin.anyway', who: 'unwin', when: { nights: [6], full: [0, 0], after: 'unwin.first' }, weight: 7,
    lines: [
      pocket("When it's finished it'll be posted. And I'll be in it."),
      "I shall be very sorry to see you go, miss.",
      pocket("You're sorry about everything."),
      "Yes. But I'd have said that one anyway.",
    ],
  },
  {
    id: 'unwin.stitch', who: 'unwin', when: { nights: [8], full: [0, 0], after: 'unwin.first' }, weight: 7,
    lines: [
      "That was a very fine piece of work you did by the garden wall, miss.",
      pocket("I didn't think anybody had looked."),
      "I went over every stitch.",
      pocket("Nobody's ever said."),
      "No.",
      "I do wish I'd had longer with it, miss.",
    ],
  },
  {
    id: 'unwin.sunrise', who: 'unwin', when: { full: [0, 0], best: [3] }, weight: 7.9,
    lines: [
      "You're getting very near the top, miss. I wonder if I might say a word about sunrises.",
      pocket("What about them?"),
      "I shouldn't stay for it. I've seen a good many. They're not what one hopes.",
      pocket("It's a *sunrise*."),
      "You'll be tired, I expect. I expect you'll want to come straight home.",
    ],
  },
  {
    id: 'unwin.ball', who: 'unwin', when: { nights: [7], full: [0, 0], after: 'unwin.first' }, weight: 7,
    lines: [
      pocket("What's the red ball for? On your short side."),
      "It's to protect the cloth, miss.",
      pocket("What from?"),
      "Well. Me.",
    ],
  },
  {
    id: 'unwin.cat', who: 'unwin', when: { nights: [2], full: [0, 0], after: 'unwin.first' }, weight: 5.9,
    lines: [
      pocket("You just said sorry to the cat."),
      "She was sitting on me, miss.",
      pocket("Then *she* should say sorry."),
      "I don't think she's had the practice.",
    ],
  },
  {
    id: 'unwin.point', who: 'unwin', when: { nights: [5], full: [0, 0], after: 'unwin.first' }, weight: 5.8,
    lines: [
      pocket("You could come with me. You've got a point on you."),
      "I have, miss. It faces the wrong way.",
    ],
  },
  {
    id: 'unwin.hem', who: 'unwin', when: { nights: [6], done: false, after: 'unwin.first' }, weight: 5.75,
    lines: [
      pocket("Don't you ever put anything together?"),
      "Once, miss. She'd run out of pins, so she laid me across a hem to hold it.",
      pocket("How long for?"),
      "Eleven minutes. I didn't breathe.",
    ],
  },

  // ---- last night, before anybody knows
  {
    id: 'unwin.knot', who: 'unwin', when: { full: [0, 0], pull: [BIG] }, weight: 6.2,
    lines: [
      "That was a very fine knot last night, miss. That must have been twenty minutes.",
      pocket("It was one pull. It took about a second."),
      "To do *up*. Yes.",
    ],
  },
  {
    id: 'unwin.strings', who: 'unwin', when: { nights: [2], full: [0, 0], by: PUPPETEER, after: 'unwin.first' }, weight: 7.6,
    lines: [
      pocket("It had strings on everything. Dozens of them."),
      "*Dozens*, miss?",
      pocket("All pulled tight."),
      narr("Mr. Unwin has to look at the wall for a moment."),
      "Oh, I *should* have enjoyed that.",
    ],
  },
  {
    id: 'unwin.scissors', who: 'unwin', when: { nights: [2], full: [0, 0], end: 'fell', by: ['snippet', 'shears', 'blade'], after: 'unwin.first' }, weight: 7.6,
    lines: [
      pocket("Scissors got me."),
      "I'm so sorry. We're related, miss. On the blade side.",
      pocket("Do you see much of them?"),
      "They send a card at Christmas. It's always a snowflake.",
    ],
  },
  {
    id: 'unwin.sun', who: 'unwin', when: { nights: [2], full: [0, 0], end: 'dawn', after: 'unwin.first' }, weight: 7.6,
    lines: [
      "I'm so sorry about the sun, miss.",
      pocket("That's not your fault."),
      "No. *That* one isn't.",
    ],
  },
  {
    id: 'unwin.eel', who: 'unwin', when: { nights: [2], full: [0, 0], end: 'fell', by: ['conger', 'conger-hump'], after: 'unwin.first' }, weight: 7.6,
    lines: [
      pocket("There's an eel down there made of running stitch."),
      "Oh, they're quite straightforward, miss. One goes in at one end and out at the other, and the whole thing comes away.",
      pocket("How do you know that?"),
      "...One reads.",
    ],
  },
  {
    id: 'unwin.wish', who: 'unwin', when: { nights: [2], end: 'fell', by: 'wishbone', done: false, after: 'unwin.first' }, weight: 6.95,
    lines: [
      "A wishbone, miss. I do hope you got your wish.",
      pocket("I wished it would stop."),
      "Ah. One isn't supposed to say.",
    ],
  },
  {
    id: 'unwin.table', who: 'unwin', when: { nights: [2], full: [0, 0], end: 'fell', after: 'unwin.first' }, weight: 6.1,
    lines: [
      "I saw you on the table this morning, miss. You looked very peaceful. Both halves.",
      pocket("What were you doing on the table?"),
      "I'd just been put down.",
    ],
  },
  {
    id: 'unwin.amount', who: 'unwin', when: { nights: [3], full: [0, 0], last: [1], after: 'unwin.first' }, weight: 6.15,
    lines: [
      "You'll forgive my sitting down, miss. There was rather a lot of it this morning.",
      pocket("A lot of what?"),
      "...Morning.",
    ],
  },

  // ------------------------------------------------------------------ the evening after the sunrise
  {
    id: 'unwin.confession', who: 'unwin', when: { full: [1], done: false }, weight: 9,
    lines: [
      "Miss Pocket. I believe there's been some overlap between us, as regards the quilt.",
      pocket("I saw you."),
      "Yes. I'd hoped it might have been the light.",
      pocket("Did you unpick it?"),
      "I was present, miss. At the unpicking. I was extremely present.",
      pocket("Say it or don't say it."),
      "I should like to say that a degree of unpicking took place, and that some of it may have been in the region of me.",
      narr("She's gone by 'region'. He has the rest written out on a needle packet. Both sides."),
    ],
  },

  // ------------------------------------------------------------------ not speaking
  {
    id: 'unwin.least', who: 'unwin', when: { done: false, after: ['unwin.heap', 'unwin.confession'], before: 'unwin.fourwords' }, weight: 6.95,
    lines: [
      pocket("You used to sweep up."),
      "It seemed the least I could do, miss.",
      pocket("It was."),
    ],
  },
  {
    id: 'unwin.tie', who: 'unwin', when: { done: false, after: ['unwin.diary', 'unwin.confession'], before: 'unwin.fourwords' }, weight: 6.97,
    lines: [
      narr("Mr. Unwin has straightened his tie. He's standing very upright."),
      "I believe we had something in the diary, miss.",
      pocket("Did we?"),
      "The middle, I think it was.",
      narr("Pocket looks at the needle. Then she looks at the middle."),
      pocket("I'm busy tonight."),
      "Of course, miss. Whenever suits.",
    ],
  },
  {
    id: 'unwin.queue', who: 'unwin', when: { done: false, after: 'unwin.confession', before: 'reel.allright' }, weight: 6.96,
    lines: [
      "I've been round to see everybody, miss. To apologise.",
      pocket("What did they say?"),
      "Dame Agnes said, 'Noted.' Mr. Pomfret asked me if I'd eaten.",
      pocket("And Reel?"),
      "She's going to think about it. She's still on green. I'm after green.",
    ],
  },
  {
    id: 'unwin.packet', who: 'unwin', when: { words: [1], done: false, after: 'unwin.confession', before: 'unwin.fourwords' }, weight: 7.5,
    lines: [
      "I've cut it down, miss. What I was going to say. It was both sides of a needle packet, and now it's one.",
      pocket("Go on, then."),
      "'With reference to the mornings of the...' And then there's a list of dates.",
      pocket("How long's the list?"),
      "That *is* the side, miss.",
      pocket("You wrote down every single one."),
      "It seemed rude not to.",
    ],
  },
  {
    id: 'unwin.near', who: 'unwin', when: { words: [0, 4], done: false, after: ['unwin.sunrise', 'unwin.confession'] }, weight: 6.45,
    lines: [
      pocket("When you told me not to stay for the sunrise. That was you telling me."),
      "It was as near as I could get, miss.",
      pocket("It wasn't very near."),
      "No. It felt a good deal nearer at the time.",
    ],
  },
  {
    id: 'unwin.warm', who: 'unwin', when: { words: [0, 4], done: false, after: 'unwin.confession' }, weight: 6.6,
    lines: [
      pocket("What's it like? In the hand."),
      "She holds me very lightly, miss. As one would a thermometer. There's a place on me worn pale, for her thumb.",
      pocket("That isn't what I asked."),
      "...It's warm. I'd so much rather it weren't.",
    ],
  },
  {
    id: 'unwin.blunt', who: 'unwin', when: { words: [0, 4], done: false, after: 'unwin.confession' }, weight: 6.55,
    lines: [
      pocket("You could have gone blunt."),
      "I did, miss. One winter. I leaned on the edge of the tray every night till I couldn't have got through butter.",
      "And she put me in to see Mr. Pomfret's strawberry. I came out like a razor.",
      pocket("He never said."),
      "No. I've always thought that was very good of him.",
    ],
  },

  // ------------------------------------------------------------------ LINNET
  {
    id: 'unwin.linnet', who: 'unwin', when: { words: [1, 1] }, weight: 8,
    lines: [
      "I took your word out this morning, miss. I'd rather you had it from me.",
      pocket("I saw."),
      "She turned me over. She did the whole of it with the ball.",
      pocket("What difference does that make?"),
      "Nothing was cut. And she began at the T, so it was still most of a name at half past ten.",
      pocket("...Was it a good L?"),
      "It was a lovely L, miss. We were a long time over the L.",
    ],
  },
  {
    id: 'unwin.loose', who: 'unwin', when: { words: [1], done: false, after: 'unwin.confession' }, weight: 7.05,
    lines: [
      "If it were any use to you, miss, I could leave a thread or two hanging. It does all come apart so much faster.",
      pocket("Why would I want that?"),
      "I can't think, miss. But it's the one thing I'm any good at.",
      pocket("Leave one, then. We'll see."),
    ],
  },

  // ------------------------------------------------------------------ the question mark
  {
    id: 'unwin.round', who: 'unwin', when: { words: [2, 2] }, weight: 8,
    lines: [
      "I wasn't wanted this morning. Not for your square, miss. When we came to it we went round.",
      pocket("You went *round* it."),
      "The way one hoovers round somebody who's dropped off.",
      "Then she had a look over her shoulder, and did the question mark.",
      "And after that there were four more we went round. I didn't like to say anything."
    ],
  },
  {
    id: 'unwin.fourwords', who: 'unwin', when: { words: [2], done: false, after: 'unwin.confession' }, weight: 7.4,
    lines: [
      "I've got it down to four words, miss.",
      pocket("Go on."),
      "I undid your work.",
      pocket("That's four."),
      "There was a 'regrettably'. I unpicked it.",
      pocket("It's better without."),
    ],
  },
  {
    id: 'unwin.why', who: 'unwin', when: { words: [2], done: false, after: 'unwin.fourwords' }, weight: 7.2,
    lines: [
      pocket("Why does she do it?"),
      "She posted a coat once, miss. It came back.",
      pocket("This isn't a coat."),
      "No, miss. But it can't come back if it hasn't gone.",
    ],
  },
  {
    id: 'unwin.shoulders', who: 'unwin', when: { words: [2], done: false, after: 'unwin.fourwords' }, weight: 6.8,
    lines: [
      narr("Dame Agnes has come right across the tray. She hasn't had a word for Mr. Unwin since it came out."),
      agnes("Shoulders, Unwin."),
      "I beg your pardon, Dame Agnes?",
      agnes("You're slouching. Don't say sorry. Stand up."),
      narr("He stands up. He's much taller than anybody remembered."),
    ],
  },
  {
    id: 'unwin.finger', who: 'unwin', when: { done: false, after: 'unwin.fourwords' }, weight: 6.7,
    lines: [
      "You know where that tune of hers stops, miss.",
      pocket("Everybody knows where it stops."),
      "It goes on a bit, in her finger. She taps the rest of it on my handle.",
      pocket("So you know how it ends."),
      "Only how long it is. I've never been told the notes.",
    ],
  },

  // ------------------------------------------------------------------ NO
  {
    id: 'unwin.quicker', who: 'unwin', when: { words: [3, 3] }, weight: 8,
    lines: [
      pocket("She said no."),
      "She had me in her hand, miss. Right over it.",
      pocket("So?"),
      "So she put me down, and went and looked for a needle. I'd have been a great deal quicker.",
    ],
  },
  {
    id: 'unwin.tea', who: 'unwin', when: { words: [3], done: false, after: 'unwin.confession' }, weight: 7.4,
    lines: [
      pocket("She undoes everything."),
      "Not everything, miss.",
      pocket("Name one thing."),
      "You came home on Tuesday in four pieces.",
      narr("Pocket looks down at herself. There's one of her."),
      "She puts me down, and she picks you up. The same hand, miss, every morning. Her tea goes stone cold.",
      pocket("She lets her *tea* go cold?"),
    ],
  },
  {
    id: 'unwin.plums', who: 'unwin', when: { done: false, after: 'unwin.tea' }, weight: 6.9,
    lines: [
      "She talks to you, you know. While she's sewing you up.",
      "This morning it was plums. They've gone up again, and who do they think they are.",
      pocket("What did I say?"),
      "You were face down, miss. She took it that you agreed.",
    ],
  },

  // ------------------------------------------------------------------ I CAN'T
  {
    id: 'unwin.apostrophe', who: 'unwin', when: { words: [4, 4] }, weight: 8,
    lines: [
      "I was called back twice today, miss, after we'd finished. It was the apostrophe. She would keep putting it in backwards. So out it came, and she had another go.",
      pocket("You sound pleased."),
      "They were *mistakes*, miss. Just ordinary mistakes. I can't tell you how nice it was.",
    ],
  },
  {
    id: 'unwin.careful', who: 'unwin', when: { words: [4], done: false, after: 'unwin.tea' }, weight: 7.3,
    lines: [
      pocket("All those nights I thought it just wore off. You could have told me who was doing it."),
      "I very nearly did, miss. Twice.",
      pocket("*Very nearly.*"),
      "I was afraid you'd start being careful.",
    ],
  },
  {
    id: 'unwin.doorstep', who: 'unwin', when: { words: [4], done: false, after: 'unwin.confession' }, weight: 7.2,
    lines: [
      "When she thinks there's nobody looking, miss, her hands do up a coat.",
      pocket("What coat?"),
      "There isn't one. It's only her hands, doing it. A small coat, to go by the height. And then they give it a pat, low down on the left.",
      pocket("That's to see if I'm in."),
    ],
  },

  // ------------------------------------------------------------------ I'M FINE
  {
    id: 'unwin.under', who: 'unwin', when: { words: [5], done: false }, weight: 8,
    lines: [
      "I've had most of this house apart at one time or another, miss. Curtains. Cuffs. Half a bishop. I've never once got under that.",
      pocket("'I'm fine.'"),
      "There's no end to it. One needs an end, to start from.",
    ],
  },
  {
    id: 'unwin.favour', who: 'unwin', when: { words: [5], done: false }, weight: 8.1,
    lines: [
      narr("Mr. Unwin is looking at her. He usually looks at the floor beside her."),
      "I should like to ask you a favour, miss. I haven't done it before, so I may get it wrong.",
      pocket("Go on."),
      "She'll come down herself, now. And I'll be in her hand.",
      pocket("I know."),
      "I'm extremely good, miss. And we've been getting on so well. You'll be tempted to go easy.",
      pocket("And?"),
      "I'd be obliged to you if you didn't.",
    ],
  },
  {
    id: 'unwin.used', who: 'unwin', when: { words: [5], done: false, after: ['unwin.first', 'unwin.favour'] }, weight: 7.1,
    lines: [
      pocket("That sorry you left with me."),
      "Yes, miss?",
      pocket("I've used it."),
      "Would you care for another?",
      pocket("No. That one did."),
    ],
  },
  {
    id: 'unwin.easy', who: 'unwin', when: { words: [5], last: [4], by: 'gave-up', done: false, after: 'unwin.favour' }, weight: 8.2,
    lines: [
      "You came away early, miss.",
      pocket("I was tired."),
      "You had a clear run at my neck, and you went round it.",
      pocket("I slipped."),
      "I'm so sorry, miss. But I did *ask*.",
    ],
  },
  {
    id: 'unwin.elbow', who: 'unwin', when: { end: 'fell', done: false, after: 'unwin.tea' }, weight: 5.4,
    lines: [
      "Twenty-three stitches this morning, miss. And she went over the elbow twice.",
      pocket("Did she say anything?"),
      "'What *do* you get up to?' She never waits for an answer. It seems such a waste. You'd have a very good one.",
    ],
  },

  // ---- in between, once they are speaking
  {
    id: 'unwin.goodmorning', who: 'unwin', when: { done: false, after: 'inch.morning2' }, weight: 5.2,
    lines: [
      "Inch and I have got past 'good morning', miss.",
      pocket("What comes after it?"),
      "'Mild.' I said that it was. We've both had to sit down.",
    ],
  },

  // ------------------------------------------------------------------ afterwards
  {
    id: 'unwin.welcome', who: 'unwin', when: { done: true }, weight: 8,
    lines: [
      "I caught your coat, miss. The heart. I've been trying to think how to put it.",
      pocket("Thank you."),
      narr("He has eleven drafts. None of them allows for this."),
      pocket("This is where you say 'you're welcome'."),
      "...You're welcome, miss. I've only ever heard it done.",
    ],
  },
  {
    id: 'unwin.ends', who: 'unwin', when: { done: true, later: 'unwin.welcome' }, weight: 7.7,
    lines: [
      "I've tied all the ends together, miss. It made a ball.",
      pocket("What's it for?"),
      "It isn't *for* anything. I'd never made something before.",
      pocket("Can you spare any?"),
      "I could leave you some hanging. Up to ten, once you've the knack. It would make everything a good deal worse.",
      pocket("Go on, then."),
    ],
  },
  {
    id: 'unwin.guesses', who: 'unwin', when: { done: true, after: 'unwin.why' }, weight: 7,
    lines: [
      "I was got out this morning, miss. I thought, here we go again. But it was that coat.",
      pocket("The one that came back."),
      "We'd been letting it out every few winters, to be on the safe side. Now she's *asked*. We took out twenty years of guesses.",
      pocket("That's a lot of guesses."),
      "There's rather less of her than we'd been allowing for.",
    ],
  },
  {
    id: 'unwin.toast', who: 'unwin', when: { done: true, after: ['unwin.mornings', 'unwin.welcome'] }, weight: 6.5,
    lines: [
      pocket("How was the morning?"),
      "I wasn't wanted, miss. So I sat and had a look at it.",
      pocket("And?"),
      "Did you know there's *toast*?",
    ],
  },

  // ------------------------------------------------------------------ in passing
  { id: 'unwin.b.met', who: 'unwin', when: { full: [0, 0] }, again: true, lines: ["Good evening. Unwin. We've met."] },
  { id: 'unwin.b.edge', who: 'unwin', when: { done: false }, again: true, lines: ["Mind the edge, miss. And the other edge. And, if I may, me."] },
  { id: 'unwin.b.lampside', who: 'unwin', again: true, lines: ["I've left you the lamp side of the tray, miss. I was only keeping it warm."] },
  { id: 'unwin.b.draught', who: 'unwin', again: true, lines: ["There's a draught this evening. I've looked into it, miss, and it isn't me."] },
  { id: 'unwin.b.pin', who: 'unwin', again: true, lines: ["I apologised to the wrong pin this afternoon. I've had to go back and start again."] },
  { id: 'unwin.b.wall', who: 'unwin', again: true, lines: ["I've pointed myself at the wall, miss. One can't be too careful."] },
  { id: 'unwin.b.afteryou', who: 'unwin', again: true, lines: ["I said 'after you' to a drawing pin at four o'clock. We're both still here, miss."] },
  { id: 'unwin.b.sneeze', who: 'unwin', again: true, lines: ["Somebody sneezed, and I said sorry, and they said 'bless you'. I think it was meant to go the other way about."] },
  { id: 'unwin.b.along', who: 'unwin', again: true, lines: ["I was asked to move along, miss, and I've moved along. I do hope it was this way."] },
  { id: 'unwin.b.quite', who: 'unwin', when: { after: 'unwin.confession', before: 'unwin.fourwords', done: false }, again: true, lines: ["Good evening, Miss Pocket.", narr("Pocket is looking at the lamp."), "Quite right, miss."] },
  { id: 'unwin.b.hook', who: 'unwin', when: { after: 'unwin.fourwords' }, again: true, lines: ["Only two sorries today, miss. One was to a hook and eye, so strictly it's three."] },
  { id: 'unwin.b.look', who: 'unwin', when: { after: 'unwin.plums' }, again: true, lines: ["'And you needn't look at me like that,' she said, this morning. You were face down, miss."] },
  { id: 'unwin.b.rain', who: 'unwin', when: { after: 'unwin.plums' }, again: true, lines: ["She asked you this morning if you thought it would rain, miss. She left quite a long gap."] },
  { id: 'unwin.b.guttering', who: 'unwin', when: { after: 'unwin.plums' }, again: true, lines: ["It was next door's guttering this morning. You never turned a hair, miss."] },
  { id: 'unwin.b.waistband', who: 'unwin', when: { done: true }, again: true, lines: ["A waistband today, miss. He's had a very nice Christmas."] },
  { id: 'unwin.b.lefton', who: 'unwin', when: { done: true }, again: true, lines: ["I've had nothing to be sorry for since the weekend. I keep thinking I've left something on."] },
];

const WICK: Convo[] = [
  // ------------------------------------------------------------------ arriving
  {
    id: 'wick.first', who: 'wick', when: { full: [1] }, weight: 9,
    lines: [
      "I've come to give myself up.",
      pocket("What for?"),
      "They said it was moths. I'm moths.",
      pocket("It wasn't moths. I saw who it was."),
      "Are you sure? Only I was really hungry on Thursday.",
      narr("Then he sees the lamp."),
      "...Who's *that*?",
    ],
  },
  {
    id: 'wick.lamp', who: 'wick', when: { after: 'wick.first' }, weight: 7.3,
    lines: [
      "What's her name?",
      pocket("It's a lamp."),
      "*Lamp.*",
      narr("He can be heard practising it, all the way back up."),
    ],
  },
  {
    id: 'wick.scarf', who: 'wick', when: { words: [1], after: 'wick.first', before: 'wick.sleeve' }, weight: 7.1,
    lines: [
      "I only eat what nobody's wearing. That's the rule. We're a very strict family.",
      pocket("Is that scarf wool?"),
      "That's why I've got it *on*.",
    ],
  },
  {
    id: 'wick.lavender', who: 'wick', when: { after: 'wick.first' }, weight: 6.97,
    lines: [
      "Mr. Pomfret's put lavender out for me. All round the stall. *Bunches.*",
      pocket("Wick. That's what people put out to..."),
      "With *ribbon* on.",
      pocket("...They're very nice bunches."),
    ],
  },
  {
    id: 'wick.touched', who: 'wick', when: { after: 'wick.lamp' }, weight: 6.92,
    lines: [
      "I *touched* her. I went right up, and I just touched her.",
      pocket("Your wing's smoking."),
      "I know. I think it went really well.",
    ],
  },
  {
    id: 'wick.cupboard', who: 'wick', when: { after: 'wick.first', before: 'wick.vests' }, weight: 6.98,
    lines: [
      "My mum thinks I'm in the airing cupboard.",
      pocket("Why would you be in the airing cupboard?"),
      "We're cupboard people. We don't *do* lamps. I had an uncle went off with a candle, and nobody's allowed to say his name.",
      pocket("You should tell her where you are."),
      "I'm going to. I'm just trying to think of a nice way to put it.",
    ],
  },
  {
    id: 'wick.nell', who: 'wick', when: { words: [0, 1], done: false, after: 'wick.lamp' }, weight: 6.99,
    lines: [
      "I think Lamp's seeing somebody.",
      pocket("Who?"),
      "Somebody huge. In a cardigan. Sits right up against her the whole evening, and then just switches her off.",
      pocket("That's Nell. It's her lamp."),
      "They *live* together?",
    ],
  },
  {
    id: 'wick.sorry', who: 'wick', when: { after: ['unwin.confession', 'wick.gown'], before: 'wick.sleeve' }, weight: 6.75,
    lines: [
      "Mr. Unwin's said sorry to me. For everybody saying moths, all those years.",
      pocket("What did you say?"),
      "I said it's all right. We *did* do the christening gown.",
    ],
  },

  // ------------------------------------------------------------------ his mother
  {
    id: 'wick.gown', who: 'wick', when: { words: [1], done: false, after: 'wick.scarf' }, weight: 7,
    lines: [
      "Can I tell you something, and you won't tell the buttons?",
      pocket("I don't tell the buttons anything."),
      "My mother ate a christening gown. It was only in for the hem.",
      pocket("All of it?"),
      "They had to do the baby in a tea towel.",
    ],
  },
  {
    id: 'wick.vests', who: 'wick', when: { words: [2], done: false, after: 'wick.gown' }, weight: 7,
    lines: [
      "My mum's found out about Lamp. She could smell it on me.",
      pocket("What did she say?"),
      "'We're *cupboard* people. After all the vests I found you.'",
      "So I said I never asked for vests. And now she's up the curtain and she won't come down.",
      pocket("Go up and talk to her."),
      "I'm going to. When I'm brave.",
    ],
  },
  {
    id: 'wick.sleeve', who: 'wick', when: { words: [3], done: false, after: 'wick.vests' }, weight: 7,
    lines: [
      "She came down. My mum. Right into the light. She had a wing over her eyes the whole time.",
      pocket("About the lamp?"),
      "About the christening gown. It wasn't her. She hasn't got a mouth. None of us have, once we've got wings.",
      pocket("Then who ate it?"),
      "She'd been all over the house looking for somewhere nice to put us. When we were eggs. That was the nicest thing in it.",
      "I think I was the left sleeve.",
    ],
  },
  {
    id: 'wick.mouth', who: 'wick', when: { after: ['wick.sleeve', 'inch.apology'] }, weight: 6.9,
    lines: [
      "I looked in a spoon. I haven't got one either. A mouth.",
      pocket("What's that, then?"),
      "It's a *marking*.",
      pocket("You ate Inch's apology."),
      "I *said* I ate it. He'd gone to all that trouble. It's behind the lamp.",
      pocket("So what are you talking with?"),
      "I'm trying not to think about it.",
    ],
  },
  {
    id: 'wick.label', who: 'wick', when: { words: [4], done: false, after: 'wick.sleeve' }, weight: 7,
    lines: [
      "There's a coat in the wardrobe nobody's ever worn. Not once. It's still got the label on. My mum wants it for the next lot.",
      pocket("What does the label say?"),
      "'Not known at this address.' Is that a make?",
    ],
  },
  {
    id: 'wick.worn', who: 'wick', when: { words: [5], done: false, after: 'wick.label' }, weight: 7.5,
    lines: [
      "They came for that coat last night. My mum, and both my aunts.",
      pocket("What did you do?"),
      "Well, we only eat what nobody's wearing. So I got in it.",
      pocket("You got *in* it."),
      "I stood in the collar and I said, 'I'm wearing this.' It was pitch black. There's no lamp in a wardrobe. I was there till morning.",
      pocket("Did she believe you?"),
      "She said it suited me.",
    ],
  },
  {
    id: 'wick.allnight', who: 'wick', when: { words: [5], done: false, after: 'wick.worn' }, weight: 7.2,
    lines: [
      "They say Lamp was on all night last night. All *night*. She's never been on all night.",
      pocket("Nell was sitting up."),
      "The one night. And I was in a wardrobe.",
      pocket("Do you wish you hadn't been?"),
      "No. It did suit me.",
    ],
  },

  // ------------------------------------------------------------------ what comes back
  {
    id: 'wick.linnet', who: 'wick', when: { words: [1, 1], after: 'wick.first' }, weight: 8,
    lines: [
      "Who's Linnet? Everybody's looking at you and pretending they aren't.",
      pocket("She lived here. She went off on a train."),
      "Did you wave?",
      pocket("I was on the bed."),
    ],
  },
  {
    id: 'wick.above', who: 'wick', when: { words: [2, 2], after: 'wick.first' }, weight: 8,
    lines: [
      "She pulled Lamp right down to do that question mark. I'd never seen her from above.",
      pocket("She's a lamp, Wick."),
      "She's got dust on top. I haven't said anything.",
    ],
  },
  {
    id: 'wick.click', who: 'wick', when: { words: [3, 3], after: 'wick.first' }, weight: 8,
    lines: [
      "Lamp says no every single night. Eleven o'clock. *Click.*",
      pocket("Doesn't that put you off?"),
      "It puts *her* off. And then it's evening, and there she is.",
    ],
  },
  {
    id: 'wick.flex', who: 'wick', when: { words: [4, 4], after: 'wick.first' }, weight: 8,
    lines: [
      "She had Lamp on at *lunchtime*. I've never seen her in the daytime.",
      pocket("Nell was sewing."),
      "I had to go and stand behind the curtain. You can see her *flex* and everything.",
    ],
  },

  // ------------------------------------------------------------------ last night
  {
    id: 'wick.rumour', who: 'wick', when: { end: 'fell', by: 'moth', after: 'wick.first' }, weight: 6.95,
    lines: [
      "I heard a moth got you. It wasn't me. I was with Lamp. You can ask her.",
      pocket("It spat dust at me."),
      "We don't *spit*. I went and had a look at one. It's just what people say about us, with wings on.",
    ],
  },
  {
    id: 'wick.march', who: 'wick', when: { end: 'fell', by: SMOTHER, after: 'wick.scarf', before: 'wick.sleeve' }, weight: 6.95,
    lines: [
      "That thing with all the coats. Was anybody *wearing* it?",
      pocket("There was nobody in it."),
      "I could eat it for you. It might take till March.",
    ],
  },
  {
    id: 'wick.sun', who: 'wick', when: { end: 'dawn', after: 'wick.lamp' }, weight: 6.94,
    lines: [
      "There's a *big* one. Outside. It came up over the gutter. Did you know about this?",
      pocket("That's the sun."),
      "I only looked for a second. You won't tell Lamp?",
    ],
  },
  {
    id: 'wick.shade', who: 'wick', when: { pull: [BIG], after: 'wick.lamp', later: 'pomfret.chairs' }, weight: 5.6,
    lines: [
      "Was that you? About two o'clock? The whole table jumped, and I fell down the inside of the shade.",
      pocket("I was busy."),
      "Could you do it again tonight? About ten?",
    ],
  },
  {
    id: 'wick.leg', who: 'wick', when: { end: 'fell', after: 'wick.first' }, weight: 5.5,
    lines: [
      "You came home in bits. Your leg was right over by the pencils.",
      pocket("It does that."),
      "I sat with it. I didn't like it being on its own.",
    ],
  },
  {
    id: 'wick.with', who: 'wick', when: { words: [2], done: false, after: 'wick.first' }, weight: 5.3,
    lines: [
      "I'd come with you, you know. Up there. Only I think you'd sew me to something.",
      pocket("I would."),
      "What to?",
      pocket("Something nice."),
    ],
  },

  // ------------------------------------------------------------------ afterwards
  {
    id: 'wick.holes', who: 'wick', when: { done: true, after: 'wick.worn' }, weight: 8,
    lines: [
      "She's got that coat out on the table. And brown paper, and string.",
      pocket("She's got the right address, this time."),
      "She had Lamp right up close to it, and she went over every inch, looking for holes. There isn't one.",
      pocket("No. It suited you."),
    ],
  },
  {
    id: 'wick.friends', who: 'wick', when: { done: true, after: 'wick.lamp' }, weight: 6.5,
    lines: [
      "There's a light on in the hall, some nights. There was never a light on in the hall.",
      pocket("She's on the telephone."),
      "I've told Lamp we're just friends.",
    ],
  },

  {
    id: 'wick.met', who: 'wick', when: { done: true, after: ['wick.lamp', 'wick.sleeve'] }, weight: 6.3,
    lines: [
      "My mum's met Lamp. Properly. I did the introductions.",
      pocket("What did she think?"),
      "She said she was very bright.",
    ],
  },

  // ------------------------------------------------------------------ in passing
  { id: 'wick.b.knock', who: 'wick', again: true, lines: ["That's sixty-four times I've bumped her tonight. I think she's starting to know my knock."] },
  { id: 'wick.b.wall', who: 'wick', again: true, lines: ["She *looked* at me.", "...I was in front of the wall. It might have been the wall."] },
  { id: 'wick.b.singed', who: 'wick', again: true, lines: ["Do I smell of singeing? You'd say, wouldn't you? *Would* you say?"] },
  { id: 'wick.b.switch', who: 'wick', again: true, lines: ["If you're ever near the switch, don't. I know you can't reach it. I'm asking everybody."] },
  { id: 'wick.b.eleven', who: 'wick', again: true, lines: ["What time do you make it? Only she goes at eleven."] },
  { id: 'wick.b.bulb', who: 'wick', again: true, lines: ["Somebody said she's only a *forty watt*. I'm not going to say who. I'm just really disappointed in them."] },
  { id: 'wick.b.cat', who: 'wick', again: true, lines: ["The cat had me in her mouth this afternoon. She had a think, and put me back."] },
  { id: 'wick.b.dust', who: 'wick', again: true, lines: ["You smell of dust. It's nice. It's really *nice* dust."] },
  { id: 'wick.b.thursday', who: 'wick', when: { after: 'wick.sleeve' }, again: true, lines: ["You know I said I was hungry, that Thursday? I think it was just Lamp."] },
];

const TIN: Convo[] = [
  // ------------------------------------------------------------------ the lid comes off
  {
    id: 'tin.first', who: 'tin', weight: 9,
    lines: [
      "Evening, Raymond.",
      pocket("It's Pocket."),
      "We weren't talking to you. We were talking to your eye. The black one. He was in with us for years.",
      "He always said he'd see the world. And look at him.",
      pocket("Please don't talk to my eye."),
      "You're looking *well*, Raymond.",
    ],
  },
  {
    id: 'tin.lid', who: 'tin', when: { nights: [2], after: 'tin.first' }, weight: 5.9,
    lines: [
      "That one you brought in won't talk. He just lies there looking at the lid.",
      pocket("What's wrong with the lid?"),
      "Nothing. We've all done it. You think somebody's coming back for you.",
      pocket("When do you stop?"),
      "You get other interests.",
    ],
  },
  {
    id: 'tin.census', who: 'tin', when: { nights: [2], after: 'tin.first', before: 'tin.peppermint' }, weight: 5.7,
    lines: [
      "There are ninety-one of us.",
      "There are *ninety*. Somebody's counted the...",
      "Don't. He'll hear you.",
      pocket("Who will?"),
      "Nobody. There are ninety-one of us, and we're all buttons.",
    ],
  },
  {
    id: 'tin.sixes', who: 'tin', when: { nights: [3], after: 'tin.first' }, weight: 5.35,
    lines: [
      "We come in sixes, you know. Properly.",
      pocket("There's only one of each of you."),
      "Well. We're the ones who fell off.",
      "We didn't *fall*. We left.",
      "He fell.",
    ],
  },
  {
    // (She has said it was moths herself, to Reel. This is where she stops.)
    id: 'tin.moths', who: 'tin', when: { nights: [3], full: [0, 0], after: ['tin.first', 'reel.ends', 'cat.moths'] }, weight: 7.2,
    lines: [
      "It's moths. We took a vote.",
      pocket("Has anybody ever seen one?"),
      "No. *Exactly*.",
      pocket("It wasn't chewed. It was unpicked."),
      "Somebody's *trained* them. We didn't want to say.",
    ],
  },
  {
    id: 'tin.eye', who: 'tin', when: { nights: [4], done: false, after: 'tin.first' }, weight: 7,
    lines: [
      pocket("You never say good evening to the other one. The blue one."),
      "We don't know him. He was never in with us. He went straight in at the top.",
      narr("An old one speaks up, from underneath. The rest of them let her."),
      "Linnet had us all out on the table, the night you were made. The whole tin, to choose from. She could have had anybody.",
      "She pulled him off her own coat. She was wearing it at the time.",
    ],
  },
  {
    id: 'tin.notes', who: 'tin', when: { nights: [7], done: false, after: 'tin.first' }, weight: 7,
    lines: [
      "That Mr. Unwin. Sorry, sorry, sorry. We had one in this house who never said it once.",
      narr("A small one, off a pinafore. For some reason nobody interrupts."),
      "She couldn't get it out. She used to write it down, and leave it where her mum would come across it.",
      pocket("And did she?"),
      "Always. In the end. There was one in the flour. That was a fortnight.",
    ],
  },
  {
    id: 'tin.biscuits', who: 'tin', when: { nights: [3], done: false, after: 'tin.first' }, weight: 4.6,
    lines: [
      "What have you got behind that heart?",
      pocket("Stuffing."),
      "It's biscuits. We've voted.",
    ],
  },
  {
    id: 'tin.velcro', who: 'tin', when: { nights: [4], after: 'tin.first' }, weight: 5.3,
    lines: [
      "There was a man in today with *Velcro*.",
      pocket("What's Velcro?"),
      "We don't know. We only heard it.",
      "It sounded as if it hurt.",
      "And then he did it up *again*.",
    ],
  },
  {
    id: 'tin.sucked', who: 'tin', when: { nights: [6], after: 'tin.first' }, weight: 5.25,
    lines: [
      "Some of us were given to a baby this morning. To keep her quiet while they did the hem.",
      "Three of us got *sucked*.",
      pocket("I'm sorry to hear that."),
      "They've come up beautiful. They won't stop talking about it.",
    ],
  },
  {
    id: 'tin.zip', who: 'tin', when: { nights: [8], after: 'tin.first' }, weight: 4.4,
    lines: [
      "There's a zip in the tray who says he's the future.",
      pocket("There've been zips for a hundred years."),
      "He's been saying it for a hundred years. We just nod.",
    ],
  },

  // ------------------------------------------------------------------ the story turns
  {
    id: 'tin.humming', who: 'tin', when: { full: [1, 1], words: [0, 0], after: 'tin.first' }, weight: 8,
    lines: [
      pocket("It wasn't moths. It's Nell. She unpicks it herself."),
      "No. We *voted*.",
      narr("Nothing rattles. Then a little shirt button, from near the bottom."),
      "She hums, while she does it. I could always hear her. I thought she was *making* something.",
    ],
  },
  {
    id: 'tin.messages', who: 'tin', when: { done: false, after: ['tin.first', 'unwin.confession'], before: ['unwin.queue', 'unwin.fourwords'] }, weight: 6.9,
    lines: [
      "Mr. Unwin says good evening.",
      pocket("He's standing next to you."),
      "He says you're not speaking, so he's sent us. He says he's sorry. He says don't tell her how many times he's practised it.",
      pocket("Tell him I've gone out."),
      "She says she's gone out. ...He says to take a scarf.",
      "He means it. That's what's so awful.",
    ],
  },
  {
    id: 'tin.peppermint', who: 'tin', when: { full: [1], after: 'tin.first' }, weight: 6.8,
    lines: [
      narr("Near the bottom of the tin, somebody clears his throat."),
      "While everyone's owning up. I'm not a button. I'm a peppermint.",
      "We know, love.",
      "We've known since that hot summer. You were stuck to a toggle till September.",
      "We never said. Somebody'd gone to such trouble with the holes.",
    ],
  },
  {
    id: 'tin.hers', who: 'tin', when: { words: [1, 1], after: 'tin.first' }, weight: 8,
    lines: [
      "You put Linnet. She's ours. Half of us came off her.",
      pocket("Only half?"),
      "She never did a coat up in her life. We came off on railings. We came off on a donkey.",
      narr("A big green one, off a school coat, who hardly ever joins in."),
      "She always put me in her pocket. She always said she'd see to me after tea.",
    ],
  },
  {
    id: 'tin.ear', who: 'tin', when: { words: [2, 2], after: 'tin.first' }, weight: 8,
    lines: [
      "It's a question mark. What's the question?",
      "We think it's 'who'. We think it's 'how much'. One of us thinks it's an ear.",
      pocket("It's not an ear."),
      "That's what we told him. So he's had another look, and now two of us think it's an ear.",
      narr("Pocket thinks about it, on and off, all evening. It *is* quite like an ear."),
    ],
  },
  {
    id: 'tin.please', who: 'tin', when: { words: [3, 3], after: 'tin.first' }, weight: 8,
    lines: [
      "We've had a meeting. We're furious.",
      "We're not all furious. The toggles are furious.",
      pocket("What did the meeting say?"),
      "Put 'please'. Nobody's ever said no to 'please'.",
      pocket("People say no to 'please' all the time."),
      "Not in *cross-stitch*.",
    ],
  },
  {
    id: 'tin.warm', who: 'tin', when: { words: [4, 4], after: 'tin.first' }, weight: 8,
    lines: [
      "Nell had us all out on the table last night. In the dark. She does us by feel.",
      "She was up to forty. Then she picked one of us up, and she never went on.",
      pocket("Which one?"),
      narr("A big one, off a winter coat. The others have made room for him."),
      "I'm still warm.",
    ],
  },
  {
    id: 'tin.keep', who: 'tin', when: { words: [5], done: false, after: 'tin.first' }, weight: 8,
    lines: [
      "We've had a vote. It's about Raymond.",
      pocket("Not tonight."),
      "You can keep him.",
      pocket("Oh. Thank you."),
      "Look after her, Raymond.",
    ],
  },
  {
    id: 'tin.christening', who: 'tin', when: { after: ['tin.first', 'wick.sleeve'] }, weight: 7.1,
    lines: [
      narr("Wick is on the rim of the tin. He's got his scarf very straight."),
      wick("Is there one of you off a christening gown?"),
      narr("There's some shuffling. A little ivory one comes up to the top."),
      wick("I'm really sorry. I think I ate you. I think I ate *round* you."),
      "I've had every baby in this street, dear, and they've all screamed the place down. You lot were no trouble at all.",
    ],
  },

  // ------------------------------------------------------------------ last night
  {
    id: 'tin.fluff', who: 'tin', when: { end: 'fell', by: 'lint', after: 'tin.first' }, weight: 6.4,
    lines: [
      "We're not going to say anything.",
      pocket("Good."),
      "It was fluff.",
      "We said we weren't going to *say* anything.",
      "I know. But it was *fluff*.",
    ],
  },
  {
    id: 'tin.malcolm', who: 'tin', when: { end: 'fell', by: SMOTHER, after: 'tin.first' }, weight: 6.4,
    lines: [
      "You were fighting coats. We've got family on coats.",
      pocket("One of them had me by the neck."),
      "That'll be Malcolm. He's a top button. He doesn't know his own strength.",
    ],
  },
  {
    id: 'tin.supper', who: 'tin', when: { end: 'fell', by: ['word-well', 'word-no', 'word-so', 'word-fine'], after: 'tin.first' }, weight: 6.4,
    lines: [
      "You were beaten by *words*?",
      pocket("'Well.' 'No.' 'So.' 'Fine.'"),
      "That's not a fight. That's supper.",
    ],
  },
  {
    id: 'tin.drip', who: 'tin', when: { end: 'fell', by: 'drip', after: 'tin.first' }, weight: 6.4,
    lines: [
      "It was the tap, wasn't it. We could hear it.",
      pocket("It was a drip."),
      "It goes *drip*. And then it doesn't. And you lie there.",
      "And you lie there.",
      "And then it *does*.",
    ],
  },
  {
    id: 'tin.bus', who: 'tin', when: { end: 'dawn', after: 'tin.first' }, weight: 6.2,
    lines: [
      "We shouted. When it started to get light. Did you hear us?",
      pocket("No."),
      "We shouted at two as well. That was a bus.",
    ],
  },
  {
    id: 'tin.top', who: 'tin', when: { pull: [BIG], after: 'tin.first', later: 'pomfret.chairs' }, weight: 5.6,
    lines: [
      "What *was* that? We all went up in the air and came down in a different order.",
      pocket("I pulled."),
      "The toggles are on top now. They've never been on top. They're being unbearable.",
    ],
  },
  {
    id: 'tin.rest', who: 'tin', when: { end: 'fell', after: 'tin.first' }, weight: 5.4,
    lines: [
      "We heard you come in. Then we heard the rest of you come in.",
      pocket("I'm fine."),
      "Don't *you* start.",
    ],
  },

  // ------------------------------------------------------------------ afterwards
  {
    id: 'tin.loud', who: 'tin', when: { done: true, after: 'tin.first' }, weight: 8,
    lines: [
      "She's on the *telephone*. Shh. She's on the telephone. *You* shh.",
      pocket("What's she saying?"),
      "We can't hear. Everybody's shushing.",
      narr("The big green one, off the school coat."),
      "I can hear the other one. All the way from here. She was always loud.",
    ],
  },

  {
    id: 'tin.opened', who: 'tin', when: { done: true, after: 'tin.lid' }, weight: 7,
    lines: [
      "You know that one who only ever looked at the lid?",
      pocket("Is he talking yet?"),
      "He's gone. The lid came off, and a hand came in, and it was him it wanted.",
      "We've all started looking at it again.",
    ],
  },

  // ------------------------------------------------------------------ in passing
  { id: 'tin.b.raymond', who: 'tin', again: true, lines: ["Evening, Raymond.", narr("Pocket puts a hand over her black eye.")] },
  { id: 'tin.b.loose', who: 'tin', again: true, lines: ["Careful, some of us are loose. We're *all* loose. That's what a tin is."] },
  { id: 'tin.b.two', who: 'tin', again: true, lines: ["*Two* buttons. On a whole coat. In this weather."] },
  { id: 'tin.b.foot', who: 'tin', again: true, lines: ["Whose foot is that? None of us have got feet. Then whose *foot* is it?"] },
  { id: 'tin.b.count', who: 'tin', again: true, lines: ["Go on, then. We'll count you back in. In bits, if we have to."] },
  { id: 'tin.b.sardines', who: 'tin', again: true, lines: ["We're playing sardines. We've been playing since the lid went on."] },
  { id: 'tin.b.register', who: 'tin', again: true, lines: ["We've called the register. Everybody's here except the ones who didn't answer."] },
  { id: 'tin.b.right', who: 'tin', when: { full: [1] }, again: true, lines: ["We said it was moths, and now there's a moth. We've never been right before. Let us have this."] },
  { id: 'tin.b.word', who: 'tin', when: { words: [1, 4] }, again: true, lines: ["We've thought of a word for you. It's *buttons*. She likes buttons."] },
  { id: 'tin.b.ring', who: 'tin', when: { done: true }, again: true, lines: ["*Shh.* It might ring."] },
];

export const HUB_C: Convo[] = [...UNWIN, ...WICK, ...TIN];
