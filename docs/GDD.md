# WHIPSTITCH

*You are the doll. The quilt comes undone every day. Every night you sew it back together, with your whole body.*

This is the single source of truth for the design. If code and this document disagree, one of them is a bug.

---

## 1. The one-minute version

Top-down action inside a quilt. **Lunge** and you lay a line of red thread behind you; everything you pass
through is strung on it, and anything that blunders into a line you have already laid is caught too.
**Pull**, and everything on the thread is whipped to wherever the thread ends.

A pull is worth *what you caught* x *the shape you drew*. That number has to beat the **Strain** of a tear
to sew it shut. Mend every tear and the square blooms back into colour, and becomes a power you keep.

The night is one enormous faded quilt. You choose which square to mend next. **The map is the build**:
squares power up when they touch squares of the same fabric, so your route through the night *is* your
character sheet, and by dawn it is also a picture of how you played, embroidered with the actual thread
paths you drew.

In the morning, somebody unpicks it.

## 2. Pillars

1. **Contact is not consequence.** Lunging hurts nothing much. Pulling is the consequence, and the player
   owns the gap in between. Every system should make that gap longer, richer or more dangerous.
2. **You own the shape.** The thread goes where *you* go. Shapes amplify a catch; they never replace one.
3. **Mending is the goal; the Fray are the ammunition.** Rooms are never "kill everything".
4. **One material.** Everything - characters, effects, text, menus, story scenes - is thread, cloth, buttons
   and fluff. If an effect could be a glow or a stitch, it is a stitch.
5. **Red is hers. Cold white is danger.** Nothing else may use either (see 9).
6. **Funny first, then true.** Warm, dry, specific. Never maudlin, never quippy.

## 3. Core rules (locked, version 3: rebuilt after measurement)

| | |
|---|---|
| **Move** | 252 u/s, snappy. Heroine hurtbox r=9. |
| **Lunge** | Up to 236 u in 0.155 s, to wherever the cursor is (at least 96; always out the far side of a body). **Safe only while travelling.** 0.06 s on the ground after a catch, 0.13 s after a miss. Costs 1 of 3 **pins** (0.8 s each to regain). May leap gaps in the quilt. |
| **Refund** | Going through something *new*, lacing an eyelet, or finishing a better figure gives a pin back. Any one thing gives a pin back once per thread, bosses included. |
| **String** | Anything lunged through is a **bead**. Shots are beads too, but light, and they never make figures or sets. |
| **Snag** | Creatures that blunder into a laid stroke are caught (half weight). Fliers and heavies pass over. |
| **Loop** | Close a ring with your thread and everything standing in it is caught there and then (half weight). |
| **Under the cloth** | Thread only shows, crosses, cuts and catches where you *lunged*. Between lunges it runs beneath the cloth. |
| **Spool** | 7 strokes. Beyond that the far end slips loose, taking the oldest beads. The game never blocks a lunge. |
| **Pull** | Everything flies to **whatever your last lunge went through** (a tear first, then the heaviest). A dodge into empty cloth never moves the end. Pulling in mid-lunge goes off on landing: the Flying Knot. |
| **Tally** | (sum of weights) x (1 + 0.25 per bead after the first + **best figure** + **best set** + patches). Shown live at the needle. Everything on the thread takes it; the **anchor** takes it twice. |
| **Breath** | From the third row up, a tear swells for a second before it throws out more creatures: a chalk ring, everything small and loose drawn in toward it, then a burst that knocks down whoever is standing there. Go through it, or stay out. |
| **Tears** | Have **Strain**. A pull that ends on one strikes it for tally x (1 + 0.8 x fraction laced). Every pull loses the first tenth to springing back, and strain creeps back slowly: bring something big. After 25 s the cloth begins to give. Creatures on a pull that shuts it are **sewn in**. |
| **Getting hit** | Lose 1 stuffing (of 6) and *drop* the thread. It lies there for 1.7 s with everything still on it. Run back and pick it up. |
| **Humming** | From the fourth bead the thread hums, and loose creatures come faster. Some beads do not hang quietly: scissors cut themselves down. |
| **Nothing dies on the thread.** | Whatever hurts a strung creature is held over until the pull. |
| **Bosses** | Are never beads, only anchors: you deal what you bring. One pull takes at most a third. (There is one exception, and it is the point of it: *Because I* said *so* lands on your line the second time, and goes where the line goes.) |
| **Mended** | When the last tear shuts, the remaining Fray unravel. |

