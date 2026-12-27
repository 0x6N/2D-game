"""I'M FINE (last boss). Nell's own hand, patiently undoing the ground while you sew it.

A chaconne in D minor, the key and metre of the old laments, on a ground bass that is being unpicked. The ground climbs
F G A B C#, one semitone from home, and the leading tone is not allowed home: it slips back C B Bb A. It never cadences on D.
Over it goes the whole of Nell's Lullaby, AABA in notes of double length, so that a bar of lullaby is a slow three across two of
ours, and it is going on at three speeds at once: the hand (slow), the needle (the Machine, in quavers), the ground (slower yet).

Who does what:
  piano          one finger. Bars 1-16 it has only the low note of each stitch, where the needle goes in; the others have the high ones.
  violin, clarinet, music box   the sewing. First a note each, then a stitch each, then the tune.
  cello          the unpicking: every stitch played backwards (a step up, a sixth down) in just those bars where the tune holds still.
  strings        the ocean. At the climax (49-56) the floor falls by semitones, Bb to E, each time holding on for one beat too long
                 (a diminished seventh) before it lets go, and the tune does not fall with it.

64 bars of 3/4:  1-8 A1, a note at a time.  9-16 A2; the cello climbs to C#.  17-24 A1, stitched.  25-32 A2, sung.
33-48 the bridge, F major: the way out is open.  49-56 A1, everyone.  57-64 A2, alone, breaking off two notes before the end.
Then the one who isn't there gives the note to go on from (it is the pickup to LULLABY_END), and the heart misses a beat."""
import bisect
from lib import *
from themes import *
from perc import grid

BPM = 138
METER = 3
UPBEAT = 0.6  # seconds before bar 1 where it comes in: a breath, so that the first thing heard is one finger on one key, and all of it
KEY = 'Dm'
BARS = 64
LUFS = -17.0  # it spends its first third nearly silent; the rest is allowed to be strong

CH = {'Dm/A': 'A:D F A', 'Am7': 'A:A C E G', 'Bb/A': 'A:Bb D F A', 'A7s': 'A:A D E G', 'A7': 'A:A C# E G', 'Dm/F': 'F:D F A', 'Gm7': 'G:G Bb D F', 'E7/B': 'B:E Ab B D', 'A7/C#': 'C#:A C# E G',
      'F/C': 'C:F A C', 'G7/B': 'B:G B D F', 'C7/Bb': 'Bb:C E G Bb', 'E7/G#': 'Ab:E Ab B D', 'F': 'F:F A C', 'C/E': 'E:C E G', 'Dm': 'D:D F A', 'Am/C': 'C:A C E', 'Bb': 'Bb:Bb D F', 'Bb/D': 'D:Bb D F', 'F/A': 'A:F A C',
      'Bbmaj7': 'Bb:Bb D F A', 'A7b9': 'Bb:Bb C# E G', 'G7b9': 'Ab:Ab B D F', 'G7': 'G:G B D F', 'D7/F#': 'F#:D F# A C', 'D7b9': 'F#:F# A C Eb', 'Fmaj7': 'F:F A C E', 'A7/E': 'E:A C# E G', 'A5': 'A:A E'}
# one name a bar; "x>y" holds x for the first beat and then lets go
PLAN = ('Dm/A Dm/A Am7 Am7 Bb/A Bb/A A7 A7  Dm/F Dm/F Gm7 Gm7 A7s E7/B A7/C# A7/C#  F/C F/C G7/B G7/B C7/Bb C7/Bb A7 A7  Dm/F Dm/F Gm7 Gm7 E7/G# E7/G# A7 A7 '
        'F F C/E C/E Dm Dm Am/C Am/C Bb Bb/D F/A F/A Gm7 Gm7 A7 A7  Bbmaj7 A7b9>A7 E7/G# G7b9>G7 D7/F# D7b9>Fmaj7 A7/E A7/E  Dm/F Dm/F Gm7 E7/G# A7 A7s A5 A5').split()
