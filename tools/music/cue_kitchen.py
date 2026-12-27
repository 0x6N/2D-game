"""The Kitchen (fight music). January, the pipes frozen, supper going cold, and somebody who keeps starting a sentence.

5/4 at 150: a bar lasts exactly two seconds, so the clock on the wall (spool: tick on one, tock on the 'and' of three) is a
real clock, one knock a second, and it does not care. The speaker (bassoon) gets as far as the first two notes of the Stitch,
A | F, and the tock shuts her up. Then three notes. Then it all comes out at once, and she stops herself.

  * the frozen E: the Stitch is A | F. E, but in here the E has gone to E flat (the Phrygian shadow). It thaws in bar 15.
  * the piano mutters the same thing underneath all night, D A F Eb D | D A F Eb ... and always leaves out the last word.
  * the bass is the lament: in bars 9-13 it goes down by semitones, then climbs A Bb B C C# D E to F major and the cello.
  * bars 21-25: the kettle that sang in B flat. Root, then third, then the ninth nobody can stand; then it is taken off the hob.
  * bar 26: two seconds of kitchen. A bird, in January, at night.

Stems: base (always), tune (in a fight), drive (when it heats up)."""
from lib import *
from themes import *
from perc import grid

BPM = 150
BARS = 34
METER = 5
KEY = 'Dm'
HOLE = 4.5      # the last quaver of the bar, where the missing word goes

# One cell per half bar: root, up, the tenth, a step down, a step down. The second half of a bar loses its last note.
CELL = {
    'Dm': 'D2 A2 F3 Eb3 D3', 'Eb/D': 'D2 Bb2 G3 F3 Eb3', 'Cm': 'C2 G2 Eb3 D3 C3', 'Bb': 'Bb1 F2 D3 C3 Bb2', 'A7': 'A1 E2 C#3 Bb2 A2',
    'Dm/F': 'F2 D3 A3 G3 F3', 'Gm7': 'G2 D3 Bb3 A3 G3', 'Eb/G': 'G2 Eb3 Bb3 A3 G3', 'A7^': 'A2 E3 C#4 Bb3 A3',
    'A7/C#': 'C#2 A2 E3 D3 C#3', 'F7/C': 'C2 A2 F3 Eb3 C3', 'Bbmaj7': 'Bb1 F2 D3 C3 A2', 'F7/A': 'A1 F2 C3 Bb2 A2', 'Eb/Bb': 'Bb1 G2 Eb3 D3 Bb2',
    'G7/B': 'B1 G2 D3 C3 G2', 'C7': 'C2 G2 E3 D3 C3', 'Dm7': 'D2 A2 F3 E3 D3', 'C9/E': 'E2 C3 G3 F3 E3', 'C7/E': 'E2 C3 G3 Bb3 C4',
}
PCS = {
    'Dm': 'D F A', 'Eb/D': 'Eb G Bb D', 'Cm': 'C Eb G', 'Bb': 'Bb D F', 'A7': 'A C# E G', 'Dm/F': 'D F A', 'Gm7': 'G Bb D F', 'Eb/G': 'Eb G Bb', 'A7^': 'A C# E G',
    'A7/C#': 'A C# E G', 'F7/C': 'F A C Eb', 'Bbmaj7': 'Bb D F A', 'F7/A': 'F A C Eb', 'Eb/Bb': 'Eb G Bb', 'G7/B': 'G B D F', 'C7': 'C E G Bb', 'Dm7': 'D F A C',
    'C9/E': 'C E G D', 'C7/E': 'C E G Bb', 'F': 'F A C', 'Am/C': 'A C E', 'F/A': 'F A C', 'Bb7/Ab': 'Bb D F Ab', 'A7b9': 'A C# E G Bb',
}
# In the thaw the cell no longer stops itself: ten quavers, one chord to the bar.
THAW = {
    'F': 'F2 C3 A3 G3 F3 C3 F3 A3 C4 A3', 'C7/E': 'E2 C3 G3 F3 E3 C3 E3 G3 Bb3 G3', 'Dm7': 'D2 A2 F3 E3 D3 A2 D3 F3 C4 A3', 'Am/C': 'C2 A2 E3 D3 C3 A2 C3 E3 A3 E3',
    'Bb': 'Bb1 F2 D3 C3 Bb2 F2 Bb2 D3 F3 D3', 'F/A': 'A1 F2 C3 Bb2 A2 F2 A2 C3 F3 C3', 'Gm7': 'G1 D2 Bb2 A2 G2 D2 G2 Bb2 F3 D3', 'Bb7/Ab': 'Ab1 F2 D3 C3 Bb2 D3 F3 Ab3 Bb3 D4',
    'A7b9': 'A1 E2 C#3 Bb2 A2 C#3 E3 G3 Bb3 C#4',
}
A1 = [('Dm', 'Dm'), ('Dm', 'Dm'), ('Dm', 'Eb/D'), ('Eb/D', 'Dm'), ('Dm', 'Cm'), ('Bb', 'A7'), ('Dm/F', 'Gm7'), ('Eb/G', 'A7^')]
A2 = [('Dm', 'Dm'), ('A7/C#', 'A7/C#'), ('F7/C', 'F7/C'), ('Bbmaj7', 'Bbmaj7'), ('F7/A', 'Eb/Bb'), ('G7/B', 'C7'), ('A7/C#', 'Dm7'), ('C9/E', 'C7/E')]
B = ['F', 'C7/E', 'Dm7', 'Am/C', 'Bb', 'F/A', 'Gm7', 'Bb7/Ab', 'A7b9']
A3 = A2[:4] + A1[4:]
STOP = 25       # bar index of the silence
CH = A1 + A2 + [(q, q) for q in B] + [('A7', 'A7')] + A3


