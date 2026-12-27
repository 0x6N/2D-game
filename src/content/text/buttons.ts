// The button tin. Eighty-four of them, each with a couple of sentences about what it came off.
// `off` is read two ways: as the label over the story, and in the morning, after "In your pocket: a button off ...". So it is lower case
// unless it is a name, it has no full stop, and it has to follow the word "off".
// Told by the button, to Pocket. Read docs/WRITING.md before touching a line.
//
// The order is the order things happened, as near as a tin gets, with strangers in between. About thirty of them are one story.
//
// Running threads, so nobody breaks one by accident:
//  - Before:         question > curtains > conductor > hem > apron > dentist. She was not at the dentist. Everybody knew.
//  - That night:     quarrel > cushion > washingup > twowords > dollpocket. (Nobody knows what went in the pocket. Not even him.)
//  - That morning:   stairs > glove > frozen > twoofus > porter > fine. 'wintercoat' is the button that coat was short of.
//  - Since:          sevenforsix > letout; latch; pillowcase > lodger; writingcase, platform, theatrepaper, flagstones, engineer, moth, hall.
//  - The tin itself: peppermint > constable; pudding > sprouts > collection; understudy > leading; count, who is why Nell comes out one short.
//  - Same look means the same garment: schoolcoat + gold, pudding + sprouts, sevenforsix + letout, pillowcase + hall. 'eye' matches Pocket's
//    blue one, and 'dollpocket' the two still on her coat (art/doll.ts).
//
// Shared with other files, so change both or neither. Every one of these has to work by itself as well:
//    horse (reel.elastic, nine winters), gold (reel.gold, two winters undone), ormerod (reel.plum, five fittings), pettifer (inch.calls),
//    umbrella and conductor (reel.bus, the number nine), sofa (agnes.sixpence), fine (agnes.cardigan), porter and wintercoat (pomfret.coat),
//    eye (keepsake 'coat', four blue buttons), maid (keepsake 'change', nine seconds). Linnet never sewed on a button in her life (reel.last).
import type { ButtonStory } from './types.ts';

