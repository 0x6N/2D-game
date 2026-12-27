"""Keepsake: somebody meant to throw this away. You turn it over, idly, and it turns out to be about you.

Bars 1-7, curiosity: the piano plays the Stitch (low note, up a sixth, down a step) as a small dry question, then its mirror image
(down a sixth, up a step) as the answer: the object turned over. Each time it is held to a different light - the top note stays B flat, the
other two sink by semitones (D Db C Cb).
Bar 8, caught: one D, alone. It should die away, and it does not. The viola was inside it.
Bars 9-17, the feeling: the same needle hole every time (D), a bigger leap every time - a sixth, a seventh, an octave - over a bass that walks
down from E flat without once turning back. The leading note F sharp ought to rise and finish the tune. It becomes G flat and sinks.
Bars 18-20, put back in the drawer: the bass goes on down, D Db C Cb, the same semitones the question was made of, into bar 1."""
from lib import *
from themes import *

BPM = 82
BARS = 20
KEY = 'Gm'
METER = 3
LUFS = -19.5

CH = [(0, 'Bb D F A', 'Bb'), (6, 'Bb Db F Ab', 'Bb'), (12, 'C E G Bb', 'E'), (15, 'B Eb Gb Bb', 'Eb'), (18, 'Bb Eb F Ab', 'F'), (21, 'Bb D F Ab', 'Bb'),
      (24, 'Eb G Bb D', 'Eb'), (27, 'Bb D F', 'D'), (30, 'C Eb G Bb', 'C'), (33, 'Bb D F A', 'Bb'), (36, 'A C Eb G', 'A'), (38, 'D F# A C', 'D'), (39, 'G Bb D', 'G'),
      (42, 'D F# A C', 'F#'), (45, 'Eb Gb Bb C', 'Eb'), (48, 'Bb D F', 'D'), (51, 'Bb Db F Ab', 'Db'), (54, 'C E G Bb', 'C'), (57, 'B Eb Gb Bb', 'B')]

TIME = [(0, 1.0), (4, 1.02), (5.5, 0.92), (6.5, 1.0), (10, 1.0), (11.5, 0.94), (12.5, 1.08), (17, 1.10), (18.5, 0.92), (20.5, 0.80), (21.5, 0.74), (23.5, 0.74), (24.5, 0.92),
        (28, 1.02), (34, 1.06), (36, 0.98), (38, 0.92), (40, 1.02), (43, 0.98), (45, 0.86), (47, 0.84), (49, 0.94), (52, 0.98), (56, 0.92), (58, 0.86), (59.9, 0.78)]


def _pace():
    ts = np.arange(0, BARS * METER, 0.5)
    r = np.interp(ts, *zip(*TIME))
    return ts, r * np.mean(1 / r)  # scaled so that the loop still lasts exactly beats * 60 / bpm


def _clock(beat):
    """Where a written beat really falls, in beats of the steady tempo (what the game counts in)."""
    ts, r = _pace()
    return float(np.interp(beat, np.append(ts, BARS * METER), np.append(0, np.cumsum(0.5 / r))))


pc = lambda s: n(s + '4') % 12
CHORDS_WRITTEN = [[t, sorted({pc(q) for q in c.split()} | {pc(b)}), pc(b)] for t, c, b in CH]
CHORD_MAP = [[round(_clock(t), 3), c, b] for t, c, b in CHORDS_WRITTEN]


def sing(tr, marks, lean=1.8, res=8):
    """Bow pressure. marks: (beat, dB) for the phrase; each long note also leans in and lets go."""
    ns = sorted(tr.notes)
    for i in range(int((max(a + d for a, d, *_ in ns) - ns[0][0] + 0.3) * res)):
        t = ns[0][0] - 0.2 + i / res
        g = np.interp(t, *zip(*marks))
        on = [(a, d) for a, d, *_ in ns if a - 0.1 <= t <= a + d and d >= 0.9]
        if on:
            a, d = on[-1]
            g += lean * (np.sin(np.pi * min(1, max(0, (t - a) / d) * 0.95 + 0.05)) - 0.7)
        tr.cc.append((max(0, t), 11, int(np.clip(96 * 10 ** (g / 33.3), 3, 124))))


