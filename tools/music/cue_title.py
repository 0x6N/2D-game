"""The title. Nell's Lullaby, as much of it as she will sing.

   1- 8  A music box, in the dark. Whatever the needle does on top (A | F. E) comes out on the other side of the cloth a little later and an octave lower.
         Under it the harp puts down four notes, D C Bb A. They are the whole story and nobody is going to say so.
   9-16  Nell, which is to say the cello, humming, over one low D that does not move: she is doing something else with her hands. The clarinet has the
         four notes now. She gets as far as the C sharp. It wants to go up to D; she lets it slip down to C, and talks about something else.
  17-24  Something else, in F major, with the band.
  25-32  And round again with everybody in: the bass comes down the back stairs by semitones, and there is a sewing machine going in the next room.
         At the top of the tune the two of them sing it together, a tenth apart. It stops on the C sharp.
  33-39  The music box tries. It runs down on the same note as everybody else. A bar of nothing. Outside, a small brown bird. And from the top.

The last seven bars are, to the tick, how cue_ending begins; only there, after the bird, it goes on. That is the reason for both of them."""
from lib import *
from themes import *
from cue_ending import arp, bite, curve, drop, sing, slide, strike, up, voices
from cue_theatre import tidy
from perc import grid

METER = 3
KEY = 'Dm'
BARS = 39
LUFS = -19.0
B = lambda k: METER * (k - 1)
TURN = 2  # the file starts two beats before bar 1, in the silence, so that the first thing anybody ever hears is the upbeat

# the hand on the crank. From bar 32's upbeat on these are the tempi of the ending's first page.
TEMPO = [(B(1) - 1, 80), (B(1), 82), (B(3), 85), (B(4), 78), (B(4) + 2, 72), (B(5), 80), (B(6), 84), (B(8), 74), (B(8) + 2, 66), (B(9), 80), (B(11), 86), (B(12), 80), (B(12) + 2, 70), (B(13), 80), (B(14), 88), (B(15), 80),
         (B(16), 70), (B(16) + 2, 62), (B(17), 90), (B(18), 97), (B(20) + 1, 94), (B(21), 98), (B(23), 98), (B(24), 88), (B(24) + 2, 76), (B(25), 92), (B(26), 98), (B(28), 96), (B(28) + 2, 82), (B(29), 84), (B(30), 94),
         (B(31), 84), (B(32), 66), (B(32) + 1.9, 58), (B(32) + 2, 83), (B(33), 85), (B(34), 81), (B(34) + 2.5, 73), (B(35) + 1, 60), (B(35) + 2, 48), (B(36), 42), (B(36) + 1.7, 42), (B(36) + 2, 92), (B(38) + 1, 92), (B(38) + 2, 80), (B(40) - 1, 80)]


def _time():
    beats, step = BARS * METER, 0.125
    g = np.arange(0, beats + step / 2, step)
    bpm = np.interp(g[:-1] + step / 2, *zip(*TEMPO))
    return g, np.concatenate([[0], np.cumsum(step * 60 / bpm)])


_G, _S = _time()
BPM = float(BARS * METER * 60 / _S[-1])


def _clock(b):
    """Where a written beat falls, in steady beats of the loop as a whole."""
    turn, b = divmod(b, BARS * METER)
    return float(np.interp(b, _G, _S)) * BPM / 60 + turn * BARS * METER


FORM = ('Dm C Bb A7 Dm/F Gm7 Asus A7 | Dm C/D Bb/D A7/D Dm/F Gm7 A9 A7+C7 | F C/E Dm Am/C Bb F/A Gm7 A7 | '
        'Dm+A7/C# C+G7/B Bb+E7/G# A7 Dm/F Gm7 A9 A7 | Dm/F Gm7 A9 A7 A7 bird bird').replace('|', '').split()
MORE = {'C/D': ('D2', 'G3 C4 E4'), 'A7/D': ('D2', 'G3 A3 C#4 E4'), 'A9': ('A2', 'G3 B3 C#4 E4'), 'G7/B': ('B1', 'G3 D4 F4'), 'E7/G#': ('G#1', 'B3 D4 E4'), 'bird': ('A2', 'D4 E4 G4')}


def _chords():
    out = []
    for i, bar in enumerate(FORM):
        for k, q in enumerate(bar.split('+')):
            bass, tones = MORE.get(q) or (CHORDS[q][0], ' '.join(CHORDS[q][1]))
            out.append([round(float(_clock(i * METER + 2 * k) + TURN_AT) % (BARS * METER), 3), sorted({n(p) % 12 for p in [bass, *tones.split()]}), n(bass) % 12])
    out.sort(key=lambda e: e[0])
    return out if out[0][0] == 0 else [[0, *out[-1][1:]]] + out


