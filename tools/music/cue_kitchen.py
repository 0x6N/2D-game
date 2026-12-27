"""The Kitchen (fight music). January, the pipes frozen, supper going cold, and somebody who keeps starting a sentence.

5/4 at 150: a bar lasts exactly two seconds, so the clock on the wall (spool: tick on one, tock on the 'and' of three) is a
real clock, one knock a second, and it does not care. The speaker (bassoon) gets as far as the first two notes of the Stitch,
A | F, and the tock shuts her up. Then three notes. Then it all comes out at once, and she stops herself.

  * the frozen E: the Stitch is A | F. E, but in here the E has gone to E flat (the Phrygian shadow). It thaws in bar 15.
  * the piano mutters the same thing underneath all night, D A F Eb D | D A F Eb ... and always leaves out the last word.
  * the celesta drips Nell's whole first verse, one frozen drop at a time, bars 1-16. Nobody notices.
  * the bass is the lament: bars 9-13 go down by semitones, then climb A Bb B C C# D E to F major and the cello.
  * bars 17-25, what she meant to say. It sings straight through the clock, and the groove follows her and not the clock. Leaps of a sixth,
    a seventh, a ninth; then the violin, over the lullaby's bridge in the cello, reaches the real Stitch at last: A | F ... E D C sharp -
  * meanwhile the kettle that sang in B flat: root, third, root of the German sixth, then the ninth nobody can stand. Off the hob.
  * bar 26: two seconds of kitchen. A bird, in January, at night.
  * bars 27-34: all of it at once. In bar 33 she stops waiting for the clock, runs straight over it, gets to the end half a bar early on
    the kettle's note and the kettle's chord, and it still does not get said. (It gets said in cue_shears.)

Stems: base (always), tune (in a fight), drive (when it heats up)."""
import re
from lib import *
from themes import *
from perc import grid

BPM = 150
BARS = 34
METER = 5
DOORS = [1, 9, 17, 27]  # bars where a new room may come in, one after another (see render_all.doors)
KEY = 'Dm'
STOP = 26       # the silent bar (bars are numbered from 1, as on a stand)
HOLE = 4.5      # the last quaver of the bar, where the missing word goes

