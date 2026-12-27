# Making things for Whipstitch

Read `docs/GDD.md` first (sections 1-3, 6, 7, 9). This file is how to build content against the engine. Everything is TypeScript, strict. Simulation code (`src/sim`, `src/content`, `src/run`) must never touch the DOM or import from `src/gfx`, `src/view`, `src/ui` or `src/art`.
Randomness comes from `w.rng` only. Units are world units; the screen is about 1080 x 610 of them. y points down.

## The rules, for whoever makes creatures and bosses

* **Lunges are only safe while travelling.** No safety after landing, none for crossing your own thread. Attacks should be either *thin* (dangerous for 0.1 s or less: lunge through) or *thick* (0.24 s or more: be somewhere else). Avoid the middle.
* **Everything gives a pin back once per thread**, bosses too. Nobody can live inside a boss any more.
* **Bosses are never beads** (`weight` is ignored) and one pull takes at most 34% of `maxHp`. Damage is exactly what the player brings, so a boss lives or dies by its *supply*: keep at least 6 soft, stringable things (not shots) on the floor, topped up every 3 s or so, never a 4 s drought. Things knocked off the boss by its own attacks are the best supply. Set health from `strainAt(d) * k` and test with `tools/boss.ts`: average should take 50-80 s, novice may lose more than half the time, expert not under 30 s.
* **Being hit drops the thread** (`w.fallen`), it does not destroy it. `w.thread` is replaced by a new object on every pull and every hit: never keep a reference across ticks.
* **Crowds take turns.** Before a small creature winds up, ask `if (w.mayStrike(e, seconds))`; if it says no, keep moving. Elites and bosses never need to ask.
* **`wary: true`** on `EnemyDef`: from the theatre up it hops out of the needle's way, once, unless it is winding up, dazed or has nowhere to hop to. For the quick ones; not for anything with a `guard`, which already asks something. Set `wary: false` on anything that must not (it is part of something, or has a wind-up that does not go through `mayStrike`: then set `e.n['went'] = 1` when it starts), and `harmless: true` on what has never hurt anybody. A creature with its own chalk on the cloth never hops and is never hurried. Until its first `mayStrike` a creature's clock runs faster the higher up it is (`World.eager`), so put waiting on the clock and the wind-up after the asking.
* **`kind`** on `EnemyDef`/`PropDef`: `'fluff' | 'steel' | 'wing' | 'button'`, by silhouette, for sets. Defaults: fliers 'wing', other creatures 'fluff', props 'button'. Say it explicitly.
* **`w.hurt(1, x, y)`** from a creature's `brain` or `onTick`, from anything it has put off with `w.after`, and from its shots and hazards knows by itself whose doing it was (`by`, in the `hurt` hook and the event). It is always 1: loose threads double it, and whoever wants the last word on it sets `w.mercy`.
* **`onHeld(e, w, held, dt)`** runs while a creature hangs on the thread: live beads. `w.cutDown(e)` cuts it (and everything older) loose.
* **Nothing dies on the thread**: damage to a strung creature stops at 1 hp until the pull.
* **Tears breathe out groups** thrown 120-260 units into the room in a formation (`src/sim/deal.ts`), not single file. To throw something yourself: spawn it with `emerge: 0.5` and set `e.toss = { x0, y0, x1, y1, dur: 0.5 }`.
* Health by beads needed at d=0 (bead worth about 3-5, anchor takes double): fodder 6-9 (any pull), flier 12, common 18-28, heavy 50-60, elite x2.2.
* Laid thread between lunges runs *under* the cloth. Only `thread.strokes` are really there.
* Rooms are tested with `node tools/run.mjs tools/gates.ts <depths> <rooms> <who> <biome>`.

## The fight in thirty seconds (code names)

`World` (`src/sim/world.ts`) holds `player, enemies, shots, props, tears, hazards, chalks, thread, cinches, ghosts, stats, hooks, rng, arena`. The player's lunge calls `pierce()` on what it passes, adding `Bead`s to `w.thread`. `pull()` makes a `Cinch` (`src/sim/cinch.ts`), which flies
everything to the anchor and deals `total` damage to each (anchor twice). Tears are struck through `World.strikes`. Events (`src/sim/events.ts`) tell the view, audio and bots what happened: use `w.emit({ e: 'sfx', id, x, y })` for custom sounds.

## Creatures

`EnemyDef` in `src/sim/ents.ts`; see `src/content/enemies/garden.ts` for five good ones and `src/content/bosses/scarecrow.ts` for a boss and its crows. Behaviour is a generator `brain(e, w)`: `yield` = one tick (1/120 s). Helpers in `src/sim/brain.ts`: `wait, chase, orbit, wander, rush, go, stop, facePlayer, ring, fan, frontal, clock`. Use
`clock(e)` / `wait(e, s)` rather than `w.t`, so that being strung or chilled slows the creature and being stunned pauses it. If a brain returns, it restarts. While reeled (`e.yank`), brains sleep.

