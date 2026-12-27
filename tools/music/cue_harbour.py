"""The Harbour (fight music). The sea is denim, the band has been paid in drink.

A barcarolle that breaks into a chase. 6/8, G minor, two beats to the bar. Stems: base, tune, drive.

THE TUNE. A cousin of the Stitch: the same low note, the same leap of a sixth, the same step down (D Bb A). But the
low D is the quay and never moves, and each wave leaps higher than the last: a sixth, a seventh, an octave, a ninth.
The third wave trips and comes in early; the fourth hangs on too long and the whole band has to stagger down in crotchets.
Then the big wave breaks and rolls down eight bars in tenths with the bass, which walks an octave of stairs. Bars 1-4 stand
on the lament (G F Eb D). "You'll catch your death" (cue_smother) is this tune the other way round: there the leaps close.
It has words, if anybody is asked for them:
    Oh, the sea is made of denim, and the moon is on a thread,
    And we all put out at nine, and we all woke up in bed.
    The wind was in the pockets and the tide was at the hem;
    Haul her, haul her, roll her, roll her, do it again.

FORM, 64 bars
  1-16   the tune. Bandoneon, then the fiddle takes the big wave.
 17-32   the chase: a canon, fiddle pursued by bandoneon. The gap closes: six quavers, three, two, one, caught.
 33-42   fog. Ten bars, the one phrase that is not in fours. Ship's bell; the tuba, alone, tenderly, sings Nell's Lullaby
         as far as the dominant. In the place where its ending should be, a small bird.
 43-58   the tune again as a round (it was one all along), then everybody.
 59-64   the last line goes round once more, dozes off, and is woken by the bell."""
import re
from lib import *
from themes import *
from perc import grid

BPM = 156  # quarter notes; a 6/8 bar is 3 quarters
BARS = 64

V = {  # bass on quavers 1 3 4 6      pah                     harp, low to high             pad              the Stitch on this chord
    'Gm':    ('G2 D3 G2 D3',   ['Bb3', 'D4', 'G4'],   ['G3', 'D4', 'G4', 'Bb4'],    ['G3', 'D4'],          ['D4', 'Bb4', 'A4']),
    'F':     ('F2 C3 F2 C3',   ['A3', 'C4', 'F4'],    ['F3', 'C4', 'F4', 'A4'],     ['C4', 'F4'],          ['C4', 'A4', 'G4']),
    'Eb6':   ('Eb2 Bb2 Eb2 C3', ['G3', 'C4', 'Eb4'],  ['Eb3', 'Bb3', 'C4', 'G4'],   ['C4', 'Eb4'],         ['Bb3', 'G4', 'F4']),
    'D7':    ('D2 A2 D2 F#2',  ['A3', 'C4', 'F#4'],   ['D3', 'A3', 'C4', 'F#4'],    ['C4', 'F#4'],         ['A3', 'F#4', 'A4']),
    'C7/E':  ('E2 C3 E2 G2',   ['Bb3', 'C4', 'G4'],   ['E3', 'Bb3', 'C4', 'G4'],    ['Bb3', 'G4'],         ['E4', 'C5', 'Bb4']),
    'Cm/Eb': ('Eb2 C3 Eb2 G2', ['G3', 'C4', 'Eb4'],   ['Eb3', 'C4', 'Eb4', 'G4'],   ['C4', 'G4'],          ['Eb4', 'C5', 'Bb4']),
    'Eb':    ('Eb3 Bb2 Eb3 Bb2', ['Bb3', 'Eb4', 'G4'], ['G3', 'Bb3', 'Eb4', 'G4'],  ['Bb3', 'G4'],         ['G4', 'Eb5', 'D5']),
    'Bb/D':  ('D3 Bb2 D3 F2',  ['Bb3', 'D4', 'F4'],   ['F3', 'Bb3', 'D4', 'F4'],    ['Bb3', 'F4'],         ['F4', 'D5', 'C5']),
    'Cm':    ('C3 G2 C3 G2',   ['G3', 'C4', 'Eb4'],   ['G3', 'C4', 'Eb4', 'G4'],    ['C4', 'Eb4'],         ['Eb4', 'C5', 'Bb4']),
    'Bb':    ('Bb2 F2 Bb2 F2', ['F3', 'Bb3', 'D4'],   ['F3', 'Bb3', 'D4', 'F4'],    ['Bb3', 'D4'],         ['D4', 'Bb4', 'A4']),
    'Ab':    ('Ab2 Eb2 Ab2 Eb2', ['Ab3', 'C4', 'Eb4'], ['Eb3', 'Ab3', 'C4', 'Eb4'], ['C4', 'Eb4'],         ['Eb4', 'C5', 'Bb4']),
    'D7/F#': ('F#2 A2 F#2 D2', ['A3', 'C4', 'D4'],    ['D3', 'A3', 'C4', 'D4'],     ['A3', 'C4'],          ['A3', 'F#4', 'E4']),
    'F7':    ('F2 C3 F2 A2',   ['A3', 'C4', 'Eb4'],   ['F3', 'A3', 'C4', 'Eb4'],    ['A3', 'Eb4'],         ['C4', 'A4', 'G4']),
    'Am7b5': ('A2 Eb3 A2 C3',  ['G3', 'C4', 'Eb4'],   ['A3', 'C4', 'Eb4', 'G4'],    ['G3', 'C4'],          ['Eb4', 'C5', 'Bb4']),
    'G7':    ('G2 D3 G2 B2',   ['F3', 'B3', 'D4'],    ['G3', 'B3', 'D4', 'F4'],     ['F3', 'B3'],          ['D4', 'B4', 'A4']),
    'Gb':    ('Gb2 Db3 Gb2 Db3', ['Bb3', 'Db4', 'Gb4'], ['Gb3', 'Bb3', 'Db4', 'Gb4'], ['Bb3', 'Gb4'],      ['Db4', 'Bb4', 'Ab4']),
    'A7':    ('A2 E3 A2 C#3',  ['G3', 'C#4', 'E4'],   ['A3', 'C#4', 'E4', 'G4'],    ['C#4', 'G4'],         ['E4', 'C#5', 'B4']),
    'D':     ('D2 A2 D2 A2',   ['A3', 'D4', 'F#4'],   ['D3', 'A3', 'D4', 'F#4'],    ['D4', 'F#4'],         ['A3', 'F#4', 'E4']),
    'D7sus': ('D2 A2 D2 A2',   ['A3', 'C4', 'G4'],    ['D3', 'A3', 'C4', 'D4'],     ['A3', 'C4'],          ['A3', 'D4', 'C4']),
}
WAVES = ['Gm', 'F', 'Eb6', 'D7', 'Gm', 'C7/E', 'Cm/Eb', 'D7']         # the lament, twice, the second time by chromatic stairs
STAIRS = ['Eb', 'Bb/D', 'Cm', 'Bb', 'Ab', 'Gm', 'D7/F#', 'Gm']        # an octave down, one step a bar
SAGGING = ['Eb', 'Bb/D', 'Cm', 'Bb', 'Ab', 'Gb', 'D7/F#', 'Gm']       # and the last time, one of the steps has gone soft
CHASE = ['Cm', 'F7', 'Bb', 'Eb', 'Am7b5', 'D7', 'Gm', 'G7', 'Cm', 'Cm', 'Eb', 'Eb', 'Gb', 'Gb', 'A7', 'D']
FOG = ['Gm', 'Gm', 'Gm', 'F', 'F', 'Eb6', 'Eb6', 'D7', 'D7sus', 'D7sus']
DOZE = ['Ab', 'Gm', 'D7/F#', 'Eb6', 'D7sus', 'D7']
CH = WAVES + STAIRS + CHASE + FOG + WAVES + SAGGING + DOZE
GUIDE = {17: ['C4', 'Eb4'], 18: ['A3', 'Eb4'], 19: ['Bb3', 'D4'], 20: ['G3', 'Bb3'], 21: ['G3', 'C4'], 22: ['F#3', 'C4'], 23: ['G3', 'Bb3'], 24: ['F3', 'B3']}  # what the pad holds in the chase
STAGGER = (8, 15, 50, 57, 61)                                         # bars where everybody misses the same step: three crotchets
assert len(CH) == BARS

