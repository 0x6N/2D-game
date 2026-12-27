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
