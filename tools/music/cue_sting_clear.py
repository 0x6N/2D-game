"""A square mended. The harp runs the thread through, the music box says the Stitch in a major key (A | F#. E D), and the
last stitch pulls tight half a beat late: a G that was only ever waiting to be an F sharp. Then it flowers, one petal at a
time, each a little later than you expect."""
from lib import *
from cue_ending import arp, sing, strike, voices

BPM = 104
BEATS = 5.4         # 3.1 s
METER, KEY = 4, 'D'
TAIL = 1.7
CHORD_MAP = [[0, [2, 4, 7, 9, 11], 9], [2, [2, 6, 9], 2]]          # A9sus, D


def build():
    c = Cue('sting_clear', BPM, BEATS, space='chamber', loop=False, seed=3)
    harp = c.track('main', 'harp', gain=-2, pan=-0.3, send=0.38, human=0.004, vel_human=3)
    box = c.track('main', 'musicbox', gain=1, pan=0.12, send=0.48, human=0.004, vel_human=3)
    cel = c.track('main', 'celesta', gain=-4, pan=0.3, send=0.48, human=0.004, vel_human=3)
    cl = c.track('main', 'clarinet', gain=-4, pan=-0.1, send=0.4, human=0.006)
    v2 = c.track('main', 'v2slow', gain=-5, pan=-0.2, send=0.5, human=0.006, delay=-0.12)
    va = c.track('main', 'vaslow', gain=-6, pan=0.2, send=0.5, human=0.006, delay=-0.12)
    pz = c.track('main', 'cpizz', gain=-2, pan=0.15, send=0.25, human=0.004)
    # the thread goes through
    arp(harp, 0, 'A2 E3 A3 B3 D4 E4 G4 A4 B4 D5', step=0.1, v=[(0, 62), (1, 92)], ring=1.0, damp=2.0)
    sing(box, 0.5, 'A5:0.5 F#6:0.75 E6:0.25 D6:1', v=[(0, 74), (0.5, 96), (1.25, 82), (1.5, 98)])
    sing(cel, 0.5, 'A4:0.5 F#5:0.75 E5:0.25 D5:1', v=[(0, 60), (0.5, 76), (1.5, 78)])
    strike(pz, 1, 0.8, 'A2', 70)
    # and holds
    strike(pz, 2, 1.5, 'D2', 92)
    strike(pz, 2, 1.5, 'D3', 80)
    arp(harp, 2, 'D3 A3 D4 A4 D5', step=0.07, v=[(0, 84), (0.4, 88)], ring=2.6, damp=4)
    sing(cl, 1, 'B3:1 G4:0.5 F#4:2.9', v=[(0, 44), (1, 62), (1.5, 72), (2.6, 60), (4.4, 26)], fall=0.4)       # tight
    # and flowers
    for t, p, v in [(2.5, 'F#6', 84), (2.85, 'A6', 78), (3.45, 'D7', 74)]:
        strike(box, t, 1.5, p, v)
    for t, p, v in [(2.67, 'F#5', 74), (3.12, 'A5', 68), (3.85, 'F#6', 64), (4.6, 'A6', 54)]:
        strike(cel, t, 1.8, p, v)
    arp(harp, 2.5, 'F#4 A4 D5 F#5 A5 D6', step=0.2, v=[(0, 76), (1, 72)], ring=2, damp=4)
    voices(va, 1, [(1, 'E4 G4'), (3.6, 'D4 A4')], v=[(0, 30), (1, 66), (2, 74), (3.4, 56), (4.6, 20)])
    voices(v2, 1, [(1, 'B4'), (0.5, 'D5'), (3.1, 'D5 F#5')], v=[(0, 30), (1, 58), (2, 72), (3.4, 54), (4.6, 18)])
    c.perc('main', [(4.9, 'ting', 0.40, 0.45)], gain=-2, send=0.4)
    return c
