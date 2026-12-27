"""AFTER ALL I'VE DONE FOR YOU (boss: two white gloves over a stage; there are strings attached).
A grand marionette waltz, one in a bar, that jerks. The tune is the title. Sing it:

    Af-ter | ALL-- I've | DONE-- for | YOU-- (my | DEAR)-- and | NOT-- a | WORD of | THANKS --
    A4  A4 | F5     E5  | Bb5    A5  | C#5 D5 E5 | D5       D5 | G5   F5 | E5   D5 | C#5

It opens with the Stitch (A4 | F5. E5) and is made of nothing but the three sighs of D minor: F-E, Bb-A, D-C#. Martyrdom, as entertainment.

3/4 at 176. Once in every phrase somebody pulls the strings: a bar is snatched short (2) or a beat is repeated (4). Every beat taken is
given back: 64 bars, 192 beats. The bar map is LEN, and CHORD_MAP has exactly one entry per bar, on its downbeat.
  1-8    D minor      The quartet, one limb at a time: bass on one, viola on two, tune on three. Bar 6 snatched ("word of").
  9-16   D minor      The same complaint over the whole chromatic lament, D C# C B Bb A. Bar 10 sticks ("DONE-- DONE-- for you").
  17-24  F major      What was, in fact, done. The viola has the bridge of Nell's Lullaby, straight, over its own bass; the puppet hangs quite
                      still from one long high C. Bar 23 is taken off her before she can finish it.
  25-32  A7 > Bb7     The strings tighten: cello and violin, after-all, after-all. Bar 31 sticks, and the whole band, harpsichord included,
                      is hauled up a semitone by force.
  33-48  E flat minor The aria, full strings and horns; then the hands help themselves to the star's own number (the second strain of the tango,
                      cue_theatre 25-32): that was theirs too. Bar 47 snatched; bar 48 drops everyone back down on A7. In the hush, the bird.
  49-56  D minor      Horns and cellos have the waltz. On top of it, six-eight against their three, the puppet is made to dance the theatre's
                      tarantella, hat, bow and all. Bar 54 snatched.
  57-64  D minor      The lament, tutti, and then the scissors: snip, the horns; snip, the violins; snip, the basses. One fiddle left, and an
                      extra beat to draw breath in. After all...
Stems: base (harpsichord, viola, cello, bass), tune (violin, viola, strings, horns), drive (the Machine, timpani, wooden feet)."""
from lib import *
from themes import *
from perc import grid
from cue_theatre import express, bite, slide, play, tidy, arch, rise

BPM = 176
KEY = 'Dm'
METER = 3
UPBEAT = 0.5  # seconds before bar 1 where the fight comes in: 'Af-ter'
LEN = [3, 3, 3, 3, 3, 2, 3, 3,  3, 4, 3, 3, 3, 3, 3, 3,  3, 3, 3, 3, 3, 3, 2, 3,  3, 3, 3, 3, 3, 3, 4, 3,
       3, 4, 3, 3, 3, 3, 3, 3,  3, 3, 3, 3, 3, 3, 2, 4,  3, 3, 3, 3, 3, 2, 3, 3,  3, 3, 3, 3, 3, 2, 3, 4]
START = [sum(LEN[:i]) for i in range(len(LEN) + 1)]
BEATS = START[-1]

