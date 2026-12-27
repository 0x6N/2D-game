# Whipstitch

*A whole game set inside a quilt that comes undone every night.*

You are Pocket: a rag doll, one black eye, one blue. By day you live in a sewing box with a pompous pincushion, a retired thimble and a very large cat.
By night you climb into the quilt over the back of the chair and sew it back together, because somebody has to, and because it is supposed to be sent to someone, one day.

There is one thing to learn, and it goes a long way down. **You lunge, and lay a red thread behind you. Everything you go through is strung on it. Then you pull**, and all of it
flies to the last thing you went through. End on a rip in the cloth, and the rip is sewn shut with whatever was on the thread.

* The *shape* of the thread counts: run it straight through three things for a Running Stitch, cross it, weave it, draw a five-pointed star.
* So does *what* is on it, *what you end on*, and how greedy you were before you pulled. Get hurt and you drop the lot, and have a moment to run back for it.
* The *map is your build*. Every square you mend lends you its patch until morning, and patches work harder beside their own cloth. Route planning is deck building.
* Four places, four things that were once said in an argument, a hand at the top of the quilt that undoes it all at sunrise, and a reason.

It is a complete action roguelite with a beginning, a middle and an end: about ten to fifteen hours to the last telephone call, and a good deal to do after that.

Seven needles, eight threads, ninety-six patches and thirteen bindings to build a night from; a hundred and twenty small embroidered things to bring back; eight neighbours with some four hundred and fifty conversations between them;
a puzzle book, a shared quilt every day, a night that never gets light, and ten loose threads for people who thought it was easy.

## Playing

| | Keyboard and mouse | Gamepad | Touch |
|---|---|---|---|
| Walk | WASD or arrows | Left stick | Left thumb |
| Lunge | Left click, J or Shift | A, RB or RT | Tap the cloth, or swipe |
| Pull | Right click, Space or K | X, LT or B | The Pull button |
| Use a notion | Q | Y or LB | Pocket button |
| Talk, confirm | E or Enter | A | Tap |
| Tonight's patches | Tab | Select | on the map |
| Pause | Esc | Start | II |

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

There are no image files. Every creature, floor, button and cat is a *recipe*: a function that lays satin, back, stem, chain and blanket stitches, felt, beads and lace.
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
