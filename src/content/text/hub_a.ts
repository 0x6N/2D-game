// Evenings with Mr. Pomfret (tomato pincushion, stall) and Dame Agnes (dented thimble, drill).
// A plain string is spoken by the owner of the conversation. Read docs/WRITING.md before touching a line.
//
// Weights are strict priorities (see nextConvo in run/meta.ts): 9 the first meeting; 8 the evening after a story turn; 7 and a bit the
// personal arcs and the epilogue, which may be heard on top of the evening's ordinary conversation; 5.5 last night and the few set-ups nobody
// should miss, at random among themselves, with the rarer event a tenth or two higher; below that drill, trade and gossip, in the order they
// are best heard; 3 at random. Drill has a last night as well as a first one: nobody asks what the numbers are for in the fourth week.
//
// Running threads, so nobody breaks one by accident:
//  - Pomfret, the pin round the back:  nobody > offer > duck > shifts > coat > twin ... poppedout. Nappy pins come in twos. The other one
//    is holding Linnet's coat shut. Reel (hub_b) thinks her last yard of red is doing that. It cannot be both; see 'pomfret.yard'.
//  - Pomfret, "going spare":           first, rent, (toffee), ribbon ... spare, where it means the other thing.
//  - Agnes, two years down the sofa:   posted > sixpence > (pencil) > tooth > exchange > toffee > foyer ... bingo > ninety.
//  - Agnes, posted:                    posted ... salute. The only time she says Pocket's name.
//  - Agnes, one dent:                  first > (horse) ... thef.
//  - The hatpin:                       hatpin, wasp, in either order. She left with somebody.
//  - Who mends Pocket:                 reformed, lean: Pocket says it wears off. After the first full night she knows better; saucer > bare.
//  - The heart patch:                  room, heart. "It's sewn shut. I don't like to pry." Everybody should have heard it before the end.
//  - The strawberry:                   strawberry ... leaning > well.
//  - Pocket's plan to be posted:       label ... stopping.
//  - Neither of them says Linnet's name before 'pomfret.macbeth'. Until then, at their end of the box, it is "upstairs".
//
// These answer scenes in hub_b, and hub_b answers 'agnes.wolf', 'agnes.liedown' and 'pomfret.deliveries': keep the ids. buttons.ts tells
// 'agnes.sixpence', 'agnes.cardigan' and 'pomfret.coat' from the other side: change both or neither.
//
// A new player's first night starts straight from the title, so the first meeting is usually heard at nights 1, not 0.
import type { Convo, Line } from './types.ts';

const pocket = (text: string): Line => ['pocket', text];
const pomfret = (text: string): Line => ['pomfret', text];
const agnes = (text: string): Line => ['agnes', text];
const narr = (text: string): Line => ['narr', text];

/** Best single pull of a night: one the neighbours heard, and one Inch could not improve on. Tune with the game. */
const BIG = 1200, HUGE = 4000;
/** For `by`: a boss is several creatures, and whichever was nearest gets the blame. hub_b and hub_c use these too. */
export const SMOTHER = ['smother', 'mitten', 'scarfend', 'woolball', 'coat', 'greatcoat', 'hanger', 'tot'], PUPPETEER = ['puppeteer', 'pup-tenor', 'pup-horse', 'pup-finger'], SHEARS = ['shears', 'blade', 'offcut'];