# name: (bass, [three voices in the middle], two Stitches for the Machine)
V = {
    'Dm': ('D3', 'A3 D4 F4', 'A4 F5 E5 F4 D5 C5'), 'Gm/D': ('D3', 'Bb3 D4 G4', 'Bb4 G5 F5 D4 Bb4 A4'), 'A7/C#': ('C#3', 'A3 E4 G4', 'G4 E5 D5 C#4 A4 G4'), 'Gm/Bb': ('Bb2', 'Bb3 D4 G4', 'Bb4 G5 F5 D4 Bb4 A4'),
    'E7/G#': ('G#2', 'B3 D4 E4', 'G#4 E5 D5 D4 B4 A4'), 'A7': ('A2', 'G3 C#4 E4', 'C#5 A5 G5 G4 E5 D5'), 'C#o7': ('C#3', 'Bb3 E4 G4', 'E4 C#5 Bb4 G4 E5 D5'), 'Dm/C': ('C3', 'A3 D4 F4', 'F4 D5 C5 A4 F5 E5'),
    'G7/B': ('B2', 'G3 D4 F4', 'B4 G5 F5 D4 B4 A4'), 'Bbmaj7': ('Bb2', 'A3 D4 F4', 'F4 D5 C5 D4 Bb4 A4'), 'Dm/A': ('A2', 'A3 D4 F4', 'A4 F5 E5 F4 D5 C5'),
    'F': ('F3', 'A3 C4 F4', 'A4 F5 E5 C5 A5 G5'), 'C/E': ('E3', 'G3 C4 E4', 'G4 E5 D5 E4 C5 Bb4'), 'Am/C': ('C3', 'A3 C4 E4', 'E4 C5 B4 C5 A5 G5'), 'Bb': ('Bb2', 'Bb3 D4 F4', 'F4 D5 C5 D5 Bb5 A5'), 'F/A': ('A2', 'A3 C4 F4', 'A4 F5 E5 C5 A5 G5'),
    'Gm7': ('G2', 'Bb3 D4 F4', 'Bb4 G5 F5 D4 Bb4 A4'), 'Dm/F': ('F2', 'A3 D4 F4', 'F4 D5 C5 A4 F5 E5'), 'Gm': ('G2', 'Bb3 D4 G4', 'Bb4 G5 F5 D4 Bb4 A4'), 'G#o7': ('G#2', 'B3 D4 F4', 'D4 B4 A4 F4 D5 C5'),
    'Ebm': ('Eb3', 'Bb3 Eb4 Gb4', 'Bb4 Gb5 F5 Gb4 Eb5 Db5'), 'Do7': ('D3', 'Cb4 F4 Ab4', 'F4 D5 Cb5 Ab4 F5 Eb5'), 'Ebm/Db': ('Db3', 'Bb3 Eb4 Gb4', 'Gb4 Eb5 Db5 Bb4 Gb5 F5'), 'Ab7/C': ('C3', 'Ab3 Eb4 Gb4', 'C5 Ab5 Gb5 Eb4 C5 Bb4'),
    'Cbmaj7': ('Cb3', 'Bb3 Eb4 Gb4', 'Gb4 Eb5 Db5 Eb4 Cb5 Bb4'), 'Ebm/Bb': ('Bb2', 'Bb3 Eb4 Gb4', 'Bb4 Gb5 F5 Gb4 Eb5 Db5'), 'Bb7': ('Bb2', 'Ab3 D4 F4', 'D4 Bb4 Ab4 Ab4 F5 Eb5'),
    'Abm': ('Ab2', 'Cb4 Eb4 Ab4', 'Cb5 Ab5 Gb5 Eb4 Cb5 Bb4'), 'Db7': ('Db3', 'Cb4 F4 Ab4', 'Ab4 F5 Eb5 F4 Db5 Cb5'), 'Gb': ('Gb2', 'Bb3 Db4 Gb4', 'Bb4 Gb5 F5 Db4 Bb4 Ab4'), 'Fm7b5': ('F2', 'Cb4 Eb4 Ab4', 'Ab4 F5 Eb5 Eb4 Cb5 Bb4'),
}
CH = ['Dm', 'Gm/D', 'A7/C#', 'Dm', 'Gm/Bb', 'E7/G#', 'A7', 'A7',
      'Dm', 'C#o7', 'Dm/C', 'G7/B', 'Bbmaj7', 'Dm/A', 'A7', 'Dm',
      'F', 'C/E', 'Dm', 'Am/C', 'Bb', 'F/A', 'Gm7', 'A7',
      'Dm/F', 'Gm', 'G#o7', 'A7', 'Dm/A', 'A7', 'A7', 'Bb7',
      'Ebm', 'Do7', 'Ebm/Db', 'Ab7/C', 'Cbmaj7', 'Ebm/Bb', 'Bb7', 'Ebm',
      'Abm', 'Db7', 'Gb', 'Cbmaj7', 'Fm7b5', 'Bb7', 'Ebm/Bb', 'A7',
      'Dm', 'Gm/D', 'A7/C#', 'Dm', 'Gm/Bb', 'E7/G#', 'A7', 'A7',
      'Dm', 'C#o7', 'Dm/C', 'G7/B', 'Bbmaj7', 'E7/G#', 'A7', 'A7']
assert len(CH) == len(LEN) == 64 and BEATS == 192
CHORD_MAP = [[START[i], sorted(set(n(p) % 12 for p in V[q][1].split() + [V[q][0]])), n(V[q][0]) % 12] for i, q in enumerate(CH)]


def bar(b):
    return START[b - 1]


def sing(tr, b, seq, *a, to=None, **k):
    """A line from bar b up to (not including) bar `to`; the beats must come out right, jerks and all."""
    return play(tr, bar(b), seq, *a, beats=to and bar(to) - bar(b), **k)


def haul(tr, t, cents):
    """Whole-patch fine tuning (RPN 1): the string somebody else is holding."""
    v = max(0, min(16383, int(round(8192 + cents / 100 * 8192))))
    tr.cc += [(t, 101, 0), (t, 100, 1), (t, 38, v & 127), (t, 6, v >> 7)]


def by_force(tr, ps, v, strum=0.0):
    """Bar 31: A7, again A7, and up it goes. Bar 48: the same chord, let go of."""
    haul(tr, 0, 0)
    tr.chord(bar(31), 0.7, ps, v, strum=strum)
    tr.chord(bar(31) + 1, 3.0, ps, v + 6, strum=strum)
    for k in range(25):
        haul(tr, bar(31) + 1.7 + 1.9 * k / 24, 100 * (k / 24) ** 1.6)
    tr.chord(bar(48), 1.5, ps, v + 8, strum=strum)
    for k in range(17):
        haul(tr, bar(48) + 0.12 + 0.62 * k / 16, 100 * (1 - (k / 16) ** 0.7))
    if strum:  # a plucked string cannot swell, so it struggles
        for k in range(8):
            tr.chord(bar(31) + 2 + k * 0.25, 0.24, ps[1:4] if k % 2 else ps[3:], v - 18 + k * 3)
    else:
        tr.cc += [(0, 11, 100), (bar(31) - 0.05, 11, 108), (bar(48) - 0.05, 11, 122)]
        tr.swell(bar(31) + 1, bar(32) - 0.1, 90, 127)