### Figures and sets (the hands)

Read when a lunge ends. Every stroke that went through *something* draws: a creature, furniture, a tear, a boss, and it need not be anything new (so a star can be drawn round a boss). A lunge through
nothing holds and catches but draws nothing, and is shown as basting; if it was all that a figure lacked, the game says what that would have been. Two strokes cross when they meet well inside both, at thirty degrees or more.
One figure and one set count: "Matched Star". While aiming, a dotted line shows the next lunge; if it would finish a better figure it turns gold and shows its mark (or a **?** if you have never sewn it).
Three lunges into a star, the two that are left are chalked in from where she stands (`restOfStar`).

| Figure | How | Adds | Also |
|---|---|---|---|
| Running Stitch | 3+ in a single lunge | +0.9, +0.3 each | ignores armour, and carries on past the end |
| Cross-Stitch | two lunges that cross | +1 | the crossing bursts and nails what is there |
| Zigzag | four in a row: left, right, left | +2.3 | long stun |
| Snowflake | three that all cross each other | +3.5 | wipes out shots, chills the room |
| Basketweave | two across two | +4.5 | leaves a woven mat nothing gets through |
| Star | a pentagram in five lunges | +9 | drags in the whole room |

| Set | How | Adds | Also |
|---|---|---|---|
| Matched | 4+ of one material, at most one odd one | +1, +0.5 each | pays buttons |
| Sampler | fluff, steel, wing and button on one thread | +1.5 | refills every pin |

**WHIPSTITCH**: every eyelet laced in one thread, 5+ strung, finishing on the tear: a third as much again, and none of it springs back.
**The sum.** Under the figure's name goes what it was all worth, times what (*142 x 16.3*), adding up while the thread winds in; the patches that put something in hop along the hem and say how much. The last pull and the best
tonight are written out in full under Tab (`src/sim/sum.ts`), and each patch says how much of every pull has been its doing.
**Swatches**: one tear a room has a figure pinned beside it. Close it with that figure *anywhere on the thread*, best of them or not, for half as much again, and the mend counts as quick. (The aiming line goes gold for a lunge that would make it.) From the theatre up its card is hemmed in red, and it feels only half of anything else.
**Pearl pins** stand in some rooms: a lunge through one comes back, and it bends the thread, but it is not a body.
**Pattern Slips** found in the night raise a figure or set (+50% each).

## 4. The night (run structure)

* One quilt, 5 squares wide. Four **bands** of 3 rows, separated by **seams**. Bottom to top:
  **The Garden**, **The Harbour**, **The Theatre**, **The Kitchen**; above them, one unfinished white square.
* The clock runs 8pm to 6am: 20 half-hours. Every square costs one, every seam costs one. Minimum path is
  12 squares + 4 seams, so there are about four detours in a night. **Quick work** (inside the basting stitches under the tears, or the figure a tear asked for) costs twenty minutes instead.
* **What you leave behind comes loose.** Crossing a seam loosens everything unmended below it: one more of it, if you like, and then it is gone.
* You may mend any square touching one you have mended, or start again anywhere along a seam you have crossed. You can see the fabric of every square, and the power
  of those you could reach now.
* **The Fray spreads.** After each square, one threatened square in the band rots into a hole; the next one
  begins to loosen, visibly, a turn ahead. It never cuts off the way up.
* Difficulty comes from *where* a square is, not from how many you have mended: detours cost time and stuffing, and make you stronger.
* Each night's quilt is cut from **four cloths**: the one you packed, and three the night picks. What you packed is where you begin (never fewer than four squares of it in the garden), and in all but one of the other parts.
* **Matched**: a patch sharing an edge with a mended patch of the same cloth has its bold bonus on.
  **Four-Patch**: mend a 2x2 and reinforce one of the four. **Nine-Patch**: the middle of a mended 3x3 works twice.
* **Snarl**: the square where skill is asked for. Something knotted comes out of the first tear and holds it open, and that tear feels a third of anything but the one figure pinned to it. A finer patch, and a notion.
* Square types: *patch* (most), *Snarl*, *Haberdasher* (shop), *Tea* (rest or reinforce),
  *Keepsake* (a small story with a choice), *One Pull* (a puzzle: everything in a single thread). Tea, the stall and the keepsakes are small places with her standing in them;
  the card that asks stands to one side.
* A run is 25-35 minutes. If dawn comes early, or you come apart, morning comes anyway.
* **Last night's thread.** Where you fell, your thread is still hanging the next night. Pull it.