const POMFRET: Convo[] = [
  // ------------------------------------------------------------------ the first evening
  {
    id: 'pomfret.first', who: 'pomfret', when: { nights: [0] }, weight: 9,
    lines: [
      "Good evening, madam. Welcome to Pomfret's.",
      pocket("We've shared a box for twenty years."),
      "And in all that time you haven't bought so much as a hook.",
      pocket("I've never needed a hook."),
      "Nobody *needs* a hook. That's retail.",
      pocket("I need more pins. I'm going to finish that quilt."),
      "Three plain ones, on the house. They were going spare. The good ones are *guests*, madam. I'd have to knock.",
    ],
  },

  // ------------------------------------------------------------------ how things work
  {
    id: 'pomfret.stall', who: 'pomfret', when: { nights: [2, 12] }, weight: 5.5,
    lines: [
      "You'll find my other premises in the quilt, madam. One in every district. Look for the awning.",
      pocket("How do you get there before me?"),
      "I leave earlier.",
      pocket("You haven't got any legs."),
      "I leave a *great deal* earlier.",
    ],
  },
  {
    id: 'pomfret.buttons', who: 'pomfret', when: { nights: [3, 16] }, weight: 5.05,
    lines: [
      "Four of a kind on one thread, and that quilt pays you in buttons. Spend them at my stall, or save them up and bring them home.",
      pocket("And who gets them if I bring them home?"),
      "I do think it's important that people have a choice.",
    ],
  },
  {
    id: 'pomfret.openplan', who: 'pomfret', when: { nights: [3] }, weight: 4.6,
    lines: [
      "That square with the sagging edge. South-facing. You said you'd go back for it.",
      pocket("It was a hole when I went back."),
      "In the trade we say *open plan*.",
      pocket("How long do they last, once they start to sag?"),
      "One more square. Get there in time and they tip. After that it's all view.",
    ],
  },
  {
    id: 'pomfret.seating', who: 'pomfret', when: { nights: [5] }, weight: 3.5,
    lines: [
      "It's all in the seating, madam. Put a velvet next to a velvet and they'll show off for you all night.",
      pocket("This is about the quilt."),
      "It's about breakfast, but it comes to the same. On its own, a velvet just sits there being expensive.",
      pocket("There isn't always another velvet."),
      "Then four in a block, any cloth you like. By the second pot of tea they've forgotten what they're made of.",
    ],
  },

  // ------------------------------------------------------------------ the pin he will not lend
  {
    id: 'pomfret.nobody', who: 'pomfret', when: { nights: [2] }, weight: 7,
    lines: [
      pocket("What about that pin round the back?"),
      "What pin round the back?",
      pocket("The one you've just rolled in front of."),
      "There's nobody there, madam, and he's not to be disturbed.",
    ],
  },
  {
    id: 'pomfret.offer', who: 'pomfret', when: { nights: [4], after: 'pomfret.nobody' }, weight: 7,
    lines: [
      pocket("That pin round the back. How much?"),
      "He's not for hire.",
      pocket("Two hundred buttons."),
      narr("Mr. Pomfret goes through something."),
      "Please don't do that to me, madam.",
      pocket("Five hundred."),
      "*Five hundred.* Cor. ...That is to say, good heavens. No.",
    ],
  },
  {
    id: 'pomfret.duck', who: 'pomfret', when: { nights: [7], after: 'pomfret.offer' }, weight: 7,
    lines: [
      pocket("I had a look at him while you were asleep."),
      "I don't sleep, madam. I *close*.",
      pocket("He's a nappy pin."),
      "He's a safety pin. It's a profession.",
      pocket("There's a duck on him."),
      "That's the uniform.",
    ],
  },
  {
    id: 'pomfret.shifts', who: 'pomfret', when: { nights: [10], after: 'pomfret.duck' }, weight: 7,
    lines: [
      "Consider the work, madam. A baby. In the dark. Kicking. And you with a point on you.",
      pocket("Did he ever stick her?"),
      "Never. A year and a half, the pair of them, one each side, and not so much as a scratch.",
      pocket("The pair of them."),
      "They come in twos.",
      pocket("So where's the other one?"),
      "...We're just closing.",
    ],
  },
  {
    id: 'pomfret.coat', who: 'pomfret', when: { words: [2], after: ['pomfret.shifts', 'pomfret.macbeth'] }, weight: 7,
    lines: [
      "You asked about the other one.",
      pocket("You closed."),
      "Linnet had a winter coat with a button gone. She was going to see to it.",
      pocket("She was always a button short. I've got one of them."),
      "So she pinned it. Nineteen years old, with a duck holding her shut. That coat went past our door one January, very early, in the dark.",
      pocket("I know when it was."),
      "What I mean to say, madam, is that somebody had hold of the coat.",
    ],
  },
  {
    id: 'pomfret.twin', who: 'pomfret', when: { words: [3], after: 'pomfret.coat' }, weight: 7,
    lines: [
      pocket("Let me take him out. One night. I'd have him back by six."),
      "I've asked him. He'd rather be in.",
      pocket("In for what?"),
      "In case.",
      pocket("Mr. Pomfret. It's been twenty years."),
      "It's a twin room, madam, with one in it. I've lost a fortune on that room.",
    ],
  },
  {
    id: 'pomfret.yard', who: 'pomfret', when: { words: [4], done: false, after: ['pomfret.coat', 'reel.last'] }, weight: 7.1,
    lines: [
      "Reel tells everybody it's her yard of red that's keeping that coat shut.",
      pocket("You said it was the pin."),
      "It *is* the pin.",
      pocket("Then you ought to tell her."),
      "I shall do nothing of the kind. She's very proud of that yard.",
    ],
  },
  {
    id: 'pomfret.poppedout', who: 'pomfret', when: { done: true, after: 'pomfret.twin' }, weight: 7.6,
    lines: [
      "He wants to go out tonight. Him with the duck.",
      pocket("I thought he'd rather be in."),
      "So did I. I said, what if she comes back and you're not here?",
      pocket("What did he say?"),
      "'Tell her I've popped out.' Twenty years, madam. *Popped out.*",
      "Put him through your coat. He likes to have hold of something.",
    ],
  },

  // ------------------------------------------------------------------ last night
  {
    id: 'pomfret.reformed', who: 'pomfret', when: { nights: [1, 6], full: [0, 0], end: 'fell' }, weight: 5.5,
    lines: [
      "When I opened up this morning you were a heap on the lining. Then some low cardigan came over, and when it cleared you'd been mended.",
      pocket("It wears off."),
      "Things don't wear off in that direction, madam.",
      pocket("Don't say moths."),
      "I was going to say *reformed* moths.",
    ],
  },
  {
    id: 'pomfret.eviction', who: 'pomfret', when: { end: 'fell', by: 'pincushion' }, weight: 5.5,
    lines: [
      pocket("It was a pincushion got me."),
      "No relation.",
      pocket("He swells up and throws his pins at you."),
      "He throws his *guests*? Into the street? At night?",
      pocket("Eight at a time. Then he just stands there, soft all over, and you can walk straight up to him."),
      "Well, yes. It'll have gone very quiet in there.",
    ],
  },
  {
    id: 'pomfret.wasp', who: 'pomfret', when: { end: 'fell', by: 'hatpin' }, weight: 5.5,
    lines: [
      pocket("A hatpin went straight through me."),
      "Nine inches? Jet head? Didn't stop?",
      pocket("It was on the end of a wasp."),
      "So *that's* who she left with.",
    ],
  },
  {
    id: 'pomfret.stork', who: 'pomfret', when: { end: 'fell', by: 'snippet' }, weight: 5.5,
    lines: [
      "Scissors, was it? We had a pair to stay once. Gold, in the shape of a stork.",
      pocket("What were they like?"),
      "Charming. Until the bill.",
      narr("He waits."),
      pocket("No."),
    ],
  },
  {
    id: 'pomfret.gasbill', who: 'pomfret', when: { full: [0, 0], end: 'fell', by: 'moth' }, weight: 5.5,
    lines: [
      "Moths. What have I always said?",
      pocket("You say moths about everything. You said moths about the gas bill."),
      "There was a hole in the front of it, madam. Oblong. You could read the address through it.",
    ],
  },
  {
    id: 'pomfret.limpet', who: 'pomfret', when: { end: 'fell', by: 'limpet' }, weight: 5.5,
    lines: [
      "Limpets, was it? We had one to stay.",
      pocket("They don't let go."),
      "He took the room for a weekend, madam. In the end we painted round him.",
    ],
  },
  {
    id: 'pomfret.weekday', who: 'pomfret', when: { end: 'fell', by: 'doily' }, weight: 5.5,
    lines: [
      pocket("I was beaten by a doily."),
      "Good heavens, madam. On a *weekday*?",
    ],
  },
  {
    id: 'pomfret.straw', who: 'pomfret', when: { end: 'fell', by: ['scarecrow', 'crow'] }, weight: 5.5,
    lines: [
      "This scarecrow. What's he stuffed with, if one may ask?",
      pocket("Straw."),
      "Ah.",
      pocket("What's wrong with straw?"),
      "Not a thing, madam. Some of my best packing is straw.",
    ],
  },
  {
    id: 'pomfret.teacosy', who: 'pomfret', when: { end: 'fell', by: SMOTHER }, weight: 5.5,
    lines: [
      "Coats?",
      pocket("Every coat in the house. It kept tucking me in. It did my top button up while I was hitting it."),
      "I spent a weekend under a tea cosy once.",
      pocket("That's not the same."),
      "It was very warm, madam, and it meant terribly well. I've never been so frightened in my life.",
    ],
  },
  {
    id: 'pomfret.ledger', who: 'pomfret', when: { end: 'fell', by: PUPPETEER }, weight: 5.5,
    lines: [
      "And who was it, madam, holding up the Theatre?",
      pocket("Something with strings. It read me a list of everything it had done for me."),
      "And what had it done?",
      pocket("I'd never met it."),
      "Never take a favour off anyone with a ledger.",
      pocket("You've got a ledger."),
      "Mine's very badly kept.",
    ],
  },
  {
    id: 'pomfret.deliveries', who: 'pomfret', when: { nights: [2], hurt: [9], done: false }, weight: 5.1,
    lines: [
      "You came home this morning in three deliveries. I signed for all of them.",
      pocket("I'm all here now."),
      "There was a corner of blue paper sticking out of you. Lines on it. I tucked it back in.",
      pocket("It'll be stuffing."),
      "They use whatever's about. I'm boatyard sawdust. I'm about a third lifeboat.",
    ],
  },
  {
    id: 'pomfret.light', who: 'pomfret', when: { end: 'dawn' }, weight: 5.1,
    lines: [
      "You were going so nicely. And then it got light.",
      pocket("It does that."),
      "Every *day*, madam. I've written to them.",
    ],
  },
  {
    id: 'pomfret.chairs', who: 'pomfret', when: { pull: [BIG] }, weight: 5.5,
    lines: [
      "Three of my guests fell out last night. All at once. What was that?",
      pocket("I pulled."),
      "I've had the top floor on to me about it.",
      pocket("Sorry."),
      "Don't be sorry. Do it on a Saturday. I'll put out chairs.",
    ],
  },

  // ------------------------------------------------------------------ the story turns
  {
    id: 'pomfret.rosettes', who: 'pomfret', when: { full: [1], words: [0, 0] }, weight: 8,
    lines: [
      "Pins for that last square. Out in the evening, all back by breakfast, twenty years running. I made her Customer of the Year.",
      pocket("They came back because she'd unpicked it."),
      "I know that *now*, madam.",
      pocket("How many times did you give it to her?"),
      "There were rosettes.",
    ],
  },
  {
    id: 'pomfret.notice', who: 'pomfret', when: { full: [1], done: false, after: 'wick.first' }, weight: 6,
    lines: [
      "I've taken the notice down.",
      pocket("Which notice?"),
      "'No Moths.' It's been up for twenty years. I'd done a border.",
      pocket("Wick will have seen it."),
      "He read it right through, madam. And then he wiped his feet.",
    ],
  },
  {
    id: 'pomfret.macbeth', who: 'pomfret', when: { words: [1], done: false }, weight: 8.5,
    lines: [
      "You've put her name on it. They may say it down Inch's end, madam. At this end we say 'upstairs'.",
      pocket("Linnet."),
      agnes("She's said it."),
      "Outside. Turn round three times, and knock to come back in.",
      pocket("That's for Macbeth."),
      narr("Nobody moves. The lamp stays on."),
      agnes("Now she's said *both*."),
    ],
  },
  {
    id: 'pomfret.numbersix', who: 'pomfret', when: { words: [1, 1] }, weight: 7.2,
    lines: [
      "Number six is out, if you're looking for him. Glass head. Good family.",
      pocket("He's in the last square. He's holding the card she wound my thread on."),
      "I know where he is, madam. There's a row of bent ones by the door, for parcels. She went straight past them and knocked for six.",
    ],
  },
  {
    id: 'pomfret.blues', who: 'pomfret', when: { words: [1, 1], after: 'pomfret.numbersix' }, weight: 7.1,
    lines: [
      "And the blues are out, madam. The whole of the third floor.",
      pocket("All of them? What are they holding?"),
      "That's just it. I've been round. They're not holding *anything*.",
      pocket("She must have put them there for something."),
      "In rows, madam. She'd come down for one, and go back up. And come down for the next.",
    ],
  },
  {
    id: 'pomfret.sequins', who: 'pomfret', when: { words: [2, 2] }, weight: 8,
    lines: [
      "That question mark of hers. Would you say half an inch?",
      pocket("About that."),
      "She did one for a magician once. Four feet high, in sequins. I held the hem.",
      pocket("This one's very small."),
      "She knows how big they come, madam.",
    ],
  },
  {
    id: 'pomfret.intheshop', who: 'pomfret', when: { words: [3, 3] }, weight: 8,
    lines: [
      "I hear she's said no.",
      pocket("In backstitch."),
      "Wonderful news.",
      pocket("It says no, Mr. Pomfret."),
      "Nobody says no to a shop they're walking past. She's been in, madam. She's picked it up and looked at the price.",
    ],
  },
  {
    id: 'pomfret.ribbon', who: 'pomfret', when: { words: [4, 4] }, weight: 8,
    lines: [
      "I've had every tray out. Since lunch.",
      pocket("What are you looking for?"),
      "Something for 'I can't'. I was sure I'd have something. I don't seem to stock it.",
      pocket("It doesn't matter."),
      "There's a ribbon. It won't help. It's only that it's rather a nice ribbon.",
      narr("It is rather a nice ribbon."),
      "It was going spare.",
    ],
  },
  {
    id: 'pomfret.toast', who: 'pomfret', when: { words: [5], done: false }, weight: 8,
    lines: [
      "'I'm fine.' I've had guests say that. Through the door.",
      pocket("What do you do?"),
      "You don't argue. You leave some toast on the mat, and you go and sit on the stairs.",
      pocket("It'll go cold."),
      "Then you make some more.",
    ],
  },
  {
    id: 'pomfret.eleven', who: 'pomfret', when: { done: true }, weight: 8,
    lines: [
      "You can hear the telephone dial from in here, if nobody moves. I counted.",
      pocket("It's eleven numbers."),
      "She did ten, and stopped. I've had guests stay for less time than that, madam.",
      pocket("And then?"),
      "Eleven.",
    ],
  },
  {
    id: 'pomfret.spare', who: 'pomfret', when: { done: true }, weight: 7.4,
    lines: [
      "I didn't close, that last night. You were such a time.",
      pocket("You always close."),
      "I counted the pins. I got a different number every time.",
      pocket("You could have gone to bed."),
      "I was going *spare*, madam.",
    ],
  },
  {
    id: 'pomfret.well', who: 'pomfret', when: { done: true, after: 'agnes.leaning' }, weight: 7.2,
    lines: [
      "We found the strawberry. He'd got as far as the pencils.",
      pocket("Is he all right?"),
      "He *spoke*, madam. Forty years he's been with me, and never a word.",
      pocket("What did he say?"),
      "'Well.'",
      pocket("Just 'well'?"),
      "I'd no idea he felt so strongly.",
    ],
  },
  {
    id: 'pomfret.sparrow', who: 'pomfret', when: { done: true }, weight: 6,
    lines: [
      "She's put a bird on that last square, did you see? Small brown one. Sparrow.",
      pocket("It's a linnet."),
      "Bit plain, for a finish. I'd have gone for a kingfisher.",
      pocket("Mr. Pomfret. It's a *linnet*."),
      "...Ah.",
    ],
  },
  {
    id: 'pomfret.stopping', who: 'pomfret', when: { done: true, after: ['pomfret.label', 'pomfret.well'] }, weight: 5,
    lines: [
      "I'd done you that label, madam. 'Fragile.' You'll not be needing it.",
      pocket("No. I'm stopping here."),
      "So one gathers.",
      "I've put it on the strawberry.",
    ],
  },

  // ------------------------------------------------------------------ with Dame Agnes in earshot
  {
    id: 'pomfret.fruit', who: 'pomfret', when: { nights: [5] }, weight: 3.6,
    lines: [
      agnes("Vegetable."),
      "*Fruit*, Agnes.",
      agnes("When were you ever in a pudding?"),
      "When was I ever in a stew?",
      pocket("What are you actually made of?"),
      "Sawdust.",
      agnes("Furniture, then."),
    ],
  },
  {
    id: 'pomfret.book', who: 'pomfret', when: { nights: [3], full: [0, 0], best: [1] }, weight: 5.5,
    lines: [
      pocket("What's this list?"),
      "That's nothing. We thought we'd run a small book. On how far you'd get.",
      pocket("You've been betting on me."),
      agnes("We tried. It fell through."),
      pocket("Good."),
      "Nobody would take the other side. It's been a disaster.",
    ],
  },
  {
    id: 'pomfret.five', who: 'pomfret', when: { nights: [3] }, weight: 3,
    lines: [
      "Pull at three, madam. I've only the one customer and I'd like her in one piece.",
      agnes("*Seven.* What do you think the thread's for?"),
      pocket("What about five?"),
      agnes("Five's neither."),
      "It's neither one thing nor the other. I'm with Agnes.",
      narr("They look at each other, appalled."),
      pocket("I'm doing five."),
    ],
  },

  // ------------------------------------------------------------------ the landlord at home
  {
    id: 'pomfret.mappin', who: 'pomfret', when: { nights: [2] }, weight: 4.3,
    lines: [
      "There's a map pin in number twelve. Red head, very upright. Won't say a word about where he's been.",
      "Every morning he comes down to breakfast, looks round the room and says, 'You are here.'",
      pocket("Well. You are."),
      "I *know* I am, madam. It's the way he says it.",
    ],
  },
  {
    id: 'pomfret.hatpin', who: 'pomfret', when: { nights: [6] }, weight: 3.7,
    lines: [
      "The day the hatpin came to us, she went in at the front and straight out at the back. Nine inches of her.",
      pocket("You must have said something."),
      "I asked if she'd be wanting breakfast.",
    ],
  },
  {
    id: 'pomfret.strawberry', who: 'pomfret', when: { nights: [8] }, weight: 7,
    lines: [
      pocket("What does the strawberry do?"),
      "He's my sleeping partner. He came with the business.",
      pocket("But what does he *do*?"),
      "When a pin's lost its edge I send it in to see him. It comes out sharp, and very quiet.",
      "I've never enquired.",
    ],
  },
  {
    id: 'pomfret.wrist', who: 'pomfret', when: { nights: [5] }, weight: 3.9,
    lines: [
      "She had the other one on today.",
      pocket("What other one?"),
      "The little pincushion. On a *strap*. She wears it on her wrist in front of customers, and then sits down next to me as if nothing's happened.",
      pocket("It's only for fittings."),
      "I'm sure it is. One just feels that when there's a tomato at home...",
    ],
  },
  {
    id: 'pomfret.august', who: 'pomfret', when: { nights: [6] }, weight: 3,
    lines: [
      "I can't be doing with August. She has real ones in the house. In a bowl, in front of everybody.",
      pocket("They get eaten, Mr. Pomfret."),
      "All of them. Generally by the Sunday. One tries not to gloat.",
    ],
  },
  {
    id: 'pomfret.public', who: 'pomfret', when: { nights: [3] }, weight: 3,
    lines: [
      pocket("There's a bigger price crossed out on all your tickets."),
      "That's what I charge the public.",
      pocket("There isn't any public."),
      "They've not been in *yet*, madam. One likes to be ready.",
    ],
  },
  {
    id: 'pomfret.leftin', who: 'pomfret', when: { nights: [5] }, weight: 3.3,
    lines: [
      "One of my guests went out with a hem in the spring, and never came back.",
      pocket("She'll have left him in."),
      "He's in a pair of grey flannels in Station Road, madam. We had a letter.",
      pocket("Pins can't write."),
      "It was mostly holes.",
    ],
  },
  {
    id: 'pomfret.guestbook', who: 'pomfret', when: { nights: [5] }, weight: 3.2,
    lines: [
      "Would you sign the guest book, madam?",
      pocket("I'm not a guest. I live here."),
      "People put 'lovely'.",
      narr("Pocket thinks about it for some time, and writes 'Dry'."),
      "'Dry.' Oh, that's very handsome. May I put that on the sign?",
    ],
  },
  {
    id: 'pomfret.instead', who: 'pomfret', when: { nights: [5] }, weight: 3,
    lines: [
      "It was the custom, once. When you moved house you put a tomato on the mantelpiece. For luck.",
      pocket("You're not a tomato. You're velvet."),
      "Nell moved in in February. There weren't any.",
      pocket("So you're instead."),
      "Forty years I've been instead, madam. And the house is still up.",
    ],
  },
  {
    id: 'pomfret.room', who: 'pomfret', when: { nights: [4], done: false }, weight: 5.2,
    lines: [
      "What do you keep in there, madam? Behind the heart.",
      pocket("It's sewn shut. I don't like to pry."),
      "You could *let* that, you know.",
      pocket("It's taken."),
    ],
  },
  {
    id: 'pomfret.label', who: 'pomfret', when: { nights: [4], full: [0, 0] }, weight: 5.5,
    lines: [
      "So when it's finished it gets posted. And you'll be asleep in it.",
      pocket("That's the plan."),
      "I could do you a label. 'Fragile.'",
      pocket("I'm not fragile."),
      "No, madam. But they *throw* things.",
    ],
  },
  {
    id: 'pomfret.bill', who: 'pomfret', when: { nights: [9], after: 'agnes.rent' }, weight: 5,
    lines: [
      pocket("There's a bill here with my name on it."),
      "That's an old one. You weren't meant to find that.",
      pocket("'To leaning. January to March.'"),
      "You'd nowhere to put your head. It was a slow winter.",
      pocket("I'll pay it."),
      "I haven't *chased* it, have I?",
    ],
  },
  {
    id: 'pomfret.toffee', who: 'pomfret', when: { nights: [4], after: 'inch.toffee' }, weight: 3.5,
    lines: [
      "Inch will have told you about the toffee.",
      pocket("He wouldn't say who ate it."),
      "He's very discreet.",
      pocket("Mr. Pomfret."),
      "It was going spare.",
    ],
  },
  {
    id: 'pomfret.damp', who: 'pomfret', when: { after: 'inch.shrunk' }, weight: 3.7,
    lines: [
      "I've been measured, madam. Inch says I've shrunk.",
      pocket("It's the damp."),
      "One swells, in the damp.",
      pocket("It's the other damp."),
      "Ah. Yes. I did wonder.",
    ],
  },
  {
    id: 'pomfret.step', who: 'pomfret', when: { words: [5], after: 'pomfret.macbeth' }, weight: 7,
    lines: [
      "You talk in your sleep, madam. One doesn't listen.",
      pocket("What do I say?"),
      "'Mind the step.'",
      pocket("That was Linnet. Going into school. She always told me about the step."),
      "You were in her pocket.",
      pocket("She always told me."),
    ],
  },

  // ------------------------------------------------------------------ in passing
  { id: 'pomfret.b.living', who: 'pomfret', again: true, lines: ["I hold things for people. It's a living."] },
  { id: 'pomfret.b.crumbs', who: 'pomfret', again: true, lines: ["Crumbs this morning, heavy at times. Toast, by the look of it."] },
  { id: 'pomfret.b.six', who: 'pomfret', again: true, lines: ["Everybody back by six, please. That includes you."] },
  { id: 'pomfret.b.queue', who: 'pomfret', again: true, lines: ["If you pass the stall tonight, do try to look like a queue."] },
  { id: 'pomfret.b.hooks', who: 'pomfret', again: true, lines: ["The hooks are lovely today. The eyes won't look at anybody."] },
  { id: 'pomfret.b.tread', who: 'pomfret', again: true, lines: ["Mind where you tread. The drawing pin's asleep on his back again."] },
  { id: 'pomfret.b.vacancy', who: 'pomfret', again: true, lines: ["The sign says 'Full', madam. I just like the look of it."] },
  { id: 'pomfret.b.zip', who: 'pomfret', again: true, lines: ["We had a zip to stay once. Up and down all night."] },
  { id: 'pomfret.b.elastic', who: 'pomfret', again: true, lines: ["The elastic's moved out again. He'll be back."] },
  { id: 'pomfret.b.eclipse', who: 'pomfret', again: true, lines: ["Eclipse this afternoon. Two hours. It purred."] },
  { id: 'pomfret.b.bobbin', who: 'pomfret', when: { after: 'agnes.rent' }, again: true, lines: ["That bobbin's been round again about Agnes's corner. I said it was taken."] },
  { id: 'pomfret.b.machine', who: 'pomfret', when: { needle: 'machine' }, again: true, lines: ["The machine needle stayed with us once. He'd had breakfast, lunch and dinner by ten past eight."] },
  { id: 'pomfret.b.telephone', who: 'pomfret', when: { done: true }, again: true, lines: ["Telephone again last night. Set in about seven, cleared by nine."] },
];

