"""YOU'LL CATCH YOUR DEATH (boss). Every coat, scarf and mitten in the house, tied into something that will not let go.

3/4, heavy, C minor. It is Nell's Lullaby, sung too close to your face. Stems: base, tune, drive.

THE TUNE is the lullaby with its low note stuck. Nell sings A F E, then G E D, then F D C: the low voice comes down with the
high one. Here the low G will not move, so the leaps have to close: a sixth, a fifth, a fourth, a third, a second. Five
intervals, five bars; that is why everything goes in fives. The fifth bar is the squeeze: the phrase is over and it
starts doing up your zip. The last interval, A flat - G, is a hand patting your back. There, there.
It says its own name, a syllable to a note: You'll (G) CATCH (up a sixth) your (down a step) death (G again).
(cue_harbour is the same idea with the tide going out: there the low note is the quay and the leaps get wider.)

THE LURCH. Two heartbeats to a bar of three: 72 a minute, you can hear it through the coat. When the drive comes in the Machine
runs in threes against the three, four to a bar: 144. Same heart, frightened. The lullaby on top never hurries.

FORM, 44 bars, phrases of five
  1-10  tender. Close voice, no room round it. The answer sinks while a cello rises to meet it, a twelfth, a tenth, an octave,
        a sixth, a fifth: arms.
 11-15  cello and bassoon have the tune and lean on the wrong note. The clarinet is the scarf, and goes round.
 16-20  all of it at once, one coat on top of another: tune, reaching cello, scarf. It closes from above and below
        until A flat and F sharp have nowhere left to go but the same G.
 21-34  alarm. The leaps burst outwards instead (the harbour tune, struggling) and climb by major thirds, C, E, G sharp; each phrase
        cracks on the leading note that opens the next door. First in the tune's own time, then twice as fast, then
        held and screaming. The third phrase loses its fifth bar. It lets go.
 35-39  C major. The top note is the same E, no longer screaming. It is cold out here. A small bird.
 40-44  and back into the coat: the two lines of bars 6-10 upside down, so that now they part."""
import re
from lib import *
from themes import *
from perc import grid

BPM = 108
BARS = 44

