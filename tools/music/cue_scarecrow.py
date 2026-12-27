"""BECAUSE I SAID SO (first boss). A march for a wooden man who is not to be argued with, and three crows who argue.

The hook is the sentence itself, said by a foot:   be-cause | I  SAID  SO.   A3 A3 | F#4 E4 D4
It is the Stitch (low note, up a sixth, step down) stamped flat, over D C Bb A: the whole lament bass inside one bar.
So the Machine, twelve quavers long, fits one stamp of the hook exactly, needle for needle.
He moves only in parallel triads because he has no joints. The crows live a tritone away, on the two notes (C and F#)
that his D7 and their A flat 7 have in common, and they mock him in a silly voice, the way children do.

4/4 with a triplet swagger, 42 bars:
  A   1-8    He says it; they mock it; he says it a semitone louder; they mock that; he loses his temper by semitones; he says it.
  B   9-16   The lecture ("you will wear your good coat"): the Stitch sequenced over G F Eb. Second time the crows finish his sentence.
  C  17-24   Their party: Ring-a-roses in two keys at once. He supplies ALL FALL DOWN. Second time he loses the last word. A pin drops.
  D  25-34   What he is for: the bridge of Nell's lullaby, sung by the same bassoon. Whenever the tune holds its breath another
             voice says "because I said so" and means something else by it. A bird calls, once. He starts his sentence twice, and can't.
  E  35-42   He can. Then the lecture, its mirror image and the crows' rhyme turn out to fit together: the quarrel was a round.
             I. SAID. SO. One crow has the last word, which is why he starts again."""
import bisect
import re
from lib import *
from themes import *
from perc import grid

BPM = 138
METER = 4
UPBEAT = 0.85  # seconds before bar 1 where the fight comes in: a crow has the last word, and then 'be-cause'
KEY = 'D'
BARS = 42
U = 1 / 3  # one triplet quaver: twelve to the bar

# ---------------------------------------------------------------- harmony: name -> bass, chord
PC = dict(
    D=('D', 'D F# A'), C=('C', 'C E G'), Bb=('Bb', 'Bb D F'), A=('A', 'A C# E'), Eb=('Eb', 'Eb G Bb'), Db=('C#', 'C# F Ab'), B=('B', 'B Eb F#'),
    Ab=('Ab', 'Ab C Eb'), Gb=('F#', 'F# Bb C#'), E=('E', 'E Ab B'), F=('F', 'F A C'), Gm=('G', 'G Bb D'), Dm=('D', 'D F A'), CE=('E', 'C E G'), AmC=('C', 'A C E'), FA=('A', 'F A C'),
    Gm7=('G', 'G Bb D F'), A7=('A', 'A C# E G'), A7c=('C#', 'A C# E G'), Es7=('Eb', 'Eb G Bb C#'), DA=('A', 'D F# A'), EbBb=('Bb', 'Eb G Bb'), EB=('B', 'E Ab B'), FC=('C', 'F A C'),
    D7b5=('D', 'D F# Ab C'), Eb7b5=('Eb', 'Eb G A C#'), A7b5=('A', 'Eb G A C#'), E7b5=('E', 'E Ab Bb D'),  # one chord, two keys: his and the crows'
    Eb7=('C#', 'Eb G Bb C#'), Cx=('C', 'C E Ab D'), F7=('B', 'F A B Eb'),  # losing his temper
)
HOOK = 'D C Bb A'
PLAN = [HOOK, 'D7b5', 'Eb Db B Bb', 'Eb7b5', 'D Eb7', 'Cx Cx F7 Bb', 'DA A7 D D', 'D',
        'Gm', 'F', 'Eb A7c', HOOK, 'Gm', 'F', 'Eb Es7', 'Ab Gb E Eb',
        'D7b5', 'D7b5', 'A7b5', HOOK, 'E7b5', 'E7b5', 'A7b5', 'D C C C',
        'F', 'CE', 'Dm', 'AmC', 'Bb', 'FA', 'Gm7', 'A7', 'A7', 'A7',
        'DA EbBb', 'EB EB FC A7c', HOOK, 'Gm', 'F', 'Eb A7c', 'DA A7', 'D']
