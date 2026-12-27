"""The Garden (fight music). A small girl with a skipping rope, and somebody humming at the kitchen window.

6/8, D major, two hops to the bar. The lament bass is in a major key (D C# B A) and nobody has noticed.

THE TUNE is the lullaby's own first line, skipped: A | F# E D, G | E D C#, F# | D C# B, E | C# ... Its hook, low note and leap, is her first word:
a-GAIN. (Her second word was also 'again'.)

THE HUMMING, in the cello, in three against her two, is the lullaby's other half, the bridge, letter for letter: A F# A | G E | F# G A | E ...
They have the same harmony, so the two of them have been singing a duet since the first square of the first night. Nobody will point this out
until the very end (cue_ending). In the calm, with only the base sounding, it is what is left when the child has gone in: a tune at a window.

FORM, 64 bars
   1-16   Skipping. Clarinet, then a recorder, learnt at school and played with conviction. Window: cello.
  17-32   Out of breath: the fiddle has a long tune, and now it is the plucked strings that skip. Window: viola. It climbs, goes in at G minor by mistake,
          comes out at B flat, and stops to listen. A small brown bird.
  33-44   A cloud. The window sings the real words, in the real key, at the real speed; the recorder says each line back too quickly. Then
          the question, a-gain? (A up to F), and the answer (A up to F sharp), and that is the sun.
  45-60   Skipping as a round, two bars apart. Then the humming comes out of the window and is everybody's tune, and the skipping goes on on top of it.
  61-64   The last line has a last note, and she trips on the rope. HOME SWEET HO. A-gain?

Stems: base (always), tune (in a fight), drive (when it heats up)."""
from lib import *
from themes import *
from perc import grid
from cue_theatre import arch, bar, bite, express, rise, sing, slide, tidy

BPM = 156  # quarter notes; a 6/8 bar is 3 quarters
BARS = 64
KEY = 'D'
METER = 3
UPBEAT = 0.9  # seconds before bar 1 where the first room comes in: 'a-gain?' says the recorder, and a-GAIN
DOORS = [1, 17, 33, 45]  # bars where a new room may come in, one after another (see render_all.doors)

# name: (chord tones, bass first; the harp's ladder; the plucked chord; two Stitches for the Machine: low, up a sixth, a step down)
V = {
    'D': ('D F# A', 'D4 F#4 A4 D5', 'A3 D4 F#4', 'A4 F#5 E5 F#4 D5 C#5'), 'A7/C#': ('C# E G A', 'C#4 G4 A4 E5', 'A3 E4 G4', 'G4 E5 D5 E4 C#5 B4'), 'Bm7': ('B D F# A', 'D4 F#4 B4 D5', 'B3 D4 F#4', 'F#4 D5 C#5 D4 B4 A4'),
    'A': ('A C# E', 'C#4 E4 A4 C#5', 'A3 C#4 E4', 'E4 C#5 B4 C#5 A5 G#5'), 'G': ('G B D', 'D4 G4 B4 D5', 'B3 D4 G4', 'B4 G5 F#5 D4 B4 A4'), 'D/F#': ('F# A D', 'D4 F#4 A4 D5', 'A3 D4 F#4', 'F#4 D5 C#5 A4 F#5 E5'),
    'Em7': ('E G B D', 'D4 G4 B4 E5', 'B3 D4 G4', 'G4 E5 D5 B4 G5 F#5'), 'A7': ('A C# E G', 'C#4 G4 A4 E5', 'G3 C#4 E4', 'G4 E5 D5 E4 C#5 B4'), 'F#7/C#': ('C# E F# A#', 'C#4 E4 A#4 C#5', 'A#3 E4 F#4', 'A#4 F#5 E5 E4 C#5 B4'),
    'F#m': ('F# A C#', 'C#4 F#4 A4 C#5', 'A3 C#4 F#4', 'A4 F#5 E5 C#5 A5 G#5'), 'E7/G#': ('G# B D E', 'D4 G#4 B4 E5', 'B3 D4 E4', 'G#4 E5 D5 B4 G#5 F#5'), 'G/B': ('B D G', 'D4 G4 B4 D5', 'G3 D4 G4', 'D4 B4 A4 B4 G5 F#5'),
    'Gm/Bb': ('Bb D G', 'D4 G4 Bb4 D5', 'G3 D4 G4', 'D4 Bb4 A4 Bb4 G5 F5'), 'D/A': ('A D F#', 'D4 F#4 A4 D5', 'A3 D4 F#4', 'F#4 D5 C#5 A4 F#5 E5'), 'Bb': ('Bb D F', 'D4 F4 Bb4 D5', 'Bb3 D4 F4', 'F4 D5 C5 D5 Bb5 A5'),
    'C7': ('C E G Bb', 'C4 G4 Bb4 E5', 'G3 C4 E4', 'G4 E5 D5 E4 C5 Bb4'), 'A7s': ('A D E G', 'D4 E4 A4 D5', 'G3 D4 E4', 'G4 E5 D5 A4 D5 C#5'),
    'Dm': ('D F A', 'A3 D4 F4 A4', 'A3 D4 F4', 'A4 F5 E5 F4 D5 C5'), 'C': ('C E G', 'G3 C4 E4 G4', 'G3 C4 E4', 'G4 E5 D5 E4 C5 B4'), 'G7/B': ('B D F G', 'G3 D4 F4 G4', 'G3 D4 F4', 'F4 D5 C5 D4 B4 A4'),
    'Bb-': ('Bb D F', 'F3 Bb3 D4 F4', 'F3 Bb3 D4', 'F4 D5 C5 D4 Bb4 A4'), 'C7/Bb': ('Bb C E G', 'G3 C4 E4 G4', 'G3 C4 E4', 'E4 C5 Bb4 G4 E5 D5'), 'Dm/A': ('A D F', 'A3 D4 F4 A4', 'A3 D4 F4', 'A4 F5 E5 F4 D5 C5'),
}
SKIP = 'D A7/C# Bm7 A G D/F# Em7 A7 '
FORM = (SKIP + 'D F#7/C# Bm7 A G D/F# Em7 A7 ' + 'Bm7 F#m G D/F# Em7 E7/G# A A7 G/B Gm/Bb D/A Bm7 Bb C7 A7s A7 '
        + 'Dm A7/C# C G7/B Bb- C7/Bb A7 A7 Dm/A A7 D/A A7 ' + SKIP + SKIP + 'G D/F# Em7+A7 A7').split()
