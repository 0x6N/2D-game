"""A seam crossed. All through the score the Stitch goes down in steps; here it climbs. A | F# E, D | B flat A, E | C B, and out on to
the high D, over D, B flat, C, D: the lament's own notes, read upwards."""
from lib import *
from cue_ending import arp, bite, conduct, sing, strike, voices

BEATS = 10.5
METER, KEY = 2, 'D'
TAIL = 2.0
LUFS = -17.5
TEMPO = [(0, 138), (4, 134), (5.5, 122), (6, 108), (7, 116), (10.5, 116)]      # 5 s
_, _nom = conduct(Cue('sting_win', 124, BEATS, loop=False), TEMPO)
CHORD_MAP = [[round(_nom(b), 3), pcs, bass] for b, pcs, bass in [(0, [2, 6, 9], 2), (2, [2, 5, 10], 10), (4, [0, 4, 7], 0), (6, [2, 6, 9], 2)]]


def build():
    c = Cue('sting_win', 124, BEATS, space='hall', loop=False, seed=7)
    sec, nom = conduct(c, TEMPO)
    hn = c.track('main', 'horns', gain=2, pan=-0.2, send=0.45, human=0.004)
    h2 = c.track('main', 'horns', gain=-3, pan=-0.35, send=0.5, human=0.006)
    v1 = bite(c.track('main', 'vfast', gain=-1, pan=-0.35, send=0.45, human=0.005), 2500, -2000)
    v2 = bite(c.track('main', 'v2fast', gain=-4, pan=-0.1, send=0.45, human=0.006), 2500, -2000)
    va = bite(c.track('main', 'vafast', gain=-5, pan=0.15, send=0.45, human=0.006), 2500, -2000)
    cb = bite(c.track('main', 'bfast', gain=-3, pan=0.1, send=0.35, human=0.005), 2000, -1800)
    vc = bite(c.track('main', 'cfast', gain=-4, pan=0.3, send=0.4, human=0.005), 2000, -1800)
    harp = c.track('main', 'harp', gain=-3, pan=-0.5, send=0.4, human=0.004, vel_human=3)
    gl = c.track('main', 'glock', gain=-6, pan=0.3, send=0.5, human=0.004, vel_human=3)
    tim = c.track('main', 'timpani', gain=-2, pan=0.05, send=0.4, human=0.003)
    # the Stitch, climbing
    sing(hn, 0, 'A3:0.5 F#4:1! E4:0.5 D4:0.5 Bb4:1! A4:0.5 E4:0.5 C5:1! B4:0.5 D5:4.5', v=[(0, 84), (2, 90), (4, 98), (6, 104), (8, 92), (10.5, 50)], bloom=0.04, fall=0.45)
    voices(h2, 0, [(2, 'D3 A3'), (2, 'D3 F3'), (2, 'E3 G3'), (4.5, 'F#3 A3')], v=[(0, 70), (4, 84), (6, 96), (8, 80), (10.5, 34)])
    voices(cb, 0, [(2, 'D2'), (2, 'Bb1'), (2, 'C2'), (4.5, 'D2')], v=[(0, 82), (4, 90), (6, 100), (8, 80), (10.5, 30)])
    voices(vc, 0, [(2, 'D3'), (2, 'Bb2'), (2, 'C3'), (4.5, 'D3')], v=[(0, 80), (4, 90), (6, 98), (8, 76), (10.5, 30)])
    # strings: the stairs, two at a time
    sing(v1, 0.5, 'D5:0.5 F#5:0.5 A5:0.5 D5:0.5 F5:0.5 Bb5:0.5 D6:0.5 C6:0.5 D6:0.5 E6:0.5 G6:0.5 F#6:4.5', v=[(0, 70), (3.5, 88), (5.5, 104), (7, 100), (10, 44)], legato=0.94, fall=0.4)
    sing(v2, 0.5, 'A4:0.5 D5:0.5 F#5:0.5 Bb4:0.5 D5:0.5 F5:0.5 F5:0.5 G5:0.5 G5:0.5 C6:0.5 C6:0.5 D6:4.5', v=[(0, 66), (3.5, 84), (5.5, 98), (7, 94), (10, 40)], legato=0.94, fall=0.4)
    voices(va, 0, [(2, 'F#4 A4'), (2, 'D4 F4'), (2, 'E4 G4'), (4.5, 'F#4 A4')], v=[(0, 60), (4, 78), (6, 96), (8, 78), (10.5, 30)])
    arp(harp, 0, 'D3 A3 D4 F#4', step=0.06, v=78, ring=1.6, damp=2)
    arp(harp, 2, 'Bb2 F3 Bb3 D4', step=0.06, v=78, ring=1.6, damp=2)
    for i, p in enumerate('C3 E3 G3 C4 E4 G4 E5 G5 C6 E6'.split()):
        strike(harp, 4.6 + i * 0.14, 0.5, p, 64 + i * 6)
    arp(harp, 6, 'D3 A3 D4 F#4 A4 D5 F#5 A5', step=0.07, v=[(0, 90), (0.6, 100)], ring=3, damp=5)
    for t, p, v in [(6, 'D6', 88), (6.5, 'F#6', 74), (7, 'A6', 70), (7.5, 'D7', 62)]:
        strike(gl, t, 2, p, v)
    for t, p, v in [(0, 'D2', 100), (2, 'F2', 84), (4, 'G2', 84)]:
        tim.note(t, 1, p, v)
    for i in range(14):
        tim.note(4.75 + 1.25 * i / 14, 0.1, 'A2', 42 + 54 * (i / 14) ** 1.3)
    tim.note(6, 2.5, 'D2', 116)
    ev = [(0, 'thump', 0.8, 0), (2, 'thump', 0.6, 0), (4, 'thump', 0.6, 0), (5.35, 'swish', 0.7, 0.1), (6, 'deep', 1.0, 0), (7.5, 'ting', 0.4, 0.5)]
    ev += [(4 + k * 0.25, 'mach', 0.2 + 0.05 * k, -0.3) for k in range(8)]
    c.perc('main', [(nom(b), a, v, p) for b, a, v, p in ev], gain=0, send=0.25)
    return c
