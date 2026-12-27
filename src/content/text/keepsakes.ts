// Small story squares, met between fights. Read docs/WRITING.md before touching a line.
//
// The card shows the label, and the price if there is one, and nothing else. So the label has to carry the bargain: a choice that costs time
// sounds long, one that costs stuffing sounds like it might hurt, one that costs a patch sounds like a bad idea. Every card has at least one
// choice that costs nothing.
//
//  - `cost` is taken by the game. Do not take it again in the effects.
//  - clock+N spends minutes, clock-N finds them. Sums quoted in the prose are the sums in the effects: change both or neither.
//  - x.2 is for somebody who has already met x.1, on this night or any other. It should still make sense to somebody who has not.
//
// Shared with other files, so change both or neither. Every one of these has to work by itself as well:
//    coat (btn.eye: four blue buttons, one of them is hers), change (btn.maid: nine seconds), curtain (reel.hem: the landing curtain, four
//    inches), doorframe (inch.door: nineteen marks, one a birthday, on tiptoe at seven), telephone (inch.number: an L, eleven figures),
//    sorry (btn.porter and btn.glove: one suitcase, one glove), horse (reel.elastic: the window under the tail), scissors (agnes.paper: what
//    became of the shears), bird (inch.bars: the tune stops short), ferry (reel.navy: the harbour-master).
import type { Keepsake } from './types.ts';

