"""Trial: One Pull rooms and Dame Agnes's training ground. Everything in a single thread, so: a piece that is (almost) a single line.

A  (1-8)    Moves and countermoves. The bassoon's move is the Stitch - low, up a sixth, step down - and its low notes, two bars apart and then
            quicker, are the lament walked on tiptoe through D dorian: D C B A. The plucked violins answer every move with its mirror image (down a
            sixth, step up), whose last note is always one step short of the next move: the thread never breaks. Then a long E, looked at
            under two different chords. Somebody is thinking.
B  (9-16)   The plan. One plucked line in quavers, passed between violas and violins, a chain of fifths where each bar makes the next inevitable;
            the Stitch is in every bar. The bassoon hums the long notes that fall out of it: C B A G#.
C  (17-22)  Colours reversed: the plucked basses move, the bassoon answers. Check (and a bird, unhelpfully). Then the pull: everything on the
            thread comes up in one rising arpeggio, and the knot is bar 1.

It has to survive five minutes of somebody staring at a floor: nothing high, nothing insistent, a great deal of air.
Stems: main (thinking), lift (it is going well, or Agnes is watching: left, left, left right left)."""
from lib import *
from themes import *
from perc import grid

BPM = 112
BARS = 22
KEY = 'Dm'
METER = 4
UPBEAT = 0.5  # seconds before bar 1 where it comes in (see render_all.doors): the top of the pull, and the knot
LUFS = -22.0

CH = [(1, 'D F A B', 'D'), (3, 'C E G A', 'C'), (5, 'G B D F', 'B'), (6, 'A C E', 'A'), (7, 'Bb D E A', 'Bb'), (8, 'A C# E G', 'A'),
      (9, 'D F A C', 'D'), (10, 'G B D F', 'G'), (11, 'C E G B', 'C'), (12, 'F A C E', 'F'), (13, 'B D F A', 'B'), (14, 'E G# B D', 'E'), (15, 'A C E G', 'A'), (16, 'A C# E G', 'A'),
      (17, 'D F A B', 'D'), (18, 'C E G A', 'C'), (19, 'G B D F', 'B'), (20, 'A C E', 'A'), (21, 'G Bb D E', 'Bb'), (22, 'A C# E G', 'A')]
pc = lambda s: n(s + '4') % 12
CHORD_MAP = [[(b - 1) * 4, sorted({pc(q) for q in c.split()} | {pc(r)}), pc(r)] for b, c, r in CH]

# Some strings and reeds of the sampled instruments speak louder than their neighbours (dB, measured). Good players hide that.
UNEVEN = dict(bpizz='F2 Ab2 6 A2 Bb2 3', cpizz='A2 Bb2 4 D3 D3 -3 F3 Ab3 -2 A3 Bb3 3 B3 B3 -4', vapizz='F#3 F#3 3 A3 Bb3 4 B3 C4 7 E5 E5 -3', vpizz='C4 Ab4 2 C5 C#5 2',
              bassoon='F3 G3 -3 Ab3 Bb3 3 D4 E4 -5', mandolin='C4 D4 2 E5 E5 -2 F5 B5 -3 C6 E6 -4')


def uneven(inst, p):
    w = UNEVEN.get(inst, '').split()
    return next((float(g) for a, b, g in zip(w[::3], w[1::3], w[2::3]) if n(a) <= p <= n(b)), 0.0)


def level(tr, per=36):
    """Hide the difference with the touch (plucked instruments: about `per` dB for ten times the velocity)."""
    tr.notes = [(t, d, p, int(np.clip(v * 10 ** (-uneven(tr.inst, p) / per), 1, 127))) for t, d, p, v in tr.notes]


