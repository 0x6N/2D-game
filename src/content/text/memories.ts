// The squares of the quilt: a hundred and twenty things worth keeping, thirty to a band, one line each.
// The line is the caption when a square is mended, and the tin lists them all in this order without the picture. So every line has to stand
// up by itself, and the whole run has to read as one story. Read docs/WRITING.md before touching a line.
//
// The order is the order things happened. 'She' is Linnet until the coat is gone from its hook, and Nell after that.
//
// Things that come round again, so nobody breaks one by accident:
//  - Labels:         garden.wigs > theatre.labels > kitchen.suitcase.
//  - Not speaking:   garden.sunflower > theatre.horse > kitchen.plate.
//  - The kettle:     garden.kettle > harbour.foghorn > kitchen.kettle. B flat, F and D: Linnet's is the D, where the end of the lullaby starts.
//  - Forty minutes:  harbour.towel, where Nell waited > kitchen.train, where Linnet did. The second is a sum. Do not do it for the reader.
//  - Late and early: harbour.tides > theatre.trains > kitchen.train.
//  - In twos:        garden.linnet > kitchen.linnet. garden.mittens > kitchen.mitten. garden.candles > kitchen.candle. garden.beans > kitchen.beans.
//                    garden.bear > theatre.bear. harbour.brooch > kitchen.brooch. theatre.scarf > kitchen.parcel. theatre.coat > kitchen.hook.
//
// Left lying about for the note, all innocent, none of them to be pointed at. harbour.brave is what the note says. garden.whipstitch is how the
// heart was sewn, and why it held. harbour.diary is why Nell never looked. harbour.pocket is what the pocket was for. kitchen.doll was dressed by
// somebody who never did up a button in her life. kitchen.milk is the only square with the paper on it. garden.lullaby is why the tune stops short.
//
// Shared with other files, so change both or neither: four inches of landing curtain (reel.hem), the button she pulled off (tin.eye), twelve years
// without a wireless (reel.copper), the creaking stairs (btn.stairs), the tooth and the soup (btn.apron), the forty minutes and the early train,
// which left on time (keepsake 'sorry'), ten numbers of eleven (pomfret.eleven), a number in pencil on the wall (inch.number, keepsake 'telephone').
import type { Memory } from './types.ts';