KEY = 'Gm'
METER = 3
UPBEAT = 0.5  # seconds before bar 1 where the first room comes in: on the two low Ds, the quay
DOORS = [1, 17, 43]  # bars where a new room may come in (see render_all.doors). Not the fog: that is somewhere you drift into
CHORD_MAP = [[i * 3, sorted({n(p) % 12 for p in V[q][1] + V[q][0].split()[:1]}), n(V[q][0].split()[0]) % 12] for i, q in enumerate(CH)]

# ------------------------------------------------------------------------------------------------ playing, as opposed to notes
# The solo samples ignore velocity: they only listen to breath. So phrasing has to be drawn on the breath controller,
# note by note. Same law as everything else: velocity 80 is the calibrated level.
REG = {  # weak and strong registers, evened out: (low, high, dB for short notes, dB for long ones)
    'bandoneon': [(48, 53, 0.5, 0.5), (54, 59, -2.5, -3), (61, 69, 2.5, 2.5), (77, 91, -1, -1.5)],
    'fiddle': [(60, 62, 1, 0), (72, 74, 2.5, 0), (81, 83, -1.5, -1), (87, 89, 2, 0)],
    'clarinet': [(50, 59, 1, 1), (71, 72, -1, -1.5)],
    'cello': [(39, 40, 2.5, 2.5), (61, 64, -2, -2), (70, 72, 2.5, 2.5)],
    'tuba': [(31, 34, 2.5, 2), (45, 49, -3, -3), (50, 54, -2, -2), (55, 58, -4, -4)],
}
TOK = re.compile(r'([A-G][#b]*\d|r)(?::(\d+(?:\.\d+)?))?([!.~/\\^*]*)$')


def even(inst, p, sec):
    for lo, hi, short, long in REG.get(inst, []):
        if lo <= p <= hi:
            return 10 ** ((short + (long - short) * np.clip((sec - 0.2) / 0.5, 0, 1)) / 34)
    return 1.0


def bend(tr, t, cents):
    v = int(np.clip(8192 + cents * 81.92, 0, 16383))
    tr.cc += [(t, 101, 0), (t, 100, 1), (t, 38, v & 127), (t, 6, v >> 7)]