CHORD_MAP = [[i * 3 + 1.5 * k, sorted(n(p + '4') % 12 for p in V[q][0].split()), n(V[q][0].split()[0] + '4') % 12] for i, b in enumerate(FORM) for k, q in enumerate(b.split('+'))]

# ---------------------------------------------------------------- what they sing
AGAIN1 = ('F#5:1! E5:0.5 D5:1 G4:0.5 | E5:1! D5:0.5 C#5:1 F#4:0.5 | D5:1! C#5:0.5 B4:1 E4:0.5 | C#5:1! E5:0.5 C#5:1 A4:0.5 | '
          'D5:0.5! B4:0.5 G4:0.5 B4:0.5. D5:0.5. G5:0.5. | F#5:1! D5:0.5 A4:0.5. D5:0.5. F#5:0.5. | E5:1.5! D5:0.5 C#5:0.5 B4:0.5 | A4:1.5 r:1.5')
AGAIN2 = ('F#5:1! E5:0.5 D5:0.5 E5:0.5 G4:0.5 | E5:1! D5:0.5 C#5:0.5 D5:0.5 F#4:0.5 | D5:1! C#5:0.5 B4:0.5 C#5:0.5 E4:0.5 | C#5:0.5! D5:0.5 E5:0.5 F#5:0.5 G#5:0.5 A5:0.5 | '
          'B5:0.5! A5:0.5 G5:0.5 D5:0.5. G5:0.5. B5:0.5. | A5:1! F#5:0.5 D5:0.5. F#5:0.5. A5:0.5. | G5:0.5! F#5:0.5 E5:0.5 F#5:0.5 E5:0.5 D5:0.5 | C#5:1! E5:0.5 A4:1.5')
HUM = 'A3:1 F#4:1 A4:1 | G4:2 E4:1 | F#4:1.5 G4:0.5 A4:1 | E4:3 | D4:1 G4:1 B4:1 | A4:2 F#4:1 | G4:1.5 F#4:0.5 E4:1 | E4:2 r:1'
HUM_LOW = 'F#3:1 D4:1 F#4:1 | E4:2 C#4:1 | D4:1.5 E4:0.5 F#4:1 | C#4:3 | B3:1 D4:1 G4:1 | F#4:2 D4:1 | E4:1.5 D4:0.5 C#4:1 | C#4:2 r:1'      # the same, a third lower: two people humming
HUM2 = 'A4:2 D4:1 | C#4:2 A#3:1 | B3:1 D4:1 F#4:1 | E4:2 C#4:1 | D4:1 G4:1 B4:1 | A4:2 F#4:1 | B4:1.5 A4:0.5 G4:1 | E4:1.5 C#4:1.5'
LONG1 = 'D5:1.5 F#5:1.5 | E5:1 D5:0.5 C#5:1.5 | B4:1.5 D5:1.5 | G5:1 F#5:0.5 A5:1.5 | G5:1 F#5:0.5 E5:1.5 | G#5:1 F#5:0.5 E5:1.5 | A5:1.5 E5:1 F#5:0.5 | G5:1.5 E5:1.5'
LONG2 = 'B5:1.5! A5:1 G5:0.5 | Bb5:1.5! A5:1 G5:0.5 | A5:1.5 F#5:1.5 | D5:1.5 B4:1.5 | D5:1 F5:0.5 Bb5:1.5! | C6:1! Bb5:0.5 G5:1.5 | A5:3 | A5:0.5 r:2.5'
WINDOW = ('F#4:1.5 D4:1.5 | F#4:1.5 A4:1 F#4:0.5 | G4:2 F#4:0.5 E4:0.5 | D4:1.5 F#4:1 A4:0.5 | B4:2 A4:0.5 G4:0.5 | E4:1.5 G#4:1 B4:0.5 | C#5:2 B4:0.5 A4:0.5 | A4:1.5 C#5:1.5 | '
          'D5:2 B4:1 | D5:2 Bb4:1 | A4:1.5 D5:1.5 | F#4:3 | F4:1.5 D4:1.5 | E4:1.5 G4:1.5 | G4:1.5 E4:1.5 | C#4:1 r:2')
