"""Curtain call.

  Tuning up    The oboe gives an A. Everyone arrives at it. In the corner the trumpet is practising her number. Dame Agnes raps the stand.
  The Garden   as a polka, D major, getting faster. (Take the skip out of its hook and what is left, A | F# E, is just as long as a polka.)
  The Harbour  as a waltz, G minor, two accordions not quite agreeing. The bridge of Nell's Lullaby goes by underneath, in the cello.
               Where the tune takes a breath, the polka comes back on for another bow.
  The Theatre  as a strut, D minor, muted trumpet. Where she takes a breath, so do the sailors. Then both her numbers at once, and the great
               cadential trill, which the theatre has never been allowed to keep. It lands in the wrong key, which is the right one.
  Last dance   Nell's Lullaby in F major, over the lament with the sorrow taken out of it, F E D C. Somebody has lit a lamp: one high C, held
               from here to the end. Cello and violin dance (verse and bridge). The band goes home a chair at a time, each with three notes
               of its own tune, and the latch of the door.
               The piano, last, stops where the song has always stopped, on the leading note. The bird calls: D G E. And this time somebody
               picks it up: the same three notes, two octaves down, on the cello, and then the note they had been leading to all along. F.
               The last one out leaves the lamp on.

No loop. Beats are quarters throughout; the tempo map does the rest. Run this file for the clock."""
from lib import *
from themes import *
from perc import grid
from cue_ending import arp, bite, conduct, curve, sing, slide, strike, voices

METER, KEY = 3, 'F'
TAIL = 2.5
LUFS = -18.4
P = lambda k: 10 + 2 * (k - 1)         # polka, 24 bars of 2
W = lambda k: 60 + 3 * (k - 1)         # waltz, 32 bars of 3, after a two-beat upbeat
S = lambda k: 156 + 2 * (k - 1)        # strut, 20 bars: each bar of the theatre's 6/8 is two beats in triplets
D = lambda k: 197 + 3 * (k - 1)        # last dance, 25 bars of 3, after a one-beat upbeat
BEATS = D(26)
TEMPO = [(0, 120), (9.49, 120), (9.5, 132), (26, 136), (42, 140), (56, 156), (57.4, 150), (57.5, 176), (60, 188), (80, 198), (125, 202), (131.9, 198), (132, 170), (138, 196), (149, 190), (153, 150), (154.9, 120), (155, 108),
         (156, 108), (171.9, 110), (172, 100), (175.6, 100), (175.7, 112), (188, 113), (189, 108), (191, 86), (194, 62), (196, 54), (196.1, 72), (197, 83), (207, 84), (208.5, 76), (210, 83), (218, 83), (220.5, 72), (222, 83),
         (232, 83), (233, 76), (234, 83), (240, 80), (243, 70), (244.9, 58), (245, 74), (253, 70), (255, 58), (257, 50), (257.1, 78), (259.4, 78), (259.5, 56), (260, 72), (262, 58), (263, 56), (272, 60)]

CH = {  # bass, chord in the middle of the band
    'D': ('D2', 'A3 D4 F#4'), 'A7/C#': ('C#2', 'A3 E4 G4'), 'Bm': ('B1', 'B3 D4 F#4'), 'A7': ('A1', 'G3 C#4 E4'), 'G': ('G1', 'B3 D4 G4'), 'D/F#': ('F#2', 'A3 D4 F#4'), 'Em7': ('E2', 'B3 D4 G4'),
    'F#m': ('F#2', 'A3 C#4 F#4'), 'E7': ('E2', 'G#3 D4 E4'), 'A': ('A1', 'A3 C#4 E4'), 'D7': ('D2', 'A3 C4 F#4'),
    'Gm': ('G2', 'Bb3 D4 G4'), 'F': ('F2', 'A3 C4 F4'), 'Eb6': ('Eb2', 'G3 Bb3 C4'), 'C7/E': ('E2', 'Bb3 C4 G4'), 'Cm/Eb': ('Eb2', 'G3 C4 Eb4'), 'Eb': ('Eb2', 'Bb3 Eb4 G4'), 'Bb/D': ('D2', 'Bb3 D4 F4'),
    'Cm': ('C2', 'G3 C4 Eb4'), 'Bb': ('Bb1', 'Bb3 D4 F4'), 'Ab': ('Ab1', 'Ab3 C4 Eb4'), 'Gb': ('Gb1', 'Bb3 Db4 Gb4'), 'D7/F#': ('F#1', 'A3 C4 D4'), 'Gm-': ('G1', 'Bb3 D4 G4'),
    'Dm': ('D2', 'A3 D4 F4'), 'Dm/C': ('C2', 'A3 D4 F4'), 'Gm/Bb': ('Bb1', 'Bb3 D4 G4'), 'Eb-': ('Eb2', 'G3 Bb3 Eb4'), 'C7': ('C2', 'G3 Bb3 E4'),
    'C/E': ('E2', 'G3 C4 E4'), 'Dm7': ('D2', 'A3 C4 F4'), 'F/A': ('A1', 'A3 C4 F4'), 'Bb6': ('Bb1', 'Bb3 D4 G4'), 'Gm7': ('G1', 'Bb3 D4 F4'), 'F7/A': ('A1', 'A3 C4 Eb4'), 'G7/B': ('B1', 'G3 D4 F4'), 'Bbmaj7': ('Bb1', 'A3 D4 F4'), 'Gm7b5': ('G1', 'Bb3 Db4 F4'),
}
POLKA = 'D A7/C# Bm A7 G D/F# Em7 A7  Bm F#m G D/F# Em7 E7 A A7  D A7/C# Bm A7 G D/F# A7 D'.split()
WALTZ = 'Gm F Eb6 D7 Gm C7/E Cm/Eb D7  Eb Bb/D Cm Bb Ab Gb D7/F# Gm-'.split()          # two bars each
STRUT = 'Dm A7/C#+Dm/C Gm/Bb A7 Dm Eb- A7 Dm  Gm Gm  Dm A7/C#+Dm/C Gm/Bb A7 Dm Eb- A7 A7 A7 C7'.split()
DANCE = 'F+Bb C/E+A7/C# Dm7+G7/B C7 F/A Bb6 Gm7+C7 C7  F+Bb C7/E+A7/C# Dm7+Gm7 C7+F7/A Bbmaj7 F/A Gm7b5+C7 F  F C/E Dm7 C7 C7 C7 F F F'.split()