# The mutter, one cell per half bar: root, up, the tenth, a step down, a step down. The second half of a bar loses its last note.
CELL = {
    'Dm': 'D2 A2 F3 Eb3 D3', 'Eb/D': 'D2 Bb2 G3 F3 Eb3', 'Cm': 'C2 G2 Eb3 D3 C3', 'Bb': 'Bb1 F2 D3 C3 Bb2', 'A7': 'A1 E2 C#3 Bb2 A2', 'A7sus': 'A1 E2 D3 Bb2 A2',
    'Dm/F': 'F2 D3 A3 G3 F3', 'Gm7': 'G2 D3 Bb3 A3 G3', 'Eb/G': 'G2 Eb3 Bb3 A3 G3', 'A7^': 'A2 E3 C#4 Bb3 A3',
    'A7/C#': 'C#2 A2 E3 D3 C#3', 'F7/C': 'C2 A2 F3 Eb3 C3', 'Bbmaj7': 'Bb1 F2 D3 C3 A2', 'F7/A': 'A1 F2 C3 Bb2 A2', 'Eb/Bb': 'Bb1 G2 Eb3 D3 Bb2',
    'G7/B': 'B1 G2 D3 C3 G2', 'C7': 'C2 G2 E3 D3 C3', 'Dm7': 'D2 A2 F3 E3 D3', 'C9/E': 'E2 C3 G3 F3 E3', 'C7/E': 'E2 C3 G3 Bb3 C4', 'Bb7/Ab^': 'Ab2 F3 Bb3 Ab3 F3',
}
# In the thaw it no longer stops itself: ten quavers, one chord to the bar.
THAW = {
    'F': 'F2 C3 A3 G3 F3 C3 F3 A3 C4 A3', 'C7/E': 'E2 C3 G3 F3 E3 C3 E3 G3 Bb3 G3', 'Dm7': 'D2 A2 F3 E3 D3 A2 D3 F3 C4 A3', 'Am/C': 'C2 A2 E3 D3 C3 A2 C3 E3 A3 E3',
    'Bb': 'Bb1 F2 D3 C3 Bb2 F2 Bb2 D3 F3 D3', 'F/A': 'A1 F2 C3 Bb2 A2 F2 A2 C3 F3 C3', 'Gm7': 'G1 D2 Bb2 A2 G2 D2 G2 Bb2 D3 Bb2', 'Bb7/Ab': 'Ab1 F2 D3 C3 Bb2 D3 F3 Ab3 Bb3 D4',
    'A7b9': 'A1 E2 C#3 Bb2 A2 C#3 E3 G3 Bb3 C#4',
}
# chord tones, and the violas' low-high-middle (the Machine's three needles)
PCS = {
    'Dm': 'D F A', 'Eb/D': 'Eb G Bb D', 'Cm': 'C Eb G', 'Bb': 'Bb D F', 'A7': 'A C# E G', 'Dm/F': 'D F A', 'Gm7': 'G Bb D F', 'Eb/G': 'Eb G Bb', 'A7^': 'A C# E G Bb', 'A7sus': 'A D E G',
    'A7/C#': 'A C# E G', 'F7/C': 'F A C Eb', 'Bbmaj7': 'Bb D F A', 'F7/A': 'F A C Eb', 'Eb/Bb': 'Eb G Bb', 'G7/B': 'G B D F', 'C7': 'C E G Bb', 'Dm7': 'D F A C',
    'C9/E': 'C E G D', 'C7/E': 'C E G Bb', 'F': 'F A C', 'Am/C': 'A C E', 'F/A': 'F A C', 'Bb7/Ab': 'Bb D F Ab', 'Bb7/Ab^': 'Bb D F Ab', 'A7b9': 'A C# E G Bb',
}
MID = {
    'Dm': 'A3 F4 D4', 'Eb/D': 'Bb3 G4 Eb4', 'Cm': 'G3 Eb4 C4', 'Bb': 'F3 D4 Bb3', 'A7': 'E3 C#4 A3', 'Dm/F': 'A3 F4 D4', 'Gm7': 'Bb3 G4 D4', 'Eb/G': 'Bb3 G4 Eb4', 'A7^': 'G3 E4 C#4',
    'A7/C#': 'G3 E4 C#4', 'F7/C': 'A3 F4 C4', 'Bbmaj7': 'F3 D4 A3', 'F7/A': 'A3 F4 C4', 'Eb/Bb': 'G3 Eb4 Bb3', 'G7/B': 'G3 F4 D4', 'C7': 'G3 E4 C4', 'Dm7': 'A3 F4 D4', 'C9/E': 'G3 E4 C4', 'C7/E': 'Bb3 G4 E4',
    'F': 'A3 F4 C4', 'Am/C': 'A3 E4 C4', 'F/A': 'A3 F4 C4', 'Bb7/Ab': 'Ab3 F4 D4', 'Bb7/Ab^': 'Ab3 F4 Bb3', 'A7b9': 'G3 E4 C#4',
}
A1 = [('Dm', 'Dm'), ('Dm', 'Dm'), ('Dm', 'Eb/D'), ('Eb/D', 'Dm'), ('Dm', 'Cm'), ('Bb', 'A7'), ('Dm/F', 'Gm7'), ('Eb/G', 'A7^')]
A2 = [('Dm', 'Dm'), ('A7/C#', 'A7/C#'), ('F7/C', 'F7/C'), ('Bbmaj7', 'Bbmaj7'), ('F7/A', 'Eb/Bb'), ('G7/B', 'C7'), ('A7/C#', 'Dm7'), ('C9/E', 'C7/E')]
B = ['F', 'C7/E', 'Dm7', 'Am/C', 'Bb', 'F/A', 'Gm7', 'Bb7/Ab', 'A7b9']
A3 = A2[:4] + A1[4:6] + [('Dm/F', 'Eb/G'), ('Bb7/Ab^', 'A7^')]     # her last word is the kettle's note, over the kettle's chord
CH = A1 + A2 + [(q, q) for q in B] + [('A7sus', 'A7sus')] + A3


