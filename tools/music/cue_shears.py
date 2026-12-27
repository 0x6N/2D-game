"""THEN GO (the shears; last boss but one). Two blades, one pivot. Two people saying the same thing, one beat apart.

7/8 at 168, F minor. The tune is a strict canon in octaves at the distance of one crotchet: violin on the left, viola on the
right, all 233 notes of it. It is the same line, so they are never wrong; they are just never together.

  * the words are the first two notes: C | A flat, up a sixth, then - GO. (All through the Kitchen somebody has been trying to say
    them: A | F, cut off by the clock.) The rest of the Stitch comes tumbling after, over the lament, F E flat D flat C.
  * the scissors speak it too: open on 'then', shut on 'go', left blade for the leader, right blade for the answer.
  * A  1-8    the violin leads.   A' 9-16  the viola interrupts and leads. The voices climb through F, A flat and B minor to a D (the way
              out was always there) while the bass goes the other way. Every eight bars the band stops dead and somebody makes one long cut:
              it starts in the left hand and, being a canon in octaves, finishes in the right without a join.
  * B 17-28   the pivot. The answer turns to contrary motion: a mirror image, still strict, still one beat late. One note stands still (C) and
              the two blades open round it, until the theme itself turns out to be a pair of blades: open a sixth, run back to the screw.
              Then a fourth higher. Then only the two words, snip, snip, round one single C. The shutting is done in the one
              scale that is its own reflection: C D flat E F G A flat B.
  * C 29-40   the collapse. The floor goes down by semitones, F E E flat D D flat C B B flat A, and the canon falls down the stairs with it.
  * 41        the first voice stops. The second catches up. A | F: both of them, same note, same octave, in the middle.
  * 42        nothing.
  * D 43-50   the F has not moved, but the floor has: it is the third of D minor now. Violin and viola in unison, Nell's Lullaby. A bar of
              3/4 with a catch in its breath is 7/8. (The kitchen clock is still going, one a second, and does not fit.)
              It stops on the C sharp, as always, and the bird, for once, comes in in exactly the right place.
  * E 51-56   But by then one of them is late again.

Stems: base (always), tune (the canon), drive (when it is hot)."""
from lib import *
from themes import *
from perc import grid

BPM = 168
BARS = 56
METER = 3.5
UPBEAT = 1.25  # seconds before bar 1 where the fight comes in: one long cut, and then 'then'
KEY = 'Fm'
BEATS = BARS * METER        # 196 crotchets, seventy seconds to the sample


def bar(b, q=0.0):
    """Bars from 1, quavers from 0."""
    return (b - 1) * METER + q / 2


def line(s):
    """'C5 Ab5:1.5! G5' - a bare name is a quaver."""
    return ' '.join(x if ':' in x else x.rstrip('!') + ':0.5' + '!' * x.endswith('!') for x in s.split())


def slash(s):
    """'E6 Db6 ...' - bare names, but a blade through cloth: semiquavers. Each beat falls an octave, so the second voice, an octave down and a
    beat late, picks the cut up exactly where the first one has got to, and carries it across from left to right."""
    return ' '.join(x + ':0.25' + '!' * (i == 0) for i, x in enumerate(s.split()))


def name(m):
    return f"{['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][m % 12]}{m // 12 - 1}"


def pivot(p, steps):
    """One note stands still and the blade opens away from it."""
    return ' '.join(f'{p} {name(n(p) + s)}' for s in steps)


# ---------------------------------------------------------------- the line. There is only one; the second voice is the first voice, late.
OPEN = [1, 2, 3, 4, 5, 7, 8, 9, 10, 12]
FALL = "Ab5:1.5! G5 F5 Eb5 Bb4  G5:1.5! F5 Eb5 Db5 Ab4  F5:1.5! Eb5 Db5 C5 G4  E5:1.5! G5 Bb5 C6 C5 "
A = line(FALL + "F5:1.5! G5 Ab5 C6 Eb5  Ab5:1.5! Bb5 C6 Db6 F5  Bb5:1.5! C6 Db6 Bb5 G5 " + slash("E6 C#6 Bb5 G5 E5 C#5 Bb4 G4") + " r:1")
A_ = line("C5 " + FALL + "F5:1.5! C6 Bb5 Ab5 Eb5  Ab5:1.5! Eb6 Db6 B5 F#5  B5:1.5! F#6 E6 D6 A5 " + slash("D6 B5 Ab5 F5 D5 B4 Ab4 F4"))
B1 = line(pivot('C5', OPEN) + " C5  Ab5:1.5! G5 E5 C#5 C5")
B2 = line(pivot('F5', OPEN) + " F5  C#6:1.5! C6 A5 F#5")
B3 = line("C5 Ab5:1! r:2  C5 B5:1! r:2  C5 C6:1! r:2  C5 E6:1! r:2")
C = line("C5  Ab5:1.5! G5 F5 E5 C5  Bb5:1.5! G5 E5 C5 Bb4  Gb5:1.5! F5 Eb5 D5 Bb4  Ab5:1.5! F5 D5 Bb4 Ab4  E5:1.5! Eb5 C#5 C5 Ab4  F#5:1.5! Eb5 C5 Ab4 F#4  "
         "D5:1.5! C#5 B4 Bb4 F#4  E5:1.5! C#5 Bb4 F#4 E4  C#5:1.5! Bb4 A4 G4 A4  F5:1.5! E5 C#5 A4 A4  F5:1.5!")