# the other foot: root or fifth, never just 'seven semitones up', which under a first inversion is a wrong note
FOOT = {'D': 'A1', 'A7/C#': 'A1', 'Bm': 'F#2', 'A7': 'E2', 'G': 'D2', 'D/F#': 'A1', 'Em7': 'B1', 'F#m': 'C#2', 'E7': 'B1', 'A': 'E2', 'Gm': 'D2', 'F': 'C2', 'Eb6': 'C2', 'D7': 'A1', 'C7/E': 'C2', 'Cm/Eb': 'G2', 'Eb': 'Bb1', 'Bb/D': 'Bb1', 'Cm': 'G1',
        'Bb': 'F2', 'Ab': 'Eb2', 'Gb': 'Db2', 'D7/F#': 'D2', 'Gm-': 'D2', 'Dm': 'A1', 'Dm/C': 'A1', 'Gm/Bb': 'D2', 'Eb-': 'Bb1'}



def bend(tr, t, cents):
    v = int(np.clip(8192 + cents * 81.92, 0, 16383))
    tr.cc += [(t, 101, 0), (t, 100, 1), (t, 38, v & 127), (t, 6, v >> 7)]


def swing(s, k=2 / 3):
    """a line written in the theatre's 6/8, played in triplets"""
    out = []
    for q in s.split():
        p, d = q.split(':')
        out.append(f"{p}:{float(d.rstrip('~!.')) * k:.4f}{d[len(d.rstrip('~!.')):]}")
    return ' '.join(out)


def applause(t, d, v):
    """every button in the tin"""
    m = int(d * 7)
    return [(t + i / 7, 'btnl', v * np.sin(np.pi * min(1, (i + 1.5) / m)) ** 0.7, -0.6 + 1.2 * ((i * 0.37) % 1)) for i in range(m)]