CHORD_MAP = []
for _b, _bar in enumerate(PLAN):
    _qs = _bar.split()
    for _i, _q in enumerate(_qs):
        if _i == 0 or _q != _qs[_i - 1]:
            CHORD_MAP.append([_b * 4 + _i * 4 // len(_qs), sorted(n(x + '4') % 12 for x in PC[_q][1].split()), n(PC[_q][0] + '4') % 12])


# ---------------------------------------------------------------- penmanship
def put(tr, bar, u, seq, vel=80, leg=0.9, shape=None):
    """A line counted in triplet quavers, starting u of them into a bar (from 0).
    Marks after the length: ! heavier   ' short   ~ slurred   ^ with a grace note from the semitone below."""
    t0 = t = bar * 4 + u * U
    toks = [re.match(r"([A-G][#b]?\d|r):([\d.]+)(.*)", q).groups() for q in seq.split()]
    span = sum(float(d) for _, d, _ in toks) * U
    for p, d, mk in toks:
        d = float(d) * U
        if p != 'r':
            v = vel * (shape((t - t0) / span) if shape else 1) + 14 * mk.count('!')
            if '^' in mk:
                tr.note(t - 0.10, 0.10, n(p) - 1, v - 12)
            tr.note(t, d * (0.5 if "'" in mk else 1.03 if '~' in mk else leg), p, min(127, v))
        t += d
    return tr


def bow(tr, marks, acc=12, bloom=6, fade=12, weight=0.6, room=0, hide=False):
    """The sampled winds and bows ignore velocity; only breath moves them. So: a phrase line (marks are beat, level) and on top
    of it every note gets a tongue, a small bloom if it is long, and an end. Velocities written above become breath here.
    room: blow that much softer and stand that much nearer, so there is always some breath left for an accent.
    hide: make up for the weak and the strong notes of the instrument (softer and nearer again, to have the breath for it)."""
    tr.gain += 0.15 * room + (4.5 if hide else 0)
    ns = sorted(tr.notes)
    on = [x[0] for x in ns]
    mt, mv = zip(*marks)
    last = None
    for k in range(BARS * 4 * 12):
        q = k / 12
        lv = float(np.interp(q, mt, mv))
        i = bisect.bisect_right(on, q + 0.02) - 1
        if i >= 0 and q - on[i] <= ns[i][1]:
            a, d, v = max(0, q - on[i]), ns[i][1], ns[i][3]
            x, long = a / d, min(1, d / 1.5)
            lv += weight * (v - 80) + acc * np.exp(-a / 0.17) + long * (bloom * np.sin(np.pi * x) - fade * max(0, x - 0.65) / 0.35)
        lv -= room
        if hide and i >= 0:
            lv *= 0.7 * 10 ** (-uneven_breath(tr.inst, ns[i][2], ns[i][1] * 60 / BPM) / 29.2)
        lv = int(max(8, min(127, lv)))
        if lv != last:
            tr.cc.append((q, 11, lv))
            last = lv
    return tr


# ---------------------------------------------------------------- the tunes
HOOKTUNE = "A3:1 A3:1 F#4:3! E4:3! D4:3!"
MOCK = "Eb5:1' Eb5:1' C5:2^ Bb4:2^ Ab4:2^ F#4:1"  # the same sentence, a tritone off, up its nose
TEMPER = "F#3:1 D4:5! G3:1 Eb4:5! G#3:1 E4:5! A3:1 F4:4! A3:1 A3:1"  # be-CAUSE be-CAUSE be-CAUSE be-CAUSE be-cause
LECTURE = ["Bb3:2 A3:1 G3:2 F#3:1 G3:2 A3:1 D3:2 C3:1", "A3:2 G3:1 F3:2 E3:1 F3:2 G3:1 C3:2 Bb2:1", "G3:2 F3:1 Eb3:2 A2:1 G3:2 F3:1 E3:1 A2:1 A2:1"]
MIRROR = ["G4:2 A4:1 Bb4:2 C5:1 Bb4:2 A4:1 D5:3", "F4:2 G4:1 A4:2 Bb4:1 A4:2 G4:1 C5:3", "Eb4:2 F4:1 G4:2 A4:1 C#5:2 D5:1 E5:1 A4:1 A4:1"]
RING = "Eb5:2 Eb5:1 C5:2 F5:1 Eb5:3 C5:2"  # ring a ring o' roses (a pocket full of posies)
RING_ROUND = "D5:1 D5:2 D5:1 Bb4:2 Eb5:1 D5:3 Bb4:2 D5:1 C5:2 C5:1 A4:2 D5:1 C5:3 A4:2 C5:1 Bb4:2 Bb4:1 G4:2 C5:1 E5:2 F5:1 G5:1 A5:1 A5:1"
MACHINE12 = "A4 F#5 E5 G4 E5 D5 F4 D5 C5 E4 C#5 E5"  # one bar of D C Bb A


def shift(cells, k):
    return ' '.join(q if q == '.' else transpose(q + ':1', k).split(':')[0] for q in cells.split())


def unpick(cells):
    """each stitch pulled out again: high, step, low"""
    q = cells.split()
    return ' '.join(' '.join((q[k + 1], q[k + 2], q[k])) for k in range(0, len(q), 3))


def base(c):
    """The band he brought. Works alone afterwards."""
    tb = c.track('base', 'tuba', gain=-2, pan=0.10, send=0.11, human=0.006, delay=-0.09)
    bp = c.track('base', 'bpizz', gain=-4.5, pan=0.16, send=0.12, human=0.006, delay=-0.06)
    lo = c.track('base', 'cpizz', gain=-6, pan=0.30, send=0.14, delay=-0.07)
    hi = c.track('base', 'vapizz', gain=-6, pan=-0.24, send=0.15, delay=-0.09)
    vp = c.track('base', 'vpizz', gain=-6, pan=-0.42, send=0.19, delay=-0.08)
    ac = c.track('base', 'accordion', gain=-6.5, pan=-0.12, send=0.18, human=0.008, delay=-0.09)
    P = []
    TB = {'thump': (0, 0.9), 'pat': (0.2, 0.8), 'thim': (0.38, 0.6)}

    def oom(bar, beat, p, d=0.62, v=88):
        tb.note(bar * 4 + beat, d, p, v)
        bp.note(bar * 4 + beat, d, p, v)

    def pah(bar, beat, ps, d=0.26, v=74, squeeze=True):
        """the off-beat: one note in the celli, the rest in the violas, all of it in the accordion's elbow"""
        t = bar * 4 + beat
        for i, p in enumerate(ps):
            (hi if i else lo).note(t, d, p, v)
            if squeeze:
                ac.note(t, d, p, v)

    def stamp(bar, roots, d=0.72, v=100, top=True):
        """triads in step, no joints: roots in the ground, thirds in the air, the wooden fifth only in the accordion"""
        for b, r in enumerate(roots):
            t, r = bar * 4 + b, n(r)
            tb.note(t, d, r - 24, v)
            bp.note(t, d, r - 24, v)
            lo.note(t, d, r - 12, v - 14)
            for p in (r, r + 4):
                hi.note(t, d, p, v - 16)
            for p in (r - 5, r, r + 4):
                ac.note(t, d * 0.8, p, v - 6)
            if top:
                vp.note(t, d, r + 16, v - 14)
            P.extend([(t, 'thump', 1.0, 0.0), (t + 0.012, 'spooll', 0.55, 0.22)])

    def because(bar, p, v=72):
        vp.note(bar * 4 + 10 * U, 0.2, p, v)
        vp.note(bar * 4 + 11 * U, 0.2, p, v + 6)

    CH = {'Gm': ['Bb3', 'D4', 'G4'], 'F': ['A3', 'C4', 'F4'], 'Eb': ['G3', 'Bb3', 'Eb4'], 'A7c': ['G3', 'A3', 'E4'], 'Es7': ['G3', 'Bb3', 'Db4']}

    # A
    because(41, 'A4')
    stamp(0, ['D4', 'C4', 'Bb3'])
    oom(1, 0, 'D2')
    pah(1, 1, ['C4', 'F#4'])
    oom(1, 2, 'Ab2', v=80)
    pah(1, 3, ['C4', 'F#4'], v=68)
    because(1, 'Bb4')
    stamp(2, ['Eb4', 'Db4', 'B3'], v=104)
    oom(3, 0, 'Eb2')
    pah(3, 1, ['Db4', 'G4'])
    oom(3, 2, 'A2', v=82)
    pah(3, 3, ['C#4', 'G4'], v=70)
    for b in (1, 3):  # he taps his foot while they talk
        P += grid({'thump': 'x.....o.....', 'pat': '...x.....x..', 'thim': 'o-xo-xo-xo-x'}, b * 4, 1, 4, TB)
    for k, (t, b, ch) in enumerate([(16, 'D2', ['A3', 'D4', 'F#4']), (18, 'C#2', ['Bb3', 'Eb4', 'G4']), (20, 'C2', ['Ab3', 'D4', 'E4']), (22, 'B1', ['A3', 'Eb4', 'F4'])]):
        oom(0, t, b, 0.9, 86 + 6 * k)
        pah(0, t + (1 if k < 3 else 2 * U), ch, v=74 + 6 * k)
        P += [(t, 'thump', 0.7 + 0.1 * k, 0), (t + 1, 'pat', 0.5 + 0.08 * k, 0.2)]
    oom(5, 3, 'Bb1', 0.8, 104)
    because(5, 'A4', 84)
    for b, r, ch, tp in [(0, 'A2', ['A3', 'D4', 'F#4'], 'F#5'), (1, 'A1', ['G3', 'C#4', 'E4'], 'E5'), (2, 'D2', ['F#3', 'A3', 'D4'], 'D5')]:
        oom(6, b, r, 0.72, 104)
        pah(6, b, ch, 0.6, 88)
        vp.note(24 + b, 0.6, tp, 88)
        P += [(24 + b, 'thump', 1.0, 0), (24 + b + 0.012, 'spooll', 0.6, 0.22)]
    for k, (u, p) in enumerate([(6, 'D3'), (8, 'C3'), (9, 'Bb2'), (11, 'A2')]):  # dust settles; the tuba strolls round to G minor
        oom(7, u * U, p, 0.28 if k % 2 else 0.5, 78 + 3 * k)

    # B: the lecture. Oom-pah first time, both feet the second
    for bar, seq in [(8, [(0, 'G2', 'Gm'), (2, 'D2', 'Gm')]), (9, [(0, 'F2', 'F'), (2, 'C2', 'F')]), (10, [(0, 'Eb2', 'Eb'), (2, 'C#2', 'A7c')])]:
        for beat, b, q in seq:
            oom(bar, beat, b, 0.66)
            pah(bar, beat + 1, CH[q])
        hi.note(bar * 4 + 5 * U, 0.2, CH[seq[0][2]][2], 60)
        hi.note(bar * 4 + 11 * U, 0.2, CH[seq[1][2]][2], 60)
        for beat, p in ((1, {8: 'D5', 9: 'C5', 10: 'Bb4'}[bar]), (3, {8: 'D5', 9: 'C5', 10: 'A4'}[bar])):
            vp.note(bar * 4 + beat, 0.4, p, 80)  # D, C, Bb, A: nobody has noticed what he is lecturing over
        P += grid({'thump': 'X.....x.....', 'pat': '...x.....x..', 'thim': '..o..o..o..o'}, bar * 4, 1, 4, TB)
    because(10, 'A4')
    stamp(11, ['D4', 'C4', 'Bb3'], v=98)
    oom(11, 3, 'A1', 0.5, 80)

    def trot(bar, w, chs, top, v=88, beat='X..o..x..o..'):
        for k, p in enumerate(w.split()):
            vp.note(bar * 4 + k + 2 * U, 0.22, top.split()[k], v - 10 if k % 2 else v - 18)
            oom(bar, k, p, 0.5, v if k % 2 == 0 else v - 12)
            pah(bar, k + 2 * U, CH[chs[k // 2]], 0.18, v - 14 if k % 2 else v - 22)
        P.extend(grid({'thump': beat, 'pat': '..o..x..o..x', 'thim': 'o.-o.-o.-o.-'}, bar * 4, 1, 4, TB))
    trot(12, 'G2 Bb2 D3 Bb2', ('Gm', 'Gm'), 'D5 D5 D5 D5')
    trot(13, 'F2 A2 C3 A2', ('F', 'F'), 'C5 C5 C5 C5')
    trot(14, 'Eb2 G2 Bb2 Db3', ('Eb', 'Es7'), 'Bb4 Bb4 G4 G4')
    stamp(15, ['Ab3', 'Gb3', 'E3'], v=94, top=False)  # his feet follow their tune into the wrong key
    oom(15, 3, 'Eb2', 0.5, 80)

    # C: tiptoe
    for bar, a, b, ch in [(16, 'D3', 'Ab2', ['C4', 'F#4']), (17, 'D3', 'Ab2', ['C4', 'F#4']), (18, 'Eb3', 'A2', ['C#4', 'G4']), (20, 'E3', 'Bb2', ['D4', 'G#4']), (21, 'E3', 'Bb2', ['D4', 'G#4']), (22, 'A2', 'Eb3', ['C#4', 'G4'])]:
        for k in range(4):
            bp.note(bar * 4 + k, 0.4, b if k % 2 else a, 82 if k % 2 else 92)
            pah(bar, k + 2 * U, ch, 0.16, 74 if k % 2 else 66, squeeze=bar > 19)
            P += [(bar * 4 + k, 'thim', 0.42 if k % 2 else 0.62, 0.35), (bar * 4 + k + 2 * U, 'spoolh', 0.34, -0.4)]
    for b, v in ((16, 0.42), (20, 0.52)):  # his boot, under all this: be-cause I SAID SO
        P += [(b * 4 + u * U, 'thump', v * w, 0) for u, w in ((10, 0.8), (11, 0.8), (12, 1.3), (15, 1.3), (18, 1.5))]
    because(18, 'A4', 80)
    stamp(19, ['D4', 'C4', 'Bb3'], v=104)
    oom(19, 3, 'A1', 0.5, 84)
    because(22, 'A4', 88)
    stamp(23, ['D4', 'C4'], v=108)
    P.append((23 * 4 + 3, 'ting', 0.5, 0.35))  # you could hear a pin drop

    # D: the same band, sitting down
    TRIO = [('F3', 'C3', ['A3', 'C4', 'F4']), ('E3', 'C3', ['G3', 'C4', 'E4']), ('D3', 'A2', ['A3', 'D4', 'F4']), ('C3', 'A2', ['A3', 'C4', 'E4']),
            ('Bb2', 'F2', ['F3', 'Bb3', 'D4']), ('A2', 'C3', ['F3', 'A3', 'C4']), ('G2', 'Bb2', ['F3', 'Bb3', 'D4']), ('A2', None, ['E3', 'G3', 'C#4'])]
    for k, (b, b2, v) in enumerate(TRIO):
        t = (24 + k) * 4
        tb.note(t, 2.9 if b2 else 1.6, b, 74)
        bp.note(t, 0.8, n(b) - (12 if k < 4 else 0), 78)
        if b2:
            tb.note(t + 3, 0.95, b2, 68)
            bp.note(t + 3, 0.6, b2, 64)
        for p in v:
            ac.note(t + 0.02, 3.9 if b2 else 2.0, p, 66)
        up = [n(p) for p in v] + [n(v[0]) + 12, n(v[1]) + 12]
        rock = [(3, 0), (4, 1), (5, 2), (6, 3), (8, 4), (9, 3), (11, 2)] if k < 4 else [(2, 0), (3, 1), (5, 2), (6, 3), (8, 4), (9, 2), (11, 1)]
        for j, (u, i) in enumerate(rock):
            if b2 or u < 7:
                (hi if up[i] > 55 else lo).note(t + u * U, 0.3, up[i], 62 - 2 * abs(j - 3))
        P += [(t, 'thump', 0.42, 0), (t + 2, 'thump', 0.26, 0)] + [(t + j, 'thim', 0.24 if j % 2 else 0.16, 0.4) for j in range(4)]
    P += [(128 + j, 'thim', 0.26 if j % 2 else 0.18, 0.4) for j in range(8)]
    bp.note(32 * 4, 0.8, 'A2', 58)
    bp.note(33 * 4, 0.8, 'A1', 68)

    # E: up by semitones, all of him in parallel this time
    for k, (t, b, ch) in enumerate([(136, 'A1', ['A3', 'D4', 'F#4']), (138, 'Bb1', ['Bb3', 'Eb4', 'G4']), (140, 'B1', ['B3', 'E4', 'G#4']), (142, 'C2', ['C4', 'F4', 'A4'])]):
        oom(0, t, b, 0.9, 84 + 6 * k)
        pah(0, t + (1 if k < 3 else 2 * U), ch, v=74 + 6 * k)
        P += [(t, 'thump', 0.7 + 0.1 * k, 0), (t + 1, 'pat', 0.45 + 0.1 * k, 0.2), (t + 5 * U, 'thump', 0.35 + 0.08 * k, 0)]
    oom(35, 3, 'C#2', 0.8, 108)
    pah(35, 3, ['G3', 'E4', 'A4'], 0.5, 90)
    because(35, 'A4', 88)
    stamp(36, ['D4', 'C4', 'Bb3'], v=106)
    oom(36, 3, 'A1', 0.6, 92)
    trot(37, 'G2 D3 Bb2 D3', ('Gm', 'Gm'), 'D5 D5 D5 D5', 94, 'X..x..X..x..')
    trot(38, 'F2 C3 A2 C3', ('F', 'F'), 'C5 C5 C5 C5', 94, 'X..x..X..x..')
    trot(39, 'Eb2 Bb2 C#2 A1', ('Eb', 'A7c'), 'Bb4 Bb4 A4 A4', 96, 'X..x..X..x..')
    because(39, 'A4', 88)
    for t, b, ch, tp in [(160, 'A1', ['A3', 'D4', 'F#4'], 'F#5'), (162, 'A1', ['G3', 'C#4', 'E4'], 'E5'), (164, 'D2', ['F#3', 'A3', 'D4'], 'D5')]:
        oom(0, t, b, 1.5, 108)
        pah(0, t, ch, 1.2, 92)
        vp.note(t, 0.8, tp, 90)
        P += [(t, 'thump', 1.0, 0), (t + 0.012, 'spooll', 0.7, 0.22), (t + 1.02, 'pat', 0.3, 0.2)]

    c.perc('base', P, gain=0, send=0.12)
    bow(ac, [(0, 92), (28, 96), (31, 84), (56, 92), (95, 94), (96, 64), (104, 76), (112, 80), (124, 58), (127, 44), (136, 88), (144, 102), (167.9, 92)], acc=8, bloom=8, fade=6, weight=0.4)
    bow(tb, [(0, 104), (28, 104), (32, 96), (60, 98), (95, 108), (96, 80), (110, 88), (124, 72), (135, 84), (144, 108), (167, 106)], acc=14, bloom=4, fade=14, weight=0.6, room=10)


def tune(c):
    """Him, his fiddle, and the crows."""
    bn = c.track('tune', 'bassoon', gain=0.8, pan=0.12, send=0.16, human=0.008, delay=-0.04)
    vc = c.track('tune', 'cello', gain=-4.6, pan=0.26, send=0.13, human=0.010, delay=-0.07)
    fd = c.track('tune', 'fiddle', gain=-0.2, pan=-0.30, send=0.20, human=0.010, delay=-0.15)
    c1 = c.track('tune', 'clarinet', gain=-3.4, pan=-0.08, send=0.24, human=0.010, delay=-0.05)
    ob = c.track('tune', 'oboe', gain=-3.8, pan=0.36, send=0.21, human=0.010, delay=-0.05)
    c2 = c.track('tune', 'clarinet', gain=-3.4, pan=0.54, send=0.23, human=0.010, delay=-0.05)
    fl = c.track('tune', 'flute', gain=-1.5, pan=0.42, send=0.5)
    b2 = c.track('tune', 'bassoon', gain=0.8, pan=0.16, send=0.16, human=0.008, delay=-0.04)
    P = []

    def says(bar, u, s, v, fiddle=None, down=True):
        """bassoon in octaves, and the fiddle on top when he means it"""
        put(bn, bar, u, s, v, leg=0.74)
        if down:
            put(b2, bar, u, transpose(s.replace('!', ''), -12), v, leg=0.74)
        if fiddle:
            put(fd, bar, u, transpose(s.replace('!', ''), 12), fiddle, leg=0.74)

    def caw(t, low, high, v=92, twice=False):
        """a tritone, from a semitone underneath, that loses interest. Twice: ca-CAW, which is be-CAUSE in crow"""
        for tr, p in ((c2, n(low)), (ob, n(high))):
            if twice:
                tr.note(t - U, 0.2, p, v - 14)
            tr.note(t - 0.08, 0.08, p - 1, v - 16)
            tr.note(t, 0.52, p, v)
            tr.note(t + 0.52, 0.28, p - 2, v - 24)

    def temper(bar, v0):
        for k, (a, b) in enumerate([('C5', 'F#5'), ('C#5', 'G5'), ('D5', 'G#5'), ('Eb5', 'A5')]):
            caw(bar * 4 + 1 + 2 * k, a, b, v0 + 7 * k)

    # A
    says(41, 10, "A3:1 A3:1", 88)
    says(0, 0, "F#4:3! E4:3! D4:4!", 92)
    put(c1, 0, 10, MOCK, 82, leg=0.8)
    caw(6 + 2 * U, 'C5', 'F#5', twice=True)
    says(1, 10, transpose(HOOKTUNE.replace('!', ''), 1).replace(':3', ':3!'), 92, fiddle=90)
    put(c1, 2, 10, transpose(MOCK.replace("'", '').replace('^', ''), 13), 84, leg=0.7)
    put(ob, 2, 10, "G#5:1' G#5:1' E5:2^ D5:2^ C#5:2^ A4:1", 84, leg=0.8)
    caw(15, 'C#5', 'G5', 98, twice=True)
    put(bn, 3, 11, TEMPER, 84, leg=0.94, shape=lambda x: 0.94 + 0.22 * x)
    temper(4, 80)
    says(6, 0, "F#4:3! E4:3! D4:4!", 100)
    put(fd, 5, 10, "A4:1 A4:1 F#5:3! E5:3! D5:4!", 92, leg=0.85)
    for b, p in enumerate(('A4', 'G4', 'A4')):
        fd.note(24 + b, 0.7, p, 88)
    c2.note(28.92, 0.08, 'B4', 50)
    c2.note(29, 0.52, 'C5', 58)  # (one of them, from a safe distance)
    c2.note(29.52, 0.28, 'Bb4', 44)

    # B: the lecture, then the fiddle has the lecture and he holds up a mirror to it
    put(bn, 7, 11, "D3:1 " + ' '.join(LECTURE).replace('Bb2:1', "Bb1:1!"), 86, leg=0.82)  # with one honk, off the bottom of the instrument
    says(11, 0, "F#4:3! E4:3! D4:3!", 92)
    caw(47, 'C#5', 'G5', 90)
    put(fd, 11, 11, "D4:1 Bb4:2^ A4:1 G4:2 F#4:1 G4:2^ A4:1 D4:2 C4:1 A4:2^ G4:1 F4:2 E4:1 F4:2^ G4:1 C4:2 Bb3:1 G4:2^ F4:1 Eb4:2 Bb3:1 G4:2^ F4:1 Eb4:2 r:1", 90, leg=0.86)
    for bar, p in ((12, 'D4'), (13, 'C4'), (14, 'Bb3')):  # an open string, sawn at
        for k in range(3 if bar < 14 else 2):
            fd.note(bar * 4 + k, 0.36, p, 66)
    put(bn, 12, 0, transpose(MIRROR[0] + ' ' + MIRROR[1], -12) + " Eb3:2 F3:1 G3:2 Ab3:1 Bb3:2 C4:1 Db4:3", 76, leg=0.8)
    caw(51, 'E5', 'Bb5', 78)
    caw(55, 'Eb5', 'A5', 82)
    # the crows finish his sentence for him, in A flat, on his own wooden legs
    for tr, s in ((c1, "Eb5:1 Eb5:1 C5:3!^ Bb4:3!^ Ab4:3!^"), (ob, "Eb5:1 Eb5:1 Eb5:3!^ Db5:3!^ B4:3!^"), (c2, "Eb5:1 Eb5:1 Ab4:3!^ Gb4:3!^ E4:3!^")):
        put(tr, 14, 10, s, 88, leg=0.72)

    # C: ring-a-roses, in his key and in theirs
    put(c1, 16, 0, RING, 84, leg=0.78)
    put(c2, 16, 0, transpose(RING, -6), 84, leg=0.78)
    put(ob, 16, 11, "F5:1 " + RING, 84, leg=0.78)
    put(c1, 16, 11, transpose("F5:1 " + RING, -6), 82, leg=0.78)
    put(ob, 18, 1, "Eb5:1' F5:1' G5:2!^ r:2 F5:1' G5:1' A5:2!^", 88)  # a-tishoo
    put(c1, 18, 1, "A4:1' B4:1' C#5:2!^ r:2 B4:1' C#5:1' Eb5:2!^", 86)
    says(18, 10, HOOKTUNE, 98, fiddle=94)  # we ALL FALL DOWN
    for k in range(12):
        c1.note(76 + k * U, 0.3, n('C6') - k, 84 - 3 * k)
        c2.note(76 + k * U, 0.3, n('F#5') - k, 80 - 3 * k)
    put(c1, 20, 0, transpose(RING, 2), 86, leg=0.78)
    put(ob, 20, 0, "D6:2 D6:1 Bb5:2 Eb6:1 D6:3 Bb5:2", 82, leg=0.78)
    put(c2, 20, 0, transpose(RING, -4), 84, leg=0.78)
    put(ob, 20, 11, "Eb6:1 D6:2 D6:1 Bb5:2 Eb6:1 D6:3 Bb5:2", 86, leg=0.78)
    put(c1, 20, 11, transpose("F5:1 " + RING, 2), 88, leg=0.78)
    put(fd, 20, 11, transpose("F5:1 " + RING, -4), 88, leg=0.7)  # even his fiddle is humming it
    put(ob, 22, 1, "G5:1' A5:1' C#6:2!^ r:2 A5:1' B5:1' Eb6:2!^", 92)
    put(c1, 22, 1, "C#5:1' Eb5:1' G5:2!^ r:2 Eb5:1' F5:1' A5:2!^", 90)
    P += [(73, 'btnl', 0.5, -0.4), (75, 'btnl', 0.6, 0.4), (76, 'zipd', 0.16, 0.3), (89, 'btnl', 0.6, 0.4), (91, 'btnl', 0.75, -0.4)]
    says(22, 10, "A3:1 A3:1 F#4:3! E4:3!", 104, fiddle=98)  # we ALL FALL

    # D: Nell's bridge. The same bassoon
    put(bn, 24, 0, "C4:3~ F4:3~ A4:6~ G4:9~ E4:3~ F4:5~ G4:1~ A4:6~ E4:9", 82, leg=1.0)
    put(fd, 24, 10, "C5:1~ C5:1~ A5:3~ G5:3~ F5:3~ E5:3~ D5:6 r:4 E4:1~ E4:1~ C5:3~ B4:3~ A4:5", 74, leg=1.0)
    put(fd, 28, 0, "D5:3~ F5:3~ Bb5:6~ A5:9~ F5:3~ G5:5~ F5:1~ E5:12", 84, leg=1.0)
    put(bn, 28, 0, "F4:3~ D4:3~ Bb3:4 C3:1~ C3:1~ A3:3~ G3:3~ F3:6 Bb3:5~ A3:1~ G3:3 r:1 E3:1~ E3:1~ C#4:3~ B3:3~ A3:6", 78, leg=1.0)
    put(vc, 24, 0, "r:12 r:3 C4:3~ B3:3~ C4:3~ A3:9 r:3 r:3 E3:3~ G3:3~ F#3:3~ F3:9~ D3:3~ C3:6~ F3:3~ E3:3~ D3:6~ Bb2:6~ A2:6", 70, leg=1.0)
    fl.line(126.5, "D6:0.5 G6:0.5 A6:0.12 E6:1.6", 80)  # who said that?
    put(bn, 32, 10, "A3:1' A3:1'", 64)
    put(bn, 33, 4, "A3:1' A3:1'", 70)

    # E
    put(bn, 33, 11, TEMPER, 84, leg=0.94, shape=lambda x: 0.92 + 0.26 * x)
    put(vc, 33, 11, transpose(TEMPER, -12), 84, leg=0.94)
    put(fd, 34, 11, "G#4:1 E5:5! A4:1 F5:4! A4:1 A4:1", 90, leg=0.94)
    temper(34, 80)
    says(36, 0, "F#4:3! E4:3! D4:3!", 106, fiddle=100)
    put(vc, 36, 0, "D3:3! C3:3! Bb2:3!", 100, leg=0.8)
    for b, p in enumerate(('A4', 'G4', 'F4')):
        fd.note(144 + b, 0.7, p, 94)
    caw(147, 'C#5', 'G5', 92)
    put(bn, 36, 11, "D3:1 " + ' '.join(LECTURE), 100, leg=0.82)
    put(vc, 36, 11, "D3:1 " + ' '.join(LECTURE), 104, leg=0.86)
    put(fd, 37, 0, ' '.join(MIRROR), 92, leg=0.84)
    put(ob, 36, 11, RING_ROUND, 88, leg=0.78)
    put(c1, 36, 11, transpose(RING_ROUND, 12).replace('E6:2 F6:1 G6:1 A6:1 A6:1', 'C#6:2 D6:1 E6:1 A5:1 A5:1'), 84, leg=0.78)
    for t, a, f, x, y in ((160, 'F#4', 'F#5', 'D6', 'A5'), (162, 'E4', 'E5', 'C#6', 'G5'), (164, 'D4', 'D5', 'D6', 'F#5')):
        bn.note(t, 1.7, a, 110)
        b2.note(t, 1.7, n(a) - 12, 110)
        vc.note(t, 1.7, n(a) - 12, 108)
        fd.note(t, 1.7, f, 104)
        fd.note(t, 1.7, 'A4', 96)
        c1.note(t, 1.5, x, 92)
        ob.note(t, 1.5, y, 92)
        c2.note(t, 1.5, f, 90)
    c2.note(166 + U - 0.08, 0.08, 'B4', 60)  # ...?
    c2.note(166 + U, 0.52, 'C5', 74)
    c2.note(166 + U + 0.52, 0.28, 'Bb4', 54)

    c.perc('tune', P, gain=0)
    him = [(0, 102), (28, 108), (31, 106), (44, 108), (48, 88), (60, 94), (76, 108), (94, 112), (96, 84), (104, 94), (111, 84), (112, 82), (126, 76), (128, 62), (134, 70), (136, 88), (143, 112), (144, 116), (148, 108), (160, 114), (167, 104)]
    for tr in (bn, b2):
        bow(tr, him, acc=15, fade=10, room=16, hide=True)
    bow(vc, [(0, 90), (98, 64), (106, 80), (112, 78), (124, 66), (135, 80), (143, 104), (148, 102), (160, 110), (167, 104)], acc=12, bloom=7, fade=10, room=14)
    bow(fd, [(0, 98), (28, 106), (47, 110), (58, 108), (62, 96), (76, 108), (94, 112), (96, 70), (110, 78), (112, 88), (116, 100), (124, 78), (127, 60), (136, 96), (144, 114), (148, 106), (159, 112), (160, 116), (166, 110)], acc=12, bloom=8, fade=10, room=13)
    for tr in (c1, ob, c2):
        bow(tr, [(0, 98), (16, 100), (24, 108), (48, 96), (59, 102), (66, 96), (80, 98), (92, 110), (136, 92), (147, 104), (160, 112), (165, 108), (166.5, 74), (167.9, 90)], acc=14, bloom=4, fade=12, room=5)
    fl.swell(126, 128, 94, 98).swell(128, 129.2, 98, 40)


def drive(c):
    """The Machine under the straw, and the drums that belong to bosses."""
    ma = c.track('drive', 'mandolin', gain=-5.5, pan=-0.46, send=0.14, human=0.004)
    va = c.track('drive', 'vafast', gain=-10.5, pan=0.42, send=0.15, human=0.006, delay=-0.19)
    ce = c.track('drive', 'cfast', gain=-8, pan=0.20, send=0.13, human=0.006, delay=-0.2)
    hn = c.track('drive', 'horns', gain=-10, pan=-0.24, send=0.23, human=0.010, delay=-0.13)
    sh = c.track('drive', 'trem', gain=-13, pan=0.0, send=0.25, width=1.2)
    ti = c.track('drive', 'timpani', gain=-6, pan=0.05, send=0.16, human=0.005)
    bd = c.track('drive', 'bigdrum', gain=-7.5, pan=0.0, send=0.16, human=0.004)
    ca = c.track('drive', 'castanets', gain=-13, pan=0.5, send=0.22, human=0.006)
    P = []

    # the Machine
    gm, ff, ea = "D5 Bb5 A5 Bb4 G5 F5 D5 Bb5 A5 Bb4 G5 F#5", "C5 A5 G5 A4 F5 E5 C5 A5 G5 A4 F5 E5", "Bb4 G5 F5 G4 Eb5 D5 A4 E5 D5 G4 E5 C#5"
    sew = {b: MACHINE12 for b in (0, 11, 19, 36)}
    sew.update({
        1: "F#4 C5 F#4 C5 . . F#4 C5 F#4 C5 . .", 2: shift(MACHINE12, 1), 3: "G4 C#5 G4 C#5 . . G4 C#5 G4 C#5 G4 C#5",  # the needle stutters when a crow laughs
        4: "A4 F#5 D5 A4 F#5 D5 Bb4 G5 Eb5 Bb4 G5 Eb5", 5: "Ab4 E5 D5 C5 E5 Ab5 A4 F5 Eb5 Bb4 D5 F5", 6: "A4 F#5 D5 G4 E5 C#5 D4 . . . . .",
        8: gm, 9: ff, 10: ea, 12: unpick(gm), 13: unpick(ff), 14: unpick("Bb4 G5 F5 G4 Eb5 D5 Bb4 G5 F5 Db5 G5 Eb5"), 15: shift(MACHINE12, -6),
        16: "Ab4 C5 Eb5 D5 A4 F#4 Ab4 C5 Eb5 D5 A4 F#4", 17: "Eb5 C5 Ab4 F#4 A4 D5 Eb5 C5 Ab4 F#4 A4 D5", 18: "A4 C#5 E5 . . . Eb5 G5 Bb5 . . .",
        20: "Bb4 D5 F5 E5 B4 G#4 Bb4 D5 F5 E5 B4 G#4", 21: "F5 D5 Bb4 G#4 B4 E5 F5 D5 Bb4 G#4 B4 E5", 22: "A4 C#5 E5 G5 E5 C#5 Eb5 G5 Bb5 G5 Eb5 C#5", 23: "A4 F#5 E5 G4 E5 D5 . . . . . .",
        24: "C5 A5 G5 A4 F5 C5 " * 2, 25: "G4 E5 D5 C5 G5 E5 " * 2, 26: "A4 F5 E5 D5 A5 F5 " * 2, 27: "E4 C5 B4 A4 E5 C5 " * 2,
        28: "F4 D5 C5 Bb4 F5 D5 " * 2, 29: "C5 A5 G5 A4 F5 C5 " * 2, 30: "D5 Bb5 A5 G4 F5 D5 " * 2, 31: "E4 C#5 B4 G4 E5 C#5 A4 . . . . .", 33: ". . . . . . A4 A4 A4 A4 A4 A4",
        34: "A4 F#5 D5 A4 F#5 D5 Bb4 G5 Eb5 Bb4 G5 Eb5", 35: "B4 G#5 E5 B4 G#5 E5 C5 A5 F5 C#5 G5 E5", 37: gm, 38: ff, 39: ea,
        40: "A4 F#5 D5 A4 F#5 A5 G4 E5 C#5 G4 E5 G5", 41: "D4 A4 F#4 D4 . . . . . . . ."})
    for b, s in sew.items():
        lv = 74 if 24 <= b < 32 else 64 if b == 33 else 78 if b in (1, 3, 8, 9, 10) else 70 if b in (12, 13, 14) else 86 if b < 34 else 92
        for k, p in enumerate(s.split()):
            if p != '.':
                ma.note(b * 4 + k * U, 0.30, p, lv + (10, -2, -8)[k % 3] + (4 * (k - 6) if b == 33 else 0))

    # celli and violas: the shuffle of a heavy man
    def chug(bar, cells, v=90):
        for k, (r, a, b) in enumerate(cells):
            for j in range(4 // len(cells)):
                t = bar * 4 + k * 4 / len(cells) + j
                ce.note(t, 0.55, r, v)
                ce.note(t + 2 * U, 0.26, r, v - 22)
                va.chord(t, 0.5, [a, b], v - 6)
                va.chord(t + 2 * U, 0.26, [a, b], v - 24)
    HK = [('D3', 'A3', 'F#4'), ('C3', 'G3', 'E4'), ('Bb2', 'Bb3', 'D4'), ('A2', 'G3', 'C#4')]
    for b in (0, 11, 19, 36):
        chug(b, HK, 104)
    chug(2, [('Eb3', 'Bb3', 'G4'), ('C#3', 'Ab3', 'F4'), ('B2', 'B3', 'D#4'), ('Bb2', 'Ab3', 'D4')], 106)
    chug(4, [('D3', 'A3', 'F#4'), ('C#3', 'Bb3', 'G4')], 84)
    chug(5, [('C3', 'Ab3', 'E4'), ('C3', 'Ab3', 'E4'), ('B2', 'A3', 'F4'), ('Bb2', 'D4', 'F4')], 100)
    for b, (r, a, x) in enumerate([('A2', 'D4', 'F#4'), ('A2', 'C#4', 'G4'), ('D3', 'A3', 'F#4')]):
        ce.note(24 + b, 0.7, r, 110)
        va.chord(24 + b, 0.7, [a, x], 104)
    for b in (8, 12, 37):
        chug(b, [('G2', 'D4', 'G4'), ('D3', 'D4', 'Bb4')], 80 if b < 20 else 100)
    for b in (9, 13, 38):
        chug(b, [('F2', 'C4', 'F4'), ('C3', 'C4', 'A4')], 80 if b < 20 else 100)
    chug(10, [('Eb3', 'Bb3', 'Eb4'), ('C#3', 'G3', 'E4')], 82)
    chug(14, [('Eb3', 'Bb3', 'Eb4'), ('Db3', 'G3', 'Eb4')], 82)
    chug(15, [('Ab2', 'Eb4', 'C4'), ('F#2', 'C#4', 'Bb3'), ('E2', 'B3', 'G#3'), ('Eb2', 'Bb3', 'G3')], 96)
    for k in range(2):
        ce.note(92 + k, 0.7, HK[k][0], 110)
        va.chord(92 + k, 0.7, HK[k][1:], 104)
    for b, r in enumerate(['F3', 'E3', 'D3', 'C3', 'Bb2', 'A2', 'G2', 'A2']):  # his heart, if he had one
        for k in range(4 if b < 7 else 2):
            ce.note(96 + b * 4 + k, 0.8, r, 78)
    chug(34, [('A2', 'A3', 'F#4'), ('Bb2', 'Bb3', 'G4')], 92)
    chug(35, [('B2', 'B3', 'G#4'), ('B2', 'B3', 'G#4'), ('C3', 'C4', 'A4'), ('C#3', 'A3', 'G4')], 106)
    chug(39, [('Eb3', 'Bb3', 'Eb4'), ('C#3', 'G3', 'E4')], 104)
    for t, r, a, x in ((160, 'A2', 'D4', 'F#4'), (162, 'A2', 'C#4', 'G4'), (164, 'D3', 'A3', 'F#4')):
        for k in range(6 if t < 164 else 1):
            ce.note(t + k * U, 0.28 if t < 164 else 1.7, r, 114 - 3 * (k % 3))
            va.chord(t + k * U, 0.28 if t < 164 else 1.7, [a, x], 106 - 4 * (k % 3))

    # suspense while the crows talk, and before he finds his voice again
    for t, d, ps in ((4, 3.2, ['C4', 'F#4']), (12, 3.6, ['C#4', 'G4']), (64, 7.8, ['F#4', 'C5']), (72, 3.3, ['G4', 'C#5']), (80, 7.8, ['G#4', 'D5']), (88, 3.3, ['G4', 'C#5']), (131, 5, ['A3', 'A4'])):
        sh.chord(t, d, ps, 80)
    for t0, t1, a, b in ((0, 4, 60, 60), (4, 7.3, 60, 88), (12, 15.5, 64, 92), (64, 71.8, 56, 84), (72, 75.3, 70, 96), (80, 87.8, 62, 90), (88, 91.3, 78, 104), (131, 135.9, 24, 110), (136, 168, 60, 60)):
        sh.swell(t0, t1, a, b)

    # horns: stamping with him; in the lecture, a hunting fifth wherever he draws breath; at the end they take the lecture over
    ST = (['A3', 'D4', 'F#4'], ['G3', 'C4', 'E4'], ['F3', 'Bb3', 'D4'])
    for b in (0, 11, 19, 36):
        for k, ps in enumerate(ST):
            hn.chord(b * 4 + k, 0.75, ps, 100)
    for k, ps in enumerate(ST):
        hn.chord(8 + k, 0.75, [n(p) + 1 for p in ps], 104)
        if k < 2:
            hn.chord(92 + k, 0.75, ps, 108)
    for k, ps in enumerate((['A3', 'D4', 'F#4'], ['G3', 'C#4', 'E4'], ['F#3', 'A3', 'D4'])):
        hn.chord(24 + k, 0.75 if k < 2 else 1.2, ps, 106)
        hn.chord(160 + 2 * k, 1.8, ps, 108)
    for k, ps in enumerate((['A3', 'D4'], ['Bb3', 'Eb4'], ['Ab3', 'E4'], ['A3', 'F4'])):
        hn.chord(16 + 2 * k, 1.7, ps, 82 + 6 * k)
    for k, ps in enumerate((['A3', 'D4'], ['Bb3', 'Eb4'], ['B3', 'E4'], ['C4', 'F4'])):
        hn.chord(136 + 2 * k, 1.7, ps, 82 + 6 * k)
    for t, a, ps in ((32, 'D4', ['D4', 'G4']), (36, 'C4', ['C4', 'F4'])):
        hn.note(t + 8 * U, 0.26, a, 92)
        hn.chord(t + 3, 0.62, ps, 100)
    for t, d, ps in ((40, 1.9, ['G3', 'Bb3']), (42, 1.4, ['G3', 'C#4']), (48, 3.8, ['Bb3', 'D4']), (52, 3.8, ['A3', 'C4']), (56, 1.9, ['G3', 'Bb3']), (58, 1.6, ['G3', 'Db4'])):
        hn.chord(t, d, ps, 74)
    for t, d, p in ((100, 4, 'G3'), (104, 4, 'F3'), (108, 4, 'E3'), (112, 4, 'D3'), (116, 4, 'C3'), (120, 4, 'D3'), (124, 2, 'E3')):
        hn.note(t, d * 0.98, p, 84)
    put(hn, 37, 0, "Bb3:2 A3:1 G3:2 F#3:1 G3:2 A3:1 D3:3 A3:2 G3:1 F3:2 E3:1 F3:2 G3:1 C3:3 G3:2 F3:1 Eb3:3 G3:2 F3:1 E3:1 A3:1 A3:1", 98, leg=0.86)

    for b, ps in {0: 'D3 C3 Bb2', 2: 'Eb3 C#3 B2', 6: 'A2 A2 D3', 11: 'D3 C3 Bb2', 15: 'Ab2 F#2 E2', 19: 'D3 C3 Bb2', 23: 'D3 C3', 36: 'D3 C3 Bb2'}.items():
        for k, p in enumerate(ps.split()):
            ti.note(b * 4 + k, 0.9, p, 104)
            bd.note(b * 4 + k, 0.6, 'C3', 100)
            P.append((b * 4 + k, 'deep', 0.8, 0))
    for b, ps in {4: 'D3 C#3', 5: 'C3 B2', 8: 'G2 D3', 9: 'F2 C3', 10: 'Eb2 C#3', 12: 'G2 D3', 13: 'F2 C3', 14: 'Eb3 C#3', 34: 'A2 Bb2', 35: 'B2 C3', 37: 'G2 D3', 38: 'F2 C3', 39: 'Eb3 C#3'}.items():
        for k, p in enumerate(ps.split()):
            ti.note(b * 4 + k * 2, 0.8, p, 80 if b < 34 else 94)
    for b, v in ((16, 58), (20, 66)):  # his foot is tapping
        for u, w in ((10, -6), (11, -6), (12, 6), (15, 6), (18, 10)):
            ti.note(b * 4 + u * U, 0.5, 'D3' if u < 18 else 'D2', v + w)
    for k in range(48):  # a roll, from nowhere
        ti.note(128 + k / 6, 0.12, 'A2', 24 + 1.1 * k + (4 if k % 2 == 0 else 0))
    for t in (160, 162, 164):
        for k in range(6 if t < 164 else 1):
            ti.note(t + k * U, 0.5 if t < 164 else 2, 'A2' if t < 164 else 'D3', 110 if k == 0 else 72)
        bd.note(t, 1.0, 'C3', 110)
        P.append((t, 'deep', 0.9, 0))
    # crows' feet
    for b in (16, 17, 20, 21, 37, 38):
        for k, x in enumerate('X.xx.xX.xxxx'):
            if x != '.':
                ca.note(b * 4 + k * U, 0.1, 'C5', 96 if x == 'X' else 74)
    TB = {'mach': (-0.25, 0.9), 'machh': (-0.2, 0.9), 'snip': (0.4, 0.55), 'pat': (0.15, 0.6)}
    for b in list(range(0, 7)) + list(range(8, 23)) + list(range(34, 40)):
        if b in (1, 3):
            g = {'mach': 'X-o.-oX-o.-o', 'snip': '...o.....o..'}
        elif b == 6:
            g = {'machh': 'X..X..X.....'}
        elif b in (16, 17, 18, 20, 21, 22):
            g = {'mach': 'x-ox-ox-ox-o', 'snip': '..o..o..o..o'}
        else:
            g = {'mach': 'X-oxo-X-oxo-', 'snip': '...x.....x.o', 'pat': '...x.....x..'}
        P += grid(g, b * 4, 1, 4, TB)
    for b in range(24, 31):
        P += grid({'mach': 'x-oo-ox-oo-o'}, b * 4, 1, 4, TB)
    P += grid({'mach': '......------'}, 132, 1, 4, TB)
    P += grid({'mach': 'X-xX-xX-xX-x'}, 160, 1, 4, TB)
    for b in (7, 14, 22):
        P += [(b * 4 + 3 + k * U / 2, 'btn', 0.3 + 0.07 * k, -0.5 + 0.2 * k) for k in range(6)]
    P += [(163 + k * U, 'btn', 0.4 + 0.1 * k, -0.4 + 0.2 * k) for k in range(3)]
    P += [(8 - 0.62, 'swish', 0.5, -0.3), (24 - 0.62, 'swish', 0.55, 0.3), (144 - 0.62, 'swish', 0.7, -0.3), (160 - 0.62, 'swish', 0.6, 0.3)]
    c.perc('drive', P, gain=0.5, send=0.08)
    bow(va, [(0, 100), (12, 104), (16, 78), (23, 104), (28, 110), (32, 88), (60, 96), (76, 104), (95, 108), (136, 78), (143, 108), (144, 110), (160, 114), (167, 104)], acc=8, bloom=2, fade=6, weight=0.5, room=4)
    bow(ce, [(0, 102), (12, 106), (16, 82), (23, 106), (28, 110), (32, 92), (60, 98), (76, 104), (95, 108), (96, 66), (124, 66), (136, 82), (143, 108), (144, 110), (160, 114), (167, 104)], acc=10, bloom=2, fade=6, weight=0.5, room=8)
    bow(hn, [(0, 100), (12, 104), (16, 76), (23, 104), (28, 110), (32, 92), (46, 96), (48, 76), (59, 82), (60, 90), (76, 106), (95, 110), (100, 64), (112, 76), (124, 62), (136, 78), (143, 108), (144, 114), (148, 104), (158, 110), (160, 116), (166, 104)], acc=10, bloom=8, fade=10, weight=0.5, room=9)


def tidy(c):
    """A key cannot be struck while it is still down: end every note just before the same pitch is played again (round the loop too)."""
    for tr in [tr for ts in c.stems.values() for tr in ts]:
        keys = {}
        for t, d, p, v in sorted(tr.notes, key=lambda q: (q[0], -q[1])):
            ks = keys.setdefault(p, [])
            if ks and t - ks[-1][0] < 0.06:  # the same note twice
                continue
            ks.append([t, d, v])
        tr.notes = []
        for p, ks in keys.items():
            for a, b in zip(ks, ks[1:] + [[ks[0][0] + c.beats]]):
                tr.notes.append((a[0], min(a[1], max(0.06, b[0] - a[0] - 0.05)), p, a[2]))
        tr.notes.sort()


def build():
    c = Cue('scarecrow', BPM, BARS * 4, space='room', seed=5)
    assert len(PLAN) == BARS
    base(c)
    tune(c)
    drive(c)
    tidy(c)
    return even_touch(c)


if __name__ == '__main__':
    c = build()
    r = c.render(workers=2)
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), spectrum(y))
    print('all', round(lufs(c.crop(sum(r.values()))), 1), round(c.seconds, 1), 's')