E = line("A4  A5:1.5! G5 F5 E5 D5  C6:1.5! Bb5 A5 D5 D5  Bb5:1.5! G5 D5 G5 F5  Db6:1.5! Bb5 F5 Bb5 G5  E6:1.5! Db6 C6 Bb5 G5 " + slash("G6 E6 C#6 Bb5 G5 E5 C#5 Bb4") + " r:1 C5")
# bar, quaver, line, who goes first, and (B) the pivot of the mirror and how far below it the reflection lies
LEAD = [(1, 0, A, 'violin', None), (8, 6, A_, 'viola', None), (17, 0, B1, 'violin', ('C5', 12)), (21, 0, B2, 'violin', ('F5', 12)), (24, 6, B3, 'violin', ('C5', 0)),
        (28, 6, C, 'violin', None), (50, 6, E, 'violin', None)]
SLASH = (8, 16, 56)         # everybody else stops and watches

# harmony, one chord to the bar: bass, then the plucked chord
V = {
    'Fm': ('F2', 'Ab3 C4 F4'), 'Eb7': ('Eb2', 'G3 Bb3 Db4'), 'Db': ('Db2', 'Ab3 C#4 F4'), 'Dbmaj7': ('Db2', 'Ab3 C4 F4'), 'C7': ('C2', 'G3 Bb3 E4'), 'Ab': ('Ab2', 'Ab3 C4 Eb4'), 'Bbm': ('Bb2', 'Bb3 Db4 F4'), 'C7b9': ('C3', 'G3 Bb3 Db4'),
    'Ab/C': ('C3', 'Ab3 C4 Eb4'), 'Bbm/Db': ('C#3', 'Bb3 C#4 F4'), 'Abm/Eb': ('Eb2', 'Ab3 B3 Eb4'), 'Bm/D': ('D2', 'B3 D4 F#4'), 'Bdim7': ('B1', 'Ab3 B3 F4'), 'F': ('F2', 'F3 A3 C4'), 'Gb': ('F#2', 'F#3 Bb3 C#4'),
    'C7/E': ('E2', 'G3 Bb3 C4'), 'Ebm': ('Eb2', 'Gb3 Bb3 Eb4'), 'Bb7/D': ('D2', 'F3 Ab3 Bb3'), 'C#m': ('C#2', 'E3 Ab3 C#4'), 'G#7/C': ('C2', 'Eb3 F#3 Ab3'), 'Bm-': ('B1', 'D3 F#3 B3'), 'F#7/Bb': ('Bb1', 'E3 F#3 C#4'),
    'A7': ('A1', 'E3 G3 C#4'), 'Am7': ('A1', 'E3 G3 C4'), 'Dm': ('D2', 'F3 A3 D4'), 'C': ('C2', 'E3 G3 C4'), 'Bb': ('Bb1', 'D3 F3 Bb3'), 'D7/F#': ('F#2', 'A3 C4 D4'), 'D7': ('D2', 'F#3 C4 D4'), 'Gm': ('G2', 'G3 Bb3 D4'), 'Gm7b5': ('G2', 'G3 Bb3 Db4'), 'C7b9/E': ('E2', 'G3 Bb3 Db4'),
}
PC = {
    'Fm': 'F Ab C', 'Eb7': 'Eb G Bb Db', 'Db': 'Db F Ab', 'Dbmaj7': 'Db F Ab C', 'C7': 'C E G Bb', 'Ab': 'Ab C Eb', 'Bbm': 'Bb Db F', 'C7b9': 'C E G Bb Db', 'C7b9/E': 'C E G Bb Db', 'Ab/C': 'Ab C Eb', 'Bbm/Db': 'Bb Db F', 'Abm/Eb': 'Ab B Eb', 'Bm/D': 'B D F#', 'Bm-': 'B D F#',
    'Bdim7': 'B D F Ab', 'F': 'F A C', 'Gb': 'Gb Bb Db', 'C7/E': 'C E G Bb', 'Ebm': 'Eb Gb Bb', 'Bb7/D': 'Bb D F Ab', 'C#m': 'C# E Ab', 'G#7/C': 'Ab C Eb F#', 'F#7/Bb': 'F# Bb C# E', 'A7': 'A C# E G', 'Am7': 'A C E G', 'Dm': 'D F A', 'C': 'C E G', 'Bb': 'Bb D F',
    'D7/F#': 'D F# A C', 'D7': 'D F# A C', 'Gm': 'G Bb D', 'Gm7b5': 'G Bb Db F',
}
CH = ['Fm', 'Eb7', 'Db', 'C7', 'Fm', 'Ab/C', 'Bbm/Db', 'C7b9'] + ['Fm', 'Eb7', 'Db', 'C7', 'Fm', 'Abm/Eb', 'Bm/D', 'Bdim7'] \
    + ['C'] * 4 + ['F'] * 4 + ['C'] * 4 \
    + ['Fm', 'C7/E', 'Ebm', 'Bb7/D', 'C#m', 'G#7/C', 'Bm-', 'F#7/Bb', 'A7', 'A7', 'A7', 'A7'] + ['Dm', 'Dm'] \
    + ['Dm', 'Dm', 'C', 'C', 'Bb', 'Bb', 'Am7', 'A7'] + ['Dm', 'D7/F#', 'Gm', 'Gm7b5', 'C7', 'C7b9/E']
