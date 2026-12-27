"""The Harbour (fight music). The sea is denim, the band has been paid in drink.

A barcarolle that breaks into a chase. 6/8, G minor, two beats to the bar. Stems: base, tune, drive.

THE TUNE. A cousin of the Stitch: the same low note, the same leap of a sixth, the same step down (D Bb A). But the
low D is the quay and never moves, and each wave leaps higher than the last: a sixth, a seventh, an octave, a ninth.
The third wave trips and comes in early; the fourth hangs on too long and has to stagger down in crotchets. Then the big
wave breaks and rolls down eight bars in tenths with the bass, which walks a whole octave of stairs. Bars 1-4 stand on the
lament (G F Eb D). "You'll catch your death" (cue_smother) is this tune the other way round: there the leaps close.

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

#        bass   pah-pah / pad            harp, low to high              the Stitch on this chord (drive)
V = {
    'Gm':    ('G2',  ['Bb3', 'D4', 'G4'],  ['G3', 'D4', 'G4', 'Bb4'],   ['D4', 'Bb4', 'A4']),
    'F':     ('F2',  ['A3', 'C4', 'F4'],   ['F3', 'C4', 'F4', 'A4'],    ['C4', 'A4', 'G4']),
    'Eb6':   ('Eb2', ['G3', 'C4', 'Eb4'],  ['Eb3', 'Bb3', 'C4', 'G4'],  ['Bb3', 'G4', 'F4']),
    'D7':    ('D2',  ['A3', 'C4', 'F#4'],  ['D3', 'A3', 'C4', 'F#4'],   ['A3', 'F#4', 'A4']),
    'C7/E':  ('E2',  ['Bb3', 'C4', 'G4'],  ['E3', 'Bb3', 'C4', 'G4'],   ['E4', 'C5', 'Bb4']),
    'Cm/Eb': ('Eb2', ['G3', 'C4', 'Eb4'],  ['Eb3', 'C4', 'Eb4', 'G4'],  ['Eb4', 'C5', 'Bb4']),
    'Eb':    ('Eb3', ['Bb3', 'Eb4', 'G4'], ['G3', 'Bb3', 'Eb4', 'G4'],  ['G4', 'Eb5', 'D5']),
    'Bb/D':  ('D3',  ['Bb3', 'D4', 'F4'],  ['F3', 'Bb3', 'D4', 'F4'],   ['F4', 'D5', 'C5']),
    'Cm':    ('C3',  ['G3', 'C4', 'Eb4'],  ['G3', 'C4', 'Eb4', 'G4'],   ['Eb4', 'C5', 'Bb4']),
    'Bb':    ('Bb2', ['F3', 'Bb3', 'D4'],  ['F3', 'Bb3', 'D4', 'F4'],   ['D4', 'Bb4', 'A4']),
    'Ab':    ('Ab2', ['Ab3', 'C4', 'Eb4'], ['Eb3', 'Ab3', 'C4', 'Eb4'], ['C4', 'Ab4', 'G4']),
    'D7/F#': ('F#2', ['A3', 'C4', 'D4'],   ['D3', 'A3', 'C4', 'D4'],    ['A3', 'F#4', 'E4']),
    'F7':    ('F2',  ['A3', 'C4', 'Eb4'],  ['F3', 'A3', 'C4', 'Eb4'],   ['C4', 'A4', 'G4']),
    'Am7b5': ('A2',  ['G3', 'C4', 'Eb4'],  ['A3', 'C4', 'Eb4', 'G4'],   ['Eb4', 'C5', 'Bb4']),
    'G7':    ('G2',  ['F3', 'B3', 'D4'],   ['G3', 'B3', 'D4', 'F4'],    ['D4', 'B4', 'A4']),
    'Gb':    ('Gb2', ['Bb3', 'Db4', 'Gb4'], ['Gb3', 'Bb3', 'Db4', 'Gb4'], ['Db4', 'Bb4', 'Ab4']),
    'A7':    ('A2',  ['G3', 'C#4', 'E4'],  ['A3', 'C#4', 'E4', 'G4'],   ['E4', 'C#5', 'B4']),
    'D':     ('D2',  ['A3', 'D4', 'F#4'],  ['D3', 'A3', 'D4', 'F#4'],   ['A3', 'F#4', 'E4']),
    'D7sus': ('D2',  ['A3', 'C4', 'G4'],   ['D3', 'A3', 'C4', 'G4'],    ['A3', 'G4', 'E4']),
}
WAVES = ['Gm', 'F', 'Eb6', 'D7', 'Gm', 'C7/E', 'Cm/Eb', 'D7']         # the lament, twice, the second time by chromatic stairs
STAIRS = ['Eb', 'Bb/D', 'Cm', 'Bb', 'Ab', 'Gm', 'D7/F#', 'Gm']        # a whole octave down, one step a bar
CHASE = ['Cm', 'F7', 'Bb', 'Eb', 'Am7b5', 'D7', 'Gm', 'G7', 'Cm', 'Cm', 'Eb', 'Eb', 'Gb', 'Gb', 'A7', 'D']
FOG = ['Gm', 'Gm', 'Gm', 'F', 'F', 'Eb', 'Eb', 'D7', 'D7sus', 'D7']
DOZE = ['Ab', 'Gm', 'D7/F#', 'Eb', 'D7sus', 'D7']
CH = WAVES + STAIRS + CHASE + FOG + WAVES + STAIRS + DOZE
assert len(CH) == BARS

KEY = 'Gm'
METER = 3
CHORD_MAP = [[i * 3, sorted({n(p) % 12 for p in V[q][1] + [V[q][0]]}), n(V[q][0]) % 12] for i, q in enumerate(CH)]

# ------------------------------------------------------------------------------------------------ playing, as opposed to notes
# The solo samples ignore velocity: they only listen to breath. So phrasing has to be drawn on the breath controller,
# note by note. Same law as everything else: velocity 80 is the calibrated level.
REG = {  # weak and strong registers, evened out: (low, high, dB for short notes, dB for long ones)
    'bandoneon': [(48, 53, 1, 1), (54, 59, -1, -1.5), (61, 69, 2.5, 2.5), (77, 91, -1, -1.5)],
    'fiddle': [(60, 62, 2.5, 0), (69, 71, -1, 0), (75, 77, 0, -1), (81, 83, -1.5, -1), (87, 89, 3, 0)],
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


def sing(tr, t, seq, dyn=80, legato=0.97, vib=30, lean=0.0, unit=0.5):
    """A line, phrased. seq is in quavers: 'Bb4:3 A4 G4.' ; ! accent, . short, ~ joined, / slide up into it, \\ fall off the end,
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
                w = min(0.4, L * 0.35)
                for j in range(9):
                    bend(tr, s + L - w + j * w / 8, -100 * (j / 8) ** 1.5)
                bend(tr, s + L + 0.1, 0)
        at += d
    return t + at * unit


