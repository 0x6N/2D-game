"""The Theatre (fight music). One whole evening on Tern Street in sixty-nine seconds, and somebody has left the trapdoor open.

6/8, two beats to the bar (112). 64 bars:
  1-8    Curtain up    A minor. Muted trumpet. The tune scans as a limerick: two long lines, two short, one to finish. It lifts its hat
                       (E4 | C5. B4: the Stitch) and takes a bow (E5 | G#4 A4: the Stitch upside down). The second bow is deeper.
  9-16   Same act      ... over the lament, chromatic, down the back stairs in the tuba: A G# G F# F E. B flat turns out to be a door.
  17-32  Star turn     D minor, l'istesso tempo: the beat stays, its thirds become fourths, and it is a tango. The violin's number is
                       Nell's Lullaby in too much rouge (A4 | F5. E5, with a shameless slide) over D C# C Bb A. She does not know the
                       last note either. She does a higher one, with a swoop, and people clap.
  33-40  Trapdoor      The cadential trill, the surest promise in music, is not kept. Silence; one button rolling; a small bird, where it
                       has no business being. Then, from under the stage, in three: the tune of the person who holds the strings.
  41-56  Grand finale  Both numbers at once, in D minor. This time the trill is allowed to land.
  57-64  Curtain calls A bow each while the bass walks D C Bb A G F E, all the way downstairs. The applause is a tin of buttons.
                       The next Stitch in that row is bar 1.
Stems: base (tuba, piano, bandoneon, castanets), tune (trumpet, violin, clarinet), drive (the Machine)."""
from lib import *
from themes import *
from perc import grid

BPM = 168  # quarter notes; a 6/8 bar is 3 quarters
BARS = 64
KEY = 'Am'
METER = 3
UPBEAT = 0.35  # seconds before bar 1 where the first room comes in: on the trumpet's upbeat, hat in hand
DOORS = [1, 17, 41]  # bars where a new room may come in (see render_all.doors). Nobody walks in through the trapdoor

# name: (tuba, [the middle of the piano])
V = {
    'Am': ('A2', ['A3', 'C4', 'E4']), 'Am/G': ('G2', ['A3', 'C4', 'E4']), 'E7': ('E2', ['G#3', 'B3', 'D4']), 'E7/G#': ('G#2', ['B3', 'D4', 'E4']),
    'F': ('F2', ['A3', 'C4', 'F4']), 'D7/F#': ('F#2', ['A3', 'C4', 'D4']), 'Dm/F': ('F2', ['A3', 'D4', 'F4']), 'Bb': ('Bb2', ['Bb3', 'D4', 'F4']),
    'A7': ('A2', ['G3', 'C#4', 'E4']), 'A7/C#': ('C#3', ['G3', 'A3', 'E4']), 'Dm': ('D3', ['A3', 'D4', 'F4']), 'Dm/C': ('C3', ['A3', 'D4', 'F4']), 'Dm/A': ('A2', ['A3', 'D4', 'F4']),
    'Gm': ('G2', ['G3', 'Bb3', 'D4']), 'Gm/Bb': ('Bb2', ['G3', 'Bb3', 'D4']), 'Gm/D': ('D3', ['G3', 'Bb3', 'D4']), 'C7': ('C3', ['G3', 'Bb3', 'E4']), 'C': ('C3', ['G3', 'C4', 'E4']),
    'Eb': ('Eb3', ['G3', 'Bb3', 'Eb4']), 'Em7b5': ('E2', ['G3', 'Bb3', 'D4']), 'G': ('G2', ['G3', 'B3', 'D4']), 'bird': ('A2', ['D4', 'E4', 'G4']),
}
CH = ['Am', 'E7/G# Am', 'F', 'E7', 'Am', 'Bb', 'E7', 'Am',
      'Am', 'E7/G# Am/G', 'D7/F# Dm/F', 'E7', 'Am', 'Bb', 'A7', 'A7',
      'Dm', 'A7/C# Dm/C', 'Bb', 'A7', 'Dm', 'Eb', 'A7', 'Dm D7/F#',
      'Gm', 'C7', 'F', 'Bb', 'Em7b5', 'A7', 'Dm/A', 'A7',
      'bird', 'bird', 'Dm', 'Gm/D', 'A7/C#', 'Dm', 'Gm/Bb', 'A7',
      'Dm', 'A7/C# Dm/C', 'Gm/Bb', 'A7', 'Dm', 'Eb', 'A7', 'Dm D7/F#',
      'Gm', 'C7', 'F', 'Bb', 'Em7b5', 'A7', 'Dm/A', 'A7',
      'Dm', 'C', 'Bb', 'Am', 'G', 'F', 'E7', 'E7']
CHORD_MAP = [[i * 3 + j * 1.5, sorted(set(n(p) % 12 for p in V[q][1] + [V[q][0]])), n(V[q][0]) % 12] for i, b in enumerate(CH) for j, q in enumerate(b.split())]

# ---------------------------------------------------------------- the players
# The 'Expr.' patches ignore velocity (their loudness is breath, CC2) and bowed sections speak 100 ms late.
# A band that shows off needs both put right, so these are the players' hands. cue_strings borrows them.
BREATH = dict(mute=29.2, tuba=29.2, horns=29.2, bassoon=29.2, trumpet=29.2, vfast=22, v2fast=22, vafast=24, cfast=24, bfast=22, vslow=22, v2slow=22, vaslow=24, cslow=24, bslow=22)  # dB per decade


def express(tr, base=96, front=1.6, swell=1.4, taper=2.5):
    """Turn each note's velocity into breath: a little front, a swell through anything long, a taper at the end of it."""
    k = BREATH.get(tr.inst, 33.3)
    cc = lambda x: int(max(10, min(127, base * 10 ** (x / k))))
    on = {}
    for t, d, p, v in tr.notes:
        a = on.get(round(t, 3), (0, 0))
        on[round(t, 3)] = (max(d, a[0]), max(v, a[1]))
    for t, (d, v) in sorted(on.items()):
        x = 40 * np.log10(v / 80)
        tr.cc.append((t - 0.03, 11, cc(x + front)))
        if d < 0.9:
            tr.cc.append((t + min(0.22, d * 0.5), 11, cc(x)))
        else:
            m = max(4, int(d * 5))
            for i in range(1, m + 1):
                u = i / m
                tr.cc.append((t + 0.1 + (d - 0.16) * u, 11, cc(x + swell * np.sin(np.pi * min(1, u * 1.15)) - taper * max(0, u - 0.8) * 5)))
    return tr


def tweak(tr, at, gen, val):
    """SoundFont NRPN: nudge one generator of the patch."""
    d = max(0, min(16383, 8192 + int(val)))
    tr.cc += [(at, 99, 120), (at, 98, gen), (at, 38, d & 127), (at, 6, d >> 7)]