# On the last two quavers both blades are already in the next bar's chord, so the plucked chords go with them.
TURN = {1: 'Eb7', 2: 'Db', 3: 'Dbmaj7', 5: 'C7', 6: 'Bbm', 7: 'C7', 8: 'C7', 9: 'Eb7', 10: 'Db', 11: 'Dbmaj7', 20: 'Db', 24: 'Gb', 29: 'C7/E', 31: 'Bb7/D', 33: 'G#7/C', 35: 'F#7/Bb', 51: 'A7', 52: 'D7', 56: 'C7'}
# ... and the bass walks there, two quavers' warning in every bar.
WALK = {1: 'G2 F2', 2: 'F2 Eb2', 3: 'Eb2 C#2', 4: 'D2 E2', 5: 'G2 Bb2', 6: 'Bb2 C3', 7: 'G2 B2', 8: 'G2 E2', 9: 'G2 F2', 10: 'F2 Eb2', 11: 'Eb2 C#2', 12: 'D2 E2', 13: 'Ab2 F2', 14: 'B1 C#2', 15: 'F#2 D2', 16: 'D2 B1',
        20: 'C#2 E2', 24: 'F#2 C#2', 29: 'G2 F2', 30: 'C2 D2', 31: 'F2 Eb2', 32: 'Bb1 C2', 33: 'Eb2 C#2', 34: 'Ab1 Bb1', 35: 'C#2 B1', 36: 'F#1 Ab1', 51: 'E2 D2', 52: 'D2 F#2', 53: 'F2 F#2', 54: 'F2 C#2', 55: 'G2 F2', 56: 'C2 E2'}
CHORD_MAP = [[i * METER, sorted(n(p + '4') % 12 for p in PC[q].split()), n(V[q][0]) % 12] for i, q in enumerate(CH)]


def tone(q, lo, want):
    """The note of chord q (not below lo) nearest to the one you wished for."""
    return min((p for p in range(lo, 72) if p % 12 in {n(x + '4') % 12 for x in PC[q].split()}), key=lambda p: abs(p - want))


# ---------------------------------------------------------------- players who breathe (as in cue_kitchen)
SPEAK = dict(violin=22, vfast=50, viola=38, vafast=66, horns=26, trombone=22, tuba=52, cfast=66, bfast=130, bpizz=30, cslow=130, bslow=150, vaslow=80, ctrem=45)
FLAGS = '~!.<>/'


def sing(tr, t, seq, vel=80, legato=0.97, shape=None, bite=115):
    """Track.line for the solo and section presets, which ignore key velocity: every note's dynamics are drawn on the
    expression controller instead (bite only sharpens the attack). Flags: ! accent, ~ slur, . short, < grow, > fade, / cut dead."""
    items = [(q.split(':')[0], float(q.split(':')[1].rstrip(FLAGS)), q.split(':')[1]) for q in seq.split()]
    total, at = sum(i[1] for i in items), 0.0
    for name, dur, raw in items:
        if name != 'r':
            fl, s = raw[len(raw.rstrip(FLAGS)):], (t + at) % BEATS
            v = vel * (shape(at / total) if shape else 1) * (1.1 if '!' in fl else 1)
            ln = dur * 0.55 if '.' in fl else dur + 0.05 if '~' in fl else dur if '/' in fl else dur * legato
            k = 0.0
            while k < min(ln, dur) - 1e-6:
                x = k / ln
                e = 0.5 + 0.62 * x if '<' in fl else 1.04 - 0.62 * x if '>' in fl else 0.88 + 0.17 * np.sin(np.pi * min(1, 0.12 + x * 1.05)) if dur >= 1 else 1.0
                if '!' in fl:
                    e *= 1 + 0.16 * np.exp(-k / 0.3)
                if '/' in fl:
                    e *= min(1, (ln - k) / 0.12)
                tr.cc.append((s + k + tr.delay, 11, int(max(0, min(127, 96 * v * e / 80)))))
                k += 0.05
            if '/' in fl:
                tr.cc.append((s + ln + tr.delay, 11, 0))
            tr.note(s, ln, name, bite)
        at += dur
    return tr


