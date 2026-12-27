# Composing for Whipstitch

Read `themes.py` completely, then `lib.py` (the desk), `perc.py` (the haberdashery kit), then `cue_garden.py` and `cue_title.py` (the standard to meet or beat).
Nobody here can hear, so be a *composer*: rely on harmony, voice-leading, register, orchestration, form and numbers.

**Sound:** a small theatre-pit band that also does weddings. Harp, music box, celesta, solo violin/fiddle, viola, cello, clarinet, bassoon, oboe, flute, bandoneon/accordion, mandolin, pizzicato and arco string sections,
piano, muted trumpet, tuba, horns when it matters. Percussion is `perc.py` only (scissors for hats, `mach` sewing machine for ride, `thump` cloth for kick, `pat` for backbeat, thimbles, button tins, spools) plus timpani/castanets/orchestral bass drum for
bosses. No drum kit, no synths, no guitars with amps.

**Harmony:** functional, chromatic mediants welcome, modal mixture, real bass lines, suspensions that resolve. Lament bass (D C Bb A and its relatives) should be findable somewhere in nearly every cue. Everything lives around D (minor or major), F, G minor, A; bosses may
travel. Write real counterpoint: when the melody holds, something else moves. When everything moves, something is wrong.

**Melody:** build from the Stitch (`themes.py`). A listener should be able to hum every fight tune after two rooms. Leave rests. Phrase in 4s and break it once.

**Form:** 40-75 seconds, 32-64 bars, at least two contrasting sections, no copy-pasted bars longer than 8 without a change of orchestration or counter-line.

**Files:** `cue_<name>.py` with `build()` returning a `Cue` named `<name>`; module constants `KEY`, `METER` (beats per bar in quarters), `CHORD_MAP = [[beat, [pitch classes], bass_pc], ...]` covering the whole loop (the game plays its hits in the current chord).
Fight and boss cues have exactly three stems: `base` (always heard, works alone after the fight), `tune` (added in a fight), `drive` (added when it is hot). Quiet cues have one stem, `main`, or two, `main` and `lift`.

**Mixing by numbers:** instruments are calibrated so `gain=0` is equally loud for all. Lead 0 to +1.5; second voice -4 to -6; chords -6 to -10; pads -12 to -16; bass -1 to -4; percussion tracks gain -3 to +2. Pan the pit: violins left, celli/bass right of centre, winds inside, harp far left. Keep
80-200 Hz to one instrument at a time. Each stem alone between -20 and -26 LUFS and within 3 dB of the others.

**Checks:** `python3 check.py cue_<name>` must pass; aim for semitone rubs under 15% of beats and explain any cluster you mean. Read the printed balance: if the melody is not the loudest line of its stem, fix it. Look at density per bar: it should breathe. Then reread your own cue as a sceptical conductor and revise it
at least twice.

Do not edit `lib.py`, `perc.py`, `themes.py`, `check.py`, `render_all.py` or other people's cues. Do not run `render_all.py` for cues that are not yours.

---

# The score, as one piece (music director's notes)

Seven composers wrote this without hearing each other; it is meant to sound like one person with a long memory. If you change a cue, keep these promises.