**Every creature must ask its own question about the thread.** `def.thread`: `'catch'` (snagged by laid thread; default), `'over'` (passes over; default for fliers), `'break'` (tears through, losing that stroke and all before it). You can also: cut (`w.cutThread(ax,ay,bx,by)`), refuse the needle (`guard` returning `'block'` or `'hurt'`),
climb it, eat it, ride it (read `w.thread.strokes`), steal beads (remove from `w.thread.beads`, set `ent.strung = 0`), lay its own lines (`w.hazard`), change what an anchor does (`onLand(e, w, into, power)` runs when this creature is reeled into something), react to being strung (`onStrung`).

Fairness rules, no exceptions:
* Every damaging act is telegraphed for at least 0.45 s (0.6 s on first appearance bands) by a distinct pose **and**, if it covers ground, tailor's chalk: `w.chalkLine / chalkCircle / chalkCone(ownerId, ...)`. The chalk's shape is exactly the danger's shape.
* Damage is 1. Only a boss's biggest, slowest attack may do 2.
* Always leave a rest after an attack (0.6 s+) when it can be strung safely.
* Shots: 150-260 u/s, radius 6-9, cold-looking. They can be strung as beads; that is a feature, so shooting should be tempting to lunge through.
* Contact damage only from creatures that visibly mean it.
* Use `e.setAnim(name)` for poses; the rig reads `e.anim` and `e.animT` (seconds in that anim).

Numbers at difficulty 0 (health is multiplied by `hpAt(d)`; do not scale by hand): fodder hp 6-12 weight 3-5 cost 1-2; common hp 18-28 weight 6-8 cost 3-4; heavy hp 50-60 weight 12-16 cost 6-7 `armor` 8-14. Speeds: fodder 85-130, common 55-140, heavy 45-70. The player walks 252 and lunges up to 236 in 0.155 s.
Weight is a gift to the player: annoying things should be worth stringing.

## Art

Read `src/art/emb.ts` (the stitch recorder), `src/art/shape.ts`, then `src/art/fray.ts`, `src/art/doll.ts`, `src/art/creatures/scarecrow.ts` for the standard. You write *recipes*: functions that record fabric pieces, satin fills, needle-painting, buttons, beads and knots around a pivot at (0,0). They are baked once into an atlas; a *rig* function poses the parts every frame with
`g.part(name, x, y, rot, sx, sy)` (local units, -y up; `g.flip` mirrors by facing; set `g.flip = 1` to handle facing yourself).