export const BUTTONS: ButtonStory[] = [
  {
    id: 'btn.midwife', color: 0x2f3e5c, holes: 4, size: 14,
    off: "the midwife's coat",
    story: "Half this town got hold of me before it got hold of anything else. Linnet Marsh, at about a minute old, had me clean off.",
  },
  {
    id: 'btn.snowman', color: 0x474140, holes: 2, size: 16,
    off: "a snowman, centre front",
    story: "I had the middle, under the scarf. He was a very good employer until about the Thursday.",
  },
  {
    id: 'btn.christening', color: 0xf3ead8, holes: 2, size: 7,
    off: "the Tern Street christening gown",
    story: "I've done every baby on this street, and they all go off at the water. Linnet Marsh waited for the organ, and came in on the second verse.",
  },
  {
    id: 'btn.critic', color: 0x3d394a, holes: 2, size: 7,
    off: "a gentleman's left cuff",
    story: "I had a brother on the right cuff. We only met when our gentleman clapped. He was a theatre critic.",
  },
  {
    id: 'btn.tinycoat', color: 0x5b7f6b, holes: 2, size: 9,
    off: "a very small coat, tried on once",
    story: "Linnet's first winter coat, velvet collar and all, and Nell wouldn't let it out of her hands until it was just right. By then we could only get one arm in.",
  },
  {
    id: 'btn.gull', color: 0xc8b79a, holes: 2, size: 10,
    off: "a gull",
    story: "It dropped me through the skylight. Before the gull, I couldn't tell you. During the gull, it was dark.",
  },
  {
    id: 'btn.eye', color: 0x3d6ea3, holes: 4, size: 10,
    off: "Linnet's blue coat, aged four",
    story: "There were four of us on that coat. One went to be your eye, and the rest of us had to go to school. Does he ever mention us?",
  },
  {
    id: 'btn.pirate', color: 0xb5894a, holes: 2, size: 13,
    off: "a pirate, third from the left",
    story: "We had one line, and it was 'Aye.' He worked on it all summer. By September that pirate had a limp, and a brother in Hull.",
  },
  {
    id: 'btn.shop', color: 0xd6a53f, holes: 4, size: 13,
    off: "the till of a shop on the stairs",
    story: "When Linnet kept shop on the stairs, I was the money. One wet Sunday I was used to buy this house. I've never pressed the point.",
  },
  {
    id: 'btn.pudding', color: 0x7b5a2e, holes: 4, size: 10,
    off: "Mr. Gant's waistcoat, second from the bottom",
    story: "Christmas dinner. I held until the pudding. I'd like that written down somewhere.",
  },
  {
    id: 'btn.peppermint', color: 0xf2efe4, holes: 2, size: 10,
    off: "a quarter of mints",
    story: "I'm a peppermint. Linnet did the holes herself, with a darning needle, so I could go in with the others. I don't think anybody's noticed.",
  },
  {
    id: 'btn.horse', color: 0x9c6b3f, holes: 4, size: 14,
    off: "the back half of a horse",
    story: "Nine winters, holding up Mr. Tulley's trousers. We were never told how it was going. When the front half bowed, that was how we knew it was over.",
  },
  {
    id: 'btn.schoolcoat', color: 0x2f5243, holes: 4, size: 14,
    off: "Linnet's school coat, the pocket",
    story: "I was the button over her pocket, so I've known you for years, mostly from above. I thought you'd be taller.",
  },
  {
    id: 'btn.lighthouse', color: 0x2a5076, holes: 4, size: 16,
    off: "a lighthouse keeper's coat",
    story: "My name's Audrey. There were three of them out there, four months at a time, and by about the tenth week they'd started naming the buttons.",
  },
  {
    id: 'btn.gravyboat', color: 0x86a9a3, holes: 2, size: 8,
    off: "Linnet's apron, aged ten",
    story: "Nell washed and Linnet dried, and they'd go right through The Pirates of Penzance, with Nell as all the policemen. It cost us a gravy boat.",
  },
  {
    id: 'btn.jumble', color: 0xc19a63, holes: 4, size: 16,
    off: "next door's camel coat",
    story: "She gave us to the jumble on the Friday, and bought us back on the Saturday. She told Nell she used to have one just like it.",
  },
  {
    id: 'btn.gold', color: 0x2f5243, holes: 4, size: 14,
    off: "Linnet's school coat, the top one",
    story: "Nell did my buttonhole in gold thread, where it wouldn't show, and never said. Linnet went two whole winters with me undone, so that it would. Nell thought it was cheek.",
  },
  {
    id: 'btn.sprouts', color: 0x7b5a2e, holes: 4, size: 10,
    off: "Mr. Gant's waistcoat, the bottom one",
    story: "I was directly underneath, so I know. He'll have told you he held until the pudding. It was the sprouts.",
  },
  {
    id: 'btn.blazer', color: 0xc79a45, holes: 4, size: 12,
    off: "Linnet's blazer, aged eleven",
    story: "Bought to grow into. On the first morning she turned round to wave, and I went on facing the school.",
  },
  {
    id: 'btn.tenor', color: 0xf4eedd, holes: 4, size: 7,
    off: "a tenor's dress shirt",
    story: "He was here one season, and he wrote twice. He left two things behind him in this house. I'm the one that doesn't sing.",
  },
  {
    id: 'btn.fourholes', color: 0xd6a1a6, holes: 4, size: 8,
    off: "a shop-bought blouse",
    story: "I've got four holes, and they only ever used two. I keep the others nice, in case.",
  },
  {
    id: 'btn.question', color: 0x7d7f86, holes: 2, size: 9,
    off: "Linnet's school skirt, aged fourteen",
    story: "Linnet found the tenor's button in here, and asked whose he was. 'A shirt's,' said Nell. Linnet put him back right on the top, where he'd be noticed, and Nell gave us all a good shake.",
  },
  {
    id: 'btn.maid', color: 0x3f3a45, holes: 2, size: 7,
    off: "a maid, who was also the duchess",
    story: "We had nine seconds to get her out of the maid and into the duchess. One night I stuck. She went on as both of them, and gave herself the sack.",
  },
  {
    id: 'btn.curtains', color: 0x9d8ab0, holes: 4, size: 9,
    off: "Miss Threlfall's cardigan",
    story: "Miss Threlfall gave Linnet singing lessons, and Nell paid her in curtains, until we ran out of windows. Linnet was never told. It very nearly came out once, at supper.",
  },
  {
    id: 'btn.constable', color: 0xaeb2b0, holes: 2, size: 12,
    off: "a police constable's tunic",
    story: "In the force you get a feel for people. There's one in this tin who isn't a button at all, he's a peppermint. I've decided not to take it any further.",
  },
  {
    id: 'btn.conductor', color: 0x4c5b52, holes: 4, size: 12,
    off: "a bus conductor's jacket, the number nine",
    story: "Every market day for a year I heard about Linnet Marsh's solo, from her mother, with gestures. I gather Linnet was told it was very nice.",
  },
  {
    id: 'btn.soprano', color: 0x2f7f78, holes: 2, size: 8,
    off: "a soprano's gown",
    story: "She hit a top C. I hit a cellist.",
  },
  {
    id: 'btn.knitted', color: 0xc9793d, holes: 4, size: 12,
    off: "the only cardigan Linnet ever knitted",
    story: "It was for Nell's birthday. One arm came down to the knee. Nell wore us to the butcher's, and to church, and dared people.",
  },
  {
    id: 'btn.friday', color: 0x6a5a48, holes: 4, size: 9,
    off: "some trousers, to come up an inch",
    story: "He said he'd be in for us on Friday. In fairness to the man, he never said which.",
  },
  {
    id: 'btn.cigarette', color: 0x8fa3ad, holes: 2, size: 8,
    off: "Linnet's pyjamas, aged fifteen",
    story: "One cigarette, out of the bathroom window. She was sick on a gull. I saw its face.",
  },
  {
    id: 'btn.sofa', color: 0xb57a4e, holes: 4, size: 11,
    off: "the sofa, left-hand side",
    story: "I was down there the full two years with Dame Agnes. She'll have told you about the pencil, and the humbug, and the sixpence. I don't suppose I came up.",
  },
  {
    id: 'btn.hem', color: 0xc76b84, holes: 2, size: 8,
    off: "Linnet's dance frock, aged sixteen",
    story: "I was up at the neck and well out of it. Every night Linnet took that hem up, and every morning Nell let it down. It went on for a fortnight, and neither of them ever mentioned it.",
  },
  {
    id: 'btn.body', color: 0x5a5f73, holes: 4, size: 11,
    off: "the body in a murder mystery",
    story: "We lay on the hearthrug for the whole of act one, and he had hay fever. By the second week they'd rewritten him as badly hurt.",
  },
  {
    id: 'btn.chips', color: 0x6f9c86, holes: 4, size: 9,
    off: "Linnet's overall, from the chip shop",
    story: "She was sixteen, and she sang the orders through to the back. I've known people who couldn't abide mushy peas ask for mushy peas, for the high bit.",
  },
  {
    id: 'btn.collection', color: 0x4b3d33, holes: 4, size: 16,
    off: "the collection plate, St. Olave's",
    story: "I was put in for the clink. So were the others, one a week. Mr. Gant's good overcoat doesn't close at all now.",
  },
  {
    id: 'btn.prompter', color: 0x6e7b5a, holes: 4, size: 10,
    off: "the prompter's cardigan",
    story: "Twenty-six years in the corner with the book, and we could feel a pause coming. Her husband hasn't finished a sentence since the honeymoon.",
  },
  {
    id: 'btn.apron', color: 0xe2cfa8, holes: 2, size: 9,
    off: "Nell's apron",
    story: "Linnet said she'd been to the dentist, so Nell put me on and made soup, four nights running. She never asked. Nobody comes home from the dentist humming.",
  },
  {
    id: 'btn.coal', color: 0x3b383d, holes: 4, size: 12,
    off: "a coal merchant's waistcoat",
    story: "I'm actually white. After twenty-two years on the coal lorry nobody believes it, and I've stopped bringing it up.",
  },
  {
    id: 'btn.dentist', color: 0xe9e4d6, holes: 4, size: 10,
    off: "the dentist's white coat",
    story: "Nell stopped us in the butcher's, to ask how Linnet had been about the tooth. We hadn't seen Linnet in two years. He looked at Nell, and he said, 'Very brave.'",
  },
  {
    id: 'btn.villain', color: 0x4c2c55, holes: 4, size: 16,
    off: "a wicked uncle's cloak",
    story: "We were hissed, twice nightly, for a whole winter. He'd ring his mother afterwards from the stage door. 'They loathed me, Mum,' he'd say, and you could hear how pleased she was.",
  },
  {
    id: 'btn.quarrel', color: 0xb9c3a6, holes: 2, size: 7,
    off: "Linnet's left cuff",
    story: "She turned me round and round all through the soup, working up to something. When she said it, I came off in her hand. She put me down by the salt, quite gently, and went on shouting.",
  },
  {
    id: 'btn.bride', color: 0xf6eddf, holes: 2, size: 7,
    off: "a wedding dress",
    story: "There were fifty-four of us down the back, with loops. She'd warned him. He'd brought a flask.",
  },
  {
    id: 'btn.cushion', color: 0x9a5f46, holes: 2, size: 15,
    off: "the cushion on Linnet's chair",
    story: "I can only tell you who was sitting. Linnet got up to shout, and then she sat down again, for very nearly a minute. Nobody used it.",
  },
  {
    id: 'btn.understudy', color: 0xdfd3ba, holes: 2, size: 8,
    off: "Lady Macbeth's nightgown, the understudy's",
    story: "Sixty-four nights in the wings, pressed and ready, and that woman never so much as sneezed. I know all of it. Ask me any of it.",
  },
  {
    id: 'btn.washingup', color: 0x5d6b86, holes: 2, size: 7,
    off: "Nell's right cuff",
    story: "I get undone for the washing-up. It's how Nell has an argument: taps on, back to you, until it's blown over. That January the pipes were frozen.",
  },
  {
    id: 'btn.cat', color: 0x3f6b4f, holes: 2, size: 9,
    off: "the cat's coat",
    story: "Tartan, made to measure. Nell did me up, and the cat keeled over, by degrees, and lay there as if she'd never had legs. Nell undid me, and the cat got up and had her tea.",
  },
  {
    id: 'btn.twowords', color: 0xe9dcc3, holes: 2, size: 7,
    off: "Nell's blouse, second down",
    story: "I was right on top of it when she said it. Two words. Then she breathed in, hard, as if you could get them back that way.",
  },
  {
    id: 'btn.convent', color: 0x8f8f94, holes: 4, size: 9,
    off: "a convent cardigan",
    story: "They played whist for buttons, which isn't gambling. By Lent Sister Bernard had the lot of us, and nobody else could do up a thing.",
  },
  {
    id: 'btn.dollpocket', color: 0xf0c969, holes: 2, size: 7, late: true,
    off: "a doll's coat",
    story: "There were three of us on your coat, and I had the pocket. One night in January Linnet unpicked me, ever so carefully, and left me on the sill. As a rule we just fell off.",
  },
  {
    id: 'btn.farce', color: 0x4a4956, holes: 4, size: 10,
    off: "the trousers in a farce",
    story: "My job was to give way, at ten past nine, on the word 'Vicar'. Two hundred and six performances, and I let them down every single night.",
  },
  {
    id: 'btn.stairs', color: 0x7c4b5f, holes: 4, size: 13,
    off: "Nell's dressing-gown",
    story: "Linnet knew which stairs creaked, and always stepped over them. The morning she left she trod on every one. Nell stood behind her door and did me up, and undid me, and did me up.",
  },
  {
    id: 'btn.headmistress', color: 0x7a3f52, holes: 4, size: 10,
    off: "the headmistress's cardigan",
    story: "I spent the whole of one Tuesday on the inside. Four hundred children, and not one of them put a hand up.",
  },
  {
    id: 'btn.glove', color: 0x5a3b2a, holes: 2, size: 7,
    off: "Linnet's left glove",
    story: "She went off with the other one. I always told myself she'd have her bare hand in her pocket, holding on to you. Then you turned up here.",
  },
  {
    id: 'btn.umbrella', color: 0x383844, holes: 2, size: 8,
    off: "an umbrella",
    story: "We've been left on the number nine thirty-eight times. You learn not to make a fuss. You sit there, and in the end there's a voice at the counter saying, 'It's got a badger's head.'",
  },
  {
    id: 'btn.frozen', color: 0x4f7fa8, holes: 4, size: 9,
    off: "Linnet's blue cardigan",
    story: "She packed in the dark and forgot the washing. We were out on the line, frozen solid, with our arms out. Nell stood us by the stove like company, and it was gone two before we'd sit down.",
  },
  {
    id: 'btn.twoofus', color: 0x8fa596, holes: 4, size: 9,
    off: "Nell's overall",
    story: "We went up to strip Linnet's bed, and there you were on it. She sat down next to you for a bit. 'Well,' she said, 'that makes two of us.'",
  },
  {
    id: 'btn.insurance', color: 0xb0a284, holes: 4, size: 14,
    off: "a gentleman's mackintosh",
    story: "He'd say he was in insurance, and then he'd look at the door. We let people think what they liked. It was insurance.",
  },
  {
    id: 'btn.porter', color: 0x3c4252, holes: 4, size: 12,
    off: "a railway porter's jacket",
    story: "We put Linnet Marsh on the early train: one suitcase, one glove, coat done up with a duck. He mentioned it to Nell when he came about his sleeves. She had pins in her mouth, and she went on having pins in her mouth for some time.",
  },
  {
    id: 'btn.leading', color: 0xf4ebd6, holes: 4, size: 8,
    off: "Lady Macbeth's nightgown",
    story: "She went on with a broken toe, and she went on with mumps, sooner than let the understudy have it. I believe one of the understudy's buttons is in here somewhere. Nobody is to introduce us.",
  },
  {
    id: 'btn.fine', color: 0x8d8a83, holes: 4, size: 10,
    off: "Nell's cardigan, the bottom one",
    story: "Next door asked after Linnet. 'I'm fine,' said Nell, which wasn't the question, and shut the front door on her own cardigan. That left me out on the step with next door, and neither of us liked to go first.",
  },
  {
    id: 'btn.ormerod', color: 0x6d3b5e, holes: 4, size: 13,
    off: "Mr. Ormerod's dressing-gown",
    story: "He'd started pulling me off himself, round the corner, to have something to come in about. The fifth time, Nell put me in the tin, and told him that if he wanted a cup of tea he could ask for one.",
  },
  {
    id: 'btn.wintercoat', color: 0x6c5a7a, holes: 4, size: 16,
    off: "Linnet's winter coat",
    story: "Linnet lost a hundred and six buttons in nineteen years, and Nell complained about every one of them. I was the last. You'd think she'd be pleased.",
  },
  {
    id: 'btn.pearl', color: 0xdcddd0, holes: 4, size: 8,
    off: "somebody's good blouse",
    story: "I'm mother-of-pearl. Pearl's in a necklace now, up in town. She's very busy.",
  },
  {
    id: 'btn.sevenforsix', color: 0x8b6a48, holes: 4, size: 15,
    off: "a coat that went by post",
    story: "Nell bought seven of us for a six-button coat, knowing who it was for. She didn't put a letter in, because Linnet would know the buttonholes. It came back marked 'not known at this address'.",
  },
  {
    id: 'btn.referee', color: 0x2c5347, holes: 4, size: 12,
    off: "a referee's blazer",
    story: "It was a goal. We both knew by the time we got to the bus stop. That's thirty-four years I've been carrying that.",
  },
  {
    id: 'btn.latch', color: 0x6f6f86, holes: 4, size: 8,
    off: "Nell's sleeve",
    story: "She leaves the back door on the latch at night, and I came off on it. In twenty years it's let in four cats, a constable and a burglar, who was good enough to lock it after him.",
  },
  {
    id: 'btn.brushes', color: 0x55616b, holes: 4, size: 15,
    off: "a brush salesman's overcoat",
    story: "Every spring Nell bought a brush she didn't need, and we had a hem done that was perfectly all right. Seventeen years. 'Poor soul,' they'd each say, afterwards.",
  },
  {
    id: 'btn.letout', color: 0x8b6a48, holes: 4, size: 15,
    off: "the coat in the wardrobe",
    story: "I'm off the coat that came back. Every few winters Nell lets it out a bit, to allow for Linnet, and moves us all over. She's going by her own hips.",
  },
  {
    id: 'btn.bingo', color: 0xa8487a, holes: 2, size: 9,
    off: "the bingo caller's waistcoat",
    story: "We stand where Hamlet used to stand, and shout numbers. He's a very nice man. Nobody's told him about the trapdoor.",
  },
  {
    id: 'btn.pillowcase', color: 0xf5f0e4, holes: 2, size: 8,
    off: "the pillowcase in the back bedroom",
    story: "Changed every Monday, slept on or not. It's been 'or not' for twenty years. I'm the cleanest button in this tin, and I'd give anything for a bit of dribble.",
  },
  {
    id: 'btn.geography', color: 0x8c5730, holes: 4, size: 13,
    off: "a geography master's cardigan",
    story: "We taught six hundred children where everything was, and he'd never been past the gasworks. You should have heard him on the Nile.",
  },
  {
    id: 'btn.lodger', color: 0x73664f, holes: 4, size: 12,
    off: "a gentleman who came about the room",
    story: "There was a card in the window, and Nell couldn't have been nicer to us, all the way up the stairs. Then he put his hat down on the bed, and she remembered it was taken.",
  },
  {
    id: 'btn.writingcase', color: 0xa8916c, holes: 2, size: 9,
    off: "a linen writing case",
    story: "I keep it shut. There are twenty-seven sheets in there that begin 'Dear Linnet, just a line', and that is what they are.",
  },
  {
    id: 'btn.opposite', color: 0x6f93b5, holes: 2, size: 9,
    off: "a blue dress, ready since June",
    story: "She only lives across the road. She waves, and Nell waves. It's been six years, and I think it's got too late to mention us.",
  },
  {
    id: 'btn.platform', color: 0x37504b, holes: 4, size: 15,
    off: "Nell's best coat",
    story: "Nell bought a ticket, once, and made sandwiches, and we sat on the platform through three trains. She told next door it was too nice a day to waste on a train. It was hailing.",
  },
  {
    id: 'btn.proposal', color: 0x2d3b55, holes: 4, size: 12,
    off: "the jacket a man proposed in",
    story: "He'd been practising for a month, and he had us done up one hole out. She let him get right to the end. Then she said yes, and then she said, 'Come here,' and did us up again.",
  },
  {
    id: 'btn.theatrepaper', color: 0xa9665c, holes: 4, size: 10,
    off: "Nell's reading cardigan",
    story: "Nell takes the theatre paper for the crossword, which it hasn't got. Every Wednesday we go right down the touring lists with one finger, and then she folds it up and says she couldn't do it.",
  },
  {
    id: 'btn.pettifer', color: 0x9b9468, holes: 4, size: 14,
    off: "a raincoat, while you wait",
    story: "He only came in about me. Nell asked what name it was, and he said Pettifer, and she put down her scissors. 'Somebody rang for you,' she said.",
  },
  {
    id: 'btn.flagstones', color: 0xd98a6a, holes: 2, size: 8,
    off: "Linnet's summer frock, aged seven",
    story: "I was between two flagstones in the yard for thirty years. Nell got me out last spring, with the butter knife. 'There you are,' she said, as if I'd been told to be in by six.",
  },
  {
    id: 'btn.lining', color: 0x5c4a3e, holes: 4, size: 15,
    off: "an overcoat with something in the lining",
    story: "For forty years he crackled whenever he sat down, and his wife told people it was his knees. It was a laundry list.",
  },
  {
    id: 'btn.engineer', color: 0x4a5a3c, holes: 4, size: 12,
    off: "a telephone engineer's jacket",
    story: "Nell reported a fault: it wasn't ringing. There was no fault. We went down to the box on the corner and rang her, to prove it, and she'd picked up before the first ring was over.",
  },
  {
    id: 'btn.moth', color: 0xe8bf55, holes: 4, size: 9,
    off: "the last square of the quilt",
    story: "I was the middle of a flower, for one evening. By breakfast I was back in this tin, with the lid on. That's good going, for a moth.",
  },
  {
    id: 'btn.hall', color: 0xf5f0e4, holes: 2, size: 8,
    off: "a pillowcase",
    story: "Nell was taking me upstairs to sew back on, and she stopped a minute by the telephone, and put me down. That was eleven years ago. She dusts me.",
  },
  {
    id: 'btn.count', color: 0x8aa0a8, holes: 4, size: 9,
    off: "something, nobody remembers what",
    story: "Nell counts us, the nights she can't sleep. She always comes out one short, and starts again. It's me, I'm stuck in the rim.",
  },
];