def build():
    c = Cue('shears', BPM, BEATS, space='room', seed=11)
    assert len(CH) == BARS and all(abs(sum(float(x.split(':')[1].rstrip(FLAGS)) for x in s.split()) - k) < 1e-6 for s, k in [(A, 27.5), (A_, 27), (B1, 14), (B2, 13.5), (B3, 14), (C, 37), (E, 21.5)])
    seat = lambda stem, inst, **k: c.track(stem, inst, delay=-SPEAK.get(inst, 0) / 1000 * BPM / 60, **k)
    grow = lambda x: 0.72 + 0.42 * x
    root = lambda b: n(V[CH[b - 1]][0])
    voices = lambda b: [n(p) for p in V[CH[b - 1]][1].split()]
    # ================================================================ tune: two blades
    v1, v2 = seat('tune', 'violin', gain=-3, pan=-0.66, send=0.2, human=0.006), seat('tune', 'vfast', gain=-2.3, pan=-0.55, send=0.2, human=0.006)
    a1, a2 = seat('tune', 'viola', gain=-3, pan=0.66, send=0.2, human=0.006), seat('tune', 'vafast', gain=-3, pan=0.55, send=0.2, human=0.006)
    p1, p2 = seat('tune', 'mandolin', gain=-9, pan=-0.66, send=0.12, human=0.003), seat('tune', 'mandolin', gain=-9, pan=0.66, send=0.12, human=0.003)
    how = [(1, 90), (5, 86), (8, 98), (9, 92), (13, 92), (16.9, 100), (17, 54), (19.9, 90), (20, 98), (20.9, 82), (21, 60), (23.9, 96), (24, 102), (24.7, 88), (25, 94), (28.8, 106), (29, 106), (36.9, 102), (37, 94), (40, 102), (50.8, 66), (53, 80), (57, 98)]
    loud = lambda t: float(np.interp(t / METER + 1, *zip(*how)))       # how loud they are speaking, by bar
    for b, q, s, first, mirror in LEAD:
        for who, late in [(first, 0.0), ('viola' if first == 'violin' else 'violin', 1.0)]:
            t = bar(b, q) + late
            for x in s.split():
                note, d = x.split(':')
                if note != 'r':
                    p = n(note)
                    if who == 'viola':
                        p = 2 * n(mirror[0]) - p - mirror[1] if mirror else p - 12
                    v = loud(t % BEATS)
                    cut = d.startswith('0.25')          # a slash is left to ring
                    for tr in ((v1, v2) if who == 'violin' else (a1, a2)):
                        sing(tr, t, f'{name(p)}:{d}', v, legato=1.8 if cut else 0.88)
                    if 55 <= p <= 90:       # steel, only where steel goes
                        (p1 if who == 'violin' else p2).note(t % BEATS, 0.4 if cut else 0.3, p, v * (1.12 if cut else 0.98 if '!' in d else 0.8))
                t += float(d.rstrip(FLAGS))
    # bar 41. And then one voice, because there was only ever one. (human=0: for ten bars they are exactly together)
    both = [seat('tune', 'violin', gain=0.3, pan=-0.05, send=0.3, human=0, hi=3800), seat('tune', 'viola', gain=-0.7, pan=0.05, send=0.3, human=0, hi=3800)]  # (nobody is sharpening anything, for once)
    for tr in both + [seat('tune', 'vfast', gain=-1, pan=0, send=0.3, human=0)]:
        sing(tr, bar(40, 6), "A4:0.5! F5:1!/", 108, legato=1.0)
    hit = seat('tune', 'mandolin', gain=-6, pan=0, send=0.2, human=0)
    hit.note(bar(40, 6), 0.4, 'A4', 112).note(bar(41), 0.8, 'F5', 120)
    for tr in both:
        sing(tr, bar(43), "r:1 A4:2.5~ F5:3.5~ E5:1~ G4:2.5~ E5:3.5~ D5:1~ F4:2.5~ D5:3.5~ C5:1~ E4:2.5~ C#5:3>", 66, shape=lambda x: 0.9 + 0.2 * np.sin(np.pi * x), bite=60)
    # ================================================================ base: something with a hinge
    pno = seat('base', 'piano', gain=-2, pan=0, send=0.1, human=0.004, vel_human=4)
    db_ = seat('base', 'bpizz', gain=-3.5, pan=0.1, send=0.12, human=0.004)
    tek = seat('base', 'vapizz', gain=-6.5, pan=-0.24, send=0.18, human=0.004)
    wire = seat('base', 'mandolin', gain=-11, pan=0.24, send=0.16, human=0.004)
    run = seat('base', 'cpizz', gain=-3, pan=0.34, send=0.16, human=0.004)
    lam = seat('base', 'cslow', gain=-8, pan=0.22, send=0.3)
    low = seat('base', 'bslow', gain=-9, pan=0.08, send=0.2)
    inn = seat('base', 'vaslow', gain=-12, pan=-0.12, send=0.35)
    dance = [b for b in range(1, 57) if b <= 16 or b in (20, 24) or 29 <= b <= 36 or b >= 51]
    soft = {51: 0.66, 52: 0.72, 53: 0.8, 54: 0.86}
    for b in dance:             # dum . . tek . tek .
        r, ch, then, f = root(b), voices(b), TURN.get(b, CH[b - 1]), soft.get(b, 1.0)
        ch2, (w1, w2) = [n(p) for p in V[then][1].split()], WALK[b].split()
        if b not in (51, 52):
            pno.chord(bar(b), 0.85, [r - 12, r] if r - 12 >= 21 else [r], 96 * f)
        db_.note(bar(b), 0.8, r, 92 * f).note(bar(b, 6), 0.42, w2, 80 * f)
        if b not in SLASH:
            db_.note(bar(b, 5), 0.42, w1, 76 * f)
        if b in SLASH:
            continue
        for q, v, notes in [(3, 80, ch), (5, 72, ch2)]:
            tek.chord(bar(b, q), 0.35, notes if b > 4 else notes[1:], (v if b > 4 else v - 12) * f)
            if b > 8:
                wire.chord(bar(b, q), 0.35, [p for p in notes[1:] if p >= 55], (v + 4) * f)
        if 5 <= b <= 16 or 33 <= b <= 36 or b >= 54:
            for q, p in enumerate([tone(CH[b - 1], 36, 48), ch[0], ch[1], ch[2], ch[1], ch2[1], tone(CH[b % BARS], 36, 52)]):
                run.note(bar(b, q), 0.4, p, (84 if q in (0, 3, 5) else 64) * f)
    # B, by itself: the screw in the bass, the two blades above it, each beat a little further apart
    for b0, k in [(17, 0), (21, 5)]:
        for j in range(11):
            t, v = bar(b0) + j, 58 + 3.4 * j
            pno.chord(t, 0.6, [24 + k, 36 + k], v)
            db_.note(t, 0.6, 36 + k, v)
            if j < 10:
                two = [60 + k + OPEN[j]] + ([60 + k - OPEN[j - 1]] if j else [])
                pno.chord(t + 0.5, 0.3, two, v - 8)
                tek.chord(t + 0.5, 0.3, two, v - 4)
        sing(low, bar(b0), f"{name(36 + k)}:10<", 72)
    for i, (up_, dn) in enumerate([('Ab4', 'E4'), ('B4', 'C#4'), ('C5', 'C4'), ('E5', 'Ab3')]):      # snip, snip
        for q, p in [(0, up_), (2, dn)]:
            pno.chord(bar(25 + i, q), 0.7, ['C1', 'C2', p], 96 + 4 * i)
            tek.note(bar(25 + i, q), 0.4, p, 96 + 4 * i)
            db_.note(bar(25 + i, q), 0.6, 'C2', 96 + 4 * i)
    # C: the stairs
    for b in range(29, 40):
        sing(lam, bar(b), f"{name(root(b) + 12)}:3.5!>", 92)
    for j in range(11):         # bars 37-39: the dominant of somewhere else
        t, v = bar(37) + j, 84 + 2 * j
        pno.chord(t, 0.6, ['A0', 'A1'], v)
        db_.note(t, 0.6, 'A1', v)
        if j < 10:
            tek.chord(t + 0.5, 0.3, ['G3', 'C#4'], v - 14)
    for tr, p, q in [(pno, ('A1', 'A2', 'A3'), ('F1', 'F2', 'F3')), (db_, ('A1',), ('F2',)), (tek, ('A3', 'A4'), ('F3', 'F4'))]:
        tr.chord(bar(40, 6), 0.4, p, 96).chord(bar(41), 0.7, q, 106)
    # bar 43: the floor has moved
    sing(low, bar(43), "D2:7 C2:7 Bb1:7 A1:7>", 70, bite=60)
    sing(lam, bar(43), "D3:7 C3:7 Bb2:7 A2:7>", 70, bite=60)
    for i, ps in enumerate(['F3 A3', 'E3 G3', 'D3 F3', 'E3 G3']):
        inn.chord(bar(43 + 2 * i), 6.95, ps.split(), 70)
    inn.swell(bar(43), bar(47), 40, 84).swell(bar(47), bar(51), 84, 56)
    # bar 50. She has stopped on the C sharp, where she always stops, and for once the bird comes in in the right place.
    bird = seat('base', 'flute', gain=-9, pan=0.6, send=0.6, human=0.006)
    bird.cc.append((bar(50), 11, 92))
    bird.note(bar(50, 1), 0.46, 'D6', 80).note(bar(50, 2), 0.46, 'G6', 80).note(bar(50, 3), 0.12, 'A6', 80).note(bar(50, 3.24), 1.3, 'E6', 80)
    bird.swell(bar(50, 3.4), bar(50, 5.8), 92, 24)
    SN = 0.044 * BPM / 60       # the scissors take 44 ms to shut; start early so that they shut on time
    cuts = []
    for b in [b for b in dance if b not in (20, 24)] + [20, 24, 37, 38, 39]:
        f, side = {51: 0.5, 52: 0.6, 53: 0.7, 54: 0.8}.get(b, 1.0), 0.6 if 9 <= b <= 16 else -0.6
        cuts += [(bar(b) - 0.5, 'snipo', 0.5 * f, side), (bar(b) - SN, 'snip', 0.95 * f, side), (bar(b, 1), 'snipo', 0.45 * f, -side), (bar(b, 2) - SN, 'snip', 0.8 * f, -side)]
        if b in SLASH:
            cuts += [(bar(b, 0.4), 'zipd', 0.5, side), (bar(b, 2.4), 'zipd', 0.5, -side)]
        else:
            cuts += [(bar(b, 3), 'thim', 0.36 * f, 0.1), (bar(b, 5), 'thim', 0.30 * f, -0.1)]
    for b0 in (17, 21):         # B: the sound of the blades opens too, left and right
        for j in range(10):
            cuts += [(bar(b0) + j + 0.5 - 0.06, 'snipo', 0.34 + 0.05 * j, (-1) ** (j + 1) * (0.08 + 0.085 * j)), (bar(b0) + j, 'thim', 0.16 + 0.02 * j, 0)]
    for i in range(4):
        cuts += [(bar(25 + i, -1), 'snipo', 0.6, -0.8), (bar(25 + i) - SN, 'snip', 1.0 + 0.05 * i, -0.8), (bar(25 + i, 1), 'snipo', 0.6, 0.8), (bar(25 + i, 2) - SN, 'snip', 1.0 + 0.05 * i, 0.8)]
    cuts += [(bar(40, 1), 'snipo', 0.4, -0.4), (bar(40, 3), 'snipo', 0.6, 0.3), (bar(40, 5), 'snipo', 0.8, -0.1), (bar(41) - SN, 'snip', 0.95, 0), (bar(41) - SN + 0.01, 'snip', 0.7, 0), (bar(41), 'spooll', 0.8, 0)]
    clock = [(sec * BPM / 60, 'spoolh' if sec % 2 == 0 else 'spool', 0.48, 0.5) for sec in range(53, 63)]       # still going, in the kitchen
    c.perc('base', cuts + clock, gain=-2, send=0.12)
    # ================================================================ drive
    cs = seat('drive', 'cfast', gain=-4.5, pan=0.26, send=0.14, human=0.005)
    bs = seat('drive', 'bfast', gain=-5.5, pan=0.1, send=0.1, human=0.005)
    tb = seat('drive', 'trombone', gain=-5.5, pan=0.2, send=0.25, human=0.006)
    tu = seat('drive', 'tuba', gain=-5.5, pan=0.12, send=0.2, human=0.006)
    hn = seat('drive', 'horns', gain=-6.5, pan=-0.25, send=0.35, human=0.008)
    tp = seat('drive', 'timpani', gain=-8.5, pan=-0.1, send=0.3, human=0.004)
    bd = seat('drive', 'bigdrum', gain=-5, pan=0, send=0.3, human=0)
    ca = seat('drive', 'castanets', gain=-9.5, pan=0.4, send=0.2, human=0.004)
    te = seat('drive', 'ctrem', gain=-9, pan=0.2, send=0.3)
    for b in dance:
        r = root(b)
        hi, w1, w2 = [p + 12 if p < 41 else p for p in [r] + [n(p) for p in WALK[b].split()]]
        f = {51: 66, 52: 72, 53: 78, 54: 84, 55: 90, 56: 98}.get(b, 93 if b >= 29 else 88 if b <= 8 else 92)
        if b in SLASH:
            sing(cs, bar(b), f'{name(hi)}:0.8!/ r:2.2 {name(w2)}:0.5!', f, legato=0.85)
            sing(bs, bar(b), f'{name(r)}:0.8!/ r:2.2 {WALK[b].split()[1]}:0.5!', f, legato=0.85)
            tp.note(bar(b), 0.9, 'C3' if b != 16 else 'F2', 100).note(bar(b, 6), 0.4, 'C3', 88)
            if b == 16:
                sing(tu, bar(b), f'{name(r)}:0.8!/', f)
                sing(tb, bar(b), f'{name(r + 12)}:0.8!/', f)
            continue
        if b <= 4 or b in (51, 52):
            sing(cs, bar(b), f'{name(hi)}:0.5! r:1 {name(hi)}:0.5. r:0.5 {name(w1)}:0.5. {name(w2)}:0.5.', f, legato=0.85)
        else:
            sing(cs, bar(b), ' '.join(f"{name(p)}:0.5{'!' if q in (0, 3, 5) else ''}" for q, p in enumerate([hi] * 5 + [w1, w2])), f, legato=0.8)
        sing(bs, bar(b), f'{name(r)}:1.5! {name(r)}:1! {WALK[b].split()[0]}:0.5! {WALK[b].split()[1]}:0.5', f, legato=0.8)
        if 9 <= b <= 16 or 29 <= b <= 36 or b in (20, 24):
            sing(tu, bar(b), f"{name(r)}:1.5!> r:2", f, legato=0.9)
            sing(tb, bar(b), f"{name(r + 12)}:1.5!> {name(r + 12)}:0.5. r:0.5 {name(w1 if w1 >= 40 else w1 + 12)}:0.5. r:0.5", f - 4, legato=0.9)
        for q, chord, v in [((0,), CH[b - 1], 100), ((5, 6), TURN.get(b, CH[b - 1]), 78)]:       # two drums, F and C, when the harmony lets them
            drum = [p for k, p in (('F', 'F2'), ('C', 'C3')) if k in PC[chord].split()]
            for x in q if drum else ():
                tp.note(bar(b, x), 0.9 if x == 0 else 0.4, drum[0], v if b < 51 else v * (0.55 + 0.075 * (b - 50)))
    # A': something growing, a step at a time, under the quarrel
    sing(hn, bar(9), "Ab3:2.5< Bb3:3.5< C#4:3.5< r:1 E4:3.5< F4:3.5< Ab4:3.5< B4:3.5< D5:0.9!/", 88, shape=lambda x: 0.8 + 0.25 * x)
    # B: a pedal, a roll; then the blades against the drums
    for b0, p, d in [(17, 'C3', 10.0), (21, 'F2', 10.0), (25, 'C3', 14.0)]:
        te.chord(bar(b0), d, [n(p) if n(p) < 48 else n(p) - 12, n(p)], 90)
        te.swell(bar(b0), bar(b0) + d - 0.1, 30 if d == 10 else 44, 122)
        if d == 10:
            for j in range(10):
                tp.note(bar(b0) + j, 0.8, p, 48 + 5 * j)
    for i, beats in enumerate([(3, 4, 5), (3, 4, 5), (3, 4, 4.5, 5, 5.5), (3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5)]):
        for q in beats:
            tp.note(bar(25 + i, q), 0.4, 'C3', 80 + 6 * i + 3 * (q - 3))
        for q in (0, 2):
            sing(tb, bar(25 + i, q), 'C3:0.7!/', 88 + 3 * i)
            sing(tu, bar(25 + i, q), 'C2:0.7!/', 88 + 3 * i)
    # C: the pivots, two bars each, while everything else goes downstairs
    sing(hn, bar(29), "C4:7!> Bb3:7!> Ab3:7!> F#3:7!> A3:10.5<", 86)
    sing(tb, bar(37), "A2:3.5!> A2:3.5!> A2:3.5!>", 92)
    sing(tu, bar(37), "A1:3.5!> A1:3.5!> A1:3.5!>", 92)
    te.chord(bar(37), 13, ['A2', 'A3'], 90)
    te.swell(bar(37), bar(40, 6) - 0.05, 40, 127).cc.append((bar(40, 6), 11, 0))
    for j in range(11):
        tp.note(bar(37) + j, 0.8, 'A2', 70 + 3 * j)
    for j in range(24):
        tp.note(bar(40) + j * 0.125, 0.12, 'A2', 50 + 2.6 * j)
    for tr, a, f in [(hn, 'A3', 'F4'), (tb, 'A2', 'F3'), (tu, 'A1', 'F2'), (cs, 'A2', 'F3'), (bs, 'A1', 'F2')]:
        sing(tr, bar(40, 6), f"{a}:0.5! {f}:0.9!/", 110, legato=1.0)
    tp.note(bar(40, 6), 0.4, 'A2', 112).note(bar(41), 0.9, 'F2', 124)
    for b, v in [(1, 80), (9, 90), (20, 104), (24, 108), (29, 112), (41, 116)]:
        bd.note(bar(b), 1, 'C2', v)
    # D: hardly there
    te.chord(bar(43), 7, ['D3', 'A3'], 80).chord(bar(45), 7, ['C3', 'G3'], 80).chord(bar(47), 7, ['Bb2', 'F3'], 80).chord(bar(49), 6.9, ['A2', 'E3'], 80)
    te.swell(bar(43), bar(47), 22, 52).swell(bar(47), bar(51), 52, 40)
    # E
    sing(hn, bar(51), "A3:7< Bb3:3.5< C#4:3.5< E4:3.5< G4:0.9!/", 84, shape=grow)
    T = {'mach': (-0.2, 0.5), 'thump': (0, 0.95), 'pat': (0.16, 0.6), 'btn': (-0.45, 0.4)}
    ev = grid({'mach': 'X-o-o-X-o-X-oo', 'thump': 'X.........o...', 'pat': '......x...x...'}, 0, 7, METER, T)
    ev += grid({'mach': 'X-o-o-X-o-X-oo', 'thump': 'X.....o...x.o.', 'pat': '......X...X...', 'btn': '..o.o...o...o.'}, bar(9), 7, METER, T)
    for b0 in (17, 21):
        ev += [(bar(b0) + j * 0.5, 'mach', 0.16 + 0.03 * j, -0.2) for j in range(20)] + [(bar(b0) + j, 'thump', 0.3 + 0.06 * j, 0) for j in range(10)]
    for i in range(4):
        ev += [(bar(25 + i, q), 'thump', 1.0, 0) for q in (0, 2)] + [(bar(25 + i, q), 'pat', 0.4 + 0.08 * i, 0.16) for q in (3, 4, 5)]
        ev += [(bar(25 + i, 3 + k * (0.5 if i > 1 else 1)), 'mach', 0.3 + 0.06 * i + 0.02 * k, -0.2) for k in range(8 if i > 1 else 4)]
    for b in (20, 24):
        ev += grid({'mach': 'X-o-o-X-o-X-oo', 'thump': 'X.....X...X.X.', 'pat': '......X...X...'}, bar(b), 1, METER, T)
    ev += grid({'mach': 'Xoo-ooXoo-Xooo', 'thump': 'X.....x...X.o.', 'pat': '......X...X...', 'btn': '..o.o...o...o.'}, bar(29), 8, METER, T)
    ev += [(bar(37) + j, 'thump', 0.7 + 0.03 * j, 0) for j in range(11)] + [(bar(37) + j * 0.25, 'mach', 0.2 + 0.006 * j, -0.2) for j in range(48)] + [(bar(40, 6) - 0.95, 'zipu', 0.7, 0)]
    ev += [(bar(41), 'thump', 0.95, 0), (bar(41), 'deep', 0.8, 0)]
    ev += [(bar(b, q), 'deep', 0.34 - 0.1 * (q > 0), 0) for b in range(43, 51) for q in (0, 3)]
    for i in range(5):
        ev += [(t, a, v * (0.4 + 0.12 * i), p) for t, a, v, p in grid({'mach': 'X-o-o-X-o-X-oo', 'thump': 'X.........x...', 'pat': '......x...x...'}, bar(51 + i), 1, METER, T)]
    ev += [(bar(b), 'thump', 1.0, 0) for b in SLASH] + [(bar(b, 5 + 0.5 * k), 'pat', 0.4 + 0.14 * k, 0.16 - 0.1 * k) for b in (8, 56) for k in range(4)]
    c.perc('drive', ev, gain=-1.5, send=0.08)
    for b in [x for x in dance if 5 <= x <= 15 or 29 <= x <= 36 or x >= 54]:
        for q, v in [(3, 84), (4.5, 60), (5, 88), (5.5, 62), (6, 78), (6.5, 66)][3 * (b in SLASH):]:
            ca.note(bar(b, q), 0.2, 'C4', v if b < 54 else v - 14)
    return even_touch(c)


if __name__ == '__main__':
    c = build()
    r = c.render()
    for k, x in r.items():
        print(k, round(lufs(c.crop(x)), 1), spectrum(c.crop(x)))
    balance(c)