### Fabrics

| Fabric | Is about | Colour family |
|---|---|---|
| Cotton | catching more, spool, snags | gingham pink / cream |
| Denim | anchors, knots, weight, armour | indigo |
| Silk | lunges, pins, crossing figures, speed | teal / jade |
| Velvet | figures and sets, big multipliers, drama, living dangerously | plum |
| Wool | stuffing, shielding, chill, keeping your thread | oatmeal / moss |
| Lace | tears, loops, shots, holes | ivory |

About 110 patches plus a dozen **Heirlooms** that count as every fabric.

### Needles change geometry. Threads change physics.

Needles: **Sharp** (straight), **Twin** (sews two parallel lines), **Crochet Hook** (carries the first thing it
meets), **Curved** (strokes bend toward the aim), **Machine** (each lunge is three quick short strokes),
**Bodkin** (blunt and heavy: wide strokes that shove).
Threads: **Red Cotton**, **Fuse Cord**, **Copper Wire**, **Spider Silk**, **Elastic**, **Ice Yarn**,
**Gold Thread**, **Shadow Thread**.
**Notions** are one-use pocket items.

## 5. Story

Nell is a seamstress, near seventy, in a narrow house by a harbour. She made costumes for the town theatre.
Her daughter Linnet left at nineteen after a quarrel, about twenty years ago, and there has been silence since.
The quilt was meant to be Linnet's. It has been one square from finished for a very long time.

You are **Pocket**, the rag doll Nell made when Linnet was four. Linnet carried you everywhere in her coat.
When she left, she left you on the bed. You have decided you were forgotten. You have a plan: a finished quilt gets
*sent*. If you finish it, and you happen to be asleep on it when it is folded, you go home to her.

But the quilt comes undone every day. Everyone in the sewing box agrees it is moths.

**The turn (first full night).** You reach the unfinished square, and stay to watch the sun come up. An enormous,
careful hand comes down with a seam ripper and unpicks everything you did. It was never moths. She is keeping
it unfinished on purpose. As long as it is not finished, she does not have to find out whether it would be wanted.

**The correspondence.** So you talk to her the only way you can: *one word a night*, sewn into the empty square.
Five words, chosen by the player: **LINNET / [misses, remembers, forgives] / [you, home, everything] / [call,
write, ask] her / [anyway, first, tonight]**. Each morning she answers, in stitches, or by what she leaves
undone: she unpicks the first word but winds the thread instead of cutting it; she sews a small question mark;
*NO*; *I CAN'T*; and finally **I'M FINE**.

**The answers come down into the quilt.** Between the first sunrise and the last fight there are six climbs, and each is one
night of that correspondence, all the way up and not only in its last minute. Whatever she said at the top has been on her mind
since, and it shows (`src/content/letters.ts`; one line over the map, one mark on it, one change to what a thread can do; never
an explanation):

| after | on the map | in a square |
|---|---|---|
| the first sunrise | needle holes where last night's stitches were | nothing; but now you know |
| *LINNET*, unpicked in one length | blue-headed pins, in rows: she has been reading it | the thread turns round every one, and a lunge comes back |
| *?* | one square in every part is still there from last night, with a very small question mark | its patch works from the start, and it is a second way up |
| *NO* | a whole row of every part struck through in backstitch, from one side to the other | nothing walks over her stitches, nor do you; go through one and it comes undone; ×1.4 buttons |
| *I CAN'T* | a needle left standing in everything she began | every tear has some of her stitches in it and her needle beside it: go through that and her thread comes with yours, for half as much again |
| *I'M FINE* | the shadow of somebody leaning over | whatever it falls on plays dead until she has finished looking |

After the last call the same marks come back two nights out of three (not the ones left in, and no holes: it is another quilt every time), and by then they are play.
She leaves it out in the evenings with the needle threaded, and she knows perfectly well who for.

**The reciprocity.** Every morning, she also finds the doll torn, and absently mends it. She has been mending you
every day. You have been mending it every night. Neither of you knows the other is doing it.

**The end.** "I'M FINE" is the last boss: Nell's own hand, undoing the ground as you sew it. It cannot be
beaten, only out-stayed, until the ripper catches the heart patch on your coat - the one that has been there
since the title screen, sewn over the pocket you are named for, in a child's stitches turned nineteen. Everybody in
the box has made the joke: *what do you keep in there? - It is sewn shut. I don't like to pry.* The last pull in
the game is on your own thread. Inside is a note, twenty years old, in Linnet's hand:

> *Mum - look after Pocket.*
> *Pocket - look after Mum.*
> *I'll ring when I'm brave. L.*

You were not forgotten. You were posted there. The hand stops. The lullaby, which has broken off before its end
every single time it has played, finishes. She threads a needle. The last square you sew together. Then a telephone rings,
or rather: someone, at last, picks one up and dials.

**The last picture** comes after the credits. The parcel goes, addressed. Nell lays out six scraps, one to a beat, runs a thread along them, leaves the needle standing in the edge of it and pats a doll on the head: she knows perfectly well.
The sun goes round. By the moon Pocket gets up, takes a needle as long as she is, and goes through the lot of it on the last note of the song. So the end of the story is the first thing anybody ever does in the game, and there is a quilt for the nights that follow.

### Bosses are things that were said

| Seam | Boss | What it is |
|---|---|---|
| Garden | **"BECAUSE I SAID SO"** | A scarecrow. It is there to keep small birds out, for their own good. |
| Harbour | **"YOU'LL CATCH YOUR DEATH"** | Every coat, scarf and mitten in the house, tied into something that will not let go. |
| Theatre | **"AFTER ALL I'VE DONE FOR YOU"** | A puppeteer. There are strings attached. |
| Kitchen | **"THEN GO"** | The shears. Two blades, one pivot. |
| The last square | **"I'M FINE"** | Nell's hand. |

The words never change. From the second meeting on, each may be said **leaning on another word** (*Because* I *said so*; *Because I* said *so*), and that is another fight, with another question about the thread. It is what people do at
night with a thing they once said: say it over with the weight somewhere else, to see whether it comes out as sorry. Once they have been talked over they say what they meant, and stand at whichever seam they like.

### The sewing box (hub)

* **Mr. Pomfret**, a tomato pincushion. Pompous, generous, runs the stall. "I hold things for people. It's a living."
* **Dame Agnes**, a dented thimble. Trains you. "Sixty years of being hit on the head, and look at me."
* **Reel**, an empty cotton reel who remembers every thread that was ever wound on her. Keeps the threads.
* **Inch**, a tape measure who exaggerates. Keeps the records.
* **The Button Tin**, a chorus. Every button you find has one short story.
* **Herringbone**, the cat. Enormous. May be petted.
* **Mr. Unwin**, a very polite, very sad seam ripper. "Rough night? ...I find the mornings worse." He is always sorry
  about something and will not say what.
* **Wick**, a moth. Turns up after the first full night, wrongly accused, hopelessly in love with the lamp.

### What keeps, and what buttons are for

* **The ragbag.** A new box can only deal the plain patches and a couple of fine ones. Up to three more join of a morning, by how far she got (`src/run/ragbag.ts`).
* **Needles, threads, pins on loan.** The first is affordable after the first night, the last after about ten good ones. One pin is not for hire: he is somebody's, and is given.
* **Over the coat** (`src/content/coats.ts`): seventeen things to wear, cut from customers' off-cuts, for looks only. Every one is cut to leave the heart showing, and she goes back to
  just the coat for the last square, the mornings and the ending. This is where buttons go once everything useful is bought.
* **Loose threads** (`src/run/loose.ts`): ten named twists, each with all the ones before it. Every one changes how a night is planned or fought: tears that breathe from the first square, things with teeth that see her at once and watch the needle
  wherever they are, things with teeth that will not hang for longer than three seconds. From the fifth on a square can end a night: whatever hurts her in one hurts twice, and from the seventh one more tear is open at a time. (Up to there somebody good was never in danger between the seams, and a detour cost nothing but minutes.) One more for every quilt finished with all you have; two if there were two hours to spare, and one more again if she came home nearly
  whole. Each makes buttons worth 8% more. With five the `veteran` bot still finishes most nights; with ten, hardly any.
* **Inch's chart**: needles down the side, threads along the top, a cross in the thread's own colour for every pair that has been all the way up, worked closer the more was left hanging. Every quilt remembers what it was made with.
* **Nights that do not end**: the quilts underneath go on working, so what is on top grows with them; two more threads left hanging and two stuffing less each time, until she cannot stay up.
* **Badges**, the pattern book, the Fray's record, every quilt you ever made (open one: it remembers what was on each square), Dame Agnes's trials, a shared quilt every day that can be
  copied out as a little grid of coloured squares, and a night that never gets light.