const AGNES: Convo[] = [
  // ------------------------------------------------------------------ the first evening
  {
    id: 'agnes.first', who: 'agnes', when: { nights: [0] }, weight: 9,
    lines: [
      "Doll. Stand up straight.",
      pocket("I'm a rag doll. This is straight."),
      "Sixty years of being hit on the head, and look at me.",
      pocket("You've got a dent."),
      "*One* dent. Now, listen. Go through as many of them as you dare, and then pull.",
      pocket("Is that all?"),
      "That's all. It's taken me sixty years to get it that short.",
    ],
  },

  // ------------------------------------------------------------------ drill
  {
    id: 'agnes.carpet', who: 'agnes', when: { nights: [1, 12], pull: [0, BIG] }, weight: 5.63,
    lines: [
      "You had a good string of them last night. Where did you finish?",
      pocket("I just stopped."),
      "On what?",
      pocket("Nothing. There was a space."),
      "So you tied them all together and threw them at the carpet.",
      pocket("It was a good throw."),
      "Finish on the biggest one there, doll. Then he gets all his friends in the face.",
    ],
  },
  {
    id: 'agnes.minds', who: 'agnes', when: { nights: [2, 10] }, weight: 5.5,
    lines: [
      pocket("The tears have got numbers on."),
      "That's how much it minds.",
      pocket("Minds what?"),
      "Being shut. Pull harder than it minds and it shuts. Pull softer, it minds a bit less, and you go again.",
      pocket("They've got little holes down the sides, too."),
      "Lace them first. Then finish on it. It's no good shouting from across the road.",
    ],
  },
  {
    id: 'agnes.nine', who: 'agnes', when: { nights: [1, 16], hurt: [4] }, weight: 5.62,
    lines: [
      "How many did you have on that thread?",
      pocket("Nine."),
      "And then something hit you.",
      pocket("Yes."),
      "So how many did you have on that thread?",
      pocket("...None."),
      "Good. You can count. I was worried.",
    ],
  },
  {
    id: 'agnes.washing', who: 'agnes', when: { nights: [3, 18], pull: [0, BIG], after: 'agnes.nine' }, weight: 5.6,
    lines: [
      "You pulled at two.",
      pocket("You said not to be greedy."),
      "I said not to be *hit*. Two's a pair of socks. I want to see a line of washing.",
      pocket("They were good socks."),
    ],
  },
  {
    id: 'agnes.lost', who: 'agnes', when: { nights: [2, 16] }, weight: 5.61,
    lines: [
      pocket("I went over my own thread last night. I thought I'd done it wrong."),
      "What happened?",
      pocket("I got a pin back. And when I pulled, it went off like a cracker where it crossed."),
      "In the field, when you cross your own tracks, it's called being lost.",
      pocket("What's it called in a quilt?"),
      "Cross-stitch.",
    ],
  },
  {
    id: 'agnes.sheepdog', who: 'agnes', when: { nights: [4], after: 'agnes.lost' }, weight: 5.59,
    lines: [
      "What does a sheepdog do?",
      pocket("Barks."),
      "Goes *round*. Never touches one. Back across where he started, and there they all are in the middle, looking at each other.",
      pocket("I could do that with the thread."),
      "You could do that with the thread.",
      pocket("What's the barking for, then?"),
      "Morale.",
    ],
  },
  {
    id: 'agnes.whipstitch', who: 'agnes', when: { nights: [5] }, weight: 5.58,
    lines: [
      "Every hole down the tear, five on the thread, and finish on the tear itself. What would you call that?",
      pocket("Showing off."),
      "Whipstitch. The tear doesn't get a vote.",
      pocket("So it *is* showing off."),
    ],
  },
  {
    id: 'agnes.hem', who: 'agnes', when: { nights: [5], best: [0, 0] }, weight: 5.8,
    lines: [
      "All these nights, and you've not got past the first seam.",
      pocket("I know."),
      "First hem Nell ever did, she sewed it to the skirt she had on.",
      pocket("What happened?"),
      "She stood up.",
    ],
  },

  // ------------------------------------------------------------------ two years down the sofa
  {
    id: 'agnes.posted', who: 'agnes', when: { nights: [2] }, weight: 7,
    lines: [
      "You think that's dark? I did two years down the sofa.",
      pocket("Down the back of it?"),
      "Left-hand side. No lamp, no letters. When somebody sat down, you knew it was evening.",
      pocket("How did you end up there?"),
      "I was posted.",
      pocket("You fell off Nell's lap."),
      "I was *posted*, doll.",
    ],
  },
  {
    id: 'agnes.sixpence', who: 'agnes', when: { nights: [5], after: 'agnes.posted' }, weight: 7,
    lines: [
      pocket("Who else was down there?"),
      "Half a pencil. A humbug. A knight off a chess set, no idea where the rest of them had got to. And a sixpence.",
      pocket("That's something, a sixpence."),
      "They'd stopped taking them years before. Nobody'd told him. He used to lie there deciding what he'd buy.",
      pocket("Somebody should have said."),
      "There was a motion. The humbug was for telling him. I had the humbug moved.",
    ],
  },
  {
    id: 'agnes.pencil', who: 'agnes', when: { nights: [6], after: 'agnes.sixpence' }, weight: 3.8,
    lines: [
      pocket("What did you do all day, down the sofa?"),
      "Inspection at nine. Then drill. Evenings, the pencil gave us a reading. His own work.",
      pocket("What did he write it on?"),
      "There wasn't anything. That was what it was about.",
    ],
  },
  {
    id: 'agnes.tooth', who: 'agnes', when: { nights: [8], after: 'agnes.sixpence' }, weight: 7,
    lines: [
      "There was one more, down the sofa. I don't always mention him.",
      "Milk tooth. Came down the second winter. No size at all. He'd got it into his head that somebody was coming with a sixpence.",
      pocket("That's how it works, with teeth."),
      "So he kept telling us.",
      pocket("Agnes. You *had* a sixpence."),
      "I had a sixpence.",
    ],
  },
  {
    id: 'agnes.exchange', who: 'agnes', when: { nights: [9], after: 'agnes.tooth' }, weight: 7,
    lines: [
      pocket("What happened with the tooth?"),
      "I paraded them both. Read out the terms. One tooth, one sixpence, no change given.",
      pomfret("And the sixpence never knew? That he wasn't..."),
      "He was *spent*, Pomfret. He'd been waiting to be spent since before decimal.",
      pomfret("On a tooth."),
      "On a very good tooth.",
      narr("Mr. Pomfret finds he has something to see to on his other side."),
    ],
  },
  {
    id: 'agnes.wobble', who: 'agnes', when: { full: [1], after: 'agnes.posted' }, weight: 7,
    lines: [
      "That left sleeve of yours has a wobble in it.",
      pocket("It's always had that."),
      "She'd pricked herself. You can see where she stopped, and where she went on.",
      pocket("Where were you?"),
      "Down the sofa. I ought to have been on for that.",
      pocket("It's a good sleeve."),
    ],
  },
  {
    id: 'agnes.toffee', who: 'agnes', when: { words: [2], after: ['agnes.exchange', 'pomfret.macbeth'] }, weight: 7,
    lines: [
      pocket("How did you get out, in the end?"),
      "An arm came down. Up to the shoulder, jam on the fingers. It was after a toffee. It got me.",
      pocket("That's Linnet."),
      "Put me on her thumb and ran round the house. I'd told them all I'd send somebody back.",
      pocket("And did you?"),
      "I'm a thimble, doll. Who would I send?",
    ],
  },
  {
    id: 'agnes.foyer', who: 'agnes', when: { words: [4], after: 'agnes.toffee' }, weight: 7,
    lines: [
      "I know where that sofa is now. Theatre foyer. Nell lent it them for a farce and never got it back. People sit on it and wait for the bingo.",
      pocket("And the tooth's still down there."),
      "He could count to five when I knew him. Bingo goes up to *ninety*.",
    ],
  },
  {
    id: 'agnes.bingo', who: 'agnes', when: { done: true, after: 'agnes.foyer' }, weight: 7.2,
    lines: [
      "She's going to the bingo on Friday. With next door.",
      pocket("Nell is?"),
      "She keeps leaving me in her cardigan pocket, these days. I'll be in that foyer by half past seven.",
      pocket("The sofa."),
      "I said I'd send somebody.",
    ],
  },
  {
    id: 'agnes.ninety', who: 'agnes', when: { done: true, after: 'agnes.bingo' }, weight: 6,
    lines: [
      pocket("Was he there? The tooth."),
      "Left-hand side. Hasn't moved. He gave me the whole lot, one to ninety.",
      pocket("That must have taken a while."),
      "I wasn't going to *stop* him.",
    ],
  },
  {
    id: 'agnes.salute', who: 'agnes', when: { done: true, after: 'agnes.posted' }, weight: 7.4,
    lines: [
      pocket("It turns out I was posted here."),
      "Who by?",
      pocket("Linnet."),
      "How long were you out there without orders?",
      pocket("Twenty years."),
      narr("Dame Agnes has no arm to salute with. She salutes."),
      "Carry on, Pocket.",
    ],
  },

  // ------------------------------------------------------------------ last night
  {
    id: 'agnes.log', who: 'agnes', when: { end: 'fell' }, weight: 4.35,
    lines: [
      "For the log. Did you fall, or did you withdraw?",
      pocket("My arm came off."),
      "So you withdrew.",
      pocket("Both arms."),
      "'Withdrew, in several directions.' There.",
    ],
  },
  {
    id: 'agnes.strategic', who: 'agnes', when: { by: 'gave-up' }, weight: 5.7,
    lines: [
      "You walked out in the middle.",
      pocket("I was tired."),
      "You can't put 'tired'.",
      pocket("I was very tired."),
      "...I'll put 'strategic'. Sit down before you fall down.",
    ],
  },
  {
    id: 'agnes.warning', who: 'agnes', when: { end: 'dawn' }, weight: 5.1,
    lines: [
      "Half an hour a square. Less, if you're brisk. You knew that.",
      pocket("I was going to do just one more."),
      "And what happened?",
      pocket("Morning."),
      "Good Lord. With no warning?",
    ],
  },
  {
    id: 'agnes.good', who: 'agnes', when: { full: [2], end: 'finished' }, weight: 5.1,
    lines: [
      "All the way up.",
      pocket("All the way up."),
      "Good.",
      narr("Pocket waits."),
      "What? I've *said* it.",
    ],
  },
  {
    id: 'agnes.wolf', who: 'agnes', when: { end: 'fell', by: 'lint' }, weight: 5.5,
    lines: [
      "What got you?",
      pocket("Lint."),
      "*Lint.*",
      pocket("There was a lot of it."),
      "I've told Inch it was a wolf.",
      pocket("Two wolves."),
    ],
  },
  {
    id: 'agnes.chalk', who: 'agnes', when: { end: 'fell', by: 'snippet' }, weight: 5.5,
    lines: [
      "Those scissors draw a line in chalk before they run. Shows you exactly where they're going to be. Where were you?",
      pocket("On the line."),
      "Why?",
      pocket("It was chalk. You follow chalk."),
      "That's dressmaking, doll. This is the other thing.",
    ],
  },
  {
    id: 'agnes.upholstery', who: 'agnes', when: { end: 'fell', by: 'pincushion' }, weight: 5.5,
    lines: [
      "Beaten by *upholstery*.",
      pomfret("I can hear you, Agnes."),
      "Wait till he's thrown the lot, then go in. They're nothing without their pins.",
      pomfret("I can still hear you, Agnes."),
    ],
  },
  {
    id: 'agnes.tap', who: 'agnes', when: { end: 'fell', by: 'thimble' }, weight: 5.5,
    lines: [
      "One of mine. Tin hat, no conversation.",
      pocket("I shouted at him. He didn't hear."),
      "They go deaf. All those years of being hit. Get round behind him, he turns like a wardrobe.",
      pocket("Does it happen to all of you?"),
      "Tap me.",
      narr("Pocket taps. It rings."),
      "There. Clear as a bell. ...Do it again tomorrow.",
    ],
  },
  {
    id: 'agnes.antique', who: 'agnes', when: { end: 'fell', by: 'moth' }, weight: 5.5,
    lines: [
      "Did you lay a line and wait for them to fly into it?",
      pocket("Yes."),
      "They go *over*, doll. They've got wings. You'll wait there till you're an antique.",
      pocket("I'm thirty-five."),
      "Well, then. Go and fetch them.",
    ],
  },
  {
    id: 'agnes.lawn', who: 'agnes', when: { end: 'fell', best: [2], last: [0, 0] }, weight: 5.5,
    lines: [
      "You've got past what holds the Harbour. And last night you were beaten by the lawn.",
      pocket("I wasn't looking at the lawn."),
      "No. That's how it gets you.",
    ],
  },
  {
    id: 'agnes.onpins', who: 'agnes', when: { end: 'fell', by: ['scarecrow', 'crow'] }, weight: 5.5,
    lines: [
      "What was it guarding?",
      pocket("Nothing. I asked it why I couldn't go past."),
      "And what did it say?",
      pocket("It said because it said so."),
      "Hm. I've used that.",
      pocket("Does it work?"),
      "On pins.",
    ],
  },
  {
    id: 'agnes.ladder', who: 'agnes', when: { end: 'fell', by: PUPPETEER }, weight: 5.5,
    lines: [
      "I hear there were strings.",
      pocket("They went right up into the dark. I couldn't see who had the other end."),
      "Thirty-one years in the theatre, doll. It's a man up a ladder with a sandwich.",
    ],
  },
  {
    id: 'agnes.backhalf', who: 'agnes', when: { end: 'fell', by: ['horse', 'horsefront', 'horseback'] }, weight: 5.5,
    lines: [
      "Trampled. By a pantomime horse.",
      pocket("It was the back half."),
      "It's always the back half. He can't see where he's going, and he thinks it's his big moment.",
    ],
  },
  {
    id: 'agnes.critic', who: 'agnes', when: { end: 'fell', by: 'critic' }, weight: 5.5,
    lines: [
      "A critic got you.",
      pocket("He said he'd seen it before."),
      "Had he?",
      pocket("It was the same as the last one."),
      "I can't *stand* it when they're right.",
    ],
  },
  {
    id: 'agnes.footsteps', who: 'agnes', when: { end: 'fell', by: 'shoulder' }, weight: 5.5,
    lines: [
      "It's only Grandmother's Footsteps. You keep looking at it, and it can't move.",
      pocket("I did keep looking at it."),
      "Well?",
      pocket("There was a kettle behind me."),
    ],
  },
  {
    id: 'agnes.paper', who: 'agnes', when: { end: 'fell', by: SHEARS }, weight: 5.5,
    lines: [
      "They were ours once, those shears. Best steel in the room. Then somebody cut paper with them, and they were out in the kitchen by teatime.",
      pocket("Who did?"),
      "...Upstairs. They've done bacon ever since.",
      "There's only the one screw keeping that pair together. When it goes, doll, *you're* the screw.",
    ],
  },
  {
    id: 'agnes.liedown', who: 'agnes', when: { pull: [HUGE] }, weight: 5.5,
    lines: [
      "Inch measured that pull of yours. He's had to lie down.",
      pocket("What's wrong with him?"),
      "He wanted to exaggerate it. He couldn't think of anything bigger.",
      pocket("So it was good."),
      "I said Inch was lying down. Don't put words in my mouth.",
    ],
  },
  {
    id: 'agnes.didyougo', who: 'agnes', when: { hurt: [0, 0] }, weight: 5.7,
    lines: [
      "Turn round. Arms up. Other side.",
      pocket("There's nothing there."),
      "Not a mark on you.",
      pocket("No."),
      "Did you *go*?",
    ],
  },
  {
    id: 'agnes.gap', who: 'agnes', when: { hurt: [8] }, weight: 5.64,
    lines: [
      "I stopped counting at eight.",
      pocket("I was waiting for a gap."),
      "Don't wait for one. Lunge. Nobody can lay a finger on you halfway through a lunge.",
      pocket("What about when I stop?"),
      "When you stop, you're a cushion.",
      pomfret("And what's *wrong* with that?"),
    ],
  },

  // ------------------------------------------------------------------ the story turns
  {
    id: 'agnes.saucer', who: 'agnes', when: { full: [1], words: [0, 0] }, weight: 8,
    lines: [
      "Sixty years on that hand. You'd think I'd have known.",
      pocket("How would you?"),
      "She takes me off first. Every morning. Puts me down in the saucer, facing the wall.",
      pocket("Facing the wall."),
      "I thought it was manners.",
    ],
  },
  {
    id: 'agnes.wickminds', who: 'agnes', when: { full: [1], done: false, after: 'wick.first' }, weight: 6,
    lines: [
      "*You* said it was moths.",
      pomfret("*You* said it was moths, Agnes. I merely stocked for it."),
      pocket("We all said it was moths."),
      "Where is the boy?",
      pomfret("On the lampshade. He says he doesn't mind."),
      narr("They look at the lampshade. It would be easier if he minded."),
    ],
  },
  {
    id: 'agnes.kettle', who: 'agnes', when: { words: [1, 1] }, weight: 8,
    lines: [
      "Six letters, that word of yours. She was all morning taking it out.",
      pocket("You can't see from the saucer."),
      "I can hear. The kettle boiled twice and nobody got up.",
    ],
  },
  {
    id: 'agnes.onoff', who: 'agnes', when: { words: [2, 2] }, weight: 8,
    lines: [
      "Four times she had me on for that.",
      pocket("It's only a question mark."),
      "On. Off. On. Off. Went and stood at the window. On. Did the hook. Off. ...On again, for the dot.",
    ],
  },
  {
    id: 'agnes.hat', who: 'agnes', when: { words: [3, 3] }, weight: 8,
    lines: [
      "That 'no' was me. I was on duty.",
      pocket("I know."),
      "I push what I'm given, doll.",
      pocket("It's good stitching."),
      "She did it with her hat on. That, and a whole row in every part of it. She never went anywhere. She just had the hat on.",
    ],
  },
  {
    id: 'agnes.eitherside', who: 'agnes', when: { words: [3, 3] }, weight: 7.5,
    lines: [
      "Do you want to hit something?",
      pocket("No."),
      pomfret("Do you want to *buy* something?"),
      pocket("No."),
      narr("They settle down, one on each side of her."),
      pocket("What are you doing?"),
      "I live here.",
      pomfret("I'm closed."),
    ],
  },
  {
    id: 'agnes.weddings', who: 'agnes', when: { words: [4, 4] }, weight: 8,
    lines: [
      "She sat down for that one.",
      pocket("For 'I can't'."),
      "Moved the lamp over. Pulled the chair right in. She only does that for wedding dresses.",
      "And then no patience for anything else. Started one. Got up. Started the next. There's needles all over it, doll. Mind your feet.",
    ],
  },
  {
    id: 'agnes.thef', who: 'agnes', when: { words: [5], done: false }, weight: 8,
    lines: [
      pocket("She says she's fine."),
      "I was on for it.",
      pocket("And is she?"),
      narr("Dame Agnes turns round, so that the lamp falls on her other side. There's a dent in it."),
      pocket("That's new."),
      "That's just the F.",
    ],
  },
  {
    id: 'agnes.cardigan', who: 'agnes', when: { words: [5], done: false }, weight: 7.5,
    lines: [
      "I've heard her say that once before. The winter Linnet went. Next door asked after her, on the step.",
      pocket("And Nell said, 'I'm fine.'"),
      "Said it, and shut the front door on her own cardigan. And stood there.",
      pocket("She could have opened it again."),
      "Next door was still on the step, doll.",
    ],
  },
  {
    id: 'agnes.soup', who: 'agnes', when: { done: true }, weight: 8,
    lines: [
      "She forgot to take me off. I was on for the whole of that telephone call. Two hours.",
      pocket("What did they say?"),
      "That's private.",
      pocket("Agnes."),
      "Soup, mostly.",
    ],
  },
  {
    id: 'agnes.leaning', who: 'agnes', when: { done: true }, weight: 7.8,
    lines: [
      "She finished the tune.",
      pocket("I heard."),
      "Twenty years I've been leaning on those last two bars. I went straight over. We all did.",
      pomfret("I rolled as far as the scissors."),
      pocket("Is everybody all right?"),
      "Never better. We can't find the strawberry.",
    ],
  },

  // ------------------------------------------------------------------ and Mr. Pomfret
  {
    id: 'agnes.rent', who: 'agnes', when: { nights: [4], after: 'agnes.posted' }, weight: 5.5,
    lines: [
      "Ask him what he did when I got back from the sofa.",
      pomfret("I said 'welcome home'."),
      "He gave me a bill. Two years' rent, on a space I wasn't in.",
      pomfret("It was your space. I'd turned away a very good bobbin."),
      pocket("So you kept it for her."),
      narr("Nobody says anything. A pin settles."),
      pomfret("It was going spare."),
    ],
  },
  {
    id: 'agnes.complaints', who: 'agnes', when: { nights: [4], after: 'inch.complaints' }, weight: 3.4,
    lines: [
      "Twenty-six complaints he's put in this month. Not one about me.",
      pocket("That's nice."),
      "It's an insult. I've put in twelve about *him*.",
      pocket("Perhaps he doesn't mind you."),
      "That'll be thirteen.",
    ],
  },

  // ------------------------------------------------------------------ off duty
  {
    id: 'agnes.lean', who: 'agnes', when: { nights: [3], full: [0, 0] }, weight: 5.34,
    lines: [
      "Who does your mending?",
      pocket("Nobody. It wears off."),
      "That's been *sewn*, doll. No thimble, either. Look at the lean on it.",
      pocket("Is it bad?"),
      "It's beautiful. That's what annoys me.",
    ],
  },
  {
    id: 'agnes.humming', who: 'agnes', when: { nights: [6], done: false }, weight: 5.5,
    lines: [
      "She hums when she sews. I keep time.",
      pocket("She never gets to the end."),
      "No. And every night the whole box leans, doll. You can't help it.",
    ],
  },
  {
    id: 'agnes.occupied', who: 'agnes', when: { nights: [4], after: 'cat.box' }, weight: 3.5,
    lines: [
      "We were occupied this afternoon. It came in over the side and sat down.",
      pocket("That was the cat."),
      "I gave the order to withdraw.",
      pocket("She was sitting on you."),
      "We withdrew in *spirit*.",
    ],
  },
  {
    id: 'agnes.heart', who: 'agnes', when: { nights: [6], done: false }, weight: 7,
    lines: [
      "That heart on your coat's in a different hand.",
      pocket("Different from what?"),
      "From the rest of you. Good thread, workroom red, and stitches like people getting off a bus. What's under it?",
      pocket("It's sewn shut. I don't like to pry."),
    ],
  },
  {
    id: 'agnes.bare', who: 'agnes', when: { words: [1], done: false, after: 'agnes.saucer' }, weight: 7.1,
    lines: [
      "That lean on your stitches. That's somebody working without a thimble.",
      pocket("It's Nell."),
      "What's Nell?",
      pocket("Who mends me. In the mornings, when she's finished unpicking."),
      "When she's taken me off.",
      "Bare-fingered. That *hurts*, doll. That's what I'm for.",
    ],
  },
  {
    id: 'agnes.horse', who: 'agnes', when: { nights: [6], words: [0, 4] }, weight: 3.8,
    lines: [
      pocket("How did you get the dent?"),
      "Pantomime horse. Two thicknesses of hide, the night before we opened.",
      pocket("Which end?"),
      "The important end.",
      pocket("The head."),
      "*No*, doll.",
    ],
  },
  {
    id: 'agnes.dame', who: 'agnes', when: { nights: [5] }, weight: 3.9,
    lines: [
      pocket("Who made you a Dame?"),
      "Widow Twankey.",
      pocket("She's not a real person. She's in a pantomime."),
      "Nine petticoats, doll. She was real to *me*.",
    ],
  },
  {
    id: 'agnes.thimbleful', who: 'agnes', when: { nights: [5] }, weight: 3.6,
    lines: [
      "Nell says she only ever has a thimbleful of sherry.",
      pocket("That's sensible."),
      "Christmas Eve it was fourteen thimblefuls. I was the thimble.",
    ],
  },
  {
    id: 'agnes.rolling', who: 'agnes', when: { nights: [7] }, weight: 3.7,
    lines: [
      "She dropped me again today.",
      pocket("Are you hurt?"),
      "I *roll*, doll. I'm known for it. I got under the dresser once and it took her the whole evening.",
      pocket("You didn't get far today."),
      "It's a long way down for her now. I stopped by her foot.",
    ],
  },
  {
    id: 'agnes.sizeten', who: 'agnes', when: { nights: [5] }, weight: 3,
    lines: [
      "She was nine when she got me. I was a size ten.",
      pocket("You'd have fallen off."),
      "Twice a row. So she packed me with blotting paper.",
      pocket("That's not very dignified."),
      "I was mortified. And then one day there wasn't any paper in, and neither of us had noticed.",
    ],
  },
  {
    id: 'agnes.rain', who: 'agnes', when: { nights: [6] }, weight: 3,
    lines: [
      narr("Dame Agnes is listening to the rain on the window."),
      pocket("What is it?"),
      "Sh.",
      narr("It goes on for some time."),
      "...Good rain.",
    ],
  },

  // ------------------------------------------------------------------ in passing
  { id: 'agnes.b.shoulders', who: 'agnes', again: true, lines: ["Shoulders, doll."] },
  { id: 'agnes.b.finish', who: 'agnes', again: true, lines: ["Finish on somebody."] },
  { id: 'agnes.b.checked', who: 'agnes', again: true, lines: ["Off you go. It won't sew itself. We've checked."] },
  { id: 'agnes.b.pins', who: 'agnes', again: true, lines: ["Don't look at the pins. It encourages them."] },
  { id: 'agnes.b.back', who: 'agnes', again: true, lines: ["If it's got a front, it's got a back."] },
  { id: 'agnes.b.fanfare', who: 'agnes', again: true, lines: ["Waiting for a fanfare? *Ting.* There you are."] },
  { id: 'agnes.b.ten', who: 'agnes', again: true, lines: ["Ten lunges before you go. I'll know if it's nine."] },
  { id: 'agnes.b.dry', who: 'agnes', again: true, lines: ["That dull little tap when you're out of pins? That's me, doll. That's my head."] },
  { id: 'agnes.b.onedent', who: 'agnes', when: { words: [0, 4] }, again: true, lines: ["Sixty years. One dent."] },
  { id: 'agnes.b.twodents', who: 'agnes', when: { words: [5] }, again: true, lines: ["Sixty years. Two dents. We don't discuss the second."] },
  { id: 'agnes.b.upstairs', who: 'agnes', when: { words: [0, 0] }, again: true, lines: ["Quiet upstairs."] },
  { id: 'agnes.b.bodkin', who: 'agnes', when: { needle: 'bodkin' }, again: true, lines: ["That bodkin of yours. Blunt. Heavy. Doesn't rush. ...Is it spoken for?"] },
  { id: 'agnes.b.hook', who: 'agnes', when: { needle: 'hook' }, again: true, lines: ["That crochet hook's not one of ours, doll. He's *wool*."] },
  { id: 'agnes.b.upholstery', who: 'agnes', when: { needle: 'curved', after: 'agnes.posted' }, again: true, lines: ["Upholstery needle, that. One came past us once, down the sofa. It didn't stop."] },
  { id: 'agnes.b.wales', who: 'agnes', when: { after: 'inch.wales' }, again: true, lines: ["Inch has thought of Wales. There'll be no living with him."] },
  { id: 'agnes.b.atease', who: 'agnes', when: { done: true }, again: true, lines: ["At ease, doll. ...No, I can't tell the difference either."] },
];

export const HUB_A: Convo[] = [...POMFRET, ...AGNES];