TURN_AT = BARS * METER - _clock(BARS * METER - TURN)  # the same two beats by the clock
CHORD_MAP = _chords()


def score():
    c = Cue('title', BPM, BARS * METER, space='hall', seed=3)
    assert len(FORM) == BARS
    box = c.track('main', 'musicbox', gain=-0.8, pan=0.05, send=0.5, human=0.005, vel_human=3)
    cel = c.track('main', 'celesta', gain=-9, pan=0.12, send=0.5, vel_human=3)
    harp = c.track('main', 'harp', gain=-5, pan=-0.42, send=0.42, human=0.008, vel_human=4)
    vc = bite(c.track('main', 'cello', gain=-1.8, pan=0.24, send=0.42, human=0.014, delay=-0.02), 1200, -1200)
    vln = bite(c.track('main', 'violin', gain=0, pan=-0.16, send=0.45, human=0.014, delay=-0.03), 1200, -900)
    cl = c.track('main', 'clarinet', gain=-0.5, pan=-0.12, send=0.42, human=0.012)
    bd = c.track('main', 'bandoneon', gain=-8, pan=0.34, send=0.34, human=0.010)
    man = c.track('main', 'mandolin', gain=-9, pan=-0.38, send=0.3, human=0.006)
    pz = c.track('main', 'vapizz', gain=-7, pan=0.3, send=0.3, human=0.008)
    bs = c.track('main', 'bpizz', gain=0.5, pan=0.1, send=0.25, human=0.008)
    v1 = bite(c.track('main', 'vfast', gain=-4, pan=-0.3, send=0.5, human=0.010, delay=-0.03), 1500, -1200)
    v2 = c.track('main', 'v2slow', gain=-9, pan=-0.14, send=0.5, human=0.010, delay=-0.10)
    va = c.track('main', 'vaslow', gain=-9, pan=0.16, send=0.5, human=0.010, delay=-0.10)
    vam = bite(c.track('main', 'vafast', gain=-13, pan=0.2, send=0.3, human=0.008))
    vcs = c.track('main', 'cslow', gain=-8, pan=0.28, send=0.45, human=0.010, delay=-0.08)
    cb = bite(c.track('main', 'bslow', gain=-7, pan=0.12, send=0.4, human=0.010, delay=-0.03), 1500, -1500)
    hn = c.track('main', 'horns', gain=-10, pan=-0.3, send=0.6, human=0.012)
    bird = c.track('main', 'flute', gain=-7, pan=0.5, send=0.95, human=0.004)

    # ------------------------------------------------------------ 1-8: the box, and the other side of the cloth
    sing(box, -1, up(LULLABY_A1), v=[(0, 74), (1, 84), (4, 80), (7, 77), (10, 76), (12, 70)])
    sing(box, B(4) + 2, up(LULLABY_A2_OPEN), v=[(0, 74), (1, 88), (4, 84), (7, 78), (10, 72)])
    for k, (p, v) in enumerate([('A4', 50), ('G4', 48), ('F4', 47), ('E4', 44)]):
        strike(box, B(1 + k) + 1, 0.95 if p == 'F4' else 1.9, p, v)
    for k, (a, b) in enumerate([('F4', 'D5'), ('G4', 'D5'), ('A4', 'D5'), ('A4', 'E5')]):
        strike(box, B(5 + k), 1.0, a, 54)
        strike(box, B(5 + k) + 1, 1.0, b, 46)
    for k, (p, v) in enumerate([('D', 94), ('C', 70), ('Bb', 98), ('A', 90)]):
        o = 1 if p in 'BbA' else 2
        strike(harp, B(1 + k), 2.9, f'{p}{o}', v)
        strike(harp, B(1 + k) + 0.05, 2.8, f'{p}{o + 1}', v - 24)
    for k, s in enumerate(['F2 D3 A3 D4 A3 D3', 'G2 D3 Bb3 D4 Bb3 D3', 'A2 E3 A3 D4 A3 E3', 'A2 E3 G3 C#4 r r']):
        arp(harp, B(5 + k), s, v=[(0, 50), (3, 46)], ring=1.2)
    voices(va, B(5), [(3, 'A3'), (3, 'Bb3'), (3, 'A3'), (2.4, 'G3')], v=[(0, 16), (4, 52), (8, 58), (11.4, 10)])
    voices(v2, B(5), [(9, 'D4'), (2.4, 'C#4')], v=[(0, 16), (4, 50), (8, 58), (11.4, 10)])

    # ------------------------------------------------------------ 9-16: Nell
    sing(vc, B(8) + 2, up(LULLABY_A1, -12), v=[(0, 56), (1.4, 70), (4.4, 69), (7.4, 71), (10, 75), (12, 60)], bloom=0.10, vib=24)
    sing(vc, B(12) + 2, up(LULLABY_A2_OPEN, -12), v=[(0, 62), (1.4, 84), (4.4, 79), (7.4, 74), (10, 78), (12, 62)], bloom=0.10, vib=24)
    slide(vc, B(9), 'A3', 120)
    slide(vc, B(13), 'A3', 140)
    sing(vc, B(16) + 2, 'C4:1', v=60)                       # ... anyway
    slide(vc, B(16) + 2, 'C#4', 160)
    for k, s in enumerate(['D2 A3 D4 A4 D4 A3', 'D2 G3 C4 G4 C4 G3', 'D2 F3 Bb3 F4 Bb3 G3', 'D2 G3 A3 E4 r r', 'F2 D3 A3 D4 A3 D3', 'G2 D3 Bb3 D4 Bb3 G3', 'A2 E3 A3 E4 G3 E3', 'A2 E3 G3 E4 C3 Bb3']):
        arp(harp, B(9 + k), s, v=[(0, 52 + (k > 3) * 5), (1.5, 56 + (k > 3) * 6), (3, 50)], ring=0.5 if k == 2 else 0.95)
    voices(cb, B(9), [(12, 'D2'), (3, 'F2'), (3, 'G2'), (3, 'A2'), (2, 'A2'), (1, 'C2')], v=[(0, 32), (6, 62), (11, 54), (13, 62), (18, 66), (24, 54)])
    sing(cl, B(9), 'D5:3 C5:3 Bb4:3 A4:1.5 B4:0.5 C#5:1 D5:3 Bb4:3 A4:2 G4:3 Bb4:1', v=[(0, 44), (1.5, 58), (9, 58), (12, 66), (16, 60), (22, 58), (24, 70)], bloom=0.12)
    voices(va, B(13), [(3, 'A3'), (3, 'Bb3'), (3, 'A3'), (3, 'G3')], v=[(0, 24), (4, 52), (9, 50), (12, 44)])
    voices(v2, B(13), [(9, 'D4'), (3, 'E4')], v=[(0, 24), (4, 50), (9, 50), (12, 44)])

    # ------------------------------------------------------------ 17-24: something else
    T = LULLABY_B.split()
    sing(cl, B(17), ' '.join(T[:9]), v=[(0, 86), (2, 100), (5, 92), (8, 98), (12, 82)], bloom=0.08)
    sing(vln, B(21), ' '.join(T[9:]), v=[(0, 94), (2, 108), (5, 102), (9, 102), (11, 106)], bloom=0.10, vib=16)
    sing(cl, B(21), 'Bb4:1 D5:1 F5:1 F5:2 C5:1 Bb4:1.5 A4:0.5 G4:1 A4:2', v=[(0, 62), (2, 74), (9, 68), (11, 74)])
    sing(vc, B(17), 'C4:1 A3:1 F3:1 G3:0.5 A3:0.5 Bb3:0.5 C4:0.5 G3:1 A3:2 F3:1 E3:0.5 A3:0.5 C4:0.5 E4:0.5 D4:0.5 C4:0.5 D4:1 Bb3:1 F3:1 A3:0.5 C4:0.5 F4:0.5 G4:0.5 F4:0.5 D4:0.5 D4:2 G3:1 A3:0.5 B3:0.5 C#4:0.5 E4:0.5',
         v=[(0, 56), (3, 68), (6, 60), (9, 66), (11, 75), (12, 62), (17, 66), (21, 60), (23, 72)], vib=12)
    for k, (a, b) in enumerate(['F2 C2', 'E2 G2', 'D2 A2', 'C2 E2', 'Bb1 F2', 'A1 C2', 'G1 Bb1', 'A1 C#2'][i].split() for i in range(8)):
        strike(bs, B(17 + k), 1.5, a, 84)
        strike(bs, B(17 + k) + 2, 0.8, b, 66)
    pah = ['A3 C4', 'G3 C4', 'A3 D4', 'A3 C4', 'Bb3 D4', 'A3 C4', 'Bb3 D4', 'G3 C#4']
    for k, s in enumerate(pah):
        pz.chord(B(17 + k) + 1, 0.4, s.split(), 78)
        pz.chord(B(17 + k) + 2, 0.4, s.split(), 62)
    for k, s in enumerate(['Bb3 D4 F4', 'A3 C4 F4', 'Bb3 D4 F4', 'A3 C#4 G4']):
        bd.chord(B(21 + k) + 1, 0.42, s.split(), 80)
        bd.chord(B(21 + k) + 2, 0.36, s.replace('F4', 'G4').split() if k == 2 else s.split(), 80)
    lilt = lambda x: 1 + 0.12 * (x % 3 < 1.9)
    curve(bd, B(21), B(25), lambda x: np.interp(x, [B(21), B(24), B(25)], [66, 84, 90]) * lilt(x))
    for k, s in enumerate(['F2 C3 F3 A3 C4 F4', 'E2 G3 C4 r r r', 'D2 A2 D3 F3 A3 D4', 'C2 A2 C3 E3 r r', 'Bb1 F2 Bb2 D3 F3 Bb3', 'A1 F2 A2 C3 F3 A3', 'G1 D2 Bb2 D3 G3 Bb3', 'A1 E2 A2 C#3 E3 G3']):
        arp(harp, B(17 + k), s, v=[(0, 52), (3, 60)] if k < 4 else [(0, 58), (3, 68)], ring=0.9)
    voices(hn, B(21), [(3, 'Bb3 D4'), (3, 'A3 C4'), (3, 'Bb3 D4'), (2, 'A3 C#4')], v=[(0, 40), (6, 54), (9, 64), (11, 86)])
    for k, s in enumerate(['Bb3 G4 D4 Bb3 G4 E4', 'A3 E4 C#4 A3 G4 E4']):         # somebody has sat down at the machine
        arp(man, B(23 + k), s, v=60 + 8 * k, ring=0.45)
    voices(va, B(23), [(3, 'Bb3'), (3, 'A3')], v=[(0, 24), (5, 78), (6, 80)])
    voices(v2, B(23), [(3, 'D4'), (3, 'C#4')], v=[(0, 24), (5, 78), (6, 80)])

    # ------------------------------------------------------------ 25-32: everybody
    one = [(0, 92), (1.4, 108), (4.4, 105), (7.4, 105), (10, 108), (12, 100)]
    two = [(0, 98), (1.4, 119), (4.4, 114), (7.4, 104), (9, 92), (10, 88), (12, 44)]
    for tr, k, dv in ((vln, 0, 0), (v1, 0, -4), (cel, 12, -6)):
        sing(tr, B(24) + 2, up(LULLABY_A1, k), v=[(x, y + dv) for x, y in one], **({} if tr is cel else dict(vib=18, bloom=0.10)))
        sing(tr, B(28) + 2, up(LULLABY_A2_OPEN, k), v=[(x, y + dv) for x, y in two], **({} if tr is cel else dict(vib=18, bloom=0.10)))
    for tr in (vln, v1):
        slide(tr, B(29), 'A4', 110)
    sing(vc, B(25), 'A3:3 C4:2 D4:1 F4:2 B3:1 A3:0.5 B3:0.5 C#4:0.5 E4:0.5 G4:1 F4:1.5 E4:0.5 D4:1 D4:1.5 C4:0.5 Bb3:1 C#4:1.5 B3:0.5 G3:1 A3:2',
         v=[(0, 54), (3, 61), (7, 62), (9, 56), (12, 72), (13, 77), (18, 72), (21, 62), (24, 36)], bloom=0.12, vib=22)
    slide(vc, B(29), 'G4', 90)
    walk = [(2, 'D2'), (1, 'C#2'), (2, 'C2'), (1, 'B1'), (2, 'Bb1'), (1, 'G#1'), (1, 'A1'), (1, 'C#2'), (1, 'E2'), (3, 'F2'), (2, 'G1'), (1, 'Bb1'), (3, 'A1'), (1.6, 'A1')]
    f = [(0, 74), (6, 78), (12, 84), (15, 84), (18, 74), (21, 60), (22.6, 24)]
    voices(cb, B(25), walk, v=f)
    voices(vcs, B(25), [(d, p[:-1] + str(int(p[-1]) + 1)) for d, p in walk], v=f)
    at = B(25)
    for d, p in walk[:-1]:
        strike(bs, at, d * 0.9, p, 74 if at < B(31) else 56)
        at += d
    voices(va, B(25), [(3, 'A3'), (3, 'G3'), (2, 'F3'), (1, 'E3'), (3, 'G3'), (3, 'A3'), (3, 'Bb3'), (3, 'A3'), (1.8, 'G3')], v=[(0, 66), (12, 74), (15, 70), (20, 48), (22.6, 16)])
    voices(v2, B(25), [(2, 'D4'), (1, 'E4'), (2, 'E4'), (4, 'D4'), (3, 'E4'), (6, 'D4'), (4.8, 'E4')], v=[(0, 66), (12, 74), (15, 70), (20, 48), (22.6, 16)])
    voices(hn, B(25), [(3, 'A3'), (3, 'G3'), (2, 'F3'), (1, 'E3'), (3, 'E3 A3'), (3, 'F3 A3'), (3, 'G3 Bb3'), (3, 'E3 A3')], v=[(0, 54), (9, 66), (12, 86), (15, 82), (18, 58), (21, 20)])
    for k, s in enumerate(['A3 F4 D4 A3 E4 C#4', 'G3 E4 C4 G3 D4 B3', 'Bb3 F4 D4 Bb3 D4 B3', 'A3 E4 C#4 A3 G4 E4', 'A3 F4 D4 A3 F4 D4', 'Bb3 G4 D4 Bb3 F4 D4', 'A3 E4 C#4 r r r']):
        arp(man, B(25 + k), s, v=(74 + k * 2) if k < 6 else [(0, 70), (1.5, 48)], ring=0.45)
        for j, p in enumerate(s.split()):
            if p != 'r':
                vam.note(B(25 + k) + j * 0.5, 0.4, p, 80)
    curve(vam, B(25), B(32), lambda x: np.interp(x, [B(25), B(29), B(31), B(32)], [74, 90, 72, 40]) * (0.90 + 0.2 * np.exp(-((x - B(25)) % 1.5) / 0.3)))
    for k, s in enumerate(['D2 A2 D3 A3 r r', 'C2 G2 C3 G3 r r', 'Bb1 F2 Bb2 D3 r r', 'A1 E2 A2 C#3 E3 G3', 'F2 D3 A3 D4 F4 A4', 'G2 D3 Bb3 D4 G4 Bb4', 'A2 E3 A3 E4 r r', 'A2 E3 G3 C#4 r r']):
        arp(harp, B(25 + k), s, v=[(0, 66), (3, 72)] if k < 6 else 54, ring=0.9 if k < 7 else 1.8)

    # ------------------------------------------------------------ 33-39: where it stops
    sing(box, B(32) + 2, up(LULLABY_A2_OPEN), v=[(0, 78), (4, 82), (7, 74), (10, 66)])
    for t, p, v in [(B(33), 'F4', 54), (B(33) + 1, 'D5', 46), (B(34), 'G4', 50), (B(34) + 1, 'D5', 42), (B(35), 'A4', 44)]:
        strike(box, t, 1, p, v)
    sing(bird, B(38) + 1, 'D6:0.5 G6:0.5 A6:0.12 E6:1.3', v=[(0, 74), (1, 78), (2, 60)], fall=0.3)

    # ------------------------------------------------------------ hands
    P = {'thim': (0.35, 0.50), 'mach': (-0.25, 0.42), 'thump': (0, 0.40), 'snip': (0.45, 0.20), 'pat': (0.2, 0.36)}
    ev = grid({'thim': '..o.-.'}, B(17), 4, 3, P) + grid({'thim': '..o.o-', 'pat': 'o.....'}, B(21), 3, 3, P) + grid({'thim': '..o...', 'pat': 'o.....', 'mach': '....--'}, B(24), 1, 3, P)
    ev += grid({'mach': 'x-ox-o', 'thump': 'o.....', 'thim': '..o.-.'}, B(25), 4, 3, P) + grid({'mach': 'x-ox-o', 'thump': 'x.....', 'snip': '.....o', 'thim': '..o.-.'}, B(29), 2, 3, P)
    ev += [(B(31) + t, 'mach', v * 0.42, -0.25) for t, v in [(0, 0.8), (0.5, 0.5), (1.05, 0.55), (1.7, 0.4), (2.5, 0.42), (3.5, 0.25)]]
    c.perc('main', ev, gain=6, send=0.4)
    return c


def build():
    c = score()
    turn = lambda t: (_clock(t) + TURN_AT) % c.beats
    for tr in sum(c.stems.values(), []):
        tr.notes = [(turn(t), _clock(t + d) - _clock(t), p, v) for t, d, p, v in tr.notes]
        tr.cc = sorted(((turn(t), k, v) for t, k, v in tr.cc), key=lambda e: e[0])
    c.percs = [(s, [(turn(e[0]), *e[1:]) for e in ev], *rest) for s, ev, *rest in c.percs]
    return even_touch(tidy(c), only=('vapizz',))


if __name__ == '__main__':
    c = build()
    x = c.crop(c.render(workers=2)['main'])
    print('LUFS', round(lufs(x), 1), 'sec', round(c.seconds, 1), 'bpm', round(c.bpm, 1), {a: float(b) for a, b in spectrum(x).items()})