def build():
    c = Cue('keepsake', BPM, BARS * METER, space='chamber', seed=6)
    ts, r = _pace()
    c.tempo = [(t + k * c.beats, BPM * v) for k in range(3) for t, v in zip(ts, r) if k < 2 or t < 16]

    rh = c.track('main', 'piano', gain=3.5, pan=-0.16, send=0.40, human=0.008, vel_human=3)
    lh = c.track('main', 'piano', gain=5.0, pan=-0.06, send=0.30, human=0.008, vel_human=3)
    va = c.track('main', 'viola', gain=0.0, pan=0.20, send=0.45, human=0.010, delay=-0.12)

    def cell(t, notes, v, last=1.1):
        for k, p in enumerate(notes.split()):
            rh.note(t + k * 0.5, last if k == 2 else 0.24, p, v + (6 if k == 2 else 0))

    # ------------------------------------------------------------ curiosity
    lh.note(0, 0.5, 'Bb1', 56)
    cell(0.5, 'D5 Bb5 A5', 62)
    cell(3.5, 'A4 C4 D4', 54)          # turned over
    lh.note(6, 0.5, 'Bb1', 54)
    cell(6.5, 'Db5 Bb5 Ab5', 60)       # in another light
    cell(9.5, 'Ab4 C4 Db4', 52)
    lh.note(12, 0.6, 'E2', 58)
    cell(12.5, 'C5 Bb5 G5', 64, 0.9)
    lh.note(15, 0.6, 'Eb2', 60)
    cell(15.5, 'B4 Bb5 Gb5', 66, 0.9)
    lh.note(18, 2.4, 'F2', 58)         # the lid
    rh.chord(18.12, 2.3, ['Ab3', 'Eb4', 'Bb4', 'F5'], 54, strum=0.12)
    rh.note(21, 3.4, 'D4', 66)         # one note
    # ------------------------------------------------------------ the feeling
    va.line(21.6, "D4:2.4", legato=1.0)
    va.line(24, "Bb4:2 A4:1 G4:1.5 F4:0.5 D4:1 C5:2 Bb4:1 A4:1.5 G4:0.5 D4:1 D5:2.5 C5:0.5 Bb4:1 A4:1 G4:1 A4:1.5 G4:0.5 F#4:4 F4:2 D4:0.9", legato=1.02)
    sing(va, [(21.5, -34), (22.4, -20), (23.4, -8), (24, -4), (26, -3), (28, -5), (29.2, -4), (30, -1.5), (32, -1.5), (34, -4), (35.2, -2.5), (36, 1.5), (38, 2.5), (40, 0.5), (42, -1.5), (44, -3), (46, -5), (48, -7), (50, -12), (51, -26)])
    # surprised hands: a bass note and one chord. Then they remember how to do this
    lh.note(24, 3.0, 'Eb3', 58)
    rh.chord(25, 2.0, ['G3', 'Bb3', 'D4'], 48, strum=0.03)
    lh.note(27, 2.0, 'D3', 56)
    rh.chord(28, 1.0, ['F3', 'Bb3'], 46, strum=0.03)
    lh.note(29, 1.0, 'Bb2', 50)
    for t, seq in [(30, 'C3 G3 Bb3 Eb4 Bb3 G3'), (33, 'Bb2 F3 A3 D4 A3 F3'), (36, 'A2 Eb3 G3 C4 D3 F#3'), (39, 'G2 D3 Bb3 D4 A3 D3'), (42, 'F#2 C3 A3 D4 C4 A3')]:
        for k, p in enumerate(seq.split()):
            (lh if k == 0 or p == 'D3' and k == 4 else rh).note(t + k * 0.5, 3.0 - k * 0.5, p, (60 if k == 0 else 50) + (4 if t == 36 else 0))
    lh.note(45, 3.0, 'Eb2', 54)
    rh.chord(45.1, 2.9, ['Bb2', 'Gb3', 'C4'], 46, strum=0.1)
    lh.note(48, 3.0, 'D2', 52)
    rh.chord(48.1, 2.9, ['Bb2', 'F3', 'Bb3'], 44, strum=0.1)
    # ------------------------------------------------------------ and put away again
    for t, b, f, v in [(51, 'Db2', 'Ab2', ['F4', 'Ab4', 'Bb4']), (54, 'C2', 'G2', ['E4', 'G4', 'Bb4']), (57, 'B1', 'Gb2', ['Eb4', 'Gb4', 'Bb4'])]:
        lh.note(t, 3.0, b, 52)
        lh.note(t + 0.5, 2.4, f, 40)
        rh.chord(t + 1, 1.9, v, 44)
    # under somebody's fingers, by accident
    rh.line(55, LINNET, 50, legato=1.6)
    return c


if __name__ == '__main__':
    c = build()
    x = c.crop(c.render(workers=2)['main'])
    print('LUFS', round(lufs(x), 1), 'sec', round(c.seconds, 1), spectrum(x))
    balance(c)