def bite(tr, skip=3000, attack=0):
    """Start the sample a little way in (samples) and shorten its attack (timecents): the bow is on the string before the beat."""
    tweak(tr, 0, 0, skip)
    if attack:
        tweak(tr, 0.01, 34, attack)
    return tr


def slide(tr, t, frm, ms=140):
    """Portamento into the note at beat t from another pitch. The pedal comes off at once, or every legato after it would smear."""
    tr.cc += [(t - 0.09, 65, 127), (t - 0.09, 5, ms >> 7), (t - 0.09, 37, ms & 127), (t - 0.06, 84, n(frm)), (t + 0.07, 65, 0)]  # (before beat 0 is fine: it is the end of the last time round)


def tidy(c, gap=0.07):
    """A key can only be down once: a note still held when its own pitch is struck again takes the new one with it when it goes.
    So every repeated note is let go a moment early, round the corner of the loop too."""
    for tr in (tr for ts in c.stems.values() for tr in ts):
        out, last, first = [], {}, {}
        for t, d, p, v in sorted(tr.notes):
            i = last.get(p)
            if i is not None:
                a = out[i]
                if t - a[0] < 0.06:  # the same note twice at once: keep the longer and the louder
                    out[i] = (a[0], max(a[1], d), p, max(a[3], v))
                    continue
                out[i] = (a[0], min(a[1], t - gap - a[0]), p, a[3])
            last[p] = len(out)
            first.setdefault(p, t)
            out.append((t, d, p, v))
        for p, i in last.items():
            a = out[i]
            out[i] = (a[0], min(a[1], max(0.05, first[p] + c.beats - gap - a[0])), p, a[3])
        tr.notes = out
    return c


