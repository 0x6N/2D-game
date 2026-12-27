# The pictures

**Look at your work with the viewer**, not only with the film tool. It shows the five stages, an 80-pixel version and your district's own cloths, with stitch counts and bounds:

    node tools/look.mjs ids=garden.linnet,garden.doll mode=rows out=<somewhere>.png

Other modes: `sheet`, `cloths` (every cloth of the district), `card` (the cream page of the tin).

One small thing for every square, sewn into the floor while a line of text is read. Threads, helpers and shared props are in `src/art/motifs/kit.ts`. Ten are finished and are the standard: `garden.linnet`, `garden.steps`,
`garden.doll`, `harbour.postcard`, `harbour.crab`, `theatre.syrup`, `theatre.moths`, `kitchen.cabbage`, `kitchen.sign`, `cat`. Read the code of the two nearest to yours before you start.

## What makes one work

* **The noun, large; then the tell, small.** Four fifths of the picture is the thing itself, plain enough for a stranger. The rest is the one detail that only this sentence could have: twenty-six on the bucket, a platform ticket where the
  price should be, shoes under the curtain and a moth to take the blame. Do not illustrate the words. Draw the evidence.
* **Silhouette first.** If the outline filled in black would not be recognised, no stitching will save it. Something should break the outline: a leg over the rim, a string going off, the tail over the edge.
* **Off centre, and nothing quite straight.** Turn a card by 0.03 to 0.05, a pair of feet by 0.13 each way. Keep inside 92 either way; use at least 150 of it one way or the other.

## Sewing it, in units (1 unit is about 2 pixels in play)

| | width `w` | |
|---|---|---|
| satin on a big form | 2.2 to 2.8 | small parts 1.8 to 2 |
| fur and feathers (`pelt`) | 2.6 to 3.5 | length 9 to 15 |
| outline, crease, rib | 1.7 to 2.4 | 3 to 4.4 for a deliberate fold |
| string 2 to 2.6, whiskers 1.6 | | under 1.1 is not there at all |
| handwriting | a sixth of the height | capitals under 7 high cannot be read |

* **A form is five moves:** `felt` (puff 9, or 15 to 40 for something fat) for body and contact shadow; `turn` with `shade(c, -0.1)`, depth 15 to 25; `turn` again, darker, half as deep; `turn` with `toward: LIT`, a paler thread, depth 6 to 13; then
  `ink` for the one or two lines that explain it. Bare felt showing in the middle is good: it rests the eye and costs nothing.
* **Hard, shiny or hanging things are satin all over:** `tube` for anything round, `drape` for cloth, `satinPath` across anything narrow. Lay threads the way the thing goes: round a limb, down a curtain, level for water and floors.
* **Every colour gets a tremble:** `(x, y, r) => shade(c, (r - 0.5) * 0.05)`. Flat colour looks printed. Three to six threads from `C`, and a cream.
* **Getting off the cloth.** `shadow: 0.9` to 1 on the bottom piece, `seat()` under whatever stands. Pale things need a darker lee side (the vest, the sign); pale lines need a ghost beside them (`steam` and `twine` do it for you). Light is honey on
  pale cloth, butter on dark. Look at it on the floral, the gingham and the plum before you believe it.

## The five stages

The picture appears in fifths **by stitch count, in the order you laid them**. Fabric has no stitches: it arrives with whatever is sewn next, so a stage can open with a bare felt shape. Back to front, big to small, and the tell last: feet, then the
curtain down over them, then the hole, then the moth. Check where the fifths fall; do not stop on half a word.

What it costs: satin is area / (0.8 x w x length of thread, which is the span or `len`); `pelt` is area / (w x len / 2); a line is length / (1.7 x w). Finished ones run from 565 to 1,100.

## Mistakes already made, so that you need not

* Stitches radiating from a pale disc are the sun. A hole is **dark**, with close, short, even stitches round it.
* `satinPath` along a curved rim ends in feathers. Use `hoop`.
* A crescent filled with level satin grows whiskers at its tips. Fill the whole disc and cover the top.
* A strap with air under it is a basket handle. `Weave.Lace` this small is chicken wire (use `net`). Real herringbone this small is a hedgehog. One texture to a picture, judged at 100 pixels.
* Writing sewn after the thing in front of it runs over that thing. Put the words where the paper shows.
* Front-on feet, eyes or claws that match exactly look stamped. Turn one.

## Always the same object

Several of you will draw the same thing in different years. Use the helper and leave its colours alone.

* **Pocket** `pocket()`: one eye only in `garden.doll`; a plain pocket until `kitchen.doll`, and `heart: true` from then on. **The linnet** `linnet()`. **The cat**, who is also the kitten: `tabby()` with `TABBY`.
* **Nell** is `shoe({ kind: 'lace' })`, `fingers()` with a thimble, and cardigan wool `0x5d7a55`. No face, nor Linnet's.
* **Two coats** `coat({ whose })`: `child`, camel, blue buttons, one of them missing after `garden.eye`; `good`, bottle green, velvet collar. **The mitten** `mitten()`, **the borrowed candle** `candle()`, **the gilt anchor** `brooch({ worn })`, **the crockery** `plate()`,
  `bowl()`: cream with a blue line.
* **Number 4** is the cream house with the brick roof, second from the left on the postcard; its front door is `C.duck`. The bright red is the player's. `C.madder` is all the red there is to spare.

## The kit

`C` is the thread box. **Ways of sewing** go where you tell them; **things** are drawn upright round their own (0,0), so wrap them in `put(e, { x, y, rot, s, flip }, () => ...)`. The lamp stays at the top left however you turn them; thread shrinks with `s`, so below 0.6 draw it afresh.

* *Placing:* `put`, `warp` (bends lettering round a tin), `edge` (points and normals round a shape), `band` (outline of a strip along a line), `along` (direction of the nearest bit of a line, for `pelt`)
* *Surface:* `felt`, `ink`, `turn` with `LIT`, `hatch`, `pelt`, `tabby`, `fuzz`, `seat`
* *Stuff:* `tube` with `metal('brass' | 'steel' | 'tin' | 'copper' | 'iron')` or `rounded(c)`, `hoop`, `glass`, `wood`, `wicker`, `water`
* *Cloth and string:* `drape`, `net`, `folds`, `twine`
* *Air and garden:* `steam`, `rays`, `grass`, `foliage`, `daisy`, `quaver`
* *Paper:* `paper` (`torn`, `deckle`), `ruled`, `scrawl` (unreadable writing), `tag`, `book`; `hand` and `handWidth` for handwriting (A to Z, a to z, figures, £); for printed or painted letters, `letter` with `FONT` as in `theatre.syrup`
* *Things:* `peg`, `pencil` (under 50 long, a stub), `needle`, `pin`, `candle`, `pot`, `chair`, `hanger`, `coat`, `mitten`, `brooch`, `plate`, `bowl` (`over`, `full`), `shoe`, `fingers` (`thimble`, `cuff`), `linnet` (`sing`, `legs`), `pocket` (`pose`, `eyes`, `heart`)

A helper is where you start, not where you stop. If a stranger could tell which parts came out of the kit, draw some more.