CHORD_MAP = []
for _i, _bar in enumerate(PLAN):
    for _k, _q in enumerate(_bar.split('>')):
        _bass, _t = CH[_q].split(':')
        _e = [_i * 3 + _k, sorted(n(x + '4') % 12 for x in _t.split()), n(_bass + '4') % 12]
        if not CHORD_MAP or CHORD_MAP[-1][1:] != _e[1:]:
            CHORD_MAP.append(_e)
# up to the leading tone and back down again, unfinished; the way out; the fall; and up again as far as A
GROUND = ('A1:6 A1:6 A1:6 A1:6  F2:6 G2:6 A2:3 B2:3 C#3:6  C3:6 B2:6 Bb2:6 A2:6  F2:6 G2:6 Ab2:6 A2:6  F2:6 E2:6 D2:6 C2:6 Bb1:3 D2:3 A1:6 G1:6 A1:6 '
          'Bb1:4 A1:2 Ab1:4 G1:2 F#1:4 F1:2 E1:6  F1:6 G1:3 Ab1:3 A1:5')


def tones(t):
    """pitch classes sounding at beat t"""
    return [e for e in CHORD_MAP if e[0] <= t + 0.01][-1][1]


def ground():
    t = 0
    for q in GROUND.split():
        p, d = q.split(':')
        yield t, float(d), n(p)
        t += float(d)


def at(bar, beat=1.0):
    """bars and beats counted from one, like people do"""
    return (bar - 1) * 3 + beat - 1


def put(tr, bar, beat, seq, vel=80, leg=1.0):
    """a line in quarter notes; ~ slurs into the next note"""
    t = at(bar, beat)
    for q in seq.split():
        p, d = q.split(':')
        ln = float(d.rstrip('~'))
        if p != 'r':
            tr.note(t % (BARS * 3), ln * (1.04 if '~' in d else leg) - (0 if '~' in d else 0.05), p, vel)
        t += ln
    return tr


def bow(tr, marks, acc=5, bloom=9, fade=12, weight=0.6, tide=(0, 12, 0), cut=None, room=0):
    """The sampled winds and bows ignore velocity; only breath moves them. A phrase line (bar, level), a slow tide (depth, period in
    beats, phase), and on every note a little weight at the front, a bloom in the middle of long ones, and an end - except the one
    that is cut (from, to, level). room: play that much softer and stand that much nearer, so there is always some bow left at the top."""
    tr.gain += 0.15 * room
    ns = sorted(tr.notes)
    on = [x[0] for x in ns]
    mt, mv = [at(b) for b, _ in marks], [v for _, v in marks]
    last = None
    for k in range(BARS * 3 * 12):
        q = k / 12
        lv = float(np.interp(q, mt, mv)) - tide[0] * np.cos(2 * np.pi * (q - tide[2]) / tide[1])
        i = bisect.bisect_right(on, q + 0.02) - 1
        if i >= 0 and q - on[i] <= ns[i][1]:
            a, d, v = max(0, q - on[i]), ns[i][1], ns[i][3]
            x, long = a / d, min(1, d / 2.5)
            lv += weight * (v - 80) + acc * np.exp(-a / 0.25) + long * (bloom * np.sin(np.pi * x) - fade * max(0, x - 0.7) / 0.3)
        if cut and cut[0] <= q <= cut[1]:
            lv = cut[2] + 6 * np.sin(np.pi * (q - cut[0]) / (cut[1] - cut[0]) / 2)
        lv = int(max(6, min(127, lv - room)))
        if lv != last:
            tr.cc.append((q, 11, lv))
            last = lv
    return tr


