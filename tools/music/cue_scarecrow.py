"""BECAUSE I SAID SO (first boss). A march for a wooden man who is not to be argued with, and three crows who argue.

The hook is the sentence itself, said by a foot:   be-cause | I  SAID  SO.   A3 A3 | F#4 E4 D4
which is the Stitch (low note, up a sixth, step down) stamped flat, over D C Bb A: the whole lament bass in one bar.
So the Machine, twelve quavers long, fits one stamp of the hook exactly, needle for needle.
He moves only in parallel triads because he has no joints. The crows live a tritone away, in the two notes (C and F#)
that his D7 and their A flat 7 have in common, and mock him in a silly voice the way children do.

4/4 with a triplet swagger, 42 bars:
  A   1-8    he says it; they mock it; he says it a semitone louder; they mock that; he loses his temper by semitones; he says it.
  B   9-16   the lecture ("you will wear your good coat"): the Stitch sequenced down G F Eb D. Second time the crows finish his sentence.
  C  17-24   their party: Ring-a-roses in two keys at once. He supplies ALL FALL DOWN. Second time he loses the last word. A pin drops.
  D  25-34   what he is for: Nell's bridge in F, sung by the same bassoon. Whenever the tune holds its breath the other voice says
             "because I said so" and means something else by it. Then a bird calls (once). He starts his sentence twice and cannot.
  E  35-42   he can. Then lecture, its mirror image and the crows' rhyme all fit together: the quarrel was a round all along.
             I. SAID. SO. One crow has the last word, which is why he starts again."""
import bisect
import re
from lib import *
from themes import *
from perc import grid

BPM = 138
METER = 4
KEY = 'D'
BARS = 42
U = 1 / 3  # one triplet quaver

# ---------------------------------------------------------------- harmony
PC = dict(
    D=('D', 'D F# A'), C=('C', 'C E G'), Bb=('Bb', 'Bb D F'), A=('A', 'A C# E'), Eb=('Eb', 'Eb G Bb'), Db=('C#', 'C# F Ab'), B=('B', 'B Eb F#'), Ab=('Ab', 'Ab C Eb'), Gb=('F#', 'F# Bb C#'), E=('E', 'E Ab B'),
    Fr=('D', 'D F# Ab C'), FrA=('Ab', 'D F# Ab C'), FrE=('Eb', 'Eb G A C#'), FrEA=('A', 'Eb G A C#'), FrB=('E', 'E Ab Bb D'), FrBb=('Bb', 'E Ab Bb D'),
    Eb7=('C#', 'Eb G Bb C#'), Cx=('C', 'C E Ab D'), F7=('B', 'F A B Eb'), DA=('A', 'D F# A'), A7=('A', 'A C# E G'), A7c=('C#', 'A C# E G'), EbBb=('Bb', 'Eb G Bb'), EB=('B', 'E Ab B'), FC=('C', 'F A C'),
    Gm=('G', 'G Bb D'), F=('F', 'F A C'), CE=('E', 'C E G'), Dm=('D', 'D F A'), AmC=('C', 'A C E'), FA=('A', 'F A C'), Gm7=('G', 'G Bb D F'), Es7=('Eb', 'Eb G Bb C#'),
)
HOOK = [(0, 'D'), (1, 'C'), (2, 'Bb'), (3, 'A')]
PLAN = [
    HOOK, [(0, 'Fr')], [(0, 'Eb'), (1, 'Db'), (2, 'B'), (3, 'Bb')], [(0, 'FrE')],
    [(0, 'D'), (2, 'Eb7')], [(0, 'Cx'), (2, 'F7')], [(0, 'DA'), (1, 'A7'), (2, 'D')], [(0, 'D')],
    [(0, 'Gm')], [(0, 'F')], [(0, 'Eb'), (2, 'A7c')], HOOK,
    [(0, 'Gm')], [(0, 'F')], [(0, 'Eb'), (2, 'Es7')], [(0, 'Ab'), (1, 'Gb'), (2, 'E'), (3, 'Eb')],
    [(0, 'Fr')], [(0, 'Fr')], [(0, 'FrEA')], HOOK,
    [(0, 'FrB')], [(0, 'FrB')], [(0, 'FrEA')], [(0, 'D'), (1, 'C')],
    [(0, 'F')], [(0, 'CE')], [(0, 'Dm')], [(0, 'AmC')], [(0, 'Bb')], [(0, 'FA')], [(0, 'Gm7')], [(0, 'A7')], [(0, 'A7')], [(0, 'A7')],
    [(0, 'DA'), (2, 'EbBb')], [(0, 'EB'), (2, 'FC'), (3, 'A7c')], HOOK, [(0, 'Gm')], [(0, 'F')], [(0, 'Eb'), (2, 'A7c')], [(0, 'DA'), (2, 'A7')], [(0, 'D')],
]
CHORD_MAP = [[b * 4 + t, sorted(n(x + '4') % 12 for x in PC[q][1].split()), n(PC[q][0] + '4') % 12] for b, bar in enumerate(PLAN) for t, q in bar]


# ---------------------------------------------------------------- penmanship
def put(tr, bar, beat, seq, vel=80, leg=0.9, unit=U, shape=None):
    """A line counted in triplet quavers. Marks: ! heavier  ' short  ~ slurred  ^ grace note a semitone below  = grace a tone above."""
    t0 = t = bar * 4 + beat
    toks = [re.match(r"([A-G][#b]?\d|r):([\d.]+)(.*)", q).groups() for q in seq.split()]
    span = sum(float(d) for _, d, _ in toks) * unit
    for p, d, mk in toks:
        d = float(d) * unit
        if p != 'r':
            v = vel * (shape((t - t0) / span) if shape else 1) + 14 * mk.count('!')
            ln = d * (0.5 if "'" in mk else 1.03 if '~' in mk else leg)
            if '^' in mk or '=' in mk:
                tr.note(t - 0.10, 0.10, n(p) + (-1 if '^' in mk else 2), v - 12)
            tr.note(t, ln, p, min(127, v))
        t += d
    return tr