const GARDEN: Memory[] = [
  { id: 'garden.linnet', band: 0, motif: 'a small brown bird', line: "There was a linnet on the washing line the week she was born, and it would not stop." },
  { id: 'garden.wigs', band: 0, motif: 'a costume hamper', line: "She slept her first month in a costume hamper labelled WIGS." },
  { id: 'garden.loaf', band: 0, motif: 'a loaf in a shawl', line: "The Baby: Linnet Marsh, for one performance, and thereafter a loaf." },
  { id: 'garden.kettle', band: 0, motif: 'a kettle', line: "The kettle that sang in B flat." },
  { id: 'garden.again', band: 0, motif: 'a swing', line: "Her first word was 'again', and so was her second." },
  { id: 'garden.lullaby', band: 0, motif: 'a night light', line: "The lullaby has a last line, but she was always asleep by then." },
  { id: 'garden.steps', band: 0, motif: 'one very small shoe', line: "First steps, in order: chair, table, door, gate." },
  { id: 'garden.bolt', band: 0, motif: 'a garden gate', line: "Nell moved the bolt up a foot, and by teatime there was a chair under it." },
  { id: 'garden.mittens', band: 0, motif: 'one red mitten', line: "A string up one sleeve and down the other, mitten to mitten, and she still lost one." },
  { id: 'garden.bear', band: 0, motif: 'a wardrobe', line: "'No bears,' said Nell, shutting the wardrobe, every night until she brought one home to mend." },
  { id: 'garden.candles', band: 0, motif: 'four birthday candles', line: "Four birthday candles, one of them borrowed." },
  { id: 'garden.pins', band: 0, motif: 'a horseshoe magnet', line: "Pins off the workroom floor, a penny a dozen, until Nell noticed the pincushion was empty." },
  { id: 'garden.doll', band: 0, motif: 'a one-eyed rag doll', line: "Four inches of landing curtain, some red darning wool and, to begin with, one eye." },
  { id: 'garden.eye', band: 0, motif: 'a blue coat button', line: "'She can't see out that side,' said Linnet, pulling a button off her own coat." },
  { id: 'garden.beans', band: 0, motif: 'a runner bean', line: "She sang to the runner beans every evening, and it was a very good year for beans." },
  { id: 'garden.strawberry', band: 0, motif: 'one strawberry', line: "'I've never cared for them,' said Nell, the summer there was one strawberry." },
  { id: 'garden.scarecrow', band: 0, motif: 'a scarecrow', line: "Birds came from all over to see the scarecrow, which Nell had dressed as a duke." },
  { id: 'garden.potato', band: 0, motif: 'a potato', line: "'Who put the others in?' asked Linnet, who had planted one potato." },
  { id: 'garden.carrot', band: 0, motif: 'a carrot', line: "One carrot, pulled up every morning to see how it was getting on, and put back." },
  { id: 'garden.sunflower', band: 0, motif: 'a sunflower', line: "The sunflower passed her in July, and she stopped speaking to it." },
  { id: 'garden.dandelion', band: 0, motif: 'a dandelion clock', line: "Bedtime by the kitchen clock, half past three by the dandelion." },
  { id: 'garden.hedgehog', band: 0, motif: 'a scrubbing brush', line: "Three nights' bread and milk, for a scrubbing brush, on the understanding that it was a hedgehog." },
  { id: 'garden.school', band: 0, motif: 'a satchel', line: "Home from her first day at school by half past ten, having seen it." },
  { id: 'garden.form', band: 0, motif: 'a fountain pen', line: "Under FATHER'S OCCUPATION on the school form, Nell put 'touring'." },
  { id: 'garden.fever', band: 0, motif: 'a thermometer', line: "The thermometer said a hundred and three for two nights, so Nell made seven waistcoats." },
  { id: 'garden.snowman', band: 0, motif: 'a snowman', line: "The only snowman on Tern Street to be called back for a second fitting." },
  { id: 'garden.tins', band: 0, motif: 'two tins on a string', line: "'Who's speaking, please?' said Nell, into a cocoa tin on a string." },
  { id: 'garden.sea', band: 0, motif: 'a blue bedsheet', line: "At the theatre the sea was a blue sheet with Linnet under it, being rough." },
  { id: 'garden.whipstitch', band: 0, motif: 'a threaded needle', line: "She only ever learned whipstitch, and it looked dreadful, and you couldn't shift it with pliers." },
  { id: 'garden.sampler', band: 0, motif: 'a framed sampler', line: "It says HOME SWEET HO, and Nell had it framed." },
];