def base(c):
    """A heartbeat and one finger."""
    pn = c.track('base', 'piano', gain=4, pan=-0.06, send=0.26, human=0.014)
    for bar, beat, p, v in [(64, 2, 'A4', 74), (2, 2, 'G4', 70), (4, 2, 'F4', 71), (6, 2, 'E4', 72), (8, 2, 'A4', 76), (10, 2, 'F4', 71), (12, 2, 'D4', 71), (14, 2, 'B3', 74), (16, 2, 'A4', 78),
                            (17, 1, 'C3', 74), (19, 1, 'B2', 70), (21, 1, 'Bb2', 70), (23, 1, 'A2', 74), (24, 2, 'A4', 72),
                            (25, 1, 'F2', 76), (26, 2, 'F4', 62), (27, 1, 'G2', 74), (28, 2, 'D4', 62), (29, 1, 'Ab2', 78), (30, 2, 'B3', 66), (31, 1, 'A2', 80), (32, 2, 'G4', 66),
                            (33, 1, 'F2', 80), (34, 2, 'A4', 70), (35, 1, 'E2', 76), (36, 2, 'E4', 66), (37, 1, 'D2', 78), (38, 2, 'A4', 70), (39, 1, 'C2', 76), (40, 2, 'E4', 62),
                            (41, 1, 'Bb1', 82), (42, 2, 'Bb4', 74), (43, 1, 'A1', 80), (44, 2, 'F4', 70), (45, 1, 'G1', 82), (46, 2, 'E4', 72), (47, 1, 'A1', 84), (48, 2, 'A4', 80),
                            (56, 2, 'A4', 74), (57, 1, 'F2', 72), (59, 1, 'G2', 66), (60, 1, 'Ab2', 66), (61, 1, 'A2', 64)]:
        t = at(bar, beat)
        pn.note(t, 2.9 if bar in (59, 60) else 5.4 if beat == 1 else 4.0 if n(p) % 12 in tones((t + 2) % (BARS * 3)) else 2.0, p, v)  # the pedal changes with the harmony
    for t, d, p in ground():
        if 144 <= t < 168:  # the floor
            pn.note(t, d - 0.1, p, 93 - (t - 144) / 4)
            pn.note(t, d - 0.1, p + 12, 87 - (t - 144) / 4)
    P = []
    for b in range(1, BARS + 1):
        if b == 63:  # there
            continue
        lv = np.interp(b, [1, 16, 32, 47, 49, 56, 60, 62, 64], [0.74, 0.8, 0.86, 0.94, 1.0, 0.95, 0.75, 0.6, 0.6])
        P += [(at(b), 'deep', lv, 0.0), (at(b, 1.5), 'thump', lv * 0.5, 0.05)]
    c.perc('base', P, gain=0.5, send=0.22)