WALTZ1 = "F5:2! E5:1 | Bb5:2! A5:1 | C#5:1.5! D5:0.5 E5:1 | D5:2! D5:1 | G5:2! F5:1 | E5:1! D5:1! | C#5:3!"
WALTZ2 = "F5:2! E5:1 | Bb5:1! Bb5:2! A5:1 | D6:3! | D6:1 C6:1 B5:1 | A5:1.5! Bb5:0.5 A5:1 | G5:2! F5:1 | E5:1 F5:0.5 E5:0.5 C#5:1 | D5:2"
LAMENT = "D3:3 | C#3:1! C#3:3 | C3:3 | B2:3 | Bb2:3 | A2:3 | A2:3"
STAR = "Cb6:2! Bb5:0.5 Ab5:0.5 | Cb6:0.5 Bb5:0.5! Ab5:0.5 F5:1 Db5:0.5 | Bb5:2! Ab5:0.5 Gb5:0.5 | Bb5:0.5 Ab5:0.5! Gb5:0.5 Eb5:1 Cb5:0.5 | Ab5:1.5! Gb5:0.5 F5:0.5 Eb5:0.5 | D5:0.5 F5:0.5 Ab5:0.5 Cb6:1! D6:0.5"
DANCE = "F5:1! E5:0.5 D5:0.5 E5:0.5 F5:0.5 | D6:1! F#5:0.5 G5:0.5. r:0.5 E5:0.5 | G5:1! E5:0.5 C#5:0.5 E5:0.5 G5:0.5 | A5:1! C#5:0.5 D5:0.5. r:0.5 D5:0.5 | " \
        "Bb5:0.5! A5:0.5. G5:0.5. D6:0.5!. r:0.5 E5:0.5 | D6:0.5! B5:0.5. G#5:0.5. E6:0.5!. | C#6:0.5 D6:0.5 C#6:0.5 A5:0.5 G5:0.5 E5:0.5 | C#5:0.5! E5:0.5 G5:0.5 Bb5:0.5 A5:0.5 G5:0.5"