def bow(tr, marks, acc=12, bloom=6, fade=12, weight=0.6):
    """The blown and bowed samples ignore velocity: only breath moves them. So: a phrase line (marks: beat, level), and on
    top of it every note gets a tongue, a small bloom if it is long, and an end. Velocities become breath here."""
    ns = sorted(tr.notes)
    on = [x[0] for x in ns]
    mt, mv = zip(*marks)
    last = None
    for k in range(int(BARS * 4 * 12)):
        q = k / 12
        lv = float(np.interp(q, mt, mv))
        i = bisect.bisect_right(on, q + 0.02) - 1
        if i >= 0 and q - on[i] <= ns[i][1]:
            a, d, v = max(0, q - on[i]), ns[i][1], ns[i][3]
            x, long = a / d, min(1, d / 1.5)
            lv += weight * (v - 80) + acc * np.exp(-a / 0.17) + long * (bloom * np.sin(np.pi * x) - fade * max(0, x - 0.65) / 0.35)
        lv = int(max(8, min(127, lv)))
        if lv != last:
            tr.cc.append((q, 11, lv))
            last = lv
    return tr


def tri(root, up=(0, 7, 12, 16)):
    return [n(root) + k for k in up]


def build():
    c = Cue('scarecrow', BPM, BARS * 4, space='room', seed=5)
    assert len(PLAN) == BARS

    # ================================================================ BASE: the band he brought. Works alone afterwards.
    tb = c.track('base', 'tuba', gain=-2.5, pan=0.10, send=0.16, human=0.006, delay=-0.05)
    bp = c.track('base', 'bpizz', gain=-5, pan=0.16, send=0.18, human=0.006)
    lo = c.track('base', 'cpizz', gain=-6, pan=0.30, send=0.22)
    hi = c.track('base', 'vapizz', gain=-6, pan=-0.24, send=0.25)
    vp = c.track('base', 'vpizz', gain=-6, pan=-0.42, send=0.28)
    ac = c.track('base', 'accordion', gain=-9, pan=-0.12, send=0.28, human=0.008)
    P0 = []  # percussion, base

    def oom(bar, beat, p, d=0.62, v=84):
        tb.note(bar * 4 + beat, d, p, v)
        bp.note(bar * 4 + beat, d, p, v)

    def pah(bar, beat, ps, d=0.26, v=66, squeeze=True):
        """the off-beat: low two in the celli, upper two in the violas, all of it in the accordion's elbow"""
        t = bar * 4 + beat
        ps = [n(p) for p in ps]
        for p in ps[:1]:
            lo.note(t, d, p, v)
        for p in ps[1:]:
            hi.note(t, d, p, v)
        if squeeze:
            for p in ps:
                ac.note(t, d, p, v)

    def stamp(bar, roots, beats=(0, 1, 2), d=0.72, v=100, top=True):
        """root-position triads marching in step, fifths and all"""
        for r, b in zip(roots, beats):
            t = bar * 4 + b
            tb.note(t, d, n(r) - 24, v)
            bp.note(t, d, n(r) - 24, v + 4)
            for p in tri(r, (0, 7)):
                lo.note(t, d, p - 12, v - 8)
            for p in tri(r, (7, 12)):
                hi.note(t, d, p - 12, v - 8)
            for p in tri(r, (7, 12, 16)):
                ac.note(t, d * 0.8, p - 12, v)
            if top:
                vp.note(t, d, n(r) + 4, v - 6)
            P0.extend([(t, 'thump', 1.0, 0.0), (t + 0.012, 'spooll', 0.55, 0.22)])

    be = lambda bar, p, v=70: [vp.note(bar * 4 + 10 * U, 0.2, p, v), vp.note(bar * 4 + 11 * U, 0.2, p, v + 6)]

    # A
    stamp(0, ['D4', 'C4', 'Bb3'])
    oom(1, 0, 'D2'); pah(1, 1, ['C4', 'F#4']); oom(1, 2, 'Ab2', v=74); pah(1, 3, ['C4', 'F#4'], v=58)
    be(1, 'Bb4')
    stamp(2, ['Eb4', 'Db4', 'B3'], v=104)
    oom(3, 0, 'Eb2'); pah(3, 1, ['Db4', 'G4']); oom(3, 2, 'A2', v=76); pah(3, 3, ['C#4', 'G4'], v=60)
    for bar, beat, b, ch in [(4, 0, 'D2', ['A3', 'D4', 'F#4']), (4, 2, 'C#2', ['Bb3', 'Eb4', 'G4']), (5, 0, 'C2', ['Ab3', 'D4', 'E4']), (5, 2, 'B1', ['A3', 'Eb4', 'F4'])]:
        k = (bar - 4) * 2 + beat / 2
        oom(bar, beat, b, 0.9, 82 + 6 * k)
        pah(bar, beat + 1, ch, v=64 + 6 * k)
        P0.extend([(bar * 4 + beat, 'thump', 0.6 + 0.1 * k, 0), (bar * 4 + beat + 1, 'pat', 0.4 + 0.08 * k, 0.2)])
    oom(5, 3, 'Bb1', 0.8, 104)
    be(5, 'A4', 84)
    for b, r, ch, tp in [(0, 'A2', ['A3', 'D4', 'F#4'], 'F#5'), (1, 'A1', ['G3', 'C#4', 'E4'], 'E5'), (2, 'D2', ['F#3', 'A3', 'D4'], 'D5')]:
        oom(6, b, r, 0.72, 106)
        pah(6, b, ch, 0.6, 92)
        vp.note(24 + b, 0.6, tp, 92)
        P0.extend([(24 + b, 'thump', 1.0, 0), (24 + b + 0.012, 'spooll', 0.6, 0.22)])
    for k, p in enumerate(['D3', 'C3', 'Bb2', 'A2']):  # dust settles; the tuba strolls round to G minor
        oom(7, 2 + [0, 2, 3, 5][k] * U, p, [0.5, 0.28, 0.5, 0.28][k], 70 + 3 * k)
    # B
    CHB = {'Gm': ['Bb3', 'D4', 'G4'], 'F': ['A3', 'C4', 'F4'], 'Eb': ['G3', 'Bb3', 'Eb4'], 'A7c': ['G3', 'A3', 'E4'], 'Es7': ['G3', 'Bb3', 'Db4']}
    for bar, seq in [(8, [(0, 'G2', 'Gm'), (2, 'D2', 'Gm')]), (9, [(0, 'F2', 'F'), (2, 'C2', 'F')]), (10, [(0, 'Eb2', 'Eb'), (2, 'C#2', 'A7c')])]:
        for beat, b, q in seq:
            oom(bar, beat, b, 0.66, 80)
            pah(bar, beat + 1, CHB[q], v=62)
        hi.note(bar * 4 + 5 * U, 0.2, CHB[seq[0][2]][2], 50)
        hi.note(bar * 4 + 11 * U, 0.2, CHB[seq[1][2]][2], 50)
        P0.extend([(bar * 4, 'thump', 0.8, 0), (bar * 4 + 2, 'thump', 0.66, 0), (bar * 4 + 1, 'pat', 0.5, 0.2), (bar * 4 + 3, 'pat', 0.5, 0.2)])
    be(10, 'A4')
    stamp(11, ['D4', 'C4', 'Bb3'], v=98)
    oom(11, 3, 'A1', 0.5, 74)
    walk = {12: ['G2', 'Bb2', 'D3', 'Bb2'], 13: ['F2', 'A2', 'C3', 'A2'], 14: ['Eb2', 'G2', 'Bb2', 'Db3']}
    for bar, w in walk.items():
        for k, p in enumerate(w):
            oom(bar, k, p, 0.5, 78 if k % 2 == 0 else 66)
            ch = CHB[{12: 'Gm', 13: 'F', 14: 'Eb' if k < 2 else 'Es7'}[bar]]
            pah(bar, k + 2 * U, ch, 0.18, 60 if k % 2 else 54)
            P0.extend([(bar * 4 + k, 'thump', 0.8 if k % 2 == 0 else 0.4, 0), (bar * 4 + k + 2 * U, 'pat', 0.36, 0.2)])
    stamp(15, ['Ab3', 'Gb3', 'E3'], v=94, top=False)  # his feet follow their tune into the wrong key
    oom(15, 3, 'Eb2', 0.5, 70)
    # C: tiptoe
    for bar, (a, b), ch in [(16, ('D3', 'Ab2'), ['C4', 'F#4']), (17, ('D3', 'Ab2'), ['C4', 'F#4']), (18, ('Eb3', 'A2'), ['C#4', 'G4']), (20, ('E3', 'Bb2'), ['D4', 'G#4']), (21, ('E3', 'Bb2'), ['D4', 'G#4']), (22, ('A2', 'Eb3'), ['C#4', 'G4'])]:
        for k in range(4):
            bp.note(bar * 4 + k, 0.4, b if k % 2 else a, 84 if k % 2 == 0 else 72)
            pah(bar, k + 2 * U, ch, 0.16, 58 if k % 2 else 50, squeeze=bar > 19)
            P0.extend([(bar * 4 + k, 'thim', 0.5 if k % 2 == 0 else 0.32, 0.35), (bar * 4 + k + 2 * U, 'spoolh', 0.22, -0.4)])
    be(18, 'A4', 80)
    stamp(19, ['D4', 'C4', 'Bb3'], v=104)
    oom(19, 3, 'A1', 0.5, 80)
    be(22, 'A4', 88)
    stamp(23, ['D4', 'C4'], v=108)
    P0.append((23 * 4 + 3.0, 'ting', 0.5, 0.35))  # you could hear a pin drop
    # D: the same band, sitting down
    TRIO = [('F2', 'C3', ['A3', 'C4', 'F4']), ('E2', 'G2', ['G3', 'C4', 'E4']), ('D2', 'A2', ['A3', 'D4', 'F4']), ('C2', 'E2', ['A3', 'C4', 'E4']),
            ('Bb2', 'F2', ['F3', 'Bb3', 'D4']), ('A2', 'C3', ['F3', 'A3', 'C4']), ('G2', 'Bb2', ['F3', 'Bb3', 'D4']), ('A2', None, ['E3', 'G3', 'C#4'])]
    for k, (b, b2, v) in enumerate(TRIO):
        bar = 24 + k
        t = bar * 4
        tb.note(t, 2.9 if b2 else 1.6, b, 66)
        if b2:
            tb.note(t + 3, 0.95, b2, 60)
            bp.note(t + 3, 0.6, b2, 54)
        bp.note(t, 0.8, b, 70)
        for p in v:
            ac.note(t + 0.02, 3.9 if b2 else 2.0, p, 60)
        up = [n(p) for p in v] + [n(v[0]) + 12, n(v[1]) + 12]
        for j, (u, i) in enumerate([(3, 0), (4, 1), (5, 2), (6, 3), (8, 4), (9, 3), (11, 2)] if k < 4 else [(2, 0), (3, 1), (5, 2), (6, 3), (8, 4), (9, 2), (11, 1)]):
            if b2 or u < 7:
                (hi if up[i] > 55 else lo).note(t + u * U, 0.3, up[i], 50 - 2 * abs(j - 3))
        P0.extend([(t, 'thump', 0.34, 0), (t + 2, 'thump', 0.2, 0)] + [(t + j, 'thim', 0.2 if j % 2 else 0.14, 0.4) for j in range(4)])
    for bar in (32, 33):
        P0.extend([(bar * 4 + j, 'thim', 0.24 if j % 2 else 0.16, 0.4) for j in range(4)])
    bp.note(32 * 4, 0.8, 'A2', 50)
    bp.note(33 * 4, 0.8, 'A1', 60)
    # E: up by semitones, all of him at once this time
    for bar, beat, b, ch in [(34, 0, 'A1', ['A3', 'D4', 'F#4']), (34, 2, 'Bb1', ['Bb3', 'Eb4', 'G4']), (35, 0, 'B1', ['B3', 'E4', 'G#4']), (35, 2, 'C2', ['C4', 'F4', 'A4'])]:
        k = (bar - 34) * 2 + beat / 2
        oom(bar, beat, b, 0.9, 84 + 6 * k)
        pah(bar, beat + 1, ch, v=66 + 7 * k)
        P0.extend([(bar * 4 + beat, 'thump', 0.7 + 0.1 * k, 0), (bar * 4 + beat + 1, 'pat', 0.45 + 0.1 * k, 0.2), (bar * 4 + beat + 5 * U, 'thump', 0.35 + 0.08 * k, 0)])
    oom(35, 3, 'C#2', 0.8, 108)
    be(35, 'A4', 92)
    stamp(36, ['D4', 'C4', 'Bb3'], v=108)
    oom(36, 3, 'A1', 0.6, 92)
    walk = {37: ['G2', 'D3', 'Bb2', 'D3'], 38: ['F2', 'C3', 'A2', 'C3'], 39: ['Eb2', 'Bb2', 'C#2', 'A1']}
    for bar, w in walk.items():
        for k, p in enumerate(w):
            oom(bar, k, p, 0.55, 88 if k % 2 == 0 else 74)
            ch = CHB[{37: 'Gm', 38: 'F', 39: 'Eb' if k < 2 else 'A7c'}[bar]]
            pah(bar, k + 2 * U, ch, 0.2, 68 if k % 2 else 60)
            P0.extend([(bar * 4 + k, 'thump', 0.95 if k % 2 == 0 else 0.55, 0), (bar * 4 + k + 2 * U, 'pat', 0.5, 0.2)])
    be(39, 'A4', 92)
    for t, b, ch, tp in [(160, 'A1', ['A3', 'D4', 'F#4'], 'F#5'), (162, 'A1', ['G3', 'C#4', 'E4'], 'E5'), (164, 'D2', ['F#3', 'A3', 'D4'], 'D5')]:
        oom(0, t, b, 1.5, 112)
        pah(0, t, ch, 1.2, 98)
        vp.note(t, 0.8, tp, 100)
        P0.extend([(t, 'thump', 1.0, 0), (t + 0.012, 'spooll', 0.7, 0.22), (t + 1.02, 'pat', 0.3, 0.2)])
    be(41, 'A4', 70)
    ac_marks = [(0, 92), (28, 96), (31, 80), (56, 90), (95, 92), (96, 58), (104, 70), (112, 74), (124, 52), (127, 40), (136, 84), (144, 100), (167.9, 92)]
    bow(ac, ac_marks, acc=8, bloom=8, fade=6, weight=0.4)
    bow(tb, [(0, 104), (28, 104), (32, 92), (60, 96), (95, 108), (96, 74), (110, 82), (124, 66), (135, 80), (144, 112), (167, 110)], acc=14, bloom=4, fade=14, weight=0.6)

    # ================================================================ TUNE: him, his fiddle, and the crows
    bn = c.track('tune', 'bassoon', gain=1.5, pan=0.12, send=0.24, human=0.008, delay=-0.03)
    fd = c.track('tune', 'fiddle', gain=0, pan=-0.30, send=0.28, human=0.010, delay=-0.06)
    c1 = c.track('tune', 'clarinet', gain=-2, pan=-0.08, send=0.30, human=0.010)
    ob = c.track('tune', 'oboe', gain=-3, pan=0.34, send=0.30, human=0.010)
    c2 = c.track('tune', 'clarinet', gain=-3.5, pan=0.52, send=0.30, human=0.010)
    fl = c.track('tune', 'flute', gain=-6, pan=0.40, send=0.55)
    P1 = []

    def caw(t, low, high, d=0.55, v=92):
        """a tritone, from a semitone underneath, that loses interest"""
        for tr, p in ((c2, n(low)), (ob, n(high))):
            tr.note(t - 0.09, 0.09, p - 1, v - 14)
            tr.note(t, d * 0.62, p, v)
            tr.note(t + d * 0.62, d * 0.38, p - 2, v - 22)

    # A
    put(bn, 41, 10 * U, "A3:1 A3:1", 84)
    put(bn, 0, 0, "F#4:3! E4:3! D4:3!", 92, leg=0.8)
    put(c1, 0, 10 * U, "Eb5:1' Eb5:1' C5:2^ Bb4:2^ Ab4:2^ G4:1", 80, leg=0.8)
    caw(6 + 2 * U, 'C5', 'F#5')
    put(bn, 1, 10 * U, "Bb3:1 Bb3:1 G4:3! F4:3! Eb4:3!", 96, leg=0.8)
    put(fd, 1, 10 * U, "Bb4:1 Bb4:1 G5:3! F5:3! Eb5:3!", 84, leg=0.8)
    for b, p in ((0, 'Bb4'), (1, 'Ab4'), (2, 'F#4')):
        fd.note(8 + b, 0.7, p, 80)
    put(c1, 2, 10 * U, "E6:1' E6:1' C#6:2^ B5:2^ A5:2^ G#5:1", 82, leg=0.8)
    put(ob, 2, 10 * U, "G#5:1' G#5:1' E5:2^ D5:2^ C#5:2^ C5:1", 82, leg=0.8)
    caw(14 + 1 * U, 'C#5', 'G5')
    caw(15.0, 'C#5', 'G5', 0.4, 98)
    put(bn, 3, 11 * U, "F#3:1 D4:5! G3:1 Eb4:5! G#3:1 E4:5! A3:1 F4:4! A3:1 A3:1", 84, leg=0.94, shape=lambda x: 0.94 + 0.22 * x)
    for k, (a, b) in enumerate([('C5', 'F#5'), ('C#5', 'G5'), ('D5', 'G#5'), ('Eb5', 'A5')]):
        caw(17 + 2 * k, a, b, 0.5, 80 + 7 * k)
    put(bn, 6, 0, "F#4:3! E4:3! D4:4!", 104, leg=0.85)
    put(fd, 5, 10 * U, "A4:1 A4:1 F#5:3! E5:3! D5:4!", 92, leg=0.85)
    for b, p in ((0, 'A4'), (1, 'G4'), (2, 'A4')):
        fd.note(24 + b, 0.7, p, 88)
    c2.note(29 - 0.08, 0.08, 'B4', 50)
    c2.note(29, 0.3, 'C5', 58)
    c2.note(29.3, 0.2, 'Bb4', 44)
    # B: the lecture
    T = ["Bb3:2 A3:1 G3:2 F#3:1 G3:2 A3:1 D3:2 C3:1", "A3:2 G3:1 F3:2 E3:1 F3:2 G3:1 C3:2 Bb2:1", "G3:2 F3:1 Eb3:2 A2:1 G3:2 F3:1 E3:1 A2:1 A2:1"]
    put(bn, 7, 11 * U, "D3:1 " + ' '.join(T), 84, leg=0.82)
    put(bn, 11, 0, "F#3:3! E3:3! D3:3!", 98, leg=0.8)
    caw(47.0, 'C5', 'F#5', 0.5, 90)
    TF = transpose(T[0], 12) + ' ' + transpose(T[1], 12) + " G4:2 F4:1 Eb4:2 Bb3:1 G4:2 F4:1 Eb4:2 r:1"
    put(fd, 11, 11 * U, "D4:1 " + TF, 88, leg=0.86)
    for bar, p in ((12, 'D4'), (13, 'C4'), (14, 'Bb3')):  # an open string, sawn at
        for k in range(4 if bar < 14 else 2):
            fd.note(bar * 4 + k, 0.36, p, 70)
    MIR = ["G3:2 A3:1 Bb3:2 C4:1 Bb3:2 A3:1 D4:3", "F3:2 G3:1 A3:2 Bb3:1 A3:2 G3:1 C4:3", "Eb3:2 F3:1 G3:2 Ab3:1 Bb3:2 C4:1 Db4:3"]
    put(bn, 12, 0, ' '.join(MIR), 74, leg=0.8)
    for t, a, b in ((51, 'E5', 'Bb5'), (55, 'Eb5', 'A5')):
        caw(t, a, b, 0.45, 76)
    # the crows finish his sentence for him, in A flat, with his own wooden legs
    for tr, s in ((c1, "Eb5:1! Eb5:1! C5:3!^ Bb4:3!^ Ab4:3!^"), (ob, "Eb5:1 Eb5:1 Eb5:3!^ Db5:3!^ B4:3!^"), (c2, "Eb5:1 Eb5:1 Ab4:3!^ Gb4:3!^ E4:3!^")):
        put(tr, 14, 10 * U, s, 86, leg=0.72)
    # C: ring-a-roses, in his key and in theirs
    ring = "Eb5:2 Eb5:1 C5:2 F5:1 Eb5:3 C5:2"
    put(c1, 16, 0, ring + " r:1", 82, leg=0.78)
    put(c2, 16, 0, transpose(ring, -6) + " r:1", 82, leg=0.78)
    put(ob, 16, 11 * U, "F5:1 " + ring, 82, leg=0.78)
    put(c1, 16, 11 * U, transpose("F5:1 " + ring, -6), 80, leg=0.78)
    put(ob, 18, 1 * U, "Eb5:1' F5:1' G5:2!^ r:2 F5:1' G5:1' A5:2!^", 88)
    put(c1, 18, 1 * U, "A4:1' B4:1' C#5:2!^ r:2 B4:1' C#5:1' Eb5:2!^", 86)
    P1 += [(18 * 4 + 1, 'btnl', 0.5, -0.4), (18 * 4 + 3, 'btnl', 0.6, 0.4)]
    put(bn, 18, 10 * U, "A3:1 A3:1 F#4:3! E4:3! D4:3!", 100, leg=0.8)
    put(fd, 18, 10 * U, "A4:1 A4:1 F#5:3! E5:3! D5:3!", 92, leg=0.8)
    fall = ['C6', 'B5', 'Bb5', 'A5', 'Ab5', 'G5', 'F#5', 'F5', 'E5', 'Eb5', 'D5', 'C#5']
    for k, p in enumerate(fall):
        c1.note(76 + k * U, 0.3, p, 84 - 3 * k)
        c2.note(76 + k * U, 0.3, n(p) - 6, 80 - 3 * k)
    ring2 = transpose(ring, 2)
    put(c1, 20, 0, ring2 + " r:1", 84, leg=0.78)
    put(ob, 20, 0, "D6:2 D6:1 Bb5:2 Eb6:1 D6:3 Bb5:2 r:1", 80, leg=0.78)
    put(c2, 20, 0, transpose(ring2, -6) + " r:1", 82, leg=0.78)
    put(ob, 20, 11 * U, "Eb6:1 D6:2 D6:1 Bb5:2 Eb6:1 D6:3 Bb5:2", 84, leg=0.78)
    put(c1, 20, 11 * U, transpose("F5:1 " + ring, 2), 86, leg=0.78)
    put(fd, 20, 11 * U, transpose("F5:1 " + ring, -4), 84, leg=0.7)  # even the fiddle is humming it
    put(ob, 22, 1 * U, "G5:1' A5:1' C#6:2!^ r:2 A5:1' B5:1' Eb6:2!^", 92)
    put(c1, 22, 1 * U, "C#5:1' Eb5:1' G5:2!^ r:2 Eb5:1' F5:1' A5:2!^", 90)
    P1 += [(22 * 4 + 1, 'btnl', 0.6, 0.4), (22 * 4 + 3, 'btnl', 0.75, -0.4)]
    put(bn, 22, 10 * U, "A3:1 A3:1 F#4:3! E4:3!", 106, leg=0.8)
    put(fd, 22, 10 * U, "A4:1 A4:1 F#5:3! E5:3!", 98, leg=0.8)
    # D: Nell's bridge. The same bassoon.
    put(bn, 24, 0, "C4:3~ F4:3~ A4:6~ G4:9~ E4:3~ F4:5~ G4:1~ A4:6~ E4:9", 80, leg=1.0)
    put(fd, 24, 10 * U, "C5:1~ C5:1~ A5:3~ G5:3~ F5:3~ E5:3~ D5:6 r:4 E5:1~ E5:1~ C5:3~ B4:3~ A4:5", 74, leg=1.0)
    put(fd, 28, 0, "D5:3~ F5:3~ Bb5:6~ A5:9~ F5:3~ G5:5~ F5:1~ E5:12", 84, leg=1.0)
    put(bn, 28, 0, "F4:3~ D4:3~ Bb3:4 C4:1~ C4:1~ A3:3~ G3:3~ F3:6 Bb3:5~ A3:1~ G3:3 r:1 E4:1~ E4:1~ C#4:3~ B3:3~ A3:6", 74, leg=1.0)
    fl.line(31 * 4 + 2.5, "D6:0.5 G6:0.5 A6:0.12 E6:1.6", 80)  # who said that?
    put(bn, 32, 10 * U, "A3:1' A3:1'", 62)
    put(bn, 33, 4 * U, "A3:1' A3:1'", 68)
    # E
    put(bn, 33, 11 * U, "F#3:1 D4:5! G3:1 Eb4:5! G#3:1 E4:5! A3:1 F4:4! A3:1 A3:1", 84, leg=0.94, shape=lambda x: 0.92 + 0.26 * x)
    put(fd, 34, 11 * U, "G#4:1 E5:5! A4:1 F5:4! A4:1 A4:1", 88, leg=0.94)
    for k, (a, b) in enumerate([('C5', 'F#5'), ('C#5', 'G5'), ('D5', 'G#5'), ('Eb5', 'A5')]):
        caw(137 + 2 * k, a, b, 0.5, 80 + 7 * k)
    put(bn, 36, 0, "F#4:3! E4:3! D4:3!", 108, leg=0.8)
    put(fd, 36, 0, "F#5:3! E5:3! D5:3!", 100, leg=0.8)
    for b, p in ((0, 'A4'), (1, 'G4'), (2, 'F4')):
        fd.note(144 + b, 0.7, p, 94)
    caw(147.0, 'E5', 'Bb5', 0.45, 92)
    put(bn, 36, 11 * U, "D3:1 " + ' '.join(T), 96, leg=0.82)
    put(fd, 37, 0, "G4:2 A4:1 Bb4:2 C5:1 Bb4:2 A4:1 D5:3 F4:2 G4:1 A4:2 Bb4:1 A4:2 G4:1 C5:3 Eb4:2 F4:1 G4:2 A4:1 C#5:2 D5:1 E5:1 A4:1 A4:1", 92, leg=0.84)
    R = "D5:2 D5:1 Bb4:2 Eb5:1 D5:3 Bb4:2 D5:1 C5:2 C5:1 A4:2 D5:1 C5:3 A4:2 C5:1 Bb4:2 Bb4:1 G4:2 C5:1 E5:2 F5:1 G5:1 A5:1 A5:1"
    put(ob, 36, 11 * U, "D5:1 " + R, 86, leg=0.78)
    put(c1, 36, 11 * U, transpose("D5:1 " + R, 12).replace('A6', 'A5'), 80, leg=0.78)
    for t, (a, b, d_, e) in ((160, ('F#4', 'F#5', 'D6', 'A5')), (162, ('E4', 'E5', 'C#6', 'G5')), (164, ('D4', 'D5', 'D6', 'F#5'))):
        bn.note(t, 1.7, a, 112)
        fd.note(t, 1.7, b, 104)
        fd.note(t, 1.7, {'F#4': 'A4', 'E4': 'A4', 'D4': 'A4'}[a], 96)
        c1.note(t, 1.5, d_, 90)
        ob.note(t, 1.5, e, 90)
        c2.note(t, 1.5, a.replace('4', '5') if a != 'F#4' else 'F#5', 86)
    c2.note(166 + 2 * U - 0.09, 0.09, 'B4', 60)  # ...?
    c2.note(166 + 2 * U, 0.34, 'C5', 70)
    c2.note(167 + 0.02, 0.2, 'Bb4', 50)
    c.perc('tune', P1, gain=0)
    bow(bn, [(0, 100), (28, 106), (32, 92), (44, 100), (48, 84), (60, 90), (76, 108), (94, 112), (96, 84), (104, 94), (111, 84), (112, 80), (126, 74), (128, 62), (134, 70), (136, 88), (143, 112), (144, 116), (148, 100), (160, 118), (167, 104)], acc=12, bloom=6, fade=10)
    bow(fd, [(0, 98), (28, 106), (48, 100), (62, 96), (76, 108), (94, 112), (96, 70), (110, 78), (112, 88), (116, 100), (124, 78), (127, 60), (136, 96), (144, 114), (148, 104), (159, 110), (160, 118), (166, 110)], acc=10, bloom=8, fade=10)
    crow = [(0, 98), (16, 100), (24, 108), (48, 96), (59, 102), (66, 96), (80, 98), (92, 110), (136, 92), (147, 104), (160, 112), (165, 108), (166.5, 70), (167.9, 90)]
    for tr in (c1, ob, c2):
        bow(tr, crow, acc=14, bloom=4, fade=12)
    fl.swell(126, 128, 92, 96).swell(128, 129.2, 96, 40)

    # ================================================================ DRIVE: the Machine under the straw
    ma = c.track('drive', 'mandolin', gain=-4, pan=-0.46, send=0.16, human=0.004)
    va = c.track('drive', 'vafast', gain=-8, pan=0.40, send=0.22, human=0.006, delay=-0.1)
    ce = c.track('drive', 'cfast', gain=-5, pan=0.18, send=0.20, human=0.006, delay=-0.1)
    hn = c.track('drive', 'horns', gain=-6, pan=-0.22, send=0.42, human=0.010, delay=-0.08)
    ti = c.track('drive', 'timpani', gain=-3, pan=0.05, send=0.30, human=0.005)
    bd = c.track('drive', 'bigdrum', gain=-2, pan=0.0, send=0.25, human=0.004)
    P2 = []
    MH = "A4 F#5 E5 G4 E5 D5 F4 D5 C5 E4 C#5 E5"
    sew = {}
    up = lambda s, k: ' '.join(q if q == '.' else transpose(q + ':1', k).split(':')[0] for q in s.split())
    for b in (0, 11, 19, 36):
        sew[b] = MH
    sew[2] = up(MH, 1)
    sew[15] = up(MH, -6)
    sew[23] = ' '.join(MH.split()[:6]) + ' . . . . . .'
    sew[1] = "F#4 C5 F#4 C5 . . F#4 C5 F#4 C5 . ."
    sew[3] = "G4 C#5 G4 C#5 . . G4 C#5 G4 C#5 G4 C#5"
    sew[4] = "A4 F#5 D5 A4 F#5 D5 Bb4 G5 Eb5 Bb4 G5 Eb5"
    sew[5] = "Ab4 E5 D5 C5 E5 Ab5 A4 F5 Eb5 B4 F5 A5"
    sew[6] = "A4 F#5 D5 G4 E5 C#5 D4 . . . . ."
    gm, ff, ea = "D5 Bb5 A5 Bb4 G5 F5 D5 Bb5 A5 Bb4 G5 F#5", "C5 A5 G5 A4 F5 E5 C5 A5 G5 A4 F5 E5", "Bb4 G5 F5 G4 Eb5 D5 A4 E5 D5 G4 E5 C#5"
    sew[8], sew[9], sew[10] = gm, ff, ea
    rip = lambda s: ' '.join(' '.join(reversed(s.split()[k:k + 3])) for k in range(0, 12, 3))  # the seam ripper reads it backwards
    sew[12], sew[13], sew[14] = rip(gm), rip(ff), rip("Bb4 G5 F5 G4 Eb5 D5 Bb4 G5 F5 Db5 G5 Eb5")
    sew[16] = sew[17] = "Ab4 C5 Eb5 D5 A4 F#4 Ab4 C5 Eb5 D5 A4 F#4"
    sew[18] = "A4 C#5 E5 . . . Eb5 G5 Bb5 . . ."
    sew[20] = sew[21] = "Bb4 D5 F5 E5 B4 G#4 Bb4 D5 F5 E5 B4 G#4"
    sew[22] = "A4 C#5 E5 G5 E5 C#5 Eb5 G5 Bb5 G5 Eb5 C#5"
    sew[24], sew[25], sew[26], sew[27] = "C5 A5 G5 A4 F5 C5 " * 2, "G4 E5 D5 C5 G5 E5 " * 2, "A4 F5 E5 D5 A5 F5 " * 2, "E4 C5 B4 A4 E5 C5 " * 2
    sew[28], sew[29], sew[30], sew[31] = "F4 D5 C5 Bb4 F5 D5 " * 2, "C5 A5 G5 A4 F5 C5 " * 2, "D5 Bb5 A5 G4 F5 D5 " * 2, "E4 C#5 B4 G4 E5 C#5 A4 . . . . ."
    sew[33] = ". . . . . . A4 A4 A4 A4 A4 A4"
    sew[34] = "A4 F#5 D5 A4 F#5 D5 Bb4 G5 Eb5 Bb4 G5 Eb5"
    sew[35] = "B4 G#5 E5 B4 G#5 E5 C5 A5 F5 C#5 G5 E5"
    sew[37], sew[38], sew[39] = gm, ff, ea
    sew[40] = "A4 F#5 D5 A4 F#5 A5 G4 E5 C#5 G4 E5 G5"
    sew[41] = "D4 A4 F#4 D4 . . . . . . . ."
    lv = lambda b: 58 if 24 <= b < 32 else 64 if b == 33 else 70 if b in (1, 3) else 84 if b < 34 else 92
    for b, s in sew.items():
        for k, p in enumerate(s.split()):
            if p != '.':
                ma.note(b * 4 + k * U, 0.30, p, lv(b) + (10 if k % 3 == 0 else -8 if k % 3 == 2 else -2) + (4 * (k - 6) if b == 33 else 0))
    # celli and violas: the shuffle of a heavy man
    def chug(bar, roots, v=90):
        for k, (r, a, b) in enumerate(roots):
            t = bar * 4 + k * 4 / len(roots)
            for j in range(4 // len(roots)):
                ce.note(t + j, 0.55, r, v)
                ce.note(t + j + 2 * U, 0.26, r, v - 22)
                va.chord(t + j, 0.5, [a, b], v - 6)
                va.chord(t + j + 2 * U, 0.26, [a, b], v - 24)
    HK = [('D3', 'A3', 'F#4'), ('C3', 'G3', 'E4'), ('Bb2', 'F3', 'D4'), ('A2', 'E3', 'C#4')]
    for b in (0, 11, 19, 36):
        chug(b, HK, 104)
    chug(2, [('Eb3', 'Bb3', 'G4'), ('C#3', 'Ab3', 'F4'), ('B2', 'F#3', 'D#4'), ('Bb2', 'F3', 'D4')], 106)
    chug(15, [('Ab2', 'Eb4', 'C4'), ('F#2', 'C#4', 'Bb3'), ('E2', 'B3', 'G#3'), ('Eb2', 'Bb3', 'G3')], 96)
    chug(23, HK[:2] + [], 0) if False else None
    for k in range(2):
        ce.note(92 + k, 0.7, HK[k][0], 110)
        va.chord(92 + k, 0.7, HK[k][1:], 104)
    chug(4, [('D3', 'A3', 'F#4'), ('C#3', 'Bb3', 'G4')], 92)
    chug(5, [('C3', 'Ab3', 'E4'), ('B2', 'A3', 'F4')], 102)
    for b, (r, a, x) in enumerate([('A2', 'D4', 'F#4'), ('A2', 'C#4', 'G4'), ('D3', 'A3', 'F#4')]):
        ce.note(24 + b, 0.7, r, 112)
        va.chord(24 + b, 0.7, [a, x], 104)
    for b in (8, 12, 37):
        chug(b, [('G2', 'Bb3', 'D4'), ('D3', 'Bb3', 'G4')], 88 if b < 20 else 100)
    for b in (9, 13, 38):
        chug(b, [('F2', 'A3', 'C4'), ('C3', 'A3', 'F4')], 88 if b < 20 else 100)
    chug(10, [('Eb3', 'G3', 'Bb3'), ('C#3', 'G3', 'E4')], 92)
    chug(39, [('Eb3', 'G3', 'Bb3'), ('C#3', 'G3', 'E4')], 104)
    chug(14, [('Eb3', 'G3', 'Bb3'), ('Db3', 'G3', 'Eb4')], 92)
    chug(34, [('A2', 'A3', 'F#4'), ('Bb2', 'Bb3', 'G4')], 92)
    chug(35, [('B2', 'B3', 'G#4'), ('C3', 'C4', 'A4')], 106)
    for t, r, a, x in ((160, 'A2', 'D4', 'F#4'), (162, 'A2', 'C#4', 'G4'), (164, 'D3', 'A3', 'F#4')):
        for k in range(6 if t < 164 else 1):
            ce.note(t + k * U, 0.28 if t < 164 else 1.7, r, 116 - 3 * (k % 3))
            va.chord(t + k * U, 0.28 if t < 164 else 1.7, [a, x], 108 - 4 * (k % 3))
    for b, r, a in ((24, 'F3', 'C4'), (25, 'E3', 'C4'), (26, 'D3', 'A3'), (27, 'C3', 'A3'), (28, 'Bb2', 'F3'), (29, 'A2', 'F3'), (30, 'G2', 'D4'), (31, 'A2', 'C#4')):
        for k in range(4 if b < 31 else 2):
            ce.note(b * 4 + k, 0.8, r, 62)
    # horns
    def hs(t, d, ps, v):
        hn.chord(t, d, ps, v)
    for b in (0, 11, 19, 36):
        for k, ps in enumerate((['A3', 'D4', 'F#4'], ['G3', 'C4', 'E4'], ['F3', 'Bb3', 'D4'])):
            hs(b * 4 + k, 0.75, ps, 100)
    for k, ps in enumerate((['Bb3', 'Eb4', 'G4'], ['Ab3', 'C#4', 'F4'], ['F#3', 'B3', 'D#4'])):
        hs(8 + k, 0.75, ps, 104)
    for k, ps in enumerate((['A3', 'D4', 'F#4'], ['G3', 'C#4', 'E4'], ['F#3', 'A3', 'D4'])):
        hs(24 + k, 0.75 if k < 2 else 1.2, ps, 108)
    for k, ps in enumerate((['A3', 'D4', 'F#4'], ['G3', 'C4', 'E4'])):
        hs(92 + k, 0.75, ps, 108)
    for t, ps in ((16, ['A3', 'D4']), (18, ['Bb3', 'Eb4']), (20, ['Ab3', 'E4']), (22, ['A3', 'F4']), (136, ['A3', 'D4']), (138, ['Bb3', 'Eb4']), (140, ['B3', 'E4']), (142, ['C4', 'F4'])):
        hs(t, 1.7, ps, 84 + (t % 16 if t < 100 else (t - 136) * 3))
    for t, d, ps in ((32, 3.8, ['Bb3', 'D4']), (36, 3.8, ['A3', 'C4']), (40, 1.9, ['G3', 'Bb3']), (42, 1.6, ['G3', 'C#4']), (48, 3.8, ['Bb3', 'D4']), (52, 3.8, ['A3', 'C4']), (56, 1.9, ['G3', 'Bb3']), (58, 1.6, ['G3', 'Db4']),
                     (148, 3.8, ['D4', 'G4']), (152, 3.8, ['C4', 'F4']), (156, 1.9, ['Bb3', 'Eb4']), (158, 1.6, ['C#4', 'E4']), (160, 1.8, ['A3', 'D4', 'F#4']), (162, 1.8, ['G3', 'C#4', 'E4']), (164, 1.9, ['F#3', 'A3', 'D4'])):
        hs(t, d, ps, 78 if t < 100 else 100)
    for t, d, p in ((100, 4, 'G3'), (104, 4, 'F3'), (108, 4, 'E3'), (112, 4, 'D3'), (116, 4, 'C3'), (120, 4, 'D3'), (124, 2, 'E3')):
        hn.note(t, d * 0.98, p, 66)
    # drums that belong to bosses
    for b, ps in ((0, ('D3', 'C3', 'Bb2')), (2, ('Eb3', 'C#3', 'B2')), (6, ('A2', 'A2', 'D3')), (11, ('D3', 'C3', 'Bb2')), (15, ('Ab2', 'F#2', 'E2')), (19, ('D3', 'C3', 'Bb2')), (23, ('D3', 'C3')), (36, ('D3', 'C3', 'Bb2'))):
        for k, p in enumerate(ps):
            ti.note(b * 4 + k, 0.9, p, 104)
            bd.note(b * 4 + k, 0.6, 'C3', 100)
            P2.extend([(b * 4 + k, 'deep', 1.0, 0)])
    for b, seq in {4: ['D3', 'C#3'], 5: ['C3', 'B2'], 8: ['G2', 'D3'], 9: ['F2', 'C3'], 10: ['Eb2', 'C#3'], 12: ['G2', 'D3'], 13: ['F2', 'C3'], 14: ['Eb3', 'C#3'], 34: ['A2', 'Bb2'], 35: ['B2', 'C3'], 37: ['G2', 'D3'], 38: ['F2', 'C3'], 39: ['Eb3', 'C#3']}.items():
        for k, p in enumerate(seq):
            ti.note(b * 4 + k * 2, 0.8, p, 80 if b < 34 else 94)
    for k in range(24):  # a roll, from nowhere
        ti.note(128 + k * U, 0.4, 'A2', 26 + 2.2 * k)
    for t in (160, 162, 164):
        for k in range(6 if t < 164 else 1):
            ti.note(t + k * U, 0.5 if t < 164 else 2, 'A2' if t < 164 else 'D3', 112 if k == 0 else 74)
        bd.note(t, 1.0, 'C3', 112)
    run = 'X-oxo-X-oxo-'
    for b in list(range(0, 7)) + list(range(8, 23)) + list(range(34, 40)):
        if b in (1, 3):
            P2 += grid({'mach': 'X-o...X-o...', 'snip': '...o.....o..'}, b * 4, 1, 4, {'mach': (-0.25, 0.7), 'snip': (0.4, 0.5)})
        elif b == 6:
            P2 += grid({'machh': 'X..X..X.....'}, b * 4, 1, 4, {'machh': (-0.2, 0.9)})
        elif 16 <= b < 23 and b != 19:
            P2 += grid({'mach': 'x-ox-ox-ox-o', 'snip': '..o..o..o..o'}, b * 4, 1, 4, {'mach': (-0.25, 0.7), 'snip': (0.4, 0.5)})
        else:
            P2 += grid({'mach': run, 'snip': '...x.....x.o', 'pat': '...x.....x..'}, b * 4, 1, 4, {'mach': (-0.25, 0.85), 'snip': (0.4, 0.55), 'pat': (0.15, 0.6)})
    for b in range(24, 31):
        P2 += grid({'mach': 'o--o--o--o--'}, b * 4, 1, 4, {'mach': (-0.25, 0.6)})
    P2 += grid({'mach': '......------'}, 33 * 4, 1, 4, {'mach': (-0.25, 0.9)})
    P2 += grid({'mach': 'X-xX-xX-xX-x'}, 40 * 4, 1, 4, {'mach': (-0.25, 0.9)})
    P2 += [(t, 'deep', 1.0, 0) for t in (160, 162, 164)] + [(163 + k * U, 'btn', 0.4 + 0.1 * k, -0.4 + 0.2 * k) for k in range(3)]
    for b in (7, 14, 22):
        P2 += [(b * 4 + 3 + k * U / 2, 'btn', 0.3 + 0.07 * k, -0.5 + 0.2 * k) for k in range(6)]
    c.perc('drive', P2, gain=1.5, send=0.08)
    bow(va, [(0, 100), (28, 108), (32, 88), (60, 96), (76, 104), (95, 108), (136, 90), (144, 112), (160, 116), (167, 104)], acc=8, bloom=2, fade=6, weight=0.5)
    bow(ce, [(0, 102), (28, 108), (32, 92), (60, 98), (76, 104), (95, 108), (96, 62), (124, 62), (136, 94), (144, 112), (160, 118), (167, 104)], acc=10, bloom=2, fade=6, weight=0.5)
    bow(hn, [(0, 100), (28, 110), (32, 72), (46, 80), (60, 80), (76, 106), (95, 110), (100, 60), (112, 72), (124, 60), (136, 84), (144, 114), (148, 92), (158, 104), (160, 118), (166, 104)], acc=10, bloom=8, fade=10, weight=0.5)
    return c


if __name__ == '__main__':
    c = build()
    r = c.render(workers=2)
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), spectrum(y))
    print('all', round(lufs(c.crop(sum(r.values()))), 1), round(c.seconds, 1), 's')