def sing(tr, marks, lean=1.5, vib=0):
    """Breath. marks: (beat, dB) for the phrase. Long notes lean in and let go, higher notes cost a little more, and the quaver after
    a dotted note is light. vib: how much vibrato a held note is allowed, once it has settled."""
    ns = sorted((t + tr.delay, d, p) for t, d, p, _ in tr.notes)
    mid = np.mean([p for *_, p in ns])
    say = [0.12 * (p - mid) - (1.8 if d < 0.6 and i and t - ns[i - 1][0] > 1.2 else 0) for i, (t, d, p) in enumerate(ns)]
    end = max(t + d for t, d, _ in ns) + 0.3
    for t in sorted({*np.arange(ns[0][0] - 0.2, end, 0.125), *(a - 0.02 for a, *_ in ns)}):  # every note is set up just before it speaks
        g, w = np.interp(t, *zip(*marks)), 0
        on = [k for k, (a, d, _) in enumerate(ns) if a - 0.025 <= t <= a + d]
        if on:
            a, d, p = ns[on[-1]]
            g += say[on[-1]] - np.mean([uneven(tr.inst, ns[k][2]) for k in on if ns[k][0] > a - 0.05])
            if d >= 1.5:
                w = vib * min(1, max(0, (t - a - 0.35) / 0.6))
                g += lean * (np.sin(np.pi * min(1, max(0, (t - a) / d) * 0.9 + 0.1)) - 0.7)
        if vib:
            tr.cc.append((max(0, t), 1, int(w)))
        tr.cc.append((max(0, t), 11, int(np.clip(96 * 10 ** (g / 33.3), 3, 124))))