const HARBOUR: Memory[] = [
  { id: 'harbour.postcard', band: 1, motif: 'a seaside postcard', line: "'Wish you were here', posted to themselves from the bottom of the road." },
  { id: 'harbour.sandcastle', band: 1, motif: 'a sandcastle', line: "A sandcastle with four turrets, a moat and, because Nell had helped, a hem." },
  { id: 'harbour.sandwich', band: 1, motif: 'a sandwich', line: "Fish paste, eaten in full view of the fish." },
  { id: 'harbour.brave', band: 1, motif: 'one toe in the water', line: "'I'll go in when I'm brave,' she always said, and it took about a minute." },
  { id: 'harbour.towel', band: 1, motif: 'a striped towel', line: "One towel, held open on the slipway for forty minutes by somebody who can't swim." },
  { id: 'harbour.gull', band: 1, motif: 'a gull with a chip', line: "'It's only a chip, let him have it,' said Nell, taking off one shoe." },
  { id: 'harbour.crab', band: 1, motif: 'a crab in a bucket', line: "Nineteen crabs in an afternoon, or one crab nineteen times." },
  { id: 'harbour.lifejacket', band: 1, motif: 'a life jacket', line: "Life jacket: to be worn in boats, near boats, and while discussing boats." },
  { id: 'harbour.whelk', band: 1, motif: 'a whelk shell', line: "'It's a whelk,' said Nell, and went on listening." },
  { id: 'harbour.doll', band: 1, motif: 'a doll on a line', line: "'She swam,' said Linnet; 'She fell in,' said Nell, pegging the doll out by its boots." },
  { id: 'harbour.ferry', band: 1, motif: 'a waving tablecloth', line: "The ferry takes eight minutes, for which Nell waved her off with a tablecloth." },
  { id: 'harbour.lobster', band: 1, motif: 'a lobster', line: "The lobster was six pounds until Linnet named him, and after that he was Keith." },
  { id: 'harbour.seal', band: 1, motif: 'a seal', line: "Linnet's audience on the slipway: Monday, one seal; Tuesday, four; Wednesday, four and Nell." },
  { id: 'harbour.halffare', band: 1, motif: 'a ferry ticket', line: "Half fare was for under-twelves, so she was eleven for three summers." },
  { id: 'harbour.regatta', band: 1, motif: 'a second-place rosette', line: "Regatta, under-twelves: second, to a boy with a moustache." },
  { id: 'harbour.rope', band: 1, motif: 'a coil of rope', line: "The chandlery sold rope by the armspan, and the Saturday girl was eleven." },
  { id: 'harbour.brooch', band: 1, motif: 'a gilt anchor brooch', line: "First wages, four pounds; one gilt anchor brooch, for Nell, three pounds eighty." },
  { id: 'harbour.foghorn', band: 1, motif: 'a foghorn', line: "The foghorn had the F and the kettle had the B flat, so Linnet put in the D." },
  { id: 'harbour.mackerel', band: 1, motif: 'two mackerel', line: "One mackerel a song, or two if the harbour-master had to blow his nose." },
  { id: 'harbour.buoy', band: 1, motif: 'a buoy', line: "'Not past the buoy,' said Nell, and by August somebody had moved the buoy." },
  { id: 'harbour.penknife', band: 1, motif: 'a penknife', line: "One penknife: found, confiscated, sharpened, returned." },
  { id: 'harbour.bottle', band: 1, motif: 'a message in a bottle', line: "The bottle for Brazil was back by teatime, so Nell went down after dark and threw it farther." },
  { id: 'harbour.thumb', band: 1, motif: 'a holiday snap', line: "Linnet, the lighthouse, and a thumb, which is the only photograph of Nell." },
  { id: 'harbour.report', band: 1, motif: 'a school report', line: "'A beautiful voice,' said the school report, 'about which Geography has complained.'" },
  { id: 'harbour.tides', band: 1, motif: 'a tide table', line: "She knew every tide to the minute and was late for every meal." },
  { id: 'harbour.semaphore', band: 1, motif: 'two signal flags', line: "COMING NOW, in semaphore, from the harbour wall, for an hour and a half." },
  { id: 'harbour.library', band: 1, motif: 'a library book', line: "'I was in the library all day,' she said, and sand ran out of the book." },
  { id: 'harbour.diary', band: 1, motif: 'a small brass padlock', line: "Nell mended the lock on Linnet's diary with her eyes shut." },
  { id: 'harbour.pocket', band: 1, motif: 'a very small pocket', line: "Kept in the doll's pocket, over the years: a tooth, a limpet, a boy's name folded small." },
  { id: 'harbour.tern', band: 1, motif: 'a tern', line: "'The South Pole and back, every year,' said Linnet, of the terns; 'Whatever for?' said Nell." },
];

