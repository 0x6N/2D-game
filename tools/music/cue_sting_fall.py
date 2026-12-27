"""She comes apart. The Stitch falls downstairs, handed from the violin to the clarinet to the cello, a third lower each time and
slower. The buttons go first. At the bottom the needle goes in and comes up (C sharp, B flat) and there is no step down:
the last note of the last stitch is simply missing, and the thread hangs there."""
from lib import *
from cue_ending import bite, conduct, curve, sing, slide, strike, voices

BEATS = 7.0
METER, KEY = 4, 'Dm'
TAIL = 1.6
LUFS = -19.5
TEMPO = [(0, 142), (1.5, 138), (3, 114), (4, 98), (5, 88), (7, 88)]    # 4 s; the last of it has to be out of the way of the morning


def build():
    c = Cue('sting_fall', 100, BEATS, space='chamber', loop=False, seed=9)
    sec, nom = conduct(c, TEMPO)
    vn = bite(c.track('main', 'violin', gain=1, pan=-0.25, send=0.4, human=0.004), 2500, -1800)
    cl = c.track('main', 'clarinet', gain=0, pan=0.0, send=0.35, human=0.004)
    vc = bite(c.track('main', 'cello', gain=1, pan=0.25, send=0.4, human=0.004), 1500, -1500)
    bn = c.track('main', 'bassoon', gain=-1, pan=0.12, send=0.35, human=0.004)
    pz = c.track('main', 'vapizz', gain=-3, pan=0.1, send=0.3, human=0.01)
    cp = c.track('main', 'cpizz', gain=-1, pan=0.2, send=0.3, human=0.006)
    lo = c.track('main', 'cslow', gain=-6, pan=0.2, send=0.5, human=0.006, delay=-0.1)
    hi = c.track('main', 'vtrem', gain=-6, pan=-0.2, send=0.6, human=0.006)
    sing(vn, 0, 'A5:0.25 F6:0.75! E6:0.5', v=[(0, 86), (0.25, 100), (1.5, 80)], fall=0.5)
    sing(cl, 1.5, 'F4:0.25 D5:0.75! C#5:0.5', v=[(0, 78), (0.25, 88), (1.5, 68)], fall=0.5)
    sing(vc, 3, 'D3:0.25 Bb3:0.85! A3:0.4', v=[(0, 76), (0.25, 86), (1.5, 62)], fall=0.5, vib=30)
    sing(bn, 4.5, 'C#3:0.4 Bb3:2.1', v=[(0, 62), (0.4, 70), (1.2, 50), (2.5, 18)], fall=0.2)                      # and up, and
    slide(vc, 3.25, 'D3', 90)
    for t, ps, v in [(0.25, 'D4 A4', 78), (1.75, 'Bb3 F4', 70), (3.25, 'G3 D4', 60), (4.9, 'G3 E4', 46)]:
        pz.chord(t, 0.5, ps.split(), v, strum=0.03)
    for t, p, v in [(0.25, 'D3', 86), (1.75, 'Bb2', 80), (3.25, 'G2', 74), (4.5, 'C#2', 60)]:
        strike(cp, t, 0.9, p, v)
    voices(lo, 3.25, [(1.25, 'G2 D3'), (2.5, 'C#3 G3')], v=[(0, 44), (1.25, 48), (2.2, 34), (3.75, 10)])
    hi.note(4.9, 2.1, 'E5', 80)
    curve(hi, 4.9, 7.0, lambda x: 52 - 21 * (x - 4.9))
    ev = [(0.05, 'swish', 0.6, -0.2), (0.3, 'btnl', 0.8, 0.0), (0.62, 'btn', 0.5, 0.35), (4.5, 'pat', 0.5, 0.0), (4.5, 'thump', 0.42, 0.0)]
    t, gap = 1.15, 0.62
    for k in range(9):                                                     # one of them rolls
        ev.append((t, 'thim', 0.30 * 0.86 ** k, 0.1 + 0.09 * k))
        t += gap
        gap *= 0.80
    c.perc('main', [(nom(b), a, v, p) for b, a, v, p in ev], gain=0, send=0.2)
    return c


_, _nom = conduct(Cue('sting_fall', 100, BEATS, loop=False), TEMPO)
CHORD_MAP = [[round(_nom(b), 3), pcs, bass] for b, pcs, bass in [(0, [2, 5, 9], 2), (1.75, [2, 5, 10], 10), (3.25, [2, 7, 10], 7), (4.5, [1, 4, 7, 10], 1)]]