* Looks: folk embroidery and stuffed toys. Big readable silhouette first, then two or three materials (felt, burlap, velvet, knit, corduroy, buttons), then one charming detail. Fabric pieces need `puff` (roundness, about a third of the piece's width) and `lift` about 0.9.
* **Colour law:** the Fray are cold and faded: ink `2b2438`, violets, plums, greys, bone `d9d0c0`, pewter; pale glowing `eye()` from `art/fray.ts`. Never saturated red/orange/gold on a hostile creature (those are the player's and rewards); muted ochre straw or brass is fine. Hostile shots read cold white-blue.
* Props/furniture and floors may be colourful, but no reds near thread red `d2332e`, and stay mid-value so chalk, creatures and thread read on top.
* Animate with purpose: anticipation, squash, overshoot, settle. Idle things breathe. Use `Math.sin(t * f + e.id)` for variation.
* Budget: under about 350 stitches per part and 8 parts per creature; big boss parts up to 1500 stitches.
* Bundle art as an `ArtPack` (`src/art/creatures/types.ts`) with `creatures`, `props`, `shots`, `hazards`, `extra`.

## Looking at your work (do this constantly; the pictures are the point)

    node tools/film.mjs kind=zoo id=<ids,comma> skill=none zoom=1.6 warm=1 frames=6 every=12 cols=3 w=960 h=540 tag=<yourtag>
    node tools/film.mjs kind=room id=<biome> d=6 seed=4 skill=skilled warm=5 frames=6 every=6 w=960 h=540 tag=<yourtag>
    node tools/film.mjs kind=room id=<biome> d=6 skill=none mended=1 warm=0.6 frames=1 w=1280 h=720 tag=<yourtag>      # the floor in full colour
    node tools/film.mjs kind=boss id=<boss> d=5 skill=skilled warm=8 frames=6 every=10 w=960 h=540 tag=<yourtag>

    node tools/film.mjs kind=motifs id=<memory ids,comma> skill=none warm=0.1 frames=1 cols=1 w=1280 h=720 tag=<yourtag>      # up to 10 at a time
    node tools/film.mjs kind=icons id=<patch ids,comma> skill=none warm=0.1 frames=1 cols=1 w=1280 h=720 tag=<yourtag>       # up to 21 at a time

Each prints the path of a contact sheet; open it with the Read tool and *look*. Judge silhouettes at real size, contrast against the floor, whether poses explain themselves, whether anything pops or detaches. Iterate until you would be proud of a screenshot. Always use your own `tag`. The machine has 4 cores shared with others: never run more than one film at a time, keep w=960 h=540 or smaller except for finals.

    node tools/run.mjs tools/boss.ts <bossId> <d> 8 [patches]      # headless boss fights at four skill levels
    node tools/run.mjs tools/duel.ts <enemyId> [count] [d]          # headless: how the bots fare against one kind of creature
    node tools/run.mjs tools/patches.ts <patchId,...|all>            # measures patches against a baseline
    node_modules/.bin/tsc --noEmit                                   # must be clean for your files

## Patches

`PatchDef` in `src/run/types.ts`; examples in `src/content/patches/cotton.ts`. A patch is one sentence you can act on, plus a short *matched* clause (active when it touches the same cloth). `make({ matched, lv, mem, night })` returns `Hooks` (`src/sim/hooks.ts`). `lv` is 2 once reinforced: scale your numbers. `mem` survives between rooms: use it for patches that grow. Scoring happens in
`tally(w, t)`: add to `t.chips` (flat worth), `t.mult` (additive multiplier) or multiply `t.final` (rare, powerful). `tally` also runs every tick for the live preview, so it must have **no side effects**; count things in `knot`, `kill`, `mend`, `pierce` and read them back. Read the thread being counted from `t.thread` (it may be the shadow of an old one), the figure from `t.shape`, the set from `t.set`, and what it holds from `t.beads`, `t.kinds`, `t.ringed`. Emit `w.emit({ e: 'patch', id, x, y })` when a patch visibly fires so its square can flash.
If what it adds has to wait until everybody else has added theirs, say so with `turn`: 1 what one thing is worth by itself (Hammer Loop), 2 what a pull is worth at the very least (the Overlocker), 3 what was kept from before (Back Pocket). A floor laid first is not a floor: everything added after it is multiplied by the lift.

Whatever doubles when the patch is reinforced is written in braces, in `text` and in `matched`: `{+0.2}`, `{3 paces}`, or with the doubled form spelt out, `{a third|two thirds}`. `say()` in `src/run/say.ts` shows the right one, the new numbers in bold. If nothing doubles, say what reinforcing adds.
A patch that grows during the night has a `sofar(mem, c)`: a few words for its card, made with `grown()`, so that nobody has to keep count.

Prefer patches that change what the player *does* (where to finish, what to draw, when to pull, what to risk) over bigger numbers. Power budget, early game: a plain patch is worth about +15-25% average tally or an equivalent comfort; matched about +35-50%; fine patches half as much again with a catch or a condition; heirlooms change a rule. `tools/patches.ts` re-scores a corpus of real pulls with and without your patch ("same hands": precise) and also replays a few rooms ("played": noisy, watch for crashes and hits).

## Quiet places

Tea, the stall and the keepsakes: `src/app/scenes/place.ts` is the base (what is in view beside the card, coming in, answering whatever is pointed at, and what is to be seen of each choice), and `tea.ts`, `stall.ts` and `keepsake.ts` are the three. Their art is in `src/art/places`. What a choice is worth is decided in `src/app/night.ts`, never here.

## Biomes and bosses

**Layouts** (`src/content/layouts.ts`, and each biome's own) are drawn as rows of letters and mirrored at random. On glass that is held upright, one that is wider than five squares and wider than it is high is laid out *standing up* (`RoomSource.tall`, in `makeRoom`): so nothing in `furnish` may take for granted which way is long. The washing is the exception, since it has to hang.

**Leaning on another word.** `BossDef.leans`: the same sentence, letter for letter, with the weight on another word, is another way of fighting it, from the second meeting on. Which one it is tonight is in `w.n['lean']` (0 is plain and must stay exactly as it was; 1 is `leans[0]`), decided in `src/content/leans.ts`.
Each asks one new question about the thread that follows from the stressed word, in every act of the fight, and can be seen to stand differently from its first second. `LEAN=1 node tools/run.mjs tools/boss.ts <id>` measures one, `tools/film.mjs ... lean=1` films it.

`BiomeDef`, `BossDef`, `RuleDef` in `src/content/biomes/types.ts`; registries in `src/content/index.ts` and `src/art/creatures/index.ts` (the integrator edits those two files unless you are told otherwise).
A `FloorPalette` (`src/art/floors.ts`) gives four or five calm ground cloths, three or four accents, binding, quilting thread and a `scatter` embroidery function. Look at it with `mended=1` and with `mended=0`.
Furniture is `PropDef` + `PropArt`, placed by `furnish(w, spec, rng)` on `spec.furniture` spots. Good furniture is something you can *use*: an anchor, a missile, cover, a hazard you can turn round.
