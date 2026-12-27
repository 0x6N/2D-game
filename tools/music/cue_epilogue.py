"""After the credits. A table under a window, a parcel, and what is begun next.

Nell's Lullaby, once through and by herself, while she is doing something else. There is nobody to play it for, so there is hardly anybody playing.

  A     Piano, and the cello walking down D C Bb A.
  A'    The cello has the tune. It stops on the C sharp, where it has always stopped.
  B     F major: the parcel goes, and the flute has gone with it. From bar 12 somebody lays out squares, one to a beat (harp and music box),
        and runs a thread along them.
  .     The light goes, a step at a time. A whole bar of nothing. Outside the window, the bird.
  END   And then the rest of it, the cello and the box, softly, in the light; all the way to the last note. The lamp is not needed.

With cue_ending the only cue that may use LULLABY_END: there it is found, and here it is simply how the song goes.
No loop. Beats are quarters; bar k starts at L(k) (there is a one-beat upbeat). Run this file for the clock: EpilogueScene is staged to it."""
from lib import *
from themes import *
from perc import grid
from cue_ending import arp, bite, conduct, curve, drop, sing, slide, strike, up, voices, MORE

METER, KEY = 3, 'Dm'
BEATS = 61
TAIL = 4.5
LUFS = -20.5
L = lambda k: 1 + 3 * (k - 1)

TEMPO = [(0, 78), (1.5, 84), (4, 86), (10, 80), (12, 74), (13, 82), (16, 86), (22, 78), (23.5, 66), (25, 84), (27, 92), (36, 93), (42, 86), (45, 74), (47.5, 60), (49, 54), (50, 56), (52, 58), (54, 62), (56, 56), (57.9, 45), (58, 52), (61, 54)]

SQUARES = ['C5 E5', 'E5 A5', 'A5 C6', 'D5 Bb5', 'F5 Bb5', 'Bb5 D6']       # one to a beat from bar 12 on: the harp puts them down
END = 'F#5:1.5 E5:0.5 D5:1 E5:1 C#5:2 D5:3'                              # as in cue_ending, in the light
CALL = 'D6:0.5 G6:0.5 A6:0.12 E6:0.88~'