def puff(tr, t, L, pitches, vel, fall=0.75):
    """A squeezebox chord: one push of the bellows."""
    for p in pitches:
        tr.note(t, L, p, vel)
    for j in range(5):
        tr.cc.append((t - 0.02 + L * j / 4, 11, int(np.clip(1.2 * vel * (1 - (1 - fall) * j / 4), 1, 127))))


def spiccato(tr):
    """String sections take 200 ms to speak. Start 100 ms into the sample with a short attack and they bounce."""
    for gen, val in ((0, 4500), (34, -3000)):
        v = 8192 + val
        tr.cc += [(0, 99, 120), (0, 98, gen), (0, 38, v & 127), (0, 6, v >> 7)]


# ------------------------------------------------------------------------------------------------ the tune (in quavers)
WAVE = "Bb4:3/ A4 G4 F#4 G4:2 F4 r D4 D4 " \
       "C5:3 Bb4 A4 G4 A4:3 D4 D4 D5~ " \
       "D5:2 C5 Bb4:2 A4 Bb4:3 r D4 D4 " \
       "Eb5:4/ D5:2 C5:2! Bb4:2! A4! "                       # and then D5, the pickup to the big one
BREAK = "G5:3/ F5 Eb5 D5 F5:3 Eb5 D5 C5 Eb5:3 D5 C5 Bb4 D5:4^ r:2 " \
        "C5:2 Ab4 C5:2 Ab4 Bb4:2 G4 Bb4:2 G4 A4:2! F#4:2! D4:2! G4:4\\ "


def b(bar, q=0):
    """Beat of a bar (from 1), plus quavers."""
    return (bar - 1) * 3 + q * 0.5