* **When there is nothing left to buy there is still tonight.** A coat takes three pins. For 400 buttons Mr. Pomfret holds a fourth on himself until morning; a fifth is 1,200, and for a sixth, at 3,000, the cat would have to be asked. A regular brings home about a thousand a night, so it is a choice every evening and not a tax.

### Voice

Short lines. Dry. Kind. Concrete nouns. British-ish cadence without pastiche. A joke is allowed to be the saddest line in the
scene. Nobody explains the theme. No exclamation marks unless someone is actually shouting.
Every square of the quilt is a memory with one line: *"The kettle that sang in B flat."* *"Four birthday candles, one of them borrowed."*

## 6. The Fray

Loose ends. Things left unsaid. Cold greys, violets and bone, pale glowing eyes. Each one must ask a *different question
about the thread*, not just be a different shape with a different bullet.

Relations a creature can have with thread: caught by it / passes over it / cuts it / tears through it / eats it / climbs it /
rides it / is made of it / steals beads off it / lays its own.

**Watching the needle.** From the theatre up the quicker ones (`wary`) hop out of the way of a lunge, once, and then have a go at once. Winding up, dazed or with nowhere to hop to they are strung like anybody, and they never see
thread that is lying about, or a loop closing round them. Everything up there also gets round to its first go faster (`PRESS.eager`); a wind-up always takes as long as it ever did.

## 7. Feel targets

* Lunge is instant; input buffer 0.14 s; chains cancel at 62% of the lunge if it earned a refund.
* Pierce: 20 ms freeze, the caught thing stalls for a puzzled 0.3 s.
* Pull: **what it is worth decides everything about it** (`World.heft`, 0 to 1: mostly against what this room is asking for, a little against anything there has ever been). A tug worth
  twenty is a tick and a tug; one worth twenty thousand buckles the whole quilt, slows the world and is felt in the floor. Everything lands in a rising arpeggio, one low knot.
* **Her feet are her own.** Landings hold up the reel, never the world; slow motion from a pull does not slow her.
* A pull that ends on a tear and does not shut it is not a celebration: the mouth gives, springs open too far, and its number counts down. No ring, no gold.
* Shutting a tear with a WHIPSTITCH is sewn over and over, five times, and then the word goes up. The last tear undoes everybody as the colour reaches them, up the chord.
* Every pierce plays the next note of the chord the music is on. Pulls resolve it.
* Hurt: 75 ms freeze, thrown sixty units in a tenth of a second, then she hangs there; the thread falls, and is heard to fall. Never ambiguous what hit you. Padding that takes a hit looks and sounds like padding.
* A warning is a shape that grows: the breath of a tear climbs, in the ear and in the cloth, until the instant it bursts, and the music makes room for it.
* The cloth answers everything: steps dent it, lunges drag it, knots gather it.

### What can be seen
Nobody can plan what they cannot see. The camera leans a little toward every open tear, and steps back for as long as one of them would be out of the picture, down to three quarters of its usual size and no further than that helps. In small squares it stays close. With *Calm motion* it keeps one distance for the whole square.

### Thumbs
A quilt has no top. Held upright, long squares stand on end and fill the glass; the camera keeps the cloth clear of the thumbs, and the buttons go sheer when somebody is behind one. A tap on the cloth is a lunge wherever it lands, and so is a finger that is put down and stays there (once; it goes on only if *Settings* says so, or a thumb that is resting would spend every pin); a swipe is a lunge that way; what lands on the dark beside the buttons, or where the stick was a moment ago, is nothing; and a finger that is pointing at something for sale is only pointing until it does it again. Turning the telephone round stops the clock.

## 8. Audio

Chamber folk in three. Real sampled instruments: harp, music box, solo violin, clarinet, cello, bandoneon, pizzicato
strings. Percussion is haberdashery: scissors for hats, sewing machine for ride, thimble taps, a cloth thump for the kick. See
`tools/music/themes.py`: every cue grows from **Nell's Lullaby**, which never reaches its last two bars until the
very end.

## 9. Colour law

* **Thread red** `#d2332e` and its hot orange belong to the player. No floor, enemy or effect may be this red.
* **Cold white-blue** `#bfe6ff` / chalk `#e4f4ff` means *about to hurt you*. Telegraphs are tailor's chalk. Hostile shots glow cold.
* **Gold** `#e9b44c` is reward: buttons, crossings, closed loops, ready tears.
* Unmended = faded, grey-violet, moth-eaten. Mended = full colour, flowers. The colour *is* the progress bar.
* Glow is rationed. The heroine must be the first thing the eye finds in any frame.