def bow(tr, t, skip):
    """Strings take up to 200 ms to speak. Start some samples into the recording and they bite. (Measured safe on fiddle and string sections only.)"""
    for gen, val in ((0, skip), (34, -3000 if skip else 0)):
        v = 8192 + val
        tr.cc += [(t, 99, 120), (t, 98, gen), (t, 38, v & 127), (t, 6, v >> 7)]


def sing(tr, t, seq, dyn=80, legato=0.97, vib=30, lean=0.0, unit=0.5):
    """A line, phrased. seq is in quavers: 'Bb4:3 A4 G4.' ; ! accent, . short, ~ joined, / slide up into it, \\ droop off the end,
    ^ wide vibrato, * under the breath. dyn: a velocity, or a hairpin [(quaver, velocity), ...]. lean: long notes arrive this many beats
    late and the short ones after them catch up, while the band underneath stays strict. Which is how drunk people sing."""
    spb = 60 / BPM
    hx, hy = zip(*(dyn if isinstance(dyn, list) else [(0, dyn)]))
    toks = [TOK.match(q).groups() for q in seq.split()]
    at, lag = 0.0, 0.0
    for i, (name, d, fl) in enumerate(toks):
        d = float(d or 1)
        if name != 'r':
            p, last = n(name), i + 1 >= len(toks) or toks[i + 1][0] == 'r'
            lag = lean if d >= 3 else lag * 0.55
            s = t + at * unit + lag
            L = d * unit * (0.42 if '.' in fl else 1.05 if '~' in fl else legato)
            sec = L * spb
            pulse = (t + at * unit) % 3
            v = np.interp(at, hx, hy) * (1.04 if pulse < 0.01 else 1.0 if abs(pulse - 1.5) < 0.01 else 0.96) * even(tr.inst, p, sec) * (0.72 if '*' in fl else 1)
            tr.note(s, L, p, int(np.clip(v, 1, 127)))
            k = max(2, int(L / 0.05))
            for j in range(k + 1):
                x = j / k
                e = 0.86 + 0.18 * np.sin(np.pi * min(1, x * 1.25) / 2) - 0.16 * max(0, x - 0.62) / 0.38 if sec > 0.5 else 1.02 - 0.1 * x if sec < 0.25 else 0.95 + 0.09 * np.sin(np.pi * x) - 0.05 * x
                if '!' in fl:
                    e += 0.2 * np.exp(-x * sec / 0.09)
                if last and sec > 0.25:
                    e *= 1 - 0.42 * max(0, x - 0.68) / 0.32
                tr.cc.append((s - 0.02 + x * L, 11, int(np.clip(1.2 * v * e, 1, 127))))
                if sec > 0.42:
                    tr.cc.append((s + x * L, 1, int(vib * (2.3 if '^' in fl else 1) * np.clip((x - 0.22) / 0.4, 0, 1))))
            if sec > 0.42:
                tr.cc.append((s + L, 1, 0))
            if '/' in fl:
                for j in range(9):
                    bend(tr, s - 0.02 + j * 0.028, -95 * (1 - j / 8) ** 1.6)
            if '\\' in fl:
                w = min(0.45, L * 0.4)
                for j in range(9):
                    bend(tr, s + L - w + j * w / 8, -100 * (j / 8) ** 1.5)
                bend(tr, s + L + 0.35, 0)
        at += d
    return t + at * unit


def puff(tr, t, L, pitches, vel, fall=0.75):
    """A squeezebox chord: one push of the bellows."""
    for p in pitches:
        tr.note(t, L, p, vel)
    for j in range(5):
        tr.cc.append((t - 0.02 + L * j / 4, 11, int(np.clip(1.2 * vel * (1 - (1 - fall) * j / 4), 1, 127))))


# ------------------------------------------------------------------------------------------------ the tune (in quavers)
WAVE = "Bb4:3/ A4 G4 F#4 G4:2 F4\\ r D4 D4 " \
       "C5:3/ Bb4 A4 G4 A4:3 D4 D4 D5~ " \
       "D5:2 C5 Bb4:2 A4 Bb4:3\\ r D4 D4 " \
       "Eb5:4^/ D5:2 C5:2! Bb4:2! A4! "                      # and then D5, the pickup to the big one
TWIRL = "Bb4:2/ C5:0.5 Bb4:0.5 A4 G4 F#4 G4:2 F4\\ r D4 D4 " \
        "C5:2/ D5:0.5 C5:0.5 Bb4 A4 G4 A4:2 Bb4:0.5 A4:0.5 D4 D4 D5~ " \
        "D5:2 C5 Bb4:2 A4 Bb4:2 C5:0.5 Bb4:0.5 r D4 D4 " \
        "Eb5:4^/ D5:2 C5:2! Bb4:2! A4! "                     # the same, once the fiddler has loosened up
BREAK = "G5:3/ F5 Eb5 D5 F5:3 Eb5 D5 C5 Eb5:3 D5 C5 Bb4 D5:4^\\ r:2 " \
        "C5:2 Ab4 C5:2 Ab4 Bb4:2 G4 Bb4:2 G4 A4:2! F#4:2! D4:2! G4:4\\ "