def build():
    c = Cue('epilogue', 78, BEATS, space='hall', loop=False, seed=11)
    sec, nom = conduct(c, TEMPO)
    box = c.track('main', 'musicbox', gain=-3, pan=0.10, send=0.5, human=0.005, vel_human=3)
    cel = c.track('main', 'celesta', gain=-8, pan=0.14, send=0.5, vel_human=3)
    fl = c.track('main', 'flute', gain=-1, pan=0.18, send=0.5, human=0.012)
    bird = c.track('main', 'flute', gain=-4, pan=0.5, send=0.8, human=0.004)
    pno = c.track('main', 'piano', gain=-2, pan=-0.08, send=0.38, human=0.010, vel_human=4)
    harp = c.track('main', 'harp', gain=-5, pan=-0.4, send=0.45, vel_human=4)
    vc = bite(c.track('main', 'cello', gain=0, pan=0.22, send=0.45, human=0.014, delay=-0.02), 1200, -1200)
    vln = c.track('main', 'violin', gain=-4, pan=-0.22, send=0.5, human=0.014, delay=-0.03)
    cl = c.track('main', 'clarinet', gain=-5, pan=-0.12, send=0.45, human=0.014)
    v2 = c.track('main', 'v2slow', gain=-7, pan=-0.16, send=0.5, human=0.010, delay=-0.10)
    va = c.track('main', 'vaslow', gain=-7, pan=0.16, send=0.5, human=0.010, delay=-0.10)
    vcs = c.track('main', 'cslow', gain=-7, pan=0.28, send=0.45, human=0.010, delay=-0.10)
    ab = c.track('main', 'abass', gain=-5, pan=0.08, send=0.25, human=0.008)
    cb = bite(c.track('main', 'bslow', gain=-7, pan=0.12, send=0.4, human=0.010, delay=-0.03), 1500, -1500)

    # ---------------------------------------------------------------------------------- A: finished quilts get sent
    for k, s in enumerate(['D3 A3 D4 F4 D4 A3', 'C3 G3 C4 E4 C4 G3', 'Bb2 F3 Bb3 D4 Bb3 F3', 'A2 E3 G3 C#4 E4 r']):
        arp(pno, L(1 + k), s, v=[(0, 42), (1.5, 48), (3, 40)], ring=0.5 if k == 1 else 0.95)
    sing(pno, L(1) - 1, LULLABY_A1, v=[(0, 58), (1.5, 74), (4.5, 70), (7.5, 66), (10, 68), (12, 58)])
    sing(vc, L(1), 'D3:3 C3:3 Bb2:3 A2:2', v=[(0, 48), (3, 54), (9, 56), (11, 44)], bloom=0.14, vib=20)

    # ---------------------------------------------------------------------------------- A': hers
    sing(vc, L(5) - 1, up(LULLABY_A2_OPEN, -12), v=[(0, 62), (1.5, 82), (4.5, 77), (7.5, 72), (10, 72), (12, 58)], bloom=0.10, vib=24)
    slide(vc, L(5), 'A3', 130)
    for k, s in enumerate(['F2 D3 A3 D4 A3 D3', 'G2 D3 Bb3 D4 Bb3 D3', 'A2 E3 G3 E4 C#4 E3', 'A2 E3 A3 C#4 r r']):
        arp(pno, L(5 + k), s, v=[(0, 44), (1.5, 50), (3, 42)], ring=0.95)
    sing(vln, L(5), 'D5:5 G5:3~ E5:1 E5:2', v=[(0, 34), (4, 46), (5.5, 54), (8, 50), (11, 34)], bloom=0.05)
    sing(cl, L(6), 'Bb4:1.5 A4:0.5 G4:1 G4:1.5 F4:0.5 E4:1 E4:2.5', v=[(0, 44), (3, 54), (6, 48), (8, 38)])

    # ---------------------------------------------------------------------------------- B: the parcel goes, and the tune with it
    sing(fl, L(9), LULLABY_B, v=[(0, 72), (2, 84), (5, 78), (9, 80), (12, 74), (14, 86), (17, 78), (21, 66), (23, 46)], bloom=0.10, fall=0.35)
    for k, b1, b3 in [(9, 'F2', 'C2'), (10, 'E2', 0), (11, 'D2', 'A1'), (12, 'C2', 0), (13, 'Bb1', 'F2'), (14, 'A1', 'C2')]:
        strike(ab, L(k), 1.6, b1, 70)
        if b3:
            strike(ab, L(k) + 2, 0.9, b3, 56)
    for k, s in [(9, 'F3 A3 C4 F4 A4 C5'), (10, 'G3 C4 E4 G4 r r'), (11, 'D3 A3 D4 F4 A4 D5')]:
        arp(harp, L(k), s, v=[(0, 50), (3, 58)], ring=0.9)
    sing(cl, L(9), 'r:3 E4:0.5 F4:0.5 G4:0.5 A4:0.5 Bb4:0.5 G4:0.5 A4:2 F4:1 E4:3 D4:2 F4:1 F4:2 C4:1 D4:2 Bb3:1 A3:2',
         v=[(0, 44), (3, 56), (6, 50), (9, 50), (12, 46), (18, 42), (23, 28)], fall=0.4)
    # Squares, one to a beat; the box says the same thing a little higher up, and goes on to run a thread along the edge of them.
    for i, s in enumerate(SQUARES):
        a, b = s.split()
        t = L(12) + i
        strike(harp, t, 1.6, a, 66 - i)
        strike(harp, t + 0.04, 1.5, b, 62 - i)
        strike(box, t, 0.9, n(b) + 12, 62 - i * 2)
    for k, s in enumerate(['A5 F6 C6 A5 F6 C6', 'G5 D6 Bb5 G5 D6 Bb5']):
        arp(box, L(14 + k), s, v=[(0, 42 - k * 7), (3, 38 - k * 9)], ring=0.45, first=5)
    voices(vcs, L(12), [(3, 'A3'), (3, 'F3'), (3, 'A3'), (3, 'G3'), (3, 'A3')], v=[(0, 26), (3, 40), (9, 40), (12, 30), (15, 10)])
    voices(va, L(12), [(3, 'C4'), (3, 'D4'), (3, 'C4'), (3, 'Bb3'), (3, 'C#4')], v=[(0, 26), (3, 40), (9, 40), (12, 30), (15, 10)])
    voices(v2, L(13), [(3, 'F4'), (3, 'F4'), (3, 'D4'), (3, 'E4')], v=[(0, 36), (6, 38), (9, 30), (12, 10)])
    voices(cb, L(15), [(3, 'G2'), (2.6, 'A2')], v=[(0, 40), (3, 34), (5.6, 10)])

    # ---------------------------------------------------------------------------------- night. Nothing at all; and then the bird
    sing(bird, L(17) + 1, CALL, v=[(0, 70), (1, 74), (2, 60)], fall=0.4)

    # ---------------------------------------------------------------------------------- all the way to the end
    sing(vc, L(18), up(END, -12), v=[(0, 60), (1.5, 67), (3, 65), (4, 68), (6, 61), (9, 36)], bloom=0.10, fall=0.35, vib=24)
    slide(vc, L(18), 'D4', 120)
    sing(box, L(18), up(END), v=[(0, 66), (3, 62), (6, 64)])
    sing(cel, L(18), END, v=[(0, 50), (3, 46), (6, 46)])
    swell = [(0, 16), (1, 26), (3, 31), (5, 36), (6, 32), (7, 30), (9, 20), (10, 6)]
    voices(cb, L(18), [(2, 'A2'), (1, 'B2'), (1, 'E2'), (2, 'A2'), (4, 'D2')], v=swell)
    voices(vcs, L(18), [(2, 'A3'), (1, 'F#3'), (1, 'G3'), (2, 'G3'), (4, 'F#3')], v=swell)
    voices(va, L(18), [(2, 'D4'), (1, 'D4'), (1, 'B3'), (2, 'A3'), (4, 'A3')], v=swell)
    voices(v2, L(18), [(2, 'F#4'), (1, 'F#4'), (1, 'G4'), (2, 'E4'), (4, 'D4')], v=swell)
    arp(harp, L(18), 'A2 D3 F#3 A3 D4 r', v=[(0, 48), (3, 44)], ring=1.0)
    arp(harp, L(19), 'E3 B3 A2 E3 G3 C#4', v=[(0, 44), (3, 50)], ring=0.9)
    arp(harp, L(20), 'D3 A3 D4 F#4 A4 D5 F#5 A5', step=0.11, v=[(0, 58), (1, 50)], ring=3, damp=9)
    strike(box, L(20) + 1, 1.5, 'F#6', 50)
    strike(box, L(20) + 2, 2.5, 'A6', 42)

    # ---------------------------------------------------------------------------------- what there is to be heard of the sewing
    P = {'thim': (0.3, 0.3), 'mach': (-0.25, 0.3)}
    ev = grid({'thim': '..o.-.'}, L(10), 2, 3, P) + [(L(12) + i, 'pat', 0.16, 0.05 * i) for i in range(6)]
    ev += [(L(14) + i * 0.5, 'thim', 0.16 - i * 0.008, -0.2 + i * 0.05) for i in range(9)] + [(L(16) + 1.2, 'ting', 0.22, 0.4)]
    c.perc('main', [(nom(b), a, v, p) for b, a, v, p in ev], gain=0, send=0.3)
    return c


