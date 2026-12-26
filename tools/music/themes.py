"""
THE THEMES OF WHIPSTITCH
========================
Everything in the score grows from these. Read this before writing a cue.

1. THE STITCH (the leitmotif)
   low note - leap up a sixth - step down.   A4 | F5. E5
   It is a needle going in and out of cloth. Sequenced downward it becomes a compound melody: two
   voices descending in parallel sixths over the LAMENT BASS (D C Bb A), the oldest sign of mourning
   in Western music. So the lullaby is a lament that does not know it yet.

2. NELL'S LULLABY = THE STITCH, sequenced, in 3/4. AABA, D minor, with a bridge in F major.
   Rule of the whole score: NELL NEVER SINGS THE END OF IT. Every statement before the true ending
   stops on the dominant or dissolves; the last two bars (LULLABY_END) are withheld. Only the final
   scene plays them.

3. THE MACHINE = THE STITCH in running 6/8 quavers: [A4 F5 E5][G4 E5 D5][F4 D5 C5][E4 C#5 E5].
   The lullaby, sped up, is a sewing machine. This is the engine of every combat cue.

4. THE MOTH = chromatic flutter: a semitone trill that sinks by minor thirds (E-F-E | C#-D-C# |
   Bb-B-Bb | G-Ab-G). Diminished, weightless, never on the beat. Bosses of forgetting use it.

5. THE LINNET = the absent daughter. A small bird call: up a fourth, then a falling third with a grace
   note: D6 G6 (A6) E6. High flute/celesta/whistle. It appears where it has no business being, always
   once, always unexplained. In the true ending it turns out to be the pickup to LULLABY_END.
"""

# (pitch, beats) lists in 3/4 at the lullaby's natural pace. Pickup note comes first.
LULLABY_A1 = "A4:1 F5:1.5 E5:0.5 G4:1 E5:1.5 D5:0.5 F4:1 D5:1.5 C5:0.5 E4:1 C#5:2"          # 12 beats from the pickup
LULLABY_A2 = "A4:1 A5:1.5 G5:0.5 F5:1 F5:1.5 E5:0.5 D5:1 E5:1.5 D5:0.5 C#5:1 D5:2"
LULLABY_A2_OPEN = "A4:1 A5:1.5 G5:0.5 F5:1 F5:1.5 E5:0.5 D5:1 E5:1.5 D5:0.5 B4:1 C#5:2"      # the forgetful version
LULLABY_B = "C5:1 F5:1 A5:1 G5:2 E5:1 F5:1.5 G5:0.5 A5:1 E5:3 D5:1 F5:1 Bb5:1 A5:2 F5:1 G5:1.5 F5:0.5 E5:1 E5:2"  # 23 beats, no pickup; A4 pickup follows
LULLABY_END = "D6:0.5 G6:0.5 E6:1 F5:1.5 E5:0.5 D5:1 E5:1 C#5:2 D5:3"                        # TRUE ENDING ONLY

# Harmony, one chord per bar.
CH_A1 = ["Dm", "C", "Bb", "A7"]
CH_A2 = ["Dm/F", "Gm7", "A7", "Dm"]
CH_B = ["F", "C/E", "Dm", "Am/C", "Bb", "F/A", "Gm7", "A7"]

MACHINE = ["A4", "F5", "E5", "G4", "E5", "D5", "F4", "D5", "C5", "E4", "C#5", "E5"]
MACHINE_REL = [0, 8, 7, -2, 7, 5, -4, 5, 3, -5, 4, 7]  # semitones from the low A, for transposing
MOTH = ["E5", "F5", "E5", "C#5", "D5", "C#5", "Bb4", "B4", "Bb4", "G4", "Ab4", "G4"]
LINNET = "D6:0.5 G6:0.5 A6:0.12 E6:1.4"

CHORDS = {
    # name: (bass, [chord tones low->high in a singable mid register])
    "Dm": ("D2", ["A3", "D4", "F4"]), "Dm/F": ("F2", ["A3", "D4", "F4"]), "Dm/A": ("A2", ["A3", "D4", "F4"]), "Dm9": ("D2", ["A3", "E4", "F4"]),
    "C": ("C3", ["G3", "C4", "E4"]), "C/E": ("E2", ["G3", "C4", "E4"]), "C7": ("C3", ["G3", "Bb3", "E4"]),
    "Bb": ("Bb2", ["F3", "Bb3", "D4"]), "Bbmaj7": ("Bb2", ["F3", "A3", "D4"]), "Bb/D": ("D3", ["F3", "Bb3", "D4"]),
    "A7": ("A2", ["G3", "C#4", "E4"]), "A": ("A2", ["A3", "C#4", "E4"]), "Asus": ("A2", ["A3", "D4", "E4"]), "A7/C#": ("C#3", ["G3", "A3", "E4"]),
    "Gm": ("G2", ["G3", "Bb3", "D4"]), "Gm7": ("G2", ["F3", "Bb3", "D4"]), "Gm/Bb": ("Bb2", ["G3", "Bb3", "D4"]), "Gm6": ("G2", ["G3", "Bb3", "E4"]),
    "F": ("F2", ["A3", "C4", "F4"]), "F/A": ("A2", ["A3", "C4", "F4"]), "F/C": ("C3", ["A3", "C4", "F4"]), "Fmaj7": ("F2", ["A3", "C4", "E4"]),
    "Am": ("A2", ["A3", "C4", "E4"]), "Am/C": ("C3", ["A3", "C4", "E4"]), "Am7": ("A2", ["G3", "C4", "E4"]),
    "Em7b5": ("E2", ["G3", "Bb3", "D4"]), "E7": ("E2", ["G#3", "B3", "D4"]), "Edim7": ("E2", ["G3", "Bb3", "C#4"]),
    "D": ("D2", ["A3", "D4", "F#4"]), "D7": ("D2", ["A3", "C4", "F#4"]), "D/F#": ("F#2", ["A3", "D4", "F#4"]), "G": ("G2", ["G3", "B3", "D4"]), "G7": ("G2", ["F3", "B3", "D4"]),
    "Eb": ("Eb2", ["G3", "Bb3", "Eb4"]), "Ebmaj7": ("Eb2", ["G3", "Bb3", "D4"]), "Cm": ("C3", ["G3", "C4", "Eb4"]), "Cm7": ("C3", ["G3", "Bb3", "Eb4"]), "Ab": ("Ab2", ["Ab3", "C4", "Eb4"]),
    "Bm7b5": ("B2", ["F3", "A3", "D4"]), "B7": ("B2", ["F#3", "A3", "D#4"]), "Em": ("E2", ["G3", "B3", "E4"]), "Bdim7": ("B2", ["F3", "Ab3", "D4"]), "C#dim7": ("C#3", ["G3", "Bb3", "E4"]),
}


def transpose(seq, semis):
    from lib import n
    names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
    out = []
    for q in seq.split():
        p, d = q.split(':')
        if p == 'r':
            out.append(q)
            continue
        m = n(p) + semis
        out.append(f"{names[m % 12]}{m // 12 - 1}:{d}")
    return ' '.join(out)