def tune(c):
    """The lullaby, assembling itself."""
    mb = c.track('tune', 'musicbox', gain=-4, pan=0.10, send=0.38, human=0.008)
    vn = c.track('tune', 'violin', gain=-2.4, pan=-0.22, send=0.34, human=0.016, delay=-0.08)
    cl = c.track('tune', 'clarinet', gain=-3.5, pan=-0.04, send=0.31, human=0.016, delay=-0.05)
    vc = c.track('tune', 'cello', gain=-2, pan=0.30, send=0.17, human=0.016, delay=-0.1)
    fl = c.track('tune', 'flute', gain=-1, pan=0.42, send=0.6)

    def unpick(bar, cell, v=80, lie=3.6):
        """a stitch taken out: a step up, a sixth down, and let it lie"""
        a, b, z = cell.split()
        vc.note(at(bar), 1.04, a, v)
        vc.note(at(bar, 2), 1.04, b, v + 6)
        vc.note(at(bar, 3), lie, z, v - 14)

    # 1-8: each of them remembers two notes. The piano has the ones underneath
    put(mb, 1, 1, "F6:3 E6:3", 86)
    put(cl, 3, 1, "E5:3~ D5:3", 74)
    put(vc, 5, 1, "D4:3~ C4:3", 74)
    put(vn, 7, 1, "C#5:5", 74)
    # 9-16: nearer; the cello finds a floor and climbs it
    put(vn, 9, 1, "A5:3~ G5:3~", 78)
    put(cl, 11, 1, "F5:3~ E5:3~", 78)
    put(mb, 13, 1, "E6:3 D6:3", 86)
    put(vc, 9, 1, "F3:6~ G3:6~ A3:3~ B3:3~ C#4:5.5", 78)
    put(vn, 15, 1, "r:3 r:1 A4:2~", 78)
    # 17-24: whole stitches, handed across; underneath, the hand takes them out backwards
    put(vn, 17, 1, "F5:3~ E5:1~ G4:2 r:6 D5:3~ C5:1~ E4:2~ E4:3 r:1 A4:2~", 82)
    put(cl, 18, 2, "G4:2~ E5:3~ D5:1~ F4:2 r:4 E4:2~ C#5:5", 80)
    for bar, cell in ((17, 'G3 A3 C3'), (19, 'A3 B3 D3'), (21, 'Bb3 C4 E3'), (23, 'B3 C#4 E3')):  # and A, B, C, C# again on top of it
        unpick(bar, cell, 84)
    # 25-32: the violin has it by heart now
    put(vn, 25, 1, "A5:3~ G5:1~ F5:2~ F5:3~ E5:1~ D5:2~ E5:3~ D5:1~ B4:2~ C#5:5", 88)
    put(cl, 25, 1, "D5:4~ A4:2~ Bb4:6~ B4:3~ Ab4:3~ A4:3~ G4:3", 72)
    for bar, cell in ((25, 'E4 F4 A3'), (27, 'A3 Bb3 D3'), (29, 'F#3 Ab3 B2'), (31, 'B3 C#4 E3')):
        unpick(bar, cell, 84)
    # 33-48: the bridge. Clarinet, then violin; each held note is met from above
    put(cl, 33, 1, "C5:2~ F5:2~ A5:2~ G5:4~ E5:2~ F5:3~ G5:1~ A5:2~ E5:6", 88)
    put(vn, 35, 1, "D6:1~ E6:1~ G5:4 r:6 B5:1~ C6:1~ E5:4", 76)
    put(vc, 33, 1, "A3:4~ C4:2~ G3:6 A3:4~ F3:2~ E3:6 F3:4~ G3:2~ A3:6 Bb3:4~ G3:2~ A3:3~ G3:3", 80)
    put(vn, 41, 1, "D5:2~ F5:2~ Bb5:2~ A5:4~ F5:2~ G5:3~ F5:1~ E5:2~ E5:4 A5:2~", 92)
    put(cl, 41, 1, "Bb4:2~ D5:2~ F5:2~ F5:4~ C5:2~ Bb4:3~ D5:1~ Bb4:2~ C#5:4 A4:2~", 80)
    # 49-56: everyone, in three octaves
    A1 = "F5:3~ E5:1~ G4:2~ E5:3~ D5:1~ F4:2~ D5:3~ C5:1~ E4:2~ C#5:4"
    put(vn, 49, 1, transpose(A1.replace('~', ''), 12).replace(':3', ':3~').replace(':1', ':1~').replace(':2', ':2~'), 94)
    put(cl, 49, 1, A1 + " A4:2~", 92)
    for bar, cell, lie in ((49, 'C4 D4 F3', 1), (51, 'F#4 Ab4 B3', 2.4), (53, 'E4 F#4 A3', 2.4), (55, 'B3 C#4 E3', 2.6)):
        unpick(bar, cell, 98, lie)
    # 57-64: one of them, trying to finish
    put(vn, 56, 2, "A4:2~ A5:3~ G5:1~ F5:2~ F5:3~ E5:1~ D5:2~ E5:3~ D5:1.95", 84)
    c.perc('tune', [(at(62, 2.92), 'snip', 0.42, -0.15)], gain=0, send=0.5)
    put(cl, 57, 1, "A4:6~ Bb4:3~ B4:3~ C#5:3", 66)
    unpick(57, 'E4 F4 A3', 80)
    unpick(59, 'A3 Bb3 D3', 76)
    vc.note(at(61), 3, 'E3', 70)
    put(fl, 62, 3, "D6:0.5 G6:0.5 A6:0.12 E6:3.2", 80)  # and the note to go on from

    # the music box remembers that it used to be a machine: a stitch, then two, then all of them, then holes
    cells = {18: 'A5 F6 E6 . . .', 20: 'G5 E6 D6 . . .', 22: 'F5 D6 C6 . . .', 24: 'E5 C#6 E6 . . .', 26: 'A5 F6 E6 D6 A5 F5', 28: 'G5 D6 Bb5 F5 D6 C6', 30: 'Ab5 E6 D6 B5 E6 D6', 32: 'E5 C#6 B5 G5 E6 C#6',
             34: 'C6 A6 G6 A5 F6 E6', 36: 'G5 E6 D6 C6 G6 E6', 38: 'A5 F6 E6 D6 A6 F6', 40: 'E5 C6 B5 A5 E6 C6',
             41: 'F5 D6 C6 Bb5 F6 D6', 42: 'F5 D6 C6 Bb5 G6 F6', 43: 'C6 A6 G6 A5 F6 E6', 44: 'A5 F6 E6 C6 A6 G6', 45: 'G5 F6 D6 Bb5 G6 F6', 46: 'Bb5 G6 F6 G5 E6 D6', 47: 'G5 E6 D6 C#6 A6 G6', 48: 'C#6 A6 G6 E6 G6 A6',
             49: 'F5 D6 C6 Bb5 F6 D6', 50: 'G5 E6 D6 C#6 A6 G6', 51: 'Ab5 E6 D6 B5 E6 D6', 52: 'Ab5 F6 D6 B5 G6 F6', 53: 'A5 F#6 E6 C6 A6 F#6', 54: 'A5 F#6 E6 C6 A6 F6', 55: 'E5 C#6 B5 G5 E6 C#6', 56: 'C#6 A6 G6 G5 E6 C#6',
             57: 'A5 F6 E6 D6 A5 .', 58: 'A5 . E6 . F5 .', 59: 'G5 . . Bb5 . .', 60: '. E6 . . . .', 61: 'A5 . . . . .'}
    for b, s in cells.items():
        lv = np.interp(b, [18, 32, 41, 49, 56, 57, 61], [56, 62, 58, 68, 66, 60, 46])
        for k, p in enumerate(s.split()):
            if p != '.':
                mb.note(at(b) + k * 0.5, 0.48, p, lv + (6, -4, -8)[k % 3])

    bow(vn, [(1, 82), (7, 86), (8, 98), (9, 92), (17, 94), (24, 94), (28, 106), (32, 98), (35, 80), (40, 82), (41, 102), (44, 116), (48, 110), (49, 116), (50.9, 108), (51, 113), (52.9, 106), (53, 114), (54.9, 112), (55, 124), (56, 110), (57, 96), (60, 86), (62, 74), (64.9, 76)], bloom=11, cut=(at(62), at(62, 2.9), 82), room=12)
    bow(cl, [(1, 85), (11, 91), (17, 92), (24, 94), (25, 74), (32, 80), (33, 105), (39, 112), (41, 84), (48, 98), (49, 114), (52.9, 106), (55, 120), (56, 106), (57, 70), (61, 62), (62, 44), (64.9, 78)], bloom=10, room=10)
    bow(vc, [(1, 82), (5, 86), (9, 78), (15, 93), (16, 102), (17, 90), (24, 96), (32, 104), (33, 82), (48, 104), (49, 114), (55, 122), (56, 106), (57, 88), (60, 72), (61, 62), (64.9, 76)], bloom=8, room=11)
    fl.swell(at(62, 3) - 0.2, at(63), 78, 92).swell(at(63), at(64, 1.4), 92, 30)