PLAN = 'Dm C Bb A7 Dm/F Gm7 A7 A7 F C/E Dm Am/C Bb F/A Gm7 A7 A7 D/A+Bm Em7-A7 D'.split()


def _chords():
    _, nom = conduct(Cue('epilogue', 78, BEATS, loop=False), TEMPO)
    out = []
    for k, bar in enumerate(PLAN):
        cut = [(0, 1), (1, 2)] if '-' in bar else [(0, 2), (2, 1)]
        for (at, _), q in zip(cut, bar.replace('-', '+').split('+')):
            bass, tones = MORE[q] if q in MORE else CHORDS[q]
            tones = tones.split() if isinstance(tones, str) else tones
            if L(k + 1) + at < BEATS:
                out.append([round(nom(L(k + 1) + at), 3), sorted({n(p) % 12 for p in [*tones, bass]}), n(bass) % 12])
    out[0][0] = 0
    return out


CHORD_MAP = _chords()
CLOCK = [('A: piano', L(1)), ("A': cello", L(5)), ('stops on the C sharp', L(8)), ('B: the parcel goes', L(9)), ('the first square', L(12)), ('the last square', L(13) + 2), ('a thread along them', L(14)), ('evening', L(15)), ('dark', L(16) + 2),
         ('the bird', L(17) + 1), ('the rest of the song', L(18)), ('the last note', L(20)), ('end', BEATS)]

if __name__ == '__main__':
    c = build()
    sec, _ = conduct(c, TEMPO)
    for name, b in CLOCK:
        print(f'{sec(b):7.2f} s  {name}')