def build():
    c = Cue('credits', 120, BEATS, space='chamber', loop=False, seed=8)
    sec, nom = conduct(c, TEMPO)
    vln = bite(c.track('main', 'violin', gain=1, pan=-0.28, send=0.34, human=0.010, delay=-0.02), 2000, -1500)
    cl = c.track('main', 'clarinet', gain=0, pan=-0.1, send=0.3, human=0.010)
    fl = c.track('main', 'piccolo', gain=-6, pan=0.18, send=0.36, human=0.010)             # not a flute. The flute is somebody else
    ac = c.track('main', 'accordion', gain=0, pan=0.24, send=0.28, human=0.010)
    a2 = c.track('main', 'accordion', gain=-5, pan=0.42, send=0.3, human=0.016)
    ax = c.track('main', 'bandoneon', gain=-8, pan=0.34, send=0.26, human=0.008)          # the left hand: chords
    tp = c.track('main', 'mute', gain=1, pan=0.08, send=0.3, human=0.008, hi=6000)
    tb = c.track('main', 'trombone', gain=-6, pan=0.36, send=0.32, human=0.010)
    tu = bite(c.track('main', 'tuba', gain=-1, pan=0.14, send=0.22, human=0.008), 1200, 0)
    hn = c.track('main', 'horns', gain=-6, pan=-0.36, send=0.42, human=0.010)
    bn = c.track('main', 'bassoon', gain=-3, pan=0.12, send=0.28, human=0.010)
    ob = c.track('main', 'oboe', gain=-3, pan=0.02, send=0.36, human=0.010)
    pf = c.track('main', 'piano', gain=-4, pan=-0.2, send=0.28, human=0.008, vel_human=4)
    mn = c.track('main', 'mandolin', gain=-6, pan=-0.42, send=0.24, human=0.007)
    hp = c.track('main', 'harp', gain=-5, pan=-0.5, send=0.36, vel_human=4)
    ab = c.track('main', 'abass', gain=-2, pan=0.06, send=0.2, human=0.008)
    vc = bite(c.track('main', 'cello', gain=0, pan=0.28, send=0.38, human=0.012, delay=-0.02), 1200, -1200)
    v2 = c.track('main', 'v2slow', gain=-9, pan=-0.16, send=0.46, human=0.010, delay=-0.10)
    va = c.track('main', 'vaslow', gain=-10, pan=0.2, send=0.46, human=0.010, delay=-0.10)
    pz = c.track('main', 'vapizz', gain=-4, pan=-0.24, send=0.26, human=0.008)
    lamp = c.track('main', 'vslow', gain=-8, pan=0.0, send=0.6, human=0)
    bell = c.track('main', 'tubular', gain=-9, pan=0.55, send=0.6)
    cas = c.track('main', 'castanets', gain=-11, pan=-0.45, send=0.2, human=0.005)
    bird = c.track('main', 'flute', gain=-2, pan=0.5, send=0.75, human=0.004)
    ev = []

    # ================================================================================= tuning up
    sing(ob, 0.3, 'A4:4.6', v=[(0, 44), (1.5, 74), (4.6, 60)], fall=0.4, vib=30)
    for tr, t, ps, d, flat, v in [(vln, 1.9, 'A4', 1.9, -38, 58), (vc, 2.6, 'A3', 1.6, 30, 56), (vln, 3.9, 'D4 A4', 1.7, -16, 64), (vc, 4.3, 'D3 A3', 1.6, 14, 62), (vln, 5.7, 'G3 D4', 1.1, 0, 54), (vc, 6.0, 'C3 G3', 0.9, 0, 52)]:
        for p in ps.split():
            tr.note(t, d, p, 80)
        for i in range(9):
            bend(tr, t - 0.03 + i * 0.09, flat * (1 - i / 8) ** 1.5)
        curve(tr, t, t + d, lambda x: v * (0.8 + 0.3 * np.sin(np.pi * min(1, (x - t) / d))))
    sing(cl, 3.4, 'D4:0.12 F#4:0.12 A4:0.12 D5:0.12 F#5:0.12 A5:0.12 F#5:0.12 D5:0.12 A4:0.3', v=62)
    sing(tp, 4.7, swing('E5:0.5 F5:0.5 E5:0.5 D5:0.5 B4:0.5 G#4:0.5 A4:0.5. r:0.5 E5:0.5 F5:0.5 E5:0.5', 0.36), v=50)          # she always gets stuck there
    sing(ac, 5.5, 'D4:0.5', v=46)
    sing(tu, 6.3, 'D2:0.4 A1:0.3', v=60)
    arp(hp, 2.9, 'A3 B3 C#4 D4 E4 F#4 G4 A4 B4 C#5 D5 E5', step=0.09, v=44, ring=0.8)
    ev += [(t, a, v, 0.1) for t in (7.5, 8.0, 8.5) for a, v in (('thim', 1.3), ('spoolh', 1.0))]
    for tr, v in [(cl, 74), (vln, 70)]:
        sing(tr, 9.5, 'E4:0.125 F#4:0.125 G4:0.125 G#4:0.125', v=v)

    # ================================================================================= the Garden, a polka
    g1 = 'A4:0.5 F#5:1! E5:0.5 G4:0.5 E5:1! D5:0.5 F#4:0.5 D5:1! C#5:0.5 E4:0.5 C#5:1! E5:0.5 '
    g2 = 'D5:0.25 B4:0.25 G4:0.25 B4:0.25 D5:0.5. G5:0.5. F#5:0.5! D5:0.25 A4:0.25 D5:0.5. F#5:0.5. E5:0.5! F#5:0.25 E5:0.25 D5:0.25 C#5:0.25 B4:0.5. A4:0.5! '
    g3 = 'B5:0.25 A5:0.25 G5:0.25 D5:0.25 G5:0.5. B5:0.5. A5:0.5! F#5:0.25 D5:0.25 F#5:0.5. A5:0.5. G5:0.25 F#5:0.25 E5:0.25 D5:0.25 C#5:0.25 D5:0.25 E5:0.25 C#5:0.25 D5:0.5!. r:0.5 D6:0.5!. '
    trio = 'D5:1 F#5:1 E5:0.75 D5:0.25 C#5:1 B4:1 D5:1 G5:0.75 F#5:0.25 A5:1 G5:0.75 F#5:0.25 E5:1 G#5:0.75 F#5:0.25 E5:1 A5:1 E5:0.5 F#5:0.5 G5:1 E5:0.9'
    grow = lambda a, b, d=16: [(0, a), (d, b)]
    sing(cl, P(1), g1 + g2, v=grow(82, 90), legato=0.86)
    sing(vln, P(1), g1 + g2, v=grow(74, 84), legato=0.84)
    sing(ac, P(9), trio, v=grow(78, 90), legato=0.96)
    sing(vln, P(9), trio, v=grow(72, 88), legato=0.96)
    sing(cl, P(11), 'r:1 D5:0.25 B4:0.25 G4:0.25 B4:0.25 A4:0.25 D5:0.25 F#5:0.25 D5:0.25 F#5:0.5. D5:0.5.', v=70)
    sing(cl, P(14), 'r:1 B4:0.25 G#4:0.25 B4:0.25 D5:0.25 C#5:0.25 E5:0.25 A5:0.25 E5:0.25 C#5:0.5. A4:0.5. C#5:0.25 E5:0.25 G5:0.25 E5:0.25 C#5:0.25 A4:0.25 G4:0.25 G#4:0.25', v=[(0, 68), (6, 88)])
    for tr, k, a, b in [(vln, 0, 92, 102), (cl, 0, 90, 100), (fl, 12, 86, 100)]:
        sing(tr, P(17), transpose(g1.replace('!', ''), k) if k else g1, v=grow(a, b), legato=0.84)
        sing(tr, P(21), g3, v=grow(b, b + 4, 8), legato=0.84)
    sing(tb, P(17), 'D3:2~ C#3:2~ B2:2~ A2:1 C#3:0.5. E3:0.5. G3:1 D3:1 F#3:1 D3:1 G3:0.5. E3:0.5. C#3:0.5. A2:0.5. D3:0.5!. r:0.5 D3:0.5!.', v=grow(84, 100))
    sing(hn, P(17), 'F#4:2 E4:2 D4:2 C#4:2 B3:2 A3:2 C#4:2 D4:0.5!', v=grow(66, 88), legato=1.0)
    for t, f in [(P(18), 'D3'), (P(19), 'C#3'), (P(20), 'B2')]:
        slide(tb, t, f, 170)
    sing(bn, P(4), 'r:0.5 E3:0.25 G3:0.25 A3:0.5. C#4:0.5. r:6 A2:0.25 B2:0.25 C#3:0.25 E3:0.25 A3:0.5.', v=78)                    # comments
    for k, q in enumerate(POLKA[:23]):
        t, (b, ch) = P(k + 1), CH[q]
        sing(tu, t, f'{b}:0.6 r:0.4 {FOOT[q]}:0.6 r:0.4', v=80 + k * 0.6)
        for e in (0.5, 1.5):
            ax.chord(t + e, 0.24, ch.split(), 80)
            curve(ax, t + e - 0.02, t + e + 0.3, lambda x: 80 + k * 0.7 - (e - 0.5) * 8)
            pz.chord(t + e, 0.25, ch.split()[1:], 64)
            if k >= 16:
                for p in ch.split():
                    strike(pf, t + e, 0.24, n(p) + 12, 56 + k)
        if 8 <= k < 16:
            for j in range(8):
                strike(mn, t + j * 0.25, 0.22, [n(x) + 12 for x in ch.split()][[0, 2, 1, 2][j % 4]], 58 + 2 * (k - 8) + (10 if j % 4 == 0 else 0))
    for t, o in [(P(24), 0), (P(24) + 1, 12)]:                                       # and off
        for tr, ps, v in [(pf, 'D3 A3 D4 F#4', 96), (pz, 'D4 A4', 90), (mn, 'A4 D5 F#5', 90)]:
            for p in ps.split():
                strike(tr, t, 0.4, n(p) + (o if tr is pf else 0), v)
        sing(tu, t, 'D2:0.4!', v=100)
        ax.chord(t, 0.35, 'A3 D4 F#4'.split(), 80)
        curve(ax, t, t + 0.4, lambda x: 100)
    G = {'thump': (0, 0.42), 'pat': (0.2, 0.4), 'snip': (0.45, 0.34), 'thim': (0.35, 0.4), 'spool': (-0.3, 0.5)}
    ev += grid({'thump': 'x...o...', 'pat': '..x...x.', 'thim': 'o.-.o.--'}, P(1), 8, 2, G) + grid({'thump': 'x...o...', 'pat': '..o...o.', 'thim': 'o.oo-.oo'}, P(9), 8, 2, G)
    ev += grid({'thump': 'X...x...', 'pat': '..x...x.', 'snip': '..x...x.', 'thim': 'o-oo.-oo'}, P(17), 7, 2, G) + [(P(24), 'thump', 0.9, 0), (P(24) + 1, 'thump', 0.9, 0)]
    ev += applause(P(24) + 0.9, 3.2, 0.28)

    # ================================================================================= the Harbour, a waltz
    wave = 'Bb4:0.3 C5:0.3 Bb4:2.4 A4:1 G4:1 F#4:1 G4:2 F4:1 r:1 D4:1 D4:1 C5:0.3 D5:0.3 C5:2.4 Bb4:1 A4:1 G4:1 A4:3 D4:1 D4:1 D5:1 D5:2 C5:1 Bb4:2 A4:1 Bb4:3 r:1 D4:1 D4:1 Eb5:4 D5:2! C5:2! Bb4:2! A4:1! '
    brk = 'D5:1 G5:3 F5:1 Eb5:1 D5:1 F5:3 Eb5:1 D5:1 C5:1 Eb5:3 D5:1 C5:1 Bb4:1 D5:4 r:2 C5:2 Ab4:1 C5:2 Ab4:1 Bb4:2 F#4:1 Bb4:2 F#4:1 A4:2! F#4:2! D4:2! G4:4'
    for tr, v0, c0 in [(ac, 92, 0), (a2, 86, 9)]:                                      # two accordions, nine cents apart
        bend(tr, W(1) - 2.2, c0)
        sing(tr, W(1) - 2, 'D4:1 D4:1 ' + wave, v=[(0, v0 - 10), (2, v0), (26, v0 + 5), (40, v0 + 13), (50, v0 + 8)], legato=0.95)
        sing(tr, W(17), 'Eb4:1 G4:1 Bb4:1 G4:3 D4:1 F4:1 Bb4:1 F4:3 C4:1 Eb4:1 G4:1 Eb4:3 D4:1 F4:1 G4:1 F4:3 Ab4:2 Eb4:1 Ab4:2 Eb4:1 Gb4:2 Db4:1 Gb4:2 Db4:1 F#4:2 D4:2 C4:2 Bb3:4', v=[(0, 66), (24, 60), (36, 72), (46, 56)], legato=0.95)
    sing(vln, W(17) - 1, brk, v=[(0, 86), (1, 100), (19, 92), (25, 84), (37, 92), (45, 80)], legato=0.97, bloom=0.1)
    slide(vln, W(17), 'D5', 120)
    sing(vc, W(1), 'F3:2 Bb3:2 D4:2 C4:4 A3:2 Bb3:3 C4:1 D4:2 A3:6 D4:3 Bb3:3 C4:3 E4:3 Eb4:4 G4:2 F#4:2 G4:2 F#4:2', v=[(0, 56), (12, 64), (24, 56), (40, 66), (48, 56)], vib=20)      # LULLABY_B, in G minor, at half speed
    sing(vc, W(17), 'Bb3:3 Eb4:3 F4:6 Eb4:3 C4:3 D4:3 Bb3:3 C4:3 Eb4:3 Db4:3 Bb3:3 C4:2 A3:2 F#3:2 G3:4', v=[(0, 62), (24, 58), (46, 52)], vib=20)
    for t, a, b in [(W(6) + 2.4, 'A4', 'F5'), (W(14) + 2.4, 'G4', 'Eb5')]:                # hic
        sing(cl, t, f'{a}:0.2 {b}:0.35!.', v=72)
    for k in range(30):
        b, ch = CH[WALTZ[k // 2]]
        t = W(k + 1)
        if k % 2 == 0 and k < 28 and k != 14:
            arp(hp, t, ' '.join([b[:-1] + '3'] + ch.split()), step=0.5, v=58, ring=1.4)
        if k in (13, 14, 15, 28, 29):                                                  # where the tune goes in twos, so does everybody
            continue
        strike(ab, t, 1.1, b if k % 2 == 0 else FOOT[WALTZ[k // 2]], 84 if k % 2 == 0 else 74)
        for j in (1, 2):
            pz.chord(t + j + (0.04 if j == 1 else 0), 0.32, ch.split(), 62 - 7 * (j - 1) + (k > 15) * 3)
            if k > 15:
                pf.chord(t + j, 0.28, [n(p) + 12 for p in ch.split()[1:]], 58)
    for t, b, ch in [(W(14), 'Eb2', ''), (W(14) + 1, 'Bb1', 'Bb3 D4 G4'), (W(15), 'D2', 'A3 C4 F#4'), (W(15) + 2, 'G1', 'Bb3 D4 G4'), (W(16) + 1, 'D2', 'A3 C4 F#4'),
                     (W(29), 'F#1', 'A3 C4 D4'), (W(29) + 2, 'A1', 'A3 C4 F#4'), (W(30) + 1, 'D2', 'A3 C4 F#4')]:
        strike(ab, t, 0.9 if b == 'Eb2' else 1.4, b, 88)
        pz.chord(t, 0.4, ch.split(), 74)
        for p in ch.split():
            strike(pf, t, 0.4, n(p) + 12, 66)
    # the bow nobody asked for
    again = 'F4:0.5 D5:1! C5:0.5 Eb4:0.5 C5:1! Bb4:0.5 D4:0.5 Bb4:1! A4:0.5'
    for tr, s, v in [(cl, transpose(again.replace('!', ''), 12), 92), (fl, transpose(again.replace('!', ''), 12), 92), (mn, again, 88)]:
        sing(tr, W(23), s, v=v, legato=0.84)
    ev += [(W(23) + e, 'pat', 0.4, 0.2) for e in (0.5, 1.5, 2.5, 3.5, 4.5, 5.5)] + [(W(23) + e, 'snip', 0.4, -0.3) for e in (0.5, 1.5, 2.5, 3.5, 4.5)] + [(W(25) - 0.2, 'tape', 0.55, 0.3)]                                 # ... thank you
    ax.chord(W(31), 1.0, ['G3', 'D4'], 80)
    curve(ax, W(31), W(31) + 1.2, lambda x: 70)
    strike(ab, W(31), 2.4, 'G1', 92)
    strike(bell, W(1), 4, 'G3', 78)
    strike(bell, W(31), 5, 'G3', 84)
    H = {'thim': (0.35, 0.34), 'spooll': (-0.25, 0.4), 'thump': (0, 0.5)}
    ev += grid({'spooll': 'o.....', 'thim': '..o.o.'}, W(1), 16, 3, H) + grid({'spooll': 'o.....', 'thump': 'x.....', 'thim': '..x.o.'}, W(17), 14, 3, H)
    ev += [(W(1 + 4 * k) + 0.2, 'swish', 0.3, -0.5 + (k % 2)) for k in range(7)] + applause(W(31) + 0.8, 4.6, 0.25)

    # ================================================================================= the Theatre, a strut
    hook = 'F5:1! E5:0.5 D5:0.5 E5:0.5 F5:0.5 A5:1! C#5:0.5 D5:0.5. r:0.5 Bb4:0.5 G5:1! F5:0.5 D5:0.5 F5:0.5 G5:0.5 Bb5:1! C#5:0.5 E5:0.5. r:0.5 A4:0.5 '
    short = 'F5:0.5! E5:0.5. D5:0.5. A5:0.5!. r:0.5 Bb4:0.5 G5:0.5! F5:0.5. Eb5:0.5. Bb5:0.5!. r:0.5 Bb5:0.5 '
    finish = 'A5:0.5 Bb5:0.5 A5:0.5 G5:0.5 E5:0.5 C#5:0.5 '
    sing(tp, S(1) - 1 / 3, swing('A4:0.5 ' + hook + short + finish + 'D5:1!'), v=[(0, 80), (8, 90), (12, 92), (16, 88)], legato=0.93)
    sing(tp, S(11) - 1 / 3, swing('A4:0.5 ' + hook + short + finish), v=[(0, 92), (8, 100), (14, 104)], legato=0.93)
    sing(fl, S(11), swing(transpose((hook + short + finish).replace('!', ''), 12)), v=[(0, 80), (12, 92), (14, 98)], legato=0.93)
    sing(cl, S(11), swing('D5:1! C#5:0.5 A4:0.5 C#5:0.5 D5:0.5 E5:1! A4:0.5 A4:0.5. r:1 Bb4:1! A4:0.5 F4:0.5 A4:0.5 Bb4:0.5 G5:1! G4:0.5 C#5:0.5. r:1 '
                          'D5:0.5! C#5:0.5. A4:0.5. F5:0.5!. r:1 Eb5:0.5! D5:0.5. Bb4:0.5. G5:0.5!. r:1 E5:0.5 G5:0.5 E5:0.5 E5:0.5 C#5:0.5 A4:0.5'), v=[(0, 80), (12, 88), (14, 92)], legato=0.93)
    for k, f in [(2, 'F5'), (4, 'G5'), (12, 'F5'), (14, 'G5')]:
        slide(tp, S(k), f, 130)
    # both her numbers at once: the second is Nell's
    hers = swing('F4:2! E4:0.5 D4:0.5 E4:0.5 F4:0.5! E4:0.5 D4:1 G3:0.5 D4:2! C4:0.5 Bb3:0.5 C#4:1 E4:0.5 G4:1.5 A4:2! G4:0.5 F4:0.5 Bb4:1! Ab4:0.5 G4:0.5 F4:0.5 Eb4:0.5')
    for tr, v in [(vc, 78), (hn, 84)]:
        sing(tr, S(11), hers, v=v, vib=24 if tr is vc else 0)
    slide(vc, S(11), 'A3', 140)
    # trombone, from the back, with opinions
    sing(tb, S(2) + 4 / 3, 'A2:0.3333 D3:0.3333.', v=88)
    sing(tb, S(4) + 4 / 3, 'E3:0.3333 A3:0.3333.', v=92)
    sing(tb, S(6) + 4 / 3, 'Bb2:0.6', v=92)
    slide(tb, S(6) + 4 / 3, 'F3', 200)
    # the pianist remarks
    sing(pf, S(8) + 2 / 3, 'D5:0.3333 F5:0.3333 A5:0.3333. C#6:0.3333.', v=78)
    # sailors
    for tr in (ac, a2):
        sing(tr, S(9), 'D4:0.5 D4:0.5 Bb4:1.5! A4:0.5 G4:0.5 F#4:0.17', v=96, legato=0.95)
    for k, b in enumerate(['G2', 'D2', 'G2']):
        strike(ab, S(9) + 1 + k * 1.0, 0.8, b, 90)
    ev += [(S(9) + 1 + k, 'spooll', 0.4, -0.25) for k in range(3)] + [(S(11) - 0.38, 'tape', 0.6, -0.2)]
    for k, qq in enumerate(STRUT):
        if k in (8, 9) or k > 15:
            continue
        big = k >= 10
        for j, q in enumerate(qq.split('+')):
            t, (b, ch) = S(k + 1) + j, CH[q]
            two = '+' in qq
            sing(tu, t, f'{b}:0.62' + ('' if two or k == 3 else f' r:0.38 {FOOT[q]}:0.5'), v=88 + big * 10)
            for e in ([1 / 3] if two else [1.0]):                       # chick
                for p in ch.split() if k != 7 else []:                   # she has her hand up
                    strike(pf, t + e, 0.22, n(p) + 12, 70 + big * 10)
                ax.chord(t + e, 0.22, ch.split(), 80)
                curve(ax, t + e - 0.02, t + e + 0.3, lambda x: 84 + big * 12)
                pz.chord(t + e, 0.25, ch.split(), 60 + big * 8)
    sing(tu, S(4) + 1, 'E2:0.3333. C#2:0.3333. A1:0.3333.', v=92)
    click = lambda t, s, v: [cas.note(t + i / 6, 0.1, 'E5' if ch != 'l' else 'A4', v * (1.25 if ch == 'X' else 1.0 if ch == 'x' else 0.8)) for i, ch in enumerate(s) if ch != '.']
    for k in range(8):
        click(S(k + 1), 'l.x.x.x.xxx.' if k % 2 else 'l.x.x.x.x.x.', 62)
    for k in range(10, 16):
        click(S(k + 1), 'X.x.xxX.x.xx', 74)
    T = {'thump': (0, 0.66), 'pat': (0.2, 0.7), 'snip': (0.45, 0.24)}
    ev += grid({'thump': 'X.....', 'pat': '...x..', 'snip': '..x..x'}, S(1), 8, 2, T) + grid({'thump': 'X....o', 'pat': '...X..', 'snip': '..x..X'}, S(11), 7, 2, T)
    # the trill. It has been promised since the Theatre opened.
    for p in 'A1 A2 E3 G3 C#4 E4 A4'.split():
        strike(pf, S(17), 1.6, p, 92)
    pz.chord(S(17), 0.4, 'G3 C#4 E4 A4'.split(), 84)
    voices(ax, S(17), [(6, 'G3 C#4 E4')], v=[(0, 90), (2, 78), (5, 92), (6, 60)])
    voices(hn, S(17), [(6, 'A3 C#4'), (2.8, 'Bb3 C4')], v=[(0, 80), (3, 70), (5.5, 92), (6, 56), (8.8, 30)])
    voices(va, S(17), [(6, 'G3 C#4'), (3, 'G3 C4')], v=[(0, 90), (3, 80), (5.5, 100), (6, 62), (9, 40)])
    voices(v2, S(17), [(6, 'E4 A4'), (3, 'E4 Bb4')], v=[(0, 90), (3, 80), (5.5, 100), (6, 62), (9, 40)])
    sing(tu, S(17), 'A1:0.6 r:1.4 A1:3.9~ C2:2.6', v=[(0, 98), (2, 70), (5.5, 88), (6, 60), (8.6, 36)], fall=0.4)       # and the floor moves up a third. Nobody's hat falls off
    slide(tu, S(20), 'A1', 300)
    t, k, step = S(18), 0, 0.17
    while t < S(20) + 1.45:
        x = (t - S(18)) / 6
        for tr, o, dv in [(vln, 12, 0), (cl, 0, -4)]:
            sing(tr, t, f"{['E', 'F'][k % 2]}{4 + (o + 12) // 12}:{step:.4f}~", v=(76 + 40 * min(x, 0.62) if t < S(20) else 84 - 50 * (x - 0.667)) + dv, bloom=0)
        t += step
        k += 1
        if t > S(19) + 1:
            step = min(0.5, step * 1.09)
    ev += [(S(17) + i / 14, 'btn', 0.10 + 0.02 * i, 0.4 - 0.03 * i) for i in range(26)] + [(S(17), 'thump', 0.9, 0)]

    # ================================================================================= last dance
    voices(lamp, S(20), [(D(26) - S(20), 'C6')], v=[(0, 1), (3, 17), (40, 17), (52, 21), (66, 28), (79, 31)])              # somebody lights the lamp
    verse = 'C5:1 A5:1.5 G5:0.5 Bb4:1 G5:1.5 F5:0.5 A4:1 F5:1.5 E5:0.5 G4:1 E5:2 '                                          # in a kinder key
    then = 'C5:1 C6:1.5 Bb5:0.5 A5:1 A5:1.5 G5:0.5 F5:1 G5:1.5 F5:0.5 '
    sing(vln, D(1) - 1, verse + then + 'D5:1 E5:2', v=[(0, 50), (2, 66), (10, 62), (13, 64), (14.5, 78), (20, 68), (24, 58)], bloom=0.10)
    sing(vc, D(1), 'A3:2 D4:1 C4:2 E4:1 D4:2 F4:1 G4:2 E4:1 F4:2 C4:1 D4:2 Bb3:1 Bb3:3 G3:2', v=[(0, 42), (9, 52), (12, 48), (15, 54), (23, 44)], vib=16)      # he goes up when she comes down
    sing(vc, D(9) - 1, transpose(verse + then + 'E5:1 F5:3', -12), v=[(0, 56), (2, 72), (10, 69), (13, 72), (14.5, 86), (20, 74), (25, 52)], bloom=0.10, vib=24)
    sing(vln, D(9), 'E5:1 A5:1 C6:1 Bb5:2 G5:1 A5:1.5 Bb5:0.5 C6:1 G5:3 F5:1 A5:1 D6:1 C6:2 A5:1 Bb5:1.5 A5:0.5 G5:1 G5:1 F5:2', v=[(0, 50), (2, 62), (11, 52), (14, 72), (18, 64), (24, 40)], bloom=0.10)      # and the bridge
    # low, high: what the strings hold on one, and on three
    PAD = ['A3 F4 Bb3 F4', 'G3 E4 A3 G4', 'A3 F4 G3 F4', 'G3 E4 Bb3 E4', 'A3 F4 A3 F4', 'Bb3 D4 Bb3 D4', 'Bb3 D4 Bb3 E4', 'Bb3 E4 Bb3 E4', 'A3 C4 Bb3 D4', 'G3 C4 G3 C#4', 'A3 D4 Bb3 D4', 'G3 Bb3 A3 Eb4', 'Bb3 D4 Bb3 D4', 'A3 C4 A3 C4', 'Bb3 Db4 Bb3 C4', 'A3 C4 A3 C4']
    hush = [(0, 44), (24, 52), (38, 58), (46, 46), (47.6, 24)]
    voices(va, D(1), [(d, PAD[k].split()[i]) for k in range(16) for d, i in ((2, 0), (1 if k < 15 else 0.6, 2))], v=hush)
    voices(v2, D(1), [(d, PAD[k].split()[i]) for k in range(16) for d, i in ((2, 1), (1 if k < 15 else 0.6, 3))], v=hush)
    for k in range(16):
        two = DANCE[k].split('+')
        for j, q in enumerate(two):
            strike(ab, D(k + 1) + 2 * j, (1.9 if len(two) > 1 else 2.6) if j == 0 else 0.95, CH[q][0] if (k, j) != (15, 0) else 'F1', 72 if j == 0 else 62)
        a, z = CH[two[0]][1].split(), CH[two[-1]][1].split()
        if k < 8:                                                                    # until the accordions go
            ax.chord(D(k + 1) + 1, 0.9, a, 80)
            ax.chord(D(k + 1) + 2, 0.6, z, 80)
            curve(ax, D(k + 1) + 0.9, D(k + 2), lambda x: 60)
        for e, h, v in [(1, PAD[k].split()[:2], 52), (2, PAD[k].split()[2:], 46)]:
            for p in h:
                strike(pf, D(k + 1) + e, 0.45, n(p) + (12 if k < 7 else 0), v)
    for k, s in ((0, 'F3 C4 F4 A4'), (4, 'A3 C4 F4 A4'), (8, 'F3 C4 E4 A4'), (12, 'Bb3 D4 F4 A4')):
        arp(hp, D(k + 1), s, step=0.12, v=56, ring=2)
    # good night. good night. good night.
    sing(cl, D(4) + 0.6, 'C4:0.25 A4:0.5 G4:0.25 E4:0.4.', v=96, legato=0.9)
    sing(mn, D(4) + 0.6, 'C5:0.25 A5:0.5 G5:0.25 E5:0.4.', v=84)
    for tr in (ac, a2):
        sing(tr, D(8) + 0.34, 'C4:0.2 C4:0.2 A4:0.62 G4:0.2 F4:0.2 E4:0.2 F4:0.4.', v=78, legato=0.92)
    sing(tp, D(12) + 0.28, swing('A4:1! G4:0.5 F4:0.5 G4:0.5 A4:0.5 C5:1! E4:0.5 F4:0.7.', 0.38), v=74, legato=0.92)
    ev += [(D(k) + 2.4, 'spooll', 0.6, x) for k, x in ((4, -0.5), (8, 0.5), (12, 0.2), (16, -0.2))]
    ev += [(D(k + 1) + e, 'swish', 0.10 if e else 0.13, -0.15 + 0.1 * e) for k in range(16) for e in (0, 1, 2)] + [(D(k + 1) + 1, 'pat', 0.13, 0.2) for k in range(16)]

    # the piano, and nobody
    sing(pf, D(17) - 1, verse, v=[(0, 74), (2, 98), (5, 90), (8, 84), (10, 78)])
    for k, (b, m) in enumerate([('F3', 'C4'), ('E3', 'C4'), ('D3', 'A3'), ('C3', 'Bb3')]):
        strike(pf, D(17 + k), 2.8 if k < 3 else 2.2, b, 62 - 2 * k)
        strike(pf, D(17 + k) + 1, 1.8 if k < 3 else 1.2, m, 50 - k)
    sing(bird, D(21), 'D6:0.5 G6:0.5 A6:0.12 E6:1.38', v=[(0, 66), (1, 70), (2.5, 48)], fall=0.35)
    sing(vc, D(22), 'D4:0.5 G4:0.5 E4:2 F4:4.5', v=[(0, 56), (1, 64), (2.9, 58), (4, 72), (7.5, 34)], fall=0.3, bloom=0.1, vib=26)
    for i, (p, v) in enumerate([('F2', 80), ('C3', 64), ('A3', 70), ('C4', 62)]):
        strike(pf, D(23) + i * 0.05, 5, p, v)
    ev += [(D(24) + 2.0, 'pat', 0.40, -0.2), (D(25) + 0.6, 'spooll', 0.6, 0.45)]              # the lid. The latch.
    c.perc('main', [(nom(b), a, v, p) for b, a, v, p in ev], gain=-1, send=0.22)
    return even_touch(c, only=('vapizz',))


def _map():
    c = Cue('credits', 120, BEATS, loop=False)
    _, nom = conduct(c, TEMPO)
    h = [(0, 'A')] + [(P(k + 1), q) for k, q in enumerate(POLKA)] + [(W(1 + 2 * k), q) for k, q in enumerate(WALTZ)]
    h += [(S(k + 1) + j, q) for k, b in enumerate(STRUT) for j, q in enumerate(b.split('+'))] + [(D(k + 1) + 2 * j, q) for k, b in enumerate(DANCE) for j, q in enumerate(b.split('+'))]
    return [[round(nom(b), 3), sorted({n(p) % 12 for p in (CH[q][1] + ' ' + CH[q][0]).split()}), n(CH[q][0]) % 12] for b, q in h]


CHORD_MAP = _map()
CLOCK = [('tuning', 0), ('raps the stand', 7.5), ('polka', P(1)), ('waltz', W(1)), ('the polka comes back', W(23)), ('strut', S(1)), ('the sailors come back', S(9)), ('both her numbers', S(11)), ('trill', S(18)), ('the lamp', S(20)),
         ('last dance', D(1)), ('good night (garden)', D(4) + 0.6), ('good night (harbour)', D(8) + 0.4), ('cello and violin', D(9)), ('good night (theatre)', D(12) + 0.3), ('piano alone', D(17)), ('it stops', D(20)),
         ('the bird', D(21)), ('the answer', D(22)), ('F', D(23)), ('the latch', D(25) + 0.6), ('end', BEATS)]

if __name__ == '__main__':
    sec, _ = conduct(Cue('credits', 120, BEATS, loop=False), TEMPO)
    for what, b in CLOCK:
        print(f'{sec(b):7.2f} s  {what}')