def cell(q, b):
    return (THAW[q] if 17 <= b < STOP else CELL[q]).split()


def pcs(s):
    return sorted(n(p + '4') % 12 for p in s.split())


CHORD_MAP = [[b * 5 + h * 2.5, pcs(PCS[q]), n(cell(q, b + 1)[0]) % 12] for b, two in enumerate(CH) for h, q in enumerate(two) if h == 0 or q != two[0]]

# ---------------------------------------------------------------- players who breathe
SPEAK = dict(violin=22, vfast=66, cello=40, horns=24, bassoon=14, vafast=70, cfast=74, bfast=130, bpizz=30, vaslow=60, vtrem=40)  # ms a player needs to speak: start that early
FLAGS = '~!.<>/'


def sing(tr, t, seq, vel=80, legato=0.97, shape=None, bite=112):
    """Track.line for the solo and section presets, which ignore key velocity: every note's dynamics are drawn on the
    expression controller instead (bite only sharpens the attack). Flags: ! accent, ~ slur, . short, < grow, > fade, / cut dead."""
    items = [(q.split(':')[0], float(q.split(':')[1].rstrip(FLAGS)), q.split(':')[1]) for q in seq.split()]
    total, at = sum(i[1] for i in items), 0.0
    for name, dur, raw in items:
        if name != 'r':
            fl = raw[len(raw.rstrip(FLAGS)):]
            v = vel * (shape(at / total) if shape else 1) * (1.1 if '!' in fl else 1)
            ln = dur * 0.55 if '.' in fl else dur + 0.05 if '~' in fl else dur if '/' in fl else dur * legato
            if tr.inst == 'bassoon':  # evened out, note by note; played softer and nearer, so that there is breath left to do it with
                v *= 0.7 * 10 ** (-uneven_breath(tr.inst, name, ln * 60 / BPM) / 29.2)
            k = 0.0
            while k < min(ln, dur) - 1e-6:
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
            tr.note(t + at, ln, int(name) if name.isdigit() else name, bite)
        at += dur
    return tr