const THEATRE: Memory[] = [
  { id: 'theatre.milkmaid', band: 2, motif: "a milkmaid's bonnet", line: "Second Milkmaid eloped with a flautist, leaving a frock that only fitted Linnet." },
  { id: 'theatre.letters', band: 2, motif: 'two old letters', line: "At fifteen she found both of her father's letters, which were about his throat." },
  { id: 'theatre.labels', band: 2, motif: 'a wicker basket', line: "Nell's labels: KINGS (3), GHOSTS (VARIOUS), POLICEMEN (SMALL)." },
  { id: 'theatre.moustache', band: 2, motif: 'a false moustache', line: "Two villains, one moustache, and Linnet running round the back with it." },
  { id: 'theatre.coconut', band: 2, motif: 'a coconut', line: "Yorick's understudy, a coconut, went on twice." },
  { id: 'theatre.tights', band: 2, motif: 'a pair of tights', line: "'Stand still,' said Nell, to Prince Charming, who was being darned." },
  { id: 'theatre.syrup', band: 2, motif: 'a tin of syrup', line: "Golden syrup and cochineal: Banquo on the Saturday, pancakes on the Sunday." },
  { id: 'theatre.bear', band: 2, motif: "a bear's head", line: "'Exit, pursued by a bear', except the night Linnet was the bear, and caught him." },
  { id: 'theatre.prompter', band: 2, motif: 'a prompt book', line: "She stood in for the prompter until they asked her to do it with less expression." },
  { id: 'theatre.ices', band: 2, motif: 'a tub of ice cream', line: "Forty pence a tub in the interval, from Linnet, who also told you how it ended." },
  { id: 'theatre.programme', band: 2, motif: 'a theatre programme', line: "The programme said 'Lynette', so Nell corrected all two hundred by hand." },
  { id: 'theatre.vest', band: 2, motif: 'a good-luck card', line: "On the good-luck card: 'There's a vest on the radiator.'" },
  { id: 'theatre.moths', band: 2, motif: 'a curtain with a hole', line: "There is a hole in the house curtain at exactly Nell's height, which she says is moths." },
  { id: 'theatre.rose', band: 2, motif: 'a garden rose', line: "No name came with the rose, but Linnet knew the greenfly." },
  { id: 'theatre.quietly', band: 2, motif: 'a page of music', line: "'It says to sing it quietly,' said Nell; 'That's one man's opinion,' said Linnet." },
  { id: 'theatre.spotlight', band: 2, motif: 'a spotlight', line: "The spotlight kept leaving the baritone to look for Linnet, until somebody had a word with Colin." },
  { id: 'theatre.earring', band: 2, motif: 'a gold earring', line: "For the earring: one darning needle, one ice cube, and a contralto to hold her hand." },
  { id: 'theatre.lipstick', band: 2, motif: 'a lamp-post', line: "Lipstick: on at the stage door, off at the lamp-post, until people remarked on the lamp-post." },
  { id: 'theatre.jacket', band: 2, motif: 'a leather jacket', line: "Nell had nothing to say about the boy, but she put a lining in his jacket." },
  { id: 'theatre.clarinet', band: 2, motif: 'a clarinet', line: "All winter she turned the pages for a clarinettist named Ruth, who knew it by heart." },
  { id: 'theatre.stair', band: 2, motif: 'a staircase', line: "The fourth stair creaks, so she stepped over it, and Nell lay listening for the gap." },
  { id: 'theatre.scarf', band: 2, motif: 'a very long scarf', line: "Nell knitted while she waited up, which by Easter had come to nine feet of scarf." },
  { id: 'theatre.horse', band: 2, motif: 'a pantomime horse', line: "By January the front and the back weren't speaking, and the horse went on regardless." },
  { id: 'theatre.playbill', band: 2, motif: 'a playbill', line: "Sixteen towns in twelve weeks, every one of them underlined in eyebrow pencil." },
  { id: 'theatre.ostend', band: 2, motif: 'a luggage label', line: "OSTEND, soaked off the lid of somebody else's trunk." },
  { id: 'theatre.trains', band: 2, motif: 'a railway timetable', line: "At ten it had been tide tables; now it was trains." },
  { id: 'theatre.coat', band: 2, motif: 'a very good coat', line: "For her eighteenth she asked for a suitcase, and got a very good coat." },
  { id: 'theatre.pocket', band: 2, motif: 'a coat pocket', line: "In her coat pocket at eighteen: keys, lipstick, bus fare and, underneath, the doll." },
  { id: 'theatre.terms', band: 2, motif: 'a typed letter', line: "Twelve weeks, sixteen towns, ninety pounds a week, bring own tights." },
  { id: 'theatre.dummy', band: 2, motif: "a dressmaker's dummy", line: "She tried it out on the dressmaker's dummy, which took it very well." },
];