CLOUD = 'F4:3 | E4:1 G3:2 | E4:3 | D4:1 F3:2 | D4:3 | C4:1 E3:2 | C#4:3 | C#4:2 r:1'                                            # Nell's Lullaby, a bar to two bars
HOP = {  # what the plucked strings do while the fiddle sings: low, UP, a step down, and down
    17: 'F#4 D5 C#5 B4 F#4', 18: 'C#4 A4 G#4 F#4 C#4', 19: 'D4 B4 A4 G4 D4', 20: 'F#4 D5 C#5 A4 F#4', 21: 'G4 E5 D5 B4 G4', 22: 'G#4 E5 D5 B4 G#4', 23: 'E4 C#5 B4 A4 E4', 24: 'G4 E5 D5 C#5 A4',
    25: 'D4 B4 A4 G4 D4', 26: 'D4 Bb4 A4 G4 D4', 27: 'F#4 D5 C#5 A4 F#4', 28: 'D4 B4 A4 F#4 D4', 29: 'F4 D5 C5 Bb4 F4', 30: 'G4 E5 D5 C5 G4'}
# six quavers to the bar; it walks to the next chord when it feels like it
FEET = {1: 'D3 . . A2 . .', 2: 'C#3 . . A2 . .', 3: 'B2 . . F#2 . .', 4: 'A2 . . E2 . A2', 5: 'G2 . . D3 . .', 6: 'F#2 . . A2 . F#2', 7: 'E2 . . B2 . G2', 8: 'A2 . . B2 . C#3',
        9: 'D3 . . A2 . D3', 10: 'C#3 . . F#2 . .', 11: 'B2 . . D3 . B2', 12: 'A2 . . C#3 . A2', 13: 'G2 . . B2 . G2', 14: 'F#2 . . D3 . F#2', 15: 'E2 . . G2 . E2', 16: 'A2 . E2 A2 . A2',
        17: 'B2 . . F#2 . .', 18: 'F#2 . . C#3 . .', 19: 'G2 . . D3 . .', 20: 'F#2 . . A2 . F#2', 21: 'E2 . . B2 . .', 22: 'G#2 . . E2 . .', 23: 'A2 . . E2 . .', 24: 'A2 . . E2 . A2',
        25: 'B2 . . G2 . B2', 26: 'Bb2 . . G2 . Bb2', 27: 'A2 . . D3 . A2', 28: 'B2 . . F#2 . .', 29: 'Bb2 . . F2 . Bb2', 30: 'C3 . . G2 . .', 31: 'A2 . . E2 . .', 32: 'A2 . . . . .',
        33: 'D3 . . . . .', 34: 'C#3 . . . . .', 35: 'C3 . . . . .', 36: 'B2 . . . . .', 37: 'Bb2 . . . . .', 38: 'Bb2 . . . . .', 39: 'A2 . . . . .', 40: 'E2 . . . . .', 41: 'A2 . . . . .', 43: 'A2 . . . . .', 44: 'A2 . . B2 . C#3',
        45: 'D3 . A2 D3 . A2', 46: 'C#3 . A2 C#3 . A2', 47: 'B2 . F#2 B2 . F#2', 48: 'A2 . E2 A2 . F#2', 49: 'G2 . D3 G2 . B2', 50: 'F#2 . A2 D3 . F#2', 51: 'E2 . B2 G2 . E2', 52: 'A2 . A2 B2 . C#3',
        53: 'D3 . F#2 A2 . D3', 54: 'C#3 . E2 A2 . C#3', 55: 'B2 . D3 F#2 . B2', 56: 'A2 . C#3 E2 . A2', 57: 'G2 . B2 D3 . G2', 58: 'F#2 . A2 D3 . F#2', 59: 'E2 . G2 B2 . E2', 60: 'A2 . E2 A2 . F#2',
        61: 'G2 . . D3 . G2', 62: 'F#2 . . A2 . F#2', 63: 'E2 . . A2 . .'}


# No sampled player is even from note to note. What a good one would add to hide it: dB on long notes / on short ones, each figure holding until the next.
EVEN = dict(recorder='A4:3/2 C#5:6/2 Eb5:3/1 F5:1/1 Ab5:-2/0 Bb5:0/-3 C6:-3/-1 Eb6:-4/-2', cello='A3:1/2 C#4:-2/-3 F4:0/-3 G4:0/-4 Bb4:3/1', fiddle='A4:1/-1 C5:0/3 Eb5:-1/0 A5:0/-2 C6:0/1')


def hide(tr):
    """(before `express`, which turns velocity into breath at 40 dB for ten times the number)"""
    tab = [(n(q.split(':')[0]), *map(float, q.split(':')[1].split('/'))) for q in EVEN[tr.inst].split()]
    fix = lambda p, sec: next((np.interp(sec, [0.25, 0.6], [short, long]) for low, long, short in reversed(tab) if p >= low), 0.0)
    tr.notes = [(t, d, p, v * 10 ** (fix(p, d * 60 / BPM) / 40)) for t, d, p, v in tr.notes]
    return tr


def dyn(b):
    """How brightly the sun is shining, bar by bar."""
    return float(np.interp(b, [1, 8, 9, 16, 17, 24, 29, 31, 32, 33, 40, 42, 43, 44.9, 45, 52, 53, 60, 61, 64], [0.92, 0.96, 0.98, 1.03, 0.88, 0.96, 1.08, 0.94, 0.82, 0.74, 0.78, 0.78, 0.86, 1.04, 1.0, 1.04, 1.08, 1.12, 1.12, 1.12]))


def calm(b):
    """The same sun from indoors."""
    return 1 + 0.55 * (dyn(b) - 1)