def build():
    c = Cue('kitchen', BPM, BARS * METER, space='chamber', seed=5)
    assert len(CH) == BARS
    bar = lambda b, k=0.0: (b - 1) * 5.0 + k
    seat = lambda stem, inst, **k: c.track(stem, inst, delay=-SPEAK.get(inst, 0) / 1000 * BPM / 60, **k)
    up = lambda q: transpose(q, 12)
    dry = lambda q: re.sub(r':0\.5 (?=\S+:1)', ':0.5. ', q)     # the bassoon taps its upbeats
    arch = lambda x: 0.92 + 0.14 * np.sin(np.pi * x)
    grow = lambda x: 0.86 + 0.24 * x
    # ================================================================ base: a kitchen, and a clock in it
    pno = seat('base', 'piano', gain=0, pan=-0.06, send=0.16, human=0.006, vel_human=4)
    db_ = seat('base', 'bpizz', gain=-3, pan=0.12, send=0.14, human=0.006)
    ice = seat('base', 'celesta', gain=-5, pan=0.36, send=0.6, human=0.02)
    frost = seat('base', 'vtrem', gain=-10, pan=-0.3, send=0.6)
    warm = seat('base', 'vaslow', gain=-12, pan=0.05, send=0.5)
    ket = seat('base', 'whistle', gain=-4, pan=0.42, send=0.45, human=0)
    bird = seat('base', 'flute', gain=-6, pan=0.62, send=0.8, human=0.008)
    lean = [1.0, 0.70, 0.94, 0.80, 0.66]
    for b, two in enumerate(CH, 1):
        if b == STOP:
            continue
        t, thaw = bar(b), 17 <= b < STOP
        loud = 78 if b <= 8 else 79 + (b - 9) if b <= 16 else 70 + (b - 17) * 2.8 if thaw else 90
        for h, p in enumerate(cell(two[0], b) if thaw else cell(two[0], b) + cell(two[1], b)[:4]):
            ring = 0.62 if h % 5 else 2.2 if h == 0 or thaw else 1.4      # the tick rings, the tock is dry
            pno.note(t + h * 0.5, ring, p, loud * lean[h % 5] * (0.95 if h >= 5 else 1))
            if b > STOP:        # now the mutter shakes
                low = cell(two[h // 5], b)
                pno.note(t + h * 0.5 + 0.25, 0.24, n(low[0]) + 12 if h % 5 < 2 else low[1], 54)
        for h, q in enumerate(two):
            root, dub = map(n, cell(q, b)[:2])
            if thaw:            # she sings in three, three, two, two, and never mind the clock
                for k, p, v in [(0, root, 86), (1.5, dub, 68), (3, root, 76), (4, dub, 66)][2 * h:2 * h + 2]:
                    db_.note(t + k, 0.95, p, v)
                continue
            db_.note(t + h * 2.5, 1.0, root, 86 - 10 * h)
            if b >= 9:          # a heart: as slow as the clock, and not quite with it
                db_.note(t + h * 2.5 + 1.0, 0.8, dub, 70)
    # the lullaby, frozen solid: one drop at a time, in the holes
    for b, k, p in [(1, HOLE, 'A5'), (2, 3.0, 'F6'), (3, HOLE, 'Eb6'), (4, 1.5, 'G5'), (5, 4.0, 'Eb6'), (6, 1.0, 'D6'), (6, HOLE, 'F5'), (7, HOLE, 'D6'), (8, 1.5, 'C6'), (8, 3.0, 'E5'), (8, 4.0, 'C#6'),
                    (9, HOLE, 'A5'), (10, 2.0, 'A6'), (10, 4.0, 'G6'), (11, HOLE, 'F6'), (12, 2.0, 'F6'), (12, 3.5, 'E6'), (13, HOLE, 'D6'), (14, 3.5, 'E6'), (15, HOLE, 'D6'), (16, 2.0, 'C6')]:
        ice.note(bar(b, k), 1.4, p, 72)
        if b in (2, 4, 6, 10, 12):
            ice.note(bar(b, k + 0.5), 1.0, p, 44)
    # ... and then running
    drip = {'F': 'C6 A5 G5 A5 F5', 'C7/E': 'C6 G5 E5 G5 Bb5', 'Dm7': 'C6 A5 F5 A5 E5', 'Am/C': 'C6 A5 E5 A5 G5', 'Bb': 'D6 F6 D6 C6 F5', 'F/A': 'C6 F6 C6 F6 C6', 'Gm7': 'D6 G6 D6 G6 D6'}
    for i, q in enumerate(B[:7]):
        for k, p in enumerate(drip[q].split()):
            ice.note(bar(17 + i, 0.5 + k), 0.95, p, 50 + 2 * i - 4 * (k % 2))
    # what was cut off goes on hanging in the cold air for a while
    sing(frost, bar(1, 2.5), "F5:4<", 70)
    sing(frost, bar(2, 1.5), "F5:3.5>", 74)
    sing(frost, bar(3, 2.5), "Eb5:4<", 78)
    sing(frost, bar(4, 1.5), "Eb5:1 D5:2.5>", 78)
    pad = {'F': 'A3 C4 F4', 'C7/E': 'G3 C4 E4', 'Dm7': 'A3 C4 F4', 'Am/C': 'A3 C4 E4', 'Bb': 'Bb3 D4 F4', 'F/A': 'A3 C4 F4', 'Gm7': 'G3 Bb3 D4', 'Bb7/Ab': 'Ab3 D4 F4', 'A7b9': 'G3 C#4 E4'}
    for i, q in enumerate(B):
        warm.chord(bar(17 + i), 5.02 if i < 8 else 4.9, pad[q].split(), 72)
    warm.swell(bar(17), bar(20), 40, 84).swell(bar(20), bar(22), 84, 72).swell(bar(22), bar(26) - 0.2, 72, 124)
    # the kettle that sang in B flat
    ket.note(bar(20, 4.0), 0.27, 'Ab6', 80).note(bar(20, 4.25), 0.27, 'A6', 80).note(bar(20, 4.5), 25.45, 'Bb6', 80)
    for k in np.arange(0, 25.95, 0.05):
        x = k / 25.95
        ket.cc.append((bar(20, 4.0) + k, 11, int(min(127, (14 + 108 * x ** 1.7) * (1 + 0.09 * np.sin(k * 15.7) * (1 - 0.6 * x))))))
    ket.cc += [(bar(26, -0.03), 11, 40), (bar(26), 11, 0)]
    # somebody else's bird
    bird.cc.append((bar(26), 11, 92))
    bird.note(bar(26, 3.0), 0.46, 'D6', 80).note(bar(26, 3.5), 0.46, 'G6', 80).note(bar(26, 4.0), 0.12, 'A6', 80).note(bar(26, 4.12), 1.0, 'E6', 80)
    bird.swell(bar(26, 4.2), bar(27, 0.12), 92, 30)
    clock = []
    for b in range(1, BARS + 1):
        near = 1.4 if b == STOP else 1.0
        clock += [(bar(b), 'spoolh', 0.62 * near, 0.34), (bar(b, 2.5), 'spool', 0.54 * near, 0.30), (bar(b), 'thim', 0.20, 0.34), (bar(b, 2.5), 'thim', 0.13, 0.30)]
    for b in (4, 12, 30):       # the pipes, knocking
        clock += [(bar(b, 3.5 + k * 0.25), 'spooll', 0.5 - 0.1 * k, -0.62) for k in range(3)]
    clock += [(bar(23, k), 'swish', 0.05 + 0.016 * k, 0.42) for k in range(15)]     # steam
    c.perc('base', clock, gain=3, send=0.22)
    # ================================================================ tune: a sentence, started five times
    bn = seat('tune', 'bassoon', gain=5.6, pan=-0.14, send=0.22, human=0.010)
    vn = seat('tune', 'violin', gain=1.5, pan=-0.28, send=0.34, human=0.012)
    vs = seat('tune', 'vfast', gain=-3, pan=-0.36, send=0.34, human=0.010)
    mt = seat('tune', 'mute', gain=-8, pan=0.14, send=0.3, human=0.008)
    vc = seat('tune', 'cello', gain=-2, pan=0.26, send=0.32, human=0.014)
    hn = seat('tune', 'horns', gain=-8, pan=-0.2, send=0.45)
    pz = seat('tune', 'vapizz', gain=-5, pan=0.18, send=0.22)
    gl = seat('tune', 'glock', gain=-7, pan=0.4, send=0.5)
    ec = seat('tune', 'celesta', gain=-6, pan=0.44, send=0.6)
    then_go = "r:0.5 A3:0.5 F4:1.5!/ r:2.5 r:5"
    then_go_ = "r:0.5 A3:0.5 F4:1! Eb4:0.5/ r:2.5 r:5"
    fall = "r:0.5 A3:0.5 F4:1! Eb4:0.5 r:0.5 G3:0.5 Eb4:1! D4:0.5 r:0.5 F3:0.5 D4:1! C4:0.5 r:0.5 E3:0.5 "
    rise = "r:0.5 A3:0.5 A4:1! G4:0.5 r:0.5 F4:0.5 F4:1! Eb4:0.5 r:0.5 D4:0.5 Eb4:1! D4:0.5 "
    crack = "r:0.5 C#4:0.5 Bb4:1.5!/"            # the voice goes up the one interval it should not
    rush = "A3:0.5 A4:1! G4:0.5 F4:0.5 F4:1! Eb4:0.5 D4:0.5 Eb4:1! D4:0.5 C#4:0.5 Bb4:3.5!</"     # not waiting for the clock
    thaw = "r:0.5 A3:0.5 A4:1! G4:0.5 r:0.5 F4:0.5 F4:1! E4:0.5 r:0.5 D4:0.5 E4:1! D4:0.5"
    # bars 1-8: bassoon, alone at the table
    sing(bn, bar(1), dry(then_go), 86)
    sing(bn, bar(3), dry(then_go_), 90)
    sing(bn, bar(5), dry(fall + "C#4:1.5!/ " + rise + crack), 90, shape=grow)
    for b, k, p in [(5, 1.5, 'A4 D5'), (5, 4.0, 'G4 C5'), (6, 1.5, 'F4 Bb4'), (6, 4.0, 'E4 A4'), (7, 1.5, 'D4 A4'), (7, 4.0, 'D4 Bb4'), (8, 1.5, 'G4 Bb4'), (8, 4.0, 'E4 G4')]:
        pz.chord(bar(b, k), 0.4, p.split(), 70 + b)
    # bars 9-16: the violin says it for her. In the silences the ice repeats her words, and then the cello finishes them.
    for tr, f, v in [(vn, up, 78), (vs, up, 72), (bn, dry, 50)]:
        sing(tr, bar(9), f(then_go), v)
        sing(tr, bar(11), f(then_go_), v + 2)
        sing(tr, bar(13), f(fall + "C4:1! Bb3:0.5 " + thaw), v, shape=grow)
    for tr, v in [(ec, 76), (gl, 62)]:
        tr.line(bar(9, 3), "A5:0.5 F6:1.5", v)
        tr.line(bar(11, 3), "A5:0.5 F6:1 Eb6:0.5", v + 4)
    sing(vc, bar(10), "E4:2 D4:0.5 C#4:1 A3:1.5>", 78)
    sing(vc, bar(12), "D4:2 C4:0.5 A3:1 F3:1.5>", 82)
    sing(vc, bar(13), "A2:2.5 Bb2:2.5 B2:2.5 C3:2.5 C#3:2.5 D3:2.5 E3:2.5<", 66, shape=lambda x: 0.8 + 0.5 * x)
    # bars 17-25: what she meant to say
    sing(vc, bar(16, 3), "C4:2<~", 84)
    sing(vc, bar(17), "A4:3 G4:1 C4:1~ Bb4:3 A4:1 C4:1~ D5:2.5! C5:0.5 A4:2 G4:1.5 F4:0.5 E4:3>", 92, legato=1.0, shape=arch)
    sing(vn, bar(20, 4), "D5:1~ Bb5:3 A5:1 D5:1~ C6:3 Bb5:1 D5:1~ D6:2.5 C6:0.5 Bb5:1 A5:1~", 90, legato=1.0, shape=grow)
    sing(vn, bar(24), "F6:5<", 104)
    sing(vn, bar(25), "E6:1.5! D6:0.5 C#6:0.5/", 106)
    sing(vs, bar(21), "Bb5:3 A5:1 D5:1~ C6:3 Bb5:1 D5:1~ D6:2.5 C6:0.5 Bb5:1 A5:1~ F6:5< E6:1.5! D6:0.5 C#6:0.5/", 88, legato=1.0, shape=grow)
    # (underneath, in the cello, the second half of the lullaby's bridge, note for note)
    sing(vc, bar(21), "D4:1 F4:1 Bb4:3 A4:3 F4:2 G4:2.5 F4:0.5 E4:2 D4:1 F4:1 Ab4:3< A4:1.5! G4:0.5 E4:0.5/", 90, legato=1.0, shape=lambda x: 0.98 + 0.08 * x)
    sing(hn, bar(21), "Bb3:5 A3:5 G3:5 Ab3:5< A3:2.5!/", 74, shape=grow)
    # bars 27-34: all of it at once
    for tr, f, v in [(vn, up, 82), (vs, up, 82), (mt, up, 86), (bn, dry, 66)]:
        sing(tr, bar(27), f(then_go), v)
        sing(tr, bar(29), f(then_go_), v + 2)
        sing(tr, bar(31), f(fall + "C#4:1.5!/ " + rush), v, shape=grow)
    for tr, v in [(vc, 88), (hn, 86)]:
        sing(tr, bar(27), "F4:3 E4:1 A3:1~ G4:3 E4:1 A3:1~ A4:3 G4:1 C4:1~ Bb4:2 A4:1 F4:1 D4:1", v, legato=1.0)
        sing(tr, bar(31), "A3:2.5 C4:2.5 F4:2.5 G4:2.5 A4:2.5 G4:2.5 F4:2.5 E4:2.5/", v - 10, legato=1.0, shape=grow)
    for b, k, p in [(27, 0.5, 'A5'), (27, 1, 'F6'), (27, 3, 'A5'), (27, 3.5, 'F6'), (29, 0.5, 'A5'), (29, 1, 'F6'), (29, 2, 'Eb6'), (29, 3, 'A5'), (29, 3.5, 'F6'), (29, 4.5, 'Eb6')]:
        gl.note(bar(b, k), 0.5, p, 74 if k < 2.5 else 58)
    for i, (k, p) in enumerate([(1, 'F6'), (3.5, 'Eb6'), (6, 'D6'), (8.5, 'C#6'), (10.5, 'A6'), (12.5, 'F6'), (14.5, 'Eb6'), (16.5, 'Bb6')]):
        gl.note(bar(31, k), 0.9, p, 68 + 2 * i)
    # ================================================================ drive
    cs = seat('drive', 'cfast', gain=-4, pan=0.24, send=0.18, human=0.008)
    bs = seat('drive', 'bfast', gain=-4, pan=0.10, send=0.12, human=0.008)
    va = seat('drive', 'vafast', gain=-7, pan=0.34, send=0.24, human=0.008)
    tr_ = seat('drive', 'vtrem', gain=-11, pan=-0.22, send=0.4)
    lo = seat('drive', 'grand', gain=-6, pan=-0.06, send=0.14, human=0.004)
    sl = seat('drive', 'celesta', gain=-12, pan=0.3, send=0.45, human=0.006)
    for b, two in enumerate(CH, 1):
        if b == STOP:
            continue
        thaw, push = 17 <= b < STOP, 78 if b <= 8 else 84 if b < STOP else 92
        for h, q in enumerate(two):
            t = bar(b, h * 2.5)
            root, dub = map(n, cell(q, b)[:2])
            sing(bs, t, f'{root if root >= 28 else root + 12}:1.6', push, legato=0.85)
            lo.chord(t, 0.9, [root - 12, root] if root - 12 >= 28 else [root, root + 12], (74 if b <= 8 else 92) - 10 * h)
            hi = root + 12 if root < 42 else root
            if not thaw:        # the heart, close to: lub, dub, and a catch before the tock
                sing(cs, t, f'{hi}:1! {dub}:1 {hi}:0.5.' if h == 0 else f'{hi}:1! {dub}:0.8.', push, legato=0.8)
            if b > 8 and not thaw:
                l, hh, m = 'A3 E4 D4'.split() if (b, h) == (27, 1) else MID[q].split()
                for k, p in enumerate([l, hh, m, l, hh][:5 - h]):
                    va.note(t + k * 0.5, 0.44, p, 112)
        if thaw:                # the groove goes with her too
            root, dub = map(n, cell(two[0], b)[:2])
            hi = root + 12 if root < 42 else root
            sing(cs, bar(b), f'{hi}:1.5! {dub if dub >= 36 else dub + 12}:1.5 {hi}:1 {dub if dub >= 36 else dub + 12}:1', push + (b - 17), legato=0.86)
            l, hh, m = MID[two[0]].split()
            for k, p in enumerate([l, hh, m, l, hh, m, l, hh, l, hh]):
                va.note(bar(b, k * 0.5), 0.44, p, 112)
    for b in range(9, 35):
        if b != STOP:
            for h in ([0, 2.5] if not 17 <= b < STOP else [0, 1.5, 3, 4]):
                va.swell(bar(b, h), bar(b, h + 0.8), 112 if b > STOP else 92 + b // 3, 74 if b > STOP else 62 + b // 3, steps=6)
    for b, p, q in [(2, 'A4 D5', None), (4, 'Bb4 Eb5', 'A4 D5'), (10, 'E5 A5', None), (12, 'D5 A5', None), (28, 'E5 A5', None), (30, 'D5 F5', None)]:
        tr_.chord(bar(b), 2.5 if q else 5, p.split(), 90)
        if q:
            tr_.chord(bar(b, 2.5), 2.5, q.split(), 90)
        tr_.swell(bar(b), bar(b + 1) - 0.1, 20, 118).cc.append((bar(b + 1) - 0.05, 11, 0))
    for i, p in enumerate(['C5 F5', 'Bb4 G5', 'D5 G5', 'C5 E5', 'C#5 G5', 'D5 A5', 'E5 G5', 'E5 Bb5']):
        tr_.chord(bar(13, 2.5 * i), 2.45, p.split(), 90)
    tr_.swell(bar(13), bar(17) - 0.1, 40, 108)
    for i, p in enumerate(['D5 F5', 'C5 F5', 'D5 G5', 'D5 Ab5', 'C#5 G5']):
        tr_.chord(bar(21 + i), 4.95, p.split(), 90)
    tr_.swell(bar(21), bar(26) - 0.1, 44, 124).cc.append((bar(26) - 0.05, 11, 0))
    for i, q in enumerate([q for two in A3 for q in two]):      # sleet
        l, hh, m = [n(p) + 24 for p in MID[q].split()]
        run = [hh + 12 if hh < 82 else hh, m + 12 if m < 78 else m, l + 12 if l < 78 else l, hh, m, hh, m, l, m, l]
        for k in range(10 if i % 2 == 0 else 9):
            sl.note(bar(27, i * 2.5 + k * 0.25), 0.24, run[k], 84 if k % 4 == 0 else 62)
    SN = 0.044 * BPM / 60       # the scissors take 44 ms to shut; start early so that they shut on time
    T = {'mach': (-0.22, 0.5), 'thump': (0, 0.95), 'pat': (0.18, 0.62), 'btn': (-0.45, 0.42)}
    ev = grid({'mach': 'x.o.x.o.o.x.o.x.o...', 'thump': 'X.......o.X.........', 'pat': '....x.........x.....'}, 0, 8, 5, T)
    ev += grid({'mach': 'X-o-x-o-ooX-o-x-oo..', 'thump': 'X.......x.X.......o.', 'pat': '....X.........X.....', 'btn': '..o...o.....o...o...'}, bar(9), 8, 5, T)
    ev += grid({'mach': 'x-o-o-x-o-o-x-o-x-o-', 'thump': 'X.....x.....x...o...', 'pat': '....o.....x.......x.'}, bar(17), 4, 5, T)
    ev += grid({'mach': 'X-o-o-X-o-o-X-ooX-oo', 'thump': 'X.....X.....X...X...', 'pat': '....x.....X...x...X.', 'btn': '..o...o...o...o...o.'}, bar(21), 5, 5, T)
    ev += grid({'mach': 'X-o-x-o-ooX-o-x-oo..', 'thump': 'X.......x.X.......o.', 'pat': '....X.........X.....', 'btn': '..o...o.....o...o...'}, bar(27), 8, 5, T)
    ev += [(bar(b, HOLE) - SN, 'snip', 0.62, 0.5) for b in range(1, BARS + 1) if not 17 <= b <= STOP]     # the missing word
    ev += [(bar(b, 3.25 + 0.25 * k), 'pat', 0.22 + 0.10 * k, 0.18 - 0.1 * k) for b in (8, 16, 34) for k in range(5)]      # turning the page
    ev += [(bar(25, 0.25 * k), 'btn', 0.06 + 0.022 * k, -0.5 + 0.05 * k) for k in range(20)] + [(bar(17) - 0.85, 'zipu', 0.45, 0.2)]
    c.perc('drive', ev, gain=1, send=0.08)
    for tr in c.stems['base']:      # when nobody is fighting, this is the whole kitchen: it may speak up
        tr.gain += 1
    c.percs = [(stem, e, g + (stem == 'base'), *rest) for stem, e, g, *rest in c.percs]
    return even_touch(c)


if __name__ == '__main__':
    c = build()
    r = c.render()
    for k, x in r.items():
        print(k, round(lufs(c.crop(x)), 1), spectrum(c.crop(x)))
    balance(c)
