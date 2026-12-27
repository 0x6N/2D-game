"""One word, sewn small in the last white square. Five stitches: A | F E D C sharp. That is the whole of Nell's Lullaby with everything
taken out of it but the bones, over the bones of its bass, D C B flat A. You can hear the thread being drawn through before each.
Then somebody breathes in, and does not breathe out."""
from lib import *
from cue_ending import curve, sing, strike, voices

BPM = 80            # five stitches three quarters of a second apart
BEATS = 6.8         # 5.1 s
METER, KEY = 3, 'Dm'
TAIL = 1.2
LUFS = -25.0        # very small
CHORD_MAP = [[0, [2, 5, 9], 2], [2, [0, 4, 7], 0], [3, [2, 5, 10], 10], [4, [1, 4, 7, 9], 9]]


def build():
    c = Cue('sting_word', BPM, BEATS, space='attic', loop=False, seed=4)
    kal = c.track('main', 'kalimba', gain=-2, pan=0.04, send=0.4, human=0.008, vel_human=3)
    harp = c.track('main', 'harp', gain=0, pan=-0.2, send=0.4, human=0.006, vel_human=3)
    box = c.track('main', 'musicbox', gain=-4, pan=0.16, send=0.5, human=0.006, vel_human=3)
    va = c.track('main', 'vaslow', gain=-7, pan=0.12, send=0.45, delay=-0.1)
    v2 = c.track('main', 'v2slow', gain=-7, pan=-0.14, send=0.45, delay=-0.1)
    vc = c.track('main', 'cslow', gain=-9, pan=0.2, send=0.45, delay=-0.1)
    tune = 'A4:1 F5:1 E5:1 D5:1 C#5:2'
    sing(kal, 0, tune, v=[(0, 70), (1, 84), (4, 74)])
    sing(harp, 0, tune, v=[(0, 58), (1, 72), (4, 62)])
    sing(box, 0, 'A5:1 F6:1 E6:1 D6:1 C#6:2', v=[(0, 52), (1, 62), (4, 54)])
    for t, p, v in [(1, 'D3', 66), (2, 'C3', 60), (3, 'Bb2', 60), (4, 'A2', 64)]:
        strike(harp, t, 1.6 if t == 4 else 0.95, p, v)
    breath = [(0, 16), (0.5, 34), (1.6, 58), (1.95, 66)]                    # in
    voices(vc, 4.1, [(2.0, 'E3')], v=breath, legato=0.98)
    voices(va, 4.1, [(2.0, 'G3 D4')], v=breath, legato=0.98)
    voices(v2, 4.1, [(2.0, 'E4 A4')], v=breath, legato=0.98)
    for tr in (vc, va, v2):                                                 # and held
        curve(tr, 6.06, 6.4, lambda x: max(1, 40 - 160 * (x - 6.06)), 0.04)
    c.perc('main', [(t - 0.34, 'swish', 0.10 + 0.01 * i, -0.1 + 0.05 * i) for i, t in enumerate([1, 2, 3, 4])] + [(5.55, 'swish', 0.12, 0)], gain=-2, send=0.2)
    return c
