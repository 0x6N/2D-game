# Whipstitch

*A whole game set inside a quilt that comes undone every night.*

![A thread with five things on it is pulled tight, a tear in the cloth is sewn shut with them, and the colour comes back into the Harbour](docs/pictures/play.webp)

**[Play it in the browser](https://claude.ai/artifact/RgoZbaTXCjYTbPvyZdTzZa)**. There is nothing to install. (The page belongs to whoever made it, and opens for others once they have shared it. Until then, [run it from here](#running-it-from-here).)

You are Pocket: a rag doll, one black eye, one blue. By day you live in a sewing box with a pompous pincushion, a retired thimble and a very large cat.
By night you climb into the quilt over the back of the chair and sew it back together, because somebody has to, and because it is supposed to be sent to someone, one day.

There is one thing to learn, and it goes a long way down. **You lunge, and lay a red thread behind you. Everything you go through is strung on it. Then you pull**, and all of it
flies to the last thing you went through. End on a rip in the cloth, and the rip is sewn shut with whatever was on the thread.

* The *shape* of the thread counts: run it straight through three things for a Running Stitch, cross it, weave it, draw a five-pointed star.
* So does *what* is on it, *what you end on*, and how greedy you were before you pulled. Get hurt and you drop the lot, and have a moment to run back for it.
* The *map is your build*. Every square you mend lends you its patch until morning, and patches work harder beside their own cloth. Route planning is deck building.
* Four places, four things that were once said in an argument, a hand at the top of the quilt that undoes it all at sunrise, and a reason.

<p>
<img src="docs/pictures/garden.webp" width="49%" alt="The Garden, half of it mended and in colour, half still grey. Whipstitch, it says, in red letters">
<img src="docs/pictures/map.webp" width="49%" alt="The quilt as a map: squares of cloth with a patch on each, the hour, and a card for the square being pointed at">
<img src="docs/pictures/theatre.webp" width="49%" alt="The Theatre, under a spotlight, with a cross stitch being drawn through a sandbag, and a stagehand lowering the moon">
<img src="docs/pictures/kitchen.webp" width="49%" alt="The Kitchen in winter: a thread with drips, a wishbone and the word FINE on it, on its way through a tear">
<img src="docs/pictures/scarecrow.webp" width="49%" alt="A boss, a scarecrow with its arms folded, being hauled over by its one boot with everything on the thread">
<img src="docs/pictures/puppeteer.webp" width="49%" alt="Another boss, a pair of white-gloved hands from above, who have just waltzed her round three sides of a star; she has sewn the other two, and is standing between them with a string to each">
<img src="docs/pictures/shears.webp" width="49%" alt="And another, a pair of shears on dark cloth with the pattern of a coat chalked out on it, bound from the points to the handles in red thread">
<img src="docs/pictures/box.webp" width="49%" alt="The sewing box by day: a pincushion, a reel, a thimble, a tape measure, a burnt match, and a cat">
<img src="docs/pictures/tea.webp" width="49%" alt="Tea: Pocket in a cup the size of a bath, with her boots off">
<img src="docs/pictures/coat.webp" width="49%" alt="A keepsake: a child's coat hanging on the harbour railings under the moon. Get in the pocket for a while, says the card">
</p>

It is a complete action roguelite with a beginning, a middle and an end: about ten hours to the last telephone call, and a good deal to do after that.

* **To build a night from:** seven needles, eight threads, ninety-six patches, thirteen bindings, thirteen pins and ten notions. Whatever a pull was worth, a page will tell you who put in what.
* **To meet:** fifty-two creatures in four places, a dozen things a square can have wrong with it, and four bosses who can each say their one sentence in three different ways.
* **To climb again:** what is said at the top of one quilt is there, somehow or other, in the next one.
* **To find:** a hundred and twenty small embroidered memories, thirty-two keepsakes with three things to be done about each, eighty-four buttons, eighteen coats.
* **To talk to:** eight neighbours, with some four hundred and sixty conversations between them, about what you did last night among other things.
* **For afterwards:** a puzzle book, a shared quilt every day, a night that never gets light, a chart with a cross to be sewn for every needle and every thread, and ten loose threads for people who thought it was easy.

## Playing

<img src="docs/pictures/upright.webp" width="250" align="right" alt="The same game on a telephone held upright: a long square of the Harbour standing on its end, the tide coming in across it, a thread being pulled tight and WHIPSTITCH in red letters">

| | Keyboard and mouse | Gamepad | Touch |
|---|---|---|---|
| Walk | WASD or arrows | Left stick | Left thumb |
| Lunge | Left click, J or Shift | A, RB or RT | Tap the cloth, or swipe |
| Pull | Right click, Space or K | X, LT or B | The Pull button |
| Use a notion | Q | Y or LB | Pocket button |
| Talk, confirm | E or Enter, or click on them | A | Tap on them |
| Tonight's patches | Tab | Select | on the map |
| Pause | Esc | Start | II |

On a telephone it can be held either way up: a quilt has no top, so upright the long squares stand on end. The thumbs can be swapped over, and the buttons made larger.

Every key and every button can be changed. Under *Settings, Help* there are gentle nights (five steps, down to not being hurt at all), a thread that survives being hurt, game speed, an aiming line and
aim help; under *Picture*, text size, screen shake, flashes and calmer motion. Nothing is locked away for using any of it. The game saves itself, and *Settings, Save* gives you the whole
save as a piece of text to keep.

It runs in any browser with WebGL 2. There is nothing to install.

## Running it from here

```bash
npm install
npm run dev        # http://localhost:5173, rebuilds as you save
npm run build      # finished game in dist/, ready to be served from anywhere
npm test           # types, rules, content, and a cat on the keyboard
```

## How it is made

There are no image files, but for the cover on the page, which the game sat for. Every creature, floor, button and cat is a *recipe*: a function that lays satin, back, stem, chain and blanket stitches, felt, beads and lace.
A small WebGL stitch engine sews each recipe once, thread by thread, into an atlas of colour and surface normals, and a deferred renderer lights the result, so that the lamp really does catch the thread.
There are no recordings either: the score is written in Python as notes, and played by a sampled band with scissors, pins and a sewing machine for percussion; the effects are synthesised. The game has no runtime dependencies.

| Where | What |
|---|---|
| `src/sim` | The rules, headless and deterministic at 120 steps a second: lunges, thread, figures, pulls, tears. Nothing in it knows it is being drawn. |
| `src/content` | Everything there is to meet: creatures, bosses, patches, rooms, puzzles, and all the words. |
| `src/run` | A night: the quilt, the map, how hard things are, what the box remembers. |
| `src/art`, `src/gfx`, `src/view` | The recipes; the stitch engine and renderer; what puts them on the screen. |
| `src/app`, `src/ui`, `src/audio` | Scenes, menus, input, music that follows the fight. |
| `tools` | Bots that play the game (`night.ts` plays whole nights), weighing scales for patches, a puzzle solver, a camera for looking at any of it. |
| `tools/music` | The score and the sound effects, as code. |
| `docs` | Design, story bible, guides for adding creatures, patches, pictures and words. |

Balance is measured, not guessed: synthetic players from first-timer to expert play thousands of rooms, and every patch is weighed inside real builds. See `docs/GDD.md` for the rules in full.

## Thanks

Lettering in [Caprasimo](https://github.com/docrepair-fonts/caprasimo-fonts), [Alegreya](https://github.com/huertatipografica/Alegreya) and [Caveat](https://github.com/googlefonts/caveat), all under the SIL Open Font License
(texts in `src/assets/fonts`). Music rendered with the MuseScore General sound font (MIT) by S. Christian Collins and others, based on Fluid R3 by Frank Wen.