const KITCHEN: Memory[] = [
  { id: 'kitchen.pipes', band: 3, motif: 'a frozen pipe', line: "The pipes froze that January, despite wearing most of the peasants from Act Two." },
  { id: 'kitchen.soup', band: 3, motif: 'a bowl of soup', line: "Soup, for the fourth night, out of respect for a tooth with nothing wrong with it." },
  { id: 'kitchen.salt', band: 3, motif: 'a salt cellar', line: "'Pass the salt', which was the last thing anybody said quietly." },
  { id: 'kitchen.television', band: 3, motif: 'a television', line: "Next door turned their television down to listen, and then, quite soon, up." },
  { id: 'kitchen.plate', band: 3, motif: 'a plate under a bowl', line: "Linnet's supper, kept warm until midnight by somebody who was not speaking to her." },
  { id: 'kitchen.suitcase', band: 3, motif: 'a small suitcase', line: "One suitcase, stencilled PROPS, with a handle that had only ever had to cross a stage." },
  { id: 'kitchen.train', band: 3, motif: 'an early train', line: "Linnet was forty minutes early for the early train, on a platform nine minutes' walk from the house." },
  { id: 'kitchen.hook', band: 3, motif: 'an empty coat hook', line: "She had taken the good coat, so that was something." },
  { id: 'kitchen.doll', band: 3, motif: 'a doll, sitting up', line: "The doll was on the pillow, sitting up, with her coat buttoned properly for once." },
  { id: 'kitchen.milk', band: 3, motif: 'a blue writing pad', line: "Blue lined notepaper, for the milkman: 'One pint only from Monday, N. Marsh.'" },
  { id: 'kitchen.casserole', band: 3, motif: 'a casserole dish', line: "Next door's casserole dish, returned within the hour, washed, with a cake in it." },
  { id: 'kitchen.mitten', band: 3, motif: 'one red mitten', line: "The plumber found a red mitten behind the pipes, and asked how old the little one was." },
  { id: 'kitchen.wireless', band: 3, motif: 'a wireless', line: "That February Nell had the wireless mended, after twelve years." },
  { id: 'kitchen.beans', band: 3, motif: 'a runner bean', line: "'Any word from Linnet?' asked next door, and Nell said the beans were late." },
  { id: 'kitchen.eggcups', band: 3, motif: 'two egg cups', line: "Two egg cups, used on alternate days, to be fair." },
  { id: 'kitchen.dial', band: 3, motif: 'a telephone dial', line: "One Easter she dialled ten of the eleven numbers." },
  { id: 'kitchen.list', band: 3, motif: 'a shopping list', line: "'Dear Linnet, eggs, bleach, a six-inch zip.'" },
  { id: 'kitchen.parcel', band: 3, motif: 'a brown paper parcel', line: "Nine feet of scarf: weighed at the post office, four pounds ten, and carried home." },
  { id: 'kitchen.cabbage', band: 3, motif: 'a cabbage', line: "A cabbage, bought on the way home from the station, so as to have been out for a cabbage." },
  { id: 'kitchen.kitten', band: 3, motif: 'a kitten', line: "'It isn't stopping,' said Nell, of the kitten, opening the good salmon." },
  { id: 'kitchen.cracker', band: 3, motif: 'a Christmas cracker', line: "Nell shut one end of the cracker in the dresser drawer, and pulled, and won." },
  { id: 'kitchen.candle', band: 3, motif: 'one birthday candle', line: "Returned to next door, thirty years late: one birthday candle." },
  { id: 'kitchen.brooch', band: 3, motif: 'a green-stained collar', line: "One gilt anchor, and so far a dozen green collars." },
  { id: 'kitchen.kettle', band: 3, motif: 'an electric kettle', line: "The new kettle just clicks." },
  { id: 'kitchen.sign', band: 3, motif: 'a card in a window', line: "In the front window: HEMS £5, ZIPS £6, NO ADVICE." },
  { id: 'kitchen.weather', band: 3, motif: 'a small rain cloud', line: "She can tell you the forecast for here, and for one other place." },
  { id: 'kitchen.key', band: 3, motif: 'a key under a flowerpot', line: "Same key, same step, fifth flowerpot." },
  { id: 'kitchen.light', band: 3, motif: 'a landing light', line: "The landing light is left on for the cat, who can see in the dark." },
  { id: 'kitchen.linnet', band: 3, motif: 'a small brown bird', line: "There was a linnet on the washing line again, so she dried the sheets indoors." },
  { id: 'kitchen.number', band: 3, motif: 'a stub of pencil', line: "'We don't write on walls, Linnet,' and by the telephone, in pencil, eleven figures." },
];

export const MEMORIES: Memory[] = [...GARDEN, ...HARBOUR, ...THEATRE, ...KITCHEN];