def play(tr, t, seq, vel=80, legato=0.94, shape=None, beats=None, up=0):
    """Track.line with barlines allowed, the beats counted, and an optional transposition in semitones."""
    seq = [q for q in seq.split() if q != '|']
    got = sum(float(q.split(':')[1].rstrip('~!.')) for q in seq)
    assert beats is None or abs(got - beats) < 1e-6, (t, got, beats)
    names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
    if up:
        seq = [q if q[0] == 'r' else '{}{}:{}'.format(names[(n(q.split(':')[0]) + up) % 12], (n(q.split(':')[0]) + up) // 12 - 1, q.split(':')[1]) for q in seq]
    return tr.line(t, seq, vel, legato, shape)


def bar(b):
    return (b - 1) * METER


def sing(tr, b, seq, *a, bars=None, **k):
    return play(tr, bar(b), seq, *a, beats=bars and bars * METER, **k)


def arch(lo=0.92, hi=1.08, top=0.62):
    return lambda x: lo + (hi - lo) * np.sin(np.pi / 2 * x / top) if x < top else hi - (hi - lo) * 0.7 * (x - top) / (1 - top)


def rise(lo, hi):
    return lambda x: lo + (hi - lo) * x


# ---------------------------------------------------------------- the material
# The hook: long line, long line, short, short, finish. A dot is a bow; the gap after it is the castanets'.
LONG1 = "C5:1! B4:0.5 A4:0.5 B4:0.5 C5:0.5 | E5:1! G#4:0.5 A4:0.5. r:0.5 F4:0.5"
LONG2 = "D5:1! C5:0.5 A4:0.5 C5:0.5 D5:0.5 | F5:1! G#4:0.5 B4:0.5. r:0.5 E4:0.5"
SHORT1 = "C5:0.5! B4:0.5. A4:0.5. E5:0.5!. r:0.5 F4:0.5"
SHORT2 = "D5:0.5! C5:0.5. Bb4:0.5. F5:0.5!. r:0.5 F5:0.5"
FINISH = "E5:0.5 F5:0.5 E5:0.5 D5:0.5 B4:0.5 G#4:0.5 | A4:1! r:1.5 E4:0.5"
# Same act, second house: the runs have acquired a turn.
LONG1T = "C5:1! B4:0.5 A4:0.25 G#4:0.25 A4:0.25 B4:0.25 C5:0.5 | E5:1! G#4:0.5 A4:0.5. r:0.5 F4:0.5"
LONG2T = "D5:1! C5:0.5 A4:0.25 G#4:0.25 A4:0.25 C5:0.25 D5:0.5 | F5:1! G#4:0.5 B4:0.5. r:0.5 E4:0.5"

# The violin's number, as a tango (four to the beat) ...
TANGO1 = "F5:2.25! E5:0.375 D5:0.375 | E5:0.375 F5:0.75! E5:0.375 D5:0.75 A4:0.75 | D5:2.25! C5:0.375 Bb4:0.375 | C#5:0.375 D5:0.75! C#5:0.375 A4:1.5"
TANGO2 = "A5:2.25! G5:0.375 F5:0.375 | G5:0.375 Ab5:0.75! G5:0.375 F5:0.75 Eb5:0.75 | E5:0.75! G5:0.375 F5:0.375 E5:0.75 C#5:0.75 | A5:1.5! r:0.75 D5:0.75"
# ... and in the tenor for the finale, back in three, with its elbows in so that the trumpet can dance on top.
TENOR1 = "F4:2! E4:0.5 D4:0.5 | E4:0.5 F4:0.5! E4:0.5 D4:1 A3:0.5 | D4:2! C4:0.5 Bb3:0.5 | C#4:1 E4:0.5 G4:1.5"
TENOR2 = "A4:2! G4:0.5 F4:0.5 | Bb4:1! Ab4:0.5 G4:0.5 F4:0.5 Eb4:0.5 | E4:1! D4:0.5 C#4:1 E4:0.5 | F4:1.5 r:1.5"

# The Machine. Every chord as two Stitches: low, up a sixth, step down. Six to a bar they are a tarantella; eight to a bar they fall 3+3+2.
CELL = {
    'Am': ['E4 C5 B4', 'C4 A4 G4'], 'Am/G': ['C4 A4 G4', 'E4 C5 B4'], 'E7': ['G#4 E5 D5', 'B3 G#4 F4'], 'E7/G#': ['G#4 E5 D5', 'B3 G#4 F4'], 'F': ['A4 F5 E5', 'C4 A4 G4'],
    'D7/F#': ['F#4 D5 C5', 'A4 F#5 E5'], 'Dm/F': ['F4 D5 C5', 'A4 F5 E5'], 'Bb': ['F4 D5 C5', 'D4 Bb4 A4'], 'A7': ['C#4 A4 G4', 'G4 E5 D5'], 'A7/C#': ['G4 E5 D5', 'C#4 A4 G4'],
    'Dm': ['A4 F5 E5', 'F4 D5 C5'], 'Dm/C': ['F4 D5 C5', 'A4 F5 E5'], 'Dm/A': ['A4 F5 E5', 'F4 D5 C5'], 'Gm': ['Bb4 G5 F5', 'D4 Bb4 A4'], 'Gm/Bb': ['Bb4 G5 F5', 'D4 Bb4 A4'], 'Gm/D': ['D4 Bb4 A4', 'Bb4 G5 F5'],
    'C7': ['G4 E5 D5', 'E4 C5 Bb4'], 'Eb': ['Bb4 G5 F5', 'G4 Eb5 D5'], 'Em7b5': ['G4 E5 D5', 'D4 Bb4 A4'],
}
# ... and the lullaby's own row of them, in the lullaby's own place, one to a bar, going downstairs. After the E comes bar 1.
ROW = ['A4 F5 E5', 'G4 E5 D5', 'F4 D5 C5', 'E4 C5 B4', 'D4 B4 A4', 'C4 A4 G4', 'B3 G#4 F4', 'B3 G#4 F4']


def build():
    c = Cue('theatre', BPM, BARS * METER, space='room', seed=11)
    assert len(CH) == BARS
    half = [(i * 3 + j * 1.5, 1.5 if ' ' in b else 3.0, q) for i, b in enumerate(CH) for j, q in enumerate(b.split())]
    at = lambda b: CH[b - 1].split()

    # ================================================================ base: the café band, which stays when the fight has gone
    tu = c.track('base', 'tuba', gain=-1.5, pan=0.12, send=0.16, human=0.008, lo=45)
    pf = c.track('base', 'piano', gain=-4.0, pan=-0.22, send=0.22, human=0.008, lo=60)
    bn = c.track('base', 'bandoneon', gain=-1.6, pan=0.3, send=0.28, human=0.010, lo=150)
    cs = c.track('base', 'castanets', gain=-11.0, pan=-0.45, send=0.2, human=0.005, lo=400)
    hc = c.track('base', 'harpsi', gain=-5.5, pan=0.2, send=0.6, human=0.008, lo=110)
    bite(tu, 1200)

    # --- tuba: a singer who happens to be the bass
    hab = lambda a, f, u: f"{a}:1.0 r:0.125 {f}:0.3 r:0.075 {u}:0.7 r:0.05 {f}:0.6 r:0.15"
    T = {
        1: "A2:0.9. r:0.6 E2:0.9. r:0.6 | G#2:1. r:0.5 A2:1. r:0.5 | F2:0.9. r:0.6 C3:0.9. r:0.6 | E2:0.9. r:0.6 B2:1. r:0.5",
        5: "A2:0.9. r:0.6 C3:0.9. r:0.6 | Bb2:0.9. r:0.6 F2:0.9. r:0.6 | E2:0.8. r:0.2 B2:0.8. r:0.2 G#2:0.8. r:0.2 | A2:1. r:0.5 E3:0.5. D3:0.5. B2:0.5.",
        9: "A2:1.4 E2:1 A2:0.6 | G#2:1.4 r:0.1 G2:1.4 r:0.1 | F#2:1.4 r:0.1 F2:1.4 r:0.1 | E2:1.4 r:0.1 B2:0.5. G#2:0.5. E2:0.5.",
        13: "A2:0.9. r:0.6 E2:0.9. r:0.6 | Bb2:0.9. r:0.6 D3:0.9. r:0.6 | A2:1. r:0.5 C#3:0.5. E3:0.5. C#3:0.5. | A2:0.7! r:2.3",
        17: ' '.join([hab('D3', 'A2', 'D3'), "C#3:1.0 r:0.125 E3:0.3 r:0.075 C3:0.7 r:0.05 A2:0.6 r:0.15", hab('Bb2', 'F2', 'Bb2'), hab('A2', 'E2', 'A2')]),
        21: ' '.join([hab('D3', 'A2', 'F2'), hab('Eb3', 'Bb2', 'G2'), hab('A2', 'E3', 'C#3'), "D3:1.0 r:0.125 A2:0.3 r:0.075 F#2:0.7 r:0.05 A2:0.6 r:0.15"]),
        25: ' '.join([hab('G2', 'D3', 'Bb2'), hab('C3', 'G2', 'E2'), hab('F2', 'C3', 'A2'), hab('Bb2', 'F2', 'D3')]),
        29: "E2:0.7 r:0.05 G2:0.7 r:0.05 Bb2:0.7 r:0.05 E2:0.7 r:0.05 | A2:0.7 r:0.05 C#3:0.7 r:0.05 E3:0.7 r:0.05 A2:0.7 r:0.05 | " + ' '.join(["A2:0.5 r:0.25"] * 8),
        35: "D2:0.6 r:2.4 | D2:0.6 r:2.4 | C#2:0.6 r:2.4 | D2:0.6 r:2.4",
        39: "G2:0.9 r:0.1 A2:0.9 r:0.1 Bb2:0.9 r:0.1 | C#3:0.5. D3:0.5. E3:0.5. F3:0.5. G3:0.5. A2:0.5.",
        41: "D3:0.9. r:0.6 A2:0.9. r:0.6 | C#3:1. r:0.5 C3:1. r:0.5 | Bb2:0.9. r:0.6 G2:0.9. r:0.6 | A2:0.9. r:0.6 E3:0.5. C#3:0.5. A2:0.5.",
        45: "D3:0.9. r:0.6 F3:0.9. r:0.6 | Eb3:0.9. r:0.6 Bb2:0.9. r:0.6 | A2:0.8. r:0.2 E3:0.8. r:0.2 C#3:0.8. r:0.2 | D3:1. r:0.5 F#2:0.5. A2:0.5. D3:0.5.",
        49: "G2:1.4 r:0.1 Bb2:1 D3:0.5 | C3:1.4 r:0.1 G2:1 E2:0.5 | F2:1.4 r:0.1 A2:1 C3:0.5 | Bb2:1.4 r:0.1 F2:1 D2:0.5",
        53: "E2:1.4 r:0.1 G2:1 Bb2:0.5 | A2:1.4 r:0.1 C#3:1 E3:0.5 | " + ' '.join(["A2:0.5 r:0.25"] * 8),
        57: "D3:1! r:2 | C3:1! r:2 | Bb2:1! r:2 | A2:1! r:0.5 A2:0.5. B2:0.5. A2:0.5. | G2:1! r:2 | F2:1! r:2 | B2:1! D#2:0.5 E2:0.6 r:0.9 | E2:0.5! r:1 E2:0.5! r:1",
    }
    for b, s in T.items():
        sing(tu, b, s, 84, legato=0.96)
    tu.note(bar(33), 1.1, 'E1', 92)  # the floor opens
    slide(tu, bar(33), 'A2', 420)
    for b, f in ((17, 'A2'), (21, 'A2'), (25, 'D2')):
        slide(tu, bar(b), f, 90)
    express(tu, front=2.0, swell=0.8)

    # --- piano: oom-pah, stride, and remarks
    def pah(t0, q, times, vel=66, dur=0.26, up=0, few=None):
        ch = [n(p) + up for p in V[q][1]]
        for k, e in enumerate(times):
            pf.chord(t0 + e, dur, ch if not few else ch[-few:], vel - (8 if k % 2 else 0))
    for t, d, q in half:
        b = int(t // 3) + 1
        v = [n(p) for p in V[q][1]]
        if b == 7:
            pah(t, q, [0.5, 1.5, 2.5], 72)  # hemiola: three in the time of two, like every cadence in Spain
        elif b <= 8:
            pah(t, q, [1.0] if d == 1.5 else [1.0, 2.5], 68)
        elif b <= 14:
            pah(t, q, [0.5, 1.0] if d == 1.5 else [0.5, 1.0, 2.0, 2.5], 66)
        elif b == 15:
            pah(t, q, [0.5, 1.0, 1.5], 72)
        elif b == 16:
            pf.chord(t, 0.4, v + [n('A4')], 92)
        elif b <= 24:
            pah(t, q, [0.75] if d == 1.5 else [0.75, 2.25], 66, 0.3)
            if d == 3:
                pf.chord(t + 1.125, 0.3, v[:2], 58)
        elif b <= 30:
            for k, p in enumerate([v[0], v[1], v[2], v[0] + 12, v[1] + 12, v[0] + 12, v[2], v[1]]):
                pf.note(t + k * 0.375, 0.5, p, 58 + (8 if k in (0, 3, 6) else 0) + (b - 25) * 2)
        elif b <= 32:
            for k in range(16):
                pf.note(t + k * 0.1875, 0.2, [v[0], v[2], v[1], v[0] + 12][k % 4], 50 + (b - 31) * 16 + k)
        elif 41 <= b <= 48:
            if b == 47:
                pah(t, q, [0.5, 1.5, 2.5], 74, 0.26, up=12)
            else:
                pah(t, q, [0.5, 1.0] if d == 1.5 else [0.5, 1.0, 2.0, 2.5], 60, 0.2, up=24 if b < 45 else 12, few=2 if b < 45 else None)
        elif 49 <= b <= 54:
            pah(t, q, [0.5, 1.0, 2.0, 2.5], 70)
            pf.note(t, 0.3, ('G5', 'G5', 'A5', 'F5', 'G5', 'G5')[b - 49], 64)
        elif 55 <= b <= 56:
            for k in range(12):
                pf.note(t + k * 0.25, 0.25, [v[0], v[2], v[1], v[0] + 12][k % 4], 58 + (b - 55) * 14 + k)
        elif b >= 57:
            pf.chord(t, 0.45, v + [v[0] + 12], 92)
            pf.note(t, 0.45, n(V[q][0]) - 12, 84)
    pf.chord(bar(64) + 1.5, 0.45, ['G#3', 'B3', 'D4', 'G#4'], 96)
    # remarks from the pianist, always when somebody else has stopped
    sing(pf, 4, "r:1.5 D5:0.25 B4:0.25 G#4:0.5. r:0.5", 70)
    sing(pf, 8, "r:1 E5:0.25 A5:0.25 C6:0.5. B5:0.5. r:0.5", 74)
    sing(pf, 12, "r:1.5 B5:0.25 G#5:0.25 E5:0.5. r:0.5", 70)
    sing(pf, 20, "r:1.5 E5:0.375 G5:0.375 Bb5:0.375 A5:0.375", 66)
    sing(pf, 24, "r:1.5 F#5:0.375 A5:0.375 C6:0.375 A5:0.375", 68)
    gl = [p for p in range(n('D6'), n('D3') - 1, -1) if p % 12 in (0, 2, 4, 5, 7, 9, 11)]  # his elbow: all the white keys, going down
    for k, p in enumerate(gl):
        pf.note(bar(33) + 0.06 + 1.3 * k / len(gl), 0.12, p, 92 - 2 * k)
    sing(pf, 61, "D6:0.25! B5:0.25 G5:0.25 F5:0.25 D5:0.25 B4:0.25 G4:0.25 B4:0.25 D5:0.25 F5:0.25 G5:0.25 B5:0.25", 84)  # his own curtain call

    # --- bandoneon: the inner voice, which has seen it all before
    sing(bn, 1, "E4:3 | D4:1.5 C4:1.5 | C4:2 A3:1 | B3:1.5 G#3:1.5 | A3:1.5 C4:1.5 | D4:2 Bb3:1 | D4:1 E4:1 D4:1 | C4:1.5 A3:1.5", 68, legato=1.0, bars=8)
    for t, d, p in [(24, 2.85, 'C4 E4'), (27, 1.42, 'D4 E4'), (28.5, 1.42, 'C4 E4'), (30, 1.42, 'C4 D4'), (31.5, 1.42, 'A3 D4'), (33, 1.42, 'B3 D4'), (34.5, 1.42, 'G#3 D4'), (36, 2.85, 'A3 C4'), (39, 2.85, 'Bb3 D4'),
                    (42, 0.42, 'G3 C#4'), (42.5, 0.42, 'G3 D4'), (43, 0.42, 'G3 E4'), (43.5, 1.2, 'C#4 E4 G4'), (45, 0.4, 'G3 C#4 E4')]:
        bn.chord(t, d, p.split(), 92 if t == 45 else 64)
    sing(bn, 17, "r:0.75 D4:0.375 E4:0.375 F4:0.75 A4:0.75 | G4:1.5 F4:1.5 | r:0.75 Bb3:0.375 C4:0.375 D4:0.75 F4:0.75 | E4:1.5 G4:0.375 F4:0.375 E4:0.375 C#4:0.375", 70, legato=0.96, bars=4)
    sing(bn, 21, "r:0.75 D4:0.375 E4:0.375 F4:0.75 A4:0.75 | Bb4:1.5 G4:1.5 | G4:1.5 E4:0.75 C#4:0.75 | F4:1.5 F#4:0.75 A4:0.75", 72, legato=0.96, bars=4)
    for b in range(25, 31):
        for k in range(4):
            bn.chord(bar(b) + k * 0.75, 0.34, V[at(b)[0]][1], (84, 64, 76, 64)[k] + (b - 25) * 2)
    for b, p, v in [(31, 'A3 D4 F4', 74), (32, 'G3 C#4 E4', 92), (39, 'G3 Bb3 D4', 60), (40, 'G3 C#4 E4', 84)]:
        bn.chord(bar(b), 2.88, p.split(), v)
    sing(bn, 41, f"{TENOR1} | {TENOR2.replace('r:1.5', 'F#4:1.5')}", 76, legato=0.98, bars=8)  # when the fight is over this is who still remembers the tune
    for b in range(49, 57):
        bn.chord(bar(b), 2.85, V[at(b)[0]][1], 70 + (b - 49) * 3)
    for b in range(57, 63):
        bn.chord(bar(b), 0.5, V[at(b)[0]][1], 92)
    for t, d, p, v in [(bar(63), 1.4, 'B3 D4 E4', 74), (bar(63) + 1.5, 1.4, 'G#3 B3 D4', 70), (bar(64), 0.4, 'G#3 D4 E4', 92), (bar(64) + 1.5, 0.4, 'G#3 B3 D4', 92)]:
        bn.chord(t, d, p.split(), v)
    alone = {}
    for t, *_ in bn.notes:
        alone[round(t, 3)] = alone.get(round(t, 3), 0) + 1
    bn.notes = [(t, d, p, v * 10 ** (-uneven_breath('bandoneon', p, d * 60 / BPM) / 40) if alone[round(t, 3)] == 1 else v) for t, d, p, v in bn.notes]  # (`express` makes 40 dB of ten times the velocity)
    express(bn, base=76, front=1.4, swell=1.2)

    # --- under the stage: a harpsichord, a waltz, in three. Nobody is supposed to be able to hear.
    for b, bass, ch in [(35, 'D3', 'F3 A3 D4'), (36, 'D3', 'G3 Bb3 D4'), (37, 'C#3', 'G3 A3 E4'), (38, 'D3', 'F3 A3 D4')]:
        hc.note(bar(b), 0.8, bass, 70)
        hc.chord(bar(b) + 1, 0.4, ch.split(), 56)
        hc.chord(bar(b) + 2, 0.4, ch.split(), 50)
    sing(hc, 34, "r:2 A4:0.5 A4:0.5 | F5:2 E5:1 | Bb5:2 A5:1 | C#5:1.5 D5:0.5 E5:1 | D5:2 r:1", 68, legato=0.98, bars=5)

    # --- castanets: high (right hand), low (left), a third apart (the patch is tuned a fifth of a semitone to the key)
    HI, LO = 'G5', 'C4'

    def click(b0, bars, hi, lo='', vel=70):
        for b in range(b0, b0 + bars):
            for p, s in ((HI, hi), (LO, lo)):
                for i, ch in enumerate(s):
                    if ch in 'Xxo-':
                        cs.note(bar(b) + i * 3 / len(s), 0.1, p, vel * {'X': 1.25, 'x': 1.0, 'o': 0.8, '-': 0.62}[ch])

    def rattle(t, dur, step, v0, v1):
        k = int(round(dur / step))
        for i in range(k):
            cs.note(t + i * step, 0.1, HI if i % 2 else LO, v0 + (v1 - v0) * i / k)
    click(1, 8, '..o..o', 'x..x..', 62)
    for b in (2, 4, 5, 6, 10, 12, 42, 44, 45, 46):
        for e, v in ((2.0, 78), (2.25, 92)):
            cs.note(bar(b) + e, 0.1, HI, v)
    click(8, 1, '......xxxxX.', '', 66)
    click(9, 6, '.xo.xo', 'x..x..', 64)
    click(15, 1, 'x.xxxx', 'x..x..', 74)
    click(16, 1, 'X..xxxx.', 'x...x...', 86)  # alone: the beat stays, its thirds become fourths
    click(17, 8, 'x..xx.x.', 'x...x...', 66)
    for b in (18, 20, 22, 24):
        rattle(bar(b) + 2.625, 0.375, 0.125, 58, 82)
    click(25, 6, 'x.xxx.xx', 'x...x...', 72)
    rattle(bar(31), 6, 0.1875, 44, 98)
    rattle(bar(39) + 1.5, 4.5, 0.25, 36, 98)
    click(41, 8, 'x.ox.o', 'x..x..', 70)
    click(49, 6, 'xooxoo', 'x..x..', 76)
    rattle(bar(55), 6, 0.25, 54, 104)
    click(57, 5, 'X.....', 'X.....', 84)
    for k, (e, v) in enumerate([(0, 100), (0.5, 60), (0.75, 66), (1.0, 72), (1.25, 78), (1.5, 96), (2.0, 64), (2.125, 68), (2.25, 74), (2.375, 80), (2.5, 88), (2.75, 96)]):
        cs.note(bar(62) + e, 0.1, HI if k % 2 else LO, v)  # and theirs
    click(63, 1, 'x..x..', 'x..x..', 70)
    click(64, 1, 'X..X..', 'X..X..', 84)

    tab = {'thim': (0.35, 0.34), 'snipo': (-0.4, 0.30), 'pat': (0.15, 0.4)}
    ev = grid({'thim': '..o..o', 'pat': '...o..'}, 0, 8, 3, tab) + grid({'thim': '.xo.xo', 'pat': '...x..'}, 24, 6, 3, tab)
    ev += grid({'snipo': '..x...x.', 'pat': '....x...'}, bar(17), 14, 3, tab) + grid({'thim': '.xo.xo', 'pat': '...x..'}, bar(41), 14, 3, tab)
    ev += [(bar(b) + e, 'thim', 0.16, 0.4) for b in range(35, 39) for e in (1, 2)]
    ev += [(bar(33) - 0.67, 'tape', 0.55, 0.1), (bar(33), 'spooll', 0.8, 0.0), (bar(33) + 2.0, 'deep', 0.55, 0.0)]
    ev.append((bar(64) + 1.95, 'zipu', 0.4, -0.2))  # curtain up, every time round
    r, gap = bar(33) + 2.25, 0.42  # one button, rolling away and settling
    for k in range(9):
        ev.append((r, 'spoolh', 0.34 * 0.88 ** k, -0.3 + 0.11 * k))
        r, gap = r + gap, gap * 0.72
    c.perc('base', ev, gain=-3)

    # ================================================================ tune: the acts
    tp = c.track('tune', 'mute', gain=0.8, pan=-0.12, send=0.26, human=0.008, lo=170, hi=6000)
    vn = c.track('tune', 'violin', gain=-1.0, pan=-0.3, send=0.36, human=0.012, lo=170)
    cl = c.track('tune', 'clarinet', gain=-3.5, pan=0.24, send=0.3, human=0.010, lo=140)
    fl = c.track('tune', 'flute', gain=-6, pan=0.5, send=0.8, lo=500)
    ec = c.track('tune', 'flute', gain=-17, pan=-0.7, send=1.0, lo=500)
    st = c.track('tune', 'v2slow', gain=-14, pan=-0.2, send=0.5, width=1.2, lo=200)
    bite(vn, 3500, 1500)
    bite(cl, 1500)
    grace = lambda tr, t, p, v: tr.note(t - 0.12, 0.11, p, v)

    # --- trumpet
    tp.note(bar(64) + 2.5, 0.42, 'E4', 74)
    sing(tp, 1, f"{LONG1} | {LONG2}", 84, shape=arch(0.92, 1.06), bars=4)
    sing(tp, 5, f"{SHORT1} | {SHORT2} | {FINISH}", 84, shape=arch(0.94, 1.08), bars=4)
    sing(tp, 9, f"{LONG1T} | {LONG2T}", 88, shape=arch(0.92, 1.08), bars=4)
    sing(tp, 13, "C5:0.5! B4:0.5. A4:0.5. E5:0.5!. r:1 | r:3 | E5:0.5 F5:0.5 G5:0.5 A5:0.5!. r:1 | A5:0.5!. r:2.5", 90, bars=4)
    tp.note(bar(40) + 2.5, 0.42, 'A4', 80)
    sing(tp, 41, f"{LONG1} | {LONG2}", 88, shape=arch(0.94, 1.08), bars=4, up=5)
    sing(tp, 45, f"{SHORT1} | {SHORT2} | E5:0.5 F5:0.5 E5:0.5 D5:0.5 B4:0.5 G#4:0.5 | A4:1! r:2", 90, bars=4, up=5)
    for b, p in ((2, 'D#5'), (4, 'E5'), (10, 'D#5'), (12, 'E5'), (42, 'G#5'), (44, 'A5'), (57, 'G#5')):
        grace(tp, bar(b), p, 84)  # into every bow, a crushed note: greasepaint
    for b, f in ((9, 'E4'), (41, 'A4')):
        slide(tp, bar(b), f, 60)
    sing(tp, 49, "r:0.5 D5:0.5! C5:0.5. Bb4:0.5. G5:0.5!. r:0.5 | r:0.5 E5:0.5! D5:0.5. C5:0.5. G5:0.5!. r:0.5 | r:0.5 C5:0.5! Bb4:0.5. A4:0.5. F5:0.5!. r:0.5 | r:0.5 D5:0.5! C5:0.5. Bb4:0.5. F5:0.5!. r:0.5", 80, bars=4)
    sing(tp, 53, "r:0.5 Bb4:0.5! A4:0.5. G4:0.5. E5:0.5!. r:0.5 | r:0.5 C#5:0.5! Bb4:0.5. A4:0.5. G5:0.5!. r:0.5 | F5:0.5! E5:0.5 F5:0.5 A5:0.5! F5:0.5 A5:0.5 | G5:0.5! E5:0.5 G5:0.5 Bb5:0.5! A5:0.5 G5:0.5", 82, shape=rise(0.95, 1.12), bars=4)
    sing(tp, 57, "A5:1! C#5:0.5 D5:0.5. r:1 | r:3 | r:3 | E5:1! G#4:0.5 A4:0.5. r:1", 92, bars=4)
    sing(tp, 64, "E5:0.5!. r:1 E5:0.5!. r:1", 88)

    # --- violin
    vn.note(bar(16) + 2.25, 0.72, 'A4', 78)
    sing(vn, 17, TANGO1, 84, legato=0.98, shape=arch(0.95, 1.05), bars=4)
    sing(vn, 21, TANGO2, 88, legato=0.98, shape=arch(0.95, 1.05), bars=4)
    sing(vn, 25, "Bb5:1.875! A5:0.375 G5:0.375 A5:0.375 | Bb5:0.375 A5:0.75! G5:0.375 E5:0.75 C5:0.75 | A5:1.875! G5:0.375 F5:0.375 G5:0.375 | A5:0.375 G5:0.75! F5:0.375 D5:0.75 Bb4:0.75", 90, legato=0.98, shape=arch(0.94, 1.06), bars=4)
    sing(vn, 29, "G5:1.125! F5:0.375 E5:0.75 D5:0.75 | C#5:0.75 E5:0.75 G5:0.75 Bb5:0.75 | D6:2.25! C#6:0.375 D6:0.375", 90, legato=0.98, shape=rise(0.94, 1.12), bars=3)
    for b, f in ((17, 'A4'), (21, 'A4'), (24, 'C#5'), (25, 'D5'), (27, 'C5'), (29, 'Bb4'), (31, 'Bb5')):
        slide(vn, bar(b), f, 150)

    def shake(t, dur, a, z, v0, v1, step):
        k = int(round(dur / step))
        for i in range(k):
            vn.note(t + i * step, step * 1.02, z if i % 2 else a, v0 + (v1 - v0) * i / k)
    shake(bar(32), 2.25, 'E6', 'F6', 74, 104, 0.1875)
    sing(vn, 32, "r:2.25 D6:0.375 E6:0.375", 100)
    vn.note(bar(33), 1.1, 'G3', 84)  # through the floor, bow and all
    slide(vn, bar(33), 'F6', 430)
    vn.note(bar(40) + 2.5, 0.48, 'A3', 84)
    sing(vn, 41, TENOR1, 92, legato=0.98, bars=4)
    sing(vn, 45, TENOR2.replace('F4:1.5 r:1.5', 'F4:1.5 r:1 D5:0.5'), 92, legato=0.98, bars=4)
    slide(vn, bar(41), 'A3', 130)
    slide(vn, bar(43), 'A3', 110)
    sing(vn, 49, "Bb5:1.5! A5:0.5 G5:0.5 A5:0.5 | Bb5:0.5 A5:0.5! G5:0.5 E5:1 C5:0.5 | A5:1.5! G5:0.5 F5:0.5 G5:0.5 | A5:0.5 G5:0.5! F5:0.5 D5:1 Bb4:0.5", 94, legato=0.98, bars=4)
    sing(vn, 53, "G5:1.5! F5:0.5 E5:0.5 D5:0.5 | C#5:0.5 E5:0.5 G5:0.5 Bb5:1! C#6:0.5 | D6:1.5! C#6:0.5 D6:0.5 F6:0.5", 96, legato=0.98, shape=rise(0.96, 1.08), bars=3)
    for b, f in ((49, 'D5'), (51, 'C5'), (53, 'Bb4'), (55, 'A5')):
        slide(vn, bar(b), f, 130)
    shake(bar(56), 2.5, 'E6', 'F6', 84, 112, 0.1786)
    sing(vn, 56, "r:2.5 D6:0.25 E6:0.25", 108)
    vn.note(bar(57), 0.4, 'D6', 112)
    sing(vn, 59, "F6:1! A5:0.5 Bb5:0.5. r:1 | E6:1! G#5:0.5 A5:0.5. r:1", 96)
    slide(vn, bar(59), 'Bb5', 90)
    sing(vn, 64, "D6:0.5!. r:1 G#5:0.5!. r:1", 92)

    # --- clarinet
    sing(cl, 9, "r:1.5 E5:0.5 G#5:0.5 A5:0.5 | B5:1.5 C6:0.5 A5:0.5 E5:0.5 | A5:1.5 F5:0.5 A5:0.5 D6:0.5 | B5:1.5 G#5:0.5 B5:0.5 D6:0.5", 78, bars=4)
    sing(cl, 13, "C6:0.5. r:2 F3:0.5 | D4:0.5! C4:0.5. Bb3:0.5. F4:0.5!. r:0.5 A4:0.5 | G4:0.5 A4:0.5 Bb4:0.5 C#5:0.5!. r:1 | C#5:0.5!. r:2.5", 92, bars=4)
    sing(cl, 25, "D4:0.75 G4:0.75 Bb4:1.5 | Bb4:1.5 G4:0.75 E4:0.75 | C4:0.75 F4:0.75 A4:1.5 | Bb4:1.5 F4:0.75 D4:0.75", 84, legato=0.98, bars=4)
    sing(cl, 29, "E4:0.75 G4:0.75 Bb4:1.5 | A4:1.5 G4:0.75 E4:0.75 | F4:1.5 A4:0.75 D5:0.75 | G4:0.75 Bb4:0.75 C#5:0.75 E5:0.75", 86, legato=0.98, shape=rise(0.95, 1.2), bars=4)
    cl.note(bar(33), 1.2, 'D4', 84)
    slide(cl, bar(33), 'E5', 440)
    sing(cl, 34, "r:2 A3:0.5 A3:0.5 | F4:2 E4:1 | Bb4:2 A4:1 | C#4:1.5 D4:0.5 E4:1 | D4:2 r:1", 66, legato=1.0, bars=5)
    sing(cl, 39, "D4:0.5 G4:0.5 Bb4:0.5 D5:0.5 Bb4:0.5 G4:0.5 | A4:0.25 Bb4:0.25 C#5:0.25 D5:0.25 E5:0.25 F5:0.25 G5:0.25 A5:0.25 F6:1.4! r:2.6", 84, legato=0.98, shape=rise(0.72, 1.5), bars=3)
    slide(cl, bar(40) + 2, 'A5', 300)  # the last yard of the ladder is a smear
    sing(cl, 42, ' '.join(f"{TENOR1} {TENOR2}".replace('|', '').split()[3:]), 80, legato=0.98, bars=7)
    sing(cl, 49, "D5:1.5 C5:0.5 Bb4:0.5 C5:0.5 | D5:0.5 C5:0.5 Bb4:0.5 G4:1 E4:0.5 | C5:1.5 Bb4:0.5 A4:0.5 Bb4:0.5 | C5:0.5 Bb4:0.5 A4:0.5 F4:1 D4:0.5", 84, legato=0.98, bars=4)
    sing(cl, 53, "Bb4:1.5 A4:0.5 G4:0.5 Bb4:0.5 | A4:0.5 C#5:0.5 E5:0.5 G5:1 E5:0.5 | F5:1.5 E5:0.5 F5:0.5 A5:0.5 | C#6:3", 86, legato=0.98, shape=rise(0.95, 1.12), bars=4)
    sing(cl, 57, "D6:0.4! r:2.6 | G5:1! B4:0.5 C5:0.5. r:1 | r:3 | C6:1! E5:0.5 E5:0.5. r:1", 98, bars=4)
    sing(cl, 64, "B4:0.5!. r:1 B4:0.5!. r:1", 92)

    # --- strings, only where the violin's heart is involved
    for b, ch in [(25, 'G4 Bb4 D5'), (26, 'G4 Bb4 C5'), (27, 'F4 A4 C5'), (28, 'F4 Bb4 D5'), (29, 'G4 Bb4 D5'), (30, 'G4 A4 C#5'), (31, 'F4 A4 D5'), (32, 'G4 A4 C#5')]:
        for o in (0, 24):
            st.chord(bar(b + o), 2.98, ch.split(), 70)
    st.swell(bar(25), bar(29), 60, 88)
    st.swell(bar(29), bar(33) - 0.1, 88, 122)
    st.cc.append((bar(33), 11, 20))
    st.swell(bar(49), bar(57) - 0.1, 78, 122)

    # --- the bird, where it has no business being, and the empty stalls handing it back
    fl.line(bar(34) + 0.5, LINNET, 78)
    ec.line(bar(34) + 1.6, LINNET, 70)
    for tr in (tp, vn, cl, fl, ec):
        express(tr)

    # ================================================================ drive: the Machine
    xy = c.track('drive', 'xylo', gain=-5.5, pan=0.42, send=0.2, human=0.004, lo=300)
    va = c.track('drive', 'vafast', gain=-3.5, pan=-0.36, send=0.2, human=0.006, lo=170)
    ce = c.track('drive', 'cfast', gain=-4.5, pan=0.34, send=0.18, human=0.006, lo=90)
    lp = c.track('drive', 'grand', gain=-4.0, pan=-0.1, send=0.12, human=0.005)
    for tr in (va, ce):
        bite(tr, 2500, -2400)
        for b, v in ((1, 106), (9, 114), (16, 122), (17, 104), (25, 112), (29, 118), (31, 124), (39, 100), (40, 120), (41, 118), (49, 122), (57, 116), (63, 108)):
            tr.cc.append((bar(b) - 0.05, 11, v))
    for t, d, q in half:
        b = int(t // 3) + 1
        root, v = n(V[q][0]), [n(p) for p in V[q][1]]
        cells = [[n(p) for p in s.split()] for s in CELL.get(q, CELL['Am'])]
        beats = [0, 1.0] if d == 1.5 else [0, 1.0, 1.5, 2.5]
        if b <= 15:  # a skeleton on the xylophone, violas chugging; in the second house they change places
            six = (cells[0] + cells[1]) if d == 3 else cells[0]
            for k, p in enumerate(six):
                if b <= 8 or k % 3 == 0 or b in (12, 15):
                    xy.note(t + k * 0.5, 0.2, p + 12, 84 if k % 3 == 0 else 62)
                va.note(t + k * 0.5, 0.24, (v[1] if k % 3 else v[2]) if b <= 8 else (p if p < 77 else p - 12), 96 if k % 3 == 0 else 74)
            for k, e in enumerate(beats):
                ce.note(t + e, 0.3, root if root >= 45 else root + 12, 100 if k % 2 == 0 else 76)
        elif b == 16:
            for tr, p in ((va, 'E4'), (ce, 'A2'), (xy, 'A5'), (lp, 'A2')):
                tr.note(t, 0.35, p, 104)
        elif b <= 30:  # l'istesso tempo: the same cells, 3+3+2
            for k, p in enumerate((cells[0] + cells[1] + cells[0][:2]) if d == 3 else (cells[0] + cells[0][:1])):
                acc = k in (0, 3, 6)
                va.note(t + k * 0.375, 0.2, p if p < 77 else p - 12, 100 if acc else 70)
                if acc or b >= 25:
                    xy.note(t + k * 0.375, 0.2, p + 12, 74 if acc else 54)
            for e in ([0, 1.125, 2.25] if d == 3 else [0, 1.125]):
                lp.note(t + e, 0.32, root - 12, 92 if e == 0 else 80)
                lp.note(t + e, 0.32, root, 84 if e == 0 else 72)
            for e in ([0, 0.75, 1.5, 2.25] if d == 3 else [0, 0.75]):
                ce.note(t + e, 0.36, root if e in (0, 1.5) else v[0], 104 if e == 0 else 82)
            slide(ce, t, root - 5, 110)  # arrastre
        elif b <= 32:
            for k in range(8):
                va.note(t + k * 0.375, 0.24, v[k % 3], 84 + k)
                ce.note(t + k * 0.375, 0.24, root, 84 + k)
            for e in (0, 0.75, 1.5, 2.25):
                lp.note(t + e, 0.32, root - 12, 84 + (b - 31) * 10)
        elif 39 <= b <= 40:
            for k in range(12):
                va.note(t + k * 0.25, 0.2, v[k % 3], 66 + (b - 39) * 22 + k * 1.5)
                if b == 40:
                    ce.note(t + k * 0.25, 0.2, root, 70 + k * 3)
        elif 41 <= b <= 48:
            six = (cells[0] + cells[1]) if d == 3 else cells[0]
            for k, p in enumerate(six):
                xy.note(t + k * 0.5, 0.2, p + 12, 88 if k % 3 == 0 else 64)
                if k % 3:
                    va.chord(t + k * 0.5, 0.22, [v[1] + 12, v[2] + 12], 92 if k % 3 == 1 else 76)
            for k, e in enumerate(beats):
                ce.note(t + e, 0.3, root, 104 if k % 2 == 0 else 80)
            for e in (0, 1.5)[:int(d / 1.5)]:
                lp.note(t + e, 0.4, root - 12, 88 if e == 0 else 78)
        elif 49 <= b <= 56:
            for k, p in enumerate(cells[0] + cells[1]):
                va.note(t + k * 0.5, 0.24, p if p < 77 else p - 12, 100 if k % 3 == 0 else 78)
                if b >= 53:
                    xy.note(t + k * 0.5, 0.2, p + 12, 86 if k % 3 == 0 else 66)
                ce.note(t + k * 0.5, 0.26, root if k % 3 == 0 else (root + 12 if root < 50 else root - 12), 104 if k % 3 == 0 else 74)
            for e in (0, 1.5):
                lp.note(t + e, 0.4, root - 12, 92)
        elif b >= 57:
            row = [n(p) for p in ROW[b - 57].split()]
            for k in range(6 if b < 64 else 4):
                xy.note(t + k * 0.5, 0.2, row[k % 3] + 12, 88 if k % 3 == 0 else 64)
                va.note(t + k * 0.5, 0.24, row[k % 3], 100 if k % 3 == 0 else 76)
            for e in (0, 0.5, 1.5, 2.0) if b < 64 else (0, 1.5):
                ce.note(t + e, 0.3, root, 104 if e in (0, 1.5) else 78)
            lp.note(t, 0.5, root - 12, 96)

    tb = {'mach': (-0.25, 0.5), 'thump': (0, 0.95), 'pat': (0.2, 0.6), 'snip': (0.45, 0.4)}
    dr = grid({'mach': 'x-ox-o', 'thump': 'x.....', 'pat': '...o..', 'snip': '.....o'}, 0, 8, 3, tb)
    dr += grid({'mach': 'x-ox-o', 'thump': 'X..x..', 'pat': '...x..', 'snip': '..o..o'}, bar(9), 7, 3, tb)
    dr += grid({'mach': 'o-o-o-o-', 'thump': 'X..x....', 'pat': '....o...', 'snip': '..o...o.'}, bar(17), 8, 3, tb)
    dr += grid({'mach': 'xoxoxoxo', 'thump': 'X..x..x.', 'pat': '....x...', 'snip': '..o...o.'}, bar(25), 6, 3, tb)
    dr += grid({'mach': 'xoxoxoxo', 'thump': 'x.x.x.x.'}, bar(31), 2, 3, tb)
    dr += [(bar(16), 'thump', 0.95, 0), (bar(33), 'zipd', 0.8, 0.0), (bar(33) + 2.0, 'deep', 0.9, 0.0)]
    dr += [(bar(b) + e, 'mach', 0.2 if e else 0.3, -0.4) for b in range(35, 39) for e in (0, 1, 2)]  # somebody down there is working a treadle
    dr += [(bar(39) + k * 0.25, 'mach', 0.12 + 0.016 * k, -0.25) for k in range(24)] + [(bar(40) + e, 'thump', 0.4 + 0.1 * e, 0) for e in (0, 0.5, 1.0, 1.5, 2.0, 2.5)]
    dr += grid({'mach': 'x-ox-o', 'thump': 'X..x..', 'pat': '...x.o', 'snip': '..o..o'}, bar(41), 8, 3, tb)
    dr += grid({'mach': 'xooxoo', 'thump': 'X..x.x', 'pat': '...x..', 'snip': '.oo.oo'}, bar(49), 8, 3, tb)
    dr += grid({'mach': 'x-o-.-', 'thump': 'X.....', 'pat': 'x.....'}, bar(57), 7, 3, tb)
    dr += [(bar(57) - 0.42, 'swish', 0.6, 0.3), (bar(57), 'btnl', 0.6, -0.3), (bar(57), 'btnl', 0.5, 0.4), (bar(57), 'ting', 0.35, 0.1)]  # nailed shut, this time
    dr += [(bar(64) + e, p, v, x) for e in (0, 1.5) for p, v, x in (('thump', 0.95, 0), ('pat', 0.6, 0.2))]
    dr += [(bar(b) + 2.0 + k * 0.125, 'btn', 0.22 + k * 0.05, -0.5 + k * 0.12) for b in (8, 15, 24, 48) for k in range(8)]
    c.perc('drive', dr, gain=-0.5, send=0.08)
    # the applause: the button tin, warmer each time, and half of it is there in the café too
    rng = np.random.default_rng(4)
    clap = [(bar(b) + 1.6 + rng.uniform(0, 1.3), 'btnl', (0.10 + 0.035 * (b - 57)) * rng.uniform(0.7, 1.2), rng.uniform(-0.9, 0.9)) for b in range(57, 63) for _ in range(6 + 2 * (b - 57))]
    c.perc('drive', clap, gain=1.0, send=0.3)
    c.perc('base', clap[::3], gain=-2.0, send=0.3)
    return tidy(c)


if __name__ == '__main__':
    c = build()
    r = c.render()
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), {a: float(b) for a, b in spectrum(y).items()})
    print('all', round(lufs(c.crop(sum(r.values()))), 1), round(c.seconds, 1), 's')
    balance(c)