def drive(c):
    """The ocean."""
    bs = c.track('drive', 'bslow', gain=-6, pan=0.12, send=0.14, delay=-0.16)
    ce = c.track('drive', 'cfast', gain=-4, pan=0.30, send=0.14, human=0.008, delay=-0.2)
    va = c.track('drive', 'vafast', gain=-2, pan=0.14, send=0.14, human=0.006, delay=-0.21)
    v2 = c.track('drive', 'v2fast', gain=-3.5, pan=-0.18, send=0.18, human=0.006, delay=-0.2)
    v1 = c.track('drive', 'vslow', gain=-8, pan=-0.40, send=0.4, width=1.2, delay=-0.2)
    hn = c.track('drive', 'horns', gain=-7, pan=-0.28, send=0.25, human=0.014, delay=-0.14)
    hp = c.track('drive', 'harp', gain=-9, pan=-0.55, send=0.18, human=0.006)
    ti = c.track('drive', 'timpani', gain=-5, pan=0.08, send=0.21, human=0.006)
    bd = c.track('drive', 'bigdrum', gain=-5, pan=0.0, send=0.27, human=0.004)
    P = []

    for t, d, p in ground():
        bs.note(t, d + 0.05, p, 80)

    # the Machine, going like a sea: every group is a Stitch (low, up a sixth, step down), two to the bar, and it parts round the tune.
    # Twice the needle stops for half a bar, before the tune comes back and before the window opens
    SEA = """F3 D4 C4 A3 F4 E4 / D4 A4 G4 A3 F4 E4 / G3 E4 D4 C4 A4 G4 / C4 A4 G4 A3 G4 F4 / F3 D4 C4 Bb3 G4 F4 / D4 Bb4 A4 F3 D4 C4 / E3 C#4 B3 A3 G4 F4 / C#4 A4 G4 A3 G4 F4
             F3 D4 C4 A3 F4 E4 / D4 A4 G4 F3 D4 C4 / F3 D4 C4 Bb3 G4 F4 / D4 Bb4 A4 Bb3 G4 F4 / G3 E4 D4 A3 E4 D4 / Ab3 E4 D4 B3 E4 D4 / E3 C#4 A3 A3 G4 F4 / C#4 A4 G4 . . .
             F3 D4 C4 C4 A4 G4 / C4 A4 G4 A3 F4 E4 / D3 B3 A3 B3 G4 F4 / D4 B4 A4 B3 G4 F4 / E3 C4 Bb3 G3 E4 D4 / E4 C5 Bb4 G3 E4 D4 / E3 C#4 A3 C#4 A4 G4 / C#4 A4 G4 G3 E4 C#4
             F3 D4 C4 A3 F4 E4 / D4 A4 G4 F3 D4 C4 / F3 D4 C4 Bb3 G4 F4 / Bb3 G4 F4 F3 D4 C4 / Ab3 E4 D4 B3 Ab4 F#4 / D4 B4 Ab4 Ab3 E4 D4 / E3 C#4 A3 C#4 A4 G4 / C#4 A4 G4 . . .
             A3 F4 E4 C4 A4 G4 / C4 A4 G4 A3 F4 E4 / G3 E4 D4 C4 A4 G4 / E4 C5 Bb4 G3 E4 D4 / F3 D4 C4 D4 A4 G4 / D4 A4 G4 A3 F4 E4 / A3 E4 D4 C4 A4 G4 / C4 A4 G4 A3 E4 D4
             F3 D4 C4 Bb3 G4 F4 / F4 D5 C5 Bb3 G4 F4 / F3 D4 C4 C4 A4 G4 / F4 D5 C5 C4 A4 G4 / F3 D4 C4 Bb3 G4 F4 / F4 D5 C5 G3 E4 D4 / E3 C#4 A3 C#4 A4 G4 / C#4 A4 G4 E4 C#5 A4
             F3 D4 C4 D4 Bb4 A4 / G3 E4 D4 C#4 A4 G4 / Ab3 E4 D4 D4 B4 A4 / B3 Ab4 F4 D4 B4 A4 / A3 F#4 E4 C4 A4 F#4 / A3 F#4 E4 C4 A4 G4 / A3 G4 F4 C#4 A4 G4 / G3 E4 C#4 C#4 A4 G4
             F3 D4 C4 A3 F4 E4 / D4 A4 G4 F3 D4 C4 / F3 D4 C4 Bb3 G4 F4 / D4 B4 A4 B3 Ab4 F#4 / E3 . . C#4 . . / A3 . . . . .""".replace('\n', ' / ').split(' / ')
    for b, cells in enumerate(SEA, 1):
        cells = cells.split()
        if 57 <= b <= 60:  # the tide goes out: now the hand is in everything, and every stitch runs backwards
            cells = cells[2::-1] + cells[:2:-1]
        for k, p in enumerate(cells):
            if p == '.':
                continue
            va.note(at(b) + k * 0.5, 0.46, p, 88 if k % 3 == 0 else 74)
            if 33 <= b <= 48 or b in (57, 58):
                v2.note(at(b) + k * 0.5, 0.46, n(p) + 12, 88 if k % 3 == 0 else 72)
            if 17 <= b <= 60:
                hp.note(at(b) + k * 0.5, 1.0, n(p) + (12 if b < 33 or b > 56 else 0), np.interp(b, [17, 33, 49, 56, 60], [48, 60, 80, 78, 46]) + (8 if k % 3 == 0 else -4))
    # the swell under it: celli rolling up from the ground and back
    for t, d, p in ground():
        p += 12 if p < 36 else 0
        q = int(d * 2)
        for k in range(q):
            pcs = tones(t + k / 2)
            lad = [p] + [x for x in range(p + 5, 67) if x % 12 in pcs]
            i = [0, 1, 2, 3, 2, 1][k % 6] if not 96 <= t < 168 else [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 2][k] if t < 144 and q == 12 else [0, 2, 3, 4, 5, 4, 3, 2][k % 8]
            if t < 183 and not 46.5 <= t + k / 2 < 48 and not 94.5 <= t + k / 2 < 96:
                ce.note(t + k / 2, 0.5, lad[min(i, len(lad) - 1)], 86 if k % 6 == 0 else 74)

    # high violins: silence, then a line that opens upward as the bass goes down, then the tune
    put(v1, 25, 1, "A5:12~ B5:6~ A5:6", 70)
    put(v1, 33, 1, "A5:6~ C6:6~ D6:6~ E6:6~ F6:12~ G6:6~ G6:3~ E6:3~", 80)
    put(v1, 49, 1, "F6:3~ E6:1~ G5:2~ E6:3~ D6:1~ F5:2~ D6:3~ C6:1~ E5:2~ C#6:4~ A5:2~", 94)
    put(v2, 49, 1, "F5:3~ E5:1~ G4:2~ E5:3~ D5:1~ F4:2~ D5:3~ C5:1~ E4:2~ C#5:5", 100)  # the seconds stop sewing and sing
    put(v1, 57, 1, "A5:6~ Bb5:3~ B5:3~ C#6:3", 60)  # once more, very high up, to one semitone from home
    # horns: A B C C# and again no D; then a hymn; then the only thing in the piece that goes up when the floor goes down
    put(hn, 17, 1, "A3:6~ B3:6~ C4:6~ C#4:6", 74)
    put(hn, 25, 1, "D4:6~ Bb3:6~ B3:6~ C#4:5", 78)
    for t, d, ps in [(33, 6, 'A3 C4'), (35, 6, 'G3 C4'), (37, 6, 'A3 D4'), (39, 6, 'A3 C4'), (41, 6, 'Bb3 D4'), (43, 6, 'A3 C4'), (45, 4, 'Bb3 F4'), (46.334, 2, 'Bb3 E4'), (47, 6, 'C#4 G4')]:
        hn.chord(at(t), d - 0.1, ps.split(), 82)
    for t, d, ps in [(49, 3, 'Bb3 D4'), (50, 3, 'C#4 E4'), (51, 3, 'B3 E4'), (52, 3, 'B3 F4'), (53, 3, 'C4 F#4'), (54, 3, 'C4 A4'), (55, 3, 'C#4 A4'), (56, 3, 'C#4 G4')]:
        hn.chord(at(t), d + 0.05, ps.split(), 92)
    put(hn, 57, 1, "A3:6 G3:3~ E3:3~ E3:5", 60)

    # drums
    for t, d, p in ground():
        b = t / 3 + 1
        while p < 40:
            p += 12
        if b < 47:
            for a, v in ((0, 0), (0.5, -16), (3, -6), (3.5, -20)):
                if a < d and (a < 3 or b >= 17):
                    ti.note(t + a, 1.2, p, np.interp(b, [1, 16, 32, 46], [56, 64, 72, 86]) + v)
        elif 49 <= b < 57:  # it hangs on, it goes
            ti.note(t, 1.5, p, 108)
            for k in range(2, int(d * 2)):
                ti.note(t + k / 2, 0.5, p, 54 + 6 * min(k, 7))
        elif 57 <= b < 62:
            ti.note(t, 2.0, p, 62 - (b - 57) * 5)
    for k in range(36):  # 47-48: it comes up from a long way down
        ti.note(at(47) + k / 6, 0.12, 'A2', 34 + 1.9 * k + (4 if k % 2 == 0 else 0))
    for b, v in ((9, 50), (17, 60), (25, 66), (33, 84), (41, 90), (45, 80), (49, 112), (51, 100), (53, 100), (55, 104), (57, 60)):
        bd.note(at(b), 2, 'C3', v)
    for bar, seq in ((33, 'F3 A3 C4 F4 A4 C5 F5'), (41, 'Bb3 D4 F4 Bb4 D5 F5 Bb5'), (49, 'F3 Bb3 D4 F4 A4 D5 F5 A5')):
        q = seq.split()
        for k, p in enumerate(q):
            hp.note(at(bar) - (len(q) - k) * 0.14, 2, p, 60 + 5 * k)
    for b in range(1, 63):
        lv = np.interp(b, [1, 16, 17, 32, 33, 48, 49, 56, 57, 62], [0.35, 0.45, 0.5, 0.6, 0.55, 0.85, 1.0, 1.0, 0.65, 0.2])
        P += [(t, a, v * lv, p) for t, a, v, p in grid({'mach': 'x-o...' if b in (16, 32) else 'x-ox-o' if b < 61 else 'o..-..'}, at(b), 1, 3, {'mach': (-0.25, 0.9)})]
        if 33 <= b <= 58 and b % 2 == 0:
            P += [(at(b, 2.6), 'swish', 0.15 * lv, -0.5), (at(b, 3.2), 'swish', 0.19 * lv, 0.4)]
    c.perc('drive', P, gain=5.5, send=0.1)

    SEALEVEL = [(1, 56), (2.5, 77), (8, 83), (9, 79), (16, 88), (17, 81), (24, 90), (25, 82), (32, 94), (33, 84), (40, 92), (44, 102), (47, 102), (48.9, 116), (49, 118), (56, 114), (57, 95), (60, 82), (61, 72), (62, 50), (62.9, 30), (64.9, 44)]
    lift = lambda k: [(b, v + k) for b, v in SEALEVEL]
    bow(bs, lift(2), acc=4, bloom=4, fade=2, tide=(7, 12, 0))
    bow(ce, lift(0), acc=3, bloom=0, fade=0, weight=0.5, tide=(8, 6, -0.6))
    bow(va, lift(2), acc=3, bloom=0, fade=0, weight=0.5, tide=(6, 6, -0.3))
    bow(v2, [(b, v - 4 if b < 48.5 or b >= 57 else 106 if b < 50 else 110) for b, v in SEALEVEL], acc=3, bloom=2, fade=2, weight=0.5, tide=(5, 6, -0.3), room=4)
    bow(v1, [(1, 40), (25, 48), (32, 64), (33, 60), (41, 84), (48, 110), (49, 117), (52.9, 111), (55, 126), (56.9, 100), (57, 62), (60, 50), (61, 34), (64.9, 40)], acc=2, bloom=9, fade=7, room=10)
    bow(hn, [(1, 50), (17, 60), (24, 78), (25, 66), (32, 82), (33, 70), (40, 78), (44, 92), (48.9, 108), (49, 104), (52.9, 110), (55, 122), (56, 110), (57, 64), (62, 40), (64.9, 50)], acc=6, bloom=8, fade=7, room=12)


def tidy(c):
    """A key cannot be struck while it is still down: end every note just before the same pitch is played again (round the loop too)."""
    for tr in [tr for ts in c.stems.values() for tr in ts]:
        keys = {}
        for t, d, p, v in sorted(tr.notes, key=lambda q: (q[0], -q[1])):
            ks = keys.setdefault(p, [])
            if ks and t - ks[-1][0] < 0.06:  # the same note twice
                continue
            ks.append([t, d, v])
        tr.notes = []
        for p, ks in keys.items():
            for a, b in zip(ks, ks[1:] + [[ks[0][0] + c.beats]]):
                tr.notes.append((a[0], min(a[1], max(0.06, b[0] - a[0] - 0.05)), p, a[2]))
        tr.notes.sort()


def build():
    c = Cue('final', BPM, BARS * 3, space='hall', seed=9)
    assert len(PLAN) == BARS
    base(c)
    tune(c)
    drive(c)
    tidy(c)
    return c


if __name__ == '__main__':
    c = build()
    r = c.render(workers=2)
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), spectrum(y))
    print('all', round(lufs(c.crop(sum(r.values()))), 1), round(c.seconds, 1), 's')
