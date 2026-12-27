"""A sentence slams down: one, and then the Stitch in the low brass, D minor, B flat, and a dominant with its teeth showing.
It is cut off in the middle. A single snip of the scissors, in the silence, is the full stop."""
from lib import *
from cue_ending import bite, curve, sing, strike

BPM = 120
BEATS = 6           # 3 s
METER, KEY = 4, 'Dm'
TAIL = 1.0
LUFS = -16.5
CHORD_MAP = [[0, [2, 5, 9], 2], [1, [2, 5, 10], 10], [1.5, [1, 4, 7, 9, 10], 9]]


def build():
    c = Cue('sting_boss', BPM, BEATS, space='hall', loop=False, seed=6)
    tim = c.track('main', 'timpani', gain=-2, pan=0.0, send=0.35, human=0)
    big = c.track('main', 'bigdrum', gain=1, pan=0.0, send=0.35, human=0)
    tu = c.track('main', 'tuba', gain=3, pan=0.1, send=0.35, human=0.003)
    t1 = c.track('main', 'trombone', gain=5, pan=0.3, send=0.35, human=0.003)
    t2 = c.track('main', 'trombone', gain=3, pan=0.42, send=0.35, human=0.003)
    hn = c.track('main', 'horns', gain=2, pan=-0.35, send=0.4, human=0.003)
    st = bite(c.track('main', 'cfast', gain=-3, pan=0.2, send=0.35, human=0.003), 3000, -2600)
    cb = bite(c.track('main', 'bfast', gain=-2, pan=0.05, send=0.3, human=0.003), 3000, -2600)
    pno = c.track('main', 'piano', gain=-3, pan=-0.1, send=0.3, human=0)
    CUT = 3.2
    say = lambda tr, a, b1, b2, b3, v: sing(tr, 0, f'{a}:0.4! r:0.35 {b1}:0.25 {b2}:0.5! {b3}:{CUT - 1.5}', v=[(0, v), (0.75, v * 0.85), (1, v), (1.5, v * 0.8), (CUT, v * 1.12)], bloom=0, fall=1.12, legato=0.99)
    say(tu, 'D2', 'A1', 'Bb1', 'A1', 96)
    say(t1, 'A2', 'A2', 'F3', 'E3', 98)                                     # the Stitch
    say(t2, 'D3', 'A2', 'D3', 'C#3', 90)
    say(hn, 'F3', 'A3', 'F4', 'E4', 98)
    say(st, 'D3', 'A2', 'F3', 'G3', 96)
    say(cb, 'D2', 'A1', 'Bb1', 'A1', 96)
    for t, ps, v in [(0, 'D1 D2 A2 D3', 112), (1, 'Bb1 F2 Bb2', 104), (1.5, 'A0 A1 E3 Bb3', 112)]:
        for p in ps.split():
            strike(pno, t, 0.4 if t < 1.5 else CUT - 1.5, p, v)
    for t, p, v in [(0, 'D2', 124), (0.75, 'A2', 88), (1, 'D2', 112), (1.5, 'A2', 124)]:
        tim.note(t, 0.6, p, v)
    k = 14
    for i in range(k):
        tim.note(1.62 + (CUT - 1.62) * i / k, 0.1, 'A2', 58 + 56 * (i / k) ** 1.3)
    for t, v in [(0, 122), (1.5, 122)]:
        big.note(t, 1, 'C2', v)
    c.perc('main', [(0, 'deep', 1.0, 0), (1.5, 'deep', 1.0, 0), (1, 'thump', 0.6, 0), (4.4, 'snip', 1.0, 0.12)], gain=1, send=0.22, human=0)
    return c