def _pcs(s):
    return sorted(n(p + '4') % 12 for p in s.split())


def _bass(q):
    return n((CELL.get(q) or THAW[q]).split()[0]) % 12


CHORD_MAP = [[b * 5 + h * 2.5, _pcs(PCS[q]), _bass(q)] for b, two in enumerate(CH) for h, q in enumerate(two) if h == 0 or q != two[0]]


# ---------------------------------------------------------------- players who breathe
FLAGS = '~!.<>/'


def sing(tr, t, seq, vel=80, legato=0.97, shape=None):
    """Track.line for the solo and section presets, which ignore key velocity: every note's dynamics are drawn on the
    expression controller instead. Flags: ! accent, ~ slur, . short, < grow, > fade, / cut dead."""
    items = [(q.split(':')[0], float(q.split(':')[1].rstrip(FLAGS)), q.split(':')[1]) for q in seq.split()]
    total, at = sum(i[1] for i in items), 0.0
    for name, dur, raw in items:
        if name != 'r':
            fl = raw[len(raw.rstrip(FLAGS)):]
            v = vel * (shape(at / total) if shape else 1) * (1.1 if '!' in fl else 1)
            ln = dur * (0.5 if '.' in fl else 1.04 if '~' in fl else 1.0 if '/' in fl else legato)
            k = 0.0
            while k < ln - 1e-6:
                x = k / ln
                e = 0.5 + 0.62 * x if '<' in fl else 1.04 - 0.62 * x if '>' in fl else 0.88 + 0.17 * np.sin(np.pi * min(1, 0.12 + x * 1.05)) if dur >= 1 else 1.0
                if '!' in fl:
                    e *= 1 + 0.16 * np.exp(-k / 0.3)
                if '/' in fl:
                    e *= min(1, (ln - k) / 0.12)
                tr.cc.append((t + at + k + tr.delay, 11, int(max(0, min(127, 96 * v * e / 80)))))
                k += 0.05
            if '/' in fl:
                tr.cc.append((t + at + ln + tr.delay, 11, 0))
            tr.note(t + at, ln, name, max(1, min(127, v)))
        at += dur
    return tr


def build():
    c = Cue('kitchen', BPM, BARS * METER, space='chamber', seed=5)
    assert len(CH) == BARS
    bar = lambda b: (b - 1) * 5.0       # bars are numbered from 1, as on a stand
    arch = lambda x: 0.92 + 0.14 * np.sin(np.pi * x)
    # ================================================================ base: a kitchen, and a clock in it
    pno = c.track('base', 'piano', gain=0, pan=-0.06, send=0.16, human=0.006, vel_human=4)
    db_ = c.track('base', 'bpizz', gain=-6, pan=0.12, send=0.14, human=0.006)
    ice = c.track('base', 'celesta', gain=-6, pan=0.36, send=0.6, human=0.02)
    frost = c.track('base', 'vtrem', gain=-17, pan=-0.3, send=0.5)
    warm = c.track('base', 'vaslow', gain=-13, pan=0.05, send=0.5)
    ket = c.track('base', 'whistle', gain=-14, pan=0.42, send=0.45, human=0)
    bird = c.track('base', 'flute', gain=-9, pan=0.6, send=0.8, human=0.01)
    lean = [1.0, 0.70, 0.94, 0.80, 0.66]
    for b, two in enumerate(CH):
        if b == STOP:
            continue
        t = b * 5.0
        thaw = 16 <= b < STOP
        loud = 78 if b < 8 else 84 if b < 16 else 72 + (b - 16) * 2.6 if thaw else 92
        cells = [THAW[two[0]].split()] if thaw else [CELL[two[0]].split(), CELL[two[1]].split()[:4]]
        for h, cell in enumerate(cells):
            for k, p in enumerate(cell):
                hold = 2.2 if k % 5 == 0 else 0.62
                pno.note(t + h * 2.5 + k * 0.5, hold, p, loud * lean[k % 5] * (0.95 if h or k >= 5 else 1))
        for h, q in enumerate(two):
            root = n((THAW[q] if thaw else CELL[q]).split()[0])
            if h == 0 or q != two[0] or b % 2:
                db_.note(t + h * 2.5, 1.2, root if root >= 33 else root + 12, 84 - 10 * h)
    # the lullaby, frozen: one drop at a time, in the holes
    for b, k, p in [(1, HOLE, 'A5'), (2, 3.0, 'F6'), (3, HOLE, 'Eb6'), (4, 1.5, 'G5'), (5, 4.0, 'Eb6'), (6, 1.0, 'D6'), (6, HOLE, 'F5'), (7, 4.0, 'D6'), (8, HOLE, 'E6')]:
        ice.note(bar(b) + k, 2.5, p, 70)
        if b in (2, 4, 6):
            ice.note(bar(b) + k + 0.5, 1.5, n(p), 44)
    # ... and running water
    drip = {'F': 'C6 A5 G5 A5 F5', 'C7/E': 'C6 G5 E5 G5 Bb5', 'Dm7': 'C6 A5 F5 A5 E5', 'Am/C': 'C6 A5 E5 A5 G5', 'Bb': 'D6 Bb5 F5 A5 C6', 'F/A': 'C6 A5 F5 A5 C6', 'Gm7': 'D6 Bb5 G5 A5 F5'}
    for i, q in enumerate(B[:7]):
        for k, p in enumerate(drip[q].split()):
            ice.note(bar(17 + i) + 0.5 + k, 1.2, p, 50 + 2 * i - 4 * (k % 2))
    return c


if __name__ == '__main__':
    c = build()
    r = c.render()
    for k, x in r.items():
        print(k, round(lufs(c.crop(x)), 1), spectrum(c.crop(x)))
    balance(c)