def build():
    c = Cue('strings', BPM, BEATS, space='chamber', seed=5)
    bars = lambda a, b: range(a, b + 1)

    # ================================================================ base
    hc = c.track('base', 'harpsi', gain=-5.0, pan=-0.18, send=0.22, human=0.006, lo=110)
    va = c.track('base', 'viola', gain=-3.0, pan=0.16, send=0.32, human=0.012, lo=120)
    vc = c.track('base', 'cello', gain=-5.0, pan=0.34, send=0.28, human=0.010, lo=60)
    bs = c.track('base', 'bpizz', gain=-2.0, pan=0.08, send=0.2)
    pd = c.track('base', 'vaslow', gain=-13, pan=0.1, send=0.5, lo=170)
    lo = c.track('base', 'cslow', gain=-12, pan=0.3, send=0.4, lo=80)
    hs = c.track('base', 'strings', gain=-8, pan=0.0, send=0.35, lo=50)
    hh = c.track('base', 'harpsi', gain=-5, pan=-0.18, send=0.3, human=0.006, lo=110)
    bite(va, 3000, 1500)
    bite(vc, 5000)
    bite(pd, 1000, -1200)
    bite(lo, 1000, -1200)
    bite(hs, 2500, -2400)

    # --- harpsichord
    def pah(b, vel=64, crush=True):
        bass, mid = V[CH[b - 1]][0], V[CH[b - 1]][1].split()
        t, L = bar(b), LEN[b - 1]
        first = L - 2 if L > 2 else 1
        hc.note(t, 0.7, bass, vel + 16)
        if L == 4:
            hc.note(t + 1, 0.7, bass, vel + 20)
        for k in range(first, L):
            hc.chord(t + k, 0.34, mid, vel - 4 * (k - first))
            if crush and k == first:
                hc.note(t + k - 0.09, 0.1, n(mid[2]) - 1, vel - 14)

    def machine(b, vel=58, up=0, low=True):
        bass, cells = V[CH[b - 1]][0], [n(p) + up for p in V[CH[b - 1]][2].split()]
        t, L = bar(b), LEN[b - 1]
        k0 = max(0, (L - 3) * 2)
        for k in range(k0):
            hc.note(t + k * 0.5, 0.45, cells[k], vel + (8 if k == 0 else 0))
        for k in range(k0, L * 2):
            hc.note(t + k * 0.5, 0.45, cells[(k - k0) % 6], vel + (8 if (k - k0) % 3 == 0 else 0))
        if low:
            hc.note(t, 0.8, bass, vel + 14)

    def whip(b, vel=74, frm='E3'):
        """The pull: a sweep up the keyboard in the last half beat of bar b."""
        pcs = CHORD_MAP[b if b == 31 else b - 1][1]
        run = [p for p in range(n(frm), n(frm) + 30) if p % 12 in pcs][:8]
        for k, p in enumerate(run):
            hc.note(bar(b + 1) - 0.52 + k * 0.065, 0.12, p, vel - 16 + 3 * k)
    for b in bars(1, 8):
        pah(b)
    for b in bars(9, 16):
        machine(b)
    for b in bars(17, 24):
        mid = [n(p) for p in V[CH[b - 1]][1].split()]
        for k, p in enumerate([mid[0], mid[1], mid[2], mid[0] + 12, mid[2], mid[1]][:LEN[b - 1] * 2]):
            hc.note(bar(b) + k * 0.5, 0.9, p + 12, 44 + (8 if k == 0 else 0))
    for b in bars(25, 30):
        mid = [n(p) for p in V[CH[b - 1]][1].split()]
        for k in range(6):
            hc.chord(bar(b) + k * 0.5, 0.3, mid if k % 2 == 0 else [mid[0] + 12, mid[1] + 12], 50 + (b - 25) * 4 + (8 if k == 0 else 0))
        hc.note(bar(b), 0.8, V[CH[b - 1]][0], 72)
    for b in bars(32, 46):  # continuo, elbows out: up and over for the aria, straight up for the stolen number
        bass, mid = n(V[CH[b - 1]][0]), [n(p) for p in V[CH[b - 1]][1].split()]
        fig = [mid[0], mid[2], mid[0] + 12, mid[1] + 12, mid[0] + 12, mid[2]] if b < 41 else [mid[1], mid[2], mid[0] + 12, mid[1] + 12, mid[2] + 12, mid[0] + 24 if mid[0] + 24 <= 86 else mid[1] + 12]
        k0 = (LEN[b - 1] - 3) * 2
        hc.chord(bar(b), 0.8, [bass, bass + 12], 72)
        for k in range(LEN[b - 1] * 2):
            hc.note(bar(b) + k * 0.5, 0.6, fig[k] if k < k0 else fig[k - k0], 60 + (10 if k in (0, k0) else 0))
    pah(47, 72)
    sing(hc, 49, DANCE, 64, legato=0.8, to=57)
    for b in bars(49, 56):
        hc.note(bar(b), 0.8, V[CH[b - 1]][0], 76)
        for k in range(1, LEN[b - 1]):
            hc.chord(bar(b) + k, 0.34, V[CH[b - 1]][1].split()[:2], 60)
    for b in bars(57, 60):
        machine(b, 62)
    for b in bars(61, 64):
        pah(b, 64)
    for b in (6, 23, 31, 54, 62):
        whip(b, frm='E3' if b != 23 else 'G3')

    # --- viola: its suspensions resolve on two, when nobody else is moving
    sing(va, 1, "r:1 A4:3 | G4:3 | G4:3 | F4:3 | D4:4 | E4:1 G4:2 | Bb4:1 A4:1 G4:1", 74, legato=1.0, to=9)
    sing(va, 9, "D4:1 F4:1 A4:1 | G4:1! G4:2! E4:1 | F4:1 A4:1 D5:1 | G4:3 | F4:1 D4:2 | E4:2 D4:1 | C#4:1 D4:0.5 C#4:0.5 A3:1 | A3:1 D4:1 G4:1", 78, legato=0.98, to=17)
    for b in bars(25, 30):
        for k in range(6):
            va.note(bar(b) + k * 0.5, 0.3, V[CH[b - 1]][1].split()[k % 2 + 1], 66 + (b - 25) * 4 + (10 if k == 0 else 0))
    sing(va, 33, "Bb3:1 Eb4:1 Gb4:1 | F4:1! F4:2! D4:1 | Eb4:1 Gb4:1 Bb4:1 | Ab4:3 | Gb4:1 Eb4:2 | F4:2 Eb4:1 | D4:1 Eb4:0.5 D4:0.5 Ab4:1 | Gb4:1 Bb4:1 Gb4:1", 84, legato=0.98, to=41)
    sing(va, 41, "Eb4:1 Ab4:1 Cb5:1 | Cb5:1 Ab4:1 F4:1 | Db4:1 Gb4:1 Bb4:1 | Bb4:1 Gb4:1 Eb4:1 | F4:1 Ab4:1 Cb5:1 | Ab4:1 F4:1 D4:1 | Gb4:1 Bb4:1", 84, legato=0.98, to=48)
    sing(va, 49, "r:1 A4:3 | G4:3 | G4:3 | F4:3 | D4:4 | E4:1 G4:2 | Bb4:1 A4:1 G4:1", 80, legato=1.0, to=57)
    sing(va, 57, "D4:1 F4:1 A4:1 | G4:2! E4:1 | F4:1 A4:1 D5:1 | G4:3 | F4:1 D4:2 | D4:2 | C#4:1 E4:1 G4:1 | Bb4:1 A4:1 G4:2", 78, legato=0.98, to=65)

    # --- cello: one foot at a time, then the lament, then both
    sing(vc, 1, "D3:1! r:2 | D3:1 r:2 | C#3:1 r:2 | D3:1 r:1 A2:1 | Bb2:1! r:2 | G#2:1! r:1 | A2:1 C#3:1 E3:1 | G3:1 F3:1 E3:1", 84, legato=0.9, to=9)
    sing(vc, 9, f"{LAMENT} | D3:2 E3:1", 90, legato=1.0, to=17)
    sing(vc, 17, "F3:3 | E3:3 | D3:3 | C3:3 | Bb2:3 | A2:3 | G2:2 | A2:3", 76, legato=1.0, to=25)
    sing(vc, 25, "F2:1.5 A2:1.5 | G2:1.5 Bb2:1.5 | G#2:1.5 B2:1.5 | A2:1.5 C#3:1.5 | A2:1 A2:1 A2:1 | A2:1 A2:1 A2:1", 84, legato=0.9, shape=rise(0.9, 1.2), to=31)
    sing(vc, 32, "Bb2:1 Bb2:1 D3:1 | Eb3:3 | D3:1! D3:3 | Db3:3 | C3:3 | Cb3:3 | Bb2:3 | Bb2:2 Ab2:1 | Gb2:1 Bb2:1 Eb3:1", 92, legato=1.0, to=41)
    sing(vc, 41, "Ab2:2 Eb3:1 | Db3:2 Ab2:1 | Gb2:2 Db3:1 | Cb3:2 Gb2:1 | F2:2 Cb3:1 | Bb2:2 D3:1 | Bb2:1 Bb2:1", 90, legato=0.98, to=48)
    sing(vc, 49, "D3:1! r:2 | D3:1 r:2 | C#3:1 r:2 | D3:1 r:1 A2:1 | Bb2:1! r:2 | G#2:1! r:1 | A2:1 C#3:1 E3:1 | G3:1 F3:1 E3:1", 90, legato=0.9, to=57)
    sing(vc, 57, "D3:3 | C#3:3 | C3:3 | B2:3 | Bb2:3 | G#2:2 | A2:1 C#3:1 E3:1 | G3:1 F3:1 E3:2", 88, legato=1.0, to=65)

    # --- double bass, pizzicato: the foot
    for b in range(1, 65):
        if 31 <= b <= 31 or b in (48,) or b >= 63:
            continue
        p = n(V[CH[b - 1]][0])
        bs.note(bar(b), 0.9, p - 12 if p - 12 >= 28 else p, 92 if b not in bars(17, 24) else 70)
        if LEN[b - 1] == 4:
            bs.note(bar(b) + 1, 0.9, p - 12 if p - 12 >= 28 else p, 96)

    # --- strings, held
    for b in list(bars(17, 24)) + list(bars(33, 47)) + list(bars(57, 60)):
        t, L = bar(b), LEN[b - 1]
        if b == 38:  # the double sigh: nobody holds the answer while the question is being asked
            pd.chord(t, 1.92, ['Bb3', 'F4', 'Ab4'], 70)
            pd.chord(t + 2, 0.95, ['Bb3', 'Eb4', 'Gb4'], 66)
        else:
            pd.chord(t, L - 0.03, V[CH[b - 1]][1].split(), 70)
        if b >= 33:
            lo.note(t, L - 0.03, V[CH[b - 1]][0], 80)
            lo.note(t, L - 0.03, n(V[CH[b - 1]][0]) + 7 if CH[b - 1] in ('Ebm', 'Abm', 'Gb', 'Dm') else n(V[CH[b - 1]][1].split()[0]), 70)
    pd.swell(bar(17) - 0.05, bar(20), 40, 62)
    pd.swell(bar(20), bar(25) - 0.1, 62, 40)
    for tr in (pd, lo):
        tr.swell(bar(33) - 0.05, bar(36), 96, 112)
        tr.swell(bar(36), bar(41), 112, 92)
        tr.swell(bar(41), bar(48) - 0.1, 92, 124)
        tr.swell(bar(57) - 0.05, bar(61), 112, 90)

    # --- by force: bar 31 up a semitone, bar 48 down again. These patches stay hauled up all through E flat minor.
    by_force(hs, ['A1', 'E2', 'A2', 'E3', 'A3', 'C#4', 'G4', 'E5'], 96)
    by_force(hh, ['A2', 'A3', 'C#4', 'E4', 'G4', 'A4'], 92, strum=0.02)
    for tr in (va, vc):
        express(tr)
    c.perc('base', [(bar(b + 1) - 0.41, 'swish', 0.5, -0.3) for b in (6, 23, 54, 62)] + [(bar(b + 1), 'spool', 0.55, 0.2) for b in (6, 23, 54, 62)]
           + [(bar(b) + 1, 'spool', 0.6, 0.2) for b in (10, 34)] + [(bar(31) + 2.6, 'zipu', 0.5, 0.0), (bar(48) + 0.05, 'zipd', 0.6, 0.0)]
           + [(bar(b), 'snip', 0.8, x) for b, x in ((59, -0.4), (61, 0.4), (63, 0.0))]
           # the last string: down it all comes, on the boards; and in the spare beat somebody picks it up again
           + [(bar(63) + e, p, v, x) for e, p, v, x in ((0.3, 'spoolh', 0.4, -0.1), (0.48, 'spool', 0.45, 0.15), (0.62, 'spooll', 0.5, -0.2), (0.95, 'spoolh', 0.3, 0.25), (1.12, 'spooll', 0.34, -0.3), (1.55, 'spool', 0.2, 0.1))]
           + [(bar(64) + 2.1, 'zipu', 0.3, 0.0)], gain=-1)

    # ================================================================ tune
    vn = c.track('tune', 'violin', gain=-0.5, pan=-0.22, send=0.34, human=0.010, lo=180)
    vl = c.track('tune', 'viola', gain=2.0, pan=0.12, send=0.4, human=0.012, lo=130)
    ve = c.track('tune', 'cello', gain=-1.0, pan=0.3, send=0.3, human=0.010, lo=110)
    v1 = c.track('tune', 'vfast', gain=-5.0, pan=-0.3, send=0.36, width=1.15, lo=160)
    hn = c.track('tune', 'horns', gain=-6.0, pan=0.2, send=0.5, human=0.012, lo=100)
    ct = c.track('tune', 'cfast', gain=-4.0, pan=0.35, send=0.3, lo=120)
    hv = c.track('tune', 'vfast', gain=-5.0, pan=-0.3, send=0.36, lo=300)
    hb = c.track('tune', 'horns', gain=-7.0, pan=0.2, send=0.5, lo=100)
    fl = c.track('tune', 'flute', gain=-5, pan=0.45, send=0.8, lo=500)
    ec = c.track('tune', 'flute', gain=-17, pan=-0.7, send=1.0, lo=500)
    for tr in (vn, vl):
        bite(tr, 3500, 1700)
    bite(ve, 5000)
    for tr in (v1, ct, hv):
        bite(tr, 2500, -1800)
    bite(hb, 2000)

    # quartet
    vn.note(bar(64) + 3, 0.42, 'A4', 74)
    vn.note(bar(64) + 3.5, 0.42, 'A4', 78)
    sing(vn, 1, f"{WALTZ1} | r:2 A4:0.5 A4:0.5", 80, legato=0.98, shape=arch(0.95, 1.05, 0.4), to=9)
    sing(vn, 9, f"{WALTZ2} r:1", 86, legato=0.98, shape=arch(0.94, 1.08, 0.4), to=17)
    slide(vn, bar(1), 'A4', 110)
    slide(vn, bar(9), 'A4', 110)
    slide(vn, bar(11), 'A5', 90)
    slide(vn, bar(7), 'A5', 80)  # by the wrist
    # the puppet, hanging quite still, while the viola tells the truth
    sing(vn, 17, "C6:12 | D6:3 | C6:3 | Bb5:2 | A5:2 r:1", 50, legato=1.0, to=25)
    sing(vl, 17, "C4:1 F4:1 A4:1 | G4:2 E4:1 | F4:1.5 G4:0.5 A4:1 | E4:3 | D4:1 F4:1 Bb4:1 | A4:2 F4:1 | G4:1.5 F4:0.5 | E4:2 r:1", 82, legato=1.0, to=25)
    # tightening
    ve.note(bar(24) + 2, 0.42, 'A3', 80)
    ve.note(bar(24) + 2.5, 0.42, 'A3', 84)
    sing(ve, 25, "F4:2! E4:1 | D4:1 r:1 D4:0.5 D4:0.5 | B4:2! A4:1 | G4:1 r:1 F4:0.5 F4:0.5 | D5:2! C5:1 | Bb4:1 A4:1 G4:1", 86, legato=0.98, shape=rise(0.94, 1.12), to=31)
    sing(vn, 25, "r:2 D5:0.5 D5:0.5 | Bb5:2! A5:1 | G#5:1 r:1 E5:0.5 E5:0.5 | C#6:2! Bb5:1 | A5:1 r:1 G5:0.5 G5:0.5 | E6:2! D6:1 | C#6:1! E6:1! F6:2 | D6:0.5 Cb6:0.5 Ab5:0.5 F5:0.5 Bb4:0.5 Bb4:0.5", 88, legato=0.98, shape=rise(0.92, 1.16), to=33)
    slide(vn, bar(31) + 2, 'E6', 480)
    by_force(hv, ['E5', 'E6'], 100)
    by_force(hb, ['A3', 'C#4', 'G4'], 92)
    # aria
    for up, tr in ((1, v1), (-11, v1)):
        sing(tr, 33, f"{WALTZ2} D5:1", 88 if up == 1 else 70, legato=1.0, shape=arch(0.95, 1.05, 0.4), to=41, up=up)
    v1.chord(bar(32) + 2, 0.42, ['Bb3', 'Bb4'], 84)
    v1.chord(bar(32) + 2.5, 0.42, ['Bb3', 'Bb4'], 88)
    sing(vn, 33, f"{WALTZ2} D5:1", 92, legato=1.0, to=41, up=1)
    sing(hn, 33, "Eb4:1 Gb4:1 Bb4:1 | Ab4:1! Ab4:2! F4:1 | Gb4:1 Bb4:1 Gb4:1 | Gb4:1 Eb4:1 Ab4:1 | Eb4:1 Gb4:1 Eb4:1 | F4:2 Eb4:1 | D4:1 Eb4:0.5 D4:0.5 Ab3:1 | Gb4:2 Eb4:1", 88, legato=0.98, to=41)
    # ... and the star's own number
    sing(v1, 41, f"{STAR} | Eb6:1! Gb6:1!", 92, legato=1.0, shape=rise(0.96, 1.1), to=48)
    sing(vn, 41, f"{STAR} | Eb6:1! Gb6:1!", 92, legato=1.0, shape=rise(0.96, 1.1), to=48)
    for b, f in ((41, 'Eb5'), (43, 'Db5'), (45, 'Cb5')):
        slide(vn, bar(b), f, 130)
        slide(v1, bar(b), f, 130)
    sing(hn, 41, "Cb4:1 Eb4:1 Ab4:1 | Ab4:2 F4:1 | Bb3:1 Db4:1 Gb4:1 | Gb4:2 Eb4:1 | Cb4:1 Eb4:1 Ab4:1 | F4:1 Ab4:1 D4:1 | Eb4:1! Gb4:1!", 90, legato=0.98, shape=rise(0.95, 1.12), to=48)
    fl.line(bar(48) + 1.35, LINNET, 80)
    ec.line(bar(48) + 2.45, LINNET, 70)
    # the waltz below, the tarantella above
    for t, v in ((bar(48) + 3, 84), (bar(48) + 3.5, 88)):
        hn.note(t, 0.42, 'A3', v)
        ct.note(t, 0.42, 'A3', v)
    for tr, v in ((hn, 103), (ct, 101)):
        sing(tr, 49, WALTZ1, v, legato=0.98, to=56, up=-12)
        slide(tr, bar(55), 'A4', 80)
    sing(vn, 49, DANCE, 82, legato=0.9, to=57)
    # the last complaint, and the scissors
    for up, v in ((0, 90), (12, 72)):
        sing(v1, 57, "F5:2! E5:1 | Bb5:2! A5:1 | D6:3! | D6:1 C6:1 B5:1", v, legato=1.0, to=61, up=up if up == 0 else -12)
    sing(hn, 57, "D4:1 F4:1 A4:1 | G4:2 E4:1", 90, legato=0.98, to=59)
    sing(vn, 57, "F5:2! E5:1 | Bb5:2! A5:1 | D6:3! | D6:1 C6:1 B5:1 | A5:1.5! Bb5:0.5 A5:1 | G#5:1! E5:1! | G5:1 F5:1 E5:1 | C#5:2 r:2", 90, legato=0.98, shape=lambda x: 1.05 - 0.2 * x, to=65)
    for tr in (vn, vl, ve, v1, hn, ct, fl, ec):
        express(tr)

    # ================================================================ drive
    m2 = c.track('drive', 'v2fast', gain=-6.0, pan=-0.35, send=0.22, human=0.006, lo=180)
    ma = c.track('drive', 'vafast', gain=-6.0, pan=0.2, send=0.22, human=0.006, lo=150)
    cb = c.track('drive', 'cfast', gain=-5.0, pan=0.32, send=0.2, human=0.006, lo=80)
    tm = c.track('drive', 'timpani', gain=-3.0, pan=0.1, send=0.35, human=0.006)
    bd = c.track('drive', 'bigdrum', gain=-5.0, pan=0.0, send=0.35, human=0.004)
    xy = c.track('drive', 'xylo', gain=-8.5, pan=-0.4, send=0.25, human=0.004, lo=300)
    for tr in (m2, ma, cb):
        bite(tr, 2500, -2400)
        for b, v in ((1, 100), (9, 108), (17, 92), (25, 98), (29, 112), (31, 124), (33, 120), (41, 122), (49, 118), (57, 116), (61, 100)):
            tr.cc.append((bar(b) - 0.05, 11, v))
    drum = lambda p: p - 12 if p - 12 >= 38 else p
    for b in range(1, 65):
        q, t, L = CH[b - 1], bar(b), LEN[b - 1]
        root, mid, cells = n(V[q][0]), [n(p) for p in V[q][1].split()], [n(p) for p in V[q][2].split()]
        k0 = max(0, (L - 3) * 2)
        order = list(range(k0)) + [(k % 6) for k in range(L * 2 - k0)]
        if b in bars(1, 8):
            for k in range(L):
                if k >= L - 2 or L == 2 and k:
                    ma.chord(t + k, 0.24, mid[1:], 84)
            tm.note(t, 0.8, {'D': 'D2', 'A': 'A2'}.get(V[q][0][0], 'D2') if b in (1, 4, 7, 8) else 'A2', 60) if b in (1, 4, 7, 8) else None
        elif b in bars(9, 16):
            for i, k in enumerate(order):
                p = cells[k]
                m2.note(t + i * 0.5, 0.26, p if p < 80 else p - 12, 96 if k % 3 == 0 else 74)
            for k in range(L):
                cb.note(t + k, 0.32, root if k == 0 or L == 4 and k == 1 else mid[0], 102 if k == 0 else 76)
            tm.note(t, 0.8, drum(root), 70)
        elif b in bars(17, 24):
            for i, k in enumerate(order):  # hush: just enough machine to know that it is still running
                m2.note(t + i * 0.5, 0.2, [mid[0] + 12, mid[2], mid[1] + 12][i % 3], 70 if i % 3 == 0 else 58)
                if i == 0:
                    ma.note(t, 0.3, mid[0], 74)
            tm.note(t, 0.8, drum(root), 44)
        elif b in bars(25, 30):
            for k in range(6):
                m2.note(t + k * 0.5, 0.26, mid[k % 3] + 12, 76 + (b - 25) * 4 + (10 if k == 0 else 0))
                cb.note(t + k * 0.5, 0.26, root, 76 + (b - 25) * 4 + (12 if k == 0 else 0))
            if b >= 29:
                for k in range(12):
                    tm.note(t + k * 0.25, 0.3, 'A2', 44 + (b - 29) * 16 + k * 1.3)
            else:
                tm.note(t, 0.8, root, 66)
        elif b == 31:
            for e, v in ((0, 104), (1, 110)):
                tm.note(t + e, 0.9, 'A2', v)
                bd.note(t + e, 0.9, 'C2', v)
            for k in range(12):
                tm.note(t + 2 + k / 6, 0.2, 'A2' if k < 8 else 'Bb2', 70 + k * 3)
                m2.chord(t + 2 + k / 6, 0.16, ['G4', 'E5'] if k < 6 else ['Ab4', 'F5'], 84 + k * 2)
        elif b in bars(32, 47):
            for i, k in enumerate(order):
                p = cells[k] if b < 41 else [mid[0], mid[1], mid[2], mid[0] + 12, mid[1] + 12, mid[2] + 12][k]
                m2.note(t + i * 0.5, 0.26, p if p < 80 else p - 12, 104 if k % 3 == 0 else 80)
                if b >= 41 and i % 2:
                    cb.note(t + i * 0.5, 0.24, root if root > 47 else root + 12, 84)
            for k in range(L):
                cb.note(t + k, 0.36, root if k == 0 or L == 4 and k == 1 else mid[0], 108 if k == 0 else 84)
                if k >= L - 2:
                    ma.chord(t + k, 0.24, mid, 96)
            for e in ((0, 1) if L == 4 else (0,)):
                tm.note(t + e, 0.8, drum(root), 92)
                bd.note(t + e, 0.8, 'C2', 88)
        elif b in bars(49, 56):
            for i in range(L * 2):
                if i % 2 == 0 and i:
                    ma.chord(t + i * 0.5, 0.24, mid, 98)
            cb.note(t, 0.4, root, 108)
            tm.note(t, 0.8, drum(root), 88)
            bd.note(t, 0.8, 'C2', 84)
        elif b in bars(57, 62):
            for i, k in enumerate(order):
                p = cells[k]
                m2.note(t + i * 0.5, 0.26, p if p < 80 else p - 12, 102 if k % 3 == 0 else 78)
            cb.note(t, 0.4, root, 104)
            for k in range(1, L):
                cb.note(t + k, 0.32, mid[0], 80)
            tm.note(t, 0.8, drum(root), 84)
        else:
            for k in range(1, 3):
                ma.chord(t + k, 0.24, mid[1:], 84)
    sing(xy, 49, DANCE, 84, legato=0.5, to=57, up=12)
    for e in (3, 3.5):  # even the kettledrum knows the words
        tm.note(bar(64) + e, 0.45, 'A2', 66)
    tb = {'mach': (-0.25, 0.5), 'thump': (0, 0.95), 'pat': (0.2, 0.5), 'spoolh': (0.45, 0.5), 'spooll': (-0.45, 0.5), 'snip': (0.4, 0.35)}
    dr = []

    def kit(a, z, three, two=None, four=None):
        for b in bars(a, z):
            pat = {3: three, 2: two or {k: v[:len(v) * 2 // 3] for k, v in three.items()}, 4: four or {k: v[:len(v) // 3] + v for k, v in three.items()}}[LEN[b - 1]]
            dr.extend(grid(pat, bar(b), 1, LEN[b - 1], tb))
    kit(1, 8, {'mach': 'x-o-o-', 'thump': 'x.....', 'spoolh': '..x...', 'spooll': '....x.'})
    kit(9, 16, {'mach': 'xoxoxo', 'thump': 'X.....', 'spoolh': '..x...', 'spooll': '....x.', 'snip': '...o..'})
    kit(17, 24, {'mach': 'o-o-o-', 'thump': 'o.....'})
    kit(25, 30, {'mach': 'xoxoxo', 'thump': 'x..x..'})
    kit(32, 47, {'mach': 'xoxoxo', 'thump': 'X.....', 'pat': '..x.x.', 'snip': '...o.o'})
    kit(49, 56, {'mach': 'xooxoo', 'thump': 'X..x..', 'spoolh': '..x...', 'spooll': '....x.', 'pat': '..x.x.'})
    kit(57, 62, {'mach': 'xoxoxo', 'thump': 'X.....', 'pat': '..x.x.'})
    kit(63, 64, {'mach': 'x-o-o-', 'spoolh': '..x...', 'spooll': '....x.'})
    dr += [(bar(31) + e, 'thump', 1.0, 0) for e in (0, 1)] + [(bar(31) + 2 + k * 0.25, 'mach', 0.3 + 0.04 * k, -0.25) for k in range(8)]
    dr += [(bar(b + 1) - 0.7, 'tape', 0.6, 0.3) for b in (6, 23, 47, 54, 62)] + [(bar(48), 'deep', 1.0, 0.0)]
    dr += [(bar(b) + 2.05 + k * 0.13, 'btnl', 0.16 + 0.05 * k, -0.6 + 0.3 * k) for b in (50, 52) for k in range(5)]  # a bow; buttons
    c.perc('drive', dr, gain=0.0, send=0.1)
    return even_touch(tidy(c))


if __name__ == '__main__':
    c = build()
    r = c.render()
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), {a: float(b) for a, b in spectrum(y).items()})
    print('all', round(lufs(c.crop(sum(r.values()))), 1), round(c.seconds, 1), 's')
    balance(c)