BREAK2 = BREAK.replace('Bb4:2 G4', 'Bb4:2 F#4')               # the last time round it goes flat: G flat, which is F sharp, which gets us home


def b(bar, q=0):
    """Beat of a bar (from 1), plus quavers."""
    return (bar - 1) * 3 + q * 0.5


# How loud the band behind the tune is, bar by bar: it leans into the big wave, hushes for the start of the chase, holds its breath in the fog.
PLAN = [(1, 0.92), (6, 1.0), (9, 1.08), (13, 0.98), (17, 0.84), (24, 0.94), (32, 1.16), (33, 0.88), (42.9, 0.86), (43, 0.92), (50, 1.04), (51, 1.12), (58, 1.0), (59, 0.9), (64, 0.84), (65, 0.92)]


def plan(t):
    return float(np.interp(t / 3 + 1, [x for x, _ in PLAN], [y for _, y in PLAN]))


def build():
    c = Cue('harbour', BPM, BARS * 3, space='chamber', seed=5)
    end = BARS * 3
    # ============================================================================================ tune
    bn = c.track('tune', 'bandoneon', gain=0.3, pan=0.24, send=0.22, human=0.010)
    fd = c.track('tune', 'fiddle', gain=0.8, pan=-0.26, send=0.28, human=0.010)
    cl = c.track('tune', 'clarinet', gain=-3.5, pan=-0.05, send=0.3, human=0.010)
    hn = c.track('tune', 'horns', gain=-6, pan=0.4, send=0.4)
    tin = c.track('tune', 'whistle', gain=-9.5, pan=0.12, send=0.35, human=0.010)  # a tin whistle. The flute is spoken for: all through the score it is only ever the bird
    tm = c.track('tune', 'mandolin', gain=-8, pan=-0.45, send=0.2, human=0.004)
    bird = c.track('tune', 'flute', gain=-7, pan=0.55, send=0.9)
    bow(fd, 0, 2500)

    # 1-16: bandoneon, then the fiddle takes the wave
    sing(bn, end - 1, "D4! D4", 84)
    sing(bn, b(1), WAVE + "r", [(0, 92), (12, 92), (24, 97), (36, 105), (48, 94)], lean=0.07)
    sing(fd, b(8, 5), "D5/ " + BREAK, [(0, 82), (1, 105), (14, 100), (25, 92), (36, 97), (48, 88)], lean=0.06)
    sing(bn, b(9), "Eb4:2 G4 Bb4:3 D4:2 F4 Bb4:3 C4:2 Eb4 G4:3 Bb3:2 D4 F4 G4 A4 Ab4:2 Eb4 Ab4:2 Eb4 G4:2 D4 G4:2 D4 F#4:2 D4:2 C4:2 Bb3:4", [(0, 54), (20, 60), (30, 52), (48, 46)])
    for bar, q, lo, hi in ((2, 3, 'A4', 'F5'), (6, 3, 'G4', 'E5'), (12, 4.7, 'F5', 'D6')):  # hic
        sing(cl, b(bar, q), f"{lo}:0.3 {hi}:0.8!", 92, legato=0.8)

    # 17-32: the chase
    bow(fd, b(17) - 0.1, 6000)
    sing(fd, b(17), "G4! Eb5! D5 C5 D5 Eb5 Eb5:3 D5 C5 A4 F4! D5! C5 Bb4 C5 D5 D5:3 C5 Bb4 G4 "
                    "Eb4! C5! Bb4 A4 Bb4 C5 C5:3 Bb4 A4 F#4 D4! Bb4! A4 G4 A4 Bb4 B4:2 C5 D5:2 F5 "
                    "G4! Eb5! D5 C5 G5 F5 Eb5 D5 C5 Bb4 C5 D5 Bb4! G5! F5 Eb5 Bb5 Ab5 G5 F5 Eb5 Db5 Eb5 F5 "
                    "Db5! Bb5! Ab5 Gb5 Db6 B5 Bb5 Ab5 Gb5 F5 Gb5 Ab5 E5! C#6! B5 A5 E6 D6 D6!.",
         [(0, 92), (36, 84), (48, 88), (72, 98), (84, 102), (90, 108)], legato=0.88)
    sing(bn, b(18), "C4! A4! G4 F4 G4 A4 A4:3 G4 F4 D4 Bb3! G4! F4 Eb4 F4 G4 G4:3 F4 Eb4 C4 "
                    "A3! F#4! E4 D4 E4 F#4 F#4 G4:2 D4 Bb3 D4 D4! B4! A4 G4 A4 B4 "
                    "C5:3 G3! Eb4! D4 C4 G4 F4 Eb4 D4 C4 Bb3 C4 D4 Bb3! G4! F4 Eb4 Bb4 Ab4 G4 F4 Eb4 "
                    "Eb4 F4 Db4! Bb4! Ab4 Gb4 Db5 B4 Bb4 Ab4 Gb4 F4 A4 E4! C#5! B4 A4 E5 D5!.",
         [(0, 69), (36, 66), (42, 70), (66, 80), (78, 88), (84, 100)], legato=0.88)
    sing(hn, b(25), "Eb4:12 G4:12 Bb4:12 C#5:6 D5!.", [(0, 48), (24, 66), (36, 86), (42, 102)], legato=1.0, vib=14)

    # 33-42: fog. One held note, which is the horizon. The tuba is in the base. Somebody still has the hiccups.
    bow(fd, b(33), 0)
    sing(fd, b(33, 2), "D5:22 D5:24", [(0, 46), (12, 58), (24, 50), (36, 60), (46, 40)], legato=1.02, vib=16)
    sing(cl, b(37, 3), "F4:0.3 D5:0.8!", 88, legato=0.8)
    sing(cl, b(39, 4), "C4:0.3 A4:0.8!", 70, legato=0.8)
    bird.line(b(41, 4), LINNET, 80)

    # 43-58: a round, then everybody
    bow(fd, b(42), 2500)
    sing(fd, b(42, 4), "D4 D4 " + TWIRL + "D5/ " + BREAK2, [(0, 100), (24, 102), (38, 106), (50, 102), (51, 108), (74, 100), (86, 104), (98, 94)], lean=0.05)
    sing(bn, b(43, 4), "D3 D3 Bb3:3/ A3 G3 F3 G3:3 r D3 D3 C4:3 Bb3 A3 G3 A3:2 G3 D3 D3 D4~ D4:2 C4 Bb3:2 A3 Bb3:3 r D3 D3 Eb4:4 D4:2",
         [(0, 72), (24, 75), (40, 82)], lean=0.05)
    sing(bn, b(51), "G4:3 F4 Eb4 D4 F4:3 Eb4 D4 C4 Eb4:3 D4 C4 Bb3 D4:3 F4 G4 A4 "
                    "C5:2 Ab4 C5:2 Ab4 Bb4:2 F#4 Bb4:2 F#4 A4:2! F#4:2! D4:2! G4:4", [(0, 100), (24, 90), (36, 98), (48, 86)], lean=0.05)
    sing(tin, b(51), transpose_q(BREAK2, 12), [(0, 84), (24, 74), (36, 80), (48, 66)], lean=0.05)
    for s, L, p in notes_of(BREAK2, b(51)):
        k = int(round(L * 6))
        for j in range(k):
            tm.note(s + j / 6, 0.15, p, 92 - 26 * min(1, j / 3) + 14 * j / k)
    sing(cl, b(51), "Bb4:3 Bb4 G4 Bb4 Bb4:3 G4 F4 A4 G4:3 G4 Eb4 G4 F4 Bb4 D5 F5 D5 F5 "
                    "Eb5:3 Eb5:3 Db5:3 Db5:3 C5:2 A4:2 F#4:2 G4:4", [(0, 70), (24, 66), (48, 58)])
    sing(hn, b(51), "G3:3 Bb3:3 D4:3 Bb3:3 C4:3 G4:3 F4:3 Eb4 D4 C4 Eb4:3 C4:3 Db4:3 Bb3:3 C4:2 A3:2 F#3:2 G3:4", [(0, 74), (18, 86), (36, 70), (48, 58)], legato=1.0, vib=14)

    # 59-64: once more, quietly, and then he is asleep
    sing(cl, b(59), "C5:2 Ab4 C5:2 Ab4 Bb4:2 G4 Bb4:2 G4 A4:2 F#4:2 D4:2", [(0, 104), (12, 94), (18, 76)], lean=0.08)
    sing(bn, b(62), "G4:7\\", [(0, 66), (7, 46)], vib=44)

    # ============================================================================================ base
    bp = c.track('base', 'bpizz', gain=-2.6, pan=0.1, send=0.18)
    tu = c.track('base', 'tuba', gain=-1.0, pan=0.24, send=0.3, human=0.010)
    hp = c.track('base', 'harp', gain=-7.0, pan=-0.5, send=0.35)
    ac = c.track('base', 'accordion', gain=-6.8, pan=0.4, send=0.22)
    vc = c.track('base', 'cello', gain=-4.0, pan=0.3, send=0.35, human=0.014)
    pz = c.track('base', 'vapizz', gain=-7.0, pan=-0.3, send=0.25)
    pad = c.track('base', 'vaslow', gain=-14.5, pan=0.05, send=0.5, width=1.2)
    be = c.track('base', 'tubular', gain=-8, pan=0.6, send=0.7)
    for i, q in enumerate(CH):
        bar, t = i + 1, i * 3
        g, mid, fan, held, _ = V[q]
        g = g.split()
        stag = bar in STAGGER
        # ---- the ground
        if stag:
            for k, p in enumerate(['D2', 'D3', 'D2'] if q == 'D7' else ['F#2', 'D2', 'F#2']):
                bp.note(t + k, 0.8, p, 92 if bar < 60 else 66)
        elif bar <= 16 or 43 <= bar <= 58:
            for p, e, L, v in zip(g, (0, 1.0, 1.5, 2.5), (0.95, 0.4, 0.9, 0.42), (92, 58, 76, 62)):
                bp.note(t + e, L, p, v)
        elif bar <= 24:
            bp.note(t, 1.2, g[0], 90)
            bp.note(t + 1.5, 0.9, g[1], 76)
            if bar % 2 == 0:
                bp.note(t + 2.5, 0.42, g[3], 66)
        elif bar <= 31:
            for k in range(6):
                bp.note(t + k * 0.5, 0.42, g[0] if k % 3 < 2 else g[1], 58 + (bar - 25) * 3 + (14 if k % 3 == 0 else 0))
        elif bar == 32:
            bp.note(t, 0.8, 'D2', 104)
        elif bar <= 42:
            bp.note(t, 1.9, g[0], 72)
            if bar in (34, 41):  # (not in 37: the tuba is standing on the next note down)
                bp.note(t + 2.0, 0.9, g[1], 50)
        else:
            bp.note(t, 1.4, g[0], 78 - (bar - 58) * 4)
            bp.note(t + 1.5, 0.9, g[1], 60 - (bar - 58) * 4)
        # ---- water
        if bar <= 8 or 51 <= bar <= 58:
            for k, j in enumerate((0, 1, 2, 3, 2, 1)):
                hp.note(t + k * 0.5, min(1.0, 3 - k * 0.5), fan[j], 76 if k == 0 else 62 if k == 3 else 54)
        elif bar == 43:  # and the harp has the tune by heart, though it would not say so in front of a fiddle
            for s, L, p in notes_of(WAVE, t):
                hp.note(s, min(1.5, L + 0.4), p, 98 if L >= 1.5 else 90 if L == 1 else 80)
        elif 33 <= bar <= 42 or bar >= 59:
            for k in range(4):  # four in the time of six: the water keeps its own time
                hp.note(t + k * 0.75, min(1.6, 3 - k * 0.75), fan[k], 60 - k * 3 - (6 if bar >= 59 else 0))
        # ---- pah (in the stagger bars a proper cadence: six-four, five-three)
        pahs = [(1.0, ['Bb3', 'D4', 'G4'] if q == 'D7' else mid), (2.0, mid)] if stag else [(1.0, mid), (2.5, mid)]
        if 5 <= bar <= 16 or 43 <= bar <= 58:
            for k, (e, ch) in enumerate(pahs):
                puff(ac, t + e, 0.34, ch, (62 if bar <= 8 else 80) - (0 if stag else 8 * k))
        if 17 <= bar <= 31:
            for e, v in ((0.5, 70), (1.0, 60), (2.0, 74), (2.5, 62)):
                pz.chord(t + e, 0.3, mid[1:] if e in (0.5, 2.0) else mid[:2], v + ((bar - 24) * 2 if 24 < bar < 32 else 0))
        if bar != 32:
            for p in GUIDE.get(bar) or (['Eb4', 'G4'] if bar == 39 else ['D4'] if stag and q == 'D7' else mid if 25 <= bar <= 31 else held):
                pad.note(t, 3.02, p, 58)
    pad.breathe(0, b(17), 12, 58, 88)
    pad.breathe(b(17), b(25), 6, 84, 112)     # each pair of bars one voice holds and the other gives way
    pad.swell(b(25), b(32), 64, 118)
    pad.swell(b(32), b(33), 20, 60)
    pad.breathe(b(33), end, 6, 60, 100)
    # the cello answers when the tune holds its breath
    CL1 = "G3:2 A3 Bb3:3 A3:3 C4 Bb3 A3 G3:3 C4:3 F#3:3 C4 Bb3 A3 Bb3:3 D4:3 E4:3 D4 C4 Bb3 Eb4:3 C4:3 A3:2 G3:2 F#3:2 "
    CL2 = "G3:3 Bb3:3 D4:3 Bb3:3 C4:3 G4:3 F4:3 Eb4 D4 C4 Eb4:3 C4:3 D4:3 Bb3:3 C4:2 A3:2 F#3:2 G3:5"
    sing(vc, b(1), CL1 + CL2, [(0, 74), (30, 84), (48, 78), (66, 88), (95, 66)], legato=1.0, vib=40)
    sing(vc, b(51), CL2.replace('D4:3 Bb3:3 C4:2', 'Db4:3 Bb3:3 C4:2'), [(0, 80), (18, 90), (47, 70)], legato=1.0, vib=40)
    # the chase, as it looks from a window: its own subject at a quarter of the speed (G | Eb D C, F | D C Bb ...), so that it is a canon by augmentation too.
    # When nobody is being chased this is all there is of it, and it turns out to have been a slow tune
    sing(vc, b(17), "G3:3 Eb4:5 D4 C4:3 F3:3 D4:5 C4 Bb3:3 Eb3:3 C4:5 Bb3 A3:3 D3:3 Bb3:3 B3:4 D4:2 "
                    "G3:3 Eb4:6 D4 C4:2 Bb3:3 G4:6 F4 Eb4:2 Db4:3 Bb4:6 Ab4 Gb4:2 E4:3 C#5:3 D5!.", [(0, 74), (24, 78), (36, 70), (48, 74), (72, 88), (90, 100)], legato=1.0, vib=40)
    # the tuba walks down the stairs, and in the fog it sings
    stairs = "Eb3:5 Eb3 D3:5 D3 C3:5 C3 Bb2:3 r Bb2 Bb2 Ab2:3 Ab2:3 G2:3 G2:3 F#2:2 D2:2 F#2:2 G2:3 r:3"
    sing(tu, b(9), stairs, [(0, 68), (24, 62), (48, 66)], legato=0.9, vib=10)
    sing(tu, b(51), stairs.replace('G2:3 G2:3 F#2:2', 'F#2:3 F#2:3 F#2:2'), [(0, 75), (24, 69), (48, 71)], legato=0.9, vib=10)
    sing(tu, b(33, 2), "D3:4 Bb3:6/ A3:2 C3:4 A3:6 G3:2 Bb2:4 G3:6 F3:2 A2:4 F#3:8\\", [(0, 82), (6, 105), (22, 95), (40, 88), (52, 66)], legato=0.98, vib=44, lean=0.08)
    sing(tu, b(29), "Gb2:12 A2:6 D2!.", [(0, 50), (18, 85)], legato=1.0, vib=0)
    sing(tu, b(62), "Eb2:5/\\ r D2:5/\\", [(0, 46), (11, 37)], vib=0)  # and breathes
    for t, p, v in ((b(33), 'G3', 88), (b(33, 2), 'G3', 76), (b(64), 'D4', 86), (b(64, 2), 'D4', 76)):
        be.note(t, 5, p, v)
    P = {'thim': (0.35, 0.30), 'spooll': (-0.25, 0.34), 'spool': (-0.1, 0.3)}
    ev = grid({'thim': 'o.-o.-', 'spooll': 'x.....'}, 0, 16, 3, P) + grid({'thim': 'x.ox.o', 'spool': '...x..'}, b(17), 15, 3, P)
    ev += grid({'thim': '-.....'}, b(33), 10, 3, P) + grid({'thim': 'o.-o.-', 'spooll': 'x.....', 'spool': '...o..'}, b(43), 16, 3, P) + grid({'thim': '-..-..'}, b(59), 6, 3, P)
    ev += [(b(32) + x, 'spooll', v, -0.5 + x * 0.35) for x, v in ((1.0, 0.42), (1.6, 0.32), (2.05, 0.25), (2.4, 0.19), (2.65, 0.14), (2.85, 0.1))]  # something rolls off the quay
    for k in range(BARS // 2):  # a wave comes in, and drags the shingle out
        if not 17 <= k * 2 + 1 <= 32:
            ev += [(k * 6 + 0.1, 'swish', 0.34, -0.5), (k * 6 + 1.2, 'btnl', 0.16, 0.5)]
    for tr in (bp, hp, ac, pz):
        tr.notes = [(t, d, p, int(v * plan(t))) for t, d, p, v in tr.notes if not hush(t)]
    ac.cc = [(t, k, int(np.clip(v * plan(t), 1, 127))) for t, k, v in ac.cc]
    c.perc('base', [(t, a, v * plan(t), q) for t, a, v, q in ev if not hush(t)], gain=-1, send=0.2)

    # ============================================================================================ drive: the Machine
    ma = c.track('drive', 'mandolin', gain=-6, pan=-0.42, send=0.16, human=0.005)
    ce = c.track('drive', 'cfast', gain=-4, pan=0.3, send=0.16, human=0.005)
    va = c.track('drive', 'vafast', gain=-8.5, pan=0.45, send=0.2, human=0.006)
    bow(ce, 0, 4500)
    bow(va, 0, 4500)
    for i, q in enumerate(CH):
        bar, t = i + 1, i * 3
        g, mid, fan, _, st = V[q]
        g = g.split()
        up = lambda p: n(p) + (12 if n(g[0]) < 48 else 0)
        lo, hi = up(g[0]), up(g[1])
        chase, fog, last, stag = 17 <= bar <= 31, 33 <= bar <= 42, 51 <= bar <= 58, bar in STAGGER
        if bar == 32:
            ma.chord(t, 0.5, ['D4', 'A4', 'D5'], 104)
            ce.note(t, 0.5, 'D3', 104)
            va.note(t, 0.5, 'A3', 100)
            continue
        three = ['D3', 'D3', 'D3'] if q == 'D7' else ['F#3', 'D3', 'F#3']       # what the stagger bars stand on
        # ---- mandolin: the Machine above the tune, or below it, or chopping. Under the tuba's lullaby it whispers the same lullaby, four times as fast.
        if stag:
            for k, p in enumerate(['A4', 'F#5', 'Bb4', 'G5', 'A4', 'F#5'] if q == 'D7' else ['A4', 'F#5', 'A4', 'D5', 'F#4', 'D5']):
                ma.note(t + k * 0.5, 0.42, p, 92 if k % 2 == 0 else 66)
        elif chase or 9 <= bar <= 16:
            r = n(g[0]) % 12
            fifth = (r + (6 if q == 'Am7b5' else 7)) % 12 if '/' not in q else {'Bb/D': 5}[q]
            two = [60 + fifth + (12 if fifth < 5 else 0)]
            two.append(two[0] + (5 if q != 'Am7b5' else 6))
            for e, v in ((0.5, 54), (1.0, 88), (2.0, 54), (2.5, 92)):
                ma.chord(t + e, 0.16, two, v + (4 if bar > 24 else 0), strum=0.012)
        else:
            for k, p in enumerate(st * 2):
                ma.note(t + k * 0.5, 0.42, n(p) + (12 if bar <= 8 or 43 <= bar <= 58 else 0), (90 if k % 3 == 0 else 76 if k % 3 == 1 else 62) - (20 if fog else 0))
        # ---- cellos: canter, gallop, trudge
        if fog:
            fig = [(0, lo, 84), (1.5, lo, 66)]
        elif stag:
            fig = [(k * 0.5, three[k // 2], 62 if k % 2 else 94) for k in range(6)]
        elif chase:
            fig = [(h * 1.5 + k * 0.25, lo if k < 4 else hi, 98 if k == 0 else 74 if k == 4 else 62) for h in (0, 1) for k in ((0, 2, 3, 4) if bar < 25 else (0, 2, 3, 4, 5))]
        else:
            fig = [(0, lo, 96), (1.0, hi, 72), (1.5, lo, 90), (2.5, hi, 74)] + ([(2.0, lo, 60)] if not 43 <= bar <= 50 else [])
        for e, p, v in fig:
            ce.note(t + e, 0.26, p, v)
        # ---- violas: the pulse; when the big wave comes they take the Machine, under it, and the last time in octaves with the mandolin
        if (9 <= bar <= 16 or last) and not stag:
            for k, p in enumerate(st * 2):
                va.note(t + k * 0.5, 0.36, n(p) - (0 if last else 12), 100 if k % 3 == 0 else 88 if k % 3 == 1 else 72)
        elif not fog and not 43 <= bar <= 49:
            for k in range(6):
                acc = k % 2 == 0 if stag else k % 3 == 0
                ch = pahs_for(q)[k // 2] if stag else mid
                va.note(t + k * 0.5, 0.3, ch[2] if acc else ch[1], 92 if acc else 60)
    D = {'mach': (-0.25, 0.6), 'thump': (0, 0.95), 'pat': (0.2, 0.62), 'snip': (0.45, 0.5), 'spool': (-0.4, 0.4), 'btn': (0.5, 0.35)}
    pat = []
    for bar in range(1, BARS + 1):
        if bar == 32:
            continue
        if bar in STAGGER:
            p = {'mach': 'x-x-x-', 'thump': 'X.....', 'pat': '..x.x.', 'snip': '.o.o.o'}
        elif bar <= 16 or 43 <= bar <= 58:
            p = {'mach': 'x-ox-o', 'thump': 'X..x..', 'pat': '...x..' if bar <= 8 else '...x.o', 'snip': '.....o' if bar <= 8 else '..o..o'}
        elif bar <= 24:
            p = {'mach': 'x-o-o-x-o-o-', 'thump': 'X....xX.....', 'pat': '......x.....', 'snip': '..o.o...o.o.'}
        elif bar <= 31:
            p = {'mach': 'x-o-o-x-o-o-', 'thump': 'X....xX...x.', 'pat': '......x...o.' if bar < 31 else '..o.o.x.x.xx', 'snip': '..o.o...o.o.', 'btn': '-.-.-.o.-.-.' if bar > 28 else '............'}
        elif bar <= 42:
            p = {'mach': 'x--o--', 'thump': 'x..-..'}
        else:
            p = {'mach': 'x-ox-o', 'thump': 'X.....', 'snip': '...o..'}
        pat += grid(p, b(bar), 1, 3, D)
    for tr in (ma, ce, va):
        tr.notes = [(t, d, p, min(127, int(v * plan(t)))) for t, d, p, v in tr.notes if not hush(t)]
    pat = [(t, a, v * plan(t), q) for t, a, v, q in pat if not hush(t)]
    pat += [(b(32), 'deep', 1.0, 0), (b(32), 'tape', 0.7, 0.3), (b(16, 4), 'zipu', 0.6, -0.3), (b(58, 3), 'zipd', 0.45, 0.2)]
    c.perc('drive', pat, gain=1.0, send=0.08)
    return even_touch(c)


def hush(t):
    """The two moments when the whole band stops: somebody has been seen, and somebody has woken up."""
    return b(16, 4) - 0.05 <= t < b(17) - 0.05 or b(42, 4) - 0.05 <= t < b(43) - 0.05


def pahs_for(q):
    """The three chords of a stagger bar."""
    mid = V[q][1]
    return [mid, ['Bb3', 'D4', 'G4'] if q == 'D7' else mid, mid]


def notes_of(seq, t, unit=0.5):
    """(beat, beats, pitch) for every note of a line, for instruments that decorate it."""
    out, at = [], 0.0
    for q in seq.split():
        name, d, _ = TOK.match(q).groups()
        if name != 'r':
            out.append((t + at * unit, float(d or 1) * unit, n(name)))
        at += float(d or 1)
    return out


def transpose_q(seq, k):
    names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
    return ' '.join(re.sub(r'^[A-G][#b]*\d', lambda m: names[(n(m[0]) + k) % 12] + str((n(m[0]) + k) // 12 - 1), q) for q in seq.split())


if __name__ == '__main__':
    c = build()
    r = c.render(workers=2)
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), {a: float(v) for a, v in spectrum(y).items()})
    y = c.crop(sum(r.values()))
    print('all', round(lufs(y), 1), round(c.seconds, 1), 's')
    balance(c)