**Who is who.** The *cello* (and nobody better) is Nell. The *flute* is a small brown bird with four notes, `LINNET`, once per cue, until the ending gives it the other half of the song; do not use it for anything else (the
harbour's sailors have a tin whistle). The *music box* is whatever is left of the song when nobody is singing it. The *Machine* (running Stitches, `mach`) is the sewing itself.

**The long lines.**
* `cue_title` closes with the very page `cue_ending` opens with: the box runs down on the C sharp, a bar of nothing, the bird. The title then starts again from the top. The ending goes on. Same notes, same tempi: change one, change both.
* Verse and bridge of the lullaby have the same harmony. In `cue_garden` they have been sounding together since the first fight (the child skips the verse, the window hums the bridge). `cue_ending` is where somebody notices.
* `cue_harbour`: the low note stays and the leaps open. `cue_smother`: the low note stays and the leaps close. `cue_kitchen` cannot get its two words out; `cue_shears` says them. `cue_strings` helps itself to the star's number from `cue_theatre`.
* `cue_last` stops on the note before the C sharp; `sting_word` has the C sharp; `cue_dawn` comes in on the upbeat of the same phrase, three octaves up.
* `LULLABY_END` is in `cue_ending`, where it is found, and in `cue_epilogue`, where it is simply how the song goes; and nowhere else.

**Loudness.** Fights are rendered to -17.5 (all stems, `lib.lufs`), the last boss to -17. Quiet rooms (box, map, tea, trial, keepsake, dawn) about -22, the last square -24, the title -19, the ending and the credits about -18. `LUFS` in the cue file sets it.
The three stems of a fight lie within about a decibel and a half of each other, base lowest.

**Tuning.** The sampled soloists are up to a fifth of a semitone out, differently on every few keys. `lib.intonate` turns the string back before every note of a single line (cello, violin, fiddle, viola, flute, oboe, bassoon, whistle). It is automatic. Pianos, harps and sections
are close enough. Two notes a semitone or a tone apart below E3 must never ring together: let the first one go.

**Touch.** Nor is any of them even from key to key: the plucked bass is 6 dB louder from F2 to A flat, the violas honk on B3 and C4, the bassoon mumbles from D4 to E4, the bandoneon from C#4 to A4. `lib.even_touch(c)` as the last thing in
`build()` puts the plucked ones right and leaves each player exactly as loud as before; `lib.uneven_breath` says how much a blown one needs. (box, tea, trial, title, ending and credits have their own tables. Do not do it twice.)

**The calm.** Between fights only `base` is heard, for longer than anybody composing a fight remembers. Somebody in it must always be singing something: the window in the garden, the cello in the harbour (the chase, four times as slow), the bandoneon in the theatre, the mutter in the kitchen.
And it has to come out of a laptop: listen to it with everything below 250 Hz taken away.

**The last note.** Nobody but the ending (and the epilogue, which is the same people a week later) gets to finish the lullaby on its own last note. The star in the theatre does a higher one instead.

**Where a file starts.** The game drops the needle a quarter of a second in. Cues that are met in silence or in the dark (title, box, map, dawn) therefore start a little before bar 1, on the upbeat; their chord maps are turned with them (`TURN`).
`CHORD_MAP` counts from the start of the file; the game counts from where the needle comes down. `render_all.py` moves the maps up by that quarter of a second when it writes `music.json` (so `audio.ts` must not). `render_all.py --maps` rewrites the maps and renders nothing.

**Doors.** A room lasts twenty seconds and a cue seventy, and the Stitch begins on an upbeat; so whoever always comes in on bar 1 misses the first word of the tune and the whole of the second verse.
`UPBEAT` in a cue file is how many seconds before bar 1 the first room comes in (in time for "be-cause", "Af-ter", "a-gain"). `DOORS` lists the bars where the next rooms could come in, one after another and round again: put
them at the top of a section, where a tune begins. `render_all.py` writes both into `music.json` as `doors`, seconds on the game's clock. Bosses have only the upbeat. (It is `start` in audio.ts that has to use them; until it does,
everything starts a quarter of a second into bar 1.)

**Over the effects.** Measured with pink noise at -20 LUFS on top (about what a busy fight adds), the tune of a fight stands 2 to 8 dB above everything else in its best three bands. Two exceptions: the first eight bars of the
last boss are meant to be faint, and the voice in the smother is a hum, with nothing up high to be heard by. It is already 2.4 dB louder than its section mates would like; it reaches 2 dB. Do not turn it down.

**Afterwards.** `python3 render_all.py cue_x`, then `python3 verify.py` (every file there, long enough, loops joined, chord maps in order, R128 loudness).