export const KEEPSAKES: Keepsake[] = [
  // ------------------------------------------------------------------ the garden
  {
    id: 'coats', band: 0, title: `Planting Out`,
    motif: `a row of flowerpots, one with a cuff coming up, and a stick that says COATS`,
    text: `A row of flowerpots, each with a button planted in it, and a lolly stick that says COATS. On Monday they were shirt buttons. It's Friday now, and they are overcoat buttons. Somebody tall has been getting up early.`,
    choices: [
      { label: `Dig them up`, result: `Some excellent buttons, a quantity of earth, and a worm who had been led to expect a duffel coat.`, effects: ['buttons+15'] },
      { label: `Water them, and see what comes up`, result: `Nothing, for ten minutes. Then an elbow.`, effects: ['clock+10', 'patch:random', 'slip:random'] },
      { label: `Plant a dozen of your own`, cost: 12, result: `A waistcoat comes up, your size, lined. You wear it under everything and don't discuss it.`, effects: ['maxhp+1'] },
    ],
  },
  {
    id: 'bicycle', band: 0, title: `As Far as the Gate`,
    motif: `a small bicycle riding itself across a lawn`,
    text: `A small bicycle is wobbling round the lawn on its own. "Have you got me?" it keeps saying, over its shoulder. Nobody has got it. Nobody has had it since the gate.`,
    choices: [
      { label: `"Got you."`, result: `It goes twice round the lawn, dropping things out of the basket, and away down Tern Street, telling everybody it could never do this on its own.`, effects: ['buttons+16'] },
      { label: `Tell it there's nobody there`, result: `It looks round. It's always the looking round that does it. You sit on the grass together for a bit. "It was quite good up to then, though," it says.`, effects: ['slip:zigzag'] },
      { label: `Get on. It's downhill.`, result: `It has a bell and no brakes. You arrive fifty minutes early, through a hedge.`, effects: ['hp-1', 'clock-50'] },
    ],
  },
  {
    id: 'marrow', band: 0, title: `Class Four: Marrows`,
    motif: `two prize marrows on a trestle table, one of them with a zip`,
    text: `The marrow with the card that says SECOND would like your honest opinion of the one that came first. You go along the table and have a look. The one that came first is green velvet, and has a zip.`,
    choices: [
      { label: `Mention the zip`, result: `"A zip," says the marrow. It hands over its prize money and asks if it could have a minute. Then it says, "Lovely finish, though."`, effects: ['buttons+15'] },
      { label: `Say it was very close`, result: `The marrow swells. You can hear it. They're going to have to take a door off to get it home.`, effects: ['hp+1'] },
      { label: `Undo the zip and help yourself`, result: `Good clean wadding, hardly used. It takes half an hour to get it looking like a marrow again. It still comes first.`, effects: ['clock+30', 'hp+3'] },
    ],
  },
  {
    id: 'tortoise', band: 0, title: `The Tortoise Is Up`,
    motif: `a tortoise looking out of a box of straw`,
    text: `The tortoise has just woken up. He got into his box of straw in October, when there were two coats on the pegs in the hall. Now there's one. "What did I miss?" he says.`,
    choices: [
      { label: `Sit down and tell him`, result: `You tell him all of it, including the pipes. He thinks about it for a long time, even for him. "Over *what*?" he says.`, effects: ['clock+20', 'maxhp+1'] },
      { label: `Say not much`, result: `"Good," says the tortoise. "I always think there'll be something."`, effects: ['hp+1'] },
      { label: `Ask if there's room in there for an hour`, result: `There is. It's very good straw. You wake up feeling much better, and nothing has been sorted out.`, effects: ['clock+60', 'hp+5'] },
    ],
  },
  {
    id: 'tidy', band: 0, title: `Some Very Bad Sewing`,
    motif: `a square of enormous crooked stitches with a card pinned to the corner`,
    text: `All the other squares in this quilt have been gone over twice. This one was sewn by somebody of about six. The stitches are the size of gateposts and go where they like, and there's a card pinned on in a grown-up's writing. DO NOT TIDY.`,
    choices: [
      { label: `Look at the back`, result: `Every corner has been reinforced from behind, in very small stitches, where it doesn't show.`, effects: ['clock+10', 'patch:reinforce'] },
      { label: `Try one like that yourself`, result: `It is surprisingly hard to do one that badly on purpose. You have some the same on the front of your coat, as it happens.`, effects: ['slip:random'] },
      { label: `Tidy one. Just one.`, result: `It was the one holding up the others. Things go on landing for some time.`, effects: ['patch:lose', 'buttons+45'] },
    ],
  },
  {
    id: 'bird', band: 0, title: `Requests`,
    motif: `a small brown bird on a fence post, beak wide open`,
    text: `The small brown bird on the fence will not stop singing. The gate, the drainpipe and a lady two doors down have clubbed together, and will give twenty buttons to whoever can shut it up. It does take requests, but they have to be for this one.`,
    choices: [
      { label: `Request this one`, result: `It says it had a feeling you would.`, effects: ['hp+1'] },
      { label: `Ask it to stop`, result: `It stops. They pay up. Later on the lady two doors down opens her window, and looks out, and leaves it open.`, effects: ['buttons+20'] },
      { label: `Stay a while, and join in`, result: `You only know the one she hums, and nobody has ever heard the end of that. The bird has plenty of ends. It lets you have one.`, effects: ['clock+30', 'hp+2', 'slip:random'] },
    ],
  },
  {
    id: 'lint', band: 0, title: `You Are Under Attack`,
    motif: `a very small ball of grey fluff with both fists up`,
    text: `A very small piece of lint has followed you from the last square. It has its fists up, with the thumbs inside. The rest of its side seem to have gone home without it.`,
    choices: [
      { label: `Put yours up`, result: `It runs at you with its eyes shut. You fall over, to be fair to it. Then it comes and asks if you're all right.`, effects: ['hp+1'] },
      { label: `Show it where the thumbs go`, result: `It's a quick learner. It says thank you, and hits you.`, effects: ['slip:random'] },
      { label: `Ask if it wants carrying`, result: `It says it isn't tired. You wait twenty minutes. You'd put it in your pocket, but that's sewn up, so it goes in your sleeve.`, effects: ['clock+20', 'maxhp+1'] },
    ],
  },

  // ------------------------------------------------------------------ the harbour
  {
    id: 'ferry.1', band: 1, title: `A Very Small Ferry`,
    motif: `a ferry the size of a soap dish, with one funnel and a cork for a captain`,
    text: `The ferry is about the size of a soap dish. EXACT CHANGE ONLY, says the sign. The fare is seven. The captain, who is a cork, has never once been given exact change, and has a speech about it.`,
    choices: [
      { label: `Give him exactly seven`, cost: 7, result: `He counts it. He counts it again. He doesn't say a word the whole way over. He had only prepared for the other thing.`, effects: ['clock-40'] },
      { label: `Give him ten and say keep it`, cost: 10, result: `"It isn't about the money," says the captain, and explains what it is about. You get off knowing four knots, and with strong views on harbour-masters.`, effects: ['slip:random', 'notion:random'] },
      { label: `Walk round`, result: `It's four steps. You pick up fourteen buttons on the far side, where people have thrown them, and then, to be polite, you stand and wait while the ferry arrives.`, effects: ['buttons+14'] },
    ],
  },
  {
    id: 'ferry.2', band: 1, title: `The Same Ferry`,
    motif: `the same little ferry with its sign freshly painted, the brush still wet`,
    text: `The small ferry has had its sign repainted. CHANGE GIVEN, it says. The captain has been practising. "Go on," he says. "Give me something awkward."`,
    choices: [
      { label: `Give him twenty for a seven`, cost: 20, result: `He shuts his eyes and gives you forty-one. "Is that it?" he says. You tell him that's it exactly.`, effects: ['buttons+41'] },
      { label: `Give him exactly seven`, cost: 7, result: `"Thank you," says the captain. "No, that's very helpful." You can see him being professional about it all the way across.`, effects: ['clock-40'] },
      { label: `Ask who taught him`, result: `"There was a girl used to pay me in shells," he says. "What do you give somebody out of a whelk?" He has still got the whelk.`, effects: ['hp+1'] },
    ],
  },
  {
    id: 'lost', band: 1, title: `Lost Property`,
    motif: `a luggage label in a peaked cap behind a counter, holding a pencil`,
    text: `The clerk at Lost Property is a luggage label with a pencil. He asks what you've lost. "Nothing," you say. He writes it down. "Colour?" he says.`,
    choices: [
      { label: `"Blue."`, result: `He goes in the back, and comes out with a kite, one wellington and a school hat. "None of these," you say, when you have finished looking at the hat.`, effects: ['notion:random'] },
      { label: `Swap your needle for one nobody came for`, result: `They're on a shelf in the back, next to half a cello and a ventriloquist's dummy, who says somebody's coming for him. You choose quickly.`, effects: ['needle:random', 'slip:random'] },
      { label: `Hand yourself in`, result: `He looks you up. "Nobody's been in," he says. You don't say anything. "A lot of people don't know there's an office," he says, and puts the kettle on.`, effects: ['clock+10', 'hp+2'] },
    ],
  },
  {
    id: 'coat', band: 1, title: `A Coat on the Railings`,
    motif: `a child's coat on harbour railings, three blue buttons and a loose thread`,
    text: `A child's coat is hanging on the harbour railings. It has three blue buttons, and a bit of thread where there used to be a fourth. "How's it getting on?" it says. It takes you a moment. It means your left eye.`,
    choices: [
      { label: `Let it have a look`, result: `You stand up close. For a minute there are four of them in a row again. "She never did it up, you know," says the coat. "Not once."`, effects: ['slip:matched'] },
      { label: `Get in the pocket for a while`, result: `It still fits. There's sand in it, and a toffee paper, and the corner you used to hold on to. Presently the coat begins to sway, as if somebody were walking it home.`, effects: ['clock+40', 'maxhp+1', 'hp+1'] },
      { label: `Ask for the other three`, result: `"Have them," says the coat. "They were only ever for show. There's eighteen more gone down the lining." It has some trouble with the last one.`, effects: ['buttons+21'] },
    ],
  },
  {
    id: 'band', band: 1, title: `A Small Audience`,
    motif: `a brass band on a wet bandstand, playing to rows of folding chairs`,
    text: `It's raining on the bandstand. The band has been told it can go home when somebody claps. There are sixty empty chairs, and you. You clap. You're made of cloth.`,
    choices: [
      { label: `Bang two buttons together`, result: `They stop halfway through a note. "Oh, thank God," says the tuba. They're gone within the minute, and they've left the collection behind.`, effects: ['buttons+15'] },
      { label: `Stay for the second half`, result: `Two marches, a hymn, and something from an opera that the cornet should not have attempted. You clap all the way through, in your way.`, effects: ['clock+30', 'hp+2', 'slip:random'] },
      { label: `Conduct, standing by the cymbals`, result: `You use the needle. The cymbals have waited years for somebody to point at them.`, effects: ['hp-1', 'slip:random', 'slip:random'] },
    ],
  },
  {
    id: 'sorry', band: 1, title: `An Announcement`,
    motif: `a station loudspeaker on a post, hanging its head`,
    text: `The loudspeaker at the station is apologising for the late running of the 6.14. Then it apologises for the weather, and for the sandwiches, and for something it said at a wedding.`,
    choices: [
      { label: `"That's all right."`, result: `There's a long crackle. "Is it?" says the loudspeaker. "Is it really?"`, effects: ['hp+1'] },
      { label: `Ask about the early train`, result: `"Left on time," says the loudspeaker. "I'm so sorry. It's the only one that ever has."`, effects: ['clock-30'] },
      { label: `Wait on the platform`, result: `There's frost, and a girl with a suitcase and only the one glove. She keeps putting the other hand in her coat pocket, and taking it out again. Cold, probably.`, effects: ['clock+40', 'maxhp+1', 'hp+1'] },
    ],
  },
  {
    id: 'jigsaw', band: 1, title: `Nine Hundred and Ninety-Nine`,
    motif: `a jigsaw of a harbour with one piece sitting a little way off`,
    text: `There's a jigsaw of the harbour on a tray, all done but for one piece. The piece is sitting about a foot away. It knows. It has been told that it's sky, and wants some time to get used to the idea.`,
    choices: [
      { label: `Tell it there's no hurry`, result: `"Thank you," says the piece. From the tray comes a small sigh, in nine hundred and ninety-nine places.`, effects: ['hp+1'] },
      { label: `Put it in, like it or not`, result: `It fights you all the way. It is sky. It's rather a good bit, too, with half a gull.`, effects: ['hp-1', 'patch:reinforce', 'notion:random'] },
      { label: `Be sky for half an hour`, result: `You lie down in the gap and do your best. You're not a natural. You look like weather.`, effects: ['clock+30', 'hp+3'] },
    ],
  },

  // ------------------------------------------------------------------ the theatre
  {
    id: 'calico.1', band: 2, title: `The Calico`,
    motif: `a plain calico dress stuck all over with pins, waiting in the wings`,
    text: `Before you make a good dress you make a calico one, to find out where the mistakes are going to be. This one has been in the wings ever since, with the pins still in, word perfect. She wonders if the green one looks at all tired to you.`,
    choices: [
      { label: `Say she's never looked better`, result: `"Oh, good," says the calico, after a moment. "No, that's good." She says you may as well have one of her pins, then.`, effects: ['notion:random'] },
      { label: `Say you thought you heard a cough`, result: `It's all round the company in four minutes. By the interval the green one has lost her voice, from people asking after it. There's a collection. You seem to be holding it.`, effects: ['buttons+18'] },
      { label: `Take her pins out, one by one`, result: `It takes a while. She moves her arms about. "Oh," she says. "I thought that was just what it was like."`, effects: ['clock+30', 'patch:reinforce', 'notion:random'] },
    ],
  },
  {
    id: 'calico.2', band: 2, title: `The Calico Goes On`,
    motif: `the plain calico dress in one big circle of light`,
    text: `The green dress is off tonight. It's her zip. The calico has four minutes, and is standing in the wings saying her first line over and over. It's a good line. It is from a different play.`,
    choices: [
      { label: `Tell her which play it is`, result: `"Oh, *that* one," says the calico, and goes on like somebody going out for the milk.`, effects: ['hp+1'] },
      { label: `Keep quiet, and see what happens`, result: `By the second act they have all come over to hers, where the king has a much better part.`, effects: ['patch:random', 'slip:random'] },
      { label: `Lend her fifteen buttons`, cost: 15, result: `She goes on with fifteen buttons down the front and no two the same. *Distinctive*, says the paper. She won't hear of you leaving without the petticoat.`, effects: ['maxhp+1'] },
    ],
  },
  {
    id: 'change', band: 2, title: `Quick Change`,
    motif: `two hands in the dark holding up a costume that is half duchess, half fish`,
    text: `Two hands come out of the dark and start undoing your coat. "Nine seconds," says somebody, through a mouthful of pins. "Arms. Are you the duchess or the fish?"`,
    choices: [
      { label: `"The duchess."`, result: `You're sewn into six yards of velvet and pushed out into the light, where you say, "My jewels!" It turns out to be right.`, effects: ['buttons+16'] },
      { label: `"The fish."`, result: `The fish has a solo. When you get your coat back there's something different about it.`, effects: ['patch:random', 'slip:random'] },
      { label: `"There's been a mistake."`, result: `"There generally is," say the hands, and do you up again. They do a bit of your shoulder while they're there, that you hadn't mentioned.`, effects: ['hp+1'] },
    ],
  },
  {
    id: 'horse', band: 2, title: `Half a Horse`,
    motif: `the back half of a pantomime horse, standing by itself`,
    text: `The back half of a pantomime horse is standing by the stage door, where it was left. The front half went off with a touring company at the end of the season. He has written twice.`,
    choices: [
      { label: `Ask what he wrote`, result: `"The first one says he's got as far as Goole," says the back half. "The second one says he's left Goole."`, effects: ['hp+1'] },
      { label: `Be the front half, twice round`, result: `He always went left, apparently. You go right. There's a gasp from the little window under the tail.`, effects: ['clock+30', 'patch:reinforce', 'hp+1'] },
      { label: `Suggest that it sits down`, result: `There's a long creak, and a fair amount of change falls out. "Do you know," says the back half, "nobody ever said."`, effects: ['buttons+14'] },
    ],
  },
  {
    id: 'curtain', band: 2, title: `First Night`,
    motif: `a landing curtain on a theatre stage, four inches too short, holding very still`,
    text: `The theatre's own curtain is away being cleaned, and the one off the landing at number four has been asked to stand in. It's very nervous. It comes down four inches short, and tells people it was moths. You used to be the four inches.`,
    choices: [
      { label: `Fill the gap, for the overture`, result: `You can't do the whole width, so you do the middle. "There you are," says the curtain. "I've had a draught there for thirty-five years."`, effects: ['clock+20', 'maxhp+1'] },
      { label: `Go over and say hello`, result: `It has told everybody about you. "This is the one that tripped up the vicar," it says.`, effects: ['hp+1'] },
      { label: `Ask if it can spare any more`, cost: 8, result: `It thinks about it. "In for a penny," it says. From now on the front row will be able to see everybody's knees.`, effects: ['patch:random', 'slip:random'] },
    ],
  },
  {
    id: 'bingo', band: 2, title: `Legs Eleven`,
    motif: `a bingo card with one number left to mark off`,
    text: `The theatre does bingo now. A man made of felt is reading out numbers to four hundred tip-up seats. "Eyes down," he says. Yours are sewn on, so it's more of a lean.`,
    choices: [
      { label: `Play a card`, cost: 8, result: `You only want one more for the line. "One and nine," says the caller. "Goodbye, teens." It's a moment before you remember to shout.`, effects: ['buttons+28'] },
      { label: `Play six at once`, cost: 30, result: `You win on two and lose on three. The sixth turns out to be a menu.`, effects: ['patch:random', 'slip:random', 'slip:random', 'notion:random'] },
      { label: `Look under the seats`, result: `Fourteen buttons, some toffee, and a programme from when there were plays. *Costumes, E. Marsh.* It's on the back page, under the ices.`, effects: ['buttons+14'] },
    ],
  },
  {
    id: 'hook', band: 2, title: `Hook and Eye`,
    motif: `a hook and an eye half an inch apart, facing opposite ways`,
    text: `The hook and the eye are not speaking. They are half an inch apart, at the top of a skirt that has been falling down since act one. Each of them asks you to tell the other that they're perfectly all right as they are.`,
    choices: [
      { label: `Pass it on, word for word`, result: `You go to and fro for half an hour. It's the same message every time. By the end you are doing the voices.`, effects: ['clock+30', 'hp+2', 'notion:random'] },
      { label: `Improve it a little`, result: `You tell the eye that the hook is sorry. "I never said that," says the hook. "No," says the eye. "I thought it was a bit well put." The skirt goes up all the same.`, effects: ['slip:random'] },
      { label: `Push them together, and mind the point`, result: `There's some language. Then there's a click.`, effects: ['hp-1', 'patch:reinforce', 'slip:matched'] },
    ],
  },

  // ------------------------------------------------------------------ the kitchen
  {
    id: 'supper.1', band: 3, title: `Supper, Under a Bowl`,
    motif: `a plate with a bowl turned over it, steam at the rim, a card leaning on it`,
    text: `There's a plate on the side with a bowl turned over it, still warm. A card is leaning on the bowl. NOT FOR YOU, it says, in the sort of capitals people do standing up.`,
    choices: [
      { label: `Turn the card over`, result: `*Unless you're hungry*, says the back. You have a corner, and put the bowl on straight.`, effects: ['hp+1'] },
      { label: `Eat the lot, before anybody comes`, result: `Mince and potatoes, with the carrots hidden underneath, for somebody who doesn't like carrots. Then a door goes, somewhere in the house, and you leave by the window, shedding buttons.`, effects: ['hp+3', 'buttons-20'] },
      { label: `Sit on the bowl and keep it warm`, result: `Nobody comes. "They don't, as a rule," says the bowl. "Would you mind doing the other side?"`, effects: ['clock+20', 'maxhp+1'] },
    ],
  },
  {
    id: 'supper.2', band: 3, title: `Supper, Again`,
    motif: `the same plate and bowl, beside a small oven with its light on`,
    text: `The plate is there again, and the bowl, and the card. NOT FOR YOU. Somebody has added a line underneath, in the same capitals. YOURS IS IN THE OVEN.`,
    choices: [
      { label: `Look in the oven`, result: `It's a very small plate, with a thimble turned over it.`, effects: ['hp+2'] },
      { label: `Have both`, result: `You have yours, and then you have the other one, and then you have to lie down. When you get up, somebody has turned the card to face the wall.`, effects: ['clock+40', 'hp+4'] },
      { label: `Put yours next to the other one`, result: `Two plates, two lids. Anybody coming in would think they were expected.`, effects: ['patch:reinforce'] },
    ],
  },
  {
    id: 'telephone', band: 3, title: `The Telephone`,
    motif: `a black dial telephone, and a number pencilled on the wallpaper`,
    text: `The telephone in the hall is not ringing. It puts a great deal into it. "People think I'm just sitting here," it says.`,
    choices: [
      { label: `Pick it up`, result: `There's a purring noise. "Sorry," says the telephone. "It's a while since anybody picked me up."`, effects: ['hp+1'] },
      { label: `Read the number on the wall`, result: `An *L*, and eleven figures, in pencil. The hall has been papered since then. Somebody has gone very carefully round it.`, effects: ['clock+10', 'patch:reinforce'] },
      { label: `Ask to borrow some wire`, result: `"Take what you like," says the telephone. "I'm not expecting anyone."`, effects: ['slip:random'] },
    ],
  },
  {
    id: 'doorframe', band: 3, title: `The Door Frame`,
    motif: `a door frame with pencil marks going up it, and one very dark mark low down`,
    text: `There are nineteen pencil marks going up the door frame, one for every birthday. Down by the skirting board there's one that says POCKET. It has been drawn again every year, for fifteen years, in exactly the same place.`,
    choices: [
      { label: `Stand against it`, result: `No change. You stand up very straight all the same.`, effects: ['hp+1'] },
      { label: `Stretch as far as you'll go`, result: `Something in your back goes, but it's an eighth of an inch, and it's in pencil, so it's official. You aren't the first. That 7 looks high to you.`, effects: ['hp-1', 'maxhp+1'] },
      { label: `Climb all the way up to the last one`, result: `It takes you half an hour. The last one says 19. There's a good deal of door left over.`, effects: ['clock+30', 'patch:reinforce', 'notion:random'] },
    ],
  },
  {
    id: 'chair', band: 3, title: `Two Chairs`,
    motif: `two kitchen chairs at a small table, one worn and one like new`,
    text: `There are two chairs at the kitchen table. One is worn to the shape of somebody. The other was given a new seat twenty years ago, and it's still new, and it can't bear it.`,
    choices: [
      { label: `Sit on the good one`, result: `You weigh about as much as an egg. The chair creaks as loudly as it can.`, effects: ['hp+1'] },
      { label: `Take your time, and scuff it up`, result: `You do the legs, and the edge of the seat, and a ring where a cup might have been. "How do I look?" it says.`, effects: ['clock+30', 'patch:reinforce', 'hp+1'] },
      { label: `Swap them round`, result: `Nobody will notice until they sit down.`, effects: ['patch:random', 'slip:random'] },
    ],
  },
  {
    id: 'list', band: 3, title: `The List`,
    motif: `a shopping list as tall as a door, with a pencil on a string`,
    text: `The shopping list is as tall as a door. BREAD. MILK. RED COTTON. SOMETHING NICE, IN CASE. There's room at the bottom, and a pencil on a string.`,
    choices: [
      { label: `Write STUFFING`, result: `It comes. It's sage and onion. You are in no position to be proud, and you smell marvellous.`, effects: ['hp+2'] },
      { label: `Write BUTTONS`, result: `They're chocolate. Nobody at the stall has ever thought to bite one.`, effects: ['buttons+20'] },
      { label: `Write DIFFERENT THREAD`, result: `They were out. They had this.`, effects: ['thread:random', 'notion:random'] },
    ],
  },
  {
    id: 'clock', band: 3, title: `The Kitchen Clock`,
    motif: `a round kitchen clock, looking pleased with itself`,
    text: `The kitchen clock is ten minutes fast. It was put on like that to get somebody to school. She hasn't been late for school in over twenty years, and the clock feels it should have some of the credit.`,
    choices: [
      { label: `Put it right`, result: `It gives you back the ten minutes. Then it goes a bit red, and gives you another twenty.`, effects: ['clock-30'] },
      { label: `Say well done`, result: `It strikes twelve. It isn't twelve. You let it finish.`, effects: ['hp+1'] },
      { label: `Put it on another hour`, result: `Supper turns up at once, very flustered, with the potatoes not done.`, effects: ['clock+60', 'maxhp+1', 'hp+2'] },
    ],
  },

  // ------------------------------------------------------------------ anywhere
  {
    id: 'mending', title: `An Ordinary Square`,
    motif: `a perfectly plain piece of cloth, with an arrow pointing at nothing`,
    text: `You are standing on some invisible mending. You'd never have known. "No," it says. "People don't."`,
    choices: [
      { label: `Say how good it is`, result: `"Where?" it says. "Show me where." You can't. It's thrilled.`, effects: ['hp+1'] },
      { label: `Get down and have a proper look for it`, result: `You're on your hands and knees for half an hour. It's four inches long, and must have taken somebody all night. There's another just like it on your elbow, now that you know what to look for.`, effects: ['clock+30', 'patch:reinforce', 'hp+1'] },
      { label: `Unpick it, to see how it's done`, result: `Now you know how it's done. So does the wind.`, effects: ['patch:lose', 'slip:random', 'slip:random', 'slip:random'] },
    ],
  },
  {
    id: 'scissors', title: `The Good Scissors`,
    motif: `a handsome pair of scissors and one curl of paper`,
    text: `The good scissors are for cloth. There used to be two pairs, but the others did some paper, once, and were out in the kitchen by teatime. The good scissors look both ways. "Did they say what it was *like*?" they ask.`,
    choices: [
      { label: `Tell them what it was`, result: `You tell them it was a crown. Nobody says anything for a while. "With *points*?" say the scissors.`, effects: ['notion:random'] },
      { label: `Tell them about the row`, result: `You say that it could be heard next door, and that she's still got the crown. It's in with her good hat.`, effects: ['hp+1'] },
      { label: `Stand guard while they do some paper`, result: `They do fourteen snowflakes without stopping, and ask if you'd mind looking the other way.`, effects: ['clock+30', 'slip:star', 'patch:reinforce'] },
    ],
  },
  {
    id: 'tacking', title: `A Row of Tacking`,
    motif: `a row of long, uneven tacking stitches holding two edges together`,
    text: `"Don't mind us," say the tacking stitches. "We're only temporary." They were put in to hold this seam until somebody had a minute. That was twenty-two years ago, and they have never unpacked.`,
    choices: [
      { label: `Take them out`, result: `They go very quietly, all in one piece. The seam stays exactly where it is. You all agree not to mention it.`, effects: ['notion:random'] },
      { label: `Go over them properly`, result: `"Oh," they say, when you've finished. "Well. We might put a picture up."`, effects: ['clock+30', 'patch:reinforce', 'hp+1'] },
      { label: `Pull the end and see`, result: `Three squares away, something that had been relying on them comes down. There's another one underneath.`, effects: ['patch:random', 'slip:random'] },
    ],
  },
  {
    id: 'cat', title: `A Warm Square`,
    motif: `a very large striped cat asleep on a very small square`,
    text: `This square is warm, and goes up and down. There's a cat on it. You could ask her to move. People have.`,
    choices: [
      { label: `Ask her to move`, result: `She opens one eye, gives it some thought, and moves. She moves on to you. That's the next half hour settled.`, effects: ['clock+30', 'hp+3'] },
      { label: `Go round`, result: `It's a long way round. All down that side there are buttons she has knocked off things, one at a time, while looking at somebody.`, effects: ['buttons+16'] },
      { label: `Climb over her, and hope`, result: `You get as far as the shoulders, and she has a dream about something small. You come down a long way further on.`, effects: ['hp-1', 'clock-50'] },
    ],
  },
];