def build():
    c = Cue('trial', BPM, BARS * METER, space='chamber', seed=9)
    B = lambda bar, beat=1: (bar - 1) * 4 + beat - 1  # as a player would say it: bar 4, beat 3
    bn = c.track('main', 'bassoon', gain=3, pan=0.12, send=0.30, human=0.008, delay=-0.03)  # (delay: how early they have to play to sound on time)
    vn = c.track('main', 'vpizz', gain=1.5, pan=-0.40, send=0.36, human=0.007, delay=-0.06)
    va = c.track('main', 'vapizz', gain=0.5, pan=-0.12, send=0.34, human=0.007, delay=-0.04)
    vc = c.track('main', 'cpizz', gain=-1, pan=0.28, send=0.28, human=0.007, delay=-0.06)
    bs = c.track('main', 'bpizz', gain=1, pan=0.05, send=0.20, delay=-0.06)
    ce = c.track('main', 'celesta', gain=-9, pan=0.55, send=0.9, human=0.006)

    # ------------------------------------------------------------ A: move, countermove
    bn.line(B(1), "D3:1. B3:0.5. A3:1.2 r:5.3 C3:1. A3:0.5. G3:1.2 r:5.3 B2:0.5. G3:0.5. F3:0.8 r:2.2 A2:0.5. F3:0.5. E3:0.8 r:2.2 E3:7", legato=1.0)
    for bar, w, v in [(2, 'F5 A4 B4', 78), (4, 'E5 G4 A4', 76)]:
        for (e, d), p in zip([(1.5, 0.5), (2.5, 0.5), (3, 1.4)], w.split()):
            vn.note(B(bar, e), d, p, v)
    for bar, w, v in [(5, 'D5 F4 G4', 76), (6, 'C5 E4 F4', 74)]:
        for (e, d), p in zip([(3, 0.45), (3.5, 0.45), (4, 0.9)], w.split()):
            vn.note(B(bar, e), d, p, v)
    for bar, p, v in [(1, 'D2', 84), (3, 'C2', 66), (5, 'B1', 66), (6, 'A1', 66)]:  # bar 1 is also the knot at the end of the pull
        bs.note(B(bar), 1.0, p, v)
    for bar, r, v in [(7, 'Bb2', ['A3', 'D4']), (8, 'A2', ['G3', 'A3', 'C#4'])]:
        vc.note(B(bar, 2), 1.4, r, 62)
        va.chord(B(bar, 2) + 0.06, 1.3, v, 58, strum=0.06)
    # ------------------------------------------------------------ B: the plan, one line
    W = ['F4 A4 F5 E5 F5 D5 A4 F4', 'G3 D4 B4 A4 G4 D5 F5 D5', 'E4 G4 E5 D5 E5 C5 G4 E4', 'F3 C4 A4 G4 A4 C5 E5 C5',
         'D4 F4 D5 C5 D5 B4 F4 D4', 'E3 B3 G#4 F#4 E4 B4 D5 B4', 'C4 E4 C5 B4 C5 A4 E4 C4', 'A3 r E4 r C#5 r r r']
    for i, (w, root) in enumerate(zip(W, 'D3 G2 C3 F2 B2 E2 A2 A2'.split())):
        for k, p in enumerate(w.split()):
            if p != 'r':
                (va if n(p) < 67 else vn).note(B(9 + i) + k * 0.5, 0.9 if k == 0 else 0.48, p, [70, 58, 74, 62, 66, 56, 62, 54][k] + 6 * np.sin(np.pi * i / 7))
        vc.note(B(9 + i), 1.8, root, 70)
    bn.line(B(9), "C4:3 D4:1 B3:3.6 r:0.4 B3:3 C4:1 A3:3.6 r:0.4 A3:3 B3:1 G#3:3.6 r:0.4 A3:3 E3:1 G3:2 F3:1 E3:0.9", legato=1.03)
    # ------------------------------------------------------------ C: colours reversed
    for bar, w, a in [(17, 'D3 B3 A3', 'F3 A2 B2'), (18, 'C3 A3 G3', 'E3 G2 A2'), (19, 'B2 G3 F3', 'D3 F2 G2'), (20, 'A2 F3 E3', 'C3 E2 F2')]:
        for (e, d), p in zip([(1, 0.5), (2, 0.45), (2.5, 0.8)], w.split()):
            vc.note(B(bar, e), d, p, 80)
        bs.note(B(bar), 0.8, n(w.split()[0]) - 12, 62)
        for (e, d), p in zip([(3.5, 0.24), (4, 0.24), (4.5, 0.3)], a.split()):
            bn.note(B(bar, e), d, p, 80)
    # check
    vc.note(B(21), 0.5, 'Bb2', 84)
    va.chord(B(21) + 0.02, 0.5, ['G3', 'D4', 'E4'], 76, strum=0.02)
    ce.line(B(21, 2), LINNET, 66, legato=1.3)
    # and the pull
    for e, p in zip([0, 0.5, 1, 1.33, 1.67, 2, 2.2, 2.4, 2.6, 2.8, 3], 'A2 C#3 E3 G3 A3 C#4 E4 G4 A4 C#5 E5'.split()):
        (vc if n(p) < 57 else va if n(p) < 67 else vn).note(B(22) + e, 0.5, p, 60 + 6 * e)
    sing(bn, [(0, -1), (24, -2), (26, -4), (29, -2), (31, -9), (32, -5), (36, -3.5), (48, -3), (56, -2.5), (60, -4), (63, -7), (65, 1.5), (79, 0), (84, -1), (88, -1)])
    level(va), level(vc), level(vn), level(bs, 26)
    # pieces being set down; a clock
    ev = [(B(1, 4), 'spool', 0.34, 0.2), (B(2, 4.5), 'spoolh', 0.26, -0.35), (B(3, 4), 'spool', 0.32, 0.2), (B(4, 4.5), 'spoolh', 0.26, -0.35)]
    ev += [(B(7, 3), 'thim', 0.20, 0.45), (B(7, 4), 'thim', 0.14, 0.45), (B(8, 3), 'thim', 0.20, 0.45), (B(8, 4), 'thim', 0.14, 0.45), (B(21), 'spooll', 0.40, 0), (B(22, 4), 'ting', 0.16, -0.4), (B(1), 'spooll', 0.36, 0)]
    ev += [(B(19, 3), 'thim', 0.12, 0.45), (B(20), 'thim', 0.14, 0.45), (B(20, 2), 'thim', 0.10, 0.45), (B(20, 3), 'thim', 0.15, 0.45), (B(20, 4), 'thim', 0.17, 0.45), (B(20, 4.5), 'thim', 0.12, 0.45)]
    c.perc('main', ev, gain=4)

    # ================================================================ lift
    cl = c.track('lift', 'clarinet', gain=4.5, pan=-0.22, send=0.34, human=0.010, hi=2400, delay=-0.03)
    md = c.track('lift', 'mandolin', gain=2, pan=-0.50, send=0.24, human=0.006)
    # behind the moves, so slowly that nobody would know it: the lullaby, F E G, E D F, D C E, C sharp.
    cl.line(B(1), "F4:5 E4:1 G3:2 E4:5 D4:1 F3:2 D4:2.5 C4:0.5 E3:1 C4:4 D4:4 C#4:3.6", legato=1.03)
    # beside the bassoon's long notes, the other half of the chain; it moves when the bassoon does not
    cl.line(B(9), "F4:4 F4:3 G4:1 E4:4 E4:3 F4:1 D4:4 D4:3 E4:1 C4:4 C#4:2 D4:1 E4:0.9", legato=1.03)
    for bar, w in [(17, 'A4 C4 D4'), (18, 'G4 B3 C4'), (19, 'F4 A3 B3'), (20, 'E4 G3 A3')]:
        for (e, d), p in zip([(3.5, 0.24), (4, 0.24), (4.5, 0.3)], w.split()):
            cl.note(B(bar, e), d, p, 80)
    cl.line(B(21), "D4:3.8 E4:3", legato=1.0)
    sing(cl, [(0, -9), (3, -5), (20, -5), (28, -6), (32, -6), (50, -4), (60, -5), (63.5, -9), (65, 0), (79.5, -1), (80, -9), (83, -7), (84, -8), (87, 0), (87.3, -6)], lean=2, vib=12)
    chuck = {'1 2 17': 'F4 D5', '3 4 18': 'G4 C5', '5 19': 'F4 B4', '6 20': 'E4 C5', '7': 'A4 D5', '8': 'G4 C#5'}
    for bars, w in chuck.items():
        for bar in map(int, bars.split()):
            for e, v in ((2, 60), (4, 52)):
                md.chord(B(bar, e), 0.3, w.split(), v, strum=0.02)
    for i, w in enumerate(W):
        for k, p in enumerate(w.split()):
            if p != 'r' and n(p) >= 55:
                md.note(B(9 + i) + k * 0.5, 0.45, p, [62, 48, 60, 50, 54, 46, 50, 44][k])
    for e, p in zip([0, 0.5, 1, 1.33, 1.67, 2, 2.2, 2.4, 2.6, 2.8, 3], 'A3 C#4 E4 G4 A4 C#5 E5 G5 A5 C#6 E6'.split()):
        md.note(B(22) + e, 0.4, p if n(p) < 91 else 'E6', 48 + 7 * e)
    # Agnes. Left. Left. Left right left.
    T = {'thim': (0.36, 0.44), 'spoolh': (-0.2, 0.34), 'pat': (0.1, 0.34)}
    ev = []
    for a, bars, p in [(1, 1, 'x.x.xxx.'), (2, 1, 'x.x.xxx.'), (3, 1, 'x.x.xxx.'), (4, 1, 'x.x.xoxx'), (5, 1, 'x.x.xxx.'), (6, 1, 'x.xxx.x.'), (7, 2, 'o...o...'), (17, 3, 'x.x.xxx.'), (20, 1, 'x.xxxoxx')]:
        ev += grid({'thim': p}, B(a), bars, 4, T)
    ev += grid({'thim': '..o...o.', 'spoolh': '.......-'}, B(9), 7, 4, T) + grid({'thim': 'o.o.xxx.'}, B(16), 1, 4, T)
    ev += grid({'pat': '....o...'}, B(17), 4, 4, T) + [(B(21), 'pat', 0.4, 0.1), (B(1), 'pat', 0.3, 0.1)]
    c.perc('lift', ev, gain=5.5)
    level(md)
    return c


if __name__ == '__main__':
    c = build()
    r = c.render(workers=2)
    for k, x in r.items():
        print(k, 'LUFS', round(lufs(c.crop(x)), 1), 'sec', round(c.seconds, 1), spectrum(c.crop(x)))
    balance(c)