H = {  # pad (close, leaving the stuck G to others)   the Machine on this chord: a stitch for the beats, one for the edges     pitch classes, bass first
    'Cm':     (['C4', 'Eb4'],        ['Eb3', 'C4', 'Bb3', 'G2', 'Eb3', 'D3'],    'C Eb G'),
    'Bb6':    (['Bb3', 'D4'],        ['F2', 'D3', 'C3', 'D3', 'Bb3', 'A3'],      'Bb D F G'),
    'Abmaj7': (['C4', 'Eb4'],        ['Eb3', 'C4', 'Bb3', 'C3', 'Ab3', 'G3'],    'Ab C Eb G'),
    'G7':     (['B3', 'D4', 'F4'],   ['B2', 'G3', 'F3', 'D3', 'B3', 'A3'],       'G B D F'),
    'G7/B':   (['D4', 'F4'],         ['B2', 'G3', 'F3', 'D3', 'B3', 'A3'],       'B D F G'),
    'C7/Bb':  (['C4', 'E4'],         ['G2', 'E3', 'D3', 'E3', 'C4', 'Bb3'],      'Bb C E G'),
    'F/A':    (['C4', 'F4'],         ['C3', 'A3', 'G3', 'A2', 'F3', 'E3'],       'A C F'),
    'Fm/Ab':  (['C4', 'F4'],         ['Ab2', 'F3', 'Eb3', 'C3', 'Ab3', 'G3'],    'Ab C F'),
    'C7/G':   (['C4', 'E4'],         ['G2', 'E3', 'D3', 'E3', 'C4', 'Bb3'],      'G Bb C E'),
    'Fm':     (['F3', 'Ab3'],        ['Ab2', 'F3', 'Eb3', 'C3', 'Ab3', 'G3'],    'F Ab C'),
    'Cm/Eb':  (['G3', 'C4'],         ['Eb3', 'C4', 'Bb3', 'G2', 'Eb3', 'D3'],    'Eb G C'),
    'Dbmaj7': (['F3', 'Ab3'],        ['Ab2', 'F3', 'Eb3', 'C3', 'Ab3', 'F3'],    'Db F Ab C'),
    'C7':     (['G3', 'Bb3'],        ['G2', 'E3', 'D3', 'E3', 'C4', 'Bb3'],      'C E G Bb'),
    'Gm/Bb':  (['Bb3', 'D4'],        ['Bb2', 'G3', 'F3', 'D3', 'Bb3', 'A3'],     'Bb D G'),
    'Am7b5':  (['A3', 'C4'],         ['C3', 'A3', 'G3', 'Eb3', 'C4', 'Bb3'],     'A C Eb G'),
    'Ab+6':   (['Ab3', 'C4'],        ['C3', 'Ab3', 'F#3', 'Ab2', 'F#3', 'C3'],   'Ab C F#'),
    'B7/F#':  (['D#4', 'A4'],        ['F#2', 'D#3', 'C#3', 'D#3', 'B3', 'A3'],   'F# A B D#'),
    'Em':     (['E4', 'G4'],         ['G3', 'E4', 'D4', 'B2', 'G3', 'F#3'],      'E G B'),
    'B7/D#':  (['F#4', 'A4'],        ['F#3', 'D#4', 'C#4', 'D#3', 'B3', 'A3'],   'D# F# A B'),
    'E7/D':   (['E4', 'G#4'],        ['B2', 'G#3', 'F#3', 'G#3', 'E4', 'D4'],    'D E G# B'),
    'Am/C':   (['E4', 'A4'],         ['C3', 'A3', 'G3', 'E3', 'C4', 'B3'],       'C E A'),
    'D#7/A#': (['G4', 'C#5'],        ['A#2', 'G3', 'F3', 'G3', 'D#4', 'C#4'],    'A# C# D# G'),
    'G#m':    (['G#4', 'B4'],        ['B2', 'G#3', 'F#3', 'D#3', 'B3', 'A#3'],   'G# B D#'),
    'D#7/G':  (['A#4', 'C#5'],       ['A#2', 'G3', 'F3', 'G3', 'D#4', 'C#4'],    'G A# C# D#'),
    'G#7/F#': (['G#4', 'C5'],        ['D#3', 'C4', 'A#3', 'C3', 'G#3', 'F#3'],   'F# G# C D#'),
    'C#m/E':  (['G#4', 'C#5'],       ['E3', 'C#4', 'B3', 'G#2', 'E3', 'D#3'],    'E G# C#'),
    'C':      (['C4', 'E4'],         ['G2', 'E3', 'D3', 'E3', 'C4', 'B3'],       'C E G'),
    'G/B':    (['B3', 'D4'],         ['D3', 'B3', 'A3', 'B2', 'G3', 'F#3'],      'B D G'),
    'Am7':    (['C4', 'E4'],         ['C3', 'A3', 'G3', 'E3', 'C4', 'B3'],       'A C E G'),
    'C/G':    (['C4', 'E4'],         ['G2', 'E3', 'D3', 'E3', 'C4', 'B3'],       'G C E'),
}
LAMENT = ['Cm', 'G7/B', 'C7/Bb', 'F/A', 'Fm/Ab C7/G']                    # C B Bb A Ab G: the old bass, by semitones
PHRASES = [
    ['Cm', 'Bb6', 'Abmaj7', 'G7', 'Abmaj7'], LAMENT,
    ['Fm', 'Cm/Eb', 'Dbmaj7', 'C7', 'Dbmaj7'], ['Cm', 'Gm/Bb', 'Am7b5', 'G7', 'Ab+6 G7'],
    ['Cm', 'G7/B', 'C7/Bb', 'Fm/Ab', 'B7/F#'], ['Em', 'B7/D#', 'E7/D', 'Am/C', 'D#7/A#'], ['G#m', 'D#7/G', 'G#7/F#', 'C#m/E'],
    ['C', 'G/B', 'Am7', 'Fm/Ab', 'C/G'], LAMENT[:4] + ['Fm/Ab G7'],
]
CH = [q for p in PHRASES for q in p]
assert len(CH) == BARS