def build():
    c = Cue('harbour', BPM, BARS * 3, space='chamber', seed=5)
    end = BARS * 3
    # ============================================================================================ tune
    bn = c.track('tune', 'bandoneon', gain=1.0, pan=0.22, send=0.22, human=0.010)
    fd = c.track('tune', 'fiddle', gain=1.0, pan=-0.24, send=0.28, human=0.010)
    cl = c.track('tune', 'clarinet', gain=-4, pan=-0.05, send=0.3, human=0.010)
    hn = c.track('tune', 'horns', gain=-6, pan=0.35, send=0.4)
    wh = c.track('tune', 'whistle', gain=-9, pan=0.5, send=0.9)

    # 1-16: bandoneon, then the fiddle takes the wave
    sing(bn, end - 1, "D4 D4", 72)
    sing(bn, b(1), WAVE + "r", [(0, 78), (12, 80), (24, 86), (36, 95), (48, 84)], lean=0.05)
    sing(fd, b(8, 5), "D5/ " + BREAK, [(0, 78), (1, 100), (14, 94), (25, 84), (36, 88), (48, 80)], lean=0.05)
    sing(bn, b(9), "Eb4:2 G4 Bb4:3 D4:2 F4 Bb4:3 C4:2 Eb4 G4:3 Bb3:2 D4 F4 G4 A4 Ab4:2 Eb4 Ab4:2 Eb4 G4:2 D4 G4:2 D4 F#4:2 D4:2 C4:2 Bb3:4", [(0, 60), (20, 66), (30, 60), (48, 54)])
    for bar, lo, hi in ((2, 'A4', 'F5'), (6, 'G4', 'E5'), (12, 'F5', 'D6')):  # hic
        sing(cl, b(bar, 3 if bar < 12 else 4.7), f"{lo}:0.3* {hi}:0.8!.", 74)

    # 17-32: the chase
    sing(fd, b(17), "G4! Eb5! D5 C5 D5 Eb5 Eb5:3 D5 C5 A4 F4! D5! C5 Bb4 C5 D5 D5:3 C5 Bb4 G4 "
                    "Eb4! C5! Bb4 A4 Bb4 C5 C5:3 Bb4 A4 F#4 D4! Bb4! A4 G4 A4 Bb4 B4:2 C5 D5:2 F5 "
                    "G4! Eb5! D5 C5 G5 F5 Eb5 D5 C5 Bb4 C5 D5 Bb4! G5! F5 Eb5 Bb5 Ab5 G5 F5 Eb5 Db5 Eb5 F5 "
                    "Db5! Bb5! Ab5 Gb5 Db6 B5 Bb5 Ab5 Gb5 F5 Gb5 Ab5 E5! C#6! B5 A5 E6 D6 D6!.",
         [(0, 84), (40, 78), (48, 80), (72, 92), (84, 98), (90, 104)], legato=0.88)
    sing(bn, b(18), "C4! A4! G4 F4 G4 A4 A4:3 G4 F4 D4 Bb3! G4! F4 Eb4 F4 G4 G4:3 F4 Eb4 C4 "
                    "A3! F#4! E4 D4 E4 F#4 F#4 G4:2 D4 Bb3 D4 D4! B4! A4 G4 A4 B4 "
                    "C5:3 G3! Eb4! D4 C4 G4 F4 Eb4 D4 C4 Bb3 C4 D4 Bb3! G4! F4 Eb4 Bb4 Ab4 G4 F4 Eb4 "
                    "Eb4 F4 Db4! Bb4! Ab4 Gb4 Db5 B4 Bb4 Ab4 Gb4 F4 A4 E4! C#5! B4 A4 E5 D5!.",
         [(0, 84), (36, 78), (42, 82), (66, 94), (78, 100), (84, 106)], legato=0.88)
    sing(hn, b(25), "Eb4:12 G4:12 Bb4:12 C#5:6 D5!.", [(0, 46), (24, 64), (36, 84), (42, 100)], legato=1.0, vib=14)

    # 33-42: fog. One held note, which is the horizon. The tuba is in the base. Somebody still has the hiccups.
    sing(fd, b(33, 2), "D5:22 D5:24", [(0, 40), (12, 52), (24, 44), (36, 54), (46, 36)], legato=1.02, vib=16)
    sing(cl, b(37, 3), "F4:0.3* D5:0.8!.", 66)
    sing(cl, b(39, 4), "Bb3:0.3* G4:0.8!.", 54)
    wh.line(b(41, 4), LINNET, 80)

    # 43-58: a round, then everybody
    sing(fd, b(42, 4), "D4 D4 " + WAVE + "D5/ " + BREAK, [(0, 80), (24, 84), (38, 96), (50, 92), (51, 106), (74, 94), (86, 98), (98, 88)], lean=0.04)
    sing(bn, b(43, 4), "D3 D3 Bb3:3/ A3 G3 F3 G3:3 r D3 D3 C4:3 Bb3 A3 G3 A3:2 G3 D3 D3 D4~ D4:2 C4 Bb3:2 A3 Bb3:3 r D3 D3 Eb4:4 D4:2",
         [(0, 78), (24, 84), (40, 94)], lean=0.04)
    sing(bn, b(51), "G4:3 F4 Eb4 D4 F4:3 Eb4 D4 C4 Eb4:3 D4 C4 Bb3 D4:3 F4 G4 A4 "
                    "C5:2 Ab4 C5:2 Ab4 Bb4:2 G4 Bb4:2 G4 A4:2! F#4:2! D4:2! G4:4", [(0, 98), (24, 88), (36, 94), (48, 84)], lean=0.04)
    sing(cl, b(51), "Bb4:3 Bb4 G4 Bb4 Bb4:3 G4 F4 A4 G4:3 G4 Eb4 G4 F4 Bb4 D5 F5 Eb5 D5 "
                    "Eb5:3 Eb5:3 D5:3 D5:3 C5:2 A4:2 F#4:2 G4:4", [(0, 78), (24, 74), (48, 66)])
    sing(hn, b(51), "G3:3 Bb3:3 D4:3 Bb3:3 C4:3 G4:3 F4:3 Eb4 D4 C4 Eb4:3 C4:3 D4:3 Bb3:3 C4:2 A3:2 F#3:2 G3:4", [(0, 80), (18, 90), (36, 78), (48, 64)], legato=1.0, vib=14)

    # 59-64: once more, quietly, and then he is asleep
    sing(cl, b(59), "C5:2 Ab4 C5:2 Ab4 Bb4:2 G4 Bb4:2 G4 A4:2 F#4:2 D4:2", [(0, 70), (12, 60), (18, 48)], lean=0.06)
    sing(bn, b(62), "G4:7\\", [(0, 56), (7, 40)], vib=44)

    # ============================================================================================ base
    bp = c.track('base', 'bpizz', gain=-1.5, pan=0.1, send=0.18)
    tu = c.track('base', 'tuba', gain=-3.0, pan=0.24, send=0.3, human=0.010)
    hp = c.track('base', 'harp', gain=-7.5, pan=-0.5, send=0.35)
    ac = c.track('base', 'accordion', gain=-9, pan=0.4, send=0.22)
    vc = c.track('base', 'cello', gain=-4.5, pan=0.3, send=0.35, human=0.014)
    pz = c.track('base', 'vapizz', gain=-6, pan=-0.3, send=0.25)
    pad = c.track('base', 'vaslow', gain=-15, pan=0.05, send=0.5, width=1.2)
    be = c.track('base', 'tubular', gain=-8, pan=0.6, send=0.7)
    for i, q in enumerate(CH):
        bar, t = i + 1, i * 3
        bass, mid, fan, _ = V[q]
        r = n(bass)
        fifth = r + 7 if r + 7 <= 52 else r - 5
        # ---- the ground
        if bar <= 16 or 43 <= bar <= 58:
            bp.note(t, 1.2, r, 90)
            bp.note(t + 1.0, 0.4, fifth, 58)
            bp.note(t + 1.5, 0.9, r, 74)
            bp.note(t + 2.5, 0.4, fifth if bar % 4 else r + 2, 60)
        elif bar <= 24:
            bp.note(t, 0.9, r, 90)
            bp.note(t + 1.5, 0.9, fifth, 78)
            if bar % 2 == 0:
                bp.note(t + 2.5, 0.4, n(V[CH[(i + 1) % BARS]][0]) + 2, 66)
        elif bar <= 31:
            for k in range(6):
                bp.note(t + k * 0.5, 0.4, r if k % 3 < 2 else fifth, 62 + (bar - 25) * 3 + (14 if k % 3 == 0 else 0))
        elif bar == 32:
            bp.note(t, 0.6, 'D2', 108)
        elif bar <= 42:
            bp.note(t, 2.0, r, 70)
            if bar % 2 == 0:
                bp.note(t + 2.0, 0.9, fifth, 50)
        else:
            bp.note(t, 1.4, r, 80 - (bar - 58) * 4)
            bp.note(t + 1.5, 0.8, fifth, 60 - (bar - 58) * 4)
        # ---- water
        if bar <= 8 or 51 <= bar <= 58:
            for k, j in enumerate((0, 1, 2, 3, 2, 1)):
                hp.note(t + k * 0.5, 1.0, fan[j], 74 if k == 0 else 60 if k == 3 else 54)
        elif 33 <= bar <= 42 or bar >= 59:
            for k, j in enumerate((0, 1, 2, 3)):
                hp.note(t + k * 0.75, 1.8, fan[j], 58 - k * 3)
        elif 17 <= bar <= 24:
            for k, p in zip((0, 0.5, 1.5), V[q][3]):
                hp.note(t + k, 1.2, n(p) + 12, 62)
        # ---- pah
        if 9 <= bar <= 16 or 43 <= bar <= 58:
            for k, e in enumerate((1.0, 2.5)):
                puff(ac, t + e, 0.34, mid, 78 - 8 * k)
        if 17 <= bar <= 31 or 43 <= bar <= 50:
            for e, v in ((0.5, 70), (1.0, 60), (2.0, 74), (2.5, 62)):
                pz.chord(t + e, 0.3, mid[1:] if e in (0.5, 2.0) else mid[:2], v + (bar - 24) * 2 if 24 < bar < 32 else v)
        for p in mid:
            if bar != 32:
                pad.note(t, 3.02, p, 58)
    pad.breathe(0, b(25), 12, 58, 92)
    pad.swell(b(25), b(32), 60, 122)
    pad.swell(b(32), b(33), 20, 50)
    pad.breathe(b(33), end, 6, 56, 96)
    # the cello answers when the tune holds its breath
    CL1 = "G3:2 A3 Bb3:3 A3:3 C4 Bb3 A3 G3:3 C4:3 F#3:3 C4 Bb3 A3 Bb3:3 D4:3 E4:3 D4 C4 Bb3 Eb4:3 C4:3 A3:2 G3:2 F#3:2 "
    CL2 = "G3:3 Bb3:3 D4:3 Bb3:3 C4:3 G4:3 F4:3 Eb4 D4 C4 Eb4:3 C4:3 D4:3 Bb3:3 C4:2 A3:2 F#3:2 G3:5"
    sing(vc, b(1), CL1 + CL2, [(0, 74), (30, 84), (48, 78), (66, 88), (95, 66)], legato=1.0, vib=40)
    sing(vc, b(51), CL2, [(0, 80), (18, 90), (47, 70)], legato=1.0, vib=40)
    # the tuba walks down the stairs, and in the fog it sings
    stairs = "Eb3:5 Eb3 D3:5 D3 C3:5 C3 Bb2:4 Bb2 Bb2 Ab2:3 Ab2:3 G2:3 G2:3 F#2:2 A2:2 D3:2 G2:3 r:3"
    sing(tu, b(9), stairs, [(0, 80), (24, 72), (48, 76)], legato=0.9, vib=10)
    sing(tu, b(51), stairs, [(0, 88), (24, 80), (48, 84)], legato=0.9, vib=10)
    sing(tu, b(33, 2), "D3:4 Bb3:6/ A3:2 C3:4 A3:6 G3:2 Bb2:4 G3:6 F3:2 A2:4 F#3:8\\", [(0, 70), (6, 90), (22, 80), (40, 72), (52, 56)], legato=0.98, vib=44, lean=0.08)
    sing(tu, b(29), "Gb2:12 A2:6 D2!.", [(0, 60), (18, 100)], legato=1.0, vib=0)
    sing(tu, b(62), "Eb2:5/\\ r D2:5/\\", [(0, 50), (11, 40)], vib=0)
    for t, p, v in ((b(33), 'G3', 88), (b(33, 2), 'G3', 76), (b(64), 'D4', 84), (b(64, 2), 'D4', 74)):
        be.note(t, 5, p, v)
    P = {'thim': (0.35, 0.30), 'spooll': (-0.25, 0.34), 'spool': (-0.1, 0.3)}
    ev = grid({'thim': 'o.-o.-', 'spooll': 'x.....'}, 0, 16, 3, P) + grid({'thim': 'x.ox.o', 'spool': '...x..'}, b(17), 15, 3, P)
    ev += grid({'thim': '-.....'}, b(33), 10, 3, P) + grid({'thim': 'o.-o.-', 'spooll': 'x.....', 'spool': '...o..'}, b(43), 16, 3, P) + grid({'thim': '-..-..'}, b(59), 6, 3, P)
    for k in range(BARS // 2):  # a wave comes in, and drags the shingle out
        if not 17 <= k * 2 + 1 <= 32:
            ev += [(k * 6 + 0.1, 'swish', 0.34, -0.5), (k * 6 + 1.2, 'btnl', 0.16, 0.5)]
    c.perc('base', ev, gain=-1, send=0.2)

    # ============================================================================================ drive: the Machine
    ma = c.track('drive', 'mandolin', gain=-3.5, pan=-0.42, send=0.16, human=0.005)
    ce = c.track('drive', 'cfast', gain=-3, pan=0.3, send=0.16, human=0.005)
    va = c.track('drive', 'vafast', gain=-7, pan=0.45, send=0.2, human=0.006)
    spiccato(ce)
    spiccato(va)
    for i, q in enumerate(CH):
        bar, t = i + 1, i * 3
        bass, mid, fan, st = V[q]
        r = n(bass)
        hot = 25 <= bar <= 31
        fog = 33 <= bar <= 42
        if bar == 32:
            ma.chord(t, 0.5, ['D4', 'A4', 'D5'], 104)
            ce.note(t, 0.5, 'D3', 104)
            continue
        up = 12 if 9 <= bar <= 16 or 51 <= bar <= 58 else 0
        if fog:
            for k in range(12):
                ma.note(t + k * 0.25, 0.22, 'D5', 40 + 8 * np.sin(np.pi * k / 11))
        else:
            for k, p in enumerate(st * 2):
                ma.note(t + k * 0.5, 0.42, n(p) + up, (92 if k % 3 == 0 else 78 if k % 3 == 1 else 64) + (4 if hot else 0))
        lo = r + 12 if r < 41 else r
        fig = [(0, lo, 96), (0.5, lo, 60), (1.0, lo + 7, 72), (1.5, lo + 12, 90), (2.0, lo + 7, 62), (2.5, lo, 74)]
        if hot or 17 <= bar <= 24:
            fig = [(k * 0.25, lo if k % 6 < 4 else lo + 12, 96 if k % 6 == 0 else 62) for k in range(12) if k % 6 != 1]
        if fog:
            fig = [(0, lo, 84), (1.5, lo, 66), (2.5, lo, 56)]
        for e, p, v in fig:
            ce.note(t + e, 0.3, p, v)
        if not fog:
            for k in range(6):
                va.note(t + k * 0.5, 0.3, mid[2] if k % 3 == 0 else mid[1], 88 if k % 3 == 0 else 60)
    D = {'mach': (-0.25, 0.5), 'thump': (0, 0.95), 'pat': (0.2, 0.6), 'snip': (0.45, 0.4), 'spool': (-0.4, 0.4)}
    pat = grid({'mach': 'x-ox-o', 'thump': 'X..x..', 'pat': '...x..', 'snip': '.....o'}, 0, 16, 3, D)
    pat += grid({'mach': 'x-o-o-x-o-o-', 'thump': 'X....xX.....', 'pat': '......x.....', 'snip': '..o.o...o.o.'}, b(17), 15, 3, D)
    pat += grid({'mach': 'o--o--', 'thump': 'x.....'}, b(33), 10, 3, D)
    pat += grid({'mach': 'x-ox-o', 'thump': 'X..x..', 'pat': '...x.o', 'snip': '..o..o'}, b(43), 16, 3, D)
    pat += grid({'mach': 'x-ox-o', 'thump': 'X.....', 'snip': '...o..'}, b(59), 6, 3, D)
    pat += [(b(32), 'deep', 1.0, 0), (b(32), 'tape', 0.7, 0.3), (b(16, 3), 'zipu', 0.6, -0.3), (b(42, 3), 'zipu', 0.5, 0.3)]
    c.perc('drive', pat, gain=1.0, send=0.08)
    return c


if __name__ == '__main__':
    c = build()
    r = c.render()
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), {a: float(v) for a, v in spectrum(y).items()})
    y = c.crop(sum(r.values()))
    print('all', round(lufs(y), 1), round(c.seconds, 1), 's')
    balance(c)