def build():
    c = Cue('garden', BPM, BARS * METER, space='room', seed=2)
    assert len(FORM) == BARS
    chord = lambda b: FORM[b - 1].split('+')[0]
    bars = lambda a, z: range(a, z + 1)

    # ================================================================ base: the window
    vc = c.track('base', 'cello', gain=-4.0, pan=0.22, send=0.34, human=0.012, delay=-0.06, lo=90)
    va = c.track('base', 'viola', gain=-3.2, pan=-0.08, send=0.34, human=0.012, delay=-0.07, lo=130)
    bs = c.track('base', 'bpizz', gain=-1.6, pan=0.10, send=0.18)
    hp = c.track('base', 'harp', gain=-5.0, pan=-0.5, send=0.36, human=0.010, lo=120)
    pz = c.track('base', 'vapizz', gain=-6.0, pan=0.34, send=0.26, lo=140)
    hop = c.track('base', 'vpizz', gain=-4.2, pan=-0.3, send=0.28, human=0.008, lo=170)
    pad = c.track('base', 'vaslow', gain=-14, pan=0.1, send=0.5, lo=170, width=1.2)
    bite(vc, 2500, -2400)
    bite(va, 2500, -2400)
    # the humming. Three in a bar, whatever the feet are doing
    sing(vc, 1, HUM, 76, legato=1.0, shape=arch(0.94, 1.08, 0.55), bars=8)
    sing(vc, 9, HUM2, 79, legato=1.0, shape=arch(0.94, 1.08, 0.6), bars=8)
    sing(va, 17, WINDOW, 80, legato=1.0, shape=arch(0.92, 1.12, 0.6), bars=16)
    vc.note(bar(32) + 1, 1.98, 'A3', 66)
    sing(vc, 33, CLOUD, 82, legato=1.0, shape=arch(0.95, 1.08, 0.3), bars=8)
    sing(vc, 41, 'r:0.5 A3:0.5 F4:2 | r:3 | r:0.5 A3:0.5 F#4:2! | G4:1 E4:1 C#4:1', 78, legato=0.98, shape=rise(0.88, 1.14), bars=4)          # a-gain? A-GAIN
    sing(vc, 45, HUM, 86, legato=1.0, shape=arch(0.96, 1.08, 0.55), bars=8)
    sing(va, 45, HUM_LOW, 74, legato=1.0, shape=arch(0.96, 1.08, 0.55), bars=8)
    sing(va, 53, HUM.replace('E4:2 r:1', 'E4:3'), 88, legato=1.0, shape=arch(0.98, 1.08, 0.6), bars=8)
    sing(vc, 53, 'F#3:2 D3:1 | E3:2 A3:1 | D3:1.5 E3:0.5 F#3:1 | A3:2 C#4:1 | B3:2 D4:1 | A3:2 D4:1 | B3:1.5 A3:0.5 G3:1 | A3:3', 78, legato=1.0, bars=8)
    for tr, v in ((va, 90), (vc, 84)):
        sing(tr, 61, 'D4:1 G4:1 B4:1 | A4:2 F#4:1 | G4:0.5! F#4:0.5 E4:0.5 D4:0.5! C#4:0.5!. r:0.5' if tr is va else 'B3:1 D4:1 G4:1 | F#4:2 D4:1 | B3:1.5 E3:0.5! A3:0.5!. r:0.5', v, legato=0.98, bars=3)
    for b, f in ((33, 'A3'), (43, 'A3')):
        slide(vc, bar(b) + (1 if b == 43 else 0), f, 110)
    express(hide(vc), front=1.2, swell=2.0, taper=2.0)
    express(va, front=1.2, swell=2.0, taper=2.0)
    # the feet
    for b, w in FEET.items():
        q = w.split()
        for k, p in enumerate(q):
            if p != '.':
                gap = next((j for j in range(k + 1, 6) if q[j] != '.'), 6) - k
                bs.note(bar(b) + k * 0.5, 2.4 if 33 <= b <= 43 else min(0.95, gap * 0.45), p, (86 if k == 0 else 70 if k == 3 else 62) * calm(b))
    # the harp: the light through the beans. It damps whatever the next chord has no use for
    def ring(b, t, p, most):
        while b < 64 and bar(b + 1) < t + most and n(p) % 12 in {n(x + '4') % 12 for x in V[chord(b + 1)][0].split()}:
            b += 1
        return min(most, bar(b + 1) - t - 0.02)
    for b in range(1, 64):
        lad, t, v = V[chord(b)][1].split(), bar(b), 60 * calm(b)
        if b <= 8:
            steps = [(1, 1), (2, 2), (4, 3), (5, 2)] if b % 4 else [(1, 1), (2, 2), (3, 3)]
        elif b <= 16 or 45 <= b <= 60:
            steps = [(0, 0), (1, 1), (2, 2), (3, 3), (4, 2), (5, 1)] if b % 2 else [(0, 1), (1, 2), (2, 3), (3, 2), (4, 1), (5, 2)]
        elif b in (17, 19, 21, 23, 25, 27, 29, 31):
            steps = [(j * 0.16, j) for j in range(4)]
        elif 33 <= b <= 40:  # in the shade it goes at the pace of the song: one, two, three
            steps = [(0, 0), (1.5, 1), (3, 2), (4.5, 3)]  # four in a bar of three, or of two: nobody is counting
        elif b in (41, 43):
            steps = [(j * 0.3, j) for j in range(4)]
        elif b == 44:
            steps = [(k, k % 4) for k in range(6)]
        elif 61 <= b <= 63:
            steps = [(j * 0.12, j) for j in range(4)]
        else:
            continue
        for k, i in steps:
            hp.note(t + k * 0.5, ring(b, t + k * 0.5, lad[i], 1.5 if b < 33 or b > 43 else 2.8), lad[i], v + (8 if k == 0 else 0) - (3 if i % 2 else 0))
    for b in (33, 35, 37, 39):  # and the bottom of the harp, once a line
        hp.note(bar(b), 2.9, n(V[chord(b)][0].split()[0] + '2'), 58)
    # plucked: pah, on the quaver before the foot comes down
    for b in range(1, 64):
        ch, t, v = V[chord(b)][2].split(), bar(b), 66 * calm(b)
        if b in (8, 16, 32, 60) or 33 <= b <= 44:
            continue
        if b <= 16:
            for e in ((1.0, 2.5) if b % 4 else (1.0,)):
                pz.chord(t + e, 0.3, ch[1:] if b % 2 else ch[:2], v)
        elif b <= 31:
            for e in (1.0, 2.5):
                pz.chord(t + e, 0.3, ch[:2], v - 8)
        elif b <= 60:
            for e in (0.5, 1.0, 2.0, 2.5):
                pz.chord(t + e, 0.3, ch[1:] if e in (1.0, 2.5) else ch[:2], v - (10 if e in (0.5, 2.0) else 0))
        else:
            for e in (0, 1.5):
                pz.chord(t + e, 0.4, ch, v + 10)
    for b, w in HOP.items():
        for (e, d), p in zip([(0, 0.45), (0.5, 0.9), (1.5, 0.45), (2.0, 0.45), (2.5, 0.45)], w.split()):
            hop.note(bar(b) + e, d, p, (84 if e == 0.5 else 66) * dyn(b))
    for b, w in ((8, 'r A4 C#5 E5 G5 r'), (16, 'r E4 G4 A4 C#5 r'), (31, 'A4 D5 E5 G5 E5 D5'), (44, 'A3 C#4 E4 G4 A4 C#5'), (60, 'E5 C#5 A4 G4 E4 C#4')):  # the ends of lines
        for k, p in enumerate(w.split()):
            if p != 'r':
                hop.note(bar(b) + k * 0.5, 0.45, p, (62 + 4 * k if b in (8, 44) else 68) * dyn(b))
    for b in bars(1, 63):
        t = bar(b)
        for p in V[chord(b)][2].split():
            pad.note(t, 3.02 if b not in (16, 32, 42, 63) else 2.2, p, 58)
    for a, z, lo, hi in [(1, 9, 46, 66), (9, 17, 60, 82), (17, 25, 50, 74), (25, 31, 74, 104), (31, 33, 84, 40), (33, 40, 58, 74), (40, 43, 70, 34), (43, 45, 40, 96), (45, 53, 70, 84), (53, 61, 88, 104), (61, 64, 104, 100)]:
        pad.swell(bar(a), bar(z) - 0.06, lo, hi)
    # the rope: feet, a little hop in between, and the swish just before they have to be off the ground again
    ev = []
    for b in range(1, 64):
        t, lv = bar(b), 0.9 * dyn(b)
        if b <= 16 or b >= 45:
            ev += [(t, 'pat', 0.34 * lv, 0.0), (t + 1.5, 'pat', 0.17 * lv, 0.05), (t + 2.05, 'swish', 0.15 * lv, -0.35 if b % 2 else 0.35)]
            ev += [(t + 1.0, 'thim', 0.15 * lv, 0.4), (t + 2.5, 'thim', 0.11 * lv, 0.45)]
        elif b <= 31:
            ev += [(t + e, 'thim', v * lv, 0.4) for e, v in ((0.5, 0.20), (1.5, 0.11), (2.5, 0.13))] + ([(t, 'snipo', 0.16 * lv, -0.4)] if b % 4 == 1 else [])
    ev += [(bar(32) + 2.4, 'ting', 0.16, 0.6), (bar(33), 'ting', 0.13, -0.4), (bar(43) + 1, 'ting', 0.22, 0.3)]
    ev += [(bar(63) + 2.42, 'pat', 0.5, 0.1), (bar(63) + 2.5, 'btn', 0.42, 0.25), (bar(64) + 0.3, 'spool', 0.2, 0.3), (bar(64) + 0.62, 'spoolh', 0.12, 0.38)]  # oh
    c.perc('base', ev, gain=5.0, send=0.16)

    # ================================================================ tune: the child
    cl = c.track('tune', 'clarinet', gain=3.0, pan=-0.16, send=0.30, human=0.008, lo=140, hi=2000)
    rc = c.track('tune', 'recorder', gain=1.0, pan=0.20, send=0.34, human=0.010, lo=250, hi=6000)
    fd = c.track('tune', 'fiddle', gain=1.5, pan=-0.02, send=0.34, human=0.010, lo=170, hi=3800)
    vs = c.track('tune', 'vfast', gain=-4.0, pan=-0.34, send=0.40, human=0.010, lo=170, width=1.15)
    fl = c.track('tune', 'flute', gain=-6, pan=0.55, send=0.8, lo=500)
    bite(cl, 1500)
    bite(rc, 600)
    bite(fd, 2500, -3000)
    bite(vs, 2500, -1800)
    up = lambda s, k=12: ' '.join(q if q[0] in 'r|' else '{}:{}'.format(nm(n(q.split(':')[0]) + k), q.split(':')[1]) for q in s.split())
    # 1-16. By herself; then showing somebody
    cl.note(bar(64) + 2.5, 0.42, 'A4', 74)
    sing(cl, 1, AGAIN1, 90, legato=0.90, shape=arch(0.94, 1.06, 0.6), bars=8)
    rc.note(bar(8) + 2.5, 0.42, 'A4', 78)
    sing(rc, 9, AGAIN2, 92, legato=0.88, shape=arch(0.94, 1.08, 0.65), bars=8)
    sing(cl, 12, 'r:1.5 D5:0.5 E5:0.5 F#5:0.5 | D5:0.5! C5:0.5 B4:0.5 B4:0.5. B4:0.5. D5:0.5. | F#5:1! D5:0.5 A4:0.5. D5:0.5. F#5:0.5. | E5:0.5! D5:0.5 C#5:0.5 D5:0.5 C#5:0.5 B4:0.5 | A4:1! C#5:0.5 E4:1.5', 76, legato=0.88, bars=5)
    # 17-32. The long tune; whenever it draws breath the clarinet hops
    fd.note(bar(16) + 2.5, 0.48, 'C#5', 72)
    sing(fd, 17, LONG1, 84, legato=1.0, shape=rise(0.92, 1.04), bars=8)
    sing(fd, 25, LONG2, 92, legato=1.0, shape=arch(0.98, 1.10, 0.68), bars=8)
    for b, f in ((17, 'A4'), (23, 'E5'), (25, 'E5'), (29, 'B4'), (31, 'G5')):
        slide(fd, bar(b), f, 90)
    sing(cl, 17, 'r:1.5 D5:0.5. C#5:0.5. B4:0.5. | r:1.5 A4:0.5. G#4:0.5. F#4:0.5. | r:1.5 B4:0.5. A4:0.5. G4:0.5. | r:1.5 F#5:0.5. E5:0.5. D5:0.5. | r:1.5 G4:0.5. A4:0.5. B4:0.5. | r:1.5 B4:0.5. C#5:0.5. D5:0.5. | '
                 'r:0.5 E5:0.5. C#5:0.5. A4:0.5 r:1 | r:0.5 E5:0.5. C#5:0.5. A4:0.5. C#5:0.5. E5:0.5.', 74, legato=0.9, bars=8)
    sing(cl, 25, 'D4:0.5 G4:0.5 B4:0.5 D5:0.5 B4:0.5 G4:0.5 | D4:0.5 G4:0.5 Bb4:0.5 D5:0.5 Bb4:0.5 G4:0.5 | F#4:0.5 A4:0.5 D5:0.5 F#5:0.5 D5:0.5 A4:0.5 | F#4:0.5 B4:0.5 D5:0.5 F#5:0.5 D5:0.5 B4:0.5 | '
                 'F4:0.5 Bb4:0.5 D5:0.5 F5:0.5 D5:0.5 Bb4:0.5 | G4:0.5 C5:0.5 E5:0.5 G5:0.5 E5:0.5 C5:0.5 | D5:3', 66, legato=1.0, shape=arch(0.92, 1.14, 0.8), bars=7)
    fl.line(bar(32) + 0.5, LINNET, 78)  # where it has no business being
    # 33-44. The cloud. She says each line back, much too quickly
    sing(rc, 33, 'r:1 A4:0.5 F5:1 E5:0.5 | E5:1 r:2 | r:1 G4:0.5 E5:1 D5:0.5 | D5:1 r:2 | r:1 F4:0.5 D5:1 C5:0.5 | C5:1 r:2 | r:1 E4:0.5 C#5:1 E5:0.5 | A5:3', 72, legato=0.94, bars=8)
    sing(rc, 41, 'r:0.5 A4:0.5 F5:2', 74, bars=1)
    sing(fd, 43, 'r:0.5 A4:0.5 F#5:2! | C#5:0.5 D5:0.5 E5:0.5 F#5:0.5 G5:0.5 A4:0.5!', 86, legato=0.96, shape=rise(0.96, 1.12), bars=2)
    sing(cl, 44, 'A4:0.5 B4:0.5 C#5:0.5 D5:0.5 E5:0.5 A4:0.5!', 82, legato=0.94, bars=1)
    slide(fd, bar(43) + 1, 'A4', 120)
    # 45-52. A round, two bars apart (the second voice changes its mind twice, being eight)
    sing(fd, 45, AGAIN1, 90, legato=0.88, shape=arch(0.97, 1.05, 0.6), bars=8)
    sing(cl, 45, AGAIN1, 76, legato=0.86, bars=8)
    sing(rc, 45, 'r:3 | r:2.5 A5:0.5 | F#6:1! E6:0.5 D6:1 G5:0.5 | E6:1! D6:0.5 C#6:1 F#5:0.5 | D6:1! C#6:0.5 B5:1 E5:0.5 | D6:1! F#6:0.5 D6:1 A5:0.5 | B5:0.5! G5:0.5 E5:0.5 G5:0.5. B5:0.5. E6:0.5. | E6:1! C#6:0.5 A5:0.5. C#6:0.5. E6:0.5.', 78, legato=0.86, bars=8)
    # 53-60. The window is open: the humming is on top now, and everybody knows it
    for tr, v in ((fd, 94), (vs, 90)):
        sing(tr, 53, up(HUM.replace('E4:2 r:1', 'E4:2.5 A4:0.5')), v, legato=1.0, shape=arch(0.98, 1.08, 0.6), bars=8)
        slide(tr, bar(53) + 1, 'A4', 80)
        slide(tr, bar(57), 'E5', 80)
    sing(rc, 53, up(AGAIN1), 80, legato=0.84, shape=arch(0.96, 1.04, 0.6), bars=8)
    sing(cl, 53, AGAIN1.replace('A4:1.5 r:1.5', 'A4:1 C#5:0.5 E5:1.5'), 78, legato=0.84, bars=8)
    # 61-64. Home sweet ho
    for tr, v in ((fd, 98), (vs, 94)):
        sing(tr, 61, 'B5:0.5! A5:0.5 G5:0.5 D5:0.5. G5:0.5. B5:0.5. | A5:1! F#5:0.5 D5:0.5. F#5:0.5. A5:0.5. | G5:0.5! F#5:0.5 E5:0.5 D5:0.5! C#5:0.5!. r:0.5', v, legato=0.9, bars=3)
    sing(rc, 61, 'D6:0.5! C#6:0.5 B5:0.5 G5:0.5. B5:0.5. D6:0.5. | F#6:1! D6:0.5 A5:0.5. D6:0.5. F#6:0.5. | B5:0.5! A5:0.5 G5:0.5 F#5:0.5! E5:0.5!. r:0.5 | r:1 A4:0.5 F#5:0.5. r:1', 82, legato=0.88, bars=4)
    sing(cl, 61, 'G4:0.5! A4:0.5 B4:0.5 B4:0.5. D5:0.5. G5:0.5. | F#5:1! D5:0.5 F#4:0.5. A4:0.5. D5:0.5. | E5:0.5! D5:0.5 B4:0.5 A4:0.5! G4:0.5!. r:0.5', 82, legato=0.88, bars=3)
    grace = lambda tr, t, p, v: tr.note(t - 0.10, 0.09, p, v)
    for tr, b, p in ((cl, 5, 'C#5'), (rc, 13, 'A#5'), (rc, 14, 'G#5'), (fd, 25, 'A#5'), (fd, 49, 'C#5'), (fd, 61, 'A#5')):
        grace(tr, bar(b), p, 76)
    for tr in (rc, fd):
        hide(tr)
    for tr in (cl, rc, fd, vs, fl):
        express(tr, front=1.8, swell=1.6)

    # ================================================================ drive: the Machine
    ma = c.track('drive', 'mandolin', gain=-2.0, pan=-0.42, send=0.16, human=0.005)
    va2 = c.track('drive', 'vafast', gain=-4.0, pan=0.42, send=0.20, human=0.006, lo=150)
    ce = c.track('drive', 'cfast', gain=-2.2, pan=0.18, send=0.18, human=0.006, lo=70)
    for tr in (va2, ce):
        bite(tr, 2500, -2400)
        for b, v in ((1, 100), (9, 106), (17, 98), (25, 110), (30, 118), (33, 78), (41, 74), (43.5, 92), (45, 112), (53, 118), (61, 120)):
            tr.cc.append((bar(b) - 0.05, 11, v))
    for b in range(1, 64):
        q, t = chord(b), bar(b)
        cells, mid, root = [n(p) for p in V[q][3].split()], [n(p) for p in V[q][2].split()], n(V[q][0].split()[0] + '3')
        root -= 12 if root > 52 else 0
        v = dyn(b)
        if b <= 16:  # the needle: low, high, a step down; every other bar it starts at the other end of the seam
            six = cells if b % 2 else cells[3:] + cells[:3]
            for k, p in enumerate(six if b % 8 else six[:4]):
                ma.note(t + k * 0.5, 0.42, p, (90 if k % 3 == 0 else 74 if k % 3 == 1 else 60) * v)
            for e, vv in ((0.5, 72), (1.0, 94), (2.0, 72), (2.5, 94)) if b > 8 else ((1.0, 90), (2.5, 90)):
                va2.chord(t + e, 0.26, mid[1:], vv * v)
            for e, vv in ((0, 100), (1.0, 74), (1.5, 92), (2.5, 78)):
                ce.note(t + e, 0.30, root if e != 1.5 else mid[0] - 12 if mid[0] - 12 >= 40 else root, vv * v)
        elif b <= 31:  # chopping, to leave room for a long tune
            for e, vv in ((1.0, 88), (2.5, 84)) if b < 25 else ((0.5, 58), (1.0, 92), (2.0, 58), (2.5, 90)):
                ma.chord(t + e, 0.2, [cells[0], cells[1]], vv * v, strum=0.02)
            for k in range(6):
                va2.note(t + k * 0.5, 0.26, mid[(0, 1, 2, 1, 2, 1)[k]], (94 if k % 3 == 0 else 66) * v)
            for e, vv in ((0, 100), (1.5, 88)) if b < 25 else ((0, 104), (0.5, 66), (1.0, 72), (1.5, 96), (2.0, 66), (2.5, 80)):
                ce.note(t + e, 0.32, root, vv * v)
        elif b == 32 or b == 42:
            continue
        elif b <= 41:  # still going, in the next room
            for k, p in enumerate(cells[:3]):
                ma.note(t + k * 0.5, 0.42, p, 74 - 8 * k)
            ce.note(t, 0.5, root, 84)
            ce.note(t + 1.5, 0.4, root, 66)
        elif b <= 44:
            for k in range(6 if b == 43 else 12):
                e = k * (0.5 if b == 43 else 0.25)
                ma.note(t + e, 0.22, cells[k % 3], 58 + 3 * k)
                va2.note(t + e, 0.2, mid[k % 3], 66 + 3 * k)
            for k in range(6):
                ce.note(t + k * 0.5, 0.3, root, (72 if b == 43 else 86) + 3 * k)
        elif b <= 60:  # everything it has
            six = cells if b % 2 else cells[3:] + cells[:3]
            for k, p in enumerate(six):
                ma.note(t + k * 0.5, 0.42, p, (94 if k % 3 == 0 else 78 if k % 3 == 1 else 64) * v)
                if k % 3 == 0:
                    ma.note(t + k * 0.5, 0.42, six[k + 1], 80 * v)
            for k in range(6):
                va2.note(t + k * 0.5, 0.26, mid[(2, 1, 0, 2, 0, 1)[k]] if b < 53 else six[k] - 12 if six[k] - 12 >= 50 else six[k], (98 if k % 3 == 0 else 70) * v)
            for e, vv in ((0, 104), (0.5, 64), (1.0, 78), (1.5, 98), (2.0, 64), (2.5, 82)):
                ce.note(t + e, 0.30, root if e not in (1.0, 2.5) else root + 12 if root < 48 else root, vv * v)
        else:
            for e in (0, 1.5):
                ma.chord(t + e, 0.4, [cells[0], cells[1]], 96, strum=0.02)
                va2.chord(t + e, 0.32, mid, 104)
                ce.note(t + e, 0.36, n('A2') if (b, e) == (63, 1.5) else root, 110)
            for e in (0.5, 1.0) if b < 63 else (0.5,):
                va2.note(t + e, 0.24, mid[1], 72)
                ce.note(t + e, 0.26, root, 74)
    T = {'mach': (-0.25, 0.56), 'thump': (0, 0.95), 'pat': (0.2, 0.62), 'snip': (0.45, 0.42), 'spool': (-0.4, 0.42), 'btn': (0.5, 0.3)}
    kit = lambda a, z, p: [(t, nm_, v * dyn(int(t // 3) + 1), x) for t, nm_, v, x in grid(p, bar(a), z - a + 1, 3, T)]
    dr = kit(1, 7, {'mach': 'x-ox-o', 'thump': 'X.....', 'pat': '...x..', 'snip': '.....o'}) + kit(8, 8, {'mach': 'x-ox..', 'thump': 'X..x..', 'spool': '...x.x'})
    dr += kit(9, 15, {'mach': 'x-ox-o', 'thump': 'X....x', 'pat': '...x..', 'snip': '..o..o'}) + kit(16, 16, {'mach': 'x-oxoo', 'thump': 'X..x..', 'spool': '.x.x.x'})
    dr += kit(17, 24, {'mach': 'x--x--', 'thump': 'X.....', 'pat': '...o..', 'spool': '..o..o'}) + kit(25, 30, {'mach': 'xooxoo', 'thump': 'X..x..', 'pat': '...x.o', 'spool': '..o..o', 'btn': '-.o-.o'})
    dr += kit(31, 31, {'mach': 'x-o-.-', 'thump': 'X.....'}) + kit(33, 41, {'mach': 'o-----', 'thump': 'o.....'}) + kit(43, 43, {'mach': '--oo--', 'thump': 'x.....'})
    dr += [(bar(44) + k * 0.25, 'mach', 0.16 + 0.022 * k, -0.25) for k in range(12)] + [(bar(44) + 1.5 + k * 0.25, 'btn', 0.12 + 0.05 * k, 0.5 - 0.15 * k) for k in range(6)] + [(bar(44) + 2.0, 'zipu', 0.45, -0.2)]
    dr += kit(45, 51, {'mach': 'x-ox-o', 'thump': 'X..x.x', 'pat': '...x..', 'snip': '..o..o'}) + kit(52, 52, {'mach': 'xooxoo', 'thump': 'X..x..', 'pat': '..x.xx'})
    dr += kit(53, 60, {'mach': 'xooxoo', 'thump': 'X..x.x', 'pat': '...X.o', 'snip': '..o..x', 'btn': '..-..-'}) + kit(61, 62, {'mach': 'xooxoo', 'thump': 'X..X..', 'pat': 'x..x..', 'snip': '..o..o'})
    dr += [(bar(63) + e, a, v, 0.1) for e in (0, 1.5) for a, v in (('thump', 0.95), ('pat', 0.5))] + [(bar(63) + 0.5 * k, 'mach', 0.36 - 0.03 * k, -0.25) for k in range(5)]
    c.perc('drive', dr, gain=2.2, send=0.08)
    for tr in sum(c.stems.values(), []):  # the whole band one step back from the microphone
        tr.gain -= 3
    c.percs = [(s, e, g - 3, *rest) for s, e, g, *rest in c.percs]
    return even_touch(tidy(c))


nm = lambda m: f"{['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][m % 12]}{m // 12 - 1}"


if __name__ == '__main__':
    c = build()
    r = c.render(workers=2)
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), {a: float(b) for a, b in spectrum(y).items()})
    y = c.crop(sum(r.values()))
    print('all', round(lufs(y), 1), round(c.seconds, 1), 's')