KEY = 'Cm'
METER = 3
UPBEAT = 0.7  # seconds before bar 1 where the fight comes in: on her 'You'll'
CHORD_MAP = []
for _i, _q in enumerate(CH):
    for _k, _c in enumerate(_q.split()):
        _pc = [n(x + '4') % 12 for x in H[_c][2].split()]
        CHORD_MAP.append([_i * 3 + 2 * _k, sorted(set(_pc)), _pc[0]])

# ------------------------------------------------------------------------------------------------ playing, as opposed to notes
# The solo samples ignore velocity: they only listen to breath, so phrasing is drawn on the breath controller (see cue_harbour).
REG = {  # weak and strong registers, evened out: (low, high, dB for short notes, dB for long ones)
    'oohs': [(48, 53, 6, 3.5), (54, 59, 4, 2)],
    'cello': [(39, 40, 2.5, 2.5), (61, 64, -2, -2), (70, 72, 2.5, 2.5)],
    'bassoon': [(34, 35, 3, 2), (53, 55, 3.5, 2.5), (56, 58, -2.5, -3), (62, 64, 6, 4), (65, 67, 3, 1.5), (68, 70, 0, -1.5)],
    'horns': [(71, 77, 3, 0)],
    'contrabass': [(28, 32, -2, -2), (33, 41, 0.5, 0.5), (45, 48, 2.5, 2.5), (49, 51, 4, 4)],
    'tuba': [(31, 34, 2.5, 2), (45, 49, -3, -3), (50, 54, -2, -2), (55, 58, -4, -4)],
    'clarinet': [(50, 59, 1, 1), (71, 72, -1, -1.5)],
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
    """String sections take 200 ms to speak. Start some samples into the recording and they bite."""
    for gen, val in ((0, skip), (34, -3000 if skip else 0)):
        v = 8192 + val
        tr.cc += [(t, 99, 120), (t, 98, gen), (t, 38, v & 127), (t, 6, v >> 7)]


def sing(tr, t, seq, dyn=80, legato=0.98, vib=30, lean=0.0, unit=0.5):
    """A line, phrased. seq is in quavers: 'Eb5:3 D5 G4:2' ; ! accent, . short, ~ joined, / slide up into it, \\ droop off the end,
    ^ wide vibrato, * under the breath. dyn: a velocity, or a hairpin [(quaver, velocity), ...]. lean: how late the long notes arrive."""
    spb = 60 / BPM
    hx, hy = zip(*(dyn if isinstance(dyn, list) else [(0, dyn)]))
    toks = [TOK.match(q).groups() for q in seq.split()]
    at, lag = 0.0, 0.0
    for i, (name, d, fl) in enumerate(toks):
        d = float(d or 1)
        if name != 'r':
            p, last = n(name), i + 1 >= len(toks) or toks[i + 1][0] == 'r'
            lag = lean if d >= 3 else lag * 0.4
            s = t + at * unit + lag
            L = d * unit * (0.42 if '.' in fl else 1.05 if '~' in fl else legato)
            sec = L * spb
            v = np.interp(at, hx, hy) * (1.03 if (t + at * unit) % 3 < 0.01 else 0.98) * even(tr.inst, p, sec) * (0.72 if '*' in fl else 1)
            tr.note(s, L, p, int(np.clip(v, 1, 127)))
            k = max(2, int(L / 0.05))
            for j in range(k + 1):
                x = j / k
                e = 0.84 + 0.2 * np.sin(np.pi * min(1, x * 1.2) / 2) - 0.18 * max(0, x - 0.62) / 0.38 if sec > 0.5 else 1.02 - 0.1 * x if sec < 0.25 else 0.95 + 0.09 * np.sin(np.pi * x) - 0.05 * x
                if '!' in fl:
                    e += 0.2 * np.exp(-x * sec / 0.1)
                if last and sec > 0.25:
                    e *= 1 - 0.42 * max(0, x - 0.68) / 0.32
                tr.cc.append((s - 0.02 + x * L, 11, int(np.clip(1.2 * v * e, 1, 127))))
                if sec > 0.5:
                    tr.cc.append((s + x * L, 1, int(vib * (2.3 if '^' in fl else 1) * np.clip((x - 0.25) / 0.4, 0, 1))))
            if sec > 0.5:
                tr.cc.append((s + L, 1, 0))
            if '/' in fl:
                for j in range(9):
                    bend(tr, s - 0.02 + j * 0.03, -95 * (1 - j / 8) ** 1.6)
            if '\\' in fl:
                w = min(0.5, L * 0.4)
                for j in range(9):
                    bend(tr, s + L - w + j * w / 8, -100 * (j / 8) ** 1.5)
                bend(tr, s + L + 0.3, 0)
        at += d
    return t + at * unit


def up(seq, k):
    names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
    return ' '.join(re.sub(r'^[A-G][#b]*\d', lambda m: names[(n(m[0]) + k) % 12] + str((n(m[0]) + k) // 12 - 1), q) for q in seq.split()) + ' '


def b(bar, q=0):
    """Beat of a bar (from 1), plus quavers."""
    return (bar - 1) * 3 + q * 0.5


PLAN = [(1, 0.9), (6, 0.96), (11, 0.94), (16, 0.98), (21, 1.1), (26, 1.06), (35, 1.2), (35.01, 0.8), (40, 0.84), (45, 0.9)]  # the coat behind the voice


def plan(t):
    return float(np.interp(t / 3 + 1, [x for x, _ in PLAN], [y for _, y in PLAN]))


# ------------------------------------------------------------------------------------------------ the tune (in quavers)
HUG = "Eb5:3/ D5 G4:2 D5:3 C5 G4:2 C5:3 Bb4 G4:2 B4:4 G4:2 "            # sixth, fifth, fourth, third (then the second)
SINK = "G5:3/ F5 Eb5:2 F5:3 Eb5 D5:2 E5:3 D5 C5:2 D5:3 C5 A4:2 C5:4 Bb4:2\\ "        # five steps down while the bass takes six by semitones...
REACH = "C4:2 D4 Eb4 C4:2 D4:2 Eb4 F4 D4:2 E4:2 F4 G4 E4:2 F4:2 G4 A4 F4:2 F4:4 E4:2 "  # ...and four up to meet it: twelfth, tenth, octave, sixth, fifth
LEAN = "C4:2 Ab4:3/ G4 C4:2 G4:3 F4 C4:2 F4:3 Eb4 C4:2 E4:3 D4 C4:2 Db4:3 C4\\ "        # the same five intervals, the bar line in the wrong place
SCARF = "C5 B4 C5 Ab4 C5 F5 Eb5 D5 Eb5 C5 Eb5 G5 F5 E5 F5 Db5 F5 Ab5 G5 F#5 G5 E5 G5 Bb5 Ab5 G5 F5 Db5 C5 Ab4 " \
        "G3 F#3 G3 Eb3 G3 C4 Bb3 A3 Bb3 G3 Bb3 D4 C4 B3 C4 A3 C4 Eb4 D4 C#4 D4 B3 D4 F4 Eb4 D4 Eb4 C4 D4 B3 "
CLOSE = "C4:2 B3 C4 Eb4:2 D4:2 Eb4 F4 D4:2 Eb4:2 F4 G4 Eb4:2 F4:2 G4 Ab4 F4:2 F#4:4 G4:2 "
BURST = "Eb4:3! D4 G3:2 F4:3! Eb4 G3:2 G4:3! F4 G3:2 Ab4:3! G4 G3:2 B4:4! B3:2! "        # sixth, seventh, octave, ninth, tenth
THRASH = "B3 G4! F#4 B3 A4! G4 B3 A4! G4 B3 B4! A4 B3 B4! A4 B3 C5! B4 B3 C5! B4 B3 D5! C5 D#5:4! D#4:2! "
CLAW = "D#4 B4! A#4 D#4 B4! A#4 D#4 C#5! B4 D#4 C#5! B4 D#4 D#5! C#5 D#4 D#5! C#5 E4 E5! D#5 E5! r:2 "
SCREAM = "B4:6! C#5:6! D#5:6! E5:4!^ r:2 "


def build():
    c = Cue('smother', BPM, BARS * 3, space='attic', seed=9)
    end = BARS * 3
    # ============================================================================================ tune
    oo = c.track('tune', 'oohs', gain=3.4, pan=0.0, send=0.07, human=0.012)         # no room round it at all, and nobody else's voice either: she is over everything, scissors included
    wh = c.track('tune', 'choir', gain=-8.5, pan=0.0, send=0.07, human=0.02)         # and a breath underneath
    vc = c.track('tune', 'cello', gain=-2, pan=0.28, send=0.3, human=0.012)
    fg = c.track('tune', 'bassoon', gain=-4.5, pan=0.12, send=0.25, human=0.010)
    cl = c.track('tune', 'clarinet', gain=-4.5, pan=-0.3, send=0.3, human=0.010)
    hn = c.track('tune', 'horns', gain=-2.2, pan=-0.12, send=0.35, human=0.010)
    vt = c.track('tune', 'vtrem', gain=-13, pan=-0.3, send=0.4)
    mb = c.track('tune', 'musicbox', gain=-9, pan=0.1, send=0.5, human=0.008)
    fl = c.track('tune', 'flute', gain=-11, pan=0.5, send=0.95)
    # 1-10
    sing(oo, b(BARS, 4), "G4:2", 88)
    sing(oo, b(1), HUG + "Ab4:2 G4:2\\ G4:2 " + SINK, [(0, 98), (18, 100), (26, 88), (30, 102), (48, 94), (60, 80)], lean=0.05, vib=22)
    sing(wh, b(6), up(SINK, -12), [(0, 60), (30, 50)], lean=0.08)
    sing(vc, b(6), REACH, [(0, 80), (24, 98), (30, 82)], legato=1.0, vib=44)
    # 11-15: the wrong note, and the scarf
    sing(vc, b(11), LEAN, [(0, 96), (14, 100), (30, 80)], legato=1.0, vib=44, lean=0.03)
    sing(fg, b(11), LEAN, [(0, 88), (14, 92), (30, 72)], lean=0.03)
    sing(cl, b(11), SCARF, [(0, 64), (23, 84), (30, 82), (42, 94), (58, 108)], legato=1.02)
    # 16-20: closing
    sing(oo, b(15, 4), "G4:2 " + HUG + "Ab4:4! G4:2", [(0, 82), (2, 92), (20, 98), (32, 106)], lean=0.03, vib=22)
    sing(vc, b(16), CLOSE, [(0, 80), (18, 92), (30, 108)], legato=1.0, vib=44)
    # 21-34: the leaps burst outwards
    sing(hn, b(20, 4), "G3:2! " + BURST + THRASH + SCREAM, [(0, 90), (2, 96), (32, 100), (62, 102), (86, 105)], legato=0.94, vib=12)
    sing(vc, b(20, 4) + 1, BURST + THRASH + CLAW, [(0, 90), (60, 98), (84, 100)], legato=0.94, vib=44)
    sing(fg, b(21), BURST, [(0, 96), (30, 102)], legato=0.94)
    sing(cl, b(26), THRASH + CLAW, [(0, 90), (54, 104)], legato=0.94)
    siren = "r:2 G5 Ab5! G5:2 "                                                       # there, there - turned inside out
    sing(oo, b(21), siren * 4 + "r:2 F#5 G5! F#5:2 " + up(siren, 4) * 4 + "r:2 A#5 B5! A#5:2 " + SCREAM, [(0, 55), (30, 59), (59, 64), (60, 84), (84, 94)], legato=0.96, vib=24)
    for bar in range(21, 35):
        for p in H[CH[bar - 1]][0]:
            vt.note(b(bar), 3.02 if bar < 34 else 1.9, n(p) + (12 if bar < 26 else 0), 80)
    vt.swell(b(21), b(35), 60, 124)
    # 35-39: out
    sing(oo, b(35), "E5:3 D5 G4:2 D5:3 C5 G4:2 C5:3 B4 G4:2 C5:3 Ab4 G4:2 G4:6\\", [(0, 78), (18, 86), (30, 70)], lean=0.06, vib=22)
    mb.line(b(35), "E6:1.5 D6:0.5 G5:1 D6:1.5 C6:0.5 G5:1 C6:1.5 B5:0.5 G5:1 C6:1.5 Ab5:0.5 G5:1", 66)
    fl.line(b(39, 1), LINNET, 80)
    # 40-44: bars 6-10 upside down
    sing(vc, b(40), up(SINK, -12).replace('C4:4 Bb3:2', 'C4:4 B3:2'), [(0, 100), (18, 96), (30, 80)], legato=1.0, vib=44)
    sing(cl, b(40), up(REACH, 12).replace('F5:4 E5:2', 'F5:6'), [(0, 60), (24, 76), (30, 66)], legato=1.0)  # that F is what the first E flat comes down from

    # ============================================================================================ base
    cb = c.track('base', 'contrabass', gain=-3, pan=0.25, send=0.25, human=0.010)
    tu = c.track('base', 'tuba', gain=-4, pan=0.15, send=0.25, human=0.010)
    bp = c.track('base', 'bpizz', gain=-4, pan=0.1, send=0.2)
    fg2 = c.track('base', 'bassoon', gain=-3.5, pan=-0.15, send=0.25, human=0.012)
    ch = c.track('base', 'choir', gain=-9, pan=-0.2, send=0.45, width=1.2, lo=180)
    pad = c.track('base', 'vaslow', gain=-12, pan=0.2, send=0.45, width=1.2, lo=180)
    hp = c.track('base', 'harp', gain=-9, pan=-0.45, send=0.4)
    BASS = [
        "C3:3 G2 C3:2 Bb2:3 F2 Bb2:2 Ab2:3 Eb2 Ab2:2 G2:3 D2 G2:2 Ab2:4/ Bb2:2 ",
        "C3:3 G2 C3:2 B2:3 G2 B2:2 Bb2:3 G2 Bb2:2 A2:3 F2 A2:2 Ab2:4 G2:2 ",
        "F2:3 C2 F2:2 Eb2:3 C2 Eb2:2 Db2:3 Ab1 Db2:2 C2:3 G1 C2:2 Db2:4/ Db2:2 ",
        "C2:3 G1 C2:2 Bb1:3 D2 Bb1:2 A1:3 C2 A1:2 G1:3 D2 G1:2 Ab1:4/ G1:2! ",
        "C3:3! G2 C3:2 B2:3! G2 B2:2 Bb2:3! G2 Bb2:2 Ab2:3! F2 Ab2:2 F#2:4!/ F#2:2 ",
        "E3:3! B2 E3:2 D#3:3! B2 D#3:2 D3:3! B2 D3:2 C3:3! A2 C3:2 A#2:4!/ A#2:2 ",
        "G#2:3! D#2 G#2:2 G2:3! D#2 G2:2 F#2:3! D#2 F#2:2 E2:4! r:2 ",
        "", "C3:3 G2 C3:2 B2:3 G2 B2:2 Bb2:3 G2 Bb2:2 A2:3 F2 A2:2 Ab2:4 G2:2 ",
    ]
    lv = [(66, 72), (74, 78), (76, 80), (80, 94), (98, 102), (100, 104), (104, 108), (0, 0), (62, 74)]
    t = 0
    for k, (seq, (v0, v1)) in enumerate(zip(BASS, lv)):
        L = len(PHRASES[k]) * 3
        if seq:
            deep = lambda q: k not in (2, 3) and q[0] != 'r' and n(TOK.match(q)[1]) - 12 >= 28  # an octave under the tuba, until the tuba itself has gone down there
            low = ' '.join(up(q, -12) if deep(q) else q for q in seq.split())
            sing(cb, t, low, [(0, v0), (24, v1)], legato=0.9, vib=10)
            if k:
                sing(tu, t, seq, [(0, v0), (24, v1)], legato=0.86, vib=0)
            for s, d, p in notes_of(seq, t):
                bp.note(s, d * 0.8, p if p >= 36 else p + 12, (v0 + 14) * (1 if (s - t) % 3 < 0.01 else 0.8))
        else:
            for j, p in enumerate(['C2', 'B1', 'A1', 'Ab1', 'G1']):
                sing(cb, t + j * 3, f"{p}:5", 62, vib=10)
        t += L
    # there, there
    for bar in (1, 2, 3, 4, 6, 7, 8, 40, 41, 42):
        sing(fg2, b(bar, 2), "Ab3:2 G3:2\\", 78 if bar < 6 else 72 if bar < 10 else 66)
    sing(fg2, b(9, 2), "G3:2 F3:2", 70)
    sing(fg2, b(43, 2), "G3:2 F3:2", 62)
    # the breathing of it: two breaths to a phrase, one to a bar when it is alarmed
    for i, q in enumerate(CH):
        for k, name in enumerate(q.split()):
            s, d = i * 3 + 2 * k, 3 if ' ' not in q else (1 if k else 2)
            for p in H[name][0]:
                ch.note(s, d + 0.03, p, 70)
                pad.note(s, d + 0.03, p, 62)
    for tr, lo, hi in ((ch, 52, 96), (pad, 58, 100)):
        tr.breathe(0, b(16), 7.5, lo, hi)
        tr.swell(b(16), b(21), lo, 108)
        tr.breathe(b(21), b(34), 3, 92, 122)
        tr.swell(b(34), b(35) - 1, 118, 124)
        tr.swell(b(35) - 0.9, b(35), 30, 44)
        tr.breathe(b(35), end, 7.5, 44, 84)
    for j, f in enumerate((['C3', 'G3', 'E4', 'G4'], ['B2', 'G3', 'D4', 'G4'], ['A2', 'G3', 'C4', 'E4'], ['Ab2', 'F3', 'C4', 'F4'], ['G2', 'C4', 'E4', 'G4'])):
        for k, p in enumerate(f):
            hp.note(b(35 + j) + k * 0.5, 2.9 - k * 0.5, p, 70 - k * 4)
    # the heart, the hand, the buttons, the zip
    ev = []
    for bar in range(1, BARS + 1):
        t, loud = b(bar), 0.42 if bar <= 15 or bar >= 40 else 0.55 if bar <= 20 else 0.7
        if 35 <= bar <= 39:
            loud = 0.24
        if bar != 34:
            for e in (0, 1.5):
                ev += [(t + e, 'deep', loud, 0), (t + e + 0.31, 'deep', loud * 0.55, 0)]
        if bar <= 14 or bar >= 40:
            ev += [(t + 1, 'pat', 0.3, -0.12), (t + 2, 'pat', 0.24, 0.12)]
        phrase = bar if bar <= 5 else bar - 5
        if bar <= 10 and phrase < 5:
            ev += [(t + 3 - (phrase - k) * 0.25, 'thim', 0.12 + 0.03 * k, 0.4) for k in range(phrase)]
    ev += [(b(bar, 2), 'zipu', v, 0.2) for bar, v in ((5, 0.4), (10, 0.4), (15, 0.45), (20, 0.6), (44, 0.4))]
    ev += [(b(34, 4), 'zipd', 0.6, -0.2), (b(35, 1), 'swish', 0.4, 0.4), (b(37), 'ting', 0.25, 0.6), (b(39, 5), 'ting', 0.18, -0.5)]
    ev += [(b(38, 4) + k * 0.25, 'thim', 0.3, 0.4) for k in (0, 1, 2, 4)]                 # five buttons. One is missing
    c.perc('base', [(t, a, v * plan(t), q) for t, a, v, q in ev], gain=0, send=0.15)

    # ============================================================================================ drive: the Machine, in threes, against the three
    ma = c.track('drive', 'cfast', gain=-3.5, pan=0.3, send=0.14, human=0.004, lo=120)
    mp = c.track('drive', 'cpizz', gain=-6, pan=0.2, send=0.14, human=0.004, lo=120)
    va = c.track('drive', 'vafast', gain=-9, pan=-0.35, send=0.18, human=0.005, lo=170)
    lo = c.track('drive', 'bfast', gain=-6, pan=0.1, send=0.14, human=0.004)
    tb = c.track('drive', 'trombone', gain=-11, pan=0.4, send=0.3)
    tp = c.track('drive', 'timpani', gain=-4, pan=-0.1, send=0.35)
    cs = c.track('drive', 'castanets', gain=-6, pan=-0.5, send=0.2, human=0.004)
    for tr in (ma, va, lo):
        bow(tr, 0, 4500)
    for i, q in enumerate(CH):
        bar, t = i + 1, i * 3
        names = q.split()
        alarm, out = 21 <= bar <= 34, 35 <= bar <= 39
        at = lambda e: names[-1] if e >= 2 else names[0]  # two bars change chord on the third beat
        force = 58 if out else 78 if bar <= 10 else 84 if bar <= 20 else 96 if alarm else 72
        for g in range(4):  # four stitches of three semiquavers
            edge = g == 3 or (g == 0 and bar % 2)
            for k in range(3):
                e = g * 0.75 + k * 0.25
                if bar == 34 and e > 1.8:
                    continue
                p, v = H[at(e)][1][3 * edge + k], force * (1.0, 0.86, 0.7)[k]
                (mp if out else ma).note(t + e, 0.22, p, v)
                if not out and k == 0:
                    mp.note(t + e, 0.25, p, force)
                if alarm or 16 <= bar <= 20:
                    va.note(t + e, 0.22, n(p) + 12, v * 0.95)
            if 6 <= bar <= 15 or bar >= 40:
                for p in H[at(g * 0.75 + 0.5)][0]:
                    va.note(t + g * 0.75 + 0.5, 0.2, p, 66)
            if not out and (bar, g) != (34, 3):
                root = n(H[at(g * 0.75)][2].split()[0] + '2')
                lo.note(t + g * 0.75, 0.3, root if root >= 33 else root + 12, force * (1 if g % 2 == 0 else 0.8))
        root = n(H[names[0]][2].split()[0] + '2')
        if alarm:
            for e in ((0, 1.5) if bar < 34 else (0,)):
                low = root + (12 if root < 40 else 0)
                tb.chord(t + e, 0.4, [low, low + next(k for k in (7, 6, 8, 9) if (low + k) % 12 in {n(x + '4') % 12 for x in H[names[0]][2].split()})], 90)
                tp.note(t + e, 0.5, root if root >= 38 else root + 12, 96)
            for g in range(4 if bar < 34 else 3):
                cs.note(t + g * 0.75 + 0.5, 0.1, 'C5', 74)
                if g % 2:
                    cs.note(t + g * 0.75 + 0.25, 0.1, 'C5', 58)
        elif bar in (10, 15, 20, 44):
            for k in range(8):
                tp.note(t + 2 + k * 0.125, 0.15, 'Ab2' if bar == 15 else 'G2', 40 + k * (7 if bar == 20 else 4))
    tb.swell(0, 0.1, 100, 100)
    D = {'mach': (-0.25, 0.72), 'thump': (0, 0.85), 'pat': (0.15, 0.66), 'snip': (0.45, 0.55)}
    pat = []
    for bar in range(1, BARS + 1):
        if bar == 34:
            p = {'mach': 'x-ox-ox-....', 'thump': 'X..x..X.....', 'pat': '...x........', 'snip': '..o..o......'}
        elif 21 <= bar <= 33:
            p = {'mach': 'x-ox-ox-ox-o', 'thump': 'X..x..X..x.o', 'pat': '...x.....x..', 'snip': '..o..o..o..o'}
        elif 35 <= bar <= 39:
            p = {'mach': 'o--o--o--o--', 'thump': 'x.....x.....'}
        else:
            p = {'mach': 'x-ox-ox-ox-o', 'thump': 'X.....X.....' if bar <= 5 else 'X..o..X..o..', 'pat': '...x.....x..', 'snip': '..o.....o...' if bar <= 10 else '..o..o..o..o'}
        pat += grid(p, b(bar), 1, 3, D)
    c.perc('drive', [(t, a, v * plan(t), q) for t, a, v, q in pat], gain=0.3, send=0.08)
    return even_touch(c)


def notes_of(seq, t, unit=0.5):
    """(beat, beats, pitch) for every note of a line, for instruments that shadow it."""
    out, at = [], 0.0
    for q in seq.split():
        name, d, _ = TOK.match(q).groups()
        if name != 'r':
            out.append((t + at * unit, float(d or 1) * unit, n(name)))
        at += float(d or 1)
    return out


if __name__ == '__main__':
    c = build()
    r = c.render(workers=2)
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), {a: float(v) for a, v in spectrum(y).items()})
    y = c.crop(sum(r.values()))
    print('all', round(lufs(y), 1), round(c.seconds, 1), 's')
    balance(c)
