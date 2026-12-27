# Looking at it, playing it, measuring it

Nothing here needs a screen or a graphics card: the browser runs headless with software GL (slow, but exactly the same picture).

## Quick checks

    npm test                                              # types, rules, content, a cat on the keyboard (under a minute when the machine is quiet)
    node tools/run.mjs tools/test.ts "tear breathes"      # only the tests whose name contains this

## Playing the real game from a script

    node tools/build.mjs --dev                            # dist/, with the handles below
    DIST=dist node tools/e2e.mjs my_script.mjs 1280 720   # my_script.mjs: export default async (page, api) => { ... }   (Playwright page)

Keep a copy of `dist` if others are editing (`cp -r dist /somewhere`, then `DIST=/somewhere`).

`await api.manual()` stops real time, and then `page.evaluate(s => { for (let t = 0; t < s; t += 0.05) window.app.frame(0.05); }, seconds)` moves the game along as fast as the
machine can (CSS animations still run in real time: `await page.waitForTimeout(400)` before a picture of a menu). `await api.shot('path.png')` takes a picture.

Real input works: `page.mouse.move/down/up/click`, `page.keyboard.press`. `window.app.toScreen(x, y)` gives the CSS pixel of a world point. In dev builds there are also handles:

| | |
|---|---|
| `window.jump('box')` | A sewing box that has been lived in for eight nights |
| `window.jump('map', n)` | A night in progress, `n` seams crossed (0 to 3) |
| `window.square('patch' / 'snarl' / 'tea' / 'stall' / 'keepsake' / 'onepull' / 'seam')` | From a map: straight into such a square of the current band, or the boss |
| `window.visit('agnes')` | From the box: talk to pomfret, agnes, reel, inch, tin, unwin, wick, cat |
| `window.jump(scene, words)` | `first`, `dawn`, `word`, `nell`, `heart`, `bird`, `phone`, `credits`, `epilogue`, with 0 to 5 words sewn |
| `window.autopilot('player')` | A bot plays every fight: novice, average, skilled, expert, newcomer, player, veteran, careless; `''` to stop |
| `window.game.meta`, `window.app.run`, `window.app.scene` | What the box remembers, tonight, and what is on |

A fresh browser context is a first-time player. `tools/uitest.mjs` presses every kind of button there is (`ONLY=pad,help` for some of it; `answers` sets out on each of the six nights of the story in turn, `endless` on the one that does not get light), and `tools/campaign.mjs` plays the whole story from the title to
the epilogue by itself, looking for anything that is stuck, empty or cut off.

## Pictures of one thing

    node tools/film.mjs kind=room id=harbour seed=3 d=7 skill=player warm=4 frames=9 every=12 cols=3 w=640 h=360 tag=mine

`kind`: room, boss, zoo, demo, motifs, icons, box. `every` is in ticks of 1/120 s. It prints the path of a contact sheet. See `docs/CONTENT.md`.

## Measuring

    node tools/run.mjs tools/night.ts 8 player 0          # whole nights: how far, what kills, how long rooms take. PRESS=, STRAIN=, MERCY=, PAR= '{"grow":1.17}' to try settings; LETTER=0..5 for a night of the story (what Nell has done to the quilt: src/content/letters.ts); LEAN=1 for one way of saying it, PACK=1 with a cloth packed, as anybody does from the third night on
    node tools/run.mjs tools/pressure.ts 6                # how hard ordinary rooms press, by depth
    node tools/run.mjs tools/gates.ts 3,9 6 average       # rooms, with exploit bots (masher, poker, pinger)
    node tools/run.mjs tools/boss.ts smother 10           # one boss
    node tools/run.mjs tools/patches.ts denim 6 6         # what patches are worth inside real builds
    node tools/run.mjs tools/builds.ts                    # the same at three depths, in the builds people really end up with
    node tools/run.mjs tools/lessons.ts 12                # which of the coach's lessons beginners ever get to see, and when
    node tools/run.mjs tools/solve.ts check all           # proves the One Pull puzzles can be done, and how hard they are to stumble on

`newcomer`, `player` and `veteran` have a person's attention (they miss things); the others never miss a threat and flatter the game.
